import * as THREE from 'three';
import { buildWorld } from './world.js';
import { makeAvatar, randomLook, validLook, LOOK_OPTIONS } from './avatar.js';
import { Net } from './net.js';
import { createDecor } from './decor.js';
import { createYemekhane } from './yemekhane.js';
import { createKediler } from './kediler.js';
import { createRing } from './ring-durak.js';
import { createRuzgar } from './ruzgar.js';
import { createKutuphane } from './kutuphane.js';
import { createEmote } from './emote.js';
import { createTop } from './top.js';
import { createYildiz } from './yildiz.js';
import { createSahne } from './sahne.js';
import { createArkadas } from './arkadas.js';
import { createGiris } from './giris.js';
import { createCuzdan } from './cuzdan.js';
import { createMenu } from './menu.js';
import { ARAC, MAMA_UCRET, MAMA_TAKIP_MS, YEMEK_UCRET } from './ekonomi-ortak.js';
import { createAKapisi } from './a-kapisi.js';
import { createCevreDuvari } from './cevre-duvari.js';
import { createKimyaMetalurji } from './kimya-metalurji.js';
import { createEgitimOtopark } from './egitim-otopark.js';
import { createYurtCiti } from './yurt-cit.js';
import { createRingTerminali } from './ring-terminali.js';
import { createKutuphaneHamam } from './kutuphane-hamam.js';
import { createYildizStore } from './yildiz-store.js';
import { createKislaMescidi } from './kisla-mescidi.js';
import { createYtuCamisi } from './ytu-camisi.js';
import { makeScooter, makeCarpet, makeBus, BUS_SEATS, DRIVER_SEAT } from './vehicles.js';
import { FAKULTELER, FAKULTE_MAP, VARSAYILAN_FAKULTE, fakulteTemizle, hakimiyetHesapla, hakimiyetMesaji } from './fakulte-ortak.js';

const $ = (id) => document.getElementById(id);
const data = await fetch('campus-data.json').then((r) => r.json());

// ---------- Renderer, sahne, kamera ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
const TOUCH = matchMedia('(pointer: coarse)').matches;
// Çözünürlük: üst sınır cihaza göre; kare süresi uzarsa kendiliğinden düşer, rahatlayınca geri çıkar (bkz. olcekAyarla)
const PR_UST = Math.min(devicePixelRatio, TOUCH ? 1.5 : 2), PR_ALT = Math.min(PR_UST, TOUCH ? 0.75 : 1);
let pr = PR_UST;
renderer.setPixelRatio(pr);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = TOUCH ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; // telefonda yumuşak gölge pahalı
$('viewport').appendChild(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x9ccbf0, 1100, 3200); // kampüs içinde pus olmasın; yalnızca ufuk çizgisini yumuşatır
const camera = new THREE.PerspectiveCamera(60, 1, 0.3, 6000);
const hemi = new THREE.HemisphereLight(0xdfefff, 0x8a8170, 1.6);
const sun = new THREE.DirectionalLight(0xfff3dd, 2.4);
sun.castShadow = true;
sun.shadow.mapSize.setScalar(TOUCH ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -110, right: 110, top: 110, bottom: -110, near: 10, far: 900 });
sun.shadow.bias = -0.0006;
scene.add(hemi, sun, sun.target);

const world = await buildWorld(scene, data, renderer);


function resize() {
  const w = $('viewport').clientWidth, h = $('viewport').clientHeight;
  renderer.setSize(w, h); camera.aspect = w / h;
  // Dikey ekranda yatay görüş daralmasın: yatay açıyı ~60°'de tut (dikey açı en fazla 95°)
  camera.fov = camera.aspect < 1 ? Math.min(95, THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(30)) / camera.aspect))) : 60;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

// ---------- Ortak saat: bir gün 24 dakika, herkes aynı saati görür ----------
const DAY_MS = 24 * 60 * 1000;
let clockOffset = 0;
const sharedNow = () => Date.now() + clockOffset;
const fixedHour = parseFloat(new URLSearchParams(location.search).get('saat')); // ör. ?saat=14 (test için saati sabitler)
const hourNow = () => (fixedHour >= 0 && fixedHour < 24 ? fixedHour : (((sharedNow() + DAY_MS * 0.3) % DAY_MS) / DAY_MS) * 24); // 00:00 UTC ≈ 07:12
const yemek = createYemekhane({ scene, world, hourNow }); // yemekhane panosu + hız takviyesi

const SKY = { day: new THREE.Color(0x9ccbf0), dusk: new THREE.Color(0xf2a36e), night: new THREE.Color(0x0c1630) };
const tmpC = new THREE.Color();
scene.background = new THREE.Color(0x9ccbf0);
let gorselSaat = null; // menüden sabitlenen görsel saat (yalnızca gökyüzü/ışık; kampüs saati herkesle aynı kalır)
function updateSky(player) {
  const h = gorselSaat ?? hourNow();
  const elev = Math.sin(((h - 6) / 12) * Math.PI); // gündüz > 0
  const day = THREE.MathUtils.smoothstep(elev, -0.05, 0.35);
  const night = 1 - THREE.MathUtils.smoothstep(elev, -0.25, 0.05);
  const duskAmt = Math.max(0, 1 - Math.abs(elev) / 0.3) * 0.8;
  tmpC.copy(SKY.night).lerp(SKY.day, day).lerp(SKY.dusk, duskAmt * (1 - night * 0.6));
  scene.background.copy(tmpC); scene.fog.color.copy(tmpC);
  const az = ((h - 6) / 12) * Math.PI;
  sun.position.set(player.x + Math.cos(az) * 300, player.y + Math.max(0.12, Math.abs(elev)) * 420, player.z - 150 + Math.sin(az) * 60);
  sun.target.position.set(player.x, player.y, player.z);
  sun.intensity = elev > 0 ? 0.4 + 2.2 * day : 0.35;
  sun.color.set(elev > 0 ? 0xfff3dd : 0x9fb4ff).lerp(SKY.dusk, duskAmt * 0.5);
  hemi.intensity = 0.45 + 1.15 * day;
  world.uniforms.uNight.value = night;
  const hs = hourNow(), hh = Math.floor(hs), mm = Math.floor((hs - hh) * 60);
  $('clock').textContent = $('vc-clock').textContent = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// ---------- Oyuncu ----------
const store = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
let look = store.get('ytu.look', null);
if (!validLook(look)) look = randomLook();
const me = makeAvatar(look);
scene.add(me.group);
// v: 0 yürü, 1 scooter, 2 uçan halı, 3 ring sür, 4 ringde yolcu
const player = { x: data.spawn[0], z: data.spawn[1], y: 0, vy: 0, rot: Math.PI, speed: 0, jy: 0, v: 0, vel: 0, fy: 0, h: 0, bus: 0 };
me.group.position.set(player.x, 0, player.z);
const meEnt = { a: me, veh: null, v: 0 };

// ---------- Araçlar ----------
const VEH = { 1: makeScooter, 2: makeCarpet, 3: makeBus };
const POSE = ['stand', 'ride', 'sit', 'drive', 'seat'];
const CAM_DIST = [9, 10, 14, 20, 20];
const TAG_Y = [2.4, 2.65, 1.9, 4.2, 4.2];
function disposeVeh(veh) {
  if (!veh?.group) return;
  veh.group.traverse((o) => { if (o.isMesh && o.geometry && !o.userData.sharedGeo) o.geometry.dispose(); });
}
function setRide(ent, v) {
  if (ent.v === v) return;
  if (ent.veh) { ent.a.group.remove(ent.veh.group); disposeVeh(ent.veh); }
  ent.veh = VEH[v] ? VEH[v](Boolean(ent.altin)) : null; // altin: 10 Yıldız Parçası ödülü
  if (ent.veh) {
    ent.a.group.add(ent.veh.group);
    if (ent.a.group.layers.mask !== 1) ent.veh.group.traverse((m) => { m.layers.mask = ent.a.group.layers.mask; });
  }
  // Şoför kendi koltuğunda; yolcu, kimliğinden türeyen sabit bir koltukta oturur
  const id = ent === meEnt ? myId : ent.id;
  ent.a.setPose(POSE[v] || 'stand', v === 3 ? DRIVER_SEAT : v === 4 ? BUS_SEATS[((id ?? 0) * 7) % BUS_SEATS.length] : null);
  ent.a.group.rotation.x = 0;
  ent.v = v;
}
// Otobüsün kapladığı alanda bina var mı (12 m x 2.55 m)
function blockedBus(x, z, rot) {
  const fx = Math.sin(rot), fz = Math.cos(rot);
  for (const a of [-5.7, -2, 2, 5.7]) for (const b of [-1.15, 1.15]) if (world.isBlocked(x + fx * a - fz * b, z + fz * a + fx * b, 0.05)) return true;
  return false;
}
// (x, z) çevresinde boş bir nokta bul
function freeSpot(x, z, r = 0.8) {
  for (let rad = 0; rad < 120; rad += 3) for (let a = 0; a < 16; a++) {
    const px = x + Math.cos((a / 16) * Math.PI * 2 + Math.PI / 2) * rad, pz = z + Math.sin((a / 16) * Math.PI * 2 + Math.PI / 2) * rad;
    if (!world.isBlocked(px, pz, r)) return [px, pz];
    if (rad === 0) break;
  }
  return [x, z];
}
// Dokunmatikte yürürken ▲ zıplatır; halıda ▲▼ yükselir/alçalır
function updateFlyButtons(v) {
  $('fly').hidden = !(v === 2 || (TOUCH && v === 0));
  $('fly-down').hidden = v !== 2;
  $('fly-up').setAttribute('aria-label', v === 2 ? 'Yüksel' : 'Zıpla');
}
// Otobüse yer: gövde ve önündeki 6 m boş olmalı (hareket edebilsin). Dönüş: [x, z, rot] ya da null
function otobusYeri() {
  const roomy = (x, z, r) => !blockedBus(x, z, r) && !blockedBus(x + Math.sin(r) * 6, z + Math.cos(r) * 6, r);
  if (roomy(player.x, player.z, player.rot)) return [player.x, player.z, player.rot];
  for (let rad = 3; rad <= 60; rad += 3) for (let a = 0; a < 16; a++) for (let q = 0; q < 4; q++) {
    const x = player.x + Math.cos((a / 16) * Math.PI * 2) * rad, z = player.z + Math.sin((a / 16) * Math.PI * 2) * rad, r = player.rot + (q * Math.PI) / 2;
    if (roomy(x, z, r)) return [x, z, r];
  }
  return null;
}
// Araç değiştir. Sunuculu oyunda binmek Kampüs Kuruşu ister: önce sunucuya sorulur, onay gelince binilir; inmek her zaman serbest
let aracBekle = 0, aracSofor = 0;
function setMode(v, sofor = 0) {
  if (!playing || v === player.v) return;
  if (SOLO || !myId) return modUygula(v);
  if (v === 0) { net.send({ t: 'arac', v: 0 }); return modUygula(0); }
  if (v === 3 && !otobusYeri()) { sysMsg('Yakında otobüse yer yok; daha açık bir yere git.'); return; }
  if (aracBekle) return;
  aracBekle = v; aracSofor = sofor;
  setTimeout(() => { if (aracBekle === v) aracBekle = 0; }, 5000);
  net.send({ t: 'arac', v, ...(v === 4 ? { sofor } : {}) });
}
// Sunucu aracı bitirdi (para bitti ya da bağlantı yenilendi): halıdaysan yavaşça in, değilsen hemen yürü
function aractanIn() {
  if (player.v === 2) player.inis = true;
  else if (player.v !== 0) modUygula(0);
}
function modUygula(v) {
  if (!playing || v === player.v) return;
  if (v === 3) { const spot = otobusYeri(); if (!spot) { sysMsg('Yakında otobüse yer yok; daha açık bir yere git.'); return; } [player.x, player.z, player.rot] = spot; }
  player.inis = false;
  clearInput();
  const was = player.v;
  if (was === 4) { // ringden in: kapı tarafına (sağa) in
    const rx = -Math.cos(player.rot), rz = Math.sin(player.rot);
    [player.x, player.z] = freeSpot(player.x + rx * 3, player.z + rz * 3);
  } else if (was === 2 || was === 3) { [player.x, player.z] = freeSpot(player.x, player.z, 0.5); }
  player.v = v; player.vel = 0; player.jy = 0; player.vy = 0;
  if (v === 2) player.fy = world.heightAt(player.x, player.z) + 1.5;
  setRide(meEnt, v);
  cam.dist = CAM_DIST[v];
  for (const b of document.querySelectorAll('#modes button')) b.setAttribute('aria-pressed', String(+b.dataset.v === (v === 4 ? 0 : v)));
  updateFlyButtons(v);
  $('vc-icon').textContent = MODE_ICON[v];
  cuzdan?.halida(v === 2);
  lastState = '';
}
const fly = { up: false, down: false };
const MODE_ICON = ['🚶', '🛴', '🧞', '🚌', '🚌'];
// Sağ üst gösterge: hız (km/sa) ve hız çubuğu
let hudSpeed = -1;
function updateHud() {
  const kmh = Math.round(player.speed * 3.6);
  if (kmh === hudSpeed) return;
  hudSpeed = kmh;
  $('vc-speed').textContent = kmh;
  $('vc-bar').style.width = Math.min(100, kmh) + '%';
}

const cam = { yaw: 0, pitch: 0.35, dist: 9, auto: true };
const keys = new Set();
let playing = false;
const typing = () => document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName);
const JOY_KEY = { w: 'KeyW', a: 'KeyA', s: 'KeyS', d: 'KeyD', arrowup: 'ArrowUp', arrowdown: 'ArrowDown', arrowleft: 'ArrowLeft', arrowright: 'ArrowRight' };
function clearInput() {
  keys.clear();
  fly.up = false;
  fly.down = false;
  stopJoy();
}

