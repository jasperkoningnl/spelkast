"use client";
import { PointerEvent as Wijs, useEffect, useLayoutEffect, useRef, useState } from "react";
import { afstand, GEWICHT, KaartVorm, kmTekst, naarKaart, prikPunten, type Regio, vanKaart } from "@/lib/spellen/kaart-regels";
import type { Spel } from "./dag";
import { IcoonKnop, Klein, Knop, Kop, Laden, Pil, spelKleur } from "./ui";

type Plek = { naam: string; wat: string; lat: number; lon: number };
type Punt = [number, number];
type Zicht = { x: number; y: number; z: number }; // midden op de kaart en vergroting
let kaarten: Promise<Record<string, KaartVorm>> | null = null;
const haalKaarten = () => (kaarten ??= fetch("/kaarten.json").then((r) => (r.ok ? r.json() : Promise.reject())).catch((e) => { kaarten = null; throw e; }));
const DIEP: Record<string, number> = { nl: 9, europa: 14, wereld: 24 };
const WAAR: Record<string, string> = { nl: "Nederland", europa: "Europa", wereld: "De wereld" };

export function Prikker(s: Spel) {
  const p: { kaart: string; regio?: Regio; plaatsen: Plek[] } = s.puzzel;
  const zetten: Punt[] = s.zetten;
  const [k, zetK] = useState<KaartVorm | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [toon, zetToon] = useState(false); // het antwoord op de laatste prik staat in beeld
  const [midden, zetMidden] = useState<Punt | null>(null); // waar het vizier op de kaart staat
  const haal = () => { zetFout(null); haalKaarten().then((a) => zetK(a[p.kaart]), () => zetFout("De kaart wil niet laden. Controleer je internet.")); };
  useEffect(haal, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!k) return <Laden fout={fout} opnieuw={haal} />;
  const af = s.klaar || zetten.length >= p.plaatsen.length;
  const nr = toon ? zetten.length - 1 : zetten.length;
  const los = zetten.map((z, i) => { const km = afstand(z[0], z[1], p.plaatsen[i].lat, p.plaatsen[i].lon); return { km, punten: prikPunten(p.kaart, km) }; });
  const beeld = (i: number): Paar => ({ nr: i + 1, van: naarKaart(k, ...zetten[i]), naar: naarKaart(k, p.plaatsen[i].lat, p.plaatsen[i].lon), naam: p.plaatsen[i].naam });
  const paren = af && !toon ? zetten.map((_, i) => beeld(i)) : toon ? [beeld(nr)] : [];
  const plek = p.plaatsen[nr];
  return (
    <>
      {af && !toon ? <Klein stijl={{ marginBottom: 8 }}>De open rondjes zijn jouw prikken, de volle de echte plekken.</Klein> : (
        <div className="prikvraag">
          <div className="rij midden"><Pil achter={spelKleur("prikker")} voor="#fff">{p.regio?.naam ?? WAAR[p.kaart]}</Pil><Klein stijl={{ marginLeft: "auto" }}>{nr + 1} van {p.plaatsen.length}{GEWICHT[nr] > 1 && `, telt ${GEWICHT[nr] === 2 ? "dubbel" : "driedubbel"}`}</Klein></div>
          <Kop maat={27}>{toon ? plek.naam : `Waar ligt ${plek.naam}?`}</Kop>
          <div className="prikantwoord" aria-live="polite">{toon ? <><b>{los[nr].km < 1 ? "Precies raak" : `${kmTekst(los[nr].km)} ernaast`}, {los[nr].punten} van 100.</b> {plek.wat}</> : "Schuif de kaart tot het kruisje op de plek staat. Tikken brengt je er ook heen."}</div>
        </div>
      )}
      <Landkaart k={k} diep={DIEP[p.kaart]} vizier={toon || af ? undefined : zetMidden} paren={paren} start={p.regio && ([[p.regio.vak[3], p.regio.vak[0]], [p.regio.vak[1], p.regio.vak[2]]] as const).map(([la, lo]) => naarKaart(k, la, lo)) as [Punt, Punt] | undefined} />
      {toon ? <Knop kleur={spelKleur("prikker")} op={() => { zetToon(false); s.wacht(false); }}>{af ? "Bekijk je resultaat" : "Volgende plaats"}</Knop>
        : !af ? <Knop kleur={spelKleur("prikker")} aan={!!midden} op={() => { const [lat, lon] = vanKaart(k, ...midden!); zetToon(true); s.wacht(true); s.doe([Math.round(lat * 1e4) / 1e4, Math.round(lon * 1e4) / 1e4]); }}>Prik hier</Knop>
          : <div className="lijst">{p.plaatsen.map((x, i) => los[i] && (
            <div key={x.naam} className="prikregel"><i>{i + 1}</i><div><b>{x.naam}</b><Klein>{x.wat}</Klein></div><div><b>{los[i].punten}</b><Klein>{kmTekst(los[i].km)}</Klein></div></div>
          ))}</div>}
      <Klein stijl={{ marginTop: 12, fontSize: 12 }}>{p.kaart === "nl" ? "Kaart: CBS en Kadaster (CC BY)." : "Kaart: Natural Earth."} Plaatsen: Wikipedia en GeoNames.</Klein>
    </>
  );
}

