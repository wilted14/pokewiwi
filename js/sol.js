/* =====================================================================
   SOLS POSÉS SUR LE RELIEF
   La physique ne connaît que la hauteur du terrain (heightFn). Les places,
   dalles, tapis, marches, ponts, estrades… sont des objets posés par-dessus :
   sans ce module, les pieds passaient dedans. Ici on retrouve la vraie
   surface visible sous le joueur (rayon vers le bas, objets fixes seulement).
   ===================================================================== */
import { THREE, scene } from './core.js';

const CELL = 16, STEP = 0.55;          // taille de case de l'index ; plus haute marche qu'on monte d'un pas
const cells = new Map(), seen = new WeakSet();
let queue = null, lastScan = -1e9;
const _b = new THREE.Box3(), _o = new THREE.Vector3(), _d = new THREE.Vector3(0, -1, 0), _n = new THREE.Vector3();
const rc = new THREE.Raycaster(), hits = [];
const key = (i, j) => i * 100003 + j;

/** l'objet (ou un parent) est-il un personnage, un feuillage, un objet à ignorer ? */
function skipChain(o) {
  for (let q = o; q; q = q.parent) { const u = q.userData; if (u && (u.char || u.foliage || u.noFloor)) return true; }
  return false;
}
function candidate(m) {
  if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || m.isOutline || !m.geometry || !m.geometry.attributes.position) return false;
  const mat = Array.isArray(m.material) ? m.material[0] : m.material;
  if (!mat || mat.transparent || mat.depthWrite === false || mat.colorWrite === false || mat.visible === false) return false;
  return !skipChain(m);
}
function add(m) {
  m.updateWorldMatrix(true, false);
  const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
  _b.copy(g.boundingBox).applyMatrix4(m.matrixWorld);
  const sx = _b.max.x - _b.min.x, sz = _b.max.z - _b.min.z;
  if (!(sx > 0.25 && sz > 0.25) || sx > 170 || sz > 170) return;   // le terrain lui-même (immense) suit déjà heightFn
  const w = m.matrixWorld.elements, e = { m, box: _b.clone(), px: w[12], py: w[13], pz: w[14] };
  for (let i = Math.floor(_b.min.x / CELL); i <= Math.floor(_b.max.x / CELL); i++)
    for (let j = Math.floor(_b.min.z / CELL); j <= Math.floor(_b.max.z / CELL); j++) {
      const k = key(i, j); let l = cells.get(k); if (!l) cells.set(k, l = []); l.push(e);
    }
}
/** indexe peu à peu les objets de la scène (les intérieurs apparaissent plus tard : on repasse toutes les 4 s) */
function tick() {
  const now = performance.now();
  if (!queue && now - lastScan > 4000) { lastScan = now; queue = []; scene.traverse(o => { if (o.isMesh && !seen.has(o)) { seen.add(o); queue.push(o); } }); }
  if (queue) { const end = Math.max(0, queue.length - 2500); for (let i = queue.length - 1; i >= end; i--) { const m = queue[i]; if (candidate(m)) add(m); } queue.length = end; if (!end) queue = null; }
}
function shown(o) { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }

/**
 * hauteur du sol sous (x, z) : au moins `ground` (le relief), ou le dessus d'un objet fixe
 * (dalle, tapis, marche, pont…) qui n'est pas plus haut qu'une marche au-dessus de `feet`.
 */
export function floorAt(x, z, ground, feet) {
  tick();
  const l = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); if (!l) return ground;
  const top = Math.max(ground, feet) + STEP;
  let best = ground;
  for (const e of l) {
    const b = e.box;
    if (x < b.min.x || x > b.max.x || z < b.min.z || z > b.max.z || b.max.y <= best + 0.01 || b.min.y > top) continue;
    const m = e.m, w = m.matrixWorld.elements;
    if (w[12] !== e.px || w[13] !== e.py || w[14] !== e.pz) continue;   // un objet qui bouge (véhicule, Pokémon…) : on ne marche pas dessus
    if (!m.parent || !shown(m)) continue;
    rc.set(_o.set(x, top, z), _d); rc.far = top - best + 0.01; hits.length = 0;
    m.raycast(rc, hits);
    for (const h of hits) {
      if (h.point.y <= best || h.point.y > top || !h.face) continue;
      _n.copy(h.face.normal).transformDirection(m.matrixWorld);
      if (_n.y > 0.55) best = h.point.y;   // une surface à peu près horizontale (pas un mur)
    }
  }
  return best;
}
