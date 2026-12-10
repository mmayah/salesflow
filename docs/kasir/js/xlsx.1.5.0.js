/* قراءة وكتابة ملفات إكسيل (xlsx) و CSV جوه البرنامج — من غير أي مكتبة من الإنترنت */
(function (root) {
  'use strict';

  /* ---------- CRC32 لكتابة ملفات ZIP ---------- */
  var CRC_T = (function () {
    var t = new Uint32Array(256);
    for (var n = 0; n < 256; n++) {
      var c = n;
      for (var k = 0; k < 8; k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    return t;
  })();

  function crc32(u8) {
    var c = 0xFFFFFFFF;
    for (var i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }

  var enc = new TextEncoder();
  var dec = new TextDecoder('utf-8');

  function supported() {
    return typeof DecompressionStream !== 'undefined' && typeof DOMParser !== 'undefined';
  }

  function inflateRaw(u8) {
    if (typeof DecompressionStream === 'undefined') {
      return Promise.reject(new Error('المتصفح ده مش بيدعم قراءة ملفات إكسيل. حوّل الملف لـ CSV أو افتح البرنامج في كروم أو إيدج.'));
    }
    var ds = new DecompressionStream('deflate-raw');
    return new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer().then(function (ab) { return new Uint8Array(ab); });
  }

  function deflateRaw(u8) {
    if (typeof CompressionStream === 'undefined') return Promise.resolve(null);
    var cs = new CompressionStream('deflate-raw');
    return new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer()
      .then(function (ab) { return new Uint8Array(ab); })
      .catch(function () { return null; });
  }

  /* ---------- قراءة ZIP ---------- */
  function unzip(buf) {
    var dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    var eocd = -1;
    for (var i = buf.length - 22; i >= 0 && i >= buf.length - 66000; i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('الملف مش ملف إكسيل صالح (مفيش فهرس ZIP)');
    var count = dv.getUint16(eocd + 10, true);
    var p = dv.getUint32(eocd + 16, true);
    var out = {};
    for (var n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      var method = dv.getUint16(p + 10, true);
      var compSize = dv.getUint32(p + 20, true);
      var nameLen = dv.getUint16(p + 28, true);
      var extraLen = dv.getUint16(p + 30, true);
      var cmtLen = dv.getUint16(p + 32, true);
      var lho = dv.getUint32(p + 42, true);
      var name = dec.decode(buf.subarray(p + 46, p + 46 + nameLen));
      var lnameLen = dv.getUint16(lho + 26, true);
      var lextraLen = dv.getUint16(lho + 28, true);
      var start = lho + 30 + lnameLen + lextraLen;
      out[name] = { method: method, data: buf.subarray(start, start + compSize) };
      p += 46 + nameLen + extraLen + cmtLen;
    }
    return out;
  }

  function entryText(zip, name) {
    var e = zip[name];
    if (!e) return Promise.resolve('');
    var raw = e.method === 0 ? Promise.resolve(e.data) : inflateRaw(e.data);
    return raw.then(function (u8) { return dec.decode(u8); });
  }

  /* ---------- خلايا الشيت ---------- */
  function colIndex(ref) {
    var m = /^([A-Z]+)/.exec(String(ref || '').toUpperCase());
    if (!m) return -1;
    var s = m[1], n = 0;
    for (var i = 0; i < s.length; i++) n = n * 26 + (s.charCodeAt(i) - 64);
    return n - 1;
  }

  function parseSheet(xml, shared) {
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('ملف الإكسيل فيه جزء تالف مش مقروء');
    var rowEls = doc.getElementsByTagName('row');
    var rows = [];
    for (var i = 0; i < rowEls.length; i++) {
      var cells = rowEls[i].getElementsByTagName('c');
      var arr = [];
      for (var j = 0; j < cells.length; j++) {
        var c = cells[j];
        var col = colIndex(c.getAttribute('r'));
        if (col < 0) col = j;
        var t = c.getAttribute('t');
        var vEl = c.getElementsByTagName('v')[0];
        var val = '';
        if (t === 's' && vEl) val = shared[Number(vEl.textContent)] || '';
        else if (t === 'inlineStr') {
          var parts = c.getElementsByTagName('t');
          var buf = '';
          for (var k = 0; k < parts.length; k++) buf += parts[k].textContent;
          val = buf;
        } else if (vEl) val = vEl.textContent;
        arr[col] = val;
      }
      rows.push(arr);
    }
    return rows;
  }

  function parseShared(xml) {
    if (!xml) return [];
    var doc = new DOMParser().parseFromString(xml, 'application/xml');
    var sis = doc.getElementsByTagName('si');
    var out = [];
    for (var i = 0; i < sis.length; i++) {
      var parts = sis[i].getElementsByTagName('t');
      var s = '';
      for (var k = 0; k < parts.length; k++) s += parts[k].textContent;
      out.push(s);
    }
    return out;
  }

  /* أول شيت في الملف */
  function firstSheetPath(zip) {
    var names = Object.keys(zip);
    var direct = names.filter(function (n) { return /^xl\/worksheets\/sheet1\.xml$/i.test(n); })[0];
    if (direct) return Promise.resolve(direct);
    var any = names.filter(function (n) { return /^xl\/worksheets\/.*\.xml$/i.test(n); }).sort()[0];
    if (any) return Promise.resolve(any);
    return entryText(zip, 'xl/workbook.xml').then(function (wb) {
      var m = /<sheet[^>]*r:id="([^"]+)"/.exec(wb || '');
      if (!m) throw new Error('الملف مفيهوش أي شيت');
      return entryText(zip, 'xl/_rels/workbook.xml.rels').then(function (rels) {
        var re = new RegExp('<Relationship[^>]*Id="' + m[1] + '"[^>]*Target="([^"]+)"', 'i');
        var t = re.exec(rels || '');
        if (!t) throw new Error('مش قادر ألاقي الشيت جوه الملف');
        return 'xl/' + String(t[1]).replace(/^\/?xl\//, '').replace(/^\.\//, '');
      });
    });
  }

  function readXlsx(buf) {
    var zip = unzip(buf);
    return Promise.all([firstSheetPath(zip), entryText(zip, 'xl/sharedStrings.xml')]).then(function (r) {
      var sheetPath = r[0], sharedXml = r[1];
      return entryText(zip, sheetPath).then(function (sheetXml) {
        return parseSheet(sheetXml, parseShared(sharedXml));
      });
    });
  }

  /* ---------- كتابة ملف إكسيل ---------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function colName(i) {
    var s = '';
    i = Number(i) + 1;
    while (i > 0) { var m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }

  function sheetXml(rows) {
    var body = rows.map(function (row, r) {
      var cells = (row || []).map(function (v, c) {
        var ref = colName(c) + (r + 1);
        if (v === null || v === undefined || v === '') return '<c r="' + ref + '"/>';
        if (typeof v === 'number' && isFinite(v)) return '<c r="' + ref + '"><v>' + v + '</v></c>';
        return '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + esc(v) + '</t></is></c>';
      }).join('');
      return '<row r="' + (r + 1) + '">' + cells + '</row>';
    }).join('');
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' + body + '</sheetData></worksheet>';
  }

  var CONTENT_TYPES = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>' +
    '</Types>';

  var ROOT_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>';

  var WORKBOOK_RELS = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>' +
    '</Relationships>';

  function workbookXml(sheetName) {
    return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" ' +
      'xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets><sheet name="' + esc(sheetName || 'Sheet1').slice(0, 31) + '" sheetId="1" r:id="rId1"/></sheets></workbook>';
  }

  /* ---------- كتابة ZIP ---------- */
  function zip(entries) {
    /* entries: [{name, data: Uint8Array}] */
    var parts = [], central = [], offset = 0;
    function u16(n) { return [n & 0xFF, (n >>> 8) & 0xFF]; }
    function u32(n) { return [n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]; }
    entries.forEach(function (e) {
      var nameBytes = enc.encode(e.name);
      var crc = crc32(e.data);
      var stored = e.method === 0;
      var head = [].concat(u32(0x04034b50), u16(20), u16(0), u16(stored ? 0 : 8), u16(0), u16(0),
        u32(crc), u32(e.data.length), u32(e.data.length), u16(nameBytes.length), u16(0));
      var rec = new Uint8Array(head.length + nameBytes.length + e.data.length);
      rec.set(head, 0);
      rec.set(nameBytes, head.length);
      rec.set(e.data, head.length + nameBytes.length);
      parts.push(rec);
      var cen = [].concat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(stored ? 0 : 8), u16(0), u16(0),
        u32(crc), u32(e.data.length), u32(e.data.length), u16(nameBytes.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset));
      var c = new Uint8Array(cen.length + nameBytes.length);
      c.set(cen, 0); c.set(nameBytes, cen.length);
      central.push(c);
      offset += rec.length;
    });
    var cdSize = central.reduce(function (a, c) { return a + c.length; }, 0);
    var end = new Uint8Array([].concat(u32(0x06054b50), u16(0), u16(0), u16(entries.length), u16(entries.length),
      u32(cdSize), u32(offset), u16(0)));
    var total = offset + cdSize + end.length;
    var all = new Uint8Array(total);
    var at = 0;
    parts.forEach(function (p) { all.set(p, at); at += p.length; });
    central.forEach(function (p) { all.set(p, at); at += p.length; });
    all.set(end, at);
    return all;
  }

  function toBlob(rows, sheetName) {
    var files = [
      { name: '[Content_Types].xml', text: CONTENT_TYPES },
      { name: '_rels/.rels', text: ROOT_RELS },
      { name: 'xl/workbook.xml', text: workbookXml(sheetName) },
      { name: 'xl/_rels/workbook.xml.rels', text: WORKBOOK_RELS },
      { name: 'xl/worksheets/sheet1.xml', text: sheetXml(rows) }
    ];
    return Promise.all(files.map(function (f) {
      var data = enc.encode(f.text);
      return deflateRaw(data).then(function (z) {
        return z ? { name: f.name, data: z, method: 8 } : { name: f.name, data: data, method: 0 };
      });
    })).then(function (entries) {
      return new Blob([zip(entries)], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    });
  }

  /* ---------- CSV ---------- */
  function parseCsv(text) {
    text = String(text || '').replace(/^\uFEFF/, '');
    var firstLine = text.split(/\r?\n/)[0] || '';
    var delim = ',';
    var counts = { ',': (firstLine.match(/,/g) || []).length, ';': (firstLine.match(/;/g) || []).length, '\t': (firstLine.match(/\t/g) || []).length };
    if (counts[';'] > counts[','] && counts[';'] >= counts['\t']) delim = ';';
    else if (counts['\t'] > counts[','] && counts['\t'] > counts[';']) delim = '\t';
    var rows = [], row = [], cell = '', q = false;
    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (q) {
        if (ch === '"') {
          if (text[i + 1] === '"') { cell += '"'; i++; } else q = false;
        } else cell += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cell); cell = ''; }
      else if (ch === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (ch === '\r') { /* تجاهل */ }
      else cell += ch;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function toCsv(rows) {
    return rows.map(function (r) {
      return (r || []).map(function (v) {
        var s = v == null ? '' : String(v);
        return /[",\n;]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  }

  /* رقم الخلية كتاريخ إكسيل (1900) → YYYY-MM-DD */
  function excelSerialToDate(n) {
    n = Number(n);
    if (!isFinite(n) || n < 20000 || n > 80000) return '';
    var ms = Math.round((n - 25569) * 86400 * 1000);
    var d = new Date(ms);
    if (isNaN(d.getTime())) return '';
    var p = function (x) { return String(x).padStart(2, '0'); };
    return d.getUTCFullYear() + '-' + p(d.getUTCMonth() + 1) + '-' + p(d.getUTCDate());
  }

  function readFile(file) {
    return file.arrayBuffer().then(function (buf) {
      var u8 = new Uint8Array(buf);
      var isZip = u8.length > 4 && u8[0] === 0x50 && u8[1] === 0x4B;
      if (isZip) return readXlsx(u8);
      return parseCsv(dec.decode(u8));
    });
  }

  root.XLSX = {
    supported: supported,
    readFile: readFile,
    readXlsx: readXlsx,
    parseCsv: parseCsv,
    toCsv: toCsv,
    toBlob: toBlob,
    excelSerialToDate: excelSerialToDate,
    colName: colName
  };
})(window);
