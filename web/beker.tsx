"use client";
import { useState } from "react";
import TEKENING from "@/data/tekeningen.json";
import { Beker as BekerInfo, Thuis, useStaat } from "./staat";
import { Klein, Knop, Kop, spelKleur } from "./ui";

export const METAAL = { brons: "#c98148", zilver: "#aebbc1", goud: "#efb229" };
const PERIODE = { week: "de week", maand: "de maand", jaar: "het jaar" };
const NAAM = { brons: "Bronzen beker", zilver: "Zilveren beker", goud: "Gouden beker" };

/** Een beker in zijn metaal, met de kleur van het spel als stip. */
export function Beker({ metaal, spel, maat = 62 }: { metaal: keyof typeof METAAL; spel?: string; maat?: number }) {
  const m = METAAL[metaal];
  return (
    <svg viewBox="0 0 24 24" width={maat} height={maat} aria-hidden strokeLinejoin="round" strokeLinecap="round">
      <path d={TEKENING.beker.lijn} fill="none" stroke={m} strokeWidth={1.8} />
      {TEKENING.beker.vlak.map((d, i) => <path key={i} d={d} fill={m} />)}
      <path d="M8 4.6V8.6C8 10.6 8.7 12 9.8 13" fill="none" stroke="#fff" strokeWidth="1.3" opacity=".6" />
      {spel && <circle cx="12.6" cy="8.2" r="3" fill={spelKleur(spel)} stroke="#fff" strokeWidth=".8" />}
    </svg>
  );
}

export const bekerRegel = (b: BekerInfo, spelNaam: string) => `${b.naam} · ${b.waarde} ${b.eenheid === "punten" ? "punten" : b.waarde === 1 ? "overwinning" : "overwinningen"}`.replace(/\.5 /, "½ ");

/** Laat nieuwe bekers een voor een zien. Na de tik zakt de beker op de plank in dezelfde kaart. */
export function BekerMelding({ t }: { t: Thuis }) {
  const st = useStaat();
  const [weg, zetWeg] = useState(false);
  const b = t.nieuweBekers[0];
  if (!b) return null;
  const spel = [...t.dagspellen, ...t.duels].find((s) => s.id === b.spel)?.naam ?? b.spel;
  const plaats = () => {
    zetWeg(true);
    const klaar = () => { if (st.thuis) st.thuis = { ...st.thuis, nieuweBekers: st.thuis.nieuweBekers.filter((x) => x.id !== b.id) }; zetWeg(false); st.meld(); };
    st.stuur("bekers/gezien", { ids: [b.id] }).catch(() => {});
    setTimeout(klaar, matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 1100);
  };
  return (
    <div className="bekermelding" role="dialog" aria-modal="true" aria-label={`${NAAM[b.metaal]} voor ${spel}`}>
      <div key={b.id}>
        <div className={`bekerplek ${weg ? "weg" : ""}`}><div><Beker metaal={b.metaal} maat={104} /></div><i /></div>
        <Kop maat={24}>{NAAM[b.metaal]}</Kop>
        <p>Je won {PERIODE[b.periode]} bij {spel}</p>
        <Klein>{bekerRegel(b, spel)}{b.met.length > 0 && `, samen met ${b.met.map((x) => st.lid(x).naam).join(" en ")}`}</Klein>
        <Knop aan={!weg} op={plaats}>Zet in de kast</Knop>
      </div>
    </div>
  );
}
