"use client";
import { useEffect, useState } from "react";
import { duur, Thuis, useStaat } from "./staat";
import { Beker } from "./beker";
import { GeenStand, KamerKeuze } from "./kamers";
import { DoosTegel, Gezicht, Icoon, Kaart, Klein, Kop, Schuif } from "./ui";

type Medailles = { jaar: number; kamer: number; rang: { id: number; goud: number; zilver: number; brons: number }[] };
type Plek = { id: number; punten: number; reeks?: number; keer: number; gewonnen?: number; gelijk?: number; verloren?: number };
type Klassement = { spel: string; kamer: number; naam: string; soort: "dag" | "samen"; vanaf: number; rang: Plek[] };
export { duur };

const Tabs = ({ l, nu, op }: { l: string[][]; nu: string; op: (id: string) => void }) => <div className="keuze" role="tablist">{l.map(([id, n]) => <button type="button" key={id} role="tab" aria-selected={id === nu} onClick={() => op(id)}>{n}</button>)}</div>;
const half = (n: number) => String(n).replace(".5", "½");

export function StandScherm({ t }: { t: Thuis }) {
  const st = useStaat();
  const alle = [...t.dagspellen, ...t.duels];
  const [spel, zetSpel] = useState(alle[0].id);
  const [periode, zetPeriode] = useState("week");
  const [m, zetM] = useState<Medailles | null>(null);
  const [k, zetK] = useState<Klassement | null>(null);
  const kamer = st.kamer(t), kid = kamer?.gestart ? kamer.id : null;
  useEffect(() => { if (kid) st.doe(async () => zetM(await st.haal<Medailles>(`medailles?kamer=${kid}`))); }, [st, t, kid]);
  useEffect(() => {
    let weg = false;
    if (kid) st.doe(async () => { const n = await st.haal<Klassement>(`klassement?spel=${spel}&periode=${periode}&kamer=${kid}`); if (!weg) zetK(n); });
    return () => void (weg = true);
  }, [spel, periode, st, t, kid]);
  const kop = (
    <div className="rij midden"><div style={{ flex: 1 }}><Kop maat={30}>Stand</Kop>{kamer && t.kamers.length < 2 && <Klein>{kamer.naam}</Klein>}</div>
      {kamer && <button type="button" className="pil" onClick={() => st.naar({ s: "kamer", id: kamer.id })}>Kamer</button>}
      {kid && <button type="button" className="pil" style={{ marginLeft: 6 }} onClick={() => st.naar({ s: "kast", id: t.ik.id, kamer: kid })}>Prijzenkast</button>}</div>
  );
  if (!kid) return <Schuif>{kop}<KamerKeuze t={t} /><GeenStand t={t} k={kamer} /></Schuif>;
  return (
    <Schuif>
      {kop}
      <KamerKeuze t={t} />
      {m && m.kamer === kid && <>
        <Kop maat={20} stijl={{ margin: "16px 0 8px" }}>Bekers {m.jaar}</Kop>
        {!m.rang.length ? <Klein>Nog geen bekers.</Klein> : <Kaart stijl={{ padding: "6px 14px" }}>{m.rang.map((r, i) => (
          <button type="button" key={r.id} className="rij midden regel medaille" onClick={() => st.naar({ s: "kast", id: r.id, kamer: kid })}>
            <b style={{ width: 16 }}>{i + 1}</b><Gezicht lid={st.lid(r.id)} maat={30} /><b style={{ flex: 1, textAlign: "left" }}>{st.lid(r.id).naam}</b>
            {(["goud", "zilver", "brons"] as const).map((x) => <span key={x} className="tal" aria-label={`${r[x]} ${x}`}><Beker metaal={x} maat={20} />{r[x]}</span>)}
          </button>
        ))}</Kaart>}
      </>}
      <Kop maat={20} stijl={{ margin: "22px 0 8px" }}>Per spel</Kop>
      <div className="spelkeuze" role="tablist" aria-label="Spel">{alle.map((x) => <button type="button" key={x.id} role="tab" aria-selected={x.id === spel} onClick={() => zetSpel(x.id)}><DoosTegel id={x.id} maat={46} /><span>{x.naam}</span></button>)}</div>
      <Tabs l={[["week", "Week"], ["maand", "Maand"], ["jaar", "Jaar"]]} nu={periode} op={zetPeriode} />
      {k && k.spel === spel && k.kamer === kid && <>
        <Klein stijl={{ marginBottom: 8 }}>{k.naam}</Klein>
        {!k.rang.length && <Klein>Nog niet gespeeld.</Klein>}
        <div className="lijst">{k.rang.map((r, i) => {
          const telt = r.keer >= k.vanaf;
          return (
            <Kaart key={r.id} stijl={{ padding: 12 }}>
              <span className="rij midden" style={{ gap: 12, opacity: telt ? 1 : 0.6 }}>
                <span className="kop" style={{ fontSize: 20, width: 16, color: "var(--zacht)" }}>{telt ? k.rang.findIndex((x) => x.punten === r.punten && (x.reeks ?? 0) === (r.reeks ?? 0)) + 1 : "-"}</span>
                <Gezicht lid={st.lid(r.id)} maat={34} />
                <span style={{ flex: 1, minWidth: 0 }}><b>{st.lid(r.id).naam}</b>
                  <Klein>{k.soort === "dag" ? <>{r.keer}×{r.reeks ? <> · <Icoon n="vlam" maat={13} kleur="var(--top5)" /> {r.reeks}</> : null}</> : `${r.gewonnen} gewonnen${r.gelijk ? `, ${r.gelijk} gelijk` : ""}, ${r.verloren} verloren`}</Klein>
                </span>
                <span className="kop" style={{ fontSize: 21 }}>{half(r.punten)}</span>
              </span>
            </Kaart>
          );
        })}</div>
      </>}
    </Schuif>
  );
}
