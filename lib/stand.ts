import { sql } from "./db";
import { datumSleutel, duur, maandagVan, maandNaam, plusDagen, weekNummer } from "./datum";
import { DAGSPELLEN, DUELS, spelNaam } from "./spellen/register";

export type Periode = "dag" | "week" | "maand" | "alles";
export type DagRij = { lid_id: number; spel: string; dag: string; ms: number; gewonnen: boolean; punten: number };
export type PartijRij = { id: number; spel: string; dag: string; spelers: { id: number; score: number; plek: number }[] };

// ---------- Puntentelling van de dagpuzzels
// De score in het spel zelf is niet te vergelijken tussen spellen. Voor de stand telt daarom hoe je het deed naast de anderen.
export const TELLING = { opgelost: 50, nietGelukt: 20, plek: 50, tellen: 5, extraPuzzel: 5, perReeksdag: 2, meesteReeks: 20, extraDag: 25, dagenWeek: 5, dagenMaand: 20 };

/** Punten per gespeelde puzzel. Hoe meer mensen meededen, hoe meer er boven- en onderin te halen valt; alleen spelen geeft het midden. */
export function dagpunten(rijen: DagRij[]): Map<DagRij, number> {
  const groepen = new Map<string, DagRij[]>(), uit = new Map<DagRij, number>();
  for (const r of rijen) { const k = `${r.spel}|${r.dag}`; const g = groepen.get(k); if (g) g.push(r); else groepen.set(k, [r]); }
  for (const g of groepen.values()) {
    g.sort((a, b) => Number(b.gewonnen) - Number(a.gewonnen) || b.punten - a.punten || a.ms - b.ms);
    g.forEach((r, i) => uit.set(r, Math.round((r.gewonnen ? TELLING.opgelost : TELLING.nietGelukt) + (TELLING.plek * (g.length - 0.5 - i)) / g.length)));
  }
  return uit;
}

const besteSom = (l: number[], n: number, extra: number) => [...l].sort((a, b) => b - a).slice(0, n).reduce((a, b) => a + b, 0) + Math.max(0, l.length - n) * extra;

export type Dagscore = { score: number; puzzels: Record<string, number>; reeks: number };
/** De score van iedereen op elke dag: de beste vijf puzzels, iets extra's voor meer, en je reeks. */
export function dagscores(rijen: DagRij[]): Map<number, Map<string, Dagscore>> {
  const punten = dagpunten(rijen), uit = new Map<number, Map<string, Dagscore>>();
  for (const r of rijen) {
    const m = uit.get(r.lid_id) ?? new Map<string, Dagscore>();
    uit.set(r.lid_id, m);
    const d = m.get(r.dag) ?? { score: 0, puzzels: {}, reeks: 0 };
    m.set(r.dag, d);
    d.puzzels[r.spel] = punten.get(r)!;
  }
  for (const m of uit.values())
    for (const dag of [...m.keys()].sort()) {
      const d = m.get(dag)!;
      d.reeks = (m.get(plusDagen(dag, -1))?.reeks ?? 0) + 1;
      d.score = besteSom(Object.values(d.puzzels), TELLING.tellen, TELLING.extraPuzzel) + Math.min(TELLING.meesteReeks, TELLING.perReeksdag * d.reeks);
    }
  return uit;
}
const periodeScore = (dagen: number[], periode: Periode) =>
  periode === "week" ? besteSom(dagen, TELLING.dagenWeek, TELLING.extraDag) : periode === "maand" ? besteSom(dagen, TELLING.dagenMaand, TELLING.extraDag) : dagen.reduce((a, b) => a + b, 0);

// Lopende reeks: opeenvolgende dagen tot en met vandaag, of gisteren als vandaag nog open is.
export function reeks(dagen: Set<string>, vandaag: string): { nu: number; beste: number } {
  let d = dagen.has(vandaag) ? vandaag : plusDagen(vandaag, -1);
  let nu = 0;
  while (dagen.has(d)) {
    nu++;
    d = plusDagen(d, -1);
  }
  let beste = 0, loop = 0, vorige = "";
  for (const x of [...dagen].sort()) {
    loop = vorige && plusDagen(vorige, 1) === x ? loop + 1 : 1;
    beste = Math.max(beste, loop);
    vorige = x;
  }
  return { nu, beste };
}

