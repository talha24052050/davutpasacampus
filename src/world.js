// Kampüs sahnesi: yükseklik ızgarasından arazi, üzerine çizilmiş zemin dokusu, teraslara oturan binalar.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GOVDE_Y } from './susler-ortak.js';
import { ORTABAHCE_MERKEZ } from './fakulte-ortak.js';
import { createOrtabahce } from './ortabahce.js';

const C = (hex) => new THREE.Color(hex);

export function pointInPoly(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0], zi = poly[i][1], xj = poly[j][0], zj = poly[j][1];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}
const centroid = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
const pathOf = (P, pts) => { pts.forEach(([x, z], i) => (i ? P.lineTo(x, -z) : P.moveTo(x, -z))); return P; };
const shapeOf = (pts, holes = []) => { const s = pathOf(new THREE.Shape(), pts); for (const h of holes) s.holes.push(pathOf(new THREE.Path(), h)); return s; };
const polyArea = (pts) => { let a = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) a += (pts[j][0] + pts[i][0]) * (pts[j][1] - pts[i][1]); return Math.abs(a / 2); };
const polyPerim = (pts) => { let p = 0; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) p += Math.hypot(pts[i][0] - pts[j][0], pts[i][1] - pts[j][1]); return p; };
const tint = (geo, color) => { const n = geo.attributes.position.count, c = new Float32Array(n * 3); for (let v = 0; v < n; v++) { c[v * 3] = color.r; c[v * 3 + 1] = color.g; c[v * 3 + 2] = color.b; } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return geo; };

// Eğimli çatı: ayak izini içe doğru daraltarak yükselen yüzey (kırma çatı); çok kademeli = tonoz
function roofGeometry(b) {
  const holes = b.ho || [];
  const area = polyArea(b.p) - holes.reduce((a, h) => a + polyArea(h), 0);
  const perim = polyPerim(b.p) + holes.reduce((a, h) => a + polyPerim(h), 0);
  const inset = Math.max(0.5, Math.min(12, (area / perim) * 0.92)); // yaklaşık yarı genişlik
  const vault = b.rs === 'v';
  const g = new THREE.ExtrudeGeometry(shapeOf(b.p, holes), {
    depth: 0.05, bevelEnabled: true, bevelThickness: b.rh || 2.5, bevelSize: inset, bevelOffset: -inset, bevelSegments: vault ? 6 : 1, curveSegments: 1,
  });
  g.rotateX(-Math.PI / 2);
  // Ön (alt) eğim duvar içinde kalır; arka eğim çatıyı oluşturur
  g.translate(0, b.b + b.h - 0.05, 0);
  return g;
}

// ---------- Arazi ----------
async function loadTerrain(meta) {
  const buf = await fetch(meta.file).then((r) => r.arrayBuffer());
  const raw = new Int16Array(buf), H = new Float32Array(raw.length);
  for (let i = 0; i < raw.length; i++) H[i] = raw[i] / 10;
  const { x0, z0, step, nx, nz } = meta;
  const heightAt = (x, z) => {
    const fx = Math.max(0, Math.min(nx - 1.001, (x - x0) / step)), fz = Math.max(0, Math.min(nz - 1.001, (z - z0) / step));
    const i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, a = j * nx + i;
    return (H[a] * (1 - u) + H[a + 1] * u) * (1 - v) + (H[a + nx] * (1 - u) + H[a + nx + 1] * u) * v;
  };
  return { H, heightAt };
}

