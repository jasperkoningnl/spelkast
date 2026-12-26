"use client";
import { useState } from "react";
import TEKENING from "@/data/tekeningen.json";
import { EindUitslag } from "./eind";
import type { Duel } from "./partij";
import { useStaat } from "./staat";
import { Blad, Gezicht, IcoonKnop, Kaart, Klein, Knop, Kop, Schuif, spelKleur, Venster } from "./ui";

type Zet = { p: number[]; x?: string; na: string };
type Beeld = {
  n: number; bord: string; laatste: number[]; schaak: number; weg: string[]; lijst: string[]; spelers: number[]; ik: number; beurt: number;
  zetten: Zet[]; remise: number | null; einde: { winnaar: number | null; hoe: string } | null;
};
const STUK = TEKENING.stukken as Record<string, { vlak: string; lijn: string }>;
const NAAM: Record<string, string> = { p: "pion", r: "toren", n: "paard", b: "loper", q: "dame", k: "koning" };

/** Een stuk op een veld van 24 bij 24. */
export function Steen({ t, dam }: { t: string; dam: boolean }) {
  if (dam) {
    const wit = t.toLowerCase() === "w", d = t === t.toUpperCase();
    return <g className={wit ? "wit" : "zwart"}>{d && <circle cx="12" cy="14" r="8.8" />}<circle cx="12" cy={d ? 10.6 : 12} r="8.8" /><circle cx="12" cy={d ? 10.6 : 12} r="5.4" fill="none" />{d && <path d="M7.8 13.4L7.2 8.4L10 10.4L12 7L14 10.4L16.8 8.4L16.2 13.4Z" className="kroon" />}</g>;
  }
  const s = STUK[t.toLowerCase()];
  return <g className={t === t.toUpperCase() ? "wit" : "zwart"}><path d={s.vlak} /><path d={s.lijn} className="detail" /></g>;
}
const Rij = ({ stukken, dam }: { stukken: string; dam: boolean }) => <span className="geslagen"><span hidden={!stukken} aria-label={`${stukken.length} geslagen`}>{[...stukken].sort((a, b) => "pnbrq".indexOf(a.toLowerCase()) - "pnbrq".indexOf(b.toLowerCase())).slice(0, 20).map((t, i) => <svg key={i} viewBox="0 0 24 24"><Steen t={t} dam={dam} /></svg>)}</span></span>;

