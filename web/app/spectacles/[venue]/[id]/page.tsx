import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { VenueTag } from "@/components/blocks";
import {
  CONFIDENCE_LABEL, CONFIG_LABEL, FILL_METHOD_LABEL, audienceLabel, jaugeLabel, STATUS_LABEL, STATUS_STYLE, fillLabel, findShow, fmtDate, fmtLong, fmtPrice,
  fmtTime, priceRange, allShows, venueById,
} from "@/lib/data";

export function generateStaticParams() {
  return allShows.map((s) => ({ venue: s.venue_id, id: s.show_id.slice(s.venue_id.length + 1) }));
}

export async function generateMetadata({ params }: PageProps<"/spectacles/[venue]/[id]">): Promise<Metadata> {
  const { venue, id } = await params;
  return { title: findShow(venue, id)?.title ?? "Spectacle" };
}

export default async function ShowPage({ params }: PageProps<"/spectacles/[venue]/[id]">) {
  const { venue, id } = await params;
  const s = findShow(venue, id);
  const v = venueById(venue);
  if (!s || !v) notFound();

  const statusColor = (k: string) => STATUS_STYLE.find((x) => x.key === k)?.color ?? "var(--ink-3)";
  const perDateGrid = s.perfs.some((p) => p.prices?.length);
  const grid = s.perfs.find((p) => p.prices?.length)?.prices ?? s.prices;

  return (
    <>
      <nav className="crumbs" aria-label="Fil d’Ariane">
        {v.venue_id === "lsm"
          ? <Link href="/conflits">Conflits de dates</Link>
          : <><Link href="/spectacles">Spectacles</Link> <span aria-hidden>/</span> <Link href={`/salles/${v.venue_id}`}>{v.short}</Link></>}
      </nav>

      <section className="show-head">
        <VenueTag v={v} />
        <h1>{s.title}</h1>
        {s.subtitle && <p className="show-sub">{s.subtitle}</p>}
        <div className="show-facts">
          <div><span>Prochaine date</span><strong>{fmtDate(s.next_at)}{fmtTime(s.next_at) && ` à ${fmtTime(s.next_at)}`}</strong></div>
          <div><span>Représentations à venir</span><strong>{s.perfs.length}</strong></div>
          <div><span>Prix</span><strong>{priceRange(s)}</strong></div>
          <div><span>Jauge estimée</span><strong>{jaugeLabel(s.jauge)}</strong></div>
          <div><span>Genre</span><strong>{s.genre ?? (s.in_scope ? "À classer" : "Hors périmètre")}</strong></div>
        </div>
        <div className="show-links">
          <a href={s.url} target="_blank" rel="noopener" className="btn">Voir sur le site de la salle</a>
          {s.room && <span className="t-sub">{s.room}</span>}
        </div>
      </section>

      <div className="grid2">
        <section className="panel" aria-labelledby="dates">
          <h3 id="dates">Dates et remplissage</h3>
          <p className="sub">Statut relevé le {fmtLong(s.first_seen)} au plus tôt, mis à jour à chaque relevé.</p>
          <table className="dates">
            <thead><tr><th>Date</th><th>Statut</th><th>Remplissage estimé</th>{s.jauge && <th>Spectateurs estimés</th>}{perDateGrid && <th>Prix</th>}</tr></thead>
            <tbody>
              {s.perfs.map((p) => (
                <tr key={p.starts_at}>
                  <td className="t-num">{fmtDate(p.starts_at)}<div className="t-sub">{fmtTime(p.starts_at)}</div></td>
                  <td><span className="status"><span className="dot" style={{ background: statusColor(p.status_norm) }} />{STATUS_LABEL[p.status_norm]}</span></td>
                  <td>
                    <FillMeter low={p.fill_low} high={p.fill_high} />
                    <div className="t-sub">{fillLabel(p)} · {FILL_METHOD_LABEL[p.fill_method] ?? p.fill_method}</div>
                  </td>
                  {s.jauge && <td className="t-num">{audienceLabel(p, s.jauge) ?? <span className="t-sub">–</span>}</td>}
                  {perDateGrid && <td className="t-num">{priceRange({ price_min: p.price_min ?? null, price_max: p.price_max ?? null })}</td>}
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        <div className="stack">
          <section className="panel" aria-labelledby="grid">
            <h3 id="grid">Grille de prix</h3>
            <p className="sub">{perDateGrid ? `Prochaine date (${fmtDate(s.next_at)}). Les catégories barrées sont épuisées.` : "Telle qu’affichée sur le site de la salle."}</p>
            {grid.length ? (
              <ul className="pricegrid">
                {grid.map((p) => (
                  <li key={p.category} className={p.sold_out ? "soldout" : ""}>
                    <span>{p.category}</span>
                    <strong>{p.price == null ? "Gratuit" : fmtPrice(p.price)}</strong>
                    {p.sold_out && <em>épuisée</em>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">{s.price_min != null ? `La salle n’affiche que le prix d’entrée : ${priceRange(s)}.` : "Aucun prix publié sur le site de la salle."}</p>
            )}
          </section>

          <section className="panel" aria-labelledby="jauge">
            <h3 id="jauge">Jauge</h3>
            {s.jauge ? (
              <dl className="kv">
                <div><dt>Capacité estimée</dt><dd><strong>{jaugeLabel(s.jauge)}</strong> ({s.jauge.salle}, {CONFIG_LABEL[s.jauge.config]})</dd></div>
                <div><dt>Configuration</dt><dd>{s.jauge.config_note[0].toUpperCase() + s.jauge.config_note.slice(1)}</dd></div>
                {s.jauge.note && <div><dt>Détail</dt><dd>{s.jauge.note}</dd></div>}
                <div><dt>Source</dt><dd>{s.jauge.sources.map((u) => u.startsWith("http")
                  ? <a key={u} href={u} target="_blank" rel="noopener" className="src">{new URL(u).hostname.replace("www.", "")}</a>
                  : <span key={u}>{u}</span>)}</dd></div>
              </dl>
            ) : <p className="empty">Jauge non référencée pour cette salle : aucune capacité publiée trouvée.</p>}
          </section>

          <section className="panel" aria-labelledby="genre">
            <h3 id="genre">Classement du genre</h3>
            <dl className="kv">
              <div><dt>Libellé de la salle</dt><dd>« {s.raw_genre ?? "aucun"} »</dd></div>
              <div><dt>Genre commun</dt><dd>{s.genre ?? "–"}{s.genre_secondary && <span className="t-sub"> (secondaire : {s.genre_secondary})</span>}</dd></div>
              <div><dt>Confiance</dt><dd><span className={`badge ${s.genre_source === "ia" ? "ia" : ""}`}>{CONFIDENCE_LABEL[s.genre_confidence] ?? s.genre_confidence}</span></dd></div>
              {s.genre_note && <div><dt>Justification</dt><dd>{s.genre_note}</dd></div>}
            </dl>
          </section>
        </div>
      </div>
    </>
  );
}

function FillMeter({ low, high }: { low: number | null; high: number | null }) {
  if (low == null || high == null) return <div className="meter empty-meter" aria-hidden />;
  return (
    <div className="meter" role="img" aria-label={`Remplissage estimé entre ${Math.round(low * 100)} et ${Math.round(high * 100)} %`}>
      <i style={{ left: `${low * 100}%`, width: `${Math.max(2, (high - low) * 100)}%` }} />
    </div>
  );
}
