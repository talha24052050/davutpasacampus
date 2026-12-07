// YTÜ Davutpaşa Kimya-Metalurji Fakültesi (OSM 7608704):
// Görsel referans: Google Maps uydu/yer fotoğrafları + S+ Architecture (Phase 1 & Phase 2).
// 3 katlı (10,2 m) yapı, zemin benekli gri taş kaide, üst katlar derzli kırık beyaz prekast,
// koyu antrasit doğramalı delikli pencereler, terakota saçak/yağmur inişleri,
// kanat başına açık gümüş-gri kenet metal tonoz çatılar, iki katlı cam geçiş köprüleri,
// silindirik sütunlu giriş revakları ve ağaçlı iki açık iç avlu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pointInPoly } from './world.js';

const C = (hex) => new THREE.Color(hex);

function pathOf(P, pts) { pts.forEach(([x, z], i) => (i ? P.lineTo(x, -z) : P.moveTo(x, -z))); return P; }
function shapeOf(pts, holes = []) {
  const s = pathOf(new THREE.Shape(), pts);
  for (const h of holes) s.holes.push(pathOf(new THREE.Path(), h));
  return s;
}
function paint(geo, hex) {
  const g = geo.index ? geo.toNonIndexed() : geo;
  if (g.attributes.uv) g.deleteAttribute('uv');
  if (!g.attributes.normal) g.computeVertexNormals();
  const c = C(hex), n = g.attributes.position.count, arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  return g;
}

