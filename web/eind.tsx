"use client";
import { Partij, Thuis, useStaat } from "./staat";
import { Gezicht, Kaart, Kop, spelKleur } from "./ui";

export function EindUitslag({ t, p }: { t: Thuis; p: Partij }) {
  const st = useStaat();
  const u = p.uitslag;
  if (!u) return null;
  const eersten = u.filter((x) => x.plek === 1);
  return (
    <Kaart kleur={spelKleur(p.spel)} stijl={{ marginBottom: 14 }}>
      <Kop maat={25} stijl={{ marginBottom: 8 }}>{eersten.length > 1 ? (["schaken", "dammen", "negenbord", "vlaggenroof"].includes(p.spel) ? "Remise" : "Gelijkspel") : eersten[0].speler === t.ik.id ? "Jij hebt gewonnen" : `${st.lid(eersten[0].speler).naam} heeft gewonnen`}</Kop>
      {p.verlopen?.length > 0 && <p style={{ margin: "0 0 8px", opacity: 0.9 }}>{p.verlopen.map((x) => (x === t.ik.id ? "Jij" : st.lid(x).naam)).join(" en ")} reageerde niet binnen 72 uur.</p>}
      {u.map((x) => <div key={x.speler} className="rij midden regel"><Gezicht lid={st.lid(x.speler)} maat={28} rand /><b style={{ flex: 1 }}>{x.speler === t.ik.id ? "Jij" : st.lid(x.speler).naam}</b>{!["schaken", "dammen", "negenbord", "vlaggenroof"].includes(p.spel) && <b>{x.score}</b>}{p.rating?.[x.speler] !== undefined && <span>rating {p.rating[x.speler] > 0 ? "+" : ""}{p.rating[x.speler]}</span>}</div>)}
    </Kaart>
  );
}
