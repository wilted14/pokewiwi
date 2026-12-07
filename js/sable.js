/* =====================================================================
   LES SABLES D'OR (de la 6e à la 7e Arène)
   - Route 7 : à la sortie est de Cimegivre, la neige fond, la roche apparaît,
     puis les dunes dorées : sables mouvants, ruines ensablées, hautes herbes
     ensablées, dresseurs tacticiens (pièges, statuts, relais)
   - Sables-d'Or : l'oasis, le marché, la base spatiale (décor) et le
     Temple des Mirages, l'Arène de Mcrk9 (type Spectre)
   Branché sur aventure.js par initSable(api), et sur le relief du Grand Nord
   (neige.js appelle sableK, sableH, sableWD, sableTint…).
   ===================================================================== */
import { THREE, scene, camera, G, TAU, clamp, lerp, smooth, fbm, canvasTex, monTexture, glowTex, softTex, sparkTex, mulberry32 } from './core.js';
import { Sound } from './audio.js';
import { healAll, startBattle } from './combat-ui.js';
import { makeWild, captureDone } from './wild.js';
import { DEX } from './data/pokedex.js';
import { legCinema } from './cinema.js';
import { fancySign } from './enseignes.js';
import { EXTRA_LANDS } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRocket, rocketYaw } from './espace.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { stylizeNow } from './style.js';

let A = null;   // outils d'aventure.js
export function initSable(api) { A = api; }
/** la fusée LUMI-1 posée sur le pas de tir */
export const sableRocket = () => S7.rocket;
const wait = ms => new Promise(r => setTimeout(r, ms));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const inBattle = () => document.body.classList.contains('in-battle');
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, ...o });
const L5 = (dex, level, extra = {}) => ({ dex, level, ...extra });

/* =====================================================================
   GÉOMÉTRIE (coordonnées locales de la région)
   ===================================================================== */
function segD(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L, 0, 1); return Math.hypot(ax + dx * t - px, az + dz * t - pz); }
function lineD(px, pz, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }
function rectD(px, pz, [x0, x1, z0, z1]) { const dx = Math.max(x0 - px, 0, px - x1), dz = Math.max(z0 - pz, 0, pz - z1); return Math.hypot(dx, dz); }

/** la Route 7 : de la porte est de Cimegivre jusqu'à la porte de Sables-d'Or */
const R7 = [[50, 1812], [96, 1810], [134, 1802], [170, 1792], [206, 1798], [236, 1822], [270, 1840], [306, 1832], [334, 1806], [362, 1792], [396, 1800], [426, 1818], [446, 1822]];
const GATE_X = 90;                                     // le passage gardé (Badge Givredragon exigé)
const DUNES = [214, 432, 1748, 1892];                  // la mer de dunes (on s'y promène librement)
const RUINS = { x: 316, z: 1764 };                     // les ruines ensablées
const CITY7 = [432, 612, 1736, 1916];                  // Sables-d'Or
const SPACE = [612, 724, 1752, 1902];                  // la base spatiale
const PLAZA7 = [522, 1822, 16];
const OASIS = { x: 480, z: 1784, r: 14 };
const GYM7 = { x: 522, z: 1888, w: 40, d: 30 };
const STREETS7 = [[[432, 1822], [724, 1822]], [[522, 1740], [522, 1872]]];
const PAD = { x: 684, z: 1846 };                       // le pas de tir
const TENT = [224, 1788];                              // la tente du nomade
/** sables mouvants : [x, z, rayon] (le dernier est en plein sur le chemin) */
const QS = [[252, 1866, 7], [298, 1794, 6], [372, 1856, 8], [240, 1770, 5.5], [404, 1772, 6.5], [352, 1828, 5], [380, 1797, 5.5]];
/** données utiles à la grande carte de la région */
export const SABLE_MAP = { R7, DUNES, RUINS, CITY7, SPACE, OASIS, GYM7, PAD };

const BASE7 = lx => lerp(34, 12, smooth(112, 240, lx));
/** domaine praticable des Sables d'Or (≤ 0 : on peut marcher) */
export function sableWD(lx, lz) {
  if (lx < 40 || lz < 1640 || lz > 2000) return 1e9;
  return Math.min(lineD(lx, lz, R7) - 6, rectD(lx, lz, DUNES), rectD(lx, lz, CITY7), rectD(lx, lz, SPACE));
}
/** part du désert dans le relief du Grand Nord (0 : la neige, 1 : le sable) */
export const sableK = (lx, lz) => lz < 1560 || lx < 100 ? 0 : smooth(100, 160, lx) * smooth(1560, 1640, lz);
const dunesRidge = (lx, lz) => { const s = 0.5 + 0.5 * Math.sin(lx * 0.085 + lz * 0.035 + Math.sin(lz * 0.045 + lx * 0.01) * 2.4); return s * s; };
/** relief : la descente depuis Cimegivre, les dunes, l'oasis, les sables mouvants, la côte */
export function sableH(lx, lz) {
  // hors du domaine praticable, sableWD renvoie 1e9 : pour le relief on prend la vraie distance (sinon un pic de plusieurs km au sud du désert)
  const d0 = sableWD(lx, lz), d = d0 < 1e8 ? d0 : Math.min(lineD(lx, lz, R7) - 6, rectD(lx, lz, DUNES), rectD(lx, lz, CITY7), rectD(lx, lz, SPACE)), sand = smooth(190, 260, lx);
  let h = BASE7(lx) + fbm(lx * 0.05 + 3, lz * 0.05, 2) * (d > 0 ? 0.9 : 0.2);
  const town = rectD(lx, lz, CITY7) < 8 || rectD(lx, lz, SPACE) < 8, pd = lineD(lx, lz, R7);
  const amp = town ? 0 : d > 0 ? 2.5 + smooth(0, 40, d) * 9 : 1.9 * smooth(4, 16, pd) * (1 - smooth(30, 8, Math.hypot(lx - RUINS.x, lz - RUINS.z)) * 0.7);
  h += sand * dunesRidge(lx, lz) * amp;
  if (d > 0) h += smooth(0, 34, d) * (6 + 16 * (0.5 + 0.5 * fbm(lx * 0.012 + 9, lz * 0.012, 3))) * (1 - 0.45 * sand) + Math.max(0, d - 40) * 0.35;
  for (const [x, z, r] of QS) { const q = 1 - Math.hypot(lx - x, lz - z) / r; if (q > 0) h -= 0.9 * smooth(0, 1, q); }
  { const q = Math.hypot(lx - OASIS.x, lz - OASIS.z); if (q < OASIS.r + 4) h -= smooth(OASIS.r + 4, OASIS.r - 3, q) * 1.8; }
  const e = Math.hypot((lx - 450) / 370, (lz - 1820) / 200);
  if (e > 0.88 && d > 4) h = lerp(h, -14, smooth(0.88, 1.02, e));
  return h;
}
/** l'eau de l'oasis (on ne nage pas) et le passage gardé tant qu'on n'a pas le 6e badge */
export function sableBlocked(lx, lz) {
  if (lz < 1640 || lx < 60) return false;
  if (Math.hypot(lx - OASIS.x, lz - OASIS.z) < OASIS.r - 1.2) return true;
  if (lx > GATE_X && lx < GATE_X + 40 && A) { const f = A.F && A.F(); if (f && !f.badge6) { A.ADV.bump = 'soraya'; return true; } }
  return false;
}
/** sables mouvants : on s'enfonce (on ralentit) et le tourbillon nous aspire vers son centre */
const SF7 = { ice: false, deep: 0, wind: [0, 0] };
export function sableSurface(lx, lz) {
  if (lz < 1640 || lx < 200) return null;
  for (const [x, z, r] of QS) {
    const dx = x - lx, dz = z - lz, d = Math.hypot(dx, dz); if (d > r) continue;
    const q = 1 - d / r, pull = 1.1 + 2.4 * q;
    SF7.deep = 0.6 - 0.18 * q; SF7.wind[0] = d > 0.01 ? dx / d * pull : 0; SF7.wind[1] = d > 0.01 ? dz / d * pull : 0;
    return SF7;
  }
  return null;
}
export function sableGround(lx, lz) {
  if (lx < 110 || lz < 1640) return null;
  if (lx < 200) return 'pierre';
  if ((rectD(lx, lz, CITY7) <= 0 || rectD(lx, lz, SPACE) <= 0) && (STREETS7.some(s => lineD(lx, lz, s) < 3.4) || Math.hypot(lx - PLAZA7[0], lz - PLAZA7[1]) < PLAZA7[2])) return 'pave';
  if (rectD(lx, lz, SPACE) <= 0) return 'pave';
  return 'sable';
}
/** nom de la zone (bannière, musique, ambiance) */
export function sableZone(lx, lz) {
  if (lx < 76 || lz < 1640 || lz > 2000) return null;
  if (rectD(lx, lz, CITY7) <= 0 || rectD(lx, lz, SPACE) <= 0) return 'Sables-d\'Or';
  return 'Route 7';
}

/* ---------- couleurs du sol (aussi utilisées par le relief du Grand Nord, côté est) ---------- */
const CO = { sand: new THREE.Color('#ecd096'), sand2: new THREE.Color('#d9ae6a'), trough: new THREE.Color('#c9935a'), rock: new THREE.Color('#a8785a'), rock2: new THREE.Color('#8e6a52'), mud: new THREE.Color('#7f7266'), snow: new THREE.Color('#eef4f8'),
  path: new THREE.Color('#c8a070'), street: new THREE.Color('#d9c6a2'), plaza: new THREE.Color('#e3d2ae'), qs: new THREE.Color('#b8884a'), qs2: new THREE.Color('#d8b070'), grass: new THREE.Color('#b9a85a'), wet: new THREE.Color('#9a8a5a'), deep: new THREE.Color('#2b7f8a'),
  apron: new THREE.Color('#b9b4ac'), apron2: new THREE.Color('#a6a19a'), coast: new THREE.Color('#e6d9b0') };
const _t = new THREE.Color();
function sableColor(lx, lz, h, c) {
  const n = fbm(lx * 0.04, lz * 0.04, 2), n2 = fbm(lx * 0.13 + 5, lz * 0.13, 2), d = sableWD(lx, lz), sand = smooth(185, 255, lx);
  // la roche du dégel (neige qui fond, boue, pierre), puis le sable
  c.copy(CO.mud).lerp(CO.rock2, 0.4 + 0.4 * n);
  if (lx < 175) c.lerp(CO.snow, smooth(172, 120, lx) * smooth(0.0, 0.25, n2 + 0.1) * 0.9);
  _t.copy(CO.sand).lerp(CO.sand2, 0.3 + 0.4 * n).lerp(CO.trough, (1 - dunesRidge(lx, lz)) * 0.35);
  c.lerp(_t, sand);
  if (d > 6) c.lerp(CO.rock, smooth(6, 40, d) * (0.35 + 0.35 * n2) * (1 - smooth(-2, 6, h - BASE7(lx) - 24) * 0.0));
  if (lineD(lx, lz, R7) < 3.3) c.lerp(CO.path, 0.5);
  if (rectD(lx, lz, CITY7) <= 0) { for (const s of STREETS7) if (lineD(lx, lz, s) < 3.6) c.lerp(CO.street, 0.7); if (Math.hypot(lx - PLAZA7[0], lz - PLAZA7[1]) < PLAZA7[2]) c.lerp(CO.plaza, 0.75); }
  if (rectD(lx, lz, SPACE) <= 0) { c.lerp(((Math.floor(lx / 8) + Math.floor(lz / 8)) & 1) ? CO.apron : CO.apron2, 0.85); if (lineD(lx, lz, STREETS7[0]) < 3.6) c.lerp(CO.street, 0.5); }
  for (const [x, z, r] of QS) { const q = 1 - Math.hypot(lx - x, lz - z) / (r + 1.2); if (q > 0) c.lerp(CO.qs, smooth(0, 0.35, q) * 0.8); }
  if (A) for (const q of A.REGION.patches) if (q.sand) { const k = 1 - Math.hypot(lx - q.lx, lz - q.lz) / (q.r + 1.5); if (k > 0) c.lerp(CO.grass, smooth(0, 0.3, k) * 0.55); }
  { const q = Math.hypot(lx - OASIS.x, lz - OASIS.z); if (q < OASIS.r + 5) c.lerp(CO.wet, smooth(OASIS.r + 5, OASIS.r, q) * 0.7); }
  if (h < 1.6) c.lerp(CO.coast, smooth(1.6, 0.3, h)); if (h < -0.5) c.lerp(CO.deep, smooth(-0.5, -8, h));
  return c;
}
/** teinte le sol du Grand Nord côté est : la neige laisse place à la roche puis au sable */
const _s = new THREE.Color();
export function sableTint(lx, lz, h, c) { const k = smooth(104, 170, lx) * smooth(1580, 1650, lz); if (k <= 0) return; c.lerp(sableColor(lx, lz, h, _s), k); }

/* =====================================================================
   PETITS OUTILS DE CONSTRUCTION
   ===================================================================== */
function bx(parent, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; b.castShadow = b.receiveShadow = true; parent.add(b); return b; }
function cyl(parent, rt, rb, h, m, x, y, z, seg = 12) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; parent.add(c); return c; }
function glow(parent, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; parent.add(sp); return sp; }
function boxL(x0, x1, z0, z1) { A.REGION.boxes.push({ x0: A.RX + x0, x1: A.RX + x1, z0: A.RZ + z0, z1: A.RZ + z1 }); }
function colL(lx, lz, r) { A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r }); }
const S7 = { g: null, fx: [], anims: [], whenDefs: [], sand: null, wisps: [], safe: null, sinkT: 0, busy: false, fog: 0, rocket: null };

/* =====================================================================
   LE TERRAIN DU DÉSERT, LA VÉGÉTATION, LES ROCHERS
   ===================================================================== */
const SB = [296, 830, 1610, 2030];   // emprise du terrain du désert (à l'ouest de x = 300, c'est le relief du Grand Nord qui dessine le dégel)
function buildTerrain7(g) {
  const [x0, x1, z0, z1] = SB, W = x1 - x0, D = z1 - z0, geo = new THREE.PlaneGeometry(W, D, Math.round(W / 2.6), Math.round(D / 2.6)); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const lx = p.getX(i), lz = p.getZ(i), h = sableH(lx, lz); p.setY(i, h); sableColor(lx, lz, h, c); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  geo.setAttribute('sand', sandAttr(geo, (lx, lz) => 1));
  const m = new THREE.Mesh(geo, sandGroundMat(W, D)); m.receiveShadow = true; g.add(m);
}
/** hauteur exacte du terrain dessiné du désert (triangles de la grille de buildTerrain7), pour coller les traces de pas au sable */
export function sableTerrainY(lx, lz) {
  const [x0, x1, z0, z1] = SB, sx = Math.round((x1 - x0) / 2.6), sz = Math.round((z1 - z0) / 2.6), cw = (x1 - x0) / sx, cd = (z1 - z0) / sz;
  const fx = (lx - x0) / cw, fz = (lz - z0) / cd, ix = Math.floor(fx), iz = Math.floor(fz), u = fx - ix, v = fz - iz;
  const H = (i, j) => sableH(x0 + i * cw, z0 + j * cd);
  if (u + v <= 1) { const ha = H(ix, iz); return ha + (H(ix + 1, iz) - ha) * u + (H(ix, iz + 1) - ha) * v; }
  const hc = H(ix + 1, iz + 1); return hc + (H(ix, iz + 1) - hc) * (1 - u) + (H(ix + 1, iz) - hc) * (1 - v);
}
/* ---------- le sol de sable : « Beach Sand Substance » (krys1997) et « Sand Dunes » (Helindu), CC-BY-4.0 ----------
   attribut « sand » par sommet : x = part de sable texturé, y = part du sable tacheté des dunes (creux, route, sables mouvants) */
