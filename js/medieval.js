/* =====================================================================
   BÂTIMENTS MÉDIÉVAUX FANTAISIE
   Assemblés à partir des kits Kenney « Fantasy Town Kit » et « Castle Kit »
   (licence CC0) : murs de pierre, étages à colombages, toits à pignon,
   cheminées, tours de château, remparts, bannières…
   ===================================================================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const loader = new GLTFLoader();
const SRC = new Map();          // 'town/wall' -> scène source
const TEX = new Map();          // variantes de la texture (toits recolorés)

const TOWN = ['wall', 'wall-window-shutters', 'wall-window-glass', 'wall-window-round', 'wall-door', 'wall-doorway-round', 'wall-detail-cross', 'wall-detail-diagonal',
  'wall-wood', 'wall-wood-window-shutters', 'wall-wood-window-glass', 'wall-wood-window-round', 'wall-wood-detail-cross', 'wall-wood-detail-diagonal', 'wall-wood-door',
  'roof-gable', 'chimney', 'pillar-stone', 'pillar-wood', 'overhang', 'banner-red', 'banner-green', 'lantern', 'stall-red', 'stall-green', 'stall', 'stall-bench', 'cart', 'fence', 'hedge', 'hedge-large',
  'fountain-round', 'fountain-center', 'cart-high', 'windmill', 'blade', 'watermill', 'wheel', 'stairs-stone', 'tree', 'tree-high', 'rock-large', 'rock-wide', 'balcony-wall'];
const CASTLE = ['wall', 'wall-corner', 'wall-doorway', 'wall-pillar', 'gate', 'tower-square-base', 'tower-square-mid', 'tower-square-mid-windows', 'tower-square-top-roof', 'tower-square-roof', 'tower-square-top',
  'tower-hexagon-base', 'tower-hexagon-mid', 'tower-hexagon-roof', 'tower-base', 'tower-top', 'flag-banner-long', 'flag-banner-short', 'flag', 'flag-pennant', 'flag-wide', 'stairs-stone-square', 'rocks-large', 'bridge-straight'];

export async function loadMedieval(base = "") {
  const jobs = [];
  for (const n of TOWN) jobs.push(loader.loadAsync(`${base}assets/kenney/town/${n}.glb`).then(g => SRC.set('town/' + n, g.scene)).catch(() => {}));
  for (const n of CASTLE) jobs.push(loader.loadAsync(`${base}assets/kenney/castle/${n}.glb`).then(g => SRC.set('castle/' + n, g.scene)).catch(() => {}));
  await Promise.all(jobs);
}

/** Variante de la palette Kenney : les teintes « toit » (sarcelle) sont remplacées par une couleur */
function recolorMap(map, hex) {
  const key = map.uuid + hex; if (TEX.has(key)) return TEX.get(key);
  const img = map.image, c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d'); g.drawImage(img, 0, 0); const d = g.getImageData(0, 0, c.width, c.height), p = d.data;
  const to = new THREE.Color(hex), hsl = {}, t = {}; to.getHSL(t); const col = new THREE.Color();
  for (let i = 0; i < p.length; i += 4) {
    col.setRGB(p[i] / 255, p[i + 1] / 255, p[i + 2] / 255); col.getHSL(hsl);
    if (hsl.h > 0.40 && hsl.h < 0.72 && hsl.s > 0.3) { col.setHSL(t.h, Math.min(1, t.s * 0.95 + 0.05), Math.max(0.12, Math.min(0.85, hsl.l * (t.l / 0.45)))); p[i] = col.r * 255; p[i + 1] = col.g * 255; p[i + 2] = col.b * 255; }
  }
  g.putImageData(d, 0, 0); const tex = new THREE.CanvasTexture(c); tex.colorSpace = map.colorSpace; tex.flipY = map.flipY; tex.magFilter = map.magFilter; tex.minFilter = map.minFilter;
  TEX.set(key, tex); return tex;
}
const MAT_CACHE = new Map();
/** Copie d'une pièce du kit (avec, si besoin, sa couleur de toit) */
export function piece(name, roof) {
  const src = SRC.get(name); if (!src) return new THREE.Group();
  const o = src.clone(true);
  o.traverse(m => {
    if (!m.isMesh) return; m.castShadow = m.receiveShadow = true;
    if (roof && m.material.map) { const k = m.material.uuid + roof; if (!MAT_CACHE.has(k)) { const mm = m.material.clone(); mm.map = recolorMap(m.material.map, roof); MAT_CACHE.set(k, mm); } m.material = MAT_CACHE.get(k); }
  });
  return o;
}
function put(parent, name, x, y, z, ry = 0, s = 1, roof) { const o = piece(name, roof); o.position.set(x, y, z); o.rotation.y = ry; if (s !== 1) o.scale.setScalar(s); parent.add(o); return o; }
const putT = (g, n, ...a) => put(g, 'town/' + n, ...a), putC = (g, n, ...a) => put(g, 'castle/' + n, ...a);
// orientation : une pièce de mur est posée sur le bord +x de sa case ; on la tourne vers l'extérieur
const FACE = { px: 0, nz: Math.PI / 2, nx: Math.PI, pz: -Math.PI / 2 };

