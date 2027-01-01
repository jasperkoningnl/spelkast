import { geluid } from "./geluid";
import { tijdlijn } from "./tijdlijn";
import type { Dagspel, Duel } from "./soorten";
import { woordle } from "./woordle";
import { verbanden } from "./verbanden";
import { strengen } from "./strengen";
import { top5 } from "./top5";
import { scrabble } from "./scrabble";
import { quiz } from "./quiz";
import { prikker } from "./prikker";
import { kroontjes } from "./kroontjes";
import { krabbel } from "./krabbel";
import { zeeslag } from "./zeeslag";
import { sudoku } from "./sudoku";
import { dader } from "./dader";
import { schaken } from "./schaken";
import { dammen } from "./dammen";
import { lijntje } from "./lijntje";
import { kamertje } from "./kamertje";
import { letterbak } from "./letterbak";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DAGSPELLEN: Dagspel<any, any>[] = [woordle, verbanden, strengen, top5, prikker, kroontjes, sudoku, dader, lijntje, geluid, tijdlijn];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DUELS: Duel<any>[] = [scrabble, quiz, krabbel, zeeslag, schaken, dammen, kamertje, letterbak];

export const dagspel = (id: string) => DAGSPELLEN.find((s) => s.id === id);
export const duel = (id: string) => DUELS.find((s) => s.id === id);
// Spellen die eruit zijn gehaald. Hun oude partijen zijn vervallen; de naam blijft nodig voor meldingen.
export const VERVALLEN: Record<string, string> = { verschillen: "Zoek de verschillen", jaartal: "Wanneer was dit?", negenbord: "Negenbord", vlaggenroof: "Vlaggenroof" };
export const spelNaam = (id: string) => dagspel(id)?.naam ?? duel(id)?.naam ?? VERVALLEN[id] ?? id;
