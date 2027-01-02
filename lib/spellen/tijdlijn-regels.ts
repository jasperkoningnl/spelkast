// Rekenwerk voor Tijdlijn, zonder server, zodat ook de webversie het gebruikt.
export type TijdKaart = { titel: string; jaar: number };
export type TijdPuzzel = { thema: string | null; van: number; tot: number; kaarten: TijdKaart[] };

export const MAX_KAART = 18; // vijf kaarten: 90 punten, plus 2 per kaart op de goede plek in de volgorde
export const EINDE = 2030;
const BEGINNEN = [1900, 1800, 1700, 1600, 1500, 1400, 1200, 1000];

/** Begin van de as: het laatste ronde jaartal met wat ruimte voor de oudste gebeurtenis. */
export function asBegin(oudste: number): number {
  return BEGINNEN.find((b) => oudste - b >= (EINDE - b) * 0.05) ?? 1000;
}

/** Punten voor één kaart. Hoe langer de as, hoe meer speling. */
export const kaartPunten = (p: Pick<TijdPuzzel, "van" | "tot">, gok: number, jaar: number) =>
  Math.round(MAX_KAART * Math.max(0, 1 - Math.abs(gok - jaar) / ((p.tot - p.van) * 0.15)));

/** Welke kaarten op de goede plek staan als je ze op jouw jaartallen sorteert. */
export function goedInVolgorde(kaarten: TijdKaart[], gok: number[]): boolean[] {
  const rang = (w: number[]) => {
    const r: number[] = [];
    w.map((x, i) => [x, i] as const).sort((a, b) => a[0] - b[0] || a[1] - b[1]).forEach(([, i], k) => (r[i] = k));
    return r;
  };
  const echt = rang(kaarten.map((k) => k.jaar)), mijn = rang(gok);
  return kaarten.map((_, i) => echt[i] === mijn[i]);
}

export function tijdUitslag(p: TijdPuzzel, gok: number[]) {
  const los = p.kaarten.map((k, i) => kaartPunten(p, gok[i], k.jaar));
  const volgorde = goedInVolgorde(p.kaarten, gok);
  const goed = volgorde.filter(Boolean).length;
  const ernaast = p.kaarten.reduce((t, k, i) => t + Math.abs(gok[i] - k.jaar), 0) / p.kaarten.length;
  return { los, volgorde, goed, punten: los.reduce((a, b) => a + b, 0) + 2 * goed, ernaast };
}

export const jarenTekst = (n: number) => { const r = Math.round(n); return r === 1 ? "1 jaar" : `${r} jaar`; };

// Tijdlijn 2 (vanaf 1.12): zeven kaarten met een afbeelding, zonder jaartallen. De eerste ligt al op de lijn;
// de andere leg je een voor een op hun plek tussen de kaarten die er al liggen. Drie levens.
export type LegKaart = { titel: string; jaar: number; beeld: string; bron: string };
export type LegPuzzel = { regels: 2; thema: string | null; kaarten: LegKaart[] };
export const LEVENS = 3, PER_GOED = 15, FOUTLOOS = 10;

export const isLeg = (p: unknown): p is LegPuzzel => (p as { regels?: number })?.regels === 2;

/** Wat de zetten betekenen. Een zet is de plek (0 tot en met het aantal gelegde kaarten) waar de volgende kaart komt. */
export function legVerloop(p: LegPuzzel, zetten: number[]) {
  const lijn = [0]; // kaartnummers, op volgorde van jaar
  const uitslag: { kaart: number; goed: boolean; gekozen: number }[] = [];
  let fouten = 0;
  for (const z of zetten) {
    const k = uitslag.length + 1;
    if (k >= p.kaarten.length || fouten >= LEVENS) throw new Error("klaar");
    if (!Number.isInteger(z) || z < 0 || z > lijn.length) throw new Error("plek");
    const juist = lijn.filter((i) => p.kaarten[i].jaar < p.kaarten[k].jaar).length;
    const goed = z === juist;
    if (!goed) fouten++;
    lijn.splice(juist, 0, k);
    uitslag.push({ kaart: k, goed, gekozen: z });
  }
  const klaar = fouten >= LEVENS || uitslag.length === p.kaarten.length - 1;
  const goed = uitslag.filter((u) => u.goed).length;
  return { lijn, uitslag, fouten, levens: LEVENS - fouten, klaar, goed, punten: goed * PER_GOED + (klaar && fouten === 0 ? FOUTLOOS : 0), volgende: klaar ? null : uitslag.length + 1 };
}
