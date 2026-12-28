/* ============================================================
   Demo receiver: a byte-level G-MScreen simulator.
   It answers the exact same frames a real GX box does, so the app's
   real client code runs unchanged in demo mode.
   ============================================================ */
(function (root) {
  'use strict';
  const P = root.GX.P;

  const SATELLITES = [
    { name: 'نايل سات 7W', freq: [11747, 11843, 11900, 12054, 12149, 12207, 12303, 12437], pol: 'H' },
    { name: 'عرب سات 26E', freq: [11270, 11390, 11508, 11678, 11785, 11862], pol: 'V' },
    { name: 'هوت بيرد 13E', freq: [10719, 10853, 11013, 11200, 11316], pol: 'H' },
    { name: 'أوروبا 9E', freq: [11747, 11823, 11919, 12034], pol: 'V' }
  ];

  const NAMES = [
    'إم بي سي 1', 'إم بي سي 2', 'إم بي سي 3', 'إم بي سي 4', 'إم بي سي ماكس', 'إم بي سي دراما',
    'إم بي سي مصر', 'إم بي سي مصر 2', 'إم بي سي أكشن', 'إم بي سي بوليوود', 'إم بي سي 5',
    'الجزيرة', 'الجزيرة مباشر', 'الجزيرة الوثائقية', 'العربية', 'العربية الحدث', 'سكاي نيوز عربية',
    'الغد', 'إكسترا نيوز', 'دي إم سي', 'دي إم سي دراما', 'سي بي سي', 'سي بي سي سفرة', 'سي بي سي دراما',
    'أون', 'أون سبورت', 'أون سبورت 2', 'أون دراما', 'النهار', 'النهار دراما', 'النهار نور',
    'صدى البلد', 'صدى البلد 2', 'تن', 'القاهرة الإخبارية', 'المصرية', 'نايل سبورت', 'نايل دراما',
    'روتانا سينما', 'روتانا كليب', 'روتانا خليجية', 'روتانا أفلام', 'روتانا كلاسيك', 'روتانا موسيقى',
    'مزيكا', 'نجوم إف إم', 'نغم إف إم', 'سبيستون', 'ماجد', 'طيور الجنة', 'كراميش',
    'دبي', 'دبي الرياضية', 'دبي ون', 'أبوظبي الرياضية', 'أبوظبي الأولى', 'الشارقة', 'الشارقة الرياضية',
    'الكأس', 'الكأس 2', 'إس إس سي 1', 'إس إس سي 2', 'السعودية', 'السعودية 24', 'الإخبارية السعودية',
    'الكويت', 'الكويت الرياضية', 'عمان', 'الأردن', 'فلسطين', 'لبنان', 'العراقية', 'العراقية الرياضية',
    'المغرب', 'المغربية', 'تونس', 'الجزائرية', 'ليبيا', 'السودان', 'اليمن', 'موريتانيا',
    'إقرأ', 'الرسالة', 'الناس', 'المجد', 'الحياة', 'أغابي', 'سي تي في', 'الكرازة',
    'الجزيرة الإنجليزية', 'بي بي سي عربي', 'فرانس 24 عربية', 'روسيا اليوم', 'الصين العربية',
    'ديسكفري', 'ناشيونال جيوغرافيك', 'ناشيونال جيوغرافيك أبوظبي', 'أنيمال بلانيت', 'فتافيت',
    'دريم', 'دريم 2', 'بانوراما فيلم', 'أفلام', 'أفلام 2', 'سينما', 'كلاسيك',
    'ماسبيرو زمان', 'نايل كوميدي', 'كوميدي سنترال', 'ميوزك بلاس', 'تريبل إم',
    'الوثائقية', 'الجزيرة للأطفال', 'براعم', 'طيور الجنة بيبي', 'كيدز',
    'سما دبي', 'الفجيرة', 'العين', 'الرافدين', 'الأنبار', 'الفرات',
    'كربلاء', 'النجف', 'العهد', 'الغدير', 'الأنوار', 'المعارف',
    'الحوار', 'الشروق', 'الحدث اليوم', 'الغد العربي', 'العالم اليوم'
  ];

  const RADIO = [
    'إذاعة القرآن الكريم', 'إذاعة الشعب', 'نجوم إف إم', 'نغم إف إم', 'ميجا إف إم', 'راديو مصر',
    'إذاعة الأغاني', 'إذاعة الشباب والرياضة', 'إذاعة الشرق الأوسط', 'صوت العرب',
    'البرنامج العام', 'إذاعة الإسكندرية', 'راديو 9090', 'إنرجي', 'نيل إف إم', 'راديو النيل'
  ];

  function buildChannels() {
    const list = [];
    let idx = 0;
    for (let s = 0; s < SATELLITES.length; s++) {
      const sat = SATELLITES[s];
      for (let n = 0; n < NAMES.length; n++) {
        const freq = sat.freq[n % sat.freq.length];
        const hd = n % 4 === 0;
        const scrambled = n % 11 === 0;
        const suffix = ['', ' 2', ' 3', ' 4'][s];
        const name = NAMES[n] + suffix + (hd ? ' HD' : '');
        list.push({
          ServiceID: '00' + (0x1000 + idx).toString(16).toUpperCase() + '40' + (s + 1),
          ServiceName: name,
          ServiceIndex: idx,
          Radio: '0',
          Scrambled: scrambled ? '1' : '0',
          Frequency: String(freq * 1000),
          SymbolRate: String(n % 3 === 0 ? 27500 : 22000),
          Polarization: n % 2 === 0 ? sat.pol : (sat.pol === 'H' ? 'V' : 'H'),
          Satellite: sat.name
        });
        idx++;
      }
    }
    for (let n = 0; n < RADIO.length; n++) {
      list.push({
        ServiceID: '00' + (0x9000 + n).toString(16).toUpperCase() + '4004',
        ServiceName: RADIO[n],
        ServiceIndex: idx,
        Radio: '1',
        Scrambled: '0',
        Frequency: String(SATELLITES[0].freq[n % 8] * 1000),
        SymbolRate: '27500',
        Polarization: 'H',
        Satellite: SATELLITES[0].name
      });
      idx++;
    }
    return list;
  }

  function deflate(bytes) {
    if (typeof CompressionStream === 'function') {
      const cs = new CompressionStream('deflate');
      const stream = new Blob([bytes]).stream().pipeThrough(cs);
      return new Response(stream).arrayBuffer().then((b) => new Uint8Array(b));
    }
    if (typeof require === 'function') {
      const zlib = require('zlib');
      return Promise.resolve(new Uint8Array(zlib.deflateSync(Buffer.from(bytes))));
    }
    return Promise.resolve(bytes);
  }

  function loginBlock(model, ip, platform) {
    const plain = new Uint8Array(P.LOGIN_LEN);
    const put = (str, off) => { for (let i = 0; i < str.length; i++) plain[off + i] = str.charCodeAt(i) & 0xff; };
    put(P.LOGIN_MAGIC, 0);
    // serial as two 24-bit big-endian ints
    const a = 231104, b = 512877;
    plain[12] = (a >> 16) & 0xff; plain[13] = (a >> 8) & 0xff; plain[14] = a & 0xff;
    plain[15] = (b >> 16) & 0xff; plain[16] = (b >> 8) & 0xff; plain[17] = b & 0xff;
    put(model, 20);
    const oct = ip.split('.').map(Number);
    plain[68] = oct[3]; plain[69] = oct[2]; plain[70] = oct[1]; plain[71] = oct[0];
    plain[72] = platform;
    plain[73] = 0; plain[74] = 32;         // software version
    plain[80] = 1;
    plain[84] = 0x40 | 0x04;               // JSON + satellite menu
    const out = new Uint8Array(P.LOGIN_LEN);
    for (let i = 0; i < P.LOGIN_LEN; i++) out[i] = plain[P.LOGIN_LEN - 1 - i] ^ P.XOR;
    return out;
  }

  class DemoReceiver {
    constructor(opts) {
      opts = opts || {};
      this.model = opts.model || 'QMAX H2 XRD PLUS';
      this.ip = opts.ip || '192.168.1.42';
      this.platform = opts.platform || 140;
      this.channels = buildChannels();
      this.current = this.channels[0];
      this.menuOpen = false;
      this.muted = false;
      this.standby = false;
      this.digitBuffer = '';
      this.latency = opts.latency === undefined ? 90 : opts.latency;
      this.onData = null;
      this.connected = true;
      this.signalBase = { signal: 82, quality: 76 };
    }

    setOnData(cb) { this.onData = cb; }

    close() { this.connected = false; }

    _emit(bytes) {
      if (this.onData) setTimeout(() => { if (this.connected) this.onData(bytes); }, this.latency);
    }

    _reply(type, obj, status) {
      const payloadP = obj === null ? Promise.resolve(new Uint8Array(0))
        : deflate(new TextEncoder().encode(JSON.stringify(obj)));
      payloadP.then((payload) => {
        const out = new Uint8Array(P.ACK_LEN + payload.length);
        out.set([0x47, 0x43, 0x44, 0x48], 0);      // GCDH
        const w32 = (v, o) => { out[o] = v & 0xff; out[o + 1] = (v >> 8) & 0xff; out[o + 2] = (v >> 16) & 0xff; out[o + 3] = (v >> 24) & 0xff; };
        w32(payload.length, 4); w32(type, 8); w32(status || 0, 12);
        out.set(payload, P.ACK_LEN);
        this._emit(out);
      });
    }

    _notify(type) { this._reply(type, null, 0); }

    _signal() {
      const drift = Math.round((Math.random() - 0.5) * 8);
      return {
        Signal: String(Math.max(0, Math.min(100, this.signalBase.signal + drift))),
        Quality: String(Math.max(0, Math.min(100, this.signalBase.quality + drift)))
      };
    }

    _playingRecord() {
      const c = this.current;
      return {
        ServiceID: c.ServiceID, ServiceName: c.ServiceName, ServiceIndex: String(c.ServiceIndex),
        Radio: c.Radio, Scrambled: c.Scrambled, Frequency: c.Frequency, SymbolRate: c.SymbolRate,
        Polarization: c.Polarization, Satellite: c.Satellite,
        Signal: this._signal().Signal, Quality: this._signal().Quality, Playing: '1'
      };
    }

    write(bytes) {
      // frames: "Start" + 7 digits + "End" + body
      let buf = bytes;
      while (buf.length) {
        const head = new TextDecoder().decode(buf.slice(0, 15));
        if (head.slice(0, 5) !== 'Start') return;
        const len = parseInt(head.slice(5, 12), 10);
        const body = new TextDecoder().decode(buf.slice(15, 15 + len));
        buf = buf.slice(15 + len);
        this._handle(body);
      }
    }

    _handle(body) {
      if (body.trim().startsWith('<')) {
        // XML login
        this._emit(loginBlock(this.model, this.ip, this.platform));
        return;
      }
      let req;
      try { req = JSON.parse(body); } catch (e) { return; }
      const type = parseInt(req.request, 10);
      switch (type) {
        case P.REQ.KEEPALIVE:
          this._reply(type, null, 0); return;
        case P.REQ.MERGED_STATE:
          this._reply(type, [{
            StbStatus: this.standby ? '0' : '1', ProductName: this.model,
            SoftwareVersion: '1.32', SerialNumber: '231104512877',
            ChannelNum: String(this.channels.length), MaxNumOfPrograms: '8000',
            CurrentTime: new Date().toISOString()
          }], 0); return;
        case P.REQ.STB_INFO:
          this._reply(type, [{ StbStatus: '1', ProductName: this.model, SoftwareVersion: '1.32', ChannelNum: String(this.channels.length) }], 0); return;
        case P.REQ.PLAYING:
          this._reply(type, [this._playingRecord()], 0); return;
        case P.REQ.MUTE:
          this._reply(type, [{ Data: this.muted ? '1' : '0' }], 0); return;
        case P.REQ.SAT_LIST:
          this._reply(type, SATELLITES.map((s, i) => ({ SatelliteName: s.name, SatelliteIndex: String(i) })), 0); return;
        case P.REQ.CHANNEL_LIST: {
          const from = parseInt(req.FromIndex, 10) || 0;
          const to = Math.min(parseInt(req.ToIndex, 10) || 0, this.channels.length - 1);
          const slice = this.channels.slice(from, to + 1).map((c) => ({
            ServiceID: c.ServiceID, ServiceName: c.ServiceName, ServiceIndex: String(c.ServiceIndex),
            Radio: c.Radio, Scrambled: c.Scrambled, Frequency: c.Frequency,
            SymbolRate: c.SymbolRate, Polarization: c.Polarization, Satellite: c.Satellite
          }));
          this._reply(type, slice, 0); return;
        }
        case P.REQ.SWITCH: {
          if (this.menuOpen) { this._reply(type, null, 17); return; }
          const arr = req.array || [];
          const pid = arr[0] && arr[0].ProgramId;
          const ch = this.channels.find((c) => c.ServiceID === pid);
          if (!ch) { this._reply(type, null, 1); return; }
          this.current = ch;
          this._reply(type, null, 0);
          this._notify(2001);
          return;
        }
        case P.REQ.STREAM_URL: {
          const arr = req.array || [];
          const pid = arr[0] && arr[0].ProgramId;
          if (!this.current || this.current.ServiceID !== pid) { this._reply(type, null, 1); return; }
          this._reply(type, [{ Url: 'rtsp://' + this.ip + ':554/stream=1' }], 0); return;
        }
        case P.REQ.SEND_KEY: {
          const arr = req.array || [];
          this._pressKey(parseInt(arr[0] && arr[0].KeyValue, 10));
          this._reply(type, null, 0); return;
        }
        case P.REQ.POWER:
          this.standby = !this.standby;
          this._reply(type, null, 0);
          this._notify(2014);
          return;
        default:
          this._reply(type, null, 2);
      }
    }

    _pressKey(code) {
      const ch = this.channels;
      const i = ch.indexOf(this.current);
      const go = (n) => {
        this.current = ch[(n + ch.length) % ch.length];
        this._notify(2001);
      };
      if (code >= 12 && code <= 21) {
        this.digitBuffer += String(code - 12);
        clearTimeout(this._digitTimer);
        this._digitTimer = setTimeout(() => {
          const n = parseInt(this.digitBuffer, 10);
          this.digitBuffer = '';
          if (n >= 1 && n <= ch.length) go(n - 1);
        }, 700);
        return;
      }
      switch (code) {
        case 69: case 1: if (!this.menuOpen) go(i + 1); break;         // CH+ / up
        case 70: case 2: if (!this.menuOpen) go(i - 1); break;         // CH- / down
        case 23: this.muted = !this.muted; this._notify(2003); break;  // mute
        case 6: this.menuOpen = true; break;                           // menu
        case 7: this.menuOpen = false; break;                          // exit
        case 29: if (this.lastChannel) { const t = this.current; this.current = this.lastChannel; this.lastChannel = t; this._notify(2001); } break;
        default: break;
      }
    }
  }

  root.GX.DemoReceiver = DemoReceiver;
  if (typeof module !== 'undefined' && module.exports) module.exports = { DemoReceiver };
})(typeof globalThis !== 'undefined' ? globalThis : this);
