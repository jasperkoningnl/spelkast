import { randomInt } from "node:crypto";
import type { PoolClient } from "pg";
import { sql, transactie } from "./db";
import { Spelfout } from "./fout";
import { zittenSamen } from "./kamers";
import { DUELS, duel } from "./spellen/register";
import type { Duel, Uitslag } from "./spellen/soorten";
import { TERMIJN } from "./termijn";

const rng = () => randomInt(0, 2 ** 32) / 2 ** 32;

function haalDuel(id: string): Duel {
  const d = duel(id);
  if (!d) throw new Spelfout("Dit spel bestaat niet.", 404);
  return d;
}

// Winnaar krijgt het volle gewicht, de laatste een kwart; gelijke scores delen de plek.
export function verdeel(uitslag: Uitslag, gewicht: number): { speler: number; score: number; plek: number; punten: number }[] {
  const n = uitslag.length;
  const waarde = (k: number) => gewicht * (1 - (0.75 * k) / Math.max(1, n - 1));
  return uitslag.map((u) => {
    const gelijk = (x: Uitslag[number]) => x.score === u.score && !x.uit === !u.uit;
    const eerste = uitslag.findIndex(gelijk);
    const aantal = uitslag.filter(gelijk).length;
    const som = Array.from({ length: aantal }, (_, k) => waarde(eerste + k)).reduce((a, b) => a + b, 0);
    return { speler: u.speler, score: u.score, plek: eerste + 1, punten: Math.round(som / aantal) };
  });
}

async function bewaar(c: PoolClient, id: number, d: Duel, stand: unknown, speler: number | null) {
  const uitslag = d.uitslag(stand);
  const aanZet = uitslag ? [] : d.aanZet(stand);
  await c.query("update partijen set stand = $2, status = $3, versie = versie + 1, bijgewerkt = now() where id = $1", [id, JSON.stringify(stand), uitslag ? "klaar" : "bezig"]);
  // De bedenktijd begint opnieuw als je aan de beurt komt en na elke eigen zet, niet door wat een ander doet.
  await c.query("update partij_spelers set sinds = case when lid_id = any($2) and (not aan_zet or lid_id = $3) then now() else sinds end, aan_zet = (lid_id = any($2)) where partij_id = $1", [id, aanZet, speler]);
  if (uitslag) {
    // Wie de laatste zet doet, ziet de einduitslag meteen.
    if (speler) await c.query("update partij_spelers set gezien = true where partij_id = $1 and lid_id = $2", [id, speler]);
    for (const u of verdeel(uitslag, d.gewicht))
      await c.query("update partij_spelers set score = $3, plek = $4, punten = $5 where partij_id = $1 and lid_id = $2", [id, u.speler, u.score, u.plek, u.punten]);
  }
}

export async function nieuwePartij(door: number, spelId: string, anderen: unknown): Promise<number> {
  const d = haalDuel(spelId);
  const spelers = [...new Set([door, ...(Array.isArray(anderen) ? anderen.map(Number) : [])])];
  if (spelers.length < d.min) throw new Spelfout("Kies met wie je wilt spelen.");
  if (spelers.length > d.max) throw new Spelfout("Je speelt tegen een iemand.");
  const [{ n }] = await sql("select count(*)::int as n from leden where id = any($1) and actief and bevestigd", [spelers]);
  if (n !== spelers.length) throw new Spelfout("Een van deze spelers bestaat niet.");
  if (!(await zittenSamen(spelers))) throw new Spelfout("Je kunt alleen iemand uitdagen die bij je in een kamer zit. De Samen-spellen gaan open zodra er drie spelers in de kamer zitten.");
  const eerder = await sql(
    "select p.stand - 'lijnen' as stand from partijen p where p.spel = $1 and exists (select 1 from partij_spelers s where s.partij_id = p.id and s.lid_id = any($2)) order by p.id desc limit 40",
    [spelId, spelers],
  );
  const stand = d.begin(spelers, rng, eerder.map((e) => e.stand).reverse());
  return transactie(async (c) => {
    const { rows } = await c.query("insert into partijen (spel, stand, door) values ($1, $2, $3) returning id", [spelId, JSON.stringify(stand), door]);
    const id = rows[0].id as number;
    const aanZet = d.aanZet(stand);
    for (const [i, p] of spelers.entries())
      await c.query("insert into partij_spelers (partij_id, lid_id, volgorde, aan_zet) values ($1, $2, $3, $4)", [id, p, i, aanZet.includes(p)]);
    return id;
  });
}

const naarBuiten = (id: number, d: Duel, stand: unknown, versie: number, lid: number, verlopen: number[] = []) => ({
  id,
  spel: d.id,
  versie,
  klaar: !!d.uitslag(stand),
  aanZet: d.uitslag(stand) ? [] : d.aanZet(stand),
  uitslag: d.uitslag(stand) ? verdeel(d.uitslag(stand)!, d.gewicht) : null,
  verlopen, // wie verloor omdat de bedenktijd om was
  beeld: d.beeld(stand, lid, Date.now()),
});

