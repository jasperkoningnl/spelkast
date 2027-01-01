# Extra lagen voor de kaarten van Prikker: buurlanden (alleen bij Nederland), meren en rivieren.
# Bron: Natural Earth (publiek domein), de GeoJSON-bestanden uit github.com/nvkelso/natural-earth-vector.
# Gebruik: python3 lagen.py <map met de geojson-bestanden> <kaarten.json>  (schrijft de lagen in kaarten.json bij)
import json, math, sys
from shapely.geometry import shape, box, mapping
from shapely.ops import unary_union

BRON, DOEL = sys.argv[1], sys.argv[2]
K = json.load(open(DOEL))
lees = lambda f: json.load(open(f"{BRON}/{f}.geojson"))["features"]
D = {"nl": (3.2, 7.35, 50.68, 53.62), "europa": (-25, 45, 34, 71.6), "wereld": (-180, 180, -57, 84)}

def projectie(k):
    v = K[k]; w, n, sx, sy = v["west"], v["noord"], v["sx"], v["sy"]
    m = lambda la: math.degrees(math.log(math.tan(math.pi / 4 + math.radians(la) / 2)))
    Y = (lambda la: (m(n) - m(la)) * sx) if v["mercator"] else (lambda la: (n - la) * sy)
    return lambda lo: (lo - w) * sx, Y

g = lambda v: ("%.1f" % v).rstrip("0").rstrip(".")
def pad(ps, X, Y, dicht, fijn):
    q = [(round(X(a) / fijn) * fijn, round(Y(b) / fijn) * fijn) for a, b in (p[:2] for p in ps)]; r = [q[0]]
    for p in q[1:]:
        if p != r[-1]: r.append(p)
    if len(r) < (4 if dicht else 2): return ""
    return "M" + g(r[0][0]) + "," + g(r[0][1]) + "L" + " ".join(g(a) + "," + g(b) for a, b in r[1:-1 if dicht else None]) + ("Z" if dicht else "")

def vlakken(geo, X, Y, fijn):
    return "".join(pad(r.coords, X, Y, True, fijn) for p in getattr(geo, "geoms", [geo]) if p.geom_type == "Polygon" for r in [p.exterior, *p.interiors])
def lijnen(geo, X, Y, fijn):
    return "".join(pad(l.coords, X, Y, False, fijn) for l in getattr(geo, "geoms", [geo]) if l.geom_type == "LineString")

# Per kaart: welke meren en rivieren, en hoe grof.
KEUS = {
    "nl": dict(meren="ne_10m_lakes", mr=99, rivieren=["ne_10m_rivers_europe", "ne_10m_rivers_lake_centerlines"], rr=99, fijn=0.5, simp=0.002),
    "europa": dict(meren="ne_10m_lakes", mr=5, rivieren=["ne_50m_rivers_lake_centerlines"], rr=7, fijn=1, simp=0.03),
    "wereld": dict(meren="ne_50m_lakes", mr=3, rivieren=["ne_50m_rivers_lake_centerlines"], rr=4, fijn=1, simp=0.15),
}
for k, (w, o, z, n) in D.items():
    X, Y = projectie(k); c = KEUS[k]; b = box(w, z, o, n)
    meren = unary_union([shape(f["geometry"]) for f in lees(c["meren"]) if (f["properties"].get("scalerank") or 0) <= c["mr"]]).intersection(b).simplify(c["simp"])
    rl = [shape(f["geometry"]) for r in c["rivieren"] for f in lees(r) if (f["properties"].get("scalerank") or 0) <= c["rr"] and f["properties"].get("featurecla", "").startswith("River")]
    rivieren = unary_union(rl).intersection(b).simplify(c["simp"])
    # Bij Nederland staan IJsselmeer en Markermeer al als water in de provinciekaart.
    K[k]["meer"] = "" if k == "nl" else vlakken(meren, X, Y, c["fijn"]); K[k]["rivier"] = lijnen(rivieren, X, Y, c["fijn"])
    if k == "nl":  # buurlanden, zodat Nederland geen eiland is
        L = lees("ne_10m_admin_0_countries")
        buren = unary_union([shape(f["geometry"]) for f in L if f["properties"]["ADM0_A3"] in ("BEL", "DEU", "LUX", "FRA")]).intersection(b.buffer(0.5)).simplify(0.003)
        K[k]["buren"] = vlakken(buren, X, Y, c["fijn"])
    print(k, {x: len(K[k].get(x, "")) for x in ("meer", "rivier", "buren")})
json.dump(K, open(DOEL, "w"), separators=(",", ":"))
