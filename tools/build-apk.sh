#!/usr/bin/env bash
# ============================================================================
# بناء APK نجّوم — المسار الوحيد المسموح للبناء.
#
#   tools/build-apk.sh <versionName> <versionCode> [--origin]
#
# الافتراضي: يبني من **شجرة العمل الحالية** (docs/learn) عشان تقدر تبني قبل الـpush.
#   --origin: يبني من origin/main المنشور بدل شجرة العمل.
#
# السكربت بيتحقق من الحاجات اللي كانت بتغلط قبل كده ويفشل لو فيها مشكلة:
#   1) index.html لازم يكون في جذر الـassets (assets/index.html) مش تحت assets/www.
#   2) classes.dex موجود في الجذر.
#   3) content/bundle.js موجود والـAPP_VER جوه الـAPK = رقم النسخة المطلوب.
#   4) التوقيع بمفتاح نجّوم الرسمي (بصمة SHA-256 ثابتة تحت).
# متعملش بناء بأوامر يدوية بمسارات مختلفة — ده اللي خلّى 3.7 يفتح على شاشة فاضية.
# ============================================================================
set -euo pipefail

VER="${1:?usage: build-apk.sh <versionName> <versionCode> [--origin]}"
CODE="${2:?usage: build-apk.sh <versionName> <versionCode> [--origin]}"
SOURCE="worktree"
[ "${3:-}" = "--origin" ] && SOURCE="origin"

REPO="$(cd "$(dirname "$0")/.." && pwd)"
WORK=/tmp/apk-build
OUT="$REPO/docs/dl"
EXPECTED_CERT="1bfdd9a63acc7897324604bac39444cc9f6a71778337320dc441f45e87fe2b8f"  # SHA-256 لمفتاح نجّوم
SITE_URL="https://mmayah.github.io/salesflow/learn"

die() { echo "FAIL: $*" >&2; exit 1; }

# ---------- ١) الأدوات: JDK + Android build-tools + android.jar ----------
SDKROOT=/tmp/sdk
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

# ---------- ٢) مفتاح التوقيع ----------
KEYSTORE="${NOGOOM_KEYSTORE:-$REPO/tools/apk-src/nogoom.keystore}"
[ -f "$KEYSTORE" ] || KEYSTORE="$HOME/.keys/nogoom.keystore"
[ -f "$KEYSTORE" ] || KEYSTORE="/workspace/keys/nogoom.keystore"
KS_ALIAS=nogoom
[ -f "$KEYSTORE" ] || die "مفتاح التوقيع مش موجود: $KEYSTORE"
if [ -n "${NOGOOM_KS_PASS:-}" ]; then
  KS_PASS="$NOGOOM_KS_PASS"
elif [ -f "$HOME/keys/nogoom-keystore.pass" ]; then
  KS_PASS="$(cat "$HOME/keys/nogoom-keystore.pass")"
else
  die "كلمة سر مفتاح التوقيع مش موجودة (NOGOOM_KS_PASS أو ~/keys/nogoom-keystore.pass)"
fi

# ---------- ٣) مصدر الملفات ----------
cd "$REPO"
rm -rf "$WORK"; mkdir -p "$WORK/src" "$WORK/www" "$WORK/classes" "$WORK/dex"
if [ "$SOURCE" = "origin" ]; then
  git fetch -q origin main
  SHA=$(git rev-parse origin/main)
  git archive "$SHA" docs/learn | tar -x -C "$WORK/src"
  cp -r "$WORK/src/docs/learn/." "$WORK/www/"
else
  SHA=$(git rev-parse HEAD 2>/dev/null || echo "no-git")
  cp -r docs/learn/. "$WORK/www/"
fi
A="$WORK/www"
rm -f "$A/README.md" "$A/ASSETS.md"

# ---------- ٤) المحتوى الأوفلاين + رقم الإصدار ----------
python3 - "$A" "$VER" <<'PY'
import json,glob,os,sys,re
a,ver=sys.argv[1],sys.argv[2]
base=a+'/content'; b={}
for f in sorted(glob.glob(base+'/*.json')):
    b[os.path.basename(f)]=json.dumps(json.load(open(f)),ensure_ascii=False,separators=(',',':'))
open(base+'/bundle.js','w').write('window.__CONTENT_BUNDLE='+json.dumps(b,ensure_ascii=False,separators=(',',':'))+';\n')
p=a+'/index.html'; s=open(p).read()
if 'content/bundle.js' not in s:
    s=s.replace('<script src="js/content.js','<script src="content/bundle.js"></script>\n<script src="js/content.js',1)
open(p,'w').write(s)
j=a+'/js/app.js'; t=open(j).read()
t=re.sub(r"var APP_VER = '[0-9.]+';","var APP_VER = '%s';"%ver,t)
row="'<div class=\"prow\"><span class=\"pn\">إصدار التطبيق</span><span class=\"pv\">' + APP_VER + '</span></div>' +"
if 'إصدار التطبيق' not in t:
    old="'<div class=\"prow\"><span class=\"pn\">إصدار المحتوى</span><span class=\"pv\">' + ar(Content.get().version) + '</span></div>' +"
    t=t.replace(old, old+"\n      "+row,1)
open(j,'w').write(t)
print('bundle:',len(b),'files')
PY
[ -f "$A/index.html" ] || die "index.html مش موجود في جذر الملفات"
[ -f "$A/content/bundle.js" ] || die "bundle.js مش موجود"

