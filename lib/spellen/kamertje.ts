import { Spelfout } from "../fout";
import { schud } from "../rng";
import { KN, LIJNTAL, naast, randen } from "./kamertje-regels";
import type { Duel, Uitslag } from "./soorten";

export type KamertjeStand = {
  spelers: number[];
  strepen: (number | null)[]; // wie de lijn zette (index in spelers)
  kamers: (number | null)[]; // van wie het kamertje is
  beurt: number;
  laatste: number[]; // de strepen van de laatste beurt
  laatsteVan: number | null; // van wie die beurt was
  gestopt: number | null;
  aantal: number;
};
const ander = (s: KamertjeStand, p: number) => s.spelers.find((x) => x !== p)!;
const klaar = (s: KamertjeStand) => s.gestopt !== null || s.kamers.every((k) => k !== null);
const tel = (s: KamertjeStand, i: number) => s.kamers.filter((k) => k === i).length;

export const kamertje: Duel<KamertjeStand> = {
  id: "kamertje",
  naam: "Kamertje verhuren",
  min: 2,
  max: 2,
  gewicht: 70,
  begin: (spelers, rng, eerder) => {
    const vorige = eerder.filter((e) => spelers.every((p) => e.spelers.includes(p))).at(-1);
    return { spelers: vorige ? [...vorige.spelers].reverse() : schud(spelers, rng), strepen: Array(LIJNTAL).fill(null), kamers: Array(KN * KN).fill(null), beurt: 0, laatste: [], laatsteVan: null, gestopt: null, aantal: 0 };
  },
  zet: (oud, speler, z) => {
    if (klaar(oud)) throw new Spelfout("Deze partij is afgelopen.");
    if (z.soort === "stop") return { ...oud, gestopt: speler };
    if (z.soort !== "zet") throw new Spelfout("Onbekende zet.");
    if (oud.spelers[oud.beurt] !== speler) throw new Spelfout("Je bent niet aan de beurt.");
    const l = Number(z.l);
    if (!Number.isInteger(l) || l < 0 || l >= LIJNTAL || oud.strepen[l] !== null) throw new Spelfout("Die lijn kan niet.");
    const s: KamertjeStand = structuredClone(oud);
    s.strepen[l] = s.beurt;
    // Wie aan het begin van zijn beurt staat, begint een nieuwe reeks strepen.
    if (oud.laatsteVan !== s.beurt) s.laatste = [];
    s.laatste.push(l);
    s.aantal++;
    let dicht = 0;
    for (const k of naast(l)) if (s.kamers[k] === null && randen(k).every((x) => s.strepen[x] !== null)) { s.kamers[k] = s.beurt; dicht++; }
    s.laatsteVan = s.beurt;
    // Wie een kamertje dichtmaakt, mag nog een keer.
    if (!dicht) s.beurt = 1 - s.beurt;
    return s;
  },
  beeld: (s, speler) => ({
    spelers: s.spelers,
    ik: s.spelers.indexOf(speler),
    strepen: s.strepen,
    kamers: s.kamers,
    beurt: s.beurt,
    laatste: s.laatste,
    laatsteVan: s.laatsteVan,
    stand: s.spelers.map((_, i) => tel(s, i)),
    gestopt: s.gestopt,
  }),
  begonnen: (s, speler) => s.strepen.includes(s.spelers.indexOf(speler)),
  aanZet: (s) => (klaar(s) ? [] : [s.spelers[s.beurt]]),
  beurtSleutel: (s) => `${s.aantal}:${s.beurt}`,
  uitslag: (s): Uitslag | null => {
    if (!klaar(s)) return null;
    if (s.gestopt !== null) return [{ speler: ander(s, s.gestopt), score: Math.max(tel(s, s.spelers.indexOf(ander(s, s.gestopt))), 1 + tel(s, s.spelers.indexOf(s.gestopt))) }, { speler: s.gestopt, score: tel(s, s.spelers.indexOf(s.gestopt)) }];
    return s.spelers.map((speler, i) => ({ speler, score: tel(s, i) })).sort((a, b) => b.score - a.score);
  },
};

