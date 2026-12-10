"""Lecture des dates écrites en français (« Samedi 19 décembre 2026 à 15h et 20h30 »)."""
from __future__ import annotations

import re
import unicodedata
from datetime import datetime

MONTHS = {
    "janvier": 1, "fevrier": 2, "mars": 3, "avril": 4, "mai": 5, "juin": 6,
    "juillet": 7, "aout": 8, "septembre": 9, "octobre": 10, "novembre": 11, "decembre": 12,
}


def strip_accents(s: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


_DATE = re.compile(r"(\d{1,2})(?:er)?\s+([a-z]+)(?:\s+(\d{4}))?", re.I)
_TIME = re.compile(r"(\d{1,2})\s*(?:h|:)\s*(\d{2})?", re.I)


def parse_line(line: str, default: datetime | None = None) -> list[datetime]:
    """Une ligne = une date + une ou plusieurs heures. Renvoie un datetime par heure.

    `default` (date d'en-tête de la fiche) complète un mois mal orthographié
    (« 13 uin 2027 ») ou une année absente (« Dimanche 9 mai à 18:00 »)."""
    norm = strip_accents(line.lower())
    m = next((x for x in _DATE.finditer(norm) if x.group(2) in MONTHS or default), None)
    if not m:
        return []
    month = MONTHS.get(m.group(2)) or _fuzzy_month(m.group(2)) or (default.month if default else None)
    year = int(m.group(3)) if m.group(3) else (default.year if default else None)
    if not month or not year:
        return []
    day = int(m.group(1))
    rest = norm[m.end():]
    times = [(int(h), int(mn or 0)) for h, mn in _TIME.findall(rest) if int(h) < 24]
    if not times:
        times = [(0, 0)]  # heure inconnue
    return [datetime(year, month, day, h, mn) for h, mn in times]


def _fuzzy_month(word: str) -> int | None:
    """Mois avec une faute de frappe : le plus proche à une lettre près."""
    from difflib import get_close_matches
    hit = get_close_matches(word, MONTHS, n=1, cutoff=0.7)
    return MONTHS[hit[0]] if hit else None


def first_date(text: str) -> datetime | None:
    """Première date complète trouvée dans un texte (ex. en-tête « Concert / 09 mai 2027 »)."""
    for m in _DATE.finditer(strip_accents(text.lower())):
        if m.group(2) in MONTHS and m.group(3):
            return datetime(int(m.group(3)), MONTHS[m.group(2)], int(m.group(1)))
    return None
