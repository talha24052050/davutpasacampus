// Statik dosya sunucusu + çok oyunculu WebSocket (/ws).
// Yalnızca ağaç süsleri (tür, renk, konum) kayit/susler.json dosyasında saklanır; başka hiçbir şey kaydedilmez.
// Çalıştır: npm run build && npm start   (PORT ortam değişkeni, varsayılan 8080)
import http from 'node:http';
import { readFile, writeFile, mkdir, rename, stat } from 'node:fs/promises';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createHesaplar, mailGonder, maskeMail } from './hesap.js';
import { yemekCek } from './scripts/yemek-cek.mjs';
import { SUS_TUR, SUS_MAX, susTemizle } from './src/susler-ortak.js';
import { fakulteTemizle, hakimiyetHesapla, hakimiyetMesaji } from './src/fakulte-ortak.js';
import { DUR_HIZ, YOLCU_YAKIN, TEPKI_ARALIK, yakinDurak } from './src/ring-ortak.js';
import { createStormScheduler } from './src/ruzgar-ortak.js';
import { topSahalari, topAdim, yeniTop, hareketli, temizTekme, SUT_YAKIN } from './src/top-ortak.js';
import { EMOTELER, EMOTE_ARALIK } from './src/emote-ortak.js';
import { KOLTUKLAR, OTUR_YAKIN, POMO_MS, MOLA_MS, pomodoroDurum } from './src/kutuphane-ortak.js';

const PORT = Number(process.env.PORT) || 8080;
const ALLOWED_ORIGINS = (process.env.ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const PUB = path.join(path.dirname(fileURLToPath(import.meta.url)), 'public');
const MAX_PLAYERS = 200;
const ROOT = path.dirname(fileURLToPath(import.meta.url));
const KAYIT = path.join(ROOT, 'kayit', 'susler.json');
const hesaplar = createHesaplar(path.join(ROOT, 'kayit', 'hesaplar.json'));
// Giriş/kayıt denemeleri: IP başına 10 dakikada 20 (Cloudflare tüneli arkasında gerçek IP cf-connecting-ip başlığındadır)
const ipDeneme = new Map();
setInterval(() => { const t = Date.now(); for (const [k, v] of ipDeneme) if (t - v.t0 > 600000) ipDeneme.delete(k); }, 60000);
function ipIzin(ip) {
  const t = Date.now(), v = ipDeneme.get(ip);
  if (!v || t - v.t0 > 600000) { ipDeneme.set(ip, { t0: t, n: 1 }); return true; }
  return ++v.n <= 20;
}
const BOX = { minX: -910, maxX: 910, minZ: -1032, maxZ: 1032 };

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8' };
const COMPRESS = new Set(['.html', '.js', '.css', '.json', '.svg', '.bin', '.txt']);
const gzipAsync = promisify(gzip);
const gzCache = new Map(); // file -> { etag, buf }
const SECURITY = {
  'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
};

let yemekOnbellek = null, yemekZaman = 0, yemekIs = null;
async function yemekGetir() {
  if (yemekZaman && Date.now() - yemekZaman < 3600000) return yemekOnbellek;
  yemekIs ??= yemekCek().then((d) => { yemekOnbellek = JSON.stringify(d); yemekZaman = Date.now(); }).catch((e) => { console.warn('Yemek listesi alınamadı:', e.message); yemekZaman = Date.now() - 3000000; }).finally(() => { yemekIs = null; });
  await yemekIs;
  return yemekOnbellek;
}

const server = http.createServer(async (req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405, SECURITY); return res.end(); }
  let p;
  try { p = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400, SECURITY); return res.end(); }
  if (p === '/') p = '/index.html';
  if (p === '/yemek.json') { // SKS yemek listesi: saatte bir tazelenir, olmazsa public/yemek.json
    const d = await yemekGetir();
    if (d) { res.writeHead(200, { ...SECURITY, 'Content-Type': MIME['.json'], 'Cache-Control': 'no-cache' }); return res.end(req.method === 'HEAD' ? undefined : d); }
  }
  const file = path.normalize(path.join(PUB, p));
  if (!file.startsWith(PUB + path.sep)) { res.writeHead(403, SECURITY); return res.end(); }
  try {
    const st = await stat(file);
    if (!st.isFile()) { res.writeHead(404, { ...SECURITY, 'Content-Type': 'text/plain; charset=utf-8' }); return res.end('Bulunamadı'); }
    const etag = `W/"${st.size}-${Math.trunc(st.mtimeMs)}"`;
    const headers = { ...SECURITY, 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag, Vary: 'Accept-Encoding' };
    if (req.headers['if-none-match'] === etag) { res.writeHead(304, headers); return res.end(); }
    const useGzip = COMPRESS.has(path.extname(file)) && st.size > 1024 && /\bgzip\b/i.test(req.headers['accept-encoding'] || '');
    let body;
    if (useGzip) {
      let cached = gzCache.get(file);
      if (!cached || cached.etag !== etag) {
        const raw = await readFile(file);
        cached = { etag, buf: await gzipAsync(raw, { level: 6 }) };
        gzCache.set(file, cached);
      }
      body = cached.buf;
      headers['Content-Encoding'] = 'gzip';
    } else {
      body = await readFile(file);
    }
    res.writeHead(200, headers);
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch { res.writeHead(404, { ...SECURITY, 'Content-Type': 'text/plain; charset=utf-8' }); res.end('Bulunamadı'); }
});

