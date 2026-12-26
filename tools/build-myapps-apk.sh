#!/usr/bin/env bash
# ============================================================================
# بناء APK «تطبيقاتي» — المسار الوحيد للبناء.
#
#   tools/build-myapps-apk.sh <versionName> <versionCode>
#
# بيبني من docs/apps (الصفحة + manifest.json) نسخة محفوظة جوّه الـAPK،
# وبيتحقق من الحاجات اللي بتغلط عادة قبل ما يطلع أي ملف.
# ============================================================================
set -euo pipefail

VER="${1:?usage: build-myapps-apk.sh <versionName> <versionCode>}"
CODE="${2:?usage: build-myapps-apk.sh <versionName> <versionCode>}"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
SRC="$REPO/android-myapps/app/src/main"
WORK=/tmp/myapps-build
OUT="$REPO/docs/dl"
PKG=com.mmayah.myapps

die() { echo "FAIL: $*" >&2; exit 1; }

# ---------- ١) أدوات البناء ----------
SDKROOT=${SDKROOT:-/tmp/sdk}
BT="$SDKROOT/android-14"
PLAT="$SDKROOT/android-13/android.jar"
JDK="$SDKROOT/jdk-17.0.12+7/bin"
if [ ! -x "$BT/aapt" ] || [ ! -f "$PLAT" ] || [ ! -x "$JDK/javac" ]; then
  echo "== تنزيل أدوات البناء (مرة واحدة) =="
  mkdir -p "$SDKROOT"; cd "$SDKROOT"
  [ -x "$BT/aapt" ] || { curl -sSLo bt.zip https://dl.google.com/android/repository/build-tools_r34-linux.zip && unzip -q -o bt.zip; }
  [ -f "$PLAT" ] || { curl -sSLo plat.zip https://dl.google.com/android/repository/platform-33_r02.zip && unzip -q -o plat.zip; }
  [ -x "$JDK/javac" ] || { curl -sSLo jdk.tar.gz "https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.12%2B7/OpenJDK17U-jdk_x64_linux_hotspot_17.0.12_7.tar.gz" && tar xzf jdk.tar.gz; }
  cd "$REPO"
fi
[ -x "$BT/aapt" ] || die "aapt مش موجود"
[ -f "$PLAT" ] || die "android.jar مش موجود"
[ -x "$JDK/javac" ] || die "javac مش موجود"

# ---------- ٢) مفتاح التوقيع (بره الريبو — من secrets أو ~/.keys) ----------
KS_ALIAS=myapps
# المفتاح بره الريبو: MYAPPS_KEYSTORE_B64/MYAPPS_KS_PASS، أو MYAPPS_KEYSTORE، أو ~/.keys، أو /workspace/keys
if [ -n "${MYAPPS_KEYSTORE_B64:-}" ]; then
  KEYSTORE=/tmp/myapps-key/myapps.keystore
  mkdir -p "$(dirname "$KEYSTORE")"
  printf '%s' "$MYAPPS_KEYSTORE_B64" | base64 -d > "$KEYSTORE"
  chmod 600 "$KEYSTORE"
else
  KEYSTORE="${MYAPPS_KEYSTORE:-$HOME/.keys/myapps.keystore}"
  [ -f "$KEYSTORE" ] || KEYSTORE=/workspace/keys/myapps.keystore
fi
KS_PASS="${MYAPPS_KS_PASS:-}"
if [ -z "$KS_PASS" ]; then
  PASS_FILE="${MYAPPS_KS_PASS_FILE:-$HOME/.keys/myapps-keystore.pass}"
  [ -f "$PASS_FILE" ] || PASS_FILE=/workspace/keys/myapps-keystore.pass
  [ -f "$PASS_FILE" ] && KS_PASS="$(cat "$PASS_FILE")"
fi
[ -n "$KS_PASS" ] || die "كلمة سر مفتاح التوقيع مش موجودة (MYAPPS_KS_PASS أو ~/.keys/myapps-keystore.pass)"
[ -f "$KEYSTORE" ] || die "مفتاح التوقيع مش موجود: $KEYSTORE (حدّده بـMYAPPS_KEYSTORE أو MYAPPS_KEYSTORE_B64)"
# تحقق من إن المفتاح هو المفتاح الرسمي للتطبيق
EXPECTED_CERT="e27006e8168f8524f36d844ad4369dbe093b43449c779be6b16a959024c8c06e"
GOT=$("$JDK/keytool" -list -v -keystore "$KEYSTORE" -storepass "$KS_PASS" -alias "$KS_ALIAS" 2>/dev/null \
      | grep -oE 'SHA256: [0-9A-F:]+' | head -1 | sed 's/^SHA256: //' | tr 'A-F' 'a-f' | tr -d ':')
[ "$GOT" = "$EXPECTED_CERT" ] || die "المفتاح مش مفتاح تطبيقاتي الرسمي (SHA-256 = $GOT)"

# ---------- ٣) الصفحة + المانيفست ----------
[ -f "$REPO/docs/apps/manifest.json" ] || die "docs/apps/manifest.json مش موجود — شغّل node catalog/build-manifest.mjs الأول"
[ -f "$REPO/docs/apps/index.html" ] || die "docs/apps/index.html مش موجود"

rm -rf "$WORK"; mkdir -p "$WORK/assets" "$WORK/classes" "$WORK/dex"
cp "$REPO/docs/apps/index.html" "$WORK/assets/index.html"
cp "$REPO/docs/apps/manifest.json" "$WORK/assets/manifest.json"

# نسخة أوفلاين: المانيفست مدموج جوّه الصفحة (fetch على file:// مش مسموح)
python3 - "$WORK/assets" <<'PY'
import json, sys, io
a = sys.argv[1]
m = json.load(open(a + '/manifest.json', encoding='utf-8'))
html = open(a + '/index.html', encoding='utf-8').read()
tag = '<script>window.__OFFLINE_MANIFEST__=' + json.dumps(m, ensure_ascii=False, separators=(',', ':')) + ';</script>\n'
i = html.find('<script>')
if i < 0:
    raise SystemExit('index.html فيه <script> مش موجود')
html = html[:i] + tag + html[i:]
open(a + '/index.html', 'w', encoding='utf-8').write(html)
print('offline manifest inline: %d apps, %d bytes' % (len(m.get('apps', [])), len(tag)))
PY

# ---------- ٤) المانيفست + الكود ----------
cp "$SRC/AndroidManifest.xml" "$WORK/AndroidManifest.xml"
sed -i "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$CODE\"/; s/android:versionName=\"[0-9.]*\"/android:versionName=\"$VER\"/" "$WORK/AndroidManifest.xml"
"$JDK/javac" -encoding UTF-8 -source 8 -target 8 -nowarn -bootclasspath "$PLAT" -cp "$PLAT" \
  -d "$WORK/classes" $(find "$SRC/java" -name '*.java') 2>&1 | grep -v 'deprecat\|^Note:\|warning' || true
"$BT/d8" --lib "$PLAT" --min-api 23 --output "$WORK/dex" $(find "$WORK/classes" -name '*.class') >/dev/null
[ -f "$WORK/dex/classes.dex" ] || die "d8 مطلعش classes.dex"

# ---------- ٥) التغليف والتوقيع ----------
cd "$WORK"
"$BT/aapt" package -f -M AndroidManifest.xml -S "$SRC/res" -A assets -I "$PLAT" -F unsigned.apk
zip -q -j unsigned.apk dex/classes.dex
"$BT/zipalign" -f 4 unsigned.apk aligned.apk
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:"$KS_PASS" --ks-key-alias "$KS_ALIAS" \
  --min-sdk-version 23 --out "myapps-v$VER.apk" aligned.apk
"$BT/apksigner" verify "myapps-v$VER.apk" >/dev/null || die "التوقيع مش سليم"

# ---------- ٦) تحقق ----------
LIST=$(unzip -l "myapps-v$VER.apk" | awk '{print $4}')
echo "$LIST" | grep -qx 'assets/index.html' || die "assets/index.html مش في الجذر"
echo "$LIST" | grep -q '^assets/www/' && die "في مجلد assets/www غير متوقع"
echo "$LIST" | grep -qx 'classes.dex' || die "classes.dex مش في الجذر"
echo "$LIST" | grep -qx 'assets/manifest.json' || die "assets/manifest.json مش موجود"
DEXSTR=$(unzip -p "myapps-v$VER.apk" classes.dex | strings | tr '\n' ' ')
case "$DEXSTR" in *android/app/DownloadManager*) ;; *) die "كود DownloadManager مش جوه الـdex" ;; esac
case "$DEXSTR" in *MyAppsBridge*) ;; *) die "جسر الصفحة (MyAppsBridge) مش جوه الـdex" ;; esac
BADGING=$("$BT/aapt" dump badging "myapps-v$VER.apk")
echo "$BADGING" | grep -q "versionName='$VER'" || die "versionName مش مطابق"
echo "$BADGING" | grep -q "package: name='$PKG'" || die "package name غلط"
PERMS=$("$BT/aapt" dump permissions "myapps-v$VER.apk")
echo "$PERMS" | grep -q 'REQUEST_INSTALL_PACKAGES' || die "إذن التثبيت مش موجود"
echo "$PERMS" | grep -q 'WRITE_EXTERNAL_STORAGE' || die "إذن التخزين مش موجود"
echo "$PERMS" | grep -q 'INTERNET' || die "إذن الإنترنت مش موجود"
OFFSTR=$(unzip -p "myapps-v$VER.apk" assets/index.html)
case "$OFFSTR" in *__OFFLINE_MANIFEST__*) ;; *) die "النسخة الأوفلاين مش مدموجة" ;; esac
APPS_IN=$(unzip -p "myapps-v$VER.apk" assets/manifest.json | python3 -c 'import json,sys;print(len(json.load(sys.stdin)["apps"]))')
echo "apps inside APK manifest: $APPS_IN"

