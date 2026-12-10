"""Philharmonie de Paris (philharmoniedeparis.fr).

L'agenda est chargé en JavaScript : on utilise un vrai navigateur (Playwright), identifié,
qui se comporte comme un visiteur : ouvrir l'agenda « Concerts & spectacles », cliquer sur
« Jours suivants » (une fois toutes les 3 s), et lire ce que la page affiche.

La page charge d'elle-même, pour chaque représentation :
  - un niveau de disponibilité (GOOD / LIMITED « Dernières places » / NONE « Complet », « Annulé »)
  - la grille de prix, où chaque catégorie épuisée est marquée « Tarif non disponible »
C'est la meilleure source de remplissage des 4 salles (méthode « catégories épuisées » + statut).
robots.txt : l'agenda n'est pas interdit.
"""
from __future__ import annotations

import html as htmlmod
import json
import re
import time
from datetime import datetime, timedelta

from bs4 import BeautifulSoup

from ..http import USER_AGENT
from ..models import Performance, Price, Show

VENUE_ID = "philharmonie"
BASE = "https://philharmoniedeparis.fr"
AGENDA_URL = f"{BASE}/fr/agenda?types=1"   # filtre « Concerts & Spectacles »
WEEKS_AHEAD = 12
MAX_CLICKS = 40
MAX_SCROLLS = 150
SCROLL_PAUSE = 1.2
DELAY = 3.0
_PRICE = re.compile(r'class="Prices-price\s*([^"]*)"[^>]*>\s*([\d]+(?:[.,]\d+)?)\s*€')


def collect(client, log) -> list[Show]:
    from playwright.sync_api import sync_playwright

    if not client.allowed(AGENDA_URL):
        raise RuntimeError("robots.txt interdit l'agenda")

    agenda_chunks: list[str] = []
    availability: dict[str, dict] = {}
    horizon = (datetime.now() + timedelta(weeks=WEEKS_AHEAD)).strftime("%Y-%m-%d")

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(user_agent=USER_AGENT, locale="fr-FR")
        state = {"last": "", "more": True}

        def on_response(r):
            url = r.url
            try:
                if "/agenda-ajax" in url:
                    d = r.json()
                    agenda_chunks.append(d.get("content", ""))
                    state["last"] = d.get("lastDate") or state["last"]
                    state["more"] = bool(d.get("moreEvents"))
                elif "/async/performances/availabilities" in url:
                    availability.update(r.json())
            except Exception:
                pass

        page.on("response", on_response)
        page.goto(AGENDA_URL, wait_until="networkidle", timeout=60_000)
        client.n_requests += 1
        _refuse_cookies(page)
        clicks = 0
        while state["more"] and state["last"] < horizon and clicks < MAX_CLICKS:
            btn = page.locator("button.next-button")
            if not btn.count() or not btn.first.is_visible():
                break
            time.sleep(DELAY)
            with page.expect_response(lambda r: "/agenda-ajax" in r.url, timeout=30_000):
                btn.first.click()
            page.wait_for_load_state("networkidle")
            clicks += 1
            client.n_requests += 1
        # Les disponibilités ne se chargent que pour les cartes visibles : on fait défiler
        # l'agenda jusqu'en bas, comme un visiteur qui parcourt la liste.
        scrolls = 0
        while scrolls < MAX_SCROLLS:
            at_bottom = page.evaluate("window.innerHeight + window.scrollY >= document.body.scrollHeight - 50")
            if at_bottom:
                break
            page.mouse.wheel(0, 1800)
            page.wait_for_timeout(int(SCROLL_PAUSE * 1000))
            scrolls += 1
        page.wait_for_load_state("networkidle")
        browser.close()
        log(f"  {scrolls} défilements, disponibilités lues pour {len(availability)} dates")
    log(f"  agenda lu jusqu'au {state['last']} ({clicks} clics « Jours suivants »)")
    return _parse(agenda_chunks, availability)


def _refuse_cookies(page) -> None:
    """Bandeau cookies (Didomi) : on refuse, comme un visiteur soucieux de sa vie privée."""
    page.wait_for_timeout(1_500)  # le bandeau s'affiche après le chargement
    for sel in (".didomi-continue-without-agreeing", "#didomi-notice-disagree-button", "button:has-text('Refuser')",
                "button:has-text('Continuer sans accepter')", "a:has-text('Continuer sans accepter')"):
        loc = page.locator(sel)
        try:
            if loc.count() and loc.first.is_visible():
                loc.first.click(timeout=5_000)
                page.wait_for_timeout(500)
                return
        except Exception:
            continue


def _clean_genre(label: str) -> str:
    """« Concert en famille (à partir de 3 ans) » -> « Concert en famille »."""
    return re.sub(r"\s+", " ", re.sub(r"\(.*?\)", "", label)).strip()


def _parse(chunks: list[str], availability: dict) -> list[Show]:
    now = datetime.now()
    shows: dict[str, Show] = {}
    seen: set[str] = set()
    for chunk in chunks:
        soup = BeautifulSoup(chunk, "lxml")
        for art in soup.select("article[data-performance-eid]"):
            eid = art["data-performance-eid"]
            if eid in seen:
                continue
            seen.add(eid)
            event_id = art.get("data-event-eid") or eid
            ts = art.get("data-timestamp")
            if not ts:
                continue
            starts = datetime.fromtimestamp(int(ts))
            link = art.select_one("a[href*='/fr/activite/']")
            href = link["href"] if link else ""
            cat = art.select_one(".EventCard-category")
            title = art.select_one(".EventCard-title")
            sub = art.select_one(".EventCard-subtitle")
            place = art.select_one(".EventCard-place")

            av = availability.get(eid, {})
            label = htmlmod.unescape(av.get("label") or "").replace("\xa0", " ").strip(" !")
            level = av.get("level")
            status_raw = " ".join(x for x in (level, label) if x) or None
            prices = [
                Price(category=f"Cat. {i + 1}", price=float(v.replace(",", ".")), sold_out="none" in cls)
                for i, (cls, v) in enumerate(_PRICE.findall(av.get("content", "")))
            ]

            show = shows.get(event_id)
            if show is None:
                show = Show(
                    venue_id=VENUE_ID,
                    source_id=event_id,
                    title=title.get_text(" ", strip=True) if title else href,
                    subtitle=sub.get_text(" ", strip=True) if sub else None,
                    url=BASE + href.split("?")[0] if href.startswith("/") else href,
                    raw_genre=_clean_genre(cat.get_text(" ", strip=True)) if cat else None,
                    room=place.get_text(" ", strip=True) if place else None,
                    ticketing_url=BASE + href if href.startswith("/") else None,
                )
                shows[event_id] = show
            show.performances.append(Performance(
                starts_at=starts.isoformat(), status_raw=status_raw, is_past=starts < now, prices=prices,
            ))
            if prices and not show.prices:
                show.prices = prices  # grille de référence : celle de la 1re représentation lue
    return list(shows.values())


if __name__ == "__main__":  # test : uv run python -m scene.sources.philharmonie
    from ..http import PoliteClient
    res = collect(PoliteClient(), print)
    print(json.dumps([{"t": s.title, "g": s.raw_genre, "room": s.room, "n": len(s.performances),
                       "st": [p.status_raw for p in s.performances][:3],
                       "prices": [(p.price, p.sold_out) for p in s.performances[0].prices]} for s in res[:8]],
                     ensure_ascii=False, indent=1))
    print(len(res), "spectacles")
