import { randomInt } from "node:crypto";
import { sql, transactie } from "./db";
import { datumSleutel } from "./datum";
import { duel } from "./spellen/register";
import { willekeurigeVloot, ZN } from "./spellen/zeeslag-regels";
import { LIJNTAL, naast, randen } from "./spellen/kamertje-regels";

// Twee computerspelers voor de demokamer van het testaccount van Google Play. Zo kunnen de controleurs
// ook de Samen-spellen openen en spelen. Bots zitten alleen in die kamer en loggen nooit in.
export const BOTS = [
  { email: "bot-bas@spelkamer.invalid", naam: "Bot Bas", kleur: 4 },
  { email: "bot-bo@spelkamer.invalid", naam: "Bot Bo", kleur: 9 },
];
const DEMOKAMER = "Demokamer";

const rng = () => randomInt(0, 2 ** 32) / 2 ** 32;
const kies = <T,>(l: T[]): T => l[Math.floor(rng() * l.length)];

/** Zorgt dat de bots bestaan en samen met dit lid in een eigen, gestarte demokamer zitten. */
export async function zorgVoorDemokamer(lid: number) {
  await transactie(async (c) => {
    await c.query("select pg_advisory_xact_lock(7734002)");
    const bots: number[] = [];
    for (const b of BOTS) {
      const { rows } = await c.query(
        `insert into leden (naam, email, kleur, bevestigd, bot) values ($1, $2, $3, true, true)
         on conflict (email) do update set actief = true, bevestigd = true, bot = true returning id`,
        [b.naam, b.email, b.kleur],
      );
      bots.push(rows[0].id);
    }
    const vandaag = datumSleutel();
    let { rows } = await c.query(
      "select k.id from kamers k join kamerleden m on m.kamer_id = k.id and m.tot is null where k.naam = $1 and m.lid_id = $2 limit 1",
      [DEMOKAMER, lid],
    );
    for (let poging = 0; !rows[0] && poging < 10; poging++)
      ({ rows } = await c.query(
        "insert into kamers (naam, code, door, gestart) values ($1, translate(upper(substr(md5(random()::text), 1, 6)), '01', 'XY'), $2, $3) on conflict (code) do nothing returning id",
        [DEMOKAMER, lid, vandaag],
      ));
    const k = rows[0].id as number;
    await c.query("update kamers set gestart = coalesce(gestart, $2) where id = $1", [k, vandaag]);
    for (const [i, wie] of [lid, ...bots].entries())
      await c.query(
        `insert into kamerleden (kamer_id, lid_id, sinds, beheerder) select $1, $2, $3, $4
         where not exists (select 1 from kamerleden where kamer_id = $1 and lid_id = $2 and tot is null)`,
        [k, wie, vandaag, i === 0],
      );
    await c.query("update leden set thuiskamer = $2 where id = $1", [lid, k]);
  });
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type S = any;

/** Een zet voor deze bot. Zwak maar altijd geldig; bij twijfel geeft de bot een beurt weg. */
function botZet(spel: string, s: S, bot: number): Record<string, unknown> {
  switch (spel) {
    case "schaken":
    case "dammen": {
      const d = duel(spel)!;
      const b = d.beeld(s, bot, Date.now()) as { zetten: { p: number[]; x?: string }[]; bord: string };
      // Bij schaken liefst iets slaan; bij dammen is slaan al verplicht.
      const slaan = b.zetten.filter((z) => b.bord[z.p[z.p.length - 1]] && b.bord[z.p[z.p.length - 1]] !== ".");
      const z = kies(slaan.length ? slaan : b.zetten);
      return { soort: "zet", p: z.p, ...(z.x ? { x: z.x } : {}) };
    }
    case "kamertje": {
      const vrij = [...Array(LIJNTAL).keys()].filter((l) => s.strepen[l] === null);
      const zijden = (k: number, extra: number) => randen(k).filter((x) => s.strepen[x] !== null || x === extra).length;
      const sluit = vrij.filter((l) => naast(l).some((k) => zijden(k, l) === 4));
      const veilig = vrij.filter((l) => naast(l).every((k) => zijden(k, l) < 3));
      return { soort: "zet", l: kies(sluit.length ? sluit : veilig.length ? veilig : vrij) };
    }
    case "zeeslag": {
      if (!s.vloot[bot]) return { soort: "vloot", schepen: willekeurigeVloot(rng) };
      const d = duel(spel)!;
      const b = d.beeld(s, bot, Date.now()) as { schoten: number; raak: number[]; mis: number[]; gezonken: (number[] | null)[] };
      const al = new Set([...b.raak, ...b.mis]);
      const gezonken = new Set(b.gezonken.flat().filter((x): x is number => x !== null));
      const buren = (i: number) => [i - ZN, i + ZN, i % ZN ? i - 1 : -1, (i + 1) % ZN ? i + 1 : -1].filter((x) => x >= 0 && x < ZN * ZN);
      const jacht = [...new Set(b.raak.filter((i) => !gezonken.has(i)).flatMap(buren))].filter((i) => !al.has(i));
      const rest = [...Array(ZN * ZN).keys()].filter((i) => !al.has(i) && !jacht.includes(i));
      const cellen: number[] = [];
      while (cellen.length < b.schoten && (jacht.length || rest.length)) {
        const bron = jacht.length ? jacht : rest;
        cellen.push(bron.splice(Math.floor(rng() * bron.length), 1)[0]);
      }
      return { soort: "vuur", cellen };
    }
    case "quiz": {
      const nr = s.antwoorden[bot].length;
      if (s.gestart[bot] === null) return { soort: "volgende" };
      const v = s.vragen[nr];
      // Ongeveer zes op de tien goed.
      return { soort: "antwoord", nr, keuze: rng() < 0.6 ? v.juist : Math.floor(rng() * v.opties.length) };
    }
    case "krabbel": {
      const teken = s.tekeningen.findIndex((t: S) => t.door === bot && !t.woord && !t.weg);
      if (teken >= 0) return { soort: "teken", nr: teken, keuze: 0, lijnen: smiley() };
      const nr = s.tekeningen.findIndex((t: S) => t.woord && !t.weg && t.door !== bot && t.punten[bot] === undefined);
      const t = s.tekeningen[nr];
      const fout = t.keuzes.filter((w: string) => w !== t.woord && !(t.gokken[bot] ?? []).includes(w));
      // Eerst een keer mis, daarna goed.
      return { soort: "raad", nr, tekst: (t.gokken[bot] ?? []).length || !fout.length ? t.woord : fout[0] };
    }
    case "letterbak": {
      if (s.start[bot] === null) return { soort: "start" };
      const te = (s.langste as string[]).slice(-5).filter((w) => !s.woorden[bot].includes(w));
      return te.length && s.woorden[bot].length < 4 ? { soort: "woord", w: te[0] } : { soort: "klaar" };
    }
    default:
      // Woordbouwer: de bot legt geen woorden en past.
      return { soort: "pas" };
  }
}

/** Een eenvoudig lachend gezicht als tekening van de bot. */
function smiley(): number[][] {
  const cirkel = (cx: number, cy: number, r: number, van = 0, tot = 2 * Math.PI) => {
    const l: number[] = [0, 8];
    for (let i = 0; i <= 24; i++) {
      const a = van + ((tot - van) * i) / 24;
      l.push(Math.round(cx + r * Math.cos(a)), Math.round(cy + r * Math.sin(a)));
    }
    return l;
  };
  return [cirkel(500, 500, 300), cirkel(400, 420, 30), cirkel(600, 420, 30), cirkel(500, 520, 160, 0.2 * Math.PI, 0.8 * Math.PI)];
}

/** Laat de bots in deze partij hun zetten doen tot een mens aan de beurt is. */
export async function botsSpelen(id: number, doe: (lid: number, id: number, zet: Record<string, unknown>) => Promise<unknown>): Promise<boolean> {
  let gedaan = false;
  for (let ronde = 0; ronde < 200; ronde++) {
    const [p] = await sql("select spel, stand, status from partijen where id = $1", [id]);
    if (!p || p.status !== "bezig") return gedaan;
    const d = duel(p.spel);
    if (!d) return gedaan;
    const aan = d.aanZet(p.stand);
    const [bot] = await sql<{ id: number }>("select id from leden where bot and id = any($1) limit 1", [aan]);
    if (!bot) return gedaan;
    gedaan = true;
    try {
      await doe(bot.id, id, botZet(p.spel, p.stand, bot.id));
    } catch (e) {
      console.error("Bot", p.spel, id, e instanceof Error ? e.message : e);
      // Lukt een zet niet, dan stopt de bot liever dan dat de partij blijft hangen.
      await doe(bot.id, id, { soort: "stop" }).catch(() => undefined);
      return true;
    }
  }
  return gedaan;
}
