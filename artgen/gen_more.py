# -*- coding: utf-8 -*-
"""رسومات إضافية لأسئلة الصور — نفس أسلوب التدرجات والظل."""

def G(i, c1, c2, x1=0, y1=0, x2=0, y2=1):
    return '<linearGradient id="%s" x1="%s" y1="%s" x2="%s" y2="%s"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (i, x1, y1, x2, y2, c1, c2)

def R(i, c1, c2):
    return '<radialGradient id="%s" cx="0.35" cy="0.3" r="0.75"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></radialGradient>' % (i, c1, c2)

SH = '<filter id="%s" x="-30%%" y="-30%%" width="160%%" height="160%%"><feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#3b2f1e" flood-opacity="0.18"/></filter>'

def states():
    d = ('<defs>' + G('stSky', '#EAF6FF', '#FFFDF3') + G('stIce', '#DFF4FF', '#8FC9EA')
         + G('stWater', '#A8DEFF', '#3D9BE0') + G('stGlass', '#FFFFFF', '#DDEBF5')
         + G('stSteam', '#FFFFFF', '#D9E6F0') + SH % 'stSh' + '</defs>')
    s = ['<svg viewBox="0 0 320 200" class="hotimg" role="img" aria-label="حالات المادة">', d,
         '<rect width="320" height="200" fill="url(#stSky)"/>']
    # جامد: مكعب ثلج
    s.append('<g data-zone="solid" class="hz2" filter="url(#stSh)">'
             '<path d="M26 96 L62 80 L98 96 L62 112 Z" fill="#EAF8FF" stroke="#7FB6D6" stroke-width="2" stroke-linejoin="round"/>'
             '<path d="M26 96 L62 112 L62 172 L26 156 Z" fill="url(#stIce)" stroke="#7FB6D6" stroke-width="2" stroke-linejoin="round"/>'
             '<path d="M98 96 L62 112 L62 172 L98 156 Z" fill="#A9D7EE" stroke="#7FB6D6" stroke-width="2" stroke-linejoin="round"/>'
             '<path d="M36 92 L56 84" stroke="#FFFFFF" stroke-width="3" opacity=".85" stroke-linecap="round"/></g>')
    # سائل: كوب ماء
    s.append('<g data-zone="liquid" class="hz2" filter="url(#stSh)">'
             '<path d="M132 72 L188 72 L181 164 C180 170 175 174 169 174 L151 174 C145 174 140 170 139 164 Z" fill="url(#stGlass)" stroke="#BFD9E8" stroke-width="2"/>'
             '<path d="M135 104 L185 104 L179 162 C178 167 174 170 169 170 L151 170 C146 170 142 167 141 162 Z" fill="url(#stWater)"/>'
             '<ellipse cx="160" cy="104" rx="25" ry="4.5" fill="#CFEEFF" opacity=".9"/>'
             '<path d="M141 112 L143 152" stroke="#FFFFFF" stroke-width="3" opacity=".45" stroke-linecap="round"/></g>')
    # غاز: بخار متصاعد من إناء
    s.append('<g data-zone="gas" class="hz2" filter="url(#stSh)">'
             '<path d="M228 134 L294 134 L288 168 C287 172 283 175 279 175 L243 175 C239 175 235 172 234 168 Z" fill="url(#stGlass)" stroke="#BFD9E8" stroke-width="2"/>'
             '<ellipse cx="261" cy="134" rx="33" ry="5.5" fill="#EAF6FD" stroke="#BFD9E8" stroke-width="2"/>'
             '<g fill="none" stroke="#AFCFE3" stroke-width="4.5" stroke-linecap="round" opacity=".95">'
             '<path d="M244 122 C236 112 252 106 244 96 C236 86 250 80 244 70"/>'
             '<path d="M261 118 C253 106 269 100 261 88 C253 76 267 70 261 60"/>'
             '<path d="M278 122 C270 112 286 106 278 96 C270 86 284 80 278 70"/>'
             '</g></g>')
    s.append('</svg>')
    return ''.join(s)

