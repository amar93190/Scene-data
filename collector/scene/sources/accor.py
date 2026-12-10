"""Accor Arena (accorarena.com).

Source : page Programmation publique, lue avec un navigateur automatisé identifié
(robots.txt : tout autorisé). Le site (Angular) charge les événements au défilement ;
on lit les données structurées que la page reçoit (titre, sous-catégorie, sessions…)
plutôt que le texte affiché.
Visible : titre, sous-catégorie (genre), dates des sessions, prix « à partir de »,
code de statut. Non visible : grille complète et plan de salle (billetterie
Ticketmaster en marque blanche, non collectée).
"""
from __future__ import annotations

import html
import json
import re
import time
from datetime import datetime

from ..http import USER_AGENT
from ..models import Performance, Show

VENUE_ID = "accor"
BASE = "https://www.accorarena.com"
LIST_URL = f"{BASE}/fr/programmation"
MAX_SCROLLS = 30
DELAY = 3.0


def _state(page: str) -> dict:
    m = re.search(r'<script id="serverApp-state"[^>]*>(.*?)</script>', page, re.S)
    if not m:
        return {}
    s = m.group(1)
    for k, v in {"&q;": '"', "&s;": "'", "&l;": "<", "&g;": ">", "&a;": "&"}.items():
        s = s.replace(k, v)
    return json.loads(s).get("store", {})


def _fr(e: dict) -> dict:
    for t in e.get("translations", []):
        if str(t.get("url", "")).startswith("programmation/"):
            return t
    return (e.get("translations") or [{}])[0]


def collect(client, log) -> list[Show]:
    """Programmation complète : on fait défiler la page dans un navigateur identifié ;
    le site charge alors les événements par lots de 6 (comme pour un visiteur)."""
    from playwright.sync_api import sync_playwright

    if not client.allowed(LIST_URL):
        raise RuntimeError("robots.txt interdit la programmation")
    events: dict[str, dict] = {}

    def add(e: dict) -> None:
        slug = _fr(e).get("url", "").split("/")[-1]
        if slug:
            events[slug] = e

    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(user_agent=USER_AGENT, locale="fr-FR", viewport={"width": 1300, "height": 900})
        state = {"last_batch": -1}

        def on_response(r):
            if "/event/v2/list" in r.url:
                try:
                    batch = r.json().get("data") or []
                except Exception:
                    return
                state["last_batch"] = len(batch)
                for e in batch:
                    add(e)

        page.on("response", on_response)
        resp = page.goto(LIST_URL, wait_until="networkidle", timeout=60_000)
        client.n_requests += 1
        for e in _state(resp.text() if resp else "").get("events", {}).get("entities", {}).values():
            add(e)
        refuse = page.locator("button:has-text('Tout refuser')")
        if refuse.count() and refuse.first.is_visible():
            refuse.first.click()  # bandeau cookies : on refuse
        for _ in range(MAX_SCROLLS):
            before = len(events)
            time.sleep(DELAY)
            page.mouse.wheel(0, 4000)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(800)
            client.n_requests += 1
            if state["last_batch"] == 0 or len(events) == before:
                break
        browser.close()
    log(f"  {len(events)} événements chargés en faisant défiler la programmation")

    now = datetime.now().astimezone()
    shows = []
    for slug, e in events.items():
        tr = _fr(e)
        sessions = e.get("sessions") or []
        perfs = []
        for s in sessions:
            dt = datetime.fromisoformat(s["date"])
            perfs.append(Performance(
                starts_at=dt.replace(tzinfo=None).isoformat(),
                status_raw=f"event:{e.get('status_code')}" + (" reporte" if e.get("reported") or s.get("waiting_new_date") else ""),
                is_past=dt < now,
            ))
        if perfs and all(p.is_past for p in perfs):
            continue  # événement terminé
        show = Show(
            venue_id=VENUE_ID,
            source_id=slug,
            title=html.unescape(tr.get("title") or e.get("artist_reference") or slug),
            url=f"{BASE}/fr/programmation/{slug}",
            raw_genre=tr.get("sub_category"),
            room=(e.get("room") or {}).get("full_name"),
            price_min_displayed=e.get("min_price") or None,
            ticketing_url=tr.get("url_event"),
        )
        show.performances = perfs
        shows.append(show)
    return shows
