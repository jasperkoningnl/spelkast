"use client";
// Beheerpaneel: kamers en spelers overzien, verplaatsen, samenvoegen en opheffen. Eigen wachtwoord, los van de app.
import { useCallback, useEffect, useState } from "react";

type Lidmaatschap = { lid: number; sinds: string; beheerder: boolean };
type Kamer = { id: number; naam: string; code: string; gestart: string | null; gemaakt: string; leden: Lidmaatschap[] };
type Speler = { id: number; naam: string; email: string; kleur: number; actief: boolean; beheerder: boolean; gemaakt: string; laatst: string | null; kamers: number[] };
type Gegevens = { vandaag: string; kamers: Kamer[]; spelers: Speler[] };
type Venster = { soort: "lid"; lid: number; kamer: number } | { soort: "verplaats"; lid: number; van: number | null } | { soort: "samen"; kamer: number } | null;

const KLEUR = ["#0E7C86", "#C93A33", "#7446BA", "#D9701A", "#2472BE", "#23875A", "#B9357F", "#8A6414", "#4A5A9E", "#5B7F1E", "#9C4A2F", "#3F5F66"];
const MAAND = ["jan", "feb", "mrt", "apr", "mei", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];
const datum = (d: string) => (d <= "2000-01-01" ? "het begin" : `${Number(d.slice(8))} ${MAAND[Number(d.slice(5, 7)) - 1]}`);
const min1 = (d: string) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() - 1); return x.toISOString().slice(0, 10); };

