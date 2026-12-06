// Kampüs kedileri ve köpekleri: Ortabahçe, Büyük Ev, Hokka ve Kayıntı çevresinde dolaşır.
// Dolaşma ortak saate bağlı (herkes aynı yerde görür). E ile sevince kalp çıkar ve 1 dakika seni takip eder
// (takip yalnızca senin ekranında; diğerleri hayvanı kendi yerinde görür).
import * as THREE from 'three';

const TAKIP_MS = 60000, ADIM = 9; // her ADIM saniyede bir yeni hedef
const HAYVANLAR = [
  // ad, tür, renkler [gövde, ikinci renk], yuva x, z, yarıçap
  ['Tekir', 'kedi', ['#c9853a', '#7a4a1e'], -185, -50, 14],
  ['Pamuk', 'kedi', ['#f1efe9', '#d8d2c8'], -170, -70, 12],
  ['Zeytin', 'kedi', ['#1e1d22', '#2c2b31'], -205, -30, 12],
  ['Karabaş', 'kopek', ['#3a2b20', '#c8a57a'], -190, -60, 18],
  ['Paşa', 'kedi', ['#8d8f96', '#5f6168'], -216, -125, 10],
  ['Duman', 'kedi', ['#6d6f77', '#e8e6e0'], -228, -150, 9],
  ['Mırmır', 'kedi', ['#e8e2d6', '#c9853a'], -262, -160, 9],
  ['Karamel', 'kedi', ['#d9a86c', '#f4ead9'], -288, -198, 9],
  ['Çomar', 'kopek', ['#e9dcc4', '#a67c52'], -300, -205, 12],
];

function hash(a, b) { let h = (a * 374761393 + b * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

function govde(tur, [c1, c2]) {
  const g = new THREE.Group(), m1 = new THREE.MeshLambertMaterial({ color: c1 }), m2 = new THREE.MeshLambertMaterial({ color: c2 });
  const kopek = tur === 'kopek', s = kopek ? 1.8 : 1.3; // oyunda görünsün diye gerçeğinden biraz büyük
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w * s, h * s, d * s), m); b.position.set(x * s, y * s, z * s); b.castShadow = true; g.add(b); return b; };
  box(0.22, 0.2, 0.5, m1, 0, 0.3, 0); // gövde
  box(0.16, 0.06, 0.34, m2, 0, 0.41, -0.02); // sırt deseni
  const bas = box(0.2, 0.18, 0.18, m1, 0, 0.44, 0.3);
  box(0.1, 0.07, 0.06, m2, 0, 0.4, 0.4); // burun
  const goz = new THREE.MeshBasicMaterial({ color: kopek ? 0x111111 : 0x9bd34a });
  for (const x of [-0.05, 0.05]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.03 * s, 0.03 * s, 0.01), goz); e.position.set(x * s, 0.47 * s, 0.395 * s); g.add(e); }
  if (kopek) for (const x of [-0.11, 0.11]) box(0.04, 0.14, 0.08, m2, x, 0.44, 0.27); // sarkık kulak
  else for (const x of [-0.06, 0.06]) { const k = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.09, 4), m1); k.position.set(x, 0.57, 0.28); g.add(k); }
  const bacak = [];
  for (const [x, z] of [[-0.07, 0.17], [0.07, 0.17], [-0.07, -0.17], [0.07, -0.17]]) bacak.push(box(0.06, 0.22, 0.06, m1, x, 0.11, z));
  const kuyruk = new THREE.Group(); kuyruk.position.set(0, 0.36 * s, -0.25 * s);
  const kb = new THREE.Mesh(new THREE.BoxGeometry(0.05 * s, 0.05 * s, (kopek ? 0.22 : 0.34) * s), m2); kb.position.z = -0.15 * s; kuyruk.add(kb); g.add(kuyruk);
  return { g, bas, bacak, kuyruk, s };
}

// Kalp: tuval dokulu küçük sprite'lar
const kalpTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'); x.font = '52px serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('❤️', 32, 36);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();

