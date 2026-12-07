// Kütüphane "Yer Kapma & Pomodoro": banklar, oturma, 25+5 dk sayaç ve "4.00 Ortalama" tacı.
// Çok oyunculuda yerleri ve tamamlanan Pomodoro'ları sunucu tutar; tek kişilikte tarayıcı.
import * as THREE from 'three';
import { statikBirlestir } from './birlestir.js';
import { KUTUPHANELER, KOLTUKLAR, OTUR_YAKIN, POMO_MS, MOLA_MS, pomodoroDurum, sure } from './kutuphane-ortak.js';

const OTURMA = ['seat', [0, 0, -0.53]]; // bank oturağı 0,45 m (otobüs koltuğu 0,98 m)
const SOLO_KEY = 'ytu.pomo';

function alan(k, heightAt) {
  const g = new THREE.Group(); g.position.set(k.x, heightAt(k.x, k.z), k.z); g.rotation.y = k.r;
  const ahsap = new THREE.MeshLambertMaterial({ color: 0x8a5a33 }), metal = new THREE.MeshLambertMaterial({ color: 0x3a4250 });
  const masaM = new THREE.MeshLambertMaterial({ color: 0xd9c7a3 });
  const kutu = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
  for (const bx of [-4.5, -1.5, 1.5, 4.5]) {
    kutu(2.1, 0.07, 0.48, ahsap, bx, 0.45, 0); kutu(2.1, 0.45, 0.06, ahsap, bx, 0.75, -0.26);
    for (const lx of [-0.9, 0.9]) kutu(0.06, 0.45, 0.42, metal, bx + lx, 0.22, 0);
  }
  // Çalışma masaları, kitaplar ve masa lambaları
  const kitapR = [0xb23a3a, 0x2f6fd6, 0x2a9d4b, 0xf2b632, 0x8e44ad];
  for (const mx of [-3, 3]) {
    kutu(5.6, 0.07, 0.9, masaM, mx, 0.74, 0.95);
    for (const lx of [-2.5, 2.5]) kutu(0.07, 0.72, 0.07, metal, mx + lx, 0.36, 0.95);
    for (let i = 0; i < 3; i++) kutu(0.32, 0.06, 0.24, new THREE.MeshLambertMaterial({ color: kitapR[(i + (mx > 0 ? 2 : 0)) % 5] }), mx - 1.6 + i * 0.05, 0.81 + i * 0.06, 0.95);
    kutu(0.05, 0.4, 0.05, metal, mx + 1.7, 0.97, 1.2);
    const lamba = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.16, 12), new THREE.MeshBasicMaterial({ color: 0xffe9a8 })); lamba.position.set(mx + 1.7, 1.2, 1.15); g.add(lamba);
  }
  return statikBirlestir(g); // hareketsiz: aynı malzemeli parçalar tek ağ
}

