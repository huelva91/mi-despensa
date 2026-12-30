"""Parser bilingüe (ES/EN) para dictados y entradas rápidas de lista de la compra.

Convierte frases naturales en español o inglés como:
  - "2 litros de leche desnatada, una barra de pan y media docena de huevos"
  - "un kilo y medio de patatas y 3 manzanas"
  - "two liters of skim milk, a loaf of bread and half a dozen eggs"
  - "one and a half pounds of tomatoes and 3 apples"
en pares estructurados `(producto, especificacion)` listos para guardar.
"""

from dataclasses import dataclass
import re
from typing import List, Sequence, Tuple

NUMBER_WORDS = {
    # Español
    "un": "1",
    "uno": "1",
    "una": "1",
    "dos": "2",
    "tres": "3",
    "cuatro": "4",
    "cinco": "5",
    "seis": "6",
    "siete": "7",
    "ocho": "8",
    "nueve": "9",
    "diez": "10",
    "once": "11",
    "doce": "12",
    "trece": "13",
    "catorce": "14",
    "quince": "15",
    "dieciséis": "16",
    "dieciseis": "16",
    "diecisiete": "17",
    "dieciocho": "18",
    "diecinueve": "19",
    "veinte": "20",
    "veintiún": "21",
    "veintiun": "21",
    "veintiuno": "21",
    "veintiuna": "21",
    "veintidós": "22",
    "veintidos": "22",
    "veintitrés": "23",
    "veintitres": "23",
    "veinticuatro": "24",
    "veinticinco": "25",
    "treinta": "30",
    "cuarenta": "40",
    "cincuenta": "50",
    "sesenta": "60",
    "setenta": "70",
    "ochenta": "80",
    "noventa": "90",
    "cien": "100",
    "ciento": "100",
    "doscientos": "200",
    "doscientas": "200",
    "trescientos": "300",
    "trescientas": "300",
    "cuatrocientos": "400",
    "cuatrocientas": "400",
    "quinientos": "500",
    "quinientas": "500",
    "mil": "1000",
    # English
    "a": "1",
    "an": "1",
    "one": "1",
    "two": "2",
    "three": "3",
    "four": "4",
    "five": "5",
    "six": "6",
    "seven": "7",
    "eight": "8",
    "nine": "9",
    "ten": "10",
    "eleven": "11",
    "twelve": "12",
    "thirteen": "13",
    "fourteen": "14",
    "fifteen": "15",
    "sixteen": "16",
    "seventeen": "17",
    "eighteen": "18",
    "nineteen": "19",
    "twenty": "20",
    "thirty": "30",
    "forty": "40",
    "fifty": "50",
    "sixty": "60",
    "seventy": "70",
    "eighty": "80",
    "ninety": "90",
    "hundred": "100",
    "thousand": "1000",
}

ES_TENS_WORDS = {
    "treinta": 30,
    "cuarenta": 40,
    "cincuenta": 50,
    "sesenta": 60,
    "setenta": 70,
    "ochenta": 80,
    "noventa": 90,
}

ES_UNITS_WORDS = {
    "un": 1,
    "uno": 1,
    "una": 1,
    "dos": 2,
    "tres": 3,
    "cuatro": 4,
    "cinco": 5,
    "seis": 6,
    "siete": 7,
    "ocho": 8,
    "nueve": 9,
}

EN_TENS_WORDS = {
    "twenty": 20,
    "thirty": 30,
    "forty": 40,
    "fifty": 50,
    "sixty": 60,
    "seventy": 70,
    "eighty": 80,
    "ninety": 90,
}

EN_UNITS_WORDS = {
    "one": 1,
    "two": 2,
    "three": 3,
    "four": 4,
    "five": 5,
    "six": 6,
    "seven": 7,
    "eight": 8,
    "nine": 9,
}

