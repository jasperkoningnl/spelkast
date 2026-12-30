// Loopt met een nagebootste iPhone (WebKit) door de webversie. Nodig: tests/seed.mjs en Playwright.
//   PW=/pad/naar/playwright/index.mjs node tests/web.mjs [donker]
import { readFileSync } from "node:fs";
import assert from "node:assert";
process.on("uncaughtException", async (e) => { console.log(e.message.slice(0, 500), e.stack.split("\n").filter((x) => x.includes("web.mjs"))); await p.screenshot({ path: "/tmp/w/fout.png" }).catch(() => {}); process.exit(1); });
const { webkit, chromium, devices } = await import(process.env.PW || "playwright");
const B = "http://localhost:3900", donker = process.argv[2] === "donker", MAP = `/tmp/w/${donker ? "d-" : ""}`;
const b = await (process.env.WEBKIT ? webkit : chromium).launch(); // WebKit loopt niet overal
const c = await b.newContext({ ...devices["iPhone 13"], colorScheme: donker ? "dark" : "light" });
const p = await c.newPage();
p.setDefaultTimeout(9000);
const fouten = [];
p.on("pageerror", (e) => fouten.push(String(e)));
p.on("crash", () => { console.log("pagina gecrasht"); process.exit(1); });
p.on("console", (m) => m.type() === "error" && !/webpush|401|400/.test(m.text() + m.location().url) && fouten.push(m.text()));
const kiek = async (n) => { await p.waitForTimeout(450); await p.screenshot({ path: `${MAP}${n}.png` }); };
const knop = (n, exact = true) => p.getByRole("button", { name: n, exact });
const code = (mail) => readFileSync("/tmp/server.log", "utf8").split("\n").filter((x) => x.startsWith(`TESTMAIL ${mail}`)).pop().split(" ")[2];
const api = async (tok, m, pad, l) => (await fetch(`${B}/api/${pad}`, { method: m, headers: { "content-type": "application/json", ...(tok ? { authorization: `Bearer ${tok}` } : {}) }, body: l && JSON.stringify(l) })).json();
const inlog = async (mail) => { await api(null, "POST", "inlog/vraag", { email: mail }); await new Promise((k) => setTimeout(k, 150)); return (await api(null, "POST", "inlog/code", { email: mail, code: code(mail) })).token; };

await p.goto(B); await kiek("00-voor");
await p.goto(`${B}/inloggen?t=abc`); await kiek("01-maillink");
await p.goto(`${B}/spelen`); await kiek("02-beginscherm");
await knop("Liever in de browser spelen").click();
await p.getByLabel("Je e-mailadres").fill("sam@test.nl");
await knop("Stuur mij een inlogcode").click();
await p.getByLabel("Code van zes cijfers").waitFor(); await kiek("03-code");
await p.reload(); // iOS sluit de app soms als je naar de mail gaat
await knop("Liever in de browser spelen").click();
await p.getByLabel("Code van zes cijfers").pressSequentially(code("sam@test.nl"));
await knop("Koninklijke Loge, kies een andere kamer").waitFor();
// Bekers uit de afgelopen weken: een voor een in de kast
await p.locator(".bekermelding").waitFor(); await kiek("05-beker");
for (let n = 0; await p.locator(".bekermelding").count(); n++) { if (n > 30) throw new Error("bekers blijven komen"); await knop("Zet in de kast").click(); await p.waitForTimeout(250); }
await kiek("04-vandaag");
const A = await p.evaluate(() => localStorage.getItem("token"));
const terug = () => knop("Terug").click();

// Woordle
await knop("Woordje", false).click(); await kiek("10-voorkant");
await knop("Begin").click(); await knop("Raad").waitFor();
const pz = {}, M = await inlog("daan@test.nl"); // de puzzels opvragen als een ander, dan blijft de klok van Sam onaangeroerd
for (const s of ["woordle", "verbanden", "strengen", "top5", "prikker", "kroontjes", "sudoku", "dader", "lijntje", "verschillen"]) pz[s] = (await api(M, "POST", `dag/${s}/begin`)).puzzel;
const typ = async (w) => { for (const l of w) await knop(l).click(); await knop("Raad").click(); };
await typ("qqqqq"); await p.getByText("QQQQQ staat niet").waitFor();
for (let i = 0; i < 5; i++) await knop("Wis letter").click();
for (const w of ["regen", "stoel"].filter((w) => w !== pz.woordle.antwoord)) { await typ(w); await p.waitForTimeout(1200); }
// losse vakjes: eerst het vierde en het tweede, dan de rest; daarna eentje verbeteren
{ const a = pz.woordle.antwoord, vk = (i) => p.locator("button.vak").nth(i);
  await vk(3).click(); await knop(a[3]).click(); await vk(1).click(); await knop(a[1]).click(); await kiek("11-woordle");
  await knop("Raad").click(); await p.getByText("Een woord heeft vijf letters").waitFor();
  // wissen pakt de laatst getypte letter, niet de letter die je alvast had ingevuld
  await knop(a[0]).click(); await knop("Wis letter").click(); assert.equal((await p.locator("button.vak").allTextContents()).join("-"), `-${a[1]}--${a[3]}-`);
  await knop(a[0]).click(); await knop(a[2]).click(); await knop(a[4]).click(); await knop("Wis letter").click(); await knop(a[4]).click();
  await vk(2).click(); await knop("q").click(); await vk(2).click(); await knop("Wis letter").click(); await knop(a[2]).click();
  assert.equal((await p.locator("button.vak").allTextContents()).join(""), a); await knop("Raad").click(); }
await p.getByText("Opgelost").waitFor(); await kiek("12-woordle-af"); await terug();

// Verbanden, met een fout
await knop("Verbanden", false).click(); await knop("Begin").click();
const g = pz.verbanden.groepen.map((x) => x.woorden);
const vier = async (w) => { for (const x of w) await p.getByRole("checkbox", { name: x, exact: true }).click(); };
await vier([...g[0].slice(0, 3), g[1][0]]); await kiek("20-verbanden"); await knop("Controleer").click(); await p.getByText("Bijna, eentje").waitFor();
await knop("Keuze wissen").click();
for (const w of g) { await vier(w); await knop("Controleer").click(); await p.waitForTimeout(150); }
await p.getByText("Opgelost").waitFor(); await kiek("21-verbanden-af"); await terug();

