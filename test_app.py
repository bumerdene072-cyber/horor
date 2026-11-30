import json
import sqlite3
import tempfile
import threading
import unittest
from contextlib import closing
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from app import Handler, ThreadingHTTPServer, connect, initialize

class ApiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.temp = tempfile.TemporaryDirectory()
        cls.db_path = Path(cls.temp.name) / "test.sqlite"
        initialize(cls.db_path)
        initialize(cls.db_path)
        cls.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        cls.server.db_path = cls.db_path
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown()
        cls.thread.join()
        cls.server.server_close()
        cls.temp.cleanup()

    def api(self, path, payload=None):
        request = Request(f"http://127.0.0.1:{self.server.server_port}{path}",
                          data=None if payload is None else json.dumps(payload).encode(),
                          headers={"Content-Type": "application/json"})
        with urlopen(request, timeout=5) as response:
            return response.status, json.load(response)

    def test_catalog_and_sources(self):
        _, result = self.api("/api/catalog")
        _, registry = self.api("/api/sources")
        sources = {source["id"] for source in registry["sources"]}
        cards = result["cards"]
        self.assertEqual(len({card["id"] for card in cards}), 78)
        majors = {c["card_number"]: c["name"] for c in cards if c["arcana"] == "major"}
        self.assertEqual(set(majors), set(range(22)))
        self.assertEqual((majors[8], majors[11]), ("Strength", "Justice"))
        for suit in ("Wands", "Cups", "Swords", "Pentacles"):
            self.assertEqual({c["rank"] for c in cards if c["suit"] == suit}, set(range(1, 15)))
        for card in cards:
            self.assertIn(card["source_id"], sources)
            self.assertIsNone(card["image_url"])

    def test_each_spread_persists_exact_draw(self):
        counts = {"single": 1, "three": 3, "timeline": 3, "relationship": 3,
                  "career": 3, "decision": 3, "celtic": 10}
        for spread, count in counts.items():
            with self.subTest(spread=spread):
                status, result = self.api("/api/readings", {"spread": spread, "question": "Ямар сонголт байна?"})
                self.assertEqual(status, 201)
                cards = result["cards"]
                self.assertEqual(len({c["id"] for c in cards}), count)
                expected = [(c["id"], c["position"], c["orientation"]) for c in cards]
                self.assertEqual([row[1] for row in expected], list(range(1, count + 1)))
                self.assertTrue(all(row[2] in {"upright", "reversed"} for row in expected))
                with closing(connect(self.db_path)) as db:
                    saved = db.execute(
                        "SELECT card_id, position, orientation FROM reading_cards WHERE reading_id = ? ORDER BY position",
                        (result["id"],),
                    )
                    self.assertEqual(list(map(tuple, saved)), expected)
                    self.assertEqual(db.execute("SELECT question FROM readings WHERE id = ?",
                                                (result["id"],)).fetchone()[0], "Ямар сонголт байна?")

    def test_observatory_routes_and_calculators(self):
        for path in ("/", "/universe", "/tarot", "/moon", "/zodiac", "/zodiac/aries",
                     "/birth-chart", "/compatibility", "/horary"):
            with urlopen(f"http://127.0.0.1:{self.server.server_port}{path}", timeout=5) as page:
                self.assertEqual(page.status, 200)
                self.assertIn(b"HORARY", page.read())
        data = {"local":"2024-04-09T02:21:00", "timezone":"Asia/Ulaanbaatar",
                "latitude":47.918, "longitude":106.917}
        status, result = self.api("/api/chart", data)
        self.assertEqual(status, 200)
        self.assertEqual(len(result["planets"]), 10)
        self.assertEqual(len(self.api("/api/zodiac")[1]["signs"]), 12)
        self.assertEqual(len(self.api("/api/moon?month=2024-04")[1]["events"]), 4)
        self.assertEqual(self.api("/api/compatibility", {"a":data,"b":data})[0], 200)
        _, horary = self.api("/api/horary", dict(data, category="career", question="What matters?"))
        self.assertEqual([rule["house"] for rule in horary["rules"]], [1,10])
        self.assertEqual(len(horary["conditions"]), 7)
        with self.assertRaises(HTTPError) as error:
            self.api("/api/chart", dict(data, timezone="invalid"))
        self.assertEqual(error.exception.code, 400)

    def test_invalid_draws(self):
        for payload in ([], {"spread": []}, {"spread": "single", "deck": "visconti-sforza"},
                        {"spread": "single", "question": "x" * 501}):
            with self.subTest(payload=payload), self.assertRaises(HTTPError) as error:
                self.api("/api/readings", payload)
            self.assertEqual(error.exception.code, 400)

    def test_unreviewed_artwork_cannot_be_published(self):
        with closing(connect(self.db_path)) as db, self.assertRaises(sqlite3.IntegrityError):
            db.execute("UPDATE tarot_cards SET image_url = 'https://example.org/card'")

    def test_seed_interpretations_have_both_languages_and_source(self):
        with closing(connect(self.db_path)) as db:
            groups = db.execute(
                """SELECT card_id, orientation, COUNT(DISTINCT locale) AS languages
                   FROM tarot_interpretations WHERE status = 'approved' AND source_id = 'waite-1922-p283'
                   GROUP BY card_id, orientation"""
            ).fetchall()
            self.assertEqual(len(groups), 6)
            self.assertTrue(all(group["languages"] == 2 for group in groups))

if __name__ == "__main__":
    unittest.main()
