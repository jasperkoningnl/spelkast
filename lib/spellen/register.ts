import type { Dagspel, Duel } from "./soorten";
import { woordle } from "./woordle";
import { verbanden } from "./verbanden";
import { strengen } from "./strengen";
import { top5 } from "./top5";
import { scrabble } from "./scrabble";
import { quiz } from "./quiz";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DAGSPELLEN: Dagspel<any, any>[] = [woordle, verbanden, strengen, top5];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const DUELS: Duel<any>[] = [scrabble, quiz];

export const dagspel = (id: string) => DAGSPELLEN.find((s) => s.id === id);
export const duel = (id: string) => DUELS.find((s) => s.id === id);
export const spelNaam = (id: string) => dagspel(id)?.naam ?? duel(id)?.naam ?? id;
