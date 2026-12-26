"use client";
import { useEffect, useState } from "react";
import type { Spel } from "./dag";
import { opslag } from "./staat";
import { IcoonKnop, Klein, Knop } from "./ui";

type Stand = { v: number[]; n: number[] }; // cijfers, en per vak de notities als bits
const raakt = (a: number, b: number) => a !== b && (Math.floor(a / 9) === Math.floor(b / 9) || a % 9 === b % 9 || (Math.floor(a / 27) === Math.floor(b / 27) && Math.floor((a % 9) / 3) === Math.floor((b % 9) / 3)));

export function Sudoku(s: Spel) {
  const p: { gegeven: number[]; oplossing: number[] } = s.puzzel;
  const sleutel = p.gegeven.join("");
  const hints: number[] = s.zetten.filter((z) => z.t === "h").map((z) => z.i);
  const af = s.klaar || s.zetten.some((z) => z.t === "k");
  const [stand, zetStand] = useState<Stand>(() => {
    try { const o = JSON.parse(opslag.lees("sudoku") ?? "null"); if (o?.sleutel === sleutel) return o; } catch {}
    return { v: Array(81).fill(0), n: Array(81).fill(0) };
  });
  const [terug, zetTerug] = useState<Stand[]>([]);
  const [hier, zetHier] = useState<number | null>(null);
  const [notitie, zetNotitie] = useState(false);
  useEffect(() => opslag.bewaar("sudoku", JSON.stringify({ sleutel, ...stand })), [stand, sleutel]);
  const vast = (i: number) => p.gegeven[i] > 0 || hints.includes(i);
  const waarde = (v: number[], i: number) => (af || hints.includes(i) ? p.oplossing[i] : p.gegeven[i] || v[i]);
  const bord = stand.v.map((_, i) => waarde(stand.v, i));
  const fout = new Set(bord.flatMap((c, i) => (c && bord.some((d, j) => d === c && raakt(i, j)) ? [i] : [])));
  const gekozen = hier === null ? 0 : bord[hier];

  const naar = (n: Stand) => { zetTerug([...terug.slice(-80), stand]); zetStand(n); };
  const klaarMet = (v: number[]) => { if (v.every((_, i) => waarde(v, i) === p.oplossing[i])) s.doe({ t: "k", v: p.oplossing }); };
  const typ = (c: number) => {
    if (af || hier === null || vast(hier)) return;
    if (notitie && c) { if (!stand.v[hier]) naar({ ...stand, n: stand.n.map((x, i) => (i === hier ? x ^ (1 << c) : x)) }); return; }
    const w = stand.v[hier] === c ? 0 : c;
    const v = stand.v.map((x, i) => (i === hier ? w : x));
    // Een ingevuld cijfer streept de notities in dezelfde rij, kolom en hetzelfde blok weg.
    naar({ v, n: stand.n.map((x, i) => (i === hier ? 0 : w && raakt(i, hier) ? x & ~(1 << w) : x)) });
    klaarMet(v);
  };
  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      if (/^[1-9]$/.test(e.key)) typ(Number(e.key));
      else if (e.key === "Backspace" || e.key === "0") typ(0);
      else if (e.key.startsWith("Arrow") && hier !== null) { const d = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 }[e.key]!; if (hier + d >= 0 && hier + d < 81) zetHier(hier + d); e.preventDefault(); }
    };
    window.addEventListener("keydown", toets);
    return () => window.removeEventListener("keydown", toets);
  });
  const hint = () => {
    const open = bord.flatMap((c, i) => (c !== p.oplossing[i] ? [i] : []));
    const i = hier !== null && open.includes(hier) ? hier : open[0];
    if (i === undefined) return;
    zetHier(i);
    const c = p.oplossing[i], v = stand.v.map((x, j) => (j === i ? c : x === c && raakt(i, j) ? 0 : x));
    zetTerug([]);
    zetStand({ v, n: stand.n.map((x, j) => (j === i ? 0 : raakt(i, j) ? x & ~(1 << c) : x)) });
    s.doe({ t: "h", i });
    if (v.every((_, j) => (j === i ? c : waarde(v, j)) === p.oplossing[j])) setTimeout(() => nu(), 300);
  };
  const schoon = () => {
    const mis = stand.v.filter((c, i) => c && !vast(i) && c !== p.oplossing[i]).length;
    zetTerug([]);
    zetStand({ v: stand.v.map((c, i) => (c === p.oplossing[i] ? c : 0)), n: stand.n });
    s.doe({ t: "c" });
    s.zeg(mis ? `${mis} ${mis === 1 ? "fout" : "fouten"} weggehaald.` : "Er staan geen fouten in.");
  };
  const nu = () => s.doe({ t: "k", v: p.oplossing });
  return (
    <>
      <div className="sudoku" data-sudoku>
        {bord.map((c, i) => (
          <button type="button" key={i} disabled={af} aria-label={`rij ${Math.floor(i / 9) + 1}, kolom ${(i % 9) + 1}, ${c || "leeg"}`} aria-pressed={i === hier}
            className={`${vast(i) ? "vast" : ""} ${i === hier ? "hier" : gekozen && c === gekozen ? "zelfde" : hier !== null && raakt(i, hier) ? "lijn" : ""} ${fout.has(i) && !af ? "fout" : ""} ${i % 9 === 2 || i % 9 === 5 ? "r" : ""} ${Math.floor(i / 9) === 2 || Math.floor(i / 9) === 5 ? "o" : ""}`} onClick={() => zetHier(i)}>
            {c || (stand.n[i] ? <span className="notities">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((k) => <i key={k}>{stand.n[i] & (1 << k) ? k : ""}</i>)}</span> : "")}
          </button>
        ))}
      </div>
      {!af && <>
        <div className="cijfers">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((c) => { const over = 9 - bord.filter((x) => x === c).length; return <button type="button" key={c} aria-label={`${c}, nog ${Math.max(0, over)}`} disabled={over <= 0 && !notitie && gekozen !== c} className={notitie ? "licht" : ""} onClick={() => typ(c)}>{c}<small>{over > 0 ? over : ""}</small></button>; })}</div>
        <div className="rij midden" style={{ marginTop: 12 }}>
          <IcoonKnop n="ongedaan" naam="Ongedaan maken" aan={terug.length > 0} op={() => { zetStand(terug[terug.length - 1]); zetTerug(terug.slice(0, -1)); }} />
          <IcoonKnop n="wis" naam="Vak wissen" aan={hier !== null && !vast(hier) && (stand.v[hier] > 0 || stand.n[hier] > 0)} op={() => hier !== null && naar({ v: stand.v.map((x, i) => (i === hier ? 0 : x)), n: stand.n.map((x, i) => (i === hier ? 0 : x)) })} />
          <button type="button" className={`pil ${notitie ? "aan" : ""}`} aria-pressed={notitie} onClick={() => zetNotitie(!notitie)}>Notities</button>
          <Knop vol={false} icoon="idee" op={hint}>Hint</Knop>
        </div>
        <div className="rij midden" style={{ marginTop: 10 }}>
          <Knop vol={false} aan={stand.v.some(Boolean)} op={schoon}>Haal fouten weg</Knop>
          <Knop vol={false} aan={stand.v.some(Boolean) || stand.n.some(Boolean)} op={() => { naar({ v: Array(81).fill(0), n: Array(81).fill(0) }); s.zeg("Leeg bord. Toch niet? Tik op ongedaan maken."); }}>Begin opnieuw</Knop>
        </div>
        <Klein stijl={{ marginTop: 10 }}>{fout.size ? "Rode cijfers staan dubbel in een rij, kolom of blok." : "Tik een vak aan en kies een cijfer. Een hint of fouten weghalen kost 8 punten, opnieuw beginnen is gratis."}</Klein>
      </>}
    </>
  );
}
