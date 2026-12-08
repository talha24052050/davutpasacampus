// Davutpaşa Kışlası Mescidi (OSM 525244829).
// Görsel referans: kullanıcının yüklediği iki fotoğraf —
// yıpranmış kesme taş duvarlı tek katlı kırma çatılı mescid, sol yolda kare kübik taş kaideli kısa silindirik/külahlı tarihi minare,
// ön yol cephesinde çerçeveli dikdörtgen pencereler, ahşap kaplamalı güvenlik kulübesi, kırmızı-beyaz bariyer kolu ve ferforje bahçe çiti.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = (hex) => new THREE.Color(hex);

function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = C(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export function createKislaMescidi({ scene, world, data }) {
  const b = data.buildings.find((x) => x.id === 525244829);
  if (!b) return;

  let bestA = 0, bestL = 0;
  for (let i = 0; i < b.p.length; i++) {
    const p0 = b.p[i], p1 = b.p[(i + 1) % b.p.length], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (l > bestL) { bestL = l; bestA = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); }
  }
  const cx = b.p.reduce((s, p) => s + p[0], 0) / b.p.length;
  const cz = b.p.reduce((s, p) => s + p[1], 0) / b.p.length;
  const ca = Math.cos(bestA), sa = Math.sin(bestA);
  const at = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca];

  const details = [];
  const push = (g, hex) => details.push(paint(g, hex));
  const box = (sx, sy, sz, x, y, z, rot, hex, pitch = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (pitch) g.rotateZ(pitch);
    g.rotateY(-rot).translate(x, y, z);
    push(g, hex);
  };
  const uBox = (u0, u1, v0, v1, y0, y1, hex) => {
    const [x, z] = at((u0 + u1) / 2, (v0 + v1) / 2);
    box(Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0), x, (y0 + y1) / 2, z, bestA, hex);
  };
  // Dikdörtgen taş söveli pencere yardımcısı (duvar normaline göre u veya v ekseninde hizalı)
  const addWindow = (axis, fixed, spanC, y0, y1) => {
    const hw = 0.62, frameT = 0.14;
    if (axis === 'u') {
      const s = fixed < 0 ? -1 : 1;
      uBox(fixed - 0.08, fixed + 0.08, spanC - hw - frameT, spanC + hw + frameT, y0 - frameT, y1 + frameT, '#dcd9d2');
      uBox(fixed + s * 0.03, fixed + s * 0.12, spanC - hw, spanC + hw, y0, y1, '#2b3830');
    } else {
      const s = fixed < 0 ? -1 : 1;
      uBox(spanC - hw - frameT, spanC + hw + frameT, fixed - 0.08, fixed + 0.08, y0 - frameT, y1 + frameT, '#dcd9d2');
      uBox(spanC - hw, spanC + hw, fixed + s * 0.03, fixed + s * 0.12, y0, y1, '#2b3830');
    }
  };

  const yBase = b.b;             // ~56.42 m
  const yBot = yBase - 1.2;
  const eavesY = yBase + 4.8;    // ~61.22 m (fotoğraftaki tek kat saçak kotu)
  const ridgeY = eavesY + 2.4;   // ~63.62 m (kırma çatı mahyası)

  // 1. Ana Mescid Gövdesi (u [-8.5..+8.5], v [-6.25..+6.25]) + Taş Kaide & Yan Sıva Dokusu
  uBox(-8.5, 8.5, -6.25, 6.25, yBot, eavesY, '#beb8ac');
  uBox(-8.54, 8.54, -6.29, 6.29, yBot, yBase + 0.55, '#a49e92');
  uBox(-8.45, 8.45, 6.22, 6.30, yBase + 0.55, eavesY - 0.15, '#c9c0a8'); // Kışla tarafı yıpranmış sıcak sıva
  uBox(-8.85, 8.85, -6.60, 6.60, eavesY - 0.16, eavesY + 0.04, '#9c6a4a'); // saçak/oluk bandı

  // Pencereler ve arka ahşap giriş kapısı
  for (const pv of [-2.8, -0.8, 2.0, 4.2]) addWindow('u', -8.50, pv, yBase + 1.55, yBase + 3.45);
  for (const pu of [-1.5, 2.2, 5.8]) addWindow('v', -6.25, pu, yBase + 1.55, yBase + 3.45);
  for (const pv of [-3.5, 0, 3.5]) addWindow('u', 8.50, pv, yBase + 1.55, yBase + 3.45);
  uBox(8.46, 8.58, -0.9, 0.9, yBase, yBase + 2.4, '#4e3726');

  // 2. Düşük Eğimli 4 Yönlü Kırma Çatı + Tepelik Alem
  {
    const pt = (u, v, y) => { const [x, z] = at(u, v); return [x, y, z]; };
    const rPos = [], rCols = [];
    const cA = C('#8d887a'), cB = C('#827d70');
    const tri = (p0, p1, p2, col) => {
      rPos.push(...p0, ...p1, ...p2);
      for (let k = 0; k < 3; k++) rCols.push(col.r, col.g, col.b);
    };
    const quad = (p0, p1, p2, p3, col) => { tri(p0, p1, p2, col); tri(p0, p2, p3, col); };
    const A = pt(-8.85, -6.60, eavesY), B = pt(8.85, -6.60, eavesY);
    const D = pt(8.85, 6.60, eavesY), C3 = pt(-8.85, 6.60, eavesY);
    const R0 = pt(-2.8, 0, ridgeY), R1 = pt(2.8, 0, ridgeY);
    quad(A, B, R1, R0, cA);
    quad(D, C3, R0, R1, cA);
    tri(C3, A, R0, cB);
    tri(B, D, R1, cB);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rg.setAttribute('color', new THREE.Float32BufferAttribute(rCols, 3));
    rg.computeVertexNormals();
    details.push(rg);

    const [ax, az] = at(0, 0);
    push(new THREE.CylinderGeometry(0.03, 0.04, 0.95, 6).translate(ax, ridgeY + 0.45, az), '#4a534c');
  }

  // 3. Tarihi Kare Kaide + Silindirik Petek + Külahlı Minare (u=-8.1, v=-5.2)
  {
    const mu = -8.1, mv = -5.2;
    const [mx, mz] = at(mu, mv);
    uBox(mu - 1.7, mu + 1.7, mv - 1.7, mv + 1.7, yBot, yBase + 9.2, '#c2bcb0'); // kare kesme taş kule kaide
    for (const cy of [yBase + 3.2, yBase + 6.4]) {
      uBox(mu - 1.74, mu + 1.74, mv - 1.74, mv + 1.74, cy, cy + 0.22, '#b2aca0'); // taş derz kuşağı
    }
    uBox(mu - 1.82, mu + 1.82, mv - 1.82, mv + 1.82, yBase + 8.75, yBase + 9.35, '#9e988c'); // üst korniş başlığı
    // Küçük mazgal/ışık delikleri
    uBox(mu - 1.74, mu - 1.66, mv - 0.16, mv + 0.16, yBase + 6.0, yBase + 6.32, '#3a3834');
    uBox(mu - 0.16, mu + 0.16, mv - 1.74, mv - 1.66, yBase + 6.0, yBase + 6.32, '#3a3834');
    // Kısa silindirik petek + konik kurşun külah + alem
    push(new THREE.CylinderGeometry(1.12, 1.18, 3.8, 16).translate(mx, yBase + 11.15, mz), '#6e6b64');
    push(new THREE.ConeGeometry(1.26, 3.2, 16).translate(mx, yBase + 14.55, mz), '#504e4a');
    push(new THREE.CylinderGeometry(0.03, 0.05, 1.5, 8).translate(mx, yBase + 16.9, mz), '#3b3936');
    for (const sy of [yBase + 16.45, yBase + 17.05]) {
      push(new THREE.SphereGeometry(0.11, 8, 6).translate(mx, sy, mz), '#3b3936');
    }
    world.addBoxCollider(mx, mz, 1.75, 1.75, -bestA, yBase + 17.6);
  }

  // 4. Yol Tarafı Ahşap Güvenlik Kulübesi, Pano Kutusu, Kırmızı-Beyaz Bariyer & Ferforje Çit
  {
    // Ahşap kaplamalı güvenlik kulübesi (u [-11.3..-8.6], v [-0.2..+3.2])
    uBox(-11.3, -8.6, -0.2, 3.2, yBot, yBase + 2.60, '#7b563a');
    uBox(-11.38, -8.52, -0.28, 3.28, yBase + 2.55, yBase + 2.72, '#4a3b2e');
    // Beyaz doğramalı pencereler
    uBox(-11.34, -11.24, 0.05, 2.95, yBase + 1.15, yBase + 2.25, '#d8dad6');
    uBox(-11.36, -11.28, 0.18, 2.82, yBase + 1.25, yBase + 2.15, '#2d383e');
    uBox(-11.0, -8.9, -0.24, -0.14, yBase + 1.15, yBase + 2.25, '#d8dad6');
    uBox(-10.88, -9.02, -0.26, -0.16, yBase + 1.25, yBase + 2.15, '#2d383e');
    uBox(-11.0, -8.9, 3.14, 3.24, yBase + 1.15, yBase + 2.25, '#d8dad6');
    uBox(-10.88, -9.02, 3.16, 3.26, yBase + 1.25, yBase + 2.15, '#2d383e');
    // Klima dış ünitesi & gri metal pano kutusu
    uBox(-10.3, -9.6, 3.22, 3.55, yBase + 0.55, yBase + 1.15, '#e4e6e8');
    uBox(-10.5, -8.8, 3.8, 5.2, yBot, yBase + 1.25, '#9a9d9e');
    world.addBoxCollider(...at(-9.95, 1.5), 1.35, 1.7, -bestA, yBase + 2.7);

    // Kaldırım kenarında bariyer kasası + sinyal lambası + yol şeridi boyunca (-u) uzanan kırmızı-beyaz bariyer kolu
    const yRoad = yBase - 0.45;
    const [bx, bz] = at(-15.2, -0.3);
    uBox(-15.5, -14.9, -0.55, -0.05, yRoad - 0.3, yRoad + 1.15, '#c8342b');
    uBox(-15.52, -14.88, -0.57, -0.03, yRoad + 0.55, yRoad + 0.85, '#f4f4f2');
    push(new THREE.CylinderGeometry(0.06, 0.08, 1.65, 8).translate(bx, yRoad + 0.82, bz), '#2c3035');
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8).translate(bx, yRoad + 1.72, bz), new THREE.MeshBasicMaterial({ color: '#e03a2e' }));
    scene.add(lamp);
    for (let i = 0; i < 8; i++) {
      const ua = -15.2 - (7.0 * i) / 8, ub = -15.2 - (7.0 * (i + 1)) / 8;
      uBox(ub, ua, -0.36, -0.24, yRoad + 0.92, yRoad + 1.02, i % 2 ? '#e03a2e' : '#f4f4f2');
    }

    // Sağ (+v) köşesinde alçak taş duvar + siyah ferforje çit
    uBox(-8.4, -1.0, 6.25, 6.45, yBot, yBase + 0.45, '#c4c0b6');
    uBox(-8.4, -1.0, 6.32, 6.38, yBase + 1.32, yBase + 1.38, '#22252a');
    for (let u = -8.2; u <= -1.2; u += 0.45) uBox(u - 0.025, u + 0.025, 6.32, 6.38, yBase + 0.45, yBase + 1.40, '#22252a');
    uBox(-1.1, -0.95, 6.35, 9.0, yBase + 1.32, yBase + 1.38, '#22252a');
    for (let v = 6.5; v <= 8.9; v += 0.45) uBox(-1.05, -1.0, v - 0.025, v + 0.025, yBase + 0.45, yBase + 1.40, '#22252a');
  }

  world.addBoxCollider(...at(0, 0), 8.5, 6.25, -bestA, ridgeY);

  if (details.length) {
    const m = new THREE.Mesh(mergeGeometries(details), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }
}
