"""Draft/publish research content for the isolated HORARY staging instance."""
import hmac
import os
import re
from datetime import UTC, datetime
from urllib.parse import urlsplit

CATEGORIES = {"moon", "zodiac", "tarot", "horary"}


def enabled():
    return os.environ.get("HORARY_STAGE_RESEARCH") == "1"


def authorized(header):
    secret = os.environ.get("HORARY_STAGE_ADMIN_TOKEN", "")
    prefix = "Bearer "
    if not enabled() or not re.fullmatch(r"[0-9a-f]{64}", secret) or not header.startswith(prefix):
        return False
    token = header[len(prefix):]
    return bool(re.fullmatch(r"[0-9a-f]{64}", token)) and hmac.compare_digest(token, secret)


def initialize(db):
    db.executescript("""
        CREATE TABLE IF NOT EXISTS research_drafts (
            slug TEXT PRIMARY KEY, category TEXT NOT NULL, title TEXT NOT NULL,
            body TEXT NOT NULL, source TEXT NOT NULL, version INTEGER NOT NULL
        );
        CREATE TABLE IF NOT EXISTS research_public (
            slug TEXT PRIMARY KEY, category TEXT NOT NULL, title TEXT NOT NULL,
            body TEXT NOT NULL, source TEXT NOT NULL, version INTEGER NOT NULL,
            published_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS research_audit (
            id INTEGER PRIMARY KEY, slug TEXT NOT NULL, version INTEGER NOT NULL,
            action TEXT NOT NULL, at TEXT NOT NULL
        );
    """)


class Conflict(ValueError):
    pass


def record(db, data):
    if not isinstance(data, dict):
        raise ValueError("invalid-research-data")
    slug, version = data.get("slug"), data.get("version")
    if not isinstance(slug, str) or not re.fullmatch(r"[a-z0-9][a-z0-9-]{0,63}", slug):
        raise ValueError("invalid-slug")
    if type(version) is not int or version < 0:
        raise ValueError("invalid-version")
    action = data.get("action")
    if action not in ("save", "publish"):
        raise ValueError("invalid-action")
    if action == "save":
        category, title, body, source = (data.get(key) for key in ("category", "title", "body", "source"))
        if not isinstance(category, str) or category not in CATEGORIES:
            raise ValueError("invalid-category")
        for value, max_length in ((title, 120), (body, 1600), (source, 300)):
            if not isinstance(value, str) or not 0 < len(value.strip()) <= max_length:
                raise ValueError("invalid-content")
        parts = urlsplit(source.strip())
        if parts.scheme != "https" or not parts.hostname or parts.username or parts.password:
            raise ValueError("invalid-source-url")
    db.execute("BEGIN IMMEDIATE")
    with db:
        current = db.execute("SELECT version FROM research_drafts WHERE slug = ?", (slug,)).fetchone()
        if (current["version"] if current else 0) != version:
            raise Conflict("version-conflict")
        now = datetime.now(UTC).isoformat(timespec="seconds")
        if action == "save":
            version += 1
            db.execute(
                """INSERT INTO research_drafts VALUES (?,?,?,?,?,?) ON CONFLICT(slug) DO UPDATE SET
                   category=excluded.category,title=excluded.title,body=excluded.body,source=excluded.source,version=excluded.version""",
                (slug, category, title.strip(), body.strip(), source.strip(), version),
            )
        else:
            if not current:
                raise ValueError("draft-not-found")
            db.execute(
                """INSERT INTO research_public SELECT slug,category,title,body,source,version,?
                   FROM research_drafts WHERE slug=? ON CONFLICT(slug) DO UPDATE SET
                   category=excluded.category,title=excluded.title,body=excluded.body,
                   source=excluded.source,version=excluded.version,published_at=excluded.published_at""",
                (now, slug),
            )
        db.execute("INSERT INTO research_audit (slug,version,action,at) VALUES (?,?,?,?)", (slug,version,action,now))
    return {"slug":slug,"version":version,"action":action}
