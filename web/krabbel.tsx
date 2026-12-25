"use client";
import { memo, PointerEvent as Wijs, useEffect, useMemo, useRef, useState } from "react";
import { EindUitslag } from "./eind";
import type { Duel } from "./partij";
import { mv, opslag, useStaat } from "./staat";
import { Blad, Gezicht, IcoonKnop, Kaart, Klein, Knop, Kop, Schuif, spelKleur, Veld, Venster } from "./ui";

type Lijn = number[]; // kleur, dikte, x, y, x, y...
type Doek = { nr: number; door: number; woord: string; lijnen: Lijn[]; uitslag: { speler: number; punten: number | null; gokken: string[] }[] };
type Beeld = {
  rondes: number; gestopt: number[]; teken: { nr: number; ronde: number; keuzes: string[] } | null; nogRaden: number; galerij: Doek[];
  raad: { nr: number; door: number; lengte: number; lijnen: Lijn[]; gokken: { tekst: string; bijna: boolean }[] } | null;
  spelers: { id: number; punten: number; bezig: boolean }[];
};
export const VERF = ["#17252a", "#d8352a", "#f08a1d", "#f7cf2e", "#2f9e4f", "#2b7fd4", "#7a45b8", "#8a5a33", "#f59ab5", "#ffffff"];
const VERFNAAM = ["zwart", "rood", "oranje", "geel", "groen", "blauw", "paars", "bruin", "roze", "gum"];
const DIKTE = [8, 20, 48];
const VOL = 8800;

const pad = (l: Lijn) => {
  let d = `M${l[2]} ${l[3]}`;
  for (let i = 4; i < l.length - 2; i += 2) d += `Q${l[i]} ${l[i + 1]} ${(l[i] + l[i + 2]) / 2} ${(l[i + 1] + l[i + 3]) / 2}`;
  return `${d}L${l[l.length - 2]} ${l[l.length - 1]}`;
};
const Haal = memo(function Haal({ l }: { l: Lijn }) { return <path d={pad(l)} fill="none" stroke={VERF[l[0]]} strokeWidth={l[1]} strokeLinecap="round" strokeLinejoin="round" />; });
const Tekening = ({ lijnen, klein }: { lijnen: Lijn[]; klein?: boolean }) => <svg className={`papier ${klein ? "klein" : ""}`} viewBox="0 0 1000 1000" role="img" aria-label="Tekening">{lijnen.map((l, i) => <Haal key={i} l={l} />)}</svg>;

// Laat punten weg die op een rechte lijn liggen, dan blijft een tekening licht om te versturen.
function dunner(l: Lijn): Lijn {
  const n = l.length / 2 - 1, X = (i: number) => l[2 + i * 2], Y = (i: number) => l[3 + i * 2], houd = new Set([0, n - 1]);
  const doe = (a: number, b: number) => {
    const dx = X(b) - X(a), dy = Y(b) - Y(a), len = Math.hypot(dx, dy);
    let ver = 0, wie = -1;
    for (let i = a + 1; i < b; i++) { const d = len ? Math.abs(dy * (X(i) - X(a)) - dx * (Y(i) - Y(a))) / len : Math.hypot(X(i) - X(a), Y(i) - Y(a)); if (d > ver) [ver, wie] = [d, i]; }
    if (ver > 2) { houd.add(wie); doe(a, wie); doe(wie, b); }
  };
  doe(0, n - 1);
  return [l[0], l[1], ...[...houd].sort((a, b) => a - b).flatMap((i) => [X(i), Y(i)])];
}

