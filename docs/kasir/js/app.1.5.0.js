/* تشغيل البرنامج: الدخول، القائمة، التنقل بين الشاشات */
(function (root) {
  'use strict';
  var U = root.U;

  var MENU = [
    { label: 'الرئيسية', icon: 'home', screen: 'sale' },
    {
      label: 'الأصناف', icon: 'box', children: [
        { label: 'اضافة صنف', icon: 'plus', action: 'new-item' },
        { label: 'اصناف انتهت / قاربت', icon: 'alert', screen: 'items', params: { filter: 'expiring' } },
        { label: 'حركة صنف', icon: 'activity', screen: 'item-moves' },
        { label: 'تعديل الصنف', icon: 'edit', screen: 'items' },
        { label: 'تحت التصنيع', icon: 'box', screen: 'wip' },
        { label: 'استيراد أصناف من إكسيل', icon: 'upload', screen: 'items', params: { openImport: true } }
      ]
    },
    { label: 'مصروفات', icon: 'wallet', screen: 'expenses' },
    {
      label: 'الحركة اليومية', icon: 'activity', children: [
        { label: 'المبيعات', icon: 'cart', screen: 'invoices', params: { type: 'sale', period: 'today' } },
        { label: 'مرتجع بيع', icon: 'refresh2', screen: 'invoices', params: { type: 'sale_return', period: 'today' } },
        { label: 'المصروفات', icon: 'wallet', screen: 'expenses', params: { period: 'today' } },
        { label: 'مشتريات', icon: 'truck', screen: 'purchase', params: { type: 'purchase' } },
        { label: 'مرتجعات', icon: 'refresh2', screen: 'purchase', params: { type: 'purchase_return' } }
      ]
    },
    {
      label: 'المخازن', icon: 'warehouse', children: [
        { label: 'نقل الاصناف بين المخازن', icon: 'truck', screen: 'transfer' },
        { label: 'جرد المخازن', icon: 'clip', screen: 'stocktake' },
        { label: 'اضافة مخزن', icon: 'plus', action: 'new-warehouse' }
      ]
    },
    {
      label: 'الفواتير', icon: 'invoice', children: [
        { label: 'انشاء فاتورة', icon: 'plus', screen: 'sale' },
        { label: 'فواتير البيع', icon: 'invoice', screen: 'invoices', params: { type: 'sale' } },
        { label: 'فواتير الشراء', icon: 'truck', screen: 'invoices', params: { type: 'purchase' } },
        { label: 'مرتجع شراء', icon: 'refresh2', screen: 'purchase', params: { type: 'purchase_return' } },
        { label: 'مرتجع بيع', icon: 'refresh2', screen: 'sale', params: { type: 'sale_return' } },
        { label: 'سندات القبض', icon: 'cash', screen: 'vouchers', params: { kind: 'customer_receipt' } },
        { label: 'دفعات التجار', icon: 'dollar', screen: 'vouchers', params: { kind: 'supplier_payment' } }
      ]
    },
    { label: 'تقارير', icon: 'chart', screen: 'reports' },
    {
      label: 'حسابات', icon: 'users', children: [
        { label: 'التجار والموردين', icon: 'truck', screen: 'suppliers' },
        { label: 'ادارة العملاء', icon: 'users', screen: 'customers' }
      ]
    },
    { label: 'فواتير معلقة', icon: 'pause', screen: 'suspended' },
    {
      label: 'مسجل النظام', icon: 'settings', admin: true, children: [
        { label: 'المستخدمين', icon: 'user', screen: 'users' },
        { label: 'ضبط الفاتورة', icon: 'settings', screen: 'settings' },
        { label: 'نسخة إحتياطية', icon: 'download', screen: 'backup' },
        { label: 'بريد الإلكترون', icon: 'file', screen: 'email' }
      ]
    }
  ];

  /* شاشات المدير بس */
  var ADMIN_SCREENS = { users: 1, settings: 1, backup: 1, email: 1 };

  /* ============ ماسح الباركود USB ============
     الماسح بيكتب الأرقام زي الكيبورد وبينهي بـ Enter. بنلمّ الضغطات السريعة،
     ولو طلعت قراءة باركود بنوجّهها للشاشة المفتوحة من غير ما نلمس أي حقل. */
  var scanBuf = '', scanLast = 0, scanGap = 0, scanSlow = 0;
  function isTypingField(t) {
    if (!t) return false;
    var tag = (t.tagName || '').toLowerCase();
    return tag === 'input' || tag === 'textarea' || tag === 'select' || t.isContentEditable;
  }
  function resetScan() { scanBuf = ''; scanGap = 0; scanSlow = 0; }
  document.addEventListener('keydown', function (e) {
    var now = Date.now();
    if (e.key === 'Enter' || e.key === 'Tab') {
      var fast = scanBuf.length >= 3 && scanSlow <= 1 && scanGap > 0 && (scanGap / Math.max(1, scanBuf.length - 1)) < 45;
      if (fast && App.scanHandler) {
        var code = scanBuf;
        var target = e.target;
        if (isTypingField(target) && target.value && target.value.slice(-code.length) === code) {
          target.value = target.value.slice(0, -code.length);
          try { target.dispatchEvent(new Event('input', { bubbles: true })); } catch (err) { /* ignore */ }
        }
        e.preventDefault();
        e.stopPropagation();
        resetScan();
        App.scanHandler(code);
        return;
      }
      resetScan();
      return;
    }
    if (e.key && e.key.length === 1) {
      if (now - scanLast > 350) { resetScan(); }
      else { scanGap += now - scanLast; if (now - scanLast > 60) scanSlow++; }
      scanBuf += e.key;
      scanLast = now;
    }
  }, true);

  var App = {
    user: null,
    mode: 'demo',
    settings: {},
    warehouses: [],
    items: [],
    customers: [],
    suppliers: [],
    screen: 'sale',
    scanHandler: null,
    params: {},
    /* المدير بس اللي بيشوف إدارة المستخدمين والضبط والنسخ الاحتياطية */
    isAdmin: function () { return !!(App.user && App.user.role === 'admin'); },

    boot: function () {
      return root.API.init().then(function (mode) {
        App.mode = mode;
        return root.API.call('me').then(function (res) {
          App.user = res.user;
          return App.start();
        }).catch(function () {
          App.showLogin();
        });
      });
    },

    start: function () {
      return root.API.call('bootstrap').then(function (data) {
        App.settings = data.settings || {};
        App.warehouses = data.warehouses || [];
        App.items = data.items || [];
        App.customers = data.customers || [];
        App.suppliers = data.suppliers || [];
        root.Screens.saleState.printOn = App.settings.auto_print !== '0';
        App.showApp();
        var hash = (location.hash || '').replace(/^#\/?/, '');
        App.go(hash && root.Screens[hash.replace(/-([a-z])/g, function (m, c) { return c.toUpperCase(); })] ? hash : 'sale');
      });
    },

    reloadItems: function () {
      return root.API.call('items.list', {}).then(function (res) { App.items = res.items; });
    },
    reloadCustomers: function () {
      return root.API.call('customers.list', {}).then(function (res) { App.customers = res.customers; });
    },
    reloadSuppliers: function () {
      return root.API.call('suppliers.list', {}).then(function (res) { App.suppliers = res.suppliers; });
    },
    reloadWarehouses: function () {
      return root.API.call('warehouses.list', {}).then(function (res) { App.warehouses = res.warehouses; });
    },

    showLogin: function () {
      U.$('#app').hidden = true;
      U.$('#boot').hidden = true;
      U.$('#login').hidden = false;
      var s = App.settings || {};
      U.$('#login-title').textContent = (s.app_name || 'برنامج كاشير');
      U.$('#login-mark').innerHTML = root.icon('cart');
      var note = U.$('#login-note');
      if (App.mode === 'demo') {
        note.innerHTML = 'نسخة تجريبية تعمل على هذا الجهاز فقط.<br>المستخدم: <b>admin</b> — الرقم السري: <b>123456</b>';
      } else {
        note.innerHTML = 'أول دخول: <b>admin</b> / <b>123456</b> — غيّر الرقم السري من «مسجل النظام ← المستخدمين».';
      }
      setTimeout(function () { U.$('#login-user').focus(); }, 80);
    },

    showApp: function () {
      U.$('#boot').hidden = true;
      U.$('#login').hidden = true;
      U.$('#app').hidden = false;
      U.$('#brand-name').textContent = App.settings.app_name || 'كاشير';
      U.$('#brand-mark').innerHTML = root.icon('cart');
      U.$('#user-chip').textContent = App.user ? App.user.name : '';
      U.$('#btn-logout').innerHTML = root.icon('logout');
      var badge = U.$('#mode-badge');
      if (App.mode === 'demo') {
        badge.hidden = false;
        badge.textContent = 'نسخة تجريبية — البيانات على هذا الجهاز';
      } else {
        badge.hidden = true;
      }
      App.renderMenu();
    },

    renderMenu: function () {
      var nav = U.$('#mainmenu');
      nav.innerHTML = MENU.filter(function (m) { return !m.admin || App.isAdmin(); }).map(function (m, i) {
        var caret = m.children ? '<span class="caret">' + root.icon('chevron') + '</span>' : '';
        var btn = '<button class="menu-btn" type="button" data-i="' + i + '">' + root.icon(m.icon) + '<span>' + U.esc(m.label) + '</span>' + caret + '</button>';
        if (!m.children) return '<div class="menu-item">' + btn + '</div>';
        var drop = m.children.filter(function (c) { return !c.admin || App.isAdmin(); }).map(function (c, j) {
          return '<button type="button" data-i="' + i + '" data-j="' + j + '">' + root.icon(c.icon) +
            '<span>' + U.esc(c.label) + '</span>' + (c.soon ? '<span class="soon-tag">قريب</span>' : '') + '</button>';
        }).join('');
        return '<div class="menu-item">' + btn + '<div class="menu-drop">' + drop + '</div></div>';
      }).join('');

      U.$$('.menu-btn', nav).forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var item = b.closest('.menu-item');
          var m = MENU[Number(b.dataset.i)];
          if (!m.children) { App.go(m.screen, m.params); return; }
          var isOpen = item.classList.contains('open');
          U.$$('.menu-item', nav).forEach(function (x) { x.classList.remove('open'); });
          if (!isOpen) item.classList.add('open');
        });
        b.addEventListener('mouseenter', function () {
          var m = MENU[Number(b.dataset.i)];
          if (!m.children) return;
          U.$$('.menu-item', nav).forEach(function (x) { x.classList.remove('open'); });
          b.closest('.menu-item').classList.add('open');
        });
      });
      U.$$('.menu-drop button', nav).forEach(function (b) {
        b.addEventListener('click', function (e) {
          e.stopPropagation();
          var m = MENU[Number(b.dataset.i)].children[Number(b.dataset.j)];
          U.$$('.menu-item', nav).forEach(function (x) { x.classList.remove('open'); });
          if (m.action === 'new-item') {
            App.go('items');
            setTimeout(function () { root.Screens.itemDialog(null, null); }, 120);
            return;
          }
          if (m.action === 'new-warehouse') {
            U.modal({
              title: 'إضافة مخزن', width: '420px',
              body: '<label class="field"><span>اسم المخزن</span><input type="text" id="nw-name"></label>',
              buttons: [
                { label: 'إلغاء', cls: 'btn-outline' },
                {
                  label: 'حفظ', cls: 'btn-primary', icon: 'save', onClick: function (api) {
                    root.API.call('warehouses.save', { name: api.body.querySelector('#nw-name').value.trim() })
                      .then(function () { U.toast('تم إضافة المخزن', 'ok'); api.close(); App.reloadWarehouses(); })
                      .catch(function (e) { U.toast(e.message, 'err'); });
                    return false;
                  }
                }
              ]
            });
            return;
          }
          if (m.soon) { App.go('soon', { title: m.soon }); return; }
          App.go(m.screen, m.params);
        });
      });
      document.addEventListener('click', function () {
        U.$$('.menu-item', nav).forEach(function (x) { x.classList.remove('open'); });
      });
    },

    go: function (screen, params) {
      if (ADMIN_SCREENS[screen] && !App.isAdmin()) screen = 'sale';
      App.screen = screen;
      App.scanHandler = null;   /* كل شاشة بتسجّل معالج الباركود بتاعها */
      App.params = params || {};
      try { history.replaceState(null, '', '#/' + screen); } catch (e) { /* ignore */ }
      var fn = root.Screens[screen] || root.Screens.soon;
      var view = U.$('#view');
      view.innerHTML = '';
      /* كل شاشة بتترسم في حاوية جديدة: لو رد قديم من السيرفر وصل بعد ما المستخدم غيّر الشاشة
         بيكتب في الحاوية القديمة اللي اتشالت، فمفيش أخطاء ومفيش كتابة في شاشة تانية */
      var host = document.createElement('div');
      host.className = 'screen-host';
      view.appendChild(host);
      try {
        fn(host, App.params);
      } catch (e) {
        host.innerHTML = '<div class="card card-pad"><b>حدث خطأ في عرض الشاشة</b><div class="muted small">' + U.esc(e.message) + '</div></div>';
      }
      view.scrollTop = 0;
      window.scrollTo(0, 0);
    }
  };

  /* تسجيل الدخول */
  function bindLogin() {
    var form = U.$('#login-form');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var err = U.$('#login-error');
      err.hidden = true;
      var btn = form.querySelector('button[type=submit]');
      btn.disabled = true;
      btn.textContent = 'جارٍ الدخول…';
      root.API.call('login', {
        username: U.$('#login-user').value.trim(),
        password: U.$('#login-pass').value
      }).then(function (res) {
        if (res.token) root.API.setToken(res.token);
        App.user = res.user;
        U.$('#login-pass').value = '';
        return App.start();
      }).catch(function (e2) {
        err.hidden = false;
        err.textContent = e2.message || 'تعذّر الدخول';
      }).then(function () {
        btn.disabled = false;
        btn.textContent = 'دخول';
      });
    });

    U.$('#btn-logout').addEventListener('click', function () {
      U.confirm({ title: 'تسجيل الخروج', message: 'هتخرج من البرنامج؟ البيانات محفوظة.', okLabel: 'خروج' }).then(function (ok) {
        if (!ok) return;
        root.API.call('logout', {}).catch(function () {}).then(function () {
          root.API.setToken('');
          App.user = null;
          App.showLogin();
        });
      });
    });

    root.API.onUnauthorized = function () {
      App.showLogin();
      var err = U.$('#login-error');
      err.hidden = false;
      err.textContent = 'انتهت الجلسة — سجّل الدخول مرة أخرى';
    };
  }

  root.App = App;

  document.addEventListener('DOMContentLoaded', function () {
    bindLogin();
    App.boot().catch(function (e) {
      U.$('#boot').textContent = 'تعذّر التشغيل: ' + (e.message || '');
    });
  });
})(window);
