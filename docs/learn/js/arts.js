/* نجّوم المذاكرة — صور SVG مرسومة محليًا لأسئلة «دوس على الصورة» (بدون أي صور خارجية) */
(function () {
  var Z = 'class="hz"';

  /* ---------- خريطة مصر مبسطة ---------- */
  var egypt =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="خريطة مصر">' +
    '<rect x="0" y="0" width="320" height="240" fill="#f4f8ff"/>' +
    '<rect data-zone="med" ' + Z + ' x="8" y="6" width="304" height="20" rx="6"/>' +
    '<text x="160" y="20" text-anchor="middle" font-size="10" fill="#33416e">البحر المتوسط</text>' +
    '<path d="M38 46 L214 44 L282 52 L258 116 L302 142 L298 214 L42 210 Z" fill="#f7efdc" stroke="#e0cfae" stroke-width="3" stroke-linejoin="round"/>' +
    '<path data-zone="west" ' + Z + ' d="M40 48 L150 46 L150 210 L42 210 Z"/>' +
    '<path data-zone="delta" ' + Z + ' d="M150 46 L212 46 L188 96 L156 96 Z"/>' +
    '<path data-zone="upper" ' + Z + ' d="M152 100 L190 104 L190 210 L152 210 Z"/>' +
    '<path data-zone="east" ' + Z + ' d="M192 108 L236 122 L234 210 L192 210 Z"/>' +
    '<path data-zone="sinai" ' + Z + ' d="M214 46 L280 54 L256 116 L214 100 Z"/>' +
    '<path data-zone="redsea" ' + Z + ' d="M238 124 L300 142 L296 212 L238 208 Z"/>' +
    '<path data-zone="nile" ' + Z + ' d="M184 62 L178 104 L174 152 L170 208" fill="none" stroke="#5aa9e6" stroke-width="6" stroke-linecap="round"/>' +
    '<circle data-zone="alex" ' + Z + ' cx="150" cy="36" r="10"/>' +
    '<circle data-zone="cairo" ' + Z + ' cx="190" cy="104" r="10"/>' +
    '<text x="140" y="30" text-anchor="end" font-size="10" fill="#33416e">الإسكندرية</text>' +
    '<text x="202" y="100" text-anchor="start" font-size="10" fill="#33416e">القاهرة</text>' +
    '</svg>';

  /* ---------- أجزاء النبات ---------- */
  var plant =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="أجزاء النبات">' +
    '<rect x="0" y="0" width="320" height="240" fill="#f6fbf4"/>' +
    '<rect x="0" y="196" width="320" height="44" fill="#d9c7a3"/>' +
    '<path data-zone="root" ' + Z + ' d="M150 196 L150 236 M150 214 L132 232 M150 214 L170 232" fill="none" stroke="#a9743f" stroke-width="7" stroke-linecap="round"/>' +
    '<rect data-zone="stem" ' + Z + ' x="146" y="96" width="16" height="102" rx="6"/>' +
    '<ellipse data-zone="leaf" ' + Z + ' cx="196" cy="132" rx="42" ry="22"/>' +
    '<ellipse data-zone="leaf" ' + Z + ' cx="100" cy="158" rx="36" ry="18"/>' +
    '<circle data-zone="flower" ' + Z + ' cx="154" cy="76" r="16"/>' +
    '<circle cx="126" cy="70" r="14" fill="#ffc9de" stroke="#e08ab0" stroke-width="2"/>' +
    '<circle cx="182" cy="70" r="14" fill="#ffc9de" stroke="#e08ab0" stroke-width="2"/>' +
    '<circle cx="154" cy="48" r="14" fill="#ffc9de" stroke="#e08ab0" stroke-width="2"/>' +
    '<text x="154" y="80" text-anchor="middle" font-size="10" fill="#5c3a2e">زهرة</text>' +
    '</svg>';

  /* ---------- دورة الماء ---------- */
  var water =
    '<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="دورة الماء">' +
    '<rect x="0" y="0" width="320" height="240" fill="#eef6ff"/>' +
    '<circle data-zone="sun" ' + Z + ' cx="52" cy="44" r="24"/>' +
    '<text x="52" y="48" text-anchor="middle" font-size="10" fill="#33416e">شمس</text>' +
    '<ellipse data-zone="cloud" ' + Z + ' cx="170" cy="52" rx="46" ry="24"/>' +
    '<path data-zone="rain" ' + Z + ' d="M140 82 L134 108 M162 82 L156 108 M184 82 L178 108 M206 82 L200 108" stroke="#5aa9e6" stroke-width="6" stroke-linecap="round"/>' +
    '<path data-zone="mountain" ' + Z + ' d="M96 190 L140 110 L186 190 Z"/>' +
    '<rect data-zone="sea" ' + Z + ' x="196" y="168" width="112" height="52" rx="8"/>' +
    '<text x="252" y="200" text-anchor="middle" font-size="11" fill="#33416e">بحر</text>' +
    '<path d="M96 200 q10 -10 20 0 q10 -10 20 0" fill="none" stroke="#8fd0f0" stroke-width="4"/>' +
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
