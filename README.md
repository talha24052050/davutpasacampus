# yıldız. — YTÜ Davutpaşa Kampüsü (3B, çok oyunculu)

Tarayıcıda çalışan, OpenStreetMap verisinden üretilmiş 3B YTÜ Davutpaşa kampüsü.
Bağımsız bir projedir; Yıldız Teknik Üniversitesi'nin resmî uygulaması değildir.

## Çalıştırma
```
npm install
npm run build     # src/ -> public/bundle.js
npm start         # http://localhost:8080
```

### Hesaplar ve öğrenci maili
Sunuculu oyunda giriş zorunludur (kullanıcı adı + şifre). Hesaplar `kayit/hesaplar.json` dosyasında durur
(şifreler scrypt özeti olarak; git'e girmez). DM yalnızca @std.yildiz.edu.tr maili doğrulanmış oyuncular arasında çalışır.
Şifresini unutan, doğrulanmış öğrenci mailine gelen kodla şifresini sıfırlayabilir.
Doğrulama maili için ortam değişkenleri:
```
SMTP_URL=smtps://kullanici:uygulama-sifresi@smtp.gmail.com:465
MAIL_FROM="YTÜ Kampüs <adres@ornek.com>"
```
`SMTP_URL` verilmezse kod mail yerine sunucu konsoluna yazılır (yalnızca geliştirme için).
Sunucuyu taşırken `kayit/` klasörünü (hesaplar, `kod-anahtari`, süsler) birlikte taşı.

## Yapı
| Dosya | Görev |
|---|---|
| `scripts/fetch-dem.mjs` | Tilezen/Mapzen yükseklik karolarını indirir (`data/dem/`) |
| `scripts/build-data.mjs` | OSM + yükseklik → arazi ızgarası (`public/terrain.bin`), saha/bina terasları, yol yarma/dolgu, `public/campus-data.json`, kontrol görseli `data/terrain-preview.png` |
| `src/world.js` | Arazi, üzerine çizilen zemin dokusu (çim, yol, otopark, saha çizgileri), teraslara oturan binalar, duvarlar, ağaçlar, çarpışma |
| `src/avatar.js` | Bloklu karakter, yürüme animasyonu, duruşlar (scooter, halıda oturma) |
| `src/vehicles.js` | Scooter, uçan halı ve ring otobüsü modelleri |
| `src/net.js` | WebSocket istemcisi (yeniden bağlanma) |
| `src/main.js` | Kamera, kontroller, gün/gece, NPC'ler, sohbet, harita, gezi menüsü |
| `server.js` | Statik dosyalar + `/ws` çok oyunculu sunucu |
| `hesap.js` | Hesaplar (scrypt), oturum anahtarları, öğrenci maili doğrulama ve gönderimi |
| `src/giris.js` | Giriş / kayıt ekranı |

## Ulaşım
`1` yürü · `2` scooter · `3` uçan halı (Boşluk yüksel, C alçal) · `4` ring otobüsünü sür.
Ringi oyuncular istedikleri gibi sürer; başka bir oyuncu, duran bir ringin yanında `E` ile biner, ring durunca `E` ile iner.

## Harita verisini yenilemek
Overpass sorgusu (`data/osm-raw.json` olarak kaydet), sonra `node scripts/fetch-dem.mjs && npm run data`:
```
[out:json][timeout:150];
(way(666081501);
 way["building"](41.0175,28.8825,41.0335,28.9005);
 relation["building"](41.0175,28.8825,41.0335,28.9005);
 way["highway"](41.0175,28.8825,41.0335,28.9005);
 way["landuse"](41.0175,28.8825,41.0335,28.9005);
 way["leisure"](41.0175,28.8825,41.0335,28.9005);
 way["natural"](41.0175,28.8825,41.0335,28.9005);
 way["amenity"="parking"](41.0175,28.8825,41.0335,28.9005);
 node["natural"="tree"](41.0175,28.8825,41.0335,28.9005););
out body geom;
```

## Kaynaklı düzeltmeler
`data/overrides.json` OSM id'ye göre bina yüksekliği, çatı tipi (`h` kırma, `v` tonoz) ve renkleri düzeltir; her kaydın `kaynak` alanı vardır.
- Kimya-Metalurji Fakültesi: avlular, tonozlu metal çatı, kışla çatı hizasının altında yükseklik — S+ Architecture proje sayfası
- Davutpaşa Kışlası ve Mescidi: taş yapı, kırma çatı — Vikipedi, OSM etiketleri
- Elektrik-Elektronik, Fen-Edebiyat (A, B, D, E blokları) ve Kimya-Metalurji: yükseklik, çatı tipi ve renkleri — Havadan Harita'nın Sketchfab'deki drone modeli, yalnızca görsel referans (model projede yok)

Bina kat planları YTÜ Yapı İşleri Daire Başkanlığı'ndadır ve kamuya açık değildir.

## GitHub Pages (tek kişilik)
`main` dalına her push'ta `.github/workflows/pages.yml` oyunu derler ve `public/` klasörünü yayınlar:
https://talha24052050.github.io/davutpasacampus/
Pages'te sunucu olmadığı için oyun tek kişilik açılır (sohbet yalnızca kendi ekranında görünür).
Bir sunucu çalışıyorsa `?sunucu=wss://adres/ws` ile ona bağlanılabilir. Yerelde tek kişilik denemek için `?tek=1`.

## Yayına alma
Herhangi bir Node.js sunucusunda (VPS, Render, Fly.io, Railway…) `npm run build && npm start`.
Önüne HTTPS veren bir vekil (Cloudflare, Caddy, nginx) koyarsan WebSocket otomatik `wss://` olur.

## Lisanslar
- Kod: MIT
- Harita verisi: © OpenStreetMap katkıcıları, ODbL 1.0 — https://www.openstreetmap.org/copyright
- Yükseklik: Tilezen/Mapzen Terrain Tiles (AWS Open Data), SRTM — USGS
- Three.js: MIT

Test için saati sabitlemek: `http://localhost:8080/?saat=14`
