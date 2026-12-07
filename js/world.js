/* =====================================================================
   MONDE : îles lisses, végétation animée par le vent, monuments,
   cadeaux dorés, port de départ.
   ===================================================================== */
import { THREE, scene, G, TAU, clamp, lerp, smooth, fbm, hash2, mulberry32, compose, detailTex, glowTex, sparkTex, softTex, onNight, canvasTex } from './core.js';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ISLANDS } from './config.js';
import { loadNature, pickNature, PLANTES, plantMat } from './nature.js';
/** île où le gazon 3D (gazon.js) est affiché : son herbe procédurale est alors masquée */
export const GAZON_ISL = { isl: null };
const GAZON_BIOMES = new Set(['tropical', 'prairie', 'jungle', 'rocher', 'fer']);

export const boatColliders = [];   // obstacles marins {x,z,r}
export const chests = [];
const fx = { lava: [], smoke: [], fireflies: [], whirl: [], mist: [], beams: [], snow: null, shore: [] };

/* =====================================================================
   RELIEF
   ===================================================================== */
export function islandEdge(isl, a) { return isl.R * (1 + 0.09 * Math.sin(3 * a + isl.seed) + 0.06 * Math.sin(5 * a + isl.seed * 2.3) + 0.035 * Math.sin(9 * a + isl.seed * 4.1)); }
function segDist(px, pz, ax, az, bx, bz) { const vx = bx - ax, vz = bz - az; const t = clamp(((px - ax) * vx + (pz - az) * vz) / (vx * vx + vz * vz), 0, 1); return Math.hypot(px - ax - vx * t, pz - az - vz * t); }
for (const isl of ISLANDS) {   // îlots satellites
  const S = isl.shape;
  isl.islets = (S.islets || []).map(([a, f, r]) => [Math.cos(a) * isl.R * f, Math.sin(a) * isl.R * f, r]);
  if (S.sandbar && isl.islets.length) { const a = S.islets[0][0], re = islandEdge(isl, a) * 0.85; isl.sandbar = [Math.cos(a) * re, Math.sin(a) * re, isl.islets[0][0], isl.islets[0][1]]; }
  isl.lim = isl.R * 1.55; isl.colliders = [];
}
/* ---------- PORT DE DÉPART : zones où l'on peut marcher [x0, x1, z0, z1, hauteur] ---------- */
export const PORT_ZONES = {
  quay: [-100, 100, 32, 128, 2.4], pier: [-46.5, 46.5, 21.3, 32.5, 2.05],
  jettyW: [-22, -18, -6, 21.5, 2.05], jettyC: [-2, 2, -6, 21.5, 2.05], jettyE: [18, 22, -6, 21.5, 2.05],
  fish: [-82, -58, 6, 32.5, 2.05], breakwater: [50, 68, 12, 34, 2.4],
};
export const PORT = { id: 'port', port: true, name: 'Port de Départ', onName: 'au Port de Départ', mapName: 'Port', region: 'Port', biome: 'port', mapColor: '#c8955a', x: 0, z: 60, R: 110, lim: 150, seed: 0.5, colliders: [], islets: [], shape: {}, levels: [1, 1], spawns: [] };
export function portHeight(x, z) { for (const k in PORT_ZONES) { const [x0, x1, z0, z1, h] = PORT_ZONES[k]; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return h; } return -8; }
function portShore(x, z) { let d = 1e9; for (const k in PORT_ZONES) { const [x0, x1, z0, z1] = PORT_ZONES[k]; const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1); d = Math.min(d, Math.hypot(dx, dz)); } return d; }
/** Masque de terre : > 0 sur l'île (1 au centre), < 0 dans la mer */
function landMask(isl, lx, lz) {
  const S = isl.shape;
  if (S.cluster) {
    let t = -9;
    for (const [cx, cz, cr] of S.cluster) { const dx = lx - cx, dz = lz - cz, a = Math.atan2(dz, dx); const re = cr * (1 + 0.12 * Math.sin(3 * a + cx) + 0.07 * Math.sin(5 * a + cz)); t = Math.max(t, 1 - Math.hypot(dx, dz) / re); }
    return t;
  }
  return 1 - Math.hypot(lx, lz) / islandEdge(isl, Math.atan2(lz, lx));
}
export function islandHeight(isl, x, z) {
  if (isl.heightFn) return isl.heightFn(x, z);
  if (isl.port) return portHeight(x, z);
  const lx = x - isl.x, lz = z - isl.z, S = isl.shape;
  if (Math.abs(lx) > isl.lim || Math.abs(lz) > isl.lim) return -16;
  const r = Math.hypot(lx, lz), t = landMask(isl, lx, lz), n = fbm(lx * 0.02 + isl.seed * 10, lz * 0.02, 4);
  let h = t < 0 ? Math.max(-16, -1 + t * 45) : -1 + (S.cliff ? 7.5 : 3.6) * smooth(0, S.cliff ? 0.08 : 0.15, t);
  const inland = smooth(0.1, 0.6, t);
  h += inland * (S.hill || 8) * (n * 0.5 + 0.55);
  h += smooth(0.05, 0.3, t) * 1.4 * fbm(lx * 0.09, lz * 0.09, 2);   // petites bosses
  if (S.peaks) for (const p of S.peaks) { const d2 = (lx - p[0]) ** 2 + (lz - p[1]) ** 2; h += p[2] * Math.exp(-d2 / (2 * p[3] * p[3])) * smooth(0.02, 0.25, t); }
  if (S.center) h += S.center * Math.exp(-(r * r) / (2 * (isl.R * 0.3) ** 2)) * smooth(0, 0.3, t);
  if (S.cone) h += S.cone * Math.pow(clamp((t - 0.08) / 0.9, 0, 1), 1.3);
  if (S.crater) h = lerp(h, S.crater.floor, smooth(S.crater.r1, S.crater.r0, r));
  if (S.ring) {
    const g = S.ring, mid = (g.r0 + g.r1) / 2, half = (g.r1 - g.r0) / 2, k = 1 - Math.abs(r - mid) / half;
    if (k > 0) h += g.h * smooth(0, 0.75, k) * (0.85 + 0.15 * n);
    if (r < g.r0) h = lerp(h, g.floor, smooth(g.r0, g.r0 - 12, r));
  }
  if (S.bowl) h -= S.bowl.depth * smooth(S.bowl.r, 0, r);
  if (S.plateau) h = lerp(h, S.plateau.h, smooth(S.plateau.r + 7, S.plateau.r, r));
  if (S.lagoon) { h = lerp(h, S.lagoon.depth, smooth(S.lagoon.r, S.lagoon.r - 12, r)); const cb = 1 - r / 5.5; if (cb > 0) h = Math.max(h, S.lagoon.depth + 2.3 * smooth(0, 0.6, cb)); }
  for (const s of isl.islets) { const k = 1 - Math.hypot(lx - s[0], lz - s[1]) / s[2]; if (k > 0) h = Math.max(h, -1 + 4.8 * smooth(0, 0.45, k) + 2 * n * k); }
  if (isl.sandbar) { const b = isl.sandbar, ds = segDist(lx, lz, b[0], b[1], b[2], b[3]); if (ds < 5) h = Math.max(h, 0.45 - ds * 0.22); }
  return h;
}
export function terrainHeightAt(x, z) {
  let h = -16;
  if (x > -150 && x < 150 && z > -40 && z < 180) h = portHeight(x, z);
  for (const isl of ISLANDS) { const dx = x - isl.x, dz = z - isl.z; if (Math.abs(dx) < isl.lim && Math.abs(dz) < isl.lim) h = Math.max(h, islandHeight(isl, x, z)); }
  for (const isl of EXTRA_LANDS) { const dx = x - isl.x, dz = z - isl.z; if (Math.abs(dx) < isl.limX && Math.abs(dz) < isl.limZ) h = Math.max(h, isl.heightFn(x, z)); }
  return h;
}
/** terres en plus (région de l'aventure) */
export const EXTRA_LANDS = [];
export function islandAt(x, z, margin = 1) { for (const isl of ISLANDS) if (Math.hypot(x - isl.x, z - isl.z) < isl.R * 1.5 * margin) return isl; return null; }
/** Distance jusqu'au rivage (approximative) depuis un point en mer */
export function shoreDistance(isl, x, z) {
  if (isl.port) return portShore(x, z);
  const lx = x - isl.x, lz = z - isl.z;
  if (isl.shape.cluster) { let d = 1e9; for (const [cx, cz, cr] of isl.shape.cluster) d = Math.min(d, Math.hypot(lx - cx, lz - cz) - cr); return d; }
  let d = Math.hypot(lx, lz) - islandEdge(isl, Math.atan2(lz, lx));
  for (const s of isl.islets) d = Math.min(d, Math.hypot(lx - s[0], lz - s[1]) - s[2]);
  return d;
}

/* =====================================================================
   COULEURS DES BIOMES
   ===================================================================== */
