# -*- coding: utf-8 -*-
"""يولّد أيقونات الشاشة الرئيسية بنفس أسلوب الرسومات (تدرجات + ظل ناعم)."""
import os
HERE = os.path.dirname(os.path.abspath(__file__))

def G(i, c1, c2, x1=0, y1=0, x2=0, y2=1):
    return '<linearGradient id="%s" x1="%s" y1="%s" x2="%s" y2="%s"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (i, x1, y1, x2, y2, c1, c2)

def svg(pid, defs, body):
    return ("'<svg viewBox=\"0 0 24 24\" aria-hidden=\"true\"><defs>%s</defs>%s</svg>'" % (defs, body))

ICONS = {}

ICONS['book'] = svg('bk',
    G('bkA', '#FFD08A', '#F2913B') + G('bkP', '#FFFFFF', '#F3E7D6'),
    '<path d="M2.6 5.4c0-.9.7-1.6 1.6-1.6h5.1c.9 0 1.7.5 2.1 1.2.4-.7 1.2-1.2 2.1-1.2h5.1c.9 0 1.6.7 1.6 1.6v12.1c0 .5-.4.9-.9.9h-6.6c-.7 0-1.3.6-1.3 1.3 0-.7-.6-1.3-1.3-1.3H3.5c-.5 0-.9-.4-.9-.9z" fill="url(#bkA)"/>'
    '<path d="M6 6.6h4.4c.5 0 .9.4.9.9v9.7c0 .5-.4.9-.9.9H6c-.5 0-.9-.4-.9-.9V7.5c0-.5.4-.9.9-.9z" fill="url(#bkP)" opacity=".95"/>'
    '<path d="M13.7 6.6H18c.5 0 .9.4.9.9v9.7c0 .5-.4.9-.9.9h-4.3c-.5 0-.9-.4-.9-.9V7.5c0-.5.4-.9.9-.9z" fill="url(#bkP)" opacity=".95"/>'
    '<path d="M7 9h3M7 11.5h3M14.6 9h3M14.6 11.5h3" stroke="#D9BE9B" stroke-width=".9" stroke-linecap="round"/>')

ICONS['shapes'] = svg('sh',
    G('shA', '#FFD08A', '#F2913B') + G('shB', '#9BD6FF', '#3B8FD9') + G('shC', '#B7F0A8', '#4FA85B'),
    '<circle cx="7.4" cy="7.4" r="4.2" fill="url(#shA)"/><rect x="13.2" y="3.4" width="7.6" height="7.6" rx="1.8" fill="url(#shB)"/>'
    '<path d="M7.4 13.2 11.8 21H3z" fill="url(#shC)" stroke-linejoin="round"/><rect x="13.4" y="13.6" width="7.4" height="6.6" rx="1.6" fill="url(#shB)" opacity=".75"/>')

ICONS['flask'] = svg('fl',
    G('flG', '#B7F0A8', '#3E9E57') + G('flL', '#DFF7FF', '#A9D8EE'),
    '<path d="M9.6 3.2h4.8c.6 0 1 .5 1 1s-.4 1-1 1h-.4v3.3l5 8.4c1 1.7-.2 3.9-2.2 3.9H7.2c-2 0-3.2-2.2-2.2-3.9l5-8.4V5.2h-.4c-.6 0-1-.5-1-1s.4-1 1-1z" fill="url(#flL)" stroke="#9CC6DA" stroke-width=".7"/>'
    '<path d="M7.7 15.4h8.6l2.2 3.7c.5.9-.1 2-1.1 2H6.6c-1 0-1.6-1.1-1.1-2z" fill="url(#flG)"/>'
    '<circle cx="10.4" cy="17.8" r=".9" fill="#DFF7FF" opacity=".9"/><circle cx="13.6" cy="19" r=".7" fill="#DFF7FF" opacity=".85"/>')

ICONS['globe'] = svg('gl',
    G('glS', '#9BD6FF', '#2E7FC4') + G('glL', '#B7F0A8', '#4FA85B'),
    '<circle cx="12" cy="12" r="9.4" fill="url(#glS)"/>'
    '<path d="M4.4 8.6c1.9-.6 3.4.6 4.6 1.4 1.3.9 2.6.3 3.6-.6 1-1 2.6-.6 2.9.8.2 1.1-.6 1.8-1.6 2.2-1.1.5-2 .3-2.9 1-.9.8-.5 2 .4 2.5.9.5 1.2 1.5.6 2.4l-.6.8c-3.6-.7-6.4-3.7-6.9-7.3z" fill="url(#glL)"/>'
    '<path d="M14.8 4.9c1.3.5 2.4 1.3 3.2 2.4-.5.9-1.6 1.3-2.5 1.1-.9-.2-1.6-1-1.5-1.9.1-.7.4-1.3.8-1.6z" fill="url(#glL)" opacity=".9"/>')

