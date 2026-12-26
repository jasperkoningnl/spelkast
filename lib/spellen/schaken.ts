import { Chess, Move } from "chess.js";
import { Basis, BordZet, maakBordspel } from "./bordspel";

// De zetten staan als "e2e4" of "e7e8q"; de stand volgt daaruit.
export type SchaakStand = Basis & { zetten: string[] };

const vak = (s: string) => (8 - Number(s[1])) * 8 + s.charCodeAt(0) - 97;
const plaat = (fen: string) => fen.split(" ")[0].replace(/\//g, "").replace(/\d/g, (d) => ".".repeat(Number(d)));
const NL: Record<string, string> = { K: "K", Q: "D", R: "T", B: "L", N: "P" };
const nederlands = (san: string) => san.replace(/[KQRBN]/g, (l) => NL[l]);

export function laad(s: SchaakStand): Chess {
  const c = new Chess();
  for (const z of s.zetten) c.move({ from: z.slice(0, 2), to: z.slice(2, 4), promotion: z[4] });
  return c;
}
const naar = (m: Move): BordZet & { lan: string } => ({ p: [vak(m.from), vak(m.to)], ...(m.promotion ? { x: m.promotion } : {}), na: plaat(m.after), lan: m.from + m.to + (m.promotion ?? "") });

export const schaken = maakBordspel<SchaakStand>({
  id: "schaken",
  naam: "Schaken",
  nieuw: (spelers) => ({ spelers, zetten: [], aantal: 0, remise: null, einde: null }),
  beurt: (s) => s.zetten.length % 2,
  zetten: (s) => laad(s).moves({ verbose: true }).map(naar).map(({ p, x, na }) => ({ p, ...(x ? { x } : {}), na })),
  speel: (s, z) => {
    const lan = laad(s).moves({ verbose: true }).map(naar).find((q) => String(q.p) === String(z.p) && q.x === z.x)!.lan;
    const n = { ...s, zetten: [...s.zetten, lan] };
    const c = laad(n);
    const einde = c.isCheckmate() ? { winnaar: s.spelers[s.zetten.length % 2], hoe: "schaakmat" }
      : c.isStalemate() ? { winnaar: null, hoe: "pat" }
        : c.isInsufficientMaterial() ? { winnaar: null, hoe: "te weinig stukken" }
          : c.isThreefoldRepetition() ? { winnaar: null, hoe: "drie keer dezelfde stand" }
            : c.isDraw() ? { winnaar: null, hoe: "vijftig zetten zonder slaan" } : null;
    return { ...n, einde };
  },
  beeld: (s) => {
    const c = laad(s), h = c.history({ verbose: true }), l = h.at(-1);
    const bord = plaat(c.fen());
    return {
      n: 8,
      bord,
      laatste: l ? [vak(l.from), vak(l.to)] : [],
      schaak: c.isCheck() ? bord.indexOf(c.turn() === "w" ? "K" : "k") : -1,
      // weg[0]: door wit geslagen, weg[1]: door zwart geslagen
      weg: [0, 1].map((k) => h.filter((m, i) => m.captured && i % 2 === k).map((m) => (k ? m.captured!.toUpperCase() : m.captured!)).join("")),
      lijst: h.map((m) => nederlands(m.san)),
    };
  },
});
