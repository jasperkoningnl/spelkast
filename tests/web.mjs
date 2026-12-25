// Loopt met een nagebootste iPhone (WebKit) door de webversie. Nodig: tests/seed.mjs en Playwright.
//   PW=/pad/naar/playwright/index.mjs node tests/web.mjs [donker]
import { readFileSync } from "node:fs";
import assert from "node:assert";
process.on("uncaughtException", async (e) => { console.log(e.message.slice(0, 500), e.stack.split("\n").filter((x) => x.includes("web.mjs"))); await p.screenshot({ path: "/tmp/w/fout.png" }).catch(() => {}); process.exit(1); });
const { webkit, devices } = await import(process.env.PW || "playwright");
const B = "http://localhost:3900", donker = process.argv[2] === "donker", MAP = `/tmp/w/${donker ? "d-" : ""}`;
const b = await webkit.launch();
const c = await b.newContext({ ...devices["iPhone 13"], colorScheme: donker ? "dark" : "light" });
const p = await c.newPage();
p.setDefaultTimeout(9000);
const fouten = [];
p.on("pageerror", (e) => fouten.push(String(e)));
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
await p.getByLabel("Je e-mailadres").fill("jasper@test.nl");
await knop("Stuur mij een inlogcode").click();
await p.getByLabel("Code van zes cijfers").waitFor(); await kiek("03-code");
await p.reload(); // iOS sluit de app soms als je naar de mail gaat
await knop("Liever in de browser spelen").click();
await p.getByLabel("Code van zes cijfers").pressSequentially(code("jasper@test.nl"));
await p.getByText("Hoi Jasper").waitFor(); await kiek("04-vandaag");
const A = await p.evaluate(() => localStorage.getItem("token"));
const terug = () => knop("Terug").click();

// Woordle
await knop("Woordle", false).click(); await kiek("10-voorkant");
await knop("Begin").click(); await knop("Raad").waitFor();
const pz = {}, M = await inlog("martijn@test.nl"); // de puzzels opvragen als een ander, dan blijft de klok van Jasper onaangeroerd
for (const s of ["woordle", "verbanden", "strengen", "top5"]) pz[s] = (await api(M, "POST", `dag/${s}/begin`)).puzzel;
const typ = async (w) => { for (const l of w) await knop(l).click(); await knop("Raad").click(); };
await typ("qqqqq"); await p.getByText("QQQQQ staat niet").waitFor();
for (let i = 0; i < 5; i++) await knop("Wis letter").click();
for (const w of ["regen", "stoel"].filter((w) => w !== pz.woordle.antwoord)) { await typ(w); await p.waitForTimeout(1200); }
await kiek("11-woordle"); await typ(pz.woordle.antwoord);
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
for (const w of rest) await sleepWoord(w.cellen);
await p.getByText("Opgelost").waitFor(); await kiek("31-strengen-af"); await terug();

// Top 5
await knop("Top 5", false).click(); await knop("Begin").click();
const t5 = pz.top5.top.map((o) => o.naam), mis = [t5[1], t5[0], t5[2], pz.top5.buiten[0].naam, t5[4]];
for (const n of mis) await p.locator(".opties").getByRole("button", { name: n, exact: true }).click();
await knop("Controleer (5 over)").click(); await kiek("40-top5");
await p.locator(".opties").getByRole("button", { name: t5[1], exact: true }).click(); await p.locator(".opties").getByRole("button", { name: t5[0], exact: true }).click();
await knop("Omlaag").first().click(); await p.locator(".opties").getByRole("button", { name: t5[3], exact: true }).click();
await knop("Controleer (4 over)").click(); await p.getByText("Opgelost").waitFor(); await kiek("41-top5-af"); await terug();

