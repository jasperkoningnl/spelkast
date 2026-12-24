import { STRENGEN, StrengenThema } from "@/data/strengen";
import { Spelfout } from "../fout";
import { maakRng, schud } from "../rng";
import { isWoord } from "../woordenboek";
import type { Dagspel } from "./soorten";

export const RIJEN = 8;
export const KOLOMMEN = 6;
export const CELLEN = RIJEN * KOLOMMEN;

export type StrengWoord = { woord: string; cellen: number[]; spangram: boolean };
export type StrengenPuzzel = {
  hint: string;
  letters: string[];
  woorden: StrengWoord[];
};

export function buren(i: number): number[] {
  const r = Math.floor(i / KOLOMMEN);
  const c = i % KOLOMMEN;
  const res: number[] = [];
  for (let dr = -1; dr <= 1; dr++)
    for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < RIJEN && nc >= 0 && nc < KOLOMMEN) res.push(nr * KOLOMMEN + nc);
    }
  return res;
}

const BUREN: number[][] = Array.from({ length: CELLEN }, (_, i) => buren(i));

export function zijnBuren(a: number, b: number): boolean {
  return BUREN[a].includes(b);
}

function randKey(a: number, b: number) {
  return a < b ? `${a}-${b}` : `${b}-${a}`;
}

// Zoek een pad dat alle 48 cellen precies een keer bezoekt, zonder dat
// diagonale stappen elkaar kruisen.
function hamiltonPad(rng: () => number): number[] | null {
  const start = Math.floor(rng() * CELLEN);
  const pad = [start];
  const gebruikt = new Uint8Array(CELLEN);
  gebruikt[start] = 1;
  const randen = new Set<string>();
  let stappen = 0;

  const kruist = (a: number, b: number) => {
    const ra = Math.floor(a / KOLOMMEN), ca = a % KOLOMMEN;
    const rb = Math.floor(b / KOLOMMEN), cb = b % KOLOMMEN;
    if (ra === rb || ca === cb) return false;
    return randen.has(randKey(ra * KOLOMMEN + cb, rb * KOLOMMEN + ca));
  };
  const vrij = (i: number) => BUREN[i].reduce((n, x) => n + (gebruikt[x] ? 0 : 1), 0);

  const zoek = (huidig: number): boolean => {
    if (pad.length === CELLEN) return true;
    if (++stappen > 30000) return false;
    const opties = BUREN[huidig]
      .filter((n) => !gebruikt[n] && !kruist(huidig, n))
      .map((n) => ({ n, s: vrij(n) + rng() * 0.9 }))
      .sort((a, b) => a.s - b.s);
    for (const { n } of opties) {
      gebruikt[n] = 1;
      pad.push(n);
      randen.add(randKey(huidig, n));
      if (zoek(n)) return true;
      gebruikt[n] = 0;
      pad.pop();
      randen.delete(randKey(huidig, n));
    }
    return false;
  };
  return zoek(start) ? pad : null;
}

function overspant(cellen: number[]): boolean {
  const rijen = cellen.map((c) => Math.floor(c / KOLOMMEN));
  const kols = cellen.map((c) => c % KOLOMMEN);
  return (kols.includes(0) && kols.includes(KOLOMMEN - 1)) || (rijen.includes(0) && rijen.includes(RIJEN - 1));
}

function kiesWoorden(thema: StrengenThema, rng: () => number): string[] | null {
  const doel = CELLEN - thema.spangram.length;
  const pool = schud(thema.woorden, rng);
  const gekozen: string[] = [];
  const zoek = (i: number, som: number): boolean => {
    if (som === doel) return gekozen.length >= 4 && gekozen.length <= 8;
    if (som > doel || i >= pool.length || gekozen.length >= 8) return false;
    gekozen.push(pool[i]);
    if (zoek(i + 1, som + pool[i].length)) return true;
    gekozen.pop();
    return zoek(i + 1, som);
  };
  return zoek(0, 0) ? gekozen.slice() : null;
}

