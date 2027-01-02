"use client";
import { PointerEvent as Wijs, useEffect, useMemo, useRef, useState } from "react";
import { beoordeel, Kleur } from "@/lib/spellen/woordle-regels";
import { Kroontjes } from "./kroontjes";
import { Lijntje } from "./nieuwespellen";
import { Prikker } from "./prikker";
import { Geluid } from "./geluidspel";
import { Tijdlijn } from "./tijdlijn";
import { Dader } from "./dader";
import { Sudoku } from "./sudoku";
import { UITLEG } from "./schermen";
import { ApiFout, DagInfo, DagStand, deel, duur, isWoord, Los, mv, schudden, Thuis, useStaat } from "./staat";
import { Blad, Gezicht, Icoon, IcoonKnop, Kaart, Klein, Knop, Kop, Laden, Patroon, Pil, Schuif, spelKleur } from "./ui";

// Spellen met een score in plaats van gelukt of niet: daar staat in de uitslag altijd de tijd.
const MET_SCORE = ["prikker", "geluid", "tijdlijn", "top5"];

export type Spel = { puzzel: Los; zetten: Los[]; klaar: boolean; doe: (z: Los) => void; zeg: (s: string) => void; wacht: (ja: boolean) => void }; // wacht houdt de uitslag nog even achter
const SPELLEN: Record<string, (s: Spel) => React.ReactNode> = { woordle: Woordle, verbanden: Verbanden, strengen: Strengen, top5: Top5, prikker: Prikker, kroontjes: Kroontjes, lijntje: Lijntje, sudoku: Sudoku, dader: Dader, geluid: Geluid, tijdlijn: Tijdlijn };
const MELDBAAR = ["geluid"];
const TITEL: Record<string, [string, string]> = { prikker: ["Goed geprikt", "Ver ernaast"], dader: ["Zaak opgelost", "Zaak gesloten"], geluid: ["Goed geluisterd", "Niet goed gehoord"], tijdlijn: ["Goed getimed", "Mis in de tijd"] };

// Per spel kun je de uitleg overslaan; die keuze blijft op dit toestel.
const UITLEG_WEG = "sk-uitleg-weg";
const wegLijst = (): string[] => { try { return JSON.parse(localStorage.getItem(UITLEG_WEG) ?? "[]"); } catch { return []; } };
const uitlegWeg = (id: string) => wegLijst().includes(id);
const zetUitlegWeg = (id: string, weg: boolean) => { try { localStorage.setItem(UITLEG_WEG, JSON.stringify([...wegLijst().filter((x) => x !== id), ...(weg ? [id] : [])])); } catch { /* geen opslag: dan blijft de uitleg */ } };

function Overslaan({ id }: { id: string }) {
  const [weg, zetWeg] = useState(() => uitlegWeg(id));
  return <label className="overslaan"><input type="checkbox" checked={weg} onChange={(e) => { zetWeg(e.target.checked); zetUitlegWeg(id, e.target.checked); }} /> Sla deze uitleg voortaan over</label>;
}

