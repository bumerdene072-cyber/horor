"""Wire hosted checkout and same-browser access to individually purchased reports."""
import hashlib
import json
import os
import re
import secrets
from datetime import UTC, datetime
from http.cookies import CookieError, SimpleCookie
from urllib.error import URLError
from urllib.parse import urlsplit
from urllib.request import HTTPRedirectHandler, Request, build_opener

from charts import horary

PRICES = {"standard": 9999, "detailed": 19999}
ORDER_ID = re.compile(r"[a-f0-9]{32}")
WIRE_ID = re.compile(r"pi_[A-Za-z0-9_]{1,100}")


class PaymentUnavailable(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def wire(path, data=None, key=None):
    secret = os.environ.get("HORARY_WIRE_SECRET")
    if not secret:
        raise PaymentUnavailable()
    headers = {"Authorization": "Bearer " + secret, "Accept": "application/json"}
    body = None
    if data is not None:
        headers.update({"Content-Type": "application/json", "Idempotency-Key": key})
        body = json.dumps(data).encode()
    try:
        request = Request("https://api.wire.mn/v1" + path, data=body, headers=headers)
        with build_opener(NoRedirect()).open(request, timeout=10) as response:
            result = json.load(response)
        if not isinstance(result, dict):
            raise PaymentUnavailable()
        return result
    except (URLError, OSError, ValueError):
        raise PaymentUnavailable() from None


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


def now():
    return datetime.now(UTC).isoformat(timespec="seconds")


def start_checkout(db, data):
    if not isinstance(data, dict) or not isinstance(data.get("tier"), str) or data["tier"] not in PRICES:
        raise ValueError("invalid-tier")
    tier = data["tier"]
    amount = PRICES[tier]
    origin = os.environ.get("HORARY_PUBLIC_ORIGIN", "").rstrip("/")
    parsed = urlsplit(origin)
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.path or parsed.query or parsed.fragment:
        raise PaymentUnavailable()
    report = horary(data.get("chart"))
    order = secrets.token_hex(16)
    token = secrets.token_urlsafe(32)
    intent = wire("/payment_intents", {"amount": amount, "currency": "MNT"}, "horary-" + order)
    intent_id = intent.get("id")
    if not isinstance(intent_id, str) or not WIRE_ID.fullmatch(intent_id):
        raise PaymentUnavailable()
    with db:
        db.execute(
            """INSERT INTO report_orders (id, access_hash, tier, amount, created_at, report_json, wire_intent)
               VALUES (?, ?, ?, ?, ?, ?, ?)""",
            (order, digest(token), tier, amount, now(), json.dumps(report, ensure_ascii=False), intent_id),
        )
    return_url = origin + "/horary?order=" + order
    session = wire("/checkout/sessions", {"payment_intent": intent_id, "success_url": return_url,
                   "cancel_url": return_url}, "horary-checkout-" + order)
    url = session.get("url")
    if not isinstance(url, str) or urlsplit(url).netloc != "pay.wire.mn" or urlsplit(url).scheme != "https":
        raise PaymentUnavailable()
    cookie = (f"horary_{order}={token}; Path=/api/reports/{order}; "
              "Max-Age=31536000; Secure; HttpOnly; SameSite=Lax")
    return {"url": url}, cookie


def purchased_report(db, order, raw_cookie):
    if not ORDER_ID.fullmatch(order):
        return None
    try:
        cookie = SimpleCookie(raw_cookie).get("horary_" + order)
    except CookieError:
        return None
    if cookie is None or not 30 <= len(cookie.value) <= 60:
        return None
    record = db.execute("SELECT * FROM report_orders WHERE id = ?", (order,)).fetchone()
    if not record or not secrets.compare_digest(record["access_hash"], digest(cookie.value)):
        return None
    if not record["paid_at"]:
        check = wire("/payment_intents/" + record["wire_intent"])
        if check.get("status") != "succeeded":
            return {"status": "pending"}
        if (check.get("id") != record["wire_intent"] or check.get("amount") != record["amount"]
                or check.get("currency") != "MNT"):
            raise PaymentUnavailable()
        with db:
            db.execute("UPDATE report_orders SET paid_at = ? WHERE id = ? AND paid_at IS NULL", (now(), order))
    report = json.loads(record["report_json"])
    if record["tier"] == "standard":
        report.pop("conditions", None)
        report.pop("receptions", None)
    return {"status": "paid", "tier": record["tier"], "report": report}
