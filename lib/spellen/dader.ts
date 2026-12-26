import { MENSEN, PLEKKEN, SLACHTOFFERS } from "@/data/dader";
import { weekdag } from "../datum";
import { Spelfout } from "../fout";
import { kies, maakRng, Rng, schud } from "../rng";
import type { Dagspel } from "./soorten";

// Op dingen uit DICHT kan niemand staan, op stoel en kleed wel.
export const DICHT = ["plant", "tafel", "kast", "lamp"];
const OPEN = ["stoel", "kleed"];
export type DaderPuzzel = {
  n: number; titel: string;
  kamers: string[]; kamer: number[]; // kamernummer per vak
  dingen: string[]; // per vak, leeg of een ding
  mensen: { naam: string; rol: string; tips: string[] }[]; // de laatste is het slachtoffer
  plek: number[]; // vak per persoon
  dader: number;
};

type Tip = { wie: number; soort: string; tekst: string; past?: (vak: number) => boolean; samen?: { met: number; past: (a: number, b: number) => boolean }; alleen?: boolean };
type Zaak = { n: number; kamer: number[]; dingen: string[]; aantal: number };

// Kan alles kloppen? De regels: een persoon per rij en kolom, en het slachtoffer was alleen met de dader.
export function oplossingen(z: Zaak, tips: Tip[], max = 2): number[][] {
  const { n, kamer, dingen, aantal } = z, v = aantal - 1, uit: number[][] = [];
  const vrij = [...Array(n * n).keys()].filter((i) => !DICHT.includes(dingen[i]));
  const kan = Array.from({ length: aantal }, (_, p) => vrij.filter((i) => tips.every((t) => t.wie !== p || !t.past || t.past(i))));
  const tabel = kan.map((l) => { const t = new Uint8Array(n * n); l.forEach((i) => (t[i] = 1)); return t; });
  const orde = [...Array(aantal).keys()].sort((a, b) => kan[a].length - kan[b].length);
  const plek = Array<number>(aantal).fill(-1);
  const alleen = tips.filter((t) => t.alleen).map((t) => t.wie);
  const paren = Array.from({ length: aantal }, (_, p) => tips.filter((t) => t.samen && (t.wie === p || t.samen.met === p)));
  const inKamer = (p: number) => { let t = 0; for (const i of plek) if (i >= 0 && kamer[i] === kamer[plek[p]]) t++; return t; };
  const zoek = (k: number, rijen: number, kolommen: number) => {
    if (k === aantal) {
      if (inKamer(v) === 2) uit.push([...plek]);
      return;
    }
    const p = orde[k];
    for (let r = 0; r < n; r++) {
      if (rijen & (1 << r)) continue;
      for (let c = 0; c < n; c++) {
        const i = r * n + c;
        if (kolommen & (1 << c) || !tabel[p][i]) continue;
        plek[p] = i;
        if (
          paren[p].every((t) => plek[t.wie] < 0 || plek[t.samen!.met] < 0 || t.samen!.past(plek[t.wie], plek[t.samen!.met])) &&
          alleen.every((q) => plek[q] < 0 || inKamer(q) === 1) && (plek[v] < 0 || inKamer(v) <= 2)
        ) zoek(k + 1, rijen | (1 << r), kolommen | (1 << c));
        plek[p] = -1;
        if (uit.length >= max) return;
      }
    }
  };
  zoek(0, 0, 0);
  return uit;
}

