import { Spelfout } from "../fout";
import { schud } from "../rng";
import { isWoord } from "../woordenboek";
import { berekenLeg, INDELING, N, REK, STENEN, WAARDE } from "./scrabble-regels";
import type { Duel, Rng, Uitslag } from "./soorten";

export * from "./scrabble-regels";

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
  indeling?: number; // ontbreekt bij partijen van voor 1.4.0: die houden het oude bord
};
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
  naam: "Woordbouwer",
  min: 2,
  max: 2, // alleen nog een tegen een; oudere partijen met meer spelers lopen gewoon door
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
      indeling: INDELING,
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
      const { woorden, punten } = berekenLeg(s.bord, tegels, s.indeling ?? 1);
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
    indeling: s.indeling ?? 1,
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
  begonnen: (s, speler) => s.historie.some((h) => h.speler === speler),
  zonder: (oud, speler, rng) => {
    const s: ScrabbleStand = structuredClone(oud), k = s.spelers.indexOf(speler);
    s.zak = schud([...s.zak, ...s.rekken[speler]], rng);
    delete s.rekken[speler];
    delete s.scores[speler];
    s.spelers = s.spelers.filter((p) => p !== speler);
    if (k < s.beurt) s.beurt--;
    s.beurt %= s.spelers.length;
    if (s.spelers.length - s.gestopt.length < 2) s.klaar = true;
    else if (s.gestopt.includes(s.spelers[s.beurt])) volgende(s);
    return s;
  },
  aanZet: (s) => (s.klaar ? [] : [s.spelers[s.beurt]]),
  beurtSleutel: (s) => String(s.historie.length),
  uitslag: (s): Uitslag | null =>
    s.klaar
      ? s.spelers.map((p) => ({ speler: p, score: s.scores[p], g: s.gestopt.includes(p) })).sort((a, b) => Number(a.g) - Number(b.g) || b.score - a.score).map(({ speler, score, g }) => ({ speler, score, uit: g }))
      : null,
};
