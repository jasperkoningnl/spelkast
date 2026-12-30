"""Maakt puzzels voor Zoek de verschillen uit beelden van het Rijksmuseum.

Gebruik: python3 verschillen.py <kandidaten.jsonl> <uit.json> [<voorbeelden-map>]
Per beeld kiest het vijf plekken met veel detail en past daar een bewerking op toe:
  kloon:   het stuk wordt vervangen door een stuk ernaast (iets verdwijnt)
  spiegel: het stuk wordt gespiegeld
  tint:    het stuk krijgt een andere kleur
De server (lib/beelden.ts) voert dezelfde bewerkingen uit met sharp; dit script kiest alleen de plekken
en bewaart ze als verhoudingen (0 tot 1), zodat ze bij elke breedte kloppen.
"""
import io, json, os, random, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

B = 900  # breedte waarop gekozen wordt
H = {"User-Agent": "Spelkamer/1.0 (https://spelkamer.eu)"}

def haal(mid, rand=None):
    regio = "full" if not rand else ",".join(str(int(x)) for x in rand)
    u = f"https://iiif.micr.io/{mid}/{regio}/{B},/0/default.jpg"
    return Image.open(io.BytesIO(urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=60).read())).convert("RGB")

def lijnen(g):
    """Sterkste rechte lijn links, rechts, boven en onder, met hoe sterk die is ten opzichte van de rest."""
    h, w = g.shape
    dx = np.abs(np.diff(g, axis=1)); dy = np.abs(np.diff(g, axis=0))
    kol = dx[h // 5: 4 * h // 5].mean(0); rij = dy[:, w // 5: 4 * w // 5].mean(1)
    def piek(v, a, b): i = int(np.argmax(v[a:b])) + a; return i, v[i] / (np.median(v) + 0.5)
    return piek(kol, 2, int(w * 0.35)), piek(kol, int(w * 0.65), w - 3), piek(rij, 2, int(h * 0.35)), piek(rij, int(h * 0.65), h - 3)

def rand_eraf(im):
    """Zoekt de foto binnen een scan met achtergrond, karton of albumpagina: telkens de sterkste rechte randen,
    hooguit twee keer (achtergrond, dan karton). None als er niets af hoeft."""
    g = np.asarray(im.convert("L").filter(ImageFilter.GaussianBlur(1.2)), dtype=float)
    H, W = g.shape
    x0, y0, x1, y1 = 0, 0, W, H
    for _ in range(2):
        d = g[y0:y1, x0:x1]
        (l, sl), (r, sr), (b, sb), (o, so) = lijnen(d)
        if min(sl, sr, sb, so) < 3.5 or (r - l) * (o - b) < 0.3 * d.shape[0] * d.shape[1]: break
        x0, y0, x1, y1 = x0 + l, y0 + b, x0 + r, y0 + o
    if (x0, y0, x1, y1) == (0, 0, W, H): return None
    m = 0.012 * W
    return (x0 + m, y0 + m, x1 - m, y1 - m)

def detail(im):
    a = np.asarray(im.convert("L"), dtype=float)
    gx = np.abs(np.diff(a, axis=1, prepend=a[:, :1])); gy = np.abs(np.diff(a, axis=0, prepend=a[:1]))
    return gx + gy

def masker(w, h):
    r = max(3, int(min(w, h) * 0.12))
    m = Image.new("L", (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((r, r, w - r, h - r), r, fill=255)
    return m.filter(ImageFilter.GaussianBlur(r / 1.6))

def pas_toe(org, nw, v):
    W, Hh = org.size
    x, y, w, h = int(v["x"] * W), int(v["y"] * Hh), max(8, int(v["w"] * W)), max(8, int(v["h"] * Hh))
    if v["soort"] == "kloon":
        sx, sy = x + int(v["dx"] * W), y + int(v["dy"] * Hh)
        st = org.crop((sx, sy, sx + w, sy + h))
    elif v["soort"] == "spiegel":
        st = org.crop((x, y, x + w, y + h)).transpose(Image.FLIP_LEFT_RIGHT)
    else:
        hh, ss, vv = org.crop((x, y, x + w, y + h)).convert("HSV").split()
        hh = hh.point(lambda p: (p + int(v["graden"] / 360 * 255)) % 256)
        st = Image.merge("HSV", (hh, ss.point(lambda p: int(p * 0.85)), vv)).convert("RGB")
    nw.paste(st, (x, y), masker(w, h))

def toegestaan(tint):
    """Verschuivingen die geen paarse of roze vlek geven. tint in graden."""
    return [g for g in range(-55, 56, 5) if abs(g) >= 25 and 12 <= (tint + g) % 360 <= 245]

def toon(hsv_stuk):
    """Gemiddelde kleurtoon in graden, ook als die rond rood (0 en 360) ligt."""
    h = hsv_stuk[..., 0] / 255 * 2 * np.pi
    w = hsv_stuk[..., 1] + 1
    return float(np.degrees(np.arctan2((np.sin(h) * w).sum(), (np.cos(h) * w).sum())) % 360)

def kies(im, rng):
    W, Hh = im.size
    d = detail(im)
    hsv = np.asarray(im.convert("HSV"), dtype=float)
    a = np.asarray(im, dtype=float)
    kandidaten = []
    for s in (0.075, 0.095, 0.115):
        w = int(W * s); h = int(w * rng.uniform(0.8, 1.2))
        for y in range(int(Hh * 0.08), Hh - h - int(Hh * 0.04), max(6, h // 3)):
            for x in range(int(W * 0.04), W - w - int(W * 0.04), max(6, w // 3)):
                kandidaten.append((d[y:y + h, x:x + w].mean(), x, y, w, h))
    kandidaten.sort(reverse=True)
    top = kandidaten[: max(40, len(kandidaten) // 6)]
    rng.shuffle(top)
    gekozen, uit = [], []
    soorten = ["kloon", "kloon", "spiegel", "tint", rng.choice(["kloon", "spiegel", "tint"])]
    rng.shuffle(soorten)
    for _, x, y, w, h in top:
        if len(gekozen) == 5: break
        if any(abs((x + w / 2) - (gx + gw / 2)) < (w + gw) * 0.75 and abs((y + h / 2) - (gy + gh / 2)) < (h + gh) * 0.75 for gx, gy, gw, gh in gekozen): continue
        soort = soorten[len(gekozen)]
        stuk = a[y:y + h, x:x + w]
        v = {"soort": soort, "x": x / W, "y": y / Hh, "w": w / W, "h": h / Hh}
        if soort == "spiegel":
            if np.abs(stuk - stuk[:, ::-1]).mean() < 15: continue
        elif soort == "tint":
            if hsv[y:y + h, x:x + w, 1].mean() < 28 or hsv[y:y + h, x:x + w, 2].mean() < 50: continue
            # Geen paars of roze: dat valt meteen op als nep.
            tint = toon(hsv[y:y + h, x:x + w])
            kan = toegestaan(tint)
            if not kan: continue
            v["graden"] = rng.choice(kan)
        else:
            # Een rustig stuk ernaast met ongeveer dezelfde kleur als de rand: dan lijkt iets weg.
            ring = lambda q: np.concatenate([q[:3].reshape(-1, 3), q[-3:].reshape(-1, 3), q[:, :3].reshape(-1, 3), q[:, -3:].reshape(-1, 3)])
            beste = None
            for dx, dy in [(-1.15, 0), (1.15, 0), (0, -1.15), (0, 1.15), (-1.15, -1.15), (1.15, 1.15), (-2.2, 0), (2.2, 0)]:
                sx, sy = int(x + dx * w), int(y + dy * h)
                if sx < 0 or sy < 0 or sx + w > W or sy + h > Hh: continue
                bron = a[sy:sy + h, sx:sx + w]
                # De randen moeten op elkaar lijken, anders zie je een vlek.
                kost = np.abs(ring(bron) - ring(stuk)).mean()
                if np.abs(bron - stuk).mean() < 14: continue
                if not beste or kost < beste[0]: beste = (kost, sx - x, sy - y)
            if not beste or beste[0] > 24: continue
            v["dx"], v["dy"] = beste[1] / W, beste[2] / Hh
        # Is het verschil echt te zien?
        org = im.crop((x, y, x + w, y + h)); nw = org.copy()
        proef = dict(v, x=0, y=0, w=1, h=1)
        if soort == "kloon": nw = im.crop((x + int(v["dx"] * W), y + int(v["dy"] * Hh), x + int(v["dx"] * W) + w, y + int(v["dy"] * Hh) + h))
        else: pas_toe(org, nw, proef)
        if np.abs(np.asarray(nw, float) - np.asarray(org, float)).mean() < (7 if soort == "tint" else 12): continue
        gekozen.append((x, y, w, h)); uit.append({k: round(val, 4) if isinstance(val, float) else val for k, val in v.items()})
    return uit if len(uit) == 5 else None

def main():
    bron, uitpad, *rest = sys.argv[1:]
    voorbeeld = rest[0] if rest else None
    if voorbeeld: os.makedirs(voorbeeld, exist_ok=True)
    try: puzzels = json.load(open(uitpad))
    except FileNotFoundError: puzzels = []
    gedaan = {p["id"] for p in puzzels}
    for regel in open(bron):
        k = json.loads(regel)
        if k["id"] in gedaan or "album" in k["titel"].lower(): continue
        if not 1.15 <= k["b"] / k["h"] <= 2.1: continue
        try:
            im = haal(k["beeld"])
            snit = rand_eraf(im)
            rand = None
            if snit == "weg": continue
            if snit and (snit[2] - snit[0]) < im.width * 0.93:
                f = k["b"] / im.width
                rand = [snit[0] * f, snit[1] * f, (snit[2] - snit[0]) * f, (snit[3] - snit[1]) * f]
                if not 1.15 <= rand[2] / rand[3] <= 2.1: continue
                im = haal(k["beeld"], rand)
            rng = random.Random(k["id"])
            v = kies(im, rng)
        except Exception as e:
            print("fout", k["id"], e, file=sys.stderr); continue
        if not v: print("geen vijf plekken", k["id"], file=sys.stderr); continue
        p = {"id": k["id"], "beeld": k["beeld"], "rand": [int(x) for x in rand] if rand else None, "titel": k["titel"], "maker": k["maker"], "jaar": k["van"] if k["van"] == k["tot"] else f"{k['van']}-{k['tot']}", "verhouding": round(im.width / im.height, 4), "verschillen": v}
        puzzels.append(p)
        json.dump(puzzels, open(uitpad, "w"), ensure_ascii=False, indent=0)
        if voorbeeld:
            nw = im.copy()
            for x in v: pas_toe(im, nw, x)
            vel = Image.new("RGB", (im.width, im.height * 2 + 10), "white"); vel.paste(im, (0, 0)); vel.paste(nw, (0, im.height + 10))
            dr = ImageDraw.Draw(vel)
            for x in v: dr.rectangle((x["x"] * im.width, im.height + 10 + x["y"] * im.height, (x["x"] + x["w"]) * im.width, im.height + 10 + (x["y"] + x["h"]) * im.height), outline="red", width=2)
            vel.save(f"{voorbeeld}/{k['id']}.jpg", quality=80)
        print("klaar", k["id"], k["titel"][:60], file=sys.stderr)

if __name__ == "__main__":
    main()