export function createKutuphane({ scene, world, player, avatar, meTag, others, myId, solo, send, sysMsg }) {
  for (const k of KUTUPHANELER) {
    scene.add(alan(k, world.heightAt));
    const y0 = world.heightAt(k.x, k.z);
    // Çalışma masaları için çarpışma (banklara oturulabilsin diye yalnızca masalar engellenir)
    const mx = k.x + 0.95 * Math.sin(k.r), mz = k.z + 0.95 * Math.cos(k.r);
    world.addBoxCollider?.(mx, mz, 5.9, 0.5, k.r, y0 + 1.4);
    // Gezi menüsü noktası bankların hemen arkası (bankın içine doğmasın)
    const tx = k.x - 1.8 * Math.sin(k.r), tz = k.z - 1.8 * Math.cos(k.r);
    world.labels.push({ name: `📚 ${k.ad} çalışma alanı`, x: k.x, z: k.z, y: y0 + 3 });
    world.places.push({ name: `📚 ${k.ad} çalışma alanı`, x: tx, z: tz });
  }
  world.places.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  const st = document.createElement('style');
  st.textContent = `.pomo-panel{position:fixed;left:50%;top:96px;transform:translateX(-50%);z-index:15;display:flex;align-items:center;gap:12px;background:rgba(15,28,61,.92);border:2px solid #f2b632;border-radius:16px;padding:8px 16px;font-weight:800}
.pomo-panel b{font-size:30px;font-variant-numeric:tabular-nums}.pomo-panel small{font-size:12px;font-weight:600;opacity:.85;display:block}
.pomo-panel[data-mola="1"]{border-color:#7fd18b}
.pomo-etiket,.tac{font-size:11px;font-weight:700;border-radius:99px;padding:1px 7px;background:rgba(15,28,61,.85)}
.tac{background:#f2b632;color:#111}
@media (max-width:1100px){.pomo-panel{top:208px}}
@media (max-width:640px){.pomo-panel{top:164px;max-width:calc(100vw - 128px);padding:6px 10px}.pomo-panel b{font-size:20px}}
@media (pointer:coarse) and (max-height:500px){.pomo-panel{top:132px}}`;
  document.head.appendChild(st);
  const panel = document.createElement('div'); panel.className = 'pomo-panel'; panel.hidden = true;
  const saat = document.createElement('b'), bilgi = document.createElement('div'); panel.append(saat, bilgi); (document.getElementById('hud') || document.body).appendChild(panel);

  let pomoMs = POMO_MS, molaMs = MOLA_MS;
  const doluluk = new Map(); // koltuk -> { id, t0 }
  let benim = null; // { s, t0 } (sunucu saati)
  let benimPomo = solo ? (+localStorage.getItem(SOLO_KEY) || 0) : 0, soloN = 0, sonEvre = null;
  const simdi = () => (solo ? Date.now() : Date.now() + saatFarki);
  let saatFarki = 0;

  function etiket(tag, cls) { let e = tag.querySelector('.' + cls); if (!e) { e = document.createElement('span'); e.className = cls; tag.appendChild(e); } return e; }
  function tac(tag, n) { if (!n) { tag.querySelector('.tac')?.remove(); return; } etiket(tag, 'tac').textContent = `👑 4.00 Ortalama${n > 1 ? ` ×${n}` : ''}`; }
  function birak(s) {
    const d = doluluk.get(s); if (!d) return; doluluk.delete(s);
    const o = others.get(d.id); if (o) { o.a.setPose('stand'); o.tag.querySelector('.pomo-etiket')?.remove(); }
  }
  function kap(s, id, t0) {
    birak(s); for (const [k, d] of doluluk) if (d.id === id) birak(k);
    doluluk.set(s, { id, t0 });
    const o = others.get(id); if (o) o.a.setPose(...OTURMA);
  }
  function otur(k, t0) {
    benim = { s: k.id, t0 }; soloN = 0; sonEvre = null;
    player.x = k.x; player.z = k.z; player.rot = k.r; avatar.setPose(...OTURMA);
    sysMsg(`📚 Oturdun. 25 dakikalık Pomodoro başladı; bitince 5 dk mola. Kesintisiz bitirene "👑 4.00 Ortalama" tacı! (E veya hareket: kalk)`);
  }
  function kalkYerel() { if (!benim) return; benim = null; sonPanelKey = ''; avatar.setPose('stand'); meTag.tag.querySelector('.pomo-etiket')?.remove(); panel.hidden = true; document.title = baslik; }
  const baslik = document.title;
  let bipCtx = null;
  function bip() { try { bipCtx ||= new AudioContext(); if (bipCtx.state === 'suspended') bipCtx.resume(); const o = bipCtx.createOscillator(), g = bipCtx.createGain(); o.frequency.value = 880; g.gain.value = 0.08; o.connect(g).connect(bipCtx.destination); o.start(); o.stop(bipCtx.currentTime + 0.35); } catch { /* ses yok */ } }

  if (solo) tac(meTag.tag, benimPomo);
  let sonPanelKey = '';
  const sonEtiket = new Map();

  return {
    reset() { for (const s of [...doluluk.keys()]) birak(s); sonEtiket.clear(); kalkYerel(); },
    welcome(m) {
      if (m.pomoMs > 0) pomoMs = m.pomoMs; if (m.molaMs > 0) molaMs = m.molaMs;
      if (typeof m.now === 'number') saatFarki = m.now - Date.now();
      for (const p of m.players || []) { if (p.otur) kap(p.otur.s, p.id, p.otur.t0); const o = others.get(p.id); if (o) tac(o.tag, p.pomo); }
    },
    onKoltuk(m) {
      if (!m.id) { if (benim && benim.s === m.s) kalkYerel(); birak(m.s); return; }
      if (m.id === myId()) { otur(KOLTUKLAR[m.s], m.t0); return; }
      kap(m.s, m.id, m.t0);
    },
    onPomo(m) {
      if (m.id === myId()) { benimPomo = m.n; tac(meTag.tag, m.n); }
      else { const o = others.get(m.id); if (o) { tac(o.tag, m.n); sysMsg(`👑 ${o.name} bir Pomodoro'yu kesintisiz bitirdi: 4.00 Ortalama!`); } }
    },
    onLeave(id) { for (const [k, d] of doluluk) if (d.id === id) doluluk.delete(k); },
    oturuyor: () => !!benim,
    // E istemi: yakındaki boş koltuk / kalk
    istem() {
      if (benim) return { text: '📚 Çalışıyorsun · E: kalk', act: () => (solo ? kalkYerel() : send({ t: 'kalk' })) };
      let best = null, bd = OTUR_YAKIN;
      for (const k of KOLTUKLAR) { const d = Math.hypot(k.x - player.x, k.z - player.z); if (d < bd && !doluluk.has(k.id)) { bd = d; best = k; } }
      if (best) return { text: '📚 E: otur ve 25 dk Pomodoro başlat', act: () => (solo ? otur(best, Date.now()) : send({ t: 'otur', s: best.id })) };
      if (KOLTUKLAR.some((k) => Math.hypot(k.x - player.x, k.z - player.z) < OTUR_YAKIN)) return { text: '📚 Bu yerler dolu, başka bank bul', act: null };
      return null;
    },
    update() {
      const now = simdi();
      // Oturanların etiketlerinde kalan süre (yalnızca saniye değişince DOM güncelle)
      for (const [, d] of doluluk) {
        const o = others.get(d.id); if (!o) continue;
        const p = pomodoroDurum(now - d.t0, pomoMs, molaMs);
        const yazi = `${p.odak ? '📚' : '☕'} ${sure(p.kalan)}`;
        if (sonEtiket.get(d.id) !== yazi) { sonEtiket.set(d.id, yazi); etiket(o.tag, 'pomo-etiket').textContent = yazi; }
      }
      if (!benim) return;
      const k = KOLTUKLAR[benim.s];
      // Hareket etmeye çalışırsa kalkar; yoksa bankta sabit kalır
      if (Math.hypot(player.x - k.x, player.z - k.z) > 0.15 || player.v !== 0) { if (solo) kalkYerel(); else { send({ t: 'kalk' }); kalkYerel(); } return; }
      player.x = k.x; player.z = k.z; player.rot = k.r; avatar.group.position.x = k.x; avatar.group.position.z = k.z; avatar.group.rotation.y = k.r;
      const p = pomodoroDurum(now - benim.t0, pomoMs, molaMs);
      const sureStr = sure(p.kalan), key = `${p.odak}|${sureStr}|${benimPomo}`;
      if (key !== sonPanelKey) {
        sonPanelKey = key;
        panel.hidden = false; panel.dataset.mola = p.odak ? '' : '1';
        saat.textContent = `${p.odak ? '📚' : '☕'} ${sureStr}`;
        bilgi.innerHTML = `${p.odak ? 'Odak' : 'Mola'} · tamamlanan: ${benimPomo}<small>E veya hareket: kalk · sekme arka planda da sayar</small>`;
        etiket(meTag.tag, 'pomo-etiket').textContent = `${p.odak ? '📚' : '☕'} ${sureStr}`;
        document.title = `${p.odak ? '📚' : '☕'} ${sureStr} · ${baslik}`;
      }
      if (sonEvre !== null && sonEvre !== p.odak) { bip(); sysMsg(p.odak ? '📚 Mola bitti, yeni Pomodoro başladı.' : '☕ Pomodoro bitti! 5 dakika mola.'); }
      sonEvre = p.odak;
      if (solo && p.tamam > soloN) { benimPomo += p.tamam - soloN; soloN = p.tamam; localStorage.setItem(SOLO_KEY, benimPomo); tac(meTag.tag, benimPomo); sysMsg('👑 Pomodoro tamam: 4.00 Ortalama tacı senin!'); }
    },
  };
}
