import { weekdag } from "../datum";
import { Spelfout } from "../fout";
import { maakRng, type Rng, schud } from "../rng";
import type { Dagspel } from "./soorten";

// vakken: kleurnummer per vak, rij voor rij. oplossing: de kolom van de kroon in elke rij.
export type KroonPuzzel = { n: number; vakken: number[]; oplossing: number[] };

const mag = (rij: number[], r: number, c: number) => rij.every((k, q) => k !== c && (q !== r - 1 || Math.abs(k - c) > 1));

function willekeurig(n: number, rng: Rng): number[] {
  const zoek = (rij: number[]): number[] | null => {
    if (rij.length === n) return rij;
    for (const c of schud([...Array(n).keys()], rng)) if (mag(rij, rij.length, c)) { const u = zoek([...rij, c]); if (u) return u; }
    return null;
  };
  return zoek([])!;
}

export function oplossingen(n: number, vakken: number[], max = 2): number[][] {
  const uit: number[][] = [];
  const zoek = (rij: number[], kleuren: number) => {
    if (uit.length >= max) return;
    if (rij.length === n) return void uit.push(rij);
    const r = rij.length;
    for (let c = 0; c < n; c++) if (!(kleuren & (1 << vakken[r * n + c])) && mag(rij, r, c)) zoek([...rij, c], kleuren | (1 << vakken[r * n + c]));
  };
  zoek([], 0);
  return uit;
}

const buren = (n: number, i: number) => [i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1, i - n, i + n].filter((x) => x >= 0 && x < n * n);
function heel(n: number, vakken: number[], kleur: number): boolean {
  const alle = vakken.flatMap((k, i) => (k === kleur ? [i] : []));
  const gezien = new Set([alle[0]]), rij = [alle[0]];
  while (rij.length) for (const b of buren(n, rij.pop()!)) if (vakken[b] === kleur && !gezien.has(b)) { gezien.add(b); rij.push(b); }
  return gezien.size === alle.length;
}

// Lost op zoals een mens: zonder gokken. Alleen puzzels die zo lukken, komen in de app.
// Geeft terug in hoeveel rondes het lukt (meer is lastiger), of 0 als het niet zonder gokken kan.
export function metLogica(n: number, vakken: number[]): number {
  const open = new Set(vakken.keys());
  const groepen = [...Array(n).keys()].flatMap((k) => [
    [...Array(n).keys()].map((c) => k * n + c),
    [...Array(n).keys()].map((r) => r * n + k),
    vakken.flatMap((v, i) => (v === k ? [i] : [])),
  ]);
  const soort = (s: number) => groepen.filter((_, i) => i % 3 === s);
  const raakt = (a: number, b: number) => {
    const dr = Math.abs(Math.floor(a / n) - Math.floor(b / n)), dc = Math.abs((a % n) - (b % n));
    return a !== b && (!dr || !dc || vakken[a] === vakken[b] || (dr === 1 && dc === 1));
  };
  for (let ronde = 1; ; ronde++) {
    const voor = open.size;
    // Een vak dat een hele rij, kolom of kleur onmogelijk maakt, valt af. Is er nog maar een vak over, dan volgt de rest hieruit.
    for (const i of [...open]) if (groepen.some((g) => !g.includes(i) && g.every((x) => !open.has(x) || raakt(i, x)))) open.delete(i);
    // Passen k kleuren samen in k rijen (of omgekeerd), dan is daar geen plaats voor andere.
    for (const [a, b] of [[2, 0], [2, 1], [0, 2], [1, 2]]) {
      const A = soort(a).map((g) => g.filter((x) => open.has(x))), B = soort(b);
      const waar = A.map((g) => B.reduce((m, h, k) => (g.some((x) => h.includes(x)) ? m | (1 << k) : m), 0));
      for (let deel = 1; deel < 1 << n; deel++) {
        const wie = waar.flatMap((_, k) => (deel & (1 << k) ? [k] : []));
        if (wie.length > 3) continue;
        const samen = wie.reduce((m, k) => m | waar[k], 0);
        if (samen.toString(2).replace(/0/g, "").length !== wie.length) continue;
        B.forEach((h, k) => { if (samen & (1 << k)) for (const x of h) if (open.has(x) && !wie.some((w) => A[w].includes(x))) open.delete(x); });
      }
    }
    if (open.size === n) return ronde;
    if (open.size === voor || open.size < n) return 0;
  }
}

