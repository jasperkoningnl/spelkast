export const dynamic = "force-dynamic";

// Opent normaal gesproken direct in de app. Deze pagina is er voor als dat niet lukt.
export default async function Inloggen({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const t = ((await searchParams).t ?? "").replace(/[^\w-]/g, "");
  return (
    <main>
      <h1>Bijna binnen</h1>
      <p>Tik op de knop om De Spelkast te openen op deze telefoon.</p>
      <a className="knop" href={`intent://inloggen?t=${t}#Intent;scheme=spelkast;package=nl.jasperkoning.spelkast;end`}>
        Open De Spelkast
      </a>
      <p className="zacht">
        Gebeurt er niets? Vul dan de code uit de e-mail in de app in. Heb je de app nog niet, <a href="/">download hem hier</a>.
      </p>
    </main>
  );
}