// Lost op zoals een mens: schuif iemand op een vak en kijk of er dan meteen iets niet meer kan.
export function metLogica(z: Zaak, tips: Tip[]): boolean {
  const { n, kamer, dingen, aantal } = z, v = aantal - 1;
  const vrij = [...Array(n * n).keys()].filter((i) => !DICHT.includes(dingen[i]));
  const alleen = tips.filter((t) => t.alleen).map((t) => t.wie);
  const kan = Array.from({ length: aantal }, (_, p) => vrij.filter((i) => tips.every((t) => t.wie !== p || !t.past || t.past(i))));
  const botst = (p: number, i: number, q: number, j: number) => {
    if (Math.floor(i / n) === Math.floor(j / n) || i % n === j % n) return true;
    if (kamer[i] === kamer[j] && (alleen.includes(p) || alleen.includes(q))) return true;
    return tips.some((t) => t.samen && ((t.wie === p && t.samen.met === q && !t.samen.past(i, j)) || (t.wie === q && t.samen.met === p && !t.samen.past(j, i))));
  };
  const onmogelijk = (p: number, i: number) => {
    const na = kan.map((l, q) => (q === p ? [i] : l.filter((j) => !botst(p, i, q, j))));
    if (na.some((l) => !l.length)) return true;
    for (let k = 0; k < n; k++) if (!na.some((l) => l.some((j) => Math.floor(j / n) === k)) || !na.some((l) => l.some((j) => j % n === k))) return true;
    if (p === v) {
      if (!na.some((l, q) => q !== v && l.some((j) => kamer[j] === kamer[i]))) return true;
      if (na.filter((l, q) => q !== v && l.every((j) => kamer[j] === kamer[i])).length > 1) return true;
    }
    return false;
  };
  for (let bezig = true; bezig; ) {
    bezig = false;
    for (let p = 0; p < aantal; p++) {
      const over = kan[p].filter((i) => !onmogelijk(p, i));
      if (over.length < kan[p].length) { kan[p] = over; bezig = true; }
      if (!over.length) return false;
    }
  }
  return kan.every((l) => l.length === 1);
}

// Een plattegrond van rechthoeken: splits steeds de grootste kamer.
function plattegrond(n: number, aantal: number, rng: Rng): number[] | null {
  const k = [[0, 0, n, n]];
  while (k.length < aantal) {
    k.sort((a, b) => b[2] * b[3] - a[2] * a[3] || rng() - 0.5);
    const i = k.findIndex(([, , h, b]) => Math.max(h, b) >= 4);
    if (i < 0) return null;
    const [r, c, h, b] = k.splice(i, 1)[0];
    const staand = b > h || (b === h && rng() < 0.5), lang = staand ? b : h, s = 2 + Math.floor(rng() * (lang - 3));
    k.push(...(staand ? [[r, c, h, s], [r, c + s, h, b - s]] : [[r, c, s, b], [r + s, c, h - s, b]]));
  }
  const uit = Array<number>(n * n).fill(0);
  schud(k, rng).forEach(([r, c, h, b], m) => { for (let y = r; y < r + h; y++) for (let x = c; x < c + b; x++) uit[y * n + x] = m; });
  return uit;
}

