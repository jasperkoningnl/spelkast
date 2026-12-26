import * as webpush from "web-push";
import { datumSleutel, plusDagen, uurNu, weekdag, weekNummer } from "./datum";
import { sql } from "./db";
import { Spelfout } from "./fout";
import type { Lid } from "./inlog";
import { mijnPartijen, nietMee, ruimOp } from "./partij";
import { fase, TERMIJN, urenOver } from "./termijn";
import { spelNaam } from "./spellen/register";
import { bekerNaam, bekers, leesDagen, leesPartijen, opsomming, reeksen } from "./stand";

export const ledenLijst = () => sql<Lid>("select id, naam, kleur, avatar, beheerder, actief from leden where bevestigd order by lower(naam)");

type Melding = { id: string; titel: string; tekst: string; doel: string };

// Alles waar een speler nu een melding van hoort te krijgen. De Android-app haalt dit zelf op, de webversie krijgt het toegestuurd.
export async function meldingenVoor(lid: { id: number }): Promise<Melding[]> {
  const leden = await ledenLijst();
  const naam = (id: number) => leden.find((l) => l.id === id)?.naam ?? "Iemand";
  const partijen = await mijnPartijen(lid.id);
  const uit: Melding[] = [];
  const nu = Date.now();
  for (const p of partijen) {
    const anderen = opsomming(p.spelers.filter((s) => s.id !== lid.id).map((s) => naam(s.id)));
    if (!p.klaar && p.spelers.find((s) => s.id === lid.id)?.aanZet) {
      uit.push({ id: `beurt:${p.id}:${p.sleutel}`, ...(p.uitdaging ? { titel: `${naam(p.door)} daagt je uit: ${spelNaam(p.spel)}`, tekst: "Doe mee met je eerste zet, of weiger bij Samen." } : { titel: `${spelNaam(p.spel)}: jij bent`, tekst: `Partij tegen ${anderen}` }), doel: `partij/${p.id}` });
      const sinds = p.spelers.find((s) => s.id === lid.id)!.tot! - TERMIJN, f = fase(sinds, nu), uren = urenOver(sinds, nu);
      if (f) uit.push({ id: `tijd:${p.id}:${sinds}:${f}`, titel: `${spelNaam(p.spel)}: je hebt nog ${uren} uur`, tekst: `${f === 3 ? "Laatste waarschuwing. " : ""}${p.begonnen ? `Speel tegen ${anderen}, anders verlies je de partij.` : `Doe je mee tegen ${anderen}? Anders vervalt de uitdaging.`}`, doel: `partij/${p.id}` });
    }
    if (p.klaar) {
      const eersten = p.spelers.filter((s) => s.plek === 1).map((s) => (s.id === lid.id ? "jij" : naam(s.id)));
      const wie = opsomming(eersten);
      uit.push({
        id: `klaar:${p.id}`,
        titel: `${spelNaam(p.spel)} is afgelopen`,
        tekst: (p.verlopen.length ? `${opsomming(p.verlopen.map((x) => (x === lid.id ? "Jij" : naam(x))))} reageerde niet op tijd. ` : "") + (eersten.length > 1 ? `Gelijkspel: ${wie}` : wie === "jij" ? "Jij hebt gewonnen!" : `${wie} heeft gewonnen`),
        doel: `partij/${p.id}`,
      });
    }
  }
  for (const p of await nietMee(lid.id)) {
    const weg = p.weigeraars.filter((w) => w.lid !== lid.id);
    if (p.status === "vervallen" && !p.weigeraars.length) uit.push({ id: `vervallen:${p.id}`, titel: `${spelNaam(p.spel)} is vervallen`, tekst: "Niemand speelde op tijd. De partij telt niet mee.", doel: "thuis" });
    for (const w of weg)
      uit.push({ id: `nee:${p.id}:${w.lid}`, titel: `${naam(w.lid)} doet niet mee met ${spelNaam(p.spel)}`, tekst: (w.tijd ? "Er kwam binnen 72 uur geen eerste zet. " : "") + (p.status === "vervallen" ? "De partij vervalt en telt niet mee." : "De rest speelt door."), doel: p.status === "vervallen" ? "thuis" : `partij/${p.id}` });
  }
  const dag = datumSleutel(), uur = uurNu();
  const alle = uur >= 8 ? await leesDagen() : [];
  if (uur >= 8) {
    const gisteren = plusDagen(dag, -1);
    const nieuw = bekers(alle, await leesPartijen(), dag).filter((b) => b.lid === lid.id && b.dag === gisteren);
    if (nieuw.length) uit.push({ id: `beker:${gisteren}`, titel: nieuw.length === 1 ? "Nieuwe beker in je kast" : `${nieuw.length} nieuwe bekers in je kast`, tekst: opsomming(nieuw.map(bekerNaam)), doel: "kast" });
  }
  if (uur >= 19) {
    const mijn = reeksen(alle, lid.id, dag).samen.nu;
    if (mijn >= 2 && !alle.some((r) => r.lid_id === lid.id && r.dag === dag))
      uit.push({ id: `reeks:${dag}`, titel: `Je reeks van ${mijn} dagen loopt af`, tekst: "Los vandaag nog één puzzel op.", doel: "thuis" });
    if (weekdag(dag) === 7) uit.push({ id: `week:${weekNummer(dag)}:${dag}`, titel: "De weekstand is klaar", tekst: "Deel hem in de WhatsApp-groep.", doel: "stand" });
  }
  return uit;
}

