/* مولّد باركود EAN-13 (13 رقم) — بيتستخدم للملصقات لأن عرضه أقل من Code128 بكتير */
(function (root) {
  'use strict';

  var L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
  var G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111'];
  var R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100'];
  var PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];

  function checkDigit(d12) {
    var sum = 0;
    for (var i = 0; i < 12; i++) sum += Number(d12[i]) * (i % 2 ? 3 : 1);
    return String((10 - (sum % 10)) % 10);
  }

  function valid(code) {
    var s = String(code == null ? '' : code).trim();
    return /^\d{13}$/.test(s) && s[12] === checkDigit(s.slice(0, 12));
  }

  /* 95 بت (بدون المناطق الهادية) */
  function bits(code) {
    var s = String(code);
    if (!valid(s)) throw new Error('الباركود مش EAN-13 صحيح: ' + s);
    var parity = PARITY[Number(s[0])];
    var out = '101';
    for (var i = 1; i <= 6; i++) {
      var d = Number(s[i]);
      out += parity[i - 1] === 'L' ? L[d] : G[d];
    }
    out += '01010';
    for (var j = 7; j <= 12; j++) out += R[Number(s[j])];
    out += '101';
    return out;
  }

  /* SVG بعرض الوحدة والارتفاع المطلوبين، مع منطقة هادية 9 وحدات على كل جانب */
  function svg(code, moduleWidth, height, opts) {
    opts = opts || {};
    var quiet = opts.quiet == null ? 9 : Number(opts.quiet);
    var b = bits(code);
    var m = Number(moduleWidth) || 1;
    var total = b.length + quiet * 2;
    var width = total * m;
    var rects = '';
    var runStart = -1;
    for (var i = 0; i <= b.length; i++) {
      var on = i < b.length && b[i] === '1';
      if (on && runStart < 0) runStart = i;
      if (!on && runStart >= 0) {
        rects += '<rect x="' + ((runStart + quiet) * m).toFixed(2) + '" y="0" width="' + ((i - runStart) * m).toFixed(2) +
          '" height="' + height + '" fill="#000"/>';
        runStart = -1;
      }
    }
    var h = Number(height) || 40;
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + width.toFixed(2) + ' ' + h + '" width="' + width.toFixed(2) + '" height="' + h + '" ' +
      'preserveAspectRatio="none" shape-rendering="crispEdges"><rect width="' + width.toFixed(2) + '" height="' + h + '" fill="#fff"/>' + rects + '</svg>';
  }

  root.EAN13 = { valid: valid, bits: bits, svg: svg, checkDigit: checkDigit, modules: 95 };
})(window);
