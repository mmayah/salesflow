/* 0.36.247: مشغّل مشترك لفحوص الواجهة — سيرفر ستاتيك + كروم هيدلس + شاشة جاهزة
   بيستخدمه: consistency-audit.mjs (اتساق الأرقام) و arabic-audit.mjs --render (النص الظاهر).
   مش بيعتمد على أي مكتبة خارجية. */
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import { spawn } from 'node:child_process';

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.ico': 'image/x-icon' };

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function staticServer(root) {
  const srv = http.createServer((req, res) => {
    const u = decodeURIComponent(String(req.url || '/').split('?')[0].split('#')[0]);
    let f = path.join(root, u === '/' ? '/index.html' : u);
    if (!f.startsWith(root)) { res.writeHead(403); return res.end('no'); }
    if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve({ srv, port: srv.address().port })));
}

export async function openApp(opts) {
  const { root, demoFile, width = 1400, height = 1100 } = opts || {};
  const { srv, port } = await staticServer(root);
  const dbg = 9500 + Math.floor(Math.random() * 400);
  const chrome = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=' + dbg, '--user-data-dir=/tmp/nhaudit-' + Date.now(), '--no-sandbox', '--disable-gpu', '--window-size=' + width + ',' + height, '--font-render-hinting=none', 'about:blank'], { stdio: 'ignore' });
  let ws = '';
  for (let i = 0; i < 120; i++) {
    try { const r = await fetch('http://127.0.0.1:' + dbg + '/json/version'); if (r.ok) { ws = (await r.json()).webSocketDebuggerUrl; break; } } catch (e) { }
    await sleep(200);
  }
  if (!ws) { try { chrome.kill(); } catch (e) { } srv.close(); throw new Error('كروم مشتغلش'); }
  const sock = new WebSocket(ws);
  await new Promise((res, rej) => { sock.addEventListener('open', res); sock.addEventListener('error', rej); });
  let seq = 0;
  const raw = (method, params, sessionId) => new Promise((res, rej) => {
    const id = ++seq;
    const h = (e) => { const x = JSON.parse(e.data); if (x.id === id) { sock.removeEventListener('message', h); x.error ? rej(new Error(JSON.stringify(x.error))) : res(x.result); } };
    sock.addEventListener('message', h);
    sock.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const targetId = (await raw('Target.createTarget', { url: 'about:blank' })).targetId;
  const sid = (await raw('Target.attachToTarget', { targetId, flatten: true })).sessionId;
  await raw('Page.enable', {}, sid);
  await raw('Runtime.enable', {}, sid);
  const exceptions = [];
  const failedReq = [];
  sock.addEventListener('message', (e) => {
    const x = JSON.parse(e.data);
    if (x.method === 'Runtime.exceptionThrown') exceptions.push(String((x.params && x.params.exceptionDetails && x.params.exceptionDetails.text) || 'exception'));
    if (x.method === 'Network.loadingFailed') failedReq.push(String(x.params && x.params.errorText || 'failed'));
  });
  await raw('Network.enable', {}, sid);
  const ev = async (expression) => {
    const r = await raw('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true, timeout: 30000 }, sid);
    if (r.exceptionDetails) throw new Error('JS: ' + (r.exceptionDetails.text || '') + ' ' + ((r.exceptionDetails.exception || {}).description || ''));
    return r.result ? r.result.value : undefined;
  };
  const demo = fs.readFileSync(demoFile, 'utf8');
  const base = 'http://127.0.0.1:' + port;
  const nav = async (hash) => { await raw('Page.navigate', { url: base + '/index.html' + (hash ? '#' + hash : '') }, sid); };
  const hash = async (h) => { await ev('(function(){location.hash=' + JSON.stringify('#' + h) + ';return 1})()'); };
  const seed = async (user) => {
    await nav('');
    await sleep(900);
    await ev('(function(){const src=' + JSON.stringify(demo) + ';const w={};new Function("window",src)(w);const D=w.__NH_DEMO_DATA;'
      + 'localStorage.setItem("nahhas.v1",JSON.stringify(D.state));localStorage.setItem("nahhas.users",JSON.stringify({ver:1,users:D.users}));'
      + 'localStorage.setItem("nahhas.session",JSON.stringify({u:' + JSON.stringify(user) + ',t:Date.now()}));return 1})()');
  };
  const close = () => { try { chrome.kill(); } catch (e) { } try { srv.close(); } catch (e) { } };
  return { ev, nav, hash, seed, close, base, exceptions, failedReq, raw, sid };
}
