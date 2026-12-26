// Bedenktijd bij partijen tegen elkaar: wie zijn beurt 72 uur laat liggen, verliest.
import { uurNu } from "./datum";

export const UUR = 3600000;
export const TERMIJN = 72 * UUR;
const nacht = (t: number) => { const u = uurNu(new Date(t)); return u >= 22 || u < 8; };
const heelUur = (t: number) => t - (t % UUR);
/** Meldingen komen niet 's nachts. De eerste twee schuiven naar 8 uur, de laatste juist naar 21 uur de avond ervoor. */
export function momenten(sinds: number): number[] {
  const later = (t: number) => { while (nacht(t)) t = heelUur(t) + UUR; return t; };
  const eerder = (t: number) => { while (nacht(t)) t = heelUur(t) - UUR; return t; };
  return [later(sinds + 24 * UUR), later(sinds + 48 * UUR), eerder(sinds + 64 * UUR)];
}
/** 0 is nog geen waarschuwing, 3 is de laatste. */
export const fase = (sinds: number, nu: number) => momenten(sinds).filter((t) => t <= nu).length;
export const urenOver = (sinds: number, nu: number) => Math.max(1, Math.ceil((sinds + TERMIJN - nu) / UUR));
