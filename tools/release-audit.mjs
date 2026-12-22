#!/usr/bin/env node
/* 0.36.248: بوابة الريلز — تتأكد إن ملفات النسخة المنشورة على GitHub مطابقة للأسماء اللي
   updater.js بيدوّر بيها (ASSETRE/SETUPRE من product.json)، وإن stable.txt بيطابق نسخة موجودة فعلًا.
   العيب اللي البوابة دي بتمنعه: نسخة تطلع على الريلز بملفات اسمها `full`/`app` → التحديث الذاتي
   على سيرفر المستشفى يقول «مفيش تحديث» ومحدش ياخد باله.

   الاستخدام:
     node tools/release-audit.mjs                 يفحص آخر ريلز + التاج اللي في stable.txt
     node tools/release-audit.mjs --tag v0.36.248  يفحص تاج معين
     node tools/release-audit.mjs --json
   التوكن: GITHUB_TOKEN (اختياري — الريبو عام، لكن التوكن بيرفع حد الطلبات)
   exit code = عدد المشاكل (0 = سليم) */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const PRODUCT = JSON.parse(fs.readFileSync(path.join(ROOT, 'server-nahhas', 'product.json'), 'utf8'));
const REPO = process.env.RELEASE_REPO || 'mmayah/salesflow';
const TOKEN = process.env.GITHUB_TOKEN || '';
const args = process.argv.slice(2);
const AS_JSON = args.includes('--json');
const ONLY_TAG = (() => { const i = args.indexOf('--tag'); return i > 0 ? args[i + 1] : ''; })();

const esc_re = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/* نفس التعبيرات اللي updater.js بيستخدمها — من product.json نفسه */
const ASSETRE = new RegExp('^' + esc_re(PRODUCT.assetPrefix || 'El-Nahas-Server-') + '(\\d+\\.\\d+\\.\\d+)(-full|-app)?\\.zip$');
const SETUPRE = new RegExp('^' + esc_re(PRODUCT.assetPrefix || 'El-Nahas-Server-') + '(\\d+\\.\\d+\\.\\d+)-setup\\.exe$', 'i');
const TAG_PREFIXES = PRODUCT.tagPrefixes || [PRODUCT.tagPrefix || 'v', 'v'];

async function gh(p) {
  const h = { Accept: 'application/vnd.github+json', 'User-Agent': 'nahhas-release-audit' };
  if (TOKEN) h.Authorization = 'token ' + TOKEN;
  const r = await fetch('https://api.github.com/repos/' + REPO + p, { headers: h });
  let j = null; try { j = await r.json(); } catch (e) { }
  return { status: r.status, body: j };
}

const problems = [];
const add = (m) => problems.push(m);

