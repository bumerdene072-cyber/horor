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
SIGN_NAMES = dict(zip(
    ("aries","taurus","gemini","cancer","leo","virgo","libra","scorpio","sagittarius","capricorn","aquarius","pisces"),
    ("Хонь","Үхэр","Ихэр","Мэлхий","Арслан","Охин","Жинлүүр","Хилэнц","Нум","Матар","Хумх","Загас"),
))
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


TOPICS = {
    "career": ("Ажил, албан үүрэг", "ажлын байр, үүрэг хариуцлага, мэргэжлийн шийдвэр",
               "Үүрэг, цалин, туршилтын хугацаа, шийдвэр гаргах хугацааг бичгээр тодруулбал юу өөрчлөгдөх вэ?"),
    "relationship": ("Харилцаа", "асуулт тавигч болон нөгөө талын харилцаа",
                     "Нөгөө талын үг, үйлдлээс юу баттай мэдэгдэж байна вэ? Ямар хүлээлтийг шууд ярилцах хэрэгтэй вэ?"),
    "money": ("Хувийн санхүү", "өөрийн орлого, нөөц, зардал",
              "Орлого, нэг удаагийн зардал, тогтмол зардлаа бодит баримтаар тусад нь тооцвол ямар зураг гарах вэ?"),
    "property": ("Орон байр, үл хөдлөх", "орон байр, газар, гэр бүлийн суурь нөхцөл",
                 "Өмчлөл, ашиглалтын нөхцөл, засварын зардал, нүүх хугацаанаас юуг баримтаар батлах хэрэгтэй вэ?"),
    "travel": ("Холын аялал", "холын аяллын зорилго, зохион байгуулалт",
               "Бичиг баримт, замын хувилбар, хугацаа, төсвөөс аль нь шийдвэрт хамгийн их нөлөөлж байна вэ?"),
    "education": ("Боловсрол", "суралцах, сургалтын сонголт, мэдлэг эзэмших",
                  "Элсэлтийн шалгуур, сургалтын хөтөлбөр, цагийн ачаалал, төлбөрөөс аль нь таны зорилгод нийцэх вэ?"),
    "general": ("Ерөнхий", "асуулт тавигчийн байр суурь, нөхцөл",
                "Яг ямар үр дүнг мэдэхийг хүсэж байгаа, хэн эсвэл юу оролцож байгааг нэг өгүүлбэрээр тодруулж болох уу?"),
}
HOUSES = (
    "өөрийн байр суурь, санаачилга", "орлого, нөөц, хувийн зардал",
    "мэдээлэл, бичиг баримт, ойрын харилцаа", "гэр орон, суурь нөхцөл",
    "бүтээлч ажил, сонирхол", "өдөр тутмын ажил, дадал",
    "нөгөө тал, тохиролцоо", "хамтын нөөц, өр төлбөр, хамаарал",
    "сургалт, холын аялал", "мэргэжил, үүрэг хариуцлага",
    "баг, дэмжлэг, холбоо сүлжээ", "далд хүчин зүйл, тусгаар байдал",
)
DIGNITIES = {
    "domicile": "өөрийн ордод байгаа тул уламжлалаар өөрийн нөөцөөр ажиллах боломжийг онцолдог",
    "exaltation": "өргөмжлөлтэй тул боломж болон өндөр хүлээлтийг хамтад нь авч үздэг",
    "detriment": "эсрэг ордод байгаа тул гаднын нөхцөлд зохицох шаардлагыг онцолдог",
    "fall": "уналтын ордод байгаа тул дэмжлэг, нөөцийн хүрэлцээг нягталдаг",
}
SOLAR = {"cazimi":"нарны төвийн ойролцоо", "combust":"Наранд шатсан гэж ангилагдсан",
         "under-beams":"Нарны туяан дор гэж ангилагдсан"}
ASPECT_CONTEXT = {
    "conjunction":"хоёр тал нэг цэгт төвлөрөх", "sextile":"ашиглаж болох боломж",
    "square":"шийдэх шаардлагатай зөрүү", "trine":"харьцангуй хялбар уялдаа",
    "opposition":"эсрэг байр суурь, тохиролцох хэрэгцээ",
}