export function sandWeights(lx, lz, h, out = [0, 0]) {
  const n = fbm(lx * 0.04, lz * 0.04, 2), n2 = fbm(lx * 0.13 + 5, lz * 0.13, 2), d = sableWD(lx, lz);
  let sw = smooth(185, 255, lx), dm = clamp((1 - dunesRidge(lx, lz)) * 0.75 + (n - 0.5) * 0.9 + fbm(lx * 0.011 + 7, lz * 0.011, 2) * 0.5 - 0.3, 0, 1);
  if (d > 6) sw *= 1 - smooth(6, 40, d) * (0.35 + 0.35 * n2) * 0.8;                       // la roche des mesas reprend le dessus
  const pd = lineD(lx, lz, R7); if (pd < 4.5) dm = Math.max(dm, smooth(4.5, 2, pd) * 0.85);  // la route : sable piétiné
  if (rectD(lx, lz, CITY7) <= 0) { for (const s of STREETS7) if (lineD(lx, lz, s) < 3.6) sw *= 0.3; if (Math.hypot(lx - PLAZA7[0], lz - PLAZA7[1]) < PLAZA7[2]) sw *= 0.25; }
  if (rectD(lx, lz, SPACE) <= 0) sw *= 0.12;
  for (const [x, z, r] of QS) { const q = 1 - Math.hypot(lx - x, lz - z) / (r + 1.2); if (q > 0) { dm = Math.max(dm, smooth(0, 0.35, q)); sw *= 1 - smooth(0, 0.35, q) * 0.35; } }
  if (A) for (const q of A.REGION.patches) if (q.sand) { const k = 1 - Math.hypot(lx - q.lx, lz - q.lz) / (q.r + 1.5); if (k > 0) sw *= 1 - smooth(0, 0.3, k) * 0.55; }
  { const q = Math.hypot(lx - OASIS.x, lz - OASIS.z); if (q < OASIS.r + 5) sw *= 1 - smooth(OASIS.r + 5, OASIS.r, q) * 0.7; }
  if (h < 1.6) dm *= smooth(0.3, 1.6, h);                                                   // la côte : sable de plage fin
  if (h < -0.5) sw *= 1 - smooth(-0.5, -8, h);
  out[0] = sw; out[1] = dm; return out;
}
/** attribut « sand » d'un relief (k : part du désert à cet endroit) */
export function sandAttr(geo, k) {
  const p = geo.attributes.position, a = new Float32Array(p.count * 2), w = [0, 0];
  for (let i = 0; i < p.count; i++) { const lx = p.getX(i), lz = p.getZ(i), kk = k(lx, lz); if (kk <= 0) continue; sandWeights(lx, lz, p.getY(i), w); a[i * 2] = w[0] * kk; a[i * 2 + 1] = w[1]; }
  return new THREE.BufferAttribute(a, 2);
}
let SANDU = null;
const sandTex = (u, srgb = true) => { const t = new THREE.TextureLoader().load(u); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
/** greffe le sable dans un matériau de sol (à appeler dans onBeforeCompile ; le relief doit porter l'attribut « sand ») */
export function sandPatch(sh) {
  SANDU = SANDU || { tPlage: { value: sandTex('assets/sable/plage.jpg') }, tDunes: { value: sandTex('assets/sable/dunes.jpg') }, uSandGain: { value: 0.9 } };
  Object.assign(sh.uniforms, SANDU);
  sh.vertexShader = 'attribute vec2 sand;\nvarying vec2 vSand;\nvarying vec2 vSxz;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vSand = sand; vSxz = (modelMatrix * vec4(transformed, 1.0)).xz;');
  sh.fragmentShader = 'uniform sampler2D tPlage, tDunes;\nuniform float uSandGain;\nvarying vec2 vSand;\nvarying vec2 vSxz;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      if (vSand.x > 0.002) {
        const vec3 PM = vec3(0.521, 0.254, 0.069), DM = vec3(0.515, 0.305, 0.159);   // teinte moyenne (linéaire) de chaque texture
        const mat2 ROT = mat2(0.8, -0.6, 0.6, 0.8);
        vec2 q = vSxz;
        float w = texture2D(tDunes, q / 83.0 + 0.21).g / DM.g;                     // grandes nappes : quelle copie on voit (pas de carrelage)
        vec3 pl = mix(texture2D(tPlage, q / 6.0).rgb, texture2D(tPlage, ROT * q / 7.4 + 0.37).rgb, smoothstep(0.88, 1.12, w)) / PM;
        vec3 du = mix(texture2D(tDunes, q / 5.5).rgb, texture2D(tDunes, ROT * q / 6.8 + 0.53).rgb, smoothstep(0.9, 1.1, w)) / DM;
        float dm = clamp(vSand.y + (w - 1.0) * 0.6, 0.0, 1.0);
        vec3 det = mix(pl, du, smoothstep(0.25, 0.75, dm));
        det *= mix(vec3(1.0), texture2D(tDunes, q / 31.0 + 0.11).rgb / DM, 0.35);   // ondulations de couleur à moyenne échelle
        vec3 base = mix(diffuseColor.rgb, mix(PM, DM, dm) * 1.45, 0.82);             // le terrain garde ses ombres et ses teintes, rapprochées du sable des assets
        diffuseColor.rgb = mix(diffuseColor.rgb, base * det * uSandGain, clamp(vSand.x, 0.0, 1.0));
      }`);
}
function sandGroundMat(W, D) {
  const nm = sandTex('assets/sable/relief.jpg', false); nm.repeat.set(W / 6, D / 6);
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, normalMap: nm, normalScale: new THREE.Vector2(0.8, 0.8) });
  m.onBeforeCompile = sh => sandPatch(sh); m.customProgramCacheKey = () => 'solSable';
  return m;
}
/* ---------- les cactus : « Cactus pack (18 var, game ready, LOD, realistic) » (LOLIPOP) et « Cactus | Pack » (Erroratten), CC-BY-4.0 ----------
   chaque forme est posée au sol et ramenée à 1 de haut (assets/cactus/realiste et pack) ; on choisit la hauteur ici (le dresseur mesure 2,9) */
const CACTI = [
  // [pack, nom, poids, hauteur min, max, catégorie]   g : grand saguaro, m : moyen, p : petit, t : touffe de plusieurs cactus
  ['realiste', 'Single_cactus_big_1', 3, 6.5, 9, 'g'], ['realiste', 'Single_cactus_big_2', 3, 7, 10, 'g'], ['realiste', 'Single_cactus_big_3', 3, 6.5, 9, 'g'],
  ['realiste', 'Single_cactus_big_clean_1', 1.5, 5.5, 8, 'g'], ['realiste', 'Single_cactus_big_clean_2', 1.5, 6, 8.5, 'g'],
  ['realiste', 'Single_cactus_medium_1', 2.5, 4, 5.5, 'm'], ['realiste', 'Single_cactus_medium_2', 2.5, 4.2, 5.8, 'm'], ['realiste', 'Single_cactus_medium_3', 2, 3.2, 4.4, 'm'],
  ['realiste', 'Single_cactus_medium_clean_1', 1.2, 3.4, 4.6, 'm'], ['realiste', 'Single_cactus_medium_clean_2', 1.2, 3.8, 5, 'm'],
  ['realiste', 'Single_cactus_small_1', 2, 1.8, 2.6, 'p'], ['realiste', 'Single_cactus_small_2', 2, 2, 2.9, 'p'], ['realiste', 'Single_cactus_small_3', 2, 1.3, 1.9, 'p'],
  ['realiste', 'Single_cactus_small_clean_1', 1.5, 2, 2.8, 'p'], ['realiste', 'Single_cactus_small_clean_2', 1.5, 1.2, 1.7, 'p'],
  ['realiste', 'Big_pack', 1.2, 8, 10, 't'], ['realiste', 'Medium_pack', 1.5, 5, 6.5, 't'], ['realiste', 'Small_pack', 1.8, 2.6, 3.4, 't'],
  ['pack', 'cactus_1_cacturs_1_0', 2, 2.4, 3.2, 'p'], ['pack', 'cactus_2_cacturs_2_0', 2, 3.6, 4.6, 'm'], ['pack', 'cactus_3_cacturs_3_0', 2, 4, 5.2, 'm'],
  ['pack', 'cactus_4_cacturs_4_0', 2, 3.8, 5, 'm'], ['pack', 'cactus_5_cacturs_5_0', 2, 3.4, 4.4, 'm'], ['pack', 'cactus_6_cacturs_6_0', 2, 4, 5.2, 'm'],
  ['pack', 'cactus_7_cacturs_7_0', 2, 5.5, 7, 'g'], ['pack', 'cactus_8_cacturs_8_0', 2, 5.5, 7.2, 'g'], ['pack', 'cactus_9_cacturs_9_0', 2, 5.5, 7.2, 'g'],
];
const cactusTex = (u, srgb = true) => { const t = new THREE.TextureLoader().load(u); t.flipY = false; t.anisotropy = 4; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
/** places : matrices des emplacements (l'échelle d'origine dit si c'est un grand ou un petit) ; chaque forme devient une InstancedMesh */
function buildCacti(g, places) {
  const R = mulberry32(808), pos = V3(), q = new THREE.Quaternion(), sc = V3(), byV = CACTI.map(() => []);
  const pick = cats => { const L = CACTI.map((c, i) => cats.includes(c[5]) ? i : -1).filter(i => i >= 0); let t = R() * L.reduce((a, i) => a + CACTI[i][2], 0); for (const i of L) { t -= CACTI[i][2]; if (t <= 0) return i; } return L[0]; };
  for (const m of places) {
    m.decompose(pos, q, sc); const s = sc.x, cats = s < 1.05 ? 'pmt' : s < 1.4 ? 'mgt' : 'gt';   // les emplacements « petits » (dans les dunes) gardent des cactus bas
    const v = pick(cats), [, , , h0, h1] = CACTI[v], H = h0 + R() * (h1 - h0);
    byV[v].push(new THREE.Matrix4().compose(V3(pos.x, pos.y + 0.05, pos.z), q, V3(H * (0.92 + R() * 0.16), H, H * (0.92 + R() * 0.16))));
    if (R() < 0.45) {   // un petit cactus au pied du grand : des bouquets plus naturels
      const a = R() * TAU, r = 1.6 + R() * 2.2, x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r, w = pick('p'), [, , , a0, a1] = CACTI[w], h = a0 + R() * (a1 - a0);
      q.setFromAxisAngle(V3(0, 1, 0), R() * TAU); byV[w].push(new THREE.Matrix4().compose(V3(x, sableH(x, z) - 0.15, z), q, V3(h, h, h)));
    }
  }
  for (const pack of ['realiste', 'pack']) cactusGeos(pack).then(geo => {
    CACTI.forEach(([p, name], i) => {
      if (p !== pack || !byV[i].length || !geo[name]) return;
      const im = new THREE.InstancedMesh(geo[name], cactusMat(p, name), byV[i].length); byV[i].forEach((m, j) => im.setMatrixAt(j, m));
      im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'cactus'; g.add(im); stylizeNow(im);
    });
  });
}
const CGEO = {}, CMAT = {};
/** les formes d'un pack (nom → géométrie de 1 de haut, posée en y = 0) */
const cactusGeos = pack => CGEO[pack] = CGEO[pack] || new Promise(res => new GLTFLoader().load('assets/cactus/' + pack + '/scene.gltf', gl => { const geo = {}; gl.scene.traverse(o => { if (o.isMesh) geo[o.name] = o.geometry; }); res(geo); }, undefined, () => res({})));
function cactusMat(pack, name) {
  const k = pack === 'pack' ? 'c' + name.match(/cacturs_(\d)/)[1] : 'realiste'; if (CMAT[k]) return CMAT[k];
  const dir = 'assets/cactus/' + pack + '/', isP = pack === 'pack';
  return CMAT[k] = new THREE.MeshStandardMaterial({ map: cactusTex(dir + (isP ? k + '.jpg' : 'couleur.jpg')), normalMap: cactusTex(dir + (isP ? 'n' + k.slice(1) + '.jpg' : 'relief.jpg'), false), roughness: 0.78 });
}
/* les cactus en pot des intérieurs (meubles KayKit) : on garde le pot et la terre, la plante devient un cactus des nouveaux packs
   [pack, forme, hauteur, niveau de la terre] (unités du meuble) */
const POTS = { cactus_medium_A: ['realiste', 'Single_cactus_small_2', 0.55, 0.33], cactus_medium_B: ['pack', 'cactus_1_cacturs_1_0', 0.42, 0.33], cactus_small_A: ['pack', 'cactus_1_cacturs_1_0', 0.27, 0.27], cactus_small_B: ['realiste', 'Small_pack', 0.32, 0.27] };
export async function pottedCactus(root, name) {
  const P = POTS[name]; if (!P) return root;
  root.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.uv) return;
    const src = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry, uv = src.attributes.uv, keep = [];
    for (let t = 0; t < uv.count; t += 3) { let plant = false; for (let k = 0; k < 3; k++) if (uv.getX(t + k) >= 0.7 && uv.getY(t + k) >= 0.5) plant = true; if (!plant) keep.push(t); }   // la plante d'origine occupe ce coin de la texture
    const geo = new THREE.BufferGeometry();
    for (const key in src.attributes) { const a = src.attributes[key], n = a.itemSize, arr = new a.array.constructor(keep.length * 3 * n); keep.forEach((t, j) => arr.set(a.array.subarray(t * n, (t + 3) * n), j * 3 * n)); geo.setAttribute(key, new THREE.BufferAttribute(arr, n, a.normalized)); }
    o.geometry = geo;
  });
  const geos = await cactusGeos(P[0]); if (!geos[P[1]]) return root;
  const c = new THREE.Mesh(geos[P[1]], cactusMat(P[0], P[1])); c.scale.setScalar(P[2]); c.position.y = P[3] - 0.02; c.rotation.y = 0.7; c.castShadow = c.receiveShadow = true; root.add(c);
  return root;
}
/** cactus, palmiers, rochers rouges, buissons secs, os blanchis (instances) */
function buildFlora7(g) {
  const R = mulberry32(707), q = new THREE.Quaternion(), up = V3(0, 1, 0), cacti = [], palmsT = [], palmsL = [], rocks = [], shrubs = [], bones = [];
  const free = (x, z, m = 4) => rectD(x, z, CITY7) > m && rectD(x, z, SPACE) > m && lineD(x, z, R7) > m + 3 && !QS.some(([a, b, r]) => Math.hypot(x - a, z - b) < r + 2) && Math.hypot(x - RUINS.x, z - RUINS.z) > 30 && !(A.REGION.patches.some(p => p.sand && Math.hypot(x - p.lx, z - p.lz) < p.r + 2));
  const add = (list, x, z, s, rot = R() * TAU, ys = 1) => { const y = sableH(x, z); q.setFromAxisAngle(up, rot); list.push(new THREE.Matrix4().compose(V3(x, y - 0.2, z), q, V3(s, s * ys, s))); };
  for (let lx = 120; lx < SB[1]; lx += 8) for (let lz = SB[2] + 4; lz < SB[3]; lz += 8) {
    const x = lx + (R() - 0.5) * 7, z = lz + (R() - 0.5) * 7, d = sableWD(x, z), h = sableH(x, z); if (h < 1.5) continue;
    const sand = smooth(190, 250, x);
    if (d < 1.5) { if (!free(x, z)) continue; if (rectD(x, z, DUNES) <= 0 && R() < 0.05 * sand) { add(cacti, x, z, 0.8 + R() * 0.6); colL(x, z, 0.8); } else if (R() < 0.04) add(shrubs, x, z, 0.7 + R() * 0.6); continue; }
    if (d < 26 && R() < 0.07 * sand) { add(cacti, x, z, 0.9 + R() * 0.9); if (d < 3) colL(x, z, 0.9); }
    else if (d < 40 && R() < 0.06) add(rocks, x, z, 1 + R() * 2.4, R() * TAU, 0.7);
    else if (R() < 0.05) add(shrubs, x, z, 0.8 + R() * 0.8);
  }
  // os blanchis le long de la route (ambiance « désert »)
  for (const [x, z] of [[226, 1842], [292, 1856], [348, 1784], [418, 1806], [262, 1804]]) add(bones, x, z, 1, R() * TAU);
  // palmiers autour de l'oasis et dans la ville
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + R() * 0.3, r = OASIS.r + 3 + R() * 3, x = OASIS.x + Math.cos(a) * r, z = OASIS.z + Math.sin(a) * r; add(palmsT, x, z, 0.9 + R() * 0.35); colL(x, z, 0.6); }
  for (const [x, z] of [[440, 1838], [440, 1806], [506, 1806], [538, 1838], [506, 1838], [538, 1806], [604, 1838], [604, 1806], [456, 1904], [588, 1904], [452, 1742], [592, 1740]]) { add(palmsT, x, z, 0.85 + R() * 0.3); colL(x, z, 0.6); }
  palmsL.push(...palmsT);
  // les gabarits
  const trunkParts = []; for (let k = 0; k < 7; k++) trunkParts.push(new THREE.CylinderGeometry(0.32 - k * 0.02, 0.4 - k * 0.02, 1.3, 8).translate(k * k * 0.035, 0.65 + k * 1.2, 0)); const trunkG = mergeGeometries(trunkParts);
  const frondParts = []; for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; frondParts.push(new THREE.ConeGeometry(0.55, 4.4, 4).scale(1, 1, 0.18).translate(0, 2.2, 0).rotateZ(-1.95).rotateY(a).translate(1.7, 8.6, 0)); } frondParts.push(new THREE.SphereGeometry(0.55, 8, 6).translate(1.7, 8.5, 0)); const frondG = mergeGeometries(frondParts);
  const shrubG = new THREE.IcosahedronGeometry(0.8, 0).scale(1, 0.55, 1).translate(0, 0.35, 0);
  const boneG = mergeGeometries([new THREE.CylinderGeometry(0.09, 0.09, 1.6, 6).rotateZ(Math.PI / 2).translate(0, 0.12, 0), new THREE.SphereGeometry(0.16, 6, 5).translate(0.8, 0.12, 0.08), new THREE.SphereGeometry(0.16, 6, 5).translate(-0.8, 0.12, -0.08), new THREE.SphereGeometry(0.42, 8, 6).scale(1, 0.8, 1.2).translate(1.6, 0.3, 0.6), new THREE.CylinderGeometry(0.08, 0.08, 1.2, 6).rotateZ(Math.PI / 2).rotateY(0.7).translate(0.2, 0.1, 1)]);
  const inst = (geo, mat, list, shadow = true) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); };
  buildCacti(g, cacti); inst(trunkG, M('#8a6440', { flatShading: true }), palmsT); inst(frondG, M('#4c9a3a', { flatShading: true, side: THREE.DoubleSide }), palmsL);
  inst(new THREE.DodecahedronGeometry(1, 0), M('#b0704a', { flatShading: true }), rocks); inst(shrubG, M('#9a8a4a', { flatShading: true }), shrubs, false); inst(boneG, M('#f2ead8', { roughness: 0.6 }), bones, false);
  // grandes mesas rouges à l'horizon (falaises en couches)
  const layers = [M('#b8643c', { flatShading: true }), M('#c97a4a', { flatShading: true }), M('#a85634', { flatShading: true })];
  for (const [x, z, r, hh] of [[260, 1700, 22, 26], [380, 1690, 28, 30], [470, 1680, 18, 22], [300, 1930, 26, 28], [420, 1950, 30, 34], [640, 1960, 24, 30], [760, 1720, 26, 30], [190, 1900, 20, 30], [770, 1880, 20, 24]]) {
    const y = sableH(x, z) - 2; for (let k = 0; k < 3; k++) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * (0.92 - k * 0.1), r * (1.05 - k * 0.1), hh / 3 + 0.4, 9), layers[k]); m.position.set(x, y + hh / 6 + k * hh / 3, z); m.rotation.y = x * 0.1 + k; m.castShadow = m.receiveShadow = true; g.add(m); }
  }
}

/* =====================================================================
   LE DÉGEL (la fin de la zone de glace) et la tente du nomade
   ===================================================================== */
function buildThaw(g, group) {
  const R = mulberry32(77), iceM = new THREE.MeshStandardMaterial({ color: '#cfeeff', roughness: 0.1, metalness: 0.15, transparent: true, opacity: 0.85, emissive: '#3a8ab8', emissiveIntensity: 0.25 });
  const puddleM = new THREE.MeshStandardMaterial({ color: '#8fc4dc', roughness: 0.05, metalness: 0.4, transparent: true, opacity: 0.8 });
  // blocs de glace qui fondent et flaques, le long de la descente
  for (const [x, z, s] of [[108, 1818, 1.4], [122, 1795, 1.1], [138, 1812, 1.6], [150, 1786, 1.0], [164, 1806, 0.9], [118, 1824, 0.8], [176, 1782, 0.7]]) {
    const y = sableH(x, z); const b = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), iceM); b.position.set(x, y + s * 0.35, z); b.scale.y = 0.6; b.rotation.set(R(), R() * 3, R()); g.add(b); if (lineD(x, z, R7) > 3) colL(x, z, s * 0.9);
    const pd = new THREE.Mesh(new THREE.CircleGeometry(s * 2.1, 18).rotateX(-Math.PI / 2), puddleM); pd.position.set(x + 0.8, y + 0.06, z + 0.6); pd.userData.noFloor = true; g.add(pd);
    // les gouttes qui tombent du bloc
    const drop = glow(g, x, y + s * 0.6, z, '#bfe8ff', 0.35, 0.9); const ph = R() * 3; S7.fx.push((dt, t) => { const k = ((t * 0.9 + ph) % 1); drop.position.y = y + s * 0.6 - k * s * 0.6; drop.material.opacity = 0.9 * (1 - k); });
  }
  // la vapeur du dégel (le soleil chauffe déjà fort)
  for (let i = 0; i < 8; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#f4efe6', transparent: true, opacity: 0, depthWrite: false })); s.userData.noToon = true; g.add(s); const x0 = 110 + i * 9, ph = i / 8; S7.fx.push((dt, t) => { const k = (t * 0.08 + ph) % 1; s.position.set(x0 + Math.sin(t + i) * 2, sableH(x0, 1806) + k * 6, 1806 + Math.cos(i) * 4); s.scale.setScalar(2 + k * 5); s.material.opacity = Math.sin(k * Math.PI) * 0.25; }); }
  // panneaux
  A.signpost(group, 78, 1818, ['Route 7', 'Vers Sables-d\'Or · désert !'], -Math.PI / 2);
  A.ADV.signs[A.ADV.signs.length - 1].lines = ['{b}Route 7{/b} — vers Sables-d\'Or (7e Arène).', 'La neige fond, puis c\'est le désert : dunes brûlantes, ruines ensablées… et {b}sables mouvants{/b}. Ne restez jamais au centre d\'un tourbillon de sable !'];
  A.signpost(group, 210, 1810, ['Mer de dunes', 'Sables mouvants !'], -Math.PI / 2);
  A.ADV.signs[A.ADV.signs.length - 1].lines = ['{b}Mer de dunes{/b} — attention, {b}sables mouvants{/b} !', 'Le sable plus sombre tourbillonne : il ralentit et aspire vers son centre. Si vous sentez qu\'il vous tire, sortez-en tout de suite par le côté.'];
  A.signpost(group, 300, 1782, ['Ruines ensablées', 'Ne rien emporter'], 0);
  // la tente du nomade : toile rayée, tapis, théière, chameau de bois… et un feu de camp
  { const [x, z] = TENT, y = sableH(x, z), t = new THREE.Group(); t.position.set(x, y, z); t.rotation.y = 0.4; g.add(t);
    const cloth = new THREE.MeshStandardMaterial({ map: canvasTex(128, 64, (c, W, H) => { for (let i = 0; i < 8; i++) { c.fillStyle = ['#c0392b', '#f2e6c8', '#2a5a8a', '#f2e6c8'][i % 4]; c.fillRect(i * 16, 0, 16, H); } }), side: THREE.DoubleSide, roughness: 0.9 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(7, 4.2), cloth); p.position.set(0, 1.75, s * 1.3); p.rotation.x = s * 0.62; t.add(p); }
    for (const sx of [-3.3, 3.3]) cyl(t, 0.08, 0.08, 3.6, M('#5a3a22'), sx, 1.8, 0, 6);
    const rug = new THREE.Mesh(new THREE.PlaneGeometry(4, 3).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex(64, 48, (c, W, H) => { c.fillStyle = '#8a1f2a'; c.fillRect(0, 0, W, H); c.strokeStyle = '#e0a830'; c.lineWidth = 3; c.strokeRect(4, 4, W - 8, H - 8); c.fillStyle = '#e0a830'; for (let i = 0; i < 4; i++) c.fillRect(12 + i * 12, 20, 6, 6); }) })); rug.position.set(0, 0.04, 3.2); rug.userData.noFloor = true; t.add(rug);
    cyl(t, 0.3, 0.35, 0.5, M('#c9a04a', { metalness: 0.7, roughness: 0.3 }), 0.8, 0.28, 3.2, 12);
    const fire = new THREE.Group(); fire.position.set(-1.4, 0, 4.6); t.add(fire); for (let k = 0; k < 6; k++) { const l = bx(fire, 0.2, 0.2, 1.2, M('#4a2a14'), 0, 0.1, 0); l.rotation.y = k / 6 * Math.PI; }
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.1, 8), new THREE.MeshStandardMaterial({ color: '#ffb040', emissive: '#ff6a10', emissiveIntensity: 2.4 })); fl.position.y = 0.6; fl.userData.noToon = true; fire.add(fl); const fg = glow(fire, 0, 0.8, 0, '#ffa040', 3, 0.7);
    S7.fx.push((dt, tt) => { fl.scale.set(1 + Math.sin(tt * 9) * 0.1, 1 + Math.sin(tt * 13) * 0.18, 1); fg.material.opacity = 0.55 + Math.sin(tt * 7) * 0.15; });
    A.solid(x, z, 7.4, 3.6);
  }
}

/* =====================================================================
   LES SABLES MOUVANTS (tourbillons qui épousent le relief)
   ===================================================================== */
function buildQuicksand(g) {
  const swirl = canvasTex(256, 256, (c, W, H) => {
    const gr = c.createRadialGradient(W / 2, H / 2, 4, W / 2, H / 2, W / 2); gr.addColorStop(0, '#6a4420'); gr.addColorStop(0.5, '#a8743a'); gr.addColorStop(1, 'rgba(216,176,112,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,230,180,.35)'; c.lineWidth = 3; for (let k = 0; k < 5; k++) { c.beginPath(); for (let i = 0; i < 160; i++) { const a = i / 160 * TAU * 2.2 + k / 5 * TAU, r = 6 + i * 0.75; const x = W / 2 + Math.cos(a) * r, y = H / 2 + Math.sin(a) * r; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  }, true);
  swirl.center.set(0.5, 0.5);
  const mat = new THREE.MeshStandardMaterial({ map: swirl, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  for (const [x, z, r] of QS) {
    const geo = new THREE.RingGeometry(0.05, r + 1.2, 40, 10).rotateX(-Math.PI / 2), p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) { const wx = x + p.getX(i), wz = z + p.getZ(i); p.setX(i, wx); p.setY(i, sableH(wx, wz) + 0.12); p.setZ(i, wz); }
    geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.userData.noFloor = true; m.receiveShadow = true; g.add(m);
    // de petits crânes et un panneau d'avertissement au bord
    const a = Math.atan2(1820 - z, 300 - x), sx = x + Math.cos(a) * (r + 2.2), sz = z + Math.sin(a) * (r + 2.2), sy = sableH(sx, sz);
    const sg = new THREE.Group(); sg.position.set(sx, sy, sz); sg.rotation.y = -a + Math.PI / 2; g.add(sg); bx(sg, 0.16, 1.8, 0.16, M('#6b4a2e'), 0, 0.9, 0);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), new THREE.MeshStandardMaterial({ map: canvasTex(128, 110, (c, W, H) => { c.fillStyle = '#ffd23a'; c.beginPath(); c.moveTo(W / 2, 6); c.lineTo(W - 6, H - 6); c.lineTo(6, H - 6); c.closePath(); c.fill(); c.strokeStyle = '#1a1a1a'; c.lineWidth = 7; c.stroke(); c.fillStyle = '#1a1a1a'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.fillText('!', W / 2, H - 22); }), transparent: true, side: THREE.DoubleSide })); pl.position.y = 1.9; sg.add(pl);
  }
  S7.fx.push((dt, t) => { swirl.rotation = -t * 0.35; });
}

/* =====================================================================
   LES RUINES ENSABLÉES (colonnes, arche, gardien de pierre, fresques)
   ===================================================================== */
function buildRuins(g) {
  const R = mulberry32(919), stone = M('#d2b48a', { roughness: 0.95 }), stone2 = M('#bf9c70', { roughness: 0.95 }), dark = M('#8a6a48');
  const { x: rx, z: rz } = RUINS;
  // deux rangées de colonnes, beaucoup brisées
  for (let k = 0; k < 7; k++) for (const s of [-1, 1]) {
    const x = rx - 18 + k * 6, z = rz + s * 7, y = sableH(x, z), hh = R() < 0.4 ? 7 + R() * 2 : 1.5 + R() * 4;
    for (let i = 0; i < Math.ceil(hh / 1.6); i++) cyl(g, 0.95, 1.0, Math.min(1.6, hh - i * 1.6), i % 2 ? stone : stone2, x, y + i * 1.6 + Math.min(0.8, (hh - i * 1.6) / 2), z, 10);
    if (hh > 6) bx(g, 2.4, 0.6, 2.4, stone, x, y + hh + 0.3, z);
    colL(x, z, 1.1);
  }
  // une colonne tombée en travers, à moitié enfouie
  { const x = rx + 6, z = rz + 1, y = sableH(x, z); const c = cyl(g, 0.95, 0.95, 9, stone2, x, y + 0.4, z, 10); c.rotation.set(0, 0.5, Math.PI / 2); boxL(x - 4.5, x + 4.5, z - 1.2, z + 1.2); }
  // l'arche, enfouie jusqu'aux genoux
  { const x = rx + 22, z = rz + 4, y = sableH(x, z) - 1.2; for (const s of [-1, 1]) { bx(g, 2, 8, 2, stone, x, y + 4, z + s * 4); colL(x, z + s * 4, 1.5); } bx(g, 2.4, 1.6, 10.4, stone2, x, y + 8.6, z); const k = bx(g, 2.6, 1.0, 2.6, dark, x, y + 9.8, z); k.rotation.y = 0.785; }
  // le gardien des sables : une grande tête de pierre (fauve coiffé), le regard tourné vers la route
  { const x = rx - 26, z = rz + 2, y = sableH(x, z) - 0.6, h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = 0.9; g.add(h);
    bx(h, 5, 1.2, 5, stone2, 0, 0.6, 0); const hd = bx(h, 3.4, 3.6, 3.4, stone, 0, 3, 0);
    for (const s of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.8, 4), stone); ear.position.set(s * 1.2, 5.4, -0.2); h.add(ear); const flap = bx(h, 0.5, 3.6, 2.6, stone2, s * 2, 2.4, -0.3); flap.rotation.z = s * 0.15; }
    const snout = bx(h, 1.6, 1.3, 1.4, stone, 0, 2.2, 1.9); const eyeM = new THREE.MeshStandardMaterial({ color: '#3a2a1a', emissive: '#a070ff', emissiveIntensity: 0 }); for (const s of [-1, 1]) { const e = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.1), eyeM); e.position.set(s * 0.75, 3.6, 1.72); h.add(e); }
    S7.guardEye = eyeM; colL(x, z, 3.2); }
  // fresques gravées (des Pokémon stylisés, des soleils, des flammes spectrales)
  const fresco = canvasTex(512, 256, (c, W, H) => {
    c.fillStyle = '#cfae80'; c.fillRect(0, 0, W, H); c.strokeStyle = '#7a5a3a'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, H - 16);
    c.fillStyle = '#6a4a2a'; c.strokeStyle = '#6a4a2a'; c.lineWidth = 5;
    for (let i = 0; i < 6; i++) { const x = 50 + i * 82, y = 128; if (i % 3 === 0) { c.beginPath(); c.arc(x, y, 24, 0, TAU); c.stroke(); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; c.beginPath(); c.moveTo(x + Math.cos(a) * 30, y + Math.sin(a) * 30); c.lineTo(x + Math.cos(a) * 42, y + Math.sin(a) * 42); c.stroke(); } }
      else if (i % 3 === 1) { c.beginPath(); c.moveTo(x, y - 46); c.quadraticCurveTo(x + 30, y - 6, x + 14, y + 36); c.quadraticCurveTo(x, y + 20, x - 14, y + 36); c.quadraticCurveTo(x - 30, y - 6, x, y - 46); c.stroke(); c.fillRect(x - 8, y - 4, 5, 8); c.fillRect(x + 4, y - 4, 5, 8); }
      else { c.beginPath(); c.ellipse(x, y + 10, 26, 18, 0, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(x - 18, y - 4); c.lineTo(x - 26, y - 34); c.lineTo(x - 6, y - 10); c.moveTo(x + 18, y - 4); c.lineTo(x + 26, y - 34); c.lineTo(x + 6, y - 10); c.stroke(); } }
  });
  for (const [x, z, ry] of [[rx - 8, rz - 13, 0], [rx + 10, rz - 13, 0.1]]) { const y = sableH(x, z) - 0.8, w = bx(g, 8, 4.2, 0.9, stone2, x, y + 2.1, z, ry); const f = new THREE.Mesh(new THREE.PlaneGeometry(7.4, 3.6), new THREE.MeshStandardMaterial({ map: fresco, roughness: 0.95 })); f.position.set(0, 0, 0.46); w.add(f); boxL(x - 4, x + 4, z - 0.6, z + 0.6); }
  // des feux follets violets flottent la nuit entre les colonnes (ils annoncent l'Arène Spectre…)
  for (let i = 0; i < 9; i++) { const sp = glow(g, rx - 18 + R() * 36, sableH(rx, rz) + 2, rz - 8 + R() * 16, i % 3 ? '#b07aff' : '#7affd8', 1.6, 0); S7.wisps.push({ sp, x: sp.position.x, z: sp.position.z, ph: R() * TAU }); }
}

/* =====================================================================
   LES TROIS STÈLES DES RUINES : du braille gravé dans la pierre.
   En lire une réveille son gardien (Regice, Regirock ou Registeel) :
   un petit texte, la vidéo d'apparition, puis le combat (niveau 50).
   S'il s'enfuit ou si l'on refuse, on peut relire la stèle plus tard.
   ===================================================================== */
const BRAILLE = { A: [1], B: [1, 2], C: [1, 4], D: [1, 4, 5], E: [1, 5], G: [1, 2, 4, 5], H: [1, 2, 5], I: [2, 4], L: [1, 2, 3], O: [1, 3, 5], R: [1, 2, 3, 5] };
const REGIS = {
  378: { key: 'regice', word: 'GLACE', col: '#8fe4ff', at: [-15, -2], video: 'video/legendaire-regice.mp4',
    read: '« Dans le froid qui ne finit jamais dort le gardien de glace. Que celui qui lit ces mots le réveille. »',
    warn: 'Un vent glacé se lève et tourbillonne autour de vous… Le sable se couvre de givre. Attention, il apparaît !' },
  377: { key: 'regirock', word: 'ROCHE', col: '#e89a4a', at: [15, -3], video: 'video/legendaire-regirock.mp4',
    read: '« Sous le sable sommeille le gardien de pierre. Que celui qui lit ces mots le réveille. »',
    warn: 'Le sol se met à trembler… Des rochers roulent entre les colonnes ! Attention, il apparaît !' },
  379: { key: 'registeel', word: 'ACIER', col: '#c8d4e6', at: [1, -10.5], video: 'video/legendaire-registeel.mp4',
    read: '« Plus dur que la pierre, plus froid que la glace, veille le gardien d\'acier. Que celui qui lit ces mots le réveille. »',
    warn: 'Un grondement métallique résonne dans les ruines… L\'air vibre comme une cloche. Attention, il apparaît !' },
};
/** la face gravée d'une stèle : un cadre, le mot en braille, et les sept points du gardien */
function steleTex(word, col) {
  return canvasTex(256, 384, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#d8bc90'); gr.addColorStop(1, '#b8946a'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(90,60,30,${Math.random() * 0.12})`; c.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 4, 1 + Math.random() * 3); }
    c.strokeStyle = '#7a5634'; c.lineWidth = 7; c.strokeRect(14, 14, W - 28, H - 28); c.lineWidth = 2; c.strokeRect(26, 26, W - 52, H - 52);
    const dot = (x, y, r, fill) => { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fillStyle = fill; c.fill(); c.beginPath(); c.arc(x - r * 0.3, y - r * 0.3, r * 0.45, 0, TAU); c.fillStyle = 'rgba(255,240,210,.5)'; c.fill(); };
    // le mot, une cellule braille par lettre (points 1-2-3 à gauche, 4-5-6 à droite)
    const cw = 40, x0 = (W - word.length * cw) / 2 + 12;
    [...word].forEach((ch, k) => { for (const n of BRAILLE[ch] || []) { const cx = x0 + k * cw + (n > 3 ? 14 : 0), cy = 78 + ((n - 1) % 3) * 15; dot(cx, cy, 5, '#5e3e22'); } });
    c.fillStyle = '#7a5634'; c.fillRect(46, 140, W - 92, 4);
    // les sept points du gardien (en couleur), et deux lignes de braille décoratives
    const pts = [[0, -48], [-40, -16], [40, -16], [0, 0], [-40, 30], [40, 30], [0, 52]];
    for (const [dx, dy] of pts) { c.shadowColor = col; c.shadowBlur = 16; dot(W / 2 + dx, 248 + dy, 11, col); }
    c.shadowBlur = 0;
    for (let row = 0; row < 2; row++) for (let k = 0; k < 7; k++) for (let n = 1; n <= 6; n++) if ((k * 7 + n * 3 + row * 5) % 4 === 0) dot(44 + k * 26 + (n > 3 ? 9 : 0), 326 + row * 22 + ((n - 1) % 3) * 6 - 6, 2.6, '#6a4a2a');
  });
}
function buildRegis(g) {
  const { x: rx, z: rz } = RUINS, stone = M('#c9a77a', { roughness: 0.95 }), stone2 = M('#a8865c', { roughness: 0.95 });
  S7.regis = {};
  for (const [dex, I] of Object.entries(REGIS)) {
    const x = rx + I.at[0], z = rz + I.at[1], y = sableH(x, z) - 0.3, st = new THREE.Group();
    st.position.set(x, y, z); st.rotation.y = Math.atan2(rx - x, rz + 1 - z); g.add(st);   // la face gravée regarde le cœur des ruines
    bx(st, 3.4, 0.6, 1.6, stone2, 0, 0.3, 0); bx(st, 2.6, 3.8, 0.7, stone, 0, 2.5, 0);
    const cap = bx(st, 3.0, 0.5, 1.0, stone2, 0, 4.6, 0); cap.rotation.z = 0.04;
    const faceM = new THREE.MeshStandardMaterial({ map: steleTex(I.word, I.col), roughness: 0.9, emissive: I.col, emissiveIntensity: 0 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 3.45), faceM); face.position.set(0, 2.5, 0.36); st.add(face);
    const gl = glow(g, x, y + 2.8, z, I.col, 5.5, 0.25);
    colL(x, z, 1.4);
    // le gardien, invisible tant qu'on ne l'a pas réveillé
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(+dex, false), transparent: true, alphaTest: 0.08 })); sp.userData.noToon = true; sp.visible = false; g.add(sp);
    const aura = glow(g, x, y + 3, z, I.col, 9, 0); aura.visible = false;
    const fwd = V3(Math.sin(st.rotation.y), 0, Math.cos(st.rotation.y));
    const R = S7.regis[dex] = { dex: +dex, I, x, z, y, gl, faceM, sp, aura, fwd, busy: false };
    A.ADV.signs.push({ x: A.RX + x + fwd.x * 1.6, z: A.RZ + z + fwd.z * 1.6, prompt: 'Lire la stèle', act: () => regiStele(R) });
    S7.fx.push((dt, t) => {
      const f = A.F(), pris = f && f['regi_' + I.key];
      const pulse = pris ? 0 : 0.5 + 0.5 * Math.sin(t * 1.6 + R.dex);
      gl.material.opacity = pris ? 0.05 : 0.18 + pulse * 0.22; faceM.emissiveIntensity = pris ? 0 : 0.05 + pulse * 0.12;
      if (sp.visible) { const k = 3.6; sp.position.set(x + fwd.x * 4.2, y + k * 0.5 + 0.2 + Math.sin(t * 1.4) * 0.12, z + fwd.z * 4.2); sp.scale.set(k, k, 1); aura.position.copy(sp.position); aura.material.opacity = 0.45 + Math.sin(t * 2.3) * 0.12; }
    });
  }
}
async function regiStele(R) {
  const ADV = A.ADV, f = A.F(), I = R.I, name = (DEX[R.dex] || {}).name || I.key;
  if (R.busy || inBattle()) return;
  if (f['regi_' + I.key]) { ADV.lock = true; await A.say(null, `La stèle est silencieuse. Les points gravés ne brillent plus : ${name} voyage désormais avec toi.`); A.closeDialog(); ADV.lock = false; return; }
  R.busy = true; ADV.lock = true;
  await A.say(null, 'Des points en relief sont gravés dans la pierre… C\'est du {b}braille{/b}, une écriture très ancienne !');
  await A.say(null, `Tu passes les doigts sur les points : ${I.read}`);
  const go = await A.ask(null, 'Les sept points colorés se mettent à briller faiblement…', ['✋ Poser la main sur la stèle', 'Reculer doucement']);
  if (go !== 0) { A.closeDialog(); ADV.lock = false; R.busy = false; return; }
  Sound.sfx2 && Sound.sfx2('gong', 0.6);
  await A.say(null, I.warn); A.closeDialog();
  // la vidéo d'apparition, puis le gardien se tient devant sa stèle
  const back = await legCinema(I.video); R.sp.visible = R.aura.visible = true; back(); await wait(700);
  await A.say(null, `{b}${name}{/b} se dresse devant toi ! Ses sept yeux s'allument un à un…`);
  const i = await A.ask(null, `Que fais-tu face à ${name} ?`, [`⚔️ Affronter ${name} et tenter de le capturer`, 'Le laisser se rendormir']);
  A.closeDialog();
  if (i !== 0) { R.sp.visible = R.aura.visible = false; ADV.lock = false; R.busy = false; A.X().toast(`${name} se fige… et retourne dans la pierre. La stèle t'attendra.`, 3200); return; }
  // le combat : Pokémon sauvage légendaire, niveau 50, difficile à capturer
  const pos = V3(A.RX + R.x + R.fwd.x * 4.2, R.y + 0.3, A.RZ + R.z + R.fwd.z * 4.2), spec = { dex: R.dex, name, types: DEX[R.dex].types, size: 'l', rarity: 'legend', w: 1, lv: [50, 50] };
  const w = makeWild(A.REGION, spec, pos, true); w.hard = 0.3; w.noWander = true; w.temper = 'calm'; w.legendBoss = true;
  const reveal = await legCinema(null); R.sp.visible = R.aura.visible = false;
  ADV.lock = false; startBattle(w); setTimeout(reveal, 250);
  await wait(400); while (inBattle()) await wait(250);
  await wait(300);
  if (!w.gone) captureDone(w);
  ADV.lock = true;
  if (w.caught) { f['regi_' + I.key] = true; A.X().saveGame(); await A.say(null, `Les points de la stèle s'éteignent doucement… ${name} a choisi de te suivre !`); }
  else await A.say(null, `${name} recule vers sa stèle et se fond dans la pierre… Il t'attendra : relis la stèle quand tu seras prêt.`);
  A.closeDialog(); ADV.lock = false; R.busy = false;
}

