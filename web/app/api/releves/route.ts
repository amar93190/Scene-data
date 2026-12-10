/* Relevés manuels du plan de salle : lecture (GET) et ajout (POST).
   Stockés dans data/releves_manuels.csv, intégrés aux indicateurs au prochain export. */
import { appendFile, mkdir, readFile, stat } from "node:fs/promises";
import path from "node:path";
import { connection } from "next/server";

const FILE = path.join(process.cwd(), "..", "data", "releves_manuels.csv");
const FIELDS = ["saisi_le", "show_id", "starts_at", "places_libres", "places_visibles", "saisi_par", "note"] as const;

const csvCell = (v: string) => (/[",\n;]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

function parseCsv(text: string) {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell); rows.push(row); row = []; cell = ""; }
    else if (c !== "\r") cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const [head, ...body] = rows;
  return body.filter((r) => r.length > 1).map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

export async function GET() {
  await connection();
  try {
    const rows = parseCsv(await readFile(FILE, "utf-8"));
    return Response.json(rows.reverse());
  } catch {
    return Response.json([]);
  }
}

export async function POST(request: Request) {
  // Version en ligne (Vercel) : pas de fichier inscriptible, saisie réservée à l'ordinateur du robot
  if (process.env.VERCEL) {
    return Response.json({ error: "Version en ligne en lecture seule : la saisie se fait sur l’ordinateur qui lance les relevés." }, { status: 403 });
  }
  const b = await request.json().catch(() => null);
  const libres = Number(b?.places_libres), visibles = Number(b?.places_visibles);
  if (!b || typeof b.show_id !== "string" || typeof b.starts_at !== "string" ||
      !Number.isInteger(libres) || !Number.isInteger(visibles) || visibles <= 0 || libres < 0 || libres > visibles) {
    return Response.json({ error: "Saisie invalide : les places libres doivent être comprises entre 0 et le nombre de places visibles." }, { status: 400 });
  }
  const row = {
    // Heure de Paris, comme les dates des spectacles
    saisi_le: new Date().toLocaleString("sv-SE", { timeZone: "Europe/Paris" }).replace(" ", "T"),
    show_id: b.show_id, starts_at: b.starts_at,
    places_libres: String(libres), places_visibles: String(visibles),
    saisi_par: String(b.saisi_par ?? "").slice(0, 60), note: String(b.note ?? "").slice(0, 300),
  };
  await mkdir(path.dirname(FILE), { recursive: true });
  const exists = await stat(FILE).then(() => true, () => false);
  const line = FIELDS.map((f) => csvCell(row[f])).join(",") + "\n";
  await appendFile(FILE, (exists ? "" : FIELDS.join(",") + "\n") + line, "utf-8");
  return Response.json({ ok: true, row, fill: 1 - libres / visibles }, { status: 201 });
}
