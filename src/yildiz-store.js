// Yemekhane'nin solundaki A101 / YTÜ Yıldız Store / Cups & Clouds binası (OSM 524505348).
// Görsel referans: kullanıcının yüklediği Google Maps Street View fotoğrafı —
// sol yolda 2. kat siyah konsol balkonlu A101 cephesi ve koyu antrasit U-portal girişi,
// sağ ön terasta YTÜ Yıldız Store ("I ♥ YTU") + kepenkli mağaza + Cups & Clouds,
// sol-orta tarafta geniş basamaklı amfi oturma alanları, en solda ve sağ tarafta iniş merdivenleri.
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

export function createYildizStore({ scene, world, data }) {
  const b = data.buildings.find((x) => x.id === 524505348);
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
  const addRail = (u0, v0, u1, v1, y0, y1, hex = '#262a30', stepM = 0.9) => {
    const [ax, az] = at(u0, v0), [bx, bz] = at(u1, v1);
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz), r = Math.atan2(dz, dx);
    const dy = y1 - y0, span = Math.hypot(len, dy), pitch = dy ? Math.atan2(dy, len) : 0;
    box(span, 0.045, 0.045, (ax + bx) / 2, (y0 + y1) / 2 + 0.92, (az + bz) / 2, r, hex, pitch);
    box(span, 0.035, 0.035, (ax + bx) / 2, (y0 + y1) / 2 + 0.48, (az + bz) / 2, r, hex, pitch);
    const n = Math.max(2, Math.round(len / stepM));
    for (let i = 0; i <= n; i++) {
      const f = i / n, py = y0 + dy * f;
      box(0.045, 0.94, 0.045, ax + dx * f, py + 0.47, az + dz * f, r, hex);
    }
  };
  const mkSign = (draw, wPx, hPx, wM, hM, u, v, y, rY, backHex = '#e6e8ea') => {
    const cv = document.createElement('canvas'); cv.width = wPx; cv.height = hPx;
    draw(cv.getContext('2d'), wPx, hPx);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const side = new THREE.MeshLambertMaterial({ color: backHex });
    const face = new THREE.MeshBasicMaterial({ map: tex });
    const [sx, sz] = at(u, v);
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(wM, hM, 0.08).rotateY(-rY).translate(sx, y, sz), [side, side, side, side, face, side]));
  };

  const yBase = b.b;            // ~54.05 m
  const yBot = yBase - 1.3;     // batı ucu alt yol eğimine gömülsün
  const terraceY = yBase + 3.15;// ~57.20 m yüksek ön teras kotu
  const topY = yBase + 9.4;     // ~63.45 m ana çatı kotu

  // 1. Ana Bina Gövdesi (u [-24.6..+24.6], v [-7.1..+7.1]) + Çatı + Çarpışma Kutusu
  uBox(-24.6, 24.6, -7.1, 7.1, yBot, topY - 0.15, '#dcdfe2');
  uBox(-24.6, 24.6, -7.1, 7.1, topY - 0.15, topY, '#4a4f55');
  uBox(-24.65, 24.65, -7.15, -6.95, topY - 0.15, topY + 0.12, '#cfd3d7');
  uBox(-24.65, 24.65, 6.95, 7.15, topY - 0.15, topY + 0.12, '#cfd3d7');
  uBox(-24.65, -24.45, -7.15, 7.15, topY - 0.15, topY + 0.12, '#cfd3d7');
  uBox(24.45, 24.65, -7.15, 7.15, topY - 0.15, topY + 0.12, '#cfd3d7');
  world.addBoxCollider(...at(0, 0), 24.6, 7.1, -bestA, topY);

  // 2. Yol Cephesi (+v, v=7.1): 2. Kat Konsol Balkon Kanadı + A101 U-Portal + Köşe Vitrinler
  {
    // 2. kat koyu konsol balkon (u [-24.7..+3.5])
    uBox(-24.7, 3.5, 7.08, 8.05, yBase + 4.45, yBase + 4.80, '#3b4047');
    uBox(-24.7, 3.5, 7.08, 8.18, topY - 1.15, topY + 0.05, '#343940');
    uBox(-24.5, 3.3, 7.08, 7.22, yBase + 4.80, topY - 1.15, '#242c35');
    for (let u = -24.0; u <= 3.0; u += 3.0) uBox(u - 0.18, u + 0.18, 7.08, 7.30, yBase + 4.80, topY - 1.15, '#c2c6cb');
    addRail(-24.5, 8.0, 3.3, 8.0, yBase + 4.80, yBase + 4.80, '#262a30', 0.9);

    // Zemin kat vitrin pencereleri (u [-21.5..+1.5]) ve yol kenarı alçak korkuluk
    for (const wu of [-20.0, -14.8, -9.6, -4.4, 0.8]) {
      uBox(wu - 1.5, wu + 1.5, 7.08, 7.20, yBase + 0.4, yBase + 3.6, '#2c3138');
      uBox(wu - 1.35, wu + 1.35, 7.12, 7.24, yBase + 0.55, yBase + 3.45, '#485662');
    }
    addRail(-24.0, 8.1, -11.5, 8.1, yBase - 0.2, yBase - 0.2, '#2a2e34', 1.1);

    // A101 koyu antrasit çıkıntılı U-portal çerçeve (u [+3.5..+11.8])
    uBox(3.5, 4.65, 7.08, 7.95, yBot, topY + 0.05, '#2a2e34');
    uBox(10.65, 11.8, 7.08, 7.95, yBot, topY + 0.05, '#2a2e34');
    uBox(3.5, 11.8, 7.08, 7.95, topY - 1.15, topY + 0.05, '#2a2e34');
    uBox(5.2, 10.0, 7.08, 7.22, yBase - 0.2, yBase + 3.5, '#1d242b'); // A101 giriş kapıları
    uBox(7.52, 7.68, 7.08, 7.26, yBase - 0.2, yBase + 3.5, '#3b4148');
    mkSign((c, w, h) => {
      c.fillStyle = '#00a0df'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.strokeRect(10, 10, w - 20, h - 20);
      c.fillStyle = '#ffffff'; c.font = 'bold 88px system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('A101', w / 2, h / 2 + 4);
    }, 256, 220, 1.8, 1.55, 7.65, 7.25, yBase + 5.65, bestA, '#00a0df');

    // Sağ köşe duvar (u [+11.8..+24.6]): alt vitrin, üst sıva pano, köşe servis kapısı
    uBox(14.8, 18.4, 7.08, 7.20, yBase + 0.5, yBase + 3.3, '#2c3138');
    uBox(14.95, 18.25, 7.12, 7.24, yBase + 0.64, yBase + 3.16, '#485662');
    uBox(14.4, 21.8, 7.08, 7.16, yBase + 4.2, yBase + 7.4, '#cfd2d6');
    uBox(22.2, 23.4, 7.08, 7.22, yBase - 0.1, yBase + 2.6, '#2a3138');
  }

  // 3. Arka (-v) & Sol (-u) cephe pencereleri (Yemekhane tarafından sade bitiş)
  for (let u = -20; u <= 20; u += 6.5) {
    uBox(u - 1.4, u + 1.4, -7.18, -7.08, yBase + 0.6, yBase + 3.4, '#45515c');
    uBox(u - 1.4, u + 1.4, -7.18, -7.08, yBase + 5.0, yBase + 7.8, '#45515c');
  }
  for (const vu of [-3.5, 3.5]) uBox(-24.68, -24.58, vu - 1.5, vu + 1.5, yBase + 5.0, yBase + 7.8, '#45515c');

  // 4. Ön Ticari Teras Cephesi (+u, u=24.6, terraceY üstü): Kepenk + YTÜ Yıldız Store + Route 95
  {
    uBox(24.55, 24.75, -7.12, 7.12, terraceY, topY + 0.05, '#f0f2f4');

    // Sol kepenkli mağaza açıklığı (v [+3.0..+6.4])
    uBox(24.70, 24.82, 3.0, 6.4, terraceY, terraceY + 3.95, '#2b3036');
    uBox(24.74, 24.86, 3.15, 6.25, terraceY + 0.05, terraceY + 3.80, '#686c72');
    for (let i = 0; i < 12; i++) {
      const sy = terraceY + 0.25 + i * 0.30;
      uBox(24.82, 24.89, 3.18, 6.22, sy, sy + 0.06, '#4b4f56');
    }

    // Orta: "YTÜ YILDIZ STORE" üst tabela + "I ♥ YTU" mor-slate pano (v [-2.4..+2.4])
    mkSign((c, w, h) => {
      c.fillStyle = '#f0f2f4'; c.fillRect(0, 0, w, h);
      const gx = 92, gy = h / 2;
      c.strokeStyle = '#c49a3c'; c.lineWidth = 4;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        c.beginPath(); c.moveTo(gx + Math.cos(a) * 18, gy + Math.sin(a) * 18); c.lineTo(gx + Math.cos(a) * 34, gy + Math.sin(a) * 34); c.stroke();
      }
      c.beginPath(); c.arc(gx, gy, 14, 0, Math.PI * 2); c.fillStyle = '#c49a3c'; c.fill();
      c.fillStyle = '#1d2228'; c.font = 'bold 54px system-ui, sans-serif'; c.textAlign = 'left'; c.textBaseline = 'middle';
      c.fillText('YTÜ', 142, gy - 2);
      c.fillStyle = '#8b6f2b'; c.font = 'bold 26px system-ui, sans-serif';
      c.fillText('YILDIZ', 268, gy - 14); c.fillText('STORE', 268, gy + 16);
    }, 512, 128, 5.0, 1.35, 24.80, 0, terraceY + 5.05, bestA - Math.PI / 2, '#f0f2f4');

    mkSign((c, w, h) => {
      c.fillStyle = '#6d6986'; c.fillRect(0, 0, w, h);
      c.fillStyle = 'rgba(255,255,255,0.08)'; c.font = 'bold 24px system-ui, sans-serif';
      for (let y = 26; y < h; y += 38) for (let x = 20; x < w; x += 88) c.fillText('YTU', x, y);
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillStyle = '#ffffff'; c.font = 'bold 96px system-ui, sans-serif'; c.fillText('I', w / 2 - 125, h / 2 - 8);
      c.fillStyle = '#d9483b'; c.font = 'bold 96px system-ui, sans-serif'; c.fillText('♥', w / 2 - 48, h / 2 - 4);
      c.fillStyle = '#ffffff'; c.font = 'bold 96px system-ui, sans-serif'; c.fillText('YTU', w / 2 + 88, h / 2 - 8);
      c.font = '600 20px system-ui, sans-serif'; c.fillStyle = 'rgba(255,255,255,0.85)'; c.fillText('#yildizteknik', w / 2, h / 2 + 72);
    }, 512, 310, 4.8, 3.85, 24.80, 0, terraceY + 2.0, bestA - Math.PI / 2, '#6d6986');

    // Sağ: "Route 95" koyu tabela ve kafe girişi (v [-6.5..-2.9])
    mkSign((c, w, h) => {
      c.fillStyle = '#f0f2f4'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#24272c'; c.fillRect(14, 14, w - 28, h - 28);
      c.fillStyle = '#ffffff'; c.font = 'bold 48px system-ui, sans-serif';
      c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ROUTE 95', w / 2, h / 2 + 2);
    }, 420, 108, 3.7, 1.05, 24.80, -4.7, terraceY + 5.05, bestA - Math.PI / 2, '#24272c');
    uBox(24.72, 24.84, -6.2, -3.2, terraceY, terraceY + 3.9, '#22262c');
  }

  // 5. Yüksek Ön Teras, Sol/Orta Tam Genişlik Amfi Oturma Basamakları & Sağ İniş Merdiveni
  {
    const footY = yBase + 0.45; // ön yol zemin kotu (~54.50 m)
    const rise = terraceY - footY;

    // Üst sahanlık terası (u [+24.6..+27.2], v [-7.1..+7.1])
    uBox(24.6, 27.2, -7.1, 7.1, yBot, terraceY, '#e6e8ea');
    uBox(25.0, 26.0, 7.05, 7.16, yBase, yBase + 2.4, '#343b42'); // alt servis kapısı
    const [px, pz] = at(27.4, 7.35);
    push(new THREE.CylinderGeometry(0.035, 0.035, 2.7, 6).translate(px, yBase + 1.35, pz), '#c6352e'); // kırmızı levha direği
    box(0.55, 0.36, 0.05, px, yBase + 2.45, pz, bestA, '#f4f4f2');

    // Sol/orta taraf tamamen geniş aralıklı amfi oturma basamakları (v [-2.0..+7.1], u [+27.2..+32.8], 5 geniş kademe)
    const N_AMFI = 5;
    for (let i = 0; i < N_AMFI; i++) {
      const ua = 27.2 + (5.6 * i) / N_AMFI, ub = 27.2 + (5.6 * (i + 1)) / N_AMFI;
      const sy = terraceY - (rise * (i + 0.5)) / N_AMFI;
      uBox(ua, ub + 0.03, -2.0, 7.1, yBase - 0.5, sy - 0.08, '#c9cccf');
      uBox(ua, ub + 0.03, -2.0, 7.1, sy - 0.08, sy, '#e6e8ea');
    }
    addRail(24.6, 7.05, 27.2, 7.05, terraceY, terraceY, '#262a30', 0.9);
    addRail(27.2, 7.05, 32.8, 7.05, terraceY, footY, '#262a30', 1.0);

    // Sağ taraf: doğrudan iniş merdiveni (v [-7.1..-2.0], u [+27.2..+32.8], 14 normal basamak + yan korkuluk)
    const N_ST = 14;
    for (let i = 0; i < N_ST; i++) {
      const ua = 27.2 + (5.6 * i) / N_ST, ub = 27.2 + (5.6 * (i + 1)) / N_ST;
      const sy = terraceY - (rise * (i + 0.5)) / N_ST;
      uBox(ua, ub + 0.03, -7.1, -2.0, yBase - 0.5, sy, i % 2 ? '#d6d8da' : '#e2e4e6');
    }
    uBox(27.2, 32.8, -7.22, -7.02, yBase - 0.5, terraceY - 0.1, '#cfd2d6');
    addRail(27.2, -7.12, 32.8, -7.12, terraceY, footY, '#2b2f35', 1.2);

    // Teras, sol amfi oturaklar ve sağ merdiven üstünde yürünür zemin
    world.addWalkSurface?.((x, z, rawH) => {
      const dx = x - cx, dz = z - cz;
      const u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
      if (v < -7.2 || v > 7.2 || u < 24.6 || u > 32.9) return null;
      if (u <= 27.2) return terraceY;
      const t = (u - 27.2) / 5.6;
      return Math.max(rawH, terraceY - Math.max(0, Math.min(1, t)) * rise);
    });
  }

  const [lx, lz] = at(0, 0);
  world.labels.push({ name: '🏪 A101 / Yıldız Store', x: lx, z: lz, y: topY + 2.5 });
  const [tx, tz] = at(35, 0);
  world.places.push({ name: '🏪 A101 / Yıldız Store', x: tx, z: tz });
  world.places.sort((a, c) => a.name.localeCompare(c.name, 'tr'));

  if (details.length) {
    const m = new THREE.Mesh(mergeGeometries(details), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }
}