type Paar = { nr: number; van: Punt; naar: Punt; naam: string };
function Landkaart({ k, diep, vizier, paren, start }: { k: KaartVorm; diep: number; vizier?: (p: Punt) => void; paren: Paar[]; start?: [Punt, Punt] }) {
  const doos = useRef<HTMLDivElement>(null);
  const [m, zetM] = useState<{ b: number; h: number } | null>(null);
  const [v, zetV] = useState<Zicht>({ x: 500, y: k.h / 2, z: 1 });
  const vingers = useRef(new Map<number, Punt>());
  const gebaar = useRef({ ver: false, x: 0, y: 0 });
  useLayoutEffect(() => {
    const kijk = () => { const r = doos.current!.getBoundingClientRect(); zetM({ b: r.width, h: r.height }); };
    const o = new ResizeObserver(kijk);
    o.observe(doos.current!);
    kijk();
    return () => o.disconnect();
  }, []);
  const breed = m ? Math.max(1000, (k.h * m.b) / m.h) : 1000; // zo breed is het beeld als de hele kaart past
  const binnen = (n: Zicht): Zicht => {
    const z = Math.min(diep, Math.max(1, n.z)), w = breed / z, h = m ? (w * m.h) / m.b : w;
    // Met het vizier mag het midden overal op de kaart staan, anders blijft de kaart in beeld.
    const klem = (x: number, half: number, eind: number) => (vizier ? Math.min(eind, Math.max(0, x)) : half * 2 >= eind ? eind / 2 : Math.min(eind - half, Math.max(half, x)));
    return { x: klem(n.x, w / 2, 1000), y: klem(n.y, h / 2, k.h), z };
  };
  // Laat bij het antwoord de prik en de echte plek samen zien.
  const doel = paren.length === 1 ? `${paren[0].van}|${paren[0].naar}` : paren.length ? "alle" : "nieuw";
  useEffect(() => {
    if (!m) return;
    const alle = paren.flatMap((q) => [q.van, q.naar]);
    // Begin op het werelddeel, of met de kaart schermvullend: liever wat schuiven dan een smalle strook met veel zee.
    if (!alle.length && start) { const [[x0, y0], [x1, y1]] = start; return zetV(binnen({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: breed / Math.max(x1 - x0, ((y1 - y0) * m.b) / m.h) })); }
    if (!alle.length) return zetV(binnen({ x: 500, y: k.h / 2, z: breed / Math.min(1000, (k.h * m.b) / m.h) }));
    const [xs, ys] = [alle.map((a) => a[0]), alle.map((a) => a[1])];
    const [x0, x1, y0, y1] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
    const w = Math.max((x1 - x0) * 1.7, ((y1 - y0) * 1.7 * m.b) / m.h, breed / (diep / 3));
    zetV(binnen({ x: (x0 + x1) / 2, y: (y0 + y1) / 2, z: breed / w }));
  }, [doel, m?.b, m?.h]); // eslint-disable-line react-hooks/exhaustive-deps
  const w = breed / v.z, h = m ? (w * m.h) / m.b : w, e = m ? w / m.b : 1; // e: kaartmaat van een schermpunt
  useEffect(() => { vizier?.([v.x, v.y]); }, [v.x, v.y, vizier]);
  // Na een tik glijdt de kaart zo dat de getikte plek onder het vizier komt.
  const glij = useRef(0);
  const glijNaar = (doelPunt: Punt) => {
    cancelAnimationFrame(glij.current);
    const van = { x: v.x, y: v.y }, t0 = performance.now();
    const stap = (t: number) => { const a = Math.min(1, (t - t0) / 220), z = 1 - (1 - a) ** 3; zetV((o) => binnen({ ...o, x: van.x + (doelPunt[0] - van.x) * z, y: van.y + (doelPunt[1] - van.y) * z })); if (a < 1) glij.current = requestAnimationFrame(stap); };
    glij.current = requestAnimationFrame(stap);
  };
  const plek = (x: number, y: number): Punt => { const r = doos.current!.getBoundingClientRect(); return [v.x - w / 2 + (x - r.left) * e, v.y - h / 2 + (y - r.top) * e]; };
  const zoom = (f: number, x?: number, y?: number) => zetV((o) => {
    if (x === undefined || !m) return binnen({ ...o, z: o.z * f });
    const r = doos.current!.getBoundingClientRect(), z = Math.min(diep, Math.max(1, o.z * f));
    const [dx, dy] = [x - r.left - m.b / 2, y! - r.top - m.h / 2], [a, b] = [breed / o.z / m.b, breed / z / m.b];
    return binnen({ x: o.x + dx * (a - b), y: o.y + dy * (a - b), z });
  });
  const nu = useRef(zoom);
  nu.current = zoom;
  useEffect(() => {
    const d = doos.current!;
    const wiel = (g: WheelEvent) => { g.preventDefault(); nu.current(Math.exp(-g.deltaY / 400), g.clientX, g.clientY); };
    d.addEventListener("wheel", wiel, { passive: false });
    return () => d.removeEventListener("wheel", wiel);
  }, []);
  const neer = (g: Wijs<HTMLDivElement>) => {
    g.currentTarget.setPointerCapture(g.pointerId);
    cancelAnimationFrame(glij.current);
    vingers.current.set(g.pointerId, [g.clientX, g.clientY]);
    gebaar.current = { ver: vingers.current.size > 1, x: g.clientX, y: g.clientY };
  };
  const beweeg = (g: Wijs) => {
    const a = vingers.current, oud = a.get(g.pointerId);
    if (!oud) return;
    const n: Punt = [g.clientX, g.clientY];
    if (a.size === 1) {
      if (!gebaar.current.ver && Math.hypot(n[0] - gebaar.current.x, n[1] - gebaar.current.y) < 8) return;
      gebaar.current.ver = true;
      zetV((o) => { const f = breed / o.z / m!.b; return binnen({ ...o, x: o.x - (n[0] - oud[0]) * f, y: o.y - (n[1] - oud[1]) * f }); });
    } else {
      const ander = [...a].find(([id]) => id !== g.pointerId)![1];
      const ver = (q: Punt) => Math.max(20, Math.hypot(q[0] - ander[0], q[1] - ander[1]));
      zoom(ver(n) / ver(oud), (n[0] + ander[0]) / 2, (n[1] + ander[1]) / 2);
      zetV((o) => { const f = breed / o.z / m!.b; return binnen({ ...o, x: o.x - ((n[0] - oud[0]) / 2) * f, y: o.y - ((n[1] - oud[1]) / 2) * f }); });
    }
    a.set(g.pointerId, n);
  };
  const los = (g: Wijs) => {
    if (!vingers.current.delete(g.pointerId) || vingers.current.size) return;
    if (!gebaar.current.ver && vizier) { const [x, y] = plek(g.clientX, g.clientY); if (x >= 0 && x <= 1000 && y >= 0 && y <= k.h) glijNaar([x, y]); }
  };
  return (
    <div className="landkaart">
      <div ref={doos} data-kaart className="zee" onPointerDown={neer} onPointerMove={beweeg} onPointerUp={los} onPointerCancel={(g) => { vingers.current.delete(g.pointerId); gebaar.current.ver = true; }}>
        {m && <svg viewBox={`${v.x - w / 2} ${v.y - h / 2} ${w} ${h}`} role="img" aria-label="Kaart zonder namen">
          <Land k={k} e={e} />
          {paren.map((q) => <g key={q.nr}>
            <line x1={q.van[0]} y1={q.van[1]} x2={q.naar[0]} y2={q.naar[1]} stroke="#12282d" strokeWidth={2.5 * e} strokeDasharray={`${5 * e} ${4 * e}`} />
            <circle cx={q.van[0]} cy={q.van[1]} r={7 * e} fill="#fff" stroke="#c93a33" strokeWidth={3 * e} />
            <circle cx={q.naar[0]} cy={q.naar[1]} r={(paren.length > 1 ? 9 : 7) * e} fill="#0b6a70" stroke="#fff" strokeWidth={2 * e} />
            {paren.length > 1 ? <text x={q.naar[0]} y={q.naar[1] + 4 * e} fontSize={11 * e} textAnchor="middle" fill="#fff" fontWeight="700">{q.nr}</text>
              : <text x={q.naar[0]} y={q.naar[1] - 13 * e} fontSize={16 * e} textAnchor="middle" fill="#12282d" stroke="#fff" strokeWidth={4 * e} paintOrder="stroke" fontWeight="700">{q.naam}</text>}
          </g>)}
        </svg>}
        {vizier && <svg className="vizier" viewBox="-30 -30 60 60" aria-hidden><g fill="none" strokeLinecap="round"><circle r="13" stroke="#fff" strokeWidth="5" /><circle r="13" stroke="#c93a33" strokeWidth="2.5" /><path d="M0 -26V-17M0 17V26M-26 0H-17M17 0H26" stroke="#fff" strokeWidth="5" /><path d="M0 -26V-17M0 17V26M-26 0H-17M17 0H26" stroke="#c93a33" strokeWidth="2.5" /></g><circle r="2.6" fill="#c93a33" stroke="#fff" strokeWidth="1.2" /></svg>}
      </div>
      <div className="zoomknoppen"><IcoonKnop n="plus" naam="Vergroot" aan={v.z < diep} op={() => zoom(1.8)} /><IcoonKnop n="min" naam="Verklein" aan={v.z > 1} op={() => zoom(1 / 1.8)} /></div>
    </div>
  );
}
const vast = { vectorEffect: "non-scaling-stroke" as const };
// Speelbordstijl: blauwe zee met golfjes, schuimranden langs de kust, land dat iets boven het water ligt.
export const STIJL = { zee: ["#4cb8e6", "#1f7fc0"], golf: "rgba(255,255,255,.16)", ringen: ["rgba(255,255,255,.55)", "rgba(255,255,255,.28)", "rgba(255,255,255,.12)"],
  kleuren: ["#ffd166", "#8ed88f", "#ff9b7a", "#b6a4ff", "#6fdccd", "#ffb0cf", "#f4e06d"], rand: "#1d3b4a", sokkel: "#1d5a6e", grens: "rgba(29,59,74,.45)", buren: "#e8dcc0", rivier: "#3da7dd" };