export async function leesDagen(): Promise<DagRij[]> {
  return sql("select d.lid_id, d.spel, d.dag, d.ms, d.gewonnen, d.punten from dagspellen d join leden l on l.id = d.lid_id and l.actief where d.klaar");
}
/** Afgelopen partijen, de oudste eerst. */
export async function leesPartijen(): Promise<PartijRij[]> {
  return sql(
    `select p.id, p.spel, to_char(p.bijgewerkt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD') as dag,
       json_agg(json_build_object('id', s.lid_id, 'score', s.score, 'plek', s.plek) order by s.plek, s.volgorde) as spelers
     from partijen p join partij_spelers s on s.partij_id = p.id where p.status = 'klaar' group by p.id order by p.bijgewerkt, p.id`,
  );
}

export function reeksen(dagen: DagRij[], lid: number, vandaag: string) {
  const mijn = dagen.filter((r) => r.lid_id === lid);
  return {
    samen: reeks(new Set(mijn.map((r) => r.dag)), vandaag),
    perSpel: Object.fromEntries(DAGSPELLEN.map((s) => [s.id, reeks(new Set(mijn.filter((r) => r.spel === s.id && r.gewonnen).map((r) => r.dag)), vandaag)])),
  };
}

// ---------- Rating van de partijen, zoals bij schaken
const BEGIN = 1000, K = 32;
export const OP_DE_LIJST = 3; // zoveel partijen voor je op de ranglijst komt
export type Rating = { rating: number; partijen: number; gewonnen: number; gelijk: number; verloren: number; verloop: { partij: number; dag: string; winst: number; tegen: number[] }[] };
export function ratings(partijen: PartijRij[]): Map<number, Rating> {
  const uit = new Map<number, Rating>();
  const van = (id: number) => { let r = uit.get(id); if (!r) uit.set(id, (r = { rating: BEGIN, partijen: 0, gewonnen: 0, gelijk: 0, verloren: 0, verloop: [] })); return r; };
  for (const p of partijen) {
    if (p.spelers.length < 2) continue;
    // Met meer spelers telt elk paar als een halve of kleinere partij, zodat een potje met zes niet zwaarder weegt.
    const winst = p.spelers.map((a) => p.spelers.filter((b) => b.id !== a.id).reduce((t, b) => {
      const verwacht = 1 / (1 + 10 ** ((van(b.id).rating - van(a.id).rating) / 400));
      return t + (a.plek < b.plek ? 1 : a.plek === b.plek ? 0.5 : 0) - verwacht;
    }, 0) * (K / (p.spelers.length - 1)));
    const eersten = p.spelers.filter((s) => s.plek === 1).length;
    p.spelers.forEach((s, i) => {
      const r = van(s.id);
      r.rating += winst[i];
      r.partijen++;
      if (s.plek > 1) r.verloren++;
      else if (eersten > 1) r.gelijk++;
      else r.gewonnen++;
      r.verloop.push({ partij: p.id, dag: p.dag, winst: winst[i], tegen: p.spelers.filter((x) => x.id !== s.id).map((x) => x.id) });
    });
  }
  return uit;
}
/** Hoeveel rating deze partij iedereen opleverde of kostte. */
export async function ratingVan(partij: number): Promise<Record<number, number>> {
  const uit: Record<number, number> = {};
  for (const [id, r] of ratings(await leesPartijen())) { const v = r.verloop.find((x) => x.partij === partij); if (v) uit[id] = Math.round(v.winst); }
  return uit;
}

// ---------- Bekers
export type Beker = { lid: number; soort: "dag" | "week" | "puzzel" | "maand" | "duel"; spel?: string; dag: string }; // dag: de laatste dag van de periode
const MIN_SPELERS = 3;
const winnaars = (punten: Map<number, number>) => { const m = Math.max(...punten.values()); return [...punten].filter(([, p]) => p === m).map(([id]) => id); };
const einde = (dag: string, soort: "week" | "maand") => {
  if (soort === "week") return plusDagen(maandagVan(dag), 6);
  const [j, m] = dag.split("-").map(Number);
  return new Date(Date.UTC(j, m, 0)).toISOString().slice(0, 10);
};

