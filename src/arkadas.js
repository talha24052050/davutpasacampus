// Arkadaş ekleme ve özel mesajlaşma (DM):
// Hesap/veritabanı yok — arkadaş kodun ve listen tarayıcıda (localStorage) tutulur;
// istekler ve özel mesajlar sunucu üzerinden yalnızca ilgili iki oyuncu arasında anlık iletilir.
import { DM_UCRET, DM_ESIK } from './ekonomi-ortak.js';
import { FAKULTE_MAP, fakulteTemizle } from './fakulte-ortak.js';

const KOD_KEY = 'ytu.kod';
const ARK_KEY = 'ytu.arkadaslar';
const ALFABE = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const cleanKod = (s) => (typeof s === 'string' && /^[A-Z2-9]{6}$/.test(s.trim().toUpperCase()) ? s.trim().toUpperCase() : null);

function uretKod() {
  let k = '';
  for (let i = 0; i < 6; i++) k += ALFABE[Math.floor(Math.random() * ALFABE.length)];
  return k;
}
function saatStr(ts) {
  const d = new Date(ts || Date.now());
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function createArkadas({ others, player, myId, solo, send, sysMsg, teleport, onOpen, onClose, $ }) {
  let myKod = cleanKod(localStorage.getItem(KOD_KEY) || '');
  if (!myKod) {
    myKod = uretKod();
    try { localStorage.setItem(KOD_KEY, myKod); } catch { /* kapalı */ }
  }
  let kodGecici = false;
  let onay = false; // öğrenci maili doğrulandı mı (DM yalnızca doğrulanmışlar arasında)

  // Kayıtlı arkadaşlar: kod -> { kod, name, fak }
  const kayitli = new Map();
  try {
    const raw = JSON.parse(localStorage.getItem(ARK_KEY) || '[]');
    if (Array.isArray(raw)) {
      for (const a of raw.slice(0, 80)) {
        const k = cleanKod(a?.kod);
        if (k && k !== myKod) kayitli.set(k, { kod: k, name: String(a.name || 'Oyuncu').slice(0, 20), fak: fakulteTemizle(a.fak, 'misafir') });
      }
    }
  } catch { /* bozuk kayıt */ }

  function kaydet() {
    if (kodGecici) return; // aynı tarayıcıda açılan 2. sekme ana listeyi ezmesin
    try { localStorage.setItem(ARK_KEY, JSON.stringify([...kayitli.values()])); } catch { /* dolu */ }
  }

  const gelen = new Map();     // fromId -> { from, name, fak, kod }
  const giden = new Set();     // toId
  const mesajlar = new Map();  // kod -> [{ mine, name, text, ts }]
  const okunmamis = new Map(); // kod -> sayı
  let aktifTab = 'ark';        // 'ark' | 'kampus' | 'dm'
  let aktifDmKod = null;

  const panel = $('friends');
  const badgeEl = $('friends-badge');
  const btnEl = $('friends-btn');
  const bodyEl = $('friends-body');
  const codeValEl = $('friends-code');
  const codeCopyEl = $('friends-copy');
  const codeFormEl = $('friends-code-form');
  const codeInpEl = $('friends-code-input');
  const tabBtns = [...document.querySelectorAll('#friends .ftab')];

  const mailKutu = document.createElement('div');
  mailKutu.className = 'f-mail'; mailKutu.hidden = true;
  mailKutu.innerHTML = '<p class="f-mail-t">✉️ <b>Öğrenci mailini doğrula: +100 KK, 5 dk ücretsiz uçan halı ve DM</b><br><small>Yalnızca @std.yildiz.edu.tr adresleri. Mail adresin kimseye gösterilmez.</small></p>'
    + '<form class="f-codeform f-mail-f1"><input type="email" maxlength="90" autocomplete="email" spellcheck="false" placeholder="ad.soyad@std.yildiz.edu.tr" aria-label="Öğrenci maili"><button type="submit" class="f-btn f-add">Kod gönder</button></form>'
    + '<form class="f-codeform f-mail-f2" hidden><input inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="6 haneli kod" aria-label="Doğrulama kodu"><button type="submit" class="f-btn f-ok">Onayla</button></form>'
    + '<small class="f-mail-d" role="status"></small>';
  panel.querySelector('.ftabs').before(mailKutu);
  const onayEl = document.createElement('span');
  onayEl.className = 'f-onay'; onayEl.textContent = '✔ Öğrenci'; onayEl.title = 'Öğrenci maili doğrulandı'; onayEl.hidden = true;
  codeValEl.parentElement.after(onayEl);
  const [mailF1, mailF2] = mailKutu.querySelectorAll('form'), mailDurum = mailKutu.querySelector('.f-mail-d');
  mailF1.addEventListener('submit', (e) => {
    e.preventDefault();
    const mail = mailF1.querySelector('input').value.trim().toLowerCase();
    if (!/^[a-z0-9._%+-]+@std\.yildiz\.edu\.tr$/.test(mail)) { mailDurum.textContent = 'Yalnızca @std.yildiz.edu.tr uzantılı öğrenci maili doğrulanabilir.'; return; }
    if (!myId()) { mailDurum.textContent = 'Sunucuya bağlı değilsin.'; return; }
    mailDurum.textContent = 'Gönderiliyor…';
    send({ t: 'mail_kod', mail });
  });
  mailF2.addEventListener('submit', (e) => {
    e.preventDefault();
    const kod = mailF2.querySelector('input').value.replace(/\D/g, '');
    if (kod.length !== 6) { mailDurum.textContent = 'Maildeki 6 haneli kodu gir.'; return; }
    send({ t: 'mail_onay', kod });
  });
  function mailKutusuYenile() { mailKutu.hidden = solo || onay; onayEl.hidden = !onay; }
  mailKutusuYenile();

  const cevrimiciBul = (kod) => {
    for (const o of others.values()) if (o.kod === kod) return o;
    return null;
  };
  const isFriend = (o) => Boolean(o?.kod && kayitli.has(o.kod));

  function etiketleriYenile() {
    for (const o of others.values()) o.tag.dataset.arkadas = isFriend(o) ? '1' : '';
  }

  function toplamOkunmamisDm() {
    let n = 0;
    for (const v of okunmamis.values()) n += v;
    return n;
  }

  // Paralı DM izni: gelen istekler (gönderen oyuncu id -> ad)
  const dmIzinGelen = new Map();
  const dmYazabilir = (o) => Boolean(o && (o.dmIzin || (onay && o.onay)));
  function rozetGuncelle() {
    const top = gelen.size + dmIzinGelen.size + toplamOkunmamisDm();
    badgeEl.textContent = top > 99 ? '99+' : String(top);
    badgeEl.hidden = top === 0;
    const onlineArk = [...kayitli.keys()].filter((k) => cevrimiciBul(k)).length;
    for (const b of tabBtns) {
      const t = b.dataset.tab;
      b.setAttribute('aria-selected', String(t === aktifTab));
      if (t === 'ark') b.textContent = `Arkadaşlar (${onlineArk}/${kayitli.size})${gelen.size ? ` · +${gelen.size}` : ''}`;
      else if (t === 'kampus') b.textContent = `Kampüste (${others.size})`;
      else if (t === 'dm') { const u = toplamOkunmamisDm(); b.textContent = u ? `DM (${u})` : 'DM'; }
    }
  }

  let toastEl = null, toastT = 0;
  function bildirim(text, onClick) {
    toastEl?.remove();
    const el = document.createElement('button');
    el.type = 'button';
    el.className = 'dm-toast';
    el.textContent = text;
    el.addEventListener('pointerenter', () => clearTimeout(toastT));
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      clearTimeout(toastT);
      el.remove();
      if (toastEl === el) toastEl = null;
      onClick?.();
    });
    toastEl = el;
    (document.getElementById('hud') || document.body).appendChild(el);
    clearTimeout(toastT);
    toastT = setTimeout(() => { el.remove(); if (toastEl === el) toastEl = null; }, 6500);
  }

  function fakRozet(fakId) {
    const f = FAKULTE_MAP[fakulteTemizle(fakId)] || FAKULTE_MAP.misafir;
    const sp = document.createElement('i');
    sp.className = 'fac-tag';
    sp.textContent = f.rozet;
    sp.style.background = f.renk;
    sp.style.color = f.yazi;
    return sp;
  }

  function dmKilit(btn, o) {
    if (o.dmIzin) return;
    if (!onay) { btn.disabled = true; btn.title = 'DM için önce öğrenci mailini doğrula'; }
    else if (!o.onay) { btn.disabled = true; btn.title = 'Bu arkadaş öğrenci mailini doğrulamadı'; }
  }

  function dmAc(kod) {
    aktifTab = 'dm';
    aktifDmKod = kod;
    okunmamis.delete(kod);
    if (panel.hidden) ac(true); else ciz(true);
  }

  function ciz(zorla = false) {
    codeValEl.textContent = myKod;
    rozetGuncelle();
    if (panel.hidden) return;
    // DM giriş kutusuna yazarken başka biri girip çıkarsa yazılan metni kaybetme
    if (!zorla && aktifTab === 'dm' && aktifDmKod && bodyEl.querySelector('.dm-form')) {
      const o = cevrimiciBul(aktifDmKod);
      const dot = bodyEl.querySelector('.dm-head .f-dot');
      if (dot) dot.className = o ? 'f-dot on' : 'f-dot';
      const inp = bodyEl.querySelector('.dm-form input'), sub = bodyEl.querySelector('.dm-form button');
      const kapali = !dmYazabilir(o);
      if (inp && sub) { inp.disabled = kapali; sub.disabled = kapali; }
      return;
    }
    bodyEl.textContent = '';
    for (const [id, ad] of dmIzinGelen) { // gelen paralı DM istekleri
      const kart = document.createElement('div'); kart.className = 'dm-izin-kart';
      const t = document.createElement('span'); t.textContent = `✉️ ${ad} seninle DM'leşmek istiyor (ücreti o öder, 7 gün geçerli).`;
      const evet = document.createElement('button'); evet.type = 'button'; evet.className = 'f-btn f-ok'; evet.textContent = 'Kabul et';
      const hayir = document.createElement('button'); hayir.type = 'button'; hayir.className = 'f-btn'; hayir.textContent = 'Reddet';
      evet.addEventListener('click', () => { send({ t: 'dm_izin_cevap', from: id, kabul: true }); dmIzinGelen.delete(id); ciz(true); });
      hayir.addEventListener('click', () => { send({ t: 'dm_izin_cevap', from: id, kabul: false }); dmIzinGelen.delete(id); ciz(true); });
      kart.append(t, evet, hayir); bodyEl.appendChild(kart);
    }

    if (solo) {
      const info = document.createElement('p');
      info.className = 'f-empty';
      info.textContent = 'Arkadaş ekleme ve özel mesaj (DM) yalnızca çok oyunculu sunucuda çalışır.';
      bodyEl.appendChild(info);
      return;
    }

    if (aktifTab === 'ark') cizArkadaslar();
    else if (aktifTab === 'kampus') cizKampus();
    else cizDm();
  }

  function cizArkadaslar() {
    if (gelen.size) {
      const h = document.createElement('div');
      h.className = 'f-sec';
      h.textContent = `Gelen istekler (${gelen.size})`;
      bodyEl.appendChild(h);
      for (const req of gelen.values()) {
        const row = document.createElement('div');
        row.className = 'f-row f-req';
        const info = document.createElement('div');
        info.className = 'f-info';
        info.append(fakRozet(req.fak));
        const nm = document.createElement('span');
        nm.className = 'f-name';
        nm.textContent = req.name;
        info.append(nm);
        const acts = document.createElement('div');
        acts.className = 'f-acts';
        const ok = document.createElement('button');
        ok.type = 'button'; ok.className = 'f-btn f-ok'; ok.textContent = '✓ Kabul';
        ok.addEventListener('click', () => { gelen.delete(req.from); send({ t: 'ark_cevap', from: req.from, kabul: true }); ciz(); });
        const no = document.createElement('button');
        no.type = 'button'; no.className = 'f-btn f-no'; no.textContent = '✕'; no.title = 'Reddet';
        no.addEventListener('click', () => { gelen.delete(req.from); send({ t: 'ark_cevap', from: req.from, kabul: false }); ciz(); });
        acts.append(ok, no);
        row.append(info, acts);
        bodyEl.appendChild(row);
      }
    }

    if (!kayitli.size) {
      const p = document.createElement('p');
      p.className = 'f-empty';
      p.textContent = 'Henüz arkadaşın yok. "Kampüste" sekmesinden çevrimiçi oyuncuları ekleyebilir veya yukarıdan kod paylaşabilirsin.';
      bodyEl.appendChild(p);
      return;
    }

    const liste = [...kayitli.values()].map((a) => ({ a, o: cevrimiciBul(a.kod) }))
      .sort((x, y) => Number(Boolean(y.o)) - Number(Boolean(x.o)) || x.a.name.localeCompare(y.a.name, 'tr'));

    for (const { a, o } of liste) {
      const row = document.createElement('div');
      row.className = 'f-row';
      const info = document.createElement('div');
      info.className = 'f-info';
      const dot = document.createElement('span');
      dot.className = o ? 'f-dot on' : 'f-dot';
      dot.title = o ? 'Çevrimiçi' : 'Çevrimdışı';
      const nm = document.createElement('span');
      nm.className = 'f-name';
      nm.textContent = o ? o.name : a.name;
      info.append(dot, fakRozet(o ? o.fak : a.fak), nm);
      const u = okunmamis.get(a.kod) || 0;
      if (u) {
        const ub = document.createElement('span');
        ub.className = 'f-unread';
        ub.textContent = String(u);
        info.append(ub);
      }
      const acts = document.createElement('div');
      acts.className = 'f-acts';
      if (o) {
        const dm = document.createElement('button');
        dm.type = 'button'; dm.className = 'f-btn f-dm'; dm.textContent = '💬 DM';
        dmKilit(dm, o);
        dm.addEventListener('click', () => dmAc(a.kod));
        const go = document.createElement('button');
        go.type = 'button'; go.className = 'f-btn'; go.textContent = '📍'; go.title = 'Yanına ışınlan';
        go.addEventListener('click', () => { teleport(o.x, o.z); ac(false); sysMsg(`📍 ${o.name} adlı arkadaşının yanına gittin.`); });
        acts.append(dm, go);
      } else if (mesajlar.get(a.kod)?.length) {
        const dm = document.createElement('button');
        dm.type = 'button'; dm.className = 'f-btn'; dm.textContent = '💬'; dm.title = 'Mesaj geçmişi';
        dm.addEventListener('click', () => dmAc(a.kod));
        acts.append(dm);
      }
      const del = document.createElement('button');
      del.type = 'button'; del.className = 'f-btn f-no'; del.textContent = '✕'; del.title = 'Arkadaşlıktan çıkar';
      del.addEventListener('click', () => {
        kayitli.delete(a.kod);
        okunmamis.delete(a.kod);
        if (aktifDmKod === a.kod) aktifDmKod = null;
        kaydet();
        etiketleriYenile();
        send({ t: 'ark_sil', kod: a.kod, id: o?.id });
        ciz();
      });
      acts.append(del);
      row.append(info, acts);
      bodyEl.appendChild(row);
    }
  }

  function cizKampus() {
    if (!others.size) {
      const p = document.createElement('p');
      p.className = 'f-empty';
      p.textContent = 'Şu an kampüste başka çevrimiçi oyuncu yok.';
      bodyEl.appendChild(p);
      return;
    }
    const liste = [...others.values()]
      .map((o) => ({ o, d: Math.round(Math.hypot(o.x - player.x, o.z - player.z)) }))
      .sort((a, b) => a.d - b.d);

    for (const { o, d } of liste) {
      const row = document.createElement('div');
      row.className = 'f-row';
      const info = document.createElement('div');
      info.className = 'f-info';
      const nm = document.createElement('span');
      nm.className = 'f-name';
      nm.textContent = o.name;
      const dist = document.createElement('small');
      dist.className = 'f-dist';
      dist.textContent = `${d} m`;
      info.append(fakRozet(o.fak), nm, dist);
      const acts = document.createElement('div');
      acts.className = 'f-acts';
      if (isFriend(o)) {
        const dm = document.createElement('button');
        dm.type = 'button'; dm.className = 'f-btn f-dm'; dm.textContent = '💬 DM';
        dmKilit(dm, o);
        dm.addEventListener('click', () => dmAc(o.kod));
        acts.append(dm);
      } else if (gelen.has(o.id)) {
        const ok = document.createElement('button');
        ok.type = 'button'; ok.className = 'f-btn f-ok'; ok.textContent = '✓ Kabul';
        ok.addEventListener('click', () => { gelen.delete(o.id); send({ t: 'ark_cevap', from: o.id, kabul: true }); ciz(); });
        acts.append(ok);
      } else if (giden.has(o.id)) {
        const wait = document.createElement('button');
        wait.type = 'button'; wait.className = 'f-btn'; wait.disabled = true; wait.textContent = '⏳ Bekliyor';
        acts.append(wait);
      } else {
        const add = document.createElement('button');
        add.type = 'button'; add.className = 'f-btn f-add'; add.textContent = '+ Ekle';
        add.addEventListener('click', () => { send({ t: 'ark_istek', to: o.id }); });
        acts.append(add);
      }
      row.append(info, acts);
      bodyEl.appendChild(row);
    }
  }

  function cizDm() {
    if (!aktifDmKod || !kayitli.has(aktifDmKod)) {
      aktifDmKod = null;
      if (!kayitli.size) {
        const p = document.createElement('p');
        p.className = 'f-empty';
        p.textContent = 'Özel mesaj göndermek için önce birini arkadaş ekle.';
        bodyEl.appendChild(p);
        return;
      }
      const liste = [...kayitli.values()].map((a) => {
        const ms = mesajlar.get(a.kod) || [];
        return { a, o: cevrimiciBul(a.kod), son: ms[ms.length - 1] || null, u: okunmamis.get(a.kod) || 0 };
      }).sort((x, y) => (y.son?.ts || 0) - (x.son?.ts || 0) || Number(Boolean(y.o)) - Number(Boolean(x.o)));

      for (const { a, o, son, u } of liste) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'dm-thread';
        const top = document.createElement('div');
        top.className = 'dm-thread-top';
        const dot = document.createElement('span');
        dot.className = o ? 'f-dot on' : 'f-dot';
        const nm = document.createElement('b');
        nm.textContent = o ? o.name : a.name;
        top.append(dot, fakRozet(o ? o.fak : a.fak), nm);
        if (u) {
          const ub = document.createElement('span');
          ub.className = 'f-unread';
          ub.textContent = String(u);
          top.append(ub);
        }
        const prev = document.createElement('small');
        prev.className = 'dm-prev';
        prev.textContent = son ? `${son.mine ? 'Sen: ' : ''}${son.text}` : (o ? 'Sohbet başlatmak için tıkla' : 'Çevrimdışı');
        b.append(top, prev);
        b.addEventListener('click', () => dmAc(a.kod));
        bodyEl.appendChild(b);
      }
      return;
    }

    const a = kayitli.get(aktifDmKod);
    const o = cevrimiciBul(aktifDmKod);
    okunmamis.delete(aktifDmKod);
    rozetGuncelle();

    const head = document.createElement('div');
    head.className = 'dm-head';
    const back = document.createElement('button');
    back.type = 'button'; back.className = 'f-btn'; back.textContent = '←'; back.title = 'Sohbet listesi';
    back.addEventListener('click', () => { aktifDmKod = null; ciz(true); });
    const dot = document.createElement('span');
    dot.className = o ? 'f-dot on' : 'f-dot';
    const nm = document.createElement('b');
    nm.className = 'f-name';
    nm.textContent = o ? o.name : a.name;
    head.append(back, dot, fakRozet(o ? o.fak : a.fak), nm);
    if (o) {
      const go = document.createElement('button');
      go.type = 'button'; go.className = 'f-btn'; go.textContent = '📍'; go.title = 'Yanına ışınlan';
      go.addEventListener('click', () => { teleport(o.x, o.z); ac(false); sysMsg(`📍 ${o.name} adlı arkadaşının yanına gittin.`); });
      head.append(go);
    }

    const log = document.createElement('div');
    log.className = 'dm-log';
    const ms = mesajlar.get(aktifDmKod) || [];
    if (!ms.length) {
      const e = document.createElement('p');
      e.className = 'f-empty';
      e.textContent = 'Özel mesajlar yalnızca ikiniz arasında anlık iletilir, kaydedilmez.';
      log.appendChild(e);
    } else {
      for (const m of ms) {
        const div = document.createElement('div');
        div.className = m.mine ? 'dm-msg mine' : 'dm-msg';
        const txt = document.createElement('span');
        txt.textContent = m.text;
        const tm = document.createElement('time');
        tm.textContent = saatStr(m.ts);
        div.append(txt, tm);
        log.appendChild(div);
      }
    }

    const form = document.createElement('form');
    form.className = 'dm-form';
    const inp = document.createElement('input');
    inp.type = 'text'; inp.maxLength = 240; inp.autocomplete = 'off'; inp.enterKeyHint = 'send';
    const yazamaz = !o ? 'Arkadaşın şu an çevrimdışı' : dmYazabilir(o) ? '' : !onay ? 'DM için öğrenci mailini doğrula ya da DM izni iste' : `${o.name} öğrenci mailini doğrulamadı`;
    let izinKart = null;
    if (o && !dmYazabilir(o) && !solo) { // paralı DM izni
      const kart = document.createElement('div'); kart.className = 'dm-izin-kart';
      const t = document.createElement('span'); t.textContent = `💰 ${DM_UCRET} KK ile 7 gün DM izni iste: ${o.name} kabul ederse ücret kesilir. ${onay ? '' : `(Toplamda ${DM_ESIK} KK kazanmış olmalısın.)`}`;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'f-btn f-add'; b.textContent = '✉️ DM izni iste';
      b.addEventListener('click', () => { send({ t: 'dm_izin_iste', to: o.id }); b.disabled = true; });
      kart.append(t, b); izinKart = kart;
    }
    inp.placeholder = yazamaz || `${o.name} kişisine yaz…`;
    inp.disabled = Boolean(yazamaz);
    const sub = document.createElement('button');
    sub.type = 'submit'; sub.textContent = 'Gönder'; sub.disabled = Boolean(yazamaz);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const text = inp.value.trim();
      const hedef = cevrimiciBul(aktifDmKod);
      if (!text || !hedef) return;
      send({ t: 'dm', to: hedef.id, text });
      inp.value = '';
      inp.focus();
    });
    form.append(inp, sub);
    bodyEl.append(...[head, izinKart, log, form].filter(Boolean));
    log.scrollTop = log.scrollHeight;
  }

  function ac(force) {
    const wasOpen = !panel.hidden;
    const next = force === undefined ? !wasOpen : Boolean(force);
    if (next === wasOpen) return;
    panel.hidden = !next;
    btnEl.setAttribute('aria-pressed', String(next));
    if (next) { onOpen?.(); ciz(true); } else onClose?.();
  }

  btnEl.addEventListener('click', () => ac());
  $('friends-close').addEventListener('click', () => ac(false));
  for (const b of tabBtns) b.addEventListener('click', () => { aktifTab = b.dataset.tab; ciz(true); });

  codeCopyEl.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(myKod); codeCopyEl.textContent = '✓ Kopyalandı'; }
    catch { codeCopyEl.textContent = myKod; }
    setTimeout(() => { codeCopyEl.textContent = '📋 Kopyala'; }, 1500);
  });

  codeFormEl.addEventListener('submit', (e) => {
    e.preventDefault();
    const k = cleanKod(codeInpEl.value);
    if (!k) { sysMsg('Geçerli 6 haneli bir arkadaş kodu gir.'); return; }
    if (solo || !myId()) { sysMsg('Kod ile eklemek için sunucuya bağlı olmalısın.'); return; }
    send({ t: 'ark_istek', kod: k });
    codeInpEl.value = '';
    codeInpEl.blur();
  });

  return {
    myKod: () => myKod,
    helloEkstra: () => ({ ark: [...kayitli.keys()] }),
    onayli: () => onay,
    isFriend,
    isOpen: () => !panel.hidden,
    toggle: ac,
    close: () => ac(false),
    welcome(m) {
      onay = m.onay === true; mailKutusuYenile();
      if (m.kod) {
        myKod = m.kod;
        kodGecici = Boolean(m.kodGecici);
        if (!kodGecici) try { localStorage.setItem(KOD_KEY, myKod); } catch { /* kapalı */ }
      }
      gelen.clear(); giden.clear();
      // Çevrimiçi arkadaşların isim/fakülte bilgisini tazele
      let degisti = false;
      for (const o of others.values()) {
        if (o.kod && kayitli.has(o.kod)) {
          kayitli.set(o.kod, { kod: o.kod, name: o.name, fak: o.fak });
          degisti = true;
        }
      }
      if (degisti) kaydet();
      etiketleriYenile();
      ciz();
    },
    onJoin(o) {
      if (o.kod && kayitli.has(o.kod)) {
        kayitli.set(o.kod, { kod: o.kod, name: o.name, fak: o.fak });
        kaydet();
        o.tag.dataset.arkadas = '1';
      }
      ciz();
    },
    onLeave(id) {
      gelen.delete(id); dmIzinGelen.delete(id);
      giden.delete(id);
      ciz();
    },
    onReset() {
      gelen.clear(); dmIzinGelen.clear();
      giden.clear();
      ciz();
    },
    onIstek(m) {
      if (!Number.isInteger(m.from) || !m.kod) return;
      gelen.set(m.from, { from: m.from, name: m.name, fak: m.fak, kod: m.kod });
      sysMsg(`🤝 ${m.name} sana arkadaşlık isteği gönderdi (F ile aç).`);
      bildirim(`🤝 ${m.name} arkadaşlık isteği gönderdi — görmek için tıkla`, () => { aktifTab = 'ark'; ac(true); });
      ciz();
    },
    onGonderildi(m) {
      if (Number.isInteger(m.to)) giden.add(m.to);
      sysMsg(`📨 ${m.name} adlı oyuncuya arkadaşlık isteği gönderildi.`);
      ciz();
    },
    onEkle(m) {
      const p = m.p;
      if (!p?.kod) return;
      gelen.delete(p.id);
      giden.delete(p.id);
      kayitli.set(p.kod, { kod: p.kod, name: p.name, fak: fakulteTemizle(p.fak, 'misafir') });
      kaydet();
      etiketleriYenile();
      sysMsg(`🎉 ${p.name} ile artık arkadaşsınız! Özel mesaj gönderebilirsiniz (F).`);
      bildirim(`🎉 ${p.name} ile artık arkadaşsınız · DM başlat`, () => dmAc(p.kod));
      ciz();
    },
    onRed(m) {
      giden.delete(m.id);
      sysMsg(`${m.name} arkadaşlık isteğini kabul etmedi.`);
      ciz();
    },
    onSil(m) {
      const k = cleanKod(m.kod);
      if (k && kayitli.delete(k)) {
        okunmamis.delete(k);
        if (aktifDmKod === k) aktifDmKod = null;
        kaydet();
        etiketleriYenile();
        if (m.name) sysMsg(`${m.name} seni arkadaş listesinden çıkardı.`);
      }
      ciz();
    },
    onMailDurum(m) {
      if (m.hata) { mailDurum.textContent = m.hata; return; }
      if (m.gonderildi) { mailDurum.textContent = `Kod ${m.gonderildi} adresine gönderildi (15 dk geçerli). Gereksiz/spam klasörüne de bak.`; mailF2.hidden = false; mailF2.querySelector('input').focus(); return; }
      if (m.onay) { onay = true; mailKutusuYenile(); mailDurum.textContent = ''; sysMsg('✅ Öğrenci mailin doğrulandı; artık doğrulanmış arkadaşlarına DM gönderebilirsin.'); ciz(true); }
    },
    onDmIzinIstek(m) {
      if (!Number.isInteger(m.from)) return;
      dmIzinGelen.set(m.from, String(m.name || 'Bir arkadaşın').slice(0, 20));
      sysMsg(`✉️ ${m.name} seninle DM'leşmek istiyor; 👥 Arkadaşlar panelinden kabul edebilirsin.`);
      ciz(true);
    },
    onDmIzin(m) { const o = others.get(m.id); if (o) o.dmIzin = true; if (m.text) sysMsg(m.text); ciz(true); },
    onOnay(m) { const o = others.get(m.id); if (o) { o.onay = true; ciz(); } },
    onDm(m) {
      const k = cleanKod(m.kod);
      if (!k || !m.text) return;
      if (!kayitli.has(k)) {
        kayitli.set(k, { kod: k, name: m.name || 'Arkadaş', fak: fakulteTemizle(m.fak, 'misafir') });
        kaydet();
      }
      const list = mesajlar.get(k) || [];
      list.push({ mine: Boolean(m.mine), name: m.name, text: m.text, ts: m.ts || Date.now() });
      if (list.length > 80) list.shift();
      mesajlar.set(k, list);

      const goruyor = !panel.hidden && aktifTab === 'dm' && aktifDmKod === k;
      if (!m.mine && !goruyor) {
        okunmamis.set(k, (okunmamis.get(k) || 0) + 1);
        bildirim(`💌 ${m.name}: ${m.text.slice(0, 48)}${m.text.length > 48 ? '…' : ''}`, () => dmAc(k));
      }
      if (!panel.hidden && aktifTab === 'dm' && aktifDmKod === k) {
        // Mesaj açık sohbetin içine doğrudan eklensin (odak kaybolmasın)
        const log = bodyEl.querySelector('.dm-log');
        if (log) {
          log.querySelector('.f-empty')?.remove();
          const div = document.createElement('div');
          div.className = m.mine ? 'dm-msg mine' : 'dm-msg';
          const txt = document.createElement('span'); txt.textContent = m.text;
          const tm = document.createElement('time'); tm.textContent = saatStr(m.ts);
          div.append(txt, tm);
          log.appendChild(div);
          log.scrollTop = log.scrollHeight;
          rozetGuncelle();
          return;
        }
      }
      ciz();
    },
  };
}