export function DagScherm({ t, id }: { t: Thuis; id: string }) {
  const st = useStaat();
  const info = t.dagspellen.find((d) => d.id === id)!;
  const [stand, zetStand] = useState<DagStand | null>(null);
  const [zetten, zetZetten] = useState<Los[]>([]);
  const [gestart, zetGestart] = useState(() => info.status !== "open" || uitlegWeg(info.id));
  const [hulp, zetHulp] = useState(false);
  const [fout, zetFout] = useState<string | null>(null);
  const [poging, zetPoging] = useState(0);
  const [ijk, zetIjk] = useState(0); // klok van dit toestel toen de server zijn tijd gaf
  const [nu, zetNu] = useState(0);

  useEffect(() => {
    if (!gestart) return;
    let weg = false;
    zetFout(null);
    st.stuur<DagStand>(`dag/${id}/begin`).then((s) => {
      if (weg) return;
      zetZetten(s.zetten); zetIjk(Date.now()); zetNu(Date.now()); zetStand(s);
    }, (e) => { if (!weg) { if (e.status === 401) st.fout(e); else zetFout(e.message); } });
    return () => void (weg = true);
  }, [gestart, poging, id, st]);

  // Elke zet gaat naar de server. Zonder verbinding speel je door en proberen we het opnieuw.
  useEffect(() => {
    if (!stand || stand.klaar || zetten.length <= stand.zetten.length) return;
    let weg = false;
    (async () => {
      for (let wacht = 1500; !weg; wacht = Math.min(wacht * 2, 15000)) {
        try {
          const na = await st.stuur<DagStand>(`dag/${id}/zetten`, { dag: stand.dag, zetten });
          if (weg) return;
          zetStand(na.klaar ? na : { ...na, ms: stand.ms });
          if (na.klaar) st.ververs();
          return;
        } catch (e) {
          if (weg) return;
          if (e instanceof ApiFout && e.status >= 400 && e.status < 500) { st.fout(e); zetZetten(stand.zetten); return; }
          st.zeg("Geen verbinding, ik probeer het opnieuw.");
          await new Promise((k) => setTimeout(k, wacht));
        }
      }
    })();
    return () => void (weg = true);
  }, [zetten]); // eslint-disable-line react-hooks/exhaustive-deps
  const [wacht, zetWacht] = useState(false);
  const af = !!stand?.klaar && !wacht;
  const loopt = !!stand && !stand.klaar;
  // Pauze: vanzelf als je de app of het tabblad verlaat, of met de knop. Met de knop blijft de puzzel afgedekt tot je verdergaat.
  const [pauze, zetPauze] = useState<null | "vanzelf" | "knop">(null);
  useEffect(() => {
    if (!loopt || pauze) return;
    const k = setInterval(() => zetNu(Date.now()), 250);
    return () => clearInterval(k);
  }, [loopt, pauze]);
  const stil = (hoe: "vanzelf" | "knop") => {
    if (!stand || stand.klaar || pauze) return;
    zetStand({ ...stand, ms: stand.ms + Date.now() - ijk });
    zetPauze(hoe);
    st.seintje(`dag/${id}/pauze`, { dag: stand.dag });
  };
  const verder = () => {
    if (!stand) return;
    st.stuur<DagStand>(`dag/${id}/verder`, { dag: stand.dag }).then((s) => {
      zetStand((v) => (v ? { ...v, ms: s.ms } : v)); zetIjk(Date.now()); zetNu(Date.now()); zetPauze(null);
    }, (e) => st.fout(e));
  };
  const laatste = useRef({ stil, verder, pauze });
  laatste.current = { stil, verder, pauze };
  useEffect(() => {
    if (!loopt) return;
    const zicht = () => {
      const l = laatste.current;
      if (document.hidden) l.stil("vanzelf");
      else if (l.pauze === "vanzelf") l.verder();
    };
    document.addEventListener("visibilitychange", zicht);
    return () => document.removeEventListener("visibilitychange", zicht);
  }, [loopt]);
  // Wie de puzzel verlaat zonder hem af te maken, pauzeert ook. Bij het weer openen loopt de klok verder.
  useEffect(() => () => { if (laatste.current.pauze === null) laatste.current.stil("vanzelf"); }, []);

  useEffect(() => { if (af) document.querySelector(".schuif")?.scrollTo(0, 0); }, [af]);
  // Laat de tussenstand meelopen zolang je ernaar kijkt.
  useEffect(() => {
    if (!af) return;
    st.ververs();
    const k = setInterval(() => !document.hidden && st.ververs(), 30000);
    return () => clearInterval(k);
  }, [af, st]);
  const Toon = SPELLEN[id];
  return (
    <Blad titel={info.naam} rechts={<>{gestart && <button type="button" className="hulpknop" aria-label="Uitleg" onClick={() => zetHulp(true)}>?</button>}{loopt && !pauze && <button type="button" className="hulpknop" aria-label="Pauze" onClick={() => stil("knop")}><svg viewBox="0 0 24 24" width="15" height="15" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor" /><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor" /></svg></button>}{stand && <span className="klok">{duur(stand.klaar || pauze ? stand.ms : stand.ms + nu - ijk)}</span>}</>}>
      {hulp && <div className="hulpdim" onClick={() => zetHulp(false)}><div className="hulpvel" role="dialog" aria-label={`Zo speel je ${info.naam}`} onClick={(e) => e.stopPropagation()}>
        <Kop maat={24}>Zo speel je {info.naam}</Kop>
        <p style={{ fontSize: 16.5, lineHeight: 1.48, margin: "10px 0" }}>{UITLEG[info.id]}</p>
        <Klein>De klok loopt zolang je speelt. Ga je weg uit de app of druk je op pauze, dan staat hij stil.</Klein>
        {info.reeks > 0 && <Klein stijl={{ marginTop: 6 }}>Je hebt dit spel {mv(info.reeks, "dag", "dagen op rij")} opgelost.</Klein>}
        <Overslaan id={info.id} />
        <Knop op={() => zetHulp(false)} kleur={spelKleur(info.id)} stijl={{ marginTop: 14 }}>Verder spelen</Knop>
      </div></div>}
      {!gestart ? <Voorkant info={info} start={() => zetGestart(true)} /> : !stand ? <Laden fout={fout} opnieuw={() => zetPoging(poging + 1)} /> : (
        <Schuif>
          {af && <Uitslag t={t} info={info} s={stand} />}
          {pauze === "knop" ? <Gepauzeerd kleur={spelKleur(info.id)} verder={verder} /> : <Toon puzzel={stand.puzzel} zetten={zetten} klaar={stand.klaar} doe={(z) => !stand.klaar && zetZetten([...zetten, z])} zeg={(x) => st.zeg(x)} wacht={zetWacht} />}
          {MELDBAAR.includes(id) && <Meld id={id} dag={stand.dag} />}
        </Schuif>
      )}
    </Blad>
  );
}

