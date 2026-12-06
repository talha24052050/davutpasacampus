// Ağaç süsleme: süslerin çizimi, süsleme paneli, ağaca tıklayıp/dokunup süs takma.
import * as THREE from 'three';
import { SUS_TUR, SUS_AD, SUS_SIMGE, SUS_RENK, SUS_MAX, susTemizle } from './susler-ortak.js';

const YAKIN = 12; // ağacın dibine bu kadar yakınken süslenebilir (m)
const SOLO_KEY = 'ytu.susler';

function starGeometry(R = 0.42, r = 0.18, d = 0.12) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + (i * Math.PI) / 5, q = i % 2 ? r : R; i ? s.lineTo(Math.cos(a) * q, Math.sin(a) * q) : s.moveTo(Math.cos(a) * q, Math.sin(a) * q); }
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false }).translate(0, 0, -d / 2);
}

export function createDecor({ scene, camera, canvas, trees, solo, send, myId, sysMsg, $ }) {
  const cap = SUS_MAX * Math.max(1, trees.length);
  const geo = {
    top: new THREE.SphereGeometry(0.27, 14, 10),
    isik: new THREE.SphereGeometry(0.13, 8, 6),
    yildiz: starGeometry(),
    can: new THREE.CylinderGeometry(0.06, 0.26, 0.36, 12).translate(0, -0.12, 0),
  };
  const mat = {
    top: new THREE.MeshStandardMaterial({ roughness: 0.25, metalness: 0.35 }),
    isik: new THREE.MeshBasicMaterial(), // kendi ışığı var gibi: gölgeden etkilenmez, gece parlar
    yildiz: new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.5, emissive: 0x332200 }),
    can: new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.7 }),
  };
  const inst = {};
  for (const k of SUS_TUR) {
    const m = new THREE.InstancedMesh(geo[k], mat[k], cap);
    m.count = 0; m.frustumCulled = false; m.castShadow = k !== 'isik';
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3);
    scene.add(m); inst[k] = m;
  }
  let list = []; // {id, tr, k, c, x, y, z, by}
  let open = -1, kind = 'top', color = 0;
  const tmp = new THREE.Object3D(), col = new THREE.Color();
  function redraw() {
    const n = Object.fromEntries(SUS_TUR.map((k) => [k, 0]));
    for (const o of list) {
      const t = trees[o.tr]; if (!t) continue;
      const m = inst[o.k], i = n[o.k]++; if (i >= cap) continue;
      tmp.position.set(t.x + o.x, t.y + o.y, t.z + o.z);
      tmp.rotation.set(0, Math.atan2(o.x, o.z), 0); tmp.scale.setScalar(1); tmp.updateMatrix();
      m.setMatrixAt(i, tmp.matrix); m.setColorAt(i, col.set(SUS_RENK[o.c]));
    }
    for (const k of SUS_TUR) { inst[k].count = n[k]; inst[k].instanceMatrix.needsUpdate = true; inst[k].instanceColor.needsUpdate = true; }
    $('decor-count') && ($('decor-count').textContent = open >= 0 ? `${list.filter((o) => o.tr === open).length}/${SUS_MAX} süs` : '');
  }

  // Tek kişilik modda süsler bu tarayıcıda saklanır
  const saveSolo = () => { if (solo) try { localStorage.setItem(SOLO_KEY, JSON.stringify(list.map(({ by, ...o }) => o))); } catch { /* dolu */ } };
  if (solo) {
    try { list = (JSON.parse(localStorage.getItem(SOLO_KEY)) || []).map((o, i) => ({ ...susTemizle(o, trees), id: i + 1, by: 'ben' })).filter((o) => o.k); } catch { list = []; }
    redraw();
  }
  let soloId = list.length + 1;

  // ---------- Panel ----------

  const kinds = $('decor-kinds'), colors = $('decor-colors');
  for (const k of SUS_TUR) {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.title = SUS_AD[k];
    b.innerHTML = `${SUS_SIMGE[k]}<span>${SUS_AD[k]}</span>`; b.addEventListener('click', () => { kind = k; paint(); });
    kinds.appendChild(b);
  }
  SUS_RENK.forEach((c, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.style.background = c; b.title = 'Renk'; b.setAttribute('aria-label', `Renk ${i + 1}`);
    b.addEventListener('click', () => { color = i; paint(); }); colors.appendChild(b);
  });
  function paint() {
    for (const b of kinds.children) b.setAttribute('aria-pressed', String(b.dataset.k === kind));
    [...colors.children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === color)));
  }
  paint();
  function show(tr) { open = tr; $('decor').hidden = false; $('decor-title').textContent = `🎄 ${trees[tr].ad}`; redraw(); }
  function close() { open = -1; $('decor').hidden = true; }
  $('decor-close').addEventListener('click', () => { close(); canvas.focus(); });
  $('decor-undo').addEventListener('click', () => {
    const me = solo ? 'ben' : myId();
    const mine = [...list].reverse().find((o) => o.by === me && (open < 0 || o.tr === open));
    if (!mine) return sysMsg('Geri alınacak süsün yok (yalnızca bu oturumda taktıklarını geri alabilirsin).');
    if (solo) { remove(mine.id); saveSolo(); } else send({ t: 'unorn', id: mine.id });
  });

  // ---------- Ağaca tıklayıp/dokunup süs tak ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null, last = 0;
  canvas.addEventListener('pointerdown', (e) => { if (open >= 0) down = { x: e.clientX, y: e.clientY, t: performance.now() }; });
  canvas.addEventListener('pointerup', (e) => {
    if (open < 0 || !down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y), dt = performance.now() - down.t; down = null;
    if (moved > 8 || dt > 600) return; // sürükleme: kamera döndürme
    const r = canvas.getBoundingClientRect();
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const t = trees[open], hit = ray.intersectObject(t.leaves, false)[0];
    if (!hit) return;
    const now = performance.now(); if (now - last < 250) return; last = now;
    const n = hit.face ? hit.face.normal.clone().transformDirection(t.leaves.matrixWorld) : new THREE.Vector3();
    const p = hit.point.addScaledVector(n, kind === 'isik' ? 0.08 : 0.18);
    const o = susTemizle({ tr: open, k: kind, c: color, x: p.x - t.x, y: p.y - t.y, z: p.z - t.z }, trees);
    if (!o) return;
    if (solo) {
      if (list.filter((q) => q.tr === open).length >= SUS_MAX) return sysMsg('Bu ağaçta yer kalmadı.');
      add({ ...o, id: soloId++, by: 'ben' }); saveSolo();
    } else send({ t: 'orn', ...o });
  });

  function add(o) { if (!list.some((q) => q.id === o.id)) { list.push(o); redraw(); } }
  function remove(id) { const n = list.length; list = list.filter((o) => o.id !== id); if (list.length !== n) redraw(); }

  return {
    setAll(arr) { if (!solo) { list = arr.map(([id, tr, k, c, x, y, z, by]) => ({ id, tr, k: SUS_TUR[k], c, x, y, z, by })); redraw(); } },
    onAdd(a) { const [id, tr, k, c, x, y, z, by] = a; add({ id, tr, k: SUS_TUR[k], c, x, y, z, by }); },
    remove,
    nearTree(x, z) { let best = -1, bd = YAKIN; trees.forEach((t, i) => { const d = Math.hypot(t.x - x, t.z - z); if (d < bd) { bd = d; best = i; } }); return best; },
    open: show, close, isOpen: () => open >= 0, openTree: () => open,
  };
}
