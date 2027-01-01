// Handgemaakte puzzels. De vier groepen staan van makkelijk naar lastig.
// "ook" noemt woorden uit andere groepen die er ook in lijken te passen; de
// controle rekent daarmee na dat er precies één oplossing is.
// Zie LEESMIJ.md (Verbanden maken) voor koppelwoorden en anagrammen als dwaalspoor.
export type VerbandenGroep = { titel: string; woorden: string[]; ook?: string[] };
export type VerbandenBron = { id: string; valkuil: string; datums?: string[]; groepen: VerbandenGroep[] };

const g = (titel: string, woorden: string, ook = ""): VerbandenGroep => ({ titel, woorden: woorden.split(", "), ...(ook ? { ook: ook.split(", ") } : {}) });
const p = (id: string, valkuil: string, groepen: VerbandenGroep[], datums?: string[]): VerbandenBron => ({ id, valkuil, groepen, ...(datums ? { datums } : {}) });

export const VERBANDEN: VerbandenBron[] = [
  p("kerstboom", "Een SLINGER hangt ook in een klok en PIEK is ook een hoogste punt.", [
    g("In de kerstboom", "BAL, PIEK, SLINGER, LAMPJE"),
    g("___kaart", "KERST, VISITE, LAND, SPEEL"),
    g("Van een staande klok", "WIJZER, KAST, CIJFERPLAAT, GEWICHT", "SLINGER"),
    g("Hoogste punt", "TOP, KRUIN, NOK, SPITS", "PIEK"),
  ], ["12-25"]),
  p("jaarwisseling", "Een PIJL hoort ook bij een boog en een STERRETJE staat ook op je toetsenbord.", [
    g("Oudejaarsavond", "OLIEBOL, CHAMPAGNE, AFTELLEN, CONFERENCE"),
    g("Vuurwerk", "ROTJE, PIJL, STERRETJE, KNALERWT"),
    g("Boogschieten", "BOOG, DOEL, KOKER, ROOS", "PIJL"),
    g("Teken op het toetsenbord", "STREEPJE, HEKJE, SLASH, APENSTAARTJE", "STERRETJE"),
  ], ["12-31"]),
  p("bank", "Op een BANK en een ZADEL kun je ook zitten.", [
    g("Om op te zitten", "STOEL, KRUK, POEF, FAUTEUIL", "BANK, ZADEL"),
    g("Van een fiets", "ZADEL, STUUR, KETTING, TRAPPER"),
    g("Langs een rivier", "OEVER, DIJK, KRIB, UITERWAARD"),
    g("Geldzaken", "BANK, BEURS, LENING, RENTE"),
  ]),
  p("muis", "De MUIS is een knaagdier, een computeronderdeel en een deel van je hand. PALM is ook een boom.", [
    g("Knaagdieren", "RAT, HAMSTER, BEVER, CAVIA", "MUIS"),
    g("Bij de computer", "MUIS, SCHERM, TOETSENBORD, PROCESSOR"),
    g("Bomen", "BERK, LINDE, ESDOORN, CEDER", "PALM"),
    g("Delen van de hand", "PINK, DUIM, PALM, KNOKKEL", "MUIS"),
  ]),
  p("mars", "MARS is een god, een reep en een optocht. LION is ook gewoon Engels.", [
    g("Repen", "TWIX, SNICKERS, BOUNTY, LION", "MARS"),
    g("Romeinse goden", "JUPITER, MARS, VENUS, NEPTUNUS"),
    g("Dieren in het Engels", "TIGER, FOX, BEAR, DEER", "LION"),
    g("Lopende mensen", "OPTOCHT, STOET, PARADE, PROCESSIE", "MARS"),
  ]),
  p("citroen", "CITROEN is ook een auto en MANDARIJN ook een taal.", [
    g("Citrusvruchten", "LIMOEN, CITROEN, MANDARIJN, GRAPEFRUIT"),
    g("Franse auto's", "PEUGEOT, RENAULT, BUGATTI, ALPINE", "CITROEN"),
    g("Talen", "FRANS, DEENS, HINDI, URDU", "MANDARIJN"),
    g("Bloem en voornaam", "JASMIJN, IRIS, ROOS, MARGRIET"),
  ]),
  p("hagelslag", "HAGELSLAG bestaat ook, en HART is ook een orgaan.", [
    g("Weer", "REGEN, MIST, HAGEL, STORM"),
    g("Organen", "NIER, LEVER, MILT, LONG", "HART"),
    g("Militaire actie", "AANVAL, OFFENSIEF, CHARGE, RAID"),
    g("___slag", "DOOD, NEER, TEGEN, HART", "HAGEL"),
  ]),
  p("loper", "Een LOPER is een schaakstuk, een sleutel en een smal tapijt.", [
    g("Schaakstukken", "LOPER, TOREN, DAME, PION", "KONING"),
    g("Heersers", "KONING, KEIZER, TSAAR, SULTAN"),
    g("Op de vloer", "KLEED, MAT, PARKET, KARPET", "LOPER"),
    g("___sleutel", "MOER, STEEK, HUIS, VIOOL"),
  ]),
  p("schol", "TONG, BOT en SCHOL zijn ook vissen.", [
    g("Vissen", "SNOEK, BAARS, KARPER, PALING", "TONG, BOT, SCHOL"),
    g("In de mond", "TONG, TAND, GEHEMELTE, HUIG"),
    g("Onbeleefd", "BOT, LOMP, GROF, ONBESCHOFT"),
    g("Bouw van de aarde", "SCHOL, KORST, MANTEL, KERN"),
  ]),
  p("knoop", "Een KNOOP zit ook op een overhemd. ZAK en TON zijn ook verpakkingen.", [
    g("Van een overhemd", "KRAAG, MANCHET, MOUW, ZAK", "KNOOP"),
    g("Om iets in te doen", "KIST, KRAT, DOOS, MAND", "ZAK, TON"),
    g("Sieraden", "RING, OORBEL, BROCHE, ARMBAND"),
    g("Maten op zee", "KNOOP, MIJL, VADEM, TON"),
  ]),
  p("stijgbeugel", "HAMER en STIJGBEUGEL zitten allebei in je oor.", [
    g("Gereedschap", "HAMER, BEITEL, TANG, SCHAAF"),
    g("Vogels", "SPECHT, OOIEVAAR, LEPELAAR, FAZANT"),
    g("Voor de ruiter", "ZADEL, BIT, TEUGEL, CAP", "STIJGBEUGEL"),
    g("In je oor", "AAMBEELD, STIJGBEUGEL, TROMMELVLIES, SLAKKENHUIS", "HAMER"),
  ]),
  p("nepkleuren", "GOUD, ZILVER, BRONS, KOPER, ORANJE, KORAAL en MOKKA zijn allemaal ook kleuren.", [
    g("Metalen", "GOUD, ZILVER, KOPER, BRONS"),
    g("Koffie", "MOKKA, ESPRESSO, LATTE, CAPPUCCINO"),
    g("Zeedieren", "KORAAL, KWAL, SPONS, ANEMOON"),
    g("Vorstenhuizen", "ORANJE, WINDSOR, BOURBON, HABSBURG"),
  ]),
  p("hoorn", "HOORN is ook een stad.", [
    g("Strijkinstrumenten", "VIOOL, CELLO, ALTVIOOL, CONTRABAS"),
    g("Blaasinstrumenten", "HOORN, TUBA, FAGOT, HOBO"),
    g("Zangstemmen", "BAS, TENOR, SOPRAAN, ALT"),
    g("Plaatsen in Noord-Holland", "EDAM, PURMEREND, SCHAGEN, ALKMAAR", "HOORN"),
  ]),
  p("dierenbegin", "HONDERD, KATOEN en KOETS horen ergens anders thuis dan je eerst denkt.", [
    g("Getallen", "TIEN, DUIZEND, MILJOEN, TWAALF", "HONDERD"),
    g("Stoffen", "WOL, ZIJDE, LINNEN, FLUWEEL", "KATOEN"),
    g("Voertuigen", "KOETS, SLEE, KAR, RIKSJA"),
    g("Begint met een dier", "HONDERD, EENDRACHT, KATOEN, RATEL", "KOETS"),
  ]),
  p("getal-erin", "Een NACHT is ook een deel van de dag, een VIERKANT ook een vorm en ZEVENAAR ligt ook in Gelderland.", [
    g("Delen van de dag", "OCHTEND, MIDDAG, AVOND, SCHEMER", "NACHT"),
    g("Vormen", "CIRKEL, RUIT, OVAAL, TRAPEZIUM", "VIERKANT"),
    g("Plaatsen in Gelderland", "ZUTPHEN, TIEL, EDE, WINTERSWIJK", "ZEVENAAR"),
    g("Er zit een getal in", "NACHT, STEEN, VIERKANT, ZEVENAAR"),
  ]),
  p("palindroom", "LEPEL, KAJAK en RADAR lijken bij de andere groepen te horen.", [
    g("Keukenspullen", "GARDE, SPATEL, VERGIET, RASP", "LEPEL"),
    g("Boten", "KANO, SLOEP, JOL, PONT", "KAJAK"),
    g("Om de weg te vinden", "KOMPAS, SEXTANT, GPS, ZEEKAART", "RADAR"),
    g("Van achter naar voren hetzelfde", "LEPEL, KAJAK, RADAR, PARTERRETRAP"),
  ]),
  p("kroon", "Een KROON is een munt en zit in je mond. Een BRUG ook.", [
    g("Verdwenen Nederlands geld", "GULDEN, DUIT, STUIVER, DAALDER"),
    g("Verkeer en wegen", "TUNNEL, VIADUCT, STEEG, ROTONDE", "BRUG"),
    g("Munten van nu", "KROON, PESO, ROEPIE, YEN"),
    g("Bij de tandarts", "BRUG, VULLING, BEUGEL, IMPLANTAAT", "KROON"),
  ]),
  p("scheiding", "Een SCHEIDING zit ook in je haar en een STAART ook.", [
    g("In huis", "KEUKEN, ZOLDER, KELDER, HAL"),
    g("Haardracht", "KUIF, VLECHT, KNOT, SCHEIDING", "STAART"),
    g("Heeft een dier, een mens niet", "STAART, SNAVEL, SLAGTAND, VACHT"),
    g("Uit elkaar", "BREUK, SPLITSING, SCHISMA, KLOOF", "SCHEIDING"),
  ]),
  p("zwemslag", "BORST en RUG zijn lichaamsdelen, VLINDER is een insect en SCHOOL een groep vissen.", [
    g("Lichaamsdelen", "BUIK, HEUP, KNIE, NEK", "BORST, RUG"),
    g("Insecten", "KEVER, MUG, WESP, LIBEL", "VLINDER"),
    g("Groep dieren", "KUDDE, ZWERM, ROEDEL, MEUTE", "SCHOOL"),
    g("Zwemslagen", "VLINDER, SCHOOL, BORST, RUG"),
  ]),
  p("leestekens", "Een PUNT telt ook bij tennis en een HAAKJE sluit ook een jurk.", [
    g("Leestekens", "PUNT, KOMMA, VRAAGTEKEN, HAAKJE"),
    g("Sluitingen", "RITS, GESP, KNOOP, KLITTENBAND", "HAAKJE"),
    g("Tennis", "SET, GAME, TIEBREAK, RACKET", "PUNT"),
    g("Even niets doen", "PAUZE, RUST, SIESTA, STILTE"),
  ]),
  p("mol", "Een MOL graaft ook, een BALK is ook van hout en een DAS draag je ook.", [
    g("Om je nek", "SJAAL, KETTING, MEDAILLE, STROPDAS", "DAS"),
    g("Graaft een hol of gang", "WORM, DAS, KONIJN, VOS", "MOL"),
    g("Bouwhout", "PLANK, LAT, SPANT, PAAL", "BALK"),
    g("Op bladmuziek", "MOL, KRUIS, MAAT, BALK"),
  ]),
  p("gamma", "GAMMA is ook een bouwmarkt, ALFA ook een auto en DELTA ook een landschap.", [
    g("Bouwmarkten", "KARWEI, PRAXIS, HORNBACH, HUBO", "GAMMA"),
    g("Automerken", "FIAT, LANCIA, SEAT, SKODA", "ALFA"),
    g("Water op de kaart", "FJORD, LAGUNE, BAAI, KREEK", "DELTA"),
    g("Griekse letters", "ALFA, DELTA, GAMMA, SIGMA"),
  ]),
  p("trouw", "TROUW is ook een deugd en een GETUIGE zit ook in de rechtbank.", [
    g("Kranten", "TROUW, TELEGRAAF, VOLKSKRANT, PAROOL"),
    g("Bij een bruiloft", "RING, SLUIER, BOEKET, GETUIGE"),
    g("In de rechtbank", "RECHTER, GRIFFIER, AANKLAGER, TOGA", "GETUIGE"),
    g("Goede eigenschappen", "MOED, GEDULD, EERLIJKHEID, MATIGHEID", "TROUW"),
  ]),
  p("koken", "Je kunt KOKEN van woede, RAZEN over de weg, en VLIEGEN zijn ook insecten.", [
    g("Eten klaarmaken", "KOKEN, BAKKEN, STOMEN, GRILLEN"),
    g("Insecten", "MUGGEN, BIJEN, WESPEN, MIEREN", "VLIEGEN"),
    g("Heel hard gaan", "RACEN, SCHEUREN, SJEZEN, VLIEGEN", "RAZEN"),
    g("Woedend zijn", "ZIEDEN, BRIESEN, TIEREN, RAZEN", "KOKEN"),
  ]),
  p("schilders", "Drie schilders zijn ook iets anders: STEEN, HALS en BOSCH.", [
    g("Van steen", "KEI, ROTS, GRIND, KIEZEL", "STEEN"),
    g("Lichaamsdelen", "SCHOUDER, ENKEL, WANG, PINK", "HALS"),
    g("Merken wasmachines", "MIELE, SIEMENS, WHIRLPOOL, AEG", "BOSCH"),
    g("Schilders", "VERMEER, HALS, STEEN, BOSCH"),
  ]),
  p("kan", "KAN is een hulpwerkwoord, vaatwerk en een cabaretier. HERMANS is een schrijver en een cabaretier.", [
    g("Voor drinken of bloemen", "BEKER, KRUIK, KARAF, VAAS", "KAN"),
    g("Hulpwerkwoorden", "ZAL, MOET, WIL, MAG", "KAN"),
    g("Schrijvers", "WOLKERS, HERMANS, MULISCH, REVE"),
    g("Cabaretiers", "SONNEVELD, KAN, VAN DUIN, FINKERS", "HERMANS"),
  ]),
  p("salsa", "SALSA is ook een saus, een WALS ook een machine en een BOLERO ook een jasje.", [
    g("Sauzen", "PESTO, MAYONAISE, KETCHUP, CHUTNEY", "SALSA"),
    g("Op de bouwplaats", "GRAAFMACHINE, HIJSKRAAN, BULLDOZER, STEIGER", "WALS"),
    g("Jasjes", "COLBERT, BLAZER, GILET, SPENCER", "BOLERO"),
    g("Dansen", "TANGO, SALSA, WALS, BOLERO"),
  ]),
  p("geeltje", "PIEK is ook een hoogtepunt en een GEELTJE plak je ook op kantoor.", [
    g("Op kantoor", "NIETMACHINE, PAPERCLIP, PERFORATOR, MARKEERSTIFT", "GEELTJE"),
    g("Aan zee", "SCHELP, DUIN, VLOEDLIJN, STRANDTENT"),
    g("Toppunt", "KLIMAX, HOOGTEPUNT, ZENIT, APOTHEOSE", "PIEK"),
    g("Straattaal voor guldens", "PIEK, KNAAK, JOET, GEELTJE"),
  ]),
  p("gier", "GIER is een vogel, mest en een manier van lachen. KAUW doe je ook met eten.", [
    g("Vogels", "KAUW, GIER, ZWALUW, MEREL"),
    g("Eten", "BIJT, SLIK, PROEF, HAP", "KAUW"),
    g("Lachen", "GRINNIK, SCHATER, GIECHEL, PROEST", "GIER"),
    g("Voor vruchtbare grond", "MEST, COMPOST, KALK, GUANO", "GIER"),
  ]),
  p("jordaan", "De JORDAAN is ook een rivier en CHILI is ook pittig.", [
    g("Landen", "TURKIJE, CHILI, TSJAAD, PERU"),
    g("Pittig", "SAMBAL, TABASCO, CAYENNEPEPER, WASABI", "CHILI"),
    g("Rivieren", "GANGES, NIJL, DONAU, SEINE", "JORDAAN"),
    g("Amsterdamse wijken", "JORDAAN, PIJP, BIJLMER, IJBURG"),
  ]),
  p("pers", "Een PERS is een kat, een keukenhulp en de media.", [
    g("Gebak", "TOMPOES, SOES, MOORKOP, ECLAIR"),
    g("Keukenhulpen", "MIXER, BLENDER, RASP, VERGIET", "PERS"),
    g("Media", "RADIO, TELEVISIE, INTERNET, TIJDSCHRIFT", "PERS"),
    g("Kattenrassen", "SIAMEES, PERS, RAGDOLL, BENGAAL"),
  ]),
  p("schimmel", "Een SCHIMMEL is ook een paard, net als een FRIES. VIRUS en WORM maken je ook ziek.", [
    g("Paarden", "HENGST, MERRIE, VEULEN, RUIN", "SCHIMMEL, FRIES"),
    g("Uit een provincie", "FRIES, ZEEUW, LIMBURGER, DRENT"),
    g("Computerellende", "VIRUS, BUG, WORM, HACK"),
    g("Ziekmakers", "BACTERIE, SCHIMMEL, PARASIET, PRION", "VIRUS, WORM"),
  ]),
  p("patroon", "LEK is ook kapot, MAAS hoort ook bij breien en een PATROON zit ook in een geweer.", [
    g("Rivieren", "MAAS, WAAL, LEK, EEM"),
    g("Kapot", "STUK, DEFECT, KADUUK, GEBROKEN", "LEK"),
    g("Munitie", "KOGEL, GRANAAT, HULS, HAGEL", "PATROON"),
    g("Breien", "STEEK, NAALD, WOL, PATROON", "MAAS"),
  ]),
  p("spits", "Een SPITS speelt ook voetbal en zit op een berg. IJS is ook een toetje.", [
    g("Toetjes", "VLA, PUDDING, TIRAMISU, BAVAROIS", "IJS"),
    g("Voetballers", "KEEPER, LIBERO, BACK, MIDDENVELDER", "SPITS"),
    g("In de bergen", "TOP, HELLING, PAS, GLETSJER", "SPITS, IJS"),
    g("___tijd", "IJS, SPITS, BEDENK, LEVENS"),
  ]),
  p("plus", "PLUS is ook een rekenwoord, JUMBO ook heel groot en DIRK ook een jongensnaam.", [
    g("Supermarkten", "JUMBO, PLUS, DIRK, LIDL"),
    g("Jongensnamen", "SEM, DAAN, FLORIS, TEUN", "DIRK"),
    g("Heel groot", "ENORM, KOLOSSAAL, REUZE, GIGA", "JUMBO"),
    g("Woorden in een som", "MIN, KEER, GEDEELD, IS", "PLUS"),
  ]),
  p("kabinet", "Een KABINET is ook een kast, een KAMER zit ook in het hart en een BOEZEM ook in de polder.", [
    g("Den Haag", "KABINET, KAMER, FRACTIE, COALITIE"),
    g("Kasten", "DRESSOIR, VITRINE, COMMODE, BUFFET", "KABINET"),
    g("Van het hart", "BOEZEM, KLEP, AORTA, KRANSSLAGADER", "KAMER"),
    g("Water in de polder", "SLOOT, GEMAAL, VAART, WETERING", "BOEZEM"),
  ]),
  p("aas", "Een BOER werkt ook buiten en AAS hangt ook aan een haakje.", [
    g("Casinospellen", "ROULETTE, BLACKJACK, POKER, BACCARAT"),
    g("Speelkaarten", "BOER, VROUW, HEER, AAS"),
    g("Werkt met dieren of planten", "TUINDER, HERDER, IMKER, HOVENIER", "BOER"),
    g("Voor de visser", "HENGEL, DOBBER, SNOER, SCHEPNET", "AAS"),
  ]),
  p("wortel", "Een WORTEL is groente, deel van een boom en een som. Een BLAD zit ook in een boek.", [
    g("Groente", "BIET, PREI, RAAP, PASTINAAK", "WORTEL"),
    g("Van een boom", "STAM, TAK, BLAD, WORTEL"),
    g("Van een boek", "KAFT, HOOFDSTUK, RUG, INDEX", "BLAD"),
    g("Wiskunde", "MACHT, BREUK, LOGARITME, INTEGRAAL", "WORTEL"),
  ]),
  p("kiel", "KIEL is ook een Duitse stad en een kledingstuk. Een ROER is ook een oud geweer.", [
    g("Duitse steden", "KEULEN, ESSEN, BREMEN, HAMBURG", "KIEL"),
    g("Van een schip", "BOEG, KIEL, ROER, MAST"),
    g("Boerenkleding", "KLOMPEN, PET, OVERALL, LAARZEN", "KIEL"),
    g("Vuurwapens", "GEWEER, PISTOOL, REVOLVER, MUSKET", "ROER"),
  ]),
  p("loopt", "Een NEUS en een MOTOR kunnen ook lopen. SLAAP zit niet in de slaapkamer maar op je hoofd.", [
    g("In de slaapkamer", "KUSSEN, DEKBED, MATRAS, NACHTKASTJE", "SLAAP"),
    g("Voertuigen", "SCOOTER, BROMMER, STEP, BUS", "MOTOR"),
    g("Van het hoofd", "KIN, WENKBRAUW, LIP, SLAAP", "NEUS"),
    g("Kan lopen zonder benen", "KLOK, KRAAN, NEUS, MOTOR"),
  ]),
  p("omgekeerd", "ROOD wordt DOOR, LENS wordt SNEL, LEGER wordt REGEL en TOR wordt ROT.", [
    g("Kleuren", "ROZE, BRUIN, PAARS, GRIJS", "ROOD"),
    g("Fotografie", "FLITSER, SLUITER, ZOEKER, STATIEF", "LENS"),
    g("Krijgsmacht", "MARINE, LUCHTMACHT, MARECHAUSSEE, COMMANDO", "LEGER"),
    g("Achterstevoren een ander woord", "ROOD, LENS, LEGER, TOR"),
  ]),
];
