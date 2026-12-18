Workflow for GitHub Actions, kept here because the current GitHub token has no `workflow` scope
(it cannot push files under .github/workflows).

To enable CI builds: copy `build-khazna-apk.yml` to `.github/workflows/` from a session with
`workflow` scope (or drag it into .github/workflows on github.com). The workflow builds
`android-khazna` with JDK 17 + Gradle 8.7 and commits the APK to `docs/dl/khazna-vX.apk`.

Until then, the same build runs locally:
    export JAVA_HOME=<jdk17>; export ANDROID_HOME=<sdk with platform 34 + build-tools 34>
    cd android-khazna && gradle assembleDebug testDebugUnitTest
