"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { Show, Venue } from "@/lib/format";
import { CONFIDENCE_LABEL, STATUS_LABEL, VENUE_COLOR, fillLabel, fmtDate, fmtTime, priceRange, showHref } from "@/lib/format";

type SortKey = "date" | "price" | "title";
const PAGE = 25;

function GenreCell({ s }: { s: Show }) {
  const cls = s.genre_confidence === "hors_perimetre" ? "out" : s.genre_confidence === "a_classer" ? "todo" : s.genre_source === "ia" ? "ia" : "";
  return (
    <>
      <div>{s.genre ?? <span style={{ color: "var(--ink-3)" }}>Non classé</span>}</div>
      <span className={`badge ${cls}`} title={s.genre_note ?? undefined}>{CONFIDENCE_LABEL[s.genre_confidence] ?? s.genre_confidence}</span>
      <div className="t-sub">Salle : « {(s.raw_genre ?? "aucun").toLowerCase()} »</div>
      {s.genre_source === "ia" && s.genre_note && <div className="t-sub ia-why">{s.genre_note}</div>}
    </>
  );
}

export default function ShowTable({ shows, venues, fixedVenue }: { shows: Show[]; venues: Venue[]; fixedVenue?: string }) {
  const [q, setQ] = useState("");
  const [venue, setVenue] = useState<string | null>(fixedVenue ?? null);
  const [genre, setGenre] = useState("");
  const [sort, setSort] = useState<SortKey>("date");
  const [limit, setLimit] = useState(PAGE);

  const genres = useMemo(() => [...new Set(shows.map((s) => s.genre).filter(Boolean) as string[])].sort(), [shows]);

  const rows = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const r = shows.filter((s) =>
      (!venue || s.venue_id === venue) &&
      (!genre || (genre === "__todo" ? !s.genre && s.in_scope : s.genre === genre)) &&
      (!needle || `${s.title} ${s.subtitle ?? ""} ${s.raw_genre ?? ""}`.toLowerCase().includes(needle)));
    return r.sort((a, b) =>
      sort === "date" ? a.next_at.localeCompare(b.next_at)
        : sort === "price" ? (b.price_max ?? b.price_min ?? -1) - (a.price_max ?? a.price_min ?? -1)
          : a.title.localeCompare(b.title, "fr"));
  }, [shows, q, venue, genre, sort]);

  const shown = rows.slice(0, limit);
  const collected = venues.filter((v) => v.n_runs > 0);

  return (
    <>
      <div className="filters">
        <input type="search" placeholder="Chercher un spectacle, un artiste…" value={q}
          onChange={(e) => { setQ(e.target.value); setLimit(PAGE); }} aria-label="Chercher un spectacle" />
        {!fixedVenue && <div className="chipset" role="group" aria-label="Filtrer par salle">
          <button className="chip" aria-pressed={venue === null} onClick={() => setVenue(null)}>Toutes les salles</button>
          {collected.map((v) => (
            <button key={v.venue_id} className="chip" aria-pressed={venue === v.venue_id}
              onClick={() => { setVenue(venue === v.venue_id ? null : v.venue_id); setLimit(PAGE); }}>
              <span className="dot" style={{ background: VENUE_COLOR[v.venue_id] }} />{v.short}
            </button>
          ))}
        </div>}
        <select value={genre} onChange={(e) => { setGenre(e.target.value); setLimit(PAGE); }} aria-label="Filtrer par genre">
          <option value="">Tous les genres</option>
          <option value="__todo">Non classés</option>
          {genres.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
      </div>
      <div className="count-row">
        <p className="count">{rows.length} spectacle{rows.length > 1 ? "s" : ""} à venir</p>
        <button type="button" className="ghost-btn" onClick={() => downloadCsv(rows, venues)} disabled={!rows.length}>
          <svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M10 3v10M6 9l4 4 4-4M4 16h12" /></svg>
          Exporter en CSV ({rows.length})
        </button>
      </div>
      <div className="tablewrap">
        <table className="shows">
          <thead>
            <tr>
              <th aria-sort={sort === "date" ? "ascending" : "none"}><button onClick={() => setSort("date")}>Prochaine date{sort === "date" && " ↓"}</button></th>
              <th aria-sort={sort === "title" ? "ascending" : "none"}><button onClick={() => setSort("title")}>Spectacle{sort === "title" && " ↓"}</button></th>
              {!fixedVenue && <th>Salle</th>}
              <th>Genre</th>
              <th aria-sort={sort === "price" ? "descending" : "none"}><button onClick={() => setSort("price")}>Prix{sort === "price" && " ↓"}</button></th>
              <th>Statut</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((s) => {
              const v = venues.find((x) => x.venue_id === s.venue_id)!;
              const next = s.perfs[0];
              const statuses = [...new Set(s.perfs.map((p) => p.status_norm))];
              return (
                <tr key={s.show_id}>
                  <td className="t-num">
                    {fmtDate(s.next_at)}
                    <div className="t-sub">{fmtTime(s.next_at)}{s.perfs.length > 1 && ` · ${s.perfs.length} dates`}</div>
                  </td>
                  <td>
                    <div className="t-title"><Link href={showHref(s)}>{s.title}</Link></div>
                    {s.subtitle && <div className="t-sub">{s.subtitle}</div>}
                  </td>
                  {!fixedVenue && <td><span className="t-venue"><span className="dot" style={{ background: VENUE_COLOR[s.venue_id] }} />{v.short}</span></td>}
                  <td><GenreCell s={s} /></td>
                  <td className="t-num">
                    {priceRange(s)}
                    {!!s.n_price_cat && <div className="t-sub">{s.n_price_cat} catégories</div>}
                  </td>
                  <td>
                    {statuses.map((st) => <div key={st} className="status">{STATUS_LABEL[st]}</div>)}
                    <div className="t-sub">{next.fill_method === "non_visible" ? "Remplissage non visible" : `Remplissage ${fillLabel(next)}`}</div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {limit < rows.length && (
        <div className="more"><button className="btn" onClick={() => setLimit(limit + PAGE)}>Afficher {Math.min(PAGE, rows.length - limit)} spectacles de plus</button></div>
      )}
    </>
  );
}

/* Export CSV des lignes filtrées : une ligne par représentation, séparateur « ; » et BOM pour Excel. */
function downloadCsv(rows: Show[], venues: Venue[]) {
  const head = ["salle", "spectacle", "sous_titre", "date", "statut", "remplissage_min", "remplissage_max", "methode_remplissage",
    "prix_min", "prix_max", "genre", "genre_secondaire", "confiance_genre", "libelle_salle", "url"];
  const short = (id: string) => venues.find((v) => v.venue_id === id)?.short ?? id;
  const cell = (v: unknown) => {
    const s = v == null ? "" : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = rows.flatMap((s) => s.perfs.map((p) => [
    short(s.venue_id), s.title, s.subtitle, p.starts_at.replace("T", " ").slice(0, 16), STATUS_LABEL[p.status_norm] ?? p.status_norm,
    p.fill_low, p.fill_high, p.fill_method, p.price_min ?? s.price_min, p.price_max ?? s.price_max,
    s.genre, s.genre_secondary, CONFIDENCE_LABEL[s.genre_confidence] ?? s.genre_confidence, s.raw_genre, s.url,
  ].map(cell).join(";")));
  const blob = new Blob(["\ufeff" + [head.join(";"), ...lines].join("\r\n")], { type: "text/csv;charset=utf-8" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `spectacles-concurrents-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}
