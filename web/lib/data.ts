import raw from "@/data/dashboard.json";
import type { Dashboard, Venue } from "./format";
import { HOME_ID, VENUE_ORDER } from "./format";

export * from "./format";

/** Données du dernier export (serveur uniquement : ne pas importer dans un composant client). */
export const data = raw as unknown as Dashboard;

export const venues: Venue[] = VENUE_ORDER.map((id) => data.venues.find((v) => v.venue_id === id)!).filter(Boolean);
export const collectedVenues = venues.filter((v) => v.n_runs > 0);
export const venueById = (id: string) => data.venues.find((v) => v.venue_id === id);
/** Tous les spectacles, salle de référence comprise (fiches, recherche). */
export const allShows = data.shows;
/** Spectacles des concurrents uniquement : base de toutes les comparaisons. */
export const shows = allShows.filter((s) => s.venue_id !== HOME_ID);
export const home = data.venues.find((v) => v.venue_id === HOME_ID && v.n_runs > 0);
export const homeShows = allShows.filter((s) => s.venue_id === HOME_ID && s.in_scope);
export const showsInScope = shows.filter((s) => s.in_scope);

export const lastRun = collectedVenues.map((v) => v.last_run!).sort().at(-1)!;

/** Retrouve un spectacle à partir des segments de son URL. */
export const findShow = (venue: string, id: string) =>
  allShows.find((s) => s.venue_id === venue && s.show_id === `${venue}:${decodeURIComponent(id)}`);