export function Bordspel({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: Beeld = p.beeld;
  const dam = b.n === 10, kleur = spelKleur(p.spel);
  const [weg, zetWeg] = useState<number[]>([]); // de vakken die je tot nu toe aantikte
  const [keus, zetKeus] = useState<Zet[]>([]); // de zet die klaarstaat, bij promotie nog vier mogelijkheden
  const [voorstel, zetVoorstel] = useState(false);
  const [open, zetOpen] = useState<"" | "stop" | "lijst">("");
  const [bezig, zetBezig] = useState(false);
  const draai = b.ik === 1;
  const mijn = !p.klaar && b.beurt === b.ik && !bezig;
  const klaar = keus.length === 1 ? keus[0] : null;
  const bord = klaar?.na ?? b.bord;
  const past = (q: number[]) => b.zetten.filter((z) => q.every((v, i) => z.p[i] === v));
  const doelen = new Set(mijn && weg.length && !klaar ? past(weg).flatMap((z) => [z.p[weg.length], z.p[z.p.length - 1]]) : []);
  const kan = new Set(mijn && !weg.length ? b.zetten.map((z) => z.p[0]) : []);
  const wis = () => { zetWeg([]); zetKeus([]); };
  const tik = (i: number) => {
    if (!mijn) return;
    if (klaar) return wis();
    if (weg.length && doelen.has(i)) {
      const verder = past([...weg, i]), af = verder.filter((z) => z.p.length === weg.length + 1);
      if (af.length) { zetWeg(af[0].p); return zetKeus(af); }
      if (verder.length) return zetWeg([...weg, i]);
      const eind = past(weg).find((z) => z.p[z.p.length - 1] === i)!;
      zetWeg(eind.p);
      return zetKeus([eind]);
    }
    if (kan.has(i) || past([i]).length) return zetWeg([i]);
    if (dam && weg.length === 0 && bord[i].toLowerCase() === (b.ik ? "z" : "w")) st.zeg(b.zetten.some((z) => z.p.length > 2 || Math.abs(z.p[0] - z.p[1]) > 11) ? "Slaan is verplicht. De stenen die mogen, lichten op." : "Deze steen kan niet.");
    wis();
  };
  const stuur = async (z: object) => { zetBezig(true); const n = await zet(z); zetBezig(false); wis(); zetVoorstel(false); if (n) st.ververs(); };
  const hij = st.lid(b.spelers[1 - (b.ik < 0 ? 0 : b.ik)]), veld = (i: number) => (dam ? `veld ${Math.floor(i / 2) + 1}` : `${"abcdefgh"[i % 8]}${8 - Math.floor(i / 8)}`);
  const heet = (x: string) => (x === "." ? "leeg" : dam ? `${x.toLowerCase() === "w" ? "witte" : "zwarte"} ${x === x.toUpperCase() ? "dam" : "schijf"}` : `${x === x.toUpperCase() ? "witte" : "zwarte"} ${NAAM[x.toLowerCase()]}`);
  const spoor = klaar ? klaar.p : weg.length ? weg : b.laatste;
  const Speler = ({ k }: { k: number }) => <div className={`rij midden bordspeler ${!p.klaar && b.beurt === k ? "aan" : ""}`}><Gezicht lid={st.lid(b.spelers[k])} maat={30} /><b>{k === b.ik ? "Jij" : hij.naam}</b><Klein>{k ? "zwart" : "wit"}</Klein><Rij stukken={b.weg[k]} dam={dam} /></div>;
  const ik = b.ik < 0 ? 0 : b.ik;
  return (
    <Blad titel={t.duels.find((d) => d.id === p.spel)?.naam ?? p.spel} rechts={!p.klaar && <IcoonKnop n="meer" naam="Meer" op={() => zetOpen("stop")} />}><Schuif>
      {p.klaar && <><EindUitslag t={t} p={p} /><Klein stijl={{ margin: "-6px 0 10px" }}>{b.einde!.winnaar === null ? "Remise" : "Beslist"}: {b.einde!.hoe}.</Klein></>}
      <Speler k={1 - ik} />
      <div className={`speelbord ${dam ? "dam" : "schaak"}`} data-bord style={{ gridTemplateColumns: `repeat(${b.n}, 1fr)` }}>
        {Array.from({ length: b.n * b.n }, (_, d) => {
          const i = draai ? b.n * b.n - 1 - d : d, donker = (Math.floor(i / b.n) + i) % 2 === 1, x = bord[i];
          return <button type="button" key={i} disabled={!mijn || (dam && !donker)} aria-label={`${veld(i)}, ${heet(x)}${doelen.has(i) ? ", mogelijk" : ""}`} className={`${donker ? "donker" : ""} ${spoor.includes(i) ? "spoor" : ""} ${b.schaak === i && !klaar ? "gevaar" : ""} ${dam && kan.has(i) ? "kan" : ""}`} onClick={() => tik(i)}>
            {x !== "." && <svg viewBox="0 0 24 24"><Steen t={x} dam={dam} /></svg>}{doelen.has(i) && <i className={x === "." ? "doel" : "doel slag"} />}
          </button>;
        })}
      </div>
      <Speler k={ik} />
      {!p.klaar && b.remise !== null && b.remise !== t.ik.id && <Kaart stijl={{ marginTop: 12, padding: 13 }}><b>{hij.naam} stelt remise voor</b><Klein>Doe gewoon een zet als je door wilt spelen.</Klein><Knop vol={false} aan={!bezig} stijl={{ marginTop: 10 }} op={() => stuur({ soort: "remise" })}>Remise aannemen</Knop></Kaart>}
      {!p.klaar && <Kop maat={20} stijl={{ margin: "14px 0 10px" }}>{b.beurt !== b.ik ? `${hij.naam} is aan de beurt${b.remise === t.ik.id ? ", je stelde remise voor" : ""}` : klaar ? "Deze zet spelen?" : weg.length > 1 ? "Tik het volgende veld aan" : b.schaak >= 0 ? "Je staat schaak" : "Jij bent aan zet"}</Kop>}
      {klaar && <>
        <label className="vinkje"><input type="checkbox" checked={voorstel} onChange={(e) => zetVoorstel(e.target.checked)} /> Stel remise voor bij deze zet</label>
        <div className="rij"><Knop vol={false} aan={!bezig} op={wis}>Andere zet</Knop><Knop kleur={kleur} aan={!bezig} op={() => stuur({ soort: "zet", p: klaar.p, ...(klaar.x ? { x: klaar.x } : {}), voorstel })}>Speel deze zet</Knop></div>
      </>}
      {b.lijst.length > 0 && <button type="button" className="zettenlijst" onClick={() => zetOpen("lijst")}>{b.lijst.slice(-6).map((z, k) => { const i = Math.max(0, b.lijst.length - 6) + k; return <span key={i}>{i % 2 === 0 || k === 0 ? `${Math.floor(i / 2) + 1}${i % 2 ? "..." : "."} ` : ""}{z}</span>; })}</button>}
      {keus.length > 1 && <Venster titel="Waarin verandert de pion?" dicht={wis}><div className="promotie">{keus.map((z) => <button type="button" key={z.x} aria-label={NAAM[z.x!]} onClick={() => zetKeus([z])}><svg viewBox="0 0 24 24"><Steen t={b.ik ? z.x! : z.x!.toUpperCase()} dam={false} /></svg><b>{NAAM[z.x!]}</b></button>)}</div></Venster>}
      {open === "lijst" && <Venster titel="Alle zetten" dicht={() => zetOpen("")}><div className="allezetten">{b.lijst.map((z, i) => <span key={i}>{i % 2 === 0 && <i>{i / 2 + 1}.</i>}{z}</span>)}</div><Knop vol={false} op={() => zetOpen("")}>Sluiten</Knop></Venster>}
      {open === "stop" && <Venster titel="De partij opgeven?" dicht={() => zetOpen("")}><p>Dan wint {hij.naam}. Dit kun je niet terugdraaien.</p><div className="rij"><Knop vol={false} op={() => zetOpen("")}>Terug</Knop><Knop kleur="var(--scrabble)" op={() => { zetOpen(""); stuur({ soort: "stop" }); }}>Opgeven</Knop></div></Venster>}
    </Schuif></Blad>
  );
}
