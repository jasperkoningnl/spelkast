"use client";
// Raad het geluid: het hele geluid, drie pogingen, na een fout een tip. Oude puzzels: 1, 2, 4 en 8 seconden.
import { useEffect, useMemo, useRef, useState } from "react";
import { geluidPunten, nieuw, POGINGPUNTEN, STAPPEN, verloop, zoekGeluid, type GeluidPuzzel } from "@/lib/spellen/geluid";

let zoekwoorden: Promise<Record<string, string[]>> | null = null;
const haalZoekwoorden = () => (zoekwoorden ??= fetch("/geluiden/zoek.json").then((r) => (r.ok ? r.json() : {})).catch(() => ({})));
import type { Spel } from "./dag";
import { Klein, Knop, Pil, spelKleur } from "./ui";

export const geluidBron = (g: { titel: string; maker: string; licentie: string; bron: string }) =>
  g.licentie === "Public Domain" ? `"${g.titel}", ${g.bron}, publiek domein.` : `"${g.titel}" door ${g.maker || "onbekend"}, ${g.bron}, CC BY 3.0.`;

const tel = (t: number) => `0:${String(Math.floor(t)).padStart(2, "0")}`;

/** Speelt een geluid af, zo nodig alleen de eerste seconden. */
function Afspeler({ bestand, kleur, tot, klein, balk }: { bestand: string; kleur: string; tot?: number; klein?: boolean; balk?: boolean }) {
  const ref = useRef<HTMLAudioElement | null>(null), stop = useRef<number | null>(null);
  const [speelt, zetSpeelt] = useState(false), [pos, zetPos] = useState(0), [duur, zetDuur] = useState(0);
  const uit = () => { ref.current?.pause(); if (stop.current) cancelAnimationFrame(stop.current); stop.current = null; zetSpeelt(false); };
  useEffect(() => () => uit(), []);
  useEffect(() => { uit(); zetPos(0); }, [bestand, tot]);
  const volg = () => {
    const a = ref.current;
    if (!a) return;
    zetPos(a.currentTime);
    if (tot != null && a.currentTime >= tot) { uit(); return; }
    stop.current = requestAnimationFrame(volg);
  };
  const speel = () => {
    const a = ref.current;
    if (!a) return;
    if (speelt) { uit(); return; }
    a.currentTime = 0;
    a.play().then(() => { zetSpeelt(true); stop.current = requestAnimationFrame(volg); }).catch(() => zetSpeelt(false));
  };
  return (
    <>
      <audio ref={ref} src={bestand} preload="auto" onEnded={() => { uit(); zetPos(duur); }} onLoadedMetadata={(e) => zetDuur(e.currentTarget.duration || 0)} />
      <button type="button" className={`geluidknop${klein ? " klein" : ""}${speelt ? " speelt" : ""}`} style={{ ["--kleur" as string]: kleur }} onClick={speel} aria-label={speelt ? "Stop geluid" : tot ? `Speel ${tot} ${tot === 1 ? "seconde" : "seconden"} af` : "Speel geluid af"}>
        {speelt ? <svg viewBox="0 0 24 24" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg> : <svg viewBox="0 0 24 24" aria-hidden><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>}
      </button>
      {balk && (
        <>
          <div className="geluidbalk" aria-hidden><i style={{ width: `${duur ? Math.min(100, (pos / duur) * 100) : 0}%` }} /></div>
          <div className="geluidtijd" aria-hidden><span>{tel(pos)}</span><span>{duur ? `${tel(duur)}, hele geluid` : "hele geluid"}</span></div>
        </>
      )}
      {tot != null && (
        <div className="geluidbalk" aria-hidden>
          {STAPPEN.map((s, i) => <span key={s} className={s <= tot ? "open" : ""} style={{ left: `${((STAPPEN[i - 1] ?? 0) / 8) * 100}%`, width: `${((s - (STAPPEN[i - 1] ?? 0)) / 8) * 100}%` }} />)}
          <i style={{ width: `${(Math.min(pos, tot) / 8) * 100}%` }} />
        </div>
      )}
    </>
  );
}