/** Alle bekers van voor vandaag. Een periode telt pas mee als hij helemaal voorbij is. */
export function bekers(rijen: DagRij[], partijen: PartijRij[], vandaag: string): Beker[] {
  const uit: Beker[] = [], scores = dagscores(rijen);
  const geef = (soort: Beker["soort"], dag: string, punten: Map<number, number>, spel?: string) => { if (dag < vandaag && punten.size) for (const lid of winnaars(punten)) uit.push({ lid, soort, dag, ...(spel ? { spel } : {}) }); };
  const groep = (sleutel: (dag: string) => string) => {
    const g = new Map<string, Map<number, number[]>>();
    for (const [lid, m] of scores) for (const [dag, d] of m) {
      const k = sleutel(dag), x = g.get(k) ?? new Map<number, number[]>();
      g.set(k, x);
      x.set(lid, [...(x.get(lid) ?? []), d.score]);
    }
    return g;
  };
  for (const [soort, periode] of [["dag", "dag"], ["week", "week"], ["maand", "maand"]] as const)
    for (const [dag, m] of groep((d) => (soort === "dag" ? d : einde(d, soort))))
      if (m.size >= MIN_SPELERS) geef(soort, dag, new Map([...m].map(([lid, l]) => [lid, periodeScore(l, periode)])));

  // Kampioen per puzzel: je beste vijf dagen van de week, met minstens vier dagen gespeeld.
  const perWeek = new Map<string, Map<number, number[]>>();
  for (const [lid, m] of scores) for (const [dag, d] of m) for (const [spel, p] of Object.entries(d.puzzels)) {
    const k = `${einde(dag, "week")}|${spel}`, x = perWeek.get(k) ?? new Map<number, number[]>();
    perWeek.set(k, x);
    x.set(lid, [...(x.get(lid) ?? []), p]);
  }
  for (const [k, m] of perWeek) {
    const [dag, spel] = k.split("|");
    if (m.size >= MIN_SPELERS) geef("puzzel", dag, new Map([...m].filter(([, l]) => l.length >= 4).map(([lid, l]) => [lid, besteSom(l, 5, 0)])), spel);
  }

  // Kampioen van een partijspel: wie won die maand de meeste rating? Zo wint niet elke maand dezelfde.
  for (const d of DUELS) {
    const maanden = new Map<string, Map<number, { winst: number; n: number; tegen: Set<number> }>>();
    for (const [lid, r] of ratings(partijen.filter((p) => p.spel === d.id))) for (const v of r.verloop) {
      const k = einde(v.dag, "maand"), m = maanden.get(k) ?? new Map();
      maanden.set(k, m);
      const x = m.get(lid) ?? { winst: 0, n: 0, tegen: new Set<number>() };
      m.set(lid, x);
      x.winst += v.winst; x.n++; v.tegen.forEach((t) => x.tegen.add(t));
    }
    for (const [dag, m] of maanden) geef("duel", dag, new Map([...m].filter(([, x]) => x.n >= 3 && x.tegen.size >= 2 && x.winst > 0).map(([lid, x]) => [lid, Math.round(x.winst * 100)])), d.id);
  }
  return uit.sort((a, b) => a.dag.localeCompare(b.dag));
}

const TRAPPEN = { dag: [1, 3, 10], week: [1, 3, 5], puzzel: [1, 3, 5], reeks: [7, 30, 100] };
const kampioen = (spel: string) => `${spelNaam(spel).replace(/^De /, "").replace(/ /g, "\u00a0")}-kampioen`;
export const bekerNaam = (b: Beker) =>
  b.soort === "dag" ? "Dagwinnaar" : b.soort === "week" ? "Weekwinnaar" : b.soort === "puzzel" ? `${kampioen(b.spel!)} van de week` : `${b.soort === "maand" ? "Algemeen kampioen" : kampioen(b.spel!)} ${maandNaam(b.dag)} ${b.dag.slice(0, 4)}`;