export function createKimyaMetalurji({ scene, world, data }) {
  const b = data.buildings.find((x) => x.id === 7608704);
  if (!b) return;

  // Ana eksen (en uzun dış kenardan) ve yerel (u, v) koordinat dönüşümü
  let bestA = 0, bestL = 0;
  for (let i = 0; i < b.p.length; i++) {
    const p0 = b.p[i], p1 = b.p[(i + 1) % b.p.length], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (l > bestL) { bestL = l; bestA = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); }
  }
  const cx = b.p.reduce((s, p) => s + p[0], 0) / b.p.length;
  const cz = b.p.reduce((s, p) => s + p[1], 0) / b.p.length;
  const ca = Math.cos(bestA), sa = Math.sin(bestA);
  const at = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca];

  const baseY = b.b;
  const wallH = 10.2;
  const topY = baseY + wallH;

  // ---------- 1. Ana 3 katlı gövde (zemin taş kaide + üst prekast paneller, winMat ile gece ışıklı) ----------
  const bodyGeoms = [];
  const makeShell = (y0, h, wallHex, roofHex, aBase) => {
    const g = new THREE.ExtrudeGeometry(shapeOf(b.p, b.ho || []), { depth: h, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2);
    g.translate(0, y0, 0);
    g.deleteAttribute('uv');
    const nrm = g.attributes.normal, cnt = nrm.count;
    const cols = new Float32Array(cnt * 3), base = new Float32Array(cnt).fill(aBase), fac = new Float32Array(cnt * 4);
    const wCol = C(wallHex), rCol = C(roofHex);
    for (let i = 0; i < cnt; i++) {
      const col = nrm.getY(i) > 0.5 ? rCol : wCol;
      cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b;
      fac[i * 4] = 3.4; fac[i * 4 + 1] = 2.75; fac[i * 4 + 2] = 0; fac[i * 4 + 3] = h;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('aBase', new THREE.BufferAttribute(base, 1));
    g.setAttribute('aFac', new THREE.BufferAttribute(fac, 4));
    bodyGeoms.push(g);
  };
  // Zemin kat: benekli koyu-orta gri taş kaplama; üst 2 kat: derzli kırık beyaz prekast
  makeShell(baseY - 2, 5.4, '#c4c3bd', '#c4c3bd', baseY);
  makeShell(baseY + 3.4, wallH - 3.4, '#e6e5df', '#b7bcc1', baseY + 3.4);

  const bodyMesh = new THREE.Mesh(mergeGeometries(bodyGeoms), world.winMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  scene.add(bodyMesh);

  // ---------- 2. Mimari ayrıntılar (silmeler, terakota saçaklar, tonoz çatılar, köprüler, sütunlar) ----------
  const details = [];
  const push = (g, hex) => details.push(paint(g, hex));
  const box = (sx, sy, sz, x, y, z, rot, hex) => push(new THREE.BoxGeometry(sx, sy, sz).rotateY(-rot).translate(x, y, z), hex);
  const boxUV = (u0, u1, v0, v1, y0, y1, hex) => {
    const [x, z] = at((u0 + u1) / 2, (v0 + v1) / 2);
    box(Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0), x, (y0 + y1) / 2, z, bestA, hex);
  };

  // Dış ve avlu çevresinde yatay silmeler, terakota saçak alın bandı ve yağmur iniş boruları
  const rings = [b.p, ...(b.ho || [])];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length];
      const len = Math.hypot(bx - ax, bz - az);
      if (len < 0.4) continue;
      const rot = Math.atan2(bz - az, bx - ax), mx = (ax + bx) / 2, mz = (az + bz) / 2;
      box(len + 0.3, 0.28, 0.34, mx, baseY + 3.4, mz, rot, '#d4d3cd');
      box(len + 0.25, 0.24, 0.28, mx, baseY + 6.8, mz, rot, '#d4d3cd');
      box(len + 0.4, 0.56, 0.46, mx, topY - 0.15, mz, rot, '#7a4b3e'); // terakota saçak bandı
      if (len > 14 && i % 2 === 0) {
        box(0.18, wallH - 0.3, 0.18, ax + (bx - ax) * 0.08, baseY + (wallH - 0.3) / 2, az + (bz - az) * 0.08, rot, '#7a4b3e');
      }
    }
  }

  // Kanat başına kenet metal gümüş-gri tonoz çatı (alttan kapalı + iki alın yarım dairesi + terakota saçak)
  const addVault = (u0, u1, v0, v1, dir, h) => {
    const N = 10;
    const pos = [], cols = [];
    const cMain = C('#c7cbd0'), cRib = C('#d4d8dc'), cEnd = C('#bfc4c9');
    const pushTri = (a, b3, c3, col) => {
      pos.push(a[0], a[1], a[2], b3[0], b3[1], b3[2], c3[0], c3[1], c3[2]);
      for (let k = 0; k < 3; k++) cols.push(col.r, col.g, col.b);
    };
    const pushQuad = (a, b3, c3, d3, col) => { pushTri(a, b3, c3, col); pushTri(a, c3, d3, col); };
    const pt = (u, v, dy) => { const [x, z] = at(u, v); return [x, topY + dy, z]; };

    if (dir === 'v') {
      // Sırt v boyunca; kemer u0..u1 enini örter
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N;
        const ua = u0 + (u1 - u0) * t0, ub = u0 + (u1 - u0) * t1;
        const ya = Math.sin(Math.PI * t0) * h, yb = Math.sin(Math.PI * t1) * h;
        const col = i % 2 ? cMain : cRib;
        pushQuad(pt(ua, v0, ya), pt(ub, v0, yb), pt(ub, v1, yb), pt(ua, v1, ya), col);
        if (ya > 0.01 || yb > 0.01) {
          pushTri(pt((u0 + u1) / 2, v0, 0), pt(ub, v0, yb), pt(ua, v0, ya), cEnd);
          pushTri(pt((u0 + u1) / 2, v1, 0), pt(ua, v1, ya), pt(ub, v1, yb), cEnd);
        }
      }
      boxUV(u0 - 0.35, u0 + 0.25, v0 - 0.1, v1 + 0.1, topY - 0.1, topY + 0.35, '#7a4b3e');
      boxUV(u1 - 0.25, u1 + 0.35, v0 - 0.1, v1 + 0.1, topY - 0.1, topY + 0.35, '#7a4b3e');
    } else {
      // Sırt u boyunca; kemer v0..v1 enini örter
      for (let i = 0; i < N; i++) {
        const t0 = i / N, t1 = (i + 1) / N;
        const va = v0 + (v1 - v0) * t0, vb = v0 + (v1 - v0) * t1;
        const ya = Math.sin(Math.PI * t0) * h, yb = Math.sin(Math.PI * t1) * h;
        const col = i % 2 ? cMain : cRib;
        pushQuad(pt(u0, va, ya), pt(u1, va, ya), pt(u1, vb, yb), pt(u0, vb, yb), col);
        if (ya > 0.01 || yb > 0.01) {
          pushTri(pt(u0, (v0 + v1) / 2, 0), pt(u0, va, ya), pt(u0, vb, yb), cEnd);
          pushTri(pt(u1, (v0 + v1) / 2, 0), pt(u1, vb, yb), pt(u1, va, ya), cEnd);
        }
      }
      boxUV(u0 - 0.1, u1 + 0.1, v0 - 0.35, v0 + 0.25, topY - 0.1, topY + 0.35, '#7a4b3e');
      boxUV(u0 - 0.1, u1 + 0.1, v1 - 0.25, v1 + 0.35, topY - 0.1, topY + 0.35, '#7a4b3e');
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
    g.computeVertexNormals();
    details.push(g);
  };

  addVault(29.1, 43.1, -69.7, 67.2, 'v', 2.35);   // Batı-güneybatı ana omurga (Fen-Edebiyat karşısı)
  addVault(-84.0, -67.5, -22.3, 20.7, 'v', 2.35); // Doğu baş kanadı
  addVault(-24.6, -9.4, -52.6, -3.5, 'v', 2.2);   // Orta omurga (kuzey)
  addVault(-24.6, -9.4, 11.1, 50.3, 'v', 2.2);    // Orta omurga (güney)
  addVault(-67.5, 29.1, -3.5, 11.1, 'u', 2.1);    // Orta çapraz köprü kanadı
  addVault(-30.9, 29.1, -69.7, -52.6, 'u', 2.15); // Kuzey kanadı
  addVault(-30.9, 29.1, 50.3, 64.7, 'u', 2.15);   // Güney kanadı
  addVault(-73.2, -37.2, 37.7, 52.5, 'u', 2.0);   // Güneydoğu ikiz tonoz A
  addVault(-73.2, -37.2, 52.5, 67.3, 'u', 2.0);   // Güneydoğu ikiz tonoz B
  addVault(-61.3, -37.2, -69.7, -54.8, 'u', 2.0); // Kuzeydoğu ikiz tonoz A
  addVault(-61.3, -37.2, -54.8, -40.0, 'u', 2.0); // Kuzeydoğu ikiz tonoz B

  // Güneybatı ana cephede 3 çıkıntılı giriş/merdiven kulesi (u=53.1 hizasında):
  // Zemin kat: beton basamaklı sahanlık + koyu cam çift giriş kapısı + üstteki beton kanopiyi
  // taşıyan 4 adet ayak ve başlık plakalı silindirik çelik sütun (boşta duran sütun/silindir yok);
  // 2-3. katlar: yatay silmeli ve çerçeveli tam boy cam merdiven holü + uyumlu gümüş-gri tonoz çatı.
  for (const vc of [-54.9, -1.2, 52.4]) {
    const isMain = vc === -1.2;
    const halfW = isMain ? 6.4 : 4.8;
    const colVs = isMain ? [-5.2, -1.9, 1.9, 5.2] : [-3.8, -1.4, 1.4, 3.8];

    // 1. Zemin beton giriş sahanlığı ve ön basamak (bina önü u=53.0..57.1, çimden kopmasın diye -0.8 m aşağı uzanır)
    boxUV(53.0, 57.1, vc - halfW, vc + halfW, baseY - 0.85, baseY + 0.18, '#c8c7c1');
    boxUV(57.1, 57.65, vc - halfW + 0.3, vc + halfW - 0.3, baseY - 0.85, baseY + 0.06, '#b8b7b0');

    // 2. Girintili koyu alüminyum & cam çift giriş kapısı (u=53.18)
    const [dx, dz] = at(53.18, vc);
    box(0.28, 3.25, 4.8, dx, baseY + 1.80, dz, bestA, '#24292e');
    box(0.32, 2.95, 4.3, dx, baseY + 1.75, dz, bestA, '#3a505b');
    for (const hv of [-0.45, 0.45]) {
      const [hx, hz] = at(53.36, vc + hv);
      box(0.08, 1.3, 0.08, hx, baseY + 1.45, hz, bestA, '#d2d7dc');
    }

    // 3. Giriş beton kanopisi + üst terakota damlalık şeridi (sütunların doğrudan taşıdığı saçak)
    boxUV(52.95, 57.05, vc - halfW, vc + halfW, baseY + 3.45, baseY + 3.92, '#e2e1db');
    boxUV(52.92, 57.10, vc - halfW - 0.05, vc + halfW + 0.05, baseY + 3.88, baseY + 4.04, '#7a4b3e');

    // 4. Kanopiyi doğrudan taşıyan 4 silindirik metal sütun (taban ve başlık plakalarıyla sahanlık-kanopi arası tam oturur)
    for (const dv of colVs) {
      const [sx, sz] = at(56.45, vc + dv);
      box(0.56, 0.12, 0.56, sx, baseY + 0.24, sz, bestA, '#3b4046'); // alt çelik taban plakası
      push(new THREE.CylinderGeometry(0.22, 0.23, 3.26, 12).translate(sx, baseY + 1.86, sz), '#8e949a');
      box(0.56, 0.14, 0.56, sx, baseY + 3.44, sz, bestA, '#6a7076'); // üst çelik başlık plakası
    }

    // 5. 2. ve 3. katlarda merdiven holü dikey cam cephesi ve yan prekast çerçeve dikmeleri
    boxUV(53.05, 53.45, vc - 2.6, vc + 2.6, baseY + 4.04, topY - 0.25, '#3d525c');
    boxUV(53.05, 53.55, vc - 3.05, vc - 2.6, baseY + 4.04, topY - 0.20, '#dfded8');
    boxUV(53.05, 53.55, vc + 2.6, vc + 3.05, baseY + 4.04, topY - 0.20, '#dfded8');
    for (const mv of [-1.3, 0, 1.3]) boxUV(53.40, 53.52, vc + mv - 0.08, vc + mv + 0.08, baseY + 4.04, topY - 0.25, '#2c3137');
    boxUV(53.35, 53.58, vc - 3.05, vc + 3.05, baseY + 6.70, baseY + 7.05, '#d4d3cd'); // kat arası silme

    // 6. Çıkıntılı hol çatısı üstünde ana omurgaya oturan gümüş-gri kenet metal tonoz
    addVault(43.1, 53.1, vc - 6.6, vc + 6.6, 'u', 1.45);
  }

  // Orta ana giriş kanopisi üzerinde "KİMYA-METALURJİ FAKÜLTESİ" tabelası (vc = -1.2, u = 57.12)
  {
    const [ex, ez] = at(57.12, -1.2);
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 128;
    const g = cv.getContext('2d');
    g.fillStyle = '#272c32'; g.fillRect(0, 0, 768, 128);
    g.strokeStyle = '#7a4b3e'; g.lineWidth = 8; g.strokeRect(4, 4, 760, 120);
    g.fillStyle = '#f2f2ee'; g.font = 'bold 42px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText('KİMYA-METALURJİ FAKÜLTESİ', 384, 66);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.MeshBasicMaterial({ map: tex });
    const sign = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.88, 8.8).rotateY(-bestA).translate(ex, baseY + 4.46, ez), mat);
    scene.add(sign);
  }

  // İki iç avluya bakan 2 katlı cam geçiş köprüsü cepheleri (v=-3.6 ve v=+11.2, u=-9.4..29.1)
  for (const vc of [-3.65, 11.25]) {
    const [kx, kz] = at(9.8, vc);
    box(36.0, 5.8, 0.32, kx, baseY + 6.4, kz, bestA, '#445861');
    for (let u = -7.5; u <= 27.5; u += 3.5) {
      const [mx, mz] = at(u, vc);
      box(0.22, 6.2, 0.45, mx, baseY + 6.4, mz, bestA, '#2e3235');
    }
  }

  // ---------- 3. İki açık iç avlu peyzajı (taş yol ve banklar; ağaçlar uydu tespitinden gelir) ----------
  const insideCourt = (x, z, hole) => {
    if (!pointInPoly(x, z, hole)) return false;
    return [[2.8, 0], [-2.8, 0], [0, 2.8], [0, -2.8]].every(([dx, dz]) => pointInPoly(x + dx, z + dz, hole));
  };
  for (const hole of b.ho || []) {
    const xs = hole.map((p) => p[0]), zs = hole.map((p) => p[1]);
    const hcx = xs.reduce((a, v) => a + v, 0) / xs.length, hcz = zs.reduce((a, v) => a + v, 0) / zs.length;
    const gy = world.heightAt(hcx, hcz);
    // Avlu içi yaya taş yolu & ahşap banklar
    box(16, 0.08, 2.4, hcx, gy + 0.04, hcz, bestA, '#c8c5bc');
    for (const side of [-2.2, 2.2]) {
      const bx = hcx - sa * side, bz = hcz + ca * side;
      if (insideCourt(bx, bz, hole)) {
        box(2.2, 0.45, 0.55, bx, world.heightAt(bx, bz) + 0.22, bz, bestA, '#855834');
      }
    }
  }

  const detMesh = new THREE.Mesh(mergeGeometries(details), new THREE.MeshLambertMaterial({ vertexColors: true }));
  detMesh.castShadow = true;
  detMesh.receiveShadow = true;
  scene.add(detMesh);
}