ICONS['abc'] = svg('ab',
    G('abA', '#FFC0C8', '#E0566C') + G('abB', '#FFFFFF', '#F6E9EE'),
    '<rect x="2.6" y="4.4" width="18.8" height="15.2" rx="3.2" fill="url(#abA)"/>'
    '<path d="M6.2 15.6 8 9.2h1.7l1.8 6.4h-1.6l-.3-1.3H8.1l-.3 1.3z" fill="url(#abB)"/>'
    '<path d="M12 9.2h2.6c1.1 0 1.8.6 1.8 1.5 0 .6-.3 1-.8 1.2.6.2 1 .7 1 1.4 0 1-.8 1.6-2 1.6H12zm1.5 2.2h.9c.4 0 .6-.2.6-.5s-.2-.5-.6-.5h-.9zm0 2.5h1c.4 0 .7-.2.7-.6s-.3-.6-.7-.6h-1z" fill="url(#abB)"/>'
    '<path d="M18.9 15.7c-1.6 0-2.6-1.4-2.6-3.3s1-3.3 2.6-3.3c1.3 0 2.2.9 2.4 2.2h-1.5c-.1-.5-.4-.8-.9-.8-.6 0-1 .7-1 1.9s.4 1.9 1 1.9c.5 0 .8-.3.9-.8h1.5c-.2 1.3-1.1 2.2-2.4 2.2z" fill="url(#abB)"/>')

ICONS['brain'] = svg('br',
    G('brA', '#F4C8FF', '#A65FD6') + G('brB', '#FFD8E8', '#E86FA8'),
    '<path d="M12 4.2c.9-1.1 2.6-1 3.3.2.9-.4 2 .1 2.2 1.1.9.1 1.5 1 1.3 1.9.8.5 1 1.6.5 2.4.4.9 0 2-.9 2.3.1 1-.6 1.9-1.6 1.9-.4.9-1.5 1.3-2.3.8-.6.6-1.6.6-2.2 0V4.2z" fill="url(#brA)"/>'
    '<path d="M12 4.2c-.9-1.1-2.6-1-3.3.2-.9-.4-2 .1-2.2 1.1-.9.1-1.5 1-1.3 1.9-.8.5-1 1.6-.5 2.4-.4.9 0 2 .9 2.3-.1 1 .6 1.9 1.6 1.9.4.9 1.5 1.3 2.3.8.6.6 1.6.6 2.2 0V4.2z" fill="url(#brB)"/>'
    '<path d="M12 5v14.4" stroke="#8C4FA8" stroke-width=".8" opacity=".5"/>')

ICONS['columns'] = svg('co',
    G('coA', '#F0DCB4', '#C79B54') + G('coB', '#FBF1DA', '#E4CB9B'),
    '<path d="M2.4 6.6 12 2.6l9.6 4v2.2H2.4z" fill="url(#coA)"/>'
    '<rect x="4.2" y="9.4" width="15.6" height="1.8" rx=".9" fill="url(#coB)"/>'
    '<rect x="5.4" y="11.6" width="2.6" height="7.4" rx="1" fill="url(#coB)"/>'
    '<rect x="10.7" y="11.6" width="2.6" height="7.4" rx="1" fill="url(#coB)"/>'
    '<rect x="16" y="11.6" width="2.6" height="7.4" rx="1" fill="url(#coB)"/>'
    '<rect x="3.8" y="19.2" width="16.4" height="2.2" rx="1" fill="url(#coA)"/>')

ICONS['pc'] = svg('pc',
    G('pcA', '#9BD6FF', '#2E7FC4') + G('pcB', '#E8EEF6', '#B9C6D6'),
    '<rect x="2.4" y="3.6" width="19.2" height="12.6" rx="2.2" fill="url(#pcB)"/>'
    '<rect x="4.2" y="5.4" width="15.6" height="9" rx="1.4" fill="url(#pcA)"/>'
    '<path d="M9 18.6h6l.8 2.2H8.2z" fill="url(#pcB)"/>')

ICONS['lang'] = svg('ln',
    G('lnA', '#B7E4FF', '#3D9BE0') + G('lnB', '#CFF3E6', '#4FB79B'),
    '<path d="M2.6 6.2c0-1.3 1.1-2.4 2.4-2.4h8.2c1.3 0 2.4 1.1 2.4 2.4v5.6c0 1.3-1.1 2.4-2.4 2.4H7.8L4.4 17v-2.8h-.2c-.9 0-1.6-.7-1.6-1.6z" fill="url(#lnA)"/>'
    '<path d="M12.4 11.4c0-1.2 1-2.2 2.2-2.2h4.6c1.2 0 2.2 1 2.2 2.2v3.4c0 1.2-1 2.2-2.2 2.2h-.6v2l-2.6-2h-1.4c-1.2 0-2.2-1-2.2-2.2z" fill="url(#lnB)"/>'
    '<path d="M6 6.6h6M6 9.4h4" stroke="#FFFFFF" stroke-width="1" stroke-linecap="round" opacity=".85"/>')