export function Krabbel({ t, p, zet }: Duel) {
  const st = useStaat();
  const b: Beeld = p.beeld;
  const [modus, zetModus] = useState<"" | "teken" | "raad">("");
  const [stop, zetStop] = useState(false);
  const [open, zetOpen] = useState<number | null>(null);
  const kleur = spelKleur("krabbel");
  const wie = (id: number) => (id === t.ik.id ? "Jij" : st.lid(id).naam);
  const stuur = async (z: object) => { const n = await zet(z); if (n) st.ververs(); return n; };
  const hub = () => zetModus("");
  if (modus === "teken" && b.teken) return <Tekenen key={b.teken.nr} partij={p.id} b={b} stuur={stuur} terug={hub} />;
  if (modus === "raad") return <Raden b={b} stuur={stuur} terug={hub} wie={wie} />;
  const bekeken = b.galerij.find((g) => g.nr === open);
  return (
    <Blad titel="Krabbel" rechts={!p.klaar && !b.gestopt.includes(t.ik.id) && <IcoonKnop n="meer" naam="Meer" op={() => zetStop(true)} />}><Schuif>
      {p.klaar ? <EindUitslag t={t} p={p} /> : <>
        <Kaart stijl={{ padding: 13 }}>{[...b.spelers].sort((x, y) => y.punten - x.punten).map((x) => <div key={x.id} className="rij midden regel"><Gezicht lid={st.lid(x.id)} maat={28} /><b style={{ flex: 1 }}>{wie(x.id)}</b><Klein>{b.gestopt.includes(x.id) ? "gestopt" : x.bezig ? "bezig" : "klaar"}</Klein><b style={{ minWidth: 34, textAlign: "right" }}>{x.punten}</b></div>)}</Kaart>
        <div style={{ display: "grid", gap: 10, margin: "14px 0" }}>
          {b.raad && <Knop kleur={kleur} icoon="loep" op={() => zetModus("raad")}>{b.nogRaden === 1 ? `Raad de tekening van ${wie(b.raad.door)}` : `Raad ${b.nogRaden} tekeningen`}</Knop>}
          {b.teken && <Knop kleur={kleur} icoon="potlood" vol={!b.raad} op={() => zetModus("teken")}>{b.rondes > 1 ? `Maak tekening ${b.teken.ronde + 1} van ${b.rondes}` : "Maak je tekening"}</Knop>}
          {!b.raad && !b.teken && <Klein>{b.gestopt.includes(t.ik.id) ? "Je bent gestopt met deze partij." : "Je bent bij. Zodra iemand tekent, kun je weer raden."}</Klein>}
        </div>
      </>}
      {b.galerij.length > 0 && <><Kop maat={20}>Tekeningen</Kop><div className="galerij">{[...b.galerij].reverse().map((g) => (
        <button type="button" key={g.nr} onClick={() => zetOpen(g.nr)} aria-label={`${g.woord}, getekend door ${wie(g.door)}`}><Tekening lijnen={g.lijnen} klein /><b>{g.woord}</b><Klein>{wie(g.door)}, {g.uitslag.filter((x) => (x.punten ?? 0) > 0).length} van {g.uitslag.length} goed</Klein></button>
      ))}</div></>}
      {bekeken && <Venster titel={bekeken.woord} dicht={() => zetOpen(null)}>
        <Tekening lijnen={bekeken.lijnen} />
        <div>{bekeken.uitslag.map((x) => <div key={x.speler} className="rij midden regel"><Gezicht lid={st.lid(x.speler)} maat={26} /><div style={{ flex: 1, minWidth: 0 }}><b>{wie(x.speler)}</b>{x.gokken.length > 0 && <Klein>{x.gokken.join(", ")}</Klein>}</div><b>{x.punten === null ? "nog niet" : x.punten}</b></div>)}</div>
        <Knop vol={false} op={() => zetOpen(null)}>Sluiten</Knop>
      </Venster>}
      {stop && <Venster titel="Stoppen met deze partij?" dicht={() => zetStop(false)}>
        <p>Je eindigt dan onderaan. Dit kun je niet terugdraaien.</p>
        <div className="rij"><Knop vol={false} op={() => zetStop(false)}>Terug</Knop><Knop kleur="var(--scrabble)" op={() => { zetStop(false); stuur({ soort: "stop" }); }}>Stoppen</Knop></div>
      </Venster>}
    </Schuif></Blad>
  );
}

