// Araç modelleri: scooter, uçan halı, ring otobüsü. Hepsi +z yönüne bakar, tabanı y=0'dadır.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { renkliBirlestir } from './birlestir.js';

const mats = new Map();
const M = (c, extra) => { const k = c + JSON.stringify(extra || {}); if (!mats.has(k)) mats.set(k, new THREE.MeshLambertMaterial({ color: c, ...extra })); return mats.get(k); };
const box = (g, w, h, d, c, x, y, z, extra) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M(c, extra)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
const wheel = (g, r, w, c, x, y, z) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, w, 14).rotateZ(Math.PI / 2), M(c)); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };

// altin: 10 Yıldız Parçası'nı bulanların altın scooter'ı
export function makeScooter(altin = false) {
  const g = new THREE.Group(), renk = altin ? '#f2c230' : '#3ad6b4', ek = altin ? { emissive: '#6a4a00' } : undefined;
  box(g, 0.2, 0.06, 0.95, altin ? '#b8860b' : '#26292e', 0, 0.16, 0, ek);
  box(g, 0.21, 0.02, 0.6, renk, 0, 0.2, -0.05, ek); // ayak basma yeri
  const stem = box(g, 0.06, 1.0, 0.06, renk, 0, 0.66, 0.5, ek); stem.rotation.x = -0.12;
  box(g, 0.56, 0.05, 0.05, '#26292e', 0, 1.15, 0.56);
  box(g, 0.12, 0.05, 0.08, '#fff7c2', 0, 1.0, 0.58, { emissive: '#665d22' }); // far
  wheel(g, 0.11, 0.06, '#151515', 0, 0.11, 0.46);
  wheel(g, 0.11, 0.06, '#151515', 0, 0.11, -0.44);
  renkliBirlestir(g, true); // 7 parça → 2-3 (ışıyan far ve altın gövde ayrı)
  return { group: g, update() {} };
}

// Gerçekçi Anadolu / Osmanlı halı deseni (512×768): dokuma kumaş dokusu, çok katlı yıldızlı bordür, köşebent ve şemse madalyon
function carpetTexture(altin) {
  const W = 512, H = 768;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const bg = altin ? '#c8941c' : '#7c161e', dark = '#14264f', gold = '#e0ae42', ivory = '#f4e7c8', turq = '#2a7b7c';

  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  // İnce dokuma iplik dokusu
  g.fillStyle = 'rgba(0,0,0,0.08)';
  for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1);
  g.fillStyle = 'rgba(255,255,255,0.04)';
  for (let x = 0; x < W; x += 4) g.fillRect(x, 0, 1, H);

  // Dış ve iç bordür şeritleri
  g.strokeStyle = dark; g.lineWidth = 22; g.strokeRect(18, 18, W - 36, H - 36);
  g.strokeStyle = ivory; g.lineWidth = 5; g.strokeRect(32, 32, W - 64, H - 64);
  g.strokeStyle = gold; g.lineWidth = 34; g.strokeRect(56, 56, W - 112, H - 112);
  g.strokeStyle = dark; g.lineWidth = 10; g.strokeRect(76, 76, W - 152, H - 152);
  g.strokeStyle = ivory; g.lineWidth = 4; g.strokeRect(86, 86, W - 172, H - 172);

  // Altın bordür içinde tekrarlayan 8 köşeli geometrik motifler
  const star = (x, y, r, col) => {
    g.save(); g.translate(x, y); g.fillStyle = col;
    for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-r, -r, r * 2, r * 2); }
    g.fillStyle = turq; g.beginPath(); g.arc(0, 0, r * 0.45, 0, Math.PI * 2); g.fill();
    g.restore();
  };
  for (let y = 56; y <= H - 56; y += 44) { star(56, y, 10, dark); star(W - 56, y, 10, dark); }
  for (let x = 100; x <= W - 100; x += 44) { star(x, 56, 10, dark); star(x, H - 56, 10, dark); }

  // Köşebentler
  g.fillStyle = dark;
  for (const [cx, cy, sx, sy] of [[94, 94, 1, 1], [W - 94, 94, -1, 1], [94, H - 94, 1, -1], [W - 94, H - 94, -1, -1]]) {
    g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + sx * 92, cy); g.quadraticCurveTo(cx + sx * 42, cy + sy * 42, cx, cy + sy * 92); g.closePath(); g.fill();
    g.strokeStyle = gold; g.lineWidth = 3; g.stroke();
  }

  // Orta şemse madalyon + üst/alt salbek uçları
  const mx = W / 2, my = H / 2;
  const diamond = (rx, ry, col, stroke) => {
    g.beginPath(); g.moveTo(mx, my - ry); g.lineTo(mx + rx, my); g.lineTo(mx, my + ry); g.lineTo(mx - rx, my); g.closePath();
    g.fillStyle = col; g.fill();
    if (stroke) { g.strokeStyle = stroke; g.lineWidth = 4; g.stroke(); }
  };
  for (const dir of [-1, 1]) {
    const fy = my + dir * 218;
    g.beginPath(); g.moveTo(mx, fy - dir * 38); g.lineTo(mx + 26, fy); g.lineTo(mx, fy + dir * 32); g.lineTo(mx - 26, fy); g.closePath();
    g.fillStyle = dark; g.fill(); g.strokeStyle = gold; g.lineWidth = 3; g.stroke();
  }
  diamond(122, 184, gold, ivory);
  diamond(96, 146, dark, gold);
  diamond(64, 98, turq, ivory);
  diamond(36, 56, bg, gold);
  g.fillStyle = ivory; g.beginPath(); g.arc(mx, my, 12, 0, Math.PI * 2); g.fill();

  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