addEventListener('keydown', (e) => {
  if (typing()) {
    if (e.key === 'Escape') {
      const inFriends = $('friends').contains(document.activeElement);
      document.activeElement.blur();
      if (inFriends && arkadas?.isOpen()) { e.preventDefault(); arkadas.close(); }
    }
    return;
  }
  if (!playing) return;
  if ((e.ctrlKey && e.code !== 'ControlLeft') || e.metaKey || e.altKey) { clearInput(); return; }
  if (tur.aktif) { e.preventDefault(); turBitir(); return; }
  if (e.code === 'KeyO' && !menu?.isOpen()) { e.preventDefault(); fotoModu(); return; }
  if (e.key === 'Escape' && document.body.classList.contains('foto')) { e.preventDefault(); fotoModu(false); return; }
  if (e.key === 'Escape') {
    if (decor?.isOpen()) { e.preventDefault(); decor.close(); canvas.focus(); return; }
    if (arkadas?.isOpen()) { e.preventDefault(); arkadas.close(); return; }
    if (cuzdan?.isOpen()) { e.preventDefault(); cuzdan.close(); return; }
    if (!$('places').hidden) { e.preventDefault(); togglePlaces(false); return; }
    if (menu) { e.preventDefault(); clearInput(); menu.toggle(); return; } // açık panel yoksa Esc menüyü açar/kapatır
  }
  if (e.key === 'Enter') { e.preventDefault(); clearInput(); openChat(true); $('chat-input').focus(); return; }
  if (e.key === 'm' || e.key === 'M') { e.preventDefault(); clearInput(); toggleMap(); return; }
  if (e.key === 'g' || e.key === 'G') { e.preventDefault(); clearInput(); togglePlaces(); return; }
  if (e.key === 'f' || e.key === 'F') { e.preventDefault(); clearInput(); arkadas?.toggle(); return; }
  if ((e.key === 'k' || e.key === 'K') && !SOLO) { e.preventDefault(); clearInput(); cuzdan?.toggle(); return; }
  if (e.key === ' ') { e.preventDefault(); if (player.v === 0 && player.jy === 0 && !kutuphane.oturuyor()) player.vy = 5.2; }
  if (/^Digit[1-4]$/.test(e.code)) { setMode(+e.code[5] - 1); return; }
  if (e.code === 'KeyE') { promptAct?.(); return; }
  keys.add(e.code);
});
addEventListener('keyup', (e) => {
  keys.delete(e.code);
  const mapped = JOY_KEY[e.key?.toLowerCase()];
  if (mapped) keys.delete(mapped);
  if (e.key === 'Shift') { keys.delete('ShiftLeft'); keys.delete('ShiftRight'); }
});
addEventListener('blur', clearInput);
document.addEventListener('visibilitychange', () => { if (document.hidden) clearInput(); });
addEventListener('contextmenu', clearInput);
document.addEventListener('focusin', () => { if (typing()) clearInput(); });

// Fare/dokunmatik ile kamera
const canvas = renderer.domElement;
const pointers = new Map();
let pinch = 0;
canvas.addEventListener('pointerdown', () => turBitir());
canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture(e.pointerId); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); cam.auto = false; });
canvas.addEventListener('pointermove', (e) => {
  const p = pointers.get(e.pointerId); if (!p) return;
  if (pointers.size === 2) {
    p.x = e.clientX; p.y = e.clientY;
    const [a, b] = [...pointers.values()], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (pinch) cam.dist = THREE.MathUtils.clamp(cam.dist * (pinch / d), 3, 400);
    pinch = d; return;
  }
  cam.yaw -= (e.clientX - p.x) * 0.006;
  cam.pitch = THREE.MathUtils.clamp(cam.pitch + (e.clientY - p.y) * 0.005, 0.05, 1.5);
  p.x = e.clientX; p.y = e.clientY;
});
const endPtr = (e) => { pointers.delete(e.pointerId); pinch = 0; };
canvas.addEventListener('pointerup', endPtr); canvas.addEventListener('pointercancel', endPtr); canvas.addEventListener('lostpointercapture', endPtr);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.dist = THREE.MathUtils.clamp(cam.dist * Math.exp(e.deltaY * 0.001), 3, 400); }, { passive: false });

// Dokunmatik joystick
const joy = { x: 0, y: 0, id: null };
const joyEl = $('joy'), knob = $('joy-knob');
joyEl.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; joyEl.setPointerCapture(e.pointerId); moveJoy(e); });
joyEl.addEventListener('pointermove', (e) => { if (e.pointerId === joy.id) moveJoy(e); });
const stopJoy = () => { joy.id = null; joy.x = joy.y = 0; knob.style.transform = ''; };
joyEl.addEventListener('pointerup', stopJoy); joyEl.addEventListener('pointercancel', stopJoy); joyEl.addEventListener('lostpointercapture', stopJoy);
function moveJoy(e) {
  const r = joyEl.getBoundingClientRect(), R = r.width / 2;
  let dx = e.clientX - r.left - R, dy = e.clientY - r.top - R; const d = Math.hypot(dx, dy);
  if (d > R) { dx *= R / d; dy *= R / d; }
  joy.x = dx / R; joy.y = dy / R;
  knob.style.transform = `translate(${dx}px, ${dy}px)`;
}

function inputAxes() {
  let fw = 0, rt = 0;
  if (playing && !typing() && !menu?.isOpen()) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) fw += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) fw -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) rt += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) rt -= 1;
    fw -= joy.y; rt += joy.x;
  }
  return [fw, rt];
}
const wrapA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
function tryMove(mx, mz, blocked) {
  const nx = player.x + mx, nz = player.z + mz;
  if (!blocked(nx, nz)) { player.x = nx; player.z = nz; return true; }
  if (!blocked(nx, player.z)) { player.x = nx; return true; }
  if (!blocked(player.x, nz)) { player.z = nz; return true; }
  return false;
}

