/* =====================================================================
   MODÈLES 3D « POLY.PIZZA » (assets/poly/*.glb, crédits dans assets/CREDITS.txt)
   Bâtiments d'arène, voitures, immeubles, rochers, glaçons, cristaux, plantes.
   - chaque modèle est chargé une seule fois, recentré (milieu en x/z, pied à y = 0)
     et fusionné en un maillage par matériau : peu d'appels de dessin
   - les copies partagent géométries et matériaux (aucune mémoire en plus)
   - polyAt() peut être appelé avant la fin du chargement : le modèle apparaît dès qu'il est prêt
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader(), TPL = new Map(), JOBS = new Map();

function normalizeGeo(g, mat) {
  g = g.index ? g.toNonIndexed() : g.clone();
  for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(n)) g.deleteAttribute(n);
  if (!mat.vertexColors && g.attributes.color) g.deleteAttribute('color');
  if (!g.attributes.normal) g.computeVertexNormals();
  if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
  if (mat.vertexColors && !g.attributes.color) { const c = new Float32Array(g.attributes.position.count * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); }
  return g;
}
function fixMat(m) {
  const o = m.clone();
  // sans carte d'environnement, le métal sort noir : tout en mat (le style « toon » du jeu s'applique ensuite)
  if ('metalness' in o) { o.metalness = 0; o.roughness = Math.max(0.6, o.roughness ?? 1); }
  if (o.map) o.map.anisotropy = 4;
  if (o.transparent && o.opacity > 0.95) o.transparent = false;
  return o;
}
/** charge et prépare un modèle (une seule fois) */
export function loadPoly(name) {
  if (JOBS.has(name)) return JOBS.get(name);
  const job = loader.loadAsync(`assets/poly/${name}.glb`).then(gl => {
    const root = gl.scene; root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3());
    const shift = new THREE.Matrix4().makeTranslation(-c.x, -box.min.y, -c.z), m4 = new THREE.Matrix4(), byMat = new Map(), mats = new Map();
    root.traverse(o => {
      if (!o.isMesh) return;
      const list = Array.isArray(o.material) ? o.material : [o.material];
      const groups = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: Infinity, materialIndex: 0 }];
      for (const gr of groups) {
        const src = list[gr.materialIndex] || list[0];
        if (!mats.has(src)) mats.set(src, fixMat(src));
        const mat = mats.get(src);
        let geo = o.geometry;
        if (groups.length > 1) { geo = geo.index ? geo.toNonIndexed() : geo.clone(); const s = gr.start, n = Math.min(gr.count, geo.attributes.position.count - s); for (const k of Object.keys(geo.attributes)) { const a = geo.attributes[k]; geo.setAttribute(k, new THREE.BufferAttribute(a.array.slice(s * a.itemSize, (s + n) * a.itemSize), a.itemSize)); } geo.clearGroups(); }
        const g = normalizeGeo(geo, mat); g.applyMatrix4(m4.multiplyMatrices(shift, o.matrixWorld));
        if (!byMat.has(mat)) byMat.set(mat, []); byMat.get(mat).push(g);
      }
    });
    const parts = [];
    for (const [mat, list] of byMat) { const geo = mergeGeometries(list, false); list.forEach(g => g.dispose()); if (!geo) continue; geo.computeBoundingSphere(); geo.computeBoundingBox(); parts.push({ geo, mat }); }
    const size = box.getSize(new THREE.Vector3());
    const t = { parts, size }; TPL.set(name, t); return t;
  }).catch(e => { console.warn('Modèle poly introuvable :', name, e); TPL.set(name, null); return null; });
  JOBS.set(name, job); return job;
}
export const loadPolys = names => Promise.all(names.map(loadPoly));
export const polySize = name => TPL.get(name)?.size || null;

/**
 * Copie d'un modèle. o : { h: hauteur voulue | w: plus grand côté au sol voulu | s: échelle directe,
 *   x, y, z, ry, sy (écrasement vertical), shadow (défaut true) }
 * Renvoie un groupe (vide tant que le modèle n'est pas chargé, rempli ensuite).
 */
export function poly(name, o = {}) {
  const g = new THREE.Group(); g.name = 'poly:' + name;
  g.position.set(o.x || 0, o.y || 0, o.z || 0); g.rotation.y = o.ry || 0;
  const fill = t => {
    if (!t) return;
    const k = o.s || (o.h ? o.h / Math.max(0.01, t.size.y) : o.w ? o.w / Math.max(0.01, t.size.x, t.size.z) : 1);
    g.scale.set(k, k * (o.sy || 1), k);
    for (const p of t.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = o.shadow !== false; m.receiveShadow = true; m.matrixAutoUpdate = false; m.updateMatrix(); g.add(m); }
    if (o.onReady) o.onReady(g, k, t.size);
  };
  if (TPL.has(name)) fill(TPL.get(name)); else loadPoly(name).then(fill);
  return g;
}
/** pose un modèle dans un parent (coordonnées du parent) et le renvoie */
export function polyAt(parent, name, x, y, z, o = {}) { const g = poly(name, { ...o, x, y, z }); parent.add(g); return g; }