# ---------- ٥) المانيفست + الكود ----------
cp tools/apk-src/AndroidManifest.xml "$WORK/AndroidManifest.xml"
sed -i "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$CODE\"/; s/android:versionName=\"[0-9.]*\"/android:versionName=\"$VER\"/" "$WORK/AndroidManifest.xml"
"$JDK/javac" -encoding UTF-8 -source 8 -target 8 -nowarn -bootclasspath "$PLAT" -cp "$PLAT" \
  -d "$WORK/classes" $(find tools/apk-src/java -name '*.java') 2>&1 | grep -v 'deprecat\|^Note:' || true
"$BT/d8" --lib "$PLAT" --min-api 21 --output "$WORK/dex" $(find "$WORK/classes" -name '*.class') >/dev/null
[ -f "$WORK/dex/classes.dex" ] || die "d8 مطلعش classes.dex"

# ---------- ٦) التغليف والتوقيع ----------
cd "$WORK"
"$BT/aapt" package -f -M AndroidManifest.xml -S "$REPO/tools/apk-src/res" -A www -I "$PLAT" -F unsigned.apk
zip -q -j unsigned.apk dex/classes.dex
"$BT/zipalign" -f 4 unsigned.apk aligned.apk
"$BT/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:"$KS_PASS" --ks-key-alias "$KS_ALIAS" \
  --min-sdk-version 21 --out "nogoom-v$VER.apk" aligned.apk
"$BT/apksigner" verify "nogoom-v$VER.apk" >/dev/null || die "التوقيع مش سليم"

# ---------- ٧) تحقق صارم من المحتوى جوه الـAPK ----------
LIST=$(unzip -l "nogoom-v$VER.apk" | awk '{print $4}')
echo "$LIST" | grep -qx 'assets/index.html' || die "assets/index.html مش في الجذر (شكل الـassets غلط)"
echo "$LIST" | grep -q '^assets/www/' && die "في مجلد assets/www — لازم محتوى docs/learn يكون في جذر assets"
echo "$LIST" | grep -qx 'classes.dex' || die "classes.dex مش في الجذر"
echo "$LIST" | grep -q '^assets/content/bundle.js$' || die "content/bundle.js مش موجود"
APK_VER=$(unzip -p "nogoom-v$VER.apk" assets/js/app.js | grep -o "APP_VER = '[0-9.]*'" | head -1 | cut -d"'" -f2)
[ "$APK_VER" = "$VER" ] || die "APP_VER جوه الـAPK = $APK_VER مش $VER"
CERT=$("$BT/apksigner" verify --print-certs "nogoom-v$VER.apk" | grep -o 'SHA-256 digest: [0-9a-f]*' | head -1 | awk '{print $3}')
[ "$CERT" = "$EXPECTED_CERT" ] || die "التوقيع مش بمفتاح نجّوم الرسمي (SHA-256 = $CERT)"
BADGING=$("$BT/aapt" dump badging "nogoom-v$VER.apk")
echo "$BADGING" | grep -q "versionName='$VER'" || die "versionName مش مطابق"
echo "$BADGING" | grep -q 'package: name=.com.mmayah.nogoom' || die "package name غلط"
if [ "$SOURCE" = "origin" ]; then
  LIVE_CV=$(curl -s "$SITE_URL/content/index.json?cb=$RANDOM" | python3 -c 'import json,sys;print(json.load(sys.stdin)["contentVersion"])' 2>/dev/null || echo "?")
  APK_CV=$(unzip -p "nogoom-v$VER.apk" assets/content/index.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["contentVersion"])')
  echo "contentVersion apk=$APK_CV live=$LIVE_CV"
fi

# ---------- ٨) النشر في docs/dl ----------
mkdir -p "$OUT"
cp "nogoom-v$VER.apk" "$OUT/nogoom-v$VER.apk"
ls -l "$OUT/nogoom-v$VER.apk"
# ---------- ٩) تحديث ملف الإصدارات اللي التطبيق بيقراه للتحقق من التحديث ----------
python3 - "$OUT/nogoom-versions.json" "$VER" "nogoom-v$VER.apk" "$OUT/nogoom-v$VER.apk" "$EXPECTED_CERT" <<'PYEOF'
import json, os, sys, hashlib, datetime
path, ver, name, apk, cert = sys.argv[1:6]
data = {"app": "nogoom", "latest": ver, "versions": []}
if os.path.exists(path):
    try: data = json.load(open(path, encoding='utf-8'))
    except Exception: pass
data['app'] = 'nogoom'
data['updated'] = datetime.datetime.utcnow().replace(microsecond=0).isoformat() + 'Z'
data['latest'] = ver
h = hashlib.sha256(open(apk, 'rb').read()).hexdigest()
entry = {"version": ver, "file": name, "size": os.path.getsize(apk), "sha256": h,
         "cert_sha256": cert, "min_version": "3.7"}
rows = [r for r in (data.get('versions') or []) if str(r.get('version')) != str(ver)]
rows.insert(0, entry)
data['versions'] = rows[:20]
json.dump(data, open(path, 'w', encoding='utf-8'), ensure_ascii=False, indent=2)
print('versions.json updated:', ver, entry['size'], 'bytes')
PYEOF
echo "OK: docs/dl/nogoom-v$VER.apk (versionCode $CODE، من $SOURCE @ $SHA)"
echo "الخطوة اللي بعدها: رفعه للمستخدم أو نشره، وبعدها اتأكد إن كل الألعاب شغالة."
