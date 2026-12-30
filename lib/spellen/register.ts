import { geluid } from "./geluid";
import { jaartal } from "./jaartal";
import { verschillen } from "./verschillen";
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
import { negenbord } from "./negenbord";
import { vlaggenroof } from "./vlaggenroof";
import { kamertje } from "./kamertje";
import { letterbak } from "./letterbak";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DAGSPELLEN: Dagspel<any, any>[] = [woordle, verbanden, strengen, top5, prikker, kroontjes, sudoku, dader, lijntje, verschillen, jaartal, geluid];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DUELS: Duel<any>[] = [scrabble, quiz, krabbel, zeeslag, schaken, dammen, negenbord, kamertje, letterbak, vlaggenroof];

export const dagspel = (id: string) => DAGSPELLEN.find((s) => s.id === id);
export const duel = (id: string) => DUELS.find((s) => s.id === id);
export const spelNaam = (id: string) => dagspel(id)?.naam ?? duel(id)?.naam ?? id;
