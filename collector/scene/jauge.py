"""Jauge estimée d'un spectacle et relevés manuels du plan de salle.

Jauge = capacité de la salle dans la configuration du spectacle (référentiel jauges.csv,
sources publiques). La configuration n'est pas publiée : elle est déduite du genre.
  - genres joués debout (pop, rap, électro…) -> « fosse »
  - genres joués assis (classique, opéra, danse, humour…) -> « assis »
  - variété (française / internationale) : les deux existent -> fourchette « assis ou fosse »
Une salle à configuration « unique » ignore le genre.

Relevé manuel assisté (méthode « plan de salle ») : une personne ouvre le plan de salle de
la billetterie et note les places libres et les places visibles. Remplissage =
1 - libres / visibles. Une place indisponible n'est pas forcément vendue (invitations,
places bloquées par la production) : on retient la fourchette [estimation - 10 pts ; estimation].
"""
from __future__ import annotations

import csv
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent.parent
JAUGES_FILE = ROOT / "collector" / "jauges.csv"
MANUAL_FILE = ROOT / "data" / "releves_manuels.csv"
MANUAL_FIELDS = ["saisi_le", "show_id", "starts_at", "places_libres", "places_visibles", "saisi_par", "note"]
MANUAL_MARGIN = 0.10

STANDING = {"Pop, Rock", "Rap, Hip-Hop, RnB", "Electro, Techno", "Hard Rock, Metal", "Reggae", "K-pop",
            "Soul, Funk", "Festival"}
EITHER = {"Variété française", "Variété internationale"}


def load_jauges() -> list[dict]:
    with open(JAUGES_FILE, encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _config_for(genre: str | None) -> tuple[str, str]:
    if genre in STANDING:
        return "fosse", "déduite du genre (concert debout)"
    if genre in EITHER:
        return "assis_ou_fosse", "genre joué assis ou debout selon l'artiste"
    if genre:
        return "assis", "déduite du genre (spectacle assis)"
    return "assis_ou_fosse", "genre inconnu"


def estimate(jauges: list[dict], venue_id: str, room: str | None, genre: str | None) -> dict | None:
    rows = [r for r in jauges if r["venue_id"] == venue_id and (r["salle"].lower() in (room or "").lower()
                                                                  or (not room and venue_id in ("accor", "dome", "tce")))]
    if not rows:
        return None
    salle = rows[0]["salle"]
    rows = [r for r in rows if r["salle"] == salle]
    unique = next((r for r in rows if r["configuration"] == "unique"), None)
    if unique:
        pick, config, why = [unique], "unique", "salle à configuration unique"
    else:
        config, why = _config_for(genre)
        pick = [r for r in rows if config == "assis_ou_fosse" or r["configuration"] == config] or rows
    return {
        "salle": salle,
        "config": config,
        "config_note": why,
        "min": min(int(r["places_min"]) for r in pick),
        "max": max(int(r["places_max"]) for r in pick),
        "sources": sorted({r["source"] for r in pick}),
        "note": " ; ".join(r["note"] for r in pick if r["note"]),
    }


def load_manual() -> dict[tuple[str, str], list[dict]]:
    """Relevés manuels par (show_id, starts_at), du plus ancien au plus récent."""
    out: dict[tuple[str, str], list[dict]] = {}
    if not MANUAL_FILE.exists():
        return out
    with open(MANUAL_FILE, encoding="utf-8") as f:
        for r in csv.DictReader(f):
            try:
                libres, visibles = int(r["places_libres"]), int(r["places_visibles"])
            except (TypeError, ValueError):
                continue
            if visibles <= 0 or not 0 <= libres <= visibles:
                continue
            fill = 1 - libres / visibles
            out.setdefault((r["show_id"], r["starts_at"]), []).append({
                "at": r["saisi_le"], "libres": libres, "visibles": visibles, "by": r.get("saisi_par") or None,
                "note": r.get("note") or None, "fill": round(fill, 3),
                "fill_low": round(max(0.0, fill - MANUAL_MARGIN), 3), "fill_high": round(fill, 3),
            })
    for v in out.values():
        v.sort(key=lambda x: x["at"])
    return out
