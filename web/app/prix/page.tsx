import type { Metadata } from "next";
import Link from "next/link";
import PriceChart from "@/components/PriceChart";
import { PageHead, VenueTag, venueStats } from "@/components/blocks";
import { VENUE_COLOR, collectedVenues, countBy, fmtPrice, median, priceRange, showHref, showsInScope } from "@/lib/data";

export const metadata: Metadata = { title: "Prix" };

export default function PricesPage() {
  const genres = countBy(showsInScope.filter((s) => s.price_min != null), (s) => s.genre).map(([g]) => g);
  const cell = (venue: string, genre: string) => {
    const l = showsInScope.filter((s) => s.venue_id === venue && s.genre === genre && s.price_min != null);
    if (!l.length) return null;
    const hi = l.map((s) => s.price_max).filter((x): x is number => x != null);
    return { lo: median(l.map((s) => s.price_min!))!, hi: median(hi), n: l.length };
  };
  const priciest = [...showsInScope].filter((s) => s.price_max ?? s.price_min)
    .sort((a, b) => (b.price_max ?? b.price_min!) - (a.price_max ?? a.price_min!)).slice(0, 10);

  return (
    <>
      <PageHead
        title="Prix des places"
        lede="Où se placent les concurrents, genre par genre. Toutes les valeurs sont des médianes sur les spectacles à venir, telles qu’affichées par les salles."
      />

      <div className="vstats">
        {collectedVenues.map((v) => {
          const st = venueStats(v.venue_id);
          return (
            <div key={v.venue_id} className="vstat" style={{ "--vc": VENUE_COLOR[v.venue_id] } as React.CSSProperties}>
              <VenueTag v={v} />
              <div className="vstat-num">{st.entry == null ? "–" : fmtPrice(st.entry)}</div>
              <div className="t-sub">place la moins chère, en médiane</div>
              <div className="vstat-2">{st.high == null ? "Prix haut non publié" : `jusqu’à ${fmtPrice(st.high)} en médiane`}</div>
            </div>
          );
        })}
      </div>

      <section className="block" aria-labelledby="bygenre">
        <div className="grid2">
          <div className="panel">
            <h3 id="bygenre">Prix par genre et par salle</h3>
            <p className="sub">Place la moins chère et la plus chère, en médiane des spectacles à venir.</p>
            <div className="legend">
              {collectedVenues.map((v) => <span key={v.venue_id} className="k"><span className="dot" style={{ background: VENUE_COLOR[v.venue_id] }} />{v.short}</span>)}
              <span className="k">chiffre = nombre de spectacles</span>
            </div>
            <PriceChart shows={showsInScope} venues={collectedVenues} />
            <p className="caveat">L’Accor Arena n’affiche que le prix d’entrée (« à partir de »). Inclusion des frais de billetterie non vérifiée.</p>
          </div>
          <div className="panel">
            <h3>Les places les plus chères</h3>
            <p className="sub">Spectacles à venir classés par prix le plus haut publié.</p>
            <ol className="ranklist">
              {priciest.map((s) => (
                <li key={s.show_id}>
                  <Link href={showHref(s)}><b>{s.title}</b></Link>
                  <span className="t-sub">{collectedVenues.find((v) => v.venue_id === s.venue_id)?.short} · {s.genre ?? "–"}</span>
                  <span className="t-num">{priceRange(s)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      <section className="block" aria-labelledby="table">
        <div className="block-head"><div>
          <h2 id="table">Le détail en tableau</h2>
          <p className="lede">Médiane de la place la moins chère – médiane de la place la plus chère (nombre de spectacles).</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Genre</th>{collectedVenues.map((v) => <th key={v.venue_id}><VenueTag v={v} /></th>)}</tr></thead>
            <tbody>
              {genres.map((g) => (
                <tr key={g}>
                  <td className="t-title">{g}</td>
                  {collectedVenues.map((v) => {
                    const c = cell(v.venue_id, g);
                    return (
                      <td key={v.venue_id} className="t-num">
                        {c ? <>{fmtPrice(c.lo)}{c.hi != null && c.hi !== c.lo && ` – ${fmtPrice(c.hi)}`} <span className="t-sub">({c.n})</span></> : <span className="t-sub">·</span>}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
