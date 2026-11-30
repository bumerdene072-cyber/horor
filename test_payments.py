import tempfile
from contextlib import closing
from pathlib import Path
from unittest import TestCase
from unittest.mock import patch

from app import connect, initialize
from payments import PaymentUnavailable, purchased_report, start_checkout
from report_pdf import render_pdf


class PaymentTests(TestCase):
    chart = {"local":"2024-03-20T11:06:00", "timezone":"Asia/Ulaanbaatar",
             "latitude":47.918, "longitude":106.917, "question":"Энэ ажлыг эхлүүлэх үү?",
             "category":"career"}

    def test_report_access_and_pdf(self):
        with tempfile.TemporaryDirectory() as root:
            path = Path(root) / "test.sqlite"
            initialize(path)
            with closing(connect(path)) as db, patch.dict(
                "os.environ", {"HORARY_PUBLIC_ORIGIN":"https://horary.example"}
            ):
                for tier, price in (("standard", 9999), ("detailed", 19999)):
                    with self.subTest(tier=tier):
                        intent = "pi_" + tier
                        with patch("payments.wire", side_effect=[
                            {"id":intent}, {"url":"https://pay.wire.mn/c/example"},
                        ]) as wire:
                            _, signed = start_checkout(db, {"tier":tier,"chart":self.chart,"amount":1})
                            self.assertEqual(wire.call_args_list[0].args[1]["amount"], price)
                            self.assertEqual(wire.call_args_list[1].args[1]["payment_intent"], intent)
                        cookie = signed.split(";")[0]
                        order = cookie.split("=")[0].removeprefix("horary_")
                        self.assertIsNone(purchased_report(db, order, ""))
                        with patch("payments.wire", return_value={"status":"processing"}):
                            self.assertEqual(purchased_report(db, order, cookie), {"status":"pending"})
                        with patch("payments.wire", return_value={
                            "status":"succeeded", "id":intent, "amount":1, "currency":"MNT",
                        }):
                            with self.assertRaises(PaymentUnavailable):
                                purchased_report(db, order, cookie)
                        with patch("payments.wire", return_value={
                            "status":"succeeded", "id":intent, "amount":price, "currency":"MNT",
                        }):
                            result = purchased_report(db, order, cookie)
                        self.assertEqual(result["tier"], tier)
                        with patch("payments.wire", side_effect=AssertionError("unexpected provider call")):
                            self.assertEqual(purchased_report(db, order, cookie), result)
                        if tier == "detailed":
                            self.assertTrue(render_pdf(result["report"]).startswith(b"%PDF"))
                        else:
                            self.assertNotIn("conditions", result["report"])
