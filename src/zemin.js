// Net zemin çizgileri: genel zemin dokusu metre başına ~2 piksel olduğu için ince çizgiler orada bulanıklaşıyor.
// Burada sahalar kendi yüksek çözünürlüklü dokularıyla, yol/otopark çizgileri ise araziye yapışık ince şeritlerle çizilir.
import * as THREE from 'three';
import { orientedRect, icinde } from './top-ortak.js';

const BEYAZ = 'rgba(255,255,255,0.96)';

// ---------- Saha dokuları (yerel koordinat: u uzun kenar, v enine; metre) ----------
export function sahaOlculeri(a) {
  const r = orientedRect(a.p), sport = a.s || (r.L > 60 ? 'soccer' : '');
  return { r, sport };
}

function futbol(g, L, W, cim) {
  const m = Math.min(2, L * 0.03), l = L - 2 * m, w = W - 2 * m, buyuk = W > 50;
  // Çim: biçilmiş şeritler
  g.fillStyle = cim; g.fillRect(-L / 2, -W / 2, L, W);
  const n = Math.max(8, Math.round(l / 5.5));
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.07)' : 'rgba(255,255,255,0.06)'; g.fillRect(-l / 2 + (i * l) / n, -W / 2, l / n, W); }
  const lw = 0.12;
  g.strokeStyle = BEYAZ; g.fillStyle = BEYAZ; g.lineWidth = lw;
  const rect = (x, z, ww, hh) => g.strokeRect(x, z, ww, hh);
  const nokta = (x, z, r = 0.14) => { g.beginPath(); g.arc(x, z, r, 0, Math.PI * 2); g.fill(); };
  rect(-l / 2, -w / 2, l, w);
  g.beginPath(); g.moveTo(0, -w / 2); g.lineTo(0, w / 2); g.stroke();
  const orta = buyuk ? 9.15 : Math.min(3, w * 0.14);
  g.beginPath(); g.arc(0, 0, orta, 0, Math.PI * 2); g.stroke(); nokta(0, 0);
  const pa = buyuk ? 16.5 : Math.min(6, l * 0.14), pw = buyuk ? 40.3 : Math.min(15, w * 0.55);
  const ga = buyuk ? 5.5 : Math.min(2, l * 0.05), gw = buyuk ? 18.3 : Math.min(8, w * 0.32);
  const pen = buyuk ? 11 : Math.min(6, pa * 0.8), kale = sahaKale(W);
  for (const sd of [-1, 1]) {
    const cx = sd * l / 2;
    rect(sd > 0 ? l / 2 - pa : -l / 2, -pw / 2, pa, pw);
    rect(sd > 0 ? l / 2 - ga : -l / 2, -gw / 2, ga, gw);
    nokta(cx - sd * pen, 0);
    if (buyuk) { // ceza yayı (ceza sahası dışındaki kısım)
      const t = Math.acos((pa - pen) / 9.15);
      g.beginPath(); g.arc(cx - sd * pen, 0, 9.15, sd > 0 ? Math.PI - t : -t, sd > 0 ? Math.PI + t : t); g.stroke();
    }
    for (const sv of [-1, 1]) { // köşe yayları
      const a0 = Math.atan2(-sv, -sd);
      g.beginPath(); g.arc(cx, sv * w / 2, 1, a0 - Math.PI / 4, a0 + Math.PI / 4); g.stroke();
    }
    g.fillRect(cx - 0.06 + sd * 0.06, -kale, 0.12, 2 * kale); // kale çizgisi
  }
}
const sahaKale = (W) => (W > 50 ? 3.66 : 2.5); // top-ortak.js ile aynı: halı sahada kale 5 m

