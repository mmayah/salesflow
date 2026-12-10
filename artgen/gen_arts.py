# -*- coding: utf-8 -*-
"""يولّد js/arts.js — رسومات اللعبة (أسلوب موحّد: تدرجات + ظل ناعم + خطوط مدوّرة).
خريطة مصر من SVG جاهز (Wikimedia, NordNordWest) — الترخيص مسجّل في ASSETS.md"""
import re, os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'docs', 'learn', 'js', 'arts.js')
LAND = open(os.path.join(HERE, 'land.txt'), encoding='utf-8').read().strip()

def lg(i, stops, x1=0, y1=0, x2=0, y2=1):
    s = ''.join('<stop offset="%s" stop-color="%s"/>' % (o, c) for o, c in stops)
    return '<linearGradient id="%s" x1="%s" y1="%s" x2="%s" y2="%s">%s</linearGradient>' % (i, x1, y1, x2, y2, s)

def rg(i, stops, cx=.5, cy=.5, r=.6):
    s = ''.join('<stop offset="%s" stop-color="%s"/>' % (o, c) for o, c in stops)
    return '<radialGradient id="%s" cx="%s" cy="%s" r="%s">%s</radialGradient>' % (i, cx, cy, r, s)

def shadow(i='sh'):
    return ('<filter id="%s" x="-30%%" y="-30%%" width="160%%" height="160%%">'
            '<feDropShadow dx="0" dy="3" stdDeviation="3" flood-color="#3b2f1e" flood-opacity="0.20"/></filter>' % i)

def land_defs(p):
    # المسارات نفسها جوه clipPath (Chrome مابيدعمش use جوه clipPath)
    return '<defs><clipPath id="%sClip">@@LAND@@</clipPath></defs>' % p

def land_use(p, fill='#F8EFD9'):
    return '<g fill="%s" stroke="#C9AE7C" stroke-width="2.5">@@LAND@@</g>' % fill

# ------------------------------------------------------------------ خريطة مصر
SX, SY, OX, OY = 1054.991 / 640.0, 972.995 / 590.0, 106.549, -188.858
def X(px): return round(OX + px * SX, 1)
def Y(py): return round(OY + py * SY, 1)
def P(pts): return 'M' + ' L'.join('%s %s' % (X(a), Y(b)) for a, b in pts) + ' Z'

def egypt():
    vb = '106.5 -188.9 1055 973'
    z = {
        'delta': P([(361, 120), (300, 62), (272, 52), (300, 42), (400, 46), (419, 56), (390, 95)]),
        'sinai': P([(415, 54), (516, 50), (506, 200), (489, 266), (455, 190), (424, 120)]),
        'west': P([(30, 42), (30, 550), (452, 550), (445, 430), (410, 300), (360, 250), (353, 168), (361, 120), (300, 62), (272, 52)]),
        'east': P([(361, 120), (430, 119), (470, 180), (505, 300), (530, 400), (560, 480), (590, 540), (560, 552), (452, 550), (445, 430), (410, 300), (360, 250), (353, 168)]),
        'upper': P([(361, 120), (353, 168), (358, 271), (400, 300), (439, 327), (449, 440), (452, 500), (454, 545), (454, 552), (404, 552), (399, 470), (389, 330), (350, 300), (313, 271), (308, 168), (316, 120)]),
        'redsea': P([(486, 262), (640, 470), (640, 590), (556, 590), (502, 400), (462, 268)]),
        'med': P([(0, 0), (640, 0), (640, 42), (0, 44)]),
    }
    nile = [(361, 120), (353, 168), (358, 271), (400, 300), (439, 327), (449, 440), (452, 500), (454, 545)]
    np_ = 'M' + ' L'.join('%s %s' % (X(a), Y(b)) for a, b in nile)
    cairo, alex = (X(361), Y(120)), (X(291), Y(52))
    s = ['<svg viewBox="%s" class="hotimg" role="img" aria-label="خريطة مصر">' % vb,
         '<defs>', lg('egSea', [('0', '#D6EEFB'), ('1', '#B6DCF3')]), '</defs>',
         '<rect x="106.5" y="-188.9" width="1055" height="973" fill="url(#egSea)"/>',
         land_defs('eg'), land_use('eg'),
         '<path data-zone="med" class="hzm" fill="transparent" d="%s"/>' % z['med'],
         '<g clip-path="url(#egClip)">']
    for k in ['west', 'upper', 'east', 'delta', 'sinai']:
        s.append('<path data-zone="%s" class="hzm" fill="transparent" d="%s"/>' % (k, z[k]))
    s.append('</g>')
    s.append('<path data-zone="redsea" class="hzm" fill="transparent" d="%s"/>' % z['redsea'])
    s.append('<g clip-path="url(#egClip)"><path d="%s" fill="none" stroke="#7FC3EA" stroke-width="30" stroke-linecap="round" opacity="0.5"/>'
             '<path d="%s" fill="none" stroke="#3D95D6" stroke-width="15" stroke-linecap="round"/></g>' % (np_, np_))
    s.append('<path data-zone="nile" class="hzm hzmnilehit" fill="none" d="%s"/>' % np_)
    for k, (cx, cy), r in [('alex', (291, 52), 20), ('cairo', (361, 120), 20)]:
        s.append('<circle data-zone="%s" class="hzm" fill="transparent" cx="%s" cy="%s" r="%s"/>' % (k, X(cx), Y(cy), r))
        s.append('<circle data-zone="%s" data-hit="1" cx="%s" cy="%s" r="46" fill="transparent" stroke="none"/>' % (k, X(cx), Y(cy)))
    s.append('<text x="%s" y="%s" text-anchor="end" font-size="32" fill="#33416e" pointer-events="none" paint-order="stroke" stroke="#ffffff" stroke-width="9" stroke-linejoin="round">الإسكندرية</text>' % (alex[0] - 30, alex[1] - 4))
    s.append('<text x="%s" y="%s" text-anchor="start" font-size="32" fill="#33416e" pointer-events="none" paint-order="stroke" stroke="#ffffff" stroke-width="9" stroke-linejoin="round">القاهرة</text>' % (cairo[0] + 30, cairo[1] + 16))
    s.append('</svg>')
    return ''.join(s)

