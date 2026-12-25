// Speelt tegen een draaiende testserver (SPELKAST_TEST=1): inloggen, puzzels, Scrabble, quiz, stand.
import { readFileSync } from "node:fs";
import assert from "node:assert";
const B = process.env.BASIS || "http://localhost:3900";
const LOG = process.env.LOG || "/tmp/server.log";
const roep = async (m, pad, token, l) => {
  const r = await fetch(`${B}/api/${pad}`, { method: m, headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: l ? JSON.stringify(l) : undefined });
  return { s: r.status, j: await r.json() };
};
const ok = async (...a) => { const r = await roep(...a); assert.equal(r.s, 200, `${a[1]}: ${JSON.stringify(r.j)}`); return r.j; };
const login = async (email) => {
  await ok("POST", "inlog/vraag", null, { email });
  await new Promise((k) => setTimeout(k, 150));
  const regel = readFileSync(LOG, "utf8").split("\n").filter((x) => x.startsWith(`TESTMAIL ${email}`)).pop();
  return { code: regel.split(" ")[2], link: new URL(regel.split(" ")[3]).searchParams.get("t") };
};
const a = await login("jasper@test.nl");
assert.equal((await roep("POST", "inlog/code", null, { email: "jasper@test.nl", code: a.code === "000000" ? "111111" : "000000" })).s, 401);
const A = (await ok("POST", "inlog/code", null, { email: "jasper@test.nl", code: a.code })).token;
assert.equal((await roep("POST", "inlog/link", null, { t: a.link })).s, 401, "code en link samen eenmalig");
assert.equal((await roep("GET", "thuis")).s, 401);
const v = await login("piet.de.boer@test.nl");
assert.equal((await ok("GET", "thuis", A)).leden.length, 1, "nog geen speler zonder inloggen");
const V = (await ok("POST", "inlog/code", null, { email: "piet.de.boer@test.nl", code: v.code })).token;
const piet = (await ok("GET", "thuis", V)).ik;
assert.deepEqual([piet.naam, piet.beheerder], ["Piet", false]);
assert.equal((await ok("GET", "thuis", A)).leden.length, 2, "na inloggen wel");
await ok("POST", `beheer/leden/${piet.id}`, A, { actief: false });
assert.equal((await roep("GET", "thuis", V)).s, 401, "uitgezet is eruit");
await ok("POST", "inlog/vraag", null, { email: "piet.de.boer@test.nl" });
assert.equal(readFileSync(LOG, "utf8").split("TESTMAIL piet").length, 2, "uitgezet krijgt geen nieuwe code");
let rem = 0;
for (let i = 0; i < 21; i++) rem = (await roep("POST", "inlog/vraag", null, { email: `spam${i}@test.nl` })).s;
assert.equal(rem, 429, "rem op nieuwe adressen");
for (const [n, e] of [["Hilda", "hilda@test.nl"], ["Martijn", "martijn@test.nl"], ["Lena", "lena@test.nl"]]) await ok("POST", "beheer/leden", A, { naam: n, email: e });
const H = (await ok("POST", "inlog/link", null, { t: (await login("hilda@test.nl")).link })).token;
const M = (await ok("POST", "inlog/link", null, { t: (await login("martijn@test.nl")).link })).token;
assert.equal((await roep("GET", "beheer", H)).s, 403);

for (const [t, wacht] of [[A, 0], [H, 1100]]) {
  for (const spel of ["woordle", "verbanden", "strengen", "top5"]) {
    const b = await ok("POST", `dag/${spel}/begin`, t);
    await new Promise((k) => setTimeout(k, wacht));
    const p = b.puzzel;
    const z = spel === "woordle" ? ["appel", p.antwoord] : spel === "verbanden" ? p.groepen.map((g) => g.woorden) : spel === "strengen" ? p.woorden.map((w) => ({ t: "w", w: w.woord })) : [p.top.map((o) => o.naam)];
    const half = await ok("POST", `dag/${spel}/zetten`, t, { dag: b.dag, zetten: z.slice(0, Math.max(0, z.length - 1)) });
    assert.equal(half.klaar, false);
    const u = await ok("POST", `dag/${spel}/zetten`, t, { dag: b.dag, zetten: z });
    assert(u.klaar && u.gewonnen, spel);
    const na = await ok("POST", `dag/${spel}/zetten`, t, { dag: b.dag, zetten: [] });
    assert.equal(na.klaar, true, "uitslag blijft staan");
    if (wacht === 0) console.log(spel, u.punten, u.samenvatting, JSON.stringify(p).slice(0, 90));
  }
}
const th = await ok("GET", "thuis", A);
assert.equal(th.dagspellen[0].uitslagen[0].bonus, 15);
assert.equal((await ok("GET", "thuis", M)).dagspellen[0].uitslagen.length, 0, "niet spieken");
const ids = Object.fromEntries(th.leden.map((l) => [l.naam, l.id]));

let q = await ok("POST", "partijen", A, { spel: "quiz", spelers: [ids.Hilda] });
for (const t of [A, H])
  for (let i = 0; i < 10; i++) {
    const v = await ok("POST", `partijen/${q.id}/zet`, t, { zet: { soort: "volgende" } });
    assert.equal(v.beeld.vraag.opties.length, 4);
    assert(!JSON.stringify(v.beeld.vraag).includes("juist"), "antwoord lekt niet");
    await ok("POST", `partijen/${q.id}/zet`, t, { zet: { soort: "antwoord", nr: i, keuze: i % 4 } });
  }
q = await ok("GET", `partijen/${q.id}`, H);
assert(q.klaar && q.uitslag.length === 2);

const s = await ok("POST", "partijen", A, { spel: "scrabble", spelers: [ids.Hilda] });
assert.equal(s.beeld.rek.length, 7);
assert.equal((await roep("GET", `partijen/${s.id}`, M)).s, 404, "meekijken mag niet");
assert.equal((await roep("POST", "partijen", A, { spel: "scrabble", spelers: [] })).s, 400);
const m = await ok("GET", "meldingen", H);
console.log(m.meldingen);
await ok("POST", "suggesties", H, { tekst: "Schaken!" });
assert.equal((await ok("GET", "suggesties", A)).suggesties[0].stemmen, 1);
const st = await ok("GET", "stand?periode=week", A);
console.log(st.tekst);
console.log("server: alles goed");
