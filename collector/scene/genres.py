"""Correspondance libellé de la salle -> liste commune des 23 genres de La Seine Musicale.

La table genres_mapping.csv est le livrable « table de correspondance » : elle est
éditable à la main. Les libellés absents de la table ou trop généraux restent
« a_classer » (étape suivante : classement par IA, marqué comme tel).
"""
from __future__ import annotations

import csv
from dataclasses import dataclass
from pathlib import Path

from .frdates import strip_accents

COMMON_GENRES = [
    "Ciné-concert", "Comédie musicale", "Conférence", "Danse, Ballet", "Electro, Techno",
    "Famille, Jeune public", "Festival", "Gaming", "Hard Rock, Metal", "Humour",
    "Jazz, Musiques du monde", "K-pop", "Magie, Illusion", "Musique classique",
    "Musique de films", "Opéra et oratorio", "Pop, Rock", "Rap, Hip-Hop, RnB", "Reggae",
    "Soul, Funk", "Spectacle, Evènement", "Variété française", "Variété internationale",
]

MAPPING_FILE = Path(__file__).resolve().parent.parent / "genres_mapping.csv"


@dataclass
class GenreResult:
    genre: str | None
    genre_secondary: str | None
    confidence: str       # identique | equivalent | choix_equipe | a_classer | hors_perimetre | ia
    source: str           # regle | ia | manuel
    in_scope: bool
    note: str | None = None


def _key(label: str) -> str:
    return strip_accents(label or "").strip().upper()


class GenreMapper:
    def __init__(self, path: Path = MAPPING_FILE):
        self.rules: dict[tuple[str, str], dict] = {}
        with open(path, encoding="utf-8") as f:
            for row in csv.DictReader(f):
                for g in (row["genre"], row["genre_secondary"]):
                    if g and g not in COMMON_GENRES:
                        raise ValueError(f"Genre inconnu dans {path.name}: {g!r}")
                self.rules[(row["venue_id"], _key(row["raw_label"]))] = row
        self.unknown: set[tuple[str, str]] = set()

    def map(self, venue_id: str, raw_genre: str | None) -> GenreResult:
        labels = [l for l in (raw_genre or "").split(" + ") if l.strip()]
        hits = [self.rules.get((venue_id, _key(l))) for l in labels]
        for l, h in zip(labels, hits):
            if h is None:
                self.unknown.add((venue_id, l))
        hits = [h for h in hits if h]
        if not hits:
            return GenreResult(None, None, "a_classer", "regle", True, "Libellé absent de la table")
        main = hits[0]
        secondary = main["genre_secondary"] or next(
            (h["genre"] for h in hits[1:] if h["genre"] and h["genre"] != main["genre"]), None)
        return GenreResult(
            genre=main["genre"] or None,
            genre_secondary=secondary or None,
            confidence=main["confidence"],
            source="regle",
            in_scope=main["in_scope"] == "1",
            note=main["note"] or None,
        )


IA_FILE = Path(__file__).resolve().parent.parent / "genres_ia.csv"


def apply_ia(con, path: Path = IA_FILE) -> int:
    """Applique les classements faits par l'IA (genres_ia.csv), marqués comme tels.

    - genre vide = hors périmètre (ex. sport)
    - verifie=oui : classement IA contrôlé par l'équipe (confiance « ia_verifie »)
    """
    n = 0
    with open(path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            for g in (row["genre"], row["genre_secondary"]):
                if g and g not in COMMON_GENRES:
                    raise ValueError(f"Genre inconnu dans {path.name}: {g!r}")
            out_of_scope = not row["genre"]
            confidence = "hors_perimetre" if out_of_scope else (
                "ia_verifie" if row["verifie"].strip().lower() == "oui" else "ia")
            cur = con.execute(
                """UPDATE show SET genre=?, genre_secondary=?, genre_confidence=?, genre_source='ia',
                       genre_note=?, in_scope=? WHERE show_id=?""",
                (row["genre"] or None, row["genre_secondary"] or None, confidence,
                 f"Certitude {row['certitude']} : {row['justification']}", int(not out_of_scope), row["show_id"]),
            )
            n += cur.rowcount
    con.commit()
    return n


def reapply_rules(con, mapper: "GenreMapper") -> int:
    """Réapplique genres_mapping.csv aux spectacles classés par règle (après ajout de libellés)."""
    n = 0
    for show_id, venue_id, raw in con.execute(
            "SELECT show_id, venue_id, raw_genre FROM show WHERE genre_source IS NULL OR genre_source='regle'").fetchall():
        g = mapper.map(venue_id, raw)
        con.execute("""UPDATE show SET genre=?, genre_secondary=?, genre_confidence=?, genre_source='regle',
                       genre_note=?, in_scope=? WHERE show_id=?""",
                    (g.genre, g.genre_secondary, g.confidence, g.note, int(g.in_scope), show_id))
        n += 1
    con.commit()
    return n