function updatePlayer(dt) {
  const [fw, rt] = inputAxes();
  const mag = Math.min(1, Math.hypot(fw, rt));
  const run = keys.has('ShiftLeft') || keys.has('ShiftRight') || Math.hypot(joy.x, joy.y) > 0.95;
  const v = player.v;
  let speed = 0, pitch = 0, inisBitti = false;
  if (v === 4) {
    // Yolcu: başka bir oyuncunun sürdüğü ringde
    const o = others.get(player.bus);
    if (!o || o.v !== 3) { setMode(0); sysMsg('Şoför ringden indi; sen de indin.'); return updatePlayer(dt); }
    player.x = o.x; player.z = o.z; player.rot = o.r; player.y = world.heightAt(o.x, o.z); speed = o.m;
  } else if (v === 3) {
    // Ring şoförü: W/S gaz-fren, A/D direksiyon
    const max = run ? 16 : 11;
    if (fw > 0.1) player.vel = Math.min(max, player.vel + (player.vel < 0 ? 9 : 3.2) * fw * dt);
    else if (fw < -0.1) player.vel = Math.max(-4, player.vel + (player.vel > 0 ? 9 : 2) * fw * dt);
    else player.vel -= Math.sign(player.vel) * Math.min(Math.abs(player.vel), 2.5 * dt);
    player.rot -= rt * dt * 0.95 * THREE.MathUtils.clamp(player.vel / 5, -1, 1);
    const nx = player.x + Math.sin(player.rot) * player.vel * dt, nz = player.z + Math.cos(player.rot) * player.vel * dt;
    if (!blockedBus(nx, nz, player.rot)) { player.x = nx; player.z = nz; } else player.vel *= -0.25;
    speed = Math.abs(player.vel);
  } else {
    // Yürü / scooter / halı: kameraya göre yön
    let dx = 0, dz = 0;
    if (mag > 0.05) { const sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw), n = Math.hypot(fw, rt); dx = (-sy * fw + cy * rt) / n; dz = (-cy * fw - sy * rt) / n; }
    if (v === 0) {
      speed = mag * (run ? 11 : 4.5) * yemek.hiz() * (1 + 0.3 * ruzgar.yardim(dx, dz)); // yemek takviyesi; rüzgâra karşı yavaş, arkadan hızlı
      if (mag > 0.05) {
        const rise = world.heightAt(player.x + dx, player.z + dz) - world.heightAt(player.x, player.z); // yokuş yukarı yavaşla
        const k = (speed * dt) / (1 + Math.max(0, rise) * 1.4);
        tryMove(dx * k, dz * k, (x, z) => world.isBlocked(x, z));
        player.rot += wrapA(Math.atan2(dx, dz) - player.rot) * Math.min(1, dt * 12);
      }
    } else {
      const top = v === 1 ? (run ? 10.5 : 7) : (run ? 28 : 13), target = mag * top * (v === 1 ? 1 + 0.45 * ruzgar.yardim(Math.sin(player.rot), Math.cos(player.rot)) : 1);
      const acc = target > player.vel ? (v === 1 ? 5 : 9) : 8;
      player.vel += Math.sign(target - player.vel) * Math.min(Math.abs(target - player.vel), acc * dt);
      if (mag > 0.05) { const turn = (v === 1 ? 3.2 : 4.5) * dt; player.rot += THREE.MathUtils.clamp(wrapA(Math.atan2(dx, dz) - player.rot), -turn, turn); }
      const fx = Math.sin(player.rot), fz = Math.cos(player.rot);
      let k = player.vel * dt;
      if (v === 1) {
        const rise = world.heightAt(player.x + fx, player.z + fz) - world.heightAt(player.x, player.z);
        k /= 1 + Math.max(0, rise) * 0.7;
        if (!tryMove(fx * k, fz * k, (x, z) => world.isBlocked(x, z, 0.5))) player.vel = 0;
      } else {
        // Halı: Boşluk/▲ yüksel, C/▼ alçal; binaların üstünden geçer, çatının içine gömülmez
        const up = player.inis ? -0.6 : (keys.has('Space') || fly.up ? 1 : 0) - (keys.has('KeyC') || keys.has('ControlLeft') || fly.down ? 1 : 0); // para bitince yavaşça iner
        const g0 = world.heightAt(player.x, player.z), floor0 = Math.max(g0, world.topAt(player.x, player.z)) + 0.6;
        player.fy = THREE.MathUtils.clamp(player.fy + up * 7 * dt, floor0, g0 + 220);
        if (!tryMove(fx * k, fz * k, (x, z) => world.topAt(x, z) > player.fy - 0.4)) player.vel *= 0.5;
        player.fy = Math.max(player.fy, Math.max(world.heightAt(player.x, player.z), world.topAt(player.x, player.z)) + 0.6);
        if (player.inis && player.fy <= floor0 + 0.05) inisBitti = true;
      }
      speed = Math.abs(player.vel);
    }
  }
  // Davutpaşa Fırtınası: yürürken savrul, halıda sürüklen ve sallan (ring ve kütüphanede oturan etkilenmez)
  const W = ruzgar.w;
  if (W.active && (v === 0 || v === 1 || v === 2) && !kutuphane.oturuyor()) {
    const s = W.strength, tt = performance.now() / 1000;
    if (v === 0) { const k = (player.jy > 0 ? 3.5 : 1.3) * s * dt; tryMove(W.wx * k, W.wz * k, (x, z) => world.isBlocked(x, z)); }
    else if (v === 1) { const k = 0.6 * s * dt; tryMove(W.wx * k, W.wz * k, (x, z) => world.isBlocked(x, z, 0.5)); }
    else {
      const k = 4.5 * s * dt; tryMove(W.wx * k, W.wz * k, (x, z) => world.topAt(x, z) > player.fy - 0.4);
      player.rot += Math.sin(tt * 2.3) * s * 0.9 * dt;
      player.fy = Math.max(Math.max(world.heightAt(player.x, player.z), world.topAt(player.x, player.z)) + 0.6, player.fy + (Math.sin(tt * 1.6) * 1.4 + W.gust * 2) * s * dt);
    }
  }
  const b = data.box;
  player.x = THREE.MathUtils.clamp(player.x, b.minX, b.maxX); player.z = THREE.MathUtils.clamp(player.z, b.minZ, b.maxZ);
  const ground = world.heightAt(player.x, player.z);
  if (v === 0) {
    player.vy -= 14 * dt; player.jy = Math.max(0, player.jy + player.vy * dt); if (player.jy === 0) player.vy = 0;
    player.y = ground + player.jy; player.h = player.jy;
  } else if (v === 2) {
    player.y = player.fy + Math.sin(performance.now() / 500) * 0.08; player.h = player.y - ground;
  } else if (v !== 4) { player.y = ground; player.h = 0; }
  if (v === 3) {
    const fx = Math.sin(player.rot) * 4, fz = Math.cos(player.rot) * 4;
    pitch = -Math.atan2(world.heightAt(player.x + fx, player.z + fz) - world.heightAt(player.x - fx, player.z - fz), 8);
  }
  player.speed = speed;
  me.group.position.set(player.x, player.y, player.z);
  me.group.rotation.y = player.rot; me.group.rotation.x = pitch;
  me.animate(dt, v === 0 && player.jy > 0 ? 0 : speed);
  meEnt.veh?.update(dt, speed);
  if (inisBitti) { modUygula(0); sysMsg('🧞 Halı yere indi.'); }
}

// Sinematik tur: kamera sırayla kampüsün yerlerini dolaşır (oyuncu yerinde kalır); bir tuşa / ekrana dokununca biter
const tur = { aktif: false, i: 0, t: 0 };
function turBitir() { if (!tur.aktif) return; tur.aktif = false; cam.dist = CAM_DIST[player.v]; cam.pitch = 0.35; document.body.classList.remove('tur'); }
function updateCamera(dt) {
  if (tur.aktif) {
    const yerler = world.places; if (!yerler.length) return turBitir();
    if (!tur.hedef && (tur.t -= dt) <= 0) { tur.i = (tur.i + 1) % yerler.length; tur.t = 9; cam.yaw = Math.random() * Math.PI * 2; $('tur-ad').textContent = yerler[tur.i].name; }
    const y = tur.hedef || yerler[tur.i]; cam.yaw += dt * (y.don ?? 0.22); // hedef: yalnızca ?test (bina incelemesi)
    const ty = world.heightAt(y.x, y.z) + 6, d = y.d || 75, pa = y.p ?? 0.42, cp = Math.cos(pa);
    camera.position.set(y.x + Math.sin(cam.yaw) * cp * d, ty + Math.sin(pa) * d, y.z + Math.cos(cam.yaw) * cp * d);
    camera.lookAt(y.x, ty, y.z);
    return;
  }
  if (cam.auto) cam.yaw += dt * 0.15;
  // Otobüste kamera, sürükleme yokken arkadan izler
  if ((player.v === 3 || player.v === 4) && pointers.size === 0 && player.speed > 0.5) cam.yaw += wrapA(player.rot + Math.PI - cam.yaw) * Math.min(1, dt * 1.8);
  const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
  const tx = player.x, ty = player.y + (player.v >= 3 ? 2.6 : player.v === 2 ? 1 : 1.6), tz = player.z;
  const dx = Math.sin(cam.yaw) * cp, dy = sp, dz = Math.cos(cam.yaw) * cp;
  // Bina duvarının içine girmemesi için kamerayı engel varsa yaklaştır
  let d = cam.dist;
  if (d <= 60) {
    for (let step = 1.5; step <= d; step += 0.5) {
      const cx = tx + dx * step, cy = ty + dy * step, cz = tz + dz * step;
      if (world.topAt(cx, cz) > cy - 0.3) { d = Math.max(1.8, step - 0.8); break; }
    }
  }
  const cx = tx + dx * d, cz = tz + dz * d;
  const cy = Math.max(ty + dy * d, world.heightAt(cx, cz) + 0.6);
  camera.position.set(cx, cy, cz);
  camera.lookAt(tx, ty, tz);
}

