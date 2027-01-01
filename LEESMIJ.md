# Spelkamer

Spellenapp voor familie en vrienden (voorheen De Spelkast): elke dag elf puzzels (Woordje, Verbanden, Strengen, Top 5, Prikker, Kroontjes, Sudoku, De Dader, Lijntje, Geluid, Tijdlijn) en acht spellen tegen elkaar (Woordbouwer, Quiz, Krabbel, Zeeslag, Schaken, Dammen, Kamertje verhuren, Letterbak). Met inlog per e-mail, ranglijst, reeksen, een tussenstand voor WhatsApp en een ideeënbus.

- `android/` is de app: Kotlin met Jetpack Compose.
- `web/` en `app/spelen` zijn de webversie voor iPhone en computer, op `/spelen`. Zelfde server en spellen als de Android-app.
- De rest is de server: Next.js met Postgres, op Vercel. Elke push naar `main` gaat live.

## Instellingen op Vercel

| Naam | Waarde |
| --- | --- |
| `DATABASE_URL` (of `SPELKAST_DATABASE_URL`) | Postgres. De tabellen worden vanzelf aangemaakt. Nu een gratis Supabase-database (Frankfurt), gekoppeld via Vercel; die vult `POSTGRES_URL`. |
| `SPELKAST_BEHEERDER_EMAIL` | Het adres van de beheerder, die spelers kan toevoegen en uitzetten. Inloggen kan met elk adres; een nieuw adres wordt speler na de eerste keer inloggen |
| `SPELKAST_BEHEERDER_NAAM` | Naam van de beheerder in de app |
| `SPELKAST_GMAIL_ADRES` | Gmail-adres dat de inlogmails verstuurt |
| `SPELKAST_GMAIL_APPWACHTWOORD` | App-wachtwoord van dat adres (myaccount.google.com/apppasswords) |

Op `/test-results` staat of alles klopt: puzzels, spelregels, database en e-mail.

## Puzzels toevoegen

Zet ze in `data/`. Een puzzel die verschenen is, staat vast in de database en verandert nooit meer; toevoegen kan dus altijd en op elke plek. Weghalen uit de lijst mag ook. De controle op `/test-results` telt onder meer na dat elke Verbanden-puzzel precies één oplossing heeft. `npx tsx tests/bronnen.ts` zoekt alle antwoorden van de quiz en Top 5 op in Wikipedia.

### Verbanden maken

- Vier groepen van vier, van makkelijk (eerste groep) naar lastig (laatste groep). Elke puzzel heeft precies één oplossing; zet woorden die ook in een andere groep lijken te passen bij `ook` en leg de valkuil uit in `valkuil`.
- Leg koppelwoorden over groepen heen als extra dwaalspoor: twee woorden uit verschillende groepen die samen een bekend woord of een vaste uitdrukking vormen (ROOD bij kleuren en KAPJE bij hoofddeksels, SCHOOL bij gebouwen en BORD bij servies). Ze horen niet in dezelfde groep, dus `ook` is niet nodig; noem het koppel wel in `valkuil`.
- Een groep anagrammen is een goede moeilijkste groep. Het Nederlands heeft er weinig sets van vier gangbare woorden, dus gebruik ze spaarzaam. Bruikbaar: ANGEL, NAGEL, LAGEN, ALGEN; AREND, NADER, RADEN, ANDER; DRONE, RONDE, ONDER, RODEN; GEEL, LEEG, GELE, LEGE. Het sterkst is een anagram dat met een woord uit een andere groep ook een koppel vormt.

## Een nieuw spel toevoegen

1. Server: maak een module in `lib/spellen/` volgens `soorten.ts` en zet hem in `register.ts`.
2. App: maak een scherm in `android/.../spellen/` en zet het met dezelfde naam in `Spelregister.kt`. Geef het een kleur in `spelKleur` en een patroon in `doosPatroon`.
3. Web: maak een scherm in `web/dag.tsx` of `web/partij.tsx`, een uitleg in `UITLEG` (`web/schermen.tsx`) en een kleur en patroon in `web/ui.tsx`.
4. Verhoog de versie op twee plekken en maak een nieuwe apk.

Inlog, beurten, scores, ranglijst, meldingen en de WhatsApp-tekst werken dan vanzelf. Wie nog een oude app heeft, krijgt de vraag om bij te werken.

## Avondronde

Vercel roept elke avond om 19:30 `GET /api/avond` aan (zie `vercel.json`): puzzels klaarzetten, verlopen partijen afsluiten, opruimen en meldingen sturen. Vercel stuurt daarbij de sleutel `CRON_SECRET` mee; zonder die sleutel geeft de route 401. Lokaal zet `/tmp/start.sh` een testsleutel.

## Kamers

Een kamer is een groep spelers met een eigen stand en eigen bekers (`lib/kamers.ts`, tabellen `kamers`, `kamerleden`, `kamerpogingen`).

