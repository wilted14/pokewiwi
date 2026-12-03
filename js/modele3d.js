/* =====================================================================
   TES PERSONNAGES 3D (convertis depuis tes fichiers .3mf)
   assets/modeles/dresseur3d.*  (homme)   ·   assets/modeles/dresseuse3d.*  (femme)
   Squelette posé automatiquement : hanches + genoux, bras libre, bras qui tient
   la Pokéball, tête. Transitions de poids douces pour une marche naturelle.
   Pour reconvertir : node outils/convertir-3mf.js fichier.3mf assets/modeles/dresseur3d 0 340 12
   ===================================================================== */
import { THREE, G, smooth } from './core.js';

/* Repères du corps (coordonnées normalisées : pieds à 0, sommet de la tête à 1) */
export const MODELS = {
  dresseur3d: {
    url: 'assets/modeles/dresseur3d', height: 3.1,
    hipL: [-0.07, 0.40, 0], hipR: [0.085, 0.40, 0], kneeY: 0.205, split: 0.008, legW: 0.135,
    armR: [0.15, 0.70, -0.01], armRx: [0.105, 0.145], armL: [-0.15, 0.70, -0.01], armLx: [-0.105, -0.145], armLz: [0.085, 0.12], armLy: 0.5,
    head: [0.01, 0.745, 0], headY: [0.73, 0.775], shoulderY: [0.735, 0.68],
  },
  dresseuse3d: {
    url: 'assets/modeles/dresseuse3d', height: 2.95,
    hipL: [-0.08, 0.40, 0], hipR: [0.06, 0.40, 0], kneeY: 0.2, split: -0.005, legW: 0.125,
    armR: [0.14, 0.75, -0.01], armRx: [0.115, 0.14], armL: [-0.14, 0.76, -0.01], armLx: [-0.11, -0.14], armLz: [0.1, 0.14], armLy: 0.55,
    head: [0, 0.80, 0], headY: [0.785, 0.83], shoulderY: [0.785, 0.73],
  },
};
const B = { root: 0, hipL: 1, kneeL: 2, hipR: 3, kneeR: 4, armL: 5, armR: 6, head: 7 };
const bases = {};

function skin(R, x, y, z) {   // → [[os, poids], …] (jusqu'à 4)
  if (y > R.headY[0]) { const w = smooth(R.headY[0], R.headY[1], y); return [[B.head, w], [B.root, 1 - w]]; }
  if (x > R.armRx[0] && y > 0.34) { const w = smooth(R.armRx[0], R.armRx[1], x) * (y > R.shoulderY[1] ? smooth(R.shoulderY[0], R.shoulderY[1], y) * 0.7 + 0.3 : 1); return [[B.armR, w], [B.root, 1 - w]]; }
  if (y > R.armLy && (x < R.armLx[0] || (z > R.armLz[0] && x < 0.03))) { const w = x < R.armLx[0] ? smooth(R.armLx[0], R.armLx[1], x) : smooth(R.armLz[0], R.armLz[1], z); return [[B.armL, w], [B.root, 1 - w]]; }
  if (y < 0.47 && Math.abs(x) < R.legW + 0.01) {
    const left = x < R.split, wLeg = smooth(0.47, 0.33, y) * smooth(R.legW + 0.01, R.legW - 0.01, Math.abs(x)), wKnee = smooth(R.kneeY + 0.04, R.kneeY - 0.04, y);
    return [[left ? B.hipL : B.hipR, wLeg * (1 - wKnee)], [left ? B.kneeL : B.kneeR, wLeg * wKnee], [B.root, 1 - wLeg]];
  }
  return [[B.root, 1]];
}