const carpetTex = {}, carpetMat = {};
let haleMat = null;

// altin: 10 Yıldız Parçası'nı bulanların parlayan altın halısı
export function makeCarpet(altin = false) {
  const g = new THREE.Group();
  carpetTex[altin] ||= carpetTexture(altin);
  carpetMat[altin] ||= new THREE.MeshLambertMaterial({ map: carpetTex[altin], ...(altin ? { emissive: 0x6a4a00, emissiveMap: carpetTex[altin] } : {}) });
  const sideMat = M(altin ? '#b8860b' : '#5e1418');
  const mats6 = [sideMat, sideMat, carpetMat[altin], carpetMat[altin], sideMat, sideMat];

  // Kalın 3B dokuma kumaş ağı (oturulan merkez bölgesi düz kalır, kenarlar rüzgârda dalgalanır)
  const geo = new THREE.BoxGeometry(1.70, 0.042, 2.50, 16, 1, 24);
  const base = geo.attributes.position.array.slice();
  const m = new THREE.Mesh(geo, mats6);
  m.position.y = 0.055; m.castShadow = true; m.receiveShadow = true; g.add(m);

  // Orta minder (oturma yüzeyi halının üstünde konforlu katman)
  const minder = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.46, 0.065, 16), M(altin ? '#b88212' : '#6b1219'));
  minder.position.set(0, 0.095, -0.04); minder.castShadow = true; g.add(minder);
  const serit = new THREE.Mesh(new THREE.CylinderGeometry(0.445, 0.445, 0.018, 16), M('#e0ae42'));
  serit.position.set(0, 0.088, -0.04); g.add(serit);

  if (altin) { // ışık eklemek tüm gölgelendiricileri yeniden derletir; onun yerine parlayan hale
    haleMat ||= new THREE.MeshBasicMaterial({ color: 0xffd24a, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
    const hale = new THREE.Mesh(new THREE.PlaneGeometry(2.8, 3.6).rotateX(-Math.PI / 2), haleMat);
    hale.position.y = 0.015; g.add(hale);
  }

  // Ön & arka kenar saçak püskülleri (14 + 14) + 4 köşede sarkan ipek püskül
  const fringeGeo = new THREE.BoxGeometry(0.032, 0.014, 0.16);
  const fringeMat = M('#ebd69b');
  const fringes = [];
  for (const sgnZ of [-1, 1]) {
    for (let i = 0; i < 14; i++) {
      const fx = -0.74 + (1.48 * i) / 13;
      const fm = new THREE.Mesh(fringeGeo, fringeMat);
      fm.position.set(fx, 0.055, sgnZ * 1.32); fm.castShadow = true; g.add(fm);
      fringes.push({ m: fm, x: fx, zEdge: sgnZ * 1.25, sgnZ });
    }
  }
  const tasselGeo = new THREE.CylinderGeometry(0.025, 0.048, 0.16, 8).translate(0, -0.08, 0);
  const tasselMat = M(altin ? '#ffd24a' : '#e0ae42');
  const corners = [];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const cm = new THREE.Mesh(tasselGeo, tasselMat);
    const cx = sx * 0.84, cz = sz * 1.24;
    cm.position.set(cx, 0.055, cz); cm.castShadow = true; g.add(cm);
    corners.push({ m: cm, x: cx, z: cz, sx, sz });
  }

  const waveY = (x, z, t, spd) => {
    const seatMask = Math.min(1, Math.max(0, (Math.hypot(x * 1.1, z * 0.7) - 0.42) / 0.55));
    const amp = (0.032 + Math.min(0.035, spd * 0.0018)) * seatMask;
    const ripple = Math.sin(t * 2.6 - z * 2.5 + x * 0.9) * amp;
    const noseLift = z > 0.55 ? (z - 0.55) * (0.035 + Math.min(0.05, spd * 0.0022)) : 0;
    const sideCurl = Math.max(0, Math.abs(x) - 0.52) * 0.08;
    return ripple + noseLift + sideCurl;
  };

  let t = 0;
  return {
    group: g,
    // Halı rüzgârda dalgalanır; oturulan orta kısım bacaklara çarpmaz, hızlandıkça dalga ve püskül hareketi artar
    update(dt, speed = 0) {
      t += dt * (1.8 + speed * 0.22);
      const p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = base[i * 3], y0 = base[i * 3 + 1], z = base[i * 3 + 2];
        p.array[i * 3 + 1] = y0 + waveY(x, z, t, speed);
      }
      p.needsUpdate = true;
      geo.computeVertexNormals();
      for (const f of fringes) {
        const wy = waveY(f.x, f.zEdge, t, speed);
        f.m.position.y = 0.055 + wy;
        f.m.rotation.x = Math.sin(t * 3.1 + f.x * 2.5) * (0.12 + Math.min(0.25, speed * 0.015));
      }
      const trail = Math.min(0.85, speed * 0.045);
      for (const c of corners) {
        const wy = waveY(c.x, c.z, t, speed);
        c.m.position.y = 0.055 + wy;
        c.m.rotation.x = -trail + Math.sin(t * 2.8 + c.sx) * 0.14;
        c.m.rotation.z = c.sx * (0.12 + Math.cos(t * 2.4 + c.sz) * 0.08);
      }
    },
  };
}