- Wie een kamer start, is beheerder. Een beheerder ziet de uitnodigingscode (6 tekens, zonder I, O en Q), kan een nieuwe code maken, de naam wijzigen, anderen beheerder maken en spelers verwijderen.
- Uitnodigen gaat met de link `/k/CODE` of de code. Op Android opent de link de app; de pagina `app/k/[code]` is er voor de rest.
- Hooguit 50 spelers per kamer. Hooguit 3 zelf gestarte kamers per persoon, 1 per dag. Hooguit 10 verkeerde codes per uur.
- De stand begint als de derde speler erbij komt (`kamers.gestart`). Wat eerder gespeeld is, telt niet.
- Lidmaatschap heeft `sinds` en `tot` (datums). Een puzzel telt in een kamer als de speler die dag lid was; een partij als alle spelers die dag lid waren. Wie later komt of weggaat, verandert de oude stand dus niet.
- Een beheerder kan pas weg als er een andere beheerder is. Wie zijn account verwijdert als laatste beheerder, maakt het langst zittende lid beheerder.
- Uitdagen kan alleen binnen een kamer die gestart is, dus met drie spelers of meer (`zittenSamen`). Je ziet bij `thuis` alleen spelers uit je kamers en uit je partijen.
- Thuiskamer: `leden.thuiskamer`, te kiezen met `POST kamers/#/thuis`. `kamersVan` zet hem vooraan; de app opent hem als eerste en houdt een andere keuze alleen tijdens het bezoek vast.
- Kennismaking: nieuwe spelers hebben `leden.welkom = false` en zien in de app eerst "Open je Spelkamer" en "Wie nodig je uit?". `POST welkom` of meedoen met een uitnodiging zet hem op true. Wie er al was, kreeg bij de invoering true.
- Alleen spelen: `thuis.alleen` is het aantal dagen dat je reeks nog meetelt zolang je met niemand in een kamer zit (30 dagen vanaf `leden.gemaakt`), 0 als die tijd om is, en null als je niet alleen bent. Een puzzel die je dan afmaakt, krijgt `dagspellen.solo = true` en telt niet mee voor de reeks.
- Uitnodiging voor het inloggen: `GET uitnodiging?code=&van=` geeft zonder login de kamernaam, het aantal spelers en een paar namen en plaatjes (geen mailadressen). `van` is de speler die de link deelde; die naam komt alleen mee als hij in de kamer zit. Hooguit 30 verkeerde codes per dag per adres (`uitnodigpogingen`). Na het inloggen doet de app meteen mee.
- Bij de overstap (instelling `kamers_ingericht`) kwamen alle spelers in de Koninklijke Loge, met `sinds` en `gestart` op 2000-01-01, zodat de oude stand gelijk bleef. Beker-id's kregen het kamernummer ervoor, ook in `leden.gezien`.
- Routes: `POST kamers`, `GET kamers/code?code=`, `POST kamers/#/thuis`, `POST welkom`, `GET uitnodiging`, `POST kamers/meedoen`, `POST kamers/#/naam`, `POST kamers/#/code`, `POST kamers/#/verlaat`, `POST kamers/#/leden/#/beheerder`, `POST kamers/#/leden/#/weg`. Stand-routes nemen `?kamer=`; zonder kamer geldt je eerste kamer, zodat oudere apps blijven werken.

## Stand en bekers

Alles staat in `lib/stand.ts` en wordt steeds opnieuw uitgerekend uit de gespeelde puzzels en partijen. Alleen welke bekers iemand al gezien heeft, staat in `leden.gezien`.

- Dagpuzzels: je score is de eigen score van het spel, los van anderen. In een week, maand of jaar tellen de scores bij elkaar op. Bij gelijke punten beslist de langste reeks van gewonnen dagen in die periode, daarna is de beker gedeeld.
- Samenspellen (alleen nog een tegen een): meeste overwinningen in de periode, remise telt half, een partij telt in de week waarin hij afloopt. Je hebt minstens twee afgelopen partijen nodig. Bij gelijke stand beslist het onderlinge resultaat, daarna gedeeld.
- Week (maandag t/m zondag) geeft brons, kalendermaand zilver, jaar goud. Een beker komt pas na afloop van de periode en alleen als minstens twee mensen meededen. Goud bestaat vanaf 2027.
- De medaillespiegel telt de bekers van het lopende jaar: eerst goud, dan zilver, dan brons.
- Routes: `GET medailles`, `GET klassement?spel=&periode=`, `GET prijzenkast/#`, `POST bekers/gezien`. `thuis` geeft `nieuweBekers` voor de melding. De oude routes `stand`, `ranglijst` en `kast/#` blijven bestaan voor apps van voor 1.3.0.

## Bedenktijd

Wie bij een partij 72 uur zijn beurt laat liggen, verliest (`lib/termijn.ts`, `ruimOp` in `lib/partij.ts`). Lieten alle spelers het liggen, dan vervalt de partij. De controle gebeurt bij elke opvraging, dus ook als een Android-app elk kwartier naar meldingen kijkt. Wie nog niets deed (`begonnen` van het spel), kan weigeren en verliest nooit op tijd: die wordt eruit gehaald, en met minder dan twee spelers vervalt de partij. Een nieuw duel moet `{ soort: "stop" }` en `begonnen` kennen, en `zonder` bij meer dan twee spelers.

