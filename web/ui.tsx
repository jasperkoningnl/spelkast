"use client";
import RUW from "@/data/avatars.json";
import TEKENING from "@/data/tekeningen.json";
import { CSSProperties, ReactNode, useEffect, useRef } from "react";
import { Lid, useStaat } from "./staat";

export const spelKleur = (id: string) => `var(--${["woordle", "verbanden", "strengen", "top5", "scrabble", "quiz", "prikker", "kroontjes", "krabbel", "zeeslag", "sudoku", "dader", "schaken", "dammen", "lijntje", "negenbord", "kamertje", "letterbak", "vlaggenroof", "verschillen", "jaartal", "geluid"].includes(id) ? id : "zacht"})`;
export const LID = ["#0E7C86", "#C93A33", "#7446BA", "#D9701A", "#2472BE", "#23875A", "#B9357F", "#8A6414", "#4A5A9E", "#5B7F1E", "#9C4A2F", "#3F5F66"];

const PAD = {
  terug: "M15 5L8 12L15 19", kast: "M4 20V9H8V20M8 20V4H13V20M13 20V8H16.5V20M2.5 20H21.5M18.6 9L21 19.8",
  samen: "M9 11a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7M2.5 20c0-4 3-6 6.5-6s6.5 2 6.5 6M16 4.4a3.5 3.5 0 0 1 0 6.4M18.2 14.6c2.2 0.9 3.3 2.8 3.3 5.4",
  stand: "M5 20V13M12 20V5M19 20V9", idee: "M9.5 21H14.5M9 17.5H15C15 15 18.5 13.5 18.5 9.5A6.5 6.5 0 0 0 5.5 9.5C5.5 13.5 9 15 9 17.5Z",
  deel: "M12 15V4M8 7.5L12 3.5L16 7.5M7 11H5V20H19V11H17", schud: "M3 7H7L16 17H21M18 14L21 17L18 20M3 17H7L10 13.7M13 10.3L16 7H21M18 4L21 7L18 10",
  neer: "M12 4V15M7 10.5L12 15.5L17 10.5M5 20H19", loep: "M10.5 17a6.5 6.5 0 1 0 0-13a6.5 6.5 0 0 0 0 13M15.5 15.5L20.5 20.5M10.5 8V13M8 10.5H13",
  plus: "M12 5V19M5 12H19", kruis: "M6 6L18 18M18 6L6 18", vink: "M5 12.5L10 17.5L19 7", wis: "M9 5H20V19H9L3 12ZM12 9.5L17 14.5M17 9.5L12 14.5",
  vlam: "M12 21C8 21 5.5 18.3 5.5 14.8C5.5 11 9 9 9.5 4C12.5 5.5 14 8 14 10.5C14.8 10.1 15.3 9.3 15.5 8.3C17.3 10 18.5 12.3 18.5 14.8C18.5 18.3 16 21 12 21Z",
  op: "M6 15L12 9L18 15", af: "M6 9L12 15L18 9", ruil: "M4 8H19M15.5 4.5L19 8L15.5 11.5M20 16H5M8.5 12.5L5 16L8.5 19.5", min: "M5 12H19", ongedaan: "M8.5 5L4 9.5L8.5 14M4.5 9.5H14.5A5 5 0 0 1 14.5 19.5H9", potlood: "M4 20L5 15.5L16.5 4L20 7.5L8.5 19ZM14 6.5L17.5 10",
  pas: "M3.5 16.5C5.5 9 14 7 20 13.5M20.5 7.5V14H14",
  meer: "M5 12H5.01M12 12H12.01M19 12H19.01",
} as const;
export type IcoonNaam = keyof typeof PAD;
export const Icoon = ({ n, maat = 24, kleur, titel }: { n: IcoonNaam; maat?: number; kleur?: string; titel?: string }) => (
  <svg width={maat} height={maat} viewBox="0 0 24 24" fill={n === "vlam" ? "currentColor" : "none"} stroke="currentColor" strokeWidth={n === "meer" ? 3 : 2} strokeLinecap="round" strokeLinejoin="round" style={{ color: kleur, flex: "none" }} role={titel ? "img" : undefined} aria-label={titel} aria-hidden={!titel}>
    <path d={PAD[n]} />
  </svg>
);

