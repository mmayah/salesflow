/* instance.js — 0.36.210: حارس النسخة الواحدة
   بيدوّر على أي نسخة تانية من برنامج المستشفى شغالة على نفس الجهاز (البورتات 8080-8090)
   عشان ما يبقاش فيه أكتر من سيرفر شغال والناس تتلخبط في أنهي واحدة عليها بياناتها. */
const http = require('http');
const net = require('net');
const PORTS = (() => {
  const out = [];
  for (let p = 8080; p <= 8090; p++) out.push(p);
  return out;
})();
const probe = (port, ms) => new Promise(resolve => {
  let done = false;
  const fin = v => { if (!done) { done = true; resolve(v); } };
  try {
    const sock = net.connect({ host: '127.0.0.1', port: port });
    const t = setTimeout(() => { try { sock.destroy(); } catch (e) {} fin(null); }, ms || 350);
    sock.on('connect', () => {
      clearTimeout(t);
      try { sock.destroy(); } catch (e) {}
      const req = http.get({ host: '127.0.0.1', port: port, path: '/api/whoami', timeout: ms || 350 }, res => {
        let b = '';
        res.setEncoding('utf8');
        res.on('data', d => { b += d; if (b.length > 4000) req.destroy(); });
        res.on('end', () => {
          try {
            const j = JSON.parse(b);
            if (j && (j.app === 'nahhas-server' || j.product === 'nahhas')) return fin({ port, ver: j.ver || '', path: j.path || '', data: j.data || '' });
          } catch (e) {}
          /* نسخة قديمة من غير /api/whoami — بنسأل /api/ping */
          const r2 = http.get({ host: '127.0.0.1', port: port, path: '/api/ping', timeout: ms || 350 }, rs => {
            let s = '';
            rs.setEncoding('utf8');
            rs.on('data', d => { s += d; if (s.length > 2000) r2.destroy(); });
            rs.on('end', () => { try { const j = JSON.parse(s); if (j && j.ok && j.ver) return fin({ port, ver: j.ver, path: '' }); } catch (e) {} fin(null); });
          });
          r2.on('timeout', () => { r2.destroy(); fin(null); });
          r2.on('error', () => fin(null));
        });
      });
      req.on('timeout', () => { req.destroy(); fin(null); });
      req.on('error', () => fin(null));
    });
    sock.on('error', () => { clearTimeout(t); fin(null); });
  } catch (e) { fin(null); }
});
const scanOthers = async (ownPort) => {
  const hits = [];
  for (const p of PORTS) {
    if (+p === +ownPort) continue;
    const r = await probe(p);
    if (r) hits.push(r);
  }
  return hits;
};
module.exports = { scanOthers, probe, PORTS };
