"""Dôme de Paris – Palais des Sports (ledomedeparis.com).

Source : pages HTML publiques. Les mentions légales autorisent la reproduction des
informations sous réserve de la mention « © Le Dôme de Paris ».
Visible : titre, genre (Concert, Comédie musicale, Spectacle…), dates, grille de prix.
Non visible : remplissage (seulement sur la billetterie Ticketmaster, non collectée).
"""
from __future__ import annotations

import re
from datetime import datetime

from bs4 import BeautifulSoup

from ..frdates import first_date, parse_line
from ..models import Performance, Price, Show

VENUE_ID = "dome"
BASE = "https://www.ledomedeparis.com"
LIST_URL = f"{BASE}/fr/spectacles/a-laffiche"
_PRICE = re.compile(r"^(.+?)\s*:\s*(gratuit|[\d\s,.]+)\s*€?", re.I)


def collect(client, log) -> list[Show]:
    soup = BeautifulSoup(client.get(LIST_URL), "lxml")
    cards = []
    for card in soup.select("div.spectacle-content"):
        a = card.select_one("h4 a[href*='/fr/spectacle/']")
        if not a:
            continue
        p = card.find("p")
        genre = p.contents[0].strip() if p and p.contents and isinstance(p.contents[0], str) else None
        cards.append((a["href"], a.get_text(strip=True), genre))

    shows = []
    for url, title, genre in dict.fromkeys(cards):
        try:
            shows.append(_detail(client, url, title, genre))
        except Exception as e:  # une page cassée ne doit pas arrêter la collecte
            log(f"  ! {url}: {e}")
    return shows


def _detail(client, url: str, title: str, list_genre: str | None) -> Show:
    soup = BeautifulSoup(client.get(url), "lxml")
    m = re.search(r"/spectacle/(\d+)/", url)
    genre_el = soup.select_one("section h1 ~ p.ft-lora")
    h1 = soup.select_one("section h1")
    show = Show(
        venue_id=VENUE_ID,
        source_id=m.group(1) if m else url,
        title=h1.get_text(strip=True) if h1 else title,
        url=url,
        raw_genre=(genre_el.get_text(strip=True) if genre_el else None) or list_genre,
        room="Dôme de Paris",
    )
    tm = soup.select_one("a[href*='ticketmaster.fr/fr/manifestation']")
    show.ticketing_url = tm["href"] if tm else None

    now = datetime.now()
    header = soup.select_one("section.py-5 p small")
    header_date = first_date(header.get_text(" ", strip=True)) if header else None
    for block in soup.select("div.mt-4"):
        h6 = block.find("h6")
        if not h6:
            continue
        head = h6.get_text(" ", strip=True).lower()
        lines = [l.strip() for l in block.get_text("\n").split("\n") if l.strip()][1:]
        if "horaires" in head:
            for line in lines:
                if "ouverture des portes" in line.lower():
                    continue
                for dt in parse_line(line, default=header_date):
                    show.performances.append(Performance(starts_at=dt.isoformat(), is_past=dt < now))
        elif "prix" in head:
            tier = None
            for line in lines:
                pm = _PRICE.match(line)
                if not pm:
                    tier = line  # ex. « VENDREDI 20H / SAMEDI 15H » : grille par type de jour
                    continue
                raw = pm.group(2).strip().lower()
                price = None if raw == "gratuit" else float(raw.replace(" ", "").replace(",", "."))
                cat = pm.group(1).strip()
                show.prices.append(Price(category=f"{tier} | {cat}" if tier else cat, price=price))
    return show
