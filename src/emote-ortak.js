// Kampüs emote'ları: istemci ve sunucunun ortak listesi (three.js kullanmaz).
export const EMOTELER = [
  { id: 'cimen', tus: 'Z', simge: '🌿', ad: 'Çimlere yayıl', balon: '🌿 çimlere yayıldı' },
  { id: 'cay', tus: 'X', simge: '🍵', ad: 'Çay iç', balon: '🍵 çay molası' },
  { id: 'halay', tus: 'C', simge: '💃', ad: 'Halay çek', balon: '💃 halaya durdu!' },
  { id: 'kapan', tus: 'V', simge: '😩', ad: 'Vizeden çıktım', balon: '😩 vize bitti, ben bittim' },
  // Dükkândan alınan emote'lar (kilit: ürün kimliği; sunucu sahipliği denetler)
  { id: 'dans', tus: 'B', simge: '🕺', ad: 'Dans', balon: '🕺 piste çıktı!', kilit: 'e_dans' },
  { id: 'selam', tus: 'T', simge: '🫡', ad: 'Asker selamı', balon: "🫡 Davutpaşa Kışlası'na selam!", kilit: 'e_selam' },
];
export const EMOTE_ARALIK = 400; // ms
