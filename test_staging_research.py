import sqlite3
from unittest import TestCase
from unittest.mock import patch

import cms


class ResearchTests(TestCase):
    def test_admin_secret_is_staging_only(self):
        token = "a" * 64
        with patch.dict("os.environ", {"HORARY_STAGE_RESEARCH":"0","HORARY_STAGE_ADMIN_TOKEN":token}):
            self.assertFalse(cms.authorized("Bearer " + token))
        with patch.dict("os.environ", {"HORARY_STAGE_RESEARCH":"1","HORARY_STAGE_ADMIN_TOKEN":token}):
            self.assertFalse(cms.authorized("Bearer " + "b"*64))
            self.assertTrue(cms.authorized("Bearer " + token))

    def test_approval_uses_versioned_draft_and_keeps_public_snapshot(self):
        with sqlite3.connect(":memory:") as db:
            db.row_factory = sqlite3.Row
            cms.initialize(db)
            data = {"action":"save","slug":"moon","category":"moon","title":"Moon","body":"First",
                    "source":"https://science.nasa.gov/moon/","version":0}
            draft = cms.record(db, data)
            self.assertEqual(draft["version"], 1)
            self.assertIsNone(db.execute("SELECT version FROM research_public").fetchone())
            with self.assertRaises(cms.Conflict):
                cms.record(db, data)
            cms.record(db, {"action":"publish","slug":"moon","version":1})
            cms.record(db, dict(data, title="Revised",version=1))
            public = db.execute("SELECT title,version FROM research_public").fetchone()
            self.assertEqual(tuple(public), ("Moon",1))
            cms.record(db, {"action":"publish","slug":"moon","version":2})
            self.assertEqual(db.execute("SELECT title FROM research_public").fetchone()[0], "Revised")
            self.assertEqual(db.execute("SELECT count(*) FROM research_audit").fetchone()[0], 4)
            with self.assertRaises(ValueError):
                cms.record(db, dict(data,slug="bad",source="javascript:alert(1)"))
