// Hareketsiz bir nesne grubundaki parçaları malzemeye göre birleştirir: aynı malzemeyi kullanan
// tüm parçalar tek ağ olur, çizim çağrısı malzeme sayısına iner. Yalnızca hiçbir parçası sonradan
// hareket ettirilmeyen / gizlenmeyen gruplarda kullanılmalı (parçalara tutulan referanslar geçersizleşir).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Düz renkli (dokusuz, opak) Lambert parçaları renkleri köşelere işleyerek birleştirir: farklı renkler de tek ağ olur.
// Işıma (emissive) rengi ve gölge düşürme farklı olanlar ayrı ağda kalır. Hareket ettirilen parça userData.ayri ile işaretlenmeli.
const renkliMat = new Map();
export function renkliBirlestir(grup, disposeSrc = false) {
  grup.updateMatrixWorld(true);
  const ters = grup.matrixWorld.clone().invert(), kova = new Map(), mat4 = new THREE.Matrix4(), c = new THREE.Color();
  grup.traverse((m) => {
    const mt = m.material;
    if (!m.isMesh || m.isInstancedMesh || m.children.length || m.userData.ayri || Array.isArray(mt)) return;
    if (!mt.isMeshLambertMaterial || mt.map || mt.transparent || mt.vertexColors || mt.side !== THREE.FrontSide) return;
    const k = mt.emissive.getHexString() + '|' + mt.emissiveIntensity + '|' + m.castShadow + '|' + m.receiveShadow;
    if (!kova.has(k)) kova.set(k, []);
    kova.get(k).push(m);
  });
  for (const [k, liste] of kova) {
    if (liste.length < 2) continue;
    const geos = liste.map((m) => {
      let g = m.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a);
      if (g.index) g = g.toNonIndexed();
      g.applyMatrix4(mat4.multiplyMatrices(ters, m.matrixWorld));
      c.copy(m.material.color);
      const n = g.attributes.position.count, a = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
      g.setAttribute('color', new THREE.BufferAttribute(a, 3));
      return g;
    });
    const birlesik = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!birlesik) continue;
    const e = liste[0].material;
    const mk = e.emissive.getHexString() + '|' + e.emissiveIntensity;
    if (!renkliMat.has(mk)) renkliMat.set(mk, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: e.emissive.clone(), emissiveIntensity: e.emissiveIntensity }));
    const yeni = new THREE.Mesh(birlesik, renkliMat.get(mk));
    yeni.castShadow = liste[0].castShadow; yeni.receiveShadow = liste[0].receiveShadow;
    for (const m of liste) { m.parent.remove(m); if (disposeSrc && !m.userData.sharedGeo) m.geometry.dispose(); }
    grup.add(yeni);
  }
  return grup;
}

export function statikBirlestir(grup) {
  grup.updateMatrixWorld(true);
  const ters = grup.matrixWorld.clone().invert(), kova = new Map();
  grup.traverse((m) => {
    // Altında başka parça taşıyan ağ birleştirilmez (kaldırılınca çocukları da giderdi)
    if (!m.isMesh || m.isInstancedMesh || m.children.length || Array.isArray(m.material) || m.userData.ayri) return;
    if (!kova.has(m.material)) kova.set(m.material, []);
    kova.get(m.material).push(m);
  });
  const mat4 = new THREE.Matrix4();
  for (const [mat, liste] of kova) {
    if (liste.length < 2) continue;
    // Ortak öznitelik kümesi (ör. bazı parçalarda uv yoksa hepsinden düşer)
    const ortak = Object.keys(liste[0].geometry.attributes).filter((a) => liste.every((m) => m.geometry.attributes[a]));
    const geos = liste.map((m) => {
      let g = m.geometry.clone();
      for (const a of Object.keys(g.attributes)) if (!ortak.includes(a)) g.deleteAttribute(a);
      if (g.index) g = g.toNonIndexed();
      return g.applyMatrix4(mat4.multiplyMatrices(ters, m.matrixWorld));
    });
    const birlesik = mergeGeometries(geos);
    for (const g of geos) g.dispose();
    if (!birlesik) continue; // uyumsuz öznitelik: dokunma
    const yeni = new THREE.Mesh(birlesik, mat);
    yeni.castShadow = liste.some((m) => m.castShadow); yeni.receiveShadow = liste.some((m) => m.receiveShadow);
    for (const m of liste) m.parent.remove(m);
    grup.add(yeni);
  }
  return grup;
}