export const Knop = ({ children, op, aan = true, vol = true, kleur, icoon, stijl }: { children: ReactNode; op: () => void; aan?: boolean; vol?: boolean; kleur?: string; icoon?: IcoonNaam; stijl?: CSSProperties }) => (
  <button type="button" className={`knp ${vol ? "" : "leeg"}`} disabled={!aan} onClick={op} style={{ ...(vol && aan && kleur ? { background: kleur } : {}), ...stijl }}>
    {icoon && <Icoon n={icoon} maat={20} />}
    <span>{children}</span>
  </button>
);
export const IcoonKnop = ({ n, naam, op, aan = true, smal }: { n: IcoonNaam; naam: string; op: () => void; aan?: boolean; smal?: boolean }) => (
  <button type="button" className={`ik ${smal ? "smal" : ""}`} aria-label={naam} disabled={!aan} onClick={op}>
    <Icoon n={n} />
  </button>
);
export const Kop = ({ children, maat = 28, kleur, stijl }: { children: ReactNode; maat?: number; kleur?: string; stijl?: CSSProperties }) => (
  <div className="kop" role="heading" aria-level={maat > 25 ? 1 : 2} style={{ fontSize: maat, color: kleur, ...stijl }}>{children}</div>
);
export const Klein = ({ children, stijl }: { children: ReactNode; stijl?: CSSProperties }) => <div className="klein" style={stijl}>{children}</div>;
export const Kaart = ({ children, op, kleur, stijl }: { children: ReactNode; op?: () => void; kleur?: string; stijl?: CSSProperties }) =>
  op ? <button type="button" className="kaart" onClick={op} style={stijl}>{children}</button> : <div className={`kaart ${kleur ? "gekleurd" : ""}`} style={{ ...(kleur ? { background: kleur } : {}), ...stijl }}>{children}</div>;
export const Pil = ({ children, achter, voor }: { children: ReactNode; achter: string; voor: string }) => <span className="pil" style={{ background: achter, color: voor }}>{children}</span>;
export const AVATARS: { id: string; naam: string; groep: string; vormen: { k: string; d: string; l?: number }[] }[] = RUW;
export const Avatar = ({ id }: { id: string }) => (
  <svg viewBox="0 0 24 24" width="80%" height="80%" aria-hidden strokeLinecap="round" strokeLinejoin="round">
    {AVATARS.find((a) => a.id === id)?.vormen.map((v, i) => <path key={i} d={v.d} fill={v.l ? "none" : v.k} stroke={v.l ? v.k : undefined} strokeWidth={v.l} />)}
  </svg>
);
export const Gezicht = ({ lid, maat = 36, rand }: { lid: Pick<Lid, "naam" | "kleur" | "avatar">; maat?: number; rand?: boolean }) => (
  <span className={`gezicht ${rand ? "rand" : ""}`} role="img" aria-label={lid.naam} style={{ width: maat, height: maat, fontSize: maat * 0.46, background: LID[lid.kleur % 12] }}>{AVATARS.some((a) => a.id === lid.avatar) ? <Avatar id={lid.avatar!} /> : [...lid.naam][0]?.toUpperCase()}</span>
);

export function Veld({ waarde, op, naam, soort = "text", klaar, regels, ...rest }: { waarde: string; op: (s: string) => void; naam: string; soort?: string; klaar?: () => void; regels?: number; inputMode?: "numeric" | "email"; autoComplete?: string; className?: string; maxLength?: number }) {
  return (
    <label className="veld">
      <span>{naam}</span>
      {regels ? <textarea rows={regels} value={waarde} onChange={(e) => op(e.target.value)} maxLength={rest.maxLength} /> : (
        <input type={soort} value={waarde} onChange={(e) => op(e.target.value)} onKeyDown={(e) => e.key === "Enter" && klaar?.()} autoCapitalize={soort === "email" ? "none" : undefined} autoCorrect="off" spellCheck={false} {...rest} />
      )}
    </label>
  );
}

