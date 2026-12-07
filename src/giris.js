// Giriş / kayıt: kullanıcı adı + şifre. Sunucu bir oturum anahtarı verir; bu tarayıcıda saklanır ve
// her bağlantıda gönderilir (şifre saklanmaz). İstek, ayrı ve kısa ömürlü bir WebSocket bağlantısıyla yapılır.
const TOKEN_KEY = 'ytu.oturum', KAD_KEY = 'ytu.kad';
const KAD_RE = /^[A-Za-z0-9_.çğıöşüÇĞİÖŞÜ]{3,20}$/;

function hesapIstegi(url, msg) {
  return new Promise((ok) => {
    let ws, bitti = false;
    const son = (r) => { if (bitti) return; bitti = true; clearTimeout(t); try { ws?.close(); } catch { /* kapalı */ } ok(r); };
    const t = setTimeout(() => son({ hata: 'Sunucu cevap vermedi; bağlantını kontrol et.' }), 15000);
    try { ws = new WebSocket(url); } catch { return son({ hata: 'Sunucuya bağlanılamadı.' }); }
    ws.onopen = () => ws.send(JSON.stringify(msg));
    ws.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } if (m.t === 'hesap' || m.t === 'error') son(m.t === 'error' ? { hata: m.text } : m); };
    ws.onerror = () => son({ hata: 'Sunucuya bağlanılamadı.' });
    ws.onclose = () => son({ hata: 'Bağlantı kapandı.' });
  });
}

export function createGiris({ $, solo, wsUrl, store }) {
  let token = null, kad = null;
  try { token = localStorage.getItem(TOKEN_KEY); kad = localStorage.getItem(KAD_KEY); } catch { /* kapalı */ }
  let mod = 'giris';
  const blok = $('hesap'), formAlan = $('hesap-form'), acikAlan = $('hesap-acik'), hataEl = $('name-error');
  const kadInp = $('kad'), sifreInp = $('sifre'), sifre2Alan = $('sifre2-alan'), sifre2Inp = $('sifre2');
  const modBtn = [...document.querySelectorAll('#hesap .htab')];

  function yaz() {
    blok.hidden = solo;
    document.querySelector('.field-name').hidden = !solo; // sunuculu oyunda görünen ad kullanıcı adıdır
    const girisli = Boolean(token && kad);
    formAlan.hidden = girisli; acikAlan.hidden = !girisli;
    $('hesap-ad').textContent = kad || '';
    sifre2Alan.hidden = mod !== 'kayit';
    sifreInp.autocomplete = mod === 'kayit' ? 'new-password' : 'current-password';
    for (const b of modBtn) b.setAttribute('aria-pressed', String(b.dataset.mod === mod));
  }
  for (const b of modBtn) b.addEventListener('click', () => { mod = b.dataset.mod; hataEl.textContent = ''; yaz(); (kadInp.value ? sifreInp : kadInp).focus(); });
  $('hesap-cikis').addEventListener('click', () => {
    if (token) hesapIstegi(wsUrl(), { t: 'cikis', token });
    temizle(); yaz(); kadInp.focus();
  });
  if (kad) kadInp.value = kad;
  yaz();

  function temizle() {
    token = null;
    try { localStorage.removeItem(TOKEN_KEY); } catch { /* kapalı */ }
  }

  // Karşılama formu gönderilince çağrılır: oturum hazırsa kullanıcı adını döner, değilse giriş/kayıt yapar (hata: null)
  async function hazirla() {
    hataEl.textContent = '';
    if (token && kad) return kad;
    const k = kadInp.value.trim(), s = sifreInp.value;
    if (!KAD_RE.test(k)) { hataEl.textContent = 'Kullanıcı adı 3–20 karakter olmalı; harf, rakam, _ ve . kullanılabilir.'; kadInp.focus(); return null; }
    if (s.length < 8) { hataEl.textContent = 'Şifre en az 8 karakter olmalı.'; sifreInp.focus(); return null; }
    if (mod === 'kayit' && s !== sifre2Inp.value) { hataEl.textContent = 'Şifreler aynı değil.'; sifre2Inp.focus(); return null; }
    hataEl.textContent = mod === 'kayit' ? 'Hesap açılıyor…' : 'Giriş yapılıyor…';
    const r = await hesapIstegi(wsUrl(), { t: mod, kad: k, sifre: s });
    if (r.hata || !r.token) { hataEl.textContent = r.hata || 'Giriş yapılamadı.'; return null; }
    hataEl.textContent = '';
    token = r.token; kad = r.kad;
    try { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(KAD_KEY, kad); } catch { /* kapalı */ }
    sifreInp.value = ''; sifre2Inp.value = '';
    yaz();
    return kad;
  }

  return { hazirla, token: () => token, kad: () => kad, temizle };
}
