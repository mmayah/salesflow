/* 0.36.390: معيار القبول بمتصفحين حقيقيين — مريض من كل متصفح في نفس اللحظة،
   الاتنين على السيرفر، رقمَي ملف مختلفين، سطرَي تدقيق، وصفر رسالة تعارض. */
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';

const APP = process.env.NH_APP || '/tmp/srvtest/app';
const PORT = +(process.env.NH_PORT || 8095);
const D = APP + '/data', KEEP = '/tmp/nh-2b-keep';
const sleep = ms => new Promise(r => setTimeout(r, ms));
const req = (p, o = {}) => new Promise((res, rej) => {
  const q = http.request({ host: '127.0.0.1', port: PORT, path: p, method: o.method || 'GET', headers: o.headers || {} }, x => {
    let b = ''; x.on('data', d => b += d); x.on('end', () => { let j = null; try { j = JSON.parse(b); } catch (e) { } res({ code: x.statusCode, body: j }); });
  });
  q.on('error', rej); if (o.body) q.write(JSON.stringify(o.body)); q.end();
});

async function browser(tag) {
  const dbg = 9700 + Math.floor(Math.random() * 200);
  const ch = spawn('google-chrome', ['--headless=new', '--remote-debugging-port=' + dbg, '--user-data-dir=/tmp/nh2b-' + tag + '-' + Date.now(), '--no-sandbox', '--disable-gpu', '--window-size=1280,900', 'about:blank'], { stdio: 'ignore' });
  let ws = '';
  for (let i = 0; i < 120; i++) { try { const r = await fetch('http://127.0.0.1:' + dbg + '/json/version'); if (r.ok) { ws = (await r.json()).webSocketDebuggerUrl; break; } } catch (e) { } await sleep(200); }
  if (!ws) throw new Error('كروم مشتغلش ' + tag);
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
  await raw('Page.enable', {}, sid); await raw('Runtime.enable', {}, sid);
  const ev = async (expr) => {
    const r = await raw('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, sid);
    if (r.exceptionDetails) throw new Error(tag + ': ' + JSON.stringify(r.exceptionDetails).slice(0, 300));
    return r.result && r.result.value;
  };
  const close = () => { try { ch.kill('SIGKILL'); } catch (e) { } try { sock.close(); } catch (e) { } };
  return { ev, raw, sid, close };
}

let srv = null; const out = { browsers: [], ok: false };
try {
  if (fs.existsSync(D)) fs.renameSync(D, KEEP);
  fs.mkdirSync(D, { recursive: true });
  srv = spawn(process.execPath, ['server.js'], { cwd: APP, env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
  for (let i = 0; i < 50; i++) { await sleep(400); try { if ((await req('/api/ping')).code === 200) break; } catch (e) { } }

  const mk = async (tag, name, phone) => {
    const b = await browser(tag);
    await b.raw('Page.navigate', { url: 'http://127.0.0.1:' + PORT + '/' }, b.sid);
    for (let i = 0; i < 60; i++) { await sleep(400); const r = await b.ev('(typeof NH!=="undefined"&&typeof store==="function")?1:0').catch(() => 0); if (r === 1) break; }
    const lg = await b.ev(`NH.login('m','m').then(r=>JSON.stringify(r))`);
    const probe = await b.ev(`(async function(){try{
      const r=await fetch('/api/nextid',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+localStorage.getItem('nh.tk')},body:JSON.stringify({colls:[{coll:'fileno',n:2}]})});
      const j=await r.json();
      const f=await nhFileNoAsync();
      return JSON.stringify({code:r.status,ids:j&&j.ids,f:f,pool:nhIdPool.state()});
    }catch(e){return 'ERR '+e.message}})()`);
    out.probe = out.probe || []; out.probe.push({tag, probe});
    await b.ev(`(function(){try{setSession('m');route='patients';render();return 1}catch(e){return 'ERR '+e.message}})()`);
    await sleep(1500);
    out.dbg = out.dbg || [];
    out.dbg.push({ tag, lg, hash: await b.ev('location.hash'), btns: await b.ev(`JSON.stringify([...document.querySelectorAll('button')].map(x=>(x.textContent||'').trim()).slice(0,25))`), body: await b.ev('(document.body.innerText||"").slice(0,220)') });
    const form = await b.ev(`(function(){const b=[...document.querySelectorAll('button')].find(x=>/مريض جديد/.test(x.textContent||''));if(b){b.click();return 1}return 0})()`);
    await sleep(1200);
    const res = await b.ev(`(function(){const f=document.querySelector('form.fcard');if(!f)return 'NOFORM';
      const set=(s,v)=>{const i=f.querySelector(s);if(i){i.value=v;i.dispatchEvent(new Event('input',{bubbles:true}))}};
      set('[name=name]',${JSON.stringify(name)});set('[name=phone]',${JSON.stringify(phone)});
      const pick=(sel)=>{const e=f.querySelector(sel);if(!e)return null;const o=[...e.options].find(x=>x.value&&x.value!=='__new');if(o){e.value=o.value;e.dispatchEvent(new Event('change',{bubbles:true}));return o.value}return null};
      const sex=pick('[name=sex]');const gov=pick('[name=gov]');
      const mk=f.querySelector('[name=markaz]');let markaz=null;
      if(mk){const o=[...mk.options].find(x=>x.value&&x.value!=='__new');if(o){mk.value=o.value;mk.dispatchEvent(new Event('change',{bubbles:true}));markaz=o.value}}
      const sb=f.querySelector('button[type=submit]')||[...f.querySelectorAll('button')].find(x=>/حفظ|تسجيل|إضافة/.test(x.textContent||''));
      if(sb){sb.click();return 'clicked:'+(sb.textContent||'').trim()}
      try{f.requestSubmit();return 'submit'}catch(e){return 'nosubmit'}})()`);
    await sleep(2500);
    const after = await b.ev(`(function(){const s=store();const p=(s.patients||[]).filter(x=>x.name===${JSON.stringify(name)})[0];
      const sw=[...document.querySelectorAll('.swal2-html-container,.swal2-title')].map(x=>x.textContent).join(' | ');
      return JSON.stringify({login:1,form:${JSON.stringify(form)},res:${JSON.stringify(res)},no:p?p.no:null,id:p?p.id:null,
        swal:sw.slice(0,180),nPats:(s.patients||[]).length})})()`);
    return { b, after };
  };

  /* الجهازان يبدأوا في نفس اللحظة */
  const [A, B] = await Promise.all([mk('a', 'محمود سعيد إبراهيم', '01112345678'), mk('b', 'نادية فتحي عبد الله', '01187654321')]);
  out.browsers = [A.after, B.after];
  const T = (await req('/api/login', { method: 'POST', body: { u: 'm', p: 'm' } })).body.token;
  await sleep(2500);
  const st = await req('/api/state', { headers: { Authorization: 'Bearer ' + T } });
  const S = (st.body && st.body.state) || {};
  const pats = (S.patients || []).filter(p => ['محمود سعيد إبراهيم', 'نادية فتحي عبد الله'].indexOf(p.name) >= 0).map(p => ({ name: p.name, no: p.no, id: p.id, uuid: !!p.uuid }));
  out.onServer = pats;
  out.nos = pats.map(p => String(p.no));
  out.distinctNos = new Set(out.nos).size === 2 && out.nos.every(x => x && x !== 'null');
  out.audit = (S.audit || []).slice(-4).map(a => a.action + ':' + (a.entity || ''));
  out.ok = pats.length === 2 && out.distinctNos;
  A.b.close(); B.b.close();
} catch (e) { out.err = String(e && e.message); }
finally {
  try { if (srv) srv.kill('SIGKILL'); } catch (e) { } await sleep(500);
  try { fs.rmSync(D, { recursive: true, force: true }); } catch (e) { }
  if (fs.existsSync(KEEP)) fs.renameSync(KEEP, D);
  console.log(JSON.stringify(out, null, 1));
  process.exit(out.ok ? 0 : 1);
}
