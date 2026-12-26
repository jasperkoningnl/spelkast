"use client";
import { useEffect, useState } from "react";
import { kanMelden, magMelden, meldAan, meldAf } from "./push";
import { deel, duur, isApp, isApple, Lid, Los, mv, opslag, opsomming, Partij, PartijInfo, Thuis, useStaat } from "./staat";
import { Avatar, AVATARS, DoosTegel, Gezicht, Icoon, IcoonKnop, Kaart, Klein, Knop, Kop, LID, Blad, Patroon, Pil, Plank, Schuif, spelKleur, Veld } from "./ui";

export const UITLEG: Record<string, string> = {
  woordle: "Raad het woord van vijf letters in zes beurten. Groen staat goed, geel zit in het woord maar op een andere plek.",
  verbanden: "Zestien woorden, vier groepen van vier. Pas op: sommige woorden lijken in meer groepen te passen. Je mag vier fouten maken.",
  strengen: "Zoek de themawoorden door letters aan elkaar te slepen, ook schuin. Elke letter hoort bij één woord. Het gele spangram raakt twee overkanten. Drie andere woorden leveren een hint op.",
  top5: "Kies de vijf goede antwoorden en zet ze op volgorde. Je hebt vijf pogingen.",
  scrabble: "Leg om de beurt een woord. Woorden worden nagekeken met de lijst van OpenTaal.",
  prikker: "Prik vijf plaatsen op een kaart zonder namen, van makkelijk naar lastig. Hoe dichterbij, hoe meer punten. De laatste twee tellen driedubbel.",
  kroontjes: "Zet in elke rij, elke kolom en elke kleur precies één kroon. Kronen mogen elkaar niet raken, ook niet schuin. Gokken is nooit nodig.",
  krabbel: "Teken een woord en laat de anderen raden wat het is. Je tekent en raadt wanneer het jou uitkomt.",
  zeeslag: "Leg je vloot klaar en breng die van de ander tot zinken. Je schiet drie keer per beurt.",
  quiz: "Tien vragen, voor iedereen dezelfde. Je hebt 20 seconden per vraag en een snel goed antwoord levert meer op.",
};
const kent = (id: string) => id in UITLEG;

export const ZetOpBeginscherm = () => (
  <ol className="stappen">
    <li>Tik op de deelknop <Icoon n="deel" maat={20} titel="vierkant met een pijl omhoog" />. Zie je die niet, tik dan eerst op de drie puntjes.</li>
    <li>Kies <b>Zet op beginscherm</b> en tik op <b>Voeg toe</b>.</li>
    <li>Open De Spelkast vanaf je beginscherm en log daar in.</li>
  </ol>
);

export function Inloggen() {
  const st = useStaat();
  const [email, zetEmail] = useState("");
  const [code, zetCode] = useState("");
  const [verstuurd, zetVerstuurd] = useState(false);
  const [bezig, zetBezig] = useState(false);
  const [uitleg, zetUitleg] = useState(false);
  useEffect(() => {
    zetEmail(opslag.lees("email") ?? "");
    zetUitleg(isApple() && !isApp());
    // Wie naar de mail wisselt en terugkomt, moet het codeveld nog zien, ook als iOS de app intussen sloot.
    if (Date.now() - Number(opslag.lees("gevraagd")) < 20 * 60000) zetVerstuurd(true);
  }, []);
  const werk = async (f: () => Promise<unknown>) => {
    if (bezig) return;
    zetBezig(true);
    await st.doe(f);
    zetBezig(false);
  };
  const vraag = () => email.includes("@") && werk(async () => {
    await st.stuur("inlog/vraag", { email });
    opslag.bewaar("email", email.trim());
    opslag.bewaar("gevraagd", String(Date.now()));
    zetVerstuurd(true);
  });
  const log = (c = code) => c.length === 6 && werk(async () => {
    const { token } = await st.stuur<{ token: string }>("inlog/code", { email, code: c });
    opslag.bewaar("gevraagd", null);
    await st.binnen(token);
  });
  return (
    <div className="inlog">
      <div className="inlog-boven"><Kop maat={44} kleur="#fff">De Spelkast</Kop><p>Elke dag zes puzzels, en de rest van de familie om van te winnen.</p><Plank /></div>
      <div className="inlog-onder"><div>
        {uitleg ? (
          <>
            <Kop maat={21}>Zet hem eerst op je beginscherm</Kop>
            <ZetOpBeginscherm />
            <Knop vol={false} op={() => zetUitleg(false)}>Liever in de browser spelen</Knop>
          </>
        ) : !verstuurd ? (
          <>
            <Veld waarde={email} op={zetEmail} naam="Je e-mailadres" soort="email" autoComplete="email" klaar={vraag} />
            <Knop op={vraag} aan={!bezig && email.includes("@")}>{bezig ? "Bezig" : "Stuur mij een inlogcode"}</Knop>
          </>
        ) : (
          <>
            <Kop maat={21}>Kijk in je mail</Kop>
            <Klein>Er is een code onderweg naar {email.trim()}. Kijk ook bij de spam.</Klein>
            <Veld waarde={code} op={(s) => { const c = s.replace(/\D/g, "").slice(0, 6); zetCode(c); if (c.length === 6 && c !== code) log(c); }} naam="Code van zes cijfers" inputMode="numeric" autoComplete="one-time-code" className="code" klaar={() => log()} />
            <Knop op={() => log()} aan={!bezig && code.length === 6}>{bezig ? "Bezig" : "Inloggen"}</Knop>
            <Knop vol={false} op={() => { zetVerstuurd(false); zetCode(""); opslag.bewaar("gevraagd", null); }}>Ander adres of nieuwe code</Knop>
          </>
        )}
      </div></div>
    </div>
  );
}

