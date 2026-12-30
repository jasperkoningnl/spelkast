"use client";
// Raad het geluid: vijf geluiden, vier keuzes, afspelen zo vaak je wilt.
import { useEffect, useRef, useState } from "react";
import { geluidPunten, type GeluidPuzzel, type GeluidZet } from "@/lib/spellen/geluid";
import type { Spel } from "./dag";
import { Klein, Knop, Pil, spelKleur } from "./ui";

export const geluidBron = (g: { titel: string; maker: string; licentie: string; bron: string }) =>
  g.licentie === "Public Domain" ? `"${g.titel}", ${g.bron}, publiek domein.` : `"${g.titel}" door ${g.maker || "onbekend"}, ${g.bron}, CC BY 3.0.`;

function Afspeler({ bestand, kleur, opStart, klein }: { bestand: string; kleur: string; opStart?: () => void; klein?: boolean }) {
  const ref = useRef<HTMLAudioElement | null>(null);
  const [speelt, zetSpeelt] = useState(false);
  useEffect(() => () => ref.current?.pause(), []);
  useEffect(() => { ref.current?.pause(); zetSpeelt(false); }, [bestand]);
  const speel = () => {
    const a = ref.current;
    if (!a) return;
    if (speelt) { a.pause(); a.currentTime = 0; zetSpeelt(false); return; }
    a.currentTime = 0;
    a.play().then(() => { zetSpeelt(true); opStart?.(); }).catch(() => { zetSpeelt(false); opStart?.(); });
  };
  return (
    <>
      <audio ref={ref} src={bestand} preload="auto" onEnded={() => zetSpeelt(false)} />
      <button type="button" className={`geluidknop${klein ? " klein" : ""}${speelt ? " speelt" : ""}`} style={{ ["--kleur" as string]: kleur }} onClick={speel} aria-label={speelt ? "Stop geluid" : "Speel geluid af"}>
        {speelt ? (
          <svg viewBox="0 0 24 24" aria-hidden><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" /></svg>
        ) : (
          <svg viewBox="0 0 24 24" aria-hidden><path d="M8 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
        )}
        {!klein && <span className="golfjes" aria-hidden><i /><i /><i /><i /><i /></span>}
      </button>
    </>
  );
}

export function Geluid(s: Spel) {
  const p: GeluidPuzzel = s.puzzel;
  const zetten: GeluidZet[] = s.zetten;
  const kleur = spelKleur("geluid");
  const [toon, zetToon] = useState(false);
  const begin = useRef<number | null>(null);
  const [gehoord, zetGehoord] = useState(false);
  const af = s.klaar || zetten.length >= p.geluiden.length;
  const nr = toon ? zetten.length - 1 : Math.min(zetten.length, p.geluiden.length - 1);
  const g = p.geluiden[nr];
  useEffect(() => { begin.current = null; zetGehoord(false); }, [nr]);

  if (af && !toon) return (
    <div className="lijst">{p.geluiden.map((x, i) => {
      const z = zetten[i];
      return (
        <div key={i} className="geluidregel">
          <Afspeler bestand={x.bestand} kleur={kleur} klein />
          <div><b>{x.opties[x.goed]}</b>{z && z.keuze !== x.goed && <Klein>Jij: {x.opties[z.keuze]}</Klein>}<Klein stijl={{ fontSize: 11 }}>{geluidBron(x)}</Klein></div>
          <b>{z ? geluidPunten(z, x.goed) : 0}</b>
        </div>
      );
    })}</div>
  );

  const kies = (k: number) => {
    if (toon || !gehoord) return;
    const ms = Math.round(performance.now() - (begin.current ?? performance.now()));
    zetToon(true); s.wacht(true); s.doe({ keuze: k, ms });
  };
  const z = toon ? zetten[nr] : null;
  return (
    <>
      <div className="rij midden" style={{ marginBottom: 8 }}><Pil achter={kleur} voor="#fff">Geluid {nr + 1} van {p.geluiden.length}</Pil></div>
      <div className="geluidvak">
        <Afspeler bestand={g.bestand} kleur={kleur} opStart={() => { if (begin.current == null) begin.current = performance.now(); zetGehoord(true); }} />
        <Klein>{gehoord ? "Speel zo vaak af als je wilt." : "Tik om het geluid te horen."}</Klein>
      </div>
      <div className="geluidopties" aria-live="polite">
        {g.opties.map((o, k) => {
          const stand = z ? (k === g.goed ? "goed" : k === z.keuze ? "fout" : "") : "";
          return <button key={k} type="button" className={`geluidoptie ${stand}`} disabled={!gehoord || !!z} onClick={() => kies(k)}>{o}</button>;
        })}
      </div>
      {z && (
        <div style={{ marginTop: 12 }}>
          <div><b>{z.keuze === g.goed ? `Goed, ${geluidPunten(z, g.goed)} punten.` : `Helaas, het was ${g.opties[g.goed].toLowerCase()}.`}</b></div>
          <Klein stijl={{ marginTop: 6, fontSize: 12 }}>{geluidBron(g)}</Klein>
          <Knop kleur={kleur} stijl={{ marginTop: 12 }} op={() => { zetToon(false); s.wacht(false); }}>{zetten.length >= p.geluiden.length ? "Bekijk je resultaat" : "Volgend geluid"}</Knop>
        </div>
      )}
    </>
  );
}
