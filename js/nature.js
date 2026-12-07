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
  await Promise.all([...NATURE_LIST.map(n => loader.loadAsync(`assets/nature/${n}.gltf`).then(g => process(n, g, SMALL.test(n))).catch(e => console.warn('Modèle introuvable', n, e))),
    loader.loadAsync('assets/plantes/scene.gltf').then(processPack).catch(e => console.warn('Pack de plantes introuvable', e))]);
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
  return { name, k: n.own ? 1 : m.h ? m.h / n.h : m.scale, parts: n.parts };
}

/* =====================================================================
   « Plants Asset Set » d'Em Marshall (CC-BY-4.0) — assets/plantes/
   Chaque rangée du pack est découpée en touffes séparées, remise à
   l'échelle du jeu (en mètres) et balancée par le vent.
   ===================================================================== */
export const PLANTES = { grass: [], dry: [], ready: false };   // touffes de hautes herbes : [{ geo, h }]
const WIND_VS = `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
      #endif
      float gust = 0.75 + 0.25 * sin(uTime * 0.37 + ip.x * 0.011 + ip.z * 0.007);
      float sway = (sin(uTime*1.6 + ip.x*0.21 + ip.z*0.17) + 0.45*sin(uTime*3.1 + ip.x*0.5 + ip.z*0.3) + 0.2*sin(uTime*5.3 + position.x*3.0 + position.z*2.0)) * gust * WIND_AMP * max(position.y, 0.0) * max(position.y, 0.0);
      transformed.x += sway; transformed.z += sway * 0.6;`;
const plantMats = new Map();
/** matériau d'une plante du pack : texture découpée (alpha), double face, vent ; grad = [sombre, clair] recolore la plante */
export function plantMat(src, amp, grad, key = '') {
  const k = src.uuid + amp + key; if (plantMats.has(k)) return plantMats.get(k);
  const m = new THREE.MeshStandardMaterial({ map: src.map, color: src.map ? '#ffffff' : src.color, alphaTest: src.map && src.alphaTest > 0 ? 0.42 : 0, side: THREE.DoubleSide, roughness: 0.95, metalness: 0 });
  const leafy = src.alphaTest > 0 || /lambert6SG/.test(src.name);   // feuilles découpées, ou brins fins (vus des deux côtés)
  m.name = 'pack:' + src.name + key; m.userData.foliage = leafy;
  m.defines = { WIND_AMP: amp.toFixed(4) };
  if (grad) { m.userData.uLo = { value: new THREE.Color(grad[0]) }; m.userData.uHi = { value: new THREE.Color(grad[1]) }; }
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', WIND_VS);
    // les deux faces d'une feuille sont éclairées pareil (sinon le dos des brins est noir)
    if (leafy) sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifndef FLAT_SHADED\n normal = normalize(vNormal);\n#endif');
    // de loin, les petites images (mipmaps) rendent les brins transparents et ils disparaissent : on garde leur épaisseur
    if (leafy && m.alphaTest > 0) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      #ifdef USE_MAP
        { vec2 ts = vec2(textureSize(map, 0)), du = dFdx(vMapUv * ts), dv = dFdy(vMapUv * ts); diffuseColor.a *= 1.0 + 0.32 * max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv)))); }
      #endif`);
    if (grad) {
      sh.uniforms.uLo = m.userData.uLo; sh.uniforms.uHi = m.userData.uHi;
      sh.fragmentShader = 'uniform vec3 uLo;\nuniform vec3 uHi;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float L = clamp(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 1.9, 0.0, 1.0); diffuseColor.rgb = mix(uLo, uHi, L); }`);
    }
  };
  m.customProgramCacheKey = () => 'plante' + (leafy ? 'L' : '') + (leafy && m.alphaTest > 0 ? 'M' : '') + (grad ? 'G' : '');
  plantMats.set(k, m); return m;
}
/** découpe une géométrie en touffes : morceaux reliés, puis regroupés quand leurs emprises au sol se chevauchent */
export function splitClumps(geo, margin) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, uv = geo.attributes.uv, n = pos.count;
  const idx = geo.index ? geo.index.array : Uint32Array.from({ length: n }, (_, i) => i);
  const par = Int32Array.from({ length: n }, (_, i) => i), find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  for (let t = 0; t < idx.length; t += 3) { const a = find(idx[t]), b = find(idx[t + 1]); par[b] = a; const c = find(idx[t + 2]); par[c] = find(a); }
  const comps = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); let c = comps.get(r); if (!c) comps.set(r, c = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9, id: comps.size }); const x = pos.getX(i), z = pos.getZ(i); c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x); c.z0 = Math.min(c.z0, z); c.z1 = Math.max(c.z1, z); }
  const list = [...comps.values()], cp = list.map((_, i) => i), cf = i => { while (cp[i] !== i) { cp[i] = cp[cp[i]]; i = cp[i]; } return i; };
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], b = list[j]; if (a.x0 - margin < b.x1 && b.x0 - margin < a.x1 && a.z0 - margin < b.z1 && b.z0 - margin < a.z1) cp[cf(j)] = cf(i);
  }
  const tris = new Map();
  for (let t = 0; t < idx.length; t += 3) { const k = cf(comps.get(find(idx[t])).id); if (!tris.has(k)) tris.set(k, []); tris.get(k).push(idx[t], idx[t + 1], idx[t + 2]); }
  const out = [];
  for (const ids of tris.values()) {
    const P = new Float32Array(ids.length * 3), N = new Float32Array(ids.length * 3), U = new Float32Array(ids.length * 2);
    ids.forEach((v, i) => { P[i * 3] = pos.getX(v); P[i * 3 + 1] = pos.getY(v); P[i * 3 + 2] = pos.getZ(v); if (nor) { N[i * 3] = nor.getX(v); N[i * 3 + 1] = nor.getY(v); N[i * 3 + 2] = nor.getZ(v); } if (uv) { U[i * 2] = uv.getX(v); U[i * 2 + 1] = uv.getY(v); } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2));
    g.computeBoundingBox(); const b = g.boundingBox; out.push({ geo: g, h: b.max.y - b.min.y, w: Math.max(b.max.x - b.min.x, b.max.z - b.min.z), tris: ids.length / 3 });
  }
  return out;
}
/** pose la touffe au sol, centrée, à l'échelle s ; normales penchées vers le ciel (éclairage doux des feuillages) */
function settle(g, s, up = 0.35) {
  g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); g.scale(s, s, s);
  if (up) { const nn = g.attributes.normal; for (let i = 0; i < nn.count; i++) nn.setXYZ(i, nn.getX(i) * up, 1, nn.getZ(i) * up); g.normalizeNormals(); }
  g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
