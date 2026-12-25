// Vergelijken van gokken, ook gebruikt door de zelftest.
export const plat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/^\s*(de|het|een)\s+/, "").replace(/[^a-z0-9]/g, "");
export function verschil(a: string, b: string): number {
  let rij = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) rij = b.split("").reduce((n, c, j) => [...n, Math.min(n[j] + 1, rij[j + 1] + 1, rij[j] + (a[i - 1] === c ? 0 : 1))], [i]);
  return rij[b.length];
}