UNITS = (
    # Español
    "kilogramos",
    "kilogramo",
    "kilos",
    "kilo",
    "kg",
    "gramos",
    "gramo",
    "gr",
    "g",
    "litros",
    "litro",
    "mililitros",
    "mililitro",
    "ml",
    "cl",
    "l",
    "docenas",
    "docena",
    "paquetes",
    "paquete",
    "bolsas",
    "bolsa",
    "botellas",
    "botella",
    "garrafas",
    "garrafa",
    "briks",
    "brik",
    "bricks",
    "brick",
    "cartones",
    "cartón",
    "carton",
    "latas",
    "lata",
    "botes",
    "bote",
    "tarros",
    "tarro",
    "frascos",
    "frasco",
    "cajas",
    "caja",
    "bandejas",
    "bandeja",
    "barras",
    "barra",
    "piezas",
    "pieza",
    "unidades",
    "unidad",
    "sobres",
    "sobre",
    "rollos",
    "rollo",
    "packs",
    "pack",
    "manojos",
    "manojo",
    "racimos",
    "racimo",
    "cabezas",
    "cabeza",
    "dientes",
    "diente",
    "lonchas",
    "loncha",
    "filetes",
    "filete",
    "rodajas",
    "rodaja",
    "tarrinas",
    "tarrina",
    "tabletas",
    "tableta",
    "cuñas",
    "cuña",
    "trozos",
    "trozo",
    "mallas",
    "malla",
    "tubos",
    "tubo",
    "bolsitas",
    "bolsita",
    "cajitas",
    "cajita",
    "botellines",
    "botellín",
    "botellin",
    "pares",
    "par",
    "cuartos",
    "cuarto",
    # English
    "kilograms",
    "kilogram",
    "pounds",
    "pound",
    "lbs",
    "lb",
    "ounces",
    "ounce",
    "oz",
    "grams",
    "gram",
    "liters",
    "liter",
    "litres",
    "litre",
    "milliliters",
    "milliliter",
    "gallons",
    "gallon",
    "pints",
    "pint",
    "cups",
    "cup",
    "dozens",
    "dozen",
    "packets",
    "packet",
    "packages",
    "package",
    "bags",
    "bag",
    "bottles",
    "bottle",
    "jugs",
    "jug",
    "cartons",
    "carton",
    "cans",
    "can",
    "tins",
    "tin",
    "jars",
    "jar",
    "boxes",
    "box",
    "trays",
    "tray",
    "loaves",
    "loaf",
    "slices",
    "slice",
    "pieces",
    "piece",
    "units",
    "unit",
    "rolls",
    "roll",
    "bunches",
    "bunch",
    "heads",
    "head",
    "cloves",
    "clove",
    "fillets",
    "fillet",
    "bars",
    "bar",
    "tubes",
    "tube",
    "pouches",
    "pouch",
    "pairs",
    "pair",
    "quarters",
    "quarter",
    "tubs",
    "tub",
    "containers",
    "container",
    "sticks",
    "stick",
)

_UNITS_PATTERN = "|".join(sorted((re.escape(u) for u in set(UNITS)), key=len, reverse=True))
_NUM_WORDS_PATTERN = "|".join(
    sorted((re.escape(w) for w in NUMBER_WORDS), key=len, reverse=True)
)
_QTY_TOKEN = rf"(?:\d+(?:[.,/]\d+)?|medio|media|half\s+a|half\s+an|a\s+half|half|{_NUM_WORDS_PATTERN})"

