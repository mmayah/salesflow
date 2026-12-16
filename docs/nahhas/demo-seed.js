/* النسخة التجريبية الأونلاين: تحميل بيانات تجريبية تلقائيًا في نسخة الويب فقط.
   - السيرفر المحلي (localhost / 127.0.0.1) ما بيسيدش أبدًا.
   - لو فيه بيانات موجودة أصلًا، ما بنكتبش فوقها.
   - زر واحد في الشريط يمسح التجريبي ويفتح فاضي. */
(function () {
  var K = 'nahhas.v1', UK = 'nahhas.users', SK = 'nahhas.session', OFF = 'nh.demo.off';
  var isPages = /\.github\.io$/i.test(location.hostname);
  if (!isPages) return;                       /* الويب المنشور بس */
  try { if (localStorage.getItem(OFF) === '1') return; } catch (e) { return; }
  var D = window.__NH_DEMO_DATA;
  if (!D || !D.state) return;
  var cur = null;
  try { cur = JSON.parse(localStorage.getItem(K) || 'null'); } catch (e) { cur = null; }
  var hasData = !!(cur && Array.isArray(cur.patients) && cur.patients.length > 0);
  if (!hasData) {
    try {
      localStorage.setItem(K, JSON.stringify(D.state));
      localStorage.setItem(UK, JSON.stringify({ ver: 1, users: D.users }));
      localStorage.setItem(SK, JSON.stringify({ u: D.session, t: Date.now() }));
      localStorage.setItem('nh.demo', '1');
    } catch (e) {}
  }
  function bar() {
    if (!isPages) return;
    if (document.getElementById('nh-demo-bar')) return;
    var b = document.createElement('div');
    b.id = 'nh-demo-bar';
    b.setAttribute('dir', 'rtl');
    b.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:99998;background:#FEF3C7;color:#7A4B00;' +
      'border-bottom:1px solid #E9C46A;font:600 12px/1.4 Cairo,system-ui,Tahoma,sans-serif;display:flex;' +
      'gap:8px;align-items:center;justify-content:center;padding:3px 8px;flex-wrap:nowrap;white-space:nowrap;overflow:hidden';
    var sp = document.createElement('span');
    sp.textContent = 'نسخة تجريبية — بيانات وهمية';
    var bt = document.createElement('button');
    bt.textContent = 'ابدأ فاضي (امسح التجريبي)';
    bt.style.cssText = 'font:inherit;background:#fff;color:#7A4B00;border:1px solid #E9C46A;border-radius:8px;padding:2px 10px;cursor:pointer';
    bt.onclick = function () {
      try {
        localStorage.removeItem(K); localStorage.removeItem(UK); localStorage.removeItem(SK);
        localStorage.removeItem('nh.demo'); localStorage.setItem(OFF, '1');
      } catch (e) {}
      location.replace(location.pathname);
    };
    b.appendChild(sp); b.appendChild(bt);
    document.body.insertBefore(b, document.body.firstChild);
    /* الدرج لازم يبقى فوق شريط الديمو عشان عنوانه وزرار إغلاقه يبانوا */
    var st0 = document.createElement('style');
    st0.textContent = '.pdr{z-index:100000!important}';
    document.head.appendChild(st0);
    function fit() {
      try {
        var h = b.offsetHeight || 30;
        document.body.style.setProperty('padding-top', h + 'px', 'important');
        /* الهيدر لاصق (sticky) — لازم ينزل تحت الشريط */
        var hd = document.querySelector('header');
        if (hd) hd.style.setProperty('top', h + 'px', 'important');
        var sub = document.getElementById('subtabs');
        if (sub) sub.style.setProperty('top', h + 'px', 'important');
      } catch (e) {}
    }
    fit();
    window.addEventListener('resize', fit);
    setTimeout(fit, 300); setTimeout(fit, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bar);
  else bar();
})();
