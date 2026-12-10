
export type Perf = {
  starts_at: string;
  status_norm: "en_vente" | "dernieres_places" | "complet" | "annule" | "passe";
  status_raw: string | null;
  fill_low: number | null;
  fill_high: number | null;
  fill_method: string;
  price_min?: number | null;
  price_max?: number | null;
  prices?: { category: string; price: number | null; sold_out: boolean }[];
  manual?: ManualCount[];
};

/** Relevé manuel du plan de salle (méthode « plan de salle »). */
export type ManualCount = {
  at: string; libres: number; visibles: number; by: string | null; note: string | null;
  fill: number; fill_low: number; fill_high: number;
};

/** Jauge estimée : référentiel public par salle × configuration déduite du genre. */
export type Jauge = {
  salle: string; config: "assis" | "fosse" | "assis_ou_fosse" | "unique";
  config_note: string; min: number; max: number; sources: string[]; note: string;
};

export type Show = {
  show_id: string;
  venue_id: string;
  title: string;
  subtitle: string | null;
  room: string | null;
  url: string;
  ticketing_url: string | null;
  raw_genre: string | null;
  genre: string | null;
  genre_secondary: string | null;
  genre_confidence: string;
  genre_source: string;
  genre_note: string | null;
  in_scope: boolean;
  first_seen: string;
  price_min: number | null;
  price_max: number | null;
  price_median: number | null;
  n_price_cat: number | null;
  prices: { category: string; price: number | null; sold_out: boolean }[];
  perfs: Perf[];
  next_at: string;
  jauge: Jauge | null;
};

export type Venue = {
  venue_id: string;
  name: string;
  short: string;
  site_url: string;
  ticketing: string;
  fill_visibility: string;
  terms_note: string;
  last_run: string | null;
  n_runs: number;
};

export type Change = { type: "nouveau" | "prix" | "statut" | "retire"; show_id: string; title: string; detail: string; at?: string; delta?: number; after?: string };

export type JaugeRef = { venue_id: string; salle: string; configuration: string; places_min: string; places_max: string; source: string; note: string };

export type Dashboard = {
  jauges: JaugeRef[];
  generated_at: string;
  collection_days: string[];
  venues: Venue[];
  shows: Show[];
  changes: Record<string, Change[]>;
};



/** Ordre et couleur fixes par salle (palette catégorielle validée, slots 1-3 puis 7). */
export const VENUE_ORDER = ["dome", "tce", "accor", "philharmonie"] as const;
/** La salle de référence (le client) : affichée à part, en encre, jamais mêlée aux concurrents. */
export const HOME_ID = "lsm";
export const VENUE_COLOR: Record<string, string> = {
  lsm: "var(--ink)",
  dome: "var(--venue-dome)",
  tce: "var(--venue-tce)",
  accor: "var(--venue-accor)",
  philharmonie: "var(--venue-philharmonie)",
};

export const STATUS_LABEL: Record<string, string> = {
  en_vente: "En vente",
  dernieres_places: "Dernières places",
  complet: "Complet",
  annule: "Annulé",
  passe: "Passé",
};

export const CONFIDENCE_LABEL: Record<string, string> = {
  identique: "Libellé identique",
  equivalent: "Équivalent clair",
  choix_equipe: "Choix de l'équipe",
  ia: "Genre choisi par l'IA",
  ia_verifie: "IA, vérifié par l'équipe",
  a_classer: "À classer",
  hors_perimetre: "Hors périmètre",
};

const dateFmt = new Intl.DateTimeFormat("fr-FR", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
const timeFmt = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const longFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });

export const fmtDate = (iso: string) => dateFmt.format(new Date(iso));
export const fmtTime = (iso: string) => {
  const d = new Date(iso);
  return d.getHours() === 0 && d.getMinutes() === 0 ? "" : timeFmt.format(d);
};
export const fmtLong = (iso: string) => longFmt.format(new Date(iso));
export const fmtPrice = (v: number | null | undefined) =>
  v == null ? "–" : `${Number.isInteger(v) ? v : v.toFixed(2).replace(".", ",")} €`;

export function priceRange(s: Pick<Show, "price_min" | "price_max">) {
  if (s.price_min == null) return "Non affiché";
  if (s.price_max == null || s.price_max === s.price_min) return `dès ${fmtPrice(s.price_min)}`;
  return `${fmtPrice(s.price_min)} – ${fmtPrice(s.price_max)}`;
}

export function median(values: number[]) {
  if (!values.length) return null;
  const v = [...values].sort((a, b) => a - b);
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2;
}