async function load(key) {
  const R = MODELS[key];
  const [meta, buf] = await Promise.all([fetch(R.url + '.json').then(r => r.json()), fetch(R.url + '.bin').then(r => r.arrayBuffer())]);
  const n = meta.vertices, pos = new Float32Array(buf, 0, n * 3), rgb = new Uint8Array(buf, n * 12, n * 3);
  const idx = new Uint32Array(buf, n * 12 + n * 3 + meta.colorPad, meta.triangles * 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  const col = new Float32Array(n * 3), c = new THREE.Color();
  for (let i = 0; i < n; i++) { c.setRGB(rgb[i * 3] / 255, rgb[i * 3 + 1] / 255, rgb[i * 3 + 2] / 255, THREE.SRGBColorSpace); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  // adoucit les frontières de couleurs (moyenne avec les voisins)
  const nb = Array.from({ length: n }, () => []);
  for (let t = 0; t < idx.length; t += 3) { const a = idx[t], b = idx[t + 1], d = idx[t + 2]; nb[a].push(b, d); nb[b].push(a, d); nb[d].push(a, b); }
  const col2 = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { let r = col[i * 3] * 2, gg = col[i * 3 + 1] * 2, bb = col[i * 3 + 2] * 2, k = 2; for (const j of nb[i]) { r += col[j * 3]; gg += col[j * 3 + 1]; bb += col[j * 3 + 2]; k++; } col2[i * 3] = r / k; col2[i * 3 + 1] = gg / k; col2[i * 3 + 2] = bb / k; }
  g.setAttribute('color', new THREE.BufferAttribute(col2, 3));
  g.setIndex(new THREE.BufferAttribute(new Uint32Array(idx), 1));
  g.computeVertexNormals();
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const ws = skin(R, pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); ws.forEach(([b, w], k) => { si[i * 4 + k] = b; sw[i * 4 + k] = w; }); }
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  g.computeBoundingSphere();
  bases[key] = { geometry: g };
}
export async function loadModels3D() { await Promise.all(Object.keys(MODELS).map(k => load(k).catch(e => console.warn('Modèle 3D introuvable :', k, e)))); }
export const model3DReady = key => !!bases[key];

const mat = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.6, sheen: 0.35, sheenRoughness: 0.55, sheenColor: new THREE.Color('#c8d4ea'), clearcoat: 0.05 });
/** Instance animable (même interface que les autres personnages : hipL, hipR, armL, armR) */
export function buildModel3D(key) {
  const R = MODELS[key], root = new THREE.Group();
  const bone = p => { const b = new THREE.Bone(); if (p) b.position.fromArray(p); return b; };
  const rootB = bone(), hipL = bone(R.hipL), hipR = bone(R.hipR), kneeL = bone([0, R.kneeY - R.hipL[1], 0]), kneeR = bone([0, R.kneeY - R.hipR[1], 0]);
  const armL = bone(R.armL), armR = bone(R.armR), head = bone(R.head);
  rootB.add(hipL, hipR, armL, armR, head); hipL.add(kneeL); hipR.add(kneeR);
  const mesh = new THREE.SkinnedMesh(bases[key].geometry, mat);
  mesh.add(rootB); mesh.scale.setScalar(R.height); mesh.castShadow = true; mesh.receiveShadow = true; mesh.frustumCulled = false;
  mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton([rootB, hipL, kneeL, hipR, kneeR, armL, armR, head]));
  root.add(mesh);
  // Le jeu pilote des « poignées » ; on en déduit une marche naturelle (genou qui se plie quand la jambe passe derrière).
  const P = { hipL: new THREE.Object3D(), hipR: new THREE.Object3D(), armL: new THREE.Object3D(), armR: new THREE.Object3D() }, phase = Math.random() * 10;
  mesh.onBeforeRender = () => {
    const l = P.hipL.rotation.x, r = P.hipR.rotation.x;
    hipL.rotation.x = l * 0.5; hipR.rotation.x = r * 0.5;                    // cuisse vers l'avant / l'arrière (positif = jambe derrière)
    kneeL.rotation.x = Math.max(0, l) * 0.9 + 0.04; kneeR.rotation.x = Math.max(0, r) * 0.9 + 0.04;   // genou plié quand la jambe est derrière
    armR.rotation.x = P.armR.rotation.x * 0.45; armR.rotation.z = -0.04;
    armL.rotation.x = P.armL.rotation.x * 0.1;
    rootB.rotation.y = (l - r) * 0.04;                                       // léger balancement des épaules
    head.rotation.y = Math.sin(G.time * 0.7 + phase) * 0.08 - rootB.rotation.y; head.rotation.x = Math.sin(G.time * 1.1 + phase) * 0.03;
  };
  return { group: root, hipL: P.hipL, hipR: P.hipR, armL: P.armL, armR: P.armR, head, mesh };
}
