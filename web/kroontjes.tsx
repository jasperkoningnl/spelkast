"use client";
import { PointerEvent as Wijs, useEffect, useMemo, useRef, useState } from "react";
import type { Spel } from "./dag";
import { opslag } from "./staat";
import { IcoonKnop, Klein, Knop, spelKleur } from "./ui";

const TINT = ["#f4b8b0", "#f6d27a", "#b9dd9b", "#9fd0ea", "#cdb4ea", "#f3b27a", "#d9d6cd", "#93d6c4", "#f0a9d2"];
export const Kroon = ({ kleur = "#12282d" }: { kleur?: string }) => <svg viewBox="0 0 24 24" aria-hidden><path d="M3.5 18.5L2 7.5L7.8 11.6L12 4.5L16.2 11.6L22 7.5L20.5 18.5Z" fill={kleur} stroke={kleur} strokeWidth="1.6" strokeLinejoin="round" /></svg>;

export function Kroontjes(s: Spel) {
  const p: { n: number; vakken: number[]; oplossing: number[] } = s.puzzel;
  const { n, vakken } = p;
  const sleutel = vakken.join("");
  const hints: number[] = s.zetten.filter((z) => z.t === "h").map((z) => z.r * n + p.oplossing[z.r]);
  const ingeleverd = s.klaar || s.zetten.some((z) => z.t === "k");
  // 0 leeg, 1 kruisje, 2 kroon
  const [bord, zetBord] = useState<number[]>(() => {
    try {
      const o = JSON.parse(opslag.lees("kroontjes") ?? "null");
      if (o?.sleutel === sleutel && o.bord.length === n * n) return o.bord;
    } catch {}
    return Array(n * n).fill(0);
  });
  const [terug, zetTerug] = useState<number[][]>([]);
  useEffect(() => opslag.bewaar("kroontjes", JSON.stringify({ sleutel, bord })), [bord, sleutel]);
  const toon = ingeleverd ? vakken.map((_, i) => (p.oplossing[Math.floor(i / n)] === i % n ? 2 : 0)) : bord.map((x, i) => (hints.includes(i) ? 2 : x));
  const kronen = toon.flatMap((x, i) => (x === 2 ? [i] : []));
  const raakt = (a: number, b: number) => {
    const dr = Math.abs(Math.floor(a / n) - Math.floor(b / n)), dc = Math.abs((a % n) - (b % n));
    return a !== b && (!dr || !dc || vakken[a] === vakken[b] || (dr === 1 && dc === 1));
  };
  const fout = new Set(kronen.filter((a) => kronen.some((b) => raakt(a, b))));
  const dicht = useMemo(() => new Set(vakken.flatMap((_, i) => (kronen.some((k) => raakt(i, k)) ? [i] : []))), [kronen.join()]); // eslint-disable-line react-hooks/exhaustive-deps

  const sleep = useRef<{ i: number; begin: number[]; verf: number | null } | null>(null);
  const wissel = (b: number[], i: number) => b.map((x, j) => (j === i ? (x + 1) % 3 : x));
  const zet = (nieuw: number[], oud: number[]) => {
    zetTerug([...terug.slice(-60), oud]);
    zetBord(nieuw);
    const k = nieuw.flatMap((x, i) => (x === 2 || hints.includes(i) ? [i] : []));
    if (k.length === n && !k.some((a) => k.some((b) => raakt(a, b)))) s.doe({ t: "k", k: k.map((i) => i % n) });
  };
  const vak = (e: Wijs) => {
    const r = e.currentTarget.getBoundingClientRect(), x = Math.floor(((e.clientX - r.left) / r.width) * n), y = Math.floor(((e.clientY - r.top) / r.height) * n);
    return x < 0 || y < 0 || x >= n || y >= n ? null : y * n + x;
  };
  const neer = (e: Wijs<HTMLDivElement>) => {
    const i = vak(e);
    if (ingeleverd || !e.isPrimary || i === null) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    sleep.current = { i, begin: bord, verf: null };
  };
  // Slepen vanaf een leeg vak zet kruisjes, slepen vanaf een kruisje haalt ze weg.
  const beweeg = (e: Wijs) => {
    const d = sleep.current, i = d && vak(e);
    if (!d || i === null || (d.verf === null && (i === d.i || d.begin[d.i] === 2 || hints.includes(d.i)))) return;
    const eerst = d.verf === null;
    d.verf ??= d.begin[d.i] ? 0 : 1;
    zetBord((b) => b.map((x, j) => ((j === i || (eerst && j === d.i)) && x !== 2 && !hints.includes(j) ? d.verf! : x)));
  };
  const los = () => {
    const d = sleep.current;
    sleep.current = null;
    if (!d) return;
    if (d.verf !== null) zetTerug([...terug.slice(-60), d.begin]);
    else if (!hints.includes(d.i)) zet(wissel(bord, d.i), bord);
  };
  const hint = () => {
    const r = p.oplossing.findIndex((c, r) => toon[r * n + c] !== 2);
    if (r < 0) return;
    const i = r * n + p.oplossing[r];
    // Een kroon die hiermee botst, staat zeker fout en gaat dus weg.
    const nieuw = bord.map((x, j) => (j === i ? 2 : x === 2 && raakt(i, j) && !hints.includes(j) ? 0 : x));
    zetTerug([]);
    zetBord(nieuw);
    s.doe({ t: "h", r });
    const k = nieuw.flatMap((x, j) => (x === 2 || hints.includes(j) ? [j] : []));
    if (k.length === n && !k.some((a) => k.some((b) => raakt(a, b)))) setTimeout(() => nu.current(k), 300);
  };
  const nu = useRef((k: number[]) => s.doe({ t: "k", k: k.map((i) => i % n) }));
  nu.current = (k) => s.doe({ t: "k", k: k.map((i) => i % n) });
  const rand = (i: number) => {
    const d = "#12282d", l: string[] = [];
    if (i % n && vakken[i] !== vakken[i - 1]) l.push(`inset 2px 0 ${d}`);
    if (i % n < n - 1 && vakken[i] !== vakken[i + 1]) l.push(`inset -2px 0 ${d}`);
    if (i >= n && vakken[i] !== vakken[i - n]) l.push(`inset 0 2px ${d}`);
    if (i < n * n - n && vakken[i] !== vakken[i + n]) l.push(`inset 0 -2px ${d}`);
    return l.join(",") || undefined;
  };
  return (
    <>
      <Klein stijl={{ marginBottom: 10 }}>{ingeleverd ? "Elke rij, kolom en kleur heeft één kroon." : `${kronen.length} van ${n} kronen. Tik een keer voor een kruisje, twee keer voor een kroon.`}</Klein>
      <div className="kroonbord" data-kroon style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }} onPointerDown={neer} onPointerMove={beweeg} onPointerUp={los} onPointerCancel={() => (sleep.current = null)}>
        {vakken.map((v, i) => (
          <button type="button" key={i} disabled={ingeleverd} style={{ background: TINT[v], boxShadow: rand(i) }} aria-label={`rij ${Math.floor(i / n) + 1}, kolom ${(i % n) + 1}, kleur ${v + 1}${toon[i] === 2 ? ", kroon" : toon[i] ? ", kruisje" : ""}`} onClick={(e) => e.detail === 0 && !hints.includes(i) && zet(wissel(bord, i), bord)}>
            {toon[i] === 2 ? <span className={ingeleverd ? "" : "plof"}><Kroon kleur={fout.has(i) ? "#c4231b" : hints.includes(i) && !ingeleverd ? "#5b4a00" : undefined} /></span> : toon[i] ? <em>×</em> : !ingeleverd && dicht.has(i) ? <em className="licht">×</em> : null}
          </button>
        ))}
      </div>
      {!ingeleverd && <div className="rij midden" style={{ marginTop: 14 }}>
        <IcoonKnop n="ongedaan" naam="Ongedaan maken" aan={terug.length > 0} op={() => { zetBord(terug[terug.length - 1]); zetTerug(terug.slice(0, -1)); }} />
        <IcoonKnop n="kruis" naam="Bord leegmaken" aan={bord.some((x) => x)} op={() => zet(Array(n * n).fill(0), bord)} />
        <Knop vol={false} icoon="idee" op={hint}>Hint (kost 12 punten)</Knop>
      </div>}
      {fout.size > 0 && !ingeleverd && <Klein stijl={{ marginTop: 10, color: "var(--scrabble)" }}>Rode kronen zitten elkaar in de weg.</Klein>}
      {ingeleverd && <div style={{ height: 6, background: spelKleur("kroontjes"), borderRadius: 6, marginTop: 14 }} />}
    </>
  );
}