export function Geluid(s: Spel) {
  const p: GeluidPuzzel = s.puzzel;
  const zetten: string[] = s.zetten;
  const kleur = spelKleur("geluid");
  const [toon, zetToon] = useState(false), [tekst, zetTekst] = useState("");
  const { per } = verloop(p, zetten);
  const af = s.klaar || (per.length === p.geluiden.length && per.every((x) => x.klaar));
  const open = per.findIndex((x) => !x.klaar), bij = open < 0 ? per.length : open;
  const nr = Math.min(p.geluiden.length - 1, toon ? Math.max(0, bij - 1) : bij);
  const g = p.geluiden[nr];
  const nu = per[nr] ?? { pogingen: [], goed: false, klaar: false };
  const [zoek, zetZoek] = useState<Record<string, string[]>>({});
  useEffect(() => { let weg = false; haalZoekwoorden().then((z) => { if (!weg) zetZoek(z); }); return () => void (weg = true); }, []);
  const tips = useMemo(() => zoekGeluid(tekst, p.lijst, zoek), [tekst, p.lijst, zoek]);
  const gekozen = p.lijst.find((a) => a === tekst);
  const zet = (z: string) => { const na = verloop(p, [...zetten, z]).per[nr]; zetTekst(""); if (na?.klaar) { zetToon(true); s.wacht(true); } s.doe(z); };

  if (af && !toon) return (
    <div className="lijst">{p.geluiden.map((x, i) => {
      const v = per[i];
      return (
        <div key={i} className="geluidregel">
          <Afspeler bestand={x.bestand} kleur={kleur} klein />
          <div><b>{x.antwoord}</b><Klein>{!v?.goed ? "Niet geraden" : nieuw(p) ? `Bij poging ${v.pogingen.length}` : `Na ${STAPPEN[v.pogingen.length - 1]} ${v.pogingen.length === 1 ? "seconde" : "seconden"}`}</Klein><Klein stijl={{ fontSize: 11 }}>{geluidBron(x)}</Klein></div>
          <b>{v ? geluidPunten(v, p.regels) : 0}</b>
        </div>
      );
    })}</div>
  );

  const hiel = nieuw(p);
  const stap = Math.min(nu.pogingen.length, (hiel ? POGINGPUNTEN : STAPPEN).length - 1);
  const tot = hiel ? undefined : nu.klaar ? 8 : STAPPEN[stap];
  const kop = hiel ? (nu.klaar ? "" : `Poging ${stap + 1} van ${POGINGPUNTEN.length}`) : nu.klaar ? "Hele geluid" : `${tot} ${tot === 1 ? "seconde" : "seconden"}, poging ${stap + 1} van ${STAPPEN.length}`;
  // Na elke fout een tip erbij: eerst de soort geluid, dan de eerste letter.
  const tipsNu = hiel && !nu.klaar ? (g.tips ?? []).slice(0, nu.pogingen.length) : [];
  return (
    <>
      <div className="rij midden" style={{ marginBottom: 8 }}><Pil achter={kleur} voor="#fff">Geluid {nr + 1} van {p.geluiden.length}</Pil><Klein stijl={{ marginLeft: "auto" }}>{kop}</Klein></div>
      <div className="geluidvak"><Afspeler bestand={g.bestand} kleur={kleur} tot={tot} balk={hiel} /></div>
      {hiel && !nu.klaar && (
        <div className="geluidpunten" aria-label={`Goed bij deze poging: ${POGINGPUNTEN[stap]} punten`}>
          {POGINGPUNTEN.map((pt, i) => <span key={i} className={i < stap ? "weg" : i === stap ? "nu" : ""}>{i === stap ? `${i + 1}e: ${pt} punten` : `${i + 1}e: ${pt}`}</span>)}
        </div>
      )}
      {nu.pogingen.length > 0 && (
        <div className="geluidpogingen">{nu.pogingen.map((z, i) => {
          const goed = z === g.antwoord, buur = !goed && g.buren.includes(z);
          return <div key={i} className={`geluidpoging ${goed ? "goed" : buur ? "buur" : z ? "fout" : "over"}`}><b>{z || (hiel ? "Opgegeven" : "Overgeslagen")}</b>{buur && <span>in de buurt</span>}</div>;
        })}</div>
      )}
      {tipsNu.map((t, i) => <div key={i} className="geluidtip" aria-live="polite"><b>{tipsNu.length > 1 ? `Tip ${i + 1}:` : "Tip:"}</b> {t}</div>)}
      {nu.klaar ? (
        <div style={{ marginTop: 12 }} aria-live="polite">
          <div><b>{nu.goed ? `Goed, ${geluidPunten(nu, p.regels)} punten.` : `Helaas, het was ${g.antwoord.toLowerCase()}.`}</b></div>
          <Klein stijl={{ marginTop: 6, fontSize: 12 }}>{geluidBron(g)}</Klein>
          <Knop kleur={kleur} stijl={{ marginTop: 12 }} op={() => { zetToon(false); s.wacht(false); }}>{nr >= p.geluiden.length - 1 ? "Bekijk je resultaat" : "Volgend geluid"}</Knop>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <label className="veld" style={{ marginBottom: 0 }}><input value={tekst} onChange={(e) => zetTekst(e.target.value)} placeholder="Wat hoor je?" aria-label="Wat hoor je?" autoComplete="off" autoCapitalize="off" enterKeyHint="go" onKeyDown={(e) => { if (e.key === "Enter") { if (gekozen) zet(gekozen); else if (tips.length) zetTekst(tips[0]); } }} /></label>
          {tips.length > 0 && !gekozen && <div className="geluidtips">{tips.map((a) => <button type="button" key={a} onClick={() => zetTekst(a)}>{a}</button>)}</div>}
          <div className="rij" style={{ gap: 8, marginTop: 10 }}>
            <Knop vol={false} op={() => zet("")}>{!hiel && stap < STAPPEN.length - 1 ? `Sla over (+${STAPPEN[stap + 1] - STAPPEN[stap]} s)` : "Geef op"}</Knop>
            <Knop kleur={kleur} aan={!!gekozen} op={() => gekozen && zet(gekozen)}>Raad</Knop>
          </div>
          {!tekst && <Klein stijl={{ marginTop: 8 }}>{hiel ? "Typ een paar letters en kies uit de lijst. Na een fout krijg je een tip." : "Typ een paar letters en kies uit de lijst. Fout of overslaan geeft een langer stuk."}</Klein>}
        </div>
      )}
    </>
  );
}