/** bouquet : plusieurs tiges du même matériau plantées ensemble */
function bouquet(stems, count, radius, R) {
  const geos = []; for (let i = 0; i < count; i++) { const s = stems[Math.floor(R() * stems.length)], a = R() * TAU2, d = Math.sqrt(R()) * radius, g = s.geo.clone(); g.rotateY(R() * TAU2); const k = 0.8 + R() * 0.35; g.scale(k, k, k); g.translate(Math.cos(a) * d, 0, Math.sin(a) * d); geos.push(g); }
  const g = mergeGeometries(geos, false); g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}
const TAU2 = Math.PI * 2;
function seeded(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function processPack(gltf) {
  const byMat = new Map(); gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); const k = o.material.name; if (!byMat.has(k)) byMat.set(k, { mat: o.material, geos: [] }); byMat.get(k).geos.push(g); });
  const R = seeded(2718);
  const clumpsOf = (name, minFrac, h, up) => {
    const e = byMat.get(name); if (!e) return [];
    const all = e.geos.flatMap(g => { g.computeBoundingBox(); const W = g.boundingBox.max.x - g.boundingBox.min.x; return splitClumps(g, W * 0.004); });
    const maxH = Math.max(...all.map(c => c.h)), s = h / maxH;
    return all.filter(c => c.h >= maxH * minFrac && c.tris >= 4).map(c => ({ geo: settle(c.geo, s, up), h: c.h * s, mat: e.mat }));
  };
  const reg = (name, geo, mat, amp) => { geo.computeBoundingBox(); const b = geo.boundingBox; NATURE[name] = { parts: [{ geo, mat: plantMat(mat, amp) }], h: b.max.y - b.min.y, w: Math.max(b.max.x - b.min.x, b.max.z - b.min.z), own: true }; return name; };
  // hautes herbes : les touffes vertes (et vert-jaune) ; les plus sèches iront dans le sable
  for (const c of [...clumpsOf('lambert7SG', 0.6, 1.8), ...clumpsOf('lambert11SG', 0.6, 1.75)]) PLANTES.grass.push(c);
  for (const c of clumpsOf('lambert12SG', 0.6, 1.6)) PLANTES.dry.push(c);
  const add = (type, names) => { const m = NATURE_MAP[type]; if (m) m.names.push(...names); else NATURE_MAP[type] = { names, scale: 1 }; };
  // touffes d'herbe en décor (bords de chemins, îles)
  add('herbe', PLANTES.grass.map((c, i) => reg('PA_Herbe_' + i, c.geo.clone().scale(0.55, 0.55, 0.55), c.mat, 0.16)));
  // coquelicots et fleurs blanches en bouquets
  const pop = clumpsOf('lambert16SG', 0.55, 0.95, 0.5), wht = clumpsOf('lambert17SG', 0.4, 0.6, 0.5);
  const blooms = [];
  if (pop.length) for (let i = 0; i < 3; i++) blooms.push(reg('PA_Coquelicots_' + i, bouquet(pop, 6 + i * 2, 0.55 + i * 0.15, R), pop[0].mat, 0.12));
  if (wht.length) for (let i = 0; i < 3; i++) blooms.push(reg('PA_Perce_' + i, bouquet(wht, 4 + i * 2, 0.4 + i * 0.12, R), wht[0].mat, 0.16));
  add('bloom', blooms); add('fleurs', blooms);
  // fougères (les plus grandes) et framboisiers
  const ferns = clumpsOf('lambert13SG', 0.3, 1.15, 0.5).map((c, i) => reg('PA_Fougere_' + i, c.geo, c.mat, 0.06));
  add('fern', ferns);
  const rasp = clumpsOf('lambert14SG', 0.55, 0.95, 0.45).filter(c => c.geo.boundingBox.max.x - c.geo.boundingBox.min.x > 0.3).map((c, i) => reg('PA_Framboisier_' + i, c.geo, c.mat, 0.05));
  add('bush', rasp); add('framboise', rasp);
  // trèfle : tapis au ras du sol
  add('trefle', clumpsOf('lambert4SG', 0.3, 0.22, 0.6).map((c, i) => reg('PA_Trefle_' + i, c.geo, c.mat, 0.2)));
  // grande touffe de brins fins (mesh aux brins séparés : on garde la touffe)
  const wisp = clumpsOf('lambert6SG', 0.8, 1.3, 0.4); if (wisp.length) add('wisp', wisp.map((c, i) => reg('PA_Brins_' + i, c.geo, c.mat, 0.08)));
  // grand arbre feuillu : tronc + feuillage, ramené à 1 m de haut (l'échelle des types d'arbres s'applique ensuite)
  const tr = byMat.get('lambert2SG'), fo = byMat.get('lambert3SG');
  if (tr && fo) {
    const tg = mergeGeometries(tr.geos, false), fg = mergeGeometries(fo.geos, false), box = new THREE.Box3();
    tg.computeBoundingBox(); fg.computeBoundingBox(); box.copy(tg.boundingBox).union(fg.boundingBox);
    const H = box.max.y - box.min.y, cx = (tg.boundingBox.min.x + tg.boundingBox.max.x) / 2, cz = (tg.boundingBox.min.z + tg.boundingBox.max.z) / 2;
    for (const g of [tg, fg]) { g.translate(-cx, -box.min.y, -cz); g.scale(1 / H, 1 / H, 1 / H); g.computeBoundingBox(); g.computeBoundingSphere(); }
    const fm = plantMat(fo.mat, 0.016), tm = plantMat(tr.mat, 0.004);
    NATURE.PA_Arbre = { parts: [{ geo: tg, mat: tm }, { geo: fg, mat: fm }], h: 1, w: Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / H };
    NATURE_MAP.grandArbre = { names: ['PA_Arbre'], h: 10 };
  }
  PLANTES.ready = PLANTES.grass.length > 0;
}
