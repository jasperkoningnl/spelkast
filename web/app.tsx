"use client";
import { useEffect, useRef, useState } from "react";
import { DagScherm } from "./dag";
import { PartijScherm } from "./partij";
import { magMelden, meldAan } from "./push";
import { Ideeen, Inloggen, NieuwePartij, Profiel, Samen, Vandaag, Over } from "./schermen";
import { StandScherm } from "./stand";
import { Favorieten, KastScherm } from "./kast";
import { KamerScherm, KamersScherm, Meedoen } from "./kamers";
import { BekerMelding } from "./beker";
import { nieuweUitslagen, UitslagMelding } from "./uitslag";
import { Welkom } from "./welkom";
import { laadWoorden, opslag, Scherm, Staat, Thuis, useStaat, Verband } from "./staat";
import { Icoon, IcoonNaam, Laden } from "./ui";

export function Spelkast() {
  const [st] = useState(() => new Staat());
  const [er, zetEr] = useState(false);
  useEffect(() => {
    st.start();
    zetEr(true);
    laadWoorden();
    const zoek = new URLSearchParams(location.search), doel = zoek.get("doel");
    if (zoek.get("k")) st.bewaarUitnodiging(zoek.get("k")!, zoek.get("van"));
    st.ververs().then(() => {
      if (!st.token) return;
      if (doel) st.open(doel);
      st.pakUitnodiging();
      // Hernieuwt de aanmelding, want een browser mag het adres voor meldingen veranderen.
      if (magMelden()) meldAan(st).catch(() => {});
    });
    const terug = () => { if (!document.hidden) { st.ververs(); laadWoorden(); } };
    document.addEventListener("visibilitychange", terug);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
      navigator.serviceWorker.addEventListener("message", (e) => e.data?.doel && st.open(e.data.doel));
    }
    return () => document.removeEventListener("visibilitychange", terug);
  }, [st]);
  return <Verband.Provider value={st}><div className="sk">{er && <Binnen />}<Toost /></div></Verband.Provider>;
}

const TABS: [Scherm["s"], string, IcoonNaam][] = [["vandaag", "Vandaag", "kast"], ["samen", "Samen", "samen"], ["stand", "Stand", "stand"], ["ideeen", "Ideeën", "idee"]];

function Binnen() {
  const st = useStaat();
  const t = st.thuis, s = st.scherm;
  const sleutel = JSON.stringify(s);
  const eerst = useRef(true);
  useEffect(() => {
    if (eerst.current) eerst.current = false;
    else st.ververs();
  }, [sleutel, st]);
  if (!st.token) return <Inloggen />;
  if (!t) return <Laden fout={st.laadfout} opnieuw={() => st.ververs()} />;
  // Nieuwe spelers eerst de kennismaking, behalve als ze met een uitnodiging binnenkwamen.
  if (!t.welkom && !opslag.lees("uitnodiging") && s.s === "vandaag") return <div className="inhoud"><Welkom t={t} /></div>;
  const beurten = t.partijen.filter((p) => !p.klaar && p.spelers.some((x) => x.id === t.ik.id && x.aanZet)).length;
  return (
    <>
      <div className="inhoud" key={sleutel}><Inhoud s={s} t={t} /></div>
      {nieuweUitslagen(t, s.s === "partij" ? s.id : undefined).length ? <UitslagMelding t={t} open={s.s === "partij" ? s.id : undefined} /> : <BekerMelding t={t} />}
      {TABS.some(([id]) => id === s.s) && <nav className="tabs">{TABS.map(([id, naam, icoon]) => (
        <button type="button" key={id} aria-label={id === "samen" && beurten ? `${naam}, ${beurten} keer aan de beurt` : naam} aria-current={id === s.s ? "page" : undefined} onClick={() => st.tab({ s: id } as Scherm)}>
          <span><Icoon n={icoon} maat={25} />{id === "samen" && beurten > 0 && <i>{beurten}</i>}</span>{naam}
        </button>
      ))}</nav>}
    </>
  );
}
function Inhoud({ s, t }: { s: Scherm; t: Thuis }) {
  if (s.s === "samen") return <Samen t={t} />;
  if (s.s === "stand") return <StandScherm t={t} />;
  if (s.s === "ideeen") return <Ideeen t={t} />;
  if (s.s === "kast") return <KastScherm t={t} id={s.id} kamer={s.kamer} />;
  if (s.s === "kamers") return <KamersScherm t={t} />;
  if (s.s === "kamer") return <KamerScherm t={t} id={s.id} />;
  if (s.s === "meedoen") return <Meedoen t={t} code={s.code} />;
  if (s.s === "favorieten") return <Favorieten t={t} soort={s.soort} />;
  if (s.s === "profiel") return <Profiel t={t} />;
  if (s.s === "over") return <Over />;
  if (s.s === "dag" && t.dagspellen.some((d) => d.id === s.spel)) return <DagScherm t={t} id={s.spel} />;
  if (s.s === "partij") return <PartijScherm t={t} id={s.id} spel={s.spel} />;
  if (s.s === "nieuw") return <NieuwePartij t={t} keuze={s.spel} />;
  return <Vandaag t={t} />;
}

function Toost() {
  const st = useStaat();
  const m = st.melding;
  useEffect(() => {
    if (!m) return;
    const k = setTimeout(() => st.zeg(null), 1800 + m.length * 35);
    return () => clearTimeout(k);
  }, [m, st]);
  return <div className="toostplek" role="status">{m && <div className="toost">{m}</div>}</div>;
}
