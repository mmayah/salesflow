/* أدوات واجهة مشتركة: تنسيق، نوافذ، تنبيهات، قوائم منسدلة قابلة للبحث */
(function (root) {
  'use strict';

  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }

  function el(html) {
    var t = document.createElement('template');
    t.innerHTML = String(html).trim();
    return t.content.firstElementChild;
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function money(n) {
    var v = Number(n) || 0;
    return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function qty(n) {
    var v = Number(n) || 0;
    return Number.isInteger(v) ? String(v) : v.toFixed(2).replace(/0$/, '');
  }

  function pad(n) { return String(n).padStart(2, '0'); }

  function todayISO() {
    var d = new Date();
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  }

  function nowLocal() {
    var d = new Date();
    return todayISO() + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  }

  function fmtDateTime(s) {
    if (!s) return '';
    var d = String(s).replace('T', ' ');
    return d.slice(0, 16);
  }

  function fmtDate(s) { return String(s || '').slice(0, 10); }

  function daysUntil(dateStr) {
    if (!dateStr) return null;
    var d = new Date(String(dateStr).slice(0, 10) + 'T00:00:00');
    if (isNaN(d)) return null;
    var t = new Date(todayISO() + 'T00:00:00');
    return Math.round((d - t) / 86400000);
  }

  function debounce(fn, ms) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, ms || 200);
    };
  }

  /* ---------- التنبيهات ---------- */
  /* رسالة واحدة في كل مرة، في نفس المكان، وتختفي بعد ثانيتين (الأخطاء 4 ثوانٍ) */
  var toastTimer = null;
  function toast(msg, type, ms) {
    var box = $('#toast-root');
    if (!box) return;
    clearTimeout(toastTimer);
    box.innerHTML = '';
    var t = el('<div class="toast ' + (type || '') + '">' + esc(msg) + '</div>');
    box.appendChild(t);
    toastTimer = setTimeout(function () {
      t.style.transition = 'opacity .2s';
      t.style.opacity = '0';
      setTimeout(function () { if (t.parentNode) t.remove(); }, 220);
    }, ms || (type === 'err' ? 4000 : 2000));
  }

  /* ---------- النوافذ ---------- */
  function modal(opts) {
    opts = opts || {};
    var back = el('<div class="modal-back"></div>');
    var m = el('<div class="modal" role="dialog" aria-modal="true"></div>');
    if (opts.width) m.style.maxWidth = opts.width;
    var head = el('<div class="modal-head"><h3></h3><button class="modal-close" type="button" aria-label="إغلاق">' + root.icon('close') + '</button></div>');
    $('h3', head).textContent = opts.title || '';
    var body = el('<div class="modal-body"></div>');
    if (typeof opts.body === 'string') body.innerHTML = opts.body; else if (opts.body) body.appendChild(opts.body);
    m.appendChild(head); m.appendChild(body);
    var foot = null;
    if (opts.buttons && opts.buttons.length) {
      foot = el('<div class="modal-foot"></div>');
      opts.buttons.forEach(function (b) {
        if (b.spacer) { foot.appendChild(el('<span class="spacer"></span>')); return; }
        var btn = el('<button type="button" class="btn ' + (b.cls || 'btn-outline') + '">' + (b.icon ? root.icon(b.icon) : '') + '<span>' + esc(b.label) + '</span></button>');
        if (b.id) btn.id = b.id;
        if (b.disabled) btn.disabled = true;
        btn.addEventListener('click', function () {
          if (b.onClick) {
            var r = b.onClick(api);
            if (r === false) return;
          }
          if (b.keepOpen !== true) api.close();
        });
        foot.appendChild(btn);
      });
      m.appendChild(foot);
    }
    back.appendChild(m);
    $('#modal-root').appendChild(back);

    var closed = false;
    var api = {
      el: m, body: body, foot: foot, buttons: foot,
      close: function () {
        if (closed) return; closed = true;
        back.remove();
        document.removeEventListener('keydown', onKey);
      }
    };
    function onKey(e) {
      if (e.key === 'Escape') api.close();
    }
    document.addEventListener('keydown', onKey);
    $('.modal-close', head).addEventListener('click', api.close);
    back.addEventListener('mousedown', function (e) { if (e.target === back && opts.backdropClose !== false) api.close(); });
    if (opts.onMount) opts.onMount(body, api);
    setTimeout(function () {
      var f = body.querySelector('input:not([type=hidden]),select,textarea,button');
      if (f) f.focus();
    }, 30);
    return api;
  }

  function confirmBox(opts) {
    opts = opts || {};
    return new Promise(function (resolve) {
      var done = false;
      modal({
        title: opts.title || 'تأكيد',
        width: '440px',
        body: '<p style="margin:0;font-size:14px;line-height:1.7">' + esc(opts.message || 'هل تريد المتابعة؟') + '</p>',
        buttons: [
          { label: opts.cancelLabel || 'إلغاء', cls: 'btn-outline', onClick: function () { done = true; resolve(false); } },
          { label: opts.okLabel || 'تأكيد', cls: opts.danger ? 'btn-danger' : 'btn-primary', onClick: function () { done = true; resolve(true); } }
        ],
        onMount: function (body, api) {
          api._onClose = function () { if (!done) resolve(false); };
        }
      });
    });
  }

  /* ---------- قائمة منسدلة قابلة للبحث مع «+ جديد» ---------- */
  /* opts: {items: ()=>[{id,label,sub}], placeholder, allowEmpty, emptyLabel, onNew: async ()=>item, onChange(item), value} */

  /* زر قراءة باركود بالكاميرا — يرجع زر جاهز يتحط جنب حقل الصنف */
  function scanButton(onCode, opts) {
    opts = opts || {};
    var b = el('<button class="btn btn-outline btn-scan" type="button" title="' + esc(opts.title || 'قراءة باركود بالكاميرا') + '">' +
      (root.icon ? root.icon('camera') : '') + '<span>' + esc(opts.label || 'كاميرا') + '</span></button>');
    b.addEventListener('click', function () {
      if (!root.Scan) { toast('قارئ الباركود مش محمّل', 'err'); return; }
      root.Scan.open({ title: opts.modalTitle || 'قراءة باركود بالكاميرا', onCode: onCode });
    });
    return b;
  }

  function combo(opts) {
    opts = opts || {};
    var wrap = el('<div class="combo"><input type="text" autocomplete="off" spellcheck="false"></div>');
    var input = $('input', wrap);
    var list = el('<div class="combo-list"></div>');
    wrap.appendChild(list);
    var selected = null;
    var activeIdx = -1;
    var visible = [];

    input.placeholder = opts.placeholder || '';

    function items() { return (opts.items ? opts.items() : []) || []; }

    function open() {
      render(input.value.trim());
      wrap.classList.add('open');
    }
    function close() { wrap.classList.remove('open'); activeIdx = -1; }

    function render(filter) {
      list.innerHTML = '';
      var all = items();
      var f = (filter || '').toLowerCase();
      visible = all.filter(function (it) {
        if (!f) return true;
        return (String(it.label) + ' ' + (it.sub || '') + ' ' + (it.search || '')).toLowerCase().indexOf(f) >= 0;
      }).slice(0, 200);
      if (opts.allowEmpty && !f) {
        var e = el('<div class="combo-opt" data-empty="1"><span>' + esc(opts.emptyLabel || 'بدون') + '</span></div>');
        e.addEventListener('click', function () { setValue(null); close(); });
        list.appendChild(e);
      }
      if (!visible.length && !f) {
        list.appendChild(el('<div class="combo-empty">لا توجد عناصر — استخدم «+ جديد»</div>'));
      }
      visible.forEach(function (it, i) {
        var row = el('<div class="combo-opt" data-i="' + i + '"><span>' + esc(it.label) + '</span>' +
          (it.sub ? '<span class="sub">' + esc(it.sub) + '</span>' : '') + '</div>');
        row.addEventListener('mousedown', function (e) { e.preventDefault(); pick(it); });
        list.appendChild(row);
      });
      if (opts.onNew && (!visible.length || f)) {
        var label = f ? '+ إضافة «' + filter.trim() + '»' : '+ جديد';
        var nb = el('<div class="combo-opt combo-new" data-new="1"><span>' + esc(label) + '</span></div>');
        nb.addEventListener('mousedown', function (e) { e.preventDefault(); createNew(filter.trim()); });
        list.appendChild(nb);
      }
    }

    function pick(it) {
      setValue(it);
      close();
      if (opts.onChange) opts.onChange(it);
    }

    function createNew(presetName) {
      if (!opts.onNew) return;
      close();
      Promise.resolve(opts.onNew(presetName)).then(function (created) {
        if (created) {
          setValue(created);
          if (opts.onChange) opts.onChange(created);
          input.focus();   /* نرجع لنفس النقطة والعنصر مختار */
        } else {
          input.focus();
        }
      }).catch(function (e) { toast(e.message || 'تعذّرت الإضافة', 'err'); });
    }

    function setValue(it) {
      selected = it || null;
      input.value = it ? it.label : '';
      wrap.dataset.value = it ? String(it.id) : '';
      if (opts.onChange && !it && opts.allowEmpty) opts.onChange(null);
    }

    input.addEventListener('click', open);
    input.addEventListener('input', function () { selected = null; wrap.dataset.value = ''; render(input.value.trim()); wrap.classList.add('open'); });
    input.addEventListener('blur', function () { setTimeout(close, 120); });
    input.addEventListener('keydown', function (e) {
      var rows = $$('.combo-opt:not([data-new])', list);
      if (e.key === 'ArrowDown') { e.preventDefault(); activeIdx = Math.min(activeIdx + 1, rows.length - 1); mark(rows); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); activeIdx = Math.max(activeIdx - 1, 0); mark(rows); }
      else if (e.key === 'Enter') {
        e.preventDefault();
        if (activeIdx >= 0 && visible[activeIdx]) pick(visible[activeIdx]);
        else if (visible.length === 1) pick(visible[0]);
        else if (opts.onNew && input.value.trim()) createNew(input.value.trim());
      } else if (e.key === 'Escape') { close(); }
    });
    function mark(rows) {
      rows.forEach(function (r, i) { r.classList.toggle('active', i === activeIdx); });
      if (rows[activeIdx]) rows[activeIdx].scrollIntoView({ block: 'nearest' });
    }

    wrap.getValue = function () { return selected; };
    wrap.getId = function () { return selected ? selected.id : null; };
    wrap.setValue = setValue;
    wrap.refresh = function () { if (wrap.classList.contains('open')) render(input.value.trim()); };
    wrap.input = input;
    if (opts.value) setValue(opts.value);
    return wrap;
  }

  function badgeForType(type) {
    var map = {
      sale: ['بيع', 'green'], sale_return: ['مرتجع بيع', 'orange'],
      purchase: ['شراء', 'blue'], purchase_return: ['مرتجع شراء', 'red']
    };
    return map[type] || [type, ''];
  }

  root.U = {
    $: $, $$: $$, el: el, esc: esc, money: money, qty: qty, pad: pad,
    todayISO: todayISO, nowLocal: nowLocal, fmtDateTime: fmtDateTime, fmtDate: fmtDate, daysUntil: daysUntil,
    debounce: debounce, toast: toast, modal: modal, confirm: confirmBox, combo: combo, badgeForType: badgeForType, scanButton: scanButton
  };
})(window);
