import Link from "next/link";
import type { Show, Venue } from "@/lib/data";
import {
  FILL_METHOD, STATUS_STYLE, VENUE_COLOR, collectedVenues, countBy, data, fmtPrice, median, showHref, showsInScope,
} from "@/lib/data";

export function PageHead({ title, lede, children }: { title: string; lede?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <section className="page-head">
      <h1>{title}</h1>
      {lede && <p>{lede}</p>}
      {children}
    </section>
  );
}

export function VenueTag({ v }: { v: Pick<Venue, "venue_id" | "short"> }) {
  return (
    <span className="t-venue"><span className="dot" style={{ background: VENUE_COLOR[v.venue_id] }} />{v.short}</span>
  );
}

/* ---------- Changements depuis le relevé précédent ---------- */
export function Changes({ venueId }: { venueId?: string }) {
  const list = collectedVenues
    .filter((v) => !venueId || v.venue_id === venueId)
    .flatMap((v) => (data.changes[v.venue_id] ?? []).map((c) => ({ ...c, venue: v })));
  if (!list.length) {
    return (
      <div className="panel">
        <p className="empty">
          <strong>Un seul relevé pour l’instant.</strong> Les changements apparaîtront ici après le prochain relevé
          automatique : nouveaux spectacles, prix modifiés, dates qui passent en « dernières places » ou « complet ».
        </p>
      </div>
    );
  }
  const groups = [
    { title: "Nouveaux à l’affiche", items: list.filter((c) => c.type === "nouveau") },
    { title: "Prix modifiés", items: list.filter((c) => c.type === "prix") },
    { title: "Statuts modifiés", items: list.filter((c) => c.type === "statut" || c.type === "retire") },
  ];
  return (
    <div className="changes">
      {groups.map((g) => (
        <div className="panel" key={g.title}>
          <h3>{g.title} <span className="count">{g.items.length}</span></h3>
          {g.items.length === 0 ? <p className="empty">Rien de nouveau.</p> : (
            <ul>
              {g.items.slice(0, 8).map((c, i) => (
                <li key={i}>
                  <Link href={showHref({ venue_id: c.venue.venue_id, show_id: c.show_id })} className="t-venue">
                    <span className="dot" style={{ background: VENUE_COLOR[c.venue.venue_id] }} /><b>{c.title}</b>
                  </Link>
                  <span>{c.detail}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      ))}
    </div>
  );
}

/* ---------- Matrice genre × salle ---------- */
export function GenreMatrix({ shows = showsInScope, venues = collectedVenues }: { shows?: Show[]; venues?: Venue[] }) {
  const genres = countBy(shows, (s) => s.genre).map(([g]) => g);
  const cell = (v: string, g: string) => shows.filter((s) => s.venue_id === v && s.genre === g).length;
  const max = Math.max(1, ...genres.flatMap((g) => venues.map((v) => cell(v.venue_id, g))));
  const steps = ["--seq-100", "--seq-200", "--seq-300", "--seq-400", "--seq-500", "--seq-600", "--seq-700"];
  const style = (n: number) => {
    const i = Math.min(steps.length - 1, Math.floor((Math.sqrt(n) / Math.sqrt(max)) * (steps.length - 1)));
    return { background: `var(${steps[i]})`, color: i >= 4 ? "#fff" : "var(--ink)" };
  };
  const todo = venues.map((v) => shows.filter((s) => s.venue_id === v.venue_id && !s.genre).length);
  return (
    <table className="matrix">
      <thead>
        <tr><th><span className="sr-only">Genre</span></th>{venues.map((v) => <th key={v.venue_id} scope="col">{v.short}</th>)}</tr>
      </thead>
      <tbody>
        {genres.map((g) => (
          <tr key={g}>
            <th scope="row">{g}</th>
            {venues.map((v) => {
              const n = cell(v.venue_id, g);
              return n ? <td key={v.venue_id} style={style(n)}>{n}</td> : <td key={v.venue_id} className="zero">·</td>;
            })}
          </tr>
        ))}
        {todo.some(Boolean) && (
          <tr className="unclassified">
            <th scope="row">À classer</th>
            {todo.map((n, i) => n ? <td key={i} className="hatch">{n}</td> : <td key={i} className="zero">·</td>)}
          </tr>
        )}
      </tbody>
    </table>
  );
}

/* ---------- Statuts des représentations d'une salle ---------- */
export function StatusBar({ shows }: { shows: Show[] }) {
  const perfs = shows.flatMap((s) => s.perfs);
  const total = perfs.length;
  if (!total) return <span className="meth">Aucune donnée collectée.</span>;
  const n = (k: string) => perfs.filter((p) => p.status_norm === k).length;
  return (
    <>
      <div className="statusbar" role="img" aria-label={STATUS_STYLE.map((st) => `${st.label} : ${n(st.key)}`).join(", ")}>
        {STATUS_STYLE.map((st) => n(st.key) ? <i key={st.key} style={{ width: `${(n(st.key) / total) * 100}%`, background: st.color }} /> : null)}
      </div>
      <div className="statuskeys">
        {STATUS_STYLE.map((st) => (
          <span key={st.key}>
            <span className="sicon" style={{ background: st.color }} aria-hidden>{st.icon}</span>
            {st.label} {n(st.key)}
          </span>
        ))}
      </div>
    </>
  );
}

export function FillRows({ venues }: { venues: Venue[] }) {
  return (
    <div className="panel fill-rows">
      {venues.map((v) => (
        <div className="fill-row" key={v.venue_id}>
          <div className="vn"><VenueTag v={v} /></div>
          <div className="meth"><strong>{FILL_METHOD[v.venue_id]?.title}</strong>{FILL_METHOD[v.venue_id]?.text}</div>
          <div><StatusBar shows={showsInScope.filter((s) => s.venue_id === v.venue_id)} /></div>
        </div>
      ))}
    </div>
  );
}

/* ---------- Carte de synthèse d'une salle ---------- */
export function venueStats(venueId: string) {
  const ss = showsInScope.filter((s) => s.venue_id === venueId);
  const perfs = ss.flatMap((s) => s.perfs);
  const mins = ss.map((s) => s.price_min).filter((x): x is number => x != null);
  const maxs = ss.map((s) => s.price_max).filter((x): x is number => x != null);
  return {
    shows: ss,
    nShows: ss.length,
    nPerfs: perfs.length,
    topGenres: countBy(ss, (s) => s.genre).slice(0, 3),
    entry: median(mins),
    high: median(maxs),
    tight: perfs.filter((p) => p.status_norm === "dernieres_places" || p.status_norm === "complet").length,
  };
}

export function VenueCard({ v }: { v: Venue }) {
  const st = venueStats(v.venue_id);
  return (
    <Link href={`/salles/${v.venue_id}`} className="vcard" style={{ "--vc": VENUE_COLOR[v.venue_id] } as React.CSSProperties}>
      <div className="vcard-top">
        <h3>{v.short}</h3>
        <span className="vcard-n">{st.nShows} spectacles · {st.nPerfs} dates</span>
      </div>
      <dl>
        <div><dt>Genres principaux</dt><dd>{st.topGenres.map(([g]) => g).join(", ") || "–"}</dd></div>
        <div><dt>Place la moins chère</dt><dd>{st.entry == null ? "–" : `${fmtPrice(st.entry)} en médiane`}</dd></div>
        <div><dt>Place la plus chère</dt><dd>{st.high == null ? "Non publiée" : `${fmtPrice(st.high)} en médiane`}</dd></div>
        <div><dt>Remplissage</dt><dd>{st.tight ? `${st.tight} dates en dernières places ou complètes` : FILL_METHOD[v.venue_id]?.title}</dd></div>
      </dl>
    </Link>
  );
}
