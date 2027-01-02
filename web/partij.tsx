"use client";
import { PointerEvent as Wijs, useEffect, useMemo, useRef, useState } from "react";
import { berekenLeg, N, Tegel, vakSoort, WAARDE } from "@/lib/spellen/scrabble-regels";
import { Bordspel } from "./bord";
import { EindUitslag } from "./eind";
import { Krabbel } from "./krabbel";
import { isWoord, Los, mv, opsomming, Partij, schudden, Thuis, useStaat } from "./staat";
import { Blad, DoosTegel, Gezicht, Icoon, IcoonKnop, Kaart, Klein, Knop, Kop, Laden, Pil, Schuif, spelKleur, Venster } from "./ui";
import { Zeeslag } from "./zeeslag";
import { Kamertje, Letterbak } from "./nieuwespellen";

export type Duel = { t: Thuis; p: Partij; zet: (z: object) => Promise<Partij | null> };

export function PartijScherm({ t, id, spel }: { t: Thuis; id: number; spel: string }) {
  const st = useStaat();
  const [p, zetP] = useState<Partij | null>(null);
  const [fout, zetFout] = useState<string | null>(null);
  const [poging, zetPoging] = useState(0);
  const nu = useRef<Partij | null>(null);
  const neem = (n: Partij) => { if (n.versie >= (nu.current?.versie ?? 0)) { nu.current = n; zetP(n); } };
  // Wie het einde hier ziet, hoeft de uitslag niet nog eens in een venster te krijgen (de server weet het al).
  useEffect(() => {
    if (p?.klaar && st.thuis?.partijen.some((x) => x.id === id && x.nieuweUitslag)) {
      st.thuis = { ...st.thuis, partijen: st.thuis.partijen.map((x) => (x.id === id ? { ...x, nieuweUitslag: false } : x)) };
      st.meld();
    }
  }, [p?.klaar, t, id, st]);
  // Zolang je op de ander wacht, kijken we af en toe of er iets veranderd is.
  useEffect(() => {
    let weg = false;
    const kijk = async () => {
      const q = nu.current;
      // Bij Krabbel kan er ook iets bijkomen terwijl jij zelf nog wat te doen hebt.
      if (q && (q.klaar || (spel !== "krabbel" && q.aanZet.includes(t.ik.id)) || document.hidden)) return;
      try {
        const n = await st.haal<Partij & { gelijk?: true }>(`partijen/${id}${q ? `?versie=${q.versie}` : ""}`);
        if (!weg) { if (!n.gelijk) neem(n); zetFout(null); }
      } catch (e) {
        if (weg) return;
        if ((e as Los).status === 401) st.fout(e);
        else if (!nu.current) zetFout((e as Error).message);
      }
    };
    kijk();
    const k = setInterval(kijk, 7000);
    document.addEventListener("visibilitychange", kijk);
    return () => { weg = true; clearInterval(k); document.removeEventListener("visibilitychange", kijk); };
  }, [id, poging, st]); // eslint-disable-line react-hooks/exhaustive-deps
  const zet = async (z: object) => {
    try {
      const n = await st.stuur<Partij>(`partijen/${id}/zet`, { zet: z });
      neem(n);
      return n;
    } catch (e) {
      st.fout(e);
      if ((e as Los).status === 410) { st.terug(); st.ververs(); } // geweigerd
      return null;
    }
  };
  if (!p) return <Blad titel={t.duels.find((d) => d.id === spel)?.naam ?? spel}><Laden fout={fout} opnieuw={() => { zetFout(null); zetPoging(poging + 1); }} /></Blad>;
  const Toon = DUELS[spel];
  return <Toon t={t} p={p} zet={zet} />;
}

const DUELS: Record<string, (d: Duel) => React.ReactNode> = { scrabble: Scrabble, quiz: Quiz, krabbel: Krabbel, zeeslag: Zeeslag, schaken: Bordspel, dammen: Bordspel, kamertje: Kamertje, letterbak: Letterbak };

// ---------- Quiz