// ---------- NPC'ler: ortak saate göre yürür, herkes aynı yerde görür ----------
const npcs = [], NPC_UZAK = 160;
{
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const ww = world.walkways;
  for (let i = 0; i < Math.min(28, ww.length); i++) {
    const w = ww[Math.floor(rnd() * ww.length)];
    const a = makeAvatar(randomLook(rnd));
    scene.add(a.group);
    npcs.push({ a, w, v: 1.1 + rnd() * 0.6, off: rnd() * w.L * 2, px: 0, pz: 0 });
  }
}
const kediler = createKediler({ scene, world, sharedNow }); // kampüs kedileri ve köpekleri
if (new URLSearchParams(location.search).has('test')) window.__oyun = { player, kediler }; // görünmez tarayıcı testleri için
function updateNpcs(dt) {
  kediler.update(dt, player);
  const t = sharedNow() / 1000;
  for (const n of npcs) {
    const L = n.w.L; let s = (t * n.v + n.off) % (2 * L); if (s > L) s = 2 * L - s;
    let i = 0; while (i < n.w.seg.length - 1 && s > n.w.seg[i]) { s -= n.w.seg[i]; i++; }
    const [ax, az] = n.w.p[i], [bx, bz] = n.w.p[i + 1], f = Math.min(1, s / (n.w.seg[i] || 1));
    const x = ax + (bx - ax) * f, z = az + (bz - az) * f;
    const dx = x - n.px, dz = z - n.pz;
    if (dx * dx + dz * dz > 1e-6) n.a.group.rotation.y = Math.atan2(dx, dz);
    n.px = x; n.pz = z;
    // Uzaktaki NPC (her biri ~12 parça + gölge) görünmez; animasyon da atlanır
    const uzak = (x - camera.position.x) ** 2 + (z - camera.position.z) ** 2 > NPC_UZAK * NPC_UZAK;
    n.a.group.visible = !uzak;
    if (uzak) continue;
    n.a.group.position.set(x, world.heightAt(x, z), z);
    n.a.animate(dt, n.v);
  }
}

// ---------- Diğer oyuncular ----------
const others = new Map();
const labelLayer = $('labels');
function renderNameBadge(bEl, name, fakId) {
  const f = FAKULTE_MAP[fakulteTemizle(fakId)] || FAKULTE_MAP.misafir;
  bEl.textContent = '';
  bEl.style.setProperty('--fac', f.renk);
  const badge = document.createElement('i');
  badge.className = 'fac-tag';
  badge.textContent = f.rozet;
  badge.style.background = f.renk;
  badge.style.color = f.yazi;
  const txt = document.createElement('span');
  txt.textContent = name;
  bEl.append(badge, txt);
}
function addOther(p) {
  if (others.has(p.id) || p.id === myId) return;
  const a = makeAvatar(validLook(p.look) ? p.look : randomLook());
  scene.add(a.group);
  const fak = fakulteTemizle(p.fak);
  const tag = document.createElement('div'); tag.className = 'name-tag';
  const nm = document.createElement('b'); renderNameBadge(nm, p.name, fak); tag.appendChild(nm);
  const bubble = document.createElement('span'); bubble.className = 'bubble'; bubble.hidden = true; tag.appendChild(bubble);
  labelLayer.appendChild(tag);
  const o = { id: p.id, kod: p.kod || '', onay: p.onay === true, a, veh: null, v: -1, name: p.name, fak, tag, bubble, bubbleUntil: 0, altin: p.altin === true, x: p.x ?? 0, z: p.z ?? 0, r: p.r ?? 0, tx: p.x ?? 0, tz: p.z ?? 0, tr: p.r ?? 0, m: 0, h: p.h ?? 0, th: p.h ?? 0 };
  others.set(p.id, o);
  setRide(o, VEH_OK(p.v));
  if (p.aks) a.setAks(p.aks, FAKULTE_MAP[fak]?.renk);
  if (p.puan) ring.setPuan(o, p.puan);
}
const VEH_OK = (v) => (Number.isInteger(v) && v >= 0 && v <= 4 ? v : 0);
function removeOther(id) { const o = others.get(id); if (!o) return; disposeVeh(o.veh); o.a.dispose?.(); scene.remove(o.a.group); o.tag.remove(); others.delete(id); }
function updateOthers(dt) {
  const k = 1 - Math.exp(-dt * 10);
  for (const o of others.values()) {
    o.x += (o.tx - o.x) * k; o.z += (o.tz - o.z) * k;
    let d = o.tr - o.r; d = Math.atan2(Math.sin(d), Math.cos(d)); o.r += d * k;
    o.h += (o.th - o.h) * k;
    o.a.group.position.set(o.x, world.heightAt(o.x, o.z) + o.h, o.z); o.a.group.rotation.y = o.r;
    if (o.v === 3) { const fx = Math.sin(o.r) * 4, fz = Math.cos(o.r) * 4; o.a.group.rotation.x = -Math.atan2(world.heightAt(o.x + fx, o.z + fz) - world.heightAt(o.x - fx, o.z - fz), 8); }
    o.a.animate(dt, o.m);
    o.veh?.update(dt, o.m);
  }
}

// ---------- Ağ ----------
let myId = null, myName = '', myFak = VARSAYILAN_FAKULTE;
let decor = null; // ağaç süsleme (aşağıda kurulur)
let arkadas = null; // arkadaşlar ve DM (aşağıda kurulur)
let cuzdan = null; // Kampüs Kuruşu cüzdanı ve dükkân (aşağıda kurulur)
// Statik barındırmada (GitHub Pages) sunucu yok: tek kişilik çalış. ?sunucu=wss://... ile bir sunucuya bağlanılabilir.
const SERVER = new URLSearchParams(location.search).get('sunucu');
const SOLO = !SERVER && (/\.github\.io$/.test(location.hostname) || location.protocol === 'file:' || new URLSearchParams(location.search).has('tek'));
const net = new Net({
  server: SERVER && /^wss?:\/\//.test(SERVER) ? SERVER : null,
  onStatus(s) {
    const pill = $('online'); pill.dataset.state = s;
    if (s !== 'online') { $('online-count').textContent = s === 'connecting' ? 'Bağlanıyor…' : 'Çevrimdışı'; for (const id of [...others.keys()]) removeOther(id); kutuphane?.reset(); arkadas?.onReset(); cuzdan?.reset(); }
  },
  onMessage(m) {
    if (m.t === 'welcome') {
      myId = m.id; if (typeof m.now === 'number') clockOffset = m.now - Date.now();
      $('online').dataset.state = 'online';
      m.players.forEach(addOther); updateCount();
      kutuphane.welcome(m); emote.welcome(m.players); top.welcome(m); arkadas?.welcome(m);
      if (Array.isArray(m.orn)) decor?.setAll(m.orn);
      if (m.zone) world.setZone(m.zone);
      if ('wind' in m) ruzgar.setStorm(m.wind);
      cuzdan.welcome(m); fiyatYaz(); aracBekle = 0; aractanIn(); // yeni bağlantıda sunucu araç oturumunu bilmez: in
      sysMsg('Kampüse bağlandın. Merhaba de! 👋');
      if (giris.davetHali()) { sysMsg(`🎁 Davetle geldin: ${Math.round(giris.davetHali() / 60000)} dk ücretsiz uçan halı süren var (3 tuşu). Öğrenci mailini doğrularsan 5 dk'ya tamamlanır!`); }
    } else if (m.t === 'join') { addOther(m.p); arkadas?.onJoin(others.get(m.p.id)); updateCount(); sysMsg(`${m.p.name} kampüse geldi.`); }
    else if (m.t === 'leave') { const o = others.get(m.id); if (o) sysMsg(`${o.name} ayrıldı.`); removeOther(m.id); kutuphane.onLeave(m.id); arkadas?.onLeave(m.id); updateCount(); }
    else if (m.t === 'snap') {
      for (const [id, x, z, r, s, h, v] of m.p) { const o = others.get(id); if (o) { o.tx = x; o.tz = z; o.tr = r; o.m = s; o.th = h || 0; setRide(o, VEH_OK(v)); } }
    } else if (m.t === 'look') { const o = others.get(m.id); if (o && validLook(m.look)) o.a.setLook(m.look); }
    else if (m.t === 'chat') {
      chatMsg(m.name, m.text, m.id === myId);
      const o = m.id === myId ? meTag : others.get(m.id);
      if (o) { o.bubble.textContent = m.text; o.bubble.hidden = false; o.bubbleUntil = performance.now() + 7000; }
    } else if (m.t === 'orn') decor?.onAdd(m.o);
    else if (m.t === 'tepki') ring.onTepki(m);
    else if (m.t === 'kaptan') ring.onKaptan(m);
    else if (m.t === 'wind') ruzgar.setStorm(m.storm);
    else if (m.t === 'koltuk') kutuphane.onKoltuk(m);
    else if (m.t === 'emote') emote.onEmote(m);
    else if (m.t === 'top') top.onTop(m);
    else if (m.t === 'gol') top.onGol(m);
    else if (m.t === 'skor') top.onSkor(m);
    else if (m.t === 'altin') { const o = others.get(m.id); if (o) { altinYap(o); sysMsg(`✨ ${o.name} 10 Yıldız Parçası'nı buldu; halısı artık altın!`); } }
    else if (m.t === 'pomo') kutuphane.onPomo(m);
    else if (m.t === 'unorn') decor?.remove(m.id);
    else if (m.t === 'zone') world.setZone(m);
    else if (m.t === 'ark_istek') arkadas?.onIstek(m);
    else if (m.t === 'ark_gonderildi') arkadas?.onGonderildi(m);
    else if (m.t === 'ark_ekle') arkadas?.onEkle(m);
    else if (m.t === 'ark_red') arkadas?.onRed(m);
    else if (m.t === 'ark_sil') arkadas?.onSil(m);
    else if (m.t === 'dm') arkadas?.onDm(m);
    else if (m.t === 'mail_durum') arkadas?.onMailDurum(m);
    else if (m.t === 'onay') arkadas?.onOnay(m);
    else if (m.t === 'sys') sysMsg(m.text);
    else if (m.t === 'kk') { cuzdan.onKk(m); fiyatYaz(); }
    else if (m.t === 'aks') { const o = others.get(m.id); if (o) o.a.setAks(m.aks, FAKULTE_MAP[o.fak]?.renk); }
    else if (m.t === 'arac_tamam') {
      if (m.v && m.v === aracBekle) { aracBekle = 0; if (m.v === 4) player.bus = aracSofor; modUygula(m.v); }
      if (m.text) sysMsg(m.text);
    } else if (m.t === 'arac_red') { if (m.v === aracBekle) aracBekle = 0; sysMsg(`💸 ${m.text} Cüzdanına bak (K).`); }
    else if (m.t === 'isinla') { if (Number.isFinite(m.x) && Number.isFinite(m.z)) { if (player.v === 1 || player.v === 2) aractanIn(); teleport(m.x, m.z); } if (m.text) sysMsg(m.text); }
    else if (m.t === 'arac_bitti') { if (!aracBekle) aractanIn(); if (m.text) sysMsg(m.text); }
    else if (m.t === 'kk_uyari') sysMsg(`💸 Bakiyen bitti! ${m.sn} sn içinde para kazanmazsan ${ARAC[m.v]?.ad || 'araç'} ${m.v === 2 ? 'yavaşça yere iner' : 'durur'}.`);
    else if (m.t === 'harca_tamam') harcaTamam(m);
    else if (m.t === 'harca_red') { mamaHedef = null; sysMsg(`💸 ${m.text}`); }
    else if (m.t === 'dm_izin_istek') arkadas?.onDmIzinIstek(m);
    else if (m.t === 'dm_izin') arkadas?.onDmIzin(m);
    else if (m.t === 'error') {
      sysMsg(m.text);
      if (m.oturum) { net.wanted = false; giris.temizle(); setTimeout(() => location.reload(), 2500); } // oturum geçersiz: giriş ekranına dön
    }
  },
});
function updateCount() { $('online-count').textContent = `${others.size + 1} çevrimiçi`; $('vc-online').textContent = String(others.size + 1).padStart(3, '0'); }
let lastSent = 0, lastState = '';
function sendState(now) {
  if (now - lastSent < 100) return;
  lastSent = now;
  const st = [Math.round(player.x * 10) / 10, Math.round(player.z * 10) / 10, Math.round(wrapA(player.rot) * 100) / 100, Math.round(player.speed * 10) / 10, Math.round(player.h * 10) / 10, player.v];
  const key = st.join(','); if (key === lastState) return;
  lastState = key;
  net.send({ t: 's', x: st[0], z: st[1], r: st[2], m: st[3], h: st[4], v: st[5] });
}

