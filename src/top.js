// Sahalarda fiziksel top: futbol sahalarında kale + top, basketbol sahalarında pota + top.
// Çok oyunculuda topu sunucu yönetir (herkes aynı topu görür); istemci arada aynı fizikle tahmin eder.
import * as THREE from 'three';
import { statikBirlestir } from './birlestir.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { topSahalari, yerel, dunya, topAdim, basketSutu, yeniTop, hareketli, TOP_R, TEKME_YAKIN, SUT_YAKIN, POTA_Y, TAKIM } from './top-ortak.js';

function topDokusu(futbol) {
  const c = document.createElement('canvas'); c.width = 128; c.height = 64;
  const g = c.getContext('2d');
  if (futbol) {
    g.fillStyle = '#fafafa'; g.fillRect(0, 0, 128, 64); g.fillStyle = '#1a1a1a';
    for (const [x, y] of [[16, 16], [48, 40], [80, 16], [112, 40], [16, 56], [80, 56], [48, 4], [112, 4]]) { g.beginPath(); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 9); } g.fill(); }
  } else {
    g.fillStyle = '#e06a1f'; g.fillRect(0, 0, 128, 64); g.strokeStyle = '#2a1408'; g.lineWidth = 2.5;
    g.beginPath(); g.moveTo(0, 32); g.lineTo(128, 32); g.moveTo(32, 0); g.lineTo(32, 64); g.moveTo(96, 0); g.lineTo(96, 64); g.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

// Tel örgü dokusu (baklava desen)
let telTex = null;
function telDokusu() {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'); g.strokeStyle = 'rgba(200,205,210,0.95)'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(0, 32); g.lineTo(32, 0); g.lineTo(64, 32); g.lineTo(32, 64); g.closePath(); g.stroke();
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
// Saha çevresi: tel örgü, direkler, köşe projektörleri, yedek bankları (yerel: x uzun kenar, z enine)
function sahaDonati(s, world, metal) {
  const g = new THREE.Group(), buyuk = s.W > 50;
  const H = buyuk ? 1.3 : s.tur === 'basket' ? 3.5 : 4.5, KARE = 0.5;
  telTex ||= telDokusu();
  const direkler = []; // tek parça olarak birleştirilir (çizim çağrısı az olsun)
  const direk = (w, h, d, x, y, z) => direkler.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  g.position.set(s.x, world.heightAt(s.x, s.z), s.z); g.rotation.y = -s.a;
  for (const dikey of [false, true]) for (const sd of [-1, 1]) {
    const L = dikey ? s.W : s.L, W = dikey ? s.L : s.W;
    // Uzun kenarın ortasında 3 m kapı boşluğu
    const parcalar = dikey ? [[-L / 2, L / 2]] : [[-L / 2, -1.5], [1.5, L / 2]];
    for (const [a, b] of parcalar) {
      const uz = b - a, t = telTex.clone(); t.needsUpdate = true; t.repeat.set(uz / KARE, H / KARE);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(uz, H), new THREE.MeshLambertMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
      const orta = (a + b) / 2;
      if (dikey) { m.position.set(sd * W / 2, H / 2, orta); m.rotation.y = Math.PI / 2; } else m.position.set(orta, H / 2, sd * W / 2);
      g.add(m);
      for (let u = a; u <= b + 0.01; u += 3) {
        if (dikey) direk(0.08, H + 0.1, 0.08, sd * W / 2, (H + 0.1) / 2, u); else direk(0.08, H + 0.1, 0.08, u, (H + 0.1) / 2, sd * W / 2);
      }
    }
    if (dikey) direk(0.06, 0.06, L, sd * W / 2, H, 0); else direk(L, 0.06, 0.06, 0, H, sd * W / 2);
  }
  g.add(new THREE.Mesh(mergeGeometries(direkler), metal));
  // Köşe projektörleri (sahaya dönük)
  const lamba = new THREE.MeshLambertMaterial({ color: 0xfff6d8, emissive: 0xfff1c0, emissiveIntensity: 0.6 });
  for (const su of [-1, 1]) for (const sv of [-1, 1]) {
    const PH = buyuk ? 14 : 9, x = su * (s.L / 2 + 0.6), z = sv * (s.W / 2 + 0.6);
    const d = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, PH, 8), metal); d.position.set(x, PH / 2, z); d.castShadow = true; g.add(d);
    const kafa = new THREE.Group(); kafa.position.set(x, PH, z); kafa.rotation.y = Math.atan2(-x, -z); g.add(kafa);
    const kutu = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 0.25), metal); kutu.rotation.x = 0.5; kafa.add(kutu);
    const yuz = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 0.55), lamba); yuz.position.set(0, 0, 0.13); kutu.add(yuz);
  }
  // Yedek bankları (uzun kenarın dışında, kapının iki yanında)
  const mavi = new THREE.MeshLambertMaterial({ color: 0x2f6fd6 });
  for (const bx of [-5, 5]) {
    const z = -(s.W / 2 + 1.4);
    const b = new THREE.Mesh(new THREE.BoxGeometry(3, 0.08, 0.45), mavi); b.position.set(bx, 0.45, z); b.castShadow = true; g.add(b);
    const sirt = new THREE.Mesh(new THREE.BoxGeometry(3, 0.5, 0.06), mavi); sirt.position.set(bx, 0.75, z - 0.22); g.add(sirt);
    for (const lx of [-1.3, 1.3]) { const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), metal); a.position.set(bx + lx, 0.22, z); g.add(a); }
  }
  return statikBirlestir(g); // hareketsiz: aynı malzemeli parçalar tek ağ
}

