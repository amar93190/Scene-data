import type { Metadata } from "next";
import Link from "next/link";
import { PageHead, VenueCard, VenueTag } from "@/components/blocks";
import { CONFIG_LABEL, FILL_METHOD, collectedVenues, data, fmtInt, fmtLong, home, venueById } from "@/lib/data";

export const metadata: Metadata = { title: "Salles" };

const AGAINST: Record<string, string> = {
  dome: "Grande Seine",
  accor: "Grande Seine",
  philharmonie: "Auditorium",
  tce: "Auditorium",
};

export default function VenuesPage() {
  return (
    <>
      <PageHead
        title="Les salles concurrentes"
        lede="Deux concurrents pour la Grande Seine (concerts grand public), deux pour l’Auditorium (musique classique). Chaque site publie des informations différentes : voici ce que chacun permet de voir."
      />
      <div className="vcards">
        {collectedVenues.map((v) => <VenueCard key={v.venue_id} v={v} />)}
      </div>

      <section className="block" aria-labelledby="jauges">
        <div className="block-head"><div>
          <h2 id="jauges">Jauges par configuration</h2>
          <p className="lede">Capacités publiées par les salles ou des sources publiques. La configuration d’un spectacle n’étant pas affichée, l’outil la déduit du genre : debout pour la pop, le rap ou l’électro, assis pour le classique, la danse ou l’humour.</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Salle</th><th>Espace</th><th>Configuration</th><th>Places</th><th>Détail</th><th>Source</th></tr></thead>
            <tbody>
              {[...(home ? [home] : []), ...collectedVenues].flatMap((v) => data.jauges.filter((j) => j.venue_id === v.venue_id)).map((j, i) => (
                <tr key={i}>
                  <td><VenueTag v={venueById(j.venue_id)!} /></td>
                  <td>{j.salle}</td>
                  <td>{CONFIG_LABEL[j.configuration] ?? j.configuration}</td>
                  <td className="t-num">{j.places_min === j.places_max ? fmtInt(+j.places_min) : `${fmtInt(+j.places_min)} – ${fmtInt(+j.places_max)}`}</td>
                  <td className="t-sub">{j.note}</td>
                  <td className="t-sub">{j.source.startsWith("http") ? <a href={j.source} target="_blank" rel="noopener">{new URL(j.source).hostname.replace("www.", "")}</a> : j.source}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="caveat">Petites salles sans capacité publiée trouvée (Studio et Amphithéâtre de la Philharmonie, Petite Seine…) : jauge « non référencée ». Marge d’erreur : la jauge réelle d’un spectacle dépend de la scène installée ; on affiche donc la fourchette de la configuration.</p>
      </section>

      <section className="block" aria-labelledby="audit">
        <div className="block-head"><div>
          <h2 id="audit">Ce que chaque source permet de voir</h2>
          <p className="lede">Synthèse de l’audit des sources : billetterie, remplissage visible et conditions d’utilisation.</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Salle</th><th>Concurrent de</th><th>Billetterie</th><th>Remplissage visible</th><th>Conditions d’utilisation</th><th>Dernier relevé</th></tr></thead>
            <tbody>
              {collectedVenues.map((v) => (
                <tr key={v.venue_id}>
                  <td><Link href={`/salles/${v.venue_id}`}><VenueTag v={v} /></Link></td>
                  <td>{AGAINST[v.venue_id]}</td>
                  <td>{v.ticketing}</td>
                  <td>{FILL_METHOD[v.venue_id]?.title}</td>
                  <td className="t-sub">{v.terms_note}</td>
                  <td className="t-num">{v.last_run ? fmtLong(v.last_run) : "–"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
