"use client";
import { useEffect, useState } from "react";
import { kanMelden, magMelden, meldAan, meldAf } from "./push";
import { deel, isApp, isApple, Lid, Los, mv, opslag, opsomming, Partij, PartijInfo, Thuis, useStaat, nogTijd } from "./staat";
import { KamerKop, Stappen, UitnodigKaart, UitnodigingKaart, useUitnodiging } from "./welkom";
import { Keuzelijst, Avatar, AVATARS, Venster, DoosTegel, Gezicht, Icoon, IcoonKnop, Kaart, Klein, Knop, Kop, LID, Blad, Patroon, Pil, Plank, Schuif, spelKleur, Veld } from "./ui";

export const UITLEG: Record<string, string> = {
  woordle: "Raad het woord van vijf letters in zes beurten. Groen staat goed, oranje zit in het woord maar op een andere plek.",
  verbanden: "Zestien woorden, vier groepen van vier. Pas op: sommige woorden lijken in meer groepen te passen. Je mag vier fouten maken.",
  strengen: "Zoek de themawoorden door letters aan elkaar te slepen, ook schuin. Elke letter hoort bij één woord. Het gele spangram raakt twee overkanten. Drie andere woorden leveren een hint op.",
  top5: "Kies de vijf goede antwoorden en zet ze op volgorde. Je hebt vijf pogingen.",
  scrabble: "Leg om de beurt een woord. Woorden worden nagekeken met de lijst van OpenTaal.",
  prikker: "Prik vijf plaatsen op een kaart zonder namen, van makkelijk naar lastig. Hoe dichterbij, hoe meer punten. De laatste twee tellen driedubbel.",
  kroontjes: "Zet in elke rij, elke kolom en elke kleur precies één kroon. Kronen mogen elkaar niet raken, ook niet schuin. Gokken is nooit nodig.",
  krabbel: "Teken een woord en laat de anderen raden wat het is. Je tekent en raadt wanneer het jou uitkomt.",
  zeeslag: "Leg je vloot klaar en breng die van de ander tot zinken. Je schiet drie keer per beurt.",
  sudoku: "Vul het bord zo dat elk cijfer van 1 tot en met 9 een keer voorkomt in elke rij, elke kolom en elk blok. Door de week is hij makkelijker dan in het weekend.",
  dader: "Er is een moord gepleegd. Zet alle verdachten met hun aanwijzingen op de plattegrond. In elke rij en elke kolom staat precies een persoon. Wie met het slachtoffer in de kamer was, heeft het gedaan.",
  schaken: "Zet de koning van de ander schaakmat. Tik een stuk aan en daarna het veld. Je hebt voor elke zet alle tijd.",
  dammen: "Dammen op het grote bord van tien bij tien. Slaan is verplicht, en altijd zo veel mogelijk stenen.",
  tijdlijn: "Zeven kaarten met een afbeelding, zonder jaartallen. De eerste ligt al op de lijn. Leg de andere een voor een op de goede plek: eerder of later dan wat er al ligt. Je hebt drie levens.",
  geluid: "Vijf geluiden. Je hoort meteen het hele geluid en mag drie keer raden. Typ wat je hoort en kies uit de lijst. Na een fout krijg je een tip. Hoe eerder goed, hoe meer punten.",
  lijntje: "Trek één lijn door alle vakken, langs de cijfers op volgorde. De lijn gaat recht, niet schuin, en komt nergens twee keer.",
  kamertje: "Zet om de beurt een lijn tussen twee stippen. Wie een kamertje dichtmaakt, krijgt het en mag nog een keer. De meeste kamertjes wint.",
  letterbak: "Drie minuten om woorden te vinden in zestien letters. Woorden die jullie allebei vinden, tellen niet. Lange woorden leveren meer op.",
  quiz: "Tien vragen, voor iedereen dezelfde. Je hebt 20 seconden per vraag en een snel goed antwoord levert meer op.",
};
const kent = (id: string) => id in UITLEG;

export const ZetOpBeginscherm = () => (
  <ol className="stappen">
    <li>Tik op de deelknop <Icoon n="deel" maat={20} titel="vierkant met een pijl omhoog" />. Zie je die niet, tik dan eerst op de drie puntjes.</li>
    <li>Kies <b>Zet op beginscherm</b> en tik op <b>Voeg toe</b>.</li>
    <li>Open Spelkamer vanaf je beginscherm en log daar in.</li>
  </ol>
);