// Het sleutelpaar voor webmeldingen wordt een keer gemaakt en in de database bewaard.
async function sleutels(): Promise<{ publicKey: string; privateKey: string }> {
  const lees = async () => (await sql("select waarde from instellingen where naam = 'webpush'"))[0]?.waarde;
  const er = await lees();
  if (er) return er;
  await sql("insert into instellingen (naam, waarde) values ('webpush', $1) on conflict do nothing", [JSON.stringify(webpush.generateVAPIDKeys())]);
  return lees();
}
export const openbareSleutel = async () => (await sleutels()).publicKey;

// Alleen de meldingendiensten van browsers, zodat niemand de server naar een ander adres kan laten sturen.
const DIENSTEN = [/(^|\.)push\.apple\.com$/, /^fcm\.googleapis\.com$/, /(^|\.)push\.services\.mozilla\.com$/, /(^|\.)notify\.windows\.com$/];

export async function meldAan(lid: number, a: unknown) {
  const ab = a as { endpoint?: string; keys?: { p256dh?: string; auth?: string } } | null;
  let host = "";
  try {
    const u = new URL(String(ab?.endpoint));
    if (u.protocol === "https:" && !u.port) host = u.hostname;
  } catch {}
  if (!DIENSTEN.some((d) => d.test(host)) || typeof ab?.keys?.p256dh !== "string" || typeof ab.keys.auth !== "string" || JSON.stringify(ab).length > 2000)
    throw new Spelfout("Meldingen werken niet in deze browser.");
  await sql("insert into webpush (endpoint, lid_id, sleutels) values ($1, $2, $3) on conflict (endpoint) do update set lid_id = excluded.lid_id, sleutels = excluded.sleutels", [
    ab.endpoint, lid, JSON.stringify({ p256dh: ab.keys.p256dh, auth: ab.keys.auth }),
  ]);
  await vinkAf(lid); // wat er al openstond, ziet de speler in de app
}
export const meldAf = (lid: number, endpoint: unknown) => sql("delete from webpush where lid_id = $1 and endpoint = $2", [lid, String(endpoint)]);

const nieuw = async (lid: number, m: Melding[]) => {
  if (!m.length) return [];
  const rijen = await sql("insert into verstuurd (lid_id, melding) select $1, unnest($2::text[]) on conflict do nothing returning melding", [lid, m.map((x) => x.id)]);
  return m.filter((x) => rijen.some((r) => r.melding === x.id));
};
export const vinkAf = async (lid: number) => void (await nieuw(lid, await meldingenVoor({ id: lid })));

// Stuurt wat nog niet verstuurd is. Vaker aanroepen kan dus geen kwaad.
export async function stuurMeldingen(spelers?: number[]) {
  const doelen = await sql(
    "select w.endpoint, w.sleutels, w.lid_id from webpush w join leden l on l.id = w.lid_id and l.actief where $1::int[] is null or w.lid_id = any($1)",
    [spelers ?? null],
  );
  if (!doelen.length) return;
  const { publicKey, privateKey } = await sleutels();
  const vapidDetails = { subject: "https://spelkast.vercel.app", publicKey, privateKey };
  for (const lid of new Set(doelen.map((d) => d.lid_id as number))) {
    for (const m of await nieuw(lid, await meldingenVoor({ id: lid }))) {
      await Promise.all(
        doelen.filter((d) => d.lid_id === lid).map(async (d) => {
          try {
            await webpush.sendNotification({ endpoint: d.endpoint, keys: d.sleutels }, JSON.stringify(m), { vapidDetails, TTL: 43200, timeout: 8000 });
          } catch (e) {
            const code = (e as { statusCode?: number }).statusCode;
            if (code === 404 || code === 410) await sql("delete from webpush where endpoint = $1", [d.endpoint]);
            else console.error("Webmelding", code ?? e);
          }
        }),
      );
    }
  }
}

// Kijkt of ergens de bedenktijd om is en stuurt de meldingen voor de webversie. Vercel doet dit maar een keer per dag;
// daarom lift dit mee met de Android-apps, die elk kwartier langskomen. Hoogstens eens per tien minuten.
export async function tik() {
  const geraakt = await ruimOp();
  const [mag] = await sql(
    "insert into instellingen (naam, waarde) values ('tik', to_jsonb(extract(epoch from now()))) on conflict (naam) do update set waarde = excluded.waarde where (instellingen.waarde)::text::numeric < extract(epoch from now()) - 600 returning 1 as ja",
  );
  if (mag) await stuurMeldingen();
  else if (geraakt.length) await stuurMeldingen(geraakt);
}