export function Paneel() {
  const [token, zetToken] = useState<string | null>(null);
  const [g, zetG] = useState<Gegevens | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [bezig, zetBezig] = useState(false);
  const [venster, zetVenster] = useState<Venster>(null);
  const [alles, zetAlles] = useState<Record<number, boolean>>({});
  useEffect(() => { zetToken(sessionStorage.getItem("paneel")); }, []);

  const roep = useCallback(async (pad: string, lijf?: unknown) => {
    zetBezig(true); zetFout(null);
    try {
      const r = await fetch(`/api/${pad}`, { method: lijf === undefined ? "GET" : "POST", headers: { "content-type": "application/json", "x-paneel": sessionStorage.getItem("paneel") ?? "" }, body: lijf === undefined ? undefined : JSON.stringify(lijf) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401 && pad !== "paneel/in") { sessionStorage.removeItem("paneel"); zetToken(null); }
      if (!r.ok) throw new Error(j.fout ?? "Er ging iets mis.");
      return j;
    } catch (e) { zetFout((e as Error).message); return null; } finally { zetBezig(false); }
  }, []);
  useEffect(() => { if (token) roep("paneel").then((j) => j && zetG(j)); }, [token, roep]);
  const doe = async (soort: string, lijf: Record<string, unknown>) => { const j = await roep(`paneel/${soort}`, lijf); if (j) { zetG(j); zetVenster(null); } };

  if (!token) return <Inlog bezig={bezig} fout={fout} op={async (w) => { const j = await roep("paneel/in", { wachtwoord: w }); if (j?.token) { sessionStorage.setItem("paneel", j.token); zetToken(j.token); } }} />;
  if (!g) return <main className="pn"><h1>Beheer</h1><p className="zacht">{fout ?? "Even laden…"}</p></main>;

  const speler = (id: number) => g.spelers.find((s) => s.id === id)!;
  const laatst = (s: Speler) => (!s.laatst ? "nog niet gespeeld" : s.laatst === g.vandaag ? "vandaag gespeeld" : s.laatst === min1(g.vandaag) ? "gisteren gespeeld" : `laatst ${datum(s.laatst)}`);
  const kamerNaam = (id: number) => g.kamers.find((k) => k.id === id)?.naam ?? "?";
  const zonder = g.spelers.filter((s) => s.actief && !s.kamers.length);
  const Gezicht = ({ s }: { s: Speler }) => <span className="gez" style={{ background: KLEUR[s.kleur % 12] }}>{s.naam.slice(0, 1).toUpperCase()}</span>;

  return (
    <main className="pn">
      <div className="kop"><h1>Beheer</h1><button className="pil" onClick={() => { sessionStorage.removeItem("paneel"); zetToken(null); zetG(null); }}>Uitloggen</button></div>
      <p className="zacht">{g.spelers.filter((s) => s.actief).length} spelers, {g.kamers.length} {g.kamers.length === 1 ? "kamer" : "kamers"}. Tik op een speler voor meer.</p>
      {fout && <p className="fout">{fout}</p>}

      <h2>Kamers</h2>
      {g.kamers.map((k) => {
        const rij = [...k.leden].sort((a, b) => Number(b.beheerder) - Number(a.beheerder) || speler(a.lid).naam.localeCompare(speler(b.lid).naam));
        const toon = alles[k.id] || rij.length <= 6 ? rij : rij.slice(0, 5);
        return (
          <section key={k.id} className="kaart">
            <div className="kamerkop"><b>{k.naam}</b><span className="zacht">{k.leden.length} {k.leden.length === 1 ? "lid" : "leden"} · sinds {datum(k.gemaakt)}</span></div>
            <div className="zacht klein">Code {k.code}{k.gestart ? "" : " · stand nog niet begonnen (minder dan 3 leden)"}</div>
            {toon.map((m) => { const s = speler(m.lid); return (
              <button key={m.lid} className="rij" onClick={() => zetVenster({ soort: "lid", lid: m.lid, kamer: k.id })}>
                <Gezicht s={s} /><span className="t"><b>{s.naam}{m.beheerder && <span className="tag">beheer</span>}{!s.actief && <span className="tag uit">uitgezet</span>}</b><span className="zacht">lid sinds {datum(m.sinds)} · {laatst(s)}</span></span><span className="pijl">›</span>
              </button>); })}
            {toon.length < rij.length && <button className="link" onClick={() => zetAlles({ ...alles, [k.id]: true })}>Toon alle {rij.length} leden</button>}
            <div className="acties">
              <button className="pil" onClick={() => { const n = prompt("Nieuwe naam voor de kamer", k.naam); if (n && n.trim() !== k.naam) doe("naam", { kamer: k.id, naam: n }); }}>Hernoem</button>
              {g.kamers.length > 1 && <button className="pil" onClick={() => zetVenster({ soort: "samen", kamer: k.id })}>Voeg samen met…</button>}
              <button className="pil rood" onClick={() => { if (confirm(`Kamer "${k.naam}" opheffen? De stand en bekers van deze kamer verdwijnen. De spelers blijven bestaan. Dit kan niet ongedaan worden.`)) doe("ophef", { kamer: k.id }); }}>Hef op</button>
            </div>
          </section>
        );
      })}

      {zonder.length > 0 && <>
        <h2>Zonder kamer</h2>
        <section className="kaart">{zonder.map((s) => (
          <div key={s.id} className="rij"><Gezicht s={s} /><span className="t"><b>{s.naam}</b><span className="zacht">aangemeld {datum(s.gemaakt)} · {laatst(s)}</span></span>
            {g.kamers.length > 0 && <button className="pil vol" onClick={() => zetVenster({ soort: "verplaats", lid: s.id, van: null })}>Zet in kamer</button>}</div>
        ))}</section>
      </>}

      <h2>Alle spelers</h2>
      <section className="kaart">{g.spelers.map((s) => (
        <div key={s.id} className={`rij${s.actief ? "" : " grijs"}`}><Gezicht s={s} /><span className="t"><b>{s.naam}{s.beheerder && <span className="tag">maker</span>}</b>
          <span className="zacht">{s.email}<br />aangemeld {datum(s.gemaakt)} · {laatst(s)}<br />{s.kamers.length ? s.kamers.map(kamerNaam).join(", ") : "geen kamer"}</span></span>
          {!s.beheerder && <button className="pil" onClick={() => { if (s.actief ? confirm(`${s.naam} uitzetten? Diegene wordt uitgelogd en kan niet meer inloggen tot je het weer aanzet.`) : true) doe("actief", { lid: s.id, aan: !s.actief }); }}>{s.actief ? "Zet uit" : "Zet aan"}</button>}
        </div>
      ))}</section>

      {venster && <div className="dim" onClick={() => zetVenster(null)}><div className="vel" onClick={(e) => e.stopPropagation()}>
        {venster.soort === "lid" && (() => { const s = speler(venster.lid), k = g.kamers.find((x) => x.id === venster.kamer)!, m = k.leden.find((x) => x.lid === s.id)!; return <>
          <h3>{s.naam}</h3><p className="zacht">{s.email} · in {k.naam} sinds {datum(m.sinds)} · {laatst(s)}</p>
          {g.kamers.length > 1 && <button className="keuze" onClick={() => zetVenster({ soort: "verplaats", lid: s.id, van: k.id })}>Verplaats naar een andere kamer</button>}
          <button className="keuze" onClick={() => doe("beheerder", { lid: s.id, kamer: k.id, aan: !m.beheerder })}>{m.beheerder ? "Geen beheerder meer van deze kamer" : "Maak beheerder van deze kamer"}</button>
          <button className="keuze rood" onClick={() => { if (confirm(`${s.naam} uit ${k.naam} halen?`)) doe("uit", { lid: s.id, kamer: k.id }); }}>Haal uit {k.naam}</button>
        </>; })()}
        {venster.soort === "verplaats" && <Kies titel={`${speler(venster.lid).naam} ${venster.van ? "verplaatsen" : "in een kamer zetten"}`} uitleg="Wat diegene al speelde, telt mee in de nieuwe kamer." kamers={g.kamers.filter((k) => k.id !== venster.van && !k.leden.some((m) => m.lid === venster.lid))}
          knop={(k) => `${venster.van ? "Verplaats" : "Zet"} naar ${k.naam}`} bezig={bezig} op={(k) => doe("verplaats", { lid: venster.lid, van: venster.van, naar: k.id })} />}
        {venster.soort === "samen" && <Kies titel={`${kamerNaam(venster.kamer)} samenvoegen`} uitleg={`Alle leden van ${kamerNaam(venster.kamer)} gaan naar de kamer die je kiest, met wat ze al speelden. Daarna verdwijnt ${kamerNaam(venster.kamer)}, met zijn stand en bekers.`} kamers={g.kamers.filter((k) => k.id !== venster.kamer)}
          knop={(k) => `Voeg samen met ${k.naam}`} bezig={bezig} op={(k) => { if (confirm(`${kamerNaam(venster.kamer)} samenvoegen met ${k.naam}? Dit kan niet ongedaan worden.`)) doe("samenvoegen", { van: venster.kamer, naar: k.id }); }} />}
        <button className="link" onClick={() => zetVenster(null)}>Annuleer</button>
      </div></div>}
    </main>
  );
}

function Kies({ titel, uitleg, kamers, knop, op, bezig }: { titel: string; uitleg: string; kamers: Kamer[]; knop: (k: Kamer) => string; op: (k: Kamer) => void; bezig: boolean }) {
  const [keus, zetKeus] = useState<Kamer | null>(kamers[0] ?? null);
  return <>
    <h3>{titel}</h3><p className="zacht">{uitleg}</p>
    {kamers.length ? kamers.map((k) => <button key={k.id} className={`keuze${keus?.id === k.id ? " aan" : ""}`} onClick={() => zetKeus(k)}><span>{keus?.id === k.id ? "◉" : "○"} {k.naam}</span><span className="zacht">{k.leden.length} {k.leden.length === 1 ? "lid" : "leden"}</span></button>)
      : <p className="zacht">Er is geen andere kamer.</p>}
    {keus && <button className="knop" disabled={bezig} onClick={() => op(keus)}>{knop(keus)}</button>}
  </>;
}

function Inlog({ op, bezig, fout }: { op: (w: string) => void; bezig: boolean; fout: string | null }) {
  const [w, zetW] = useState("");
  return (
    <main className="pn smal">
      <h1>Beheer</h1>
      <p className="zacht">Alleen voor de maker van Spelkamer.</p>
      <form onSubmit={(e) => { e.preventDefault(); if (w) op(w); }}>
        <label className="zacht" htmlFor="ww">Wachtwoord</label>
        <input id="ww" type="password" autoComplete="current-password" value={w} onChange={(e) => zetW(e.target.value)} />
        {fout && <p className="fout">{fout}</p>}
        <button className="knop" disabled={bezig || !w}>Inloggen</button>
      </form>
    </main>
  );
}
