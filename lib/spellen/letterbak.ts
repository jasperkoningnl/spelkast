import { Spelfout } from "../fout";
import type { Rng } from "../rng";
import { isWoord, woordenboek } from "../woordenboek";
import { DUUR, LN, MIN_LENGTE, waarde, zoekPad } from "./letterbak-regels";
import type { Duel, Uitslag } from "./soorten";

export type LetterbakStand = {
  spelers: number[];
  letters: string[];
  mogelijk: number; // hoeveel woorden er in het raster zitten
  langste: string[]; // de langste woorden, voor na afloop
  start: Record<string, number | null>;
  woorden: Record<string, string[]>;
  klaar: Record<string, boolean>;
  gestopt: number | null;
};

// Letters naar hoe vaak ze in het Nederlands voorkomen. Q, X en Y doen niet mee.
const KANS: [string, number][] = [["e", 17], ["n", 9], ["a", 8], ["t", 6.5], ["i", 6.5], ["r", 6.4], ["o", 6], ["d", 5.5], ["s", 4], ["l", 4], ["g", 3.2], ["v", 2.6], ["h", 2.4], ["k", 2.6], ["m", 2.4], ["u", 2.2], ["b", 1.8], ["p", 1.8], ["w", 1.6], ["j", 1.3], ["z", 1.3], ["c", 0.9], ["f", 0.9]];
const TOTAAL = KANS.reduce((t, [, k]) => t + k, 0);
const KLINKERS = new Set(["a", "e", "i", "o", "u"]);
const trek = (rng: Rng) => { let x = rng() * TOTAAL; for (const [l, k] of KANS) if ((x -= k) < 0) return l; return "e"; };

let lijst: string[] | null = null;
const woorden = () => (lijst ??= [...woordenboek()].filter((w) => w.length >= MIN_LENGTE && w.length <= LN * LN && /^[a-z]+$/.test(w)));

/** Alle woorden die in dit raster te vinden zijn. */
export function alleWoorden(letters: string[]): string[] {
  const er = new Map<string, number>();
  for (const l of letters) er.set(l, (er.get(l) ?? 0) + 1);
  return woorden().filter((w) => {
    const nodig = new Map<string, number>();
    for (const l of w) { const n = (nodig.get(l) ?? 0) + 1; if (n > (er.get(l) ?? 0)) return false; nodig.set(l, n); }
    return zoekPad(letters, w) !== null;
  });
}

export function maakRaster(rng: Rng): { letters: string[]; alle: string[] } {
  let beste: { letters: string[]; alle: string[] } | null = null;
  // Tot twaalf bruikbare rasters bekijken; een raster met te weinig verschillende letters speelt saai.
  for (let poging = 0, bekeken = 0; bekeken < 12 && (poging < 400 || !beste); poging++) {
    const letters = Array.from({ length: LN * LN }, () => trek(rng));
    const klinkers = letters.filter((l) => KLINKERS.has(l)).length;
    if (klinkers < 5 || klinkers > 8 || new Set(letters).size < 10 || letters.some((l) => letters.filter((x) => x === l).length > 3)) continue;
    bekeken++;
    const alle = alleWoorden(letters);
    if (!beste || alle.length > beste.alle.length) beste = { letters, alle };
    if (alle.length >= 60) break;
  }
  return beste!;
}

const ander = (s: LetterbakStand, p: number) => s.spelers.find((x) => x !== p)!;
const gedaan = (s: LetterbakStand) => s.gestopt !== null || s.spelers.every((p) => s.klaar[p]);
const tijdOm = (s: LetterbakStand, p: number, nu: number) => s.start[p] !== null && nu > s.start[p]! + DUUR + 5000;
// Woorden die jullie allebei vonden, tellen niet.
const score = (s: LetterbakStand, p: number) => s.woorden[p].filter((w) => !s.woorden[ander(s, p)].includes(w)).reduce((t, w) => t + waarde(w), 0);

export const letterbak: Duel<LetterbakStand> = {
  id: "letterbak",
  naam: "Letterbak",
  min: 2,
  max: 2,
  gewicht: 70,
  begin: (spelers, rng) => {
    const { letters, alle } = maakRaster(rng);
    const per = <T,>(x: T): Record<string, T> => Object.fromEntries(spelers.map((p) => [p, structuredClone(x)]));
    return { spelers, letters, mogelijk: alle.length, langste: [...alle].sort((a, b) => b.length - a.length || a.localeCompare(b)).slice(0, 12), start: per<number | null>(null), woorden: per<string[]>([]), klaar: per(false), gestopt: null };
  },
  zet: (oud, speler, z, nu) => {
    if (gedaan(oud)) throw new Spelfout("Deze partij is afgelopen.");
    const s: LetterbakStand = structuredClone(oud);
    if (z.soort === "stop") return { ...s, gestopt: speler };
    if (s.klaar[speler]) throw new Spelfout("Jouw ronde is al klaar.");
    if (z.soort === "start") { s.start[speler] ??= nu; return s; }
    if (s.start[speler] === null) throw new Spelfout("Je bent nog niet begonnen.");
    if (z.soort === "klaar") { s.klaar[speler] = true; return s; }
    if (z.soort !== "woord") throw new Spelfout("Onbekende zet.");
    if (tijdOm(s, speler, nu)) throw new Spelfout("De tijd is om.");
    const w = String(z.w ?? "").toLowerCase();
    if (w.length < MIN_LENGTE) throw new Spelfout(`Een woord heeft minstens ${MIN_LENGTE} letters.`);
    if (s.woorden[speler].includes(w)) throw new Spelfout("Dat woord had je al.");
    if (!zoekPad(s.letters, w)) throw new Spelfout("Dat woord ligt niet in de letterbak.");
    if (!isWoord(w)) throw new Spelfout("Dit woord staat niet in de lijst.");
    s.woorden[speler].push(w);
    return s;
  },
  beeld: (s, speler, nu) => {
    const a = ander(s, speler), af = gedaan(s);
    return {
      ander: a,
      letters: s.letters,
      duur: DUUR,
      begonnen: s.start[speler] !== null,
      rest: s.start[speler] === null ? DUUR : Math.max(0, s.start[speler]! + DUUR - nu),
      klaar: s.klaar[speler],
      anderKlaar: s.klaar[a],
      woorden: s.woorden[speler],
      // Wat de ander vond, zie je pas als jullie allebei klaar zijn.
      zijn: af ? s.woorden[a] : null,
      punten: af ? Object.fromEntries(s.spelers.map((p) => [p, score(s, p)])) : null,
      mogelijk: s.mogelijk,
      langste: af ? s.langste : null,
      gestopt: s.gestopt,
    };
  },
  begonnen: (s, p) => s.start[p] !== null,
  aanZet: (s) => (gedaan(s) ? [] : s.spelers.filter((p) => !s.klaar[p])),
  beurtSleutel: (s, p) => (s.klaar[p] ? "klaar" : "open"),
  uitslag: (s): Uitslag | null => {
    if (!gedaan(s)) return null;
    if (s.gestopt !== null) { const w = ander(s, s.gestopt); return [{ speler: w, score: Math.max(score(s, w), score(s, s.gestopt) + 1) }, { speler: s.gestopt, score: score(s, s.gestopt) }]; }
    return s.spelers.map((speler) => ({ speler, score: score(s, speler) })).sort((a, b) => b.score - a.score);
  },
};
