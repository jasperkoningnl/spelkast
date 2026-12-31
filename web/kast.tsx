"use client";
import { useEffect, useState } from "react";
import { Beker as BekerInfo, Thuis, useStaat } from "./staat";
import { Beker, bekerRegel } from "./beker";
import { Blad, Gezicht, Icoon, IcoonKnop, DoosTegel, Klein, Knop, Kop, Laden, Schuif, spelKleur, Venster } from "./ui";

type Kast = { lid: number; bekers: BekerInfo[] };
const NAAM = { brons: "Bronzen beker", zilver: "Zilveren beker", goud: "Gouden beker" };

export function KastScherm({ t, id, kamer }: { t: Thuis; id: number; kamer?: number }) {
  const st = useStaat();
  const [k, zet] = useState<Kast | null>(null);
  const [open, zetOpen] = useState<BekerInfo | null>(null);
  const km = t.kamers.find((x) => x.id === kamer) ?? (id === t.ik.id ? st.kamer(t) : null);
  useEffect(() => { st.doe(async () => zet(await st.haal<Kast>(`prijzenkast/${id}${km ? `?kamer=${km.id}` : ""}`))); }, [id, km, st]);
  const ik = id === t.ik.id;
  const spellen = [...t.dagspellen, ...t.duels].filter((s) => k?.bekers.some((b) => b.spel === s.id));
  const spelNaam = (s: string) => [...t.dagspellen, ...t.duels].find((x) => x.id === s)?.naam ?? s;
  return (
    <Blad titel={ik ? "Jouw prijzenkast" : `Prijzenkast van ${st.lid(id).naam}`}>{!k ? <Laden fout={null} opnieuw={() => {}} /> : <Schuif>
      {km && t.kamers.length > 1 && <Klein stijl={{ marginTop: 4 }}>Bekers in {km.naam}</Klein>}
      {!k.bekers.length && <Klein stijl={{ marginTop: 8 }}>Nog leeg.</Klein>}
      {spellen.map((s) => {
        const hier = k.bekers.filter((b) => b.spel === s.id);
        const rijen = Array.from({ length: Math.ceil(hier.length / 4) }, (_, i) => hier.slice(i * 4, i * 4 + 4));
        return (
          <div key={s.id} className="bekerplank">
            <Kop maat={18}>{s.naam}</Kop>
            {rijen.map((rij, i) => <div key={i}><div>{rij.map((b) => (
              <button type="button" key={b.id} aria-label={`${NAAM[b.metaal]}, ${b.naam}`} onClick={() => zetOpen(b)}><Beker metaal={b.metaal} maat={46} /><Klein>{b.periode === "week" ? `wk ${weekNr(b.van)}` : b.periode === "maand" ? b.naam.replace(/^(\w{3})\w* /, "$1 ") : b.naam}</Klein></button>
            ))}</div><hr /></div>)}
          </div>
        );
      })}
      {open && <Venster titel={NAAM[open.metaal]} dicht={() => zetOpen(null)}><p>{spelNaam(open.spel)} · {bekerRegel(open, spelNaam(open.spel))}{open.met.length > 0 && `, samen met ${open.met.map((x) => st.lid(x).naam).join(" en ")}`}</p><Knop vol={false} op={() => zetOpen(null)}>Sluiten</Knop></Venster>}
    </Schuif>}</Blad>
  );
}

// ISO-weeknummer van een maandag
function weekNr(maandag: string) {
  const do_ = Date.parse(`${maandag}T12:00:00Z`) + 3 * 864e5, jaar = new Date(do_).getUTCFullYear();
  return Math.floor((do_ - Date.UTC(jaar, 0, 1)) / 864e5 / 7) + 1;
}

const MAX = { dag: 6, samen: 4 };
const TAL = { 4: "vier", 6: "zes" } as Record<number, string>;
export function Favorieten({ t, soort }: { t: Thuis; soort?: "dag" | "samen" }) {
  const st = useStaat();
  const [dag, zetDag] = useState(t.favorieten.dag), [samen, zetSamen] = useState(t.favorieten.samen);
  const deel = (kop: string, uitleg: string, alle: { id: string; naam: string }[], fav: string[], zet: (l: string[]) => void, max: number) => {
    const ruil = (i: number, j: number) => { const l = [...fav]; [l[i], l[j]] = [l[j], l[i]]; zet(l); };
    const rest = alle.filter((s) => !fav.includes(s.id));
    const naam = (id: string) => alle.find((s) => s.id === id)?.naam ?? id;
    return (
      <div style={{ marginBottom: 28 }}>
        {!soort && <Kop maat={21}>{kop}</Kop>}<Klein>{uitleg}</Klein>
        <div className="lijst">{fav.map((id, i) => (
          <div key={id} className="favoriet"><b>{i + 1}</b><DoosTegel id={id} maat={40} /><b>{naam(id)}</b>
            <IcoonKnop n="op" naam={`${naam(id)} omhoog`} aan={i > 0} op={() => ruil(i, i - 1)} smal /><IcoonKnop n="af" naam={`${naam(id)} omlaag`} aan={i < fav.length - 1} op={() => ruil(i, i + 1)} smal />
            <IcoonKnop n="kruis" naam={`${naam(id)} weghalen`} aan={fav.length > 1} op={() => zet(fav.filter((x) => x !== id))} smal /></div>
        ))}</div>
        {rest.length > 0 && <><Klein stijl={{ margin: "12px 0 0" }}>Niet bij je favorieten</Klein><div className="lijst">{rest.map((s) => (
          <button type="button" key={s.id} className="favoriet los" aria-label={`${s.naam} toevoegen`} onClick={() => (fav.length >= max ? st.zeg(`Je hebt al ${TAL[max]} favorieten. Haal er eerst een weg.`) : zet([...fav, s.id]))}><DoosTegel id={s.id} maat={40} /><b>{s.naam}</b><Icoon n="plus" /></button>
        ))}</div></>}
      </div>
    );
  };
  return (
    <Blad titel={soort === "dag" ? "Favoriete puzzels" : soort === "samen" ? "Favoriete Samen-spellen" : "Favorieten"}><Schuif>
      {soort !== "samen" && deel("Vandaag", "Deze puzzels staan bovenaan je beginscherm, in deze volgorde. De rest vind je eronder.", t.dagspellen, dag, zetDag, MAX.dag)}
      {soort !== "dag" && deel("Samen", "Hoogstens vier. Deze spellen staan groot bovenaan bij Samen, in deze volgorde. De rest staat eronder.", t.duels, samen, zetSamen, MAX.samen)}
    </Schuif><div className="voet"><Knop op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>("favorieten", { dag, samen }); st.zeg("Bewaard"); st.terug(); })}>Bewaar</Knop></div></Blad>
  );
}
