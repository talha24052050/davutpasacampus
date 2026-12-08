// OSM + yükseklik verisinden sahne verisi üretir:
//   public/campus-data.json  (binalar, yollar, alanlar, ağaçlar, duvarlar, arazi bilgisi)
//   public/terrain.bin       (Int16 desimetre yükseklik ızgarası)
//   data/terrain-preview.png (kontrol görseli)
// Kaynaklar: © OpenStreetMap katkıcıları (ODbL); Tilezen/Mapzen Terrain Tiles (SRTM, USGS)
// Kullanım: node scripts/fetch-dem.mjs && node scripts/build-data.mjs
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { decodePng } from './fetch-dem.mjs';

const CAMPUS_WAY = 666081501;
const DEM_Z = 15;
const STEP = 4; // arazi ızgara aralığı (m)
const rd = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url)));
const elements = [...rd('../data/osm-raw.json').elements, ...rd('../data/osm-extra.json').elements];

// ---------- Projeksiyon ----------
const campusEl = elements.find((e) => e.type === 'way' && e.id === CAMPUS_WAY);
const b0 = campusEl.bounds;
const LAT0 = (b0.minlat + b0.maxlat) / 2, LON0 = (b0.minlon + b0.maxlon) / 2;
const M_LAT = 111320, M_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180);
const proj = (p) => [+((p.lon - LON0) * M_LON).toFixed(1), +(-(p.lat - LAT0) * M_LAT).toFixed(1)];
const unproj = (x, z) => [LAT0 - z / M_LAT, LON0 + x / M_LON];
const ring = (g) => { const pts = g.map(proj); const a = pts[0], z = pts[pts.length - 1]; if (pts.length > 1 && a[0] === z[0] && a[1] === z[1]) pts.pop(); return pts; };

// ---------- Geometri yardımcıları ----------
const inPoly = (x, z, poly) => {
  let s = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i], [xj, zj] = poly[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) s = !s;
  }
  return s;
};
const centroid = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
const area = (pts) => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return Math.abs(a / 2); };
const segDist = (px, pz, ax, az, bx, bz) => {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
  const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
  return [Math.hypot(px - ax - t * dx, pz - az - t * dz), t];
};
const polyDist = (x, z, poly) => { let d = Infinity; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) d = Math.min(d, segDist(x, z, poly[j][0], poly[j][1], poly[i][0], poly[i][1])[0]); return d; };
const smooth = (e0, e1, x) => { const t = Math.max(0, Math.min(1, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
const bbox = (pts) => { const xs = pts.map((p) => p[0]), zs = pts.map((p) => p[1]); return [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)]; };

const campus = ring(campusEl.geometry);
const [cx0, cx1, cz0, cz1] = bbox(campus);
const R = 250;
const box = { minX: cx0 - R, maxX: cx1 + R, minZ: cz0 - R, maxZ: cz1 + R };
const inBox = ([x, z]) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;

// ---------- Yükseklik ızgarası ----------
const PAD = 60;
const X0 = Math.floor((box.minX - PAD) / STEP) * STEP, Z0 = Math.floor((box.minZ - PAD) / STEP) * STEP;
const NX = Math.ceil((box.maxX + PAD - X0) / STEP) + 1, NZ = Math.ceil((box.maxZ + PAD - Z0) / STEP) + 1;
const tiles = new Map();
function demRaw(lat, lon) { // çift doğrusal örnekleme
  const n = 2 ** DEM_Z, fx = ((lon + 180) / 360) * n * 256 - 0.5, r = (lat * Math.PI) / 180;
  const fy = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n * 256 - 0.5;
  const px = (X, Y) => {
    const tx = Math.floor(X / 256), ty = Math.floor(Y / 256), k = `${tx}_${ty}`;
    if (!tiles.has(k)) tiles.set(k, decodePng(readFileSync(new URL(`../data/dem/${DEM_Z}_${k}.png`, import.meta.url))));
    const t = tiles.get(k), i = ((Y - ty * 256) * 256 + (X - tx * 256)) * t.bpp;
    return t.data[i] * 256 + t.data[i + 1] + t.data[i + 2] / 256 - 32768;
  };
  const x = Math.floor(fx), y = Math.floor(fy), u = fx - x, v = fy - y;
  return (px(x, y) * (1 - u) + px(x + 1, y) * u) * (1 - v) + (px(x, y + 1) * (1 - u) + px(x + 1, y + 1) * u) * v;
}
let H = new Float32Array(NX * NZ);
for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) H[j * NX + i] = demRaw(...unproj(X0 + i * STEP, Z0 + j * STEP));
// Gauss yumuşatma (σ ≈ 8 m): 30 m kaynak verinin basamaklarını giderir
function blur(src, sigma) {
  const r = Math.ceil(sigma * 3), k = []; let s = 0;
  for (let i = -r; i <= r; i++) { const w = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(w); s += w; }
  k.forEach((w, i) => (k[i] = w / s));
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let a = 0; for (let o = -r; o <= r; o++) a += src[j * NX + Math.min(NX - 1, Math.max(0, i + o))] * k[o + r]; tmp[j * NX + i] = a; }
  for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { let a = 0; for (let o = -r; o <= r; o++) a += tmp[Math.min(NZ - 1, Math.max(0, j + o)) * NX + i] * k[o + r]; out[j * NX + i] = a; }
  return out;
}
H = blur(H, 8 / STEP);
const H_NATURAL = H.slice();
const sampleH = (arr, x, z) => {
  const fx = Math.max(0, Math.min(NX - 1.001, (x - X0) / STEP)), fz = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / STEP));
  const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * NX + i;
  return (arr[a] * (1 - u) + arr[a + 1] * u) * (1 - v) + (arr[a + NX] * (1 - u) + arr[a + NX + 1] * u) * v;
};
const cellRange = (x0, x1, z0, z1) => [Math.max(0, Math.floor((x0 - X0) / STEP)), Math.min(NX - 1, Math.ceil((x1 - X0) / STEP)), Math.max(0, Math.floor((z0 - Z0) / STEP)), Math.min(NZ - 1, Math.ceil((z1 - Z0) / STEP))];