/* =====================================================================
   SABLES-D'OR : la porte, l'oasis, les maisons de terre, le marché, l'arène
   ===================================================================== */
/** une maison de terre crue : murs ocre arrondis, toit-terrasse crénelé, poutres qui dépassent, auvent de toile */
function adobe(g, x, z, ry, o = {}) {
  const w = o.w || 10, d = o.d || 8, hh = o.h || 5, y = sableH(x, z), c = new THREE.Group(); c.position.set(x, y - 0.1, z); c.rotation.y = ry; g.add(c);
  const wall = M(o.col || '#e2b98a', { roughness: 0.97 }), trim = M(o.trim || '#c48a54'), wood = M('#6e4426'), dark = M('#2a1d16');
  bx(c, w + 0.6, 0.6, d + 0.6, trim, 0, 0.3, 0); bx(c, w, hh, d, wall, 0, hh / 2 + 0.3, 0);
  bx(c, w + 0.3, 0.45, d + 0.3, trim, 0, hh + 0.5, 0);
  for (let i = 0; i < Math.floor(w / 1.7); i++) for (const s of [-1, 1]) bx(c, 0.85, 0.6, 0.45, wall, -w / 2 + 0.85 + i * 1.7, hh + 1.0, s * (d / 2 - 0.22));
  for (let i = 0; i < 5; i++) { const b = cyl(c, 0.13, 0.13, 1.3, wood, -w / 2 + 1 + i * (w - 2) / 4, hh - 0.4, d / 2 + 0.5, 6); b.rotation.x = Math.PI / 2; }
  // la porte en arc et les fenêtres
  bx(c, 1.8, 2.6, 0.14, M('#5a3420'), 0, 1.6, d / 2 + 0.07); const arch = new THREE.Mesh(new THREE.CircleGeometry(0.9, 16, 0, Math.PI), M('#5a3420')); arch.position.set(0, 2.9, d / 2 + 0.08); c.add(arch);
  const winM = new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffa850', emissiveIntensity: 0.0 }); S7.wins = S7.wins || []; S7.wins.push(winM);
  for (const fx of [-w / 3.2, w / 3.2]) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.3), winM); wn.position.set(fx, 2.8, d / 2 + 0.03); c.add(wn); bx(c, 1.5, 0.18, 0.3, wood, fx, 2.05, d / 2 + 0.12); }
  for (const s of [-1, 1]) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1, 1.2), winM); wn.position.set(s * (w / 2 + 0.03), 2.8, 0); wn.rotation.y = s * Math.PI / 2; c.add(wn); }
  // auvent rayé et jarres
  if (o.awning) { const aw = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 1.8), new THREE.MeshStandardMaterial({ map: canvasTex(64, 32, (cc, W, H) => { for (let i = 0; i < 6; i++) { cc.fillStyle = i % 2 ? '#f2e6c8' : o.awning; cc.fillRect(i * 11, 0, 11, H); } }), side: THREE.DoubleSide })); aw.position.set(w / 2 - 2, 3.4, d / 2 + 0.85); aw.rotation.x = -1.0; c.add(aw); for (const s of [-1, 1]) cyl(c, 0.05, 0.05, 2.4, wood, w / 2 - 2 + s * 1.5, 2.4, d / 2 + 1.6, 6); }
  for (const s of [-1, 1]) { const j = new THREE.Mesh(new THREE.SphereGeometry(0.45, 10, 8), M(s > 0 ? '#b8643c' : '#c9844a')); j.scale.y = 1.2; j.position.set(s * (w / 2 - 0.6), 0.85, d / 2 + 0.7); c.add(j); }
  if (o.dome) { const dm = new THREE.Mesh(new THREE.SphereGeometry(Math.min(w, d) * 0.3, 16, 10, 0, TAU, 0, Math.PI / 2), M(o.dome)); dm.position.set(0, hh + 0.7, 0); c.add(dm); }
  const rot = Math.abs(Math.sin(ry)) > 0.5; A.solid(x, z, (rot ? d : w) + 1, (rot ? w : d) + 1);
  return c;
}
/** une lanterne de rue en laiton */
function lantern7(g, x, z) { const y = sableH(x, z); cyl(g, 0.11, 0.15, 4.4, M('#6a4a2a', { metalness: 0.4 }), x, y + 2.2, z, 8); const gl = new THREE.Mesh(new THREE.OctahedronGeometry(0.5, 0), new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb050', emissiveIntensity: 1.5 })); gl.scale.y = 1.4; gl.position.set(x, y + 4.8, z); gl.userData.noToon = true; g.add(gl); cyl(g, 0.0, 0.55, 0.6, M('#c9a04a', { metalness: 0.7, roughness: 0.3 }), x, y + 5.6, z, 8); glow(g, x, y + 4.8, z, '#ffbe6a', 4, 0.8); colL(x, z, 0.35); A.ADV.lamps.push(V3(A.RX + x, y + 4.7, A.RZ + z)); }

function buildCity7(group, g) {
  const sand = M('#e0b884', { roughness: 0.95 }), sand2 = M('#cfa06a', { roughness: 0.95 }), gold = M('#e0a830', { metalness: 0.7, roughness: 0.3 });
  // la porte de la ville (deux pylônes de terre et un linteau), face à l'ouest
  { const x = 434, z = 1822, y = sableH(x, z); for (const s of [-1, 1]) { bx(g, 3, 10, 3.4, sand2, x, y + 5, z + s * 7.5); bx(g, 3.6, 0.8, 4, sand, x, y + 10.2, z + s * 7.5); const fl = glow(g, x - 1.8, y + 7, z + s * 7.5, '#ffb050', 3, 0.8); S7.fx.push((dt, t) => { fl.material.opacity = 0.65 + Math.sin(t * 6 + s) * 0.12; }); colL(x, z + s * 7.5, 2.2); }
    bx(g, 2.6, 1.8, 18.6, sand, x, y + 11.4, z); const sg = fancySign(['SABLES-D\'OR', 'L\'oasis aux mirages'], 'arene', 10); sg.position.set(x - 1.4, y + 13.6, z); sg.rotation.y = -Math.PI / 2; g.add(sg); }
  // l'oasis : un bassin d'eau claire, des roseaux, des rochers plats
  { const { x, z, r } = OASIS, y = sableH(x, z), wy = BASE7(x) - 1.1;
    const water = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3fb0c8', emissive: '#1a6a8a', emissiveIntensity: 0.3, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.88 })); water.position.set(x, wy, z); water.userData.noFloor = true; g.add(water); S7.oasis = water;
    const R = mulberry32(5); for (let i = 0; i < 26; i++) { const a = R() * TAU, rr = r - 0.6 + R() * 1.5; const reed = cyl(g, 0.04, 0.06, 1.4 + R(), M('#6a8a3a'), x + Math.cos(a) * rr, wy + 0.7, z + Math.sin(a) * rr, 5); reed.rotation.z = (R() - 0.5) * 0.3; }
    for (let i = 0; i < 8; i++) { const a = i / 8 * TAU + 0.3; const s = new THREE.Mesh(new THREE.DodecahedronGeometry(1.1, 0), M('#c9b08a', { flatShading: true })); s.scale.y = 0.35; s.position.set(x + Math.cos(a) * (r + 0.8), wy + 0.3, z + Math.sin(a) * (r + 0.8)); g.add(s); }
    void y; }
  // la place : un obélisque-cadran solaire doré
  { const [px, pz] = PLAZA7, y = sableH(px, pz); bx(g, 5, 1, 5, sand2, px, y + 0.5, pz); const ob = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 1.4, 11, 4), sand); ob.position.set(px, y + 6.5, pz); ob.rotation.y = 0.785; g.add(ob); const tip = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 4), gold); tip.position.set(px, y + 12.8, pz); tip.rotation.y = 0.785; g.add(tip); glow(g, px, y + 12.8, pz, '#ffd060', 4, 0.6);
    const dial = new THREE.Mesh(new THREE.RingGeometry(8, 9, 48).rotateX(-Math.PI / 2), M('#b8924a', { metalness: 0.5 })); dial.position.set(px, y + 0.06, pz); dial.userData.noFloor = true; g.add(dial);
    colL(px, pz, 3.2); }
  // les maisons de terre
  for (const [x, z, ry, o] of [[448, 1852, Math.PI, { awning: '#c0392b' }], [448, 1884, Math.PI / 2, { w: 9, dome: '#2a7a9a' }], [598, 1852, Math.PI, { awning: '#2a5a8a', col: '#e8c49a' }], [598, 1884, -Math.PI / 2, { w: 9 }],
    [448, 1798, 0, { w: 9, awning: '#3a7a3a' }], [568, 1758, 0, { col: '#e8c49a', dome: '#c9a04a' }], [596, 1800, 0, { w: 9, awning: '#c0392b' }], [452, 1752, 0, { w: 9 }], [554, 1872, Math.PI, { w: 8, d: 7, h: 4.4 }], [490, 1872, Math.PI, { w: 8, d: 7, h: 4.4, awning: '#7a3fb0' }]]) adobe(g, x, z, ry, o);
  // le Centre Pokémon et la Boutique, au nord de la grand-rue
  A.pokeCenter(group, 478, 1846, 'centre7', 'Sables-d\'Or', Math.PI);
  A.shop(group, 568, 1846, 'boutique7', Math.PI);
  // le marché : étals de tissus et d'épices
  A.kprop(group, 'stall-red', 498, 1810, 0, 4.2, 2.4); A.kprop(group, 'stall', 546, 1810, 0, 4.2, 2.4); A.kprop(group, 'stall-green', 498, 1834, Math.PI, 4.2, 2.4);
  for (const [x, z] of [[492, 1806], [504, 1806]]) { const y = sableH(x, z); for (let k = 0; k < 3; k++) { const pile = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.6, 10), M(['#e0601a', '#e0b020', '#8a3a1a'][k])); pile.position.set(x - 1 + k, y + 1.3, z); g.add(pile); } }
  // les lanternes
  for (let x = 446; x < 612; x += 20) for (const s of [-1, 1]) { if (Math.abs(x - PLAZA7[0]) < 18) continue; lantern7(g, x, 1822 + s * 6.5); }
  for (let z = 1748; z < 1872; z += 20) for (const s of [-1, 1]) { if (Math.abs(z - PLAZA7[1]) < 18) continue; lantern7(g, 522 + s * 6.5, z); }
  buildTemple(group, g);
}

