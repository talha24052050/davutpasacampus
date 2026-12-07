// YTÜ Davutpaşa A Kapısı, güvenlik kulübesi, yaya turnike saçakları, peyzajlı orta refüj
// ve Davutpaşa-YTÜ Metro yaya üst geçidi / spiral rampası.
// Görsel referans: Google Maps Street View (Ağustos 2025, 41.0207, 28.8991); ölçü/yerleşim OSM 904582255 + 724056111.
import * as THREE from 'three';
import { statikBirlestir } from './birlestir.js';
import { orientedRect } from './top-ortak.js';

export const A_KAPISI_OSM = 904582255;

function makeTex(w, h, draw, repeatX = 1, repeatY = 1) {
  const cv = document.createElement('canvas');
  cv.width = w; cv.height = h;
  draw(cv.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeatX !== 1 || repeatY !== 1) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX, repeatY);
  }
  return t;
}

// Brüt beton / taş kaplama dokusu (dikey derzler + üstten yağmur izi)
function betonDoku(base = '#96988f', koyu = '#74776e', derz = true) {
  return makeTex(512, 512, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, koyu);
    gr.addColorStop(0.28, base);
    gr.addColorStop(1, base);
    c.fillStyle = gr;
    c.fillRect(0, 0, W, H);
    let s = 17;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    // Dikey hafif eskitme şeritleri
    for (let i = 0; i < 65; i++) {
      const x = rnd() * W, ww = 4 + rnd() * 20, hh = H * (0.25 + rnd() * 0.75);
      c.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.045)' : 'rgba(255,255,255,0.03)';
      c.fillRect(x, 0, ww, hh);
    }
    // İnce taş dokusu benekleri
    for (let i = 0; i < 900; i++) {
      c.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.045)';
      c.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 3, 2 + rnd() * 3);
    }
    if (derz) {
      c.strokeStyle = 'rgba(40,42,38,0.28)';
      c.lineWidth = 2;
      for (let x = 0; x <= W; x += 128) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
      for (let y = 0; y <= H; y += 128) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    }
  });
}

// Üst monolitik kiriş dokusu (dikey derzler + köşe gönye çizgileri)
function ustKirisDoku() {
  return makeTex(2048, 256, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#5f6359');
    gr.addColorStop(0.25, '#72756b');
    gr.addColorStop(0.85, '#808379');
    gr.addColorStop(1, '#5d6057');
    c.fillStyle = gr;
    c.fillRect(0, 0, W, H);
    let s = 31;
    const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 160; i++) {
      c.fillStyle = rnd() > 0.45 ? 'rgba(20,24,18,0.09)' : 'rgba(255,255,255,0.03)';
      c.fillRect(rnd() * W, 0, 4 + rnd() * 18, H * (0.35 + rnd() * 0.65));
    }
    c.strokeStyle = 'rgba(30,32,28,0.34)';
    c.lineWidth = 3;
    for (let x = 64; x < W; x += 72) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    // İki uçta 45° köşe çerçeve gönye derzi (fotoğraftaki gibi)
    c.strokeStyle = 'rgba(25,28,24,0.55)';
    c.lineWidth = 5;
    c.beginPath(); c.moveTo(0, 0); c.lineTo(145, H); c.moveTo(W, 0); c.lineTo(W - 145, H); c.stroke();
    // İnce üst denizlik çizgisi
    c.fillStyle = '#484b44';
    c.fillRect(0, 0, W, 12);
  });
}

// Yaya geçidi üstündeki kabartma taş yazılı lento ("YILDIZ TEKNİK ÜNİVERSİTESİ")
function yaziLentoDoku() {
  return makeTex(1024, 384, (c, W, H) => {
    c.fillStyle = '#a2a49b';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(45,47,42,0.22)';
    c.lineWidth = 3;
    for (let x = 128; x < W; x += 256) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); }
    c.strokeRect(4, 4, W - 8, H - 8);
    // Üstten kiriş gölgesi
    const sh = c.createLinearGradient(0, 0, 0, 60);
    sh.addColorStop(0, 'rgba(0,0,0,0.22)'); sh.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sh; c.fillRect(0, 0, W, 60);
    // Taş kabartma yazı efekti (alt gölge + açık üst vurgu)
    c.textAlign = 'center'; c.textBaseline = 'middle';
    const yaz = (txt, y, sz, wt = 800) => {
      c.font = `${wt} ${sz}px "Segoe UI", system-ui, sans-serif`;
      c.fillStyle = 'rgba(38,40,35,0.68)'; c.fillText(txt, W / 2 + 3, y + 4);
      c.fillStyle = '#c4c6bd'; c.fillText(txt, W / 2, y);
    };
    yaz('YILDIZ TEKNİK', 136, 74);
    yaz('ÜNİVERSİTESİ', 222, 74);
    yaz('DAVUTPAŞA KAMPÜSÜ', 298, 34, 700);
  });
}

