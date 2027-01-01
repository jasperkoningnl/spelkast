import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { datumSleutel } from "./datum";
import { sql, transactie } from "./db";
import { Spelfout } from "./fout";
import { MIN_LEDEN, schoonKamernaam } from "./kamers";
import type { PoolClient } from "pg";

// Het beheerpaneel op /beheer: kamers en spelers overzien en aanpassen. Los van de gewone inlog, met een eigen
// wachtwoord uit SPELKAST_BEHEERWACHTWOORD. Zonder dat wachtwoord is het paneel dicht.

const GELDIG_MS = 12 * 3600 * 1000;
const MAX_POGINGEN = 8; // verkeerde wachtwoorden per uur per internetadres

const sleutel = () => {
  const w = process.env.SPELKAST_BEHEERWACHTWOORD;
  if (!w || w.length < 8) throw new Spelfout("Het beheer is nog niet ingesteld.", 403);
  return createHash("sha256").update(`paneel:${w}`).digest();
};
const gelijk = (a: string, b: string) => { const [x, y] = [Buffer.from(a), Buffer.from(b)]; return x.length === y.length && timingSafeEqual(x, y); };
const onderteken = (tot: number) => createHmac("sha256", sleutel()).update(String(tot)).digest("base64url");

export async function paneelIn(wachtwoord: unknown, ip: string) {
  const k = sleutel();
  const [{ n }] = await sql("select count(*)::int as n from codepogingen where email = 'paneel' and ip = $1 and gemaakt > now() - interval '1 hour'", [ip]);
  if (n >= MAX_POGINGEN) throw new Spelfout("Te vaak een verkeerd wachtwoord. Probeer het over een uur opnieuw.", 429);
  const mee = createHash("sha256").update(`paneel:${String(wachtwoord ?? "")}`).digest();
  if (!timingSafeEqual(mee, k)) {
    await sql("insert into codepogingen (email, ip) values ('paneel', $1)", [ip]);
    throw new Spelfout("Dat wachtwoord klopt niet.", 401);
  }
  const tot = Date.now() + GELDIG_MS;
  return { token: `${tot}.${onderteken(tot)}` };
}

export function paneelToegang(req: Request) {
  const [tot, handtekening] = (req.headers.get("x-paneel") ?? "").split(".");
  if (!tot || !handtekening || Number(tot) < Date.now() || !gelijk(handtekening, onderteken(Number(tot)))) throw new Spelfout("Log opnieuw in bij het beheer.", 401);
}

export async function paneel() {
  const kamers = await sql("select id, naam, code, gestart, to_char(gemaakt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD') as gemaakt from kamers order by gemaakt");
  const leden = await sql("select m.kamer_id as kamer, m.lid_id as lid, m.sinds, m.beheerder from kamerleden m where m.tot is null order by m.id");
  const spelers = await sql(`select l.id, l.naam, l.email, l.kleur, l.avatar, l.actief, l.beheerder,
      to_char(l.gemaakt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD') as gemaakt, (select max(d.dag) from dagspellen d where d.lid_id = l.id) as laatst
    from leden l where l.bevestigd order by lower(l.naam)`);
  return {
    vandaag: datumSleutel(),
    kamers: kamers.map((k) => ({ ...k, leden: leden.filter((m) => m.kamer === k.id).map(({ lid, sinds, beheerder }) => ({ lid, sinds, beheerder })) })),
    spelers: spelers.map((s) => ({ ...s, kamers: leden.filter((m) => m.lid === s.id).map((m) => m.kamer) })),
  };
}

