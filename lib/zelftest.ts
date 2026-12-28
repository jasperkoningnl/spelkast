import type { Controle } from "./controle";
import { fase, momenten, urenOver } from "./termijn";
import { type Beker, bekers, dagStand, kamerBekers, reeks, samenStand } from "./stand";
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
import { schaken, SchaakStand } from "./spellen/schaken";
import { BEGIN as DAMBEGIN, dammen, damZetten } from "./spellen/dammen";
import { maakSudoku, sudoku } from "./spellen/sudoku";
import { dader, maakDader } from "./spellen/dader";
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
  const rij = (lid_id: number, ms: number, punten = 80, gewonnen = true, dag = "2027-01-04", spel = "woordle") => ({ lid_id, spel, dag, ms, gewonnen, punten });
  // Bekers: de week van 4 t/m 10 januari 2027
  const week = [4, 5, 6, 7].flatMap((d) => [rij(1, 9, 90, true, `2027-01-0${d}`), rij(2, 5, 95, true, `2027-01-0${d}`)]).concat([rij(1, 9, 90, true, "2027-01-08")]);
  const wk = (b: Beker[]) => b.filter((x) => x.periode === "week").map((x) => [x.lid, x.metaal, x.naam, x.waarde]);
  is("Eigen score, niet de plek", dagStand(week, "woordle", "2027-01-04", "2027-01-10").map((x) => [x.id, x.punten, x.reeks]), [[1, 450, 5], [2, 380, 4]]);
  is("Weekbeker", wk(bekers(week, [], "2027-01-11")), [[1, "brons", "4 jan t/m 10 jan", 450]]);
  is("Lopende week geeft nog geen beker", bekers(week, [], "2027-01-10"), []);
  is("Alleen gespeeld geeft geen beker", bekers(week.filter((x) => x.lid_id === 1), [], "2027-01-11"), []);
  const gelijk = [rij(1, 9, 90, true, "2027-01-04"), rij(1, 9, 90, true, "2027-01-05"), rij(2, 5, 180, true, "2027-01-06")];
  is("Bij gelijke punten wint de reeks", wk(bekers(gelijk, [], "2027-01-11")).map((x) => x[0]), [1]);
  is("Helemaal gelijk: samen", wk(bekers([rij(1, 9, 90), rij(2, 5, 90)], [], "2027-01-11")).map((x) => x[0]), [1, 2]);
  const maand = [rij(1, 9, 90, true, "2027-01-04"), rij(2, 5, 60, true, "2027-01-05")];
  is("Maand en jaar", bekers(maand, [], "2028-01-01").filter((x) => x.lid === 1).map((x) => [x.periode, x.metaal, x.naam]), [["week", "brons", "4 jan t/m 10 jan"], ["maand", "zilver", "januari 2027"], ["jaar", "goud", "2027"]]);
  is("Geen goud over 2026", bekers([rij(1, 9, 90, true, "2026-12-14"), rij(2, 5, 60, true, "2026-12-15")], [], "2027-01-02").map((x) => x.periode), ["week", "maand"]);
  const pot = (id: number, a: number, b: number, plek = 2, dag = "2027-01-05") => ({ id, spel: "schaken", dag, spelers: [{ id: a, score: 1, plek: 1 }, { id: b, score: plek === 1 ? 1 : 0, plek }] });
  is("Samenspel: meeste overwinningen", wk(bekers([], [pot(1, 1, 2), pot(2, 1, 3), pot(3, 2, 3)], "2027-01-11")).map((x) => [x[0], x[3]]), [[1, 2]]);
  is("Minstens twee partijen", bekers([], [pot(1, 1, 2)], "2027-01-11"), []);
  is("Remise telt half, onderling beslist", wk(bekers([], [pot(1, 1, 2, 1), pot(2, 1, 3), pot(3, 2, 3), pot(4, 2, 1, 2)], "2027-01-11")).map((x) => x[0]), [2]);
  // Kamers: wie later komt of weggaat, verandert de oude stand niet; voor de start telt niets.
  const kmr = (gestart: string | null, leden: [number, string, string | null][]) => ({ id: 7, naam: "Test", code: "", gestart, leden: leden.map(([lid, sinds, tot]) => ({ lid, sinds, tot, beheerder: false })) });
  const drie = [rij(1, 9, 90), rij(2, 5, 60), rij(3, 5, 200)];
  is("Kamer: later lid telt niet mee", wk(kamerBekers(kmr("2027-01-01", [[1, "2027-01-01", null], [2, "2027-01-01", null], [3, "2027-01-08", null]]), drie, [], "2027-01-11")).map((x) => x[0]), [1]);
  is("Kamer: vertrokken lid blijft winnaar", wk(kamerBekers(kmr("2027-01-01", [[1, "2027-01-01", null], [2, "2027-01-01", null], [3, "2027-01-01", "2027-01-09"]]), drie, [], "2027-01-11")).map((x) => x[0]), [3]);
  is("Kamer: nog niet gestart", kamerBekers(kmr(null, [[1, "2027-01-01", null], [2, "2027-01-01", null]]), drie, [], "2027-01-11"), []);
  is("Kamer: beker heeft het kamernummer", kamerBekers(kmr("2027-01-01", [[1, "2027-01-01", null], [2, "2027-01-01", null]]), drie, [], "2027-01-11")[0]?.id, "7:week:woordle:2027-01-04");
  is("Kamer: partij met buitenstaander telt niet", kamerBekers(kmr("2027-01-01", [[1, "2027-01-01", null], [2, "2027-01-01", null]]), [], [pot(1, 1, 2), pot(2, 1, 2), pot(3, 3, 2), pot(4, 3, 2)], "2027-01-11").map((x) => x.lid), [1]);
  is("Partijen tegen elkaar", samenStand([pot(1, 1, 2), pot(2, 2, 1, 1)], "schaken", "2027-01-04", "2027-01-10").map((x) => [x.id, x.gewonnen, x.gelijk, x.verloren]), [[1, 1, 1, 0], [2, 0, 1, 1]]);

  // Schaken: herdersmat, promotie en remise op voorstel
  const speelLan = (s: SchaakStand, van: string, naar: string, x?: string, extra = {}) => { const v = (q: string) => (8 - Number(q[1])) * 8 + q.charCodeAt(0) - 97; return schaken.zet(s, s.spelers[s.zetten.length % 2], { soort: "zet", p: [v(van), v(naar)], ...(x ? { x } : {}), ...extra }, 0, rng); };
  let sc = schaken.begin([1, 2], rng, []);
  weigert("Pion drie vooruit", () => speelLan(sc, "e2", "e5"));
  for (const [a, b] of [["e2", "e4"], ["e7", "e5"], ["f1", "c4"], ["b8", "c6"], ["d1", "h5"], ["g8", "f6"], ["h5", "f7"]]) sc = speelLan(sc, a, b);
  is("Herdersmat", [sc.einde?.hoe, schaken.uitslag(sc)?.[0].speler], ["schaakmat", sc.spelers[0]]);
  let sr = schaken.begin([1, 2], rng, [sc]);
  is("Kleuren wisselen", sr.spelers, [...sc.spelers].reverse());
  weigert("Remise zonder voorstel", () => schaken.zet(sr, sr.spelers[1], { soort: "remise" }, 0, rng));
  sr = schaken.zet(speelLan(sr, "e2", "e4", undefined, { voorstel: true }), sr.spelers[1], { soort: "remise" }, 0, rng);
  is("Remise afgesproken", schaken.uitslag(sr)?.map((x) => x.score), [1, 1]);

  // Dammen: het bekende aantal standen na vier zetten, en slaan is verplicht
  const tel = (b: string, t: number, d: number): number => (d ? damZetten(b, t).reduce((a, z) => a + tel(z.na, 1 - t, d - 1), 0) : 1);
  is("Damzetten", [1, 2, 3, 4].map((d) => tel(DAMBEGIN, 0, d)), [9, 81, 658, 4265]);
  const damBord = (w: number[], z: number[], W: number[] = []) => Array.from({ length: 100 }, (_, i) => (w.includes(i) ? "w" : z.includes(i) ? "z" : W.includes(i) ? "W" : ".")).join("");
  is("Meeste stenen slaan", damZetten(damBord([67, 61], [56, 34, 50]), 0).map((x) => x.p), [[67, 45, 23]]);
  is("Dam slaat van ver", damZetten(damBord([], [54], [90]), 0).map((x) => x.p.at(-1)), [45, 36, 27, 18, 9]);
  const db = dammen.begin([1, 2], rng, []);
  weigert("Zwart begint niet", () => dammen.zet(db, db.spelers[1], { soort: "zet", p: [30, 41] }, 0, rng));

  // Bedenktijd: overdag op 24, 48 en 64 uur, 's nachts verschoven
  const uurVan = (d: string) => momenten(Date.parse(d)).map((t) => (t - Date.parse(d)) / 3600000);
  is("Beurt om 18 uur", uurVan("2027-01-04T18:00:00+01:00"), [24, 48, 64]);
  is("Beurt om 14 uur", uurVan("2027-01-04T14:00:00+01:00"), [24, 48, 55]);
  is("Beurt om 23 uur", uurVan("2027-01-04T23:00:00+01:00"), [33, 57, 64]);
  is("Nog 48 uur", [fase(0, 24 * 3600000 - 1), urenOver(0, 24 * 3600000)], [0, 48]);
  is("Uitvaller eindigt onderaan", verdeel([{ speler: 1, score: 10 }, { speler: 2, score: 10, uit: true }], 100).map((x) => x.plek), [1, 2]);

  const su = maakSudoku("2027-01-04");
  is("Sudoku met hint", sudoku.oordeel(su, [{ t: "h", i: su.gegeven.indexOf(0) }, { t: "k", v: su.oplossing }]).punten, 92);
  is("Sudoku met fouten weggehaald", sudoku.oordeel(su, [{ t: "c" }, { t: "k", v: su.oplossing }]).samenvatting, "1 keer fouten weggehaald");
  weigert("Sudoku fout", () => sudoku.oordeel(su, [{ t: "k", v: su.gegeven }]));
  const zk = maakDader("2027-01-04");
  is("Zaak opgelost na een valse beschuldiging", dader.oordeel(zk, [{ t: "f" }, { t: "k", plek: zk.plek }]).punten, 90);

  return [{ naam: "Spelregels", aantal: `${n} controles`, fouten }];
}
