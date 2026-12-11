# Eksikler ve sonra bakılacaklar

Yapılan bir işte eksik kalan, tahmine dayanan ya da doğrulanmayan her şey buraya yazılır. Biri bitince satırı silinir.

## Binalar (drone modellerinden işlenenler)
Kaynak: Havadan Harita'nın Sketchfab modelleri (indirilemez, yalnızca görsel referans).
İşlenecek modeller: ~~1-2-3 E.Elektronik/Fen-Edb/Kimya~~, ~~4 Kütüphane~~, ~~5 İnşaat~~, ~~6 Kapalı Spor Salonu~~, ~~7 Kapalı Yüzme Havuzu~~, ~~8 İİBF~~, ~~9 Yemekhane~~, ~~10 Kız Yurdu~~, ~~11 Eğitim~~, ~~12 Yabancı Diller YO~~, ~~13 İdari Bina~~.

- Dış ayrıntı sistemi eklendi (cephe tipi, uç cephe rengi, korkuluk, kat silmesi, sütun, saçak, ışıklık). Bununla ilgili kalanlar:
  - Kütüphane: sütunların hangi cephede olduğu (giriş yönü) tahmin; ekranda yalnızca uzaktan görüldü.
  - Elektrik-Elektronik: omurganın kavisli duvarı ve cam bandı düz kutularla çizildi; gerçekteki cam bant eğimli. Duvar yüksekliği (3,2 m) tahmin.
  - Fen-Edebiyat ve İnşaat ayrıntıları ekranda tek tek kontrol edilmedi.
  - Spor salonu bordo uç cephesindeki bant pencereler koyu cam yerine gri görünüyor; renk ayarı gerekebilir. Saçağın hangi cephede olduğu tahmin.
  - Henüz yapılamayanlar: eğik/kavisli cepheler, balkonlar, merdivenler, giriş kapıları, cephe kaplama dokusu.
- **Tahmin olanlar (kampüsü bilen biri kontrol etmeli):**
  - Elektrik-Elektronik blokları 4 kat (14 m) — yan açıdan net görülemedi.
  - Fen-Edebiyat A, D, E blokları haritadaki konumla eşleştirildi; çatı renkleri (kırmızı / koyu kahve) yer değiştirmiş olabilir.
  - Kütüphanenin ek binası (OSM 1133802116) konumdan eşleştirildi.
  - İnşaat Fakültesi: hangi kare bloğun A/B/C, hangisinin D/E/F olduğu modelden ayırt edilemedi; hepsine aynı görünüm verildi. Kırmızı merdiven kuleleri haritadaki 10x10 m'lik küçük binalarla eşleştirildi.
  - Kapalı Spor Salonu: OSM'de adı yok; havuz ve tenis kortlarının yanındaki 38x49 m'lik bina (OSM 1052801544, etiketi 'commercial') olarak eşleştirildi ve adı verildi. Yanlışsa doğru bina söylenmeli.
  - Kapalı Yüzme Havuzu: teknik bölüm (çatısı makineli alçak kısım) otopark tarafındaki kısa uca konuldu; derinliği (%22, ~11 m) ve yüksekliği (7 m) tahmin. Çatı makinelerinin yerleri rastgele.
  - İİBF: cephedeki bej köşe panelleri ve camlı merdiven yarıkları çizilmedi (cephe düz turuncu, bej yalnızca silmelerde). Avlunun içindeki alçak bej çatılı bölüm OSM'de yok, çizilmedi. Arka kanat 4 kat (14,4 m) tahmin.
  - Yemekhane: girişteki içeri çekilmiş orta bölüm ve camlı giriş saçağı çizilmedi (cephe düz). Yanındaki uzun yapının önündeki kemerli açıklıklar çizilmedi.
  - Kız Yurdu (10. model): soldaki 3 katlı yurt (OSM 524378571, duvar 9,8 m + çatı 2,6 m), sağdaki 2 katlı yurt (OSM 524380650, duvar 7,2 m + çatı 1,1 m) ve ortadaki uzun ek yapı (OSM 1052805326 + 1052805325) yükseklikleri tahmin edildi. Ortadaki bloğun açık merdivenleri ve kırmızı-beyaz dikey cephe panelleri kat silmesi ve düz bitişik kutu olarak sadeleştirildi; sağdaki yurdun çatısındaki güneş kolektörü `sk` ile, yol cephesindeki büyük camlı köşe girişi ise standart pencerelerle temsil edildi.
  - Eğitim Fakültesi (11. model, OSM 900518084): 4 kat duvar yüksekliği (13,8 m) tahmin edildi. Cephedeki dağınık beyaz ve kırmızı çıkmalı kutu pencere çerçeveleri bina sisteminde tek tek yapılamadığı için beyaz ve kırmızı yatay kat silmeleriyle (`sb`) temsil edildi; ön uçtaki 3 katlı teras kademesi, bodrum otopark rampası ve kuzeybatı ucundaki alçak konferans/amfi kütlesi OSM'de tek çokgen olduğu için aynı kotta kaldı. Çatıdaki iki ışıklık şeridi `kn` ile yerleştirildi, klima ünitelerinin yerleri rastgele.
  - Yabancı Diller Yüksekokulu (12. model): ana omurga (OSM 664705166, 13,8 m), arkadaki üç kare derslik bloğu (OSM 664481590, 664481602, 664481604; 12,2 m + 2 m çatı) ve öndeki üç kanat (OSM 664502912, 664502914, 664503469; 10,2–14 m) yükseklikleri tahmin edildi. Öndeki iki yarım silindir kulenin tam boy koyu gri cephesi çokgen içinde ayrı boyanamadığı için çatı üstü uzantıları koyu gri `kn` duvarı olarak eklendi; kuzeydoğu kama blokların çatısındaki dekoratif kemer kirişi çizilmedi.
  - İdari Bina / Kongre ve Kültür Merkezi (13. model): Sketchfab'da "13-YTÜ Davutpaşa / İdari Bina" olarak adlandırılan model, ayak izi ve çevre yollarıyla doğu yerleşkesindeki OSM 665161029 (`amenity=conference_centre`, adı yoktu) ile eşleştirilip "Kongre ve Kültür Merkezi" adı verildi; arkasındaki Misafirhane (OSM 909265479) de aynı modelden güncellendi. Ana binanın yüksekliği (11,2 m), ortadaki yeşil oditoryum çatı yükseltisi ve iki yan kanattaki cam ışıklıklar (`pir` dizisiyle) yaklaşık ölçülerle modellendi; sol kanattaki sütunlu açık sundurma ve dış merdivenler sadeleştirildi.
  - Büyük Ev: Ocak 2025 dış cephe fotoğraflarına göre güncellendi (aşağıda); çatı üst rengi (`#4a4e54`) fotoğraftan tam görünmediği için kullanıcı onayıyla seçildi.
