import json,urllib.parse,urllib.request,time
nl={1:"Amsterdam;Rotterdam;Utrecht (stad);Groningen (stad);Maastricht;Eindhoven;Den Haag;Leeuwarden;Zwolle;Arnhem;Nijmegen;Enschede;Breda;Tilburg;Den Helder;Middelburg (Zeeland);Texel;Amersfoort;Almere;Haarlem;Assen;Lelystad;Leiden;Delft;Vlissingen;'s-Hertogenbosch",
2:"Alkmaar;Hoorn (Noord-Holland);Apeldoorn;Deventer;Hengelo (Overijssel);Emmen (Drenthe);Hoogeveen;Meppel;Sneek;Harlingen;Drachten;Heerenveen;Delfzijl;Winschoten;Zutphen;Doetinchem;Winterswijk;Venlo;Roermond;Weert;Sittard;Heerlen;Helmond (Noord-Brabant);Oss;Roosendaal;Bergen op Zoom;Terneuzen;Goes;Zierikzee;Dordrecht;Gorinchem;Gouda;Zoetermeer;Hilversum;Harderwijk;Kampen (Overijssel);Tiel;Ede;Wageningen;Veenendaal;Purmerend;Zandvoort (Noord-Holland);Enkhuizen;Schiermonnikoog (eiland);Vlieland;Terschelling;Ameland",
3:"Volendam;Urk;Marken (eiland);Giethoorn;Bourtange (vesting);Vaals;Valkenburg (Limburg);Thorn;Kinderdijk;Lisse;Naarden (stad);Woerden;Schoonhoven;Willemstad (Noord-Brabant);Hulst (stad);Sluis (stad);Domburg;Renesse;Stavoreu;Dokkum;Franeker;Hindeloopen;Bolsward;Appingedam;Stadskanaal;Coevorden (stad);Westerbork (dorp);Borger;Steenwijk;Ommen;Hardenberg (stad);Ootmarsum;Oldenzaal;Haaksbergen;Lochem;Bronkhorst;Zaltbommel;Culemborg;Nijkerk;Nunspeet;Dronten;Baarle-Nassau;Kaatsheuvel;Boxtel;Uden;Cuijk;Venray;Echt (Limburg);Epen;Egmond aan Zee;Schagen;Medemblik (stad);Bergen (Noord-Holland);Noordwijk;Katwijk aan Zee;Hellevoetsluis;Middelharnis;Ouddorp;Pieterburen;Ter Apel;Lauwersoog;Makkum (Súdwest-Fryslân);Lemmer;Emmeloord;Ravenstein;Heusden (vestingstad);Geertruidenberg (stad);Veere (stad);Wijk bij Duurstede (stad);Rhenen"}
eu={1:"Parijs;Londen;Rome;Berlijn;Madrid;Athene;Lissabon;Oslo;Stockholm;Kopenhagen;Wenen;Dublin;Brussel;Reykjavik;Helsinki;Moskou;Istanboel;Warschau;Barcelona;Milaan;Praag;Boedapest",
2:"München;Hamburg;Venetië;Napels;Lyon;Marseille;Bordeaux;Edinburgh;Manchester;Liverpool;Belfast;Boekarest;Sofia;Belgrado;Zagreb;Sarajevo;Tirana;Kiev;Minsk;Vilnius;Riga;Tallinn;Sint-Petersburg;Krakau;Bergen (Noorwegen);Göteborg;Porto;Sevilla;Valencia (stad);Bilbao;Palermo;Florence;Genève;Zürich (stad);Salzburg (stad);Ljubljana;Bratislava;Valletta;Luxemburg (stad);Palma de Mallorca;Thessaloniki;Monaco;Nice;Keulen;Frankfurt am Main",
3:"Gibraltar;Santiago de Compostella;Trondheim;Tromsø (stad);Kiruna (stad);Noordkaap;Rovaniemi;Turku;Gdańsk;Lviv;Odessa;Chișinău;Skopje;Podgorica;Pristina;Dubrovnik;Split (stad);Triëst;Bari;Pisa;Cagliari;Ajaccio;Brest (Frankrijk);Straatsburg;Lourdes;Andorra la Vella;Vaduz;San Marino (stad);Innsbruck;Graz;Dresden;Rostock;Leipzig;Malmö;Aarhus;Tórshavn;Inverness;Cardiff;Plymouth;Galway (stad);Cork (stad);Granada (Spanje);Salamanca (stad);Zaragoza;Faro (Portugal);Heraklion;Rhodos (stad);Nicosia;Varna;Cluj-Napoca;Kaliningrad;Waterloo (België);Stonehenge;Matterhorn;Etna;Mont Saint-Michel;Loch Ness"}
we={1:"New York (stad);Los Angeles;Sydney;Tokio;Caïro;Kaapstad;Rio de Janeiro;Peking;Moskou;Londen;Buenos Aires;Mexico-Stad;New Delhi;Washington D.C.;San Francisco;Singapore;Reykjavik;Dubai (stad);Miami;Bangkok",
2:"Toronto;Vancouver;Chicago;Havana;Lima;Bogota;Santiago (Chili);Caracas;Paramaribo;Brasilia;Nairobi;Lagos (Nigeria);Johannesburg;Casablanca;Addis Abeba;Dakar;Marrakesh;Teheran;Bagdad;Jeruzalem;Mekka;Kabul;Mumbai;Colombo (Sri Lanka);Kathmandu;Jakarta;Manilla;Hanoi;Seoel;Shanghai;Hongkong;Melbourne;Perth (Australië);Auckland;Honolulu;Anchorage;Las Vegas;New Orleans;Montreal;Quito;La Paz;Montevideo;Willemstad (Curaçao);Tunis;Algiers;Riyad;Karachi;Kuala Lumpur;Taipei",
3:"Machu Picchu;Uluru;Mount Everest;Kilimanjaro;Victoriawatervallen;Paaseiland;Ushuaia;Nuuk;Timboektoe;Antananarivo;Tasjkent;Ulaanbaatar;Vladivostok;Astana;Tbilisi;Bakoe;Muscat;Sanaa;Khartoem;Windhoek;Maputo;Harare;Kinshasa;Luanda;Accra;Bamako;Tripoli (Libië);Hobart (Australië);Darwin (Australië);Wellington (Nieuw-Zeeland);Port Moresby;Suva;Papeete;Denpasar;Yogyakarta (stad);Vientiane;Phnom-Penh;Yangon;Dhaka;Thimphu;Malé;Port Louis;Osaka;Hiroshima (stad);Lhasa;Manaus;Asunción;Panama-Stad;San José (Costa Rica);Kingston (Jamaica);Reykjavik;Whitehorse;Denver;Seattle;Houston;Petra (Jordanië);Angkor;Taj Mahal;Galápagoseilanden;Chicxulubkrater;Grand Canyon;Niagarawatervallen;Mount Rushmore;Sint-Helena (eiland);Tristan da Cunha"}
UA={"user-agent":"spelkast/1.1 (https://github.com/jasperkoningnl/spelkast)"}
def haal(ts):
    u="https://nl.wikipedia.org/w/api.php?"+urllib.parse.urlencode(dict(action="query",titles="|".join(ts),prop="coordinates|description|pageprops",redirects=1,format="json",formatversion=2,colimit=500,coprimary="primary",ppprop="disambiguation"))
    for k in range(8):
        try: return json.load(urllib.request.urlopen(urllib.request.Request(u,headers=UA),timeout=30))
        except urllib.error.HTTPError as e: print(e.code); time.sleep(int(e.headers.get("retry-after") or 10))
uit={}
for kaart,lv in(("nl",nl),("europa",eu),("wereld",we)):
    uit[kaart]=[]
    for n,s in lv.items():
        ts=s.split(";")
        for i in range(0,len(ts),40):
            j=haal(ts[i:i+40])["query"]; mp={}
            for k in("normalized","redirects"):
                for r in j.get(k,[]): mp[r["from"]]=r["to"]
            pg={p["title"]:p for p in j["pages"]}
            for t in ts[i:i+40]:
                x=t
                while x in mp: x=mp[x]
                p=pg[x]; c=(p.get("coordinates")or[None])[0]
                uit[kaart].append(dict(t=t,naar=x,niveau=n,lat=c and c["lat"],lon=c and c["lon"],d=p.get("description",""),dis="pageprops" in p))
            time.sleep(1)
json.dump(uit,open("plaatsen.json","w"),ensure_ascii=False)
for k,l in uit.items():
    print("==",k,len(l))
    for p in l: print(p["niveau"],p["t"],"" if p["naar"]==p["t"] else "->"+p["naar"],p["lat"] and round(p["lat"],2),p["lon"] and round(p["lon"],2),"|",p["d"],"DP" if p["dis"] else "")
