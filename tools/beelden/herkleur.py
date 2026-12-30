"""Kiest de kleurverschuivingen in een verschillen-bestand opnieuw met de strengere regel (geen paars of roze).
Gebruik: python3 herkleur.py <verschillen.json>"""
import json, random, sys
import numpy as np
from verschillen import haal, pas_toe, toegestaan, toon

pad = sys.argv[1]
puzzels = json.load(open(pad))
weg = []
for p in puzzels:
    tints = [v for v in p["verschillen"] if v["soort"] == "tint"]
    if not tints: continue
    im = haal(p["beeld"], p["rand"]); W, H = im.size
    hsv = np.asarray(im.convert("HSV"), dtype=float); rng = random.Random(p["id"] + "kleur")
    for v in tints:
        x, y, w, h = int(v["x"] * W), int(v["y"] * H), int(v["w"] * W), int(v["h"] * H)
        kan = toegestaan(toon(hsv[y:y + h, x:x + w])); rng.shuffle(kan)
        goed = None
        for g in kan:
            org = im.crop((x, y, x + w, y + h)); nw = org.copy(); pas_toe(org, nw, dict(v, x=0, y=0, w=1, h=1, graden=g))
            if np.abs(np.asarray(nw, float) - np.asarray(org, float)).mean() >= 7: goed = g; break
        if goed is None: weg.append(p["id"]); break
        v["graden"] = goed
    print(p["id"], [v["graden"] for v in tints], file=sys.stderr)
puzzels = [p for p in puzzels if p["id"] not in weg]
json.dump(puzzels, open(pad, "w"), ensure_ascii=False, indent=0)
print(len(puzzels), "puzzels,", len(weg), "weg", file=sys.stderr)