let bewaard: { k: KaartVorm; ringen: React.ReactNode; buren: React.ReactNode; land: React.ReactNode } | null = null;
// De lange paden één keer maken; bij het schuiven veranderen alleen de schaduw onder het land en de golfjes.
function Land({ k, e }: { k: KaartVorm; e: number }) {
  if (bewaard?.k !== k) bewaard = {
    k,
    ringen: STIJL.ringen.map((c, i) => <path key={i} d={k.land} fill="none" stroke={c} strokeWidth={6 + i * 9} strokeLinejoin="round" style={vast} />).reverse(),
    buren: k.buren ? <path d={k.buren} fill={STIJL.buren} stroke={STIJL.rand} strokeWidth={1.2} style={vast} /> : null,
    land: <>
      {k.vlakken ? k.vlakken.map(([c, d], i) => <path key={i} d={d} fill={STIJL.kleuren[c % 7]} fillRule="evenodd" />) : <path d={k.land} fill={STIJL.kleuren[0]} fillRule="evenodd" />}
      {k.vlakken?.map(([, d], i) => <path key={`g${i}`} d={d} fill="none" stroke={STIJL.grens} strokeWidth={1} strokeLinejoin="round" style={vast} />)}
      <path d={k.land} fill="none" stroke={STIJL.rand} strokeWidth={1.6} strokeLinejoin="round" style={vast} />
      {k.meer && <path d={k.meer} fill={STIJL.zee[0]} stroke={STIJL.rand} strokeWidth={0.8} fillRule="evenodd" style={vast} />}
      {k.rivier && <path d={k.rivier} fill="none" stroke={STIJL.rivier} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" style={vast} />}
    </>,
  };
  const b = bewaard;
  return <>
    <defs>
      <linearGradient id="zeekleur" x1="0" y1="0" x2="0.4" y2="1"><stop offset="0" stopColor={STIJL.zee[0]} /><stop offset="1" stopColor={STIJL.zee[1]} /></linearGradient>
      <pattern id="golfjes" width={26} height={14} patternUnits="userSpaceOnUse" patternTransform={`scale(${e})`}><path d="M0 7q3.25 -4 6.5 0t6.5 0" fill="none" stroke={STIJL.golf} strokeWidth={1.2} /></pattern>
    </defs>
    <rect x={-2000} y={-2000} width={5000} height={k.h + 4000} fill="url(#zeekleur)" />
    <rect x={-2000} y={-2000} width={5000} height={k.h + 4000} fill="url(#golfjes)" />
    {b.ringen}
    {k.buren && <path d={k.buren} fill={STIJL.sokkel} transform={`translate(0 ${3 * e})`} />}
    {b.buren}
    <path d={k.land} fill={STIJL.sokkel} fillRule="evenodd" transform={`translate(0 ${3.5 * e})`} />
    {b.land}
  </>;
}
