// Kütüphane "Yer Kapma & Pomodoro": istemci ve sunucunun ortak kuralları (three.js kullanmaz).

// Çalışma alanları: kütüphane binasının önündeki boş alan (yeri scripts ile binaya/yollara çarpmayacak şekilde seçildi)
// r: bankların baktığı yön (binaya doğru)
export const KUTUPHANELER = [
  { ad: 'Merkez Kütüphanesi', x: -249.1, z: -242, r: -1.77 },
  { ad: 'İlhan Varank Kütüphanesi', x: 226.7, z: 430.3, r: -2.45 },
];

// Her alanda 4 bank × 2 kişi; koltuk kimliği = sıra numarası
export const KOLTUKLAR = KUTUPHANELER.flatMap((k, ki) => [-4.5, -1.5, 1.5, 4.5].flatMap((bx) => [-0.55, 0.55].map((sx) => {
  const lx = bx + sx, c = Math.cos(k.r), s = Math.sin(k.r);
  // yerel +x → dünya (cos r, -sin r); yerel +z → (sin r, cos r)
  return { k: ki, x: k.x + lx * c, z: k.z - lx * s, r: k.r };
}))).map((o, id) => ({ id, ...o }));

export const OTUR_YAKIN = 3.5; // koltuğa en fazla bu kadar uzaktan oturulur (m)

// Pomodoro süreleri; test için sunucu POMO_DK / MOLA_DK ile kısaltabilir ve welcome ile bildirir
export const POMO_MS = 25 * 60_000, MOLA_MS = 5 * 60_000;

// t0'dan beri geçen süreye göre: tamamlanan pomodoro, şu anki evre ve evrenin bitmesine kalan
export function pomodoroDurum(gecen, pomo = POMO_MS, mola = MOLA_MS) {
  const g = Math.max(0, gecen);
  const dongu = pomo + mola, n = Math.floor(g / dongu), u = g - n * dongu;
  const odak = u < pomo;
  return { tamam: n + (odak ? 0 : 1), odak, kalan: odak ? pomo - u : dongu - u };
}

export const sure = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
