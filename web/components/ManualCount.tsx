"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

export type Task = {
  key: string;
  showId: string;
  startsAt: string;
  title: string;
  venue: string;
  venueColor: string;
  dateLabel: string;
  href: string;
  ticketUrl: string;
  reason: string;
  jauge: string;
  lastCount: { at: string; fill: number } | null;
};

type Saved = { saisi_le: string; show_id: string; starts_at: string; places_libres: string; places_visibles: string; saisi_par: string };

const pct = (x: number) => `${Math.round(x * 100)} %`;

export default function ManualCount({ tasks }: { tasks: Task[] }) {
  const [saved, setSaved] = useState<Saved[]>([]);
  const [who, setWho] = useState("");

  useEffect(() => {
    setWho(localStorage.getItem("releve-saisi-par") ?? "");
    fetch("/api/releves").then((r) => r.json()).then(setSaved).catch(() => {});
  }, []);

  const doneKeys = new Set(saved.map((s) => `${s.show_id}@${s.starts_at}`));
  const nDone = tasks.filter((t) => doneKeys.has(t.key)).length;

  return (
    <>
      <div className="mc-top">
        <div className="mc-progress">
          <strong>{nDone} / {tasks.length}</strong> dates relevées
          <span className="share-track wide"><i style={{ width: `${tasks.length ? (nDone / tasks.length) * 100 : 0}%`, background: "var(--good)" }} /></span>
        </div>
        <label className="mc-who">
          Relevé par
          <input value={who} placeholder="Votre prénom" onChange={(e) => { setWho(e.target.value); localStorage.setItem("releve-saisi-par", e.target.value); }} />
        </label>
      </div>

      <div className="mc-list">
        {tasks.map((t) => (
          <TaskRow key={t.key} t={t} who={who} done={doneKeys.has(t.key)}
            onSaved={(row) => setSaved((s) => [row, ...s])} />
        ))}
      </div>

      <section className="block" aria-labelledby="hist">
        <div className="block-head"><div>
          <h2 id="hist">Derniers relevés saisis</h2>
          <p className="lede">Ils sont pris en compte dans le remplissage au prochain relevé automatique (chaque matin à 6h30).</p>
        </div></div>
        {saved.length === 0 ? <div className="panel"><p className="empty">Aucun relevé saisi pour l’instant.</p></div> : (
          <div className="tablewrap">
            <table className="shows">
              <thead><tr><th>Saisi le</th><th>Spectacle</th><th>Date</th><th>Places libres / visibles</th><th>Remplissage</th><th>Par</th></tr></thead>
              <tbody>
                {saved.slice(0, 30).map((s, i) => {
                  const fill = 1 - Number(s.places_libres) / Number(s.places_visibles);
                  const t = tasks.find((x) => x.key === `${s.show_id}@${s.starts_at}`);
                  return (
                    <tr key={i}>
                      <td className="t-num">{s.saisi_le.replace("T", " ").slice(0, 16)}</td>
                      <td className="t-title">{t ? <Link href={t.href}>{t.title}</Link> : s.show_id}</td>
                      <td className="t-num">{t?.dateLabel ?? s.starts_at.slice(0, 10)}</td>
                      <td className="t-num">{s.places_libres} / {s.places_visibles}</td>
                      <td className="t-num">{pct(Math.max(0, fill - 0.1))} – {pct(fill)}</td>
                      <td>{s.saisi_par || "–"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}

function TaskRow({ t, who, done, onSaved }: { t: Task; who: string; done: boolean; onSaved: (r: Saved) => void }) {
  const [libres, setLibres] = useState("");
  const [visibles, setVisibles] = useState("");
  const [note, setNote] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [error, setError] = useState("");

  const l = Number(libres), v = Number(visibles);
  const valid = libres !== "" && visibles !== "" && Number.isInteger(l) && Number.isInteger(v) && v > 0 && l >= 0 && l <= v;
  const fill = valid ? 1 - l / v : null;

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setState("saving");
    const res = await fetch("/api/releves", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ show_id: t.showId, starts_at: t.startsAt, places_libres: l, places_visibles: v, saisi_par: who, note }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) { setState("error"); setError(body.error ?? "Enregistrement impossible."); return; }
    setState("saved");
    onSaved(body.row);
    setLibres(""); setVisibles(""); setNote("");
  }

  return (
    <article className={`mc-row ${done ? "done" : ""}`}>
      <div className="mc-info">
        <span className="mc-reason">{t.reason}</span>
        <h3><Link href={t.href}>{t.title}</Link></h3>
        <p className="t-sub">
          <span className="dot" style={{ background: t.venueColor }} /> {t.venue} · {t.dateLabel} · jauge {t.jauge}
        </p>
        {t.lastCount && <p className="t-sub">Dernier relevé : {pct(t.lastCount.fill)} le {t.lastCount.at.slice(0, 10)}</p>}
        <a href={t.ticketUrl} target="_blank" rel="noopener" className="mc-open">Ouvrir le plan de salle</a>
      </div>
      <form className="mc-form" onSubmit={save}>
        <label>Places libres<input inputMode="numeric" value={libres} onChange={(e) => setLibres(e.target.value.replace(/\D/g, ""))} /></label>
        <label>Places visibles sur le plan<input inputMode="numeric" value={visibles} onChange={(e) => setVisibles(e.target.value.replace(/\D/g, ""))} /></label>
        <label className="mc-note">Remarque<input value={note} placeholder="Optionnel (fosse non affichée…)" onChange={(e) => setNote(e.target.value)} /></label>
        <div className="mc-result" aria-live="polite">
          {fill != null ? <>Remplissage estimé <strong>{pct(Math.max(0, fill - 0.1))} – {pct(fill)}</strong></>
            : libres && visibles ? <span className="mc-err">Les places libres ne peuvent pas dépasser les places visibles.</span>
              : <span className="t-sub">Saisissez les deux nombres.</span>}
        </div>
        <button className="btn" disabled={!valid || state === "saving"}>
          {state === "saving" ? "Enregistrement…" : "Enregistrer le relevé"}
        </button>
        {state === "saved" && <span className="mc-ok">Relevé enregistré.</span>}
        {state === "error" && <span className="mc-err">{error}</span>}
      </form>
    </article>
  );
}