const wss = new WebSocketServer({
  server, path: '/ws', maxPayload: 4096,
  // Başka sitelerin bu sunucuya tarayıcı üzerinden bağlanmasını engelle (harici istemci için ALLOWED_ORIGINS kullan)
  verifyClient: ({ origin, req }) => {
    if (!origin) return true;
    try {
      const u = new URL(origin);
      if (u.host === req.headers.host) return true;
      return ALLOWED_ORIGINS.includes('*') || ALLOWED_ORIGINS.includes(u.origin) || ALLOWED_ORIGINS.includes(u.host);
    } catch { return false; }
  },
});

const players = new Map(); // id -> oyuncu
let nextId = 1;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const num = (v, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const cleanText = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f​-‏‪-‮]/g, '').replace(/\s+/g, ' ').trim().slice(0, max);
const validColor = (c) => typeof c === 'string' && /^#[0-9a-f]{3,6}$/i.test(c);
const cleanLook = (l) => (l && ['shirt', 'pants', 'skin', 'hair'].every((k) => validColor(l[k])) ? { shirt: l.shirt, pants: l.pants, skin: l.skin, hair: l.hair } : null);
const KOD_ALFABE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const cleanKod = (s) => (typeof s === 'string' && /^[A-Z2-9]{6}$/.test(s.trim().toUpperCase()) ? s.trim().toUpperCase() : null);
// Arkadaş kodu, hesaptan sunucu anahtarıyla HMAC ile türetilir: kodu bilmek o kişi gibi bağlanmaya yetmez.
// Sunucu anahtarı kayit/kod-anahtari dosyasında (veya KOD_ANAHTARI ortam değişkeninde) durur; değişirse herkesin kodu değişir.
const KOD_ANAHTAR_DOSYA = path.join(ROOT, 'kayit', 'kod-anahtari');
let kodAnahtari = process.env.KOD_ANAHTARI || '';
if (!kodAnahtari) try { kodAnahtari = readFileSync(KOD_ANAHTAR_DOSYA, 'utf8').trim(); } catch { /* ilk çalıştırma */ }
if (!kodAnahtari) {
  kodAnahtari = randomBytes(32).toString('hex');
  try { mkdirSync(path.dirname(KOD_ANAHTAR_DOSYA), { recursive: true }); writeFileSync(KOD_ANAHTAR_DOSYA, kodAnahtari, { mode: 0o600 }); }
  catch (e) { console.warn('Kod anahtarı kaydedilemedi, sunucu yeniden başlayınca arkadaş kodları değişir:', e.message); }
}
function hesaptanKod(s) {
  const h = createHmac('sha256', kodAnahtari).update(s).digest();
  let k = '';
  for (let i = 0; i < 6; i++) k += KOD_ALFABE[h[i] & 31];
  return k;
}
function yeniKod() {
  for (let d = 0; d < 20; d++) {
    let k = '';
    for (let i = 0; i < 6; i++) k += KOD_ALFABE[Math.floor(Math.random() * KOD_ALFABE.length)];
    if (![...players.values()].some((p) => p.kod === k)) return k;
  }
  return 'YTU' + String(nextId % 1000).padStart(3, '2');
}
const sendTo = (p, o) => p && p.ws.readyState === 1 && p.ws.send(JSON.stringify(o));
const arkadasMi = (a, b) => Boolean(a && b && a !== b && ((a.ark.has(b.id) && b.ark.has(a.id)) || (a.kayitliArk.has(b.kod) && b.kayitliArk.has(a.kod))));
function arkadasYap(a, b) {
  a.ark.add(b.id); b.ark.add(a.id);
  a.kayitliArk.add(b.kod); b.kayitliArk.add(a.kod);
  a.istek.delete(b.id); b.istek.delete(a.id);
  sendTo(a, { t: 'ark_ekle', p: { id: b.id, name: b.name, fak: b.fak, kod: b.kod } });
  sendTo(b, { t: 'ark_ekle', p: { id: a.id, name: a.name, fak: a.fak, kod: a.kod } });
}
const pub = (p) => ({ id: p.id, kod: p.kod, onay: p.onay, name: p.name, fak: p.fak, look: p.look, x: p.x, z: p.z, r: p.r, h: p.h, v: p.v, puan: p.puan, pomo: p.pomo, otur: p.otur && { s: p.otur.s, t0: p.otur.t0 }, emote: p.emote, altin: p.altin });

