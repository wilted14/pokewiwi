/* =====================================================================
   LA VIE DANS LES VILLES ET SUR LA PLAGE
   - petits objets des kits Kenney (Pirate, Nature, Food — licence CC0)
   - objets faits main (parasols, serviettes, transats, puits, éoliennes…)
   Tout est regroupé en instances (InstancedMesh) : des centaines d'objets
   pour quelques appels de dessin seulement, avec le contour encré du jeu.
   ===================================================================== */
import { THREE, G, TAU, canvasTex, monTexture, shadowTex } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { inkSprite, outlineMat } from './style.js';
import { NATURE } from './nature.js';

const loader = new GLTFLoader();
const SRC = new Map();
/* « Modern Bench 1 » d'Elasta Kristya (CC-BY-4.0) — assets/banc/ : le banc de tout le jeu (bois + acier, assise à 0,45 m) */
const BENCH_P = loader.loadAsync('assets/banc/scene.gltf').then(g => { g.scene.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; }); return g.scene; }).catch(e => { console.warn('Banc 3D introuvable', e); return null; });
/** un banc (groupe rempli dès que le modèle est chargé) ; seatH = hauteur de l'assise */
export function benchModel(seatH = 0.72) { const g = new THREE.Group(); BENCH_P.then(s => { if (s) { const c = s.clone(); c.scale.setScalar(seatH / 0.45); g.add(c); } }); return g; }
const KITS = {
  pirate: ['barrel', 'boat-row-large', 'boat-row-small', 'bottle', 'chest', 'crate', 'crate-bottles', 'palm-bend', 'palm-detailed-bend', 'palm-detailed-straight', 'palm-straight',
    'rocks-sand-a', 'rocks-sand-b', 'rocks-sand-c', 'patch-sand-foliage', 'structure-platform-dock-small', 'tool-shovel', 'tool-paddle', 'flag-pennant', 'cannon', 'ship-small', 'ship-wreck', 'structure', 'structure-roof'],
  nature: ['flower_purpleA', 'flower_purpleB', 'flower_purpleC', 'flower_redA', 'flower_redB', 'flower_redC', 'flower_yellowA', 'flower_yellowB', 'flower_yellowC', 'plant_bush', 'plant_bushDetailed', 'plant_bushSmall',
    'mushroom_red', 'mushroom_redGroup', 'mushroom_tanGroup', 'campfire_stones', 'campfire_logs', 'tent_detailedOpen', 'tent_smallClosed', 'log', 'log_stack', 'stump_round', 'pot_large', 'pot_small', 'sign',
    'statue_column', 'statue_obelisk', 'statue_ring', 'statue_head', 'lily_large', 'lily_small', 'crop_pumpkin', 'crop_melon', 'crops_cornStageD', 'crops_wheatStageB', 'crops_dirtRow', 'fence_simple', 'canoe', 'canoe_paddle'],
  food: ['watermelon', 'ice-cream', 'cake-birthday', 'apple', 'banana', 'bread', 'loaf-baguette', 'cheese', 'fish', 'pumpkin', 'carrot', 'cabbage', 'grapes', 'pineapple', 'coconut', 'orange', 'lemon',
    'strawberry', 'cupcake', 'donut-sprinkles', 'pie', 'croissant', 'bag', 'soda', 'cup-coffee'],
};
export async function loadVie() {
  const jobs = [];
  for (const [kit, list] of Object.entries(KITS)) for (const n of list) jobs.push(loader.loadAsync(`assets/kenney/${kit}/${n}.glb`).then(g => SRC.set(kit + '/' + n, g.scene)).catch(() => {}));
  jobs.push(BENCH_P.then(s => s ? SRC.set('kay/bench', s) : loader.loadAsync('assets/ville/kay/bench.gltf').then(g => SRC.set('kay/bench', g.scene))).catch(() => {}));   // nouveau banc 3D (l'ancien si absent)
  await Promise.all(jobs);
  buildProtos();
}