const Gepauzeerd = ({ kleur, verder }: { kleur: string; verder: () => void }) => (
  <div className="gepauzeerd">
    <svg viewBox="0 0 24 24" width="40" height="40" aria-hidden><rect x="6" y="5" width="4" height="14" rx="1" fill={kleur} /><rect x="14" y="5" width="4" height="14" rx="1" fill={kleur} /></svg>
    <Kop maat={26} stijl={{ marginTop: 10 }}>Gepauzeerd</Kop>
    <p style={{ margin: "6px 0 18px", color: "var(--zacht)" }}>De klok staat stil en de puzzel is even weg.</p>
    <Knop kleur={kleur} op={verder}>Verder</Knop>
  </div>
);

// Geluiden komen uit grote collecties en zijn niet vooraf nagekeken. Wie iets ziet dat niet klopt, meldt het.
function Meld({ id, dag }: { id: string; dag: string }) {
  const st = useStaat();
  const [klaar, zetKlaar] = useState(false);
  return klaar ? <Klein stijl={{ marginTop: 16 }}>Gemeld, dank je. Na drie meldingen komt deze puzzel niet meer terug.</Klein>
    : <button type="button" className="meldknop" onClick={() => st.stuur(`dag/${id}/meld`, { dag }).then(() => zetKlaar(true), (e) => st.fout(e))}>Klopt er iets niet? Meld deze puzzel</button>;
}

const Voorkant = ({ info, start }: { info: DagInfo; start: () => void }) => (
  <Schuif>
    <div className="voorkant" style={{ background: spelKleur(info.id) }}><div className="plaat"><Patroon id={info.id} h={62} /></div><div className="naamband"><Kop maat={34} kleur="#fff">{info.naam}</Kop></div></div>
    <p style={{ fontSize: 17, lineHeight: 1.48, margin: "18px 0 12px" }}>{UITLEG[info.id]}</p>
    <Klein>De klok loopt zolang je speelt. Ga je weg uit de app of druk je op pauze, dan staat hij stil.</Klein>
    {info.reeks > 0 && <Klein stijl={{ marginTop: 6 }}>Je hebt dit spel {mv(info.reeks, "dag", "dagen op rij")} opgelost.</Klein>}
    <Knop op={start} kleur={spelKleur(info.id)} stijl={{ marginTop: 20 }}>Begin</Knop>
    <Overslaan id={info.id} />
  </Schuif>
);