export const showHref = (s: Pick<Show, "venue_id" | "show_id">) =>
  `/spectacles/${s.venue_id}/${encodeURIComponent(s.show_id.slice(s.venue_id.length + 1))}`;

export const STATUS_STYLE = [
  { key: "en_vente", label: "En vente", color: "var(--seq-300)", icon: "" },
  { key: "dernieres_places", label: "Dernières places", color: "var(--warning)", icon: "!" },
  { key: "complet", label: "Complet", color: "var(--critical)", icon: "■" },
  { key: "annule", label: "Annulé", color: "var(--ink-3)", icon: "×" },
] as const;

export const FILL_METHOD: Record<string, { title: string; text: string }> = {
  dome: {
    title: "Plan de salle : relevé manuel",
    text: "Le plan de salle est sur Ticketmaster, protégé contre les robots. Les dates prioritaires sont relevées à la main chaque semaine (page Relevé manuel) ; les autres restent non visibles.",
  },
  tce: {
    title: "Statut par jour de la billetterie",
    text: "La page publique de chaque spectacle sur la billetterie indique pour chaque jour : disponible, disponibilité limitée ou complet. Les spectacles vendus ailleurs restent non visibles.",
  },
  accor: {
    title: "Code de statut de l’événement",
    text: "Le site encode un statut par événement. Le plan de salle, sur Ticketmaster, est relevé à la main pour les dates prioritaires (page Relevé manuel).",
  },
  philharmonie: {
    title: "Statut + catégories de prix épuisées",
    text: "Pour chaque date, la salle affiche « Complet » ou « Dernières places » et grise les tarifs épuisés. C’est la source la plus précise des quatre.",
  },
};

export const FILL_METHOD_LABEL: Record<string, string> = {
  statut_affiche: "Statut affiché par la salle",
  categories_epuisees: "Catégories de prix épuisées",
  plan_de_salle: "Plan de salle (relevé manuel)",
  non_visible: "Non visible",
  non_applicable: "Sans objet",
};

export function fillLabel(p: Pick<Perf, "fill_low" | "fill_high" | "fill_method">) {
  if (p.fill_low == null || p.fill_high == null) return p.fill_method === "non_applicable" ? "–" : "Non visible";
  return `${Math.round(p.fill_low * 100)}–${Math.round(p.fill_high * 100)} %`;
}

export function countBy<T>(items: T[], key: (x: T) => string | null | undefined) {
  const m = new Map<string, number>();
  for (const it of items) {
    const k = key(it);
    if (k) m.set(k, (m.get(k) ?? 0) + 1);
  }
  return [...m.entries()].sort((a, b) => b[1] - a[1]);
}


/** Les 23 genres de La Seine Musicale (identiques à collector/scene/genres.py). */
export const COMMON_GENRES = [
  "Ciné-concert", "Comédie musicale", "Conférence", "Danse, Ballet", "Electro, Techno",
  "Famille, Jeune public", "Festival", "Gaming", "Hard Rock, Metal", "Humour",
  "Jazz, Musiques du monde", "K-pop", "Magie, Illusion", "Musique classique",
  "Musique de films", "Opéra et oratorio", "Pop, Rock", "Rap, Hip-Hop, RnB", "Reggae",
  "Soul, Funk", "Spectacle, Evènement", "Variété française", "Variété internationale",
];

export const CONFIG_LABEL: Record<string, string> = {
  assis: "tout assis", fosse: "avec fosse debout", assis_ou_fosse: "assis ou avec fosse", unique: "configuration unique",
};

const nf = new Intl.NumberFormat("fr-FR");
export const fmtInt = (n: number) => nf.format(Math.round(n));

/** « 4 000 » ou « 18 476 – 20 300 » */
export function jaugeLabel(j: Jauge | null) {
  if (!j) return "Non référencée";
  return j.min === j.max ? `${fmtInt(j.min)} places` : `${fmtInt(j.min)} – ${fmtInt(j.max)} places`;
}

/** Spectateurs estimés = remplissage × jauge, bornes combinées (toujours une fourchette). */
export function audienceLabel(p: Pick<Perf, "fill_low" | "fill_high">, j: Jauge | null) {
  if (!j || p.fill_low == null || p.fill_high == null) return null;
  const lo = Math.round((p.fill_low * j.min) / 50) * 50;
  const hi = Math.round((p.fill_high * j.max) / 50) * 50;
  return lo === hi ? `≈ ${fmtInt(lo)}` : `${fmtInt(lo)} – ${fmtInt(hi)}`;
}
