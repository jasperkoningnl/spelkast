import type { Controle } from "./controle";
import { reeks, snelheidsbonus } from "./stand";
import { verdeel } from "./partij";
import { berekenLeg, N, scrabble, ScrabbleStand, STENEN, Tegel, vakSoort } from "./spellen/scrabble";
import { beoordeel } from "./spellen/woordle";
import { quiz } from "./spellen/quiz";
import { maakRng } from "./rng";

const leg = (woord: string, i: number, d = 1): Tegel[] => [...woord].map((letter, k) => ({ i: i + k * d, letter, blanco: false }));

export function testSpellen(): Controle[] {
  const fouten: string[] = [];
  let n = 0;
  const is = (naam: string, a: unknown, b: unknown) => {
    n++;
    if (JSON.stringify(a) !== JSON.stringify(b)) fouten.push(`${naam}: ${JSON.stringify(a)} in plaats van ${JSON.stringify(b)}`);
  };
  const weigert = (naam: string, f: () => unknown) => {
    n++;
    try {
      f();
      fouten.push(`${naam}: had geweigerd moeten worden`);
    } catch {
      /* goed */
    }
  };

  is("Woordle dubbele letter", beoordeel("latte", "tegel"), ["plek", "fout", "plek", "fout", "plek"]);
  is("Aantal stenen", Object.values(STENEN).reduce((t, [a]) => t + a, 0), 102);

  const leeg = Array<string>(N * N).fill("");
  // KAT over het midden: K3 A1 T2, dubbele woordwaarde op de ster
  is("KAT op de ster", berekenLeg(leeg, leg("KAT", 111)).punten, 12);
  weigert("Eerste woord naast de ster", () => berekenLeg(leeg, leg("KAT", 0)));
  weigert("Gat in het woord", () => berekenLeg(leeg, [...leg("KA", 111), ...leg("T", 114)]));
  weigert("Schuin leggen", () => berekenLeg(leeg, leg("KAT", 112, N + 1)));
  const bord = leeg.slice();
  leg("KAT", 111).forEach((t) => (bord[t.i] = t.letter));
  // Een S achter KAT, met OS omlaag: KATS en SOS
  const r = berekenLeg(bord, leg("SOS", 114, N));
  is("Kruiswoord", r.woorden.map((w) => w.woord), ["SOS", "KATS"]);
  weigert("Los van de rest", () => berekenLeg(bord, leg("OM", 0)));
  weigert("Bezet vak", () => berekenLeg(bord, leg("OM", 112)));
  bord[110] = "s";
  is("Blanco telt nul", berekenLeg(bord, leg("E", 114)).punten, 0 + 3 + 1 + 2 + (vakSoort(114) === "." ? 1 : NaN));
  is("Bingo", berekenLeg(leeg, leg("KANTOOR", 109)).punten >= 50, true);

  // Hele partijen spelen met willekeurig passen en ruilen: de stenen blijven kloppen.
  const rng = maakRng("zelftest");
  let s: ScrabbleStand = scrabble.begin([1, 2, 3], rng, []);
  for (let k = 0; k < 4; k++) {
    const p = s.spelers[s.beurt];
    s = scrabble.zet(s, p, { soort: "ruil", letters: s.rekken[p].slice(0, 3) }, 0, rng);
    is(`Stenen na ruil ${k}`, s.zak.length + Object.values(s.rekken).reduce((t, x) => t + x.length, 0), 102);
  }
  weigert("Niet aan de beurt", () => scrabble.zet(s, s.spelers[(s.beurt + 1) % 3], { soort: "pas" }, 0, rng));
  s = scrabble.zet(s, s.spelers[s.beurt], { soort: "pas" }, 0, rng);
  s = scrabble.zet(s, s.spelers[s.beurt], { soort: "pas" }, 0, rng);
  is("Zes beurten zonder woord is einde", s.klaar, true);

  let q = quiz.begin([1, 2], rng, []);
  q = quiz.zet(q, 1, { soort: "volgende" }, 1000, rng);
  q = quiz.zet(q, 1, { soort: "volgende" }, 9000, rng);
  is("Klok start een keer", q.gestart[1], 1000);
  q = quiz.zet(q, 1, { soort: "antwoord", nr: 0, keuze: q.vragen[0].juist }, 2000, rng);
  is("Snel en goed", q.antwoorden[1][0].punten, 150);
  q = quiz.zet(q, 1, { soort: "volgende" }, 3000, rng);
  q = quiz.zet(q, 1, { soort: "antwoord", nr: 1, keuze: q.vragen[1].juist }, 60000, rng);
  is("Te laat", q.antwoorden[1][1].punten, 0);
  is("Tien vragen", new Set(q.vragen.map((v) => v.id)).size, 10);

  is("Puntenverdeling", verdeel([{ speler: 1, score: 9 }, { speler: 2, score: 5 }], 100).map((x) => x.punten), [100, 25]);
  is("Gelijkspel", verdeel([{ speler: 1, score: 5 }, { speler: 2, score: 5 }], 100).map((x) => [x.plek, x.punten]), [[1, 63], [1, 63]]);
  is("Reeks loopt door zonder vandaag", reeks(new Set(["2026-12-30", "2026-12-31", "2027-01-01"]), "2027-01-02"), { nu: 3, beste: 3 });
  is("Reeks breekt", reeks(new Set(["2026-12-28", "2026-12-29", "2026-12-31"]), "2026-12-31"), { nu: 1, beste: 2 });
  const rij = (lid_id: number, ms: number, gewonnen = true) => ({ lid_id, spel: "woordle", dag: "2027-01-01", ms, gewonnen, punten: 80 });
  is("Snelheidsbonus", [...snelheidsbonus([rij(1, 50), rij(2, 40), rij(3, 10, false)]).values()], [15, 10]);

  return [{ naam: "Spelregels", aantal: `${n} controles`, fouten }];
}