function Uitslag({ t, info, s }: { t: Thuis; info: DagInfo; s: DagStand }) {
  const st = useStaat();
  return (
    <Kaart kleur={spelKleur(info.id)} stijl={{ marginBottom: 18 }}>
      <Kop maat={26}>{(TITEL[info.id] ?? ["Opgelost", "Niet gelukt"])[s.gewonnen ? 0 : 1]}</Kop>
      <div>{s.samenvatting}, in {duur(s.ms)}. {s.punten} punten.</div>
      {info.uitslagen.length > 1 && <div style={{ marginTop: 12 }}>{info.uitslagen.map((u, i) => (
        <div key={u.lid} className="rij midden regel"><b>{i + 1}</b><Gezicht lid={st.lid(u.lid)} maat={28} rand /><b style={{ flex: 1 }}>{u.lid === t.ik.id ? "Jij" : st.lid(u.lid).naam}</b><span>{u.gewonnen || MET_SCORE.includes(info.id) ? duur(u.ms) : "niet gelukt"}</span><b style={{ minWidth: 30, textAlign: "right" }}>{u.punten}</b></div>
      ))}</div>}
      <Knop icoon="deel" kleur="rgba(0,0,0,.24)" stijl={{ marginTop: 12 }} op={() => deel(st, `${info.naam} van ${Number(s.dag.slice(8))}-${Number(s.dag.slice(5, 7))}: ${s.samenvatting}, ${duur(s.ms)}\n${s.emoji}`)}>Deel zonder te verklappen</Knop>
    </Kaart>
  );
}

const BESTE: Kleur[] = ["goed", "plek", "fout"];
const beter = (a: Kleur | undefined, b: Kleur) => (a && BESTE.indexOf(a) < BESTE.indexOf(b) ? a : b);

// Het woord dat je aan het invullen bent. Een spatie is een leeg vakje. Gewoon typen vult van links naar rechts;
// wie wil, tikt een vakje aan (gekozen). Wissen haalt de letter weg die je het laatst typte.
type Invoer = { w: string; gekozen: number | null; volg: number[] };
const LEEG: Invoer = { w: "     ", gekozen: null, volg: [] };
const metLetter = (w: string, i: number, l: string) => w.slice(0, i) + l + w.slice(i + 1);
function typLetter(v: Invoer, l: string): Invoer {
  const i = v.gekozen ?? v.w.indexOf(" ");
  return i < 0 ? v : { w: metLetter(v.w, i, l), gekozen: null, volg: [...v.volg.filter((x) => x !== i), i] };
}
function wisLetter(v: Invoer): Invoer {
  const i = v.gekozen !== null && v.w[v.gekozen] !== " " ? v.gekozen : v.volg[v.volg.length - 1];
  return i === undefined ? v : { w: metLetter(v.w, i, " "), gekozen: v.gekozen === null ? null : i, volg: v.volg.filter((x) => x !== i) };
}

