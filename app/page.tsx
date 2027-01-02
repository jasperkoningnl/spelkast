import { APP } from "@/lib/versie";
import { ProefWoordje } from "@/web/proefwoordje";
import { Tegels } from "@/web/voortegels";
import { SchermSlider } from "@/web/schermslider";

export const metadata = { alternates: { canonical: "/" } };

const RUGGEN = [["#2E9E6B", 78], ["#7A4FBF", 100], ["#2F7FD1", 64], ["#F08A24", 88], ["#D6453D", 108], ["#EDB51C", 72]] as const;
const PUZZELS: [string, string][] = [["woordle", "Woordje"], ["verbanden", "Verbanden"], ["strengen", "Strengen"], ["top5", "Top 5"], ["prikker", "Prikker"], ["kroontjes", "Kroontjes"], ["sudoku", "Sudoku"], ["dader", "De Dader"], ["lijntje", "Lijntje"], ["geluid", "Geluid"], ["tijdlijn", "Tijdlijn"]];
const SPELLEN: [string, string][] = [["scrabble", "Woordbouwer"], ["quiz", "Quiz"], ["krabbel", "Krabbel"], ["zeeslag", "Zeeslag"], ["schaken", "Schaken"], ["dammen", "Dammen"], ["kamertje", "Kamertje"], ["letterbak", "Letterbak"]];
const SCHERMEN = [["1", "Vandaag, met de puzzels van de dag"], ["2", "Woordje, klaar in drie beurten"], ["3", "Samen, iemand uitdagen"], ["4", "Woordbouwer tegen Noor"], ["5", "Geluid, eerst 1 seconde"], ["6", "Kroontjes"], ["7", "Zeeslag"]] as const;
// De Google-groep waarmee testers zich aanmelden voor de Play-versie.
const TESTGROEP: string = "https://groups.google.com/g/testers-spelkamer";

// Eenvoudige eigen icoontjes, geen merklogo's.
const Telefoon = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><rect x="6" y="2" width="12" height="20" rx="3" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 7v7m-3-3 3 3 3-3" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /><path d="M10 18.5h4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
);
const Scherm = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><rect x="3" y="4" width="18" height="13" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M9 21h6M12 17v4" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /><path d="m10 8.5 4 2-4 2z" fill="currentColor" /></svg>
);
const STAPJES = [["Download", "Tik op Download en kies Toch downloaden."], ["Sta toe", "Geef je browser één keer toestemming."], ["Laat scannen", "Google checkt de app, daarna installeer je."]] as const;

export default function Voorpagina() {
  return (
    <main className="voor">
      <div className="kast" aria-hidden>
        {RUGGEN.map(([k, h]) => (
          <i key={k} style={{ background: k, height: h }} />
        ))}
      </div>
      <h1>Spelkamer</h1>
      <p className="intro">Elke dag dezelfde puzzels als je familie en vrienden, en spellen om de beurt tegen elkaar. Zonder reclame.</p>
      <div className="knoppen">
        <a className="knop" href="#android"><Telefoon /> Download voor Android</a>
        <a className="knop licht" href="/spelen"><Scherm /> iPhone, iPad of browser</a>
      </div>

      <SchermSlider schermen={SCHERMEN} />

      <h2>Elke dag elf puzzels</h2>
      <p>Iedereen in je kamer krijgt dezelfde puzzels. Daarna zie je wie het snelst was en wie de minste beurten nodig had.</p>
      <Tegels spellen={PUZZELS} />

      <section className="blok">
        <h2>Probeer Woordje</h2>
        <p className="zacht">Raad het woord van vijf letters in zes beurten. Groen staat goed, oranje zit er wel in maar op een andere plek.</p>
        <ProefWoordje />
      </section>

      <h2>Acht spellen om de beurt</h2>
      <p>Daag iemand uit en speel wanneer het jou uitkomt. Je hebt 72 uur voor je beurt, en per week, maand en jaar is er een stand met bekers.</p>
      <Tegels spellen={SPELLEN} />

      <h2 id="android">Android</h2>
      <a className="knop" href={APP.pad} download>
        <Telefoon /> Download de app (versie {APP.naam})
      </a>
      <a className="installeerkaart" href="/installeren">
        <span className="ikop">Installeren in drie stappen</span>
        <ol className="stapjes">
          {STAPJES.map(([t, u], i) => (
            <li key={t}><span className="stapnr">{i + 1}</span><b>{t}</b><span>{u}</span></li>
          ))}
        </ol>
        <span className="iverder">Bekijk de stappen met plaatjes →</span>
      </a>

      <h2>iPhone, iPad of computer</h2>
      <a className="knop licht" href="/spelen">
        <Scherm /> Open Spelkamer in de browser
      </a>
      <p className="zacht">Op een iPhone zet je hem daarna op je beginscherm, dan werkt hij als een gewone app.</p>

      <a className="testerskaart" href={TESTGROEP} target="_blank" rel="noopener">
        <span className="tlabel">Gezocht: testers</span>
        <span className="tkop">Help Spelkamer de Play Store in</span>
        <span className="ttekst">Google laat een nieuwe app pas toe als twaalf mensen hem eerst twee weken hebben gespeeld. Speel jij mee? Je krijgt de app als eerste via Google Play, met automatische updates, en jouw ideeën bepalen mee wat erin komt.</span>
        <span className="tknop">Ik doe mee →</span>
        <span className="tklein">Je wordt lid van een Google-groep met je Google-account. Afmelden kan altijd.</span>
      </a>

      <h2>Wat er hierna komt</h2>
      <ul>
        <li>Spelen tegen mensen buiten je eigen kamer, met melden en blokkeren.</li>
        <li>Zien hoe je het doet ten opzichte van alle spelers, zoals &quot;beter dan 80 procent&quot;.</li>
        <li>Een maandbeker met goud, zilver en brons per dagpuzzel.</li>
        <li>De app in F-Droid en Google Play.</li>
      </ul>

      <footer>
        <p className="zacht">
          Spelkamer is open source (GPL-3.0). De code staat op <a href="https://github.com/jasperkoningnl/spelkast">GitHub</a>. Ideeën en fouten kun je kwijt in de Ideeënbus in de app. <a href="/privacy">Privacy</a>
        </p>
      </footer>
    </main>
  );
}