function MeldingVraag() {
  const st = useStaat();
  const [toon, zet] = useState(false);
  useEffect(() => zet(kanMelden() && Notification.permission === "default" && !opslag.lees("geenMelding") && (!isApple() || isApp())), []);
  if (!toon) return null;
  return (
    <Kaart stijl={{ marginTop: 14 }}>
      <b>Een seintje als je aan de beurt bent?</b>
      <div className="rij" style={{ marginTop: 10 }}>
        <Knop vol={false} op={() => { opslag.bewaar("geenMelding", "1"); zet(false); }}>Nee</Knop>
        <Knop op={() => st.doe(async () => { const ja = await meldAan(st).catch((e) => { if (e?.status) throw e; return false; }); zet(false); st.zeg(ja ? "Meldingen staan aan" : "Meldingen blijven uit"); })}>Ja, graag</Knop>
      </div>
    </Kaart>
  );
}

const mijnBeurt = (t: Thuis, p: PartijInfo) => !p.klaar && p.spelers.some((s) => s.id === t.ik.id && s.aanZet);

export function Vandaag({ t }: { t: Thuis }) {
  const st = useStaat();
  const dag = new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${t.dag}T12:00:00Z`));
  const beurt = t.partijen.filter((p) => mijnBeurt(t, p));
  const rijen = [t.dagspellen.slice(0, 2), t.dagspellen.slice(2, 4), t.dagspellen.slice(4)].filter((r) => r.length);
  return (
    <Schuif>
      <div className="rij midden">
        <div style={{ flex: 1 }}><Klein>{dag[0].toUpperCase() + dag.slice(1)}</Klein><Kop maat={30}>Hoi {t.ik.naam}</Kop></div>
        {t.reeks > 0 && <span className="vlam"><Icoon n="vlam" maat={20} kleur="var(--top5)" titel="Dagen op rij" />{t.reeks}</span>}
        <button type="button" className="kaal" aria-label="Profiel" onClick={() => st.naar({ s: "profiel" })}><Gezicht lid={t.ik} maat={42} /></button>
      </div>
      <MeldingVraag />
      {st.laadfout && <p style={{ color: "var(--scrabble)" }}>{st.laadfout}</p>}
      <div style={{ height: 18 }} />
      {rijen.map((rij, k) => (
        <div key={k} className="kastplank">
          <div>
            {rij.map((d) => {
              const mijn = d.uitslagen.find((u) => u.lid === t.ik.id);
              const anderen = d.gespeeld.filter((i) => i !== t.ik.id);
              return (
                <button type="button" key={d.id} className="doos" style={{ background: spelKleur(d.id) }} onClick={() => st.naar({ s: "dag", spel: d.id })}>
                  <Patroon id={d.id} h={116} />
                  <span className="doos-onder" style={{ background: spelKleur(d.id) }}>
                    <span className="kop" style={{ fontSize: 23 }}>{d.naam}</span>
                    <span className="doos-rij">
                      {mijn ? <span className="score" role="img" aria-label={`${mijn.punten + mijn.bonus} punten`}><Icoon n="vink" maat={14} kleur={spelKleur(d.id)} />{mijn.punten + mijn.bonus}</span> : <Pil achter="#fff" voor="#12282D">{d.status === "bezig" ? "Ga verder" : "Speel"}</Pil>}
                      <span className="gezichten">{anderen.slice(0, anderen.length > 3 ? 2 : 3).map((i) => <Gezicht key={i} lid={st.lid(i)} maat={24} rand />)}{anderen.length > 3 && <span className="gezicht rand meer" role="img" aria-label={`en ${anderen.length - 2} anderen`}>+{anderen.length - 2}</span>}</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
          <b />
        </div>
      ))}
      {beurt.length > 0 && <Kop maat={21}>Jij bent aan de beurt</Kop>}
      <div className="lijst">{beurt.map((p) => <PartijRegel key={p.id} t={t} p={p} />)}</div>
    </Schuif>
  );
}

// Bij veel spelers alleen de eerste twee namen.
const kort = (n: string[]) => (n.length > 3 ? `${n.slice(0, 2).join(", ")} en ${n.length - 2} anderen` : opsomming(n));

function PartijRegel({ t, p }: { t: Thuis; p: PartijInfo }) {
  const st = useStaat();
  const anderen = p.spelers.filter((s) => s.id !== t.ik.id);
  const eerste = p.klaar && p.spelers.find((s) => s.id === t.ik.id)?.plek === 1;
  return (
    <Kaart op={() => st.naar({ s: "partij", id: p.id, spel: p.spel })} stijl={{ padding: 12 }}>
      <span className="rij midden">
        <DoosTegel id={p.spel} maat={52} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{t.duels.find((d) => d.id === p.spel)?.naam ?? p.spel} met {kort(anderen.map((s) => st.lid(s.id).naam))}</b>
          <Klein>{p.klaar ? p.spelers.map((s) => `${s.id === t.ik.id ? "jij" : st.lid(s.id).naam} ${s.score}`).join(", ") : mijnBeurt(t, p) ? "Jij bent aan de beurt" : `Wacht op ${kort(anderen.filter((s) => s.aanZet).map((s) => st.lid(s.id).naam))}`}</Klein>
        </span>
        {eerste ? <Pil achter="var(--goed)" voor="#fff">{p.spelers.filter((s) => s.plek === 1).length > 1 ? "Gelijk" : "Gewonnen"}</Pil> : mijnBeurt(t, p) && <span className="stip" style={{ background: spelKleur(p.spel) }} />}
      </span>
    </Kaart>
  );
}

export function Samen({ t }: { t: Thuis }) {
  const st = useStaat();
  const mijn = t.partijen.filter((p) => mijnBeurt(t, p));
  const wacht = t.partijen.filter((p) => !p.klaar && !mijn.includes(p));
  const groepen: [string, PartijInfo[]][] = [["Jij bent aan de beurt", mijn], ["Wachten op de ander", wacht], ["Afgelopen", t.partijen.filter((p) => p.klaar)]];
  return (
    <Schuif>
      <div className="rij midden">
        <div style={{ flex: 1 }}><Kop maat={30}>Samen</Kop><Klein>Speel om de beurt, wanneer het jou uitkomt.</Klein></div>
        <Knop icoon="plus" stijl={{ width: "auto", flex: "none" }} op={() => st.naar({ s: "nieuw" })}>Daag uit</Knop>
      </div>
      {/* Zonder partijen laten we zien wat er te spelen valt. */}
      {!t.partijen.length && <div className="tweeop" style={{ marginTop: 16 }}>
        {t.duels.filter((d) => kent(d.id)).map((d) => (
          <button type="button" key={d.id} className="dueldoos" style={{ background: spelKleur(d.id) }} onClick={() => st.naar({ s: "nieuw", spel: d.id })}>
            <DoosTegel id={d.id} h={68} />
            <span><span className="kop" style={{ fontSize: 21 }}>{d.naam}</span><br />{d.min === d.max ? d.min : `${d.min} tot ${d.max}`} spelers</span>
          </button>
        ))}
      </div>}
      {groepen.map(([kop, l]) => l.length > 0 && <div key={kop} style={{ marginTop: 24 }}><Kop maat={20}>{kop}</Kop><div className="lijst">{l.map((p) => <PartijRegel key={p.id} t={t} p={p} />)}</div></div>)}
      {!t.partijen.length && <Klein stijl={{ marginTop: 24 }}>Je lopende partijen komen hier te staan.</Klein>}
    </Schuif>
  );
}

export function NieuwePartij({ t, keuze }: { t: Thuis; keuze?: string }) {
  const st = useStaat();
  const duels = t.duels.filter((d) => kent(d.id));
  const [spel, zetSpel] = useState(keuze ?? duels[0].id);
  const [gekozen, zet] = useState<number[]>([]);
  const [bezig, zetBezig] = useState(false);
  const d = duels.find((x) => x.id === spel)!;
  const anderen = t.leden.filter((l) => l.actief && l.id !== t.ik.id);
  const kies = (id: number) => {
    if (gekozen.includes(id)) zet(gekozen.filter((x) => x !== id));
    else if (gekozen.length + 1 < d.max) zet([...gekozen, id]);
    else st.zeg(d.max === 2 ? `${d.naam} speel je met z'n tweeën.` : `${d.naam} speel je met hoogstens ${d.max} mensen.`);
  };
  return (
    <Blad titel="Nieuwe partij">
      <Schuif>
        <div className="tweeop" role="radiogroup" aria-label="Spel">
          {duels.map((x) => (
            <button type="button" key={x.id} role="radio" aria-checked={x.id === spel} className="keus" style={{ borderColor: x.id === spel ? spelKleur(x.id) : undefined }} onClick={() => { zetSpel(x.id); zet(gekozen.slice(0, x.max - 1)); }}>
              <DoosTegel id={x.id} maat={44} /><b>{x.naam}</b>
            </button>
          ))}
        </div>
        <Klein stijl={{ margin: "8px 0 20px" }}>{UITLEG[spel]}</Klein>
        <Kop maat={20}>Met wie?</Kop>
        {!anderen.length && <Klein>Er zijn nog geen andere spelers.</Klein>}
        <div className="lijst">
          {anderen.map((l) => (
            <button type="button" key={l.id} role="checkbox" aria-checked={gekozen.includes(l.id)} className="keus" style={{ borderColor: gekozen.includes(l.id) ? spelKleur(spel) : undefined }} onClick={() => kies(l.id)}>
              <Gezicht lid={l} maat={38} /><b style={{ flex: 1, textAlign: "left" }}>{l.naam}</b>{gekozen.includes(l.id) && <Icoon n="vink" kleur={spelKleur(spel)} />}
            </button>
          ))}
        </div>
      </Schuif>
      <div className="voet"><Knop kleur={spelKleur(spel)} aan={gekozen.length + 1 >= d.min && !bezig} op={async () => {
        zetBezig(true);
        await st.doe(async () => { const p = await st.stuur<Partij>("partijen", { spel, spelers: gekozen }); st.vervang({ s: "partij", id: p.id, spel: p.spel }); });
        zetBezig(false);
      }}>{bezig ? "Bezig" : `Start ${d.naam}`}</Knop></div>
    </Blad>
  );
}