// Strengen: slepen, tikken en een hint
await knop("Strengen", false).click(); await knop("Begin").click();
const r = p.locator("[data-raster]"); await r.waitFor();
const bak = await r.boundingBox();
const plek = (i) => [bak.x + ((i % 6) + 0.5) * bak.width / 6, bak.y + (Math.floor(i / 6) + 0.5) * bak.height / 8];
const sleepWoord = async (cellen, foto) => { await p.mouse.move(...plek(cellen[0])); await p.mouse.down(); for (const i of cellen.slice(1)) await p.mouse.move(...plek(i), { steps: 6 }); if (foto) await kiek(foto); await p.mouse.up(); };
const [w0, w1, ...rest] = pz.strengen.woorden;
await sleepWoord(w0.cellen, "30-strengen"); await p.getByText(`1 van ${pz.strengen.woorden.length}`).waitFor();
for (const i of w1.cellen) await p.mouse.click(...plek(i));
await knop("Invoeren").click(); await p.getByText(`2 van ${pz.strengen.woorden.length}`).waitFor();
for (const w of rest) { await sleepWoord(w.cellen); await p.waitForTimeout(120); }
await p.getByText("Opgelost").waitFor(); await kiek("31-strengen-af"); await terug();

// Top 5
await knop("Top 5", false).click(); await knop("Begin").click();
const t5 = pz.top5.top.map((o) => o.naam), mis = [t5[1], t5[0], t5[2], pz.top5.buiten[0].naam, t5[4]];
for (const n of mis) await p.locator(".opties").getByRole("button", { name: n, exact: true }).click();
await knop("Controleer (5 over)").click(); await kiek("40-top5");
await p.locator(".opties").getByRole("button", { name: t5[1], exact: true }).click(); await p.locator(".opties").getByRole("button", { name: t5[0], exact: true }).click();
await knop("Omlaag").first().click(); await p.locator(".opties").getByRole("button", { name: t5[3], exact: true }).click();
await knop("Controleer (4 over)").click(); await p.getByText("Opgelost").waitFor(); await kiek("41-top5-af"); await terug();

// Prikker: tikken, vergroten, schuiven
await knop("Prikker", false).click(); await kiek("42-prik-voor"); await knop("Begin").click();
const kaart = p.locator("[data-kaart]"); await kaart.waitFor(); await kaart.locator("svg[role=img]").waitFor();
for (let i = 0; i < 5; i++) {
  await p.getByText(`${i + 1} van 5`).waitFor(); await p.waitForTimeout(150);
  const q = await kaart.boundingBox();
  if (i === 1) { await knop("Vergroot").click(); await p.mouse.move(q.x + 150, q.y + 150); await p.mouse.down(); await p.mouse.move(q.x + 90, q.y + 190, { steps: 5 }); await p.mouse.up(); assert(!(await knop("Prik hier").isDisabled()), "het vizier kan altijd prikken"); }
  await p.mouse.click(q.x + q.width * (0.4 + i * 0.05), q.y + q.height * 0.5); await p.waitForTimeout(350); if (i < 2) await kiek(`43-prik${i}`);
  await knop("Prik hier").click(); await p.getByText(/van 100\./).waitFor(); if (i < 2) await kiek(`44-prikna${i}`);
  await knop(i < 4 ? "Volgende plaats" : "Bekijk je resultaat").click();
}
await p.getByText(/Goed geprikt|Ver ernaast/).waitFor(); await kiek("45-prik-af"); await p.locator(".schuif").evaluate((e) => e.scrollTo(0, 9999)); await kiek("46-prik-lijst"); await terug();

// Kroontjes: tikken, slepen, een hint en herladen
await knop("Kroontjes", false).click(); await knop("Begin").click();
const kb = p.locator("[data-kroon]"); await kb.waitFor();
const kn = pz.kroontjes.n, ko = pz.kroontjes.oplossing;
const kv = async (r, c) => { const q = await kb.boundingBox(); return [q.x + ((c + 0.5) * q.width) / kn, q.y + ((r + 0.5) * q.height) / kn]; };
await p.mouse.move(...(await kv(kn - 1, 0))); await p.mouse.down(); await p.mouse.move(...(await kv(kn - 1, 3)), { steps: 8 }); await p.mouse.up();
assert.equal(await kb.getByRole("button", { name: /kruisje/ }).count(), 4, "slepen zet kruisjes");
await knop("Ongedaan maken").click(); assert.equal(await kb.getByRole("button", { name: /kruisje/ }).count(), 0);
const kroon = async (r, c) => { const v = await kv(r, c); await p.mouse.click(...v); await p.mouse.click(...v); };
await kroon(1, ko[1]); await kroon(3, ko[1]); await kiek("47-kroon");
await knop("Ongedaan maken").click(); await knop("Ongedaan maken").click();
await p.reload(); await kb.waitFor(); assert.equal(await kb.getByRole("button", { name: /kroon$/ }).count(), 1, "bord blijft bewaard");
await knop("Hint", false).click();
for (let r = 2; r < kn; r++) await kroon(r, ko[r]);
await p.getByText("Opgelost").waitFor(); await kiek("48-kroon-af"); await terug();

