// Eğitim Fakültesi çevresindeki otoparkların düzeltilmesi:
// Görsel referans: Google Maps uydu ve Eğitim Fakültesi dış cephe fotoğrafları —
// çim içinde bağlantısız kalan otoparkları komşu asfalta bağlayan giriş/çıkış kolları,
// tekerlek stoperleri, yükseltilmiş beton bordür adaları, çit bitkisi (peyzaj),
// bölünmüş yol orta refüjünde kırmızı-kahve kilit taş yaya şeridi, aydınlatma direkleri ve P tabelaları.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { orientedRect } from './top-ortak.js';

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

// İki nokta arasında arazi eğimine yapışık düz asfalt / taş şerit
function drapedStrip(pts, width, heightAt, yuk) {
  const dense = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / 3));
    for (let k = i ? 1 : 0; k <= n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  const pos = [], idx = [], P = [];
  for (let i = 0; i < dense.length; i++) {
    const cur = dense[i], prev = dense[Math.max(0, i - 1)], next = dense[Math.min(dense.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1], d = Math.hypot(dx, dz) || 1;
    dx /= d; dz /= d;
    for (const s of [-1, 1]) {
      const X = cur[0] - dz * s * (width / 2), Z = cur[1] + dx * s * (width / 2);
      pos.push(X, heightAt(X, Z) + yuk, Z);
      P.push([X, Z]);
    }
  }
  const tri = (a, b, c) => {
    const ny = (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]) - (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]);
    if (ny >= 0) idx.push(a, b, c); else idx.push(a, c, b);
  };
  for (let i = 0; i < dense.length - 1; i++) {
    const a = i * 2, b = a + 1, c = a + 2, d2 = a + 3;
    tri(a, b, c); tri(c, b, d2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  const nrm = new Float32Array(pos.length);
  for (let i = 1; i < nrm.length; i += 3) nrm[i] = 1;
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  return g;
}

export function createEgitimOtopark({ scene, world, data }) {
  const heightAt = world.heightAt;

  // 1. Çim içinde kopuk duran otopark giriş-çıkış bağlantıları ve orta refüj yürüyüş yolu
  const asphaltLinks = [
    [[-521, -445], [-509, -457], [-494, -472.2]], // Kuzeybatı otoparkı → kuzey çevre yolu bağlantısı
    [[-571, -334], [-583, -334], [-586, -330.3]], // Batı otoparkı → batı servis yolu bağlantısı
    [[-464, -252], [-469.4, -264.9]],            // Güney eğrisel otopark cebi → ana cadde bağlantısı
  ];
  const aspGeos = asphaltLinks.map((pts) => drapedStrip(pts, 6.2, heightAt, 0.145));
  const aspMat = new THREE.MeshLambertMaterial({ color: 0x575b62, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  for (const ag of aspGeos) {
    const m = new THREE.Mesh(ag, aspMat); m.receiveShadow = true; scene.add(m);
  }

  // Eğitim Fakültesi önü bölünmüş yol orta refüj kırmızı-kahve taş yaya şeridi
  const refuj = drapedStrip([[-506, -482], [-448, -441], [-365, -383]], 1.8, heightAt, 0.16);
  const refMesh = new THREE.Mesh(refuj, new THREE.MeshLambertMaterial({ color: 0x9c6b62, polygonOffset: true, polygonOffsetFactor: -2.2, polygonOffsetUnits: -2.2 }));
  refMesh.receiveShadow = true;
  scene.add(refMesh);

  // 2. 3B otopark donatıları (stoperler, yükseltilmiş bordürler, budanmış çit bitkileri, direkler)
  const geoms = [], signMeshes = [];
  const push = (g, hex) => geoms.push(paint(g, hex));
  const box = (sx, sy, sz, x, y, z, rot, hex) => push(new THREE.BoxGeometry(sx, sy, sz).rotateY(-rot).translate(x, y, z), hex);

  const pMat = (() => {
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
    const c = cv.getContext('2d');
    c.fillStyle = '#19549c'; c.fillRect(0, 0, 128, 128);
    c.strokeStyle = '#ffffff'; c.lineWidth = 8; c.strokeRect(8, 8, 112, 112);
    c.fillStyle = '#ffffff'; c.font = 'bold 84px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('P', 64, 68);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    return [
      new THREE.MeshLambertMaterial({ color: 0x3b4046 }),
      new THREE.MeshLambertMaterial({ color: 0x3b4046 }),
      new THREE.MeshLambertMaterial({ color: 0x3b4046 }),
      new THREE.MeshLambertMaterial({ color: 0x3b4046 }),
      new THREE.MeshBasicMaterial({ map: tex }),
      new THREE.MeshBasicMaterial({ map: tex }),
    ];
  })();

  const addLampAndSign = (x, z, rot, withSign = false) => {
    const y = heightAt(x, z);
    push(new THREE.CylinderGeometry(0.06, 0.08, 4.4, 8).translate(x, y + 2.2, z), '#3b4046');
    push(new THREE.CylinderGeometry(0.16, 0.16, 0.22, 8).translate(x, y + 0.11, z), '#b8b7b0');
    push(new THREE.SphereGeometry(0.24, 8, 6).translate(x, y + 4.5, z), '#fff2c9');
    if (withSign) {
      push(new THREE.CylinderGeometry(0.04, 0.04, 2.3, 6).translate(x + 0.9, y + 1.15, z + 0.5), '#4a5058');
      const sMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.55, 0.05).rotateY(-rot).translate(x + 0.9, y + 2.35, z + 0.5), pMat);
      signMeshes.push(sMesh);
    }
  };

  for (const a of data.areas) {
    if (a.k !== 'parking') continue;
    const cx = a.p.reduce((s, p) => s + p[0], 0) / a.p.length;
    const cz = a.p.reduce((s, p) => s + p[1], 0) / a.p.length;
    if (Math.hypot(cx + 480.8, cz + 370.8) > 130) continue;

    const r = orientedRect(a.p), ca = Math.cos(r.a), sn = Math.sin(r.a);
    const at = (u, v) => [r.x + u * ca - v * sn, r.z + u * sn + v * ca];
    const isNE = Math.hypot(r.x + 414.2, r.z + 407.8) < 18;

    if (isNE) {
      // Eğitim Fakültesi cephesi boyu çit bitkisi + beton bordür + açılı tekerlek stoperleri
      for (let u = -r.L / 2 + 3; u < r.L / 2 - 3; u += 4.2) {
        const [hx, hz] = at(u, -r.W / 2 - 0.65);
        box(3.9, 0.72, 0.85, hx, heightAt(hx, hz) + 0.36, hz, r.a, '#37532c');
      }
      for (let u = -r.L / 2 + 3.6; u < r.L / 2 - 3; u += 2.8) {
        const [sx, sz] = at(u, -r.W / 2 + 1.15);
        box(1.5, 0.14, 0.20, sx, heightAt(sx, sz) + 0.19, sz, r.a + 0.42, '#d5d4cd');
      }
      for (const u of [-r.L / 2 + 4, 0, r.L / 2 - 4]) {
        const [lx, lz] = at(u, -r.W / 2 - 1.3);
        addLampAndSign(lx, lz, r.a, u === 0);
      }
    } else if (r.L > 18) {
      // Batı & Kuzeybatı otoparkları: beton stoperler, bordür başlıkları, P tabelası ve lamba
      for (let u = -r.L / 2 + 2.6; u < r.L / 2 - 2.6; u += 2.6) {
        const [sx, sz] = at(u, -r.W / 2 + 1.2);
        box(1.65, 0.14, 0.22, sx, heightAt(sx, sz) + 0.19, sz, r.a, '#d5d4cd');
        if (r.W > 13) {
          const [sx2, sz2] = at(u, r.W / 2 - 1.2);
          box(1.65, 0.14, 0.22, sx2, heightAt(sx2, sz2) + 0.19, sz2, r.a, '#d5d4cd');
        }
      }
      const [lx, lz] = at(-r.L / 2 + 2.0, -r.W / 2 - 0.9);
      addLampAndSign(lx, lz, r.a, true);
      const [lx2, lz2] = at(r.L / 2 - 2.0, -r.W / 2 - 0.9);
      addLampAndSign(lx2, lz2, r.a, false);
    }
  }

  if (geoms.length) {
    const m = new THREE.Mesh(mergeGeometries(geoms), new THREE.MeshLambertMaterial({ vertexColors: true }));
    m.castShadow = true; m.receiveShadow = true;
    scene.add(m);
  }
  for (const s of signMeshes) scene.add(s);

  // 3. Eğitim Fakültesi kapalı otopark giriş rampası (-421.8,-338.45 → -440.45,-330.7)
  // Basamaklı ham OSM duvarları ve yamaç kesen asfaltı kaldırıp pürüzsüz eğimli istinat duvarı,
  // korkuluklar, yamaçtan temiz ayrılmış rampa tabanı, kapalı otopark kapısı ve bariyer ekler.
  {
    const mx = -421.8, mz = -338.45, px = -440.45, pz = -330.7;
    const ux0 = px - mx, uz0 = pz - mz, rLen = Math.hypot(ux0, uz0); // ~20.2 m
    const ux = ux0 / rLen, uz = uz0 / rLen; // ağzından kapıya
    const vx = -uz, vz = ux;                  // +v kuzey/sağ istinat (-423.5,-342.4)
    const rRot = Math.atan2(uz, ux);
    const rAt = (u, v) => [mx + u * ux + v * vx, mz + u * uz + v * vz];

    // Kapı girişinden servis yoluna pürüzsüz asfalt bağlantı (-412.7,-342.2 → -421.8,-338.45)
    const linkM = new THREE.Mesh(drapedStrip([[-412.7, -342.2], [mx, mz]], 6.4, heightAt, 0.155), aspMat);
    linkM.receiveShadow = true;
    scene.add(linkM);

    const yMouth = heightAt(mx, mz); // ~57.30
    const yEnd = Math.max(yMouth + 0.34, heightAt(...rAt(16, 1.8)) + 0.20); // ~57.76: çim üçgeninin üstünde
    const deckY = (u) => yMouth + 0.16 + ((yEnd - (yMouth + 0.16)) * Math.max(0, Math.min(rLen, u))) / rLen;

    const rg = [];
    const rPush = (g, hex) => rg.push(paint(g, hex));
    const rBox = (sx, sy, sz, x, y, z, rot, hex, pitch = 0) => {
      const g = new THREE.BoxGeometry(sx, sy, sz);
      if (pitch) g.rotateZ(pitch);
      g.rotateY(-rot).translate(x, y, z);
      rPush(g, hex);
    };

    // Katı beton rampa döşemesi + asfalt yüzey + beyaz merkez çizgi + iki yan bordür
    // Not: +v tarafında kuzey şevi (58.78) duvar içinde yükseltilmiş bitki/bordür seddiyle örtülür
    const segs = 10;
    for (let i = 0; i < segs; i++) {
      const u0 = (i / segs) * rLen, u1 = ((i + 1) / segs) * rLen, uc = (u0 + u1) / 2, seg = u1 - u0;
      const y0 = deckY(u0), y1 = deckY(u1), ym = (y0 + y1) / 2, dp = Math.atan2(y1 - y0, seg);
      const [ax, az] = rAt(uc, 0);
      rBox(seg + 0.08, 1.8, 7.8, ax, ym - 0.90, az, rRot, '#a6a59e', dp);     // alt beton temel bloğu
      rBox(seg + 0.08, 0.06, 6.2, ax, ym + 0.02, az, rRot, '#52565d', dp);    // pürüzsüz asfalt yol
      if (i % 2 === 0) rBox(seg * 0.6, 0.07, 0.14, ax, ym + 0.03, az, rRot, '#f2f2ec', dp); // orta kesik çizgi
      for (const sd of [-1, 1]) {
        const [bx, bz] = rAt(uc, sd * 3.45);
        rBox(seg + 0.08, 0.24, 0.65, bx, ym + 0.12, bz, rRot, '#c8c7bf', dp); // yan beton bordür
      }
    }

    // Kuzey (+v) şev geçişini doğal örten yükseltilmiş kademe duvarı ve yeşil peyzaj bandı
    for (let i = 0; i < segs; i++) {
      const u0 = (i / segs) * rLen, u1 = ((i + 1) / segs) * rLen, uc = (u0 + u1) / 2, seg = u1 - u0;
      const [hx, hz] = rAt(uc, 3.85);
      const hy = Math.max(deckY(uc) + 0.45, heightAt(hx, hz) + 0.25);
      rBox(seg + 0.08, 1.6, 1.1, hx, hy - 0.80, hz, rRot, '#37532c'); // kırpılmış çit bitkisi şeridi
    }

    // İki yan pürüzsüz eğimli beton istinat duvarı + üst kaplama + siyah çelik korkuluk
    // Duvar üstü u=0'da yMouth+0.90 m'den u=rLen'de yMouth+3.10 m'ye (60.40 m, Eğitim platformuyla uyumlu) kesintisiz yükselir
    const wallTop0 = yMouth + 0.90, wallTop1 = yMouth + 3.10;
    const makeSlopedPrism = (vCenter, thick, yTopA, yTopB, yBot, hex) => {
      const [ax, az] = rAt(0, vCenter), [bx, bz] = rAt(rLen + 0.2, vCenter);
      const hw = thick / 2, ox = vx * hw, oz = vz * hw;
      const v0 = [ax - ox, yBot, az - oz], v1 = [ax + ox, yBot, az + oz];
      const v2 = [ax + ox, yTopA, az + oz], v3 = [ax - ox, yTopA, az - oz];
      const v4 = [bx - ox, yBot, bz - oz], v5 = [bx + ox, yBot, bz + oz];
      const v6 = [bx + ox, yTopB, bz + oz], v7 = [bx - ox, yTopB, bz - oz];
      const pos = [], c = C(hex), cols = [];
      const quad = (a, b, c3, d) => {
        pos.push(...a, ...b, ...c3, ...a, ...c3, ...d);
        for (let k = 0; k < 6; k++) cols.push(c.r, c.g, c.b);
      };
      quad(v0, v1, v2, v3); quad(v5, v4, v7, v6); // ön ve arka uç
      quad(v1, v5, v6, v2); quad(v4, v0, v3, v7); // sağ ve sol yüz
      quad(v3, v2, v6, v7); quad(v4, v5, v1, v0); // üst ve alt
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
      g.computeVertexNormals();
      rg.push(g);
    };

    const wallPitch = Math.atan2(wallTop1 - wallTop0, rLen);
    for (const sd of [-1, 1]) {
      const vc = sd * 4.35;
      makeSlopedPrism(vc, 0.44, wallTop0, wallTop1, yMouth - 2.0, '#b5b4ae');        // ana eğimli istinat duvarı
      makeSlopedPrism(vc, 0.56, wallTop0 + 0.14, wallTop1 + 0.14, wallTop0 - 0.08, '#d4d3cc'); // üst harpuşta
      // Üst korkuluk yatay demiri + dikmeler
      const [mxW, mzW] = rAt(rLen / 2, vc);
      rBox(rLen + 0.2, 0.06, 0.06, mxW, (wallTop0 + wallTop1) / 2 + 0.92, mzW, rRot, '#343940', wallPitch);
      rBox(rLen + 0.2, 0.04, 0.04, mxW, (wallTop0 + wallTop1) / 2 + 0.52, mzW, rRot, '#343940', wallPitch);
      for (let u = 0.3; u <= rLen; u += 2.2) {
        const [pxW, pzW] = rAt(u, vc);
        const yt = wallTop0 + ((wallTop1 - wallTop0) * u) / rLen;
        rBox(0.06, 0.92, 0.06, pxW, yt + 0.50, pzW, rRot, '#343940');
      }
      world.addBoxCollider(...rAt(rLen / 2, vc), rLen / 2, 0.35, rRot, wallTop1 + 0.8);
    }

    // Kapalı Otopark Giriş Portalı + Seksiyonel Garaj Kapısı + Bariyer + Tabela (u = rLen)
    const pFloor = deckY(rLen), pTop = wallTop1 + 0.35;
    const [gx, gz] = rAt(rLen + 0.2, 0);
    // Üst beton lento + yan ayaklar
    rBox(0.95, 1.35, 9.2, gx, pTop - 0.55, gz, rRot, '#bebdb6');
    rBox(1.15, 0.24, 9.4, gx, pTop + 0.14, gz, rRot, '#d6d5ce');
    for (const sd of [-1, 1]) {
      const [jx, jz] = rAt(rLen - 0.1, sd * 3.45);
      rBox(0.95, pTop - pFloor + 1.0, 0.95, jx, (pFloor + pTop) / 2 - 0.5, jz, rRot, '#b8b7b0');
      rBox(1.0, 1.6, 0.25, jx + ux * 0.4, pFloor + 0.85, jz + uz * 0.4, rRot, '#e0b028'); // sarı ikaz bandı
    }
    // Koyu antrasit yatay bölmeli seksiyonel garaj kapısı (kapalı)
    rBox(0.28, 3.0, 6.2, gx - ux * 0.25, pFloor + 1.45, gz - uz * 0.25, rRot, '#22262b');
    for (let dy = 0.4; dy <= 2.6; dy += 0.55) {
      rBox(0.32, 0.05, 6.2, gx - ux * 0.25, pFloor + dy, gz - uz * 0.25, rRot, '#383d45');
    }
    // Sağ/sol portal lambaları + sol bariyer kolu
    for (const sd of [-1, 1]) {
      const [lx, lz] = rAt(rLen - 0.5, sd * 3.3);
      rPush(new THREE.SphereGeometry(0.18, 8, 6).translate(lx, pFloor + 3.0, lz), '#fff2c2');
    }
    const [bxP, bzP] = rAt(rLen - 3.6, -2.95), byP = deckY(rLen - 3.6);
    rBox(0.32, 1.05, 0.32, bxP, byP + 0.52, bzP, rRot, '#d97a26'); // bariyer motor kutusu
    rBox(0.08, 0.10, 3.2, bxP + vx * 1.6, byP + 0.92, bzP + vz * 1.6, rRot, '#e8e8e4'); // bariyer kolu
    rBox(0.10, 0.11, 1.4, bxP + vx * 1.6, byP + 0.92, bzP + vz * 1.6, rRot, '#d42c2c');
    world.addBoxCollider(gx, gz, 0.7, 4.4, rRot, pTop + 0.3);

    // "P  EĞİTİM FAKÜLTESİ · KAPALI OTOPARK" portal tabelası (ağza dönük)
    const cv = document.createElement('canvas'); cv.width = 768; cv.height = 128;
    const cc = cv.getContext('2d');
    cc.fillStyle = '#1b2638'; cc.fillRect(0, 0, 768, 128);
    cc.fillStyle = '#19549c'; cc.fillRect(14, 14, 100, 100);
    cc.fillStyle = '#ffffff'; cc.font = 'bold 74px system-ui, sans-serif'; cc.textAlign = 'center'; cc.textBaseline = 'middle';
    cc.fillText('P', 64, 68);
    cc.font = 'bold 34px system-ui, sans-serif';
    cc.fillText('EĞİTİM FAKÜLTESİ · KAPALI OTOPARK', 442, 66);
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
    const signM = new THREE.Mesh(
      new THREE.BoxGeometry(0.10, 0.82, 5.2).rotateY(-rRot).translate(gx - ux * 0.52, pTop - 0.55, gz - uz * 0.52),
      [
        new THREE.MeshBasicMaterial({ map: tex }),
        new THREE.MeshBasicMaterial({ map: tex }),
        new THREE.MeshLambertMaterial({ color: 0x262b32 }),
        new THREE.MeshLambertMaterial({ color: 0x262b32 }),
        new THREE.MeshLambertMaterial({ color: 0x262b32 }),
        new THREE.MeshLambertMaterial({ color: 0x262b32 }),
      ]
    );
    scene.add(signM);

    const rMesh = new THREE.Mesh(mergeGeometries(rg), new THREE.MeshLambertMaterial({ vertexColors: true }));
    rMesh.castShadow = true; rMesh.receiveShadow = true;
    scene.add(rMesh);
  }
}
