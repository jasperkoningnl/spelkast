"use client";
import { PartijInfo, Thuis, useStaat } from "./staat";
import { Gezicht, Knop, spelKleur } from "./ui";

// Bij schaken en dammen zegt de score niets; daar telt alleen wie won.
const ZONDER_SCORE = ["schaken", "dammen"];

const tijdstip = (ms: number) => {
  const d = new Date(ms), nu = new Date();
  const dag = (x: Date) => Math.floor((x.getTime() - x.getTimezoneOffset() * 60000) / 86400000);
  const verschil = dag(nu) - dag(d);
  const uur = d.toLocaleTimeString("nl-NL", { hour: "2-digit", minute: "2-digit" });
  return verschil === 0 ? `vandaag om ${uur}` : verschil === 1 ? `gisteren om ${uur}` : `${d.toLocaleDateString("nl-NL", { weekday: "long", day: "numeric", month: "long" })} om ${uur}`;
};

// Niet voor de partij die je op dit moment open hebt: daar zie je het einde al.
export const nieuweUitslagen = (t: Thuis, open?: number) => t.partijen.filter((p) => p.klaar && p.nieuweUitslag && p.id !== open);

/** De kop van een uitslag: wie won, of gelijkspel. */
export function winnaarTekst(t: Thuis, p: PartijInfo, naam: (id: number) => string) {
  const eersten = p.spelers.filter((s) => s.plek === 1);
  if (eersten.length > 1) return ZONDER_SCORE.includes(p.spel) ? "Remise" : "Gelijkspel";
  return eersten[0]?.id === t.ik.id ? "Jij hebt gewonnen!" : `${naam(eersten[0]?.id ?? 0)} heeft gewonnen`;
}

/** Laat afgelopen partijen zien waarvan je de einduitslag nog niet zag, een voor een. */
export function UitslagMelding({ t, open }: { t: Thuis; open?: number }) {
  const st = useStaat();
  const rij = nieuweUitslagen(t, open);
  const p = rij[0];
  if (!p) return null;
  const spel = t.duels.find((d) => d.id === p.spel)?.naam ?? p.spel;
  const naam = (id: number) => (id === t.ik.id ? "Jij" : st.lid(id).naam);
  const weg = () => {
    st.stuur("partijen/gezien", { ids: [p.id] }).catch(() => {});
    if (st.thuis) st.thuis = { ...st.thuis, partijen: st.thuis.partijen.map((x) => (x.id === p.id ? { ...x, nieuweUitslag: false } : x)) };
    st.meld();
  };
  const spelers = [...p.spelers].sort((a, b) => (a.plek ?? 99) - (b.plek ?? 99));
  const laat = p.verlopen.length ? `${p.verlopen.map((x) => naam(x)).join(" en ")} reageerde niet op tijd. ` : "";
  return (
    <div className="uitslagmelding" role="dialog" aria-modal="true" aria-label={`${spel}: ${winnaarTekst(t, p, naam)}`}>
      <div key={p.id}>
        <div className="uitslagband" style={{ background: spelKleur(p.spel) }}>
          {rij.length > 1 && <span className="uitslagteller">1 van {rij.length}</span>}
          <small>{spel} · afgelopen</small>
          <b>{winnaarTekst(t, p, naam)}</b>
        </div>
        <div className="uitslagrijen">
          {spelers.map((s) => (
            <div key={s.id} className={s.id === t.ik.id ? "uik" : undefined}>
              <span className="uplek">{s.plek ?? "–"}</span>
              <Gezicht lid={st.lid(s.id)} maat={32} />
              <span className="unaam">{naam(s.id)}</span>
              {!ZONDER_SCORE.includes(p.spel) && <span className="uscore">{s.score ?? 0}</span>}
            </div>
          ))}
        </div>
        <p className="klein">{laat}Afgelopen {tijdstip(p.bijgewerkt)}</p>
        <div className="uitslagknoppen">
          <Knop vol={false} op={() => { weg(); st.naar({ s: "partij", id: p.id, spel: p.spel }); }}>Bekijk partij</Knop>
          <Knop op={weg}>{rij.length > 1 ? "Volgende" : "Oké"}</Knop>
        </div>
      </div>
    </div>
  );
}