// Sudoku: notities, een fout, een hint en herladen
await knop("Sudoku", false).click(); await kiek("49-sudoku-voor"); await knop("Begin").click();
const sv = (i) => p.locator("[data-sudoku] > button").nth(i), sud = pz.sudoku, leeg = sud.gegeven.flatMap((c, i) => (c ? [] : [i]));
await sv(leeg[0]).waitFor(); await knop("Notities").click(); await sv(leeg[1]).click(); for (const c of [1, 5, 9]) await p.locator(".cijfers button").nth(c - 1).click(); await knop("Notities").click();
const verkeerd = sud.gegeven.slice(Math.floor(leeg[0] / 9) * 9, Math.floor(leeg[0] / 9) * 9 + 9).find(Boolean);
await sv(leeg[0]).click(); await p.locator(".cijfers button").nth(verkeerd - 1).click(); await p.getByText("staan dubbel").waitFor(); await kiek("49-sudoku-fout");
await knop("Begin opnieuw").click(); assert.equal((await sv(leeg[0]).textContent()).trim(), ""); await knop("Ongedaan maken").click();
await knop("Haal fouten weg").click(); await p.getByText("1 fout weggehaald").waitFor(); assert.equal((await sv(leeg[0]).textContent()).trim(), ""); await knop("Hint").click();
await p.reload(); await sv(leeg[1]).waitFor(); assert.equal((await sv(leeg[0]).textContent()).trim(), String(sud.oplossing[leeg[0]]), "hint blijft staan");
for (const i of leeg.slice(1)) { await sv(i).click(); await p.locator(".cijfers button").nth(sud.oplossing[i] - 1).click(); }
await p.getByText("Opgelost").waitFor(); await kiek("49-sudoku-af"); await terug();

// De Dader: iemand neerzetten, valse beschuldiging, hint, oplossen
await knop("De Dader", false).click(); await knop("Begin").click();
const dv = (i) => p.locator("[data-dader] > button").nth(i), zaak = pz.dader, wieIs = (q) => p.locator(".verdachten button").nth(q);
await dv(0).waitFor(); await kiek("49-dader");
await wieIs(0).click(); await dv(zaak.plek[0]).click(); await kiek("49-dader-een");
await knop("Hint").click();
for (let q = 2; q < zaak.n; q++) { await wieIs(q).click(); await dv(zaak.plek[q]).click(); }
await kiek("49-dader-vol"); await knop("Los op").click(); await p.getByText(/Opgelost|Zaak opgelost/).first().waitFor(); await kiek("49-dader-af"); await terug();

// Scrabble met slepen
await knop("Samen", false).last().click(); await kiek("50-samen");
await knop("Woordbouwer", false).first().click(); await p.getByRole("radio", { name: "Noor" }).click(); await kiek("51-nieuw"); await knop("Start Woordbouwer").click();
await p.locator(".bord").waitFor();
const H = await inlog("noor@test.nl");
let id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "scrabble").id;
const woorden = new Set(readFileSync("data/woorden.txt", "utf8").split("\n"));
const zoek = (rek) => { let best = ""; const probeer = (w, over) => { if (w.length > best.length && w.length > 1 && woorden.has(w.toLowerCase())) best = w; if (w.length < 5) over.forEach((l, i) => l !== "_" && probeer(w + l, over.filter((_, j) => j !== i))); }; probeer("", rek); return best; };
let st = await api(A, "GET", `partijen/${id}`);
const wie = { [(await api(A, "GET", "thuis")).ik.id]: A, [(await api(H, "GET", "thuis")).ik.id]: H };
if (wie[st.aanZet[0]] === H) {
  const w = zoek((await api(H, "GET", `partijen/${id}`)).beeld.rek);
  await api(H, "POST", `partijen/${id}/zet`, { zet: w ? { soort: "leg", tegels: [...w].map((letter, k) => ({ i: 112 + k, letter, blanco: false })) } : { soort: "pas" } });
  await p.getByText(/Noor: /).first().waitFor({ timeout: 12000 });
  st = await api(A, "GET", `partijen/${id}`);
}
// sleep de eerste letter, tik de tweede
const vak = async (i) => { const v = await p.locator(`[data-i="${i}"]`).boundingBox(); return [v.x + v.width / 2, v.y + v.height / 2]; };
const steen = async (i) => { const v = await p.locator(".rek button").nth(i).boundingBox(); return [v.x + v.width / 2, v.y + v.height / 2]; };
await p.mouse.move(...(await steen(0))); await p.mouse.down(); await p.mouse.move(...(await vak(110)), { steps: 8 }); await kiek("52-slepen"); await p.mouse.up();
if (st.beeld.rek[0] === "_") await knop("E").click();
await p.locator('[data-i="110"].nieuw').waitFor();
await p.locator(".rek button").nth(1).click(); await p.locator('[data-i="95"]').click();
if (st.beeld.rek[1] === "_") await knop("E").click();
await p.locator('[data-i="95"].nieuw').waitFor();
// versleep een gelegde letter op het bord, en eentje terug naar het rek
await p.mouse.move(...(await vak(95))); await p.mouse.down(); await p.mouse.move(...(await vak(80)), { steps: 6 }); await p.waitForTimeout(250); await p.mouse.up(); await p.waitForTimeout(250);
await p.locator('[data-i="80"].nieuw').waitFor(); assert.equal(await p.locator('.bord .nieuw').count(), 2, "de letter is verplaatst");
await p.mouse.move(...(await vak(80))); await p.mouse.down(); await p.mouse.move(...(await steen(3)), { steps: 10 }); await p.waitForTimeout(250); await p.mouse.up(); await p.waitForTimeout(400);
assert.equal(await p.locator('.bord .nieuw').count(), 1, "de letter ligt weer op het rek"); assert.equal(await p.locator('.rek button').nth(3).getAttribute("aria-label"), st.beeld.rek[1] === "_" ? "Blanco" : `Letter ${st.beeld.rek[1]}`);
await knop("Vergroot").click(); await kiek("53-vergroot"); await knop("Hele bord").click();
await knop("Letters terug").click(); assert.equal(await p.locator(".bord .nieuw").count(), 0);
if (!st.beeld.bord.some(Boolean) && zoek(st.beeld.rek)) {
  const w = zoek(st.beeld.rek);
  for (const [k, l] of [...w].entries()) { await p.locator(".rek").getByRole("button", { name: `Letter ${l}`, exact: true }).first().click(); await p.locator(`[data-i="${112 + k}"]`).click(); }
  await kiek("54-woord"); await knop(`Leg ${w}`, false).click();
} else { await kiek("55-acties"); await knop("Pas").click(); await knop("Overslaan").click(); }
await knop("Wacht op Noor").waitFor(); await kiek("56-wacht"); await knop("Alle zetten").click(); await p.locator(".verloop").waitFor(); await kiek("57-zetten"); await knop("Sluiten").click();
if (!(await p.locator(".bord .steen").count())) console.log("let op: leeg bord");
await terug();