type Rang = { id: number; naam: string; punten: number; dagpunten: number; puzzels: number; gewonnen: number; partijen: number; reeks: number; besteReeks: number; perSpel: Record<string, number> };
type StandBeeld = { periode: string; rang: Rang[]; snelste: { spel: string; naam: string; speler: number; ms: number }[]; tekst: string };
export function StandScherm({ t }: { t: Thuis }) {
  const st = useStaat();
  const [periode, zetPeriode] = useState("dag");
  const [s, zet] = useState<StandBeeld | null>(null);
  const [open, zetOpen] = useState<number | null>(null);
  useEffect(() => {
    let weg = false;
    st.doe(async () => { const n = await st.haal<StandBeeld>(`stand?periode=${periode}`); if (!weg) zet(n); });
    return () => void (weg = true);
  }, [periode, st, t]);
  const spellen = [...t.dagspellen, ...t.duels];
  const top = Math.max(1, ...(s?.rang.map((r) => r.punten) ?? []));
  return (
    <Schuif>
      <Kop maat={30}>Stand</Kop>
      <div className="keuze" role="tablist">{[["dag", "Vandaag"], ["week", "Week"], ["maand", "Maand"], ["alles", "Altijd"]].map(([id, n]) => <button type="button" key={id} role="tab" aria-selected={id === periode} onClick={() => zetPeriode(id)}>{n}</button>)}</div>
      {s && <>
        <div className="lijst">
          {s.rang.map((r) => {
            const plek = s.rang.findIndex((x) => x.punten === r.punten) + 1;
            return (
              <Kaart key={r.id} op={() => zetOpen(open === r.id ? null : r.id)} stijl={{ padding: 13 }}>
                <span className="rij midden" style={{ gap: 12 }}>
                  <span className="kop" style={{ fontSize: 20, width: 16, color: plek === 1 && r.punten ? "var(--top5)" : "var(--zacht)" }}>{r.punten ? plek : "-"}</span>
                  <Gezicht lid={st.lid(r.id)} maat={36} />
                  <span style={{ flex: 1 }}>
                    <span className="rij midden" style={{ gap: 5 }}><b>{r.naam}</b>{r.reeks > 0 && <span className="klein rij midden" style={{ gap: 2, marginLeft: 4 }}><Icoon n="vlam" maat={15} kleur="var(--top5)" titel="dagen op rij" />{r.reeks}</span>}</span>
                    <span className="meter"><span style={{ width: `${(100 * r.punten) / top}%` }}>{spellen.map((x) => r.perSpel[x.id] > 0 && <i key={x.id} style={{ flex: r.perSpel[x.id], background: spelKleur(x.id) }} />)}</span></span>
                    {s.periode === "dag" && <Klein stijl={{ display: "block", marginTop: 5 }}>{r.puzzels ? `${r.puzzels} van ${t.dagspellen.length} puzzels, gemiddeld ${Math.round(r.dagpunten / r.puzzels)}` : "Nog niet gespeeld"}</Klein>}
                  </span>
                  <span className="kop" style={{ fontSize: 21 }}>{r.punten}</span>
                </span>
                {open === r.id && <span style={{ display: "block", marginTop: 12 }}>
                  {spellen.map((x) => r.perSpel[x.id] > 0 && <span key={x.id} className="rij midden regel"><span className="stip" style={{ background: spelKleur(x.id) }} /><span style={{ flex: 1 }}>{x.naam}</span><b>{r.perSpel[x.id]}</b></span>)}
                  <Klein stijl={{ marginTop: 6 }}>{mv(r.puzzels, "puzzel", "puzzels")} gespeeld{r.puzzels > 0 && `, gemiddeld ${Math.round(r.dagpunten / r.puzzels)} punten`}{s.periode !== "dag" && `, ${r.gewonnen} van ${r.partijen} partijen gewonnen`}, langste reeks ooit {mv(r.besteReeks, "dag", "dagen")}.</Klein>
                </span>}
              </Kaart>
            );
          })}
        </div>
        {s.snelste.length > 0 && <><Kop maat={20} stijl={{ margin: "22px 0 8px" }}>Snelste oplossers</Kop><Kaart stijl={{ padding: 14 }}>{s.snelste.map((x) => <div key={x.spel} className="rij regel"><span style={{ flex: 1 }}>{x.naam}</span><b>{st.lid(x.speler).naam}&ensp;{duur(x.ms)}</b></div>)}</Kaart></>}
        <Knop icoon="deel" op={() => deel(st, s.tekst)} stijl={{ marginTop: 18 }}>Deel deze stand in WhatsApp</Knop>
        <Klein stijl={{ marginTop: 14 }}>De dagstand gaat alleen over de puzzels van vandaag en begint elke dag opnieuw. Een puzzel levert tot 100 punten op, plus 15, 10 of 5 voor de drie snelste oplossers van de dag. Winst bij Scrabble is 150 punten waard, bij Krabbel en Zeeslag 80 en bij de quiz 60.</Klein>
      </>}
    </Schuif>
  );
}