# ------------------------------------------------------------------ خريطة الآثار (زوم)
def antiquities():
    x0, y0, x1, y1 = 296, 74, 570, 452
    W, H = round((x1 - x0) * SX, 1), round((y1 - y0) * SY, 1)
    vb = '%s %s %s %s' % (X(x0), Y(y0), W, H)
    nile = [(361, 120), (353, 168), (358, 271), (400, 300), (439, 327), (449, 440), (452, 474)]
    np_ = 'M' + ' L'.join('%s %s' % (X(a), Y(b)) for a, b in nile)
    s = ['<svg viewBox="%s" class="hotimg" role="img" aria-label="خريطة آثار وادي النيل">' % vb,
         '<defs>', lg('anSea', [('0', '#D6EEFB'), ('1', '#B6DCF3')]), lg('anLandG', [('0', '#FBF1DA'), ('1', '#EFDCB8')]), shadow('anSh'), '</defs>',
         '<rect x="%s" y="%s" width="%s" height="%s" fill="url(#anSea)"/>' % (X(x0), Y(y0), W, H),
         land_defs('an'),
         '<g fill="url(#anLandG)" stroke="#C9AE7C" stroke-width="2.5">@@LAND@@</g>',
         '<g clip-path="url(#anClip)"><path d="%s" fill="none" stroke="#7FC3EA" stroke-width="26" stroke-linecap="round" opacity="0.55"/>'
         '<path d="%s" fill="none" stroke="#3D95D6" stroke-width="13" stroke-linecap="round"/></g>' % (np_, np_),
         '<path data-zone="nile" class="hzm hzmnilehit" fill="none" d="%s"/>' % np_]
    gx, gy = X(359), Y(120)
    s.append('<g pointer-events="none" filter="url(#anSh)">'
             '<path d="M%.1f %.1f L%.1f %.1f L%.1f %.1f Z" fill="#E8C98F" stroke="#A9853F" stroke-width="3"/>'
             '<path d="M%.1f %.1f L%.1f %.1f L%.1f %.1f Z" fill="#F0D9A8" stroke="#A9853F" stroke-width="3"/>'
             '<path d="M%.1f %.1f L%.1f %.1f L%.1f %.1f Z" fill="#F7E6C4" stroke="#A9853F" stroke-width="3"/></g>' % (
                 gx - 44, gy - 38, gx - 8, gy - 2, gx - 80, gy - 2,
                 gx - 6, gy - 28, gx + 26, gy - 2, gx - 38, gy - 2,
                 gx + 30, gy - 18, gx + 54, gy - 2, gx + 6, gy - 2))
    lx, ly = X(435) + 26, Y(352) + 4
    s.append('<g pointer-events="none" filter="url(#anSh)" stroke="#A9853F" stroke-width="3" fill="#EFD6A4">'
             '<rect x="%.1f" y="%.1f" width="58" height="11"/>'
             '<rect x="%.1f" y="%.1f" width="10" height="38"/>'
             '<rect x="%.1f" y="%.1f" width="10" height="38"/>'
             '<rect x="%.1f" y="%.1f" width="10" height="38"/>'
             '<rect x="%.1f" y="%.1f" width="58" height="8"/></g>' % (
                 lx - 29, ly - 56, lx - 27, ly - 45, lx - 6, ly - 45, lx + 16, ly - 45, lx - 29, ly - 8))
    ax, ay = X(449) + 20, Y(440) + 2
    s.append('<g pointer-events="none" filter="url(#anSh)">'
             '<rect x="%.1f" y="%.1f" width="22" height="46" fill="#EFD6A4" stroke="#A9853F" stroke-width="3"/>'
             '<path d="M%.1f %.1f L%.1f %.1f L%.1f %.1f Z" fill="#E8C98F" stroke="#A9853F" stroke-width="3"/>'
             '<rect x="%.1f" y="%.1f" width="40" height="10" fill="#EFD6A4" stroke="#A9853F" stroke-width="3"/></g>' % (
                 ax - 11, ay - 54, ax - 11, ay - 54, ax + 11, ay - 54, ax, ay - 72, ax - 20, ay - 8))
    for k, (cx, cy) in [('giza', (359, 120)), ('luxor', (435, 352)), ('aswan', (449, 440))]:
        s.append('<circle data-zone="%s" class="hzm" fill="transparent" cx="%s" cy="%s" r="24"/>' % (k, X(cx), Y(cy)))
        s.append('<circle data-zone="%s" data-hit="1" cx="%s" cy="%s" r="64" fill="transparent" stroke="none"/>' % (k, X(cx), Y(cy)))
    def lab(t, cx, cy, dx, dy):
        return ('<text x="%s" y="%s" text-anchor="middle" font-size="28" fill="#33416e" pointer-events="none" '
                'paint-order="stroke" stroke="#ffffff" stroke-width="9" stroke-linejoin="round">%s</text>') % (X(cx) + dx, Y(cy) + dy, t)
    s.append('<text x="%s" y="%s" text-anchor="middle" font-size="26" fill="#3f6f92" opacity="0.85" pointer-events="none" transform="rotate(64 %s %s)">البحر الأحمر</text>' % (X(528), Y(330), X(528), Y(330)))
    s.append(lab('الأقصر', 435, 352, 86, 8))
    s.append(lab('أسوان', 449, 440, 74, 8))
    s.append(lab('الجيزة والأهرامات', 359, 120, 132, -4))
    s.append('</svg>')
    return ''.join(s)