/* ---------- LE TEMPLE DES MIRAGES : l'Arène de Mcrk9 ---------- */
function buildTemple(group, g) {
  const { x, z, w, d } = GYM7, y = sableH(x, z), pg = new THREE.Group(); pg.position.set(x, y, z); g.add(pg);
  const stone = M('#d8b47e', { roughness: 0.9 }), stone2 = M('#c49a62', { roughness: 0.9 }), dark = M('#2a1a3a'), gold = M('#e0a830', { metalness: 0.7, roughness: 0.3 });
  const ghostM = new THREE.MeshStandardMaterial({ color: '#c8a0ff', emissive: '#8a4aff', emissiveIntensity: 2.2, transparent: true, opacity: 0.85 }); ghostM.userData.noToon = true;
  bx(pg, w + 6, 1.4, d + 8, stone2, 0, 0.5, 1.5);
  for (let k = 0; k < 3; k++) bx(pg, 16 - k * 1.5, 0.45, 1.6, stone2, 0, 0.25 + k * 0.45, -d / 2 - 3.2 + k * 1.2);   // le perron
  // la salle et la pyramide à degrés
  bx(pg, w - 4, 12, d - 6, stone, 0, 7.2, 0);
  for (let k = 0; k < 4; k++) bx(pg, w - 6 - k * 7, 2.6, d - 8 - k * 5, k % 2 ? stone2 : stone, 0, 14.4 + k * 2.6, 1);
  // la flamme spectrale au sommet
  const fl = new THREE.Mesh(new THREE.ConeGeometry(1.6, 4.2, 10), ghostM); fl.position.set(0, 26.6, 1); pg.add(fl); const flG = glow(pg, 0, 26.6, 1, '#a070ff', 14, 0.7);
  S7.fx.push((dt, t) => { fl.scale.set(1 + Math.sin(t * 5) * 0.1, 1 + Math.sin(t * 7.3) * 0.18, 1 + Math.cos(t * 6) * 0.1); fl.rotation.y = t * 0.8; flG.material.opacity = 0.55 + Math.sin(t * 3) * 0.15; });
  // la façade : six colonnes à chapiteaux, une grande porte sombre où rôde une lueur violette
  for (let k = 0; k < 6; k++) { const cx = -12.5 + k * 5; if (Math.abs(cx) < 3) continue; cyl(pg, 0.9, 1.05, 11, stone, cx, 6.9, -d / 2 + 0.2, 12); const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 0.9, 1.4, 12), stone2); cap.position.set(cx, 12.9, -d / 2 + 0.2); pg.add(cap); }
  bx(pg, w - 2, 1.6, 2.4, stone2, 0, 14.0, -d / 2 + 0.2);
  const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 8.4), new THREE.MeshBasicMaterial({ map: canvasTex(64, 96, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#120a1e'); gr.addColorStop(1, '#3a1a5a'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }) })); door.position.set(0, 5.6, -d / 2 + 2.95); door.rotation.y = Math.PI; door.userData.noToon = true; pg.add(door);
  for (const s of [-1, 1]) bx(pg, 1.4, 9.6, 1.4, stone2, s * 3.7, 5.6, -d / 2 + 2.6); bx(pg, 9, 1.4, 1.6, stone2, 0, 10.8, -d / 2 + 2.6);
  const dg = glow(pg, 0, 4.5, -d / 2 + 1.8, '#a070ff', 9, 0.5); S7.fx.push((dt, t) => { dg.material.opacity = 0.35 + Math.sin(t * 1.6) * 0.15; });
  // l'œil d'or au-dessus de la porte
  const eye = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.18, 8, 24), gold); eye.scale.y = 0.55; eye.position.set(0, 12.6, -d / 2 - 0.9); pg.add(eye); const iris = new THREE.Mesh(new THREE.CircleGeometry(0.42, 16), ghostM); iris.position.set(0, 12.6, -d / 2 - 1.0); iris.rotation.y = Math.PI; pg.add(iris);
  // deux gardiens à tête de chacal et deux braseros de flammes spectrales
  for (const s of [-1, 1]) {
    const st = new THREE.Group(); st.position.set(s * 11, 1.2, -d / 2 - 5); st.rotation.y = Math.PI; pg.add(st);
    bx(st, 2.6, 1.4, 3.6, stone2, 0, 0.7, 0); bx(st, 1.6, 2.2, 3, dark, 0, 2.5, 0.2); bx(st, 1.2, 2.6, 1.2, dark, 0, 4.2, -0.9); const hd = bx(st, 1.0, 1.0, 1.6, dark, 0, 5.8, -0.6); void hd;
    for (const e of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.1, 4), dark); ear.position.set(e * 0.32, 6.7, -0.9); st.add(ear); const ey = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 5), gold); ey.position.set(e * 0.3, 5.95, -1.42); st.add(ey); }
    const sn = bx(st, 0.5, 0.45, 1, dark, 0, 5.6, -1.6); void sn;
    colL(x + s * 11, z - d / 2 - 5, 2);
    const bz = new THREE.Group(); bz.position.set(s * 6.5, 1.2, -d / 2 - 2.2); pg.add(bz); cyl(bz, 0.9, 0.5, 1.6, gold, 0, 0.8, 0, 10); const bf = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.2, 8), ghostM); bf.position.y = 2.6; bz.add(bf); const bg = glow(bz, 0, 2.6, 0, '#a070ff', 4.5, 0.75);
    S7.fx.push((dt, t) => { bf.scale.set(1, 1 + Math.sin(t * 9 + s) * 0.2, 1); bg.material.opacity = 0.6 + Math.sin(t * 6 + s) * 0.15; });
    colL(x + s * 6.5, z - d / 2 - 2.2, 1);
  }
  const sg = fancySign(['ARÈNE DE SABLES-D\'OR', 'Champion : Mcrk9 · type Spectre'], 'marche', 13); sg.position.set(0, 16.4, -d / 2 - 1.1); sg.rotation.y = Math.PI; pg.add(sg);
  A.solid(x, z, w + 2, d + 2);
  A.addDoor(x, z, Math.PI, d / 2 + 1.0, 'arene7', { none: true, labelY: 9, labelDist: -1.9 });
}

