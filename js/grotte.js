/* =====================================================================
   LA GROTTE DU MONT-ÉCLAIR (Route 3) — deux niveaux
   Assemblée avec le « Modular Cave Kit » de Kenney (licence CC0) :
   couloirs, virages, salles, escaliers. Ambiance sombre, cristaux
   lumineux, Pokémon des cavernes, et la Team Pflicht qui creuse…
   ===================================================================== */
import { THREE, scene, TAU } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXTRA_LANDS } from './world.js';
import { ROOMS } from './interieurs.js';
import { addOutlines } from './style.js';
import { loadPolys, poly } from './polyprops.js';

/* modèles 3D poly.pizza (assets/poly, crédits dans assets/CREDITS.txt) : cristaux, rochers, stalagmites, cailloux, champignons */
const CAVE_POLY = ['o12', 'g11', 'g9', 'r37', 'r39', 'o1', 'o2', 'o18', 'o42'];
const GLOW = new Map();
/** les cristaux brillent dans le noir : copie du matériau avec une lueur de sa propre couleur */
const glowMat = (m, k = 0.45) => { if (!GLOW.has(m)) { const c = m.clone(); if (c.emissive) { if (c.map) { c.emissiveMap = c.map; c.emissive.setScalar(k); } else c.emissive.copy(c.color).multiplyScalar(k); c.emissiveIntensity = 1; } GLOW.set(m, c); } return GLOW.get(m); };
const glowing = g => g.traverse(m => { if (m.isMesh) { m.material = glowMat(m.material); m.castShadow = false; } });
/** pose un modèle dans le groupe d'un niveau (coordonnées du niveau) ; o.solid(r) reçoit un rayon de collision une fois le modèle chargé */
export function caveProp(g, name, x, z, o) { const m = poly(name, { ...o, onReady: (o.glow || o.solid) ? (pg, k, size) => { if (o.glow) glowing(pg); if (o.solid) o.solid(Math.max(size.x, size.z) * k * 0.38); } : null }); m.position.set(x, o.y ?? -0.05, z); m.updateMatrix(); m.matrixAutoUpdate = false; m.traverse(k => { k.userData.keep = true; }); g.add(m); return m; }

const S = 2.6, C = 4 * S;               // échelle du kit, taille d'une case
const loader = new GLTFLoader(), SRC = new Map();
const PIECES = ['corridor', 'corridor-corner', 'corridor-intersection', 'room-small', 'room-large', 'room-wide', 'stairs', 'gate-rock', 'gate', 'ladder'];
async function loadCave() { await Promise.all(PIECES.map(n => loader.loadAsync(`assets/kenney/cave/${n}.glb`).then(g => SRC.set(n, g.scene)).catch(() => {}))); }

/* orientation : rotation (en quarts de tour) → côtés ouverts. Les virages sont ouverts en -x et -z à 0°. */
const CAVE_FLOOR = 0.26;   // dessus du sol des pièces du kit : on les abaisse d’autant, les pieds sont SUR le sol
const ROT = { 0: 0, 1: Math.PI / 2, 2: Math.PI, 3: -Math.PI / 2 };

