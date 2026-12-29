import { sql } from "@/lib/db";
import { spelNaam } from "@/lib/spellen/register";

// Ideeën komen binnen als issue in een privé GitHub-repo, met het soort als label.
// Nodig op Vercel: SPELKAMER_GITHUB_TOKEN (alleen issues schrijven in die repo) en SPELKAMER_IDEEEN_REPO ("eigenaar/naam").
// Zonder die twee blijft een idee gewoon in de database staan.

export const SOORTEN: Record<string, string> = { spel: "Nieuw spel", verbetering: "Bestaand spel", app: "De app", overig: "Overig" };

export const BEWAARDAGEN = 30;

export async function naarGitHub(nr: number, soort: string, tekst: string, van: string, extra = "", spel: string | null = null): Promise<string> {
  const token = process.env.SPELKAMER_GITHUB_TOKEN, repo = process.env.SPELKAMER_IDEEEN_REPO;
  if (!token || !repo) return "geen GitHub ingesteld";
  const label = SOORTEN[soort] ?? "Overig";
  const over = spel ? `${label}: ${spelNaam(spel)}` : label;
  const titel = `[${over}] ` + tekst.replace(/\s+/g, " ").slice(0, 70) + (tekst.length > 70 ? "…" : "");
  const stuur = (labels: string[]) =>
    fetch(`https://api.github.com/repos/${repo}/issues`, {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "spelkamer" },
      body: JSON.stringify({ title: titel, body: `${tekst}\n\n---\nIdee ${nr} van ${van}, soort: ${over}${extra}`, labels }),
    });
  // Mag de sleutel geen labels maken, dan gaat het idee zonder label; het soort staat ook in de titel.
  let r = await stuur([label]);
  if (r.status === 403 || r.status === 422) r = await stuur([]);
  return r.ok ? "ok" : `GitHub geeft ${r.status}`;
}

/** Elke avond: ideeën die nog niet op GitHub staan alsnog sturen, en afgehandelde ideeën na BEWAARDAGEN dagen weggooien. */
export async function ruimIdeeenOp() {
  if (!process.env.SPELKAMER_GITHUB_TOKEN || !process.env.SPELKAMER_IDEEEN_REPO) return;
  // Eenmalig: de ideeën van voor de ideeënbus gaan naar GitHub en verdwijnen daarna uit de app. Het testidee van 28 december was er al.
  const [klaar] = await sql("select 1 from instellingen where naam = 'oude_ideeen_naar_github'");
  if (!klaar) await sql("delete from suggesties where id = 5 and tekst = 'test'");
  const open = await sql(
    `select s.id, s.soort, s.spel, s.tekst, s.status, s.gemaakt, l.naam, l.id as lid, (select count(*)::int from stemmen t where t.suggestie_id = s.id) as stemmen
     from suggesties s join leden l on l.id = s.lid_id where not s.op_github order by s.id limit 20`,
  );
  let alles = true;
  for (const s of open) {
    const extra = klaar ? "" : `\nIngestuurd ${new Date(s.gemaakt).toLocaleDateString("nl-NL", { timeZone: "Europe/Amsterdam" })}, ${s.stemmen === 1 ? "1 stem" : `${s.stemmen} stemmen`}, status in de app: ${s.status}`;
    const uit = await naarGitHub(s.id, s.soort, s.tekst, `${s.naam} (speler ${s.lid})`, extra, s.spel);
    if (uit !== "ok") { console.error("Idee naar GitHub", s.id, uit); alles = false; break; }
    await sql(klaar ? "update suggesties set op_github = true where id = $1" : "delete from suggesties where id = $1", [s.id]);
  }
  if (!klaar && alles && open.length < 20) await sql("insert into instellingen (naam, waarde) values ('oude_ideeen_naar_github', 'true') on conflict do nothing");
  await sql(`delete from suggesties where status <> 'open' and op_github and afgehandeld < now() - interval '${BEWAARDAGEN} days'`);
}
