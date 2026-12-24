import { Spelfout } from "../fout";
import { schud } from "../rng";
import { isWoord } from "../woordenboek";
import type { Duel, Rng, Uitslag } from "./soorten";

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
const KWART = ["W..l...W", ".w...L..", "..w...l.", "l..w...l", "....w...", ".L...L..", "..l...l.", "W..l...w"];
export function vakSoort(i: number): string {
  const r = Math.floor(i / N), c = i % N;
  return KWART[r > 7 ? 14 - r : r][c > 7 ? 14 - c : c];
}

type Beurt = { speler: number; soort: "leg" | "ruil" | "pas" | "stop" | "eind"; woorden: string[]; punten: number; cellen: number[] };
export type ScrabbleStand = {
  spelers: number[];
  bord: string[]; // "" is leeg, hoofdletter is een gewone steen, kleine letter is een blanco
  zak: string[];
  rekken: Record<string, string[]>;
  scores: Record<string, number>;
  gestopt: number[];
  beurt: number; // index in spelers
  zonderPunten: number; // beurten achter elkaar zonder gelegd woord
  historie: Beurt[];
  klaar: boolean;
};
export type Tegel = { i: number; letter: string; blanco: boolean };

export function berekenLeg(bord: string[], tegels: Tegel[]): { woorden: { woord: string; punten: number }[]; punten: number } {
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
        const v = vakSoort(i);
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

function neemVanRek(rek: string[], stenen: string[]): string[] {
  const rest = rek.slice();
  for (const s of stenen) {
    const k = rest.indexOf(s);
    if (k < 0) throw new Spelfout("Die letter staat niet op je rek.");
    rest.splice(k, 1);
  }
  return rest;
}

function volgende(s: ScrabbleStand) {
  for (let k = 0; k < s.spelers.length; k++) {
    s.beurt = (s.beurt + 1) % s.spelers.length;
    if (!s.gestopt.includes(s.spelers[s.beurt])) return;
  }
}

function sluitAf(s: ScrabbleStand, uit: number | null) {
  let bonus = 0;
  for (const p of s.spelers) {
    if (p === uit) continue;
    const rest = s.rekken[p].reduce((t, l) => t + WAARDE[l], 0);
    s.scores[p] -= rest;
    bonus += rest;
    if (rest) s.historie.push({ speler: p, soort: "eind", woorden: s.rekken[p], punten: -rest, cellen: [] });
  }
  if (uit !== null && bonus) {
    s.scores[uit] += bonus;
    s.historie.push({ speler: uit, soort: "eind", woorden: [], punten: bonus, cellen: [] });
  }
  s.klaar = true;
}

export const scrabble: Duel<ScrabbleStand> = {
  id: "scrabble",
  naam: "Scrabble",
  min: 2,
  max: 4,
  gewicht: 150,
  begin: (spelers, rng: Rng) => {
    const zak = schud(Object.entries(STENEN).flatMap(([l, [n]]) => Array<string>(n).fill(l)), rng);
    const volgorde = schud(spelers, rng);
    return {
      spelers: volgorde,
      bord: Array(N * N).fill(""),
      rekken: Object.fromEntries(volgorde.map((p) => [p, zak.splice(0, REK)])),
      zak,
      scores: Object.fromEntries(volgorde.map((p) => [p, 0])),
      gestopt: [],
      beurt: 0,
      zonderPunten: 0,
      historie: [],
      klaar: false,
    };
  },
  zet: (oud, speler, z, _nu, rng) => {
    const s: ScrabbleStand = structuredClone(oud);
    if (s.klaar) throw new Spelfout("Deze partij is afgelopen.");
    if (z.soort === "stop") {
      if (s.gestopt.includes(speler)) throw new Spelfout("Je bent al gestopt.");
      const wasAanZet = s.spelers[s.beurt] === speler;
      s.gestopt.push(speler);
      s.historie.push({ speler, soort: "stop", woorden: [], punten: 0, cellen: [] });
      if (s.spelers.length - s.gestopt.length < 2) s.klaar = true;
      else if (wasAanZet) volgende(s);
      return s;
    }
    if (s.spelers[s.beurt] !== speler) throw new Spelfout("Je bent niet aan de beurt.");
    if (z.soort === "leg") {
      const tegels = (Array.isArray(z.tegels) ? z.tegels : []).map((t) => ({ i: Number(t?.i), letter: String(t?.letter ?? "").toUpperCase(), blanco: !!t?.blanco }));
      const rest = neemVanRek(s.rekken[speler], tegels.map((t) => (t.blanco ? "_" : t.letter)));
      const { woorden, punten } = berekenLeg(s.bord, tegels);
      const mis = woorden.filter((w) => !isWoord(w.woord)).map((w) => w.woord);
      if (mis.length) throw new Spelfout(`${mis.join(" en ")} ${mis.length === 1 ? "staat" : "staan"} niet in de woordenlijst.`);
      for (const t of tegels) s.bord[t.i] = t.blanco ? t.letter.toLowerCase() : t.letter;
      s.rekken[speler] = [...rest, ...s.zak.splice(0, tegels.length)];
      s.scores[speler] += punten;
      s.zonderPunten = 0;
      s.historie.push({ speler, soort: "leg", woorden: woorden.map((w) => w.woord), punten, cellen: tegels.map((t) => t.i) });
      if (!s.rekken[speler].length) sluitAf(s, speler);
    } else if (z.soort === "ruil") {
      const letters = (Array.isArray(z.letters) ? z.letters : []).map(String);
      if (!letters.length) throw new Spelfout("Kies de letters die je wilt ruilen.");
      if (s.zak.length < REK) throw new Spelfout("Ruilen kan alleen met minstens zeven letters in de zak.");
      const rest = neemVanRek(s.rekken[speler], letters);
      s.rekken[speler] = [...rest, ...s.zak.splice(0, letters.length)];
      s.zak = schud([...s.zak, ...letters], rng);
      s.zonderPunten++;
      s.historie.push({ speler, soort: "ruil", woorden: [String(letters.length)], punten: 0, cellen: [] });
    } else if (z.soort === "pas") {
      s.zonderPunten++;
      s.historie.push({ speler, soort: "pas", woorden: [], punten: 0, cellen: [] });
    } else throw new Spelfout("Onbekende zet.");
    // Iedereen twee keer achter elkaar zonder woord: de partij is voorbij.
    if (!s.klaar && s.zonderPunten >= 2 * (s.spelers.length - s.gestopt.length)) sluitAf(s, null);
    if (!s.klaar) volgende(s);
    return s;
  },
  beeld: (s, speler) => ({
    spelers: s.spelers,
    bord: s.bord,
    rek: s.rekken[speler] ?? [],
    zak: s.zak.length,
    scores: s.spelers.map((p) => s.scores[p]),
    gestopt: s.gestopt,
    beurt: s.klaar ? null : s.spelers[s.beurt],
    historie: s.historie.slice(-40),
    klaar: s.klaar,
  }),
  aanZet: (s) => (s.klaar ? [] : [s.spelers[s.beurt]]),
  beurtSleutel: (s) => String(s.historie.length),
  uitslag: (s): Uitslag | null =>
    s.klaar
      ? s.spelers.map((p) => ({ speler: p, score: s.scores[p], g: s.gestopt.includes(p) })).sort((a, b) => Number(a.g) - Number(b.g) || b.score - a.score).map(({ speler, score }) => ({ speler, score }))
      : null,
};
