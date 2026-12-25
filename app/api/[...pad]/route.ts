import { datumSleutel, uurNu, weekdag, weekNummer } from "@/lib/datum";
import { begin, speel, voorraad } from "@/lib/dag";
import { sql } from "@/lib/db";
import { Spelfout } from "@/lib/fout";
import { geldigEmail, Lid, metCode, metLink, schoonEmail, uitloggen, vraagCode, wieIsDit } from "@/lib/inlog";
import { duelLijst, haalPartij, mijnPartijen, nieuwePartij, zetInPartij } from "@/lib/partij";
import { DAGSPELLEN, spelNaam } from "@/lib/spellen/register";
import { leesDagen, maakStand, opsomming, Periode, reeksen, snelheidsbonus } from "@/lib/stand";
import { APP } from "@/lib/versie";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

type Lichaam = Record<string, unknown>;
const ledenLijst = () => sql<Lid>("select id, naam, kleur, beheerder, actief from leden where bevestigd order by lower(naam)");
const publiek = (l: Lid) => ({ id: l.id, naam: l.naam, kleur: l.kleur, actief: l.actief });

function schoonNaam(n: unknown): string {
  const naam = String(n ?? "").replace(/[*_~`\n]/g, "").trim().slice(0, 20);
  if (!naam) throw new Spelfout("Vul een naam in.");
  return naam;
}

async function thuis(lid: Lid) {
  const dag = datumSleutel();
  const [leden, alle, open, partijen] = await Promise.all([
    ledenLijst(),
    leesDagen(),
    sql("select spel from dagspellen where lid_id = $1 and dag = $2 and not klaar", [lid.id, dag]),
    mijnPartijen(lid.id),
  ]);
  const vandaag = alle.filter((r) => r.dag === dag);
  const bonus = snelheidsbonus(vandaag);
  const r = reeksen(alle, lid.id, dag);
  return {
    ik: { id: lid.id, naam: lid.naam, kleur: lid.kleur, beheerder: lid.beheerder, email: lid.email },
    leden: leden.map(publiek),
    dag,
    reeks: r.samen.nu,
    besteReeks: r.samen.beste,
    dagspellen: DAGSPELLEN.map((s) => {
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
              .map((x) => ({ lid: x.lid_id, punten: x.punten, bonus: bonus.get(x) ?? 0, ms: x.ms, gewonnen: x.gewonnen }))
              .sort((a, b) => b.punten + b.bonus - a.punten - a.bonus || a.ms - b.ms)
          : [],
      };
    }),
    duels: duelLijst(),
    partijen,
    app: APP,
  };
}

async function meldingen(lid: Lid) {
  const leden = await ledenLijst();
  const naam = (id: number) => leden.find((l) => l.id === id)?.naam ?? "Iemand";
  const partijen = await mijnPartijen(lid.id);
  const uit: { id: string; titel: string; tekst: string; doel: string }[] = [];
  for (const p of partijen) {
    const anderen = opsomming(p.spelers.filter((s) => s.id !== lid.id).map((s) => naam(s.id)));
    if (!p.klaar && p.spelers.find((s) => s.id === lid.id)?.aanZet) {
      uit.push({ id: `beurt:${p.id}:${p.sleutel}`, titel: `${spelNaam(p.spel)}: jij bent`, tekst: `Partij tegen ${anderen}`, doel: `partij/${p.id}` });
    }
    if (p.klaar) {
      const eersten = p.spelers.filter((s) => s.plek === 1).map((s) => (s.id === lid.id ? "jij" : naam(s.id)));
      const wie = opsomming(eersten);
      uit.push({
        id: `klaar:${p.id}`,
        titel: `${spelNaam(p.spel)} is afgelopen`,
        tekst: eersten.length > 1 ? `Gelijkspel: ${wie}` : wie === "jij" ? "Jij hebt gewonnen!" : `${wie} heeft gewonnen`,
        doel: `partij/${p.id}`,
      });
    }
  }
  const dag = datumSleutel();
  const uur = uurNu();
  if (uur >= 19) {
    const alle = await leesDagen();
    const mijn = reeksen(alle, lid.id, dag).samen.nu;
    if (mijn >= 2 && !alle.some((r) => r.lid_id === lid.id && r.dag === dag))
      uit.push({ id: `reeks:${dag}`, titel: `Je reeks van ${mijn} dagen loopt af`, tekst: "Los vandaag nog één puzzel op.", doel: "thuis" });
    if (weekdag(dag) === 7) uit.push({ id: `week:${weekNummer(dag)}:${dag}`, titel: "De weekstand is klaar", tekst: "Deel hem in de WhatsApp-groep.", doel: "stand" });
  }
  return { meldingen: uit, app: APP };
}

async function suggesties(lid: Lid) {
  return {
    suggesties: await sql(
      `select s.id, s.lid_id as lid, s.tekst, s.status, (select count(*)::int from stemmen t where t.suggestie_id = s.id) as stemmen,
         exists (select 1 from stemmen t where t.suggestie_id = s.id and t.lid_id = $1) as "ikStem"
       from suggesties s order by (s.status = 'open') desc, stemmen desc, s.id desc limit 100`,
      [lid.id],
    ),
  };
}

async function verwerk(req: Request, pad: string[], methode: string): Promise<unknown> {
  const l: Lichaam = methode === "POST" ? await req.json().catch(() => ({})) : {};
  const url = new URL(req.url);
  const route = `${methode} ${pad.map((p) => (/^\d+$/.test(p) ? "#" : p)).join("/")}`;
  const nr = Number(pad.find((p) => /^\d+$/.test(p)));

  if (route === "POST inlog/vraag") {
    await vraagCode(l.email, process.env.SPELKAST_ADRES || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : url.origin));
    return { ok: true };
  }
  if (route === "POST inlog/code") return { token: await metCode(l.email, l.code) };
  if (route === "POST inlog/link") return { token: await metLink(l.t) };

  const lid = await wieIsDit(req);
  if (pad[0] === "dag" && pad.length === 3 && methode === "POST") {
    if (pad[2] === "begin") return begin(lid.id, pad[1]);
    if (pad[2] === "zetten") return speel(lid.id, pad[1], String(l.dag), l.zetten);
  }
  switch (route) {
    case "GET thuis":
      return thuis(lid);
    case "GET meldingen":
      return meldingen(lid);
    case "GET stand": {
      const p = url.searchParams.get("periode");
      return maakStand((["week", "maand", "alles"].includes(p ?? "") ? p : "week") as Periode, (await ledenLijst()).filter((x) => x.actief));
    }
    case "POST partijen":
      return haalPartij(lid.id, await nieuwePartij(lid.id, String(l.spel), l.spelers));
    case "GET partijen/#":
      return haalPartij(lid.id, nr);
    case "POST partijen/#/zet":
      return zetInPartij(lid.id, nr, (l.zet ?? {}) as Record<string, unknown>);
    case "GET suggesties":
      return suggesties(lid);
    case "POST suggesties": {
      const tekst = String(l.tekst ?? "").trim().slice(0, 300);
      if (tekst.length < 3) throw new Spelfout("Schrijf eerst je idee op.");
      const [{ id }] = await sql("insert into suggesties (lid_id, tekst) values ($1, $2) returning id", [lid.id, tekst]);
      await sql("insert into stemmen (suggestie_id, lid_id) values ($1, $2)", [id, lid.id]);
      return suggesties(lid);
    }
    case "POST suggesties/#/stem": {
      const weg = await sql("delete from stemmen where suggestie_id = $1 and lid_id = $2 returning 1", [nr, lid.id]);
      if (!weg.length) await sql("insert into stemmen (suggestie_id, lid_id) select id, $2 from suggesties where id = $1 on conflict do nothing", [nr, lid.id]);
      return suggesties(lid);
    }
    case "POST profiel":
      await sql("update leden set naam = $2, kleur = $3 where id = $1", [lid.id, schoonNaam(l.naam), Math.max(0, Math.min(11, Math.trunc(Number(l.kleur)) || 0))]);
      return thuis({ ...lid, naam: schoonNaam(l.naam), kleur: Math.max(0, Math.min(11, Math.trunc(Number(l.kleur)) || 0)) });
    case "POST uitloggen":
      await uitloggen(req);
      return { ok: true };
  }

  // Alleen voor de beheerder
  if (!lid.beheerder) throw new Spelfout("Dit kan alleen de beheerder.", 403);
  const beheer = async () => ({ leden: await sql("select id, naam, email, kleur, beheerder, actief from leden where bevestigd order by lower(naam)"), voorraad: await voorraad() });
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
      await sql("update suggesties set status = $2 where id = $1", [nr, ["open", "gemaakt", "nee"].includes(String(l.status)) ? l.status : "open"]);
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
