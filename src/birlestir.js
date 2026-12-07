// Hareketsiz bir nesne grubundaki parçaları malzemeye göre birleştirir: aynı malzemeyi kullanan
// tüm parçalar tek ağ olur, çizim çağrısı malzeme sayısına iner. Yalnızca hiçbir parçası sonradan
// hareket ettirilmeyen / gizlenmeyen gruplarda kullanılmalı (parçalara tutulan referanslar geçersizleşir).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
    if (!birlesik) continue; // uyumsuz öznitelik: dokunma
    const yeni = new THREE.Mesh(birlesik, mat);
    yeni.castShadow = liste.some((m) => m.castShadow); yeni.receiveShadow = liste.some((m) => m.receiveShadow);
    for (const m of liste) m.parent.remove(m);
    grup.add(yeni);
  }
  return grup;
}