def angles():
    d = ('<defs>' + G('anSky', '#FFF9EF', '#EFF6FF') + G('anRay', '#8AB6E8', '#3B7FC4')
         + G('anRay2', '#FFC98A', '#E8892F') + G('anRay3', '#A8DFA0', '#3F9E52') + SH % 'anSh' + '</defs>')
    s = ['<svg viewBox="0 30 320 160" class="hotimg" role="img" aria-label="أنواع الزوايا">', d,
         '<rect x="0" y="30" width="320" height="160" fill="url(#anSky)"/>',
         '<g filter="url(#anSh)">',
         '<rect data-zone="acute" class="hz2" x="6" y="80" width="98" height="98" rx="18" fill="#FFFFFF" opacity=".94"/>',
         '<rect data-zone="right" class="hz2" x="111" y="80" width="98" height="98" rx="18" fill="#FFFFFF" opacity=".94"/>',
         '<rect data-zone="obtuse" class="hz2" x="216" y="80" width="98" height="98" rx="18" fill="#FFFFFF" opacity=".94"/>',
         '</g>',
         '<g stroke="url(#anRay)" stroke-width="7" stroke-linecap="round" fill="none">'
         '<path d="M32 160 L98 160"/><path d="M32 160 L82.6 117.6"/></g>'
         '<path d="M58 160 A26 26 0 0 0 51.9 143.3" fill="none" stroke="#3B7FC4" stroke-width="3"/>',
         '<g stroke="url(#anRay2)" stroke-width="7" stroke-linecap="round" fill="none">'
         '<path d="M137 160 L203 160"/><path d="M137 160 L137 94"/></g>'
         '<path d="M137 136 L161 136 L161 160" fill="none" stroke="#E8892F" stroke-width="3"/>',
         '<g stroke="url(#anRay3)" stroke-width="7" stroke-linecap="round" fill="none">'
         '<path d="M248 160 L314 160"/><path d="M248 160 L220.1 100.2"/></g>'
         '<path d="M274 160 A26 26 0 0 0 237 136.4" fill="none" stroke="#3F9E52" stroke-width="3"/>',
         '</svg>']
    return ''.join(s)

def solids():
    d = ('<defs>' + G('soSky', '#F2F8FF', '#FFF9EF') + G('soA', '#FFD08A', '#E8892F')
         + R('soB', '#CFEBFF', '#3B8FD9') + G('soC', '#C8F0BE', '#4FA85B')
         + G('soD', '#E4C8FF', '#8B5BD6') + SH % 'soSh' + '</defs>')
    s = ['<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="المجسمات">', d,
         '<rect width="320" height="240" fill="url(#soSky)"/>', '<g filter="url(#soSh)">']
    # مكعب
    s.append('<g data-zone="cube" class="hz2">'
             '<path d="M24 64 L66 42 L108 64 L66 86 Z" fill="#FFE0AE"/>'
             '<path d="M24 64 L66 86 L66 150 L24 128 Z" fill="url(#soA)"/>'
             '<path d="M108 64 L66 86 L66 150 L108 128 Z" fill="#D97C22"/></g>')
    # كرة
    s.append('<circle data-zone="sphere" class="hz2" cx="238" cy="86" r="40" fill="url(#soB)"/>'
             '<ellipse cx="224" cy="70" rx="12" ry="8" fill="#FFFFFF" opacity=".55"/>')
    # أسطوانة
    s.append('<g data-zone="cylinder" class="hz2">'
             '<path d="M24 172 L24 214 C24 226 43 234 66 234 C89 234 108 226 108 214 L108 172 Z" fill="url(#soC)"/>'
             '<ellipse cx="66" cy="172" rx="42" ry="14" fill="#C8F0BE" stroke="#4FA85B" stroke-width="2"/></g>')
    # مخروط
    s.append('<g data-zone="cone" class="hz2">'
             '<path d="M238 154 L282 226 L194 226 Z" fill="url(#soD)"/>'
             '<ellipse cx="238" cy="226" rx="44" ry="13" fill="#C9A2F0" stroke="#8B5BD6" stroke-width="2"/></g>')
    s.append('</g></svg>')
    return ''.join(s)

def fractions():
    d = ('<defs>' + G('frSky', '#FFF9EF', '#F2F8FF') + G('frA', '#FFD08A', '#E8892F')
         + G('frB', '#9BD6FF', '#3B8FD9') + G('frC', '#C8F0BE', '#4FA85B') + SH % 'frSh' + '</defs>')
    s = ['<svg viewBox="0 0 320 200" class="hotimg" role="img" aria-label="الكسور">', d,
         '<rect width="320" height="200" fill="url(#frSky)"/>', '<g filter="url(#frSh)">']
    # نصف
    s.append('<g data-zone="half" class="hz2">'
             '<path d="M58 60 A44 44 0 0 1 58 148 Z" fill="url(#frA)"/>'
             '<path d="M58 60 A44 44 0 0 0 58 148 Z" fill="#FFFFFF"/>'
             '<circle cx="58" cy="104" r="44" fill="none" stroke="#D97C22" stroke-width="2.5"/></g>')
    # ربع
    s.append('<g data-zone="quarter" class="hz2">'
             '<path d="M160 104 L160 60 A44 44 0 0 1 204 104 Z" fill="url(#frB)"/>'
             '<circle cx="160" cy="104" r="44" fill="none" stroke="#2E7FC4" stroke-width="2.5"/>'
             '<path d="M160 60 L160 148 M116 104 L204 104" stroke="#2E7FC4" stroke-width="2.5"/></g>')
    # ثلث
    s.append('<g data-zone="third" class="hz2">'
             '<path d="M262 104 L262 60 A44 44 0 0 1 300 126 Z" fill="url(#frC)"/>'
             '<circle cx="262" cy="104" r="44" fill="none" stroke="#3F9E52" stroke-width="2.5"/>'
             '<path d="M262 104 L262 60 M262 104 L300 126 M262 104 L224 126" stroke="#3F9E52" stroke-width="2.5"/></g>')
    s.append('</g></svg>')
    return ''.join(s)

