// Vult een lege testdatabase met een familie en een week geschiedenis. Alleen voor lokaal testen.
import pg from "pg";
const c = new pg.Client(process.env.SPELKAST_DATABASE_URL);
await c.connect();
const B = "http://localhost:3900";
await fetch(`${B}/api/inlog/vraag`, { method: "POST", body: JSON.stringify({ email: "niemand@test.nl" }) });
await c.query("truncate leden, puzzels, partijen, suggesties restart identity cascade");
const n = [["Jasper", "jasper@test.nl", 0, true], ["Hilda", "hilda@test.nl", 1, false], ["Martijn", "martijn@test.nl", 4, false], ["Lena", "lena@test.nl", 3, false], ["Els", "els@test.nl", 6, false], ["Ria", "ria@test.nl", 5, false]];
for (const r of n) await c.query("insert into leden (naam,email,kleur,beheerder) values ($1,$2,$3,$4)", r);
const dag = (k) => new Date(Date.now() - k * 86400000).toLocaleDateString("en-CA", { timeZone: "Europe/Amsterdam" });
let z = 7;
const rnd = () => (z = (z * 16807) % 2147483647) / 2147483647;
for (let k = 5; k >= 0; k--)
  for (const id of [1, 2, 3, 4, 5, 6])
    for (const s of ["woordle", "verbanden", "strengen", "top5", "prikker", "kroontjes"]) {
      if ((k === 0 && (id === 1 || (id === 4 && s !== "woordle") || s === "strengen")) || (id === 3 && k === 2) || rnd() < 0.12) continue;
      const w = rnd() > 0.15;
      await c.query("insert into dagspellen (lid_id,spel,dag,klaar,ms,gewonnen,punten,zetten,samenvatting) values ($1,$2,$3,true,$4,$5,$6,'[]','')", [id, s, dag(k), Math.round(40000 + rnd() * 300000), w, w ? 60 + Math.round(rnd() * 4) * 10 : 20]);
    }
for (const [l, t] of [[2, "Schaken, maar dan met een hele dag per zet"], [4, "Galgje met plaatjes"], [3, "Pim Pam Pet"]]) {
  const r = await c.query("insert into suggesties (lid_id,tekst) values ($1,$2) returning id", [l, t]);
  for (let i = 1; i <= l; i++) await c.query("insert into stemmen values ($1,$2)", [r.rows[0].id, i]);
}
await c.end();
