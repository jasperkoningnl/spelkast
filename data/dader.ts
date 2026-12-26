// Eigen namen, rollen en plekken voor De Dader.
export const MENSEN: [naam: string, rol: string][] = [
  ["Aletta", "de barones"], ["Boris", "de butler"], ["Carmen", "de zangeres"], ["Dirk", "de tuinman"], ["Esther", "de notaris"], ["Ferdinand", "de kolonel"],
  ["Greta", "de kokkin"], ["Hugo", "de goochelaar"], ["Irma", "de helderziende"], ["Joost", "de chauffeur"], ["Karel", "de kunsthandelaar"], ["Leonie", "de actrice"],
  ["Manfred", "de bankier"], ["Nora", "de journaliste"], ["Otto", "de professor"], ["Petra", "de dokter"], ["Quinten", "de neef"], ["Roderick", "de jonker"], ["Sofie", "de pianiste"], ["Tobias", "de loodgieter"],
];
export const SLACHTOFFERS = ["Victor", "Violet", "Valentijn", "Vera", "Vincent", "Valerie"];
export const PLEKKEN: { titel: string; kamers: [naam: string, inDe: string][] }[] = [
  { titel: "Moord in het landhuis", kamers: [["Keuken", "in de keuken"], ["Salon", "in de salon"], ["Serre", "in de serre"], ["Bibliotheek", "in de bibliotheek"], ["Slaapkamer", "in de slaapkamer"], ["Hal", "in de hal"], ["Kelder", "in de kelder"]] },
  { titel: "Moord in het hotel", kamers: [["Lobby", "in de lobby"], ["Bar", "in de bar"], ["Ontbijtzaal", "in de ontbijtzaal"], ["Suite", "in de suite"], ["Waskelder", "in de waskelder"], ["Sauna", "in de sauna"], ["Keuken", "in de keuken"]] },
  { titel: "Moord in het museum", kamers: [["Oude kunst", "bij de oude kunst"], ["Beeldentuin", "in de beeldentuin"], ["Kassa", "bij de kassa"], ["Depot", "in het depot"], ["Café", "in het café"], ["Garderobe", "in de garderobe"], ["Winkel", "in de winkel"]] },
  { titel: "Moord in het theater", kamers: [["Podium", "op het podium"], ["Zaal", "in de zaal"], ["Foyer", "in de foyer"], ["Kleedkamer", "in de kleedkamer"], ["Coulissen", "in de coulissen"], ["Kassa", "bij de kassa"], ["Orkestbak", "in de orkestbak"]] },
  { titel: "Moord op het cruiseschip", kamers: [["Brug", "op de brug"], ["Kombuis", "in de kombuis"], ["Balzaal", "in de balzaal"], ["Hut", "in de hut"], ["Machinekamer", "in de machinekamer"], ["Zonnedek", "op het zonnedek"], ["Casino", "in het casino"]] },
  { titel: "Moord op de camping", kamers: [["Voortent", "in de voortent"], ["Kantine", "in de kantine"], ["Washok", "in het washok"], ["Receptie", "bij de receptie"], ["Speeltuin", "in de speeltuin"], ["Moestuin", "in de moestuin"], ["Schuur", "in de schuur"]] },
  { titel: "Moord op de school", kamers: [["Gymzaal", "in de gymzaal"], ["Aula", "in de aula"], ["Lokaal", "in het lokaal"], ["Lerarenkamer", "in de lerarenkamer"], ["Gang", "op de gang"], ["Kantine", "in de kantine"], ["Fietsenhok", "in het fietsenhok"]] },
  { titel: "Moord op de boerderij", kamers: [["Stal", "in de stal"], ["Hooizolder", "op de hooizolder"], ["Keuken", "in de keuken"], ["Erf", "op het erf"], ["Kaasmakerij", "in de kaasmakerij"], ["Boomgaard", "in de boomgaard"], ["Schuur", "in de schuur"]] },
];
