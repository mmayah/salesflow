/* نجّوم المذاكرة — صور SVG مرسومة محليًا لأسئلة «دوس على الصورة» (بدون أي صور خارجية) */
(function () {
  var Z = 'class="hz"';

  /* ---------- خريطة مصر مبسطة ---------- */
  var egypt =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="خريطة مصر"><rect x="0" y="0" width="320" height="240" fill="#dceeff"/><rect data-zone="med" class="hz hzsea" x="0" y="0" width="320" height="46.0"/><text x="120" y="36.0" text-anchor="middle" font-size="11" fill="#33416e">البحر المتوسط</text><path data-zone="redsea" class="hz hzsea" d="M167.9 80.6 L320 80.6 L320 236 L161.0 236 L185.2 193.2 Z"/><defs><clipPath id="egClip"><path d="M224.3 232.0 L155.8 232.0 L88.7 232.0 L19.2 232.0 L19.2 160.5 L19.2 91.5 L14.0 75.9 L18.5 63.9 L15.8 55.6 L22.0 46.3 L45.0 46.0 L61.7 51.1 L78.8 56.9 L86.8 59.9 L100.2 53.7 L107.3 48.2 L122.5 46.6 L134.8 49.0 L139.5 58.7 L143.5 52.3 L157.4 56.9 L170.9 58.0 L179.4 53.1 L179.4 53.1 L189.0 81.4 L190.7 86.4 L185.9 94.2 L182.2 108.9 L177.5 119.0 L173.4 122.4 L167.7 116.1 L159.9 107.5 L147.5 79.7 L145.7 81.4 L152.9 101.9 L163.5 121.4 L176.6 151.6 L183.0 162.2 L188.5 173.1 L204.0 194.6 L200.6 198.0 L201.2 210.6 L221.3 228.0 L224.3 232.0 Z"/></clipPath></defs><path d="M224.3 232.0 L155.8 232.0 L88.7 232.0 L19.2 232.0 L19.2 160.5 L19.2 91.5 L14.0 75.9 L18.5 63.9 L15.8 55.6 L22.0 46.3 L45.0 46.0 L61.7 51.1 L78.8 56.9 L86.8 59.9 L100.2 53.7 L107.3 48.2 L122.5 46.6 L134.8 49.0 L139.5 58.7 L143.5 52.3 L157.4 56.9 L170.9 58.0 L179.4 53.1 L179.4 53.1 L189.0 81.4 L190.7 86.4 L185.9 94.2 L182.2 108.9 L177.5 119.0 L173.4 122.4 L167.7 116.1 L159.9 107.5 L147.5 79.7 L145.7 81.4 L152.9 101.9 L163.5 121.4 L176.6 151.6 L183.0 162.2 L188.5 173.1 L204.0 194.6 L200.6 198.0 L201.2 210.6 L221.3 228.0 L224.3 232.0 Z" fill="#f7eed8" stroke="#cbb489" stroke-width="2.5" stroke-linejoin="round"/><g clip-path="url(#egClip)"><path data-zone="west" class="hz" d="M10.5 69.0 L110.8 69.0 L110.8 232.0 L10.5 232.0 Z"/><path data-zone="upper" class="hz" d="M110.8 96.2 L164.4 96.2 L164.4 232.0 L110.8 232.0 Z"/><path data-zone="east" class="hz" d="M141.9 88.4 L224.9 88.4 L224.9 232.0 L141.9 232.0 Z"/><path data-zone="delta" class="hz" d="M98.7 45.7 L148.9 45.7 L148.9 76.8 L98.7 76.8 Z"/><path data-zone="sinai" class="hz" d="M145.4 50.6 L191.2 50.6 L191.2 123.3 L145.4 123.3 Z"/></g><polyline data-zone="nile" class="hz" points="155.8 191.3 151.4 150.5 133.3 105.9 126.4 75.8" fill="none" stroke="#4f9fe0" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/><circle data-zone="alex" class="hz" cx="104.2" cy="53.5" r="8"/><circle data-zone="alex" data-hit="1" cx="104.2" cy="53.5" r="18" fill="transparent" stroke="none"/><circle data-zone="cairo" class="hz" cx="127.1" cy="75.8" r="8"/><circle data-zone="cairo" data-hit="1" cx="127.1" cy="75.8" r="18" fill="transparent" stroke="none"/><text x="92.2" y="57.5" text-anchor="end" font-size="10" fill="#33416e">الإسكندرية</text><text x="139.1" y="79.8" text-anchor="start" font-size="10" fill="#33416e">القاهرة</text></svg>';

  /* ---------- أجزاء النبات ---------- */
  var plant =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="أجزاء النبات">' +
    '<rect x="0" y="0" width="320" height="240" fill="#f3faf2"/>' +
    '<rect x="0" y="196" width="320" height="44" fill="#cbb08a"/>' +
    '<circle cx="60" cy="214" r="2" fill="#b2956f"/><circle cx="96" cy="228" r="2" fill="#b2956f"/><circle cx="248" cy="216" r="2" fill="#b2956f"/><circle cx="282" cy="230" r="2" fill="#b2956f"/>' +
    /* الجذور: جذر رئيسي + فروع */
    '<path data-zone="root" class="hz hzroot" d="M158 196 L158 232 M158 210 L136 226 M158 210 L182 228 M158 222 L142 236 M158 222 L176 236" fill="none" stroke="#a9743f" stroke-width="6" stroke-linecap="round"/>' +
    /* الساق مع فرعين */
    '<path data-zone="stem" class="hz hzstem" d="M150 196 C148 160 152 128 158 104 L170 104 C166 132 164 164 166 196 Z"/>' +
    '<path d="M160 150 C146 146 132 150 120 160" fill="none" stroke="#4f9d52" stroke-width="5" stroke-linecap="round"/>' +
    '<path d="M163 130 C178 124 194 128 206 138" fill="none" stroke="#4f9d52" stroke-width="5" stroke-linecap="round"/>' +
    /* الورقة اليمين */
    '<path data-zone="leaf" class="hz hzleaf" d="M196 132 C214 116 246 112 266 122 C258 146 226 160 200 148 C196 142 194 136 196 132 Z"/>' +
    '<path d="M202 142 C218 134 240 128 260 124" fill="none" stroke="#3d8544" stroke-width="2" stroke-linecap="round"/>' +
    /* الورقة الشمال */
    '<path data-zone="leaf" class="hz hzleaf" d="M126 158 C108 142 78 138 58 148 C66 172 96 186 122 174 C126 168 128 162 126 158 Z"/>' +
    '<path d="M120 168 C104 160 84 154 64 150" fill="none" stroke="#3d8544" stroke-width="2" stroke-linecap="round"/>' +
    /* الزهرة: بتلات + قلب */
    '<g data-zone="flower" class="hz hzflower">' +
      '<ellipse cx="164" cy="58" rx="15" ry="26" transform="rotate(-30 164 88)"/>' +
      '<ellipse cx="164" cy="58" rx="15" ry="26" transform="rotate(30 164 88)"/>' +
      '<ellipse cx="132" cy="84" rx="15" ry="26" transform="rotate(-70 150 88)"/>' +
      '<ellipse cx="196" cy="84" rx="15" ry="26" transform="rotate(70 178 88)"/>' +
      '<ellipse cx="164" cy="100" rx="15" ry="22"/>' +
      '<circle cx="164" cy="86" r="14" fill="#ffd166" stroke="#e0a800" stroke-width="2"/>' +
    '</g>' +
    '</svg>';

  /* ---------- دورة الماء ---------- */
  var water =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="دورة الماء">' +
    '<rect x="0" y="0" width="320" height="240" fill="#e9f4ff"/>' +
    /* الشمس + أشعة */
    '<g data-zone="sun" class="hz">' +
      '<circle cx="46" cy="42" r="22"/>' +
      '<path d="M46 8 L46 0 M46 76 L46 84 M12 42 L4 42 M80 42 L88 42 M22 18 L16 12 M70 66 L76 72 M70 18 L76 12 M22 66 L16 72" stroke="#f2b705" stroke-width="4" stroke-linecap="round"/>' +
    '</g>' +
    /* السحاب */
    '<g data-zone="cloud" class="hz">' +
      '<ellipse cx="150" cy="58" rx="34" ry="22"/>' +
      '<ellipse cx="184" cy="52" rx="30" ry="24"/>' +
      '<ellipse cx="214" cy="62" rx="26" ry="18"/>' +
    '</g>' +
    /* المطر */
    '<path data-zone="rain" class="hz hzrain" d="M150 84 L142 116 M172 84 L164 116 M194 84 L186 116 M216 84 L208 116 M128 86 L120 112" stroke-width="5" stroke-linecap="round"/>' +
    /* الجبل */
    '<path data-zone="mountain" ' + Z + ' d="M70 196 L132 96 L196 196 Z"/>' +
    '<path d="M112 132 L132 96 L152 132 L142 126 L132 132 L122 126 Z" fill="#ffffff" stroke="#cfd8e3" stroke-width="1.5"/>' +
    /* البحر */
    '<rect data-zone="sea" class="hz hzwater" x="204" y="164" width="112" height="60" rx="10"/>' +
    '<path d="M212 186 q12 -8 24 0 q12 8 24 0 q12 -8 24 0 M212 202 q12 -8 24 0 q12 8 24 0 q12 -8 24 0" fill="none" stroke="#ffffff" stroke-width="3" opacity=".75"/>' +
    '<text x="260" y="222" text-anchor="middle" font-size="11" fill="#2b5f85">بحر</text>' +
    /* أسهم التبخر */
    '<path d="M250 160 C258 140 250 124 236 112" fill="none" stroke="#8ec5f0" stroke-width="3.5" stroke-dasharray="7 6" stroke-linecap="round"/>' +
    '<path d="M236 112 l-2 12 l10 -6 z" fill="#8ec5f0"/>' +
    '</svg>';

  /* ---------- أشكال هندسية ---------- */
  var shapes =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="أشكال هندسية">' +
    '<rect x="0" y="0" width="320" height="240" fill="#fbf8ff"/>' +
    '<circle data-zone="circle" ' + Z + ' cx="64" cy="64" r="40"/>' +
    '<path data-zone="triangle" ' + Z + ' d="M170 104 L222 20 L274 104 Z"/>' +
    '<rect data-zone="square" ' + Z + ' x="26" y="130" width="80" height="80" rx="4"/>' +
    '<rect data-zone="rectangle" ' + Z + ' x="130" y="140" width="116" height="66" rx="4"/>' +
    '<path data-zone="rhombus" ' + Z + ' d="M262 128 L296 176 L262 224 L228 176 Z"/>' +
    '</svg>';

  /* ---------- خريطة مصر القديمة / مواقع أثرية ---------- */
  var ancient =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="خريطة آثار مصر">' +
    '<rect x="0" y="0" width="320" height="240" fill="#fdf7ee"/>' +
    '<path d="M20 40 L300 40 L286 220 L30 220 Z" fill="#f2e6cf" stroke="#d3bb92" stroke-width="3"/>' +
    '<path d="M160 44 L166 220" fill="none" stroke="#5aa9e6" stroke-width="6"/>' +
    '<circle data-zone="giza" ' + Z + ' cx="150" cy="70" r="12"/>' +
    '<circle data-zone="luxor" ' + Z + ' cx="170" cy="150" r="12"/>' +
    '<circle data-zone="aswan" ' + Z + ' cx="164" cy="196" r="12"/>' +
    '<circle data-zone="alex2" ' + Z + ' cx="96" cy="56" r="12"/>' +
    '<text x="150" y="96" text-anchor="middle" font-size="9" fill="#6b5a3e">الجيزة</text>' +
    '<text x="200" y="154" text-anchor="middle" font-size="9" fill="#6b5a3e">الأقصر</text>' +
    '<text x="164" y="222" text-anchor="middle" font-size="9" fill="#6b5a3e">أسوان</text>' +
    '</svg>';

  window.Arts = { egypt: egypt, plant: plant, water: water, shapes: shapes, ancient: ancient };
})();