def weather():
    d = ('<defs>' + G('weSky', '#E8F6FF', '#FFFDF3') + G('weSun', '#FFF0A8', '#F5B72E')
         + G('weCloud', '#FFFFFF', '#D9E6F0') + G('weDrop', '#B7E4FF', '#3D9BE0') + SH % 'weSh' + '</defs>')
    s = ['<svg viewBox="0 0 320 200" class="hotimg" role="img" aria-label="حالات الجو">', d,
         '<rect width="320" height="200" fill="url(#weSky)"/>']
    s.append('<g data-zone="sunny" class="hz2"><circle cx="72" cy="70" r="40" fill="#FFE58A" opacity=".4"/><circle cx="72" cy="70" r="26" fill="url(#weSun)"/>')
    for a in range(0, 360, 45):
        s.append('<rect x="69" y="26" width="6" height="12" rx="3" fill="#F5B72E" transform="rotate(%d 72 70)"/>' % a)
    s.append('</g>')
    s.append('<g data-zone="cloudy" class="hz2" filter="url(#weSh)"><ellipse cx="170" cy="66" rx="42" ry="22" fill="url(#weCloud)"/>'
             '<circle cx="148" cy="62" r="18" fill="url(#weCloud)"/><circle cx="176" cy="54" r="22" fill="url(#weCloud)"/><circle cx="198" cy="64" r="16" fill="url(#weCloud)"/></g>')
    s.append('<g data-zone="rainy" class="hz2" filter="url(#weSh)"><ellipse cx="252" cy="60" rx="38" ry="20" fill="url(#weCloud)"/>'
             '<circle cx="232" cy="56" r="16" fill="url(#weCloud)"/><circle cx="258" cy="48" r="20" fill="url(#weCloud)"/>')
    for x, y in [(232, 88), (248, 100), (264, 88), (280, 100), (240, 112), (272, 112)]:
        s.append('<path d="M%s %s c-4 6 -4 10 0 10 c4 0 4 -4 0 -10 z" fill="url(#weDrop)"/>' % (x, y))
    s.append('</g>')
    s.append('<g data-zone="windy" class="hz2" stroke="#7FB6D6" stroke-width="5" fill="none" stroke-linecap="round">'
             '<path d="M60 140 C120 140 130 118 100 112 C82 108 78 126 94 130"/><path d="M60 162 C140 162 170 148 210 148"/></g>')
    s.append('</svg>')
    return ''.join(s)

def colours():
    d = ('<defs>' + G('coSky', '#FFFFFF', '#F4F8FF')
         + G('coA', '#FF9AA8', '#D63A4E') + G('coB', '#9BD6FF', '#2E7FC4')
         + G('coC', '#B7F0A8', '#3E9E57') + G('coD', '#FFE08A', '#E8A317') + SH % 'coSh' + '</defs>')
    s = ['<svg viewBox="0 0 320 180" class="hotimg" role="img" aria-label="الألوان">', d,
         '<rect width="320" height="180" fill="url(#coSky)"/>', '<g filter="url(#coSh)">',
         '<circle data-zone="red" class="hz2" cx="64" cy="56" r="34" fill="url(#coA)"/>',
         '<circle data-zone="blue" class="hz2" cx="160" cy="56" r="34" fill="url(#coB)"/>',
         '<circle data-zone="green" class="hz2" cx="256" cy="56" r="34" fill="url(#coC)"/>',
         '<circle data-zone="yellow" class="hz2" cx="112" cy="132" r="34" fill="url(#coD)"/>',
         '<circle data-zone="black" class="hz2" cx="208" cy="132" r="34" fill="#3A3F4B"/>',
         '</g></svg>']
    return ''.join(s)

ARTS = {'states': states(), 'angles': angles(), 'solids': solids(), 'fractions': fractions(), 'weather': weather(), 'colours': colours()}

if __name__ == '__main__':
    import json, os
    HERE = os.path.dirname(os.path.abspath(__file__))
    out = {}
    for k, v in ARTS.items():
        out[k] = v
    open(os.path.join(HERE, 'more.json'), 'w', encoding='utf-8').write(json.dumps(out, ensure_ascii=False))
    print({k: len(v) for k, v in out.items()})