type Suggestie = { id: number; lid: number; tekst: string; status: string; stemmen: number; ikStem: boolean };
export function Ideeen({ t }: { t: Thuis }) {
  const st = useStaat();
  const [lijst, zet] = useState<Suggestie[]>([]);
  const [tekst, zetTekst] = useState("");
  const haal = (w: Promise<{ suggesties: Suggestie[] }>) => st.doe(async () => zet((await w).suggesties));
  useEffect(() => void haal(st.haal("suggesties")), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Schuif>
      <Kop maat={30}>Ideeën</Kop>
      <Klein stijl={{ marginBottom: 14 }}>Welk spel mist er in de kast? Stem op wat je graag wilt spelen.</Klein>
      <Veld waarde={tekst} op={zetTekst} naam="Jouw idee" regels={3} maxLength={300} />
      <Knop aan={tekst.trim().length >= 3} op={() => st.doe(async () => { zet((await st.stuur<{ suggesties: Suggestie[] }>("suggesties", { tekst })).suggesties); zetTekst(""); })}>Voeg toe</Knop>
      <div className="lijst" style={{ marginTop: 18 }}>
        {lijst.map((s) => (
          <Kaart key={s.id} stijl={{ padding: 12 }}>
            <div className="rij midden" style={{ gap: 13 }}>
              <button type="button" className={`stem ${s.ikStem ? "aan" : ""}`} aria-pressed={s.ikStem} aria-label={`Stem, nu ${s.stemmen}`} onClick={() => haal(st.stuur(`suggesties/${s.id}/stem`))}><Icoon n="op" maat={20} />{s.stemmen}</button>
              <div><b>{s.tekst}</b><Klein>van {st.lid(s.lid).naam}{s.status === "gemaakt" ? ", staat in de kast" : s.status === "nee" ? ", gaat niet door" : ""}</Klein></div>
            </div>
            {t.ik.beheerder && <div className="rij" style={{ marginTop: 8 }}>{[["open", "Open"], ["gemaakt", "Gemaakt"], ["nee", "Niet"]].map(([id, n]) => <button type="button" key={id} className={`pil ${s.status === id ? "aan" : ""}`} aria-pressed={s.status === id} onClick={() => haal(st.stuur(`beheer/suggesties/${s.id}`, { status: id }))}>{n}</button>)}</div>}
          </Kaart>
        ))}
      </div>
    </Schuif>
  );
}