def planet_name(body):
    return PLANETS.get(body, body)


def aspect_note(aspect):
    name=aspect["aspect"]
    state=aspect.get("state")
    direction={
        "applying":"Агшин зуурын хөдөлгөөнөөр өнцөг ойртож байгаа тул бүрэлдэж буй холбоо гэж уншина.",
        "separating":"Өнцөг холдож байгаа тул аль хэдийн үүссэн холбооны ул мөр гэж уншина.",
        "exact":"Тооцооллын нарийвчлалын хүрээнд үндсэн өнцөгтэй таарч байна.",
    }.get(state, "Энэ аспектын хөдөлгөөний төлөв хадгалагдаагүй.")
    return (f'{planet_name(aspect["a"])} – {planet_name(aspect["b"])}: '
            f'{ASPECT_LABELS.get(name,name)}, орб {aspect["orb"]:.2f}°. '
            f'Уламжлалт утга нь {ASPECT_CONTEXT.get(name,"гарагуудын уялдаа")}. {direction}')


def reading_sections(report):
    topic, meaning, check=TOPICS.get(report.get("category"),TOPICS["general"])
    rules=report.get("rules",[])
    bodies={p["body"]:p for p in report.get("planets",[])}
    conditions={p["body"]:p for p in report.get("conditions",[])}
    aspects=sorted(report.get("aspects",[]),key=lambda a:a["orb"])
    rulers={rule["significator"] for rule in rules}
    sections=[("Асуултыг хэрхэн зураглав", [
        f'{topic} сэдвийг сонгосон тул {meaning}-г голчлон авч үзлээ. '
        '1-р байшин асуулт тавигчийг төлөөлнө. Сонгосон сэдэв тусгай байшинтай бол түүний эзэн гарагийг хамт уншина.'
    ])]
    if len(rules)<2:
        sections[0][1].append("Тусдаа сэдвийн төлөөлөгч сонгогдоогүй тул хоёр талын холбооны тусгай дүгнэлт хийхгүй.")
    for rule in rules:
        ruler=rule["significator"]
        body=bodies.get(ruler)
        if not body:
            continue
        house=body["house"]
        note=(f'{rule["house"]}-р байшинг {planet_name(ruler)} төлөөлж байна. '
              f'Тэр гараг {house}-р байшинд байрласан тул «{HOUSES[house-1]}» '
              'гэсэн нөхцөлийг энэ төлөөлөгчийн хувьд давхар харгалзана.')
        condition=conditions.get(ruler,{})
        flags=[value for key,value in DIGNITIES.items() if condition.get(key)]
        detail="; ".join(flags) if flags else "Өөрийн орд, өргөмжлөл, эсрэг орд болон уналтын үндсэн дөрвөн төлөвөөс аль нь ч илрээгүй."
        solar=SOLAR.get(condition.get("solar_condition"))
        if solar:
            detail+=f" Нарны харьцаа: {solar}."
        if body.get("retrograde"):
            detail+=" Урвуу хөдөлгөөн нь уламжлалт уншлагад эргэн хэлэлцэх, өмнөх нөхцөл сэргэх сэдвийг нэмдэг."
        sections.append(("Асуулт тавигч" if rule["house"]==1 else f"Сэдвийн төлөөлөгч · {topic}",[note,detail]))
    if len(rules)>1:
        direct=[a for a in aspects if {a["a"],a["b"]}==rulers]
        if len(rulers)==1:
            evidence=["Нэг гараг хоёр байшинг төлөөлж байгаа тул нэг гарагийн хоёр өөр үүргийг авч үзнэ. Хоёр талын шууд аспектаар дүгнэх боломжгүй."]
        elif direct:
            evidence=[aspect_note(a) for a in direct]
        else:
            evidence=["Төлөөлөгч хоёр гарагийн хооронд хэрэглэсэн 6° орб дотор үндсэн аспект илрээгүй. Иймээс шууд холбоо бүрэлдэж байна гэж энэ шалгуураар дүгнэхгүй."]
        for reception in report.get("receptions",[]):
            if {reception["host"],reception["guest"]}==rulers:
                evidence.append(f'{planet_name(reception["guest"])} нь {planet_name(reception["host"])}-ын эзэмшлийн ордод байна. Уламжлалт уншлагад хүлээн авах холбоог илтгэх боловч дангаараа үр дүн тогтоохгүй.')
        sections.append(("Төлөөлөгчдийн холбоо",evidence))
    if "Moon" in bodies:
        moon=bodies["Moon"]
        moon_notes=[f'Сар {moon["house"]}-р байшинд байна. Энэ байрлалыг «{HOUSES[moon["house"]-1]}» сэдэвтэй холбон нөхцөл хэрхэн өрнөж байгааг уншдаг.']
        contacts=[a for a in aspects if "Moon" in (a["a"],a["b"]) and ({a["a"],a["b"]}-{"Moon"}) & rulers]
        moon_notes.extend(aspect_note(a) for a in contacts[:3])
        if not contacts:
            moon_notes.append("Энэ агшны жагсаалтад Сарнаас бусад гол төлөөлөгч рүү 6° дотор үндсэн аспект илрээгүй. Зөвхөн энэ мэдээллээр Сар цаашид аспект үүсгэх эсэхийг тогтоохгүй.")
        sections.append(("Сар ба явц",moon_notes))
    sections.append(("Асуултаа нягтлах нь", [check,
        "Тайлал нь оруулсан асуулт, сонгосон сэдэв, асуулт тавьсан агшны байрлалд хамаарна. Тодорхой огноо, үр дүнг эндээс батлах боломжгүй."]))
    return sections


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
    subheading = ParagraphStyle("HorarySubheading", parent=body, fontSize=11, textColor=INK,
                               keepWithNext=True, spaceBefore=7)
    for title, notes in reading_sections(report):
        add(title, subheading)
        for note in notes:
            add(note)
    section("Гарагийн байрлал")
    for index, p in enumerate(report["planets"], 1):
        retrograde = " · урвуу хөдөлгөөн" if p["retrograde"] else ""
        add(f'{index}. {PLANETS.get(p["body"],p["body"])} · {SIGN_NAMES.get(p["sign"],p["sign"])} · {round(p["longitude"],2)%360:.2f}° · байшин {p["house"]}{retrograde}')
    section("Сигнификаторууд")
    for rule in report["rules"]:
        add(f'Байшин {rule["house"]} · {SIGN_NAMES.get(rule["sign"],rule["sign"])} → {planet_name(rule["significator"])}')
    section("Аспектууд")
    for aspect in report["aspects"]:
        add(f'{planet_name(aspect["a"])} · {planet_name(aspect["b"])} · {ASPECT_LABELS.get(aspect["aspect"],aspect["aspect"])} · {aspect["orb"]:.2f}° · {STATES.get(aspect.get("state"),"тодорхойгүй")}')
    section("Гарагийн төлөв")
    labels = {"domicile":"өөрийн орд", "detriment":"эсрэг орд", "exaltation":"өргөмжлөл", "fall":"уналт"}
    solar = {"cazimi":"нарны төвд", "combust":"наранд шатсан", "under-beams":"нарны туяан дор"}
    for entry in report["conditions"]:
        flags = [label for key, label in labels.items() if entry[key]]
        if entry["solar_condition"]:
            flags.append(solar[entry["solar_condition"]])
        add(planet_name(entry["body"]) + " · " + (", ".join(flags) or "—"))
    section("Өөрийн ордоор хүлээн авах")
    for entry in report["receptions"]:
        add(f'{planet_name(entry["host"])} ← {planet_name(entry["guest"])}')
    section("Эх сурвалж")
    add("William Lilly, Christian Astrology (1647), Books I–II · https://wellcomecollection.org/works/s7z7c46y")
    add("Astronomy Engine · https://github.com/cosinekitty/astronomy")
    add("Энэ тайлан тэнцүү байшингийн аргыг хэрэглэдэг. Аспектын орб 6°, ойртох эсэхийг гарагийн агшин зуурын хурднаас тооцсон.")
    add(report["engine"])
    add("Тайланд уламжлалт дүрмүүдээс сонгон хэрэглэсэн. Ирээдүйн үр дүнг баттай таамаглахгүй.")
    doc.build(story)
    return buffer.getvalue()

