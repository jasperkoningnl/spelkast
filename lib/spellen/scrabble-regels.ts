import { Spelfout } from "../fout";

// Rekenregels van Scrabble, zonder server, zodat ook de webversie ze gebruikt.
// Nederlandse verdeling: 102 stenen, waarvan twee blanco (_).
export const STENEN: Record<string, [aantal: number, waarde: number]> = {
  _: [2, 0], E: [18, 1], N: [10, 1], A: [6, 1], O: [6, 1], I: [4, 1],
  D: [5, 2], R: [5, 2], S: [5, 2], T: [5, 2],
  G: [3, 3], K: [3, 3], L: [3, 3], M: [3, 3], B: [2, 3], P: [2, 3],
  U: [3, 4], F: [2, 4], H: [2, 4], J: [2, 4], V: [2, 4], Z: [2, 4],
  C: [2, 5], W: [2, 5], X: [1, 8], Y: [1, 8], Q: [1, 10],
};
export const WAARDE: Record<string, number> = Object.fromEntries(Object.entries(STENEN).map(([l, [, w]]) => [l, w]));
export const N = 15;
export const REK = 7;

// Een kwart van het bord; de rest is gespiegeld. W/w = 3x/2x woord, L/l = 3x/2x letter.
// Indeling 2 is het eigen bord van Woordbouwer. Indeling 1 hoort bij partijen van voor versie 1.4.0.
const KWART: Record<number, string[]> = {
  1: ["W..l...W", ".w...L..", "..w...l.", "l..w...l", "....w...", ".L...L..", "..l...l.", "W..l...w"],
  2: ["L...W..l", ".w...L..", "..l...l.", "...w...w", "W...L...", ".L...w..", "..l...l.", "l..w...w"],
};
export const INDELING = 2;
export function vakSoort(i: number, indeling = INDELING): string {
  const r = Math.floor(i / N), c = i % N;
  return (KWART[indeling] ?? KWART[INDELING])[r > 7 ? 14 - r : r][c > 7 ? 14 - c : c];
}

export type Tegel = { i: number; letter: string; blanco: boolean };

export function berekenLeg(bord: string[], tegels: Tegel[], indeling = INDELING): { woorden: { woord: string; punten: number }[]; punten: number } {
  if (!tegels.length) throw new Spelfout("Leg eerst letters op het bord.");
  const nieuw = new Map<number, Tegel>();
  for (const t of tegels) {
    if (!Number.isInteger(t.i) || t.i < 0 || t.i >= N * N || !/^[A-Z]$/.test(t.letter)) throw new Spelfout("Die steen ligt niet goed.");
    if (bord[t.i] || nieuw.has(t.i)) throw new Spelfout("Dat vak is al bezet.");
    nieuw.set(t.i, t);
  }
  const rij = (i: number) => Math.floor(i / N), kol = (i: number) => i % N;
  const rijen = new Set([...nieuw.keys()].map(rij)), kols = new Set([...nieuw.keys()].map(kol));
  if (rijen.size > 1 && kols.size > 1) throw new Spelfout("Leg alle letters in één rij of kolom.");
  const vol = (i: number) => !!bord[i] || nieuw.has(i);

  // Het woord door vak i, in richting d (1 = horizontaal, N = verticaal).
  const woordDoor = (i: number, d: number): number[] => {
    const mag = (a: number, b: number) => b >= 0 && b < N * N && (d === N || rij(a) === rij(b));
    let s = i;
    while (mag(s, s - d) && vol(s - d)) s -= d;
    const cellen = [s];
    while (mag(s, s + d) && vol(s + d)) cellen.push((s += d));
    return cellen;
  };
  const eerste = tegels[0].i;
  const richting = rijen.size > 1 ? N : kols.size > 1 ? 1 : woordDoor(eerste, 1).length > 1 ? 1 : N;
  const hoofd = woordDoor(eerste, richting);
  if (![...nieuw.keys()].every((i) => hoofd.includes(i))) throw new Spelfout("Er zit een gat tussen je letters.");

  const leegBord = bord.every((v) => !v);
  if (leegBord) {
    if (!nieuw.has(112)) throw new Spelfout("Het eerste woord moet over de ster in het midden.");
    if (tegels.length < 2) throw new Spelfout("Het eerste woord heeft minstens twee letters.");
  }
  const dwars = [...nieuw.keys()].map((i) => woordDoor(i, richting === 1 ? N : 1)).filter((w) => w.length > 1);
  if (!leegBord && !dwars.length && hoofd.every((i) => nieuw.has(i))) throw new Spelfout("Sluit aan op een woord dat er al ligt.");

  const telWoord = (cellen: number[]) => {
    let som = 0, keer = 1, woord = "";
    for (const i of cellen) {
      const t = nieuw.get(i);
      const teken = t ? t.letter : bord[i];
      woord += teken.toUpperCase();
      let w = t ? (t.blanco ? 0 : WAARDE[t.letter]) : (WAARDE[teken] ?? 0); // kleine letter = blanco = 0
      if (t) {
        const v = vakSoort(i, indeling);
        if (v === "l") w *= 2;
        else if (v === "L") w *= 3;
        else if (v === "w") keer *= 2;
        else if (v === "W") keer *= 3;
      }
      som += w;
    }
    return { woord, punten: som * keer };
  };
  const woorden = [...(hoofd.length > 1 ? [hoofd] : []), ...dwars].map(telWoord);
  return { woorden, punten: woorden.reduce((s, w) => s + w.punten, 0) + (tegels.length === REK ? 50 : 0) };
}