/**
 * Maison assemblée. w × d cases, `floors` étages (rez-de-chaussée en pierre, étages en colombages).
 * La façade (porte) est du côté +z. Retourne { group, w, d, h, doorZ } en unités du monde (×U).
 */
export function buildHouse(o = {}) {
  const w = o.w || 3, d = o.d || 2, floors = o.floors || 2, U = o.U || 4.2, roof = o.roof || '#c0392b', seed = o.seed || 1;
  let s = seed; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const root = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(U); root.add(g);
  const cx = i => i - (w - 1) / 2, cz = j => j - (d - 1) / 2;
  const doorI = o.doorAt ?? Math.floor(w / 2);
  for (let f = 0; f < floors; f++) {
    const stone = f === 0 || o.allStone, y = f;
    const win = stone ? ['wall-window-shutters', 'wall-window-glass', 'wall', 'wall-window-round'] : ['wall-wood-window-shutters', 'wall-wood-window-glass', 'wall-wood-detail-cross', 'wall-wood-window-round', 'wall-wood-detail-diagonal'];
    const pick = () => win[Math.floor(R() * win.length)];
    for (let i = 0; i < w; i++) {
      // façade (+z) et arrière (-z)
      let front = pick(); if (f === 0 && i === doorI) front = o.doorway ? 'wall-doorway-round' : 'wall-door';
      putT(g, front, cx(i), y, cz(d - 1), FACE.pz);
      putT(g, pick(), cx(i), y, cz(0), FACE.nz);
    }
    for (let j = 0; j < d; j++) { putT(g, pick(), cx(w - 1), y, cz(j), FACE.px); putT(g, pick(), cx(0), y, cz(j), FACE.nx); }
    // poteaux aux angles
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) putT(g, stone ? 'pillar-stone' : 'pillar-wood', sx * w / 2 - sx * 0.05, y, sz * d / 2 - sz * 0.05);
  }
  // toit à deux pans (faîtage selon x) : un module « pignon » par colonne, étiré sur la profondeur
  const ry = floors;
  for (let i = 0; i < w; i++) { const r = putT(g, 'roof-gable', cx(i), ry, 0, 0, 1, roof); r.scale.set(1, 0.75 + d * 0.35, d * 0.98); }
  if (o.chimney !== false) { const c = putT(g, 'chimney', cx(w - 1) - 0.25, ry, -d * 0.22, 0); c.scale.set(1, 1.1, 1); }
  if (o.banner) putT(g, o.banner === 'green' ? 'banner-green' : 'banner-red', cx(doorI) + 0.6, floors - 1, cz(d - 1), FACE.pz);
  if (o.overhang) for (let i = 0; i < w; i++) if (i !== doorI) putT(g, 'overhang', cx(i), 0, cz(d - 1), FACE.pz);
  root.userData.size = { w: w * U, d: d * U, h: (floors + 0.6) * U };
  return root;
}