// Quiz
await knop("Daag uit").click(); await p.getByRole("radio", { name: "Quiz" }).click(); await p.getByRole("radio", { name: "Noor" }).click(); await knop("Start Quiz").click();
await p.getByText("Tien vragen, twintig").waitFor(); await kiek("60-quiz");
await knop("Begin").click();
for (let i = 0; i < 10; i++) {
  await p.getByText(`Vraag ${i + 1} van 10`).waitFor(); if (i === 0) await kiek("61-vraag");
  await p.locator(".antwoorden button").nth(i % 4).click();
  await p.getByRole("button", { name: /Volgende vraag|Bekijk je resultaat/ }).waitFor(); if (i < 2) await kiek(`62-antwoord${i}`);
  await p.getByRole("button", { name: /Volgende vraag|Bekijk je resultaat/ }).click();
}
await p.getByText("Nog niet klaar: Noor").waitFor(); await kiek("63-overzicht");
id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "quiz").id;
for (let nr = 0; nr < 10; nr++) { await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "volgende" } }); await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "antwoord", nr, keuze: 0 } }); }
await terug(); await knop("Quiz met Noor", false).first().click(); await p.getByText(/gewonnen|Gelijkspel/).first().waitFor(); await kiek("64-quiz-af");
await p.goBack(); await p.getByText("Speel om de beurt").waitFor();

// Zeeslag: opstellen, draaien, schieten
await knop("Daag uit").click(); await p.getByRole("radio", { name: "Zeeslag" }).click(); await kiek("80-nieuw"); await p.getByRole("radio", { name: "Noor" }).click(); await knop("Start Zeeslag").click();
const zo = p.locator("[data-zee=opstel]"); await zo.waitFor(); await kiek("81-opstel"); await knop("Schud").click();
{ const q = await zo.boundingBox(); for (let i = 0; i < 100; i += 7) await p.mouse.click(q.x + ((i % 10) + 0.5) * q.width / 10, q.y + (Math.floor(i / 10) + 0.5) * q.height / 10); await p.mouse.move(q.x + 20, q.y + 20); await p.mouse.down(); await p.mouse.move(q.x + 200, q.y + 200, { steps: 6 }); await p.mouse.up(); }
await kiek("82-opstel"); await knop("Klaar").click(); await p.getByText("Wacht tot Noor").waitFor();
id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "zeeslag").id;
const vloot = [[0, 1, 2, 3, 4], [10, 11, 12, 13], [20, 21, 22], [30, 31, 32], [98, 99]], vl = [98, 99, ...vloot.flat().slice(0, 15), 60, 61, 62];
let zs = await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "vloot", schepen: vloot } }), hs = 0, js = 0;
await terug(); await knop("Zeeslag met Noor", false).first().click(); await p.locator("[data-zee=ander]").waitFor();
for (let q = 0; !zs.klaar; q++) {
  zs = await api(H, "GET", `partijen/${id}`);
  if (zs.klaar) break;
  const n = zs.beeld.schoten;
  if (zs.aanZet[0] !== zs.beeld.ander) { zs = await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "vuur", cellen: Array.from({ length: n }, () => hs++) } }); await terug(); await knop("Zeeslag met Noor", false).first().click(); }
  else {
    for (const i of vl.slice(js, js + n)) await p.locator(".zeevakken button").nth(i).click();
    js += n; if (js === 5 || js === 6) await kiek("83-richten");
    await knop(`Vuur (${n} van ${n})`).click(); await p.waitForTimeout(400); if (js === 8 || js === 9) { await kiek("84-zee"); await knop("Jouw vloot", false).click(); await kiek("84-vloot"); await knop("Sluiten").click(); }
  }
}
await p.getByText("Jij hebt gewonnen").waitFor(); await kiek("85-zee-af"); await terug();

// Krabbel: tekenen, herladen, raden
await knop("Daag uit").click(); await p.getByRole("radio", { name: "Krabbel" }).click(); await p.getByRole("radio", { name: "Noor" }).click(); await knop("Start Krabbel").click();
await knop("Maak tekening 1 van 3").waitFor(); await kiek("90-krabbel");
id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "krabbel").id;
await knop("Maak tekening 1 van 3").click(); await p.getByText("Wat ga je tekenen?").waitFor(); await kiek("91-woorden");
await p.locator(".woordkeus").first().click();
const dk = p.locator("[data-doek]"); await dk.waitFor();
const haal = async (pt) => { const q = await dk.boundingBox(); await p.mouse.move(q.x + pt[0][0] * q.width, q.y + pt[0][1] * q.height); await p.mouse.down(); for (const [x, y] of pt.slice(1)) await p.mouse.move(q.x + x * q.width, q.y + y * q.height); await p.mouse.up(); };
const cirkel = (x, y, r) => Array.from({ length: 41 }, (_, i) => [x + r * Math.cos(i * 0.157), y + r * Math.sin(i * 0.157)]);
await haal(cirkel(0.5, 0.5, 0.3)); await p.getByRole("radio", { name: "rood" }).click(); await p.getByRole("radio", { name: "dik", exact: true }).click(); await haal([[0.38, 0.58], [0.45, 0.65], [0.55, 0.65], [0.62, 0.58]]);
await p.getByRole("radio", { name: "blauw" }).click(); await haal([[0.4, 0.42]]); await haal([[0.6, 0.42]]); await kiek("92-tekenen");
await p.reload(); await knop("Maak tekening 1 van 3").click(); assert.equal(await dk.locator("path").count(), 4, "tekening blijft bewaard");
await knop("Klaar").click(); await p.locator(".galerij button").waitFor(); await kiek("93-galerij");
const hb = await api(H, "GET", `partijen/${id}`), hw = hb.beeld.teken;
await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "teken", nr: hw.nr, keuze: 0, lijnen: hb.beeld.raad.lijnen } });
await knop("Raad de tekening van Noor").click({ timeout: 15000 }); await p.getByLabel("Wat is het?", { exact: false }).fill("zeppelin"); await kiek("94-raden"); await knop("Raad").click(); await p.getByText("nog 2 gokken").waitFor();
await p.getByLabel("Wat is het?", { exact: false }).fill(hw.keuzes[0]); await knop("Raad").click(); await p.getByText("70 punten voor jou").waitFor(); await kiek("95-goed"); await knop("Verder").click(); await p.locator(".galerij button").first().click(); await kiek("96-groot"); await knop("Sluiten").click(); await terug();

