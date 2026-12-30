"""Maakt sets van vijf foto's voor Wanneer was dit?.

Gebruik: python3 jaartallen.py <fotos.jsonl> <uit.json> [<voorbeelden-map>]
Alleen foto's waarvan het jaar op hooguit drie jaar na bekend is. Albumbladen en opgeplakte afdrukken
worden bijgesneden tot de foto zelf (zie rand_eraf in verschillen.py).
"""
import json, os, random, sys
from verschillen import haal, rand_eraf

def main():
    bron, uitpad, *rest = sys.argv[1:]
    vb = rest[0] if rest else None
    if vb: os.makedirs(vb, exist_ok=True)
    fotos, gezien = [], set()
    for regel in open(bron):
        k = json.loads(regel)
        if k["id"] in gezien or not k["van"] or not k["tot"]: continue
        gezien.add(k["id"])
        van, tot = int(k["van"]), int(k["tot"])
        t = k["titel"].lower()
        if tot - van > 3 or "album" in t or "reproductie" in t or "toegangsbewijs" in t: continue
        try:
            im = haal(k["beeld"])
            snit = rand_eraf(im)
            rand = None
            if snit == "weg": print("geen snit", k["id"], file=sys.stderr); continue
            if snit and (snit[2] - snit[0]) < im.width * 0.95:
                f = k["b"] / im.width
                rand = [int(snit[0] * f), int(snit[1] * f), int((snit[2] - snit[0]) * f), int((snit[3] - snit[1]) * f)]
                if vb: haal(k["beeld"], rand).save(f"{vb}/{k['id']}.jpg")
            elif vb: im.save(f"{vb}/{k['id']}.jpg")
        except Exception as e:
            print("fout", k["id"], e, file=sys.stderr); continue
        fotos.append({"id": k["id"], "beeld": k["beeld"], "rand": rand, "titel": k["titel"], "maker": k["maker"], "jaar": round((van + tot) / 2), "bron": "Rijksmuseum"})
        print("foto", k["id"], (van + tot) // 2, k["titel"][:60], file=sys.stderr)
    # Vijf per set, verspreid over de tijd: sorteer op jaar, verdeel in vijf banden en neem uit elke band er een.
    rng = random.Random(7)
    fotos.sort(key=lambda f: f["jaar"])
    banden = [fotos[i * len(fotos) // 5:(i + 1) * len(fotos) // 5] for i in range(5)]
    for b in banden: rng.shuffle(b)
    sets = []
    for n in range(min(len(b) for b in banden)):
        groep = [b[n] for b in banden]; rng.shuffle(groep)
        sets.append({"id": f"j{n + 1:03d}", "fotos": groep})
    json.dump(sets, open(uitpad, "w"), ensure_ascii=False, indent=0)
    print(len(fotos), "foto's,", len(sets), "sets", file=sys.stderr)

if __name__ == "__main__":
    main()
