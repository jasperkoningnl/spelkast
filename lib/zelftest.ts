import type { Controle } from "./controle";
import { reeks, snelheidsbonus } from "./stand";
import { verdeel } from "./partij";
import { berekenLeg, N, scrabble, ScrabbleStand, STENEN, Tegel, vakSoort } from "./spellen/scrabble";
import { beoordeel } from "./spellen/woordle";
import { quiz } from "./spellen/quiz";
import { maakRng } from "./rng";
import { afstand, KaartVorm, naarKaart, vanKaart } from "./spellen/kaart-regels";
import { krabbel } from "./spellen/krabbel";
import { kroontjes, maakKroontjes } from "./spellen/kroontjes";
import { prikker } from "./spellen/prikker";
import { zeeslag } from "./spellen/zeeslag";
import { keurVloot, willekeurigeVloot } from "./spellen/zeeslag-regels";

const KAART_NL: KaartVorm = { h: 1156, west: 3.2, noord: 53.62, sx: 240.96, sy: 393.1, mercator: false, land: "", grens: "" };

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

  // Prikker: raak is honderd, aan de andere kant van het land bijna niets.
  const pp = { kaart: "nl" as const, plaatsen: Array(5).fill({ naam: "Utrecht", wat: "", lat: 52.09, lon: 5.12 }) };
  is("Prikker raak", prikker.oordeel(pp, Array(5).fill([52.09, 5.12])).punten, 100);
  is("Prikker mis", prikker.oordeel(pp, Array(5).fill([53.4, 6.9])).gewonnen, false);
  is("Afstand Amsterdam Maastricht", Math.round(afstand(52.37, 4.9, 50.85, 5.69) / 10), 18);
  const nl = naarKaart(KAART_NL, 52.16, 5.39);
  is("Kaart heen en terug", vanKaart(KAART_NL, ...nl).map((x) => x.toFixed(2)), ["52.16", "5.39"]);
  weigert("Prik buiten de wereld", () => prikker.oordeel(pp, [[95, 0]]));

  const kp = maakKroontjes("2027-01-02");
  is("Kroontjes opgelost", kroontjes.oordeel(kp, [{ t: "h", r: 1 }, { t: "k", k: kp.oplossing }]).punten, 88);
  weigert("Kroontjes fout", () => kroontjes.oordeel(kp, [{ t: "k", k: [...kp.oplossing].reverse() }]));

  // Krabbel met z'n drieën: tekenen, raden, en wat de een niet weet blijft geheim.
  let k = krabbel.begin([1, 2, 3], rng, []);
  is("Twee rondes met z'n drieën", k.tekeningen.length, 6);
  const nrVan = (p: number) => k.tekeningen.findIndex((t) => t.door === p && !t.woord);
  const lijn = [[0, 10, 1, 1, 500, 500]];
  weigert("Lege tekening", () => krabbel.zet(k, 1, { soort: "teken", nr: nrVan(1), keuze: 0, lijnen: [] }, 0, rng));
  const nr1 = nrVan(1);
  k = krabbel.zet(k, 1, { soort: "teken", nr: nr1, keuze: 0, lijnen: lijn }, 0, rng);
  const w1 = k.tekeningen[nr1].woord!;
  is("Woord blijft geheim", JSON.stringify(krabbel.beeld(k, 2, 0)).includes(`"woord":"${w1}"`), false);
  k = krabbel.zet(k, 2, { soort: "raad", nr: nr1, tekst: "qqqqqq" }, 0, rng);
  k = krabbel.zet(k, 2, { soort: "raad", nr: nr1, tekst: `De ${w1.toUpperCase()} ` }, 0, rng);
  is("Goed bij de tweede gok", [k.tekeningen[nr1].punten[2], (krabbel.beeld(k, 1, 0) as { spelers: { punten: number }[] }).spelers[0].punten], [70, 50]);
  k = krabbel.zet(k, 3, { soort: "stop" }, 0, rng);
  k = krabbel.zet(k, 2, { soort: "stop" }, 0, rng);
  is("Een speler over is einde", krabbel.uitslag(k)?.[0].speler, 1);

  let z = zeeslag.begin([1, 2], rng, []);
  weigert("Schieten voor de opstelling", () => zeeslag.zet(z, z.spelers[0], { soort: "vuur", cellen: [1, 2] }, 0, rng));
  const [za, zb] = z.spelers;
  const vloot = [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [40, 41]];
  weigert("Schip over de rand", () => zeeslag.zet(z, za, { soort: "vloot", schepen: [[7, 8, 9, 10, 11], ...vloot.slice(1)] }, 0, rng));
  weigert("Schepen over elkaar", () => zeeslag.zet(z, za, { soort: "vloot", schepen: [vloot[0], [0, 10, 20, 30], ...vloot.slice(2)] }, 0, rng));
  for (const p of [za, zb]) z = zeeslag.zet(z, p, { soort: "vloot", schepen: vloot }, 0, rng);
  is("Vloot van de ander blijft geheim", (zeeslag.beeld(z, za, 0) as { gezonken: unknown[] }).gezonken, [null, null, null, null, null]);
  weigert("Te veel schoten", () => zeeslag.zet(z, za, { soort: "vuur", cellen: [0, 1, 2] }, 0, rng));
  const doel = vloot.flat();
  z = zeeslag.zet(z, za, { soort: "vuur", cellen: [40, 41] }, 0, rng);
  is("Gezonken", (zeeslag.beeld(z, za, 0) as { gezonken: unknown[] }).gezonken[4], [40, 41]);
  for (let q = 0; q < 5; q++) {
    z = zeeslag.zet(z, zb, { soort: "vuur", cellen: [97 - q * 3, 98 - q * 3, 99 - q * 3] }, 0, rng);
    z = zeeslag.zet(z, za, { soort: "vuur", cellen: doel.slice(q * 3, q * 3 + 3) }, 0, rng);
  }
  is("Alles gezonken", zeeslag.uitslag(z), [{ speler: za, score: 17 }, { speler: zb, score: 0 }]);
  for (let q = 0; q < 20; q++) keurVloot(willekeurigeVloot(rng));

  is("Puntenverdeling", verdeel([{ speler: 1, score: 9 }, { speler: 2, score: 5 }], 100).map((x) => x.punten), [100, 25]);
  is("Gelijkspel", verdeel([{ speler: 1, score: 5 }, { speler: 2, score: 5 }], 100).map((x) => [x.plek, x.punten]), [[1, 63], [1, 63]]);
  is("Reeks loopt door zonder vandaag", reeks(new Set(["2026-12-30", "2026-12-31", "2027-01-01"]), "2027-01-02"), { nu: 3, beste: 3 });
  is("Reeks breekt", reeks(new Set(["2026-12-28", "2026-12-29", "2026-12-31"]), "2026-12-31"), { nu: 1, beste: 2 });
  const rij = (lid_id: number, ms: number, gewonnen = true) => ({ lid_id, spel: "woordle", dag: "2027-01-01", ms, gewonnen, punten: 80 });
  is("Snelheidsbonus", [...snelheidsbonus([rij(1, 50), rij(2, 40), rij(3, 10, false)]).values()], [15, 10]);

  return [{ naam: "Spelregels", aantal: `${n} controles`, fouten }];
}