export function maakKroontjes(dag: string): KroonPuzzel {
  const w = weekdag(dag) - 1, n = [7, 8, 8, 8, 9, 9, 9][w];
  // Een kleur van een vak is een weggever. Op maandag mag er een in, verder geen.
  const gratis = w ? 0 : 1, rondes = [2, 2, 3, 3, 3, 4, 3][w];
  const rng = maakRng(`kroontjes-${dag}`);
  for (let poging = 0; poging < 20000; poging++) {
    const oplossing = willekeurig(n, rng);
    const vakken = Array<number>(n * n).fill(-1);
    oplossing.forEach((c, r) => (vakken[r * n + c] = r));
    // Laat de kleuren ongelijk groeien, zodat er kleine en grote ontstaan.
    const gretig = oplossing.map(() => 0.15 + rng() ** 2);
    for (let leeg = n * n - n; leeg; ) {
      const rand = vakken.flatMap((k, i) => (k < 0 ? buren(n, i).filter((b) => vakken[b] >= 0).map((b) => [i, vakken[b]]) : []));
      const [i, k] = rand[Math.floor(rng() * rand.length)];
      if (rng() < gretig[k]) { vakken[i] = k; leeg--; }
    }
    // Zolang er een tweede oplossing is: geef een vak daarvan aan een buurkleur.
    for (let stap = 0; stap < 60; stap++) {
      const ander = oplossingen(n, vakken).find((o) => o.some((c, r) => c !== oplossing[r]));
      if (!ander) break;
      let gelukt = false;
      for (const r of schud([...Array(n).keys()], rng)) {
        const i = r * n + ander[r], oud = vakken[i];
        if (ander[r] === oplossing[r]) continue;
        for (const k of schud([...new Set(buren(n, i).map((b) => vakken[b]))].filter((x) => x !== oud), rng)) {
          vakken[i] = k;
          if (heel(n, vakken, oud)) { gelukt = true; break; }
          vakken[i] = oud;
        }
        if (gelukt) break;
      }
      if (!gelukt) break;
    }
    const maten = Array<number>(n).fill(0);
    for (const k of vakken) maten[k]++;
    if (maten.filter((m) => m === 1).length > gratis || maten.filter((m) => m <= 2).length > gratis + 2) continue;
    if (oplossingen(n, vakken).length === 1 && metLogica(n, vakken) >= rondes) return { n, vakken, oplossing };
  }
  throw new Error(`Geen Kroontjes-puzzel te maken voor ${dag}`);
}

// h: hint voor een rij, k: het hele bord met de kolom per rij
export type KroonZet = { t: "h"; r: number } | { t: "k"; k: number[] };

export const kroontjes: Dagspel<KroonPuzzel, KroonZet> = {
  id: "kroontjes",
  naam: "Kroontjes",
  eindeloos: true,
  voorraad: () => [],
  maak: (_bron, dag) => maakKroontjes(dag),
  oordeel: (p, zetten) => {
    const hints = new Set<number>();
    let klaar = false;
    for (const z of zetten) {
      if (klaar) throw new Spelfout("Het spel was al klaar.");
      if (z?.t === "h") {
        if (!Number.isInteger(z.r) || z.r < 0 || z.r >= p.n || hints.has(z.r)) throw new Spelfout("Die hint kan niet.");
        hints.add(z.r);
      } else if (z?.t === "k") {
        if (!Array.isArray(z.k) || z.k.length !== p.n || z.k.some((c, r) => c !== p.oplossing[r])) throw new Spelfout("De kronen staan nog niet goed.");
        klaar = true;
      } else throw new Spelfout("Onbekende zet.");
    }
    const h = hints.size;
    return {
      klaar,
      gewonnen: klaar,
      punten: Math.max(40, 100 - 12 * h),
      samenvatting: h ? `${h} ${h === 1 ? "hint" : "hints"}` : "zonder hints",
      emoji: `👑 ${p.n} bij ${p.n}${" 💡".repeat(h)}`,
    };
  },
};
