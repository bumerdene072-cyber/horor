"""Exercise same-origin API and static data through the staging preview."""
import json
from urllib.request import Request, urlopen

BASE = "http://127.0.0.1:4180"


def fetch(path, body=None):
    data = None if body is None else json.dumps(body).encode()
    req = Request(BASE + path, data=data, headers={"Content-Type": "application/json"})
    with urlopen(req, timeout=8) as response:
        if path == "/":
            return response.read().decode()
        return json.load(response)


assert "Grand Celestial Observatory" in fetch("/")
assert len(fetch("/api/zodiac")["signs"]) == 12
assert len(fetch("/api/moon?month=2024-04")["events"]) == 4
catalogue = fetch("/api/catalog")
art = fetch("/tarot-art.json")
expected = {
    f"major:{c['card_number']}" if c["arcana"] == "major" else f"{c['suit'].lower()}:{c['rank']}"
    for c in catalogue["cards"]
}
assert len(expected) == 78 and expected == set(art)
assert all(url.startswith("https://cdn.tarostarot.com/cards/") for url in art.values())
spread = next(iter(catalogue["spreads"]))
assert len(fetch("/api/readings", {"spread": spread})["cards"]) == len(catalogue["spreads"][spread])
chart = fetch("/api/chart", {"local":"2024-03-20T11:06:00","timezone":"Asia/Ulaanbaatar",
        "latitude":47.918,"longitude":106.917})
assert len(chart["planets"]) == 10
assert 0 <= chart["ascendant"] < 360
print("Staging HTML, Moon, Zodiac, all 78 Tarot identities, draw and chart passed.")
