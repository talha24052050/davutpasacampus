// Ortabahçe bölge hakimiyeti alanı: dalgalanan bayrak direği, çift yüzlü dijital skor tabelası ve çevre ışıkları.
import * as THREE from 'three';
import { FAKULTELER, FAKULTE_MAP, ORTABAHCE_MERKEZ } from './fakulte-ortak.js';

const BOS_RENK = '#64748b';
const YARISANLAR = FAKULTELER.filter((f) => f.sayilir);

function yuvarlakKutu(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function createOrtabahce({ root, heightAt, colliders }) {
  const { x: cx, z: cz } = ORTABAHCE_MERKEZ;
  const y0 = heightAt(cx, cz) - 0.08;
  const g = new THREE.Group();
  g.position.set(cx, y0, cz);
  root.add(g);

  // Ortak vurgu malzemeleri: sahip fakülte değişince rengi güncellenir
  const accentMat = new THREE.MeshBasicMaterial({ color: BOS_RENK });
  const haloMat = new THREE.MeshBasicMaterial({ color: BOS_RENK, transparent: true, opacity: 0.32, depthWrite: false });
  const tasMat = new THREE.MeshLambertMaterial({ color: 0xc9bda6 });
  const koyuMetal = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.65 });
  const parlakMetal = new THREE.MeshStandardMaterial({ color: 0xdde4ec, roughness: 0.25, metalness: 0.78 });

  // Taş meydan tabanı ve ışıklı çevre halkası
  const taban = new THREE.Mesh(new THREE.CylinderGeometry(5.3, 5.55, 0.22, 36).translate(0, 0.11, 0), tasMat);
  taban.receiveShadow = true;
  const halka = new THREE.Mesh(new THREE.TorusGeometry(5.32, 0.065, 8, 48).rotateX(Math.PI / 2).translate(0, 0.22, 0), accentMat);
  g.add(taban, halka);

  // Çevre ışıkları: meydan etrafında 8 ışıklı baba + gerçek nokta ışık
  const babaGovdeGeo = new THREE.CylinderGeometry(0.09, 0.11, 0.72, 10).translate(0, 0.56, 0);
  const babaIsikGeo = new THREE.CylinderGeometry(0.125, 0.105, 0.28, 12).translate(0, 1.05, 0);
  const babaSapkaGeo = new THREE.ConeGeometry(0.17, 0.1, 12).translate(0, 1.24, 0);
  const haleGeo = new THREE.CircleGeometry(0.62, 16).rotateX(-Math.PI / 2).translate(0, 0.23, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(a) * 4.95, bz = Math.sin(a) * 4.95;
    const bg = new THREE.Group();
    bg.position.set(bx, 0, bz);
    const post = new THREE.Mesh(babaGovdeGeo, koyuMetal);
    post.castShadow = true;
    bg.add(post, new THREE.Mesh(babaIsikGeo, accentMat), new THREE.Mesh(babaSapkaGeo, koyuMetal), new THREE.Mesh(haleGeo, haloMat));
    g.add(bg);
  }
  const cevreIsigi = new THREE.PointLight(BOS_RENK, 4.2, 34, 1.3);
  cevreIsigi.position.set(0, 4.6, 1.2);
  g.add(cevreIsigi);

  // ---------- Bayrak direği ve dalgalanan bayrak ----------
  const PX = -2.4, DIREK_H = 7.5;
  const kaide = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.68, 0.62, 14).translate(PX, 0.42, 0), tasMat);
  const kaideHalka = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.1, 16).translate(PX, 0.74, 0), accentMat);
  const direk = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.11, DIREK_H, 14).translate(PX, DIREK_H / 2 + 0.6, 0), parlakMetal);
  const alem = new THREE.Mesh(new THREE.SphereGeometry(0.19, 14, 10).translate(PX, DIREK_H + 0.75, 0), accentMat);
  kaide.castShadow = direk.castShadow = true;
  kaide.receiveShadow = true;
  g.add(kaide, kaideHalka, direk, alem);

  const BW = 3.0, BH = 1.85;
  const bayrakCv = document.createElement('canvas');
  bayrakCv.width = 512; bayrakCv.height = 320;
  const bayrakCtx = bayrakCv.getContext('2d');
  const bayrakTex = new THREE.CanvasTexture(bayrakCv);
  bayrakTex.colorSpace = THREE.SRGBColorSpace;
  const bayrakGeo = new THREE.PlaneGeometry(BW, BH, 18, 10);
  bayrakGeo.translate(BW / 2, 0, 0); // sol kenar direğe sabit
  const bayrakMat = new THREE.MeshStandardMaterial({
    map: bayrakTex, emissive: 0xffffff, emissiveMap: bayrakTex, emissiveIntensity: 0.32,
    roughness: 0.55, metalness: 0.05, side: THREE.FrontSide,
  });
  const bayrak = new THREE.Mesh(bayrakGeo, bayrakMat);
  bayrak.position.set(PX + 0.07, DIREK_H + 0.42 - BH / 2, 0);
  bayrak.castShadow = true;
  // Arka yüz: aynı köşeler (dalgalanma ortak), yatayda ters UV; yazı arkadan da düz okunur
  const arkaGeo = new THREE.BufferGeometry();
  arkaGeo.setIndex(bayrakGeo.index); arkaGeo.setAttribute('position', bayrakGeo.attributes.position); arkaGeo.setAttribute('normal', bayrakGeo.attributes.normal);
  const uvA = bayrakGeo.attributes.uv.array.slice(); for (let i = 0; i < uvA.length; i += 2) uvA[i] = 1 - uvA[i];
  arkaGeo.setAttribute('uv', new THREE.BufferAttribute(uvA, 2));
  const bayrakArka = new THREE.Mesh(arkaGeo, bayrakMat.clone()); bayrakArka.material.side = THREE.BackSide;
  bayrakArka.position.copy(bayrak.position);
  g.add(bayrak, bayrakArka);

  // ---------- Dijital skor tabelası (iki yüzlü LED ekran) ----------
  const SX = 1.65, TW = 4.3, TH = 2.8, TY = 2.82;
  for (const dx of [-1.65, 1.65]) {
    const ayak = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, TY + TH / 2 - 0.2, 10).translate(SX + dx, (TY + TH / 2) / 2, 0), koyuMetal);
    const pabuç = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.56).translate(SX + dx, 0.28, 0), tasMat);
    ayak.castShadow = true;
    g.add(ayak, pabuç);
  }
  const kasa = new THREE.Mesh(new THREE.BoxGeometry(TW, TH, 0.34).translate(SX, TY, 0), koyuMetal);
  const cerceve = new THREE.Mesh(new THREE.BoxGeometry(TW + 0.14, TH + 0.14, 0.26).translate(SX, TY, 0), accentMat);
  kasa.castShadow = true;
  g.add(kasa, cerceve);

  const tabelaCv = document.createElement('canvas');
  tabelaCv.width = 768; tabelaCv.height = 500;
  const tabelaCtx = tabelaCv.getContext('2d');
  const tabelaTex = new THREE.CanvasTexture(tabelaCv);
  tabelaTex.colorSpace = THREE.SRGBColorSpace;
  const ekranMat = new THREE.MeshBasicMaterial({ map: tabelaTex });
  const ekranGeo = new THREE.PlaneGeometry(TW - 0.18, TH - 0.18);
  const ekranOn = new THREE.Mesh(ekranGeo, ekranMat);
  ekranOn.position.set(SX, TY, 0.175);
  const ekranArka = new THREE.Mesh(ekranGeo, ekranMat);
  ekranArka.position.set(SX, TY, -0.175);
  ekranArka.rotation.y = Math.PI;
  g.add(ekranOn, ekranArka);

  // Çarpışma kutuları (direk kaidesi ve tabela ayakları)
  const addCol = (x0, x1, z0, z1, top) => colliders.push({
    p: [[x0, z0], [x1, z0], [x1, z1], [x0, z1]], top, x0, x1, z0, z1,
  });
  addCol(cx + PX - 0.75, cx + PX + 0.75, cz - 0.75, cz + 0.75, y0 + DIREK_H + 1);
  addCol(cx + SX - TW / 2 - 0.1, cx + SX + TW / 2 + 0.1, cz - 0.45, cz + 0.45, y0 + TY + TH / 2 + 0.2);

  function bayrakCiz(sahip) {
    const c = bayrakCtx, W = bayrakCv.width, H = bayrakCv.height;
    const ana = sahip ? sahip.renk : '#334155';
    const yazi = sahip ? sahip.yazi : '#f2b632';
    c.fillStyle = ana;
    c.fillRect(0, 0, W, H);
    // Hafif diyagonal kumaş dokusu
    c.fillStyle = 'rgba(255,255,255,0.10)';
    c.beginPath(); c.moveTo(0, 0); c.lineTo(W * 0.58, 0); c.lineTo(W * 0.32, H); c.lineTo(0, H); c.closePath(); c.fill();
    c.strokeStyle = yazi;
    c.lineWidth = 10;
    c.strokeRect(18, 18, W - 36, H - 36);
    c.fillStyle = yazi;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.font = '900 104px system-ui, "Segoe UI", Arial, sans-serif';
    c.fillText(sahip ? `★ ${sahip.rozet}` : '★ YTÜ', W / 2, H * 0.44);
    c.font = '700 36px system-ui, "Segoe UI", Arial, sans-serif';
    c.fillText(sahip ? sahip.ad : 'ORTABAHÇE', W / 2, H * 0.76);
    bayrakTex.needsUpdate = true;
  }

  function tabelaCiz(zone) {
    const c = tabelaCtx, W = tabelaCv.width, H = tabelaCv.height;
    const sahip = zone?.o ? FAKULTE_MAP[zone.o] : null;
    const sayilar = zone?.c || {};
    const vurgu = sahip ? sahip.renk : BOS_RENK;

    c.fillStyle = '#080e1f';
    c.fillRect(0, 0, W, H);
    // İnce dijital LED satır dokusu
    c.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = 0; y < H; y += 6) c.fillRect(0, y, W, 2);

    c.strokeStyle = vurgu;
    c.lineWidth = 6;
    yuvarlakKutu(c, 8, 8, W - 16, H - 16, 16);
    c.stroke();

    // Üst başlık çubuğu
    const toplam = Object.values(sayilar).reduce((a, v) => a + v, 0);
    c.fillStyle = vurgu;
    c.font = '800 22px system-ui, "Segoe UI", Arial, sans-serif';
    c.textAlign = 'left';
    c.textBaseline = 'middle';
    c.fillText('★ ORTABAHÇE BÖLGE HAKİMİYETİ', 28, 36);
    c.textAlign = 'right';
    c.fillStyle = '#cbd5e1';
    c.font = '700 20px system-ui, "Segoe UI", Arial, sans-serif';
    c.fillText(`Bölgede: ${toplam}`, W - 28, 36);

    // Hakim fakülte kutusu
    yuvarlakKutu(c, 24, 58, W - 48, 102, 14);
    c.fillStyle = sahip ? sahip.renk + '2b' : 'rgba(100,116,139,0.18)';
    c.fill();
    c.lineWidth = 3;
    c.strokeStyle = vurgu;
    c.stroke();

    if (sahip) {
      yuvarlakKutu(c, 44, 78, 120, 62, 12);
      c.fillStyle = sahip.renk;
      c.fill();
      c.fillStyle = sahip.yazi;
      c.font = '900 32px system-ui, "Segoe UI", Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText(sahip.rozet, 104, 110);

      c.textAlign = 'left';
      c.fillStyle = '#94a3b8';
      c.font = '700 17px system-ui, "Segoe UI", Arial, sans-serif';
      c.fillText('BÖLGE HAKİMİ', 184, 88);
      c.fillStyle = '#ffffff';
      c.font = '900 42px system-ui, "Segoe UI", Arial, sans-serif';
      c.fillText(sahip.ad, 184, 126);
    } else {
      c.textAlign = 'center';
      c.fillStyle = '#e2e8f0';
      c.font = '900 34px system-ui, "Segoe UI", Arial, sans-serif';
      c.fillText('SAHİPSİZ — BÖLGE BOŞ', W / 2, 98);
      c.fillStyle = '#94a3b8';
      c.font = '600 19px system-ui, "Segoe UI", Arial, sans-serif';
      c.fillText('En çok oyuncusu olan fakülte bayrağı diker (Misafir sayılmaz)', W / 2, 134);
    }

    // Fakülte skor tablosu (2 sütun × 4 satır)
    const sirali = [...YARISANLAR].sort((a, b) => (sayilar[b.id] || 0) - (sayilar[a.id] || 0));
    const x0 = 24, yBas = 176, sutunG = (W - 62) / 2, satirY = 74;
    sirali.forEach((f, idx) => {
      const col = idx % 2, row = Math.floor(idx / 2);
      const x = x0 + col * (sutunG + 14), y = yBas + row * satirY;
      const n = sayilar[f.id] || 0;
      const aktif = n > 0 || sahip?.id === f.id;

      c.save();
      c.globalAlpha = aktif ? 1 : 0.48;
      yuvarlakKutu(c, x, y, sutunG, 62, 10);
      c.fillStyle = sahip?.id === f.id ? f.renk + '2e' : 'rgba(255,255,255,0.05)';
      c.fill();
      c.lineWidth = sahip?.id === f.id ? 2.5 : 1.2;
      c.strokeStyle = sahip?.id === f.id ? f.renk : 'rgba(255,255,255,0.14)';
      c.stroke();

      // Rozet kutusu
      yuvarlakKutu(c, x + 10, y + 12, 68, 38, 8);
      c.fillStyle = f.renk;
      c.fill();
      c.fillStyle = f.yazi;
      c.font = '900 19px system-ui, "Segoe UI", Arial, sans-serif';
      c.textAlign = 'center';
      c.fillText(f.rozet, x + 44, y + 32);

      // Fakülte adı
      c.textAlign = 'left';
      c.fillStyle = '#f8fafc';
      c.font = '700 22px system-ui, "Segoe UI", Arial, sans-serif';
      c.fillText(sahip?.id === f.id ? `${f.ad} ★` : f.ad, x + 88, y + 32);

      // Oyuncu sayısı
      c.textAlign = 'right';
      c.fillStyle = n > 0 ? f.renk : '#94a3b8';
      c.font = '900 30px system-ui, "Segoe UI", Arial, sans-serif';
      c.fillText(String(n), x + sutunG - 14, y + 33);
      c.restore();
    });

    tabelaTex.needsUpdate = true;
  }

  function setZone(z) {
    const sahip = z?.o ? FAKULTE_MAP[z.o] : null;
    const renk = sahip ? sahip.renk : BOS_RENK;
    accentMat.color.set(renk);
    haloMat.color.set(renk);
    cevreIsigi.color.set(renk);
    bayrakCiz(sahip);
    tabelaCiz(z || { o: null, c: {} });
  }

  // Başlangıçta boş/sahipsiz durumu çiz
  setZone({ o: null, c: {} });

  const posAttr = bayrakGeo.attributes.position;
  function update(t) {
    for (let i = 0; i < posAttr.count; i++) {
      const u = posAttr.getX(i) / BW; // 0 direkte sabit, 1 uçta serbest
      const v = posAttr.getY(i) / BH;
      posAttr.setZ(i, Math.sin(u * 4.2 - t * 3.6) * 0.22 * u + Math.sin(u * 8.4 - t * 5.8 + v * 1.5) * 0.05 * u);
    }
    posAttr.needsUpdate = true;
    bayrakGeo.computeVertexNormals();
  }

  return { setZone, update, topY: y0 + DIREK_H + 1.4 };
}
