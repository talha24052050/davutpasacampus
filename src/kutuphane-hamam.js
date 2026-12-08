// Merkez Kütüphanesi (OSM 1389339349 — Google Maps: YTÜ Yeni Kütüphane / C BLOK)
// ve Tarihi Hamam (OSM 624676667) önü aşağı inen merdiven / çukur teras alanları.
// Görsel referans: Google Maps uydu, Ağustos 2025 Street View ve yer fotoğrafları.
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

export function createKutuphaneHamam({ scene, world, data }) {
  const details = [];
  const winBoxes = [];
  const push = (g, hex) => details.push(paint(g, hex));
  const box = (sx, sy, sz, x, y, z, rot, hex, pitch = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz);
    if (pitch) g.rotateZ(pitch);
    g.rotateY(-rot).translate(x, y, z);
    push(g, hex);
  };
  const winBox = (sx, sy, sz, x, y, z, rot, hex, fh = 4.2, bay = 2.8, st = 5, baseH = 0) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).rotateY(-rot).translate(x, y, z);
    const ng = g.index ? g.toNonIndexed() : g;
    ng.deleteAttribute('uv');
    const c = C(hex), nrm = ng.attributes.normal, cnt = nrm.count;
    const cols = new Float32Array(cnt * 3), base = new Float32Array(cnt).fill(baseH), fac = new Float32Array(cnt * 4);
    for (let i = 0; i < cnt; i++) {
      const ny = nrm.getY(i);
      const col = ny > 0.5 ? C('#d2d5d8') : c;
      cols[i * 3] = col.r; cols[i * 3 + 1] = col.g; cols[i * 3 + 2] = col.b;
      fac[i * 4] = fh; fac[i * 4 + 1] = bay; fac[i * 4 + 2] = st; fac[i * 4 + 3] = sy;
    }
    ng.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    ng.setAttribute('aBase', new THREE.BufferAttribute(base, 1));
    ng.setAttribute('aFac', new THREE.BufferAttribute(fac, 4));
    winBoxes.push(ng);
  };

  // ============================================================================
  // A. MERKEZ KÜTÜPHANESİ (1389339349 — L-biçimli C BLOK, batık avlu, merdivenler)
  // ============================================================================
  const lib = data.buildings.find((b) => b.id === 1389339349);
  if (lib) {
    let bestA = 0, bestL = 0;
    for (let i = 0; i < lib.p.length; i++) {
      const p0 = lib.p[i], p1 = lib.p[(i + 1) % lib.p.length], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (l > bestL) { bestL = l; bestA = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); }
    }
    const cx = lib.p.reduce((s, p) => s + p[0], 0) / lib.p.length;
    const cz = lib.p.reduce((s, p) => s + p[1], 0) / lib.p.length;
    const ca = Math.cos(bestA), sa = Math.sin(bestA);
    const at = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca];
    const bUV = (u0, u1, v0, v1, y0, y1, hex) => {
      const [x, z] = at((u0 + u1) / 2, (v0 + v1) / 2);
      box(Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0), x, (y0 + y1) / 2, z, bestA, hex);
    };
    const wUV = (u0, u1, v0, v1, y0, y1, hex, fh, bay, st) => {
      const [x, z] = at((u0 + u1) / 2, (v0 + v1) / 2);
      winBox(Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0), x, (y0 + y1) / 2, z, bestA, hex, fh, bay, st, y0);
    };

    const topPlz = lib.b;         // üst meydan kotu (~56.84 m)
    const sunkY = topPlz - 2.6;   // batık iç avlu zemini (~54.24 m)
    const wallTop = topPlz + 9.4; // ana 2 kat üst saçak (~66.24 m)
    const ridgeY = wallTop + 3.6; // dik kırma/beşik çatı sırtı (~69.84 m)

    world.addWalkSurface?.((x, z) => {
      const dx = x - cx, dz = z - cz;
      const u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
      if (u >= -27.4 && u <= -10.1 && v >= -21.0 && v <= -13.2) {
        const t = Math.max(0, Math.min(1, (v - -21.0) / (-13.2 - -21.0)));
        return topPlz - t * (topPlz - sunkY);
      }
      if (u >= -27.4 && u <= -10.1 && v >= -13.2 && v <= 11.0) return sunkY;
      if (u >= 20.5 && u <= 28.0 && v >= 3.4 && v <= 10.8) {
        const t = Math.max(0, Math.min(1, (u - 20.5) / (28.0 - 20.5)));
        return topPlz - t * 1.15;
      }
      return null;
    });

    // 1. L-biçimli 2 (+1) katlı ana bina gövdeleri (birbirinden taşmayan bitişik hacimler)
    // KB kanadı: u [-45.7..+28.3], v [+11.0..+29.7]
    wUV(-45.7, 28.3, 11.0, 29.7, sunkY - 0.8, wallTop, '#e5e7ea', 4.6, 3.0, 5);
    // KD kanadı: u [-45.7..-27.4], v [-38.0..+11.0]
    wUV(-45.7, -27.4, -38.0, 11.0, sunkY - 0.8, wallTop, '#e5e7ea', 4.6, 3.0, 5);

    // Kutu çarpışma sınırları (uçan halı yüksekliği ridgeY)
    world.addBoxCollider(...at(-8.7, 20.35), 37.0, 9.35, -bestA, ridgeY);
    world.addBoxCollider(...at(-36.55, -13.5), 9.15, 24.5, -bestA, ridgeY);

    // Kompozit cephe derz silmeleri + yatay beyaz bantlar (L köşede üst üste binmesin: v=10.9'da birleşir)
    bUV(-45.8, 28.4, 10.9, 29.8, wallTop - 0.9, wallTop + 0.05, '#eceef0');
    bUV(-45.8, -27.3, -38.1, 10.9, wallTop - 0.9, wallTop + 0.05, '#eceef0');
    bUV(-45.8, 28.4, 10.9, 29.8, topPlz + 0.8, topPlz + 1.45, '#eceef0');
    bUV(-45.8, -27.3, -38.1, 10.9, topPlz + 0.8, topPlz + 1.45, '#eceef0');

    // İç batık avluya bakan beyaz kolon-kiriş çerçeveli & sıcak camlı perde duvarlar (arka KB + sağ KD kanat)
    bUV(-27.2, -10.1, 10.88, 10.99, topPlz + 0.8, wallTop - 0.9, '#4a443c'); // arka 2 kat sıcak iç mekan camı
    bUV(-27.2, -10.1, 10.88, 10.99, sunkY, topPlz + 0.8, '#2b3238');         // arka zemin giriş cam cephesi
    bUV(-23.0, -13.0, 10.80, 10.88, sunkY, sunkY + 2.8, '#1b2228');         // zemin giriş çift cam kapılar
    bUV(-27.39, -27.28, -21.0, 10.88, topPlz + 0.8, wallTop - 0.9, '#4a443c'); // sağ 2 kat sıcak cam cephe
    bUV(-27.39, -27.28, -21.0, 10.88, sunkY, topPlz + 0.8, '#2b3238');         // sağ zemin cam cephe
    // İnce siyah doğramalar ve beyaz döşeme bandı
    for (let u = -26.8; u <= -10.5; u += 2.3) bUV(u - 0.05, u + 0.05, 10.82, 10.99, sunkY, wallTop - 0.9, '#1e2124');
    for (let v = -20.8; v <= 10.6; v += 2.3) bUV(-27.39, -27.22, v - 0.05, v + 0.05, sunkY, wallTop - 0.9, '#1e2124');
    bUV(-27.3, -10.1, 10.76, 10.99, topPlz + 4.9, topPlz + 5.18, '#dcdfe2');
    bUV(-27.39, -27.16, -21.0, 10.88, topPlz + 4.9, topPlz + 5.18, '#dcdfe2');
    // Kalın beyaz düşey kolonlar
    for (const pu of [-27.2, -21.5, -15.8, -10.3]) bUV(pu - 0.42, pu + 0.42, 10.68, 10.99, sunkY, wallTop - 0.1, '#eceef0');
    for (const pv of [-20.8, -13.2, -5.6, 2.0, 10.4]) bUV(-27.39, -27.08, pv - 0.42, pv + 0.42, sunkY, wallTop - 0.1, '#eceef0');

    // Dış KB & KD cephelerde koyu dikey cam bölümler (giriş açıklıkları + okuma salonu cam cephesi)
    for (const [u0, u1] of [[-12, -2], [8, 18]]) {
      bUV(u0, u1, 29.55, 29.82, topPlz + 0.1, wallTop - 0.45, '#1b242b');
      for (let u = u0; u <= u1; u += 2.5) bUV(u - 0.07, u + 0.07, 29.52, 29.88, topPlz + 0.1, wallTop - 0.45, '#1e2124');
    }
    for (const [v0, v1] of [[-28, -18], [-8, 2]]) {
      bUV(-45.82, -45.55, v0, v1, topPlz + 0.1, wallTop - 0.45, '#1b242b');
      for (let v = v0; v <= v1; v += 2.5) bUV(-45.88, -45.52, v - 0.07, v + 0.07, topPlz + 0.1, wallTop - 0.45, '#1e2124');
    }

    // 2. Koyu antrasit kenet metal L-birleşimli dik beşik çatı + kalkan cam üçgen + çatı ışıklıkları
    const ptL = (u, v, y) => { const [x, z] = at(u, v); return [x, y, z]; };
    {
      const rPos = [], rCols = [];
      const cA = C('#31363c'), cB = C('#3a4047'), cTrim = C('#22262b'), cGl = C('#1b242b'), cPan = C('#dfe2e5');
      const tri = (a, b, c3, col) => {
        rPos.push(...a, ...b, ...c3);
        for (let k = 0; k < 3; k++) rCols.push(col.r, col.g, col.b);
      };
      const quad = (a, b, c3, d, col) => { tri(a, b, c3, col); tri(a, c3, d, col); };
      const uMid = -36.55, vMid = 20.35;

      // KB kanadı çatı yüzeyleri (köşe gönyeli birleşim)
      quad(ptL(-45.8, 29.8, wallTop), ptL(28.4, 29.8, wallTop), ptL(28.4, vMid, ridgeY), ptL(uMid, vMid, ridgeY), cA);
      quad(ptL(-27.3, 10.9, wallTop), ptL(uMid, vMid, ridgeY), ptL(28.4, vMid, ridgeY), ptL(28.4, 10.9, wallTop), cB);
      // KD kanadı çatı yüzeyleri
      quad(ptL(-45.8, -38.1, wallTop), ptL(-45.8, 29.8, wallTop), ptL(uMid, vMid, ridgeY), ptL(uMid, -38.1, ridgeY), cB);
      quad(ptL(-27.3, 10.9, wallTop), ptL(-27.3, -38.1, wallTop), ptL(uMid, -38.1, ridgeY), ptL(uMid, vMid, ridgeY), cA);
      // Kalkan üçgenler: GB ucu cam perde (u=28.35), GD ucu açık panel (v=-38.05)
      tri(ptL(28.35, 11.0, wallTop), ptL(28.35, vMid, ridgeY), ptL(28.35, 29.7, wallTop), cGl);
      tri(ptL(-45.7, -38.05, wallTop), ptL(uMid, -38.05, ridgeY), ptL(-27.4, -38.05, wallTop), cPan);
      tri(ptL(28.35, 29.7, wallTop), ptL(28.35, vMid, ridgeY), ptL(28.35, 11.0, wallTop), cTrim);
      const rg = new THREE.BufferGeometry();
      rg.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
      rg.setAttribute('color', new THREE.Float32BufferAttribute(rCols, 3));
      rg.computeVertexNormals();
      details.push(rg);

      // GB cam üçgen dikey siyah doğramalar + "C BLOK" & "MERKEZ KÜTÜPHANESİ" tabelaları
      for (const mv of [14.5, 17.4, 20.35, 23.3, 26.2]) {
        const mh = ridgeY - wallTop - (Math.abs(mv - vMid) / 9.35) * (ridgeY - wallTop);
        if (mh > 0.3) bUV(28.3, 28.48, mv - 0.08, mv + 0.08, wallTop, wallTop + mh, '#1e2124');
      }

      // KD çatı ışıklıkları (5 adet dikdörtgen cam) ve KB çatı ışıklıkları (4 adet)
      const tiltNE = Math.atan2(ridgeY - wallTop, 9.15);
      for (let v = -32; v <= 4; v += 9) {
        const [sx, sz] = at(-31.8, v);
        box(4.8, 0.22, 4.4, sx, (wallTop + ridgeY) / 2 - 0.05, sz, bestA, '#7da1b8', -tiltNE);
      }
      const tiltNW = Math.atan2(ridgeY - wallTop, 9.35);
      for (let u = -20; u <= 16; u += 12) {
        const [sx, sz] = at(u, 25.0);
        const g = new THREE.BoxGeometry(5.2, 0.22, 4.4).rotateX(tiltNW).rotateY(-bestA).translate(sx, (wallTop + ridgeY) / 2 - 0.05, sz);
        push(g, '#7da1b8');
      }
    }

    // Dış cephe tabelaları ("C BLOK" + "YILDIZ TEKNİK ÜNİVERSİTESİ MERKEZ KÜTÜPHANESİ")
    {
      const mkSign = (txt, sub, wPx, wM, hM, x, y, z, rY) => {
        const cv = document.createElement('canvas'); cv.width = wPx; cv.height = 128;
        const c = cv.getContext('2d');
        c.fillStyle = '#e5e7ea'; c.fillRect(0, 0, wPx, 128);
        c.fillStyle = '#1e2124'; c.font = sub ? 'bold 34px system-ui, sans-serif' : 'bold 74px system-ui, sans-serif';
        c.textAlign = 'center'; c.textBaseline = 'middle';
        if (sub) { c.fillText(txt, wPx / 2, 44); c.font = 'bold 26px system-ui, sans-serif'; c.fillText(sub, wPx / 2, 90); }
        else c.fillText(txt, wPx / 2, 66);
        const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
        const m = new THREE.Mesh(new THREE.BoxGeometry(wM, hM, 0.08).rotateY(-rY).translate(x, y, z), [
          new THREE.MeshLambertMaterial({ color: 0xe5e7ea }),
          new THREE.MeshLambertMaterial({ color: 0xe5e7ea }),
          new THREE.MeshLambertMaterial({ color: 0xe5e7ea }),
          new THREE.MeshLambertMaterial({ color: 0xe5e7ea }),
          new THREE.MeshBasicMaterial({ map: tex }),
          new THREE.MeshBasicMaterial({ map: tex }),
        ]);
        scene.add(m);
      };
      const [cx1, cz1] = at(28.45, 20.35);
      mkSign('C BLOK', '', 384, 3.6, 1.0, cx1, wallTop - 1.35, cz1, bestA - Math.PI / 2);
      const [cx2, cz2] = at(-2.0, 29.85);
      mkSign('YILDIZ TEKNİK ÜNİVERSİTESİ', 'MERKEZ KÜTÜPHANESİ', 768, 9.6, 1.4, cx2, topPlz + 5.6, cz2, bestA);
      const [cx3, cz3] = at(-45.85, -13.5);
      mkSign('YILDIZ TEKNİK ÜNİVERSİTESİ', 'MERKEZ KÜTÜPHANESİ', 768, 9.6, 1.4, cx3, topPlz + 5.6, cz3, bestA + Math.PI / 2);
    }

    // 3. Alçak 1 katlı GB pavyonu: ana gövde u [-10.1..+20.4, v -21.0..+11.0] (arka KB'ye boşluksuz birleşir) + dış ek [+20.4..+24.5, -21.0..+2.9]
    const pavTop = topPlz + 1.35;
    wUV(-10.1, 20.4, -21.0, 11.0, sunkY - 0.6, pavTop, '#e3e5e8', 3.6, 3.0, 2);
    wUV(20.4, 24.5, -21.0, 2.9, sunkY - 0.6, pavTop, '#e3e5e8', 3.6, 3.0, 2);
    // Zemin avlu sol cephesi (u=-10.1, v=-21.0..+10.88): beyaz taşıyıcı kolonlar + koyu cam bölmeler + beyaz saçak
    bUV(-10.22, -10.11, -21.0, 10.88, sunkY, pavTop - 0.45, '#2b3238');
    bUV(-10.30, -10.11, -21.0, 10.88, pavTop - 0.45, pavTop + 0.06, '#eceef0');
    for (const pv of [-20.6, -14.3, -8.0, -1.7, 4.6, 10.4]) bUV(-10.35, -10.11, pv - 0.36, pv + 0.36, sunkY, pavTop, '#eceef0');

    // Üst konsol 2. kat koyu cam blok (u [-4.5..+20.4], v [-12.5..+11.0]): KB ana kanada boşluksuz ve çakışmasız oturur
    bUV(-4.5, 20.4, -12.5, 11.0, pavTop, wallTop - 0.8, '#1d2730');
    bUV(-4.55, 20.45, -12.55, 10.95, wallTop - 1.15, wallTop - 0.78, '#dfe2e5');
    for (let u = -4.5; u <= 20.3; u += 2.4) bUV(u - 0.05, u + 0.05, -12.56, 10.95, pavTop, wallTop - 1.15, '#11161b');
    for (let v = -12.5; v <= 10.5; v += 2.4) bUV(-4.56, 20.46, v - 0.05, v + 0.05, pavTop, wallTop - 1.15, '#11161b');

    world.addBoxCollider(...at(5.15, -5.0), 15.25, 16.0, -bestA, wallTop);
    world.addBoxCollider(...at(22.45, -9.05), 2.05, 11.95, -bestA, pavTop);

    // 4. Tam Genişlikte Dikdörtgen Batık İç Avlu (u [-27.4..-10.1]) + Geniş İniş Merdiveni + 3 Y-Direk
    bUV(-27.4, -10.1, -13.2, 11.0, sunkY - 0.5, sunkY, '#d2d4d6'); // ana avlu açık taş döşeme
    // Avlu çevresinde koyu bazalt drenaj bordürü (fotoğraftaki ince çerçeve)
    bUV(-25.8, -11.6, -11.5, -11.15, sunkY - 0.02, sunkY + 0.02, '#383b40');
    bUV(-25.8, -11.6, 9.2, 9.55, sunkY - 0.02, sunkY + 0.02, '#383b40');
    bUV(-25.8, -25.45, -11.5, 9.55, sunkY - 0.02, sunkY + 0.02, '#383b40');
    bUV(-11.95, -11.6, -11.5, 9.55, sunkY - 0.02, sunkY + 0.02, '#383b40');

    const addRailing = (u0, v0, u1, v1, y) => {
      const [ax, az] = at(u0, v0), [bx, bz] = at(u1, v1), len = Math.hypot(bx - ax, bz - az), r = Math.atan2(bz - az, bx - ax);
      box(len, 0.045, 0.045, (ax + bx) / 2, y + 0.92, (az + bz) / 2, r, '#222427');
      box(len, 0.035, 0.035, (ax + bx) / 2, y + 0.48, (az + bz) / 2, r, '#222427');
      for (let t = 0; t <= Math.max(2, Math.round(len / 1.8)); t++) {
        const f = t / Math.max(2, Math.round(len / 1.8));
        box(0.05, 0.94, 0.05, ax + (bx - ax) * f, y + 0.47, az + (bz - az) * f, r, '#222427');
      }
    };
    // Pavyon teras kenarı korkuluğu (1. kat teras boyunca arka duvara kadar düz uzanır)
    addRailing(-10.0, -21.0, -10.0, 10.8, pavTop);

    // Tam genişlikte (17.3 m) aşağı inen ana merdiven: u=[-27.4..-10.1], v=-21.0 (üst meydan) → v=-13.2 (batık avlu)
    {
      const N = 14, vStart = -21.0, vEnd = -13.2;
      for (let i = 0; i < N; i++) {
        const f0 = i / N, f1 = (i + 1) / N;
        const va = vStart + (vEnd - vStart) * f0, vb = vStart + (vEnd - vStart) * f1;
        const sy = i === 0 ? topPlz + 0.04 : topPlz - ((topPlz - sunkY) * (i + 0.5)) / N;
        bUV(-27.4, -10.1, va, vb + 0.03, sunkY - 0.5, sy, i % 2 ? '#c8cacd' : '#d4d6d8');
      }
      bUV(-27.2, -10.1, -37.5, -21.0, topPlz - 0.5, topPlz + 0.04, '#c5c7c9'); // GD açık taş meydan (Pomodoro bankları bu zeminde)
    }

    // Batık avlu orta ekseninde sırayla 3 adet Y-şekilli mavi LED vurgulu aydınlatma direği
    for (const [pu, pv] of [[-18.75, -6.5], [-18.75, -0.5], [-18.75, 5.5]]) {
      const [lx, lz] = at(pu, pv);
      push(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8).translate(lx, sunkY + 2.7, lz), '#3b4046');
      const led = new THREE.Mesh(
        new THREE.BoxGeometry(0.20, 2.8, 0.24).rotateY(-bestA).translate(lx, sunkY + 3.0, lz),
        new THREE.MeshBasicMaterial({ color: '#2ea8ff' })
      );
      scene.add(led);
      box(1.7, 0.16, 0.24, lx, sunkY + 5.45, lz, bestA, '#e8eef5');
    }

    // GB dış cephe niş merdiveni (u [20.5..28.0], v [3.2..11.2], 56.84 m → 55.7 m dış yaya yoluna iniş)
    {
      const N = 6, u0 = 20.5, u1 = 28.0, yLow = topPlz - 1.15;
      for (let i = 0; i < N; i++) {
        const ua = u0 + ((u1 - u0) * i) / N, ub = u0 + ((u1 - u0) * (i + 1)) / N;
        const sy = topPlz - ((topPlz - yLow) * (i + 0.5)) / N;
        bUV(ua, ub + 0.04, 3.4, 10.8, yLow - 0.5, sy, '#b4b7ba');
      }
      bUV(20.5, 28.0, 2.9, 3.4, yLow - 0.4, topPlz + 0.35, '#dcdfe2');
      bUV(20.5, 28.0, 10.8, 11.3, yLow - 0.4, topPlz + 0.35, '#dcdfe2');
      addRailing(20.5, 3.15, 28.0, 3.15, topPlz);
      addRailing(20.5, 11.05, 28.0, 11.05, topPlz);
    }
  }

  // ============================================================================
  // B. TARİHİ HAMAM (624676667) ÖNÜ ÇUKUR TERAS VE AŞAĞI İNEN TAŞ MERDİVENLER
  // ============================================================================
  const ham = data.buildings.find((b) => b.id === 624676667);
  if (ham) {
    let bestA = 0, bestL = 0;
    for (let i = 0; i < ham.p.length; i++) {
      const p0 = ham.p[i], p1 = ham.p[(i + 1) % ham.p.length], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (l > bestL) { bestL = l; bestA = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); }
    }
    const cx = ham.p.reduce((s, p) => s + p[0], 0) / ham.p.length;
    const cz = ham.p.reduce((s, p) => s + p[1], 0) / ham.p.length;
    const ca = Math.cos(bestA), sa = Math.sin(bestA);
    const at = (u, v) => [cx + u * ca - v * sa, cz + u * sa + v * ca];
    const hBox = (u0, u1, v0, v1, y0, y1, hex) => {
      const [x, z] = at((u0 + u1) / 2, (v0 + v1) / 2);
      box(Math.abs(u1 - u0), y1 - y0, Math.abs(v1 - v0), x, (y0 + y1) / 2, z, bestA, hex);
    };

    const roadY = ham.b;         // üst kaldırım / yol kotu (~57.01 m)
    const lowY = roadY - 2.1;    // Hamam batı geniş çukur avlu kotu (~54.91 m)
    const vWall = (u) => -26.3 - 0.079 * (u + 47.5); // yol / kaldırım iç kenarına hizalı açı

    // 1. Yola kadar uzanan eğik kenarlı çukur traverten avlu döşemesi + Hamam taş kaide kuşağı
    {
      const floorPts = [at(-47.5, -8.8), at(24.5, -8.8), at(24.5, vWall(24.5)), at(-47.5, vWall(-47.5))];
      const s = new THREE.Shape();
      floorPts.forEach(([x, z], i) => (i ? s.lineTo(x, -z) : s.moveTo(x, -z)));
      s.closePath();
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.6, bevelEnabled: false });
      g.rotateX(-Math.PI / 2).translate(0, lowY - 0.6, 0);
      push(g, '#ccc9bf');
    }
    hBox(-50.5, 25.0, -9.15, -8.8, lowY - 0.4, roadY + 0.1, '#c9c2b5');

    // GB ve KD yan dönüş istinat duvarları (çukur kenarları toprak açıkta kalmasın)
    hBox(-47.7, -47.2, vWall(-47.5), -8.8, lowY - 0.3, roadY + 0.1, '#cbc8be');
    hBox(24.2, 24.7, vWall(24.5), -8.8, lowY - 0.3, roadY + 0.1, '#cbc8be');

    // 2. Avlu ortasında uzun dikdörtgen çim şeridi + açık taş bordür çerçevesi
    hBox(-40.3, 7.8, -20.7, -17.0, lowY - 0.05, lowY + 0.08, '#b5b2a8');
    hBox(-40.0, 7.5, -20.5, -17.2, lowY - 0.02, lowY + 0.11, '#4e7335');

    // 3. Hamam güney-batı cephesine bitişik alçak kurşun-gri eğimli ek yapı + piramit menfezler
    hBox(-46.0, -14.0, -11.4, -8.8, lowY, lowY + 0.85, '#c7c1b5'); // alt taş etek duvarı
    hBox(-46.0, -14.0, -11.4, -8.8, lowY + 0.85, lowY + 1.12, '#6d747a'); // kurşun-gri ön saçak
    hBox(-46.0, -14.0, -10.55, -8.8, lowY + 1.12, lowY + 1.38, '#757d84'); // üst kurşun kademe
    for (const vu of [-40.0, -29.5, -19.0]) {
      hBox(vu - 0.45, vu + 0.45, -10.65, -9.75, lowY + 1.38, lowY + 1.56, '#8c9399');
      hBox(vu - 0.25, vu + 0.25, -10.45, -9.95, lowY + 1.56, lowY + 1.72, '#9aa1a8');
    }

    // 4. Yol kenarı yüksek sıvalı istinat duvarı + dikey çıta çit & sarmaşık (u: -47.5..+8.0)
    {
      const p0 = at(-47.5, vWall(-47.5)), p1 = at(8.0, vWall(8.0));
      const wLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      const wAng = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]);
      const mx = (p0[0] + p1[0]) / 2, mz = (p0[1] + p1[1]) / 2;
      box(wLen, roadY + 0.15 - (lowY - 0.3), 0.5, mx, (lowY - 0.3 + roadY + 0.15) / 2, mz, wAng, '#cbc8be');
      box(wLen, 0.10, 0.32, mx, roadY + 0.99, mz, wAng, '#dad6cc'); // üst yatay kuşak
      box(wLen, 0.08, 0.32, mx, roadY + 0.29, mz, wAng, '#dad6cc'); // alt yatay kuşak
      const nPick = Math.floor(wLen / 0.5);
      for (let i = 0; i <= nPick; i++) {
        const f = i / nPick;
        box(0.10, 1.00, 0.38, p0[0] + (p1[0] - p0[0]) * f, roadY + 0.62, p0[1] + (p1[1] - p0[1]) * f, wAng, '#dad6cc');
      }
      const inX = -Math.sin(wAng) * 0.28, inZ = Math.cos(wAng) * 0.28; // avluya bakan yüzey tarafı
      for (let s = 1.5; s < wLen - 1; s += 3.2) {
        const f = s / wLen;
        box(2.2, 1.4, 0.18, p0[0] + (p1[0] - p0[0]) * f + inX, roadY + 0.15, p0[1] + (p1[1] - p0[1]) * f + inZ, wAng, '#3e5c2e');
      }
      world.addBoxCollider(mx, mz, wLen / 2, 0.35, -wAng, roadY + 1.2);
    }

    // 5. Yol kenarından aşağı inen ~13 m genişliğinde traverten merdiven + 3 paslanmaz çelik tırabzan
    {
      const N = 12, vTop = vWall(15.0), vBot = -24.8, span = Math.abs(vBot - vTop);
      world.addWalkSurface?.((x, z) => {
        const dx = x - cx, dz = z - cz;
        const u = dx * ca + dz * sa, v = -dx * sa + dz * ca;
        if (u >= 8.2 && u <= 21.8 && v >= vTop - 0.65 && v <= vBot) {
          const t = Math.max(0, Math.min(1, (v - vTop) / (vBot - vTop)));
          return roadY - t * (roadY - lowY);
        }
        if (u >= -47.5 && u <= 24.5 && v >= vWall(u) && v <= -8.8) return lowY;
        return null;
      });
      for (let i = 0; i < N; i++) {
        const va = vTop + ((vBot - vTop) * i) / N, vb = vTop + ((vBot - vTop) * (i + 1)) / N;
        const sy = i === 0 ? roadY + 0.04 : roadY - ((roadY - lowY) * (i + 0.5)) / N;
        hBox(8.5, 21.5, va - (i === 0 ? 0.6 : 0), vb + 0.04, lowY - 0.5, sy, i % 2 ? '#c2bfb5' : '#ccc9bf');
      }
      // Basamaklı traverten yanak duvarları ve yeşil çiçeklik saksıları
      for (const sideU of [8.1, 21.9]) {
        hBox(sideU - 0.32, sideU + 0.32, vTop - 0.4, vTop + span * 0.48, lowY - 0.5, roadY + 0.48, '#cbc8be');
        hBox(sideU - 0.32, sideU + 0.32, vTop + span * 0.44, vBot, lowY - 0.5, (roadY + lowY) / 2 + 0.52, '#cbc8be');
        const gU0 = sideU < 15 ? sideU - 1.15 : sideU + 0.32;
        const gU1 = sideU < 15 ? sideU - 0.32 : sideU + 1.15;
        hBox(gU0, gU1, vTop + 0.4, vBot - 0.4, lowY - 0.2, (roadY + lowY) / 2 + 0.15, '#3e602e');
      }
      // Sol (u=8.7), orta (u=15.0) ve sağ (u=21.3) fırçalanmış paslanmaz çelik boru tırabzanlar
      const len = Math.hypot(span, roadY - lowY);
      const pitch = -Math.atan2(roadY - lowY, span);
      for (const railU of [8.7, 15.0, 21.3]) {
        const [rx, rz] = at(railU, (vTop + vBot) / 2);
        for (const offY of [0.38, 0.68, 0.96]) {
          box(len, 0.045, 0.045, rx, (roadY + lowY) / 2 + offY, rz, bestA + Math.PI / 2, '#aeb4ba', pitch);
        }
        for (let k = 0; k <= 4; k++) {
          const t = k / 4, vu = vTop + (vBot - vTop) * t, vy = roadY - (roadY - lowY) * t;
          hBox(railU - 0.03, railU + 0.03, vu - 0.03, vu + 0.03, vy - 0.1, vy + 0.98, '#9fa5ab');
        }
      }
      // Merdiven sağından KD köşeye uzanan üst yol paslanmaz korkuluk (vWall boyunca)
      {
        const r0 = at(21.5, vWall(21.5)), r1 = at(24.5, vWall(24.5));
        const rLen = Math.hypot(r1[0] - r0[0], r1[1] - r0[1]);
        const rAng = Math.atan2(r1[1] - r0[1], r1[0] - r0[0]);
        const rx = (r0[0] + r1[0]) / 2, rz = (r0[1] + r1[1]) / 2;
        box(rLen, 0.06, 0.08, rx, roadY + 0.95, rz, rAng, '#aeb4ba');
        for (let k = 0; k <= 2; k++) {
          const f = k / 2;
          box(0.06, 0.98, 0.08, r0[0] + (r1[0] - r0[0]) * f, roadY + 0.49, r0[1] + (r1[1] - r0[1]) * f, rAng, '#9fa5ab');
        }
        world.addBoxCollider(rx, rz, rLen / 2, 0.25, -rAng, roadY + 1.0);
      }

      // Kemerli ahşap-cam tarihi Hamam giriş kapısı (u=14.5, v=-9.1)
      hBox(12.8, 16.2, -9.28, -8.9, lowY, lowY + 3.1, '#d2cbbe'); // kesme taş söve
      hBox(13.2, 15.8, -9.32, -8.9, lowY, lowY + 2.75, '#6e3e22'); // çift kanat ahşap kapı
      hBox(13.5, 15.5, -9.34, -8.9, lowY + 1.5, lowY + 2.45, '#2b3944'); // kapı camı
    }
  }

  if (winBoxes.length) {
    const wm = new THREE.Mesh(mergeGeometries(winBoxes), world.winMat);
    wm.castShadow = true; wm.receiveShadow = true;
    scene.add(wm);
  }
  if (details.length) {
    const dm = new THREE.Mesh(mergeGeometries(details), new THREE.MeshLambertMaterial({ vertexColors: true }));
    dm.castShadow = true; dm.receiveShadow = true;
    scene.add(dm);
  }
}
