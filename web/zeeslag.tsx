"use client";
import { PointerEvent as Wijs, useRef, useState } from "react";
import { NAMEN, schip, VLOOT, willekeurigeVloot, ZN } from "@/lib/spellen/zeeslag-regels";
import { EindUitslag } from "./eind";
import type { Duel } from "./partij";
import { opsomming, useStaat } from "./staat";
import { Blad, Icoon, IcoonKnop, Klein, Knop, Kop, Schuif, spelKleur, Venster } from "./ui";

type Beeld = {
  ander: number; opgesteld: boolean; mijnVloot: number[][] | null; schoten: number; raak: number[]; mis: number[]; gezonken: (number[] | null)[];
  zijnRaak: number[]; zijnMis: number[]; mijnLaatste: number[]; zijnLaatste: number[]; gestopt: number | null;
};
const staat = (s: number[]) => s[1] - s[0] === ZN;

function Boot({ s, op }: { s: number[]; op?: string }) {
  const v = staat(s), l = s.length, x = s[0] % ZN, y = Math.floor(s[0] / ZN);
  return (
    <g transform={`translate(${x} ${y})${v ? " translate(1 0) rotate(90)" : ""}`} className={`boot ${op ?? ""}`}>
      <path d={`M.12 .5Q.12 .14 .5 .14H${l - 0.75}Q${l - 0.3} .2 ${l - 0.08} .5Q${l - 0.3} .8 ${l - 0.75} .86H.5Q.12 .86 .12 .5Z`} />
      <rect x={l / 2 - 0.42} y=".32" width=".84" height=".36" rx=".1" className="brug" />
      {l > 2 && <><circle cx=".75" cy=".5" r=".13" className="brug" /><circle cx={l - 0.95} cy=".5" r=".13" className="brug" /></>}
    </g>
  );
}
const Lijnen = () => <path className="zeelijn" d={Array.from({ length: ZN - 1 }, (_, i) => `M${i + 1} 0V${ZN}M0 ${i + 1}H${ZN}`).join("")} />;
const Schot = ({ i, raak, vers }: { i: number; raak: boolean; vers: boolean }) => {
  const x = (i % ZN) + 0.5, y = Math.floor(i / ZN) + 0.5;
  return raak ? <g className="raak"><circle cx={x} cy={y} r=".36" />{vers && <circle cx={x} cy={y} r=".45" className="vers" />}<path d={`M${x - 0.15} ${y - 0.15}l.3 .3m0 -.3l-.3 .3`} /></g>
    : <g className="mis"><circle cx={x} cy={y} r=".14" />{vers && <circle cx={x} cy={y} r=".3" className="vers" />}</g>;
};