function basket(g, L, W) {
  const l = Math.min(28, L - 1), w = Math.min(15, W - 1);
  // Dış zemin (yeşil sentetik) ve oyun alanı (turuncu-kahve)
  g.fillStyle = '#3f7a5a'; g.fillRect(-L / 2, -W / 2, L, W);
  g.fillStyle = '#b8643a'; g.fillRect(-l / 2, -w / 2, l, w);
  for (const sd of [-1, 1]) { // boyalı alan ve 3'lük içi
    g.fillStyle = '#1d3466'; g.fillRect(sd > 0 ? l / 2 - 5.8 : -l / 2, -2.45, 5.8, 4.9);
  }
  g.fillStyle = '#1d3466'; g.beginPath(); g.arc(0, 0, 1.8, 0, Math.PI * 2); g.fill();
  g.strokeStyle = BEYAZ; g.lineWidth = 0.08;
  g.strokeRect(-l / 2, -w / 2, l, w);
  g.beginPath(); g.moveTo(0, -w / 2); g.lineTo(0, w / 2); g.stroke();
  g.beginPath(); g.arc(0, 0, 1.8, 0, Math.PI * 2); g.stroke();
  for (const sd of [-1, 1]) {
    const uc = sd * l / 2, pota = sd * (l / 2 - 1.575);
    g.strokeRect(sd > 0 ? l / 2 - 5.8 : -l / 2, -2.45, 5.8, 4.9);
    const ft = uc - sd * 5.8;
    g.beginPath(); g.arc(ft, 0, 1.8, 0, Math.PI * 2); g.stroke(); // serbest atış çemberi
    // Üçlük çizgisi: kenarlara paralel düz kısım + yay (FIBA 6,75 m, kenardan 0,9 m)
    const yan = w / 2 - 0.9, t = Math.asin(yan / 6.75), duz = 6.75 * Math.cos(t);
    g.beginPath();
    g.moveTo(uc, -yan); g.lineTo(pota - sd * duz, -yan);
    if (sd > 0) g.arc(pota, 0, 6.75, Math.PI + t, Math.PI - t, true); else g.arc(pota, 0, 6.75, -t, t);
    g.lineTo(uc, yan); g.stroke();
    // Pota altı yarım çember
    g.beginPath(); g.arc(pota, 0, 1.25, sd > 0 ? Math.PI / 2 : -Math.PI / 2, sd > 0 ? 1.5 * Math.PI : Math.PI / 2); g.stroke();
  }
  // Orta yazı
  g.save(); g.scale(1, 1); g.fillStyle = 'rgba(242,182,50,0.85)'; g.font = 'bold 1.6px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.translate(-l / 4, 0); g.rotate(-Math.PI / 2); g.fillText('YTÜ', 0, 0); g.restore();
  g.save(); g.fillStyle = 'rgba(242,182,50,0.85)'; g.font = 'bold 1.6px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.translate(l / 4, 0); g.rotate(Math.PI / 2); g.fillText('YTÜ', 0, 0); g.restore();
}

function tenis(g, L, W) {
  const l = Math.min(23.77, L - 2), w = Math.min(10.97, W - 2), sw = Math.min(8.23, w);
  g.fillStyle = '#5d8f6a'; g.fillRect(-L / 2, -W / 2, L, W);
  g.fillStyle = '#3d6fa8'; g.fillRect(-l / 2, -w / 2, l, w);
  g.strokeStyle = BEYAZ; g.lineWidth = 0.08;
  g.strokeRect(-l / 2, -w / 2, l, w); g.strokeRect(-l / 2, -sw / 2, l, sw);
  g.beginPath(); g.moveTo(-6.4, 0); g.lineTo(6.4, 0); g.moveTo(-6.4, -sw / 2); g.lineTo(-6.4, sw / 2); g.moveTo(6.4, -sw / 2); g.lineTo(6.4, sw / 2);
  g.moveTo(-l / 2, 0); g.lineTo(-l / 2 + 0.15, 0); g.moveTo(l / 2, 0); g.lineTo(l / 2 - 0.15, 0); g.stroke();
  g.strokeStyle = 'rgba(30,30,30,.9)'; g.lineWidth = 0.1; g.beginPath(); g.moveTo(0, -w / 2 - 0.9); g.lineTo(0, w / 2 + 0.9); g.stroke(); // file gölgesi
}