const C = h => new THREE.Color(h);
const BIOMES = {
  glace: { sand: C('#e7ecf0'), wet: C('#b9c6cf'), low: C('#a7bfb4'), grass: C('#dfe9f1'), rock: C('#7b8ca1'), high: C('#ffffff'), snowLine: 10 },
  volcan: { sand: C('#5c5753'), wet: C('#3a3634'), low: C('#64703f'), grass: C('#5a514b'), rock: C('#363130'), high: C('#6b5148') },
  tropical: { sand: C('#f2d89a'), wet: C('#c8ac74'), low: C('#7cc456'), grass: C('#5aaf45'), rock: C('#9c8b6c'), high: C('#4f9a3e') },
  mystique: { sand: C('#d8c6ec'), wet: C('#a996c4'), low: C('#7b58b5'), grass: C('#5f3f99'), rock: C('#8a7bb5'), high: C('#4c3080') },
  sombre: { sand: C('#4b4559'), wet: C('#322d3d'), low: C('#3a2f50'), grass: C('#2b2340'), rock: C('#3c3649'), high: C('#231c33') },
  rocher: { sand: C('#d3c9b0'), wet: C('#a39a84'), low: C('#7aa463'), grass: C('#5f8e4e'), rock: C('#807c74'), high: C('#9a958b') },
  jungle: { sand: C('#e6cf8e'), wet: C('#b9a06a'), low: C('#3f9a44'), grass: C('#2a7a33'), rock: C('#6e6a55'), high: C('#226a2b') },
  fer: { sand: C('#9a958c'), wet: C('#6d6a65'), low: C('#7d8f63'), grass: C('#6a7b55'), rock: C('#696d74'), high: C('#8c929b') },
  prairie: { sand: C('#ecdca4'), wet: C('#c1ad78'), low: C('#86cb5e'), grass: C('#68b448'), rock: C('#8f8b80'), high: C('#5ea443') },
};
const _col = new THREE.Color(), _deep = C('#0b3550');
function terrainColor(isl, h, slope, n, lx, lz) {
  const B = BIOMES[isl.biome], c = _col;
  c.copy(B.sand);
  c.lerp(B.wet, 1 - smooth(-0.3, 0.9, Math.abs(h - 0.1)));
  c.lerp(B.low, smooth(1.4, 3.2, h + n * 1.2));
  c.lerp(B.grass, smooth(5, 12, h + n * 4));
  if (isl.biome === 'glace') c.lerp(B.high, smooth(B.snowLine, B.snowLine + 6, h + n * 6));
  else c.lerp(B.high, smooth(22, 38, h + n * 6));
  if (isl.id === 'cramois') { const r = Math.hypot(lx, lz); c.lerp(C('#7a2c18'), smooth(30, 22, r) * smooth(26, 34, h)); }
  c.lerp(B.rock, smooth(0.25, 0.55, slope) * (h > 1 ? 1 : 0.4));
  if (h < -0.4) c.lerp(_deep, smooth(0, 12, -h));
  c.offsetHSL(0, 0, n * 0.035);
  return c;
}

/* =====================================================================
   TERRAIN LISSE
   ===================================================================== */
function buildTerrain(isl) {
  const size = isl.lim * 2, seg = clamp(Math.round(size / 1.25), 200, 320);
  const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, n = p.count;
  for (let i = 0; i < n; i++) p.setY(i, islandHeight(isl, p.getX(i) + isl.x, p.getZ(i) + isl.z));
  g.computeVertexNormals();
  const nr = g.attributes.normal, col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const x = p.getX(i), z = p.getZ(i), h = p.getY(i), slope = 1 - nr.getY(i);
    const c = terrainColor(isl, h, slope, fbm(x * 0.05 + isl.seed, z * 0.05, 2), x, z);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * size / 9, uv.getY(i) * size / 9);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, map: detailTex, roughness: isl.biome === 'glace' ? 0.55 : 0.92, metalness: isl.biome === 'fer' ? 0.25 : 0 });
  const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; isl.group.add(m);
}

/* Écume et eau turquoise près des côtes (shader sur une carte de profondeur) */
function buildShore(isl) {
  const N = 256, size = isl.lim * 2, data = new Uint8Array(N * N * 4);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = isl.x - isl.lim + (i + 0.5) / N * size, z = isl.z - isl.lim + (j + 0.5) / N * size, h = islandHeight(isl, x, z), k = (j * N + i) * 4;
    data[k] = clamp(-h / 10, 0, 1) * 255; data[k + 1] = h > 0.05 ? 255 : 0; data[k + 2] = 0; data[k + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter; tex.flipY = false; tex.needsUpdate = true;
  const tint = { tropical: '#38e0c8', jungle: '#3fd3b8', prairie: '#4cc9d0', mystique: '#6aa6f0', sombre: '#2b4f7a', glace: '#7fd6f0', volcan: '#2f6f7a', rocher: '#3fb8c8', fer: '#3a9fb0' }[isl.biome];
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { hTex: { value: null }, uTime: { value: 0 }, uNight: { value: 0 }, uTint: { value: new THREE.Color(tint) }, uSize: { value: size } }]),
    vertexShader: `varying vec2 vUv; varying vec3 vW;
      #include <fog_pars_vertex>
      void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
      }`,
    fragmentShader: `uniform sampler2D hTex; uniform float uTime; uniform float uNight; uniform vec3 uTint; varying vec2 vUv; varying vec3 vW;
      #include <fog_pars_fragment>
      void main(){
        vec4 s = texture2D(hTex, vec2(vUv.x, 1.0 - vUv.y));
        if (s.g > 0.5) discard;
        float d = s.r * 10.0;
        float shallow = 1.0 - smoothstep(0.0, 7.0, d);
        float n = sin(vW.x*0.35 + uTime*0.7) * sin(vW.z*0.31 - uTime*0.6);
        float band = 1.0 - smoothstep(0.0, 1.1, d + n*0.15);
        float wv = 0.5 + 0.5*sin(d*6.5 - uTime*2.0 + n*2.0);
        float foam = band * smoothstep(0.45, 0.95, wv) * 0.9 + (1.0 - smoothstep(0.0, 0.22, d)) * 0.85;
        vec3 col = mix(uTint, vec3(1.0), clamp(foam,0.0,1.0)) * mix(1.0, 0.22, uNight);
        float a = shallow * 0.55 + foam * 0.85;
        gl_FragColor = vec4(col, clamp(a, 0.0, 0.95));
        #include <fog_fragment>
      }`
  });
  mat.uniforms.hTex.value = tex;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size).rotateX(-Math.PI / 2), mat);
  m.position.y = 0.07; m.renderOrder = 2; isl.group.add(m); fx.shore.push(mat);
}

/* =====================================================================
   VÉGÉTATION (géométries lisses fusionnées + instanciation)
   ===================================================================== */
