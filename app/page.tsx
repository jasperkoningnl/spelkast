import { APP } from "@/lib/versie";

const RUGGEN = [["#2E9E6B", 78], ["#7A4FBF", 100], ["#2F7FD1", 64], ["#F08A24", 88], ["#D6453D", 108], ["#EDB51C", 72]] as const;

export default function Voorpagina() {
  return (
    <main>
      <div className="kast" aria-hidden>
        {RUGGEN.map(([k, h]) => (
          <i key={k} style={{ background: k, height: h }} />
        ))}
      </div>
      <h1>De Spelkast</h1>
      <p>Elke dag vier puzzels, en Scrabble en quizzen tegen elkaar. Voor de familie, op Android.</p>
      <a className="knop" href={APP.pad} download>
        Download de app (versie {APP.naam})
      </a>
      <h2>Installeren</h2>
      <ol>
        <li>Open het bestand als het klaar is met downloaden.</li>
        <li>Vraagt je telefoon om toestemming voor onbekende apps? Zet die aan voor je browser en ga terug.</li>
        <li>Tik op Installeren en log in met het e-mailadres waarop je bent uitgenodigd.</li>
      </ol>
      <p className="zacht">Kom je er niet in? Dan staat je adres nog niet op de lijst. Vraag het aan degene die je deze link stuurde.</p>
    </main>
  );
}
