import { GEBEURTENISSEN, Thema, THEMA_NAAM } from "@/data/tijdlijn";
import { Spelfout } from "../fout";
import { maakRng, schud } from "../rng";
import type { Dagspel } from "./soorten";
import BEELDEN from "@/data/tijdlijn-beelden.json";
import { isLeg, jarenTekst, LegPuzzel, legVerloop, MAX_KAART, TijdPuzzel, tijdUitslag } from "./tijdlijn-regels";

// Tijdlijn: leg zeven gebeurtenissen met een afbeelding op volgorde, zonder jaartallen (zie tijdlijn-regels).
// Elke zondag een thema als er genoeg kaarten met een afbeelding zijn, de andere dagen alles door elkaar.
// Puzzels van voor 1.12 (vijf kaarten op een jaartallenas) blijven werken.
const THEMAS: Thema[] = ["sport", "techniek", "nl", "cultuur", "wereld"];
const MIN_AFSTAND = 3; // jaren tussen twee gebeurtenissen, zodat de volgorde altijd duidelijk is

// Een stapel die per ronde opnieuw geschud wordt; vanaf plek "begin" de kaarten op volgorde.
function* stapel<T>(lijst: T[], sleutel: string, begin: number) {
  for (let i = begin; ; i++) yield schud(lijst, maakRng(`${sleutel}-${Math.floor(i / lijst.length)}`))[i % lijst.length];
}

type Beeld = { bestand: string; bron: string };
const BEELD = BEELDEN as Record<string, Beeld>;
export const MET_BEELD = GEBEURTENISSEN.filter((g) => BEELD[g[0]]);
const AANTAL = 7, MIN_THEMA = 21;

export function maakTijdlijn(dag: string): LegPuzzel {
  const n = Math.round(Date.parse(`${dag}T00:00:00Z`) / 86400000);
  const zondag = n % 7 === 3; // dag 0 was een donderdag
  const kan = THEMAS.filter((t) => MET_BEELD.filter((g) => g[2] === t).length >= MIN_THEMA);
  const thema = zondag && kan.length ? kan[Math.floor(n / 7) % kan.length] : null;
  const lijst = MET_BEELD.filter((g) => !thema || g[2] === thema);
  const keer = thema ? Math.floor(n / 7 / kan.length) : n;
  const gekozen: (typeof GEBEURTENISSEN)[number][] = [];
  for (const g of stapel(lijst, `tijdlijn2-${thema ?? "alles"}`, keer * AANTAL)) {
    if (gekozen.every((x) => x[0] !== g[0] && Math.abs(x[1] - g[1]) >= MIN_AFSTAND)) gekozen.push(g);
    if (gekozen.length === AANTAL) break;
  }
  return { regels: 2, thema: thema ? THEMA_NAAM[thema] : null, kaarten: gekozen.map(([titel, jaar]) => ({ titel, jaar, beeld: BEELD[titel].bestand, bron: BEELD[titel].bron })) };
}

export const tijdlijn: Dagspel<TijdPuzzel | LegPuzzel, number[] | number> = {
  id: "tijdlijn",
  naam: "Tijdlijn",
  eindeloos: true,
  voorraad: () => [],
  maak: (_bron, dag) => maakTijdlijn(dag),
  oordeel: (p, zetten) => {
    if (isLeg(p)) {
      let v;
      try { v = legVerloop(p, zetten as number[]); } catch (e) { throw new Spelfout((e as Error).message === "klaar" ? "Het spel was al klaar." : "Leg de kaart op een plek op de lijn."); }
      return {
        klaar: v.klaar,
        gewonnen: v.klaar && v.fouten < 3,
        punten: v.klaar ? Math.max(5, v.punten) : v.punten,
        samenvatting: `${v.goed} van ${p.kaarten.length - 1} goed gelegd`,
        emoji: [...v.uitslag.map((u) => (u.goed ? "🟩" : "🟥")), ...Array(p.kaarten.length - 1 - v.uitslag.length).fill("⬜")].join(""),
      };
    }
    if (zetten.length > 1) throw new Spelfout("Het spel was al klaar.");
    const z = zetten[0] as number[];
    if (!z) return { klaar: false, gewonnen: false, punten: 0, samenvatting: "", emoji: "" };
    if (!Array.isArray(z) || z.length !== p.kaarten.length || !z.every((j) => Number.isInteger(j) && j >= p.van && j <= p.tot)) throw new Spelfout("Leg alle kaarten op de lijn.");
    const u = tijdUitslag(p, z);
    return {
      klaar: true,
      gewonnen: u.punten >= 60,
      punten: Math.max(5, u.punten),
      samenvatting: `${u.goed} van 5 op volgorde, gemiddeld ${jarenTekst(u.ernaast)} ernaast`,
      emoji: u.los.map((x) => (x >= MAX_KAART * 0.8 ? "🟢" : x >= MAX_KAART * 0.5 ? "🟡" : x >= MAX_KAART * 0.2 ? "🟠" : "🔴")).join(""),
    };
  },
};
