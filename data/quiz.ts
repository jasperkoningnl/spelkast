import { hashTekst } from "@/lib/rng";

// Quizvragen. De bron is het Wikipedia-artikel waarin het antwoord staat
// (en: voor de Engelse Wikipedia); tests/bronnen.ts zoekt het daar op.
export type QuizVraag = { id: string; categorie: string; vraag: string; goed: string; fout: string[]; bron: string; weetje?: string };

const uit: QuizVraag[] = [];
const cat = (categorie: string, regels: string) => {
  for (const r of regels.trim().split("\n")) {
    const [vraag, goed, fout, bron, weetje] = r.split(" # ").map((x) => x.trim());
    uit.push({ id: hashTekst(vraag).toString(36).replace("-", "m"), categorie, vraag, goed, fout: fout.split(" | "), bron, ...(weetje ? { weetje } : {}) });
  }
};

cat("Geschiedenis", `
In welk jaar viel de Berlijnse Muur? # 1989 # 1987 | 1990 | 1991 # Berlijnse Muur # De muur stond er toen ruim 28 jaar.
Bij welke plaats werd Napoleon in 1815 definitief verslagen? # Waterloo # Austerlitz | Leipzig | Trafalgar # Slag bij Waterloo
In welk jaar was de Watersnoodramp? # 1953 # 1951 | 1956 | 1962 # Watersnood van 1953
Welke Romeinse stad werd in het jaar 79 bedolven door de Vesuvius? # Pompeï # Ostia | Ravenna | Carthago # Pompeï
Welke stad heette vroeger Constantinopel? # Istanbul # Athene | Izmir | Alexandrië # Constantinopel
Hoe heette het schip waarmee Darwin de wereld rondvoer? # Beagle # Endeavour | Victory | Mayflower # HMS Beagle (1820)
Welk land verkocht Alaska in 1867 aan de Verenigde Staten? # Rusland # Canada | Engeland | Spanje # Alaska # De prijs was 7,2 miljoen dollar.
Wie was de eerste mens in de ruimte? # Joeri Gagarin # Neil Armstrong | John Glenn | Valentina Teresjkova # Joeri Gagarin
In welk jaar zonk de Titanic? # 1912 # 1909 | 1915 | 1921 # RMS Titanic
Van welke farao werd in 1922 het vrijwel ongeschonden graf ontdekt? # Toetanchamon # Ramses II | Cheops | Achnaton # Toetanchamon
In welke stad werd in 1914 aartshertog Frans Ferdinand vermoord? # Sarajevo # Wenen | Belgrado | Boedapest # en:Assassination of Archduke Franz Ferdinand
Wie schreef de 95 stellingen die in 1517 bekend werden? # Maarten Luther # Johannes Calvijn | Erasmus | Jan Hus # Maarten Luther
Welk volk bouwde Machu Picchu? # Inca's # Azteken | Maya's | Tolteken # Machu Picchu
Wat was de VOC? # Een handelscompagnie # Een vloot van de paus | Een politieke partij | Een universiteit # Vereenigde Oostindische Compagnie
Welke koningin regeerde Groot-Brittannië van 1837 tot 1901? # Victoria # Elizabeth I | Anne | Mary II # Victoria van het Verenigd Koninkrijk
`);
cat("Aardrijkskunde", `
Wat is de hoofdstad van Australië? # Canberra # Sydney | Melbourne | Perth # Canberra
Welke zee ligt tussen Italië en Kroatië? # Adriatische Zee # Egeïsche Zee | Ionische Zee | Tyrreense Zee # Adriatische Zee
Wat is het grootste land van Afrika? # Algerije # Soedan | Congo-Kinshasa | Egypte # Algerije # Tot 2011 was dat Soedan.
Aan welk meer ligt Genève? # Meer van Genève # Bodenmeer | Gardameer | Lago Maggiore # Genève (stad)
Wat is de hoofdstad van Canada? # Ottawa # Toronto | Montreal | Vancouver # Ottawa
Welk land heeft de meeste tijdzones, overzeese gebieden meegeteld? # Frankrijk # Rusland | Verenigde Staten | China # Tijdzone # Dat komt door eilanden over de hele wereld.
Door welke stad stroomt de Taag naar zee? # Lissabon # Porto | Sevilla | Madrid # Taag
Hoe heet het diepste meer ter wereld? # Baikalmeer # Tanganyikameer | Kaspische Zee | Bovenmeer # Baikalmeer
Van welk land is Reykjavik de hoofdstad? # IJsland # Groenland | Noorwegen | Faeröer # Reykjavik
Welke woestijn ligt in Mongolië en China? # Gobi # Kalahari | Atacama | Negev # Gobi
Hoe heet de zeestraat tussen Spanje en Marokko? # Straat van Gibraltar # Bosporus | Straat van Messina | Straat van Hormuz # Straat van Gibraltar
Welk land ligt helemaal ingesloten door Zuid-Afrika? # Lesotho # Swaziland | Botswana | Namibië # Lesotho
In welk land ligt de tempelstad Angkor Wat? # Cambodja # Thailand | Vietnam | Myanmar # Angkor Wat
Wat is de hoofdstad van Turkije? # Ankara # Istanbul | Izmir | Antalya # Ankara
Bij welk land horen de Galapagoseilanden? # Ecuador # Peru | Chili | Colombia # Galápagoseilanden
Hoeveel sterren staan er op de Europese vlag? # 12 # 10 | 15 | 27 # Vlag van Europa # Het aantal heeft niets met het aantal lidstaten te maken.
`);
cat("Natuur", `
Hoeveel harten heeft een octopus? # Drie # Eén | Twee | Vijf # en:Octopus # Twee pompen bloed door de kieuwen, één door de rest.
Wat is het grootste dier dat ooit heeft geleefd, voor zover we weten? # Blauwe vinvis # Potvis | Megalodon | Afrikaanse olifant # Blauwe vinvis
Hoe heet een groep wolven? # Roedel # Kudde | School | Toom # Wolf
Welke vogel legt de grootste eieren? # Struisvogel # Emoe | Albatros | Condor # Struisvogel
Hoeveel poten heeft een spin? # Acht # Zes | Tien | Twaalf # en:Spider
Hoe noem je een dier dat alleen planten eet? # Herbivoor # Carnivoor | Omnivoor | Insectivoor # Herbivoor
Welk zoogdier kan echt vliegen? # Vleermuis # Vliegende eekhoorn | Buideleekhoorn | Vliegende kat # Vleermuizen
Van welke boom komen eikels? # Eik # Beuk | Kastanje | Hazelaar # Eik
Welk gas nemen planten op bij fotosynthese? # Koolstofdioxide # Zuurstof | Stikstof | Methaan # Fotosynthese
Hoe heet het jong van een zwijn? # Big # Kalf | Welp | Lam # Wild zwijn
Welk zoogdier legt eieren? # Vogelbekdier # Koala | Gordeldier | Luiaard # Vogelbekdier
Wat eet een reuzenpanda vooral? # Bamboe # Eucalyptus | Vis | Noten # Reuzenpanda
Welke boom verliest zijn naalden in de winter? # Lariks # Spar | Den | Taxus # Lariks
Hoe heet het proces waarbij een rups een vlinder wordt? # Metamorfose # Osmose | Mutatie | Symbiose # Metamorfose (biologie)
Wat is de grootste vis ter wereld? # Walvishaai # Witte haai | Reuzenhaai | Tijgerhaai # Walvishaai
Waaraan danken flamingo's hun roze kleur? # Hun voedsel # De zon | Hun leeftijd | Zout water # en:Flamingo # De kleurstof zit in kreeftjes en algen.
`);
cat("Wetenschap", `
Welk scheikundig symbool heeft goud? # Au # Go | Ag | Gd # en:Gold
Welke planeet staat het dichtst bij de zon? # Mercurius # Venus | Mars | Aarde # Mercurius (planeet)
Hoeveel botten heeft een volwassen mens meestal? # 206 # 186 | 226 | 256 # en:Human skeleton
Wat meet je met de schaal van Richter? # Aardbevingen # Windkracht | Hardheid | Geluid # Schaal van Richter
Wie formuleerde de algemene relativiteitstheorie? # Albert Einstein # Isaac Newton | Niels Bohr | Max Planck # Algemene relativiteitstheorie
Welk element heeft atoomnummer 1? # Waterstof # Helium | Zuurstof | Koolstof # Waterstof (element)
Wat is de grootste planeet van ons zonnestelsel? # Jupiter # Saturnus | Neptunus | Uranus # Jupiter (planeet)
Welk orgaan maakt insuline? # Alvleesklier # Lever | Milt | Schildklier # Insuline
Hoeveel graden is de som van de hoeken van een driehoek? # 180 # 90 | 270 | 360 # Driehoek (meetkunde)
Wie ontdekte penicilline? # Alexander Fleming # Louis Pasteur | Robert Koch | Marie Curie # Alexander Fleming
Wat is het lichtste metaal? # Lithium # Aluminium | Magnesium | Titanium # Lithium
Hoe heet de eenheid van elektrische weerstand? # Ohm # Volt | Ampère | Watt # Ohm (eenheid)
Welke Nederlander zag als eerste bacteriën door een microscoop? # Antoni van Leeuwenhoek # Christiaan Huygens | Simon Stevin | Jan Swammerdam # Antoni van Leeuwenhoek
Welk getal is het kleinste priemgetal? # 2 # 0 | 1 | 3 # Priemgetal # Het is ook het enige even priemgetal.
Uit welk gas bestaat lucht voor het grootste deel? # Stikstof # Zuurstof | Koolstofdioxide | Argon # Aardatmosfeer
Hoeveel tanden en kiezen heeft een volledig volwassen gebit, met verstandskiezen? # 32 # 28 | 30 | 36 # en:Human tooth
`);
cat("Taal", `
Hoe heet een woord dat je ook achterstevoren kunt lezen? # Palindroom # Anagram | Pangram | Pleonasme # Palindroom
Wat betekent 'de kat uit de boom kijken'? # Eerst afwachten # Een dier redden | Lui zijn | Goed kunnen klimmen # wikt:de kat uit de boom kijken
Uit welke taal komt het woord 'apartheid'? # Afrikaans # Engels | Zoeloe | Duits # en:Apartheid
Hoe noem je 'witte sneeuw' en 'ronde cirkel' als stijlfiguur? # Pleonasme # Oxymoron | Metafoor | Eufemisme # Pleonasme
Hoeveel letters heeft het Griekse alfabet? # 24 # 22 | 26 | 28 # Grieks alfabet
Wat is het tegenovergestelde van een synoniem? # Antoniem # Homoniem | Acroniem | Eponiem # Antoniem
Welke taal wordt gesproken in Brazilië? # Portugees # Spaans | Braziliaans Creools | Frans # Brazilië
Hoe heet het leesteken ; ? # Puntkomma # Dubbele punt | Beletselteken | Gedachtestreepje # Puntkomma
Hoe heet de kunsttaal die Zamenhof in 1887 publiceerde? # Esperanto # Volapük | Ido | Interlingua # Esperanto
Wat betekent het Latijnse 'carpe diem'? # Pluk de dag # Ken uzelf | Ik denk, dus ik ben | De tijd vliegt # Carpe diem
Welke taal hoort niet bij de Romaanse talen? # Baskisch # Roemeens | Catalaans | Portugees # Baskisch
Hoe heet het schrift voor blinden? # Braille # Morse | Steno | Cyrillisch # Braille
Welke officiële taal heeft Nederland naast het Nederlands in één provincie? # Fries # Limburgs | Nedersaksisch | Zeeuws # Fries
Wat is een eufemisme? # Een verzachtende uitdrukking # Een overdrijving | Een tegenstelling | Een klanknabootsing # Eufemisme
In welk schrift schrijf je Russisch? # Cyrillisch # Glagolitisch | Kanji | Hangul # Cyrillisch alfabet
`);
cat("Kunst en boeken", `
Wie schilderde de Mona Lisa? # Leonardo da Vinci # Michelangelo | Rafaël | Botticelli # Mona Lisa
In welk museum hangt De Nachtwacht? # Rijksmuseum # Mauritshuis | Louvre | Boijmans Van Beuningen # De Nachtwacht
Wie schreef Max Havelaar? # Multatuli # Louis Couperus | Willem Elsschot | Nescio # Max Havelaar (boek)
Bij welke kunststroming hoort Claude Monet? # Impressionisme # Kubisme | Surrealisme | Barok # Claude Monet
Wie schreef 1984? # George Orwell # Aldous Huxley | Ray Bradbury | H.G. Wells # 1984 (boek)
Welke kunstenaar maakte smeltende klokken beroemd? # Salvador Dalí # René Magritte | Joan Miró | Pablo Picasso # De volharding der herinnering
Hoe heet de detective van Agatha Christie met de snor? # Hercule Poirot # Sherlock Holmes | Jules Maigret | Philip Marlowe # Hercule Poirot
Wie beeldhouwde De Denker? # Auguste Rodin # Donatello | Constantin Brâncuși | Henry Moore # De Denker
Wie schreef Pippi Langkous? # Astrid Lindgren # Tove Jansson | Selma Lagerlöf | Roald Dahl # Pippi Langkous
Welke Nederlander tekende onmogelijke trappen? # M.C. Escher # Piet Mondriaan | Karel Appel | Theo van Doesburg # Maurits Cornelis Escher
In welke stad staat het Uffizi? # Florence # Rome | Venetië | Milaan # Uffizi
Wie schreef Don Quichot? # Miguel de Cervantes # Lope de Vega | Dante Alighieri | Federico García Lorca # Don Quichot van La Mancha
Wie schreef Oorlog en vrede? # Leo Tolstoj # Fjodor Dostojevski | Anton Tsjechov | Nikolaj Gogol # Oorlog en vrede
Hoe heet de walvis uit het boek van Herman Melville? # Moby Dick # Willy | Leviathan | Monstro # Moby-Dick
Wie ontwierp het Rietveld Schröderhuis? # Gerrit Rietveld # H.P. Berlage | Pierre Cuypers | Willem Dudok # Rietveld Schröderhuis
`);
cat("Muziek", `
Wie componeerde De vier jaargetijden? # Antonio Vivaldi # Johann Sebastian Bach | Georg Friedrich Händel | Joseph Haydn # De vier jaargetijden (Vivaldi)
Hoeveel snaren heeft een viool? # Vier # Vijf | Zes | Drie # Viool
Uit welke stad kwamen The Beatles? # Liverpool # Manchester | Londen | Birmingham # The Beatles
Welke band maakte het album The Dark Side of the Moon? # Pink Floyd # Led Zeppelin | Genesis | Deep Purple # The Dark Side of the Moon
Wie zong Het dorp? # Wim Sonneveld # Boudewijn de Groot | Ramses Shaffy | Herman van Veen # Het dorp (lied)
Met welk nummer won ABBA in 1974 het Songfestival? # Waterloo # Dancing Queen | Mamma Mia | Fernando # Waterloo (lied)
Hoeveel toetsen heeft een gewone piano? # 88 # 76 | 84 | 92 # en:Piano
Welke componist werd doof, maar schreef daarna nog zijn Negende symfonie? # Ludwig van Beethoven # Wolfgang Amadeus Mozart | Franz Schubert | Johannes Brahms # Ludwig van Beethoven
Wie was de zanger van Queen? # Freddie Mercury # Brian May | David Bowie | Roger Taylor # Freddie Mercury
Welke Nederlandse band scoorde wereldwijd met Radar Love? # Golden Earring # Shocking Blue | Focus | Doe Maar # Radar Love
Bij welke instrumentenfamilie hoort de saxofoon? # Houtblazers # Koperblazers | Strijkers | Slagwerk # Saxofoon # Hij is van metaal, maar heeft een rietje.
Wie schreef de opera Carmen? # Georges Bizet # Giuseppe Verdi | Giacomo Puccini | Richard Wagner # Carmen (opera)
Uit welk land komt de fado? # Portugal # Spanje | Brazilië | Argentinië # en:Fado
Wat betekent 'piano' in een partituur? # Zacht # Hard | Snel | Langzaam # Dynamiek (muziek)
Welke band nam het nummer Smells Like Teen Spirit op? # Nirvana # Pearl Jam | Soundgarden | Foo Fighters # Smells Like Teen Spirit
`);
cat("Film en tv", `
Wie regisseerde Jaws en E.T.? # Steven Spielberg # George Lucas | Ridley Scott | James Cameron # Steven Spielberg
Welke film won in 1998 elf Oscars, over een schip? # Titanic # The Poseidon Adventure | Das Boot | Master and Commander # en:Titanic (1997 film)
Hoe heet de hobbit die de ring naar Mordor brengt? # Frodo # Bilbo | Sam | Pippijn # Frodo Balings
In welke stad speelt de serie Friends? # New York # Los Angeles | Chicago | Boston # en:Friends
Welke Nederlander speelde Roy Batty in Blade Runner? # Rutger Hauer # Jeroen Krabbé | Derek de Lint | Huub Stapel # Rutger Hauer
Wie regisseerde Psycho? # Alfred Hitchcock # Stanley Kubrick | Orson Welles | Billy Wilder # Psycho (1960)
Welke Nederlandse film won in 1987 de Oscar voor beste niet-Engelstalige film? # De aanslag # Karakter | Antonia | Turks fruit # De aanslag (film)
Wie speelde Neo in The Matrix? # Keanu Reeves # Tom Cruise | Will Smith | Brad Pitt # The Matrix
Hoe heet het schip van Han Solo? # Millennium Falcon # Enterprise | Nostromo | Serenity # Millennium Falcon
In welk land werd The Lord of the Rings gefilmd? # Nieuw-Zeeland # Ierland | IJsland | Schotland # en:The Lord of the Rings (film series)
Hoe heet de familie in The Godfather? # Corleone # Soprano | Montana | Gambino # The Godfather
Welke stad is het decor van de serie The Wire? # Baltimore # Detroit | Philadelphia | Chicago # The Wire
Wie is de kapitein van de Enterprise in de eerste Star Trek-serie? # James T. Kirk # Jean-Luc Picard | Kathryn Janeway | Benjamin Sisko # James T. Kirk
Welke studio maakte Spirited Away? # Studio Ghibli # Pixar | DreamWorks | Aardman # Spirited Away
Hoe heet het buitenaardse wezen dat naar huis wil bellen? # E.T. # Alf | Stitch | Paul # E.T. the Extra-Terrestrial
`);
cat("Eten en drinken", `
Van welke vrucht maak je guacamole? # Avocado # Komkommer | Limoen | Mango # Guacamole
Welk deel van de saffraankrokus gebruik je als specerij? # De stampers # De bladeren | De bol | De zaden # Saffraan
Uit welk land komt feta? # Griekenland # Italië | Bulgarije | Cyprus # Feta
Wat is het hoofdbestanddeel van hummus? # Kikkererwten # Linzen | Witte bonen | Aubergine # Hummus
Uit welk graan bestaat couscous? # Tarwe # Rijst | Maïs | Haver # Couscous
Van welke noot maak je marsepein? # Amandel # Hazelnoot | Walnoot | Cashewnoot # Marsepein
Welke drank stook je van suikerriet? # Rum # Whisky | Gin | Tequila # Rum
In welke Italiaanse stad ontstond volgens de overlevering de pizza margherita? # Napels # Rome | Milaan | Palermo # Pizza Margherita
Hoe heet het Koreaanse gerecht van gefermenteerde kool? # Kimchi # Miso | Natto | Tempé # Kimchi
Waarvan is tofu gemaakt? # Sojabonen # Rijst | Melk | Kikkererwten # en:Tofu
Welk kruid is de basis van pesto alla genovese? # Basilicum # Peterselie | Munt | Dragon # Pesto
Uit welk land komt goulash? # Hongarije # Polen | Tsjechië | Oostenrijk # Goulash
Wat geeft een klassieke bearnaisesaus zijn smaak? # Dragon # Tijm | Dille | Koriander # Bearnaisesaus
Hoe heet het dunne deeg voor strudel en baklava? # Filodeeg # Zanddeeg | Soezendeeg | Kookdeeg # Filodeeg
Van welke plant komt vanille? # Een orchidee # Een cactus | Een palm | Een lelie # en:Vanilla
`);
cat("Sport", `
Hoeveel spelers van één team staan bij volleybal in het veld? # Zes # Vijf | Zeven | Acht # Volleybal
Hoe lang is een marathon? # 42,195 kilometer # 40 kilometer | 41,500 kilometer | 43,100 kilometer # en:Marathon
Welke kleur trui draagt de leider van de Giro d'Italia? # Roze # Geel | Rood | Groen # Ronde van Italië
Welke Nederlandse wielrenner won in 1980 de Tour de France? # Joop Zoetemelk # Jan Janssen | Hennie Kuiper | Jan Raas # Joop Zoetemelk
Hoeveel holes heeft een volledige golfbaan? # 18 # 9 | 12 | 24 # Golf (sport)
Op welk grandslamtoernooi speelt men op gras? # Wimbledon # Roland Garros | US Open | Australian Open # en:Wimbledon Championships
Wie won in 1997 de Elfstedentocht? # Henk Angenent # Evert van Benthem | Erik Hulzebosch | Reinier Paping # Elfstedentocht
Hoeveel punten is een touchdown waard in American football? # Zes # Drie | Vijf | Zeven # Touchdown # Daarna kun je er nog één of twee bij scoren.
In welke stad waren de Olympische Zomerspelen van 1928? # Amsterdam # Antwerpen | Parijs | Berlijn # Olympische Zomerspelen 1928
Welke Nederlander werd in 1988 topscorer van het EK voetbal? # Marco van Basten # Ruud Gullit | Dennis Bergkamp | Frank Rijkaard # Europees kampioenschap voetbal 1988
Uit welk land komt judo? # Japan # China | Korea | Thailand # Judo
Welke sport beoefen je met een bezem op ijs? # Curling # Bandy | Shorttrack | Skeleton # Curling
Hoeveel gouden medailles won Fanny Blankers-Koen in Londen in 1948? # Vier # Twee | Drie | Vijf # Fanny Blankers-Koen
Uit hoeveel onderdelen bestaat een tienkamp? # Tien # Zeven | Acht | Twaalf # Tienkamp
Welke Nederlander werd in 2021 voor het eerst wereldkampioen Formule 1? # Max Verstappen # Jos Verstappen | Nyck de Vries | Robert Doornbos # Max Verstappen
`);
cat("Nederland", `
Wat is de hoofdstad van de provincie Drenthe? # Assen # Emmen | Meppel | Hoogeveen # Drenthe
Op welk Waddeneiland staat de Brandaris? # Terschelling # Texel | Vlieland | Ameland # Brandaris
Hoeveel provincies heeft Nederland? # 12 # 10 | 11 | 14 # Provincies van Nederland
Wat is de jongste provincie van Nederland? # Flevoland # Zeeland | Limburg | Drenthe # Flevoland
Wat is de hoogste kerktoren van Nederland? # Domtoren # Nieuwe Kerk in Delft | Martinitoren | Onze-Lieve-Vrouwetoren # Domtoren
Welke stad staat bekend als de Keistad? # Amersfoort # Deventer | Zwolle | Delft # Amersfoort # In 1661 trokken inwoners een grote kei de stad in.
Hoe heet het volkslied van Nederland? # Het Wilhelmus # De Vlaamse Leeuw | Wien Neêrlands Bloed | Oranje boven # Wilhelmus
In welke stad zetelt het Internationaal Gerechtshof? # Den Haag # Amsterdam | Utrecht | Rotterdam # Internationaal Gerechtshof
Hoeveel zetels heeft de Tweede Kamer? # 150 # 75 | 100 | 225 # Tweede Kamer der Staten-Generaal
Welke ingenieur gaf zijn naam aan het grote gemaal bij Lemmer? # Wouda # Lely | Leeghwater | Cruquius # Ir. D.F. Woudagemaal
In welke plaats staan negentien beroemde molens op de Werelderfgoedlijst? # Kinderdijk # Zaandam | Schiedam | Giethoorn # Molens van Kinderdijk
In welke polder ligt het laagste punt van Nederland? # Zuidplaspolder # Haarlemmermeer | Beemster | Noordoostpolder # Zuidplaspolder
Welke stad heeft de oudste universiteit van Nederland? # Leiden # Groningen | Utrecht | Franeker # Universiteit Leiden
`);
cat("Techniek", `
Waar staat de afkorting www voor? # World Wide Web # World Web Wire | Wide World Web | Web World Wide # Wereldwijd web
Wie vond de boekdrukkunst met losse letters uit in Europa? # Johannes Gutenberg # Laurens Janszoon Coster | Erasmus | Albrecht Dürer # Johannes Gutenberg
Bij welke stad ligt het onderzoekscentrum CERN? # Genève # Zürich | Lyon | Straatsburg # CERN
Welke broers maakten in 1903 de eerste gemotoriseerde vlucht? # Wright # Montgolfier | Lumière | Grimm # Gebroeders Wright
Hoeveel bits zitten er in een byte? # Acht # Vier | Tien | Zestien # Byte
Welk bedrijf ontwikkelde de compact disc samen met Sony? # Philips # Panasonic | IBM | Bosch # Compact disc
Hoe heette de eerste kunstmatige satelliet? # Spoetnik 1 # Explorer 1 | Vostok 1 | Telstar # Spoetnik 1
Wie vond de dieselmotor uit? # Rudolf Diesel # Karl Benz | Nikolaus Otto | Gottlieb Daimler # Rudolf Diesel
Hoe heette de eerste ruimtesonde die de interstellaire ruimte bereikte? # Voyager 1 # Pioneer 10 | Cassini | New Horizons # Voyager 1
Waar staat GPS voor? # Global Positioning System # General Position Signal | Global Path Service | Geographic Point System # Global Positioning System
Welk dier staat in het logo van Linux? # Pinguïn # Kameel | Olifant | Vos # en:Tux (mascot)
Wie kreeg in 1876 patent op de telefoon? # Alexander Graham Bell # Thomas Edison | Guglielmo Marconi | Nikola Tesla # Alexander Graham Bell
Uit welk land komt het bedrijf ASML? # Nederland # Duitsland | Taiwan | Verenigde Staten # ASML
Hoe heet het mechaniek waarmee je met kralen rekent? # Telraam # Rekenliniaal | Astrolabium | Metronoom # Telraam
Welk metaal zit er in een klassieke gloeidraad? # Wolfraam # Koper | IJzer | Zilver # Gloeilamp
`);

export const QUIZ = uit;
