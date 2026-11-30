"""Versioned records seeded from edition-specific primary sources."""

VERSION = "2026.11.30.1"
ACCESSED = "2026-11-30"

SOURCES = [
    ("vam-tarot-history", "A history of tarot cards", "Rebecca Billingham, Ruth Hibbard, Josephine Nardecchia", "2026-07-16", "Victoria and Albert Museum", "https://www.vam.ac.uk/articles/tarot-cards", "museum article", "Tarot history and museum collection context", "reference-only"),
    ("tarostarot-rws-json", "Tarot Card Data: 78 Rider–Waite–Smith cards", "Taro's Tarot", None, "Taro's Tarot", "https://tarostarot.com/tarot-card-data", "modern dataset", "Version 1.0.2, publisher states CC BY 4.0 for data", "reference-only"),
    ("wopc-tarot-timeline", "History of Tarot and Playing Cards: Timeline & Origins", "The World of Playing Cards", None, "The World of Playing Cards", "https://www.wopc.co.uk/the-history-of-playing-cards/history-of-tarot-and-playing-cards-complete-timeline", "historical overview", "Timeline and bibliography", "reference-only"),
    ("euronews-tarot", "From Italian courts to TikTok", "Euronews", "2025-04-25", "Euronews", "https://www.euronews.com/2025/04/25/from-italian-courts-to-tiktok-how-tarot-became-a-tool-for-reflection-and-resistance", "journalism", "Modern cultural context", "reference-only"),
    ("lilly-1647-wellcome", "Christian Astrology, 1647 edition", "William Lilly", "1647", "Wellcome Collection", "https://wellcomecollection.org/works/s7z7c46y", "primary", "Linked first-edition catalogue record", "reference-only"),
    ("jpl-horizons-api", "Horizons API", "NASA Jet Propulsion Laboratory", None, "NASA JPL", "https://ssd-api.jpl.nasa.gov/doc/horizons.html", "technical reference", "Independent ephemeris reference for comparisons", "reference-only"),
    ("swiss-ephemeris", "Swiss Ephemeris", "Astrodienst", None, "Astrodienst", "https://www.astro.com/swisseph/swephinfo_e.htm", "technical reference", "Ephemeris and licensing options", "reference-only"),
    ("bnf-noblet", "Jeu de tarot à enseignes italiennes dit tarot Noblet", "Jean Noblet", "ca. 1659", "Bibliothèque nationale de France", "https://catalogue.bnf.fr/ark:/12148/cb43634904c", "collection catalogue", "Bibliographic record", "source-checked"),
    ("astronomy-engine", "Astronomy Engine 2.1.19", "Don Cross", None, "Astronomy Engine", "https://github.com/cosinekitty/astronomy/tree/v2.1.19", "technical reference", "Python API, angle and phase computation", "source-checked"),
    ("waite-1922-p283", "The Greater Arcana and Their Divinatory Meanings", "Arthur Edward Waite", "1922", "Wikisource", "https://en.wikisource.org/wiki/Page:The_Pictorial_Key_to_the_Tarot.pdf/296", "primary", "Part III, section 3, p. 283", "source-checked"),
    ("waite-1922", "The Pictorial Key to the Tarot", "Arthur Edward Waite", "1922 reprint, first published 1910", "Wikisource", "https://en.wikisource.org/wiki/The_Pictorial_Key_to_the_Tarot", "primary", "Parts II–III", "source-checked"),
    ("morgan-m630", "Visconti-Sforza Tarot Cards, MS M.630.1–35", "The Morgan Library & Museum", None, "The Morgan Library & Museum", "https://www.themorgan.org/manuscript/158525", "collection catalogue", "Curatorial comments", "source-checked"),
    ("lilly-1647", "Christian Astrology", "William Lilly", "1647", "Wellcome Collection", "https://wellcomecollection.org/works/mgg37ncu", "primary", "Catalogue metadata", "source-checked"),
    ("jpl-horizons", "Horizons System", "NASA Jet Propulsion Laboratory", None, "NASA JPL", "https://ssd.jpl.nasa.gov/horizons/app.html", "technical reference", "Ephemeris interface", "reference-only"),
]
DECKS = [
    ("rws", "Rider–Waite–Smith", "Pamela Colman Smith", "William Rider & Son", "waite-1922", "complete-inventory", 78),
    ("marseille-noblet", "Tarot de Marseille · Jean Noblet", "Jean Noblet", None, "bnf-noblet", "collection-reference", None),
    ("visconti-sforza", "Visconti–Sforza · MS M.630", None, None, "morgan-m630", "collection-reference", None),
]
MAJORS = (
    "The Fool", "The Magician", "The High Priestess", "The Empress",
    "The Emperor", "The Hierophant", "The Lovers", "The Chariot",
    "Strength", "The Hermit", "Wheel of Fortune", "Justice",
    "The Hanged Man", "Death", "Temperance", "The Devil",
    "The Tower", "The Star", "The Moon", "The Sun", "Judgement", "The World",
)
SUITS = ("Wands", "Cups", "Swords", "Pentacles")
RANKS = (
    "Ace", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight",
    "Nine", "Ten", "Page", "Knight", "Queen", "King",
)

