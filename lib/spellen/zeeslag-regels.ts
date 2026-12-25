import { Spelfout } from "../fout";

export const ZN = 10;
export const VLOOT = [5, 4, 3, 3, 2];
export const NAMEN = ["vliegdekschip", "slagschip", "kruiser", "onderzeeër", "patrouilleboot"];
export const TREFFERS = VLOOT.reduce((a, b) => a + b, 0);

export const schip = (i: number, lengte: number, omlaag: boolean): number[] | null => {
  const uit = Array.from({ length: lengte }, (_, k) => i + k * (omlaag ? ZN : 1));
  return i < 0 || uit[lengte - 1] >= ZN * ZN || (!omlaag && Math.floor(uit[lengte - 1] / ZN) !== Math.floor(i / ZN)) ? null : uit;
};
export function willekeurigeVloot(rng: () => number): number[][] {
  const uit: number[][] = [];
  while (uit.length < VLOOT.length) {
    const s = schip(Math.floor(rng() * ZN * ZN), VLOOT[uit.length], rng() < 0.5);
    if (s && !s.some((i) => uit.flat().includes(i))) uit.push(s);
  }
  return uit;
}
export function keurVloot(v: unknown): number[][] {
  const fout = new Spelfout("De schepen liggen niet goed.");
  if (!Array.isArray(v) || v.length !== VLOOT.length) throw fout;
  v.forEach((s, k) => {
    if (!Array.isArray(s) || s.length !== VLOOT[k]) throw fout;
    const goed = [true, false].some((o) => JSON.stringify(schip(Number(s[0]), VLOOT[k], o)) === JSON.stringify(s));
    if (!goed) throw fout;
  });
  if (new Set(v.flat()).size !== TREFFERS) throw fout;
  return v as number[][];
}
