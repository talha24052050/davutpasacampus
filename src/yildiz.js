// Gizli koleksiyon: kampüsün çatılarına ve göğüne saklanmış 10 "Yıldız Parçası".
// Çoğuna yalnızca uçan halıyla ulaşılır. Hepsini bulan altın halı + altın scooter kazanır.
// İlerleme tarayıcıda saklanır (sunucu hiçbir şey kaydetmez).
import * as THREE from 'three';

// cati: binanın çatısının üstünde; yuk: zeminden bu kadar yukarıda (m)
export const YILDIZLAR = [
  { ad: 'Tarihi Kışla çatısı', x: -150.0, z: -226.8, cati: true },
  { ad: 'Tarihi Hamam kubbesi', x: -165.0, z: -201.8, cati: true },
  { ad: 'Kışla Mescidi çatısı', x: -265.3, z: -78.1, cati: true },
  { ad: 'Otağ-ı Hümayun çatısı', x: 233.7, z: 193.3, cati: true },
  { ad: 'Kongre ve Kültür Merkezi çatısı', x: 348.4, z: 244.0, cati: true },
  { ad: 'Gülbahar Hatun Yurdu tepesi', x: -555.7, z: -541.8, cati: true },
  { ad: 'Kapalı Spor Salonu çatısı', x: -436.2, z: -225.7, cati: true },
  { ad: 'Yabancı Diller çatısı', x: -62.4, z: 452.8, cati: true },
  { ad: 'Ortabahçe ağacının tepesi', x: -145, z: -99, yuk: 15.5 },
  { ad: 'Teknopark göğü', x: -170, z: 690, yuk: 38 },
];
const KEY = 'ytu.yildiz', ALTIN = 'ytu.altin', TOPLA = 2.6;

function yildizSekli() {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.28 : 0.7, a = (i / 10) * Math.PI * 2 + Math.PI / 2; i ? s.lineTo(Math.cos(a) * r, Math.sin(a) * r) : s.moveTo(Math.cos(a) * r, Math.sin(a) * r); }
  return new THREE.ExtrudeGeometry(s, { depth: 0.18, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 1 }).center();
}

export function createYildiz({ scene, world, player, sysMsg, altinAc }) {
  let bulunan = new Set();
  try { bulunan = new Set(JSON.parse(localStorage.getItem(KEY) || '[]').filter((i) => Number.isInteger(i) && YILDIZLAR[i])); } catch { /* bozuk kayıt */ }
  const geo = yildizSekli();
  const mat = new THREE.MeshLambertMaterial({ color: 0xffd24a, emissive: 0xb07a00 });
  const hale = new THREE.SpriteMaterial({ map: haleDokusu(), color: 0xffe08a, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const nesneler = YILDIZLAR.map((y, i) => {
    const g = new THREE.Group();
    const yy = y.cati ? world.topAt(y.x, y.z) + 1.4 : world.heightAt(y.x, y.z) + y.yuk;
    g.position.set(y.x, yy, y.z);
    g.add(new THREE.Mesh(geo, mat));
    const sp = new THREE.Sprite(hale); sp.scale.setScalar(3.2); g.add(sp);
    g.visible = !bulunan.has(i); g.userData.hepGorunur = true; scene.add(g); // uzaktan aranır: mesafe ayıklamasına girmez
    return { g, y: yy };
  });

  // Sayaç (bir tane bulunca görünür)
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:12px;top:58px;z-index:14;background:rgba(15,28,61,.88);border:1px solid #f2b632;border-radius:99px;padding:4px 12px;font-size:13px;font-weight:800;pointer-events:none';
  document.body.appendChild(el);
  const yaz = () => { el.textContent = bulunan.size >= YILDIZLAR.length ? '✨ Altın halı senin' : `⭐ Yıldız Parçası ${bulunan.size}/${YILDIZLAR.length}`; el.hidden = bulunan.size === 0; };
  yaz();

  let t = 0, ipucu = false;
  return {
    _nesneler: nesneler,
    altin: () => localStorage.getItem(ALTIN) === '1',
    update(dt, playing) {
      t += dt;
      for (const [i, n] of nesneler.entries()) {
        if (!n.g.visible) continue;
        n.g.rotation.y = t * 1.6 + i; n.g.position.y = n.y + Math.sin(t * 2 + i) * 0.25;
        if (!playing) continue;
        const py = player.y + 1;
        if (Math.hypot(n.g.position.x - player.x, n.g.position.z - player.z) < TOPLA && Math.abs(n.g.position.y - py) < TOPLA + 0.6) {
          n.g.visible = false; bulunan.add(i); localStorage.setItem(KEY, JSON.stringify([...bulunan])); yaz();
          const kalan = YILDIZLAR.length - bulunan.size;
          sysMsg(`⭐ Yıldız Parçası bulundu: ${YILDIZLAR[i].ad}! ${kalan ? `${kalan} tane daha saklı.` : ''}`);
          if (!kalan && localStorage.getItem(ALTIN) !== '1') { localStorage.setItem(ALTIN, '1'); altinAc(); sysMsg('✨ 10 Yıldız Parçası tamam! Halın ve scooter\'ın artık altın; herkes görecek.'); }
        }
      }
      if (playing && !ipucu) { ipucu = true; setTimeout(() => bulunan.size < YILDIZLAR.length && sysMsg('⭐ Kampüste 10 Yıldız Parçası saklı: tarihi çatılara ve göğe bak. Uçan halı (3) işine yarar; hepsini bulana altın halı!'), 20000); }
    },
  };
}

function haleDokusu() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,220,120,.5)'); r.addColorStop(1, 'rgba(255,200,80,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
