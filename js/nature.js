/* =====================================================================
   VÉGÉTATION 3D « Stylized Nature MegaKit » de Quaternius (licence CC0)
   assets/nature/*.gltf — arbres, sapins, arbres tordus, buissons,
   plantes, fleurs, rochers. Chaque modèle est regroupé par matériau pour
   être affiché en instances (des centaines d'arbres en quelques appels).
   ===================================================================== */
import { THREE, G, renderer } from './core.js';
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
  const aloes = loader.loadAsync('assets/aloes/scene.gltf').then(processAloe).catch(e => console.warn('Aloès introuvables', e));
  const arbres = loader.loadAsync('assets/arbres/scene.gltf').catch(e => { console.warn('Pack d’arbres introuvable', e); return null; });
  await Promise.all([...NATURE_LIST.map(n => loader.loadAsync(`assets/nature/${n}.gltf`).then(g => process(n, g, SMALL.test(n))).catch(e => console.warn('Modèle introuvable', n, e))),
    loader.loadAsync('assets/plantes/scene.gltf').then(processPack).catch(e => console.warn('Pack de plantes introuvable', e))]);
  { const g = await arbres; if (g) processTrees(g); }
  await aloes;   // après le pack de plantes (les framboisiers restent dans les buissons)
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

/* =====================================================================
   « Gravel Rally tree pack » de deni_spa (CC-BY-4.0) — assets/arbres/
   27 arbres et buissons réalistes (version été). Les feuilles sont des textures grises,
   teintées par la couleur des sommets ; l'alpha de cette couleur ne sert pas (il vaut 0).
   ===================================================================== */
const TREE_K = 0.85, BUSH_K = 0.7;   // le pack est en mètres réels ; le jeu est un peu plus petit
const BUSHES = /^(Hazel|Thicket|Bush|Juniper|Broom|Scrub|Bramble)$/;
function treeMat(src, leaf, mystic) {
  const m = new THREE.MeshStandardMaterial({ map: src.map, vertexColors: !mystic, color: mystic ? '#c69bf0' : '#ffffff', roughness: 0.92, metalness: 0,
    ...(leaf ? { alphaTest: 0.45, side: THREE.DoubleSide } : {}) });
  if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
  m.name = 'arbre:' + src.name + (mystic ? '#mystic' : ''); m.userData.foliage = leaf;
  m.defines = { WIND_AMP: leaf ? '0.0022' : '0.0016' };
  m.onBeforeCompile = s => {
    s.uniforms.uTime = G.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sway = (sin(uTime*1.4 + ip.x*0.13 + ip.z*0.17) + 0.4*sin(uTime*2.9 + ip.x*0.41) + 0.25*sin(uTime*4.7 + position.x*1.3 + position.z*1.1)) * WIND_AMP * max(position.y, 0.0) * max(position.y, 0.0);
      transformed.x += sway; transformed.z += sway * 0.55;`);
    if (leaf) s.fragmentShader = s.fragmentShader
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifndef FLAT_SHADED\n normal = normalize(vNormal);\n#endif')
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 ts = vec2(textureSize(map, 0)), du = dFdx(vMapUv * ts), dv = dFdy(vMapUv * ts); diffuseColor.a *= 1.0 + 0.32 * max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv)))); }`)
      .replace('#include <alphatest_fragment>', AA_ALPHA);
  };
  if (leaf) m.alphaToCoverage = true;
  m.customProgramCacheKey = () => 'arbre' + (leaf ? 'L' : 'B');
  return m;
}
/* certains arbres du pack (pins, genévrier) ont des triangles en double, exactement superposés : ils se disputent l'affichage
   et clignotent. On garde un seul exemplaire (pour l'écorce, une face retournée sert à voir l'intérieur : on la garde). */
