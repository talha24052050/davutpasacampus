// Kampüs emote'ları: Z çimlere yayıl, X çay iç, C halay, V "vizeden çıktım" (yere kapan).
// Yürürken (v=0) kullanılır; hareket edince biter. Çok oyunculuda sunucu herkese yayar.
import { EMOTELER, EMOTE_ARALIK } from './emote-ortak.js';

export function createEmote({ player, avatar, meTag, others, myId, playing, solo, send, sahip = () => true, engel }) {
  const st = document.createElement('style');
  st.textContent = `.emote-bar{position:fixed;right:12px;bottom:234px;z-index:16;display:flex;flex-direction:column;gap:6px}
.emote-bar button{background:rgba(15,28,61,.88);border:1px solid rgba(255,255,255,.25);border-radius:99px;padding:6px 12px;font-size:13px;font-weight:600;color:#fff;text-align:left}
.emote-bar button[data-on="1"]{border-color:var(--gold);background:rgba(242,182,50,.3)}
.emote-bar kbd{margin-left:6px;opacity:.7}
@media (max-width:640px),(pointer:coarse){.emote-bar{bottom:auto;top:124px;right:8px}.emote-bar kbd,.emote-bar span{display:none}.emote-bar button{font-size:18px;padding:5px 9px}}
@media (pointer:coarse) and (max-height:500px){.emote-bar{flex-direction:row;top:92px;right:8px}}`;
  document.head.appendChild(st);
  const bar = document.createElement('div'); bar.className = 'emote-bar'; bar.hidden = true; (document.getElementById('hud') || document.body).appendChild(bar);
  const dugmeler = EMOTELER.map((e, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.title = e.ad; b.setAttribute('aria-pressed', 'false');
    b.innerHTML = `${e.simge}<span> ${e.ad}</span><kbd>${e.tus}</kbd>`;
    b.addEventListener('click', () => { yap(i); b.blur(); });
    bar.appendChild(b); return b;
  });

  let benim = -1, son = 0;
  function balon(ent, text, ben) {
    ent.bubble.textContent = text; ent.bubble.hidden = false;
    (ben ? meTag : ent).bubbleUntil = performance.now() + 3500;
  }
  function uygula(e, i) { e.a.setEmote(i >= 0 ? EMOTELER[i].id : null); }
  function ayarla(i) {
    benim = i; avatar.setEmote(i >= 0 ? EMOTELER[i].id : null);
    dugmeler.forEach((b, k) => { b.dataset.on = k === i ? '1' : ''; b.setAttribute('aria-pressed', String(k === i)); });
    if (i >= 0) balon(meTag, EMOTELER[i].balon, true);
  }
  const acik = (i) => !EMOTELER[i].kilit || sahip(EMOTELER[i].kilit); // dükkân emote'ları alınınca açılır
  function yap(i) {
    if (!playing() || player.v !== 0 || engel() || !acik(i)) return;
    const now = performance.now(); if (now - son < EMOTE_ARALIK) return; son = now;
    const yeni = benim === i ? -1 : i; // aynı tuş: bitir
    ayarla(yeni);
    if (!solo && myId()) send({ t: 'emote', e: yeni });
  }
  addEventListener('keydown', (e) => {
    if (!playing() || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) return;
    const i = EMOTELER.findIndex((m) => `Key${m.tus}` === e.code);
    if (i >= 0 && player.v === 0) yap(i);
  });

  return {
    // Hareket edince / araca binince emote biter
    update() {
      bar.hidden = !(playing() && player.v === 0 && !engel());
      if (!bar.hidden) dugmeler.forEach((b, i) => { const h = !acik(i); if (b.hidden !== h) b.hidden = h; });
      if (benim >= 0 && (player.v !== 0 || player.speed > 0.2 || player.jy > 0 || engel())) {
        ayarla(-1);
        if (!solo && myId()) send({ t: 'emote', e: -1 });
      }
      for (const o of others.values()) if (o.a.emote && (o.m > 0.2 || o.v !== 0)) o.a.setEmote(null);
    },
    onEmote(m) {
      if (m.id === myId()) return;
      const o = others.get(m.id); if (!o) return;
      uygula(o, m.e);
      if (m.e >= 0) balon(o, EMOTELER[m.e].balon, false);
    },
    welcome(players) { for (const p of players) if (p.emote >= 0) { const o = others.get(p.id); if (o) uygula(o, p.emote); } },
  };
}