// Kendi isim etiketim ve baloncuğum
const meTag = (() => {
  const tag = document.createElement('div'); tag.className = 'name-tag me';
  const nm = document.createElement('b'); tag.appendChild(nm);
  const bubble = document.createElement('span'); bubble.className = 'bubble'; bubble.hidden = true; tag.appendChild(bubble);
  labelLayer.appendChild(tag); tag.hidden = true;
  return { tag, nm, bubble, bubbleUntil: 0 };
})();

// ---------- Etiketler ----------
const v3 = new THREE.Vector3();
let bLabels = [], nearLabels = [], labelSortT = 0;
function initLabels() {
  bLabels = world.labels.map((l) => { const el = document.createElement('div'); el.className = 'place-tag'; el.textContent = l.name; el.hidden = true; labelLayer.appendChild(el); return { ...l, el }; });
}
function place(el, x, y, z) {
  v3.set(x, y, z).project(camera);
  if (v3.z > 1 || Math.abs(v3.x) > 1.2 || Math.abs(v3.y) > 1.2) { el.hidden = true; return false; }
  el.hidden = false;
  el.style.transform = `translate(-50%, -100%) translate(${(v3.x * 0.5 + 0.5) * canvas.clientWidth}px, ${(-v3.y * 0.5 + 0.5) * canvas.clientHeight}px)`;
  return true;
}
function updateLabels(now, dt) {
  yemek.update(); meTag.tag.dataset.tepsi = yemek.aktif() ? '1' : '';
  if ((labelSortT -= dt) <= 0) {
    labelSortT = 0.25;
    for (const l of bLabels) l.d = Math.hypot(l.x - player.x, l.z - player.z);
    nearLabels = [...bLabels].sort((a, b) => a.d - b.d);
  }
  nearLabels.forEach((l, i) => { if (i < 8 && l.d < 180 + cam.dist) place(l.el, l.x, l.y, l.z); else l.el.hidden = true; });
  for (const o of others.values()) {
    const vis = o.v !== 4 && Math.hypot(o.x - player.x, o.z - player.z) < 120;
    if (!vis) { o.tag.hidden = true; continue; }
    place(o.tag, o.x, world.heightAt(o.x, o.z) + o.h + TAG_Y[Math.max(0, o.v)], o.z);
    if (o.bubbleUntil && now > o.bubbleUntil) { o.bubble.hidden = true; o.bubbleUntil = 0; }
  }
  if (playing) { place(meTag.tag, player.x, player.y + TAG_Y[player.v], player.z); if (meTag.bubbleUntil && now > meTag.bubbleUntil) { meTag.bubble.hidden = true; meTag.bubbleUntil = 0; } }
}

// ---------- Sohbet ----------
function openChat(open) { $('chat').dataset.open = open; if (open) delete $('chat-toggle').dataset.unread; }
function chatLine(cls, who, text) {
  if (cls !== 'sys' && $('chat').dataset.open !== 'true') $('chat-toggle').dataset.unread = '1'; // kapalıyken okunmamış işareti
  const li = document.createElement('li'); li.className = cls;
  if (who) { const b = document.createElement('b'); b.textContent = who; li.appendChild(b); }
  li.appendChild(document.createTextNode(text));
  const log = $('chat-log'); log.appendChild(li);
  while (log.children.length > 80) log.firstChild.remove();
  log.scrollTop = log.scrollHeight;
}
const chatMsg = (who, text, mine) => chatLine(mine ? 'mine' : '', who, text);
const sysMsg = (text) => chatLine('sys', '', text);
$('chat-form').addEventListener('submit', (e) => {
  e.preventDefault();
  const inp = $('chat-input'), text = inp.value.trim();
  if (!text) { inp.blur(); return; }
  if (SOLO) { chatMsg(myName || meTag.nm.textContent, text, true); meTag.bubble.textContent = text; meTag.bubble.hidden = false; meTag.bubbleUntil = performance.now() + 7000; }
  else if (!myId) sysMsg('Çevrimdışısın; mesaj gönderilemedi.');
  else net.send({ t: 'chat', text });
  inp.value = ''; inp.blur();
});
// ---------- Ağaç süsleme ----------
// Paneli açınca karakteri ağaca döndür, kamerayı ağacı gösterecek şekilde arkaya al
function openDecor(i) {
  clearInput();
  const t = world.bigTrees[i]; decor.open(i);
  if (player.v === 0) player.rot = Math.atan2(t.x - player.x, t.z - player.z);
  cam.auto = false; cam.yaw = Math.atan2(player.x - t.x, player.z - t.z); cam.pitch = Math.max(cam.pitch, 0.3); cam.dist = Math.max(cam.dist, 12);
}
decor = createDecor({ scene, camera, canvas, trees: world.bigTrees, solo: SOLO, send: (m) => { if (myId) net.send(m); else sysMsg('Çevrimdışısın; süs takılamadı.'); }, myId: () => myId, sysMsg, $ });
// ---------- Ring durakları, kaptan puanı, yolcu tepkileri ----------
const ring = createRing({ scene, world, data, others, meEnt, meTag, player, myId: () => myId, playing: () => playing, solo: SOLO, send: (m) => net.send(m), sysMsg, $ });
// ---------- Davutpaşa Fırtınası ----------
const ruzgar = createRuzgar({ scene, camera, sharedNow, solo: SOLO, sysMsg, touch: TOUCH, camYaw: () => cam.yaw });
if (new URLSearchParams(location.search).has('test')) window.__ruzgar = ruzgar; // görünmez tarayıcı testleri için
// ---------- Kütüphane: yer kapma ve Pomodoro ----------
const kutuphane = createKutuphane({ scene, world, player, avatar: me, meTag, others, myId: () => myId, solo: SOLO, send: (m) => net.send(m), sysMsg });
// ---------- Emote'lar, sahalarda top, Yıldız Parçaları, Ortabahçe sahnesi ----------
const emote = createEmote({ player, avatar: me, meTag, others, myId: () => myId, playing: () => playing, solo: SOLO, send: (m) => net.send(m), sahip: (k) => SOLO || Boolean(cuzdan?.sahip(k)), engel: () => kutuphane.oturuyor() || Boolean(decor?.isOpen()) });
const top = createTop({ scene, world, data, player, myId: () => myId, solo: SOLO, send: (m) => net.send(m), sysMsg });
function altinYap(ent) { ent.altin = true; const v = ent.v; ent.v = -1; setRide(ent, v); }
const yildiz = createYildiz({ scene, world, player, sysMsg, altinAc: () => { altinYap(meEnt); if (!SOLO && myId) net.send({ t: 'altin' }); } });
meEnt.altin = yildiz.altin();
arkadas = createArkadas({ others, player, myId: () => myId, solo: SOLO, send: (m) => net.send(m), sysMsg, teleport, onOpen: () => { togglePlaces(false); cuzdan?.close(); }, onClose: () => canvas.focus(), $ });
cuzdan = createCuzdan({ solo: SOLO, send: (m) => net.send(m), sysMsg, $, onAks: (aks) => me.setAks(aks, FAKULTE_MAP[myFak]?.renk), onOpen: () => { togglePlaces(false); arkadas?.close(); }, onClose: () => canvas.focus(), onTik: () => fiyatYaz() });
net.ekstra = () => ({ altin: yildiz.altin(), ...arkadas.helloEkstra(), token: giris.token() });
const sahne = createSahne({ scene, world, camera, sharedNow, playing: () => playing, sysMsg });
createAKapisi({ scene, world, data });
createCevreDuvari({ scene, world, data });
createKimyaMetalurji({ scene, world, data });
createEgitimOtopark({ scene, world, data });
createYurtCiti({ scene, world, data });
createRingTerminali({ scene, world, data });
createKutuphaneHamam({ scene, world, data });
createYildizStore({ scene, world, data });
createKislaMescidi({ scene, world, data });
createYtuCamisi({ scene, world, data });
initLabels(); // tüm modüller (ring, kütüphane, sahne, yemekhane, A Kapısı) etiketlerini ekledikten sonra oluştur
if (new URLSearchParams(location.search).has('test')) Object.assign(window.__oyun, { tur, top, yildiz, emote, sahne, world, me, meEnt, cam, renderer, scene });
$('chat-toggle').addEventListener('click', () => { openChat($('chat').dataset.open !== 'true'); canvas.focus(); });

