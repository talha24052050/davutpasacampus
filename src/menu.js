// Oyun menüsü (☰ / Esc): yer ara ve ışınlan, kampüs haritası, görünüm (saat), grafik, kare hızı, kamera modları,
// fotoğraf modu, tam ekran, ses, hesap ve hakkında. Ayarlar bu tarayıcıda saklanır (ytu.ayar).

const KATEGORI = [
  ['hepsi', 'Tümü'],
  ['fakulte', 'Fakülte & bina', /fakülte|fakultesi|bina|blok|merkez|kütüphane|kutuphane|enstitü|rektörlük|kışla|teknopark|laboratuvar|amfi|salon|cami/i],
  ['yasam', 'Yemek & yaşam', /yemek|kafe|cafe|store|lounge|kantin|market|yurt|ev|hamam|sera/i],
  ['spor', 'Spor', /⚽|🏀|🎾|🏐|saha|kort|spor|stad|havuz/i],
  ['ulasim', 'Ring & kapı', /🚏|durak|kapı|kapısı|otopark|ring/i],
  ['diger', 'Diğer'],
];
const SAATLER = [['akan', '⟳ Kampüs saati'], ['sabah', '🌅 Sabah', 8.2], ['ogle', '☀️ Öğle', 13], ['aksam', '🌇 Gün batımı', 18.6], ['gece', '🌙 Gece', 22.5]];
const GRAFIK = [['dusuk', 'Düşük', 'Gölgesiz, düşük çözünürlük: eski telefonlar için'], ['orta', 'Otomatik', 'Kare hızına göre çözünürlüğü kendisi ayarlar'], ['yuksek', 'Yüksek', 'Tam çözünürlük ve yumuşak gölgeler']];
const FPS = [[30, '30 · pil dostu'], [60, '60 · akıcı'], [0, 'Sınırsız']];

