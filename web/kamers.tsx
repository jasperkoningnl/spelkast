"use client";
import { useEffect, useState } from "react";
import { deel, KamerApp, mv, Thuis, useStaat } from "./staat";
import { Blad, Gezicht, Kaart, Klein, Knop, Kop, Schuif, Veld, Venster } from "./ui";

// Kamers: een eigen groep spelers met een eigen stand. De beheerder nodigt uit met een link of code.

export const uitnodigLink = (code: string, van?: number) => `${location.origin}/k/${code}${van ? `?van=${van}` : ""}`;
export const uitnodigTekst = (k: KamerApp, van?: number) =>
  `Doe je mee in mijn Spelkamer "${k.naam}"? Elke dag nieuwe puzzels, en spellen als Woordbouwer en schaken tegen elkaar.\n\nTik op de link om mee te doen: ${uitnodigLink(k.code!, van)}\nOf vul in de app deze code in: ${k.code}`;
const nogNodig = (k: KamerApp) => Math.max(0, k.min - k.leden.length);

/** Een kaart op Vandaag als je nog nergens in zit, of als je kamer nog spelers nodig heeft. */
export function KamerKaart({ t }: { t: Thuis }) {
  const st = useStaat();
  if (!t.kamers.length)
    return (
      <Kaart stijl={{ marginTop: 14 }} op={() => st.naar({ s: "kamers" })}>
        <b>Speel samen in een kamer</b>
        <Klein>Open een spelkamer voor je familie of vrienden, of doe mee met een uitnodiging. De puzzels kun je nu al spelen.</Klein>
      </Kaart>
    );
  const wacht = t.kamers.find((k) => !k.gestart);
  if (!wacht) return null;
  return (
    <Kaart stijl={{ marginTop: 14 }} op={() => st.naar({ s: "kamer", id: wacht.id })}>
      <b>{wacht.naam} wacht op spelers</b>
      <Klein>{wacht.ikBeheer ? `Nodig nog ${mv(nogNodig(wacht), "speler", "spelers")} uit. Dan begint de stand.` : `Er ${nogNodig(wacht) === 1 ? "is" : "zijn"} nog ${mv(nogNodig(wacht), "speler", "spelers")} nodig. Dan begint de stand.`}</Klein>
    </Kaart>
  );
}

/** Kies een kamer, als je in meer dan een zit. */
export function KamerKeuze({ t }: { t: Thuis }) {
  const st = useStaat();
  if (t.kamers.length < 2) return null;
  return (
    <div className="rij" role="radiogroup" aria-label="Kamer" style={{ flexWrap: "wrap", gap: 8, margin: "10px 0 2px" }}>
      {t.kamers.map((k) => <button type="button" key={k.id} role="radio" aria-checked={st.kamer(t)?.id === k.id} className={`pil ${st.kamer(t)?.id === k.id ? "aan" : ""}`} onClick={() => st.kiesKamer(k.id)}>{k.naam}</button>)}
    </div>
  );
}

/** Wat Stand laat zien zolang er geen stand is. */
export function GeenStand({ t, k }: { t: Thuis; k: KamerApp | null }) {
  const st = useStaat();
  if (!k) return <Kaart stijl={{ marginTop: 14 }} op={() => st.naar({ s: "kamers" })}><b>Nog geen kamer</b><Klein>De stand en de bekers horen bij een kamer. Open er een, of doe mee met een uitnodiging.</Klein></Kaart>;
  return (
    <Kaart stijl={{ marginTop: 14 }} op={() => st.naar({ s: "kamer", id: k.id })}>
      <b>De stand begint bij {k.min} spelers</b>
      <Klein>{k.naam} heeft er nu {k.leden.length}. {k.ikBeheer ? "Tik om iemand uit te nodigen." : "Vraag de beheerder om meer spelers uit te nodigen."}</Klein>
    </Kaart>
  );
}

