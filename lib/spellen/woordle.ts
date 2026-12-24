import { WOORDLE } from "@/data/woordle";
import { Spelfout } from "../fout";
import { isWoord } from "../woordenboek";
import type { Dagspel } from "./soorten";

export type Kleur = "goed" | "plek" | "fout";
export const MAX = 6;
const PUNTEN = [100, 100, 90, 80, 70, 60];
const VAKJE: Record<Kleur, string> = { goed: "🟩", plek: "🟨", fout: "⬜" };

export function beoordeel(gok: string, antwoord: string): Kleur[] {
  const res: Kleur[] = Array(5).fill("fout");
  const rest: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (gok[i] === antwoord[i]) res[i] = "goed";
    else rest[antwoord[i]] = (rest[antwoord[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] !== "goed" && rest[gok[i]] > 0) {
      res[i] = "plek";
      rest[gok[i]]--;
    }
  }
  return res;
}

export const woordle: Dagspel<{ antwoord: string }, string> = {
  id: "woordle",
  naam: "Woordle",
  voorraad: () => WOORDLE.map((id) => ({ id })),
  maak: (bron) => ({ antwoord: bron }),
  oordeel: ({ antwoord }, zetten) => {
    zetten.forEach((z, i) => {
      if (typeof z !== "string" || !/^[a-z]{5}$/.test(z)) throw new Spelfout("Een gok heeft vijf letters.");
      if (!isWoord(z) && z !== antwoord) throw new Spelfout("Dit woord staat niet in de lijst.");
      if (i >= MAX || (i > 0 && zetten[i - 1] === antwoord)) throw new Spelfout("Het spel was al klaar.");
    });
    const gewonnen = zetten[zetten.length - 1] === antwoord;
    return {
      klaar: gewonnen || zetten.length >= MAX,
      gewonnen,
      punten: gewonnen ? PUNTEN[zetten.length - 1] : 20,
      samenvatting: gewonnen ? `${zetten.length}/${MAX}` : `X/${MAX}`,
      emoji: zetten.map((z) => beoordeel(z, antwoord).map((k) => VAKJE[k]).join("")).join("\n"),
    };
  },
};