// Uitgedaagd worden en weigeren
{ const ik = (await api(A, "GET", "thuis")).ik.id; await api(H, "POST", "partijen", { spel: "quiz", spelers: [ik] }); await api(H, "POST", "partijen", { spel: "krabbel", spelers: [ik] });
  await p.reload(); await p.getByRole("button", { name: "Samen" }).last().click().catch(() => {}); await p.getByText("Noor daagt je uit voor Krabbel").first().waitFor(); await kiek("96-uitdaging");
  for (let n = 1; n >= 0; n--) { await knop("Weiger").first().click(); await p.getByText("Geweigerd").waitFor(); await p.waitForFunction((n) => [...document.querySelectorAll("button")].filter((b) => b.textContent === "Weiger").length === n, n); }
  assert(!(await api(H, "GET", "thuis")).partijen.some((x) => !x.klaar && x.door !== ik && x.spelers.some((s) => s.id === ik) && ["quiz", "krabbel"].includes(x.spel) && x.uitdaging)); }

// Schaken en dammen
const bordTik = (b, i) => p.locator("[data-bord] button").nth(b.ik === 1 ? b.n * b.n - 1 - i : i).click();
for (const [spel, naam] of [["schaken", "Schaken"], ["dammen", "Dammen"]]) {
  await knop("Daag uit").click(); await p.getByRole("radio", { name: naam }).click(); await p.getByRole("radio", { name: "Noor" }).click(); await knop(`Start ${naam}`).click();
  await p.locator("[data-bord]").waitFor(); await kiek(`97-${spel}`);
  id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === spel).id;
  for (let n = 0; n < 6; n++) {
    let v = await api(A, "GET", `partijen/${id}`);
    if (!v.beeld.zetten.length) { const h = await api(H, "GET", `partijen/${id}`); await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "zet", p: h.beeld.zetten[n % h.beeld.zetten.length].p, voorstel: n > 3 } }); v = await api(A, "GET", `partijen/${id}`); await terug(); await knop(`${naam} met Noor`, false).first().click(); await p.getByText(/Jij bent aan zet|Je staat schaak/).waitFor(); }
    const z = v.beeld.zetten[(n * 5) % v.beeld.zetten.length];
    await bordTik(v.beeld, z.p[0]); if (n < 2) await kiek(`97-${spel}-doel`);
    for (const i of z.p.slice(1)) await bordTik(v.beeld, i);
    if (n < 2) await kiek(`97-${spel}-klaar`);
    await knop("Speel deze zet").click(); await p.getByText("Noor is aan de beurt").waitFor();
  }
  const h = await api(H, "GET", `partijen/${id}`); await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "zet", p: h.beeld.zetten[0].p, voorstel: true } });
  await p.getByText("Noor stelt remise voor").waitFor({ timeout: 15000 }); await kiek(`98-${spel}-remise`);
  if (spel === "schaken") { await knop("Remise aannemen").click(); await p.getByText("Remise", { exact: false }).first().waitFor(); }
  else { await knop("Meer").click(); await knop("Opgeven").click(); await p.getByText("opgegeven").waitFor(); }
  await kiek(`98-${spel}-af`); await terug();
}

// Negenbord, Kamertje verhuren en Letterbak
const veeg = async (sel, n, pad) => { const r = await p.locator(sel).boundingBox(), m = (i) => [r.x + ((i % n) + 0.5) * r.width / n, r.y + (Math.floor(i / n) + 0.5) * r.height / n]; await p.mouse.move(...m(pad[0])); await p.mouse.down(); for (const i of pad.slice(1)) await p.mouse.move(...m(i), { steps: 4 }); await p.mouse.up(); };
const geefOp = async () => { await knop("Meer").click(); await knop("Opgeven").click(); await p.getByText(/opgegeven/i).first().waitFor(); };
for (const [spel, naam, zet, zetKnop] of [["negenbord", "Negenbord", ".negenbord button:not([disabled])", "Zet hier"], ["kamertje", "Kamertje verhuren", ".kamerraak", "Zet lijn"]]) {
  await knop("Daag uit").click(); await p.getByRole("radio", { name: naam }).click(); await p.getByRole("radio", { name: "Noor" }).click(); await knop(`Start ${naam}`).click();
  await p.locator("[data-bord]").waitFor(); await kiek(`99-${spel}`);
  id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === spel && !x.klaar).id;
  for (let n = 0; n < 3; n++) {
    const v = await api(A, "GET", `partijen/${id}`);
    if (v.aanZet[0] !== v.beeld.spelers[v.beeld.ik]) {
      const h = (await api(H, "GET", `partijen/${id}`)).beeld;
      await api(H, "POST", `partijen/${id}/zet`, { zet: spel === "negenbord" ? { soort: "zet", v: h.vrij[n % h.vrij.length] } : { soort: "zet", l: h.strepen.indexOf(null) + n * 3 } });
      await terug(); await knop(`${naam} met Noor`, false).first().click(); await p.locator("[data-bord]").waitFor();
    }
    await p.locator(zet).nth(spel === "negenbord" ? 0 : n * 4).click({ force: true }); if (!n) await kiek(`99-${spel}-keus`);
    const voor = JSON.stringify((await api(A, "GET", `partijen/${id}`)).beeld);
    await knop(zetKnop).click(); for (let w = 0; JSON.stringify((await api(A, "GET", `partijen/${id}`)).beeld) === voor; w++) { assert(w < 40, "zet komt niet aan"); await p.waitForTimeout(150); }
  }
  await kiek(`99-${spel}-bezig`); await geefOp(); await kiek(`99-${spel}-af`); await terug();
}
{ const woorden = readFileSync("data/woorden.txt", "utf8").split("\n").filter((w) => /^[a-z]{3,7}$/.test(w));
  await knop("Daag uit").click(); await p.getByRole("radio", { name: "Letterbak" }).click(); await p.getByRole("radio", { name: "Noor" }).click(); await knop("Start Letterbak").click();
  await knop("Start de klok").waitFor(); await kiek("99-letterbak-voor"); await knop("Start de klok").click(); await p.locator(".bakraster").waitFor();
  id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "letterbak" && !x.klaar).id;
  const letters = (await api(A, "GET", `partijen/${id}`)).beeld.letters, buren = (i, j) => i !== j && Math.abs(Math.floor(i / 4) - Math.floor(j / 4)) <= 1 && Math.abs((i % 4) - (j % 4)) <= 1;
  const pad = (w) => { const zoek = (q) => q.length === w.length ? q : letters.flatMap((x, i) => (x === w[q.length] && !q.includes(i) && (!q.length || buren(q.at(-1), i)) ? [i] : [])).reduce((r, i) => r || zoek([...q, i]), null); return zoek([]); };
  const te = woorden.map((w) => [w, pad(w)]).filter((x) => x[1]).sort((a, c) => c[0].length - a[0].length).slice(0, 3);
  assert(te.length >= 2, "woorden in de letterbak");
  await veeg(".bakraster", 4, te[0][1]); await p.locator(".bakwoorden span", { hasText: new RegExp(`^${te[0][0]}$`) }).waitFor(); await kiek("99-letterbak");
  for (const i of te[1][1]) await p.locator(".bakraster span").nth(i).click({ force: true });
  await knop("Voeg toe").click(); await p.locator(".bakwoorden span", { hasText: new RegExp(`^${te[1][0]}$`) }).waitFor();
  await knop("Ik ben klaar").click(); await p.getByText("Jouw ronde is klaar").waitFor(); await kiek("99-letterbak-wacht");
  await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "start" } }); await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "woord", w: te[1][0] } }); await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "klaar" } });
  await terug(); await knop("Letterbak met Noor", false).first().click(); await p.locator(".bakwoorden .dubbel").first().waitFor(); await kiek("99-letterbak-af"); await terug(); }
