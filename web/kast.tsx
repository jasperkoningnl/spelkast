"use client";
import { useEffect, useState } from "react";
import TEKENING from "@/data/tekeningen.json";
import { mv, Thuis, useStaat } from "./staat";
import { Blad, Gezicht, Icoon, IcoonKnop, DoosTegel, Klein, Knop, Kop, Laden, Schuif, spelKleur, Venster } from "./ui";

const METAAL = ["", "#c98148", "#aebbc1", "#efb229"];
const NIVEAU = ["", "brons", "zilver", "goud"];
/** niveau 0 is een lege plek. */
export function Beker({ niveau, kleur, maat = 62 }: { niveau: number; kleur?: string; maat?: number }) {
  const m = METAAL[niveau] || "none", rand = niveau ? "none" : "var(--zacht)";
  return (
    <svg viewBox="0 0 24 24" width={maat} height={maat} aria-hidden strokeLinejoin="round" strokeLinecap="round" style={{ opacity: niveau ? 1 : 0.45 }}>
      <path d={TEKENING.beker.lijn} fill="none" stroke={niveau ? m : rand} strokeWidth={niveau ? 1.8 : 1} />
      {TEKENING.beker.vlak.map((d, i) => <path key={i} d={d} fill={m} stroke={rand} strokeWidth="1" strokeDasharray={niveau ? undefined : "2 1.6"} />)}
      {niveau > 0 && <><path d="M8 4.6V8.6C8 10.6 8.7 12 9.8 13" fill="none" stroke="#fff" strokeWidth="1.3" opacity=".6" />{kleur && <circle cx="12.6" cy="8.2" r="3" fill={kleur} stroke="#fff" strokeWidth=".8" />}</>}
    </svg>
  );
}

type Trap = { id: string; naam: string; spel: string | null; aantal: number; niveau: number; volgende: number | null; uitleg: string };
type KastBeeld = { lid: number; trappen: Trap[]; uniek: { naam: string; maand: string; spel: string | null }[] };
export function KastScherm({ t, id }: { t: Thuis; id: number }) {
  const st = useStaat();
  const [k, zet] = useState<KastBeeld | null>(null);
  const [open, zetOpen] = useState<Trap | null>(null);
  useEffect(() => { st.doe(async () => zet(await st.haal<KastBeeld>(`kast/${id}`))); }, [id, st]);
  const ik = id === t.ik.id, lid = st.lid(id);
  const rijen: Trap[][] = [];
  k?.trappen.forEach((x, i) => { if (i % 3 === 0) rijen.push([]); rijen[rijen.length - 1].push(x); });
  const aantal = (x: Trap) => (x.id === "reeks" ? mv(x.aantal, "dag", "dagen") : `${x.aantal} keer`);
  return (
    <Blad titel={ik ? "Jouw prijzenkast" : `Prijzenkast van ${lid.naam}`}>{!k ? <Laden fout={null} opnieuw={() => {}} /> : <Schuif>
      <div className="rij midden" style={{ marginBottom: 14 }}><Gezicht lid={ik ? t.ik : lid} maat={48} /><div><Kop maat={22}>{mv(k.trappen.filter((x) => x.niveau).length + k.uniek.length, "beker", "bekers")}</Kop><Klein>Tik op een beker om te zien hoe je hem wint.</Klein></div></div>
      {k.uniek.length > 0 && <div className="uniek">{k.uniek.map((u, i) => <div key={i}><Beker niveau={3} kleur={u.spel ? spelKleur(u.spel) : "#12282d"} maat={54} /><div><b>{u.naam}</b><Klein>{u.maand}</Klein></div></div>)}</div>}
      {rijen.map((r, i) => <div key={i} className="bekerplank"><div>{r.map((x) => (
        <button type="button" key={x.id} aria-label={`${x.naam}, ${x.niveau ? `${NIVEAU[x.niveau]}, ${aantal(x)}` : "nog niet gewonnen"}`} onClick={() => zetOpen(x)}>
          <Beker niveau={x.niveau} kleur={x.spel ? spelKleur(x.spel) : undefined} /><b>{x.naam}</b><Klein>{x.aantal ? aantal(x) : "nog leeg"}</Klein>
        </button>
      ))}</div><hr /></div>)}
      {open && <Venster titel={`${open.naam}${open.niveau ? `, ${NIVEAU[open.niveau]}` : ""}`} dicht={() => zetOpen(null)}><p>{open.uitleg} {open.volgende ? `Bij ${open.id === "reeks" ? `${open.volgende} dagen` : `${open.volgende} keer`} wordt hij ${NIVEAU[open.niveau + 1]}.` : "Hoger dan goud gaat niet, maar hij telt gewoon door."}</p><Knop vol={false} op={() => zetOpen(null)}>Sluiten</Knop></Venster>}
      <Klein stijl={{ marginTop: 16 }}>Een beker van de dag of week wordt uitgereikt als minstens drie mensen speelden. Elke maand is er ook een algemeen kampioen en een kampioen per partijspel; die bekers zijn uniek.</Klein>
    </Schuif>}</Blad>
  );
}

