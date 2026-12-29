import { Spelfout } from "../fout";
import { schud } from "../rng";
import { drie, type Bordje, vrij } from "./negenbord-regels";
import type { Duel, Uitslag } from "./soorten";

export type NegenStand = {
  spelers: number[]; // de eerste is kruisje en begint
  vakken: (0 | 1 | null)[];
  borden: Bordje[];
  volgend: number | null; // het bord waar de speler aan zet moet spelen, of null: vrij
  laatste: number | null;
  einde: { winnaar: number | null; hoe: string } | null;
  aantal: number;
};
const ander = (s: NegenStand, p: number) => s.spelers.find((x) => x !== p)!;
const beurt = (s: NegenStand) => s.aantal % 2;

export const negenbord: Duel<NegenStand> = {
  id: "negenbord",
  naam: "Negenbord",
  min: 2,
  max: 2,
  gewicht: 70,
  begin: (spelers, rng, eerder) => {
    // Wie vorige keer begon, is nu tweede.
    const vorige = eerder.filter((e) => spelers.every((p) => e.spelers.includes(p))).at(-1);
    return { spelers: vorige ? [...vorige.spelers].reverse() : schud(spelers, rng), vakken: Array(81).fill(null), borden: Array(9).fill(null), volgend: null, laatste: null, einde: null, aantal: 0 };
  },
  zet: (oud, speler, z) => {
    if (oud.einde) throw new Spelfout("Deze partij is afgelopen.");
    if (z.soort === "stop") return { ...oud, einde: { winnaar: ander(oud, speler), hoe: z.tijd ? "de bedenktijd was om" : "opgegeven" } };
    if (z.soort !== "zet") throw new Spelfout("Onbekende zet.");
    if (oud.spelers[beurt(oud)] !== speler) throw new Spelfout("Je bent niet aan de beurt.");
    const v = Number(z.v);
    if (!vrij(oud.vakken, oud.borden, oud.volgend).includes(v)) throw new Spelfout("Daar mag je nu niet zetten.");
    const s: NegenStand = structuredClone(oud);
    const wie = beurt(s) as 0 | 1, b = Math.floor(v / 9), c = v % 9;
    s.vakken[v] = wie;
    const klein = s.vakken.slice(b * 9, b * 9 + 9);
    if (drie(klein)) s.borden[b] = wie;
    else if (klein.every((x) => x !== null)) s.borden[b] = "=";
    s.volgend = s.borden[c] === null ? c : null;
    s.laatste = v;
    s.aantal++;
    if (drie(s.borden)) s.einde = { winnaar: speler, hoe: "drie borden op een rij" };
    else if (s.borden.every((x) => x !== null)) s.einde = { winnaar: null, hoe: "geen drie borden op een rij" };
    return s;
  },
  beeld: (s, speler) => ({
    spelers: s.spelers,
    ik: s.spelers.indexOf(speler),
    vakken: s.vakken,
    borden: s.borden,
    volgend: s.volgend,
    laatste: s.laatste,
    rij: s.einde?.winnaar != null ? drie(s.borden) ?? null : null,
    vrij: !s.einde && s.spelers[beurt(s)] === speler ? vrij(s.vakken, s.borden, s.volgend) : [],
    einde: s.einde,
  }),
  begonnen: (s, speler) => s.aantal > s.spelers.indexOf(speler),
  aanZet: (s) => (s.einde ? [] : [s.spelers[beurt(s)]]),
  beurtSleutel: (s) => String(s.aantal),
  uitslag: (s): Uitslag | null =>
    !s.einde ? null
      : s.einde.winnaar === null ? s.spelers.map((speler) => ({ speler, score: 1 }))
        : [{ speler: s.einde.winnaar, score: 1 }, { speler: ander(s, s.einde.winnaar), score: 0 }],
};
