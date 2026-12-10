/* قراءة الباركود بكاميرا الموبايل أو الكمبيوتر — كل حاجة جوه البرنامج، بلا إنترنت وبلا مكتبات خارجية.
   بيستخدم BarcodeDetector لو المتصفح فيه، وإلا يفك الترميز بنفسه (Code128 و EAN-13 و EAN-8 و UPC-A). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(root);
  else root.Scan = factory(root);
})(typeof window !== 'undefined' ? window : globalThis, function (root) {
  'use strict';

  /* ============ جزء فك الترميز (من صف بكسلات) ============ */

  var PATTERNS = null;      /* [ [w1..w6], ... ] لأنماط Code128 */
  var C128_STOP = null;

  function code128Table() {
    if (PATTERNS) return PATTERNS;
    var bars = root.Code128BARS;
    if (!bars && typeof require === 'function') {
      try { require('./code128-bars.js'); bars = root.Code128BARS; } catch (e) { bars = null; }
    }
    if (!bars) throw new Error('جدول Code128 غير محمّل');
    PATTERNS = bars.map(function (bits) { return runWidths(bits); });
    C128_STOP = PATTERNS[106];
    return PATTERNS;
  }

  /* يحوّل سلسلة 1100 إلى عرض كل تدرّج (يبدأ بخط أسود) */
  function runWidths(bits) {
    var out = [], cur = bits.charAt(0), n = 0;
    for (var i = 0; i < bits.length; i++) {
      if (bits.charAt(i) === cur) n++;
      else { out.push(n); cur = bits.charAt(i); n = 1; }
    }
    out.push(n);
    return out;
  }

  /* تدرّجات صف واحد: يرجع عروض التدرّجات بدءاً من أول خط أسود لآخر خط أسود */
  function rowRuns(bits) {
    var s = 0, e = bits.length - 1;
    while (s <= e && !bits[s]) s++;
    while (e >= s && !bits[e]) e--;
    if (e <= s) return null;
    var widths = [], cur = 1, n = 0;
    for (var i = s; i <= e; i++) {
      var v = bits[i] ? 1 : 0;
      if (v === cur) { n++; continue; }
      widths.push(n); cur = v; n = 1;
    }
    widths.push(n);
    return widths.length ? { widths: widths } : null;
  }

  /* مطابقة مجموعة تدرّجات بنمط (نِسَب بدل مقاسات) */
  function matchPattern(widths, i, count, pattern, tolerance) {
    var sum = 0, k;
    for (k = 0; k < count; k++) sum += widths[i + k];
    if (sum <= 0) return -1;
    var pSum = 0;
    for (k = 0; k < count; k++) pSum += pattern[k];
    var err = 0;
    for (k = 0; k < count; k++) {
      var got = (widths[i + k] / sum) * pSum;
      err += Math.abs(got - pattern[k]);
    }
    return err <= tolerance ? err : -1;
  }

  function nearestCode(widths, i) {
    var P = code128Table(), best = -1, bestErr = 1e9;
    for (var c = 0; c < 106; c++) {
      var e = matchPattern(widths, i, 6, P[c], 1.15);
      if (e >= 0 && e < bestErr) { bestErr = e; best = c; }
    }
    return best;
  }

  /* فك Code128 من تدرّجات صف */
  function decodeCode128(widths) {
    var P = code128Table();
    for (var start = 0; start + 6 <= widths.length; start++) {
      var startCode = -1;
      for (var s = 0; s < 3; s++) {
        var cand = [103, 104, 105][s];
        if (matchPattern(widths, start, 6, P[cand], 1.0) >= 0) { startCode = cand; break; }
      }
      if (startCode < 0) continue;
      var codes = [startCode], i = start + 6, guard = 0, ok = false;
      while (i + 6 <= widths.length && guard++ < 120) {
        if (i + 7 <= widths.length && matchPattern(widths, i, 7, C128_STOP, 1.2) >= 0) { ok = true; break; }
        var code = nearestCode(widths, i);
        if (code < 0) break;
        codes.push(code);
        i += 6;
      }
      if (!ok || codes.length < 3) continue;
      /* آخر كود قبل الإيقاف هو checksum */
      var data = codes.slice(0, -1), check = codes[codes.length - 1];
      var sum = data[0];
      for (var k = 1; k < data.length; k++) sum += data[k] * k;
      if (sum % 103 !== check) continue;
      var text = c128ToText(data);
      if (text) return { text: text, format: 'CODE_128' };
    }
    return null;
  }

  function c128ToText(codes) {
    var out = '', set = 'B', i;
    var start = codes[0];
    if (start === 104) set = 'B'; else if (start === 105) set = 'C'; else if (start === 103) set = 'A'; else return '';
    for (i = 1; i < codes.length; i++) {
      var c = codes[i];
      if (c === 99 && set !== 'C') { set = 'C'; continue; }
      if (c === 100 && set === 'C') { set = 'B'; continue; }
      if (c === 101 && set === 'C') { set = 'A'; continue; }
      if (c === 98 && set !== 'C') { set = 'C'; continue; }
      if (set === 'C') {
        if (c < 100) out += (c < 10 ? '0' : '') + c;
        else return out || '';
      } else if (set === 'B') {
        if (c < 96) out += String.fromCharCode(c + 32);
      } else {
        if (c < 64) out += String.fromCharCode(c + 32);
        else if (c < 96) out += String.fromCharCode(c - 64);
      }
    }
    return out.trim();
  }

  /* ============ EAN-13 / EAN-8 / UPC-A ============ */
  var L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  var G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  var R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  var PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function nearestDigit(bits, table) {
    var best = -1, bestErr = 99;
    for (var d = 0; d < 10; d++) {
      var err = 0;
      for (var i = 0; i < 7; i++) if (bits.charAt(i) !== table[d].charAt(i)) err++;
      if (err < bestErr) { bestErr = err; best = d; }
    }
    return bestErr <= 2 ? { d: best, err: bestErr } : null;
  }

  function bitsFromRuns(widths, totalModules) {
    var sum = 0, i;
    for (i = 0; i < widths.length; i++) sum += widths[i];
    if (!sum) return '';
    var scale = totalModules / sum, out = '', bar = true;
    for (i = 0; i < widths.length; i++) {
      var n = Math.round(widths[i] * scale);
      if (n < 1) n = 1;
      out += (bar ? '1' : '0').repeat(n);
      bar = !bar;
    }
    return out;
  }

  function decodeEAN(widths) {
    var tries = [{ n: 59, modules: 95, kind: 13 }, { n: 43, modules: 67, kind: 8 }];
    for (var t = 0; t < tries.length; t++) {
      var cfg = tries[t];
      if (Math.abs(widths.length - cfg.n) > 3) continue;
      var bits = bitsFromRuns(widths, cfg.modules);
      if (bits.length !== cfg.modules) {
        /* نعيد المحاولة بمقاس أدق */
        var sum = 0, i;
        for (i = 0; i < widths.length; i++) sum += widths[i];
        var scale = cfg.modules / sum, out = '', bar = true, used = 0;
        for (i = 0; i < widths.length; i++) {
          var n = Math.max(1, Math.round(widths[i] * scale));
          if (used + n > cfg.modules) n = cfg.modules - used;
          if (n <= 0) continue;
          out += (bar ? '1' : '0').repeat(n);
          used += n; bar = !bar;
        }
        while (out.length < cfg.modules) out += '0';
        bits = out.slice(0, cfg.modules);
      }
      var res = cfg.kind === 13 ? parseEAN13(bits) : parseEAN8(bits);
      if (res) return { text: res, format: cfg.kind === 13 ? 'EAN_13' : 'EAN_8' };
    }
    return null;
  }

  function parseEAN13(bits) {
    if (bits.slice(0, 3) !== '101') return null;
    if (bits.slice(45, 50) !== '01010') return null;
    if (bits.slice(92, 95) !== '101') return null;
    var cand = [], i, r;
    for (i = 0; i < 6; i++) {
      var chunk = bits.substr(3 + i * 7, 7);
      cand.push({ L: nearestDigit(chunk, L), G: nearestDigit(chunk, G) });
    }
    var bestPat = -1, bestErr = 1e9, pattern;
    for (var p = 0; p < PARITY.length; p++) {
      pattern = PARITY[p];
      var err = 0, ok = true;
      for (i = 0; i < 6; i++) {
        var m = pattern.charAt(i) === 'L' ? cand[i].L : cand[i].G;
        if (!m) { ok = false; break; }
        err += m.err;
      }
      if (ok && err < bestErr) { bestErr = err; bestPat = p; }
    }
    if (bestPat < 0 || bestErr > 4) return null;
    var out = String(bestPat);
    pattern = PARITY[bestPat];
    for (i = 0; i < 6; i++) out += (pattern.charAt(i) === 'L' ? cand[i].L : cand[i].G).d;
    for (i = 0; i < 6; i++) {
      r = nearestDigit(bits.substr(50 + i * 7, 7), R);
      if (!r) return null;
      out += r.d;
    }
    return checksumOK(out) ? out : null;
  }

  function parseEAN8(bits) {
    if (bits.slice(0, 3) !== '101') return null;
    if (bits.slice(31, 36) !== '01010') return null;
    if (bits.slice(64, 67) !== '101') return null;
    var out = '', i, r;
    for (i = 0; i < 4; i++) {
      r = nearestDigit(bits.substr(3 + i * 7, 7), L);
      if (!r) return null;
      out += r.d;
    }
    for (i = 0; i < 4; i++) {
      r = nearestDigit(bits.substr(36 + i * 7, 7), R);
      if (!r) return null;
      out += r.d;
    }
    return checksumOK(out) ? out : null;
  }

  function checksumOK(code) {
    if (!/^\d+$/.test(code)) return false;
    var sum = 0, n = code.length;
    for (var i = 0; i < n - 1; i++) {
      var d = Number(code.charAt(i));
      sum += (n === 13 || n === 8) ? ((n - 1 - i) % 2 === 1 ? d * 3 : d) : d;
    }
    /* معادلة EAN: من اليمين، أول رقم (قبل الأخير) ×3 */
    sum = 0;
    var pos = 0;
    for (var j = n - 2; j >= 0; j--) {
      var dj = Number(code.charAt(j));
      sum += (pos % 2 === 0) ? dj * 3 : dj;
      pos++;
    }
    return (10 - (sum % 10)) % 10 === Number(code.charAt(n - 1));
  }

  /* ============ من صورة إلى نص ============ */
  function grayFromImageData(data, w, h) {
    var gray = new Uint8Array(w * h);
    for (var i = 0, p = 0; i < gray.length; i++, p += 4) {
      gray[i] = (data[p] * 299 + data[p + 1] * 587 + data[p + 2] * 114) / 1000;
    }
    return gray;
  }

  function binarize(gray, w, y, threshold) {
    var bits = new Uint8Array(w);
    for (var x = 0; x < w; x++) bits[x] = gray[y * w + x] < threshold ? 1 : 0;
    return bits;
  }

  function rowDecode(bits) {
    var r = rowRuns(bits);
    if (!r || r.widths.length < 20) return null;
    return decodeCode128(r.widths) || decodeEAN(r.widths);
  }

  /* يفك صورة كاملة: يجرّب صفوف في النص وأكثر من حد فاصل */
  function decodeGray(gray, w, h) {
    var rows = [], i;
    var step = Math.max(1, Math.floor(h / 40));
    for (i = Math.floor(h * 0.15); i < Math.floor(h * 0.85); i += step) rows.push(i);
    for (var r = 0; r < rows.length; r++) {
      var y = rows[r];
      var min = 255, max = 0, x;
      for (x = 0; x < w; x++) { var v = gray[y * w + x]; if (v < min) min = v; if (v > max) max = v; }
      if (max - min < 40) continue;   /* صف مش فيه تباين */
      var thresholds = [min + (max - min) * 0.5, min + (max - min) * 0.35, min + (max - min) * 0.65];
      for (var t = 0; t < thresholds.length; t++) {
        var res = rowDecode(binarize(gray, w, y, thresholds[t]));
        if (res) return res;
      }
    }
    return null;
  }

  function decodeImageData(imgData) {
    var gray = grayFromImageData(imgData.data, imgData.width, imgData.height);
    return decodeGray(gray, imgData.width, imgData.height);
  }

  /* ============ الكاميرا ============ */
  function secureContextOK() {
    var loc = root.location || {};
    var host = String(loc.hostname || '');
    return loc.protocol === 'https:' || host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
  }

  var active = null;

  function close() {
    if (!active) return;
    try { active.tracks.forEach(function (t) { t.stop(); }); } catch (e) { /* ignore */ }
    if (active.raf) cancelAnimationFrame(active.raf);
    if (active.timer) clearTimeout(active.timer);
    if (active.modal && active.modal.close) active.modal.close();
    active = null;
  }

  function open(opts) {
    opts = opts || {};
    var U = root.U;
    var onCode = opts.onCode || function () {};
    var body = document.createElement('div');
    body.innerHTML =
      '<div class="scan-wrap">' +
      '<div class="scan-stage" id="sc-stage">' +
      '<video id="sc-video" playsinline muted></video>' +
      '<div class="scan-frame"></div>' +
      '<div class="scan-msg" id="sc-msg">وجّه الكاميرا ناحية الباركود</div>' +
      '</div>' +
      '<div class="scan-actions">' +
      '<button class="btn btn-primary" id="sc-start" type="button">تشغيل الكاميرا</button>' +
      '<button class="btn btn-outline" id="sc-switch" type="button" hidden>الكاميرا التانية</button>' +
      '<button class="btn btn-outline" id="sc-stop" type="button" hidden>إيقاف</button>' +
      '</div>' +
      '<div class="scan-manual"><span>أو اكتب الكود:</span>' +
      '<input type="text" id="sc-manual" inputmode="numeric" autocomplete="off" placeholder="كود الصنف ثم Enter"></div>' +
      '</div>';

    var api = U.modal({
      title: opts.title || 'قراءة باركود بالكاميرا',
      width: '560px',
      body: body,
      buttons: [{ label: 'إغلاق', cls: 'btn-outline', onClick: function () { close(); } }]
    });
    active = { modal: api, tracks: [], raf: null, timer: null, deviceIdx: 0, done: false };

    var video = body.querySelector('#sc-video');
    var msg = body.querySelector('#sc-msg');
    var btnStart = body.querySelector('#sc-start');
    var btnStop = body.querySelector('#sc-stop');
    var btnSwitch = body.querySelector('#sc-switch');
    var manual = body.querySelector('#sc-manual');

    function say(text, cls) {
      msg.textContent = text;
      msg.className = 'scan-msg' + (cls ? ' ' + cls : '');
    }

    function finish(code, format) {
      if (active.done) return;
      active.done = true;
      try { if (navigator.vibrate) navigator.vibrate(60); } catch (e) { /* ignore */ }
      var text = String(code || '').trim();
      close();
      if (text) onCode(text, format || '');
    }

    manual.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); finish(manual.value, 'MANUAL'); }
    });

    function insecureMessage() {
      say('الكاميرا محتاجة اتصال آمن (https) أو إنك تفتح البرنامج على نفس الجهاز (localhost). افتح البرنامج من جهاز الكاشير، أو استخدم الماسح اليدوي أو اكتب الكود تحت.', 'err');
      btnStart.hidden = true;
    }

    async function startCamera(deviceIdx) {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { insecureMessage(); return; }
      if (!secureContextOK()) { insecureMessage(); return; }
      say('بنفتح الكاميرا…');
      try {
        var devices = [];
        try { devices = (await navigator.mediaDevices.enumerateDevices()).filter(function (d) { return d.kind === 'videoinput'; }); } catch (e) { devices = []; }
        var constraints = { audio: false, video: devices.length > 1 ? { deviceId: { exact: devices[deviceIdx % devices.length].deviceId }, width: { ideal: 1280 }, height: { ideal: 720 } } : { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } } };
        var stream = await navigator.mediaDevices.getUserMedia(constraints);
        active.tracks.forEach(function (t) { t.stop(); });
        active.tracks = stream.getTracks();
        video.srcObject = stream;
        await video.play().catch(function () { /* ignore */ });
        btnStart.hidden = true; btnStop.hidden = false;
        btnSwitch.hidden = devices.length < 2;
        say('وجّه الكاميرا ناحية الباركود');
        loop();
      } catch (e) {
        var name = e && e.name ? e.name : '';
        if (name === 'NotAllowedError' || name === 'SecurityError') {
          say('الكاميرا مش مسموح بيها. اضغط على علامة القفل جنب اللينك واسمح بالكاميرا، وبعدها جرّب تاني.', 'err');
        } else if (name === 'NotFoundError' || name === 'OverconstrainedError') {
          say('مفيش كاميرا متاحة على الجهاز ده. استخدم الماسح اليدوي أو اكتب الكود تحت.', 'err');
        } else {
          say('مش قادر أفتح الكاميرا (' + (e.message || name || 'خطأ غير معروف') + '). اكتب الكود تحت أو استخدم الماسح.', 'err');
        }
        btnStart.hidden = false;
      }
    }

    function stopCamera() {
      active.tracks.forEach(function (t) { t.stop(); });
      active.tracks = [];
      if (active.raf) cancelAnimationFrame(active.raf);
      active.raf = null;
      btnStart.hidden = false; btnStop.hidden = true; btnSwitch.hidden = true;
      say('الكاميرا متوقفة');
    }

    var canvas = document.createElement('canvas');
    var ctx = canvas.getContext('2d', { willReadFrequently: true });
    var detector = null;
    try {
      if (root.BarcodeDetector && root.BarcodeDetector.getSupportedFormats) detector = new root.BarcodeDetector();
    } catch (e) { detector = null; }

    var lastTry = 0;
    function loop() {
      if (!active) return;
      var now = Date.now();
      if (video.readyState >= 2 && now - lastTry > 120) {
        lastTry = now;
        try {
          if (detector) {
            detector.detect(video).then(function (codes) {
              if (codes && codes.length) finish(codes[0].rawValue, codes[0].format);
            }).catch(function () { /* ignore */ });
          }
          if (!active || active.done) return;
          var vw = video.videoWidth, vh = video.videoHeight;
          if (vw && vh) {
            var cw = Math.min(vw, 960), ch = Math.round(vh * (cw / vw));
            if (canvas.width !== cw) { canvas.width = cw; canvas.height = ch; }
            ctx.drawImage(video, 0, 0, cw, ch);
            var img = ctx.getImageData(0, 0, cw, ch);
            var res = decodeImageData(img);
            if (res) { finish(res.text, res.format); return; }
          }
        } catch (e) { /* نكمل المحاولة */ }
      }
      if (active && !active.done) active.raf = requestAnimationFrame(loop);
    }

    btnStart.addEventListener('click', function () { startCamera(0); });
    btnSwitch.addEventListener('click', function () { active.deviceIdx = (active.deviceIdx || 0) + 1; startCamera(active.deviceIdx); });
    btnStop.addEventListener('click', stopCamera);
    setTimeout(function () { manual.focus(); }, 150);
    if (!secureContextOK()) insecureMessage();
    else if (opts.autoStart !== false) startCamera(0);
    return { close: close, finish: finish };
  }

  var api = {
    decodeImageData: decodeImageData,
    decodeGray: decodeGray,
    decodeCode128: function (widths) { return decodeCode128(widths); },
    decodeEAN: function (widths) { return decodeEAN(widths); },
    parseEAN13: parseEAN13,
    parseEAN8: parseEAN8,
    bitsFromRuns: bitsFromRuns,
    rowRuns: rowRuns,
    open: open,
    close: close,
    secureContextOK: secureContextOK,
    hasNativeDetector: function () { try { return !!(root.BarcodeDetector && root.BarcodeDetector.getSupportedFormats); } catch (e) { return false; } }
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  return api;
});