function prep(geo, color, color2, y0 = 0, y1 = 1) {
  geo.deleteAttribute('uv');
  if (geo.index) geo = geo.toNonIndexed();
  const n = geo.attributes.position.count, a = new Float32Array(n * 3), c1 = new THREE.Color(color), c2 = new THREE.Color(color2 || color), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const k = color2 ? clamp((geo.attributes.position.getY(i) - y0) / (y1 - y0), 0, 1) : 0; c.copy(c1).lerp(c2, k); a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const xf = (geo, ...a) => geo.applyMatrix4(compose(...a));
function blobGeo(r, seed, amp = 0.22, detail = 3) {
  let g = new THREE.IcosahedronGeometry(r, detail); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = mergeVertices(g);
  const p = g.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const d = v.clone().normalize(); const k = 1 + amp * fbm(d.x * 2 + seed, d.y * 2 + d.z * 1.7, 3); v.multiplyScalar(k); p.setXYZ(i, v.x, v.y, v.z); }
  g.computeVertexNormals();
  // feuillages : normales « gonflées » vers l'extérieur → ombrage doux et peint (style anime)
  if (amp <= 0.25) { const nn = g.attributes.normal, q = new THREE.Vector3(), w = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(nn, i); w.fromBufferAttribute(p, i).normalize(); q.lerp(w, 0.8).normalize(); nn.setXYZ(i, q.x, q.y, q.z); } }
  return g;
}
function trunkGeo(pts, r0, r1, segs = 10, radial = 8) {
  const curve = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, segs, 1, radial, false), p = g.attributes.position, nrm = g.attributes.normal;
  // effilement : on rapproche chaque anneau de la courbe selon sa hauteur
  const fr = curve.computeFrenetFrames(segs, false);
  for (let i = 0; i <= segs; i++) {
    const c = curve.getPointAt(i / segs), rr = lerp(r0, r1, i / segs);
    for (let j = 0; j <= radial; j++) { const k = i * (radial + 1) + j; const nx = nrm.getX(k), ny = nrm.getY(k), nz = nrm.getZ(k); p.setXYZ(k, c.x + nx * rr, c.y + ny * rr, c.z + nz * rr); }
  }
  g.computeVertexNormals(); return g;
}
function leafGeo(len, width, droop, segs = 12) {   // feuille de palmier incurvée avec nervure centrale
  const pos = [], idx = [];
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, w = width * Math.pow(Math.sin(Math.PI * Math.min(1, s * 1.1)), 0.7), x = s * len, y = -droop * s * s * len;
    pos.push(x, y - w * 0.18, -w, x, y + 0.05, 0, x, y - w * 0.18, w);
    if (i < segs) { const a = i * 3; idx.push(a, a + 3, a + 1, a + 1, a + 3, a + 4, a + 1, a + 4, a + 2, a + 2, a + 4, a + 5); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
const TREES = {};
function buildTreeLibrary() {
  // Palmier
  {
    const parts = [prep(trunkGeo([[0, 0, 0], [0.4, 2.5, 0], [1.3, 5, 0], [2.6, 7.2, 0]], 0.42, 0.26, 14, 9), '#8a6a45', '#b08d62', 0, 7)];
    for (let j = 0; j < 10; j++) parts.push(prep(xf(leafGeo(4.2, 0.75, 0.32), 2.6, 7.1, 0, 0, j / 10 * TAU + (j % 2) * 0.2, 0.25 - (j % 3) * 0.12), '#2f8f3a', '#6bc24a', 4, 8));
    for (let j = 0; j < 3; j++) parts.push(prep(xf(new THREE.SphereGeometry(0.28, 10, 8), 2.6 + Math.cos(j * 2.1) * 0.35, 6.75, Math.sin(j * 2.1) * 0.35), '#6b4a2a'));
    TREES.palm = mergeGeometries(parts);
  }
  // Feuillu
  {
    const parts = [prep(trunkGeo([[0, 0, 0], [0.2, 2, 0.1], [0.1, 4, 0]], 0.45, 0.25, 8, 8), '#6b4b31')];
    parts.push(prep(trunkGeo([[0.1, 2.6, 0], [1.2, 3.6, 0.3], [1.8, 4.3, 0.4]], 0.18, 0.1, 6, 6), '#6b4b31'));
    [[0, 5.3, 0, 2.3], [1.6, 4.8, 0.6, 1.7], [-1.3, 4.6, -0.4, 1.7], [0.3, 4.4, -1.4, 1.6], [-0.4, 6.4, 0.5, 1.6]].forEach(([x, y, z, r], i) => parts.push(prep(xf(blobGeo(r, i * 3.1), x, y, z), '#3d8c37', '#7cc95a', 3, 7.5)));
    TREES.broad = mergeGeometries(parts);
  }
  // Sapin enneigé
  {
    const parts = [prep(trunkGeo([[0, 0, 0], [0, 2, 0]], 0.35, 0.28, 4, 8), '#5a3d2b')];
    [[1.2, 3.2, 3.3], [2.8, 2.6, 2.9], [4.2, 2.0, 2.5], [5.4, 1.4, 2.0], [6.4, 0.8, 1.6]].forEach(([y, r, h], i) => {
      parts.push(prep(xf(new THREE.ConeGeometry(r, h, 16, 1), 0, y + h / 2, 0), '#21573f', '#2f6e52', y, y + h));
      parts.push(prep(xf(new THREE.ConeGeometry(r * 0.62, h * 0.45, 16, 1), 0, y + h - h * 0.22 + 0.05, 0), '#f4f9ff'));
    });
    TREES.pine = mergeGeometries(parts);
  }
  // Arbre mystique (Pleine Lune)
  {
    const parts = [prep(trunkGeo([[0, 0, 0], [0.6, 2, 0.2], [-0.2, 4, 0], [0.3, 5.5, 0.1]], 0.4, 0.2, 12, 8), '#4a3550', '#6b4f78', 0, 5)];
    [[0.3, 6.2, 0, 2.1], [1.7, 5.4, 0.5, 1.4], [-1.4, 5.5, -0.3, 1.5], [0.2, 7.5, 0.3, 1.3]].forEach(([x, y, z, r], i) => parts.push(prep(xf(blobGeo(r, i * 5.3 + 2), x, y, z), '#7d3fb5', '#e08cf0', 4, 8.5)));
    TREES.mystic = mergeGeometries(parts);
  }
  // Arbre mort tordu (Nouvellune)
  {
    const parts = [prep(trunkGeo([[0, 0, 0], [0.5, 1.8, 0.2], [-0.4, 3.6, 0], [0.2, 5.4, -0.2]], 0.42, 0.12, 12, 7), '#2c2530')];
    [[[0, 3, 0], [1.4, 4, 0.5], [2.2, 4.4, 0.4]], [[0, 3.8, 0], [-1.3, 4.9, -0.2], [-2.1, 5.6, 0.3]], [[0.1, 4.8, 0], [0.8, 6.2, -0.6], [0.6, 7, -1]]].forEach(b => parts.push(prep(trunkGeo(b, 0.14, 0.04, 6, 5), '#2c2530')));
    [[2.2, 4.6, 0.4], [-2.1, 5.8, 0.3], [0.6, 7.1, -1]].forEach(([x, y, z], i) => parts.push(prep(xf(blobGeo(0.7, i), x, y, z), '#2e2342')));
    TREES.dead = mergeGeometries(parts);
  }
  // Géant de la jungle
  {
    const parts = [prep(trunkGeo([[0, 0, 0], [0.3, 4, 0], [0, 8, 0.2], [0.2, 10, 0]], 0.8, 0.35, 12, 10), '#5d4630', '#7a5c3d', 0, 10)];
    [[0, 10.5, 0, 3.6, 0.55], [2.8, 9.6, 1, 2.6, 0.6], [-2.6, 9.8, -0.8, 2.7, 0.6], [0.5, 9.4, -2.6, 2.4, 0.6], [-0.6, 9.5, 2.5, 2.4, 0.6]].forEach(([x, y, z, r, sy], i) => parts.push(prep(xf(blobGeo(r, i * 2.7 + 9), x, y, z, 0, 0, 0, 1, sy, 1), '#1f6b2a', '#4fae3f', 8, 12)));
    for (let k = 0; k < 4; k++) parts.push(prep(xf(new THREE.CylinderGeometry(0.05, 0.05, 6, 4), Math.cos(k * 1.6) * 2.2, 7.2, Math.sin(k * 1.6) * 2.2), '#3b7a2a'));
    TREES.jungle = mergeGeometries(parts);
  }
  // Buisson & fougère
  TREES.bush = mergeGeometries([[0, 0.7, 0, 1.1], [0.9, 0.5, 0.3, 0.8], [-0.8, 0.5, -0.2, 0.85]].map(([x, y, z, r], i) => prep(xf(blobGeo(r, i * 7.7), x, y, z, 0, 0, 0, 1, 0.8, 1), '#3f8f35', '#6fbe4f', 0, 1.6)));
  TREES.fern = mergeGeometries(Array.from({ length: 8 }, (_, j) => prep(xf(leafGeo(1.8, 0.35, 0.45, 8), 0, 0.1, 0, 0, j / 8 * TAU, 0.9), '#2c7a31', '#5cb84a', -0.5, 1.2)));
  // Rochers
  TREES.rock = (() => { const g = blobGeo(1, 3.3, 0.45, 3); xf(g, 0, 0.25, 0, 0, 0, 0, 1, 0.65, 1); return prep(g, '#8a8780'); })();
  // Cristal & stalagmite de glace
  TREES.crystal = prep(mergeGeometries([0, 1, 2, 3].map(k => xf(new THREE.OctahedronGeometry(0.6, 0), Math.cos(k * 1.9) * (k ? 0.7 : 0), (k ? 1.1 : 1.7), Math.sin(k * 1.9) * (k ? 0.7 : 0), (k ? 0.4 : 0) * Math.cos(k), 0, (k ? 0.4 : 0) * Math.sin(k), 0.6, k ? 2.2 : 3.2, 0.6))), '#ffffff');
  TREES.ice = prep(xf(new THREE.ConeGeometry(1, 1, 7, 1), 0, 0.5, 0), '#ffffff');
  // Colonnes de basalte
  TREES.basalt = prep(mergeGeometries(Array.from({ length: 7 }, (_, k) => { const a = k * 0.9, d = k ? 1.6 : 0, hh = 2 + (k * 37 % 5); return xf(new THREE.CylinderGeometry(0.85, 0.85, hh, 6), Math.cos(a) * d, hh / 2 - 0.5, Math.sin(a) * d); })), '#3a3335');
  // Fleur
  TREES.flower = mergeGeometries([prep(xf(new THREE.CylinderGeometry(0.03, 0.04, 0.7, 4), 0, 0.35, 0), '#3f8f35'), prep(xf(new THREE.SphereGeometry(0.17, 8, 6), 0, 0.75, 0), '#ffffff')]);
  // Champignon lumineux
  TREES.mush = mergeGeometries([prep(xf(new THREE.CylinderGeometry(0.12, 0.16, 0.7, 8), 0, 0.35, 0), '#ece3f5'), prep(xf(new THREE.SphereGeometry(0.5, 14, 8, 0, TAU, 0, Math.PI / 2), 0, 0.65, 0, 0, 0, 0, 1, 0.7, 1), '#ffffff')]);
}

/* Matériaux de végétation avec balancement au vent */
function windMat(params, amp) {
  const m = new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 0.85 }, params));
  m.defines = { WIND_AMP: amp.toFixed(4) };
  m.onBeforeCompile = s => {
    s.uniforms.uTime = G.uTime;
    s.vertexShader = 'uniform float uTime;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sway = (sin(uTime*1.6 + ip.x*0.13 + ip.z*0.17) + 0.45*sin(uTime*3.3 + ip.x*0.41)) * WIND_AMP * max(position.y, 0.0) * max(position.y, 0.0);
      transformed.x += sway; transformed.z += sway * 0.55;`);
  };
  return m;
}
const MAT = {};
function buildMaterials() {
  MAT.tree = windMat({}, 0.0035);
  MAT.palm = windMat({ side: THREE.DoubleSide }, 0.0045);
  MAT.fern = windMat({ side: THREE.DoubleSide }, 0.06);
  for (const k of ['tree', 'palm', 'fern']) MAT[k].userData.foliage = true;
  MAT.solid = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  MAT.ice = new THREE.MeshPhysicalMaterial({ color: '#cdefff', roughness: 0.08, clearcoat: 1, emissive: '#3aa8ff', emissiveIntensity: 0.12 });   // sans « transmission » (coûteux : toute la scène redessinée une 2e fois)
  MAT.crystals = ['#7ff3ff', '#ff8ae0', '#c9a2ff'].map(c => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.1, metalness: 0.1, iridescence: 1, iridescenceIOR: 1.6, emissive: c, emissiveIntensity: 0.3, clearcoat: 1 }));
  MAT.mush = new THREE.MeshStandardMaterial({ vertexColors: true, emissive: '#3ee8d0', emissiveIntensity: 0.4, roughness: 0.5 });
  MAT.lavaRock = new THREE.MeshStandardMaterial({ color: '#2a2020', emissive: '#ff4a10', emissiveIntensity: 0.6, roughness: 0.8 });
  onNight(n => {
    MAT.crystals.forEach(m => m.emissiveIntensity = 0.25 + 1.6 * n);
    MAT.mush.emissiveIntensity = 0.3 + 1.8 * n; MAT.ice.emissiveIntensity = 0.04 + 0.25 * n;
  });
}
/* Herbe animée */
let grassGeo = null, grassMats = {};
function buildGrass() {
  const parts = [];
  for (let k = 0; k < 7; k++) {
    const a = k / 7 * TAU + k, h = 0.55 + (k % 3) * 0.18, w = 0.07, ox = Math.cos(a) * 0.12, oz = Math.sin(a) * 0.12, lean = 0.25 + (k % 2) * 0.15;
    const pos = [], idx = [];
    for (let i = 0; i <= 3; i++) { const s = i / 3, ww = w * (1 - s), x = ox + Math.cos(a) * lean * s * s, y = s * h, z = oz + Math.sin(a) * lean * s * s; pos.push(x - Math.sin(a) * ww, y, z + Math.cos(a) * ww, x + Math.sin(a) * ww, y, z - Math.cos(a) * ww); if (i < 3) { const b = i * 2; idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    parts.push(prep(g, '#2f6a25', '#ffffff', 0, 0.9));
  }
  grassGeo = mergeGeometries(parts);
}
function grassMat(tint) {
  if (grassMats[tint]) return grassMats[tint];
  const m = windMat({ side: THREE.DoubleSide, color: tint, roughness: 0.95 }, 0.22); m.userData.foliage = true;
  return grassMats[tint] = m;
}

/* =====================================================================
   DÉCORATION D'UNE ÎLE
   ===================================================================== */
const _m = new THREE.Matrix4(), _cc = new THREE.Color();
function decorate(isl) {
  const R = mulberry32(Math.floor(isl.seed * 7919)), B = isl.biome;
  const batches = new Map(), near = [];   // near = objets cachés quand on est loin
  const add = (key, geo, mat, m, color, opts = {}) => { let b = batches.get(key); if (!b) { b = { geo, mat, parts: opts.parts, ms: [], cs: [], cast: opts.cast !== false, small: !!opts.small }; batches.set(key, b); } b.ms.push(m); b.cs.push(color || null); };
  /** place un modèle Quaternius s'il existe pour ce type (sinon false) */
  const addQ = (type, lx, y, lz, sc, color, opts = {}, rx = 0, rz = 0) => { const q = pickNature(type, R); if (!q) return false; add('q:' + q.name, null, null, compose(lx, y, lz, rx, R() * TAU, rz, sc * q.k), color, { ...opts, parts: q.parts }); return true; };
  const placed = [], reserved = [];
  const H = (lx, lz) => islandHeight(isl, isl.x + lx, isl.z + lz);
  const reserve = (lx, lz, r) => reserved.push([lx, lz, r]);
  const giftAt = spotLocal(isl, isl.gift.at), legAt = spotLocal(isl, isl.legend.at);
  reserve(giftAt[0], giftAt[1], 7); reserve(legAt[0], legAt[1], 9);
  const collide = (lx, lz, r) => isl.colliders.push({ x: isl.x + lx, z: isl.z + lz, r });
  const slopeAt = (lx, lz) => Math.abs(H(lx + 1, lz) - H(lx - 1, lz)) + Math.abs(H(lx, lz + 1) - H(lx, lz - 1));
  function spot(hMin, hMax, minD, maxSlope = 2.4, tries = 50) {
    for (let k = 0; k < tries; k++) {
      const a = R() * TAU, rr = Math.sqrt(R()) * isl.lim, lx = Math.cos(a) * rr, lz = Math.sin(a) * rr, h = H(lx, lz);
      if (h < hMin || h > hMax) continue;
      if (slopeAt(lx, lz) > maxSlope) continue;
      if (reserved.some(c => (c[0] - lx) ** 2 + (c[1] - lz) ** 2 < c[2] * c[2])) continue;
      if (minD && placed.some(p => (p[0] - lx) ** 2 + (p[1] - lz) ** 2 < minD * minD)) continue;
      placed.push([lx, lz]); return { lx, lz, h };
    }
    return null;
  }
  const DENS = 1.55;   // île plus garnie
  const tree = (type, count, hMin, hMax, minD, sMin, sMax, mat, colR = 0.5) => {
    for (let i = 0; i < count * DENS; i++) {
      const s = spot(hMin, hMax, minD); if (!s) continue;
      const sc = sMin + R() * (sMax - sMin);
      const col = _cc.setHSL(0, 0, 0.88 + R() * 0.24).clone();
      if (type !== 'palm' && addQ(type, s.lx, s.h - 0.2, s.lz, sc, col, { small: type === 'bush' })) { if (colR) collide(s.lx, s.lz, colR * sc); continue; }
      add(type, TREES[type], mat, compose(s.lx, s.h - 0.15, s.lz, 0, R() * TAU, 0, sc), col);
      if (colR) collide(s.lx, s.lz, colR * sc);
    }
  };
  const rocks = (count, color, sMin, sMax, hMin = 0.3) => {
    for (let i = 0; i < count; i++) {
      const s = spot(hMin, 999, 3, 6); if (!s) continue; const sc = sMin + R() * (sMax - sMin);
      const rc = new THREE.Color(color).lerp(new THREE.Color('#ffffff'), 0.45).offsetHSL(0, 0, (R() - 0.5) * 0.08);
      if (!addQ('rock', s.lx, s.h - sc * 0.25, s.lz, sc, rc, {}, R() * 0.25, R() * 0.2)) add('rock', TREES.rock, MAT.solid, compose(s.lx, s.h - sc * 0.15, s.lz, R() * 0.4, R() * TAU, R() * 0.3, sc * (0.8 + R() * 0.5), sc, sc * (0.8 + R() * 0.4)), new THREE.Color(color).offsetHSL(0, 0, (R() - 0.5) * 0.08));
      collide(s.lx, s.lz, sc * 0.9);
    }
  };
  const flowers = (count, colors) => { if (PLANTES.ready && GAZON_BIOMES.has(B)) { for (let i = 0; i < count * 0.7; i++) { const s = spot(1.5, 30, 0, 1.6, 10); if (s) addQ('fleurs', s.lx, s.h - 0.05, s.lz, 0.8 + R() * 0.5, null, { small: true, cast: false }); } return; } for (let i = 0; i < count * 1.8; i++) { const s = spot(1.5, 30, 0, 1.6, 10); if (!s) continue; add('flower', TREES.flower, MAT.fern, compose(s.lx, s.h - 0.05, s.lz, 0, R() * TAU, 0, 0.8 + R() * 0.6), new THREE.Color(colors[Math.floor(R() * colors.length)]), { small: true, cast: false }); } };
  const ferns = count => { for (let i = 0; i < count * 1.6; i++) { const s = spot(1.4, 40, 0, 2.5, 10); if (!s) continue; const sc = 0.8 + R() * 0.8; if (addQ('fern', s.lx, s.h - 0.05, s.lz, sc, null, { small: true, cast: false })) continue; add('fern', TREES.fern, MAT.fern, compose(s.lx, s.h - 0.1, s.lz, 0, R() * TAU, 0, sc), null, { small: true }); } };
  // bouquets de fleurs, champignons et herbes folles en 3D (Quaternius)
  const blooms = (count, type = 'bloom', hMin = 1.5) => { for (let i = 0; i < count; i++) { const s = spot(hMin, 40, 0, 2, 10); if (!s) continue; addQ(type, s.lx, s.h - 0.05, s.lz, 0.8 + R() * 0.6, null, { small: true, cast: false }); } };

  // ---- Végétation par biome ----
  if (B === 'glace') {
    tree('pine', 60, 1.8, 26, 5, 0.8, 1.4, MAT.tree, 0.55);
    for (let i = 0; i < 26; i++) { const s = spot(2, 80, 7, 4); if (!s) continue; const n = 3 + Math.floor(R() * 4); for (let k = 0; k < n; k++) { const a = R() * TAU, d = R() * 3.2, x = s.lx + Math.cos(a) * d, z = s.lz + Math.sin(a) * d, hh = 4 + R() * 10, rr = 0.7 + R(); add('ice', TREES.ice, MAT.ice, compose(x, H(x, z) - 0.7, z, (R() - 0.5) * 0.45, 0, (R() - 0.5) * 0.45, rr, hh, rr)); collide(x, z, rr * 0.9); } }
    rocks(18, '#9aa8b8', 1, 3);
    for (let i = 0; i < 9; i++) { const a = R() * TAU, rr = isl.R * (1.2 + R() * 0.25), lx = Math.cos(a) * rr, lz = Math.sin(a) * rr; if (H(lx, lz) > -6) continue; const sc = 5 + R() * 5; add('berg', TREES.rock, MAT.solid, compose(lx, -2, lz, R(), R() * TAU, 0, sc, sc * 0.8, sc), new THREE.Color('#f2fbff')); boatColliders.push({ x: isl.x + lx, z: isl.z + lz, r: sc * 1.1 }); }
  }
  if (B === 'tropical') {
    tree('palm', isl.id === 'sud' ? 22 : 55, 1.0, 14, 4.5, 0.85, 1.3, MAT.palm, 0.45);
    tree('broad', 20, 4, 40, 6, 0.9, 1.4, MAT.tree, 0.6);
    tree('bush', 40, 1.5, 40, 3, 0.7, 1.3, MAT.tree, 0.8);
    ferns(140); flowers(160, ['#ff5fa2', '#ffd23f', '#ff7a3a', '#ffffff', '#c86bff']); blooms(70); rocks(14, '#b5a07a', 0.8, 2.2);
    for (const s of isl.islets) for (let k = 0; k < 3; k++) { const a = R() * TAU, lx = s[0] + Math.cos(a) * s[2] * 0.4, lz = s[1] + Math.sin(a) * s[2] * 0.4, h = H(lx, lz); if (h > 1) { add('palm', TREES.palm, MAT.palm, compose(lx, h - 0.15, lz, 0, R() * TAU, 0, 0.9 + R() * 0.3), new THREE.Color(1, 1, 1)); collide(lx, lz, 0.45); } }
  }
  if (B === 'prairie') {
    tree('broad', 45, 2, 40, 6, 0.9, 1.5, MAT.tree, 0.6); tree('bush', 50, 1.5, 40, 3, 0.7, 1.3, MAT.tree, 0.8);
    flowers(380, ['#ffffff', '#ffd23f', '#ff6fa5', '#8fb6ff', '#ff8a3a']); blooms(160); blooms(60, 'wisp'); blooms(30, 'shroom'); rocks(16, '#a19c90', 0.8, 2.4); ferns(60);
  }
  if (B === 'jungle') {
    tree('jungle', 50, 2, 50, 8, 0.8, 1.3, MAT.tree, 1.0); tree('palm', 18, 1, 8, 5, 0.9, 1.3, MAT.palm, 0.45); tree('broad', 40, 2, 50, 5, 1, 1.6, MAT.tree, 0.6);
    tree('bush', 70, 1.5, 50, 2.5, 0.8, 1.5, MAT.tree, 0.8); ferns(400); flowers(150, ['#ff3f6f', '#ffb13a', '#ff5fd2', '#ffffff']); blooms(60); blooms(50, 'shroom'); rocks(10, '#6e6a55', 1, 2.5);
  }
  if (B === 'mystique') {
    tree('mystic', 60, 1.6, 40, 5, 0.85, 1.35, MAT.tree, 0.5); tree('bush', 30, 1.5, 40, 3, 0.7, 1.2, MAT.tree, 0.7);
    for (let i = 0; i < 26; i++) { const s = spot(1.5, 60, 6, 4); if (!s) continue; const sc = 0.8 + R() * 0.8, m = R() * 3 | 0; add('cr' + m, TREES.crystal, MAT.crystals[m], compose(s.lx, s.h - 0.2, s.lz, (R() - 0.5) * 0.3, R() * TAU, 0, sc)); collide(s.lx, s.lz, 1.4 * sc); }
    for (let i = 0; i < 40; i++) { const s = spot(1.5, 40, 2, 3); if (!s) continue; add('mush', TREES.mush, MAT.mush, compose(s.lx, s.h - 0.05, s.lz, 0, R() * TAU, 0, 0.6 + R() * 0.9), new THREE.Color(['#40e0d0', '#ff7ad9', '#b48cff'][i % 3]), { small: true }); }
    flowers(160, ['#e0b3ff', '#ffffff', '#8fdcff']); rocks(10, '#8a7bb5', 1, 2.2);
  }
  if (B === 'sombre') {
    tree('dead', 55, 1.6, 40, 5, 0.9, 1.5, MAT.tree, 0.45); rocks(22, '#3c3649', 1, 2.8);
    for (let i = 0; i < 30; i++) { const s = spot(1.5, 40, 2, 3); if (!s) continue; add('mush', TREES.mush, MAT.mush, compose(s.lx, s.h - 0.05, s.lz, 0, R() * TAU, 0, 0.5 + R() * 0.7), new THREE.Color('#8f5bff'), { small: true }); }
  }
  if (B === 'rocher') {
    rocks(45, '#8a857b', 1.2, 4); tree('pine', isl.id === 'algatia' ? 10 : 20, 3, 50, 6, 0.7, 1.1, MAT.tree, 0.5); tree('bush', 40, 1.5, 50, 3, 0.7, 1.2, MAT.tree, 0.7); flowers(120, ['#ffffff', '#ffd23f', '#9fd3ff']); blooms(50, 'wisp');
  }
  if (B === 'fer') { rocks(60, '#6c6f75', 1.2, 4.5); tree('bush', 20, 1.5, 50, 3, 0.6, 1.1, MAT.tree, 0.7); tree('pine', 12, 3, 40, 6, 0.6, 1, MAT.tree, 0.5); }
  if (B === 'volcan') {
    rocks(40, '#2c2424', 1.2, 3.5);
    for (let i = 0; i < 7; i++) { const s = spot(1.5, 25, 10, 4); if (!s) continue; add('basalt', TREES.basalt, MAT.solid, compose(s.lx, s.h, s.lz, 0, R() * TAU, 0, 0.9 + R() * 0.4), null); collide(s.lx, s.lz, 2.8); }
    for (let i = 0; i < 24; i++) { const s = spot(20, 60, 3, 6); if (!s) continue; const sc = 0.4 + R() * 0.7; add('lrock', TREES.rock, MAT.lavaRock, compose(s.lx, s.h, s.lz, R(), R() * TAU, 0, sc)); }
  }
  // ---- Herbe ----
  const grassTint = { tropical: '#7fd35a', prairie: '#8fd862', jungle: '#57b84a', mystique: '#a874e8', sombre: '#5a4a7a', rocher: '#86b86a', fer: '#8a9a6a' }[B];
  if (grassTint) {
    const dens = { tropical: 7000, prairie: 16000, jungle: 12000, mystique: 9000, sombre: 5000, rocher: 5000, fer: 2500 }[B] * (isl.R / 120) ** 2 * 1.6;
    const ms = [];
    for (let i = 0; i < dens * 2.2 && ms.length < dens; i++) {
      const a = R() * TAU, rr = Math.sqrt(R()) * isl.lim, lx = Math.cos(a) * rr, lz = Math.sin(a) * rr, h = H(lx, lz);
      if (h < 1.9 || slopeAt(lx, lz) > 1.6) continue;
      if (B !== 'prairie' && fbm(lx * 0.04, lz * 0.04, 2) < -0.2) continue;
      ms.push(compose(lx, h - 0.05, lz, 0, R() * TAU, 0, 0.9 + R() * 0.9, 0.7 + R() * 1.0, 0.9 + R() * 0.9));
    }
    if (ms.length) { const im = new THREE.InstancedMesh(grassGeo, grassMat(grassTint), ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m)); im.userData.kind = 'grass'; im.receiveShadow = true; im.computeBoundingSphere(); isl.group.add(im); near.push(im); if (GAZON_BIOMES.has(B)) isl.oldGrass = im; }
    if (GAZON_BIOMES.has(B)) isl.gazonCtx = { RX: isl.x, RZ: isl.z, h: H, ok: (lx, lz) => H(lx, lz) >= 1.9 && slopeAt(lx, lz) <= 1.6 && (B === 'prairie' || fbm(lx * 0.04, lz * 0.04, 2) >= -0.2) && !reserved.some(c => (c[0] - lx) ** 2 + (c[1] - lz) ** 2 < c[2] * c[2]) };
    // hautes herbes (touffes denses et sombres, comme dans les jeux Pokémon)
    const tall = [], tallTint = new THREE.Color(grassTint).offsetHSL(0, 0.05, -0.12).getStyle();
    for (let p = 0; p < 14 * (isl.R / 120) ** 2; p++) {
      const c = spot(2, 30, 10, 1.5, 30); if (!c) continue; const rad = 4 + R() * 5;
      for (let k = 0; k < 160; k++) { const a = R() * TAU, d = Math.sqrt(R()) * rad, lx = c.lx + Math.cos(a) * d, lz = c.lz + Math.sin(a) * d, h = H(lx, lz); if (h < 1.9) continue; tall.push(compose(lx, h - 0.05, lz, 0, R() * TAU, 0, 1.3 + R() * 0.6, 2.2 + R() * 1.2, 1.3 + R() * 0.6)); }
    }
    if (tall.length && PLANTES.ready) {
      const violet = B === 'mystique' || B === 'sombre', pool = PLANTES.grass, lists = pool.map(() => []), e = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
      tall.forEach(m => { m.decompose(e, q, sc); for (let k = 0; k < 3; k++) { const x = e.x + (R() - 0.5) * 1.2, z = e.z + (R() - 0.5) * 1.2, h = H(x, z); if (h < 1.9) continue; const s = 0.8 + R() * 0.4; lists[Math.floor(R() * pool.length)].push(compose(x, h - 0.1, z, 0, R() * TAU, 0, s * 1.6, s * (1.1 + R() * 0.3), s * 1.6)); } });
      pool.forEach((c, k) => { if (!lists[k].length) return; const im = new THREE.InstancedMesh(c.geo, violet ? plantMat(c.mat, 0.07, ['#2a0f5a', '#f0b8ff'], 'violet') : plantMat(c.mat, 0.07, ['#0c3312', '#5fae3c'], 'vert'), lists[k].length); lists[k].forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; im.computeBoundingSphere(); isl.group.add(im); near.push(im); });
    } else if (tall.length) { const im = new THREE.InstancedMesh(grassGeo, grassMat(tallTint), tall.length); tall.forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; im.castShadow = true; im.computeBoundingSphere(); isl.group.add(im); near.push(im); }
  }
  // ---- Construction des instances ----
  for (const b of batches.values()) {
    for (const part of (b.parts || [{ geo: b.geo, mat: b.mat }])) {
      const im = new THREE.InstancedMesh(part.geo, part.mat, b.ms.length);
      const tint = b.cs.some(c => c);
      b.ms.forEach((m, i) => { im.setMatrixAt(i, m); if (tint) im.setColorAt(i, b.cs[i] || new THREE.Color(1, 1, 1)); });
      im.castShadow = b.cast; im.receiveShadow = true; im.computeBoundingSphere(); isl.group.add(im);
      if (b.small) near.push(im);
    }
  }
  isl.near = near;
  landmark(isl, H, collide, R);
}
export function spotLocal(isl, at) { return at === 'islet0' ? [isl.islets[0][0], isl.islets[0][1]] : at; }

/* =====================================================================
   MONUMENTS & EFFETS PROPRES À CHAQUE ÎLE
   ===================================================================== */
const stoneMat = new THREE.MeshStandardMaterial({ color: '#b9b3a6', roughness: 0.85 });
const darkStone = new THREE.MeshStandardMaterial({ color: '#6f6878', roughness: 0.9 });
const whiteMat = new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.5 });
const redMat = new THREE.MeshPhysicalMaterial({ color: '#d8342a', roughness: 0.35, clearcoat: 0.6 });
const woodMat = new THREE.MeshStandardMaterial({ color: '#8b5e3c', roughness: 0.8 });
const metalMat = new THREE.MeshStandardMaterial({ color: '#8d939c', roughness: 0.35, metalness: 0.85 });
const lampMat = new THREE.MeshStandardMaterial({ color: '#fff1c0', emissive: '#ffcc66', emissiveIntensity: 1 });
onNight(n => { lampMat.emissiveIntensity = 0.6 + 5 * n; });
function mk(geo, mat, x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; return m; }
function glowSprite(color, size, opacity = 0.6) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); return s; }
function particles(n, mat, init) { const g = new THREE.BufferGeometry(), pos = new Float32Array(n * 3); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(g, mat); pts.frustumCulled = false; const data = Array.from({ length: n }, (_, i) => init(i)); return { pts, data }; }
function orb(color, r = 0.7) { const g = new THREE.Group(); g.add(mk(new THREE.SphereGeometry(r, 32, 16), new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 2.2, roughness: 0.2 }), 0, 0, 0)); const s = glowSprite(color, r * 7, 0.7); g.add(s); return g; }

function landmark(isl, H, collide, R) {
  const g = isl.group, at = (lx, lz) => H(lx, lz);
  switch (isl.id) {
    case 'cramois': {
      const lavaMat = new THREE.ShaderMaterial({
        uniforms: { uTime: G.uTime },
        vertexShader: `varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `uniform float uTime; varying vec2 vP;
          float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
          float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
          void main(){ vec2 p = vP*0.25; float t=uTime*0.25;
            float v = n(p*2.0 + vec2(t, -t)) * 0.6 + n(p*5.0 - vec2(t*1.7, t)) * 0.4;
            float cracks = smoothstep(0.45, 0.55, n(p*3.0 + vec2(-t*0.6, t*0.4)));
            vec3 col = mix(vec3(2.6,0.55,0.08), vec3(4.0,2.2,0.4), v) * mix(1.0, 0.35, cracks);
            gl_FragColor = vec4(col, 1.0); }`
      });
      g.add(mk(new THREE.CircleGeometry(16, 48).rotateX(-Math.PI / 2), lavaMat, 0, 36.6, 0));
      const light = new THREE.PointLight('#ff6a2a', 900, 160, 1.6); light.position.set(0, 44, 0); g.add(light);
      const gl = glowSprite('#ff6a2a', 90, 0.35); gl.position.y = 44; g.add(gl);
      fx.lava.push({ light, gl });
      const sm = particles(50, new THREE.PointsMaterial({ map: softTex, color: '#7d7575', size: 16, transparent: true, opacity: 0.45, depthWrite: false }), () => ({ ph: R(), sp: 0.035 + R() * 0.04, a: R() * TAU }));
      g.add(sm.pts); fx.smoke.push(sm);
      break;
    }
    case 'lune': {
      for (let k = 0; k < 10; k++) { const a = k / 10 * TAU, lx = Math.cos(a) * 9.5, lz = Math.sin(a) * 9.5; g.add(mk(new RoundedBoxGeometry(1, 1, 1, 3, 0.15), darkStone, lx, at(lx, lz) + 1.8, lz, 0, -a, 0, 1, 4, 1.4)); collide(lx, lz, 0.9); }
      g.add(mk(new THREE.CylinderGeometry(3, 3.4, 0.6, 40), stoneMat, 0, at(0, 0) + 0.2, 0));
      const o = orb('#cfe0ff', 0.9); o.position.set(0, at(0, 0) + 6, 0); g.add(o);
      break;
    }
    case 'tourbillon': {
      for (const [wx, wz] of isl.whirlpools) {
        const mat = new THREE.ShaderMaterial({
          transparent: true, depthWrite: false, uniforms: { uTime: G.uTime, uNight: { value: 0 } },
          vertexShader: `varying vec2 vU; void main(){ vU = uv*2.0-1.0; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
          fragmentShader: `uniform float uTime; uniform float uNight; varying vec2 vU; void main(){ float r = length(vU); if (r>1.0) discard; float a = atan(vU.y, vU.x);
            float s = sin(a*4.0 + r*14.0 - uTime*3.0); float streak = smoothstep(0.55, 1.0, s) * (1.0 - r) * smoothstep(0.05, 0.25, r);
            float core = (1.0 - smoothstep(0.0, 0.25, r)) * 0.6; vec3 col = mix(vec3(0.75,0.95,1.0), vec3(0.03,0.15,0.25), core) * mix(1.0,0.3,uNight);
            gl_FragColor = vec4(col, streak*0.85 + core); }`
        });
        const m = new THREE.Mesh(new THREE.CircleGeometry(16, 48).rotateX(-Math.PI / 2), mat); m.position.set(wx, 0.12, wz); m.renderOrder = 3; g.add(m); fx.whirl.push({ m, mat });
      }
      // arche rocheuse
      const arch = new THREE.TorusGeometry(9, 2.6, 16, 40, Math.PI); const s = isl.shape.cluster[1];
      g.add(mk(arch, new THREE.MeshStandardMaterial({ color: '#7c776e', roughness: 0.95 }), s[0] - 6, -1, s[1] + 34, 0, 0.6, 0));
      break;
    }
    case 'sud': {
      const m = new THREE.Mesh(TREES.broad, MAT.tree); m.position.set(0, at(0, 0) - 0.3, 0); m.scale.setScalar(3.4); m.castShadow = m.receiveShadow = true; g.add(m); collide(0, 0, 2.2);
      break;
    }
    case 'liberte': {
      const lx = 0, lz = -36, h = at(lx, lz);
      for (let k = 0; k < 6; k++) g.add(mk(new THREE.CylinderGeometry(2.8 - k * 0.2, 3 - k * 0.2, 3.5, 32), k % 2 ? redMat : whiteMat, lx, h + 1.75 + k * 3.5, lz));
      g.add(mk(new THREE.CylinderGeometry(2.4, 2.4, 0.4, 32), metalMat, lx, h + 21.4, lz));
      g.add(mk(new THREE.CylinderGeometry(1.4, 1.4, 2.4, 24), lampMat, lx, h + 22.8, lz));
      g.add(mk(new THREE.ConeGeometry(1.9, 2.2, 32), redMat, lx, h + 25.1, lz));
      addBeam(g, lx, h + 22.8, lz);
      collide(lx, lz, 3.4);
      break;
    }
    case 'melemele': {
      const [lx, lz] = isl.legend.at, h = at(lx, lz) - 0.5;
      for (const s of [-1, 1]) { g.add(mk(new RoundedBoxGeometry(1, 1, 1, 3, 0.1), stoneMat, lx + s * 5, h + 4, lz - 4, 0, 0, 0, 1.4, 8, 1.4)); collide(lx + s * 5, lz - 4, 1.2); }
      g.add(mk(new RoundedBoxGeometry(1, 1, 1, 3, 0.1), stoneMat, lx, h + 8.4, lz - 4, 0, 0, 0, 13, 1.1, 1.8));
      g.add(mk(new THREE.TorusGeometry(1.4, 0.35, 12, 32), new THREE.MeshStandardMaterial({ color: '#ffd23f', emissive: '#ffb300', emissiveIntensity: 0.8 }), lx, h + 8.4, lz - 3));
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, x = lx + Math.cos(a) * 9, z = lz + 3 + Math.sin(a) * 9; g.add(mk(new RoundedBoxGeometry(1, 1, 1, 2, 0.1), stoneMat, x, at(x, z) + 1, z, 0, a, 0.08, 1.2, 2.4, 1.2)); collide(x, z, 1); }
      break;
    }
    case 'nouvellune': {
      const mist = particles(80, new THREE.PointsMaterial({ map: softTex, color: '#6b4aa5', size: 22, transparent: true, opacity: 0.35, depthWrite: false }), () => { const a = R() * TAU, r = Math.sqrt(R()) * isl.R * 0.9; return { x: Math.cos(a) * r, z: Math.sin(a) * r, ph: R() * 10 }; });
      mist.data.forEach(d => d.y = Math.max(H(d.x, d.z), 0) + 2 + R() * 3); g.add(mist.pts); fx.mist.push(mist);
      const o = orb('#7a3cff', 0.8); o.position.set(0, at(0, 0) + 7, 0); g.add(o);
      break;
    }
    case 'shamouti': {
      const h = at(0, 0);
      g.add(mk(new THREE.CylinderGeometry(9, 10, 1, 48), stoneMat, 0, h + 0.2, 0));
      [['#ff4a2a', 0], ['#7fd6ff', 1], ['#ffd23f', 2]].forEach(([c, k]) => {
        const a = k / 3 * TAU + 0.5, x = Math.cos(a) * 5, z = Math.sin(a) * 5;
        g.add(mk(new THREE.CylinderGeometry(0.8, 1, 2.2, 24), stoneMat, x, h + 1.8, z)); collide(x, z, 1);
        const o = orb(c, 0.6); o.position.set(x, h + 3.6, z); g.add(o);
        const s = isl.islets[k]; if (s) { const ih = at(s[0], s[1]); g.add(mk(new THREE.CylinderGeometry(1, 1.3, 2.4, 24), stoneMat, s[0], ih + 1, s[1])); const o2 = orb(c, 0.7); o2.position.set(s[0], ih + 3, s[1]); g.add(o2); collide(s[0], s[1], 1.3); }
      });
      break;
    }
    case 'lointaine': {
      const ff = particles(120, new THREE.PointsMaterial({ map: sparkTex, color: '#d6ff8a', size: 0.8, transparent: true, opacity: 0.4, depthWrite: false, blending: THREE.AdditiveBlending }), () => { const a = R() * TAU, r = Math.sqrt(R()) * isl.R * 0.85; return { x: Math.cos(a) * r, z: Math.sin(a) * r, ph: R() * 10 }; });
      ff.data.forEach(d => d.y = Math.max(H(d.x, d.z), 0) + 1 + R() * 6); g.add(ff.pts); fx.fireflies.push(ff);
      break;
    }
    case 'algatia': {
      for (let k = 0; k < 12; k++) {
        const a = k / 12 * TAU + 0.2, rr = 66 + (k % 3) * 4, x = Math.cos(a) * rr, z = Math.sin(a) * rr, h = at(x, z);
        g.add(mk(new RoundedBoxGeometry(1, 1, 1, 3, 0.2), whiteMat, x, h + 2, z, 0, -a, 0, 5, 4, 5));
        g.add(mk(new THREE.SphereGeometry(2.3, 24, 12, 0, TAU, 0, Math.PI / 2), new THREE.MeshPhysicalMaterial({ color: '#5aa8e0', roughness: 0.3, clearcoat: 1 }), x, h + 4, z));
        collide(x, z, 3.6);
      }
      break;
    }
    case 'fer': {
      for (let k = 0; k < 9; k++) { const a = R() * TAU, rr = 15 + R() * 45, x = Math.cos(a) * rr, z = Math.sin(a) * rr; if (at(x, z) < 2) continue; g.add(mk(new RoundedBoxGeometry(1, 1, 1, 3, 0.12), metalMat, x, at(x, z) + 3, z, 0, R(), (R() - 0.5) * 0.2, 1.4, 7 + R() * 5, 1.4)); collide(x, z, 1.2); }
      const [lx, lz] = isl.legend.at, h = at(lx, lz);
      g.add(mk(new THREE.TorusGeometry(6, 1.4, 16, 32, Math.PI), darkStone, lx, h - 0.5, lz - 6));
      break;
    }
    case 'isolarmure': {
      const h = at(0, 0), pill = new THREE.CylinderGeometry(0.4, 0.4, 5, 16);
      g.add(mk(new RoundedBoxGeometry(18, 1, 14, 3, 0.3), stoneMat, 0, h + 0.4, -6));
      g.add(mk(new RoundedBoxGeometry(14, 5, 10, 3, 0.3), new THREE.MeshStandardMaterial({ color: '#f1e3c6', roughness: 0.8 }), 0, h + 3.4, -6));
      for (const [x, z] of [[-7.5, -0.5], [7.5, -0.5], [-7.5, -11.5], [7.5, -11.5]]) g.add(mk(pill, redMat, x, h + 3.4, z));
      g.add(mk(new THREE.ConeGeometry(13, 4.5, 4, 1), new THREE.MeshPhysicalMaterial({ color: '#2b3d6b', roughness: 0.4, clearcoat: 0.7 }), 0, h + 8.1, -6, 0, Math.PI / 4, 0, 1, 1, 0.8));
      g.add(mk(new THREE.ConeGeometry(7, 3.2, 4, 1), new THREE.MeshPhysicalMaterial({ color: '#2b3d6b', roughness: 0.4, clearcoat: 0.7 }), 0, h + 11, -6, 0, Math.PI / 4, 0, 1, 1, 0.8));
      collide(0, -6, 8.5); collide(-4, -6, 6); collide(4, -6, 6);
      for (const s of [-1, 1]) { g.add(mk(pill, redMat, s * 4, at(s * 4, 26) + 2.5, 26)); collide(s * 4, 26, 0.6); }
      g.add(mk(new RoundedBoxGeometry(11, 0.7, 1, 2, 0.2), redMat, 0, at(0, 26) + 5.2, 26));
      break;
    }
    case 'orange': {
      // cabane sur pilotis au bord du lagon
      const x = -24, z = -20, h = 0.2;
      for (const [px, pz] of [[-2, -2], [2, -2], [-2, 2], [2, 2]]) g.add(mk(new THREE.CylinderGeometry(0.2, 0.2, 4, 10), woodMat, x + px, h, z + pz));
      g.add(mk(new RoundedBoxGeometry(5, 0.3, 5, 2, 0.1), woodMat, x, h + 2, z));
      g.add(mk(new RoundedBoxGeometry(3.6, 2.2, 3.6, 2, 0.15), new THREE.MeshStandardMaterial({ color: '#d9b77e', roughness: 0.9 }), x, h + 3.2, z));
      g.add(mk(new THREE.ConeGeometry(3.6, 2.2, 4), new THREE.MeshStandardMaterial({ color: '#c9a35a', roughness: 1 }), x, h + 5.4, z, 0, Math.PI / 4, 0));
      collide(x, z, 3.2);
      break;
    }
    case 'ecume': {
      const snow = particles(600, new THREE.PointsMaterial({ map: sparkTex, color: '#ffffff', size: 0.35, transparent: true, opacity: 0.9, depthWrite: false }), () => ({ x: (R() - 0.5) * 160, y: R() * 60, z: (R() - 0.5) * 160, s: 1 + R() * 2, ph: R() * 10 }));
      g.add(snow.pts); fx.snow = { ...snow, isl };
      break;
    }
  }
}
function addBeam(parent, x, y, z) {
  const beamMat = new THREE.MeshBasicMaterial({ color: '#fff3b0', transparent: true, opacity: 0.05, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  onNight(n => { beamMat.opacity = 0.01 + 0.22 * n; });
  const beams = new THREE.Group(); beams.position.set(x, y, z); parent.add(beams);
  const coneG = new THREE.ConeGeometry(8, 110, 24, 1, true).translate(0, -55, 0);
  for (const s of [1, -1]) { const b = new THREE.Mesh(coneG, beamMat); b.rotation.z = s * Math.PI / 2; beams.add(b); }
  const gl = glowSprite('#ffd98a', 16, 0.8); gl.position.set(x, y, z); parent.add(gl);
  fx.beams.push(beams);
}

/* =====================================================================
   CADEAUX UNIQUES (Pokéballs dorées)
   ===================================================================== */
const chestMats = {
  gold: new THREE.MeshPhysicalMaterial({ color: '#ffc93c', metalness: 1, roughness: 0.18, clearcoat: 1, emissive: '#5a3800', emissiveIntensity: 0.4 }),
  white: new THREE.MeshPhysicalMaterial({ color: '#fff7e6', roughness: 0.25, clearcoat: 1 }),
  black: new THREE.MeshStandardMaterial({ color: '#1d1a22', roughness: 0.4 }),
  core: new THREE.MeshBasicMaterial({ color: '#fff3b0' }),
  beam: new THREE.MeshBasicMaterial({ color: '#ffe27a', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  pts: new THREE.PointsMaterial({ map: sparkTex, color: '#ffd54a', size: 0.75, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
};
onNight(n => { chestMats.gold.emissiveIntensity = 0.4 + 1.2 * n; chestMats.beam.opacity = 0.12 + 0.18 * n; });
function buildChest(isl) {
  const [lx, lz] = spotLocal(isl, isl.gift.at), x = isl.x + lx, z = isl.z + lz, y = islandHeight(isl, x, z);
  const root = new THREE.Group(); root.position.set(x, y, z); scene.add(root);
  const ball = new THREE.Group(); ball.position.y = 1.5; root.add(ball);
  const S = (a, b) => new THREE.SphereGeometry(1, 48, 24, 0, TAU, a, b);
  ball.add(mk(S(Math.PI / 2, Math.PI / 2), chestMats.white, 0, 0, 0), mk(new THREE.CylinderGeometry(1.02, 1.02, 0.18, 48, 1, true), chestMats.black, 0, 0, 0));
  ball.add(mk(new THREE.CylinderGeometry(0.34, 0.34, 0.16, 32), chestMats.black, 0, 0, 0.99, Math.PI / 2), mk(new THREE.CylinderGeometry(0.22, 0.22, 0.2, 32), chestMats.white, 0, 0, 1.03, Math.PI / 2));
  const lid = new THREE.Group(); lid.position.set(0, 0, -1); ball.add(lid); lid.add(mk(S(0, Math.PI / 2), chestMats.gold, 0, 0, 1));
  const core = mk(new THREE.SphereGeometry(0.55, 24, 12), chestMats.core, 0, 0.1, 0); core.visible = false; ball.add(core);
  const halo = glowSprite('#ffd54a', 8, 0.7); halo.position.y = 1.5; root.add(halo);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.6, 120, 16, 1, true), chestMats.beam); beam.position.y = 60; root.add(beam);
  const N = 40, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3));
  const pts = new THREE.Points(pg, chestMats.pts); pts.frustumCulled = false; root.add(pts);
  const r = mulberry32(chests.length * 13 + 5), seeds = Array.from({ length: N }, () => ({ a: r() * TAU, r: 1.2 + r() * 1.6, sp: 0.15 + r() * 0.25, off: r() }));
  chests.push({ item: isl.gift, isl, root, ball, lid, core, halo, beam, pts, seeds, opened: false, openT: 0, phase: r() * 10 });
}
export function refreshChests(inventory) { for (const c of chests) { c.opened = !!inventory && inventory.has(c.item.id); c.openT = c.opened ? 1 : 0; } }
function updateChests(dt, camPos) {
  for (const c of chests) {
    if (!c.opened) {
      c.ball.rotation.y += dt * 1.3; c.ball.position.y = 1.6 + Math.sin(G.time * 2 + c.phase) * 0.25; c.lid.rotation.x = 0;
      c.halo.material.opacity = 0.5 + 0.4 * G.night + Math.sin(G.time * 3 + c.phase) * 0.1;
      if (c.root.position.distanceToSquared(camPos) < 350 * 350) {
        const p = c.pts.geometry.attributes.position.array;
        c.seeds.forEach((s, i) => { const tt = (G.time * s.sp + s.off) % 1, a = s.a + G.time * 0.7; p[i * 3] = Math.cos(a) * s.r * (1 - tt * 0.4); p[i * 3 + 1] = 0.3 + tt * 7; p[i * 3 + 2] = Math.sin(a) * s.r * (1 - tt * 0.4); });
        c.pts.geometry.attributes.position.needsUpdate = true;
      }
    } else {
      c.openT = Math.min(1, c.openT + dt * 1.4); c.lid.rotation.x = -1.95 * Math.min(1.08, 1 + 2.70158 * Math.pow(c.openT - 1, 3) + 1.70158 * Math.pow(c.openT - 1, 2));
      c.ball.position.y = lerp(c.ball.position.y, 1.2, dt * 3); c.halo.material.opacity = 0.12 + 0.15 * G.night;
    }
    c.beam.visible = !c.opened; c.pts.visible = !c.opened; c.core.visible = c.opened;
  }
}

/* =====================================================================
   PORT DE DÉPART
   ===================================================================== */
export const PORT_SLOTS = [-30, -10, 10, 30].map(x => ({ x, z: 10 }));
/* Le port (bâtiments, marchands, habitants) est construit dans port.js */
export { mk, glowSprite, addBeam, stoneMat, whiteMat, redMat, woodMat, metalMat, lampMat, particles };
/** Arbre décoratif isolé (réutilise les modèles des îles) */
export function treeMesh(type, s = 1) { const m = new THREE.Mesh(TREES[type], type === 'palm' ? MAT.palm : MAT.tree); m.scale.setScalar(s); m.castShadow = m.receiveShadow = true; return m; }

/* =====================================================================
   CONSTRUCTION & MISE À JOUR
   ===================================================================== */
export async function buildWorld(progress) {
  buildTreeLibrary(); buildMaterials(); buildGrass();
  progress(0, 'la végétation'); await loadNature();
  let i = 0;
  for (const isl of ISLANDS) {
    progress(i / ISLANDS.length, isl.name);
    await new Promise(r => setTimeout(r, 0));
    isl.group = new THREE.Group(); isl.group.position.set(isl.x, 0, isl.z); scene.add(isl.group);
    buildTerrain(isl); buildShore(isl); decorate(isl); buildChest(isl);
    i++;
  }
  progress(1, 'Prêt !');
}
export function updateWorld(dt, camPos) {
  for (const m of fx.shore) { m.uniforms.uTime.value = G.time; m.uniforms.uNight.value = G.night; }
  for (const w of fx.whirl) { w.mat.uniforms.uNight.value = G.night; }
  for (const l of fx.lava) { l.light.intensity = 700 + 500 * G.night + Math.sin(G.time * 3.1) * 150; l.gl.material.opacity = 0.25 + 0.4 * G.night; }
  for (const s of fx.smoke) { const p = s.pts.geometry.attributes.position.array; s.data.forEach((d, i) => { const k = (G.time * d.sp + d.ph) % 1; p[i * 3] = Math.cos(d.a) * (2 + k * 16) + k * 22; p[i * 3 + 1] = 38 + k * 70; p[i * 3 + 2] = Math.sin(d.a) * (2 + k * 16); }); s.pts.geometry.attributes.position.needsUpdate = true; }
  for (const f of [...fx.fireflies, ...fx.mist]) { const p = f.pts.geometry.attributes.position.array; f.data.forEach((d, i) => { p[i * 3] = d.x + Math.sin(G.time * 0.5 + d.ph) * 2; p[i * 3 + 1] = d.y + Math.sin(G.time * 1.2 + d.ph * 2) * 0.8; p[i * 3 + 2] = d.z + Math.cos(G.time * 0.45 + d.ph) * 2; }); f.pts.geometry.attributes.position.needsUpdate = true; f.pts.material.opacity = f.pts.material.size > 5 ? 0.3 : 0.2 + 0.8 * G.night; }
  if (fx.snow) {
    const s = fx.snow, isl = s.isl, near = Math.hypot(camPos.x - isl.x, camPos.z - isl.z) < isl.R * 2.2;
    s.pts.visible = near;
    if (near) { const p = s.pts.geometry.attributes.position.array, ox = camPos.x - isl.x, oz = camPos.z - isl.z; s.data.forEach((d, i) => { d.y -= dt * d.s; if (d.y < 0) d.y = 60; p[i * 3] = ox + d.x + Math.sin(G.time + d.ph) * 1.5; p[i * 3 + 1] = Math.max(0, camPos.y - 30) + d.y; p[i * 3 + 2] = oz + d.z; }); s.pts.geometry.attributes.position.needsUpdate = true; }
  }
  for (const b of fx.beams) b.rotation.y += dt * 0.8;
  for (const isl of ISLANDS) { const d = Math.hypot(camPos.x - isl.x, camPos.z - isl.z) - isl.R; const v = d < 420; if (isl.near) for (const m of isl.near) m.visible = v; if (isl.oldGrass) isl.oldGrass.visible = v && GAZON_ISL.isl !== isl; }
  updateChests(dt, camPos);
}