type Vraag = { tekst: string; categorie: string; opties: string[]; restMs: number };
type QuizBeeld = {
  nr: number; totaal: number; tijdMs: number; punten: number; vraag: Vraag | null; vorige: { keuze: number; juist: number; punten: number; weetje: string | null } | null;
  spelers: { id: number; beantwoord: number }[]; overzicht: { vraag: string; opties: string[]; juist: number; weetje: string | null; keuzes: number[] }[] | null;
};
function Quiz({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: QuizBeeld = p.beeld;
  const kleur = spelKleur("quiz");
  // Na een antwoord blijft de vraag staan tot je doorgaat.
  const [v, zetV] = useState<Vraag | null>(b.vraag);
  const [eind, zetEind] = useState(() => Date.now() + (b.vraag?.restMs ?? 0));
  const [keuze, zetKeuze] = useState<number | null>(null);
  const [bezig, zetBezig] = useState(false);
  const [rest, zetRest] = useState(b.vraag?.restMs ?? 0);
  const onthuld = !!v && !b.vraag && !!b.vorige && keuze !== null;

  const volgende = async () => {
    zetBezig(true);
    const n = await zet({ soort: "volgende" });
    zetBezig(false);
    if (!n) return;
    const w = (n.beeld as QuizBeeld).vraag;
    zetKeuze(null); zetV(w); zetEind(Date.now() + (w?.restMs ?? 0)); zetRest(w?.restMs ?? 0);
    document.querySelector(".schuif")?.scrollTo(0, 0);
  };
  const antwoord = async (i: number) => {
    if (keuze !== null) return;
    zetKeuze(i);
    const n = await zet({ soort: "antwoord", nr: b.nr, keuze: i });
    if (!n) zetKeuze(null);
    else if (n.klaar) st.ververs();
  };
  const nu = useRef(antwoord);
  nu.current = antwoord;
  useEffect(() => {
    if (!v || keuze !== null) return;
    const k = setInterval(() => {
      const r = Math.max(0, eind - Date.now());
      zetRest(r);
      if (!r) { clearInterval(k); nu.current(-1); }
    }, 60);
    return () => clearInterval(k);
  }, [v, keuze, eind]);

  return (
    <Blad titel="Quiz" rechts={v && <span className="klok">{b.punten} punten</span>}><Schuif>
      {!v ? (b.overzicht ? <Overzicht t={t} p={p} b={b} /> : (
        <>
          <div className="voorkant" style={{ background: kleur, aspectRatio: "2" }}><DoosTegel id="quiz" h={50} /></div>
          <Kop maat={25} stijl={{ marginTop: 16 }}>{b.nr === 0 ? "Tien vragen, twintig seconden per vraag" : `Je was bij vraag ${b.nr + 1}`}</Kop>
          <Klein stijl={{ margin: "6px 0 18px" }}>Tegen {opsomming(b.spelers.filter((x) => x.id !== t.ik.id).map((x) => st.lid(x.id).naam))}. Een vraag die eenmaal openstaat, telt door.</Klein>
          <Knop kleur={kleur} aan={!bezig} op={volgende}>{b.nr === 0 ? "Begin" : "Ga verder"}</Knop>
        </>
      )) : (
        <>
          <div className="rij midden"><Pil achter={kleur} voor="#fff">{v.categorie}</Pil><Klein stijl={{ marginLeft: "auto" }}>Vraag {onthuld ? b.nr : b.nr + 1} van {b.totaal}</Klein></div>
          <div className="tijd"><i style={{ width: `${(100 * rest) / b.tijdMs}%`, background: rest < 5000 ? "var(--scrabble)" : kleur }} /></div>
          <Kop maat={25}>{v.tekst}</Kop>
          <div className="antwoorden">{v.opties.map((o, i) => {
            const goed = onthuld && i === b.vorige!.juist, mis = onthuld && i === keuze && !goed;
            return <button type="button" key={i} disabled={keuze !== null} className={`${goed ? "goed" : ""} ${mis ? "mis" : ""} ${keuze === i ? "mijn" : ""}`} onClick={() => antwoord(i)}><span>{o}</span>{goed && <Icoon n="vink" titel="goed" />}{mis && <Icoon n="kruis" titel="fout" />}</button>;
          })}</div>
          {onthuld && <>
            <b style={{ fontSize: 18 }}>{b.vorige!.keuze === b.vorige!.juist ? `Goed, ${b.vorige!.punten} punten` : keuze === -1 ? "De tijd is om" : "Helaas"}</b>
            {b.vorige!.weetje && <Klein>{b.vorige!.weetje}</Klein>}
            <Knop kleur={kleur} aan={!bezig} stijl={{ marginTop: 14 }} op={() => (b.overzicht ? zetV(null) : volgende())}>{b.overzicht ? "Bekijk je resultaat" : "Volgende vraag"}</Knop>
          </>}
        </>
      )}
    </Schuif></Blad>
  );
}
function Overzicht({ t, p, b }: { t: Thuis; p: Partij; b: QuizBeeld }) {
  const st = useStaat();
  return (
    <>
      {p.klaar ? <EindUitslag t={t} p={p} /> : <><Kop maat={27}>Jij hebt {b.punten} punten</Kop><Klein stijl={{ marginBottom: 14 }}>Nog niet klaar: {opsomming(b.spelers.filter((x) => x.beantwoord < b.totaal).map((x) => st.lid(x.id).naam))}.</Klein></>}
      <div className="lijst">{b.overzicht!.map((q, i) => (
        <Kaart key={i} stijl={{ padding: 13 }}>
          <b>{i + 1}. {q.vraag}</b><div className="juist">{q.opties[q.juist]}</div>{q.weetje && <Klein>{q.weetje}</Klein>}
          <div className="rij" style={{ marginTop: 7, gap: 12 }}>{b.spelers.map((x, k) => q.keuzes[k] !== -2 && <span key={x.id} className="rij midden" style={{ gap: 3 }}><Gezicht lid={st.lid(x.id)} maat={24} /><Icoon n={q.keuzes[k] === q.juist ? "vink" : "kruis"} titel={q.keuzes[k] === q.juist ? "goed" : "fout"} kleur={q.keuzes[k] === q.juist ? "var(--goed)" : "var(--scrabble)"} /></span>)}</div>
        </Kaart>
      ))}</div>
    </>
  );
}

// ---------- Scrabble

type Beurt = { speler: number; soort: string; woorden: string[]; punten: number; cellen: number[] };
type Bord = { indeling?: number; spelers: number[]; bord: string[]; rek: string[]; zak: number; scores: number[]; gestopt: number[]; beurt: number | null; historie: Beurt[] };
const VAKTEKST: Record<string, string> = { W: "3W", w: "2W", L: "3L", l: "2L" };

const Steen = ({ l, aan }: { l: string; aan?: boolean }) => <span className={`steen ${aan ? "nieuw" : ""}`}>{l !== "_" && <>{l}<small>{WAARDE[l]}</small></>}</span>;

function Scrabble({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: Bord = p.beeld;
  const ik = t.ik.id;
  // Elke steen heeft een vast nummer, zodat dubbele letters uit elkaar te houden zijn.
  const [rek, zetRek] = useState(() => b.rek.map((l, nr) => ({ nr, l })));
  const [gelegd, zetGelegd] = useState<Map<number, Tegel>>(new Map());
  const [gekozen, kies] = useState<number | null>(null);
  const [blanco, zetBlanco] = useState<{ nr: number; i: number } | null>(null);
  const [ruilen, zetRuilen] = useState<number[] | null>(null);
  const [vraag, zetVraag] = useState<"pas" | "stop" | null>(null);
  const [verloop, zetVerloop] = useState(false);
  const [bezig, zetBezig] = useState(false);
  const [groot, zetGroot] = useState(false);
  const [sleep, zetSleep] = useState<{ nr: number; x: number; y: number; til: number; boven: number | null } | null>(null);
  const begin = useRef<{ nr: number; x: number; y: number; los: boolean } | null>(null);
  const raam = useRef<HTMLDivElement>(null), rekVak = useRef<HTMLDivElement>(null), vorigeTik = useRef({ i: -1, om: 0 });

  // Nieuw rek of nieuw bord van de server: begin met schone lei.
  const sleutel = b.rek.join("") + "|" + b.bord.join(",");
  const [vorige, zetVorige] = useState(sleutel);
  if (vorige !== sleutel) {
    zetVorige(sleutel);
    if (vorige.split("|")[0] !== b.rek.join("")) zetRek(b.rek.map((l, nr) => ({ nr, l })));
    zetGelegd(new Map()); kies(null); zetRuilen(null); zetBlanco(null);
  }

  const letter = (nr: number) => rek.find((r) => r.nr === nr)!.l;
  const leg = (nr: number, i: number) => {
    if (b.bord[i] || [...gelegd].some(([n, x]) => x.i === i && n !== nr)) return;
    kies(null);
    if (letter(nr) === "_") zetBlanco({ nr, i });
    else zetGelegd(new Map(gelegd).set(nr, { i, letter: letter(nr), blanco: false }));
  };
  const haalWeg = (nr: number) => { const m = new Map(gelegd); m.delete(nr); zetGelegd(m); };
  const stuur = async (z: object) => {
    zetBezig(true);
    if (await zet(z)) st.ververs();
    zetBezig(false);
  };
  const telling = useMemo(() => {
    if (!gelegd.size) return null;
    try {
      return { ...berekenLeg(b.bord, [...gelegd.values()], b.indeling ?? 1), fout: null };
    } catch (e) {
      return { woorden: [], punten: 0, fout: (e as Error).message.replace(/\.$/, "") };
    }
  }, [gelegd, b.bord]);
  const mis = telling?.woorden.find((w) => !isWoord(w.woord))?.woord;
  const mijnBeurt = p.aanZet.includes(ik);
  const tekst = !mijnBeurt ? `Wacht op ${st.lid(b.beurt ?? 0).naam}` : !telling ? "" : telling.fout ?? (mis ? `${mis} staat niet in de lijst` : `Leg ${telling.woorden[0].woord}, ${mv(telling.punten, "punt", "punten")}`);

  const opRek = (y: number) => y >= rekVak.current!.getBoundingClientRect().top;
  // Het vakje onder de zwevende steen. Is dat bezet, dan het dichtstbijzijnde vrije vakje ernaast.
  const doelVak = (nr: number, x: number, y: number, til: number) => {
    if (opRek(y)) return null;
    const v = raam.current!.getBoundingClientRect(), q = raam.current!.firstElementChild!.getBoundingClientRect(), cel = q.width / N, rand = groot ? 0 : cel * 0.6;
    y -= til;
    if (x < v.left - rand || x > v.right + rand || y < v.top - rand || y > v.bottom + rand) return null;
    const bezet = new Set([...gelegd].filter(([n]) => n !== nr).map(([, t]) => t.i));
    let best: number | null = null, ver = cel * 1.15;
    for (let i = 0; i < N * N; i++) {
      const d = Math.hypot(q.left + ((i % N) + 0.5) * cel - x, q.top + (Math.floor(i / N) + 0.5) * cel - y);
      if (d < ver && !b.bord[i] && !bezet.has(i)) { best = i; ver = d; }
    }
    return best;
  };
  const neer = (e: Wijs<HTMLButtonElement>, nr: number) => {
    if (!e.isPrimary || ruilen) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    begin.current = { nr, x: e.clientX, y: e.clientY, los: false };
  };
  const beweeg = (e: Wijs) => {
    const s = begin.current;
    if (!s || (!s.los && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 7)) return;
    s.los = true;
    const til = e.pointerType === "mouse" ? 0 : 44; // boven je vinger, zodat je de steen ziet
    zetSleep({ nr: s.nr, x: e.clientX, y: e.clientY, til, boven: doelVak(s.nr, e.clientX, e.clientY, til) });
  };
  const op = (e: Wijs) => {
    const s = begin.current;
    if (s?.los && sleep) {
      const i = doelVak(s.nr, e.clientX, e.clientY, sleep.til);
      kies(null);
      if (i !== null) leg(s.nr, i);
      else {
        haalWeg(s.nr);
        if (opRek(e.clientY)) {
          const v = rekVak.current!.getBoundingClientRect(), k = Math.min(rek.length - 1, Math.max(0, Math.floor(((e.clientX - v.left) / v.width) * 7)));
          const m = rek.filter((x) => x.nr !== s.nr);
          m.splice(k, 0, rek.find((x) => x.nr === s.nr)!);
          zetRek(m);
        }
      }
      setTimeout(() => (begin.current = null)); // de klik die hierop volgt telt niet
    } else begin.current = null;
    zetSleep(null);
  };
  const breekAf = () => { begin.current = null; zetSleep(null); };
  // Sleep je op een vergroot bord naar de rand, dan schuift het bord mee.
  const sleepNu = useRef(sleep);
  sleepNu.current = sleep;
  useEffect(() => {
    if (!sleep || !groot) return;
    const k = setInterval(() => {
      const s = sleepNu.current, v = raam.current?.getBoundingClientRect();
      if (!s || !v || opRek(s.y)) return;
      const rand = v.width * 0.09, kant = (x: number, a: number, z: number) => (x < a + rand ? -6 : x > z - rand ? 6 : 0);
      raam.current!.scrollBy(kant(s.x, v.left, v.right), kant(s.y - s.til, v.top, v.bottom));
      const boven = doelVak(s.nr, s.x, s.y, s.til);
      if (boven !== s.boven) zetSleep({ ...s, boven });
    }, 16);
    return () => clearInterval(k);
  }, [!sleep, groot, gelegd]); // eslint-disable-line react-hooks/exhaustive-deps
  const wissel = (i: number) => {
    zetGroot(!groot);
    if (!groot) requestAnimationFrame(() => requestAnimationFrame(() => {
      const r = raam.current!, c = r.scrollWidth / N;
      r.scrollTo(((i % N) + 0.5) * c - r.clientWidth / 2, (Math.floor(i / N) + 0.5) * c - r.clientHeight / 2);
    }));
  };
  const tikBord = (i: number) => {
    if (begin.current?.los) return;
    const n = nieuw.get(i), v = vorigeTik.current;
    vorigeTik.current = { i: -1, om: 0 };
    if (n) haalWeg(n.nr);
    else if (gekozen !== null) leg(gekozen, i);
    else if (v.i >= 0 && Date.now() - v.om < 350) wissel(i); // twee tikken op een leeg vakje
    else vorigeTik.current = { i, om: Date.now() };
  };
  const tikRek = (nr: number) => {
    if (begin.current?.los) return;
    if (ruilen) zetRuilen(ruilen.includes(nr) ? ruilen.filter((x) => x !== nr) : [...ruilen, nr]);
    else kies(gekozen === nr ? null : nr);
  };

  const laatste = [...b.historie].reverse().find((h) => h.soort === "leg")?.cellen ?? [];
  const zweeft = sleep ? gelegd.get(sleep.nr)?.letter ?? letter(sleep.nr).replace("_", "") : "";
  const nieuw = new Map([...gelegd].map(([nr, x]) => [x.i, { nr, ...x }]));
  const regel = (h: Beurt) => {
    const wie = h.speler === ik ? "Jij" : st.lid(h.speler).naam;
    if (h.soort === "leg") return `${wie}: ${h.woorden.join(", ")}, ${h.punten} punten`;
    if (h.soort === "ruil") return `${wie}: ${h.woorden[0]} ${h.woorden[0] === "1" ? "letter" : "letters"} geruild`;
    if (h.soort === "pas") return `${wie}: gepast`;
    if (h.soort === "stop") return `${wie}: gestopt`;
    return h.punten > 0 ? `${wie}: ${h.punten} punten erbij voor de letters van anderen` : `${wie}: ${h.punten} voor overgebleven letters`;
  };
  return (
    <Blad titel="Woordbouwer" rechts={<><IcoonKnop n="loep" naam={groot ? "Hele bord" : "Vergroot"} op={() => wissel(112)} />{!p.klaar && !b.gestopt.includes(ik) && <IcoonKnop n="meer" naam="Stoppen met deze partij" op={() => zetVraag("stop")} />}</>}>
      <div className="scores">{b.spelers.map((id, i) => <div key={id} className={b.beurt === id ? "aan" : ""}>{b.spelers.length < 4 && <Gezicht lid={st.lid(id)} maat={26} rand={b.beurt === id} />}<span>{id === ik ? "Jij" : st.lid(id).naam}</span><b>{b.scores[i]}</b></div>)}</div>
      <div className="speelveld">
        <div ref={raam} className={`bordraam ${groot ? "groot" : ""}`}>
          <div className="bord">{b.bord.map((vast, i) => {
            const boven = sleep?.boven === i, w = nieuw.get(i), n = w && w.nr !== sleep?.nr ? w : undefined, l = n?.letter ?? vast.toUpperCase(), bl = n?.blanco ?? (!!vast && vast !== vast.toUpperCase());
            const s = vakSoort(i, b.indeling ?? 1);
            return (
              <button type="button" key={i} data-i={i} tabIndex={vast && !n ? -1 : 0} aria-label={`rij ${Math.floor(i / N) + 1}, kolom ${(i % N) + 1}${l ? `, ${l}` : ""}`}
                className={`${l ? "steen" : s === "." ? "" : `v${s}`} ${n ? "nieuw" : ""} ${bl ? "blanco" : ""} ${!n && laatste.includes(i) ? "laatste" : ""} ${boven ? "steen nieuw boven" : ""}`} onPointerDown={(e) => n && neer(e, n.nr)} onPointerMove={beweeg} onPointerUp={op} onPointerCancel={breekAf}
                onClick={() => tikBord(i)}>
                {boven ? <span>{zweeft}</span> : l ? <>{l}{!bl && <small>{WAARDE[l]}</small>}</> : i === 112 ? <em>★</em> : VAKTEKST[s]}
              </button>
            );
          })}</div>
        </div>
      </div>
      <button type="button" className="laatstezet" aria-label="Alle zetten" onClick={() => zetVerloop(true)}><span>{b.historie.length ? regel(b.historie[b.historie.length - 1]) : "Begin over de ster in het midden"}</span><Klein>{b.zak} in de zak</Klein><Icoon n="op" maat={18} /></button>
      <div className="rekvoet"><div>
        {p.klaar ? <EindUitslag t={t} p={p} /> : b.gestopt.includes(ik) ? <Klein>Je bent gestopt met deze partij.</Klein> : <>
          <div className="rek" ref={rekVak}>{rek.map(({ nr, l }) => {
            const weg = gelegd.has(nr) || sleep?.nr === nr, aan = gekozen === nr || !!ruilen?.includes(nr);
            return <button type="button" key={nr} className={aan ? "aan" : ""} aria-label={weg ? "Leeg vak" : l === "_" ? "Blanco" : `Letter ${l}`} aria-pressed={aan} onPointerDown={(e) => !gelegd.has(nr) && neer(e, nr)} onPointerMove={beweeg} onPointerUp={op} onPointerCancel={breekAf} onClick={() => !gelegd.has(nr) && tikRek(nr)}>{!weg && <Steen l={l} aan={aan} />}</button>;
          })}</div>
          {ruilen ? <div className="rij"><Knop vol={false} op={() => zetRuilen(null)}>Toch niet</Knop><Knop kleur={spelKleur("scrabble")} aan={ruilen.length > 0 && !bezig} op={() => { stuur({ soort: "ruil", letters: ruilen.map(letter) }); zetRuilen(null); }}>Ruil {ruilen.length}</Knop></div> : mijnBeurt && !gelegd.size ? <div className="acties">
            <button type="button" onClick={() => zetVraag("pas")}><Icoon n="pas" maat={20} />Pas</button>
            <button type="button" onClick={() => zetRek(schudden(rek))}><Icoon n="schud" maat={20} />Schud</button>
            <button type="button" disabled={b.zak < 7} onClick={() => { kies(null); zetRuilen([]); }}><Icoon n="ruil" maat={20} />Ruil</button>
          </div> : (
            <div className="rij midden" style={{ gap: 4 }}>{gelegd.size ? <IcoonKnop n="neer" naam="Letters terug" op={() => zetGelegd(new Map())} /> : <IcoonKnop n="schud" naam="Schud je letters" op={() => zetRek(schudden(rek))} />}
              <Knop kleur={spelKleur("scrabble")} aan={mijnBeurt && !!telling && !telling.fout && !mis && !bezig} op={() => stuur({ soort: "leg", tegels: [...gelegd.values()] })}>{tekst}</Knop></div>
          )}
        </>}
      </div></div>
      {sleep && sleep.boven === null && <div className="zweef" style={{ left: sleep.x, top: sleep.y - sleep.til }}><Steen l={zweeft || "_"} aan /></div>}
      {verloop && <Venster titel="Alle zetten" dicht={() => zetVerloop(false)}>
        <div className="verloop">{[...b.historie].reverse().map((h, i) => <Klein key={i} stijl={i ? undefined : { color: "var(--inkt)" }}>{regel(h)}</Klein>)}{!b.historie.length && <Klein>Er is nog niets gelegd.</Klein>}</div>
        <Knop vol={false} op={() => zetVerloop(false)}>Sluiten</Knop>
      </Venster>}
      {vraag && <Venster titel={vraag === "pas" ? "Beurt overslaan?" : "Stoppen?"} dicht={() => zetVraag(null)}>
        <p>{vraag === "pas" ? "Je krijgt geen punten en de volgende is aan de beurt." : "Je eindigt dan als laatste. Dit kun je niet terugdraaien."}</p>
        <div className="rij"><Knop vol={false} op={() => zetVraag(null)}>Terug</Knop><Knop kleur={spelKleur("scrabble")} op={() => { zetVraag(null); zetGelegd(new Map()); stuur({ soort: vraag }); }}>{vraag === "pas" ? "Overslaan" : "Stoppen"}</Knop></div>
      </Venster>}
      {blanco && <Venster titel="Welke letter wordt de blanco?" dicht={() => zetBlanco(null)}>
        <div className="alfabet">{[..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((l) => <button type="button" key={l} onClick={() => { zetGelegd(new Map(gelegd).set(blanco.nr, { i: blanco.i, letter: l, blanco: true })); zetBlanco(null); }}>{l}</button>)}</div>
        <Knop vol={false} op={() => zetBlanco(null)}>Terug</Knop>
      </Venster>}
    </Blad>
  );
}
