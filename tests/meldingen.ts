// Controleert de webmeldingen op de testdatabase, met een nagebootste meldingendienst. Eerst tests/seed.mjs draaien.
import assert from "node:assert";
import { createRequire } from "node:module";
const uit: { naar: string; m: { titel: string; doel: string } }[] = [];
let weg = false;
const wp = createRequire(import.meta.url)("web-push");
const echt = wp.sendNotification;
(async () => {
  // Versleutelen en ondertekenen gaat echt, alleen het versturen niet.
  const https = createRequire(import.meta.url)("node:https");
  const { EventEmitter } = await import("node:events");
  let body = "";
  https.request = (o: { hostname: string }, cb: (r: unknown) => void) => {
    const r = Object.assign(new EventEmitter(), { statusCode: weg ? 410 : 201, headers: {} });
    return Object.assign(new EventEmitter(), { write: (b: Buffer) => void (body = String(b.length)), setTimeout() {}, end: () => { assert(Number(body) > 50); uit.push({ naar: o.hostname, m: laatste }); cb(r); r.emit("end"); } });
  };
  let laatste = { titel: "", doel: "" };
  const m = await import("../lib/melding");
  const { nieuwePartij, zetInPartij } = await import("../lib/partij");
  const { sql } = await import("../lib/db");
  void echt;
  const { createECDH, randomBytes } = await import("node:crypto");
  const e = createECDH("prime256v1");
  e.generateKeys();
  const ab = (endpoint: string) => ({ endpoint, keys: { p256dh: e.getPublicKey("base64url"), auth: randomBytes(16).toString("base64url") } });
  for (const fout of ["http://web.push.apple.com/a", "https://localhost/a", "https://web.push.apple.com.kwaad.nl/a", "https://10.0.0.1/a", "x"]) await assert.rejects(m.meldAan(2, ab(fout)), /niet in deze browser/);
  await m.meldAan(2, ab("https://web.push.apple.com/abc"));
  await m.stuurMeldingen([2]);
  assert.equal(uit.length, 0, "wat al openstond wordt niet verstuurd");
  const id = await nieuwePartij(1, "quiz", [2]);
  await m.stuurMeldingen([2]);
  await m.stuurMeldingen([2]);
  assert.equal(uit.length, 1, "een keer per beurt");
  await zetInPartij(2, id, { soort: "volgende" });
  await zetInPartij(1, id, { soort: "stop" });
  await zetInPartij(2, id, { soort: "stop" });
  await Promise.all([m.stuurMeldingen(), m.stuurMeldingen()]);
  assert.equal(uit.length, 2, "afloop, ook bij twee tegelijk maar een keer");
  weg = true;
  await nieuwePartij(1, "quiz", [2]);
  await m.stuurMeldingen([2]);
  assert.equal((await sql("select 1 from webpush")).length, 0, "vervallen aanmelding is opgeruimd");
  console.log("meldingen: alles goed", uit.map((x) => x.naar));
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