// Zoek de verschillen: een raak, een mis, een hint, dan de rest
{ await knop("Vandaag").click(); await knop("Zoek de verschillen", false).first().click(); await kiek("99-zv-voor"); await knop("Begin").click();
  const b = p.locator('[data-beeld="1"]'); await b.waitFor(); await p.waitForFunction(() => [...document.querySelectorAll(".verschilbeeld img")].every((i) => i.complete && i.naturalWidth > 0));
  const pl = pz.verschillen.plekken, op = async (x, y) => { const vak = await b.boundingBox(); await p.mouse.click(vak.x + x * vak.width, vak.y + y * vak.height); };
  await op(pl[0].x + pl[0].w / 2, pl[0].y + pl[0].h / 2); await p.locator(".verschilring.goed").first().waitFor();
  const vrij = [[0.02, 0.02], [0.98, 0.02], [0.02, 0.98], [0.98, 0.98]].find(([x, y]) => !pl.some((q) => x >= q.x - 0.03 && x <= q.x + q.w + 0.03 && y >= q.y - 0.03 && y <= q.y + q.h + 0.03));
  await op(...vrij); await p.locator(".levens .vol").nth(1).waitFor(); assert.equal(await p.locator(".levens .vol").count(), 2, "een leven kwijt");
  await knop(/^Hint/).click(); await p.locator(".verschilring.hint").first().waitFor(); await kiek("99-zv-bezig");
  for (const q of pl.slice(1)) await op(q.x + q.w / 2, q.y + q.h / 2);
  await p.getByText("Alles gevonden").first().waitFor(); await kiek("99-zv-af");
  await knop("Klopt er iets niet? Meld deze puzzel").click(); await p.getByText(/Gemeld, dank je/).waitFor(); await terug(); await p.locator(".tabs").getByText("Samen").click(); }
// Wanneer was dit?: vijf keer raden
{ await knop("Vandaag").click(); await knop("Wanneer was dit?", false).first().click(); await knop("Begin").click();
  await p.locator(".jaarfoto img").waitFor(); await p.waitForFunction(() => { const i = document.querySelector(".jaarfoto img"); return i && i.complete && i.naturalWidth > 0; }); await kiek("99-jaar-voor");
  for (let i = 0; i < 5; i++) {
    await p.locator(".jaarschuif").fill(String(1880 + i * 15)); await knop("+10").click(); await knop("−1").click();
    await knop(`Raad ${1889 + i * 15}`).click(); await p.getByText(/van 100\./).waitFor(); if (!i) await kiek("99-jaar-na");
    await knop(i < 4 ? "Volgende foto" : "Bekijk je resultaat").click();
  }
  await p.getByText(/Goed geschat|Ver ernaast/).first().waitFor(); await kiek("99-jaar-af"); await terug(); await p.locator(".tabs").getByText("Samen").click(); }
// Raad het geluid: afspelen, kiezen, door naar de volgende
{ await knop("Vandaag").click(); await knop("Raad het geluid", false).first().click(); await knop("Begin").click();
  await p.locator(".geluidknop").first().waitFor(); assert.ok(await p.locator(".geluidoptie").first().isDisabled(), "eerst luisteren"); await kiek("99-geluid-voor");
  const g = (await api(A, "POST", "dag/geluid/begin")).puzzel.geluiden;
  for (let i = 0; i < 5; i++) {
    await p.locator(".geluidknop").first().click(); await p.getByText("Speel zo vaak af als je wilt.").waitFor();
    await p.locator(".geluidoptie").nth(i === 1 ? (g[i].goed + 1) % 4 : g[i].goed).click();
    await p.getByText(i === 1 ? /Helaas, het was/ : /Goed, \d+ punten\./).waitFor(); if (i < 2) await kiek(`99-geluid-na${i}`);
    await knop(i < 4 ? "Volgend geluid" : "Bekijk je resultaat").click();
  }
  await p.getByText(/Goed geluisterd|Niet goed gehoord/).first().waitFor(); await kiek("99-geluid-af"); await terug(); await p.locator(".tabs").getByText("Samen").click(); }