const getal = (x: unknown, wat: string) => { const n = Number(x); if (!Number.isInteger(n) || n <= 0) throw new Spelfout(`Kies ${wat}.`); return n; };
async function bestaat(c: PoolClient, tabel: "kamers" | "leden", id: number) {
  const { rows } = await c.query(`select 1 from ${tabel} where id = $1`, [id]);
  if (!rows[0]) throw new Spelfout(tabel === "kamers" ? "Die kamer bestaat niet meer." : "Die speler bestaat niet.", 404);
}
/** Zet iemand in een kamer. Wat diegene al speelde telt mee: het lidmaatschap begint op de vroegste datum dat die ergens lid werd. */
async function zetIn(c: PoolClient, lid: number, kamer: number) {
  const { rows: al } = await c.query("select 1 from kamerleden where kamer_id = $1 and lid_id = $2 and tot is null", [kamer, lid]);
  if (al[0]) return;
  const { rows: [{ sinds }] } = await c.query(
    "select coalesce(min(sinds), (select to_char(gemaakt at time zone 'Europe/Amsterdam', 'YYYY-MM-DD') from leden where id = $1)) as sinds from kamerleden where lid_id = $1", [lid]);
  await c.query("insert into kamerleden (kamer_id, lid_id, sinds) values ($1, $2, $3)", [kamer, lid, sinds]);
  const { rows: [{ n }] } = await c.query("select count(*)::int as n from kamerleden where kamer_id = $1 and tot is null", [kamer]);
  if (n >= MIN_LEDEN) await c.query("update kamers set gestart = $2 where id = $1 and gestart is null", [kamer, datumSleutel()]);
}
async function haalUit(c: PoolClient, lid: number, kamer: number) {
  await c.query("update kamerleden set tot = $3 where kamer_id = $1 and lid_id = $2 and tot is null", [kamer, lid, datumSleutel()]);
  await c.query("update leden set thuiskamer = null where id = $1 and thuiskamer = $2", [lid, kamer]);
  // Een kamer houdt altijd een beheerder zolang er iemand in zit.
  await c.query(`update kamerleden set beheerder = true where id = (select id from kamerleden where kamer_id = $1 and tot is null order by id limit 1)
    and not exists (select 1 from kamerleden where kamer_id = $1 and tot is null and beheerder)`, [kamer]);
}

export async function paneelActie(soort: string, l: Record<string, unknown>) {
  await transactie(async (c) => {
    switch (soort) {
      case "verplaats": { // van een kamer naar een andere, of zonder kamer in een kamer (van leeg)
        const lid = getal(l.lid, "een speler"), naar = getal(l.naar, "een kamer");
        await bestaat(c, "leden", lid); await bestaat(c, "kamers", naar);
        await zetIn(c, lid, naar);
        if (l.van) { const van = getal(l.van, "een kamer"); if (van !== naar) { await haalUit(c, lid, van); await c.query("update leden set thuiskamer = $2 where id = $1 and thuiskamer is null", [lid, naar]); } }
        break;
      }
      case "uit": await haalUit(c, getal(l.lid, "een speler"), getal(l.kamer, "een kamer")); break;
      case "beheerder":
        await c.query("update kamerleden set beheerder = $3 where kamer_id = $1 and lid_id = $2 and tot is null", [getal(l.kamer, "een kamer"), getal(l.lid, "een speler"), !!l.aan]);
        break;
      case "naam": await c.query("update kamers set naam = $2 where id = $1", [getal(l.kamer, "een kamer"), schoonKamernaam(l.naam)]); break;
      case "samenvoegen": { // iedereen uit "van" naar "naar", daarna verdwijnt "van"
        const van = getal(l.van, "een kamer"), naar = getal(l.naar, "een kamer");
        if (van === naar) throw new Spelfout("Kies een andere kamer.");
        await bestaat(c, "kamers", van); await bestaat(c, "kamers", naar);
        const { rows } = await c.query("select lid_id from kamerleden where kamer_id = $1 and tot is null", [van]);
        for (const r of rows) await zetIn(c, r.lid_id, naar);
        await c.query("update leden set thuiskamer = $2 where thuiskamer = $1", [van, naar]);
        await c.query("delete from kamers where id = $1", [van]);
        break;
      }
      case "ophef": {
        const kamer = getal(l.kamer, "een kamer");
        await c.query("update leden set thuiskamer = null where thuiskamer = $1", [kamer]);
        await c.query("delete from kamers where id = $1", [kamer]);
        break;
      }
      case "actief": {
        const lid = getal(l.lid, "een speler");
        const { rows } = await c.query("select beheerder from leden where id = $1", [lid]);
        if (rows[0]?.beheerder && !l.aan) throw new Spelfout("De maker van de app kun je niet uitzetten.");
        await c.query("update leden set actief = $2 where id = $1", [lid, !!l.aan]);
        if (!l.aan) await c.query("delete from sessies where lid_id = $1", [lid]);
        break;
      }
      default: throw new Spelfout("Onbekende actie.", 404);
    }
  });
  return paneel();
}
