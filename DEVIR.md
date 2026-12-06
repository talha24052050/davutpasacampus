# Devir notu (Antigravity için)

Proje: YTÜ Davutpaşa 3B çok oyunculu kampüs. Three.js r180 + esbuild, Node `ws` sunucusu.

## Çalıştırma
- `npm install`, `npm run data` (OSM + data/overrides.json → public/campus-data.json), `npm run build` (public/bundle.js), `npm start` (http://localhost:8080, WS /ws).
- `?tek` = tek kişilik mod; GitHub Pages'te otomatik tek kişilik.

## Önemli dosyalar
- `data/overrides.json`: bina ayarları OSM id'ye göre (h yükseklik, wc/rc renk, fs cephe tipi 0-5, par parapet, sb bantlar, col sütun, can saçak, sk ışıklık, mk çatı üniteleri, pir piramit, kn kenar detayları, kes bina bölme). `susAgaclari`: süs ağaçları.
- `src/world.js`: bina/ağaç/detay üretimi (`buildingDetails`).
- `src/main.js`: oyun, kamera, ağ, sohbet, E-istemi. `src/decor.js` + `src/susler-ortak.js`: ağaç süsleme.
- `server.js`: WS sunucusu, süsleri `kayit/susler.json`'a kaydeder.
- `EKSIKLER.md`: tahmini/doğrulanmamış her şey buraya yazılır.

## Yapılacaklar (sırayla)
Havadan Harita Sketchfab drone modellerine bakarak (yalnızca görsel referans) şu binaların dış görünüşünü overrides.json ile iyileştir:
1. Kız Yurdu: sketchfab.com/3d-models/158ee0456dd24928a83688e9e1927d96
2. Eğitim Fakültesi: 78286a645f724616bb477379f20f72dd
3. Yabancı Diller: 6ba0bec277274870bebd60e19f6da734
4. İdari Bina: e2939b0f375d46408cd88513006eaba3

Her binadan sonra: `npm run data && npm run build`, tarayıcıda kontrol, EKSIKLER.md'de ilgili modeli üstü çizili yap ve tahminleri not et, commit + push.

## Kurallar
- Tahmin edilen her şeyi EKSIKLER.md'ye yaz.
- Kullanıcı adına e-posta gönderme.
- Her iş parçasından sonra commit + push.
