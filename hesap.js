// Hesaplar: kullanıcı adı + şifre (scrypt ile özetlenir, şifrenin kendisi saklanmaz), oturum anahtarları
// (yalnızca SHA-256 özeti saklanır) ve @std.yildiz.edu.tr öğrenci maili doğrulaması.
// Kayıt: kayit/hesaplar.json (git'e girmez). Mail: SMTP_URL ortam değişkeni (ör. smtps://kullanici:sifre@smtp.ornek.com),
// gönderen adresi MAIL_FROM. SMTP_URL yoksa doğrulama kodu sunucu konsoluna yazılır (yalnızca geliştirme için).
import { readFileSync, writeFileSync, mkdirSync, renameSync } from 'node:fs';
import { writeFile, mkdir, rename } from 'node:fs/promises';
import { scrypt, randomBytes, randomInt, createHash, timingSafeEqual } from 'node:crypto';
import path from 'node:path';

const KAD_RE = /^[A-Za-z0-9_.çğıöşüÇĞİÖŞÜ]{3,20}$/;
export const OGRENCI_MAIL_RE = /^[a-z0-9._-]{1,64}@std\.yildiz\.edu\.tr$/; // '+' yok: ad+1@ gibi takma adlarla aynı kutudan çok hesap doğrulanmasın
const SCRYPT = { N: 16384, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const KILIT_DENEME = 5, KILIT_MS = 5 * 60000;
const MAIL_KOD_MS = 15 * 60000, MAIL_ARALIK_MS = 60000, MAIL_GUNLUK = 8, MAIL_DENEME = 5;
const OTURUM_MAX = 10;

export const kadKey = (k) => k.toLocaleLowerCase('tr').replace(/ı/g, 'i'); // ALI, Ali, alı, ali aynı hesap sayılır (benzer adla taklit olmasın)
const ozet = (s) => createHash('sha256').update(s).digest('hex');
const scryptAsync = (pw, salt) => new Promise((ok, no) => scrypt(pw, salt, 64, SCRYPT, (e, k) => (e ? no(e) : ok(k))));
export const maskeMail = (m) => (m ? m.replace(/^(.)(.*)(@.*)$/, (_, a, b, c) => a + '*'.repeat(Math.min(b.length, 6)) + c) : null);

export function createHesaplar(dosya) {
  let veri = { k: {} }; // kadKey -> { kad, salt, hash, mail, onay, olus, oturum: [özet], kilit, hata }
  try { veri = JSON.parse(readFileSync(dosya, 'utf8')); if (!veri.k) veri = { k: {} }; console.log(`${Object.keys(veri.k).length} hesap yüklendi.`); } catch { /* henüz yok */ }
  const mailBekleyen = new Map(); // kadKey -> { mail, kodOzet, son, deneme }
  const sifreBekleyen = new Map(); // kadKey -> { kodOzet, son, deneme }  (şifre sıfırlama)
  const sifreGonderim = new Map(); // kadKey -> { son, gun, sayi }
  const mailGonderim = new Map(); // kadKey -> { son, gun, sayi }

  // Kayıt: en geç 500 ms sonra yazılır (sık değişiklik yazmayı ertelemez); yazmalar sıraya girer
  let saveT = null, yaziyor = Promise.resolve();
  function kaydet() {
    if (saveT) return;
    saveT = setTimeout(() => {
      saveT = null;
      const json = JSON.stringify(veri);
      yaziyor = yaziyor.then(async () => {
        await mkdir(path.dirname(dosya), { recursive: true });
        await writeFile(dosya + '.tmp', json, { mode: 0o600 });
        await rename(dosya + '.tmp', dosya);
      }).catch((e) => console.warn('Hesaplar kaydedilemedi:', e.message));
    }, 500);
  }
  // Kapanırken bekleyen değişiklikleri hemen yaz
  function hemenKaydet() {
    if (!saveT) return;
    clearTimeout(saveT); saveT = null;
    try { mkdirSync(path.dirname(dosya), { recursive: true }); writeFileSync(dosya + '.tmp', JSON.stringify(veri), { mode: 0o600 }); renameSync(dosya + '.tmp', dosya); } catch (e) { console.warn('Hesaplar kaydedilemedi:', e.message); }
  }

  // Aynı anda en fazla 4 scrypt (CPU'yu kilitlememek için)
  let aktif = 0;
  async function sinirli(fn) {
    if (aktif >= 4) throw new Error('mesgul');
    aktif++;
    try { return await fn(); } finally { aktif--; }
  }

  function yeniOturum(h) {
    const token = randomBytes(32).toString('base64url');
    h.oturum = [ozet(token), ...(h.oturum || [])].slice(0, OTURUM_MAX);
    kaydet();
    return token;
  }
  const bilgi = (h, token) => ({ token, kad: h.kad, onay: Boolean(h.onay), mail: maskeMail(h.mail) });

  async function kayit(kad, sifre) {
    if (typeof kad !== 'string' || !KAD_RE.test(kad)) return { hata: 'Kullanıcı adı 3–20 karakter olmalı; harf, rakam, _ ve . kullanılabilir.' };
    if (typeof sifre !== 'string' || sifre.length < 8 || sifre.length > 72) return { hata: 'Şifre 8–72 karakter olmalı.' };
    const key = kadKey(kad);
    if (veri.k[key]) return { hata: 'Bu kullanıcı adı alınmış.' };
    const salt = randomBytes(16);
    const hash = await sinirli(() => scryptAsync(sifre, salt));
    if (veri.k[key]) return { hata: 'Bu kullanıcı adı alınmış.' }; // beklerken alınmış olabilir
    const h = veri.k[key] = { kad, salt: salt.toString('base64'), hash: hash.toString('base64'), mail: null, onay: false, olus: Date.now(), oturum: [] };
    return bilgi(h, yeniOturum(h));
  }

  async function giris(kad, sifre) {
    const yanlis = { hata: 'Kullanıcı adı veya şifre yanlış.' };
    if (typeof kad !== 'string' || typeof sifre !== 'string' || kad.length > 20 || sifre.length > 72) return yanlis;
    const h = veri.k[kadKey(kad)];
    if (!h) { await sinirli(() => scryptAsync(sifre, randomBytes(16))); return yanlis; } // süre farkından hesap varlığı anlaşılmasın
    if (h.kilit && Date.now() < h.kilit) return { hata: 'Çok fazla yanlış deneme. Birkaç dakika sonra tekrar dene.' };
    const hash = await sinirli(() => scryptAsync(sifre, Buffer.from(h.salt, 'base64')));
    if (!timingSafeEqual(hash, Buffer.from(h.hash, 'base64'))) {
      h.hata = (h.hata || 0) + 1;
      if (h.hata >= KILIT_DENEME) { h.kilit = Date.now() + KILIT_MS; h.hata = 0; }
      kaydet();
      return yanlis;
    }
    h.hata = 0; h.kilit = 0;
    return bilgi(h, yeniOturum(h));
  }

  function oturumBul(token) {
    if (typeof token !== 'string' || token.length < 20 || token.length > 100) return null;
    const oz = ozet(token);
    for (const [key, h] of Object.entries(veri.k)) if (h.oturum?.includes(oz)) return { key, h };
    return null;
  }
  function cikis(token) {
    const o = oturumBul(token); if (!o) return;
    o.h.oturum = o.h.oturum.filter((x) => x !== ozet(token)); kaydet();
  }

  // Doğrulama kodu üret; gönderimi çağıran yapar ({ kod } döner)
  function mailKodu(key, mailHam) {
    const h = veri.k[key]; if (!h) return { hata: 'Hesap bulunamadı.' };
    if (h.onay) return { hata: 'Mailin zaten doğrulanmış.' };
    const mail = (typeof mailHam === 'string' ? mailHam : '').trim().toLowerCase();
    if (!OGRENCI_MAIL_RE.test(mail)) return { hata: 'Yalnızca @std.yildiz.edu.tr uzantılı öğrenci maili doğrulanabilir.' };
    if (Object.values(veri.k).some((x) => x !== h && x.onay && x.mail === mail)) return { hata: 'Bu mail başka bir hesapta doğrulanmış.' };
    const now = Date.now(), g = mailGonderim.get(key) || { son: 0, gun: 0, sayi: 0 };
    if (now - g.son < MAIL_ARALIK_MS) return { hata: 'Yeni kod istemeden önce bir dakika bekle.' };
    if (now - g.gun > 86400000) { g.gun = now; g.sayi = 0; }
    if (g.sayi >= MAIL_GUNLUK) return { hata: 'Bugün çok fazla kod istedin; yarın tekrar dene.' };
    g.son = now; g.sayi++; mailGonderim.set(key, g);
    const kod = String(randomInt(0, 1000000)).padStart(6, '0');
    mailBekleyen.set(key, { mail, kodOzet: ozet(key + ':' + kod), son: now + MAIL_KOD_MS, deneme: 0 });
    return { mail, kod };
  }
  function mailOnayla(key, kodHam) {
    const h = veri.k[key], b = mailBekleyen.get(key);
    if (!h || !b || Date.now() > b.son) { mailBekleyen.delete(key); return { hata: 'Geçerli bir kod yok; yeniden kod iste.' }; }
    const kod = (typeof kodHam === 'string' || typeof kodHam === 'number' ? String(kodHam) : '').replace(/\D/g, '');
    if (ozet(key + ':' + kod) !== b.kodOzet) {
      if (++b.deneme >= MAIL_DENEME) { mailBekleyen.delete(key); return { hata: 'Çok fazla yanlış kod; yeniden kod iste.' }; }
      return { hata: `Kod yanlış (${MAIL_DENEME - b.deneme} hakkın kaldı).` };
    }
    if (Object.values(veri.k).some((x) => x !== h && x.onay && x.mail === b.mail)) { mailBekleyen.delete(key); return { hata: 'Bu mail başka bir hesapta doğrulanmış.' }; }
    mailBekleyen.delete(key);
    h.mail = b.mail; h.onay = true; kaydet();
    return { onay: true, mail: maskeMail(h.mail) };
  }

  // Şifre sıfırlama: kod yalnızca hesabın doğrulanmış öğrenci mailine gider. Hesabın var olup olmadığı
  // cevaptan anlaşılmasın diye çağıran her durumda aynı mesajı gösterir ({ mail, kod } yalnızca gönderilecekse döner).
  function sifreKodu(kad) {
    if (typeof kad !== 'string' || kad.length > 20) return {};
    const key = kadKey(kad), h = veri.k[key];
    if (!h || !h.onay || !h.mail) return {};
    const now = Date.now(), g = sifreGonderim.get(key) || { son: 0, gun: 0, sayi: 0 };
    if (now - g.son < MAIL_ARALIK_MS) return {};
    if (now - g.gun > 86400000) { g.gun = now; g.sayi = 0; }
    if (g.sayi >= 5) return {};
    g.son = now; g.sayi++; sifreGonderim.set(key, g);
    const kod = String(randomInt(0, 1000000)).padStart(6, '0');
    sifreBekleyen.set(key, { kodOzet: ozet('sifre:' + key + ':' + kod), son: now + MAIL_KOD_MS, deneme: 0 });
    return { mail: h.mail, kod };
  }
  async function sifreSifirla(kad, kodHam, sifre) {
    if (typeof kad !== 'string' || kad.length > 20) return { hata: 'Kod geçersiz ya da süresi dolmuş; yeniden kod iste.' };
    const key = kadKey(kad), h = veri.k[key], b = sifreBekleyen.get(key);
    if (!h || !b || Date.now() > b.son) { sifreBekleyen.delete(key); return { hata: 'Kod geçersiz ya da süresi dolmuş; yeniden kod iste.' }; }
    if (typeof sifre !== 'string' || sifre.length < 8 || sifre.length > 72) return { hata: 'Yeni şifre 8–72 karakter olmalı.' };
    const kod = (typeof kodHam === 'string' || typeof kodHam === 'number' ? String(kodHam) : '').replace(/\D/g, '');
    if (ozet('sifre:' + key + ':' + kod) !== b.kodOzet) {
      if (++b.deneme >= MAIL_DENEME) { sifreBekleyen.delete(key); return { hata: 'Çok fazla yanlış kod; yeniden kod iste.' }; }
      return { hata: `Kod yanlış (${MAIL_DENEME - b.deneme} hakkın kaldı).` };
    }
    sifreBekleyen.delete(key);
    const salt = randomBytes(16);
    const hash = await sinirli(() => scryptAsync(sifre, salt));
    h.salt = salt.toString('base64'); h.hash = hash.toString('base64');
    h.oturum = []; h.hata = 0; h.kilit = 0; // eski oturumların hepsi kapanır
    return bilgi(h, yeniOturum(h));
  }

  return { kayit, giris, oturumBul, cikis, mailKodu, mailOnayla, sifreKodu, sifreSifirla, hesap: (key) => veri.k[key], hepsi: () => Object.entries(veri.k), kaydet, hemenKaydet };
}

// ---------- Mail gönderimi ----------
let tasiyici = null;
export async function mailGonder(alici, kod, tur = 'dogrula') {
  if (!process.env.SMTP_URL) {
    console.log(`[mail-gelistirme] SMTP_URL ayarlı değil; ${alici} için ${tur === 'sifre' ? 'şifre sıfırlama' : 'doğrulama'} kodu: ${kod}`);
    return true;
  }
  const { default: nodemailer } = await import('nodemailer');
  tasiyici ||= nodemailer.createTransport(process.env.SMTP_URL);
  const from = process.env.MAIL_FROM || 'YTÜ Kampüs <no-reply@localhost>';
  if (tur === 'sifre') {
    return tasiyici.sendMail({
      from, to: alici,
      subject: `YTÜ Kampüs şifre sıfırlama kodun: ${kod}`,
      text: `Merhaba,

YTÜ Davutpaşa Kampüsü oyunundaki hesabının şifresini sıfırlamak için kodun: ${kod}

Kod 15 dakika geçerlidir. Bu isteği sen yapmadıysan bu maili yok say; şifren değişmez.

(Bu, YTÜ'nün resmî uygulaması olmayan bağımsız bir projedir.)`,
    });
  }
  await tasiyici.sendMail({
    from,
    to: alici,
    subject: `YTÜ Kampüs doğrulama kodun: ${kod}`,
    text: `Merhaba,\n\nYTÜ Davutpaşa Kampüsü oyununda öğrenci mailini doğrulamak için kodun: ${kod}\n\nKod 15 dakika geçerlidir. Bu isteği sen yapmadıysan bu maili yok sayabilirsin.\n\n(Bu, YTÜ'nün resmî uygulaması olmayan bağımsız bir projedir.)`,
  });
  return true;
}
