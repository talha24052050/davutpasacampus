// Yemekhane önündeki canlı yemek listesi panosu ve "yemek yedin" hız takviyesi.
// Liste: yemek.json (oyun sunucusu SKS'den canlı çeker; GitHub Pages'te derlemede üretilir).
// Saatler kampüs saatine göre (bir gün 24 dakika): öğle 11:30–14:30, akşam 17:00–19:15.
import * as THREE from 'three';

const PANO = { x: -270.4, z: -150.1, yon: Math.atan2(0.785, 0.623) }; // Yemekhane'nin Ortabahçe'ye bakan kuzeydoğu cephesinin önü
const YAKIN = 7, SURE = 90000, HIZ = 1.4;
const OGUN = [{ ad: 'ÖĞLE', a: 11.5, b: 14.5, k: 'ogle' }, { ad: 'AKŞAM', a: 17, b: 19.25, k: 'aksam' }];
const saat = (h) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`;

export function createYemekhane({ scene, world, hourNow }) {
  const y0 = world.heightAt(PANO.x, PANO.z);
  const g = new THREE.Group(); g.position.set(PANO.x, y0, PANO.z); g.rotation.y = PANO.yon;
  const metal = new THREE.MeshLambertMaterial({ color: 0x2b3340 });
  for (const sx of [-2.9, 2.9]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.18, 5.4, 0.18), metal); leg.position.set(sx, 2.7, -0.1); g.add(leg); }
  const back = new THREE.Mesh(new THREE.BoxGeometry(6.3, 4.3, 0.16), metal); back.position.set(0, 3.25, -0.12); g.add(back);
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 700;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  const ekran = new THREE.Mesh(new THREE.PlaneGeometry(6, 4.1), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
  ekran.position.set(0, 3.25, 0); g.add(ekran);
  back.castShadow = true; scene.add(g);
  // Gezi menüsünde ve etiketlerde görünsün
  const lbl = { name: '🍽️ Yemek listesi panosu', x: PANO.x, z: PANO.z, y: y0 + 6.2 };
  world.labels.push(lbl); world.places.push(lbl); world.places.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  let gun = null, eski = false, durum = 'Menü yükleniyor…';
  const bugun = () => { const d = new Date(); return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`; };
  fetch('yemek.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
    .then((d) => { const gl = d.gunler || [], t = bugun(), sira = (x) => x.split('-').reverse().join('');
      gun = gl.find((o) => o.tarih === t) || [...gl].reverse().find((o) => sira(o.tarih) < sira(t)) || gl[0] || null;
      eski = !!gun && gun.tarih !== t; durum = gun ? '' : 'Menü yayımlanmamış'; ciz(); })
    .catch(() => { durum = 'Menü alınamadı'; ciz(); });

  const acikOgun = () => { const h = hourNow(); return OGUN.find((o) => h >= o.a && h < o.b) || null; };
  let sonCiz = '';
  function ciz() {
    const o = acikOgun(), key = `${o?.k}|${!!gun}|${durum}`; if (key === sonCiz) return; sonCiz = key;
    const c = cv.getContext('2d'), W = cv.width;
    c.fillStyle = '#0f1c3d'; c.fillRect(0, 0, W, cv.height);
    c.fillStyle = '#f2b632'; c.fillRect(0, 0, W, 92);
    c.fillStyle = '#111'; c.font = 'bold 50px system-ui, sans-serif'; c.fillText('🍽  YEMEKHANE', 28, 64);
    c.font = '28px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText(gun ? (eski ? `son menü: ${gun.gun}` : gun.gun) : new Date().toLocaleDateString('tr-TR'), W - 26, 58); c.textAlign = 'left';
    c.fillStyle = o ? '#2a9d4b' : '#8a3030'; c.fillRect(0, 92, W, 50);
    c.fillStyle = '#fff'; c.font = 'bold 28px system-ui, sans-serif';
    c.fillText(o ? `● ŞU AN AÇIK: ${o.ad} · kapıya gel, E ile yemek al` : '● ŞU AN KAPALI · öğle 11:30–14:30 · akşam 17:00–19:15 (kampüs saati)', 24, 128);
    if (!gun) { c.font = '34px system-ui, sans-serif'; c.fillText(durum, 30, 260); tex.needsUpdate = true; return; }
    OGUN.forEach((og, i) => {
      const x = 24 + i * (W / 2), aktif = o === og;
      c.fillStyle = aktif ? '#f2b632' : '#9fb0d0'; c.font = 'bold 32px system-ui, sans-serif';
      c.fillText(`${og.ad}  ${saat(og.a)}–${saat(og.b)}`, x, 196);
      c.fillStyle = '#fff'; c.font = '25px system-ui, sans-serif';
      (gun[og.k] || []).slice(0, 7).forEach((s, j) => {
        let t = s.replace(/\s*\(\d+\s*kcal\)/i, '');
        while (c.measureText(t).width > W / 2 - 40 && t.length > 4) t = t.slice(0, -2);
        c.fillText(t, x, 246 + j * 40);
      });
      const v = (gun[og.k + 'V'] || []).find((s) => !/ÇORBA|AYRAN|PİLAV/i.test(s));
      if (v) { c.fillStyle = '#7fd18b'; c.font = 'italic 22px system-ui, sans-serif'; c.fillText(`🌱 ${v.replace(/\s*\(\d+\s*kcal\)/i, '').slice(0, 34)}`, x, 246 + 7 * 40 + 6); }
    });
    c.fillStyle = '#6f7fa6'; c.font = '18px system-ui, sans-serif'; c.fillText('Kaynak: sks.yildiz.edu.tr · öğrenci menüsü', 24, cv.height - 16);
    tex.needsUpdate = true;
  }
  ciz();

  let bitis = 0;
  return {
    update() { ciz(); },
    yakin: (x, z) => Math.hypot(x - PANO.x, z - PANO.z) < YAKIN,
    acikOgun,
    al() { bitis = performance.now() + SURE; },
    aktif: () => performance.now() < bitis,
    kalan: () => Math.max(0, Math.ceil((bitis - performance.now()) / 1000)),
    hiz: () => (performance.now() < bitis ? HIZ : 1),
  };
}
