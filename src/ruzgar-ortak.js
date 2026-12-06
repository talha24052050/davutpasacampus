// Davutpaşa Rüzgârı / Fırtınası: sunucu ve istemcinin ortak zamanlama ve şiddet hesabı (three.js kullanmaz).
// Koordinat kuralı: rüzgârın ittiği yön (wx, wz) = (sin(dir), cos(dir)); Kuzey = -Z, Doğu = +X.

export const FIRTINA_ARALIK_MS = [10 * 60_000, 15 * 60_000]; // ortalama ~12,5 dk
export const FIRTINA_SURE_MS = [60_000, 120_000];            // 60–120 sn

// Rüzgârın geldiği yöne göre geleneksel İstanbul rüzgâr adları (Kuzey'den saat yönünde)
const YONLER = [
  ['K', 'Yıldız'],
  ['KD', 'Poyraz'],
  ['D', 'Gün Doğusu'],
  ['GD', 'Keşişleme'],
  ['G', 'Kıble'],
  ['GB', 'Lodos'],
  ['B', 'Gün Batısı'],
  ['KB', 'Karayel'],
];

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (u) => { const t = clamp(u, 0, 1); return t * t * (3 - 2 * t); };

// dir: rüzgârın estiği (ittiği) yön açısı; adı ise rüzgârın geldiği yöne göre verilir
export function ruzgarYonuAdi(dir) {
  const wx = Math.sin(dir), wz = Math.cos(dir);
  const deg = ((Math.atan2(-wx, wz) * 180) / Math.PI + 360) % 360;
  const [kisa, ad] = YONLER[Math.round(deg / 45) % 8];
  return { kisa, ad, etiket: `${kisa} · ${ad}`, derece: Math.round(deg) };
}

export function firtinaUret(id, startMs, opts = {}) {
  const rnd = opts.rnd || Math.random;
  const [minS, maxS] = FIRTINA_SURE_MS;
  const sure = Number.isFinite(opts.sureMs) && opts.sureMs > 1000
    ? Math.round(opts.sureMs)
    : Math.round(minS + rnd() * (maxS - minS));
  const dir = Number.isFinite(opts.dir)
    ? opts.dir
    : Math.round(rnd() * Math.PI * 2 * 1000) / 1000;
  const power = Number.isFinite(opts.power)
    ? clamp(opts.power, 0.4, 1.2)
    : Math.round((0.78 + rnd() * 0.22) * 100) / 100;
  const seed = Number.isInteger(opts.seed) ? opts.seed : 1 + Math.floor(rnd() * 99999);
  return { id, start: Math.round(startMs), end: Math.round(startMs + sure), dir, power, seed };
}

export function firtinaTemizle(s) {
  if (!s || typeof s !== 'object') return null;
  const { id, start, end, dir, power, seed } = s;
  if (!Number.isInteger(id) || id < 1) return null;
  if (![start, end, dir, power].every((v) => typeof v === 'number' && Number.isFinite(v))) return null;
  if (end <= start || end - start > 10 * 60_000) return null;
  return {
    id,
    start: Math.round(start),
    end: Math.round(end),
    dir: Math.atan2(Math.sin(dir), Math.cos(dir)),
    power: clamp(power, 0.2, 1.3),
    seed: Number.isInteger(seed) ? seed : 1,
  };
}

// Verilen anda (nowMs) fırtınanın yumuşatılmış zarfını, hamlelerini (gust) ve anlık yönünü hesapla
export function ruzgarHesapla(storm, nowMs) {
  if (!storm || nowMs < storm.start || nowMs >= storm.end) {
    return { active: false, strength: 0, env: 0, gust: 0, dir: 0, wx: 0, wz: 0, kmh: 0 };
  }
  const dur = Math.max(1000, storm.end - storm.start);
  const elapsed = nowMs - storm.start, rem = storm.end - nowMs;
  const rampIn = Math.min(12_000, dur * 0.22);
  const rampOut = Math.min(14_000, dur * 0.25);
  const env = smooth(elapsed / rampIn) * smooth(rem / rampOut);

  const t = elapsed / 1000;
  const s = storm.seed || 1;
  const p1 = (s % 97) * 0.13, p2 = (s % 53) * 0.29, p3 = (s % 31) * 0.47, p4 = (s % 71) * 0.19;

  // Ana rüzgâr + çok katmanlı hamleler (gust)
  const w1 = Math.sin(t * 0.83 + p1);
  const w2 = Math.sin(t * 1.97 + p2);
  const w3 = Math.sin(t * 3.61 + p3);
  const surge = Math.pow(0.5 + 0.5 * Math.sin(t * 0.43 + p4), 3); // sert sağanak hamleleri
  const gust = env * storm.power * Math.max(0, 0.15 * w1 + 0.10 * w2 + 0.06 * w3 + 0.36 * surge);
  const base = env * storm.power * (0.68 + 0.10 * w1);
  const strength = clamp(base + gust, 0, 1.22);

  // Hamlelerle hafifçe salınan rüzgâr yönü
  const dir = storm.dir + 0.14 * Math.sin(t * 0.57 + p2) + 0.06 * Math.sin(t * 1.73 + p3);
  const wx = Math.sin(dir), wz = Math.cos(dir);
  const kmh = Math.round(strength * 68);
  return { active: true, strength, env, gust, dir, wx, wz, kmh };
}

// Sunucu (veya tek kişilik istemci) için rastgele fırtına zamanlayıcısı
export function createStormScheduler({ onChange, immediate = false, delayMs, durationMs, intervalMs, now = Date.now } = {}) {
  let current = null;
  let nextId = 1;
  let startTimer = null, endTimer = null;

  const randWait = () => {
    if (Number.isFinite(intervalMs) && intervalMs >= 500) return Math.round(intervalMs);
    if (immediate) return 12_000;
    const [a, b] = FIRTINA_ARALIK_MS;
    return Math.round(a + Math.random() * (b - a));
  };

  function scheduleNext(first = false) {
    clearTimeout(startTimer);
    const wait = first
      ? (Number.isFinite(delayMs) && delayMs >= 0 ? Math.round(delayMs) : immediate ? 1200 : randWait())
      : randWait();
    startTimer = setTimeout(startStorm, wait);
    startTimer.unref?.();
  }

  function startStorm() {
    clearTimeout(endTimer);
    const t0 = now();
    current = firtinaUret(nextId++, t0, { sureMs: durationMs });
    onChange?.(current);
    endTimer = setTimeout(() => {
      current = null;
      onChange?.(null);
      scheduleNext(false);
    }, Math.max(500, current.end - t0));
    endTimer.unref?.();
  }

  scheduleNext(true);

  return {
    get() {
      if (current && now() >= current.end) current = null;
      return current;
    },
    triggerNow(sureMs) {
      clearTimeout(startTimer);
      const prev = durationMs;
      if (Number.isFinite(sureMs)) durationMs = sureMs;
      startStorm();
      durationMs = prev;
      return current;
    },
    stop() {
      clearTimeout(startTimer);
      clearTimeout(endTimer);
      current = null;
    },
  };
}
