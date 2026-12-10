/* Constats recalculés à chaque relevé à partir des données exportées.
   Chaque constat dit d'où il vient (salle, effectif) pour rester vérifiable. */
import type { Show } from "./format";
import { COMMON_GENRES } from "./format";
import { WINDOW_DAYS, computeConflicts } from "./conflicts";
import { collectedVenues, data, home, lastRun, showsInScope } from "./data";

export type Insight = {
  kind: "conflit" | "demande" | "calendrier" | "prix" | "offre" | "changement";
  title: string;
  detail: string;
  href: string;
  confidence: "haute" | "moyenne" | "faible";
};

const DAY = 86_400_000;
const TIGHT = new Set(["dernieres_places", "complet"]);
const live = (s: Show) => s.perfs.filter((p) => p.status_norm !== "passe" && p.status_norm !== "annule");
const dayFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" });
const pct = (x: number) => `${Math.round(x * 100)} %`;

export function computeInsights(): Insight[] {
  const out: Insight[] = [];
  const now = new Date(lastRun);
  now.setHours(0, 0, 0, 0);
  const t0 = now.getTime();

  // 1. Changements depuis le relevé précédent
  const changes = collectedVenues.flatMap((v) => data.changes[v.venue_id] ?? []);
  const nNew = changes.filter((c) => c.type === "nouveau").length;
  const nStatus = changes.filter((c) => c.type === "statut").length;
  if (nNew || nStatus) {
    out.push({
      kind: "changement",
      title: `${nNew} nouveau${nNew > 1 ? "x" : ""} spectacle${nNew > 1 ? "s" : ""} depuis le dernier relevé`,
      detail: `${nStatus} date${nStatus > 1 ? "s ont" : " a"} aussi changé de statut (dernières places, complet, annulation).`,
      href: "/",
      confidence: "haute",
    });
  }

  // 1 bis. Conflits de dates avec La Seine Musicale
  if (home) {
    const dates = computeConflicts(12);
    const hit = dates.filter((d) => d.rivals.length);
    const same = dates.filter((d) => d.rivals.some((r) => r.days === 0));
    if (dates.length) {
      const first = same[0] ?? hit[0];
      out.push({
        kind: "conflit",
        title: `${hit.length} de nos ${dates.length} dates ont un concurrent du même genre à ${WINDOW_DAYS} jours ou moins`,
        detail: first
          ? `Dont ${same.length} le même jour. Prochaine : « ${first.show.title} » face à « ${first.rivals[0].show.title} ».`
          : "Aucune date en concurrence directe sur 12 semaines.",
        href: "/conflits",
        confidence: "haute",
      });
    }
  }

  // 2. Genre qui se remplit le mieux à la Philharmonie (seule source mesurable)
  const ph = showsInScope.filter((s) => s.venue_id === "philharmonie");
  const byGenre = new Map<string, { n: number; tight: number }>();
  for (const s of ph) for (const p of live(s)) {
    if (!s.genre) continue;
    const g = byGenre.get(s.genre) ?? { n: 0, tight: 0 };
    g.n++;
    if (TIGHT.has(p.status_norm)) g.tight++;
    byGenre.set(s.genre, g);
  }
  const all = [...byGenre.values()].reduce((a, b) => ({ n: a.n + b.n, tight: a.tight + b.tight }), { n: 0, tight: 0 });
  const best = [...byGenre.entries()].filter(([, v]) => v.n >= 4)
    .sort((a, b) => b[1].tight / b[1].n - a[1].tight / a[1].n)[0];
  if (best && all.n) {
    const [g, v] = best;
    out.push({
      kind: "demande",
      title: `${g} : ${v.tight} dates sur ${v.n} presque pleines à la Philharmonie`,
      detail: `Soit ${pct(v.tight / v.n)}, contre ${pct(all.tight / all.n)} toutes dates confondues. Signal de demande à confirmer sur plusieurs relevés.`,
      href: "/remplissage",
      confidence: v.n >= 8 ? "moyenne" : "faible",
    });
  }

  // 3. Semaine la plus creuse et la plus chargée sur 12 semaines
  const weeks = Array.from({ length: 12 }, (_, i) => ({ start: t0 + i * 7 * DAY, n: 0 }));
  for (const s of showsInScope) for (const p of live(s)) {
    const i = Math.floor((new Date(p.starts_at).getTime() - t0) / (7 * DAY));
    if (i >= 0 && i < 12) weeks[i].n++;
  }
  const sorted = [...weeks].sort((a, b) => a.n - b.n);
  const low = sorted[0], high = sorted.at(-1)!;
  if (high.n > 0) {
    out.push({
      kind: "calendrier",
      title: `Semaine du ${dayFmt.format(low.start)} : ${low.n} représentations seulement`,
      detail: `Contre ${high.n} la semaine du ${dayFmt.format(high.start)}. Une fenêtre où la concurrence est faible.`,
      href: "/",
      confidence: "moyenne",
    });
  }

  // 4. Prix d'entrée le plus bas en musique classique
  const cls = showsInScope.filter((s) => s.genre === "Musique classique" && s.price_min != null);
  const cheapest = collectedVenues
    .map((v) => ({ v, l: cls.filter((s) => s.venue_id === v.venue_id).map((s) => s.price_min!).sort((a, b) => a - b) }))
    .filter((x) => x.l.length >= 5)
    .map((x) => ({ v: x.v, med: x.l[Math.floor(x.l.length / 2)] }))
    .sort((a, b) => a.med - b.med);
  if (cheapest.length >= 2) {
    out.push({
      kind: "prix",
      title: `Classique : place la moins chère à ${cheapest[0].med} € au ${cheapest[0].v.short === "Champs-Élysées" ? "Théâtre des Champs-Élysées" : cheapest[0].v.short}`,
      detail: `En médiane, contre ${cheapest[1].med} € à la ${cheapest[1].v.short}. Un billet d’entrée élevé à l’Auditorium serait immédiatement comparé.`,
      href: "/prix",
      confidence: "haute",
    });
  }

  // 5. Genres absents chez les concurrents
  const present = new Set(showsInScope.map((s) => s.genre));
  const absent = COMMON_GENRES.filter((g) => !present.has(g));
  if (absent.length) {
    out.push({
      kind: "offre",
      title: `${absent.length} genre${absent.length > 1 ? "s" : ""} absent${absent.length > 1 ? "s" : ""} chez les 4 concurrents`,
      detail: `${absent.join(", ")}. L’absence d’offre ne prouve pas la demande : à croiser avec les ventes de La Seine Musicale.`,
      href: "/genres",
      confidence: "faible",
    });
  }

  return out;
}