/** Al je kamers, en een nieuwe starten of meedoen. */
export function KamersScherm({ t }: { t: Thuis }) {
  const st = useStaat();
  const [naam, zetNaam] = useState("");
  const [code, zetCode] = useState("");
  return (
    <Blad titel="Spelkamers"><Schuif>
      {t.kamers.length > 0 && <div className="lijst">{t.kamers.map((k) => (
        <Kaart key={k.id} op={() => st.naar({ s: "kamer", id: k.id })}>
          <b>{k.naam}</b>
          <Klein>{mv(k.leden.length, "speler", "spelers")}{k.ikBeheer ? ", jij bent beheerder" : ""}{k.gestart ? "" : `, wacht op ${mv(nogNodig(k), "speler", "spelers")}`}</Klein>
        </Kaart>
      ))}</div>}
      <Kop maat={20} stijl={{ margin: "24px 0 6px" }}>Ik heb een uitnodiging</Kop>
      <Klein stijl={{ marginBottom: 8 }}>Vul de code van zes tekens in, of plak de hele link.</Klein>
      <Veld waarde={code} op={zetCode} naam="Code" autoComplete="off" />
      <Knop aan={code.replace(/[^a-z0-9]/gi, "").length >= 6} op={() => st.naar({ s: "meedoen", code })}>Verder</Knop>
      <Kop maat={20} stijl={{ margin: "28px 0 6px" }}>Open een spelkamer</Kop>
      <Klein stijl={{ marginBottom: 8 }}>Jij wordt beheerder en nodigt de anderen uit. De stand begint zodra er drie spelers zijn.</Klein>
      <Veld waarde={naam} op={zetNaam} naam="Naam van de kamer" maxLength={30} />
      <Knop aan={naam.trim().length >= 2} op={() => st.doe(async () => {
        const voor = new Set(t.kamers.map((k) => k.id));
        const n = await st.stuur<Thuis>("kamers", { naam });
        st.thuis = n;
        const nieuw = n.kamers.find((k) => !voor.has(k.id));
        zetNaam("");
        if (nieuw) { st.kiesKamer(nieuw.id); st.vervang({ s: "kamer", id: nieuw.id }); }
      })}>Open spelkamer</Knop>
      <div style={{ height: 24 }} />
    </Schuif></Blad>
  );
}

type CodeInfo = { id: number; naam: string; aantal: number; vol: boolean; alLid: boolean };
/** Na een uitnodiging: eerst laten zien welke kamer het is. */
export function Meedoen({ t, code }: { t: Thuis; code: string }) {
  const st = useStaat();
  const [info, zet] = useState<CodeInfo | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  useEffect(() => {
    st.haal<CodeInfo>(`kamers/code?code=${encodeURIComponent(code)}`).then(zet, (e) => zetFout(e?.message ?? "Dat lukte niet."));
  }, [code, st]);
  return (
    <Blad titel="Uitnodiging"><Schuif>
      {fout && <><p>{fout}</p><Knop vol={false} op={() => st.vervang({ s: "kamers" })}>Probeer een andere code</Knop></>}
      {info && <>
        <Kop maat={26} stijl={{ marginTop: 8 }}>{info.naam}</Kop>
        <Klein stijl={{ margin: "4px 0 18px" }}>{mv(info.aantal, "speler", "spelers")}</Klein>
        {info.alLid ? <><p>Je zit al in deze kamer.</p><Knop op={() => st.vervang({ s: "kamer", id: info.id })}>Naar de kamer</Knop></>
          : info.vol ? <p>Deze kamer is vol.</p>
          : <>
            <p>De anderen in deze kamer zien je naam, je plaatje en je uitslagen. Je mailadres zien ze niet.</p>
            <Knop op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>("kamers/meedoen", { code }); st.kiesKamer(info.id); st.zeg(`Welkom in ${info.naam}`); st.tab({ s: "vandaag" }); })}>Doe mee</Knop>
          </>}
      </>}
      {t.kamers.length === 0 && !info && !fout && <Klein>Even kijken welke kamer het is.</Klein>}
    </Schuif></Blad>
  );
}

