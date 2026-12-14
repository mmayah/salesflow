/* ============================================================
   وحدة العيادة — شاشة الإعدادات
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

const SECTIONS = [
  { k: 'facility', ic: 'id', t: 'المنشأة والهوية', d: 'اسم المكان، الطبيب، نوع المكان، معالج الإعداد' },
  { k: 'doctors', ic: 'users', t: 'الدكاترة والمستخدمين', d: 'الحسابات، التخصصات، الصلاحيات، بيانات الطبيب' },
  { k: 'lists', ic: 'list', t: 'الأدوية والقوائم', d: 'تخصص العيادة، قوائم الشكوى والتشخيص' },
  { k: 'money', ic: 'money', t: 'الأسعار والتأمين', d: 'سعر الكشف، الاستشارة، الازدحام، شركات التأمين' },
  { k: 'print', ic: 'print', t: 'الطباعة والمظهر', d: 'اللوجو والختم، مقاس الإيصال، الألوان والخط' },
  { k: 'backup', ic: 'cloud', t: 'النسخ والمزامنة', d: 'سيرفر العيادة، التخزين، النسخ الاحتياطي' },
  { k: 'dev', ic: 'code', t: 'المطور والبرنامج', d: 'بيانات المطوّر، الوحدات، عن البرنامج' }
];
let setQ = '';

function viewSettings(sec) {
  if (!sec) {
    const tiles = SECTIONS.filter(function (x) { return !setQ || (x.t + ' ' + x.d).indexOf(setQ) >= 0; });
    return '<div class="page">' +
      '<div class="page-head"><h1>الإعدادات</h1></div>' +
      '<div class="search"><input id="setSearch" type="search" placeholder="ابحث في الإعدادات…" value="' + A.esc(setQ) + '"></div>' +
      '<div class="set-grid">' + tiles.map(function (x) {
        return '<button class="set-tile" data-act="set-open" data-id="' + x.k + '">' +
          '<span class="set-ic">' + A.ico(x.ic) + '</span>' +
          '<b>' + A.esc(x.t) + '</b><span class="set-d">' + A.esc(x.d) + '</span></button>';
      }).join('') + (tiles.length ? '' : '<div class="muted" style="padding:14px;text-align:center">مفيش قسم بالاسم ده</div>') +
      '</div></div>';
  }
  const meta = SECTIONS.find(function (x) { return x.k === sec; }) || SECTIONS[0];
  const body = settingsBody()
    .replace('<div class="page-head"><h1>الإعدادات</h1></div>', '')
    .replace(/^<div class="page">/, '');
  return '<div class="page sec-view sec-' + meta.k + '">' +
    '<div class="page-head"><button class="btn ghost sm" data-act="back">‹ الإعدادات</button><h1>' + A.esc(meta.t) + '</h1></div>' +
    '<div>' + body + '</div>';
}

function settingsBody() {
  const c = A.db.clinic, s = A.db.settings;
  return '<div class="page">' +
    '<div class="page-head"><h1>الإعدادات</h1></div>' +
    '<div class="card" data-sec="doctors">' +
    '<h3>' + A.ico('users') + 'المستخدمين والصلاحيات</h3>' +
    '<p class="hint">كل مستخدم له دور: <b>مدير</b> (كل حاجة) · <b>استقبال</b> (الدور والحجز والمرضى والفلوس — بدون أي بيانات طبية) · <b>دكتور</b> (الدور والمرضى والروشتة). اضغط على أي مستخدم لتعديله.</p>' +
    A.db.users.map(function (u) {
      return '<div class="r-row" data-act="edit-user" data-id="' + u.id + '" style="cursor:pointer"><span>' + A.esc(u.name) +
        (u.active === false ? ' <span class="chip">موقوف</span>' : '') +
        '<div class="muted" style="font-size:12px">' + (A.ROLE_LABEL[u.role] || '') + '</div></span><b style="font-size:12px">تعديل</b></div>';
    }).join('') +
    '<div class="quick"><button class="btn ghost" data-act="new-user">＋ مستخدم جديد</button>' +
    '<button class="btn ghost" data-act="open-audit">سجل التدقيق</button></div>' +
    '<button class="btn danger sm" data-act="logout">خروج من الحساب (' + A.esc((A.me() || {}).name || '') + ')</button>' +
    '</div>' +
    '<div class="card" data-sec="print">' +
    '<h3>' + A.ico('spark') + 'الشكل والمظهر</h3>' +
    '<div class="field"><span>لون البرنامج (ثيم)</span><div class="swatches">' +
    Object.keys(A.THEMES).map(function (k) {
      const th = A.THEMES[k], p = (s.theme === 'dark' ? th.D : th.L);
      return '<button class="swatch ' + ((s.accent || 'royal') === k ? 'on' : '') + '" data-act="set-theme2" data-theme="' + k +
        '" title="' + A.esc(th.label) + '" aria-label="' + A.esc(th.label) + '" style="background:linear-gradient(135deg,' + p.g1 + ',' + p.g2 + ')"></button>';
    }).join('') +
    '</div><div class="muted" style="font-size:12px">' + A.esc((A.THEMES[s.accent || 'royal'] || A.THEMES.royal).desc) + '</div></div>' +
    '<div class="seg">' +
    '<button class="seg-btn ' + ((s.theme || 'light') === 'light' ? 'on' : '') + '" data-act="set-theme" data-theme="light">نهاري</button>' +
    '<button class="seg-btn ' + (s.theme === 'dark' ? 'on' : '') + '" data-act="set-theme" data-theme="dark">ليلي</button>' +
    '</div>' +
    '<div class="field"><span>حجم الخط</span><div class="seg">' +
    [[0.9, 'صغير'], [1, 'عادي'], [1.12, 'كبير'], [1.25, 'أكبر']].map(function (o) {
      return '<button class="seg-btn ' + (Number(s.fontScale || 1) === o[0] ? 'on' : '') + '" data-act="set-font" data-scale="' + o[0] + '">' + o[1] + '</button>';
    }).join('') +
    '</div></div>' +
    '<div class="field"><span>نوع الخط</span><div class="seg">' +
    Object.keys(A.FONTS).map(function (k) {
      return '<button class="seg-btn ' + ((s.fontFamily || 'system') === k ? 'on' : '') + '" data-act="set-font-family" data-font="' + k + '" style="font-family:' + A.FONTS[k].stack + ';font-weight:' + A.FONTS[k].weight + '">' + A.FONTS[k].label + '</button>';
    }).join('') +
    '</div></div>' +
    '<div class="field"><span>لوجو العيادة (بيظهر في الرئيسية وفي كل المطبوعات)</span>' +
    '<div class="logo-row">' +
    (A.db.clinic.logo ? '<img class="logo-prev" src="' + A.db.clinic.logo + '" alt="لوجو">' : '<div class="logo-empty">مفيش لوجو</div>') +
    '<div class="logo-btns"><button class="btn ghost sm" data-act="pick-logo">' + (A.db.clinic.logo ? 'تغيير اللوجو' : 'رفع لوجو') + '</button>' +
    (A.db.clinic.logo ? '<button class="btn danger sm" data-act="del-logo">مسح</button>' : '') + '</div>' +
    '</div>' +
    '<input type="file" id="logoFile" accept="image/*" hidden>' +
    '</div>' +
    '<div class="field"><span>ختم العيادة (بيظهر في الروشتة والتقرير الطبي والإيصال)</span>' +
    '<div class="logo-row">' +
    (A.db.clinic.stamp ? '<img class="logo-prev" src="' + A.db.clinic.stamp + '" alt="ختم">' : '<div class="logo-empty">مفيش ختم</div>') +
    '<div class="logo-btns"><button class="btn ghost sm" data-act="pick-stamp">' + (A.db.clinic.stamp ? 'تغيير الختم' : 'رفع الختم') + '</button>' +
    (A.db.clinic.stamp ? '<button class="btn danger sm" data-act="del-stamp">مسح</button>' : '') + '</div>' +
    '</div>' +
    '<input type="file" id="stampFile" accept="image/*" hidden>' +
    '</div>' +
    '</div>' +
    '<div class="card" data-sec="facility">' +
    '<h3>' + A.ico('id') + 'بيانات العيادة</h3>' +
    '<div class="grid2">' +
    A.field('اسم العيادة', A.input('name', c.name)) +
    A.field('اسم الطبيب', A.input('doctor', c.doctor)) +
    A.field('التخصص', A.input('spec', c.spec, 'placeholder="مثال: أخصائي عظام"')) +
    A.field('تليفون العيادة', A.input('phone', c.phone, 'inputmode="tel"')) +
    '</div>' +
    A.field('العنوان', A.input('address', c.address)) +
    A.field('سطر أسفل الروشتة', A.input('footer', c.footer, 'placeholder="مثال: العيادة مفتوحة يوميًا من 5 لـ 10 م"')) +
    A.field('نوع المكان', A.select('placeType',
      [{ v: 'clinic', t: 'عيادة فردية — اسم الدكتور بس' }, { v: 'polyclinic', t: 'بولي كلينك — اسم البولي كلينك + اسم الدكتور' },
       { v: 'dispensary', t: 'مستوصف خيري — اسم المستوصف' }], s.placeType || 'clinic'), 'بيغيّر هوية الروشتة والتقرير') +
    (s.placeType === 'polyclinic' ? A.field('بولي كلينك (أكتر من دكتور)', '<label class="sw-row"><input type="checkbox" data-f="polyclinic"' + (s.polyclinic ? ' checked' : '') + '><span>مفعّل — كل دكتور ليه دوره وحساباته</span></label>') : '') +
    '<button class="btn primary block" data-act="save-settings">حفظ</button>' +
    '</div>' +

    '<div class="card" data-sec="money">' +
    '<h3>' + A.ico('money') + 'الأسعار والاستشارة</h3>' +
    '<div class="grid2">' +
    A.field('قيمة الكشف', A.input('fee', s.fee, 'inputmode="decimal"')) +
    A.field('العملة', A.input('currency', s.currency)) +
    A.field('قيمة الاستشارة', A.input('consultFee', s.consultFee || s.fee, 'inputmode="decimal"'), 'فاضي أو صفر = نفس الكشف') +
    A.field('مدة المتابعة (أيام)', A.input('consultDays', s.consultDays || 7, 'inputmode="numeric"')) +
    '</div>' +
    '<div class="grid2">' +
    A.field('تنبيه الازدحام عند (عدد)', A.input('crowdN', s.crowdN || 8, 'inputmode="numeric"')) +
    A.field('أو انتظار أطول من (دقيقة)', A.input('crowdMin', s.crowdMin || 45, 'inputmode="numeric"')) +
    '</div>' +
    A.field('تنبيه ازدحام الدور', '<label class="sw-row"><input type="checkbox" data-f="crowdOn"' + (s.crowdOn === false ? '' : ' checked') + '><span>مفعّل — كارت تنبيه في شاشة الدور</span></label>') +
    A.field('إرسال الروشتة واتساب', '<label class="sw-row"><input type="checkbox" data-f="waOn"' + (s.waOn === false ? '' : ' checked') + '><span>مفعّل — رسالة جاهزة على رقم المريض</span></label>') +
    '<button class="btn primary block" data-act="save-settings">حفظ</button>' +
    '</div>' +

    '<div class="card" data-sec="money">' +
    '<h3>' + A.ico('shield') + 'شركات التأمين المتعاقدة</h3>' +
    A.field('الشركات والنسب', insurersHTML(), 'نسبة التغطية وسعر الكشف التعاقدي لكل شركة') +
    '</div>' +

    '<div class="card" data-sec="lists">' +
    '<h3>' + A.ico('list') + 'الأدوية والقوائم الجاهزة</h3>' +
    A.field('تخصص العيادة (فلترة الأدوية)', A.select('drugSpec',
      [{ v: '', t: 'كل التخصصات' }].concat((A.SPECIALTIES || []).map(function (x) { return { v: x, t: x }; })),
      s.drugSpec || ''), 'قائمة الروشتة هتعرض أدوية التخصص ده بس') +
    A.field('قوائم الشكوى والتشخيص', tplManageHTML(), 'بتظهر للدكتور كأزرار جاهزة — التخصص: ' + A.tplSpec()) +
    '<button class="btn primary block" data-act="save-settings">حفظ</button>' +
    '</div>' +

    '<div class="card" data-sec="facility">' +
    '<h3>' + A.ico('spark') + 'معالج الإعداد</h3>' +
    A.field('إعادة الإعداد', '<button class="btn ghost block" data-act="open-wizard">افتح معالج الإعداد</button>', 'تغيّر نوع المكان أو الاسم أو الدكاترة من غير ما تفقد بيانات') +
    '</div>' +
    '<div class="card" data-sec="print">' +
    '<h3>' + A.ico('print') + 'مقاس الإيصال</h3>' +
    '<div class="seg">' +
    '<button class="seg-btn ' + (A.paperMode() === 'a4' ? 'on' : '') + '" data-act="set-paper" data-paper="a4">A4 (افتراضي)</button>' +
    '<button class="seg-btn ' + (A.paperMode() === '80mm' ? 'on' : '') + '" data-act="set-paper" data-paper="80mm">حراري ٨٠ مم</button>' +
    '</div>' +
    '<p class="hint">ده بيخص الإيصال بس. الروشتة والملف الطبي والتقارير وتذكرة الدور بيطلعوا دايمًا على A4. وتقدر كمان تختار المقاس وقت الطباعة نفسها من زرار «إيصال».</p>' +
    '<div class="quick"><button class="btn ghost" data-act="print-report">معاينة طباعة التقرير</button></div>' +
    '</div>' +
    '<div class="card" data-sec="dev">' +
    '<h3>' + A.ico('code') + 'بيانات المطوّر</h3>' +
    '<div class="grid2">' +
    A.field('الاسم', A.input('devName', s.devName || 'GAMA SOLUTIONS')) +
    A.field('التليفون', A.input('devPhone', s.devPhone || '01023909945', 'inputmode="tel"')) +
    '</div>' +
    '<button class="btn ghost block" data-act="save-dev">حفظ بيانات المطوّر</button>' +
    '</div>' +
    '<div class="card" data-sec="dev">' +
    '<h3>' + A.ico('list') + 'وحدات البرنامج</h3>' +
    Object.keys(A.REG.modules).map(function (id) {
      const m = A.REG.modules[id], on = A.REG.isEnabled(id, s.modules || {});
      return '<div class="r-row"><span>' + A.esc(m.label) + '<div class="muted" style="font-size:11.5px">' + A.esc(m.edition) + '</div></span>' +
        '<button class="btn ghost sm" data-act="toggle-module" data-id="' + id + '">' + (on ? 'مفعّلة ✓' : 'مقفولة') + '</button></div>';
    }).join('') +
    '<p class="hint">نسخة العيادة بتشغّل وحدة العيادة بس. وحدات الهوسبيتال بتتضاف هنا وتشتغل بنفس البرنامج ونفس السيرفر.</p>' +
    '</div>' +
    '<div class="card" data-sec="doctors">' +
    '<h3>' + A.ico('patients') + 'بيانات الطبيب (بتظهر في الروشتة)</h3>' +
    A.doctorsCard() +
    '</div><div class="card" data-sec="backup">' +
    '<h3>' + A.ico('cloud') + 'سيرفر العيادة</h3>' +
    A.srvCard() +
    A.diagCard() +
    '</div>' +
    A.emailCardHTML() +
    '<div class="card" data-sec="backup">' +
    '<h3>' + A.ico('shield') + 'استرجاع من نسخة</h3>' +
    '<p class="hint" style="margin-top:0">بتختار ملف النسخة (اللي نزّلته من البرنامج أو اللي وصلك على الإيميل) والبرنامج بياخد نسخة من الوضع الحالي الأول، وبعدها بيرجّع البيانات.</p>' +
    '<div class="quick">' +
    '<button class="btn primary" data-act="pick-import">استرجع من ملف على الجهاز</button>' +
    '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
    '</div>' +
    '<div class="muted" style="font-size:11.5px;margin-top:6px">نسخ السيرفر التلقائية موجودة في كارت «سيرفر العيادة» فوق.</div>' +
    '</div>' +
    '<div class="card" data-sec="backup">' +
    '<h3>' + A.ico('cloud') + 'مساحة التخزين</h3>' +
    '<div id="storageBox"></div>' +
    '</div>' +
    '<div class="card" data-sec="backup">' +
    '<h3>' + A.ico('shield') + 'النسخ الاحتياطي</h3>' +
    '<p class="hint">البيانات محفوظة على الجهاز ده بس. نزّل نسخة احتياطية كل فترة، أو استوردها على جهاز تاني (الموبايل، التابلت، الكمبيوتر).</p>' +
    '<div class="quick">' +
    '<button class="btn ghost" data-act="export">تنزيل نسخة احتياطية</button>' +
    '<button class="btn ghost" data-act="import">استيراد نسخة</button>' +
    '</div>' +
    '<input type="file" id="importFile" accept="application/json,.json" hidden>' +
    '<div class="muted-count">آخر حفظ: ' + A.esc(new Date().toLocaleString('ar-EG')) + ' · ' + A.db.patients.length + ' مريض · ' + A.db.visits.length + ' زيارة</div>' +
    '</div>' +
    '<div class="card" data-sec="dev">' +
    '<h3>' + A.ico('spark') + 'عن البرنامج</h3>' +
    A.field('تحديث النسخة', '<button class="btn ghost block" data-act="hard-reload">امسح الكاش وحدّث النسخة</button>', 'لو اللينك فتح على نسخة قديمة') +
    '<p class="hint">نظام إدارة العيادة — نسخة 0.4. شغال أوفلاين بالكامل على الجهاز. المزامنة بين أجهزة العيادة في النسخة اللي بعدها.</p>' +
    '<div class="brand-box">' + A.gamaMark('gama-lg') +
    '<div class="brand-name">' + A.esc(s.devName || 'GAMA SOLUTIONS') + '</div>' +
    '<div class="brand-sub">تطوير وتشغيل أنظمة إدارة — ' + A.esc(s.devPhone || '01023909945') + '</div></div>' +
    '<div class="quick"><button class="btn ghost" data-act="demo">تحميل بيانات تجريبية</button></div>' +
    '<div class="danger-zone"><button class="btn danger sm" data-act="reset">مسح كل البيانات والبدء من جديد</button></div>' +
    '</div>' +
    '</div>';
}

function insurersHTML() {
  const list = A.db.insurers || [];
  return (list.length ? list.map(x => '<div class="r-row"><span>' + A.esc(x.name) +
      '<div class="muted" style="font-size:11.5px">تغطية ' + A.num(x.coverage) + '%' +
      (x.fee ? ' · كشف تعاقدي ' + A.money(x.fee) : '') + '</div></span>' +
      '<button class="btn danger sm" data-act="ins-del" data-id="' + x.id + '">حذف</button></div>').join('')
      : '<div class="muted" style="font-size:12.5px">مفيش شركات مضافة. ضيف شركة التأمين اللي بتتعاقد معاها.</div>') +
    '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap">' +
    '<input id="insName" class="dp-q" style="margin:0;flex:2;min-width:120px" placeholder="اسم الشركة">' +
    '<input id="insCov" class="dp-q" style="margin:0;flex:1;min-width:70px" inputmode="numeric" placeholder="تغطية %">' +
    '<input id="insFee" class="dp-q" style="margin:0;flex:1;min-width:80px" inputmode="decimal" placeholder="سعر الكشف">' +
    '<button class="btn sm ghost" data-act="ins-add">إضافة</button></div>';
}

function tplManageHTML() {
  const spec = A.tplSpec();
  const row = (kind, label) => {
    const list = A.tplOf(kind, spec);
    return '<div style="margin-bottom:8px"><div class="muted" style="font-size:12px;margin-bottom:4px">' + label + ' (' + list.length + ')</div>' +
      '<div class="chips">' + list.map(t => '<span class="chip">' + A.esc(t) +
        ' <b data-act="tpl-del" data-kind="' + kind + '" data-v="' + A.esc(t) + '" style="cursor:pointer;opacity:.6">✕</b></span>').join('') + '</div>' +
      '<div style="display:flex;gap:6px;margin-top:6px">' +
      '<input id="tplNew_' + kind + '" class="dp-q" style="margin:0;flex:1" placeholder="أضف عنصر جديد">' +
      '<button class="btn sm ghost" data-act="tpl-add" data-kind="' + kind + '">إضافة</button></div></div>';
  };
  return row('complaints', 'الشكوى') + row('diagnoses', 'التشخيص');
}

function saveSettings() {
  const f = A.collect(A.q('#app'));
  A.db.clinic.name = f.name; A.db.clinic.doctor = f.doctor; A.db.clinic.spec = f.spec;
  A.db.clinic.phone = f.phone; A.db.clinic.address = f.address; A.db.clinic.footer = f.footer;
  A.db.settings.fee = A.num(f.fee); A.db.settings.currency = f.currency || 'ج.م';
  A.db.settings.consultFee = A.num(f.consultFee);
  A.db.settings.consultDays = Math.max(1, A.num(f.consultDays) || 7);
  A.db.settings.crowdN = Math.max(1, A.num(f.crowdN) || 8);
  A.db.settings.crowdMin = Math.max(5, A.num(f.crowdMin) || 45);
  A.db.settings.crowdOn = f.crowdOn !== false;
  A.db.settings.waOn = f.waOn !== false;
  A.db.settings.drugSpec = f.drugSpec || '';
  A.db.settings.placeType = f.placeType || 'clinic';
  A.db.settings.polyclinic = !!f.polyclinic;
  A.save(); A.render(); A.audit('تعديل إعدادات العيادة', ''); A.toast('تم حفظ الإعدادات');
}

function saveDev() {
  const f = A.collect(A.q('#app'));
  A.db.settings.devName = f.devName || 'GAMA SOLUTIONS';
  A.db.settings.devPhone = f.devPhone || '';
  A.save(); A.render(); A.audit('تعديل بيانات المطوّر', ''); A.toast('تم حفظ بيانات المطوّر');
}

async function storageInfo() {
  const box = A.q('#storageBox'); if (!box) return;
  let html = '<p class="muted" style="font-size:12.5px">التخزين على الجهاز نفسه.</p>';
  try {
    const est = await navigator.storage.estimate();
    const used = est.usage || 0, quota = est.quota || 0;
    const pct = quota ? Math.min(100, Math.round(used / quota * 100)) : 0;
    const mb = n => (n / 1048576).toFixed(1) + ' م.ب';
    html = '<div class="r-row"><span>المستخدم</span><b>' + mb(used) + '</b></div>' +
      '<div class="r-row"><span>المتاح على الجهاز</span><b>' + mb(quota) + '</b></div>' +
      '<div class="bar"><i style="width:' + pct + '%"></i></div>' +
      (pct >= 70 ? '<p class="hint" style="color:#b91c1c">المساحة قربت تتملى (' + pct + '%). نزّل نسخة احتياطية وامسح مرفقات قديمة.</p>'
        : '<p class="hint">مستخدم ' + pct + '% من المساحة المتاحة.</p>') +
      '<p class="hint">الحد الآمن للعمل: خليك تحت ~١ جيجا مرفقات. الصور بتتصغّر تلقائيًا لأقصى عرض 1600px، وملفات PDF بتتخزن زي ما هي.</p>';
  } catch (e) { }
  box.innerHTML = html;
}

  C.addScreen('settings', viewSettings, 'clinic', { after: function (arg) { storageInfo(); if (arg === 'backup') A.emailLoad(); } });

  C.addActions({
    "save-settings": async function (el, id) { saveSettings(); },
    "set-open": async function (el, id) { A.go('/settings/' + id); },
    "set-jump": async function (el, id) {
      const k = el.dataset.id;
      const map = { id: 'بيانات العيادة', money: 'قيمة الكشف', users: 'المستخدمين والصلاحيات', list: 'قوائم الشكوى', shield: 'شركات التأمين', cloud: 'سيرفر العيادة', print: 'مقاس الإيصال', code: 'بيانات المطوّر' };
      const cards = [].slice.call(document.querySelectorAll('#app .card'));
      const t = cards.find(function (c) { return c.textContent.indexOf(map[k] || '') >= 0; });
      if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    "ins-add": async function (el, id) {
      const n = A.q('#insName'), c = A.q('#insCov'), f = A.q('#insFee');
      const name = (n && n.value || '').trim();
      if (!name) { A.toast('اكتب اسم الشركة'); return; }
      const ins = { id: A.uid('ins'), name: name, coverage: Math.max(0, Math.min(100, A.num(c && c.value) || 0)),
        fee: A.num(f && f.value) || 0, active: true, createdAt: A.nowISO() };
      A.db.insurers.push(ins); A.save(); A.render(); A.audit('إضافة شركة تأمين', name); A.toast('اتضافت');
    },
    "ins-del": async function (el, id) {
      const ins = A.insurerOf(id); if (!ins) return;
      if (!(await A.uiConfirm('حذف شركة التأمين؟', 'الفواتير القديمة مش هتتأثر — بس مش هتقدر تختارها تاني.', { danger: true, okText: 'احذف' }))) return;
      A.db.insurers = A.db.insurers.filter(x => x.id !== id); A.save(); A.render(); A.toast('اتشالت');
    },
    "tpl-add": async function (el, id) {
      const kind = el.dataset.kind || 'diagnoses';
      const inp = A.q('#tplNew_' + kind);
      const v = (inp && inp.value || '').trim();
      if (!v) { A.toast('اكتب العنصر الأول'); return; }
      const spec = A.tplSpec();
      const t = A.db.templates || (A.db.templates = { complaints: {}, diagnoses: {} });
      t[kind] = t[kind] || {}; t[kind][spec] = t[kind][spec] || [];
      if (t[kind][spec].indexOf(v) < 0) t[kind][spec].push(v);
      A.save(); A.render(); A.toast('اتضاف');
    },
    "tpl-del": async function (el, id) {
      const kind = el.dataset.kind, v = el.dataset.v, spec = A.tplSpec();
      const t = A.db.templates || {}; const list = (t[kind] || {})[spec] || [];
      t[kind][spec] = list.filter(x => x !== v);
      A.save(); A.render(); A.toast('اتشال');
    },
    "save-dev": async function (el, id) { saveDev(); },
  });

  C.addInput('setSearch', function (ev) { setQ = ev.target.value.trim(); A.render(); });
})(window.ClinicCore);
