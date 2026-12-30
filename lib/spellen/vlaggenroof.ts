import { Spelfout } from "../fout";
import { schud } from "../rng";
import type { Duel, Uitslag } from "./soorten";
import { eigenVak, gevecht, LEGER, MEER, stappen, type Stuk, VLAG } from "./vlaggenroof-regels";

type Botsing = { aanvaller: number; verdediger: number; uitkomst: "a" | "v" | "=" }; // rangen
export type VlagStand = {
  spelers: number[]; // de eerste staat onderaan en zet als eerste
  stukken: Stuk[];
  klaar: [boolean, boolean];
  weg: { zij: 0 | 1; r: number }[];
  aantal: number;
  laatste: { van: number; naar: number; zij: 0 | 1; botsing: Botsing | null } | null;
  einde: { winnaar: number | null; hoe: string } | null;
};

const MAX_ZETTEN = 600;
const ander = (s: VlagStand, p: number) => s.spelers.find((x) => x !== p)!;
const zijVan = (s: VlagStand, p: number) => s.spelers.indexOf(p) as 0 | 1;
const aanDeBeurt = (s: VlagStand) => (s.aantal % 2) as 0 | 1;
const op = (s: VlagStand, v: number) => s.stukken.find((p) => p.v === v);

/** Alle zetten van een zij: van -> naar. */
export function zetten(s: VlagStand, zij: number): Record<number, number[]> {
  const bezet = (v: number) => op(s, v)?.zij ?? null, uit: Record<number, number[]> = {};
  for (const p of s.stukken) if (p.zij === zij) { const n = stappen(p.v, p.r, zij, bezet); if (n.length) uit[p.v] = n; }
  return uit;
}

export const vlaggenroof: Duel<VlagStand> = {
  id: "vlaggenroof",
  naam: "Vlaggenroof",
  min: 2,
  max: 2,
  gewicht: 80,
  begin: (spelers, rng, eerder) => {
    const vorige = eerder.filter((e) => spelers.every((p) => e.spelers.includes(p))).at(-1);
    return { spelers: vorige ? [...vorige.spelers].reverse() : schud(spelers, rng), stukken: [], klaar: [false, false], weg: [], aantal: 0, laatste: null, einde: null };
  },
  zet: (oud, speler, z) => {
    if (oud.einde) throw new Spelfout("Deze partij is afgelopen.");
    const zij = zijVan(oud, speler);
    if (z.soort === "stop") return { ...oud, einde: { winnaar: ander(oud, speler), hoe: z.tijd ? "de bedenktijd was om" : "opgegeven" } };
    if (z.soort === "opstelling") {
      if (oud.klaar[zij]) throw new Spelfout("Je opstelling staat al.");
      const plek = Array.isArray(z.plek) ? z.plek.map(Number) : [];
      if (plek.length !== LEGER.length || new Set(plek).size !== plek.length || !plek.every((v) => Number.isInteger(v) && eigenVak(zij, v)))
        throw new Spelfout("Zet al je stukken op je eigen twee rijen.");
      const s: VlagStand = structuredClone(oud);
      s.stukken.push(...plek.map((v, i) => ({ v, zij, r: LEGER[i] })));
      s.klaar[zij] = true;
      return s;
    }
    if (z.soort !== "zet") throw new Spelfout("Onbekende zet.");
    if (!oud.klaar[0] || !oud.klaar[1]) throw new Spelfout("Jullie zijn nog niet allebei klaar met opstellen.");
    if (aanDeBeurt(oud) !== zij) throw new Spelfout("Je bent niet aan de beurt.");
    const van = Number(z.van), naar = Number(z.naar);
    if (!(zetten(oud, zij)[van] ?? []).includes(naar)) throw new Spelfout("Die zet mag niet.");
    const s: VlagStand = structuredClone(oud);
    const a = op(s, van)!, d = op(s, naar);
    let botsing: Botsing | null = null;
    if (!d) a.v = naar;
    else {
      const uitkomst = gevecht(a.r, d.r);
      botsing = { aanvaller: a.r, verdediger: d.r, uitkomst };
      if (uitkomst !== "v") { s.stukken = s.stukken.filter((p) => p !== d); s.weg.push({ zij: d.zij, r: d.r }); }
      if (uitkomst !== "a") { s.stukken = s.stukken.filter((p) => p !== a); s.weg.push({ zij: a.zij, r: a.r }); }
      if (uitkomst === "a") a.v = naar;
      if (d.r === VLAG) s.einde = { winnaar: speler, hoe: "de vlag is veroverd" };
    }
    s.laatste = { van, naar, zij, botsing };
    s.aantal++;
    if (!s.einde) {
      const volgende = aanDeBeurt(s);
      if (!Object.keys(zetten(s, volgende)).length) s.einde = Object.keys(zetten(s, 1 - volgende)).length ? { winnaar: s.spelers[1 - volgende], hoe: "de ander kon geen stuk meer bewegen" } : { winnaar: null, hoe: "niemand kon nog bewegen" };
      else if (s.aantal >= MAX_ZETTEN) s.einde = { winnaar: null, hoe: `na ${MAX_ZETTEN} zetten` };
    }
    return s;
  },
  beeld: (s, speler) => {
    const zij = s.spelers.indexOf(speler), samen = s.klaar[0] && s.klaar[1], alles = !!s.einde;
    const winnaar = s.laatste?.botsing && s.laatste.botsing.uitkomst !== "=" ? s.laatste.naar : null;
    return {
      spelers: s.spelers,
      ik: zij,
      klaar: s.klaar,
      meer: [...MEER],
      // Stukken van de ander alleen als jullie allebei klaar zijn, en hun rang pas als de partij voorbij is.
      stukken: s.stukken.filter((p) => p.zij === zij || samen || alles).map((p) => (p.zij === zij || alles ? p : { v: p.v, zij: p.zij, r: null })),
      // Wat na de laatste botsing op het vak staat, mag iedereen zien tot de volgende zet.
      open: winnaar !== null ? { v: winnaar, r: s.laatste!.botsing!.uitkomst === "a" ? s.laatste!.botsing!.aanvaller : s.laatste!.botsing!.verdediger } : null,
      weg: s.weg,
      laatste: s.laatste,
      beurt: samen && !s.einde ? s.spelers[aanDeBeurt(s)] : null,
      mag: samen && !s.einde && aanDeBeurt(s) === zij ? zetten(s, zij) : {},
      einde: s.einde,
    };
  },
  begonnen: (s, speler) => s.klaar[s.spelers.indexOf(speler)],
  aanZet: (s) => (s.einde ? [] : !s.klaar[0] || !s.klaar[1] ? s.spelers.filter((_, i) => !s.klaar[i]) : [s.spelers[aanDeBeurt(s)]]),
  beurtSleutel: (s) => `${+s.klaar[0]}${+s.klaar[1]}-${s.aantal}`,
  uitslag: (s): Uitslag | null =>
    !s.einde ? null
      : s.einde.winnaar === null ? s.spelers.map((speler) => ({ speler, score: 1 }))
        : [{ speler: s.einde.winnaar, score: 1 }, { speler: ander(s, s.einde.winnaar), score: 0 }],
};