function dedupeTris(g, twoSided, off = 0) {
  if (!off) dedupeTris(g, twoSided, 0.5);   // deux grilles décalées : deux points voisins tombent forcément ensemble dans l'une des deux
  const pos = g.attributes.position, idx = g.index, n = idx ? idx.count : pos.count, at = i => idx ? idx.getX(i) : i, q = x => Math.round(x * 250 + off);
  const key = v => q(pos.getX(v)) + ',' + q(pos.getY(v)) + ',' + q(pos.getZ(v));   // à 4 mm près
  const seen = new Set(), keep = []; let drop = 0;
  for (let t = 0; t < n; t += 3) {
    const v = [at(t), at(t + 1), at(t + 2)], k = v.map(key), s = k.indexOf([...k].sort()[0]);
    const oriented = k[s] + '|' + k[(s + 1) % 3] + '|' + k[(s + 2) % 3], any = [...k].sort().join('|');
    if (seen.has(oriented) || (twoSided && seen.has(any))) { drop++; continue; }
    seen.add(oriented); seen.add(any); keep.push(...v);
  }
  if (drop) g.setIndex(keep);
  return g;
}
function processTrees(gltf) {
  gltf.scene.updateMatrixWorld(true);
  let summer = null; gltf.scene.traverse(o => { if (!summer && /^Summer/.test(o.name)) summer = o; });
  if (!summer) return;
  const mats = new Map(), matOf = (src, leaf, mystic) => { const k = src.name + (mystic ? '#m' : ''); if (!mats.has(k)) mats.set(k, treeMat(src, leaf, mystic)); return mats.get(k); };
  for (const t of summer.children) {
    const name = t.name.replace(/_?\(summer\).*$/i, '').replace(/[ _]+$/, ''), k = BUSHES.test(name) ? BUSH_K : TREE_K;
    const raw = []; t.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
      for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(a)) g.deleteAttribute(a);
      const c = g.attributes.color; if (c && c.itemSize === 4) { const n = c.count, rgb = new Float32Array(n * 3); for (let i = 0; i < n; i++) { rgb[i * 3] = c.getX(i); rgb[i * 3 + 1] = c.getY(i); rgb[i * 3 + 2] = c.getZ(i); } g.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); }
      if (!g.attributes.color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
      const leaf = o.material.alphaTest > 0 || /leaves|needles/.test(o.material.name); raw.push({ g: dedupeTris(g, leaf), src: o.material, leaf }); });
    if (!raw.length) continue;
    // pied de l'arbre : moyenne des points de l'écorce près du sol
    let sx = 0, sz = 0, n = 0, minY = Infinity; for (const r of raw) { const p = r.g.attributes.position; for (let i = 0; i < p.count; i++) minY = Math.min(minY, p.getY(i)); }
    for (const r of raw) if (!r.leaf) { const p = r.g.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < Math.max(minY, 0) + 0.6) { sx += p.getX(i); sz += p.getZ(i); n++; } }
    if (!n) { const b = new THREE.Box3(); raw.forEach(r => { r.g.computeBoundingBox(); b.union(r.g.boundingBox); }); sx = (b.min.x + b.max.x) / 2; sz = (b.min.z + b.max.z) / 2; n = 1; }
    sx /= n; sz /= n; const y0 = Math.max(minY, -0.3);
    const parts = [], box = new THREE.Box3();
    for (const r of raw) { r.g.translate(-sx, -y0, -sz); r.g.scale(k, k, k); r.g.computeBoundingBox(); r.g.computeBoundingSphere(); box.union(r.g.boundingBox); parts.push({ geo: r.g, mat: matOf(r.src, r.leaf, false), leaf: r.leaf, src: r.src }); }
    const entry = { parts: parts.map(({ geo, mat }) => ({ geo, mat })), h: box.max.y, w: Math.max(box.max.x - box.min.x, box.max.z - box.min.z), own: true };
    NATURE['GR_' + name] = entry;
    NATURE['GR_' + name + '#mystic'] = { ...entry, parts: parts.map(p => ({ geo: p.geo, mat: p.leaf ? matOf(p.src, true, true) : p.mat })) };
  }
  // les types d'arbres du jeu prennent ces arbres-là (îles comprises)
  const has = n => !!NATURE['GR_' + n], L = (...a) => a.filter(has).map(n => 'GR_' + n);
  const set = (type, names, k = 1) => { if (names.length) NATURE_MAP[type] = { ...(NATURE_MAP[type] || {}), names, k }; };
  set('broad', L('Oak', 'Oak', 'Beech', 'Beech', 'Hornbeam', 'Hornbeam', 'Walnut', 'Locust', 'Plane', 'Birch', 'Poplar', 'Fruit_tree'));
  set('jungle', L('Plane', 'Walnut', 'Willow', 'Beech', 'Oak'), 1.3);
  set('pine', L('Pine', 'Pine', 'Black_pine', 'Plantation_pine', 'Tall_black_pine', 'Cypress'));
  set('dead', L('Bare_oak', 'Bare_locust', 'Dead_pine'));
  set('mystic', L('Oak', 'Beech', 'Hornbeam', 'Walnut', 'Locust').map(n => n + '#mystic'));
  set('grandArbre', L('Plane', 'Walnut', 'Willow', 'Oak'), 1.25);
  set('bush', [...L('Bush', 'Bush', 'Thicket', 'Hazel', 'Juniper', 'Broom', 'Scrub'), ...(NATURE_MAP.bush ? NATURE_MAP.bush.names.filter(n => /^PA_/.test(n)) : [])]);
}

