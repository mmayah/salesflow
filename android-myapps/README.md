# تطبيقاتي — Android APK

غلاف أندرويد لدليل البرامج على `https://mmayah.github.io/salesflow/apps/`.

- الصفحة بتتحمّل من النت في كل فتحة، فالقائمة بتتحدّث لوحدها من غير تحديث التطبيق.
- لو مفيش نت: بيفتح نسخة محفوظة جوّه التطبيق (`assets/index.html` وفيها المانيفست مدموج).
- أي لينك تحميل (APK · EXE · ZIP · PDF) بيتحوّل لـ`DownloadManager`:
  الملف بينزل في `Downloads/تطبيقاتي/`، وبيبان في مدير الملفات، وفيه شريط تقدّم جوّه التطبيق،
  وبعد ما يخلص بيظهر زرار **تثبيت** (بيفتح مثبت أندرويد عن طريق `ApkProvider`).
- لو إذن «تثبيت تطبيقات غير معروفة» مش ممنوح، التطبيق بيشرحها وبيوديك للإعدادات.
- الملفات اللي نزلت قبل كده بيظهر عليها «تم التنزيل» في الصفحة، ومش بتنزل تاني.
- زرار الرجوع: بيتمشى في الصفحات الأول، والضغط مرتين بيخرج.

## البناء

```bash
node catalog/build-manifest.mjs          # يحدّث docs/apps/manifest.json من إصدارات GitHub
tools/build-myapps-apk.sh 1.0.0 100      # النسخة والـversionCode
```

البناء بيستخدم `aapt` + `d8` + `apksigner` (بيحمّل أدوات البناء لوحده لو مش موجودة)
وبيتحقق قبل ما يطلع الملف: مكان `assets/index.html`، وجود `classes.dex`، كود `DownloadManager`
جوه الـdex، اسم الحزمة، رقم النسخة، الأذونات، ودمج المانيفست الأوفلاين.

الناتج: `docs/dl/myapps-v<version>.apk` + `docs/dl/myapps-versions.json` (النسخة والسحبة).

## التوقيع

`myapps.keystore` (alias: `myapps`) موجود في الريبو عشان كل بناء يطلع بنفس التوقيع،
والتحديثات تتركّب فوق بعضها. كلمة السر في `keystore.pass` (أو متغير `MYAPPS_KS_PASS`).
الريبو عام، فالمفتاح دا للتوقيع الشخصي بس — مش للنشر على متجر.

بصمة الشهادة (SHA-256): `BB:BB:33:9A:6B:16:63:15:2A:19:C9:D8:EE:0B:24:E2:61:00:56:B6:05:E9:CC:EB:5C:1A:96:FF:64:41:CB:BA`

## الحزمة

`com.mmayah.myapps` · minSdk 23 · targetSdk 33 · أذونات: INTERNET, ACCESS_NETWORK_STATE,
WRITE_EXTERNAL_STORAGE (حتى 28), REQUEST_INSTALL_PACKAGES.