/* ---------- pièces « à plat » : géométries cuites dans le repère du modèle, regroupées par matériau ---------- */
const PARTS = new Map();
function partsOf(key) {
  if (PARTS.has(key)) return PARTS.get(key);
  if (key.startsWith('N:')) { const n = NATURE[key.slice(2)], out = n ? { parts: n.parts, h: n.h, y0: 0 } : null; PARTS.set(key, out); return out; }   // modèle du module nature (aloès, arbres…)
  const src = SRC.get(key); if (!src) { PARTS.set(key, null); return null; }
  src.updateMatrixWorld(true);
  const byMat = new Map();
  src.traverse(m => {
    if (!m.isMesh) return;
    const g = m.geometry.clone().applyMatrix4(m.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    if (mats.length > 1 && g.groups.length) { for (const gr of g.groups) { const sub = g.clone(); sub.setIndex(g.index ? Array.from(g.index.array).slice(gr.start, gr.start + gr.count) : null); push(mats[gr.materialIndex], sub); } }
    else push(mats[0], g);
  });
  function push(mat, g) { if (!byMat.has(mat)) byMat.set(mat, []); byMat.get(mat).push(g); }
  const parts = [];
  for (const [mat, geos] of byMat) {
    let g = null; try { g = geos.length > 1 ? mergeGeometries(geos.map(x => x.index ? x.toNonIndexed() : x)) : geos[0]; } catch (e) { g = null; }
    if (g) { g.computeBoundingSphere(); parts.push({ geo: g, mat }); }
    else for (const x of geos) { x.computeBoundingSphere(); parts.push({ geo: x, mat }); }   // attributs différents : on garde les morceaux séparés
  }
  const bb = new THREE.Box3().setFromObject(src);
  const out = { parts, h: bb.max.y - bb.min.y, y0: bb.min.y };
  PARTS.set(key, out); return out;
}

/* ---------- objets faits main ---------- */
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, ...o });
function stripes(cols, n = 8, vertical = true) {
  return canvasTex(128, 128, (g, W, H) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; if (vertical) g.fillRect(i * W / n, 0, W / n + 1, H); else g.fillRect(0, i * H / n, W, H / n + 1); } });
}
function proto(key, build) { const o = new THREE.Group(); build(o); SRC.set(key, o); }
/** copie d'un objet fait main (pour les pièces animées, comme le rotor des éoliennes) */
export function protoClone(key) { const s = SRC.get(key); return s ? s.clone(true) : new THREE.Group(); }
function mesh(o, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); o.add(m); return m; }
const PARASOLS = [['#e3350d', '#ffffff'], ['#2a75bb', '#ffffff'], ['#ffd84a', '#ff8a3d'], ['#3ecf8e', '#ffffff'], ['#ff8fc8', '#ffffff']];
function buildProtos() {
  const wood = M('#9a6a3e'), dark = M('#6b4a2e'), white = M('#f4f1ea'), stone = M('#a39b8c'), metal = M('#c9ced6', { metalness: 0.5, roughness: 0.35 });
  // parasols de plage (toile rayée)
  PARASOLS.forEach((c, i) => proto('parasol' + i, o => {
    mesh(o, new THREE.CylinderGeometry(0.07, 0.07, 4.3, 6), white, 0, 2.15, 0);
    const t = stripes(c, 12); mesh(o, new THREE.ConeGeometry(2.7, 1.0, 12, 1, true), M('#ffffff', { map: t, side: THREE.DoubleSide }), 0, 4.1, 0);
    mesh(o, new THREE.SphereGeometry(0.14, 8, 6), white, 0, 4.65, 0);
  }));
  // serviettes de plage
  PARASOLS.forEach((c, i) => proto('towel' + i, o => { mesh(o, new THREE.BoxGeometry(1.5, 0.06, 3.0), M('#ffffff', { map: stripes([c[0], c[1], c[0], '#ffd84a'], 8, false) }), 0, 0.04, 0); }));
  // transat en bois avec toile
  PARASOLS.forEach((c, i) => proto('transat' + i, o => {
    for (const sx of [-0.55, 0.55]) { mesh(o, new THREE.BoxGeometry(0.1, 0.1, 2.6), wood, sx, 0.45, 0.1); mesh(o, new THREE.BoxGeometry(0.1, 0.9, 0.1), wood, sx, 0.45, -1.0); mesh(o, new THREE.BoxGeometry(0.1, 0.5, 0.1), wood, sx, 0.25, 1.1); }
    mesh(o, new THREE.BoxGeometry(1.1, 0.05, 1.9), M('#ffffff', { map: stripes(c, 6) }), 0, 0.5, 0.45);
    mesh(o, new THREE.BoxGeometry(1.1, 0.05, 1.2), M('#ffffff', { map: stripes(c, 6) }), 0, 0.95, -0.85, -0.9);
  }));
  // ballon de plage (Poké Ball)
  proto('ballon', o => {
    mesh(o, new THREE.SphereGeometry(0.55, 16, 8, 0, TAU, 0, Math.PI / 2), M('#e3350d', { roughness: 0.3 }), 0, 0.55, 0);
    mesh(o, new THREE.SphereGeometry(0.55, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2), M('#ffffff', { roughness: 0.3 }), 0, 0.55, 0);
    mesh(o, new THREE.TorusGeometry(0.55, 0.05, 6, 20).rotateX(Math.PI / 2), M('#222'), 0, 0.55, 0);
  });
  // planches de surf plantées dans le sable
  [['#ff8a3d', '#ffffff'], ['#2a9bd6', '#ffd84a'], ['#ff8fc8', '#ffffff']].forEach((c, i) => proto('surf' + i, o => {
    const g = new THREE.CapsuleGeometry(0.42, 2.6, 4, 12); g.scale(1, 1, 0.16);
    mesh(o, g, M(c[0], { roughness: 0.35 }), 0, 1.6, 0, 0.12); mesh(o, new THREE.BoxGeometry(0.08, 2.6, 0.17), M(c[1]), 0, 1.6, 0, 0.12);
  }));
  // château de sable
  proto('chateau', o => {
    const s = M('#e2c98a', { roughness: 1 });
    mesh(o, new THREE.BoxGeometry(2.2, 0.7, 2.2), s, 0, 0.35, 0);
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { mesh(o, new THREE.CylinderGeometry(0.35, 0.42, 1.3, 8), s, x, 0.65, z); mesh(o, new THREE.ConeGeometry(0.4, 0.5, 8), s, x, 1.55, z); }
    mesh(o, new THREE.CylinderGeometry(0.5, 0.6, 1.8, 8), s, 0, 1.2, 0); mesh(o, new THREE.ConeGeometry(0.55, 0.7, 8), s, 0, 2.4, 0);
    mesh(o, new THREE.PlaneGeometry(0.5, 0.3), M('#e3350d', { side: THREE.DoubleSide }), 0.25, 3.0, 0); mesh(o, new THREE.CylinderGeometry(0.02, 0.02, 0.6), dark, 0, 2.85, 0);
  });
  // bouée de sauvetage sur poteau
  proto('bouee', o => {
    mesh(o, new THREE.BoxGeometry(0.18, 2.6, 0.18), wood, 0, 1.3, 0);
    const t = canvasTex(128, 32, (g, W, H) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#e3350d'; g.fillRect(i * W / 8, 0, W / 8 + 1, H); } });
    mesh(o, new THREE.TorusGeometry(0.55, 0.16, 8, 20), M('#ffffff', { map: t }), 0, 2.0, 0.2);
  });
  // chaise de maître-nageur
  proto('maitre', o => {
    const r = M('#e3350d'), w2 = M('#ffffff');
    for (const [x, z] of [[-0.8, -0.8], [0.8, -0.8], [-0.8, 0.8], [0.8, 0.8]]) mesh(o, new THREE.BoxGeometry(0.16, 3.4, 0.16), w2, x * 0.85, 1.7, z * 0.85, z * 0.08, 0, -x * 0.08);
    mesh(o, new THREE.BoxGeometry(1.7, 0.16, 1.5), r, 0, 3.4, 0); mesh(o, new THREE.BoxGeometry(1.7, 1.1, 0.12), r, 0, 4.0, -0.7);
    for (let i = 0; i < 4; i++) mesh(o, new THREE.BoxGeometry(1.4, 0.08, 0.1), w2, 0, 0.6 + i * 0.75, 0.75);
    mesh(o, new THREE.ConeGeometry(1.3, 0.6, 4, 1, true).rotateY(Math.PI / 4), M('#ffffff', { map: stripes(['#e3350d', '#ffffff'], 8), side: THREE.DoubleSide }), 0, 5.3, 0);
    mesh(o, new THREE.CylinderGeometry(0.05, 0.05, 1.4), w2, 0, 4.7, -0.6);
  });
  // filet de volley
  proto('volley', o => {
    for (const sx of [-4.2, 4.2]) mesh(o, new THREE.CylinderGeometry(0.1, 0.1, 3.2, 6), white, sx, 1.6, 0);
    const t = canvasTex(256, 64, (g, W, H) => { g.strokeStyle = '#f4f4f4'; g.lineWidth = 2; for (let x = 0; x < W; x += 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, 8); });
    mesh(o, new THREE.PlaneGeometry(8.4, 1.0), new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }), 0, 2.6, 0);
  });
  // nappe de pique-nique à carreaux
  proto('nappe', o => {
    const t = canvasTex(128, 128, (g, W, H) => { g.fillStyle = '#ffffff'; g.fillRect(0, 0, W, H); g.fillStyle = 'rgba(214,40,40,0.85)'; for (let i = 0; i < 8; i += 2) { g.fillRect(i * 16, 0, 16, H); g.fillRect(0, i * 16, W, 16); } });
    mesh(o, new THREE.BoxGeometry(3.4, 0.05, 3.4), M('#ffffff', { map: t }), 0, 0.04, 0);
  });
  // panier en osier
  proto('panier', o => {
    const w = M('#c9944a'); mesh(o, new THREE.CylinderGeometry(0.42, 0.34, 0.45, 10), w, 0, 0.23, 0); mesh(o, new THREE.TorusGeometry(0.36, 0.035, 6, 14, Math.PI), w, 0, 0.45, 0);
  });
  // banc en bois (si le modèle KayKit manque)
  if (!SRC.get('kay/bench')) proto('kay/bench', o => { mesh(o, new THREE.BoxGeometry(1.8, 0.1, 0.5), wood, 0, 0.45, 0); mesh(o, new THREE.BoxGeometry(1.8, 0.4, 0.08), wood, 0, 0.75, -0.22); for (const x of [-0.8, 0.8]) mesh(o, new THREE.BoxGeometry(0.08, 0.45, 0.45), dark, x, 0.22, 0); });
  // puits en pierre
  proto('puits', o => {
    mesh(o, new THREE.CylinderGeometry(1.4, 1.5, 1.3, 14, 1, true), stone, 0, 0.65, 0); mesh(o, new THREE.CylinderGeometry(1.2, 1.2, 0.1, 14), M('#2a5a7a', { roughness: 0.2 }), 0, 0.9, 0);
    mesh(o, new THREE.TorusGeometry(1.45, 0.15, 6, 16).rotateX(Math.PI / 2), stone, 0, 1.3, 0);
    for (const x of [-1.25, 1.25]) mesh(o, new THREE.BoxGeometry(0.2, 2.6, 0.2), dark, x, 2.2, 0);
    mesh(o, new THREE.ConeGeometry(2.0, 1.1, 4).rotateY(Math.PI / 4), M('#c0392b'), 0, 3.9, 0); mesh(o, new THREE.CylinderGeometry(0.1, 0.1, 2.6).rotateZ(Math.PI / 2), wood, 0, 2.8, 0);
    mesh(o, new THREE.CylinderGeometry(0.22, 0.18, 0.35, 8), wood, 0.3, 2.2, 0);
  });
  // boîte aux lettres
  proto('boite', o => { mesh(o, new THREE.BoxGeometry(0.12, 1.3, 0.12), dark, 0, 0.65, 0); const b = mesh(o, new THREE.CylinderGeometry(0.28, 0.28, 0.7, 10, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateY(Math.PI / 2), M('#e3350d'), 0, 1.35, 0); mesh(o, new THREE.BoxGeometry(0.56, 0.3, 0.7), M('#e3350d'), 0, 1.2, 0); mesh(o, new THREE.BoxGeometry(0.04, 0.35, 0.12), M('#ffd84a'), 0.3, 1.45, 0.15); });
  // table de café + 2 chaises
  proto('table', o => {
    mesh(o, new THREE.CylinderGeometry(0.75, 0.75, 0.08, 14), white, 0, 1.15, 0); mesh(o, new THREE.CylinderGeometry(0.07, 0.07, 1.1, 6), metal, 0, 0.57, 0); mesh(o, new THREE.CylinderGeometry(0.4, 0.4, 0.05, 10), metal, 0, 0.03, 0);
    for (const s of [-1, 1]) { mesh(o, new THREE.BoxGeometry(0.6, 0.06, 0.6), M('#2a75bb'), s * 1.25, 0.7, 0); mesh(o, new THREE.BoxGeometry(0.06, 0.7, 0.6), M('#2a75bb'), s * 1.52, 1.05, 0); for (const z of [-0.25, 0.25]) mesh(o, new THREE.BoxGeometry(0.05, 0.7, 0.05), metal, s * 1.25, 0.35, z); }
  });
  // parasol de terrasse (plus petit)
  proto('parasolT', o => { mesh(o, new THREE.CylinderGeometry(0.05, 0.05, 3.4, 6), white, 0, 1.7, 0); mesh(o, new THREE.ConeGeometry(1.9, 0.7, 8, 1, true), M('#ffffff', { map: stripes(['#2a75bb', '#ffffff'], 8), side: THREE.DoubleSide }), 0, 3.25, 0); });
  // corde à linge (draps colorés)
  proto('linge', o => {
    for (const x of [-3, 3]) mesh(o, new THREE.CylinderGeometry(0.07, 0.07, 2.8, 6), dark, x, 1.4, 0);
    mesh(o, new THREE.CylinderGeometry(0.015, 0.015, 6).rotateZ(Math.PI / 2), M('#ddd'), 0, 2.6, 0);
    ['#ff8fc8', '#ffffff', '#2a75bb', '#ffd84a', '#3ecf8e'].forEach((c, i) => mesh(o, new THREE.PlaneGeometry(0.9, 0.7 + (i % 2) * 0.4), M(c, { side: THREE.DoubleSide }), -2.2 + i * 1.1, 2.6 - (0.35 + (i % 2) * 0.2), 0));
  });
  // éolienne (le rotor est animé à part)
  proto('eolienne', o => { mesh(o, new THREE.CylinderGeometry(0.22, 0.42, 16, 10), white, 0, 8, 0); mesh(o, new THREE.BoxGeometry(0.7, 0.7, 1.6), white, 0, 16.1, 0); });
  proto('rotor', o => { mesh(o, new THREE.SphereGeometry(0.4, 10, 8), white); for (let i = 0; i < 3; i++) { const b = mesh(o, new THREE.BoxGeometry(0.5, 6.2, 0.08).translate(0, 3.1, 0), white); b.rotation.z = i * TAU / 3; } });
  // pylône électrique stylisé (treillis)
  proto('pylone', o => {
    const s = M('#9aa3ad', { metalness: 0.6, roughness: 0.35 });
    for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) mesh(o, new THREE.BoxGeometry(0.18, 15, 0.18), s, x * 0.9, 7.5, z * 0.9, z * 0.07, 0, -x * 0.07);
    for (let i = 0; i < 6; i++) { const y = 1 + i * 2.5, w = 2.2 - i * 0.28; mesh(o, new THREE.BoxGeometry(w, 0.12, 0.12), s, 0, y, w / 2 - 0.1); mesh(o, new THREE.BoxGeometry(w, 0.12, 0.12), s, 0, y, -w / 2 + 0.1); mesh(o, new THREE.BoxGeometry(0.12, 0.12, w), s, w / 2 - 0.1, y, 0); mesh(o, new THREE.BoxGeometry(0.12, 0.12, w), s, -w / 2 + 0.1, y, 0); }
    mesh(o, new THREE.BoxGeometry(5.5, 0.22, 0.22), s, 0, 13.5, 0); mesh(o, new THREE.BoxGeometry(3.6, 0.22, 0.22), s, 0, 11.2, 0);
    for (const x of [-2.6, 2.6, -1.7, 1.7]) mesh(o, new THREE.CylinderGeometry(0.12, 0.12, 0.6, 6), M('#5ab4ff', { emissive: '#2a6aff', emissiveIntensity: 0.6 }), x, Math.abs(x) > 2 ? 13.1 : 10.8, 0);
    mesh(o, new THREE.BoxGeometry(0.9, 0.9, 0.05), M('#ffd000'), 0, 3.2, 0.92);
  });
  // panneau solaire
  proto('solaire', o => {
    const t = canvasTex(128, 64, (g, W, H) => { g.fillStyle = '#163a6e'; g.fillRect(0, 0, W, H); g.strokeStyle = '#8fb8e8'; g.lineWidth = 2; for (let x = 0; x <= W; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } });
    mesh(o, new THREE.BoxGeometry(3.6, 0.08, 1.9), M('#ffffff', { map: t, metalness: 0.4, roughness: 0.25 }), 0, 1.4, 0, -0.5); for (const x of [-1.5, 1.5]) { mesh(o, new THREE.BoxGeometry(0.1, 1.6, 0.1), metal, x, 0.8, 0.5); mesh(o, new THREE.BoxGeometry(0.1, 0.9, 0.1), metal, x, 0.45, -0.5); }
  });
  // transformateur (boîte grise + panneau « danger »)
  proto('transfo', o => {
    mesh(o, new THREE.BoxGeometry(2.4, 2.2, 1.6), M('#7d8794', { metalness: 0.5, roughness: 0.4 }), 0, 1.1, 0);
    for (let i = 0; i < 5; i++) mesh(o, new THREE.BoxGeometry(0.06, 1.6, 0.25), M('#5c6570'), -0.9 + i * 0.45, 1.1, 0.85);
    const t = canvasTex(64, 64, (g, W, H) => { g.fillStyle = '#ffd000'; g.beginPath(); g.moveTo(W / 2, 4); g.lineTo(W - 4, H - 6); g.lineTo(4, H - 6); g.closePath(); g.fill(); g.strokeStyle = '#111'; g.lineWidth = 4; g.stroke(); g.fillStyle = '#111'; g.font = 'bold 36px sans-serif'; g.textAlign = 'center'; g.fillText('⚡', W / 2, H - 14); });
    mesh(o, new THREE.PlaneGeometry(0.8, 0.8), new THREE.MeshBasicMaterial({ map: t, transparent: true }), 0, 1.6, 0.81);
    for (const x of [-0.7, 0, 0.7]) mesh(o, new THREE.CylinderGeometry(0.1, 0.14, 0.6, 8), M('#e8e8e8'), x, 2.5, 0);
  });
  // borne de recharge « Pokéwatt »
  proto('borne', o => { mesh(o, new THREE.BoxGeometry(0.8, 1.9, 0.5), M('#ffd000', { metalness: 0.3, roughness: 0.4 }), 0, 0.95, 0); mesh(o, new THREE.BoxGeometry(0.55, 0.4, 0.05), M('#123', { emissive: '#3af', emissiveIntensity: 0.9 }), 0, 1.45, 0.26); mesh(o, new THREE.TorusGeometry(0.18, 0.05, 6, 12), M('#222'), 0.42, 0.9, 0); });
  // bac à fleurs en bois
  proto('jardiniere', o => { mesh(o, new THREE.BoxGeometry(3.2, 0.7, 1.0), wood, 0, 0.35, 0); mesh(o, new THREE.BoxGeometry(3.0, 0.1, 0.8), M('#4a3020'), 0, 0.68, 0); });
  // étal de marché : comptoir à 1,3 de haut (façade côté +z), auvent rayé
  [['#e3350d', '#ffffff'], ['#3ecf8e', '#ffffff'], ['#2a75bb', '#ffffff'], ['#ffd000', '#1a1a22']].forEach((c, i) => proto('etal' + i, o => {
    mesh(o, new THREE.BoxGeometry(4.2, 1.3, 1.6), wood, 0, 0.65, 0); mesh(o, new THREE.BoxGeometry(4.4, 0.1, 1.8), M('#c9944a'), 0, 1.33, 0);
    mesh(o, new THREE.BoxGeometry(4.0, 0.9, 0.06), M(c[0]), 0, 0.75, 0.82);
    for (const x of [-2.05, 2.05]) for (const z of [-0.75, 0.75]) mesh(o, new THREE.BoxGeometry(0.12, 3.6, 0.12), dark, x, 1.8, z);
    mesh(o, new THREE.BoxGeometry(4.6, 0.08, 2.4), M('#ffffff', { map: stripes(c, 10) }), 0, 3.65, 0.25, 0.18);
    mesh(o, new THREE.BoxGeometry(4.6, 0.5, 0.05), M('#ffffff', { map: stripes(c, 10) }), 0, 3.3, 1.45);
  }));
  // petit kiosque (glaces, crêpes, café…) : on y accroche une enseigne
  [['#ff8fc8', '#ffffff', '#f4e4d0'], ['#2a75bb', '#ffffff', '#e8f0f8'], ['#ffd000', '#1a1a22', '#3a3a48'], ['#c0392b', '#ffffff', '#efe2c8']].forEach((c, i) => proto('kiosque' + i, o => {
    const wall = M(c[2]);
    mesh(o, new THREE.BoxGeometry(5, 1.3, 0.8), wall, 0, 0.65, 1.6); mesh(o, new THREE.BoxGeometry(5.2, 0.12, 1.1), M('#c9944a'), 0, 1.36, 1.6);
    mesh(o, new THREE.BoxGeometry(4.8, 0.08, 3.8), M('#c9944a'), 0, 0.04, 0);
    mesh(o, new THREE.BoxGeometry(5, 3.0, 0.2), wall, 0, 2.8, -1.9); for (const x of [-2.4, 2.4]) mesh(o, new THREE.BoxGeometry(0.2, 3.0, 4), wall, x, 2.8, 0);
    for (const x of [-2.4, 2.4]) mesh(o, new THREE.BoxGeometry(0.25, 3.0, 0.25), M(c[0]), x, 2.8, 1.9);
    mesh(o, new THREE.BoxGeometry(5.6, 0.6, 0.12), M(c[0]), 0, 4.45, 2.0);
    mesh(o, new THREE.ConeGeometry(4.1, 2.0, 4).rotateY(Math.PI / 4), M('#ffffff', { map: stripes([c[0], c[1]], 8) }), 0, 5.3, 0);
    mesh(o, new THREE.BoxGeometry(5.6, 0.08, 1.8), M('#ffffff', { map: stripes([c[0], c[1]], 10) }), 0, 4.2, 2.8, 0.35);
  }));
  // tas de foin
  proto('foin', o => { mesh(o, new THREE.CylinderGeometry(0.9, 0.9, 1.3, 14).rotateZ(Math.PI / 2), M('#e0c060', { roughness: 1 }), 0, 0.9, 0); });
  // épouvantail
  proto('epouvantail', o => {
    mesh(o, new THREE.BoxGeometry(0.15, 3.2, 0.15), dark, 0, 1.6, 0); mesh(o, new THREE.BoxGeometry(2.2, 0.14, 0.14), dark, 0, 2.4, 0);
    mesh(o, new THREE.BoxGeometry(1.1, 1.1, 0.5), M('#3d6bb0'), 0, 2.2, 0); mesh(o, new THREE.SphereGeometry(0.42, 10, 8), M('#e8d29a'), 0, 3.15, 0);
    mesh(o, new THREE.ConeGeometry(0.7, 0.6, 12), M('#c9944a'), 0, 3.55, 0); mesh(o, new THREE.CylinderGeometry(0.75, 0.75, 0.06, 12), M('#c9944a'), 0, 3.3, 0);
  });
}

