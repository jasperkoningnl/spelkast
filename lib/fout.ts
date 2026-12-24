// Een fout met een tekst die de speler mag zien.
export class Spelfout extends Error {
  status: number;
  constructor(tekst: string, status = 400) {
    super(tekst);
    this.status = status;
  }
}
