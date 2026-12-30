"""Parser en español para dictados y entradas rápidas de lista de la compra.

Convierte frases naturales como:
  - "2 litros de leche desnatada, una barra de pan y media docena de huevos"
  - "un kilo y medio de patatas y 3 manzanas"
  - "café e infusiones"
en pares estructurados `(producto, especificacion)` listos para guardar.
"""

from dataclasses import dataclass
import re
from typing import List, Sequence, Tuple

SPANISH_NUMBERS = {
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
}

TENS_WORDS = {
    "treinta": 30,
    "cuarenta": 40,
    "cincuenta": 50,
    "sesenta": 60,
    "setenta": 70,
    "ochenta": 80,
    "noventa": 90,
}

UNITS_WORDS = {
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

UNITS = (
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
)

_UNITS_PATTERN = "|".join(re.escape(u) for u in UNITS)
_NUM_WORDS_PATTERN = "|".join(
    sorted((re.escape(w) for w in SPANISH_NUMBERS), key=len, reverse=True)
)
_QTY_TOKEN = rf"(?:\d+(?:[.,/]\d+)?|medio|media|{_NUM_WORDS_PATTERN})"

_TRAILING_FILLERS_RE = re.compile(
    r"(?:\s+(?:a|en)\s+(?:la|mi)\s+lista(?:\s+de\s+la\s+compra)?|\s+por\s+favor|\s+gracias)+$",
    re.IGNORECASE,
)
_LEADING_FILLERS_RE = re.compile(
    r"^(?:por\s+favor\s+|también\s+|tambien\s+|además\s+|ademas\s+|más\s+|mas\s+|que\s+añada\s+|añade\s+|apunta\s+|pon\s+)+",
    re.IGNORECASE,
)
_LEADING_ARTICLES_RE = re.compile(
    r"^(?:el|la|los|las|un|una|unos|unas|algo\s+de)\s+",
    re.IGNORECASE,
)
_COMPOUND_TENS_RE = re.compile(
    r"\b("
    + "|".join(TENS_WORDS.keys())
    + r")\s+y\s+("
    + "|".join(UNITS_WORDS.keys())
    + r")\b",
    re.IGNORECASE,
)
_PROTECTED_FRACTION_RE = re.compile(
    rf"\b(?P<unit>{_UNITS_PATTERN})\s+(?P<frac>y\s+(?:medio|media|cuarto))\b",
    re.IGNORECASE,
)
_ITEM_SPLIT_RE = re.compile(
    r"\s*(?:,|;|\s+y\s+también\s+|\s+y\s+tambien\s+|\s+también\s+|\s+tambien\s+|\s+y\s+|\s+e\s+)\s*",
    re.IGNORECASE,
)
_FRACTION_OF_UNIT_RE = re.compile(
    rf"^(?P<qty>(?:un|dos|tres)\s+cuartos?)\s+de\s+(?P<unit>{_UNITS_PATTERN})\s+de\s+(?P<item>.+)$",
    re.IGNORECASE,
)
_QTY_UNIT_DE_ITEM_RE = re.compile(
    rf"^(?P<qty>{_QTY_TOKEN})\s+(?P<unit>{_UNITS_PATTERN})(?P<frac>\s+y\s+(?:medio|media|cuarto))?\s+de\s+(?P<item>.+)$",
    re.IGNORECASE,
)
_QTY_UNIT_ITEM_RE = re.compile(
    rf"^(?P<qty>\d+(?:[.,/]\d+)?)\s+(?P<unit>{_UNITS_PATTERN})\s+(?P<item>.+)$",
    re.IGNORECASE,
)
_HALF_ITEM_RE = re.compile(
    r"^(?P<qty>medio|media)\s+(?P<item>.+)$",
    re.IGNORECASE,
)
_NON_ONE_WORDS = "|".join(
    sorted(
        (re.escape(w) for w, v in SPANISH_NUMBERS.items() if v != "1"),
        key=len,
        reverse=True,
    )
)
_QTY_ONLY_ITEM_RE = re.compile(
    rf"^(?P<qty>\d+(?:[.,/]\d+)?|{_NON_ONE_WORDS})\s+(?P<item>.+)$",
    re.IGNORECASE,
)

_FRACTION_PLACEHOLDER = "__DESPENSA_FRAC__"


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
    q = raw_qty.strip().lower()
    return SPANISH_NUMBERS.get(q, q)


def _collapse_compound_numbers(text: str) -> str:
    def _replace(match: re.Match) -> str:
        tens = TENS_WORDS[match.group(1).lower()]
        unit = UNITS_WORDS[match.group(2).lower()]
        return str(tens + unit)

    return _COMPOUND_TENS_RE.sub(_replace, text)


def _parse_single_segment(segment: str) -> ParsedItem:
    text = segment.strip(" .,:;")
    text = _LEADING_FILLERS_RE.sub("", text).strip()
    text = _TRAILING_FILLERS_RE.sub("", text).strip()
    if not text:
        return ParsedItem(name="", specification="")

    m = _FRACTION_OF_UNIT_RE.match(text)
    if m:
        spec = f"{m.group('qty').lower()} de {m.group('unit').lower()}"
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=spec)

    m = _QTY_UNIT_DE_ITEM_RE.match(text)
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
        item = _LEADING_ARTICLES_RE.sub("", m.group("item").strip())
        return ParsedItem(name=_capitalize_first(item), specification=f"{qty} {unit}")

    m = _HALF_ITEM_RE.match(text)
    if m:
        qty = m.group("qty").lower()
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
        return f"{match.group('unit')} {_FRACTION_PLACEHOLDER}{idx}__"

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


def format_item_for_speech(name: str, specification: str = "") -> str:
    if specification:
        return f"{name}, {specification}"
    return name
