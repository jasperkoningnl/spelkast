"use client";
// Tijdlijn: sleep vijf gebeurtenissen naar het jaar waarin ze gebeurden, en controleer dan.
import { PointerEvent as Wijs, useRef, useState } from "react";
import { goedInVolgorde, kaartPunten, MAX_KAART, type TijdPuzzel } from "@/lib/spellen/tijdlijn-regels";
import type { Spel } from "./dag";
import { Klein, Knop, Pil, spelKleur } from "./ui";

const RAND = 14, KAART = 48; // ruimte boven en onder de as, hoogte van een kaart
export const tijdStap = (span: number) => (span <= 150 ? 25 : span <= 350 ? 50 : span <= 700 ? 100 : 200);
export const puntKleur = (x: number) => (x >= MAX_KAART * 0.8 ? "#23875a" : x >= MAX_KAART * 0.5 ? "#a8841a" : x >= MAX_KAART * 0.2 ? "#d9701a" : "#c93a33");

/** Legt kaarten zo dicht mogelijk bij hun jaar, zonder dat ze over elkaar vallen. */
export function uitElkaar(ys: number[], min: number, max: number, gat: number): number[] {
  const volgorde = ys.map((y, i) => [y, i] as const).sort((a, b) => a[0] - b[0]).map(([, i]) => i);
  const uit = ys.slice();
  let vorige = -Infinity;
  for (const i of volgorde) { uit[i] = Math.max(uit[i], vorige + gat, min); vorige = uit[i]; }
  let volgende = Infinity;
  for (const i of volgorde.slice().reverse()) { uit[i] = Math.min(uit[i], volgende - gat, max); volgende = uit[i]; }
  return uit;
}

