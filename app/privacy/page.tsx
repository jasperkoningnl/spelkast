export const metadata = { title: "Privacy bij Spelkamer", alternates: { canonical: "/privacy" } };

// Waar je de maker kunt bereiken over je gegevens.
const CONTACT = "info@spelkamer.eu";
const BIJGEWERKT = "2 januari 2027";

export default function Privacy() {
  return (
    <main className="voor">
      <p><a href="/">← Spelkamer</a></p>
      <h1>Privacy</h1>
      <p className="intro">Spelkamer is een spellenapp voor familie en vrienden. Er zit geen reclame in, er wordt niets gevolgd en je gegevens worden niet verkocht of gedeeld met adverteerders.</p>

      <h2>Wie is verantwoordelijk</h2>
      <p>Spelkamer wordt gemaakt door Jasper Koning, als privépersoon. Vragen over je gegevens stuur je naar <a href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>

      <h2>Welke gegevens Spelkamer bewaart</h2>
      <ul>
        <li><b>Je e-mailadres.</b> Alleen om in te loggen: je krijgt er een inlogcode op. Andere spelers zien je mailadres nooit.</li>
        <li><b>Je naam en plaatje.</b> Die kies je zelf. Spelers in jouw kamers zien ze, net als je uitslagen.</li>
        <li><b>Wat je speelt.</b> Je uitslagen, punten, tijden en zetten van de dagpuzzels en de spellen die je samen speelt, en in welke kamers je zit.</li>
        <li><b>Ideeën die je instuurt</b> via de Ideeënbus, met je naam. Die komen ook in een afgeschermde lijst van de maker op GitHub, waar alleen hij bij kan.</li>
        <li><b>Meldingen in de browser.</b> Zet je die aan in de webversie, dan bewaart Spelkamer het adres dat je browser daarvoor geeft. De Android-app kijkt zelf of er iets nieuws is en gebruikt daar geen dienst van buiten voor.</li>
        <li><b>Je internetadres, kort.</b> Bij het aanmelden en inloggen wordt je internetadres bewaard om misbruik tegen te gaan, zoals het raden van codes. Na twee dagen wordt het gewist.</li>
      </ul>
      <p>Op je telefoon of in je browser bewaart Spelkamer je inlogsleutel en een paar instellingen, zodat je ingelogd blijft.</p>

      <h2>Waar je gegevens staan</h2>
      <p>De server van Spelkamer draait bij Vercel in Frankfurt. De gegevens staan in een database bij Supabase. De mail met je inlogcode wordt verstuurd via Resend. Deze diensten verwerken je gegevens alleen om Spelkamer te laten werken.</p>

      <h2>Hoe lang</h2>
      <p>Je gegevens blijven bewaard zolang je account bestaat. Je internetadres wordt na twee dagen gewist, een inlogcode werkt twintig minuten.</p>

      <h2>Je account verwijderen</h2>
      <p>In de app ga je naar je profiel en kies je <b>Account verwijderen</b>. Dan worden je naam, mailadres, plaatje, ideeën, meldingen en inlogsleutels gewist. Je gespeelde potjes blijven zonder naam staan als &lsquo;Oud-speler&rsquo;, zodat de standen van anderen blijven kloppen.</p>
      <p>Kun je niet meer inloggen, of wil je ook je ideeën uit de lijst op GitHub weg? Mail dan naar <a href={`mailto:${CONTACT}`}>{CONTACT}</a> vanaf het adres waarmee je speelt.</p>

      <h2>Je rechten</h2>
      <p>Je mag altijd vragen welke gegevens er over jou zijn, ze laten verbeteren of laten wissen. Ben je het ergens niet mee eens, dan kun je een klacht indienen bij de <a href="https://autoriteitpersoonsgegevens.nl">Autoriteit Persoonsgegevens</a>.</p>

      <p className="zacht">Bijgewerkt op {BIJGEWERKT}.</p>
    </main>
  );
}
