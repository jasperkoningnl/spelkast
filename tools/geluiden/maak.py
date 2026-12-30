"""Maakt data/geluiden.json en public/geluiden/*.mp3 uit de gedownloade bronbestanden.

Invoer: een gekozen.json (lijst met bron, titel, mp3, pagina, licentie, maker, nl, groep)
en een map met de ruwe mp3's (000.mp3, 001.mp3 ...). Gebruik:
  python3 maak.py gekozen.json ruwmap repo
"""
import json, os, random, re, subprocess, sys, unicodedata

gekozen, ruw, repo = sys.argv[1:4]
d = json.load(open(gekozen))
uit = os.path.join(repo, "public", "geluiden")
os.makedirs(uit, exist_ok=True)

# Woorden waardoor twee antwoorden te veel op elkaar lijken om samen als keuze te staan.
CLUSTERS = [
    "vliegtuig|straaljager|helikopter", "trein|metro|spoorweg", "klok|wekker", "bel|gong|triangel|zoemer|kerkklok", "hond|wolf",
    "kat", "paard", "auto|vrachtwagen|bus|motor|toeter|banden|sneeuwscooter", "telefoon|ingesprek|modem|fax",
    "ballon|feesttoeter|luchthoorn", "zaag|zagen|hout|boor|schuurmachine|graafmachine", "regen|wind|hagel|onweer",
    "water|kraan|douch|beekje|waterval|golven|steen|aquarium|zwembad|wc", "aap|apen|gibbon|chimpansee",
    "alarm|sirene|melder|ambulance|brandweer|politie", "eend|gans|ganzen|meeuw|kalkoen|kip|haan|pauw|duif",
    "uil|roofvogel|kraai|kookaburra|papegaai|vogels", "bij|mug|vlieg|cicade|krekel", "leeuw|tijger|beer",
    "koe|stier|bizon|varken|schaap|geit", "lachend|spelende|baby", "lopen", "orka|bultrug",
    "lucifer|aansteker|haardvuur|vuurwerk", "fluit|trompet|mondharmonica|trombone", "kassa|scanner|munt",
    "pen|perforator|nietmachine|typemachine|kopieer|fax", "eten|bijten|chips|appel",
    "scheer|tandenborstel", "lepel|bestek|kopje|thee|ijsblokjes", "glas",
]
def cluster(nl):
    t = nl.lower()
    return {i for i, c in enumerate(CLUSTERS) if re.search(c, t)}

def slug(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")

def stilte_eind(f):
    # zoek waar het eerste echte geluid begint: stil is alles wat 25 dB zachter is dan de piek
    drempel = max(-60.0, min(-20.0, luid(f)[0] - 25))
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-af", f"silencedetect=n={drempel:.0f}dB:d=0.3", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.search(r"silence_start: (-?[\d.]+)\s.*?silence_end: ([\d.]+)", r, re.S)
    if m and float(m.group(1)) <= 0.05:
        return max(0.0, float(m.group(2)) - 0.1)
    return 0.0

def luid(f):
    r = subprocess.run(["ffmpeg", "-hide_banner", "-i", f, "-af", "volumedetect", "-f", "null", "-"], capture_output=True, text=True).stderr
    m = re.search(r"max_volume: (-?[\d.]+) dB", r); g = re.search(r"mean_volume: (-?[\d.]+) dB", r)
    return float(m.group(1)) if m else -99, float(g.group(1)) if g else -99

goed = []
gezien = set()
for i, o in enumerate(d):
    bron = os.path.join(ruw, f"{i:03d}.mp3")
    if not os.path.exists(bron) or os.path.getsize(bron) < 2000:
        print("ontbreekt", i, o["titel"]); continue
    if o["bron"] == "sb" and o["licentie"] != "Public Domain" and not o.get("maker"):
        print("geen maker", i, o["titel"]); continue
    gid = slug(o["nl"].removeprefix("Een ").removeprefix("De "))
    while gid in gezien: gid += "-2"
    gezien.add(gid)
    doel = os.path.join(uit, gid + ".mp3")
    start = stilte_eind(bron)
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-ss", f"{start:.2f}", "-t", "8", "-i", bron,
                    "-af", "afade=t=in:d=0.05,loudnorm=I=-18:TP=-2:LRA=11,afade=t=out:st=7.4:d=0.6",
                    "-ac", "1", "-ar", "44100", "-b:a", "64k", doel], check=True)
    mx, gem = luid(doel)
    if gem < -45:
        print("te stil", i, o["titel"], gem); os.remove(doel); continue
    goed.append({**o, "id": gid})

# Sets van vijf, met afleiders uit dezelfde soort maar nooit uit hetzelfde cluster.
rng = random.Random(1934)
rng.shuffle(goed)
alle = [x["nl"] for x in goed]
sets = []
for n in range(0, len(goed) - len(goed) % 5, 5):
    stuk = goed[n:n + 5]
    gel = []
    for x in stuk:
        c = cluster(x["nl"])
        zelfde = [y["nl"] for y in goed if y["groep"] == x["groep"] and y["nl"] != x["nl"] and not (cluster(y["nl"]) & c)]
        rest = [y["nl"] for y in goed if y["groep"] != x["groep"] and not (cluster(y["nl"]) & c)]
        rng.shuffle(zelfde); rng.shuffle(rest)
        afl = []
        for kand in zelfde + rest:
            if len(afl) == 3: break
            if any(cluster(kand) & cluster(a) for a in afl): continue
            afl.append(kand)
        opties = afl + [x["nl"]]
        rng.shuffle(opties)
        maker = x.get("maker", "") if x["licentie"] != "Public Domain" else x.get("maker", "")
        gel.append({"id": x["id"], "opties": opties, "goed": opties.index(x["nl"]), "titel": x["titel"], "maker": maker,
                    "licentie": "Public Domain" if x["licentie"] == "Public Domain" else "CC BY 3.0",
                    "bron": "SoundBible" if x["bron"] == "sb" else "National Park Service", "pagina": x["pagina"]})
    sets.append({"id": f"g{len(sets) + 1:02d}", "geluiden": gel})
json.dump(sets, open(os.path.join(repo, "data", "geluiden.json"), "w"), ensure_ascii=False, indent=1)
print(len(goed), "geluiden,", len(sets), "sets")
