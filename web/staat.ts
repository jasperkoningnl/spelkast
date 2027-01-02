"use client";
import { createContext, useContext, useSyncExternalStore } from "react";

export type Lid = { id: number; naam: string; kleur: number; avatar?: string; actief: boolean; email?: string; beheerder?: boolean };
export type DagUitslag = { lid: number; punten: number; bonus: number; score: number; ms: number; gewonnen: boolean };
export type DagInfo = { id: string; naam: string; status: "open" | "bezig" | "klaar"; reeks: number; gespeeld: number[]; uitslagen: DagUitslag[] };
export type DuelInfo = { id: string; naam: string; min: number; max: number };
export type PartijInfo = { id: number; spel: string; klaar: boolean; door: number; bijgewerkt: number; spelers: { id: number; aanZet: boolean; score: number | null; plek: number | null; punten: number | null; tot: number | null }[]; verlopen: number[]; uitdaging: boolean; nieuweUitslag?: boolean };
export type KamerApp = { id: number; naam: string; gestart: boolean; ikBeheer: boolean; code: string | null; leden: { id: number; beheerder: boolean }[]; max: number; min: number };
export type Thuis = {
  ik: { id: number; naam: string; kleur: number; avatar?: string; beheerder: boolean; email: string };
  leden: Lid[]; dag: string; reeks: number; besteReeks: number; dagspellen: DagInfo[]; duels: DuelInfo[]; favorieten: { dag: string[]; samen: string[] }; partijen: PartijInfo[]; nieuweBekers: Beker[]; kamers: KamerApp[];
  welkom: boolean; alleen: number | null;
};
export type Beker = { id: string; kamer?: number; lid: number; spel: string; periode: "week" | "maand" | "jaar"; metaal: "brons" | "zilver" | "goud"; van: string; tot: string; naam: string; waarde: number; eenheid: "punten" | "overwinningen"; met: number[] };
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Los = any;
export type DagStand = { dag: string; puzzel: Los; zetten: Los[]; klaar: boolean; gewonnen: boolean; punten: number; samenvatting: string; emoji: string; ms: number; gepauzeerd?: boolean };
export type Partij = { id: number; spel: string; versie: number; klaar: boolean; aanZet: number[]; uitslag: { speler: number; score: number; plek: number; punten: number }[] | null; rating: Record<string, number> | null; verlopen: number[]; beeld: Los };

export type Scherm =
  | { s: "vandaag" | "samen" | "stand" | "ideeen" | "profiel" | "over" }
  | { s: "favorieten"; soort?: "dag" | "samen" }
  | { s: "kast"; id: number; kamer?: number }
  | { s: "kamers" }
  | { s: "kamer"; id: number }
  | { s: "meedoen"; code: string }
  | { s: "dag"; spel: string }
  | { s: "partij"; id: number; spel: string }
  | { s: "nieuw"; spel?: string };

export class ApiFout extends Error {
  constructor(tekst: string, public status: number) {
    super(tekst);
  }
}

const bewaar = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k);
    else localStorage.setItem(k, v);
  } catch {}
};
const lees = (k: string) => {
  try {
    return localStorage.getItem(k);
  } catch {
    return null;
  }
};
export const opslag = { bewaar, lees };

// De woordenlijst van OpenTaal, een keer geladen. Tot die er is, laat de app alles door en beslist de server.
let woorden: Set<string> | null = null;
let laden: Promise<void> | null = null;
export const laadWoorden = () =>
  (laden ??= fetch("/woorden.txt")
    .then((r) => (r.ok ? r.text() : Promise.reject()))
    .then((t) => void (woorden = new Set(t.split("\n"))))
    .catch(() => void (laden = null)));
export const isWoord = (w: string) => (woorden ? woorden.has(w.toLowerCase()) : true);

const VANDAAG: Scherm = { s: "vandaag" };

