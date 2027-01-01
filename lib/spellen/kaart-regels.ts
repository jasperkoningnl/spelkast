// Rekenwerk voor Prikker, zonder server, zodat ook de webversie het gebruikt.
// Breedte is altijd 1000. "vlakken" zijn landen of provincies met een kleurnummer, zo dat buren verschillen.
export type KaartVorm = { h: number; west: number; noord: number; sx: number; sy: number; mercator: boolean; land: string; rivier?: string; meer?: string; buren?: string; vlakken?: [number, string][] };
// Werelddelen waarop de wereldkaart begint: west, zuid, oost, noord.
export type Regio = { naam: string; vak: [number, number, number, number] };

const merc = (lat: number) => (Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) * 180) / Math.PI;
const terug = (m: number) => ((Math.atan(Math.exp((m * Math.PI) / 180)) - Math.PI / 4) * 360) / Math.PI;
export const naarKaart = (k: KaartVorm, lat: number, lon: number): [number, number] => [(lon - k.west) * k.sx, (k.mercator ? merc(k.noord) - merc(lat) : k.noord - lat) * k.sy];
export const vanKaart = (k: KaartVorm, x: number, y: number): [number, number] => [k.mercator ? terug(merc(k.noord) - y / k.sy) : k.noord - y / k.sy, x / k.sx + k.west];

export function afstand(a: number, b: number, c: number, d: number): number {
  const r = Math.PI / 180;
  const h = Math.sin(((c - a) * r) / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin(((d - b) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(1, h)));
}

// Binnen de eerste afstand is het raak; daarna zakt de score, op elke kaart even snel.
export const MAAT: Record<string, [raak: number, schaal: number]> = { nl: [5, 45], europa: [40, 400], wereld: [120, 1700] };
export const GEWICHT = [1, 1, 2, 3, 3];
export const prikPunten = (kaart: string, km: number) => Math.round(100 * Math.exp(-Math.max(0, km - MAAT[kaart][0]) / MAAT[kaart][1]));
export const kmTekst = (km: number) => (km < 10 ? km.toFixed(1).replace(".", ",") : String(Math.round(km)).replace(/\B(?=(\d{3})+$)/g, ".")) + " km";
