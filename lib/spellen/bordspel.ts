// Wat schaken en dammen delen: om de beurt een zet, remise voorstellen en opgeven.
// De server rekent alle toegestane zetten uit, zodat de apps de regels niet hoeven te kennen.
import { Spelfout } from "../fout";
import { schud } from "../rng";
import type { Duel, Rng, Uitslag } from "./soorten";

export type BordZet = { p: number[]; x?: string; na: string }; // p: vakken van begin tot eind, x: promotie, na: het bord erna
export type Einde = { winnaar: number | null; hoe: string };
export type Basis = { spelers: number[]; remise: number | null; einde: Einde | null; aantal: number };
export const VOORSTEL = "voorstel";

export type BordRegels<S extends Basis> = {
  id: string;
  naam: string;
  nieuw: (spelers: number[]) => S;
  beurt: (s: S) => number; // 0 is wit
  zetten: (s: S) => BordZet[];
  speel: (s: S, z: BordZet) => S; // zet ook einde als de partij daarmee afloopt
  beeld: (s: S) => { n: number; bord: string; laatste: number[]; schaak: number; weg: string[]; lijst: string[] };
};

export function maakBordspel<S extends Basis>(r: BordRegels<S>): Duel<S> {
  const ander = (s: S, p: number) => s.spelers.find((x) => x !== p)!;
  return {
    id: r.id,
    naam: r.naam,
    min: 2,
    max: 2,
    gewicht: 100,
    begin: (spelers: number[], rng: Rng, eerder: S[]) => {
      // Wie vorige keer zwart had, krijgt nu wit.
      const vorige = eerder.filter((e) => spelers.every((p) => e.spelers.includes(p))).at(-1);
      return r.nieuw(vorige ? [...vorige.spelers].reverse() : schud(spelers, rng));
    },
    zet: (s, speler, z) => {
      if (s.einde) throw new Spelfout("Deze partij is afgelopen.");
      if (z.soort === "stop") return { ...s, einde: { winnaar: ander(s, speler), hoe: z.tijd ? "de bedenktijd was om" : "opgegeven" } };
      if (z.soort === "remise") {
        if (s.remise !== ander(s, speler)) throw new Spelfout("Er ligt geen voorstel voor remise.");
        return { ...s, einde: { winnaar: null, hoe: "afgesproken" } };
      }
      if (z.soort !== "zet") throw new Spelfout("Onbekende zet.");
      if (s.spelers[r.beurt(s)] !== speler) throw new Spelfout("Je bent niet aan de beurt.");
      const gevonden = r.zetten(s).find((q) => JSON.stringify(q.p) === JSON.stringify(z.p) && (q.x ?? null) === (z.x ?? null));
      if (!gevonden) throw new Spelfout("Die zet mag niet.");
      return { ...r.speel(s, gevonden), aantal: s.aantal + 1, remise: z[VOORSTEL] ? speler : null };
    },
    beeld: (s, speler) => ({
      ...r.beeld(s),
      spelers: s.spelers,
      ik: s.spelers.indexOf(speler),
      beurt: r.beurt(s),
      zetten: !s.einde && s.spelers[r.beurt(s)] === speler ? r.zetten(s) : [],
      remise: s.einde ? null : s.remise,
      einde: s.einde,
    }),
    begonnen: (s, speler) => s.aantal > s.spelers.indexOf(speler), // wit doet de eerste zet, zwart de tweede
    aanZet: (s) => (s.einde ? [] : [s.spelers[r.beurt(s)]]),
    beurtSleutel: (s) => String(s.aantal),
    uitslag: (s): Uitslag | null =>
      !s.einde ? null
        : s.einde.winnaar === null ? s.spelers.map((speler) => ({ speler, score: 1 }))
          : [{ speler: s.einde.winnaar, score: 1 }, { speler: ander(s, s.einde.winnaar), score: 0 }],
  };
}
