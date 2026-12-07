// Ring kültürü: durak tabelaları, Usta Kaptan puanı, 08:30 kalabalığı (ayakta / kapıdan sarkan / tavandaki yolcular)
// ve yolcu tepkileri ("İnecek var!", "Kaptan orta kapı!"; şoförün kornası).
import * as THREE from 'three';
import { statikBirlestir } from './birlestir.js';
import { BUS_SEATS, BUS_FLOOR } from './vehicles.js';
import { DUR_HIZ, YOLCU_YAKIN, TEPKILER, TEPKI_ARALIK, yakinDurak, kaptanRutbe } from './ring-ortak.js';

// Koltuklar dolunca: koridorda ayakta, sonra kapıdan sarkan, sonra tavanda oturan yolcular
const YERLER = [
  ...BUS_SEATS.map(([x, z]) => ({ poz: 'seat', off: [x, z] })),
  ...[4.3, 3.6, 2.9, 2.2, 1.5, 0.8, 0.1, -0.6, -1.3, -2.0, -2.7, -3.4, -4.1, -4.7].map((z, i) => ({ poz: 'stand', off: [i % 2 ? 0.22 : -0.28, z, BUS_FLOOR], ayakta: true })),
  { poz: 'stand', off: [-1.5, 0.35, BUS_FLOOR], sarkan: true },
  { poz: 'stand', off: [-1.5, -4.85, BUS_FLOOR], sarkan: true },
  ...[3.5, 2.2, 0.9, -0.4, -1.7, -3.0, -4.3].flatMap((z) => [{ poz: 'sit', off: [0.55, z, 3.2], tavan: true }, { poz: 'sit', off: [-0.55, z, 3.2], tavan: true }]),
];

function tabela(d, heightAt) {
  const g = new THREE.Group(); g.position.set(d.x, heightAt(d.x, d.z), d.z); g.rotation.y = d.r || 0;
  const metal = new THREE.MeshLambertMaterial({ color: 0x39414d }), cam = new THREE.MeshLambertMaterial({ color: 0x9cc3d8, transparent: true, opacity: 0.45 });
  const kutu = (w, h, dd, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), m); b.position.set(x, y, z); b.castShadow = true; g.add(b); return b; };
  kutu(0.12, 3.4, 0.12, metal, 1.9, 1.7, 0); // direk
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 256;
  const c = cv.getContext('2d');
  c.fillStyle = '#f2b632'; c.fillRect(0, 0, 512, 256); c.fillStyle = '#0f1c3d'; c.fillRect(10, 10, 492, 236);
  c.fillStyle = '#f2b632'; c.font = 'bold 54px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('🚏 RİNG', 256, 92);
  c.fillStyle = '#fff'; c.font = 'bold 50px system-ui, sans-serif'; c.fillText(d.ad, 256, 168);
  c.fillStyle = '#9fb0d0'; c.font = '24px system-ui, sans-serif'; c.fillText('41AT · Davutpaşa ring hattı', 256, 220);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const lev = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.06), [metal, metal, metal, metal, new THREE.MeshBasicMaterial({ map: tex }), new THREE.MeshBasicMaterial({ map: tex })]);
  lev.position.set(1.9, 3.2, 0); g.add(lev);
  // Bekleme yeri: çatı, arka cam, bank
  kutu(3.2, 0.08, 1.5, metal, 0, 2.5, -0.3);
  for (const x of [-1.5, 1.5]) kutu(0.08, 2.5, 0.08, metal, x, 1.25, -0.95);
  kutu(3.0, 2.0, 0.04, cam, 0, 1.25, -1.0);
  kutu(2.4, 0.08, 0.45, new THREE.MeshLambertMaterial({ color: 0x8a5a33 }), 0, 0.5, -0.7);
  return statikBirlestir(g); // hareketsiz: aynı malzemeli parçalar tek ağ
}

