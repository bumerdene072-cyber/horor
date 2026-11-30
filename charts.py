"""Geocentric tropical chart and lunar calendar using Astronomy Engine."""
from datetime import UTC, datetime, timedelta
from functools import lru_cache
from math import atan2, cos, degrees, isfinite, radians, sin
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import astronomy as astro

BODIES = ("Sun", "Moon", "Mercury", "Venus", "Mars", "Jupiter", "Saturn",
          "Uranus", "Neptune", "Pluto")
SIGNS = ("aries", "taurus", "gemini", "cancer", "leo", "virgo", "libra",
         "scorpio", "sagittarius", "capricorn", "aquarius", "pisces")
ASPECTS = ((0, "conjunction"), (60, "sextile"), (90, "square"),
           (120, "trine"), (180, "opposition"))
ENGINE = "astronomy-engine@2.1.19"


def local_time(value, zone):
    if not isinstance(value, str) or len(value) != 19 or not isinstance(zone, str) or len(zone) > 80:
        raise ValueError("invalid-time")
    try:
        wall = datetime.strptime(value, "%Y-%m-%dT%H:%M:%S")
        tz = ZoneInfo(zone)
    except (ValueError, ZoneInfoNotFoundError):
        raise ValueError("invalid-time") from None
    if not 1900 <= wall.year <= 2100:
        raise ValueError("unsupported-year")
    matches = set()
    for fold in (0, 1):
        instant = wall.replace(tzinfo=tz, fold=fold).astimezone(UTC)
        if instant.astimezone(tz).replace(tzinfo=None) == wall:
            matches.add(instant)
    if len(matches) != 1:
        raise ValueError("ambiguous-or-missing-local-time")
    return matches.pop()


def coordinate(value, limit):
    if isinstance(value, bool) or not isinstance(value, (float, int)):
        raise ValueError("invalid-coordinate")
    if not -limit <= value <= limit or not isfinite(value):
        raise ValueError("invalid-coordinate")
    return value


def signed_angle(x):
    return (x + 180) % 360 - 180