export function Tijdlijn(s: Spel) {
  const p: TijdPuzzel = s.puzzel;
  const kleur = spelKleur("tijdlijn");
  const af = s.klaar || s.zetten.length > 0;
  const gedaan: number[] | undefined = s.zetten[0];
  const [gok, zetGok] = useState<(number | null)[]>(() => gedaan ?? p.kaarten.map(() => null));
  const [keus, zetKeus] = useState<number | null>(null);
  const [sleep, zetSleep] = useState<{ i: number; jaar: number | null } | null>(null);
  const as = useRef<HTMLDivElement | null>(null);
  // De as past met de kaartjes erboven op het scherm, zodat je nooit hoeft te scrollen tijdens het slepen.
  const [HOOG] = useState(() => Math.round(Math.min(560, Math.max(320, (typeof window === "undefined" ? 800 : window.innerHeight) - 340))));
  const start = useRef<{ x: number; y: number; bewogen: boolean } | null>(null);

  const span = p.tot - p.van;
  const naarY = (j: number) => RAND + ((j - p.van) / span) * (HOOG - 2 * RAND);
  const naarJaar = (y: number) => Math.round(p.van + ((y - RAND) / (HOOG - 2 * RAND)) * span);
  const jaarBij = (clientY: number, clientX?: number) => {
    const r = as.current?.getBoundingClientRect();
    if (!r || clientY < r.top - 20 || clientY > r.bottom + 20 || (clientX != null && (clientX < r.left - 30 || clientX > r.right + 30))) return null;
    return Math.min(p.tot, Math.max(p.van, naarJaar(clientY - r.top)));
  };
  const leg = (i: number, j: number | null) => zetGok((g) => g.map((x, k) => (k === i ? j : x)));

  const toon = gok.map((j, i) => (sleep?.i === i ? sleep.jaar ?? j : j));
  const liggen = toon.map((j, i) => [j, i] as const).filter(([j]) => j != null) as [number, number][];
  const kaartY = uitElkaar(liggen.map(([j]) => naarY(j) - KAART / 2), 0, HOOG - KAART, KAART + 6);
  const posVan = Object.fromEntries(liggen.map(([, i], k) => [i, kaartY[k]]));

  const neer = (i: number) => (e: Wijs<HTMLElement>) => {
    if (af) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    start.current = { x: e.clientX, y: e.clientY, bewogen: false };
  };
  const beweeg = (i: number) => (e: Wijs<HTMLElement>) => {
    const st = start.current;
    if (!st || af) return;
    if (!st.bewogen && Math.hypot(e.clientX - st.x, e.clientY - st.y) < 6) return;
    st.bewogen = true;
    zetKeus(i);
    zetSleep({ i, jaar: jaarBij(e.clientY, e.clientX) });
  };
  const los = (i: number) => (e: Wijs<HTMLElement>) => {
    const st = start.current;
    start.current = null;
    if (!st || af) return;
    if (st.bewogen) { const j = jaarBij(e.clientY, e.clientX); if (j != null) leg(i, j); zetSleep(null); }
    else zetKeus(keus === i ? null : i);
  };
  const tikAs = (e: React.MouseEvent) => {
    if (af || keus == null || (e.target as HTMLElement).closest(".tlkaart")) return;
    const j = jaarBij(e.clientY);
    if (j != null) { leg(keus, j); if (gok[keus] == null) zetKeus(null); }
  };

  const stap = tijdStap(span);
  const tikken: number[] = [];
  for (let j = Math.ceil(p.van / stap) * stap; j <= p.tot; j += stap) tikken.push(j);
  const open = p.kaarten.map((_, i) => i).filter((i) => gok[i] == null); // blijft staan tijdens het slepen, anders raakt de vinger de kaart kwijt
  const volgorde = af && gedaan ? goedInVolgorde(p.kaarten, gedaan) : null;
  const punten = af && gedaan ? p.kaarten.map((k, i) => kaartPunten(p, gedaan[i], k.jaar)) : null;

  return (
    <div className="tl" style={{ ["--kleur" as string]: kleur }}>
      {p.thema && <Pil achter={kleur} voor="#fff">Thema: {p.thema}</Pil>}
      {!af && <Klein stijl={{ margin: "8px 0 4px", minHeight: 44 }}>{keus != null && gok[keus] == null ? "Tik op de lijn waar deze kaart hoort, of sleep hem erheen." : "Sleep elke kaart naar het jaar waarin je denkt dat het gebeurde."}</Klein>}
      {!af && <div className="tlbak">
        {open.length > 0 && <Klein stijl={{ fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", fontSize: 12 }}>Nog te leggen</Klein>}
        <div className="tlopen">
          {open.map((i) => <button type="button" key={i} className={`tlkaartje${keus === i ? " keus" : ""}${sleep?.i === i ? " sleept" : ""}`} onPointerDown={neer(i)} onPointerMove={beweeg(i)} onPointerUp={los(i)} onPointerCancel={() => { start.current = null; zetSleep(null); }}>{p.kaarten[i].titel}</button>)}
        </div>
      </div>}
      <div className="tlas" ref={as} style={{ height: HOOG }} onClick={tikAs}>
        <div className="tllijn" />
        {tikken.map((j) => <span key={j} className="tltik" style={{ top: naarY(j) }}>{j}</span>)}
        {af && gedaan && p.kaarten.map((k, i) => {
          const y = naarY(k.jaar), c = (posVan[i] ?? 0) + KAART / 2;
          return <div key={`e${i}`}><div className="tlverbind" style={{ top: Math.min(y, c), height: Math.abs(c - y) }} /><span className="tlecht" style={{ top: y, background: puntKleur(punten![i]) }} /></div>;
        })}
        {liggen.map(([j, i]) => (
          <div key={i} className={`tlkaart${keus === i ? " keus" : ""}${sleep?.i === i ? " sleept" : ""}`} style={{ top: posVan[i] }}
            onPointerDown={neer(i)} onPointerMove={beweeg(i)} onPointerUp={los(i)} onPointerCancel={() => { start.current = null; zetSleep(null); }}>
            <span className="tlstip" style={{ top: naarY(j) - posVan[i] }} />
            <b className="tlgok">{j}</b>
            <span className="tltitel">{p.kaarten[i].titel}</span>
            {af && punten && <span className="tluit" style={{ background: puntKleur(punten[i]) }}>{p.kaarten[i].jaar} · {punten[i]}</span>}
            {!af && keus === i && <span className="tlfijn">
              <button type="button" aria-label="Een jaar eerder" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); leg(i, Math.max(p.van, j - 1)); }}>−</button>
              <button type="button" aria-label="Een jaar later" onPointerDown={(e) => e.stopPropagation()} onClick={(e) => { e.stopPropagation(); leg(i, Math.min(p.tot, j + 1)); }}>+</button>
            </span>}
          </div>
        ))}
      </div>
      {!af && <Knop kleur={kleur} aan={gok.every((j) => j != null)} op={() => s.doe(gok)}>{gok.every((j) => j != null) ? "Controleer" : "Leg eerst alle kaarten"}</Knop>}
    </div>
  );
}
