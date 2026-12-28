import { QUIZ } from "@/data/quiz";
import { Spelfout } from "../fout";
import { schud } from "../rng";
import type { Duel, Uitslag } from "./soorten";

export const AANTAL = 10;
export const TIJD_MS = 20000;
const SPELING_MS = 1500; // vertraging van het netwerk telt niet mee

type Antwoord = { keuze: number; ms: number; punten: number };
export type QuizStand = {
  spelers: number[];
  vragen: { id: string; vraag: string; categorie: string; opties: string[]; juist: number; weetje?: string }[];
  antwoorden: Record<string, Antwoord[]>;
  gestart: Record<string, number | null>; // wanneer de huidige vraag verscheen
  verlopen?: number[]; // te lang niet gereageerd, eindigt onderaan
};

const klaarMet = (s: QuizStand, p: number) => s.antwoorden[p].length >= s.vragen.length;
const totaal = (s: QuizStand, p: number) => s.antwoorden[p].reduce((t, a) => t + a.punten, 0);

export const quiz: Duel<QuizStand> = {
  id: "quiz",
  naam: "Quiz",
  min: 2,
  max: 2, // alleen nog een tegen een; oudere partijen met meer spelers lopen gewoon door
  gewicht: 60,
  begin: (spelers, rng, eerder) => {
    const gezien = new Map<string, number>();
    eerder.forEach((s, k) => s.vragen.forEach((v) => gezien.set(v.id, Math.max(gezien.get(v.id) ?? 0, k + 1))));
    // Eerst vragen die niemand van deze spelers kent, daarna de langst geleden gestelde.
    const rij = schud(QUIZ, rng).sort((a, b) => (gezien.get(a.id) ?? 0) - (gezien.get(b.id) ?? 0));
    const keuze: typeof QUIZ = [];
    const perCategorie: Record<string, number> = {};
    for (const ruim of [2, 99]) {
      for (const v of rij) {
        if (keuze.length >= AANTAL) break;
        if (keuze.includes(v) || (perCategorie[v.categorie] ?? 0) >= ruim) continue;
        perCategorie[v.categorie] = (perCategorie[v.categorie] ?? 0) + 1;
        keuze.push(v);
      }
    }
    return {
      spelers,
      vragen: schud(keuze, rng).map((v) => {
        const opties = schud([v.goed, ...v.fout], rng);
        return { id: v.id, vraag: v.vraag, categorie: v.categorie, opties, juist: opties.indexOf(v.goed), weetje: v.weetje };
      }),
      antwoorden: Object.fromEntries(spelers.map((p) => [p, []])),
      gestart: Object.fromEntries(spelers.map((p) => [p, null])),
    };
  },
  zet: (oud, speler, z, nu) => {
    const s: QuizStand = structuredClone(oud);
    const mijn = s.antwoorden[speler];
    if (z.soort === "stop") {
      while (mijn.length < s.vragen.length) mijn.push({ keuze: -1, ms: TIJD_MS, punten: 0 });
      s.gestart[speler] = null;
      if (z.tijd) s.verlopen = [...(s.verlopen ?? []), speler];
      return s;
    }
    if (klaarMet(s, speler)) throw new Spelfout("Je hebt alle vragen al gehad.");
    if (z.soort === "volgende") {
      // De klok van een vraag start maar een keer, ook als je de app sluit.
      if (s.gestart[speler] === null) s.gestart[speler] = nu;
      return s;
    }
    if (z.soort === "antwoord") {
      const start = s.gestart[speler];
      if (start === null) throw new Spelfout("Deze vraag is nog niet begonnen.");
      if (Number(z.nr) !== mijn.length) throw new Spelfout("Die vraag heb je al beantwoord.");
      const ms = Math.max(0, nu - start);
      const v = s.vragen[mijn.length];
      const opTijd = ms <= TIJD_MS + SPELING_MS;
      const keuze = opTijd && Number.isInteger(z.keuze) ? Number(z.keuze) : -1;
      const goed = keuze === v.juist;
      const over = Math.max(0, 1 - Math.max(0, ms - SPELING_MS) / TIJD_MS);
      mijn.push({ keuze, ms: Math.min(ms, TIJD_MS), punten: goed ? 100 + Math.round(50 * over) : 0 });
      s.gestart[speler] = null;
      return s;
    }
    throw new Spelfout("Onbekende zet.");
  },
  beeld: (s, speler, nu) => {
    const mijn = s.antwoorden[speler];
    const klaar = klaarMet(s, speler);
    const start = s.gestart[speler];
    const laatste = mijn.length - 1;
    const v = klaar ? null : s.vragen[mijn.length];
    return {
      nr: mijn.length,
      totaal: s.vragen.length,
      tijdMs: TIJD_MS,
      punten: totaal(s, speler),
      vraag: v && start !== null ? { tekst: v.vraag, categorie: v.categorie, opties: v.opties, restMs: Math.max(0, TIJD_MS - (nu - start)) } : null,
      vorige: laatste >= 0 ? { keuze: mijn[laatste].keuze, juist: s.vragen[laatste].juist, punten: mijn[laatste].punten, weetje: s.vragen[laatste].weetje ?? null } : null,
      spelers: s.spelers.map((p) => ({ id: p, beantwoord: s.antwoorden[p].length, punten: klaar && klaarMet(s, p) ? totaal(s, p) : null })),
      // Het overzicht komt pas als je zelf klaar bent.
      overzicht: klaar
        ? s.vragen.map((q, i) => ({
            vraag: q.vraag,
            opties: q.opties,
            juist: q.juist,
            weetje: q.weetje ?? null,
            keuzes: s.spelers.map((p) => (klaarMet(s, p) ? s.antwoorden[p][i].keuze : -2)),
          }))
        : null,
    };
  },
  begonnen: (s, p) => s.antwoorden[p].length > 0 || s.gestart[p] !== null,
  zonder: (s, p) => ({ ...s, spelers: s.spelers.filter((x) => x !== p) }),
  aanZet: (s) => s.spelers.filter((p) => !klaarMet(s, p)),
  beurtSleutel: () => "start",
  uitslag: (s): Uitslag | null =>
    s.spelers.every((p) => klaarMet(s, p)) ? s.spelers.map((p) => ({ speler: p, score: totaal(s, p), uit: !!s.verlopen?.includes(p) })).sort((a, b) => Number(a.uit) - Number(b.uit) || b.score - a.score) : null,
};