export class Staat {
  token: string | null = null;
  thuis: Thuis | null = null;
  laadfout: string | null = null;
  melding: string | null = null;
  pad: Scherm[] = [VANDAAG];
  private diep = 0;
  private versie = 0;
  private luisteraars = new Set<() => void>();
  abonneer = (f: () => void) => {
    this.luisteraars.add(f);
    return () => void this.luisteraars.delete(f);
  };
  stand = () => this.versie;
  meld() {
    this.versie++;
    this.luisteraars.forEach((f) => f());
  }

  start() {
    this.token = lees("token");
    const h = history.state;
    if (h?.pad?.length) [this.pad, this.diep] = [h.pad, h.diep ?? 0];
    window.addEventListener("popstate", (e) => {
      this.pad = e.state?.pad ?? [VANDAAG];
      this.diep = e.state?.diep ?? 0;
      this.meld();
    });
    this.meld();
  }

  get scherm() {
    return this.pad[this.pad.length - 1];
  }
  private zetPad(pad: Scherm[], nieuw: boolean) {
    this.pad = pad;
    if (nieuw) this.diep++;
    history[nieuw ? "pushState" : "replaceState"]({ pad, diep: this.diep }, "", "/spelen");
    this.meld();
  }
  naar(s: Scherm) {
    this.zetPad([...this.pad, s], true);
  }
  tab(s: Scherm) {
    this.zetPad(s.s === "vandaag" ? [VANDAAG] : [VANDAAG, s], false);
  }
  vervang(s: Scherm) {
    this.zetPad([...this.pad.slice(0, -1), s], false);
  }
  terug() {
    if (this.diep > 0) history.back();
    else if (this.pad.length > 1) this.zetPad(this.pad.slice(0, -1), false);
  }

  /** De kamer die je nu bekijkt: de laatst gekozen tijdens dit bezoek, of anders je thuiskamer, die de server vooraan zet. */
  gekozenKamer: number | null = null;
  kamer(t: Thuis): KamerApp | null {
    return t.kamers.find((k) => k.id === this.gekozenKamer) ?? t.kamers[0] ?? null;
  }
  kiesKamer(id: number) {
    this.gekozenKamer = id;
    this.meld();
  }
  /** Een uitnodiging uit een link: na het inloggen doe je meteen mee. */
  bewaarUitnodiging(code: string, van?: string | null) {
    bewaar("uitnodiging", code);
    bewaar("uitnodigVan", van ?? null);
  }
  async pakUitnodiging() {
    const c = lees("uitnodiging");
    if (!c || !this.thuis) return;
    const weg = () => { bewaar("uitnodiging", null); bewaar("uitnodigVan", null); };
    try {
      const info = await this.haal<{ id: number; naam: string; alLid: boolean; vol: boolean }>(`kamers/code?code=${encodeURIComponent(c)}`);
      if (!info.alLid) {
        if (info.vol) throw new Error("vol");
        this.thuis = await this.stuur<Thuis>("kamers/meedoen", { code: c });
        this.zeg(`Welkom in ${info.naam}`);
      }
      weg();
      this.kiesKamer(info.id);
      this.zetPad([VANDAAG], false);
    } catch {
      // Lukt het niet vanzelf, dan het scherm met uitleg.
      weg();
      this.zetPad([VANDAAG, { s: "meedoen", code: c }], false);
    }
  }

  lid(id: number): Lid {
    return this.thuis?.leden.find((l) => l.id === id) ?? { id, naam: "?", kleur: 0, actief: false };
  }
  zeg(tekst: string | null) {
    this.melding = tekst;
    this.meld();
  }
  fout(e: unknown) {
    if (!(e instanceof ApiFout)) throw e;
    if (e.status === 401 && this.token) this.uit();
    else this.zeg(e.message);
  }
  async doe(werk: () => Promise<unknown>) {
    try {
      await werk();
    } catch (e) {
      this.fout(e);
    }
  }

