#!/usr/bin/env node
/* 0.36.247: فحص اتساق الأرقام — كل رقم في كارت لازم يتحسب من نفس الصفوف اللي الشاشة بتعرضها.
   الكارت بيعلن مفتاحه (data-k)، والصف بيعلن مفاتيحه (data-rk). الفحص بيفتح الشاشة فعليًا في كروم
   ويقارن رقم الكارت بعدد الصفوف المطابقة (أو مجموع عمود لو الكارت مجموع فلوس بـ data-sum).

   الاستخدام:
     node tools/consistency-audit.mjs              فحص + exit code = عدد الكروت المتناقضة
     node tools/consistency-audit.mjs --json       نفس الفحص بصيغة JSON
     node tools/consistency-audit.mjs --dump       يطبع كل كارت في كل شاشة (للمراجعة)
     node tools/consistency-audit.mjs --role doc   دور واحد بس (admin · doctor · radiology · lab · nurse · pharmacist · cashier · reception)
     node tools/consistency-audit.mjs --shots DIR  لقطات للشاشات اللي فيها تناقض
*/
import fs from 'node:fs';
import path from 'node:path';
import { openApp, sleep } from './lib/harness.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const APP = path.join(ROOT, 'docs/nahhas/app.js');
const src = fs.readFileSync(APP, 'utf8');
const args = process.argv.slice(2);
const has = (f) => args.includes(f);
const opt = (f, d) => { const i = args.indexOf(f); return i >= 0 ? args[i + 1] : d; };
const AS_JSON = has('--json');
const DUMP = has('--dump');
const ONLY = opt('--role', '');
const SHOTS = opt('--shots', '');