export function createMenu({ $, solo, places, duraklar, spawn, teleport, harita, ayarUygula, kamera, foto, fm, hesap, kapat: kapatDis }) {
  const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* kapalı */ } } };
  const ayar = { saat: 'akan', grafik: 'orta', fps: 60, ...store.get('ytu.ayar', {}) };
  const panel = $('menu'), govde = $('menu-body'), btn = $('menu-btn');
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // Yer listesi: binalar/sahalar + ring durakları + başlangıç
  const tumYerler = [
    { name: '★ Başlangıç noktası', x: spawn[0], z: spawn[1], k: 'diger' },
    ...duraklar.map((d) => ({ name: `🚏 ${d.ad} durağı`, x: d.x, z: d.z, k: 'ulasim' })),
    ...places.map((p) => ({ ...p, k: (KATEGORI.slice(1, -1).find((c) => c[2].test(p.name)) || ['diger'])[0] })),
  ];
  let arama = '', kat = 'hepsi', secili = null;

  function bolum(baslik, sag) {
    const s = el('section', 'mn-bolum');
    const h = el('header', 'mn-baslik'); h.append(el('h3', '', baslik)); if (sag) h.append(sag);
    s.append(h); govde.append(s); return s;
  }
  function segment(secenekler, deger, sec, sinif = '') {
    const g = el('div', 'mn-seg ' + sinif); g.setAttribute('role', 'radiogroup');
    for (const [id, ad, ipucu] of secenekler) {
      const b = el('button', '', ad); b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', String(id === deger));
      if (typeof ipucu === 'string') b.title = ipucu;
      b.addEventListener('click', () => { sec(id); for (const c of g.children) c.setAttribute('aria-checked', String(c === b)); });
      g.append(b);
    }
    return g;
  }
  const kaydet = () => { store.set('ytu.ayar', ayar); ayarUygula(ayar); };

  // ---------- Yer ara ----------
  let listeEl, sayEl, detayEl;
  function listeCiz() {
    const q = arama.toLocaleLowerCase('tr');
    const sonuc = tumYerler.filter((p) => (kat === 'hepsi' || p.k === kat) && (!q || p.name.toLocaleLowerCase('tr').includes(q)));
    sayEl.textContent = `${sonuc.length} yer`;
    listeEl.replaceChildren(...sonuc.map((p) => {
      const b = el('button', 'mn-yer', p.name); b.type = 'button'; b.setAttribute('aria-pressed', String(p === secili));
      b.addEventListener('click', () => { secili = p; listeCiz(); detayCiz(); harita.ciz(secili); });
      return b;
    }));
  }
  function detayCiz() {
    detayEl.replaceChildren();
    if (!secili) { detayEl.append(el('p', 'mn-ipucu', 'Listeden ya da haritadan bir yer seç.')); return; }
    const ust = el('div', 'mn-detay-ust');
    ust.append(el('small', '', (KATEGORI.find((c) => c[0] === secili.k) || KATEGORI[5])[1].toLocaleUpperCase('tr')), el('strong', '', secili.name));
    const d = harita.uzaklik(secili);
    if (d != null) ust.append(el('small', 'mn-uzak', d < 1000 ? `${Math.round(d)} m uzakta` : `${(d / 1000).toFixed(1)} km uzakta`));
    const git = el('button', 'mn-ana', 'Oraya ışınlan ↗'); git.type = 'button';
    git.addEventListener('click', () => { teleport(secili.x, secili.z, secili.yaw ?? null); ac(false); });
    detayEl.append(ust, git);
  }

  function ciz() {
    govde.replaceChildren();
    // Yer ara
    sayEl = el('small', 'mn-say');
    const s1 = bolum('⌖ Yer ara', sayEl);
    const sat = el('div', 'mn-ara');
    const inp = el('input'); inp.type = 'search'; inp.placeholder = 'Fakülte, yurt, durak, saha…'; inp.value = arama; inp.setAttribute('aria-label', 'Yer ara');
    inp.addEventListener('input', () => { arama = inp.value; listeCiz(); });
    const sel = el('select'); sel.setAttribute('aria-label', 'Kategori');
    for (const [id, ad] of KATEGORI) { const o = el('option', '', ad); o.value = id; o.selected = id === kat; sel.append(o); }
    sel.addEventListener('change', () => { kat = sel.value; listeCiz(); });
    sat.append(inp, sel);
    listeEl = el('div', 'mn-liste'); detayEl = el('div', 'mn-detay');
    s1.append(sat, listeEl, detayEl);
    listeCiz(); detayCiz();

    // Harita
    const s2 = bolum('🗺 Kampüs haritası');
    const kutu = el('div', 'mn-harita'); const tuval = el('canvas'); kutu.append(tuval);
    const not = el('p', 'mn-ipucu', 'Haritaya dokun: en yakın yeri seç · çift dokun: oraya ışınlan');
    const lejant = el('div', 'mn-lejant');
    lejant.innerHTML = '<span><i class="l-sen"></i>Sen</span><span><i class="l-diger"></i>Diğer oyuncular</span><span><i class="l-durak"></i>Ring durağı</span><span><i class="l-secili"></i>Seçili yer</span>';
    s2.append(kutu, lejant, not);
    harita.bagla(tuval, (x, z, cift) => {
      if (cift) { teleport(x, z); ac(false); return; }
      let en = null, ed = 60;
      for (const p of tumYerler) { const d = Math.hypot(p.x - x, p.z - z); if (d < ed) { ed = d; en = p; } }
      secili = en || { name: '📍 Haritadan seçilen nokta', x, z, k: 'diger' };
      listeCiz(); detayCiz(); harita.ciz(secili);
    });
    harita.ciz(secili);

    // Görünüm
    const s3 = bolum('◐ Görünüm', el('small', 'mn-say', ayar.saat === 'akan' ? 'herkesle aynı saat' : 'yalnızca sende'));
    s3.append(segment(SAATLER, ayar.saat, (v) => { ayar.saat = v; kaydet(); s3.querySelector('.mn-say').textContent = v === 'akan' ? 'herkesle aynı saat' : 'yalnızca sende'; }, 'mn-seg-dikey'));
    const kam = el('div', 'mn-dugmeler');
    for (const [id, ad] of [['normal', '🎥 Normal kamera'], ['kus', '🦅 Kuşbakışı'], ['tur', '🎬 Sinematik tur'], ['foto', '📷 Fotoğraf modu · O'], ['tam', '⛶ Tam ekran']]) {
      const b = el('button', 'mn-hap', ad); b.type = 'button';
      b.addEventListener('click', () => {
        if (id === 'foto') { ac(false); foto(); }
        else if (id === 'tam') { if (document.fullscreenElement) document.exitFullscreen?.(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
        else { kamera(id); ac(false); }
      });
      kam.append(b);
    }
    s3.append(kam);

    // Performans
    const s4 = bolum('⚙ Grafik ve akıcılık');
    s4.append(el('label', 'mn-etiket', 'Grafik kalitesi'), segment(GRAFIK, ayar.grafik, (v) => { ayar.grafik = v; kaydet(); }));
    s4.append(el('label', 'mn-etiket', 'Kare hızı sınırı'), segment(FPS, ayar.fps, (v) => { ayar.fps = v; kaydet(); }));

    // Ses
    const s5 = bolum('♫ Ses');
    const fmB = el('button', 'mn-hap', fm.acik() ? '🔊 Davutpaşa FM: açık · N' : '🔇 Davutpaşa FM: kapalı · N'); fmB.type = 'button';
    fmB.addEventListener('click', () => { fm.degistir(); fmB.textContent = fm.acik() ? '🔊 Davutpaşa FM: açık · N' : '🔇 Davutpaşa FM: kapalı · N'; });
    s5.append(fmB);

    // Hesap
    if (!solo) {
      const s6 = bolum('👤 Hesap');
      const h = hesap.bilgi();
      const sat2 = el('div', 'mn-hesap');
      sat2.append(el('strong', '', h.ad || '—'), el('span', 'mn-rozet' + (h.onay ? ' onay' : ''), h.onay ? '✔ Öğrenci' : 'doğrulanmamış'), el('span', 'mn-kk', `💰 ${h.kk} KK`));
      const cz = el('button', 'mn-hap', '💰 Cüzdan ve dükkân · K'); cz.type = 'button'; cz.addEventListener('click', () => { ac(false); hesap.cuzdan(); });
      const ark = el('button', 'mn-hap', '👥 Arkadaşlar · F'); ark.type = 'button'; ark.addEventListener('click', () => { ac(false); hesap.arkadas(); });
      const cik = el('button', 'mn-hap mn-tehlike', 'Çıkış yap'); cik.type = 'button'; cik.addEventListener('click', () => hesap.cikis());
      s6.append(sat2, el('div', 'mn-dugmeler'));
      s6.lastChild.append(cz, ark, cik);
    }

    // Hakkında
    const s7 = bolum('ⓘ Hakkında', el('small', 'mn-say', 'WebGL · three.js'));
    s7.append(
      el('p', 'mn-metin', 'YTÜ Davutpaşa Kampüsü\'nün harita verisinden üretilmiş, fotoğraflardan esinlenen stilize bir yorumu. Yıldız Teknik Üniversitesi\'nin resmî uygulaması değildir.'),
      el('p', 'mn-metin', 'Diğer oyuncular adını, fakülteni ve konumunu yalnızca bağlıyken görür; sohbet ve DM\'ler kaydedilmez.'),
    );
    const lk = el('div', 'mn-dugmeler');
    for (const [ad, url] of [['GitHub ↗', 'https://github.com/talha24052050/davutpasacampus'], ['Hata / öneri bildir ↗', 'https://github.com/talha24052050/davutpasacampus/issues']]) {
      const a = el('a', 'mn-hap', ad); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer'; lk.append(a);
    }
    s7.append(lk, el('p', 'mn-kunye', '© OpenStreetMap katkıcıları · ODbL · Arazi: Tilezen / SRTM'));
  }

  let acik = false;
  function ac(v = !acik) {
    acik = v; panel.hidden = !v; btn.setAttribute('aria-pressed', String(v));
    if (v) { ciz(); harita.ac(true); } else { harita.ac(false); kapatDis?.(); }
  }
  btn.addEventListener('click', () => ac());
  $('menu-close').addEventListener('click', () => ac(false));
  $('menu-devam').addEventListener('click', () => ac(false));
  ayarUygula(ayar);

  return { ac, isOpen: () => acik, close: () => ac(false), toggle: () => ac(), ayar: () => ayar, detayYenile: () => { if (acik && secili) detayCiz(); } };
}
