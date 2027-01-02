import { naamProbleem } from "@/lib/namen";
import { BEWAARDAGEN, naarGitHub, ruimIdeeenOp, SOORTEN } from "@/lib/ideeen";
import { after } from "next/server";
import { timingSafeEqual } from "node:crypto";
import { datumSleutel, plusDagen } from "@/lib/datum";
import { begin, maakKlaar, meld, pauzeer, speel, voorraad } from "@/lib/dag";
import { sql } from "@/lib/db";
import { Spelfout } from "@/lib/fout";
import { geldigEmail, ipVan, Lid, metCode, metLink, schoonEmail, uitloggen, vraagCode, wieIsDit } from "@/lib/inlog";
import { ledenLijst, meldAan, meldAf, meldingenVoor, openbareSleutel, stuurMeldingen, tik, vinkAf } from "@/lib/melding";
import { duelLijst, haalPartij, mijnPartijen, nieuwePartij, ruimOp, weiger, zagUitslag, zetInPartij } from "@/lib/partij";
import { DAGSPELLEN, DUELS } from "@/lib/spellen/register";
import { bekersVan, klassement, leesDagen, ledenNu, medailles, oudeKast, oudeStand, Periode, PERIODES, prijzenkast, reeksen } from "@/lib/stand";
import { botsSpelen } from "@/lib/bots";
import { bekijkCode, dagenAlleen, doeMee, genoten, kamersVan, kamersVoorApp, kies, maakBeheerder, maakThuis, startKamer, uitAlleKamers, uitnodigingInfo, verlaat, vernieuwCode, verwijder, hernoem } from "@/lib/kamers";
import AVATARS from "@/data/avatars.json";
import { APP } from "@/lib/versie";
import { paneel, paneelActie, paneelIn, paneelToegang } from "@/lib/paneel";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Lichaam = Record<string, unknown>;
const publiek = (l: Lid) => ({ id: l.id, naam: l.naam, kleur: l.kleur, avatar: l.avatar, actief: l.actief });

