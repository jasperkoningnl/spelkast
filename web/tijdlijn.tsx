"use client";
// Tijdlijn: leg zeven kaarten met een afbeelding op volgorde, zonder jaartallen. Drie levens.
// Puzzels van voor 1.12: sleep vijf gebeurtenissen naar het jaar waarin ze gebeurden (TijdlijnOud).
import { PointerEvent as Wijs, useLayoutEffect, useRef, useState } from "react";
import { goedInVolgorde, isLeg, kaartPunten, LEVENS, legVerloop, MAX_KAART, type LegPuzzel, type TijdPuzzel } from "@/lib/spellen/tijdlijn-regels";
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
  return isLeg(s.puzzel) ? <TijdlijnLeg {...s} /> : <TijdlijnOud {...s} />;
}

function TijdlijnOud(s: Spel) {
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
      {!af && <Klein stijl={{ margin: "8px 0 4px", minHeight: 44 }}>Sleep elke kaart naar het jaar waarin je denkt dat het gebeurde, of tik een kaart aan en dan op de lijn.</Klein>}
      {!af && <div className="tlbak">
        {open.length > 0 && <Klein stijl={{ fontWeight: 700, letterSpacing: ".06em", textTransform: "uppercase", fontSize: 12 }}>Nog te leggen</Klein>}
        <div className="tlopen">
          {open.map((i) => <button type="button" key={i} className={`tlkaartje${keus === i ? " tlkeus" : ""}${sleep?.i === i ? " sleept" : ""}`} onPointerDown={neer(i)} onPointerMove={beweeg(i)} onPointerUp={los(i)} onPointerCancel={() => { start.current = null; zetSleep(null); }}>{p.kaarten[i].titel}</button>)}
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
          <div key={i} className={`tlkaart${keus === i ? " tlkeus" : ""}${sleep?.i === i ? " sleept" : ""}`} style={{ top: posVan[i] }}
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

/** De lijn met kaarten om en om boven en onder; met plusjes ertussen zolang je nog legt. */
function Lijn({ p, lijn, gaten, gekozen, kies, uitslag, fout, breedte }: { p: LegPuzzel; lijn: number[]; gaten: boolean; gekozen?: number | null; kies?: (i: number) => void; uitslag?: Record<number, boolean>; fout?: number | null; breedte: number }) {
  const punten: ({ soort: "gat"; i: number } | { soort: "kaart"; k: number })[] = [];
  lijn.forEach((k, i) => { if (gaten) punten.push({ soort: "gat", i }); punten.push({ soort: "kaart", k }); });
  if (gaten) punten.push({ soort: "gat", i: lijn.length });
  const boven = Math.ceil(lijn.length / 2);
  const b = Math.round(Math.max(64, Math.min(gaten ? 112 : 104, (breedte - 8 * boven) / boven)));
  const rand = gaten ? 16 : b / 2 + 2, stap = punten.length > 1 ? (breedte - 2 * rand) / (punten.length - 1) : 0;
  const midden = 168, kh = Math.round(b * 0.62) + 52;
  let ki = 0;
  return (
    <div className="tl2lijn" style={{ height: midden * 2 }}>
      <div className="tl2as" style={{ top: midden - 3 }} />
      <span className="tl2pijl" style={{ left: 2 }}>← eerder</span><span className="tl2pijl" style={{ right: 2 }}>later →</span>
      {punten.map((pt, j) => {
        const x = rand + j * stap;
        if (pt.soort === "gat") return <button type="button" key={`g${pt.i}`} className={`tl2gat${gekozen === pt.i ? " aan" : ""}`} style={{ left: x - 17, top: midden - 17 }} aria-label={pt.i === 0 ? "Helemaal vooraan" : pt.i === lijn.length ? "Helemaal achteraan" : `Tussen ${p.kaarten[lijn[pt.i - 1]].titel} en ${p.kaarten[lijn[pt.i]].titel}`} aria-pressed={gekozen === pt.i} onClick={() => kies?.(pt.i)}>+</button>;
        const k = pt.k, op = ki++ % 2 === 0, links = Math.min(Math.max(x - b / 2, 0), breedte - b), top = op ? midden - 16 - kh : midden + 16;
        const kaart = p.kaarten[k], staat = uitslag ? (uitslag[k] === false ? " mis" : uitslag[k] ? " goed" : "") : fout === k ? " mis" : "";
        return (
          <div key={`k${k}`}>
            <span className="tl2steel" style={{ left: x - 1, top: op ? top + kh : midden + 3, height: op ? midden - 3 - (top + kh) : top - midden - 3 }} />
            <span className="tl2stip" style={{ left: x - 6, top: midden - 6 }} />
            <figure className={`tl2kaart${staat}`} style={{ left: links, top, width: b }} title={kaart.bron}>
              <img src={kaart.beeld} alt="" style={{ height: Math.round(b * 0.62) }} />
              {uitslag && <i className="tl2jaar">{kaart.jaar}</i>}
              <figcaption>{kaart.titel}</figcaption>
            </figure>
          </div>
        );
      })}
    </div>
  );
}

function TijdlijnLeg(s: Spel) {
  const p = s.puzzel as LegPuzzel;
  const kleur = spelKleur("tijdlijn");
  const zetten = s.zetten as number[];
  const v = legVerloop(p, zetten);
  const [gekozen, zetGekozen] = useState<number | null>(null);
  const [nabeeld, zetNabeeld] = useState<{ kaart: number; goed: boolean } | null>(null);
  const vak = useRef<HTMLDivElement | null>(null);
  const [breedte, zetBreedte] = useState(358);
  useLayoutEffect(() => {
    const meet = () => vak.current && zetBreedte(vak.current.clientWidth);
    meet(); window.addEventListener("resize", meet);
    return () => window.removeEventListener("resize", meet);
  }, []);
  const af = s.klaar || v.klaar;
  const harten = <span className="tl2harten" role="img" aria-label={`${v.levens} van ${LEVENS} levens`}>{Array.from({ length: LEVENS }, (_, i) => <i key={i} className={i < v.levens ? "vol" : ""}>♥</i>)}</span>;

  // Na elke kaart even stilstaan: goed of fout, en waar hij echt hoort.
  if (nabeeld) {
    const kaart = p.kaarten[nabeeld.kaart];
    return (
      <div className="tl2" ref={vak} style={{ ["--kleur" as string]: kleur }}>
        <div className="rij midden"><Pil achter={kleur} voor="#fff">Kaart {nabeeld.kaart + 1} van {p.kaarten.length}</Pil><span style={{ flex: 1 }} />{harten}</div>
        <div className={`tl2melding ${nabeeld.goed ? "goed" : "mis"}`} aria-live="polite"><b>{nabeeld.goed ? "Goed gelegd!" : "Helaas, die hoort ergens anders."}</b>{!nabeeld.goed && <span>{kaart.titel} ligt nu op de goede plek, met een rode rand.</span>}</div>
        <Lijn p={p} lijn={v.lijn} gaten={false} fout={nabeeld.goed ? null : nabeeld.kaart} breedte={breedte} />
        <Knop kleur={kleur} op={() => { zetNabeeld(null); if (af) s.wacht(false); }}>{af ? "Bekijk de uitslag" : "Volgende kaart"}</Knop>
      </div>
    );
  }
  if (af) {
    const uit = Object.fromEntries(v.uitslag.map((u) => [u.kaart, u.goed]));
    return (
      <div className="tl2" ref={vak} style={{ ["--kleur" as string]: kleur }}>
        {p.thema && <Pil achter={kleur} voor="#fff">Thema: {p.thema}</Pil>}
        <Klein stijl={{ marginTop: 6 }}>{v.goed} van {p.kaarten.length - 1} goed gelegd{v.fouten >= LEVENS && v.uitslag.length < p.kaarten.length - 1 ? ". Je levens waren op." : "."}</Klein>
        <Lijn p={p} lijn={v.lijn} gaten={false} uitslag={uit} breedte={breedte} />
        <details className="tl2bronnen"><summary>Bronnen van de afbeeldingen</summary>{v.lijn.map((k) => <p key={k}><b>{p.kaarten[k].titel}:</b> {p.kaarten[k].bron}</p>)}</details>
      </div>
    );
  }
  const k = v.volgende!;
  const kaart = p.kaarten[k];
  const leg = () => {
    if (gekozen == null) return;
    const na = legVerloop(p, [...zetten, gekozen]);
    const u = na.uitslag[na.uitslag.length - 1];
    zetNabeeld({ kaart: u.kaart, goed: u.goed });
    if (na.klaar) s.wacht(true);
    zetGekozen(null);
    s.doe(gekozen);
  };
  return (
    <div className="tl2" ref={vak} style={{ ["--kleur" as string]: kleur }}>
      <div className="rij midden"><Pil achter={kleur} voor="#fff">Kaart {k + 1} van {p.kaarten.length}</Pil>{p.thema && <Klein stijl={{ marginLeft: 8 }}>{p.thema}</Klein>}<span style={{ flex: 1 }} />{harten}</div>
      <figure className="tl2nu" title={kaart.bron}><img src={kaart.beeld} alt="" /><figcaption><b>{kaart.titel}</b><span>{gekozen == null ? "Tik op de plek waar deze kaart hoort" : "Tik op Leg hier, of kies een andere plek"}</span></figcaption></figure>
      <Lijn p={p} lijn={v.lijn} gaten gekozen={gekozen} kies={zetGekozen} breedte={breedte} />
      <Knop kleur={kleur} aan={gekozen != null} op={leg}>{gekozen == null ? "Kies eerst een plek" : "Leg hier"}</Knop>
    </div>
  );
}
