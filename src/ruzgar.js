// Davutpaşa Fırtınası (istemci): uçuşan yaprak/kâğıt parçacıkları, uyarı, rüzgâr göstergesi ve fizik için anlık rüzgâr.
// Zamanlama ve şiddet src/ruzgar-ortak.js'de; çok oyunculuda sunucu belirler, tek kişilikte istemci üretir.
import * as THREE from 'three';
import { createStormScheduler, firtinaTemizle, ruzgarHesapla, ruzgarYonuAdi } from './ruzgar-ortak.js';

const RENKLER = ['#6d8f3a', '#9a7b2f', '#c9a227', '#b5622e', '#f4f1e8', '#e9e4d4', '#7a5a2c', '#a8b84a'];

export function createRuzgar({ scene, camera, sharedNow, solo, sysMsg, touch, camYaw }) {
  let storm = null, aktifti = false;
  const bos = ruzgarHesapla(null, 0);
  let w = bos;

  // Parçacıklar: kameranın çevresinde dolaşan küçük düz parçalar (yaprak ve kâğıt)
  const N = touch ? 180 : 500, KUTU = 36, YUK = 16;
  const geo = new THREE.PlaneGeometry(0.42, 0.3);
  const mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, opacity: 0.95, depthWrite: false });
  const mesh = new THREE.InstancedMesh(geo, mat, N);
  mesh.frustumCulled = false; mesh.visible = false;
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
  const p = [], col = new THREE.Color(), tmp = new THREE.Object3D();
  for (let i = 0; i < N; i++) {
    const kagit = i % 5 === 0;
    p.push({ x: (Math.random() - 0.5) * KUTU, y: Math.random() * YUK, z: (Math.random() - 0.5) * KUTU, rx: Math.random() * 6, ry: Math.random() * 6, sp: 0.6 + Math.random() * 0.8, s: kagit ? 1.5 : 0.8 + Math.random() * 0.5, f: Math.random() * 6 });
    mesh.setColorAt(i, col.set(kagit ? RENKLER[4 + (i % 2)] : RENKLER[i % 8]));
  }
  scene.add(mesh);

  // Uyarı ve gösterge
  const st = document.createElement('style');
  st.textContent = `.firtina-uyari{position:fixed;left:50%;top:22%;transform:translateX(-50%);z-index:30;pointer-events:none;text-align:center;font-size:34px;font-weight:900;color:#fff;text-shadow:0 3px 14px rgba(0,0,0,.7);animation:fu 3.5s ease-out forwards}
.firtina-uyari small{display:block;font-size:16px;font-weight:600;opacity:.9}
@keyframes fu{0%{opacity:0;transform:translateX(-50%) scale(.6)}12%{opacity:1;transform:translateX(-50%) scale(1.08)}20%{transform:translateX(-50%) scale(1)}80%{opacity:1}100%{opacity:0}}
.ruzgar-gosterge{position:fixed;left:50%;top:58px;transform:translateX(-50%);z-index:14;display:flex;align-items:center;gap:8px;background:rgba(15,28,61,.88);border:1px solid #7fc8ff;border-radius:99px;padding:4px 12px 4px 6px;font-size:13px;font-weight:700;pointer-events:none}
.ruzgar-gosterge i{display:inline-block;width:24px;height:24px;border-radius:50%;background:#7fc8ff;color:#0f1c3d;text-align:center;line-height:24px;font-style:normal;font-size:15px}
@media (max-width:1100px){.ruzgar-gosterge{top:170px}}
@media (max-width:640px){.ruzgar-gosterge{top:126px}}
@media (pointer:coarse) and (max-height:500px){.ruzgar-gosterge{top:94px}}`;
  document.head.appendChild(st);
  const gosterge = document.createElement('div'); gosterge.className = 'ruzgar-gosterge'; gosterge.hidden = true;
  const ok = document.createElement('i'); ok.textContent = '↑'; const yazi = document.createElement('span');
  gosterge.append(ok, yazi); (document.getElementById('hud') || document.body).appendChild(gosterge);

  function setStorm(s) { storm = firtinaTemizle(s); }
  if (solo) {
    const test = new URLSearchParams(location.search).has('firtina');
    createStormScheduler({ immediate: test, durationMs: test ? 90000 : undefined, now: sharedNow, onChange: (s) => { storm = s; } });
  }

  let t = 0, sonYazi = '';
  return {
    setStorm, mesh,
    get w() { return w; },
    // Yürürken/scooterda gidilen yönle rüzgârın uyumu (-1 karşıdan, +1 arkadan) × şiddet
    yardim(dx, dz) { return w.active ? (dx * w.wx + dz * w.wz) * w.strength : 0; },
    update(dt) {
      t += dt;
      w = ruzgarHesapla(storm, sharedNow());
      if (w.active && !aktifti) {
        const yon = ruzgarYonuAdi(storm.dir);
        const el = document.createElement('div'); el.className = 'firtina-uyari';
        el.innerHTML = `🌪️ Davutpaşa Fırtınası!<small>${yon.ad} esiyor · sıkı tutun</small>`;
        document.body.appendChild(el); setTimeout(() => el.remove(), 3600);
        sysMsg(`🌪️ Davutpaşa Fırtınası başladı! ${yon.ad} esiyor; yürürken savrulursun, scooter rüzgâra karşı yavaşlar, halı zor tutulur.`);
      } else if (!w.active && aktifti) sysMsg('🌤️ Fırtına dindi.');
      aktifti = w.active;

      gosterge.hidden = !w.active;
      if (w.active) {
        const yaw = camYaw(), sy = Math.sin(yaw), cy = Math.cos(yaw);
        const ileri = -sy * w.wx - cy * w.wz, sag = cy * w.wx - sy * w.wz;
        ok.style.transform = `rotate(${Math.atan2(sag, ileri)}rad)`;
        const y = `${ruzgarYonuAdi(w.dir).ad} · ${w.kmh} km/sa`;
        if (y !== sonYazi) { yazi.textContent = y; sonYazi = y; }
      }

      const env = w.active ? Math.min(1, w.env * 1.2) : 0;
      mesh.visible = env > 0.02;
      if (!mesh.visible) return;
      const cx = camera.position.x, cz = camera.position.z, cyy = camera.position.y - 6;
      const vx = w.wx * w.strength * 15, vz = w.wz * w.strength * 15;
      const n = Math.floor(N * env);
      for (let i = 0; i < N; i++) {
        const q = p[i];
        q.x += (vx * q.sp + Math.sin(t * 2 + q.f) * 1.5) * dt; q.z += (vz * q.sp + Math.cos(t * 1.7 + q.f) * 1.5) * dt;
        q.y += (Math.sin(t * 3 + q.f) * 2.2 - 0.6 + w.gust * 3) * dt;
        q.rx += dt * 7 * q.sp; q.ry += dt * 5 * q.sp;
        // Kameranın çevresinde sar
        const sar = (v, k) => ((v % k) + k) % k;
        q.x = cx - KUTU / 2 + sar(q.x - cx + KUTU / 2, KUTU);
        q.z = cz - KUTU / 2 + sar(q.z - cz + KUTU / 2, KUTU);
        q.y = cyy + sar(q.y - cyy, YUK);
        tmp.position.set(q.x, q.y, q.z); tmp.rotation.set(q.rx, q.ry, 0); tmp.scale.setScalar(i < n ? q.s : 0); tmp.updateMatrix();
        mesh.setMatrixAt(i, tmp.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
  };
}
