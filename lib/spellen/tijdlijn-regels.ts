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
