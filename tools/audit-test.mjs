/* اختبار التدقيق بين جهازين: نفس الرقم المحلي من جهازين → السجلين على السيرفر، صفر تعارض،
   وحفظ المريض من الجهاز التاني بينجح. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
const APP = process.env.NH_APP || '/tmp/srvtest/app';
const PORT = +(process.env.NH_PORT || 8094);
const ROOT = '/tmp/nh-audit';
const req = (p, opt = {}) => new Promise((res, rej) => {
  const r = http.request({ host: '127.0.0.1', port: PORT, path: p, method: opt.method || 'GET', headers: opt.headers || {} }, x => {
    let b = ''; x.on('data', d => b += d); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (e) { } res({ code: x.statusCode, body: j }); });
  });
  r.on('error', rej); if (opt.body) r.write(JSON.stringify(opt.body)); r.end();
});
const sleep = ms => new Promise(r => setTimeout(r, ms));
const login = async () => (await req('/api/login', { method: 'POST', body: { u: 'm', p: 'm' } })).body.token;
fs.rmSync(ROOT, { recursive: true, force: true }); fs.mkdirSync(ROOT, { recursive: true });
const dataDir = APP + '/data', keep = ROOT + '/orig';
if (fs.existsSync(dataDir)) fs.renameSync(dataDir, keep);
fs.mkdirSync(dataDir, { recursive: true });
const p = spawn(process.execPath, ['server.js'], { cwd: APP, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
let ok = false; const out = {};
try {
  for (let i = 0; i < 40; i++) { await sleep(400); try { if ((await req('/api/ping')).code === 200) break; } catch (e) { } }
  const T1 = await login(), T2 = await login();
  /* الجهاز أ: مريض + سطر تدقيق برقم 3 */
  const a = await req('/api/save', { method: 'POST', headers: { Authorization: 'Bearer ' + T1 }, body: { saveId: 'a1', ops: { patients: [{ id: 1001, name: 'مريض أول', phone: '01000000001', uuid: 'p-a' }], audit: [{ id: 3, uuid: 'au-a3', action: 'add', entity: 'مريض' }] }, newIds: { patients: [1001], audit: [3] } } });
  /* الجهاز ب: مريض + سطر تدقيق بنفس الرقم 3 */
  const b = await req('/api/save', { method: 'POST', headers: { Authorization: 'Bearer ' + T2 }, body: { saveId: 'b1', ops: { patients: [{ id: 1002, name: 'مريض تاني', phone: '01000000002', uuid: 'p-b' }], audit: [{ id: 3, uuid: 'au-b3', action: 'add', entity: 'مريض' }] }, newIds: { patients: [1002], audit: [3] } } });
  const st = await req('/api/state', { headers: { Authorization: 'Bearer ' + T1 } });
  const S = st.body.state || {};
  const pats = (S.patients || []).map(x => x.name);
  const auds = (S.audit || []).map(x => x.uuid).filter(Boolean);
  out.a = a.code; out.b = b.code; out.patients = pats; out.auditUuids = auds;
  ok = a.code === 200 && b.code === 200 && pats.includes('مريض أول') && pats.includes('مريض تاني') && auds.includes('au-a3') && auds.includes('au-b3');
  console.log(JSON.stringify({ ok, out }, null, 1));
} catch (e) { console.log(JSON.stringify({ ok: false, err: String(e && e.message), out })); }
finally {
  try { p.kill('SIGKILL'); } catch (e) { } await sleep(500);
  try { fs.rmSync(dataDir, { recursive: true, force: true }); } catch (e) { }
  if (fs.existsSync(keep)) fs.renameSync(keep, dataDir);
  process.exit(ok ? 0 : 1);
}
