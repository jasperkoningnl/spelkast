import { randomInt } from "node:crypto";
import { datumSleutel } from "./datum";
import { sql, transactie } from "./db";
import { Spelfout } from "./fout";
import { naamProbleem } from "./namen";

// Een kamer is een groep spelers met een eigen stand en eigen bekers. Wie een kamer start, is er beheerder van.
// Lidmaatschap heeft een begin- en een einddatum, zodat een speler die later komt of weggaat de oude stand niet verandert.

export const MAX_LEDEN = 50;
export const MIN_LEDEN = 3;
export const MAX_ZELF = 3;
const MAX_POGINGEN = 10; // verkeerde codes per uur

export type Lidmaatschap = { lid: number; sinds: string; tot: string | null; beheerder: boolean };
export type KamerInfo = { id: number; naam: string; code: string; gestart: string | null; leden: Lidmaatschap[] };

const TEKENS = "ABCDEFGHJKLMNPRSTUVWXYZ23456789"; // zonder I, O en Q, die lijken op 1 en 0
const nieuweCode = () => Array.from({ length: 6 }, () => TEKENS[randomInt(0, TEKENS.length)]).join("");
export const schoonCode = (c: unknown) => String(c ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(-6);

export function schoonKamernaam(n: unknown): string {
  const naam = String(n ?? "").replace(/[*_~`\n]/g, " ").replace(/\s+/g, " ").trim().slice(0, 30);
  if (naam.length < 2) throw new Spelfout("Geef je kamer een naam.");
  const probleem = naamProbleem(naam.replace(/\bspelkamer\b/gi, "kamer"));
  if (probleem) throw new Spelfout(probleem.replace(/naam/i, "kamernaam"));
  return naam;
}

const actief = (m: Lidmaatschap) => m.tot === null;
export const isLid = (k: KamerInfo, lid: number) => k.leden.some((m) => m.lid === lid && actief(m));
export const isBeheerder = (k: KamerInfo, lid: number) => k.leden.some((m) => m.lid === lid && actief(m) && m.beheerder);
/** Was deze speler op die dag lid? Een vertrek telt vanaf de dag zelf. */
export const lidOp = (k: KamerInfo, lid: number, dag: string) => k.leden.some((m) => m.lid === lid && m.sinds <= dag && (m.tot === null || dag < m.tot));

/** De kamers van een speler, de oudste eerst, met alle lidmaatschappen erbij. */
export async function kamersVan(lid: number): Promise<KamerInfo[]> {
  const rijen = await sql(
    `select k.id, k.naam, k.code, k.gestart,
       (select json_agg(json_build_object('lid', m.lid_id, 'sinds', m.sinds, 'tot', m.tot, 'beheerder', m.beheerder) order by m.id) from kamerleden m join leden l on l.id = m.lid_id and l.actief where m.kamer_id = k.id) as leden
     from kamers k join kamerleden mij on mij.kamer_id = k.id and mij.lid_id = $1 and mij.tot is null order by mij.id`,
    [lid],
  );
  return rijen.map((r) => ({ ...r, leden: r.leden ?? [] }));
}

/** De kamer die een scherm vraagt, of anders de eerste. Niet-leden krijgen een fout. */
export function kies(kamers: KamerInfo[], gevraagd: unknown): KamerInfo | null {
  if (gevraagd === null || gevraagd === undefined || gevraagd === "") return kamers[0] ?? null;
  const k = kamers.find((x) => x.id === Number(gevraagd));
  if (!k) throw new Spelfout("Je zit niet in deze kamer.", 404);
  return k;
}

/** Iedereen die nu met deze speler in een kamer zit, de speler zelf meegeteld. */
export const genoten = (kamers: KamerInfo[], lid: number) => new Set([lid, ...kamers.flatMap((k) => k.leden.filter(actief).map((m) => m.lid))]);

/** Wat de app over de kamers te zien krijgt. De uitnodigingscode alleen voor beheerders. */
export const kamersVoorApp = (kamers: KamerInfo[], lid: number) =>
  kamers.map((k) => {
    const nu = k.leden.filter(actief);
    return {
      id: k.id,
      naam: k.naam,
      gestart: k.gestart !== null,
      ikBeheer: isBeheerder(k, lid),
      code: isBeheerder(k, lid) ? k.code : null,
      leden: nu.map((m) => ({ id: m.lid, beheerder: m.beheerder })),
      max: MAX_LEDEN,
      min: MIN_LEDEN,
    };
  });

async function kamer(id: number): Promise<KamerInfo> {
  const [k] = await sql(
    `select k.id, k.naam, k.code, k.gestart,
       coalesce((select json_agg(json_build_object('lid', m.lid_id, 'sinds', m.sinds, 'tot', m.tot, 'beheerder', m.beheerder) order by m.id) from kamerleden m join leden l on l.id = m.lid_id and l.actief where m.kamer_id = k.id), '[]') as leden
     from kamers k where k.id = $1`,
    [id],
  );
  if (!k) throw new Spelfout("Deze kamer bestaat niet.", 404);
  return k;
}
async function alsBeheerder(lid: number, id: number) {
  const k = await kamer(id);
  if (!isBeheerder(k, lid)) throw new Spelfout("Dit kan alleen een beheerder van de kamer.", 403);
  return k;
}

export async function startKamer(lid: number, naamRuw: unknown) {
  const naam = schoonKamernaam(naamRuw);
  const vandaag = datumSleutel();
  const [{ n, vandaagAl }] = await sql(
    `select count(*)::int as n, count(*) filter (where to_char(gemaakt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD') = $2)::int as "vandaagAl" from kamers where door = $1`,
    [lid, vandaag],
  );
  if (n >= MAX_ZELF) throw new Spelfout(`Je kunt hooguit ${MAX_ZELF} spelkamers openen.`);
  if (vandaagAl) throw new Spelfout("Je hebt vandaag al een spelkamer geopend. Morgen kan het weer.");
  return transactie(async (c) => {
    for (let poging = 0; ; poging++) {
      const { rows } = await c.query("insert into kamers (naam, code, door) values ($1, $2, $3) on conflict (code) do nothing returning id", [naam, nieuweCode(), lid]);
      if (rows[0]) {
        await c.query("insert into kamerleden (kamer_id, lid_id, sinds, beheerder) values ($1, $2, $3, true)", [rows[0].id, lid, vandaag]);
        return rows[0].id as number;
      }
      if (poging > 5) throw new Error("Geen vrije kamercode");
    }
  });
}

/** Even kijken bij welke kamer een code hoort, voor je meedoet. */
export async function bekijkCode(lid: number, codeRuw: unknown) {
  const k = await zoekCode(lid, codeRuw);
  const nu = k.leden.filter(actief);
  return { id: k.id, naam: k.naam, aantal: nu.length, vol: nu.length >= MAX_LEDEN, alLid: isLid(k, lid) };
}

async function zoekCode(lid: number, codeRuw: unknown): Promise<KamerInfo> {
  const code = schoonCode(codeRuw);
  const [{ n }] = await sql("select count(*)::int as n from kamerpogingen where lid_id = $1 and gemaakt > now() - interval '1 hour'", [lid]);
  if (n >= MAX_POGINGEN) throw new Spelfout("Je hebt te vaak een verkeerde code geprobeerd. Probeer het over een uur opnieuw.", 429);
  const [r] = code.length === 6 ? await sql("select id from kamers where code = $1", [code]) : [];
  if (!r) {
    await sql("insert into kamerpogingen (lid_id) values ($1)", [lid]);
    throw new Spelfout("Deze code klopt niet. Vraag de beheerder van de kamer om een nieuwe link.", 404);
  }
  return kamer(r.id);
}

export async function doeMee(lid: number, codeRuw: unknown) {
  const k = await zoekCode(lid, codeRuw);
  if (isLid(k, lid)) return k.id;
  const vandaag = datumSleutel();
  return transactie(async (c) => {
    await c.query("select id from kamers where id = $1 for update", [k.id]);
    const { rows } = await c.query("select count(*)::int as n from kamerleden m join leden l on l.id = m.lid_id and l.actief where m.kamer_id = $1 and m.tot is null", [k.id]);
    if (rows[0].n >= MAX_LEDEN) throw new Spelfout(`Deze kamer is vol. Er passen ${MAX_LEDEN} spelers in.`);
    await c.query("insert into kamerleden (kamer_id, lid_id, sinds) values ($1, $2, $3) on conflict do nothing", [k.id, lid, vandaag]);
    // Vanaf de derde speler begint de stand.
    if (rows[0].n + 1 >= MIN_LEDEN) await c.query("update kamers set gestart = $2 where id = $1 and gestart is null", [k.id, vandaag]);
    return k.id;
  });
}

export async function hernoem(lid: number, id: number, naamRuw: unknown) {
  await alsBeheerder(lid, id);
  await sql("update kamers set naam = $2 where id = $1", [id, schoonKamernaam(naamRuw)]);
}

export async function vernieuwCode(lid: number, id: number) {
  await alsBeheerder(lid, id);
  for (let poging = 0; poging < 6; poging++) {
    const r = await sql("update kamers set code = $2 where id = $1 and not exists (select 1 from kamers where code = $2) returning id", [id, nieuweCode()]);
    if (r.length) return;
  }
  throw new Error("Geen vrije kamercode");
}

export async function maakBeheerder(lid: number, id: number, wie: number) {
  const k = await alsBeheerder(lid, id);
  if (!isLid(k, wie)) throw new Spelfout("Deze speler zit niet in de kamer.");
  await sql("update kamerleden set beheerder = true where kamer_id = $1 and lid_id = $2 and tot is null", [id, wie]);
}

export async function verwijder(lid: number, id: number, wie: number) {
  const k = await alsBeheerder(lid, id);
  if (wie === lid) throw new Spelfout("Wil je zelf weg? Kies dan Verlaat kamer.");
  if (!isLid(k, wie)) throw new Spelfout("Deze speler zit niet in de kamer.");
  await sql("update kamerleden set tot = $3 where kamer_id = $1 and lid_id = $2 and tot is null", [id, wie, datumSleutel()]);
}

export async function verlaat(lid: number, id: number) {
  const k = await kamer(id);
  if (!isLid(k, lid)) throw new Spelfout("Je zit niet in deze kamer.", 404);
  const anderen = k.leden.filter((m) => actief(m) && m.lid !== lid);
  if (isBeheerder(k, lid) && anderen.length && !anderen.some((m) => m.beheerder))
    throw new Spelfout("Maak eerst iemand anders beheerder. Daarna kun je de kamer verlaten.");
  await sql("update kamerleden set tot = $3 where kamer_id = $1 and lid_id = $2 and tot is null", [id, lid, datumSleutel()]);
}

/** Bij het verwijderen van een account: uit alle kamers, en een kamer zonder beheerder krijgt het langst zittende lid als beheerder. */
export async function uitAlleKamers(lid: number) {
  const kamers = await kamersVan(lid);
  await sql("update kamerleden set tot = $2 where lid_id = $1 and tot is null", [lid, datumSleutel()]);
  for (const k of kamers) {
    const rest = k.leden.filter((m) => actief(m) && m.lid !== lid);
    if (rest.length && !rest.some((m) => m.beheerder))
      await sql("update kamerleden set beheerder = true where id = (select id from kamerleden where kamer_id = $1 and tot is null order by id limit 1)", [k.id]);
  }
}

/** Kunnen deze spelers samen een partij spelen? Ze moeten nu samen in een kamer zitten. */
export async function zittenSamen(spelers: number[]): Promise<boolean> {
  const [r] = await sql(
    "select 1 from kamerleden m where m.tot is null and m.lid_id = any($1) group by m.kamer_id having count(distinct m.lid_id) = $2 limit 1",
    [spelers, spelers.length],
  );
  return !!r;
}
