"""La Seine Musicale (laseinemusicale.com) : la salle de référence, pas un concurrent.

Sert à placer sa propre programmation à côté de celle des concurrents (conflits de dates).
Source : pages HTML publiques (WordPress). robots.txt : tout autorisé sauf l'administration.
- /programmation/?paged=N           : liste des spectacles à venir (16 par page)
- /programmation/?genre[]=ID         : même liste filtrée par genre ; la salle utilise
                                        directement les 23 genres communs
- fiche spectacle, attribut data-json : chaque séance avec date, statut de vente,
                                        prix d'entrée et lien billetterie (qui contient la salle)
"""
from __future__ import annotations

import html as htmlmod
import json
import re
from datetime import datetime

from bs4 import BeautifulSoup

from ..models import Performance, Show

VENUE_ID = "lsm"
BASE = "https://www.laseinemusicale.com"
PROG = f"{BASE}/programmation/"
MAX_PAGES = 20

ROOMS = {"grande_seine": "Grande Seine", "auditorium": "Auditorium", "petite_seine": "Petite Seine", "riffx": "Riffx"}


def _cards(soup) -> list[tuple[str, str]]:
    out = []
    for a in soup.select("a.card[href*='/spectacles-concerts/']"):
        h = a.select_one("h6")
        out.append((a["href"], h.get_text(" ", strip=True) if h else ""))
    return out


def _pages(soup) -> int:
    nums = [int(m) for a in soup.select(".pagination a[href]") for m in re.findall(r"paged=(\d+)", a["href"])]
    return min(max(nums, default=1), MAX_PAGES)


def _listing(client, extra: str = "") -> list[tuple[str, str]]:
    first = BeautifulSoup(client.get(f"{PROG}{extra}"), "lxml")
    cards = _cards(first)
    sep = "&" if extra else "?"
    for n in range(2, _pages(first) + 1):
        cards += _cards(BeautifulSoup(client.get(f"{PROG}{extra}{sep}paged={n}"), "lxml"))
    return list(dict.fromkeys(cards))


def collect(client, log) -> list[Show]:
    home = BeautifulSoup(client.get(PROG), "lxml")
    genres = {i["value"]: l.get_text(strip=True)
              for i in home.select("input[name='genre[]']")
              if (l := home.select_one(f"label[for='{i.get('id')}']"))}

    cards = _listing(client)
    log(f"  {len(cards)} spectacles listés")

    # Genre(s) donné(s) par la salle : on interroge le filtre de chaque genre.
    url_genres: dict[str, list[str]] = {}
    for gid, label in genres.items():
        for url, _ in _listing(client, f"?genre%5B%5D={gid}"):
            url_genres.setdefault(url, []).append(label)

    shows = []
    for url, title in cards:
        try:
            shows.append(_detail(client, url, title, url_genres.get(url, [])))
        except Exception as e:  # une fiche cassée ne doit pas arrêter la collecte
            log(f"  ! {url}: {e}")
    return shows


def _detail(client, url: str, title: str, genres: list[str]) -> Show:
    page = client.get(url)
    soup = BeautifulSoup(page, "lxml")
    entry = soup.select_one(".widget-intro .widget__entry")
    h = entry.select_one("h4") if entry else None
    title = h.get_text(" ", strip=True) if h else title
    sub = entry.select_one("p") if entry else None
    subtitle = sub.get_text(" ", strip=True) if sub else None

    perfs, mins, rooms, ticket = [], [], [], None
    node = soup.select_one("[data-json]#datepicker-event") or soup.select_one(".datepicker-event-js[data-json]")
    data = json.loads(htmlmod.unescape(node["data-json"])) if node else {}
    now = datetime.now()
    for day in data.values():
        for m in day:
            starts = datetime.strptime(m["date"], "%Y-%m-%d %H:%M:%S")
            btn = m.get("meeting_btn") or {}
            status = " ".join(x for x in (m.get("status"), m.get("status_custom"), btn.get("text_status")) if x)
            perfs.append(Performance(starts_at=starts.isoformat(), status_raw=status or None, is_past=starts < now))
            for k in ("price_min_custom", "price_override", "price_min"):
                try:
                    v = float(str(m.get(k) or "").replace(",", "."))
                except ValueError:
                    continue
                if v > 0:
                    mins.append(v)
                    break
            parts = (m.get("url") or "").split("/")
            if len(parts) > 6 and "billetterie" in parts[2]:
                rooms.append(ROOMS.get(parts[6], parts[6].replace("_", " ").title()))
            ticket = ticket or m.get("url")

    # Spectacle à date unique : pas de calendrier, un bouton porte la date et le statut.
    if not perfs:
        seen = set()
        for a in soup.select("a[data-meeting-date]"):
            d = a["data-meeting-date"]
            if d in seen:
                continue
            seen.add(d)
            starts = datetime.strptime(d, "%Y-%m-%d %H:%M:%S")
            perfs.append(Performance(starts_at=starts.isoformat(), status_raw=a.get("data-type") or None, is_past=starts < now))
            parts = (a.get("href") or "").split("/")
            if len(parts) > 6 and "billetterie" in parts[2]:
                rooms.append(ROOMS.get(parts[6], parts[6].replace("_", " ").title()))
            ticket = ticket or a.get("href")

    # Prix « À partir de » affiché en tête de fiche
    if not mins:
        foot = soup.select_one(".widget-intro .widget__foot")
        m = re.search(r"partir de\s*([\d,.]+)\s*€", foot.get_text(" ", strip=True), re.I) if foot else None
        if m:
            mins.append(float(m.group(1).replace(",", ".")))

    return Show(
        venue_id=VENUE_ID,
        source_id=url.rstrip("/").rsplit("/", 1)[-1],
        title=title,
        url=url,
        raw_genre=" + ".join(genres) or None,
        performances=sorted(perfs, key=lambda p: p.starts_at),
        price_min_displayed=min(mins) if mins else None,
        ticketing_url=ticket,
        room=", ".join(dict.fromkeys(rooms)) or None,
        subtitle=subtitle,
    )