const MAX = 6;
export function Favorieten({ t }: { t: Thuis }) {
  const st = useStaat();
  const [dag, zetDag] = useState(t.favorieten.dag), [samen, zetSamen] = useState(t.favorieten.samen);
  const deel = (kop: string, uitleg: string, alle: { id: string; naam: string }[], fav: string[], zet: (l: string[]) => void) => {
    const ruil = (i: number, j: number) => { const l = [...fav]; [l[i], l[j]] = [l[j], l[i]]; zet(l); };
    const rest = alle.filter((s) => !fav.includes(s.id));
    const naam = (id: string) => alle.find((s) => s.id === id)?.naam ?? id;
    return (
      <div style={{ marginBottom: 28 }}>
        <Kop maat={21}>{kop}</Kop><Klein>{uitleg}</Klein>
        <div className="lijst">{fav.map((id, i) => (
          <div key={id} className="favoriet"><b>{i + 1}</b><DoosTegel id={id} maat={40} /><b>{naam(id)}</b>
            <IcoonKnop n="op" naam={`${naam(id)} omhoog`} aan={i > 0} op={() => ruil(i, i - 1)} smal /><IcoonKnop n="af" naam={`${naam(id)} omlaag`} aan={i < fav.length - 1} op={() => ruil(i, i + 1)} smal />
            <IcoonKnop n="kruis" naam={`${naam(id)} weghalen`} aan={fav.length > 1} op={() => zet(fav.filter((x) => x !== id))} smal /></div>
        ))}</div>
        {rest.length > 0 && <><Klein stijl={{ margin: "12px 0 0" }}>Niet bij je favorieten</Klein><div className="lijst">{rest.map((s) => (
          <button type="button" key={s.id} className="favoriet los" aria-label={`${s.naam} toevoegen`} onClick={() => (fav.length >= MAX ? st.zeg("Je hebt al zes favorieten. Haal er eerst een weg.") : zet([...fav, s.id]))}><DoosTegel id={s.id} maat={40} /><b>{s.naam}</b><Icoon n="plus" /></button>
        ))}</div></>}
      </div>
    );
  };
  return (
    <Blad titel="Favorieten"><Schuif>
      {deel("Vandaag", "Deze puzzels staan bovenaan je beginscherm, in deze volgorde. De rest vind je eronder.", t.dagspellen, dag, zetDag)}
      {deel("Samen", "Deze spellen staan klaar om iemand uit te dagen.", t.duels, samen, zetSamen)}
    </Schuif><div className="voet"><Knop op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>("favorieten", { dag, samen }); st.zeg("Bewaard"); st.terug(); })}>Bewaar</Knop></div></Blad>
  );
}
