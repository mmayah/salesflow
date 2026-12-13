# بنية البرنامج — دليل الوحدات (Modules)

البرنامج واحد للعيادة والهوسبيتال. الفرق إن كل موقع بيشغّل وحدات (modules) مختلفة.
الكور مالوش أي كود خاص بتخصص، وأي وحدة بتسجل نفسها.

```
core/                 ← ملك صاحب الكور (لا يعدّله غيره)
  registry.js         ← سجل الوحدات + الأدوار + الصلاحيات + الشاشات + الأكشنز + الجسر
  store.js            ← طبقة البيانات (list/byId/upsert/remove/save/on)
modules/clinic/       ← ملك نسخة العيادة
  index.js            ← تسجيل الوحدة + تاباتها وصلاحياتها
  reports.js          ← شاشة التقارير
  drugs.js            ← شاشة الأدوية
  patients.js         ← المرضى + الملف الطبي + المرفقات (أشعة/تحاليل) + متابعة
  queue.js            ← الدور + الاستقبال (دور جديد/تحصيل) + بدء الزيارة
  booking.js          ← الحجز
  visit.js            ← زيارة الدكتور + الروشتة + طباعة الروشتة/التذكرة/الإيصال
  settings.js         ← شاشة الإعدادات
modules/hospital/     ← ملك نسخة الهوسبيتال (ملفات جديدة، بدون تعديل ملفات العيادة)
drugs-data.js         ← بيانات الأدوية (مشتركة بين النسختين)
src/                  ← كود التطبيق الأساسي + ملفات البناء (app.js, app.css, fonts.css, index.html)
```

## اللي لسه في `src/app.js` (المشترك بين كل الوحدات)

الهيلبرز والواجهة (`esc`, `q`, `field`, `input`, `sheet`, `toast`, `uiConfirm`, `uiAlert`)، التخزين
(`db`, `save`, `load`)، خزنة الملف الطبي المشفّرة، المستخدمين والأدوار والجلسة وسجل التدقيق،
الشكل والثيمات، الراوتر (`go`, `render`)، الطباعة (`beginPrint`, `printFoot`, `pageCSS`)،
مزامنة سيرفر العيادة (`srvPull`, `srvPush`)، مرفقات IndexedDB، النسخ الاحتياطي، و`boot`.

## تسجيل وحدة جديدة

```js
(function (C) {
  C.registerModule({
    id: 'hospital',
    label: 'الهوسبيتال',
    edition: 'hospital',
    enabledByDefault: false,          // بتتفعّل من الإعدادات › وحدات البرنامج
    tabs: [
      { id: 'admissions', label: 'التنويم', perm: 'admissions', order: 1, icon: '<svg …/>' }
    ]
  });

  C.addScreen('admissions', function () { return '<div class="page">…</div>'; }, 'hospital');
})(window.ClinicCore);
```

## الـ API اللي الكور بيوفره للوحدات

| الدالة | بتعمل إيه |
| --- | --- |
| `C.registerModule({id,label,edition,enabledByDefault,tabs,screens})` | تسجيل وحدة بتاباتها وشاشاتها |
| `C.registerRole(key,{label,perms})` / `C.extendRole(key,perms)` | دور جديد أو صلاحيات إضافية لدور موجود (تمريض، صيدلية، محاسبة…) من غير تعديل الكور |
| `C.addScreen(name, fn, moduleId, {after})` | تسجيل شاشة؛ `after(arg)` بتتنفذ بعد الرسم (زي تحميل المرفقات) |
| `C.addActions({ 'act-name': async (el, id) => {} })` | أكشنز الأزرار `data-act` — التطبيق بيدوّر في الوحدات الأول |
| `C.addInput(id, fn)` | معالج `input` لعنصر بمعرّف معيّن (زي خانة البحث) |
| `C.provide(name, fn)` / `C.api.name` | دالة بتتشارك بين وحدتين |
| `C.bridge()` | جسر للوصول لكل حاجة في `app.js` (`const A = C.bridge()` ثم `A.db`, `A.save()`, `A.toast()`…) |
| `C.store` | طبقة البيانات (`list/byId/upsert/remove/save/on`) |

كل دالة في `app.js` متاحة للوحدات عن طريق الجسر: `A.<اسم الدالة>`. الحالة المتغيّرة
(`db`, `draft`, `pSearch`, `dSearch`, `dSpec`, `SESSION`…) ليها getter/setter على نفس الجسر،
فالقراءة والكتابة بتوصل للقيمة الحقيقية مش لنسخة.

## البناء

```bash
node build.mjs      # بيقرا src/ + core/ + modules/ ويكتب build/index.html و server/public/index.html
```

الملفات اللي بتتجمّع بالترتيب ده: `core/registry.js` ← `core/store.js` ← ملفات `modules/clinic/*` ←
`drugs-data.js` ← `src/app.js`. أي ملف جديد لازم يتضاف في `SCRIPTS` جوه `build.mjs`.
