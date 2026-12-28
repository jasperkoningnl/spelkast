// Ideeën komen binnen als issue in een privé GitHub-repo, met het soort als label.
// Nodig op Vercel: SPELKAMER_GITHUB_TOKEN (alleen issues schrijven in die repo) en SPELKAMER_IDEEEN_REPO ("eigenaar/naam").
// Zonder die twee blijft een idee gewoon in de database staan.

export const SOORTEN: Record<string, string> = { spel: "Nieuw spel", verbetering: "Bestaand spel", app: "De app", overig: "Overig" };

export async function naarGitHub(nr: number, soort: string, tekst: string, van: string): Promise<string> {
  const token = process.env.SPELKAMER_GITHUB_TOKEN, repo = process.env.SPELKAMER_IDEEEN_REPO;
  if (!token || !repo) return "geen GitHub ingesteld";
  const titel = tekst.replace(/\s+/g, " ").slice(0, 70) + (tekst.length > 70 ? "…" : "");
  const r = await fetch(`https://api.github.com/repos/${repo}/issues`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, accept: "application/vnd.github+json", "x-github-api-version": "2022-11-28", "user-agent": "spelkamer" },
    body: JSON.stringify({ title: titel, body: `${tekst}\n\n---\nIdee ${nr} van ${van}, soort: ${SOORTEN[soort] ?? soort}`, labels: [SOORTEN[soort] ?? "Overig"] }),
  });
  return r.ok ? "ok" : `GitHub geeft ${r.status}`;
}
