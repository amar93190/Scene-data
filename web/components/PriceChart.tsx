"use client";

import { useMemo, useRef, useState } from "react";
import type { Show, Venue } from "@/lib/format";
import { VENUE_COLOR, fmtPrice, median } from "@/lib/format";

type Row = { genre: string; venue: string; lo: number; hi: number | null; n: number; first: boolean };

const W = 640;
const LEFT = 190;
const RIGHT = 20;
const SUB = 22;
const GAP = 12;

export default function PriceChart({ shows, venues }: { shows: Show[]; venues: Venue[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [tip, setTip] = useState<{ row: Row; left: number; top: number } | null>(null);

  const rows = useMemo(() => {
    const groups = new Map<string, Map<string, Show[]>>();
    for (const s of shows) {
      if (!s.in_scope || !s.genre || s.price_min == null) continue;
      const g = groups.get(s.genre) ?? new Map();
      g.set(s.venue_id, [...(g.get(s.venue_id) ?? []), s]);
      groups.set(s.genre, g);
    }
    const genres = [...groups.entries()].map(([genre, byVenue]) => {
      const sub = venues
        .filter((v) => byVenue.has(v.venue_id))
        .map((v, i) => {
          const list = byVenue.get(v.venue_id)!;
          const hiVals = list.map((s) => s.price_max).filter((x): x is number => x != null);
          return {
            genre, venue: v.venue_id, first: i === 0, n: list.length,
            lo: median(list.map((s) => s.price_min!))!,
            hi: hiVals.length ? median(hiVals) : null,
          };
        });
      const order = median(sub.map((r) => r.hi ?? r.lo)) ?? 0;
      return { genre, sub, order };
    });
    genres.sort((a, b) => b.order - a.order);
    return genres;
  }, [shows, venues]);

  const max = Math.max(50, ...rows.flatMap((g) => g.sub.map((r) => r.hi ?? r.lo)));
  const xMax = Math.ceil(max / 50) * 50;
  const x = (v: number) => LEFT + (v / xMax) * (W - LEFT - RIGHT);
  const ticks = Array.from({ length: xMax / 50 + 1 }, (_, i) => i * 50);

  let y = 24;
  const laid = rows.map((g) => {
    const top = y;
    const sub = g.sub.map((r) => {
      const ry = y + SUB / 2;
      y += SUB;
      return { ...r, y: ry };
    });
    y += GAP;
    return { ...g, top, sub };
  });
  const H = y + 4;

  return (
    <div ref={ref} style={{ position: "relative" }} onMouseLeave={() => setTip(null)}>
      <svg className="dumb" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="Prix médians d'entrée et de haut de grille, par genre et par salle">
        {ticks.map((t) => (
          <g key={t}>
            <line className="grid" x1={x(t)} x2={x(t)} y1={18} y2={H} />
            <text className="tick" x={x(t)} y={12} textAnchor="middle">{t} €</text>
          </g>
        ))}
        {laid.map((g) => (
          <g key={g.genre}>
            {g.sub.map((r) => (
              <g key={r.venue} className="row"
                onMouseEnter={(e) => {
                  const b = ref.current!.getBoundingClientRect();
                  const rr = (e.currentTarget as SVGGElement).getBoundingClientRect();
                  setTip({ row: r, left: rr.left - b.left + rr.width * 0.6, top: rr.top - b.top });
                }}>
                <rect className="rowbg" x={0} y={r.y - SUB / 2} width={W} height={SUB} rx={6} />
                {r.first && <text className="glabel" x={0} y={r.y + 4}>{g.genre}</text>}
                <text className="gcount" x={LEFT - 10} y={r.y + 4} textAnchor="end">{r.n}</text>
                {r.hi != null && (
                  <line className="bar" x1={x(r.lo)} x2={x(r.hi)} y1={r.y} y2={r.y} stroke={VENUE_COLOR[r.venue]} />
                )}
                <circle className="end" cx={x(r.lo)} cy={r.y} r={5.5} fill={VENUE_COLOR[r.venue]} />
                {r.hi != null && <circle className="end" cx={x(r.hi)} cy={r.y} r={5.5} fill={VENUE_COLOR[r.venue]} />}
              </g>
            ))}
          </g>
        ))}
      </svg>
      {tip && (
        <div className="tip" style={{ left: Math.min(tip.left, (ref.current?.clientWidth ?? 400) - 260), top: tip.top - 8, transform: "translateY(-100%)" }}>
          <b>{tip.row.genre}</b>
          <div className="muted">{venues.find((v) => v.venue_id === tip.row.venue)?.short} · {tip.row.n} spectacle{tip.row.n > 1 ? "s" : ""}</div>
          <div>Place la moins chère (médiane) : {fmtPrice(tip.row.lo)}</div>
          <div>Place la plus chère (médiane) : {tip.row.hi == null ? "non affichée" : fmtPrice(tip.row.hi)}</div>
        </div>
      )}
    </div>
  );
}