/** Een keuzelijst in dezelfde stijl als een veld. */
export function Keuzelijst({ waarde, op, naam, opties, leeg }: { waarde: string; op: (s: string) => void; naam: string; opties: [string, string][]; leeg: string }) {
  return (
    <label className="veld keuzelijst">
      <span>{naam}</span>
      <select value={waarde} onChange={(e) => op(e.target.value)}>
        <option value="" disabled>{leeg}</option>
        {opties.map(([id, n]) => <option key={id} value={id}>{n}</option>)}
      </select>
    </label>
  );
}

/** Een scherm met terugknop en titel. */
export function Blad({ titel, rechts, terug, children }: { titel: string; rechts?: ReactNode; terug?: () => void; children: ReactNode }) {
  const st = useStaat();
  return (
    <div className="blad">
      <div className="balkboven"><IcoonKnop n="terug" naam="Terug" op={terug ?? (() => st.terug())} /><Kop maat={21} stijl={{ flex: 1 }}>{titel}</Kop>{rechts}</div>
      {children}
    </div>
  );
}
export const Schuif = ({ children }: { children: ReactNode }) => <div className="schuif"><div className="smal-blad">{children}</div></div>;
export const Laden = ({ fout, opnieuw }: { fout: string | null; opnieuw: () => void }) => (
  <div className="laden">{fout ? <><p>{fout}</p><Knop op={opnieuw}>Opnieuw proberen</Knop></> : <div className="draai" role="status" aria-label="Laden" />}</div>
);

export function Venster({ titel, dicht, children }: { titel: string; dicht: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current!;
    if (!d.open) d.showModal();
    return () => d.close();
  }, []);
  return (
    <dialog ref={ref} className="venster" aria-label={titel} onCancel={(e) => { e.preventDefault(); dicht(); }} onClick={(e) => e.target === ref.current && dicht()}>
      <div><Kop maat={21}>{titel}</Kop>{children}</div>
    </dialog>
  );
}

