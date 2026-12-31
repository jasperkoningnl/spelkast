# F-Droid

`eu.spelkamer.app.yml` is het bestand voor [fdroiddata](https://gitlab.com/fdroid/fdroiddata). Het gaat daar in `metadata/` via een merge request. F-Droid bouwt de variant `winkel` (zonder updateknop) vanaf de git-tag en tekent hem met de eigen sleutel van F-Droid.

Een nieuwe versie uitbrengen:

1. Verhoog `versionCode` en `versionName` in `android/app/build.gradle.kts` en `APP` in `lib/versie.ts`.
2. Zet een korte uitleg in `fastlane/metadata/android/nl-NL/changelogs/<versionCode>.txt` (hoogstens 500 tekens), en een Engelse in `en-US`.
3. Maak een tag `v<versionName>` en push die. F-Droid ziet de tag binnen een dag en bouwt daarna zelf.

Beschrijving, icoon en schermafbeeldingen staan in `fastlane/metadata/android/`.