/* ---------- contour encré pour les instances ---------- */
const outlineInst = new THREE.ShaderMaterial({
  uniforms: outlineMat.uniforms,
  vertexShader: `uniform float uThick; uniform float uAspect;
    #include <fog_pars_vertex>
    void main(){
      vec4 wp = instanceMatrix * vec4(position, 1.0);
      vec4 mvPosition = modelViewMatrix * wp;
      vec4 clip = projectionMatrix * mvPosition;
      vec3 n = normalize(normalMatrix * mat3(instanceMatrix) * normal);
      vec2 d = normalize(n.xy + vec2(1e-5));
      float k = uThick * min(1.0, 14.0 / max(clip.w, 0.001));
      clip.xy += vec2(d.x / uAspect, d.y) * k * clip.w;
      gl_Position = clip;
      #include <fog_vertex>
    }`,
  fragmentShader: outlineMat.fragmentShader, side: THREE.BackSide, fog: true,
});

/**
 * Lot d'objets d'une zone. add() note une position, build() crée une instance par pièce.
 * h : hauteur voulue (le modèle est mis à l'échelle), sinon s : échelle brute.
 */
export class Props {
  constructor() { this.list = new Map(); }
  add(key, x, y, z, ry = 0, o = {}) {
    const P = partsOf(key); if (!P) return this;
    const s = o.h ? o.h / Math.max(0.01, P.h) : (o.s || 1);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y - P.y0 * s + (o.dy || 0), z), new THREE.Quaternion().setFromEuler(new THREE.Euler(o.rx || 0, ry, o.rz || 0)), new THREE.Vector3(s, s * (o.sy || 1), s));
    if (!this.list.has(key)) this.list.set(key, []);
    this.list.get(key).push({ m, big: s * P.h > (o.minOutline ?? 0.9) });
    return this;
  }
  build(parent) {
    const root = new THREE.Group(); parent.add(root);
    const c = new THREE.Vector3(), v = new THREE.Vector3(); let n = 0;
    for (const items of this.list.values()) for (const it of items) { c.add(v.setFromMatrixPosition(it.m)); n++; }
    if (n) c.divideScalar(n); ZONES.push({ root, x: c.x, z: c.z }); root.userData.noCull = true;
    for (const [key, items] of this.list) {
      const P = partsOf(key);
      for (const part of P.parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, items.length);
        items.forEach((it, i) => im.setMatrixAt(i, it.m)); im.castShadow = items.some(it => it.big); im.receiveShadow = true; im.computeBoundingSphere(); root.add(im);
        const big = items.filter(it => it.big);
        if (big.length && part.geo.attributes.normal && !part.mat.transparent) {
          const ol = new THREE.InstancedMesh(part.geo, outlineInst, big.length); big.forEach((it, i) => ol.setMatrixAt(i, it.m)); ol.isOutline = true; ol.castShadow = false; ol.computeBoundingSphere(); root.add(ol);
        }
      }
    }
    return root;
  }
}

