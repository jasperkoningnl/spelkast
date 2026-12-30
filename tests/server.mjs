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
const a = await login("sam@test.nl");
assert.equal((await roep("POST", "inlog/code", null, { email: "sam@test.nl", code: a.code === "000000" ? "111111" : "000000" })).s, 401);
const A = (await ok("POST", "inlog/code", null, { email: "sam@test.nl", code: a.code })).token;
assert.equal((await roep("POST", "inlog/link", null, { t: a.link })).s, 401, "code en link samen eenmalig");
assert.equal((await roep("GET", "thuis")).s, 401);
// Sam start een kamer; wie de code heeft, doet mee.
assert.deepEqual((await ok("GET", "thuis", A)).kamers, [], "nog in geen kamer");
const K = (await ok("POST", "kamers", A, { naam: "Testkamer" })).kamers[0];
assert.deepEqual([K.naam, K.ikBeheer, K.gestart, K.code.length], ["Testkamer", true, false, 6]);
assert.equal((await roep("POST", "kamers", A, { naam: "Nog een" })).s, 400, "een kamer per dag");
const v = await login("piet.de.boer@test.nl");
assert.equal((await ok("GET", "thuis", A)).leden.length, 1, "nog geen speler zonder inloggen");
const V = (await ok("POST", "inlog/code", null, { email: "piet.de.boer@test.nl", code: v.code })).token;
const piet = (await ok("GET", "thuis", V)).ik;
assert.deepEqual([piet.naam, piet.beheerder], ["Piet", false]);
assert.equal((await ok("GET", "thuis", A)).leden.length, 1, "zonder kamer zie je elkaar niet");
assert.equal((await roep("POST", "kamers/meedoen", V, { code: "ZZZZZZ" })).s, 404, "verkeerde code");
assert.deepEqual((await ok("GET", `kamers/code?code=spelkamer.eu/k/${K.code.toLowerCase()}`, V)).naam, "Testkamer", "link of code, hoofdletters maken niet uit");
const pk = (await ok("POST", "kamers/meedoen", V, { code: K.code })).kamers[0];
assert.deepEqual([pk.ikBeheer, pk.code, pk.leden.length], [false, null, 2], "alleen de beheerder ziet de code");
assert.equal((await ok("GET", "thuis", A)).leden.length, 2, "in dezelfde kamer wel");
await ok("POST", `beheer/leden/${piet.id}`, A, { actief: false });
assert.equal((await roep("GET", "thuis", V)).s, 401, "uitgezet is eruit");
await ok("POST", "inlog/vraag", null, { email: "piet.de.boer@test.nl" });
assert.equal(readFileSync(LOG, "utf8").split("TESTMAIL piet").length, 2, "uitgezet krijgt geen nieuwe code");
let rem = 0;
for (let i = 0; i < 21; i++) rem = (await roep("POST", "inlog/vraag", null, { email: `spam${i}@test.nl` })).s;
assert.equal(rem, 429, "rem op nieuwe adressen");
for (const [n, e] of [["Noor", "noor@test.nl"], ["Daan", "daan@test.nl"], ["Lotte", "lotte@test.nl"]]) await ok("POST", "beheer/leden", A, { naam: n, email: e });
const H = (await ok("POST", "inlog/link", null, { t: (await login("noor@test.nl")).link })).token;
const M = (await ok("POST", "inlog/link", null, { t: (await login("daan@test.nl")).link })).token;
assert.equal((await ok("POST", "kamers/meedoen", H, { code: K.code })).kamers[0].gestart, false, "uitgezette Piet telt niet mee");
assert.equal((await ok("POST", "kamers/meedoen", M, { code: K.code })).kamers[0].gestart, true, "vanaf drie spelers begint de stand");
assert.equal((await roep("GET", "beheer", H)).s, 403);