/* roche plus sombre et plus froide que la palette d'origine : ambiance de caverne */
const DIM = new Map();
const dimMat = m => { if (!DIM.has(m)) { const c = m.clone(); c.color = new THREE.Color('#8f8496'); DIM.set(m, c); } return DIM.get(m); };
/** Construit un niveau de grotte à partir d'un plan (cases de 4 unités du kit) */
function buildFloor(id, def, ox, oy, oz) {
  const g = new THREE.Group(); g.position.set(ox, oy, oz); g.visible = false; scene.add(g);
  const rects = [], R = (x0, x1, z0, z1) => rects.push([x0, x1, z0, z1]);
  const put = (name, i, j, rot = 0, sc = S) => { const src = SRC.get(name); if (!src) return null; const o = src.clone(true); o.scale.setScalar(sc); o.position.set(i * C, -CAVE_FLOOR, j * C); o.rotation.y = ROT[rot] ?? rot; o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; m.userData.keep = true; m.material = dimMat(m.material); } }); g.add(o); addOutlines(o, 0.3); o.traverse(m => { if (m.isMesh) m.userData.keep = true; }); return o; };
  for (const [kind, i, j, rot = 0] of def.pieces) {
    const x = i * C, z = j * C, e = 2.4 * S;   // les couloirs débordent dans les salles voisines
    if (kind === 'small') { put('room-small', i, j); R(x - 4.6 * S, x + 4.6 * S, z - 4.6 * S, z + 4.6 * S); }
    else if (kind === 'large') { put('room-large', i, j); R(x - 8.6 * S, x + 8.6 * S, z - 8.6 * S, z + 8.6 * S); }
    else if (kind === 'wide') { put('room-wide', i, j); R(x - 8.6 * S, x + 8.6 * S, z - 4.6 * S, z + 4.6 * S); }
    else if (kind === 'h') { put('corridor', i, j, 0); R(x - 2 * S - e, x + 2 * S + e, z - 0.95 * S, z + 0.95 * S); }
    else if (kind === 'v') { put('corridor', i, j, 1); R(x - 0.95 * S, x + 0.95 * S, z - 2 * S - e, z + 2 * S + e); }
    else if (kind === 'corner') {
      // ouvertures selon la rotation : 0 → -x,-z · 1 → +z,-x · 2 → +x,+z · 3 → -z,+x
      put('corridor-corner', i, j, rot);
      const open = [['-x', '-z'], ['+z', '-x'], ['+x', '+z'], ['-z', '+x']][rot];
      R(x - 0.95 * S, x + 0.95 * S, z - 0.95 * S, z + 0.95 * S);
      for (const o of open) { if (o === '-x') R(x - 2 * S - e, x, z - 0.95 * S, z + 0.95 * S); if (o === '+x') R(x, x + 2 * S + e, z - 0.95 * S, z + 0.95 * S); if (o === '-z') R(x - 0.95 * S, x + 0.95 * S, z - 2 * S - e, z); if (o === '+z') R(x - 0.95 * S, x + 0.95 * S, z, z + 2 * S + e); }
    }
    // pièces placées en unités du kit (i, j = x, z) : bouchons de rocher, porte de sortie, escalier
    else if (kind === 'cap' || kind === 'gate' || kind === 'stairs') { const o = put({ cap: 'gate-rock', gate: 'gate', stairs: 'stairs' }[kind], 0, 0, rot); if (o) o.position.set(i * S, -CAVE_FLOOR, j * S); }
  }
  // décor : cristaux lumineux, champignons, rochers
  const decoCols = [], liveCols = [];   // cristaux et champignons : solides (on ne marche plus dedans) ; liveCols : rochers, rayon connu au chargement du modèle
  let s = def.seed || 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (const [i, j, n, rad] of def.deco || []) for (let k = 0; k < n; k++) {
    const a = rnd() * TAU, r = rad * S * (0.75 + rnd() * 0.25), x = i * C + Math.cos(a) * r, z = j * C + Math.sin(a) * r;
    const cs = 0.5 + rnd() * 0.9; decoCols.push([x, z, cs * 0.85]);
    caveProp(g, ['o12', 'g11', 'g9'][k % 3], x, z, { h: cs * (2.6 + rnd() * 1.6), ry: rnd() * TAU, glow: true });
    if (k % 3 === 0) { caveProp(g, 'o42', x + 1.5, z + 1, { h: 0.7 + rnd() * 0.7, ry: rnd() * TAU }); decoCols.push([x + 1.5, z + 1, 0.5]); }
    if (k % 2 === 1) { const b = a + 0.35, rr = rad * S * 1.02, X = i * C + Math.cos(b) * rr, Z = j * C + Math.sin(b) * rr; caveProp(g, rnd() < 0.5 ? 'r37' : 'o18', X, Z, { h: 1.6 + rnd() * 2.4, ry: rnd() * TAU, solid: r => liveCols.push({ x: ox + X, z: oz + Z, r }) }); }
    if (k % 4 === 2) { const b = a - 0.3, rr = rad * S * 1.05, X = i * C + Math.cos(b) * rr, Z = j * C + Math.sin(b) * rr; caveProp(g, 'r39', X, Z, { h: 3 + rnd() * 3, ry: rnd() * TAU, solid: r => liveCols.push({ x: ox + X, z: oz + Z, r }) }); }
    caveProp(g, rnd() < 0.5 ? 'o1' : 'o2', x + (rnd() - 0.5) * 4, z + (rnd() - 0.5) * 4, { h: 0.3 + rnd() * 0.4, ry: rnd() * TAU });
  }
  for (const [i, j, col] of def.lights || []) { const l = new THREE.PointLight(col, 35, 40, 1.6); l.position.set(i * C, 7, j * C); g.add(l); }
  // tapis de lumière sur les sorties (escaliers, sortie vers le dehors)
  for (const L of def.links) { const glow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: L.color || '#fff2b0', transparent: true, opacity: 0.45, depthWrite: false })); glow.position.set(L.at[0], 0.08, L.at[1]); g.add(glow); }
  const xs = rects.flatMap(r => [r[0], r[1]]), zs = rects.flatMap(r => [r[2], r[3]]);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minZ = Math.min(...zs), maxZ = Math.max(...zs), cxl = (minX + maxX) / 2, czl = (minZ + maxZ) / 2;
  const walk = (lx, lz) => rects.some(([x0, x1, z0, z1]) => lx > x0 + 0.2 && lx < x1 - 0.2 && lz > z0 + 0.2 && lz < z1 - 0.2);
  const room = {
    id, name: def.name, interior: true, cave: true, dark: true, noFrontExit: true, music: 'grotte', biome: 'grotte',
    x: ox + cxl, z: oz + czl, y: oy, w: maxX - minX + 30, d: maxZ - minZ + 30, limX: (maxX - minX) / 2 + 20, limZ: (maxZ - minZ) / 2 + 20, group: g,
    colliders: liveCols, boxes: [], islets: [], shape: {}, spawns: [], noItems: true, patches: [], camPitch: 1.15, camDist: 27,
    heightFn: () => oy, blocked: (x, z) => !walk(x - ox, z - oz), walk: (x, z) => walk(x - ox, z - oz), walkable: (x, z) => walk(x - ox, z - oz),
    toWorld: (lx, lz) => new THREE.Vector3(ox + lx, oy, oz + lz),
    links: def.links.map(L => ({ ...L, x: ox + L.at[0], z: oz + L.at[1] })),
    entry: { x: ox + def.spawn[0], z: oz + def.spawn[1] }, spawnYaw: def.spawnYaw ?? Math.PI,
  };
  for (const [x, z, r] of decoCols) room.colliders.push({ x: ox + x, z: oz + z, r });
  // Pokémon des cavernes : ils ne se promènent que dans les galeries
  for (const [i, j, r, lv, spawns, count] of def.patches || []) room.patches.push({ lx: i * C, lz: j * C, x: ox + i * C, z: oz + j * C, r: r * S, lv, spawns, count, ok: room.walk });
  EXTRA_LANDS.push(room); ROOMS[id] = room;
  return room;
}