/* =====================================================================
   « Aloe Plant Set » de LadyIReyna (CC-BY-4.0) — assets/aloes/
   48 aloès (3 tailles, 16 variantes de couleur) : plantes en pot des intérieurs et des villes.
   Les plus grands mesurent 1 m (les autres gardent leur taille relative).
   ===================================================================== */
const POT_MAT = new THREE.MeshStandardMaterial({ color: '#b5643c', roughness: 0.85 }), SOIL_MAT = new THREE.MeshStandardMaterial({ color: '#4a3324', roughness: 1 });
function processAloe(gltf) {
  gltf.scene.updateMatrixWorld(true); const raw = [], mats = new Map();
  gltf.scene.traverse(o => { if (!o.isMesh || /^(Neo|NoLange)|WasserLangeAloe_Muster/.test(o.material.name)) return;   // variantes bleues, violettes et rouges écartées : on garde les aloès verts
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld);
    for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); raw.push({ g, h: b.max.y - b.min.y, src: o.material }); });
  const maxH = Math.max(...raw.map(r => r.h)), names = [];
  for (const r of raw) {
    r.g.scale(1 / maxH, 1 / maxH, 1 / maxH); r.g.computeBoundingBox(); r.g.computeBoundingSphere();
    let m = mats.get(r.src); if (!m) { if (r.src.map) r.src.map.colorSpace = THREE.SRGBColorSpace; m = new THREE.MeshStandardMaterial({ map: r.src.map, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }); m.name = 'aloe:' + r.src.name; mats.set(r.src, m); }
    const b = r.g.boundingBox, name = 'AL_' + names.length;
    NATURE[name] = { parts: [{ geo: r.g, mat: m }], h: b.max.y, w: Math.max(b.max.x - b.min.x, b.max.z - b.min.z), own: true }; names.push(name);
  }
  if (names.length) NATURE_MAP.aloe = { names, k: 1 };
}
/** aloès dans un pot en terre cuite ; H = hauteur totale (pot + plante) */
export function aloePot(R = Math.random, H = 1.6) {
  const g = new THREE.Group(), potH = H * 0.34, potR = H * 0.2, big = (NATURE_MAP.aloe ? NATURE_MAP.aloe.names : []).filter(n => NATURE[n].h > 0.75);
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(potR, potR * 0.72, potH, 22), POT_MAT); pot.position.y = potH / 2; pot.castShadow = pot.receiveShadow = true; g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(potR, potR * 0.09, 8, 22).rotateX(Math.PI / 2), POT_MAT); rim.position.y = potH; g.add(rim);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(potR * 0.96, 22).rotateX(-Math.PI / 2), SOIL_MAT); soil.position.y = potH * 0.94; g.add(soil);
  const n = big.length ? NATURE[big[Math.floor(R() * big.length)]] : null;
  if (n) for (const p of n.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.scale.setScalar((H - potH) / n.h); m.position.y = potH * 0.9; m.rotation.y = R() * Math.PI * 2; m.castShadow = true; g.add(m); }
  g.traverse(o => { if (o.isMesh) o.userData.noToon = true; });
  return g;
}

/* feuilles découpées sans scintillement : au lieu de garder ou jeter chaque pixel (les feuilles fines clignotent au moindre mouvement),
   le bord de la feuille devient une couverture partielle lissée par l'anticrénelage (alpha-to-coverage, avec le MSAA du rendu) */