# ---------- ٧) النشر ----------
mkdir -p "$OUT"
cp "myapps-v$VER.apk" "$OUT/myapps-v$VER.apk"
SIZE=$(stat -c%s "$OUT/myapps-v$VER.apk")
SHA=$(sha256sum "$OUT/myapps-v$VER.apk" | awk '{print $1}')
CERT=$("$BT/apksigner" verify --print-certs "myapps-v$VER.apk" | grep -o 'SHA-256 digest: [0-9a-f]*' | head -1 | awk '{print $3}')
python3 - "$OUT/myapps-versions.json" "$VER" "$SIZE" "$SHA" "$CERT" "$APPS_IN" <<'PY'
import json, sys, datetime, os
path, ver, size, sha, cert, apps = sys.argv[1:7]
data = {"app": "myapps", "latest": ver, "updated": datetime.datetime.utcnow().replace(microsecond=0).isoformat() + "Z",
        "apk": "https://mmayah.github.io/salesflow/dl/myapps-v%s.apk" % ver,
        "size": int(size), "sha256": sha, "cert_sha256": cert, "apps_in_manifest": int(apps), "versions": []}
if os.path.exists(path):
    try:
        old = json.load(open(path, encoding="utf-8"))
        data["versions"] = [v for v in old.get("versions", []) if str(v.get("version")) != str(ver)]
    except Exception:
        pass
data["versions"].insert(0, {"version": ver, "url": data["apk"], "size": int(size), "sha256": sha,
                            "cert_sha256": cert, "date": data["updated"][:10]})
json.dump(data, open(path, "w", encoding="utf-8"), ensure_ascii=False, indent=2)
print("versions.json:", ver, size, "bytes")
PY
echo "OK: docs/dl/myapps-v$VER.apk  (versionCode $CODE، $SIZE بايت، sha256 $SHA)"