/** De prijzenkast van een speler. */
export async function kast(lid: number) {
  const vandaag = datumSleutel();
  const [rijen, partijen] = await Promise.all([leesDagen(), leesPartijen()]);
  const mijn = bekers(rijen, partijen, vandaag).filter((b) => b.lid === lid);
  const trap = (id: string, naam: string, aantal: number, stappen: number[], uitleg: string, spel?: string) => ({
    id, naam, spel: spel ?? null, aantal, niveau: stappen.filter((s) => aantal >= s).length, volgende: stappen.find((s) => aantal < s) ?? null, uitleg,
  });
  const tel = (soort: string, spel?: string) => mijn.filter((b) => b.soort === soort && (!spel || b.spel === spel)).length;
  return {
    lid,
    trappen: [
      trap("dag", "Dagwinnaar", tel("dag"), TRAPPEN.dag, "Haal de hoogste score van de dag."),
      trap("week", "Weekwinnaar", tel("week"), TRAPPEN.week, "Haal de hoogste score van de week."),
      trap("reeks", "Reeks", reeksen(rijen, lid, vandaag).samen.beste, TRAPPEN.reeks, "Speel zoveel dagen achter elkaar minstens een puzzel."),
      ...DAGSPELLEN.map((s) => trap(`puzzel-${s.id}`, kampioen(s.id), tel("puzzel", s.id), TRAPPEN.puzzel, `Wees een week lang de beste bij ${s.naam}. Speel minstens vier dagen.`, s.id)),
    ],
    uniek: mijn.filter((b) => b.soort === "maand" || b.soort === "duel").reverse().map((b) => ({ naam: b.soort === "maand" ? "Algemeen kampioen" : kampioen(b.spel!), maand: `${maandNaam(b.dag)} ${b.dag.slice(0, 4)}`, spel: b.spel ?? null })),
  };
}

// ---------- Ranglijsten
export async function ranglijst(spel: string, leden: { id: number }[]) {
  const vandaag = datumSleutel(), s = DAGSPELLEN.find((x) => x.id === spel);
  if (!s) {
    const alle = await leesPartijen(), r = ratings(spel === "partijen" ? alle : alle.filter((p) => p.spel === spel));
    return {
      spel, soort: "rating", vanaf: OP_DE_LIJST,
      rang: leden.flatMap((l) => { const x = r.get(l.id); return x ? [{ id: l.id, rating: Math.round(x.rating), partijen: x.partijen, gewonnen: x.gewonnen, gelijk: x.gelijk, verloren: x.verloren, laatste: Math.round(x.verloop.at(-1)!.winst) }] : []; })
        .sort((a, b) => Number(b.partijen >= OP_DE_LIJST) - Number(a.partijen >= OP_DE_LIJST) || b.rating - a.rating),
    };
  }
  const alle = (await leesDagen()).filter((r) => r.spel === spel), punten = dagpunten(alle), van = plusDagen(vandaag, -29), vanaf = 5;
  return {
    spel, soort: "puzzel", vanaf,
    rang: leden.flatMap((l) => {
      const mijn = alle.filter((r) => r.lid_id === l.id), kort = mijn.filter((r) => r.dag >= van), goed = mijn.filter((r) => r.gewonnen);
      if (!kort.length) return [];
      const r = reeks(new Set(goed.map((x) => x.dag)), vandaag);
      return [{ id: l.id, gemiddeld: Math.round(kort.reduce((t, x) => t + punten.get(x)!, 0) / kort.length), keer: kort.length, reeks: r.nu, besteReeks: r.beste, snelste: goed.length ? Math.min(...goed.map((x) => x.ms)) : null }];
    }).sort((a, b) => Number(b.keer >= vanaf) - Number(a.keer >= vanaf) || b.gemiddeld - a.gemiddeld),
  };
}

