import DATA from "@/data/geluiden.json";
import { Spelfout } from "../fout";
import type { Dagspel } from "./soorten";

// Raad het geluid. Vijf geluiden per dag. Je hoort meteen het hele geluid en mag drie keer raden.
// Na een fout krijg je een tip: eerst wat voor geluid het is, dan de eerste letter. Opgeven sluit het geluid af.
// Puzzels van voor 1.12 (zonder regels: 2) gaan nog volgens de oude regels: 1, 2, 4 en 8 seconden.
export const STAPPEN = [1, 2, 4, 8];
export const STAPPUNTEN = [20, 14, 9, 5];
export const POGINGPUNTEN = [20, 12, 6];
type Bron = { id: string; antwoord: string; titel: string; maker: string; licentie: string; bron: string };
const ANTWOORDEN = (DATA.antwoorden as { nl: string; groep: number[]; soort: string }[]);
export const SOORTTIP: Record<string, string> = {
  dier: "het is een dier", vogel: "het is een vogel", vervoer: "het heeft met vervoer te maken", keuken: "je hoort het in de keuken", huis: "je hoort het in huis",
  natuur: "je hoort het buiten, in de natuur", gereedschap: "het is gereedschap", muziek: "het is muziek of een muziekinstrument", bel: "het is een klok, bel of alarm",
  mens: "het komt van een mens", techniek: "het is een apparaat", uit: "je hoort het onderweg, in een winkel of op een feest",
};
export const GELUIDSETS = DATA.sets as { id: string; geluiden: Bron[] }[];

export type GeluidVraag = Omit<Bron, "id"> & { bestand: string; buren: string[]; tips?: string[] };
export type GeluidPuzzel = { id: string; lijst: string[]; geluiden: GeluidVraag[]; regels?: number };

/** Nieuwe regels: hele geluid, drie pogingen. */
export const nieuw = (p: { regels?: number }) => (p.regels ?? 1) >= 2;
const maxPogingen = (p: GeluidPuzzel) => (nieuw(p) ? POGINGPUNTEN.length : STAPPEN.length);

/** Zonder lidwoord en hoofdletters, om op te zoeken en te vergelijken. */
export const kaal = (t: string) => t.toLowerCase().replace(/^(een|de|het) /, "").trim();

const LOS = new Set(["een", "de", "het", "in", "op", "van", "die", "dat", "met", "bij", "en"]);
/** Losse woorden zonder accenten en lidwoorden. */
export const woordjes = (t: string) => t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").split(/[^a-z]+/).filter((w) => w && !LOS.has(w));
/** Zoek antwoorden bij wat iemand typt: op de woorden van het antwoord en op zoekwoorden ("boor" vindt de accuboormachine, "bijl" hout hakken). */
export function zoekGeluid(tekst: string, lijst: string[], zoek: Record<string, string[]> = {}, max = 6): string[] {
  const vraag = woordjes(tekst);
  if (!vraag.length) return [];
  const score = (a: string) => {
    const eigen = woordjes(a), extra = (zoek[a] ?? []).flatMap(woordjes);
    let t = 0;
    for (const q of vraag) {
      const pas = (w: string) => (w === q ? 4 : w.startsWith(q) ? 3 : q.length >= 3 && w.includes(q) ? 1 : 0);
      // Een woord uit het antwoord zelf telt zwaarder dan een zoekwoord.
      const best = Math.max(0, ...eigen.map((w) => (pas(w) ? pas(w) + 1 : 0)), ...extra.map((w) => (pas(w) ? pas(w) - 0.5 : 0)));
      t += best || -1; // een woord dat nergens past, kost iets maar sluit niet uit ("hond blaft")
    }
    return t;
  };
  return lijst.map((a) => [a, score(a)] as const).filter(([, n]) => n > 0).sort((x, y) => y[1] - x[1] || x[0].length - y[0].length).slice(0, max).map(([a]) => a);
}

/** Wat de zetten per geluid betekenen. Een zet is een antwoord uit de lijst, of leeg: overslaan (oud) of opgeven (nieuw). */
export function verloop(p: GeluidPuzzel, zetten: string[]) {
  const per: { pogingen: string[]; goed: boolean; klaar: boolean }[] = [];
  const max = maxPogingen(p);
  let i = 0;
  for (const g of p.geluiden) {
    const pogingen: string[] = [];
    let goed = false, op = false;
    while (i < zetten.length && pogingen.length < max && !goed && !op) {
      pogingen.push(zetten[i]);
      goed = zetten[i] === g.antwoord;
      op = nieuw(p) && zetten[i] === "";
      i++;
    }
    per.push({ pogingen, goed, klaar: goed || op || pogingen.length === max });
    if (!per[per.length - 1].klaar) break;
  }
  return { per, over: zetten.length - i };
}
export const geluidPunten = (x: { pogingen: string[]; goed: boolean }, regels?: number) => (x.goed ? (nieuw({ regels }) ? POGINGPUNTEN : STAPPUNTEN)[x.pogingen.length - 1] : 0);

export const geluid: Dagspel<GeluidPuzzel, string> = {
  id: "geluid",
  naam: "Geluid",
  voorraad: () => GELUIDSETS.map((s) => ({ id: s.id })),
  maak: (bron) => {
    const s = GELUIDSETS.find((x) => x.id === bron) ?? GELUIDSETS[0];
    const groep = new Map(ANTWOORDEN.map((a) => [a.nl, a.groep]));
    const soort = new Map(ANTWOORDEN.map((a) => [a.nl, a.soort]));
    return {
      id: s.id,
      regels: 2,
      lijst: ANTWOORDEN.map((a) => a.nl),
      geluiden: s.geluiden.map(({ id, ...g }) => {
        const mijn = groep.get(g.antwoord) ?? [];
        const tips = [SOORTTIP[soort.get(g.antwoord) ?? ""] ?? "het is iets wat je vaker hoort", `het begint met de letter ${kaal(g.antwoord)[0].toUpperCase()}`];
        return { ...g, bestand: `/geluiden/${id}.mp3`, tips, buren: ANTWOORDEN.filter((a) => a.nl !== g.antwoord && a.groep.some((x) => mijn.includes(x))).map((a) => a.nl) };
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
      punten: Math.max(5, af.reduce((t, x) => t + geluidPunten(x, p.regels), 0)),
      samenvatting: `${aantal} van ${p.geluiden.length} goed`,
      emoji: af.map((x) => (x.goed ? ["1️⃣", "2️⃣", "3️⃣", "4️⃣"][x.pogingen.length - 1] : "❌")).join(""),
    };
  },
};