export function Zeeslag({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: Beeld = p.beeld;
  const [doel, zetDoel] = useState<number[]>([]);
  const [bezig, zetBezig] = useState(false);
  const [stop, zetStop] = useState(false);
  const [eigen, zetEigen] = useState(false);
  const [nieuws, zetNieuws] = useState<string | null>(null);
  const hij = st.lid(b.ander).naam, kleur = spelKleur("zeeslag");
  const beurt = p.aanZet.includes(t.ik.id);
  const stuur = async (z: object) => { zetBezig(true); const n = await zet(z); zetBezig(false); if (n) st.ververs(); return n; };
  const al = new Set([...b.raak, ...b.mis]);
  const tik = (i: number) => {
    if (!beurt || bezig || !b.opgesteld) return;
    if (doel.includes(i)) zetDoel(doel.filter((x) => x !== i));
    else if (al.has(i)) st.zeg("Daar heb je al geschoten");
    else if (doel.length < b.schoten) zetDoel([...doel, i]);
    else zetDoel([...doel.slice(1), i]);
  };
  const vuur = async () => {
    const voor = b.gezonken.map((x) => !!x);
    const n = await stuur({ soort: "vuur", cellen: doel });
    if (!n) return;
    const c: Beeld = n.beeld, raak = doel.filter((i) => c.raak.includes(i)).length;
    const weg = c.gezonken.flatMap((x, i) => (x && !voor[i] ? [NAMEN[i]] : []));
    zetDoel([]);
    zetNieuws(weg.length ? `Gezonken: ${opsomming(weg)}!` : raak ? `${raak} keer raak!` : "Allemaal mis");
  };
  const meer = !p.klaar && <IcoonKnop n="meer" naam="Meer" op={() => zetStop(true)} />;
  const venster = stop && <Venster titel="De strijd opgeven?" dicht={() => zetStop(false)}><p>Dan wint {hij}. Dit kun je niet terugdraaien.</p><div className="rij"><Knop vol={false} op={() => zetStop(false)}>Terug</Knop><Knop kleur="var(--scrabble)" op={() => { zetStop(false); stuur({ soort: "stop" }); }}>Opgeven</Knop></div></Venster>;
  const schade = b.zijnLaatste.length > 0 && <Klein>{hij} schoot {b.zijnLaatste.filter((i) => b.zijnRaak.includes(i)).length || "niets"} raak</Klein>;
  const zee = (soort: string) => <span className={`zeebord ${soort}`} style={{ display: "block" }}><svg viewBox={`0 0 ${ZN} ${ZN}`} role="img" aria-label="Jouw zee"><Lijnen />{b.mijnVloot?.map((s, i) => <Boot key={i} s={s} op={s.every((x) => b.zijnRaak.includes(x)) ? "weg" : ""} />)}{b.zijnMis.map((i) => <Schot key={i} i={i} raak={false} vers={b.zijnLaatste.includes(i)} />)}{b.zijnRaak.map((i) => <Schot key={i} i={i} raak vers={b.zijnLaatste.includes(i)} />)}</svg></span>;
  if (!p.klaar && !b.mijnVloot) return <Blad titel="Zeeslag" rechts={meer}><Opstellen klaar={(schepen) => stuur({ soort: "vloot", schepen })} bezig={bezig} />{venster}</Blad>;
  return (
    <Blad titel={`Zeeslag tegen ${hij}`} rechts={meer}><Schuif>
      {p.klaar && <EindUitslag t={t} p={p} />}
      {!p.klaar && <Kop maat={21} stijl={{ marginBottom: 8 }}>{!b.opgesteld ? `Wacht tot ${hij} de vloot klaarlegt` : beurt ? (doel.length < b.schoten ? `Kies ${b.schoten} vakken` : "Klaar om te vuren") : nieuws ?? `${hij} is aan de beurt`}</Kop>}
      {(b.opgesteld || p.klaar) && <>
        <div className="zeebord" data-zee="ander">
          <svg viewBox={`0 0 ${ZN} ${ZN}`} aria-hidden><Lijnen />
            {b.gezonken.map((s, i) => s && <Boot key={i} s={s} op={s.every((x) => b.raak.includes(x)) ? "weg" : ""} />)}
            {b.mis.map((i) => <Schot key={i} i={i} raak={false} vers={b.mijnLaatste.includes(i)} />)}{b.raak.map((i) => <Schot key={i} i={i} raak vers={b.mijnLaatste.includes(i)} />)}
            {doel.map((i) => <g key={i} className="richt" transform={`translate(${(i % ZN) + 0.5} ${Math.floor(i / ZN) + 0.5})`}><circle r=".32" /><path d="M0 -.46V-.18M0 .46V.18M-.46 0H-.18M.46 0H.18" /></g>)}
          </svg>
          {!p.klaar && <div className="zeevakken">{Array.from({ length: ZN * ZN }, (_, i) => <button type="button" key={i} aria-label={`${"ABCDEFGHIJ"[i % ZN]}${Math.floor(i / ZN) + 1}${b.raak.includes(i) ? ", raak" : b.mis.includes(i) ? ", mis" : doel.includes(i) ? ", gekozen" : ""}`} onClick={() => tik(i)} />)}</div>}
        </div>
        <div className="vloot" aria-label={`Nog ${b.gezonken.filter((x) => !x).length} schepen van ${hij}`}>{VLOOT.map((l, i) => <span key={i} className={b.gezonken[i] && b.gezonken[i]!.every((x) => b.raak.includes(x)) ? "weg" : ""}>{Array.from({ length: l }, (_, k) => <i key={k} />)}</span>)}</div>
        {!p.klaar && <Knop kleur={kleur} aan={beurt && doel.length === b.schoten && !bezig} op={vuur}>{beurt ? `Vuur (${doel.length} van ${b.schoten})` : `Wacht op ${hij}`}</Knop>}
      </>}
      {b.opgesteld && !p.klaar
        // Tijdens het schieten is je eigen vloot een balkje; een tik laat hem groot zien.
        ? <button type="button" className="vlootbalk" onClick={() => zetEigen(true)}>{zee("")}<span><b>Jouw vloot</b><Klein>Nog {b.mijnVloot?.filter((s) => !s.every((x) => b.zijnRaak.includes(x))).length} van {VLOOT.length} schepen</Klein>{schade}</span><Icoon n="op" maat={20} /></button>
        : <><Kop maat={18} stijl={{ margin: "20px 0 8px" }}>Jouw vloot</Kop>{zee(p.klaar ? "klein" : "")}</>}
      {eigen && <Venster titel="Jouw vloot" dicht={() => zetEigen(false)}>{zee("")}{schade}<Knop vol={false} op={() => zetEigen(false)}>Sluiten</Knop></Venster>}
      {venster}
    </Schuif></Blad>
  );
}

function Opstellen({ klaar, bezig }: { klaar: (v: number[][]) => void; bezig: boolean }) {
  const st = useStaat();
  const [v, zetV] = useState(() => willekeurigeVloot(Math.random));
  const [sleep, zetSleep] = useState<{ nr: number; s: number[]; goed: boolean } | null>(null);
  const pak = useRef<{ nr: number; deel: number; begin: number; ver: boolean } | null>(null);
  const vak = (e: Wijs) => {
    const r = e.currentTarget.getBoundingClientRect(), k = (x: number) => Math.min(ZN - 1, Math.max(0, Math.floor(x * ZN)));
    return [k((e.clientX - r.left) / r.width), k((e.clientY - r.top) / r.height)];
  };
  const vrij = (s: number[], nr: number) => !v.some((x, i) => i !== nr && x.some((c) => s.includes(c)));
  // Zet een schip met het gepakte deel op dit vak en schuift het zo nodig binnen het bord.
  const leg = (nr: number, x: number, y: number, deel: number, omlaag: boolean) => {
    const l = VLOOT[nr], k = (q: number) => Math.min(ZN - l, Math.max(0, q));
    return omlaag ? schip(k(y - deel) * ZN + x, l, true)! : schip(y * ZN + k(x - deel), l, false)!;
  };
  const neer = (e: Wijs<HTMLDivElement>) => {
    if (!e.isPrimary) return;
    const [x, y] = vak(e), i = y * ZN + x, nr = v.findIndex((s) => s.includes(i));
    if (nr < 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    pak.current = { nr, deel: v[nr].indexOf(i), begin: i, ver: false };
  };
  const beweeg = (e: Wijs) => {
    const d = pak.current;
    if (!d) return;
    const [x, y] = vak(e);
    if (!d.ver && y * ZN + x === d.begin) return;
    d.ver = true;
    const s = leg(d.nr, x, y, d.deel, staat(v[d.nr]));
    zetSleep({ nr: d.nr, s, goed: vrij(s, d.nr) });
  };
  const los = () => {
    const d = pak.current;
    pak.current = null;
    zetSleep(null);
    if (!d) return;
    if (d.ver) { if (sleep?.goed) zetV(v.map((x, i) => (i === d.nr ? sleep.s : x))); return; }
    const x = d.begin % ZN, y = Math.floor(d.begin / ZN), om = !staat(v[d.nr]);
    // Draaien om het vak waar je tikt; past dat niet, dan een ander deel van het schip.
    const mag = [d.deel, ...VLOOT.keys()].filter((k) => k < VLOOT[d.nr]).map((k) => leg(d.nr, x, y, k, om)).find((s) => vrij(s, d.nr));
    if (mag) zetV(v.map((q, i) => (i === d.nr ? mag : q)));
    else st.zeg("Daar is geen ruimte om te draaien");
  };
  return (
    <Schuif>
      <Kop maat={24}>Leg je vloot klaar</Kop>
      <Klein stijl={{ margin: "4px 0 12px" }}>Sleep een schip om het te verplaatsen, tik erop om het te draaien. Schepen mogen elkaar raken.</Klein>
      <div className="zeebord opstel" data-zee="opstel" onPointerDown={neer} onPointerMove={beweeg} onPointerUp={los} onPointerCancel={() => { pak.current = null; zetSleep(null); }}>
        <svg viewBox={`0 0 ${ZN} ${ZN}`} role="img" aria-label="Jouw zee"><Lijnen />{v.map((s, i) => i !== sleep?.nr && <Boot key={i} s={s} />)}{sleep && <Boot s={sleep.s} op={sleep.goed ? "los" : "fout"} />}</svg>
      </div>
      <div className="rij" style={{ marginTop: 14 }}><Knop vol={false} icoon="schud" op={() => zetV(willekeurigeVloot(Math.random))}>Schud</Knop><Knop kleur={spelKleur("zeeslag")} aan={!bezig} op={() => klaar(v)}>Klaar</Knop></div>
      <Klein stijl={{ marginTop: 14 }}><Icoon n="idee" maat={16} /> Je schiet drie keer per beurt. Wie begint, schiet de eerste keer twee keer.</Klein>
    </Schuif>
  );
}
