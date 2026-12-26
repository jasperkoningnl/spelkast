"use client";
import { useEffect, useState } from "react";
import TEKENING from "@/data/tekeningen.json";
import type { Spel } from "./dag";
import { opslag } from "./staat";
import { IcoonKnop, Klein, Knop, Kop, LID, spelKleur } from "./ui";

type Puzzel = { n: number; titel: string; kamers: string[]; kamer: number[]; dingen: string[]; mensen: { naam: string; rol: string; tips: string[] }[]; plek: number[]; dader: number };
type Vorm = { k: string; d: string; l?: number };
const DINGEN = TEKENING.dingen as Record<string, Vorm[]>;
const VLOER = ["#f6dcc4", "#d3e6c9", "#cfe0f0", "#ecd5e8", "#f4e7b4", "#d8dcd4"];
export const DICHT = ["plant", "tafel", "kast", "lamp"];

export function Dader(s: Spel) {
  const p: Puzzel = s.puzzel;
  const { n } = p, v = n - 1;
  const sleutel = `${p.titel}${p.kamer.join("")}${p.mensen[0].naam}`;
  const hints: number[] = s.zetten.filter((z) => z.t === "h").map((z) => z.p);
  const af = s.klaar || s.zetten.some((z) => z.t === "k");
  type Stand = { plek: number[]; kruis: number[] };
  const [stand, zetStand] = useState<Stand>(() => {
    try { const o = JSON.parse(opslag.lees("dader") ?? "null"); if (o?.sleutel === sleutel) return o; } catch {}
    return { plek: Array(n).fill(-1), kruis: [] };
  });
  const [terug, zetTerug] = useState<Stand[]>([]);
  const [wie, zetWie] = useState<number | null>(null);
  useEffect(() => opslag.bewaar("dader", JSON.stringify({ sleutel, ...stand })), [stand, sleutel]);
  const plek = stand.plek.map((x, q) => (af || hints.includes(q) ? p.plek[q] : x));
  const naar = (x: Stand) => { zetTerug([...terug.slice(-60), stand]); zetStand(x); };
  const dicht = (i: number) => DICHT.includes(p.dingen[i]);
  const bezet = (i: number, zonder: number | null) => plek.some((j, q) => q !== zonder && j >= 0 && (Math.floor(j / n) === Math.floor(i / n) || j % n === i % n));
  const tik = (i: number) => {
    if (af || dicht(i)) return;
    const daar = plek.indexOf(i);
    if (wie === null) {
      if (daar >= 0) return zetWie(daar);
      return naar({ ...stand, kruis: stand.kruis.includes(i) ? stand.kruis.filter((x) => x !== i) : [...stand.kruis, i] });
    }
    if (hints.includes(wie)) return s.zeg(`${p.mensen[wie].naam} staat al goed.`);
    if (daar === wie) { naar({ ...stand, plek: plek.map((x, q) => (q === wie ? -1 : x)) }); return; }
    if (daar >= 0) return zetWie(daar);
    if (bezet(i, wie)) return s.zeg("In elke rij en kolom staat maar een persoon.");
    naar({ plek: plek.map((x, q) => (q === wie ? i : x)), kruis: stand.kruis.filter((x) => x !== i) });
    zetWie(null);
  };
  const allen = plek.every((x) => x >= 0);
  const los = () => {
    if (plek.every((x, q) => x === p.plek[q])) s.doe({ t: "k", plek: p.plek });
    else { s.doe({ t: "f" }); s.zeg("Er klopt nog iets niet. Dat kost 10 punten."); }
  };
  const hint = () => {
    const q = plek.findIndex((x, k) => x !== p.plek[k]);
    if (q < 0) return s.zeg("Iedereen staat al goed.");
    const i = p.plek[q];
    zetTerug([]);
    // Wie hierdoor in de weg staat, gaat terug naar de lijst.
    zetStand({ plek: plek.map((x, k) => (k === q ? i : x >= 0 && (Math.floor(x / n) === Math.floor(i / n) || x % n === i % n) ? -1 : x)), kruis: stand.kruis.filter((x) => x !== i) });
    zetWie(null);
    s.doe({ t: "h", p: q });
  };
  const muur = (i: number) => {
    const l: string[] = [], d = "#12282d", w = "2px";
    if (i % n && p.kamer[i] !== p.kamer[i - 1]) l.push(`inset ${w} 0 ${d}`);
    if (i % n < n - 1 && p.kamer[i] !== p.kamer[i + 1]) l.push(`inset -${w} 0 ${d}`);
    if (i >= n && p.kamer[i] !== p.kamer[i - n]) l.push(`inset 0 ${w} ${d}`);
    if (i < n * n - n && p.kamer[i] !== p.kamer[i + n]) l.push(`inset 0 -${w} ${d}`);
    return l.join(",") || undefined;
  };
  const kleurVan = (q: number) => (q === v ? "#4a5a60" : LID[[0, 1, 2, 3, 6, 5][q] ?? 7]);
  const dader = p.mensen[p.dader];
  return (
    <>
      <Kop maat={24}>{p.titel}</Kop>
      <Klein stijl={{ margin: "4px 0 12px" }}>{af ? <><b>{dader.naam}, {dader.rol}, heeft het gedaan.</b> Alleen {dader.naam} was samen met {p.mensen[v].naam} in dezelfde kamer.</> : `${p.mensen[v].naam} is vermoord. Zet iedereen op de juiste plek. Wie met ${p.mensen[v].naam} in de kamer was, is de dader.`}</Klein>
      <div className="plattegrond" data-dader style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {p.kamer.map((k, i) => {
          const q = plek.indexOf(i), ding = p.dingen[i], eerste = p.kamer.indexOf(k) === i;
          return (
            <button type="button" key={i} disabled={af || dicht(i)} style={{ background: VLOER[k], boxShadow: muur(i) }} onClick={() => tik(i)}
              aria-label={`rij ${Math.floor(i / n) + 1}, kolom ${(i % n) + 1}, ${p.kamers[k]}${ding ? `, ${ding}` : ""}${q >= 0 ? `, ${p.mensen[q].naam}` : stand.kruis.includes(i) ? ", kruisje" : ""}`}>
              {eerste && <em>{p.kamers[k]}</em>}
              {ding && <svg viewBox="0 0 24 24" className={q >= 0 ? "onder" : ""} strokeLinecap="round">{DINGEN[ding].map((x, m) => <path key={m} d={x.d} fill={x.l ? "none" : x.k} stroke={x.l ? x.k : undefined} strokeWidth={x.l} />)}</svg>}
              {q >= 0 ? <span className={`mens ${q === wie ? "gekozen" : ""} ${af && q === p.dader ? "schuldig" : ""}`} style={{ background: kleurVan(q) }}>{p.mensen[q].naam[0]}</span> : !af && !dicht(i) && (stand.kruis.includes(i) ? <u>×</u> : bezet(i, null) ? <u className="licht">×</u> : null)}
            </button>
          );
        })}
      </div>
      {!af && <>
        <div className="wielijst">{p.mensen.map((m, q) => <button type="button" key={q} aria-label={`Kies ${m.naam}`} aria-pressed={q === wie} onClick={() => zetWie(q === wie ? null : q)}><span className="mens" style={{ background: kleurVan(q), opacity: plek[q] >= 0 ? 0.45 : 1 }}>{m.naam[0]}</span></button>)}</div>
        <Klein stijl={{ minHeight: 40, marginTop: 4, ...(wie !== null ? { color: "var(--inkt)" } : {}) }}>{wie === null ? "Kies iemand en tik op een vak. Zonder keuze zet je kruisjes." : `${p.mensen[wie].naam}, ${p.mensen[wie].rol}, ${p.mensen[wie].tips.join(" en ")}.`}</Klein>
      </>}
      {!af && <div className="rij midden" style={{ margin: "4px 0 12px" }}>
        <IcoonKnop n="ongedaan" naam="Ongedaan maken" aan={terug.length > 0} op={() => { zetStand(terug[terug.length - 1]); zetTerug(terug.slice(0, -1)); }} />
        <Knop vol={false} icoon="idee" op={hint}>Hint</Knop>
        <Knop kleur={spelKleur("dader")} aan={allen} op={los}>Los op</Knop>
      </div>}
      <div className="verdachten" role="radiogroup" aria-label="Verdachten">
        {p.mensen.map((m, q) => (
          <button type="button" key={q} role="radio" aria-checked={q === wie} disabled={af} onClick={() => zetWie(q === wie ? null : q)}>
            <span className="mens" style={{ background: kleurVan(q), opacity: plek[q] >= 0 && !af ? 0.45 : 1 }}>{m.naam[0]}</span>
            <span><b>{m.naam}</b>, {m.rol}<Klein>{m.tips.join(" en ")}</Klein></span>
          </button>
        ))}
      </div>
      {!af && <Klein stijl={{ marginTop: 12 }}>Op een stoel of kleed kan iemand staan, op een plant, tafel, kast of lamp niet. Naast betekent direct ernaast, in dezelfde kamer. Een hint kost 15 punten.</Klein>}
    </>
  );
}