/** Château-Arène : remparts, tours d'angle, donjon, porte à herse, bannières */
export function buildCastle(o = {}) {
  const w = o.w || 7, d = o.d || 6, U = o.U || 5, roof = o.roof || '#3f5bd8';
  const root = new THREE.Group(), g = new THREE.Group(); g.scale.setScalar(U); root.add(g);
  const half = (w - 1) / 2, halfD = (d - 1) / 2, gateI = Math.floor(w / 2);
  // remparts
  for (let i = 0; i < w; i++) for (const side of [1, -1]) {
    const x = i - half, z = side * halfD; if (i === 0 || i === w - 1) continue;
    if (side === 1 && i === gateI) {
      // porte monumentale : deux tours hexagonales et une herse relevée
      for (const sx of [-1, 1]) { putC(g, 'tower-hexagon-base', x + sx * 0.72, 0, z + 0.15); putC(g, 'tower-hexagon-mid', x + sx * 0.72, 1.31, z + 0.15); putC(g, 'tower-hexagon-roof', x + sx * 0.72, 1.77, z + 0.15, 0, 1, roof); }
      const gt = putC(g, 'gate', x, 0.62, z + 0.05, Math.PI / 2); gt.scale.set(1, 0.8, 1.15);
      continue;
    }
    putC(g, 'wall', x, 0, z, side === 1 ? 0 : Math.PI);
  }
  for (let j = 1; j < d - 1; j++) for (const side of [1, -1]) putC(g, 'wall', side * half, 0, j - halfD, side * Math.PI / 2);
  // tours d'angle
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = sx * half, z = sz * halfD;
    putC(g, 'tower-square-base', x, 0, z); putC(g, 'tower-square-mid-windows', x, 1.01, z); putC(g, 'tower-square-mid', x, 2.02, z); putC(g, 'tower-square-roof', x, 3.03, z, 0, 1, roof);
    putC(g, 'flag-pennant', x, 5.0, z);
  }
  // donjon au fond
  const kz = -halfD + 1.4;
  for (const [x, z] of [[-0.6, kz], [0.6, kz]]) { putC(g, 'tower-square-base', x, 0, z); putC(g, 'tower-square-mid-windows', x, 1.01, z); putC(g, 'tower-square-mid-windows', x, 2.02, z); putC(g, 'tower-square-mid', x, 3.03, z); }
  putC(g, 'tower-square-roof', -0.6, 4.04, kz, 0, 1, roof); putC(g, 'tower-square-roof', 0.6, 4.04, kz, 0, 1, roof);
  // bannières sur la façade
  for (const x of [-1.6, 1.6]) putC(g, 'flag-banner-long', x, -0.6, halfD + 0.52, -Math.PI / 2, 0.9);
  root.userData.size = { w: w * U, d: d * U, h: 6 * U };
  return root;
}
/** Fusionne toutes les pièces d'un bâtiment par matériau : 1 à 3 appels de dessin au lieu de 60 */
export function bake(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), byMat = new Map(), m4 = new THREE.Matrix4();
  root.traverse(o => { if (!o.isMesh) return; const k = o.material; if (!byMat.has(k)) byMat.set(k, []); const g = o.geometry.clone(); g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n); byMat.get(k).push(g); });
  const out = new THREE.Group(); out.position.copy(root.position); out.rotation.copy(root.rotation); out.scale.copy(root.scale); out.userData = root.userData;
  for (const [mat, list] of byMat) { const merged = mergeGeometries(list, false); if (!merged) continue; const m = new THREE.Mesh(merged, mat); m.castShadow = m.receiveShadow = true; out.add(m); list.forEach(g => g.dispose()); }
  return out;
}
export { put, SRC };