function terrainMesh(meta, H, texture) {
  const { x0, z0, step, nx, nz } = meta;
  const pos = new Float32Array(nx * nz * 3), uv = new Float32Array(nx * nz * 2);
  const W = (nx - 1) * step, D = (nz - 1) * step;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    pos[k * 3] = x0 + i * step; pos[k * 3 + 1] = H[k]; pos[k * 3 + 2] = z0 + j * step;
    uv[k * 2] = (i * step) / W; uv[k * 2 + 1] = (j * step) / D;
  }
  const idx = new Uint32Array((nx - 1) * (nz - 1) * 6);
  let p = 0;
  for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
    const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
    idx[p++] = a; idx[p++] = c; idx[p++] = b; idx[p++] = b; idx[p++] = c; idx[p++] = d;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeVertexNormals();
  const m = new THREE.MeshLambertMaterial({ map: texture });
  // Dik şevler: toprak, çok dik yerler: istinat duvarı (beton)
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvUp = normalize(objectNormal).y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vUp;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float earth = 1.0 - smoothstep(0.80, 0.90, vUp);
        float wall = 1.0 - smoothstep(0.55, 0.66, vUp);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.42, 0.31), earth * 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.59, 0.56), wall);`);
  };
  const mesh = new THREE.Mesh(g, m);
  mesh.receiveShadow = true;
  return mesh;
}

// ---------- Zemin dokusu (canvas) ----------
// Bir dikdörtgen saha için en küçük alanlı yönlü sınır kutusu
function orientedRect(pts) {
  const [cx, cz] = centroid(pts);
  let best = null;
  for (let i = 0; i < pts.length; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[(i + 1) % pts.length];
    const a = Math.atan2(bz - az, bx - ax), c = Math.cos(a), s = Math.sin(a);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of pts) { const u = (x - cx) * c + (z - cz) * s, v = -(x - cx) * s + (z - cz) * c; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    const area = (u1 - u0) * (v1 - v0);
    if (!best || area < best.area) best = { area, a, cu: (u0 + u1) / 2, cv: (v0 + v1) / 2, L: u1 - u0, W: v1 - v0 };
  }
  if (best.W > best.L) { best.a += Math.PI / 2; [best.L, best.W] = [best.W, best.L]; [best.cu, best.cv] = [best.cv, -best.cu]; }
  const c = Math.cos(best.a), s = Math.sin(best.a);
  return { x: cx + best.cu * c - best.cv * s, z: cz + best.cu * s + best.cv * c, a: best.a, L: best.L, W: best.W };
}

function drawPitchLines(g, a, S) {
  const r = orientedRect(a.p);
  g.save();
  g.translate(r.x, r.z); g.rotate(r.a);
  const L = r.L, W = r.W, lw = Math.max(0.12, 1 / S);
  const line = () => { g.strokeStyle = 'rgba(255,255,255,0.92)'; g.lineWidth = lw; };
  const rect = (x, z, w, h) => { line(); g.strokeRect(x, z, w, h); };
  const sport = a.s || (L > 60 ? 'soccer' : '');
  if (sport === 'soccer') {
    const m = Math.min(2, L * 0.03);
    for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.04)'; g.fillRect(-L / 2 + (i * L) / 12, -W / 2, L / 12, W); }
    const l = L - 2 * m, w = W - 2 * m, pa = Math.min(16.5, l * 0.16), pw = Math.min(40.3, w * 0.6), ga = Math.min(5.5, l * 0.055), gw = Math.min(18.3, w * 0.28);
    rect(-l / 2, -w / 2, l, w);
    line(); g.beginPath(); g.moveTo(0, -w / 2); g.lineTo(0, w / 2); g.stroke();
    g.beginPath(); g.arc(0, 0, Math.min(9.15, w * 0.14), 0, Math.PI * 2); g.stroke();
    for (const sd of [-1, 1]) {
      rect(sd > 0 ? l / 2 - pa : -l / 2, -pw / 2, pa, pw);
      rect(sd > 0 ? l / 2 - ga : -l / 2, -gw / 2, ga, gw);
      g.fillStyle = '#fff'; g.fillRect(sd * (l / 2 + 0.3) - 0.3, -3.66, 0.6, 7.32);
    }
  } else if (sport === 'basketball') {
    const l = Math.min(28, L - 1), w = Math.min(15, W - 1);
    g.fillStyle = 'rgba(200,110,60,0.35)'; g.fillRect(-l / 2, -w / 2, l, w);
    rect(-l / 2, -w / 2, l, w);
    line(); g.beginPath(); g.moveTo(0, -w / 2); g.lineTo(0, w / 2); g.stroke();
    g.beginPath(); g.arc(0, 0, 1.8, 0, Math.PI * 2); g.stroke();
    for (const sd of [-1, 1]) {
      g.fillStyle = 'rgba(30,60,120,0.5)'; g.fillRect(sd > 0 ? l / 2 - 5.8 : -l / 2, -2.45, 5.8, 4.9);
      rect(sd > 0 ? l / 2 - 5.8 : -l / 2, -2.45, 5.8, 4.9);
      line(); g.beginPath(); g.arc(sd * (l / 2 - 1.6), 0, 6.75, sd > 0 ? Math.PI / 2 : -Math.PI / 2, sd > 0 ? (3 * Math.PI) / 2 : Math.PI / 2); g.stroke();
    }
  } else if (sport === 'tennis' || sport === 'padel') {
    const l = Math.min(23.77, L - 2), w = Math.min(10.97, W - 2), sw = Math.min(8.23, w);
    g.fillStyle = '#3d6fa8'; g.fillRect(-l / 2, -w / 2, l, w);
    rect(-l / 2, -w / 2, l, w); rect(-l / 2, -sw / 2, l, sw);
    line(); g.beginPath(); g.moveTo(0, -w / 2 - 0.9); g.lineTo(0, w / 2 + 0.9);
    g.moveTo(-6.4, 0); g.lineTo(6.4, 0); g.moveTo(-6.4, -sw / 2); g.lineTo(-6.4, sw / 2); g.moveTo(6.4, -sw / 2); g.lineTo(6.4, sw / 2); g.stroke();
  } else if (sport === 'volleyball') {
    rect(-9, -4.5, 18, 9); line(); g.beginPath(); g.moveTo(0, -4.5); g.lineTo(0, 4.5); g.stroke();
  } else {
    rect(-L / 2 + 1, -W / 2 + 1, L - 2, W - 2);
  }
  g.restore();
}

function groundTexture(data, meta, renderer) {
  const { x0, z0, step, nx, nz } = meta;
  const W = (nx - 1) * step, D = (nz - 1) * step;
  const max = Math.min(renderer.capabilities.maxTextureSize, 4096);
  const S = max / Math.max(W, D); // piksel/metre
  const cv = document.createElement('canvas'); cv.width = Math.round(W * S); cv.height = Math.round(D * S);
  const g = cv.getContext('2d');
  g.setTransform(S, 0, 0, S, -x0 * S, -z0 * S);
  const path = (pts, close = true) => { g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); if (close) g.closePath(); };
  const fill = (pts, c) => { path(pts); g.fillStyle = c; g.fill(); };

  g.fillStyle = '#c8bfae'; g.fillRect(x0, z0, W, D); // kent zemini
  fill(data.campus, '#b3c290'); // kampüs içi çim
  const AREA = { grass: '#93bb6b', wood: '#6c9650', playground: '#d9c48f', parking: '#a4a6a8', water: '#5aa5d8', sport: '#a8b79a', track: '#b8573f', pitch: '#4e9a5b' };
  const order = ['grass', 'wood', 'playground', 'sport', 'parking', 'track', 'pitch', 'water'];
  for (const k of order) for (const a of data.areas) if (a.k === k) {
    let c = AREA[k];
    if (k === 'pitch' && /basketball|volleyball/.test(a.s || '')) c = '#7e8a96';
    if (k === 'pitch' && /tennis|padel/.test(a.s || '')) c = '#5d8f6a';
    fill(a.p, c);
  }
  // Otopark çizgileri
  for (const a of data.areas) if (a.k === 'parking') {
    const r = orientedRect(a.p);
    g.save(); path(a.p); g.clip();
    g.translate(r.x, r.z); g.rotate(r.a); g.strokeStyle = 'rgba(255,255,255,0.75)'; g.lineWidth = Math.max(0.12, 1 / S);
    for (let u = -r.L / 2; u < r.L / 2; u += 2.6) { g.beginPath(); g.moveTo(u, -r.W / 2); g.lineTo(u, -r.W / 2 + 5); g.moveTo(u, r.W / 2); g.lineTo(u, r.W / 2 - 5); g.stroke(); }
    g.restore();
  }
  for (const a of data.areas) if (a.k === 'pitch') drawPitchLines(g, a, S);

  // Yollar: önce kenar (bordür), sonra asfalt, sonra yaya yolları ve şerit çizgileri
  g.lineCap = 'round'; g.lineJoin = 'round';
  const veh = data.roads.filter((r) => r.w >= 5 && r.k !== 'pedestrian'), foot = data.roads.filter((r) => r.w < 5 || r.k === 'pedestrian');
  for (const r of veh) { path(r.p, false); g.strokeStyle = '#d9d4c8'; g.lineWidth = r.w + 1.6; g.stroke(); }
  for (const r of veh) { path(r.p, false); g.strokeStyle = '#575b62'; g.lineWidth = r.w; g.stroke(); }
  for (const r of foot) {
    path(r.p, false);
    g.strokeStyle = r.k === 'steps' ? '#b9ae99' : r.k === 'pedestrian' ? '#d7ccb6' : '#e2d8c3'; g.lineWidth = r.w; g.stroke();
    if (r.k === 'steps') { g.setLineDash([0.15, 0.3]); g.strokeStyle = 'rgba(80,70,60,0.6)'; g.lineWidth = r.w * 0.9; g.stroke(); g.setLineDash([]); }
  }
  g.setLineDash([3, 4]);
  for (const r of veh) if (r.w >= 7) { path(r.p, false); g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 0.15; g.stroke(); }
  g.setLineDash([]);
  // Kampüs sınırı (çit hattı)
  path(data.campus); g.strokeStyle = 'rgba(70,70,70,0.6)'; g.lineWidth = 0.4; g.stroke();

  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false;
  t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}

// ---------- Binalar ----------
// Dış ayrıntılar (overrides.json alanları):
//  par: çatı korkuluğu yüksekliği (m), parc: rengi
//  sb: [{y, h, c}] cepheyi saran yatay bantlar (kat silmesi, saçak)
//  col: {side ±1, s aralık, r yarıçap, h, off duvardan uzaklık, m uçlardan pay, c} uzun cephe önünde sütun dizisi + üstte saçak
//  can: {side ±1, d derinlik, y, c, w uzunluk oranı} uzun cephede giriş saçağı
//  sk: {n, w, dir 'u'|'v', fr uzunluk oranı, c} çatıda ışıklık şeritleri
function buildingDetails(b, r, wall, out) {
  const box = (sx, sy, sz, x, y, z, rot, c) => {
    const g = new THREE.BoxGeometry(sx, sy, sz).rotateY(-rot).translate(x, y, z); g.deleteAttribute('uv'); return out.push(tint(g, C(c))), g;
  };
  const top = b.b + b.h, edges = (fn) => { for (const ring of [b.p, ...(b.ho || [])]) for (let i = 0; i < ring.length; i++) fn(ring[i], ring[(i + 1) % ring.length]); };
  const edgeBox = (y, h, t, c, ext) => edges(([ax, az], [bx, bz]) => {
    const len = Math.hypot(bx - ax, bz - az); if (len < 0.3) return;
    box(len + ext, h, t, (ax + bx) / 2, y, (az + bz) / 2, Math.atan2(bz - az, bx - ax), c);
  });
  const darker = '#' + wall.clone().multiplyScalar(0.85).getHexString();
  if (b.par && !b.rs) edgeBox(top + b.par / 2 - 0.05, b.par + 0.1, 0.3, b.parc || darker, 0.3);
  for (const s of b.sb || []) edgeBox(b.b + s.y, s.h || 0.4, 0.45, s.c || darker, 0.45);
  // kn: [{a, b, tip:'duvar'|'cam', h, t, w, off, c}] ayak izinin a..b kenarları boyunca (kavisli cepheler için)
  for (const k of b.kn || []) {
    const P = b.p, n = P.length;
    for (let i = k.a; i <= k.b; i++) {
      const [ax, az] = P[i % n], [bx, bz] = P[(i + 1) % n], len = Math.hypot(bx - ax, bz - az); if (len < 0.3) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len, mx = (ax + bx) / 2, mz = (az + bz) / 2;
      let nx = -dz, nz = dx; if (!pointInPoly(mx + nx, mz + nz, P)) { nx = -nx; nz = -nz; } // içe bakan normal
      const rot = Math.atan2(bz - az, bx - ax);
      if (k.tip === 'duvar') { const h = k.h || 3, t = k.t || 0.5, o = (k.off || 0) + t / 2; box(len + 0.4, h, t, mx + nx * o, top + h / 2 - 0.1, mz + nz * o, rot, k.c || '#8d9196'); }
      else { const w = k.w || 3, h = k.h || 0.9, o = (k.off || 0.6) + w / 2; box(len + 0.3, h, w, mx + nx * o, top + h / 2 - 0.1, mz + nz * o, rot, k.c || '#86a9c0'); }
    }
  }
  if (!r) return;
  const c = Math.cos(r.a), sn = Math.sin(r.a), at = (u, v) => [r.x + u * c - v * sn, r.z + u * sn + v * c];
  if (b.col) {
    const { side = 1, s = 4, r: rad = 0.35, h = b.h, off = 2, m = 2, c: cc = '#f4f4f0' } = b.col;
    const n = Math.max(1, Math.floor((r.L - 2 * m) / s)), span = n * s, v = side * (r.W / 2 + off);
    for (let i = 0; i <= n; i++) {
      const [x, z] = at(-span / 2 + i * s, v), g = new THREE.CylinderGeometry(rad, rad * 1.05, h + 2, 12).translate(x, b.b + h / 2 - 1, z);
      g.deleteAttribute('uv'); out.push(tint(g, C(cc)));
    }
    const [x, z] = at(0, side * (r.W / 2 + off / 2 + 0.2));
    box(span + 2 * rad + 1.2, 0.7, off + 1.2, x, b.b + h + 0.35, z, r.a, cc);
  }
  if (b.can) {
    const { side = 1, d = 3, y = 3.6, c: cc = '#d8d8d4', w = 0.3, u = 0 } = b.can;
    const [x, z] = at(u * r.L / 2, side * (r.W / 2 + d / 2));
    box(r.L * w, 0.35, d, x, b.b + y, z, r.a, cc);
  }
  if (b.pir) { // çatı ortasında cam piramit (ya da piramit dizisi): {s kenar, h yükseklik, u/v kayma oranı, c}
    for (const p of Array.isArray(b.pir) ? b.pir : [b.pir]) {
      const { s = 8, h = 3, u = 0, v = 0, c: cc = '#86a9c0' } = p;
      const [x, z] = at((u * r.L) / 2, (v * r.W) / 2);
      const g = new THREE.ConeGeometry(s / Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4 - r.a).translate(x, top + h / 2 + 0.3, z);
      g.deleteAttribute('uv'); out.push(tint(g, C(cc)));
      box(s + 0.6, 0.5, s + 0.6, x, top + 0.2, z, r.a, '#d8dbdd');
    }
  }
  if (b.mk) { // çatıda klima / havalandırma makineleri
    const { n = 8, c: cc = '#b9bec2', fr = 0.8 } = b.mk;
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const onRoof = (x, z) => [[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].every(([dx, dz]) => pointInPoly(x + dx, z + dz, b.p) && !(b.ho || []).some((h) => pointInPoly(x + dx, z + dz, h)));
    for (let i = 0, tries = 0; i < n && tries < n * 8; tries++) {
      const sx = 1.5 + rnd() * 3, sz = 1.2 + rnd() * 2.2, sy = 0.8 + rnd() * 1.4;
      const [x, z] = at((rnd() - 0.5) * (r.L * fr - sx), (rnd() - 0.5) * (r.W * fr - sz));
      if (!onRoof(x, z)) continue;
      i++;
      box(sx, sy, sz, x, top + sy / 2, z, r.a, i % 3 ? cc : '#8f969c');
    }
  }
  if (b.sk) {
    const { n = 4, w = 2, dir = 'v', fr = 0.75, c: cc = '#34465a', h = 0.8 } = b.sk;
    const y = top + (b.rs ? (b.rh || 2.5) - 0.15 : 0) + h / 2 - 0.1;
    for (let i = 0; i < n; i++) {
      if (dir === 'v') { const [x, z] = at(-r.L / 2 + ((i + 0.5) * r.L) / n, 0); box(w, h, r.W * fr, x, y, z, r.a, cc); }
      else { const [x, z] = at(0, -r.W / 2 + ((i + 0.5) * r.W) / n); box(r.L * fr, h, w, x, y, z, r.a, cc); }
    }
  }
}
function windowMaterial(uniforms) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = uniforms.uNight;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aBase;\nattribute vec4 aFac;\nvarying vec3 vWPos;\nvarying vec3 vWNormal;\nvarying float vBase;\nvarying vec4 vFac;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvWNormal = normalize(mat3(modelMatrix) * objectNormal);\nvBase = aBase;\nvFac = aFac;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNormal;\nvarying float vBase;\nvarying vec4 vFac;\nuniform float uNight;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float wall = 1.0 - step(0.5, abs(vWNormal.y));
        vec2 tg = normalize(vec2(-vWNormal.z, vWNormal.x) + 1e-5);
        float u = dot(vWPos.xz, tg);
        float ly = vWPos.y - vBase;
        // vFac: kat yüksekliği, pencere aralığı, cephe tipi, duvar yüksekliği
        // tip 0 delikli pencere, 1 bant pencere, 2 cam giydirme, 3 üstte pencere bandı, 4 penceresiz
        float fh = vFac.x, bay = vFac.y, st = vFac.z, wh = vFac.w;
        float fy = fract(ly / fh), fu = fract(u / bay);
        float win = 0.0;
        if (st < 0.5) win = step(0.32, fy) * step(fy, 0.78) * step(0.2, fu) * step(fu, 0.8) * step(1.0, ly);
        else if (st < 1.5) win = step(0.34, fy) * step(fy, 0.80) * (1.0 - step(0.93, fu)) * step(1.0, ly);
        else if (st < 2.5) win = step(0.15, ly) * step(ly, wh - 0.4) * (1.0 - step(0.94, fu)) * (1.0 - step(0.95, fy) * 0.8);
        else if (st < 3.5) win = step(wh - 2.3, ly) * step(ly, wh - 0.7) * (1.0 - step(0.9, fu));
        else if (st > 4.5 && st < 5.5) win = step(0.9, ly) * step(ly, wh - 0.9) * step(0.40, fu) * step(fu, 0.60) * (1.0 - step(0.93, fy) * 0.6);
        win *= wall;
        vec2 cell = vec2(floor(u / bay), floor(ly / fh));
        float rnd = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 glass = (st > 1.5 && st < 2.5) ? vec3(0.24, 0.35, 0.45) : st > 4.5 ? vec3(0.42, 0.47, 0.52) : vec3(0.20, 0.27, 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * 0.85);
        diffuseColor.rgb *= mix(1.0, 0.82, wall * step(ly, 0.6));
        totalEmissiveRadiance += win * step(0.42, rnd) * uNight * vec3(1.0, 0.76, 0.42) * 0.9;`);
  };
  return m;
}

