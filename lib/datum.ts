// Datumhulpjes, altijd in Nederlandse tijd.

export function datumSleutel(d: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Amsterdam", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

export function plusDagen(sleutel: string, n: number): string {
  const [y, m, d] = sleutel.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function maandDag(sleutel: string): string {
  return sleutel.slice(5);
}

export function uurNu(d: Date = new Date()): number {
  return Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Amsterdam", hour: "2-digit", hour12: false }).format(d)) % 24;
}

// 1 = maandag, 7 = zondag
export function weekdag(sleutel: string): number {
  const [y, m, d] = sleutel.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay() || 7;
}

export function maandagVan(sleutel: string): string {
  return plusDagen(sleutel, 1 - weekdag(sleutel));
}

export function weekNummer(sleutel: string): number {
  const donderdag = plusDagen(maandagVan(sleutel), 3);
  const jaar = Number(donderdag.slice(0, 4));
  return Math.floor((Date.parse(donderdag) - Date.UTC(jaar, 0, 1)) / 86400000 / 7) + 1;
}

const MAANDEN = ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"];
export function maandNaam(sleutel: string): string {
  return MAANDEN[Number(sleutel.slice(5, 7)) - 1];
}

export function duur(ms: number): string {
  const s = Math.round(ms / 1000);
  if (s >= 3600) return `${Math.floor(s / 3600)} u ${Math.floor((s % 3600) / 60)} min`;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}
