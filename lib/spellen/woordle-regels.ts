export type Kleur = "goed" | "plek" | "fout";

export function beoordeel(gok: string, antwoord: string): Kleur[] {
  const res: Kleur[] = Array(5).fill("fout");
  const rest: Record<string, number> = {};
  for (let i = 0; i < 5; i++) {
    if (gok[i] === antwoord[i]) res[i] = "goed";
    else rest[antwoord[i]] = (rest[antwoord[i]] || 0) + 1;
  }
  for (let i = 0; i < 5; i++) {
    if (res[i] !== "goed" && rest[gok[i]] > 0) {
      res[i] = "plek";
      rest[gok[i]]--;
    }
  }
  return res;
}
