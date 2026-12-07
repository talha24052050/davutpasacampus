// YTÜ Davutpaşa Yıldız Teknik Store yanındaki Ring Durağı / Otobüs Terminali:
// Görsel referans: Google Maps uydu + Ağustos 2025 Street View —
// 3 paralel otobüs/araç şeridi üzerinde tek parça net asfalt alan ve batı yol bağlantısı,
// 2 adet ~65 m güneş panelli (fotovoltaik) çelik sundurma kanopisi, sarı-siyah bordürlü beton adalar,
// güney açık Ring/İETT peronu, yüksek projektör direği, kırmızı İETT/Ring direği, budanmış çit bitkisi,
// yeşil sarmaşıklı beyaz büfe ve turuncu-beyaz trafik dubaları.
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

// Yerel (u, v) dikdörtgenini arazi ızgarasına uygun alt bölünmüş ağ olarak yere serer
function drapedRectUV(at, heightAt, u0, u1, v0, v1, stepU, stepV, yuk, hex, polyOffset) {
  const nu = Math.max(2, Math.ceil((u1 - u0) / stepU));
  const nv = Math.max(2, Math.ceil((v1 - v0) / stepV));
  const pos = [], idx = [], P = [];
  for (let iu = 0; iu <= nu; iu++) {
    const u = u0 + ((u1 - u0) * iu) / nu;
    for (let iv = 0; iv <= nv; iv++) {
      const v = v0 + ((v1 - v0) * iv) / nv;
      const [x, z] = at(u, v);
      pos.push(x, heightAt(x, z) + yuk, z);
      P.push([x, z]);
    }
  }
  const tri = (a, b, c) => {
    const ny = (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]) - (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]);
    if (ny >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  for (let iu = 0; iu < nu; iu++) {
    for (let iv = 0; iv < nv; iv++) {
      const a = iu * (nv + 1) + iv, b = a + 1, c = a + nv + 1, d = c + 1;
      tri(a, b, c); tri(c, b, d);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  const m = new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({ color: hex, polygonOffset: true, polygonOffsetFactor: polyOffset, polygonOffsetUnits: polyOffset })
  );
  m.receiveShadow = true;
  return m;
}

export function createRingTerminali({ scene, world }) {
  const heightAt = world.heightAt;

  // Terminal koordinat sistemi: kuzey hat [98.3, -44.6] -> [178.5, -11.7]
  const ox = 98.3, oz = -44.6;
  const rot = Math.atan2(-11.7 - oz, 178.5 - ox); // ~22.3° (0.3892 rad)
  const ca = Math.cos(rot), sn = Math.sin(rot);
  const at = (u, v) => [ox + u * ca - v * sn, oz + u * sn + v * ca];

  // ---------- 1. Tek parça net asfalt apron + batı yol bağlantı ağzı + şerit çizgileri ----------
  scene.add(drapedRectUV(at, heightAt, -4, 88, -2.5, 31.2, 4, 4, 0.145, 0x585c63, -1.9));

  // Batıda Yıldız Teknik Store önündeki ana caddeye bağlantı ağzı
  {
    const pos = [], idx = [], P = [];
    const nu = 10, nv = 6;
    for (let i = 0; i <= nu; i++) {
      const f = i / nu;
      const cx0 = 76 + f * 18, cz0 = -66 + f * 38;
      for (let j = 0; j <= nv; j++) {
        const s = (j / nv - 0.5) * 14;
        const x = cx0 + s * ca, z = cz0 + s * sn;
        pos.push(x, heightAt(x, z) + 0.145, z);
        P.push([x, z]);
      }
    }
    const tri = (a, b, c) => {
      const ny = (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]) - (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]);
      if (ny >= 0) idx.push(a, b, c); else idx.push(a, c, b);
    };
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1;
      tri(a, b, c); tri(c, b, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    const nrm = new Float32Array(pos.length); for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
    g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
    const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color: 0x585c63, polygonOffset: true, polygonOffsetFactor: -1.9, polygonOffsetUnits: -1.9 }));
    m.receiveShadow = true;
    scene.add(m);
  }
  // Yıldız Store önü beyaz asfalt şerit bağlantı temizliği
  // Güney açık peron beyaz asfalt şeritleri + park cep çizgileri
  for (const v of [20.7, 28.0]) {
    scene.add(drapedRectUV(at, heightAt, 6, 79, v - 0.09, v + 0.09, 4, 0.2, 0.165, 0xf2f2ec, -2.8));
  }
  for (let u = 8; u <= 72; u += 3.2) {
    scene.add(drapedRectUV(at, heightAt, u - 0.06, u + 0.06, -1.6, 2.2, 0.2, 2, 0.165, 0xf0f0ea, -2.8));
  }

  // ---------- 2. Yükseltilmiş beton adalar, güneş panelli 2 kanopi, peron, büfe, dubalar ----------
  const geoms = [];
  const push = (g, hex) => geoms.push(paint(g, hex));
  const box = (sx, sy, sz, x, y, z, rY, hex, tiltX = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (tiltX) g.rotateX(tiltX);
    g.rotateY(-rY).translate(x, y, z);
    push(g, hex);
  };
  const boxUV = (u, v, sx, sy, sz, dy, hex, tiltX = 0) => {
    const [x, z] = at(u, v);
    box(sx, sy, sz, x, heightAt(x, z) + dy, z, rot, hex, tiltX);
  };

  // İki yükseltilmiş orta ada (v=6.4 ve v=18.9) + güney yolcu peronu (v=29.8)
  const addCurbIsland = (u0, u1, vc, w, curbH) => {
    for (let u = u0; u < u1; u += 4.0) {
      const seg = Math.min(4.0, u1 - u), uc = u + seg / 2;
      boxUV(uc, vc, seg + 0.05, curbH, w, curbH / 2 + 0.08, '#b8bab8');
      // Ön-arka kenarlarda dönüşümlü sarı (#e0b028) ve koyu antrasit (#32353a) bordür blokları
      const col = Math.floor((u - u0) / 4) % 2 === 0 ? '#e0b028' : '#32353a';
      boxUV(uc, vc - w / 2 - 0.08, seg, curbH + 0.02, 0.18, curbH / 2 + 0.09, col);
      boxUV(uc, vc + w / 2 + 0.08, seg, curbH + 0.02, 0.18, curbH / 2 + 0.09, col);
    }
    const [mx, mz] = at((u0 + u1) / 2, vc);
    world.addBoxCollider(mx, mz, (u1 - u0) / 2, w / 2 + 0.1, rot, heightAt(mx, mz) + 0.6);
  };
  addCurbIsland(7, 76, 6.4, 1.8, 0.20);
  addCurbIsland(7, 76, 18.9, 1.9, 0.20);
  addCurbIsland(5, 79, 29.8, 2.8, 0.22);

  // Kuzey ve orta şeritler üstünde ~66 m uzunluğunda 2 güneş panelli çelik kanopi
  const addSolarCanopy = (u0, u1, vNorth, vSouth, withChargers, singleIslandV = null) => {
    const vc = (vNorth + vSouth) / 2, spanW = vSouth - vNorth;
    const hN = 3.75, hS = 3.05; // güneye ~10° eğimli çatı
    const slope = Math.atan2(hN - hS, spanW);

    for (let u = u0; u <= u1; u += 7.2) {
      const postVs = singleIslandV !== null ? [singleIslandV] : [vNorth + 0.55, vSouth - 0.55];
      for (const vp of postVs) {
        const colH = singleIslandV !== null ? hS + 0.1 : vp < vc ? hN : hS;
        boxUV(u, vp, 0.28, colH, 0.28, colH / 2 + 0.1, '#7a8086');
        boxUV(u, vp, 0.52, 0.28, 0.52, 0.22, '#9fa3a6'); // beton ankraj pabucu
      }
      // Enine çelik konsol/makas kiriş
      boxUV(u, vc, 0.24, 0.28, spanW + 0.5, (hN + hS) / 2, '#697078', slope);
      if (withChargers && u > u0 + 4 && u < u1 - 4 && Math.round((u - u0) / 7.2) % 2 === 1) {
        // Küçük şarj istasyonu / elektrik panosu kutusu
        boxUV(u + 1.1, vSouth - 0.55, 0.42, 1.35, 0.34, 0.85, '#dde1e5');
        boxUV(u + 1.1, vSouth - 0.55, 0.44, 0.22, 0.36, 1.35, '#2f8256');
      }
    }
    // Boyuna aşıklar + koyu fotovoltaik güneş paneli dizileri (her 3,3 m'de gümüş çerçeve derzi)
    for (let u = u0 - 0.8; u < u1 + 0.8; u += 3.3) {
      const seg = Math.min(3.3, u1 + 0.8 - u), uc = u + seg / 2;
      boxUV(uc, vc, seg - 0.08, 0.10, spanW + 0.8, (hN + hS) / 2 + 0.14, '#2a3542', slope);
      boxUV(u, vc, 0.08, 0.12, spanW + 0.85, (hN + hS) / 2 + 0.15, '#8c949d', slope);
    }
  };
  addSolarCanopy(9, 75, -1.1, 6.4, true);          // Kuzey araç & minibüs solar kanopisi
  addSolarCanopy(9, 75, 11.4, 18.9, false, 18.6);  // Orta şerit tek ayak konsol Ring solar kanopisi (şerit tamamen açık)

  // Orta adada yüksek projektör direği (Google Maps Street View referansı)
  {
    const [fx, fz] = at(42, 18.9), fy = heightAt(fx, fz);
    push(new THREE.CylinderGeometry(0.11, 0.16, 9.6, 10).translate(fx, fy + 4.8, fz), '#7d8285');
    boxUV(42, 18.9, 2.2, 0.16, 0.18, 9.55, '#686e73');
    for (const du of [-0.8, 0.8]) boxUV(42 + du, 18.9, 0.45, 0.26, 0.55, 9.7, '#eef3f7');
  }

  // Güney peron arkası budanmış koyu yeşil çit bitkisi, çöp kutuları ve banklar
  for (let u = 6; u < 78; u += 3.8) {
    if (Math.abs(u - 25.7) < 3.6) continue; // Ring durağı kulübe arkası açık kalsın
    boxUV(u + 1.8, 31.35, 3.65, 0.82, 0.72, 0.45, '#364f2c');
  }
  for (const bu of [17, 36, 55]) {
    boxUV(bu, 30.2, 2.0, 0.46, 0.48, 0.42, '#8a5a33');
    boxUV(bu + 1.6, 30.3, 0.44, 0.82, 0.44, 0.60, '#2c5a37');
  }

  // Kırmızı İETT / Ring durağı dikey tabelası
  {
    boxUV(31.5, 29.0, 0.12, 3.2, 0.12, 1.75, '#c23b2b');
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192;
    const c = cv.getContext('2d');
    c.fillStyle = '#c23b2b'; c.fillRect(0, 0, 256, 192);
    c.fillStyle = '#ffffff'; c.fillRect(10, 10, 236, 172);
    c.fillStyle = '#c23b2b'; c.font = 'bold 46px system-ui, sans-serif'; c.textAlign = 'center';
    c.fillText('İETT / RİNG', 128, 72);
    c.fillStyle = '#1d2432'; c.font = 'bold 34px system-ui, sans-serif';
    c.fillText('41AT · YTÜ', 128, 128);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const [sx, sz] = at(31.5, 29.0);
    const sm = new THREE.Mesh(
      new THREE.BoxGeometry(0.95, 0.68, 0.07).rotateY(-rot).translate(sx, heightAt(sx, sz) + 3.2, sz),
      [
        new THREE.MeshLambertMaterial({ color: 0xc23b2b }),
        new THREE.MeshLambertMaterial({ color: 0xc23b2b }),
        new THREE.MeshLambertMaterial({ color: 0xc23b2b }),
        new THREE.MeshLambertMaterial({ color: 0xc23b2b }),
        new THREE.MeshBasicMaterial({ map: tex }),
        new THREE.MeshBasicMaterial({ map: tex }),
      ]
    );
    scene.add(sm);
  }

  // Doğu kavşak adası kırmızı yapraklı çalılar (Photinia) + batıda yeşil sarmaşıklı beyaz büfe & turuncu dubalar
  for (let u = 80; u <= 86; u += 2.6) {
    boxUV(u, 22.5, 1.4, 0.72, 1.4, 0.36, '#4b6334');
    boxUV(u, 22.5, 1.1, 0.45, 1.1, 0.75, '#8f4435');
  }
  // Yıldız Store tarafındaki beyaz çerçeveli yeşil sarmaşıklı kulübe (u=1.5, v=16.5)
  {
    const uK = 1.5, vK = 15.2;
    boxUV(uK, vK, 3.2, 2.55, 2.4, 1.4, '#eaecef');
    boxUV(uK, vK, 2.95, 2.15, 2.46, 1.35, '#28462a'); // yapay çit/sarmaşık kaplama
    boxUV(uK, vK, 3.26, 2.15, 2.15, 1.35, '#28462a');
    boxUV(uK, vK, 3.55, 0.22, 2.75, 2.75, '#dce0e4'); // beyaz çatı alnı
    const [kx, kz] = at(uK, vK);
    world.addBoxCollider(kx, kz, 1.75, 1.35, rot, heightAt(kx, kz) + 2.9);
  }
  // Batı giriş kenarında turuncu-beyaz reflektörlü plastik dubalar
  for (let v = 1.5; v <= 27.5; v += 3.2) {
    if (v > 9 && v < 19) continue; // orta geçit açık
    const [dx, dz] = at(-3.2, v), dy = heightAt(dx, dz);
    push(new THREE.CylinderGeometry(0.11, 0.13, 0.78, 8).translate(dx, dy + 0.50, dz), '#d95d24');
    push(new THREE.CylinderGeometry(0.116, 0.116, 0.16, 8).translate(dx, dy + 0.68, dz), '#f2f2ee');
  }

  const m = new THREE.Mesh(mergeGeometries(geoms), new THREE.MeshLambertMaterial({ vertexColors: true }));
  m.castShadow = true;
  m.receiveShadow = true;
  scene.add(m);
}
