# YBFI for Android

A small app that opens https://ybfi.vercel.app full screen, in the phone's own browser engine (Chrome, Samsung Internet or Edge). Pages, sign-in, recordings, uploads and downloads are the website's own, so a change to the website appears in the app without a new APK.

The full screen view depends on `public/.well-known/assetlinks.json` in this repository, which names the app and its signing key. If that file or the key changes, the app still opens but shows an address bar.

## Build it

1. Install JDK 17 or newer and the Android SDK, and set `ANDROID_HOME`.
2. Put `keystore.properties` in this folder, with `storeFile`, `storePassword`, `keyAlias` and `keyPassword`. The key is kept outside this repository because the repository is public.
3. Raise `versionCode` and `versionName` in `app/build.gradle.kts`.
4. Run `./gradlew assembleRelease`. The APK is `app/build/outputs/apk/release/app-release.apk`.

An update installs over the old app only if it is signed with the same key.

A new APK is needed only to change the icon, the name, the opening screen or the website address.
