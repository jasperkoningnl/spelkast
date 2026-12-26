import { weekdag } from "../datum";
import { Spelfout } from "../fout";
import { maakRng, Rng, schud } from "../rng";
import type { Dagspel } from "./soorten";

export type SudokuPuzzel = { gegeven: number[]; oplossing: number[] }; // 0 is leeg
const GROEP = Array.from({ length: 9 }, (_, k) => k).flatMap((k) => [
  Array.from({ length: 9 }, (_, j) => k * 9 + j),
  Array.from({ length: 9 }, (_, j) => j * 9 + k),
  Array.from({ length: 9 }, (_, j) => Math.floor(k / 3) * 27 + (k % 3) * 3 + Math.floor(j / 3) * 9 + (j % 3)),
]);
const BUREN = Array.from({ length: 81 }, (_, i) => [...new Set(GROEP.filter((g) => g.includes(i)).flat())].filter((j) => j !== i));
const mag = (v: number[], i: number) => { let m = 1022; for (const j of BUREN[i]) m &= ~(1 << v[j]); return m; };
const cijfers = (m: number) => [1, 2, 3, 4, 5, 6, 7, 8, 9].filter((c) => m & (1 << c));

function vol(rng: Rng): number[] {
  const v = Array<number>(81).fill(0);
  const zet = (): boolean => {
    let i = -1, m = 0, min = 10;
    for (let k = 0; k < 81; k++) if (!v[k]) { const x = mag(v, k), n = cijfers(x).length; if (n < min) [i, m, min] = [k, x, n]; }
    if (i < 0) return true;
    for (const c of schud(cijfers(m), rng)) { v[i] = c; if (zet()) return true; }
    v[i] = 0;
    return false;
  };
  zet();
  return v;
}

// Lost op zonder gokken: een vak met nog een mogelijkheid, of een cijfer dat nog maar op een plek kan.
// Lukt dat, dan is er ook maar een oplossing.
export function metLogica(gegeven: number[]): number[] | null {
  const v = [...gegeven];
  for (let bezig = true; bezig; ) {
    bezig = false;
    const m = v.map((c, i) => (c ? 0 : mag(v, i)));
    for (let i = 0; i < 81; i++) {
      if (v[i]) continue;
      const nu = mag(v, i);
      if (!nu) return null;
      if (!(nu & (nu - 1))) { v[i] = Math.log2(nu); bezig = true; }
    }
    if (bezig) continue;
    for (const g of GROEP) for (let c = 1; c < 10; c++) {
      const waar = g.filter((i) => m[i] & (1 << c));
      if (waar.length === 1 && !v[waar[0]] && mag(v, waar[0]) & (1 << c)) { v[waar[0]] = c; bezig = true; }
    }
  }
  return v.every(Boolean) ? v : null;
}

export function maakSudoku(dag: string): SudokuPuzzel {
  const rng = maakRng(`sudoku-${dag}`);
  const doel = [42, 41, 40, 38, 37, 34, 36][weekdag(dag) - 1]; // maandag het makkelijkst, zaterdag het lastigst
  const oplossing = vol(rng), gegeven = [...oplossing];
  for (const i of schud([...Array(81).keys()], rng)) {
    if (gegeven.filter(Boolean).length <= doel) break;
    gegeven[i] = 0;
    if (!metLogica(gegeven)) gegeven[i] = oplossing[i];
  }
  return { gegeven, oplossing };
}

// h: hint voor een vak, c: alle fouten laten weghalen, k: het hele bord
export type SudokuZet = { t: "h"; i: number } | { t: "c" } | { t: "k"; v: number[] };
export const sudoku: Dagspel<SudokuPuzzel, SudokuZet> = {
  id: "sudoku",
  naam: "Sudoku",
  eindeloos: true,
  voorraad: () => [],
  maak: (_bron, dag) => maakSudoku(dag),
  oordeel: (p, zetten) => {
    const hints = new Set<number>();
    let klaar = false, c = 0;
    for (const z of zetten) {
      if (klaar) throw new Spelfout("Het spel was al klaar.");
      if (z?.t === "h") {
        if (!Number.isInteger(z.i) || z.i < 0 || z.i > 80 || p.gegeven[z.i] || hints.has(z.i)) throw new Spelfout("Die hint kan niet.");
        hints.add(z.i);
      } else if (z?.t === "c") c++;
      else if (z?.t === "k") {
        if (!Array.isArray(z.v) || z.v.length !== 81 || z.v.some((c, i) => c !== p.oplossing[i])) throw new Spelfout("Er klopt nog iets niet.");
        klaar = true;
      } else throw new Spelfout("Onbekende zet.");
    }
    const h = hints.size, delen = [h ? `${h} ${h === 1 ? "hint" : "hints"}` : "", c ? `${c} keer fouten weggehaald` : ""].filter(Boolean);
    return {
      klaar, gewonnen: klaar, punten: Math.max(40, 100 - 8 * (h + c)),
      samenvatting: delen.length ? delen.join(" en ") : "zonder hints",
      emoji: `🔢 Sudoku${" 💡".repeat(Math.min(8, h))}${" 🧽".repeat(Math.min(4, c))}`,
    };
  },
};
