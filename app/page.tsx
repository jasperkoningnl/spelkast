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
      <h1>Spelkamer</h1>
      <p>Elke dag nieuwe puzzels, en spellen als Woordbouwer en schaken tegen elkaar. Voor familie en vrienden, op Android en iPhone.</p>
      <h2>iPhone of iPad</h2>
      <a className="knop" href="/spelen">
        Open Spelkamer
      </a>
      <p>Je ziet daar hoe je hem op je beginscherm zet. Daarna werkt hij als een gewone app. Op een computer speel je via dezelfde knop.</p>
      <h2>Android</h2>
      <a className="knop" href={APP.pad} download>
        Download de app (versie {APP.naam})
      </a>
      <ol>
        <li>Open het bestand als het klaar is met downloaden.</li>
        <li>Vraagt je telefoon om toestemming voor onbekende apps? Zet die aan voor je browser en ga terug.</li>
        <li>Tik op Installeren en log in met je e-mailadres.</li>
      </ol>
      <p className="zacht">Geen mail gekregen? Kijk in je map met spam en controleer of je adres klopt.</p>
    </main>
  );
}
