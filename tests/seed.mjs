// Vult een lege testdatabase met een familie en een week geschiedenis. Alleen voor lokaal testen.
import pg from "pg";
const c = new pg.Client(process.env.SPELKAST_DATABASE_URL);
await c.connect();
const B = "http://localhost:3900";
await fetch(`${B}/api/inlog/vraag`, { method: "POST", body: JSON.stringify({ email: "niemand@test.nl" }) });
await c.query("truncate leden, puzzels, partijen, suggesties restart identity cascade");
const n = [["Sam", "sam@test.nl", 0, true], ["Noor", "noor@test.nl", 1, false], ["Daan", "daan@test.nl", 4, false], ["Lotte", "lotte@test.nl", 3, false], ["Eva", "eva@test.nl", 6, false], ["Fien", "fien@test.nl", 5, false]];
for (const r of n) await c.query("insert into leden (naam,email,kleur,beheerder,welkom) values ($1,$2,$3,$4,true)", r);
// De familie zit in de Koninklijke Loge, zoals na de overstap naar kamers.
await c.query("truncate kamers restart identity cascade");
await c.query("insert into kamers (naam, code, door, gestart) values ('Koninklijke Loge', 'LOGE23', null, '2000-01-01')");
for (let id = 1; id <= 6; id++) await c.query("insert into kamerleden (kamer_id, lid_id, sinds, beheerder) values (1, $1, '2000-01-01', $2)", [id, id === 1]);
const dag = (k) => new Date(Date.now() - k * 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/Amsterdam" });
let z = 7;
const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647;
for (let k = 5; k >= 0; k--)
  for (const id of [1, 2, 3, 4, 5, 6])
    for (const s of ["woordle", "verbanden", "strengen", "top5", "prikker", "kroontjes", "sudoku", "dader"]) {
      if ((k === 0 && (id === 1 || (id === 4 && s !== "woordle") || s === "strengen")) || (id === 3 && k === 2) || rnd() < 0.12) continue;
      const w = rnd() > 0.15;
      await c.query("insert into dagspellen (lid_id,spel,dag,klaar,ms,gewonnen,punten,zetten,samenvatting) values ($1,$2,$3,true,$4,$5,$6,'[]','')", [id, s, dag(k), Math.round(40000 + rnd() * 300000), w, w ? 60 + Math.round(rnd() * 4) * 10 : 20]);
    }
for (const [l, t] of [[2, "Schaken, maar dan met een hele dag per zet"], [4, "Galgje met plaatjes"], [3, "Pim Pam Pet"]]) {
  const r = await c.query("insert into suggesties (lid_id,tekst) values ($1,$2) returning id", [l, t]);
  for (let i = 1; i <= l; i++) await c.query("insert into stemmen values ($1,$2)", [r.rows[0].id, i]);
}
// Afgelopen partijen, voor de ratings en de maandbekers.
for (let k = 0; k < 26; k++) {
  const spel = ["schaken", "dammen"][k % 2], a = 1 + (k % 5), b = 1 + ((k + 1 + (k % 3)) % 5), wanneer = new Date(Date.now() - (40 - k * 1.5) * 86400000), gelijk = k % 9 === 8;
  if (a === b) continue;
  const id = (await c.query(`insert into partijen (id, spel, status, stand, bijgewerkt, door) values (${900 + k},$1,'klaar',$4,$2,$3) returning id`, [spel, wanneer, a, JSON.stringify({ spelers: [a, b], zetten: [], remise: null, aantal: 9, einde: { winnaar: gelijk ? null : a, hoe: "opgegeven" } })])).rows[0].id;
  for (const [i, l] of [a, b].entries()) await c.query("insert into partij_spelers (partij_id, lid_id, volgorde, aan_zet, score, plek) values ($1,$2,$3,false,$4,$5)", [id, l, i, gelijk ? 1 : 1 - i, gelijk ? 1 : i + 1]);
}
// Alleen van de laatste partij van Sam is de einduitslag nog niet gezien.
await c.query("update partij_spelers set gezien = not (lid_id = 1 and partij_id = (select max(partij_id) from partij_spelers where lid_id = 1))");
await c.end();
