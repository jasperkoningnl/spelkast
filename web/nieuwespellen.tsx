"use client";
// Negenbord, Kamertje verhuren, Letterbak en Lijntje.
import { PointerEvent as Wijs, useEffect, useRef, useState } from "react";
import { KN, LIGGEND, LIJNTAL } from "@/lib/spellen/kamertje-regels";
import { geldigPad, LN, MIN_LENGTE, waarde } from "@/lib/spellen/letterbak-regels";
import { lijnFout, raakt } from "@/lib/spellen/lijntje-regels";
import { eigenVak, LEGER, NAAM, TEKEN, VLAG, VN } from "@/lib/spellen/vlaggenroof-regels";
import type { Spel } from "./dag";
import { EindUitslag } from "./eind";

const opgegeven = (ik: number, wie: number, naam: string) => (wie === ik ? "Je hebt opgegeven." : `${naam} heeft opgegeven.`);
import type { Duel } from "./partij";
import { isWoord, mv, opslag, useStaat } from "./staat";
import { Blad, Gezicht, IcoonKnop, Kaart, Klein, Knop, Kop, Schuif, spelKleur, Venster } from "./ui";

/** Opgeven, voor alle partijen hier hetzelfde. */
function useOpgeven(hij: string, stuur: (z: object) => void) {
  const [open, zet] = useState(false);
  const knop = <IcoonKnop n="meer" naam="Meer" op={() => zet(true)} />;
  const venster = open && <Venster titel="De partij opgeven?" dicht={() => zet(false)}><p>Dan wint {hij}. Dit kun je niet terugdraaien.</p><div className="rij"><Knop vol={false} op={() => zet(false)}>Terug</Knop><Knop kleur="var(--scrabble)" op={() => { zet(false); stuur({ soort: "stop" }); }}>Opgeven</Knop></div></Venster>;
  return { knop, venster };
}

// ---------- Negenbord

type NegenBeeld = { spelers: number[]; ik: number; vakken: (0 | 1 | null)[]; borden: (0 | 1 | "=" | null)[]; volgend: number | null; laatste: number | null; rij: number[] | null; vrij: number[]; einde: { winnaar: number | null; hoe: string } | null };
const Teken = ({ w, groot }: { w: 0 | 1; groot?: boolean }) => (
  <svg viewBox="0 0 24 24" className={`teken ${w ? "rondje" : "kruisje"} ${groot ? "groot" : ""}`} aria-hidden>{w ? <circle cx="12" cy="12" r="7.2" /> : <path d="M6 6L18 18M18 6L6 18" />}</svg>
);

