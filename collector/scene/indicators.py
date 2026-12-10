"""Dictionnaire des indicateurs : règles de calcul communes à toutes les salles.

Remplissage = intervalle [fill_low ; fill_high] + méthode, jamais un chiffre seul.
  - plan_de_salle     : places indisponibles / places visibles (marge ~ ±10 pts)
  - categories_epuisees : part des catégories épuisées (borne basse) — fourchette large
  - statut_affiche    : traduction d'un statut public en fourchette (hypothèses ci-dessous)
  - non_visible       : la source n'affiche aucune information de remplissage
Prix = min / max / médiane de la grille observée (hors catégories gratuites), en €.
"""
from __future__ import annotations

import re
from statistics import median

# Hypothèses de l'équipe (à présenter comme telles) : statut affiché -> fourchette
STATUS_RANGES = [
    (re.compile(r"complet|sold.?out|[ée]puis[ée]", re.I), "complet", 0.95, 1.00),
    (re.compile(r"derni[eè]res? places|disponibilit[ée] limit[ée]|is-limited|\bLIMITED\b|few", re.I), "dernieres_places", 0.80, 0.95),
]


def status_norm(status_raw: str | None, is_past: bool) -> str:
    if is_past:
        return "passe"
    if status_raw and re.search(r"annul|cancel", status_raw, re.I):
        return "annule"
    for rx, label, *_ in STATUS_RANGES:
        if status_raw and rx.search(status_raw):
            return label
    return "en_vente"


def fill_estimate(status_raw: str | None, prices: list, is_past: bool) -> tuple[float | None, float | None, str]:
    """Renvoie (fill_low, fill_high, méthode)."""
    if is_past or (status_raw and re.search(r"annul|cancel", status_raw, re.I)):
        return None, None, "non_applicable"
    for rx, _label, lo, hi in STATUS_RANGES:
        if status_raw and rx.search(status_raw):
            return lo, hi, "statut_affiche"
    paid = [p for p in prices if p.price]
    if paid and any(p.sold_out for p in paid):
        share = sum(p.sold_out for p in paid) / len(paid)
        # La salle affiche « disponible » (pas « dernières places ») : on plafonne à 80 %.
        high = 0.80 if status_raw and re.search(r"\bGOOD\b", status_raw) else 1.0
        return round(min(share, high), 2), high, "categories_epuisees"
    if status_raw and re.search(r"\bGOOD\b", status_raw):
        return 0.0, 0.80, "statut_affiche"  # « disponible » affiché, sans catégorie épuisée
    return None, None, "non_visible"


def price_stats(prices: list, displayed_min: float | None) -> tuple[float | None, float | None, float | None, int]:
    vals = [p.price for p in prices if p.price]
    if vals:
        return min(vals), max(vals), round(median(vals), 2), len(vals)
    return displayed_min, None, None, 0
