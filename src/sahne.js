// Ortabahçe bahar şenliği sahnesi + "Davutpaşa FM": tarayıcıda anlık üretilen, telifsiz lo-fi müzik.
// Ses dosyası yok; her şey Web Audio ile sentezlenir. Ritim ortak saate bağlı: herkes aynı anda aynı vuruşu duyar.
// Sahneye yaklaştıkça ses artar ve yönü duyulur (3B ses: dinleyici = kamera).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SAHNE = { x: -122, z: -126 }; // Ortabahçe'nin güneydoğu ucu, bayrağa ve ağaçlara çarpmaz
const BPM = 80, VURUS = 60 / BPM, OLCU = VURUS * 4, DUYMA = 170;
const MIDI = (n) => 440 * 2 ** ((n - 69) / 12);
// Akorlar (MIDI): A bölümü lo-fi, B bölümü Anadolu (hicaz) havası
const A = [[53, 57, 60, 64], [52, 55, 59, 62], [50, 53, 57, 60], [48, 52, 55, 59]]; // Fmaj7 Em7 Dm7 Cmaj7
const B = [[57, 60, 64, 67], [50, 53, 57, 60], [55, 59, 62, 65], [57, 61, 64, 67]]; // Am7 Dm7 G7 A
const PENTA = [69, 72, 74, 76, 79, 81], HICAZ = [69, 70, 73, 74, 76, 77, 79, 81];

