import { sql } from "./db";
import { datumSleutel, maandagVan, plusDagen } from "./datum";
import { DAGSPELLEN, DUELS, spelNaam } from "./spellen/register";
import { KamerInfo, lidOp } from "./kamers";

// De stand. Bij een dagspel telt alleen je eigen score in het spel; bij een samenspel tellen de partijen die je won.
// Per spel is er elke week een bronzen, elke maand een zilveren en elk jaar een gouden beker.
// Alles wordt steeds opnieuw uitgerekend uit wat er gespeeld is; er wordt niets van bewaard.

export type DagRij = { lid_id: number; spel: string; dag: string; ms: number; gewonnen: boolean; punten: number; solo?: boolean };
export type PartijRij = { id: number; spel: string; dag: string; spelers: { id: number; score: number; plek: number }[] };
export type Periode = "week" | "maand" | "jaar";
export const PERIODES: Periode[] = ["week", "maand", "jaar"];
const METAAL: Record<Periode, "brons" | "zilver" | "goud"> = { week: "brons", maand: "zilver", jaar: "goud" };
// De eerste gouden bekers gaan over 2027. Weken en maanden tellen vanaf de eerste dag van de app.
export const EERSTE_JAAR = 2027;
// Een samenspeler moet in de periode minstens zoveel partijen hebben uitgespeeld.
export const MIN_PARTIJEN = 2;

export const beginVan = (dag: string, p: Periode) => (p === "week" ? maandagVan(dag) : p === "maand" ? `${dag.slice(0, 7)}-01` : `${dag.slice(0, 4)}-01-01`);
export function eindVan(dag: string, p: Periode) {
  if (p === "week") return plusDagen(maandagVan(dag), 6);
  if (p === "jaar") return `${dag.slice(0, 4)}-12-31`;
  const [j, m] = dag.split("-").map(Number);
  return new Date(Date.UTC(j, m, 0)).toISOString().slice(0, 10);
}
/** Een dag in de periode die `terug` periodes voor de periode van `dag` ligt. */
export function dagTerug(dag: string, p: Periode, terug: number): string {
  if (terug <= 0) return dag;
  if (p === "week") return plusDagen(maandagVan(dag), -7 * terug);
  const [j, m] = dag.split("-").map(Number);
  if (p === "jaar") return `${j - terug}-01-01`;
  const t = j * 12 + (m - 1) - terug;
  return `${Math.floor(t / 12)}-${String((t % 12) + 1).padStart(2, "0")}-01`;
}
const KORT = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const LANG = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
const kortDag = (d: string) => `${Number(d.slice(8))} ${KORT[Number(d.slice(5, 7)) - 1]}`;
export const periodeNaam = (van: string, p: Periode) =>
  p === "week" ? `${kortDag(van)} t/m ${kortDag(eindVan(van, "week"))}` : p === "maand" ? `${LANG[Number(van.slice(5, 7)) - 1]} ${van.slice(0, 4)}` : van.slice(0, 4);

/** Het langste aantal dagen op rij in een rijtje datums. */
function langste(dagen: string[]): number {
  let beste = 0, loop = 0, vorige = "";
  for (const d of [...new Set(dagen)].sort()) {
    loop = vorige && plusDagen(vorige, 1) === d ? loop + 1 : 1;
    beste = Math.max(beste, loop);
    vorige = d;
  }
  return beste;
}

// Lopende reeks: opeenvolgende dagen tot en met vandaag, of gisteren als vandaag nog open is.
export function reeks(dagen: Set<string>, vandaag: string): { nu: number; beste: number } {
  let d = dagen.has(vandaag) ? vandaag : plusDagen(vandaag, -1);
  let nu = 0;
  while (dagen.has(d)) {
    nu++;
    d = plusDagen(d, -1);
  }
  return { nu, beste: langste([...dagen]) };
}
export function reeksen(dagen: DagRij[], lid: number, vandaag: string) {
  // Wat je speelde toen je al een maand alleen zat, telt niet mee.
  const mijn = dagen.filter((r) => r.lid_id === lid && !r.solo);
  return {
    samen: reeks(new Set(mijn.map((r) => r.dag)), vandaag),
    perSpel: Object.fromEntries(DAGSPELLEN.map((s) => [s.id, reeks(new Set(mijn.filter((r) => r.spel === s.id && r.gewonnen).map((r) => r.dag)), vandaag)])),
  };
}

