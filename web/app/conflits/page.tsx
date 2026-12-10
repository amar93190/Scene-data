import type { Metadata } from "next";
import Link from "next/link";
import Staff from "@/components/Staff";
import { PageHead, VenueTag } from "@/components/blocks";
import type { Rival } from "@/lib/conflicts";
import { WINDOW_DAYS, computeConflicts, daysLabel } from "@/lib/conflicts";
import { fmtDate, fmtTime, home, homeShows, lastRun, priceRange, showHref, showsInScope, venueById, venues } from "@/lib/data";

export const metadata: Metadata = { title: "Conflits de dates" };

export default function ConflictsPage() {
  if (!home) {
    return (
      <PageHead title="Conflits de dates" lede="La programmation de La Seine Musicale n’a pas encore été collectée. Elle le sera au prochain relevé automatique." />
    );
  }
  const dates = computeConflicts(12);
  const hit = dates.filter((d) => d.rivals.length);
  const sameDay = dates.filter((d) => d.rivals.some((r) => r.days === 0));
  const free = dates.filter((d) => !d.rivals.length);
  const genres = [...new Set(dates.map((d) => d.show.genre ?? "Genre non renseigné"))];
  const byGenre = genres.map((genre) => {
    const l = dates.filter((d) => (d.show.genre ?? "Genre non renseigné") === genre);
    return {
      genre, n: l.length,
      hit: l.filter((d) => d.rivals.length).length,
      same: l.filter((d) => d.rivals.some((r) => r.days === 0)).length,
      avg: l.reduce((a, d) => a + d.rivals.length, 0) / l.length,
      venues: venues.map((v) => v.venue_id).filter((id) => l.some((d) => d.rivals.some((r) => r.show.venue_id === id))),
    };
  }).sort((a, b) => b.n - a.n);

  return (
    <>
      <PageHead
        title="Nos dates face aux concurrents"
        lede={`Chaque représentation de La Seine Musicale des 12 prochaines semaines, comparée aux spectacles concurrents du même genre programmés à ${WINDOW_DAYS} jours ou moins.`}
      />

      <div className="kpis">
        <div className="kpi"><strong>{dates.length}</strong><span>représentations de La Seine Musicale sur 12 semaines</span></div>
        <div className="kpi warn"><strong>{hit.length}</strong><span>ont un concurrent du même genre à {WINDOW_DAYS} jours ou moins</span></div>
        <div className="kpi crit"><strong>{sameDay.length}</strong><span>ont un concurrent du même genre le même jour</span></div>
      </div>

      <section className="block first" aria-labelledby="portee">
        <div className="block-head"><div>
          <h2 id="portee">La Seine Musicale et ses concurrents, semaine par semaine</h2>
          <p className="lede">La première ligne est la programmation de La Seine Musicale. Cliquez une note pour ouvrir le spectacle.</p>
        </div></div>
        <Staff shows={[...homeShows, ...showsInScope]} venues={[home, ...venues]} start={lastRun} weeks={12} />
      </section>

      <section className="block" aria-labelledby="bygenre">
        <div className="block-head"><div>
          <h2 id="bygenre">Par genre : où la concurrence est la plus dense</h2>
          <p className="lede">Pour chaque genre programmé par La Seine Musicale sur 12 semaines.</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Genre</th><th>Nos dates</th><th>Avec un concurrent à {WINDOW_DAYS} jours ou moins</th><th>Le même jour</th><th>Concurrents par date (moyenne)</th><th>Salles concurrentes</th></tr></thead>
            <tbody>
              {byGenre.map((g) => (
                <tr key={g.genre}>
                  <td className="t-title">{g.genre}</td>
                  <td className="t-num">{g.n}</td>
                  <td>
                    <div className="share"><span className="share-track"><i style={{ width: `${(g.hit / g.n) * 100}%` }} /></span><span className="t-num">{g.hit}/{g.n}</span></div>
                  </td>
                  <td className="t-num">{g.same}</td>
                  <td className="t-num">{g.avg.toLocaleString("fr-FR", { maximumFractionDigits: 1 })}</td>
                  <td>{g.venues.length ? g.venues.map((v) => <span key={v} className="vt-inline"><VenueTag v={venueById(v)!} /></span>) : <span className="t-sub">Aucune</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block" aria-labelledby="list">
        <div className="block-head"><div>
          <h2 id="list">Dates en concurrence directe</h2>
          <p className="lede">Classées par date. Le prix indiqué est la place la moins chère affichée.</p>
        </div></div>
        {hit.length === 0 ? <div className="panel"><p className="empty">Aucune date en concurrence directe sur la période.</p></div> : (
          <div className="conflicts">
            {hit.map(({ show, perf, rivals }) => (
              <article key={show.show_id + perf.starts_at} className={`conflict ${rivals.some((r) => r.days === 0) ? "same" : ""}`}>
                <div className="conflict-home">
                  <div className="conflict-date">{fmtDate(perf.starts_at)}<span>{fmtTime(perf.starts_at)}</span></div>
                  <h3><Link href={showHref(show)}>{show.title}</Link></h3>
                  <p className="t-sub">{[show.room, show.genre, priceRange(show)].filter(Boolean).join(" · ")}</p>
                </div>
                <div>
                  <ul className="conflict-rivals">
                    {rivals.slice(0, 3).map((r) => <RivalItem key={r.show.show_id + r.perf.starts_at} r={r} />)}
                  </ul>
                  {rivals.length > 3 && (
                    <details className="more-rivals">
                      <summary>+ {rivals.length - 3} autre{rivals.length > 4 ? "s" : ""} concurrent{rivals.length > 4 ? "s" : ""}</summary>
                      <ul className="conflict-rivals">
                        {rivals.slice(3).map((r) => <RivalItem key={r.show.show_id + r.perf.starts_at} r={r} />)}
                      </ul>
                    </details>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="block" aria-labelledby="free">
        <div className="block-head"><div>
          <h2 id="free">Dates sans concurrent direct</h2>
          <p className="lede">Aucun spectacle du même genre chez les 4 concurrents à {WINDOW_DAYS} jours ou moins.</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Date</th><th>Spectacle</th><th>Salle</th><th>Genre</th></tr></thead>
            <tbody>
              {free.map(({ show, perf }) => (
                <tr key={show.show_id + perf.starts_at}>
                  <td className="t-num">{fmtDate(perf.starts_at)}<div className="t-sub">{fmtTime(perf.starts_at)}</div></td>
                  <td className="t-title"><Link href={showHref(show)}>{show.title}</Link></td>
                  <td>{show.room ?? "–"}</td>
                  <td>{show.genre ?? <span className="t-sub">Genre non renseigné</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="caveat">Règle : même genre principal ou secondaire, écart de {WINDOW_DAYS} jours au plus, hors dates annulées. Une concurrence entre genres différents (par exemple pop et variété) n’est pas comptée.</p>
      </section>
    </>
  );
}

function RivalItem({ r }: { r: Rival }) {
  return (
    <li>
      <span className={`when ${r.days === 0 ? "same" : ""}`}>{daysLabel(r.days)}</span>
      <div>
        <Link href={showHref(r.show)} className="t-title">{r.show.title}</Link>
        <div className="t-sub"><VenueTag v={venueById(r.show.venue_id)!} /> · {r.genre} · {priceRange(r.show)}</div>
      </div>
    </li>
  );
}
