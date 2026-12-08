// Kampüs sahnesi: yükseklik ızgarasından arazi, üzerine çizilmiş zemin dokusu, teraslara oturan binalar.
import * as THREE from 'three';
import { orientedRect } from './top-ortak.js';
import { SAHNE } from './sahne.js';
import { zeminCizgileri } from './zemin.js';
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

function terrainMesh(meta, H, texture, hamCut = null, libCut = null) {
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
    if (hamCut) {
      sh.uniforms.uHamC = { value: new THREE.Vector2(hamCut.cx, hamCut.cz) };
      sh.uniforms.uHamA = { value: new THREE.Vector2(hamCut.ca, hamCut.sa) };
    }
    if (libCut) {
      sh.uniforms.uLibC = { value: new THREE.Vector2(libCut.cx, libCut.cz) };
      sh.uniforms.uLibA = { value: new THREE.Vector2(libCut.ca, libCut.sa) };
    }
    const cut = hamCut || libCut;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying float vUp;${cut ? '\nvarying vec3 vWPos;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvUp = normalize(objectNormal).y;${cut ? '\nvWPos = position;' : ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying float vUp;${cut ? '\nvarying vec3 vWPos;' : ''}${hamCut ? '\nuniform vec2 uHamC;\nuniform vec2 uHamA;' : ''}${libCut ? '\nuniform vec2 uLibC;\nuniform vec2 uLibA;' : ''}`)
      .replace('#include <map_fragment>', `${hamCut ? `vec2 hd = vWPos.xz - uHamC;
        float hu = hd.x * uHamA.x + hd.y * uHamA.y;
        float hv = -hd.x * uHamA.y + hd.y * uHamA.x;
        float hvWall = -26.3 - 0.079 * (hu + 47.5);
        float hvCut = (hu > 8.3 && hu < 21.7) ? min(hvWall, -31.24) : hvWall;
        if (hu > -47.4 && hu < 24.4 && hv > hvCut && hv < -8.8) discard;
        ` : ''}${libCut ? `vec2 ld = vWPos.xz - uLibC;
        float lu = ld.x * uLibA.x + ld.y * uLibA.y;
        float lv = -ld.x * uLibA.y + ld.y * uLibA.x;
        if (lu > -27.4 && lu < -10.1 && lv > -21.0 && lv < 11.0) discard;
        ` : ''}#include <map_fragment>
        float earth = 1.0 - smoothstep(0.80, 0.90, vUp);
        float wall = 1.0 - smoothstep(0.55, 0.66, vUp);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.50, 0.42, 0.31), earth * 0.75);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.59, 0.56), wall);`);
  };
  // Parçalara böl (128x128 hücre ≈ 512 m): konum/normal/uv ortak, her parçanın kendi indeksi ve sınır kutusu var;
  // böylece kameranın görmediği parçalar hiç çizilmez
  const T = 128, grup = new THREE.Group(), kutu = new THREE.Box3();
  for (let tj = 0; tj < nz - 1; tj += T) for (let ti = 0; ti < nx - 1; ti += T) {
    const ej = Math.min(nz - 1, tj + T), ei = Math.min(nx - 1, ti + T), pi = new Uint32Array((ej - tj) * (ei - ti) * 6);
    let q = 0;
    for (let j = tj; j < ej; j++) for (let i = ti; i < ei; i++) {
      const a = j * nx + i, b = a + 1, c = a + nx, d = c + 1;
      pi[q++] = a; pi[q++] = c; pi[q++] = b; pi[q++] = b; pi[q++] = c; pi[q++] = d;
    }
    let lo = Infinity, hi = -Infinity;
    for (let j = tj; j <= ej; j++) for (let i = ti; i <= ei; i++) { const h = H[j * nx + i]; if (h < lo) lo = h; if (h > hi) hi = h; }
    kutu.min.set(x0 + ti * step, lo, z0 + tj * step); kutu.max.set(x0 + ei * step, hi, z0 + ej * step);
    const pg = new THREE.BufferGeometry();
    for (const k of ['position', 'normal', 'uv']) pg.setAttribute(k, g.getAttribute(k));
    pg.setIndex(new THREE.BufferAttribute(pi, 1));
    pg.boundingBox = kutu.clone(); pg.boundingSphere = kutu.getBoundingSphere(new THREE.Sphere());
    const mesh = new THREE.Mesh(pg, m); mesh.receiveShadow = true; grup.add(mesh);
  }
  return grup;
}

