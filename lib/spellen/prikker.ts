import { KaartId, Plaats, PLAATSEN } from "@/data/plaatsen";
import { Spelfout } from "../fout";
import { maakRng, schud } from "../rng";
import { afstand, GEWICHT, kmTekst, prikPunten, type Regio } from "./kaart-regels";
import type { Dagspel } from "./soorten";

export type PrikPuzzel = { kaart: KaartId; regio?: Regio; plaatsen: { naam: string; wat: string; lat: number; lon: number }[] };
const KAARTEN: KaartId[] = ["nl", "europa", "nl", "wereld"];
const NIVEAUS = [1, 2, 2, 3, 3];
// De wereldkaart komt om de vier dagen; dan om de beurt de hele wereld en een werelddeel, waar de kaart op begint.
const VER = ["wereld", "afrika", "amerika", "azie"] as const;
export const REGIOS: Record<(typeof VER)[number], Regio | null> = {
  wereld: null,
  afrika: { naam: "Afrika", vak: [-26, -38, 60, 38] },
  amerika: { naam: "Amerika", vak: [-168, -56, -30, 72] },
  azie: { naam: "Azië en Oceanië", vak: [26, -48, 180, 62] },
};

// Elke kaart is een stapel per niveau. Pas als een stapel op is, wordt hij opnieuw geschud.
export function maakPrikker(dag: string): PrikPuzzel {
  const n = Math.round(Date.parse(`${dag}T00:00:00Z`) / 86400000);
  const kaart = KAARTEN[n % 4];
  const ver = kaart === "wereld" ? VER[Math.floor(n / 4) % VER.length] : "wereld";
  // Hoe vaak deze kaart (of dit werelddeel) al aan de beurt was.
  const keer = kaart === "nl" ? Math.floor(n / 2) : kaart === "europa" ? Math.floor(n / 4) : ver === "wereld" ? Math.floor(n / 4) : Math.floor(n / 16);
  const sleutel = kaart === "wereld" && ver !== "wereld" ? ver : kaart;
  const plaatsen = NIVEAUS.map((niveau, i) => {
    const groep = PLAATSEN[kaart].filter((p) => p[3] === niveau && (ver === "wereld" || p[5] === ver));
    const perDag = NIVEAUS.filter((x) => x === niveau).length;
    const k = keer * perDag + NIVEAUS.slice(0, i).filter((x) => x === niveau).length;
    return schud(groep, maakRng(`prikker-${sleutel}-${niveau}-${Math.floor(k / groep.length)}`))[k % groep.length] as Plaats;
  });
  const regio = REGIOS[ver];
  return { kaart, ...(regio ? { regio } : {}), plaatsen: plaatsen.map(([naam, lat, lon, , wat]) => ({ naam, wat, lat, lon })) };
}

export const prikker: Dagspel<PrikPuzzel, [number, number]> = {
  id: "prikker",
  naam: "Prikker",
  eindeloos: true,
  voorraad: () => [],
  maak: (_bron, dag) => maakPrikker(dag),
  oordeel: (p, zetten) => {
    if (zetten.length > p.plaatsen.length) throw new Spelfout("Het spel was al klaar.");
    const km = zetten.map((z, i) => {
      if (!Array.isArray(z) || z.length !== 2 || !z.every(Number.isFinite) || Math.abs(z[0]) > 90 || Math.abs(z[1]) > 180) throw new Spelfout("Die prik ligt niet op de kaart.");
      return afstand(z[0], z[1], p.plaatsen[i].lat, p.plaatsen[i].lon);
    });
    const los = km.map((d) => prikPunten(p.kaart, d));
    const punten = Math.round(los.reduce((t, x, i) => t + x * GEWICHT[i], 0) / 10);
    return {
      klaar: zetten.length === p.plaatsen.length,
      gewonnen: zetten.length === p.plaatsen.length && punten >= 40,
      punten: Math.max(5, punten),
      samenvatting: `gemiddeld ${kmTekst(km.reduce((a, b) => a + b, 0) / Math.max(1, km.length))} ernaast`,
      emoji: los.map((x) => (x >= 80 ? "🟢" : x >= 50 ? "🟡" : x >= 20 ? "🟠" : "🔴")).join(""),
    };
  },
};
