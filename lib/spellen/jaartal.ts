import SETS from "@/data/jaartallen.json";
import { Spelfout } from "../fout";
import type { Dagspel } from "./soorten";

// Wanneer was dit? Vijf oude foto's; raad bij elke het jaartal.
export type JaarFoto = { id: string; beeld: string; rand: [number, number, number, number] | null; titel: string; maker: string; jaar: number; bron: string };
export type JaarSet = { id: string; fotos: JaarFoto[] };
export const JAARSETS = SETS as JaarSet[];
export const VANAF = 1850, TOT = 2000;

export type JaarPuzzel = { id: string; fotos: { beeld: string; titel: string; maker: string; jaar: number; bron: string }[] };
export const jaarPunten = (gok: number, jaar: number) => Math.round(100 * Math.exp(-Math.abs(gok - jaar) / 12));

export const jaartal: Dagspel<JaarPuzzel, number> = {
  id: "jaartal",
  naam: "Wanneer was dit?",
  voorraad: () => JAARSETS.map((s) => ({ id: s.id })),
  maak: (bron) => {
    const s = JAARSETS.find((x) => x.id === bron) ?? JAARSETS[0];
    return { id: s.id, fotos: s.fotos.map((f) => ({ beeld: `/beeld/j/${f.id}.jpg`, titel: f.titel, maker: f.maker, jaar: f.jaar, bron: f.bron })) };
  },
  oordeel: (p, zetten) => {
    if (zetten.length > p.fotos.length) throw new Spelfout("Het spel was al klaar.");
    const los = zetten.map((z, i) => {
      if (!Number.isInteger(z) || z < VANAF || z > TOT) throw new Spelfout(`Kies een jaar tussen ${VANAF} en ${TOT}.`);
      return { mis: Math.abs(z - p.fotos[i].jaar), punten: jaarPunten(z, p.fotos[i].jaar) };
    });
    const punten = Math.round(los.reduce((t, x) => t + x.punten, 0) / p.fotos.length);
    const klaar = zetten.length === p.fotos.length;
    return {
      klaar,
      gewonnen: klaar && punten >= 40,
      punten: Math.max(5, punten),
      samenvatting: `gemiddeld ${Math.round(los.reduce((t, x) => t + x.mis, 0) / Math.max(1, los.length))} jaar ernaast`,
      emoji: los.map((x) => (x.mis <= 2 ? "🟢" : x.mis <= 8 ? "🟡" : x.mis <= 20 ? "🟠" : "🔴")).join(""),
    };
  },
};
