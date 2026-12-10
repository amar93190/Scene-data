import type { Metadata } from "next";
import Link from "next/link";
import { GenreMatrix, PageHead, VenueTag } from "@/components/blocks";
import { CONFIDENCE_LABEL, collectedVenues, showHref, shows, showsInScope, venueById } from "@/lib/data";

export const metadata: Metadata = { title: "Genres" };

const CONF_ORDER = ["identique", "equivalent", "choix_equipe", "ia", "ia_verifie", "a_classer", "hors_perimetre"];

export default function GenresPage() {
  // Table de correspondance observée : (salle, libellé) -> genre commun, pour les classements par règle
  const rules = new Map<string, { venue: string; raw: string; genre: string | null; conf: string; n: number }>();
  for (const s of shows.filter((s) => s.genre_source !== "ia")) {
    const k = `${s.venue_id}|${s.raw_genre}`;
    const r = rules.get(k) ?? { venue: s.venue_id, raw: s.raw_genre ?? "(aucun)", genre: s.genre, conf: s.genre_confidence, n: 0 };
    r.n++;
    rules.set(k, r);
  }
  const ruleRows = [...rules.values()].sort((a, b) => a.venue.localeCompare(b.venue) || b.n - a.n);
  const ia = shows.filter((s) => s.genre_source === "ia");
  const conf = (venue: string, c: string) => shows.filter((s) => s.venue_id === venue && s.genre_confidence === c).length;

  return (
    <>
      <PageHead
        title="Genres"
        lede="Chaque salle a ses propres libellés. On les ramène aux 23 genres de La Seine Musicale, en gardant le libellé d’origine et en indiquant le niveau de confiance de chaque classement."
      />

      <div className="grid2">
        <section className="panel" aria-labelledby="matrix">
          <h3 id="matrix">Ce que programme chaque salle</h3>
          <p className="sub">Nombre de spectacles à venir par genre, hors sport.</p>
          <GenreMatrix shows={showsInScope} />
        </section>
        <section className="panel" aria-labelledby="conf">
          <h3 id="conf">Fiabilité des classements</h3>
          <p className="sub">Nombre de spectacles par niveau de confiance.</p>
          <table className="matrix conf">
            <thead><tr><th><span className="sr-only">Confiance</span></th>{collectedVenues.map((v) => <th key={v.venue_id}>{v.short}</th>)}</tr></thead>
            <tbody>
              {CONF_ORDER.filter((c) => shows.some((s) => s.genre_confidence === c)).map((c) => (
                <tr key={c}>
                  <th scope="row">{CONFIDENCE_LABEL[c]}</th>
                  {collectedVenues.map((v) => { const n = conf(v.venue_id, c); return n ? <td key={v.venue_id}>{n}</td> : <td key={v.venue_id} className="zero">·</td>; })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="caveat">« Genre choisi par l’IA » : à relire par l’équipe ; une fois vérifié, il devient « IA, vérifié par l’équipe ».</p>
        </section>
      </div>

      <section className="block" aria-labelledby="ia">
        <div className="block-head"><div>
          <h2 id="ia">Classements faits par l’IA</h2>
          <p className="lede">Libellé trop général (« Concert ») ou rubrique trompeuse : l’IA propose un genre, avec une certitude et une justification. {ia.length} spectacles concernés.</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Spectacle</th><th>Libellé de la salle</th><th>Genre choisi</th><th>Justification</th></tr></thead>
            <tbody>
              {ia.map((s) => (
                <tr key={s.show_id}>
                  <td><div className="t-title"><Link href={showHref(s)}>{s.title}</Link></div><VenueTag v={venueById(s.venue_id)!} /></td>
                  <td>« {s.raw_genre ?? "aucun"} »</td>
                  <td>{s.genre ?? "Hors périmètre"}{s.genre_secondary && <div className="t-sub">+ {s.genre_secondary}</div>}</td>
                  <td className="t-sub">{s.genre_note}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="block" aria-labelledby="rules">
        <div className="block-head"><div>
          <h2 id="rules">Table de correspondance par salle</h2>
          <p className="lede">Règles appliquées automatiquement à chaque relevé (fichier <code>genres_mapping.csv</code>).</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Salle</th><th>Libellé de la salle</th><th>Genre commun</th><th>Confiance</th><th>Spectacles</th></tr></thead>
            <tbody>
              {ruleRows.map((r) => (
                <tr key={r.venue + r.raw}>
                  <td><VenueTag v={venueById(r.venue)!} /></td>
                  <td>« {r.raw} »</td>
                  <td>{r.genre ?? <span className="t-sub">–</span>}</td>
                  <td><span className={`badge ${r.conf === "hors_perimetre" ? "out" : r.conf === "a_classer" ? "todo" : ""}`}>{CONFIDENCE_LABEL[r.conf]}</span></td>
                  <td className="t-num">{r.n}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
