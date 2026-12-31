"use client";
// Een proefje van Woordje op de startpagina, zonder inloggen. Vaste oefenwoorden die niet in de app voorkomen.
import { useEffect, useRef, useState } from "react";
import { beoordeel, type Kleur } from "@/lib/spellen/woordle-regels";

const OEFEN = ["fiets", "tafel", "molen", "kaars", "vogel", "haven", "toren", "boter", "paard", "zomer"];
const BESTE: Kleur[] = ["goed", "plek", "fout"];
const beter = (a: Kleur | undefined, b: Kleur) => (a && BESTE.indexOf(a) < BESTE.indexOf(b) ? a : b);

let woorden: Set<string> | null = null;
const laad = () => fetch("/woorden5.txt").then((r) => r.text()).then((t) => void (woorden = new Set(t.split("\n")))).catch(() => {});

export function ProefWoordje() {
  const [nr, zetNr] = useState(0);
  const [gokken, zetGokken] = useState<string[]>([]);
  const [invoer, zetInvoer] = useState("");
  const [melding, zetMelding] = useState("");
  const antwoord = OEFEN[nr % OEFEN.length];
  const af = gokken.includes(antwoord) || gokken.length >= 6;
  useEffect(() => { laad(); zetNr(Math.floor(Math.random() * OEFEN.length)); }, []);
  const zeg = (t: string) => { zetMelding(t); setTimeout(() => zetMelding(""), 1800); };
  const toets = (c: string) => {
    if (af) return;
    if (c === "<") return zetInvoer((x) => x.slice(0, -1));
    if (c !== ">") return zetInvoer((x) => (x.length < 5 ? x + c : x));
    if (invoer.length < 5) return zeg("Een woord heeft vijf letters");
    if (woorden && !woorden.has(invoer) && invoer !== antwoord) return zeg(`${invoer.toUpperCase()} staat niet in de woordenlijst`);
    zetGokken((g) => [...g, invoer]);
    zetInvoer("");
  };
  const nu = useRef(toets);
  nu.current = toets;
  const vak = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !vak.current) return;
      const r = vak.current.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight) return; // alleen als het spel in beeld is
      const c = e.key === "Enter" ? ">" : e.key === "Backspace" ? "<" : /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : null;
      if (c) { e.preventDefault(); nu.current(c); }
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, []);
  const bekend: Record<string, Kleur> = {};
  gokken.forEach((g) => beoordeel(g, antwoord).forEach((k, i) => (bekend[g[i]] = beter(bekend[g[i]], k))));
  const opnieuw = () => { zetNr(nr + 1); zetGokken([]); zetInvoer(""); };
  return (
    <div className="proef" ref={vak}>
      <div className="proefraster" aria-label="Woordje, raad het woord van vijf letters in zes beurten">
        {Array.from({ length: 6 }, (_, r) => {
          const gok = gokken[r];
          const kl = gok && beoordeel(gok, antwoord);
          return Array.from({ length: 5 }, (_, c) => {
            const l = gok?.[c] ?? (r === gokken.length ? invoer[c] : undefined);
            return <div key={`${r}${c}${gok ? "k" : ""}`} className={`pvak ${l ? "vol" : ""} ${kl ? `${kl[c]} om` : ""}`} style={{ animationDelay: `${c * 150}ms` }} aria-label={l ? `${l}${kl ? `, ${{ goed: "goed", plek: "andere plek", fout: "fout" }[kl[c]]}` : ""}` : "leeg"}>{l}</div>;
          });
        })}
      </div>
      <p className="proefmelding" aria-live="polite">{melding || (af ? (gokken.includes(antwoord) ? `Goed! In ${gokken.length} ${gokken.length === 1 ? "beurt" : "beurten"}.` : `Het woord was ${antwoord.toUpperCase()}.`) : " ")}</p>
      {af ? (
        <div className="proefaf">
          <button type="button" className="knop licht" onClick={opnieuw}>Nog een oefenwoord</button>
          <p className="zacht">In de app krijgt iedereen in je kamer elke dag hetzelfde woord, en zie je wie het snelst was.</p>
        </div>
      ) : (
        <div className="ptoetsen">{["qwertyuiop", "asdfghjkl", "<zxcvbnm>"].map((rij) => <div key={rij}>{[...rij].map((c) => (
          <button type="button" key={c} className={`${bekend[c] ?? ""} ${"<>".includes(c) ? "breed" : ""}`} aria-label={c === ">" ? "Raad" : c === "<" ? "Wis letter" : undefined} onClick={(e) => { e.currentTarget.blur(); toets(c); }}>{c === ">" ? "Raad" : c === "<" ? "⌫" : c}</button>
        ))}</div>)}</div>
      )}
    </div>
  );
}
