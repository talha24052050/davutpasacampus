// Kampüs Kuruşu (KK): istemci ve sunucunun ortak ekonomi kuralları (three.js kullanmaz).
// Bakiye yalnızca sunucuda tutulur; istemci bu tabloyu yalnızca fiyatları göstermek için kullanır.

export const PARA = 'KK';
export const BASLANGIC = 20; // yeni hesaba
export const DOGRULAMA_ODUL = 100; // öğrenci maili doğrulanınca, hesap başına bir kez
export const DAVET_ODUL = 25; // davet ettiğin kişi mailini doğrulayınca (ayda en fazla DAVET_ODUL_AY kez)
export const DAVET_ODUL_AY = 10;
export const DAVET_HALI_AY = 20; // bir davet koduyla ayda en fazla bu kadar kişi ücretsiz halı süresi alır

// Günlük kazanç tavanı ve doğrulanmamış hesapların kazanç oranı
export const TAVAN = { onayli: 150, onaysiz: 50 };
export const ONAYSIZ_ORAN = 0.5;

// Ücretsiz uçan halı süresi (ms): doğrulanmış hesaba toplam 5 dk; davetle gelene hemen 2 dk (sonra doğrularsa kalan 3 dk)
export const HALI_BEDAVA_MS = 5 * 60_000;
export const HALI_DAVET_MS = 2 * 60_000;

// Araçlar: v 1 BinBin, 2 uçan halı, 3 ring şoförü, 4 ring yolcusu
// acilis: binerken bir kez; dakika: her başlayan dakika için (ilk dakika açılışa dahil değil)
export const ARAC = {
  1: { ad: 'BinBin', acilis: 2, dakika: 1 },
  2: { ad: 'Uçan halı', acilis: 25, dakika: 6 },
  3: { ad: 'Ring şoförlüğü', acilis: 15, dakika: 0 }, // vardiya ücreti; 30 dk içinde yeniden binersen ödemezsin
  4: { ad: 'Ring bileti', acilis: 5, dakika: 0 },
};
export const VARDIYA_MS = 30 * 60_000;
export const SOFOR_PAY = 3; // yolcu inince şoföre (yolcu en az 1 durak ve 30 sn yolculuk ettiyse)
export const YOLCULUK_MIN_MS = 30_000;
export const SOFOR_CIFT_SAAT = 2; // aynı şoför-yolcu ikilisinden saatte en fazla
export const UYARI_MS = 30_000; // para bitince aracın durmasından önceki uyarı süresi

// Kazanç kaynakları (doğrulanmamış hesaplar yarısını alır)
export const ODUL = {
  pomodoro: 10,
  gol: 2,
  sayi: 1, // basket
  kesif: 2, // bir binaya ilk kez gelmek
  giris: 5, // günlük ilk giriş; seri her gün +1, en fazla GIRIS_MAX
};
export const GIRIS_MAX = 15;
export const MAC_OYUNCU = 4; // gol/sayı ödülü için son 2 dk'da topa dokunan farklı oyuncu sayısı (2'ye 2)

// Paralı DM izni: doğrulanmamış oyuncu, toplamda DM_ESIK kazandıysa arkadaşıyla DM açabilir
export const DM_ESIK = 200;
export const DM_UCRET = 30;
export const DM_SURE_MS = 7 * 86_400_000;
export const DM_BEKLEME_MS = 86_400_000; // istek 1 gün içinde kabul edilmezse düşer (para yalnızca kabul edilince kesilir)

// Harcamalar
export const YEMEK_UCRET = 4;
export const MAMA_UCRET = 3;
export const MAMA_TAKIP_MS = 5 * 60_000;

// Dükkân: aksesuarlar (kafa / yüz / boyun yuvası) ve kilitli emote'lar
export const DUKKAN = [
  { id: 'kep', ad: 'Mezuniyet kepi', yuva: 'kafa', fiyat: 200, simge: '🎓' },
  { id: 'sapka', ad: 'YTÜ şapkası', yuva: 'kafa', fiyat: 60, simge: '🧢' },
  { id: 'bere', ad: 'Kışlık bere', yuva: 'kafa', fiyat: 40, simge: '🧶' },
  { id: 'gozluk', ad: 'Güneş gözlüğü', yuva: 'yuz', fiyat: 50, simge: '🕶️' },
  { id: 'atki', ad: 'Fakülte atkısı', yuva: 'boyun', fiyat: 80, simge: '🧣' },
  { id: 'e_dans', ad: 'Emote: Dans', yuva: 'emote', fiyat: 120, simge: '💃' },
  { id: 'e_selam', ad: 'Emote: Asker selamı', yuva: 'emote', fiyat: 90, simge: '🫡' },
];
export const DUKKAN_ID = new Map(DUKKAN.map((u) => [u.id, u]));
export const AKS_YUVA = ['kafa', 'yuz', 'boyun'];
// Giyili aksesuarları doğrula: { kafa: 'kep', ... } (yalnızca bilinen ve yuvasına uyan)
export function aksTemizle(a) {
  const o = {};
  if (!a || typeof a !== 'object') return o;
  for (const y of AKS_YUVA) { const u = DUKKAN_ID.get(a[y]); if (u && u.yuva === y) o[y] = u.id; }
  return o;
}

// İstanbul saatine göre gün anahtarı (YYYY-AA-GG) ve ay anahtarı (YYYY-AA)
export const gunAnahtar = (t = Date.now()) => new Date(t + 3 * 3_600_000).toISOString().slice(0, 10);
export const ayAnahtar = (t = Date.now()) => gunAnahtar(t).slice(0, 7);
export const kk = (n) => `${Math.round(n)} ${PARA}`;