_TRAILING_FILLERS_RE = re.compile(
    r"(?:\s+(?:a|en)\s+(?:la|mi)\s+lista(?:\s+de\s+la\s+compra)?|\s+(?:to|on|in)\s+(?:the|my)\s+(?:shopping\s+)?list|\s+por\s+favor|\s+gracias|\s+please|\s+thanks?)+$",
    re.IGNORECASE,
)
_LEADING_FILLERS_RE = re.compile(
    r"^(?:por\s+favor\s+|please\s+|también\s+|tambien\s+|además\s+|ademas\s+|más\s+|mas\s+|also\s+|plus\s+|que\s+añada\s+|añade\s+|apunta\s+|pon\s+|add\s+|put\s+|buy\s+)+",
    re.IGNORECASE,
)
_LEADING_ARTICLES_RE = re.compile(
    r"^(?:el|la|los|las|un|una|unos|unas|algo\s+de|the|some|a|an)\s+",
    re.IGNORECASE,
)
_COMPOUND_ES_TENS_RE = re.compile(
    r"\b("
    + "|".join(ES_TENS_WORDS.keys())
    + r")\s+y\s+("
    + "|".join(ES_UNITS_WORDS.keys())
    + r")\b",
    re.IGNORECASE,
)
_COMPOUND_EN_TENS_RE = re.compile(
    r"\b("
    + "|".join(EN_TENS_WORDS.keys())
    + r")[\s-]+("
    + "|".join(EN_UNITS_WORDS.keys())
    + r")\b",
    re.IGNORECASE,
)
_PROTECTED_FRACTION_RE = re.compile(
    rf"\b(?P<head>{_UNITS_PATTERN}|{_NUM_WORDS_PATTERN}|\d+)\s+(?P<frac>(?:y\s+(?:medio|media|cuarto))|(?:and\s+a\s+(?:half|quarter)))\b",
    re.IGNORECASE,
)
_ITEM_SPLIT_RE = re.compile(
    r"\s*(?:,|;|\s+y\s+también\s+|\s+y\s+tambien\s+|\s+también\s+|\s+tambien\s+|\s+and\s+also\s+|\s+plus\s+|\s+and\s+|\s+y\s+|\s+e\s+)\s*",
    re.IGNORECASE,
)
_FRACTION_OF_UNIT_RE = re.compile(
    rf"^(?P<qty>(?:un|dos|tres)\s+cuartos?|(?:a|one|two|three)\s+quarters?)\s+(?P<prep>de|of)\s+(?:a\s+|an\s+)?(?P<unit>{_UNITS_PATTERN})\s+(?:de|of)\s+(?P<item>.+)$",
    re.IGNORECASE,
)
# e.g. "one and a half kilos of potatoes" / "1 and a half pounds of tomatoes"
_QTY_FRAC_UNIT_ITEM_RE = re.compile(
    rf"^(?P<qty>{_QTY_TOKEN})\s+(?P<frac>and\s+a\s+(?:half|quarter))\s+(?P<unit>{_UNITS_PATTERN})(?:\s+(?:of|de))?\s+(?P<item>.+)$",
    re.IGNORECASE,
)
# e.g. "2 litros de leche", "un kilo y medio de patatas", "two liters of skim milk", "a loaf of bread", "half a dozen of eggs"
_QTY_UNIT_PREP_ITEM_RE = re.compile(
    rf"^(?P<qty>{_QTY_TOKEN})\s+(?P<unit>{_UNITS_PATTERN})(?P<frac>\s+(?:y\s+(?:medio|media|cuarto)|and\s+a\s+(?:half|quarter)))?\s+(?:de|of)\s+(?P<item>.+)$",
    re.IGNORECASE,
)
# e.g. "2 liters skim milk", "half a dozen eggs", "a dozen eggs", "3 bottles water"
_QTY_UNIT_ITEM_RE = re.compile(
    rf"^(?P<qty>\d+(?:[.,/]\d+)?|half\s+a|half\s+an|a\s+half|half|{_NUM_WORDS_PATTERN})\s+(?P<unit>{_UNITS_PATTERN})(?P<frac>\s+(?:y\s+(?:medio|media|cuarto)|and\s+a\s+(?:half|quarter)))?\s+(?P<item>.+)$",
    re.IGNORECASE,
)
_HALF_ITEM_RE = re.compile(
    r"^(?P<qty>medio|media|half\s+a|half\s+an|half)\s+(?P<item>.+)$",
    re.IGNORECASE,
)
_NON_ONE_WORDS = "|".join(
    sorted(
        (re.escape(w) for w, v in NUMBER_WORDS.items() if v != "1"),
        key=len,
        reverse=True,
    )
)
_QTY_ONLY_ITEM_RE = re.compile(
    rf"^(?P<qty>\d+(?:[.,/]\d+)?|{_NON_ONE_WORDS})\s+(?P<item>.+)$",
    re.IGNORECASE,
)

_FRACTION_PLACEHOLDER = "__LIXTA_FRAC__"


@dataclass(frozen=True)
class ParsedItem:
    name: str
    specification: str = ""

    def as_tuple(self) -> Tuple[str, str]:
        return (self.name, self.specification)


def _capitalize_first(text: str) -> str:
    text = text.strip()
    if not text:
        return ""
    return text[0].upper() + text[1:]


def _normalize_qty(raw_qty: str) -> str:
    q = re.sub(r"\s+", " ", raw_qty.strip().lower())
    return NUMBER_WORDS.get(q, q)


def _collapse_compound_numbers(text: str) -> str:
    def _replace_es(match: re.Match) -> str:
        tens = ES_TENS_WORDS[match.group(1).lower()]
        unit = ES_UNITS_WORDS[match.group(2).lower()]
        return str(tens + unit)

    def _replace_en(match: re.Match) -> str:
        tens = EN_TENS_WORDS[match.group(1).lower()]
        unit = EN_UNITS_WORDS[match.group(2).lower()]
        return str(tens + unit)

    text = _COMPOUND_ES_TENS_RE.sub(_replace_es, text)
    return _COMPOUND_EN_TENS_RE.sub(_replace_en, text)


