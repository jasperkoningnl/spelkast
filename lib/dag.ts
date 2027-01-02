import { speeltSolo } from "./kamers";
import { sql, transactie } from "./db";
import { datumSleutel, maandDag, plusDagen } from "./datum";
import { Spelfout } from "./fout";
import { maakRng, schud } from "./rng";
import { DAGSPELLEN, dagspel } from "./spellen/register";
import type { Dagspel } from "./spellen/soorten";

// De puzzel van een dag wordt bij de eerste opvraging gekozen en daarna bewaard.
// Een verschenen puzzel verandert dus nooit meer, ook niet als de voorraad wijzigt.
export async function puzzelVan(spel: Dagspel, dag: string): Promise<unknown> {
  const [r] = await sql("select data from puzzels where spel = $1 and dag = $2", [spel.id, dag]);
  if (r) return r.data;
  const gebruikt = (await sql("select bron from puzzels where spel = $1 order by dag", [spel.id])).map((x) => x.bron as string);
  const bron = kiesBron(spel, dag, gebruikt, await afgekeurd(spel.id));
  const data = spel.maak(bron, dag);
  await sql("insert into puzzels (spel, dag, bron, data) values ($1, $2, $3, $4) on conflict do nothing", [spel.id, dag, bron, JSON.stringify(data)]);
  return (await sql("select data from puzzels where spel = $1 and dag = $2", [spel.id, dag]))[0].data;
}

// Zet de puzzels van morgen vast klaar, want sommige kosten rekentijd.
export async function maakKlaar() {
  for (const s of DAGSPELLEN) if (s.eindeloos) await puzzelVan(s, plusDagen(datumSleutel(), 1));
}

// Een puzzel die drie spelers meldden, of de beheerder, komt niet meer terug.
export const MELD_GRENS = 3;
async function afgekeurd(spel: string): Promise<string[]> {
  const r = await sql("select m.bron from puzzelmeldingen m join leden l on l.id = m.lid_id where m.spel = $1 group by m.bron having count(*) >= $2 or bool_or(l.beheerder)", [spel, MELD_GRENS]);
  return r.map((x) => x.bron as string);
}

export async function meld(lid: number, spelId: string, dag: string) {
  const spel = haalSpel(spelId);
  const [p] = await sql("select bron from puzzels where spel = $1 and dag = $2", [spel.id, dag]);
  if (!p) throw new Spelfout("Deze puzzel bestaat niet.", 404);
  await sql("insert into puzzelmeldingen (spel, bron, lid_id) values ($1, $2, $3) on conflict do nothing", [spel.id, p.bron, lid]);
  return { ok: true };
}

export function kiesBron(spel: Dagspel, dag: string, gebruikt: string[], weg: string[] = []): string {
  if (spel.eindeloos) return dag;
  const goed = spel.voorraad().filter((p) => !weg.includes(p.id));
  const alle = goed.length ? goed : spel.voorraad();
  const vast = alle.find((p) => p.datums?.includes(maandDag(dag)) && !gebruikt.slice(-20).includes(p.id));
  if (vast) return vast.id;
  const vrij = schud(alle.filter((p) => !p.datums), maakRng(`${spel.id}-${dag}`));
  const nieuw = vrij.find((p) => !gebruikt.includes(p.id));
  if (nieuw) return nieuw.id;
  // Voorraad op: neem de puzzel die het langst geleden is geweest.
  return vrij.sort((a, b) => gebruikt.lastIndexOf(a.id) - gebruikt.lastIndexOf(b.id))[0].id;
}

export async function voorraad() {
  const rijen = await sql("select spel, count(distinct bron)::int as n from puzzels group by spel");
  return DAGSPELLEN.filter((s) => !s.eindeloos).map((s) => {
    const totaal = s.voorraad().length;
    return { spel: s.id, naam: s.naam, totaal, over: Math.max(0, totaal - (rijen.find((r) => r.spel === s.id)?.n ?? 0)) };
  });
}

type Rij = { begonnen: Date; pauze_ms: number | string; gepauzeerd: Date | null; klaar: boolean; ms: number | null; gewonnen: boolean | null; punten: number | null; zetten: unknown[]; samenvatting: string | null };

function haalSpel(id: string): Dagspel {
  const s = dagspel(id);
  if (!s) throw new Spelfout("Dit spel bestaat niet.", 404);
  return s;
}

// Alleen de tijd dat je echt speelt telt: pauzes gaan eraf, ook een pauze die nog loopt.
const actief = (r: Rij, nu = Date.now()) =>
  Math.max(0, nu - new Date(r.begonnen).getTime() - Number(r.pauze_ms ?? 0) - (r.gepauzeerd ? nu - new Date(r.gepauzeerd).getTime() : 0));

const naarBuiten = (r: Rij, puzzel: unknown, dag: string, emoji: string) => ({
  dag,
  puzzel,
  zetten: r.zetten,
  klaar: r.klaar,
  gewonnen: r.gewonnen ?? false,
  punten: r.punten ?? 0,
  samenvatting: r.samenvatting ?? "",
  emoji,
  ms: r.klaar ? r.ms! : actief(r),
  gepauzeerd: !r.klaar && !!r.gepauzeerd,
});