async function main() {
  const rel = await gh('/releases?per_page=30');
  if (rel.status !== 200) { console.log('فشل قراءة الريلز: HTTP ' + rel.status + ' ' + JSON.stringify(rel.body).slice(0, 200)); process.exit(1); }
  const releases = Array.isArray(rel.body) ? rel.body : [];
  if (!releases.length) { console.log('مفيش ريلز على ' + REPO); process.exit(1); }

  /* الريلز اللي هنفحصه: التاج المطلوب، أو آخر ريلز + اللي stable.txt بيشاور عليه */
  const want = new Set();
  if (ONLY_TAG) want.add(ONLY_TAG);
  else {
    want.add(releases[0].tag_name);
    const st = releases.map((r) => (r.assets || []).find((a) => a.name === 'stable.txt')).find(Boolean);
    if (st) {
      const txt = await fetch(st.browser_download_url).then((r) => r.text()).catch(() => '');
      const v = String(txt || '').trim();
      if (v) {
        const match = releases.find((r) => (r.assets || []).some((a) => { const m = ASSETRE.exec(a.name); return m && m[1] === v; }));
        if (match) want.add(match.tag_name);
        else add('stable.txt بيقول ' + v + ' ومفيش ريلز فيه ملفات النسخة دي');
      }
    }
  }

  const report = [];
  for (const tag of want) {
    const r = releases.find((x) => x.tag_name === tag) || (await gh('/releases/tags/' + tag)).body;
    if (!r || !r.tag_name) { add('التاج ' + tag + ' مش موجود'); continue; }
    const assets = r.assets || [];
    const names = assets.map((a) => a.name);
    const ver = String(r.tag_name).replace(/^[^\d]*/, '');
    const full = assets.filter((a) => ASSETRE.test(a.name));
    const setup = assets.filter((a) => SETUPRE.test(a.name));
    const stable = assets.find((a) => a.name === 'stable.txt');
    const row = { tag: r.tag_name, version: ver, assets: names, full: full.map((a) => a.name), setup: setup.map((a) => a.name), stable: stable ? 'موجود' : 'ناقص' };

    /* ١) لازم ملف -full بالاسم المطابق لـASSETRE ولنفس نسخة التاج */
    if (!full.length) add(r.tag_name + ': مفيش ملف مطابق لـASSETRE (' + ASSETRE.source + ') — الأسماء الموجودة: ' + names.join(' · '));
    else {
      const wrongVer = full.filter((a) => ASSETRE.exec(a.name)[1] !== ver);
      if (wrongVer.length) add(r.tag_name + ': ملف باسم نسخة تانية (' + wrongVer.map((a) => a.name).join(' · ') + ')');
      if (!full.some((a) => /-full\.zip$/.test(a.name))) add(r.tag_name + ': مفيش ملف -full.zip (النسخة الكاملة)');
    }
    /* ٢) ملفات زيادة مش مطابقة لأي تعبير (زي `full`/`app` العريانين) */
    const stray = names.filter((n) => n !== 'stable.txt' && !ASSETRE.test(n) && !SETUPRE.test(n));
    if (stray.length) add(r.tag_name + ': ملفات بأسماء مش مطابقة (' + stray.join(' · ') + ') — updater مش هيشوفها');
    /* ٣) stable.txt */
    if (!stable) add(r.tag_name + ': stable.txt ناقص');
    else {
      const txt = await fetch(stable.browser_download_url).then((x) => x.text()).catch(() => '');
      const v = String(txt || '').trim();
      row.stableValue = v;
      if (!v) add(r.tag_name + ': stable.txt فاضي');
      else if (v !== ver) add(r.tag_name + ': stable.txt = ' + v + ' ومش مطابق للتاج (' + ver + ')');
    }
    /* ٤) كل ملف لازم ينزّل فعلًا (206 على أول بايت) */
    for (const a of assets) {
      const code = await fetch(a.browser_download_url, { headers: { Range: 'bytes=0-0' }, redirect: 'follow' }).then((x) => x.status).catch(() => 0);
      if (code !== 200 && code !== 206) add(r.tag_name + ': تنزيل ' + a.name + ' رجع ' + code);
    }
    report.push(row);
  }

  if (AS_JSON) console.log(JSON.stringify({ repo: REPO, checked: report, problems }, null, 1));
  else {
    console.log('فحص ريلز ' + REPO + ' — ASSETRE: ' + ASSETRE.source);
    report.forEach((r) => {
      console.log('  ' + r.tag + ' (نسخة ' + r.version + '): ' + r.assets.length + ' ملف · -full: ' + (r.full.join('، ') || 'مفيش') + ' · setup: ' + (r.setup.join('، ') || '—') + ' · stable: ' + r.stable + (r.stableValue ? ' = ' + r.stableValue : ''));
    });
    console.log(problems.length ? 'مشاكل: ' + problems.length : 'مفيش مشاكل — كل ملف مطابق وقابل للتنزيل');
    problems.forEach((p) => console.log('  ✗ ' + p));
  }
  process.exit(problems.length);
}
main().catch((e) => { console.error('FAIL: ' + e.message); process.exit(99); });
