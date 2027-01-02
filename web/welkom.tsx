"use client";
import { useEffect, useRef, useState } from "react";
import { deel, KamerApp, Lid, mv, opslag, Thuis, useStaat } from "./staat";
import { uitnodigTekst, uitnodigLink } from "./kamers";
import { Gezicht, Icoon, Kaart, Klein, Knop, Kop, Schuif, Veld } from "./ui";

// De Spelkamer als middelpunt: de kennismaking voor nieuwe spelers, de kamer bovenaan elk scherm, en de vraag om mensen uit te nodigen.

/** De balk met de vier stappen van de kennismaking. */
export const Stappen = ({ nu }: { nu: number }) => (
  <div className="stappenbalk" role="img" aria-label={`Stap ${nu} van 4`}>{[1, 2, 3, 4].map((i) => <i key={i} className={i <= nu ? "aan" : ""} />)}</div>
);

/** Gezichten van wie er al is, en lege plekken tot het minimum. */
export function Plaatsen({ leden, min = 3 }: { leden: Lid[]; min?: number }) {
  const n = Math.max(min, Math.min(leden.length, 5));
  return (
    <span className="plaatsen" aria-hidden>{Array.from({ length: n }, (_, i) => leden[i]
      ? <Gezicht key={i} lid={leden[i]} maat={34} />
      : <span key={i} className="leeg"><Icoon n="plus" maat={16} /></span>)}</span>
  );
}

const nogNodig = (k: KamerApp) => Math.max(0, k.min - k.leden.length);
const ledenVan = (st: ReturnType<typeof useStaat>, k: KamerApp, ik: number) => [...k.leden].sort((a, b) => Number(b.id === ik) - Number(a.id === ik)).map((m) => st.lid(m.id));