const AA_ALPHA = `#ifdef USE_ALPHATEST
  diffuseColor.a = clamp((diffuseColor.a - alphaTest) / max(fwidth(diffuseColor.a), 0.0001) + 0.5, 0.0, 1.0);
  if (diffuseColor.a < 0.02) discard;
#endif`;
/* fondu arbre par arbre entre la version détaillée et l'imposteur (au lieu de basculer tout un carré de 120 m d'un coup) :
   entre a et b mètres, chaque arbre passe progressivement d'une version à l'autre (pixels tramés complémentaires) ;
   entre fa et fb, les imposteurs s'effacent doucement au lieu de disparaître par carrés entiers */
export const LOD_D = { a: 120, b: 150, fa: 690, fb: 760 };
const LOD_U = { value: new THREE.Vector4(LOD_D.a, LOD_D.b, LOD_D.fa, LOD_D.fb) };
export function setLodDist(o) { Object.assign(LOD_D, o); LOD_U.value.set(LOD_D.a, LOD_D.b, LOD_D.fa, LOD_D.fb); }
function patchLod(sh, near) {
  sh.uniforms.uLod = LOD_U;
  sh.vertexShader = 'uniform vec4 uLod;\nvarying float vLodS;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    {
    #ifdef USE_INSTANCING
      vec4 lw = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    #else
      vec4 lw = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0);
    #endif
      float ld = distance(lw.xz, cameraPosition.xz), ls = smoothstep(uLod.x, uLod.y, ld);
      ${near ? 'vLodS = ls; if (ls >= 1.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);' : 'vLodS = ls * (1.0 - smoothstep(uLod.z, uLod.w, ld)); if (vLodS <= 0.0) gl_Position = vec4(0.0, 0.0, -2.0, 1.0);'}
    }`);
  sh.fragmentShader = 'varying float vLodS;\n' + sh.fragmentShader.replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
    { float lh = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
      ${near ? 'if (lh < vLodS) discard;' : 'if (lh >= vLodS) discard;'} }`);
}
const LOD_MATS = new Map();
/** version « fondu » d'un matériau d'arbre détaillé (les arbres hors de ce système gardent le matériau d'origine) */
export function lodMat(m) {
  let c = LOD_MATS.get(m); if (c) return c;
  c = m.clone(); c.defines = { ...(m.defines || {}) }; const obc = m.onBeforeCompile, key = m.customProgramCacheKey;
  c.onBeforeCompile = (sh, r) => { obc.call(c, sh, r); patchLod(sh, true); };
  c.customProgramCacheKey = () => key.call(m) + 'LN';
  LOD_MATS.set(m, c); return c;
}
/* imposteur : une « photo » de l'arbre (couleurs sans éclairage) posée sur 3 plans croisés — 12 triangles, éclairés par la scène */
const IMPOSTORS = new Map();
export function impostor(b) {
  if (IMPOSTORS.has(b.name)) return IMPOSTORS.get(b.name);
  const bb = new THREE.Box3(); for (const p of b.parts) { if (!p.geo.boundingBox) p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); }
  const W = Math.max(Math.abs(bb.min.x), bb.max.x, Math.abs(bb.min.z), bb.max.z) * 2.04, H = (bb.max.y - bb.min.y) * 1.02, y0 = bb.min.y;
  const tw = 256, th = Math.min(768, Math.max(128, Math.round(tw * H / W)));
  const sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-W / 2, W / 2, y0 + H, y0, -60, 60);
  for (const p of b.parts) sc.add(new THREE.Mesh(p.geo, new THREE.MeshBasicMaterial({ map: p.mat.map, vertexColors: !!p.mat.vertexColors, color: p.mat.color, alphaTest: p.mat.alphaTest || 0, side: THREE.DoubleSide })));
  const rt = new THREE.WebGLRenderTarget(tw, th, { samples: 4 }); rt.texture.generateMipmaps = true; rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
  const prevT = renderer.getRenderTarget(), prevC = renderer.getClearColor(new THREE.Color()), prevA = renderer.getClearAlpha();
  renderer.setRenderTarget(rt); renderer.setClearColor(b.pine ? '#1f3a22' : '#3a5226', 0); renderer.clear(); renderer.render(sc, cam);
  renderer.setRenderTarget(prevT); renderer.setClearColor(prevC, prevA);
  for (const o of sc.children) o.material.dispose();
  const pos = [], nor = [], uv = [];
  for (let k = 0; k < 3; k++) {
    const a = k * Math.PI / 3, dx = Math.cos(a), dz = Math.sin(a), q = [[-W / 2, y0, 0, 0], [W / 2, y0, 1, 0], [W / 2, y0 + H, 1, 1], [-W / 2, y0 + H, 0, 1]];
    for (const f of [1, -1]) {
      const nx = -dz * f * 0.45, nz = dx * f * 0.45, L = Math.hypot(nx, 1, nz);
      for (const i of f > 0 ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { const [u0, y, u, v] = q[i]; pos.push(dx * u0, y, dz * u0); nor.push(nx / L, 1 / L, nz / L); uv.push(u, v); }
    }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeBoundingSphere();
  const mat = new THREE.MeshStandardMaterial({ map: rt.texture, alphaTest: 0.4, roughness: 0.95, alphaToCoverage: true });
  // de loin, la texture réduite perd ses feuilles (l'alpha moyen passe sous le seuil) : on compense selon le niveau de réduction
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
    { vec2 ts = vec2(textureSize(map, 0)), du = dFdx(vMapUv * ts), dv = dFdy(vMapUv * ts); diffuseColor.a *= 1.0 + 0.3 * max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv)))); }`).replace('#include <alphatest_fragment>', AA_ALPHA); patchLod(s, false); };
  mat.customProgramCacheKey = () => 'imposteurLF';
  const r = { geo, mat }; IMPOSTORS.set(b.name, r); return r;
}

/* arbres posés en instances par carrés de 120 m : détaillés de près, imposteurs au loin (TREE_LODS, géré par cullChunks d'aventure.js)
   items = [{ name, m: Matrix4, c?: Color }] */
export const TREE_LODS = [];
export function lodTrees(parent, items, opts = {}) {
  // performance : les imposteurs sont regroupés par blocs de 360 m (chaque arbre s'efface déjà seul dans le nuanceur) : un dessin par espèce et par bloc
  const group = size => { const cells = new Map(); for (const it of items) { const x = it.m.elements[12], z = it.m.elements[14], ck = Math.floor(x / size) + ',' + Math.floor(z / size); let c = cells.get(ck); if (!c) cells.set(ck, c = { x: 0, z: 0, n: 0, by: new Map() }); c.x += x; c.z += z; c.n++; if (!c.by.has(it.name)) c.by.set(it.name, []); c.by.get(it.name).push(it); } return cells.values(); };
  const mk = (list, geo, mat, cast) => { const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((it, i) => { im.setMatrixAt(i, it.m); if (it.c) im.setColorAt(i, it.c); }); im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); if (opts.noToon) im.userData.noToon = true; return im; };
  const radius = (c, cx, cz) => { let r = 0; for (const list of c.by.values()) for (const it of list) r = Math.max(r, Math.hypot(it.m.elements[12] - cx, it.m.elements[14] - cz)); return r + 12; };
  for (const c of group(120)) {
    const near = new THREE.Group(); parent.add(near);
    for (const [name, list] of c.by) { const tree = NATURE[name]; if (tree) for (const p of tree.parts) near.add(mk(list, p.geo, lodMat(p.mat), opts.cast !== false)); }
    const cx = c.x / c.n, cz = c.z / c.n; TREE_LODS.push({ x: cx, z: cz, r: radius(c, cx, cz), near, far: null, parent });
  }
  for (const c of group(360)) {
    const far = new THREE.Group(); far.visible = false; parent.add(far);
    for (const [name, list] of c.by) { const tree = NATURE[name]; if (!tree) continue; const imp = impostor({ name, parts: tree.parts }); far.add(mk(list, imp.geo, imp.mat, false)); }
    const cx = c.x / c.n, cz = c.z / c.n; TREE_LODS.push({ x: cx, z: cz, r: radius(c, cx, cz), near: null, far, parent });
  }
}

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
  return { name, k: n.own ? (m.k || 1) : m.h ? m.h / n.h : m.scale, parts: n.parts };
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
  if (blooms.length) NATURE_MAP.bloom = { names: blooms, scale: 1 }; add('fleurs', blooms);   // fleurs et fougères : seulement celles du pack (plus naturelles)
  // fougères (les plus grandes) et framboisiers
  const ferns = clumpsOf('lambert13SG', 0.3, 1.15, 0.5).map((c, i) => reg('PA_Fougere_' + i, c.geo, c.mat, 0.06));
  if (ferns.length) NATURE_MAP.fern = { names: ferns, scale: 1 };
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
