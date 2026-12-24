// Online rooms with no server of our own, for the one-file version (GitHub Pages and similar).
// Every player keeps their own list of entries and shares it through free public message relays.
// All lists are merged in the same order on every device, so everyone sees the same game.
// Messages are scrambled with a key made from the room code.
window.relayNet = ({ id, newCode }) => {
  const RELAYS = window.CORNERFOLK_RELAYS || [
    { url: 'wss://broker.emqx.io:8084/mqtt' }, { url: 'wss://broker.hivemq.com:8884/mqtt' },
    // On the normal web port, for networks that block the others. This is its published guest login.
    { url: 'wss://public.cloud.shiftr.io', protocolVersion: 4, username: 'public', password: 'public' },
  ];
  const text = new TextEncoder(), DAY = 86400, pause = ms => new Promise(r => setTimeout(r, ms));
  let R = null;
  async function join(code) {
    if (R && R.code === code) return R;
    shut();
    const raw = await crypto.subtle.importKey('raw', text.encode('cornerfolk' + code), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: text.encode('cornerfolk-room-1'), iterations: 100000 }, raw, 384));
    const r = R = { code, topic: 'cornerfolk1/' + Array.from(bits.slice(32), b => b.toString(16).padStart(2, '0')).join(''), lists: new Map([[id, new Map()]]), cb: null, bad: null, synced: false };
    r.key = await crypto.subtle.importKey('raw', bits.slice(0, 32), 'AES-GCM', false, ['encrypt', 'decrypt']);
    if (R !== r) throw Error('Cancelled.');
    r.links = RELAYS.map(({ url, ...login }) => {
      const m = mqtt.connect(url, { protocolVersion: 5, clientId: 'cf' + Array.from(crypto.getRandomValues(new Uint8Array(8)), v => v.toString(16).padStart(2, '0')).join(''), clean: true, keepalive: 30, reconnectPeriod: 2000, connectTimeout: 8000, ...login });
      m.on('connect', () => m.subscribe(r.topic + '/+', { qos: 1 }, e => { if (!e) { m.ready = true; publish(r); } }));
      m.on('close', () => { m.ready = false; }); m.on('error', () => {});
      m.on('message', (t, p) => take(r, t, p));
      return m;
    });
    r.start = (async () => { // give both relays a moment to hand over what they hold
      for (let i = 0; i < 60 && !r.links.some(m => m.ready); i++) await pause(200);
      if (!r.links.some(m => m.ready)) return;
      await pause(1500); r.synced = true; publish(r);
    })();
    return r;
  }
  const merged = r => [...r.lists].flatMap(([by, l]) => [...l.values()].map(e => ({ by, at: e.at, n: e.n, a: e.a }))).sort((a, b) => a.n - b.n || (a.by < b.by ? -1 : 1));
  const tell = r => { const l = merged(r); if (R === r && r.cb && l.length && l[0].a.t === 'new') r.cb(l); };
  async function take(r, topic, data) {
    try {
      const by = topic.split('/').pop(), d = new Uint8Array(data);
      if (!/^[0-9a-f]{12}$/.test(by) || d.length > 200000) return;
      const m = JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: d.slice(0, 12), additionalData: text.encode(by) }, r.key, d.slice(12))));
      if (!r.lists.has(by)) { if (r.lists.size > 40) return; r.lists.set(by, new Map()); }
      const l = r.lists.get(by); let news = false;
      for (const e of m) if (e && Number.isInteger(e.n) && e.n >= 0 && e.a && typeof e.a === 'object' && !l.has(e.n)) { l.set(e.n, { n: e.n, at: +e.at || 0, a: e.a }); news = true; }
      if (news) { tell(r); if (by === id && r.synced) publish(r); }
    } catch {} // not ours, or damaged
  }
  async function publish(r) {
    const l = [...r.lists.get(id).values()]; if (!l.length || !r.synced) return;
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: text.encode(id) }, r.key, text.encode(JSON.stringify(l))));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12);
    for (const m of r.links) if (m.ready) m.publish(r.topic + '/' + id, mqtt.Buffer ? mqtt.Buffer.from(out) : out, { qos: 1, retain: true, properties: { messageExpiryInterval: DAY } });
  }
  function shut() { if (R) for (const m of R.links || []) m.end(true); R = null; }
  async function send(code, a) {
    const r = await join(code); await r.start;
    if (!r.links.some(m => m.ready)) throw Error('Can’t reach the online service from this network. Try switching between Wi-Fi and mobile data.');
    const n = 1 + Math.max(-1, ...[...r.lists.values()].flatMap(l => [...l.keys()]));
    r.lists.get(id).set(n, { n, at: Date.now(), a }); tell(r); await publish(r);
  }
  return {
    id, relay: true, base: location.origin + location.pathname, send, close: shut,
    async create(a) { const c = newCode(); await send(c, a); return c; },
    async open(code, cb, bad) {
      const r = await join(code).catch(() => null); if (!r) return;
      r.cb = cb; tell(r); await r.start; await pause(2500);
      if (R !== r || merged(r)[0]?.a.t === 'new') return;
      bad(Error(r.links.some(m => m.ready) ? 'There is no room with that code.' : 'Can’t reach the online service from this network. Try switching between Wi-Fi and mobile data.'));
    },
  };
};
