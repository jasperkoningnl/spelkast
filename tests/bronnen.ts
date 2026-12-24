// Zoekt elk quizantwoord en elke waarde uit Top 5 op in de genoemde
// Wikipedia-artikelen. Draaien: npx tsx tests/bronnen.ts
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { QUIZ } from "../data/quiz";
import { TOP5 } from "../data/top5";
import { hashTekst } from "../lib/rng";

const MAP = "/tmp/wiki";
mkdirSync(MAP, { recursive: true });
async function artikel(taal: string, titel: string): Promise<string> {
  const f = `${MAP}/${hashTekst(taal + titel)}.txt`;
  if (existsSync(f)) return readFileSync(f, "utf8");
  const host = taal === "wikt" ? "nl.wiktionary.org" : `${taal}.wikipedia.org`;
  let r: Response;
  for (let k = 0; ; k++) {
    r = await fetch(`https://${host}/w/api.php?action=parse&format=json&redirects=1&prop=text&page=${encodeURIComponent(titel)}`, { headers: { "user-agent": "spelkast-controle/1.0 (https://github.com/jasperkoningnl/spelkast)" } });
    if (r.status !== 429 || k > 6) break;
    // Wikipedia vraagt om rustiger aan te doen.
    await new Promise((w) => setTimeout(w, 1000 * (Number(r.headers.get("retry-after")) || 10)));
  }
  if (!r.ok) throw new Error(`${r.status} ${titel}`);
  const j = (await r.json()) as { parse?: { text: { "*": string } } };
  const tekst = (j.parse?.text["*"] ?? "").replace(/<style[\s\S]*?<\/style>/g, " ").replace(/<[^>]+>/g, "").replace(/&#160;|&nbsp;/g, " ").replace(/&#39;/g, "'").replace(/&amp;/g, "&").replace(/&#\d+;/g, " ");
  writeFileSync(f, tekst);
  await new Promise((k) => setTimeout(k, 700));
  return tekst;
}
const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const WOORDGETAL: Record<string, string> = { een: "1", twee: "2", drie: "3", vier: "4", zes: "6", acht: "8", tien: "10" };

// Antwoorden die in een Engels artikel anders heten.
const ENGELS: Record<string, string> = { acht: "eight", "nieuw-zeeland": "new zealand", sojabonen: "soybean", orchidee: "orchid", pinguin: "penguin", "42,195 kilometer": "42.195", drie: "three", "hun voedsel": "diet" };
// Uitleg van een begrip: met de hand nagekeken, niet letterlijk te vinden.
const HAND = ["Wat betekent 'de kat uit de boom kijken'?", "Wat is een eufemisme?"];

(async () => {
  let goed = 0;
  for (const q of QUIZ) {
    const [taal, titel] = /^(en|wikt):/.test(q.bron) ? [q.bron.split(":")[0], q.bron.replace(/^\w+:/, "")] : ["nl", q.bron];
    const t = plat(await artikel(taal, titel));
    const a = plat(q.goed).replace(/^(een|de|het) /, "");
    if (HAND.includes(q.vraag) || (taal === "en" && ENGELS[a] && t.includes(ENGELS[a]))) goed++;
    else if (!t) console.log(`GEEN ARTIKEL  ${q.bron} (${q.vraag})`);
    else if (t.includes(a) || (WOORDGETAL[a] && new RegExp(`\\b${WOORDGETAL[a]}\\b`).test(t))) goed++;
    else console.log(`NIET GEVONDEN ${q.vraag} -> ${q.goed} [${q.bron}]`);
  }
  console.log(`quiz: ${goed} van ${QUIZ.length}`);
  for (const v of TOP5) {
    const teksten: string[] = [];
    for (const b of v.bronnen) {
      const m = b.url.match(/https:\/\/(\w+)\.wikipedia\.org\/wiki\/(.*)/)!;
      const t = await artikel(m[1], decodeURIComponent(m[2]).replace(/_/g, " "));
      if (!t) console.log(`GEEN ARTIKEL  ${v.id}: ${b.naam}`);
      teksten.push(t);
    }
    const alles = teksten.join("\n").replace(/(\d)[.,\s](\d{3})\b/g, "$1$2");
    if (v.id === "noordelijk") {
      for (const [k, b] of v.bronnen.entries()) {
        const r = await fetch(`https://en.wikipedia.org/w/api.php?action=query&format=json&prop=coordinates&redirects=1&titles=${b.url.split("/").pop()}`, { headers: { "user-agent": "spelkast-controle/1.0" } });
        const q = Object.values(((await r.json()) as { query: { pages: Record<string, { coordinates: { lat: number }[] }> } }).query.pages)[0];
        const o = [...v.top, ...v.buiten][k];
        if (Math.abs(q.coordinates[0].lat - o.waarde) > 0.11) console.log(`WAARDE        ${o.naam}: ${q.coordinates[0].lat}`);
      }
      continue;
    }
    for (const o of [...v.top, ...v.buiten]) {
      if (o.waarde === 9999 || /^\d+e$/.test(o.toon)) continue;
      const w = String(Math.abs(o.waarde));
      if (!new RegExp(`(?<!\\d)${w.replace(".", "[.,]")}`).test(alles)) console.log(`WAARDE        ${v.id}: ${o.naam} = ${o.toon}`);
    }
  }
})();