/* =====================================================================
   LA BASE SPATIALE (décor) : pas de tir, fusée LUMI-1, tour de service,
   centre de contrôle et son antenne, réservoirs, hall d'assemblage
   ===================================================================== */
function buildSpace(g) {
  const white = M('#f4f4f2', { roughness: 0.45 }), grey = M('#8f949c', { metalness: 0.4, roughness: 0.5 }), dark = M('#3a3f48', { metalness: 0.4 }), red = M('#d8302a', { roughness: 0.5 }), orange = M('#e8742c', { roughness: 0.55 }), conc = M('#b4b0a8', { roughness: 0.95 }), glass = new THREE.MeshStandardMaterial({ color: '#9fd8ff', emissive: '#3a7ab0', emissiveIntensity: 0.6, roughness: 0.1 }); glass.userData.noToon = true;
  const y0 = BASE7(650);
  // le portail de la base
  { const x = 614, z = 1822; for (const s of [-1, 1]) { bx(g, 1.2, 5, 1.2, grey, x, y0 + 2.5, z + s * 6.5); colL(x, z + s * 6.5, 0.9); } bx(g, 1, 1.4, 14, grey, x, y0 + 5.6, z); const sg = fancySign(['BASE SPATIALE LUMI', 'Sables-d\'Or · accès visiteurs'], 'labo', 10); sg.position.set(x - 0.7, y0 + 7.6, z); sg.rotation.y = -Math.PI / 2; g.add(sg); }
  // le pas de tir : plateforme octogonale, fosse à flammes, barrière
  const { x: px, z: pz } = PAD;
  { const pl = new THREE.Mesh(new THREE.CylinderGeometry(13, 14, 2.2, 8), conc); pl.position.set(px, y0 + 1.1, pz); pl.receiveShadow = true; g.add(pl);
    bx(g, 5, 2.4, 30, dark, px, y0 + 0.9, pz + 4); bx(g, 4.6, 0.3, 6, M('#1a1a1a'), px, y0 + 2.25, pz);
    for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; cyl(g, 0.08, 0.08, 1.2, M('#ffd23a'), px + Math.cos(a) * 15.5, y0 + 0.6, pz + Math.sin(a) * 15.5, 6); }
    colL(px, pz, 15); }
  // la fusée LUMI-1 : planches rouges, nez d'acier à hublots, anneau riveté, ailerons sur ressorts (espace.js) ; l'écoutille regarde vers l'ouest
  { const r = makeRocket({ vapor: true }); r.position.set(px, y0 + 2.2, pz); r.rotation.y = rocketYaw(-Math.PI / 2); g.add(r); S7.rocket = r; S7.fx.push((dt, t) => { if (!r.userData.busy) r.userData.tick(dt, t); }); }
  // la tour de service : treillis rouge, bras d'accès, paratonnerre et feu clignotant
  { const tx = px + 9, tz = pz, T = new THREE.Group(); T.position.set(tx, y0 + 2.2, tz); g.add(T);
    for (const [sx, sz] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) bx(T, 0.35, 46, 0.35, red, sx, 23, sz);
    for (let h = 2; h < 46; h += 3.5) { for (const s of [-1.6, 1.6]) { bx(T, 3.5, 0.2, 0.2, red, 0, h, s); bx(T, 0.2, 0.2, 3.5, red, s, h, 0); } const dgn = bx(T, 0.15, 4.4, 0.15, red, 0, h + 1.75, -1.6); dgn.rotation.z = 0.8; }
    for (const h of [9, 18]) { bx(T, 3.3, 0.5, 1.4, grey, -3.25, h, 0); bx(T, 0.8, 1.6, 1.2, dark, -4.5, h + 0.8, 0); }
    cyl(T, 0.08, 0.08, 6, grey, 0, 49, 0, 6); const bl = glow(T, 0, 52, 0, '#ff2020', 2.4); S7.fx.push((dt, t) => { bl.material.opacity = Math.sin(t * 3) > 0.3 ? 1 : 0.1; });
    boxL(tx - 2.2, tx + 2.2, tz - 2.2, tz + 2.2); }
  // le centre de contrôle : vitres bleues, antenne parabolique qui pivote
  { const cx = 642, cz = 1784, w = 28, d = 16, hh = 8; bx(g, w, hh, d, white, cx, y0 + hh / 2, cz); bx(g, w + 0.6, 0.6, d + 0.6, grey, cx, y0 + hh + 0.3, cz);
    for (let k = 0; k < 6; k++) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2.4), glass); wn.position.set(cx - w / 2 + 2.6 + k * 4.6, y0 + 4.6, cz + d / 2 + 0.03); g.add(wn); }
    bx(g, 4, 3.4, 0.2, M('#2a75bb'), cx, y0 + 1.7, cz + d / 2 + 0.1);
    const sg = fancySign(['CENTRE DE CONTRÔLE', 'Mission LUMI-1'], 'labo', 9); sg.position.set(cx, y0 + hh + 2.6, cz + d / 2); g.add(sg);
    const dish = new THREE.Group(); dish.position.set(cx + 8, y0 + hh + 0.6, cz - 2); g.add(dish); cyl(dish, 0.4, 0.6, 3, grey, 0, 1.5, 0, 10);
    const bowl = new THREE.Mesh(new THREE.SphereGeometry(3, 20, 10, 0, TAU, 0, Math.PI * 0.32), white); bowl.material.side = THREE.DoubleSide; bowl.rotation.x = Math.PI / 2 + 0.5; bowl.position.set(0, 3.6, 0); dish.add(bowl); cyl(dish, 0.06, 0.06, 2.6, grey, 0, 4.6, 1.2, 6);
    S7.fx.push((dt, t) => { dish.rotation.y = Math.sin(t * 0.15) * 1.4; });
    A.solid(cx, cz, w, d); }
  // les réservoirs (sphères sur pieds) et le grand hall d'assemblage
  for (const [x, z] of [[708, 1784], [708, 1802]]) { const s = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 14), white); s.position.set(x, y0 + 6.2, z); s.castShadow = true; g.add(s); for (let k = 0; k < 4; k++) { const a = k / 4 * TAU; cyl(g, 0.2, 0.2, 4.4, grey, x + Math.cos(a) * 3, y0 + 2.2, z + Math.sin(a) * 3, 6); } colL(x, z, 4.4); }
  { const hx = 650, hz = 1880, w = 30, d = 22, hh = 32; bx(g, w, hh, d, M('#e8e6e0'), hx, y0 + hh / 2, hz); bx(g, 14, 26, 0.3, M('#9aa3ad'), hx, y0 + 13, hz - d / 2 - 0.1);
    const flagT = canvasTex(128, 80, (c, W, H) => { c.fillStyle = '#1d3f7a'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffffff'; for (let i = 0; i < 12; i++) c.fillRect(8 + (i % 6) * 18, 8 + Math.floor(i / 6) * 18, 6, 6); c.fillStyle = '#d8302a'; c.fillRect(0, H - 22, W, 10); c.fillStyle = '#ffd23a'; c.font = 'bold 22px Orbitron, sans-serif'; c.textAlign = 'center'; c.fillText('LUMI', W / 2, 62); });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(8, 5), new THREE.MeshBasicMaterial({ map: flagT })); fl.position.set(hx + 10, y0 + 24, hz - d / 2 - 0.12); fl.rotation.y = Math.PI; fl.userData.noToon = true; g.add(fl);
    A.solid(hx, hz, w, d); }
  // feux de balisage autour de l'aire
  for (let x = 620; x < 724; x += 14) for (const z of [1756, 1898]) { const b = glow(g, x, y0 + 0.8, z, '#ff3a2a', 1.4, 0.8); const ph = x * 0.1; S7.fx.push((dt, t) => { b.material.opacity = Math.sin(t * 2.4 + ph) > 0 ? 0.9 : 0.2; }); cyl(g, 0.12, 0.12, 0.6, grey, x, y0 + 0.3, z, 6); }
}

/* =====================================================================
   LES PERSONNAGES
   ===================================================================== */
const LOOK = {
  mcrk9: { model: 'hoodie', colors: { Purple: '#2a1a3a', LightBlue: '#120a1e', Hair: '#0b0b12' }, scale: 1.12, acc: 'spectre' },
  garde: { model: 'adventurer2', colors: { LightGreen: '#e0a830', Green: '#7a4a2a' } },
  nomade: { model: 'man', colors: { Shirt: '#f2e6c8', Pants: '#2a5a8a', Hair: '#2a1a12' } },
  rando: { model: 'woman1', colors: { White: '#e8742c', Orange: '#5a3a22', Hair_Blond: '#3a2a1a' } },
  pilote: { model: 'adventurer', colors: { Green: '#c0392b', LightGreen: '#f2e6c8', Brown: '#5a3a22', Brown2: '#2a2a2a', Gold: '#e0a830' } },
  archeo: { model: 'adventurer', colors: { Green: '#c9a46a', LightGreen: '#8a5a2a', Brown: '#4a2a14', Brown2: '#f2e6c8', Gold: '#c9a04a' } },
  tacticienne: { model: 'woman3', colors: { Shirt: '#2a5a8a', Pants: '#1a2a3a', Hair: '#1a1a1a', Jacket: '#e0a830' } },
  mystique: { model: 'dress', colors: { Dress: '#4a2a6a', Hair: '#e8e8f0' } },
  eleve: { model: 'hoodie', colors: { Purple: '#4a2a6a', LightBlue: '#1a1a2a', Hair: '#e8e8f0' } },
  marchand: { model: 'man', colors: { Shirt: '#c0392b', Pants: '#f2e6c8', Hair: '#1a1a1a' } },
  villageoise: { model: 'woman3', colors: { Shirt: '#e0a830', Pants: '#8a3a1a', Hair: '#2a1a12', Jacket: '#c0392b' } },
  enfant: { model: 'steve', colors: {}, scale: 0.8 },
  astro: { model: 'swat', colors: { Swat: '#e8e8e8' } },
  ingenieure: { model: 'woman1', colors: { White: '#ffffff', Orange: '#1d3f7a', Hair_Blond: '#c9a04a' } },
  medium: { model: 'woman2', colors: {} },
  gardien: { model: 'adventurer2', colors: { LightGreen: '#2a1a3a', Green: '#e0a830' } },
};
const SPECTRE_TINT = '#9a6aff';
export function sableNpcs(C) {
  const f = () => A.F(), who = n => n.title ? `${n.title} ${n.name}` : n.name;
  const defs = [
    // ---------- la sortie de Cimegivre : la garde des dunes ----------
    { id: 'soraya', name: 'Soraya', title: 'Garde des dunes', look: LOOK.garde, at: [GATE_X + 2, 1818.5, -Math.PI / 2 - 0.3], reach: 4.5, talk: n => {
      if (!f().badge6) return A.talk(n, ['Halte ! Au-delà, c\'est la Route 7 : le dégel, puis le désert des Sables d\'Or.', 'Je ne laisse passer que les dresseurs qui portent le {b}Badge Givredragon{/b}. Va d\'abord battre Drake, au palais de glace.']);
      return A.talk(n, ['Le Badge Givredragon… Bien. Écoute-moi, c\'est important.', 'Dans les dunes, les {b}sables mouvants{/b} ne pardonnent pas : le sable plus sombre tourbillonne et t\'aspire vers son centre. Si tu sens qu\'il te tire, sors-en par le côté, tout de suite !', 'Et la 7e Arène… Mcrk9 est le Champion le plus redoutable de Lumibrise. Il ne cherche pas à frapper fort : il use ses adversaires, coup après coup, jusqu\'à ce qu\'ils craquent.', 'Prépare des Potions, des Anti-Brûle, et une équipe qui {b}tient la distance{/b}. Les Pokémon Normal et Combat ne servent à rien contre ses Spectres !']);
    } },
    { id: 'ilyes', name: 'Ilyès', title: 'Nomade', look: LOOK.nomade, at: [TENT[0] + 3, TENT[1] + 10, 0.6], talk: async n => {
      await A.talk(n, ['Salam, voyageur ! Le soleil tape fort, ici. Personne ne traverse la mer de dunes sans une pause sous ma tente.']);
      const i = await A.ask(who(n), 'Un thé à la menthe bien chaud ? C\'est le secret des caravaniers : ça requinque toute l\'équipe.', ['🍵 Avec plaisir !', 'Non merci']);
      if (i === 0) { healAll(A.P()); Sound.heal && Sound.heal(); A.X().updateHUD && A.X().updateHUD(true); await A.talk(n, ['Et voilà : tes Pokémon sont en pleine forme. Reviens quand tu veux, ma théière ne refroidit jamais.', 'Un conseil de caravanier : les dresseurs d\'ici aiment les pièges. Picots, poison, brûlures… Garde toujours un Pokémon prêt à changer de place.']); }
    } },
    // ---------- les dresseurs de la Route 7 : des tacticiens (pièges, statuts, relais) ----------
    { id: 'kenza', name: 'Kenza', title: 'Randonneuse', look: LOOK.rando, at: [152, 1800.5, -Math.PI / 2], trainer: { team: [L5(185, 47, { moves: ['stealth-rock', 'rock-slide', 'sucker-punch', 'earthquake'] }), L5(213, 47, { moves: ['toxic', 'stealth-rock', 'protect', 'rock-slide'] })], prize: 1900, intro: ['La neige fond, le sable arrive… et mes pièges aussi ! Un Piège de Roc, ça te dit ?'], lose: ['Mes pièges ne t\'ont même pas ralenti…'], win: 'Chaque changement de Pokémon te coûte, maintenant !', after: 'Contre les pièges, il faut tenir la distance. Mcrk9, lui, en a fait un art.' } },
    { id: 'karim', name: 'Karim', title: 'Pilote des dunes', look: LOOK.pilote, at: [262, 1836, -2.3], trainer: { team: [L5(232, 48, { moves: ['rapid-spin', 'earthquake', 'stone-edge', 'knock-off'] }), L5(472, 48, { moves: ['u-turn', 'earthquake', 'knock-off', 'swords-dance'] }), L5(28, 48, { moves: ['spikes', 'earthquake', 'knock-off', 'rapid-spin'] })], prize: 2000, intro: ['Mon buggy est ensablé, alors je me défoule sur les dresseurs qui passent !'], lose: ['Je suis resté planté… comme mon buggy.'], win: 'Vroum ! Personne ne double Karim !', after: 'Demi-Tour, Picots… Mes Pokémon ne restent jamais longtemps au même endroit. C\'est ça, la tactique !' } },
    { id: 'omar', name: 'Omar', title: 'Archéologue', look: LOOK.archeo, at: [RUINS.x + 4, 1782, Math.PI], trainer: { team: [L5(344, 48, { moves: ['stealth-rock', 'earth-power', 'psychic', 'rapid-spin'] }), L5(437, 49, { moves: ['trick-room', 'gyro-ball', 'earthquake', 'stealth-rock'] }), L5(348, 48, { moves: ['x-scissor', 'stone-edge', 'swords-dance', 'rapid-spin'] })], prize: 2100, intro: ['Ces ruines ont trois mille ans ! Et mes Pokémon en connaissent tous les secrets…'], lose: ['Fascinant… Je vais noter ça dans mon carnet de fouilles.'], win: 'L\'Histoire retiendra ma victoire !', after: 'La nuit, des feux follets violets dansent entre les colonnes. Les gens d\'ici disent que ce sont les Pokémon de Mcrk9 qui veillent sur les ruines.' } },
    { id: 'yasmine', name: 'Yasmine', title: 'Tacticienne', look: LOOK.tacticienne, at: [388, 1834, -1.4], trainer: { team: [L5(195, 49, { moves: ['toxic', 'recover', 'earthquake', 'haze'] }), L5(452, 49, { moves: ['toxic-spikes', 'knock-off', 'u-turn', 'poison-jab'] }), L5(330, 49, { moves: ['u-turn', 'earthquake', 'dragon-claw', 'roost'] })], prize: 2200, intro: ['Poison, Demi-Tour, Pics Toxik… Je joue aux échecs, toi tu joues aux billes !'], lose: ['Échec et mat… pour moi. Bien joué.'], win: 'Tout était calculé depuis le premier tour.', after: 'Un conseil : quand l\'adversaire pose des pièges, ne change pas de Pokémon à tout bout de champ.' } },
    { id: 'leila', name: 'Leïla', title: 'Mystique', look: LOOK.mystique, at: [360, 1874, -2.1], trainer: { team: [L5(92, 48, { moves: ['hypnosis', 'shadow-ball', 'sludge-bomb', 'destiny-bond'] }), L5(331, 49, { moves: ['spikes', 'leech-seed', 'sucker-punch', 'energy-ball'] }), L5(426, 50, { moves: ['will-o-wisp', 'hex', 'baton-pass', 'minimize'] })], prize: 2200, aura: '#a070ff', intro: ['Les esprits du désert m\'ont parlé de toi… Ils disent que tu vas trembler.'], lose: ['Les esprits s\'étaient trompés. Ça arrive. Rarement.'], win: 'Les esprits ne mentent jamais…', after: 'Brûlure, puis Châtiment : c\'est la technique préférée de Mcrk9. Garde des Anti-Brûle sur toi.' } },
    { id: 'malik', name: 'Malik', title: 'Élève de Mcrk9', look: LOOK.eleve, at: [424, 1816, -Math.PI / 2], trainer: { team: [L5(354, 50, { moves: ['will-o-wisp', 'shadow-claw', 'sucker-punch', 'knock-off'] }), L5(450, 50, { moves: ['stealth-rock', 'slack-off', 'earthquake', 'whirlwind'] }), L5(302, 51, { moves: ['will-o-wisp', 'recover', 'knock-off', 'shadow-sneak'] })], prize: 2400, aura: '#a070ff', intro: ['Halte. Mon maître, Mcrk9, m\'a demandé de vérifier une chose : est-ce que tu tiens la distance ?'], lose: ['Tu tiens bon… Mon maître va apprécier. Enfin, il ne le dira pas.'], win: 'Tu as craqué avant moi. Reviens quand tu tiendras plus longtemps.', after: 'Mcrk9 ne s\'énerve jamais. Il attend. Et pendant qu\'il attend, tes Pokémon s\'épuisent.' } },
    // ---------- Sables-d'Or ----------
    { id: 'nour', name: 'Nour', look: LOOK.villageoise, at: [506, 1798, 0.6], villager: true, talk: n => A.chat(n, ['Bienvenue à Sables-d\'Or ! Ici, l\'eau de l\'oasis vaut plus cher que l\'or. Enfin… presque.', 'Le Temple des Mirages, au nord, c\'est l\'Arène de Mcrk9. On dit que ses Pokémon Spectre vivent là depuis des siècles.']) },
    { id: 'zaki', name: 'Zaki', look: LOOK.enfant, at: [540, 1834, -2.6], villager: true, talk: n => A.chat(n, ['Un jour, je serai astronaute ! J\'irai sur la Lune et j\'attraperai un Mélofée.', 'Maman dit que d\'abord, je dois finir ma soupe.'], 'wave') },
    { id: 'hakim', name: 'Hakim', title: 'Marchand d\'épices', look: LOOK.marchand, at: [498, 1814, 0.3], talk: n => A.chat(n, ['Cannelle, safran, cumin… et un piment si fort que même les Pokémon Feu pleurent !', 'Mcrk9 passe tous les matins m\'acheter du thé. Il ne parle presque pas, mais il laisse toujours un pourboire.']) },
    { id: 'joelle7', name: 'Infirmière Sahar', look: C.joelle2, room: 'centre7', at: [0, -8.6, 0], talk: A.talkJoelle },
    { id: 'capa7', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre7', at: [-5, -8.6, 0], talk: A.talkCapa },
    { id: 'vendeur7', name: 'Rachid', title: 'Vendeur', look: C.vendeur, room: 'boutique7', at: [5.6, -7.4, 0], talk: async n => { await A.talk(n, ['Bienvenue à la Boutique de Sables-d\'Or ! Ici, nos Balls ne craignent ni le sable, ni la chaleur.']); A.X().openShop({ role: 'balls', only: 'balls', name: 'Rachid', title: 'Vendeur de Sables-d\'Or', icon: '🛒', line: 'Une bonne Ball, ça ne s\'ensable jamais.' }); } },
    { id: 'soin7', name: 'Amira', title: 'Pharmacienne', look: C.vendeuse, room: 'boutique7', at: [10.4, -7.4, 0], talk: async n => { await A.talk(n, ['Rayon soins de Sables-d\'Or ! Avant d\'affronter Mcrk9, prends des {b}Anti-Brûle{/b}… beaucoup d\'Anti-Brûle.']); A.X().openShop({ role: 'balls', only: 'heal', name: 'Amira', title: 'Pharmacienne · rayon soins', icon: '🧪', line: 'Une Potion, et ça repart !' }); } },
    { id: 'rev8', name: 'Gontran', title: 'Revendeur', look: { model: 'man', colors: { Shirt: '#c9a04a', Pants: '#3a2a1a', Hair: '#e8e8e8' } }, at: [556, 1830, -0.5], talk: n => A.talkRevendeur(n) },
    // ---------- la base spatiale ----------
    { id: 'astro', name: 'Capitaine Nova', title: 'Astronaute', look: LOOK.astro, at: [664, 1824, -1.2], talk: n => A.chat(n, ['Voici la LUMI-1, la première fusée de Lumibrise ! Quarante mètres de haut, quatre propulseurs, et un hublot juste à ma taille.', 'Le décollage ? Pas avant d\'avoir fini tous les tests. Pour l\'instant, elle ne quitte pas son pas de tir.']) },
    { id: 'ingenieure', name: 'Dr Céleste', title: 'Ingénieure', look: LOOK.ingenieure, at: [642, 1797, 0.2], talk: n => A.chat(n, ['Ce centre de contrôle surveille la fusée jour et nuit. L\'antenne parabolique écoute les étoiles.', 'L\'autre jour, elle a capté un signal bizarre… Un Pokémon venu de l\'espace ? Ou juste le micro-ondes de la cafétéria.']) },
    // ---------- l'Arène de Mcrk9 : le Temple des Mirages ----------
    { id: 'guide7', name: 'Guide de l\'Arène', look: C.guide, room: 'arene7', at: [13, 35.2, -0.9], talk: n => A.talk(n, f().badge7 ? ['Le Badge Mirage ! Tu as tenu face aux Spectres de Mcrk9. Moi, rien que d\'y penser, j\'en ai des frissons.'] : ['Bienvenue au Temple des Mirages ! Pour ouvrir la porte du Soleil, il faut y conduire la {b}lumière{/b}.', 'Tourne les {b}miroirs de bronze{/b} posés sur les colonnes : le rayon de soleil rebondit de miroir en miroir. Amène-le jusqu\'au disque d\'or de la porte !', 'Mcrk9 utilise des Pokémon {b}Spectre{/b}. Contre eux : le {b}Spectre{/b} et les {b}Ténèbres{/b}. Les attaques {b}Normal{/b} et {b}Combat{/b} ne les touchent même pas !', 'Et son Pokémon fétiche, l\'{b}Arcanin spectral{/b}, est de type {b}Feu / Spectre{/b} : l\'Eau, le Sol, la Roche, les Ténèbres et le Spectre lui font mal.', 'Il use ses adversaires : brûlures, Châtiment, Souffle Vital… Prépare des Anti-Brûle et une équipe qui tient la distance !']) },
    { id: 'ombrine', name: 'Ombrine', title: 'Médium', look: LOOK.medium, room: 'arene7', at: [-12.5, 14.2, 1.4], trainer: { team: [L5(200, 53, { moves: ['will-o-wisp', 'hex', 'pain-split', 'protect'] }), L5(354, 53, { moves: ['will-o-wisp', 'shadow-claw', 'sucker-punch', 'knock-off'] })], prize: 2500, aura: '#a070ff', intro: ['La lumière t\'a ouvert la porte… mais ici, ce sont les ombres qui décident.'], lose: ['Les ombres s\'écartent devant toi…'], win: 'Brûlure, puis Châtiment. Simple. Efficace.', after: 'Mcrk9 est calme comme une nuit sans vent. C\'est ça qui fait peur.' } },
    { id: 'sethi', name: 'Sethi', title: 'Gardien du temple', look: LOOK.gardien, room: 'arene7', at: [6, -1.5, -0.4], trainer: { team: [L5(426, 54, { moves: ['will-o-wisp', 'hex', 'baton-pass', 'stockpile'] }), L5(302, 54, { moves: ['will-o-wisp', 'recover', 'knock-off', 'shadow-sneak'] }), L5(93, 55, { moves: ['shadow-ball', 'sludge-bomb', 'hypnosis', 'destiny-bond'] })], prize: 2800, aura: '#a070ff', intro: ['Je garde le temple depuis vingt ans. Personne n\'arrive jusqu\'à Mcrk9 sans passer par moi !'], lose: ['Tu es prêt. Va : Mcrk9 t\'attend au fond du temple.'], win: 'Reviens quand ton équipe tiendra plus de trois tours.', after: 'Un conseil : son Arcanin est le dernier. Garde un Pokémon Eau ou Sol en pleine forme pour lui.' } },
    { id: 'mcrk9', name: 'Mcrk9', title: 'Champion', look: LOOK.mcrk9, room: 'arene7', at: [0, -16, 0], leader: true,
      badge: { id: 'mirage', name: 'Badge Mirage', flag: 'badge7', n: 7, reward: { hyperball: 8 },
        lines: ['… Tu as tenu. Jusqu\'au bout. C\'est rare.', 'Prends le {b}Badge Mirage{/b}, et ces 8 {b}Hyper Balls{/b}. Tu les as méritées, une par une.', 'Le dernier badge t\'attend. Garde ton calme : c\'est lui qui t\'a fait gagner aujourd\'hui.'] },
      trainer: { team: [   // le Champion le plus redoutable de Lumibrise : il use, il brûle, il patiente… puis son Arcanin spectral achève
          L5(442, 55, { item: 'restes', ability: 'pressure', moves: ['will-o-wisp', 'pain-split', 'sucker-punch', 'shadow-sneak'] }),
          L5(302, 56, { item: 'sitrus', ability: 'prankster', moves: ['will-o-wisp', 'recover', 'knock-off', 'shadow-claw'] }),
          L5(477, 56, { item: 'casque_brut', ability: 'pressure', moves: ['trick-room', 'shadow-sneak', 'earthquake', 'ice-punch'] }),
          L5(429, 57, { item: 'orbe_vie', moves: ['nasty-plot', 'shadow-ball', 'dazzling-gleam', 'mystical-fire'] }),
          L5(94, 57, { item: 'ceinture_force', moves: ['shadow-ball', 'sludge-bomb', 'thunderbolt', 'destiny-bond'] }),
          L5(59, 59, { ace: true, nick: 'Arcanin spectral', types: ['Feu', 'Spectre'], tint: SPECTRE_TINT, aura: '#a070ff', item: 'restes', ability: 'intimidate', moves: ['flare-blitz', 'shadow-claw', 'extreme-speed', 'morning-sun'] })], prize: 15800, aura: '#a070ff',
        intro: async () => {
          await A.say('Mcrk9', '… Tu as traversé les dunes. Les sables mouvants ne t\'ont pas avalé. Bien.');
          Sound.p3 && Sound.p3('roar', 0.5, 0.6);
          await A.say('Mcrk9', 'Ici, je ne mesure pas ta force. Je mesure combien de temps tu tiens. Le sable use les impatients… et mes Spectres aussi.');
          await A.say('Mcrk9', 'Respire. Concentre-toi. Et montre-moi si ton équipe mérite le 7e badge.');
        },
        aceLine: ['Arcanin… Montre-lui le feu qui brûle de l\'autre côté du voile.'],
        lose: ['… Le mirage se dissipe. Tu as tenu plus longtemps que mes Spectres. Respect.'],
        win: 'Tu as craqué avant mes Spectres. Repose-toi, réfléchis… et reviens.',
        after: ['Mon Arcanin était un Pokémon Feu comme les autres. Puis il s\'est perdu une nuit entière dans les ruines…', 'Au matin, il est revenu. Différent. Il n\'a jamais quitté mes côtés depuis.'] } },
  ];
  for (const d of defs) if (d.when) S7.whenDefs.push(d);
  return defs;
}
export const sableWalkers = () => [
  { id: 'w21', name: 'Caravanier', look: { model: 'man', colors: { Shirt: '#2a5a8a', Pants: '#f2e6c8', Hair: '#1a1a1a' } }, path: [[470, 1816], [578, 1816], [578, 1828], [470, 1828]], speed: 2.4, lines: ['Trois semaines de caravane depuis la côte. Et mon Chamallot n\'a pas arrêté de se plaindre de la chaleur. C\'est un Pokémon Feu !'] },
  { id: 'w22', name: 'Touriste', look: { model: 'woman1', colors: { White: '#ff8ab5', Orange: '#ffffff', Hair_Blond: '#f0d070' } }, path: [[630, 1814], [670, 1814], [670, 1830], [630, 1830]], speed: 2.2, lines: ['Une vraie fusée ! J\'ai pris quarante photos. Et un coup de soleil.'] },
];

/* =====================================================================
   HAUTES HERBES ENSABLÉES (Sol, Roche, Acier, Plante, Eau… et quelques Spectres la nuit)
   ===================================================================== */
export function sablePatches() {
  const mon = A.mon, ok = (x, z) => A.REGION.walkable(x, z) && !sableBlocked(x - A.RX, z - A.RZ) && !sableSurface(x - A.RX, z - A.RZ);
  const P = (lx, lz, r, lv, spawns, count) => A.REGION.patches.push({ lx, lz, x: A.RX + lx, z: A.RZ + lz, r, lv, spawns, count, ok, sand: true });
  const J = { time: 'jour' }, N = { time: 'nuit' };
  const desert = [
    mon(27, 's', 'c', 1.6), mon(28, 's', 'u', 0.6), mon(50, 's', 'c', 1.2), mon(51, 's', 'u', 0.5), mon(104, 's', 'c', 1), mon(105, 's', 'u', 0.4), mon(328, 's', 'c', 1.2), mon(329, 's', 'u', 0.4), mon(449, 's', 'c', 1.1), mon(450, 's', 'r', 0.3), mon(231, 's', 'u', 0.8), mon(207, 's', 'u', 0.7), mon(343, 's', 'c', 1),   // Sol
    mon(74, 's', 'c', 1.2), mon(75, 's', 'u', 0.5), mon(299, 's', 'u', 0.7), mon(185, 's', 'u', 0.6), mon(213, 's', 'u', 0.6), mon(246, 's', 'r', 0.25), mon(337, 's', 'u', 0.5),   // Roche
    mon(304, 's', 'c', 1), mon(305, 's', 'u', 0.4), mon(436, 's', 'c', 1), mon(374, 's', 'r', 0.3), mon(303, 's', 'u', 0.5),   // Acier
    mon(331, 's', 'c', 1.5), mon(332, 's', 'u', 0.5, N), mon(357, 's', 'u', 0.6, J), mon(191, 's', 'c', 1, J), mon(315, 's', 'u', 0.6),   // Plante
    mon(341, 's', 'c', 0.9), mon(194, 's', 'c', 0.9), mon(195, 's', 'u', 0.4), mon(339, 's', 'u', 0.6), mon(422, 's', 'u', 0.6), mon(54, 's', 'c', 0.8),   // Eau (près de l'oasis)
    mon(451, 's', 'u', 0.6), mon(322, 's', 'u', 0.5),   // Rapion, Chamallot
    mon(92, 's', 'u', 0.8, N), mon(353, 's', 'u', 0.6, N), mon(200, 's', 'r', 0.3, N),   // Spectres des ruines (la nuit)
    mon(443, 's', 'r', 0.08), mon(248, 's', 'r', 0.04), mon(330, 's', 'r', 0.06), mon(306, 's', 'r', 0.05), mon(445, 's', 'r', 0.02),   // raretés des Sables d'Or
  ];
  for (const [lx, lz, r, lv] of [[250, 1808, 7, [46, 48]], [284, 1874, 9, [47, 49]], [330, 1866, 8, [47, 49]], [360, 1760, 7, [47, 49]], [402, 1842, 8, [48, 50]], [228, 1858, 7, [46, 48]], [266, 1760, 6, [47, 49]], [414, 1880, 6, [48, 50]]]) P(lx, lz, r, lv, desert, 4);
}

/* =====================================================================
   CONSTRUCTION, SYNCHRONISATION
   ===================================================================== */
export function buildSable(group) {
  const g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); g.userData.noCull = true; group.add(g); S7.g = g;
  buildTerrain7(g); buildFlora7(g); buildThaw(g, group); buildQuicksand(g); buildRuins(g); buildRegis(g); buildCity7(group, g); buildSpace(g);
  // le sable soulevé par le vent (autour de la caméra)
  { const N = 900, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 70; pos[i * 3 + 1] = Math.random() * 6; pos[i * 3 + 2] = (Math.random() - 0.5) * 70; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: sparkTex, color: '#f0d8a0', size: 0.35, transparent: true, opacity: 0.6, depthWrite: false })); pts.frustumCulled = false; pts.userData.noToon = true; pts.visible = false; scene.add(pts);
    S7.sand = { pts, geo, N }; }
  // des bouffées de sable quand on s'enfonce
  S7.puffs = []; for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#e0c088', transparent: true, opacity: 0, depthWrite: false })); s.userData.noToon = true; s.visible = false; scene.add(s); S7.puffs.push({ s, life: 0, v: V3() }); }
  // le désert compte comme une terre pour le reste du monde (caméra, bateau)
  EXTRA_LANDS.push({ x: A.RX + 560, z: A.RZ + 1820, limX: 270, limZ: 210, heightFn: (x, z) => sableH(x - A.RX, z - A.RZ) });
  sableSync(flagsNow());
}
function flagsNow() { const p = A.X() && A.X().cur && A.X().cur(); return (p && p.adv && p.adv.flags) || {}; }
export function sableSync(f) {
  f = f || {};
  const ADV = A.ADV; if (ADV.byId) for (const d of S7.whenDefs) { const n = ADV.byId[d.id]; if (n && !n.camHid && !n.gone) n.char.group.visible = !!d.when(f); }
}

