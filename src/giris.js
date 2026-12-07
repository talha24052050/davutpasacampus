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
  // ?davet=KOD ile gelen: kayıt sekmesi açık, kod dolu
  const davetUrl = (new URLSearchParams(location.search).get('davet') || '').trim().toUpperCase();
  let mod = davetUrl && !token ? 'kayit' : 'giris', davetHali = 0;
  const blok = $('hesap'), formAlan = $('hesap-form'), acikAlan = $('hesap-acik'), hataEl = $('name-error');
  const kadInp = $('kad'), sifreInp = $('sifre'), sifre2Alan = $('sifre2-alan'), sifre2Inp = $('sifre2');
  const modBtn = [...document.querySelectorAll('#hesap .htab')];
  const sifirlaAlan = $('sifirla-alan'), sifirlaKod = $('sifirla-kod'), sifirlaGonder = $('sifirla-gonder'), sifirlaBilgi = $('sifirla-bilgi'), unuttumBtn = $('sifre-unuttum');
  const sifreEtiket = document.querySelector('label[for="sifre"]');
  const davetAlan = $('davet-alan'), davetInp = $('davet');
  if (/^[A-Z2-9]{6}$/.test(davetUrl)) davetInp.value = davetUrl;

  function yaz() {
    blok.hidden = solo;
    document.querySelector('.field-name').hidden = !solo; // sunuculu oyunda görünen ad kullanıcı adıdır
    const girisli = Boolean(token && kad);
    formAlan.hidden = girisli; acikAlan.hidden = !girisli;
    $('hesap-ad').textContent = kad || '';
    sifre2Alan.hidden = mod === 'giris';
    davetAlan.hidden = mod !== 'kayit';
    sifirlaAlan.hidden = sifirlaBilgi.hidden = mod !== 'sifirla';
    sifreEtiket.textContent = mod === 'sifirla' ? 'Yeni şifre' : 'Şifre';
    unuttumBtn.textContent = mod === 'sifirla' ? '← Girişe dön' : 'Şifremi unuttum';
    sifreInp.autocomplete = mod === 'giris' ? 'current-password' : 'new-password';
    for (const b of modBtn) b.setAttribute('aria-pressed', String(b.dataset.mod === mod));
  }
  for (const b of modBtn) b.addEventListener('click', () => { mod = b.dataset.mod; hataEl.textContent = ''; yaz(); (kadInp.value ? sifreInp : kadInp).focus(); });
  unuttumBtn.addEventListener('click', () => { mod = mod === 'sifirla' ? 'giris' : 'sifirla'; hataEl.textContent = ''; yaz(); kadInp.focus(); });
  sifirlaGonder.addEventListener('click', async () => {
    const k = kadInp.value.trim();
    if (!KAD_RE.test(k)) { hataEl.textContent = 'Önce kullanıcı adını yaz.'; kadInp.focus(); return; }
    sifirlaGonder.disabled = true; hataEl.textContent = 'Gönderiliyor…';
    const r = await hesapIstegi(wsUrl(), { t: 'sifre_kod', kad: k });
    hataEl.textContent = r.hata || 'Bu hesapta doğrulanmış öğrenci maili varsa kod gönderildi (15 dk geçerli; spam klasörüne de bak).';
    setTimeout(() => { sifirlaGonder.disabled = false; }, 60000);
    sifirlaKod.focus();
  });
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
    if (mod !== 'giris' && s !== sifre2Inp.value) { hataEl.textContent = 'Şifreler aynı değil.'; sifre2Inp.focus(); return null; }
    const kod = sifirlaKod.value.replace(/\D/g, '');
    if (mod === 'sifirla' && kod.length !== 6) { hataEl.textContent = 'Önce "Kod gönder" ile mailine gelen 6 haneli kodu gir.'; sifirlaKod.focus(); return null; }
    hataEl.textContent = mod === 'kayit' ? 'Hesap açılıyor…' : mod === 'sifirla' ? 'Şifre değiştiriliyor…' : 'Giriş yapılıyor…';
    const davet = davetInp.value.trim().toUpperCase();
    if (mod === 'kayit' && davet && !/^[A-Z2-9]{6}$/.test(davet)) { hataEl.textContent = 'Davet kodu 6 karakter olmalı (ya da boş bırak).'; davetInp.focus(); return null; }
    const r = await hesapIstegi(wsUrl(), mod === 'sifirla' ? { t: 'sifre_yeni', kad: k, kod, sifre: s } : { t: mod, kad: k, sifre: s, ...(mod === 'kayit' && davet ? { davet } : {}) });
    if (r.hata || !r.token) { hataEl.textContent = r.hata || 'Giriş yapılamadı.'; return null; }
    hataEl.textContent = '';
    token = r.token; kad = r.kad; davetHali = r.davetHali || 0;
    try { localStorage.setItem(TOKEN_KEY, token); localStorage.setItem(KAD_KEY, kad); } catch { /* kapalı */ }
    sifreInp.value = ''; sifre2Inp.value = ''; sifirlaKod.value = '';
    if (mod === 'sifirla') { mod = 'giris'; }
    yaz();
    return kad;
  }

  // Menüden çıkış: oturumu sunucuda da kapat
  function cikisYap() { if (token) hesapIstegi(wsUrl(), { t: 'cikis', token }); temizle(); }
  return { hazirla, token: () => token, kad: () => kad, temizle, cikisYap, davetHali: () => davetHali };
}
