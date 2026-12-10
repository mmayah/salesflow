/* مولّد باركود Code128 — مكتوب داخل البرنامج، بلا إنترنت وبلا مكتبات خارجية.
   يدعم المجموعة B (حروف وأرقام ورموز) والمجموعة C (أرقام مزدوجة) ويختار بينهما تلقائياً. */
(function (root) {
  'use strict';

  function bars() {
    if (!root.Code128BARS) throw new Error('جدول Code128 غير محمّل');
    return root.Code128BARS;
  }

  var START_B = 104, START_C = 105, STOP = 106, SWAP_B = 100, SWAP_C = 99;

  function isDigit(c) { return c >= '0' && c <= '9'; }

  function digitRun(text, i) {
    var n = 0;
    while (i + n < text.length && isDigit(text.charAt(i + n))) n++;
    return n;
  }

  /* يرجع مصفوفة أكواد Code128 (بدون علامة التحقق ولا كود الإيقاف) */
  function toCodes(text) {
    var codes = [], i = 0, set;
    if (!text.length) throw new Error('النص فارغ');

    // المجموعة C من البداية لو النص كله أرقام بعدد زوجي 4 على الأقل
    if (/^[0-9]+$/.test(text) && text.length >= 4 && text.length % 2 === 0) {
      set = 'C';
      codes.push(START_C);
    } else {
      set = 'B';
      codes.push(START_B);
    }

    while (i < text.length) {
      if (set === 'C') {
        if (!(isDigit(text.charAt(i)) && isDigit(text.charAt(i + 1)))) {
          codes.push(SWAP_B); set = 'B'; continue;
        }
        codes.push((text.charCodeAt(i) - 48) * 10 + (text.charCodeAt(i + 1) - 48));
        i += 2;
        if (i < text.length && !(isDigit(text.charAt(i)) && isDigit(text.charAt(i + 1)))) {
          codes.push(SWAP_B); set = 'B';
        }
      } else {
        var run = digitRun(text, i);
        if (run >= 4 && run % 2 === 0) { codes.push(SWAP_C); set = 'C'; continue; }
        if (run >= 5) { // عدد أرقام فردي: نرمي رقماً واحداً في B ثم ننتقل لـ C
          codes.push(text.charCodeAt(i) - 32); i += 1; codes.push(SWAP_C); set = 'C'; continue;
        }
        var ch = text.charCodeAt(i);
        if (ch < 32 || ch > 126) throw new Error('حرف غير مدعوم في الباركود: ' + text.charAt(i));
        codes.push(ch - 32); i++;
      }
    }
    return codes;
  }

  /* الناتج: {bits, modules, checksum, codes} — bits سلسلة أصفار وآحاد */
  function encode(text) {
    var B = bars();
    text = String(text == null ? '' : text).trim();
    if (!text) throw new Error('لا يوجد كود لتوليد الباركود');
    var codes = toCodes(text);
    var checksum = codes[0];
    for (var k = 1; k < codes.length; k++) checksum += codes[k] * k;
    checksum = checksum % 103;
    var bits = '';
    for (var j = 0; j < codes.length; j++) bits += B[codes[j]];
    bits += B[checksum];
    bits += B[STOP];
    return { bits: bits, modules: bits.length, checksum: checksum, codes: codes.concat([checksum, STOP]), text: text };
  }

  /* فك الترميز — يُستخدم في الاختبارات الذاتية للتأكد أن الباركود صالح */
  function decode(bits) {
    var B = bars(), map = {}, i, j;
    for (i = 0; i < 107; i++) map[B[i]] = i;
    var codes = [], pos = 0;
    while (pos < bits.length) {
      var found = -1;
      for (var len = 11; len <= 13; len++) {
        var chunk = bits.substr(pos, len);
        if (map[chunk] !== undefined && (len === 11 || chunk === B[STOP])) { found = map[chunk]; pos += len; break; }
      }
      if (found < 0) throw new Error('باركود غير صالح عند الموضع ' + pos);
      codes.push(found);
      if (found === STOP) break;
    }
    if (codes[codes.length - 1] !== STOP) throw new Error('لا يوجد كود إيقاف');
    var body = codes.slice(0, -2), checksum = codes[codes.length - 2];
    var calc = body[0];
    for (j = 1; j < body.length; j++) calc += body[j] * j;
    if (calc % 103 !== checksum) throw new Error('علامة التحقق غير مطابقة');
    var set = body[0] === START_C ? 'C' : 'B', out = '';
    for (j = 1; j < body.length; j++) {
      var c = body[j];
      if (c === SWAP_B) { set = 'B'; continue; }
      if (c === SWAP_C) { set = 'C'; continue; }
      if (set === 'C') out += (c < 10 ? '0' : '') + c;
      else out += String.fromCharCode(c + 32);
    }
    return { text: out, codes: codes };
  }

  /* يرسم الباركود كـ SVG (بدون أي صورة أو مكتبة) */
  function svg(text, opts) {
    opts = opts || {};
    var enc = encode(text);
    var moduleWidth = opts.moduleWidth || 1;
    var height = opts.height || 40;
    var quiet = 10 * moduleWidth; // هامش أبيض 10 وحدات على كل جانب
    var width = enc.modules * moduleWidth + quiet * 2;
    var x = quiet, rects = '', i = 0;
    while (i < enc.bits.length) {
      if (enc.bits.charAt(i) === '1') {
        var run = 0;
        while (enc.bits.charAt(i + run) === '1') run++;
        rects += '<rect x="' + (x + i * moduleWidth) + '" y="0" width="' + (run * moduleWidth) + '" height="' + height + '"/>';
        i += run;
      } else i++;
    }
    return {
      svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width + ' ' + height + '" width="' + width + '" height="' + height +
        '" preserveAspectRatio="none" shape-rendering="crispEdges" fill="#000"><rect width="' + width + '" height="' + height + '" fill="#fff"/>' + rects + '</svg>',
      modules: enc.modules, width: width, height: height
    };
  }

  var api = { encode: encode, decode: decode, svg: svg, toCodes: toCodes };
  root.Code128 = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