// ---------- OSM nesneleri ----------
const buildings = [], roads = [], areas = [], trees = [], walls = [];
const levelsH = (t, inC) => {
  if (t.height) { const h = parseFloat(t.height); if (h > 0) return Math.min(h, 80); }
  const lv = parseFloat(t['building:levels']); if (lv > 0) return Math.min(lv, 25) * 3.3 + 1;
  if (/roof|kiosk|shed|hut|container/.test(t.building)) return 3.5;
  return inC ? 10.9 : 13;
};
const AREA_KIND = (t) =>
  t.natural === 'water' || t.leisure === 'swimming_pool' ? 'water' :
  t.leisure === 'pitch' ? 'pitch' : t.leisure === 'track' ? 'track' : t.leisure === 'stadium' || t.leisure === 'sports_centre' ? 'sport' :
  t.amenity === 'parking' ? 'parking' :
  t.natural === 'wood' || t.landuse === 'forest' ? 'wood' :
  t.leisure === 'playground' ? 'playground' :
  t.leisure === 'park' || t.leisure === 'garden' || t.landuse === 'grass' || t.landuse === 'meadow' || t.natural === 'scrub' ? 'grass' : null;
const ROAD_W = { primary: 14, primary_link: 8, secondary: 11, secondary_link: 7, tertiary: 9, tertiary_link: 6, residential: 7, unclassified: 7,
  living_street: 5, service: 5, pedestrian: 5, footway: 2.4, cycleway: 2.4, path: 2, steps: 2.4, track: 3.5 };

// Çok parçalı ilişki üyelerini uç uca ekleyerek kapalı halkalara birleştir
function joinRings(geoms) {
  const segs = geoms.map((g) => g.map((p) => [p.lat, p.lon]));
  const same = (a, b) => Math.abs(a[0] - b[0]) < 1e-9 && Math.abs(a[1] - b[1]) < 1e-9;
  const rings = [];
  while (segs.length) {
    let cur = segs.shift();
    let grew = true;
    while (!same(cur[0], cur[cur.length - 1]) && grew) {
      grew = false;
      for (let i = 0; i < segs.length; i++) {
        const s = segs[i], end = cur[cur.length - 1];
        if (same(end, s[0])) cur = cur.concat(s.slice(1));
        else if (same(end, s[s.length - 1])) cur = cur.concat(s.slice(0, -1).reverse());
        else continue;
        segs.splice(i, 1); grew = true; break;
      }
    }
    if (cur.length >= 4) rings.push(ring(cur.map(([lat, lon]) => ({ lat, lon }))));
  }
  return rings;
}
const ROOF_SHAPES = /hipped|gabled|pyramidal|half-hipped|mansard|gambrel/;
// Kaynaklı elle düzeltmeler (data/overrides.json): OSM id → özellikler
const OVERRIDES = rd('../data/overrides.json').buildings;
// Çakışan ya da kampüste bulunmayan OSM yapı kayıtları (18001 TM trafo, Tarihi Hamam'ı kesen 525244085, çakışan çatı 624678130)
const SKIP_BUILDINGS = new Set([1159893747, 525244085, 624678130]);