// ---------- Zemin dokusu (canvas) ----------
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

  // Kampüs dışı: kuru çayır/toprak (düz bej, sis gibi duruyordu); hafif lekelerle canlandırılır
  g.fillStyle = '#a7b07c'; g.fillRect(x0, z0, W, D);
  let tohum = 7; const rnd = () => ((tohum = (tohum * 16807) % 2147483647) / 2147483647);
  const LEKE = ['#8c9d5f', '#bcbd8a', '#86995b', '#aaae72', '#93a766'];
  for (let i = 0; i < 2600; i++) { g.fillStyle = LEKE[i % 5]; g.beginPath(); g.ellipse(x0 + rnd() * W, z0 + rnd() * D, 4 + rnd() * 14, 3 + rnd() * 9, rnd() * Math.PI, 0, Math.PI * 2); g.fill(); }
  fill(data.campus, '#a3bf78'); // kampüs içi çim
  const AREA = { grass: '#93bb6b', wood: '#6c9650', playground: '#d9c48f', parking: '#a4a6a8', water: '#5aa5d8', sport: '#a8b79a', track: '#b8573f', pitch: '#4e9a5b' };
  const order = ['grass', 'wood', 'playground', 'sport', 'parking', 'track', 'pitch', 'water'];
  for (const k of order) for (const a of data.areas) if (a.k === k) {
    let c = AREA[k];
    if (k === 'pitch' && /basketball|volleyball/.test(a.s || '')) c = '#7e8a96';
    if (k === 'pitch' && /tennis|padel/.test(a.s || '')) c = '#5d8f6a';
    fill(a.p, c);
  }
  // Araç/yaya yolları ve merdivenler zemin.js'de araziye yapışık keskin şeritler olarak çiziliyor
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
  for (const kb of b.kubbe ? [b.kubbe].flat() : []) { // sekizgen taş kasnak + kubbe + alem (ya da kubbe dizisi): {r yarıçap, kh kasnak, h kubbe, u/v kayma oranı, kc, c}
    const { r: rad = 7, kh = 2.2, h = 3.8, u = 0, v = 0, kc = '#bfb8a5', c: cc = '#7d7e7a' } = kb;
    const [x, z] = at((u * r.L) / 2, (v * r.W) / 2);
    const drum = new THREE.CylinderGeometry(rad, rad * 1.04, kh + 0.3, 8).rotateY(Math.PI / 8 - r.a).translate(x, top + kh / 2 - 0.15, z);
    drum.deleteAttribute('uv'); out.push(tint(drum, C(kc)));
    const rim = new THREE.CylinderGeometry(rad * 1.03, rad * 1.03, 0.28, 8).rotateY(Math.PI / 8 - r.a).translate(x, top + kh, z);
    rim.deleteAttribute('uv'); out.push(tint(rim, C('#a8a08e')));
    const dome = new THREE.SphereGeometry(rad * 0.96, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, h / (rad * 0.96), 1).translate(x, top + kh - 0.1, z);
    dome.deleteAttribute('uv'); out.push(tint(dome, C(cc)));
    const spire = new THREE.ConeGeometry(0.18, 1.1, 6).translate(x, top + kh + h + 0.35, z);
    spire.deleteAttribute('uv'); out.push(tint(spire, C('#9e8850')));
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
// Şehir apartmanları (düz çatı, en az 3 kat): merdiven çıkışı ve İstanbul çatılarının güneş enerjili su ısıtıcıları
function sehirCatisi(b, wall, out) {
  if (b.c || b.rs || b.h < 9 || b.p.length > 16) return;
  const id = typeof b.id === 'number' ? b.id : [...String(b.id)].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7);
  const h = (n) => ((Math.imul(id ^ (id >>> 13), 2654435761 + n * 40503) >>> 0) % 1000) / 1000;
  const ici = (x, z, r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].every(([dx, dz]) => pointInPoly(x + dx, z + dz, b.p));
  const [cx, cz] = centroid(b.p), top = b.b + b.h;
  const koy = (g, c) => { g.deleteAttribute('uv'); out.push(tint(g, C(c))); };
  const sx = cx + (h(1) - 0.5) * 4, sz = cz + (h(2) - 0.5) * 4;
  if (ici(sx, sz, 2.2)) koy(new THREE.BoxGeometry(2.6, 2.6, 3).rotateY(h(3) * Math.PI).translate(sx, top + 1.25, sz), '#' + wall.clone().multiplyScalar(0.93).getHexString());
  const n = h(4) < 0.35 ? 0 : h(4) < 0.8 ? 1 : 2;
  for (let k = 0; k < n; k++) {
    const a = h(5 + k) * Math.PI * 2, d = 4.5 + h(7 + k) * 2, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d;
    if (!ici(x, z, 1.6)) continue;
    const yon = h(9 + k) * Math.PI * 2;
    koy(new THREE.BoxGeometry(2, 0.08, 1.3).rotateX(-0.6).translate(0, 0.75, 0).rotateY(yon).translate(x, top, z), '#2e4468');
    koy(new THREE.CylinderGeometry(0.32, 0.32, 2.1, 8).rotateZ(Math.PI / 2).translate(0, 1.35, -0.75).rotateY(yon).translate(x, top, z), '#ecebe7');
  }
}
// Geometrileri merkezlerine göre KARO m'lik karolara ayırıp her karoyu tek ağda birleştirir (malzeme ortak)
const KARO = 256;
function parcali(root, list, mat, alir) {
  const kova = new Map(), c = new THREE.Vector3();
  for (const g of list) {
    if (!g.boundingBox) g.computeBoundingBox();
    g.boundingBox.getCenter(c);
    const k = Math.floor(c.x / KARO) + ',' + Math.floor(c.z / KARO);
    if (!kova.has(k)) kova.set(k, []); kova.get(k).push(g);
  }
  for (const gs of kova.values()) {
    const m = new THREE.Mesh(mergeGeometries(gs), mat);
    m.castShadow = true; m.receiveShadow = alir;
    root.add(m);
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
        // tip 0 delikli pencere, 1 bant pencere, 2 cam giydirme, 3 üstte pencere bandı, 4 penceresiz, 5 dikey şerit, 6 dükkânlı apartman
        float fh = vFac.x, bay = vFac.y, st = vFac.z, wh = vFac.w;
        float fy = fract(ly / fh), fu = fract(u / bay);
        float win = 0.0;
        if (st < 0.5) win = step(0.32, fy) * step(fy, 0.78) * step(0.2, fu) * step(fu, 0.8) * step(1.0, ly);
        else if (st < 1.5) win = step(0.34, fy) * step(fy, 0.80) * (1.0 - step(0.93, fu)) * step(1.0, ly);
        else if (st < 2.5) win = step(0.15, ly) * step(ly, wh - 0.4) * (1.0 - step(0.94, fu)) * (1.0 - step(0.95, fy) * 0.8);
        else if (st < 3.5) win = step(wh - 2.3, ly) * step(ly, wh - 0.7) * (1.0 - step(0.9, fu));
        else if (st > 4.5 && st < 5.5) win = step(0.9, ly) * step(ly, wh - 0.9) * step(0.40, fu) * step(fu, 0.60) * (1.0 - step(0.93, fy) * 0.6);
        // tip 6: zemin katta dükkân vitrini + renkli tente, üst katlarda delikli pencere
        float dukkan = 0.0, tente = 0.0; vec3 tenteC = vec3(0.0);
        if (st > 5.5 && st < 6.5) {
          if (ly < fh) {
            float su = fract(u / (bay * 2.0)), sc = floor(u / (bay * 2.0));
            dukkan = step(0.35, ly) * step(ly, fh * 0.72) * step(0.07, su) * step(su, 0.93);
            tente = step(fh * 0.75, ly) * step(ly, fh * 0.9) * step(0.04, su) * step(su, 0.96);
            float tr = fract(sin(sc * 91.7 + vBase * 7.3) * 4375.85);
            tenteC = tr < 0.3 ? vec3(0.72, 0.17, 0.14) : tr < 0.55 ? vec3(0.15, 0.42, 0.30) : tr < 0.8 ? vec3(0.88, 0.62, 0.16) : vec3(0.18, 0.32, 0.58);
          } else win = step(0.32, fy) * step(fy, 0.78) * step(0.2, fu) * step(fu, 0.8);
        }
        dukkan *= wall; tente *= wall;
        win *= wall;
        vec2 cell = vec2(floor(u / bay), floor(ly / fh));
        float rnd = fract(sin(dot(cell, vec2(12.9898, 78.233))) * 43758.5453);
        vec3 glass = (st > 1.5 && st < 2.5) ? vec3(0.24, 0.35, 0.45) : st > 4.5 ? vec3(0.42, 0.47, 0.52) : vec3(0.20, 0.27, 0.35);
        diffuseColor.rgb = mix(diffuseColor.rgb, glass, win * 0.85);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.30, 0.38, 0.44), dukkan * 0.9);
        diffuseColor.rgb = mix(diffuseColor.rgb, tenteC, tente);
        diffuseColor.rgb *= mix(1.0, 0.82, wall * step(ly, 0.6) * (1.0 - dukkan));
        totalEmissiveRadiance += win * step(0.42, rnd) * uNight * vec3(1.0, 0.76, 0.42) * 0.9;
        totalEmissiveRadiance += dukkan * step(0.2, rnd) * uNight * vec3(1.0, 0.88, 0.66) * 1.1;`);
  };
  return m;
}

export async function buildWorld(scene, data, renderer) {
  const uniforms = { uNight: { value: 0 } };
  const meta = data.terrain;
  const { H, heightAt: rawHeightAt } = await loadTerrain(meta);
  const walkSurfaces = [];
  const addWalkSurface = (fn) => walkSurfaces.push(fn);
  const heightAt = (x, z) => {
    let h = rawHeightAt(x, z);
    for (const fn of walkSurfaces) { const y = fn(x, z, h); if (y !== null && y !== undefined) h = y; }
    return h;
  };
  const cutFrame = (id) => {
    const b = data.buildings.find((x) => x.id === id);
    if (!b) return null;
    let bestA = 0, bestL = 0;
    for (let i = 0; i < b.p.length; i++) {
      const p0 = b.p[i], p1 = b.p[(i + 1) % b.p.length], l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (l > bestL) { bestL = l; bestA = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]); }
    }
    const cx = b.p.reduce((s, p) => s + p[0], 0) / b.p.length;
    const cz = b.p.reduce((s, p) => s + p[1], 0) / b.p.length;
    return { cx, cz, ca: Math.cos(bestA), sa: Math.sin(bestA) };
  };
  const hamCut = cutFrame(624676667);
  const libCut = cutFrame(1389339349);
  const root = new THREE.Group();
  scene.add(root);

  const ground = terrainMesh(meta, H, groundTexture(data, meta, renderer), hamCut, libCut);
  root.add(ground);
  root.add(zeminCizgileri(data, heightAt, renderer)); // net saha, yol ve otopark çizgileri
  // Izgaranın dışını sis içinde kaybolan etekle doldur (içeride hiç düzlem yok: çukur bölgeleri asla örtmez)
  {
    const { x0, z0, step, nx, nz } = meta;
    const x1 = x0 + (nx - 1) * step, z1 = z0 + (nz - 1) * step, FAR = 6000;
    const pos = [], idx = [];
    const addEdge = (inner, outer) => {
      const base = pos.length / 3;
      for (let i = 0; i < inner.length; i++) { pos.push(...inner[i], ...outer[i]); }
      for (let i = 0; i < inner.length - 1; i++) {
        const a = base + i * 2, b = a + 1, c = a + 2, d = a + 3;
        const ny = (pos[b * 3 + 2] - pos[a * 3 + 2]) * (pos[c * 3] - pos[a * 3]) - (pos[b * 3] - pos[a * 3]) * (pos[c * 3 + 2] - pos[a * 3 + 2]);
        if (ny >= 0) idx.push(a, b, c, c, b, d); else idx.push(a, c, b, c, d, b);
      }
    };
    const lerp = (a, b, t) => a + (b - a) * t;
    const northIn = [], northOut = [], southIn = [], southOut = [], westIn = [], westOut = [], eastIn = [], eastOut = [];
    for (let i = 0; i < nx; i++) {
      const t = i / (nx - 1), x = x0 + i * step, fx = lerp(-FAR, FAR, t);
      const hn = H[i], hs = H[(nz - 1) * nx + i];
      northIn.push([x, hn, z0]); northOut.push([fx, hn - 2, -FAR]);
      southIn.push([x, hs, z1]); southOut.push([fx, hs - 2, FAR]);
    }
    for (let j = 0; j < nz; j++) {
      const t = j / (nz - 1), z = z0 + j * step, fz = lerp(-FAR, FAR, t);
      const hw = H[j * nx], he = H[j * nx + nx - 1];
      westIn.push([x0, hw, z]); westOut.push([-FAR, hw - 2, fz]);
      eastIn.push([x1, he, z]); eastOut.push([FAR, he - 2, fz]);
    }
    addEdge(northIn, northOut); addEdge(southIn, southOut); addEdge(westIn, westOut); addEdge(eastIn, eastOut);
    const og = new THREE.BufferGeometry();
    og.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    og.setIndex(idx);
    og.computeVertexNormals();
    const outer = new THREE.Mesh(og, new THREE.MeshLambertMaterial({ color: 0xa7b07c }));
    outer.receiveShadow = true;
    root.add(outer);
  }

  // Binalar: platform kotuna otur, yamaçta gömülsün diye 2 m aşağıdan başla
  const campusWalls = ['#ece6d6', '#e2dac6', '#f1ece1', '#dcd3bf', '#e7e1d2'].map(C);
  const cityWalls = ['#c9c4ba', '#bdb6a9', '#d2cbbd', '#b4aea4', '#c7bba6'].map(C);
  const cityRoofs = ['#9b968e', '#8f8c87', '#a39d93', '#86827c'].map(C); // düz şehir çatıları: beton/mozaik grisi (kiremit yalnızca kırma çatılarda)
  const geoms = [], roofGeoms = [], detailGeoms = [], colliders = [];
  // Ayrıntısı elle verilmemiş düz çatılı kampüs binaları: alçak korkuluk, kaide bandı ve (büyüklerde) çatı makineleri
  const ELLE = ['par', 'sb', 'col', 'can', 'sk', 'mk', 'pir', 'kubbe', 'kn', 'fs', 'es', 'ec', 'ph'];
  const varsayilan = (b) => {
    if (!b.c || b.rs || b.r || ELLE.some((k) => b[k] !== undefined) || b.h < 3) return b;
    let a = 0; for (let i = 0; i < b.p.length; i++) { const [x0, z0] = b.p[i], [x1, z1] = b.p[(i + 1) % b.p.length]; a += x0 * z1 - x1 * z0; }
    a = Math.abs(a / 2);
    const v = { ...b, par: 0.7, sb: [{ y: 0.15, h: 0.9 }], rc: b.rc || '#a2a8ae' };
    if (a > 250 && b.p.length <= 12) v.mk = { n: Math.min(7, Math.round(a / 180)), fr: 0.6 };
    return v;
  };
  data.buildings.forEach((b0, i) => {
    const b = varsayilan(b0);
    if (b.id === 904582255) return; // A Kapısı portalı src/a-kapisi.js'de özel olarak modellenir
    if (b.id === 7608704) { // Kimya Metalurji Fakültesi src/kimya-metalurji.js'de özel olarak modellenir
      const xs = b.p.map((p) => p[0]), zs = b.p.map((p) => p[1]);
      colliders.push({ p: b.p, ho: b.ho, top: b.b + 12.6, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
      return;
    }
    if (b.id === 1389339349 || b.id === 524505348 || b.id === 525244829 || b.id === 524030546 || b.id === 524032888 || b.id === 524030547 || b.id === 524026680 || b.id === 524027560) return; // Merkez Kütüphanesi, Yıldız Store, Kışla Mescidi & YTÜ Camisi özel modellenir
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
    const rr = (b.ec || b.es !== undefined || b.col || b.sk || b.can || b.mk || b.pir || b.kubbe) ? orientedRect(b.p) : null;
    const ua = rr ? [Math.cos(rr.a), Math.sin(rr.a)] : null, endC = b.ec ? C(b.ec) : wall;
    // Şehirde 3+ katlı apartmanların yaklaşık yarısının zemin katında dükkân (tip 6)
    const dukkanli = !b.c && b.h >= 9 && b.fs === undefined && ((Math.imul(typeof b.id === 'number' ? b.id : i, 2654435761) >>> 0) % 100) < 50;
    const fh = b.fh || 3.3, bay = b.bay || 2.8, fs = b.fs ?? (dukkanli ? 6 : 0), es = b.es ?? fs;
    const nrm = g.attributes.normal, cnt = nrm.count, cols = new Float32Array(cnt * 3), base = new Float32Array(cnt).fill(b.b), fac = new Float32Array(cnt * 4);
    for (let v = 0; v < cnt; v++) {
      const ny = nrm.getY(v), isEnd = ua && Math.abs(ny) < 0.5 && Math.abs(nrm.getX(v) * ua[0] + nrm.getZ(v) * ua[1]) > 0.7;
      const c = ny > 0.5 ? roof : isEnd ? endC : wall; cols[v * 3] = c.r; cols[v * 3 + 1] = c.g; cols[v * 3 + 2] = c.b;
      fac[v * 4] = fh; fac[v * 4 + 1] = bay; fac[v * 4 + 2] = isEnd ? es : fs; fac[v * 4 + 3] = b.h;
    }
    g.setAttribute('color', new THREE.BufferAttribute(cols, 3));
    g.setAttribute('aBase', new THREE.BufferAttribute(base, 1));
    g.setAttribute('aFac', new THREE.BufferAttribute(fac, 4));
    try { buildingDetails(b, rr, wall, detailGeoms); sehirCatisi(b, wall, detailGeoms); } catch { /* ayrıntı üretilemedi */ }
    g.deleteAttribute('uv');
    geoms.push(g);
    const xs = b.p.map((p) => p[0]), zs = b.p.map((p) => p[1]);
    colliders.push({ p: b.p, ho: b.ho, top: b.b + b.h + (b.rs ? (b.rh || 2.5) : 0) + (b.kubbe ? Math.max(...[b.kubbe].flat().map((k) => (k.kh ?? 2.2) + (k.h ?? 3.8))) : 0), x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) });
  });
  // Birleştirilmiş ağlar 256 m'lik karolara bölünür: görünmeyen karo ne ekranda ne gölge haritasında çizilir
  // (tek parça hâlinde bütün şehir her karede iki kez çiziliyordu)
  const winMat = windowMaterial(uniforms);
  parcali(root, geoms, winMat, true);
  if (roofGeoms.length) parcali(root, roofGeoms.map((g) => { g.deleteAttribute('uv'); return g; }), new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }), true);
  if (detailGeoms.length) parcali(root, detailGeoms, new THREE.MeshLambertMaterial({ vertexColors: true }), true);

  // Duvarlar ve çitler
  const wallGeo = [];
  for (const w of data.walls) {
    const wcx = w.p.reduce((s, p) => s + p[0], 0) / w.p.length;
    const wcz = w.p.reduce((s, p) => s + p[1], 0) / w.p.length;
    if (Math.hypot(wcx + 433.2, wcz + 334.5) < 12) continue; // Eğitim otopark rampası src/egitim-otopark.js'de özel modellenir
    for (let i = 0; i < w.p.length - 1; i++) {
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
  }
  if (wallGeo.length) parcali(root, wallGeo, new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.95 }), false);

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
  const insertCol = (c) => {
    for (let cx = Math.floor(c.x0 / CELL); cx <= Math.floor(c.x1 / CELL); cx++)
      for (let cz = Math.floor(c.z0 / CELL); cz <= Math.floor(c.z1 / CELL); cz++) { const k = key(cx, cz); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
  };
  for (const c of colliders) insertCol(c);
  function addBoxCollider(cx, cz, hw, hd, rot = 0, top = 4) {
    const cr = Math.cos(rot), sr = Math.sin(rot);
    const p = [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([lx, lz]) => [cx + lx * cr + lz * sr, cz - lx * sr + lz * cr]);
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (const [x, z] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const c = { p, top, x0, x1, z0, z1 };
    colliders.push(c); insertCol(c);
  }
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

  // Ağaçlar (Ortabahçe meydanı, otoparklar ve Yıldız Store Ring terminali içi açık kalsın)
  const segDist2 = (px, pz, ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
    const t = l2 ? Math.max(0, Math.min(1, ((px - ax) * dx + (pz - az) * dz) / l2)) : 0;
    return Math.hypot(px - ax - t * dx, pz - az - t * dz);
  };
  const parkAreas = data.areas.filter((a) => a.k === 'parking').map((a) => {
    const xs = a.p.map((p) => p[0]), zs = a.p.map((p) => p[1]);
    return { p: a.p, x0: Math.min(...xs) - 3, x1: Math.max(...xs) + 3, z0: Math.min(...zs) - 3, z1: Math.max(...zs) + 3 };
  });
  const nearParking = (x, z) => parkAreas.some((a) => {
    if (x < a.x0 || x > a.x1 || z < a.z0 || z > a.z1) return false;
    if (pointInPoly(x, z, a.p)) return true;
    for (let i = 0; i < a.p.length; i++) {
      const [ax, az] = a.p[i], [bx, bz] = a.p[(i + 1) % a.p.length];
      if (segDist2(x, z, ax, az, bx, bz) < 2.6) return true;
    }
    return false;
  });
  const inTerminal = (x, z) => {
    const dx = x - 133, dz = z + 15, c = 0.925, sn = 0.38;
    const u = dx * c + dz * sn, v = -dx * sn + dz * c;
    return u > -56 && u < 50 && v > -22 && v < 24;
  };
  const inHamam = (x, z) => {
    if (!hamCut) return false;
    const dx = x - hamCut.cx, dz = z - hamCut.cz;
    const u = dx * hamCut.ca + dz * hamCut.sa, v = -dx * hamCut.sa + dz * hamCut.ca;
    const vw = -26.3 - 0.079 * (u + 47.5);
    return u > -49.5 && u < 27.0 && v > vw - 2.5 && v < -7.5;
  };
  const inLib = (x, z) => {
    if (!libCut) return false;
    const dx = x - libCut.cx, dz = z - libCut.cz;
    const u = dx * libCut.ca + dz * libCut.sa, v = -dx * libCut.sa + dz * libCut.ca;
    return u > -47.0 && u < 29.5 && v > -39.5 && v < 31.0;
  };
  const trees = data.trees.filter(([x, z]) => !isBlocked(x, z, 1) && !nearParking(x, z) && !inTerminal(x, z) && !inHamam(x, z) && !inLib(x, z) && Math.hypot(x - ORTABAHCE_MERKEZ.x, z - ORTABAHCE_MERKEZ.z) > 9 && Math.hypot(x - SAHNE.x, z - SAHNE.z) > 13); // bayrak ve sahne çevresi açık
  // Karo başına ayrı örnekli ağ: uzaktaki/arkadaki karoların ağaçları çizilmez
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.26, 2.4, 6).translate(0, 1.2, 0), crownGeo = new THREE.IcosahedronGeometry(1.9, 0).translate(0, 3.6, 0);
  const trunkMat = new THREE.MeshLambertMaterial({ color: 0x6b4b33 }), crownMat = new THREE.MeshLambertMaterial({ flatShading: true });
  const tm = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const greens = ['#5f8f3e', '#6f9e48', '#4f7f3a', '#7aa652', '#587f35'].map(C);
  const agacKova = new Map();
  for (const t of trees) { const k = Math.floor(t[0] / KARO) + ',' + Math.floor(t[1] / KARO); if (!agacKova.has(k)) agacKova.set(k, []); agacKova.get(k).push(t); }
  for (const liste of agacKova.values()) {
    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, liste.length), crowns = new THREE.InstancedMesh(crownGeo, crownMat, liste.length);
    liste.forEach(([x, z, s0], i) => {
      const h = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453, r = h - Math.floor(h), sc = s0 || (0.75 + r * 0.7);
      q.setFromAxisAngle(up, r * 6.28);
      tm.compose(p.set(x, heightAt(x, z) - 0.2, z), q, s.set(sc, sc * (0.9 + r * 0.4), sc));
      trunks.setMatrixAt(i, tm); crowns.setMatrixAt(i, tm); crowns.setColorAt(i, col.copy(greens[Math.floor(r * 5)]));
    });
    trunks.computeBoundingSphere(); crowns.computeBoundingSphere(); // örneklerin hepsini kapsasın (kırpma doğru çalışsın)
    trunks.castShadow = crowns.castShadow = true; crowns.receiveShadow = true;
    root.add(trunks, crowns);
  }

  // Etiketler ve gezi listesi
  const labels = data.buildings.filter((b) => b.c && b.n).map((b) => { const [x, z] = centroid(b.p); return { name: b.n, x, z, y: b.b + b.h + (b.rh || 0) + 2.5 }; });
  const sahaSay = {};
  for (const a of data.areas) if (a.k === 'pitch' && a.y !== undefined) {
    const [x, z] = centroid(a.p);
    if (pointInPoly(x, z, data.campus)) {
      const ad = { soccer: '⚽ Futbol sahası', basketball: '🏀 Basketbol sahası', tennis: '🎾 Tenis kortu', volleyball: '🏐 Voleybol sahası' }[a.s] || '🏟️ Saha';
      const n = (sahaSay[ad] = (sahaSay[ad] || 0) + 1);
      const etiket = a.s === 'soccer' || a.s === 'basketball' ? `${ad} ${n}` : ad;
      labels.push({ name: etiket, x, z, y: a.y + 3, minor: !(a.s === 'soccer' || a.s === 'basketball') });
    }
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

  return { uniforms, winMat, isBlocked, topAt, heightAt, addWalkSurface, addBoxCollider, labels, places, walkways, bigTrees, setZone: ortabahce.setZone, update: ortabahce.update };
}
