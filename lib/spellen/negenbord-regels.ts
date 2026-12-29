// Negenbord: negen borden boter, kaas en eieren in een groot bord. Waar jij zet, bepaalt op welk bord de ander verder moet.
// Gedeeld door server en webversie.

export const LIJNEN = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
export type Bordje = 0 | 1 | "=" | null; // 0 en 1: gewonnen door die speler, "=": vol zonder winnaar

/** Wie heeft drie op een rij in deze negen vakken? */
export const drie = (v: (number | string | null)[]) => LIJNEN.find((l) => v[l[0]] !== null && v[l[0]] !== "=" && v[l[0]] === v[l[1]] && v[l[1]] === v[l[2]]);

/** Vakken (0 t/m 80, bord * 9 + vak) waar nu gezet mag worden. */
export function vrij(vakken: (number | null)[], borden: Bordje[], volgend: number | null): number[] {
  const uit: number[] = [];
  for (let b = 0; b < 9; b++) {
    if (borden[b] !== null || (volgend !== null && b !== volgend)) continue;
    for (let c = 0; c < 9; c++) if (vakken[b * 9 + c] === null) uit.push(b * 9 + c);
  }
  return uit;
}
