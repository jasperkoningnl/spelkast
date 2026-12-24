import { readFileSync } from "node:fs";
import path from "node:path";

// Woordenlijst van OpenTaal (opentaal.org, BSD / CC BY 3.0), gefilterd op
// woorden van 2 tot en met 15 letters zonder afkortingen en eigennamen.
let set: Set<string> | null = null;

export function woordenboek(): Set<string> {
  if (!set) set = new Set(readFileSync(path.join(process.cwd(), "data", "woorden.txt"), "utf8").split("\n"));
  return set;
}

export const isWoord = (w: string) => woordenboek().has(w.toLowerCase());
