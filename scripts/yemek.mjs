// public/yemek.json dosyasını SKS'den günceller (GitHub Pages için; sunucu bunu canlı yapar).
// Çalıştır: npm run yemek
import { writeFileSync } from 'node:fs';
import { yemekCek } from './yemek-cek.mjs';

const d = await yemekCek();
writeFileSync(new URL('../public/yemek.json', import.meta.url), JSON.stringify(d));
console.log(`yemek.json: ${d.gunler.length} gün`);