// ---------- Ortabahçe bölge hakimiyeti (yalnızca bellekte, kaydedilmez) ----------
let zone = { o: null, c: {} };
const sameCounts = (a, b) => {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
};

// ---------- Ağaç süsleri ----------
let trees = [], duraklar = [], sahalar = [];
try { const cd = JSON.parse(readFileSync(path.join(PUB, 'campus-data.json'), 'utf8')); trees = cd.bigTrees || []; duraklar = cd.duraklar || []; sahalar = topSahalari(cd); } catch { console.warn('campus-data.json okunamadı: süs ağacı yok'); }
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

// Usta Kaptan: durakta duran şoförün otobüsüne binen/inen her yolcu için +1 (aynı yolcu-durak-iş 60 sn'de bir)
function kaptanPuani(yolcu, tur, x, z) {
  let sofor = null, bd = YOLCU_YAKIN;
  for (const p of players.values()) if (p !== yolcu && p.v === 3) { const d = Math.hypot(p.x - x, p.z - z); if (d < bd) { bd = d; sofor = p; } }
  if (!sofor || sofor.m >= DUR_HIZ) return;
  const durak = yakinDurak(duraklar, sofor.x, sofor.z); if (!durak) return;
  const key = `${yolcu.id}:${durak.id}:${tur}`, now = Date.now();
  if (now - (sofor.odul.get(key) || 0) < 60000) return;
  sofor.odul.set(key, now); sofor.puan++;
  broadcast({ t: 'kaptan', id: sofor.id, puan: sofor.puan, durak: durak.ad, yolcu: yolcu.name, tur });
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

// ---------- Sahalardaki toplar (yalnızca bellekte) ----------
const toplar = sahalar.map((s) => ({ s, b: yeniTop(s), skor: { A: 0, B: 0 }, sifirla: 0, son: 0, kirli: false, ani: false, sonKim: '' }));
const r2 = (v) => Math.round(v * 100) / 100;
const topWire = (t) => [t.s.id, r2(t.b.x), r2(t.b.z), r2(t.b.y), r2(t.b.vx), r2(t.b.vz), r2(t.b.vy)];
let topTik = 0;
setInterval(() => {
  const now = Date.now();
  for (const t of toplar) {
    if (hareketli(t.b)) {
      t.kirli = true;
      for (let i = 0; i < 2; i++) {
        const o = topAdim(t.s, t.b, 1 / 60);
        if (o && !t.sifirla) {
          const tk = o.gol || o.sayi; t.skor[tk]++; t.sifirla = now + (o.gol ? 2500 : 1200);
          broadcast({ t: 'gol', b: t.s.id, gol: Boolean(o.gol), takim: tk, skor: [t.skor.A, t.skor.B], kim: t.sonKim });
        }
      }
    }
    if (t.sifirla && now > t.sifirla) { t.sifirla = 0; if (t.s.tur === 'futbol') { t.b = yeniTop(t.s); t.ani = t.kirli = true; } }
    if (t.son && now - t.son > 180000) {
      if (t.skor.A || t.skor.B) { t.skor = { A: 0, B: 0 }; broadcast({ t: 'skor', b: t.s.id, skor: [0, 0] }); }
      t.son = 0;
    } // 3 dk kimse oynamazsa skor sıfırlanır ve istemcilere bildirilir
  }
  if (++topTik % 3 === 0) {
    const b = toplar.filter((t) => t.kirli);
    if (b.length) { broadcast({ t: 'top', b: b.map(topWire), ani: b.some((t) => t.ani) }); for (const t of b) t.kirli = t.ani = false; }
  }
}, 1000 / 30);

function broadcast(obj, except) { const s = JSON.stringify(obj); for (const p of players.values()) if (p !== except && p.ws.readyState === 1) p.ws.send(s); }

// ---------- Davutpaşa Fırtınası ----------
const firtina = createStormScheduler({
  immediate: Boolean(process.env.RUZGAR_TEST),
  delayMs: process.env.RUZGAR_GECIKME_MS ? Number(process.env.RUZGAR_GECIKME_MS) : undefined,
  durationMs: process.env.RUZGAR_SURE_MS ? Number(process.env.RUZGAR_SURE_MS) : undefined,
  intervalMs: process.env.RUZGAR_ARALIK_MS ? Number(process.env.RUZGAR_ARALIK_MS) : undefined,
  onChange: (storm) => broadcast({ t: 'wind', storm }),
});

wss.on('connection', (ws, req) => {
  let me = null, budget = 60, alive = true, authIs = false;
  const ra = req.socket.remoteAddress || '';
  const ip = (/^(::1|127\.|::ffff:127\.)/.test(ra) && typeof req.headers['cf-connecting-ip'] === 'string') ? req.headers['cf-connecting-ip'].slice(0, 64) : ra;
  ws.on('error', () => {});
  ws.on('pong', () => { alive = true; });
  const hb = setInterval(() => { if (!alive) return ws.terminate(); alive = false; ws.ping(); }, 30000);
  const refill = setInterval(() => { budget = 60; }, 1000);
  const send = (o) => ws.readyState === 1 && ws.send(JSON.stringify(o));

  ws.on('message', (raw) => {
    if (--budget < 0) return ws.close(1008, 'çok hızlı');
    let m; try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    if (!me) {
      // Giriş / kayıt / çıkış: bağlantı başına tek işlem, cevaptan sonra bağlantı kapanır
      if (m.t === 'kayit' || m.t === 'giris' || m.t === 'cikis' || m.t === 'sifre_kod' || m.t === 'sifre_yeni') {
        if (authIs) return; authIs = true;
        const bitir = (o) => { send({ t: 'hesap', ...o }); ws.close(); };
        if (m.t === 'cikis') { hesaplar.cikis(m.token); return bitir({ cikis: true }); }
        if (!ipIzin(ip)) return bitir({ hata: 'Çok fazla deneme yaptın; biraz sonra tekrar dene.' });
        if (m.t === 'sifre_kod') {
          const r = hesaplar.sifreKodu(m.kad);
          if (r.kod) mailGonder(r.mail, r.kod, 'sifre').catch((e) => console.warn('Şifre maili gönderilemedi:', e.message));
          return bitir({ sifreKod: true }); // hesap var mı yok mu belli olmasın: her zaman aynı cevap
        }
        if (m.t === 'sifre_yeni') {
          hesaplar.sifreSifirla(m.kad, m.kod, m.sifre)
            .then(bitir, (e) => bitir({ hata: e.message === 'mesgul' ? 'Sunucu şu an meşgul, birkaç saniye sonra tekrar dene.' : 'Bir hata oluştu.' }));
          return;
        }
        (m.t === 'kayit' ? hesaplar.kayit(m.kad, m.sifre) : hesaplar.giris(m.kad, m.sifre))
          .then(bitir, (e) => bitir({ hata: e.message === 'mesgul' ? 'Sunucu şu an meşgul, birkaç saniye sonra tekrar dene.' : 'Bir hata oluştu.' }));
        return;
      }
      if (m.t !== 'hello') return;
      const oturum = hesaplar.oturumBul(m.token);
      if (!oturum) { send({ t: 'error', oturum: true, text: 'Oturumun geçersiz ya da süresi dolmuş; yeniden giriş yap.' }); return ws.close(); }
      if (players.size >= MAX_PLAYERS) { send({ t: 'error', text: 'Kampüs şu an dolu, biraz sonra tekrar dene.' }); return ws.close(); }
      const name = oturum.h.kad; // görünen ad hesabın kullanıcı adıdır
      const fak = fakulteTemizle(m.fak, 'misafir');
      // Kod hesaptan türetilir; istemcinin bildirdiği kod dikkate alınmaz
      let kod = hesaptanKod('hesap:' + oturum.key), kodGecici = false;
      if ([...players.values()].some((p) => p.kod === kod)) { kodGecici = true; kod = yeniKod(); } // aynı hesap 2. sekmede
      const kayitliArk = new Set(Array.isArray(m.ark) ? m.ark.map(cleanKod).filter((k) => k && k !== kod).slice(0, 80) : []);
      me = { id: nextId++, hesap: oturum.key, onay: Boolean(oturum.h.onay), kod, kodGecici, ws, name, fak, look: cleanLook(m.look) || { shirt: '#1d3466', pants: '#2b3a55', skin: '#e0b48f', hair: '#1e1a17' }, x: 0, z: 0, r: 0, m: 0, h: 0, v: 0, dirty: true, lastChat: 0, lastOrn: 0, puan: 0, odul: new Map(), lastTepki: 0, pomo: 0, otur: null, emote: -1, lastEmote: 0, lastTekme: 0, altin: m.altin === true, ark: new Set(), kayitliArk, istek: new Set(), lastArk: 0, lastDm: 0 };
      send({ t: 'welcome', id: me.id, name: me.name, kod: me.kod, kodGecici, onay: me.onay, mail: oturum.h.onay ? maskeMail(oturum.h.mail) : null, now: Date.now(), players: [...players.values()].map(pub), orn: ornaments.map(ornWire), zone, wind: firtina.get(), pomoMs: POMO, molaMs: MOLA, top: toplar.map(topWire), skor: toplar.map((t) => [t.skor.A, t.skor.B]) });
      players.set(me.id, me);
      broadcast({ t: 'join', p: pub(me) }, me);
      return;
    }
    if (m.t === 's') {
      const prevV = me.v, px = me.x, pz = me.z;
      me.x = clamp(num(m.x), BOX.minX, BOX.maxX); me.z = clamp(num(m.z), BOX.minZ, BOX.maxZ);
      me.r = clamp(num(m.r), -50, 50); me.m = clamp(num(m.m), 0, 40);
      me.h = clamp(num(m.h), 0, 250); me.v = clamp(Math.trunc(num(m.v)), 0, 4); me.dirty = true;
      if (prevV !== me.v && (prevV === 4 || me.v === 4)) kaptanPuani(me, prevV === 4 ? 'in' : 'bin', prevV === 4 ? px : me.x, prevV === 4 ? pz : me.z); // h: yerden yükseklik, v: 0 yürü 1 scooter 2 halı 3 ring şoförü 4 ring yolcusu
      if (me.otur && (me.v !== 0 || Math.hypot(me.x - KOLTUKLAR[me.otur.s].x, me.z - KOLTUKLAR[me.otur.s].z) > 2)) kalk(me); // yerinden kalktı
      if (me.emote >= 0 && (me.v !== 0 || me.m > 0.2)) me.emote = -1; // hareket edince emote biter
    } else if (m.t === 'emote') {
      const now = Date.now(), e = Number.isInteger(m.e) && m.e >= -1 && m.e < EMOTELER.length ? m.e : null;
      if (e === null || now - me.lastEmote < EMOTE_ARALIK - 100 || (e >= 0 && (me.v !== 0 || me.otur))) return;
      me.lastEmote = now; me.emote = e;
      broadcast({ t: 'emote', id: me.id, e });
    } else if (m.t === 'tekme') {
      if (!Number.isInteger(m.b)) return;
      const t = toplar[m.b], now = Date.now();
      if (!t || me.v !== 0 || now - me.lastTekme < 100) return;
      if (Math.hypot(me.x - t.b.x, me.z - t.b.z) > SUT_YAKIN + 2.5 || t.b.y > 2) return; // oyuncunun bilinen konumu biraz geride olabilir
      me.lastTekme = now; Object.assign(t.b, temizTekme(m)); t.sonKim = me.name; t.son = now; t.kirli = true;
    } else if (m.t === 'altin') {
      if (!me.altin) { me.altin = true; broadcast({ t: 'altin', id: me.id }); }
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
    } else if (m.t === 'tepki') {
      const k = m.k, now = Date.now();
      if (!(k === 0 || k === 1 ? me.v === 4 : k === 2 && me.v === 3) || now - me.lastTepki < TEPKI_ARALIK) return;
      me.lastTepki = now;
      broadcast({ t: 'tepki', id: me.id, k });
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
    } else if (m.t === 'ark_istek') {
      const now = Date.now();
      if (now - me.lastArk < 1200) return send({ t: 'error', text: 'Biraz bekle, çok sık istek gönderiyorsun.' });
      const kod = cleanKod(m.kod);
      const hedef = Number.isInteger(m.to) ? players.get(m.to) : (kod ? [...players.values()].find((p) => p.kod === kod) : null);
      if (!hedef) return send({ t: 'error', text: 'Bu oyuncu şu an kampüste değil.' });
      if (hedef === me) return send({ t: 'error', text: 'Kendine arkadaşlık isteği gönderemezsin 🙂' });
      if (arkadasMi(me, hedef)) return send({ t: 'error', text: `${hedef.name} zaten arkadaşın.` });
      if (me.istek.has(hedef.id)) { me.lastArk = now; arkadasYap(me, hedef); return; }
      if (hedef.istek.has(me.id)) return send({ t: 'error', text: `${hedef.name} adlı oyuncuya zaten istek gönderdin.` });
      if (hedef.istek.size >= 20) return send({ t: 'error', text: `${hedef.name} şu an çok fazla istek bekliyor.` });
      me.lastArk = now;
      hedef.istek.add(me.id);
      sendTo(hedef, { t: 'ark_istek', from: me.id, name: me.name, fak: me.fak, kod: me.kod });
      send({ t: 'ark_gonderildi', to: hedef.id, name: hedef.name, kod: hedef.kod });
    } else if (m.t === 'ark_cevap') {
      if (!Number.isInteger(m.from) || !me.istek.has(m.from)) return;
      me.istek.delete(m.from);
      const gonderen = players.get(m.from);
      if (m.kabul === true) {
        if (!gonderen) return send({ t: 'error', text: 'İsteği gönderen oyuncu kampüsten ayrılmış.' });
        arkadasYap(me, gonderen);
      } else if (gonderen) {
        sendTo(gonderen, { t: 'ark_red', id: me.id, name: me.name });
      }
    } else if (m.t === 'ark_sil') {
      const kod = cleanKod(m.kod);
      const hedef = Number.isInteger(m.id) ? players.get(m.id) : (kod ? [...players.values()].find((p) => p.kod === kod) : null);
      if (kod) me.kayitliArk.delete(kod);
      if (hedef && hedef !== me) {
        me.ark.delete(hedef.id); me.kayitliArk.delete(hedef.kod);
        hedef.ark.delete(me.id); hedef.kayitliArk.delete(me.kod);
        sendTo(hedef, { t: 'ark_sil', id: me.id, kod: me.kod, name: me.name });
      }
    } else if (m.t === 'mail_kod') {
      const r = hesaplar.mailKodu(me.hesap, m.mail);
      if (r.hata) return send({ t: 'mail_durum', hata: r.hata });
      mailGonder(r.mail, r.kod).then(
        () => send({ t: 'mail_durum', gonderildi: maskeMail(r.mail) }),
        (e) => { console.warn('Mail gönderilemedi:', e.message); send({ t: 'mail_durum', hata: 'Mail gönderilemedi, biraz sonra tekrar dene.' }); });
    } else if (m.t === 'mail_onay') {
      const r = hesaplar.mailOnayla(me.hesap, m.kod);
      if (r.hata) return send({ t: 'mail_durum', hata: r.hata });
      for (const p of players.values()) if (p.hesap === me.hesap) { p.onay = true; sendTo(p, { t: 'mail_durum', onay: true, mail: r.mail }); }
      for (const p of players.values()) if (p.hesap === me.hesap) broadcast({ t: 'onay', id: p.id });
    } else if (m.t === 'dm') {
      const now = Date.now();
      if (now - me.lastDm < 600) return send({ t: 'error', text: 'Biraz yavaş yaz 🙂' });
      if (!Number.isInteger(m.to)) return;
      const hedef = players.get(m.to);
      if (!hedef || hedef === me) return send({ t: 'error', text: 'Bu arkadaşın şu an çevrimdışı.' });
      if (!arkadasMi(me, hedef)) return send({ t: 'error', text: 'Özel mesaj göndermek için arkadaş olmalısınız.' });
      if (!me.onay) return send({ t: 'error', text: '✉️ DM göndermek için öğrenci mailini doğrula (👥 Arkadaşlar panelinden).' });
      if (!hedef.onay) return send({ t: 'error', text: `${hedef.name} henüz öğrenci mailini doğrulamadı; DM alamıyor.` });
      const text = cleanText(m.text, 240); if (!text) return;
      me.lastDm = now;
      sendTo(hedef, { t: 'dm', from: me.id, to: hedef.id, name: me.name, fak: me.fak, kod: me.kod, text, ts: now });
      send({ t: 'dm', from: me.id, to: hedef.id, name: hedef.name, fak: hedef.fak, kod: hedef.kod, text, ts: now, mine: true });
    }
  });
  ws.on('close', () => {
    clearInterval(hb); clearInterval(refill);
    if (me?.otur) kalk(me);
    if (me && players.delete(me.id)) {
      const prefix = `${me.id}:`;
      for (const p of players.values()) {
        p.ark.delete(me.id);
        p.istek.delete(me.id);
        for (const k of p.odul.keys()) if (k.startsWith(prefix)) p.odul.delete(k);
      }
      broadcast({ t: 'leave', id: me.id });
    }
  });
});

// Saniyede 10 kez değişen konumları gönder
setInterval(() => {
  const p = [];
  for (const pl of players.values()) if (pl.dirty) { p.push([pl.id, pl.x, pl.z, pl.r, pl.m, pl.h, pl.v]); pl.dirty = false; }
  if (p.length) broadcast({ t: 'snap', p });
}, 100);

// 1,5 saniyede bir Ortabahçe bölge hakimiyetini hesapla
setInterval(() => {
  const next = hakimiyetHesapla(players.values(), zone.o);
  const ownerChanged = next.o !== zone.o;
  if (!ownerChanged && sameCounts(next.c, zone.c)) return;
  const prev = zone.o;
  zone = next;
  broadcast({ t: 'zone', o: zone.o, c: zone.c });
  if (ownerChanged && zone.o) {
    const text = hakimiyetMesaji(zone.o, prev);
    if (text) broadcast({ t: 'sys', text });
  }
}, 1500);

server.listen(PORT, () => console.log(`YTÜ kampüsü: http://localhost:${PORT}`));
