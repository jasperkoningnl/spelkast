// Beelden voor de dagspellen. Elke afbeelding verandert nooit, dus mag hij een jaar in de cache.
import { bewerk, haal, herpak } from "@/lib/beelden";
import { JAARSETS } from "@/lib/spellen/jaartal";
import { VERSCHILLEN } from "@/lib/spellen/verschillen";

export const maxDuration = 30;

export async function GET(_: Request, { params }: { params: Promise<{ pad: string[] }> }) {
  const pad = (await params).pad;
  try {
    let jpg: Buffer | null = null;
    if (pad[0] === "v" && pad.length === 3 && /^[01]\.jpg$/.test(pad[2])) {
      const p = VERSCHILLEN.find((x) => x.id === pad[1]);
      if (p) { const org = await haal(p.beeld, p.rand); jpg = pad[2] === "1.jpg" ? await bewerk(org, p.verschillen) : await herpak(org); }
    } else if (pad[0] === "j" && pad.length === 2) {
      const f = JAARSETS.flatMap((s) => s.fotos).find((x) => `${x.id}.jpg` === pad[1]);
      if (f) jpg = await herpak(await haal(f.beeld, f.rand));
    }
    if (!jpg) return new Response("Niet gevonden", { status: 404 });
    return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg", "cache-control": "public, max-age=31536000, s-maxage=31536000, immutable" } });
  } catch (e) {
    console.error("Beeld", pad.join("/"), e);
    return new Response("Beeld niet beschikbaar", { status: 502, headers: { "cache-control": "no-store" } });
  }
}
