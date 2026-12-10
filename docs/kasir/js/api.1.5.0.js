/* طبقة الاتصال: تتصل بالخادم لو كان شغّالاً، وإلا تعمل بنسخة محلية على الجهاز */
(function (root) {
  'use strict';
  var TOKEN_KEY = 'kasir_token';

  var MAP = {
    'login': ['POST', 'api/login'],
    'logout': ['POST', 'api/logout'],
    'me': ['GET', 'api/me'],
    'bootstrap': ['GET', 'api/bootstrap'],
    'net': ['GET', 'api/net'],
    'items.list': ['GET', 'api/items/list'],
    'items.save': ['POST', 'api/items/save'],
    'items.delete': ['POST', 'api/items/delete'],
    'items.moves': ['GET', 'api/items/moves'],
    'items.nextBarcode': ['GET', 'api/items/next-barcode'],
    'items.import': ['POST', 'api/items/import'],
    'items.bulkPrice': ['POST', 'api/items/bulk-price'],
    'wip.list': ['GET', 'api/wip/list'],
    'wip.save': ['POST', 'api/wip/save'],
    'wip.done': ['POST', 'api/wip/done'],
    'wip.delete': ['POST', 'api/wip/delete'],
    'customers.list': ['GET', 'api/customers/list'],
    'customers.save': ['POST', 'api/customers/save'],
    'suppliers.list': ['GET', 'api/suppliers/list'],
    'suppliers.save': ['POST', 'api/suppliers/save'],
    'warehouses.list': ['GET', 'api/warehouses/list'],
    'warehouses.save': ['POST', 'api/warehouses/save'],
    'invoices.save': ['POST', 'api/invoices/save'],
    'invoices.list': ['GET', 'api/invoices/list'],
    'invoices.get': ['GET', 'api/invoices/get'],
    'invoices.delete': ['POST', 'api/invoices/delete'],
    'transfers.save': ['POST', 'api/transfers/save'],
    'stocktake.save': ['POST', 'api/stocktake/save'],
    'stock.moves': ['GET', 'api/stock/moves'],
    'stock.warehouse': ['GET', 'api/stock/warehouse'],
    'payments.list': ['GET', 'api/payments/list'],
    'payments.save': ['POST', 'api/payments/save'],
    'payments.delete': ['POST', 'api/payments/delete'],
    'expenses.list': ['GET', 'api/expenses/list'],
    'expenses.save': ['POST', 'api/expenses/save'],
    'expenses.delete': ['POST', 'api/expenses/delete'],
    'settings': ['GET', 'api/settings'],
    'settings.save': ['POST', 'api/settings/save'],
    'users.list': ['GET', 'api/users/list'],
    'users.save': ['POST', 'api/users/save'],
    'reports.summary': ['GET', 'api/reports/summary'],
    'backup.status': ['GET', 'api/backup/status'],
    'restore.file': ['POST', 'api/restore/file']
  };

  var API = {
    mode: 'demo',
    token: '',
    onUnauthorized: null,

    getToken: function () {
      try { return localStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
    },
    setToken: function (t) {
      API.token = t || '';
      try { if (t) localStorage.setItem(TOKEN_KEY, t); else localStorage.removeItem(TOKEN_KEY); } catch (e) { /* ignore */ }
    },

    init: function () {
      API.token = API.getToken();
      var canFetch = (location.protocol === 'http:' || location.protocol === 'https:');
      if (!canFetch) {
        API.mode = 'demo';
        root.DemoDB.init();
        return Promise.resolve('demo');
      }
      return fetch('api/ping', { headers: { 'x-token': API.token }, cache: 'no-store' })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          if (j && j.app === 'kasir') { API.mode = 'server'; return 'server'; }
          API.mode = 'demo'; root.DemoDB.init(); return 'demo';
        })
        .catch(function () { API.mode = 'demo'; root.DemoDB.init(); return 'demo'; });
    },

    call: function (op, params) {
      if (API.mode === 'demo') return root.DemoDB.call(op, params);
      var def = MAP[op];
      if (!def) return Promise.reject(new Error('عملية غير معروفة: ' + op));
      var method = def[0], path = def[1], body, url = path;
      if (method === 'GET') {
        var qs = [];
        Object.keys(params || {}).forEach(function (k) {
          if (params[k] !== undefined && params[k] !== null && params[k] !== '') qs.push(encodeURIComponent(k) + '=' + encodeURIComponent(params[k]));
        });
        if (qs.length) url += '?' + qs.join('&');
      } else {
        body = JSON.stringify(params || {});
      }
      return fetch(url, {
        method: method,
        headers: { 'Content-Type': 'application/json', 'x-token': API.token },
        body: body,
        cache: 'no-store'
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (res.status === 401) {
            var hadToken = !!API.token;
            API.setToken('');
            /* ننبّه على انتهاء الجلسة فقط لو كان فيه جلسة قائمة، مش مع أول فتح */
            if (hadToken && API.onUnauthorized) API.onUnauthorized();
            var e1 = new Error(json.error || 'انتهت الجلسة');
            e1.status = 401;
            throw e1;
          }
          if (!res.ok) {
            var e = new Error(json.error || ('خطأ ' + res.status));
            e.status = res.status;
            throw e;
          }
          return json;
        });
      });
    },

    /* حالة النسخ التلقائية (نسخة الخادم بس) */
    backupStatus: function () {
      if (API.mode === 'demo') return Promise.resolve({ demo: true, auto: [] });
      return API.call('backup.status');
    },

    /* استرجاع من نسخة تلقائية موجودة جوه البرنامج */
    restoreBackup: function (name) {
      if (API.mode === 'demo') return Promise.reject(new Error('النسخ التلقائية في نسخة البرنامج على الجهاز'));
      return API.call('restore.file', { file: name });
    },

    /* استرجاع من ملف: .db على الخادم، و JSON في النسخة التجريبية */
    restoreUpload: function (file) {
      if (API.mode === 'demo') {
        return new Promise(function (resolve, reject) {
          var fr = new FileReader();
          fr.onload = function () {
            root.DemoDB.call('restore', { text: String(fr.result || '') }).then(resolve, reject);
          };
          fr.onerror = function () { reject(new Error('مش قادر أقرأ الملف')); };
          fr.readAsText(file);
        });
      }
      return fetch('api/restore/upload', {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream', 'x-token': API.token },
        body: file
      }).then(function (res) {
        return res.json().catch(function () { return {}; }).then(function (json) {
          if (res.status === 401) {
            API.setToken('');
            var e1 = new Error(json.error || 'انتهت الجلسة، سجّل الدخول من جديد');
            e1.status = 401;
            throw e1;
          }
          if (!res.ok) throw new Error(json.error || 'مش قادر أسترجع من الملف ده');
          return json;
        });
      });
    },

    /* تنزيل نسخة احتياطية: من الخادم ملف .db، وفي النسخة المحلية ملف .json */
    backup: function () {
      if (API.mode === 'demo') {
        return root.DemoDB.call('backup', {}).then(function (r) {
          downloadBlob(new Blob([r.json], { type: 'application/json' }), r.filename);
          return { ok: true, kind: 'json' };
        });
      }
      return fetch('api/backup', { headers: { 'x-token': API.token } }).then(function (res) {
        if (!res.ok) throw new Error('تعذّر إنشاء النسخة الاحتياطية');
        return res.blob().then(function (blob) {
          var stamp = root.U.nowLocal().replace(/[-:T]/g, '').slice(0, 12);
          downloadBlob(blob, 'kasir-backup-' + stamp + '.db');
          return { ok: true, kind: 'db' };
        });
      });
    }
  };

  function downloadBlob(blob, filename) {
    var a = document.createElement('a');
    var url = URL.createObjectURL(blob);
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 1500);
  }

  API.downloadBlob = downloadBlob;
  root.API = API;
})(window);