function rng(n) { let s = (n * 2654435761) >>> 0; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

const ZAR_GEO = new THREE.CylinderGeometry(0.42, 0.42, 0.05, 16), ZAR_MAT = new THREE.MeshLambertMaterial({ color: 0x444444 });
function sahneModeli(heightAt) {
  const g = new THREE.Group();
  g.position.set(SAHNE.x, heightAt(SAHNE.x, SAHNE.z), SAHNE.z);
  g.rotation.y = Math.atan2(-185 - SAHNE.x, -50 - SAHNE.z); // Ortabahçe merkezine bak
  // Hareketsiz kutular köşe renkli tek parçada toplanır (sonda); yalnız ayrı malzemesi gereken (yanıp sönen lamba) ayrı ağ olur
  const sabit = [];
  const kutu = (w, h, d, renk, x, y, z, ek) => {
    if (!ek) { sabit.push(renkli(new THREE.BoxGeometry(w, h, d).translate(x, y, z), renk)); return null; }
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: renk, ...ek })); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m;
  };
  kutu(11, 0.9, 6.5, 0x2b2f3a, 0, 0.45, 0); // platform
  kutu(11.2, 0.08, 6.7, 0x14161c, 0, 0.92, 0);
  for (let i = 0; i < 3; i++) { const h = 0.3 * (3 - i); kutu(3, h, 0.45, 0x3a3f4b, 0, h / 2, 3.475 + i * 0.45); } // basamaklar
  // Arka pano
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 384;
  const c = cv.getContext('2d'), gr = c.createLinearGradient(0, 0, 1024, 384);
  gr.addColorStop(0, '#1d3466'); gr.addColorStop(1, '#6c3fa0'); c.fillStyle = gr; c.fillRect(0, 0, 1024, 384);
  c.fillStyle = '#f2b632'; c.font = 'bold 96px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('🎸 BAHAR ŞENLİĞİ', 512, 165);
  c.fillStyle = '#fff'; c.font = 'bold 54px system-ui, sans-serif'; c.fillText('Davutpaşa FM · Ortabahçe Sahnesi', 512, 270);
  c.fillStyle = 'rgba(255,255,255,.6)'; c.font = '30px system-ui, sans-serif'; c.fillText('canlı · telifsiz · kampüste üretildi', 512, 335);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const pano = new THREE.Mesh(new THREE.PlaneGeometry(10.5, 3.9), new THREE.MeshBasicMaterial({ map: tex }));
  pano.position.set(0, 3.3, -3.05); g.add(pano);
  kutu(10.9, 4.3, 0.15, 0x111111, 0, 3.15, -3.18);
  // Hoparlörler (vuruşta titrer)
  const hoparlor = [];
  for (const sx of [-6.3, 6.3]) {
    kutu(1.4, 2.6, 1.2, 0x1a1a1a, sx, 1.3, 1.5);
    for (const y of [0.8, 1.9]) {
      const k = new THREE.Mesh(ZAR_GEO, ZAR_MAT);
      k.rotation.x = Math.PI / 2; k.position.set(sx, y, 2.12); g.add(k); hoparlor.push(k);
    }
  }
  // Işık iskelesi ve renkli lambalar
  for (const sx of [-5.3, 5.3]) kutu(0.15, 5.4, 0.15, 0x777777, sx, 3.6, 2.6);
  kutu(10.8, 0.18, 0.18, 0x777777, 0, 6.3, 2.6);
  const RENK = [0xff4fa3, 0x38e8ff, 0xf2b632, 0x7fd18b, 0xff4fa3, 0x38e8ff];
  const lambalar = RENK.map((r, i) => { const m = kutu(0.35, 0.35, 0.35, r, -4.2 + i * 1.68, 6.05, 2.6, { emissive: r, emissiveIntensity: 0.4 }); return m; });
  const govde = new THREE.Mesh(mergeGeometries(sabit), new THREE.MeshLambertMaterial({ vertexColors: true }));
  govde.castShadow = govde.receiveShadow = true; g.add(govde);
  return { g, hoparlor, lambalar };
}
// Kutuya düz renk özniteliği ekler (uv atılır: birleştirmede öznitelikler aynı olsun)
function renkli(geo, renk) {
  geo.deleteAttribute('uv');
  const c = new THREE.Color(renk), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

export function createSahne({ scene, world, camera, sharedNow, playing, sysMsg }) {
  const model = sahneModeli(world.heightAt);
  scene.add(model.g);
  const rot = model.g.rotation.y, y0 = model.g.position.y;
  // Sahne platformu + hoparlörler için çarpışma kutusu; gezi noktası sahnenin 7.5 m önünde
  world.addBoxCollider?.(SAHNE.x, SAHNE.z, 7.1, 3.6, rot, y0 + 6.5);
  world.labels.push({ name: '🎸 Ortabahçe Sahnesi', x: SAHNE.x, z: SAHNE.z, y: y0 + 7.5 });
  world.places.push({ name: '🎸 Ortabahçe Sahnesi', x: SAHNE.x + Math.sin(rot) * 7.5, z: SAHNE.z + Math.cos(rot) * 7.5 });
  world.places.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  let acik = localStorage.getItem('ytu.muzik') !== '0';
  const btn = document.createElement('button'); btn.type = 'button'; btn.className = 'fm-btn';
  btn.hidden = true; (document.getElementById('hud') || document.body).appendChild(btn);
  const yaz = () => { btn.textContent = acik ? '🔊 Davutpaşa FM · N' : '🔇 Davutpaşa FM · N'; };
  yaz();
  function degistir() { acik = !acik; localStorage.setItem('ytu.muzik', acik ? '1' : '0'); yaz(); if (acik) kur(); if (ana) ana.gain.setTargetAtTime(acik ? 1 : 0, ctx.currentTime, 0.1); }
  btn.addEventListener('click', () => { degistir(); btn.blur(); });
  addEventListener('keydown', (e) => { if (e.code === 'KeyN' && !e.ctrlKey && !e.metaKey && !e.altKey && playing() && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) degistir(); });

  // ---------- Ses motoru ----------
  let ctx = null, ana = null, bus = null, panner = null, gurultu = null, sonPlan = -1;
  function kur() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try { ctx = new AudioContext(); } catch { return; }
    ana = ctx.createGain(); ana.gain.value = acik ? 1 : 0; ana.connect(ctx.destination);
    panner = new PannerNode(ctx, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: 9, rolloffFactor: 1.3, maxDistance: 10000 });
    panner.positionX.value = SAHNE.x; panner.positionY.value = y0 + 3; panner.positionZ.value = SAHNE.z;
    panner.connect(ana);
    const komp = ctx.createDynamicsCompressor(); komp.connect(panner);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5200; lp.connect(komp); // lo-fi: tizleri kıs
    bus = ctx.createGain(); bus.gain.value = 0.55; bus.connect(lp);
    gurultu = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const d = gurultu.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    // Plak cızırtısı
    const cz = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), cd = cz.getChannelData(0);
    for (let i = 0; i < cd.length; i++) cd[i] = (Math.random() < 0.0006 ? (Math.random() - 0.5) * 0.9 : 0) + (Math.random() - 0.5) * 0.012;
    const src = ctx.createBufferSource(); src.buffer = cz; src.loop = true; const czg = ctx.createGain(); czg.gain.value = 0.5; src.connect(czg).connect(bus); src.start();
  }
  for (const ev of ['pointerdown', 'keydown']) addEventListener(ev, () => { if (playing() && acik) kur(); });

  const zarf = (g, t, tepe, atak, bitis) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(tepe, t + atak); g.gain.exponentialRampToValueAtTime(0.0001, t + bitis); };
  function nota(t, f, sure, tip, ses, hedef = bus) {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = tip; o.frequency.value = f;
    o.connect(g).connect(hedef); zarf(g, t, ses, 0.02, sure); o.start(t); o.stop(t + sure + 0.05);
    return o;
  }
  function davul(t, tur) {
    if (tur === 'kick') {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
      o.connect(g).connect(bus); zarf(g, t, 0.9, 0.005, 0.32); o.start(t); o.stop(t + 0.35); return;
    }
    const s = ctx.createBufferSource(); s.buffer = gurultu; const f = ctx.createBiquadFilter(), g = ctx.createGain();
    if (tur === 'snare') { f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.7; zarf(g, t, 0.45, 0.003, 0.2); nota(t, 190, 0.1, 'triangle', 0.15); }
    else { f.type = 'highpass'; f.frequency.value = 7000; zarf(g, t, tur === 'hatAcik' ? 0.12 : 0.07, 0.002, tur === 'hatAcik' ? 0.18 : 0.05); }
    s.connect(f).connect(g).connect(bus); s.start(t, Math.random() * 0.5); s.stop(t + 0.3);
  }
  function olcuCal(n, t0) {
    const bolum = Math.floor(n / 8) % 2 ? B : A, akor = bolum[n % 4], r = rng(n);
    // Elektrik piyano: 1. vuruşta ve 3,5'te
    for (const [v, uz] of [[0, 2.2], [2.5, 1.4]]) for (const m of akor) { nota(t0 + v * VURUS, MIDI(m), uz, 'triangle', 0.05); nota(t0 + v * VURUS + 0.01, MIDI(m) * 1.003, uz, 'sine', 0.04); }
    // Bas
    for (const v of [0, 1.5, 2.75]) nota(t0 + v * VURUS, MIDI(akor[0] - 24 + (v === 2.75 ? 7 : 0)), 0.5, 'sine', 0.35);
    // Davullar (hafif swing)
    for (let i = 0; i < 8; i++) {
      const t = t0 + (i * VURUS) / 2 + (i % 2 ? 0.07 : 0);
      if (i === 0 || i === 5) davul(t, 'kick');
      if (i === 2 || i === 6) davul(t, 'snare');
      davul(t, i === 7 ? 'hatAcik' : 'hat');
    }
    // Melodi: A bölümünde pentatonik, B bölümünde hicaz
    const dizi = bolum === B ? HICAZ : PENTA;
    for (let i = 0; i < 8; i++) if (r() < (bolum === B ? 0.55 : 0.4)) {
      const o = nota(t0 + (i * VURUS) / 2 + (i % 2 ? 0.07 : 0), MIDI(dizi[Math.floor(r() * dizi.length)]), 0.45 + r() * 0.4, 'square', 0.022);
      o.detune.value = (r() - 0.5) * 18;
    }
  }

  const fwd = new THREE.Vector3();
  return {
    fm: { acik: () => acik, degistir },
    _ses: () => ctx && { durum: ctx.state, plan: sonPlan, t: ctx.currentTime },
    update() {
      const sahneY = model.g.position.y + 3;
      const d = Math.hypot(camera.position.x - SAHNE.x, camera.position.z - SAHNE.z);
      btn.hidden = !(playing() && d < DUYMA);
      // Işıklar ve hoparlörler ritimle (ses kapalıyken de)
      const zaman = sharedNow() / 1000, faz = (zaman % VURUS) / VURUS, olcu = Math.floor(zaman / OLCU);
      const vur = Math.exp(-faz * 5);
      model.lambalar.forEach((l, i) => { l.material.emissiveIntensity = 0.25 + ((olcu + i + Math.floor(zaman / VURUS)) % 3 === 0 ? vur * 1.6 : 0.1); });
      for (const h of model.hoparlor) h.scale.set(1 + vur * 0.08, 1, 1 + vur * 0.08);
      if (!ctx || ctx.state !== 'running') return;
      // Dinleyici kamerada; ses sahneden gelir
      const L = ctx.listener, t = ctx.currentTime;
      camera.getWorldDirection(fwd);
      if (L.positionX) { L.positionX.setValueAtTime(camera.position.x, t); L.positionY.setValueAtTime(camera.position.y, t); L.positionZ.setValueAtTime(camera.position.z, t); L.forwardX.setValueAtTime(fwd.x, t); L.forwardY.setValueAtTime(fwd.y, t); L.forwardZ.setValueAtTime(fwd.z, t); L.upX.setValueAtTime(0, t); L.upY.setValueAtTime(1, t); L.upZ.setValueAtTime(0, t); }
      else { L.setPosition(camera.position.x, camera.position.y, camera.position.z); L.setOrientation(fwd.x, fwd.y, fwd.z, 0, 1, 0); }
      if (d > DUYMA || !acik) { sonPlan = -1; return; } // uzaktayken hiç çalma (işlemci ve pil)
      // Önümüzdeki ölçüyü ortak saate göre planla
      const fark = zaman - t; // ortak saniye = ses saati + fark
      const simdiki = Math.floor((t + fark) / OLCU);
      for (let n = Math.max(simdiki, sonPlan + 1); n <= simdiki + 1; n++) {
        const t0 = n * OLCU - fark;
        if (t0 + OLCU < t) continue;
        if (t0 < t - 0.05) { sonPlan = n; continue; } // başlangıcı kaçırılan ölçü: atla
        olcuCal(n, t0); sonPlan = n;
      }
    },
  };
}
