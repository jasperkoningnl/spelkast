import { APP } from "@/lib/versie";
import { ProefWoordje } from "@/web/proefwoordje";
import { Tegels } from "@/web/voortegels";

export const metadata = { alternates: { canonical: "/" } };

const RUGGEN = [["#2E9E6B", 78], ["#7A4FBF", 100], ["#2F7FD1", 64], ["#F08A24", 88], ["#D6453D", 108], ["#EDB51C", 72]] as const;
const PUZZELS: [string, string][] = [["woordle", "Woordje"], ["verbanden", "Verbanden"], ["strengen", "Strengen"], ["top5", "Top 5"], ["prikker", "Prikker"], ["kroontjes", "Kroontjes"], ["sudoku", "Sudoku"], ["dader", "De Dader"], ["lijntje", "Lijntje"], ["geluid", "Geluid"]];
const SPELLEN: [string, string][] = [["scrabble", "Woordbouwer"], ["quiz", "Quiz"], ["krabbel", "Krabbel"], ["zeeslag", "Zeeslag"], ["schaken", "Schaken"], ["dammen", "Dammen"], ["kamertje", "Kamertje"], ["letterbak", "Letterbak"]];
const SCHERMEN = [["1", "Vandaag, met de puzzels van de dag"], ["2", "Woordje, klaar in drie beurten"], ["3", "Samen, iemand uitdagen"], ["5", "Geluid, eerst 1 seconde"], ["6", "Kroontjes"]] as const;
// De Google-groep waarmee testers zich aanmelden voor de Play-versie.
// Link naar de Google-groep voor testers. Leeg zolang de groep nog niet bestaat.
const TESTGROEP: string = "https://groups.google.com/g/testers-spelkamer";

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
        <a className="knop" href="#android">Download voor Android</a>
        <a className="knop licht" href="/spelen">Speel in de browser</a>
      </div>

      <section className="blok">
        <h2>Probeer Woordje</h2>
        <p className="zacht">Raad het woord van vijf letters in zes beurten. Groen staat goed, oranje zit er wel in maar op een andere plek.</p>
        <ProefWoordje />
      </section>

      <h2>Elke dag tien puzzels</h2>
      <Tegels spellen={PUZZELS} />
      <h2>Acht spellen om de beurt</h2>
      <Tegels spellen={SPELLEN} />
      <p className="zacht">Je speelt in een kamer met mensen die je kent, met een stand per week, maand en jaar.</p>

      <div className="schermen" role="list" aria-label="Schermafbeeldingen">
        {SCHERMEN.map(([n, t]) => (
          <figure key={n} role="listitem">
            <img src={`/schermen/${n}.webp`} alt={t} width={320} height={693} loading="lazy" />
            <figcaption>{t}</figcaption>
          </figure>
        ))}
      </div>

      <h2 id="android">Android</h2>
      <a className="knop" href={APP.pad} download>
        Download de app (versie {APP.naam})
      </a>
      <p className="zacht">Je telefoon vraagt om toestemming en wil de app misschien eerst scannen. <a href="/installeren">Zo installeer je hem, stap voor stap</a>.</p>
      <p className="zacht">Het doel is om Spelkamer op F-Droid te lanceren, de winkel voor open-source apps. Tot die tijd download je hem hier.</p>

      <h2>iPhone, iPad of computer</h2>
      <a className="knop licht" href="/spelen">
        Open Spelkamer in de browser
      </a>
      <p className="zacht">Op een iPhone zet je hem daarna op je beginscherm, dan werkt hij als een gewone app.</p>

      <h2>Meetesten op Google Play</h2>
      <p>Spelkamer komt ook in Google Play. Google wil dat eerst minstens twaalf mensen de app twee weken testen.</p>
      {TESTGROEP ? (
        <a className="knop" href={TESTGROEP} target="_blank" rel="noopener">
          Word tester
        </a>
      ) : (
        <p className="knop uit">Aanmelden kan binnenkort</p>
      )}
      <p className="zacht">Je wordt lid van de Google-groep Spelkamer testers, met je Google-account. Als de test begint, krijg je een link naar Google Play. Afmelden kan altijd.</p>

      <h2>Wat er hierna komt</h2>
      <ul>
        <li>Spelen tegen mensen buiten je eigen kamer, met melden en blokkeren.</li>
        <li>Zien hoe je het doet ten opzichte van alle spelers, zoals &quot;beter dan 80 procent&quot;.</li>
        <li>Een maandbeker met goud, zilver en brons per dagpuzzel.</li>
        <li>De app in F-Droid en Google Play.</li>
      </ul>

      <footer>
        <p className="zacht">
          Spelkamer is open source (GPL-3.0). De code staat op <a href="https://github.com/jasperkoningnl/spelkast">GitHub</a>. Ideeën en fouten kun je kwijt in de Ideeënbus in de app.
        </p>
      </footer>
    </main>
  );
}