for (const e of elements) {
  const t = e.tags || {};
  if (e.type === 'node' && t.natural === 'tree') { const p = proj(e); if (inBox(p) && !inPoly(p[0], p[1], campus)) trees.push(p); continue; }
  const members = e.type === 'relation' ? (e.members || []).filter((m) => m.geometry) : [];
  const outers = e.type === 'relation' ? joinRings(members.filter((m) => m.role === 'outer').map((m) => m.geometry)) : e.geometry ? [ring(e.geometry)] : [];
  if (!outers.length || e.id === CAMPUS_WAY || SKIP_BUILDINGS.has(e.id)) continue;
  if (t.building) {
    const inners = e.type === 'relation' ? joinRings(members.filter((m) => m.role === 'inner').map((m) => m.geometry)) : [];
    for (const pts of outers) {
      if (pts.length < 3) continue;
      const c = centroid(pts); if (!inBox(c)) continue;
      const ic = inPoly(c[0], c[1], campus);
      if (!ic && area(pts) < 25) continue;
      const total = levelsH(t, ic);
      const o = { id: e.id, p: pts, h: total, c: ic ? 1 : 0 };
      const holes = inners.filter((hp) => hp.length >= 3 && inPoly(...centroid(hp), pts));
      if (holes.length) o.ho = holes;
      if (ic && (t.name || t['name:tr'])) o.n = t.name || t['name:tr'];
      if (t.historic || /Kışla|Hamam|Otağ/.test(t.name || '')) o.r = 1;
      if (ROOF_SHAPES.test(t['roof:shape'] || '')) {
        const rh = parseFloat(t['roof:height']) || (parseFloat(t['roof:levels']) || 1) * 2.6;
        o.rs = 'h'; o.rh = +rh.toFixed(1);
        if (t.height) o.h = +Math.max(3, total - rh).toFixed(1); // OSM height = toplam yükseklik
      } else if (!ic && !t['roof:shape']) {
        // Çevre mahalle: İstanbul'daki gibi yaklaşık üçte biri kiremit kırma çatı (stilizasyon)
        let s = e.id % 2147483647; s = (s * 16807) % 2147483647;
        if (s % 3 === 0 && area(pts) < 900) { o.rs = 'h'; o.rh = 2.4; }
      }
      const ov = OVERRIDES[e.id];
      if (ov) for (const [k, v] of Object.entries(ov)) if (k !== 'kaynak' && k !== 'not') o[k] = v;
      // kes: {kenar i, oran f, ...}: dikdörtgen ayak izini i. kenara paralel keserek o kenar tarafında ayrı bir ek bina oluştur
      if (o.kes && o.p.length === 4) {
        const { kenar: i, oran: f, ...ek } = o.kes; delete o.kes;
        const P = o.p, a = P[i], b = P[(i + 1) % 4], c = P[(i + 2) % 4], d = P[(i + 3) % 4];
        const lerp = (p, q) => [+(p[0] + (q[0] - p[0]) * f).toFixed(1), +(p[1] + (q[1] - p[1]) * f).toFixed(1)];
        const a2 = lerp(a, d), b2 = lerp(b, c);
        buildings.push({ id: `${o.id}-ek`, p: [a, b, b2, a2], h: o.h, c: o.c, ...ek });
        o.p = [a2, b2, c, d];
      } else delete o.kes;
      buildings.push(o);
    }
    continue;
  }
  if (e.type !== 'way') continue;
  if (t.highway) {
    const w = ROAD_W[t.highway]; if (!w) continue;
    const pts = e.geometry.map(proj); if (!pts.some(inBox)) continue;
    const r = { p: pts, w, k: t.highway };
    if (t.bridge === 'yes' || t.tunnel === 'yes' || (t.layer && +t.layer !== 0)) r.l = +t.layer || (t.bridge ? 1 : -1);
    roads.push(r);
    continue;
  }
  if (t.barrier && /wall|retaining_wall|fence/.test(t.barrier)) { const pts = e.geometry.map(proj); if (pts.some(inBox)) walls.push({ p: pts, k: t.barrier }); continue; }
  const k = AREA_KIND(t);
  if (k) {
    const pts = ring(e.geometry); if (pts.length < 3 || !inBox(centroid(pts))) continue;
    const a = { k, p: pts }; if (t.sport) a.s = t.sport.split(';')[0];
    areas.push(a);
    if (k === 'wood' || k === 'grass') { // kampüs dışı ağaçlık ve parklara ağaç serpiştir (kampüs içi uydu tespitinden gelir)
      const n = Math.min(400, Math.floor(area(pts) / (k === 'wood' ? 70 : 600)));
      let seed = e.id % 2147483647; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      const [x0, x1, z0, z1] = bbox(pts);
      for (let i = 0, tries = 0; i < n && tries < n * 6; tries++) { const q = [+(x0 + rnd() * (x1 - x0)).toFixed(1), +(z0 + rnd() * (z1 - z0)).toFixed(1)]; if (inPoly(q[0], q[1], pts) && !inPoly(q[0], q[1], campus)) { trees.push(q); i++; } }
    }
  }
}

