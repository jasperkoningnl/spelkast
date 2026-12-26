import { sql } from "./db";
import { datumSleutel, duur, maandagVan, maandNaam, plusDagen, weekNummer } from "./datum";
import { DAGSPELLEN, spelNaam } from "./spellen/register";

export type Periode = "dag" | "week" | "maand" | "alles";
export type DagRij = { lid_id: number; spel: string; dag: string; ms: number; gewonnen: boolean; punten: number };
export type PartijRij = { id: number; spel: string; dag: string; spelers: { id: number; score: number; plek: number; punten: number }[] };
const BONUS = [15, 10, 5];

// Snelste drie die de puzzel oplosten, als er minstens twee oplossers zijn.
export function snelheidsbonus(rijen: DagRij[]): Map<DagRij, number> {
  const uit = new Map<DagRij, number>();
  const groepen = new Map<string, DagRij[]>();
  for (const r of rijen) if (r.gewonnen) groepen.set(`${r.spel}|${r.dag}`, [...(groepen.get(`${r.spel}|${r.dag}`) ?? []), r]);
  for (const g of groepen.values()) {
    if (g.length < 2) continue;
    g.sort((a, b) => a.ms - b.ms).slice(0, 3).forEach((r, i) => uit.set(r, BONUS[i]));
  }
  return uit;
}

// Lopende reeks: opeenvolgende dagen tot en met vandaag, of gisteren als vandaag nog open is.
export function reeks(dagen: Set<string>, vandaag: string): { nu: number; beste: number } {
  let d = dagen.has(vandaag) ? vandaag : plusDagen(vandaag, -1);
  let nu = 0;
  while (dagen.has(d)) {
    nu++;
    d = plusDagen(d, -1);
  }
  let beste = 0, loop = 0, vorige = "";
  for (const x of [...dagen].sort()) {
    loop = vorige && plusDagen(vorige, 1) === x ? loop + 1 : 1;
    beste = Math.max(beste, loop);
    vorige = x;
  }
  return { nu, beste };
}

export async function leesDagen(): Promise<DagRij[]> {
  return sql("select d.lid_id, d.spel, d.dag, d.ms, d.gewonnen, d.punten from dagspellen d join leden l on l.id = d.lid_id and l.actief where d.klaar");
}
async function leesPartijen(): Promise<PartijRij[]> {
  return sql(
    `select p.id, p.spel, to_char(p.bijgewerkt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD') as dag,
       json_agg(json_build_object('id', s.lid_id, 'score', s.score, 'plek', s.plek, 'punten', s.punten) order by s.plek) as spelers
     from partijen p join partij_spelers s on s.partij_id = p.id where p.status = 'klaar' group by p.id order by p.bijgewerkt desc`,
  );
}

export function reeksen(dagen: DagRij[], lid: number, vandaag: string) {
  const mijn = dagen.filter((r) => r.lid_id === lid);
  return {
    samen: reeks(new Set(mijn.map((r) => r.dag)), vandaag),
    perSpel: Object.fromEntries(DAGSPELLEN.map((s) => [s.id, reeks(new Set(mijn.filter((r) => r.spel === s.id && r.gewonnen).map((r) => r.dag)), vandaag)])),
  };
}

export async function maakStand(periode: Periode, leden: { id: number; naam: string }[]) {
  const vandaag = datumSleutel();
  const van = periode === "dag" ? vandaag : periode === "week" ? maandagVan(vandaag) : periode === "maand" ? `${vandaag.slice(0, 7)}-01` : "0000";
  const [alleDagen, allePartijen] = await Promise.all([leesDagen(), leesPartijen()]);
  const dagen = alleDagen.filter((r) => r.dag >= van);
  // De dagstand gaat alleen over de puzzels, zodat iedereen elke dag dezelfde kansen heeft.
  const partijen = periode === "dag" ? [] : allePartijen.filter((p) => p.dag >= van);
  const bonus = snelheidsbonus(dagen);
  const naam = (id: number) => leden.find((l) => l.id === id)?.naam ?? "iemand";

  const rang = leden
    .map((l) => {
      const d = dagen.filter((r) => r.lid_id === l.id);
      const p = partijen.flatMap((x) => x.spelers.filter((s) => s.id === l.id).map((s) => ({ ...s, spel: x.spel })));
      const dagpunten = d.reduce((t, r) => t + r.punten + (bonus.get(r) ?? 0), 0);
      const duelpunten = p.reduce((t, s) => t + s.punten, 0);
      const perSpel: Record<string, number> = {};
      for (const r of d) perSpel[r.spel] = (perSpel[r.spel] ?? 0) + r.punten + (bonus.get(r) ?? 0);
      for (const s of p) perSpel[s.spel] = (perSpel[s.spel] ?? 0) + s.punten;
      const alles = reeksen(alleDagen, l.id, vandaag);
      return { id: l.id, naam: l.naam, punten: dagpunten + duelpunten, dagpunten, duelpunten, puzzels: d.length, gewonnen: p.filter((s) => s.plek === 1).length, partijen: p.length, reeks: alles.samen.nu, besteReeks: alles.samen.beste, perSpel };
    })
    .sort((a, b) => b.punten - a.punten || b.reeks - a.reeks || a.naam.localeCompare(b.naam));

  const snelste = DAGSPELLEN.flatMap((s) => {
    const r = dagen.filter((x) => x.spel === s.id && x.gewonnen).sort((a, b) => a.ms - b.ms)[0];
    return r ? [{ spel: s.id, naam: s.naam, speler: r.lid_id, ms: r.ms }] : [];
  });

  const titel = periode === "dag" ? "vandaag" : periode === "week" ? `week ${weekNummer(vandaag)}` : periode === "maand" ? maandNaam(vandaag) : "alle tijden";
  const mee = rang.filter((r) => r.punten > 0);
  const regels = [`🗄️ *De Spelkast* · ${titel}`, ""];
  if (!mee.length) regels.push("Nog niemand heeft gespeeld. Wie opent de kast?");
  mee.forEach((r, i) => {
    const plek = mee.findIndex((x) => x.punten === r.punten);
    regels.push(`${["🥇", "🥈", "🥉"][plek] ?? `${plek + 1}.`} ${r.naam}: ${r.punten} punten${periode === "dag" ? ` (${r.puzzels} van ${DAGSPELLEN.length} puzzels)` : ""}`);
    void i;
  });
  const top = Math.max(0, ...rang.map((r) => r.reeks));
  if (top >= 2) regels.push("", `🔥 Langste reeks: ${opsomming(rang.filter((r) => r.reeks === top).map((r) => r.naam))}, ${top} dagen`);
  if (snelste.length) {
    regels.push("", "⚡ Snelste oplossers");
    for (const s of snelste) regels.push(`${s.naam}: ${naam(s.speler)} (${duur(s.ms)})`);
  }
  const uitgelicht = partijen.slice(0, 4);
  if (uitgelicht.length) {
    regels.push("", "🎲 Tegen elkaar");
    for (const p of uitgelicht) regels.push(`${spelNaam(p.spel)}: ${p.spelers.map((s) => `${naam(s.id)} ${s.score}`).join(", ")}`);
  }
  return { periode, titel, rang, snelste, tekst: regels.join("\n") };
}

export const opsomming = (n: string[]) => (n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} en ${n[n.length - 1]}`);