// İç sütun yüzü: üstte kabartma yuvarlak YTÜ arması, ortada "A KAPISI"
function sutunDoku() {
  return makeTex(512, 1024, (c, W, H) => {
    c.fillStyle = '#a1a39a';
    c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(42,45,40,0.25)';
    c.lineWidth = 3;
    for (let y = 170; y < H; y += 170) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    // Üstte yuvarlak kabartma YTÜ arması
    const cx = W / 2, cy = 195, R = 148;
    c.save();
    c.strokeStyle = 'rgba(45,47,42,0.58)'; c.lineWidth = 9;
    c.beginPath(); c.arc(cx + 3, cy + 4, R, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx + 3, cy + 4, R - 26, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = '#c0c2b8'; c.lineWidth = 7;
    c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.stroke();
    c.beginPath(); c.arc(cx, cy, R - 26, 0, Math.PI * 2); c.stroke();
    // Ortada stilize yıldız kabartması
    const yildiz = (ox, oy, fill) => {
      c.fillStyle = fill; c.beginPath();
      for (let i = 0; i < 10; i++) {
        const rr = i % 2 ? 32 : 76, a = -Math.PI / 2 + (i * Math.PI) / 5;
        i ? c.lineTo(cx + ox + Math.cos(a) * rr, cy + oy + Math.sin(a) * rr) : c.moveTo(cx + ox + Math.cos(a) * rr, cy + oy + Math.sin(a) * rr);
      }
      c.closePath(); c.fill();
    };
    yildiz(3, 4, 'rgba(42,45,40,0.58)');
    yildiz(0, 0, '#c2c4ba');
    // Halka etrafında nokta/harf izleri
    c.fillStyle = 'rgba(45,47,42,0.5)';
    for (let i = 0; i < 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      c.beginPath(); c.arc(cx + Math.cos(a) * (R - 13), cy + Math.sin(a) * (R - 13), 4, 0, Math.PI * 2); c.fill();
    }
    c.restore();
    // Ortada "A KAPISI" kabartma yazı
    c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = '800 66px "Segoe UI", system-ui, sans-serif';
    c.fillStyle = 'rgba(38,40,35,0.68)'; c.fillText('A KAPISI', W / 2 + 3, 474);
    c.fillStyle = '#c4c6bd'; c.fillText('A KAPISI', W / 2, 470);
  });
}

// Koyu bilgi panosu + Metro "M" tabelası + sarı/beyaz kaldırım bordürü + siyah kafes korkuluk
function bilgiPanoDoku() {
  return makeTex(256, 384, (c, W, H) => {
    c.fillStyle = '#19212c'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#f2b632'; c.fillRect(0, 0, W, 56);
    c.fillStyle = '#111'; c.font = '800 28px system-ui, sans-serif'; c.textAlign = 'center'; c.fillText('★ YTÜ A KAPISI', W / 2, 38);
    c.fillStyle = '#e5e7eb'; c.font = '600 18px system-ui, sans-serif';
    ['KAMPÜS GİRİŞ KURALLARI', '• Öğrenci/Personel Kartı', '• Ziyaretçi Kaydı', '• Azami Hız 30 km/sa', '• Ring Durağı → 30 m'].forEach((s, i) => c.fillText(s, W / 2, 108 + i * 48));
  });
}

function metroTabelaDoku() {
  return makeTex(256, 512, (c, W, H) => {
    c.fillStyle = '#153b73'; c.fillRect(0, 0, W, H);
    c.fillStyle = '#d62828'; c.beginPath(); c.arc(W / 2, 118, 76, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#fff'; c.font = '900 108px system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', W / 2, 124);
    c.fillStyle = '#f2b632'; c.fillRect(24, 224, W - 48, 6);
    c.fillStyle = '#fff'; c.font = '800 32px system-ui, sans-serif'; c.fillText('DAVUTPAŞA', W / 2, 286);
    c.font = '700 30px system-ui, sans-serif'; c.fillText('YTÜ', W / 2, 336);
    c.fillStyle = '#9cc3e8'; c.font = '700 22px system-ui, sans-serif'; c.fillText('M1A HATTI', W / 2, 405);
    c.fillText('ÜST GEÇİT', W / 2, 444);
  });
}

function korkulukDoku() {
  return makeTex(128, 128, (c, W, H) => {
    c.clearRect(0, 0, W, H);
    c.strokeStyle = '#1d2127';
    c.fillStyle = '#1d2127';
    c.fillRect(0, 0, W, 10);
    c.fillRect(0, H - 10, W, 10);
    c.lineWidth = 6;
    // Geometrik çapraz kafes (Street View spiral rampa korkuluğu)
    c.beginPath();
    c.moveTo(0, 8); c.lineTo(W, H - 8);
    c.moveTo(W, 8); c.lineTo(0, H - 8);
    c.moveTo(W / 2, 8); c.lineTo(W / 2, H - 8);
    c.moveTo(0, H / 2); c.lineTo(W, H / 2);
    c.stroke();
  }, 1, 1);
}

// ---------- 3B Yükseltilmiş Metro Üst Geçidi & Spiral Rampaları ----------
function metroUstGecit(data, heightAt) {
  const g = new THREE.Group();
  const rampalar = (data.roads || []).filter((r) => r.k === 'pedestrian' && r.l >= 2 && r.p.length >= 4 && r.p.some(([x, z]) => x > 600 && z > 490));
  if (!rampalar.length) return g;

  const YESIL = new THREE.MeshLambertMaterial({ color: 0x89b399 }); // Street View pastel nane-yeşil beton alın
  const TABAN = new THREE.MeshLambertMaterial({ color: 0xc9c6bd }); // yürüme yüzeyi
  const KOLON = new THREE.MeshLambertMaterial({ color: 0xe6e3da }); // krem/açık gri beton ayaklar
  const CELIK = new THREE.MeshLambertMaterial({ color: 0xe3e6ea }); // beyaz-açık gri çelik kafes köprü
  const DIREK = new THREE.MeshLambertMaterial({ color: 0x20242a }); // siyah LED aydınlatma direkleri
  const LAMBA = new THREE.MeshBasicMaterial({ color: 0xfff3cf });
  const korkTex = korkulukDoku();
  korkTex.wrapS = THREE.RepeatWrapping;

  const KOPRU_Y = 11.4; // Davutpaşa Cd. (kot ~4.5-6.6 m) üzerinde ~5-7 m geçiş yüksekliği
  const W_DECK = 3.6, H_FASCIA = 0.52, H_RAIL = 1.1;

  // Polylinedan sürekli (ek yeri / boşluk bırakmayan) 3B tabliye + nane-yeşil alın + kafes korkuluk + ayaklar + LED direkler
  function seritGecit(pts, yFn, { kafes = false, direkAra = 11, kolonAra = 10 } = {}) {
    const ornek = [];
    let toplam = 0;
    const kum = [0];
    for (let i = 0; i < pts.length - 1; i++) {
      toplam += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      kum.push(toplam);
    }
    if (toplam < 1) return;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], d = Math.hypot(bx - ax, bz - az);
      const n = Math.max(1, Math.ceil(d / 2.2));
      for (let k = i ? 1 : 0; k <= n; k++) {
        const f = k / n, x = ax + (bx - ax) * f, z = az + (bz - az) * f;
        const s = (kum[i] + d * f) / toplam;
        ornek.push([x, yFn(x, z, s), z, kum[i] + d * f]);
      }
    }
    if (ornek.length < 2) return;

    // Her köşe için yumuşatılmış teğet ve birim normal (dönemeçlerde kama boşluğu ve korkuluk kopması olmaz)
    const norm = ornek.map((_, i) => {
      const [px, , pz] = ornek[Math.max(0, i - 1)], [nx0, , nz0] = ornek[Math.min(ornek.length - 1, i + 1)];
      let dx = nx0 - px, dz = nz0 - pz; const d = Math.hypot(dx, dz) || 1;
      return [-dz / d, dx / d, dx / d, dz / d]; // [nx, nz, tx, tz]
    });

    const addQuad = (arr, idx, p0, p1, p2, p3, uvArr, u0, u1) => {
      const b = arr.length / 3;
      arr.push(...p0, ...p1, ...p2, ...p3);
      idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
      if (uvArr) uvArr.push(u0, 0, u1, 0, u1, 1, u0, 1);
    };
    const buildStrip = (pos, idx, mat, uv = null, shadow = true) => {
      if (!idx.length) return;
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      if (uv) geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      geo.setIndex(idx);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, mat);
      m.castShadow = m.receiveShadow = shadow;
      g.add(m);
    };

    const deckPos = [], deckIdx = [], fasPos = [], fasIdx = [], railPos = [], railUv = [], railIdx = [];
    const hw = W_DECK / 2, fw = hw + 0.16, yBot = -H_FASCIA;
    const rt = korkTex.clone(); rt.needsUpdate = true;
    const RAIL_MAT = new THREE.MeshLambertMaterial({ map: rt, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide });
    const TABAN2 = TABAN.clone(); TABAN2.side = THREE.DoubleSide;
    const YESIL2 = YESIL.clone(); YESIL2.side = THREE.DoubleSide;

    for (let i = 0; i < ornek.length - 1; i++) {
      const [ax, ay, az, sa] = ornek[i], [bx, by, bz, sb] = ornek[i + 1];
      const [anx, anz] = norm[i], [bnx, bnz] = norm[i + 1];
      // Üst yürüme tabliyesi + alt taban
      addQuad(deckPos, deckIdx,
        [ax - anx * hw, ay, az - anz * hw], [bx - bnx * hw, by, bz - bnz * hw],
        [bx + bnx * hw, by, bz + bnz * hw], [ax + anx * hw, ay, az + anz * hw]);
      addQuad(fasPos, fasIdx,
        [ax + anx * fw, ay + yBot, az + anz * fw], [bx + bnx * fw, by + yBot, bz + bnz * fw],
        [bx - bnx * fw, by + yBot, bz - bnz * fw], [ax - anx * fw, ay + yBot, az - anz * fw]);
      // İki yanda sürekli nane-yeşil alın (dış yan, üst dudak, iç yan) + sürekli siyah kafes korkuluk
      for (const sd of [-1, 1]) {
        const aOx = ax + anx * sd * fw, aOz = az + anz * sd * fw, bOx = bx + bnx * sd * fw, bOz = bz + bnz * sd * fw;
        const aIx = ax + anx * sd * hw, aIz = az + anz * sd * hw, bIx = bx + bnx * sd * hw, bIz = bz + bnz * sd * hw;
        addQuad(fasPos, fasIdx, [aOx, ay + yBot, aOz], [bOx, by + yBot, bOz], [bOx, by + 0.08, bOz], [aOx, ay + 0.08, aOz]);
        addQuad(fasPos, fasIdx, [aIx, ay + 0.08, aIz], [bIx, by + 0.08, bIz], [bOx, by + 0.08, bOz], [aOx, ay + 0.08, aOz]);
        addQuad(fasPos, fasIdx, [aIx, ay, aIz], [bIx, by, bIz], [bIx, by + 0.08, bIz], [aIx, ay + 0.08, aIz]);
        // Sürekli korkuluk (köşelerde tam birleşir)
        const rAx = ax + anx * sd * (hw + 0.06), rAz = az + anz * sd * (hw + 0.06);
        const rBx = bx + bnx * sd * (hw + 0.06), rBz = bz + bnz * sd * (hw + 0.06);
        addQuad(railPos, railIdx, [rAx, ay + 0.06, rAz], [rBx, by + 0.06, rBz], [rBx, by + H_RAIL, rBz], [rAx, ay + H_RAIL, rAz], railUv, sa / 1.4, sb / 1.4);
      }
    }
    buildStrip(deckPos, deckIdx, TABAN2, null, true);
    buildStrip(fasPos, fasIdx, YESIL2, null, true);
    buildStrip(railPos, railIdx, RAIL_MAT, railUv, false);

    // Çelik kafes köprü, beton ayaklar ve LED aydınlatma direkleri
    const kutuSeg = (x0, y0, z0, x1, y1, z1, ww, hh, mat) => {
      const len = Math.hypot(x1 - x0, y1 - y0, z1 - z0);
      if (len < 0.05) return;
      const m = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, len + 0.08), mat);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      m.lookAt(x1, y1, z1);
      m.castShadow = true;
      g.add(m);
    };

    let sonKolon = -99, sonDirek = -99;
    for (let i = 0; i < ornek.length - 1; i++) {
      const [ax, ay, az, sa] = ornek[i], [bx, by, bz] = ornek[i + 1];
      const [nx, nz, tx, tz] = norm[i], [bnx, bnz] = norm[i + 1];
      const hd = Math.hypot(bx - ax, bz - az) || 1;

      if (kafes) {
        const H_TRUSS = 2.6;
        for (const sd of [-1, 1]) {
          const aTx = ax + nx * sd * (hw + 0.14), aTz = az + nz * sd * (hw + 0.14);
          const bTx = bx + bnx * sd * (hw + 0.14), bTz = bz + bnz * sd * (hw + 0.14);
          kutuSeg(aTx, ay + H_TRUSS, aTz, bTx, by + H_TRUSS, bTz, 0.16, 0.18, CELIK);
          kutuSeg(aTx, ay + (i % 2 ? 0 : H_TRUSS), aTz, bTx, by + (i % 2 ? H_TRUSS : 0), bTz, 0.1, 0.1, CELIK);
          const dik = new THREE.Mesh(new THREE.BoxGeometry(0.14, H_TRUSS, 0.14), CELIK);
          dik.position.set(aTx, ay + H_TRUSS / 2, aTz); dik.castShadow = true; g.add(dik);
        }
        if (i % 2 === 0) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(W_DECK + 0.42, 0.16, 0.16), CELIK);
          bar.position.set(ax, ay + H_TRUSS, az); bar.rotation.y = Math.atan2(tx, tz); g.add(bar);
        }
      }

      const yer = heightAt(ax, az), yuk = ay - yer;
      if (yuk > 1.2 && sa - sonKolon >= kolonAra) {
        sonKolon = sa;
        if (!kafes) {
          for (const sd of [-0.95, 0.95]) {
            const p = new THREE.Mesh(new THREE.BoxGeometry(0.48, yuk + 0.4, 0.56), KOLON);
            p.position.set(ax + nx * sd, yer + yuk / 2 - 0.25, az + nz * sd);
            p.rotation.y = Math.atan2(tx, tz);
            p.castShadow = p.receiveShadow = true;
            g.add(p);
          }
          const baslik = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.45, 0.65), KOLON);
          baslik.position.set(ax, ay - 0.62, az);
          baslik.rotation.y = Math.atan2(tx, tz);
          g.add(baslik);
        } else {
          const p = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.45, yuk + 0.3, 10), KOLON);
          p.position.set(ax, yer + yuk / 2 - 0.2, az);
          p.castShadow = true;
          g.add(p);
        }
      }

      if (!kafes && sa - sonDirek >= direkAra && hd > 0.1) {
        sonDirek = sa;
        const lx = ax + nx * (hw + 0.14), lz = az + nz * (hw + 0.14);
        const dir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 3.6, 0.08), DIREK);
        dir.position.set(lx, ay + 1.8, lz); g.add(dir);
        const kol = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.07, 0.12), DIREK);
        kol.position.set(lx - nx * 0.35, ay + 3.65, lz - nz * 0.35);
        kol.rotation.y = Math.atan2(-nz, -nx); g.add(kol);
        const isik = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.04, 0.14), LAMBA);
        isik.position.set(lx - nx * 0.55, ay + 3.6, lz - nz * 0.55);
        isik.rotation.y = Math.atan2(-nz, -nx); g.add(isik);
      }
    }
  }

  for (const r of rampalar) {
    const p0 = r.p[0], pN = r.p[r.p.length - 1];
    // Batı spiral rampa ([622.3,514.1] -> [626.1,517], 18 nokta): köprüden A Kapısı yaya yoluna iner
    if (r.p.length === 18 && Math.hypot(p0[0] - 622.3, p0[1] - 514.1) < 3) {
      const bitisY = heightAt(pN[0], pN[1]) + 0.15;
      seritGecit(r.p, (_x, _z, s) => KOPRU_Y + (bitisY - KOPRU_Y) * s, { kafes: false, direkAra: 9, kolonAra: 9 });
    // Doğu spiral rampa ([670,539] -> zemin, 38 nokta)
    } else if (r.p.length >= 30 && Math.hypot(p0[0] - 670, p0[1] - 539) < 4) {
      const bitisY = heightAt(pN[0], pN[1]) + 0.15;
      seritGecit(r.p, (_x, _z, s) => KOPRU_Y + (bitisY - KOPRU_Y) * s, { kafes: false, direkAra: 12, kolonAra: 11 });
    // Ana üst geçit köprüsü ([697.5,673] ... [670,539] ... [622.3,514.1], 19 nokta):
    // İki paralel yol aynı köprüde (biri 697.5, diğeri 697.9); yalnız birini çiz
    } else if (r.p.length === 19 && Math.hypot(pN[0] - 622.3, pN[1] - 514.1) < 3) {
      // Köprü [670,539]..[622.3,514.1] arası çelik kafesli; güney metro istasyonu kolu düz korkuluklu
      const ayrim = r.p.findIndex(([x, z]) => Math.hypot(x - 670, z - 539) < 3);
      if (ayrim > 0) {
        seritGecit(r.p.slice(0, ayrim + 1), (x, z) => Math.max(KOPRU_Y, heightAt(x, z) + 3.8), { kafes: false, direkAra: 16, kolonAra: 16 });
        seritGecit(r.p.slice(ayrim), () => KOPRU_Y, { kafes: true, kolonAra: 24 });
      } else {
        seritGecit(r.p, () => KOPRU_Y, { kafes: true, kolonAra: 24 });
      }
    }
  }
  return statikBirlestir(g);
}

