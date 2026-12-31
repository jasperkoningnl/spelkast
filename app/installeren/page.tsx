import { APP } from "@/lib/versie";
import { Voorbeeld } from "./voorbeeld";

export const metadata = { title: "Spelkamer installeren op Android", alternates: { canonical: "/installeren" } };

type Stap = { titel: string; tekst: string; beeld: Parameters<typeof Voorbeeld>[0]["soort"]; soms?: string };

const STAPPEN: Stap[] = [
  { titel: "Download de app", beeld: "download", tekst: "Tik hierboven op Download. Chrome waarschuwt dat een apk schadelijk kan zijn, omdat hij niet uit Google Play komt. Kies Toch downloaden." },
  { titel: "Open het bestand", beeld: "installeer", tekst: "Tik op de melding dat de download klaar is, of open spelkamer.apk in je map Downloads. Krijg je meteen de vraag of je Spelkamer wilt installeren, ga dan door naar stap 5." },
  { titel: "Geef je browser toestemming", beeld: "toestemming", soms: "Alleen de eerste keer", tekst: "Android installeert niet zomaar apps van buiten Google Play. Tik op Instellingen." },
  { titel: "Zet Toestaan van deze bron aan", beeld: "schakelaar", soms: "Alleen de eerste keer", tekst: "Je ziet het scherm Onbekende apps installeren voor de app waarmee je downloadde, meestal Chrome. Zet de schakelaar aan en ga terug." },
  { titel: "Laat Play Protect de app scannen", beeld: "scan", tekst: "Google kent Spelkamer nog niet, omdat hij niet in Google Play staat. Kies App scannen. Na een paar seconden kun je verder met installeren." },
  { titel: "Installeer en open", beeld: "installeer", tekst: "Tik op Installeren en daarna op Openen." },
  { titel: "Log in met je mail", beeld: "code", tekst: "Vul je e-mailadres in. Je krijgt een code per mail, die typ je in de app. Een wachtwoord is er niet." },
];

export default function Installeren() {
  return (
    <main className="voor">
      <p><a href="/">← Spelkamer</a></p>
      <h1>Installeren op Android</h1>
      <p className="intro">Spelkamer staat nog niet in Google Play, dus je telefoon stelt een paar extra vragen. Dat is normaal voor elke app van buiten de winkel.</p>
      <a className="knop" href={APP.pad} download>Download de app (versie {APP.naam})</a>
      <p className="zacht">De schermen hieronder zijn nagetekend. Op jouw telefoon kunnen de woorden en kleuren iets anders zijn.</p>

      <ol className="stappen">
        {STAPPEN.map((s, i) => (
          <li key={i}>
            <div className="staptekst">
              <h2><span className="stapnr">{i + 1}</span>{s.titel}</h2>
              {s.soms && <span className="soms">{s.soms}</span>}
              <p>{s.tekst}</p>
            </div>
            <Voorbeeld soort={s.beeld} />
          </li>
        ))}
      </ol>

      <h2>Heb je een Samsung?</h2>
      <div className="stappen los">
        <div className="staptekst">
          <p>Op nieuwere Galaxy-telefoons staat Automatisch blokkeren aan. Die houdt elke app van buiten Google Play en de Galaxy Store tegen, ook als je alles hierboven hebt gedaan.</p>
          <p>Ga naar Instellingen, dan Beveiliging en privacy, dan Automatisch blokkeren, en zet hem uit. Installeer Spelkamer en zet hem daarna weer aan als je wilt.</p>
        </div>
        <Voorbeeld soort="samsung" />
      </div>

      <h2>Updates</h2>
      <p>Spelkamer zegt het zelf als er een nieuwe versie is. De eerste keer vraagt je telefoon dan of Spelkamer apps mag installeren; zet ook daar Toestaan van deze bron aan. Play Protect kan bij een nieuwe versie opnieuw om een scan vragen.</p>

      <h2>Lukt het niet?</h2>
      <p className="zacht">Geen mail gekregen? Kijk in je map met spam en controleer je adres. Wil je geen app installeren? <a href="/spelen">Speel dan in de browser</a>, met hetzelfde account.</p>
    </main>
  );
}
