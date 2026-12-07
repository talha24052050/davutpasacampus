// YTÜ Davutpaşa Kampüsü çevre duvarı:
// Görsel referans: Yandex Panorama (2024, Yıldız Cd. 41.02289, 28.89699) —
// ham eskitilmiş gri beton duvar, 6 m'de bir 3B çıkıntılı beton payandalar,
// dönüşümlü dikey beton ızgaralı / gömme kare panolu bölmeler ve üstte V-konsollu jiletli tel.
// Tüm 5,1 km kampüs sınırı boyunca arazi eğimine yapışır; A Kapısı ve yol geçişlerini açık bırakır.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { orientedRect } from './top-ortak.js';
import { A_KAPISI_OSM } from './a-kapisi.js';

const DUVAR_H = 2.25;    // duvar yüksekliği (m)
const DUVAR_ALT = 1.2;   // temel gömme derinliği (yamaçta boşluk kalmasın)
const DUVAR_T = 0.34;    // duvar kalınlığı (m)
const PAYANDA_ARA = 6.0; // beton sütun/payanda aralığı (m)
const PAYANDA_H = 2.55;  // payanda duvarın ~30 cm üstüne çıkar
const TEL_H = 0.50;      // V-konsol + helezon tel yüksekliği (m)
const KARO = 256;        // performans için 256 m karolama

function makeTex(w, h, draw, repeatX = 1, repeatY = 1) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = repeatY !== 1 ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repeatX !== 1 || repeatY !== 1) t.repeat.set(repeatX, repeatY);
  return t;
}

// 12 m'lik tekrar eden YTÜ çevre duvarı dokusu:
// sol yarı (6 m) dikey beton ızgaralı bölme, sağ yarı (6 m) gömme kare panolu düz beton bölme
function duvarDoku() {
  return makeTex(1024, 512, (c, W, H) => {
    // Ham eskitilmiş açık-orta gri beton zemin + üstten yağmur izi
    const gr = c.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#72746c');
    gr.addColorStop(0.22, '#9a9c94');
    gr.addColorStop(0.86, '#9e9f98');
    gr.addColorStop(1, '#7c7e76');
    c.fillStyle = gr;
    c.fillRect(0, 0, W, H);

    // Dikey yağmur eskitme izleri ve beton benekleri
    let s = 41;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 110; i++) {
      c.fillStyle = rnd() > 0.4 ? 'rgba(30,32,28,0.08)' : 'rgba(255,255,255,0.04)';
      c.fillRect(rnd() * W, 0, 3 + rnd() * 14, H * (0.3 + rnd() * 0.7));
    }
    for (let i = 0; i < 1200; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.04)';
      c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 3);
    }

    // SOL YARI (0..512): Dikey beton ızgaralı (slatted) bölme
    const ustKiris = 62, altBaza = 446;
    c.fillStyle = '#53564f'; // ızgara arası koyu boşluk/gölge
    c.fillRect(14, ustKiris, 484, altBaza - ustKiris);
    // Dikey beton çıtalar
    for (let x = 22; x < 490; x += 22) {
      c.fillStyle = '#a9aba3';
      c.fillRect(x, ustKiris, 11, altBaza - ustKiris);
      c.fillStyle = 'rgba(255,255,255,0.16)';
      c.fillRect(x, ustKiris, 2, altBaza - ustKiris);
      c.fillStyle = 'rgba(25,28,24,0.35)';
      c.fillRect(x + 10, ustKiris, 2, altBaza - ustKiris);
    }
    // Üst kiriş ve alt baza derzi
    c.strokeStyle = 'rgba(35,38,32,0.45)'; c.lineWidth = 4;
    c.strokeRect(14, ustKiris, 484, altBaza - ustKiris);

    // SAĞ YARI (512..1024): İki gömme kare panolu düz beton bölme
    for (const px of [548, 788]) {
      const py = 96, pw = 200, ph = 290;
      c.fillStyle = '#8e9088';
      c.fillRect(px, py, pw, ph);
      // Gömme çerçeve gölgesi (üst ve sol koyu, alt ve sağ açık)
      c.fillStyle = 'rgba(28,30,26,0.45)';
      c.fillRect(px, py, pw, 9);
      c.fillRect(px, py, 9, ph);
      c.fillStyle = 'rgba(240,242,235,0.28)';
      c.fillRect(px, py + ph - 7, pw, 7);
      c.fillRect(px + pw - 7, py, 7, ph);
    }

    // Üst ince koyu şerit (yağmur ıslaklığı)
    c.fillStyle = 'rgba(30,32,28,0.28)';
    c.fillRect(0, 0, W, 16);
  });
}