// ---------- 41AT otobüsü (İETT tipi 12 m solo, sarı-beyaz) ----------
// Gövde ölçüleri: 12 m x 2.55 m, gövde yerden 0.32 m'de başlar, 3.15 m'de biter. +z ön, -x sağ (kapı) taraf.
const BUS = { L: 12, W: 2.55, y0: 0.32, y1: 3.15, fAxle: 3.45, rAxle: -2.55, wr: 0.5 };
const YEL = '#f6c400', YEL_D = '#dfb000', GLASS = '#0e1114', WHITE = '#f4f4f1', TINT = 'rgba(14,20,26,.5)'; // TINT: yarı saydam cam
const PX = 100; // piksel/metre

const busTex = {};
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = Math.round(w * PX); c.height = Math.round(h * PX);
  const g = c.getContext('2d'); g.scale(PX, PX); draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
// Turuncu LED tabela (nokta ızgaralı)
function ledTex(w, h, parts) {
  return canvasTex(w, h, (g) => {
    g.fillStyle = '#050505'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ffab1f'; g.textBaseline = 'middle';
    for (const [text, x, size, align = 'left'] of parts) { g.font = `700 ${size}px "Segoe UI", system-ui, sans-serif`; g.textAlign = align; g.fillText(text, x, h / 2 + size * 0.04); }
    // LED noktaları: aralara koyu ızgara
    g.fillStyle = 'rgba(0,0,0,.45)';
    for (let x = 0; x < w; x += 0.03) g.fillRect(x, 0, 0.008, h);
    for (let y = 0; y < h; y += 0.03) g.fillRect(0, y, w, 0.008);
  });
}
// Silik İstanbul siluetinden esinli kubbe-minare deseni (yan gövdede, sarının bir ton koyusu)
function skyline(g, x0, x1, base) {
  g.fillStyle = YEL_D; g.beginPath(); g.moveTo(x0, base);
  for (let x = x0; x < x1; x += 0.9) {
    const k = Math.abs(Math.sin(x * 3.1));
    if (k > 0.75) { g.lineTo(x, base - 0.45); g.lineTo(x + 0.04, base - 0.62); g.lineTo(x + 0.08, base - 0.45); } // minare
    g.lineTo(x + 0.1, base - 0.18); g.arc(x + 0.45, base - 0.18, 0.3 * (0.6 + k * 0.4), Math.PI, 0); g.lineTo(x + 0.9, base - 0.18);
  }
  g.lineTo(x1, base); g.closePath(); g.fill();
}
// İETT ve İBB rozetleri (yazıyla çizilmiş sade benzerleri; özgün logo dosyaları değil). (x, y): sol üst, k: ölçek
function badges(g, x, y, k = 1) {
  g.save(); g.translate(x, y); g.scale(k, k);
  g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(0, 0, 0.62, 0.2, 0.03); g.fill();
  g.fillStyle = '#0a3d8f'; g.font = '800 0.15px "Segoe UI", system-ui, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'center';
  g.fillText('İETT', 0.31, 0.108);
  g.strokeStyle = '#0a3d8f'; g.lineWidth = 0.012; g.beginPath(); g.arc(0.31, 0.32, 0.27, -2.3, -0.84); g.stroke();
  const cx = 0.86, cy = 0.1; // İBB: yuvarlak amblem
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, cy, 0.12, 0, 7); g.fill();
  g.strokeStyle = '#0a3d8f'; g.lineWidth = 0.018; g.beginPath(); g.arc(cx, cy, 0.105, 0, 7); g.stroke();
  g.fillStyle = '#0a3d8f'; g.font = '800 0.07px "Segoe UI", system-ui, sans-serif'; g.fillText('İBB', cx, cy + 0.01);
  g.font = '600 0.05px "Segoe UI", system-ui, sans-serif'; g.textAlign = 'left'; g.fillText('İSTANBUL', 1.0, 0.07); g.fillText('BÜYÜKŞEHİR', 1.0, 0.125);
  g.restore();
}
// Yan yüz: tavan kenarı beyaz, siyah cam bandı, damalı şerit, sarı alt gövde, tekerlek yuvaları, kapılar
function sideTex(right) {
  const { L, y0, y1, fAxle, rAxle, wr } = BUS, H = y1 - y0;
  return canvasTex(L, H, (g) => {
    // u: sağ yüzde soldan sağa arka→ön, sol yüzde ön→arka; zx: gövde z'sini x pikseline çevir
    const zx = (z) => (right ? z + L / 2 : L / 2 - z);
    const yy = (y) => y1 - y; // yerden yükseklik → tuval y
    g.fillStyle = YEL; g.fillRect(0, 0, L, H);
    g.fillStyle = WHITE; g.fillRect(0, 0, L, yy(2.95));
    // Cam bandı
    g.clearRect(0, yy(2.95), L, 1.2); g.fillStyle = TINT; g.fillRect(0, yy(2.95), L, 1.2);
    const grad = g.createLinearGradient(0, yy(2.95), 0, yy(1.75)); grad.addColorStop(0, 'rgba(255,255,255,.10)'); grad.addColorStop(0.5, 'rgba(255,255,255,0)'); grad.addColorStop(1, 'rgba(255,255,255,.05)');
    g.fillStyle = grad; g.fillRect(0, yy(2.95), L, 1.2);
    g.fillStyle = '#23282d'; for (let z = -L / 2 + 0.6; z < L / 2 - 0.5; z += 1.35) g.fillRect(zx(z) - 0.03, yy(2.9), 0.06, 1.1); // pencere dikmeleri
    // Damalı şerit (siyah-beyaz)
    const s = 0.045;
    for (let x = 0, i = 0; x < L; x += s, i++) for (let r = 0; r < 2; r++) { g.fillStyle = (i + r) % 2 ? '#111' : '#fff'; g.fillRect(x, yy(1.72) + r * s, s, s); }
    skyline(g, 0, L, yy(y0 + 0.28));
    // Etek
    g.fillStyle = '#c9a200'; g.fillRect(0, yy(y0 + 0.08), L, 0.08);
    badges(g, zx(2.5) - 0.65, yy(1.25), 1); // ön tekerlek ile orta arası
    badges(g, zx(-3.7) - 0.65, yy(1.25), 1); // arka bölüm
    // Kapılar (sağ taraf): ön, orta, arka
    if (right) for (const [zc, w] of [[5.2, 1.15], [0.35, 1.25], [-4.85, 1.0]]) {
      const x = zx(zc) - w / 2;
      g.fillStyle = '#2b3036'; g.fillRect(x - 0.05, yy(2.95), w + 0.1, 2.95 - y0);
      for (const px of [x, x + w / 2 + 0.02]) { g.clearRect(px, yy(2.88), w / 2 - 0.02, 2.88 - y0 - 0.05); g.fillStyle = TINT; g.fillRect(px, yy(2.88), w / 2 - 0.02, 2.88 - y0 - 0.05); }
      g.fillStyle = 'rgba(255,255,255,.06)'; g.fillRect(x, yy(2.88), w, 0.6);
    }
    // Tekerlek yuvaları
    g.fillStyle = '#16181a';
    for (const z of [fAxle, rAxle]) { g.beginPath(); g.arc(zx(z), yy(wr), wr + 0.1, Math.PI, 0); g.lineTo(zx(z) + wr + 0.1, H); g.lineTo(zx(z) - wr - 0.1, H); g.fill(); }
    // Yan yön tabelası yeri (ön üst) – plakası/logosu yok
    if (right) { g.fillStyle = '#050505'; g.fillRect(zx(4.1) - 0.9, yy(2.9), 1.8, 0.28); }
  });
}
function frontTex() {
  const { W, y0, y1 } = BUS, H = y1 - y0;
  return canvasTex(W, H, (g) => {
    const yy = (y) => y1 - y;
    g.fillStyle = YEL; g.fillRect(0, 0, W, H);
    g.fillStyle = GLASS; g.fillRect(0, 0, W, yy(1.32)); // tabela kutusu + ön cam çerçevesi
    g.clearRect(0.08, yy(2.68), W - 0.16, 2.68 - 1.36); g.fillStyle = 'rgba(14,20,26,.35)'; g.fillRect(0.08, yy(2.68), W - 0.16, 2.68 - 1.36); // ön cam
    const gr = g.createLinearGradient(0, yy(2.7), W, yy(1.4)); gr.addColorStop(0, 'rgba(255,255,255,.12)'); gr.addColorStop(0.6, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0.08, yy(2.68), W - 0.16, 2.68 - 1.36);
    g.strokeStyle = '#2a2f35'; g.lineWidth = 0.03; g.strokeRect(0.08, yy(2.68), W - 0.16, 2.68 - 1.36);
    // Silecekler
    g.strokeStyle = '#000'; g.lineWidth = 0.035; g.beginPath(); g.moveTo(0.5, yy(1.4)); g.lineTo(1.05, yy(1.95)); g.moveTo(1.45, yy(1.4)); g.lineTo(2.0, yy(1.9)); g.stroke();
    // Farlar: köşelerde siyah kasa, iç lensler
    for (const x of [0.12, W - 0.62]) {
      g.fillStyle = '#16191c'; g.beginPath(); g.roundRect(x, yy(0.98), 0.5, 0.2, 0.06); g.fill();
      g.fillStyle = '#e9edf0'; g.beginPath(); g.arc(x + (x < 1 ? 0.14 : 0.36), yy(0.88), 0.06, 0, 7); g.fill();
      g.fillStyle = '#ffb020'; g.fillRect(x + (x < 1 ? 0.3 : 0.08), yy(0.92), 0.12, 0.06);
    }
    g.fillStyle = '#1a1c1e'; g.fillRect(0, yy(y0 + 0.28), W, 0.28); // tampon
    badges(g, W / 2 - 0.62, yy(1.2), 0.95);
    g.fillStyle = '#2d3135'; g.fillRect(0.75, yy(0.72), 1.05, 0.04); // ızgara çizgisi
  });
}
function backTex() {
  const { W, y0, y1 } = BUS, H = y1 - y0;
  return canvasTex(W, H, (g) => {
    const yy = (y) => y1 - y;
    g.fillStyle = YEL; g.fillRect(0, 0, W, H);
    g.fillStyle = WHITE; g.fillRect(0, 0, W, yy(1.55));
    g.fillStyle = GLASS; g.fillRect(0.12, yy(3.0), W - 0.24, 3.0 - 1.7); // arka siyah panel
    g.fillStyle = '#2a2f34'; // motor havalandırma ızgarası
    for (let i = 0; i < 9; i++) g.fillRect(0.3, yy(2.6) + i * 0.09, 0.5, 0.045);
    g.fillStyle = '#e8e8e4'; g.fillRect(1.55, yy(2.0), 0.35, 0.12); // küçük çıkartma yeri
    for (const x of [0.06, W - 0.2]) { // dikey stop lambaları
      g.fillStyle = '#7d0f0f'; g.fillRect(x, yy(1.45), 0.14, 0.7);
      g.fillStyle = '#d8231f'; for (let k = 0; k < 4; k++) { g.beginPath(); g.arc(x + 0.07, yy(1.38) + k * 0.17, 0.05, 0, 7); g.fill(); }
    }
    g.fillStyle = '#1a1c1e'; g.fillRect(0, yy(y0 + 0.25), W, 0.25); // tampon
    badges(g, W / 2 - 0.62, yy(1.15), 0.95);
    // Damalı şerit arkada da
    for (let x = 0.2, i = 0; x < W - 0.2; x += 0.045, i++) for (let r = 0; r < 2; r++) { g.fillStyle = (i + r) % 2 ? '#111' : '#fff'; g.fillRect(x, yy(1.5) + r * 0.045, 0.045, 0.045); }
  });
}

