// Controle op spelersnamen. Iedereen in een kamer en op de landelijke lijst ziet ze.
// Bewust een korte lijst: liever een enkele grove naam die erdoor glipt dan gewone namen die
// geweigerd worden. Wie iets mist, kan het hier toevoegen.

// Worden overal in de naam gezocht, ook als deel van een woord.
const OVERAL = [
  "kanker", "tering", "tyfus", "klootzak", "lul", "kut", "hoer", "slet", "neuk", "flikker", "mongool",
  "kankerlijer", "teringlijer", "godverdomme", "hitler", "fuck", "shit", "bitch", "cunt", "nigger", "nigga",
  "whore", "slut", "dick", "pussy", "penis", "vagina", "sperma", "porno", "porn", "sex", "seks",
];
// Alleen als hele naam of als los woord, omdat ze ook in gewone namen voorkomen.
const LOS = ["pik", "nazi", "kak", "pis", "zak", "eikel", "trut", "teef", "homo", "dik", "ass", "anus", "admin", "beheerder", "spelkamer", "moderator"];
// Delen van gewone namen en woorden die anders onterecht geweigerd worden.
const UITZONDERING = ["hoera", "lulu", "kutsch", "dickens", "dickson", "sexton", "essex", "middlesex", "hoeri"];

const LEET: Record<string, string> = { "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "@": "a", $: "s", "!": "i" };

function plat(naam: string): string {
  return naam
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[0134578@$!]/g, (t) => LEET[t] ?? t);
}

/** Geeft een reden terug als de naam niet mag, anders null. */
export function naamProbleem(naam: string): string | null {
  const ruw = naam.trim();
  if (!ruw) return "Vul een naam in.";
  if (/https?:|www\.|\.(nl|com|be|eu|org|net)\b|@/i.test(ruw)) return "Een naam mag geen website of mailadres zijn.";
  if ((ruw.match(/\d/g) ?? []).length > 4) return "Een naam mag geen telefoonnummer zijn.";
  const p = plat(ruw);
  const woorden = p.split(/[^a-z]+/).filter(Boolean);
  let rest = p.replace(/[^a-z]/g, "");
  for (const u of UITZONDERING) rest = rest.split(u.replace(/[^a-z]/g, "")).join("");
  if (OVERAL.some((w) => rest.includes(w)) || woorden.some((w) => LOS.includes(w)) || LOS.includes(p.replace(/[^a-z]/g, ""))) {
    return "Kies een andere naam. Deze naam is niet toegestaan.";
  }
  return null;
}
