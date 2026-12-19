#!/usr/bin/env bash
# يبني APK من النسخة المنشورة فعليًا على الموقع (origin/main:/docs/learn)، مش من نسخة قديمة.
# الاستخدام: tools/build-apk.sh 2.3 14
set -euo pipefail
VER="${1:?usage: build-apk.sh <versionName> <versionCode>}"
CODE="${2:?usage: build-apk.sh <versionName> <versionCode>}"
SITE_URL="https://mmayah.github.io/salesflow/learn"
REPO="$(cd "$(dirname "$0")/.." && pwd)"
WORK=/tmp/apk-build
SDK=/tmp/sdk/android-13
# مفتاح التوقيع جوه الريبو عشان كل بناء جاي يطلع بنفس التوقيع (التحديث يشتغل من غير ما نمسح التطبيق).
# كلمة السر مش في الريبو: بتتقرا من متغير بيئة NOGOOM_KS_PASS أو من ملف بره الريبو.
KEYSTORE="$REPO/tools/apk-src/nogoom.keystore"
KS_ALIAS=nogoom
if [ -n "${NOGOOM_KS_PASS:-}" ]; then
  KS_PASS="$NOGOOM_KS_PASS"
elif [ -f "$HOME/keys/nogoom-keystore.pass" ]; then
  KS_PASS="$(cat "$HOME/keys/nogoom-keystore.pass")"
else
  echo "FAIL: كلمة سر مفتاح التوقيع مش موجودة (NOGOOM_KS_PASS أو ~/keys/nogoom-keystore.pass)"; exit 4
fi

cd "$REPO"
git fetch -q origin main
SHA=$(git rev-parse origin/main)

rm -rf "$WORK"; mkdir -p "$WORK/src"
git archive "$SHA" docs/learn | tar -x -C "$WORK/src"
A="$WORK/src/docs/learn"
rm -f "$A/README.md" "$A/ASSETS.md"

# bundle أوفلاين: كل ملفات المحتوى جوّه التطبيق
python3 - "$A" <<'PY'
import json,glob,os,sys
a=sys.argv[1]; base=a+'/content'; b={}
for f in sorted(glob.glob(base+'/*.json')):
    # كل ملف بيتخزن كنص JSON وبيتفك وقت الحاجة بس (الإقلاع مايتقلش بتحليل 1.3 ميجا)
    b[os.path.basename(f)]=json.dumps(json.load(open(f)),ensure_ascii=False,separators=(',',':'))
open(base+'/bundle.js','w').write('window.__CONTENT_BUNDLE='+json.dumps(b,ensure_ascii=False,separators=(',',':'))+';\n')
print('bundle:',len(b),'files')
PY
python3 - "$A" "$VER" <<'PY'
import sys
a,ver=sys.argv[1],sys.argv[2]
p=a+'/index.html'; s=open(p).read()
if 'content/bundle.js' not in s:
    s=s.replace('<script src="js/content.js','<script src="content/bundle.js"></script>\n<script src="js/content.js',1)
open(p,'w').write(s)
j=a+'/js/app.js'; t=open(j).read()
import re
t=re.sub(r"var APP_VER = '[0-9.]+';","var APP_VER = '%s';"%ver,t)
row="'<div class=\"prow\"><span class=\"pn\">إصدار التطبيق</span><span class=\"pv\">' + APP_VER + '</span></div>' +"
if 'إصدار التطبيق' not in t:
    old="'<div class=\"prow\"><span class=\"pn\">إصدار المحتوى</span><span class=\"pv\">' + ar(Content.get().version) + '</span></div>' +"
    t=t.replace(old, old+"\n      "+row,1)
open(j,'w').write(t)
PY

