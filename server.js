// Statik dosya sunucusu + çok oyunculu WebSocket (/ws).
// Yalnızca ağaç süsleri (tür, renk, konum) kayit/susler.json dosyasında saklanır; başka hiçbir şey kaydedilmez.
// Çalıştır: npm run build && npm start   (PORT ortam değişkeni, varsayılan 8080)
import http from 'node:http';
import { readFile, writeFile, mkdir, rename, stat } from 'node:fs/promises';
import { readFileSync, writeFileSync, mkdirSync, unlinkSync } from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';
import { gzip } from 'node:zlib';
import { promisify } from 'node:util';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { createHesaplar, mailGonder, maskeMail, kadKey } from './hesap.js';
import { createEkonomi } from './ekonomi.js';
import { ARAC, VARDIYA_MS, SOFOR_PAY, YOLCULUK_MIN_MS, SOFOR_CIFT_SAAT, UYARI_MS, ODUL, MAC_OYUNCU, DM_ESIK, DM_UCRET, DM_BEKLEME_MS, YEMEK_UCRET, MAMA_UCRET, aksTemizle } from './src/ekonomi-ortak.js';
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
// Kalıcı veriler (KAYIT_DIR ile değiştirilebilir; testler ayrı klasör kullanır)
const KAYIT_DIR = process.env.KAYIT_DIR ? path.resolve(process.env.KAYIT_DIR) : path.join(ROOT, 'kayit');
const KAYIT = path.join(KAYIT_DIR, 'susler.json');
const hesaplar = createHesaplar(path.join(KAYIT_DIR, 'hesaplar.json'));
const eko = createEkonomi({ hesaplar, defterDosya: path.join(KAYIT_DIR, 'kk-defter.jsonl') });
// Davetle kayıt: IP başına günde en fazla 3 (davet kodundan toplu hesap açılıp halı süresi toplanmasın)
const davetIp = new Map();
const dmIstek = new Map(); // "gönderenHesap>alanHesap" -> { t, from }  (paralı DM isteği; para kabul edilince kesilir)
setInterval(() => {
  const t = Date.now();
  for (const [k, v] of davetIp) if (t - v.t0 > 86_400_000) davetIp.delete(k);
  for (const [k, v] of dmIstek) if (t - v.t > DM_BEKLEME_MS) dmIstek.delete(k);
}, 600_000);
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
const KOD_ANAHTAR_DOSYA = path.join(KAYIT_DIR, 'kod-anahtari');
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
// Davet kodu = hesabın arkadaş kodu. Koddan hesabı bulmak için önbellek (bulunamazsa yeniden kurulur)
const kodHesap = new Map();
function koddanHesap(kod) {
  if (!kod) return null;
  if (!kodHesap.has(kod)) { kodHesap.clear(); for (const [key] of hesaplar.hepsi()) kodHesap.set(hesaptanKod('hesap:' + key), key); }
  return kodHesap.get(kod) || null;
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
const pub = (p) => ({ id: p.id, kod: p.kod, onay: p.onay, name: p.name, fak: p.fak, look: p.look, aks: p.aks, x: p.x, z: p.z, r: p.r, h: p.h, v: p.v, puan: p.puan, pomo: p.pomo, otur: p.otur && { s: p.otur.s, t0: p.otur.t0 }, emote: p.emote, altin: p.altin });

// ---------- Kampüs Kuruşu: bildirim, araç ücretleri ----------
// Hesabın açık tüm sekmelerine güncel cüzdanı gönder (d: değişim, text: sohbete düşecek açıklama)
function kkBildir(key, d = 0, text = '') {
  const durum = eko.durum(key); if (!durum) return;
  for (const p of players.values()) if (p.hesap === key) sendTo(p, { t: 'kk', ...durum, d, text });
}
const sureYaz = (ms) => { const s = Math.ceil(ms / 1000); return s >= 60 ? `${Math.floor(s / 60)} dk${s % 60 ? ' ' + (s % 60) + ' sn' : ''}` : `${s} sn`; };
// Araç oturumu: p.arac = { v, t0, dk (ödenen dakika), bedava (ücretsiz halı süresi kullanılıyor), son (son tik), uyari, sofor, soforHesap, durak0 }
// Binmeyi başlat; hata metni ya da null döner
function aracBasla(p, v, soforId) {
  const a = ARAC[v]; if (!a) return 'Geçersiz araç.';
  // Hesap başına aynı anda tek araç: başka sekmedeki aracı bitir
  for (const q of players.values()) if (q !== p && q.hesap === p.hesap && q.arac) { q.v = 0; q.dirty = true; aracBitir(q, 'Hesabın başka bir sekmede araca bindi; buradaki aracın durdu.'); }
  const now = Date.now(), x = eko.e(p.hesap);
  let ucret = a.acilis, bedava = false, sofor = null, durak0 = null, not = '';
  if (v === 2 && x.haliMs > 0) { ucret = 0; bedava = true; not = `🧞 Ücretsiz halı süren: ${sureYaz(x.haliMs)}`; }
  if (v === 3 && x.vardiya > now) { ucret = 0; not = `🚌 Vardiyan sürüyor (${sureYaz(x.vardiya - now)} daha ücretsiz binebilirsin)`; }
  if (v === 4) {
    sofor = players.get(soforId);
    if (!sofor || sofor === p || sofor.v !== 3) return 'Bu ring artık sürülmüyor.';
    if (Math.hypot(sofor.x - p.x, sofor.z - p.z) > 12) return 'Ringe binmek için yanına git.';
    if (sofor.m >= DUR_HIZ) return 'Ring dururken binebilirsin.';
    durak0 = yakinDurak(duraklar, sofor.x, sofor.z)?.id || null;
  }
  if (ucret && !eko.harca(p.hesap, ucret, 'arac' + v)) return `Bakiyen yetmiyor: ${a.ad} ${ucret} KK.`;
  if (v === 3 && ucret) { x.vardiya = now + VARDIYA_MS; not = `🚌 Vardiya başladı: 30 dk boyunca ringe ücretsiz binersin. Yolcu başına +${SOFOR_PAY} KK.`; }
  p.arac = { v, t0: now, dk: 0, bedava, son: now, uyari: 0, sofor: sofor?.id || 0, soforHesap: sofor?.hesap || null, durak0 };
  p.v = v; p.dirty = true;
  if (v === 4) kaptanPuani(p, 'bin', p.x, p.z);
  if (ucret || bedava) kkBildir(p.hesap, -ucret, ucret ? `${a.ad}: -${ucret} KK${a.dakika ? ` · sonra dakikası ${a.dakika} KK` : ''}` : '');
  return { not };
}
// İnince: ring yolcusuysa şoför payı (en az 1 durak ve 30 sn yolculuk, aynı ikiliden saatte en fazla 2)
const DK_MS = Number(process.env.ARAC_DK_MS) > 0 ? Number(process.env.ARAC_DK_MS) : 60_000; // test için kısaltılabilir
const ciftOdul = new Map(); // "şoför|yolcu" -> [zamanlar]
function aracBitir(p, neden = '', x = p.x, z = p.z) {
  const a = p.arac; if (!a) return;
  p.arac = null;
  if (a.bedava) eko.haliHarca(p.hesap, Math.max(0, Date.now() - a.son)); // son tikten inişe kadar geçen ücretsiz süre
  if (a.v === 4) kaptanPuani(p, 'in', x, z);
  if (a.v === 4 && a.soforHesap && a.soforHesap !== p.hesap) {
    const sofor = players.get(a.sofor), now = Date.now();
    const durak1 = sofor ? yakinDurak(duraklar, sofor.x, sofor.z)?.id || null : null;
    if (a.durak0 && durak1 && durak1 !== a.durak0 && now - a.t0 >= YOLCULUK_MIN_MS) {
      const k = a.soforHesap + '|' + p.hesap, l = (ciftOdul.get(k) || []).filter((t) => now - t < 3_600_000);
      if (l.length < SOFOR_CIFT_SAAT) {
        l.push(now); ciftOdul.set(k, l);
        const m = eko.kazan(a.soforHesap, SOFOR_PAY, 'sofor');
        if (m) kkBildir(a.soforHesap, m, `🚌 ${p.name} yolculuğunu tamamladı: +${m} KK`);
      }
    }
  }
  if (neden) sendTo(p, { t: 'arac_bitti', v: a.v, text: neden });
}
setInterval(() => {
  const now = Date.now();
  for (const [k, l] of ciftOdul) if (!l.some((t) => now - t < 3_600_000)) ciftOdul.delete(k);
  for (const p of players.values()) {
    const a = p.arac; if (!a) continue;
    const dt = now - a.son; a.son = now;
    if (a.bedava) {
      const kalan = eko.haliHarca(p.hesap, dt);
      if (kalan <= 0) { a.bedava = false; a.t0 = now - DK_MS; a.dk = 0; kkBildir(p.hesap, 0, `🧞 Ücretsiz halı süren bitti; bundan sonra dakikası ${ARAC[2].dakika} KK.`); }
      continue;
    }
    const birim = ARAC[a.v].dakika; if (!birim) continue;
    const gereken = Math.floor((now - a.t0) / DK_MS);
    while (a.dk < gereken) {
      if (!eko.harca(p.hesap, birim, 'arac' + a.v + '_dk')) break;
      a.dk++; a.uyari = 0; kkBildir(p.hesap, -birim);
    }
    if (a.dk < gereken) {
      if (!a.uyari) { a.uyari = now + UYARI_MS; sendTo(p, { t: 'kk_uyari', v: a.v, sn: UYARI_MS / 1000 }); }
      else if (now > a.uyari) { p.v = 0; p.dirty = true; aracBitir(p, `💸 Bakiyen bitti; ${ARAC[a.v].ad} ${a.v === 2 ? 'yavaşça yere iniyor' : 'durdu'}.`); }
    }
  }
}, 1000);

// ---------- Ortabahçe bölge hakimiyeti (yalnızca bellekte, kaydedilmez) ----------
let zone = { o: null, c: {} };
const sameCounts = (a, b) => {
  const ka = Object.keys(a), kb = Object.keys(b);
  return ka.length === kb.length && ka.every((k) => a[k] === b[k]);
};

// ---------- Ağaç süsleri ----------
let trees = [], duraklar = [], sahalar = [], binalar = [];
try {
  const cd = JSON.parse(readFileSync(path.join(PUB, 'campus-data.json'), 'utf8')); trees = cd.bigTrees || []; duraklar = cd.duraklar || []; sahalar = topSahalari(cd);
  // Keşif ödülü için adı olan binalar: merkez ve yarıçap (bina çevresine 12 m yaklaşınca keşfedilmiş sayılır)
  const adli = new Map();
  for (const b of cd.buildings || []) {
    if (!b.n || !Array.isArray(b.p) || !b.p.length) continue;
    const cx = b.p.reduce((s, q) => s + q[0], 0) / b.p.length, cz = b.p.reduce((s, q) => s + q[1], 0) / b.p.length;
    const r = Math.max(...b.p.map((q) => Math.hypot(q[0] - cx, q[1] - cz)));
    const o = adli.get(b.n); // aynı adlı parçalar tek bina sayılır
    if (o) o.p.push({ cx, cz, r }); else adli.set(b.n, { ad: b.n, p: [{ cx, cz, r }] });
  }
  binalar = [...adli.values()];
} catch { console.warn('campus-data.json okunamadı: süs ağacı yok'); }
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
    if (tamam > p.otur.n) {
      const yeni = tamam - p.otur.n;
      p.pomo += yeni; p.otur.n = tamam; broadcast({ t: 'pomo', id: p.id, n: p.pomo });
      // Aynı hesabın iki sekmesi aynı anda çalışıyorsa yalnızca ilk oturan kazanır
      if ([...players.values()].some((q) => q !== p && q.hesap === p.hesap && q.otur && q.otur.t0 < p.otur.t0)) continue;
      const m = eko.kazan(p.hesap, ODUL.pomodoro * yeni, 'pomodoro');
      kkBildir(p.hesap, m, m ? `📚 Pomodoro tamam: +${m} KK` : '📚 Pomodoro tamam (bugünkü kazanç tavanına ulaştın)');
    }
  }
}, 2000);

