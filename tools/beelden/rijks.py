"""Zoekt vrij te gebruiken beelden in de collectie van het Rijksmuseum.

Gebruik: python3 rijks.py <uit.jsonl> <soort> <zoekterm> [<zoekterm> ...] [--jaar=1890-1940] [--max=40]
Schrijft per beeld een regel: id, titel, maker, jaar (van, tot), micrio-id, breedte, hoogte.
Alleen beelden die het Rijksmuseum als "downloadbaar" aanmerkt (publiek domein of CC0).
"""
import json, sys, time, urllib.parse, urllib.request
from concurrent.futures import ThreadPoolExecutor

H = {"Accept": "application/ld+json", "User-Agent": "Spelkamer/1.0 (https://spelkamer.eu)"}
def get(u, json_=True):
    for poging in range(4):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers=H), timeout=40)
            return json.load(r) if json_ else r.read()
        except Exception as e:
            if poging == 3: raise
            time.sleep(2 + poging * 3)

def naam(o):
    t = [x.get("content") for x in o.get("identified_by", []) if x.get("type") == "Name"]
    nl = [x.get("content") for x in o.get("identified_by", []) if x.get("type") == "Name" and any("300388256" in (l.get("id") or "") for l in x.get("language", []))]
    return (nl or t or [""])[0]

def maker(o):
    p = o.get("produced_by", {})
    for d in [p] + p.get("part", []):
        for c in d.get("carried_out_by", []):
            n = {x.get("@language"): x.get("@value") for x in c.get("notation", [])}
            if n: return n.get("nl") or next(iter(n.values()))
    for x in o.get("referred_to_by", []):
        if "300435446" in json.dumps(x.get("classified_as", [])): return x.get("content", "")
    return ""

def info(oid):
    o = get(oid)
    ts = o.get("produced_by", {}).get("timespan", {})
    van, tot = (ts.get("begin_of_the_begin") or "")[:4], (ts.get("end_of_the_end") or "")[:4]
    vi = get(o["shows"][0]["id"]); do = get(vi["digitally_shown_by"][0]["id"])
    if "downloadbaar" not in [x.get("content") for x in do.get("referred_to_by", [])]: return None
    img = do["access_point"][0]["id"]  # https://iiif.micr.io/<id>/full/max/0/default.jpg
    mid = img.split("/")[3]
    i = get(f"https://iiif.micr.io/{mid}/info.json")
    return {"id": oid.rsplit("/", 1)[1], "titel": naam(o), "maker": maker(o), "van": van, "tot": tot, "beeld": mid, "b": i["width"], "h": i["height"]}

def veilig(x):
    try: return info(x)
    except Exception as e: print('fout', x, e, file=sys.stderr)

def main():
    uit, soort, *rest = sys.argv[1:]
    termen = [x for x in rest if not x.startswith("--")]
    opt = dict(x[2:].split("=") for x in rest if x.startswith("--"))
    jaren = [int(x) for x in opt.get("jaar", "0-0").split("-")]
    maxi = int(opt.get("max", 40))
    gezien = set()
    try: gezien = {json.loads(l)["id"] for l in open(uit)}
    except FileNotFoundError: pass
    ids = []
    for term in termen:
        for jaar in (range(jaren[0], jaren[1] + 1, 5) if jaren[0] else [None]):
            q = {"type": soort, "imageAvailable": "true"}
            if term != "-": q["title"] = term
            if jaar: q["creationDate"] = str(jaar)
            u, deze = "https://data.rijksmuseum.nl/search/collection?" + urllib.parse.urlencode(q), []
            while u and len(deze) < maxi:
                d = get(u)
                deze += [x["id"] for x in d.get("orderedItems", []) if x["id"].rsplit("/", 1)[1] not in gezien and x["id"] not in ids and x["id"] not in deze]
                u = d.get("next", {}).get("id")
            ids += deze[:maxi]
    print(len(ids), "kandidaten", file=sys.stderr)
    with ThreadPoolExecutor(4) as pool, open(uit, "a") as f:
        for r in pool.map(veilig, ids):
            if r: f.write(json.dumps(r, ensure_ascii=False) + "\n"); f.flush()

if __name__ == "__main__":
    main()
