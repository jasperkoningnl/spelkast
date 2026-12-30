"use client";
// Zoek de verschillen en Wanneer was dit?, met beelden uit het Rijksmuseum.
import { PointerEvent as Wijs, useState } from "react";
import { HINTS, LEVENS, loop, type VerschilPuzzel, type VerschilZet } from "@/lib/spellen/verschillen";
import { jaarPunten, TOT, VANAF, type JaarPuzzel } from "@/lib/spellen/jaartal";
import type { Spel } from "./dag";
import { Klein, Knop, Kop, Pil, spelKleur } from "./ui";

const bijschrift = (titel: string, maker: string, jaar: string | number, bron = "Rijksmuseum") => `${titel}${maker ? `, ${maker}` : ""}${jaar ? `, ${jaar}` : ""}. ${bron}, vrij te gebruiken.`;

// ---------- Zoek de verschillen

export function Verschillen(s: Spel) {
  const p: VerschilPuzzel = s.puzzel;
  const zetten: VerschilZet[] = s.zetten;
  const { gevonden, hints, mis } = loop(p, zetten);
  const [flits, zetFlits] = useState<{ x: number; y: number; k: number } | null>(null);
  const af = s.klaar || gevonden.size === p.plekken.length || mis >= LEVENS;
  const tik = (g: Wijs<HTMLDivElement>) => {
    if (af) return;
    const r = g.currentTarget.getBoundingClientRect(), x = (g.clientX - r.left) / r.width, y = (g.clientY - r.top) / r.height;
    const z = { t: "tik" as const, x: Math.round(x * 1e4) / 1e4, y: Math.round(y * 1e4) / 1e4 };
    const na = loop(p, [...zetten, z]);
    if (na.mis > mis) zetFlits({ x, y, k: Date.now() });
    s.doe(z);
  };
  const beeld = (i: 0 | 1) => (
    <div key={i} className="verschilbeeld" style={{ aspectRatio: String(p.verhouding), ["--a" as string]: p.verhouding }} onPointerDown={tik} data-beeld={i} role="img" aria-label={i ? "Bewerkte versie, tik op een verschil" : "Origineel, tik op een verschil"}>
      <img src={p.beelden[i]} alt="" draggable={false} />
      {p.plekken.map((b, k) => (gevonden.has(k) || (af && !gevonden.has(k)) || hints.includes(k)) && (
        <span key={k} className={`verschilring ${gevonden.has(k) ? "goed" : af ? "gemist" : "hint"}`} style={{ left: `${(b.x + b.w / 2) * 100}%`, top: `${(b.y + b.h / 2) * 100}%`, width: `${Math.max(b.w, b.h * 0.8) * 120}%` }} />
      ))}
      {flits && <span key={flits.k} className="verschilmis" style={{ left: `${flits.x * 100}%`, top: `${flits.y * 100}%` }}>✕</span>}
    </div>
  );
  return (
    <>
      <div className="rij midden" style={{ marginBottom: 8 }}>
        <Pil achter={spelKleur("verschillen")} voor="#fff">{gevonden.size} van {p.plekken.length}</Pil>
        <span className="levens" aria-label={`${LEVENS - mis} van ${LEVENS} levens`} style={{ marginLeft: "auto" }}>{Array.from({ length: LEVENS }, (_, i) => <span key={i} className={i < LEVENS - mis ? "vol" : ""}>♥</span>)}</span>
      </div>
      {!af && <Klein stijl={{ marginBottom: 8 }}>Tik op een plek die anders is, in welk beeld je wilt. Drie keer mis en je ronde is voorbij.</Klein>}
      <div className="verschillen">{beeld(0)}{beeld(1)}</div>
      {!af && <Knop vol={false} aan={hints.length < HINTS && hints.length + gevonden.size < p.plekken.length} op={() => s.doe({ t: "hint" })} stijl={{ marginTop: 12 }}>Hint ({HINTS - hints.length} over, kost punten)</Knop>}
      {af && <Klein stijl={{ marginTop: 10 }}>{gevonden.size === p.plekken.length ? "Alles gevonden." : "De oranje rondjes had je nog niet gevonden."}</Klein>}
      <Klein stijl={{ marginTop: 12, fontSize: 12 }}>{bijschrift(p.titel, p.maker, p.jaar)}</Klein>
    </>
  );
}

