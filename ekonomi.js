// Kampüs Kuruşu (KK) — sunucu tarafı: bakiye, günlük tavan, kayıt defteri, ücretsiz halı süresi, davet ve DM izinleri.
// Bakiye hesabın içinde (kayit/hesaplar.json, h.e) saklanır; her hareket kayit/kk-defter.jsonl dosyasına bir satır yazılır.
import { appendFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import {
  BASLANGIC, DOGRULAMA_ODUL, DAVET_ODUL, DAVET_ODUL_AY, DAVET_HALI_AY, TAVAN, ONAYSIZ_ORAN,
  HALI_BEDAVA_MS, HALI_DAVET_MS, DM_ESIK, DM_SURE_MS, ODUL, GIRIS_MAX, DUKKAN_ID, aksTemizle, gunAnahtar, ayAnahtar,
} from './src/ekonomi-ortak.js';

export function createEkonomi({ hesaplar, defterDosya }) {
  // Defter: sıralı ekleme (aynı anda iki yazma satırları karıştırmasın)
  let defterSira = Promise.resolve(), defterHazir = false;
  function defter(kayit) {
    const satir = JSON.stringify({ t: Date.now(), ...kayit }) + '\n';
    defterSira = defterSira.then(async () => {
      if (!defterHazir) { await mkdir(path.dirname(defterDosya), { recursive: true }); defterHazir = true; }
      await appendFile(defterDosya, satir, { mode: 0o600 });
    }).catch((e) => console.warn('KK defteri yazılamadı:', e.message));
  }

  // Hesabın ekonomi verisi; eski hesaplar ilk erişimde başlangıç parasıyla (doğrulanmışsa doğrulama ödülüyle) açılır
  function e(key) {
    const h = hesaplar.hesap(key); if (!h) return null;
    if (!h.e) {
      h.e = { kk: 0, top: 0, gun: '', gunKaz: 0, seri: 0, girisGun: '', haliMs: 0, haliVer: 0, dogOdul: false, davetEden: null, davetAy: null, davetOdulAy: null, env: [], aks: {}, kesif: [], dmIzin: {}, vardiya: 0 };
      h.e.kk = BASLANGIC; defter({ k: key, d: BASLANGIC, n: 'baslangic', b: h.e.kk });
      hesaplar.kaydet();
      if (h.onay) dogrulamaOdulu(key);
    }
    return h.e;
  }
  const onayli = (key) => Boolean(hesaplar.hesap(key)?.onay);

  // Kazanç: doğrulanmamışlar yarısını alır; günlük tavan uygulanır (tavansiz: ödüller, iadeler). Dönüş: eklenen miktar
  function kazan(key, miktar, neden, { tavansiz = false } = {}) {
    const x = e(key); if (!x || !(miktar > 0)) return 0;
    let m = tavansiz ? Math.round(miktar) : Math.ceil(miktar * (onayli(key) ? 1 : ONAYSIZ_ORAN));
    if (!tavansiz) {
      const g = gunAnahtar();
      if (x.gun !== g) { x.gun = g; x.gunKaz = 0; }
      m = Math.max(0, Math.min(m, (onayli(key) ? TAVAN.onayli : TAVAN.onaysiz) - x.gunKaz));
      x.gunKaz += m;
    }
    if (!m) return 0;
    x.kk += m; x.top += m;
    defter({ k: key, d: m, n: neden, b: x.kk });
    hesaplar.kaydet();
    return m;
  }
  // Harcama: bakiye yetmezse hiçbir şey kesilmez (false)
  function harca(key, miktar, neden) {
    const x = e(key); if (!x) return false;
    if (miktar <= 0) return true;
    if (x.kk < miktar) return false;
    x.kk -= miktar;
    defter({ k: key, d: -miktar, n: neden, b: x.kk });
    hesaplar.kaydet();
    return true;
  }
  // Para aktarmadan (iade vb.) yalnızca bakiyeye ekle; toplam kazanca sayılmaz
  function iade(key, miktar, neden) {
    const x = e(key); if (!x || !(miktar > 0)) return;
    x.kk += miktar; defter({ k: key, d: miktar, n: neden, b: x.kk }); hesaplar.kaydet();
  }

  // Ücretsiz halı süresi ekle; hesap başına toplam HALI_BEDAVA_MS'yi geçmez
  function haliVer(key, ms) {
    const x = e(key); if (!x) return 0;
    const ek = Math.max(0, Math.min(ms, HALI_BEDAVA_MS - x.haliVer));
    x.haliVer += ek; x.haliMs += ek; hesaplar.kaydet();
    return ek;
  }

  // Mail doğrulanınca: 100 KK + ücretsiz halı süresinin kalanı + (davetle geldiyse) davet edene 25 KK
  function dogrulamaOdulu(key) {
    const x = e(key); if (!x || x.dogOdul) return null;
    x.dogOdul = true;
    const kk = kazan(key, DOGRULAMA_ODUL, 'dogrulama', { tavansiz: true });
    const hali = haliVer(key, HALI_BEDAVA_MS);
    let davet = null;
    if (x.davetEden && hesaplar.hesap(x.davetEden)) {
      const d = e(x.davetEden), ay = ayAnahtar();
      if (!d.davetOdulAy || d.davetOdulAy.ay !== ay) d.davetOdulAy = { ay, n: 0 };
      if (d.davetOdulAy.n < DAVET_ODUL_AY) {
        d.davetOdulAy.n++;
        davet = { key: x.davetEden, kk: kazan(x.davetEden, DAVET_ODUL, 'davet', { tavansiz: true }) };
      }
    }
    return { kk, hali, davet };
  }

  // Kayıtta davet kodu: davet edenin bu ay hakkı varsa yeni hesaba 2 dk ücretsiz halı
  function davetKayit(key, davetKey) {
    const x = e(key), d = e(davetKey); if (!x || !d) return 0;
    x.davetEden = davetKey;
    const ay = ayAnahtar();
    if (!d.davetAy || d.davetAy.ay !== ay) d.davetAy = { ay, n: 0 };
    let hali = 0;
    if (d.davetAy.n < DAVET_HALI_AY) { d.davetAy.n++; hali = haliVer(key, HALI_DAVET_MS); }
    defter({ k: key, d: 0, n: 'davet_kayit', b: x.kk, ek: { davet: davetKey, hali } });
    hesaplar.kaydet();
    return hali;
  }

  // Günlük ilk giriş: 5 KK, üst üste her gün +1 (en fazla 15). Dönüş: { kk, seri } ya da null (bugün alındı)
  function girisOdulu(key) {
    const x = e(key); if (!x) return null;
    const bugun = gunAnahtar(); if (x.girisGun === bugun) return null;
    const dun = gunAnahtar(Date.now() - 86_400_000);
    x.seri = x.girisGun === dun ? x.seri + 1 : 1; x.girisGun = bugun;
    const kk = kazan(key, Math.min(GIRIS_MAX, ODUL.giris + x.seri - 1), 'giris');
    hesaplar.kaydet();
    return { kk, seri: x.seri };
  }

  // Ücretsiz halı süresinden düş (ms); kalan süreyi döner
  function haliHarca(key, ms) {
    const x = e(key); if (!x) return 0;
    x.haliMs = Math.max(0, x.haliMs - ms); hesaplar.kaydet();
    return x.haliMs;
  }

  // Keşif: binaya ilk kez gelince
  function kesif(key, id) {
    const x = e(key); if (!x || x.kesif.includes(id)) return 0;
    const m = kazan(key, ODUL.kesif, 'kesif');
    if (m) { x.kesif.push(id); hesaplar.kaydet(); } // tavan doluyken bina sonraya kalır
    return m;
  }

  // Dükkân
  function satinAl(key, id) {
    const x = e(key), u = DUKKAN_ID.get(id);
    if (!x || !u) return { hata: 'Böyle bir ürün yok.' };
    if (x.env.includes(id)) return { hata: 'Bu ürün zaten sende.' };
    if (!harca(key, u.fiyat, 'dukkan:' + id)) return { hata: `Bakiyen yetmiyor (${u.fiyat} KK gerekli).` };
    x.env.push(id);
    if (u.yuva !== 'emote') x.aks[u.yuva] = id; // aldığını hemen giy
    hesaplar.kaydet();
    return { tamam: true, u };
  }
  function giy(key, aks) {
    const x = e(key); if (!x) return {};
    const temiz = aksTemizle(aks);
    for (const y of Object.keys(temiz)) if (!x.env.includes(temiz[y])) delete temiz[y]; // yalnızca sahip olduğun
    x.aks = temiz; hesaplar.kaydet();
    return temiz;
  }

  // DM izni (iki hesap arasında, iki tarafta da saklanır)
  const dmIzinli = (a, b) => { const x = e(a); return Boolean(x && (x.dmIzin[b] || 0) > Date.now()); };
  function dmIzinVer(a, b) {
    const son = Date.now() + DM_SURE_MS;
    for (const [k, o] of [[a, b], [b, a]]) {
      const x = e(k); if (!x) continue;
      for (const [kk, t] of Object.entries(x.dmIzin)) if (t < Date.now()) delete x.dmIzin[kk]; // süresi geçenleri temizle
      x.dmIzin[o] = son;
    }
    hesaplar.kaydet();
    return son;
  }
  const dmAlabilir = (key) => onayli(key) || (e(key)?.top || 0) >= DM_ESIK;

  // İstemciye gönderilen cüzdan özeti
  function durum(key) {
    const x = e(key); if (!x) return null;
    const g = gunAnahtar(), onay = onayli(key);
    return { kk: x.kk, top: x.top, bugun: x.gun === g ? x.gunKaz : 0, tavan: onay ? TAVAN.onayli : TAVAN.onaysiz, onay, haliMs: x.haliMs, env: x.env, aks: x.aks, seri: x.seri, kesif: x.kesif.length };
  }

  return { e, kazan, harca, iade, haliVer, haliHarca, dogrulamaOdulu, davetKayit, girisOdulu, kesif, satinAl, giy, dmIzinli, dmIzinVer, dmAlabilir, durum, bakiye: (key) => e(key)?.kk ?? 0, defter };
}
