"use client";
import { useEffect, useState } from "react";
import { deel, duur, mv, Thuis, useStaat } from "./staat";
import { DoosTegel, Gezicht, Icoon, Kaart, Klein, Knop, Kop, Schuif, spelKleur } from "./ui";

type Rang = { id: number; naam: string; punten: number; dagpunten: number; puzzels: number; dagen: number; gewonnen: number; partijen: number; reeks: number; besteReeks: number; reekspunten: number; perSpel: Record<string, number> };
type StandBeeld = { periode: string; rang: Rang[]; snelste: { spel: string; naam: string; speler: number; ms: number }[]; tekst: string };
type Lijst = { spel: string; soort: "rating" | "puzzel"; vanaf: number; rang: { id: number; rating: number; partijen: number; gewonnen: number; gelijk: number; verloren: number; laatste: number; gemiddeld: number; keer: number; reeks: number; besteReeks: number; snelste: number | null }[] };

const Tabs = ({ l, nu, op }: { l: string[][]; nu: string; op: (id: string) => void }) => <div className="keuze" role="tablist">{l.map(([id, n]) => <button type="button" key={id} role="tab" aria-selected={id === nu} onClick={() => op(id)}>{n}</button>)}</div>;

export function StandScherm({ t }: { t: Thuis }) {
  const st = useStaat();
  const [deelvan, zetDeel] = useState("puzzels");
  return (
    <Schuif>
      <div className="rij midden"><div style={{ flex: 1 }}><Kop maat={30}>Stand</Kop></div><button type="button" className="pil" onClick={() => st.naar({ s: "kast", id: t.ik.id })}>Mijn prijzenkast</button></div>
      <Tabs l={[["puzzels", "Puzzels"], ["partijen", "Partijen"], ["spel", "Per spel"]]} nu={deelvan} op={zetDeel} />
      {deelvan === "puzzels" ? <Puzzels t={t} /> : deelvan === "partijen" ? <Ranglijst t={t} spel="partijen" /> : <PerSpel t={t} />}
    </Schuif>
  );
}

function Puzzels({ t }: { t: Thuis }) {
  const st = useStaat();
  const [periode, zetPeriode] = useState("dag");
  const [s, zet] = useState<StandBeeld | null>(null);
  const [open, zetOpen] = useState<number | null>(null);
  useEffect(() => {
    let weg = false;
    st.doe(async () => { const n = await st.haal<StandBeeld>(`stand?periode=${periode}`); if (!weg) zet(n); });
    return () => void (weg = true);
  }, [periode, st, t]);
  const top = Math.max(1, ...(s?.rang.map((r) => r.punten) ?? []));
  return (
    <>
      <div className="kleinkeuze"><Tabs l={[["dag", "Vandaag"], ["week", "Week"], ["maand", "Maand"], ["alles", "Altijd"]]} nu={periode} op={zetPeriode} /></div>
      {s && <>
        <div className="lijst">
          {s.rang.map((r) => {
            const plek = s.rang.findIndex((x) => x.punten === r.punten) + 1;
            return (
              <Kaart key={r.id} stijl={{ padding: 13 }}>
                <button type="button" className="rij midden" style={{ gap: 12, width: "100%" }} aria-expanded={open === r.id} onClick={() => zetOpen(open === r.id ? null : r.id)}>
                  <span className="kop" style={{ fontSize: 20, width: 16, color: plek === 1 && r.punten ? "var(--top5)" : "var(--zacht)" }}>{r.punten ? plek : "-"}</span>
                  <Gezicht lid={st.lid(r.id)} maat={36} />
                  <span style={{ flex: 1, minWidth: 0 }}>
                    <span className="rij midden" style={{ gap: 5 }}><b>{r.naam}</b>{r.reeks > 0 && <span className="klein rij midden" style={{ gap: 2, marginLeft: 4 }}><Icoon n="vlam" maat={15} kleur="var(--top5)" titel="dagen op rij" />{r.reeks}</span>}</span>
                    <span className="meter"><span style={{ width: `${(100 * r.punten) / top}%` }}>{t.dagspellen.map((x) => r.perSpel[x.id] > 0 && <i key={x.id} style={{ flex: r.perSpel[x.id], background: spelKleur(x.id) }} />)}</span></span>
                    <Klein stijl={{ display: "block", marginTop: 5 }}>{!r.puzzels ? "Nog niet gespeeld" : s.periode === "dag" ? `${r.puzzels} van ${t.dagspellen.length} puzzels` : `${mv(r.puzzels, "puzzel", "puzzels")} op ${mv(r.dagen, "dag", "dagen")}`}</Klein>
                  </span>
                  <span className="kop" style={{ fontSize: 21 }}>{r.punten}</span>
                </button>
                {open === r.id && <div style={{ marginTop: 12 }}>
                  {t.dagspellen.map((x) => r.perSpel[x.id] > 0 && <div key={x.id} className="rij midden regel"><span className="stip" style={{ background: spelKleur(x.id) }} /><span style={{ flex: 1 }}>{x.naam}</span><b>{r.perSpel[x.id]}</b></div>)}
                  {r.reekspunten > 0 && <div className="rij midden regel"><Icoon n="vlam" maat={15} kleur="var(--top5)" /><span style={{ flex: 1 }}>Reeks</span><b>{r.reekspunten}</b></div>}
                  <Klein stijl={{ marginTop: 6 }}>{r.puzzels > 0 && `Gemiddeld ${Math.round(r.dagpunten / r.puzzels)} punten per puzzel. `}Langste reeks ooit: {mv(r.besteReeks, "dag", "dagen")}.</Klein>
                  <Knop vol={false} stijl={{ marginTop: 10 }} op={() => st.naar({ s: "kast", id: r.id })}>Bekijk de prijzenkast</Knop>
                </div>}
              </Kaart>
            );
          })}
        </div>
        {s.snelste.length > 0 && <><Kop maat={20} stijl={{ margin: "22px 0 8px" }}>Snelste oplossers</Kop><Kaart stijl={{ padding: 14 }}>{s.snelste.map((x) => <div key={x.spel} className="rij regel"><span style={{ flex: 1 }}>{x.naam}</span><b>{st.lid(x.speler).naam}&ensp;{duur(x.ms)}</b></div>)}</Kaart></>}
        <Knop icoon="deel" op={() => deel(st, s.tekst)} stijl={{ marginTop: 18 }}>Deel deze stand in WhatsApp</Knop>
        <Klein stijl={{ marginTop: 14 }}>Een opgeloste puzzel geeft 50 punten en tot 50 extra voor je plek van die dag, bij gelijke score telt de tijd. Zo is elk spel evenveel waard. Je beste vijf puzzels tellen, elke puzzel meer geeft 5 punten en je reeks 2 per dag, tot 20. In de week tellen je beste vijf dagen, in de maand je beste twintig, en elke dag meer geeft 25 punten. Zolang anderen nog spelen, kan je score verschuiven.</Klein>
      </>}
    </>
  );
}