function Tekenen({ partij, b, stuur, terug }: { partij: number; b: Beeld; stuur: (z: object) => Promise<unknown>; terug: () => void }) {
  const st = useStaat();
  const { nr, keuzes } = b.teken!;
  const sleutel = `${partij}-${nr}`;
  // Een halve tekening blijft op het toestel bewaard.
  const [begin] = useState<{ keuze: number | null; lijnen: Lijn[] }>(() => {
    try { const o = JSON.parse(opslag.lees("krabbel") ?? "null"); if (o?.sleutel === sleutel) return o; } catch {}
    return { keuze: null, lijnen: [] };
  });
  const [keuze, zetKeuze] = useState(begin.keuze);
  const [lijnen, zetLijnen] = useState(begin.lijnen);
  const [nu, zetNu] = useState<Lijn | null>(null);
  const [verf, zetVerf] = useState(0);
  const [dik, zetDik] = useState(1);
  const [bezig, zetBezig] = useState(false);
  const lijn = useRef<Lijn | null>(null);
  useEffect(() => { if (keuze !== null) opslag.bewaar("krabbel", JSON.stringify({ sleutel, keuze, lijnen })); }, [sleutel, keuze, lijnen]);
  const vol = useMemo(() => lijnen.reduce((n, l) => n + l.length, 0), [lijnen]);
  const kleur = spelKleur("krabbel");

  if (keuze === null) return (
    <Blad titel="Krabbel" terug={terug}><Schuif>
      <Kop maat={27}>Wat ga je tekenen?</Kop>
      <Klein stijl={{ margin: "6px 0 16px" }}>Van makkelijk naar lastig. De anderen raden het later. Voor elke speler die het raadt, krijg jij 50 punten. Letters en cijfers tekenen is flauw.</Klein>
      <div className="lijst">{keuzes.map((w, i) => <button type="button" key={w} className="keus woordkeus" onClick={() => zetKeuze(i)}><Kop maat={22}>{w}</Kop></button>)}</div>
    </Schuif></Blad>
  );
  const punt = (e: { clientX: number; clientY: number }, r: DOMRect) => [e.clientX - r.left, e.clientY - r.top].map((x) => Math.min(1000, Math.max(0, Math.round((x / r.width) * 1000))));
  const neer = (e: Wijs<SVGSVGElement>) => {
    if (!e.isPrimary || bezig) return;
    if (vol > VOL) return st.zeg("Je papier is vol. Haal een lijn weg of lever hem in.");
    e.currentTarget.setPointerCapture(e.pointerId);
    lijn.current = [verf, DIKTE[dik], ...punt(e, e.currentTarget.getBoundingClientRect())];
    zetNu([...lijn.current, ...lijn.current.slice(2)]);
  };
  const beweeg = (e: Wijs<SVGSVGElement>) => {
    const l = lijn.current;
    if (!l) return;
    const r = e.currentTarget.getBoundingClientRect(), n = e.nativeEvent;
    for (const x of n.getCoalescedEvents?.().length ? n.getCoalescedEvents() : [n]) {
      const [a, c] = punt(x, r);
      if (Math.hypot(a - l[l.length - 2], c - l[l.length - 1]) >= 5 && vol + l.length < VOL + 150) l.push(a, c);
    }
    if (l.length > 4) zetNu([...l]);
  };
  const los = () => {
    const l = lijn.current;
    lijn.current = null;
    zetNu(null);
    if (l) zetLijnen([...lijnen, l.length < 6 ? [...l, ...l.slice(-2)].slice(0, 6) : dunner(l)]);
  };
  return (
    <Blad titel={`Teken: ${keuzes[keuze]}`} terug={terug} rechts={!lijnen.length && <button type="button" className="pil" style={{ marginRight: 10 }} onClick={() => { opslag.bewaar("krabbel", null); zetKeuze(null); }}>Ander woord</button>}>
      <div className="atelier">
        <svg className="papier teken" data-doek viewBox="0 0 1000 1000" onPointerDown={neer} onPointerMove={beweeg} onPointerUp={los} onPointerCancel={los}>{lijnen.map((l, i) => <Haal key={i} l={l} />)}{nu && <Haal l={nu} />}</svg>
        <div className="verf" role="radiogroup" aria-label="Kleur">{VERF.map((k, i) => <button type="button" key={k} role="radio" aria-checked={verf === i} aria-label={VERFNAAM[i]} onClick={() => zetVerf(i)}><i style={{ background: k }}>{i === 9 && "gum"}</i></button>)}</div>
        <div className="rij midden">
          <div className="diktes" role="radiogroup" aria-label="Dikte">{DIKTE.map((d, i) => <button type="button" key={d} role="radio" aria-checked={dik === i} aria-label={["dun", "gewoon", "dik"][i]} onClick={() => zetDik(i)}><i style={{ width: 6 + i * 8, height: 6 + i * 8 }} /></button>)}</div>
          <IcoonKnop n="ongedaan" naam="Laatste lijn weg" aan={lijnen.length > 0} op={() => zetLijnen(lijnen.slice(0, -1))} />
          <Knop kleur={kleur} aan={lijnen.length > 0 && !bezig} op={async () => { zetBezig(true); if (await stuur({ soort: "teken", nr, keuze, lijnen })) { opslag.bewaar("krabbel", null); terug(); } else zetBezig(false); }}>{bezig ? "Bezig" : "Klaar"}</Knop>
        </div>
      </div>
    </Blad>
  );
}

