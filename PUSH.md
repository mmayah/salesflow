# Pharma Cure — what to push

This archive is the complete Pharma Cure app, laid out exactly as it must sit in
`mmayah/salesflow`. Unzip it at the repo root and push.

## Files

```
docs/cure/                            the web app  →  https://mmayah.github.io/salesflow/cure/
  index.html  app.js  extras.js  logos.js  cloud.js  style.css
  manifest.json  logo.svg  icon-192.png  icon-512.png  LOGO.md
android-cure/                         Android wrapper (package com.pharmacure.app, 1.0.0)
  app/build.gradle  app/src/main/...  settings.gradle  build.gradle  gradle.properties  .gitignore
.github/workflows/build-cure-apk.yml  builds the APK and publishes it as a release
```

## Commands

```
cd salesflow
unzip -o pharma-cure-app.zip -d .
git add docs/cure android-cure .github/workflows/build-cure-apk.yml
git commit -m "Pharma Cure app: docs/cure + android-cure + apk workflow"
git push origin main
```

Nothing existing is modified by this archive: no file in the repo is overwritten,
`hashes.json` is untouched, and `docs/cure/` is a new folder.

## After the push

- Web app: https://mmayah.github.io/salesflow/cure/ (GitHub Pages, same as `/gama/` and `/pharma/`).
- The push also triggers `build-cure-apk`, which builds `Pharma-Cure-1.0.0.apk` and publishes it
  as release tag `cure-android-1.0.0`. That job needs `permissions: contents: write`, which the
  workflow declares, same as the other build workflows in the repo.
- The workflow copies `docs/cure/*` into `android-cure/app/src/main/assets/www/` at build time, so
  the APK always contains the web app from the same commit. Nothing under `assets/` is committed.

## Already built and tested locally

The same source was built here with JDK 17 / AGP 8.5.2 / Gradle 8.7 (the toolchain the workflow
uses) and is attached as `Pharma-Cure-1.0.0.apk`:

- 767,670 bytes
- sha256 `0574a5817da581a2960369d562bb87819346a0e1f3152a48ee07d0b8deb3222b`
- package `com.pharmacure.app`, versionCode 100, versionName 1.0.0, label «فارما كيور»
- INTERNET + ACCESS_NETWORK_STATE permissions, minSdk 23, targetSdk 34, debug-signed like the
  other apps in this repo

A CI rebuild produces the same app but a different byte hash, because debug signing embeds
timestamps.

## Updating it later

The APK carries a snapshot of the web app. A web-only fix reaches the website immediately; for
the phone app, bump `versionName`/`versionCode` in `android-cure/app/build.gradle` and push, and
the workflow builds and publishes the new APK.

## Data separation

The app keeps its own data: browser storage key `cure.v1`, and in Firestore
`users/{uid}/state/curemeta` + `users/{uid}/state/curec0…N`. Gama (`gmmeta`/`gmcN`) and BHP data
are untouched. Same Firebase project and the same login accounts as the other apps.