# ------------------------------------------------------------------ أجزاء النبات
def plant():
    d = ('<defs>'
         + lg('pSky', [('0', '#EAF8FF'), ('1', '#F7FFF0')])
         + lg('pSoil', [('0', '#D8B78B'), ('1', '#A9793F')])
         + lg('pGrass', [('0', '#9FDD8C'), ('1', '#5FAF55')])
         + lg('pStem', [('0', '#7FD07E'), ('1', '#2F8A46')], 0, 0, 1, 0)
         + lg('pLeafA', [('0', '#A8E59A'), ('1', '#3F9E52')], 0, 0, 1, 1)
         + lg('pLeafB', [('0', '#8FDC86'), ('1', '#2F8446')], 0, 1, 1, 0)
         + lg('pPetal', [('0', '#FFD1E3'), ('1', '#F0629B')], 0, 0, 0, 1)
         + rg('pCore', [('0', '#FFF0A8'), ('1', '#F7B733')])
         + rg('pSun', [('0', '#FFF6C4'), ('1', '#FFC93C')])
         + lg('pRoot', [('0', '#B07A45'), ('1', '#8A5A2B')])
         + shadow('pSh') + '</defs>')
    s = ['<svg viewBox="0 0 320 250" class="hotimg" role="img" aria-label="أجزاء النبات">', d,
         '<rect width="320" height="250" fill="url(#pSky)"/>',
         '<circle cx="266" cy="46" r="34" fill="#FFE58A" opacity="0.35"/>',
         '<circle cx="266" cy="46" r="20" fill="url(#pSun)"/>',
         '<path d="M0 196 C60 188 120 202 180 194 C240 186 286 198 320 192 L320 250 L0 250 Z" fill="url(#pSoil)"/>',
         '<path d="M0 196 C60 188 120 202 180 194 C240 186 286 198 320 192 L320 205 C286 211 240 199 180 207 C120 215 60 201 0 209 Z" fill="url(#pGrass)"/>']
    for x, y in [(38, 224), (74, 238), (122, 230), (206, 234), (262, 222), (292, 240)]:
        s.append('<circle cx="%s" cy="%s" r="2.4" fill="#8A5A2B" opacity="0.35"/>' % (x, y))
    s.append('<g data-zone="root" class="hz2" fill="none" stroke="url(#pRoot)" stroke-linecap="round">'
             '<path d="M160 198 C158 214 158 226 156 242" stroke-width="8"/>'
             '<path d="M158 210 C146 218 134 224 126 234" stroke-width="5"/>'
             '<path d="M160 214 C172 222 184 228 194 236" stroke-width="5"/>'
             '<path d="M157 228 C150 234 142 238 136 244" stroke-width="4"/>'
             '<path d="M158 232 C168 238 176 240 184 244" stroke-width="4"/></g>')
    s.append('<path data-zone="stem" class="hz2" d="M152 196 C150 158 150 126 156 100 L172 100 C170 128 168 160 170 196 Z" fill="url(#pStem)" filter="url(#pSh)"/>')
    s.append('<path data-zone="leaf" class="hz2" d="M156 150 C136 132 104 126 78 138 C86 166 120 182 150 170 C156 164 158 156 156 150 Z" fill="url(#pLeafB)" filter="url(#pSh)"/>')
    s.append('<path d="M150 160 C130 156 106 148 84 140" fill="none" stroke="#2C7A40" stroke-width="2" stroke-linecap="round" opacity="0.45"/>')
    s.append('<path data-zone="leaf" class="hz2" d="M166 128 C186 108 220 100 248 110 C242 140 208 158 176 146 C170 140 166 134 166 128 Z" fill="url(#pLeafA)" filter="url(#pSh)"/>')
    s.append('<path d="M172 138 C194 132 220 124 242 114" fill="none" stroke="#2C7A40" stroke-width="2" stroke-linecap="round" opacity="0.45"/>')
    s.append('<g data-zone="flower" class="hz2">')
    for a in range(0, 360, 60):
        s.append('<ellipse cx="164" cy="54" rx="13" ry="24" transform="rotate(%d 164 76)" fill="url(#pPetal)"/>' % a)
    s.append('<circle cx="164" cy="76" r="13" fill="url(#pCore)"/>')
    for dx, dy in [(-5, -3), (4, -4), (0, 4), (-6, 4), (6, 2)]:
        s.append('<circle cx="%s" cy="%s" r="1.7" fill="#C98A18" opacity="0.7"/>' % (164 + dx, 76 + dy))
    s.append('</g></svg>')
    return ''.join(s)

