"""Base SQLite : on n'écrase jamais un relevé, on en ajoute un nouveau (historique)."""
from __future__ import annotations

import sqlite3
from pathlib import Path

SCHEMA = """
CREATE TABLE IF NOT EXISTS venue (
    venue_id        TEXT PRIMARY KEY,
    name            TEXT NOT NULL,
    site_url        TEXT,
    ticketing       TEXT,
    fill_visibility TEXT,          -- ce que la source publique permet de voir
    terms_note      TEXT           -- conditions d'utilisation / robots.txt
);

CREATE TABLE IF NOT EXISTS run (
    run_id      INTEGER PRIMARY KEY AUTOINCREMENT,
    venue_id    TEXT NOT NULL REFERENCES venue(venue_id),
    started_at  TEXT NOT NULL,
    finished_at TEXT,
    status      TEXT,              -- ok | erreur
    n_shows     INTEGER,
    n_requests  INTEGER,
    message     TEXT
);

CREATE TABLE IF NOT EXISTS show (
    show_id          TEXT PRIMARY KEY,   -- venue:identifiant source
    venue_id         TEXT NOT NULL REFERENCES venue(venue_id),
    title            TEXT NOT NULL,
    subtitle         TEXT,
    url              TEXT,
    ticketing_url    TEXT,
    room             TEXT,
    raw_genre        TEXT,               -- libellé d'origine, toujours conservé
    genre            TEXT,               -- liste commune (annexe)
    genre_secondary  TEXT,
    genre_confidence TEXT,               -- identique | equivalent | choix_equipe | ia | a_classer | hors_perimetre
    genre_source     TEXT,               -- regle | ia | manuel
    genre_note       TEXT,
    in_scope         INTEGER DEFAULT 1,  -- 0 = hors périmètre (ex. sport)
    first_seen       TEXT,
    last_seen        TEXT
);

CREATE TABLE IF NOT EXISTS performance (
    perf_id    TEXT PRIMARY KEY,         -- show_id@date
    show_id    TEXT NOT NULL REFERENCES show(show_id),
    starts_at  TEXT NOT NULL,
    first_seen TEXT,
    last_seen  TEXT
);

CREATE TABLE IF NOT EXISTS snapshot (
    run_id       INTEGER NOT NULL REFERENCES run(run_id),
    perf_id      TEXT NOT NULL REFERENCES performance(perf_id),
    collected_at TEXT NOT NULL,
    status_raw   TEXT,
    status_norm  TEXT,                   -- en_vente | dernieres_places | complet | passe
    price_min    REAL,
    price_max    REAL,
    price_median REAL,
    n_price_cat  INTEGER,
    fill_low     REAL,
    fill_high    REAL,
    fill_method  TEXT,                   -- plan_de_salle | categories_epuisees | statut_affiche | non_visible
    PRIMARY KEY (run_id, perf_id)
);

CREATE TABLE IF NOT EXISTS price_snapshot (
    run_id   INTEGER NOT NULL REFERENCES run(run_id),
    show_id  TEXT NOT NULL REFERENCES show(show_id),
    category TEXT NOT NULL,
    price    REAL,
    sold_out INTEGER DEFAULT 0,
    PRIMARY KEY (run_id, show_id, category)
);

-- grille par représentation (Philharmonie : catégories épuisées date par date)
CREATE TABLE IF NOT EXISTS perf_price_snapshot (
    run_id   INTEGER NOT NULL REFERENCES run(run_id),
    perf_id  TEXT NOT NULL REFERENCES performance(perf_id),
    category TEXT NOT NULL,
    price    REAL,
    sold_out INTEGER DEFAULT 0,
    PRIMARY KEY (run_id, perf_id, category)
);

CREATE VIEW IF NOT EXISTS latest_snapshot AS
SELECT s.* FROM snapshot s
JOIN (SELECT perf_id, MAX(collected_at) AS m FROM snapshot GROUP BY perf_id) l
  ON l.perf_id = s.perf_id AND l.m = s.collected_at;
"""

VENUES = [
    ("dome", "Dôme de Paris – Palais des Sports", "https://www.ledomedeparis.com", "Ticketmaster",
     "Plan de salle sur Ticketmaster : relevé manuel assisté des dates prioritaires",
     "Pas de robots.txt. Mentions légales : reproduction autorisée avec « © Le Dôme de Paris »."),
    ("tce", "Théâtre des Champs-Élysées", "https://www.theatrechampselysees.fr", "SecuTix (billetterie de la salle)",
     "Statut par jour sur la page produit de la billetterie (disponible, limitée, complet)",
     "Pas de robots.txt sur le site ; celui de la billetterie autorise les pages produit (compte, panier et API interdits, non lus). Aucune clause sur la collecte automatisée dans les mentions légales/CGV."),
    ("accor", "Accor Arena", "https://www.accorarena.com", "Ticketmaster (marque blanche Ticketnet)",
     "Code de statut de l'événement ; plan de salle : relevé manuel assisté",
     "robots.txt : tout autorisé. Mentions légales : interdiction générale de reproduction sans accord (usage d'analyse interne)."),
    ("philharmonie", "Philharmonie de Paris", "https://philharmoniedeparis.fr", "Billetterie de la salle",
     "Niveau de disponibilité + catégories de prix épuisées, par représentation",
     "robots.txt : agenda autorisé. Collecte par navigateur automatisé identifié. Clause de propriété intellectuelle sur les bases de données (usage d'analyse interne)."),
    ("lsm", "La Seine Musicale", "https://www.laseinemusicale.com", "Billetterie de la salle",
     "Statut de vente par séance (si affiché)",
     "Salle de référence (le client). robots.txt : tout autorisé sauf l'administration WordPress."),
]


def connect(path: Path) -> sqlite3.Connection:
    path.parent.mkdir(parents=True, exist_ok=True)
    con = sqlite3.connect(path)
    con.execute("PRAGMA foreign_keys = ON")
    con.executescript(SCHEMA)
    con.executemany(
        "INSERT INTO venue VALUES (?,?,?,?,?,?) ON CONFLICT(venue_id) DO UPDATE SET "
        "name=excluded.name, site_url=excluded.site_url, ticketing=excluded.ticketing, "
        "fill_visibility=excluded.fill_visibility, terms_note=excluded.terms_note",
        VENUES,
    )
    con.commit()
    return con
