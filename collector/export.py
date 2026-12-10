"""Exporte la base vers web/data/dashboard.json (lu par l'app web).

`uv run export.py` — appelé aussi automatiquement à la fin de collect.py.
"""
from __future__ import annotations

import json
import sqlite3
from datetime import datetime
from pathlib import Path

from scene.jauge import estimate, load_jauges, load_manual

ROOT = Path(__file__).resolve().parent.parent
DB_PATH = ROOT / "data" / "scene.db"
OUT = ROOT / "web" / "data" / "dashboard.json"

SHORT = {"lsm": "La Seine Musicale", "dome": "Dôme de Paris", "tce": "Champs-Élysées", "accor": "Accor Arena", "philharmonie": "Philharmonie"}


def rows(con, sql, *args):
    con.row_factory = sqlite3.Row
    return [dict(r) for r in con.execute(sql, args)]


def run_dates(con, venue_id):
    """Deux derniers relevés réussis d'une salle (pour calculer les changements)."""
    return rows(con, "SELECT run_id, started_at FROM run WHERE venue_id=? AND status='ok' ORDER BY started_at DESC LIMIT 2", venue_id)


def changes(con, venue_id):
    runs = run_dates(con, venue_id)
    if len(runs) < 2:
        return []
    new, old = runs[0], runs[1]
    out = []
    shows_new = {r["show_id"]: r for r in rows(con, """
        SELECT s.show_id, s.title, MIN(sn.price_min) pmin, MAX(sn.price_max) pmax
        FROM snapshot sn JOIN performance p USING(perf_id) JOIN show s USING(show_id)
        WHERE sn.run_id=? GROUP BY s.show_id""", new["run_id"])}
    shows_old = {r["show_id"]: r for r in rows(con, """
        SELECT s.show_id, s.title, MIN(sn.price_min) pmin, MAX(sn.price_max) pmax
        FROM snapshot sn JOIN performance p USING(perf_id) JOIN show s USING(show_id)
        WHERE sn.run_id=? GROUP BY s.show_id""", old["run_id"])}
    for sid, s in shows_new.items():
        if sid not in shows_old:
            out.append({"type": "nouveau", "show_id": sid, "title": s["title"], "detail": "Nouveau à l'affiche"})
        else:
            o = shows_old[sid]
            for k, label in (("pmin", "Prix le plus bas"), ("pmax", "Prix le plus haut")):
                if s[k] is not None and o[k] is not None and abs(s[k] - o[k]) >= 0.5:
                    out.append({"type": "prix", "show_id": sid, "title": s["title"],
                                "detail": f"{label} : {o[k]:g} € → {s[k]:g} €", "delta": s[k] - o[k]})
    status = rows(con, """
        SELECT p.show_id, s.title, p.starts_at, a.status_norm AS before, b.status_norm AS after
        FROM snapshot a JOIN snapshot b ON a.perf_id=b.perf_id AND a.run_id=? AND b.run_id=?
        JOIN performance p ON p.perf_id=a.perf_id JOIN show s USING(show_id)
        WHERE a.status_norm <> b.status_norm AND b.status_norm <> 'passe'""", old["run_id"], new["run_id"])
    for r in status:
        out.append({"type": "statut", "show_id": r["show_id"], "title": r["title"], "at": r["starts_at"],
                    "detail": f"{r['before']} → {r['after']}", "after": r["after"]})
    for sid, s in shows_old.items():
        if sid not in shows_new:
            out.append({"type": "retire", "show_id": sid, "title": s["title"], "detail": "N'apparaît plus sur le site"})
    return out


def main():
    con = sqlite3.connect(DB_PATH)
    venues = rows(con, "SELECT * FROM venue")
    for v in venues:
        v["short"] = SHORT.get(v["venue_id"], v["name"])
        runs = run_dates(con, v["venue_id"])
        v["last_run"] = runs[0]["started_at"] if runs else None
        v["n_runs"] = con.execute("SELECT COUNT(*) FROM run WHERE venue_id=? AND status='ok'", (v["venue_id"],)).fetchone()[0]

    shows = rows(con, "SELECT * FROM show")
    latest = rows(con, """
        SELECT p.show_id, p.starts_at, l.* FROM latest_snapshot l JOIN performance p USING(perf_id)
        ORDER BY p.starts_at""")
    prices = rows(con, """
        SELECT ps.show_id, ps.category, ps.price, ps.sold_out FROM price_snapshot ps
        JOIN (SELECT show_id, MAX(run_id) r FROM price_snapshot GROUP BY show_id) m
          ON m.show_id=ps.show_id AND m.r=ps.run_id""")
    perf_prices: dict[str, list] = {}
    for r in rows(con, """
        SELECT pp.perf_id, pp.category, pp.price, pp.sold_out FROM perf_price_snapshot pp
        JOIN (SELECT perf_id, MAX(run_id) r FROM perf_price_snapshot GROUP BY perf_id) m
          ON m.perf_id=pp.perf_id AND m.r=pp.run_id ORDER BY pp.price"""):
        perf_prices.setdefault(r["perf_id"], []).append(
            {"category": r["category"], "price": r["price"], "sold_out": bool(r["sold_out"])})
    by_show: dict[str, dict] = {s["show_id"]: {**s, "perfs": [], "prices": []} for s in shows}
    for p in prices:
        by_show[p["show_id"]]["prices"].append({"category": p["category"], "price": p["price"], "sold_out": bool(p["sold_out"])})
    for r in latest:
        s = by_show[r["show_id"]]
        perf = {k: r[k] for k in ("starts_at", "status_norm", "status_raw", "fill_low", "fill_high", "fill_method",
                                  "price_min", "price_max")}
        if r["perf_id"] in perf_prices:
            perf["prices"] = perf_prices[r["perf_id"]]
        s["perfs"].append(perf)
        for k in ("price_min", "price_max", "price_median", "n_price_cat"):
            s[k] = r[k]

    jauges = load_jauges()
    manual = load_manual()
    for s in by_show.values():
        s["jauge"] = estimate(jauges, s["venue_id"], s.get("room"), s.get("genre"))
        for p in s["perfs"]:
            counts = manual.get((s["show_id"], p["starts_at"]))
            if counts:
                last = counts[-1]
                p["manual"] = counts
                # Le plan de salle, relevé à la main, prime sur les méthodes indirectes.
                p["fill_low"], p["fill_high"], p["fill_method"] = last["fill_low"], last["fill_high"], "plan_de_salle"

    out_shows = []
    for s in by_show.values():
        upcoming = [p for p in s["perfs"] if p["status_norm"] != "passe"]
        if not upcoming:
            continue  # on n'affiche que ce qui est encore à venir
        s["perfs"] = upcoming
        s["next_at"] = upcoming[0]["starts_at"]
        s["in_scope"] = bool(s["in_scope"])
        out_shows.append(s)
    out_shows.sort(key=lambda s: s["next_at"])

    collection_days = [r[0] for r in con.execute("SELECT DISTINCT substr(started_at,1,10) FROM run WHERE status='ok' ORDER BY 1")]
    data = {
        "generated_at": datetime.now().isoformat(timespec="seconds"),
        "collection_days": collection_days,
        "venues": venues,
        "shows": out_shows,
        "changes": {v["venue_id"]: changes(con, v["venue_id"]) for v in venues},
        "jauges": jauges,
    }
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(data, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"Export : {len(out_shows)} spectacles à venir -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
