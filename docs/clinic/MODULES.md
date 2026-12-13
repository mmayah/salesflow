# بنية البرنامج — دليل الوحدات (Modules)

البرنامج واحد للعيادة والهوسبيتال. الفرق بينهم إن كل موقع بيشغّل وحدات (modules) مختلفة.
الكور مالوش أي كود خاص بتخصص، وأي وحدة بتسجل نفسها.

```
core/            ← ملك صاحب الكور (لا يعدّله غيره)
  registry.js    ← سجل الوحدات + الأدوار + الصلاحيات + الشاشات
  store.js       ← طبقة البيانات (list/byId/upsert/remove/save/on)
modules/clinic/  ← ملك نسخة العيادة
  index.js       ← تسجيل الوحدة + تاباتها
  reports.js     ← أول شاشة منتقلة (النمط المرجعي)
modules/hospital/ ← ملك نسخة الهوسبيتال (ملفات جديدة، بدون تعديل ملفات العيادة)
drugs-data.js    ← وحدة بيانات الأدوية (مشتركة بين النسختين)
app.js           ← الشاشات اللي لسه ماانتقلتش (بتنقل تدريجياً لوحدات)
```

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
    ],
    screens: {
      admissions: function (arg) { /* ترجع HTML نصي */ }
    }
  });
})(window.ClinicCore);
```

أو شاشة لوحدها بعد التسجيل: `C.addScreen('admissions', fn, 'hospital')`.

## الصلاحيات والأدوار

الصلاحيات مش قائمة ثابتة في الكور — أي وحدة بتوسّعها:

```js
C.registerRole('nursing', { label: 'تمريض', perms: ['queue', 'vitals'] });
C.extendRole('doctor', ['hospital.rounds']);   // إضافة صلاحية لدور موجود
```

- `C.can(role, perm)` هي الفحص الوحيد.
- التابات بتتفلتر أوتوماتيك: `C.tabsFor(role, flags)`.
- أي شاشة لازم تتحقق بنفسها كمان (`if (!U.can('x')) return ...`) عشان اللينك المباشر.

## البيانات

- كل قراءة/كتابة من `C.store` (مش من `db` مباشرة):
  `C.store.list('patients')`, `C.store.byId('appts', id)`, `C.store.upsert('visits', rec)`, `C.store.save()`.
- المجموعات الحالية: `patients, appts, visits, drugs, users, audit`.
- وحدة الهوسبيتال تضيف مجموعاتها بنفسها (مثال: `admissions`, `beds`) عبر نفس الـ store بعد ما تتسجل في `COLLECTIONS` في `core/store.js` — أي تعديل في الكور بيتعمل مرة واحدة وبإعلان.

## أدوات الواجهة

الشاشات بتاخد أدواتها من `C.ui` (مش من داخل `app.js`):
`esc, money, num, q, qa, can, chip, emptyBox, field, input, sheet, closeSheet, collect, toast, dateKey, fmtDay, fmtDayShort, fmtTime, nowISO, uid, gamaMark, logoHTML, beginPrint, audit, me`.

## البناء

`node build.mjs` بيضم الملفات بالترتيب الموجود في `SCRIPTS` (كور ← وحدات ← بيانات ← التطبيق)
في `build/index.html`، وبيعمل نسخة السيرفر في `server/public/`. إضافة ملف وحدة = سطر واحد في اللستة.

## قواعد التعاون

- الكور + `modules/clinic/` ملك صاحب الكور؛ `modules/hospital/` ملك وكيل الهوسبيتال.
- مفيش تعديل متبادل في الملفات. أي احتياج في الكور (صلاحية، مجموعة بيانات، أداة واجهة) بيتطلب مرة واحدة ويتعمل مرة واحدة.
- كل شاشة منتقلة بتتسجل في السجل، وبتتشال من `app.js` في نفس التغيير، مع اختبار بعد كل شاشة.