function schoonNaam(n: unknown): string {
  const naam = String(n ?? "").replace(/[*_~`\n]/g, "").trim().slice(0, 20);
  const probleem = naamProbleem(naam);
  if (probleem) throw new Spelfout(probleem);
  return naam;
}

// Hoogstens zes favoriete puzzels en vier favoriete Samen-spellen. Wie niets koos, krijgt de eerste.
const VAST = { dag: 6, samen: 4 };
const orde = (alle: { id: string }[], gekozen: string[] | undefined, max: number) => {
  const er = (gekozen ?? []).filter((id) => alle.some((s) => s.id === id));
  return (er.length ? er : alle.map((s) => s.id)).slice(0, max);
};
const opVolgorde = <T extends { id: string }>(l: T[], eerst: string[]) => [...eerst.map((id) => l.find((s) => s.id === id)!), ...l.filter((s) => !eerst.includes(s.id))];

async function thuis(lid: Lid) {
  const dag = datumSleutel();
  const kamers = await kamersVan(lid.id);
  const wij = genoten(kamers, lid.id);
  const [leden, alle, open, partijen, bekerLijst] = await Promise.all([
    ledenLijst(),
    leesDagen([...wij]),
    sql("select spel from dagspellen where lid_id = $1 and dag = $2 and not klaar", [lid.id, dag]),
    mijnPartijen(lid.id),
    bekersVan(kamers, dag),
  ]);
  // Je ziet de spelers uit je kamers, en wie verder nog in je partijen zit.
  const zichtbaar = new Set([...wij, ...partijen.flatMap((p) => p.spelers.map((s) => s.id))]);
  const vandaag = alle.filter((r) => r.dag === dag);
  const favorieten = { dag: orde(DAGSPELLEN, lid.favorieten?.dag, VAST.dag), samen: orde(DUELS, lid.favorieten?.samen, VAST.samen) };
  const r = reeksen(alle, lid.id, dag);
  return {
    ik: { id: lid.id, naam: lid.naam, kleur: lid.kleur, avatar: lid.avatar, beheerder: lid.beheerder, email: lid.email },
    leden: leden.filter((l) => zichtbaar.has(l.id)).map(publiek),
    kamers: kamersVoorApp(kamers, lid.id),
    dag,
    reeks: r.samen.nu,
    // Nieuwe spelers zien eerst de kennismaking: een kamer openen en mensen uitnodigen.
    welkom: lid.welkom !== false,
    // Zit je alleen, dan het aantal dagen dat je reeks nog meetelt (0 als die tijd om is). Anders null.
    alleen: dagenAlleen(kamers, lid.id, lid.gemaakt ?? new Date()),
    besteReeks: r.samen.beste,
    favorieten,
    // Bekers die nog niet in de kast zijn gezet; de app laat ze een voor een zien.
    nieuweBekers: bekerLijst.filter((b) => b.lid === lid.id && !(lid.gezien ?? []).includes(b.id)),
    dagspellen: opVolgorde(DAGSPELLEN, favorieten.dag).map((s) => {
      const mijn = vandaag.find((x) => x.spel === s.id && x.lid_id === lid.id);
      return {
        id: s.id,
        naam: s.naam,
        status: mijn ? "klaar" : open.some((o) => o.spel === s.id) ? "bezig" : "open",
        reeks: r.perSpel[s.id].nu,
        // De uitslagen van anderen zijn pas te zien als je zelf klaar bent.
        gespeeld: vandaag.filter((x) => x.spel === s.id).map((x) => x.lid_id),
        uitslagen: mijn
          ? vandaag
              .filter((x) => x.spel === s.id)
              .map((x) => ({ lid: x.lid_id, punten: x.punten, bonus: 0, score: x.punten, ms: x.ms, gewonnen: x.gewonnen }))
              .sort((a, b) => b.punten - a.punten || a.ms - b.ms)
          : [],
      };
    }),
    duels: opVolgorde(duelLijst(), favorieten.samen),
    partijen,
    app: APP,
  };
}

async function suggesties(lid: Lid) {
  return {
    bewaardagen: BEWAARDAGEN,
    suggesties: await sql(
      // Je ziet alleen je eigen ideeën; de beheerder ziet ze allemaal.
      `select s.id, s.lid_id as lid, s.tekst, s.soort, s.spel, s.status, (select count(*)::int from stemmen t where t.suggestie_id = s.id) as stemmen,
         exists (select 1 from stemmen t where t.suggestie_id = s.id and t.lid_id = $1) as "ikStem"
       from suggesties s where s.lid_id = $1 or $2 order by (s.status = 'open') desc, s.id desc limit 100`,
      [lid.id, lid.beheerder],
    ),
  };
}

// Na een zet krijgen de anderen bericht; wie zelf speelt, ziet het al.
function naBeurt<T>(speler: number, nr: number, partij: T): T {
  after(async () => {
    try {
      await vinkAf(speler);
      const mee = await sql("select lid_id from partij_spelers where partij_id = $1 and lid_id <> $2", [nr, speler]);
      await stuurMeldingen(mee.map((m) => m.lid_id));
    } catch (e) {
      console.error("Meldingen", e);
    }
  });
  return partij;
}

async function verwerk(req: Request, pad: string[], methode: string): Promise<unknown> {
  const l: Lichaam = methode === "POST" ? await req.json().catch(() => ({})) : {};
  const url = new URL(req.url);
  const route = `${methode} ${pad.map((p) => (/^\d+$/.test(p) ? "#" : p)).join("/")}`;
  const nr = Number(pad.find((p) => /^\d+$/.test(p)));

  if (route === "POST inlog/vraag") {
    await vraagCode(l.email, process.env.SPELKAST_ADRES || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : url.origin), ipVan(req));
    return { ok: true };
  }
  if (route === "POST inlog/code") return { token: await metCode(l.email, l.code, ipVan(req)) };
  if (route === "POST inlog/link") return { token: await metLink(l.t) };

  // Wie met een uitnodigingslink binnenkomt, ziet al voor het inloggen in welke kamer.
  if (route === "GET uitnodiging") return uitnodigingInfo(url.searchParams.get("code"), url.searchParams.get("van"), ipVan(req));

  if (route === "GET ideeen/opruimen") {
    // Doet alleen iets als er ideeën op GitHub moeten of over tijd zijn, dus iedereen mag hem aanroepen.
    await ruimIdeeenOp();
    return { ok: true };
  }

  if (route === "GET avond") {
    // Elke avond door Vercel aangeroepen. Vercel stuurt de geheime sleutel CRON_SECRET mee; zonder die sleutel gebeurt er niets.
    const geheim = process.env.CRON_SECRET;
    if (geheim && req.headers.get("authorization") !== `Bearer ${geheim}`) throw new Spelfout("Niet toegestaan.", 401);
    await maakKlaar();
    await ruimOp();
    await ruimIdeeenOp().catch((e) => console.error("Ideeën opruimen", e));
    await sql("delete from codepogingen where gemaakt < now() - interval '2 days'");
    await sql("delete from kamerpogingen where gemaakt < now() - interval '2 days'");
    await sql("delete from aanmeldingen where gemaakt < now() - interval '2 days'");
    await sql("delete from uitnodigpogingen where gemaakt < now() - interval '2 days'");
    await stuurMeldingen();
    return { ok: true };
  }

  // Het losse beheerpaneel op /beheer, met een eigen wachtwoord.
  if (route === "POST paneel/in") return paneelIn(l.wachtwoord, ipVan(req));
  if (pad[0] === "paneel") {
    paneelToegang(req);
    if (route === "GET paneel") return paneel();
    if (methode === "POST" && pad.length === 2) return paneelActie(pad[1], l);
  }

  if (route === "GET telling") {
    // Aantallen voor de beheerder, zonder e-mailadressen of namen van spelers. Alleen met de sleutel SPELKAST_TELSLEUTEL.
    const sleutel = process.env.SPELKAST_TELSLEUTEL, mee = req.headers.get("authorization") ?? "";
    const [a, b] = [Buffer.from(mee), Buffer.from(`Bearer ${sleutel}`)];
    if (!sleutel || a.length !== b.length || !timingSafeEqual(a, b)) throw new Spelfout("Niet toegestaan.", 401);
    return telling();
  }

  const lid = await wieIsDit(req);
  // Eerst kijken of ergens de bedenktijd om is, zodat niemand een oude stand ziet of nog te laat een zet doet.
  if (["thuis", "meldingen", "partijen", "stand", "ranglijst"].includes(pad[0])) {
    const geraakt = await ruimOp();
    if (geraakt.length || pad[0] === "meldingen") after(() => (pad[0] === "meldingen" ? tik() : Promise.resolve()).then(() => (geraakt.length ? stuurMeldingen(geraakt) : undefined)).catch((e) => console.error("Meldingen", e)));
  }
  if (pad[0] === "dag" && pad.length === 3 && methode === "POST") {
    if (pad[2] === "begin") return begin(lid.id, pad[1]);
    if (pad[2] === "zetten") return speel(lid.id, pad[1], String(l.dag), l.zetten);
    if (pad[2] === "meld") return meld(lid.id, pad[1], String(l.dag));
    if (pad[2] === "pauze" || pad[2] === "verder") return pauzeer(lid.id, pad[1], String(l.dag), pad[2] === "pauze");
  }
  switch (route) {
    case "GET thuis":
      return thuis(lid);
    case "GET meldingen":
      return { meldingen: await meldingenVoor(lid), app: APP };
    case "GET medailles":
      return medailles(kies(await kamersVan(lid.id), url.searchParams.get("kamer")), Number(url.searchParams.get("jaar")) || undefined);
    case "GET klassement": {
      const spel = url.searchParams.get("spel") ?? "";
      const p = url.searchParams.get("periode") as Periode;
      if (![...DAGSPELLEN, ...DUELS].some((s) => s.id === spel)) throw new Spelfout("Dit spel bestaat niet.", 404);
      return klassement(spel, PERIODES.includes(p) ? p : "week", kies(await kamersVan(lid.id), url.searchParams.get("kamer")), Number(url.searchParams.get("terug")) || 0);
    }
    case "GET prijzenkast/#": {
      // Alleen de kast van iemand uit dezelfde kamer.
      const kamers = await kamersVan(lid.id);
      const gevraagd = url.searchParams.get("kamer");
      const k = gevraagd ? kies(kamers, gevraagd) : (kamers.find((x) => x.leden.some((m) => m.lid === nr && m.tot === null)) ?? null);
      if (nr !== lid.id && !k?.leden.some((m) => m.lid === nr && m.tot === null)) throw new Spelfout("Deze speler zit niet in je kamer.", 404);
      return prijzenkast(nr, k);
    }
    case "POST kamers":
      await startKamer(lid.id, l.naam);
      return thuis(lid);
    case "GET kamers/code":
      return bekijkCode(lid.id, url.searchParams.get("code"));
    case "POST kamers/meedoen":
      await doeMee(lid.id, l.code);
      return thuis({ ...lid, welkom: true });
    case "POST kamers/#/thuis":
      await maakThuis(lid.id, nr);
      return thuis(lid);
    case "POST welkom":
      await sql("update leden set welkom = true where id = $1", [lid.id]);
      return thuis({ ...lid, welkom: true });
    case "POST kamers/#/naam":
      await hernoem(lid.id, nr, l.naam);
      return thuis(lid);
    case "POST kamers/#/code":
      await vernieuwCode(lid.id, nr);
      return thuis(lid);
    case "POST kamers/#/verlaat":
      await verlaat(lid.id, nr);
      return thuis(lid);
    case "POST kamers/#/leden/#/beheerder":
      await maakBeheerder(lid.id, nr, Number(pad[3]));
      return thuis(lid);
    case "POST kamers/#/leden/#/weg":
      await verwijder(lid.id, nr, Number(pad[3]));
      return thuis(lid);
    case "POST bekers/gezien": {
      const ids = (Array.isArray(l.ids) ? l.ids : []).map(String).slice(0, 200);
      await sql("update leden set gezien = (select coalesce(jsonb_agg(distinct x), '[]') from jsonb_array_elements_text(gezien || $2::jsonb) x) where id = $1", [lid.id, JSON.stringify(ids)]);
      return { ok: true };
    }
    // Voor oudere apps
    case "GET stand":
    {
      const k = kies(await kamersVan(lid.id), null), ids = new Set(k ? ledenNu(k).map((x) => x.id) : [lid.id]);
      return oudeStand(url.searchParams.get("periode") ?? "week", (await ledenLijst()).filter((x) => x.actief && ids.has(x.id)));
    }
    case "GET ranglijst":
      return { spel: url.searchParams.get("spel") ?? "partijen", soort: DAGSPELLEN.some((s) => s.id === url.searchParams.get("spel")) ? "puzzel" : "rating", vanaf: 1, rang: [] };
    case "GET kast/#":
      return oudeKast(nr, kies(await kamersVan(nr), null));
    case "POST favorieten": {
      const lijst = (x: unknown, alle: { id: string }[], max: number) => orde(alle, Array.isArray(x) ? [...new Set(x.map(String))] : [], max);
      const favorieten = { dag: lijst(l.dag, DAGSPELLEN, VAST.dag), samen: lijst(l.samen, DUELS, VAST.samen) };
      await sql("update leden set favorieten = $2 where id = $1", [lid.id, JSON.stringify(favorieten)]);
      return thuis({ ...lid, favorieten });
    }
    case "POST partijen": {
      const id = await nieuwePartij(lid.id, String(l.spel), l.spelers);
      await botsSpelen(id, zetInPartij);
      return naBeurt(lid.id, id, await haalPartij(lid.id, id));
    }
    case "GET partijen/#":
      return haalPartij(lid.id, nr, Number(url.searchParams.get("versie")) || undefined);
    case "POST partijen/#/weiger": {
      const mee = await weiger(lid.id, nr);
      if (!mee) throw new Spelfout("Je bent al begonnen of de partij is afgelopen. Weigeren kan niet meer.");
      after(() => stuurMeldingen(mee).catch((e) => console.error("Meldingen", e)));
      return thuis(lid);
    }
    case "POST partijen/gezien":
      await zagUitslag(lid.id, (Array.isArray(l.ids) ? l.ids : []).map(Number).filter(Number.isInteger).slice(0, 100));
      return { ok: true };
    case "POST partijen/#/zet": {
      const na = await zetInPartij(lid.id, nr, (l.zet ?? {}) as Record<string, unknown>);
      // In de demokamer van het testaccount speelt een bot meteen terug.
      return naBeurt(lid.id, nr, (await botsSpelen(nr, zetInPartij)) ? await haalPartij(lid.id, nr) : na);
    }
    case "GET webpush":
      return { sleutel: await openbareSleutel() };
    case "POST webpush":
      await meldAan(lid.id, l.abonnement);
      return { ok: true };
    case "POST webpush/weg":
      await meldAf(lid.id, l.endpoint);
      return { ok: true };
    case "GET suggesties":
      return suggesties(lid);
    case "POST suggesties": {
      const tekst = String(l.tekst ?? "").trim().slice(0, 300);
      if (tekst.length < 3) throw new Spelfout("Schrijf eerst je idee op.");
      const soort = Object.hasOwn(SOORTEN, String(l.soort)) ? String(l.soort) : "overig";
      // Bij een bestaand spel zeg je welk spel. Oudere apps sturen geen spel mee; dat mag.
      const spel = soort === "verbetering" && [...DAGSPELLEN, ...DUELS].some((s) => s.id === l.spel) ? String(l.spel) : null;
      const [{ id }] = await sql("insert into suggesties (lid_id, tekst, soort, spel) values ($1, $2, $3, $4) returning id", [lid.id, tekst, soort, spel]);
      await sql("insert into stemmen (suggestie_id, lid_id) values ($1, $2)", [id, lid.id]);
      after(() =>
        naarGitHub(id, soort, tekst, `${lid.naam} (speler ${lid.id})`, "", spel)
          .then(async (u) => {
            if (u === "ok") await sql("update suggesties set op_github = true where id = $1", [id]);
            else console.error("Idee naar GitHub", u);
          })
          .catch((e) => console.error("Idee naar GitHub", e)),
      );
      return suggesties(lid);
    }
    case "POST suggesties/#/stem": {
      const weg = await sql("delete from stemmen where suggestie_id = $1 and lid_id = $2 returning 1", [nr, lid.id]);
      if (!weg.length) await sql("insert into stemmen (suggestie_id, lid_id) select id, $2 from suggesties where id = $1 on conflict do nothing", [nr, lid.id]);
      return suggesties(lid);
    }
    case "POST profiel": {
      const naam = schoonNaam(l.naam), kleur = Math.max(0, Math.min(11, Math.trunc(Number(l.kleur)) || 0));
      // Oudere apps sturen geen avatar mee; dan blijft staan wat er stond.
      const avatar = l.avatar === undefined ? lid.avatar : AVATARS.some((a) => a.id === l.avatar) ? String(l.avatar) : "";
      await sql("update leden set naam = $2, kleur = $3, avatar = $4 where id = $1", [lid.id, naam, kleur, avatar]);
      return thuis({ ...lid, naam, kleur, avatar });
    }
    case "POST account/verwijder": {
      // Je account gaat weg: naam, mailadres, plaatje, sessies, meldingen en ideeën. Gespeelde partijen en
      // puzzels blijven anoniem staan, zodat de standen van anderen kloppen.
      if (l.zeker !== true) throw new Spelfout("Bevestig dat je je account wilt verwijderen.");
      await sql(
        `update leden set naam = 'Oud-speler', email = 'weg-' || id || '@verwijderd.invalid', avatar = '', actief = false, bevestigd = false, beheerder = false,
         favorieten = '{}'::jsonb, gezien = '[]'::jsonb where id = $1`,
        [lid.id],
      );
      for (const t of ["sessies", "inlogcodes", "webpush", "verstuurd", "stemmen", "suggesties"]) await sql(`delete from ${t} where lid_id = $1`, [lid.id]);
      await uitAlleKamers(lid.id);
      return { ok: true };
    }
    case "POST uitloggen":
      await uitloggen(req);
      return { ok: true };
  }

  // Alleen voor de beheerder
  if (!lid.beheerder) throw new Spelfout("Dit kan alleen de beheerder.", 403);
  const beheer = async () => ({ leden: await sql("select id, naam, email, kleur, avatar, beheerder, actief from leden where bevestigd order by lower(naam)"), voorraad: await voorraad() });
  switch (route) {
    case "GET beheer":
      return beheer();
    case "POST beheer/leden": {
      const email = schoonEmail(l.email);
      if (!geldigEmail(email)) throw new Spelfout("Dat is geen geldig e-mailadres.");
      const naam = schoonNaam(l.naam);
      const [{ n }] = await sql("select count(*)::int as n from leden where bevestigd", []);
      await sql("insert into leden (naam, email, kleur) values ($1, $2, $3) on conflict (email) do update set naam = excluded.naam, actief = true, bevestigd = true", [naam, email, n % 12]);
      return beheer();
    }
    case "POST beheer/leden/#": {
      if (nr === lid.id) throw new Spelfout("Je kunt jezelf niet uitzetten.");
      await sql("update leden set actief = $2 where id = $1", [nr, !!l.actief]);
      if (!l.actief) await sql("delete from sessies where lid_id = $1", [nr]);
      return beheer();
    }
    case "POST beheer/suggesties/#":
      await sql("update suggesties set status = $2, afgehandeld = case when $2 = 'open' then null else coalesce(afgehandeld, now()) end where id = $1", [nr, ["open", "gemaakt", "nee"].includes(String(l.status)) ? l.status : "open"]);
      return suggesties(lid);
  }
  throw new Spelfout("Deze pagina bestaat niet.", 404);
}

async function antwoord(req: Request, ctx: { params: Promise<{ pad: string[] }> }) {
  try {
    const { pad } = await ctx.params;
    return Response.json(await verwerk(req, pad, req.method), { headers: { "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof Spelfout) return Response.json({ fout: e.message }, { status: e.status });
    console.error(e);
    return Response.json({ fout: "Er ging iets mis op de server. Probeer het zo nog eens." }, { status: 500 });
  }
}

export { antwoord as GET, antwoord as POST };

// Hoeveel spelers en kamers er zijn, en wat er de laatste dagen bij kwam.
async function telling() {
  const vandaag = datumSleutel();
  const [spelers] = await sql("select count(*) filter (where bevestigd and actief and not bot)::int as spelers, count(*) filter (where bevestigd and gemaakt > now() - interval '3 days')::int as nieuw3, count(*) filter (where bevestigd and gemaakt > now() - interval '7 days')::int as nieuw7 from leden");
  const [spel] = await sql("select count(distinct lid_id) filter (where dag = $1)::int as vandaag, count(distinct lid_id) filter (where dag >= $2)::int as week from dagspellen", [vandaag, plusDagen(vandaag, -6)]);
  // Per dagspel: hoe vaak begonnen en uitgespeeld, door hoeveel spelers, in totaal en de laatste zeven dagen.
  const perSpel = await sql(`select spel, count(*)::int as keer, count(*) filter (where klaar)::int as klaar, count(distinct lid_id)::int as spelers,
      count(*) filter (where dag >= $1)::int as week from dagspellen group by spel order by count(*) desc`, [plusDagen(vandaag, -6)]);
  const samen = await sql(`select p.spel, count(distinct p.id)::int as partijen, count(distinct p.id) filter (where p.gemaakt > now() - interval '7 days')::int as week,
      count(distinct s.lid_id)::int as spelers from partijen p join partij_spelers s on s.partij_id = p.id group by p.spel order by count(distinct p.id) desc`);
  const kamers = await sql("select k.naam, k.gemaakt, (select count(*)::int from kamerleden m where m.kamer_id = k.id and m.tot is null) as leden from kamers k order by k.gemaakt");
  return { dag: vandaag, ...spelers, speeldenVandaag: spel.vandaag, speeldenDezeWeek: spel.week, perSpel, samen, kamers: kamers.map((k) => ({ naam: k.naam, leden: k.leden, gemaakt: new Date(k.gemaakt).toISOString().slice(0, 10) })) };
}
