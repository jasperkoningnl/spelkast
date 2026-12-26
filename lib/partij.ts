import { randomInt } from "node:crypto";
import type { PoolClient } from "pg";
import { sql, transactie } from "./db";
import { Spelfout } from "./fout";
import { DUELS, duel } from "./spellen/register";
import type { Duel, Uitslag } from "./spellen/soorten";
import { ratingVan } from "./stand";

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
    const eerste = uitslag.findIndex((x) => x.score === u.score);
    const aantal = uitslag.filter((x) => x.score === u.score).length;
    const som = Array.from({ length: aantal }, (_, k) => waarde(eerste + k)).reduce((a, b) => a + b, 0);
    return { ...u, plek: eerste + 1, punten: Math.round(som / aantal) };
  });
}

async function bewaar(c: PoolClient, id: number, d: Duel, stand: unknown) {
  const uitslag = d.uitslag(stand);
  const aanZet = uitslag ? [] : d.aanZet(stand);
  await c.query("update partijen set stand = $2, status = $3, versie = versie + 1, bijgewerkt = now() where id = $1", [id, JSON.stringify(stand), uitslag ? "klaar" : "bezig"]);
  await c.query("update partij_spelers set aan_zet = (lid_id = any($2)) where partij_id = $1", [id, aanZet]);
  if (uitslag) {
    for (const u of verdeel(uitslag, d.gewicht))
      await c.query("update partij_spelers set score = $3, plek = $4, punten = $5 where partij_id = $1 and lid_id = $2", [id, u.speler, u.score, u.plek, u.punten]);
  }
}

export async function nieuwePartij(door: number, spelId: string, anderen: unknown): Promise<number> {
  const d = haalDuel(spelId);
  const spelers = [...new Set([door, ...(Array.isArray(anderen) ? anderen.map(Number) : [])])];
  if (spelers.length < d.min) throw new Spelfout("Kies met wie je wilt spelen.");
  if (spelers.length > d.max) throw new Spelfout(`${d.naam} speel je met hoogstens ${d.max} mensen.`);
  const [{ n }] = await sql("select count(*)::int as n from leden where id = any($1) and actief and bevestigd", [spelers]);
  if (n !== spelers.length) throw new Spelfout("Een van deze spelers bestaat niet.");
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

const naarBuiten = (id: number, d: Duel, stand: unknown, versie: number, lid: number) => ({
  id,
  spel: d.id,
  versie,
  klaar: !!d.uitslag(stand),
  aanZet: d.uitslag(stand) ? [] : d.aanZet(stand),
  uitslag: d.uitslag(stand) ? verdeel(d.uitslag(stand)!, d.gewicht) : null,
  beeld: d.beeld(stand, lid, Date.now()),
});

// Met de versie die je al hebt, komt er alleen iets terug als er iets veranderd is.
export async function haalPartij(lid: number, id: number, versie?: number) {
  if (versie) {
    const [v] = await sql("select p.versie from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $2 where p.id = $1", [id, lid]);
    if (v?.versie === versie) return { gelijk: true };
  }
  const [p] = await sql("select p.* from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $2 where p.id = $1", [id, lid]);
  if (!p) throw new Spelfout("Deze partij bestaat niet.", 404);
  return metRating(naarBuiten(id, haalDuel(p.spel), p.stand, p.versie, lid));
}

const metRating = async <T extends { id: number; klaar: boolean }>(p: T) => ({ ...p, rating: p.klaar ? await ratingVan(p.id) : null });

export async function zetInPartij(lid: number, id: number, zet: Record<string, unknown>) {
  return metRating(await transactie(async (c) => {
    const { rows } = await c.query("select p.* from partijen p join partij_spelers s on s.partij_id = p.id and s.lid_id = $2 where p.id = $1 for update of p", [id, lid]);
    const p = rows[0];
    if (!p) throw new Spelfout("Deze partij bestaat niet.", 404);
    if (p.status === "klaar") throw new Spelfout("Deze partij is afgelopen.");
    const d = haalDuel(p.spel);
    const stand = d.zet(p.stand, lid, zet, Date.now(), rng);
    await bewaar(c, id, d, stand);
    return naarBuiten(id, d, stand, p.versie + 1, lid);
  }));
}

export async function mijnPartijen(lid: number) {
  const rijen = await sql(
    `select p.id, p.spel, p.status, p.stand - 'lijnen' as stand, p.door, p.bijgewerkt,
       (select json_agg(json_build_object('id', s.lid_id, 'aanZet', s.aan_zet, 'score', s.score, 'plek', s.plek, 'punten', s.punten) order by s.plek nulls last, s.volgorde) from partij_spelers s where s.partij_id = p.id) as spelers
     from partijen p where exists (select 1 from partij_spelers s where s.partij_id = p.id and s.lid_id = $1)
       and (p.status = 'bezig' or p.bijgewerkt > now() - interval '14 days')
     order by p.status, p.bijgewerkt desc limit 40`,
    [lid],
  );
  return rijen.map((p) => ({
    id: p.id as number,
    spel: p.spel as string,
    klaar: p.status === "klaar",
    door: p.door as number,
    bijgewerkt: new Date(p.bijgewerkt).getTime(),
    sleutel: duel(p.spel)?.beurtSleutel(p.stand, lid) ?? "",
    spelers: p.spelers as { id: number; aanZet: boolean; score: number | null; plek: number | null; punten: number | null }[],
  }));
}

export const duelLijst = () => DUELS.map(({ id, naam, min, max }) => ({ id, naam, min, max }));