def _parse_single_segment(segment: str) -> ParsedItem:
    text = segment.strip(" .,:;")
    text = _LEADING_FILLERS_RE.sub("", text).strip()
    text = _TRAILING_FILLERS_RE.sub("", text).strip()
    if not text:
        return ParsedItem(name="", specification="")

    m = _FRACTION_OF_UNIT_RE.match(text)
    if m:
        prep = m.group("prep").lower()
        spec = f"{m.group('qty').lower()} {prep} {m.group('unit').lower()}"
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=spec)

    m = _QTY_FRAC_UNIT_ITEM_RE.match(text)
    if m:
        qty = _normalize_qty(m.group("qty"))
        frac = re.sub(r"\s+", " ", m.group("frac").lower())
        unit = m.group("unit").lower()
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=f"{qty} {frac} {unit}")

    m = _QTY_UNIT_PREP_ITEM_RE.match(text)
    if m:
        qty = _normalize_qty(m.group("qty"))
        unit = m.group("unit").lower()
        frac = (m.group("frac") or "").lower()
        if qty == "1" and unit in ("cuarto", "par"):
            spec = f"un {unit}{frac}"
        else:
            spec = f"{qty} {unit}{frac}"
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=spec.strip())

    m = _QTY_UNIT_ITEM_RE.match(text)
    if m:
        qty = _normalize_qty(m.group("qty"))
        unit = m.group("unit").lower()
        frac = (m.group("frac") or "").lower()
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=f"{qty} {unit}{frac}".strip())

    m = _HALF_ITEM_RE.match(text)
    if m:
        qty = re.sub(r"\s+", " ", m.group("qty").lower())
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=qty)

    m = _QTY_ONLY_ITEM_RE.match(text)
    if m:
        qty = _normalize_qty(m.group("qty"))
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=qty)

    cleaned = _LEADING_ARTICLES_RE.sub("", text).strip()
    return ParsedItem(name=_capitalize_first(cleaned or text), specification="")


def parse_shopping_utterance(utterance: str) -> List[ParsedItem]:
    if not utterance or not utterance.strip():
        return []

    text = re.sub(r"\s+", " ", utterance.strip())
    text = _LEADING_FILLERS_RE.sub("", text).strip()
    text = _TRAILING_FILLERS_RE.sub("", text).strip()
    text = _collapse_compound_numbers(text)

    saved_fractions: List[str] = []

    def _protect(match: re.Match) -> str:
        idx = len(saved_fractions)
        saved_fractions.append(match.group("frac"))
        return f"{match.group('head')} {_FRACTION_PLACEHOLDER}{idx}__"

    protected = _PROTECTED_FRACTION_RE.sub(_protect, text)

    raw_segments = _ITEM_SPLIT_RE.split(protected)
    parsed: List[ParsedItem] = []
    for raw in raw_segments:
        segment = raw
        for idx, frac in enumerate(saved_fractions):
            segment = segment.replace(f"{_FRACTION_PLACEHOLDER}{idx}__", frac)
        item = _parse_single_segment(segment)
        if item.name:
            parsed.append(item)

    return parsed


def _spanish_conjunction(next_word: str) -> str:
    word = next_word.strip().lower()
    if not word:
        return "y"
    if word.startswith(("hie", "hia")):
        return "y"
    if word.startswith(("i", "í", "hi", "hí")):
        return "e"
    return "y"


def join_spanish_list(phrases: Sequence[str]) -> str:
    clean = [p.strip() for p in phrases if p and p.strip()]
    if not clean:
        return ""
    if len(clean) == 1:
        return clean[0]
    conj = _spanish_conjunction(clean[-1])
    if len(clean) == 2:
        return f"{clean[0]} {conj} {clean[1]}"
    return f"{', '.join(clean[:-1])} {conj} {clean[-1]}"


def join_spoken_list(phrases: Sequence[str], lang: str = "es") -> str:
    if lang == "en":
        clean = [p.strip() for p in phrases if p and p.strip()]
        if not clean:
            return ""
        if len(clean) == 1:
            return clean[0]
        if len(clean) == 2:
            return f"{clean[0]} and {clean[1]}"
        return f"{', '.join(clean[:-1])} and {clean[-1]}"
    return join_spanish_list(phrases)


def format_item_for_speech(name: str, specification: str = "") -> str:
    if specification:
        return f"{name}, {specification}"
    return name