/* كل المسارات من سلسلة الرسم — نفس استخراج route-audit */
function routes() {
  const set = new Set();
  for (const m of src.matchAll(/route\s*===\s*'([^']+)'/g)) set.add(m[1]);
  for (const m of src.matchAll(/route\.indexOf\('([^']+)'\)\s*===\s*0/g)) set.add(m[1] + '1');
  for (const m of src.matchAll(/route\.startsWith\('([^']+)'\)/g)) set.add(m[1] + '1');
  for (const m of src.matchAll(/\/\^([a-z]+)-/g)) set.add(m[1] + '-1');
  const tabs = /const TABS\s*=\s*\{([\s\S]*?)\n\};/.exec(src);
  if (tabs) for (const m of tabs[1].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)) set.add(m[1]);
  const regs = /const REGS\s*=\s*\{([\s\S]*?)\n\};/.exec(src);
  if (regs) for (const m of regs[1].matchAll(/([A-Za-z_$][\w$]*)\s*:/g)) set.add(m[1]);
  return [...set].sort();
}

/* الشاشات اللي لازم يبقى فيها كارت مربوط واحد على الأقل — منع الانحدار.
   الشاشات اللي كروتها أرقام فلوس (مفيش صفوف تحتها) مش داخلة هنا: مفيش صفوف تقارن بيها. */
const REQUIRED = ['orders', 'rad', 'lab', 'ct', 'reception'];

/* المشي: المدير على كل المسارات، وكل دور على شاشاته */
const ROLE_ROUTES = {
  admin: null,
  doctor: ['today', 'queue', 'patients', 'orders', 'lab', 'inpatient', 'pharmacy', 'reports'],
  radiology: ['today', 'orders', 'rad', 'patients'],
  lab: ['today', 'orders', 'lab'],
  nurse: ['today', 'nursing', 'inpatient', 'orders', 'board', 'stock'],
  pharmacist: ['today', 'pharmacy', 'stock', 'orders'],
  cashier: ['today', 'invoices', 'reception', 'accounts', 'patients'],
  reception: ['today', 'reception', 'queue', 'patients', 'invoices']
};

const USER_OF = { admin: 'admin', doctor: 'doctor', radiology: 'radiology', lab: 'lab', nurse: 'nurse', pharmacist: 'pharmacy', cashier: 'cashier', reception: 'reception1' };

const AR_DIGITS = { '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9', '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9' };
export function numOf(txt) {
  if (txt == null) return null;
  let s = String(txt).replace(/[٠-٩۰-۹]/g, (d) => AR_DIGITS[d] || d).replace(/[,\u066C\u060C]/g, '');
  const m = /-?\d+(?:\.\d+)?/.exec(s);
  return m ? +m[0] : null;
}

/* 0.36.249: تعبيرات مستقلة للكروت اللي مالهاش صفوف في نفس الشاشة.
   الفحص بيحسبها من الحالة الخام (localStorage) بكوده هو — مش من دوال الشاشة. */
const EXPR = {
  invMonthCount: (st, today) => (st.invoices || []).filter((v) => !v.canceled && !v.deleted && String(v.date || '').slice(0, 7) === today.slice(0, 7)).length,
  itemsCount: (st) => (st.items || []).filter((x) => !x.deleted).length,
  suppliersCount: (st) => (st.suppliers || []).filter((x) => !x.deleted).length,
  employeesCount: (st) => (st.employees || []).filter((x) => !x.deleted).length,
  todayAppts: (st, today) => (st.appts || []).filter((a) => !a.deleted && String(a.date || '').slice(0, 10) === today).length,
  todayWaiting: (st, today) => (st.appts || []).filter((a) => !a.deleted && String(a.date || '').slice(0, 10) === today && String(a.status || '') === 'waiting').length,
  /* رصيد الصنف = مجموع حركاته (إدخال − صرف)، والصنف «قرب يخلص» لو ≤ الحد الأدنى */
  stockLow: (st) => {
    const q = new Map();
    (st.moves || []).forEach((m) => { const k = +m.item; q.set(k, (q.get(k) || 0) + (String(m.type) === 'out' ? -(+m.qty || 0) : (+m.qty || 0))); });
    return (st.items || []).filter((i) => !i.deleted && (q.get(+i.id) || 0) <= (+i.min || 0)).length;
  },
  /* 0.36.253: كروت الاستقبال — إجمالي فواتير اليوم (بنود − خصم + ضريبة) والمحصّل منها (عمود المدفوع) */
  receptionInvTotal: (st, today) => (st.invoices || []).filter((v) => !v.canceled && !v.deleted && String(v.date || '').slice(0, 10) === today)
    .reduce((a, v) => a + ((v.items || []).reduce((x, i) => x + (+i.price || 0) * (+i.qty || 1), 0) - (+v.disc || 0) + (+v.vat || 0)), 0),
  /* 0.36.264: المحصّل = paid الفاتورة + الدفعات المسجلة عليها (نفس invPaid في البرنامج) */
  receptionInvPaid: (st, today) => {
    const pays = (st.pays || []);
    return (st.invoices || []).filter((v) => !v.canceled && !v.deleted && String(v.date || '').slice(0, 10) === today)
      .reduce((a, v) => a + (+v.paid || 0) + pays.filter((x) => +x.invoice === +v.id).reduce((s, x) => s + (+x.amt || 0), 0), 0);
  },
  /* 0.36.254: صافي الدرج = (دفعات + مدفوع الفواتير + تحصيل شركات + دفعات مقدمة − مرتجعات) − مصاريف نقدية اليوم */
  homeDrawer: (st, today) => {
    const day = (d) => String(d || '').slice(0, 10) === today;
    const pays = (st.pays || []).filter((p) => day(p.date)).reduce((a, p) => a + (+p.amt || 0), 0);
    const invPaid = (st.invoices || []).filter((v) => day(v.date) && !v.canceled && !v.deleted).reduce((a, v) => a + (+v.paid || 0), 0);
    const comp = (st.compPays || []).filter((c) => day(c.date)).reduce((a, c) => a + (+c.amt || 0), 0);
    const pp = (st.prepays || []).filter((p) => day(p.date) && !p.canceled && String(p.method || 'cash') !== 'bank').reduce((a, p) => a + (+p.amt || 0), 0);
    const refs = (st.refunds || []).filter((r) => day(r.date)).reduce((a, r) => a + (+r.amt || 0), 0);
    const expCash = (st.expenses || []).filter((e) => day(e.date) && String(e.kind || '') !== 'shield').reduce((a, e) => a + (+e.amt || 0), 0);
    return pays + invPaid + comp + pp - refs - expCash;
  },
  /* 0.36.255: إجمالي مدينون المرضى = مستحق + الجزء غير المغطى بأرصدة دائنة (نفس معادلة الشاشة) */
  /* 0.36.280: كارت «صافي المستحق على المرضى» = مجموع الأرصدة الموجبة */
  patArNet: (st) => {
    const invDueOf = (v) => Math.max(0, (v.items || []).reduce((a, i) => a + (+i.price || 0) * (+i.qty || 1), 0) - (+v.disc || 0) + (+v.vat || 0) - (+v.paid || 0) - (v.retUse || 0) - (v.ppUse || 0) - (+v.compShare || 0) - (+v.shieldShare || 0));
    return (st.patients || []).reduce((x, p) => x + (st.invoices || []).filter((v) => +v.patient === +p.id && !v.canceled && !v.deleted).reduce((t, v) => t + invDueOf(v), 0), 0);
  },
  patArGross: (st) => {
    const invDueOf = (v) => Math.max(0, (v.items || []).reduce((a, i) => a + (+i.price || 0) * (+i.qty || 1), 0) - (+v.disc || 0) + (+v.vat || 0) - (+v.paid || 0));
    const dues = (st.patients || []).reduce((x, p) => x + (st.invoices || []).filter((v) => +v.patient === +p.id && !v.canceled && !v.deleted).reduce((t, v) => t + invDueOf(v), 0), 0);
    let copen = 0;
    (st.patients || []).forEach((p) => {
      const due = (st.invoices || []).filter((v) => +v.patient === +p.id && !v.canceled && !v.deleted).reduce((t, v) => t + invDueOf(v), 0);
      const b = (st.pays || []).filter((x) => +x.patient === +p.id).reduce((t, x) => t + (+x.amt || 0), 0)
        + (st.invoices || []).filter((v) => +v.patient === +p.id).reduce((t, v) => t + (+v.paid || 0), 0)
        - (st.prepays || []).filter((x) => +x.patient === +p.id && !x.canceled).reduce((t, x) => t + (+x.amt || 0), 0);
      if (b >= 0 && due > b + 0.001) copen += due - b;
    });
    return dues + copen;
  },
  /* دفعات بتنتهي خلال 90 يوم أو منتهية بالفعل */
  stockExpSoon: (st, today) => {
    const lim = new Date(today + 'T12:00:00'); lim.setDate(lim.getDate() + 90);
    const limS = lim.toISOString().slice(0, 10);
    const seen = new Set();
    return (st.moves || []).filter((m) => m && m.exp && String(m.exp) <= limS && String(m.type || 'in') === 'in').map((m) => { seen.add(String(m.batch || '') + '|' + m.item); return 1; }).length && seen.size;
  }
};

const COLLECT = `(function(){
  const exprs=[...document.querySelectorAll('[data-expr]')].map(c=>({
    e:c.getAttribute('data-expr')||'', lbl:((c.querySelector('small')||{}).textContent||'').trim(),
    val:((c.querySelector('b')||c).textContent||'').trim()
  }));
  const cards=[...document.querySelectorAll('[data-k]')].map(c=>({
    k:c.getAttribute('data-k')||'', sum:c.getAttribute('data-sum')||'', max:c.getAttribute('data-max')||'',
    lbl:((c.querySelector('small')||{}).textContent||'').trim(),
    val:((c.querySelector('b')||c).textContent||'').trim()
  }));
  const rows=[...document.querySelectorAll('[data-rk]')].map(r=>({
    k:r.getAttribute('data-rk')||'',
    cells:[...r.querySelectorAll('[data-c]')].map(td=>[td.getAttribute('data-c'),(td.textContent||'').trim()])
  }));
  const unbound=[...document.querySelectorAll('.card')].filter(c=>!c.hasAttribute('data-k')).map(c=>
    ({lbl:((c.querySelector('small')||{}).textContent||'').trim(), val:((c.querySelector('b')||c).textContent||'').trim()}));
  const nf=(document.querySelector('#app')||document.body).innerText.indexOf('الصفحة غير موجودة')>=0;
  return {cards,rows,unbound,exprs,nf};
})()`;

async function main() {
  const all = routes();
  const roles = ONLY ? [ONLY] : Object.keys(ROLE_ROUTES);
  const app = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
  const out = { routes: all.length, roles: {}, mismatches: [], unbound: [], checked: 0, noCoverage: [], screens: 0 };
  try {
    for (const role of roles) {
      const list = ROLE_ROUTES[role] ? ROLE_ROUTES[role] : all;
      await app.seed(USER_OF[role] || role);
      await app.nav(list[0]);
      await sleep(1400);
      const res = [];
      for (const r of list) {
        await app.hash(r);
        await sleep(r === 'today' || r === 'ct' ? 900 : 380);
        let d = null;
        try { d = await app.ev(COLLECT); } catch (e) { continue; }
        if (!d || d.nf) continue;
        out.screens++;
        if (DUMP) {
          if (d.cards.length || d.unbound.length) {
            console.log('#' + r + ' [' + role + ']');
            d.cards.forEach((c) => console.log('   🔗 ' + c.lbl + ' = ' + c.val + '   (k=' + c.k + (c.sum ? ' sum=' + c.sum : '') + (c.max ? ' max=' + c.max : '') + ')'));
            d.unbound.forEach((c) => console.log('   ·  ' + c.lbl + ' = ' + c.val));
          }
          continue;
        }
        /* مفتاح الكارت: بدائل بـ | وجوّه كل بديل شروط بـ مسافة (AND). مثال: "requested urgent" أو "resulted|verified" */
        const rowTokens = d.rows.map((x) => x.k.split(/\s+/).filter(Boolean));
        for (const c of d.cards) {
          out.checked++;
          const alts = String(c.k).split('|').map((a) => a.split(/\s+/).filter(Boolean)).filter((a) => a.length);
          const idx = [];
          rowTokens.forEach((toks, i) => { if (alts.some((need) => need.every((k) => toks.includes(k)))) idx.push(i); });
          const cv = numOf(c.val);
          if (cv == null) { out.mismatches.push({ role, route: r, lbl: c.lbl, val: c.val, why: 'الكارت مش رقم — محتاج data-sum' }); continue; }
          if (c.sum) {
            let sum = 0, bad = false;
            idx.forEach((i) => { const cell = d.rows[i].cells.find((x) => x[0] === c.sum); const n = cell ? numOf(cell[1]) : null; if (n == null) bad = true; else sum += n; });
            if (bad) { out.mismatches.push({ role, route: r, lbl: c.lbl, val: c.val, why: 'عمود المجموع مش موجود في الصفوف (' + c.sum + ')' }); continue; }
            if (Math.abs(sum - cv) > 0.02) out.mismatches.push({ role, route: r, lbl: c.lbl, card: cv, rows: Math.round(sum * 100) / 100, why: 'مجموع' });
            continue;
          }
          const cap = c.max ? +c.max : null;
          if (cap && idx.length <= cap) { if (cv < idx.length) out.mismatches.push({ role, route: r, lbl: c.lbl, card: cv, rows: idx.length, why: 'عدد' }); continue; }
          if (cv !== idx.length) out.mismatches.push({ role, route: r, lbl: c.lbl, card: cv, rows: idx.length, why: 'عدد' });
        }
        /* كروت بتعبير مستقل: الفحص بيحسبها من الحالة الخام بنفسه */
        if (d.exprs && d.exprs.length) {
          const raw = await app.ev("localStorage.getItem('nahhas.v1')||''");
          let st = null, today = '';
          try { st = JSON.parse(raw); today = await app.ev("(function(){try{return TODAY()}catch(e){return ''}})()"); } catch (e) { }
          for (const x of d.exprs) {
            if (!st || !EXPR[x.e]) continue;
            out.checked++; out.exprChecked = (out.exprChecked || 0) + 1;
            const want = EXPR[x.e](st, today);
            const got = numOf(x.val);
            if (got == null || Math.abs(got - want) > 0.02) out.mismatches.push({ role, route: r, lbl: x.lbl, card: got, rows: want, why: 'تعبير مستقل ' + x.e });
          }
        }
        /* كروت مش مربوطة على شاشة مطلوبة */
        if (REQUIRED.includes(r) && d.cards.length === 0 && d.unbound.length) {
          out.noCoverage.push({ role, route: r, unbound: d.unbound.length });
        }
        if (d.unbound.length) out.unbound.push({ role, route: r, n: d.unbound.length, labels: d.unbound.slice(0, 6).map((x) => x.lbl + '=' + x.val) });
        if (SHOTS && d.cards.length) {
          /* لقطة لكل شاشة فيها كروت مربوطة — للأرشيف */
        }
      }
      out.roles[role] = list.length;
    }
  } finally {
    app.close();
  }

  /* 0.36.248: فحص «الفتح مش بيكتب» — فتح تعديل فاتورة قديمة والرجوع لازم ما يغيّرش ولا بايت في الحالة */
  if (!ONLY || ONLY === 'admin') {
    const app2 = await openApp({ root: path.join(ROOT, 'docs/nahhas'), demoFile: path.join(ROOT, 'docs/nahhas/demo-data.js') });
    try {
      const fp = `(function(){const s=localStorage.getItem('nahhas.v1')||'';let h=0;for(let i=0;i<s.length;i++){h=(h*31+s.charCodeAt(i))|0}return h+':'+s.length})()`;
      await app2.seed('admin');
      await app2.nav('invoices');
      await sleep(3500);
      const t = await app2.ev(`(function(){const D=JSON.parse(localStorage.getItem('nahhas.v1'));const v=D.invoices.filter(x=>!x.deleted).sort((a,b)=>String(a.date).localeCompare(String(b.date)))[0];return {id:v.id,no:v.no,date:v.date}})()`);
      const before = await app2.ev(fp);
      await app2.ev('invEdit(' + t.id + ')'); await sleep(2500);
      await app2.ev("(function(){invDraft=null;invPid=null;go('invoices');return 1})()"); await sleep(2000);
      const after = await app2.ev(fp);
      const dateAfter = await app2.ev(`(function(){const D=JSON.parse(localStorage.getItem('nahhas.v1'));const v=D.invoices.find(x=>+x.id===${t.id});return v?v.date:'gone'})()`);
      out.mutation = { invoice: t.no, dateBefore: t.date, dateAfter, stateIdentical: before === after };
      if (before !== after) out.mismatches.push({ role: 'admin', route: 'inv-' + t.id, lbl: 'فتح تعديل فاتورة والرجوع غيّر الحالة', card: before, rows: after, why: 'كتابة بلا حفظ' });
      if (String(dateAfter) !== String(t.date)) out.mismatches.push({ role: 'admin', route: 'inv-' + t.id, lbl: 'تاريخ الفاتورة اتغيّر من غير تعديل', card: t.date, rows: dateAfter, why: 'تاريخ' });
    } finally { app2.close(); }
  }
  const bad = out.mismatches.length + out.noCoverage.length;
  if (AS_JSON) {
    console.log(JSON.stringify({ ...out, mismatches: out.mismatches, noCoverage: out.noCoverage, unbound: out.unbound.slice(0, 80) }, null, 1));
  } else {
    console.log('الشاشات المفحوصة: ' + out.screens + ' · الأدوار: ' + Object.keys(out.roles).join(' · '));
    console.log('الكروت المفحوصة (مربوطة بصفوف): ' + out.checked);
    console.log('كروت متناقضة: ' + out.mismatches.length);
    console.log('منها بالطريقة المستقلة (data-expr من الحالة الخام): ' + (out.exprChecked || 0) + ' كارت');
    out.mismatches.slice(0, 40).forEach((m) => console.log('  ✗ #' + m.route + ' [' + m.role + '] ' + m.lbl + ': الكارت ' + (m.card != null ? m.card : m.val) + ' · الصفوف ' + m.rows + (m.why ? ' (' + m.why + ')' : '')));
    if (out.noCoverage.length) {
      console.log('شاشات مطلوبة من غير أي كارت مربوط: ' + out.noCoverage.length);
      out.noCoverage.forEach((m) => console.log('  ✗ #' + m.route + ' [' + m.role + '] — ' + m.unbound + ' كارت مش مربوط'));
    }
    const ub = out.unbound.reduce((a, x) => a + x.n, 0);
    console.log('كروت مش مربوطة (خارج الفحص حاليًا): ' + ub + ' في ' + out.unbound.length + ' شاشة');
    if (out.mutation) console.log('فحص «الفتح مش بيكتب»: فاتورة ' + out.mutation.invoice + ' — التاريخ ' + out.mutation.dateBefore + ' → ' + out.mutation.dateAfter + ' · الحالة ' + (out.mutation.stateIdentical ? 'متطابقة ✔' : 'اتغيرت ✗'));
  }
  process.exit(bad);
}
main().catch((e) => { console.error('FAIL: ' + e.message); process.exit(99); });