// Vlaggenroof: opstellen, zetten en een botsing
{ await knop("Daag uit").click(); await p.getByRole("radio", { name: "Vlaggenroof" }).click(); await p.getByRole("radio", { name: "Noor" }).click(); await knop("Start Vlaggenroof").click();
  await p.locator(".vlagbord").waitFor(); id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "vlaggenroof" && !x.klaar).id;
  const vak = (d) => p.locator(".vlagbord button").nth(d), plek = [56, 57, 58, 59, 49, 50, 51, 52, 53, 54, 55, 48];
  await p.locator(".vlagbak .stuk").first().click();
  for (const [i, d] of plek.entries()) { await vak(d).click(); if (i === 5) await kiek("99-vlag-opstellen"); }
  await p.getByText("Alles staat. Klaar?").waitFor(); await kiek("99-vlag-opgesteld"); await knop("Klaar").click();
  await p.getByText("Wacht tot Noor heeft opgesteld").waitFor();
  const ik = (await api(A, "GET", `partijen/${id}`)).beeld.ik, scherm = (v) => (ik === 1 ? 63 - v : v);
  await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "opstelling", plek: ik === 1 ? plek : [0, 1, 2, 3, 8, 9, 10, 11, 12, 13, 14, 15] } });
  const kies = (b) => { const z = Object.entries(b.mag).flatMap(([v, n]) => n.map((w) => [+v, w])), vijand = new Set(b.stukken.filter((x) => x.zij !== b.ik).map((x) => x.v)); return z.find(([, w]) => vijand.has(w)) ?? z.sort((x, y) => Math.abs(y[0] - y[1]) - Math.abs(x[0] - x[1]))[0]; };
  for (let n = 0; n < 16; n++) {
    const b = (await api(A, "GET", `partijen/${id}`)).beeld;
    if (b.laatste?.botsing) break;
    if (b.beurt !== b.spelers[b.ik]) { const h = (await api(H, "GET", `partijen/${id}`)).beeld, [van, naar] = kies(h); await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "zet", van, naar } }); continue; }
    await terug(); await knop("Vlaggenroof met Noor", false).first().click(); await p.locator(".vlagbord").waitFor();
    const [van, naar] = kies(b); await vak(scherm(van)).click(); await vak(scherm(naar)).click(); if (!n || n === 1) await kiek("99-vlag-keus");
    const voor = JSON.stringify(b); await knop(/^(Zet|Val aan)$/).click();
    for (let w = 0; JSON.stringify((await api(A, "GET", `partijen/${id}`)).beeld) === voor; w++) { assert(w < 40, "zet komt niet aan"); await p.waitForTimeout(150); }
  }
  await terug(); await knop("Vlaggenroof met Noor", false).first().click(); await p.locator(".vlagbord").waitFor();
  if ((await api(A, "GET", `partijen/${id}`)).beeld.laatste?.botsing) await p.getByText(/versloeg|verloor|even sterk|veroverde/).first().waitFor();
  await kiek("99-vlag-botsing"); await geefOp(); await kiek("99-vlag-af"); await terug(); }
// Lijntje: een stuk slepen, een hint, en dan in een keer af
{ await knop("Vandaag").click(); await knop("Lijntje", false).first().click(); if (await knop("Begin").count()) await knop("Begin").click();
  await p.locator(".lijnbord").waitFor(); await kiek("99-lijntje-voor"); const o = pz.lijntje.oplossing, n = pz.lijntje.n;
  await veeg(".lijnbord", n, o.slice(0, 9)); await p.getByText(`Nog ${n * n - 9} vakken`).waitFor(); await knop("Hint").click(); await kiek("99-lijntje-hint");
  await veeg(".lijnbord", n, o.slice(8)); await p.getByText("Gelukt!").waitFor(); await kiek("99-lijntje-af"); await terug(); await p.locator(".tabs").getByText("Samen").click(); }
