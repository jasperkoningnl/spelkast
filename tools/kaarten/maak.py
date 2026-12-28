import json,subprocess,urllib.parse,urllib.request,time,math,re
P=json.load(open("plaatsen.json"))
steden=json.loads(subprocess.check_output(["node","-e","const c=require('all-the-cities');process.stdout.write(JSON.stringify(c.map(x=>[x.name,x.country,x.loc.coordinates[1],x.loc.coordinates[0],x.population])))"],text=True))
ix={}
for n,c,la,lo,p in steden: ix.setdefault((n.lower(),c),[]).append((p,la,lo))
def geo(n,c):
    l=ix.get((n.lower(),c)); return max(l)[1:] if l else None
# weergavenaam: (naam in GeoNames, land, bijschrift)
V={l.split("|")[0]:l.split("|")[1:] for l in """Rome|Rome|IT|hoofdstad van Italië
Madrid|Madrid|ES|hoofdstad van Spanje
Athene|Athens|GR|hoofdstad van Griekenland
Brussel|Brussels|BE|hoofdstad van België
Moskou|Moscow|RU|hoofdstad van Rusland
Warschau|Warsaw|PL|hoofdstad van Polen
Milaan|Milan|IT|stad in Italië
Venetië|Venice|IT|stad in Italië
Napels|Naples|IT|stad in Italië
Lyon|Lyon|FR|stad in Frankrijk
Bordeaux|Bordeaux|FR|stad in Frankrijk
Sofia|Sofia|BG|hoofdstad van Bulgarije
Sarajevo|Sarajevo|BA|hoofdstad van Bosnië en Herzegovina
Tirana|Tirana|AL|hoofdstad van Albanië
Riga|Riga|LV|hoofdstad van Letland
Sint-Petersburg|Saint Petersburg|RU|stad in Rusland
Göteborg|Göteborg|SE|stad in Zweden
Porto|Porto|PT|stad in Portugal
Sevilla|Sevilla|ES|stad in Spanje
Palermo|Palermo|IT|stad op Sicilië, Italië
Florence|Florence|IT|stad in Italië
Genève|Genève|CH|stad in Zwitserland
Thessaloniki|Thessaloníki|GR|stad in Griekenland
Tromsø|Tromsø|NO|stad in Noorwegen
Kiruna|Kiruna|SE|stad in Zweden
Odessa|Odessa|UA|stad in Oekraïne
Skopje|Skopje|MK|hoofdstad van Noord-Macedonië
Pristina|Pristina|XK|hoofdstad van Kosovo
Dubrovnik|Dubrovnik|HR|stad in Kroatië
Split|Split|HR|stad in Kroatië
Triëst|Trieste|IT|stad in Italië
Bari|Bari|IT|stad in Italië
Pisa|Pisa|IT|stad in Italië
Cagliari|Cagliari|IT|stad op Sardinië, Italië
Ajaccio|Ajaccio|FR|stad op Corsica, Frankrijk
Brest|Brest|FR|stad in Bretagne, Frankrijk
Straatsburg|Strasbourg|FR|stad in Frankrijk
Lourdes|Lourdes|FR|bedevaartplaats in Frankrijk
Rostock|Rostock|DE|stad in Duitsland
Malmö|Malmö|SE|stad in Zweden
Aarhus|Århus|DK|stad in Denemarken
Inverness|Inverness|GB|stad in Schotland
Plymouth|Plymouth|GB|stad in Engeland
Granada|Granada|ES|stad in Spanje
Zaragoza|Zaragoza|ES|stad in Spanje
Faro|Faro|PT|stad in Portugal
Heraklion|Irákleion|GR|stad op Kreta, Griekenland
Nicosia|Nicosia|CY|hoofdstad van Cyprus
Varna|Varna|BG|stad in Bulgarije
Kaliningrad|Kaliningrad|RU|Russische stad tussen Polen en Litouwen
Caïro|Cairo|EG|hoofdstad van Egypte
Rio de Janeiro|Rio de Janeiro|BR|stad in Brazilië
Buenos Aires|Buenos Aires|AR|hoofdstad van Argentinië
Lima|Lima|PE|hoofdstad van Peru
Bogota|Bogotá|CO|hoofdstad van Colombia
Casablanca|Casablanca|MA|stad in Marokko
Kabul|Kabul|AF|hoofdstad van Afghanistan
Kathmandu|Kathmandu|NP|hoofdstad van Nepal
Anchorage|Anchorage|US|stad in Alaska
Las Vegas|Las Vegas|US|stad in Nevada, Verenigde Staten
New Orleans|New Orleans|US|stad in Louisiana, Verenigde Staten
La Paz|La Paz|BO|regeringszetel van Bolivia
Montevideo|Montevideo|UY|hoofdstad van Uruguay
Riyad|Riyadh|SA|hoofdstad van Saoedi-Arabië
Taipei|Taipei|TW|hoofdstad van Taiwan
Timboektoe|Timbuktu|ML|stad in Mali
Antananarivo|Antananarivo|MG|hoofdstad van Madagaskar
Tasjkent|Tashkent|UZ|hoofdstad van Oezbekistan
Vladivostok|Vladivostok|RU|stad in het oosten van Rusland
Astana|Nur-Sultan|KZ|hoofdstad van Kazachstan
Maputo|Maputo|MZ|hoofdstad van Mozambique
Luanda|Luanda|AO|hoofdstad van Angola
Wellington|Wellington|NZ|hoofdstad van Nieuw-Zeeland
Yogyakarta|Yogyakarta|ID|stad op Java, Indonesië
Vientiane|Vientiane|LA|hoofdstad van Laos
Phnom-Penh|Phnom Penh|KH|hoofdstad van Cambodja
Yangon|Yangon|MM|stad in Myanmar
Dhaka|Dhaka|BD|hoofdstad van Bangladesh
Thimphu|Thimphu|BT|hoofdstad van Bhutan
Port Louis|Port Louis|MU|hoofdstad van Mauritius
Osaka|Osaka|JP|stad in Japan
Manaus|Manaus|BR|stad in het Amazonegebied, Brazilië
Asunción|Asunción|PY|hoofdstad van Paraguay
Panama-Stad|Panamá|PA|hoofdstad van Panama
San José|San José|CR|hoofdstad van Costa Rica
Whitehorse|Whitehorse|CA|stad in Yukon, Canada
Tokio|Tokyo|JP|hoofdstad van Japan""".split("\n")}
B=dict(l.split("|") for l in """Bilbao|stad in Baskenland, Spanje
Krakau|stad in Polen
Hamburg|stad in Duitsland
Berlijn|hoofdstad van Duitsland
Londen|hoofdstad van het Verenigd Koninkrijk
Barcelona|stad in Catalonië, Spanje
Liverpool|stad in Engeland
Manchester|stad in Engeland
Belfast|hoofdstad van Noord-Ierland
Marseille|stad in Frankrijk
Nice|stad in Frankrijk
Valencia|stad in Spanje
Zürich|grootste stad van Zwitserland
Salzburg|stad in Oostenrijk
Luxemburg|hoofdstad van Luxemburg
Palma de Mallorca|hoofdstad van Mallorca, Spanje
Monaco|stadstaat aan de Middellandse Zee
Keulen|stad in Duitsland
Frankfurt am Main|stad in Duitsland
Santiago de Compostella|bedevaartplaats in Spanje
Trondheim|stad in Noorwegen
Bergen|stad in Noorwegen
Rovaniemi|stad in Lapland, Finland
Tórshavn|hoofdstad van de Faeröer
Galway|stad in Ierland
Salamanca|stad in Spanje
Rhodos|stad op Rhodos, Griekenland
Cluj-Napoca|stad in Roemenië
Stonehenge|prehistorisch monument in Engeland
Matterhorn|berg op de grens van Zwitserland en Italië
Mont Saint-Michel|rotseiland in Normandië, Frankrijk
Vaduz|hoofdstad van Liechtenstein
Innsbruck|stad in Tirol, Oostenrijk
Graz|stad in Oostenrijk
Dresden|stad in Duitsland
Leipzig|stad in Duitsland
München|stad in Beieren, Duitsland
New York|grootste stad van de Verenigde Staten
Los Angeles|stad in Californië, Verenigde Staten
Sydney|grootste stad van Australië
Peking|hoofdstad van China
San Francisco|stad in Californië, Verenigde Staten
Dubai|stad in de Verenigde Arabische Emiraten
Miami|stad in Florida, Verenigde Staten
Toronto|grootste stad van Canada
Vancouver|stad aan de westkust van Canada
Chicago|stad in Illinois, Verenigde Staten
Havana|hoofdstad van Cuba
Caracas|hoofdstad van Venezuela
Bagdad|hoofdstad van Irak
Mekka|heilige stad in Saoedi-Arabië
Mumbai|stad in India
Colombo|grootste stad van Sri Lanka
Jakarta|stad op Java, Indonesië
Shanghai|stad in China
Hongkong|stad in het zuiden van China
Melbourne|stad in Australië
Perth|stad in West-Australië
Honolulu|hoofdstad van Hawaï
Karachi|stad in Pakistan
Montreal|stad in Quebec, Canada
Victoriawatervallen|watervallen op de grens van Zambia en Zimbabwe
Mount Everest|hoogste berg ter wereld
Ushuaia|stad op Vuurland, Argentinië
Nuuk|hoofdstad van Groenland
Muscat|hoofdstad van Oman
Sanaa|hoofdstad van Jemen
Khartoem|hoofdstad van Soedan
Accra|hoofdstad van Ghana
Hobart|hoofdstad van Tasmanië, Australië
Darwin|stad in het noorden van Australië
Port Moresby|hoofdstad van Papoea-Nieuw-Guinea
Suva|hoofdstad van Fiji
Papeete|hoofdstad van Frans-Polynesië
Denpasar|stad op Bali, Indonesië
Malé|hoofdstad van de Malediven
Hiroshima|stad in Japan
Lhasa|hoofdstad van Tibet
Denver|stad in Colorado, Verenigde Staten
Seattle|stad in Washington, Verenigde Staten
Houston|stad in Texas, Verenigde Staten
Petra|in de rotsen uitgehakte stad in Jordanië
Taj Mahal|mausoleum in India
Chicxulubkrater|inslagkrater in Mexico
Grand Canyon|kloof in Arizona, Verenigde Staten
Mount Rushmore|berg met presidentshoofden in South Dakota
Tristan da Cunha|eilandengroep in de Atlantische Oceaan
Sint-Helena|eiland in de Atlantische Oceaan
Kinshasa|hoofdstad van Congo-Kinshasa""".split("\n"))
EN=dict(l.split("|") for l in """Noordkaap|North Cape (Norway)
Etna|Mount Etna
Loch Ness|Loch Ness
Kilimanjaro|Mount Kilimanjaro
Angkor|Angkor
Marken|Marken
Bourtange|Bourtange
Stavoren|Stavoren
Thorn|Thorn, Netherlands
Borger|Borger, Netherlands
Bronkhorst|Bronkhorst
Domburg|Domburg
Naarden|Naarden
Ravenstein|Ravenstein, Netherlands
Pristina|Pristina
Genève|Geneva
Aarhus|Aarhus
Heraklion|Heraklion
Göteborg|Gothenburg
Thessaloniki|Thessaloniki""".split("\n"))
ENB={"Noordkaap":"noordpunt van Noorwegen","Etna":"vulkaan op Sicilië, Italië","Loch Ness":"meer in Schotland","Kilimanjaro":"hoogste berg van Afrika, in Tanzania","Angkor":"tempelcomplex in Cambodja"}
u="https://en.wikipedia.org/w/api.php?"+urllib.parse.urlencode(dict(action="query",titles="|".join(EN.values()),prop="coordinates",redirects=1,format="json",formatversion=2,colimit=500))
for k in range(8):
    try: j=json.load(urllib.request.urlopen(urllib.request.Request(u,headers={"user-agent":"spelkast/1.1 (https://github.com/jasperkoningnl/spelkast)"})))["query"]; break
    except urllib.error.HTTPError as e: time.sleep(int(e.headers.get("retry-after") or 10))