// Çıkıntılı beton payanda dokusu (gömme dikey pano + üstte yatay fugalı başlık)
function payandaDoku() {
  return makeTex(256, 512, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#8d8f87'); gr.addColorStop(0.25, '#a8aaa2'); gr.addColorStop(1, '#8c8e86');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    // Üst yatay derz çizgisi
    c.fillStyle = 'rgba(35,38,32,0.45)'; c.fillRect(0, 62, W, 6);
    c.fillStyle = 'rgba(255,255,255,0.22)'; c.fillRect(0, 68, W, 3);
    // Dikey gömme pano
    c.fillStyle = '#979991'; c.fillRect(36, 94, W - 72, H - 140);
    c.fillStyle = 'rgba(28,30,26,0.42)'; c.fillRect(36, 94, W - 72, 8); c.fillRect(36, 94, 8, H - 140);
    c.fillStyle = 'rgba(245,245,240,0.28)'; c.fillRect(36, H - 52, W - 72, 6); c.fillRect(W - 42, 94, 6, H - 140);
  });
}

// Üstte V-konsollu galvaniz direk + helezon jiletli tel dokusu (şeffaf alfa testli)
function jiletTelDoku() {
  return makeTex(256, 128, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    // V-şekilli galvaniz direk
    c.strokeStyle = '#5e646b';
    c.lineWidth = 6;
    c.beginPath();
    c.moveTo(W / 2, H); c.lineTo(W / 2 - 22, 16);
    c.moveTo(W / 2, H); c.lineTo(W / 2 + 22, 16);
    c.stroke();
    // Yatay gergi telleri
    c.strokeStyle = 'rgba(130,138,146,0.85)';
    c.lineWidth = 2;
    for (const y of [28, 56, 86]) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    // Helezon jiletli tel halkaları
    c.strokeStyle = '#8b929a';
    c.lineWidth = 3;
    for (let x = -20; x <= W + 20; x += 28) {
      c.beginPath();
      c.ellipse(x, 62, 26, 44, 0.25, 0, Math.PI * 2);
      c.stroke();
    }
  });
}

// İki 2B doğru parçasının kesişimi (varsa t ∈ [0,1] döndürür)
function kesT(a, b, c, d) {
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1];
  const den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den;
  const u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : null;
}

// Karolanmış birleşik ağ üreticisi (256 m hücreler: yalnızca ekrandaki parça çizilir)
function karola(root, list, mat, castShadow = true) {
  if (!list.length) return;
  const kova = new Map(), c = new THREE.Vector3();
  for (const g of list) {
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox.getCenter(c);
    const k = Math.floor(c.x / KARO) + ',' + Math.floor(c.z / KARO);
    if (!kova.has(k)) kova.set(k, []);
    kova.get(k).push(g);
  }
  for (const gs of kova.values()) {
    const mg = mergeGeometries(gs);
    for (const g of gs) g.dispose();
    if (!mg) continue;
    const m = new THREE.Mesh(mg, mat);
    m.castShadow = castShadow; m.receiveShadow = true;
    root.add(m);
  }
}