/* ---------- les deux niveaux ---------- */
export async function buildCave(monFn) {
  await Promise.all([loadCave(), loadPolys(CAVE_POLY)]);
  const mon = monFn;
  const cave1 = [mon(41, 's', 'c', 3), mon(74, 's', 'c', 2.5), mon(50, 's', 'c', 2), mon(66, 's', 'u', 1.2), mon(27, 's', 'u', 1), mon(302, 's', 'u', 0.8), mon(95, 's', 'r', 0.15), mon(304, 's', 'r', 0.1), mon(303, 's', 'r', 0.08), mon(442, 's', 'r', 0.02)];
  const cave2 = [mon(41, 's', 'c', 2.5), mon(42, 's', 'u', 0.6), mon(74, 's', 'c', 2), mon(75, 's', 'u', 0.8), mon(66, 's', 'c', 1.5), mon(302, 's', 'u', 1), mon(299, 's', 'u', 0.8), mon(95, 's', 'r', 0.2), mon(408, 's', 'r', 0.05), mon(410, 's', 'r', 0.05), mon(207, 's', 'r', 0.06), mon(246, 's', 'r', 0.02), mon(443, 's', 'r', 0.02)];
  // Niveau 1 : entrée au sud, grande salle, galerie ouest vers l'escalier, cul-de-sac est (la Team Pflicht y creuse)
  buildFloor('grotte1', {
    name: 'Grotte du Mont-Éclair · Niveau 1', seed: 11,
    pieces: [['wide', 0, 6], ['v', 0, 4], ['v', 0, 3], ['large', 0, 0], ['h', 3, 0], ['h', 4, 0], ['small', 6, 0], ['h', -3, 0], ['h', -4, 0], ['corner', -5, 0, 3], ['v', -5, -1], ['v', -5, -2], ['small', -5, -4],
      ['cap', 0, -11.2, 0], ['cap', 11.2, 24, 1], ['cap', -11.2, 24, 1], ['cap', 24, -7.2, 0], ['cap', 24, 7.2, 0], ['cap', 31.2, 0, 1], ['cap', -27.2, -16, 1], ['cap', -12.8, -16, 1], ['gate', 0, 30.2, 0], ['stairs', -20, -24, 0]],
    deco: [[0, 0, 8, 7.6], [6, 0, 5, 4], [-5, -4, 5, 4], [0, 6, 4, 7]], lights: [[0, 0, '#7fd8ff'], [-5, -4, '#c890ff']],
    patches: [[0, 0, 8, [17, 20], cave1, 3], [0, 6, 6, [16, 19], cave1, 2], [-5, -4, 4, [18, 21], cave1, 1]],
    spawn: [0, 6 * C + 2.6 * S], spawnYaw: Math.PI,
    links: [{ at: [0, 6 * C + 4.4 * S], r: 3.2, out: 'grotte1' }, { at: [-5 * C, -4 * C - 4.2 * S], r: 3.4, to: 'grotte2', color: '#c8f0ff' }],
  }, 5500, 300, -3400);
  // Niveau 2 : arrivée par l'escalier, grande salle, virage, salle large et sortie vers le Mont-Éclair
  buildFloor('grotte2', {
    name: 'Grotte du Mont-Éclair · Niveau 2', seed: 23,
    pieces: [['small', 0, 5], ['v', 0, 3], ['v', 0, 2], ['large', 0, -1], ['h', 3, -1], ['h', 4, -1], ['corner', 5, -1, 0], ['v', 5, -2], ['v', 5, -3], ['wide', 5, -5], ['h', -3, -1], ['h', -4, -1], ['small', -6, -1],
      ['cap', 7.2, 20, 1], ['cap', -7.2, 20, 1], ['cap', 0, -15.2, 0], ['cap', -24, -11.2, 0], ['cap', -24, 3.2, 0], ['cap', -31.2, -4, 1], ['cap', 31.2, -20, 1], ['cap', 8.8, -20, 1], ['gate', 20, -26.2, 0], ['stairs', 0, 28, 2]],
    deco: [[0, -1, 9, 7.6], [-6, -1, 5, 4], [5, -5, 6, 7], [0, 5, 4, 4]], lights: [[0, -1, '#9ff0ff'], [5, -5, '#ffe08a']],
    patches: [[0, -1, 8, [19, 22], cave2, 3], [5, -5, 6, [20, 23], cave2, 2], [-6, -1, 4, [20, 23], cave2, 1]],
    spawn: [0, 5 * C + 1 * S], spawnYaw: Math.PI,
    links: [{ at: [0, 5 * C + 4.2 * S], r: 3.4, to: 'grotte1', color: '#c8f0ff' }, { at: [5 * C, -5 * C - 4.2 * S], r: 3.6, out: 'grotte2', color: '#fffbe0' }],
  }, 5800, 300, -3400);
  // l'escalier du niveau 1 arrive au pied de celui du niveau 2, et inversement
  ROOMS.grotte1.links[1].dest = { room: 'grotte2', lx: 0, lz: 5 * C + 1 * S, yaw: Math.PI };
  ROOMS.grotte2.links[0].dest = { room: 'grotte1', lx: -5 * C, lz: -3.6 * C, yaw: 0 };
  // sortie : on arrive dans la grande salle large
  ROOMS.grotte2.entry = { x: ROOMS.grotte2.toWorld(5 * C, -5.2 * C).x, z: ROOMS.grotte2.toWorld(5 * C, -5.2 * C).z };
  ROOMS.grotte2.spawnYaw = 0;
}
export const CAVE_C = C;
