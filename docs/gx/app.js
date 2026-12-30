/* ============================================================
   GX Remote — app logic
   ============================================================ */
(function () {
  'use strict';
  const GX = window.GX;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

  /* ---------------- persistence ---------------- */
  const KEY = 'gxremote.v1';
  const defaults = {
    lang: 'ar', theme: 'dark', ip: '', port: 20000,
    pinHash: '', lockedChannels: [], lockedGroups: [], favorites: [],
    lists: [], recallStats: { rx: 0, app: 0, fail: 0 }
  };
  /* localStorage is unavailable on file:// in some webviews, so fall back to memory. */
  const LS = (function () {
    try { localStorage.setItem('__probe', '1'); localStorage.removeItem('__probe'); return localStorage; }
    catch (e) {
      const mem = {};
      return { getItem: (k) => (k in mem ? mem[k] : null), setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } };
    }
  })();
  let store = Object.assign({}, defaults);
  try { Object.assign(store, JSON.parse(LS.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { LS.setItem(KEY, JSON.stringify(store)); } catch (e) {} };

  /* ---------------- state ---------------- */
  const state = {
    mode: 'demo',        // demo | native | offline
    client: null,
    login: null,
    channels: [],
    current: null,
    prevChannel: null,
    recallBusy: false,
    muted: false,
    chFilter: 'all',
    chQuery: '',
    iptvGroup: null,
    iptvQuery: '',
    iptv: null,
    screen: 'remote',
    busy: false,
    hls: null
  };

  /* ---------------- helpers ---------------- */
  function toast(msg, ms) {
    const el = $('#toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(() => { el.hidden = true; }, ms || 1900);
  }
  const num = (v) => (v === undefined || v === null || v === '' ? '—' : String(v));
  async function sha256(text) {
    if (crypto && crypto.subtle) {
      try {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
        return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
      } catch (e) { /* insecure context: fall back below */ }
    }
    return sha256js(text);
  }
  /* Pure-JS SHA-256 fallback for contexts without crypto.subtle (file://, old webviews). */
  function sha256js(ascii) {
    const K = [0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    const bytes = new TextEncoder().encode(ascii);
    const l = bytes.length;
    const withOne = new Uint8Array((((l + 9) + 63) >> 6) << 6);
    withOne.set(bytes); withOne[l] = 0x80;
    const bitLen = l * 8;
    const dv = new DataView(withOne.buffer);
    dv.setUint32(withOne.length - 4, bitLen >>> 0, false);
    dv.setUint32(withOne.length - 8, Math.floor(bitLen / 4294967296), false);
    let H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    const w = new Array(64);
    for (let i = 0; i < withOne.length; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4, false);
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        const ch = (e & f) ^ (~e & g);
        const t1 = (h + S1 + ch + K[t] + w[t]) | 0;
        const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        const mj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + mj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H = [(H[0] + a) | 0, (H[1] + b) | 0, (H[2] + c) | 0, (H[3] + d) | 0, (H[4] + e) | 0, (H[5] + f) | 0, (H[6] + g) | 0, (H[7] + h) | 0];
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }

  /* ---------------- language / theme ---------------- */
  function applyLang() {
    LANG = store.lang;
    document.documentElement.lang = store.lang;
    document.documentElement.dir = store.lang === 'ar' ? 'rtl' : 'ltr';
    $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
    $$('[data-i18n-ph]').forEach((el) => { el.placeholder = t(el.dataset.i18nPh); });
    $('#btnLang').textContent = store.lang === 'ar' ? 'EN' : 'AR';
    renderConn();
    renderRemoteStatus();
    renderChannels();
    renderIptv();
    renderSignal();
    renderSettings();
  }
  function applyTheme() {
    document.documentElement.dataset.theme = store.theme;
    $('#btnTheme').innerHTML = '<svg class="ic"><use href="#' + (store.theme === 'dark' ? 'i-sun' : 'i-moon') + '"/></svg>';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', store.theme === 'dark' ? '#0f1520' : '#f3f6fb');
  }

  /* ---------------- screens ---------------- */
  function go(screen) {
    state.screen = screen;
    $$('.screen').forEach((el) => { el.hidden = el.dataset.screen !== screen; });
    $$('.nav-btn').forEach((b) => b.classList.toggle('on', b.dataset.go === screen));
    if (screen === 'channels' && !state.channels.length) refreshChannels();
    if (screen === 'signal') refreshSignal();
    if (screen === 'settings') renderSettings();
    try { window.scrollTo({ top: 0 }); } catch (e) {}
  }

  /* ---------------- connection ---------------- */
  const APP_VER = '1.0.3';
  const UPDATE_URL = window.GX_UPDATE_URL || 'https://mmayah.github.io/salesflow/gx/version.json';

  /* The Android shell exposes window.GXBridge (a Java object). Wrap it in the
     same shape the browser transport has: promises in, base64 bytes out. */
  let bridgeShim = null;
  function nativeBridge() {
    const raw = window.GXBridge;
    if (!raw || typeof raw.connect !== 'function') return null;
    if (bridgeShim) return bridgeShim;
    const subs = [];
    window.__gxOnData = (b64) => { subs.forEach((f) => f(b64)); };
    window.__gxOnError = () => { markDead(); };
    window.__gxOnClose = () => { markDead(); };
    window.__gxConnectOk = () => { if (bridgeShim._ok) { bridgeShim._ok(); bridgeShim._ok = null; } };
    window.__gxConnectErr = (msg) => { if (bridgeShim._err) { bridgeShim._err(new Error(msg || 'connect failed')); bridgeShim._err = null; } };
    window.__gxDiscoverOk = (list) => { if (bridgeShim._dok) { bridgeShim._dok(list || []); bridgeShim._dok = null; } };
    window.__gxDiscoverErr = (msg) => { if (bridgeShim._derr) { bridgeShim._derr(new Error(msg || 'discovery failed')); bridgeShim._derr = null; } };
    bridgeShim = {
      _ok: null, _err: null, _dok: null, _derr: null,
      connect: (ip, port) => new Promise((resolve, reject) => {
        bridgeShim._ok = resolve; bridgeShim._err = reject;
        raw.connect(String(ip), Number(port) || 20000);
      }),
      discover: () => new Promise((resolve, reject) => {
        bridgeShim._dok = resolve; bridgeShim._derr = reject;
        raw.discover();
      }),
      write: (b64) => {
        const ok = raw.write(b64);
        if (ok === false) throw new Error('io');   // the shell could not write: socket is gone
      },
      onData: (cb) => subs.push(cb),
      close: () => raw.close(),
      version: () => (raw.appVersion ? String(raw.appVersion()) : APP_VER),
      installUpdate: (url) => raw.installUpdate(url),
      exitApp: () => raw.exitApp(),
      toast: (m) => raw.toast(m)
    };
    return bridgeShim;
  }

  function NativeTransport() {
    const bridge = nativeBridge();
    return {
      write: (bytes) => bridge.write(b64encode(bytes)),
      onData: (cb) => bridge.onData((b64) => cb(b64decode(b64))),
      close: () => bridge.close()
    };
  }
  function b64encode(bytes) {
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s);
  }
  function b64decode(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function setMode(mode, login) {
    state.mode = mode;
    state.login = login || null;
    renderConn();
    renderRemoteStatus();
  }

  function renderConn() {
    const dot = $('#connDot'), text = $('#connText');
    dot.className = 'dot';
    if (state.mode === 'native') { dot.classList.add('on'); text.textContent = t('conn.online') + ' · ' + (state.login ? state.login.model : ''); }
    else if (state.mode === 'demo') { dot.classList.add('demo'); text.textContent = t('conn.demo'); }
    else if (state.mode === 'offline') { dot.classList.add('err'); text.textContent = t('conn.offline'); }
    else { text.textContent = t('conn.offline'); }
  }

  async function connectDemo() {
    if (state.client) { try { state.client.close(); } catch (e) {} }
    const rx = new GX.DemoReceiver({ latency: 70 });
    state.client = await GX.GXClient.connect({
      write: (b) => rx.write(b),
      onData: (cb) => rx.setOnData(cb),
      close: () => rx.close()
    });
    state.client.onNotification = (type) => { if (type === 2001) refreshCurrent(); };
    setMode('demo', state.client.login);
    await refreshCurrent();
  }

  async function connectNative(ip, port) {
    const bridge = nativeBridge();
    if (!bridge) {
      toast(t('conn.nativeOnly'), 3200);
      return;
    }
    if (state.connecting) return;
    state.connecting = true;
    try {
      if (state.client) { try { state.client.close(); } catch (e) {} state.client = null; }
      await bridge.connect(ip, Number(port) || 20000);
      state.client = await GX.GXClient.connect(NativeTransport());
      state.client.onNotification = (type) => { if (type === 2001) refreshCurrent(); };
      state.channels = [];
      state.current = null;
      renderChannels();
      setMode('native', state.client.login);
      toast(t('set.connected'));
      await refreshCurrent();          // one request only; the channel list waits for its tab
    } catch (e) {
      setMode('offline');
      toast(msg.cannotReach(), 3200);
    } finally {
      state.connecting = false;
    }
  }

  /* ---------------- remote ---------------- */
  async function refreshCurrent() {
    if (!state.client) return;
    try {
      const next = await state.client.current();
      const prev = state.current;
      state.current = next;
      if (!state.recallBusy && prev && next && prev.id && next.id && prev.id !== next.id) {
        state.prevChannel = prev;
      }
      renderRemoteStatus();
      renderSignal();
    } catch (e) { if (e && e.isIo) markDead(); }
  }

  function renderRemoteStatus() {
    const c = state.current;
    $('#nowName').textContent = c && c.name ? c.name : '—';
    $('#nowMeta').innerHTML = c
      ? (c.number ? '<bdi>#' + c.number + '</bdi>' : '') +
        (c.satellite ? ' · <bdi>' + escapeHtml(c.satellite) + '</bdi>' : '') +
        (c.radio ? ' · ' + t('ch.radio') : '')
      : (state.mode === 'demo' ? t('conn.demo') : t('conn.offline'));
    $('#miniSig').textContent = c && c.signal !== undefined ? c.signal + '%' : '—';
    $('#miniQual').textContent = c && c.quality !== undefined ? c.quality + '%' : '—';
  }

  function markDead() {
    if (state.client) state.client.dead = true;
    renderConn();
  }

  const msg = {
    reconnecting: () => (LANG === 'ar' ? 'أعد الاتصال بالرسيفر…' : 'Reconnecting to the receiver...'),
    cannotReach: () => (LANG === 'ar' ? 'مش قادر أوصل للرسيفر. اتأكد إنه على نفس الشبكة.' : 'Cannot reach the receiver. Check it is on the same network.'),
    menuOpen: () => (LANG === 'ar' ? 'الرسيفر فاتح منيو، اقفل المنيو الأول' : 'The receiver has a menu open'),
    failed: () => (LANG === 'ar' ? 'الرسيفر ما ردّش. جرّب تاني.' : 'The receiver did not answer. Try again.')
  };

  /* Re-open the socket and log in again. Used when the receiver drops an idle connection. */
  async function reconnectReceiver() {
    const bridge = nativeBridge();
    if (!bridge || !store.ip) return false;
    try {
      if (state.client) { try { state.client.close(); } catch (e) {} state.client = null; }
      await bridge.connect(store.ip, store.port);
      const client = await GX.GXClient.connect(NativeTransport());
      client.onNotification = (type) => { if (type === 2001) refreshCurrent(); };
      state.client = client;
      setMode('native', client.login);
      return true;
    } catch (e) {
      setMode('offline');
      return false;
    }
  }

  /* One command, with a single transparent reconnect+retry if the socket died. */
  async function withReceiver(fn) {
    if (!state.client || state.client.dead) {
      toast(msg.reconnecting(), 1500);
      if (!(await reconnectReceiver())) { toast(msg.cannotReach(), 3000); return { ok: false, io: true }; }
    }
    try {
      return { ok: true, value: await fn(state.client) };
    } catch (e) {
      if (!e || !e.isIo) throw e;
      toast(msg.reconnecting(), 1500);
      if (!(await reconnectReceiver())) { toast(msg.cannotReach(), 3000); return { ok: false, io: true }; }
      try {
        return { ok: true, value: await fn(state.client) };   // exactly one retry
      } catch (e2) {
        if (e2 && e2.isIo) toast(msg.cannotReach(), 3000);
        else toast(msg.failed());
        return { ok: false, io: !!(e2 && e2.isIo) };
      }
    }
  }

  async function pressKey(name) {
    if (name === 'recall') return pressRecall();
    if (!state.client) { toast(t('conn.offline')); return; }
    /* After a pause the socket may be half-open: probe first, and treat a silent
       probe as a dead connection so the reconnect happens before the key. */
    const idle = state.client.lastOk && (Date.now() - state.client.lastOk > 15000);
    if (idle) {
      await withReceiver(async (c) => {
        try { await c.ping(2500); }
        catch (e) { c.dead = true; throw new GX.GXError(0, 26, 'io'); }
      });
      if (!state.client || state.client.dead) { toast(msg.cannotReach(), 3000); return; }
    }
    try {
      const r = await withReceiver((c) => c.key(name));
      if (r.ok && ['chup', 'chdown', 'up', 'down', 'ok'].includes(name)) setTimeout(refreshCurrent, 260);
    } catch (e) {
      toast(e && e.isMenuOpen ? msg.menuOpen() : msg.failed());
    }
  }

  /* «آخر قناة»: ask the receiver first (code 29, the documented Recall). If the
     channel has not moved after 1.5s, fall back to tuning the channel this app
     saw last, so the button works even on a box that ignores 29. Which path ran
     is counted and shown in Settings, so we learn what his box actually does. */
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  function bumpRecall(kind) {
    store.recallStats = store.recallStats || { rx: 0, app: 0, fail: 0 };
    store.recallStats[kind] = (store.recallStats[kind] || 0) + 1;
    save();
    renderRecallStat();
  }
  function renderRecallStat() {
    const el = $('#recallStat');
    if (!el) return;
    const s = store.recallStats || { rx: 0, app: 0, fail: 0 };
    el.textContent = LANG === 'ar'
      ? 'الرسيفر ' + (s.rx || 0) + ' · التطبيق ' + (s.app || 0) + ' · فشل ' + (s.fail || 0)
      : 'receiver ' + (s.rx || 0) + ' · app ' + (s.app || 0) + ' · failed ' + (s.fail || 0);
  }
  async function pressRecall() {
    if (!state.client) { toast(t('conn.offline')); return; }
    const before = state.current;
    const sent = await withReceiver((c) => c.key('recall'));
    if (!sent.ok) { toast(msg.failed()); return; }
    state.recallBusy = true;
    await sleep(1500);
    let after = null;
    try { after = await state.client.current(); } catch (e) { after = null; }
    state.recallBusy = false;
    if (before && after && before.id && after.id && before.id !== after.id) {
      state.prevChannel = before;
      state.current = after;
      renderRemoteStatus();
      renderSignal();
      bumpRecall('rx');
      return;                                    // the receiver did it
    }
    const prev = state.prevChannel;
    if (prev && prev.id && (!after || prev.id !== after.id)) {
      try {
        await withReceiver((c) => c.tune(prev));
        state.current = prev;
        renderRemoteStatus();
        renderSignal();
        bumpRecall('app');
        toast(t('recall.inApp'), 2600);
        setTimeout(refreshCurrent, 400);
        return;
      } catch (e) {
        bumpRecall('fail');
        toast(msg.failed());
        return;
      }
    }
    bumpRecall('fail');
    toast(t('recall.none'), 2400);
  }

  /* ---------------- channels ---------------- */
  async function refreshChannels() {
    if (!state.client) return;
    if (state.busy) return;
    state.busy = true;
    $('#chCount').textContent = '…';
    const bar = $('#chProgress');
    const fill = $('#chProgressFill');
    const label = $('#chProgressText');
    let total = 0;
    const paint = (n) => {
      $('#chCount').textContent = String(n);
      if (label) label.textContent = (LANG === 'ar' ? 'بيقرأ قنوات الرسيفر… ' : 'Reading receiver channels... ') + n + (total ? ' / ' + total : '');
      if (fill && total) fill.style.width = Math.min(100, Math.round((n / total) * 100)) + '%';
    };
    if (bar) { bar.hidden = false; if (fill) fill.style.width = '4%'; paint(0); }
    const listBox = $('#chList'); if (listBox) listBox.innerHTML = '';
    try {
      try {
        const info = await withReceiver((cl) => cl.info());
        if (info.ok && info.value) total = parseInt(info.value.ChannelNum, 10) || 0;
      } catch (e) { /* progress without a total is fine */ }
      const r = await withReceiver((cl) => cl.channelList((n) => {
        paint(n);
        if (n % 400 === 0 && state.channels.length) { renderChannels(); }   // show what has arrived
      }));
      if (r.ok && Array.isArray(r.value)) { state.channels = r.value; renderChannels(); }
      else if (!r.ok && !r.io) toast(msg.failed());
    } catch (e) {
      toast(msg.failed());
    } finally {
      state.busy = false;
      if (bar) bar.hidden = true;
    }
  }

  function visibleChannels() {
    const q = state.chQuery.trim().toLowerCase();
    return state.channels.filter((c) => {
      if (state.chFilter === 'tv' && c.radio) return false;
      if (state.chFilter === 'radio' && !c.radio) return false;
      if (state.chFilter === 'fav' && !store.favorites.includes(c.id)) return false;
      if (q && !(c.name.toLowerCase().includes(q) || String(c.number) === q)) return false;
      return true;
    });
  }

  function renderChannels() {
    const box = $('#chList');
    if (!box) return;
    const list = visibleChannels();
    $('#chCount').textContent = String(list.length);
    if (!list.length) {
      const empty = state.channels.length ? t('iptv.empty')
        : (state.mode === 'native' ? t('ch.emptyConnected') : t('ch.empty'));
      box.innerHTML = state.busy ? '' : '<div class="empty">' + empty + '</div>';
      return;
    }
    const curId = state.current ? state.current.id : null;
    const frag = document.createDocumentFragment();
    list.slice(0, 400).forEach((c) => {
      const row = document.createElement('div');
      row.className = 'chan-item' + (c.id === curId ? ' on' : '');
      const locked = store.lockedChannels.includes(c.id);
      row.innerHTML =
        '<div class="chan-num">' + (c.number || '') + '</div>' +
        '<div class="chan-name">' + escapeHtml(c.name) +
          '<div class="chan-sub">' + (c.satellite ? '<bdi>' + escapeHtml(c.satellite) + '</bdi>' : '') +
          (c.frequency ? ' · <bdi>' + (c.frequency / 1000).toFixed(0) + ' MHz</bdi>' : '') + '</div>' +
        '</div>' +
        (c.hd ? '<span class="badge hd">HD</span>' : '') +
        (c.radio ? '<span class="badge">' + t('ch.radio') + '</span>' : '') +
        '<button class="lock' + (locked ? ' on' : '') + '" data-lock="' + c.id + '">' + icon(locked ? 'i-lock' : 'i-unlock') + '</button>';
      row.addEventListener('click', (ev) => {
        if (ev.target.closest('[data-lock]')) return;
        tuneChannel(c);
      });
      row.querySelector('[data-lock]').addEventListener('click', (ev) => {
        ev.stopPropagation();
        toggleChannelLock(c);
      });
      frag.appendChild(row);
    });
    box.innerHTML = '';
    box.appendChild(frag);
  }

  async function tuneChannel(c) {
    if (store.lockedChannels.includes(c.id)) {
      const ok = await askPin(t('ch.locked'));
      if (!ok) return;
    }
    if (!state.client) { toast(t('conn.offline')); return; }
    try {
      const r = await withReceiver((cl) => cl.tune(c));
      if (!r.ok) return;
      state.current = c;
      renderChannels();
      renderRemoteStatus();
      renderSignal();
      toast(t('ch.tuned') + ' ' + c.name);
      setTimeout(refreshCurrent, 250);
    } catch (e) {
      toast(e && e.isMenuOpen ? msg.menuOpen() : msg.failed());
    }
  }

  async function toggleChannelLock(c) {
    const idx = store.lockedChannels.indexOf(c.id);
    if (idx >= 0) {
      const ok = await askPin(t('pin.unlockChan'));
      if (!ok) return;
      store.lockedChannels.splice(idx, 1);
      toast(t('pin.unlocked'));
    } else {
      if (!store.pinHash) { toast(t('pin.noPin')); openPinSetup(); return; }
      store.lockedChannels.push(c.id);
      toast(t('pin.locked'));
    }
    save();
    renderChannels();
  }

  /* ---------------- signal ---------------- */
  function refreshSignal() {
    if (state.client) refreshCurrent();
    renderSignal();
  }

  function renderSignal() {
    const c = state.current;
    const sig = c && c.signal !== undefined ? c.signal : null;
    const qual = c && c.quality !== undefined ? c.quality : null;
    $('#sigChan').textContent = c ? c.name : '—';
    $('#sigMeta').innerHTML = c ? ('<bdi>#' + (c.number || '') + '</bdi>' + (c.satellite ? ' · <bdi>' + escapeHtml(c.satellite) + '</bdi>' : '')) : '—';
    $('#sigSignalVal').textContent = sig === null ? '—' : sig + '%';
    $('#sigQualityVal').textContent = qual === null ? '—' : qual + '%';
    $('#sigSignalBar').style.width = (sig || 0) + '%';
    $('#sigQualityBar').style.width = (qual || 0) + '%';
    $('#sigSat').textContent = c && c.satellite ? c.satellite : '—';
    $('#sigFreq').textContent = c && c.frequency ? (c.frequency / 1000).toFixed(0) + ' MHz' : '—';
    $('#sigPol').textContent = c && c.polarization ? c.polarization : '—';
    $('#sigSR').textContent = c && c.symbolRate ? c.symbolRate : '—';
    $('#sigNum').textContent = c && c.number ? c.number : '—';
    $('#sigNote').textContent = (sig === null && qual === null) ? t('signal.noSignal')
      : (state.mode === 'demo' ? t('signal.demoNote') : '');
  }

  /* ---------------- IPTV ---------------- */
  async function loadIptv() {
    if (state.iptv) return state.iptv;
    const res = await fetch('iptv.json');
    state.iptv = await res.json();
    return state.iptv;
  }

  function allGroups() {
    const groups = (state.iptv ? state.iptv.groups.slice() : []);
    store.lists.forEach((l) => groups.push({ id: l.id, ar: l.name, en: l.name, channels: l.channels, custom: true }));
    return groups;
  }

  async function renderIptv() {
    const chips = $('#iptvGroups');
    if (!chips) return;
    let groups = [];
    try { await loadIptv(); groups = allGroups(); } catch (e) { groups = allGroups(); }
    if (!state.iptvGroup && groups.length) state.iptvGroup = groups[0].id;
    chips.innerHTML = '';
    groups.forEach((g) => {
      const b = document.createElement('button');
      b.className = 'chip' + (state.iptvGroup === g.id ? ' on' : '');
      const locked = store.lockedGroups.includes(g.id);
      b.innerHTML = escapeHtml(LANG === 'ar' ? g.ar : g.en) + (locked ? ' ' + icon('i-lock') : '');
      b.addEventListener('click', async () => {
        if (store.lockedGroups.includes(g.id)) {
          const ok = await askPin(t('ch.locked'));
          if (!ok) return;
        }
        state.iptvGroup = g.id;
        renderIptv();
      });
      chips.appendChild(b);
    });

    const q = state.iptvQuery.trim().toLowerCase();
    const group = groups.find((g) => g.id === state.iptvGroup) || groups[0];
    let items = [];
    if (q) {
      groups.forEach((g) => {
        if (store.lockedGroups.includes(g.id)) return;
        g.channels.forEach((c) => {
          const n = (c.ar || c.name || '').toLowerCase();
          if (n.includes(q) || (c.name || '').toLowerCase().includes(q)) items.push(Object.assign({ group: g.id }, c));
        });
      });
    } else if (group) {
      items = group.channels.map((c) => Object.assign({ group: group.id }, c));
    }
    $('#iptvCount').textContent = String(items.length);

    const list = $('#iptvList');
    list.innerHTML = '';
    if (!items.length) { list.innerHTML = '<div class="empty">' + t('iptv.empty') + '</div>'; return; }
    const frag = document.createDocumentFragment();
    items.slice(0, 300).forEach((c) => {
      const row = document.createElement('div');
      row.className = 'iptv-item';
      const locked = store.lockedGroups.includes(c.group);
      row.innerHTML =
        (c.logo ? '<img class="iptv-logo" loading="lazy" src="' + escapeAttr(c.logo) + '" onerror="this.style.visibility=\'hidden\'">' : '<div class="iptv-logo"></div>') +
        '<div class="iptv-name">' + escapeHtml(c.ar || c.name || '') +
          '<div class="chan-sub">' + escapeHtml(c.ar ? c.name : '') + '</div></div>' +
        '<button class="play-btn">' + icon('i-play') + '</button>';
      row.addEventListener('click', async () => {
        if (store.lockedGroups.includes(c.group)) {
          const ok = await askPin(t('ch.locked'));
          if (!ok) return;
        }
        playStream(c.url, c.ar || c.name);
      });
      frag.appendChild(row);
    });
    list.appendChild(frag);
  }

  function playStream(url, title) {
    $('#playerOverlay').hidden = false;
    $('#playerTitle').textContent = title || '';
    $('#playerStatus').textContent = t('iptv.playing');
    const video = $('#playerVideo');
    if (state.hls) { state.hls.destroy(); state.hls = null; }
    video.removeAttribute('src');
    video.load();

    const fail = (msg) => { $('#playerStatus').textContent = msg || t('iptv.error'); };

    if (/\.m3u8(\?|$)/i.test(url)) {
      if (window.Hls && window.Hls.isSupported()) {
        const hls = new window.Hls({ enableWorker: true, lowLatencyMode: false, maxBufferLength: 20 });
        state.hls = hls;
        hls.loadSource(url);
        hls.attachMedia(video);
        hls.on(window.Hls.Events.MANIFEST_PARSED, () => {
          $('#playerStatus').textContent = '';
          video.play().catch(() => {});
        });
        hls.on(window.Hls.Events.ERROR, (_e, data) => {
          if (!data.fatal) return;
          if (data.type === 'networkError') fail(t('iptv.cors'));
          else fail(t('iptv.error'));
        });
      } else {
        video.src = url;
        video.play().catch(() => {});
        video.onerror = () => fail(t('iptv.error'));
      }
    } else {
      video.src = url;
      video.play().then(() => { $('#playerStatus').textContent = ''; }).catch(() => {});
      video.onerror = () => fail(t('iptv.error'));
    }
  }

  function closePlayer() {
    $('#playerOverlay').hidden = true;
    const video = $('#playerVideo');
    if (state.hls) { state.hls.destroy(); state.hls = null; }
    video.pause();
    video.removeAttribute('src');
    video.load();
    $('#playerStatus').textContent = '';
  }

  /* ---------------- sheets / PIN ---------------- */
  function openSheet(title, buildBody) {
    $('#sheetTitle').textContent = title;
    const body = $('#sheetBody');
    body.innerHTML = '';
    buildBody(body);
    $('#sheetOverlay').hidden = false;
  }
  function closeSheet() { $('#sheetOverlay').hidden = true; }

  function askPin(title) {
    return new Promise((resolve) => {
      if (!store.pinHash) { resolve(true); return; }
      let value = '';
      openSheet(title || t('pin.title'), (body) => {
        const dots = document.createElement('div');
        dots.className = 'pin-dots';
        const pad = document.createElement('div');
        pad.className = 'pin-pad';
        const paint = () => {
          dots.innerHTML = '';
          for (let i = 0; i < 4; i++) {
            const d = document.createElement('div');
            d.className = 'pin-dot' + (i < value.length ? ' on' : '');
            dots.appendChild(d);
          }
        };
        const check = async () => {
          const h = await sha256('gx:' + value);
          if (h === store.pinHash) { closeSheet(); resolve(true); }
          else { toast(t('pin.wrong')); value = ''; paint(); }
        };
        ['1','2','3','4','5','6','7','8','9','⌫','0','✓'].forEach((k) => {
          const b = document.createElement('button');
          b.className = 'pin-key';
          b.textContent = k;
          b.addEventListener('click', () => {
            if (k === '⌫') value = value.slice(0, -1);
            else if (k === '✓') { check(); return; }
            else if (value.length < 4) value += k;
            paint();
            if (value.length === 4) check();
          });
          pad.appendChild(b);
        });
        body.appendChild(dots); body.appendChild(pad);
        paint();
      });
      askPin._cancel = () => resolve(false);
    });
  }

  function openPinSetup() {
    openSheet(t('pin.setTitle'), (body) => {
      const first = document.createElement('input');
      first.className = 'search';
      first.type = 'tel';
      first.inputMode = 'numeric';
      first.maxLength = 4;
      first.placeholder = t('pin.setTitle');
      const second = document.createElement('input');
      second.className = 'search';
      second.type = 'tel';
      second.inputMode = 'numeric';
      second.maxLength = 4;
      second.placeholder = t('pin.confirm');
      const btn = document.createElement('button');
      btn.className = 'btn primary';
      btn.textContent = t('common.save');
      btn.addEventListener('click', async () => {
        if (!/^\d{4}$/.test(first.value)) { toast(t('pin.setTitle')); return; }
        if (first.value !== second.value) { toast(t('pin.mismatch')); return; }
        store.pinHash = await sha256('gx:' + first.value);
        save();
        closeSheet();
        toast(t('pin.saved'));
        renderSettings();
      });
      body.appendChild(first); body.appendChild(second); body.appendChild(btn);
    });
  }

  /* ---------------- import ---------------- */
  function parseM3U(text) {
    const out = [];
    const lines = text.split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (!line.startsWith('#EXTINF')) continue;
      const attrs = {};
      line.replace(/([\w-]+)="([^"]*)"/g, (m, k, v) => { attrs[k] = v; });
      const name = (line.split(',').slice(1).join(',') || '').trim();
      let url = '';
      for (let j = i + 1; j < lines.length; j++) {
        const l = lines[j].trim();
        if (!l || l.startsWith('#')) continue;
        url = l; i = j; break;
      }
      if (!url) continue;
      out.push({ name: name, ar: null, url: url, logo: attrs['tvg-logo'] || '' });
    }
    return out;
  }

  function openImport() {
    openSheet(t('iptv.importTitle'), (body) => {
      const name = document.createElement('input');
      name.className = 'search';
      name.placeholder = t('iptv.listName');
      const url = document.createElement('input');
      url.className = 'search';
      url.placeholder = 'https://example.com/list.m3u';
      const file = document.createElement('input');
      file.type = 'file';
      file.accept = '.m3u,.m3u8,.txt';
      file.className = 'search';
      const lockRow = document.createElement('label');
      lockRow.className = 'list-row';
      lockRow.innerHTML = '<input type="checkbox" id="lockChk"><span class="grow">' + t('iptv.lockList') + '</span>';
      const btn = document.createElement('button');
      btn.className = 'btn primary';
      btn.textContent = t('iptv.import');
      btn.addEventListener('click', async () => {
        let text = '';
        try {
          if (file.files && file.files[0]) {
            text = await file.files[0].text();
          } else if (url.value.trim()) {
            const r = await fetch(url.value.trim());
            text = await r.text();
          }
        } catch (e) {
          toast(t('iptv.badList')); return;
        }
        const channels = parseM3U(text);
        if (!channels.length) { toast(t('iptv.badList')); return; }
        const listName = name.value.trim() || ('قائمة ' + (store.lists.length + 1));
        const id = 'own-' + Date.now();
        store.lists.push({ id: id, name: listName, locked: $('#lockChk').checked, channels: channels });
        if ($('#lockChk').checked) {
          if (!store.pinHash) { toast(t('pin.noPin')); }
          else store.lockedGroups.push(id);
        }
        save();
        state.iptvGroup = id;
        closeSheet();
        toast(t('iptv.imported') + ' (' + channels.length + ')');
        renderIptv();
        renderSettings();
      });
      body.appendChild(name); body.appendChild(url); body.appendChild(file);
      body.appendChild(lockRow); body.appendChild(btn);
    });
  }

  /* ---------------- settings ---------------- */
  function renderSettings() {
    renderRecallStat();
    const box = $('#listsBox');
    if (!box) return;
    $('#inpIp').value = store.ip || '';
    $('#inpPort').value = store.port || 20000;
    box.innerHTML = '';
    if (!store.lists.length) {
      box.innerHTML = '<div class="hint">' + t('set.noLists') + '</div>';
    } else {
      store.lists.forEach((l) => {
        const row = document.createElement('div');
        row.className = 'list-row';
        const locked = store.lockedGroups.includes(l.id);
        row.innerHTML = '<span class="grow">' + escapeHtml(l.name) + ' · ' + l.channels.length + (locked ? ' ' + icon('i-lock') : '') + '</span>';
        const lockBtn = document.createElement('button');
        lockBtn.className = 'tiny-btn';
        lockBtn.innerHTML = icon(locked ? 'i-unlock' : 'i-lock');
        lockBtn.addEventListener('click', async () => {
          if (locked) {
            const ok = await askPin(t('pin.unlockChan'));
            if (!ok) return;
            store.lockedGroups = store.lockedGroups.filter((x) => x !== l.id);
          } else {
            if (!store.pinHash) { toast(t('pin.noPin')); return; }
            store.lockedGroups.push(l.id);
          }
          save(); renderSettings(); renderIptv();
        });
        const del = document.createElement('button');
        del.className = 'tiny-btn';
        del.innerHTML = icon('i-trash');
        del.addEventListener('click', () => {
          store.lists = store.lists.filter((x) => x.id !== l.id);
          store.lockedGroups = store.lockedGroups.filter((x) => x !== l.id);
          save(); renderSettings(); renderIptv();
        });
        row.appendChild(lockBtn); row.appendChild(del);
        box.appendChild(row);
      });
    }
    $('#appVersion').textContent = APP_VER;
    $('#setConnNote').textContent = nativeBridge() ? '' : t('conn.needApp');
  }

  function icon(name, cls) {
    return '<svg class="ic ' + (cls || '') + '"><use href="#' + name + '"/></svg>';
  }

  function escapeHtml(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  const escapeAttr = escapeHtml;

  /* ---------------- native shell: back button, exit, updates ---------------- */
  const screenStack = [];

  function setupNative() {
    if (!nativeBridge()) return;

    /* Android back: step back one screen; on the home screen a double press exits. */
    let exitArmed = 0;
    window.__showExitHint = () => {
      exitArmed = Date.now();
      toast(LANG === 'ar' ? 'اضغط خروج مرة أخرى للخروج' : 'Press back again to exit', 1600);
    };
    window.__androidBack = () => {
      if (state.screen !== 'remote') { go('remote'); return 'true'; }
      if ($('#playerOverlay') && !$('#playerOverlay').hidden) { closePlayer(); return 'true'; }
      if ($('#sheetOverlay') && !$('#sheetOverlay').hidden) { closeSheet(); return 'true'; }
      if (Date.now() - exitArmed < 2000) {
        const b = nativeBridge();
        if (b) b.exitApp();
        return 'true';
      }
      window.__showExitHint();
      return 'true';
    };

    checkUpdate();
  }

  async function checkUpdate() {
    const b = nativeBridge();
    if (!b) return;
    try {
      const res = await fetch(UPDATE_URL + '?t=' + Date.now(), { cache: 'no-store' });
      const info = await res.json();
      if (!info || !info.version) return;
      if (cmpVersion(info.version, b.version()) > 0) showUpdateBar(info);
    } catch (e) { /* offline: nothing to do */ }
  }

  function cmpVersion(a, b) {
    const pa = String(a).split('.').map((n) => parseInt(n, 10) || 0);
    const pb = String(b).split('.').map((n) => parseInt(n, 10) || 0);
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const x = pa[i] || 0, y = pb[i] || 0;
      if (x > y) return 1;
      if (x < y) return -1;
    }
    return 0;
  }

  function showUpdateBar(info) {
    if ($('#updateBar')) return;
    const bar = document.createElement('div');
    bar.id = 'updateBar';
    bar.className = 'update-bar';
    bar.innerHTML = '<span>' + (LANG === 'ar' ? 'تحديث جديد ' + info.version + ' — بياناتك هتفضل زي ما هي' : 'Update ' + info.version + ' available') + '</span>';
    const btn = document.createElement('button');
    btn.className = 'btn primary';
    btn.textContent = LANG === 'ar' ? 'تحديث' : 'Update';
    btn.addEventListener('click', () => {
      const b = nativeBridge();
      if (b && info.apk) b.installUpdate(info.apk.startsWith('http') ? info.apk : 'https://mmayah.github.io/salesflow/gx/' + info.apk);
    });
    bar.appendChild(btn);
    $('#main').prepend(bar);
  }

  function renderBrand() {
    const box = $('#screen-settings');
    if (!box || $('#brandCard')) return;
    const card = document.createElement('div');
    card.className = 'card';
    card.id = 'brandCard';
    card.innerHTML =
      '<div class="brand-line">' +
        '<div class="brand-mark">GAMA<span>SOLUTIONS</span></div>' +
        '<div class="brand-meta">' + (LANG === 'ar' ? 'المطور' : 'Developer') + '<bdi dir="ltr">01023909945</bdi></div>' +
      '</div>' +
      '<p class="hint">' + (LANG === 'ar'
        ? 'تطبيق مجاني بالكامل، بدون إعلانات وبدون أي خدمة مدفوعة.'
        : 'Completely free. No ads, no paid service.') + '</p>';
    box.appendChild(card);
  }

  /* ---------------- wiring ---------------- */
  function init() {
    window.__gxState = state;   // diagnostics hook (tests and field debugging)
    applyTheme();
    applyLang();

    $('#btnTheme').addEventListener('click', () => { store.theme = store.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); });
    $('#btnLang').addEventListener('click', () => { store.lang = store.lang === 'ar' ? 'en' : 'ar'; save(); applyLang(); });
    $('#btnTheme2').addEventListener('click', () => { store.theme = store.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); });
    $('#btnLang2').addEventListener('click', () => { store.lang = store.lang === 'ar' ? 'en' : 'ar'; save(); applyLang(); });

    $$('.nav-btn').forEach((b) => b.addEventListener('click', () => go(b.dataset.go)));
    $('#btnQuickConnect').addEventListener('click', () => go('settings'));

    $$('[data-key]').forEach((b) => b.addEventListener('click', () => pressKey(b.dataset.key)));

    const keypad = $('#keypad');
    ['1','2','3','4','5','6','7','8','9','fav','0','recall'].forEach((k) => {
      const b = document.createElement('button');
      b.className = 'rkey';
      b.dataset.key = k;
      b.innerHTML = /^\d$/.test(k) ? k : icon(k === 'fav' ? 'i-star' : 'i-recall');
      b.addEventListener('click', () => pressKey(k));
      keypad.appendChild(b);
    });

    $('#chSearch').addEventListener('input', (e) => { state.chQuery = e.target.value; renderChannels(); });
    $$('#chFilters .chip').forEach((c) => c.addEventListener('click', () => {
      state.chFilter = c.dataset.filter;
      $$('#chFilters .chip').forEach((x) => x.classList.toggle('on', x === c));
      renderChannels();
    }));
    $('#btnRefreshCh').addEventListener('click', refreshChannels);
    $('#btnSignalRefresh').addEventListener('click', refreshSignal);

    $('#iptvSearch').addEventListener('input', (e) => { state.iptvQuery = e.target.value; renderIptv(); });
    $('#btnImport').addEventListener('click', openImport);

    $('#btnConnect').addEventListener('click', () => {
      store.ip = $('#inpIp').value.trim();
      store.port = Number($('#inpPort').value) || 20000;
      save();
      if (!store.ip) { toast(t('set.ip')); return; }
      connectNative(store.ip, store.port);
    });
    $('#btnDemo').addEventListener('click', () => { connectDemo(); toast(t('conn.demo')); });
    $('#btnDiscover').addEventListener('click', async () => {
      const bridge = nativeBridge();
      if (!bridge || !bridge.discover) { toast(t('set.discoverNote'), 2600); return; }
      try {
        const found = await bridge.discover();
        if (!found || !found.length) { toast(t('conn.offline')); return; }
        $('#inpIp').value = found[0].ip;
        store.ip = found[0].ip; save();
        toast(found[0].model + ' · ' + found[0].ip);
      } catch (e) { toast(e.message || String(e)); }
    });
    $('#btnSetPin').addEventListener('click', openPinSetup);
    $('#btnClearPin').addEventListener('click', () => {
      store.pinHash = ''; store.lockedChannels = []; store.lockedGroups = [];
      save(); toast(t('pin.cleared')); renderSettings(); renderChannels(); renderIptv();
    });

    $('#btnPlayerClose').addEventListener('click', closePlayer);
    $('#btnSheetClose').addEventListener('click', () => { if (askPin._cancel) askPin._cancel(); closeSheet(); });
    $('#sheetOverlay').addEventListener('click', (e) => { if (e.target.id === 'sheetOverlay') { if (askPin._cancel) askPin._cancel(); closeSheet(); } });

    // connect on load: demo mode (real receiver only in the Android build)
    connectDemo().then(() => { if (nativeBridge() && store.ip) connectNative(store.ip, store.port); });

    renderIptv().catch(() => {});
    setupNative();
    renderBrand();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