  haal = <T>(pad: string) => this.roep<T>("GET", pad);
  stuur = <T>(pad: string, l: object = {}) => this.roep<T>("POST", pad, l);
  /** Voor een bericht dat ook nog aan moet komen als het tabblad net dichtgaat. */
  seintje(pad: string, l: object) {
    if (!this.token) return;
    void fetch(`/api/${pad}`, { method: "POST", keepalive: true, headers: { "content-type": "application/json", authorization: `Bearer ${this.token}` }, body: JSON.stringify(l) }).catch(() => {});
  }
  private async roep<T>(method: string, pad: string, l?: object): Promise<T> {
    let r: Response;
    try {
      r = await fetch(`/api/${pad}`, {
        method,
        signal: AbortSignal.timeout(25000),
        headers: { ...(l ? { "content-type": "application/json" } : {}), ...(this.token ? { authorization: `Bearer ${this.token}` } : {}) },
        body: l && JSON.stringify(l),
      });
    } catch {
      throw new ApiFout("Geen verbinding. Controleer je internet.", 0);
    }
    const j = await r.json().catch(() => null);
    if (!r.ok || !j) throw new ApiFout(j?.fout ?? `De server geeft geen goed antwoord (${r.status}).`, r.ok ? 502 : r.status);
    return j as T;
  }

  async ververs() {
    if (!this.token) return;
    try {
      this.thuis = await this.haal<Thuis>("thuis");
      this.laadfout = null;
    } catch (e) {
      if (!(e instanceof ApiFout)) throw e;
      if (e.status === 401) return this.uit();
      this.laadfout = e.message;
    }
    this.meld();
  }
  async binnen(token: string) {
    this.token = token;
    bewaar("token", token);
    this.zetPad([VANDAAG], false);
    await this.ververs();
    await this.pakUitnodiging();
  }
  uit() {
    this.token = this.thuis = null;
    bewaar("token", null);
    this.zetPad([VANDAAG], false);
  }

  // Opent wat er in een melding staat: "partij/12", "stand" of "thuis".
  open(doel: string) {
    return this.doe(async () => {
      if (doel.startsWith("partij/")) {
        const p = await this.haal<Partij>(`partijen/${Number(doel.slice(7))}`);
        this.zetPad([VANDAAG, { s: "samen" }, { s: "partij", id: p.id, spel: p.spel }], false);
      } else {
        if (doel === "kast" && !this.thuis) await this.ververs();
        if (doel === "kast" && this.thuis) this.zetPad([VANDAAG, { s: "kast", id: this.thuis.ik.id }], false);
        else this.tab(doel === "stand" ? { s: "stand" } : VANDAAG);
      }
    });
  }
}

export const Verband = createContext<Staat>(null!);
export function useStaat() {
  const st = useContext(Verband);
  useSyncExternalStore(st.abonneer, st.stand, () => 0);
  return st;
}

export const duur = (ms: number) => {
  const s = Math.round(ms / 1000);
  return s >= 3600 ? `${Math.floor(s / 3600)} u ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};
export const opsomming = (n: string[]) => (n.length < 2 ? (n[0] ?? "") : `${n.slice(0, -1).join(", ")} en ${n[n.length - 1]}`);
/** Hoe lang iemand nog heeft voor zijn beurt. */
export const nogTijd = (tot: number[]) => { if (!tot.length) return ""; const u = Math.ceil((Math.min(...tot) - Date.now()) / 3600000); return u <= 1 ? ", nog minder dan een uur" : `, nog ${Math.min(72, u)} uur`; };
export const mv = (n: number, een: string, meer: string) => `${n} ${n === 1 ? een : meer}`;
export const schudden = <T,>(a: T[]) => {
  const r = a.slice();
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [r[i], r[j]] = [r[j], r[i]];
  }
  return r;
};

export async function deel(st: Staat, text: string) {
  try {
    if (navigator.share) return await navigator.share({ text });
  } catch (e) {
    if ((e as Error).name === "AbortError") return;
  }
  if (/iphone|ipad|android/i.test(navigator.userAgent)) return void (location.href = `https://wa.me/?text=${encodeURIComponent(text)}`);
  try {
    await navigator.clipboard.writeText(text);
    st.zeg("Gekopieerd, plak het in WhatsApp");
  } catch {
    st.zeg("Delen lukt niet in deze browser");
  }
}

export const isApple = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
export const isApp = () => matchMedia("(display-mode: standalone)").matches || (navigator as Los).standalone === true;