function Woordle(s: Spel) {
  const antwoord: string = s.puzzel.antwoord;
  const gokken: string[] = s.zetten;
  const [eerder] = useState(gokken.length); // deze rijen niet nog eens omdraaien
  const [v, zet] = useState(LEEG);
  const invoer = v.w;
  const af = s.klaar || gokken.includes(antwoord) || gokken.length >= 6;
  const enter = () => {
    if (invoer.includes(" ")) s.zeg("Een woord heeft vijf letters");
    else if (gokken.includes(invoer)) s.zeg("Dat woord heb je al geprobeerd");
    else if (!isWoord(invoer) && invoer !== antwoord) s.zeg(`${invoer.toUpperCase()} staat niet in de woordenlijst`);
    else { s.doe(invoer); zet(LEEG); }
  };
  const toets = (c: string) => (c === ">" ? enter() : zet((x) => (c === "<" ? wisLetter(x) : typLetter(x, c))));
  const nu = useRef(toets);
  nu.current = toets;
  useEffect(() => {
    if (af) return;
    const f = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const c = e.key === "Enter" ? ">" : e.key === "Backspace" ? "<" : /^[a-z]$/i.test(e.key) ? e.key.toLowerCase() : null;
      if (c) { e.preventDefault(); nu.current(c); }
    };
    addEventListener("keydown", f);
    return () => removeEventListener("keydown", f);
  }, [af]);
  const bekend: Record<string, Kleur> = {};
  gokken.forEach((g) => beoordeel(g, antwoord).forEach((k, i) => (bekend[g[i]] = beter(bekend[g[i]], k))));
  return (
    <>
      <div className="woordraster">
        {Array.from({ length: 6 }, (_, r) => {
          const gok = gokken[r];
          const kl = gok && beoordeel(gok, antwoord);
          return Array.from({ length: 5 }, (_, c) => {
            const l = gok?.[c] ?? (r === gokken.length ? invoer[c].trim() : undefined);
            if (!af && r === gokken.length) return <button type="button" key={`${r}${c}`} className={`vak ${l ? "vol" : ""} ${v.gekozen === c ? "hier" : ""}`} aria-label={`Vakje ${c + 1}, ${l || "leeg"}`} aria-pressed={v.gekozen === c} onClick={(e) => { e.currentTarget.blur(); zet({ ...v, gekozen: v.gekozen === c ? null : c }); }}>{l}</button>;
            return <div key={`${r}${c}${gok ? "k" : ""}`} className={`vak ${l ? "vol" : ""} ${kl ? kl[c] : ""} ${kl && r >= eerder ? "om" : ""}`} style={{ animationDelay: `${c * 170}ms` }} aria-label={l ? `${l}${kl ? `, ${{ goed: "goed", plek: "andere plek", fout: "fout" }[kl[c]]}` : ""}` : "leeg"}>{l}</div>;
          });
        })}
      </div>
      {af ? !gokken.includes(antwoord) && <p style={{ fontSize: 18 }}><b>Het woord was {antwoord.toUpperCase()}.</b></p> : (
        <div className="toetsen">{["qwertyuiop", "asdfghjkl", "<zxcvbnm>"].map((rij) => <div key={rij}>{[...rij].map((c) => (
          <button type="button" key={c} className={`${bekend[c] ?? ""} ${c === ">" ? "raad" : ""} ${c === "<" ? "wis" : ""} ${"<>".includes(c) ? "breed" : ""}`} aria-label={c === ">" ? "Raad" : c === "<" ? "Wis letter" : undefined} onClick={(e) => { e.currentTarget.blur(); toets(c); }}>{c === ">" ? "Raad" : c === "<" ? <Icoon n="wis" /> : c}</button>
        ))}</div>)}</div>
      )}
    </>
  );
}

type Groep = { titel: string; niveau: number; woorden: string[] };
function Verbanden(s: Spel) {
  const p: { groepen: Groep[]; tegels: string[]; valkuil: string } = s.puzzel;
  const [keuze, zetKeuze] = useState<string[]>([]);
  const [volgorde, zetVolgorde] = useState(p.tegels);
  const zelfde = (a: string[], b: string[]) => a.every((x) => b.includes(x));
  const gevonden = (s.zetten as string[][]).map((z) => p.groepen.find((g) => zelfde(z, g.woorden))).filter((g) => !!g);
  const fouten = s.zetten.length - gevonden.length;
  const af = s.klaar || gevonden.length === 4 || fouten >= 4;
  const balk = (g: Groep, gemist: boolean) => <div key={g.titel} className={`groep n${g.niveau}`}><b>{g.titel}{gemist && " (gemist)"}</b><span>{g.woorden.join(", ")}</span></div>;
  const controleer = () => {
    if ((s.zetten as string[][]).some((z) => zelfde(z, keuze))) return s.zeg("Deze vier heb je al geprobeerd");
    if (p.groepen.some((g) => zelfde(keuze, g.woorden))) zetKeuze([]);
    else s.zeg(p.groepen.some((g) => g.woorden.filter((w) => keuze.includes(w)).length === 3) ? "Bijna, eentje klopt niet" : "Dat is geen groep");
    s.doe(keuze);
  };
  return (
    <>
      <div className="groepen">{gevonden.map((g) => balk(g, false))}{af && p.groepen.filter((g) => !gevonden.includes(g)).map((g) => balk(g, true))}</div>
      {af ? <Klein stijl={{ marginTop: 14 }}>{p.valkuil}</Klein> : (
        <>
          <div className="tegels">{volgorde.filter((w) => !gevonden.some((g) => g.woorden.includes(w))).map((w) => (
            <button type="button" key={w} role="checkbox" aria-checked={keuze.includes(w)} onClick={() => zetKeuze(keuze.includes(w) ? keuze.filter((x) => x !== w) : keuze.length < 4 ? [...keuze, w] : keuze)}>
              <span style={{ fontSize: `min(15px, ${(92 / (Math.max(...w.split(" ").map((x) => x.length)) * 0.7)).toFixed(1)}cqw)` }}>{w}</span>
            </button>
          ))}</div>
          <div className="foutjes" aria-label={`Nog ${4 - fouten} fouten over`}><Klein>Fouten over</Klein>{[0, 1, 2, 3].map((i) => <i key={i} className={i < 4 - fouten ? "aan" : ""} />)}</div>
          <div className="rij midden"><IcoonKnop n="schud" naam="Schudden" op={() => zetVolgorde(schudden(volgorde))} /><IcoonKnop n="kruis" naam="Keuze wissen" aan={keuze.length > 0} op={() => zetKeuze([])} /><Knop kleur={spelKleur("verbanden")} aan={keuze.length === 4} op={controleer}>Controleer</Knop></div>
        </>
      )}
    </>
  );
}

