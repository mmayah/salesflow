# ElNahas — عميل ويندوز (WebView2)

واجهة البرنامج على ويندوز: نافذة WebView2 بتفتح عنوان السيرفر، وبتشغّل السيرفر المخفي لو مش شغال.

البناء (ويندوز أو dotnet SDK):
    dotnet build -c Release
الناتج: bin/Release/net48/ElNahas.exe + dlls بتاعة WebView2 — بينسخوا في client/ جوه مجلد بناء المثبّت.

ملاحظات:
- الاسم على القرص إنجليزي، والعربي جوه البرنامج بس.
- EnsureServer: بيشغّل ElNahas-Server.exe --no-open --service مخفي ويستنى ٢٥ ثانية.
- لو السيرفر مقدرش يقوم، بيقرا data/last-error.txt ويعرض السبب الحقيقي للمستخدم.
