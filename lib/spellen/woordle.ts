import { WOORDLE } from "@/data/woordle";
import { Spelfout } from "../fout";
import { isWoord } from "../woordenboek";
import type { Dagspel } from "./soorten";
import { beoordeel, Kleur } from "./woordle-regels";

export * from "./woordle-regels";

export const MAX = 6;
const PUNTEN = [100, 100, 90, 80, 70, 60];
const VAKJE: Record<Kleur, string> = { goed: "🟦", plek: "🟧", fout: "⬜" };

export const woordle: Dagspel<{ antwoord: string }, string> = {
  id: "woordle",
  naam: "Woordje",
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
