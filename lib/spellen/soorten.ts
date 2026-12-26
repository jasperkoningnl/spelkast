// Aansluiting voor spellen. Een nieuw spel toevoegen:
// 1. maak een module die Dagspel of Duel invult;
// 2. zet hem in register.ts;
// 3. maak een scherm in de Android-app (Spelregister.kt).
// Inlog, beurten, scores, ranglijst en meldingen werken dan vanzelf.

export type Oordeel = { klaar: boolean; gewonnen: boolean; punten: number; samenvatting: string; emoji: string };

export type Dagspel<P = unknown, Z = unknown> = {
  id: string;
  naam: string;
  // Maakt elke dag zelf een nieuwe puzzel; voorraad en bron doen dan niet mee.
  eindeloos?: boolean;
  // Alle puzzels in de voorraad. "datums" (MM-DD) legt een puzzel vast op een dag.
  voorraad: () => { id: string; datums?: string[] }[];
  maak: (bron: string, dag: string) => P;
  // Gooit een Spelfout als een zet niet mag.
  oordeel: (puzzel: P, zetten: Z[]) => Oordeel;
};

export type Rng = () => number;
export type Uitslag = { speler: number; score: number; uit?: boolean }[]; // hoogste score eerst, uitvallers altijd onderaan

export type Duel<S = unknown> = {
  id: string;
  naam: string;
  min: number;
  max: number;
  gewicht: number; // punten voor de winnaar
  begin: (spelers: number[], rng: Rng, eerder: S[]) => S;
  // Elk spel kent { soort: "stop" }. Met tijd: true is de bedenktijd om; dat stuurt alleen de server.
  zet: (stand: S, speler: number, zet: Record<string, unknown>, nu: number, rng: Rng) => S;
  beeld: (stand: S, speler: number, nu: number) => unknown;
  // Deed deze speler zelf al iets? Zo niet, dan kan die de uitdaging nog weigeren.
  begonnen: (stand: S, speler: number) => boolean;
  // Haalt iemand eruit die nog niets deed. Alleen nodig als er meer dan twee kunnen spelen.
  zonder?: (stand: S, speler: number, rng: Rng) => S;
  aanZet: (stand: S) => number[];
  // Verandert als deze speler een nieuwe melding moet krijgen. Krijgt de stand zonder "lijnen", want tekeningen zijn groot.
  beurtSleutel: (stand: S, speler: number) => string;
  uitslag: (stand: S) => Uitslag | null;
};
