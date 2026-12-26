import { KRABBEL } from "@/data/krabbel";
import { PLAATSEN } from "@/data/plaatsen";
import { QUIZ } from "@/data/quiz";
import { STRENGEN } from "@/data/strengen";
import { TOP5 } from "@/data/top5";
import { VERBANDEN, VerbandenBron } from "@/data/verbanden";
import { WOORDLE } from "@/data/woordle";
import { controleerPuzzel, maakStrengen } from "./spellen/strengen";
import { datumSleutel, plusDagen } from "./datum";
import { plat } from "./spellen/krabbel-regels";
import { maakKroontjes, oplossingen as kroonOplossingen } from "./spellen/kroontjes";
import { maakPrikker } from "./spellen/prikker";
import { maakDader } from "./spellen/dader";
import { maakSudoku, metLogica } from "./spellen/sudoku";
import { isWoord } from "./woordenboek";

export type Controle = { naam: string; aantal: string; fouten: string[] };

// Telt de manieren om de zestien woorden te verdelen, met alle dubbele betekenissen.
export function oplossingen(p: VerbandenBron): number {
  const alle = p.groepen.flatMap((g) => g.woorden);
  const past = p.groepen.map((g) => new Set([...g.woorden, ...(g.ook ?? [])]));
  const vol = [0, 0, 0, 0];
  const tel = (i: number): number => {
    if (i === alle.length) return 1;
    let n = 0;
    for (let k = 0; k < 4; k++)
      if (vol[k] < 4 && past[k].has(alle[i])) {
        vol[k]++;
        n += tel(i + 1);
        vol[k]--;
      }
    return n;
  };
  return tel(0);
}