export function Inloggen() {
  const st = useStaat();
  const [email, zetEmail] = useState("");
  const [code, zetCode] = useState("");
  const [verstuurd, zetVerstuurd] = useState(false);
  const [bezig, zetBezig] = useState(false);
  const [uitleg, zetUitleg] = useState(false);
  const [uitgenodigd, zetUitgenodigd] = useState(false);
  const u = useUitnodiging();
  useEffect(() => {
    zetEmail(opslag.lees("email") ?? "");
    zetUitgenodigd(!!opslag.lees("uitnodiging"));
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
      <div className="inlog-boven"><Kop maat={44} kleur="#fff">Spelkamer</Kop><p>{u?.van ? `${u.van.naam} nodigt je uit om mee te spelen.` : uitgenodigd ? "Je bent uitgenodigd om mee te spelen." : "Spelkamer speel je samen. Elke dag nieuwe puzzels, en spellen tegen familie, vrienden of collega's."}</p><Plank /></div>
      <div className="inlog-onder"><div>
        <NieuwAdres />
        {uitleg ? (
          <>
            <Kop maat={21}>Zet hem eerst op je beginscherm</Kop>
            <ZetOpBeginscherm />
            <Knop vol={false} op={() => zetUitleg(false)}>Liever in de browser spelen</Knop>
          </>
        ) : !verstuurd ? (
          <>
            {uitgenodigd ? (u ? <UitnodigingKaart u={u} /> : null) : <Stappen nu={1} />}
            <Veld waarde={email} op={zetEmail} naam="Je e-mailadres" soort="email" autoComplete="email" klaar={vraag} />
            <Knop op={vraag} aan={!bezig && email.includes("@")}>{bezig ? "Bezig" : uitgenodigd ? "Doe mee" : "Stuur mij een inlogcode"}</Knop>
            <Klein>{uitgenodigd ? "Je krijgt een code in je mail. Daarna zit je meteen in de kamer." : "Al een uitnodiging gekregen? Tik op de link in je bericht, dan kom je meteen in die Spelkamer."}</Klein>
          </>
        ) : (
          <>
            {!uitgenodigd && <Stappen nu={2} />}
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

/** Op het oude adres: Spelkamer is verhuisd. Je login gaat niet mee, dus daar log je een keer opnieuw in. */
export function NieuwAdres() {
  const [oud, zet] = useState(false);
  useEffect(() => zet(location.hostname === "spelkast.vercel.app"), []);
  if (!oud) return null;
  return (
    <Kaart stijl={{ marginTop: 14, borderColor: "var(--top5)" }} op={() => void (location.href = "https://spelkamer.eu/spelen")}>
      <b>Spelkamer heeft een nieuw adres</b>
      <Klein>Speel voortaan op spelkamer.eu. Je logt daar een keer opnieuw in met je mailadres; je stand en bekers blijven gewoon staan. Staat Spelkamer op je beginscherm, zet dan het nieuwe adres erop en haal het oude weg. Tik om te gaan.</Klein>
    </Kaart>
  );
}

export function Vandaag({ t }: { t: Thuis }) {
  const st = useStaat();
  const dag = new Intl.DateTimeFormat("nl-NL", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${t.dag}T12:00:00Z`));
  const beurt = t.partijen.filter((p) => mijnBeurt(t, p));
  const vast = t.dagspellen.slice(0, t.favorieten.dag.length), meer = t.dagspellen.slice(vast.length);
  const rijen = [vast.slice(0, 2), vast.slice(2, 4), vast.slice(4)].filter((r) => r.length);
  return (
    <Schuif>
      <KamerKop t={t} onder={dag[0].toUpperCase() + dag.slice(1)} rechts={<>
        {t.reeks > 0 && t.alleen !== 0 && <span className="vlam"><Icoon n="vlam" maat={20} kleur="var(--top5)" titel="Dagen op rij" />{t.reeks}</span>}
        <button type="button" className="kaal" aria-label="Profiel" onClick={() => st.naar({ s: "profiel" })}><Gezicht lid={t.ik} maat={42} /></button>
      </>} />
      <NieuwAdres />
      <UitnodigKaart t={t} waar="vandaag" />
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
                      {mijn ? <span className="score" role="img" aria-label={`${mijn.punten} punten`}><Icoon n="vink" maat={14} kleur={spelKleur(d.id)} />{mijn.punten}</span> : <Pil achter="#fff" voor="#12282D">{d.status === "bezig" ? "Ga verder" : "Speel"}</Pil>}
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
      <div className="rij midden" style={{ marginBottom: 8 }}><Kop maat={21} stijl={{ flex: 1 }}>{meer.length ? "Meer puzzels" : ""}</Kop><button type="button" className="pil" onClick={() => st.naar({ s: "favorieten", soort: "dag" })}>Kies je favorieten</button></div>
      <div className="meerspellen">{meer.map((d) => {
        const mijn = d.uitslagen.find((u) => u.lid === t.ik.id);
        return <button type="button" key={d.id} onClick={() => st.naar({ s: "dag", spel: d.id })}><DoosTegel id={d.id} maat={48} /><span><b>{d.naam}</b><Klein>{mijn ? `${mijn.punten} punten` : d.status === "bezig" ? "Ga verder" : d.gespeeld.length ? `${d.gespeeld.length} gespeeld` : "Speel"}</Klein></span>{mijn && <Icoon n="vink" maat={18} kleur="var(--juist)" titel="klaar" />}</button>;
      })}</div>
      {beurt.length > 0 && <Kop maat={21} stijl={{ marginTop: 22 }}>Jij bent aan de beurt</Kop>}
      <div className="lijst">{beurt.map((p) => <PartijRegel key={p.id} t={t} p={p} />)}</div>
    </Schuif>
  );
}

// Bij veel spelers alleen de eerste twee namen.
const kort = (n: string[]) => (n.length > 3 ? `${n.slice(0, 2).join(", ")} en ${n.length - 2} anderen` : opsomming(n));

// Bij schaken en dammen zegt een score niets.
const rijtjes = <T,>(l: T[]) => l.reduce<T[][]>((r, x, i) => (i % 2 ? r[r.length - 1].push(x) : r.push([x]), r), []);
const uitslagTekst = (t: Thuis, p: PartijInfo, ander: string) => (!["schaken", "dammen"].includes(p.spel) ? null : p.spelers.every((s) => s.plek === 1) ? "Remise" : p.spelers.find((s) => s.plek === 1)?.id === t.ik.id ? "Jij hebt gewonnen" : `${ander} heeft gewonnen`);

function PartijRegel({ t, p }: { t: Thuis; p: PartijInfo }) {
  const st = useStaat();
  const anderen = p.spelers.filter((s) => s.id !== t.ik.id);
  const eerste = p.klaar && p.spelers.find((s) => s.id === t.ik.id)?.plek === 1;
  const open = () => st.naar({ s: "partij", id: p.id, spel: p.spel });
  if (p.uitdaging) {
    const tot = p.spelers.filter((s) => s.aanZet && (s.id === t.ik.id || !mijnBeurt(t, p))).flatMap((s) => (s.tot ? [s.tot] : []));
    return (
      <Kaart stijl={{ padding: 12 }}>
        <div className="rij midden"><DoosTegel id={p.spel} maat={52} /><div style={{ flex: 1, minWidth: 0 }}><b>{st.lid(p.door).naam} daagt je uit voor {t.duels.find((d) => d.id === p.spel)?.naam ?? p.spel}</b>
          <Klein>{mijnBeurt(t, p) ? "Jij mag meteen beginnen" : `${kort(anderen.filter((s) => s.aanZet).map((s) => st.lid(s.id).naam))} is eerst aan de beurt`}{nogTijd(tot)}{anderen.length > 1 && `. Ook ${kort(anderen.filter((s) => s.id !== p.door).map((s) => st.lid(s.id).naam))} ${anderen.length > 2 ? "zijn" : "is"} gevraagd`}</Klein></div></div>
        <div className="rij" style={{ marginTop: 10 }}>
          <Knop vol={false} op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>(`partijen/${p.id}/weiger`); st.zeg("Geweigerd. Dit kost je geen punten."); })}>Weiger</Knop>
          <Knop kleur={spelKleur(p.spel)} op={open}>{mijnBeurt(t, p) ? "Doe mee" : "Bekijk"}</Knop>
        </div>
      </Kaart>
    );
  }
  const naam = t.duels.find((d) => d.id === p.spel)?.naam ?? p.spel;
  if (p.klaar) {
    const ik = p.spelers.find((s) => s.id === t.ik.id);
    const tekst = uitslagTekst(t, p, st.lid(anderen[0].id).naam) ?? (p.spelers.length === 2 ? `${ik?.score ?? 0} tegen ${anderen[0].score}` : `${ik?.score ?? 0} punten, ${ik?.plek ?? p.spelers.length}e van ${p.spelers.length}`);
    return (
      <Kaart op={open} stijl={{ padding: 10 }}>
        <span className="rij midden">
          <DoosTegel id={p.spel} maat={44} />
          <span style={{ flex: 1, minWidth: 0 }}><b className="eenregel">{naam}</b><Klein>{tekst}</Klein></span>
          <span className="gezichten" role="img" aria-label={`met ${kort(anderen.map((s) => st.lid(s.id).naam))}`}>{anderen.slice(0, anderen.length > 3 ? 2 : 3).map((s) => <Gezicht key={s.id} lid={st.lid(s.id)} maat={26} rand />)}{anderen.length > 3 && <span className="gezicht rand meer" role="img" aria-label={`en ${anderen.length - 2} anderen`}>+{anderen.length - 2}</span>}</span>
          {eerste && <Pil achter="var(--goed)" voor="#fff">{p.spelers.filter((s) => s.plek === 1).length > 1 ? "Gelijk" : "Gewonnen"}</Pil>}
        </span>
      </Kaart>
    );
  }
  return (
    <Kaart op={open} stijl={{ padding: 12 }}>
      <span className="rij midden">
        <DoosTegel id={p.spel} maat={52} />
        <span style={{ flex: 1, minWidth: 0 }}>
          <b>{naam} met {kort(anderen.map((s) => st.lid(s.id).naam))}</b>
          <Klein>{(mijnBeurt(t, p) ? "Jij bent aan de beurt" : `Wacht op ${kort(anderen.filter((s) => s.aanZet).map((s) => st.lid(s.id).naam))}`) + nogTijd(p.spelers.filter((s) => s.aanZet && (s.id === t.ik.id || !mijnBeurt(t, p))).flatMap((s) => (s.tot ? [s.tot] : [])))}</Klein>
        </span>
        {mijnBeurt(t, p) && <span className="stip" style={{ background: spelKleur(p.spel) }} />}
      </span>
    </Kaart>
  );
}

export function Samen({ t }: { t: Thuis }) {
  const st = useStaat();
  const daagt = t.partijen.filter((p) => p.uitdaging);
  const mijn = t.partijen.filter((p) => !p.uitdaging && mijnBeurt(t, p));
  const wacht = t.partijen.filter((p) => !p.klaar && !p.uitdaging && !mijn.includes(p));
  const af = t.partijen.filter((p) => p.klaar);
  const alleDuels = t.duels.filter((d) => kent(d.id)), favs = alleDuels.filter((d) => t.favorieten.samen.includes(d.id)), meer = alleDuels.filter((d) => !t.favorieten.samen.includes(d.id));
  const telling = (id: string) => { const lopend = t.partijen.filter((p) => p.spel === id && !p.klaar && !p.uitdaging); return { lopend, beurt: lopend.filter((p) => mijnBeurt(t, p)).length }; };
  const [alles, zetAlles] = useState(false);
  const groep = ([kop, l, meer]: [string, PartijInfo[], React.ReactNode?]) => l.length > 0 && <div key={kop} style={{ marginTop: 22 }}><Kop maat={20}>{kop}</Kop><div className="lijst">{l.map((p) => <PartijRegel key={p.id} t={t} p={p} />)}</div>{meer}</div>;
  // De Samen-spellen gaan open zodra de kamer drie spelers heeft.
  const k = st.kamer(t), open = !!k?.gestart;
  return (
    <Schuif>
      <KamerKop t={t} titel="Samen" rechts={open && <Knop icoon="plus" stijl={{ width: "auto", flex: "none" }} op={() => st.naar({ s: "nieuw" })}>Daag uit</Knop>} />
      {open ? <Klein stijl={{ marginTop: 8 }}>Speel om de beurt. Laat je je beurt 72 uur liggen, dan verlies je.</Klein> : <UitnodigKaart t={t} waar="samen" />}
      {groep(["Je bent uitgedaagd", daagt])}
      {groep(["Jij bent aan de beurt", mijn])}
      <Kop maat={20} stijl={{ margin: "22px 0 8px" }}>{open ? "Daag iemand uit" : "Samen-spellen"}</Kop>
      {rijtjes(favs).map((rij, i) => (
        <div key={i} className="kastplank">
          <div>{rij.map((d) => {
            const { lopend, beurt } = telling(d.id);
            const kleur = open ? spelKleur(d.id) : "var(--zacht)";
            return (
              <button type="button" key={d.id} className={`doos${open ? "" : " dicht"}`} disabled={!open} aria-label={open ? undefined : `${d.naam}, gaat open bij ${k?.min ?? 3} spelers`} style={{ background: kleur }} onClick={() => st.naar({ s: "nieuw", spel: d.id })}>
                <Patroon id={d.id} h={116} />
                {!open && k && <span className="slotje">{k.leden.length} van {k.min}</span>}
                <span className="doos-onder" style={{ background: kleur }}>
                  <span className="kop eenregel past" style={{ ["--n" as string]: d.naam.length }}>{d.naam}</span>
                  <span className="doos-rij">
                    {open ? <Pil achter="#fff" voor="#12282D">{lopend.length ? `${lopend.length} lopend` : "Daag uit"}</Pil> : <span />}
                    {beurt > 0 && <span className="beurtstip" role="img" aria-label={beurt > 1 ? `Jij bent ${beurt} keer aan de beurt` : "Jij bent aan de beurt"}><i style={{ background: spelKleur(d.id) }} />{beurt > 1 && beurt}</span>}
                  </span>
                </span>
              </button>
            );
          })}</div>
          <b />
        </div>
      ))}
      <div className="rij midden" style={{ margin: "4px 0 8px" }}><Kop maat={20} stijl={{ flex: 1 }}>{meer.length ? "Meer spellen" : ""}</Kop>{open && <button type="button" className="pil" onClick={() => st.naar({ s: "favorieten", soort: "samen" })}>Kies je favorieten</button>}</div>
      <div className="meerspellen">{meer.map((d) => {
        const { lopend, beurt } = telling(d.id);
        return <button type="button" key={d.id} disabled={!open} className={open ? "" : "dicht"} onClick={() => st.naar({ s: "nieuw", spel: d.id })}><DoosTegel id={d.id} maat={48} /><span><b>{d.naam}</b><Klein>{!open ? "Nog op slot" : lopend.length ? `${lopend.length} lopend` : "Daag uit"}</Klein></span>{beurt > 0 && <span className="stip" role="img" aria-label="Jij bent aan de beurt" style={{ background: spelKleur(d.id) }} />}</button>;
      })}</div>
      {groep(["Wachten op de ander", wacht])}
      {groep(["Afgelopen", alles ? af : af.slice(0, 3), af.length > 3 && <button type="button" className="pil" style={{ marginTop: 10 }} onClick={() => zetAlles(!alles)}>{alles ? "Toon minder" : `Toon alles (${af.length})`}</button>])}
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
  // Alleen wie nu met je in een kamer zit.
  const genoten = new Set(t.kamers.filter((k) => k.gestart).flatMap((k) => k.leden.map((m) => m.id)));
  const anderen = t.leden.filter((l) => l.actief && l.id !== t.ik.id && genoten.has(l.id));
  const kies = (id: number) => {
    zet(gekozen.includes(id) ? [] : [id]); // altijd een tegen een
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
        <Kop maat={20}>Tegen wie?</Kop>
        {!anderen.length && <Klein>Er zit nog niemand anders in je kamers. Nodig iemand uit bij Stand, Kamer.</Klein>}
        <div className="lijst" role="radiogroup" aria-label="Tegen wie?">
          {anderen.map((l) => (
            <button type="button" key={l.id} role="radio" aria-checked={gekozen.includes(l.id)} className="keus" style={{ borderColor: gekozen.includes(l.id) ? spelKleur(spel) : undefined }} onClick={() => kies(l.id)}>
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

type Suggestie = { id: number; lid: number; tekst: string; soort?: string; spel?: string | null; status: string; stemmen: number; ikStem: boolean };
const SOORTEN: [string, string][] = [["spel", "Nieuw spel"], ["verbetering", "Bestaand spel"], ["app", "De app"], ["overig", "Overig"]];
export function Ideeen({ t }: { t: Thuis }) {
  const st = useStaat();
  const [lijst, zet] = useState<Suggestie[]>([]);
  const [tekst, zetTekst] = useState("");
  const [soort, zetSoort] = useState("");
  const [spel, zetSpel] = useState("");
  const spellen: [string, string][] = [...t.dagspellen, ...t.duels].map((s) => [s.id, s.naam]);
  const spelNaam = (id?: string | null) => spellen.find(([x]) => x === id)?.[1];
  const klaar = !!soort && (soort !== "verbetering" || !!spel) && tekst.trim().length >= 3;
  const haal = (w: Promise<{ suggesties: Suggestie[] }>) => st.doe(async () => zet((await w).suggesties));
  useEffect(() => void haal(st.haal("suggesties")), []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Schuif>
      <Kop maat={30}>Ideeën</Kop>
      <Klein stijl={{ marginBottom: 14 }}>Een idee voor een nieuw spel, of voor iets wat beter kan? Stuur het in. Het komt rechtstreeks bij de maker binnen.</Klein>
      <Keuzelijst naam="Waar gaat je idee over?" leeg="Kies" waarde={soort} op={(x) => { zetSoort(x); if (x !== "verbetering") zetSpel(""); }} opties={SOORTEN} />
      {soort === "verbetering" && <Keuzelijst naam="Welk spel?" leeg="Kies een spel" waarde={spel} op={zetSpel} opties={spellen} />}
      <Veld waarde={tekst} op={zetTekst} naam="Jouw idee" regels={3} maxLength={300} />
      <Knop aan={klaar} op={() => st.doe(async () => { zet((await st.stuur<{ suggesties: Suggestie[] }>("suggesties", { tekst, soort, spel: soort === "verbetering" ? spel : undefined })).suggesties); zetTekst(""); zetSoort(""); zetSpel(""); st.zeg("Verstuurd, dank je wel"); })}>Stuur in</Knop>
      {lijst.length > 0 && <Kop maat={20} stijl={{ margin: "24px 0 8px" }}>{t.ik.beheerder ? "Alle ideeën" : "Jouw ideeën"}</Kop>}
      {lijst.length > 0 && <Klein stijl={{ marginBottom: 8 }}>Een idee dat gemaakt is of niet doorgaat, verdwijnt na 30 dagen uit deze lijst.</Klein>}
      <div className="lijst">
        {lijst.map((s) => (
          <Kaart key={s.id} stijl={{ padding: 12 }}>
            <b>{s.tekst}</b>
            <Klein>{SOORTEN.find(([id]) => id === s.soort)?.[1] ?? "Overig"}{spelNaam(s.spel) ? ` (${spelNaam(s.spel)})` : ""}{t.ik.beheerder ? `, van ${st.lid(s.lid).naam}` : ""}{s.status === "gemaakt" ? ", gemaakt" : s.status === "nee" ? ", gaat niet door" : ""}</Klein>
            {t.ik.beheerder && <div className="rij" style={{ marginTop: 8 }}>{[["open", "Open"], ["gemaakt", "Gemaakt"], ["nee", "Niet"]].map(([id, n]) => <button type="button" key={id} className={`pil ${s.status === id ? "aan" : ""}`} onClick={() => haal(st.stuur(`beheer/suggesties/${s.id}`, { status: id }))}>{n}</button>)}</div>}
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
  const [weg, zetWeg] = useState(false);
  const [bewerk, zetBewerk] = useState(false);
  const [meld, zetMeld] = useState<boolean | null>(null);
  const [b, zetB] = useState<BeheerInfo | null>(null);
  const [app, zetApp] = useState(true);
  useEffect(() => {
    zetMeld(kanMelden() ? magMelden() : null);
    zetApp(!isApple() || isApp());
    if (t.ik.beheerder) st.doe(async () => zetB(await st.haal("beheer")));
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Blad titel="Profiel"><Schuif>
      {/* Eerst alleen naam en plaatje; aanpassen pas na Bewerk. */}
      {!bewerk && <div className="rij midden"><Gezicht lid={t.ik} maat={64} /><div style={{ flex: 1, minWidth: 0 }}><Kop maat={22}>{t.ik.naam}</Kop>{t.ik.beheerder && <Klein>Maker van de app</Klein>}</div>
        <button type="button" className="pil" onClick={() => { zetNaam(t.ik.naam); zetKleur(t.ik.kleur); zetAvatar(t.ik.avatar ?? ""); zetBewerk(true); }}>Bewerk</button></div>}
      {bewerk && <>
      <div className="rij midden"><Gezicht lid={{ naam: naam.trim() || "?", kleur, avatar }} maat={64} /><div style={{ flex: 1 }}><Veld waarde={naam} op={zetNaam} naam="Je naam" maxLength={20} /></div></div>
      <Klein stijl={{ marginTop: 6 }}>Gebruik liever geen achternaam. Andere spelers zien je naam.</Klein>
      <div className="kleuren" role="radiogroup" aria-label="Kleur">{LID.map((k, i) => <button type="button" key={k} role="radio" aria-checked={i === kleur} aria-label={`Kleur ${i + 1}`} onClick={() => zetKleur(i)}><i style={{ background: k }} /></button>)}</div>
      <div role="radiogroup" aria-label="Plaatje">
        <div className="avatars" style={{ marginTop: 10 }}>
          {<button type="button" role="radio" aria-checked={!avatar} aria-label="Je eerste letter" onClick={() => zetAvatar("")}><i style={{ background: LID[kleur] }}>{[...(naam.trim() || "?")][0].toUpperCase()}</i></button>}
          {AVATARS.map((a) => <button type="button" key={a.id} role="radio" aria-checked={avatar === a.id} aria-label={a.naam} onClick={() => zetAvatar(a.id)}><i style={{ background: LID[kleur] }}><Avatar id={a.id} /></i></button>)}
        </div>
      </div>
      <Knop aan={!!naam.trim() && (naam.trim() !== t.ik.naam || kleur !== t.ik.kleur || avatar !== (t.ik.avatar ?? ""))} op={() => st.doe(async () => { st.thuis = await st.stuur<Thuis>("profiel", { naam, kleur, avatar }); st.zeg("Bewaard"); zetBewerk(false); })}>Bewaar</Knop>
      <Knop vol={false} op={() => zetBewerk(false)}>Annuleer</Knop>
      </>}
      <Kaart stijl={{ marginTop: 18 }}>
        <b>Spelkamers</b>
        <Klein>{t.kamers.length ? "Je zit nu in:" : "Je zit nog in geen spelkamer."}</Klein>
        {t.kamers.map((k) => <button type="button" key={k.id} className="rij midden kamerregel" onClick={() => st.naar({ s: "kamer", id: k.id })}><b style={{ flex: 1, textAlign: "left" }}>{k.naam}</b><Klein>{k.ikBeheer ? "beheerder" : `${k.leden.length} spelers`}</Klein></button>)}
        <Knop stijl={{ marginTop: 10 }} op={() => st.naar({ s: "kamers" })}>Open een nieuwe spelkamer</Knop>
        <button type="button" className="weglink" style={{ color: "var(--zacht)", marginTop: 4 }} onClick={() => st.naar({ s: "kamers" })}>Ik heb een uitnodiging</button>
      </Kaart>
      <Kaart stijl={{ marginTop: 10 }} op={() => st.naar({ s: "kast", id: t.ik.id })}><b>Jouw prijzenkast</b><Klein>Bekijk welke bekers je hebt en welke er nog te winnen zijn.</Klein></Kaart>
      <Kaart stijl={{ marginTop: 10 }} op={() => st.naar({ s: "favorieten" })}><b>Favorieten</b><Klein>Kies welke spellen bovenaan staan, en in welke volgorde.</Klein></Kaart>
      {!app && <Kaart stijl={{ marginTop: 18 }}><b>Zet Spelkamer op je beginscherm</b><Klein>Dan opent hij als een app en kun je meldingen krijgen.</Klein><ZetOpBeginscherm /></Kaart>}
      {meld === false && app && <Kaart stijl={{ marginTop: 18 }} op={() => st.doe(async () => {
        if (await meldAan(st).catch((e: Los) => { if (e?.status) throw e; return false; })) { zetMeld(true); st.zeg("Meldingen staan aan"); } else st.zeg("Zet meldingen eerst aan bij de instellingen van je telefoon");
      })}><b>Meldingen staan uit</b><Klein>Tik om ze aan te zetten. Dan hoor je het als je aan de beurt bent.</Klein></Kaart>}
      {b && <>
        <Kop maat={24} stijl={{ marginTop: 28 }}>Maker van de app</Kop>
        <Klein>Dit deel zie alleen jij.</Klein>
        <Kop maat={20} stijl={{ margin: "14px 0 8px" }}>Alle spelers van de app</Kop>
        <Kaart stijl={{ padding: 14 }}>{b.leden.map((l) => (
          <div key={l.id} className="rij midden regel"><Gezicht lid={l} maat={32} /><div style={{ flex: 1, minWidth: 0, opacity: l.actief ? 1 : 0.6 }}><b>{l.naam}</b><Klein stijl={{ overflowWrap: "anywhere" }}>{l.email}{!l.actief && ", uitgezet"}</Klein></div>
            {l.id !== t.ik.id && <button type="button" className="pil" onClick={() => st.doe(async () => zetB(await st.stuur(`beheer/leden/${l.id}`, { actief: !l.actief })))}>{l.actief ? "Zet uit" : "Zet aan"}</button>}</div>))}
        </Kaart>
        <Kop maat={20} stijl={{ margin: "24px 0 8px" }}>Voorraad puzzels</Kop>
        <Kaart stijl={{ padding: 14 }}>{b.voorraad.map((v) => <div key={v.spel} className="rij regel"><span style={{ flex: 1 }}>{v.naam}</span><b>nog {v.over} van {v.totaal}</b></div>)}<Klein stijl={{ marginTop: 6 }}>Is een voorraad op, dan komen de oudste puzzels terug.</Klein></Kaart>
      </>}
      <Kaart stijl={{ marginTop: 18 }} op={() => st.naar({ s: "over" })}><b>Over Spelkamer</b><Klein>Wie de app maakt, waar de puzzels vandaan komen en wat er met je gegevens gebeurt.</Klein></Kaart>
      <Knop vol={false} stijl={{ marginTop: 26 }} op={async () => { await meldAf(st).catch(() => {}); await st.stuur("uitloggen").catch(() => {}); st.uit(); }}>Uitloggen</Knop>
      <button type="button" className="weglink" onClick={() => zetWeg(true)}>Account verwijderen</button>
      {weg && <Venster titel="Account verwijderen" dicht={() => zetWeg(false)}>
        <p>Je naam, mailadres, plaatje en ideeën worden gewist. Je gespeelde potjes blijven anoniem staan als Oud-speler. Dit kan niet ongedaan worden gemaakt.</p>
        <Knop kleur="var(--scrabble)" op={() => st.doe(async () => { await meldAf(st).catch(() => {}); await st.stuur("account/verwijder", { zeker: true }); st.uit(); })}>Ja, verwijder mijn account</Knop>
        <Knop vol={false} op={() => zetWeg(false)}>Toch niet</Knop>
      </Venster>}
      <Klein stijl={{ margin: "14px 0 20px" }}>Webversie</Klein>
    </Schuif></Blad>
  );
}

export function Over() {
  return (
    <Blad titel="Over Spelkamer"><Schuif>
      <p>Spelkamer is gemaakt door Jasper Koning, voor familie en vrienden die elke dag een paar puzzels doen en elkaar uitdagen. Er is geen reclame en er wordt niets gevolgd.</p>
      <Kop maat={20} stijl={{ margin: "20px 0 6px" }}>Je gegevens</Kop>
      <p>Je mailadres wordt alleen gebruikt om in te loggen. Andere spelers zien je naam, je plaatje en je uitslagen, nooit je mailadres. Bij je profiel kun je je account verwijderen. Alles staat op <a href="https://spelkamer.eu/privacy" target="_blank" rel="noopener">spelkamer.eu/privacy</a>.</p>
      <Kop maat={20} stijl={{ margin: "20px 0 6px" }}>Bronnen</Kop>
      <Klein>Woordenlijst van OpenTaal (BSD en CC BY 3.0). Antwoorden van de quiz en Top 5 en de jaartallen van Tijdlijn zijn nagezocht op Wikipedia (CC BY-SA). Plaatsen voor Prikker komen van Wikipedia (CC BY-SA) en GeoNames (CC BY 4.0), kaarten van Natural Earth (publiek domein) en de provinciegrenzen van CBS en Kadaster via PDOK (CC BY 4.0). Geluiden voor Geluid komen van SoundBible (publiek domein en CC BY 3.0, de maker staat bij elk geluid) en de Amerikaanse National Park Service (publiek domein). Schaakregels van chess.js (BSD). Lettertypen Bricolage Grotesque en Figtree (OFL).</Klein>
      <Kop maat={20} stijl={{ margin: "20px 0 6px" }}>Broncode</Kop>
      <Klein stijl={{ marginBottom: 24 }}>Spelkamer is vrije software onder de GNU GPL, versie 3.</Klein>
    </Schuif></Blad>
  );
}
