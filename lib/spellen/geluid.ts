import SETS from "@/data/geluiden.json";
import { Spelfout } from "../fout";
import type { Dagspel } from "./soorten";

// Raad het geluid. Vijf geluiden per dag, vier keuzes per geluid.
// Afspelen mag zo vaak als je wilt; wie sneller kiest krijgt een klein beetje meer.
export type Geluid = { id: string; opties: string[]; goed: number; titel: string; maker: string; licentie: string; bron: string };
export type GeluidSet = { id: string; geluiden: Geluid[] };
export const GELUIDSETS = SETS as GeluidSet[];

export type GeluidPuzzel = { id: string; geluiden: (Omit<Geluid, "id"> & { bestand: string })[] };
export type GeluidZet = { keuze: number; ms: number };

// 15 punten voor goed, tot 5 erbij als je binnen 4 seconden kiest, aflopend tot 0 na 20 seconden.
export const geluidPunten = (z: GeluidZet, goed: number) => {
  if (z.keuze !== goed) return 0;
  const s = Math.max(0, z.ms) / 1000;
  return 15 + Math.round(5 * Math.min(1, Math.max(0, (20 - s) / 16)));
};

export const geluid: Dagspel<GeluidPuzzel, GeluidZet> = {
  id: "geluid",
  naam: "Raad het geluid",
  voorraad: () => GELUIDSETS.map((s) => ({ id: s.id })),
  maak: (bron) => {
    const s = GELUIDSETS.find((x) => x.id === bron) ?? GELUIDSETS[0];
    return { id: s.id, geluiden: s.geluiden.map(({ id, ...g }) => ({ ...g, bestand: `/geluiden/${id}.mp3` })) };
  },
  oordeel: (p, zetten) => {
    if (zetten.length > p.geluiden.length) throw new Spelfout("Het spel was al klaar.");
    const los = zetten.map((z, i) => {
      if (!z || !Number.isInteger(z.keuze) || z.keuze < 0 || z.keuze > 3 || typeof z.ms !== "number" || !Number.isFinite(z.ms)) throw new Spelfout("Kies een van de vier antwoorden.");
      return { goed: z.keuze === p.geluiden[i].goed, punten: geluidPunten(z, p.geluiden[i].goed) };
    });
    const aantal = los.filter((x) => x.goed).length;
    const klaar = zetten.length === p.geluiden.length;
    return {
      klaar,
      gewonnen: klaar && aantal >= 3,
      punten: Math.max(5, los.reduce((t, x) => t + x.punten, 0)),
      samenvatting: `${aantal} van ${p.geluiden.length} goed`,
      emoji: los.map((x) => (x.goed ? "🟢" : "🔴")).join(""),
    };
  },
};