// Met de versie die je al hebt, komt er alleen iets terug als er iets veranderd is.
export async function zagUitslag(lid: number, ids: number[]) {
  if (ids.length) await sql("update partij_spelers set gezien = true where lid_id = $1 and partij_id = any($2) and not gezien", [lid, ids]);
}

export async function haalPartij(lid: number, id: number, versie?: number) {
  if (versie) {
    const [v] = await sql("select p.versie from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $2 where p.id = $1", [id, lid]);
    if (v?.versie === versie) return { gelijk: true };
  }
  const [p] = await sql("select p.* from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $2 where p.id = $1", [id, lid]);
  if (!p) throw new Spelfout("Deze partij bestaat niet.", 404);
  if (p.status === "vervallen") throw new Spelfout("Deze partij is vervallen, want er is geweigerd of niet op tijd gespeeld.", 404);
  // Wie een afgelopen partij opent, ziet de einduitslag.
  if (p.status === "klaar") await zagUitslag(lid, [id]);
  return metRating(naarBuiten(id, haalDuel(p.spel), p.stand, p.versie, lid, p.verlopen));
}

// Er is geen rating meer; oudere apps verwachten het veld nog.
const metRating = async <T extends { id: number; klaar: boolean }>(p: T) => ({ ...p, rating: null });

export async function zetInPartij(lid: number, id: number, zet: Record<string, unknown>) {
  // Stoppen voor je begonnen bent, is weigeren en kost dus niets. Oudere apps hebben geen aparte knop.
  if (zet.soort === "stop" && (await weiger(lid, id))) throw new Spelfout("Geweigerd. Dit kost je geen punten.", 410);
  return metRating(await transactie(async (c) => {
    const { rows } = await c.query("select p.* from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $2 where p.id = $1 for update of p", [id, lid]);
    const p = rows[0];
    if (!p) throw new Spelfout("Deze partij bestaat niet.", 404);
    if (p.status !== "bezig") throw new Spelfout("Deze partij is afgelopen.");
    const d = haalDuel(p.spel);
    const stand = d.zet(p.stand, lid, { ...zet, tijd: undefined }, Date.now(), rng);
    await bewaar(c, id, d, stand, lid);
    return naarBuiten(id, d, stand, p.versie + 1, lid);
  }));
}

const vervalt = async (c: PoolClient, id: number) => {
  await c.query("update partijen set status = 'vervallen', versie = versie + 1, bijgewerkt = now() where id = $1", [id]);
  await c.query("update partij_spelers set aan_zet = false where partij_id = $1", [id]);
};

// Haalt spelers uit een partij waar ze nog niets in deden. Blijft er maar een over, dan vervalt de partij (null).
async function haalEraf(c: PoolClient, id: number, d: Duel, stand: unknown, wie: number[], tijd: boolean): Promise<unknown | null> {
  await c.query("update partijen set weigeraars = weigeraars || $2::jsonb where id = $1", [id, JSON.stringify(wie.map((lid) => ({ lid, tijd })))]);
  const [{ n }] = (await c.query("select count(*)::int as n from partij_spelers where partij_id = $1 and lid_id <> all($2)", [id, wie])).rows;
  if (n < 2 || !d.zonder) {
    await vervalt(c, id);
    return null;
  }
  let na = stand;
  for (const l of wie) na = d.zonder(na, l, rng);
  await c.query("delete from partij_spelers where partij_id = $1 and lid_id = any($2)", [id, wie]);
  await bewaar(c, id, d, na, null);
  return na;
}

/** Nee zeggen tegen een uitdaging. Kan zolang je zelf nog niets deed. Geeft de andere spelers terug, of null als het niet meer kan. */
export async function weiger(lid: number, id: number): Promise<number[] | null> {
  return transactie(async (c) => {
    const p = (await c.query("select p.* from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $2 where p.id = $1 for update of p", [id, lid])).rows[0];
    if (!p || p.status !== "bezig" || p.door === lid) return null;
    const d = haalDuel(p.spel);
    if (d.begonnen(p.stand, lid)) return null;
    const mee = (await c.query("select lid_id from partij_spelers where partij_id = $1 and lid_id <> $2", [id, lid])).rows.map((x) => x.lid_id as number);
    await haalEraf(c, id, d, p.stand, [lid], false);
    return mee;
  });
}

// Uitdagingen van de laatste dagen waar iemand niet aan meedeed, om de anderen bericht te geven.
export const nietMee = (lid: number) =>
  sql<{ id: number; spel: string; status: string; door: number; weigeraars: { lid: number; tijd: boolean }[] }>(
    `select p.id, p.spel, p.status, p.door, p.weigeraars from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $1
     where p.bijgewerkt > now() - interval '3 days' and (p.status = 'vervallen' or p.weigeraars <> '[]') order by p.id`,
    [lid],
  );