export async function maakStand(periode: Periode, leden: { id: number; naam: string }[]) {
  const vandaag = datumSleutel();
  const van = periode === "dag" ? vandaag : periode === "week" ? maandagVan(vandaag) : periode === "maand" ? `${vandaag.slice(0, 7)}-01` : "0000";
  const [alleDagen, allePartijen] = await Promise.all([leesDagen(), leesPartijen()]);
  const dagen = alleDagen.filter((r) => r.dag >= van);
  const partijen = allePartijen.filter((p) => p.dag >= van);
  const scores = dagscores(alleDagen);
  const naam = (id: number) => leden.find((l) => l.id === id)?.naam ?? "iemand";

  const rang = leden
    .map((l) => {
      const d = [...(scores.get(l.id) ?? [])].filter(([dag]) => dag >= van).map(([, x]) => x);
      const perSpel: Record<string, number> = {};
      for (const x of d) for (const [spel, p] of Object.entries(x.puzzels)) perSpel[spel] = (perSpel[spel] ?? 0) + p;
      const p = partijen.flatMap((x) => x.spelers.filter((s) => s.id === l.id));
      const r = reeksen(alleDagen, l.id, vandaag);
      const punten = periodeScore(d.map((x) => x.score), periode);
      return {
        id: l.id, naam: l.naam, punten, dagpunten: Object.values(perSpel).reduce((a, b) => a + b, 0), duelpunten: 0, puzzels: d.reduce((t, x) => t + Object.keys(x.puzzels).length, 0), dagen: d.length,
        gewonnen: p.filter((s) => s.plek === 1).length, partijen: p.length, reeks: r.samen.nu, besteReeks: r.samen.beste, reekspunten: periode === "dag" && d[0] ? Math.min(TELLING.meesteReeks, TELLING.perReeksdag * d[0].reeks) : 0, perSpel,
      };
    })
    .sort((a, b) => b.punten - a.punten || b.reeks - a.reeks || a.naam.localeCompare(b.naam));

  const snelste = DAGSPELLEN.flatMap((s) => {
    const r = dagen.filter((x) => x.spel === s.id && x.gewonnen).sort((a, b) => a.ms - b.ms)[0];
    return r ? [{ spel: s.id, naam: s.naam, speler: r.lid_id, ms: r.ms }] : [];
  });

  const titel = periode === "dag" ? "vandaag" : periode === "week" ? `week ${weekNummer(vandaag)}` : periode === "maand" ? maandNaam(vandaag) : "alle tijden";
  const mee = rang.filter((r) => r.punten > 0);
  const regels = [`🗄️ *De Spelkast* · ${titel}`, ""];
  if (!mee.length) regels.push("Nog niemand heeft gespeeld. Wie opent de kast?");
  for (const r of mee) {
    const plek = mee.findIndex((x) => x.punten === r.punten);
    regels.push(`${["🥇", "🥈", "🥉"][plek] ?? `${plek + 1}.`} ${r.naam}: ${r.punten} punten${periode === "dag" ? ` (${r.puzzels} van ${DAGSPELLEN.length} puzzels)` : ""}`);
  }
  const top = Math.max(0, ...rang.map((r) => r.reeks));
  if (top >= 2) regels.push("", `🔥 Langste reeks: ${opsomming(rang.filter((r) => r.reeks === top).map((r) => r.naam))}, ${top} dagen`);
  const vers = bekers(alleDagen, allePartijen, vandaag).filter((b) => (periode === "dag" ? b.dag === plusDagen(vandaag, -1) : b.dag >= van) && (periode === "dag" || b.soort !== "dag") && leden.some((l) => l.id === b.lid));
  if (vers.length && periode !== "alles") {
    const per = new Map<string, string[]>();
    for (const b of vers) per.set(bekerNaam(b), [...(per.get(bekerNaam(b)) ?? []), naam(b.lid)]);
    regels.push("", periode === "dag" ? "🏆 Bekers van gisteren" : "🏆 Bekers", ...[...per].slice(-10).map(([n, w]) => `${n}: ${opsomming(w)}`));
  }
  if (snelste.length) {
    regels.push("", "⚡ Snelste oplossers");
    for (const s of snelste) regels.push(`${s.naam}: ${naam(s.speler)} (${duur(s.ms)})`);
  }
  if (partijen.length) regels.push("", "🎲 Tegen elkaar", ...partijen.slice(-4).reverse().map((p) => partijTekst(p.spel, p.spelers.map((s) => ({ ...s, naam: naam(s.id) })))));
  return { periode, titel, rang, snelste, tekst: regels.join("\n") };
}

const partijTekst = (spel: string, s: { naam: string; score: number; plek: number }[]) =>
  s.every((x) => x.score <= 1) && s.length === 2 ? `${spelNaam(spel)}: ${s[1].plek === 1 ? `remise tussen ${s[0].naam} en ${s[1].naam}` : `${s[0].naam} wint van ${s[1].naam}`}` : `${spelNaam(spel)}: ${s.map((x) => `${x.naam} ${x.score}`).join(", ")}`;

export const opsomming = (n: string[]) => (n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} en ${n[n.length - 1]}`);