await p.getByText("Speel om de beurt").waitFor(); await p.locator(".schuif").evaluate((e) => e.scrollTo(0, 0)); await kiek("69-samen");
await knop("Stand").click(); await p.getByText(/^Bekers 20/).waitFor(); await p.locator(".lijst .kaart").first().waitFor(); await kiek("70-stand");
await p.getByRole("tab", { name: "Maand" }).click(); await kiek("70-stand-maand"); await p.getByRole("tab", { name: "Schaken" }).click(); await p.getByText("gewonnen").first().waitFor(); await kiek("70-stand-schaken");
await knop("Prijzenkast").click(); await p.locator(".bekerplank").first().waitFor(); await kiek("77-kast"); await p.locator(".bekerplank button").first().click(); await kiek("77-beker"); await knop("Sluiten").click(); await terug();
await p.locator(".medaille").first().click(); await p.locator(".bekerplank").first().waitFor(); await terug();
// Kamers: de Loge bekijken, een tweede kamer starten en wisselen bij Stand
await api(A, "POST", "kamers/1/leden/3/beheerder"); await p.reload(); await knop("Stand").click(); await p.getByText(/^Bekers 20/).waitFor();
await knop("Koninklijke Loge, kies een andere kamer").click(); await kiek("79-paneel-een"); await knop("Naar Koninklijke Loge").click(); await p.getByText("LOGE23").waitFor(); await kiek("79-kamer"); await terug();
await knop("Vandaag").click(); await knop("Profiel").click(); await knop("Open een nieuwe spelkamer").click(); await p.getByLabel("Naam van de kamer").fill("Vrienden"); await kiek("79-kamers"); await knop("Open spelkamer").click();
await p.getByText("De stand begint bij 3 spelers").waitFor(); await kiek("79-nieuwe-kamer");
await terug(); await terug(); await knop("Stand").click();
await knop("Vrienden, kies een andere kamer").waitFor(); await kiek("79-stand-wacht");
await knop("Vandaag").click(); await p.getByText("Nodig nog 2 mensen uit").waitFor(); await kiek("79-vandaag-vrienden");
await p.locator(".tabs").getByText("Samen").click(); await p.getByText("Nog 2 spelers, dan gaan ze open").waitFor(); assert(await knop("Woordbouwer, gaat open bij 3 spelers").isDisabled()); assert.equal(await knop("Daag uit").count(), 0); await kiek("79-samen-dicht");
await knop("Stand").click(); await knop("Vrienden, kies een andere kamer").click(); await p.getByRole("dialog").getByText("Koninklijke Loge").click(); await p.getByText(/^Bekers 20/).waitFor(); await kiek("79-stand-loge");
await knop("Koninklijke Loge, kies een andere kamer").click(); await kiek("79-paneel");
await p.getByRole("dialog").getByText("Vrienden").hover(); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.getByText("Vrienden is nu je thuiskamer").waitFor();
assert.equal((await api(A, "GET", "thuis")).kamers[0].naam, "Vrienden"); await api(A, "POST", "kamers/1/thuis"); await p.keyboard.press("Escape"); await p.reload(); await knop("Koninklijke Loge, kies een andere kamer").waitFor();
await knop("Ideeën").click(); await p.getByLabel("Waar gaat je idee over?").selectOption("verbetering"); await p.getByLabel("Welk spel?").selectOption("woordle"); await p.getByLabel("Jouw idee").fill("Woordje met zes letters"); await kiek("71-ideeen-spel"); await knop("Stuur in").click(); await p.getByText("Bestaand spel (Woordje)").first().waitFor();
await p.getByLabel("Waar gaat je idee over?").selectOption("spel"); assert.equal(await p.getByLabel("Welk spel?").count(), 0); await p.getByLabel("Jouw idee").fill("Mastermind"); await kiek("71-ideeen-voor"); await knop("Stuur in").click(); await p.getByText("Mastermind").last().waitFor(); await kiek("71-ideeen");
await knop("Vandaag").click(); await knop("Profiel").click(); await p.getByText("Over Spelkamer").click(); await p.getByText("Bronnen").waitFor(); await kiek("72-over"); await terug();
await p.getByText("Account verwijderen").click(); await p.getByText("Ja, verwijder mijn account").waitFor(); await kiek("73-weg"); await knop("Toch niet").click(); await terug();
await knop("Vandaag").click(); await knop("Kies je favorieten").click(); await kiek("78-favorieten"); await knop("Woordje weghalen").click(); await knop("Sudoku toevoegen").click(); for (let i = 0; i < 5; i++) await knop("Sudoku omhoog").click(); await kiek("78-favorieten-na"); await knop("Bewaar").click(); await p.getByText("Bewaard").waitFor(); assert.deepEqual((await api(A, "GET", "thuis")).favorieten.dag.slice(0, 2), ["sudoku", "verbanden"]); await kiek("72-vandaag-af"); await knop("Profiel").click(); await p.getByText("Alle spelers van de app", { exact: true }).waitFor(); await p.getByText("Dit deel zie alleen jij.").waitFor(); await kiek("73-profiel"); await knop("Bewerk").click(); await p.getByRole("radio", { name: "Kroon", exact: true }).click(); await kiek("74-avatars"); await knop("Bewaar").click(); await p.getByText("Bewaard").waitFor(); assert.equal((await api(H, "GET", "thuis")).leden.find((x) => x.naam === "Sam").avatar, "kroon"); await terug(); await kiek("75-vandaag-kroon"); await knop("Profiel").click();
const breed = await p.evaluate(() => document.querySelector(".schuif").scrollWidth - innerWidth); assert(breed <= 0, "niets steekt uit");
const vcode = (await api(A, "GET", "thuis")).kamers.find((k) => k.naam === "Vrienden").code;
await knop("Uitloggen").click(); await p.getByText("beginscherm").first().or(p.getByLabel("Je e-mailadres")).first().waitFor();
// Uitgenodigd via een link, nog zonder account
{
  await p.goto(`${B}/k/${vcode}`); await p.getByText("Je bent uitgenodigd").waitFor(); await kiek("80-uitnodiging");
  await p.goto(`${B}/spelen?k=${vcode}&van=1`); await knop("Liever in de browser spelen").click(); await p.getByText("Sam nodigt je uit om mee te spelen.").waitFor(); await p.getByText("Vrienden", { exact: true }).waitFor(); await kiek("80-inloggen");
  await p.getByLabel("Je e-mailadres").fill("nieuw@test.nl"); await knop("Doe mee").click(); await p.getByLabel("Code van zes cijfers").waitFor(); await p.waitForTimeout(200);
  await p.getByLabel("Code van zes cijfers").fill(code("nieuw@test.nl"));
  await p.getByText("Welkom in Vrienden").waitFor(); await knop("Vrienden, kies een andere kamer").waitFor(); await kiek("80-welkom");
  assert.equal((await api(H, "GET", "thuis")).kamers.length, 1, "Noor zit niet in Vrienden");
  await knop("Uitloggen").count(); await p.evaluate(() => localStorage.clear()); }
// Zonder uitnodiging: de kennismaking met een eigen kamer en uitnodigen
{
  await p.goto(`${B}/spelen`); await knop("Liever in de browser spelen").click();
  await p.getByLabel("Je e-mailadres").fill("solo@test.nl"); await p.getByText("Al een uitnodiging gekregen?", { exact: false }).waitFor(); await kiek("81-welkom");
  await knop("Stuur mij een inlogcode").click(); await p.getByLabel("Code van zes cijfers").waitFor(); await p.waitForTimeout(200);
  await p.getByLabel("Code van zes cijfers").fill(code("solo@test.nl"));
  await p.getByText("Open je Spelkamer").first().waitFor(); assert.equal(await p.locator(".tabs").count(), 0, "eerst de kennismaking"); await kiek("81-openen");
  await p.getByLabel("Naam van je kamer").fill("Familie Solo"); await knop("Open Spelkamer").click();
  await p.getByText("Wie nodig je uit?").waitFor(); await p.getByText("1 van 3 spelers").waitFor(); await kiek("81-uitnodigen");
  await knop("Later, ik ga eerst zelf spelen").click(); await knop("Familie Solo, kies een andere kamer").waitFor(); await p.getByText("Nodig nog 2 mensen uit").waitFor(); await p.getByText(/nog 30 dagen mee/).waitFor(); await kiek("81-vandaag");
  const S = await p.evaluate(() => localStorage.getItem("token")); assert.equal((await api(S, "GET", "thuis")).welkom, true);
  await p.reload(); await knop("Familie Solo, kies een andere kamer").waitFor(); }
await b.close();
assert.deepEqual(fouten, []);
console.log("web: alles goed");