export function maakDader(dag: string): DaderPuzzel {
  const pittig = weekdag(dag) === 6; // alleen op zaterdag een groter bord en zo min mogelijk aanwijzingen
  const n = pittig ? 7 : 6, aantal = n, v = aantal - 1;
  const rng = maakRng(`dader-${dag}`);
  const dagnr = Math.round(Date.parse(`${dag}T00:00:00Z`) / 86400000);
  const plekken = PLEKKEN[dagnr % PLEKKEN.length];
  for (let poging = 0; poging < 4000; poging++) {
    const kamer = plattegrond(n, n - 1, rng);
    if (!kamer) continue;
    const kolom = schud([...Array(n).keys()], rng), plek = kolom.map((c, r) => r * n + c);
    const volgorde = schud(plek, rng), pl = volgorde;
    const metV = pl.filter((i, p) => p !== v && kamer[i] === kamer[pl[v]]);
    if (metV.length !== 1) continue;
    const dader = pl.indexOf(metV[0]);
    const buren = (i: number) => [i % n ? i - 1 : -1, i % n < n - 1 ? i + 1 : -1, i - n, i + n].filter((j) => j >= 0 && j < n * n && kamer[j] === kamer[i]);
    const dingen = Array<string>(n * n).fill("");
    pl.forEach((i) => { if (rng() < 0.4) dingen[i] = kies(OPEN, rng); });
    for (const i of schud([...Array(n * n).keys()].filter((i) => !pl.includes(i)), rng).slice(0, n === 6 ? 14 : 19)) dingen[i] = rng() < 0.68 ? kies(DICHT, rng) : kies(OPEN, rng);
    const mensen = schud(MENSEN, rng).slice(0, v).sort((a, b) => a[0].localeCompare(b[0]));
    const kamers = schud(plekken.kamers, rng).slice(0, n - 1);
    const naast = (ding: string) => (i: number) => buren(i).some((j) => dingen[j] === ding);
    const rand = (i: number) => i < n || i >= n * n - n || i % n === 0 || i % n === n - 1;

    // Alles wat waar is over elke verdachte. Hoe zwaarder, hoe vaker gekozen.
    const waar: Tip[][] = Array.from({ length: v }, (_, wie) => {
      const i = pl[wie], l: Tip[] = [];
      const enkel = (soort: string, tekst: string, past: (vak: number) => boolean) => past(i) && l.push({ wie, soort, tekst, past });
      enkel("kamer", `was ${kamers[kamer[i]][1]}`, (j) => kamer[j] === kamer[i]);
      const niet = schud([...Array(n - 1).keys()].filter((k) => k !== kamer[i]), rng).slice(0, 2);
      enkel("niet", `was niet ${kamers[niet[0]][1]} en ook niet ${kamers[niet[1]][1]}`, (j) => !niet.includes(kamer[j]));
      enkel("op", "zat op een stoel", (j) => dingen[j] === "stoel");
      enkel("op", "stond op een kleed", (j) => dingen[j] === "kleed");
      for (const d of DICHT) enkel("naast", `stond naast een ${d}`, naast(d));
      enkel("rand", rand(i) ? "stond tegen een buitenmuur" : "stond niet tegen een buitenmuur", (j) => rand(j) === rand(i));
      if (pl.filter((j) => kamer[j] === kamer[i]).length === 1) l.push({ wie, soort: "alleen", tekst: "was alleen in de kamer", alleen: true });
      for (let met = 0; met < v; met++) {
        if (met === wie) continue;
        const naam = mensen[met][0], dr = Math.floor(i / n) - Math.floor(pl[met] / n), dk = (i % n) - (pl[met] % n);
        if (kamer[i] === kamer[pl[met]]) l.push({ wie, soort: "samen", tekst: `was in dezelfde kamer als ${naam}`, samen: { met, past: (a, b) => kamer[a] === kamer[b] } });
        l.push({ wie, soort: "stand", tekst: `stond ${dr < 0 ? "hoger" : "lager"} op de plattegrond dan ${naam}`, samen: { met, past: (a, b) => (dr < 0 ? Math.floor(a / n) < Math.floor(b / n) : Math.floor(a / n) > Math.floor(b / n)) } });
        l.push({ wie, soort: "stand", tekst: `stond verder naar ${dk < 0 ? "links" : "rechts"} dan ${naam}`, samen: { met, past: (a, b) => (dk < 0 ? a % n < b % n : a % n > b % n) } });
      }
      return l;
    });
    const GEWICHT: Record<string, number> = { kamer: 1, niet: 1.4, op: 3, naast: 2, rand: 1.2, alleen: 3, samen: 3, stand: 0.45 };
    const loot = (l: Tip[]) => { let x = rng() * l.reduce((t, q) => t + GEWICHT[q.soort], 0); return l.find((q) => (x -= GEWICHT[q.soort]) <= 0) ?? l[l.length - 1]; };
    const zaak = { n, kamer, dingen, aantal };
    let tips = waar.map(loot);
    let over = oplossingen(zaak, tips, 80).length;
    while (over > 1) {
      const open = waar.flat().filter((t) => tips.filter((q) => q.wie === t.wie).length < 2 && !tips.some((q) => q.wie === t.wie && (q.soort === t.soort || (q.soort === "kamer" && t.soort === "niet") || (q.soort === "niet" && t.soort === "kamer"))));
      if (!open.length) break;
      const beste = Array.from({ length: 5 }, () => loot(open)).map((t) => ({ t, k: oplossingen(zaak, [...tips, t], 80).length })).sort((a, b) => a.k - b.k)[0];
      if (beste.k >= over && over < 80) break;
      tips = [...tips, beste.t];
      over = beste.k;
    }
    if (over !== 1) continue;
    // Een tweede aanwijzing die niet nodig is, gaat weg.
    for (const t of schud(tips, rng)) if (tips.filter((q) => q.wie === t.wie).length > 1 && oplossingen(zaak, tips.filter((q) => q !== t)).length === 1) tips = tips.filter((q) => q !== t);
    if (tips.filter((t) => t.soort === "kamer").length > 2 || !metLogica(zaak, tips)) continue;
    // Op gewone dagen krijgt elke verdachte twee aanwijzingen, ook als het met minder kan.
    if (!pittig) for (let wie = 0; wie < v; wie++) {
      const heeft = tips.filter((t) => t.wie === wie);
      const meer = waar[wie].filter((t) => t.soort !== "stand" && heeft.every((q) => q.soort !== t.soort && !(q.soort === "kamer" && t.soort === "niet") && !(q.soort === "niet" && t.soort === "kamer")));
      if (heeft.length < 2 && meer.length) tips.push(loot(meer));
    }
    return {
      n, titel: plekken.titel, kamers: kamers.map((k) => k[0]), kamer, dingen, plek: pl, dader,
      mensen: [...mensen.map(([naam, rol], p) => ({ naam, rol, tips: tips.filter((t) => t.wie === p).map((t) => t.tekst) })), { naam: kies(SLACHTOFFERS, rng), rol: "het slachtoffer", tips: ["was alleen in de kamer met de dader"] }],
    };
  }
  throw new Error(`Geen zaak te maken voor ${dag}`);
}

