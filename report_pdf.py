"""PDF export for paid detailed reports."""
import html
import os
from math import cos, sin, radians
from io import BytesIO
from threading import Lock

from reportlab.graphics.shapes import Circle, Drawing, Line, String
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

FONT_LOCK = Lock()


GOLD = colors.HexColor("#af8255")
INK = colors.HexColor("#202038")
SIGNS = ("♈","♉","♊","♋","♌","♍","♎","♏","♐","♑","♒","♓")
PLANETS = {"Sun":"Нар", "Moon":"Сар", "Mercury":"Буд", "Venus":"Сугар",
           "Mars":"Ангараг", "Jupiter":"Бархасбадь", "Saturn":"Санчир",
           "Uranus":"Тэнгэрийн ван", "Neptune":"Далайн ван", "Pluto":"Дэлхийн ван"}
ASPECT_LABELS = {"conjunction":"нийлэмж", "sextile":"секстиль", "square":"квадрат",
                 "trine":"тригон", "opposition":"эсрэгцэл"}
STATES = {"applying":"ойртож буй", "separating":"холдох", "exact":"яг таарсан"}


def wheel(report):
    drawing = Drawing(420, 355)
    cx, cy = 210, 177
    asc = report["ascendant"]
    planets = report["planets"]

    def point(longitude, radius):
        angle = radians(180 + longitude - asc)
        return cx + cos(angle)*radius, cy + sin(angle)*radius

    def label(value, longitude, radius, font_size=9):
        x, y = point(longitude, radius)
        drawing.add(String(x, y-3, value, textAnchor="middle", fontName="Horary",
                           fontSize=font_size, fillColor=INK))

    for radius in (74, 117, 139, 160):
        drawing.add(Circle(cx, cy, radius, fillColor=None, strokeColor=GOLD, strokeWidth=.55))
    for index in range(12):
        start = index*30
        drawing.add(Line(*point(start,139), *point(start,160), strokeColor=GOLD))
        label(SIGNS[index], start+15, 149, 12)
        house = asc+index*30
        drawing.add(Line(*point(house,74), *point(house,117), strokeColor=GOLD,
                         strokeWidth=1.15 if index%3==0 else .45))
        label(str(index+1), house+15, 111)
    for longitude, name in ((asc,"ASC"),(report["midheaven"],"MC")):
        drawing.add(Line(*point(longitude,117), *point(longitude,160), strokeColor=INK))
        label(name, longitude, 169)
    by_body = {p["body"]:p["longitude"] for p in planets}
    for aspect in sorted(report.get("aspects",[]),key=lambda a:a["orb"])[:10]:
        if aspect["a"] in by_body and aspect["b"] in by_body:
            color = "#9c5c5f" if aspect["aspect"] in ("square","opposition") else "#517b84"
            drawing.add(Line(*point(by_body[aspect["a"]],74), *point(by_body[aspect["b"]],74),
                             strokeColor=colors.HexColor(color), strokeWidth=.53))
    # Number the planets rather than overlapping glyphs during conjunctions.
    occupied = set()
    for index, planet in enumerate(planets,1):
        longitude = planet["longitude"]
        slot = round(longitude/5)%72
        while slot in occupied:
            slot = (slot+1)%72
        occupied.add(slot)
        drawing.add(Line(*point(longitude,118), *point(slot*5,130),strokeColor=GOLD,strokeWidth=.45))
        label(str(index), slot*5, 133, 7)
    return drawing


def reading_notes(report):
    rules=report.get("rules",[])
    if not rules:
        return ["Энэ тайланд сигнификаторын мэдээлэл хадгалагдаагүй."]
    bodies={p["body"]:p for p in report.get("planets",[])}
    notes=[]
    for rule in rules:
        ruler=rule["significator"]
        body=bodies.get(ruler)
        if body:
            notes.append(f'{rule["house"]}-р байшингийн төлөөлөгч {PLANETS.get(ruler,ruler)} '
                         f'{body["house"]}-р байшинд {body["longitude"]:.2f}°-т байна. '
                         'Төлөөлөгчийн байрласан байшинг асуултын нөхцөлийг тайлахад харгалздаг.')
    if len(rules)>1:
        pair={rules[0]["significator"],rules[1]["significator"]}
        aspects=sorted((a for a in report.get("aspects",[]) if {a["a"],a["b"]}==pair),key=lambda a:a["orb"])
        if len(pair)==1:
            notes.append("Асуулт тавигч болон сэдвийг нэг гараг төлөөлж байна. Тусдаа хоёр гарагийн аспектын дүгнэлт хийх үндэс алга.")
        elif aspects:
            a=aspects[0]
            notes.append(f'Төлөөлөгчдийн хооронд {ASPECT_LABELS.get(a["aspect"],a["aspect"])} '
                         f'илэрсэн. Орб {a["orb"]:.2f}°, төлөв {STATES.get(a.get("state"),"тодорхойгүй")}. '
                         'Ойртож буй аспект нь уламжлалт уншлагад цааш бүрэлдэж буй холбоог илэрхийлдэг.')
        else:
            notes.append("Хоёр төлөөлөгчийн хооронд хэрэглэсэн 6° орб дотор үндсэн аспект илрээгүй.")
    return notes


