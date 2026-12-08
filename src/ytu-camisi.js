// Yıldız Teknik Üniversitesi Camisi (OSM 524030546 ana harim, 524032888 minare, 524030547 son cemaat yeri,
// 524026680 U-biçimli avlu revakları, 524027560 sekizgen şadırvan).
// Görsel referans: kullanıcının yüklediği 3 fotoğraf — krem kesme taş kıble cephesi, mihrap çıkıntısı,
// ortada gül pencere, iki yanda hat levhaları, koyu kırma çatı, sol arkada beyaz tek şerefeli ince Osmanlı minaresi,
// ön bahçede gül tarhı ve alçak siyah dikey çit.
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

export function createYtuCamisi({ scene, world, data }) {
  const main = data.buildings.find((x) => x.id === 524030546);
  if (!main) return;

  let bestA = 0, bestL = 0;
  for (let i = 0; i < main.p.length; i++) {
    const p0 = main.p[i], p1 = main.p[(i + 1) % main.p.length], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    if (l > bestL) { bestL = l; bestA = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); }
  }
  const cx = main.p.reduce((s, p) => s + p[0], 0) / main.p.length;
  const cz = main.p.reduce((s, p) => s + p[1], 0) / main.p.length;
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

  const yBase = main.b;          // ~61.34 m
  const yBot = yBase - 1.2;
  const eavesY = yBase + 8.6;    // ~69.94 m
  const ridgeY = eavesY + 2.6;   // ~72.54 m
  const qCenterV = 3.36;

  // 1. Ana Harim (u [-16.78..+9.68], v [-6.78..+13.50]) + Kırma Çatı + Kıble Cephesi
  uBox(-16.78, 9.68, -6.78, 13.50, yBot, eavesY, '#e0d6bc');
  uBox(-16.82, 9.72, -6.82, 13.54, yBot, yBase + 0.55, '#c9bfa6');
  uBox(-16.82, -16.68, -6.82, -6.68, yBot, eavesY, '#cfc6ae'); // köşe yağmur oluğu / pilaster
  uBox(-16.82, -16.68, 13.40, 13.54, yBot, eavesY, '#cfc6ae');
  uBox(-17.6, 10.5, -7.6, 14.3, eavesY - 0.32, eavesY + 0.05, '#35312e'); // koyu çatı saçağı

  // Kırma çatı
  {
    const pt = (u, v, y) => { const [x, z] = at(u, v); return [x, y, z]; };
    const rPos = [], rCols = [];
    const cA = C('#4a4440'), cB = C('#413c38');
    const tri = (p0, p1, p2, col) => {
      rPos.push(...p0, ...p1, ...p2);
      for (let k = 0; k < 3; k++) rCols.push(col.r, col.g, col.b);
    };
    const quad = (p0, p1, p2, p3, col) => { tri(p0, p1, p2, col); tri(p0, p2, p3, col); };
    const A = pt(-17.6, -7.6, eavesY), B = pt(10.5, -7.6, eavesY);
    const D = pt(10.5, 14.3, eavesY), C3 = pt(-17.6, 14.3, eavesY);
    const R0 = pt(-7.5, qCenterV, ridgeY), R1 = pt(0.5, qCenterV, ridgeY);
    quad(A, B, R1, R0, cA);
    quad(D, C3, R0, R1, cA);
    tri(C3, A, R0, cB);
    tri(B, D, R1, cB);
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
    rg.setAttribute('color', new THREE.Float32BufferAttribute(rCols, 3));
    rg.computeVertexNormals();
    details.push(rg);
  }

  // Kıble duvarı mihrap çıkıntısı (v=+3.36, u=-16.9)
  {
    const [mx, mz] = at(-16.9, qCenterV);
    push(new THREE.CylinderGeometry(2.15, 2.15, 6.0, 6).rotateY(-bestA).translate(mx, yBase + 1.8, mz), '#ddd3b9');
    push(new THREE.ConeGeometry(2.4, 0.85, 6).rotateY(-bestA).translate(mx, yBase + 5.22, mz), '#4a4440');
  }

  // Dairesel Osmanlı gül penceresi (u=-16.84, v=+3.36, y=yBase+6.45, -u yönüne bakar)
  {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    const c = cv.getContext('2d');
    c.clearRect(0, 0, 256, 256);
    c.fillStyle = '#e6dec6'; c.beginPath(); c.arc(128, 128, 124, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#202634'; c.beginPath(); c.arc(128, 128, 102, 0, Math.PI * 2); c.fill();
    c.strokeStyle = '#ece6d4'; c.lineWidth = 5;
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      c.beginPath(); c.moveTo(128, 128); c.lineTo(128 + Math.cos(a) * 100, 128 + Math.sin(a) * 100); c.stroke();
    }
    c.strokeStyle = '#d4b468'; c.lineWidth = 4;
    c.beginPath(); c.arc(128, 128, 56, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(128, 128, 102, 0, Math.PI * 2); c.stroke();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const [rx, rz] = at(-16.84, qCenterV);
    scene.add(new THREE.Mesh(
      new THREE.CircleGeometry(1.25, 24).rotateY(-bestA - Math.PI / 2).translate(rx, yBase + 6.45, rz),
      new THREE.MeshBasicMaterial({ map: tex, transparent: true })
    ));
  }

  // Kıble duvarı iki yanındaki hat levhaları (v=-2.0 ve v=+8.7) + demir parmaklıklı alt pencereler
  for (const pv of [-2.0, 8.7]) {
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 300;
    const c = cv.getContext('2d');
    c.fillStyle = '#dfd5ba'; c.fillRect(0, 0, 256, 300);
    c.strokeStyle = '#bfb496'; c.lineWidth = 10; c.strokeRect(10, 10, 236, 280);
    c.strokeStyle = '#c8aa60'; c.lineWidth = 10; c.lineCap = 'round';
    c.beginPath(); c.arc(128, 165, 58, 0.2, Math.PI * 1.4); c.stroke();
    c.beginPath(); c.moveTo(72, 195); c.quadraticCurveTo(135, 115, 192, 165); c.stroke();
    c.beginPath(); c.moveTo(168, 74); c.lineTo(168, 185); c.moveTo(96, 60); c.lineTo(156, 60); c.stroke();
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const [hx, hz] = at(-16.82, pv);
    scene.add(new THREE.Mesh(
      new THREE.PlaneGeometry(3.0, 3.5).rotateY(-bestA - Math.PI / 2).translate(hx, yBase + 5.1, hz),
      new THREE.MeshBasicMaterial({ map: tex })
    ));

    uBox(-16.85, -16.75, pv - 0.85, pv + 0.85, yBase + 0.9, yBase + 2.7, '#c8bfa8');
    uBox(-16.88, -16.78, pv - 0.68, pv + 0.68, yBase + 1.05, yBase + 2.55, '#2a2622');
  }

  // Yan duvarlarda ritmik pencereler (v=-6.78 ve v=+13.50)
  for (const sideV of [-6.78, 13.50]) {
    for (const pu of [-12.5, -6.5, -0.5, 5.5]) {
      uBox(pu - 0.78, pu + 0.78, sideV - 0.1, sideV + 0.1, yBase + 1.0, yBase + 2.7, '#c8bfa8');
      uBox(pu - 0.62, pu + 0.62, sideV - 0.14, sideV + 0.14, yBase + 1.14, yBase + 2.56, '#2a2622');
      uBox(pu - 0.72, pu + 0.72, sideV - 0.1, sideV + 0.1, yBase + 4.4, yBase + 6.4, '#c8bfa8');
      uBox(pu - 0.56, pu + 0.56, sideV - 0.14, sideV + 0.14, yBase + 4.54, yBase + 6.26, '#2a2622');
    }
  }
  world.addBoxCollider(...at(-3.55, qCenterV), 13.25, 10.15, -bestA, ridgeY);

  // 2. Uzun İnce Beyaz Tek Şerefeli Osmanlı Minaresi (524032888: u=+7.11, v=-8.62)
  {
    const mu = 7.11, mv = -8.62;
    const [mx, mz] = at(mu, mv);
    uBox(mu - 1.8, mu + 1.8, mv - 1.8, mv + 1.8, yBot, yBase + 7.2, '#e2d9c2'); // kare kaide
    push(new THREE.CylinderGeometry(1.12, 1.85, 2.6, 8).rotateY(Math.PI / 8 - bestA).translate(mx, yBase + 8.5, mz), '#ebe4d2'); // pabuç
    push(new THREE.CylinderGeometry(1.02, 1.08, 9.0, 16).translate(mx, yBase + 14.3, mz), '#f2f0ea'); // gövde
    push(new THREE.CylinderGeometry(1.62, 1.10, 1.1, 16).translate(mx, yBase + 19.05, mz), '#e6e2d8'); // şerefe altı mukarnas
    push(new THREE.CylinderGeometry(1.65, 1.62, 1.15, 16).translate(mx, yBase + 20.18, mz), '#f4f2ec'); // şerefe korkuluğu
    push(new THREE.CylinderGeometry(1.69, 1.69, 0.14, 16).translate(mx, yBase + 20.72, mz), '#dcd8ce');
    push(new THREE.CylinderGeometry(0.86, 0.90, 3.6, 16).translate(mx, yBase + 22.55, mz), '#f2f0ea'); // petek
    push(new THREE.ConeGeometry(0.98, 5.2, 16).translate(mx, yBase + 26.95, mz), '#5c544e'); // kurşun külah
    push(new THREE.CylinderGeometry(0.035, 0.055, 2.05, 8).translate(mx, yBase + 30.58, mz), '#9a814c'); // alem
    push(new THREE.SphereGeometry(0.14, 8, 6).translate(mx, yBase + 30.15, mz), '#9a814c');
    world.addBoxCollider(mx, mz, 1.9, 1.9, -bestA, yBase + 31.6);
  }

  // 3. Son Cemaat Yeri (524030547), U-Avlu Revakları (524026680) ve Sekizgen Şadırvan (524027560)
  {
    const rTop = yBase + 4.3, pTop = yBase + 4.5;
    // Son cemaat yeri (u +9.68..+13.45, v -6.78..+13.50): sütunlar + saçak + çatı
    for (let v = -6.2; v <= 13.2; v += 3.85) uBox(12.95, 13.45, v - 0.22, v + 0.22, yBot, pTop - 0.65, '#e0d6bc');
    uBox(9.68, 13.5, -6.8, 13.55, pTop - 0.65, pTop, '#e0d6bc');
    uBox(9.68, 13.65, -7.0, 13.75, pTop, pTop + 0.35, '#4a4440');

    // Avlu taş zemini (u +13.4..+29.8, v -9.25..+16.03)
    uBox(13.4, 29.8, -9.25, 16.03, yBot, yBase + 0.12, '#d8d4c8');

    // U-revak dış duvarları ve avlu içi kemer sütunları
    // Yan kol v=[-13.07..-9.25] ve v=[+16.03..+19.80], arka kol u=[+29.84..+33.68]
    uBox(13.4, 33.68, -13.07, -12.35, yBot, rTop, '#dfd6be');
    uBox(13.4, 33.68, 19.08, 19.80, yBot, rTop, '#dfd6be');
    uBox(32.95, 33.68, -13.07, 19.80, yBot, rTop, '#dfd6be');
    for (let u = 14.0; u <= 29.5; u += 3.85) {
      uBox(u - 0.2, u + 0.2, -9.75, -9.25, yBot, rTop - 0.55, '#dfd6be');
      uBox(u - 0.2, u + 0.2, 16.03, 16.53, yBot, rTop - 0.55, '#dfd6be');
    }
    for (let v = -9.2; v <= 16.0; v += 4.2) uBox(29.84, 30.34, v - 0.2, v + 0.2, yBot, rTop - 0.55, '#dfd6be');
    uBox(13.4, 33.8, -13.2, -9.15, rTop - 0.55, rTop, '#dfd6be');
    uBox(13.4, 33.8, 15.93, 19.95, rTop - 0.55, rTop, '#dfd6be');
    uBox(29.74, 33.8, -13.2, 19.95, rTop - 0.55, rTop, '#dfd6be');
    uBox(13.4, 34.0, -13.4, -8.95, rTop, rTop + 0.35, '#4a4440');
    uBox(13.4, 34.0, 15.73, 20.15, rTop, rTop + 0.35, '#4a4440');
    uBox(29.54, 34.0, -13.4, 20.15, rTop, rTop + 0.35, '#4a4440');

    // Revak dış duvar çarpışma kutuları (avlu içi açık bırakılır)
    world.addBoxCollider(...at(23.54, -12.71), 10.14, 0.4, -bestA, rTop);
    world.addBoxCollider(...at(23.54, 19.44), 10.14, 0.4, -bestA, rTop);
    world.addBoxCollider(...at(33.31, 3.36), 0.4, 16.44, -bestA, rTop);

    // Sekizgen Şadırvan (u=+22.9, v=+3.38)
    const [sx, sz] = at(22.9, 3.38);
    push(new THREE.CylinderGeometry(1.9, 1.95, 1.15, 8).translate(sx, yBase + 0.58, sz), '#eae6dc');
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * Math.PI * 2 - bestA;
      push(new THREE.CylinderGeometry(0.08, 0.09, 2.3, 8).translate(sx + Math.cos(a) * 1.65, yBase + 2.25, sz + Math.sin(a) * 1.65), '#eae6dc');
    }
    push(new THREE.ConeGeometry(2.55, 1.5, 8).rotateY(Math.PI / 8 - bestA).translate(sx, yBase + 4.1, sz), '#4a4440');
    push(new THREE.CylinderGeometry(0.03, 0.04, 0.75, 6).translate(sx, yBase + 5.2, sz), '#9a814c');
    world.addBoxCollider(sx, sz, 1.95, 1.95, -bestA, yBase + 5.0);
  }

  // 4. Kıble Önü Gül Tarhı & Alçak Siyah Bahçe Çiti
  uBox(-17.7, -16.82, -6.8, 13.5, yBase - 0.1, yBase + 0.42, '#3b5e2e');
  for (let pv = -6.0; pv <= 12.8; pv += 1.2) {
    uBox(-17.55, -17.15, pv - 0.16, pv + 0.16, yBase + 0.42, yBase + 0.58, '#d86c82');
  }
  const addFence = (u0, v0, u1, v1) => {
    const [ax, az] = at(u0, v0), [bx, bz] = at(u1, v1);
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), rot = Math.atan2(dz, dx);
    box(len, 0.045, 0.045, (ax + bx) / 2, yBase + 0.88, (az + bz) / 2, rot, '#202428');
    box(len, 0.045, 0.045, (ax + bx) / 2, yBase + 0.22, (az + bz) / 2, rot, '#202428');
    const n = Math.max(2, Math.round(len / 0.35));
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      box(0.04, 0.95, 0.04, ax + dx * f, yBase + 0.47, az + dz * f, rot, '#202428');
    }
  };
  addFence(-21.2, -8.2, -21.2, 15.0);
  addFence(-21.2, -8.2, -16.8, -8.2);
  addFence(-21.2, 15.0, -16.8, 15.0);

  const [lx, lz] = at(-3.55, qCenterV);
  world.labels.push({ name: '🕌 Yıldız Teknik Üniversitesi Camisi', x: lx, z: lz, y: ridgeY + 2.5 });
  const [tx, tz] = at(-25, qCenterV);
  world.places.push({ name: '🕌 Yıldız Teknik Üniversitesi Camisi', x: tx, z: tz });
  world.places.sort((a, c) => a.name.localeCompare(c.name, 'tr'));

  if (details.length) {
    const m = new THREE.Mesh(mergeGeometries(details), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }
}
