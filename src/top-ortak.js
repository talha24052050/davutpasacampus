// Sahalardaki top: istemci ve sunucunun ortak saha ölçüleri ve fiziği (three.js kullanmaz).
// Fizik 2,5 boyutlu: x, z sahada; y zeminden yükseklik. Sahalar tel örgülü sayılır (top kenardan seker).

const centroid = (pts) => [pts.reduce((a, p) => a + p[0], 0) / pts.length, pts.reduce((a, p) => a + p[1], 0) / pts.length];
export function icinde(x, z, P) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [xi, zi] = P[i], [xj, zj] = P[j]; if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) c = !c; }
  return c;
}

// Bir dikdörtgen saha için en küçük alanlı yönlü sınır kutusu (L uzun kenar, a: uzun kenarın açısı)
export function orientedRect(pts) {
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

// Kampüs içindeki futbol ve basketbol sahaları; çizgilerle aynı ölçüler (world.js drawPitchLines)
export function topSahalari(data) {
  const out = [];
  for (const a of data.areas || []) {
    if (a.k !== 'pitch' || (a.s !== 'soccer' && a.s !== 'basketball')) continue;
    const [cx, cz] = centroid(a.p); if (!icinde(cx, cz, data.campus)) continue;
    const r = orientedRect(a.p), futbol = a.s === 'soccer';
    const s = { id: out.length, tur: futbol ? 'futbol' : 'basket', x: r.x, z: r.z, a: r.a, L: r.L, W: r.W, ca: Math.cos(r.a), sa: Math.sin(r.a) };
    if (futbol) { const m = Math.min(2, r.L * 0.03); s.cizgi = r.L / 2 - m; s.kale = r.W > 50 ? 3.66 : 2.5; s.kaleH = r.W > 50 ? 2.44 : 2; } // halı sahada kale 5 x 2 m
    else { const l = Math.min(28, r.L - 1); s.cizgi = l / 2; s.pota = l / 2 - 1.575; }
    out.push(s);
  }
  return out;
}

// Dünya <-> saha yerel (u: uzun kenar boyunca, v: enine)
export const yerel = (s, x, z) => [(x - s.x) * s.ca + (z - s.z) * s.sa, -(x - s.x) * s.sa + (z - s.z) * s.ca];
export const dunya = (s, u, v) => [s.x + u * s.ca - v * s.sa, s.z + u * s.sa + v * s.ca];

export const TOP_R = { futbol: 0.11, basket: 0.12 };
export const TEKME_YAKIN = 1.1; // yürürken topa bu kadar yaklaşınca sürer (m)
export const SUT_YAKIN = 2.6; // E ile şut için en fazla (m)
export const POTA_Y = 3.05;

export const TAKIM = { A: '🔵 Lacivert', B: '🟡 Sarı' };
export const yeniTop = (s) => ({ x: s.x, z: s.z, y: 0, vx: 0, vz: 0, vy: 0 });
export const hareketli = (b) => b.y > 0.001 || Math.abs(b.vx) + Math.abs(b.vz) + Math.abs(b.vy) > 0.02;

// Bir fizik adımı. Dönüş: null, { gol: 'A'|'B' } (futbol: A batı kalesine, B doğu kalesine atar) veya { sayi: 'A'|'B' } (basket)
export function topAdim(s, b, dt) {
  const futbol = s.tur === 'futbol', sek = futbol ? 0.5 : 0.78;
  const py = b.y;
  b.vy -= 9.8 * dt; b.y += b.vy * dt;
  if (b.y <= 0) { b.y = 0; b.vy = -b.vy * sek; if (b.vy < 0.6) b.vy = 0; }
  // Yerde yuvarlanma sürtünmesi, havada hafif sürüklenme
  const sur = futbol ? 0.7 : 1.4, v = Math.hypot(b.vx, b.vz);
  if (v > 0 && b.y === 0) { const k = Math.max(0, v - sur * dt) / v * Math.exp(-dt * 0.08); b.vx *= k; b.vz *= k; }
  b.x += b.vx * dt; b.z += b.vz * dt;
  let [u, w] = yerel(s, b.x, b.z);
  let olay = null;
  if (futbol && Math.abs(u) > s.cizgi + 0.15 && Math.abs(w) < s.kale && b.y < s.kaleH) olay = { gol: u > 0 ? 'A' : 'B' };
  if (!futbol) for (const sd of [1, -1]) {
    // Pota: halkanın içinden aşağı geçerse sayı
    if (py >= POTA_Y && b.y < POTA_Y && b.vy < 0 && Math.hypot(u - sd * s.pota, w) < 0.3) { olay = { sayi: sd > 0 ? 'A' : 'B' }; b.vx *= 0.15; b.vz *= 0.15; }
  }
  // Tel örgü: kenarlardan sek (görsel top yarıçapıyla uyumlu: futbol 2x, basket 1.5x)
  const rGor = TOP_R[s.tur] * (futbol ? 2 : 1.5);
  const U = s.L / 2 - rGor, V = s.W / 2 - rGor;
  const [lu, lv] = [b.vx * s.ca + b.vz * s.sa, -b.vx * s.sa + b.vz * s.ca];
  let nu = lu, nv = lv;
  if (Math.abs(u) > U) { u = Math.sign(u) * U; if (Math.sign(lu) === Math.sign(u)) nu = -lu * 0.55; }
  if (Math.abs(w) > V) { w = Math.sign(w) * V; if (Math.sign(lv) === Math.sign(w)) nv = -lv * 0.55; }
  if (nu !== lu || nv !== lv || Math.abs(u) === U || Math.abs(w) === V) {
    [b.x, b.z] = dunya(s, u, w); b.vx = nu * s.ca - nv * s.sa; b.vz = nu * s.sa + nv * s.ca;
  }
  if (!hareketli(b)) { b.vx = b.vz = b.vy = 0; b.y = 0; }
  return olay;
}

// Basket şutu: en yakın potaya, mesafe arttıkça daha az isabetli yay (r: 0..1 rastgele sayılar)
export function basketSutu(s, b, r1, r2) {
  const [u, w] = yerel(s, b.x, b.z), sd = u >= 0 ? 1 : -1;
  const [hx, hz] = dunya(s, sd * s.pota, 0);
  const dx = hx - b.x, dz = hz - b.z, d = Math.hypot(dx, dz) || 0.01;
  const dy = POTA_Y - b.y, tepe = 1 + d * 0.08; // tepe noktası potanın bu kadar üstünde
  const t = Math.sqrt((2 * (dy + tepe)) / 9.8) + Math.sqrt((2 * tepe) / 9.8); // uçuş süresi (pota üstünden inerken girsin)
  const hata = Math.min(0.4, 0.05 + d * 0.022);
  const vy = (dy + 0.5 * 9.8 * t * t) / t;
  const k = 1 + (r1 - 0.5) * hata, yan = (r2 - 0.5) * hata;
  return { vx: (dx / t) * k - (dz / d) * yan * d / t, vz: (dz / t) * k + (dx / d) * yan * d / t, vy };
}

export const temizTekme = (m) => {
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  let vx = n(m.vx), vz = n(m.vz); const sp = Math.hypot(vx, vz);
  if (sp > 22) { vx *= 22 / sp; vz *= 22 / sp; }
  return { vx, vz, vy: Math.min(13, Math.max(0, n(m.vy))) };
};
