import { weekdag } from "../datum";
import { Spelfout } from "../fout";
import { maakRng, type Rng } from "../rng";
import { lijnFout, type LijnPuzzel } from "./lijntje-regels";
import type { Dagspel } from "./soorten";

// Een willekeurige lijn door alle vakken, met de "backbite"-zet: pak een uiteinde, verbind het met een buur
// die al op de lijn ligt, en draai het stuk daartussen om. Na veel zetten is de lijn goed door elkaar gehusseld.
function slinger(n: number, rng: Rng): number[] {
  let pad: number[] = [];
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) pad.push(r * n + (r % 2 ? n - 1 - c : c));
  const buren = (i: number) => [i - n, i + n, i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1].filter((x) => x >= 0 && x < n * n);
  for (let stap = 0; stap < n * n * 60; stap++) {
    if (rng() < 0.5) pad.reverse();
    const kop = pad[pad.length - 1];
    const keuze = buren(kop).filter((b) => b !== pad[pad.length - 2]);
    const b = keuze[Math.floor(rng() * keuze.length)];
    const k = pad.indexOf(b);
    pad = [...pad.slice(0, k + 1), ...pad.slice(k + 1).reverse()];
  }
  return pad;
}

export function maakLijntje(dag: string): LijnPuzzel {
  const w = weekdag(dag) - 1;
  const n = [6, 6, 7, 7, 7, 8, 7][w];
  const aantal = [12, 11, 12, 11, 10, 12, 10][w];
  const rng = maakRng(`lijntje-${dag}`);
  const pad = slinger(n, rng);
  // Cijfers ongeveer gelijk verdeeld over de lijn, met wat speling.
  const plekken = new Set([0, pad.length - 1]);
  for (let k = 1; k < aantal - 1; k++) {
    const doel = Math.round((k * (pad.length - 1)) / (aantal - 1) + (rng() - 0.5) * (pad.length / aantal) * 0.8);
    plekken.add(Math.min(pad.length - 2, Math.max(1, doel)));
  }
  const cijfers = [...plekken].sort((a, b) => a - b).map((k, i) => [pad[k], i + 1] as [number, number]);
  if (lijnFout({ n, cijfers, oplossing: pad }, pad)) throw new Error("Lijntje klopt niet");
  return { n, cijfers, oplossing: pad };
}

// h: hint, het volgende stuk van de lijn; p: de hele lijn
export type LijnZet = { t: "h" } | { t: "p"; pad: number[] };
const HINT = 0.2; // een hint laat een vijfde van de lijn zien

export const lijntje: Dagspel<LijnPuzzel, LijnZet> = {
  id: "lijntje",
  naam: "Lijntje",
  eindeloos: true,
  voorraad: () => [],
  maak: (_bron, dag) => maakLijntje(dag),
  oordeel: (p, zetten) => {
    let hints = 0, klaar = false;
    for (const z of zetten) {
      if (klaar) throw new Spelfout("Het spel was al klaar.");
      if (z?.t === "h") { if (++hints * HINT >= 1) throw new Spelfout("Meer hints zijn er niet."); }
      else if (z?.t === "p") { const fout = lijnFout(p, z.pad); if (fout) throw new Spelfout(fout); klaar = true; }
      else throw new Spelfout("Onbekende zet.");
    }
    return {
      klaar,
      gewonnen: klaar,
      punten: Math.max(40, 100 - 15 * hints),
      samenvatting: hints ? `${hints} ${hints === 1 ? "hint" : "hints"}` : "zonder hints",
      emoji: `🧵 ${p.n} bij ${p.n}${" 💡".repeat(hints)}`,
    };
  },
};
