#!/usr/bin/env node
/* gen-big-demo.mjs — يبني حالة ديمو كبيرة متسقة محاسبياً بتشغيل مولّد جوه صفحة البرنامج
   الاستخدام: node tools/gen-big-demo.mjs [--out /tmp/big-state.json] */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn, spawnSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const DEMO = path.join(ROOT, 'docs', 'nahhas', 'demo');
const outArg = process.argv.indexOf('--out');
const OUT = outArg > 0 ? process.argv[outArg + 1] : '/tmp/big-state.json';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const chromeBin = () => {
  for (const c of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']) {
    const r = spawnSync('which', [c], { encoding: 'utf8' });
    if (r.status === 0 && String(r.stdout).trim()) return String(r.stdout).trim();
  }
  return '';
};
const main = async () => {
  if (!fs.existsSync(path.join(DEMO, 'index.html'))) { console.error('✖ مفيش ديمو مبني'); process.exit(1); }
  const bin = chromeBin(); if (!bin) { console.error('✖ مفيش Chrome'); process.exit(1); }
  /* سيرفر استقبال الحالة */
  let saved = 0;
  const save = http.createServer((req, res) => {
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Headers', '*');
    if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
    const chunks = [];
    req.on('data', c => chunks.push(c));
    req.on('end', () => {
      const body = Buffer.concat(chunks);
      fs.writeFileSync(OUT, body);
      saved = body.length;
      res.writeHead(200, { 'Content-Type': 'text/plain', 'Access-Control-Allow-Origin': '*' });
      res.end('ok');
    });
  });
  await new Promise(r => save.listen(0, '127.0.0.1', r));
  const savePort = save.address().port;
  const port = 9200 + Math.floor(Math.random() * 500);
  const httpd = spawn('python3', ['-m', 'http.server', String(port)], { cwd: DEMO, stdio: 'ignore' });
  const ch = spawn(bin, ['--headless=new', '--remote-debugging-port=' + (port + 1),
    '--user-data-dir=/tmp/nh-big-' + port, '--no-sandbox', '--disable-gpu', '--window-size=1400,900',
    '--js-flags=--max-old-space-size=4096', 'about:blank'], { stdio: 'ignore' });
  const kill = () => { try { ch.kill(); } catch (e) {} try { httpd.kill(); } catch (e) {} try { save.close(); } catch (e) {} };
  try {
    let ws = '';
    for (let i = 0; i < 80; i++) { try { const r = await fetch('http://127.0.0.1:' + (port + 1) + '/json/version'); if (r.ok) { ws = (await r.json()).webSocketDebuggerUrl; break; } } catch (e) {} await sleep(250); }
    if (!ws) throw new Error('Chrome مش فتح');
    const sock = new WebSocket(ws);
    await new Promise((res, rej) => { sock.addEventListener('open', res); sock.addEventListener('error', rej); });
    let seq = 0;
    const raw = (m, p, sid) => new Promise((res, rej) => { const id = ++seq;
      const h = e => { const x = JSON.parse(e.data); if (x.id === id) { sock.removeEventListener('message', h); x.error ? rej(new Error(m + ' ' + JSON.stringify(x.error))) : res(x.result); } };
      sock.addEventListener('message', h); sock.send(JSON.stringify({ id, method: m, params: p, sessionId: sid })); });
    const tid = (await raw('Target.createTarget', { url: 'about:blank' })).targetId;
    const sid = (await raw('Target.attachToTarget', { targetId: tid, flatten: true })).sessionId;
    await raw('Page.enable', {}, sid); await raw('Runtime.enable', {}, sid);
    const ev = async (e, t) => { const r = await raw('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true, userGesture: true, timeout: t || 300000 }, sid); return r.exceptionDetails ? ('ERR ' + String((r.exceptionDetails.exception || {}).description || r.exceptionDetails.text).slice(0, 800)) : r.result.value; };
    await raw('Page.navigate', { url: 'http://127.0.0.1:' + port + '/index.html' }, sid);
    for (let i = 0; i < 120; i++) { if (await ev('typeof window.store==="function" && typeof window.emptyState==="function" && typeof window.auditBooks==="function"') === true) break; await sleep(250); }
    const body = fs.readFileSync(path.join(ROOT, 'tools', 'gen-big-body.js'), 'utf8');
    const code = `(async()=>{const __o=(function(){${body}})();await fetch('http://127.0.0.1:${savePort}/save',{method:'POST',body:JSON.stringify(__o.state)});const r=Object.assign({},__o);delete r.state;return r})()`;
    const out = await ev(code);
    if (typeof out === 'string' && out.startsWith('ERR')) { console.error(out); kill(); process.exit(1); }
    console.log(JSON.stringify({ savedBytes: saved, out: out }, null, 1));
    try { sock.close(); } catch (e) {}
    kill(); process.exit(0);
  } catch (e) { kill(); console.error('FAIL ' + (e && e.message || e)); process.exit(1); }
};
main();