// ---------- Çift kayıtlar: aynı ayak izine sahip binaları birleştir ----------
{
  const sig = (b) => { const [x0, x1, z0, z1] = bbox(b.p); return [x0, x1, z0, z1, area(b.p)]; };
  const drop = new Set();
  for (let i = 0; i < buildings.length; i++) {
    if (drop.has(i)) continue;
    const a = buildings[i], sa = sig(a);
    for (let j = i + 1; j < buildings.length; j++) {
      if (drop.has(j)) continue;
      const b = buildings[j], sb = sig(b);
      if (sa.slice(0, 4).every((v, k) => Math.abs(v - sb[k]) < 1.5) && Math.abs(sa[4] - sb[4]) < sa[4] * 0.03) {
        const keep = OVERRIDES[b.id] || (b.n && !a.n) ? b : a, lose = keep === a ? b : a;
        if (!keep.n && lose.n) keep.n = lose.n;
        if (!keep.ho && lose.ho) keep.ho = lose.ho;
        if (!OVERRIDES[keep.id]) keep.h = Math.max(keep.h, lose.h);
        drop.add(keep === a ? j : i);
        if (keep !== a) break;
      }
    }
  }
  const before = buildings.length;
  const kept = buildings.filter((_, i) => !drop.has(i));
  buildings.length = 0; buildings.push(...kept);
  console.log(`çift kayıt: ${before - buildings.length} bina birleştirildi`);
}

// ---------- Teraslar: sahalar ve binalar kendi kotunda düz platform ----------
function platform(pts, falloff, fixedH) {
  const [x0, x1, z0, z1] = bbox(pts);
  const [i0, i1, j0, j1] = cellRange(x0 - falloff, x1 + falloff, z0 - falloff, z1 + falloff);
  let h = fixedH;
  if (h === undefined) { // platform kotu = ayak izi içindeki doğal arazinin ortalaması
    let s = 0, n = 0;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = X0 + i * STEP, z = Z0 + j * STEP; if (inPoly(x, z, pts)) { s += H_NATURAL[j * NX + i]; n++; } }
    const c = centroid(pts);
    h = n ? s / n : sampleH(H_NATURAL, c[0], c[1]);
  }
  for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
    const x = X0 + i * STEP, z = Z0 + j * STEP;
    const w = inPoly(x, z, pts) ? 1 : 1 - smooth(0, falloff, polyDist(x, z, pts));
    if (w > 0) H[j * NX + i] += (h - H[j * NX + i]) * w;
  }
  return h;
}
const sportAreas = areas.filter((a) => /pitch|track|sport/.test(a.k)).sort((a, b) => area(b.p) - area(a.p));
for (const a of sportAreas) a.y = platform(a.p, 12); // büyükten küçüğe: içteki saha dıştaki tesis kotunu ezer
for (const b of buildings) b.b = platform(b.p, b.c ? 5 : 3);

