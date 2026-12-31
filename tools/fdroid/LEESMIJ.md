# F-Droid

`eu.spelkamer.app.yml` is het bestand voor [fdroiddata](https://gitlab.com/fdroid/fdroiddata). Het gaat daar in `metadata/` via een merge request. F-Droid bouwt de variant `winkel` (zonder updateknop) en tekent hem met de eigen sleutel van F-Droid. Zodra `versionCode` op `main` omhoog gaat, zet de GitHub-workflow `.github/workflows/versietag.yml` vanzelf een tag `v<versionName>`. F-Droid ziet die tag en bouwt die versie.

Een nieuwe versie uitbrengen:

1. Verhoog `versionCode` en `versionName` in `android/app/build.gradle.kts` en `APP` in `lib/versie.ts`.
2. Zet een korte uitleg in `fastlane/metadata/android/nl-NL/changelogs/<versionCode>.txt` (hoogstens 500 tekens), en een Engelse in `en-US`.
3. Push naar `main`. De tag komt vanzelf; F-Droid ziet hem binnen een dag en bouwt daarna zelf.

Beschrijving, icoon en schermafbeeldingen staan in `fastlane/metadata/android/`.
