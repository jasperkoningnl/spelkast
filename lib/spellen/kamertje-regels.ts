// Kamertje verhuren op 5 bij 5 kamertjes (6 bij 6 stippen). Gedeeld door server en webversie.
// Lijnen 0 t/m 29 liggen, rij voor rij (r 0..5, c 0..4). Lijnen 30 t/m 59 staan, rij voor rij (r 0..4, c 0..5).

export const KN = 5;
export const LIGGEND = (KN + 1) * KN;
export const LIJNTAL = 2 * LIGGEND;
/** De vier lijnen rond kamertje k (rij voor rij). */
export const randen = (k: number) => {
  const r = Math.floor(k / KN), c = k % KN;
  return [r * KN + c, (r + 1) * KN + c, LIGGEND + r * (KN + 1) + c, LIGGEND + r * (KN + 1) + c + 1];
};
/** De kamertjes naast lijn l (een of twee). */
export function naast(l: number): number[] {
  if (l < LIGGEND) {
    const r = Math.floor(l / KN), c = l % KN;
    return [r - 1, r].filter((x) => x >= 0 && x < KN).map((x) => x * KN + c);
  }
  const m = l - LIGGEND, r = Math.floor(m / (KN + 1)), c = m % (KN + 1);
  return [c - 1, c].filter((x) => x >= 0 && x < KN).map((x) => r * KN + x);
}