// ---------- A Kapısı Ana Giriş Portalı + Güvenlik + Turnike + Peyzaj ----------
export function createAKapisi({ scene, world, data }) {
  const gate = (data.buildings || []).find((b) => b.id === A_KAPISI_OSM);
  if (!gate) return null;

  const r = orientedRect(gate.p);
  const y0 = world.heightAt(r.x, r.z);
  const root = new THREE.Group();
  root.position.set(r.x, y0, r.z);
  root.rotation.y = -r.a; // yerel +x = u (GGB->KKD, 38.9 m), yerel +z = v (kampüs içi -> dış / doğu)

  const L = r.L, W = r.W; // ~38.87 m × ~4.96 m
  const H_ALT = 7.8, H_UST = 10.2, H_YAYA = 5.2;
  const cu = Math.cos(r.a), su = Math.sin(r.a);
  const toWorld = (u, v) => [r.x + u * cu - v * su, r.z + u * su + v * cu];
  const localY = (u, v) => world.heightAt(...toWorld(u, v)) - y0;

  // Malzemeler
  const betonT = betonDoku('#96988f', '#74776e', true);
  const betonMat = new THREE.MeshLambertMaterial({ map: betonT });
  const betonKoyu = new THREE.MeshLambertMaterial({ map: betonDoku('#6f7269', '#5a5d55', false) });
  const ustKirisMat = new THREE.MeshLambertMaterial({ map: ustKirisDoku() });
  const yaziMat = new THREE.MeshLambertMaterial({ map: yaziLentoDoku() });
  const sutunMat = new THREE.MeshLambertMaterial({ map: sutunDoku() });
  const koyuMetal = new THREE.MeshLambertMaterial({ color: 0x262a30 });
  const celik = new THREE.MeshLambertMaterial({ color: 0xb6bdc4 });
  const beyaz = new THREE.MeshLambertMaterial({ color: 0xe6e7e2 });
  const cam = new THREE.MeshLambertMaterial({ color: 0x1e2d3b, transparent: true, opacity: 0.72 });
  const sari = new THREE.MeshLambertMaterial({ color: 0xf0be2e });
  const kirmizi = new THREE.MeshLambertMaterial({ color: 0xd6362c });
  const turuncu = new THREE.MeshLambertMaterial({ color: 0xf06b20 });
  const cim = new THREE.MeshLambertMaterial({ color: 0x5c8b43 });
  const cali = new THREE.MeshLambertMaterial({ color: 0x8ea63b, flatShading: true });
  const camAgac = new THREE.MeshLambertMaterial({ color: 0x2f6338, flatShading: true });
  const panoMat = new THREE.MeshBasicMaterial({ map: bilgiPanoDoku() });
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xfff5d6 });

  const box = (w, h, d, mat, x, y, z, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = m.receiveShadow = shadow;
    root.add(m);
    return m;
  };

  // 1. Dış taşıyıcı ayaklar (güney/sol ve kuzey/sağ: 3.0 m genişlik, temel yamaçta gömülü)
  const AYAK_W = 3.0, IC_SUTUN_W = 2.1;
  box(AYAK_W, H_ALT + 1.2, W, betonMat, -L / 2 + AYAK_W / 2, H_ALT / 2 - 0.6, 0);
  box(AYAK_W, H_ALT + 1.2, W, betonMat, L / 2 - AYAK_W / 2, H_ALT / 2 - 0.6, 0);

  // 2. Üst monolitik kiriş (tam 38.87 m açıklık, 7.8..10.2 m, ön/arka yüz özel dokulu)
  const kirisH = H_UST - H_ALT;
  const kirisMats = [betonKoyu, betonKoyu, betonKoyu, betonKoyu, ustKirisMat, ustKirisMat];
  box(L + 0.1, kirisH, W + 0.12, kirisMats, 0, H_ALT + kirisH / 2, 0);
  // İnce koyu üst harpuşta (coping) + alt gölge tavanı
  box(L + 0.25, 0.14, W + 0.26, koyuMetal, 0, H_UST + 0.07, 0);
  box(L - 0.2, 0.08, W - 0.2, koyuMetal, 0, H_ALT - 0.04, 0, false);

  // 3. İki iç sütun (araç şeritlerinin iki yanında; ön/arka yüzlerde kabartma YTÜ arması + "A KAPISI")
  // Güney iç sütun: u = -12.63..-10.53 (merkez -11.58), Kuzey iç sütun: u = +9.37..+11.47 (merkez +10.42)
  const S_IC = -11.58, N_IC = 10.42;
  const icSutunMats = [betonMat, betonMat, betonMat, betonMat, sutunMat, sutunMat];
  for (const cx of [S_IC, N_IC]) {
    box(IC_SUTUN_W, H_ALT + 0.5, W - 0.35, icSutunMats, cx, H_ALT / 2 - 0.25, 0);
    // Alt kısımda koyu bilgi panosu (dış yüzde)
    box(0.85, 1.35, 0.08, [koyuMetal, koyuMetal, koyuMetal, koyuMetal, panoMat, koyuMetal], cx, 1.35, W / 2 - 0.12, false);
  }

  // 4. İki yaya geçidi üstündeki kabartma yazılı lento ("YILDIZ TEKNİK ÜNİVERSİTESİ")
  const lentoMats = [betonMat, betonMat, betonMat, betonMat, yaziMat, yaziMat];
  const sSpan = (S_IC - IC_SUTUN_W / 2) - (-L / 2 + AYAK_W); // ~3.8 m
  const sMid = (-L / 2 + AYAK_W + S_IC - IC_SUTUN_W / 2) / 2;
  box(sSpan + 0.1, H_ALT - H_YAYA, W - 0.55, lentoMats, sMid, (H_YAYA + H_ALT) / 2, 0);

  const nSpan = (L / 2 - AYAK_W) - (N_IC + IC_SUTUN_W / 2); // ~4.96 m
  const nMid = (N_IC + IC_SUTUN_W / 2 + L / 2 - AYAK_W) / 2;
  box(nSpan + 0.1, H_ALT - H_YAYA, W - 0.55, lentoMats, nMid, (H_YAYA + H_ALT) / 2, 0);

  // 5. Yaya saçakları + paslanmaz turnikeler (her iki yaya geçidinde; ortada geçiş boşluğu açık)
  function yayaTurnikeAlani(cx, gen, doguUzat = 2.6) {
    // Koyu antrasit düz saçak (y = 3.0 m)
    const sacakD = W + doguUzat + 1.4;
    const sacakZ = (doguUzat - 1.4) / 2;
    box(gen + 0.6, 0.18, sacakD, koyuMetal, cx, 3.05, sacakZ);
    // Altında ince LED şerit
    box(gen - 0.4, 0.04, 0.12, ledMat, cx, 2.94, sacakZ + 0.6, false);
    // Saçak yan direkleri
    for (const sx of [-gen / 2 + 0.12, gen / 2 - 0.12]) {
      for (const sz of [sacakZ - sacakD / 2 + 0.3, sacakZ + sacakD / 2 - 0.3]) {
        box(0.1, 3.0, 0.1, koyuMetal, cx + sx, 1.5, sz);
      }
    }
    // Paslanmaz turnike kabinleri (yaya geçişini ortadan tıkamayacak aralıklarla)
    const adet = gen > 4.2 ? 4 : 3;
    for (let i = 0; i < adet; i++) {
      const tx = cx - gen / 2 + 0.45 + (i * (gen - 0.9)) / (adet - 1);
      box(0.22, 0.98, 1.05, celik, tx, 0.49, 0.3);
      box(0.24, 0.06, 1.07, koyuMetal, tx, 0.99, 0.3, false); // kart okuyucu üst kapağı
      if (i < adet - 1) { // tripod kolu (görsel)
        box(0.38, 0.03, 0.03, celik, tx + 0.24, 0.82, 0.3, false);
      }
    }
  }
  yayaTurnikeAlani(sMid, sSpan - 0.2, 2.2);
  yayaTurnikeAlani(nMid, nSpan - 0.2, 4.2); // kuzey taraf metroya doğru uzanan daha uzun saçak

  // 6. Merkez Güvenlik Adası + Güvenlik Kulübesi + Araç Bariyerleri (u = -1.6 m, eğime paralel pürüzsüz şerit)
  const ADA_X = -1.6;
  const egimA = Math.atan2(localY(ADA_X, 17) - localY(ADA_X, -4.5), 21.5);
  // Pürüzsüz eğimli orta ada gövdesi ve çim şeridi (asfalt +0.15 m'nin üstünde: z-fighting ve basamak yok)
  const adaB = box(3.15, 0.5, 22.0, betonMat, ADA_X, (localY(ADA_X, -4.5) + localY(ADA_X, 17.5)) / 2 + 0.08, 6.5, false);
  adaB.rotation.x = -egimA;
  const cimB = box(2.75, 0.1, 14.0, cim, ADA_X, (localY(ADA_X, 3.0) + localY(ADA_X, 17.0)) / 2 + 0.36, 10.0, false);
  cimB.rotation.x = -egimA;
  for (let z = -4.0; z <= 17.0; z += 1.0) {
    const gy = localY(ADA_X, z), m = Math.floor(z) % 2 === 0 ? sari : beyaz;
    const k1 = box(0.18, 0.28, 0.98, m, ADA_X - 1.6, gy + 0.26, z, false); k1.rotation.x = -egimA;
    const k2 = box(0.18, 0.28, 0.98, m, ADA_X + 1.6, gy + 0.26, z, false); k2.rotation.x = -egimA;
  }
  for (let z = 4.2; z <= 15.5; z += 2.3) {
    const gy = localY(ADA_X, z);
    const b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.55, 0), cali);
    b.position.set(ADA_X + ((Math.round(z) * 3) % 2 ? 0.3 : -0.3), gy + 0.72, z); b.scale.set(1.2, 0.75, 1.2); b.castShadow = true; root.add(b);
  }

  // Güvenlik Kulübesi (merkez ada üzerinde, kapı hizasında: 2.3 m × 4.5 m × 3.1 m)
  const KB_Z = -1.8, kbY = localY(ADA_X, KB_Z);
  box(2.3, 1.5, 4.5, beyaz, ADA_X, kbY + 0.45, KB_Z);              // alt gövde (temel eğime gömülü)
  box(2.26, 1.35, 4.46, cam, ADA_X, kbY + 1.88, KB_Z, false);       // panoramik cam bandı
  for (const sx of [-1.14, 1.14]) for (const sz of [-2.22, -0.7, 0.7, 2.22]) box(0.08, 1.4, 0.08, koyuMetal, ADA_X + sx, kbY + 1.88, KB_Z + sz, false);
  box(2.32, 0.25, 4.52, koyuMetal, ADA_X, kbY + 2.68, KB_Z);        // üst alın
  box(2.95, 0.22, 5.2, koyuMetal, ADA_X, kbY + 2.92, KB_Z);         // taşkın düz çatı
  box(2.75, 0.08, 5.0, beyaz, ADA_X, kbY + 3.06, KB_Z, false);
  // Kulübe önünde beyaz bilgilendirme tabelası
  const tbY = localY(ADA_X, KB_Z + 2.8);
  box(0.06, 1.6, 0.06, koyuMetal, ADA_X, tbY + 0.9, KB_Z + 2.8);
  box(1.1, 0.7, 0.06, beyaz, ADA_X, tbY + 1.55, KB_Z + 2.8, false);

  // Otomatik araç bariyerleri (araçlar/ring rahat geçsin diye açık/yukarı kalkık konumda + trafik konileri)
  for (const [bx, dir] of [[ADA_X - 1.45, -1], [ADA_X + 1.45, 1]]) {
    const by = localY(bx, 0.4);
    box(0.32, 1.15, 0.32, koyuMetal, bx, by + 0.65, 0.4);
    box(0.34, 0.14, 0.34, turuncu, bx, by + 1.28, 0.4, false);
    // Kırmızı-beyaz çizgili bariyer kolu (68° açık; menteşe kutunun ön yanından çıkar)
    const kolG = new THREE.Group();
    kolG.position.set(bx + dir * 0.16, by + 1.08, 0.58);
    kolG.rotation.z = dir * -1.18;
    for (let i = 0; i < 6; i++) {
      const seg = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.08, 0.05), i % 2 ? kirmizi : beyaz);
      seg.position.x = dir * (0.34 + i * 0.65);
      kolG.add(seg);
    }
    root.add(kolG);
  }
  // Turuncu trafik konileri (kulübe kenarında, fotoğraftaki gibi)
  for (const [cx, cz] of [[ADA_X - 2.2, 0.8], [ADA_X - 2.3, -1.6], [ADA_X + 2.2, 0.8], [ADA_X + 2.3, -1.8], [ADA_X + 2.4, -4.5]]) {
    const k = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.55, 8), turuncu);
    k.position.set(cx, localY(cx, cz) + 0.28, cz); root.add(k);
  }

  // 7. Yol kenarı alçak metal korkuluklar ve kampüs içi sol duvar afiş panosu
  for (const [gx, gz0, gz1] of [[S_IC + 1.25, -4, 4], [N_IC - 1.25, -4, 4]]) {
    for (let z = gz0; z < gz1; z += 1.6) {
      const z2 = Math.min(gz1, z + 1.6), y1 = localY(gx, z), y2 = localY(gx, z2), ym = (y1 + y2) / 2;
      box(0.06, 0.95, 0.06, celik, gx, y1 + 0.48, z, false);
      box(0.06, 0.06, z2 - z + 0.04, celik, gx, ym + 0.92, (z + z2) / 2, false);
      box(0.05, 0.05, z2 - z + 0.04, celik, gx, ym + 0.52, (z + z2) / 2, false);
    }
    box(0.06, 0.95, 0.06, celik, gx, localY(gx, gz1) + 0.48, gz1, false);
  }
  // Kampüs içi sol afiş panosu (Street View Step 39'da sol iç ayağın arkasında görünen pano)
  const afY = localY(S_IC - 1.2, -8.5);
  box(0.12, 2.2, 3.6, koyuMetal, S_IC - 1.2, afY + 1.6, -8.5);
  box(0.14, 1.9, 3.3, beyaz, S_IC - 1.16, afY + 1.6, -8.5, false);

  // 8. Doğu giriş meydanı peyzajlı çiçeklik adası (spiral rampa önü, alçak siyah çit + çalı/serviler)
  const peyWorld = new THREE.Group();
  const [px, pz] = toWorld(10.5, 22.0);
  const py = world.heightAt(px, pz);
  peyWorld.position.set(px, py, pz);
  peyWorld.rotation.y = -r.a;
  const pb = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; peyWorld.add(o); };
  pb(8.4, 1.15, 4.6, betonMat, 0, -0.22, 0); // temel yamaçta gömülü
  pb(7.9, 0.1, 4.1, cim, 0, 0.38, 0);
  // Alçak siyah çevre çiti
  for (const sz of [-2.25, 2.25]) pb(8.3, 0.05, 0.05, koyuMetal, 0, 0.75, sz);
  for (const sx of [-4.15, 4.15]) pb(0.05, 0.05, 4.5, koyuMetal, sx, 0.75, 0);
  for (let x = -4.1; x <= 4.11; x += 1.35) for (const sz of [-2.25, 2.25]) pb(0.05, 0.55, 0.05, koyuMetal, x, 0.52, sz);
  // Konik serviler ve sarı-yeşil çalılar
  for (const [cx, cz, h] of [[-2.6, -0.4, 3.2], [0.2, 0.5, 3.6], [2.7, -0.3, 3.0]]) {
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(0.75, h, 8), camAgac);
    c1.position.set(cx, 0.4 + h / 2, cz); c1.castShadow = true; peyWorld.add(c1);
  }
  for (const [cx, cz] of [[-1.2, 0.8], [1.4, -0.7], [-3.2, 0.9], [3.1, 0.8], [-0.4, -0.9]]) {
    const sh = new THREE.Mesh(new THREE.DodecahedronGeometry(0.65, 0), cali);
    sh.position.set(cx, 0.72, cz); sh.scale.set(1.2, 0.75, 1.1); sh.castShadow = true; peyWorld.add(sh);
  }
  scene.add(statikBirlestir(peyWorld));

  // 9. Metro "M" yönlendirme totemi (batı spiral rampa ayağının yanında)
  const mx = 626.8, mz = 513.2, my = world.heightAt(mx, mz);
  const totem = new THREE.Group();
  totem.position.set(mx, my, mz);
  totem.rotation.y = -r.a;
  const tMat = new THREE.MeshBasicMaterial({ map: metroTabelaDoku() });
  const tBox = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.2, 0.22), [koyuMetal, koyuMetal, koyuMetal, koyuMetal, tMat, tMat]);
  tBox.position.y = 2.6; tBox.castShadow = true; totem.add(tBox);
  const tDir = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.6, 0.18), koyuMetal);
  tDir.position.y = 0.8; totem.add(tDir);
  scene.add(totem);

  const gateMesh = statikBirlestir(root);
  gateMesh.userData.hepGorunur = true;
  scene.add(gateMesh);
  const metroMesh = metroUstGecit(data, world.heightAt);
  metroMesh.userData.hepGorunur = true;
  scene.add(metroMesh);

  // 10. Çarpışma kutuları: yalnızca 4 beton ayak + merkez güvenlik kulübesi
  // (Araç şeritleri ve yaya geçitleri tamamen açık; 41AT ring otobüsü de rahatça geçer)
  const col = (u, v, hw, hd, top) => {
    const [wx, wz] = toWorld(u, v);
    world.addBoxCollider?.(wx, wz, hw, hd, -r.a, y0 + top);
  };
  col(-L / 2 + AYAK_W / 2, 0, AYAK_W / 2, W / 2, H_UST + 0.3);
  col(L / 2 - AYAK_W / 2, 0, AYAK_W / 2, W / 2, H_UST + 0.3);
  col(S_IC, 0, IC_SUTUN_W / 2, (W - 0.35) / 2, H_ALT + 0.3);
  col(N_IC, 0, IC_SUTUN_W / 2, (W - 0.35) / 2, H_ALT + 0.3);
  col(ADA_X, KB_Z, 1.25, 2.35, 3.3);

  // Gezi menüsü ve 3B yüzen etiket (kapının 23 m doğusundan doğrudan A Kapısı'na bakarak doğ)
  const [tpX, tpZ] = toWorld(2.5, 23.0);
  const tpYaw = Math.atan2(tpX - r.x, tpZ - r.z);
  world.labels.push({ name: '🏛️ A Kapısı', x: r.x, z: r.z, y: y0 + H_UST + 2.2 });
  world.places.push({ name: '🏛️ A Kapısı', x: tpX, z: tpZ, yaw: tpYaw });
  world.places.sort((a, b) => a.name.localeCompare(b.name, 'tr'));

  return { x: r.x, z: r.z, y: y0, tp: [tpX, tpZ] };
}