def card_rows():
    for number, name in enumerate(MAJORS):
        yield (f"rws-major-{number:02}", "rws", number, name, "major", None, None, "waite-1922")
    for suit in SUITS:
        for rank, name in enumerate(RANKS, 1):
            yield (f"rws-{suit.lower()}-{rank:02}", "rws", None, f"{name} of {suit}", "minor", suit, rank, "waite-1922")

# These layouts are editorial, including the position labels.
SPREADS = {
    "celtic": [
        ("Present situation", "Одоогийн нөхцөл"), ("Challenge", "Сорилт"),
        ("Aim", "Зорилго"), ("Foundation", "Суурь"), ("Recent past", "Ойрын өнгөрсөн"),
        ("Near future", "Ойрын ирээдүй"), ("Your stance", "Таны байр суурь"),
        ("Environment", "Орчин"), ("Hopes and fears", "Итгэл найдвар ба айдас"),
        ("Possible outcome", "Боломжит үр дүн"),
    ],
    "single": [("Reflection", "Эргэцүүлэл")],
    "three": [("Situation", "Нөхцөл байдал"), ("Challenge", "Сорилт"), ("Next step", "Дараагийн алхам")],
    "timeline": [("Past", "Өнгөрсөн"), ("Present", "Одоо"), ("Future", "Ирээдүй")],
    "relationship": [("Your perspective", "Таны байр суурь"), ("Their perspective", "Нөгөө талын байр суурь"), ("Shared dynamic", "Харилцааны төлөв")],
    "career": [("Current situation", "Одоогийн нөхцөл"), ("Opportunity", "Боломж"), ("Next step", "Дараагийн алхам")],
    "decision": [("Option A", "А сонголт"), ("Option B", "Б сонголт"), ("Consideration", "Анхаарах зүйл")],
}

# Original paraphrases of selected entries in Waite, Part III, section 3.
INTERPRETATIONS = [
    (1, "upright", "Waite associates the card with adept action and self-assurance.",
     "Уэйт энэ картыг чадварлаг үйлдэл, өөртөө итгэх итгэлтэй холбодог."),
    (1, "reversed", "Some of Waite’s associations are unease and loss of standing.",
     "Уэйтийн дурдсан утгын зарим нь сэтгэл тавгүйтэх, нэр хүнд буурахтай холбоотой."),
    (2, "upright", "Waite links this card with discretion, wisdom and knowledge that remains hidden.",
     "Уэйт энэ картыг дуугүй хадгалсан нууц, мэргэн ухаан, хараахан ил болоогүй мэдлэгтэй холбодог."),
    (2, "reversed", "Two possibilities in Waite’s account are strong feeling and superficial understanding.",
     "Уэйтийн тайлбарт хүчтэй сэтгэл хөдлөл, өнгөц ойлголт гэсэн боломжит утгууд бий."),
    (3, "upright", "Waite includes productivity and initiative among the possible meanings.",
     "Уэйт бүтээлч үр дүн, санаачилгыг боломжит утгад багтаадаг."),
    (3, "reversed", "Waite offers clarity about a tangled situation and, in another reading, indecision.",
     "Уэйт нэг тайлбарт ээдрээ тайлагдах, өөр тайлбарт шийдвэртээ эргэлзэхийг дурдсан."),
]
