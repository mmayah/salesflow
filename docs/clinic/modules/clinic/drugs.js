/* ============================================================
   وحدة العيادة — شاشة الأدوية (قائمة الروشتة)
   ============================================================ */
(function (C) {
  'use strict';
  const A = C.bridge();

function drugRowsHTML() {
  const term = A.dSearch.trim().toLowerCase();
  let list = A.db.drugs.slice();
  if (term) list = list.filter(d => (d.name || '').toLowerCase().includes(term) ||
    (d.ingredient || '').toLowerCase().includes(term) || (d.spec || '').includes(term));
  if (A.dSpec) list = list.filter(d => (d.spec || 'عام') === A.dSpec);
  list.sort((a, b) => (a.spec || '').localeCompare(b.spec || '') || a.name.localeCompare(b.name));
  if (!list.length) return A.emptyBox('💊', 'مفيش أدوية', 'ضيف أول دواء بالزرار فوق.');
  const CAP = 80;
  const shown = list.slice(0, CAP);
  const more = list.length > CAP ? '<div class="muted-count">بيظهر أول ' + CAP + ' من ' + list.length + ' دواء — اكتب في البحث أو اختار تخصص لتضييق النتيجة.</div>' : '';
  return more + '<div class="list">' + shown.map(d =>
    '<div class="row drug-row" data-act="edit-drug" data-id="' + d.id + '">' +
    '<div class="rmain"><b>' + A.esc(d.name) + '</b>' +
    '<span>' + A.esc(d.form) + (d.spec ? ' · ' + A.esc(d.spec) : '') + (d.ingredient ? ' · ' + A.esc(d.ingredient) : '') + ' · ' + A.esc([d.dose, d.freq, d.dur].filter(Boolean).join(' / ')) + '</span></div>' +
    '<div class="racts">' + (d.custom ? '<span class="chip soft">مضاف</span>' : '') + '<span class="chev">‹</span></div></div>').join('') + '</div>';
}

function viewDrugs() {
  return '<div class="page">' +
    '<div class="page-head"><h1>الأدوية</h1><button class="btn primary" data-act="add-drug">＋ دواء جديد</button></div>' +
    '<p class="hint">القوائم دي اللي الدكتور بيختار منها في الروشتة. ضيف أدوية تخصصك بجرعاتها الافتراضية عشان الكتابة تبقى أسرع.</p>' +
    '<div class="search"><input id="dSearch" type="search" placeholder="ابحث باسم الدواء" value="' + A.esc(A.dSearch) + '"></div>' +
    '<div class="chips filter">' + ['', ...A.SPECIALTIES].map(s => '<button class="chip ' + (A.dSpec === s ? 'on' : '') + '" data-act="filter-spec" data-spec="' + A.esc(s) + '">' + A.esc(s || 'الكل') + '</button>').join('') + '</div>' +
    '<div class="muted-count" id="dCount">' + A.db.drugs.filter(d => !A.dSpec || (d.spec || 'عام') === A.dSpec).length + ' دواء</div>' +
    '<div id="dList">' + drugRowsHTML() + '</div>' +
    '</div>';
}

function drugSheet(id) {
  const d = id ? A.drugOf(id) : { form: 'قرص', spec: A.db.clinic.spec || 'عام', dose: 'قرص', freq: '3 مرات يوميًا', dur: '5 أيام', route: 'عن طريق الفم', active: true };
  const body =
    A.field('اسم الدواء *', A.input('name', d.name, 'placeholder="مثال: أموكسيسيلين 500 مجم"')) +
    '<div class="grid2">' +
    A.field('الشكل', A.select('form', A.FORMS, d.form || 'قرص')) +
    A.field('التخصص', A.select('spec', A.SPECIALTIES, d.spec || 'عام')) +
    '</div>' +
    '<div class="grid2">' +
    A.field('الجرعة الافتراضية', A.select('dose', [''].concat(A.DOSES[d.form || 'قرص']), d.dose)) +
    A.field('التكرار', A.select('freq', [''].concat(A.FREQS), d.freq)) +
    A.field('المدة', A.select('dur', [''].concat(A.DURS), d.dur)) +
    A.field('الطريقة', A.select('route', [''].concat(A.ROUTES), d.route)) +
    '</div>' +
    '<label class="check"><input type="checkbox" data-f="active"' + (d.active !== false ? ' checked' : '') + '> ظاهر في قائمة الروشتة</label>' +
    (id ? '<div class="danger-zone"><button class="btn danger sm" data-act="del-drug" data-id="' + id + '">حذف الدواء من القائمة</button></div>' : '');
  A.sheet(id ? 'تعديل الدواء' : 'دواء جديد', body, { saveAct: 'save-drug', saveLabel: 'حفظ' });
  A.q('#sheetHost').dataset.did = id || '';
  const formSel = A.q('#sheetHost [data-f="form"]');
  formSel.addEventListener('change', () => {
    const s = A.q('#sheetHost [data-f="dose"]');
    s.innerHTML = [''].concat(A.DOSES[formSel.value] || A.DOSES['قرص']).map(o => '<option value="' + A.esc(o) + '">' + A.esc(o || '—') + '</option>').join('');
  });
}

function saveDrug() {
  const f = A.collect(A.q('#sheetHost'));
  const id = A.q('#sheetHost').dataset.did;
  if (!f.name) { A.toast('اكتب اسم الدواء'); return; }
  if (id) {
    Object.assign(A.drugOf(id), { name: f.name, form: f.form, spec: f.spec, dose: f.dose, freq: f.freq, dur: f.dur, route: f.route, active: !!f.active, updatedAt: A.nowISO() });
  } else {
    const d = { id: A.uid('d'), name: f.name, form: f.form, spec: f.spec, dose: f.dose, freq: f.freq, dur: f.dur, route: f.route, active: !!f.active, custom: true, createdAt: A.nowISO() };
    A.db.drugs.push(d);
    // if opened from the visit screen, add it as a line
    if (A.draft && A.q('#sheetHost').dataset.fromVisit === '1') {
      A.draft.lines.push({ drugId: d.id, dose: d.dose, freq: d.freq, dur: d.dur, route: d.route, note: '' });
    }
  }
  A.save(); A.closeSheet(); A.render();
  A.audit('حفظ دواء', (f.name || ''));
  A.toast('تم حفظ الدواء');
}

  C.addScreen('drugs', viewDrugs, 'clinic');

  C.addActions({
    "add-drug": async function (el, id) { drugSheet(''); A.q('#sheetHost').dataset.fromVisit = A.draft ? '1' : '0'; },
    "edit-drug": async function (el, id) { drugSheet(id); },
    "save-drug": async function (el, id) { saveDrug(); },
    "del-drug": async function (el, id) { {
        if (!(await A.uiConfirm('حذف الدواء من القائمة؟', 'الروشتات القديمة مش هتتأثر.', { danger: true, okText: 'احذف' }))) return;
        A.db.drugs = A.db.drugs.filter(d => d.id !== id); A.save(); A.closeSheet(); A.render(); A.audit('حذف دواء', id); A.toast('تم الحذف'); return;
      } },
    "filter-spec": async function (el, id) { A.dSpec = el.dataset.spec; A.render(); },
  });

  C.addInput('dSearch', function (ev) {A.dSearch = ev.target.value;
  const l = A.q('#dList'), c = A.q('#dCount');
  if (l) l.innerHTML = drugRowsHTML();
  if (c) c.textContent = A.db.drugs.filter(d => (!A.dSpec || (d.spec || 'عام') === A.dSpec) && (!A.dSearch.trim() || (d.name || '').toLowerCase().includes(A.dSearch.trim().toLowerCase()))).length + ' دواء'; });
})(window.ClinicCore);
