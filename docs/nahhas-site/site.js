/* موقع مستشفى النحاس التخصصي — كل البيانات بتيجي من نظام إدارة المستشفى.
   لو الصفحة مفتوحة من سيرفر المستشفى: /api/public/* مباشرة.
   لو نسخة منشورة لوحدها (جيت هب) ومفيش سيرفر: بنقرأ نسخة بيانات محفوظة وبنقول للمريض
   إن الحجز المباشر محتاج سيرفر المستشفى — ومبنكدبش عليه ولا بنقول إن الحجز تم. */
(function () {
  'use strict';
  var DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var MON = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var D = {};            /* بيانات الموقع */
  var LIVE = false;      /* متصل بسيرفر المستشفى؟ */
  var S = { step: 1, clinic: 0, doctor: 0, date: '', time: '', slots: [], loading: false };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[d]; }); }
  function money(n) { return ar((Math.round((+n || 0) * 100) / 100).toLocaleString('en-US')) + ' ج'; }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function toast(t) { var el = $('#toast'); el.textContent = t; el.classList.add('on'); clearTimeout(el._t); el._t = setTimeout(function () { el.classList.remove('on'); }, 3800); }
  function tel(v) { return String(v || '').replace(/[^\d+]/g, ''); }
  function waNum(v) { var d = String(v || '').replace(/\D/g, ''); if (d.indexOf('00') === 0) d = d.slice(2); if (d.indexOf('0') === 0) d = '20' + d.slice(1); return d; }
  function waLink(text) { return 'https://wa.me/' + waNum((D.hospital || {}).whatsapp) + (text ? '?text=' + encodeURIComponent(text) : ''); }

  /* ---------- تحميل البيانات ---------- */
  var IS_STATIC = /\.github\.io$/i.test(location.hostname) || location.protocol === 'file:';
  function load() {
    if (IS_STATIC) return fetch('data/site.json', { headers: { 'accept': 'application/json' } }).then(function (r) { return r.json(); }).then(function (j) { j.online = false; return j; });
    return fetch('/api/public/site', { headers: { 'accept': 'application/json' } })
      .then(function (r) { if (!r.ok) throw new Error('no-api'); return r.json(); })
      .then(function (j) { if (!j || !j.ok || !j.online) throw new Error('bad'); return j; })
      .catch(function () {
        return fetch('data/site.json', { headers: { 'accept': 'application/json' } })
          .then(function (r) { return r.json(); })
          .then(function (j) { j.online = false; return j; });
      });
  }

  /* ---------- الأقسام (ثابتة من توصيف المستشفى) ---------- */
  var DEPTS = [
    { ic: 'i-steth', t: 'العيادات الخارجية', d: 'تخصصات مختلفة، كل عيادة بجدول دكتورها ومواعيدها، والحجز بيتم أونلاين أو من الاستقبال.' },
    { ic: 'i-clock', t: 'الاستقبال والطوارئ', d: 'استقبال الحالات وتسجيلها في النظام، وتحويل الحالة للعيادة أو التنويم بملف واحد.' },
    { ic: 'i-heart', t: 'العناية المركزة', d: 'متابعة مستمرة للحالات الحرجة مع تسجيل العلامات الحيوية والملاحظات في ملف المريض.' },
    { ic: 'i-baby', t: 'الحضانات', d: 'حضانات لحديثي الولادة، ومتابعة يومية للحالة وربطها بملف الأم والطفل.' },
    { ic: 'i-scan', t: 'قسم الأشعة', d: 'الفحوصات التشخيصية، والتقرير بيتسجل في ملف المريض على النظام.' },
    { ic: 'i-lab', t: 'المعمل', d: 'التحاليل الطبية، والنتايج بتعتمد وبتظهر في ملف المريض.' },
    { ic: 'i-bed', t: 'القسم الداخلي', d: 'أسرّة وغرف للمرضى، ومتابعة التمريض والأدوية والفحوصات من شاشة واحدة.' },
    { ic: 'i-or', t: 'غرفة العمليات', d: 'جدول عمليات، تجهيز، وموافقات، وتقرير العملية في الملف الطبي.' },
    { ic: 'i-pill', t: 'الصيدلية', d: 'صرف الروشتات وربطها بملف المريض والمخزون.' },
    { ic: 'i-amb', t: 'الإسعاف', d: 'تسجيل بلاغات الإسعاف والحالات الواردة.' }
  ];

  function renderDepts() {
    $('#deptGrid').innerHTML = DEPTS.map(function (x) {
      return '<article class="dept"><span class="dept-ic"><span class="' + x.ic + '"></span></span>'
        + '<h3>' + esc(x.t) + '</h3><p>' + esc(x.d) + '</p></article>';
    }).join('');
  }

  /* ---------- التخصصات ---------- */
  function renderSpecs() {
    var sp = (D.specialties || []);
    if (!sp.length) { $('#specWrap').hidden = true; return; }
    $('#specWrap').hidden = false;
    $('#specChips').innerHTML = sp.map(function (x) {
      return '<span class="chip">' + esc(x.name) + ' <small>(' + ar(x.n) + ')</small></span>';
    }).join('');
  }

  /* ---------- العيادات ---------- */
  function renderClinics() {
    var list = D.clinics || [];
    if (!list.length) { $('#clinicGrid').innerHTML = '<p class="muted">قايمة العيادات بتتحدّث من إدارة المستشفى.</p>'; return; }
    $('#clinicGrid').innerHTML = list.map(function (c) {
      return '<div class="clinic-wrap"><button class="clinic" data-clinic="' + c.id + '">'
        + '<span class="clinic-ic"><span class="i-steth"></span></span>'
        + '<span><b>' + esc(c.name) + '</b><small>' + (c.doctors ? ar(c.doctors) + ' طبيب' : 'حجز من الاستقبال') + '</small></span>'
        + '<span class="arrow">‹</span></button>'
        + '<a class="clinic-more" href="dept.html?id=' + c.id + '">تفاصيل القسم</a></div>';
    }).join('');
    $$('#clinicGrid .clinic').forEach(function (b) {
      b.addEventListener('click', function () { pickClinic(+b.getAttribute('data-clinic')); });
    });
  }

  /* ---------- الأطباء ---------- */
  function initials(n) {
    var p = String(n || '').replace(/^د\.?\s*/, '').trim().split(/\s+/);
    return (p[0] || '؟').slice(0, 1) + (p[1] ? p[1].slice(0, 1) : '');
  }
  function docDays(x) {
    var d = (x.days || []).slice().sort();
    if (d.length === 7) return 'كل الأيام';
    return d.map(function (i) { return DAYS[i]; }).join(' · ');
  }
  function renderDocs() {
    var list = D.doctors || [];
    if (!list.length) { $('#docGrid').innerHTML = ''; $('#docEmpty').hidden = false; return; }
    $('#docEmpty').hidden = true;
    $('#docGrid').innerHTML = list.map(function (x) {
      return '<article class="doc">'
        + '<div class="doc-top"><span class="avatar">' + esc(initials(x.name)) + '</span>'
        + '<div><b>' + esc(x.name) + '</b><small>' + esc(x.spec || x.clinicName || '') + '</small></div></div>'
        + '<div class="doc-meta">'
        + (x.clinicName ? '<div><span class="i-steth"></span>' + esc(x.clinicName) + '</div>' : '')
        + '<div><span class="i-cal"></span>' + esc(docDays(x)) + '</div>'
        + '<div><span class="i-clock"></span>' + esc(ar(x.from) + ' — ' + ar(x.to)) + '</div>'
        + '<div><span class="i-doc"></span>' + (x.fee > 0 ? 'الكشف ' + money(x.fee) : 'سعر الكشف في الاستقبال') + '</div>'
        + '</div>'
        + '<button class="btn btn-green" data-doc="' + x.id + '">احجز مع ' + esc(x.name.replace(/^د\.?\s*/, '')) + '</button>'
        + '</article>';
    }).join('');
    $$('#docGrid [data-doc]').forEach(function (b) {
      b.addEventListener('click', function () { pickDoctor(+b.getAttribute('data-doc')); });
    });
  }

  /* ---------- الأشعة ---------- */
  var RAD_BASE = [
    'الفحص بيتعمل بموعد، والتقرير بيتسجل في ملف المريض على النظام',
    'النتايج بتتعرض على الطبيب المعالج وتتسلم من الاستقبال',
    'تقدر تحجز ميعاد الأشعة من نفس الصفحة دي'
  ];
  function renderRad() {
    var r = D.radiology || {};
    var items = (r.items || []).filter(function (x) { return x && x.name; });
    if (r.note) $('#radNote').textContent = r.note;
    var li = RAD_BASE.slice();
    if (items.length) li.push('من الفحوصات المتاحة: ' + items.slice(0, 6).map(function (x) { return x.name; }).join(' · '));
    $('#radList').innerHTML = li.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
  }

  /* ---------- الخدمات ---------- */
  function renderSvc() {
    var list = (D.services || []).filter(function (x) { return x && x.name; });
    if (!list.length) { $('#svcGrid').innerHTML = '<p class="muted">الخدمات بتتحدّث من إدارة المستشفى.</p>'; return; }
    $('#svcGrid').innerHTML = list.slice(0, 16).map(function (x) {
      var p = (+x.price > 0) ? '<span class="price">' + money(x.price) + '</span>' : '<span class="price none">السعر في الاستقبال</span>';
      return '<div class="svc"><b>' + esc(x.name) + '</b><small>' + esc(x.cat || 'خدمة') + '</small>' + p + '</div>';
    }).join('');
  }

  /* ---------- اتصل بنا + الهيدر ---------- */
  /* الأرقام في الهيرو: كل رقم صفر يختفي لوحده — بنعرض اللي عنده رقم حقيقي بس */
  function renderFacts() {
    var f = $('#heroFacts');
    if (!f) return;
    var st = D.stats || {};
    var clinics = +(st.clinics || (D.clinics || []).length || 0);
    var depts = +(st.departments || (D.departments || []).length || 0);
    var docs = +(st.doctors || (D.doctors || []).length || 0);
    var items = [];
    if (clinics > 0) items.push({ n: clinics, t: 'عيادات خارجية' });
    if (depts > 0) items.push({ n: depts, t: 'أقسام' });
    if (docs > 0) items.push({ n: docs, t: 'أطباء وتخصصات' });
    if (!items.length) { f.hidden = true; f.innerHTML = ''; return; }
    f.hidden = false;
    f.innerHTML = items.map(function (x) { return '<li><b>' + ar(x.n) + '</b><span>' + esc(x.t) + '</span></li>'; }).join('');
  }

  function renderContact() {
    var h = D.hospital || {};
    var ph = tel(h.phone), land = tel(h.landline);
    if (ph) {
      $('#hdrPhone').href = 'tel:' + ph; $('#hdrPhoneTxt').textContent = ar(h.phone);
      $('#drPhone').href = 'tel:' + ph;
      $('#docEmptyCall').href = 'tel:' + ph;
    } else {
      /* مفيش رقم مسجل في إعدادات المستشفى = مفيش رقم على الموقع */
      $('#hdrPhone').href = '#contact'; $('#hdrPhoneTxt').textContent = 'تواصل معانا';
      var drp = $('#drPhone'); drp.href = '#contact'; drp.textContent = 'تواصل مع المستشفى';
      var dec = $('#docEmptyCall'); dec.href = '#contact'; dec.textContent = 'تواصل مع المستشفى';
    }
    var cards = '';
    if (ph) cards += '<div class="cc"><span class="i-phone"></span><div><b>التليفون / واتساب</b><a href="tel:' + ph + '" dir="ltr">' + esc(h.phone) + '</a><small>للحجز والاستفسار</small></div></div>';
    if (land) cards += '<div class="cc"><span class="i-phone"></span><div><b>التليفون الأرضي</b><a href="tel:' + land + '" dir="ltr">' + esc(h.landline) + '</a><small>خلال ساعات العمل</small></div></div>';
    if (h.address) cards += '<div class="cc"><span class="i-pin"></span><div><b>العنوان</b><span class="v" style="direction:rtl">' + esc(h.address) + '</span><small>الشهداء — المنوفية</small></div></div>';
    if (h.hours && h.hours.length) {
      cards += '<div class="cc"><span class="i-clock"></span><div><b>مواعيد العمل</b><span class="v" style="direction:rtl">'
        + h.hours.map(function (x) { return esc(x.d) + ': ' + esc(ar(x.from) + ' — ' + ar(x.to)); }).join('<br>') + '</span></div></div>';
    }
    if (h.email) cards += '<div class="cc"><span class="i-doc"></span><div><b>البريد الإلكتروني</b><a href="mailto:' + esc(h.email) + '" dir="ltr">' + esc(h.email) + '</a></div></div>';
    $('#contactCards').innerHTML = cards;

    var q = h.mapq || h.address || 'مستشفى النحاس التخصصي الشهداء المنوفية';
    $('#mapFrame').src = 'https://maps.google.com/maps?q=' + encodeURIComponent(q) + '&output=embed&hl=ar&z=15';
    $('#mapLink').href = 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q);
    $('#mapAddr').textContent = h.address || '';

    var foot = '<b>تواصل</b>';
    if (ph) foot += '<a href="tel:' + ph + '" dir="ltr">' + esc(h.phone) + '</a>';
    if (land) foot += '<a href="tel:' + land + '" dir="ltr">' + esc(h.landline) + '</a>';
    if (h.whatsapp) foot += '<a href="' + waLink('') + '" target="_blank" rel="noopener">واتساب المستشفى</a>';
    if (h.address) foot += '<span class="hint" style="line-height:1.7">' + esc(h.address) + '</span>';
    $('#footContact').innerHTML = foot;

    if (h.about) $('#aboutP').textContent = h.about;
    var st = D.stats || {};
    $('#artClinics').textContent = ar(st.clinics || (D.clinics || []).length || 0);
    $('#artDoctors').textContent = ar(st.doctors || (D.doctors || []).length || 0);
    renderFacts();
    $('#yr').textContent = ar(new Date().getFullYear());
  }

  /* ---------- الحجز ---------- */
  function docsOf(clinicId) {
    return (D.doctors || []).filter(function (x) { return !clinicId || +x.clinicId === +clinicId; });
  }
  function docById(id) { return (D.doctors || []).filter(function (x) { return +x.id === +id; })[0]; }
  function clinicById(id) { return (D.clinics || []).filter(function (x) { return +x.id === +id; })[0]; }

  function step(n) { S.step = n; renderBook(); }

  function renderBook() {
    var box = $('#bookBody');
    $$('#steps li').forEach(function (li, i) {
      li.classList.toggle('on', i + 1 === S.step);
      li.classList.toggle('done', i + 1 < S.step);
    });
    if (!LIVE) { box.innerHTML = offlineBook(); return; }
    if (!(D.booking || {}).on) {
      box.innerHTML = '<div class="ok"><div class="ok-ic"><span class="i-clock"></span></div><h3>الحجز الأونلاين مقفول مؤقتًا</h3>'
        + '<p>كلم المستشفى على <b dir="ltr">' + esc((D.hospital || {}).phone || '') + '</b> ونحجزلك.</p>'
        + '<a class="btn btn-green" href="tel:' + tel((D.hospital || {}).phone) + '">اتصل بينا</a></div>';
      return;
    }
    if (S.step === 1) box.innerHTML = stepClinic();
    else if (S.step === 2) box.innerHTML = stepDoctor();
    else if (S.step === 3) box.innerHTML = stepTime();
    else box.innerHTML = stepForm();
    bindBook();
  }

  function offlineBook() {
    var h = D.hospital || {};
    return '<div class="ok"><div class="ok-ic" style="background:#FFF4E5;color:#A9691A"><span class="i-clock"></span></div>'
      + '<h3>الحجز المباشر بيتم من سيرفر المستشفى</h3>'
      + '<p style="max-width:560px;margin:0 auto 14px">الصفحة دي مفتوحة من نسخة منشورة على الإنترنت مش متوصلة بسيرفر المستشفى، فمش هينفع نحجزلك هنا ونسيبك تفتكر إن الميعاد محجوز. '
      + 'كلمنا أو ابعتلنا على واتساب وهنحجزلك على طول — أو احجز من الاستقبال.</p>'
      + '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">'
      + (waNum(h.whatsapp) ? '<a class="btn btn-green" href="' + waLink('السلام عليكم، عايز أحجز ميعاد في مستشفى النحاس التخصصي') + '" target="_blank" rel="noopener"><span class="i-wa"></span> احجز على واتساب</a>' : '')
      + (h.phone ? '<a class="btn btn-line" href="tel:' + tel(h.phone) + '"><span class="i-phone"></span> ' + esc(h.phone) + '</a>' : '<a class="btn btn-line" href="#contact">صفحة التواصل</a>')
      + '</div></div>';
  }

  function stepClinic() {
    var list = D.clinics || [];
    if (!list.length) return '<p class="muted">العيادات بتتحدّث من إدارة المستشفى — كلمنا للحجز.</p>';
    return '<div class="bh"><h3>اختار العيادة</h3><span class="muted">الخطوة ١ من ٤</span></div>'
      + '<div class="pick-grid">' + list.map(function (c) {
        return '<button class="pick' + (+S.clinic === +c.id ? ' sel' : '') + '" data-pick-clinic="' + c.id + '">'
          + '<span class="av"><span class="i-steth"></span></span>'
          + '<span><b>' + esc(c.name) + '</b><small>' + (docsOf(c.id).length ? ar(docsOf(c.id).length) + ' طبيب' : '') + '</small></span></button>';
      }).join('') + '</div>';
  }

  function stepDoctor() {
    var list = docsOf(S.clinic);
    var cl = clinicById(S.clinic);
    var head = '<div class="bh"><h3>' + (cl ? esc(cl.name) : 'اختار الدكتور') + '</h3><span class="muted">الخطوة ٢ من ٤</span></div>';
    if (!list.length) {
      return head + '<p class="hintline">مفيش أطباء مسجلين في العيادة دي على النظام دلوقتي. كلم الاستقبال ونحجزلك.</p>'
        + '<button class="btn btn-line" data-go="1">‹ رجوع للعيادات</button>';
    }
    return head + '<div class="pick-grid">' + list.map(function (x) {
      return '<button class="pick' + (+S.doctor === +x.id ? ' sel' : '') + '" data-pick-doc="' + x.id + '">'
        + '<span class="av">' + esc(initials(x.name)) + '</span>'
        + '<span><b>' + esc(x.name) + '</b><small>' + esc(x.spec || '') + ' · ' + esc(ar(x.from) + ' — ' + ar(x.to)) + '</small></span></button>';
    }).join('') + '</div>'
      + '<div class="foot-btns"><button class="btn btn-line" data-go="1">‹ رجوع</button></div>';
  }

  function daysList() {
    var n = Math.max(1, +((D.booking || {}).daysAhead || 14));
    var out = [], d = today();
    for (var i = 0; i < n; i++) {
      var x = new Date(d.getTime() + i * 86400000);
      out.push({ key: ymd(x), wd: x.getDay(), day: x.getDate(), mon: MON[x.getMonth()] });
    }
    return out;
  }

  function stepTime() {
    var doc = docById(S.doctor);
    var head = '<div class="bh"><h3>' + (doc ? esc(doc.name) : 'اختار اليوم والميعاد') + '</h3><span class="muted">الخطوة ٣ من ٤</span></div>';
    var days = daysList().map(function (d) {
      var works = doc && (doc.days || []).indexOf(d.wd) >= 0;
      return '<button class="day' + (S.date === d.key ? ' sel' : '') + (works ? '' : ' off') + '" data-day="' + d.key + '"' + (works ? '' : ' disabled') + '>'
        + '<b>' + DAYS[d.wd] + '</b><span class="n">' + ar(d.day) + '</span><span class="m">' + d.mon + '</span></button>';
    }).join('');
    var slotBox = '<p class="muted" style="margin-top:16px">اختار اليوم الأول عشان نشوف المواعيد المتاحة.</p>';
    if (S.date) {
      if (S.loading) slotBox = '<p class="muted" style="margin-top:16px">بيجيب المواعيد…</p>';
      else if (!S.slots.length) slotBox = '<p class="hintline" style="margin-top:16px">مفيش مواعيد فاضية في اليوم ده' + (doc ? ' عند ' + esc(doc.name) : '') + ' — جرّب يوم تاني.</p>';
      else slotBox = '<div class="slots">' + S.slots.map(function (t) {
        return '<button class="slot' + (S.time === t ? ' sel' : '') + '" data-slot="' + t + '">' + ar(t) + '</button>';
      }).join('') + '</div>';
    }
    return head + '<div class="days">' + days + '</div>' + slotBox
      + '<div class="foot-btns"><button class="btn btn-line" data-go="2">‹ رجوع</button>'
      + '<button class="btn btn-navy" data-next="4"' + (S.time ? '' : ' disabled') + '>كمّل بياناتك ›</button></div>';
  }

  function stepForm() {
    var doc = docById(S.doctor), cl = clinicById(S.clinic);
    var d = S.date ? new Date(S.date + 'T00:00:00') : null;
    var when = d ? (DAYS[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + MON[d.getMonth()] + ' — ' + ar(S.time)) : '';
    return '<div class="bh"><h3>بياناتك</h3><span class="muted">الخطوة ٤ من ٤</span></div>'
      + '<div class="sum">'
      + '<div><span>العيادة</span><b>' + esc(cl ? cl.name : '—') + '</b></div>'
      + '<div><span>الدكتور</span><b>' + esc(doc ? doc.name : '—') + '</b></div>'
      + '<div><span>الميعاد</span><b>' + esc(when) + '</b></div>'
      + (doc && doc.fee > 0 ? '<div><span>سعر الكشف</span><b>' + money(doc.fee) + '</b></div>' : '')
      + '</div>'
      + '<form id="bkForm" novalidate>'
      + '<div class="form2">'
      + '<label class="fld"><span>اسم المريض *</span><input name="name" autocomplete="name" placeholder="الاسم بالكامل" required></label>'
      + '<label class="fld"><span>رقم التليفون *</span><input name="phone" inputmode="tel" autocomplete="tel" placeholder="01xxxxxxxxx" dir="ltr" required></label>'
      + '<label class="fld full"><span>ملاحظات (اختياري)</span><textarea name="notes" rows="2" placeholder="شكوى أو ملاحظة تحب الدكتور يعرفها"></textarea></label>'
      + '<input type="text" name="hp" tabindex="-1" autocomplete="off" style="position:absolute;inset-inline-start:-9999px" aria-hidden="true">'
      + '</div>'
      + '<div class="errline" id="bkErr" hidden></div>'
      + '<div class="foot-btns"><button type="button" class="btn btn-line" data-go="3">‹ رجوع</button>'
      + '<button type="submit" class="btn btn-green lg" id="bkSend">تأكيد الحجز</button></div>'
      + '</form>';
  }

  function bindBook() {
    $$('#bookBody [data-pick-clinic]').forEach(function (b) {
      b.addEventListener('click', function () { pickClinic(+b.getAttribute('data-pick-clinic')); });
    });
    $$('#bookBody [data-pick-doc]').forEach(function (b) {
      b.addEventListener('click', function () { pickDoctor(+b.getAttribute('data-pick-doc')); });
    });
    $$('#bookBody [data-go]').forEach(function (b) {
      b.addEventListener('click', function () { step(+b.getAttribute('data-go')); });
    });
    $$('#bookBody [data-next]').forEach(function (b) {
      b.addEventListener('click', function () { if (!b.disabled) step(+b.getAttribute('data-next')); });
    });
    $$('#bookBody [data-day]').forEach(function (b) {
      b.addEventListener('click', function () { pickDay(b.getAttribute('data-day')); });
    });
    $$('#bookBody [data-slot]').forEach(function (b) {
      b.addEventListener('click', function () {
        S.time = b.getAttribute('data-slot');
        $$('#bookBody [data-slot]').forEach(function (x) { x.classList.toggle('sel', x === b); });
        var nx = $('#bookBody [data-next]'); if (nx) nx.disabled = false;
      });
    });
    var f = $('#bkForm');
    if (f) f.addEventListener('submit', submitBook);
  }

  function pickClinic(id) {
    S.clinic = +id; S.doctor = 0; S.date = ''; S.time = ''; S.slots = [];
    step(2);
    go('#booking');
  }
  function pickDoctor(id) {
    S.doctor = +id; S.date = ''; S.time = ''; S.slots = [];
    var d = docById(id);
    if (d && +d.clinicId) S.clinic = +d.clinicId;
    step(3);
    go('#booking');
    /* بنقف على أول يوم شغال للدكتور */
    var days = daysList(), first = days.filter(function (x) { return (d.days || []).indexOf(x.wd) >= 0; })[0];
    if (first) pickDay(first.key);
  }
  function pickDay(key) {
    if (S.date === key && S.slots.length) return;
    S.date = key; S.time = ''; S.slots = []; S.loading = true;
    renderBook();
    fetch('/api/public/slots?doctor=' + encodeURIComponent(S.doctor) + '&date=' + encodeURIComponent(key), { headers: { 'accept': 'application/json' } })
      .then(function (r) { return r.json(); })
      .then(function (j) { S.slots = (j && j.slots) || []; })
      .catch(function () { S.slots = []; toast('مش قادر أجيب المواعيد — جرّب تاني'); })
      .then(function () { S.loading = false; if (S.step === 3) renderBook(); });
  }

  function submitBook(ev) {
    ev.preventDefault();
    var f = ev.target, err = $('#bkErr'), btn = $('#bkSend');
    var body = {
      name: (f.name.value || '').trim(),
      phone: (f.phone.value || '').trim(),
      notes: (f.notes.value || '').trim(),
      hp: (f.hp.value || ''),
      doctor: S.doctor, date: S.date, time: S.time
    };
    function bad(m) { err.textContent = m; err.hidden = false; err.scrollIntoView({ block: 'center', behavior: 'smooth' }); }
    err.hidden = true;
    if (body.name.length < 3) return bad('اكتب اسم المريض كامل (٣ حروف على الأقل).');
    var dig = body.phone.replace(/\D/g, '');
    if (!/^[0-9]{8,15}$/.test(dig)) return bad('رقم التليفون مش صح — اكتب ١١ رقم زي 01xxxxxxxxx.');
    if (!S.time) return bad('اختار الميعاد الأول.');
    btn.disabled = true; btn.textContent = 'بيحجز…';
    fetch('/api/public/book', {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) { return r.json().then(function (j) { j.__code = r.status; return j; }); })
      .then(function (j) {
        if (!j || !j.ok) { btn.disabled = false; btn.textContent = 'تأكيد الحجز'; return bad((j && j.error) || 'مش قادر أحجز دلوقتي — جرّب تاني أو كلم المستشفى.'); }
        showOk(j);
      })
      .catch(function () {
        btn.disabled = false; btn.textContent = 'تأكيد الحجز';
        bad('النت قطع والحجز مش اتأكد. جرّب تاني، ولو مش متأكد كلم الاستقبال على ' + ((D.hospital || {}).phone || '') + '.');
      });
  }

  function showOk(j) {
    var d = new Date(j.date + 'T00:00:00');
    var when = DAYS[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + MON[d.getMonth()] + ' — ' + ar(j.time);
    $$('#steps li').forEach(function (li) { li.classList.add('done'); li.classList.remove('on'); });
    $('#bookBody').innerHTML = '<div class="ok">'
      + '<div class="ok-ic"><span class="i-check"></span></div>'
      + '<h3>تم حجز ميعادك</h3>'
      + '<p>احتفظ برقم الحجز ده، واعرضه في الاستقبال.</p>'
      + '<div class="ref" dir="ltr">' + esc(j.ref) + '</div>'
      + '<div class="sum ok-sum">'
      + '<div><span>الاسم</span><b>' + esc(j.name) + '</b></div>'
      + '<div><span>العيادة</span><b>' + esc(j.clinic) + '</b></div>'
      + '<div><span>الدكتور</span><b>' + esc(j.doctor) + '</b></div>'
      + '<div><span>الميعاد</span><b>' + esc(when) + '</b></div>'
      + (j.fee > 0 ? '<div><span>سعر الكشف</span><b>' + money(j.fee) + '</b></div>' : '')
      + '<div><span>رقم الملف</span><b>' + esc(j.patientNo) + '</b></div>'
      + '</div>'
      + '<p class="muted" style="font-size:13.5px">الحجز مسجّل في جدول مواعيد المستشفى. لو محتاج تلغي أو تغيّر الميعاد كلمنا' + ((D.hospital || {}).phone ? ' على <b dir="ltr">' + esc(D.hospital.phone) + '</b>' : '') + '.</p>'
      + '<div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">'
      + (waNum((D.hospital || {}).whatsapp) ? '<a class="btn btn-green" target="_blank" rel="noopener" href="' + waLink('حجزت ميعاد — رقم الحجز ' + j.ref + ' — ' + j.doctor + ' — ' + when) + '"><span class="i-wa"></span> ابعت التفاصيل على واتساب</a>' : '')
      + '<button class="btn btn-line" id="bkAgain">احجز ميعاد تاني</button></div>'
      + '</div>';
    var again = $('#bkAgain');
    if (again) again.addEventListener('click', function () {
      S = { step: 1, clinic: 0, doctor: 0, date: '', time: '', slots: [], loading: false };
      renderBook(); go('#booking');
    });
    go('#booking');
    toast('تم الحجز — ' + j.ref);
  }

  /* ---------- تنقل ---------- */
  function go(sel) {
    var el = $(sel); if (!el) return;
    var y = el.getBoundingClientRect().top + window.pageYOffset - 74;
    window.scrollTo({ top: y, behavior: 'smooth' });
  }

  function fillQuick() {
    var qc = $('#qClinic'), qd = $('#qDoc');
    if (!qc) return;
    qc.innerHTML = '<option value="">كل العيادات</option>' + (D.clinics || []).map(function (c) {
      return '<option value="' + c.id + '">' + esc(c.name) + '</option>';
    }).join('');
    qd.innerHTML = '<option value="">كل الأطباء</option>' + (D.doctors || []).map(function (x) {
      return '<option value="' + x.id + '">' + esc(x.name) + (x.spec ? ' — ' + esc(x.spec) : '') + '</option>';
    }).join('');
    qc.addEventListener('change', function () {
      var id = +qc.value;
      qd.innerHTML = '<option value="">كل الأطباء</option>' + docsOf(id).map(function (x) {
        return '<option value="' + x.id + '">' + esc(x.name) + '</option>';
      }).join('');
    });
    $('#qGo').addEventListener('click', function () {
      if (qd.value) return pickDoctor(+qd.value);
      if (qc.value) return pickClinic(+qc.value);
      step(1); go('#booking');
    });
    if (!LIVE) {
      $('#quickNote').innerHTML = 'الحجز المباشر من سيرفر المستشفى. <a href="#booking">التفاصيل</a>';
      $('#qGo').textContent = 'اعرض الحجز';
    }
  }

  function header() {
    var h = $('#hdr');
    var onScroll = function () { h.classList.toggle('scrolled', window.pageYOffset > 12); };
    window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
    var b = $('#burger'), dr = $('#drawer');
    b.addEventListener('click', function () {
      var open = dr.hidden;
      dr.hidden = !open;
      b.setAttribute('aria-expanded', String(open));
    });
    $$('#drawer a').forEach(function (a) { a.addEventListener('click', function () { dr.hidden = true; b.setAttribute('aria-expanded', 'false'); }); });
  }

  /* ---------- شريط الطوارئ + الأزرار العائمة ---------- */
  function renderDemo() {
    var bar = $('#demoBar');
    if (!bar) return;
    if (D.demo) { bar.hidden = false; document.body.classList.add('has-demo'); }
    else { bar.hidden = true; document.body.classList.remove('has-demo'); }
  }
  function renderEmergency() {
    var h = D.hospital || {};
    var er = tel(h.erPhone || '');
    var bar = $('#erBar');
    if (!er) { bar.hidden = true; return; }
    bar.hidden = false;
    document.body.classList.add('has-er');
    $('#erTxt').textContent = 'على مدار الساعة';
    var ec = $('#erCall');
    ec.href = 'tel:' + er;
    ec.innerHTML = '<span class="i-phone" aria-hidden="true"></span> طوارئ ' + ar(h.erPhone);
  }
  function renderFab() {
    var h = D.hospital || {};
    var wa = waNum(h.whatsapp), ph = tel(h.phone);
    var f = $('#fab');
    if (!wa && !ph) { f.hidden = true; return; }
    f.hidden = false;
    $('#fabWa').hidden = !wa;
    if (wa) $('#fabWa').href = waLink('السلام عليكم، محتاج استفسار عن مستشفى النحاس التخصصي');
    $('#fabCall').hidden = !ph;
    if (ph) $('#fabCall').href = 'tel:' + ph;
  }

  /* ---------- التأمينات / الزيارة / الأسئلة ---------- */
  function renderExtras() {
    var ins = (D.insurers || []).filter(Boolean);
    if (ins.length) {
      $('#insBox').hidden = false;
      $('#insChips').innerHTML = ins.map(function (x) { return '<span class="chip">' + esc(x) + '</span>'; }).join('');
    }
    var v = (D.hospital || {}).visiting || '';
    if (v) { $('#visitBox').hidden = false; $('#visitTxt').textContent = v; }
    var fq = (D.faq || []).filter(function (x) { return x && x.q; });
    if (fq.length) {
      $('#faqList').innerHTML = fq.map(function (x) {
        return '<details><summary>' + esc(x.q) + '</summary><p>' + esc(x.a || '') + '</p></details>';
      }).join('');
    } else { $('#faq').hidden = true; }
    if (!ins.length && !v) { $('#insurance').hidden = true; }
  }

  /* ---------- أقرب ميعاد متاح ---------- */
  function wireNearest() {
    var b = $('#nearestBtn'), out = $('#nearestOut');
    if (!b) return;
    b.addEventListener('click', function () {
      out.hidden = false; out.className = 'nearest-out'; out.textContent = 'بيدوّر على أقرب ميعاد…';
      fetch('/api/public/nearest', { headers: { accept: 'application/json' } })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) throw new Error((j && j.error) || 'x');
          if (j.none) { out.className = 'nearest-out bad'; out.textContent = 'مفيش مواعيد فاضية قدام في الفترة دي — كلم المستشفى ونحجزلك.'; return; }
          var d = new Date(j.date + 'T00:00:00');
          out.textContent = 'أقرب ميعاد: ' + DAYS[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + MON[d.getMonth()] + ' — ' + ar(j.time) + ' · ' + j.doctor + (j.clinic ? ' · ' + j.clinic : '');
          S.clinic = +j.clinicId || 0; S.doctor = +j.doctorId || 0; S.date = j.date; S.time = ''; S.slots = [];
          var go2 = document.createElement('button');
          go2.className = 'btn btn-green sm'; go2.style.marginInlineStart = '12px'; go2.textContent = 'احجز الميعاد ده';
          go2.addEventListener('click', function () { step(4); go('#booking'); });
          out.appendChild(document.createElement('br')); out.appendChild(go2);
        })
        .catch(function () { out.className = 'nearest-out bad'; out.textContent = 'مش قادر أجيب المواعيد دلوقتي — جرّب تاني.'; });
    });
  }

  /* ---------- حجزي ---------- */
  var MY = { ref: '', last4: '', b: null };
  function wireMy() {
    var f = $('#myForm');
    if (!f) return;
    f.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = $('#myErr'), out = $('#myOut');
      err.hidden = true; out.hidden = true;
      MY.ref = (f.ref.value || '').trim().toUpperCase();
      MY.last4 = (f.last4.value || '').replace(/\D/g, '').slice(-4);
      if (!MY.ref || MY.last4.length !== 4) { err.textContent = 'اكتب رقم الحجز وآخر ٤ أرقام من التليفون.'; err.hidden = false; return; }
      fetch('/api/public/my/lookup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref: MY.ref, last4: MY.last4 }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) { err.textContent = (j && j.error) || 'مش لاقي الحجز.'; err.hidden = false; return; }
          MY.b = j; drawMy();
        })
        .catch(function () { err.textContent = 'مش قادر أوصل للسيرفر — جرّب تاني.'; err.hidden = false; });
    });
  }
  function drawMy() {
    var b = MY.b, out = $('#myOut'), d = new Date(b.date + 'T00:00:00');
    var when = DAYS[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + MON[d.getMonth()] + ' — ' + ar(b.time);
    var live = b.status !== 'cancelled';
    out.hidden = false;
    out.innerHTML = '<div class="my-card">'
      + '<div class="my-head"><span class="my-ref">' + esc(b.ref) + '</span>'
      + '<span class="badge ' + (live ? 'ok' : 'off') + '">' + esc(b.statusText) + '</span></div>'
      + '<div class="my-grid">'
      + '<div><span>الاسم</span><b>' + esc(b.name) + '</b></div>'
      + '<div><span>التليفون</span><b dir="ltr">' + esc(b.phone) + '</b></div>'
      + '<div><span>العيادة</span><b>' + esc(b.clinic) + '</b></div>'
      + '<div><span>الدكتور</span><b>' + esc(b.doctor) + '</b></div>'
      + '<div><span>اليوم</span><b>' + esc(when) + '</b></div>'
      + '<div><span>سعر الكشف</span><b>' + (b.fee > 0 ? money(b.fee) : 'في الاستقبال') + '</b></div>'
      + '</div>'
      + (b.canChange
        ? '<div class="my-actions"><button class="btn btn-navy sm" id="myMoveBtn">أجّل لميعاد تاني</button>'
        + '<button class="btn btn-line sm" id="myCancelBtn">الغِ الحجز</button></div>'
        + '<div class="my-move" id="myMove"><p class="muted" style="font-size:13.5px;margin:0 0 10px">اختار اليوم والميعاد الجديد:</p>'
        + '<div class="days" id="myDays"></div><div id="mySlots"></div>'
        + '<div class="foot-btns"><button class="btn btn-green sm" id="myConfirm" disabled>تأكيد التأجيل</button></div></div>'
        : '')
      + '</div>';
    if (!b.canChange) return;
    var moveBtn = $('#myMoveBtn'), move = $('#myMove');
    moveBtn.addEventListener('click', function () { move.classList.toggle('on'); if (move.classList.contains('on')) drawMyDays(); });
    $('#myCancelBtn').addEventListener('click', function () {
      if (!confirm('متأكد إنك عايز تلغي الحجز ' + b.ref + '؟')) return;
      fetch('/api/public/my/cancel', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref: MY.ref, last4: MY.last4 }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) return toast((j && j.error) || 'مش قادر ألغي');
          MY.b.status = 'cancelled'; MY.b.statusText = 'ملغي'; MY.b.canChange = false;
          drawMy(); toast('تم إلغاء الحجز');
        }).catch(function () { toast('مش قادر ألغي — جرّب تاني'); });
    });
  }
  function drawMyDays() {
    var b = MY.b, doc = docById(b.doctorId);
    var days = daysList().map(function (x) {
      var works = doc && (doc.days || []).indexOf(x.wd) >= 0;
      return '<button class="day' + (works ? '' : ' off') + '" data-mday="' + x.key + '"' + (works ? '' : ' disabled') + '>'
        + '<b>' + DAYS[x.wd] + '</b><span class="n">' + ar(x.day) + '</span><span class="m">' + x.mon + '</span></button>';
    }).join('');
    $('#myDays').innerHTML = days;
    $$('#myDays [data-mday]').forEach(function (el) {
      el.addEventListener('click', function () { myDay(el.getAttribute('data-mday'), el); });
    });
  }
  function myDay(key, el) {
    $$('#myDays .day').forEach(function (x) { x.classList.remove('sel'); });
    el.classList.add('sel');
    $('#mySlots').innerHTML = '<p class="muted" style="margin-top:12px">بيجيب المواعيد…</p>';
    fetch('/api/public/slots?doctor=' + encodeURIComponent(MY.b.doctorId) + '&date=' + encodeURIComponent(key))
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var sl = (j && j.slots) || [];
        if (!sl.length) { $('#mySlots').innerHTML = '<p class="hintline" style="margin-top:12px">مفيش مواعيد فاضية في اليوم ده — جرّب يوم تاني.</p>'; return; }
        $('#mySlots').innerHTML = '<div class="slots" style="margin-top:12px">' + sl.map(function (t) {
          return '<button class="slot" data-mslot="' + t + '">' + ar(t) + '</button>';
        }).join('') + '</div>';
        $$('#mySlots [data-mslot]').forEach(function (sb) {
          sb.addEventListener('click', function () {
            $$('#mySlots .slot').forEach(function (x) { x.classList.remove('sel'); });
            sb.classList.add('sel');
            MY.newDate = key; MY.newTime = sb.getAttribute('data-mslot');
            $('#myConfirm').disabled = false;
          });
        });
      });
  }
  function wireMyConfirm() {
    document.addEventListener('click', function (e) {
      if (!e.target || e.target.id !== 'myConfirm') return;
      var btn = e.target; btn.disabled = true; btn.textContent = 'بيأجل…';
      fetch('/api/public/my/reschedule', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref: MY.ref, last4: MY.last4, date: MY.newDate, time: MY.newTime }) })
        .then(function (r) { return r.json(); })
        .then(function (j) {
          if (!j || !j.ok) { btn.disabled = false; btn.textContent = 'تأكيد التأجيل'; return toast((j && j.error) || 'مش قادر أجل'); }
          toast('تم التأجيل');
          fetch('/api/public/my/lookup', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref: j.ref || MY.ref, last4: MY.last4 }) })
            .then(function (r) { return r.json(); }).then(function (k) { if (k && k.ok) { MY.b = k; MY.ref = k.ref; drawMy(); } });
        }).catch(function () { btn.disabled = false; btn.textContent = 'تأكيد التأجيل'; toast('مش قادر أجل — جرّب تاني'); });
    });
  }

  /* ---------- حجم الخط ---------- */
  function wireFont() {
    var b = $('#fsz'); if (!b) return;
    var cur = +(localStorage.getItem('site.fs') || 0);
    var apply = function () { document.documentElement.classList.remove('fs-1', 'fs-2'); if (cur === 1) document.documentElement.classList.add('fs-1'); if (cur === 2) document.documentElement.classList.add('fs-2'); };
    apply();
    b.addEventListener('click', function () { cur = (cur + 1) % 3; localStorage.setItem('site.fs', String(cur)); apply(); toast(cur === 0 ? 'حجم الخط الافتراضي' : (cur === 1 ? 'خط أكبر' : 'خط أكبر كتير')); });
  }

  /* ---------- بيانات جوجل + PWA ---------- */
  function wireSeo() {
    var h = D.hospital || {}, ld = $('#ldjson');
    if (!ld) return;
    var o = { '@context': 'https://schema.org', '@type': 'Hospital', name: h.name || 'مستشفى النحاس التخصصي', url: h.siteUrl || location.href };
    if (h.phone) o.telephone = h.phone;
    if (h.address) o.address = { '@type': 'PostalAddress', streetAddress: h.address, addressLocality: 'الشهداء', addressRegion: 'المنوفية', addressCountry: 'EG' };
    if (h.hours && h.hours.length) o.openingHours = h.hours.map(function (x) { return (x.d || '') + ' ' + (x.from || '') + '-' + (x.to || ''); });
    var sp = (D.specialties || []).map(function (x) { return x.name; });
    if (sp.length) o.medicalSpecialty = sp;
    if (h.erPhone) o.emergencyService = { '@type': 'EmergencyService', telephone: h.erPhone };
    ld.textContent = JSON.stringify(o);
    if (h.siteUrl) { var l = document.createElement('link'); l.rel = 'canonical'; l.href = h.siteUrl; document.head.appendChild(l); }
  }
  function wirePwa() {
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () { });
    }
  }

  /* ---------- تشغيل ---------- */
  function boot() {
    renderDepts();
    header(); wireFont(); wireNearest(); wireMy(); wireMyConfirm(); wirePwa();
    load().then(function (j) {
      D = j || {};
      LIVE = !!j.online;
      renderClinics(); renderDocs(); renderSpecs(); renderRad(); renderSvc(); renderContact(); fillQuick(); renderBook();
      renderDemo(); renderEmergency(); renderFab(); renderExtras(); wireSeo();
      document.documentElement.setAttribute('data-live', LIVE ? '1' : '0');
    }).catch(function () {
      D = { hospital: {}, clinics: [], doctors: [] };
      renderClinics(); renderDocs(); renderContact(); renderBook();
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
