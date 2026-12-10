/* Conflits de dates : une représentation de La Seine Musicale face aux représentations
   concurrentes du même genre (genre principal ou secondaire) à moins de WINDOW jours. */
import type { Perf, Show } from "./format";
import { homeShows, lastRun, showsInScope } from "./data";

export const WINDOW_DAYS = 3;
const DAY = 86_400_000;

export type Rival = { show: Show; perf: Perf; days: number; genre: string };
export type HomeDate = { show: Show; perf: Perf; rivals: Rival[] };

const live = (p: Perf) => p.status_norm !== "passe" && p.status_norm !== "annule";
const genresOf = (s: Show) => [s.genre, s.genre_secondary].filter(Boolean) as string[];
const dayOf = (iso: string) => {
  const d = new Date(iso);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
};

export function computeConflicts(weeks = 12): HomeDate[] {
  const t0 = dayOf(lastRun);
  const t1 = t0 + weeks * 7 * DAY;
  const rivals = showsInScope.flatMap((s) => s.perfs.filter(live).map((p) => ({ s, p, d: dayOf(p.starts_at), g: genresOf(s) })));
  return homeShows
    .flatMap((show) => show.perfs.filter(live).map((perf) => ({ show, perf })))
    .filter(({ perf }) => dayOf(perf.starts_at) >= t0 && dayOf(perf.starts_at) < t1)
    .sort((a, b) => a.perf.starts_at.localeCompare(b.perf.starts_at))
    .map(({ show, perf }) => {
      const d = dayOf(perf.starts_at);
      const mine = genresOf(show);
      const found = rivals
        .filter((r) => Math.abs(r.d - d) <= WINDOW_DAYS * DAY && r.g.some((g) => mine.includes(g)))
        .map((r) => ({ show: r.s, perf: r.p, days: Math.round((r.d - d) / DAY), genre: r.g.find((g) => mine.includes(g))! }))
        .sort((a, b) => Math.abs(a.days) - Math.abs(b.days) || a.perf.starts_at.localeCompare(b.perf.starts_at));
      return { show, perf, rivals: found };
    });
}

export const daysLabel = (n: number) =>
  n === 0 ? "le même jour" : `${Math.abs(n)} jour${Math.abs(n) > 1 ? "s" : ""} ${n < 0 ? "avant" : "après"}`;