/** Opgeloste puzzels van deze spelers. */
export async function leesDagen(ids: number[]): Promise<DagRij[]> {
  return sql("select d.lid_id, d.spel, d.dag, d.ms, d.gewonnen, d.punten, d.solo from dagspellen d join leden l on l.id = d.lid_id and l.actief where d.klaar and d.lid_id = any($1)", [ids]);
}
/** Afgelopen partijen waar alleen deze spelers in zaten, de oudste eerst. De dag is de dag waarop de partij afliep. */
export async function leesPartijen(ids: number[]): Promise<PartijRij[]> {
  return sql(
    `select p.id, p.spel, to_char(p.bijgewerkt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD') as dag,
       json_agg(json_build_object('id', s.lid_id, 'score', s.score, 'plek', s.plek) order by s.plek, s.volgorde) as spelers
     from partijen p join partij_spelers s on s.partij_id = p.id where p.status = 'klaar' group by p.id
     having bool_and(s.lid_id = any($1)) order by p.bijgewerkt, p.id`,
    [ids],
  );
}

/** Wat in een kamer meetelt: alleen vanaf de start van de kamer, en alleen wat leden speelden terwijl ze lid waren. */
export function inKamer(k: KamerInfo, rijen: DagRij[], partijen: PartijRij[]) {
  if (!k.gestart) return { rijen: [] as DagRij[], partijen: [] as PartijRij[] };
  const g = k.gestart;
  return {
    rijen: rijen.filter((r) => r.dag >= g && lidOp(k, r.lid_id, r.dag)),
    partijen: partijen.filter((p) => p.dag >= g && p.spelers.every((s) => lidOp(k, s.id, p.dag))),
  };
}
const iedereenOoit = (kamers: KamerInfo[]) => [...new Set(kamers.flatMap((k) => k.leden.map((m) => m.lid)))];
export const ledenNu = (k: KamerInfo) => k.leden.filter((m) => m.tot === null).map((m) => ({ id: m.lid }));

// ---------- Stand per spel en periode

export type DagPlek = { id: number; punten: number; reeks: number; keer: number };
export type SamenPlek = { id: number; punten: number; gewonnen: number; gelijk: number; verloren: number; keer: number };

/** Dagspel: de som van je scores, met je langste reeks opgelost als beslisser. */
export function dagStand(rijen: DagRij[], spel: string, van: string, tot: string): DagPlek[] {
  const per = new Map<number, DagRij[]>();
  for (const r of rijen) if (r.spel === spel && r.dag >= van && r.dag <= tot) per.set(r.lid_id, [...(per.get(r.lid_id) ?? []), r]);
  return [...per].map(([id, l]) => ({ id, punten: l.reduce((t, r) => t + r.punten, 0), reeks: langste(l.filter((r) => r.gewonnen).map((r) => r.dag)), keer: l.length }))
    .sort((a, b) => b.punten - a.punten || b.reeks - a.reeks);
}

// Een partij is gewonnen bij een eerste plek alleen, gelijk bij een gedeelde eerste plek.
const uitkomst = (p: PartijRij, id: number) => {
  const s = p.spelers.find((x) => x.id === id)!;
  return s.plek !== 1 ? "verloren" : p.spelers.filter((x) => x.plek === 1).length > 1 ? "gelijk" : "gewonnen";
};
function telPartijen(partijen: PartijRij[], wie?: Set<number>) {
  const per = new Map<number, SamenPlek>();
  for (const p of partijen) {
    if (wie && !p.spelers.every((s) => wie.has(s.id))) continue;
    for (const s of p.spelers) {
      const x = per.get(s.id) ?? { id: s.id, punten: 0, gewonnen: 0, gelijk: 0, verloren: 0, keer: 0 };
      per.set(s.id, x);
      x[uitkomst(p, s.id)]++;
      x.keer++;
      x.punten = x.gewonnen + x.gelijk / 2;
    }
  }
  return per;
}
/** Samenspel: het aantal gewonnen partijen, remise telt half. */
export function samenStand(partijen: PartijRij[], spel: string, van: string, tot: string): SamenPlek[] {
  return [...telPartijen(partijen.filter((p) => p.spel === spel && p.dag >= van && p.dag <= tot)).values()]
    .sort((a, b) => Number(b.keer >= MIN_PARTIJEN) - Number(a.keer >= MIN_PARTIJEN) || b.punten - a.punten || a.verloren - b.verloren);
}

const isDag = (spel: string) => DAGSPELLEN.some((s) => s.id === spel);