export function createTop({ scene, world, data, player, myId, solo, send, sysMsg }) {
  const sahalar = topSahalari(data);
  const beyaz = new THREE.MeshLambertMaterial({ color: 0xffffff }), metal = new THREE.MeshLambertMaterial({ color: 0x5b6470 });
  const ag = new THREE.MeshBasicMaterial({ color: 0xffffff, wireframe: true, transparent: true, opacity: 0.35 });
  const toplar = sahalar.map((s) => {
    const y0 = world.heightAt(s.x, s.z), futbol = s.tur === 'futbol';
    scene.add(sahaDonati(s, world, metal));
    // Kaleler / potalar
    for (const sd of [1, -1]) {
      const g = new THREE.Group();
      // Grubun yerel +z ekseni saha ortasına bakar
      const [x, z] = dunya(s, sd * (futbol ? s.cizgi : s.pota), 0);
      g.position.set(x, world.heightAt(x, z), z); g.rotation.y = Math.atan2(-sd * s.ca, -sd * s.sa);
      const d = (m, w, h, dd, px, py, pz) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); b.position.set(px, py, pz); b.castShadow = true; g.add(b); return b; };
      if (futbol) {
        const k = s.kale, H = s.kaleH, D = H > 2.2 ? 1.8 : 1.2;
        d(beyaz, 0.12, H, 0.12, -k, H / 2, 0); d(beyaz, 0.12, H, 0.12, k, H / 2, 0); d(beyaz, 2 * k + 0.12, 0.12, 0.12, 0, H, 0);
        d(beyaz, 0.06, 0.06, D, -k, H, -D / 2); d(beyaz, 0.06, 0.06, D, k, H, -D / 2); d(beyaz, 2 * k, 0.06, 0.06, 0, 0.03, -D); // file iskeleti
        const net = new THREE.Mesh(new THREE.BoxGeometry(2 * k, H, D, Math.round(k * 4), Math.round(H * 4), 4), ag); net.position.set(0, H / 2, -D / 2); g.add(net);
      } else {
        d(metal, 0.15, 3.9, 0.15, 0, 1.95, -1.45); d(metal, 0.1, 0.1, 1.1, 0, 3.65, -0.9);
        d(beyaz, 1.8, 1.05, 0.06, 0, POTA_Y + 0.35, -0.38);
        const halka = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.02, 6, 20), new THREE.MeshLambertMaterial({ color: 0xe0501b })); halka.rotation.x = Math.PI / 2; halka.position.set(0, POTA_Y, 0); g.add(halka);
      }
      scene.add(statikBirlestir(g));
    }
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(TOP_R[s.tur], 16, 12), new THREE.MeshLambertMaterial({ map: topDokusu(futbol) }));
    mesh.castShadow = true; mesh.rotation.order = 'YXZ'; const olcek = futbol ? 2 : 1.5; mesh.scale.setScalar(olcek); // oyunda görünsün diye gerçek boyuttan büyük
    scene.add(mesh);
    const b = yeniTop(s);
    return { s, b, mesh, olcek, gx: b.x, gz: b.z, gy: 0, spin: 0, y0, skor: { A: 0, B: 0 }, sifirla: 0 };
  });

  // Gol / sayı duyurusu
  const st = document.createElement('style');
  st.textContent = `.gol-toast{position:fixed;left:50%;top:30%;transform:translateX(-50%);z-index:30;pointer-events:none;text-align:center;font-size:46px;font-weight:900;color:#fff;text-shadow:0 3px 16px rgba(0,0,0,.7);animation:gt 2.8s ease-out forwards}
.gol-toast small{display:block;font-size:18px;font-weight:700}
@keyframes gt{0%{opacity:0;transform:translateX(-50%) scale(.5)}15%{opacity:1;transform:translateX(-50%) scale(1.15)}25%{transform:translateX(-50%) scale(1)}80%{opacity:1}100%{opacity:0}}`;
  document.head.appendChild(st);
  function duyur(t, olay, kim) {
    const futbol = t.s.tur === 'futbol', tk = olay.gol || olay.sayi;
    const text = `${futbol ? '⚽ GOL!' : '🏀 SAYI!'} ${TAKIM[tk]}${kim ? ` · ${kim}` : ''} — ${TAKIM.A} ${t.skor.A} : ${t.skor.B} ${TAKIM.B}`;
    sysMsg(text);
    if (Math.hypot(t.s.x - player.x, t.s.z - player.z) < 90) {
      const el = document.createElement('div'); el.className = 'gol-toast';
      el.innerHTML = `${futbol ? '⚽ GOOOL!' : '🏀 SAYI!'}<small>${TAKIM.A} ${t.skor.A} : ${t.skor.B} ${TAKIM.B}</small>`;
      document.body.appendChild(el); setTimeout(() => el.remove(), 2900);
    }
  }

  let sonTekme = 0;
  function tekme(t, v) {
    Object.assign(t.b, v); // yerelde hemen uygula (sunucu düzeltir)
    if (!solo && myId()) send({ t: 'tekme', b: t.s.id, vx: v.vx, vz: v.vz, vy: v.vy });
  }
  function yakinTop(r) {
    let best = null, bd = r;
    for (const t of toplar) { const d = Math.hypot(t.b.x - player.x, t.b.z - player.z); if (d < bd && t.b.y < 1.5) { bd = d; best = t; } }
    return best;
  }

  return {
    sahalar, _toplar: toplar,
    update(dt) {
      const now = performance.now();
      for (const t of toplar) {
        const uzak = Math.hypot(t.s.x - player.x, t.s.z - player.z) > 250;
        if (!uzak || solo) {
          // Fizik (küçük adımlarla)
          let kalan = Math.min(dt, 0.25);
          while (kalan > 0 && hareketli(t.b)) {
            const h = Math.min(kalan, 1 / 60); kalan -= h;
            const olay = topAdim(t.s, t.b, h);
            if (olay && solo && !t.sifirla) { t.skor[olay.gol || olay.sayi]++; duyur(t, olay, 'Sen'); t.sifirla = now + (olay.gol ? 2500 : 1200); }
          }
          if (solo && t.sifirla && now > t.sifirla) { t.sifirla = 0; if (t.s.tur === 'futbol') Object.assign(t.b, yeniTop(t.s)); }
        }
        if (uzak) { t.mesh.visible = false; continue; }
        t.mesh.visible = true;
        // Görüntü fizik konumuna yumuşakça yetişir
        const k = 1 - Math.exp(-dt * 18);
        t.gx += (t.b.x - t.gx) * k; t.gz += (t.b.z - t.gz) * k; t.gy += (t.b.y - t.gy) * k;
        const r = TOP_R[t.s.tur] * t.olcek;
        t.mesh.position.set(t.gx, world.heightAt(t.gx, t.gz) + r + t.gy, t.gz);
        const v = Math.hypot(t.b.vx, t.b.vz);
        if (v > 0.01) { t.spin += (v * dt) / r; t.mesh.rotation.set(t.spin, Math.atan2(t.b.vx, t.b.vz), 0); }
      }
      // Sürme: yürürken topa değince önüne it
      if (player.v === 0 && player.speed > 0.5 && now - sonTekme > 140) {
        const t = yakinTop(TEKME_YAKIN);
        if (t) {
          sonTekme = now;
          const fx = Math.sin(player.rot), fz = Math.cos(player.rot), hiz = player.speed * 1.35 + 0.8;
          // topu oyuncudan uzaklaştır, gidilen yöne biraz çek
          let dx = t.b.x - player.x, dz = t.b.z - player.z; const d = Math.hypot(dx, dz) || 1; dx /= d; dz /= d;
          const nx = dx * 0.4 + fx * 0.6, nz = dz * 0.4 + fz * 0.6, n = Math.hypot(nx, nz) || 1;
          tekme(t, { vx: (nx / n) * hiz, vz: (nz / n) * hiz, vy: 0 });
        }
      }
    },
    // E istemi
    istem() {
      if (player.v !== 0) return null;
      const t = yakinTop(SUT_YAKIN); if (!t) return null;
      if (t.s.tur === 'futbol') return { text: '⚽ E: şut çek (yürüyerek topu sürersin)', act: () => { const fx = Math.sin(player.rot), fz = Math.cos(player.rot); tekme(t, { vx: fx * 17, vz: fz * 17, vy: 3.2 + Math.random() * 1.5 }); } };
      return { text: '🏀 E: potaya at', act: () => tekme(t, basketSutu(t.s, t.b, Math.random(), Math.random())) };
    },
    // Sunucudan: [id, x, z, y, vx, vz, vy]
    onTop(m) {
      for (const [id, x, z, y, vx, vz, vy] of m.b) {
        const t = toplar[id]; if (!t) continue;
        const ilk = t.b.x === t.s.x && t.b.z === t.s.z && !hareketli(t.b);
        Object.assign(t.b, { x, z, y, vx, vz, vy });
        if (m.ani || ilk) { t.gx = x; t.gz = z; t.gy = y; }
      }
    },
    onGol(m) { const t = toplar[m.b]; if (!t) return; t.skor = { A: m.skor[0], B: m.skor[1] }; duyur(t, m.gol ? { gol: m.takim } : { sayi: m.takim }, m.kim); },
    onSkor(m) { const t = toplar[m.b]; if (t && Array.isArray(m.skor)) t.skor = { A: m.skor[0], B: m.skor[1] }; },
    welcome(m) { if (Array.isArray(m.top)) this.onTop({ b: m.top, ani: true }); if (Array.isArray(m.skor)) m.skor.forEach((sk, i) => { if (toplar[i]) toplar[i].skor = { A: sk[0], B: sk[1] }; }); },
  };
}
