import Link from "next/link";
import Staff from "@/components/Staff";
import { Changes, VenueCard } from "@/components/blocks";
import { collectedVenues, home, homeShows, lastRun, showsInScope, venues } from "@/lib/data";
import { computeInsights } from "@/lib/insights";

const KIND_LABEL = { conflit: "Conflits de dates", demande: "Demande", calendrier: "Calendrier", prix: "Prix", offre: "Offre", changement: "Nouveautés" } as const;
const CONF_LABEL = { haute: "Confiance haute", moyenne: "Confiance moyenne", faible: "Signal faible" } as const;

const WEEKS = 12;

export default function Overview() {
  const t0 = new Date(lastRun);
  t0.setHours(0, 0, 0, 0);
  const tEnd = t0.getTime() + WEEKS * 7 * 86_400_000;
  const inWindow = showsInScope.flatMap((s) => s.perfs).filter((p) => {
    const t = new Date(p.starts_at).getTime();
    return t >= t0.getTime() && t < tEnd;
  });
  const endMonth = new Date(tEnd).toLocaleDateString("fr-FR", { month: "long" });

  return (
    <>
      <section className="hero">
        <h1>Ce que jouent les salles concurrentes d’ici {endMonth}</h1>
        <p>
          {inWindow.length} représentations dans {collectedVenues.length} salles sur les {WEEKS} prochaines semaines,
          relevées automatiquement chaque matin.
        </p>
      </section>

      <section className="block first" aria-labelledby="retenir">
        <div className="block-head"><div>
          <h2 id="retenir">À retenir</h2>
          <p className="lede">Constats recalculés automatiquement à chaque relevé. Cliquez pour voir le détail.</p>
        </div></div>
        <div className="insights">
          {computeInsights().map((it) => (
            <Link key={it.title} href={it.href} className="insight" style={{ "--k": "var(--seq-500)" } as React.CSSProperties}>
              <span className="insight-kind"><i aria-hidden />{KIND_LABEL[it.kind]}</span>
              <h3>{it.title}</h3>
              <p>{it.detail}</p>
              <span className="insight-foot"><span>{CONF_LABEL[it.confidence]}</span><span>Voir le détail</span></span>
            </Link>
          ))}
        </div>
      </section>

      <section className="block" aria-labelledby="portee">
        <div className="block-head"><div>
          <h2 id="portee">La programmation, semaine par semaine</h2>
          <p className="lede">Chaque note est une représentation{home ? " ; la première ligne est La Seine Musicale" : ""}. Survolez pour voir le spectacle, cliquez pour ouvrir sa fiche.</p>
        </div></div>
        <Staff shows={[...homeShows, ...showsInScope]} venues={home ? [home, ...venues] : venues} start={lastRun} weeks={WEEKS} />
      </section>

      <section className="block" aria-labelledby="changes">
        <div className="block-head">
          <div>
            <h2 id="changes">Depuis le dernier relevé</h2>
            <p className="lede">Nouveautés, prix et statuts qui ont changé d’un relevé à l’autre.</p>
          </div>
        </div>
        <Changes />
      </section>

      <section className="block" aria-labelledby="venues">
        <div className="block-head">
          <div>
            <h2 id="venues">Les quatre salles</h2>
            <p className="lede">Spectacles à venir hors sport, prix médians et signaux de remplissage.</p>
          </div>
          <Link href="/salles" className="more-link">Comparer les salles</Link>
        </div>
        <div className="vcards">
          {collectedVenues.map((v) => <VenueCard key={v.venue_id} v={v} />)}
        </div>
      </section>
    </>
  );
}