- Kampüste bir de "Merkez Kütüphanesi" (OSM 1389339349) var; hangi modelde olduğu belli değil, henüz işlenmedi.
- Yapı İşleri'ne gönderilen vaziyet planı / kat bilgisi e-postasının cevabı bekleniyor.

## Gezi menüsü
- Aynı adlı binalardan yalnızca biri listeleniyor (ör. birden fazla "D Blok", "A Blok", "B Blok"). Adların yanına fakülte adı eklenmeli.

## Ring (41AT)
- Sağ (kapı) tarafı ekranda hiç görülmedi.
- Görünür sekmede ileri sürüş test edilmedi (geri vites çalıştı).
- Yolcuların koltukta oturuşu ekranda görülmedi (iki oyuncu gerekiyor).
- Tekerlek üstündeki koltuklar gerçek otobüsteki gibi yükseltilmiş değil.
- İETT / İBB logoları yazıyla çizilmiş benzerler, özgün logo dosyaları değil. Proje herkese açılırsa "İETT ve İBB ile bağlantısı yoktur" notu eklenmeli.

## Radar ve gösterge
- Radarın kamerayla doğru döndüğü ve tıklayınca doğru yere ışınladığı ekranda denenmedi (yalnızca hesap kontrol edildi).
- Vice City tarzı için kullanıcının göndermek istediği referans görsel ulaşmadı; mevcut tasarım onaylandı ("böyle kalsın").

## Uçan halı / scooter
- Scooter ekranda denenmedi.

## Telefon
- Yeni dokunmatik düzen yalnızca bilgisayarda telefon taklidiyle (390×844 dikey, 844×390 yatay) denendi; gerçek bir telefonda, özellikle iPhone Safari'de denenmedi.
- Joystick ve ▲ düğmesine aynı anda basma (koşarken zıplama) gerçek dokunmayla denenmedi.
- Telefonda kamera iki parmakla yakınlaştırılıyor; tek parmakla bakış ile joystick'in çakışıp çakışmadığı gerçek cihazda kontrol edilmeli.

