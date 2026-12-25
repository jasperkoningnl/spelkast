// De nieuwste Android-app. Verhoog dit samen met versionCode in android/app/build.gradle.kts.
export const APP = { code: 1, naam: "1.0.0", pad: "/spelkast.apk", nieuw: "Eerste versie" };

export const WIJZIGINGEN: { versie: string; datum: string; punten: string[] }[] = [
  { versie: "Web 1.0", datum: "25 december 2026", punten: ["Webversie voor iPhone en computer, met dezelfde spellen, partijen en ranglijst.", "Iedereen kan zich aanmelden met een e-mailadres."] },
  { versie: "1.0.0", datum: "24 december 2026", punten: ["Eerste versie: vier dagpuzzels, Scrabble, quiz, ranglijst, tussenstand voor WhatsApp en suggesties."] },
];