export function createCevreDuvari({ scene, world, data }) {
  const P = data.campus;
  if (!Array.isArray(P) || P.length < 3) return null;

  // A Kapısı ayak konumları: kampüs sınır kenarı 96 (A Kapısı önü) yerine duvar doğrudan A Kapısı ayaklarına bağlanır
  const gate = (data.buildings || []).find((b) => b.id === A_KAPISI_OSM);
  let aNorth = null, aSouth = null;
  if (gate) {
    const r = orientedRect(gate.p), cu = Math.cos(r.a), su = Math.sin(r.a);
    aSouth = [r.x - (r.L / 2) * cu, r.z - (r.L / 2) * su];
    aNorth = [r.x + (r.L / 2) * cu, r.z + (r.L / 2) * su];
  }

  // Sınır kenar listesini oluştur (A Kapısı kenarı 96 atlanıp 95->aNorth ve aSouth->97 kanatlarıyla birleştirilir)
  const kenarlar = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length];
    if (aNorth && i === 95) { kenarlar.push([a, aNorth]); continue; }
    if (aNorth && i === 96) continue; // A Kapısı açıklığı
    if (aSouth && i === 97) { kenarlar.push([aSouth, a]); kenarlar.push([a, b]); continue; }
    kenarlar.push([a, b]);
  }

  // Tüm yol kesişimlerinde kapı boşluğu aç (ring otobüsü dahil her yol rahat geçsin)
  const yollar = (data.roads || []).filter((r) => !(r.k === 'pedestrian' && r.l >= 2));
  const altParcalar = []; // [[ax,az], [bx,bz]]
  for (const [a, b] of kenarlar) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) continue;
    const bosluk = []; // [s0, s1] metre cinsinden açık aralıklar
    for (const rd of yollar) {
      for (let j = 0; j < rd.p.length - 1; j++) {
        const t = kesT(a, b, rd.p[j], rd.p[j + 1]);
        if (t !== null) {
          const s = t * L, yarim = Math.max(3.2, rd.w / 2 + 2.4);
          bosluk.push([Math.max(0, s - yarim), Math.min(L, s + yarim)]);
        }
      }
    }
    // Örtüşen boşlukları birleştir
    bosluk.sort((x, y) => x[0] - y[0]);
    const bir = [];
    for (const iv of bosluk) {
      if (bir.length && iv[0] <= bir[bir.length - 1][1] + 0.5) bir[bir.length - 1][1] = Math.max(bir[bir.length - 1][1], iv[1]);
      else bir.push([...iv]);
    }
    // Dolu duvar parçalarını çıkar
    let cur = 0;
    const atS = (s) => [a[0] + ((b[0] - a[0]) * s) / L, a[1] + ((b[1] - a[1]) * s) / L];
    for (const [s0, s1] of bir) {
      if (s0 - cur > 1.2) altParcalar.push([atS(cur), atS(s0)]);
      cur = Math.max(cur, s1);
    }
    if (L - cur > 1.2) altParcalar.push([atS(cur), b]);
  }

  // Geometri üretimi (256 m karolara bölünecek)
  const duvarGeos = [], payandaGeos = [], telGeos = [];
  const duvarMat = new THREE.MeshLambertMaterial({ map: duvarDoku() });
  const payandaMat = new THREE.MeshLambertMaterial({ map: payandaDoku() });
  const telMat = new THREE.MeshLambertMaterial({ map: jiletTelDoku(), transparent: true, alphaTest: 0.25, side: THREE.DoubleSide });

  const addSegWall = (ax, az, bx, bz, u0, u1) => {
    const dx = bx - ax, dz = bz - az, len = Math.hypot(dx, dz);
    if (len < 0.2) return;
    const mx = (ax + bx) / 2, mz = (az + bz) / 2;
    // Bir binanın doğrudan içindeyse duvar çizme (bina dış cephesiyle z-fighting olmasın)
    if (world.topAt(mx, mz) > world.heightAt(mx, mz) + 1.5) return;

    const ya = world.heightAt(ax, az), yb = world.heightAt(bx, bz);
    const nx = (-dz / len) * (DUVAR_T / 2), nz = (dx / len) * (DUVAR_T / 2);
    const ya0 = ya - DUVAR_ALT, ya1 = ya + DUVAR_H, yb0 = yb - DUVAR_ALT, yb1 = yb + DUVAR_H;

    // 4 yüz (ön, arka, üst, iki uç yok — sürekli prizma; eğimli üst kenar araziyi tam izler)
    const p = [
      // +n (dış yüz)
      ax + nx, ya0, az + nz, bx + nx, yb0, bz + nz, bx + nx, yb1, bz + nz, ax + nx, ya1, az + nz,
      // -n (iç yüz)
      bx - nx, yb0, bz - nz, ax - nx, ya0, az - nz, ax - nx, ya1, az - nz, bx - nx, yb1, bz - nz,
      // üst yüz
      ax + nx, ya1, az + nz, bx + nx, yb1, bz + nz, bx - nx, yb1, bz - nz, ax - nx, ya1, az - nz,
    ];
    const uv = [
      u0, 0, u1, 0, u1, 1, u0, 1,
      u0, 0, u1, 0, u1, 1, u0, 1,
      u0, 0.96, u1, 0.96, u1, 1, u0, 1,
    ];
    const ix = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11];
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    duvarGeos.push(g.toNonIndexed());
    g.dispose();

    // Üstte helezon jiletli tel şeridi (2,4 m'de bir tekrar eder)
    const tu0 = (u0 * 12) / 2.4, tu1 = (u1 * 12) / 2.4;
    const tp = [ax, ya1 - 0.02, az, bx, yb1 - 0.02, bz, bx, yb1 + TEL_H, bz, ax, ya1 + TEL_H, az];
    const tuv = [tu0, 0, tu1, 0, tu1, 1, tu0, 1];
    const tg = new THREE.BufferGeometry();
    tg.setAttribute('position', new THREE.Float32BufferAttribute(tp, 3));
    tg.setAttribute('uv', new THREE.Float32BufferAttribute(tuv, 2));
    tg.setIndex([0, 1, 2, 0, 2, 3]);
    tg.computeVertexNormals();
    telGeos.push(tg.toNonIndexed());
    tg.dispose();
  };

  const addPilaster = (x, z, ang) => {
    const y = world.heightAt(x, z);
    if (world.topAt(x, z) > y + 1.5) return;
    const h = PAYANDA_H + DUVAR_ALT;
    const g = new THREE.BoxGeometry(0.95, h, 0.56).rotateY(-ang).translate(x, y - DUVAR_ALT + h / 2, z);
    payandaGeos.push(g.toNonIndexed());
    g.dispose();
  };

  let kumM = 0;
  for (const [a, b] of altParcalar) {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const ang = Math.atan2(dz, dx);
    // 3 m'lik adımlarla arazi eğimini izleyen duvar şeritleri
    const n = Math.max(1, Math.ceil(L / 3.5));
    for (let i = 0; i < n; i++) {
      const f0 = i / n, f1 = (i + 1) / n;
      const ax = a[0] + dx * f0, az = a[1] + dz * f0;
      const bx = a[0] + dx * f1, bz = a[1] + dz * f1;
      const segL = Math.hypot(bx - ax, bz - az);
      addSegWall(ax, az, bx, bz, kumM / 12, (kumM + segL) / 12);
      kumM += segL;
    }
    // 6 m'de bir 3B çıkıntılı beton payandalar (uçlarda da mutlaka payanda)
    const pAdet = Math.max(1, Math.round(L / PAYANDA_ARA));
    for (let i = 0; i <= pAdet; i++) {
      const f = i / pAdet;
      addPilaster(a[0] + dx * f, a[1] + dz * f, ang);
    }
    // Fiziksel çarpışma kutuları (~20 m parçalara bölünür ki yokuşta uçan halı üst kotu doğru olsun)
    const cN = Math.max(1, Math.ceil(L / 20));
    for (let i = 0; i < cN; i++) {
      const f0 = i / cN, f1 = (i + 1) / cN;
      const ax = a[0] + dx * f0, az = a[1] + dz * f0, bx = a[0] + dx * f1, bz = a[1] + dz * f1;
      const mx = (ax + bx) / 2, mz = (az + bz) / 2;
      const yMax = Math.max(world.heightAt(ax, az), world.heightAt(bx, bz), world.heightAt(mx, mz));
      world.addBoxCollider?.(mx, mz, (L / cN) / 2, DUVAR_T / 2 + 0.1, -ang, yMax + PAYANDA_H + TEL_H);
    }
  }

  const root = new THREE.Group();
  root.userData.hepGorunur = true;
  karola(root, duvarGeos, duvarMat, true);
  karola(root, payandaGeos, payandaMat, true);
  karola(root, telGeos, telMat, false);
  scene.add(root);
  return root;
}