# ------------------------------------------------------------------ دورة الماء
def water():
    d = ('<defs>'
         + lg('wSky', [('0', '#DFF2FF'), ('1', '#FFFDF0')])
         + lg('wSea', [('0', '#8FD3F4'), ('1', '#2C7CBE')])
         + lg('wMount', [('0', '#C3D2E2'), ('1', '#7E8FA6')], 0, 0, 1, 1)
         + lg('wCloud', [('0', '#FFFFFF'), ('1', '#DCE9F5')])
         + lg('wDrop', [('0', '#B7E4FF'), ('1', '#3D9BE0')])
         + rg('wSun', [('0', '#FFF6C4'), ('1', '#FFC12E')])
         + shadow('wSh') + '</defs>')
    s = ['<svg viewBox="0 0 320 240" class="hotimg" role="img" aria-label="دورة الماء">', d,
         '<rect width="320" height="240" fill="url(#wSky)"/>',
         '<g data-zone="sun" class="hz2"><circle cx="52" cy="48" r="34" fill="#FFE58A" opacity="0.35"/><circle cx="52" cy="48" r="20" fill="url(#wSun)"/>']
    for a in range(0, 360, 45):
        s.append('<rect x="50" y="14" width="4" height="10" rx="2" fill="#FFC12E" transform="rotate(%d 52 48)"/>' % a)
    s.append('</g>')
    s.append('<path data-zone="mountain" class="hz2" d="M196 190 L258 78 L320 190 Z" fill="url(#wMount)"/>')
    s.append('<path d="M258 78 L276 112 L266 108 L258 118 L250 106 L240 112 Z" fill="#FFFFFF" opacity="0.92"/>')
    s.append('<path data-zone="sea" class="hz2" d="M0 186 C40 176 80 196 120 186 C160 176 200 196 240 186 C280 176 300 192 320 186 L320 240 L0 240 Z" fill="url(#wSea)"/>')
    s.append('<path d="M8 206 C40 198 70 214 104 206" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.45" stroke-linecap="round"/>')
    s.append('<path d="M180 216 C212 208 244 224 278 216" fill="none" stroke="#FFFFFF" stroke-width="3" opacity="0.45" stroke-linecap="round"/>')
    s.append('<g stroke="#5FB4E8" stroke-width="4" fill="none" stroke-linecap="round" opacity="0.85">'
             '<path d="M40 182 C34 152 40 132 54 118"/><path d="M84 184 C78 158 84 140 96 128"/>'
             '<path d="M118 186 C114 162 118 146 128 134"/></g>')
    s.append('<g fill="#5FB4E8" opacity="0.85"><path d="M54 118 L44 126 L60 126 Z"/><path d="M96 128 L88 138 L102 136 Z"/><path d="M128 134 L121 145 L135 143 Z"/></g>')
    s.append('<g data-zone="cloud" class="hz2" filter="url(#wSh)">'
             '<ellipse cx="150" cy="84" rx="52" ry="26" fill="url(#wCloud)"/>'
             '<circle cx="124" cy="80" r="22" fill="url(#wCloud)"/>'
             '<circle cx="156" cy="72" r="26" fill="url(#wCloud)"/>'
             '<circle cx="184" cy="82" r="20" fill="url(#wCloud)"/></g>')
    s.append('<g data-zone="rain" class="hz2" fill="url(#wDrop)">')
    for x, y in [(116, 118), (136, 132), (158, 120), (178, 134), (198, 124), (126, 150), (168, 152)]:
        s.append('<path d="M%s %s c-5 7 -5 11 0 11 c5 0 5 -4 0 -11 z"/>' % (x, y))
    s.append('</g></svg>')
    return ''.join(s)

