/* =====================================================================
   VÉGÉTATION 3D « Stylized Nature MegaKit » de Quaternius (licence CC0)
   assets/nature/*.gltf — arbres, sapins, arbres tordus, buissons,
   plantes, fleurs, rochers. Chaque modèle est regroupé par matériau pour
   être affiché en instances (des centaines d'arbres en quelques appels).
   ===================================================================== */
import { THREE, G } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const NATURE = {};   // nom -> { parts: [{ geo, mat }], h }
const MAT_BY_NAME = new Map();

/* Balancement au vent (feuillages, fleurs, herbes) */
function addWind(m, amp) {
  m.defines = { ...(m.defines || {}), WIND_AMP: amp.toFixed(4) };
  m.onBeforeCompile = s => {
    s.uniforms.uTime = G.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sway = (sin(uTime*1.4 + ip.x*0.13 + ip.z*0.17) + 0.4*sin(uTime*2.9 + ip.x*0.41)) * WIND_AMP * max(position.y, 0.0) * max(position.y, 0.0);
      transformed.x += sway; transformed.z += sway * 0.55;`);
  };
  m.customProgramCacheKey = () => 'wind' + amp;
}
function prepMaterial(m, small) {
  const key = m.name + (small ? ':s' : '');
  if (MAT_BY_NAME.has(key)) return MAT_BY_NAME.get(key);
  const leafy = /leaf|leaves|flower|grass|plant|clover|bush|fern/i.test(m.name) || m.alphaTest > 0 || m.transparent;
  if (leafy) { m.side = THREE.DoubleSide; m.alphaTest = Math.max(m.alphaTest, 0.45); m.transparent = false; m.userData.foliage = true; }
  m.roughness = 0.9; m.metalness = 0; m.vertexColors = false;   // les couleurs de sommets des modèles servent au vent, pas à la couleur
  addWind(m, small ? 0.05 : 0.0022);
  MAT_BY_NAME.set(key, m); return m;
}
function process(name, gltf, small) {
  const groups = new Map();
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => {
    if (!o.isMesh) return;
    const mat = prepMaterial(Array.isArray(o.material) ? o.material[0] : o.material, small);
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!groups.has(mat)) groups.set(mat, []);
    groups.get(mat).push(g.index ? g : g);
  });
  const parts = []; const box = new THREE.Box3();
  for (const [mat, geos] of groups) { const geo = geos.length > 1 ? mergeGeometries(geos.map(x => x.index ? x : x), false) : geos[0]; geo.computeBoundingBox(); box.union(geo.boundingBox); parts.push({ geo, mat }); }
  for (const p of parts) { p.geo.translate(0, -box.min.y, 0); p.geo.computeBoundingSphere(); }
  NATURE[name] = { parts, h: box.max.y - box.min.y, w: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) };
}
const SMALL = /^(Bush|Fern|Plant|Flower|Clover|Grass|Mushroom)/;
export const NATURE_LIST = ['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5', 'Pine_1', 'Pine_2', 'Pine_3', 'Pine_4', 'Pine_5',
  'TwistedTree_1', 'TwistedTree_2', 'TwistedTree_3', 'TwistedTree_4', 'TwistedTree_5', 'DeadTree_1', 'DeadTree_2', 'DeadTree_3', 'DeadTree_4', 'DeadTree_5',
  'Bush_Common', 'Bush_Common_Flowers', 'Plant_1', 'Plant_7', 'Clover_1', 'Clover_2', 'Flower_3_Group', 'Flower_4_Group', 'Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3',
  'Mushroom_Common', 'Mushroom_Laetiporus', 'Grass_Wispy_Tall'];
/** Charge tous les modèles (avant la construction des îles) */
export async function loadNature() {
  const loader = new GLTFLoader();
  await Promise.all(NATURE_LIST.map(n => loader.loadAsync(`assets/nature/${n}.gltf`).then(g => process(n, g, SMALL.test(n))).catch(e => console.warn('Modèle introuvable', n, e))));
  // feuillage des arbres tordus et buissons : masque blanc teinté en vert (au lieu du rouge d'automne)
  const leafMask = await new THREE.TextureLoader().loadAsync('assets/nature/Leaves_TwistedTree.png').catch(() => null);
  for (const [key, m] of MAT_BY_NAME) if (/^Leaves_TwistedTree/.test(key)) { if (leafMask) { leafMask.flipY = false; leafMask.colorSpace = THREE.SRGBColorSpace; m.map = leafMask; } m.color.set('#5dab45'); m.needsUpdate = true; }
  // variante « mystique » : feuillage violet pour l'Île Pleine Lune
  for (let i = 1; i <= 5; i++) {
    const src = NATURE['TwistedTree_' + i]; if (!src) continue;
    NATURE['TwistedTree_' + i + '#mystic'] = { ...src, parts: src.parts.map(p => p.mat.userData.foliage ? { geo: p.geo, mat: tinted(p.mat, '#d7a2ff') } : p) };
  }
}
const tintCache = new Map();
function tinted(m, color) {
  const k = m.uuid + color; if (tintCache.has(k)) return tintCache.get(k);
  const c = m.clone(); c.defines = { ...(m.defines || {}) }; c.color = new THREE.Color(color); c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; c.userData = { ...m.userData };
  tintCache.set(k, c); return c;
}
export const natureReady = () => Object.keys(NATURE).length > 0;

/* Correspondance : type d'arbre du jeu -> modèles Quaternius + hauteur visée */
export const NATURE_MAP = {
  broad: { names: ['CommonTree_1', 'CommonTree_2', 'CommonTree_3', 'CommonTree_4', 'CommonTree_5'], h: 8.5 },
  jungle: { names: ['CommonTree_3', 'CommonTree_4', 'TwistedTree_1', 'TwistedTree_3'], h: 14 },
  pine: { names: ['Pine_1', 'Pine_2', 'Pine_3', 'Pine_4', 'Pine_5'], h: 9 },
  mystic: { names: ['TwistedTree_1#mystic', 'TwistedTree_2#mystic', 'TwistedTree_3#mystic', 'TwistedTree_4#mystic', 'TwistedTree_5#mystic'], h: 9.5 },
  dead: { names: ['DeadTree_1', 'DeadTree_2', 'DeadTree_3', 'DeadTree_4', 'DeadTree_5'], h: 8 },
  bush: { names: ['Bush_Common', 'Bush_Common', 'Bush_Common_Flowers'], h: 1.7 },
  fern: { names: ['Plant_1', 'Clover_1', 'Clover_2', 'Plant_7'], scale: 0.9 },
  bloom: { names: ['Flower_3_Group', 'Flower_4_Group'], scale: 0.45 },
  rock: { names: ['Rock_Medium_1', 'Rock_Medium_2', 'Rock_Medium_3'], scale: 0.62 },
  shroom: { names: ['Mushroom_Common', 'Mushroom_Laetiporus'], scale: 1.4 },
  wisp: { names: ['Grass_Wispy_Tall'], scale: 0.7 },
};
/** Tire un modèle pour un type ; renvoie { name, k (échelle), parts } ou null */
export function pickNature(type, rnd) {
  const m = NATURE_MAP[type]; if (!m || !natureReady()) return null;
  const name = m.names[Math.floor(rnd() * m.names.length)], n = NATURE[name]; if (!n) return null;
  return { name, k: m.h ? m.h / n.h : m.scale, parts: n.parts };
}
