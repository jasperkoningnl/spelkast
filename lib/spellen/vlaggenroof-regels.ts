// Vlaggenroof: regels die server en schermen allebei gebruiken.
// Het bord is 8 bij 8; vak = rij * 8 + kolom, rij 0 boven. Speler 0 stelt op in rij 6 en 7, speler 1 in rij 0 en 1.

export const VN = 8;
export const MEER = new Set([26, 34, 29, 37]);
// Rang: 0 vlag, 1 spion, 2 verkenner, 3 mineur, 5 luitenant, 9 generaal, 10 maarschalk, 11 bom.
export const VLAG = 0, SPION = 1, VERKENNER = 2, MINEUR = 3, MAARSCHALK = 10, BOM = 11;
export const LEGER = [VLAG, BOM, BOM, SPION, VERKENNER, VERKENNER, VERKENNER, MINEUR, MINEUR, 5, 9, MAARSCHALK];
export const NAAM: Record<number, string> = { 0: "vlag", 1: "spion", 2: "verkenner", 3: "mineur", 5: "luitenant", 9: "generaal", 10: "maarschalk", 11: "bom" };
export const TEKEN: Record<number, string> = { 0: "⚑", 1: "S", 2: "2", 3: "3", 5: "5", 9: "9", 10: "10", 11: "B" };

export const eigenVak = (zij: number, v: number) => (zij === 0 ? v >= 48 && v < 64 : v >= 0 && v < 16);
export const beweegt = (r: number) => r !== VLAG && r !== BOM;

export type Stuk = { v: number; zij: 0 | 1; r: number };

/** Waar dit stuk heen mag. bezet(v) geeft de zij van het stuk op v, of null. */
export function stappen(v: number, r: number, zij: number, bezet: (v: number) => number | null): number[] {
  if (!beweegt(r)) return [];
  const uit: number[] = [];
  for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
    let rij = Math.floor(v / VN), kol = v % VN;
    for (let n = 0; n < (r === VERKENNER ? VN : 1); n++) {
      rij += dr; kol += dc;
      if (rij < 0 || rij >= VN || kol < 0 || kol >= VN) break;
      const w = rij * VN + kol;
      if (MEER.has(w)) break;
      const z = bezet(w);
      if (z === zij) break;
      uit.push(w);
      if (z !== null) break;
    }
  }
  return uit;
}

/** Wie wint een gevecht: "a" de aanvaller, "v" de verdediger, "=" allebei weg. */
export function gevecht(a: number, v: number): "a" | "v" | "=" {
  if (v === VLAG) return "a";
  if (v === BOM) return a === MINEUR ? "a" : "v";
  if (a === SPION && v === MAARSCHALK) return "a";
  return a > v ? "a" : a < v ? "v" : "=";
}