// ---------- Ring: oyuncular sürer, diğerleri duran ringe biner ----------
let promptAct = null, promptText = '';
const passengersOf = (id) => { let n = 0; for (const o of others.values()) if (o.v === 4 && Math.hypot(o.x - player.x, o.z - player.z) < 6) n++; return n; };
function updatePrompt() {
  let text = '', act = null;
  if (playing) {
    if (player.v === 4) {
      const o = others.get(player.bus);
      if (o) {
        text = (o.m < 1.5 ? `🚌 ${o.name} sürüyor · E: in` : `🚌 ${o.name} sürüyor · durunca inebilirsin`) + (ring.durum() ? ` · ${ring.durum()}` : '');
        if (o.m < 1.5) act = () => setMode(0);
      }
    } else if (player.v === 3) {
      const n = passengersOf(myId);
      const d = ring.durakta(), yd = ring.yakinDurak();
      text = d ? `🚏 ${d.ad} durağındasın · ${n ? n + ' yolcu · ' : ''}inen/binen her yolcu kaptan puanı` : yd ? `🚏 ${yd.ad} durağı · dur ki yolcular insin/binsin` : n ? `🚌 ${n} yolcun var · durunca inip binebilirler` : '🚌 Durunca diğerleri ringine binebilir · H: korna';
    } else if (player.v === 0) {
      let best = null, bd = 7;
      for (const [id, o] of others) if (o.v === 3 && o.m < 1.5) {
        // otobüs gövdesine (10 m) en yakın noktaya uzaklık
        const fx = Math.sin(o.r), fz = Math.cos(o.r), u = THREE.MathUtils.clamp((player.x - o.x) * fx + (player.z - o.z) * fz, -6, 6);
        const d = Math.hypot(o.x + fx * u - player.x, o.z + fz * u - player.z);
        if (d < bd) { bd = d; best = id; }
      }
      if (best !== null) { const o = others.get(best); text = `🚌 E: ${o.name} adlı oyuncunun ringine bin`; act = () => { if (SOLO || !myId) player.bus = best; setMode(4, best); }; }
    }
    // Süs ağacı: yanına gelince süsleme paneli
    if (!text && player.v <= 2 && decor) {
      if (decor.isOpen()) {
        const t = world.bigTrees[decor.openTree()];
        if (Math.hypot(t.x - player.x, t.z - player.z) > 30) decor.close();
        else { text = '🎄 Ağaca tıkla / dokun: süs tak · E: bitir'; act = () => decor.close(); }
      } else {
        const i = decor.nearTree(player.x, player.z);
        if (i >= 0) { text = `🎄 E: ${world.bigTrees[i].ad} · süsle`; act = () => openDecor(i); }
      }
    }
    // Yemekhane kapısı: yemek saatinde yemek al, 90 sn hızlı yürü
    if (!text && player.v === 0 && yemek.yakin(player.x, player.z)) {
      const og = yemek.acikOgun();
      if (yemek.aktif()) text = `🍲 Karnın tok · ${yemek.kalan()} sn daha hızlısın`;
      else if (og) { text = `🍲 E: ${og.ad.toLowerCase()} yemeğini al${SOLO ? '' : ` (${YEMEK_UCRET} KK)`}`; act = () => { if (SOLO || !myId) yemekYe(); else net.send({ t: 'harca', sey: 'yemek' }); }; }
      else text = '🍽 Yemekhane kapalı · öğle 11:30, akşam 17:00 (kampüs saati)';
    }
    // Sahadaki top: E ile şut / potaya at
    if (!text && player.v === 0) { const t = top.istem(); if (t) { text = t.text; act = t.act; } }
    // Kampüs kedisi/köpeği: E ile sev, 1 dk peşinden gelsin
    if (!text && player.v === 0) {
      const h = kediler.yakin(player.x, player.z);
      if (h) {
        const mamaVar = !SOLO && myId && kediler.takipte(h); // peşindeyken mama ver: 5 dk takip
        text = mamaVar ? `${kediler.simge(h)} ${h.ad} peşinde · E: mama ver (${MAMA_UCRET} KK, 5 dk peşinden gelir)` : kediler.takipte(h) ? `${kediler.simge(h)} ${h.ad} peşinde · E: bir daha sev` : `${kediler.simge(h)} E: ${kediler.ismi(h)} sev`;
        act = mamaVar ? () => { mamaHedef = h; net.send({ t: 'harca', sey: 'mama' }); }
          : () => { const ilk = !kediler.takipte(h); kediler.sev(h); if (ilk) sysMsg(`${kediler.simge(h)} ${h.ad} ${h.tur === 'kopek' ? 'kuyruğunu salladı' : 'mırladı'} ve 1 dakika seni takip edecek.`); };
      }
    }
    // Kütüphane bankları: otur / kalk
    if ((!text || kutuphane.oturuyor()) && player.v === 0) { const k = kutuphane.istem(); if (k) { text = k.text; act = k.act; } }
  }
  promptAct = act;
  if (text !== promptText) { promptText = text; const el = $('prompt'); el.textContent = text; el.hidden = !text; }
  $('prompt').disabled = !act;
}
$('prompt').addEventListener('click', () => { promptAct?.(); canvas.focus(); });
// Paralı küçük işler: sunucu ücreti kesince yapılır
let mamaHedef = null;
function yemekYe() { yemek.al(); sysMsg('🍲 Afiyet olsun! 90 saniye boyunca daha hızlı yürüyorsun.'); }
function harcaTamam(m) {
  if (m.sey === 'yemek') yemekYe();
  else if (m.sey === 'mama' && mamaHedef) { const h = mamaHedef; mamaHedef = null; kediler.sev(h, MAMA_TAKIP_MS); sysMsg(`${kediler.simge(h)} ${h.ad} mamasını yedi; 5 dakika boyunca peşinden gelecek.`); }
}
// Araç düğmelerinde fiyat (halı: ücretsiz süre varsa onu gösterir)
function fiyatYaz() {
  if (SOLO) return;
  for (const b of document.querySelectorAll('#modes button')) {
    const v = +b.dataset.v, a = ARAC[v]; if (!a) continue;
    let f = b.querySelector('.fiyat'); if (!f) { f = document.createElement('span'); f.className = 'fiyat'; b.appendChild(f); }
    const bedava = v === 2 && cuzdan?.haliMs() > 0;
    const sn = Math.ceil(cuzdan?.haliMs() / 1000);
    f.textContent = bedava ? `ücretsiz ${Math.floor(sn / 60)}:${String(sn % 60).padStart(2, '0')}` : `${a.acilis} KK${a.dakika ? ` +${a.dakika}/dk` : ''}`;
  }
}
for (const b of document.querySelectorAll('#modes button')) b.addEventListener('click', () => { setMode(+b.dataset.v); canvas.focus(); });
for (const [id, k] of [['fly-up', 'up'], ['fly-down', 'down']]) {
  const el = $(id);
  el.addEventListener('pointerdown', (e) => {
    el.setPointerCapture(e.pointerId); fly[k] = true;
    if (k === 'up' && player.v === 0 && player.jy === 0 && !kutuphane.oturuyor()) player.vy = 5.2; // yürürken zıpla
  });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { fly[k] = false; });
}