// ---------- Yollar: boyuna yumuşatılmış profil, yarma/dolgu ----------
const vehicle = roads.filter((r) => r.w >= 5 && r.l === undefined);
const accW = new Float32Array(NX * NZ), accWH = new Float32Array(NX * NZ), maxW = new Float32Array(NX * NZ);
for (const r of vehicle) {
  const dense = [];
  for (let i = 0; i < r.p.length - 1; i++) {
    const [ax, az] = r.p[i], [bx, bz] = r.p[i + 1], n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 4));
    for (let k = 0; k < n; k++) dense.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  dense.push(r.p[r.p.length - 1]);
  const raw = dense.map(([x, z]) => sampleH(H_NATURAL, x, z));
  const prof = raw.map((_, i) => { let s = 0, n = 0; for (let o = -4; o <= 4; o++) { const q = i + o; if (q >= 0 && q < raw.length) { s += raw[q]; n++; } } return s / n; });
  const hw = r.w / 2 + 0.5, fall = 6;
  for (let s = 0; s < dense.length - 1; s++) {
    const [ax, az] = dense[s], [bx, bz] = dense[s + 1];
    const [i0, i1, j0, j1] = cellRange(Math.min(ax, bx) - hw - fall, Math.max(ax, bx) + hw + fall, Math.min(az, bz) - hw - fall, Math.max(az, bz) + hw + fall);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const [d, t] = segDist(X0 + i * STEP, Z0 + j * STEP, ax, az, bx, bz);
      const w = d <= hw ? 1 : 1 - smooth(hw, hw + fall, d);
      if (w <= 0) continue;
      const k = j * NX + i;
      accW[k] += w; accWH[k] += w * (prof[s] + (prof[s + 1] - prof[s]) * t); maxW[k] = Math.max(maxW[k], w);
    }
  }
}
for (let k = 0; k < H.length; k++) if (accW[k] > 0) H[k] += (accWH[k] / accW[k] - H[k]) * maxW[k];
// Bina platformları yol kesişimlerinde bozulmasın: bina içlerini tekrar sabitle
for (const b of buildings) platform(b.p, 0.01, b.b);

// (Merkez Kütüphanesi ve Tarihi Hamam çukur avluları terrainMesh shader kesimi + walkSurface ile sağlanır)

// ---------- Duvarlar: üst kotu iki yandaki zeminden ----------
for (const w of walls) {
  w.y = w.p.map(([x, z]) => +sampleH(H, x, z).toFixed(2));
  w.t = w.k === 'fence' ? 1.8 : w.k === 'wall' ? 2.2 : 1.0;
}

// ---------- Çıktı ----------
let hmin = Infinity; for (const v of H) hmin = Math.min(hmin, v);
const H0 = Math.floor(hmin);
const bin = new Int16Array(H.length);
for (let k = 0; k < H.length; k++) bin[k] = Math.round((H[k] - H0) * 10);
writeFileSync(new URL('../public/terrain.bin', import.meta.url), Buffer.from(bin.buffer));
const rel = (v) => +(v - H0).toFixed(2);
for (const b of buildings) b.b = rel(b.b);
for (const a of areas) if (a.y !== undefined) a.y = rel(a.y);
for (const w of walls) w.y = w.y.map(rel);

// Kampüs içi gerçek uydu tespiti ağaçları (data/campus-trees.json)
const satTreeUrl = new URL('../data/campus-trees.json', import.meta.url);
if (existsSync(satTreeUrl)) {
  const satTrees = JSON.parse(readFileSync(satTreeUrl, 'utf8')).trees || [];
  for (const t of satTrees) if (inBox(t) && inPoly(t[0], t[1], campus)) trees.push(t);
}

// Süslenebilir büyük ağaçlar (overrides.json → susAgaclari); çevresindeki küçük ağaçları kaldır
const ovAll = rd('../data/overrides.json');
const bigTrees = (ovAll.susAgaclari || []).map((t) => ({ ad: t.ad, x: t.x, z: t.z, h: t.h, r: t.r }));
for (const t of bigTrees) for (let i = trees.length - 1; i >= 0; i--) if (Math.hypot(trees[i][0] - t.x, trees[i][1] - t.z) < t.r + 4) trees.splice(i, 1);
const duraklar = (ovAll.duraklar || []).map((d) => ({ id: d.id, ad: d.ad, x: d.x, z: d.z, r: d.r || 0 }));
for (const d of duraklar) for (let i = trees.length - 1; i >= 0; i--) if (Math.hypot(trees[i][0] - d.x, trees[i][1] - d.z) < 4) trees.splice(i, 1);

