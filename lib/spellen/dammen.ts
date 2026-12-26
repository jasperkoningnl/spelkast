import { Basis, BordZet, maakBordspel } from "./bordspel";

// Internationaal dammen op 100 velden. Het bord is een tekst van 100 tekens: w en z zijn schijven, W en Z dammen.
export type DamStand = Basis & { bord: string; beurt: number; stil: number; gezien: string[]; laatste: number[]; lijst: string[] };
const RICHTING = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
export const BEGIN = Array.from({ length: 100 }, (_, i) => ((Math.floor(i / 10) + i) % 2 ? (i < 40 ? "z" : i >= 60 ? "w" : ".") : ".")).join("");
const stap = (i: number, [dr, dk]: number[], n = 1) => {
  const r = Math.floor(i / 10) + dr * n, k = (i % 10) + dk * n;
  return r < 0 || k < 0 || r > 9 || k > 9 ? -1 : r * 10 + k;
};
const veld = (i: number) => Math.floor(i / 2) + 1;

type Slag = { p: number[]; weg: number[] };
export function damZetten(bord: string, beurt: number): (BordZet & { weg: number[] })[] {
  const mijn = beurt ? "zZ" : "wW", zijn = beurt ? "wW" : "zZ";
  const slagen: Slag[] = [], gewoon: Slag[] = [];
  for (let i = 0; i < 100; i++) {
    if (!mijn.includes(bord[i])) continue;
    const dam = bord[i] === mijn[1];
    const leeg = (j: number) => j >= 0 && (bord[j] === "." || j === i);
    const sla = (hier: number, p: number[], weg: number[]) => {
      let verder = false;
      for (const d of RICHTING) {
        let n = 1;
        if (dam) while (leeg(stap(hier, d, n))) n++;
        const over = stap(hier, d, n);
        // Een geslagen steen blijft liggen tot het einde van de zet en mag niet nog eens.
        if (over < 0 || !zijn.includes(bord[over]) || weg.includes(over)) continue;
        for (let m = n + 1; leeg(stap(hier, d, m)); m++) {
          verder = true;
          const land = stap(hier, d, m);
          sla(land, [...p, land], [...weg, over]);
          if (!dam) break;
        }
      }
      if (!verder && weg.length) slagen.push({ p, weg });
    };
    sla(i, [i], []);
    for (const d of RICHTING) {
      if (!dam && d[0] !== (beurt ? 1 : -1)) continue;
      for (let n = 1; stap(i, d, n) >= 0 && bord[stap(i, d, n)] === "."; n++) {
        gewoon.push({ p: [i, stap(i, d, n)], weg: [] });
        if (!dam) break;
      }
    }
  }
  // Slaan moet, en dan zo veel mogelijk.
  const meest = Math.max(0, ...slagen.map((s) => s.weg.length));
  return (meest ? slagen.filter((s) => s.weg.length === meest) : gewoon).map((s) => {
    const b = [...bord], eind = s.p.at(-1)!;
    const steen = b[s.p[0]];
    b[s.p[0]] = ".";
    s.weg.forEach((j) => (b[j] = "."));
    b[eind] = Math.floor(eind / 10) === (beurt ? 9 : 0) ? mijn[1] : steen;
    return { ...s, na: b.join("") };
  });
}

function remise(bord: string, stil: number, gezien: string[]): string | null {
  if (gezien.filter((g) => g === gezien.at(-1)).length >= 3) return "drie keer dezelfde stand";
  const tel = (s: string) => [...bord].filter((x) => s.includes(x)).length;
  // Een dam alleen tegen hoogstens drie stukken met een dam: na een beperkt aantal zetten is het remise.
  for (const [a, b] of [["wW", "zZ"], ["zZ", "wW"]])
    if (tel(a) === 1 && tel(a[1]) === 1 && tel(b[1]) && tel(b) <= 3 && stil >= (tel(b) <= 2 ? 10 : 32)) return "niet meer te winnen";
  return stil >= 50 ? "25 zetten zonder slaan" : null;
}

export const dammen = maakBordspel<DamStand>({
  id: "dammen",
  naam: "Dammen",
  nieuw: (spelers) => ({ spelers, bord: BEGIN, beurt: 0, stil: 0, gezien: [], laatste: [], lijst: [], aantal: 0, remise: null, einde: null }),
  beurt: (s) => s.beurt,
  zetten: (s) => damZetten(s.bord, s.beurt).map(({ p, na }) => ({ p, na })),
  speel: (s, z) => {
    const q = damZetten(s.bord, s.beurt).find((x) => String(x.p) === String(z.p))!;
    const vast = q.weg.length > 0 || "wz".includes(s.bord[z.p[0]]);
    const beurt = 1 - s.beurt, gezien = vast ? [`${beurt}${z.na}`] : [...s.gezien, `${beurt}${z.na}`], stil = vast ? 0 : s.stil + 1;
    const hoe = remise(z.na, stil, gezien);
    const einde = !damZetten(z.na, beurt).length ? { winnaar: s.spelers[s.beurt], hoe: "geen zet meer" } : hoe ? { winnaar: null, hoe } : null;
    return { ...s, bord: z.na, beurt, stil, gezien, laatste: z.p, lijst: [...s.lijst, `${veld(z.p[0])}${q.weg.length ? "x" : "-"}${veld(z.p.at(-1)!)}`], einde };
  },
  beeld: (s) => ({
    n: 10,
    bord: s.bord,
    laatste: s.laatste,
    schaak: -1,
    weg: ["z", "w"].map((l) => l.repeat(20 - [...s.bord].filter((x) => x.toLowerCase() === l).length)),
    lijst: s.lijst,
  }),
});
