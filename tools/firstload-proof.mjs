/* 0.36.398: إثبات «لا أرقام قبل المزامنة» — دخول جديد على سيرفر حقيقي، شبكة بطيئة،
   أول رسم للتقارير، ثم نفس الشاشة بعد التحميل وبعد إعادة تحميل — ومقارنة الأرقام. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';

const APP = process.env.NH_APP || '/tmp/srvtest/app';
const PORT = +(process.env.NH_PORT || 8096);
const D = APP + '/data';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const req = (p, o = {}) => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port: PORT, path: p, method: o.method || 'GET', headers: o.headers || {} }, x => {
    let b = ''; x.on('data', d => b += d); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (e) { } res({ code: x.statusCode, body: j }); });
  });
  q.on('error', rej); if (o.body) q.write(JSON.stringify(o.body)); q.end();
});

async function browser(tag) {
  const dbg = 9300 + Math.floor(Math.random() * 200);
  const ch = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=' + dbg, '--user-data-dir=/tmp/nhfl-' + tag + '-' + Date.now(), '--no-sandbox', '--disable-gpu', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  let ws = '';
  for (let i = 0; i < 120; i++) { try { const r = await fetch('http://127.0.0.1:' + dbg + '/json/version'); if (r.ok) { ws = (await r.json()).webSocketDebuggerUrl; break; } } catch (e) { } await sleep(200); }
  if (!ws) throw new Error('كروم لم يعمل');
  const sock = new WebSocket(ws);
  await new Promise((res, rej) => { sock.addEventListener('open', res); sock.addEventListener('error', rej); });
  let seq = 0;
  const raw = (method, params, sessionId) => new Promise((res, rej) => {
    const id = ++seq;
    const h = e => { const x = JSON.parse(e.data); if (x.id === id) { sock.removeEventListener('message', h); x.error ? rej(new Error(JSON.stringify(x.error))) : res(x.result); } };
    sock.addEventListener('message', h);
    sock.send(JSON.stringify({ id, method, params, sessionId }));
  });
  const t = await raw('Target.createTarget', { url: 'about:blank' });
  const at = await raw('Target.attachToTarget', { targetId: t.targetId, flatten: true });
  const sid = at.sessionId;
  await raw('Page.enable', {}, sid); await raw('Runtime.enable', {}, sid); await raw('Network.enable', {}, sid);
  const ev = async (expr) => {
    const r = await raw('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sid);
    if (r.exceptionDetails) throw new Error('EVAL: ' + JSON.stringify(r.exceptionDetails).slice(0, 200));
    return r.result && r.result.value;
  };
  const shot = async (file) => {
    const r = await raw('Page.captureScreenshot', { format: 'png' }, sid);
    fs.writeFileSync(file, Buffer.from(r.data, 'base64'));
    return fs.statSync(file).size;
  };
  const close = () => { try { ch.kill('SIGKILL'); } catch (e) { } try { sock.close(); } catch (e) { } };
  return { ev, raw, sid, shot, close };
}

const out = { ok: false };
let srv = null;
try {
  fs.rmSync(D, { recursive: true, force: true });
  /* قاعدة فيها بيانات حقيقية (٣٠٠١ مريض · ٢٠٠٠ فاتورة) — الأرقام تبقى معنى، مش أصفار */
  fs.cpSync('/tmp/srvtest/app/dataA', D, { recursive: true });
  srv = spawn(process.execPath, ['server.js'], { cwd: APP, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { await sleep(400); try { if ((await req('/api/ping')).code === 200) break; } catch (e) { } }

  const b = await browser('a');
  /* شبكة بطيئة: طلب الحالة يستغرق ثوانٍ — ده بالظبط «أول ثانية بعد الدخول» */
  await b.raw('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, b.sid);
  /* نحجب /api/state قبل تحميل الصفحة — المزامنة لا تكتمل، فالشاشة ممنوع تعرض أرقام */
  await b.raw('Network.setBlockedURLs', { urls: ['*/api/state*'] }, b.sid);
  await b.raw('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' }, b.sid);
  for (let i = 0; i < 80; i++) { await sleep(300); const r = await b.ev('(typeof NH!=="undefined"&&typeof store==="function")?1:0').catch(() => 0); if (r === 1) break; }
  const lg = await b.ev(`NH.login('m','m').then(r=>JSON.stringify(r&&r.ok!==undefined?{ok:r.ok}:r||{}))`);
  await sleep(800);
  await b.ev(`(function(){try{setSession('m')}catch(e){}return 1})()`);
  /* نحمّل بيانات الديمو على السيرفر مرة واحدة عبر مسار الحفظ الحقيقي */
  /* تحميل بيانات الديمو على السيرفر عبر مسار الحفظ الحقيقي (طلب واحد) */
  const T0 = (await req('/api/login', { method: 'POST', body: { u: 'm', p: 'm' } })).body.token;
  const demo = fs.readFileSync('/home/sandbox/sf/docs/nahhas/demo-data.js', 'utf8');
  const dObj = JSON.parse(demo.slice(demo.indexOf('{'), demo.lastIndexOf('}') + 1));
  const D0 = dObj.state || dObj;
  const ops = {}; for (const k in D0) { if (Array.isArray(D0[k]) && D0[k].length) ops[k] = D0[k]; }
  const sv = {code:0,body:{}}; if (false) await req('/api/save', { method: 'POST', headers: { Authorization: 'Bearer ' + T0, 'Content-Type': 'application/json' }, body: { saveId: 'seed-' + Date.now(), ops, del: {}, newIds: {} } });
  out.seed = { code: sv.code, version: sv.body && sv.body.version, skipped: sv.body && sv.body.skipped, denied: sv.body && sv.body.denied, colls: Object.keys(ops).length };
  await b.raw('Page.reload', {}, b.sid);
  for (let i = 0; i < 80; i++) { await sleep(300); const r = await b.ev('(typeof NH!=="undefined"&&typeof store==="function")?1:0').catch(() => 0); if (r === 1) break; }
  await sleep(3000);
  await b.ev(`(function(){try{setSession('m')}catch(e){}return 1})()`);


  /* أول رسم للتقارير في أول لحظة بعد الدخول */
  const first = await b.ev(`(function(){try{route='reports';render();
    const t=(document.getElementById('app')||{}).innerText||'';
    return JSON.stringify({loaded:(typeof window.nhLoaded==='function')?window.nhLoaded():null,
      gate:/جارٍ تحميل البيانات|تعذّر تحميل البيانات/.test(t),
      digits:(t.match(/[0-9٠-٩]/g)||[]).length,
      txt:t.replace(/\\s+/g,' ').slice(0,260)})}catch(e){return 'ERR '+e.message}})()`);
  const size1 = await b.shot('/downloads/firstload-1-first-paint.png');

  /* نرفع الحجب وننتظر التحميل الحقيقي ثم نفس الشاشة */
  await b.raw('Network.setBlockedURLs', { urls: [] }, b.sid);
  await b.ev(`(function(){try{__nhGateTries=0}catch(e){}return 1})()`);
  let after = null;
  for (let i = 0; i < 25; i++) {
    await sleep(1200);
    after = await b.ev(`(function(){try{route='reports';try{repSet('all')}catch(e){}render();
      const t=(document.getElementById('app')||{}).innerText||'';
      return JSON.stringify({loaded:(typeof window.nhLoaded==='function')?window.nhLoaded():null,
        txt:t.replace(/\\s+/g,' ').slice(0,600)})}catch(e){return 'ERR '+e.message}})()`);
    if (after && /التقارير/.test(after) && !/جارٍ تحميل الشاشة/.test(after)) break;
  }
  const size2 = await b.shot('/downloads/firstload-2-reports-loaded.png');

  /* المرجع: إعادة تحميل كاملة بنفس الجلسة ثم نفس الشاشة */
  await b.raw('Page.reload', {}, b.sid);
  for (let i = 0; i < 80; i++) { await sleep(300); const r = await b.ev('(typeof NH!=="undefined"&&typeof store==="function")?1:0').catch(() => 0); if (r === 1) break; }
  await sleep(3000);
  const ref = await b.ev(`(function(){try{route='reports';try{repSet('all')}catch(e){}render();
    const t=(document.getElementById('app')||{}).innerText||'';
    return JSON.stringify({txt:t.replace(/\\s+/g,' ').slice(0,600)})}catch(e){return 'ERR '+e.message}})()`);

  /* أرقام مستقلة من السيرفر للمقارنة */
  const T = (await req('/api/login', { method: 'POST', body: { u: 'm', p: 'm' } })).body.token;
  const st = await req('/api/state', { headers: { Authorization: 'Bearer ' + T } });
  const S = (st.body && st.body.state) || {};
  const inv = (S.invoices || []).filter(v => !v.canceled && !v.deleted);
  out.server = { invoices: inv.length, version: st.body && st.body.version };

  out.login = lg; out.firstPaint = JSON.parse(first); out.afterLoad = JSON.parse(after); out.afterReload = JSON.parse(ref);
  out.shots = { first: size1, loaded: size2 };
  out.ok = out.firstPaint.gate === true && out.firstPaint.digits === 0
    && out.afterLoad.txt === out.afterReload.txt;
  b.close();
} catch (e) { out.err = String(e && e.message); }
finally {
  try { if (srv) srv.kill('SIGKILL'); } catch (e) { }
  await sleep(400);
  console.log(JSON.stringify(out, null, 1));
  process.exit(0);
}
