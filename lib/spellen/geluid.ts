import DATA from "@/data/geluiden.json";
import { Spelfout } from "../fout";
import type { Dagspel } from "./soorten";

// Raad het geluid. Vijf geluiden per dag. Je hoort eerst 1 seconde; na een fout of overslaan
// 2, dan 4, dan 8 seconden. Je typt en kiest uit de lijst met alle antwoorden. Minder seconden is meer punten.
export const STAPPEN = [1, 2, 4, 8];
export const STAPPUNTEN = [20, 14, 9, 5];
type Bron = { id: string; antwoord: string; titel: string; maker: string; licentie: string; bron: string };
const ANTWOORDEN = (DATA.antwoorden as { nl: string; groep: number[] }[]);
export const GELUIDSETS = DATA.sets as { id: string; geluiden: Bron[] }[];

export type GeluidVraag = Omit<Bron, "id"> & { bestand: string; buren: string[] };
export type GeluidPuzzel = { id: string; lijst: string[]; geluiden: GeluidVraag[] };

/** Zonder lidwoord en hoofdletters, om op te zoeken en te vergelijken. */
export const kaal = (t: string) => t.toLowerCase().replace(/^(een|de|het) /, "").trim();

/** Wat de zetten per geluid betekenen. Een zet is een antwoord uit de lijst, of leeg om over te slaan. */
export function verloop(p: GeluidPuzzel, zetten: string[]) {
  const per: { pogingen: string[]; goed: boolean; klaar: boolean }[] = [];
  let i = 0;
  for (const g of p.geluiden) {
    const pogingen: string[] = [];
    let goed = false;
    while (i < zetten.length && pogingen.length < STAPPEN.length && !goed) {
      pogingen.push(zetten[i]);
      goed = zetten[i] === g.antwoord;
      i++;
    }
    per.push({ pogingen, goed, klaar: goed || pogingen.length === STAPPEN.length });
    if (!per[per.length - 1].klaar) break;
  }
  return { per, over: zetten.length - i };
}
export const geluidPunten = (x: { pogingen: string[]; goed: boolean }) => (x.goed ? STAPPUNTEN[x.pogingen.length - 1] : 0);

export const geluid: Dagspel<GeluidPuzzel, string> = {
  id: "geluid",
  naam: "Raad het geluid",
  voorraad: () => GELUIDSETS.map((s) => ({ id: s.id })),
  maak: (bron) => {
    const s = GELUIDSETS.find((x) => x.id === bron) ?? GELUIDSETS[0];
    const groep = new Map(ANTWOORDEN.map((a) => [a.nl, a.groep]));
    return {
      id: s.id,
      lijst: ANTWOORDEN.map((a) => a.nl),
      geluiden: s.geluiden.map(({ id, ...g }) => {
        const mijn = groep.get(g.antwoord) ?? [];
        return { ...g, bestand: `/geluiden/${id}.mp3`, buren: ANTWOORDEN.filter((a) => a.nl !== g.antwoord && a.groep.some((x) => mijn.includes(x))).map((a) => a.nl) };
      }),
    };
  },
  oordeel: (p, zetten) => {
    const lijst = new Set(p.lijst);
    for (const z of zetten) if (typeof z !== "string" || (z !== "" && !lijst.has(z))) throw new Spelfout("Kies een antwoord uit de lijst.");
    const { per, over } = verloop(p, zetten);
    if (over > 0) throw new Spelfout("Het spel was al klaar.");
    const klaar = per.length === p.geluiden.length && per.every((x) => x.klaar);
    const af = per.filter((x) => x.klaar), aantal = af.filter((x) => x.goed).length;
    return {
      klaar,
      gewonnen: klaar && aantal >= 3,
      punten: Math.max(5, af.reduce((t, x) => t + geluidPunten(x), 0)),
      samenvatting: `${aantal} van ${p.geluiden.length} goed`,
      emoji: af.map((x) => (x.goed ? ["1️⃣", "2️⃣", "3️⃣", "4️⃣"][x.pogingen.length - 1] : "❌")).join(""),
    };
  },
};
