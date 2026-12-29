import { chromium } from "playwright";
const b = await chromium.launch();
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
for (const s of ["welkom","uitgenodigd","code","openen","uitnodigen","vandaag","maand","samen","wissel"]) {
  await p.goto(`http://localhost:3900/proef?s=${s}`); await p.waitForTimeout(500);
  await p.screenshot({ path: `/tmp/proef/${s}.png` });
}
await b.close();