## Avatars

De plaatjes staan in `data/avatars.json` als paden op een veld van 24 bij 24. Kopieer het bestand na een wijziging naar `android/app/src/main/assets/`. Verander een `id` nooit, want die staat bij de spelers in de database.

## Een nieuwe apk maken

1. Zet `spelkast.jks` en `sleutel.properties` in `android/` (`bestand=../spelkast.jks`). Ze staan bewust niet in de repo. Ze staan in de Google Drive van de beheerder, map "Spelkast sleutel (privé)". Zonder deze sleutel kan niemand een bestaande installatie bijwerken.
2. Verhoog `versionCode` en `versionName` in `android/app/build.gradle.kts` en hetzelfde in `lib/versie.ts`.
3. `cd android && ./gradlew assembleLosRelease`
4. Kopieer `app/build/outputs/apk/los/release/app-los-release.apk` naar `public/spelkamer.apk` (en voor oude installaties ook naar `public/spelkast.apk`) en push.

Er zijn twee varianten. `los` is de apk van de eigen site en wijst zelf op nieuwe versies. `winkel` is voor F-Droid en de Play Store, die zelf voor updates zorgen; die variant heeft geen updateknop. Hoe een versie naar F-Droid gaat, staat in `tools/fdroid/LEESMIJ.md`. De app-ID is `eu.spelkamer.app`. Tot versie 1.3.0 was dat `nl.jasperkoning.spelkast`, een andere app.

## Testen

```
export SPELKAST_DATABASE_URL=postgres://... SPELKAST_BEHEERDER_EMAIL=sam@test.nl SPELKAST_TEST=1
npx next build && npx next start -p 3900 > /tmp/server.log
node tests/server.mjs                                                          # lege database
PW=.../playwright/index.mjs node tests/web.mjs                                      # webversie in WebKit, na tests/seed.mjs
npx tsx tests/meldingen.ts                                                     # webmeldingen, na tests/seed.mjs
node tests/seed.mjs && cd android && SPELKAST_TESTSERVER=http://localhost:3900 ./gradlew testLosDebugUnitTest
```

Met `SPELKAST_TEST=1` komen inlogcodes in het logboek in plaats van in de mail. Zet dat nooit aan op Vercel. De laatste regel loopt door de hele app en zet schermafdrukken in `/tmp/shots`.

Woordenlijst: OpenTaal (BSD / CC BY 3.0). Lettertypen: Bricolage Grotesque en Figtree (OFL). Waar de kaarten en plaatsen van Prikker vandaan komen, staat in `tools/kaarten/LEESMIJ.md`.

## Ideeënbus

Een idee komt in de database en als issue in een privé GitHub-repo, met het soort als label (Nieuw spel, Bestaand spel, De app, Overig). Daarvoor staan op Vercel `SPELKAMER_GITHUB_TOKEN` (een fijnmazige sleutel die alleen issues mag schrijven in die ene repo) en `SPELKAMER_IDEEEN_REPO` (`eigenaar/naam`). Zonder die twee blijft een idee alleen in de database. Spelers zien alleen hun eigen ideeën, de beheerder ziet ze allemaal.

## Namen

`lib/namen.ts` weigert spelersnamen met scheldwoorden, webadressen, mailadressen en telefoonnummers. De lijst is bewust kort; vul hem aan als er iets doorheen glipt.

## Op de planning

Besproken en nog te bouwen:

- Later: gebeurtenissen op volgorde zetten, Syllo, en titels per spel.
- Fase B, voor F-Droid: een tegenstander zoeken buiten je kamer, melden en blokkeren.
- Fase C, voor F-Droid: landelijk "beter dan x procent" en een maandbeker per dagspel (goud, zilver en brons voor het hoogste gemiddelde, minstens tien dagen gespeeld).

Eruit gehaald in 1.11.0: Zoek de verschillen, Wanneer was dit? (te moeilijk of onspeelbaar), Negenbord en Vlaggenroof. Lopende partijen daarvan zijn vervallen.

## Geluiden

Geluid gebruikt geluiden van SoundBible (alleen publiek domein en CC BY 3.0; de maker staat bij elk geluid in het spel) en van de geluidengalerij van de Amerikaanse National Park Service (publiek domein). De lijst is met de hand gekozen en van een Nederlands antwoord voorzien. Je hoort eerst 1 seconde, na een fout of overslaan 2, 4 en 8, en je kiest je antwoord uit de lijst met alle antwoorden. Een fout antwoord uit hetzelfde groepje (twee vliegtuigen, twee klokken) heet "in de buurt". `tools/geluiden/gekozen.json` is die lijst, met bron, maker en licentie per geluid. `tools/geluiden/maak.py` knipt elk geluid tot hooguit acht seconden, maakt het even hard en mono, en bouwt sets van vijf. De bestanden staan in `public/geluiden/`.

## Licentie

Spelkamer is vrije software onder de GNU GPL, versie 3 of later. Zie `LICENSE`.