ICONS['star'] = svg('st',
    G('stA', '#FFF0A8', '#F5B72E'),
    '<path d="M12 2.6l2.9 6.1 6.6.9-4.8 4.6 1.2 6.6L12 17.6 6.1 20.8l1.2-6.6L2.5 9.6l6.6-.9z" fill="url(#stA)"/>')

ICONS['calc'] = svg('ca',
    G('caA', '#FFD8B0', '#D98B4A') + G('caB', '#FFFFFF', '#E8EEF6'),
    '<rect x="4" y="2.6" width="16" height="18.8" rx="3" fill="url(#caA)"/>'
    '<rect x="6" y="4.8" width="12" height="4.4" rx="1.2" fill="url(#caB)"/>'
    '<g fill="#FFFFFF" opacity=".92"><circle cx="8" cy="12.2" r="1.1"/><circle cx="12" cy="12.2" r="1.1"/><circle cx="16" cy="12.2" r="1.1"/>'
    '<circle cx="8" cy="15.6" r="1.1"/><circle cx="12" cy="15.6" r="1.1"/><circle cx="16" cy="15.6" r="1.1"/>'
    '<circle cx="8" cy="19" r="1.1"/><circle cx="12" cy="19" r="1.1"/><circle cx="16" cy="19" r="1.1"/></g>')

ICONS['earth'] = svg('ea',
    G('eaA', '#B7F0A8', '#4FA85B') + G('eaB', '#9BD6FF', '#2E7FC4'),
    '<circle cx="12" cy="12" r="9.4" fill="url(#eaB)"/>'
    '<path d="M3.4 10.4c2.4-.4 3.6 1.4 5.6 1.6 2 .2 2.6-1.4 4.4-1.2 1.6.2 2.4 1.4 4.2 1.2.9-.1 1.6-.5 2.2-1 .8 4.6-2.4 8.9-7.1 9.6-3.2.5-6.2-.8-8-3.2-1-1.3-1.5-2.9-1.3-4.6z" fill="url(#eaA)"/>'
    '<path d="M8.4 4.6c1.6.6 2 2.2 3.4 2.8 1.2.5 2.6-.2 3.6.8.8.8.4 2-.6 2.4-1.4.6-2.8-.4-4.2-.2-1.4.2-2.4 1.4-3.8 1.2-1-.2-1.6-1-1.8-1.8.8-2.2 2.2-4 3.4-5.2z" fill="url(#eaA)" opacity=".95"/>')

ICONS['mosque'] = svg('mq',
    G('mqA', '#CFF3E6', '#3FA98C') + G('mqB', '#FFE9A8', '#F0B429'),
    '<path d="M4 20.4V13c0-2.4 3.6-4.2 8-4.2s8 1.8 8 4.2v7.4z" fill="url(#mqA)"/>'
    '<path d="M12 4.2c1.4 1 2.2 2.2 2.2 3.4H9.8c0-1.2.8-2.4 2.2-3.4z" fill="url(#mqB)"/>'
    '<rect x="2.2" y="12.2" width="1.8" height="8.2" rx=".9" fill="url(#mqA)"/>'
    '<rect x="20" y="12.2" width="1.8" height="8.2" rx=".9" fill="url(#mqA)"/>'
    '<path d="M10.4 20.4v-4.2c0-.9.7-1.6 1.6-1.6s1.6.7 1.6 1.6v4.2z" fill="#FFFFFF" opacity=".85"/>')

ICONS['palette'] = svg('pa',
    G('paA', '#FBF1DA', '#E0C79A'),
    '<path d="M12 2.8c5.2 0 9.2 3.4 9.2 7.6 0 2.6-2 4-4.2 4h-1.6c-.9 0-1.6.7-1.6 1.6 0 .4.2.8.4 1.1.3.4.4.8.4 1.2 0 1-.9 1.7-2.2 1.7-5 0-9.6-3.7-9.6-8.6S6.8 2.8 12 2.8z" fill="url(#paA)"/>'
    '<circle cx="8" cy="8.4" r="1.6" fill="#E0566C"/><circle cx="13.4" cy="6.6" r="1.6" fill="#F0B429"/>'
    '<circle cx="17" cy="9.6" r="1.6" fill="#4FA85B"/><circle cx="7.4" cy="13.6" r="1.6" fill="#3B8FD9"/>')

ICONS['clock'] = svg('ck',
    G('ckA', '#CFE9FA', '#4A9BD6'),
    '<circle cx="12" cy="12" r="9.2" fill="url(#ckA)"/><circle cx="12" cy="12" r="6.8" fill="#FFFFFF" opacity=".95"/>'
    '<path d="M12 8.2v4.2l3 1.8" stroke="#2E7FC4" stroke-width="1.4" stroke-linecap="round" fill="none"/>')

out = '  var ICONS = {\n' + ',\n'.join('    %s: %s' % (k, v) for k, v in ICONS.items()) + '\n  };\n'
open(os.path.join(HERE, 'icons.js.txt'), 'w', encoding='utf-8').write(out)
print('icons', len(ICONS), len(out))
