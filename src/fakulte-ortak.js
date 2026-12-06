// Fakülte tanımları ve Ortabahçe bölge hakimiyeti kuralları (istemci + sunucu ortak, three.js kullanmaz).

export const FAKULTELER = [
  { id: 'fef', ad: 'FEF', rozet: 'FEF', renk: '#2ec4b6', yazi: '#082220', sayilir: true },
  { id: 'eef', ad: 'EEF', rozet: 'EEF', renk: '#3b82f6', yazi: '#ffffff', sayilir: true },
  { id: 'kmf', ad: 'KMF', rozet: 'KMF', renk: '#a855f7', yazi: '#ffffff', sayilir: true },
  { id: 'insaat', ad: 'İnşaat', rozet: 'İNŞ', renk: '#f97316', yazi: '#1a0c02', sayilir: true },
  { id: 'iibf', ad: 'İİBF', rozet: 'İİBF', renk: '#ef4444', yazi: '#ffffff', sayilir: true },
  { id: 'egitim', ad: 'Eğitim', rozet: 'EĞT', renk: '#22c55e', yazi: '#062110', sayilir: true },
  { id: 'sanat', ad: 'Sanat & Tasarım', rozet: 'STF', renk: '#ec4899', yazi: '#ffffff', sayilir: true },
  { id: 'teknopark', ad: 'Teknopark', rozet: 'TKP', renk: '#eab308', yazi: '#1c1502', sayilir: true },
  { id: 'misafir', ad: 'Misafir', rozet: 'MSF', renk: '#94a3b8', yazi: '#0f172a', sayilir: false },
];

export const FAKULTE_MAP = Object.fromEntries(FAKULTELER.map((f) => [f.id, f]));
export const VARSAYILAN_FAKULTE = 'fef';

// Gelen fakülte bilgisini doğrula; eşleşmezse varsayılanı döndür
export function fakulteTemizle(v, varsayilan = 'misafir') {
  if (typeof v !== 'string') return varsayilan;
  const k = v.trim().toLocaleLowerCase('tr');
  if (!k) return varsayilan;
  const bulunan = FAKULTELER.find(
    (f) => f.id === k || f.ad.toLocaleLowerCase('tr') === k || f.rozet.toLocaleLowerCase('tr') === k,
  );
  return bulunan ? bulunan.id : varsayilan;
}

// Ortabahçe merkezi (iki süs ağacının tam ortası: (-145,-99) ve (-225,-1)) ve kışla iç avlusu çokgeni (OSM 625567217)
export const ORTABAHCE_MERKEZ = { x: -185, z: -50 };
export const ORTABAHCE_COKGEN = [
  [-144.6, -214.4],
  [-344.2, 33.5],
  [-229.7, 124.3],
  [-32, -125.1],
];

export function ortabahceIcindeMi(x, z) {
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return false;
  let icerde = false;
  for (let i = 0, j = ORTABAHCE_COKGEN.length - 1; i < ORTABAHCE_COKGEN.length; j = i++) {
    const [xi, zi] = ORTABAHCE_COKGEN[i], [xj, zj] = ORTABAHCE_COKGEN[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) icerde = !icerde;
  }
  return icerde;
}

// Bölgedeki oyuncuları fakülteye göre say (Misafir sayılmaz); en çok oyuncusu olan alır, eşitlikte mevcut sahip kalır
export function hakimiyetHesapla(oyuncular, mevcutSahip = null) {
  const c = {};
  let enCok = 0;
  for (const p of oyuncular) {
    const f = FAKULTE_MAP[p.fak];
    if (!f || !f.sayilir || !ortabahceIcindeMi(p.x, p.z)) continue;
    const n = (c[f.id] || 0) + 1;
    c[f.id] = n;
    if (n > enCok) enCok = n;
  }
  if (enCok === 0) return { o: mevcutSahip, c };
  const liderler = Object.keys(c).filter((k) => c[k] === enCok);
  const o = liderler.length === 1 ? liderler[0] : mevcutSahip;
  return { o, c };
}

export function hakimiyetMesaji(yeniSahip, eskiSahip) {
  const yeni = FAKULTE_MAP[yeniSahip]?.ad;
  if (!yeni) return '';
  const eski = FAKULTE_MAP[eskiSahip]?.ad;
  return eski ? `${yeni} Orta Bahçe'yi aldı! ${eski} toplanın!` : `${yeni} Orta Bahçe'yi aldı! Diğer fakülteler toplanın!`;
}