function voleybol(g, L, W) {
  g.fillStyle = '#c98f55'; g.fillRect(-L / 2, -W / 2, L, W);
  g.strokeStyle = BEYAZ; g.lineWidth = 0.08;
  g.strokeRect(-9, -4.5, 18, 9); g.beginPath(); g.moveTo(0, -4.5); g.lineTo(0, 4.5); g.moveTo(-3, -4.5); g.lineTo(-3, 4.5); g.moveTo(3, -4.5); g.lineTo(3, 4.5); g.stroke();
}

function sahaDokusu(a, r, sport, maxTex) {
  const L = r.L, W = r.W;
  const S = Math.min(40, maxTex / L); // piksel/metre
  const cv = document.createElement('canvas'); cv.width = Math.ceil(L * S); cv.height = Math.ceil(W * S);
  const g = cv.getContext('2d');
  g.setTransform(S, 0, 0, S, (L / 2) * S, (W / 2) * S);
  if (sport === 'soccer') futbol(g, r.L, r.W, a.s ? '#4e9a5b' : '#4e9a5b');
  else if (sport === 'basketball') basket(g, r.L, r.W);
  else if (sport === 'tennis' || sport === 'padel') tenis(g, r.L, r.W);
  else if (sport === 'volleyball') voleybol(g, r.L, r.W);
  else { g.fillStyle = '#4e9a5b'; g.fillRect(-r.L / 2, -r.W / 2, r.L, r.W); g.strokeStyle = BEYAZ; g.lineWidth = 0.12; g.strokeRect(-r.L / 2 + 1, -r.W / 2 + 1, r.L - 2, r.W - 2); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return { t, L, W };
}

// ---------- Araziye yapışık şeritler ----------
// Katman: ortak köşeli (indeksli) tek geometri; { pos: [], idx: [] }
const katman = () => ({ pos: [], idx: [] });
function serit(out, pts, gen, heightAt, yuk = 0.19, adim = 2) {
  // pts: [[x,z],...] boyunca, gen genişliğinde; arazi her `adim` m'de örneklenir
  const ornek = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / adim));
    for (let k = i ? 1 : 0; k <= n; k++) ornek.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  if (ornek.length < 2) return;
  // Enine de böl (geniş yolda arazi şeridin ortasından çıkmasın)
  const C = Math.max(1, Math.ceil(gen / 3)), taban = out.pos.length / 3, P = [];
  for (let i = 0; i < ornek.length; i++) {
    const cur = ornek[i], prev = ornek[Math.max(0, i - 1)], next = ornek[Math.min(ornek.length - 1, i + 1)];
    let dx = next[0] - prev[0], dz = next[1] - prev[1], d = Math.hypot(dx, dz);
    const l1 = Math.hypot(cur[0] - prev[0], cur[1] - prev[1]), l2 = Math.hypot(next[0] - cur[0], next[1] - cur[1]);
    // Keskin geri dönüş / kapalı uçta normal sivri üçgen fırlatmasın
    if (d < 0.25 || (l1 > 0.05 && l2 > 0.05 && d < 0.55 * (l1 + l2))) {
      if (l2 > 0.05) { dx = next[0] - cur[0]; dz = next[1] - cur[1]; d = l2; }
      else { dx = cur[0] - prev[0]; dz = cur[1] - prev[1]; d = l1 || 1; }
    }
    dx /= d || 1; dz /= d || 1;
    const [x, z] = cur;
    for (let j = 0; j <= C; j++) { const f = (j / C - 0.5) * gen, X = x - dz * f, Z = z + dx * f, Y = heightAt(X, Z) + yuk; out.pos.push(X, Y, Z); P.push([X, Z]); }
  }
  // Üçgenler yukarı baksın (ışık doğru düşsün)
  const ucgen = (a, b, c) => { const ny = (P[b][1] - P[a][1]) * (P[c][0] - P[a][0]) - (P[b][0] - P[a][0]) * (P[c][1] - P[a][1]); if (ny >= 0) out.idx.push(taban + a, taban + b, taban + c); else out.idx.push(taban + a, taban + c, taban + b); };
  for (let i = 0; i < ornek.length - 1; i++) for (let j = 0; j < C; j++) { const a = i * (C + 1) + j, b = a + 1, c = a + C + 1, e = c + 1; ucgen(a, b, c); ucgen(c, b, e); }
}
// Yol uçlarını yuvarlatan disk (kavşaklarda boşluk kalmasın)
function disk(out, x, z, r, heightAt, yuk) {
  const N = 12, t = out.pos.length / 3;
  out.pos.push(x, heightAt(x, z) + yuk, z);
  for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; out.pos.push(px, heightAt(px, pz) + yuk, pz); }
  for (let i = 0; i < N; i++) out.idx.push(t, t + 1 + ((i + 1) % N), t + 1 + i); // yukarı bakan sıra
}
function birlesik(k, renk, ofset) {
  const ge = new THREE.BufferGeometry();
  ge.setAttribute('position', new THREE.Float32BufferAttribute(k.pos, 3));
  const n = new Float32Array(k.pos.length); for (let i = 1; i < n.length; i += 3) n[i] = 1; // hepsi yukarı
  ge.setAttribute('normal', new THREE.BufferAttribute(n, 3));
  const mat = new THREE.MeshLambertMaterial({ color: renk, polygonOffset: true, polygonOffsetFactor: ofset, polygonOffsetUnits: ofset });
  // 512 m'lik karolara böl: köşeler ortak, her karonun kendi indeksi ve sınır kutusu → görünmeyen karo çizilmez
  const K = 512, kova = new Map(), p = k.pos;
  for (let i = 0; i < k.idx.length; i += 3) {
    const a = k.idx[i] * 3, anahtar = Math.floor(p[a] / K) + ',' + Math.floor(p[a + 2] / K);
    let b = kova.get(anahtar); if (!b) kova.set(anahtar, (b = [])); b.push(k.idx[i], k.idx[i + 1], k.idx[i + 2]);
  }
  const grup = new THREE.Group();
  for (const ix of kova.values()) {
    const g = new THREE.BufferGeometry(), kutu = new THREE.Box3(), v = new THREE.Vector3();
    g.setAttribute('position', ge.getAttribute('position')); g.setAttribute('normal', ge.getAttribute('normal'));
    for (const i of ix) kutu.expandByPoint(v.set(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]));
    g.setIndex(ix); g.boundingBox = kutu; g.boundingSphere = kutu.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(g, mat); mesh.receiveShadow = true; grup.add(mesh);
  }
  return grup;
}
// Polylinedan kesikli parçalar
function kesikli(pts, dolu, bos) {
  const out = []; let cur = [], durum = true, kalan = dolu;
  for (let i = 0; i < pts.length - 1; i++) {
    let [ax, az] = pts[i]; const [bx, bz] = pts[i + 1]; let d = Math.hypot(bx - ax, bz - az);
    if (durum && !cur.length) cur.push([ax, az]);
    while (d > 0) {
      const s = Math.min(d, kalan), f = s / d; const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
      if (durum) cur.push([x, z]);
      ax = x; az = z; d -= s; kalan -= s;
      if (kalan <= 1e-6) { if (durum) { out.push(cur); cur = []; } durum = !durum; kalan = durum ? dolu : bos; if (durum) cur.push([ax, az]); }
    }
  }
  if (durum && cur.length > 1) out.push(cur);
  return out;
}
// Araziye yapışık çokgen alanı (otopark vb. net asfalt kaplama için)
function alanDrapeli(out, pts, heightAt, yuk = 0.13) {
  const dense = [];
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length], d = Math.hypot(bx - ax, bz - az);
    const n = Math.max(1, Math.ceil(d / 4));
    for (let k = 0; k < n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  if (dense.length < 3) return;
  const contour = dense.map(([x, z]) => new THREE.Vector2(x, z));
  if (THREE.ShapeUtils.isClockWise(contour)) contour.reverse();
  const tris = THREE.ShapeUtils.triangulateShape(contour, []);
  const taban = out.pos.length / 3;
  for (const v of contour) out.pos.push(v.x, heightAt(v.x, v.y) + yuk, v.y);
  for (const [a, b, c] of tris) {
    const pa = contour[a], pb = contour[b], pc = contour[c];
    const ny = (pb.y - pa.y) * (pc.x - pa.x) - (pb.x - pa.x) * (pc.y - pa.y);
    if (ny >= 0) out.idx.push(taban + a, taban + b, taban + c);
    else out.idx.push(taban + a, taban + c, taban + b);
  }
}
// Polyline'ı yana kaydır
function kaydir(pts, o) {
  return pts.map(([x, z], i) => {
    const [px, pz] = pts[Math.max(0, i - 1)], [nx, nz] = pts[Math.min(pts.length - 1, i + 1)];
    let dx = nx - px, dz = nz - pz; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
    return [x - dz * o, z + dx * o];
  });
}