def sign(longitude):
    return SIGNS[int((longitude % 360) // 30)]


def position(body, t):
    ecliptic = astro.Ecliptic(astro.GeoVector(astro.Body[body], t, True))
    return ecliptic.elon, ecliptic.elat


@lru_cache(maxsize=512)
def sky(instant):
    t = astro.Time.Parse(instant.isoformat().replace("+00:00", "Z"))
    records = []
    for body in BODIES:
        lon, lat = position(body, t)
        previous, _ = position(body, t.AddDays(-0.005))
        future, _ = position(body, t.AddDays(0.005))
        speed = signed_angle(future - previous) / 0.01
        records.append({"body": body, "longitude": lon, "latitude": lat,
                        "degrees_per_day": speed, "retrograde": speed < 0, "sign": sign(lon)})
    return t, records


def angles(t, latitude, longitude):
    sidereal = radians(astro.SiderealTime(t) * 15 + longitude)
    lat = radians(latitude)
    rotation = astro.Rotation_ECT_EQD(t)
    axes = [astro.RotateVector(rotation, astro.Vector(x, y, 0, t)) for x, y in ((1, 0), (0, 1))]

    def components(direction):
        return [axis.x * direction[0] + axis.y * direction[1] + axis.z * direction[2]
                for axis in axes]

    east = (-sin(sidereal), cos(sidereal), 0)
    zenith = (cos(lat) * cos(sidereal), cos(lat) * sin(sidereal), sin(lat))
    meridian = (cos(sidereal), sin(sidereal), 0)

    def intersection(normal, positive):
        a, b = components(normal)
        c, d = components(positive)
        if abs(a) + abs(b) < 1e-12:
            raise ValueError("undefined-chart-angle")
        angle = atan2(a, -b)
        if c * cos(angle) + d * sin(angle) < 0:
            angle += radians(180)
        return degrees(angle) % 360

    return intersection(zenith, east), intersection(east, meridian)


def aspects(left, right=None):
    pairs = ((a, b) for i, a in enumerate(left) for b in (left[i + 1:] if right is None else right))
    results = []
    for a, b in pairs:
        separation = abs(signed_angle(a["longitude"] - b["longitude"]))
        for exact, name in ASPECTS:
            orb = abs(separation - exact)
            if orb > 6:
                continue
            future = abs(signed_angle(a["longitude"] - b["longitude"]
                         + (a["degrees_per_day"] - b["degrees_per_day"]) / 1440))
            state = None
            if right is None:
                state = "exact" if orb < 1e-6 else (
                    "applying" if abs(future - exact) < orb else "separating"
                )
            results.append({"a": a["body"], "b": b["body"], "aspect": name, "orb": orb, "state": state})
    return results


def chart(data):
    if not isinstance(data, dict):
        raise ValueError("invalid-chart")
    instant = local_time(data.get("local"), data.get("timezone"))
    latitude = coordinate(data.get("latitude"), 89.9)
    longitude = coordinate(data.get("longitude"), 180)
    t, records = sky(instant)
    asc, mc = angles(t, latitude, longitude)
    planets = [dict(p, house=int(((p["longitude"] - asc) % 360) // 30) + 1) for p in records]
    return {"engine": ENGINE, "systems": {"zodiac": "tropical", "houses": "equal-from-ascendant"},
            "local": data["local"], "timezone": data["timezone"], "utc": instant.isoformat(),
            "latitude": latitude, "longitude": longitude,
            "ascendant": asc, "midheaven": mc, "descendant": (asc + 180) % 360,
            "imum_coeli": (mc + 180) % 360, "ascendant_sign": sign(asc),
            "houses": [(asc + i * 30) % 360 for i in range(12)],
            "planets": planets, "aspects": aspects(planets),
            "moon_elongation": astro.MoonPhase(t), "source_ids": ["astronomy-engine"]}


@lru_cache(maxsize=128)
def moon_calendar(month):
    if not isinstance(month, str) or len(month) != 7:
        raise ValueError("invalid-month")
    try:
        start = datetime.strptime(month, "%Y-%m").replace(tzinfo=UTC)
    except ValueError:
        raise ValueError("invalid-month") from None
    if not 1900 <= start.year <= 2100:
        raise ValueError("unsupported-year")
    end = (start + timedelta(days=32)).replace(day=1)
    quarter = astro.SearchMoonQuarter(astro.Time.Parse(start.strftime("%Y-%m-%dT%H:%M:%SZ")))
    events = []
    while quarter.time.Utc() < end.replace(tzinfo=None):
        events.append({"quarter": quarter.quarter, "utc": str(quarter.time)})
        quarter = astro.NextMoonQuarter(quarter)
    return {"engine": ENGINE, "month": month, "events": events, "source_ids": ["astronomy-engine"]}

# William Lilly, Christian Astrology, Book I, pp. 100–104.
RULERS = ("Mars", "Venus", "Mercury", "Moon", "Sun", "Mercury",
          "Venus", "Mars", "Jupiter", "Saturn", "Saturn", "Jupiter")
EXALTATIONS = {"Sun":"aries", "Moon":"taurus", "Mercury":"virgo", "Venus":"pisces",
               "Mars":"capricorn", "Jupiter":"cancer", "Saturn":"libra"}
ELEMENTS = ("fire", "earth", "air", "water")
MODALITIES = ("cardinal", "fixed", "mutable")
HORARY_HOUSES = {"relationship": 7, "career": 10, "money": 2, "property": 4,
                 "travel": 9, "education": 9, "general": None}


def zodiac():
    return [{"id": name, "symbol": chr(0x2648 + i), "from": 30 * i, "to": 30 * (i + 1),
             "ruler": RULERS[i], "detriment": RULERS[(i + 6) % 12],
             "exaltation": next((p for p, value in EXALTATIONS.items() if value == name), None),
             "fall": next((p for p, value in EXALTATIONS.items() if value == SIGNS[(i + 6) % 12]), None),
             "element": ELEMENTS[i % 4], "modality": MODALITIES[i % 3],
             "source_ids": ["lilly-1647"]} for i, name in enumerate(SIGNS)]


def horary(data):
    result = chart(data)
    category = data.get("category")
    question = data.get("question")
    if not isinstance(category, str) or category not in HORARY_HOUSES:
        raise ValueError("invalid-category")
    if not isinstance(question, str) or not question.strip() or len(question) > 500:
        raise ValueError("invalid-question")
    cusps = result["houses"]
    selected = [1]
    if HORARY_HOUSES[category]:
        selected.append(HORARY_HOUSES[category])
    rules = []
    for house in selected:
        cusp_sign = sign(cusps[house - 1])
        rules.append({"id": "traditional-domicile-ruler", "house": house, "sign": cusp_sign,
                      "significator": RULERS[SIGNS.index(cusp_sign)], "source_id": "lilly-1647",
                      "method": "equal-house-adaptation"})
    traditional = [planet for planet in result["planets"] if planet["body"] in EXALTATIONS]
    sun = traditional[0]
    conditions = []
    for planet in traditional:
        planet_sign = planet["sign"]
        body = planet["body"]
        i = SIGNS.index(planet_sign)
        separation = abs(signed_angle(planet["longitude"] - sun["longitude"]))
        solar = None
        if body != "Sun":
            if separation <= 17 / 60:
                solar = "cazimi"
            elif separation <= 8.5 and planet_sign == sun["sign"]:
                solar = "combust"
            elif separation < 17:
                solar = "under-beams"
        conditions.append({"id": "traditional-planet-condition", "body": body,
                           "domicile": body == RULERS[i], "detriment": body == RULERS[(i + 6) % 12],
                           "exaltation": planet_sign == EXALTATIONS[body],
                           "fall": SIGNS[(i + 6) % 12] == EXALTATIONS[body],
                           "solar_condition": solar, "source_id": "lilly-1647"})
    receptions = [{"host": RULERS[SIGNS.index(p["sign"])], "guest": p["body"], "type": "domicile"}
                  for p in traditional if RULERS[SIGNS.index(p["sign"])] != p["body"]]
    result.update(question=question.strip(), category=category, rules=rules,
                  conditions=conditions, receptions=receptions,
                  interpretation_status="partial-rule-coverage")
    return result


def compatibility(data):
    if not isinstance(data, dict):
        raise ValueError("invalid-chart")
    a, b = chart(data.get("a")), chart(data.get("b"))
    return {"a": a, "b": b, "aspects": aspects(a["planets"], b["planets"])}


@lru_cache(maxsize=16)
def moon_at(utc_minute):
    """Lunar summary using a UTC minute to make caching deterministic."""
    now = astro.Time.Parse(utc_minute)
    light = astro.Illumination(astro.Body.Moon, now)
    previous = astro.SearchMoonPhase(0, now, -33)
    next_new = astro.SearchMoonPhase(0, now, 33)
    next_full = astro.SearchMoonPhase(180, now, 33)
    if previous is None or next_new is None or next_full is None:
        raise ValueError("moon-phase-outside-range")
    return {
        "engine": ENGINE,
        "utc": str(now),
        "phase_longitude": astro.MoonPhase(now),
        "illumination_percent": 100 * light.phase_fraction,
        "age_days": now.ut - previous.ut,
        "next_new_utc": str(next_new),
        "next_full_utc": str(next_full),
    }
