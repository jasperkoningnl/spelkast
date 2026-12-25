// De nieuwste Android-app. Verhoog dit samen met versionCode in android/app/build.gradle.kts.
export const APP = { code: 2, naam: "1.0.1", pad: "/spelkast.apk", nieuw: "Nette rondjes van de spelers op de dozen" };

export const WIJZIGINGEN: { versie: string; datum: string; punten: string[] }[] = [
  { versie: "1.0.1", datum: "25 december 2026", punten: ["De rondjes van de spelers passen altijd op de dozen, ook met veel spelers.", "Bij het inloggen staat niet meer dat je een uitnodiging nodig hebt."] },
  { versie: "Web 1.0", datum: "25 december 2026", punten: ["Webversie voor iPhone en computer, met dezelfde spellen, partijen en ranglijst.", "Iedereen kan zich aanmelden met een e-mailadres."] },
  { versie: "1.0.0", datum: "24 december 2026", punten: ["Eerste versie: vier dagpuzzels, Scrabble, quiz, ranglijst, tussenstand voor WhatsApp en suggesties."] },
];