type Streng = { woord: string; cellen: number[]; spangram: boolean };
const KOL = 6, RIJ = 8;
const buur = (a: number, b: number) => a !== b && Math.abs(Math.floor(a / KOL) - Math.floor(b / KOL)) <= 1 && Math.abs((a % KOL) - (b % KOL)) <= 1;
function Strengen(s: Spel) {
  const p: { hint: string; letters: string[]; woorden: Streng[] } = s.puzzel;
  const zetten: { t: string; w: string }[] = s.zetten;
  const gevonden = zetten.filter((z) => z.t === "w").map((z) => z.w);
  const extra = zetten.filter((z) => z.t === "x").map((z) => z.w);
  const [keuze, zetKeuze] = useState<number[]>([]);
  const sleep = useRef<{ sel: number[]; gesleept: boolean } | null>(null);
  const af = s.klaar || gevonden.length === p.woorden.length;
  // Hints volgen uit de zetten: de eerste wijst een woord aan, de tweede op hetzelfde woord toont de volgorde.
  let hint: Streng | undefined, volgorde = false;
  const tot: string[] = [];
  for (const z of zetten) {
    if (z.t === "w") { tot.push(z.w); if (z.w === hint?.woord) { hint = undefined; volgorde = false; } }
    if (z.t === "h") {
      if (hint) volgorde = true;
      else { const open = p.woorden.filter((w) => !tot.includes(w.woord)); hint = open.find((w) => !w.spangram) ?? open[0]; }
    }
  }
  const tegoed = Math.floor(extra.length / 3) - zetten.filter((z) => z.t === "h").length;
  const dien = (sel: number[]) => {
    zetKeuze([]);
    const w = sel.map((i) => p.letters[i]).join("");
    const raak = p.woorden.find((x) => x.woord === w);
    // Een themawoord mag korter zijn.
    if (sel.length < 4 && !raak) { if (sel.length > 1) s.zeg("Een woord heeft minstens vier letters"); return; }
    if (gevonden.includes(w) || extra.includes(w)) s.zeg("Die had je al");
    else if (raak) { s.zeg(raak.spangram ? "Spangram!" : "Themawoord!"); s.doe({ t: "w", w }); }
    else if (!isWoord(w)) s.zeg("Geen woord uit de lijst");
    else { s.zeg(extra.length % 3 === 2 ? "Geen themawoord, maar je hebt een hint verdiend" : `Geen themawoord. Nog ${2 - (extra.length % 3)} voor een hint`); s.doe({ t: "x", w }); }
  };
  const vak = (e: Wijs, ruim: boolean) => {
    const r = e.currentTarget.getBoundingClientRect(), c = r.width / KOL;
    const x = (e.clientX - r.left) / c, y = (e.clientY - r.top) / c;
    const k = Math.floor(x), q = Math.floor(y);
    if (k < 0 || q < 0 || k >= KOL || q >= RIJ) return null;
    // Bij slepen telt alleen het midden van een vak, dan lukt schuin ook.
    return ruim || Math.hypot(x - k - 0.5, y - q - 0.5) < 0.42 ? q * KOL + k : null;
  };
  const neer = (e: Wijs<HTMLDivElement>) => {
    const b = af || !e.isPrimary ? null : vak(e, true);
    if (b === null) return;
    if (keuze.length >= 3 && keuze[keuze.length - 1] === b) return dien(keuze);
    e.currentTarget.setPointerCapture(e.pointerId);
    const sel = keuze.length && !keuze.includes(b) && buur(keuze[keuze.length - 1], b) ? [...keuze, b] : keuze.length >= 2 && keuze[keuze.length - 2] === b ? keuze.slice(0, -1) : [b];
    sleep.current = { sel, gesleept: false };
    zetKeuze(sel);
  };
  const beweeg = (e: Wijs<HTMLDivElement>) => {
    const d = sleep.current, i = d && vak(e, false);
    if (!d || i === null) return;
    const l = d.sel[d.sel.length - 1];
    if (i === l) return;
    if (d.sel.length >= 2 && d.sel[d.sel.length - 2] === i) d.sel = d.sel.slice(0, -1);
    else if (!d.sel.includes(i!) && buur(l, i!)) d.sel = [...d.sel, i!];
    else return;
    d.gesleept = true;
    zetKeuze(d.sel);
  };
  const los = () => { const d = sleep.current; sleep.current = null; if (d?.gesleept) dien(d.sel); };
  const m = (i: number) => [(i % KOL) + 0.5, Math.floor(i / KOL) + 0.5];
  const streng = (cellen: number[], kleur: string, k: string) => <g key={k} style={{ color: kleur }}><polyline points={cellen.map((i) => m(i).join()).join(" ")} fill="none" stroke="currentColor" strokeWidth={0.2} strokeLinecap="round" strokeLinejoin="round" />{cellen.map((i) => <circle key={i} cx={m(i)[0]} cy={m(i)[1]} r={0.4} fill="currentColor" />)}</g>;
  const bezet = new Set([...keuze, ...p.woorden.filter((w) => af || gevonden.includes(w.woord)).flatMap((w) => w.cellen)]);
  return (
    <div className="strengen">
      <Klein>Thema</Klein><Kop maat={23}>{p.hint}</Kop><Klein>{gevonden.length} van {p.woorden.length} woorden gevonden</Klein>
      <div className="gekozen" aria-live="polite">{keuze.map((i) => p.letters[i]).join("")}&nbsp;</div>
      <div className="raster" data-raster onPointerDown={neer} onPointerMove={beweeg} onPointerUp={los} onPointerCancel={() => { sleep.current = null; zetKeuze([]); }}>
        <svg viewBox={`0 0 ${KOL} ${RIJ}`}>
          {p.woorden.filter((w) => af || gevonden.includes(w.woord)).map((w) => streng(w.cellen, w.spangram ? "#E0A614" : "#23875A", w.woord))}
          {hint && !af && hint.cellen.map((i) => <circle key={i} cx={m(i)[0]} cy={m(i)[1]} r={0.4} fill="none" stroke="#23875A" strokeWidth={0.05} />)}
          {streng(keuze, "var(--sleep)", "keuze")}
        </svg>
        {p.letters.map((l, i) => <span key={i} className={bezet.has(i) ? "bezet" : ""}>{l}{volgorde && !af && hint!.cellen.includes(i) && <i>{hint!.cellen.indexOf(i) + 1}</i>}</span>)}
      </div>
      {!af && <div className="rij" style={{ marginTop: 12 }}>
        <Knop vol={false} icoon="idee" aan={tegoed > 0 && !(hint && volgorde)} op={() => s.doe({ t: "h" })}>{hint && !volgorde && tegoed > 0 ? "Toon volgorde" : tegoed > 0 ? `Hint (${tegoed})` : `Hint ${extra.length % 3}/3`}</Knop>
        <Knop kleur={spelKleur("strengen")} aan={keuze.length >= 3} op={() => dien(keuze)}>Invoeren</Knop>
      </div>}
    </div>
  );
}