# ------------------------------------------------------------------ الأشكال الهندسية
def shapes():
    d = ('<defs>'
         + lg('sSky', [('0', '#FFF9EF'), ('1', '#EFF6FF')])
         + lg('sA', [('0', '#FFD08A'), ('1', '#F2913B')], 0, 0, 1, 1)
         + lg('sB', [('0', '#9BD6FF'), ('1', '#3B8FD9')], 0, 0, 1, 1)
         + lg('sC', [('0', '#B7F0A8'), ('1', '#4FA85B')], 0, 0, 1, 1)
         + lg('sD', [('0', '#E4C8FF'), ('1', '#8B5BD6')], 0, 0, 1, 1)
         + lg('sE', [('0', '#FFC0C8'), ('1', '#E0566C')], 0, 0, 1, 1)
         + shadow('sSh') + '</defs>')
    s = ['<svg viewBox="0 0 320 232" class="hotimg" role="img" aria-label="الأشكال الهندسية">', d,
         '<rect width="320" height="232" fill="url(#sSky)"/>', '<g filter="url(#sSh)">',
         '<circle data-zone="circle" class="hz2" cx="62" cy="62" r="38" fill="url(#sA)"/>',
         '<rect data-zone="square" class="hz2" x="146" y="22" width="78" height="78" rx="10" fill="url(#sB)"/>',
         '<path data-zone="rhombus" class="hz2" d="M274 28 L308 62 L274 96 L240 62 Z" fill="url(#sE)" stroke-linejoin="round"/>',
         '<path data-zone="triangle" class="hz2" d="M62 126 L100 206 L24 206 Z" fill="url(#sC)" stroke-linejoin="round"/>',
         '<rect data-zone="rectangle" class="hz2" x="140" y="144" width="172" height="60" rx="9" fill="url(#sD)"/>',
         '</g></svg>']
    return ''.join(s)

import gen_more

def jsvar(name, svg):
    esc = svg.replace('\\', '\\\\').replace("'", "\\'")
    esc = esc.replace('@@LAND@@', "' + LAND + '")
    return "  var %s =\n    '%s';\n\n" % (name, esc)

body = ('/* رسومات اللعبة — مولّدة من artgen/gen_arts.py. أسلوب موحّد: تدرجات + ظل ناعم. */\n'
        '(function () {\n'
        "  var LAND = '%s';\n\n" % LAND.replace('\\', '\\\\').replace("'", "\\'")
        + jsvar('egypt', egypt())
        + jsvar('ancient', antiquities())
        + jsvar('plant', plant())
        + jsvar('water', water())
        + jsvar('shapes', shapes())
        + ''.join(jsvar(k, v) for k, v in gen_more.ARTS.items())
        + '  window.Arts = { egypt: egypt, ancient: ancient, plant: plant, water: water, shapes: shapes'
        + ''.join(', %s: %s' % (k, k) for k in gen_more.ARTS) + ' };\n'
        + '})();\n')
open(OUT, 'w', encoding='utf-8').write(body)
print('wrote', OUT, len(body))
