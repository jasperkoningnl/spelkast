# Gekleurde vlakken voor de kaarten van Prikker: per land (Europa, wereld) of per provincie (Nederland) een vlak
# met een kleurnummer, zo gekozen dat buren verschillen. Bron: Natural Earth (publiek domein).
# Gebruik: python3 kleuren.py <map met geojson> <kaarten.json>  (schrijft "vlakken": [[kleur, pad], ...] bij)
import json, math, re, sys
from shapely.geometry import shape, box, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.validation import make_valid

BRON, DOEL = sys.argv[1], sys.argv[2]
K = json.load(open(DOEL))
lees = lambda f: json.load(open(f"{BRON}/{f}.geojson"))["features"]
D = {"nl": (3.2, 7.35, 50.68, 53.62), "europa": (-25, 45, 34, 71.6), "wereld": (-180, 180, -57, 84)}
m = lambda la: math.degrees(math.log(math.tan(math.pi / 4 + math.radians(la) / 2)))
mi = lambda y: math.degrees(2 * math.atan(math.exp(math.radians(y))) - math.pi / 2)

def proj(k):
    v = K[k]; w, n, sx, sy = v["west"], v["noord"], v["sx"], v["sy"]
    if v["mercator"]:
        return (lambda lo: (lo - w) * sx), (lambda la: (m(n) - m(la)) * sx), (lambda x: x / sx + w), (lambda y: mi(m(n) - y / sx))
    return (lambda lo: (lo - w) * sx), (lambda la: (n - la) * sy), (lambda x: x / sx + w), (lambda y: n - y / sy)

g = lambda v: ("%.1f" % v).rstrip("0").rstrip(".")
def pad(ps, X, Y, fijn):
    q = [(round(X(a) / fijn) * fijn, round(Y(b) / fijn) * fijn) for a, b in (p[:2] for p in ps)]; r = [q[0]]
    for p in q[1:]:
        if p != r[-1]: r.append(p)
    if len(r) < 4: return ""
    return "M" + g(r[0][0]) + "," + g(r[0][1]) + "L" + " ".join(g(a) + "," + g(b) for a, b in r[1:-1]) + "Z"
def vlak(geo, X, Y, fijn):
    return "".join(pad(r.coords, X, Y, fijn) for p in getattr(geo, "geoms", [geo]) if p.geom_type == "Polygon" for r in [p.exterior, *p.interiors])

def padNaarVorm(d, XI, YI):
    """Een SVG-pad met alleen M, L en Z terug naar een vorm in lengte- en breedtegraden (even-odd)."""
    ringen = []
    for stuk in re.findall(r"M[^M]+", d):
        getallen = list(map(float, re.findall(r"-?\d+(?:\.\d+)?", stuk)))
        pts = [(XI(getallen[i]), YI(getallen[i + 1])) for i in range(0, len(getallen) - 1, 2)]
        if len(pts) >= 3: ringen.append(make_valid(Polygon(pts)))
    vorm = None
    for r in ringen: vorm = r if vorm is None else vorm.symmetric_difference(r)
    return vorm

def inkleuren(vormen):
    """Gulzig inkleuren: buren krijgen een ander nummer (0..6)."""
    kleur = {}
    volg = sorted(range(len(vormen)), key=lambda i: -vormen[i].area)
    for i in volg:
        bezet = {kleur[j] for j in kleur if vormen[i].buffer(0.05).intersects(vormen[j])}
        kleur[i] = next(c for c in range(7) if c not in bezet)
    return kleur

for k, (w, o, z, n) in D.items():
    X, Y, XI, YI = proj(k); b = box(w, z, o, n)
    if k == "nl":
        land = padNaarVorm(K[k]["land"], XI, YI)
        prov = [(f["properties"]["name"], make_valid(shape(f["geometry"]))) for f in lees("ne_10m_admin_1_states_provinces") if f["properties"].get("iso_a2") == "NL"]
        vormen = [land.intersection(p.buffer(0.01)) for _, p in prov]
        # Wat van het land buiten alle provincies valt (kustranden), gaat naar de provincie die het dichtst bij ligt.
        rest = land.difference(unary_union([p for _, p in prov]).buffer(0.01))
        for stuk in getattr(rest, "geoms", [rest]):
            if stuk.area > 0:
                i = min(range(len(prov)), key=lambda j: prov[j][1].distance(stuk)); vormen[i] = vormen[i].union(stuk)
        fijn = 0.5
    else:
        L = [f for f in lees("ne_50m_admin_0_countries")]
        glad = {"europa": 0.02, "wereld": 0.1}[k]  # graden; kleiner bestand, op de kaart niet te zien
        vormen = [make_valid(make_valid(shape(f["geometry"])).intersection(b).simplify(glad, preserve_topology=True)) for f in L]
        vormen = [v for v in vormen if not v.is_empty and v.area > glad * glad]
        fijn = 0.5
    kl = inkleuren(vormen)
    K[k]["vlakken"] = [[kl[i], vlak(v, X, Y, fijn)] for i, v in enumerate(vormen) if not v.is_empty]
    print(k, len(K[k]["vlakken"]), sum(len(p) for _, p in K[k]["vlakken"]))
json.dump(K, open(DOEL, "w"), separators=(",", ":"))