/* =====================================================================
   MISE À JOUR : chaleur, sable qui vole, sables mouvants, feux follets, scènes
   ===================================================================== */
export function inSable(lx, lz) { return lz > 1640 && lz < 2000 && lx > 150; }
function narrate(txt) { const ADV = A.ADV; ADV.lock = true; A.say(null, txt).then(() => { A.closeDialog(); ADV.lock = false; A.X().saveGame(); }); }
export function sableUpdate(dt, p) {
  const t = G.time, ADV = A.ADV, outside = p.island === A.REGION, lx = p.tpos.x - A.RX, lz = p.tpos.z - A.RZ;
  for (let i = S7.anims.length - 1; i >= 0; i--) if (S7.anims[i](dt)) S7.anims.splice(i, 1);
  const camLz = camera.position.z - A.RZ, camLx = camera.position.x - A.RX;
  const vis = camLz > 1300 && camLx > -200 && camLx < 2000;   // (pas depuis Lumibrise, la planète lointaine)
  if (S7.g) S7.g.visible = vis;
  if (vis) for (const fn of S7.fx) fn(dt, t);
  S7.syncT = (S7.syncT || 0) - dt; if (S7.syncT <= 0) { S7.syncT = 0.5; sableSync(A.F()); }
  // la chaleur : ciel doré, brume de chaleur légère
  const hot = outside && inSable(lx, lz), k = 1 - Math.exp(-dt * 1.2), heat = hot ? smooth(150, 230, lx) : 0;
  G.heatK = lerp(G.heatK || 0, heat, k); if (G.heatK < 0.002) G.heatK = 0;
  S7.fog = lerp(S7.fog, hot ? 0.0022 * heat : 0, k); if (S7.fog > 0.00002) G.fogX = Math.max(G.fogX || 0, S7.fog);
  // fenêtres chaudes la nuit, feux follets des ruines, yeux du gardien
  const night = G.night || 0;
  if (S7.wins) for (const m of S7.wins) m.emissiveIntensity = night * 1.2;
  if (vis) for (const w of S7.wisps) { const a = t * 0.4 + w.ph; w.sp.position.set(w.x + Math.sin(a) * 3, sableH(w.x, w.z) + 2 + Math.sin(t * 1.3 + w.ph) * 0.8, w.z + Math.cos(a * 0.8) * 3); w.sp.material.opacity = night * (0.55 + 0.35 * Math.sin(t * 3 + w.ph)); }
  if (S7.guardEye) S7.guardEye.emissiveIntensity = night * 2.2;
  if (S7.oasis) S7.oasis.material.emissiveIntensity = 0.25 + Math.sin(t * 0.8) * 0.06;
  // le sable qui vole autour de la caméra (le vent souffle vers l'est)
  if (S7.sand) { const S = S7.sand, on = hot && lx > 205 && !rectD(lx, lz, CITY7) <= 0; S.pts.visible = on; if (on) { const a = S.geo.attributes.position; for (let i = 0; i < S.N; i++) { let x = a.getX(i) + dt * (9 + (i % 7)), y = a.getY(i) + Math.sin(t * 2 + i) * dt * 0.6; if (x > 35) x -= 70; a.setX(i, x); a.setY(i, y < 0 ? 5.5 : y > 6 ? 0.2 : y); } a.needsUpdate = true; S.pts.position.set(camera.position.x, A.heightLocal(lx, lz) - 0.5 + A.RX * 0, camera.position.z); } }
  // les sables mouvants : bouffées de sable, et si l'on reste au centre… on est englouti
  for (const q of S7.puffs) { if (q.life <= 0) { q.s.visible = false; continue; } q.life -= dt; q.s.position.addScaledVector(q.v, dt); q.s.scale.setScalar(1 + (1 - q.life) * 2.2); q.s.material.opacity = Math.max(0, q.life) * 0.5; }
  if (!outside || ADV.lock || ADV.ride || inBattle() || S7.busy) return;
  const sf = inSable(lx, lz) ? sableSurface(lx, lz) : null;
  if (sf) {
    const pit = QS.find(([x, z, r]) => Math.hypot(lx - x, lz - z) < r), dc = pit ? Math.hypot(lx - pit[0], lz - pit[1]) : 99;
    if (Math.random() < dt * 8) { const q = S7.puffs.find(o => o.life <= 0); if (q) { q.life = 1; q.s.visible = true; q.s.position.set(p.tpos.x + (Math.random() - 0.5), p.tpos.y + 0.3, p.tpos.z + (Math.random() - 0.5)); q.v.set((Math.random() - 0.5) * 1.5, 0.8, (Math.random() - 0.5) * 1.5); } }
    const F = A.F(); if (F && !F.sableVu) { F.sableVu = true; A.X().toast('⏳ Sables mouvants ! Le sable vous aspire vers le centre : sortez-en par le côté !', 4200); }
    S7.sinkT = dc < 1.6 ? S7.sinkT + dt : Math.max(0, S7.sinkT - dt);
    if (S7.sinkT > 1.3) { engulf(p); return; }
  } else { S7.sinkT = 0; if (lx > 150 && lz > 1640) S7.safe = { x: lx, z: lz }; }
  // scènes déclenchées
  const F = A.F(); if (!F) return;
  if (!F.route7Vue && lx > 100 && lz > 1700 && lz < 1900) { F.route7Vue = true; narrate('La neige fond sous vos pas. Des ruisseaux glacés dévalent la pente… et au loin, les dunes dorées des Sables d\'Or scintillent sous un soleil brûlant.'); return; }
  if (!F.dunesVue && lx > 214) { F.dunesVue = true; A.X().toast('🏜️ La mer de dunes : hautes herbes ensablées, sables mouvants… et un soleil de plomb.', 3800); }
  if (!F.ruinesVue && Math.hypot(lx - RUINS.x, lz - RUINS.z) < 34) { F.ruinesVue = true; narrate('Des colonnes brisées sortent du sable, gardées par une immense tête de pierre. Le vent siffle entre les ruines… on jurerait entendre des murmures.'); return; }
  if (!F.sablorVue && rectD(lx, lz, CITY7) <= 0) { F.sablorVue = true; narrate('Sables-d\'Or apparaît enfin : des maisons de terre ocre, une oasis bordée de palmiers… À l\'est, une immense fusée se dresse vers le ciel. Et au nord, le Temple des Mirages, l\'Arène de Mcrk9, brûle d\'une flamme violette.'); return; }
  if (!F.fuseeVue && rectD(lx, lz, SPACE) <= 0) { F.fuseeVue = true; A.X().toast('🚀 La base spatiale LUMI : la fusée LUMI-1 attend sur son pas de tir.', 3800); }
}
async function engulf(p) {
  const ADV = A.ADV; S7.busy = true; ADV.lock = true; S7.sinkT = 0;
  Sound.p3 && Sound.p3('swish', 0.5, 0.6); Sound.noise && Sound.noise(300, 0.5, 1.4, 0.18);
  A.X().toast('😱 Les sables mouvants vous engloutissent !', 2400);
  await wait(500); await A.fade(true);
  const s = S7.safe || { x: R7[4][0], z: R7[4][1] };
  p.tpos.set(A.RX + s.x, A.heightLocal(s.x, s.z), A.RZ + s.z);
  await wait(450); await A.fade(false);
  await A.say(null, 'Vous parvenez à vous extirper du sable, couvert de poussière de la tête aux pieds… Ne restez jamais au centre d\'un tourbillon !');
  A.closeDialog(); ADV.lock = false; S7.busy = false;
}

