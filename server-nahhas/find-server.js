'use strict';
/* find-server.js — يبحث عن خادم النحاس على الشبكة المحلية بالبث UDP (منفذ 41234) لمدة 10 ثواني */
const dgram = require('dgram');
const fs = require('fs');
const path = require('path');
const secs = +(process.argv[2] || 10);
const found = new Map();
const s = dgram.createSocket({ type: 'udp4', reuseAddr: true });
s.on('message', (m, r) => { try { const j = JSON.parse(m.toString()); if (j && j.name === 'ELNAHAS' && j.port) found.set(r.address + ':' + j.port, { ip: r.address, port: j.port, ver: j.ver || '' }); } catch (_) { } });
s.on('error', () => { });
s.bind(() => {
  try { s.setBroadcast(true); } catch (_) { }
  const msg = Buffer.from(JSON.stringify({ name: 'ELNAHAS', ask: 1 }));
  const tick = () => { try { s.send(msg, 0, msg.length, 41234, '255.255.255.255', () => { }); } catch (_) { } };
  tick(); const iv = setInterval(tick, 1000);
  setTimeout(() => { clearInterval(iv); try { s.close(); } catch (_) { } const list = [...found.values()]; try { fs.writeFileSync(path.join(__dirname, 'found-servers.json'), JSON.stringify(list, null, 2), 'utf8'); } catch (_) { } console.log(JSON.stringify(list)); process.exit(list.length ? 0 : 2); }, secs * 1000);
});
