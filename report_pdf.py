"""PDF export for paid detailed reports."""
import html
import os
from io import BytesIO
from threading import Lock

from reportlab.lib.styles import ParagraphStyle
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer

FONT_LOCK = Lock()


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
    section("Гарагийн байрлал")
    for p in report["planets"]:
        retrograde = " · урвуу хөдөлгөөн" if p["retrograde"] else ""
        add(f'{p["body"]} · {p["sign"]} · {p["longitude"]:.2f}° · орд {p["house"]}{retrograde}')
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
    add("William Lilly, Christian Astrology (1647), Book I")
    add(report["engine"])
    add("Тайланд уламжлалт дүрмүүдээс сонгон хэрэглэсэн. Ирээдүйн үр дүнг баттай таамаглахгүй.")
    doc.build(story)
    return buffer.getvalue()