/* =====================================================================
   OBJECTIF (du 6e au 7e badge)
   ===================================================================== */
export function sableObjective(p, f, room, { npc, door }) {
  if (!f.badge6 || f.badge7) return null;
  const lx = p.tpos.x - A.RX, lz = p.tpos.z - A.RZ, rid = room && room.id;
  if (rid === 'arene7') return { t: 'Bats Mcrk9, Champion de Sables-d\'Or', s: 'Type Spectre : le Spectre et les Ténèbres sont très efficaces ; son Arcanin spectral (Feu / Spectre) craint l\'Eau et le Sol', at: npc('mcrk9'), room: 'arene7', badge: true };
  if (room) return { t: 'Rejoins Sables-d\'Or par la Route 7', s: 'À la sortie est de Cimegivre', at: null };
  if (lz < 1000) return { t: 'Retourne dans le Grand Nord', s: 'Le Capitaine Aldo t\'y ramène depuis l\'aérodrome de Lacsérène (ou le Téléporteur jusqu\'à Cimegivre)', at: npc('pilote') };
  if (lx < 76) return { t: 'Route 7 : quitte Cimegivre par l\'est', s: 'Soraya, la garde des dunes, surveille le passage', at: A.L(80, 1814) };
  if (rectD(lx, lz, CITY7) > 0 && rectD(lx, lz, SPACE) > 0) return { t: 'Route 7 : traverse les Sables d\'Or', s: 'Dégel, dunes, sables mouvants… la ville est tout à l\'est', at: A.L(440, 1822) };
  return { t: 'Défie Mcrk9 au Temple des Mirages', s: 'L\'Arène Spectre, au nord de la ville', at: door('arene7') };
}
