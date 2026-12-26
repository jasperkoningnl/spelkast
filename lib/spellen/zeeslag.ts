import { Spelfout } from "../fout";
import { schud } from "../rng";
import type { Duel, Uitslag } from "./soorten";
import { keurVloot, TREFFERS, ZN } from "./zeeslag-regels";

export type ZeeslagStand = {
  spelers: number[];
  vloot: Record<string, number[][] | null>;
  salvos: { speler: number; cellen: number[] }[];
  beurt: number; // index in spelers
  gestopt: number | null;
};
const ander = (s: ZeeslagStand, p: number) => s.spelers.find((x) => x !== p)!;
const schoten = (s: ZeeslagStand, p: number) => s.salvos.filter((x) => x.speler === p).flatMap((x) => x.cellen);
const raak = (s: ZeeslagStand, p: number) => { const v = s.vloot[ander(s, p)]?.flat() ?? []; return schoten(s, p).filter((i) => v.includes(i)); };
const opgesteld = (s: ZeeslagStand) => s.spelers.every((p) => s.vloot[p]);
const winnaar = (s: ZeeslagStand) => (s.gestopt !== null ? ander(s, s.gestopt) : opgesteld(s) ? (s.spelers.find((p) => raak(s, p).length === TREFFERS) ?? null) : null);
// Wie begint heeft voordeel, daarom is de allereerste beurt een schot korter.
export const aantalSchoten = (s: ZeeslagStand) => (s.salvos.length ? 3 : 2);

export const zeeslag: Duel<ZeeslagStand> = {
  id: "zeeslag",
  naam: "Zeeslag",
  min: 2,
  max: 2,
  gewicht: 80,
  begin: (spelers, rng) => ({ spelers: schud(spelers, rng), vloot: Object.fromEntries(spelers.map((p) => [p, null])), salvos: [], beurt: 0, gestopt: null }),
  zet: (oud, speler, z) => {
    const s: ZeeslagStand = structuredClone(oud);
    if (z.soort === "stop") return { ...s, gestopt: speler };
    if (z.soort === "vloot") {
      if (s.vloot[speler]) throw new Spelfout("Je vloot ligt al klaar.");
      s.vloot[speler] = keurVloot(z.schepen);
      return s;
    }
    if (z.soort !== "vuur") throw new Spelfout("Onbekende zet.");
    if (!opgesteld(s)) throw new Spelfout("Nog niet alle schepen liggen klaar.");
    if (s.spelers[s.beurt] !== speler) throw new Spelfout("Je bent niet aan de beurt.");
    const cellen = Array.isArray(z.cellen) ? z.cellen.map(Number) : [];
    const n = aantalSchoten(s), al = schoten(s, speler);
    if (cellen.length !== n || new Set(cellen).size !== n) throw new Spelfout(`Kies ${n} vakken.`);
    if (cellen.some((i) => !Number.isInteger(i) || i < 0 || i >= ZN * ZN || al.includes(i))) throw new Spelfout("Daar heb je al geschoten.");
    s.salvos.push({ speler, cellen });
    s.beurt = 1 - s.beurt;
    return s;
  },
  beeld: (s, speler) => {
    const a = ander(s, speler), klaar = winnaar(s) !== null;
    const zijn = s.vloot[a] ?? [], mijn = schoten(s, speler);
    const laatste = (p: number) => s.salvos.filter((x) => x.speler === p).at(-1)?.cellen ?? [];
    return {
      ander: a,
      opgesteld: s.spelers.map((p) => !!s.vloot[p]).every(Boolean),
      mijnVloot: s.vloot[speler],
      schoten: aantalSchoten(s),
      // Wat ik op zijn zee heb gedaan. Schepen zie je pas als ze gezonken zijn.
      raak: raak(s, speler),
      mis: mijn.filter((i) => !zijn.flat().includes(i)),
      gezonken: zijn.map((b) => (klaar || b.every((i) => mijn.includes(i)) ? b : null)),
      zijnRaak: raak(s, a),
      zijnMis: schoten(s, a).filter((i) => !(s.vloot[speler] ?? []).flat().includes(i)),
      mijnLaatste: laatste(speler),
      zijnLaatste: laatste(a),
      gestopt: s.gestopt,
    };
  },
  begonnen: (s, p) => !!s.vloot[p],
  aanZet: (s) => (winnaar(s) !== null ? [] : opgesteld(s) ? [s.spelers[s.beurt]] : s.spelers.filter((p) => !s.vloot[p])),
  beurtSleutel: (s) => (opgesteld(s) ? String(s.salvos.length) : "vloot"),
  uitslag: (s): Uitslag | null => {
    const w = winnaar(s);
    return w === null ? null : [{ speler: w, score: TREFFERS }, { speler: ander(s, w), score: Math.min(TREFFERS - 1, raak(s, ander(s, w)).length) }];
  },
};
