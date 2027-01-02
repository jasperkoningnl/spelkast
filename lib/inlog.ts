import { naamProbleem } from "./namen";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import nodemailer from "nodemailer";
import { sql, transactie } from "./db";
import { Spelfout } from "./fout";
import { zorgVoorDemokamer } from "./bots";

export type Lid = { id: number; naam: string; email: string; kleur: number; avatar: string; favorieten?: { dag?: string[]; samen?: string[] }; gezien?: string[]; beheerder: boolean; actief: boolean; welkom?: boolean; thuiskamer?: number | null; gemaakt?: Date };

const hash = (s: string) => createHash("sha256").update(s).digest("hex");
export const schoonEmail = (e: unknown) => String(e ?? "").trim().toLowerCase();
export const geldigEmail = (e: string) => /^[^\s@<>"',;:()[\]\\]+@[^\s@<>"',;:()[\]\\]+\.[^\s@<>"',;:()[\]\\]+$/.test(e) && e.length < 200;

const GELDIG_MINUTEN = 20;
const MAX_NIEUW_PER_UUR = 20;
// Grens op verkeerde codes per dag, zodat niemand een code kan blijven raden. Per adres ruim, zodat een kwaadwillende
// een ander niet snel buitensluit; per internetadres krapper. Inloggen met de link uit de mail werkt altijd.
const FOUT_PER_ADRES = 50;
const FOUT_PER_IP = 20;
// Nieuwe aanmeldingen vanaf één internetadres: een kwartier ertussen en hooguit vier per uur.
const AANMELD_PAUZE_MIN = 15;
const AANMELD_PER_UUR = 4;

/** Het internetadres van de vrager, zoals Vercel dat doorgeeft. */
export const ipVan = (req: Request) => (req.headers.get("x-forwarded-for") ?? req.headers.get("x-real-ip") ?? "").split(",")[0].trim().slice(0, 64) || "onbekend";

// Een eerste naam uit het adres: jan.de.vries@... wordt Jan. In het profiel is die aan te passen.
export function naamUitEmail(email: string): string {
  const deel = email.split("@")[0].split(/[^\p{L}]+/u).find((d) => d.length > 1) ?? "Speler";
  const naam = (deel[0].toUpperCase() + deel.slice(1)).slice(0, 20);
  return naamProbleem(naam) ? "Speler" : naam;
}

// Met SPELKAMER_RESEND_KEY gaat de mail via Resend vanaf spelkamer.eu; zonder valt hij terug op Gmail.
const RESEND_VAN = "Spelkamer <inloggen@spelkamer.eu>";