export async function buildWorld(scene, data, renderer) {
  const uniforms = { uNight: { value: 0 } };
  const meta = data.terrain;
  const { H, heightAt } = await loadTerrain(meta);
  const root = new THREE.Group();
  scene.add(root);

  const ground = terrainMesh(meta, H, groundTexture(data, meta, renderer));
  root.add(ground);
  // Izgaranın dışını sis içinde kaybolan düz bir zeminle doldur
  let edge = 0, n = 0; for (let i = 0; i < meta.nx; i++) { edge += H[i] + H[(meta.nz - 1) * meta.nx + i]; n += 2; }
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(12000, 12000).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xc8bfae }));
  outer.position.y = edge / n - 3; outer.receiveShadow = true;
  root.add(outer);

  // Binalar: platform kotuna otur, yamaçta gömülsün diye 2 m aşağıdan başla
  const campusWalls = ['#ece6d6', '#e2dac6', '#f1ece1', '#dcd3bf', '#e7e1d2'].map(C);
  const cityWalls = ['#c9c4ba', '#bdb6a9', '#d2cbbd', '#b4aea4', '#c7bba6'].map(C);
  const cityRoofs = ['#a5654f', '#8f8c87', '#9a5a45', '#86827c'].map(C);
  const geoms = [], roofGeoms = [], detailGeoms = [], colliders = [];
  data.buildings.forEach((b, i) => {
    let g;
    try { g = new THREE.ExtrudeGeometry(shapeOf(b.p, b.ho), { depth: b.h + 2, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2); } catch { return; }
    g.translate(0, b.b - 2, 0);
    const wall = b.wc ? C(b.wc) : b.r ? C('#e9d6b2') : (b.c ? campusWalls : cityWalls)[i % 5];
    const roof = b.rc ? C(b.rc) : b.r ? C('#a8452f') : b.c ? C('#7c828b') : b.rs ? C(['#a5654f', '#9a5a45', '#b06a4c'][i % 3]) : cityRoofs[i % 4];
    if (b.rs) { try { roofGeoms.push(tint(roofGeometry(b), roof)); } catch { /* çatı üretilemedi */ } }
    // Çatı katı: ayak izinin merkeze doğru küçültülmüş kopyası, beyaz
    if (b.ph) {
      const [cx, cz] = centroid(b.p), f = b.pf || 0.35;
      try {
        const pg = new THREE.ExtrudeGeometry(shapeOf(b.p.map(([x, z]) => [cx + (x - cx) * f, cz + (z - cz) * f])), { depth: b.ph + (b.rh || 0) + 0.5, bevelEnabled: false, curveSegments: 1 }).rotateX(-Math.PI / 2);
        pg.translate(0, b.b + b.h - 0.5, 0);
        const n = pg.attributes.position.count, white = C('#efeeea');
        pg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).map((_, i) => [white.r, white.g, white.b][i % 3]), 3));
        pg.setAttribute('aBase', new THREE.BufferAttribute(new Float32Array(n).fill(b.b + b.h + (b.rh || 0) - 0.6), 1));
        pg.setAttribute('aFac', new THREE.BufferAttribute(new Float32Array(n * 4).map((_, i) => [3.3, 2.8, b.phs ?? 1, b.ph + 0.6][i % 4]), 4));
        pg.deleteAttribute('uv'); geoms.push(pg);
      } catch { /* çatı katı üretilemedi */ }
    }
    // Cephe: uzun yüzler fs, kısa (uç) yüzler es tipinde ve ec renginde
    const rr = (b.ec || b.es !== undefined || b.col || b.sk || b.can || b.mk || b.pir) ? orientedRect(b.p) : null;
    const ua = rr ? [Math.cos(rr.a), Math.sin(rr.a)] : null, endC = b.ec ? C(b.ec) : wall;
    const fh = b.fh || 3.3, bay = b.bay || 2.8, fs = b.fs ?? 0, es = b.es ?? fs;
    const nrm = g.attributes.normal, cnt = nrm.count, cols = new Float32Array(cnt * 3), base = new Float32Array(cnt).fill(b.b), fac = new Float32Array(cnt * 4);
    for (let v = 0; v < cnt; v++) {
      const ny = nrm.getY(v), isEnd = ua && Math.abs(ny) < 0.5 && Math.abs(nrm.getX(v) * ua[0] + nrm.getZ(v) * ua[1]) > 0.7;
      const c = ny > 0.5 ? roof : isEnd ? endC : wall; cols[v * 3] = c.r; cols[v * 3 + 1] = c.g; cols[v * 3 + 2] = c.b;
      fac[v * 4] = fh; fac[v * 4 + 1] = bay; fac[v * 4 + 2] = isEnd ? es : fs; fac[v * 4 + 3] = b.h;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('aBase', new THREE.BufferAttribute(base, 1));
    g.setAttribute('aFac', new THREE.BufferAttribute(fac, 4));
    try { buildingDetails(b, rr, wall, detailGeoms); } catch { /* ayrıntı üretilemedi */ }
    g.deleteAttribute('uv');
    geoms.push(g);
    const xs = b.p.map((p) => p[0]), zs = b.p.map((p) => p[1]);
    colliders.push({ p: b.p, ho: b.ho, top: b.b + b.h + (b.rs ? (b.rh || 2.5) : 0), x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  });
  const bmesh = new THREE.Mesh(mergeGeometries(geoms), windowMaterial(uniforms));
  bmesh.castShadow = bmesh.receiveShadow = true;
  root.add(bmesh);
  if (roofGeoms.length) {
    const rm = new THREE.Mesh(mergeGeometries(roofGeoms.map((g) => { g.deleteAttribute('uv'); return g; })), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    rm.castShadow = rm.receiveShadow = true;
    root.add(rm);
  }
  if (detailGeoms.length) {
    const dm = new THREE.Mesh(mergeGeometries(detailGeoms), new THREE.MeshLambertMaterial({ vertexColors: true }));
    dm.castShadow = dm.receiveShadow = true;
    root.add(dm);
  }

  // Duvarlar ve çitler
  const wallGeo = [];
  for (const w of data.walls) for (let i = 0; i < w.p.length - 1; i++) {
    const [ax, az] = w.p[i], [bx, bz] = w.p[i + 1], len = Math.hypot(bx - ax, bz - az); if (len < 0.1) continue;
    const y = Math.min(w.y[i], w.y[i + 1]), top = Math.max(w.y[i], w.y[i + 1]) + w.t;
    const thick = w.k === 'fence' ? 0.06 : 0.3;
    const g = new THREE.BoxGeometry(len, top - y + 1, thick);
    g.rotateY(-Math.atan2(bz - az, bx - ax)); g.translate((ax + bx) / 2, (y - 1 + top) / 2, (az + bz) / 2);
    const col = C(w.k === 'fence' ? '#5c6b62' : '#a9a39a'), cnt = g.attributes.position.count, cols = new Float32Array(cnt * 3);
    for (let v = 0; v < cnt; v++) { cols[v * 3] = col.r; cols[v * 3 + 1] = col.g; cols[v * 3 + 2] = col.b; }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3)); g.deleteAttribute('uv');
    wallGeo.push(g);
  }
  if (wallGeo.length) { const wm = new THREE.Mesh(mergeGeometries(wallGeo), new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.95 })); wm.castShadow = true; root.add(wm); }

  // Süslenebilir büyük çamlar: gövde + 5 kat koni; yapraklar süs takmak için ışın hedefi
  const bigTrees = (data.bigTrees || []).map((t) => {
    const y0 = heightAt(t.x, t.z) - 0.3, H = t.h - GOVDE_Y, g = new THREE.Group();
    g.position.set(t.x, y0, t.z);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.65, GOVDE_Y + 0.8, 10).translate(0, (GOVDE_Y + 0.8) / 2, 0), new THREE.MeshLambertMaterial({ color: 0x5a3b26 }));
    const leafMat = new THREE.MeshLambertMaterial({ color: 0x1f5a32, flatShading: true });
    const cones = [];
    for (let i = 0; i < 5; i++) cones.push(new THREE.ConeGeometry(t.r * (1 - i * 0.19), H * 0.34, 14, 1).translate(0, GOVDE_Y + i * H * 0.165 + H * 0.17, 0));
    const leaves = new THREE.Mesh(mergeGeometries(cones), leafMat);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(t.r + 1.2, t.r + 1.4, 0.5, 24).translate(0, 0.25, 0), new THREE.MeshLambertMaterial({ color: 0xb9ab8f })); // taş saksı halkası
    trunk.castShadow = leaves.castShadow = true; leaves.receiveShadow = base.receiveShadow = true;
    g.add(base, trunk, leaves); root.add(g);
    const s = 0.9; colliders.push({ p: [[t.x - s, t.z - s], [t.x + s, t.z - s], [t.x + s, t.z + s], [t.x - s, t.z + s]], top: y0 + t.h, x0: t.x - s, x1: t.x + s, z0: t.z - s, z1: t.z + s });
    return { ...t, y: y0, group: g, leaves };
  });

  // Ortabahçe bayrak direği, dijital skor tabelası ve çevre ışıkları
  const ortabahce = createOrtabahce({ root, heightAt, colliders });

  // Çarpışma ızgarası (20 m hücreler)
  const CELL = 20, grid = new Map();
  const key = (cx, cz) => cx * 100003 + cz;
  for (const c of colliders)
    for (let cx = Math.floor(c.x0 / CELL); cx <= Math.floor(c.x1 / CELL); cx++)
      for (let cz = Math.floor(c.z0 / CELL); cz <= Math.floor(c.z1 / CELL); cz++) { const k = key(cx, cz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
  const pointBlocked = (x, z) => {
    const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (list) for (const c of list) if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && pointInPoly(x, z, c.p) && !(c.ho && c.ho.some((h) => pointInPoly(x, z, h)))) return true;
    return false;
  };
  // Bir noktadaki binanın en üst kotu (uçan halı için); bina yoksa -Infinity
  const topAt = (x, z) => {
    let t = -Infinity; const list = grid.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (list) for (const c of list) if (c.top > t && x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1 && pointInPoly(x, z, c.p) && !(c.ho && c.ho.some((h) => pointInPoly(x, z, h)))) t = c.top;
    return t;
  };
  const isBlocked = (x, z, r = 0.35) => pointBlocked(x, z) || pointBlocked(x + r, z) || pointBlocked(x - r, z) || pointBlocked(x, z + r) || pointBlocked(x, z - r);

  // Ağaçlar (Ortabahçe meydanının önü açık kalsın)
  const trees = data.trees.filter(([x, z]) => !isBlocked(x, z, 1) && Math.hypot(x - ORTABAHCE_MERKEZ.x, z - ORTABAHCE_MERKEZ.z) > 9);
  const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.26, 2.4, 6).translate(0, 1.2, 0), new THREE.MeshLambertMaterial({ color: 0x6b4b33 }), trees.length);
  const crowns = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.9, 0).translate(0, 3.6, 0), new THREE.MeshLambertMaterial({ flatShading: true }), trees.length);
  const tm = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const greens = ['#5f8f3e', '#6f9e48', '#4f7f3a', '#7aa652', '#587f35'].map(C);
  trees.forEach(([x, z], i) => {
    const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, r = h - Math.floor(h), sc = 0.75 + r * 0.7;
    q.setFromAxisAngle(up, r * 6.28);
    tm.compose(p.set(x, heightAt(x, z) - 0.2, z), q, s.set(sc, sc * (0.9 + r * 0.4), sc));
    trunks.setMatrixAt(i, tm); crowns.setMatrixAt(i, tm); crowns.setColorAt(i, col.copy(greens[Math.floor(r * 5)]));
  });
  trunks.castShadow = crowns.castShadow = true; crowns.receiveShadow = true;
  root.add(trunks, crowns);

  // Etiketler ve gezi listesi
  const labels = data.buildings.filter((b) => b.c && b.n).map((b) => { const [x, z] = centroid(b.p); return { name: b.n, x, z, y: b.b + b.h + (b.rh || 0) + 2.5 }; });
  for (const a of data.areas) if (a.k === 'pitch' && a.y !== undefined) {
    const [x, z] = centroid(a.p);
    if (pointInPoly(x, z, data.campus)) labels.push({ name: { soccer: '⚽ Futbol sahası', basketball: '🏀 Basketbol sahası', tennis: '🎾 Tenis kortu', volleyball: '🏐 Voleybol sahası' }[a.s] || '🏟️ Saha', x, z, y: a.y + 3, minor: true });
  }
  for (const t of bigTrees) labels.push({ name: `🎄 ${t.ad}`, x: t.x + t.r + 3, z: t.z, y: t.y + t.h + 1.5 });
  labels.push({ name: '🚩 Ortabahçe', x: ORTABAHCE_MERKEZ.x, z: ORTABAHCE_MERKEZ.z, y: ortabahce.topY, minor: true });
  const seen = new Set();
  const places = [
    { name: '🚩 Ortabahçe', x: ORTABAHCE_MERKEZ.x, z: ORTABAHCE_MERKEZ.z + 7.5 },
    ...labels.filter((l) => !l.minor && !seen.has(l.name) && seen.add(l.name)),
  ].sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  const walkways = data.roads.filter((r) => r.w <= 5 && r.p.length > 1 && pointInPoly(...r.p[Math.floor(r.p.length / 2)], data.campus))
    .map((r) => { let L = 0; const seg = []; for (let i = 0; i < r.p.length - 1; i++) { const l = Math.hypot(r.p[i + 1][0] - r.p[i][0], r.p[i + 1][1] - r.p[i][1]); seg.push(l); L += l; } return { p: r.p, seg, L }; })
    .filter((w) => w.L > 40);

  return { uniforms, isBlocked, topAt, heightAt, labels, places, walkways, bigTrees, setZone: ortabahce.setZone, update: ortabahce.update };
}
