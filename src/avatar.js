// Bloklu karakter: gövde, baş, saç, kollar, bacaklar; yürürken kol/bacak sallanır.
// Duruşlar: 'stand' (yürü), 'ride' (scooter üstünde, gidona tutunur), 'sit' (halıda bağdaş), 'hide' (araç içinde)
import * as THREE from 'three';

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
const matCache = new Map();
const mat = (c) => { if (!matCache.has(c)) matCache.set(c, new THREE.MeshLambertMaterial({ color: c })); return matCache.get(c); };

// Duruş başına: gövde yüksekliği, bacak/kol açısı, bacakların yana açılması
const POSES = {
  stand: { y: 0, leg: 0, arm: 0, spread: 0 },
  ride: { y: 0.2, leg: 0, arm: -0.75, spread: 0 },
  sit: { y: -0.72, leg: -1.45, arm: -0.25, spread: 0.35 },
  seat: { y: 0.16, leg: -1.2, arm: -0.15, spread: 0.05 }, // otobüs koltuğu (oturak 0.98 m)
  drive: { y: 0.16, leg: -1.2, arm: -1.0, spread: 0.05 }, // şoför: eller direksiyonda
};

export function makeAvatar(look) {
  const g = new THREE.Group();
  g.rotation.order = 'YXZ'; // önce yön, sonra eğim (otobüs yokuşta)
  const rig = new THREE.Group(); g.add(rig);
  const part = (geom, color, x, y, z) => { const m = new THREE.Mesh(geom, mat(color)); m.position.set(x, y, z); m.castShadow = true; rig.add(m); return m; };
  const legL = part(geo.leg, look.pants, -0.15, 0.82, 0), legR = part(geo.leg, look.pants, 0.15, 0.82, 0);
  const body = part(geo.body, look.shirt, 0, 1.18, 0);
  const armL = part(geo.arm, look.shirt, -0.4, 1.5, 0), armR = part(geo.arm, look.shirt, 0.4, 1.5, 0);
  const head = part(geo.head, look.skin, 0, 1.76, 0);
  const hair = part(geo.hair, look.hair, 0, 1.99, -0.01);
  part(geo.eye, '#222', -0.1, 1.78, 0.215); part(geo.eye, '#222', 0.1, 1.78, 0.215);
  let phase = 0, pose = 'stand', yOff = 0;
  return {
    group: g,
    setLook(l) { legL.material = legR.material = mat(l.pants); body.material = armL.material = armR.material = mat(l.shirt); head.material = mat(l.skin); hair.material = mat(l.hair); },
    // off: araç içindeki yer [x, z] (koltuk); yoksa merkez
    // off[2]: ek yükseklik (otobüste ayakta duran / tavanda oturan yolcu)
    setPose(p, off = null) { pose = p; yOff = off?.[2] || 0; rig.visible = p !== 'hide'; rig.position.x = off ? off[0] : 0; rig.position.z = off ? off[1] - 0.04 : 0; if (off) rig.position.y = (POSES[p]?.y ?? 0) + yOff; },
    animate(dt, speed) {
      const P = POSES[pose] || POSES.stand;
      const walking = pose === 'stand' && speed > 0.2;
      phase += dt * (walking ? 3 + speed * 1.1 : 0);
      const a = walking ? Math.sin(phase) * Math.min(0.9, 0.35 + speed * 0.08) : 0;
      const k = 1 - Math.exp(-dt * 12);
      legL.rotation.x += (P.leg + a - legL.rotation.x) * k; legR.rotation.x += (P.leg - a - legR.rotation.x) * k;
      legL.rotation.z += (-P.spread - legL.rotation.z) * k; legR.rotation.z += (P.spread - legR.rotation.z) * k;
      armL.rotation.x += (P.arm - a - armL.rotation.x) * k; armR.rotation.x += (P.arm + a - armR.rotation.x) * k;
      rig.position.y += (P.y + yOff - rig.position.y) * k;
      body.position.y = 1.18 + (walking ? Math.abs(Math.sin(phase)) * 0.04 : 0);
    },
  };
}