# المانيفست: نفس المحتوى مع رقم إصدار جديد (المصدر في المستودع، و/tmp احتياطي)
SRC="$REPO/tools/apk-src"
MANIFEST_SRC="$SRC/AndroidManifest.xml"; [ -f "$MANIFEST_SRC" ] || MANIFEST_SRC=/tmp/apk/AndroidManifest.xml
RES_SRC="$SRC/res"; [ -d "$RES_SRC" ] || RES_SRC=/tmp/apk/res
cp "$MANIFEST_SRC" "$WORK/AndroidManifest.xml"
sed -i "s/android:versionCode=\"[0-9]*\"/android:versionCode=\"$CODE\"/; s/android:versionName=\"[0-9.]*\"/android:versionName=\"$VER\"/" "$WORK/AndroidManifest.xml"

# الغلاف (MainActivity) بيتترجم من المصدر كل مرة
JAVA_SRC="$REPO/tools/apk-src/java"; [ -d "$JAVA_SRC" ] || JAVA_SRC=/tmp/apk/java
JDK=/tmp/jdk/bin/javac
DEX=/tmp/apk/dexout/classes.dex
if [ -x "$JDK" ] && [ -f "$JAVA_SRC/com/mmayah/nogoom/MainActivity.java" ]; then
  rm -rf "$WORK/classes" "$WORK/dex"; mkdir -p "$WORK/classes" "$WORK/dex"
  "$JDK" -encoding UTF-8 -source 8 -target 8 -nowarn -bootclasspath "$SDK/android.jar" -cp "$SDK/android.jar" -d "$WORK/classes" $(find "$JAVA_SRC" -name '*.java')
  "$SDK/d8" --lib "$SDK/android.jar" --min-api 21 --output "$WORK/dex" $(find "$WORK/classes" -name '*.class')
  DEX="$WORK/dex/classes.dex"
else
  echo "WARN: javac غير متاح — هستخدم dex قديم"
fi

cd "$WORK"
"$SDK/aapt" package -f -M AndroidManifest.xml -S "$RES_SRC" -A "$A" -I "$SDK/android.jar" -F unsigned.apk
zip -q -j unsigned.apk "$DEX"
"$SDK/zipalign" -f 4 unsigned.apk aligned.apk
"$SDK/apksigner" sign --ks "$KEYSTORE" --ks-pass pass:"$KS_PASS" --ks-key-alias "$KS_ALIAS" --min-sdk-version 21 --out "nogoom-v$VER.apk" aligned.apk
"$SDK/apksigner" verify "nogoom-v$VER.apk"

# التحقق: جوّه الـAPK لازم يطابق اللي على الموقع
echo "--- verify ---"
APK_CV=$(unzip -p "nogoom-v$VER.apk" assets/content/index.json | python3 -c 'import json,sys;print(json.load(sys.stdin)["contentVersion"])')
LIVE_CV=$(curl -s "$SITE_URL/content/index.json?cb=$RANDOM" | python3 -c 'import json,sys;print(json.load(sys.stdin)["contentVersion"])')
APK_V=$(unzip -p "nogoom-v$VER.apk" assets/index.html | grep -o '?v=[0-9]*' | head -1 | cut -d= -f2)
LIVE_V=$(curl -s "$SITE_URL/sw.js?cb=$RANDOM" | grep -o "nogoom-v[0-9]*" | head -1 | sed "s/^nogoom-v//")
echo "contentVersion apk=$APK_CV live=$LIVE_CV | assets v=$APK_V live sw v=$LIVE_V"
[ "$APK_CV" = "$LIVE_CV" ] || { echo "FAIL: APK content != live content"; exit 2; }
[ "$APK_V" = "$LIVE_V" ] || { echo "FAIL: APK asset version != live sw version"; exit 3; }
mkdir -p "$REPO/docs/dl"
cp "nogoom-v$VER.apk" "$REPO/docs/dl/nogoom-v$VER.apk"
ls -l "$REPO/docs/dl/nogoom-v$VER.apk"
echo "OK: docs/dl/nogoom-v$VER.apk (built from $SHA)"