export function controleer(): Controle[] {
  const uit: Controle[] = [];
  const dubbel = (ids: string[]) => ids.filter((x, i) => ids.indexOf(x) !== i).map((x) => `${x} dubbel`);

  uit.push({ naam: "Woordle", aantal: `${WOORDLE.length} woorden`, fouten: [...dubbel(WOORDLE), ...WOORDLE.filter((w) => w.length !== 5 || !isWoord(w)).map((w) => `${w} staat niet in de lijst`)] });

  uit.push({
    naam: "Verbanden",
    aantal: `${VERBANDEN.length} puzzels`,
    fouten: [
      ...dubbel(VERBANDEN.map((p) => p.id)),
      ...VERBANDEN.flatMap((p) => {
        const alle = p.groepen.flatMap((g) => g.woorden);
        const f: string[] = [];
        if (p.groepen.length !== 4 || p.groepen.some((g) => g.woorden.length !== 4)) f.push(`${p.id}: geen vier keer vier`);
        if (new Set(alle).size !== 16) f.push(`${p.id}: dubbel woord`);
        const n = oplossingen(p);
        if (n !== 1) f.push(`${p.id}: ${n} oplossingen`);
        return f;
      }),
    ],
  });

  uit.push({
    naam: "Strengen",
    aantal: `${STRENGEN.length} thema's`,
    fouten: [
      ...dubbel(STRENGEN.map((t) => t.id)),
      ...STRENGEN.flatMap((t) => {
        const f = [t.spangram, ...t.woorden].filter((w) => !/^[A-Z]{4,15}$/.test(w)).map((w) => `${t.id}: ${w} mag niet`);
        for (const dag of ["2027-01-10", "2027-06-01", "2028-02-02"]) {
          try {
            f.push(...controleerPuzzel(maakStrengen(t.id, dag)).map((x) => `${t.id}: ${x}`));
          } catch (e) {
            f.push(String((e as Error).message));
          }
        }
        return f;
      }),
    ],
  });

  uit.push({
    naam: "Top 5",
    aantal: `${TOP5.length} vragen`,
    fouten: [
      ...dubbel(TOP5.map((t) => t.id)),
      ...TOP5.flatMap((q) => {
        const f: string[] = [];
        const beter = (a: number, b: number) => (q.richting === "hoog" ? a > b : a < b);
        if (q.top.length !== 5) f.push(`${q.id}: geen vijf antwoorden`);
        if (q.buiten.length < 2) f.push(`${q.id}: te weinig afleiders`);
        if ([...q.top, ...q.buiten].some((o) => !Number.isFinite(o.waarde))) f.push(`${q.id}: waarde ontbreekt`);
        for (let i = 0; i < 4; i++) if (!beter(q.top[i].waarde, q.top[i + 1].waarde)) f.push(`${q.id}: ${q.top[i].naam} staat verkeerd`);
        // Bij de winnaars van het Songfestival staan de afleiders los van de volgorde.
        if (q.id !== "songfestival") for (const o of q.buiten) if (!beter(q.top[4].waarde, o.waarde)) f.push(`${q.id}: ${o.naam} hoort in de top 5`);
        const namen = [...q.top, ...q.buiten].map((o) => o.naam);
        if (new Set(namen).size !== namen.length) f.push(`${q.id}: dubbele naam`);
        return f;
      }),
    ],
  });

  uit.push({
    naam: "Quiz",
    aantal: `${QUIZ.length} vragen`,
    fouten: [
      ...dubbel(QUIZ.map((q) => q.id)),
      ...dubbel(QUIZ.map((q) => q.vraag)),
      ...QUIZ.filter((q) => q.fout.length !== 3 || new Set([q.goed, ...q.fout]).size !== 4).map((q) => `${q.id}: geen vier verschillende antwoorden`),
    ],
  });

  const plaatsen = Object.entries(PLAATSEN);
  uit.push({
    naam: "Prikker",
    aantal: `${plaatsen.reduce((n, [, l]) => n + l.length, 0)} plaatsen`,
    fouten: [
      ...plaatsen.flatMap(([k, l]) => dubbel(l.map((p) => `${k} ${p[0]}`))),
      ...Array.from({ length: 60 }, (_, i) => plusDagen("2027-01-01", i)).flatMap((d) => (new Set(maakPrikker(d).plaatsen.map((p) => p.naam)).size === 5 ? [] : [`${d}: dubbele plaats`])),
    ],
  });
  uit.push({
    naam: "Kroontjes",
    aantal: "7 puzzels op proef",
    fouten: Array.from({ length: 7 }, (_, i) => plusDagen(datumSleutel(), i + 1)).flatMap((d) => {
      try {
        const p = maakKroontjes(d);
        const o = kroonOplossingen(p.n, p.vakken);
        return o.length === 1 && String(o[0]) === String(p.oplossing) ? [] : [`${d}: ${o.length} oplossingen`];
      } catch (e) {
        return [(e as Error).message];
      }
    }),
  });
  const morgen = Array.from({ length: 3 }, (_, i) => plusDagen(datumSleutel(), i + 1));
  const proef = (f: (d: string) => string[], n = 3) => morgen.slice(0, n).flatMap((d) => { try { return f(d).map((x) => `${d}: ${x}`); } catch (e) { return [(e as Error).message]; } });
  uit.push({ naam: "Sudoku", aantal: "3 puzzels op proef", fouten: proef((d) => { const p = maakSudoku(d); return String(metLogica(p.gegeven)) === String(p.oplossing) ? [] : ["niet op te lossen zonder gokken"]; }) });
  uit.push({ naam: "De Dader", aantal: "1 zaak op proef", fouten: proef((d) => { const p = maakDader(d); return p.plek.filter((i) => p.kamer[i] === p.kamer[p.plek[p.n - 1]]).length === 2 ? [] : ["de dader klopt niet"]; }, 1) });
  const woorden = KRABBEL.flat().flatMap((w) => [w.woord, ...w.ook]);
  uit.push({ naam: "Krabbel", aantal: `${KRABBEL.flat().length} woorden`, fouten: [...dubbel(woorden), ...KRABBEL.flat().filter((w) => plat(w.woord).length < 2 || /\s/.test(w.woord)).map((w) => `${w.woord} mag niet`)] });
  return uit;
}