/** De voorkant van een speldoos. h is de hoogte bij een breedte van 100. */
export function Patroon({ id, h = 100 }: { id: string; h?: number }) {
  const w = 100;
  const v: ReactNode[] = [];
  const wit = (x: number) => ({ fill: "#fff", opacity: x });
  const lijn = (x: number, d: number) => ({ fill: "none", stroke: "#fff", opacity: x, strokeWidth: d, strokeLinecap: "round" as const, strokeLinejoin: "round" as const });
  if (id === "woordle") {
    const s = w / 5.6, g = s * 0.14;
    [0.9, 0.18, 0.45, 0.18, 0.18, 0.9, 0.18, 0.18, 0.9, 0.45, 0.9, 0.9, 0.9, 0.9, 0.9].forEach((x, i) => v.push(<rect key={i} x={w - (5 - (i % 5)) * (s + g) - g} y={g * 2 + Math.floor(i / 5) * (s + g)} width={s} height={s} rx={s * 0.16} {...wit(x)} />));
  } else if (id === "verbanden") {
    const s = w / 4.6;
    const p = (x: number, y: number) => [w * 0.17 + x * s, s * 0.55 + y * s * 0.72];
    const l = [[[0, 0], [1, 1], [2, 0], [3, 1]], [[0, 2], [1, 0], [2, 2], [3, 2]]];
    l.forEach((r, i) => v.push(<polyline key={`l${i}`} points={r.map(([x, y]) => p(x, y).join()).join(" ")} {...lijn(i ? 0.42 : 0.9, 3.5)} />));
    for (let y = 0; y < 3; y++) for (let x = 0; x < 4; x++) {
      const in_ = (r: number[][]) => r.some((q) => q[0] === x && q[1] === y);
      v.push(<circle key={`${x}${y}`} cx={p(x, y)[0]} cy={p(x, y)[1]} r={5.2} {...wit(in_(l[0]) ? 1 : in_(l[1]) ? 0.62 : 0.22)} />);
    }
  } else if (id === "strengen") {
    const s = w / 6;
    const p = (x: number, y: number) => [s * 0.5 + x * s, s * 0.6 + y * s * 0.86];
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) v.push(<circle key={`${x}${y}`} cx={p(x, y)[0]} cy={p(x, y)[1]} r={2.2} {...wit(0.26)} />);
    v.push(<polyline key="w" points={[[0, 2], [1, 1], [2, 1], [2, 2], [3, 3], [4, 2], [3, 1], [4, 0], [5, 1]].map(([x, y]) => p(x, y).join()).join(" ")} {...lijn(0.92, 8.5)} />);
  } else if (id === "top5") {
    for (let i = 0; i < 5; i++) { const b = w * (0.86 - i * 0.145); v.push(<rect key={i} x={w - b} y={h * 0.05 + i * h * 0.105} width={b + 10} height={h * 0.075} rx={h * 0.0375} {...wit(0.95 - i * 0.17)} />); }
  } else if (id === "scrabble") {
    const s = w * 0.27;
    const letter = ["M-.17 .22L0 -.23L.17 .22M-.1 .07L.1 .07", "M-.14 -.23L-.14 .22M.15 -.23L-.12 .02L.16 .22", "M-.17 -.2L.17 -.2M0 -.2L0 .23"];
    [[0.16, 0.24, -11], [0.46, 0.12, 5], [0.72, 0.3, 16]].forEach(([x, y, r], i) => v.push(
      <g key={i} transform={`translate(${w * x + s / 2} ${h * y + s / 2}) rotate(${r}) scale(${s})`}>
        <rect x={-0.45} y={-0.42} width={1} height={1} rx={0.14} opacity={0.16} /><rect x={-0.5} y={-0.5} width={1} height={1} rx={0.14} fill="#FBEFD5" />
        <path d={letter[i]} fill="none" stroke="#3A2A12" strokeWidth={0.1} strokeLinecap="round" strokeLinejoin="round" />
      </g>));
  } else if (id === "prikker") {
    const y = h * 0.36;
    [1, 0.72, 0.44].forEach((f, i) => v.push(<path key={i} d={`M${62 - 46 * f} ${y + 4 * f}C${62 - 50 * f} ${y - 24 * f} ${62 - 14 * f} ${y - 34 * f} ${62 + 8 * f} ${y - 26 * f}S${62 + 52 * f} ${y - 20 * f} ${62 + 44 * f} ${y + 6 * f}S${62 + 10 * f} ${y + 20 * f} ${62 - 12 * f} ${y + 27 * f}S${62 - 43 * f} ${y + 24 * f} ${62 - 46 * f} ${y + 4 * f}Z`} {...wit(0.16)} />));
    v.push(<polyline key="r" points={`14,${y + 20} 30,${y + 10} 44,${y + 14} 62,${y + 2}`} {...lijn(0.75, 2.4)} strokeDasharray="0.1 5" />,
      <g key="p" transform={`translate(62 ${y + 2}) scale(.95)`}><path d="M0 0C-3 -9 -13 -14 -13 -25A13 13 0 0 1 13 -25C13 -14 3 -9 0 0Z" fill="#fff" /><circle cy="-25" r="5" fill="var(--prikker)" /></g>);
  } else if (id === "kroontjes") {
    const s = w / 5, sch = [0.14, 0.14, 0.32, 0.32, 0.2, 0.14, 0.32, 0.32, 0.2, 0.2, 0.08, 0.08, 0.32, 0.2, 0.26, 0.08, 0.08, 0.26, 0.26, 0.26];
    sch.forEach((x, i) => v.push(<rect key={i} x={(i % 5) * s + 0.8} y={Math.floor(i / 5) * s + 0.8} width={s - 1.6} height={s - 1.6} rx={2.4} {...wit(x)} />));
    [[1, 0], [3, 1], [0, 2]].forEach(([x, y]) => v.push(<path key={`k${x}`} transform={`translate(${x * s + 2} ${y * s + 2}) scale(${(s - 4) / 24})`} d="M3.5 18.5L2 7.5L7.8 11.6L12 4.5L16.2 11.6L22 7.5L20.5 18.5Z" fill="#fff" stroke="#fff" strokeWidth={1.6} strokeLinejoin="round" />));
  } else if (id === "krabbel") {
    const y = h * 0.34;
    v.push(<path key="a" d={`M6 ${y + 8}C14 ${y - 26} 26 ${y - 20} 22 ${y}S30 ${y + 22} 38 ${y - 4}S50 ${y - 24} 50 ${y - 2}S58 ${y + 20} 67 ${y + 2}`} {...lijn(0.92, 5)} />, <path key="b" d={`M10 ${y + 25}C30 ${y + 19} 52 ${y + 30} 78 ${y + 22}`} {...lijn(0.35, 4)} />,
      <g key="p" transform={`translate(67 ${y + 2}) rotate(38)`}><path d="M0 0L-5.5 -11V-40H5.5V-11Z" fill="#fff" /><path d="M0 0L-2.4 -4.8H2.4Z" fill="#17252a" /><path d="M-5.5 -34H5.5V-40A5.5 4 0 0 0 -5.5 -40Z" fill="#f7cf2e" /></g>);
  } else if (id === "zeeslag") {
    const s = w / 6;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) v.push(<circle key={`${x}${y}`} cx={(x + 0.5) * s} cy={(y + 0.5) * s} r={1.7} {...wit(0.28)} />);
    v.push(<path key="s" transform={`translate(${s} ${s}) scale(${s})`} d="M.12 .5Q.12 .14 .5 .14H3.25Q3.7 .2 3.92 .5Q3.7 .8 3.25 .86H.5Q.12 .86 .12 .5Z" fill="#fff" />, <circle key="r" cx={s * 2.5} cy={s * 1.5} r={5.4} fill="#c93a33" />, <circle key="r2" cx={s * 3.5} cy={s * 1.5} r={5.4} fill="#c93a33" />,
      <circle key="m" cx={s * 4.5} cy={s * 0.5} r={4.6} {...lijn(0.8, 1.6)} />, <circle key="m2" cx={s * 1.5} cy={s * 2.5} r={4.6} {...lijn(0.8, 1.6)} />);
  } else if (id === "negenbord") {
    const s = w / 3.2, g = (w - 3 * s) / 2;
    for (let b = 0; b < 9; b++) { const bx = (b % 3) * (s + g), by = (Math.floor(b / 3) * (s + g)) - s * 0.25; v.push(<rect key={`b${b}`} x={bx} y={by} width={s} height={s} rx={3} {...wit(b === 4 ? 0.3 : 0.14)} />); }
    const kr = (x: number, y: number, k: string) => <path key={k} d={`M${x - 5} ${y - 5}L${x + 5} ${y + 5}M${x + 5} ${y - 5}L${x - 5} ${y + 5}`} {...lijn(1, 3)} />;
    const ro = (x: number, y: number, k: string) => <circle key={k} cx={x} cy={y} r={5.5} {...lijn(1, 3)} />;
    const c = (b: number, i: number) => [(b % 3) * (s + g) + ((i % 3) + 0.5) * (s / 3), Math.floor(b / 3) * (s + g) - s * 0.25 + (Math.floor(i / 3) + 0.5) * (s / 3)];
    v.push(kr(...(c(4, 0) as [number, number]), "a"), ro(...(c(4, 4) as [number, number]), "b"), kr(...(c(4, 8) as [number, number]), "c"), ro(...(c(1, 3) as [number, number]), "d"), kr(...(c(3, 5) as [number, number]), "e"));
    v.push(<path key="X" d={`M${2 * (s + g) + s * 0.2} ${-s * 0.05}L${2 * (s + g) + s * 0.8} ${s * 0.55}M${2 * (s + g) + s * 0.8} ${-s * 0.05}L${2 * (s + g) + s * 0.2} ${s * 0.55}`} {...lijn(0.9, 5)} />);
  } else if (id === "kamertje") {
    const s = w / 5.4, o = s * 0.7;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) v.push(<circle key={`p${x}${y}`} cx={o + x * s * 0.92} cy={y * s * 0.92 + 6} r={2.2} fill="#fff" />);
    const q = (x: number, y: number) => [o + x * s * 0.92, y * s * 0.92 + 6];
    v.push(<rect key="k1" x={q(1, 1)[0]} y={q(1, 1)[1]} width={s * 0.92} height={s * 0.92} {...wit(0.45)} />, <rect key="k2" x={q(2, 1)[0]} y={q(2, 1)[1]} width={s * 0.92} height={s * 0.92} {...wit(0.25)} />);
    for (const [a, b] of [[[1, 1], [3, 1]], [[1, 2], [3, 2]], [[1, 1], [1, 2]], [[2, 1], [2, 2]], [[3, 1], [3, 2]], [[0, 3], [2, 3]], [[4, 0], [4, 2]]]) v.push(<path key={`l${a}${b}`} d={`M${q(a[0], a[1]).join(" ")}L${q(b[0], b[1]).join(" ")}`} {...lijn(0.95, 3)} />);
  } else if (id === "verschillen") {
    for (const [y, a] of [[-4, 0.22], [44, 0.36]] as const) v.push(<rect key={`r${y}`} x={6} y={y} width={88} height={42} rx={6} {...wit(a)} />);
    v.push(<path key="h" d="M14 34L34 16L48 28L62 10L86 34Z" {...wit(0.55)} />, <path key="h2" d="M14 82L34 64L48 76L62 58L86 82Z" {...wit(0.55)} />, <circle key="o" cx={62} cy={58} r={11} {...lijn(1, 3.5)} />, <circle key="o2" cx={62} cy={10} r={11} {...lijn(0.5, 2.5)} />);
  } else if (id === "jaartal") {
    v.push(<rect key="f" x={10} y={-6} width={80} height={56} rx={4} {...wit(0.3)} />, <path key="b" d="M18 42L38 18L52 32L64 22L82 42Z" {...wit(0.7)} />, <circle key="z" cx={70} cy={8} r={6} {...wit(0.85)} />,
      <path key="s" d="M8 72H92" {...lijn(0.5, 4)} />, <path key="s2" d="M8 72H56" {...lijn(1, 4)} />, <circle key="k" cx={56} cy={72} r={7} fill="#fff" />);
  } else if (id === "geluid") {
    v.push(<path key="sp" d="M14 30H28L46 14V74L28 58H14Z" fill="#fff" />);
    for (const [r, a] of [[14, 1], [26, 0.7], [38, 0.4]] as const) v.push(<path key={`g${r}`} d={`M${50 + r * 0.5} ${44 - r}A${r} ${r} 0 0 1 ${50 + r * 0.5} ${44 + r}`} {...lijn(a, 4)} />);
  } else if (id === "vlaggenroof") {
    const s = w / 5;
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) v.push(<rect key={`v${x}${y}`} x={x * s + 1} y={y * s + 1} width={s - 2} height={s - 2} rx={2} {...wit((x + y) % 2 ? 0.1 : 0.2)} />);
    for (const [x, y, a] of [[1, 0, 0.4], [3, 0, 0.4], [4, 0, 0.4], [0, 3, 0.95], [1, 3, 0.95], [4, 3, 0.95]] as const) v.push(<rect key={`s${x}${y}`} x={x * s + s * 0.16} y={y * s + s * 0.16} width={s * 0.68} height={s * 0.68} rx={3} {...wit(a)} />);
    v.push(<path key="p" d={`M${2.35 * s} ${3.8 * s}V${0.9 * s}`} {...lijn(1, 2.6)} />, <path key="f" d={`M${2.35 * s} ${0.9 * s}L${3.5 * s} ${1.35 * s}L${2.35 * s} ${1.8 * s}Z`} fill="#f7cf2e" />);
  } else if (id === "letterbak") {
    const s = w / 4.4, L = ["D", "R", "O", "P", "E", "A", "S", "T", "N", "K", "L", "I"];
    L.forEach((l, i) => { const x = (i % 4) * (s * 1.1) + s * 0.05, y = Math.floor(i / 4) * (s * 1.1) + 1; const aan = [1, 2, 6, 7].includes(i); v.push(<g key={i}><rect x={x} y={y} width={s} height={s} rx={4} fill="#fff" opacity={aan ? 1 : 0.22} /><text x={x + s / 2} y={y + s * 0.7} textAnchor="middle" fontSize={s * 0.58} fontWeight={800} fill={aan ? "var(--letterbak)" : "#fff"} style={{ fontFamily: "Kop, sans-serif" }}>{l}</text></g>); });
  } else if (id === "lijntje") {
    const s = w / 5;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) v.push(<rect key={`${x}${y}`} x={x * s + 1} y={y * s + 1} width={s - 2} height={s - 2} rx={3} {...wit(0.14)} />);
    const pad = [0, 1, 2, 7, 6, 5, 10, 11, 12, 13, 8, 3, 4, 9, 14, 19];
    v.push(<path key="p" d={pad.map((i, k) => `${k ? "L" : "M"}${(i % 5 + 0.5) * s} ${(Math.floor(i / 5) + 0.5) * s}`).join("")} {...lijn(0.95, s * 0.32)} />);
    [[0, 1], [12, 2], [19, 3]].forEach(([i, c]) => v.push(<g key={`c${i}`}><circle cx={(i % 5 + 0.5) * s} cy={(Math.floor(i / 5) + 0.5) * s} r={s * 0.34} fill="#12282d" /><text x={(i % 5 + 0.5) * s} y={(Math.floor(i / 5) + 0.5) * s + s * 0.13} textAnchor="middle" fontSize={s * 0.38} fontWeight={800} fill="#fff">{c}</text></g>));
  } else if (id === "sudoku") {
    const s = w / 6;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 6; x++) v.push(<rect key={`${x}${y}`} x={x * s + 0.8 + (x > 2 ? 0.8 : 0)} y={y * s + 0.8 + (y > 2 ? 0.8 : 0)} width={s - 1.8} height={s - 1.8} rx={1.6} {...wit((Math.floor(x / 3) + Math.floor(y / 3)) % 2 ? 0.14 : 0.26)} />);
    [[1, 0, 7], [4, 0, 2], [0, 1, 4], [3, 1, 9], [2, 2, 5], [5, 2, 1], [1, 3, 8], [4, 3, 6]].forEach(([x, y, c]) => v.push(<text key={`t${x}${y}`} x={(x + 0.5) * s} y={(y + 0.5) * s + 4.6} textAnchor="middle" fontSize={13} fontWeight={800} fill="#fff" style={{ fontFamily: "Kop, sans-serif" }}>{c}</text>));
  } else if (id === "dader") {
    const y = h * 0.38;
    v.push(<path key="k" d={`M8 ${y + 26}V${y - 28}H52V${y - 6}M52 ${y + 8}V${y + 26}H92V${y - 28}H52M8 ${y}H30`} {...lijn(0.4, 3)} />,
      <g key="v" fill="#fff"><path d={`M24 ${y + 22}C24 ${y + 13} 31 ${y + 13} 31 ${y + 13}S38 ${y + 13} 38 ${y + 22}Z`} opacity={0.55} /><circle cx={31} cy={y + 7} r={5} opacity={0.55} /></g>,
      <circle key="l" cx={67} cy={y - 6} r={15} fill="#fff" fillOpacity={0.18} stroke="#fff" strokeWidth={4.5} />, <path key="s" d={`M78 ${y + 5}L90 ${y + 18}`} {...lijn(1, 7)} />, <path key="q" d={`M62 ${y - 10}C62 ${y - 17} 73 ${y - 17} 73 ${y - 10}C73 ${y - 6} 67.5 ${y - 6} 67.5 ${y - 2}M67.5 ${y + 3}V${y + 3.1}`} {...lijn(1, 3)} />);
  } else if (id === "schaken" || id === "dammen") {
    const s = w / 5;
    for (let y = 0; y < 5; y++) for (let x = 0; x < 5; x++) if ((x + y) % 2) v.push(<rect key={`${x}${y}`} x={x * s} y={y * s} width={s} height={s} {...wit(0.17)} />);
    if (id === "schaken") {
      const K = TEKENING.stukken.k, N = TEKENING.stukken.n;
      v.push(<path key="k" d={K.vlak} fill="#fff" transform={`translate(30 ${h * 0.02}) scale(2.7)`} />, <path key="n" d={N.vlak} fill="#fff" opacity={0.55} transform={`translate(2 ${h * 0.2}) scale(1.75)`} />);
    } else [[1, 0, 1], [3, 0, 1], [2, 1, 0], [4, 1, 1], [1, 2, 0], [3, 2, 0]].forEach(([x, y, l]) => v.push(<g key={`d${x}${y}`} transform={`translate(${(x + 0.5) * s} ${(y + 0.5) * s})`}><circle r={s * 0.4} fill={l ? "#fff" : "#2a1510"} /><circle r={s * 0.24} fill="none" stroke={l ? "#9a4a30" : "#fff"} strokeOpacity={0.6} strokeWidth={1.4} /></g>));
  } else {
    const mx = w * 0.68, my = h * 0.36, s = Math.min(w, h * 1.3) * 0.2;
    for (let i = 0; i < 3; i++) v.push(<circle key={i} cx={mx} cy={my} r={w * (0.52 - i * 0.13)} {...wit(0.13 + i * 0.05)} />);
    v.push(<path key="v" d={`M${mx - s * 0.55} ${my - s * 0.45}C${mx - s * 0.5} ${my - s * 1.35} ${mx + s * 0.8} ${my - s * 1.25} ${mx + s * 0.6} ${my - s * 0.35}C${mx + s * 0.5} ${my + s * 0.05} ${mx} ${my} ${mx} ${my + s * 0.5}`} {...lijn(1, s * 0.36)} />, <circle key="p" cx={mx} cy={my + s * 1.1} r={s * 0.22} fill="#fff" />);
  }
  return <svg className="patroon" viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="xMidYMin slice" aria-hidden>{v}</svg>;
}
export const DoosTegel = ({ id, maat, h }: { id: string; maat?: number; h?: number }) => (
  <span className="doostegel" style={{ background: spelKleur(id), width: maat ?? "100%", height: maat, aspectRatio: maat ? undefined : `100 / ${h}` }}><Patroon id={id} h={h} /></span>
);

export const Plank = () => (
  <div className="plank" aria-hidden>
    <div>{[["woordle", 92], ["prikker", 118], ["verbanden", 128], ["kroontjes", 84], ["strengen", 78], ["top5", 108], ["schaken", 126], ["zeeslag", 96], ["scrabble", 138], ["sudoku", 90], ["dader", 122], ["krabbel", 112], ["quiz", 88]].map(([id, h]) => <i key={id} style={{ height: h, background: spelKleur(String(id)) }} />)}</div>
    <b />
  </div>
);
