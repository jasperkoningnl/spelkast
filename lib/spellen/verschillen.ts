import PUZZELS from "@/data/verschillen.json";
import { Spelfout } from "../fout";
import type { Verschil } from "../beelden";
import type { Dagspel } from "./soorten";

// Zoek de verschillen: twee keer hetzelfde beeld, op vijf plekken bewerkt. Drie keer mis en je ronde is voorbij.
export type VerschilBron = { id: string; beeld: string; rand: [number, number, number, number] | null; titel: string; maker: string; jaar: string; verhouding: number; verschillen: Verschil[] };
export const VERSCHILLEN = PUZZELS as VerschilBron[];
// Een ruime schatting zoals 1700-1842 zegt weinig; die laten we weg.
const netJaar = (j: string) => { const [a, b] = j.split("-").map(Number); return !b ? j : b - a <= 10 ? j : ""; };
export const LEVENS = 3, HINTS = 2, MARGE = 0.025;

export type VerschilPuzzel = { id: string; beelden: [string, string]; titel: string; maker: string; jaar: string; verhouding: number; plekken: { x: number; y: number; w: number; h: number }[] };
export type VerschilZet = { t: "tik"; x: number; y: number } | { t: "hint" };

/** Welke plek raakt deze tik, of -1. */
export const raakt = (p: VerschilPuzzel, x: number, y: number, al: Set<number>) =>
  p.plekken.findIndex((b, i) => !al.has(i) && x >= b.x - MARGE && x <= b.x + b.w + MARGE && y >= b.y - MARGE && y <= b.y + b.h + MARGE);

export function loop(p: VerschilPuzzel, zetten: VerschilZet[]) {
  const gevonden = new Set<number>(), hints: number[] = [];
  let mis = 0;
  for (const z of zetten) {
    if (gevonden.size === p.plekken.length || mis >= LEVENS) throw new Spelfout("Je ronde is al voorbij.");
    if (z?.t === "hint") {
      if (hints.length >= HINTS) throw new Spelfout("Je hebt al twee hints gehad.");
      const i = p.plekken.findIndex((_, k) => !gevonden.has(k) && !hints.includes(k));
      if (i >= 0) hints.push(i);
    } else if (z?.t === "tik" && Number.isFinite(z.x) && Number.isFinite(z.y)) {
      const i = raakt(p, z.x, z.y, gevonden);
      if (i >= 0) gevonden.add(i);
      else mis++;
    } else throw new Spelfout("Onbekende zet.");
  }
  return { gevonden, hints, mis };
}

export const verschillen: Dagspel<VerschilPuzzel, VerschilZet> = {
  id: "verschillen",
  naam: "Zoek de verschillen",
  voorraad: () => VERSCHILLEN.map((p) => ({ id: p.id })),
  maak: (bron) => {
    const p = VERSCHILLEN.find((x) => x.id === bron) ?? VERSCHILLEN[0];
    return { id: p.id, beelden: [`/beeld/v/${p.id}/0.jpg`, `/beeld/v/${p.id}/1.jpg`], titel: p.titel, maker: p.maker, jaar: netJaar(p.jaar), verhouding: p.verhouding, plekken: p.verschillen.map(({ x, y, w, h }) => ({ x, y, w, h })) };
  },
  oordeel: (p, zetten) => {
    const { gevonden, hints, mis } = loop(p, zetten);
    const alles = gevonden.size === p.plekken.length, op = mis >= LEVENS;
    return {
      klaar: alles || op,
      gewonnen: alles,
      punten: alles ? Math.max(30, 100 - 15 * hints.length - 10 * mis) : gevonden.size * 8,
      samenvatting: `${gevonden.size} van ${p.plekken.length} gevonden${mis ? `, ${mis} keer mis` : ""}${hints.length ? `, ${hints.length} ${hints.length === 1 ? "hint" : "hints"}` : ""}`,
      emoji: `🔍 ${gevonden.size}/${p.plekken.length} ${"❤️".repeat(LEVENS - mis)}${"🤍".repeat(mis)}`,
    };
  },
};
