"""Lance un relevé : `uv run collect.py` (toutes les salles) ou `uv run collect.py dome tce`.

Chaque exécution crée un « run » par salle et ajoute un snapshot par représentation.
Les pages brutes sont archivées dans data/raw/<date>/ pour pouvoir justifier chaque chiffre.
"""
from __future__ import annotations

import sys
from datetime import datetime
from pathlib import Path

from scene import db
from scene.genres import GenreMapper, apply_ia
from scene.http import PoliteClient
from scene.indicators import fill_estimate, price_stats, status_norm
from scene.sources import accor, dome, lsm, philharmonie, tce

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "scene.db"
RAW_DIR = ROOT / "data" / "raw"
SOURCES = {"lsm": lsm, "dome": dome, "tce": tce, "accor": accor, "philharmonie": philharmonie}


def log(msg: str) -> None:
    print(msg, flush=True)


def save(con, venue_id: str, shows, mapper: GenreMapper, run_id: int, now: str) -> None:
    for s in shows:
        g = mapper.map(venue_id, s.raw_genre)
        con.execute(
            """INSERT INTO show (show_id, venue_id, title, subtitle, url, ticketing_url, room, raw_genre,
                   genre, genre_secondary, genre_confidence, genre_source, genre_note, in_scope, first_seen, last_seen)
               VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
               ON CONFLICT(show_id) DO UPDATE SET
                   title=excluded.title, subtitle=excluded.subtitle, url=excluded.url,
                   ticketing_url=excluded.ticketing_url, room=excluded.room, raw_genre=excluded.raw_genre,
                   last_seen=excluded.last_seen,
                   -- un genre posé à la main ou par l'IA n'est pas écrasé par les règles
                   genre=CASE WHEN show.genre_source IN ('manuel','ia') THEN show.genre ELSE excluded.genre END,
                   genre_secondary=CASE WHEN show.genre_source IN ('manuel','ia') THEN show.genre_secondary ELSE excluded.genre_secondary END,
                   genre_confidence=CASE WHEN show.genre_source IN ('manuel','ia') THEN show.genre_confidence ELSE excluded.genre_confidence END,
                   genre_note=CASE WHEN show.genre_source IN ('manuel','ia') THEN show.genre_note ELSE excluded.genre_note END,
                   genre_source=CASE WHEN show.genre_source IN ('manuel','ia') THEN show.genre_source ELSE excluded.genre_source END,
                   in_scope=excluded.in_scope""",
            (s.show_id, venue_id, s.title, s.subtitle, s.url, s.ticketing_url, s.room, s.raw_genre,
             g.genre, g.genre_secondary, g.confidence, g.source, g.note, int(g.in_scope), now, now),
        )
        for p in s.prices:
            con.execute("INSERT OR REPLACE INTO price_snapshot VALUES (?,?,?,?,?)",
                        (run_id, s.show_id, p.category, p.price, int(p.sold_out)))
        pmin, pmax, pmed, ncat = price_stats(s.prices, s.price_min_displayed)
        for perf in s.performances:
            perf_id = f"{s.show_id}@{perf.starts_at}"
            con.execute(
                """INSERT INTO performance VALUES (?,?,?,?,?)
                   ON CONFLICT(perf_id) DO UPDATE SET last_seen=excluded.last_seen""",
                (perf_id, s.show_id, perf.starts_at, now, now),
            )
            grid = perf.prices or s.prices
            p_min, p_max, p_med, n_cat = price_stats(grid, s.price_min_displayed) if perf.prices else (pmin, pmax, pmed, ncat)
            lo, hi, method = fill_estimate(perf.status_raw, grid, perf.is_past)
            con.execute(
                "INSERT OR REPLACE INTO snapshot VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
                (run_id, perf_id, now, perf.status_raw, status_norm(perf.status_raw, perf.is_past),
                 p_min, p_max, p_med, n_cat, lo, hi, method),
            )
            for pr in perf.prices:
                con.execute("INSERT OR REPLACE INTO perf_price_snapshot VALUES (?,?,?,?,?)",
                            (run_id, perf_id, pr.category, pr.price, int(pr.sold_out)))


def main(selected: list[str]) -> None:
    con = db.connect(DB_PATH)
    mapper = GenreMapper()
    client = PoliteClient(raw_dir=RAW_DIR)
    for venue_id in selected or SOURCES:
        started = datetime.now().isoformat(timespec="seconds")
        log(f"== {venue_id} ({started})")
        cur = con.execute("INSERT INTO run (venue_id, started_at) VALUES (?,?)", (venue_id, started))
        run_id = cur.lastrowid
        n_before = client.n_requests
        try:
            shows = SOURCES[venue_id].collect(client, log)
            save(con, venue_id, shows, mapper, run_id, started)
            n_perf = sum(len(s.performances) for s in shows)
            con.execute("UPDATE run SET finished_at=?, status='ok', n_shows=?, n_requests=?, message=? WHERE run_id=?",
                        (datetime.now().isoformat(timespec="seconds"), len(shows),
                         client.n_requests - n_before, f"{n_perf} représentations", run_id))
            log(f"   {len(shows)} spectacles, {n_perf} représentations, {client.n_requests - n_before} requêtes")
        except Exception as e:
            con.execute("UPDATE run SET finished_at=?, status='erreur', n_requests=?, message=? WHERE run_id=?",
                        (datetime.now().isoformat(timespec="seconds"), client.n_requests - n_before, repr(e), run_id))
            log(f"   ERREUR : {e!r}")
        con.commit()
    log(f"\nGenres choisis par l'IA appliqués : {apply_ia(con)}")
    if mapper.unknown:
        log("\nLibellés de genre absents de genres_mapping.csv :")
        for v, l in sorted(mapper.unknown):
            log(f"  - {v}: {l}")
    con.close()
    import export
    export.main()


if __name__ == "__main__":
    main(sys.argv[1:])
