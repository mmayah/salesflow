/* فحص 0.36.188: المثبّت — ترميز عربي سليم لـPowerShell · رفع الصلاحيات · انتظار السيرفر · نافذة ظاهرة · تشخيص */
import fs from 'node:fs';import path from 'node:path';import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const SRC='/tmp/repo/server-nahhas';
const setup=require(path.join(SRC,'setup.js'));
const code=fs.readFileSync(path.join(SRC,'setup.js'),'utf8');
let pass=0,fail=0;const ok=(c,m)=>{if(c){pass++;console.log('✔ '+m)}else{fail++;console.log('✖ '+m)}};

/* ١) الترميز: أي نص عربي بيروح لـPowerShell ويرجع زي ما هو */
const ar='C:\\ProgramData\\Microsoft\\Windows\\Start Menu\\Programs\\برنامج المستشفى\\برنامج المستشفى.lnk';
const b64=setup.psEncoded('Mk "'+ar+'"');
const back=Buffer.from(b64,'base64').toString('utf16le');
ok(back.indexOf(ar)>=0,'(١) المسار العربي بيرجع سليم من ترميز PowerShell ('+(back.indexOf(ar)>=0?'مطابق':'مختلف')+')');
ok(/^[A-Za-z0-9+/=]+$/.test(b64),'(١) الترميز base64 صالح');
ok(code.indexOf("'-EncodedCommand'")>=0,'(١) PowerShell بيتنادى بـ-EncodedCommand مش -Command');

/* ٢) رفع الصلاحيات */
ok(/function isElevated/.test(code)&&/net.*session/s.test(code),'(٢) فيه فحص صلاحيات (net session)');
ok(/function elevateSelf/.test(code)&&/Start-Process.*-Verb RunAs/s.test(code),'(٢) فيه إعادة تشغيل بطلب موافقة إدارية');
ok(/التثبيت محتاج موافقة إدارية/.test(code),'(٢) رسالة واضحة للمستخدم قبل طلب الموافقة');

/* ٣) انتظار السيرفر وقراءة البورت الفعلي */
ok(/waitServer\(PORT, PORT, 30000\)/.test(code),'(٣) المثبّت بيستنى /api/hello على البورت 8080 بس (٣٠ ثانية) — مفيش تدوير على بورتات');
ok(/server-url\.json/.test(code),'(٣) بيكتب البورت الفعلي في data/server-url.json');
ok(/clientDir, 'server-url\.txt'/.test(code),'(٣) بيكتب عنوان العميل بالبورت الصح');

/* ٤-ز) 0.36.188n: التشغيل التلقائي — مهمة ONLOGON بحساب المستخدم + تحقق + بديل Startup */
ok(/wintask\.js/.test(code) && /\/Create', '\/TN', winTask\.TASK, '\/XML'/.test(code), '(٤-ز) المهمة بتتعمل من XML (wintask) بحساب المستخدم');
ok(/run-hidden\.vbs/.test(code), '(٤-ز) المهمة بتشغّل run-hidden.vbs (مفيش نافذة)');
ok(!/'\/RU', 'SYSTEM'/.test(code), '(٤-ز) مفيش SYSTEM في إنشاء المهمة (DPAPI)');
ok(/task ok: ' \+ winTask\.TASK/.test(code) && /task FAILED:/.test(code), '(٤-ز) اللوج بيقول task ok/task FAILED');
ok(/startup ok:/.test(code) && /Start Menu', 'Programs', 'Startup'/.test(code), '(٤-ز) فيه اختصار Startup بديل تلقائي');
ok(/shortcutVbs\(\[\{ lnk: startupLnk/.test(code), '(٤-ز) الاختصار البديل بيتعمل بنفس طريقة VBS');

/* ٤) نافذة ظاهرة + تشخيص عند الفشل */
/* 0.36.188h: بقى spawn مباشر من غير cmd/start — ده اللي كان بيطلع Windows cannot find 'Server\' */
ok(/launchDetached\(srvExe, \['--no-open', '--service'\], TARGET/.test(code), '(٤) السيرفر بيتشغل بنافذة كونسول خاصة (spawn مباشر)');
ok(!/'cmd'\s*,/.test(code), '(٤) مفيش أي تشغيل عبر cmd في المثبّت');
ok(/windowsHide: o.hidden === true/.test(code) && /detached: true/.test(code), '(٤) التشغيل detached بكونسول ظاهر');
ok(/آخر ٢٠ سطر من سجل السيرفر/.test(code),'(٤) لو مردش بيعرض آخر ٢٠ سطر من السجل');
/* 0.36.188j: نهاية واضحة — ٣ سطور للنجاح، وسبب + مسار السجل للفشل، واستنى Enter في الحالتين */
ok(/================= تم التثبيت =================/.test(code), '(٤) سطر «تم التثبيت» واضح');
ok(/البرنامج: ' \+ \(fs.existsSync\(clientExe\)/.test(code), '(٤) سطر مسار البرنامج');
ok(/الاختصار: ElNahas Hospital على الديسكتوب/.test(code), '(٤) سطر الاختصار');
ok(/async function finishFail/.test(code) && /finishFail\(3,/.test(code), '(٤) الفشل بيمر على finishFail');
ok(/finishFail[\s\S]{0,200}holdWindow\(\)/.test(code), '(٤) الفشل بيستنى Enter');
ok(/تم التثبيت[\s\S]{0,400}await holdWindow\(\)/.test(code), '(٤) النجاح بيستنى Enter');
ok(/uncaughtException/.test(code) && /unhandledRejection/.test(code), '(٤) الأعطال غير المتوقعة بتتسجل وبتستنى');
ok(/start\.cmd/.test(code),'(٤) أدوات التشخيص (start.cmd) بتتنسخ مع التثبيت');

/* ٥) الفايروول مدى مش بورت واحد */
ok(/\$\{PORT\}-\$\{PORT \+ 10\}/.test(code),'(٥) قاعدة الفايروول بتغطي البورت (المدى للتوافق مع نسخ قديمة)');
ok(/Get-CimInstance Win32_Service/.test(code) && /sc\.exe delete/.test(code),'(٥) التنضيف بيشيل خدمة ويندوز قديمة (stop + delete) قبل النسخ');
ok(/Get-NetTCPConnection -LocalPort/.test(code) && /Stop-Process/.test(code),'(٥) التنضيف بيقفل اللي واخد البورت بالـPID مهما كان اسمه');
ok(/SERVER EXE INCOMPLETE/.test(code) && /finishFail\(4/.test(code),'(٥) لو ملف السيرفر ما اتنسخش كامل التثبيت بيفشل بصوت عالي بدل ما يقول تم');

/* ٦) السيرفر نفسه: بيكتب البورت + بيسأل «إنت مين» + حماية من الرد المكرر */
const srv=fs.readFileSync(path.join(SRC,'server.js'),'utf8');
ok(/server-url\.json/.test(srv)&&/function sameProductOn/.test(srv),'(٦) السيرفر بيسأل البورت «إنت مين» قبل ما يزوّد');
ok(/let done = false;/.test(srv),'(٦) رد الفحص مرة واحدة بس (كان بيعمل ERR_SERVER_ALREADY_LISTEN)');
ok(/FATAL uncaught/.test(srv),'(٦) أي خطأ قاتل بيتكتب في السجل');

console.log('\n===== فحص المثبّت 0.36.188: '+pass+' نجح · '+fail+' فشل =====');
process.exit(fail?1:0);