type Optie = { naam: string; toon: string };
function Top5(s: Spel) {
  const p: { thema: string; vraag: string; maat: string; top: Optie[]; buiten: Optie[]; bronnen: { naam: string; url: string }[]; opties: string[] } = s.puzzel;
  const juist = useMemo(() => p.top.map((o) => o.naam), [p]);
  const pogingen: string[][] = s.zetten;
  const laatste = pogingen[pogingen.length - 1];
  const kleur = (n: string, i: number): Kleur => (juist[i] === n ? "goed" : juist.includes(n) ? "plek" : "fout");
  const groen = () => juist.map((j, i) => (laatste?.[i] === j ? j : null));
  const [gok, zet] = useState<(string | null)[]>(groen);
  useEffect(() => zet(groen()), [pogingen.length]); // eslint-disable-line react-hooks/exhaustive-deps
  const af = s.klaar || pogingen.length >= 5 || !!laatste?.every((n, i) => n === juist[i]);
  const bekend: Record<string, Kleur> = {};
  pogingen.forEach((g) => g.forEach((n, i) => (bekend[n] = beter(bekend[n], kleur(n, i)))));
  const met = (f: (g: (string | null)[]) => void) => { const g = gok.slice(); f(g); zet(g); };
  return (
    <>
      <Pil achter="var(--top5)" voor="#fff">{p.thema}</Pil>
      <Kop maat={22} stijl={{ marginTop: 8 }}>{p.vraag}</Kop>
      <Klein stijl={{ marginBottom: 14 }}>Gemeten in {p.maat}.</Klein>
      {af && <>
        <Kaart stijl={{ padding: 14 }}>
          {p.top.map((o, i) => <div key={o.naam} className="rij regel"><b style={{ width: 18, color: "var(--top5)" }}>{i + 1}</b><b style={{ flex: 1 }}>{o.naam}</b><span>{o.toon}</span></div>)}
          <Klein stijl={{ marginTop: 8 }}>Buiten de top 5</Klein>
          {p.buiten.map((o) => <div key={o.naam} className="rij regel klein"><span style={{ flex: 1 }}>{o.naam}</span><span>{o.toon}</span></div>)}
        </Kaart>
        <div style={{ margin: "8px 0 14px" }}>{p.bronnen.slice(0, 3).map((b) => <a key={b.url} className="bron" href={b.url} target="_blank" rel="noreferrer">Bron: {b.naam}</a>)}</div>
      </>}
      {pogingen.map((g, k) => <div key={k} className="poging">{g.map((n, i) => <span key={n} className={kleur(n, i)} lang="nl">{n}</span>)}</div>)}
      {!af && <>
        <div className="plekken">{gok.map((n, i) => (
          <div key={i} className={n ? "vol" : ""}><Kop maat={20} kleur="var(--top5)" stijl={{ width: 26 }}>{i + 1}</Kop><span className="naam">{n ?? "Kies hieronder"}</span>
            {n && <><IcoonKnop smal n="op" naam="Omhoog" aan={i > 0} op={() => met((g) => ([g[i], g[i - 1]] = [g[i - 1], g[i]]))} /><IcoonKnop smal n="af" naam="Omlaag" aan={i < 4} op={() => met((g) => ([g[i], g[i + 1]] = [g[i + 1], g[i]]))} /><IcoonKnop smal n="kruis" naam="Weghalen" op={() => met((g) => (g[i] = null))} /></>}</div>
        ))}</div>
        <div className="opties">{p.opties.filter((n) => !gok.includes(n)).map((n) => <button type="button" key={n} className={bekend[n] ?? ""} onClick={() => { const v = gok.indexOf(null); if (v < 0) s.zeg("Alle vijf plekken zijn gevuld"); else met((g) => (g[v] = n)); }}>{n}</button>)}</div>
        <Knop kleur={spelKleur("top5")} aan={!gok.includes(null)} op={() => (pogingen.some((g) => g.every((n, i) => n === gok[i])) ? s.zeg("Deze volgorde heb je al geprobeerd") : s.doe(gok))}>Controleer ({5 - pogingen.length} over)</Knop>
      </>}
    </>
  );
}
