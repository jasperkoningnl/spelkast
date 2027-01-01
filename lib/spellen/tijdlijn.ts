import { GEBEURTENISSEN, Thema, THEMA_NAAM } from "@/data/tijdlijn";
import { Spelfout } from "../fout";
import { maakRng, schud } from "../rng";
import type { Dagspel } from "./soorten";
import { asBegin, EINDE, jarenTekst, MAX_KAART, TijdPuzzel, tijdUitslag } from "./tijdlijn-regels";

// Tijdlijn: leg vijf gebeurtenissen op een jaartallenas. Punten voor hoe dichtbij je zit, en voor de goede volgorde.
// Elke zondag een thema, de andere dagen alles door elkaar.
const THEMAS: Thema[] = ["sport", "techniek", "nl", "cultuur", "wereld"];
const MIN_AFSTAND = 3; // jaren tussen twee gebeurtenissen, zodat de volgorde altijd duidelijk is

// Een stapel die per ronde opnieuw geschud wordt; vanaf plek "begin" de kaarten op volgorde.
function* stapel<T>(lijst: T[], sleutel: string, begin: number) {
  for (let i = begin; ; i++) yield schud(lijst, maakRng(`${sleutel}-${Math.floor(i / lijst.length)}`))[i % lijst.length];
}

export function maakTijdlijn(dag: string): TijdPuzzel {
  const n = Math.round(Date.parse(`${dag}T00:00:00Z`) / 86400000);
  const zondag = n % 7 === 3; // dag 0 was een donderdag
  const thema = zondag ? THEMAS[Math.floor(n / 7) % THEMAS.length] : null;
  const lijst = GEBEURTENISSEN.filter((g) => !thema || g[2] === thema);
  const keer = thema ? Math.floor(n / 7 / THEMAS.length) : n;
  const gekozen: (typeof GEBEURTENISSEN)[number][] = [];
  for (const g of stapel(lijst, `tijdlijn-${thema ?? "alles"}`, keer * 5)) {
    if (gekozen.every((x) => Math.abs(x[1] - g[1]) >= MIN_AFSTAND)) gekozen.push(g);
    if (gekozen.length === 5) break;
  }
  const kaarten = gekozen.map(([titel, jaar]) => ({ titel, jaar }));
  return { thema: thema ? THEMA_NAAM[thema] : null, van: asBegin(Math.min(...kaarten.map((k) => k.jaar))), tot: EINDE, kaarten };
}

export const tijdlijn: Dagspel<TijdPuzzel, number[]> = {
  id: "tijdlijn",
  naam: "Tijdlijn",
  eindeloos: true,
  voorraad: () => [],
  maak: (_bron, dag) => maakTijdlijn(dag),
  oordeel: (p, zetten) => {
    if (zetten.length > 1) throw new Spelfout("Het spel was al klaar.");
    const z = zetten[0];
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