function PerSpel({ t }: { t: Thuis }) {
  const alle = [...t.dagspellen, ...t.duels];
  const [spel, zet] = useState(alle[0].id);
  return <>
    <div className="spelkeuze" role="tablist" aria-label="Spel">{alle.map((x) => <button type="button" key={x.id} role="tab" aria-selected={x.id === spel} onClick={() => zet(x.id)}><DoosTegel id={x.id} maat={46} /><span>{x.naam}</span></button>)}</div>
    <Ranglijst key={spel} t={t} spel={spel} />
  </>;
}

function Ranglijst({ t, spel }: { t: Thuis; spel: string }) {
  const st = useStaat();
  const [l, zet] = useState<Lijst | null>(null);
  useEffect(() => {
    let weg = false;
    st.doe(async () => { const n = await st.haal<Lijst>(`ranglijst?spel=${spel}`); if (!weg) zet(n); });
    return () => void (weg = true);
  }, [spel, st, t]);
  if (!l) return null;
  const rating = l.soort === "rating";
  return (
    <>
      {!l.rang.length && <Klein stijl={{ marginTop: 14 }}>{rating ? "Nog geen partij afgelopen." : "Dit spel is de laatste dertig dagen niet gespeeld."}</Klein>}
      <div className="lijst">{l.rang.map((r, i) => {
        const telt = (rating ? r.partijen : r.keer) >= l.vanaf;
        return (
          <Kaart key={r.id} op={() => st.naar({ s: "kast", id: r.id })} stijl={{ padding: 13 }}>
            <span className="rij midden" style={{ gap: 12, opacity: telt ? 1 : 0.62 }}>
              <span className="kop" style={{ fontSize: 20, width: 16, color: i === 0 && telt ? "var(--top5)" : "var(--zacht)" }}>{telt ? i + 1 : "-"}</span>
              <Gezicht lid={st.lid(r.id)} maat={36} />
              <span style={{ flex: 1, minWidth: 0 }}><b>{st.lid(r.id).naam}</b>
                <Klein>{rating ? `${r.gewonnen} gewonnen${r.gelijk ? `, ${r.gelijk} gelijk` : ""}, ${r.verloren} verloren` : `${r.keer} keer${r.reeks ? `, ${mv(r.reeks, "dag", "dagen")} op rij` : ""}${r.snelste !== null ? `, snelste ${duur(r.snelste)}` : ""}`}</Klein>
              </span>
              <span style={{ textAlign: "right" }}><span className="kop" style={{ fontSize: 21 }}>{rating ? r.rating : r.gemiddeld}</span>{rating && <Klein>{r.laatste > 0 ? "+" : ""}{r.laatste}</Klein>}</span>
            </span>
          </Kaart>
        );
      })}</div>
      <Klein stijl={{ marginTop: 14 }}>{rating ? `Iedereen begint op 1000. Winnen van iemand met een hogere rating levert meer op, verliezen kost dan minder. Vanaf ${l.vanaf} partijen krijg je een plek op de lijst.` : `Je gemiddelde aantal punten over de laatste dertig dagen. Vanaf ${l.vanaf} keer spelen krijg je een plek op de lijst.`}</Klein>
    </>
  );
}