type Vraag = { titel: string; tekst: string; knop: string; pad: string; weg?: boolean };
/** Een kamer: wie erin zit, uitnodigen, en wat een beheerder mag. */
export function KamerScherm({ t, id }: { t: Thuis; id: number }) {
  const st = useStaat();
  const k = t.kamers.find((x) => x.id === id);
  const [vraag, zetVraag] = useState<Vraag | null>(null);
  const [naam, zetNaam] = useState<string | null>(null);
  if (!k) return <Blad titel="Kamer"><Schuif><p>Je zit niet (meer) in deze kamer.</p></Schuif></Blad>;
  const doe = (pad: string, melding?: string, weg?: boolean) => st.doe(async () => {
    st.thuis = await st.stuur<Thuis>(pad);
    zetVraag(null);
    if (melding) st.zeg(melding);
    if (weg) st.terug();
  });
  // Jij bovenaan, dan de beheerders, dan op naam.
  const leden = [...k.leden].sort((a, b) => Number(b.id === t.ik.id) - Number(a.id === t.ik.id) || Number(b.beheerder) - Number(a.beheerder) || st.lid(a.id).naam.localeCompare(st.lid(b.id).naam));
  return (
    <Blad titel={k.naam}><Schuif>
      <Klein>{mv(k.leden.length, "speler", "spelers")} van de {k.max}{k.gestart ? "" : `. De stand begint bij ${k.min} spelers.`}</Klein>
      {k.ikBeheer && k.code && <Kaart stijl={{ marginTop: 14 }}>
        <b>Nodig iemand uit</b>
        <Klein>Deel de link. Wie hem opent, kan meedoen. Op een iPhone of zonder de app kan het ook met de code.</Klein>
        <div className="kamercode" aria-label={`Code ${k.code.split("").join(" ")}`}>{k.code}</div>
        <Knop op={() => deel(st, uitnodigTekst(k, t.ik.id))}>Nodig uit</Knop>
        <Knop vol={false} op={() => zetVraag({ titel: "Nieuwe link maken?", tekst: "De oude link en code werken dan niet meer. Wie al in de kamer zit, blijft erin.", knop: "Maak een nieuwe link", pad: `kamers/${k.id}/code` })}>Nieuwe link</Knop>
      </Kaart>}
      {t.kamers.length > 1 && t.kamers[0].id !== k.id && <Knop vol={false} stijl={{ marginTop: 14 }} op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>(`kamers/${k.id}/thuis`); st.zeg(`${k.naam} is nu je thuiskamer`); })}>Maak dit je thuiskamer</Knop>}
      <Kop maat={20} stijl={{ margin: "22px 0 8px" }}>Spelers</Kop>
      <Kaart stijl={{ padding: "6px 14px" }}>{leden.map((m) => (
        <div key={m.id} className="rij midden regel">
          <Gezicht lid={st.lid(m.id)} maat={32} />
          <div style={{ flex: 1, minWidth: 0 }}><b>{st.lid(m.id).naam}{m.id === t.ik.id ? " (jij)" : ""}</b>{m.beheerder && <Klein>Beheerder</Klein>}</div>
          {k.ikBeheer && m.id !== t.ik.id && <>
            {!m.beheerder && <button type="button" className="pil" onClick={() => zetVraag({ titel: `${st.lid(m.id).naam} beheerder maken?`, tekst: "Een beheerder kan uitnodigen, spelers verwijderen en anderen beheerder maken.", knop: "Maak beheerder", pad: `kamers/${k.id}/leden/${m.id}/beheerder` })}>Beheerder</button>}
            <button type="button" className="pil" onClick={() => zetVraag({ titel: `${st.lid(m.id).naam} verwijderen?`, tekst: "Wat al gespeeld is, blijft in de stand van eerdere weken staan. Maak ook een nieuwe link, anders kan iemand er zo weer in.", knop: "Verwijder uit de kamer", pad: `kamers/${k.id}/leden/${m.id}/weg`, weg: true })}>Verwijder</button>
          </>}
        </div>
      ))}</Kaart>
      {k.ikBeheer && (naam === null
        ? <Knop vol={false} stijl={{ marginTop: 18 }} op={() => zetNaam(k.naam)}>Naam van de kamer wijzigen</Knop>
        : <div style={{ marginTop: 18 }}>
          <Veld waarde={naam} op={zetNaam} naam="Naam van de kamer" maxLength={30} />
          <Knop aan={naam.trim().length >= 2 && naam.trim() !== k.naam} op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>(`kamers/${k.id}/naam`, { naam }); zetNaam(null); st.zeg("Bewaard"); })}>Bewaar</Knop>
        </div>)}
      <button type="button" className="weglink" onClick={() => zetVraag({ titel: "Kamer verlaten?", tekst: "Je kunt alleen terug met een nieuwe uitnodiging. Wat je al speelde, blijft in de stand van eerdere weken staan.", knop: "Verlaat de kamer", pad: `kamers/${k.id}/verlaat`, weg: true })}>Verlaat kamer</button>
      {vraag && <Venster titel={vraag.titel} dicht={() => zetVraag(null)}>
        <p>{vraag.tekst}</p>
        <Knop kleur={vraag.weg ? "var(--scrabble)" : undefined} op={() => doe(vraag.pad, undefined, vraag.pad.endsWith("/verlaat"))}>{vraag.knop}</Knop>
        <Knop vol={false} op={() => zetVraag(null)}>Toch niet</Knop>
      </Venster>}
      <div style={{ height: 24 }} />
    </Schuif></Blad>
  );
}
