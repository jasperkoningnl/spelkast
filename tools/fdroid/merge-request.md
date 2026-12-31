## Abstract for new app inclusion

### Please introduce the functions and usage of your app in summary, and also attach some screenshots.

Spelkamer is a small games app for family and friends (Dutch language). Everyone in a "kamer" (room) plays the same daily puzzles and sees afterwards how the others did, and players challenge each other to turn-based games.

- Ten daily puzzles: a word puzzle (Wordle-like), connections, word strands, top 5, a map puzzle, a queens-style logic puzzle, sudoku, a deduction puzzle, a path puzzle and a sound puzzle.
- Eight turn-based two-player games: a Scrabble-like word game, quiz, drawing and guessing, battleships, chess, draughts, dots and boxes, and a letter game.
- Weekly, monthly and yearly standings with cups. No ads, no tracking, sign-in with a one-time code sent by email.

Screenshots, description and changelog are in the upstream repo under `fastlane/metadata/android/` (nl-NL and en-US).

### Please elaborate why you wrote this app. Please highlight the unique functions it provides over other similar apps in F-Droid.

I wanted one ad-free place where my family plays the daily puzzles together, instead of spreading over several commercial apps with ads and trackers. What it adds: shared daily puzzles inside a private room with a common leaderboard, combined with turn-based games against the same people. The server is open source too (Next.js, same repo, GPL-3.0) and runs at spelkamer.eu.

## Checklist

### Policy

* [x] The app complies with the inclusion policy. The repo became public only recently (development started 24 December 2026). I'd like to ask for the exception "the application has been proven to have some users": it is played daily by a room of 7 players on spelkamer.eu.
* [x] The original app author has been notified (I am the author).
* [x] The upstream repo contains the app metadata in a Fastlane folder structure, with summary, description, icon, screenshots and changelog, including `en-US`.

### Docs

* [x] Read the contributing guide.
* [x] Metadata follows the templates.
* [x] Read the Build Metadata Reference.
* [ ] Read the Quick Start Guide (the page did not load for me).

### Merge Request Setup

* [x] Title follows "New app: app name".
* [x] The fork is public and the branch is not protected.
* [x] Read the Git guide.
* [x] No related fdroiddata or RFP issues.
* [x] Only one app in this MR.

### Metadata

* [x] Metadata is in `metadata/eu.spelkamer.app.yml`.
* [x] Valid YAML, LF line endings.
* [x] No summary/description/changelog/images added here.
* [x] Releases are tagged (`v1.11.2`, tags are created automatically for each new versionCode) and auto update is enabled.
* [x] Issue tracker: GitHub issues.
* [x] AuthorName added.
* [x] No external repos or srclibs.
* [ ] Reproducible builds: not enabled. I'm fine with the APK being signed with the F-Droid key.
* [x] The APK is small, no ABI split needed (no native code).
* [x] Only the latest version is in the metadata.
* [x] No disabled versions.
* [x] `commit` is the full hash.
* [x] Categories: Puzzle Game, Word Game, Board Game.

Note on the build: the app has two product flavors. `winkel` is the store flavor without any in-app update check, so that is the one used here (`gradle: winkel`). The other flavor (`los`) is only for the APK on my own website.

The app needs the spelkamer.eu server to work. That server's source code is in the same repository under GPL-3.0, so I don't think NonFreeNet applies, but please tell me if you see that differently.

### Pipeline

* [ ] All pipelines should pass. GitLab asks me to verify my identity before it runs the pipeline on my fork, so it has not run yet. Could you please trigger the CI?
* [ ] All warnings and errors in the Reports tab should be fixed or explained.

/label ~"New App"