## Ortabahçe süs ağaçları
- Ağaçların yeri (kuzey -145,-99; güney -225,-1), boyu (13 m) ve biçimi (çam) tahmini; gerçekte Ortabahçe'de böyle iki ağaç yok, oyun için eklendi. Yerleri `data/overrides.json` → `susAgaclari`.
- Süsler çok oyunculu sunucuda `kayit/susler.json` dosyasında saklanır (git'e girmez). Sunucu kapanıp açılınca süsler kalır, ama "geri al" yalnızca aynı oturumda takılan süsler için çalışır.
- Kötüye kullanıma karşı yalnızca hız sınırı (0,2 sn) ve ağaç başına 400 süs sınırı var; süsleri silen bir yönetici aracı yok (gerekirse `kayit/susler.json` silinip sunucu yeniden başlatılır).
- GitHub Pages (tek kişilik) sürümünde süsler yalnızca o tarayıcıda saklanır; arkadaşlar birbirinin süsünü görmez.
- Gerçek telefonda dokunarak süs takma denenmedi (yalnızca masaüstü görünmez tarayıcıda denendi).

## Fakülte seçimi ve Ortabahçe hakimiyeti
- Fakülte renkleri ve kısaltmaları (STF, TKP, EĞT…) uydurma; resmî renkler değil.
- Ortabahçe bölgesi olarak kışla iç avlusu çokgeni (OSM 625567217) kullanılıyor; bayrak ve tabela iki süs ağacının ortasında (-185, -50), yeri tahmini.
- Fakülte seçimi doğrulanmıyor: herkes istediği fakülteyi seçebilir. Hakimiyet yalnızca o an bağlı oyunculara göre, kaydedilmez.
- Tek kişilik modda bölgeyi yalnızca kendin alabilirsin (rakip yok).
## Yemekhane panosu ve yemek takviyesi
- Liste SKS'nin sitesinin kendi kullandığı `https://sks.yildiz.edu.tr/api/food-menu` adresinden geliyor (resmî/belgeli bir API değil; değişirse pano "Menü alınamadı" der). Oyun sunucusu `/yemek.json` ile saatte bir tazeler; GitHub Pages her gün 03:00 UTC'de yeniden derlenip `public/yemek.json`'ı günceller.
- SKS menüyü birkaç gün önceden yayımlıyor; bugünün menüsü yoksa son yayımlanan gün "son menü: …" diye gösteriliyor.
- Yemek saatleri gerçek saat değil, kampüs saati (bir gün 24 dk): öğle 11:30–14:30, akşam 17:00–19:15 → gerçekte birkaç dakikalık pencereler.
- Pano yeri (Yemekhane'nin Ortabahçe'ye bakan kuzeydoğu cephesi önü) tahmini; gerçek kapı yeri doğrulanmadı.
- Takviye: 90 sn %40 hızlı yürüme ve kendi etiketinde 🍲. Diğer oyuncular senin 🍲 simgeni görmüyor (sunucuya iletilmiyor).
## Kampüs kedileri ve köpekleri
- 7 kedi (Tekir, Pamuk, Zeytin, Paşa, Duman, Mırmır, Karamel) ve 2 köpek (Karabaş, Çomar); isimler, renkler ve yuva yerleri (Ortabahçe, Büyük Ev, Hokka, Kayıntı çevresi) uydurma/tahmini.
- Dolaşma ortak saate bağlı, herkes aynı yerde görür. Ama "takip" yalnızca seveninin ekranında: diğer oyuncular hayvanı yuvasında dolaşırken görür (sunucuya iletilmiyor).
- Hayvanlar binalara girmez ama ağaç, bank gibi küçük engellerin içinden geçebilir; takipte çok hızlı koşarsan (scooter/halı) geride kalır, sonra yuvasına döner.
- Görünmez tarayıcı Büyük Ev çevresinde saniyede 1 kare çizdiği için takip, oyun adımları elle ilerletilerek doğrulandı; gerçek tarayıcıda/telefonda denenmedi.
## Ring durakları, kaptan puanı, 08:30 kalabalığı
- Durak yerleri (A Kapısı, Orta Bahçe, Yemekhane, Teknopark) tahmini; Antigravity yol kenarlarından seçti, gerçek IETT/ring durakları doğrulanmadı.
- Kaptan puanı: durağa 20 m yakın ve 1,5 m/sn'den yavaş otobüse binen/inen her yolcu için +1; aynı yolcu-durak-iş 60 sn'de bir. Puan kaydedilmez, sunucu yeniden başlayınca sıfırlanır. Çok sayıda sahte bağlantıyla puan şişirilebilir.
- Yolcunun hangi otobüste olduğu yakınlıktan (8 m) çıkarılıyor; iki ring yan yana durursa yolcular karışabilir.
- Kalabalık: 27 koltuk, 14 ayakta, 2 kapıdan sarkan, 14 tavanda. Yerleşim kimlik sırasına göre, herkeste aynı. Ayaktakiler/tavandakiler otobüs giderken sallanmıyor (yalnızca tavandakiler hafifçe).
- Tepki tuşları: Z "İnecek var!", X "Kaptan orta kapı!", şoför için H korna. Telefonda düğme. Tek kişilik modda anlamı yok (yolcu yok).
## Davutpaşa Fırtınası
- Ortalama 10–15 dakikada bir, 60–120 sn süren fırtına; sıklık, şiddet (en çok ~80 km/sa) ve rüzgâr adları (Lodos, Poyraz…) oyun için seçildi, gerçek Davutpaşa rüzgâr verisi değil.
- Fizik: yürürken savrulma (havadayken daha çok), scooter rüzgâra karşı %45'e kadar yavaşlar/arkadan hızlanır, halı sürüklenir/sallanır/yükselip alçalır. Ring etkilenmez. Diğer oyuncuların savrulması onların konum bilgisiyle gelir.
- Parçacıklar telefonda 180, masaüstünde 500. Gerçek telefonda performans denenmedi; ağaçlar sallanmıyor.
- Test: sunucuda RUZGAR_TEST=1 (hemen başlar), RUZGAR_SURE_MS / RUZGAR_ARALIK_MS; tek kişilik modda adres sonuna ?firtina.
## Kütüphane: yer kapma ve Pomodoro
- Çalışma alanları Merkez Kütüphanesi ve İlhan Varank Kütüphanesi'nin önündeki boş yerlere kondu (bina ve yollara çarpmayacak şekilde hesaplandı); gerçekte orada bank/masa olup olmadığı doğrulanmadı. Her alanda 8 kişilik yer var.
- Yerleri ve tamamlanan Pomodoro'ları sunucu tutar; kaydedilmez, sunucu yeniden başlayınca taçlar sıfırlanır. Tek kişilik modda taç sayısı tarayıcıda saklanır.
- "Gerçekten ders çalışıyor mu" bilinemez: taç, 25 dk boyunca bankta kesintisiz oturana verilir (sekme arka planda olabilir).
- Sekme arka plandayken tarayıcı oyunu durdurur ama sunucu sayar; tarayıcılar arka plandaki sekmeleri bir süre sonra uyutabilir/bağlantıyı kesebilir (özellikle telefonda) — o zaman oturma biter. Uzun süre açık bırakma gerçek tarayıcıda denenmedi.
- Test: sunucuda POMO_DK / MOLA_DK (dakika) ile süreler kısaltılabilir.

## Emote'lar, sahada top, Yıldız Parçaları, Ortabahçe sahnesi (2026-12-07)
- **Konuşma balonu** zaten vardı (sohbet mesajı 7 sn kafa üstünde); yeni bir şey eklenmedi.
- **Emote'lar (Z/X/C/V)**: yalnızca yürürken; hareket edince biter. Duruşlar elle ayarlandı, yalnızca masaüstü ekranında bakıldı. Telefonda emote düğmeleri sağ üstte (top:120px); telefon düzeni **denenemedi** (görünmez tarayıcı mobil testte takıldı), uçma düğmeleriyle çakışabilir.
- **Top**: kampüs içindeki 3 futbol ve 2 basketbol sahasında birer top. Sunucu fiziği 30 Hz, yayın 10 Hz; istemci arada aynı fizikle tahmin eder. Gecikmeli bağlantıda top küçük sıçramalar yapabilir (tahmin değil ölçüm yok). Sahalar tel örgülü varsayıldı (top dışarı çıkmaz). Takımlar sabit değil: hangi kaleye girerse o taraf (Lacivert/Sarı) sayılır. Basket şutu otomatik nişanlı, isabet yalnızca mesafeye bağlı (2 m %100, 4 m ~%86, 7 m ~%14; simülasyonla ölçüldü). Skor 3 dk kimse oynamazsa sıfırlanır; kaydedilmez.
- **Yıldız Parçaları**: 10 parça çatılara/göğe kondu (Tarihi Kışla, Hamam, Mescit, Otağ-ı Hümayun, Kongre Merkezi, Gülbahar Hatun Yurdu, Spor Salonu, Yabancı Diller, Ortabahçe ağacı tepesi, Teknopark göğü). **Sancak Köşkü** harita verisinde olmadığı için kullanılamadı. Kışla parçası kışla binasının güneydoğu köşesine yakın, Hamam'a yakın düştü (kışla çokgeninin içinde nokta seçimi tahmini). İlerleme tarayıcıda (localStorage); sunucu altın ödülü **doğrulamaz**, istemcinin sözüne güvenir (yalnızca görünüş).
- **Sahne ve Davutpaşa FM**: müzik ses dosyası değil, Web Audio ile anlık üretilen telifsiz lo-fi (A bölümü pentatonik, B bölümü hicaz). Türkçe rock radyo yayını eklenmedi: gerçek radyolar telifli ve sitenin güvenlik politikası (CSP) dış ses akışına izin vermiyor. Ses yalnızca hatasız çalıştığı ve ölçüleri ortak saate göre planladığı açısından denendi; **kulakla dinlenmedi**, ses seviyesi/tınısı ayar isteyebilir. Sahneye 170 m'den uzakta çalmaz; N tuşu ya da düğme ile kapatılır. Tarayıcı kuralı gereği ilk tıklama/tuştan sonra başlar.

## Net zemin çizgileri, saha ayrıntıları, genel kontrol (2026-12-07)
- **Neden silikti**: tüm zemin tek 4096 px dokuyla 2 km'ye geriliyor (~2 piksel/metre); 12-15 cm çizgiler bulanıklaşıyordu. Artık sahalar kendi dokusuyla (~18-40 piksel/metre) ayrı düzlemde, yol orta/kenar çizgileri ve otopark çizgileri araziye yapışık ince şeritlerle çiziliyor (`src/zemin.js`). Yol kenarı/asfalt sınırı hâlâ genel dokuda (biraz yumuşak).
- **Sahalar**: futbolda biçilmiş çim şeritleri, ceza noktası/yayı, köşe yayları; halı sahada kale 5 x 2 m (önce 7,3 m'ydi; fizik de buna göre). Basketbolda boyalı alan, FIBA üçlük çizgisi, serbest atış çemberi, "YTÜ" yazısı. Tel örgü çit, köşe projektörleri, yedek bankları eklendi. **Çite çarpılmaz** (oyuncu içinden geçer; top seker). Projektörler gece ışık saçmaz, yalnızca parlar.
- Kampüs dışındaki tenis/voleybol/futbol sahaları da yeni dokularla çiziliyor ama 3B çit/kale yalnızca toplu 5 sahada.
- **Bayrak** arka yüzündeki ayna yazı düzeltildi.
- **Genel kontrol**: sunucuya 300 bozuk/rastgele mesaj gönderildi, çökmedi, süs kaydı bozulmadı. Tarayıcıda tek kişilik ve sunuculu modda sayfa hatası yok; araç modları, emote, top, kütüphane otur/kalk, süs paneli aç/kapa denendi. Görünmez tarayıcı çok yavaş (~1 kare/sn) olduğu için akıcılık ve telefon düzeni ölçülemedi.

## Sis ve yol kenarları (7 Aralık)
- Sis 1100–3200 m'ye itildi; kampüs içinde pus yok. Uzak şehir artık net göründüğü için gece/alacakaranlıkta ufuk farklı durabilir (bakılmadı).
- Yollar, bordürler ve yaya yolları zemin dokusundan çıkarılıp araziye yapışık şeritlere çevrildi: ~370 bin köşe / ~440 bin üçgen, ~14 MB ekran kartı belleği (hesap, ölçüm değil). Telefonda kare hızına etkisi denenmedi.
- Dik şev/kavşak kenarlarında arazi yer yer bordür şeridinin içinden küçük üçgenler halinde çıkabiliyor (ekran görüntüsünde birkaç yerde görüldü).
- Merdivenler de keskin şeride çevrildi (düz şerit + basamak çizgileri; gerçek 3B basamak değil).

## Performans (7 Aralık)
Ölçüm görünmez tarayıcıda (yazılımsal ekran kartı), Ortabahçe'de yerden bakış; kare süresi bu ortamda anlamlı değil, sayılar anlamlı:
- Kare başına üçgen 1,70 milyon → ~0,93 milyon; çizim çağrısı 541 → 416.
- Zemin ağı ve yol şeritleri ~512 m'lik parçalara bölündü (görünmeyen parça çizilmez); yol şeritleri boyuna 4 m'de bir örnekleniyor.
- 300 m'den uzak küçük nesne grupları (figür, kedi, durak, araç vb.) çizilmiyor; 160 m'den uzak NPC'ler gizli ve animasyonsuz. Yıldız Parçaları hariç.
- Telefonda gölge haritası 1024 ve sert gölge (PCF). Uyarlanır çözünürlük: 2 sn ortalaması ~38 fps altındaysa piksel oranı 0,25 düşer (telefonda en az 0,75, bilgisayarda 1), uzun süre rahatsa geri çıkar.
- Denenmedi: gerçek telefonda kare hızı; uyarlanır çözünürlüğün gidip gelme (salınım) davranışı; 300 m sınırında nesnelerin birden belirmesi göze batıyor mu.
- Kalan büyük kalemler: ~525 gölge düşüren nesne, ~244 ayrı malzeme (çoğu sahne, kedi, araç ve figür parçaları).

## Bina ve nesne birleştirme (7 Aralık)
- Binalar zaten malzemeye göre tek ağdı; asıl sorun tek parça olmalarıydı (bütün şehir her karede ekranda ve gölgede çiziliyordu). Bina gövdesi, çatı, ayrıntı, duvar/çit ve ağaçlar 256 m'lik karolara bölündü.
- Hareketsiz gruplar (ring durakları, kütüphane çalışma alanları, saha donatısı, kaleler/potalar) malzemeye göre birleştirildi (src/birlestir.js).
- Figürlerde gövde+baş+saç+gözler köşe renkli tek parça (10 → 6 parça). Yürürken baş da gövdeyle birlikte 4 cm yaylanıyor (eskiden yalnız gövde).
- Ölçüm (aynı nokta, Ortabahçe'den yerden bakış): kare başına üçgen ~927 bin → ~501 bin, çizim çağrısı 416 → 398. Karolama çağrı sayısını biraz artırıyor, üçgeni azaltıyor; telefonda hangisinin baskın olduğu denenmedi.
- Ortabahçe sahnesi: hareketsiz kutular köşe renkli tek parça (22 → 12 parça; yanıp sönen 6 lamba ve titreşen 4 hoparlör zarı ayrı). Kedi/köpek: gövde+sırt bir, baş+burun+göz+kulak bir parça (~15 → 7). Baş artık burnu, gözü ve kulağıyla birlikte dönüyor (eskiden yalnız baş küpü dönüyordu). Kedi gözleri artık ışıktan etkileniyor (eskiden her zaman parlak), gölgede biraz koyulaşabilir.
- Bu adımdan sonra Ortabahçe ölçümü: çizim çağrısı 398 → 337.
- Araçlar: düz renkli parçalar köşe renkli birleştirildi (src/birlestir.js renkliBirlestir). Scooter 7 → 2-3, halı püskülleri 12 → 1, ring otobüsünde iç mekân + çatı + ayna + lamba + tekerlekler birkaç ağa indi (dokulu gövde ve LED tabelalar ayrı). Ölçüm sayısı alınmadı, yalnız görüntü kontrol edildi (scooter, halı, otobüs).
- Ring kornası (H) baştan beri çalışmıyordu: yazısı listede yoktu, düğmede "undefined" görünüyor ve diğer oyunculara balon gitmiyordu. Düzeltildi ("Dıt dıt! 📯"); çok oyunculu ortamda başka bir oyuncunun duyduğu denenmedi.

## A Kapısı ve Davutpaşa-YTÜ Metro üst geçidi (7 Aralık)
- Kaynak: Google Maps Street View (Ağustos 2025, yalnızca görsel referans) + OSM 904582255 (A Kapısı tacı) ve OSM 724056111 (Metro üst geçidi / spiral rampalar).
- `src/a-kapisi.js`: monolitik beton/taş portal kemeri (38,9 m açıklık, iki yaya geçidi, kabartma "YILDIZ TEKNİK ÜNİVERSİTESİ" lentoları, kabartma YTÜ armalı ve "A KAPISI" yazılı iç sütunlar), merkez güvenlik kulübesi, sarı-beyaz boyalı orta ada, kalkık araç bariyerleri, iki yanda antrasit yaya saçakları ve turnikeler, peyzajlı giriş adası, nane-yeşil alınlı ve siyah kafes korkuluklu spiral metro rampaları + beyaz çelik kafes üst geçit köprüsü.
- **Tahmin / doğrulanmayan ayrıntılar:**
  - Portal yüksekliği (7,8 m net geçiş / 10,2 m toplam) ve yaya geçidi yüksekliği (5,2 m) Street View görüntüsünden orantıyla tahmin edildi.
  - Araç bariyerleri 41AT ring otobüsü ve oyuncuların takılmadan geçebilmesi için açık/kalkık konumda bırakıldı; turnikeler görsel (çarpışma yalnızca 4 beton ayak ve güvenlik kulübesinde).
  - Metro üst geçidinin doğu istasyon giriş binası, asansör kulesi ve M1A toteminin tam yeri yakın çekimde görülmedi (bot doğrulaması nedeniyle durduruldu); totem batı spiral rampa ayağına yaklaşık konumlandırıldı.
  - Üst geçit ve spiral rampalar şu an görsel 3B yapı; oyuncuların üst geçidin üzerine yürüyüp çıkması için 2. kat yürüme kotu (köprü yürüyüş fiziği) henüz eklenmedi (uçan halıyla üstünden geçilebilir).

## Kampüs çevre duvarı ve ufuk eteği (7 Aralık)
- **Çukur bölgeleri örten dış düzlem düzeltildi:** `src/world.js`'deki 12 km'lik `outer` düzlemi `y = 29,9 m` kotundan geçtiği için kampüsün çukurda kalan %41,4'ünü (A Kapısı, Kongre Merkezi, güney Teknopark) yukarıdan bakıldığında zeytin yeşili bir katmanla örtüyordu. Arazi ızgarasının yalnızca dış kenarlarına dikilen içi boş ufuk eteğine çevrildi.
- **Kampüs çevre duvarı (`src/cevre-duvari.js`):** Yandex Panorama (2024, Yıldız Cd.) referans alınarak 5,1 km'lik tüm `data.campus` sınırı boyunca ham gri beton, dönüşümlü dikey beton ızgaralı / gömme kare panolu bölmeler, 6 m'de bir 3B beton payandalar ve üstte V-konsollu jiletli tel şeridi eklendi (256 m karolara bölünmüş ve çarpışmalı).
- A Kapısı ve tüm yol kesişimlerinde (B Kapısı, Teknopark/C Kapısı, yaya geçişleri) otomatik geçiş boşluğu bırakıldı; duvar A Kapısı'nın kuzey ve güney ayaklarına bağlandı.
- **Tahmin / kalanlar:** Duvarın bazı kısımlarında gerçekte farklı istinat yüksekliği veya ferforje korkuluk olabilir (kullanıcı isteği doğrultusunda tek tip kampüs duvarı tüm çevreye uygulandı). B Kapısı / C Kapısı gibi diğer girişlerde şimdilik yalnızca açık geçiş boşluğu var (A Kapısı dışındaki kapı kemerleri modellenmedi).

## 2024–2026 fotoğraflarıyla güncellenen kampüs binaları (7 Aralık)
- **Yıldız Teknopark A1–D2 blokları (`665897399`–`665901861`):** Ocak 2025 `A1 Blok` fotoğrafına göre (3 kat, açık soğuk gri `#d0d4d8`, petrol mavisi bant cam, düz çatı ve parapet) güncellendi; `A2–D2` blokları kullanıcı onayıyla aynı tipte işlendi.
- **YTÜ Merkez Laboratuvarı (`909424740`):** Ocak 2025 dış fotoğraflarına göre (3 kat, gümüş-gri cephe + koyu arduvaz gri giriş kanadı, yatay bant camlar) güncellendi.
- **Şehit Mehmet Şefik Şefkatlioğlu Anaokulu (`524024414`):** Ocak 2025 ön cephe fotoğraflarına göre (krem cephe, turuncu ve koyu gri vurgular, giriş saçağı) güncellendi; çatı üst rengi (`#54595f`) kullanıcı onayıyla seçildi.
- **YTÜ Davutpaşa Lojmanları (`C1, C2, F, J1–J3, K1–K2, L1–L3`):** 2024 Yandex Panorama + Ocak 2025 fotoğraflarına göre (5 kat + çatı merdiven kulesi, kırık beyaz-gri cephe, zeytin/hardal kule vurgusu) güncellendi.
- **KYK Gülbahar Hatun Öğrenci Yurdu (4 ana blok + `1133757761` Sosyal Tesisi):** 2024 Yandex Panorama'ya göre (sıcak krem cephe, kırık beyaz silmeler, kırma çatı) güncellendi; Sosyal Tesisi bloğu kullanıcı onayıyla aynı stilde işlendi.
- **Otağ-ı Hümayun (`664813158`):** Ekim 2026 Yandex Maps fotoğrafı ve kullanıcı onayıyla güncellendi; `src/world.js`'ye sekizgen taş kasnak + kurşuni gri kubbe + alem desteği (`kubbe`) eklendi, kalker taş cephe (`#cfc9b8`) ve taş silmeler uygulandı.
- **Büyük Ev (`525243971`):** Ocak 2025 Yandex Maps fotoğraflarına göre (terakota/tuğla tonlu cephe, açık gri beton uç ayaklar ve ön revak sütunları, tam boy koyu çerçeveli cam cephe, arka camlı teras saçağı) güncellendi; çatı rengi (`#4a4e54`) kullanıcı onayıyla seçildi.
- **YILDIZ CAFE (`663855440` + çevresindeki `663855441` veranda örtüsü):** Ocak 2025 Yandex Maps fotoğraflarına göre iki kademeli koyu antrasit çelik/cam modern pavyon olarak güncellendi.
- **Yıldız Teknik Store (`663853431`):** Ocak 2025 Yandex Maps fotoğraflarına göre (2 kat, açık gri beton panel cephe, koyu gri yatay fuga şeritleri, iki katlı cam vitrin) güncellendi.
- **Academic Lounge (`663491892` + önündeki `662567621` veranda örtüsü):** Ocak 2025 Yandex Maps fotoğraflarına göre (koyu antrasit çelik/cam pavyon, açık gri beton yan duvar, kırmızı tenteli/saçaklı ön veranda) güncellendi.
- **2024+ fotoğrafı bulunmadığı için dokunulmayanlar:** Topraksız Tarım Serası (`900899685`), Tarihi Hamam (`624676667`), Merkez Kütüphanesi (`1389339349`), Eskafe (`1035200147`).

## Arkadaş PR'ı (#1) incelemesi (7 Aralık)
- Denendi: derleme, sayfa hatasız açılıyor, gzip/ETag çalışıyor, bozuk mesaj testi (sunucu ayakta kaldı), arkadaşlık isteği → kabul → DM akışı, arkadaş olmayana DM engeli, DM'deki HTML düz metin gösteriliyor, A Kapısı görüntüsü düzgün.
- **Kapatıldı:** önceden kodu istemci kendisi bildiriyordu; biri çıkınca başkası onun kodunu alıp arkadaşlarına onun adına DM atabiliyordu. Artık kod, tarayıcıda saklanan gizli anahtardan (`ytu.sir`) sunucu anahtarıyla (HMAC, `kayit/kod-anahtari`) türetiliyor; taklit testi engellendi, gerçek sahibi aynı kodu alıyor.
- Geçiş: güncellemeden sonra herkesin kodu bir kez değişir; eski koddan kayıtlı arkadaşlar çevrimdışı görünür, yeniden eklenmeleri gerekir.
- Sunucuyu taşırken `kayit/kod-anahtari` dosyası da taşınmalı (ya da `KOD_ANAHTARI` ortam değişkeni verilmeli), yoksa tüm kodlar değişir.
- Tarayıcı verisi silinirse gizli anahtar da gider, kod değişir (hesap sistemi gelince çözülebilir).
- Telefonda ve çok oyunculu gerçek kullanımda denenmedi.

## Hesaplar, öğrenci maili doğrulama, DM kısıtı (7 Aralık)
- Sunuculu oyunda giriş zorunlu (kullanıcı adı + şifre); görünen ad kullanıcı adıdır. Tek kişilik modda (`?tek=1`, GitHub Pages) eski takma ad ekranı kalır.
- DM yalnızca **iki tarafın da** @std.yildiz.edu.tr maili doğrulanmışsa gider (gönderen doğrulanmamışsa da, alıcı doğrulanmamışsa da engellenir). Arkadaş isteği herkese açık.
- Arkadaş kodu artık hesaptan türetiliyor; önceki tarayıcı-anahtarı (`ytu.sir`) kaldırıldı. Eski kodlar bir kez daha değişir.
- **Mail gönderimi gerçek bir SMTP hesabı ister** (`SMTP_URL`, `MAIL_FROM`; README'de). Ayarlanmadan kod yalnızca sunucu konsoluna yazılır; yani şu an gerçek öğrenciler kodu alamaz. YTÜ mail sunucusunun dış maillerin spam'e düşürüp düşürmediği denenmedi.
- Güvenlik önlemleri: scrypt (N=16384), aynı anda en fazla 4 özet hesabı, hesap başına 5 yanlış şifrede 5 dk kilit, IP başına 10 dakikada 20 giriş/kayıt (tünel arkasında `cf-connecting-ip`), mail kodu 15 dk geçerli / 5 deneme / dakikada 1 / günde 8, bir mail tek hesapta doğrulanabilir. ALI/Ali/alı/ali aynı kullanıcı adı sayılır.
- Eksik: hesap silme yok, oyun içinden şifre değiştirme yok (şifre sıfırlamayla değiştirilebilir); oturum anahtarı süresiz (çıkış yapınca geçersiz olur, hesap başına son 10 oturum tutulur).
- `kayit/hesaplar.json` düz JSON dosyası; çok sayıda kullanıcıda (binler) bir veritabanına geçmek gerekir. Yedeklenmeli.
- Uçtan uca test (21 kontrol) ve tarayıcıda kayıt → mail kodu → onay rozeti denendi. Telefonda ve gerçek SMTP ile denenmedi.

## Şifre sıfırlama (7 Aralık)
- Giriş ekranında "Şifremi unuttum": kullanıcı adı → "Kod gönder" → hesabın **doğrulanmış öğrenci mailine** 6 haneli kod → yeni şifre. Sıfırlanınca o hesabın bütün eski oturumları kapanır, kilit açılır ve oyuna doğrudan girilir.
- **Maili doğrulanmamış hesapların şifresi sıfırlanamaz** (başka kanıt yok). Ekranda bu yazıyor; bu kişiler yeni hesap açmalı.
- Hesap var mı yok mu belli olmasın diye "Kod gönder" her durumda aynı cevabı veriyor.
- Sınırlar: kod 15 dk geçerli, 5 yanlış denemede geçersiz, tek kullanımlık, dakikada 1 / günde 5 kod; IP başına giriş sınırı burada da geçerli.
- Test: 12 sunucu kontrolü ve tarayıcıda uçtan uca sıfırlama denendi. Gerçek SMTP ile denenmedi (kod şu an sunucu konsoluna yazılıyor).

## Kimya-Metalurji, Eğitim Otoparkı, Kız Yurdu Çitleri ve Yıldız Store Ring Durağı (7 Aralık)
- **Kimya-Metalurji Fakültesi (`src/kimya-metalurji.js`, OSM `7608704`):** Eski `ExtrudeGeometry` bevel hatasından kaynaklı avlu üstü üçgen taşma kaldırılarak yapı sıfırdan modellendi (Google Maps uydu/yer fotoğrafları + S+ Architecture Phase 1 & Phase 2 referansı): 3 kat (`10,2 m`), zemin benekli gri taş kaide (`#c4c3bd`), üst katlar kırık beyaz prekast (`#e6e5df`), terakota saçak/iniş boruları (`#7a4b3e`), kanat başına bağımsız 11 adet gümüş-gri kenet metal tonoz çatı, 2 katlı cam geçiş köprüleri, 3 yarı silindirik giriş/merdiven kulesi, yuvarlak çelik sütunlu ana giriş revakı + tabela ve açık iç avlulara selvi/çam ağaçları, taş yol ve banklar.
- **Eğitim Fakültesi Otoparkı & Yaya Yolları (`src/zemin.js`, `src/egitim-otopark.js`):**
  - `src/zemin.js` içindeki şerit (`serit()`) köşe bükülme hatası giderilerek Yıldız Teknik Store ve diğer yaya yollarındaki sivri üçgen taşmalar temizlendi.
  - Kampüsteki tüm `parking` alanları bulanık yer dokusundan çıkarılıp araziye yapışık net 3B asfalt (`0x5c6067`) + açık gri beton bordür (`0xc7c6bf`) ile çizildi.
  - Eğitim Fakültesi kuzeydoğu şeridine açılı çapraz park çizgileri ve tekerlek stoperleri, batı/kuzeybatı/güney ceplerine komşu yollara bağlanan asfalt giriş kolları, budanmış çit bitkileri, bölünmüş yol refüjüne kırmızı-kahve kilit taş yaya şeridi, `P` tabelaları ve aydınlatma direkleri eklendi; otopark içindeki rastgele ağaçlar temizlendi.
  - **Kalan / tahmin:** Eğitim Fakültesi yakınında sokak seviyesi Street View geçişi olmadığı için otopark donatılarının yerleri Google Maps uydu ve fakülte dış cephe fotoğraflarından yaklaşıldı.
- **Kız Öğrenci Yurtları Çevresi Çitleri (`src/yurt-cit.js`):** Google Maps Ağustos 2025 Street View referansıyla `Çağdaş Yaşam Sennur-Selçuk Öztap` + `İstanbul Kız Liseliler` yurtlarını kapsayan ortak çim adası çevresine ~1,22 m yüksekliğinde, beton kaidesiz siyah ferforje dikey parmaklık çit (`#1e2126`) eklendi; tüm yürüyüş yolu geçişleri otomatik kapı dikmeleriyle açık bırakıldı ve ön çim alana Street View'daki sekizgen ahşap çardak (kamelya) eklendi.
  - **Tahmin:** Güneydoğu kaldırımındaki kısa açık çim geçişi yerine tüm yurt adası çevresi kullanıcı isteği doğrultusunda kesintisiz çitle (yürüme yolları kapılı olacak şekilde) çevrildi.
- **Yıldız Teknik Store Yanı Ring Durağı Terminali (`src/ring-terminali.js`, `data/overrides.json` → `duraklar`):** Google Maps uydu + Ağustos 2025 Street View referansıyla 3 paralel şeride tek parça net asfalt zemin ve batı yol bağlantı ağzı, 2 adet ~66 m güneş panelli (fotovoltaik) çelik sundurma kanopisi, sarı-siyah boyalı yükseltilmiş beton adalar, güney açık Ring/İETT peronu, yüksek projektör direği, kırmızı İETT/41AT direği, budanmış çit bitkisi, beyaz çerçeveli yeşil sarmaşıklı kulübe, turuncu-beyaz dubalar ve işlevsel **`Yıldız Store Ring` durağı (`x: 124.0, z: -1.8`)** eklendi (`server.js` tarafından Usta Kaptan puanına dahil edilir).
  - **Tahmin:** Terminal kanopi kolonları sürücülerin tüm şeritlerden takılmadan geçebilmesi için adalar üzerine konumlandırıldı; güneşteki araçlar modellenmedi.

## Uydu görünümünden gerçek kampüs ağaçları (7 Aralık)
- **Kaynak ve yöntem (`scripts/detect-trees.py`, `data/campus-trees.json`):** Esri World Imagery (`z=18`, `0,45 m/piksel`, 182 karo) uydu mozaği üzerinden renk/yeşillik, yerel taç dokusu ve KB yönlü düşen ağaç gölgeleri analiz edilerek kampüs genelindeki **3.493 gerçek ağaç konumu ve taç ölçeği (`[x, z, ölçek]`)** çıkarıldı; `scripts/build-data.mjs` içinde rastgele kampüs içi serpiştirmenin yerini aldı.
- **Korunan alanlar:** Ortabahçe'deki 2 süslenebilir çam (`susAgaclari`), binalar (`+3 m`), sahalar, otoparklar, yollar/yaya yolları, Yıldız Store Ring Terminali, A Kapısı ve Ortabahçe sahne/bayrak çevresi maskelendi; Kimya-Metalurji iç avlularındaki rastgele ağaçlar da kaldırılarak yerlerini gerçek uydu konumları aldı. Kampüs dışındaki çevre mahalle ağaç serpiştirmesi korundu.
- **Tahmin / kalanlar:** Esri uydu görüntüsünün çekim tarihindeki yaprak durumu esas alındı; üç boyutlu tür ayrımı (iğne yapraklı / yaprak döken) yerine tüm ağaçlar mevcut stilize ikosahedron taç geometrisiyle ve uydudan ölçülen taç genişliğine göre ölçeklenerek çizilir. Yaklaşık 4,5 m altındaki sık bitişik ağaç kümeleri tek taç merkezinde birleşebilir.
## Kampüs Kuruşu (KK) para sistemi (8 Aralık)
- Bakiye yalnızca sunucuda (`kayit/hesaplar.json` içinde hesabın `e` alanı); her hareket `kayit/kk-defter.jsonl` dosyasına bir satır yazılır. Tek kişilik modda (GitHub Pages) para yok, araçlar eskisi gibi ücretsiz.
- **Fiyat ve ödül sayıları tahmindir** (`src/ekonomi-ortak.js` tek yerden değiştirilir): başlangıç 20, doğrulama +100, davet +25, BinBin 2 + 1/dk, halı 25 + 6/dk, ring bileti 5 (3'ü şoföre), vardiya 15 (30 dk), Pomodoro +10, gol +2, basket +1, yeni bina +2, günlük giriş 5→15, tavan 150 (doğrulanmamış 50, ödüller yarı), DM izni 30 KK / 7 gün / eşik 200, yemek 4, mama 3, dükkân 40–200. Gerçek oyuncularla dengesi denenmedi.
- Ücretsiz halı: doğrulanmış hesaba toplam 5 dk (hesap başına bir kez); davet koduyla kayıt olana hemen 2 dk, sonra doğrularsa kalan 3 dk. Davet kodu = doğrulanmış hesabın arkadaş kodu; ayda 20 kişiye halı süresi, davet edene ayda en fazla 10 ödül; IP başına günde 3 davetli kayıt. Davet linki: `?davet=KOD` (kayıt sekmesi açılır, kod dolu gelir).
- Araçlar artık sunucu onayıyla: istemci önce `arac` ister, ücret kesilince biner; onaysız araç diğer oyunculara yürüyor görünür. Para bitince 30 sn uyarı, sonra BinBin durur, halı yavaşça iner. Bağlantı koparsa araç oturumu biter (yeniden binince açılış ücreti yine kesilir; şoför vardiyası 30 dk geçerli).
- Şoför payı: yolcu farklı bir durakta inmeli ve en az 30 sn yolculuk etmeli; aynı şoför-yolcu ikilisinden saatte en fazla 2. Durak dışında inen yolcu için şoför pay almaz.
- Gol/sayı ödülü: son 2 dk'da topa en az 4 farklı hesap dokunduysa. **Takım bilgisi olmadığından kendi kalesine gol ayırt edilemiyor**, maç galibiyeti ödülü de yok (oyunda "maç" kavramı yok; skor 3 dk sonra sıfırlanıyor).
- Keşif: adı olan 65 binanın çevresine (12 m) ilk gelişte +2. Haritadan ışınlanmayla da sayılır; tavan doluyken keşfedilen binanın ödülü kaybolur.
- **Yapılmadı:** günlük görevler, NPC yolcular, maç galibiyeti ödülü, hesap birleştirme/para aktarma. Ödüllerin istismar ihtimali (iki sekme, sahte hesaplar) için sunucu tarafı denetimler var ama gerçek kullanımda izlenmeli; defter dosyasına bakılabilir.
- Dükkân: kep, şapka, bere, güneş gözlüğü, fakülte atkısı (fakülte renginde) ve 2 kilitli emote (B dans, T asker selamı). Aksesuarlar basit kutu modeller.
- Testler: 32 sunucu kontrolü (kayıt, davet, doğrulama ödülü, ücretsiz/paralı araç, izinsiz araç reddi, dükkân, kilitli emote, Pomodoro, ring bileti ve şoför payı, vardiya, paralı DM izni, defter) ve tarayıcıda kayıt → cüzdan → dükkân → aksesuar görünümü → para bitince halının inişi denendi. Telefonda denenmedi. Test sunucusu için `KAYIT_DIR`, `ARAC_DK_MS` (dakika uzunluğu) ortam değişkenleri eklendi.
- **Antigravity incelemesi (8 Aralık gece):** 12 bulgudan 11'i gerçekti ve düzeltildi: bozuk JSON nesnesiyle sunucu çökmesi (mesaj işleyicisi artık hata yakalıyor), inerken ücretsiz halı süresinin düşülmemesi, ücretsiz süre bitince 90 sn bedava uçuş, aynı hesabın çok sekmeyle Pomodoro/araç/koltuk kasması (hesap başına tek araç ve tek koltuk), karşılıklı DM isteğinde çift ödeme, `ad+1@std...` takma adlarıyla çok hesap doğrulama ('+' artık kabul edilmiyor), sık değişiklikte hesap dosyasının hiç yazılmaması (yazma artık ertelenmiyor; Ctrl+C/kapanışta hemen yazılır), davetli kayıt IP sınırında yarış, yürürken sahte yükseklikle "uçma" görüntüsü, yan hesaplarla gol ödülü (artık sahadakilerden en az 2'si doğrulanmış olmalı), tavan doluyken keşif ödülünün yanması. Kalan: basket atışının sapması hâlâ istemcide hesaplanıyor; `cf-connecting-ip` başlığına yerel vekil arkasında güveniliyor (tünel için gerekli). Testler 35/35.

## Oyun menüsü (8 Aralık gecesi)
- Menü masaüstü tarayıcıda denendi (arama, ışınlanma, harita tıklama, saat modları, kuşbakışı, sinematik tur, foto modu, grafik/FPS ayarı). Telefon görünümü yalnızca tarayıcı emülasyonunda (375×812) denendi; gerçek telefonda denenmedi.
- "Düşük" grafik gölgeyi kapatır ve çözünürlüğü düşürür; "Yüksek" tam çözünürlük kullanır. Zayıf cihazda FPS kazancı ölçülmedi (tahmin).
- Sinematik tur alt bandı yalnızca JS ile doğrulandı (ekran görüntüsü aracı sayfanın alt kısmını kırpıyordu).

## Bina güzelleştirme (8-9 Aralık gecesi)
- Tarihi Hamam (kubbe dizisi), Merkez Kütüphanesi, Topraksız Tarım Serası ve yanındaki 3 bina, 10 katlı 4 yurt bloğu, alçak yurt ve Eskafe'nin görünümü **tahmindir**: OSM etiketleri ve genel mimariye göre verildi, fotoğrafla doğrulanmadı. overrides.json'da `kaynak` alanında "Tahmini görünüm" yazanlar bunlar; fotoğraf bulunursa renk/cephe düzeltilmeli.
- Yurt bloklarının uç duvar renkleri (kiremit, mavi, hardal, yeşil) ayırt edilsin diye seçildi; gerçek renkler değil.
- Şehir apartmanlarına (düz çatı, ≥9 m) merdiven çıkışı ve güneş enerjili su ısıtıcısı eklendi; düz şehir çatıları kiremit yerine gri. Ölçüm (tarayıcı paneli, aynı açı): 26,3 FPS → 26,3 FPS, üçgen 930 bin → 958 bin. Zayıf telefonda ölçülmedi.
- Ayrıntısı elle verilmemiş kampüs binaları artık varsayılan korkuluk/kaide bandı/çatı makinesi alıyor (src/world.js `varsayilan`); elle ayar verilince devre dışı kalır.
- Şehirde 3+ katlı apartmanların ~yarısı zemin katta dükkân vitrini + renkli tente alıyor (cephe tipi 6, yalnızca gölgelendirici; ek geometri yok). Hangi binada dükkân olduğu gerçeğe göre değil, kimliğe göre rastgele; yokuşta zemin katın bir kısmı toprağa gömülü görünebilir.

## 18001 TM kaldırılması, çakışan binalar, takılı kalan tuş bug'ı ve Merkez Kütüphanesi / Hamam merdivenleri (8 Aralık)
- **Kaldırılan ve çakışan OSM binaları (`scripts/build-data.mjs`):** Kampüste bulunmayan `18001 TM` trafo binası (`1159893747`), Tarihi Hamam'ın çatısı ve kubbeleriyle %100 çakışan isimsiz 3 katlı kütle (`525244085`) ve diğer bir çatı örtüsüyle çakışan `624678130` yapı üretiminden dışlandı.
- **Takılı kalan hareket tuşu bug'ı (`src/main.js`):** Ortak `clearInput()` fonksiyonu eklenerek `Ctrl`/`Alt`/`Meta` kısayolları, odak kaybı (`blur`), sekme gizlenmesi (`visibilitychange`), sağ tık (`contextmenu`), yazma alanına geçiş (`focusin`), UI panelleri (`Enter`, `M`, `G`, `F`, `K`, `Esc`) açılışı ve pointer iptali (`lostpointercapture`) durumlarında basılı hareket/uçuş/joystick durumlarının takılı kalması engellendi; `menu?.isOpen()` açıkken karakter hareketi kesildi.
- **Merkez Kütüphanesi (`1389339349`) ve Tarihi Hamam (`624676667`) merdiven boşlukları (`src/kutuphane-hamam.js`, `scripts/build-data.mjs`, `src/world.js`):** Google Maps (uydu, Ağustos 2025 Street View ve `C BLOK` / `Yeni Kütüphane` yer fotoğrafları) referansıyla Merkez Kütüphanesi kırık beyaz kompozit panelli, koyu antrasit dik beşik çatılı, ışıklıklı, cam kalkanlı, YTÜ mozaik çatılı pavyonlu, 3 mavi Y-direkli batık iç avlulu ve aşağı inen taş merdivenli olarak baştan modellendi (`terrain.bin` üzerinde avlu içi 2,65 m kazıldı). Tarihi Hamam batı cephesi önüne ise ~1,85 m çukur taş teras (`terrain.bin` üzerinde 2,25 m kazıldı), uzun beyaz tente, kuzeyde aşağı inen taş merdiven + siyah küpeşte, kemerli ahşap giriş kapısı ve üst kaldırım kenarına kırpılmış çit bitkisi + beyaz korkuluk eklendi.
- **Tahmin / kalanlar:** Ayrıntı kotları Google Maps uydu ve Street View orantısından yaklaşıldı; kat merdivenlerinin basamak sayısı görünür yükseklikten uyarlandı.
- Yönetici ışınlama komutu (`kayit/yonetim.json`, yalnızca sunucu bilgisayarından): test sunucusunda denendi ve çalıştı. Yalnızca bu sürümü yüklemiş (sayfayı yenilemiş) oyuncularda işler; eski sayfadaki oyuncu `isinla` mesajını tanımaz.
