/* نجّوم المذاكرة — محرّك المحتوى: تحميل، تحقق، تحديث، استيراد */
(function () {
  var CKEY = 'nogoom_content_v1';
  var Content = { data: null, version: 1, source: 'none', lastCheck: '' };

  function readCache() {
    try { var r = localStorage.getItem(CKEY); return r ? JSON.parse(r) : null; } catch (e) { return null; }
  }
  function writeCache(b) {
    try { localStorage.setItem(CKEY, JSON.stringify(b)); return true; } catch (e) { return false; }
  }
  function bundleGet(url) {
    var b = window.__CONTENT_BUNDLE || {};
    var k = String(url || '').split('/').pop();
    if (!b || !Object.prototype.hasOwnProperty.call(b, k)) return null;
    var v = b[k];
    /* النسخة المدمجة بتتخزن كنص JSON وبتتفك وقت الحاجة بس — عشان الإقلاع مايتقلش */
    if (typeof v === 'string') { try { return JSON.parse(v); } catch (e) { return null; } }
    return v;
  }
  function bust(url) { return url + (url.indexOf('?') === -1 ? '?' : '&') + 'ts=' + Date.now(); }
  function fetchJson(url, fresh) {
    /* fresh: كسر الكاش بالكامل (كاش المتصفح + كاش السيرفس ووركر) */
    var target = fresh ? bust(url) : url;
    return fetch(target, { cache: 'no-store', credentials: 'same-origin' }).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).catch(function (e) {
      var local = bundleGet(url);            /* نسخة الأبك: المحتوى جوّه التطبيق */
      if (local) return local;
      throw e;
    });
  }
  function purgeSwContent() {
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'purge-content' });
      }
    } catch (e) {}
  }

  /* ---------- التحقق ---------- */
  function validateQuestion(q, i, errs, where) {
    var p = where + ' · سؤال ' + (i + 1) + ': ';
    if (!q || typeof q !== 'object') { errs.push(p + 'ليس كائنًا صحيحًا'); return; }
    if (typeof q.q !== 'string' || !q.q.trim()) errs.push(p + 'نص السؤال مفقود (q)');
    if (typeof q.topic !== 'string' || !q.topic.trim()) errs.push(p + 'الموضوع مفقود (topic)');
    if (typeof q.explain !== 'string' || !q.explain.trim()) errs.push(p + 'الشرح مفقود (explain)');
    if (q.type === 'mcq') {
      if (!Array.isArray(q.options) || q.options.length < 2) errs.push(p + 'لازم اختياران على الأقل (options)');
      else if (q.options.some(function (o) { return typeof o !== 'string' || !o.trim(); })) errs.push(p + 'خيار فارغ');
      if (typeof q.answer !== 'number' || q.answer < 0 || (Array.isArray(q.options) && q.answer >= q.options.length)) errs.push(p + 'رقم الإجابة غير صحيح (answer)');
    } else if (q.type === 'tf') {
      if (typeof q.answer !== 'boolean') errs.push(p + 'إجابة صح/خطأ لازم true أو false');
    } else if (q.type === 'listen') {
      if (typeof q.say !== 'string' || !q.say.trim()) errs.push(p + 'الكلمة المسموعة مفقودة (say)');
      if (!Array.isArray(q.options) || q.options.length < 2) errs.push(p + 'لازم اختياران على الأقل (options)');
      if (typeof q.answer !== 'number' || q.answer < 0 || (Array.isArray(q.options) && q.answer >= q.options.length)) errs.push(p + 'رقم الإجابة غير صحيح (answer)');
    } else if (q.type === 'hotspot') {
      if (typeof q.img !== 'string' || !q.img.trim()) errs.push(p + 'اسم الصورة مفقود (img)');
      if (typeof q.answer !== 'string' || !q.answer.trim()) errs.push(p + 'منطقة الإجابة مفقودة (answer)');
      if (!Array.isArray(q.zones) || q.zones.length < 2) errs.push(p + 'مناطق الصورة ناقصة (zones)');
      else if (q.zones.some(function (z) { return !z || typeof z.id !== 'string' || !z.id; })) errs.push(p + 'منطقة بدون id في zones');
    } else if (q.type === 'match') {
      if (!Array.isArray(q.pairs) || q.pairs.length < 2) errs.push(p + 'أزواج التوصيل ناقصة (pairs)');
      else if (q.pairs.some(function (x) { return !Array.isArray(x) || x.length < 2; })) errs.push(p + 'زوج غير صالح في pairs');
    } else if (q.type === 'dict') {
      if (typeof q.answer !== 'string' || !q.answer.trim()) errs.push(p + 'كلمة الإملاء مفقودة (answer)');
    } else if (q.type === 'order') {
      if (!Array.isArray(q.items) || q.items.length < 2) errs.push(p + 'عناصر الترتيب ناقصة (items)');
      else if (q.items.some(function (o) { return typeof o !== 'string' || !o.trim(); })) errs.push(p + 'عنصر فارغ في items');
    } else {
      errs.push(p + 'نوع سؤال غير معروف: ' + q.type + ' (المسموح mcq أو tf أو order أو hotspot أو listen)');
    }
  }
  function validateSubject(d, errs, where) {
    where = where || (d && d.name) || 'مادة';
    if (!d || typeof d !== 'object') { errs.push(where + ': ملف غير صالح'); return false; }
    if (typeof d.id !== 'string' || !d.id.trim()) errs.push(where + ': المعرّف id مفقود');
    if (typeof d.name !== 'string' || !d.name.trim()) errs.push(where + ': الاسم name مفقود');
    if (!Array.isArray(d.stages) || !d.stages.length) { errs.push(where + ': لازم مرحلة واحدة على الأقل (stages)'); return false; }
    d.stages.forEach(function (st, si) {
      var sp = where + ' · مرحلة ' + (si + 1) + ': ';
      if (!st || typeof st !== 'object') { errs.push(sp + 'غير صالحة'); return; }
      if (typeof st.title !== 'string' || !st.title.trim()) errs.push(sp + 'العنوان title مفقود');
      if (!Array.isArray(st.questions) || !st.questions.length) { errs.push(sp + 'لا توجد أسئلة'); return; }
      st.questions.forEach(function (q, qi) { validateQuestion(q, qi, errs, where + ' · ' + (st.title || si + 1)); });
    });
    return errs.length === 0;
  }
  function validateBundle(b, errs) {
    if (!b || typeof b !== 'object') { errs.push('الملف غير صالح'); return false; }
    if (!Array.isArray(b.grades) || !b.grades.length) { errs.push('لا يوجد صفوف (grades)'); return false; }
    b.grades.forEach(function (g, gi) {
      if (!g || typeof g.id !== 'string' || !g.id.trim()) { errs.push('صف رقم ' + (gi + 1) + ': id مفقود'); return; }
      if (typeof g.name !== 'string' || !g.name.trim()) errs.push('صف ' + g.id + ': الاسم مفقود');
      if (!Array.isArray(g.subjects) || !g.subjects.length) { errs.push('صف ' + g.id + ': لا توجد مواد'); return; }
      g.subjects.forEach(function (s) { validateSubject(s, errs); });
    });
    return errs.length === 0;
  }

  /* ---------- تحميل ---------- */
  /* الصفوف بتتحمل واحدة واحدة: الإقلاع بيحمّل الصف الحالي بس، والباقي وقت ما الطالب يختاره */
  function loadGrade(grade) {
    if (grade._p) return grade._p;
    var desc = grade._desc || [];
    grade._p = desc.reduce(function (c2, s) {
      return c2.then(function () {
        var url = 'content/' + (s.file || (grade.id + '-' + s.id + '.json'));
        return fetchJson(url, false).then(function (d) {
          d.id = d.id || s.id;
          d.name = d.name || s.name || s.id;
          grade.subjects.push(d);
        }).catch(function (e) {
          if (s.inline && Array.isArray(s.stages)) grade.subjects.push({ id: s.id, name: s.name || s.id, stages: s.stages });
          else console.warn('تعذر تحميل مادة', url, e && e.message);
        });
      });
    }, Promise.resolve()).then(function () { return grade; });
    return grade._p;
  }

  function hydrate(idx, fresh) {
    var out = { contentVersion: idx.contentVersion || 1, grades: [] };
    var wanted = null;
    try { wanted = (window.Store && Store.get().grade) || null; } catch (e) {}
    var activeId = wanted || (idx.grades[0] && idx.grades[0].id);
    return idx.grades.reduce(function (chain, g) {
      return chain.then(function () {
        var grade = { id: g.id, name: g.name || g.id, tag: g.tag || '', subjects: [], _desc: g.subjects || [] };
        out.grades.push(grade);
        if (g.id !== activeId) return null;
        return loadGrade(grade);
      });
    }, Promise.resolve()).then(function () { return out; });
  }

  function load() {
    var cached = readCache();
    if (cached && Array.isArray(cached.grades) && cached.grades.length) {
      Content.data = cached; Content.version = cached.contentVersion || 1; Content.source = 'cache';
      return Promise.resolve(Content);
    }
    return fetchJson('content/index.json').then(hydrate).then(function (b) {
      /* نسخة الأبك: المحتوى جوّه التطبيق للقراءة بس — مفيش تحقق ثقيل ومفيش كتابة كاش
         (التحقق بيحصل وقت البناء على السيرفر، والمحتوى 1.3 ميجا مينفعش يتكتب في localStorage) */
      var fromBundle = !!window.__CONTENT_BUNDLE;
      Content.data = b; Content.version = b.contentVersion || 1; Content.source = fromBundle ? 'bundle' : 'network';
      if (!fromBundle) {
        try {
          var errs = [];
          if (!validateBundle(b, errs)) console.warn('محتوى أساسي به ملاحظات:', errs.slice(0, 6));
          writeCache(b);
        } catch (e) { console.warn('تخطي التحقق/الحفظ:', e && e.message); }
      }
      return Content;
    });
  }

  function checkUpdates() {
    /* دايمًا بنسأل الشبكة بإصدار مكسور الكاش، ونقارن بالإصدار المحمّل */
    return fetchJson('content/index.json', true).then(function (idx) {
      Content.lastCheck = new Date().toISOString();
      var remote = idx.contentVersion || 1;
      if (remote <= Content.version) return { updated: false, version: Content.version };
      return hydrate(idx, true).then(function (b) {
        writeCache(b);
        Content.data = b; Content.version = b.contentVersion || remote; Content.source = 'network';
        purgeSwContent();
        try { window.dispatchEvent(new CustomEvent('nogoom:content-updated', { detail: { version: Content.version } })); } catch (e) {}
        return { updated: true, version: Content.version };
      });
    });
  }

  /* ---------- استيراد ملف (JSON أو ZIP) ---------- */
  function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') return Promise.reject(new Error('المتصفح لا يدعم فك ضغط ZIP — استخدم ملف JSON'));
    var ds = new DecompressionStream('deflate-raw');
    var stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Response(stream).arrayBuffer().then(function (b) { return new Uint8Array(b); });
  }
  function readZip(buf) {
    var u8 = new Uint8Array(buf), dv = new DataView(buf), i;
    var eocd = -1;
    for (i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) return Promise.reject(new Error('ملف ZIP غير صالح'));
    var count = dv.getUint16(eocd + 10, true);
    var off = dv.getUint32(eocd + 16, true);
    var entries = [], p = off;
    for (i = 0; i < count; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true);
      var csize = dv.getUint32(p + 20, true);
      var nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      var name = new TextDecoder('utf-8').decode(u8.subarray(p + 46, p + 46 + nlen));
      entries.push({ name: name, method: method, csize: csize, lho: lho });
      p += 46 + nlen + elen + clen;
    }
    return entries.reduce(function (chain, e) {
      return chain.then(function (acc) {
        if (!/\.json$/i.test(e.name) || e.name.indexOf('__MACOSX') === 0) return acc;
        if (dv.getUint32(e.lho, true) !== 0x04034b50) return acc;
        var nl = dv.getUint16(e.lho + 26, true), xl = dv.getUint16(e.lho + 28, true);
        var start = e.lho + 30 + nl + xl;
        var data = u8.subarray(start, start + e.csize);
        var get = e.method === 0 ? Promise.resolve(data) : inflateRaw(data);
        return get.then(function (bytes) {
          acc.push({ name: e.name.split('/').pop(), text: new TextDecoder('utf-8').decode(bytes) });
          return acc;
        });
      });
    }, Promise.resolve([]));
  }

  function parseEntries(entries, currentGrade) {
    var errs = [], files = [], bundle = null, subs = [];
    entries.forEach(function (e) {
      var obj;
      try { obj = JSON.parse(e.text); } catch (err) { errs.push(e.name + ': JSON غير صالح'); return; }
      files.push({ name: e.name, obj: obj });
      if (obj && Array.isArray(obj.grades)) bundle = obj;
      else if (obj && Array.isArray(obj.stages)) subs.push(obj);
    });
    var result = { bundle: null, subjects: [], errors: errs };
    if (bundle) {
      // صفوف بمراجع ملفات: اربطها بالملفات الموجودة في نفس الحزمة
      bundle.grades.forEach(function (g) {
        (g.subjects || []).forEach(function (s) {
          if (!Array.isArray(s.stages) && s.file) {
            var match = files.filter(function (f) { return f.name === s.file.split('/').pop(); })[0];
            if (match && Array.isArray(match.obj.stages)) s.stages = match.obj.stages;
          }
        });
      });
      var bErrs = [];
      if (!validateBundle(bundle, bErrs)) { result.errors = result.errors.concat(bErrs); return result; }
      result.bundle = bundle;
      return result;
    }
    subs.forEach(function (s) {
      var sErrs = [];
      validateSubject(s, sErrs);
      if (sErrs.length) { result.errors = result.errors.concat(sErrs); return; }
      s.grade = s.grade || currentGrade;
      result.subjects.push(s);
    });
    if (!result.subjects.length && !result.errors.length) result.errors.push('مفيش محتوى معروف في الملف (لازم grades أو stages)');
    return result;
  }

  function applyBundle(bundle) {
    var d = Content.data;
    bundle.grades.forEach(function (g) {
      var target = d.grades.filter(function (x) { return x.id === g.id; })[0];
      if (!target) { d.grades.push({ id: g.id, name: g.name || g.id, tag: g.tag || '', subjects: g.subjects }); return; }
      target.name = g.name || target.name;
      g.subjects.forEach(function (s) {
        var st = target.subjects.filter(function (x) { return x.id === s.id; })[0];
        if (st) { st.name = s.name || st.name; st.stages = s.stages; st.color = s.color || st.color; st.icon = s.icon || st.icon; }
        else target.subjects.push(s);
      });
    });
    d.contentVersion = Math.max(Content.version, bundle.contentVersion || Content.version + 1);
    Content.data = d; Content.version = d.contentVersion;
    writeCache(d);
  }
  function applySubjects(list) {
    var d = Content.data;
    list.forEach(function (s) {
      var gid = s.grade || 'g5';
      var grade = d.grades.filter(function (x) { return x.id === gid; })[0];
      if (!grade) { grade = { id: gid, name: s.gradeName || gid, tag: '', subjects: [] }; d.grades.push(grade); }
      var st = grade.subjects.filter(function (x) { return x.id === s.id; })[0];
      if (st) { st.name = s.name; st.stages = s.stages; if (s.color) st.color = s.color; if (s.icon) st.icon = s.icon; }
      else grade.subjects.push(s);
    });
    d.contentVersion = Content.version + 1;
    Content.data = d; Content.version = d.contentVersion;
    writeCache(d);
  }

  function importFile(file, currentGrade) {
    var isZip = /\.zip$/i.test(file.name);
    var p = isZip ? file.arrayBuffer().then(readZip)
      : file.text().then(function (t) { return [{ name: file.name, text: t }]; });
    return p.then(function (entries) {
      if (!entries.length) throw new Error('مفيش ملفات JSON جوه الملف');
      var parsed = parseEntries(entries, currentGrade);
      if (parsed.errors.length) { var e = new Error('المحتوى غير صالح'); e.details = parsed.errors.slice(0, 8); throw e; }
      if (parsed.bundle) applyBundle(parsed.bundle); else applySubjects(parsed.subjects);
      return { ok: true, version: Content.version, count: (parsed.bundle ? parsed.bundle.grades.length : parsed.subjects.length) };
    });
  }

  Content.load = load;
  Content.checkUpdates = checkUpdates;
  Content.importFile = importFile;
  Content.validateSubject = validateSubject;
  Content.resetCache = function () { try { localStorage.removeItem(CKEY); } catch (e) {} };
  Content.get = function () { return Content; };
  Content.ensureGrade = function (gid) {
    var data = Content.data;
    if (!data || !data.grades) return Promise.resolve(null);
    var g = null;
    data.grades.forEach(function (x) { if (x.id === gid) g = x; });
    if (!g || g._p) return Promise.resolve(g);
    return loadGrade(g);
  };
  window.Content = Content;
})();
