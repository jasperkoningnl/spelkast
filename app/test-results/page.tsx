import { controleer } from "@/lib/controle";
import { sql } from "@/lib/db";
import { WIJZIGINGEN } from "@/lib/versie";
import { testSpellen } from "@/lib/zelftest";

export const dynamic = "force-dynamic";

export default async function Testresultaten() {
  const regels = [...controleer(), ...testSpellen()];
  let db = "";
  try {
    await sql("select 1");
  } catch (e) {
    console.error("Database", e);
    db = "geen verbinding met de database";
  }
  regels.push({ naam: "Database", aantal: "", fouten: db ? [db] : [] });
  const mail = !!process.env.SPELKAST_GMAIL_ADRES && !!process.env.SPELKAST_GMAIL_APPWACHTWOORD;
  regels.push({ naam: "E-mail", aantal: "", fouten: mail ? [] : ["SPELKAST_GMAIL_ADRES of SPELKAST_GMAIL_APPWACHTWOORD ontbreekt"] });
  regels.push({ naam: "Beheerder", aantal: "", fouten: process.env.SPELKAST_BEHEERDER_EMAIL ? [] : ["SPELKAST_BEHEERDER_EMAIL ontbreekt"] });
  return (
    <main>
      <h1>Testresultaten</h1>
      <ul>
        {regels.map((r) => (
          <li key={r.naam}>
            <span className={r.fouten.length ? "mis" : "ok"}>{r.fouten.length ? "Fout" : "Goed"}</span> {r.naam} <span className="zacht">{r.aantal}</span>
            {r.fouten.length > 0 && <ul>{r.fouten.slice(0, 10).map((f) => <li key={f}>{f}</li>)}</ul>}
          </li>
        ))}
      </ul>
      <h2>Wijzigingen</h2>
      {WIJZIGINGEN.map((w) => (
        <div key={w.versie}>
          <b>{w.versie}</b> <span className="zacht">{w.datum}</span>
          <ul>{w.punten.map((p) => <li key={p}>{p}</li>)}</ul>
        </div>
      ))}
    </main>
  );
}
