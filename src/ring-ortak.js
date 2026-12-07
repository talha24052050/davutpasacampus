// Ring durakları, kaptan puanı ve yolcu tepkileri: istemci ve sunucunun ortak kuralları (three.js kullanmaz).

export const DURAK_YAKIN = 20; // otobüs durağa bu kadar yakınsa "durakta" sayılır (m)
export const DUR_HIZ = 1.5; // bu hızın altında otobüs "durmuş" sayılır (m/sn)
export const YOLCU_YAKIN = 8; // yolcu ile otobüs arası en fazla (m)
export const TEPKILER = ['İnecek var! 🙋', 'Kaptan orta kapı! 🚪', 'Dıt dıt! 📯']; // 2: şoförün kornası
export const TEPKI_ARALIK = 2500; // ms

export function yakinDurak(duraklar, x, z) {
  let best = null, bd = DURAK_YAKIN;
  for (const d of duraklar || []) { const k = Math.hypot(d.x - x, d.z - z); if (k < bd) { bd = k; best = d; } }
  return best;
}

export function kaptanRutbe(p) {
  return p >= 15 ? 'Usta Kaptan' : p >= 5 ? 'Kaptan' : p >= 1 ? 'Çaylak Şoför' : '';
}
