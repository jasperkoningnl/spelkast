// Nagetekende voorbeeldschermen van Android. De echte teksten verschillen per telefoon en versie.
type Soort = "download" | "toestemming" | "schakelaar" | "samsung" | "scan" | "installeer" | "code";

const Knop = ({ t, vol }: { t: string; vol?: boolean }) => <span className={`vk ${vol ? "vol" : ""}`}>{t}</span>;

function Venster({ titel, tekst, knoppen, icoon }: { titel: string; tekst?: string; knoppen: React.ReactNode; icoon?: React.ReactNode }) {
  return (
    <div className="vvenster">
      {icoon && <div className="vicoon">{icoon}</div>}
      <b>{titel}</b>
      {tekst && <p>{tekst}</p>}
      <div className="vknoppen">{knoppen}</div>
    </div>
  );
}

const Schild = () => (
  <svg viewBox="0 0 24 24" width="28" height="28" aria-hidden><path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5z" fill="#1a73e8" /><path d="m8.5 12 2.5 2.5 4.5-5" stroke="#fff" strokeWidth="2" fill="none" strokeLinecap="round" /></svg>
);
const Logo = () => (
  <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden><rect width="24" height="24" rx="6" fill="#0e4a52" /><rect x="5" y="9" width="3" height="9" rx="1" fill="#23875a" /><rect x="9" y="6" width="3" height="12" rx="1" fill="#7446ba" /><rect x="13" y="10" width="3" height="8" rx="1" fill="#2472be" /><rect x="17" y="7" width="3" height="11" rx="1" fill="#c96310" /></svg>
);

export function Voorbeeld({ soort }: { soort: Soort }) {
  let inhoud: React.ReactNode;
  if (soort === "download")
    inhoud = <div className="vonder"><p>Dit bestandstype kan schadelijk zijn. Wil je spelkamer.apk toch downloaden?</p><div className="vknoppen"><Knop t="Annuleren" /><Knop t="Toch downloaden" vol /></div></div>;
  else if (soort === "toestemming")
    inhoud = <Venster titel="Installatie geblokkeerd" tekst="Je telefoon staat om veiligheidsredenen niet toe dat apps van deze bron worden geïnstalleerd." knoppen={<><Knop t="Annuleren" /><Knop t="Instellingen" vol /></>} />;
  else if (soort === "schakelaar")
    inhoud = <div className="vinst"><div className="vkop">← Onbekende apps installeren</div><div className="vapp"><span className="vchrome" />Chrome</div><div className="vrij"><span>Toestaan van deze bron</span><span className="vschak aan" /></div><p className="vklein">Je telefoon en persoonlijke gegevens zijn kwetsbaarder voor aanvallen door onbekende apps.</p></div>;
  else if (soort === "samsung")
    inhoud = <div className="vinst"><div className="vkop">← Automatisch blokkeren</div><div className="vrij"><span>Aan</span><span className="vschak aan" /></div><p className="vklein">Tik op de schakelaar om hem uit te zetten. Blokkeert onder meer apps uit onbekende bronnen. Zet hem uit, installeer Spelkamer en zet hem daarna weer aan als je wilt.</p></div>;
  else if (soort === "scan")
    inhoud = <Venster icoon={<Schild />} titel="Scannen van app aanbevolen" tekst="Play Protect kent deze app nog niet. Stuur wat informatie over de app naar Google om hem te laten scannen voordat je installeert." knoppen={<div className="vstapel"><Knop t="App scannen" vol /><Knop t="App niet installeren" /></div>} />;
  else if (soort === "installeer")
    inhoud = <Venster icoon={<Logo />} titel="Spelkamer" tekst="Wil je deze app installeren?" knoppen={<><Knop t="Annuleren" /><Knop t="Installeren" vol /></>} />;
  else
    inhoud = <div className="vapp-scherm"><Logo /><b>Log in</b><span className="vveld">jij@voorbeeld.nl</span><span className="vveld">Code uit je mail</span><Knop t="Verder" vol /></div>;
  return (
    <figure className="vtel" aria-hidden>
      <div className="vstatus"><span>14:05</span><span>▾ ▮</span></div>
      <div className={`vbeeld ${soort === "download" ? "onder" : ""} ${["schakelaar", "samsung", "code"].includes(soort) ? "vlak" : ""}`}>{inhoud}</div>
    </figure>
  );
}