// ---------- İç mekân: zemin, koltuklar, sarı borular, şoför kabini ----------
// Koltuk yerleri (yolcuya göre: gövde içi x, z; hepsi öne bakar). Şoför solda (+x), kapılar sağda (-x).
export const BUS_FLOOR = 0.55;
const SEAT_Y = 0.98; // oturak üstü
export const DRIVER_SEAT = [0.72, 4.85];
export const BUS_SEATS = [];
for (const z of [3.4, 2.55, 1.7, -0.5, -1.35, -2.2, -3.05, -3.9]) for (const x of [0.95, 0.5]) BUS_SEATS.push([x, z]);     // sol sıra (çiftli)
for (const z of [3.6, 2.75, 1.9, -1.2, -2.05, -2.9]) BUS_SEATS.push([-0.95, z]);                                         // sağ sıra (kapılar arası, tekli)
for (const x of [0.95, 0.5, 0.05, -0.4, -0.85]) BUS_SEATS.push([x, -5.35]);                                                // arka beşli koltuk
export const SEAT_HIP_Y = SEAT_Y;

let interiorMesh = null;
function busInterior() {
  if (!interiorMesh) {
    const parts = {}; // renk -> geometri listesi
    const add = (c, geo, x, y, z, rx = 0) => { geo.rotateX(rx); geo.translate(x, y, z); (parts[c] ||= []).push(geo); };
    const { L, W } = BUS;
    add('#4a4d52', new THREE.BoxGeometry(W - 0.12, 0.06, L - 0.3), 0, BUS_FLOOR, 0);              // zemin (kaymaz gri)
    add('#e9e9e4', new THREE.BoxGeometry(W - 0.12, 0.04, L - 0.3), 0, 3.0, 0);                    // tavan
    const seat = (x, z) => {
      add('#23408e', new THREE.BoxGeometry(0.42, 0.1, 0.42), x, SEAT_Y - 0.05, z);               // oturak (lacivert kumaş)
      add('#23408e', new THREE.BoxGeometry(0.42, 0.58, 0.08), x, SEAT_Y + 0.27, z - 0.22, -0.12);  // sırtlık
      add('#8b9096', new THREE.BoxGeometry(0.08, SEAT_Y - BUS_FLOOR - 0.1, 0.08), x, (SEAT_Y + BUS_FLOOR) / 2 - 0.05, z); // ayak
      add('#d9d9d4', new THREE.BoxGeometry(0.42, 0.06, 0.05), x, SEAT_Y + 0.58, z - 0.26);         // tutamak
    };
    for (const [x, z] of BUS_SEATS) seat(x, z);
    // Sarı tutunma boruları: dikey (koridor kenarı) ve tavanda yatay
    const pole = (x, z) => add('#f2c200', new THREE.CylinderGeometry(0.025, 0.025, 3.0 - BUS_FLOOR, 8), x, (3.0 + BUS_FLOOR) / 2, z);
    for (const z of [4.2, 2.1, 0.9, -0.1, -1.6, -3.4, -4.4]) pole(0.25, z);
    for (const z of [4.2, 1.5, -0.8, -3.4, -4.4]) pole(-0.6, z);
    for (const x of [0.25, -0.6]) add('#f2c200', new THREE.CylinderGeometry(0.022, 0.022, L - 1.2, 8).rotateX(Math.PI / 2), x, 2.8, -0.3);
    // Şoför kabini: koltuk, gösterge paneli, direksiyon, kabin camı
    const [dx, dz] = DRIVER_SEAT;
    add('#1c1d20', new THREE.BoxGeometry(0.5, 0.12, 0.5), dx, SEAT_Y - 0.06, dz);
    add('#1c1d20', new THREE.BoxGeometry(0.5, 0.75, 0.1), dx, SEAT_Y + 0.35, dz - 0.26, -0.15);
    add('#2a2c30', new THREE.BoxGeometry(W - 0.2, 0.45, 0.45), 0, 1.15, L / 2 - 0.3);           // gösterge paneli
    add('#111215', new THREE.TorusGeometry(0.22, 0.03, 6, 20), dx, 1.5, dz + 0.55, -1.0);        // direksiyon
    add('#111215', new THREE.CylinderGeometry(0.03, 0.03, 0.4, 6), dx, 1.35, dz + 0.65, 0.55);    // direksiyon mili
    add('#9aa3aa', new THREE.BoxGeometry(0.04, 1.2, 0.8), dx - 0.42, 1.25, dz + 0.05);           // kabin bölmesi
    // Validatör (kart okuyucu) ön kapı yanında
    add('#2f6db5', new THREE.BoxGeometry(0.16, 0.3, 0.12), -0.6, 1.35, 4.5);
    const tmp = new THREE.Group();
    for (const [c, list] of Object.entries(parts)) {
      const norm = list.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; });
      const mg = mergeGeometries(norm);
      for (const g of norm) g.dispose();
      const m = new THREE.Mesh(mg, M(c)); m.receiveShadow = true; tmp.add(m);
    }
    renkliBirlestir(tmp, true);
    interiorMesh = tmp.children[0];
  }
  const m = new THREE.Mesh(interiorMesh.geometry, interiorMesh.material);
  m.receiveShadow = true; m.userData.ayri = true; m.userData.sharedGeo = true;
  return m;
}

