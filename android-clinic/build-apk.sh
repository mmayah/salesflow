#!/usr/bin/env bash
# بناء APK العيادة من غير GitHub Actions.
# المتطلبات: JDK 17 + Android SDK (platforms;android-34, build-tools;34.0.0) + Gradle 8.7
#   export JAVA_HOME=/path/to/jdk-17
#   export ANDROID_SDK_ROOT=/path/to/android-sdk
#   export PATH=$JAVA_HOME/bin:/path/to/gradle-8.7/bin:$PATH
set -e
HERE="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$HERE/.." && pwd)"
VER=$(node -p "require('$REPO/server-clinic/package.json').version")
CODE=$(echo "$VER" | awk -F. '{printf "%d%02d%02d",$1,$2,$3}')
sed -i "s/versionName \"[^\"]*\"/versionName \"$VER\"/" "$HERE/app/build.gradle"
sed -i "s/versionCode [0-9]*/versionCode $CODE/" "$HERE/app/build.gradle"
echo "sdk.dir=$ANDROID_SDK_ROOT" > "$HERE/local.properties"

# البرنامج جوه التطبيق
rm -rf "$HERE/app/src/main/assets/www"
mkdir -p "$HERE/app/src/main/assets/www"
cp -r "$REPO/docs/clinic/." "$HERE/app/src/main/assets/www/"
rm -rf "$HERE/app/src/main/assets/www/server" "$HERE/app/src/main/assets/www/src"
rm -f "$HERE/app/src/main/assets/www/MODULES.md" "$HERE/app/src/main/assets/www/build.mjs"

cd "$HERE"
gradle assembleDebug --no-daemon --console=plain
OUT="$REPO/Clinic-$VER.apk"
cp app/build/outputs/apk/debug/app-debug.apk "$OUT"
echo "✔ $OUT"