export function createKediler({ scene, world, sharedNow }) {
  const free = (x, z) => !world.isBlocked(x, z, 0.6);
  const list = HAYVANLAR.map(([ad, tur, renk, hx, hz, R], i) => {
    // Yuva bir binanın içine düştüyse en yakın boş yere kaydır
    let cx = hx, cz = hz;
    for (let r = 0; r < 30 && !free(cx, cz); r += 1.5) for (let a = 0; a < 8; a++) { const x = hx + Math.cos(a) * r, z = hz + Math.sin(a) * r; if (free(x, z)) { cx = x; cz = z; r = 99; break; } }
    const b = govde(tur, renk); scene.add(b.g);
    return { i, ad, tur, cx, cz, R, ...b, x: cx, z: cz, rot: 0, hiz: 0, takip: 0, don: false };
  });
  // k. adımın hedefi: yuva çevresinde, bina dışında, yuvadan düz çizgiyle ulaşılabilir bir nokta
  const hedefCache = new Map();
  function hedef(h, k) {
    const key = h.i * 1e7 + k; if (hedefCache.has(key)) return hedefCache.get(key);
    let p = [h.cx, h.cz];
    for (let j = 0; j < 6; j++) {
      const a = hash(h.i * 31 + j, k) * Math.PI * 2, r = Math.sqrt(hash(k, h.i * 17 + j)) * h.R;
      const x = h.cx + Math.cos(a) * r, z = h.cz + Math.sin(a) * r;
      let ok = true; for (let f = 0.25; f <= 1; f += 0.25) if (!free(h.cx + (x - h.cx) * f, h.cz + (z - h.cz) * f)) { ok = false; break; }
      if (ok) { p = [x, z]; break; }
    }
    if (hedefCache.size > 500) hedefCache.clear();
    hedefCache.set(key, p); return p;
  }
  function dolasma(h, t) {
    const u = t / ADIM + hash(h.i, 999) * ADIM, k = Math.floor(u), f = u - k;
    const [ax, az] = hedef(h, k), [bx, bz] = hedef(h, k + 1);
    const m = THREE.MathUtils.smoothstep(Math.min(1, f * 1.8), 0, 1); // adımın ~%55'i yürü, kalanında otur
    return [ax + (bx - ax) * m, az + (bz - az) * m, f < 0.55 ? 1 : 0];
  }

  const kalpler = [];
  function kalpCikar(h) {
    for (let j = 0; j < 4; j++) {
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: kalpTex, transparent: true, depthWrite: false }));
      sp.scale.setScalar(0.45); sp.position.set(h.x + (Math.random() - 0.5) * 0.5, h.g.position.y + 0.7 * h.s, h.z + (Math.random() - 0.5) * 0.5);
      scene.add(sp); kalpler.push({ sp, t: -j * 0.18 });
    }
  }

  let animT = 0;
  return {
    update(dt, player) {
      animT += dt;
      const t = sharedNow() / 1000, now = performance.now();
      for (const h of list) {
        let tx, tz, yurur;
        if (h.takip > now) { // sahibinin 1,5 m arkasına gel
          const bx = player.x - Math.sin(player.rot) * 1.6 - Math.cos(player.rot) * (h.i % 2 ? 0.7 : -0.7), bz = player.z - Math.cos(player.rot) * 1.6 + Math.sin(player.rot) * (h.i % 2 ? 0.7 : -0.7);
          tx = bx; tz = bz; yurur = Math.hypot(bx - h.x, bz - h.z) > 0.4;
        } else {
          [tx, tz, yurur] = dolasma(h, t);
          if (h.takip) { h.takip = 0; h.don = true; }
        }
        const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz);
        if (h.don || h.takip > now) { // takipte ya da yuvaya dönüşte kendisi yürür
          const v = Math.min(d * 2.5, h.takip > now ? 10 : 3.5), k = d > 1e-3 ? Math.min(1, (v * dt) / d) : 0;
          const nx = h.x + dx * k, nz = h.z + dz * k;
          if (free(nx, nz) || !free(h.x, h.z)) { h.x = nx; h.z = nz; } else if (free(nx, h.z)) h.x = nx; else if (free(h.x, nz)) h.z = nz;
          h.hiz = v * (d > 0.05 ? 1 : 0); yurur = d > 0.3;
          if (h.don && d < 0.5) h.don = false;
        } else { h.hiz = d / Math.max(dt, 1e-3); h.x = tx; h.z = tz; }
        if (d > 0.02) h.rot += Math.atan2(Math.sin(Math.atan2(dx, dz) - h.rot), Math.cos(Math.atan2(dx, dz) - h.rot)) * Math.min(1, dt * 8);
        h.g.position.set(h.x, world.heightAt(h.x, h.z), h.z); h.g.rotation.y = h.rot;
        const sall = yurur ? Math.sin(animT * 14 + h.i) * 0.6 : 0;
        h.bacak.forEach((b, j) => { b.rotation.x = j === 0 || j === 3 ? sall : -sall; });
        h.kuyruk.rotation.set(yurur ? 0.3 : -0.5, Math.sin(animT * (h.tur === 'kopek' && h.takip > now ? 18 : 3) + h.i) * 0.5, 0);
        h.bas.rotation.y = yurur ? 0 : Math.sin(animT * 0.7 + h.i * 2) * 0.4;
      }
      for (let j = kalpler.length - 1; j >= 0; j--) {
        const k = kalpler[j]; k.t += dt; if (k.t < 0) { k.sp.visible = false; continue; }
        k.sp.visible = true; k.sp.position.y += dt * 0.9; k.sp.material.opacity = Math.max(0, 1 - k.t / 1.4);
        if (k.t > 1.4) { scene.remove(k.sp); k.sp.material.dispose(); kalpler.splice(j, 1); }
      }
    },
    list,
    yakin(x, z) { let best = null, bd = 2.6; for (const h of list) { const d = Math.hypot(h.x - x, h.z - z); if (d < bd) { bd = d; best = h; } } return best; },
    sev(h) { kalpCikar(h); h.takip = performance.now() + TAKIP_MS; h.don = false; },
    // Türkçe belirtme hâli: Tekir'i, Pamuk'u, Paşa'yı, Çomar'ı
    ismi(h) { const v = (h.ad.match(/[aeıioöuüAEIİOÖUÜ]/g) || ['a']).pop().toLowerCase(), e = { a: 'ı', ı: 'ı', o: 'u', u: 'u', e: 'i', i: 'i', ö: 'ü', ü: 'ü' }[v] || 'ı'; return `${h.ad}'${/[aeıioöuü]$/i.test(h.ad) ? 'y' : ''}${e}`; },
    simge: (h) => (h.tur === 'kopek' ? '🐶' : '🐱'),
    takipte: (h) => h.takip > performance.now(),
  };
}
