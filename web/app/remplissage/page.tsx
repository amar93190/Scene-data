import type { Metadata } from "next";
import Link from "next/link";
import { FillRows, PageHead } from "@/components/blocks";
import { collectedVenues, countBy, fillLabel, fmtDate, lastRun, showHref, showsInScope, venues } from "@/lib/data";

export const metadata: Metadata = { title: "Remplissage" };

const TIGHT = new Set(["dernieres_places", "complet"]);

export default function FillPage() {
  const philh = showsInScope.filter((s) => s.venue_id === "philharmonie");
  const perfs = philh.flatMap((s) => s.perfs.map((p) => ({ s, p })));
  const now = new Date(lastRun).getTime();

  const byGenre = countBy(philh, (s) => s.genre).map(([g]) => {
    const l = perfs.filter(({ s }) => s.genre === g);
    const tight = l.filter(({ p }) => TIGHT.has(p.status_norm)).length;
    return { g, n: l.length, tight, share: tight / l.length };
  }).filter((r) => r.n >= 3).sort((a, b) => b.share - a.share || b.n - a.n);

  const horizons = [
    { label: "Dans moins de 2 semaines", test: (d: number) => d < 14 },
    { label: "Dans 2 à 6 semaines", test: (d: number) => d >= 14 && d < 42 },
    { label: "Dans plus de 6 semaines", test: (d: number) => d >= 42 },
  ].map((h) => {
    const l = perfs.filter(({ p }) => h.test((new Date(p.starts_at).getTime() - now) / 86_400_000));
    const tight = l.filter(({ p }) => TIGHT.has(p.status_norm)).length;
    return { ...h, n: l.length, tight, share: l.length ? tight / l.length : 0 };
  });

  const hot = perfs.filter(({ p }) => TIGHT.has(p.status_norm)).sort((a, b) => a.p.starts_at.localeCompare(b.p.starts_at)).slice(0, 12);

  return (
    <>
      <PageHead
        title="Remplissage : ce qu’on peut voir"
        lede="Le remplissage visible en ligne reste une estimation : invitations, places bloquées et ventes au guichet n’apparaissent pas. On l’exprime toujours en fourchette, avec sa méthode, et seulement quand une source le permet."
      />

      <FillRows venues={venues.filter((v) => collectedVenues.includes(v))} />

      <section className="block" aria-labelledby="philh">
        <div className="block-head"><div>
          <h2 id="philh">Zoom sur la Philharmonie, la seule source mesurable</h2>
          <p className="lede">Part des dates affichées « dernières places » ou « complet », sur {perfs.length} dates à venir.</p>
        </div></div>
        <div className="grid2">
          <div className="panel">
            <h3>Plus la date approche, plus elle est pleine</h3>
            <p className="sub">Part des dates en « dernières places » ou « complet », selon leur éloignement.</p>
            <div className="hbars">
              {horizons.map((h) => (
                <div key={h.label} className="hbar">
                  <span className="hbar-l">{h.label}</span>
                  <span className="hbar-track"><i style={{ width: `${h.share * 100}%` }} /></span>
                  <span className="hbar-v t-num">{Math.round(h.share * 100)} % <span className="t-sub">({h.tight}/{h.n})</span></span>
                </div>
              ))}
            </div>
            <p className="caveat">Un seul relevé : l’historique permettra de suivre chaque date jusqu’au jour J.</p>
          </div>
          <div className="panel">
            <h3>Les genres qui se remplissent le mieux</h3>
            <p className="sub">Dates en « dernières places » ou « complet », par genre (genres d’au moins 3 dates).</p>
            <div className="hbars">
              {byGenre.map((r) => (
                <div key={r.g} className="hbar">
                  <span className="hbar-l">{r.g}</span>
                  <span className="hbar-track"><i style={{ width: `${r.share * 100}%` }} /></span>
                  <span className="hbar-v t-num">{r.tight}/{r.n}</span>
                </div>
              ))}
            </div>
            <p className="caveat">Petits effectifs pour la plupart des genres : à confirmer sur plusieurs semaines.</p>
          </div>
        </div>
      </section>

      <section className="block" aria-labelledby="hot">
        <div className="block-head"><div>
          <h2 id="hot">Dates presque pleines</h2>
          <p className="lede">Les prochaines dates de la Philharmonie en « dernières places » ou « complet ».</p>
        </div></div>
        <div className="tablewrap">
          <table className="shows">
            <thead><tr><th>Date</th><th>Spectacle</th><th>Genre</th><th>Remplissage estimé</th></tr></thead>
            <tbody>
              {hot.map(({ s, p }) => (
                <tr key={s.show_id + p.starts_at}>
                  <td className="t-num">{fmtDate(p.starts_at)}</td>
                  <td><div className="t-title"><Link href={showHref(s)}>{s.title}</Link></div><div className="t-sub">{s.room}</div></td>
                  <td>{s.genre}</td>
                  <td className="t-num">{fillLabel(p)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </>
  );
}