export function createRing({ scene, world, data, others, meEnt, meTag, player, myId, playing, solo, send, sysMsg, $ }) {
  const duraklar = data.duraklar || [];
  for (const d of duraklar) {
    scene.add(tabela(d, world.heightAt));
    const lbl = { name: `🚏 ${d.ad} durağı`, x: d.x, z: d.z, y: world.heightAt(d.x, d.z) + 4.6 };
    world.labels.push(lbl); world.places.push(lbl);
  }
  world.places.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  // Stil (ayrı dosyaya dokunmadan)
  const st = document.createElement('style');
  st.textContent = `.tepki{position:fixed;right:12px;bottom:234px;z-index:16;display:flex;flex-direction:column;gap:8px}
.tepki button{background:rgba(15,28,61,.9);border:1px solid var(--gold);border-radius:99px;padding:9px 14px;font-size:14px;font-weight:600;color:#fff}
.tepki kbd{margin-left:6px;opacity:.7}
.kaptan-rozet{font-size:11px;font-weight:700;background:#f2b632;color:#111;border-radius:99px;padding:1px 7px}
.ring-toast{position:fixed;left:50%;top:84px;transform:translateX(-50%);z-index:30;background:rgba(15,28,61,.95);border:2px solid var(--gold);border-radius:14px;padding:12px 20px;font-size:20px;font-weight:800;pointer-events:none;animation:ringpop .25s ease-out}
@keyframes ringpop{from{transform:translateX(-50%) scale(.7);opacity:0}}
@media (max-width:640px),(pointer:coarse){.tepki{bottom:auto;top:124px;right:8px}.tepki kbd{display:none}}`;
  document.head.appendChild(st);

  // Yolcu / şoför tepki düğmeleri
  const panel = document.createElement('div'); panel.className = 'tepki'; panel.hidden = true; (document.getElementById('hud') || document.body).appendChild(panel);
  const dugme = (k, tus) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = `${TEPKILER[k]}<kbd>${tus}</kbd>`; b.addEventListener('click', () => tepki(k)); panel.appendChild(b); return b; };
  const yolcuDugmeleri = [dugme(0, 'Z'), dugme(1, 'X')], korna = dugme(2, 'H');
  let sonTepki = 0;
  function tepki(k) {
    const v = player.v; if (!(k < 2 ? v === 4 : v === 3)) return;
    const now = performance.now(); if (now - sonTepki < TEPKI_ARALIK) return; sonTepki = now;
    if (solo || !myId()) onTepki({ id: myId() ?? 0, k, ben: true }); else send({ t: 'tepki', k });
  }
  addEventListener('keydown', (e) => {
    if (!playing() || e.ctrlKey || e.metaKey || e.altKey || (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) return;
    if (e.code === 'KeyZ') tepki(0); else if (e.code === 'KeyX') tepki(1); else if (e.code === 'KeyH') tepki(2);
  });

  let toastEl = null, toastT = 0;
  function toast(text) {
    toastEl?.remove(); toastEl = document.createElement('div'); toastEl.className = 'ring-toast'; toastEl.textContent = text; document.body.appendChild(toastEl);
    clearTimeout(toastT); toastT = setTimeout(() => { toastEl?.remove(); toastEl = null; }, 2600);
  }
  function ent(id) { return id === myId() || id === 0 ? { ...meTag, ben: true, x: player.x, z: player.z, name: 'Sen' } : others.get(id); }
  function onTepki(m) {
    const e = ent(m.id); if (!e || !TEPKILER[m.k]) return;
    e.bubble.textContent = TEPKILER[m.k]; e.bubble.hidden = false;
    if (e.ben) meTag.bubbleUntil = performance.now() + 4000; else e.bubbleUntil = performance.now() + 4000;
    // Şoförsen yolcunun sesi ekranına düşsün; yolcuysan kornayı duy
    if (!e.ben && ((player.v === 3 && m.k < 2) || (player.v === 4 && m.k === 2)) && Math.hypot(e.x - player.x, e.z - player.z) < 15) toast(`${m.k === 2 ? '📯' : '🙋'} ${e.name}: ${TEPKILER[m.k]}`);
  }

  // Kaptan puanı: isim etiketindeki rozet
  function rozet(tag, p) {
    let r = tag.querySelector('.kaptan-rozet');
    if (!p) { r?.remove(); return; }
    if (!r) { r = document.createElement('span'); r.className = 'kaptan-rozet'; tag.appendChild(r); }
    r.textContent = `🧑‍✈️ ${kaptanRutbe(p)} · ${p}`;
  }
  function setPuan(o, p) { o.puan = p | 0; rozet(o.tag, o.puan); }
  let benimPuan = 0;
  function onKaptan(m) {
    if (m.id === myId()) {
      benimPuan = m.puan; rozet(meTag.tag, m.puan);
      sysMsg(`🧑‍✈️ +1 kaptan puanı: ${m.yolcu} ${m.tur === 'bin' ? 'bindi' : 'indi'} (${m.durak} durağı). Toplam ${m.puan} · ${kaptanRutbe(m.puan)}`);
    } else { const o = others.get(m.id); if (o) setPuan(o, m.puan); }
  }

  // 08:30 kaosu: her otobüsün yolcularını kimlik sırasına göre koltuk/ayakta/kapı/tavan yerlerine dağıt (herkeste aynı)
  let t = 0;
  function yerlestir() {
    const soforler = [...others.values()].filter((o) => o.v === 3).map((o) => ({ id: o.id, x: o.x, z: o.z }));
    if (player.v === 3) soforler.push({ id: myId() ?? 0, x: player.x, z: player.z });
    const yolcular = [...others.values()].filter((o) => o.v === 4).map((o) => ({ id: o.id, e: o, x: o.x, z: o.z }));
    if (player.v === 4) yolcular.push({ id: myId() ?? 0, e: meEnt, x: player.x, z: player.z });
    for (const s of soforler) {
      const benim = yolcular.filter((y) => Math.hypot(y.x - s.x, y.z - s.z) < YOLCU_YAKIN).sort((a, b) => a.id - b.id);
      benim.forEach((y, i) => {
        const yer = YERLER[Math.min(i, YERLER.length - 1)], key = `${y.e.v}|${i}`;
        if (y.e._yer === key) return;
        y.e._yer = key; y.e.a.setPose(yer.poz, yer.off);
      });
    }
    for (const o of [...others.values(), meEnt]) if (o.v !== 4 && o._yer) { o._yer = null; o.a.group.rotation.z = 0; }
    // Kalabalık durumunu yolcuya söyle
    if (player.v === 4 && meEnt._yer) {
      const i = +meEnt._yer.split('|')[1], yer = YERLER[Math.min(i, YERLER.length - 1)];
      durum = yer.tavan ? '😱 Yer kalmadı, tavandasın! Sıkı tutun' : yer.sarkan ? '😬 Kapıdan sarkıyorsun!' : yer.ayakta ? '🧍 Koltuk yok, ayaktasın (08:30 kalabalığı)' : '';
    } else durum = '';
  }
  let durum = '';

  return {
    update(dt) {
      if ((t -= dt) <= 0) { t = 0.3; yerlestir(); }
      panel.hidden = !(playing() && (player.v === 4 || player.v === 3));
      for (const b of yolcuDugmeleri) b.hidden = player.v !== 4;
      korna.hidden = player.v !== 3;
      // Tavandakiler otobüs giderken biraz sallansın
      for (const o of [...others.values(), meEnt]) if (o._yer && o.v === 4) { const i = +o._yer.split('|')[1]; if (YERLER[Math.min(i, YERLER.length - 1)].tavan) o.a.group.rotation.z = Math.sin(performance.now() / 180 + i) * 0.06; }
    },
    durakta() { return player.v === 3 && player.speed < DUR_HIZ ? yakinDurak(duraklar, player.x, player.z) : null; },
    yakinDurak: () => yakinDurak(duraklar, player.x, player.z),
    durum: () => durum,
    puan: () => benimPuan,
    onTepki, onKaptan, setPuan,
  };
}