async function stuurMail(lid: Lid, code: string, link: string) {
  const resend = process.env.SPELKAMER_RESEND_KEY;
  const van = process.env.SPELKAST_GMAIL_ADRES;
  const wachtwoord = process.env.SPELKAST_GMAIL_APPWACHTWOORD;
  if (!resend && (!van || !wachtwoord)) {
    if (process.env.NODE_ENV !== "production" || process.env.SPELKAST_TEST === "1") {
      console.log(`TESTMAIL ${lid.email} ${code} ${link}`);
      return;
    }
    throw new Spelfout("De e-mail is nog niet ingesteld. Vraag het de beheerder.", 503);
  }
  const naam = lid.naam.replace(/[<>&]/g, "");
  const bericht = {
    to: lid.email,
    subject: `${code} is je inlogcode voor Spelkamer`,
    text: `Hoi ${naam},\n\nOpen deze link op je telefoon om in te loggen:\n${link}\n\nOf vul deze code in de app in (op een iPhone altijd zo): ${code}\n\nDe link en de code werken ${GELDIG_MINUTEN} minuten. Heb je dit niet gevraagd? Dan hoef je niets te doen.`,
    html: `<div style="font-family:sans-serif;max-width:440px;margin:auto;padding:24px;color:#14282d">
<h1 style="font-size:22px;margin:0 0 16px">Hoi ${naam}</h1>
<p>Open Spelkamer met deze knop, op de telefoon waar de app op staat.</p>
<p><a href="${link}" style="display:inline-block;background:#0e4a52;color:#fff;padding:14px 22px;border-radius:12px;text-decoration:none;font-weight:bold">Inloggen</a></p>
<p>Of vul deze code in de app in. Op een iPhone doe je dat altijd zo:</p>
<p style="font-size:32px;letter-spacing:6px;font-weight:bold;margin:8px 0">${code}</p>
<p style="color:#5b6e72;font-size:14px">De knop en de code werken ${GELDIG_MINUTEN} minuten. Heb je dit niet gevraagd? Dan hoef je niets te doen.</p></div>`,
  };
  if (resend) {
    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${resend}`, "content-type": "application/json" },
      body: JSON.stringify({ from: RESEND_VAN, ...bericht }),
    });
    if (!r.ok) {
      console.error("Resend", r.status, (await r.text()).slice(0, 300));
      throw new Spelfout("De mail kon niet worden verstuurd. Probeer het zo nog eens.", 502);
    }
    return;
  }
  await postbode(van!, wachtwoord!).sendMail({ from: `"Spelkamer" <${van}>`, ...bericht });
}

// Testaccount voor de controleurs van Google Play, die geen mail kunnen ontvangen. Op Vercel staat dan
// SPELKAMER_REVIEW="adres code", bijvoorbeeld "test@spelkamer.eu 123456". Zonder die instelling bestaat het niet.
function reviewAccount(): { email: string; code: string } | null {
  const [adres, code] = String(process.env.SPELKAMER_REVIEW ?? "").trim().split(/\s+/);
  const email = schoonEmail(adres);
  return geldigEmail(email) && /^\d{6}$/.test(code ?? "") ? { email, code } : null;
}

export async function vraagCode(emailRuw: unknown, basisUrl: string, ip = "onbekend") {
  const email = schoonEmail(emailRuw);
  if (!geldigEmail(email)) throw new Spelfout("Dat is geen geldig e-mailadres.");
  const review = reviewAccount();
  if (review && email === review.email) {
    // Geen mail: de code staat vast. Het lid bestaat vanaf de eerste keer, met een herkenbare naam.
    const [lid] = await sql<{ id: number }>(
      "insert into leden (naam, email, kleur, bevestigd) values ('Google-test', $1, 0, false) on conflict (email) do update set email = excluded.email returning id",
      [email],
    );
    await zorgVoorDemokamer(lid.id);
    return;
  }
  const beheerder = schoonEmail(process.env.SPELKAST_BEHEERDER_EMAIL);
  if (beheerder && email === beheerder) {
    await sql("insert into leden (naam, email, beheerder) values ($1, $2, true) on conflict (email) do update set beheerder = true, actief = true", [
      process.env.SPELKAST_BEHEERDER_NAAM || "Beheerder",
      email,
    ]);
  }
  // Iedereen mag meedoen. Een nieuw adres telt pas als speler zodra er met de code is ingelogd.
  let [lid] = await sql<Lid & { bevestigd: boolean }>("select * from leden where email = $1", [email]);
  if (lid && !lid.actief) return; // door de beheerder uitgezet
  if (!lid?.bevestigd) {
    // Rem op misbruik: zonder grens kan een vreemde via deze server mail blijven sturen.
    const [{ n }] = await sql("select count(*)::int as n from inlogcodes i join leden l on l.id = i.lid_id where not l.bevestigd and i.gemaakt > now() - interval '1 hour'");
    if (n >= MAX_NIEUW_PER_UUR) throw new Spelfout("Er zijn net veel nieuwe aanmeldingen geweest. Probeer het over een uur opnieuw.", 429);
    // Een nieuwe code voor hetzelfde adres telt niet als nieuwe aanmelding. Vanaf de eigen computer (alleen bij lokaal testen) geen grens.
    if (!["onbekend", "127.0.0.1", "::1", "::ffff:127.0.0.1"].includes(ip)) {
      const [a] = await sql(
        `select count(*)::int as uur, bool_or(gemaakt > now() - interval '${AANMELD_PAUZE_MIN} minutes') as net, bool_or(email = $2) as zelfde
         from aanmeldingen where ip = $1 and gemaakt > now() - interval '1 hour'`,
        [ip, email],
      );
      if (!a.zelfde) {
        if (a.net) throw new Spelfout(`Vanaf dit internetadres is net iemand aangemeld. Probeer het over ${AANMELD_PAUZE_MIN} minuten opnieuw.`, 429);
        if (a.uur >= AANMELD_PER_UUR) throw new Spelfout("Vanaf dit internetadres zijn al genoeg nieuwe spelers aangemeld. Probeer het over een uur opnieuw.", 429);
        await sql("insert into aanmeldingen (ip, email) values ($1, $2)", [ip, email]);
      }
    }
  }
  if (!lid) {
    [lid] = await sql(
      `insert into leden (naam, email, kleur, bevestigd) values ($1, $2, (select count(*) from leden where bevestigd) % 12, false)
       on conflict (email) do update set email = excluded.email returning *`,
      [naamUitEmail(email), email],
    );
  }
  const [{ n }] = await sql("select count(*)::int as n from inlogcodes where lid_id = $1 and gemaakt > now() - interval '1 hour'", [lid.id]);
  if (n >= 6) throw new Spelfout("Je hebt al een paar keer een code gevraagd. Probeer het over een uur opnieuw.", 429);
  const code = String(randomInt(0, 1000000)).padStart(6, "0");
  const link = randomBytes(24).toString("base64url");
  await sql(`insert into inlogcodes (lid_id, code_hash, link_hash, verloopt) values ($1, $2, $3, now() + interval '${GELDIG_MINUTEN} minutes')`, [
    lid.id,
    hash(`${lid.id}:${code}`),
    hash(link),
  ]);
  await stuurMail(lid, code, `${basisUrl}/inloggen?t=${link}`);
}

async function maakSessie(lidId: number): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await sql("update leden set bevestigd = true where id = $1 and not bevestigd", [lidId]);
  await sql("insert into sessies (hash, lid_id) values ($1, $2)", [hash(token), lidId]);
  return token;
}

export async function metCode(emailRuw: unknown, codeRuw: unknown, ip = "onbekend"): Promise<string> {
  const email = schoonEmail(emailRuw);
  const code = String(codeRuw ?? "").replace(/\D/g, "");
  const fout = new Spelfout("Die code klopt niet of is verlopen.", 401);
  const [{ adres, vanHier }] = await sql(
    `select count(*) filter (where email = $1)::int as adres, count(*) filter (where ip = $2)::int as "vanHier"
     from codepogingen where gemaakt > now() - interval '1 day' and (email = $1 or ip = $2)`,
    [email, ip],
  );
  if (adres >= FOUT_PER_ADRES || vanHier >= FOUT_PER_IP)
    throw new Spelfout("Er is te vaak een verkeerde code geprobeerd. Gebruik de knop in de mail, of probeer het morgen opnieuw.", 429);
  const review = reviewAccount();
  if (review && email === review.email) {
    const [lid] = await sql<{ id: number }>("select id from leden where email = $1 and actief", [email]);
    if (lid && code.length === 6 && timingSafeEqual(Buffer.from(code), Buffer.from(review.code))) return maakSessie(lid.id);
    await sql("insert into codepogingen (email, ip) values ($1, $2)", [email, ip]);
    throw fout;
  }
  const lidId = await transactie(async (c) => {
    const { rows } = await c.query(
      `select i.*, l.id as lid from inlogcodes i join leden l on l.id = i.lid_id
       where l.email = $1 and l.actief and not i.gebruikt and i.verloopt > now() and i.pogingen < 5 order by i.id desc for update of i`,
      [email],
    );
    const raak = rows.find((r) => r.code_hash === hash(`${r.lid}:${code}`));
    if (raak) {
      await c.query("update inlogcodes set gebruikt = true where lid_id = $1", [raak.lid]);
      return raak.lid as number;
    }
    if (rows.length) await c.query("update inlogcodes set pogingen = pogingen + 1 where id = any($1)", [rows.map((r) => r.id)]);
    return null;
  });
  if (!lidId) {
    await sql("insert into codepogingen (email, ip) values ($1, $2)", [email, ip]);
    throw fout;
  }
  return maakSessie(lidId);
}

export async function metLink(linkRuw: unknown): Promise<string> {
  const rijen = await sql(
    `update inlogcodes i set gebruikt = true from leden l where l.id = i.lid_id and l.actief and i.link_hash = $1 and not i.gebruikt and i.verloopt > now() returning i.lid_id`,
    [hash(String(linkRuw ?? ""))],
  );
  if (!rijen.length) throw new Spelfout("Deze link is al gebruikt of verlopen. Vraag een nieuwe aan.", 401);
  return maakSessie(rijen[0].lid_id);
}

export async function wieIsDit(req: Request): Promise<Lid> {
  const token = (req.headers.get("authorization") || "").replace(/^Bearer /, "");
  const [lid] = token
    ? await sql<Lid>("select l.* from sessies s join leden l on l.id = s.lid_id where s.hash = $1 and l.actief", [hash(token)])
    : [];
  if (!lid) throw new Spelfout("Log opnieuw in.", 401);
  return lid;
}

export async function uitloggen(req: Request) {
  await sql("delete from sessies where hash = $1", [hash((req.headers.get("authorization") || "").replace(/^Bearer /, ""))]);
}

function postbode(van: string, wachtwoord: string) {
  return nodemailer.createTransport({ service: "gmail", auth: { user: van, pass: wachtwoord.replace(/\s/g, "") } });
}

// Meldt zich aan bij Gmail zonder iets te versturen. Hooguit eens per 10 minuten, want de testpagina is openbaar.
let mailtest: { tot: number; uitkomst: Promise<string> } | null = null;
export function testMail(): Promise<string> {
  if (process.env.SPELKAMER_RESEND_KEY) return Promise.resolve(""); // een sleutel die alleen mag versturen, kan niets anders controleren
  const van = process.env.SPELKAST_GMAIL_ADRES;
  const wachtwoord = process.env.SPELKAST_GMAIL_APPWACHTWOORD;
  if (!van || !wachtwoord) return Promise.resolve("SPELKAST_GMAIL_ADRES of SPELKAST_GMAIL_APPWACHTWOORD ontbreekt");
  if (!mailtest || mailtest.tot < Date.now()) {
    const uitkomst = postbode(van, wachtwoord).verify().then(
      () => "",
      (e: { code?: string; responseCode?: number }) => {
        console.error("Mailtest", e.code, e.responseCode);
        return e.code === "EAUTH" ? "Gmail weigert het adres of het app-wachtwoord" : "geen verbinding met Gmail";
      },
    );
    mailtest = { tot: Date.now() + 600000, uitkomst };
  }
  return mailtest.uitkomst;
}
