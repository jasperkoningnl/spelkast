// Lijntje: trek één lijn door alle vakken, langs de cijfers op volgorde. Gedeeld door server en webversie.

export type LijnPuzzel = { n: number; cijfers: [number, number][]; oplossing: number[] }; // [vak, cijfer], cijfers beginnen bij 1

export const raakt = (n: number, a: number, b: number) => (Math.abs(a - b) === n) || (Math.abs(a - b) === 1 && Math.floor(a / n) === Math.floor(b / n));

/** Waarom deze lijn nog niet klopt, of null als hij goed is. */
export function lijnFout(p: LijnPuzzel, pad: number[]): string | null {
  const cijfer = new Map(p.cijfers);
  const laatste = Math.max(...p.cijfers.map((c) => c[1]));
  if (!Array.isArray(pad) || pad.length !== p.n * p.n) return "De lijn gaat nog niet door alle vakken.";
  if (new Set(pad).size !== pad.length || pad.some((i) => !Number.isInteger(i) || i < 0 || i >= p.n * p.n)) return "De lijn komt twee keer door hetzelfde vak.";
  if (pad.some((i, k) => k > 0 && !raakt(p.n, pad[k - 1], i))) return "De lijn springt.";
  if (cijfer.get(pad[0]) !== 1) return "De lijn begint bij 1.";
  if (cijfer.get(pad[pad.length - 1]) !== laatste) return `De lijn eindigt bij ${laatste}.`;
  let nu = 0;
  for (const i of pad) { const c = cijfer.get(i); if (c !== undefined) { if (c !== nu + 1) return "De cijfers komen niet op volgorde."; nu = c; } }
  return null;
}
