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
/** Zo lang mag je alleen spelen met reeks en scores. Daarna blijven de puzzels open, maar tellen ze niet meer mee. */
export const ALLEEN_DAGEN = 30;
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

/** De kamers van een speler, de thuiskamer eerst en daarna de oudste, met alle lidmaatschappen erbij. */
export async function kamersVan(lid: number): Promise<KamerInfo[]> {
  const rijen = await sql(
    `select k.id, k.naam, k.code, k.gestart,
       (select json_agg(json_build_object('lid', m.lid_id, 'sinds', m.sinds, 'tot', m.tot, 'beheerder', m.beheerder) order by m.id) from kamerleden m join leden l on l.id = m.lid_id and l.actief where m.kamer_id = k.id) as leden
     from kamers k join kamerleden mij on mij.kamer_id = k.id and mij.lid_id = $1 and mij.tot is null
     join leden ik on ik.id = $1 order by (k.id = ik.thuiskamer) desc nulls last, mij.id`,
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
    await c.query("update leden set welkom = true where id = $1", [lid]);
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
  await sql("update leden set thuiskamer = null where id = $1 and thuiskamer = $2", [lid, id]);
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

/** Kunnen deze spelers samen een partij spelen? Ze moeten nu samen in een kamer zitten waar de Samen-spellen open zijn, dus met drie spelers of meer. */
export async function zittenSamen(spelers: number[]): Promise<boolean> {
  const [r] = await sql(
    "select 1 from kamerleden m join kamers k on k.id = m.kamer_id and k.gestart is not null where m.tot is null and m.lid_id = any($1) group by m.kamer_id having count(distinct m.lid_id) = $2 limit 1",
    [spelers, spelers.length],
  );
  return !!r;
}

/** Zit deze speler in geen enkele kamer met iemand anders? */
export const alleen = (kamers: KamerInfo[], lid: number) => !kamers.some((k) => k.leden.some((m) => actief(m) && m.lid !== lid));

/** Hoeveel dagen je nog alleen mag spelen met reeks en scores, of null als je niet alleen bent. Na afloop 0. */
export function dagenAlleen(kamers: KamerInfo[], lid: number, gemaakt: Date | string): number | null {
  if (!alleen(kamers, lid)) return null;
  const om = (Date.now() - new Date(gemaakt).getTime()) / 86400000;
  return Math.max(0, Math.ceil(ALLEEN_DAGEN - om));
}

/** Speelt deze speler nu zonder reeks en scores? Alleen, en langer dan een maand geleden begonnen. */
export async function speeltSolo(lid: number): Promise<boolean> {
  const [r] = await sql(
    `select l.gemaakt < now() - make_interval(days => $2) and not exists (
       select 1 from kamerleden a join kamerleden b on b.kamer_id = a.kamer_id and b.lid_id <> a.lid_id and b.tot is null join leden o on o.id = b.lid_id and o.actief
       where a.lid_id = l.id and a.tot is null) as solo
     from leden l where l.id = $1`,
    [lid, ALLEEN_DAGEN],
  );
  return !!r?.solo;
}

export async function maakThuis(lid: number, id: number) {
  const k = await kamer(id);
  if (!isLid(k, lid)) throw new Spelfout("Je zit niet in deze kamer.", 404);
  await sql("update leden set thuiskamer = $2 where id = $1", [lid, id]);
}

const MAX_UITNODIG_FOUT = 30; // verkeerde codes per dag per adres, voor wie nog niet is ingelogd
/** Wat iemand ziet die met een uitnodigingslink binnenkomt, nog voor het inloggen: de naam van de kamer en een paar spelers. */
export async function uitnodigingInfo(codeRuw: unknown, vanRuw: unknown, ip: string) {
  const code = schoonCode(codeRuw);
  const [{ n }] = await sql("select count(*)::int as n from uitnodigpogingen where ip = $1 and gemaakt > now() - interval '1 day'", [ip]);
  if (n >= MAX_UITNODIG_FOUT) throw new Spelfout("Te vaak een verkeerde code geprobeerd. Probeer het morgen opnieuw.", 429);
  const [r] = code.length === 6 ? await sql("select id from kamers where code = $1", [code]) : [];
  if (!r) {
    await sql("insert into uitnodigpogingen (ip) values ($1)", [ip]);
    throw new Spelfout("Deze uitnodiging werkt niet meer. Vraag om een nieuwe link.", 404);
  }
  const k = await kamer(r.id);
  const nu = k.leden.filter(actief);
  const namen = nu.length ? await sql("select id, naam, kleur, avatar from leden where id = any($1) and actief", [nu.map((m) => m.lid)]) : [];
  const van = namen.find((x) => x.id === Number(vanRuw)) ?? null;
  const rest = namen.filter((x) => x.id !== van?.id);
  return { naam: k.naam, aantal: nu.length, vol: nu.length >= MAX_LEDEN, van: van && { naam: van.naam, kleur: van.kleur, avatar: van.avatar }, spelers: rest.slice(0, 4).map((x) => ({ naam: x.naam, kleur: x.kleur, avatar: x.avatar })) };
}
