import { TOP5, Top5Vraag } from "@/data/top5";
import { Spelfout } from "../fout";
import { maakRng, schud } from "../rng";
import type { Dagspel } from "./soorten";

export type Top5Puzzel = Omit<Top5Vraag, "id" | "datums"> & { opties: string[] };
export const MAX_POGINGEN = 5;
const PUNTEN = [100, 88, 76, 64, 52];

export const top5: Dagspel<Top5Puzzel, string[]> = {
  id: "top5",
  naam: "Top 5",
  voorraad: () => TOP5.map(({ id, datums }) => ({ id, datums })),
  maak: (bron, dag) => {
    const { id: _id, datums: _d, ...v } = TOP5.find((x) => x.id === bron)!;
    return { ...v, opties: schud([...v.top, ...v.buiten].map((o) => o.naam), maakRng(`top5-${dag}`)) };
  },
  oordeel: (p, zetten) => {
    const juist = p.top.map((o) => o.naam);
    const goed = (z: string[]) => z.every((n, i) => n === juist[i]);
    zetten.forEach((z, i) => {
      if (!Array.isArray(z) || z.length !== 5 || new Set(z).size !== 5 || z.some((n) => !p.opties.includes(n))) throw new Spelfout("Kies vijf antwoorden.");
      if (i >= MAX_POGINGEN || (i > 0 && goed(zetten[i - 1]))) throw new Spelfout("Het spel was al klaar.");
    });
    const laatste = zetten[zetten.length - 1];
    const gewonnen = !!laatste && goed(laatste);
    const aantal = laatste ? laatste.filter((n, i) => n === juist[i]).length : 0;
    return {
      klaar: gewonnen || zetten.length >= MAX_POGINGEN,
      gewonnen,
      punten: gewonnen ? PUNTEN[zetten.length - 1] : 5 + 5 * aantal,
      samenvatting: gewonnen ? `${zetten.length}/${MAX_POGINGEN}` : `X/${MAX_POGINGEN}`,
      emoji: zetten.map((z) => z.map((n, i) => (n === juist[i] ? "🟩" : juist.includes(n) ? "🟨" : "⬜")).join("")).join("\n"),
    };
  },
};
