"""Théâtre des Champs-Élysées (theatrechampselysees.fr).

Source : pages HTML publiques de la saison en cours (pas de robots.txt).
Visible : titre, genre (rubrique de saison), dates, grille de prix complète.
Statut par date : classes CSS sur chaque date (« is-done » = passée, « is-cancelled »).
Disponibilité : la fiche n'en affiche pas ; la page produit de la billetterie (SecuTix,
pages produit autorisées par son robots.txt) publie pour chaque jour un niveau
GOOD / LIMITED / SOLD_OUT (« Billets disponibles », « Disponibilité limitée », « Complet »).
Une requête de plus par spectacle à venir.
"""
from __future__ import annotations

import re
from datetime import datetime

from bs4 import BeautifulSoup

from ..frdates import parse_line
from ..models import Performance, Price, Show

VENUE_ID = "tce"
BASE = "https://www.theatrechampselysees.fr"
SEASON = "saison-2026-27"
# Rubriques = libellés de genre de la salle. On ignore les rubriques « offres ».
SKIP_RUBRICS = {"avant-premieres-jeunes-30-ans"}


def collect(client, log) -> list[Show]:
    home = BeautifulSoup(client.get(f"{BASE}/{SEASON}/opera-mis-en-scene"), "lxml")
    rubrics = sorted({
        a["href"].rstrip("/").split("/")[-1]
        for a in home.select(f"a[href^='/{SEASON}/']")
        if a["href"].rstrip("/").count("/") == 2
    } - SKIP_RUBRICS)
    log(f"  rubriques : {', '.join(rubrics)}")

    # slug -> (url, [rubriques]) ; un spectacle peut être dans plusieurs rubriques
    found: dict[str, tuple[str, list[str]]] = {}
    for rubric in rubrics:
        try:
            page = BeautifulSoup(client.get(f"{BASE}/{SEASON}/{rubric}"), "lxml")
        except Exception as e:
            log(f"  ! rubrique {rubric}: {e}")
            continue
        for a in page.select(f"a[href^='/{SEASON}/{rubric}/']"):
            href = a["href"].split("#")[0].split("?")[0].rstrip("/")
            slug = href.split("/")[-1]
            url, labels = found.setdefault(slug, (BASE + href, []))
            if rubric not in labels:
                labels.append(rubric)

    shows = []
    for slug, (url, labels) in found.items():
        try:
            shows.append(_detail(client, slug, url, labels))
        except Exception as e:
            log(f"  ! {url}: {e}")
    return shows


def _detail(client, slug: str, url: str, labels: list[str]) -> Show:
    soup = BeautifulSoup(client.get(url), "lxml")
    title_el = soup.select_one(".event-detail__title h1")
    sub_el = soup.select_one(".event-detail__title h2")
    # Le libellé de genre le plus spécifique (ex. opera-mis-en-scene plutôt que opera)
    labels = sorted(labels, key=len, reverse=True)
    show = Show(
        venue_id=VENUE_ID,
        source_id=slug,
        title=title_el.get_text(" ", strip=True) if title_el else slug,
        subtitle=sub_el.get_text(" ", strip=True) if sub_el else None,
        url=url,
        raw_genre=" + ".join(labels),
        room="Théâtre des Champs-Élysées",
    )
    resa = soup.select_one("a.reservation[href]")
    show.ticketing_url = resa["href"] if resa else None

    now = datetime.now()
    seen = set()
    for li in soup.select("ol.widget__dates li.widget__dates-item"):
        txt = " ".join(s.get_text(" ", strip=True) for s in li.select(".day, .month, .hour"))
        classes = [c for c in li.get("class", []) if c != "widget__dates-item"]
        extra = li.get_text(" ", strip=True).replace(txt, "").strip()  # mention éventuelle (ex. « Complet »)
        for dt in parse_line(txt):
            if dt in seen:
                continue
            seen.add(dt)
            status = " ".join(classes + ([extra] if extra else [])) or "affiche"
            show.performances.append(Performance(starts_at=dt.isoformat(), status_raw=status, is_past=dt < now or "is-done" in classes))

    _billetterie_status(client, show)

    first_prices = soup.select_one("ol.widget__prices")
    for li in first_prices.select("li.widget__prices-item") if first_prices else []:
        name = li.select_one(".name").get_text(" ", strip=True).replace("♥", "").strip()
        raw = li.select_one(".price").get_text(" ", strip=True)
        m = re.search(r"[\d\s]+(?:[.,]\d+)?", raw)
        price = float(m.group(0).replace(" ", "").replace(",", ".")) if m and m.group(0).strip() else None
        sold_out = bool(re.search(r"complet|[ée]puis[ée]", li.get_text(" ", strip=True), re.I))
        show.prices.append(Price(category=name, price=price, sold_out=sold_out))
    return show


_CAL = re.compile(r"performanceDate:'(\d{2})\.(\d{2})\.(\d{4})',\s*numPerformances:\d+,\s*availability:'([A-Z_]+)'")
_AVAIL_TEXT = {"GOOD": "disponible", "LIMITED": "disponibilité limitée", "SOLD_OUT": "complet", "NONE": "complet"}


def _billetterie_status(client, show: Show) -> None:
    """Ajoute le niveau de disponibilité de la billetterie à chaque date à venir."""
    url = show.ticketing_url or ""
    if "billetterie.theatrechampselysees.fr" not in url or not any(not p.is_past for p in show.performances):
        return
    by_day = {f"{y}-{m}-{d}": a for d, m, y, a in _CAL.findall(client.get(url))}
    for p in show.performances:
        a = by_day.get(p.starts_at[:10])
        if a and not p.is_past:
            p.status_raw = f"{p.status_raw} billetterie:{a} {_AVAIL_TEXT.get(a, a.lower())}"
