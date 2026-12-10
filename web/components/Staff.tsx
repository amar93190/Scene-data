"use client";

import { useRouter } from "next/navigation";
import { useMemo, useRef, useState } from "react";
import type { Show, Venue } from "@/lib/format";
import { STATUS_LABEL, VENUE_COLOR, fmtDate, fmtTime, priceRange, showHref } from "@/lib/format";

type Props = { shows: Show[]; venues: Venue[]; start: string; weeks: number };

const W = 1100;
const LEFT = 168;
const RIGHT = 12;
const TOP = 34;
const ROW = 58;
const DAY = 86_400_000;

type Note = { key: string; x: number; y: number; show: Show; at: string; status: string; venueId: string };

export default function Staff({ shows, venues, start, weeks }: Props) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const router = useRouter();
  const [hover, setHover] = useState<{ note: Note; left: number; top: number } | null>(null);

  const t0 = useMemo(() => {
    const d = new Date(start);
    d.setHours(0, 0, 0, 0);
    return d.getTime();
  }, [start]);
  const t1 = t0 + weeks * 7 * DAY;
  const x = (t: number) => LEFT + ((t - t0) / (t1 - t0)) * (W - LEFT - RIGHT);

  const rows = venues;
  const H = TOP + rows.length * ROW + 6;

  const { notes, counts } = useMemo(() => {
    const out: Note[] = [];
    const counts: Record<string, number> = {};
    const perDay: Record<string, number> = {};
    rows.forEach((v, i) => {
      const yBase = TOP + i * ROW + ROW / 2;
      for (const s of shows) {
        if (s.venue_id !== v.venue_id || !s.in_scope) continue;
        for (const p of s.perfs) {
          const t = new Date(p.starts_at).getTime();
          if (t < t0 || t >= t1) continue;
          counts[v.venue_id] = (counts[v.venue_id] ?? 0) + 1;
          const dayKey = `${v.venue_id}${p.starts_at.slice(0, 10)}`;
          const k = perDay[dayKey] ?? 0;
          perDay[dayKey] = k + 1;
          // plusieurs représentations le même jour : on les empile autour de la ligne
          const dy = k === 0 ? 0 : (k % 2 ? -1 : 1) * Math.ceil(k / 2) * 9;
          out.push({ key: `${s.show_id}${p.starts_at}`, x: x(t), y: yBase + dy, show: s, at: p.starts_at, status: p.status_norm, venueId: v.venue_id });
        }
      }
    });
    return { notes: out, counts };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shows, rows, t0, t1]);

  const months = useMemo(() => {
    const out: { x: number; label: string }[] = [];
    const d = new Date(t0);
    d.setDate(1);
    d.setMonth(d.getMonth() + 1);
    while (d.getTime() < t1) {
      out.push({ x: x(d.getTime()), label: d.toLocaleDateString("fr-FR", { month: "long" }) });
      d.setMonth(d.getMonth() + 1);
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t0, t1]);

  const weekLines = Array.from({ length: weeks + 1 }, (_, i) => x(t0 + i * 7 * DAY));

  function show(n: Note, e: React.MouseEvent | React.FocusEvent) {
    const wrap = wrapRef.current!.getBoundingClientRect();
    const r = (e.currentTarget as SVGElement).getBoundingClientRect();
    setHover({ note: n, left: r.left - wrap.left + r.width / 2, top: r.top - wrap.top });
  }

  return (
    <div className="staff-card" ref={wrapRef} onMouseLeave={() => setHover(null)}>
      <div className="staff-scroll">
      <svg className="staff-svg" viewBox={`0 0 ${W} ${H}`} role="img"
        aria-label={`Représentations des salles concurrentes sur ${weeks} semaines`}>
        {weekLines.map((wx, i) => (
          <line key={i} className="week" x1={wx} x2={wx} y1={TOP - 6} y2={H - 4} />
        ))}
        {months.map((m) => (
          <text key={m.label} className="month" x={m.x + 4} y={14}>{m.label}</text>
        ))}
        <line className="today" x1={LEFT} x2={LEFT} y1={TOP - 14} y2={H - 4} />
        <text className="todaylbl" x={LEFT + 4} y={TOP - 4}>aujourd’hui</text>

        {rows.map((v, i) => {
          const y = TOP + i * ROW + ROW / 2;
          const collected = v.n_runs > 0;
          return (
            <g key={v.venue_id}>
              <line className={`line${collected ? "" : " missing"}`} x1={LEFT} x2={W - RIGHT} y1={y} y2={y} />
              <circle cx={10} cy={y - 4} r={5} fill={VENUE_COLOR[v.venue_id]} />
              <text className="vname" x={22} y={y}>{v.short}</text>
              <text className="vcount" x={22} y={y + 16}>
                {collected ? `${counts[v.venue_id] ?? 0} représentations` : "pas encore collectée"}
              </text>
              {!collected && (
                <text className="missing-lbl" x={LEFT + 14} y={y - 8}>
                  Agenda chargé en JavaScript : collecte prévue avec un navigateur automatisé
                </text>
              )}
            </g>
          );
        })}

        {notes.map((n) => (
          <g key={n.key}>
            <circle
              className={`note${n.status === "annule" ? " cancel" : ""}${hover?.note.key === n.key ? " active" : ""}`}
              cx={n.x} cy={n.y} r={5.5}
              fill={VENUE_COLOR[n.venueId]}
              style={n.status === "annule" ? { stroke: VENUE_COLOR[n.venueId] } : undefined}
            />
            <circle className="hit" cx={n.x} cy={n.y} r={9} tabIndex={0}
              aria-label={`${n.show.title}, ${fmtDate(n.at)}`}
              onMouseEnter={(e) => show(n, e)} onFocus={(e) => show(n, e)} onBlur={() => setHover(null)}
              onClick={() => router.push(showHref(n.show))}
              onKeyDown={(e) => { if (e.key === "Enter") router.push(showHref(n.show)); }} />
          </g>
        ))}
      </svg>
      </div>

      {hover && (
        <div className="tip" style={{
          left: Math.min(Math.max(hover.left - 140, 8), (wrapRef.current?.clientWidth ?? 600) - 290),
          top: hover.top - 12, transform: "translateY(-100%)",
        }}>
          <b>{hover.note.show.title}</b>
          <div>{fmtDate(hover.note.at)}{fmtTime(hover.note.at) && ` à ${fmtTime(hover.note.at)}`}</div>
          <div className="muted">
            {hover.note.show.genre ?? `« ${hover.note.show.raw_genre ?? "sans genre"} » (à classer)`}
          </div>
          <div>{priceRange(hover.note.show)} · {STATUS_LABEL[hover.note.status]}</div>
        </div>
      )}

      <div className="staff-foot">
        <span className="k"><span className="dot" style={{ background: "var(--ink-2)" }} /> une représentation</span>
        <span className="k" style={{ color: "var(--ink-2)" }}><span className="dot ring" /> annulée</span>
        <span>Notes empilées : plusieurs représentations le même jour. Sport exclu.</span>
      </div>
    </div>
  );
}