/** De kamer bovenaan Vandaag, Samen en Stand. Tik om te wisselen. */
export function KamerKop({ t, titel, onder, rechts }: { t: Thuis; titel?: string; onder?: string; rechts?: React.ReactNode }) {
  const st = useStaat();
  const [open, zet] = useState(false);
  const k = st.kamer(t);
  if (!k) return (
    <div className="rij midden">
      <div style={{ flex: 1 }}>{onder && <Klein>{onder}</Klein>}<Kop maat={30}>{titel ?? `Hoi ${t.ik.naam}`}</Kop></div>
      {rechts}
    </div>
  );
  const leden = ledenVan(st, k, t.ik.id);
  return (
    <>
      <div className="rij midden" style={{ alignItems: "flex-start" }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          {onder && <Klein>{onder}</Klein>}
          <button type="button" className="kamerkop" aria-label={`${k.naam}, kies een andere kamer`} onClick={() => zet(true)}>
            <span className="kop">{k.naam}</span><Icoon n="af" maat={22} kleur="var(--zacht)" />
          </button>
          <span className="rij midden kamerleden">
            <span className="gezichten">{leden.slice(0, 5).map((l) => <Gezicht key={l.id} lid={l} maat={26} rand />)}</span>
            <Klein>{leden.length === 1 ? "Alleen jij" : mv(leden.length, "speler", "spelers")}</Klein>
          </span>
        </div>
        {rechts}
      </div>
      {open && <KamerPaneel t={t} dicht={() => zet(false)} />}
    </>
  );
}

/** Een paneel van onderaf met al je kamers. Kies er een, of houd hem ingedrukt om hem je thuiskamer te maken. */
export function KamerPaneel({ t, dicht }: { t: Thuis; dicht: () => void }) {
  const st = useStaat();
  const nu = st.kamer(t);
  const druk = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lang = useRef(false);
  const maakThuis = (k: KamerApp) => st.doe(async () => { st.thuis = await st.stuur<Thuis>(`kamers/${k.id}/thuis`); st.zeg(`${k.naam} is nu je thuiskamer`); });
  useEffect(() => {
    const weg = (e: KeyboardEvent) => e.key === "Escape" && dicht();
    addEventListener("keydown", weg);
    return () => removeEventListener("keydown", weg);
  }, [dicht]);
  return (
    <div className="paneelachter" onClick={dicht}>
      <div className="paneel" role="dialog" aria-label="Je Spelkamers" onClick={(e) => e.stopPropagation()}>
        <i className="greep" />
        <Kop maat={22}>Je Spelkamers</Kop>
        {t.kamers.map((k, i) => (
          <button type="button" key={k.id} className="rij midden kamerregel"
            onPointerDown={() => { lang.current = false; druk.current = setTimeout(() => { lang.current = true; if (i) maakThuis(k); }, 600); }}
            onPointerUp={() => druk.current && clearTimeout(druk.current)} onPointerLeave={() => druk.current && clearTimeout(druk.current)}
            onContextMenu={(e) => e.preventDefault()}
            onClick={() => { if (lang.current) return; st.kiesKamer(k.id); dicht(); }}>
            <span className="gezichten">{ledenVan(st, k, t.ik.id).slice(0, 3).map((l) => <Gezicht key={l.id} lid={l} maat={26} rand />)}</span>
            <span style={{ flex: 1, minWidth: 0, textAlign: "left" }}><b>{k.naam}</b><Klein>{mv(k.leden.length, "speler", "spelers")}{i === 0 ? " · thuiskamer" : ""}</Klein></span>
            {nu?.id === k.id ? <Icoon n="vink" maat={22} kleur="var(--goed)" titel="Open" /> : <span className="pil" style={{ background: "var(--vak)", color: "var(--zacht)" }}>Kies</span>}
          </button>
        ))}
        {t.kamers.length > 1 && <Klein stijl={{ margin: "12px 0" }}>Je thuiskamer opent als eerste. Houd een kamer ingedrukt om hem je thuiskamer te maken.</Klein>}
        <div style={{ height: 8 }} />
        {nu && <Knop vol={false} op={() => { dicht(); st.naar({ s: "kamer", id: nu.id }); }}>Naar {nu.naam}</Knop>}
        <div style={{ height: 8 }} />
        <Knop vol={false} icoon="plus" op={() => { dicht(); st.naar({ s: "kamers" }); }}>Open een nieuwe spelkamer</Knop>
      </div>
    </div>
  );
}

/** Het vaste bericht bovenin zolang je kamer te weinig spelers heeft. */
export function UitnodigKaart({ t, waar }: { t: Thuis; waar: "vandaag" | "samen" }) {
  const st = useStaat();
  const k = st.kamer(t);
  if (!k) return (
    <Kaart stijl={{ marginTop: 14, borderColor: "var(--petrol)" }} op={() => st.naar({ s: "kamers" })}>
      <b>Open je Spelkamer</b>
      <Klein>Spelkamer speel je samen. Open een kamer voor je familie, vrienden of collega's, of doe mee met een uitnodiging.</Klein>
    </Kaart>
  );
  if (k.leden.length >= k.min && (waar === "vandaag" || k.gestart)) return null;
  const nodig = nogNodig(k);
  const solo = t.alleen === 0;
  const kop = waar === "samen"
    ? nodig ? `Nog ${mv(nodig, "speler", "spelers")}, dan gaan ze open` : "Bijna open"
    : solo ? "Je speelt nu zonder reeks en scores" : `Nodig nog ${mv(nodig, "mens", "mensen")} uit`;
  const tekst = waar === "samen" ? "Samen-spellen speel je om de beurt met de mensen in je kamer."
    : solo ? "De puzzels blijven open. Zodra er iemand in je kamer zit, tellen je reeks en je scores weer mee."
    : t.alleen !== null ? `Spelkamer is leuker samen. Je reeks en je beste scores tellen nog ${mv(t.alleen, "dag", "dagen")} mee zonder medespelers.`
    : "Vanaf drie spelers gaan de Samen-spellen open en begint de stand.";
  return (
    <Kaart stijl={{ marginTop: 14, borderColor: solo && waar === "vandaag" ? "var(--top5)" : "var(--petrol)" }}>
      <div className="rij midden"><Plaatsen leden={ledenVan(st, k, t.ik.id)} min={k.min} /><div style={{ flex: 1, minWidth: 0 }}><b>{kop}</b><Klein>{tekst}</Klein></div></div>
      <div style={{ marginTop: 12 }}>
        {k.ikBeheer && k.code
          ? <Knop icoon="deel" op={() => deel(st, uitnodigTekst(k, t.ik.id))}>{waar === "samen" ? "Nodig iemand uit" : "Deel de uitnodiging"}</Knop>
          : <Klein>Vraag de beheerder van {k.naam} om meer mensen uit te nodigen.</Klein>}
      </div>
    </Kaart>
  );
}

/** De kennismaking na het eerste inloggen: een kamer openen, en dan mensen uitnodigen. */
export function Welkom({ t }: { t: Thuis }) {
  const st = useStaat();
  const [naam, zetNaam] = useState("");
  const [code, zetCode] = useState("");
  const [heeftCode, zetHeeftCode] = useState(false);
  const eigen = t.kamers.find((k) => k.ikBeheer && k.code);
  const klaar = () => st.doe(async () => { st.thuis = await st.stuur<Thuis>("welkom"); st.tab({ s: "vandaag" }); });
  if (!eigen)
    return (
      <Schuif>
        <Stappen nu={3} />
        <Kop maat={30} stijl={{ marginTop: 14 }}>Open je Spelkamer</Kop>
        <p style={{ margin: "8px 0 16px" }}>Spelkamer speel je samen. In je eigen kamer spelen jullie elke dag dezelfde puzzels, dagen je elkaar uit en strijden jullie om de bekers.</p>
        <Kaart stijl={{ marginBottom: 18 }}>
          {!heeftCode
            ? <button type="button" className="weglink" style={{ margin: 0, textAlign: "left", color: "var(--petrol)", fontWeight: 700 }} onClick={() => zetHeeftCode(true)}>Ik heb al een uitnodiging</button>
            : <>
              <b>Ik heb een uitnodiging</b>
              <Klein stijl={{ margin: "2px 0 8px" }}>Vul de code van zes tekens in, of plak de hele link.</Klein>
              <Veld waarde={code} op={zetCode} naam="Code" autoComplete="off" />
              <div style={{ height: 10 }} />
              <Knop aan={code.replace(/[^a-z0-9]/gi, "").length >= 6} op={() => st.naar({ s: "meedoen", code })}>Verder</Knop>
            </>}
        </Kaart>
        <Veld waarde={naam} op={zetNaam} naam="Naam van je kamer" maxLength={30} />
        <Klein stijl={{ margin: "6px 0 18px" }}>Bijvoorbeeld de naam van je familie, je vriendengroep of je afdeling. Je kunt hem later nog aanpassen.</Klein>
        <Kaart>
          <div className="rij midden"><Plaatsen leden={[st.lid(t.ik.id)]} /><div style={{ flex: 1 }}><b>Vanaf 3 spelers gaat alles open</b><Klein>Dan kun je elkaar uitdagen voor Woordbouwer, schaken en de andere Samen-spellen.</Klein></div></div>
        </Kaart>
        <div style={{ height: 18 }} />
        <Knop aan={naam.trim().length >= 2} op={() => st.doe(async () => {
          const n = await st.stuur<Thuis>("kamers", { naam });
          st.thuis = n;
          const nieuw = n.kamers.find((k) => k.ikBeheer && k.code);
          if (nieuw) st.kiesKamer(nieuw.id);
        })}>Open Spelkamer</Knop>
        <button type="button" className="weglink" style={{ color: "var(--zacht)" }} onClick={klaar}>Later, ik ga eerst zelf spelen</button>
      </Schuif>
    );
  const leden = eigen.leden.map((m) => st.lid(m.id));
  const kopieer = () => st.doe(async () => {
    try { await navigator.clipboard.writeText(uitnodigLink(eigen.code!, t.ik.id)); st.zeg("Link gekopieerd"); } catch { st.zeg("Kopiëren lukt niet in deze browser"); }
  });
  return (
    <Schuif>
      <Stappen nu={4} />
      <Kop maat={30} stijl={{ marginTop: 14 }}>Wie nodig je uit?</Kop>
      <p style={{ margin: "8px 0 16px" }}>Stuur de uitnodiging naar twee mensen of meer. Wie op de link tikt, komt meteen in {eigen.naam}.</p>
      <Kaart>
        <div className="rij midden"><Plaatsen leden={leden} min={eigen.min} /><div style={{ flex: 1 }}><b>{eigen.leden.length} van {eigen.min} spelers</b><Klein>{nogNodig(eigen) ? `Nog ${nogNodig(eigen)} nodig voor de Samen-spellen` : "Alles is open"}</Klein></div></div>
      </Kaart>
      <div style={{ display: "grid", gap: 10, marginTop: 16 }}>
        <Knop icoon="deel" op={() => deel(st, uitnodigTekst(eigen, t.ik.id))}>Deel de uitnodiging</Knop>
        <Knop vol={false} op={kopieer}>Kopieer de link</Knop>
      </div>
      <Klein stijl={{ marginTop: 14, textAlign: "center" }}>Of geef ze de code <b className="codeklein">{eigen.code}</b></Klein>
      <button type="button" className="weglink" style={{ color: "var(--zacht)" }} onClick={klaar}>{eigen.leden.length > 1 ? "Klaar, naar de puzzels" : "Later, ik ga eerst zelf spelen"}</button>
    </Schuif>
  );
}

type Uitnodiging = { naam: string; aantal: number; vol: boolean; van: Pick<Lid, "naam" | "kleur" | "avatar"> | null; spelers: Pick<Lid, "naam" | "kleur" | "avatar">[] };
/** Bij het inloggen met een uitnodiging: welke kamer, en wie er al in zit. */
export function useUitnodiging() {
  const st = useStaat();
  const [u, zet] = useState<Uitnodiging | null>(null);
  useEffect(() => {
    const code = opslag.lees("uitnodiging");
    if (!code) return;
    st.haal<Uitnodiging>(`uitnodiging?code=${encodeURIComponent(code)}&van=${opslag.lees("uitnodigVan") ?? ""}`).then(zet, () => {});
  }, [st]);
  return u;
}
export function UitnodigingKaart({ u }: { u: Uitnodiging }) {
  const namen = u.spelers.map((s) => s.naam);
  const alle = [...(u.van ? [u.van.naam] : []), ...namen];
  const meer = u.aantal - Math.min(3, alle.length);
  const wie = !alle.length ? mv(u.aantal, "speler", "spelers") : `${alle.slice(0, 3).join(", ")}${meer > 0 ? ` en ${mv(meer, "ander", "anderen")}` : ""} ${u.aantal > 1 ? "spelen" : "speelt"} al`;
  return (
    <Kaart>
      <div className="rij midden">
        <span className="gezichten">{[...(u.van ? [u.van] : []), ...u.spelers].slice(0, 4).map((l, i) => <Gezicht key={i} lid={l} maat={30} rand />)}</span>
        <div style={{ flex: 1, minWidth: 0 }}><b>{u.naam}</b><Klein>{wie}</Klein></div>
      </div>
    </Kaart>
  );
}
