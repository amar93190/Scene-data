import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ShowTable from "@/components/ShowTable";
import Staff from "@/components/Staff";
import { Changes, StatusBar, venueStats } from "@/components/blocks";
import { FILL_METHOD, VENUE_COLOR, collectedVenues, data, fmtInt, fmtPrice, lastRun, shows, venueById } from "@/lib/data";

export function generateStaticParams() {
  return collectedVenues.map((v) => ({ venue: v.venue_id }));
}

export async function generateMetadata({ params }: PageProps<"/salles/[venue]">): Promise<Metadata> {
  const { venue } = await params;
  return { title: venueById(venue)?.short ?? "Salle" };
}

export default async function VenuePage({ params }: PageProps<"/salles/[venue]">) {
  const { venue } = await params;
  const v = venueById(venue);
  if (!v) notFound();
  const st = venueStats(v.venue_id);
  const maxG = Math.max(1, ...st.shows.length ? [st.topGenres[0]?.[1] ?? 1] : [1]);
  const allGenres = [...new Map(st.shows.filter((s) => s.genre).map((s) => [s.genre!, 0])).keys()]
    .map((g) => [g, st.shows.filter((s) => s.genre === g).length] as const).sort((a, b) => b[1] - a[1]);

  return (
    <>
      <section className="page-head venue-head" style={{ "--vc": VENUE_COLOR[v.venue_id] } as React.CSSProperties}>
        <h1><span className="dot big" style={{ background: VENUE_COLOR[v.venue_id] }} />{v.name}</h1>
        <p><a href={v.site_url} target="_blank" rel="noopener">{v.site_url.replace("https://", "")}</a> · billetterie : {v.ticketing}</p>
        <div className="show-facts">
          <div><span>Spectacles à venir</span><strong>{st.nShows}</strong></div>
          <div><span>Représentations</span><strong>{st.nPerfs}</strong></div>
          <div><span>Place la moins chère (médiane)</span><strong>{st.entry == null ? "–" : fmtPrice(st.entry)}</strong></div>
          <div><span>Place la plus chère (médiane)</span><strong>{st.high == null ? "Non publiée" : fmtPrice(st.high)}</strong></div>
          <div><span>Jauge de la grande salle</span><strong>{(() => {
            const js = data.jauges.filter((j) => j.venue_id === v.venue_id && j.salle === data.jauges.find((x) => x.venue_id === v.venue_id)?.salle);
            if (!js.length) return "–";
            const lo = Math.min(...js.map((j) => +j.places_min)), hi = Math.max(...js.map((j) => +j.places_max));
            return lo === hi ? fmtInt(lo) : `${fmtInt(lo)} – ${fmtInt(hi)}`;
          })()}</strong></div>
        </div>
      </section>

      <Staff shows={st.shows} venues={[v]} start={lastRun} weeks={12} />

      <section className="block">
        <div className="grid2">
          <div className="panel">
            <h3>Genres programmés</h3>
            <p className="sub">Spectacles à venir par genre commun.</p>
            <div className="hbars">
              {allGenres.map(([g, n]) => (
                <div key={g} className="hbar">
                  <span className="hbar-l">{g}</span>
                  <span className="hbar-track"><i style={{ width: `${(n / Math.max(maxG, allGenres[0]?.[1] ?? 1)) * 100}%`, background: VENUE_COLOR[v.venue_id] }} /></span>
                  <span className="hbar-v t-num">{n}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="panel">
            <h3>Remplissage</h3>
            <p className="sub"><strong>{FILL_METHOD[v.venue_id]?.title}.</strong> {FILL_METHOD[v.venue_id]?.text}</p>
            <StatusBar shows={st.shows} />
            <p className="caveat">{v.terms_note}</p>
          </div>
        </div>
      </section>

      <section className="block" aria-labelledby="chg">
        <div className="block-head"><div><h2 id="chg">Depuis le dernier relevé</h2></div></div>
        <Changes venueId={v.venue_id} />
      </section>

      <section className="block" aria-labelledby="list">
        <div className="block-head"><div><h2 id="list">Programmation</h2></div></div>
        <ShowTable shows={shows.filter((s) => s.venue_id === v.venue_id)} venues={collectedVenues} fixedVenue={v.venue_id} />
      </section>
    </>
  );
}