export function Negenbord({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: NegenBeeld = p.beeld;
  const [keus, zetKeus] = useState<number | null>(null);
  const [bezig, zetBezig] = useState(false);
  const ik = b.ik < 0 ? 0 : b.ik, hij = st.lid(b.spelers[1 - ik]);
  const mijn = !p.klaar && b.vrij.length > 0 && !bezig;
  const stuur = async (z: object) => { zetBezig(true); const n = await zet(z); zetBezig(false); zetKeus(null); if (n) st.ververs(); };
  const { knop, venster } = useOpgeven(hij.naam, stuur);
  const vrij = new Set(b.vrij);
  const naam = (v: number) => `bord ${Math.floor(v / 9) + 1}, vak ${(v % 9) + 1}`;
  return (
    <Blad titel={`Negenbord tegen ${hij.naam}`} rechts={!p.klaar && knop}><Schuif>
      {p.klaar && <><EindUitslag t={t} p={p} /><Klein stijl={{ margin: "-6px 0 10px" }}>{b.einde!.hoe === "opgegeven" && b.einde!.winnaar !== null ? opgegeven(t.ik.id, b.spelers.find((x) => x !== b.einde!.winnaar)!, hij.naam) : b.einde!.hoe[0].toUpperCase() + b.einde!.hoe.slice(1) + "."}</Klein></>}
      {!p.klaar && <Kop maat={20} stijl={{ marginBottom: 10 }}>{!mijn ? `${hij.naam} is aan de beurt` : keus !== null ? "Hier zetten?" : b.volgend === null ? "Je mag op elk open bord" : `Zet op het gemarkeerde bord`}</Kop>}
      <div className="rij midden" style={{ gap: 14, marginBottom: 10 }}>
        <span className="rij midden" style={{ gap: 6 }}><Teken w={ik as 0 | 1} /><b>Jij</b></span>
        <span className="rij midden" style={{ gap: 6 }}><Teken w={(1 - ik) as 0 | 1} /><b>{hij.naam}</b></span>
      </div>
      <div className="negenbord" data-bord>
        {b.borden.map((w, bi) => (
          <div key={bi} className={`bordje ${w !== null ? "af" : ""} ${mijn && (b.volgend === bi || (b.volgend === null && w === null)) ? "hier" : ""} ${b.rij?.includes(bi) ? "rij" : ""}`}>
            {Array.from({ length: 9 }, (_, c) => {
              const v = bi * 9 + c, x = b.vakken[v];
              return <button type="button" key={c} aria-label={`${naam(v)}${x === null ? (vrij.has(v) ? ", vrij" : "") : x === ik ? ", jouw teken" : `, van ${hij.naam}`}`} disabled={!mijn || !vrij.has(v)} className={`${v === b.laatste ? "laatste" : ""} ${v === keus ? "keus" : ""}`} onClick={() => zetKeus(keus === v ? null : v)}>
                {x !== null ? <Teken w={x} /> : v === keus ? <span style={{ opacity: 0.45 }}><Teken w={ik as 0 | 1} /></span> : null}
              </button>;
            })}
            {w !== null && w !== "=" && <span className="winst"><Teken w={w} groot /></span>}
          </div>
        ))}
      </div>
      {!p.klaar && <div className="rij" style={{ marginTop: 14 }}><Knop kleur={spelKleur("negenbord")} aan={mijn && keus !== null} op={() => stuur({ soort: "zet", v: keus })}>{mijn ? "Zet hier" : `Wacht op ${hij.naam}`}</Knop></div>}
      <Klein stijl={{ marginTop: 12 }}>Waar jij zet, bepaalt op welk bord {hij.naam} verder moet. Drie gewonnen borden op een rij wint.</Klein>
      {venster}
    </Schuif></Blad>
  );
}

// ---------- Kamertje verhuren

type KamerBeeld = { spelers: number[]; ik: number; strepen: (number | null)[]; kamers: (number | null)[]; beurt: number; laatste: number[]; laatsteVan: number | null; stand: number[]; gestopt: number | null };
const lijnPos = (l: number) => {
  if (l < LIGGEND) { const r = Math.floor(l / KN), c = l % KN; return { x1: c, y1: r, x2: c + 1, y2: r }; }
  const m = l - LIGGEND, r = Math.floor(m / (KN + 1)), c = m % (KN + 1);
  return { x1: c, y1: r, x2: c, y2: r + 1 };
};

export function Kamertje({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: KamerBeeld = p.beeld;
  const [keus, zetKeus] = useState<number | null>(null);
  const [bezig, zetBezig] = useState(false);
  const ik = b.ik < 0 ? 0 : b.ik, hij = st.lid(b.spelers[1 - ik]);
  const mijn = !p.klaar && b.beurt === ik && !bezig;
  // Vaste kleuren: avatarkleuren lijken soms te veel op elkaar.
  const kleur = (i: number) => (i === ik ? "#2472BE" : "#D9701A");
  const stuur = async (z: object) => { zetBezig(true); const n = await zet(z); zetBezig(false); zetKeus(null); if (n) st.ververs(); };
  const { knop, venster } = useOpgeven(hij.naam, stuur);
  const M = 0.5;
  return (
    <Blad titel={`Kamertje verhuren met ${hij.naam}`} rechts={!p.klaar && knop}><Schuif>
      {p.klaar && <><EindUitslag t={t} p={p} />{b.gestopt !== null && <Klein stijl={{ margin: "-6px 0 10px" }}>{opgegeven(t.ik.id, b.gestopt, st.lid(b.gestopt).naam)}</Klein>}</>}
      {!p.klaar && <Kop maat={20} stijl={{ marginBottom: 8 }}>{!mijn ? `${hij.naam} is aan de beurt` : keus !== null ? "Deze lijn zetten?" : b.laatsteVan === ik && b.laatste.length ? "Kamertje dicht, je mag nog een keer" : "Zet een lijn"}</Kop>}
      <div className="rij" style={{ gap: 10, marginBottom: 10 }}>{[ik, 1 - ik].map((i) => <span key={i} className="rij midden kamerteller" style={{ borderColor: kleur(i) }}><Gezicht lid={st.lid(b.spelers[i])} maat={26} /><b>{i === ik ? "Jij" : hij.naam}</b><b className="tal">{b.stand[i]}</b></span>)}</div>
      <div className="kamerbord" data-bord>
        <svg viewBox={`${-M} ${-M} ${KN + 2 * M} ${KN + 2 * M}`} role="img" aria-label={`Kamertje verhuren: jij ${b.stand[ik]}, ${hij.naam} ${b.stand[1 - ik]}`}>
          {b.kamers.map((w, k) => w !== null && <g key={k}><rect x={(k % KN) + 0.06} y={Math.floor(k / KN) + 0.06} width={0.88} height={0.88} rx={0.08} fill={kleur(w)} opacity={0.85} /><text x={(k % KN) + 0.5} y={Math.floor(k / KN) + 0.66} textAnchor="middle" fontSize={0.42} fontWeight={800} fill="#fff">{[...st.lid(b.spelers[w]).naam][0]?.toUpperCase()}</text></g>)}
          {Array.from({ length: LIJNTAL }, (_, l) => {
            const q = lijnPos(l), wie = b.strepen[l];
            return <g key={l}>
              {wie !== null ? <line {...q} className={`kamerlijn ${b.laatste.includes(l) ? "nieuw" : ""}`} stroke={b.laatste.includes(l) ? kleur(wie) : undefined} />
                : l === keus ? <line {...q} className="kamerlijn keus" stroke={kleur(ik)} /> : <line {...q} className="kamerlijn leeg" />}
              {wie === null && mijn && <line {...q} className="kamerraak" onClick={() => zetKeus(keus === l ? null : l)} />}
            </g>;
          })}
          {Array.from({ length: (KN + 1) ** 2 }, (_, i) => <circle key={i} cx={i % (KN + 1)} cy={Math.floor(i / (KN + 1))} r={0.09} className="stip" />)}
        </svg>
      </div>
      {!p.klaar && <div className="rij" style={{ marginTop: 14 }}><Knop kleur={spelKleur("kamertje")} aan={mijn && keus !== null} op={() => stuur({ soort: "zet", l: keus })}>{mijn ? "Zet lijn" : `Wacht op ${hij.naam}`}</Knop></div>}
      <Klein stijl={{ marginTop: 12 }}>Wie de vierde lijn om een kamertje zet, krijgt het kamertje en mag nog een keer.</Klein>
      {venster}
    </Schuif></Blad>
  );
}

// ---------- Letterbak

type BakBeeld = { ander: number; letters: string[]; duur: number; begonnen: boolean; rest: number; klaar: boolean; anderKlaar: boolean; woorden: string[]; zijn: string[] | null; punten: Record<string, number> | null; mogelijk: number; langste: string[] | null; gestopt: number | null };

export function Letterbak({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: BakBeeld = p.beeld;
  const hij = st.lid(b.ander);
  const [pad, zetPadState] = useState<number[]>([]);
  const padRef = useRef<number[]>([]);
  const zetPad = (q: number[]) => { padRef.current = q; zetPadState(q); };
  const geveegd = useRef(0);
  const [woorden, zetWoorden] = useState<string[]>(b.woorden);
  const [eind, zetEind] = useState(() => Date.now() + b.rest);
  const [nu, zetNu] = useState(Date.now());
  const vegen = useRef(false);
  const { knop, venster } = useOpgeven(hij.naam, (z) => zet(z).then((n) => n && st.ververs()));
  const bezig = b.begonnen && !b.klaar && !p.klaar;
  useEffect(() => { zetEind(Date.now() + b.rest); zetWoorden(b.woorden); }, [b.rest, b.woorden.length]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!bezig) return;
    const k = setInterval(() => zetNu(Date.now()), 250);
    return () => clearInterval(k);
  }, [bezig]);
  const rest = Math.max(0, eind - nu);
  useEffect(() => { if (bezig && rest === 0) zet({ soort: "klaar" }).then((n) => n && st.ververs()); }, [bezig, rest === 0]); // eslint-disable-line react-hooks/exhaustive-deps
  const woord = pad.map((i) => b.letters[i]).join("");
  const voegToe = (w = woord) => {
    zetPad([]);
    if (w.length < MIN_LENGTE) return;
    if (woorden.includes(w)) return st.zeg("Dat woord had je al");
    if (!isWoord(w)) return st.zeg(`${w.toUpperCase()} staat niet in de lijst`);
    zetWoorden((l) => [...l, w]);
    zet({ soort: "woord", w }).then((n) => { if (!n) zetWoorden((l) => l.filter((x) => x !== w)); });
  };
  const vak = (e: Wijs) => {
    const r = e.currentTarget.getBoundingClientRect(), fx = ((e.clientX - r.left) / r.width) * LN, fy = ((e.clientY - r.top) / r.height) * LN;
    const x = Math.floor(fx), y = Math.floor(fy);
    // Alleen het midden van een vak telt, zodat schuin vegen niet per ongeluk een buur pakt.
    if (x < 0 || y < 0 || x >= LN || y >= LN || Math.hypot(fx - x - 0.5, fy - y - 0.5) > 0.38) return null;
    return y * LN + x;
  };
  const raak = (i: number | null) => {
    const q = padRef.current;
    if (i === null || i === q[q.length - 1]) return;
    if (q.length > 1 && q[q.length - 2] === i) return zetPad(q.slice(0, -1)); // terug
    if (q.includes(i) || !geldigPad([...q, i])) return;
    geveegd.current++;
    zetPad([...q, i]);
  };
  // Tik losse letters aan, of veeg in een keer. Een nieuwe tik naast de laatste letter gaat door met hetzelfde woord.
  const neer = (e: Wijs<HTMLDivElement>) => {
    const i = vak(e), q = padRef.current;
    if (i === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    vegen.current = true; geveegd.current = 0;
    if (q.length && (i === q[q.length - 1] || (!q.includes(i) && geldigPad([...q, i])))) { if (i !== q[q.length - 1]) zetPad([...q, i]); }
    else zetPad([i]);
  };
  const op = () => {
    vegen.current = false;
    if (geveegd.current >= 2 && padRef.current.length >= MIN_LENGTE) voegToe(padRef.current.map((i) => b.letters[i]).join(""));
  };
  if (!p.klaar && !b.begonnen) return (
    <Blad titel={`Letterbak met ${hij.naam}`} rechts={knop}><Schuif>
      <Kop maat={24} stijl={{ marginBottom: 8 }}>Drie minuten woorden zoeken</Kop>
      <p>Je krijgt een raster van zestien letters. Veeg over letters die elkaar raken, ook schuin, om een woord te maken. Elke letter een keer per woord, minstens drie letters.</p>
      <p>Woorden die {hij.naam} ook vindt, tellen voor geen van jullie. Lange woorden leveren meer op.</p>
      <Knop kleur={spelKleur("letterbak")} op={() => zet({ soort: "start" }).then((n) => n && st.ververs())}>Start de klok</Knop>
      {venster}
    </Schuif></Blad>
  );
  if (p.klaar || b.klaar) {
    const zijn = new Set(b.zijn ?? []), mijn = new Set(b.woorden);
    const lijst = (l: string[], ander: Set<string>) => <div className="bakwoorden">{[...l].sort((a, c) => c.length - a.length || a.localeCompare(c)).map((w) => <span key={w} className={ander.has(w) ? "dubbel" : ""}>{w}{!ander.has(w) && <i>{waarde(w)}</i>}</span>)}{!l.length && <Klein>Geen woorden</Klein>}</div>;
    return (
      <Blad titel={`Letterbak met ${hij.naam}`}><Schuif>
        {p.klaar ? <><EindUitslag t={t} p={p} />{b.gestopt !== null && <Klein stijl={{ margin: "-6px 0 10px" }}>{opgegeven(t.ik.id, b.gestopt, st.lid(b.gestopt).naam)}</Klein>}</> : <Kaart stijl={{ marginBottom: 14 }}><b>Jouw ronde is klaar</b><Klein>Je vond {mv(b.woorden.length, "woord", "woorden")}. Wacht tot {hij.naam} ook heeft gespeeld; pas dan zie je wie wint.</Klein></Kaart>}
        <Raster letters={b.letters} pad={[]} />
        <Kop maat={20} stijl={{ margin: "16px 0 6px" }}>Jij{b.punten ? `, ${b.punten[t.ik.id]} punten` : ""}</Kop>
        {lijst(b.woorden, zijn)}
        {b.zijn && <><Kop maat={20} stijl={{ margin: "16px 0 6px" }}>{hij.naam}{b.punten ? `, ${b.punten[b.ander]} punten` : ""}</Kop>{lijst(b.zijn, mijn)}<Klein stijl={{ marginTop: 6 }}>Doorgestreept: allebei gevonden, telt niet.</Klein></>}
        {b.langste && <><Kop maat={20} stijl={{ margin: "16px 0 6px" }}>Er zaten {b.mogelijk} woorden in</Kop><Klein>De langste: {b.langste.join(", ")}</Klein></>}
      </Schuif></Blad>
    );
  }
  return (
    <Blad titel={`Letterbak met ${hij.naam}`} rechts={knop}><Schuif>
      <div className="rij midden" style={{ marginBottom: 10 }}><Kop maat={30} stijl={{ flex: 1, fontVariantNumeric: "tabular-nums" }}>{Math.floor(rest / 60000)}:{String(Math.floor((rest % 60000) / 1000)).padStart(2, "0")}</Kop><b>{mv(woorden.length, "woord", "woorden")}</b></div>
      <div className="bakwoord" aria-live="polite">{woord.toUpperCase() || "\u00a0"}</div>
      <div onPointerDown={neer} onPointerMove={(e) => vegen.current && raak(vak(e))} onPointerUp={op} onPointerCancel={op} style={{ touchAction: "none" }}>
        <Raster letters={b.letters} pad={pad} />
      </div>
      <div className="rij" style={{ marginTop: 12 }}><Knop vol={false} op={() => zetPad([])}>Wis</Knop><Knop kleur={spelKleur("letterbak")} aan={woord.length >= MIN_LENGTE} op={() => voegToe()}>Voeg toe</Knop></div>
      <div className="bakwoorden" style={{ marginTop: 14 }}>{[...woorden].reverse().map((w) => <span key={w}>{w}</span>)}</div>
      <Knop vol={false} stijl={{ marginTop: 16 }} op={() => zet({ soort: "klaar" }).then((n) => n && st.ververs())}>Ik ben klaar</Knop>
      {venster}
    </Schuif></Blad>
  );
}
const Raster = ({ letters, pad }: { letters: string[]; pad: number[] }) => (
  <div className="bakraster" role="grid" aria-label="Letterbak">{letters.map((l, i) => <span key={i} role="gridcell" className={pad.includes(i) ? "aan" : ""}>{l.toUpperCase()}</span>)}</div>
);

// ---------- Lijntje

export function Lijntje(s: Spel) {
  const p: { n: number; cijfers: [number, number][]; oplossing: number[] } = s.puzzel;
  const { n } = p;
  const sleutel = p.cijfers.flat().join(",");
  const cijfer = new Map(p.cijfers);
  const een = p.cijfers.find((c) => c[1] === 1)![0];
  const hints = s.zetten.filter((z) => z.t === "h").length;
  const klaar = s.klaar || s.zetten.some((z) => z.t === "p");
  const [pad, zetPadState] = useState<number[]>(() => {
    try { const o = JSON.parse(opslag.lees("lijntje") ?? "null"); if (o?.sleutel === sleutel) return o.pad; } catch {}
    return [een];
  });
  const padRef = useRef(pad);
  const zetPad = (q: number[]) => { padRef.current = q; zetPadState(q); };
  useEffect(() => opslag.bewaar("lijntje", JSON.stringify({ sleutel, pad })), [pad, sleutel]);
  const toon = klaar ? p.oplossing : pad;
  const hint = p.oplossing.slice(0, Math.round(hints * 0.2 * n * n) + (hints ? 1 : 0));
  const sleep = useRef(false);
  const vak = (e: Wijs) => {
    const r = e.currentTarget.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * n), y = Math.floor(((e.clientY - r.top) / r.height) * n);
    return x < 0 || y < 0 || x >= n || y >= n ? null : y * n + x;
  };
  const naar = (i: number | null) => {
    if (i === null || klaar) return;
    const q = padRef.current, k = q.indexOf(i);
    if (k >= 0) { if (k < q.length - 1) zetPad(q.slice(0, k + 1)); return; } // terug naar een vak op de lijn
    if (!raakt(n, q[q.length - 1], i)) return;
    // Een cijfer mag alleen als het het volgende is.
    const c = cijfer.get(i), al = Math.max(0, ...q.map((v) => cijfer.get(v) ?? 0));
    if (c !== undefined && c !== al + 1) return;
    const nieuw = [...q, i];
    zetPad(nieuw);
    if (nieuw.length === n * n && !lijnFout(p, nieuw)) setTimeout(() => s.doe({ t: "p", pad: nieuw }), 150);
  };
  const xy = (i: number) => [(i % n) + 0.5, Math.floor(i / n) + 0.5];
  const lijn = (l: number[]) => l.map((i, k) => `${k ? "L" : "M"}${xy(i).join(" ")}`).join("");
  const kleur = spelKleur("lijntje");
  return (
    <>
      <Klein stijl={{ marginBottom: 10 }}>{klaar ? "Gelukt!" : pad.length === n * n ? lijnFout(p, pad) : `Nog ${n * n - pad.length} vakken. Sleep vanaf het einde van de lijn.`}</Klein>
      <div className="lijnbord" data-bord style={{ touchAction: "none" }}
        onPointerDown={(e) => { const i = vak(e); if (i === null || klaar) return; e.currentTarget.setPointerCapture(e.pointerId); sleep.current = true; naar(i); }}
        onPointerMove={(e) => sleep.current && naar(vak(e))} onPointerUp={() => (sleep.current = false)}>
        <svg viewBox={`0 0 ${n} ${n}`} role="img" aria-label={`Lijntje van ${n} bij ${n}, ${toon.length} vakken gedaan`}>
          {Array.from({ length: n * n }, (_, i) => <rect key={i} x={(i % n) + 0.04} y={Math.floor(i / n) + 0.04} width={0.92} height={0.92} rx={0.12} className="lijnvak" />)}
          {hints > 0 && !klaar && <path d={lijn(hint)} className="lijnhint" />}
          <path d={lijn(toon)} className="lijnspoor" stroke={kleur} />
          {p.cijfers.map(([i, c]) => <g key={i}><circle cx={xy(i)[0]} cy={xy(i)[1]} r={0.32} fill={toon.includes(i) ? kleur : "var(--inkt)"} /><text x={xy(i)[0]} y={xy(i)[1] + 0.13} textAnchor="middle" fontSize={0.36} fontWeight={800} fill={toon.includes(i) ? "#fff" : "var(--kaart)"}>{c}</text></g>)}
        </svg>
      </div>
      {!klaar && <div className="rij" style={{ marginTop: 12 }}>
        <Knop vol={false} op={() => zetPad([een])}>Opnieuw</Knop>
        <Knop vol={false} aan={(hints + 1) * 0.2 < 1} op={() => s.doe({ t: "h" })}>Hint</Knop>
      </div>}
    </>
  );
}

// ---------- Vlaggenroof

type VlagStuk = { v: number; zij: 0 | 1; r: number | null };
type VlagBeeld = {
  spelers: number[]; ik: number; klaar: [boolean, boolean]; meer: number[]; stukken: VlagStuk[]; open: { v: number; r: number } | null;
  weg: { zij: 0 | 1; r: number }[]; laatste: { van: number; naar: number; zij: 0 | 1; botsing: { aanvaller: number; verdediger: number; uitkomst: "a" | "v" | "=" } | null } | null;
  beurt: number | null; mag: Record<string, number[]>; einde: { winnaar: number | null; hoe: string } | null;
};
const VLAG_KLEUR = ["#2472BE", "#D9701A"];

/** Wat er bij de laatste botsing gebeurde, in een zin. */
function botsingTekst(b: VlagBeeld, ik: number, hij: string) {
  const l = b.laatste, bo = l?.botsing;
  if (!l || !bo) return null;
  const mijn = l.zij === ik, wie = mijn ? "Jouw" : `De`, a = `${wie} ${NAAM[bo.aanvaller]}`, d = mijn ? `de ${NAAM[bo.verdediger]} van ${hij}` : `jouw ${NAAM[bo.verdediger]}`;
  const van = mijn ? "" : ` van ${hij}`;
  if (bo.verdediger === VLAG) return `${a}${van} veroverde ${d}.`;
  return bo.uitkomst === "a" ? `${a}${van} versloeg ${d}.` : bo.uitkomst === "v" ? `${a}${van} viel ${d} aan en verloor.` : `${a}${van} en ${d} waren even sterk. Allebei weg.`;
}

export function Vlaggenroof({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: VlagBeeld = p.beeld;
  const ik = b.ik < 0 ? 0 : b.ik, hij = st.lid(b.spelers[1 - ik]);
  const abs = (d: number) => (ik === 1 ? VN * VN - 1 - d : d); // scherm naar bord; werkt ook andersom
  const [bezig, zetBezig] = useState(false);
  const [keus, zetKeus] = useState<number | null>(null); // bordvak van het gekozen stuk
  const [doel, zetDoel] = useState<number | null>(null);
  const sleutel = `vlaggenroof-${p.id}`;
  const [plek, zetPlek] = useState<(number | null)[]>(() => { try { const x = JSON.parse(opslag.lees(sleutel) ?? "null"); if (Array.isArray(x) && x.length === LEGER.length) return x; } catch {} return LEGER.map(() => null); });
  const [pak, zetPak] = useState<number | null>(null); // index in LEGER van het stuk dat je neerzet
  useEffect(() => { opslag.bewaar(sleutel, JSON.stringify(plek)); }, [plek, sleutel]);
  const stuur = async (z: object) => { zetBezig(true); const n = await zet(z); zetBezig(false); zetKeus(null); zetDoel(null); if (n) st.ververs(); };
  const { knop, venster } = useOpgeven(hij.naam, stuur);
  const opstellen = !p.klaar && !b.klaar[ik], wacht = !p.klaar && b.klaar[ik] && !b.klaar[1 - ik];
  const mijn = !p.klaar && b.beurt === t.ik.id && !bezig;
  const meer = new Set(b.meer), opVak = new Map(b.stukken.map((s) => [s.v, s]));
  const doelen = new Set(keus !== null ? b.mag[keus] ?? [] : []);

  const tik = (v: number) => {
    if (opstellen) {
      const i = plek.indexOf(v);
      if (pak !== null) { if (!eigenVak(ik, v)) return; const n = plek.map((x) => (x === v ? plek[pak] : x)); n[pak] = v; zetPlek(n); zetPak(n.findIndex((x) => x === null) >= 0 ? n.findIndex((x) => x === null) : null); }
      else if (i >= 0) zetPak(i);
      return;
    }
    if (!mijn) return;
    if (doelen.has(v)) zetDoel(doel === v ? null : v);
    else if (b.mag[v]) { zetKeus(keus === v ? null : v); zetDoel(null); }
  };
  const inhoud = (v: number) => {
    if (opstellen) { const i = plek.indexOf(v); return i >= 0 ? { zij: ik, r: LEGER[i] as number | null, gekozen: pak === i } : null; }
    const s = opVak.get(v);
    if (!s) return null;
    return { zij: s.zij, r: s.r ?? (b.open?.v === v ? b.open.r : null), gekozen: v === keus };
  };
  const laatste = new Set(b.laatste && !opstellen ? [b.laatste.van, b.laatste.naar] : []);
  const kop = p.klaar ? null : opstellen ? (pak !== null ? `Zet je ${NAAM[LEGER[pak]]} neer` : plek.every((x) => x !== null) ? "Alles staat. Klaar?" : "Kies een stuk") : wacht ? `Wacht tot ${hij.naam} heeft opgesteld` : !mijn ? `${hij.naam} is aan de beurt` : doel !== null ? (opVak.get(doel) ? "Aanvallen?" : "Hierheen?") : keus !== null ? "Kies waar hij heen gaat" : "Kies een stuk";
  const tekst = botsingTekst(b, ik, hij.naam);
  const wegVan = (zij: number) => b.weg.filter((x) => x.zij === zij).map((x) => x.r).sort((x, y) => y - x);
  return (
    <Blad titel={`Vlaggenroof tegen ${hij.naam}`} rechts={!p.klaar && knop}><Schuif>
      {p.klaar && <><EindUitslag t={t} p={p} /><Klein stijl={{ margin: "-6px 0 10px" }}>{b.einde!.hoe === "opgegeven" && b.einde!.winnaar !== null ? opgegeven(t.ik.id, b.spelers.find((x) => x !== b.einde!.winnaar)!, hij.naam) : b.einde!.hoe[0].toUpperCase() + b.einde!.hoe.slice(1) + "."}</Klein></>}
      {kop && <Kop maat={20} stijl={{ marginBottom: 6 }}>{kop}</Kop>}
      {tekst && !opstellen && <Klein stijl={{ marginBottom: 8 }}>{tekst}</Klein>}
      {opstellen && <Klein stijl={{ marginBottom: 8 }}>Je stelt op in je onderste twee rijen. {hij.naam} ziet niet waar je stukken staan.</Klein>}
      <div className="vlagbord" data-bord>
        {Array.from({ length: VN * VN }, (_, d) => {
          const v = abs(d), x = inhoud(v), rij = Math.floor(d / VN);
          const zone = opstellen && rij >= VN - 2;
          return <button type="button" key={d} className={`${meer.has(v) ? "meer" : (rij + d) % 2 ? "donker" : ""} ${zone ? "zone" : ""} ${laatste.has(v) ? "laatste" : ""} ${doelen.has(v) ? "doel" : ""} ${v === doel ? "keus" : ""}`}
            aria-label={`vak ${String.fromCharCode(97 + (d % VN))}${VN - rij}${meer.has(v) ? ", water" : x ? (x.zij === ik ? `, jouw ${NAAM[x.r!]}` : x.r !== null ? `, ${NAAM[x.r]} van ${hij.naam}` : `, stuk van ${hij.naam}`) : ""}`}
            disabled={meer.has(v) || p.klaar || (!opstellen && !mijn)} onClick={() => tik(v)}>
            {x && <span className={`stuk ${x.gekozen ? "gekozen" : ""}`} style={{ background: VLAG_KLEUR[x.zij === ik ? 0 : 1] }}>{x.r !== null ? TEKEN[x.r] : ""}</span>}
          </button>;
        })}
      </div>
      {opstellen && <div className="vlagbak">{LEGER.map((r, i) => plek[i] === null && <button type="button" key={i} className={`stuk ${pak === i ? "gekozen" : ""}`} style={{ background: VLAG_KLEUR[0] }} aria-label={NAAM[r]} onClick={() => zetPak(pak === i ? null : i)}>{TEKEN[r]}</button>)}</div>}
      {opstellen && <div className="rij" style={{ marginTop: 12, gap: 10 }}>
        <Knop vol={false} aan={plek.some((x) => x !== null)} op={() => { zetPlek(LEGER.map(() => null)); zetPak(0); }}>Alles terug</Knop>
        <Knop kleur={spelKleur("vlaggenroof")} aan={!bezig && plek.every((x) => x !== null)} op={() => stuur({ soort: "opstelling", plek })}>Klaar</Knop>
      </div>}
      {!p.klaar && !opstellen && !wacht && <div className="rij" style={{ marginTop: 14 }}><Knop kleur={spelKleur("vlaggenroof")} aan={mijn && keus !== null && doel !== null} op={() => stuur({ soort: "zet", van: keus, naar: doel })}>{!mijn ? `Wacht op ${hij.naam}` : doel !== null && opVak.get(doel) ? "Val aan" : "Zet"}</Knop></div>}
      {!opstellen && b.weg.length > 0 && <div style={{ marginTop: 14 }}>
        {[[ik, "Jij bent kwijt"], [1 - ik, `${hij.naam} is kwijt`]].map(([zij, label]) => wegVan(zij as number).length > 0 && <div key={zij} className="rij midden vlagweg"><Klein>{label}</Klein>{wegVan(zij as number).map((r, i) => <span key={i} className="stuk klein" style={{ background: VLAG_KLEUR[zij === ik ? 0 : 1] }}>{TEKEN[r]}</span>)}</div>)}
      </div>}
      <Klein stijl={{ marginTop: 12 }}>Het hoogste getal wint. Een bom verslaat iedereen behalve een mineur (3), en de spion (S) wint als hij de maarschalk (10) aanvalt. Een verkenner (2) mag zo ver als hij wil.</Klein>
      {venster}
    </Schuif></Blad>
  );
}