type BeheerInfo = { leden: Lid[]; voorraad: { spel: string; naam: string; totaal: number; over: number }[] };
export function Profiel({ t }: { t: Thuis }) {
  const st = useStaat();
  const [naam, zetNaam] = useState(t.ik.naam);
  const [kleur, zetKleur] = useState(t.ik.kleur);
  const [avatar, zetAvatar] = useState(t.ik.avatar ?? "");
  const [meld, zetMeld] = useState<boolean | null>(null);
  const [b, zetB] = useState<BeheerInfo | null>(null);
  const [nieuw, zetNieuw] = useState({ naam: "", email: "" });
  const [app, zetApp] = useState(true);
  useEffect(() => {
    zetMeld(kanMelden() ? magMelden() : null);
    zetApp(!isApple() || isApp());
    if (t.ik.beheerder) st.doe(async () => zetB(await st.haal("beheer")));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Blad titel="Profiel"><Schuif>
      <div className="rij midden"><Gezicht lid={{ naam: naam.trim() || "?", kleur, avatar }} maat={64} /><div style={{ flex: 1 }}><Veld waarde={naam} op={zetNaam} naam="Je naam" maxLength={20} /></div></div>
      <div className="kleuren" role="radiogroup" aria-label="Kleur">{LID.map((k, i) => <button type="button" key={k} role="radio" aria-checked={i === kleur} aria-label={`Kleur ${i + 1}`} onClick={() => zetKleur(i)}><i style={{ background: k }} /></button>)}</div>
      <div role="radiogroup" aria-label="Plaatje">
        {[...new Set(AVATARS.map((a) => a.groep))].map((g) => <div key={g}><Klein stijl={{ marginTop: 10 }}>{g}</Klein><div className="avatars">
          {g === "Spellen" && <button type="button" role="radio" aria-checked={!avatar} aria-label="Je eerste letter" onClick={() => zetAvatar("")}><i style={{ background: LID[kleur] }}>{[...(naam.trim() || "?")][0].toUpperCase()}</i></button>}
          {AVATARS.filter((a) => a.groep === g).map((a) => <button type="button" key={a.id} role="radio" aria-checked={avatar === a.id} aria-label={a.naam} onClick={() => zetAvatar(a.id)}><i style={{ background: LID[kleur] }}><Avatar id={a.id} /></i></button>)}
        </div></div>)}
      </div>
      <Knop aan={!!naam.trim() && (naam.trim() !== t.ik.naam || kleur !== t.ik.kleur || avatar !== (t.ik.avatar ?? ""))} op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>("profiel", { naam, kleur, avatar }); st.zeg("Bewaard"); })}>Bewaar</Knop>
      {!app && <Kaart stijl={{ marginTop: 18 }}><b>Zet De Spelkast op je beginscherm</b><Klein>Dan opent hij als een app en kun je meldingen krijgen.</Klein><ZetOpBeginscherm /></Kaart>}
      {meld === false && app && <Kaart stijl={{ marginTop: 18 }} op={() => st.doe(async () => {
        if (await meldAan(st).catch((e: Los) => { if (e?.status) throw e; return false; })) { zetMeld(true); st.zeg("Meldingen staan aan"); } else st.zeg("Zet meldingen eerst aan bij de instellingen van je telefoon");
      })}><b>Meldingen staan uit</b><Klein>Tik om ze aan te zetten. Dan hoor je het als je aan de beurt bent.</Klein></Kaart>}
      {b && <>
        <Kop maat={20} stijl={{ margin: "28px 0 8px" }}>Spelers</Kop>
        <Kaart stijl={{ padding: 14 }}>{b.leden.map((l) => (
          <div key={l.id} className="rij midden regel"><Gezicht lid={l} maat={32} /><div style={{ flex: 1, minWidth: 0, opacity: l.actief ? 1 : 0.6 }}><b>{l.naam}</b><Klein stijl={{ overflowWrap: "anywhere" }}>{l.email}{!l.actief && ", uitgezet"}</Klein></div>
            {l.id !== t.ik.id && <button type="button" className="pil" onClick={() => st.doe(async () => zetB(await st.stuur(`beheer/leden/${l.id}`, { actief: !l.actief })))}>{l.actief ? "Zet uit" : "Zet aan"}</button>}</div>))}
        </Kaart>
        <Kop maat={20} stijl={{ margin: "22px 0 8px" }}>Iemand uitnodigen</Kop>
        <Veld waarde={nieuw.naam} op={(n) => zetNieuw({ ...nieuw, naam: n })} naam="Naam" maxLength={20} />
        <Veld waarde={nieuw.email} op={(e) => zetNieuw({ ...nieuw, email: e })} naam="E-mailadres" soort="email" autoComplete="off" />
        <Knop aan={!!nieuw.naam.trim() && nieuw.email.includes("@")} op={() => st.doe(async () => {
          const tekst = `Hoi ${nieuw.naam.trim()}! Doe je mee met De Spelkast? Elke dag zes puzzels, en spellen als Scrabble en Zeeslag tegen elkaar.\n\nZo doe je mee, op Android en iPhone: ${location.origin}\nLog in met ${nieuw.email.trim()}`;
          zetB(await st.stuur("beheer/leden", nieuw));
          zetNieuw({ naam: "", email: "" });
          await deel(st, tekst);
          await st.ververs();
        })}>Voeg toe en stuur uitnodiging</Knop>
        <Kop maat={20} stijl={{ margin: "24px 0 8px" }}>Voorraad puzzels</Kop>
        <Kaart stijl={{ padding: 14 }}>{b.voorraad.map((v) => <div key={v.spel} className="rij regel"><span style={{ flex: 1 }}>{v.naam}</span><b>nog {v.over} van {v.totaal}</b></div>)}<Klein stijl={{ marginTop: 6 }}>Is een voorraad op, dan komen de oudste puzzels terug.</Klein></Kaart>
      </>}
      <Knop vol={false} stijl={{ marginTop: 26 }} op={async () => { await meldAf(st).catch(() => {}); await st.stuur("uitloggen").catch(() => {}); st.uit(); }}>Uitloggen</Knop>
      <Klein stijl={{ margin: "14px 0 20px" }}>Webversie. Woordenlijst van OpenTaal (CC BY 3.0). Antwoorden van de quiz en Top 5 zijn nagezocht op Wikipedia. Kaarten van CBS en Kadaster (CC BY) en Natural Earth, plaatsen van Wikipedia en GeoNames.</Klein>
    </Schuif></Blad>
  );
}
