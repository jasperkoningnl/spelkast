// Letterbak: een raster van 4 bij 4 letters. Maak woorden van letters die elkaar raken, ook schuin, elke letter een keer per woord.
// Gedeeld door server en webversie.

export const LN = 4;
export const DUUR = 180000; // drie minuten per speler
export const MIN_LENGTE = 3;

export const buren = (i: number) => {
  const r = Math.floor(i / LN), c = i % LN, uit: number[] = [];
  for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (!dr && !dc) continue;
    const y = r + dr, x = c + dc;
    if (y >= 0 && y < LN && x >= 0 && x < LN) uit.push(y * LN + x);
  }
  return uit;
};

/** Ligt dit woord in het raster? Geeft de vakken terug, of null. */
export function zoekPad(letters: string[], woord: string): number[] | null {
  const w = woord.toLowerCase();
  const verder = (pad: number[], k: number): number[] | null => {
    if (k === w.length) return pad;
    const kandidaten = pad.length ? buren(pad[pad.length - 1]) : letters.map((_, i) => i);
    for (const i of kandidaten) if (!pad.includes(i) && letters[i] === w[k]) { const u = verder([...pad, i], k + 1); if (u) return u; }
    return null;
  };
  return verder([], 0);
}

/** Klopt een pad dat de speler veegde? */
export const geldigPad = (pad: number[]) => pad.every((i, k) => Number.isInteger(i) && i >= 0 && i < LN * LN && pad.indexOf(i) === k && (!k || buren(pad[k - 1]).includes(i)));

/** Punten zoals bij het bekende spel: langere woorden tellen zwaarder. */
export const waarde = (w: string) => (w.length <= 4 ? 1 : w.length === 5 ? 2 : w.length === 6 ? 3 : w.length === 7 ? 5 : 11);
