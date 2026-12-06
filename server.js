// Statik dosya sunucusu + çok oyunculu WebSocket (/ws).
// Yalnızca ağaç süsleri (tür, renk, konum) kayit/susler.json dosyasında saklanır; başka hiçbir şey kaydedilmez.
// Çalıştır: npm run build && npm start   (PORT ortam değişkeni, varsayılan 8080)
import http from 'node:http';
import { readFile, writeFile, mkdir, rename } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { SUS_TUR, SUS_MAX, susTemizle } from './src/susler-ortak.js';
import { KOLTUKLAR, OTUR_YAKIN, POMO_MS, MOLA_MS, pomodoroDurum } from './src/kutuphane-ortak.js';

const PORT = Number(process.env.PORT) || 8080;
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const MAX_PLAYERS = 200;
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const KAYIT = path.join(ROOT, 'kayit', 'susler.json');
const BOX = { minX: -910, maxX: 910, minZ: -1032, maxZ: 1032 };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SECURITY); return res.end(); }
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400, SECURITY); return res.end(); }
  if (p === '/') p = '/index.html';
  const file = path.normalize(path.join(PUB, p));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403, SECURITY); return res.end(); }
  try {
    const buf = await readFile(file);
    res.writeHead(200, { ...SECURITY, 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : buf);
  } catch { res.writeHead(404, { ...SECURITY, 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Bulunamadı'); }
});

const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 2048,
  // Başka sitelerin bu sunucuya tarayıcı üzerinden bağlanmasını engelle
  verifyClient: ({ origin, req }) => { if (!origin) return true; try { return new URL(origin).host === req.headers.host; } catch { return false; } },
});

const players = new Map(); // id -> oyuncu
let nextId = 1;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const cleanText = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const validColor = (c) => typeof c === 'string' && /^#[0-9a-f]{3,6}$/i.test(c);
const cleanLook = (l) => (l && ['shirt', 'pants', 'skin', 'hair'].every((k) => validColor(l[k])) ? { shirt: l.shirt, pants: l.pants, skin: l.skin, hair: l.hair } : null);
const pub = (p) => ({ id: p.id, name: p.name, look: p.look, x: p.x, z: p.z, r: p.r, h: p.h, v: p.v, pomo: p.pomo, otur: p.otur && { s: p.otur.s, t0: p.otur.t0 } });
// ---------- Ağaç süsleri ----------
let trees = [];
try { trees = JSON.parse(readFileSync(path.join(PUB, 'campus-data.json'), 'utf8')).bigTrees || []; } catch { console.warn('campus-data.json okunamadı: süs ağacı yok'); }
let ornaments = []; // {id, tr, k, c, x, y, z, by}  by: takanın oturum numarası (kaydedilmez)
let nextOrn = 1;
try {
  for (const o of JSON.parse(readFileSync(KAYIT, 'utf8'))) {
    const c = susTemizle(o, trees);
    if (c && ornaments.filter((q) => q.tr === c.tr).length < SUS_MAX) ornaments.push({ id: nextOrn++, ...c, by: 0 });
  }
  console.log(`${ornaments.length} süs yüklendi.`);
} catch { /* henüz kayıt yok */ }
const ornWire = (o) => [o.id, o.tr, SUS_TUR.indexOf(o.k), o.c, o.x, o.y, o.z, o.by];
let saveTimer = null;
function saveOrnaments() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    try {
      await mkdir(path.dirname(KAYIT), { recursive: true });
      await writeFile(KAYIT + '.tmp', JSON.stringify(ornaments.map(({ id, by, ...o }) => o)));
      await rename(KAYIT + '.tmp', KAYIT);
    } catch (e) { console.warn('Süsler kaydedilemedi:', e.message); }
  }, 2000);
}

// ---------- Kütüphane: yer kapma ve Pomodoro (yalnızca bellekte) ----------
const POMO = Number(process.env.POMO_DK) > 0 ? Number(process.env.POMO_DK) * 60_000 : POMO_MS;
const MOLA = Number(process.env.MOLA_DK) > 0 ? Number(process.env.MOLA_DK) * 60_000 : MOLA_MS;
const koltuk = new Map(); // koltuk no -> oyuncu id
function kalk(p) {
  if (!p.otur) return;
  if (koltuk.get(p.otur.s) === p.id) koltuk.delete(p.otur.s);
  broadcast({ t: 'koltuk', s: p.otur.s, id: 0 });
  p.otur = null;
}
// Oturarak kesintisiz tamamlanan her Pomodoro için "4.00 Ortalama" tacı (sunucu saatine göre)
setInterval(() => {
  const now = Date.now();
  for (const p of players.values()) {
    if (!p.otur) continue;
    const { tamam } = pomodoroDurum(now - p.otur.t0, POMO, MOLA);
    if (tamam > p.otur.n) { p.pomo += tamam - p.otur.n; p.otur.n = tamam; broadcast({ t: 'pomo', id: p.id, n: p.pomo }); }
  }
}, 2000);

function broadcast(obj, except) { const s = JSON.stringify(obj); for (const p of players.values()) if (p !== except && p.ws.readyState === 1) p.ws.send(s); }

