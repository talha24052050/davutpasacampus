// YTÜ Davutpaşa Kız Öğrenci Yurtları çevresi (İstanbul Kız Liseliler + Çağdaş Yaşam Yurdu):
// Görsel referans: Google Maps Street View (Ağustos 2025) —
// yeşil çim sınırı boyunca doğrudan toprağa ankrajlı, beton kaidesiz, ~1,25 m yüksekliğinde
// siyah/koyu antrasit ferforje dikey korkuluk çit (#1e2126), yürüme yollarında kapılı giriş dikmeleri
// ve yurt önü çim alanda sekizgen ahşap çardak (kamelya).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pointInPoly } from './world.js';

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

function pointToSegDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return Math.hypot(px - ax - t * dx, pz - az - t * dz);
}

export function createYurtCiti({ scene, world, data }) {
  // İki yurt bloğunu kapsayan 26 noktalı ada poligonu (-345.3, -280.3 çevresi)
  const polyArea = data.areas.find((a) => {
    if (a.k !== 'grass' || a.p.length < 18) return false;
    const cx = a.p.reduce((s, p) => s + p[0], 0) / a.p.length;
    const cz = a.p.reduce((s, p) => s + p[1], 0) / a.p.length;
    return Math.hypot(cx + 345.3, cz + 280.3) < 12;
  });
  if (!polyArea) return;

  const heightAt = world.heightAt;
  const P = polyArea.p;
  const localRoads = data.roads.filter((r) => r.p.some(([x, z]) => Math.hypot(x + 345, z + 280) < 120));
  const nearRoad = (x, z, clearance = 2.6) => {
    for (const r of localRoads) {
      const lim = r.w / 2 + clearance;
      for (let i = 0; i < r.p.length - 1; i++) {
        if (pointToSegDist(x, z, r.p[i][0], r.p[i][1], r.p[i + 1][0], r.p[i + 1][1]) < lim) return true;
      }
    }
    return false;
  };

  const geoms = [];
  const push = (g, hex) => geoms.push(paint(g, hex));
  const box = (sx, sy, sz, x, y, z, rot, hex) => push(new THREE.BoxGeometry(sx, sy, sz).rotateY(-rot).translate(x, y, z), hex);

  const CIT_H = 1.22;
  const ANTRASIT = '#1e2126';
  const KAPI_DIKME = '#282c33';

  // Çevreyi ~2.8 m'lik panollara böl; yol geçişlerini açık kapı bırak
  const panels = [];
  for (let i = 0; i < P.length; i++) {
    const [ax, az] = P[i], [bx, bz] = P[(i + 1) % P.length];
    const edgeLen = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.round(edgeLen / 2.65));
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 1) / n;
      const sx = ax + (bx - ax) * t0, sz = az + (bz - az) * t0;
      const ex = ax + (bx - ax) * t1, ez = az + (bz - az) * t1;
      const mx = (sx + ex) / 2, mz = (sz + ez) / 2;
      const len = Math.hypot(ex - sx, ez - sz);
      if (len < 0.25) continue;
      const open = nearRoad(mx, mz, 2.2) || nearRoad(sx, sz, 1.8) || nearRoad(ex, ez, 1.8);
      panels.push({ sx, sz, ex, ez, mx, mz, len, rot: Math.atan2(ez - sz, ex - sx), open });
    }
  }

  let firstGate = null;
  for (let i = 0; i < panels.length; i++) {
    const p = panels[i];
    const prevOpen = panels[(i - 1 + panels.length) % panels.length].open;
    const nextOpen = panels[(i + 1) % panels.length].open;

    if (p.open) {
      // Kapı eşiği yanına daha kalın kapı dikmesi koy
      if (!prevOpen) {
        const y0 = heightAt(p.sx, p.sz);
        box(0.14, 1.68, 0.14, p.sx, y0 + 0.84, p.sz, p.rot, KAPI_DIKME);
        box(0.20, 0.08, 0.20, p.sx, y0 + 1.70, p.sz, p.rot, '#3d434d');
        if (!firstGate) firstGate = { x: p.sx, z: p.sz, rot: p.rot };
      }
      if (!nextOpen) {
        const y1 = heightAt(p.ex, p.ez);
        box(0.14, 1.68, 0.14, p.ex, y1 + 0.84, p.ez, p.rot, KAPI_DIKME);
        box(0.20, 0.08, 0.20, p.ex, y1 + 1.70, p.ez, p.rot, '#3d434d');
      }
      continue;
    }

    const ys = heightAt(p.sx, p.sz), ye = heightAt(p.ex, p.ez), ym = (ys + ye) / 2;
    const pitch = Math.atan2(ye - ys, p.len);

    // Dikey ana kare direk (panel başı)
    box(0.08, CIT_H + 0.18, 0.08, p.sx, ys + (CIT_H + 0.18) / 2 - 0.1, p.sz, p.rot, ANTRASIT);

    // Üst ve alt yatay demir kuşaklar (arazi eğimine paralel)
    for (const ry of [0.22, CIT_H - 0.12]) {
      const g = new THREE.BoxGeometry(p.len + 0.04, 0.045, 0.045)
        .rotateZ(pitch)
        .rotateY(-p.rot)
        .translate(p.mx, ym + ry, p.mz);
      push(g, ANTRASIT);
    }

    // Dikey ince ferforje parmaklıklar (her ~28 cm)
    const bars = Math.max(3, Math.floor(p.len / 0.28));
    for (let b = 1; b < bars; b++) {
      const t = b / bars;
      const bx = p.sx + (p.ex - p.sx) * t, bz = p.sz + (p.ez - p.sz) * t;
      const by = ys + (ye - ys) * t;
      box(0.028, CIT_H + 0.06, 0.028, bx, by + CIT_H / 2, bz, p.rot, ANTRASIT);
    }

    // Çit bölmesi çarpışma kutusu (kapılar yürüyüşe açık kalır)
    world.addBoxCollider(p.mx, p.mz, p.len / 2, 0.2, p.rot, ym + CIT_H);
  }

  // Giriş kapısı tabelası ("KIZ ÖĞRENCİ YURDU")
  if (firstGate) {
    const cv = document.createElement('canvas'); cv.width = 384; cv.height = 96;
    const c = cv.getContext('2d');
    c.fillStyle = '#1b2436'; c.fillRect(0, 0, 384, 96);
    c.strokeStyle = '#d4a644'; c.lineWidth = 6; c.strokeRect(4, 4, 376, 88);
    c.fillStyle = '#ffffff'; c.font = 'bold 28px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('KIZ ÖĞRENCİ YURTLARI', 192, 49);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const gy = heightAt(firstGate.x, firstGate.z);
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(1.1, 0.34, 0.05).rotateY(-firstGate.rot).translate(firstGate.x, gy + 1.45, firstGate.z),
      [
        new THREE.MeshLambertMaterial({ color: 0x22262d }),
        new THREE.MeshLambertMaterial({ color: 0x22262d }),
        new THREE.MeshLambertMaterial({ color: 0x22262d }),
        new THREE.MeshLambertMaterial({ color: 0x22262d }),
        new THREE.MeshBasicMaterial({ map: tex }),
        new THREE.MeshBasicMaterial({ map: tex }),
      ]
    );
    scene.add(sign);
  }

  // Google Maps Street View referansındaki sekizgen ahşap çardak (bina ve yollardan uzak boş çim alan)
  const kamelyaAday = [[-334, -275], [-348, -320], [-365, -245], [-318, -318]];
  const kz = kamelyaAday.find(([x, z]) => pointInPoly(x, z, P) && !world.isBlocked(x, z, 2.8) && !nearRoad(x, z, 4.5));
  if (kz) {
    const [kx, kz0] = kz, ky = heightAt(kx, kz0);
    push(new THREE.CylinderGeometry(2.6, 2.7, 0.14, 8).translate(kx, ky + 0.07, kz0), '#b7b4ac'); // sekizgen beton taban
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const px = kx + Math.cos(a) * 2.15, pz = kz0 + Math.sin(a) * 2.15;
      push(new THREE.BoxGeometry(0.14, 2.4, 0.14).translate(px, ky + 1.2, pz), '#735032');
      if (i % 2 === 0) {
        const ba = a + Math.PI / 8;
        box(1.5, 0.08, 0.45, kx + Math.cos(ba) * 1.9, ky + 0.52, kz0 + Math.sin(ba) * 1.9, -ba + Math.PI / 2, '#8b623f');
      }
    }
    push(new THREE.ConeGeometry(3.0, 1.35, 8).translate(kx, ky + 3.05, kz0), '#4e3a30');
    world.addBoxCollider(kx, kz0, 2.0, 2.0, 0, ky + 3.7);
  }

  if (geoms.length) {
    const mesh = new THREE.Mesh(mergeGeometries(geoms), new THREE.MeshLambertMaterial({ vertexColors: true }));
    mesh.castShadow = true; mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
