"""Format commun produit par chaque source, avant écriture en base."""
from __future__ import annotations

from dataclasses import dataclass, field


@dataclass
class Price:
    category: str
    price: float | None          # None = gratuit / non chiffré
    sold_out: bool = False


@dataclass
class Performance:
    starts_at: str               # ISO 8601, heure de Paris
    status_raw: str | None = None   # statut tel qu'affiché / encodé par la source
    is_past: bool = False
    prices: list[Price] = field(default_factory=list)  # grille propre à cette date (sinon celle du spectacle)


@dataclass
class Show:
    venue_id: str
    source_id: str               # identifiant stable côté source (slug, id)
    title: str
    url: str
    raw_genre: str | None
    performances: list[Performance] = field(default_factory=list)
    prices: list[Price] = field(default_factory=list)
    price_min_displayed: float | None = None   # ex. « À partir de » (Accor)
    ticketing_url: str | None = None
    room: str | None = None
    subtitle: str | None = None

    @property
    def show_id(self) -> str:
        return f"{self.venue_id}:{self.source_id}"
