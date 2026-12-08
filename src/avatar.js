// Bloklu karakter: gövde, baş, saç, kollar, bacaklar; yürürken kol/bacak sallanır.
// Duruşlar: 'stand' (yürü), 'ride' (scooter üstünde, gidona tutunur), 'sit' (halıda bağdaş), 'hide' (araç içinde)
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const LOOK_OPTIONS = {
  shirt: ['#1d3466', '#f2b632', '#c0392b', '#2e8b57', '#ffffff', '#6c3fa0', '#e67e22', '#2c2c2c'],
  pants: ['#2b3a55', '#3b3b3b', '#6b5a45', '#1f4e79', '#8a8a8a', '#4a2f27'],
  skin: ['#f3d2b3', '#e0b48f', '#c68e63', '#9a6644', '#6b4430'],
  hair: ['#1e1a17', '#4a3020', '#8b5a2b', '#d8b46a', '#a33', '#ddd'],
};
const pick = (a, r = Math.random) => a[Math.floor(r() * a.length)];
export const randomLook = (r = Math.random) => ({ shirt: pick(LOOK_OPTIONS.shirt, r), pants: pick(LOOK_OPTIONS.pants, r), skin: pick(LOOK_OPTIONS.skin, r), hair: pick(LOOK_OPTIONS.hair, r) });
export const validLook = (l) => l && ['shirt', 'pants', 'skin', 'hair'].every((k) => /^#[0-9a-f]{3,6}$/i.test(l[k] || ''));

const geo = {
  leg: new THREE.BoxGeometry(0.24, 0.8, 0.26).translate(0, -0.4, 0),
  body: new THREE.BoxGeometry(0.6, 0.72, 0.34),
  arm: new THREE.BoxGeometry(0.18, 0.68, 0.2).translate(0, -0.32, 0),
  head: new THREE.BoxGeometry(0.42, 0.42, 0.42),
  hair: new THREE.BoxGeometry(0.46, 0.14, 0.46),
  eye: new THREE.BoxGeometry(0.06, 0.06, 0.02),
};
// Üst gövde şablonu: gövde 0, baş 1, saç 2, gözler 3-4 (parça numarası köşe başına saklanır; renk bundan boyanır)
const UST_MAT = new THREE.MeshLambertMaterial({ vertexColors: true });
let ustSablon = null;
function ustGovde() {
  if (!ustSablon) {
    const yer = [[geo.body, 0, 1.18, 0], [geo.head, 0, 1.76, 0], [geo.hair, 0, 1.99, -0.01], [geo.eye, -0.1, 1.78, 0.215], [geo.eye, 0.1, 1.78, 0.215]];
    const gs = yer.map(([g, x, y, z]) => { const c = g.clone().translate(x, y, z); c.deleteAttribute('uv'); return c.toNonIndexed(); });
    const parca = []; gs.forEach((g, i) => { for (let k = 0; k < g.attributes.position.count; k++) parca.push(i); });
    ustSablon = mergeGeometries(gs); ustSablon.userData.parca = parca;
  }
  const g = ustSablon.clone(); g.userData.parca = ustSablon.userData.parca;
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3));
  return g;
}
// Dükkân aksesuarları: kafa (kep/şapka/bere), yüz (gözlük), boyun (atkı). Parçalar [geometri, renk, x, y, z]
const kutu = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const AKS_PARCA = {
  kep: [[kutu(0.44, 0.12, 0.44), '#1b1b1f', 0, 2.08, 0], [kutu(0.64, 0.035, 0.64), '#1b1b1f', 0, 2.155, 0], [kutu(0.04, 0.2, 0.04), '#f2b632', 0.28, 2.06, 0.28]],
  sapka: [[kutu(0.47, 0.17, 0.47), '#1d3466', 0, 2.06, -0.01], [kutu(0.42, 0.03, 0.22), '#f2b632', 0, 2.0, 0.31], [kutu(0.1, 0.06, 0.01), '#f2b632', 0, 2.08, 0.237]],
  bere: [[kutu(0.48, 0.2, 0.48), '#c0392b', 0, 2.06, -0.01], [kutu(0.5, 0.06, 0.5), '#ecf0f1', 0, 1.97, -0.01], [kutu(0.12, 0.12, 0.12), '#ecf0f1', 0, 2.22, -0.01]],
  gozluk: [[kutu(0.15, 0.09, 0.02), '#111', -0.1, 1.79, 0.226], [kutu(0.15, 0.09, 0.02), '#111', 0.1, 1.79, 0.226], [kutu(0.44, 0.025, 0.02), '#111', 0, 1.815, 0.226]],
  atki: [[kutu(0.5, 0.13, 0.4), null, 0, 1.52, 0], [kutu(0.13, 0.42, 0.05), null, -0.13, 1.3, 0.2]],
};
const matCache = new Map();
const mat = (c) => { if (!matCache.has(c)) matCache.set(c, new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };

// Duruş başına: gövde yüksekliği, bacak/kol açısı, bacakların yana açılması
const POSES = {
  stand: { y: 0, leg: 0, arm: 0, spread: 0 },
  ride: { y: 0.2, leg: 0, arm: -0.75, spread: 0 },
  sit: { y: -0.52, leg: -1.56, arm: -0.32, spread: 0.42 },
  seat: { y: 0.16, leg: -1.2, arm: -0.15, spread: 0.05 }, // otobüs koltuğu (oturak 0.98 m)
  drive: { y: 0.16, leg: -1.2, arm: -1.0, spread: 0.05 }, // şoför: eller direksiyonda
};

export function makeAvatar(look) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ'; // önce yön, sonra eğim (otobüs yokuşta)
  const rig = new THREE.Group(); g.add(rig);
  const part = (geom, color, x, y, z) => { const m = new THREE.Mesh(geom, mat(color)); m.position.set(x, y, z); m.castShadow = true; rig.add(m); return m; };
  const legL = part(geo.leg, look.pants, -0.15, 0.82, 0), legR = part(geo.leg, look.pants, 0.15, 0.82, 0);
  const armL = part(geo.arm, look.shirt, -0.4, 1.5, 0), armR = part(geo.arm, look.shirt, 0.4, 1.5, 0);
  // Gövde + baş + saç + gözler birbirine göre hareket etmez: köşe renkli tek parça (5 çizim yerine 1)
  const ustGeo = ustGovde(), body = new THREE.Mesh(ustGeo, UST_MAT); body.castShadow = true; rig.add(body);
  const boya = (l) => {
    const c = ustGeo.attributes.color, renk = [l.shirt, l.skin, l.hair, '#222', '#222'].map((h) => new THREE.Color(h));
    for (let i = 0; i < c.count; i++) { const r = renk[ustGeo.userData.parca[i]]; c.setXYZ(i, r.r, r.g, r.b); }
    c.needsUpdate = true;
  };
  boya(look);
  // Çay emote'u için ince belli bardak (sağ elde)
  const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.038, 0.12, 8), new THREE.MeshLambertMaterial({ color: 0xb4441e, transparent: true, opacity: 0.88 }));
  cup.position.set(0, -0.7, 0.06); cup.visible = false; armR.add(cup);
  let phase = 0, pose = 'stand', yOff = 0, emote = null, et = 0;
  const to = (o, key, v, k) => { o[key] += (v - o[key]) * k; };
  function animEmote(dt) {
    et += dt; const k = 1 - Math.exp(-dt * 8), s = Math.sin;
    let ry = 0, rx = 0, rz = 0, y = 0, lL = 0, lR = 0, sp = 0, aL = 0, aR = 0, zL = 0, zR = 0;
    if (emote === 'cimen') { rx = -1.5; y = 0.24; aL = aR = -2.9; zL = -0.35; zR = 0.35; sp = 0.25; lR = 0.25 + s(et * 1.3) * 0.05; } // çimlere sırtüstü uzan, eller başın altında
    else if (emote === 'cay') { y = -0.72; lL = lR = -1.45; sp = 0.35; aL = -0.3; aR = et % 5 < 1.2 ? -2.35 : -1.1; } // bağdaş kur, arada bir yudum
    else if (emote === 'halay') { // omuz omuza halay: zıpla, omuz salla, kollar yanda
      const b = s(et * 7); y = Math.abs(b) * 0.13; lL = b * 0.45; lR = -b * 0.45; zL = -1.15 - s(et * 3.5) * 0.15; zR = 1.15 + s(et * 3.5) * 0.15; ry = s(et * 3.5) * 0.3; rz = s(et * 7) * 0.05;
    } else if (emote === 'dans') { // sağa sola salın, kollar havada dönüşümlü
      const b = s(et * 6); y = Math.abs(s(et * 12)) * 0.08; ry = b * 0.5; rz = b * 0.08; lL = b * 0.35; lR = -b * 0.35; aL = -2.6 + b * 0.5; aR = -2.6 - b * 0.5; zL = -0.3; zR = 0.3;
    } else if (emote === 'selam') { aR = -2.55; zR = -0.55; rx = -0.04; } // dik dur, sağ el alında
    else if (emote === 'kapan') { rx = 1.42; y = 0.24; aL = -2.9 + s(et * 9) * 0.35; aR = -2.9 - s(et * 9) * 0.35; } // vizeden çıkıp yere kapan, yumrukla yeri döv
    to(rig.rotation, 'x', rx, k); to(rig.rotation, 'y', ry, k); to(rig.rotation, 'z', rz, k); to(rig.position, 'y', y, k);
    to(legL.rotation, 'x', lL, k); to(legR.rotation, 'x', lR, k); to(legL.rotation, 'z', -sp, k); to(legR.rotation, 'z', sp, k);
    to(armL.rotation, 'x', aL, k); to(armR.rotation, 'x', aR, k); to(armL.rotation, 'z', zL, k); to(armR.rotation, 'z', zR, k);
    body.position.y = 0;
  }
  // Aksesuarlar gövdeye bağlanır (yürürken baş ile birlikte yaylanır); renk: atkının fakülte rengi
  let aksGrup = null;
  function setAks(aks, renk = '#f2b632') {
    if (aksGrup) { body.remove(aksGrup); aksGrup = null; }
    const ids = Object.values(aks || {}).filter((id) => AKS_PARCA[id]);
    if (!ids.length) return;
    aksGrup = new THREE.Group();
    for (const id of ids) for (const [geom, c, x, y, z] of AKS_PARCA[id]) {
      const m = new THREE.Mesh(geom, mat(c || renk)); m.position.set(x, y, z); m.castShadow = true; m.userData.sharedGeo = true; aksGrup.add(m);
    }
    if (g.layers.mask !== 1) aksGrup.traverse((m) => { m.layers.mask = g.layers.mask; });
    body.add(aksGrup);
  }
  return {
    group: g,
    setAks,
    setLook(l) { legL.material = legR.material = mat(l.pants); armL.material = armR.material = mat(l.shirt); boya(l); },
    // off: araç içindeki yer [x, z] (koltuk); yoksa merkez
    // off[2]: ek yükseklik (otobüste ayakta duran / tavanda oturan yolcu)
    setPose(p, off = null) { pose = p; if (p !== 'stand') { emote = null; cup.visible = false; } yOff = off?.[2] || 0; rig.visible = p !== 'hide'; rig.position.x = off ? off[0] : 0; rig.position.z = off ? off[1] - 0.04 : 0; if (off) rig.position.y = (POSES[p]?.y ?? 0) + yOff; },
    // Kampüs emote'ları (yalnızca ayaktayken): cimen, cay, halay, kapan; null: bitir
    setEmote(e) { emote = pose === 'stand' ? e : null; et = 0; cup.visible = emote === 'cay'; },
    get emote() { return emote; },
    dispose() { ustGeo.dispose(); cup.geometry.dispose(); cup.material.dispose(); },
    animate(dt, speed) {
      if (emote) return animEmote(dt);
      const P = POSES[pose] || POSES.stand;
      const walking = pose === 'stand' && speed > 0.2;
      phase += dt * (walking ? 3 + speed * 1.1 : 0);
      const a = walking ? Math.sin(phase) * Math.min(0.9, 0.35 + speed * 0.08) : 0;
      const k = 1 - Math.exp(-dt * 12);
      legL.rotation.x += (P.leg + a - legL.rotation.x) * k; legR.rotation.x += (P.leg - a - legR.rotation.x) * k;
      legL.rotation.z += (-P.spread - legL.rotation.z) * k; legR.rotation.z += (P.spread - legR.rotation.z) * k;
      armL.rotation.x += (P.arm - a - armL.rotation.x) * k; armR.rotation.x += (P.arm + a - armR.rotation.x) * k;
      rig.position.y += (P.y + yOff - rig.position.y) * k;
      body.position.y = walking ? Math.abs(Math.sin(phase)) * 0.04 : 0; // gövde (başla birlikte) hafif yaylanır
      rig.rotation.x += -rig.rotation.x * k; rig.rotation.y += -rig.rotation.y * k; rig.rotation.z += -rig.rotation.z * k;
      armL.rotation.z += -armL.rotation.z * k; armR.rotation.z += -armR.rotation.z * k;
    },
  };
}