// Wie zijn beurt te lang laat liggen, verliest. Geeft de spelers terug van partijen waarin iets veranderde.
export async function ruimOp(): Promise<number[]> {
  const grens = () => new Date(Date.now() - TERMIJN);
  const oud = await sql("select distinct s.partij_id as id from partij_spelers s join partijen p on p.id = s.partij_id where p.status = 'bezig' and s.aan_zet and s.sinds <= $1", [grens()]);
  const geraakt = new Set<number>();
  for (const { id } of oud) {
    try {
      await transactie(async (c) => {
        const p = (await c.query("select * from partijen where id = $1 for update", [id])).rows[0];
        if (p?.status !== "bezig") return;
        const wie = (await c.query("select lid_id, (aan_zet and sinds <= $2) as laat from partij_spelers where partij_id = $1 order by volgorde", [id, grens()])).rows as { lid_id: number; laat: boolean }[];
        const laat = wie.filter((w) => w.laat).map((w) => w.lid_id);
        if (!laat.length) return;
        wie.forEach((w) => geraakt.add(w.lid_id));
        const d = haalDuel(p.spel);
        let stand = p.stand as unknown;
        // Wie nooit begon, verliest niets: die doet gewoon niet mee. Dat geldt ook voor de uitdager als verder niemand begon.
        const iemand = wie.some((w) => w.lid_id !== p.door && d.begonnen(stand, w.lid_id));
        const nooit = laat.filter((l) => !d.begonnen(stand, l) && !(l === p.door && iemand));
        if (nooit.length) {
          const na = await haalEraf(c, id, d, stand, nooit, true);
          if (!na) return;
          stand = na;
        }
        const te = laat.filter((l) => !nooit.includes(l));
        if (!te.length) return;
        const over = wie.filter((w) => !nooit.includes(w.lid_id)).map((w) => w.lid_id);
        const weg = [(stand as { gestopt?: number[] | number | null }).gestopt ?? []].flat();
        // Liet iedereen het liggen, dan wint er niemand en telt de partij niet mee.
        if (over.every((l) => weg.includes(l) || te.includes(l))) return void (await vervalt(c, id));
        for (const l of te) if (!d.uitslag(stand)) stand = d.zet(stand, l, { soort: "stop", tijd: true }, Date.now(), rng);
        await bewaar(c, id, d, stand, null);
        await c.query("update partijen set verlopen = verlopen || $2::jsonb where id = $1", [id, JSON.stringify(te)]);
      });
    } catch (e) {
      console.error("Bedenktijd", id, e); // een kapotte partij mag de rest niet ophouden
    }
  }
  return [...geraakt];
}

export async function mijnPartijen(lid: number) {
  const rijen = await sql(
    `select p.id, p.spel, p.status, p.stand - 'lijnen' as stand, p.door, p.bijgewerkt, p.verlopen,
       (select json_agg(json_build_object('id', s.lid_id, 'aanZet', s.aan_zet, 'score', s.score, 'plek', s.plek, 'punten', s.punten, 'gezien', s.gezien, 'sinds', (extract(epoch from s.sinds) * 1000)::bigint) order by s.plek nulls last, s.volgorde) from partij_spelers s where s.partij_id = p.id) as spelers
     from partijen p where exists (select 1 from partij_spelers s where s.partij_id = p.id and s.lid_id = $1) and p.spel = any($2)
       and (p.status = 'bezig' or p.status = 'klaar' and p.bijgewerkt > now() - interval '14 days')
     order by p.status, p.bijgewerkt desc limit 40`,
    [lid, DUELS.map((d) => d.id)],
  );
  return rijen.map((p) => ({
    id: p.id as number,
    spel: p.spel as string,
    klaar: p.status === "klaar",
    door: p.door as number,
    bijgewerkt: new Date(p.bijgewerkt).getTime(),
    sleutel: duel(p.spel)?.beurtSleutel(p.stand, lid) ?? "",
    verlopen: p.verlopen as number[],
    begonnen: duel(p.spel)?.begonnen(p.stand, lid) ?? true,
    // Je bent uitgedaagd en deed nog niets: je kunt weigeren.
    uitdaging: p.status === "bezig" && p.door !== lid && !duel(p.spel)?.begonnen(p.stand, lid),
    // Afgelopen, maar je zag de einduitslag nog niet: de app laat hem zien bij het openen.
    nieuweUitslag: p.status === "klaar" && !(p.spelers as { id: number; gezien: boolean }[]).find((s) => s.id === lid)?.gezien,
    // tot: wanneer de bedenktijd van deze speler om is
    spelers: (p.spelers as { id: number; aanZet: boolean; score: number | null; plek: number | null; punten: number | null; gezien: boolean; sinds: number }[]).map(({ sinds, gezien: _g, ...s }) => ({ ...s, tot: s.aanZet ? Number(sinds) + TERMIJN : null })),
  }));
}

export const duelLijst = () => DUELS.map(({ id, naam, min, max }) => ({ id, naam, min, max }));