function Raden({ b, stuur, terug, wie }: { b: Beeld; stuur: (z: object) => Promise<{ beeld: Beeld } | null>; terug: () => void; wie: (id: number) => string }) {
  const st = useStaat();
  const [tekst, zetTekst] = useState("");
  const [bezig, zetBezig] = useState(false);
  const [net, zetNet] = useState<number | null>(null); // deze tekening is zojuist afgelopen
  const kleur = spelKleur("krabbel");
  const klaar = b.galerij.find((g) => g.nr === net);
  const doe = async (soort: "raad" | "opgeven") => {
    if (!b.raad || bezig || (soort === "raad" && !tekst.trim())) return;
    zetBezig(true);
    const nr = b.raad.nr, n = await stuur({ soort, nr, tekst });
    zetBezig(false);
    if (!n) return;
    zetTekst("");
    if (n.beeld.galerij.some((g) => g.nr === nr)) { st.zeg(null); zetNet(nr); }
    else st.zeg(n.beeld.raad?.gokken.at(-1)?.bijna ? "Bijna!" : "Dat is het niet");
  };
  if (klaar) {
    const ik = klaar.uitslag.find((x) => x.speler === st.thuis!.ik.id)!;
    return <Blad titel="Krabbel" terug={terug}><Schuif>
      <Tekening lijnen={klaar.lijnen} />
      <Kop maat={27} stijl={{ marginTop: 14 }}>{ik.punten ? `Goed, ${klaar.woord}!` : `Het was ${klaar.woord}`}</Kop>
      <Klein stijl={{ margin: "4px 0 16px" }}>{ik.punten ? `${ik.punten} punten voor jou en 50 voor ${wie(klaar.door)}.` : `Volgende keer beter. ${wie(klaar.door)} krijgt ook niets.`}</Klein>
      <Knop kleur={kleur} op={() => { zetNet(null); if (!b.raad) terug(); }}>{b.raad ? "Volgende tekening" : "Verder"}</Knop>
    </Schuif></Blad>;
  }
  const r = b.raad;
  if (!r) return <Blad titel="Krabbel" terug={terug}><Schuif><Klein>Er valt nu niets te raden.</Klein><Knop vol={false} op={terug}>Terug naar de partij</Knop></Schuif></Blad>;
  return (
    <Blad titel={`Van ${wie(r.door)}`} terug={terug} rechts={<span className="klok">nog {mv(3 - r.gokken.length, "gok", "gokken")}</span>}><Schuif>
      <Tekening lijnen={r.lijnen} />
      <div className="streepjes" aria-label={`${r.lengte} letters`}>{Array.from({ length: r.lengte }, (_, i) => <i key={i}>{tekst.replace(/\s/g, "")[i]}</i>)}</div>
      {r.gokken.length > 0 && <Klein stijl={{ textAlign: "center", marginBottom: 8 }}>{r.gokken.map((g) => g.tekst + (g.bijna ? " (bijna)" : "")).join(", ")}</Klein>}
      <Veld waarde={tekst} op={zetTekst} naam={`Wat is het? ${r.lengte} letters`} maxLength={40} klaar={() => doe("raad")} autoComplete="off" />
      <div className="rij"><Knop vol={false} aan={!bezig} op={() => doe("opgeven")}>Weet ik niet</Knop><Knop kleur={kleur} aan={!!tekst.trim() && !bezig} op={() => doe("raad")}>Raad</Knop></div>
    </Schuif></Blad>
  );
}