export function maakStrengen(bron: string, dag: string): StrengenPuzzel {
  const thema = STRENGEN.find((t) => t.id === bron)!;
  const rng = maakRng(`strengen-${dag}-${thema.id}`);
  const spangram = thema.spangram;
  for (let poging = 0; poging < 400; poging++) {
    const woorden = kiesWoorden(thema, rng);
    if (!woorden) break;
    const pad = hamiltonPad(rng);
    if (!pad) continue;
    for (let p = 0; p < 12; p++) {
      const volgorde = schud(woorden, rng);
      const posities = schud(Array.from({ length: volgorde.length + 1 }, (_, i) => i), rng);
      for (const k of posities) {
        const reeks = [...volgorde.slice(0, k), spangram, ...volgorde.slice(k)];
        let idx = 0;
        const resultaat: StrengWoord[] = [];
        let goed = true;
        for (const w of reeks) {
          const cellen = pad.slice(idx, idx + w.length);
          idx += w.length;
          const isSpan = w === spangram;
          if (isSpan && !overspant(cellen)) {
            goed = false;
            break;
          }
          resultaat.push({ woord: w, cellen, spangram: isSpan });
        }
        if (!goed) continue;
        const letters: string[] = Array(CELLEN).fill("?");
        for (const r of resultaat) r.cellen.forEach((c, i) => (letters[c] = r.woord[i]));
        return { hint: thema.hint, letters, woorden: resultaat };
      }
    }
  }
  throw new Error(`Geen Strengen-puzzel te maken voor ${dag} (${thema.id})`);
}

export function controleerPuzzel(p: StrengenPuzzel): string[] {
  const fouten: string[] = [];
  const gezien = new Set<number>();
  for (const w of p.woorden) {
    if (w.cellen.length !== w.woord.length) fouten.push(`${w.woord}: lengte klopt niet`);
    for (let i = 0; i < w.cellen.length; i++) {
      const c = w.cellen[i];
      if (gezien.has(c)) fouten.push(`cel ${c} dubbel gebruikt`);
      gezien.add(c);
      if (p.letters[c] !== w.woord[i]) fouten.push(`${w.woord}: letter ${i} klopt niet`);
      if (i > 0 && !zijnBuren(w.cellen[i - 1], c)) fouten.push(`${w.woord}: geen buren bij ${i}`);
    }
  }
  if (gezien.size !== CELLEN) fouten.push(`niet alle cellen gevuld (${gezien.size})`);
  if (p.woorden.filter((w) => w.spangram).length !== 1) fouten.push("geen of meerdere spangrams");
  return fouten;
}

// w: themawoord gevonden, x: ander woord (telt voor een hint), h: hint gebruikt
export type StrengZet = { t: "w" | "x" | "h"; w?: string };

export const strengen: Dagspel<StrengenPuzzel, StrengZet> = {
  id: "strengen",
  naam: "Strengen",
  voorraad: () => STRENGEN.map(({ id, datums }) => ({ id, datums })),
  maak: maakStrengen,
  oordeel: (p, zetten) => {
    const gevonden = new Set<string>();
    const extra = new Set<string>();
    let hints = 0;
    for (const z of zetten) {
      if (gevonden.size === p.woorden.length) throw new Spelfout("Het spel was al klaar.");
      if (z?.t === "w") {
        if (!p.woorden.some((w) => w.woord === z.w) || gevonden.has(z.w!)) throw new Spelfout("Dat is geen themawoord.");
        gevonden.add(z.w!);
      } else if (z?.t === "x") {
        if (!z.w || z.w.length < 4 || !isWoord(z.w) || extra.has(z.w)) throw new Spelfout("Dit woord telt niet.");
        extra.add(z.w);
      } else if (z?.t === "h") {
        if (Math.floor(extra.size / 3) - hints < 1) throw new Spelfout("Je hebt nog geen hint verdiend.");
        hints++;
      } else throw new Spelfout("Onbekende zet.");
    }
    const klaar = gevonden.size === p.woorden.length;
    const tekens = zetten.filter((z) => z.t !== "x").map((z) => (z.t === "h" ? "💡" : p.woorden.find((w) => w.woord === z.w)!.spangram ? "🟡" : "🔵"));
    const regels: string[] = [];
    for (let i = 0; i < tekens.length; i += 4) regels.push(tekens.slice(i, i + 4).join(""));
    return {
      klaar,
      gewonnen: klaar,
      punten: Math.max(40, 100 - 12 * hints),
      samenvatting: hints ? `${hints} ${hints === 1 ? "hint" : "hints"}` : "zonder hints",
      emoji: regels.join("\n"),
    };
  },
};
