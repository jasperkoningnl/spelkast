// Beelden voor Zoek de verschillen en Wanneer was dit?, uit de collectie van het Rijksmuseum (publiek domein).
// De app haalt ze via spelkamer.eu op, zodat spelers niet rechtstreeks bij een ander bedrijf aankloppen.
// Bewerkingen gebeuren hier met sharp; tools/beelden/verschillen.py kiest de plekken op dezelfde breedte.
import sharp, { type OverlayOptions, type Sharp } from "sharp";

export const BREEDTE = 900;
export type Rand = [number, number, number, number] | null; // stuk van het grote beeld in pixels: x, y, breedte, hoogte
export type Verschil = { soort: "kloon" | "spiegel" | "tint"; x: number; y: number; w: number; h: number; dx?: number; dy?: number; graden?: number };

export const iiif = (beeld: string, rand: Rand, breedte = BREEDTE) => `https://iiif.micr.io/${beeld}/${rand ? rand.join(",") : "full"}/%5E${breedte},/0/default.jpg`;

export async function haal(beeld: string, rand: Rand): Promise<Buffer> {
  if (!/^[A-Za-z0-9]{3,12}$/.test(beeld)) throw new Error("Onbekend beeld");
  const r = await fetch(iiif(beeld, rand), { headers: { "user-agent": "Spelkamer/1.0 (https://spelkamer.eu)" } });
  if (!r.ok) throw new Error(`Beeld niet gevonden (${r.status})`);
  return Buffer.from(await r.arrayBuffer());
}

/** Een wit vlak met zachte randen: het stuk loopt dan ongemerkt over in het beeld eromheen. */
function masker(w: number, h: number) {
  const r = Math.max(3, Math.round(Math.min(w, h) * 0.12));
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect x="${r}" y="${r}" width="${w - 2 * r}" height="${h - 2 * r}" rx="${r}" fill="#fff"/></svg>`)).blur(Math.max(0.5, r / 1.6)).png().toBuffer();
}

/** Draait de kleurtoon zoals PIL dat in HSV doet (tint 0 tot 255), en maakt de kleur iets zachter. */
async function tint(stuk: Sharp, graden: number): Promise<Sharp> {
  const { data, info } = await stuk.removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const stap = Math.trunc((graden / 360) * 255);
  for (let i = 0; i < data.length; i += 3) {
    const r = data[i] / 255, g = data[i + 1] / 255, b = data[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    const h8 = (((Math.round(((h / 6 + 1) % 1) * 255) + stap) % 256) + 256) % 256;
    const sat = Math.trunc(Math.round(max ? (d / max) * 255 : 0) * 0.85) / 255;
    const hh = (h8 / 255) * 6, c = max * sat, xx = c * (1 - Math.abs((hh % 2) - 1)), m = max - c;
    const [rr, gg, bb] = hh < 1 ? [c, xx, 0] : hh < 2 ? [xx, c, 0] : hh < 3 ? [0, c, xx] : hh < 4 ? [0, xx, c] : hh < 5 ? [xx, 0, c] : [c, 0, xx];
    data[i] = Math.round((rr + m) * 255); data[i + 1] = Math.round((gg + m) * 255); data[i + 2] = Math.round((bb + m) * 255);
  }
  return sharp(data, { raw: { width: info.width, height: info.height, channels: 3 } });
}

export async function bewerk(origineel: Buffer, verschillen: Verschil[]): Promise<Buffer> {
  const basis = sharp(origineel).removeAlpha();
  const { width: W = BREEDTE, height: H = BREEDTE } = await basis.metadata();
  const lagen: OverlayOptions[] = [];
  for (const v of verschillen) {
    const x = Math.trunc(v.x * W), y = Math.trunc(v.y * H), w = Math.max(8, Math.trunc(v.w * W)), h = Math.max(8, Math.trunc(v.h * H));
    let stuk: Sharp;
    if (v.soort === "kloon") {
      const sx = Math.min(W - w, Math.max(0, x + Math.trunc((v.dx ?? 0) * W))), sy = Math.min(H - h, Math.max(0, y + Math.trunc((v.dy ?? 0) * H)));
      stuk = sharp(origineel).extract({ left: sx, top: sy, width: w, height: h });
    } else if (v.soort === "spiegel") stuk = sharp(origineel).extract({ left: x, top: y, width: w, height: h }).flop();
    else stuk = await tint(sharp(origineel).extract({ left: x, top: y, width: w, height: h }), v.graden ?? 40);
    const vorm = await masker(w, h);
    const zacht = await sharp(await stuk.removeAlpha().png().toBuffer()).ensureAlpha().composite([{ input: vorm, blend: "dest-in" }]).png().toBuffer();
    lagen.push({ input: zacht, left: x, top: y });
  }
  return basis.composite(lagen).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}

export async function herpak(origineel: Buffer) {
  return sharp(origineel).jpeg({ quality: 84, mozjpeg: true }).toBuffer();
}