const lib = buildings.find((x) => /Kütüphane/.test(x.n || ''));
const spawn = lib ? [+centroid(lib.p)[0].toFixed(1), +(centroid(lib.p)[1] + 45).toFixed(1)] : centroid(campus);
const out = {
  attribution: '© OpenStreetMap contributors (ODbL) · Terrain: Tilezen/Mapzen, SRTM (USGS)',
  origin: [LAT0, LON0], box, campus, spawn,
  terrain: { x0: X0, z0: Z0, step: STEP, nx: NX, nz: NZ, h0: H0, file: 'terrain.bin' },
  buildings, roads, areas, trees, walls, bigTrees, duraklar,
};
writeFileSync(new URL('../public/campus-data.json', import.meta.url), JSON.stringify(out));

// ---------- Kontrol: önemli noktaların kotları ----------
const at = (lat, lon) => { const [x, z] = proj({ lat, lon }); return { doğal: sampleH(H_NATURAL, x, z).toFixed(1), sahne: sampleH(H, x, z).toFixed(1) }; };
console.log(`ızgara ${NX}×${NZ} (${STEP} m), kot ${H0}–${(H0 + bin.reduce((a, v) => Math.max(a, v), 0) / 10).toFixed(0)} m`);
console.log(`binalar ${buildings.length}, yollar ${roads.length}, alanlar ${areas.length}, ağaçlar ${trees.length}, duvarlar ${walls.length}`);
console.table({ 'Büyük saha (güney)': at(41.02563, 28.88592), 'Kuzey saha': at(41.02733, 28.88687), 'A101': at(41.0266018, 28.8879658), 'Kütüphane önü': at(...unproj(...spawn)) });

// ---------- Kontrol görseli (gölgelendirilmiş kabartma + ayak izleri) ----------
{
  const W = NX, Hh = NZ, px = Buffer.alloc(W * Hh * 3);
  let hmax = -Infinity; for (const v of H) hmax = Math.max(hmax, v);
  for (let j = 0; j < Hh; j++) for (let i = 0; i < W; i++) {
    const k = j * NX + i, v = H[k];
    const dx = (H[j * NX + Math.min(W - 1, i + 1)] - H[j * NX + Math.max(0, i - 1)]) / (2 * STEP), dz = (H[Math.min(Hh - 1, j + 1) * NX + i] - H[Math.max(0, j - 1) * NX + i]) / (2 * STEP);
    const shade = Math.max(0, Math.min(1, 0.6 + (-dx - dz) * 0.9));
    const t = (v - hmin) / (hmax - hmin);
    const col = [70 + t * 170, 120 + t * 100, 90 + (1 - t) * 60].map((c) => c * (0.35 + 0.65 * shade));
    px.set(col.map((c) => Math.max(0, Math.min(255, c))), k * 3);
  }
  const dot = (x, z, c, r = 1) => { const i = Math.round((x - X0) / STEP), j = Math.round((z - Z0) / STEP); for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) { const q = (j + b) * W + (i + a); if (q >= 0 && q < W * Hh) px.set(c, q * 3); } };
  const line = (pts, c, closed) => { const n = closed ? pts.length : pts.length - 1; for (let s = 0; s < n; s++) { const [ax, az] = pts[s], [bx, bz] = pts[(s + 1) % pts.length], m = Math.ceil(Math.hypot(bx - ax, bz - az) / 2); for (let q = 0; q <= m; q++) dot(ax + ((bx - ax) * q) / m, az + ((bz - az) * q) / m, c, 0); } };
  for (const r of vehicle) line(r.p, [235, 235, 235]);
  for (const b of buildings) if (b.c) line(b.p, [30, 50, 110], true);
  for (const a of sportAreas) line(a.p, [255, 120, 0], true);
  line(campus, [242, 182, 50], true);
  for (const [lat, lon] of [[41.02563, 28.88592], [41.0266018, 28.8879658]]) { const [x, z] = proj({ lat, lon }); dot(x, z, [230, 30, 30], 3); }
  const raw = Buffer.alloc((W * 3 + 1) * Hh);
  for (let j = 0; j < Hh; j++) px.copy(raw, j * (W * 3 + 1) + 1, j * W * 3, (j + 1) * W * 3);
  const chunk = (type, d) => { const b = Buffer.alloc(12 + d.length); b.writeUInt32BE(d.length, 0); b.write(type, 4); d.copy(b, 8); let c = ~0; for (const x of b.subarray(4, 8 + d.length)) { c ^= x; for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1)); } b.writeInt32BE(~c, 8 + d.length); return b; };
  const ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(W, 0); ihdr.writeUInt32BE(Hh, 4); ihdr[8] = 8; ihdr[9] = 2;
  writeFileSync(new URL('../data/terrain-preview.png', import.meta.url), Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]));
}