mp={r["from"]:r["to"] for r in j.get("redirects",[])}; ep={p["title"]:p for p in j["pages"]}
prov=[(f["properties"]["statnaam"],f["geometry"]["coordinates"]) for f in json.load(open("prov.json"))["features"]]
def binnen(r,x,y):
    k=False
    for (a,b),(c,d) in zip(r,r[1:]):
        if (b>y)!=(d>y) and x<(c-a)*(y-b)/(d-b)+a: k=not k
    return k
def km(a,b,c,d):
    r=math.radians; h=math.sin(r(c-a)/2)**2+math.cos(r(a))*math.cos(r(c))*math.sin(r(d-b)/2)**2; return 12742*math.asin(math.sqrt(h))
def provincie(la,lo):
    for n,mpg in prov:
        for pg in mpg:
            if binnen([p[:2] for p in pg[0]],lo,la): return n
    # net naast de (vereenvoudigde) kust: dichtstbijzijnde
    return min((min(km(la,lo,p[1],p[0]) for pg in mpg for p in pg[0]),n) for n,mpg in prov)[1]
uit={}; gek=[]
for kaart,l in P.items():
    uit[kaart]=[]; gezien=set()
    for p in l:
        n=re.sub(r" \(.*\)$","",p["t"]); n={"Stavoreu":"Stavoren","Galápagoseilanden":"Galapagoseilanden","Bogota":"Bogotá"}.get(n,n); sl="Bogota" if n=="Bogotá" else n
        if n in gezien or (kaart=="wereld" and p["t"]=="Reykjavik" and p["niveau"]==3) or n in("Kiev",) and False: continue
        gezien.add(n); la,lo=p["lat"],p["lon"]; b=B.get(n) or p["d"]
        g=geo(n,"NL") if kaart=="nl" else (geo(V[sl][0],V[sl][1]) if sl in V else None)
        if sl in V: b=V[sl][2]
        if n in EN and (la is None):
            q=EN[n]; q=mp.get(q,q); c=ep[q].get("coordinates"); 
            if c: la,lo=c[0]["lat"],c[0]["lon"]
            if n in ENB: b=ENB[n]
        if la is None and g: la,lo=g
        if la is None: gek.append(("GEEN",kaart,n)); continue
        if g and km(la,lo,*g)>(6 if kaart=="nl" else 30): gek.append(("AFWIJKING",kaart,n,round(km(la,lo,*g)),(la,lo),g))
        if kaart=="nl": b=provincie(la,lo)
        elif not b or "doorverw" in b: gek.append(("BIJSCHRIFT",kaart,n,b))
        uit[kaart].append([n,round(la,3),round(lo,3),p["niveau"],b])
json.dump(uit,open("klaar.json","w"),ensure_ascii=False)
uit["wereld"].append(["Kilimanjaro",-3.076,37.353,3,ENB["Kilimanjaro"]])
if not any(x[0]=="Astana" for x in uit["wereld"]): print("astana?")
json.dump(uit,open("klaar.json","w"),ensure_ascii=False)
for g in gek: print(*g)
for k,l in uit.items(): print(k,len(l),[sum(x[3]==i for x in l) for i in(1,2,3)])
print("; ".join(f"{x[0]}={x[4]}" for x in uit["nl"]))
print("; ".join(f"{x[0]}={x[4]}" for x in uit["europa"]+uit["wereld"]))
