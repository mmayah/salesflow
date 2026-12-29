/* 0.36.405: قياس أداء الحالة وقت الذروة — 14 كاتبًا متزامنًا + جهاز يفتح ويطلب /api/state.
   الهدف: رقم حقيقي من السيرفر نفسه (لا من الشبكة) قبل وبعد تحسين بناء الحالة. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';

const APP = process.env.NH_APP || '/tmp/srvtest/app';
const PORT = +(process.env.NH_PORT || 8098);
const DATA = process.env.NH_DATA || (APP + '/data');
const WRITERS = +(process.env.NH_WRITERS || 14);
const SECS = +(process.env.NH_SECS || 45);
const sleep = ms => new Promise(r => setTimeout(r, ms));

function req(path, o = {}) {
  return new Promise((res, rej) => {
    const t0 = process.hrtime.bigint();
    const q = http.request({ host: '127.0.0.1', port: PORT, path, method: o.method || 'GET', headers: o.headers || {} }, x => {
      let n = 0, txt = ''; x.on('data', d => { n += d.length; if (txt.length < 400) txt += d.toString().slice(0, 400); });
      x.on('end', () => res({ code: x.statusCode, bytes: n, text: txt, ms: Number(process.hrtime.bigint() - t0) / 1e6 }));
    });
    q.on('error', rej);
    if (o.body) q.write(o.body);
    q.setTimeout(o.timeout || 180000, () => { q.destroy(new Error('timeout')); });
    q.end();
  });
}

const pct = (a, p) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return Math.round(b[Math.min(b.length - 1, Math.floor(b.length * p))]); };
const out = { writers: WRITERS, secs: SECS };
let srv = null;
try {
  if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });
  srv = spawn(process.execPath, ['server.js'], { cwd: APP, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 80; i++) { await sleep(400); try { if ((await req('/api/ping')).code === 200) break; } catch (e) { } }

  const T = (await (async () => { const r = await req('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ u: 'm', p: 'm' }) }); return r; })());
  /* التوكن لازم نقراه — نستخدم طلبًا يرجّع الجسم */
  const login = await new Promise((res, rej) => {
    const q = http.request({ host: '127.0.0.1', port: PORT, path: '/api/login', method: 'POST', headers: { 'Content-Type': 'application/json' } }, x => { let b = ''; x.on('data', d => b += d); x.on('end', () => { try { res(JSON.parse(b)) } catch (e) { res({}) } }); });
    q.on('error', rej); q.write(JSON.stringify({ u: 'm', p: 'm' })); q.end();
  });
  const token = login.token || '';
  if (!token) throw new Error('login failed: ' + JSON.stringify(login).slice(0, 120));
  const H = { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' };

  /* قياس أول تحميل على قاعدة باردة (بعد إعادة تشغيل السيرفر) */
  const cold = await req('/api/state', { headers: H });
  out.coldStateMs = Math.round(cold.ms);
  out.coldStateMB = Math.round(cold.bytes / 1048576 * 10) / 10;

  /* ١٤ كاتبًا متزامنًا */
  const saveMs = [], stateMs = [];
  let saves = 0, errs = 0, stop = false;
  /* كل كاتب يعمل سجلات جديدة (بلا تعارض نسخ) — الهدف قياس السيرفر مش حل التعارضات */
  let seq = 5000000 + (Date.now() % 1000000);
  async function writer(k) {
    let i = 0;
    while (!stop) {
      const id = ++seq;
      const rec = { id: id, no: String(id), name: 'اختبار حمل ' + k + ' محمد علي', phone: '010' + String(10000000 + id).slice(-8), nid: '', sex: 'ذكر', birth: '', gov: '', markaz: '', addr: '', notes: 'lt-' + k, created: '2026-12-29', docs: [] };
      i++;
      const body = JSON.stringify({ saveId: 'lt-' + k + '-' + Date.now() + '-' + i, ops: { patients: [rec] }, del: {}, newIds: {} });
      try { const r = await req('/api/save', { method: 'POST', headers: H, body }); saveMs.push(r.ms); saves++; if (r.code !== 200) { errs++; if (!out.firstErr) out.firstErr = r.code + ' ' + String(r.text || '').slice(0, 160); } }
      catch (e) { errs++; }
      await sleep(120);
    }
  }
  async function opener() {
    while (!stop) {
      try { const r = await req('/api/state', { headers: H }); stateMs.push(r.ms); } catch (e) { stateMs.push(180000); }
      await sleep(1500);
    }
  }
  const tasks = [];
  for (let k = 0; k < WRITERS; k++) tasks.push(writer(k));
  tasks.push(opener());
  await sleep(SECS * 1000);
  stop = true;
  await Promise.all(tasks);

  out.saves = saves; out.errors = errs;
  out.saveMs = { p50: pct(saveMs, .5), p95: pct(saveMs, .95), max: Math.round(Math.max(0, ...saveMs)) };
  out.stateUnderLoadMs = { n: stateMs.length, p50: pct(stateMs, .5), p95: pct(stateMs, .95), max: Math.round(Math.max(0, ...stateMs)) };
  out.ok = true;
} catch (e) { out.err = String(e && e.message); }
finally {
  try { if (srv) srv.kill('SIGKILL'); } catch (e) { }
  await sleep(400);
  console.log(JSON.stringify(out, null, 1));
  process.exit(0);
}
