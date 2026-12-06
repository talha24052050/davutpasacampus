// YTÜ SKS yemek listesini çeker ve sadeleştirir (sunucu ve GitHub Pages derlemesi kullanır).
// Kaynak: https://sks.yildiz.edu.tr/yemek-menusu sayfasının kullandığı /api/food-menu
const API = 'https://sks.yildiz.edu.tr/api/food-menu';

const satirlar = (html) => String(html || '')
  .split(/<\/p>|<br\s*\/?>/i)
  .map((s) => s.replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim())
  .filter(Boolean)
  .slice(0, 8);

async function ay(yil, ay) {
  const q = new URLSearchParams({ type: 'student_food_menu', list_date: `${yil}${String(ay).padStart(2, '0')}`, sort_by: 'date_asc' });
  const r = await fetch(`${API}?${q}`, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`SKS ${r.status}`);
  const a = await r.json();
  if (!Array.isArray(a)) throw new Error('SKS biçimi beklenmedik');
  return a.map((o) => ({ tarih: o.date, gun: o.date2, ogle: satirlar(o.lunch_menu), ogleV: satirlar(o.lunch2_menu), aksam: satirlar(o.dinner_menu), aksamV: satirlar(o.dinner2_menu) }))
    .filter((o) => /^\d\d-\d\d-\d{4}$/.test(o.tarih) && (o.ogle.length || o.aksam.length));
}

// Bu ay ve gelecek ay (ay sonunda boş kalmasın)
export async function yemekCek(simdi = new Date()) {
  const y = simdi.getFullYear(), m = simdi.getMonth() + 1;
  const [a, b] = await Promise.allSettled([ay(y, m), ay(m === 12 ? y + 1 : y, m === 12 ? 1 : m + 1)]);
  if (a.status === 'rejected' && b.status === 'rejected') throw a.reason;
  return { kaynak: 'sks.yildiz.edu.tr', alindi: new Date().toISOString(), gunler: [...(a.value || []), ...(b.value || [])] };
}
