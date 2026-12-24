import { VERBANDEN } from "@/data/verbanden";
import { Spelfout } from "../fout";
import { maakRng, schud } from "../rng";
import type { Dagspel } from "./soorten";

type Groep = { titel: string; niveau: number; woorden: string[] };
export type VerbandenPuzzel = { groepen: Groep[]; tegels: string[]; valkuil: string };
export const MAX_FOUTEN = 4;
const VAKJE = ["", "🟨", "🟩", "🟦", "🟪"];
const gelijk = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));

export const verbanden: Dagspel<VerbandenPuzzel, string[]> = {
  id: "verbanden",
  naam: "Verbanden",
  voorraad: () => VERBANDEN.map(({ id, datums }) => ({ id, datums })),
  maak: (bron, dag) => {
    const p = VERBANDEN.find((x) => x.id === bron)!;
    const groepen = p.groepen.map((g, i) => ({ titel: g.titel, niveau: i + 1, woorden: [...g.woorden] }));
    return { groepen, tegels: schud(groepen.flatMap((g) => g.woorden), maakRng(`verbanden-${dag}`)), valkuil: p.valkuil };
  },
  oordeel: (p, zetten) => {
    let fouten = 0;
    const gevonden = new Set<Groep>();
    for (const z of zetten) {
      if (!Array.isArray(z) || new Set(z).size !== 4 || z.some((w) => !p.tegels.includes(w))) throw new Spelfout("Kies vier woorden.");
      if (fouten >= MAX_FOUTEN || gevonden.size === 4) throw new Spelfout("Het spel was al klaar.");
      const raak = p.groepen.find((g) => gelijk(g.woorden, z));
      if (raak) gevonden.add(raak);
      else fouten++;
    }
    const gewonnen = gevonden.size === 4;
    return {
      klaar: gewonnen || fouten >= MAX_FOUTEN,
      gewonnen,
      punten: gewonnen ? 100 - 12 * fouten : 10 + 10 * gevonden.size,
      samenvatting: gewonnen ? (fouten === 0 ? "foutloos" : `${fouten} ${fouten === 1 ? "fout" : "fouten"}`) : `${gevonden.size} van 4`,
      emoji: zetten.map((z) => z.map((w) => VAKJE[p.groepen.find((g) => g.woorden.includes(w))!.niveau]).join("")).join("\n"),
    };
  },
};
