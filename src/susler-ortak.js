// Ağaç süsleme: istemci ve sunucunun ortak kuralları (three.js kullanmaz).
// Süs konumu ağacın dibine göre yereldir: x, z yatay (m), y yerden yükseklik (m).

export const SUS_TUR = ['top', 'isik', 'yildiz', 'can'];
export const SUS_AD = { top: 'Top', isik: 'Işık', yildiz: 'Yıldız', can: 'Çan' };
export const SUS_SIMGE = { top: '🔴', isik: '💡', yildiz: '⭐', can: '🔔' };
export const SUS_RENK = ['#d62828', '#f2b632', '#2f6fd6', '#e8e8ee', '#8e44ad', '#2a9d4b', '#ff7bb0', '#ff8c1a'];
export const SUS_MAX = 400; // ağaç başına en fazla süs
export const GOVDE_Y = 1.6; // yaprakların başladığı yükseklik

// Ağacın y yüksekliğindeki yaklaşık yaprak yarıçapı; ağacın dışındaysa -1
export function agacYaricap(t, y) {
  if (y < GOVDE_Y - 0.4 || y > t.h + 1.5) return -1;
  const k = Math.max(0, 1 - (y - GOVDE_Y) / (t.h - GOVDE_Y));
  return Math.max(0.7, t.r * k);
}

// Gelen bir süs kaydını denetle; geçerliyse temiz bir kopya döndür
export function susTemizle(m, agaclar) {
  const tr = m.tr, k = m.k, c = m.c;
  if (!Number.isInteger(tr) || tr < 0 || tr >= agaclar.length) return null;
  if (!SUS_TUR.includes(k) || !Number.isInteger(c) || c < 0 || c >= SUS_RENK.length) return null;
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 : NaN);
  const x = n(m.x), y = n(m.y), z = n(m.z);
  if ([x, y, z].some(Number.isNaN)) return null;
  const R = agacYaricap(agaclar[tr], y);
  if (R < 0 || Math.hypot(x, z) > R + 0.9) return null;
  return { tr, k, c, x, y, z };
}
