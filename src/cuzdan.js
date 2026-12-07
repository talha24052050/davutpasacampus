// Cüzdan (Kampüs Kuruşu): üst çubukta bakiye, "+10 KK" bildirimleri, cüzdan/dükkân paneli, davet linki.
// Bakiye sunucudan gelir ({ t: 'kk' }); bu modül yalnızca gösterir ve istek gönderir. Tek kişilik oyunda gizlidir.
import { ARAC, DUKKAN, AKS_YUVA, ODUL, GIRIS_MAX, TAVAN, DM_ESIK, DM_UCRET, YEMEK_UCRET, MAMA_UCRET, SOFOR_PAY, DOGRULAMA_ODUL, DAVET_ODUL, kk } from './ekonomi-ortak.js';

export function createCuzdan({ solo, send, sysMsg, onAks, onOpen, onClose, onTik, $ }) {
  let d = null, davetKod = '', acik = false;
  const btn = $('kk-btn'), deger = $('kk-deger'), panel = $('cuzdan'), govde = $('cuzdan-body');
  btn.hidden = true;

  const sure = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
  function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }

  // Bakiye değişince kısa "+10 KK" baloncuğu
  function ucan(n) {
    if (!n) return;
    const t = el('span', 'kk-ucan' + (n < 0 ? ' eksi' : ''), (n > 0 ? '+' : '') + kk(n));
    btn.appendChild(t); setTimeout(() => t.remove(), 1800);
  }

  function ciz() {
    if (!d || !acik) return;
    govde.replaceChildren();
    // Özet
    const ozet = el('div', 'kk-ozet');
    const satir = (ad, v, ipucu) => { const r = el('div', 'kk-satir'); r.append(el('span', '', ad), el('b', '', v)); if (ipucu) r.title = ipucu; ozet.appendChild(r); };
    satir('Bakiye', kk(d.kk));
    satir('Bugün kazandığın', `${d.bugun} / ${d.tavan}`, d.onay ? 'Doğrulanmış hesaplarda günlük tavan ' + TAVAN.onayli : `Doğrulanmamış hesaplar ödüllerin yarısını alır, günlük tavan ${TAVAN.onaysiz}`);
    if (d.haliMs > 0) satir('Ücretsiz uçan halı', sure(d.haliMs));
    if (!d.onay) satir('Toplam kazancın', `${d.top} / ${DM_ESIK}`, `${DM_ESIK} KK kazanınca arkadaşlarınla paralı DM açabilirsin (${DM_UCRET} KK, 7 gün)`);
    if (d.seri > 1) satir('Giriş serisi', `${d.seri} gün 🔥`);
    govde.appendChild(ozet);
    if (!d.onay) govde.appendChild(el('p', 'kk-not', `🎓 Öğrenci mailini doğrula (👥 Arkadaşlar): +${DOGRULAMA_ODUL} KK, 5 dk ücretsiz uçan halı, tam kazanç ve ücretsiz DM.`));

    // Davet
    const dv = el('div', 'kk-davet');
    if (d.onay && davetKod) {
      dv.append(el('span', '', '🎁 Davet kodun: '), el('strong', '', davetKod));
      const kopya = el('button', 'f-btn', '🔗 Davet linkini kopyala'); kopya.type = 'button';
      kopya.addEventListener('click', () => {
        const link = `${location.origin}${location.pathname}?davet=${davetKod}`;
        navigator.clipboard?.writeText(link).then(() => { kopya.textContent = '✔ Kopyalandı'; setTimeout(() => { kopya.textContent = '🔗 Davet linkini kopyala'; }, 1500); }, () => sysMsg(link));
      });
      dv.append(kopya, el('small', '', `Davetle kayıt olan 2 dk ücretsiz halı kazanır; maili doğrulayınca sana +${DAVET_ODUL} KK.`));
    } else dv.append(el('small', '', '🎁 Davet kodu vermek için öğrenci mailini doğrula.'));
    govde.appendChild(dv);

    // Dükkân
    govde.appendChild(el('h3', '', '🛍️ Dükkân'));
    const liste = el('ul', 'kk-dukkan');
    for (const u of DUKKAN) {
      const li = el('li'), var_ = d.env.includes(u.id), giyili = d.aks[u.yuva] === u.id;
      li.append(el('span', 'kk-simge', u.simge), el('span', 'kk-ad', u.ad));
      const b = el('button', 'f-btn'); b.type = 'button';
      if (!var_) {
        b.textContent = kk(u.fiyat); b.disabled = d.kk < u.fiyat; b.title = d.kk < u.fiyat ? 'Bakiyen yetmiyor' : 'Satın al';
        b.addEventListener('click', () => send({ t: 'dukkan_al', id: u.id }));
      } else if (u.yuva === 'emote') { b.textContent = 'Sende ✓'; b.disabled = true; }
      else {
        b.textContent = giyili ? 'Çıkar' : 'Giy';
        b.addEventListener('click', () => { const aks = { ...d.aks }; if (giyili) delete aks[u.yuva]; else aks[u.yuva] = u.id; send({ t: 'giy', aks }); });
      }
      li.appendChild(b); liste.appendChild(li);
    }
    govde.appendChild(liste);

    // Fiyatlar ve kazanç yolları
    const bilgi = el('details', 'kk-bilgi');
    bilgi.appendChild(el('summary', '', 'Fiyatlar ve nasıl kazanılır'));
    const ul = el('ul');
    for (const t of [
      `🛴 ${ARAC[1].ad}: ${ARAC[1].acilis} KK + dakikası ${ARAC[1].dakika} KK`,
      `🧞 ${ARAC[2].ad}: kalkış ${ARAC[2].acilis} KK + dakikası ${ARAC[2].dakika} KK (ücretsiz süren önce kullanılır)`,
      `🚌 Ring bileti ${ARAC[4].acilis} KK · şoför vardiyası ${ARAC[3].acilis} KK (30 dk), yolcu başına +${SOFOR_PAY} KK`,
      `🍲 Yemekhane tepsisi ${YEMEK_UCRET} KK · 🐾 mama ${MAMA_UCRET} KK`,
      `📚 Pomodoro +${ODUL.pomodoro} · ⚽ gol +${ODUL.gol} (2'ye 2 maçta) · 🧭 yeni bina +${ODUL.kesif}`,
      `☀️ Günlük giriş +${ODUL.giris}, her gün üst üste +1 (en fazla ${GIRIS_MAX})`,
      d.onay ? `Günlük kazanç tavanın ${TAVAN.onayli} KK.` : `Doğrulanmamış hesaplar ödüllerin yarısını alır (günlük en fazla ${TAVAN.onaysiz} KK).`,
    ]) ul.appendChild(el('li', '', t));
    bilgi.appendChild(ul); govde.appendChild(bilgi);
  }

  function ac(v = !acik) {
    acik = v; panel.hidden = !v; btn.setAttribute('aria-pressed', String(v));
    if (v) { ciz(); onOpen?.(); } else onClose?.();
  }
  btn.addEventListener('click', () => ac());
  $('cuzdan-close').addEventListener('click', () => ac(false));
  // Ücretsiz halı süresi sayacı (panel açıkken)
  setInterval(() => { if (d?.haliMs > 0 && d.halida) { d.haliMs = Math.max(0, d.haliMs - 1000); onTik?.(); if (acik) ciz(); } }, 1000);

  function guncelle(m) {
    const eskiAks = JSON.stringify(d?.aks || {});
    d = { ...d, ...m };
    deger.textContent = String(d.kk);
    btn.hidden = solo;
    if (JSON.stringify(d.aks || {}) !== eskiAks) onAks?.(d.aks || {});
    ciz();
  }

  return {
    welcome(m) { davetKod = m.davetKod || ''; if (m.kk) guncelle(m.kk); },
    onKk(m) {
      const { t, d: fark, text, ...durum } = m;
      guncelle(durum); ucan(fark);
      if (text) sysMsg(text);
    },
    halida(v) { if (d) d.halida = v; },
    sahip: (id) => Boolean(d?.env?.includes(id)),
    aks: () => d?.aks || {},
    bakiye: () => d?.kk ?? 0,
    haliMs: () => d?.haliMs ?? 0,
    onayli: () => Boolean(d?.onay),
    isOpen: () => acik,
    close: () => ac(false),
    toggle: () => ac(),
    reset() { btn.hidden = true; ac(false); },
    yuvalar: AKS_YUVA,
  };
}