/* ---------- chaque ville n'est dessinée que lorsqu'on s'en approche ---------- */
export const ZONES = [];
export function cullZones(camPos, out = true) { for (const z of ZONES) z.root.visible = out && (z.x - camPos.x) ** 2 + (z.z - camPos.z) ** 2 < 330 * 330; }

/* ---------- Pokémon posés dans le décor : ils te regardent (toujours face à la caméra) ---------- */
export const MONS = [];
export function staticMon(parent, x, y, z, dex, size, o = {}) {
  const sp = new THREE.Sprite(inkSprite(new THREE.SpriteMaterial({ map: monTexture(dex, !!o.shiny), transparent: true, alphaTest: 0.08 })));
  sp.scale.set(size, size, 1); sp.renderOrder = 3; sp.userData.noToon = true; sp.userData.noCull = true; parent.add(sp);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false }));
  sh.scale.setScalar(size * 0.6); sh.position.set(x, y + 0.06, z); sh.userData.noToon = true; sh.userData.noCull = true; parent.add(sh);
  const m = { sp, sh, x, y: y + (o.lift || 0), z, size, t: Math.random() * 5, mode: o.mode || 'idle', ph: Math.random() * TAU, sleep: o.sleep };
  sp.position.set(x, m.y + size * 0.5, z);
  if (o.sleep) { const zz = new THREE.Sprite(new THREE.SpriteMaterial({ map: zzzTex(), transparent: true, depthWrite: false })); zz.scale.set(size * 0.45, size * 0.45, 1); zz.userData.noToon = true; zz.userData.noCull = true; parent.add(zz); m.zz = zz; }
  MONS.push(m); return m;
}
let ZZZ = null;
function zzzTex() { return ZZZ || (ZZZ = canvasTex(64, 64, (g, W, H) => { g.fillStyle = '#ffffff'; g.strokeStyle = '#2a3a6a'; g.lineWidth = 5; g.font = 'bold 30px sans-serif'; g.strokeText('Z', 8, 56); g.fillText('Z', 8, 56); g.font = 'bold 22px sans-serif'; g.strokeText('z', 34, 32); g.fillText('z', 34, 32); g.font = 'bold 15px sans-serif'; g.strokeText('z', 50, 14); g.fillText('z', 50, 14); })); }
/** petite animation : respiration, petits sauts, lévitation, sommeil */
export function updateMons(dt, camPos, out = true) {
  const t = G.time;
  for (const m of MONS) {
    const near = out && (m.x - camPos.x) ** 2 + (m.z - camPos.z) ** 2 < 220 * 220; m.sp.visible = m.sh.visible = near; if (m.zz) m.zz.visible = near; if (!near) continue;
    let dy = 0, sx = 1, sy = 1;
    if (m.mode === 'float') dy = 0.6 + Math.sin(t * 2 + m.ph) * 0.35;
    else if (m.mode === 'swim') { dy = Math.sin(t * 1.6 + m.ph) * 0.18; }
    else if (m.sleep) { const b = Math.sin(t * 1.4 + m.ph) * 0.03; sx = 1 + b; sy = 1 - b; }
    else { m.t -= dt; if (m.t < 0) m.t = 2.5 + Math.random() * 4; if (m.t < 0.45) dy = Math.sin(m.t / 0.45 * Math.PI) * m.size * 0.18; const b = Math.sin(t * 2.2 + m.ph) * 0.025; sx = 1 - b; sy = 1 + b; }
    m.sp.scale.set(m.size * sx, m.size * sy, 1); m.sp.position.set(m.x, m.y + m.size * sy * 0.5 + dy, m.z);
    m.sh.scale.setScalar(m.size * 0.6 * (1 - Math.min(0.4, dy / 4)));
    if (m.zz) { const k = (t * 0.5 + m.ph) % 1; m.zz.position.set(m.x + m.size * 0.3, m.y + m.size * (0.9 + k * 0.5), m.z); m.zz.material.opacity = 1 - k; }
  }
}
/** Statue de Pokémon (silhouette taillée dans la pierre ou le bronze, sur un socle) */
export function monStatue(parent, x, y, z, ry, dex, size, metal = 'pierre') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const col = metal === 'bronze' ? '#b07a3a' : metal === 'or' ? '#e8c050' : '#b8b0a2';
  const base = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9, 1.6, size * 0.5 + 0.8), M('#8a8072')); base.position.y = 0.8; base.castShadow = true; g.add(base);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(size * 0.9 + 0.4, 0.3, size * 0.5 + 1.2), M('#a39b8c')); cap.position.y = 1.75; g.add(cap);
  const shiny = metal !== 'pierre';
  const mat = new THREE.MeshStandardMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, color: col, metalness: shiny ? 0.55 : 0.05, roughness: shiny ? 0.3 : 0.9, emissive: shiny ? col : '#000000', emissiveIntensity: shiny ? 0.22 : 0 });
  // niveaux de gris de l'illustration × couleur du matériau (pierre, bronze ou or), avec un reflet qui balaie la statue
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.fragmentShader = 'uniform float uTime;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float lum = dot(sampledDiffuseColor.rgb, vec3(0.299, 0.587, 0.114));
      diffuseColor.rgb = vec3(${shiny ? '0.62 + lum * 0.75' : '0.35 + lum * 0.9'}) * diffuse;
      ${shiny ? 'float band = smoothstep(0.12, 0.0, abs(fract(vMapUv.x * 0.7 + vMapUv.y * 0.5 - uTime * 0.18) - 0.5)); diffuseColor.rgb += band * 0.35;' : ''}`);
  };
  mat.customProgramCacheKey = () => 'statue' + metal;
  // trois couches décalées : un peu d'épaisseur sans coût
  for (let i = 0; i < 3; i++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat); p.position.set(0, 1.9 + size * 0.44, (i - 1) * 0.08); p.castShadow = true; p.userData.noToon = true; g.add(p); }
  return g;
}
