/* ============================================================
   G-MScreen / MScreen protocol codec + client
   Wire format documented in docs/PROTOCOL.md of jorgediez/ha-viark
   (reverse engineered from the official app + a PC client, verified
   on real hardware). See README of this app for sources.
   ============================================================ */
(function (root) {
  'use strict';

  const P = {
    CONTROL_PORT: 20000,
    DISCOVERY_PORT: 25860,
    LOGIN_LEN: 108,
    LOGIN_MAGIC: '39WwijOog54a',
    XOR: 0x5b,
    ACK_MAGIC: 'GCDH',
    ACK_LEN: 16,
    KEEPALIVE_MS: 10000,
    CHANNEL_PAGE: 100,
    REQ: {
      CHANNEL_LIST: 0, PLAYING: 3, STB_INFO: 15, MUTE: 19, SAT_LIST: 22,
      KEEPALIVE: 26, LOGIN: 998, SWITCH: 1000, STREAM_URL: 1009,
      STOP_STREAM: 1012, SEND_KEY: 1040, POWER: 1041, MERGED_STATE: 14
    },
    STATUS: {
      0: 'ok', 1: 'failed', 2: 'format error', 3: 'out of memory', 5: 'timeout',
      9: 'wrong password', 16: 'channel is being recorded', 17: 'receiver is showing a menu'
    },
    /* Key codes both reverse-engineering sources agree on, plus the ones
       confirmed by pressing them on a real receiver. */
    KEYS: {
      up: 1, down: 2, left: 3, right: 4, ok: 5, menu: 6, exit: 7,
      red: 8, green: 9, yellow: 10, blue: 11,
      '0': 12, '1': 13, '2': 14, '3': 15, '4': 16, '5': 17, '6': 18, '7': 19, '8': 20, '9': 21,
      tvradio: 22, mute: 23, resol: 24, timer: 26, recall: 29, sat: 30, sub: 31, epg: 32,
      /* 35/36 are Volume +/- in the documented table, but on the user's Qmax
         MINI FTA (software 3.55.14498) 35 lowers and 36 raises - verified by his
         own presses on 30 Dec. His box is the authority for his box, so the
         buttons are swapped here to match it. */
      fav: 33, teletext: 34, volup: 36, voldown: 35, pageup: 37, pagedown: 38, find: 39,
      power: 42, usb: 43, f1: 44, f2: 45, audio: 54, freeze: 55, info: 57, rec: 58,
      rewind: 59, ff: 60, play: 61, stop: 62, pause: 63, prev: 64, next: 65,
      chup: 69, chdown: 70
    }
  };

  /* ---------- framing ---------- */
  function frame(body) {
    const bytes = typeof body === 'string' ? new TextEncoder().encode(body) : body;
    const head = new TextEncoder().encode('Start' + String(bytes.length).padStart(7, '0') + 'End');
    const out = new Uint8Array(head.length + bytes.length);
    out.set(head, 0); out.set(bytes, head.length);
    return out;
  }

  /* compact JSON: the receiver silently rejects spaced JSON */
  function jsonBody(obj) { return JSON.stringify(obj); }

  function parseLoginBlock(block) {
    if (block.length !== P.LOGIN_LEN) throw new Error('login block must be 108 bytes, got ' + block.length);
    const plain = new Uint8Array(P.LOGIN_LEN);
    for (let i = 0; i < P.LOGIN_LEN; i++) plain[i] = block[P.LOGIN_LEN - 1 - i] ^ P.XOR;
    let magic = '';
    for (let i = 0; i < 12; i++) magic += String.fromCharCode(plain[i]);
    if (magic !== P.LOGIN_MAGIC) throw new Error('not a G-MScreen receiver (magic mismatch)');
    const be24 = (o) => (plain[o] << 16) | (plain[o + 1] << 8) | plain[o + 2];
    let model = '';
    for (let i = 20; i < 52; i++) { const c = plain[i]; if (!c) break; model += String.fromCharCode(c); }
    const flags = plain[84];
    return {
      serial: String(be24(12)).padStart(6, '0') + String(be24(15)).padStart(6, '0'),
      model: model.replace(/[\x00-\x1f]/g, '').trim(),
      ip: [plain[71], plain[70], plain[69], plain[68]].join('.'),
      platformId: plain[72],
      swVersion: (plain[73] << 8) | plain[74],
      customerId: plain[75],
      modelId: plain[76],
      flags: flags,
      busy: !!(flags & 0x01),
      satMenu: !!(flags & 0x04),
      sat2ip: (flags >> 3) & 0x03,
      useJson: !!(flags & 0x40)
    };
  }

  /* ---------- async inflate (browser + node) ---------- */
  async function inflate(bytes) {
    if (typeof DecompressionStream === 'function') {
      const ds = new DecompressionStream('deflate');
      const stream = new Blob([bytes]).stream().pipeThrough(ds);
      return new Uint8Array(await new Response(stream).arrayBuffer());
    }
    if (typeof require === 'function') {
      const zlib = require('zlib');
      return new Uint8Array(zlib.inflateSync(Buffer.from(bytes)));
    }
    throw new Error('no inflate available');
  }

  function decodeText(bytes) { return new TextDecoder('utf-8').decode(bytes); }

  /* ---------- request bodies ---------- */
  const REQ = {
    login: (uuid) => jsonBody({ request: '998', data: '1', uuid: uuid || '0000' }),
    loginXml: () => "<?xml version='1.0' encoding='UTF-8' standalone='yes' ?><Command request=\"998\" />",
    channelList: (from, to) => jsonBody({ request: '0', FromIndex: String(from), ToIndex: String(to) }),
    playing: () => jsonBody({ request: '3' }),
    info: () => jsonBody({ request: '15' }),
    merged: () => jsonBody({ request: '14' }),
    mute: () => jsonBody({ request: '19' }),
    satList: () => jsonBody({ request: '22' }),
    keepalive: () => jsonBody({ request: '26' }),
    tune: (programId, radio) => jsonBody({ request: '1000', array: [{ TvState: radio ? '1' : '0', ProgramId: String(programId) }] }),
    streamUrl: (programId, radio) => jsonBody({ request: '1009', array: [{ TvState: radio ? '1' : '0', ProgramId: String(programId) }] }),
    stopStream: () => jsonBody({ request: '1012' }),
    key: (code) => jsonBody({ request: '1040', array: [{ KeyValue: String(code) }] }),
    power: () => jsonBody({ request: '1041' })
  };

  /* ---------- channel record normalisation ---------- */
  function normalizeChannel(raw, index) {
    const pick = (names) => {
      for (const n of names) if (raw[n] !== undefined && raw[n] !== '') return raw[n];
      return undefined;
    };
    const clean = (v) => (typeof v === 'string' ? v.replace(/[\x00-\x1f]/g, '').trim() : v);
    const num = (v) => { const n = parseInt(v, 10); return isNaN(n) ? undefined : n; };
    const idx = num(pick(['ServiceIndex', 'Index', 'ChannelIndex']));
    return {
      id: String(pick(['ServiceID', 'ServiceId', 'ProgramId', 'Serviceid']) || ''),
      name: clean(pick(['ServiceName', 'Name', 'ChannelName']) || ''),
      index: idx === undefined ? (index === undefined ? null : index) : idx,
      number: idx === undefined ? null : idx + 1,
      radio: String(pick(['Radio', 'TvState', 'ServiceType']) || '0') === '1',
      scrambled: String(pick(['Scrambled', 'Free', 'Fta']) || '') === '1',
      hd: String(pick(['HD', 'IsHD', 'Quality']) || '').toUpperCase().includes('HD') ||
          /hd/i.test(String(pick(['ServiceName']) || '')),
      frequency: num(pick(['Frequency', 'Freq'])),
      symbolRate: num(pick(['SymbolRate', 'SR'])),
      polarization: clean(pick(['Polarization', 'Polarity'])),
      satellite: clean(pick(['Satellite', 'SatelliteName', 'SatName'])),
      signal: num(pick(['Signal', 'SignalLevel', 'SignalStrength', 'SignalQuality'])),
      quality: num(pick(['Quality', 'QualityLevel', 'SignalQuality2']))
    };
  }

  /* ============================================================
     GXClient: talks bytes to a transport.
     transport: { write(Uint8Array), onData(cb), close() }
     ============================================================ */
  class GXClient {
    static liveKeepalives = 0;   // test hook: proves timers are not leaked across reconnects

    constructor(transport) {
      this.tx = transport;
      this.buf = new Uint8Array(0);
      this.waiters = new Map();      // type -> {resolve, reject, timer}
      this.onNotification = null;    // (type) => void
      this.onClose = null;
      this.login = null;
      this.loggedIn = false;
      this.keepaliveTimer = null;
      this.queues = new Map();       // type -> promise chain (one request per type at a time)
      this.dead = false;             // socket closed or IO failed: reconnect before the next command
      this.keepaliveFails = 0;
      this.lastOk = Date.now();      // last time the receiver answered anything
      if (transport && transport.onData) transport.onData((b) => this._feed(b));
    }

    static async connect(transport) {
      const c = new GXClient(transport);
      await c.doLogin();
      return c;
    }

    _feed(bytes) {
      const add = new Uint8Array(this.buf.length + bytes.length);
      add.set(this.buf, 0); add.set(bytes, this.buf.length);
      this.buf = add;
      this._drain();
    }

    async _drain() {
      while (this.buf.length >= 4) {
        // login reply: 108 raw bytes, no header
        if (!this.loggedIn) {
          if (this.buf.length < P.LOGIN_LEN) return;
          const block = this.buf.slice(0, P.LOGIN_LEN);
          this.buf = this.buf.slice(P.LOGIN_LEN);
          this._resolveLogin(block);
          continue;
        }
        if (this.buf.length < P.ACK_LEN) return;
        let magic = '';
        for (let i = 0; i < 4; i++) magic += String.fromCharCode(this.buf[i]);
        if (magic !== P.ACK_MAGIC) { this.buf = this.buf.slice(1); continue; }
        const len = this.buf[4] | (this.buf[5] << 8) | (this.buf[6] << 16) | (this.buf[7] << 24);
        const type = this.buf[8] | (this.buf[9] << 8) | (this.buf[10] << 16) | (this.buf[11] << 24);
        const status = this.buf[12] | (this.buf[13] << 8) | (this.buf[14] << 16) | (this.buf[15] << 24);
        if (this.buf.length < P.ACK_LEN + len) return;
        const payload = this.buf.slice(P.ACK_LEN, P.ACK_LEN + len);
        this.buf = this.buf.slice(P.ACK_LEN + len);
        await this._dispatch(type, status, payload);
      }
    }

    async _dispatch(type, status, payload) {
      if (type >= 2000 && type < 3000) {
        if (this.onNotification) this.onNotification(type);
        return;
      }
      const w = this.waiters.get(type);
      if (!w) return;
      this.waiters.delete(type);
      clearTimeout(w.timer);
      this.lastOk = Date.now();
      if (status !== 0) { w.reject(new GXError(status, type)); return; }
      if (!payload.length) { w.resolve([]); return; }
      try {
        const plain = (payload[0] === 0x78 && payload[1] === 0x9c) ? await inflate(payload) : payload;
        w.resolve(parseRecords(decodeText(plain)));
      } catch (e) { w.reject(e); }
    }

    _resolveLogin(block) {
      const w = this.waiters.get(P.REQ.LOGIN);
      if (!w) return;
      this.waiters.delete(P.REQ.LOGIN);
      clearTimeout(w.timer);
      try { this.login = parseLoginBlock(block); w.resolve(this.login); }
      catch (e) { w.reject(e); }
    }

    _request(type, body, timeout) {
      const prev = this.queues.get(type) || Promise.resolve();
      const run = prev.catch(() => {}).then(() => this._send(type, body, timeout));
      this.queues.set(type, run);
      return run;
    }

    _send(type, body, timeout) {
      return new Promise((resolve, reject) => {
        if (this.waiters.has(type)) { reject(new Error('request ' + type + ' already in flight')); return; }
        const timer = setTimeout(() => {
          this.waiters.delete(type);
          reject(new GXError(5, type));
        }, timeout || 8000);
        this.waiters.set(type, { resolve, reject, timer });
        try { this.tx.write(frame(body)); }
        catch (e) {
          clearTimeout(timer);
          this.waiters.delete(type);
          this.dead = true;
          reject(new GXError(0, type, 'io'));
        }
      });
    }

    async doLogin() {
      this.loggedIn = false;
      await this._request(P.REQ.LOGIN, REQ.loginXml(), 6000);
      this.loggedIn = true;
      this._startKeepalive();
      return this.login;
    }

    _startKeepalive() {
      this._stopKeepalive();
      GXClient.liveKeepalives++;
      this.keepaliveTimer = setInterval(() => {
        if (this.dead) return;
        this._request(P.REQ.KEEPALIVE, REQ.keepalive(), 5000).then(() => { this.keepaliveFails = 0; })
          .catch(() => {
            this.keepaliveFails++;
            if (this.keepaliveFails >= 2) { this.dead = true; this._stopKeepalive(); }
          });
      }, P.KEEPALIVE_MS);
    }

    _stopKeepalive() {
      if (this.keepaliveTimer) {
        clearInterval(this.keepaliveTimer);
        this.keepaliveTimer = null;
        GXClient.liveKeepalives = Math.max(0, GXClient.liveKeepalives - 1);
      }
    }

    close() {
      this.dead = true;
      this._stopKeepalive();
      if (this.tx && this.tx.close) this.tx.close();
      if (this.onClose) this.onClose();
    }

    /* ---- high level ---- */
    async info() {
      let recs;
      try { recs = await this._request(P.REQ.MERGED_STATE, REQ.merged(), 6000); }
      catch (e) { recs = await this._request(P.REQ.STB_INFO, REQ.info(), 6000); }
      return recs && recs[0] ? recs[0] : {};
    }
    async current() {
      const recs = await this._request(P.REQ.PLAYING, REQ.playing(), 6000);
      const raw = (recs && recs[0]) || {};
      return normalizeChannel(raw);
    }
    async muteState() {
      const recs = await this._request(P.REQ.MUTE, REQ.mute(), 6000);
      const raw = (recs && recs[0]) || {};
      return String(raw.Data || raw.data || '0') === '1';
    }
    async channelList(onProgress) {
      const all = [];
      let from = 0;
      for (let guard = 0; guard < 120; guard++) {
        const to = from + P.CHANNEL_PAGE - 1;
        const recs = await this._request(P.REQ.CHANNEL_LIST, REQ.channelList(from, to), 15000);
        if (!recs || !recs.length) break;
        recs.forEach((r, i) => all.push(normalizeChannel(r, from + i)));
        if (onProgress) onProgress(all.length);
        if (recs.length < P.CHANNEL_PAGE) break;
        from += P.CHANNEL_PAGE;
      }
      return all;
    }
    async satellites() {
      const recs = await this._request(P.REQ.SAT_LIST, REQ.satList(), 8000);
      return recs || [];
    }
    /* Keys are written straight to the socket and never queue behind each other:
       a receiver that is slow to acknowledge (or never acknowledges) a key must not
       delay the next press. The ack is only used to surface a real rejection. */
    key(nameOrCode) {
      const code = typeof nameOrCode === 'number' ? nameOrCode : P.KEYS[nameOrCode];
      if (code === undefined) return Promise.reject(new Error('unknown key ' + nameOrCode));
      const type = P.REQ.SEND_KEY;
      return new Promise((resolve, reject) => {
        const prev = this.waiters.get(type);
        if (prev) { clearTimeout(prev.timer); this.waiters.delete(type); }  // drop a stale ack waiter
        const timer = setTimeout(() => {
          this.waiters.delete(type);
          resolve(true);                       // no ack in time is fine for a key press
        }, 1200);
        this.waiters.set(type, {
          resolve: (r) => { clearTimeout(timer); resolve(r); },
          reject: (e) => { clearTimeout(timer); reject(e); },
          timer
        });
        try { this.tx.write(frame(REQ.key(code))); }
        catch (e) {
          clearTimeout(timer);
          this.waiters.delete(type);
          this.dead = true;
          reject(new GXError(0, type, 'io'));
        }
      });
    }
    /* Cheap liveness probe: used before the first key press after a pause, so a
       half-open socket (write succeeds, nothing ever answers) is detected. */
    ping(timeout) { return this._request(P.REQ.KEEPALIVE, REQ.keepalive(), timeout || 2500); }

    async tune(ch) { return this._request(P.REQ.SWITCH, REQ.tune(ch.id, ch.radio), 8000); }
    async streamUrl(ch) {
      const recs = await this._request(P.REQ.STREAM_URL, REQ.streamUrl(ch.id, ch.radio), 8000);
      const raw = (recs && recs[0]) || {};
      return raw.Url || raw.URL || raw.url || raw.Data || '';
    }
    async powerToggle() { return this._request(P.REQ.POWER, REQ.power(), 6000); }
  }

  class GXError extends Error {
    constructor(status, request, kind) {
      super(kind === 'io' ? 'connection lost' : (P.STATUS[status] || ('status ' + status)));
      this.status = status;
      this.request = request;
      this.kind = kind || 'protocol';
      this.isIo = kind === 'io';
      this.isMenuOpen = status === 17;
    }
  }

  /* JSON reply: array of records. XML reply: parm nodes flattened. */
  function parseRecords(text) {
    const s = text.trim();
    if (!s) return [];
    if (s[0] === '[' || s[0] === '{') {
      const v = JSON.parse(s);
      const arr = Array.isArray(v) ? v : [v];
      return arr.map((r) => flatten(r));
    }
    // XML: <root><parm><Key>v</Key>...</parm></root>
    const out = [];
    const parmRe = /<parm>([\s\S]*?)<\/parm>/g;
    let m, any = false;
    while ((m = parmRe.exec(s))) {
      any = true;
      const rec = {};
      const kvRe = /<([\w-]+)>([\s\S]*?)<\/\1>/g;
      let kv;
      while ((kv = kvRe.exec(m[1]))) rec[kv[1]] = kv[2];
      out.push(rec);
    }
    if (!any) {
      const rec = {};
      const kvRe = /<([\w-]+)>([\s\S]*?)<\/\1>/g;
      let kv;
      while ((kv = kvRe.exec(s))) rec[kv[1]] = kv[2];
      if (Object.keys(rec).length) out.push(rec);
    }
    return out.map((r) => flatten(r));
  }

  function flatten(obj) {
    if (Array.isArray(obj)) return obj.map(flatten)[0] || {};
    if (obj && typeof obj === 'object') {
      const out = {};
      for (const k of Object.keys(obj)) {
        const v = obj[k];
        out[k] = (v && typeof v === 'object') ? flatten(v) : v;
      }
      return out;
    }
    return obj;
  }

  const api = { P, frame, REQ, parseLoginBlock, inflate, normalizeChannel, GXClient, GXError, parseRecords, jsonBody };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.GX = Object.assign(root.GX || {}, api);
})(typeof globalThis !== 'undefined' ? globalThis : this);