// Scrabble met slepen
await knop("Samen", false).last().click(); await kiek("50-samen");
await knop("Scrabble", false).first().click(); await p.getByRole("checkbox", { name: "Hilda" }).click(); await kiek("51-nieuw"); await knop("Start Scrabble").click();
await p.locator(".bord").waitFor();
const H = await inlog("hilda@test.nl");
let id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "scrabble").id;
const woorden = new Set(readFileSync("data/woorden.txt", "utf8").split("\n"));
const zoek = (rek) => { let best = ""; const probeer = (w, over) => { if (w.length > best.length && w.length > 1 && woorden.has(w.toLowerCase())) best = w; if (w.length < 5) over.forEach((l, i) => l !== "_" && probeer(w + l, over.filter((_, j) => j !== i))); }; probeer("", rek); return best; };
let st = await api(A, "GET", `partijen/${id}`);
const wie = { [(await api(A, "GET", "thuis")).ik.id]: A, [(await api(H, "GET", "thuis")).ik.id]: H };
if (wie[st.aanZet[0]] === H) {
  const w = zoek((await api(H, "GET", `partijen/${id}`)).beeld.rek);
  await api(H, "POST", `partijen/${id}/zet`, { zet: w ? { soort: "leg", tegels: [...w].map((letter, k) => ({ i: 112 + k, letter, blanco: false })) } : { soort: "pas" } });
  await p.getByText(/Hilda: /).first().waitFor({ timeout: 12000 });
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
await p.locator('[data-i="95"].nieuw').waitFor(); await knop("Vergroot").click(); await kiek("53-vergroot"); await knop("Hele bord").click();
await knop("Letters terug").click(); assert.equal(await p.locator(".bord .nieuw").count(), 0);
if (!st.beeld.bord.some(Boolean)) {
  const w = zoek(st.beeld.rek), rek = [...st.beeld.rek];
  for (const [k, l] of [...w].entries()) { const n = rek.indexOf(l); rek[n] = "#"; await p.locator(".rek button").nth(n).click(); await p.locator(`[data-i="${112 + k}"]`).click(); }
  await kiek("54-woord"); await knop(`Leg ${w}`, false).click();
} else { await knop("Meer").click(); await kiek("55-menu"); await knop("Beurt overslaan").click(); await knop("Overslaan").click(); }
await knop("Wacht op Hilda").waitFor(); await kiek("56-wacht");
if (!(await p.locator(".bord .steen").count())) console.log("let op: leeg bord");
await terug();

// Quiz
await knop("Quiz", false).first().click(); await p.getByRole("checkbox", { name: "Hilda" }).click(); await knop("Start Quiz").click();
await p.getByText("Tien vragen, twintig").waitFor(); await kiek("60-quiz");
await knop("Begin").click();
for (let i = 0; i < 10; i++) {
  await p.getByText(`Vraag ${i + 1} van 10`).waitFor(); if (i === 0) await kiek("61-vraag");
  await p.locator(".antwoorden button").nth(i % 4).click();
  await p.getByRole("button", { name: /Volgende vraag|Bekijk je resultaat/ }).waitFor(); if (i < 2) await kiek(`62-antwoord${i}`);
  await p.getByRole("button", { name: /Volgende vraag|Bekijk je resultaat/ }).click();
}
await p.getByText("Nog niet klaar: Hilda").waitFor(); await kiek("63-overzicht");
id = (await api(A, "GET", "thuis")).partijen.find((x) => x.spel === "quiz").id;
for (let nr = 0; nr < 10; nr++) { await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "volgende" } }); await api(H, "POST", `partijen/${id}/zet`, { zet: { soort: "antwoord", nr, keuze: 0 } }); }
await terug(); await knop("Quiz met Hilda", false).first().click(); await p.getByText(/gewonnen|Gelijkspel/).first().waitFor(); await kiek("64-quiz-af");
await p.goBack(); await p.getByText("Speel om de beurt").waitFor();

await knop("Stand").click(); await p.locator(".meter").first().waitFor(); await p.locator(".kaart").first().click(); await kiek("70-stand");
await knop("Ideeën").click(); await p.getByLabel("Jouw idee").fill("Mastermind"); await knop("Voeg toe").click(); await p.getByText("Mastermind").last().waitFor(); await kiek("71-ideeen");
await knop("Vandaag").click(); await kiek("72-vandaag-af"); await knop("Profiel").click(); await p.getByText("Spelers", { exact: true }).waitFor(); await kiek("73-profiel");
const breed = await p.evaluate(() => document.querySelector(".schuif").scrollWidth - innerWidth); assert(breed <= 0, "niets steekt uit");
await knop("Uitloggen").click(); await p.getByText("beginscherm").first().or(p.getByLabel("Je e-mailadres")).first().waitFor();
await b.close();
assert.deepEqual(fouten, []);
console.log("web: alles goed");
