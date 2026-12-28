import { KRABBEL, KrabbelWoord } from "@/data/krabbel";
import { Spelfout } from "../fout";
import { schud } from "../rng";
import { plat, verschil } from "./krabbel-regels";
import type { Duel, Uitslag } from "./soorten";

export const KLEUREN = 10;
const PUNTEN = [100, 70, 40]; // goed bij de eerste, tweede of derde gok
const TEKENAAR = 50; // voor elke speler die je tekening raadt
const MAX_GETALLEN = 9000;

type Lijn = number[]; // kleur, dikte, x, y, x, y... op een blad van 1000 bij 1000
type Tekening = { door: number; ronde: number; keuzes: string[]; woord: string | null; weg?: boolean; gokken: Record<string, string[]>; punten: Record<string, number> };
export type KrabbelStand = { spelers: number[]; rondes: number; tekeningen: Tekening[]; gestopt: number[]; lijnen: (Lijn[] | null)[] };

const haal = (w: string): KrabbelWoord => KRABBEL.flat().find((x) => x.woord === w) ?? { woord: w, ook: [] };
const goed = (woord: string, gok: string) => {
  const g = plat(gok), h = haal(woord);
  return [h.woord, ...h.ook].some((x) => { const w = plat(x); return g === w || g === `${w}en` || g === `${w}s` || (w.length >= 6 && verschil(g, w) <= 1); });
};
const teTekenen = (s: KrabbelStand, p: number) => s.tekeningen.findIndex((t) => t.door === p && !t.woord && !t.weg);
const teRaden = (s: KrabbelStand, p: number) => s.tekeningen.flatMap((t, i) => (t.woord && !t.weg && t.door !== p && t.punten[p] === undefined ? [i] : []));
const actief = (s: KrabbelStand) => s.spelers.filter((p) => !s.gestopt.includes(p));
const klaar = (s: KrabbelStand) => actief(s).length < 2 || actief(s).every((p) => teTekenen(s, p) < 0 && !teRaden(s, p).length);
const score = (s: KrabbelStand, p: number) =>
  s.tekeningen.reduce((n, t) => n + (t.door === p ? TEKENAAR * Object.values(t.punten).filter((x) => x > 0).length : (t.punten[p] ?? 0)), 0);

function leesLijnen(l: unknown): Lijn[] {
  if (!Array.isArray(l) || !l.length) throw new Spelfout("Teken eerst iets.");
  let n = 0;
  for (const x of l) {
    if (!Array.isArray(x) || x.length < 4 || x.length % 2 || !x.every((v) => Number.isInteger(v) && v >= 0 && v <= 1000) || x[0] >= KLEUREN || x[1] < 1 || x[1] > 80) throw new Spelfout("Deze tekening klopt niet.");
    n += x.length;
  }
  if (n > MAX_GETALLEN) throw new Spelfout("Deze tekening is te groot. Haal er iets af.");
  return l as Lijn[];
}