// ---------- Sahalardaki toplar (yalnızca bellekte) ----------
const toplar = sahalar.map((s) => ({ s, b: yeniTop(s), skor: { A: 0, B: 0 }, sifirla: 0, son: 0, kirli: false, ani: false, sonKim: '', sonKimId: 0, dokunan: new Map() /* hesap -> son dokunuş */ }));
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
          // KK: son 2 dk'da topa en az 4 farklı hesap dokunduysa (2'ye 2 maç) golü atana
          const atan = players.get(t.sonKimId);
          const hesaplarSahada = new Set([...t.dokunan].filter(([, z]) => now - z < 120_000).map(([k]) => k));
          const onayliSahada = [...hesaplarSahada].filter((k) => hesaplar.hesap(k)?.onay).length;
          if (atan && hesaplarSahada.size >= MAC_OYUNCU && onayliSahada >= 2) { // yan hesaplarla kasılmasın: en az 2'si doğrulanmış
            const m = eko.kazan(atan.hesap, o.gol ? ODUL.gol : ODUL.sayi, o.gol ? 'gol' : 'sayi');
            if (m) kkBildir(atan.hesap, m, `${o.gol ? '⚽ Gol' : '🏀 Sayı'}: +${m} KK`);
          }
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

  // Mesaj işleyicisi: beklenmedik girdi sunucuyu çökertmesin
  ws.on('message', (raw) => { try { mesaj(raw); } catch (e) { console.warn('Mesaj işlenemedi:', e.message); } });
  const mesaj = (raw) => {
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
        // Davet kodu (isteğe bağlı): doğrulanmış bir hesabın arkadaş kodu olmalı
        let davetKey = null;
        if (m.t === 'kayit' && m.davet) {
          davetKey = koddanHesap(cleanKod(m.davet));
          if (!davetKey || !hesaplar.hesap(davetKey)?.onay) return bitir({ hata: 'Davet kodu geçersiz: yalnızca öğrenci maili doğrulanmış oyuncuların kodu davet olarak geçer. Kodu silip de kayıt olabilirsin.' });
          const d = davetIp.get(ip);
          if (d && d.n >= 3) return bitir({ hata: 'Bu bağlantıdan bugün çok fazla davetli hesap açıldı. Davet kodunu silip kayıt olabilirsin.' });
        }
        if (davetKey) { const d = davetIp.get(ip); if (d) d.n++; else davetIp.set(ip, { t0: Date.now(), n: 1 }); } // eşzamanlı isteklerde sınır aşılmasın
        (m.t === 'kayit' ? hesaplar.kayit(m.kad, m.sifre) : hesaplar.giris(m.kad, m.sifre))
          .then((r) => {
            if (m.t === 'kayit' && r.token) {
              const key = kadKey(m.kad);
              eko.e(key); kodHesap.clear(); // başlangıç parası; kod önbelleği yeni hesabı da görsün
              if (davetKey) r.davetHali = eko.davetKayit(key, davetKey);
            } else if (davetKey) { const d = davetIp.get(ip); if (d) d.n = Math.max(0, d.n - 1); } // kayıt olmadı: sayacı geri al
            bitir(r);
          }, (e) => bitir({ hata: e.message === 'mesgul' ? 'Sunucu şu an meşgul, birkaç saniye sonra tekrar dene.' : 'Bir hata oluştu.' }));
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
      me = { id: nextId++, hesap: oturum.key, onay: Boolean(oturum.h.onay), kod, kodGecici, ws, name, fak, look: cleanLook(m.look) || { shirt: '#1d3466', pants: '#2b3a55', skin: '#e0b48f', hair: '#1e1a17' }, x: 0, z: 0, r: 0, m: 0, h: 0, v: 0, dirty: true, lastChat: 0, lastOrn: 0, puan: 0, odul: new Map(), lastTepki: 0, pomo: 0, otur: null, emote: -1, lastEmote: 0, lastTekme: 0, altin: m.altin === true, ark: new Set(), kayitliArk, istek: new Set(), lastArk: 0, lastDm: 0, arac: null, lastAracRed: 0, lastHarca: 0, aks: { ...eko.e(oturum.key).aks }, kesifT: 0 };
      send({ t: 'welcome', id: me.id, name: me.name, kod: me.kod, kodGecici, onay: me.onay, mail: oturum.h.onay ? maskeMail(oturum.h.mail) : null, kk: eko.durum(me.hesap), davetKod: hesaptanKod('hesap:' + oturum.key), now: Date.now(), players: [...players.values()].map(pub), orn: ornaments.map(ornWire), zone, wind: firtina.get(), pomoMs: POMO, molaMs: MOLA, top: toplar.map(topWire), skor: toplar.map((t) => [t.skor.A, t.skor.B]) });
      players.set(me.id, me);
      broadcast({ t: 'join', p: pub(me) }, me);
      for (const p of players.values()) if (p !== me && eko.dmIzinli(me.hesap, p.hesap)) { sendTo(me, { t: 'dm_izin', id: p.id }); sendTo(p, { t: 'dm_izin', id: me.id }); }
      const g = eko.girisOdulu(me.hesap);
      if (g) kkBildir(me.hesap, g.kk, g.kk ? `☀️ Günlük giriş ödülü: +${g.kk} KK${g.seri > 1 ? ` (${g.seri} gündür üst üste!)` : ''}` : '');
      return;
    }
    if (m.t === 's') {
      const px = me.x, pz = me.z;
      me.x = clamp(num(m.x), BOX.minX, BOX.maxX); me.z = clamp(num(m.z), BOX.minZ, BOX.maxZ);
      me.r = clamp(num(m.r), -50, 50); me.m = clamp(num(m.m), 0, 40);
      me.h = clamp(num(m.h), 0, 250); me.dirty = true;
      // Araç: yalnızca sunucunun onayladığı (ücreti ödenmiş) araçta görünürsün; yürümeye dönmek her zaman serbest
      const istenen = clamp(Math.trunc(num(m.v)), 0, 4);
      if (istenen === 0 && me.arac) aracBitir(me, '', px, pz);
      me.v = me.arac ? me.arac.v : 0;
      if (me.v !== 2) me.h = Math.min(me.h, 3); // halı yoksa uçamazsın (zıplama ~1 m)
      me.m = Math.min(me.m, [16, 16, 40, 20, 20][me.v]);
      if (istenen !== me.v && Date.now() - me.lastAracRed > 3000) { me.lastAracRed = Date.now(); sendTo(me, { t: 'arac_bitti', v: istenen, sessiz: true }); }
      // h: yerden yükseklik, v: 0 yürü 1 scooter 2 halı 3 ring şoförü 4 ring yolcusu (kaptan puanı aracBasla/aracBitir'de)
      if (me.otur && (me.v !== 0 || Math.hypot(me.x - KOLTUKLAR[me.otur.s].x, me.z - KOLTUKLAR[me.otur.s].z) > 2)) kalk(me); // yerinden kalktı
      if (me.emote >= 0 && (me.v !== 0 || me.m > 0.2)) me.emote = -1; // hareket edince emote biter
    } else if (m.t === 'emote') {
      const now = Date.now(), e = Number.isInteger(m.e) && m.e >= -1 && m.e < EMOTELER.length ? m.e : null;
      if (e === null || now - me.lastEmote < EMOTE_ARALIK - 100 || (e >= 0 && (me.v !== 0 || me.otur))) return;
      if (e >= 0 && EMOTELER[e].kilit && !eko.e(me.hesap).env.includes(EMOTELER[e].kilit)) return send({ t: 'error', text: 'Bu emote dükkândan alınır 🛍️' });
      me.lastEmote = now; me.emote = e;
      broadcast({ t: 'emote', id: me.id, e });
    } else if (m.t === 'tekme') {
      if (!Number.isInteger(m.b)) return;
      const t = toplar[m.b], now = Date.now();
      if (!t || me.v !== 0 || now - me.lastTekme < 100) return;
      if (Math.hypot(me.x - t.b.x, me.z - t.b.z) > SUT_YAKIN + 2.5 || t.b.y > 2) return; // oyuncunun bilinen konumu biraz geride olabilir
      me.lastTekme = now; Object.assign(t.b, temizTekme(m)); t.sonKim = me.name; t.sonKimId = me.id; t.son = now; t.kirli = true;
      t.dokunan.set(me.hesap, now); if (t.dokunan.size > 40) for (const [k, z] of t.dokunan) if (now - z > 120_000) t.dokunan.delete(k);
    } else if (m.t === 'arac') {
      // Araca bin (ücret / ücretsiz süre / vardiya) ya da in (v: 0)
      const v = Number.isInteger(m.v) && m.v >= 0 && m.v <= 4 ? m.v : null; if (v === null) return;
      if (v === 0) { if (me.arac) { aracBitir(me); me.v = 0; me.dirty = true; } return send({ t: 'arac_tamam', v: 0 }); }
      if (me.arac?.v === v) return send({ t: 'arac_tamam', v });
      if (me.otur) kalk(me);
      const onceki = me.arac; if (onceki) aracBitir(me);
      const r = aracBasla(me, v, m.sofor);
      if (typeof r === 'string') { me.v = 0; me.dirty = true; return send({ t: 'arac_red', v, text: r }); }
      send({ t: 'arac_tamam', v, text: r.not });
    } else if (m.t === 'harca') {
      // Küçük harcamalar: yemekhane tepsisi, kedi/köpek maması
      const now = Date.now(); if (now - me.lastHarca < 800) return;
      me.lastHarca = now;
      const ucret = m.sey === 'yemek' ? YEMEK_UCRET : m.sey === 'mama' ? MAMA_UCRET : 0; if (!ucret) return;
      if (!eko.harca(me.hesap, ucret, m.sey)) return send({ t: 'harca_red', sey: m.sey, text: `Bakiyen yetmiyor (${ucret} KK gerekli).` });
      kkBildir(me.hesap, -ucret);
      send({ t: 'harca_tamam', sey: m.sey, i: Number.isInteger(m.i) ? m.i : -1 });
    } else if (m.t === 'dukkan_al') {
      const r = eko.satinAl(me.hesap, typeof m.id === 'string' ? m.id : '');
      if (r.hata) return send({ t: 'error', text: r.hata });
      kkBildir(me.hesap, -r.u.fiyat, `🛍️ ${r.u.simge} ${r.u.ad} senin! (-${r.u.fiyat} KK)`);
      if (r.u.yuva !== 'emote') { me.aks = { ...eko.e(me.hesap).aks }; broadcast({ t: 'aks', id: me.id, aks: me.aks }); }
    } else if (m.t === 'giy') {
      const now = Date.now(); if (now - me.lastHarca < 500) return;
      me.lastHarca = now;
      me.aks = eko.giy(me.hesap, m.aks);
      kkBildir(me.hesap);
      broadcast({ t: 'aks', id: me.id, aks: me.aks });
    } else if (m.t === 'dm_izin_iste') {
      // Paralı DM: doğrulanmamış oyuncu (toplam kazancı DM_ESIK'i geçtiyse) arkadaşına istek gönderir; kabul edilince DM_UCRET kesilir
      const hedef = Number.isInteger(m.to) ? players.get(m.to) : null, now = Date.now();
      if (!hedef || hedef === me) return send({ t: 'error', text: 'Bu arkadaşın şu an çevrimdışı.' });
      if (!arkadasMi(me, hedef)) return send({ t: 'error', text: 'DM izni için önce arkadaş olmalısınız.' });
      if ((me.onay && hedef.onay) || eko.dmIzinli(me.hesap, hedef.hesap)) return send({ t: 'error', text: `${hedef.name} ile zaten DM'leşebilirsin.` });
      if (!eko.dmAlabilir(me.hesap)) return send({ t: 'error', text: `DM izni için toplamda ${DM_ESIK} KK kazanmış olmalısın (ya da öğrenci mailini doğrula).` });
      if (eko.bakiye(me.hesap) < DM_UCRET) return send({ t: 'error', text: `Bakiyen yetmiyor (${DM_UCRET} KK gerekli).` });
      if (now - me.lastArk < 1200) return send({ t: 'error', text: 'Biraz bekle.' });
      me.lastArk = now;
      dmIstek.set(me.hesap + '>' + hedef.hesap, { t: now, from: me.id });
      sendTo(hedef, { t: 'dm_izin_istek', from: me.id, name: me.name });
      send({ t: 'sys', text: `✉️ ${hedef.name} adlı arkadaşına DM isteği gönderildi. Kabul ederse ${DM_UCRET} KK kesilir ve 7 gün DM'leşebilirsiniz; etmezse para kesilmez.` });
    } else if (m.t === 'dm_izin_cevap') {
      const gonderen = Number.isInteger(m.from) ? players.get(m.from) : null; if (!gonderen) return send({ t: 'error', text: 'İsteği gönderen oyuncu kampüsten ayrılmış.' });
      const k = gonderen.hesap + '>' + me.hesap, ist = dmIstek.get(k);
      if (!ist || Date.now() - ist.t > DM_BEKLEME_MS) { dmIstek.delete(k); return send({ t: 'error', text: 'Bu DM isteğinin süresi dolmuş.' }); }
      dmIstek.delete(k); dmIstek.delete(me.hesap + '>' + gonderen.hesap); // karşılıklı istek iki kez ödenmesin
      if (m.kabul === true && (!arkadasMi(gonderen, me) || (gonderen.onay && me.onay) || eko.dmIzinli(gonderen.hesap, me.hesap))) return send({ t: 'sys', text: `✉️ ${gonderen.name} ile DM için izin gerekmiyor ya da artık arkadaş değilsiniz; para kesilmedi.` });
      if (m.kabul !== true) return sendTo(gonderen, { t: 'sys', text: `✉️ ${me.name} DM isteğini kabul etmedi; para kesilmedi.` });
      if (!eko.harca(gonderen.hesap, DM_UCRET, 'dm_izin')) {
        sendTo(gonderen, { t: 'sys', text: `✉️ ${me.name} DM isteğini kabul etti ama bakiyen yetmedi (${DM_UCRET} KK).` });
        return send({ t: 'sys', text: `✉️ ${gonderen.name} adlı oyuncunun bakiyesi yetmedi; DM açılamadı.` });
      }
      eko.dmIzinVer(gonderen.hesap, me.hesap);
      kkBildir(gonderen.hesap, -DM_UCRET, `✉️ ${me.name} DM isteğini kabul etti: 7 gün DM'leşebilirsiniz (-${DM_UCRET} KK).`);
      for (const p of players.values()) {
        if (p.hesap === me.hesap) sendTo(p, { t: 'dm_izin', id: gonderen.id, text: `✉️ ${gonderen.name} ile 7 gün DM'leşebilirsiniz.` });
        if (p.hesap === gonderen.hesap) sendTo(p, { t: 'dm_izin', id: me.id });
      }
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
      if (me.otur?.s === m.s) return; // aynı yere yeniden oturmak sayacı sıfırlamasın
      if ([...players.values()].some((q) => q !== me && q.hesap === me.hesap && q.otur)) return send({ t: 'error', text: 'Hesabın başka bir sekmede zaten oturuyor 📚' });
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
      const od = eko.dogrulamaOdulu(me.hesap);
      if (od) {
        kkBildir(me.hesap, od.kk, `🎓 Öğrenci mailin doğrulandı: +${od.kk} KK${od.hali ? ` ve ${sureYaz(od.hali)} ücretsiz uçan halı` : ''}!`);
        if (od.davet?.kk) kkBildir(od.davet.key, od.davet.kk, `🎁 Davet ettiğin ${me.name} öğrenci mailini doğruladı: +${od.davet.kk} KK`);
      }
    } else if (m.t === 'dm') {
      const now = Date.now();
      if (now - me.lastDm < 600) return send({ t: 'error', text: 'Biraz yavaş yaz 🙂' });
      if (!Number.isInteger(m.to)) return;
      const hedef = players.get(m.to);
      if (!hedef || hedef === me) return send({ t: 'error', text: 'Bu arkadaşın şu an çevrimdışı.' });
      if (!arkadasMi(me, hedef)) return send({ t: 'error', text: 'Özel mesaj göndermek için arkadaş olmalısınız.' });
      const izin = eko.dmIzinli(me.hesap, hedef.hesap); // paralı DM izni (7 gün)
      if (!izin && !me.onay) return send({ t: 'error', text: '✉️ DM göndermek için öğrenci mailini doğrula ya da DM izni al (👥 Arkadaşlar panelinden).' });
      if (!izin && !hedef.onay) return send({ t: 'error', text: `${hedef.name} henüz öğrenci mailini doğrulamadı; DM izni alarak yazabilirsin.` });
      const text = cleanText(m.text, 240); if (!text) return;
      me.lastDm = now;
      sendTo(hedef, { t: 'dm', from: me.id, to: hedef.id, name: me.name, fak: me.fak, kod: me.kod, text, ts: now });
      send({ t: 'dm', from: me.id, to: hedef.id, name: hedef.name, fak: hedef.fak, kod: hedef.kod, text, ts: now, mine: true });
    }
  };
  ws.on('close', () => {
    clearInterval(hb); clearInterval(refill);
    if (me?.otur) kalk(me);
    if (me?.arac) aracBitir(me);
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

// Keşif: adı olan bir binanın çevresine ilk kez gelen oyuncuya ödül (3 sn'de bir, havada/araçta da sayılır)
setInterval(() => {
  for (const p of players.values()) {
    for (const b of binalar) {
      if (!b.p.some((q) => Math.hypot(p.x - q.cx, p.z - q.cz) < q.r + 12)) continue;
      if (eko.e(p.hesap).kesif.includes(b.ad)) continue;
      const m = eko.kesif(p.hesap, b.ad); // günlük tavan doluysa sayılmaz, sonra yine kazanılabilir
      if (m) { kkBildir(p.hesap, m, `🧭 Yeni yer keşfettin: ${b.ad} · +${m} KK`); break; } // tik başına bir bina
    }
  }
}, 3000);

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

// Kapanırken (Ctrl+C, servis durdurma) bekleyen hesap/bakiye değişikliklerini diske yaz
for (const sinyal of ['SIGINT', 'SIGTERM']) process.on(sinyal, () => { hesaplar.hemenKaydet(); process.exit(0); });
server.listen(PORT, () => console.log(`YTÜ kampüsü: http://localhost:${PORT}`));

// Yönetici komutları: yalnızca sunucunun bilgisayarından, KAYIT_DIR/yonetim.json dosyası yazılarak (ağdan erişilemez).
// {"liste": true} → yonetim-cikti.json'a çevrimiçi oyuncular ve konumları; {"duyuru": "metin"} → herkese duyuru; {"isinla": {"hesap"|"ad", "x", "z", "text"}} → oyuncuyu ışınla
const YONETIM = path.join(KAYIT_DIR, 'yonetim.json'), YONETIM_CIKTI = path.join(KAYIT_DIR, 'yonetim-cikti.json');
setInterval(() => {
  let k; try { k = JSON.parse(readFileSync(YONETIM, 'utf8')); } catch { return; }
  try { unlinkSync(YONETIM); } catch { /* yoksay */ }
  const sonuc = { t: Date.now(), isinlanan: [] };
  const i = k && k.isinla;
  if (i && Number.isFinite(i.x) && Number.isFinite(i.z)) {
    for (const p of players.values()) if ((i.hesap && p.hesap === i.hesap) || (i.ad && p.name === i.ad)) {
      sendTo(p, { t: 'isinla', x: i.x, z: i.z, text: typeof i.text === 'string' ? i.text.slice(0, 120) : '' }); sonuc.isinlanan.push(p.name);
    }
  }
  if (k && typeof k.duyuru === 'string' && k.duyuru.trim()) { broadcast({ t: 'sys', text: '📢 ' + k.duyuru.trim().slice(0, 200) }); sonuc.duyuru = players.size; }
  sonuc.liste = [...players.values()].map((p) => ({ ad: p.name, hesap: p.hesap, x: Math.round(p.x), z: Math.round(p.z), v: p.v }));
  try { writeFileSync(YONETIM_CIKTI, JSON.stringify(sonuc, null, 1), { mode: 0o600 }); } catch (e) { console.warn('Yönetim çıktısı yazılamadı:', e.message); }
}, 1000);
