"""Run the HORARY catalogue and draw API with Python 3.12."""
import json
from base64 import b64decode
import os
import secrets
import sqlite3
from contextlib import closing
from datetime import UTC, datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4

import cms

from charts import chart, compatibility, horary, moon_at, moon_calendar, zodiac
from payments import PRICES, PaymentUnavailable, purchased_report, start_checkout
from report_pdf import render_pdf

from catalog import ACCESSED, DECKS, INTERPRETATIONS, SOURCES, SPREADS, VERSION, card_rows

ROOT = Path(__file__).resolve().parent
DEFAULT_DB = ROOT / "var" / "horary.sqlite3"
STATIC = {"/": ("index.html", "text/html"), "/site.css": ("site.css", "text/css"),
          "/site.js": ("site.js", "text/javascript")}
TOOLS_PAGES = {"/universe", "/zodiac", "/birth-chart", "/compatibility", "/horary", "/moon"}
STATIC.update({path: ("observatory.html", "text/html") for path in TOOLS_PAGES})
STATIC.update({"/observatory.js": ("observatory.js", "text/javascript"),
               "/universe.js": ("universe.js", "text/javascript"),
               "/chamber.js": ("chamber.js", "text/javascript")})
STATIC["/tarot"] = STATIC["/"]
STATIC["/"] = STATIC["/universe"]
CALCULATIONS = {"/api/chart": chart, "/api/compatibility": compatibility}
if os.environ.get("HORARY_STAGE_RESEARCH") == "1":
    CALCULATIONS["/api/staging/horary"] = horary
MAX_BODY = 8192


