import type { Metadata } from "next";
import ManualCount, { type Task } from "@/components/ManualCount";
import { PageHead } from "@/components/blocks";
import { computeConflicts } from "@/lib/conflicts";
import { VENUE_COLOR, fmtDate, fmtTime, jaugeLabel, lastRun, showHref, showsInScope, venueById } from "@/lib/data";

export const metadata: Metadata = { title: "Relevé manuel" };

const DAY = 86_400_000;
const MAX_TASKS = 10;
/** Salles dont le plan de salle est sur Ticketmaster (protégé contre les robots). */
const MANUAL_VENUES = ["accor", "dome"];

export default function ManualPage() {
  const t0 = new Date(lastRun).getTime();
  const tEnd = t0 + 28 * DAY;

  // Priorité 1 : dates en concurrence directe avec une date de La Seine Musicale
  const rivalOf = new Map<string, string>();
  for (const d of computeConflicts(4)) {
    for (const r of d.rivals) {
      const k = `${r.show.show_id}@${r.perf.starts_at}`;
      if (MANUAL_VENUES.includes(r.show.venue_id) && !rivalOf.has(k)) rivalOf.set(k, d.show.title);
    }
  }

  const candidates = showsInScope
    .filter((s) => MANUAL_VENUES.includes(s.venue_id))
    .flatMap((s) => s.perfs
      .filter((p) => p.status_norm !== "annule" && p.status_norm !== "passe")
      .filter((p) => { const t = new Date(p.starts_at).getTime(); return t >= t0 && t < tEnd; })
      .map((p) => ({ s, p, key: `${s.show_id}@${p.starts_at}` })))
    .sort((a, b) => Number(rivalOf.has(b.key)) - Number(rivalOf.has(a.key)) || a.p.starts_at.localeCompare(b.p.starts_at));

  const tasks: Task[] = candidates.slice(0, MAX_TASKS).map(({ s, p, key }) => {
    const v = venueById(s.venue_id)!;
    const last = p.manual?.at(-1);
    return {
      key, showId: s.show_id, startsAt: p.starts_at, title: s.title,
      venue: v.short, venueColor: VENUE_COLOR[v.venue_id],
      dateLabel: `${fmtDate(p.starts_at)}${fmtTime(p.starts_at) ? ` à ${fmtTime(p.starts_at)}` : ""}`,
      href: showHref(s), ticketUrl: s.ticketing_url ?? s.url,
      reason: rivalOf.has(key) ? `En concurrence avec « ${rivalOf.get(key)} »` : "Prochaine date",
      jauge: jaugeLabel(s.jauge),
      lastCount: last ? { at: last.at, fill: last.fill } : null,
    };
  });

  return (
    <>
      <PageHead
        title="Relevé manuel du plan de salle"
        lede="Pour l’Accor Arena et le Dôme, le plan de salle est sur Ticketmaster, protégé contre les robots : on ne le collecte pas automatiquement. Une fois par semaine, ouvrez le plan de salle de ces dates et notez les places libres et les places visibles. Deux minutes par date."
      />
      <div className="panel mc-how">
        <h3>Comment relever</h3>
        <ol className="plain">
          <li>Cliquez « Ouvrir le plan de salle » et choisissez la date indiquée.</li>
          <li>Comptez les places visibles sur le plan (libres et prises), puis les places libres. Si le site affiche un total par zone, additionnez les zones.</li>
          <li>Ne comptez que ce que le plan affiche : la fosse debout n’apparaît souvent pas, signalez-le en remarque.</li>
        </ol>
        <p className="caveat">Remplissage = 1 − places libres / places visibles. Une place indisponible n’est pas forcément vendue (invitations, places bloquées par la production) : on retient une fourchette de 10 points sous ce chiffre.</p>
      </div>

      <section className="block first" aria-labelledby="todo">
        <div className="block-head"><div>
          <h2 id="todo">À relever cette semaine</h2>
          <p className="lede">Les {MAX_TASKS} dates prioritaires des 4 prochaines semaines : d’abord celles en concurrence avec une date de La Seine Musicale, puis les plus proches.</p>
        </div></div>
        {process.env.VERCEL && (
          <p className="panel mc-how">
            Version en ligne en lecture seule : la liste et le calcul fonctionnent, mais l’enregistrement se fait sur
            l’ordinateur qui lance les relevés. Notez vos deux nombres et transmettez-les à la personne chargée du relevé.
          </p>
        )}
        <ManualCount tasks={tasks} />
      </section>
    </>
  );
}
