# Kaarten en plaatsen voor Prikker

Met deze scripts zijn `public/kaarten.json` (en de kopie in `android/app/src/main/assets/`) en `data/plaatsen.ts` gemaakt. Ze draaien niet mee met de app; ze zijn er om te laten zien waar de gegevens vandaan komen en om ze opnieuw te kunnen maken.

## Bronnen

- **Europa en de wereld**: landvormen uit [Natural Earth](https://www.naturalearthdata.com/) (publiek domein), via het npm-pakket `world-atlas` (1:50m).
- **Nederland**: provinciegrenzen van CBS en Kadaster via [PDOK](https://www.pdok.nl/) (CC BY 4.0), als `prov.json` met de eigenschap `statnaam`.
- **Plaatsen**: coördinaten van Wikipedia (CC BY-SA) via de API, aangevuld met GeoNames (CC BY 4.0) via het npm-pakket `all-the-cities`.

## Volgorde

1. `npm install` in deze map.
2. `python3 plaatsen.py` haalt de plaatsen op uit Wikipedia en schrijft `plaatsen.json`.
3. `python3 maak.py` vult aan met GeoNames, zoekt de provincie op in `prov.json` en schrijft `klaar.json`.
4. `python3 kaart.py` maakt van `ruw.json` en `klaar.json` het bestand `kaarten.json`.

`ruw.json` bevat de ruwe vormen van de drie kaarten, gemaakt uit `world-atlas` en `prov.json`. Het kleine script dat dat bestand schreef, is niet bewaard. Wie de kaarten opnieuw wil maken, haalt de vormen per kaart uit die twee bronnen en zet ze als GeoJSON-geometrie onder de sleutels `nl`, `europa` en `wereld`.

`foto.mjs` maakt een plaatje van een kaart om te controleren of hij goed is.