/** Wie wint deze periode? Leeg als er geen beker te verdelen is. Bij een volledig gelijke stand delen ze. */
function winnaars(rijen: DagRij[], partijen: PartijRij[], spel: string, van: string, tot: string): { ids: number[]; waarde: number } {
  if (isDag(spel)) {
    const r = dagStand(rijen, spel, van, tot);
    if (r.length < 2) return { ids: [], waarde: 0 };
    return { ids: r.filter((x) => x.punten === r[0].punten && x.reeks === r[0].reeks).map((x) => x.id), waarde: r[0].punten };
  }
  const hier = partijen.filter((p) => p.spel === spel && p.dag >= van && p.dag <= tot);
  const r = samenStand(partijen, spel, van, tot);
  const mee = r.filter((x) => x.keer >= MIN_PARTIJEN);
  if (r.length < 2 || !mee.length) return { ids: [], waarde: 0 };
  let top = mee.filter((x) => x.punten === mee[0].punten).map((x) => x.id);
  // Gelijk? Dan beslissen de partijen tegen elkaar.
  if (top.length > 1) {
    const onderling = telPartijen(hier, new Set(top));
    const max = Math.max(...top.map((id) => onderling.get(id)?.punten ?? 0));
    top = top.filter((id) => (onderling.get(id)?.punten ?? 0) === max);
  }
  return { ids: top, waarde: mee[0].punten };
}

// ---------- Bekers

export type Beker = {
  id: string; kamer?: number; lid: number; spel: string; periode: Periode; metaal: "brons" | "zilver" | "goud";
  van: string; tot: string; naam: string; waarde: number; eenheid: "punten" | "overwinningen"; met: number[];
};

/** Alle bekers van perioden die voorbij zijn. */
export function bekers(rijen: DagRij[], partijen: PartijRij[], vandaag: string): Beker[] {
  const uit: Beker[] = [];
  for (const s of [...DAGSPELLEN, ...DUELS]) {
    const dagen = isDag(s.id) ? rijen.filter((r) => r.spel === s.id).map((r) => r.dag) : partijen.filter((p) => p.spel === s.id).map((p) => p.dag);
    for (const p of PERIODES) {
      for (const van of new Set(dagen.map((d) => beginVan(d, p)))) {
        const tot = eindVan(van, p);
        if (tot >= vandaag || (p === "jaar" && Number(van.slice(0, 4)) < EERSTE_JAAR)) continue;
        const w = winnaars(rijen, partijen, s.id, van, tot);
        for (const lid of w.ids)
          uit.push({ id: `${p}:${s.id}:${van}`, lid, spel: s.id, periode: p, metaal: METAAL[p], van, tot, naam: periodeNaam(van, p), waarde: w.waarde, eenheid: isDag(s.id) ? "punten" : "overwinningen", met: w.ids.filter((x) => x !== lid) });
      }
    }
  }
  return uit.sort((a, b) => a.tot.localeCompare(b.tot) || PERIODES.indexOf(a.periode) - PERIODES.indexOf(b.periode));
}

/** De bekers van een kamer. Hun naam begint met het nummer van de kamer, want dezelfde week kan in twee kamers een beker opleveren. */
export function kamerBekers(k: KamerInfo, rijen: DagRij[], partijen: PartijRij[], vandaag: string): Beker[] {
  const hier = inKamer(k, rijen, partijen);
  return bekers(hier.rijen, hier.partijen, vandaag).map((b) => ({ ...b, id: `${k.id}:${b.id}`, kamer: k.id }));
}
/** Alle bekers in deze kamers, in een keer gelezen. */
export async function bekersVan(kamers: KamerInfo[], vandaag = datumSleutel()) {
  const ids = iedereenOoit(kamers);
  const [rijen, partijen] = await Promise.all([leesDagen(ids), leesPartijen(ids)]);
  return kamers.flatMap((k) => kamerBekers(k, rijen, partijen, vandaag));
}

const SPELORDE = [...DAGSPELLEN, ...DUELS].map((s) => s.id);
/** De prijzenkast in een kamer: per spel, goud eerst, de nieuwste vooraan. */
export async function prijzenkast(lid: number, k: KamerInfo | null) {
  const mijn = k ? (await bekersVan([k])).filter((b) => b.lid === lid) : [];
  mijn.sort((a, b) => SPELORDE.indexOf(a.spel) - SPELORDE.indexOf(b.spel) || PERIODES.indexOf(b.periode) - PERIODES.indexOf(a.periode) || b.tot.localeCompare(a.tot));
  return { lid, kamer: k?.id ?? null, bekers: mijn };
}

/** Medaillespiegel van een jaar: goud telt eerst, dan zilver, dan brons. Een beker hoort bij het jaar waarin zijn periode eindigt.
 *  Zonder jaar het lopende jaar; `jaren` zegt welke jaren er te bekijken zijn. */