export async function begin(lid: number, spelId: string) {
  const spel = haalSpel(spelId);
  const dag = datumSleutel();
  const puzzel = await puzzelVan(spel, dag);
  await sql("insert into dagspellen (lid_id, spel, dag) values ($1, $2, $3) on conflict do nothing", [lid, spel.id, dag]);
  // Wie de puzzel weer opent, speelt verder: een automatische pauze houdt dan op.
  const [r] = await sql<Rij>(
    `update dagspellen set pauze_ms = pauze_ms + case when gepauzeerd is null or klaar then 0 else greatest(0, (extract(epoch from (now() - gepauzeerd)) * 1000)::bigint) end, gepauzeerd = null
     where lid_id = $1 and spel = $2 and dag = $3 returning *`, [lid, spel.id, dag]);
  return naarBuiten(r, puzzel, dag, spel.oordeel(puzzel, r.zetten).emoji);
}

/** Zet de klok van een lopende puzzel stil, of laat hem weer lopen. */
export async function pauzeer(lid: number, spelId: string, dag: string, stil: boolean) {
  const spel = haalSpel(spelId);
  if (dag !== datumSleutel() && dag !== plusDagen(datumSleutel(), -1)) throw new Spelfout("Deze puzzel is van een andere dag.");
  const puzzel = await puzzelVan(spel, dag);
  const [r] = stil
    ? await sql<Rij>("update dagspellen set gepauzeerd = coalesce(gepauzeerd, now()) where lid_id = $1 and spel = $2 and dag = $3 and not klaar returning *", [lid, spel.id, dag])
    : await sql<Rij>(
      `update dagspellen set pauze_ms = pauze_ms + greatest(0, (extract(epoch from (now() - gepauzeerd)) * 1000)::bigint), gepauzeerd = null
       where lid_id = $1 and spel = $2 and dag = $3 and gepauzeerd is not null returning *`, [lid, spel.id, dag]);
  const rij = r ?? (await sql<Rij>("select * from dagspellen where lid_id = $1 and spel = $2 and dag = $3", [lid, spel.id, dag]))[0];
  if (!rij) throw new Spelfout("Je bent nog niet aan deze puzzel begonnen.");
  return naarBuiten(rij, puzzel, dag, spel.oordeel(puzzel, rij.zetten).emoji);
}

export async function speel(lid: number, spelId: string, dag: string, zetten: unknown) {
  const spel = haalSpel(spelId);
  if (!Array.isArray(zetten) || zetten.length > 400) throw new Spelfout("Ongeldige zetten.");
  // Een puzzel die voor middernacht is begonnen, mag daarna nog af.
  if (dag !== datumSleutel() && dag !== plusDagen(datumSleutel(), -1)) throw new Spelfout("Deze puzzel is van een andere dag.");
  const puzzel = await puzzelVan(spel, dag);
  return transactie(async (c) => {
    const { rows } = await c.query("select * from dagspellen where lid_id = $1 and spel = $2 and dag = $3 for update", [lid, spel.id, dag]);
    const r = rows[0] as Rij | undefined;
    if (!r) throw new Spelfout("Je bent nog niet aan deze puzzel begonnen.");
    // Nooit terug in de tijd: oude zetten blijven staan.
    const vooruit = zetten.length >= r.zetten.length && r.zetten.every((z, i) => JSON.stringify(z) === JSON.stringify(volgorde(zetten[i], z)));
    if (r.klaar || !vooruit) return naarBuiten(r, puzzel, dag, spel.oordeel(puzzel, r.zetten).emoji);
    const o = spel.oordeel(puzzel, zetten);
    const ms = actief(r);
    const nieuw: Rij = { ...r, zetten, klaar: o.klaar, ...(o.klaar ? { ms, gewonnen: o.gewonnen, punten: o.punten, samenvatting: o.samenvatting } : {}) };
    if (o.klaar && (await speeltSolo(lid))) await c.query("update dagspellen set solo = true where lid_id = $1 and spel = $2 and dag = $3", [lid, spel.id, dag]);
    await c.query("update dagspellen set zetten = $4, klaar = $5, ms = $6, gewonnen = $7, punten = $8, samenvatting = $9 where lid_id = $1 and spel = $2 and dag = $3", [
      lid, spel.id, dag, JSON.stringify(zetten), nieuw.klaar, nieuw.ms, nieuw.gewonnen, nieuw.punten, nieuw.samenvatting,
    ]);
    return naarBuiten(nieuw, puzzel, dag, o.emoji);
  });
}

// Postgres bewaart sleutels van een object in eigen volgorde; vergelijk daarom gelijkgericht.
function volgorde(a: unknown, voorbeeld: unknown): unknown {
  if (a && voorbeeld && typeof a === "object" && typeof voorbeeld === "object" && !Array.isArray(a)) {
    const uit: Record<string, unknown> = {};
    for (const k of Object.keys(voorbeeld)) uit[k] = (a as Record<string, unknown>)[k];
    return uit;
  }
  return a;
}
