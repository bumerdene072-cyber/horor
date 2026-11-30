"""Browser-facing checkout/report integration with only Wire simulated."""
import json
import tempfile
import threading
import unittest
from pathlib import Path
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import Request, urlopen

from app import Handler, ThreadingHTTPServer, initialize
import test_payments


class CheckoutHTTPTests(unittest.TestCase):
    def test_detailed_checkout_cookie_pending_amount_and_pdf(self):
        with tempfile.TemporaryDirectory() as temp:
            db = Path(temp) / "payments.sqlite3"
            initialize(db)
            with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
                server.db_path = db
                thread = threading.Thread(target=server.serve_forever, daemon=True)
                thread.start()
                origin = f"http://127.0.0.1:{server.server_port}"

                def request(path, data=None, cookie=None):
                    headers = {"Content-Type": "application/json"}
                    if cookie:
                        headers["Cookie"] = cookie
                    return urlopen(Request(origin + path, headers=headers,
                                   data=json.dumps(data).encode() if data is not None else None), timeout=5)

                try:
                    intent = "pi_staging_verified"
                    with patch.dict("os.environ", {"HORARY_PUBLIC_ORIGIN":"https://staging.example"}), patch(
                        "payments.wire", side_effect=[{"id":intent},{"url":"https://pay.wire.mn/c/test"}]
                    ):
                        with request("/api/checkout", {"chart":test_payments.PaymentTests.chart,"tier":"detailed"}) as response:
                            self.assertEqual(response.status, 201)
                            self.assertEqual(json.load(response)["url"], "https://pay.wire.mn/c/test")
                            signed = response.headers["Set-Cookie"]
                            self.assertIn("Secure; HttpOnly; SameSite=Lax", signed)
                    cookie = signed.split(";")[0]
                    order = cookie.split("=")[0].removeprefix("horary_")
                    path = "/api/reports/" + order
                    with self.assertRaises(HTTPError) as denied:
                        request(path)
                    self.assertEqual(denied.exception.code, 404)
                    denied.exception.close()
                    with patch("payments.wire", return_value={"status":"processing"}), request(path, cookie=cookie) as pending:
                        self.assertEqual(json.load(pending), {"status":"pending"})
                    with patch("payments.wire", return_value={"id":intent,"status":"succeeded","currency":"MNT","amount":19999}):
                        with request(path, cookie=cookie) as paid:
                            self.assertEqual(json.load(paid)["status"], "paid")
                        with request(path + "/pdf", cookie=cookie) as pdf:
                            self.assertIn("application/pdf", pdf.headers["Content-Type"])
                            self.assertTrue(pdf.read().startswith(b"%PDF"))
                finally:
                    server.shutdown()
                    thread.join()