// ---------- Wanneer was dit?

export function Jaartal(s: Spel) {
  const p: JaarPuzzel = s.puzzel;
  const zetten: number[] = s.zetten;
  const [toon, zetToon] = useState(false);
  const [gok, zetGok] = useState(1920);
  const af = s.klaar || zetten.length >= p.fotos.length;
  const nr = toon ? zetten.length - 1 : Math.min(zetten.length, p.fotos.length - 1);
  const f = p.fotos[nr];
  const zet = (n: number) => zetGok(Math.min(TOT, Math.max(VANAF, n)));
  if (af && !toon) return (
    <div className="lijst">{p.fotos.map((x, i) => (
      <div key={i} className="jaarregel"><img src={x.beeld} alt="" /><div><b>{x.jaar}</b><Klein>{x.titel}</Klein><Klein>Jij: {zetten[i]}, {Math.abs(zetten[i] - x.jaar)} jaar ernaast</Klein></div><b>{jaarPunten(zetten[i], x.jaar)}</b></div>
    ))}<Klein stijl={{ marginTop: 10, fontSize: 12 }}>Foto&apos;s: Rijksmuseum, vrij te gebruiken.</Klein></div>
  );
  return (
    <>
      <div className="rij midden" style={{ marginBottom: 8 }}><Pil achter={spelKleur("jaartal")} voor="#fff">Foto {nr + 1} van {p.fotos.length}</Pil></div>
      <div className="jaarfoto"><img src={f.beeld} alt="Oude foto" draggable={false} /></div>
      {toon ? (
        <div style={{ marginTop: 12 }} aria-live="polite">
          <Kop maat={34}>{f.jaar}</Kop>
          <div><b>{Math.abs(zetten[nr] - f.jaar) === 0 ? "Precies goed" : `${Math.abs(zetten[nr] - f.jaar)} jaar ernaast`}, {jaarPunten(zetten[nr], f.jaar)} van 100.</b> Jij zei {zetten[nr]}.</div>
          <Klein stijl={{ marginTop: 6 }}>{bijschrift(f.titel, f.maker, "", f.bron)}</Klein>
          <Knop kleur={spelKleur("jaartal")} stijl={{ marginTop: 12 }} op={() => { zetToon(false); s.wacht(false); }}>{zetten.length >= p.fotos.length ? "Bekijk je resultaat" : "Volgende foto"}</Knop>
        </div>
      ) : (
        <div style={{ marginTop: 12 }}>
          <div className="jaargok" aria-live="polite">{gok}</div>
          <input type="range" className="jaarschuif" min={VANAF} max={TOT} value={gok} aria-label="Jaartal" onChange={(e) => zetGok(Number(e.target.value))} style={{ ["--kleur" as string]: spelKleur("jaartal") }} />
          <div className="rij" style={{ justifyContent: "space-between" }}>{[VANAF, 1900, 1950, TOT].map((j) => <Klein key={j}>{j}</Klein>)}</div>
          <div className="rij" style={{ gap: 8, marginTop: 10 }}>{[-10, -1, 1, 10].map((d) => <Knop key={d} vol={false} op={() => zet(gok + d)}>{d > 0 ? `+${d}` : `−${-d}`}</Knop>)}</div>
          <Knop kleur={spelKleur("jaartal")} stijl={{ marginTop: 12 }} op={() => { zetToon(true); s.wacht(true); s.doe(gok); }}>Raad {gok}</Knop>
        </div>
      )}
    </>
  );
}
