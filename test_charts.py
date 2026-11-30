from datetime import datetime
from unittest import TestCase

from charts import chart, compatibility, horary, local_time, moon_calendar, signed_angle, zodiac


class ChartTests(TestCase):
    data = {"local": "2024-03-20T11:06:00", "timezone": "Asia/Ulaanbaatar",
            "latitude": 47.918, "longitude": 106.917}

    def test_usno_equinox(self):
        result = chart(self.data)
        self.assertEqual(result["utc"], "2024-03-20T03:06:00+00:00")
        self.assertLess(abs(signed_angle(result["planets"][0]["longitude"])), 0.02)
        self.assertEqual(len(result["planets"]), 10)
        self.assertEqual(len(result["houses"]), 12)
        for before, after in zip(result["houses"], result["houses"][1:]):
            self.assertAlmostEqual((after - before) % 360, 30)
        self.assertAlmostEqual((result["descendant"] - result["ascendant"]) % 360, 180)

    def test_usno_lunar_quarters(self):
        expected = {0: "2024-04-08T18:21:00Z", 1: "2024-04-15T19:13:00Z",
                    2: "2024-04-23T23:49:00Z", 3: "2024-04-02T03:15:00Z"}
        events = moon_calendar("2024-04")["events"]
        self.assertEqual(len(events), 4)
        for event in events:
            delta = datetime.fromisoformat(event["utc"]) - datetime.fromisoformat(expected[event["quarter"]])
            self.assertLess(abs(delta.total_seconds()), 90)

    def test_dst_overlap_and_gap(self):
        for date in ("2024-11-03T01:30:00", "2024-03-10T02:30:00"):
            with self.assertRaisesRegex(ValueError, "ambiguous-or-missing"):
                local_time(date, "America/New_York")

    def test_invalid_locations(self):
        for coordinate in (True, -90, float("inf"), None):
            with self.assertRaisesRegex(ValueError, "invalid-coordinate"):
                chart(dict(self.data, latitude=coordinate))

    def test_zodiac_covers_all_twelve_intervals(self):
        result = zodiac()
        self.assertEqual(len({r["id"] for r in result}), 12)
        self.assertEqual([r["to"] for r in result], list(range(30,361,30)))
        self.assertEqual([result[i]["ruler"] for i in (0, 3, 7, 11)], ["Mars","Moon","Mars","Jupiter"])

    def test_horary_rules_and_cross_chart_aspects(self):
        result = horary(dict(self.data, question="What should I consider?", category="relationship"))
        self.assertEqual([rule["house"] for rule in result["rules"]], [1,7])
        self.assertTrue(all(rule["source_id"] == "lilly-1647" for rule in result["rules"]))
        cross = compatibility({"a":self.data, "b":self.data})["aspects"]
        self.assertEqual(sum(a["a"] == a["b"] and a["orb"] == 0 for a in cross), 10)
        self.assertTrue(all(a["state"] is None for a in cross))