export const krabbel: Duel<KrabbelStand> = {
  id: "krabbel",
  naam: "Krabbel",
  min: 2,
  max: 2, // alleen nog een tegen een; oudere partijen met meer spelers lopen gewoon door
  gewicht: 80,
  begin: (spelers, rng, eerder) => {
    const gezien = new Map<string, number>();
    eerder.forEach((s, k) => s.tekeningen.forEach((t) => t.keuzes.forEach((w) => gezien.set(w, k + 1))));
    const stapels = KRABBEL.map((g) => schud(g, rng).sort((a, b) => (gezien.get(a.woord) ?? 0) - (gezien.get(b.woord) ?? 0)));
    const rondes = spelers.length === 2 ? 3 : spelers.length === 3 ? 2 : 1;
    const tekeningen = Array.from({ length: rondes }, (_, ronde) => schud(spelers, rng).map((door) => ({ door, ronde, keuzes: stapels.map((g) => g.shift()!.woord), woord: null, gokken: {}, punten: {} }))).flat();
    return { spelers, rondes, tekeningen, gestopt: [], lijnen: tekeningen.map(() => null) };
  },
  zet: (oud, speler, z) => {
    const s: KrabbelStand = structuredClone(oud);
    if (s.gestopt.includes(speler)) throw new Spelfout("Je bent al gestopt.");
    if (z.soort === "stop") {
      s.gestopt.push(speler);
      for (const t of s.tekeningen) if (t.door === speler && !t.woord) t.weg = true;
      return s;
    }
    const nr = Number(z.nr);
    if (z.soort === "teken") {
      if (nr !== teTekenen(s, speler)) throw new Spelfout("Deze tekening heb je al gemaakt.");
      const t = s.tekeningen[nr], woord = t.keuzes[Number(z.keuze)];
      if (!woord) throw new Spelfout("Kies eerst een woord.");
      s.lijnen[nr] = leesLijnen(z.lijnen);
      t.woord = woord;
      return s;
    }
    if (!teRaden(s, speler).includes(nr)) throw new Spelfout("Deze tekening kun je niet meer raden.");
    const t = s.tekeningen[nr];
    if (z.soort === "opgeven") t.punten[speler] = 0;
    else if (z.soort === "raad") {
      const gok = String(z.tekst ?? "").trim().slice(0, 40);
      if (!plat(gok)) throw new Spelfout("Typ eerst een woord.");
      const g = (t.gokken[speler] ??= []);
      if (g.some((x) => plat(x) === plat(gok))) throw new Spelfout("Dat heb je al geprobeerd.");
      g.push(gok);
      if (goed(t.woord!, gok)) t.punten[speler] = PUNTEN[g.length - 1];
      else if (g.length >= PUNTEN.length) t.punten[speler] = 0;
    } else throw new Spelfout("Onbekende zet.");
    return s;
  },
  beeld: (s, speler) => {
    const af = klaar(s);
    const nr = af || s.gestopt.includes(speler) ? -1 : teTekenen(s, speler);
    const raden = af || s.gestopt.includes(speler) ? [] : teRaden(s, speler);
    const r = s.tekeningen[raden[0]];
    return {
      rondes: s.rondes,
      gestopt: s.gestopt,
      teken: nr < 0 ? null : { nr, ronde: s.tekeningen[nr].ronde, keuzes: s.tekeningen[nr].keuzes },
      raad: r
        ? { nr: raden[0], door: r.door, lengte: r.woord!.length, lijnen: s.lijnen[raden[0]], gokken: (r.gokken[speler] ?? []).map((g) => ({ tekst: g, bijna: verschil(plat(g), plat(r.woord!)) <= 2 })) }
        : null,
      nogRaden: raden.length,
      // Een tekening van een ander zie je pas met het woord erbij als je zelf klaar bent met raden.
      galerij: s.tekeningen.flatMap((t, i) =>
        t.woord && s.lijnen[i] && (af || t.door === speler || t.punten[speler] !== undefined)
          ? [{ nr: i, door: t.door, woord: t.woord, lijnen: s.lijnen[i], uitslag: s.spelers.filter((p) => p !== t.door).map((p) => ({ speler: p, punten: t.punten[p] ?? null, gokken: t.punten[p] !== undefined ? (t.gokken[p] ?? []) : [] })) }]
          : [],
      ),
      spelers: s.spelers.map((p) => ({ id: p, punten: score(s, p), bezig: !af && !s.gestopt.includes(p) && (teTekenen(s, p) >= 0 || teRaden(s, p).length > 0) })),
    };
  },
  begonnen: (s, p) => s.gestopt.includes(p) || s.tekeningen.some((t) => (t.door === p && !!t.woord) || t.punten[p] !== undefined || !!t.gokken[p]?.length),
  // De tekeningen blijven in de rij staan, zodat hun nummers gelijk blijven voor wie net zit te tekenen.
  zonder: (s, p) => ({ ...s, spelers: s.spelers.filter((x) => x !== p), tekeningen: s.tekeningen.map((t) => (t.door === p ? { ...t, weg: true } : t)) }),
  aanZet: (s) => (klaar(s) ? [] : actief(s).filter((p) => teTekenen(s, p) >= 0 || teRaden(s, p).length > 0)),
  // Verandert met wat je zelf deed: je krijgt dus bericht als er na jouw laatste zet weer iets voor je klaarligt.
  beurtSleutel: (s, p) => String(s.tekeningen.filter((t) => (t.door === p ? t.woord : t.punten[p] !== undefined)).length),
  uitslag: (s): Uitslag | null =>
    klaar(s)
      ? s.spelers.map((p) => ({ speler: p, score: score(s, p), uit: s.gestopt.includes(p) })).sort((a, b) => Number(s.gestopt.includes(a.speler)) - Number(s.gestopt.includes(b.speler)) || b.score - a.score)
      : null,
};