for (const [t, wacht] of [[A, 0], [H, 1100]]) {
  for (const spel of ["woordle", "verbanden", "strengen", "top5", "prikker", "kroontjes", "sudoku", "dader"]) {
    const b = await ok("POST", `dag/${spel}/begin`, t);
    await new Promise((k) => setTimeout(k, wacht));
    const p = b.puzzel;
    const z = spel === "woordle" ? ["appel", p.antwoord] : spel === "verbanden" ? p.groepen.map((g) => g.woorden) : spel === "strengen" ? p.woorden.map((w) => ({ t: "w", w: w.woord })) : spel === "top5" ? [p.top.map((o) => o.naam)] : spel === "prikker" ? p.plaatsen.map((x) => [x.lat, x.lon]) : spel === "kroontjes" ? [{ t: "h", r: 0 }, { t: "k", k: p.oplossing }] : spel === "sudoku" ? [{ t: "h", i: p.gegeven.indexOf(0) }, { t: "k", v: p.oplossing }] : [{ t: "f" }, { t: "k", plek: p.plek }];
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
assert.deepEqual(th.dagspellen[0].uitslagen.map((u) => u.punten), th.dagspellen[0].uitslagen.map((u) => u.score), "eigen score");
assert.equal(th.dagspellen.length, 12);
assert.equal(th.favorieten.dag.length, 6);
assert.equal((await ok("GET", "thuis", M)).dagspellen[0].uitslagen.length, 0, "niet spieken");
const ids = Object.fromEntries(th.leden.map((l) => [l.naam, l.id]));

let q = await ok("POST", "partijen", A, { spel: "quiz", spelers: [ids.Noor] });
for (const t of [A, H])
  for (let i = 0; i < 10; i++) {
    const v = await ok("POST", `partijen/${q.id}/zet`, t, { zet: { soort: "volgende" } });
    assert.equal(v.beeld.vraag.opties.length, 4);
    assert(!JSON.stringify(v.beeld.vraag).includes("juist"), "antwoord lekt niet");
    await ok("POST", `partijen/${q.id}/zet`, t, { zet: { soort: "antwoord", nr: i, keuze: i % 4 } });
  }
q = await ok("GET", `partijen/${q.id}`, H);
assert(q.klaar && q.uitslag.length === 2);

const s = await ok("POST", "partijen", A, { spel: "scrabble", spelers: [ids.Noor] });
assert.equal(s.beeld.rek.length, 7);
assert.equal((await roep("GET", `partijen/${s.id}`, M)).s, 404, "meekijken mag niet");
assert.equal((await roep("POST", "partijen", A, { spel: "scrabble", spelers: [] })).s, 400);
const zet = (id, t, z) => ok("POST", `partijen/${id}/zet`, t, { zet: z });
assert.equal((await roep("POST", "partijen", A, { spel: "krabbel", spelers: [ids.Noor, ids.Daan] })).s, 400, "alleen een tegen een");
let k = await ok("POST", "partijen", A, { spel: "krabbel", spelers: [ids.Noor] });
const lijnen = [[0, 20, 100, 100, 900, 900], [1, 8, 100, 900, 900, 100]];
assert.equal((await roep("POST", `partijen/${k.id}/zet`, A, { zet: { soort: "teken", nr: k.beeld.teken.nr, keuze: 0, lijnen: [[0, 20, -5, 1]] } })).s, 400);
for (const t of [A, H]) for (let i = 0; i < 3; i++) {
  const v = await ok("GET", `partijen/${k.id}`, t);
  await zet(k.id, t, { soort: "teken", nr: v.beeld.teken.nr, keuze: i % 2, lijnen });
}
const woord = Object.fromEntries((await Promise.all([A, H].map((t) => ok("GET", `partijen/${k.id}`, t)))).flatMap((v) => v.beeld.galerij.map((g) => [g.nr, g.woord])));
assert.equal(Object.keys(woord).length, 6, "ieder ziet alleen de eigen woorden");
for (const t of [A, H]) for (let i = 0; i < 3; i++) {
  const v = await ok("GET", `partijen/${k.id}`, t);
  assert(!JSON.stringify(v.beeld.raad).includes(woord[v.beeld.raad.nr]), "het woord lekt niet");
  k = await zet(k.id, t, t === H && i ? { soort: "opgeven", nr: v.beeld.raad.nr } : { soort: "raad", nr: v.beeld.raad.nr, tekst: woord[v.beeld.raad.nr] });
}
assert(k.klaar && k.uitslag.length === 2, JSON.stringify(k.uitslag));
assert.deepEqual(await ok("GET", `partijen/${k.id}?versie=${k.versie}`, A), { gelijk: true });

// Schaken: herdersmat, met een remisevoorstel onderweg
const veld = (q) => (8 - Number(q[1])) * 8 + q.charCodeAt(0) - 97;
let sch = await ok("POST", "partijen", A, { spel: "schaken", spelers: [ids.Noor] });
const wieA = th.ik.id, tok = () => (sch.aanZet[0] === wieA ? A : H);
for (const [van, naar] of [["e2", "e4"], ["e7", "e5"], ["f1", "c4"], ["b8", "c6"], ["d1", "h5"], ["g8", "f6"], ["h5", "f7"]]) {
  const v = await ok("GET", `partijen/${sch.id}`, tok()), z = v.beeld.zetten.find((x) => x.p[0] === veld(van) && x.p[1] === veld(naar));
  assert(z, van + naar);
  const ander = tok() === A ? H : A;
  assert.equal((await ok("GET", `partijen/${sch.id}`, ander)).beeld.zetten.length, 0);
  assert.equal((await roep("POST", `partijen/${sch.id}/zet`, ander, { zet: { soort: "zet", p: z.p } })).s, 400);
  sch = await zet(sch.id, tok(), { soort: "zet", p: z.p, voorstel: van === "e2" });
}
assert.equal(sch.beeld.einde.hoe, "schaakmat");
// Dammen: willekeurig tot het einde
let dm = await ok("POST", "partijen", A, { spel: "dammen", spelers: [ids.Noor] });
for (let n = 0; !dm.klaar && n < 400; n++) {
  const t = dm.aanZet[0] === wieA ? A : H, v = await ok("GET", `partijen/${dm.id}`, t), z = v.beeld.zetten[(n * 7) % v.beeld.zetten.length];
  dm = await zet(dm.id, t, { soort: "zet", p: z.p });
  assert.equal(dm.beeld.bord, z.na, "voorbeeld klopt met het bord");
}
assert(dm.klaar, "dammen eindigt"); console.log("dammen:", dm.beeld.lijst.length, "zetten,", dm.beeld.einde.hoe);
{ const f = await ok("POST", "favorieten", A, { dag: ["sudoku", "onzin", "dader", "sudoku"], samen: ["schaken"] });
  assert.deepEqual(f.favorieten, { dag: ["sudoku", "dader"], samen: ["schaken"] });
  assert.deepEqual(f.dagspellen.map((x) => x.id).slice(0, 3), ["sudoku", "dader", "woordle"]);
  assert.equal((await ok("GET", "thuis", A)).duels[0].id, "schaken"); }
{ const kl = await ok("GET", "klassement?spel=schaken&periode=week", A); assert.equal(kl.soort, "samen"); assert.equal(kl.rang.reduce((t, x) => t + x.gewonnen, 0), 1);
  const wd = await ok("GET", "klassement?spel=woordle&periode=maand", A); assert.equal(wd.soort, "dag"); assert(wd.rang[0].punten >= wd.rang.at(-1).punten);
  assert.equal((await roep("GET", "klassement?spel=onzin", A)).s, 404);
  assert.deepEqual((await ok("GET", `prijzenkast/${ids.Noor}`, A)).bekers.filter((b) => b.lid !== ids.Noor), []);
  assert.equal(typeof (await ok("GET", "medailles", A)).jaar, "number");
  assert(Array.isArray((await ok("GET", "kast/1", A)).uniek) && Array.isArray((await ok("GET", "ranglijst?spel=schaken", A)).rang), "oude apps"); }

let zee = await ok("POST", "partijen", A, { spel: "zeeslag", spelers: [ids.Noor] });
const vloot = [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [40, 41]], doel = vloot.flat();
for (const t of [A, H]) zee = await zet(zee.id, t, { soort: "vloot", schepen: vloot });
assert(!JSON.stringify(zee.beeld.gezonken).includes("4"), "vloot lekt niet");
const wie = { [th.ik.id]: A, [ids.Noor]: H }, stand = { [th.ik.id]: 0, [ids.Noor]: 0 };
while (!zee.klaar) {
  const p = zee.aanZet[0], n = (await ok("GET", `partijen/${zee.id}`, wie[p])).beeld.schoten;
  const vrij = [...doel, 50, 51, 52].slice(stand[p], stand[p] + n);
  stand[p] += n;
  zee = await zet(zee.id, wie[p], { soort: "vuur", cellen: vrij });
}
assert.deepEqual(zee.uitslag.map((x) => x.score)[0], 17);
assert.equal((await roep("POST", "partijen", A, { spel: "zeeslag", spelers: [ids.Noor, ids.Daan] })).s, 400);
assert.equal((await ok("POST", "profiel", A, { naam: "Sam", kleur: 0, avatar: "kroon" })).ik.avatar, "kroon");
assert.equal((await ok("POST", "profiel", A, { naam: "Sam", kleur: 0 })).ik.avatar, "kroon", "oude app wist de avatar niet");
assert.equal((await ok("POST", "profiel", A, { naam: "Sam", kleur: 0, avatar: "<x>" })).ik.avatar, "", "onbekende avatar");
{ const { readFileSync } = await import("node:fs"); assert.equal(readFileSync("data/avatars.json", "utf8"), readFileSync("android/app/src/main/assets/avatars.json", "utf8"), "kopieer data/avatars.json naar de app"); assert.equal(readFileSync("data/tekeningen.json", "utf8"), readFileSync("android/app/src/main/assets/tekeningen.json", "utf8"), "kopieer data/tekeningen.json naar de app"); }
const m = await ok("GET", "meldingen", H);
console.log(m.meldingen);
await ok("POST", "suggesties", H, { tekst: "Schaken!" });
assert.equal((await ok("GET", "suggesties", A)).suggesties[0].stemmen, 1);
// Bedenktijd: herinneringen, verlies en vervallen
{ const { createRequire } = await import("node:module"), pg = createRequire(import.meta.url)("pg"), c = new pg.Client(process.env.SPELKAST_DATABASE_URL ?? "postgres://sk:sk@localhost:5432/sktest"); await c.connect();
  const oud = (id, uur, wie = null) => c.query("update partij_spelers set sinds = now() - $2 * interval '1 hour' where partij_id = $1 and ($3::int is null or lid_id = $3)", [id, uur, wie]);
  const tijdM = async (t) => (await ok("GET", "meldingen", t)).meldingen.filter((m) => m.id.startsWith("tijd:"));
  const doe = async (id, spel, t) => { const v = await ok("GET", `partijen/${id}`, t); return zet(id, t, spel === "scrabble" ? { soort: "pas" } : { soort: "zet", p: v.beeld.zetten[0].p }); };
  const van = (l) => (l === wieA ? A : H), daag = (spel, wie = [ids.Noor]) => ok("POST", "partijen", A, { spel, spelers: wie }), info = async (t, id) => (await ok("GET", "thuis", t)).partijen.find((x) => x.id === id);
  const meld = async (t, id) => (await ok("GET", "meldingen", t)).meldingen.find((x) => x.id.startsWith(id));
  for (const spel of ["scrabble", "schaken", "dammen"]) {
    // Allebei begonnen: wie dan stilvalt, verliest.
    let p = await daag(spel); for (let k = 0; k < 2; k++) p = await doe(p.id, spel, van(p.aanZet[0]));
    const laat = p.aanZet[0], t = van(laat), ander = t === A ? H : A;
    assert.equal((await info(H, p.id)).uitdaging, false); assert.equal((await roep("POST", `partijen/${p.id}/weiger`, H)).s, 400);
    await oud(p.id, 71);
    const m = (await tijdM(t)).find((x) => x.doel === `partij/${p.id}`); assert.match(m.titel, /nog 1 uur/); assert.match(m.tekst, /Laatste waarschuwing.*verlies/);
    assert(!(await tijdM(ander)).some((x) => x.doel === `partij/${p.id}`), "wie wacht krijgt geen herinnering");
    await oud(p.id, 72.1);
    const na = await ok("GET", `partijen/${p.id}`, ander);
    assert(na.klaar); assert.deepEqual(na.verlopen, [laat]); assert.notEqual(na.uitslag[0].speler, laat); assert.deepEqual(na.uitslag.map((u) => u.plek), [1, 2]);
    assert.match((await meld(ander, `klaar:${p.id}`)).tekst, /reageerde niet op tijd\. Jij hebt gewonnen/);
  }
  const rating = async () => JSON.stringify(await Promise.all(["scrabble", "schaken", "dammen", "quiz", "krabbel", "zeeslag"].map((x) => ok("GET", `klassement?spel=${x}&periode=jaar`, A)))), voor = await rating();
  for (const spel of ["scrabble", "schaken", "dammen", "quiz", "krabbel", "zeeslag"]) {
    // Weigeren met de knop, en met stoppen zoals oudere apps doen
    let p = await daag(spel); assert.equal((await info(H, p.id)).uitdaging, true); assert.equal((await info(A, p.id)).uitdaging, false); assert.equal((await roep("POST", `partijen/${p.id}/weiger`, A)).s, 400);
    if (p.aanZet.includes(ids.Noor)) assert.match((await meld(H, `beurt:${p.id}:`)).titel, /Sam daagt je uit/);
    await ok("POST", `partijen/${p.id}/weiger`, H); assert(!(await info(A, p.id)) && !(await info(H, p.id)));
    assert.match((await meld(A, `nee:${p.id}`)).tekst, /^De partij vervalt/); assert(!(await meld(H, `nee:${p.id}`)));
    p = await daag(spel); assert.equal((await roep("POST", `partijen/${p.id}/zet`, H, { zet: { soort: "stop" } })).s, 410);
    // Noor begint nooit, ook niet nadat Sam zijn deel deed
    p = await daag(spel); if (p.aanZet[0] === wieA && ["scrabble", "schaken", "dammen"].includes(spel)) await doe(p.id, spel, A);
    if (spel === "quiz") await zet(p.id, A, { soort: "volgende" });
    await oud(p.id, 80); assert(!(await info(A, p.id))); assert.match((await meld(A, `nee:${p.id}`)).tekst, /72 uur geen eerste zet/); assert.equal((await roep("GET", `partijen/${p.id}`, A)).s, 404);
  }
  assert.equal(await rating(), voor, "niet begonnen telt niet mee");
  // Begonnen aan de quiz en dan stil: dat is verlies.
  { const q = await daag("quiz"); await zet(q.id, H, { soort: "volgende" }); await oud(q.id, 80, ids.Noor); await zet(q.id, A, { soort: "stop" });
    const e = await ok("GET", `partijen/${q.id}`, A); assert(e.klaar); assert.deepEqual(e.uitslag.map((u) => [u.speler, u.plek]), [[wieA, 1], [ids.Noor, 2]]); }
  // Je eigen zet zet je klok terug, die van een ander niet.
  const z = await ok("POST", "partijen", A, { spel: "quiz", spelers: [ids.Noor] }); await oud(z.id, 50); await ok("POST", `partijen/${z.id}/zet`, A, { zet: { soort: "volgende" } });
  const sp = (await ok("GET", "thuis", A)).partijen.find((x) => x.id === z.id).spelers.map((s) => [s.id, Math.round((s.tot - Date.now()) / 3600000)]);
  assert.deepEqual(Object.fromEntries(sp), { [wieA]: 72, [ids.Noor]: 22 }); await c.end(); }
// Bekers: een afgelopen week met twee spelers
{ const { createRequire } = await import("node:module"), pg = createRequire(import.meta.url)("pg"), c = new pg.Client(process.env.SPELKAST_DATABASE_URL ?? "postgres://sk:sk@localhost:5432/sktest"); await c.connect();
  await c.query("update kamers set gestart = '2000-01-01'"); await c.query("update kamerleden set sinds = '2000-01-01'");
  for (const [lid, punten] of [[wieA, 90], [ids.Noor, 70]]) await c.query("insert into dagspellen (lid_id, spel, dag, klaar, gewonnen, punten, ms, zetten) values ($1, 'woordle', '2026-11-03', true, true, $2, 60000, '[]') on conflict do nothing", [lid, punten]);
  await c.end(); }
const nb = (await ok("GET", "thuis", A)).nieuweBekers; assert.deepEqual(nb.map((b) => [b.id, b.metaal, b.naam, b.waarde]), [[`${K.id}:week:woordle:2026-11-02`, "brons", "2 nov t/m 8 nov", 90], [`${K.id}:maand:woordle:2026-11-01`, "zilver", "november 2026", 90]]);
assert.deepEqual((await ok("GET", "thuis", H)).nieuweBekers, []);
await ok("POST", "bekers/gezien", A, { ids: [nb[0].id] }); await ok("POST", "bekers/gezien", A, { ids: [nb[0].id] });
assert.deepEqual((await ok("GET", "thuis", A)).nieuweBekers.map((b) => b.id), [nb[1].id]);
assert.deepEqual((await ok("GET", `prijzenkast/${wieA}`, H)).bekers.map((b) => b.metaal), ["zilver", "brons"]);
assert.equal((await ok("GET", "medailles", A)).rang.find((x) => x.id === wieA).zilver, 1);
const st = await ok("GET", "stand?periode=week", A);
assert(st.rang.length > 0);
// Kamers: een tweede kamer, grenzen, beheerders en vertrekken
{ const { createRequire } = await import("node:module"), pg = createRequire(import.meta.url)("pg"), c = new pg.Client(process.env.SPELKAST_DATABASE_URL ?? "postgres://sk:sk@localhost:5432/sktest"); await c.connect();
  await c.query("update kamers set gemaakt = now() - interval '2 days'");
  const K2 = (await ok("POST", "kamers", H, { naam: "Tweede kamer" })).kamers.find((k) => k.naam === "Tweede kamer");
  await ok("POST", "kamers/meedoen", A, { code: K2.code });
  const twee = (await ok("GET", "thuis", A)).kamers; assert.deepEqual(twee.map((k) => [k.naam, k.ikBeheer]), [["Testkamer", true], ["Tweede kamer", false]]);
  assert.equal((await roep("GET", `klassement?spel=woordle&periode=week&kamer=${K2.id}`, M)).s, 404, "geen lid, geen stand");
  assert.deepEqual((await ok("GET", `klassement?spel=woordle&periode=week&kamer=${K2.id}`, A)).rang, [], "nog niet begonnen");
  assert.deepEqual((await ok("GET", `medailles?kamer=${K2.id}`, A)).rang, [], "de oude bekers horen bij de andere kamer");
  assert.equal((await roep("POST", "partijen", M, { spel: "schaken", spelers: [ids.Noor] })).s, 200, "samen in Testkamer");
  await c.query("delete from inlogcodes where lid_id in (select id from leden where not bevestigd)");
  // Buitenstaander uitdagen kan niet
  const x = await login("buiten@test.nl"); const X = (await ok("POST", "inlog/code", null, { email: "buiten@test.nl", code: x.code })).token; const xid = (await ok("GET", "thuis", X)).ik.id;
  assert.equal((await roep("POST", "partijen", A, { spel: "schaken", spelers: [xid] })).s, 400, "niet in een kamer");
  assert.equal((await roep("GET", `prijzenkast/${xid}`, A)).s, 404, "geen kast van vreemden");
  // Nieuwe code: de oude werkt niet meer
  const oud = K.code, nieuw = (await ok("POST", `kamers/${K.id}/code`, A)).kamers.find((k) => k.id === K.id).code;
  assert.notEqual(oud, nieuw); assert.equal((await roep("POST", "kamers/meedoen", X, { code: oud })).s, 404);
  assert.equal((await roep("POST", `kamers/${K.id}/code`, H)).s, 403, "alleen de beheerder");
  // Beheerder vertrekt pas als er een andere beheerder is
  assert.equal((await roep("POST", `kamers/${K.id}/verlaat`, A)).s, 400);
  await ok("POST", `kamers/${K.id}/leden/${ids.Daan}/beheerder`, A);
  assert.equal((await ok("GET", "thuis", M)).kamers[0].code, nieuw, "nieuwe beheerder ziet de code");
  await ok("POST", `kamers/${K.id}/naam`, M, { naam: "Kamer van Daan" });
  assert.equal((await roep("POST", `kamers/${K.id}/naam`, M, { naam: "K4nk3rkamer" })).s, 400);
  // Verwijderen: Noor is weg uit de kamer, haar oude bekers blijven in de stand
  await ok("POST", `kamers/${K.id}/leden/${ids.Noor}/weg`, M);
  assert(!(await ok("GET", "thuis", A)).kamers.find((k) => k.id === K.id).leden.some((l) => l.id === ids.Noor));
  assert.equal((await roep("POST", `kamers/${K.id}/leden/${ids.Daan}/weg`, H)).s, 403);
  // Vol: 50 spelers
  for (let i = 0; i < 48; i++) { const r = await c.query("insert into leden (naam, email) values ($1, $2) returning id", [`Vul${i}`, `vul${i}@test.nl`]); await c.query("insert into kamerleden (kamer_id, lid_id, sinds) values ($1, $2, '2026-12-01')", [K.id, r.rows[0].id]); }
  assert.match((await roep("POST", "kamers/meedoen", X, { code: nieuw })).j.fout, /vol/);
  // Hooguit drie zelf gestarte kamers, een per dag
  for (let i = 0; i < 2; i++) { await c.query("update kamers set gemaakt = now() - interval '2 days'"); await ok("POST", "kamers", X, { naam: `Kamer ${i}` }); }
  await c.query("update kamers set gemaakt = now() - interval '2 days'"); await ok("POST", "kamers", X, { naam: "Kamer 3" });
  await c.query("update kamers set gemaakt = now() - interval '2 days'"); assert.match((await roep("POST", "kamers", X, { naam: "Kamer 4" })).j.fout, /hooguit 3/);
  // Te vaak een verkeerde code
  let s429 = 0; for (let i = 0; i < 12; i++) s429 = (await roep("POST", "kamers/meedoen", X, { code: `QQQQ${i}` })).s; assert.equal(s429, 429);
  // Wie zijn account verwijdert als enige beheerder, laat de kamer niet zonder beheerder achter
  await c.query("update kamers set gemaakt = now() - interval '2 days'");
  const y = await login("y@test.nl"), Y = (await ok("POST", "inlog/code", null, { email: "y@test.nl", code: y.code })).token;
  const ky = (await ok("POST", "kamers", Y, { naam: "Kamer van Y" })).kamers[0];
  await ok("POST", "kamers/meedoen", A, { code: ky.code });
  await ok("POST", "account/verwijder", Y, { zeker: true });
  assert((await ok("GET", "thuis", A)).kamers.find((k) => k.id === ky.id).ikBeheer, "het langst zittende lid wordt beheerder");
  await c.end(); }
// Namen, ideeën, het nieuwe bord van Woordbouwer en account verwijderen
assert.equal((await roep("POST", "profiel", H, { naam: "K4nk3r", kleur: 1 })).s, 400);
assert.equal((await roep("POST", "profiel", H, { naam: "www.ik.nl", kleur: 1 })).s, 400);
{ const i = await ok("POST", "suggesties", H, { tekst: "Een spel met dobbelstenen", soort: "spel" });
  assert.deepEqual(i.suggesties.map((x) => [x.soort, x.lid]), [["spel", ids.Noor], ...i.suggesties.slice(1).map((x) => [x.soort, ids.Noor])]);
  assert(i.suggesties.every((x) => x.lid === ids.Noor), "je ziet alleen je eigen ideeën");
  assert((await ok("GET", "suggesties", A)).suggesties.some((x) => x.lid === ids.Noor), "de beheerder ziet alles");
  assert.equal((await ok("POST", "suggesties", H, { tekst: "Iets anders", soort: "constructor" })).suggesties[0].soort, "overig");
  const b = (await ok("POST", "suggesties", H, { tekst: "Woordje mag langer", soort: "verbetering", spel: "woordle" })).suggesties[0];
  assert.deepEqual([b.soort, b.spel], ["verbetering", "woordle"], "bij een bestaand spel staat het spel erbij");
  assert.equal((await ok("POST", "suggesties", H, { tekst: "Nog een", soort: "app", spel: "woordle" })).suggesties[0].spel, null, "alleen bij een bestaand spel");
  assert.equal((await ok("POST", "suggesties", H, { tekst: "En nog een", soort: "verbetering", spel: "bestaatniet" })).suggesties[0].spel, null); }
// Samen-spellen pas vanaf drie spelers in de kamer
{ assert.match((await roep("POST", "partijen", A, { spel: "scrabble", spelers: [ids.Noor] })).j.fout, /drie spelers/, "samen in een kamer van twee");
  const k2 = (await ok("GET", "thuis", H)).kamers.find((k) => k.naam === "Tweede kamer");
  assert.equal(k2.gestart, false);
  await ok("POST", "kamers/meedoen", M, { code: k2.code });
  assert((await ok("GET", "thuis", H)).kamers.find((k) => k.id === k2.id).gestart, "de derde speler opent de kamer");
  const w = await ok("POST", "partijen", A, { spel: "scrabble", spelers: [ids.Noor] }); assert.equal(w.beeld.indeling, 2);
  // Thuiskamer: die komt vooraan
  const voor = (await ok("GET", "thuis", A)).kamers.map((k) => k.id);
  const na = (await ok("POST", `kamers/${k2.id}/thuis`, A)).kamers.map((k) => k.id);
  assert.equal(na[0], k2.id); assert.deepEqual([...na].sort(), [...voor].sort());
  assert.equal((await roep("POST", "kamers/999999/thuis", A)).s, 404);
  // Een uitnodiging bekijken kan zonder in te loggen, met de naam van wie uitnodigt
  const u = await ok("GET", `uitnodiging?code=${k2.code}&van=${ids.Noor}`, null);
  assert.equal(u.naam, "Tweede kamer"); assert.equal(u.van.naam, "Noor"); assert.equal(u.aantal, 3); assert(!JSON.stringify(u).includes("@"), "geen mailadressen");
  assert.equal((await roep("GET", "uitnodiging?code=QQQQQQ", null)).s, 404);
  assert.equal((await ok("GET", `uitnodiging?code=${k2.code}&van=999`, null)).van, null, "alleen een lid kan uitnodigen"); }
// De nieuwe spellen: Negenbord, Kamertje verhuren, Letterbak en Lijntje
{ const wie = (p) => (p.aanZet[0] === ids.Noor ? H : A);
  const haal = (id, tok) => ok("GET", `partijen/${id}`, tok);
  // Negenbord: waar je zet, bepaalt het volgende bord
  let n = await ok("POST", "partijen", A, { spel: "negenbord", spelers: [ids.Noor] });
  let b = (await haal(n.id, wie(n))).beeld; assert.equal(b.vrij.length, 81);
  n = await ok("POST", `partijen/${n.id}/zet`, wie(n), { zet: { soort: "zet", v: 4 * 9 + 2 } });
  b = (await haal(n.id, wie(n))).beeld; assert(b.vrij.every((v) => Math.floor(v / 9) === 2), "naar bord 3");
  assert.equal((await roep("POST", `partijen/${n.id}/zet`, wie(n), { zet: { soort: "zet", v: 0 } })).s, 400, "niet op een ander bord");
  for (let k = 0; k < 200 && !n.klaar; k++) { b = (await haal(n.id, wie(n))).beeld; n = await ok("POST", `partijen/${n.id}/zet`, wie(n), { zet: { soort: "zet", v: b.vrij[(k * 5) % b.vrij.length] } }); }
  assert(n.klaar, "Negenbord loopt af"); assert.equal(n.uitslag.length, 2);
  // Kamertje verhuren: wie een kamertje dichtmaakt, mag door
  let k = await ok("POST", "partijen", A, { spel: "kamertje", spelers: [ids.Noor] });
  for (const l of [0, 30, 31]) { const voor = wie(k); k = await ok("POST", `partijen/${k.id}/zet`, voor, { zet: { soort: "zet", l } }); assert.notEqual(wie(k), voor); }
  { const voor = wie(k); k = await ok("POST", `partijen/${k.id}/zet`, voor, { zet: { soort: "zet", l: 5 } }); assert.equal(wie(k), voor, "kamertje dicht, nog een keer"); assert.equal((await haal(k.id, A)).beeld.kamers[0] !== null, true); }
  assert.equal((await roep("POST", `partijen/${k.id}/zet`, wie(k), { zet: { soort: "zet", l: 5 } })).s, 400, "die lijn staat er al");
  for (let i = 0; i < 100 && !k.klaar; i++) { const st = (await haal(k.id, wie(k))).beeld, vrij = st.strepen.flatMap((x, j) => (x === null ? [j] : [])); k = await ok("POST", `partijen/${k.id}/zet`, wie(k), { zet: { soort: "zet", l: vrij[(i * 7) % vrij.length] } }); }
  assert(k.klaar); assert.equal(k.uitslag.reduce((t, x) => t + x.score, 0), 25, "alle 25 kamertjes verdeeld");
  // Letterbak: allebei woorden zoeken, gedeelde woorden tellen niet
  const { readFileSync } = await import("node:fs");
  const lijst = readFileSync("data/woorden.txt", "utf8").split("\n").filter((w) => /^[a-z]{3,6}$/.test(w));
  let l = await ok("POST", "partijen", A, { spel: "letterbak", spelers: [ids.Noor] });
  const letters = (await haal(l.id, A)).beeld.letters;
  const buren = (i, j) => i !== j && Math.abs(Math.floor(i / 4) - Math.floor(j / 4)) <= 1 && Math.abs((i % 4) - (j % 4)) <= 1;
  const ligt = (w) => { const zoek = (pad, q) => q === w.length || letters.some((x, i) => x === w[q] && !pad.includes(i) && (!pad.length || buren(pad.at(-1), i)) && zoek([...pad, i], q + 1)); return zoek([], 0); };
  const gevonden = lijst.filter(ligt).slice(0, 3);
  assert(gevonden.length >= 2, "er liggen woorden in de letterbak");
  assert.match((await roep("POST", `partijen/${l.id}/zet`, A, { zet: { soort: "woord", w: gevonden[0] } })).j.fout, /niet begonnen/);
  await ok("POST", `partijen/${l.id}/zet`, A, { zet: { soort: "start" } });
  for (const w of gevonden.slice(0, 2)) await ok("POST", `partijen/${l.id}/zet`, A, { zet: { soort: "woord", w } });
  assert.match((await roep("POST", `partijen/${l.id}/zet`, A, { zet: { soort: "woord", w: gevonden[0] } })).j.fout, /al/);
  assert.equal((await roep("POST", `partijen/${l.id}/zet`, A, { zet: { soort: "woord", w: "qqqq" } })).s, 400);
  assert.equal((await haal(l.id, H)).beeld.zijn, null, "nog niets van de ander te zien");
  await ok("POST", `partijen/${l.id}/zet`, A, { zet: { soort: "klaar" } });
  await ok("POST", `partijen/${l.id}/zet`, H, { zet: { soort: "start" } });
  await ok("POST", `partijen/${l.id}/zet`, H, { zet: { soort: "woord", w: gevonden[0] } });
  l = await ok("POST", `partijen/${l.id}/zet`, H, { zet: { soort: "klaar" } });
  assert(l.klaar); const waarde = (w) => (w.length <= 4 ? 1 : w.length === 5 ? 2 : w.length === 6 ? 3 : 5);
  assert.deepEqual(Object.fromEntries(l.uitslag.map((x) => [x.speler, x.score])), { [wieA]: waarde(gevonden[1]), [ids.Noor]: 0 });
  // Lijntje: een lijn door alle vakken
  const d = await ok("POST", "dag/lijntje/begin", A);
  const p = d.puzzel; assert.equal(p.oplossing.length, p.n * p.n);
  assert.match((await roep("POST", "dag/lijntje/zetten", A, { dag: d.dag, zetten: [{ t: "p", pad: p.oplossing.slice(0, -1) }] })).j.fout, /alle vakken/);
  assert.match((await roep("POST", "dag/lijntje/zetten", A, { dag: d.dag, zetten: [{ t: "p", pad: [...p.oplossing].reverse() }] })).j.fout, /begint bij 1/);
  const af = await ok("POST", "dag/lijntje/zetten", A, { dag: d.dag, zetten: [{ t: "h" }, { t: "p", pad: p.oplossing }] });
  assert.deepEqual([af.klaar, af.punten, af.samenvatting], [true, 85, "1 hint"]); }
// Zoek de verschillen: raak, mis, hint, levens; en de meldknop
{ const d = await ok("POST", "dag/verschillen/begin", A), pl = d.puzzel.plekken, mid = (b) => ({ t: "tik", x: b.x + b.w / 2, y: b.y + b.h / 2 });
  assert.equal(pl.length, 5); assert.match(d.puzzel.beelden[1], /^\/beeld\/v\/.+\/1\.jpg$/);
  const vrij = [[0.01, 0.01], [0.99, 0.01], [0.01, 0.99], [0.99, 0.99]].map(([x, y]) => ({ t: "tik", x, y })).filter((z) => !pl.some((b) => z.x >= b.x - 0.03 && z.x <= b.x + b.w + 0.03 && z.y >= b.y - 0.03 && z.y <= b.y + b.h + 0.03));
  let r = await ok("POST", "dag/verschillen/zetten", A, { dag: d.dag, zetten: [mid(pl[0]), mid(pl[0]), { t: "hint" }] });
  assert.equal(r.klaar, false);
  r = await ok("POST", "dag/verschillen/zetten", A, { dag: d.dag, zetten: [mid(pl[0]), mid(pl[0]), { t: "hint" }, ...pl.slice(1).map(mid)] });
  assert.deepEqual([r.klaar, r.gewonnen, r.punten], [true, true, 75], "twee keer dezelfde plek telt als mis"); assert.match(r.samenvatting, /5 van 5 gevonden, 1 keer mis, 1 hint/);
  const h = await ok("POST", "dag/verschillen/begin", H);
  r = await ok("POST", "dag/verschillen/zetten", H, { dag: h.dag, zetten: [vrij[0], vrij[0], vrij[0]] });
  assert.deepEqual([r.klaar, r.gewonnen, r.punten], [true, false, 0], "drie keer mis");
  assert.equal((await ok("POST", "dag/verschillen/zetten", H, { dag: h.dag, zetten: [vrij[0], vrij[0], vrij[0], mid(pl[0])] })).punten, 0, "na drie keer mis telt niets meer");
  await ok("POST", "dag/verschillen/meld", A, { dag: d.dag }); await ok("POST", "dag/verschillen/meld", A, { dag: d.dag });
  const { default: pg } = await import("pg"); const db = new pg.Client(process.env.SPELKAST_DATABASE_URL); await db.connect();
  assert.equal((await db.query("select count(*)::int as n from puzzelmeldingen where spel = 'verschillen'")).rows[0].n, 1, "een melding per speler"); await db.end(); }
// Wanneer was dit?: vijf foto's, punten naar hoe dichtbij
{ const d = await ok("POST", "dag/jaartal/begin", A), f = d.puzzel.fotos;
  assert.equal(f.length, 5); assert.match(f[0].beeld, /^\/beeld\/j\/.+\.jpg$/);
  assert.match((await roep("POST", "dag/jaartal/zetten", A, { dag: d.dag, zetten: [1700] })).j.fout, /tussen 1850 en 2000/);
  const r = await ok("POST", "dag/jaartal/zetten", A, { dag: d.dag, zetten: f.map((x, i) => x.jaar + (i ? 12 : 0)) });
  assert.deepEqual([r.klaar, r.gewonnen, r.punten], [true, true, Math.round((100 + 4 * Math.round(100 * Math.exp(-1))) / 5)]); }
// Raad het geluid: vijf geluiden, vier keuzes, snelheid telt een beetje mee
{ const d = await ok("POST", "dag/geluid/begin", A), g = d.puzzel.geluiden;
  assert.equal(g.length, 5); assert.ok(g.every((x) => x.opties.length === 4 && x.opties.includes(x.opties[x.goed]) && new Set(x.opties).size === 4));
  assert.match(g[0].bestand, /^\/geluiden\/[a-z0-9-]+\.mp3$/);
  assert.match((await roep("POST", "dag/geluid/zetten", A, { dag: d.dag, zetten: [{ keuze: 7, ms: 100 }] })).j.fout, /vier antwoorden/);
  const r = await ok("POST", "dag/geluid/zetten", A, { dag: d.dag, zetten: g.map((x, i) => ({ keuze: i === 4 ? (x.goed + 1) % 4 : x.goed, ms: [1000, 12000, 30000, 2000, 500][i] })) });
  assert.deepEqual([r.klaar, r.gewonnen, r.punten, r.samenvatting], [true, true, 20 + 18 + 15 + 20, "4 van 5 goed"]); }
// Vlaggenroof: opstellen, verborgen stukken, gevechten en de vlag
{ let v = await ok("POST", "partijen", A, { spel: "vlaggenroof", spelers: [ids.Noor] });
  const sp = (await ok("GET", `partijen/${v.id}`, A)).beeld.spelers, tok = (zij) => (sp[zij] === ids.Noor ? H : A);
  const zet = (zij, z) => ok("POST", `partijen/${v.id}/zet`, tok(zij), { zet: z }), mag = (zij, z) => roep("POST", `partijen/${v.id}/zet`, tok(zij), { zet: z });
  const kijk = async (zij) => (await ok("GET", `partijen/${v.id}`, tok(zij))).beeld;
  assert.match((await mag(0, { soort: "opstelling", plek: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] })).j.fout, /eigen twee rijen/);
  await zet(0, { soort: "opstelling", plek: [56, 57, 58, 59, 49, 50, 51, 52, 53, 54, 55, 48] });
  assert.match((await mag(0, { soort: "zet", van: 49, naar: 41 })).j.fout, /allebei klaar/);
  assert.equal((await kijk(1)).stukken.length, 0, "opstelling van de ander is geheim");
  await zet(1, { soort: "opstelling", plek: [0, 1, 2, 3, 8, 9, 10, 11, 12, 13, 14, 15] });
  let b = await kijk(1);
  assert.equal(b.stukken.length, 24); assert(b.stukken.filter((x) => x.zij === 0).every((x) => x.r === null), "rang van de ander verborgen");
  await zet(0, { soort: "zet", van: 49, naar: 9 }); // verkenner tegen verkenner: allebei weg
  b = await kijk(0); assert.equal(b.weg.length, 2); assert.equal(b.open, null);
  await zet(1, { soort: "zet", van: 8, naar: 48 }); // verkenner valt de maarschalk aan en verliest
  for (const zij of [0, 1]) assert.deepEqual((await kijk(zij)).open, { v: 48, r: 10 });
  assert.match((await mag(1, { soort: "zet", van: 10, naar: 18 })).j.fout, /niet aan de beurt/);
  await zet(0, { soort: "zet", van: 48, naar: 40 });
  b = await kijk(1); assert.equal(b.open, null); assert.equal(b.stukken.find((x) => x.v === 40).r, null, "weer verborgen");
  assert.match((await mag(0, { soort: "zet", van: 50, naar: 42 })).j.fout, /niet aan de beurt/);
  const heen = [18, 10];
  for (let i = 0; i < 5; i++) {
    await zet(1, { soort: "zet", van: heen[(i + 1) % 2], naar: heen[i % 2] });
    if (!i) { assert.match((await mag(0, { soort: "zet", van: 56, naar: 48 })).j.fout, /mag niet/, "de vlag staat stil"); assert.match((await mag(0, { soort: "zet", van: 52, naar: 36 })).j.fout, /mag niet/, "een mineur zet een stap"); }
    v = await zet(0, { soort: "zet", van: 40 - i * 8, naar: 32 - i * 8 });
  }
  assert(v.klaar, "vlag veroverd"); assert.equal(v.uitslag[0].speler, sp[0]);
  b = await kijk(1); assert.equal(b.einde.hoe, "de vlag is veroverd"); assert(b.stukken.every((x) => x.r !== null), "na afloop alles open"); }
// Nieuwe spelers: eerst de kennismaking, en na een maand alleen tellen de puzzels niet meer mee voor de reeks
{ const { createRequire } = await import("node:module"), pg = createRequire(import.meta.url)("pg"), c = new pg.Client(process.env.SPELKAST_DATABASE_URL ?? "postgres://sk:sk@localhost:5432/sktest"); await c.connect();
  const n = await login("nieuw@test.nl"), N = (await ok("POST", "inlog/code", null, { email: "nieuw@test.nl", code: n.code })).token;
  let t = await ok("GET", "thuis", N);
  assert.equal(t.welkom, false); assert.equal(t.alleen, 30); assert.deepEqual(t.kamers, []);
  t = await ok("POST", "kamers", N, { naam: "Mijn kamer" }); assert.equal(t.welkom, false, "na de kamer nog uitnodigen");
  t = await ok("POST", "welkom", N); assert.equal(t.welkom, true);
  await c.query("update leden set gemaakt = now() - interval '10 days' where id = $1", [t.ik.id]);
  assert.equal((await ok("GET", "thuis", N)).alleen, 20);
  await c.query("update leden set gemaakt = now() - interval '40 days' where id = $1", [t.ik.id]);
  assert.equal((await ok("GET", "thuis", N)).alleen, 0);
  const dag = (await ok("GET", "thuis", N)).dag;
  await c.query("insert into dagspellen (lid_id, spel, dag, klaar, gewonnen, punten, ms, zetten, solo) values ($1, 'sudoku', $2, true, true, 80, 60000, '[]', true)", [t.ik.id, dag]);
  assert.equal((await ok("GET", "thuis", N)).reeks, 0, "alleen gespeeld telt niet mee");
  // Wie meedoet met een uitnodiging, is niet meer alleen en slaat de kennismaking over
  const m = await login("mee@test.nl"), Mee = (await ok("POST", "inlog/code", null, { email: "mee@test.nl", code: m.code })).token;
  const mijn = (await ok("GET", "thuis", N)).kamers[0];
  t = await ok("POST", "kamers/meedoen", Mee, { code: mijn.code });
  assert.equal(t.welkom, true); assert.equal(t.alleen, null);
  assert.equal((await ok("GET", "thuis", N)).alleen, null, "nu zit er iemand bij");
  await c.end(); }
{ const weg = H; await ok("POST", "profiel", weg, { naam: "Wegwezen", kleur: 2 });
  assert.equal((await roep("POST", "account/verwijder", weg, {})).s, 400);
  await ok("POST", "account/verwijder", weg, { zeker: true });
  assert.equal((await roep("GET", "thuis", weg)).s, 401, "sessie is weg");
  assert(!(await ok("GET", "thuis", A)).leden.some((x) => x.naam === "Wegwezen")); }
// Te vaak een verkeerde code: daarna even niet meer, ook niet met de goede code. Met de link lukt het wel.
{ const r = await login("lotte@test.nl"); let s = 0;
  for (let i = 0; i < 20 && s !== 429; i++) s = (await roep("POST", "inlog/code", null, { email: "lotte@test.nl", code: r.code === "000000" ? "111111" : "000000" })).s;
  assert.equal(s, 429); assert.equal((await roep("POST", "inlog/code", null, { email: "lotte@test.nl", code: r.code })).s, 429, "grens per internetadres");
  assert.equal((await roep("POST", "inlog/link", null, { t: r.link })).s, 200, "de link werkt nog"); }
// Aanmelden vanaf een internetadres: een kwartier ertussen, en een nieuwe code voor hetzelfde adres mag gewoon.
{ const { createRequire } = await import("node:module"), pg = createRequire(import.meta.url)("pg"), c = new pg.Client(process.env.SPELKAST_DATABASE_URL ?? "postgres://sk:sk@localhost:5432/sktest"); await c.connect();
  await c.query("delete from inlogcodes where lid_id in (select id from leden where not bevestigd)");
  const vraag = async (email, ip) => (await fetch(`${B}/api/inlog/vraag`, { method: "POST", headers: { "content-type": "application/json", "x-forwarded-for": ip }, body: JSON.stringify({ email }) })).status;
  assert.equal(await vraag("een@test.nl", "10.0.0.1"), 200);
  assert.equal(await vraag("een@test.nl", "10.0.0.1"), 200, "nog een code voor hetzelfde adres");
  assert.equal(await vraag("twee@test.nl", "10.0.0.1"), 429, "een kwartier wachten");
  assert.equal(await vraag("twee@test.nl", "10.0.0.2"), 200, "ander internetadres");
  await c.query("update aanmeldingen set gemaakt = gemaakt - interval '16 minutes' where ip = '10.0.0.1'");
  assert.equal(await vraag("drie@test.nl", "10.0.0.1"), 200, "na een kwartier wel");
  await c.query("insert into aanmeldingen (ip, email, gemaakt) values ('10.0.0.3', 'a', now() - interval '50 minutes'), ('10.0.0.3', 'b', now() - interval '40 minutes'), ('10.0.0.3', 'c', now() - interval '30 minutes'), ('10.0.0.3', 'd', now() - interval '20 minutes')");
  assert.equal(await vraag("vijf@test.nl", "10.0.0.3"), 429, "hooguit vier per uur");
  assert.equal(await vraag("sam@test.nl", "10.0.0.1"), 200, "bestaande spelers hebben er geen last van");
  await c.end(); }
// De avondronde zonder de geheime sleutel doet niets
assert.equal((await fetch(`${B}/api/avond`)).status, 401, "avond zonder sleutel");
assert.equal((await fetch(`${B}/api/avond`, { headers: { authorization: "Bearer testgeheim" } })).status, 200, "avond met sleutel");
console.log("server: alles goed");