// ---------- Radar: yuvarlak, kamerayla döner (neon, 80'ler havası) ----------
const map = $('minimap'), mctx = map.getContext('2d');
const box = data.box, BASE_PPM = 0.9; // altlık: metre başına piksel
const mx = (x) => (x - box.minX) * BASE_PPM, mz = (z) => (z - box.minZ) * BASE_PPM;
const mapBase = document.createElement('canvas');
mapBase.width = Math.ceil((box.maxX - box.minX) * BASE_PPM); mapBase.height = Math.ceil((box.maxZ - box.minZ) * BASE_PPM);
{
  const c = mapBase.getContext('2d');
  c.fillStyle = '#1a1230'; c.fillRect(0, 0, mapBase.width, mapBase.height);
  const path = (pts) => { c.beginPath(); pts.forEach(([x, z], i) => (i ? c.lineTo(mx(x), mz(z)) : c.moveTo(mx(x), mz(z)))); };
  const poly = (pts, fill) => { path(pts); c.closePath(); c.fillStyle = fill; c.fill(); };
  poly(data.campus, '#2a2150');
  for (const a of data.areas) poly(a.p, { grass: '#1d5a5c', wood: '#17494c', parking: '#3a3358', pitch: '#1f7a5e', water: '#2bb6e8', track: '#7a2f5a' }[a.k] || '#2a2150');
  c.lineCap = c.lineJoin = 'round';
  for (const r of data.roads) { path(r.p); c.strokeStyle = r.w >= 5 && r.k !== 'pedestrian' ? '#e8dcff' : 'rgba(200,180,240,.55)'; c.lineWidth = Math.max(1, r.w * BASE_PPM); c.stroke(); }
  for (const b of data.buildings) poly(b.p, b.c ? '#ff4fa3' : '#5b4d80');
  path(data.campus); c.closePath(); c.strokeStyle = '#38e8ff'; c.lineWidth = 2; c.stroke();
}
const RADAR = 104; // css piksel çap/2 + kenar
let radarRange = 260; // radarın yarıçapı, metre (tekerlekle değişir)
map.width = map.height = RADAR * 4; map.style.width = map.style.height = RADAR * 2 + 'px';
function drawMap() {
  if ($('map-panel').hidden) return;
  const R = RADAR - 8, k = R / radarRange, c = mctx; // k: css piksel / metre
  c.setTransform(2, 0, 0, 2, 0, 0); c.clearRect(0, 0, RADAR * 2, RADAR * 2);
  c.save(); c.translate(RADAR, RADAR);
  c.beginPath(); c.arc(0, 0, R, 0, 7); c.clip();
  c.fillStyle = '#120c22'; c.fillRect(-R, -R, R * 2, R * 2);
  c.rotate(cam.yaw); // kameranın baktığı yön yukarıda
  const wk = (k / BASE_PPM);
  c.drawImage(mapBase, -mx(player.x) * wk, -mz(player.z) * wk, mapBase.width * wk, mapBase.height * wk);
  const at = (x, z) => [(x - player.x) * k, (z - player.z) * k];
  c.fillStyle = '#ffd23f';
  for (const n of npcs) { const [x, y] = at(n.px, n.pz); if (x * x + y * y < R * R) c.fillRect(x - 1, y - 1, 2, 2); }
  for (const o of others.values()) {
    const [x, y] = at(o.x, o.z);
    if (o.v === 4) continue;
    if (o.v === 3) { c.save(); c.translate(x, y); c.rotate(-o.r); c.fillStyle = '#ffc400'; c.fillRect(-1.3 * k - 1, -6 * k - 1, 2.6 * k + 2, 12 * k + 2); c.restore(); continue; }
    const ark = arkadas?.isFriend(o);
    c.beginPath(); c.arc(x, y, ark ? 4.4 : 3.2, 0, 7); c.fillStyle = FAKULTE_MAP[o.fak]?.renk || '#38e8ff'; c.fill(); c.lineWidth = ark ? 2 : 1.2; c.strokeStyle = ark ? '#3ddc84' : '#120c22'; c.stroke();
  }
  c.rotate(-player.rot + Math.PI); // oyuncu oku
  c.beginPath(); c.moveTo(0, -8); c.lineTo(5.5, 6); c.lineTo(0, 3); c.lineTo(-5.5, 6); c.closePath();
  c.fillStyle = '#ffffff'; c.fill(); c.strokeStyle = '#ff2e88'; c.lineWidth = 1.6; c.stroke();
  c.restore();
  // Neon kenar halkası ve kuzey işareti
  c.save(); c.translate(RADAR, RADAR);
  c.beginPath(); c.arc(0, 0, R + 2.5, 0, 7); c.lineWidth = 5; c.strokeStyle = '#0d0818'; c.stroke();
  const gr = c.createLinearGradient(-R, -R, R, R); gr.addColorStop(0, '#ff2e88'); gr.addColorStop(1, '#38e8ff');
  c.shadowColor = '#ff2e88'; c.shadowBlur = 8;
  c.beginPath(); c.arc(0, 0, R + 2.5, 0, 7); c.lineWidth = 2.5; c.strokeStyle = gr; c.stroke();
  c.shadowBlur = 0;
  const nx = Math.sin(cam.yaw) * R, ny = -Math.cos(cam.yaw) * R;
  c.beginPath(); c.arc(nx, ny, 8, 0, 7); c.fillStyle = '#0d0818'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#ff2e88'; c.stroke();
  c.fillStyle = '#fff'; c.font = 'italic 900 11px "Arial Black", Impact, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('K', nx, ny + 0.5);
  c.restore();
}
function toggleMap() { $('map-panel').hidden = !$('map-panel').hidden; if (!$('map-panel').hidden) clearInput(); $('map-btn').setAttribute('aria-pressed', !$('map-panel').hidden); canvas.focus(); }
$('map-btn').addEventListener('click', toggleMap);
// Radara tıkla → oraya ışınlan (dönüşü ve mobil ölçeğini geri al); tekerlek → yakınlaş/uzaklaş
map.addEventListener('click', (e) => {
  const r = map.getBoundingClientRect(), scale = r.width / (RADAR * 2);
  const px = (e.clientX - r.left - r.width / 2) / scale, py = (e.clientY - r.top - r.height / 2) / scale;
  const R = RADAR - 8; if (px * px + py * py > R * R) return;
  const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), k = R / radarRange;
  teleport(player.x + (px * c + py * s) / k, player.z + (-px * s + py * c) / k);
});
map.addEventListener('wheel', (e) => { e.preventDefault(); radarRange = THREE.MathUtils.clamp(radarRange * Math.exp(e.deltaY * 0.0015), 90, 1100); }, { passive: false });

// ---------- Gezi (ışınlanma) menüsü ----------
function teleport(x, z, yaw = null) {
  clearInput();
  if (player.v >= 3) setMode(0);
  for (let rad = 0; rad < 120; rad += 3) {
    for (let a = 0; a < 16; a++) {
      const px = x + Math.cos((a / 16) * Math.PI * 2 + Math.PI / 2) * rad, pz = z + Math.sin((a / 16) * Math.PI * 2 + Math.PI / 2) * rad;
      if (!world.isBlocked(px, pz, 0.8)) {
        player.x = px; player.z = pz; labelSortT = 0;
        if (player.v === 2) player.fy = world.heightAt(px, pz) + 1.5;
        cam.yaw = yaw !== null ? yaw : (Math.atan2(px - x, pz - z) || 0);
        if (yaw !== null) player.rot = yaw + Math.PI;
        return;
      }
      if (rad === 0) break;
    }
  }
}
const placesList = $('places-list');
const startLi = document.createElement('li'); const startBtn = document.createElement('button'); startBtn.textContent = '★ Başlangıç noktası'; startBtn.onclick = () => { teleport(...data.spawn); togglePlaces(false); }; startLi.appendChild(startBtn); placesList.appendChild(startLi);
for (const p of world.places) {
  const li = document.createElement('li'), b = document.createElement('button');
  b.textContent = p.name; b.onclick = () => { teleport(p.x, p.z, p.yaw ?? null); togglePlaces(false); };
  li.appendChild(b); placesList.appendChild(li);
}
function togglePlaces(force) { const el = $('places'); el.hidden = force === undefined ? !el.hidden : !force; if (!el.hidden) { clearInput(); arkadas?.close(); cuzdan?.close(); } else canvas.focus(); }
$('places-btn').addEventListener('click', () => togglePlaces());
$('places-close').addEventListener('click', () => togglePlaces(false));

// ---------- Karşılama ekranı ----------
const ADJ = ['Meraklı', 'Uykucu', 'Çalışkan', 'Neşeli', 'Sessiz', 'Hızlı', 'Kayıp', 'Aç', 'Gezgin', 'Filozof', 'Dalgın', 'Cesur'];
const NOUN = ['Martı', 'Kedi', 'Mühendis', 'Simit', 'Vapur', 'Yıldız', 'Çaycı', 'Kirpi', 'Baykuş', 'Sincap', 'Kumru', 'Vektör'];
const randName = () => `${ADJ[Math.floor(Math.random() * ADJ.length)]} ${NOUN[Math.floor(Math.random() * NOUN.length)]}`;
const nameInp = $('name');
nameInp.value = store.get('ytu.name', '') || randName();
$('name-dice').addEventListener('click', () => { nameInp.value = randName(); nameInp.focus(); });

myFak = fakulteTemizle(store.get('ytu.fak', VARSAYILAN_FAKULTE), VARSAYILAN_FAKULTE);
const facSel = $('faculty'), facBadge = $('fac-badge');
for (const f of FAKULTELER) {
  const opt = document.createElement('option');
  opt.value = f.id; opt.textContent = f.ad;
  facSel.appendChild(opt);
}
facSel.value = myFak;
function syncFacBadge() {
  myFak = fakulteTemizle(facSel.value, VARSAYILAN_FAKULTE);
  const f = FAKULTE_MAP[myFak];
  facBadge.textContent = f.rozet;
  facBadge.style.background = f.renk;
  facBadge.style.color = f.yazi;
  facSel.style.setProperty('--fac', f.renk);
}
facSel.addEventListener('change', syncFacBadge);
syncFacBadge();

const LABELS = { shirt: 'Üst', pants: 'Alt', skin: 'Ten', hair: 'Saç' };
function renderLookOptions() {
  const host = $('look-options'); host.textContent = '';
  for (const [k, colors] of Object.entries(LOOK_OPTIONS)) {
    const row = document.createElement('div'); row.className = 'look-row';
    const lab = document.createElement('span'); lab.textContent = LABELS[k]; row.appendChild(lab);
    for (const c of colors) {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'swatch'; b.style.background = c;
      b.setAttribute('aria-label', `${LABELS[k]} ${c}`); b.setAttribute('aria-pressed', look[k] === c);
      b.onclick = () => { look = { ...look, [k]: c }; me.setLook(look); renderLookOptions(); };
      row.appendChild(b);
    }
    host.appendChild(row);
  }
}
renderLookOptions();
$('look-dice').addEventListener('click', () => { look = randomLook(); me.setLook(look); renderLookOptions(); });

const giris = createGiris({ $, solo: SOLO, wsUrl: () => net.url() });
let girisSuruyor = false;
$('welcome-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  if (girisSuruyor) return;
  let name;
  if (SOLO) {
    name = nameInp.value.replace(/\s+/g, ' ').trim();
    if (name.length < 2 || name.length > 20) { $('name-error').textContent = 'Takma ad 2–20 karakter olmalı.'; return; }
  } else {
    girisSuruyor = true;
    try { name = await giris.hazirla(); } finally { girisSuruyor = false; }
    if (!name) return;
  }
  myFak = fakulteTemizle(facSel.value, VARSAYILAN_FAKULTE);
  myName = name; store.set('ytu.name', name); store.set('ytu.look', look); store.set('ytu.fak', myFak);
  $('welcome').hidden = true;
  playing = true; cam.auto = false; cam.dist = 9; cam.pitch = 0.3; cam.yaw = 0;
  renderNameBadge(meTag.nm, name, myFak); meTag.tag.hidden = false;
  $('hud').hidden = false; document.body.classList.add('playing');
  if (TOUCH) { openChat(false); updateFlyButtons(player.v); } // telefonda sohbet kapalı başlar; zıplama düğmesi görünür
  if (SOLO) { $('online').dataset.state = 'offline'; $('online-count').textContent = 'Tek kişilik'; sysMsg('Tek kişilik moddasın: kampüsü özgürce gez. Çok oyunculu için sunuculu sürüm gerekir.'); }
  else net.connect(name, look, myFak);
  canvas.focus();
});