export function zeminCizgileri(data, heightAt, renderer) {
  const g = new THREE.Group();
  const maxTex = Math.min(2048, renderer.capabilities.maxTextureSize);
  // Sahalar: düz platformun üstünde kendi dokusuyla
  for (const a of data.areas) {
    if (a.k !== 'pitch') continue;
    const { r, sport } = sahaOlculeri(a);
    const { t, L, W } = sahaDokusu(a, r, sport, maxTex);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(L, W).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    const y = a.y !== undefined ? Math.max(a.y, heightAt(r.x, r.z)) : heightAt(r.x, r.z);
    m.position.set(r.x, y + 0.03, r.z); m.rotation.y = -r.a; m.receiveShadow = true;
    g.add(m);
  }
  // Asfalt ve bordür: zemin dokusunda kenarları bulanık kalıyordu; araziye yapışık keskin şeritler
  // (doku altta kalır; şerit ondan biraz geniş çizilir ki bulanık hale görünmesin)
  const bordur = katman(), asfalt = katman(), yaya = katman(), merdiven = katman(), basamak = katman();
  for (const r of data.roads) {
    if (r.p.length < 2) continue;
    if (r.k === 'pedestrian' && r.l >= 2) continue; // Metro üst geçidi ve spiral rampalar 3B olarak a-kapisi.js'de çizilir
    // Eğitim kapalı otopark rampasının ilk segmenti (-440.4,-330.7) araziye saplanıyordu: src/egitim-otopark.js çizer
    const pts = r.k === 'service' && Math.hypot(r.p[0][0] + 440.4, r.p[0][1] + 330.7) < 2 && r.p.length > 2 ? r.p.slice(1) : r.p;
    const arac = r.w >= 5 && r.k !== 'pedestrian';
    if (arac) {
      // arazi ızgarası 4 m: boyuna 4 m örnek yeterli
      for (const sd of [-1, 1]) serit(bordur, kaydir(pts, sd * (r.w / 2 + 0.5)), 1.4, heightAt, 0.12, 4); // yalnız kenar bantları
      serit(asfalt, pts, r.w, heightAt, 0.15, 4);
      for (const [x, z] of [pts[0], pts[pts.length - 1]]) { disk(bordur, x, z, r.w / 2 + 1.1, heightAt, 0.12); disk(asfalt, x, z, r.w / 2, heightAt, 0.15); }
    } else if (r.k === 'steps') {
      // Merdiven: taş zemin + her 0,45 m'de bir koyu basamak ağzı (iki yanda 5 cm pay)
      serit(merdiven, pts, r.w + 0.3, heightAt, 0.11, 1);
      for (const k of kesikli(pts, 0.12, 0.33)) serit(basamak, k, r.w * 0.9, heightAt, 0.14, 1);
    } else {
      serit(yaya, pts, r.w + 0.4, heightAt, 0.1, 4);
      for (const [x, z] of [pts[0], pts[pts.length - 1]]) disk(yaya, x, z, r.w / 2 + 0.2, heightAt, 0.1);
    }
  }
  if (yaya.idx.length) g.add(birlesik(yaya, 0xe2d8c3, -1));
  if (bordur.idx.length) g.add(birlesik(bordur, 0xd9d4c8, -1.5));
  // Tüm otoparklar: bulanık yer dokusu yerine araziye yapışık net asfalt + açık gri beton bordür
  const otoAsfalt = katman(), otoBordur = katman();
  for (const a of data.areas) if (a.k === 'parking' && a.p.length >= 3) {
    alanDrapeli(otoAsfalt, a.p, heightAt, 0.13);
    serit(otoBordur, [...a.p, a.p[0]], 0.48, heightAt, 0.135, 3);
  }
  if (otoAsfalt.idx.length) g.add(birlesik(otoAsfalt, 0x5c6067, -1.6));
  if (otoBordur.idx.length) g.add(birlesik(otoBordur, 0xc7c6bf, -1.8));
  if (asfalt.idx.length) g.add(birlesik(asfalt, 0x575b62, -2));
  if (merdiven.idx.length) g.add(birlesik(merdiven, 0xbdb29d, -1.5));
  if (basamak.idx.length) g.add(birlesik(basamak, 0x7d725f, -2.5));
  // Yol şeritleri ve otopark çizgileri: tek birleşik geometri
  const parcalar = katman();
  const veh = data.roads.filter((r) => r.w >= 7 && r.k !== 'pedestrian' && r.p.length > 1);
  for (const r of veh) {
    for (const k of kesikli(r.p, 3, 5)) serit(parcalar, k, 0.18, heightAt);
    for (const sd of [-1, 1]) serit(parcalar, kaydir(r.p, sd * (r.w / 2 - 0.35)), 0.14, heightAt, 0.19, 4);
  }
  for (const a of data.areas) if (a.k === 'parking') {
    const r = orientedRect(a.p), c = Math.cos(r.a), s = Math.sin(r.a);
    const at = (u, v) => [r.x + u * c - v * s, r.z + u * s + v * c];
    const egitimNE = Math.hypot(r.x + 414.2, r.z + 407.8) < 18;
    if (egitimNE) {
      // Eğitim Fakültesi önü açılı çapraz otopark cepleri (Google Maps referansı)
      for (let u = -r.L / 2 + 2.5; u < r.L / 2 - 2.5; u += 2.8) {
        const p0 = at(u, -r.W / 2 + 0.6), p1 = at(u + 2.4, -r.W / 2 + 5.6);
        if (icinde(...p0, a.p) && icinde(...p1, a.p)) serit(parcalar, [p0, p1], 0.13, heightAt, 0.16);
      }
    } else {
      for (let u = -r.L / 2 + 1.4; u < r.L / 2; u += 2.6) for (const sv of [-1, 1]) {
        const p0 = at(u, sv * r.W / 2 * 0.92), p1 = at(u, sv * (r.W / 2 - 4.9));
        if (r.W < 11.5 && sv > 0) continue; // dar otoparkta tek sıra
        if (icinde(...p0, a.p) && icinde(...p1, a.p)) serit(parcalar, [p0, p1], 0.13, heightAt, 0.16);
      }
    }
  }
  if (parcalar.idx.length) g.add(birlesik(parcalar, 0xf4f4ef, -3));
  return g;
}