export async function medailles(k: KamerInfo | null, gevraagd?: number) {
  const nu = datumSleutel().slice(0, 4);
  const leden = k ? ledenNu(k) : [];
  const alle = k ? await bekersVan([k]) : [];
  const jaren = [...new Set([...alle.map((x) => Number(x.tot.slice(0, 4))), Number(nu)])].sort((a, c) => a - c);
  const jaar = String(gevraagd && jaren.includes(gevraagd) ? gevraagd : nu);
  const b = alle.filter((x) => x.tot.startsWith(jaar));
  const rang = leden
    .map((l) => ({ id: l.id, goud: 0, zilver: 0, brons: 0, ...Object.fromEntries((["goud", "zilver", "brons"] as const).map((m) => [m, b.filter((x) => x.lid === l.id && x.metaal === m).length])) }))
    .filter((r) => r.goud + r.zilver + r.brons > 0)
    .sort((a, c) => c.goud - a.goud || c.zilver - a.zilver || c.brons - a.brons);
  return { jaar: Number(jaar), jaren, kamer: k?.id ?? null, rang };
}

/** De stand van een spel in deze week, maand of dit jaar, of `terug` periodes eerder. */
export async function klassement(spel: string, p: Periode, k: KamerInfo | null, terug = 0) {
  const nu = datumSleutel(), gestart = k?.gestart ?? null;
  // Niet verder terug dan de periode waarin de kamer begon.
  let t = Math.max(0, Math.min(Math.floor(terug) || 0, 600));
  while (t > 0 && gestart && eindVan(dagTerug(nu, p, t), p) < gestart) t--;
  const dag0 = dagTerug(nu, p, t), van = beginVan(dag0, p), tot = eindVan(dag0, p);
  const dag = isDag(spel), ids = new Set(k ? ledenNu(k).map((l) => l.id) : []);
  let rang: (DagPlek | SamenPlek)[] = [];
  if (k) {
    const alle = iedereenOoit([k]);
    const hier = inKamer(k, dag ? await leesDagen(alle) : [], dag ? [] : await leesPartijen(alle));
    rang = (dag ? dagStand(hier.rijen, spel, van, tot) : samenStand(hier.partijen, spel, van, tot)).filter((r) => ids.has(r.id));
  }
  return { spel, periode: p, kamer: k?.id ?? null, naam: periodeNaam(van, p), terug: t, eerder: !!gestart && van > gestart, soort: dag ? "dag" : "samen", vanaf: dag ? 1 : MIN_PARTIJEN, rang };
}

export const opsomming = (n: string[]) => (n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} en ${n[n.length - 1]}`);

// ---------- Voor oudere apps, die de vorige stand nog opvragen. Alleen de velden die ze lezen.

const OUD: Record<string, Periode | "dag" | "alles"> = { dag: "dag", week: "week", maand: "maand", alles: "alles" };
export async function oudeStand(periode: string, leden: { id: number; naam: string }[]) {
  const vandaag = datumSleutel(), p = OUD[periode] ?? "week";
  const van = p === "dag" ? vandaag : p === "alles" ? "0000" : beginVan(vandaag, p);
  const alle = await leesDagen(leden.map((l) => l.id)), rijen = alle.filter((r) => r.dag >= van);
  const rang = leden.map((l) => {
    const mijn = rijen.filter((r) => r.lid_id === l.id), r = reeksen(alle, l.id, vandaag);
    const perSpel = Object.fromEntries(DAGSPELLEN.map((s) => [s.id, mijn.filter((x) => x.spel === s.id).reduce((t, x) => t + x.punten, 0)]));
    const punten = mijn.reduce((t, x) => t + x.punten, 0);
    return { id: l.id, naam: l.naam, punten, dagpunten: punten, duelpunten: 0, puzzels: mijn.length, dagen: new Set(mijn.map((x) => x.dag)).size, gewonnen: 0, partijen: 0, reeks: r.samen.nu, besteReeks: r.samen.beste, reekspunten: 0, perSpel };
  }).sort((a, b) => b.punten - a.punten);
  return { periode: p, titel: "", rang, snelste: [], tekst: "Werk de app bij om de nieuwe stand te zien." };
}
export const oudeKast = async (lid: number, k: KamerInfo | null) => ({
  lid,
  trappen: [],
  uniek: (await prijzenkast(lid, k)).bekers.map((b) => ({ naam: `${b.metaal === "goud" ? "Gouden" : b.metaal === "zilver" ? "Zilveren" : "Bronzen"} beker ${spelNaam(b.spel)}`, maand: b.naam, spel: b.spel })),
});