// h: hint over een persoon, f: een verkeerde oplossing ingeleverd, k: de goede
export type DaderZet = { t: "h"; p: number } | { t: "f" } | { t: "k"; plek: number[] };
export const dader: Dagspel<DaderPuzzel, DaderZet> = {
  id: "dader",
  naam: "De Dader",
  eindeloos: true,
  voorraad: () => [],
  maak: (_bron, dag) => maakDader(dag),
  oordeel: (p, zetten) => {
    const hints = new Set<number>();
    let klaar = false, fout = 0;
    for (const z of zetten) {
      if (klaar) throw new Spelfout("Het spel was al klaar.");
      if (z?.t === "h") {
        if (!Number.isInteger(z.p) || z.p < 0 || z.p >= p.n || hints.has(z.p)) throw new Spelfout("Die hint kan niet.");
        hints.add(z.p);
      } else if (z?.t === "f") fout++;
      else if (z?.t === "k") {
        if (!Array.isArray(z.plek) || z.plek.length !== p.n || z.plek.some((i, k) => i !== p.plek[k])) throw new Spelfout("De zaak is nog niet rond.");
        klaar = true;
      } else throw new Spelfout("Onbekende zet.");
    }
    const h = hints.size, delen = [h ? `${h} ${h === 1 ? "hint" : "hints"}` : "", fout ? `${fout} ${fout === 1 ? "valse beschuldiging" : "valse beschuldigingen"}` : ""].filter(Boolean);
    return {
      klaar, gewonnen: klaar, punten: Math.max(40, 100 - 15 * h - 10 * fout),
      samenvatting: delen.length ? delen.join(" en ") : "in een keer goed",
      emoji: `🕵️ Zaak opgelost${" 💡".repeat(h)}${" 🚨".repeat(Math.min(6, fout))}`,
    };
  },
};