def render_pdf(report):
    with FONT_LOCK:
        if "Horary" not in pdfmetrics.getRegisteredFontNames():
            font = os.environ.get("HORARY_PDF_FONT", "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf")
            pdfmetrics.registerFont(TTFont("Horary", font))
    buffer = BytesIO()
    doc = SimpleDocTemplate(buffer, title="HORARY — Дэлгэрэнгүй тайлан")
    body = ParagraphStyle("HoraryBody", fontName="Horary", fontSize=10, leading=15, spaceAfter=4)
    heading = ParagraphStyle("HoraryHeading", parent=body, fontSize=15, leading=20, spaceAfter=10)
    story = []

    def add(value, style=body):
        story.append(Paragraph(html.escape(str(value)), style))

    def section(value):
        story.append(Spacer(1, 12))
        add(value, heading)

    add("HORARY · Дэлгэрэнгүй тайлан", heading)
    add(report["question"])
    add(f'{report["local"]} · {report["timezone"]} · UTC {report["utc"]}')
    add(f'Өргөрөг {report["latitude"]}° · Уртраг {report["longitude"]}°')
    add("Тропик зодиак · Тэнцүү ордны систем")
    add(f'Асцендент {report["ascendant"]:.2f}° · MC {report["midheaven"]:.2f}°')
    section("Тэнгэрийн тооцоолсон дугуй")
    story.append(wheel(report))
    add("ASC зүүн талд. Тоонууд доорх гарагийн жагсаалттай харгалзана. Дотор шугамууд орб хамгийн бага 10 хүртэлх аспектыг тэмдэглэнэ.")
    section("Асуултын уламжлалт уншлага")
    for note in reading_notes(report):
        add(note)
    section("Гарагийн байрлал")
    for index, p in enumerate(report["planets"], 1):
        retrograde = " · урвуу хөдөлгөөн" if p["retrograde"] else ""
        add(f'{index}. {PLANETS.get(p["body"],p["body"])} · {p["sign"]} · {p["longitude"]:.2f}° · орд {p["house"]}{retrograde}')
    section("Сигнификаторууд")
    for rule in report["rules"]:
        add(f'Орд {rule["house"]} · {rule["sign"]} → {rule["significator"]}')
    section("Аспектууд")
    for aspect in report["aspects"]:
        add(f'{aspect["a"]} · {aspect["b"]} · {aspect["aspect"]} · {aspect["orb"]:.2f}° · {aspect["state"]}')
    section("Гарагийн төлөв")
    labels = {"domicile":"өөрийн орд", "detriment":"эсрэг орд", "exaltation":"өргөмжлөл", "fall":"уналт"}
    solar = {"cazimi":"нарны төвд", "combust":"наранд шатсан", "under-beams":"нарны туяан дор"}
    for entry in report["conditions"]:
        flags = [label for key, label in labels.items() if entry[key]]
        if entry["solar_condition"]:
            flags.append(solar[entry["solar_condition"]])
        add(entry["body"] + " · " + (", ".join(flags) or "—"))
    section("Өөрийн ордоор хүлээн авах")
    for entry in report["receptions"]:
        add(f'{entry["host"]} ← {entry["guest"]}')
    section("Эх сурвалж")
    add("William Lilly, Christian Astrology (1647), Books I–II · https://wellcomecollection.org/works/s7z7c46y")
    add("Astronomy Engine · https://github.com/cosinekitty/astronomy")
    add("Энэ тайлан тэнцүү байшингийн аргыг хэрэглэдэг. Аспектын орб 6°, ойртох эсэхийг гарагийн агшин зуурын хурднаас тооцсон.")
    add(report["engine"])
    add("Тайланд уламжлалт дүрмүүдээс сонгон хэрэглэсэн. Ирээдүйн үр дүнг баттай таамаглахгүй.")
    doc.build(story)
    return buffer.getvalue()