// ---------- Döngü ----------
const clock = new THREE.Clock();
let skyTimer = 0, soloTimer = 0, soloZone = { o: null, c: {} };
function updateSoloZone(dt) {
  if (!SOLO || !playing || performance.now() < soloTimer) return;
  soloTimer = performance.now() + 1500;
  const next = hakimiyetHesapla([{ x: player.x, z: player.z, fak: myFak }], soloZone.o);
  const ownerChanged = next.o !== soloZone.o;
  const ka = Object.keys(next.c), kb = Object.keys(soloZone.c);
  if (!ownerChanged && ka.length === kb.length && ka.every((k) => next.c[k] === soloZone.c[k])) return;
  const prev = soloZone.o;
  soloZone = next;
  world.setZone(soloZone);
  if (ownerChanged && soloZone.o) {
    const text = hakimiyetMesaji(soloZone.o, prev);
    if (text) sysMsg(text);
  }
}
// Mesafe ayıklaması: sahnedeki küçük nesne grupları (figürler, kediler, duraklar, araçlar, sahne donatısı…)
// kameradan UZAK m'den uzaksa katman 1'e alınır: kamera da gölge de çizmez. `visible`e dokunmaz (modüllerin kendi
// görünürlük kararlarıyla çakışmasın). Büyük gruplar (dünya, saha kümeleri) ve userData.hepGorunur olanlar hariç.
const UZAK = 300, ayikla = new WeakMap(), _kutu = new THREE.Box3(), _kure = new THREE.Sphere();
let ayiklaT = 0;
function uzaktakileriGizle(dt) {
  if ((ayiklaT -= dt) > 0) return;
  ayiklaT = 0.5;
  for (const o of scene.children) {
    if (o.isLight || o.userData.hepGorunur) continue;
    let c = ayikla.get(o);
    if (!c || (c.yas -= 1) <= 0) { // yarıçapı ara sıra yeniden ölç (gruba parça eklenebilir)
      _kutu.setFromObject(o);
      if (_kutu.isEmpty()) { ayikla.set(o, { atla: true, yas: 20 }); continue; }
      _kutu.getBoundingSphere(_kure);
      c = { atla: _kure.radius > 60, r: _kure.radius, ox: _kure.center.x - o.position.x, oz: _kure.center.z - o.position.z, uzak: c?.uzak || false, yas: 20 };
      ayikla.set(o, c);
    }
    if (c.atla) continue;
    const dx = o.position.x + c.ox - camera.position.x, dz = o.position.z + c.oz - camera.position.z;
    const uzak = Math.hypot(dx, dz) - c.r > UZAK;
    if (uzak !== c.uzak) { c.uzak = uzak; o.traverse((m) => m.layers.set(uzak ? 1 : 0)); }
  }
}
// Uyarlanır çözünürlük: 2 sn'lik ortalama kare süresi uzunsa piksel oranını düşür, uzun süre rahatsa geri çıkar
let olcT = 0, olcN = 0, rahat = 0;
let grafik = 'orta', fpsSinir = 60, sonKare = 0;
function olcekAyarla(ham) {
  if (ham > 0.25 || grafik !== 'orta') return; // sekme arka plandaydı / kalite elle seçildi
  olcT += ham; olcN++;
  if (olcT < 2) return;
  const ort = (olcT / olcN) * 1000; olcT = 0; olcN = 0;
  let yeni = pr;
  if (ort > 26) { yeni = Math.max(PR_ALT, pr - 0.25); rahat = 0; } // ~38 fps altı
  else if (ort < 18.5 && pr < PR_UST && ++rahat >= 3) { yeni = Math.min(PR_UST, pr + 0.25); rahat = 0; }
  else if (ort >= 18.5) rahat = 0;
  if (yeni !== pr) { pr = yeni; renderer.setPixelRatio(pr); resize(); }
}
function frame() {
  if (fpsSinir && performance.now() - sonKare < 1000 / fpsSinir - 2) { requestAnimationFrame(frame); return; } // kare hızı sınırı
  sonKare = performance.now();
  const ham = clock.getDelta(), dt = Math.min(ham, 0.1), now = performance.now();
  olcekAyarla(ham);
  updatePlayer(dt);
  kutuphane.update(dt);
  updateNpcs(dt);
  ring.update(dt);
  ruzgar.update(dt);
  updateOthers(dt);
  emote.update(); top.update(dt); yildiz.update(dt, playing); sahne.update();
  updateCamera(dt);
  if ((skyTimer -= dt) <= 0) { updateSky(player); skyTimer = 0.25; }
  updateSoloZone(dt);
  world.update(clock.elapsedTime);
  uzaktakileriGizle(dt);
  renderer.render(scene, camera);
  updateLabels(now, dt);
  drawMap();
  if (playing) { sendState(now); updateHud(); }
  updatePrompt();
  requestAnimationFrame(frame);
}
// ---------- Menü (☰ / Esc) ----------
function fotoModu(v = !document.body.classList.contains('foto')) {
  document.body.classList.toggle('foto', v);
  if (v) sysMsg('📷 Fotoğraf modu: arayüz gizlendi · O ya da Esc ile çık');
}
// Menüdeki büyük harita: radar altlığını tüm kampüs sığacak şekilde çizer
const menuHarita = (() => {
  let tuval = null, ctx = null, secili = null, zaman = 0, olcek = 1, ox = 0, oy = 0;
  const cizim = () => {
    if (!tuval) return;
    const w = tuval.clientWidth, h = tuval.clientHeight, dpr = Math.min(2, devicePixelRatio);
    if (tuval.width !== Math.round(w * dpr)) { tuval.width = Math.round(w * dpr); tuval.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    olcek = Math.min(w / mapBase.width, h / mapBase.height); ox = (w - mapBase.width * olcek) / 2; oy = (h - mapBase.height * olcek) / 2;
    ctx.fillStyle = '#0d1a38'; ctx.fillRect(0, 0, w, h);
    ctx.drawImage(mapBase, ox, oy, mapBase.width * olcek, mapBase.height * olcek);
    const px = (x) => ox + mx(x) * olcek, pz = (z) => oy + mz(z) * olcek;
    ctx.fillStyle = '#4fc3ff'; for (const d of data.duraklar || []) ctx.fillRect(px(d.x) - 3, pz(d.z) - 3, 6, 6);
    ctx.fillStyle = '#ffb347'; for (const o of others.values()) { ctx.beginPath(); ctx.arc(px(o.x), pz(o.z), 3.2, 0, 7); ctx.fill(); }
    if (secili) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px(secili.x), pz(secili.z), 8, 0, 7); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px(secili.x), pz(secili.z), 3, 0, 7); ctx.fill(); }
    ctx.save(); ctx.translate(px(player.x), pz(player.z)); ctx.rotate(Math.PI - player.rot); // haritada kuzey yukarıda; z güneye artar
    ctx.fillStyle = '#f2b632'; ctx.strokeStyle = '#0d1a38'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  };
  return {
    bagla(c, onTik) {
      tuval = c; ctx = c.getContext('2d');
      const konum = (e) => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left - ox) / olcek / BASE_PPM + box.minX, (e.clientY - r.top - oy) / olcek / BASE_PPM + box.minZ]; };
      c.addEventListener('click', (e) => onTik(...konum(e), false));
      c.addEventListener('dblclick', (e) => onTik(...konum(e), true));
      cizim();
    },
    ciz(s) { secili = s; cizim(); },
    ac(v) { clearInterval(zaman); if (v) zaman = setInterval(cizim, 500); else tuval = null; },
    uzaklik: (p) => (playing ? Math.hypot(p.x - player.x, p.z - player.z) : null),
  };
})();
const menu = createMenu({
  $, solo: SOLO, places: world.places, duraklar: data.duraklar || [], spawn: data.spawn, teleport,
  harita: menuHarita,
  ayarUygula(a) {
    gorselSaat = Number.isNaN(fixedHour) ? ({ sabah: 8.2, ogle: 13, aksam: 18.6, gece: 22.5 }[a.saat] ?? null) : null; skyTimer = 0; // ?saat= her zaman önce gelir
    fpsSinir = [30, 60].includes(a.fps) ? a.fps : 0;
    if (a.grafik !== grafik) {
      grafik = a.grafik;
      if (grafik === 'dusuk') { pr = PR_ALT; sun.castShadow = false; }
      else if (grafik === 'yuksek') { pr = PR_UST; sun.castShadow = true; }
      else sun.castShadow = true;
      renderer.setPixelRatio(pr); resize();
    }
  },
  kamera(id) {
    turBitir(); cam.auto = false;
    if (id === 'kus') { cam.dist = 230; cam.pitch = 1.25; }
    else if (id === 'tur') { tur.aktif = true; tur.t = 0; tur.i = Math.floor(Math.random() * world.places.length); document.body.classList.add('tur'); }
    else { cam.dist = CAM_DIST[player.v]; cam.pitch = 0.35; }
  },
  foto: () => fotoModu(true),
  fm: sahne.fm,
  hesap: {
    bilgi: () => ({ ad: myName, onay: Boolean(cuzdan?.onayli()), kk: cuzdan?.bakiye() ?? 0 }),
    cuzdan: () => cuzdan?.toggle(),
    arkadas: () => arkadas?.toggle(),
    cikis: () => { giris.cikisYap(); location.reload(); },
  },
  kapat: () => canvas.focus(),
});
updateSky(player);
$('loading').remove();
frame();