let busBodyMats = null, busLedMats = null;
export function makeBus() {
  const { L, W, y0, y1, fAxle, rAxle, wr } = BUS, H = y1 - y0;
  if (!busTex.left) {
    busTex.left = sideTex(false); busTex.right = sideTex(true); busTex.front = frontTex(); busTex.back = backTex();
    busTex.ledFront = ledTex(1.9, 0.26, [['41AT', 0.06, 0.2], ['AYAZAĞA', 1.84, 0.17, 'right']]);
    busTex.ledSide = ledTex(1.8, 0.28, [['41AT', 0.05, 0.16], ['AYAZAĞA – DAVUTPAŞA Y.T.Ü.', 0.48, 0.1]]);
    busTex.ledBack = ledTex(0.62, 0.24, [['41AT', 0.31, 0.18, 'center']]);
    const lam = (o) => new THREE.MeshLambertMaterial(o);
    const glass = (map) => new THREE.MeshLambertMaterial({ map, transparent: true, side: THREE.DoubleSide, alphaTest: 0.02 });
    busBodyMats = [glass(busTex.left), glass(busTex.right), lam({ color: WHITE }), lam({ color: '#222' }), glass(busTex.front), lam({ map: busTex.back })];
    busLedMats = { front: new THREE.MeshBasicMaterial({ map: busTex.ledFront }), side: new THREE.MeshBasicMaterial({ map: busTex.ledSide }), back: new THREE.MeshBasicMaterial({ map: busTex.ledBack }) };
  }
  const g = new THREE.Group();
  // BoxGeometry yüz sırası: +x (sol), -x (sağ, kapılar), +y, -y, +z (ön), -z (arka)
  const body = new THREE.Mesh(new THREE.BoxGeometry(W, H, L), busBodyMats);
  body.position.y = y0 + H / 2; body.castShadow = true; body.receiveShadow = true; g.add(body);
  g.add(busInterior());
  // Çatı: beyaz pah, ön üstte klima ünitesi (4 fan), arkada havalandırma kutusu
  box(g, W - 0.2, 0.08, L - 0.3, WHITE, 0, y1 + 0.04, 0);
  box(g, 1.9, 0.3, 2.4, '#ecece8', 0, y1 + 0.23, 2.2);
  for (const [x, z] of [[-0.48, 1.6], [0.48, 1.6], [-0.48, 2.8], [0.48, 2.8]]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.04, 18), M('#3a3f45')); f.position.set(x, y1 + 0.39, z); g.add(f);
  }
  box(g, 1.3, 0.35, 0.9, '#ecece8', 0, y1 + 0.2, -5.3);
  for (let i = 0; i < 4; i++) box(g, 1.1, 0.04, 0.06, '#9a9a96', 0, y1 + 0.38, -5.65 + i * 0.22);
  // LED tabelalar (ışıksız malzeme: gece de parlar)
  const led = (mat, w, h, x, y, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = ry; g.add(m); };
  led(busLedMats.front, 1.9, 0.26, 0, 2.86, L / 2 + 0.012, 0);
  led(busLedMats.side, 1.8, 0.28, -W / 2 - 0.012, 2.89 - 0.14 + 0.0, 4.1, -Math.PI / 2);
  led(busLedMats.back, 0.62, 0.24, 0.6, 2.75, -L / 2 - 0.012, Math.PI);
  // Ayna kolları ("tavşan kulağı") ve aynalar
  for (const s of [-1, 1]) {
    const arm = box(g, 0.05, 0.05, 0.55, '#141414', s * (W / 2 - 0.02), 2.75, L / 2 + 0.22); arm.rotation.y = s * 0.25;
    box(g, 0.05, 0.4, 0.05, '#141414', s * (W / 2 + 0.05), 2.55, L / 2 + 0.45);
    box(g, 0.22, 0.38, 0.08, '#141414', s * (W / 2 + 0.08), 2.25, L / 2 + 0.45);
  }
  // Farlar (ışıklı), stop lambaları
  for (const s of [-1, 1]) {
    box(g, 0.34, 0.1, 0.03, '#fff6d8', s * 0.95, 0.87, L / 2 + 0.01, { emissive: '#a89a6a' });
    box(g, 0.1, 0.6, 0.03, '#d8231f', s * (W / 2 - 0.13), 1.15, -L / 2 - 0.01, { emissive: '#4a0808' });
  }
  // Tekerlekler: siyah lastik, gri jant
  for (const z of [fAxle, rAxle]) for (const s of [-1, 1]) {
    wheel(g, wr, 0.3, '#151515', s * (W / 2 - 0.2), wr, z);
    wheel(g, 0.3, 0.32, '#8d9196', s * (W / 2 - 0.19), wr, z);
    wheel(g, 0.12, 0.34, '#55595e', s * (W / 2 - 0.19), wr, z);
  }
  renkliBirlestir(g, true); // iç mekân, çatı, ayna, lamba ve tekerlekler: ~45 parça → birkaç ağ
  return { group: g, update() {} };
}