def connect(path):
    db = sqlite3.connect(path, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def initialize(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    with closing(connect(path)) as db:
        db.execute("PRAGMA journal_mode = WAL")
        db.executescript((ROOT / "schema.sql").read_text())
        with db:
            db.executemany(
                "INSERT INTO sources VALUES (?,?,?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING",
                [(*row, ACCESSED, "link-only") for row in SOURCES],
            )
            db.executemany(
                "INSERT INTO tarot_decks VALUES (?,?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING", DECKS
            )
            db.executemany(
                """INSERT INTO tarot_cards
                   (id, deck_id, card_number, name, arcana, suit, rank, source_id, status, rights_status)
                   VALUES (?,?,?,?,?,?,?,?,'catalogued','pending-review')
                   ON CONFLICT(id) DO NOTHING""", card_rows()
            )
            for number, orientation, en, mn in INTERPRETATIONS:
                for locale, meaning in (("en", en), ("mn", mn)):
                    card_id = f"rws-major-{number:02}"
                    db.execute(
                        """INSERT INTO tarot_interpretations VALUES
                           (?, ?, ?, ?, 'traditional', 'general', ?, 'waite-1922-p283', 'approved', ?)
                           ON CONFLICT(id) DO NOTHING""",
                        (f"{card_id}-{orientation}-{locale}-{VERSION}", card_id,
                         orientation, locale, meaning, VERSION),
                    )
            validate_inventory(db)


def validate_inventory(db):
    actual = db.execute(
        """SELECT id, deck_id, card_number, name, arcana, suit, rank, source_id
           FROM tarot_cards WHERE deck_id = 'rws'"""
    )
    if sorted(map(tuple, actual)) != sorted(card_rows()):
        raise RuntimeError("RWS card inventory differs from the validated seed")


def rows(db, query, args=()):
    return [dict(row) for row in db.execute(query, args)]


def draw(db, payload):
    if not isinstance(payload, dict):
        raise ValueError("invalid-draw")
    spread = payload.get("spread")
    deck = payload.get("deck", "rws")
    question = payload.get("question", "")
    if not isinstance(spread, str) or spread not in SPREADS or deck != "rws":
        raise ValueError("invalid-spread-or-deck")
    if not isinstance(question, str) or len(question) > 500:
        raise ValueError("invalid-question")
    question = question.strip()
    reading_id = uuid4().hex
    drawn_at = datetime.now(UTC).isoformat(timespec="seconds")
    with db:
        inventory = rows(db, "SELECT * FROM tarot_cards WHERE deck_id = ? ORDER BY id", (deck,))
        if len(inventory) != 78:
            raise RuntimeError("Expected 78 cards")
        positions = SPREADS[spread]
        selected = secrets.SystemRandom().sample(inventory, len(positions))
        db.execute("INSERT INTO readings VALUES (?,?,?,?,?,?,?)",
                   (reading_id, deck, spread, question, drawn_at, VERSION, VERSION))
        for position, card in enumerate(selected, 1):
            orientation = "reversed" if secrets.randbelow(2) else "upright"
            db.execute("INSERT INTO reading_cards VALUES (?,?,?,?,?)",
                       (reading_id, deck, card["id"], position, orientation))
            card["interpretations"] = rows(
                db, """SELECT locale, kind, meaning, source_id FROM tarot_interpretations
                       WHERE card_id = ? AND orientation = ? AND status = 'approved' AND version = ?""",
                (card["id"], orientation, VERSION),
            )
            en, mn = positions[position - 1]
            card.update(position=position, position_en=en, position_mn=mn, orientation=orientation)
    return {"id": reading_id, "drawn_at": drawn_at, "deck": deck, "spread": spread,
            "dataset_version": VERSION, "interpretation_version": VERSION, "cards": selected}


class Handler(BaseHTTPRequestHandler):
    server_version = "HORARY"
    sys_version = ""

    def reply(self, status, body, content_type, extra_headers=(), *, cache="no-store"):
        self.send_response(status)
        self.send_header("Content-Type", content_type if content_type.startswith("image/") else content_type + "; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; img-src 'self' https://cdn.tarostarot.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
        for name, value in extra_headers:
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(body)

    def json_reply(self, status, data):
        self.reply(status, json.dumps(data, ensure_ascii=False).encode(), "application/json")

    def do_GET(self):
        url = urlsplit(self.path)
        if url.path in {"/observatory-stage.webp", "/temple-stage.webp"}:
            data = b64decode((ROOT / (url.path[1:] + ".b64")).read_bytes())
            self.reply(200, data, "image/webp", cache="public, max-age=86400")
            return
        path = url.path
        if cms.enabled() and path in {"/api/research", "/api/staging/admin/research"}:
            admin = path.endswith("/admin/research")
            if admin and not cms.authorized(self.headers.get("Authorization", "")):
                self.json_reply(401, {"error": "unauthorized"})
                return
            with closing(connect(self.server.db_path)) as db:
                if admin:
                    drafts = rows(db, "SELECT * FROM research_drafts ORDER BY slug")
                    audit = rows(db, "SELECT slug, version, action, at FROM research_audit ORDER BY id DESC LIMIT 30")
                    self.json_reply(200, {"topics": drafts, "audit": audit})
                else:
                    self.json_reply(200, {"topics": rows(db, "SELECT * FROM research_public ORDER BY slug")})
            return
        if path.startswith("/zodiac/") and path.split("/")[-1] in {row["id"] for row in zodiac()}:
            path = "/zodiac"
        if path == "/api/zodiac":
            self.json_reply(200, {"system": "traditional-western-tropical", "signs": zodiac()})
            return
        if path == "/api/moon/current":
            utc_minute = datetime.now(UTC).strftime("%Y-%m-%dT%H:%M:00Z")
            self.json_reply(200, moon_at(utc_minute))
            return
        if path == "/api/moon":
            try:
                month = parse_qs(url.query, max_num_fields=8).get("month", [""])[0]
                result = moon_calendar(month)
            except ValueError as error:
                self.json_reply(400, {"error": str(error)})
                return
            self.json_reply(200, result)
            return
        if path.startswith("/api/reports/"):
            parts = path.removeprefix("/api/reports/").split("/")
            if len(parts) > 2 or (len(parts) == 2 and parts[1] != "pdf"):
                self.json_reply(404, {"error": "not-found"})
                return
            try:
                with closing(connect(self.server.db_path)) as db:
                    result = purchased_report(db, parts[0], self.headers.get("Cookie", ""))
                if not result:
                    self.json_reply(404, {"error": "not-found"})
                elif len(parts) == 1:
                    self.json_reply(200, result)
                elif result["status"] != "paid" or result["tier"] != "detailed":
                    self.json_reply(403, {"error": "pdf-unavailable"})
                else:
                    self.reply(200, render_pdf(result["report"]), "application/pdf",
                               [("Content-Disposition", 'attachment; filename="horary-report.pdf"')])
            except (PaymentUnavailable, OSError, sqlite3.Error):
                self.json_reply(503, {"error": "report-unavailable"})
            return
        if path in STATIC:
            filename, content_type = STATIC[path]
            self.reply(200, (ROOT / filename).read_bytes(), content_type)
            return
        with closing(connect(self.server.db_path)) as db:
            if path == "/api/catalog":
                self.json_reply(200, {"version": VERSION, "decks": rows(db, "SELECT * FROM tarot_decks ORDER BY id"),
                    "cards": rows(db, """SELECT * FROM tarot_cards ORDER BY arcana, card_number,
                        CASE suit WHEN 'Wands' THEN 1 WHEN 'Cups' THEN 2 WHEN 'Swords' THEN 3 ELSE 4 END, rank"""),
                    "spreads": SPREADS})
            elif path == "/api/sources":
                self.json_reply(200, {"sources": rows(db, "SELECT * FROM sources ORDER BY id")})
            elif path == "/health":
                db.execute("SELECT 1 FROM sources LIMIT 1").fetchone()
                self.json_reply(200, {"status": "ok"})
            else:
                self.json_reply(404, {"error": "not-found"})

    def do_POST(self):
        admin = cms.enabled() and self.path == "/api/staging/admin/research"
        if not admin and self.path not in {"/api/readings", "/api/horary", "/api/checkout"} and self.path not in CALCULATIONS:
            self.json_reply(404, {"error": "not-found"})
            return
        if admin and not cms.authorized(self.headers.get("Authorization", "")):
            self.json_reply(401, {"error": "unauthorized"})
            return
        if self.headers.get_content_type() != "application/json":
            self.json_reply(415, {"error": "json-required"})
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 < size <= MAX_BODY:
                self.json_reply(413, {"error": "invalid-body-size"})
                return
            payload = json.loads(self.rfile.read(size))
        except (ValueError, RecursionError):
            self.json_reply(400, {"error": "invalid-json"})
            return
        try:
            if admin:
                with closing(connect(self.server.db_path)) as db:
                    self.json_reply(200, cms.record(db, payload))
                return
            if self.path == "/api/horary":
                report = horary(payload)
                self.json_reply(200, {key: report[key] for key in ("ascendant", "ascendant_sign", "utc")}
                                | {"prices": PRICES})
                return
            if self.path == "/api/checkout":
                with closing(connect(self.server.db_path)) as db:
                    order, cookie = start_checkout(db, payload)
                self.reply(201, json.dumps(order).encode(), "application/json", [("Set-Cookie", cookie)])
                return
            if self.path in CALCULATIONS:
                self.json_reply(200, CALCULATIONS[self.path](payload))
                return
            with closing(connect(self.server.db_path)) as db:
                result = draw(db, payload)
        except cms.Conflict:
            self.json_reply(409, {"error": "version-conflict"})
            return
        except ValueError as error:
            self.json_reply(400, {"error": str(error)})
            return
        except (PaymentUnavailable, RuntimeError, sqlite3.Error):
            self.json_reply(503, {"error": "reading-unavailable"})
            return
        self.json_reply(201, result)


if __name__ == "__main__":
    db_path = Path(os.environ.get("HORARY_DB", str(DEFAULT_DB)))
    initialize(db_path)
    if cms.enabled():
        with closing(connect(db_path)) as db:
            cms.initialize(db)
    address = (os.environ.get("HORARY_HOST", "127.0.0.1"), int(os.environ.get("PORT", "8080")))
    with ThreadingHTTPServer(address, Handler) as server:
        server.db_path = db_path
        print(f"HORARY listening on {server.server_address[0]}:{server.server_port}", flush=True)
        server.serve_forever()