wss.on('connection', (ws) => {
  let me = null, budget = 60, alive = true;
  ws.on('pong', () => { alive = true; });
  const hb = setInterval(() => { if (!alive) return ws.terminate(); alive = false; ws.ping(); }, 30000);
  const refill = setInterval(() => { budget = 60; }, 1000);
  const send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));

  ws.on('message', (raw) => {
    if (--budget < 0) return ws.close(1008, 'çok hızlı');
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!me) {
      if (m.t !== 'hello') return;
      if (players.size >= MAX_PLAYERS) { send({ t: 'error', text: 'Kampüs şu an dolu, biraz sonra tekrar dene.' }); return ws.close(); }
      const name = cleanText(m.name, 20);
      if (name.length < 2) { send({ t: 'error', text: 'Geçersiz takma ad.' }); return ws.close(); }
      me = { id: nextId++, ws, name, look: cleanLook(m.look) || { shirt: '#1d3466', pants: '#2b3a55', skin: '#e0b48f', hair: '#1e1a17' }, x: 0, z: 0, r: 0, m: 0, h: 0, v: 0, dirty: true, lastChat: 0, lastOrn: 0, pomo: 0, otur: null };
      send({ t: 'welcome', id: me.id, now: Date.now(), players: [...players.values()].map(pub), orn: ornaments.map(ornWire), pomoMs: POMO, molaMs: MOLA });
      players.set(me.id, me);
      broadcast({ t: 'join', p: pub(me) }, me);
      return;
    }
    if (m.t === 's') {
      me.x = clamp(num(m.x), BOX.minX, BOX.maxX); me.z = clamp(num(m.z), BOX.minZ, BOX.maxZ);
      me.r = clamp(num(m.r), -50, 50); me.m = clamp(num(m.m), 0, 40);
      me.h = clamp(num(m.h), 0, 250); me.v = clamp(Math.trunc(num(m.v)), 0, 4); me.dirty = true;
      if (me.otur && (me.v !== 0 || Math.hypot(me.x - KOLTUKLAR[me.otur.s].x, me.z - KOLTUKLAR[me.otur.s].z) > 2)) kalk(me); // yerinden kalktı // h: yerden yükseklik, v: 0 yürü 1 scooter 2 halı 3 ring şoförü 4 ring yolcusu
    } else if (m.t === 'chat') {
      const now = Date.now();
      if (now - me.lastChat < 1200) return send({ t: 'error', text: 'Biraz yavaş yaz 🙂' });
      const text = cleanText(m.text, 160); if (!text) return;
      me.lastChat = now;
      broadcast({ t: 'chat', id: me.id, name: me.name, text });
    } else if (m.t === 'orn') {
      const now = Date.now();
      if (now - me.lastOrn < 200) return;
      const c = susTemizle(m, trees); if (!c) return;
      if (ornaments.filter((q) => q.tr === c.tr).length >= SUS_MAX) return send({ t: 'error', text: 'Bu ağaçta yer kalmadı 🎄' });
      me.lastOrn = now;
      const o = { id: nextOrn++, ...c, by: me.id };
      ornaments.push(o); saveOrnaments();
      broadcast({ t: 'orn', o: ornWire(o) });
    } else if (m.t === 'unorn') {
      const i = ornaments.findIndex((o) => o.id === m.id && o.by === me.id); // yalnızca kendi taktığını, bu oturumda
      if (i < 0) return;
      ornaments.splice(i, 1); saveOrnaments();
      broadcast({ t: 'unorn', id: m.id });
    } else if (m.t === 'otur') {
      const k = KOLTUKLAR[m.s];
      if (!Number.isInteger(m.s) || !k || me.v !== 0) return;
      if (Math.hypot(me.x - k.x, me.z - k.z) > OTUR_YAKIN) return send({ t: 'error', text: 'Bu yere oturmak için yanına git.' });
      if (koltuk.has(m.s) && koltuk.get(m.s) !== me.id) return send({ t: 'error', text: 'Bu yer dolu 📚' });
      if (me.otur) kalk(me);
      me.otur = { s: m.s, t0: Date.now(), n: 0 }; koltuk.set(m.s, me.id);
      broadcast({ t: 'koltuk', s: m.s, id: me.id, t0: me.otur.t0 });
    } else if (m.t === 'kalk') {
      if (me.otur) kalk(me);
    } else if (m.t === 'look') {
      const l = cleanLook(m.look); if (l) { me.look = l; broadcast({ t: 'look', id: me.id, look: l }, me); }
    }
  });
  ws.on('close', () => {
    clearInterval(hb); clearInterval(refill);
    if (me?.otur) kalk(me);
    if (me && players.delete(me.id)) broadcast({ t: 'leave', id: me.id });
  });
});

// Saniyede 10 kez değişen konumları gönder
setInterval(() => {
  const p = [];
  for (const pl of players.values()) if (pl.dirty) { p.push([pl.id, pl.x, pl.z, pl.r, pl.m, pl.h, pl.v]); pl.dirty = false; }
  if (p.length) broadcast({ t: 'snap', p });
}, 100);

server.listen(PORT, () => console.log(`YTÜ kampüsü: http://localhost:${PORT}`));
