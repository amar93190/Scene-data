"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

/* Icônes au trait, 20 px, dessinées pour l'app (pas de bibliothèque). */
const I = {
  overview: <><path d="M3 6h14M3 10h14M3 14h14" /><circle cx="7" cy="6" r="1.6" fill="currentColor" stroke="none" /><circle cx="12" cy="10" r="1.6" fill="currentColor" stroke="none" /><circle cx="9" cy="14" r="1.6" fill="currentColor" stroke="none" /></>,
  shows: <><rect x="3" y="4" width="14" height="12" rx="2" /><path d="M3 8h14M7 4v4" /></>,
  prices: <><path d="M15 5.5A5.5 5.5 0 1 0 15 14.5" /><path d="M3.5 8.5h8M3.5 11.5h8" /></>,
  fill: <><rect x="3" y="4" width="14" height="12" rx="2" /><path d="M3 11h14" /><path d="M3 11h14v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="currentColor" stroke="none" opacity=".35" /></>,
  genres: <><rect x="3" y="3" width="6" height="6" rx="1.5" /><rect x="11" y="3" width="6" height="6" rx="1.5" /><rect x="3" y="11" width="6" height="6" rx="1.5" /><rect x="11" y="11" width="6" height="6" rx="1.5" /></>,
  venues: <><path d="M3 17V8l7-4 7 4v9" /><path d="M8 17v-5h4v5" /></>,
  conflicts: <><rect x="3" y="4" width="14" height="13" rx="2" /><path d="M3 8h14M7 2.5v3M13 2.5v3" /><path d="M8 11.5l4 3M12 11.5l-4 3" /></>,
  manual: <><path d="M4 16l1-4 8-8 3 3-8 8z" /><path d="M11 6l3 3" /></>,
  method: <><circle cx="10" cy="10" r="7" /><path d="M10 9v5M10 6.5v.01" /></>,
};

const LINKS = [
  { href: "/", label: "Vue d’ensemble", icon: I.overview },
  { href: "/conflits", label: "Conflits de dates", icon: I.conflicts },
  { href: "/spectacles", label: "Spectacles", icon: I.shows },
  { href: "/prix", label: "Prix", icon: I.prices },
  { href: "/remplissage", label: "Remplissage", icon: I.fill },
  { href: "/genres", label: "Genres", icon: I.genres },
  { href: "/salles", label: "Salles", icon: I.venues },
  { href: "/releve", label: "Relevé manuel", icon: I.manual },
] as const;

function Item({ href, label, icon, active }: { href: string; label: string; icon: React.ReactNode; active: boolean }) {
  return (
    <li>
      <Link href={href} aria-current={active ? "page" : undefined} aria-label={label} title={label}>
        <svg viewBox="0 0 20 20" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden>{icon}</svg>
        <span>{label}</span>
      </Link>
    </li>
  );
}

export default function Nav({ runDate, runDays }: { runDate: string; runDays: number }) {
  const path = usePathname();
  const active = (href: string) => (href === "/" ? path === "/" : path.startsWith(href));
  return (
    <aside className="sidebar">
      <Link href="/" className="logo" aria-label="Accueil de la veille concurrentielle">
        <svg viewBox="0 0 36 36" width="36" height="36" aria-hidden>
          <rect width="36" height="36" rx="10" fill="var(--ink)" />
          <path d="M8 12h20M8 18h20M8 24h20" stroke="#fff" strokeOpacity=".35" strokeWidth="1.4" />
          <circle cx="13" cy="12" r="2.6" fill="var(--venue-dome)" />
          <circle cx="19" cy="24" r="2.6" fill="var(--venue-tce)" />
          <circle cx="24" cy="18" r="2.6" fill="var(--venue-accor)" />
        </svg>
        <span><strong>La Seine Musicale</strong><small>Veille concurrentielle</small></span>
      </Link>

      <nav aria-label="Navigation principale">
        <ul className="side-nav">
          {LINKS.map((l) => <Item key={l.href} {...l} active={active(l.href)} />)}
        </ul>
      </nav>

      <div className="side-foot">
        <ul className="side-nav">
          <Item href="/methode" label="Méthode" icon={I.method} active={active("/methode")} />
        </ul>
        <div className="run-card">
          <span className="run-dot" aria-hidden />
          <div>
            <strong>Relevé du {runDate}</strong>
            <small>{runDays} jour{runDays > 1 ? "s" : ""} d’historique · tous les jours à 6h30</small>
          </div>
        </div>
      </div>
    </aside>
  );
}
