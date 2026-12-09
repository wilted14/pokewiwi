/* =====================================================================
   LA LIGUE POKÉMON — la fin de l'aventure (après le 8e badge)
   Acte 1 : Vance, émissaire de la Ligue, attend à la sortie de la Serre d'Acier (Lumibrise)
   Acte 2 : derrière Bourg-Pépère, la porte blindée aux huit badges s'ouvre sur la Route Victoire
            · les Plaines de la Frontière (falaises, cascades, hautes herbes, vétérans en embuscade)
            · le Labyrinthe des Cavernes de la Victoire (ligue-salles.js)
            · le Col de l'Émerveillement (crête fleurie au-dessus des nuages, pont suspendu, Palais)
   Actes 3 et 4 : le Palais, le Conseil des 4, le Maître WiWi et le Panthéon (ligue-salles.js)
   La Route Victoire est une partie lointaine de la région (x local < -4000), comme Lumibrise :
   relief, sol, zone et obstacles sont branchés sur aventure.js (ligueH, ligueWD, ligueBlocked…).
   ===================================================================== */
import { THREE, scene, camera, G, TAU, canvasTex, glowTex, fbm, detailTex } from './core.js';
import { EXTRA_LANDS } from './world.js';
import { ROOMS } from './interieurs.js';
import { Sound } from './audio.js';
import { sparkle } from './wild.js';
import { shake } from './feel.js';
import { teamOf, healAll } from './combat-ui.js';
import { startDuoBattle } from './duo.js';
import { loadPolys, poly } from './polyprops.js';
import { woodBridge, bridgeEnds } from './ponts.js';
import { pickNature, lodTrees, NATURE } from './nature.js';
import { BADGES } from './badges.js';
import { VETERANS } from './ligue-equipes.js';
import { PL, inPlanet } from './planete.js';
import { buildSalles, sallesNpcs, sallesUpdate, sallesObjective, sallesSync, CAVE_IN, CAVE_OUT, HALL_IN } from './ligue-salles.js';
import { antiTile } from './anti-repetition.js';
import { softGrassTex } from './village.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { montagne, montagneH, MONTS } from './montagnes.js';

let A = null;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wait = ms => new Promise(r => setTimeout(r, ms));
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
/** le tunnel derrière la porte de la Ligue : des cadres de pierre qui s’enfoncent dans le noir vers une lumière dorée */
let TUN = null; const tunnelTex = () => TUN || (TUN = (() => { const t = canvasTex(256, 256, (c, W, H) => {
  c.fillStyle = '#05060b'; c.fillRect(0, 0, W, H); const cx = W / 2, cy = H * 0.46;
  for (let i = 0; i < 9; i++) { const k = Math.pow(0.72, i), w = W * k, h = H * k, x = cx - w / 2, y = cy - h * 0.46 - (H - h) * 0.0; c.strokeStyle = `rgba(150,135,110,${0.34 * (1 - i / 10)})`; c.lineWidth = Math.max(1, 7 * k); c.strokeRect(x, cy - h * 0.46, w, h * 0.98); }
  const sl = c.createLinearGradient(0, H, 0, cy); sl.addColorStop(0, 'rgba(60,52,40,0.75)'); sl.addColorStop(1, 'rgba(60,52,40,0)'); c.fillStyle = sl; c.beginPath(); c.moveTo(0, H); c.lineTo(W, H); c.lineTo(cx + 14, cy + 20); c.lineTo(cx - 14, cy + 20); c.closePath(); c.fill();   // le sol du tunnel
  const gl = c.createRadialGradient(cx, cy, 2, cx, cy, W * 0.42); gl.addColorStop(0, 'rgba(255,240,190,1)'); gl.addColorStop(0.18, 'rgba(255,214,130,0.55)'); gl.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = gl; c.fillRect(0, 0, W, H);
}); t.colorSpace = THREE.SRGBColorSpace; return t; })());
function glow(p, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; p.add(sp); return sp; }
function bx(p, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; b.castShadow = b.receiveShadow = true; p.add(b); return b; }
function cyl(p, rt, rb, h, m, x, y, z, seg = 12) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; p.add(c); return c; }
const segD = (px, pz, ax, az, bx2, bz) => { const dx = bx2 - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L, 0, 1); return Math.hypot(ax + dx * t - px, az + dz * t - pz); };
const lineD = (px, pz, pts) => { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; };
const discD = (px, pz, list) => { let d = 1e9; for (const [x, z, r] of list) d = Math.min(d, Math.hypot(px - x, pz - z) - r); return d; };

/* =====================================================================
   LE RELIEF DE LA ROUTE VICTOIRE (coordonnées u, v autour du centre LG ; le nord est vers -v)
   ===================================================================== */
export const LIGUE_X = -4000;                    // en deçà (x local) : on est sur la Route Victoire
export const LG = { x: -9000, z: 0 };
export const inLigue = lx => lx < LIGUE_X;
/* --- les Plaines de la Frontière --- */
const PATH_A = [[0, 300], [0, 262], [-26, 222], [-30, 180], [-8, 140], [22, 104], [34, 60], [20, 20], [-6, -22], [0, -70], [0, -104]];
const MEADOWS = [[0, 286, 22], [-52, 236, 29], [24, 198, 27], [-60, 150, 29], [62, 132, 29], [76, 58, 27], [-30, 56, 29], [54, -8, 27], [-46, -32, 27], [0, -84, 22]];
const GRASS_A = [[-54, 238, 16], [26, 200, 14], [-62, 152, 16], [64, 134, 16], [78, 58, 14], [-32, 54, 16], [56, -8, 14], [-48, -34, 14]];
const RIVER = [[-124, 98], [-70, 92], [-22, 100], [10, 87], [40, 84], [82, 96], [112, 92]];
const LAKE = [128, 92, 24];
const BRIDGE_A = [[24.2, 97], [30.2, 74]];       // le pont de rondins sur la rivière
const WATER_Y = 10.7, DECK_A = 12.35;
/* --- le Col de l'Émerveillement --- */
const PATH_B = [[0, -304], [-16, -330], [8, -360], [0, -392]];
const COL_DISCS = [[0, -304, 14], [-30, -340, 15], [27, -366, 14]];
const PLATEAU = [0, -548, 62];
const GRASS_B = [[-31, -341, 10], [28, -367, 9]];
const BRIDGE_B = [[0, -388], [0, -488]];         // le pont suspendu au-dessus des nuages
const COL_Y = 150, CLOUD_Y = 112;
const PALAIS = { u: 0, v: -580, w: 66, d: 40, y: COL_Y + 8 };   // l'emprise du Palais, sur son socle (8 m au-dessus du plateau)
/* le grand escalier d'honneur : deux volées de 16 marches (0,25 × 0,75 m) séparées par un palier, 22 m de large */
const STAIR = { w: 11, v0: -522, v1: -534, v2: -540, v3: -552, rise: 4 };
const GATE_IN = { u: 0, v: 308.5 };                 // la porte, vue de l'intérieur de la Route Victoire
const CAVE_A = { u: 0, v: -106 }, CAVE_B = { u: 0, v: -288 };   // les deux bouches de la caverne

const riverD = (u, v) => Math.min(lineD(u, v, RIVER) - 5, Math.hypot(u - LAKE[0], v - LAKE[1]) - LAKE[2]);
/* chaque pré rejoint le chemin par un large passage en pente douce : toutes les hautes herbes sont accessibles et se voient depuis le chemin */
const CONN = MEADOWS.map(([x, z, r]) => {
  let best = null; for (let i = 0; i < PATH_A.length - 1; i++) { const [ax, az] = PATH_A[i], [bx2, bz] = PATH_A[i + 1], dx = bx2 - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = clamp(((x - ax) * dx + (z - az) * dz) / L, 0, 1), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(px - x, pz - z); if (!best || d < best.d) best = { d, px, pz }; }
  return best && best.d - 12 - r > -10 ? [x, z, best.px, best.pz] : null;
}).filter(Boolean);
const connD = (u, v) => { let d = 1e9; for (const [x, z, px, pz] of CONN) d = Math.min(d, segD(u, v, x, z, px, pz)); return d; };
const onBridgeA = (u, v) => segD(u, v, BRIDGE_A[0][0], BRIDGE_A[0][1], BRIDGE_A[1][0], BRIDGE_A[1][1]) < 2.7;
const onBridgeB = (u, v) => Math.abs(u) < 3.3 && v < BRIDGE_B[0][1] + 3.4 && v > BRIDGE_B[1][1] - 3.4;   // (avec les rampes des deux bouts)
const wdPlain = (u, v) => Math.min(lineD(u, v, PATH_A) - 12, discD(u, v, MEADOWS), connD(u, v) - 9);
const ridgeD = (u, v) => Math.min(lineD(u, v, PATH_B) - 8, discD(u, v, COL_DISCS), Math.hypot(u - PLATEAU[0], v - PLATEAU[1]) - PLATEAU[2]);
const wdCol = (u, v) => Math.min(ridgeD(u, v), onBridgeB(u, v) ? -1 : 1e9);
/* le pied des cascades (u, v, direction) : là seulement, la colline devient une vraie falaise d'où l'eau tombe */
const FALLS = [[-131, 98, -1, 0, 10], [LAKE[0] + LAKE[2] + 6.5, LAKE[1], 1, 0, 12], [LAKE[0] + 6, LAKE[1] + LAKE[2] + 6.5, 0.25, 1, 8], [LAKE[0] + 8, LAKE[1] - LAKE[2] - 6.5, 0.3, -1, 8]];
const fallK = (u, v) => { let k = 0; for (const [x, z] of FALLS) k = Math.max(k, smooth(34, 14, Math.hypot(u - x, v - z))); return k; };
function hPlain(u, v) {
  const wd = wdPlain(u, v), rd = riverD(u, v), d = Math.min(wd, rd - 9);
  let h = 12 + fbm(u * 0.02 + 11, v * 0.02, 3) * 0.9;
  // autour de la plaine : un talus herbeux puis un replat — les montagnes sont des modèles 3D posés dessus (MTS), plus des collines du terrain.
  // Une falaise nette derrière chaque cascade.
  if (d > 0) h += lerp(smooth(0, 17, d) * 9, smooth(0, 7, d) * 30, fallK(u, v)) + smooth(8, 46, d) * (5 + 4 * fbm(u * 0.011 + 5, v * 0.011, 3));
  if (rd < 7) h -= smooth(7, 2, rd) * 3.2;        // le lit de la rivière et du lac
  // au nord, l'éperon qui monte au Col (la caverne passe dessous) : étroit, sans crête — il disparaît sous les montagnes 3D posées autour
  return h + smooth(-108, -262, v) * 127 * smooth(150, 64, Math.abs(u));
}
/* le socle du Palais : le grand escalier (deux volées et un palier) puis la terrasse, 8 m au-dessus du plateau */
let MESH = false;                                 // vrai pendant qu'on bâtit le maillage du terrain : le socle est un décor posé dessus
const podium = (u, v) => {
  if (MESH) return 0;
  if (v < STAIR.v3) return Math.abs(u) < 32 ? 2 * STAIR.rise : 0;
  if (Math.abs(u) >= STAIR.w) return 0;
  // la hauteur passe par le milieu de chaque marche (0,25 m tous les 0,75 m)
  const ramp = a => v >= a ? 0 : clamp((a - v) / 3 + 0.125, 0, STAIR.rise);
  return v > STAIR.v1 ? ramp(STAIR.v0) : v > STAIR.v2 ? STAIR.rise : STAIR.rise + ramp(STAIR.v2);
};
function hCol(u, v) {
  const d = ridgeD(u, v);
  if (d <= 0) return COL_Y + (Math.hypot(u - PLATEAU[0], v - PLATEAU[1]) < PLATEAU[2] ? podium(u, v) : fbm(u * 0.04 + 3, v * 0.04, 2) * 0.6 * smooth(0, -5, d));
  // seuls les plus hauts pitons (ceux qui portent de la neige) restent du terrain : les autres sommets qui percent les nuages sont des modèles 3D (MTS)
  const p0 = Math.pow(clamp(0.5 + 0.5 * fbm(u * 0.013 + 9, v * 0.013 + 2, 4), 0, 1), 2.2) * 190 * smooth(30, 80, d), peaks = p0 * smooth(105, 150, p0);
  return COL_Y - smooth(0, 26, d) * 46 - smooth(20, 90, d) * 50 + peaks;
}
/** hauteur du sol (coordonnées locales de la région) */
export function ligueH(lx, lz) { const u = lx - LG.x, v = lz - LG.z, k = smooth(-262, -284, v); return k <= 0 ? hPlain(u, v) : k >= 1 ? hCol(u, v) : lerp(hPlain(u, v), hCol(u, v), k); }
/** distance au domaine praticable (≤ 0 : on peut marcher) */
export function ligueWD(lx, lz) { const u = lx - LG.x, v = lz - LG.z; return v > -200 ? wdPlain(u, v) : wdCol(u, v); }
export function ligueBlocked(lx, lz) {
  const u = lx - LG.x, v = lz - LG.z;
  if (v > -200) return wdPlain(u, v) > 0.6 || (riverD(u, v) < 0.9 && !onBridgeA(u, v));
  return wdCol(u, v) > 0.6;
}
export function ligueZone(lx, lz) { const v = lz - LG.z; return v > -200 ? 'Route Victoire · Plaines de la Frontière' : v > -488 ? 'Col de l\'Émerveillement' : 'Plateau de la Ligue Pokémon'; }
export function ligueGround(lx, lz) {
  const u = lx - LG.x, v = lz - LG.z;
  if (v > -200) {
    if (onBridgeA(u, v) && riverD(u, v) < 3) return 'bois';
    if (wdPlain(u, v) > 1.5) return 'pierre';
    if (discD(u, v, GRASS_A) < 0) return 'hautes';
    if (Math.hypot(u, v - 286) < 13 || Math.hypot(u, v + 88) < 11) return 'pave';
    return lineD(u, v, PATH_A) < 2.6 ? 'terre' : 'herbe';
  }
  if (onBridgeB(u, v) && ridgeD(u, v) > 0) return 'bois';
  if (ridgeD(u, v) > 1.5) return 'pierre';
  if (Math.hypot(u - PLATEAU[0], v - PLATEAU[1]) < PLATEAU[2]) return 'pave';
  if (discD(u, v, GRASS_B) < 0) return 'hautes';
  return lineD(u, v, PATH_B) < 2.4 ? 'terre' : 'herbe';
}
/** collines herbeuses des plaines (sol « pierre » pour les pas) où le gazon 3D pousse quand même : pas les falaises, les cascades ni les sommets */
export function ligueLawn(lx, lz) {
  const u = lx - LG.x, v = lz - LG.z; if (v <= -200) return false;
  const wd = wdPlain(u, v); if (wd <= 1.5 || wd > 70 || fallK(u, v) > 0.15 || riverD(u, v) < 4) return false;
  const h = hPlain(u, v); if (h > 166 || underMtn(u, v, h)) return false;
  return Math.hypot(hPlain(u + 1, v) - hPlain(u - 1, v), hPlain(u, v + 1) - hPlain(u, v - 1)) / 2 < 1.7;   // jusqu’à ~60° : au-delà c’est la roche
}
/* --- la porte, derrière Bourg-Pépère (coordonnées locales de la région) --- */
export const PORTE = { x: 0, z: 300.5 };
const rectD = (px, pz, [x0, x1, z0, z1]) => { const dx = Math.max(x0 - px, 0, px - x1), dz = Math.max(z0 - pz, 0, pz - z1); return Math.hypot(dx, dz); };
/** le parvis de la porte : on peut s'avancer jusqu'aux battants */
export const ligueGateWD = (lx, lz) => rectD(lx, lz, [-4.6, 4.6, 289, 297.2]);
/** pas de clôture devant la porte */
export const ligueFenceSkip = (lx, lz) => Math.abs(lx) < 13 && lz > 286;

/* ---------- les montagnes (modèles 3D de montagnes.js) ----------
   Elles REMPLACENT les anciennes collines du terrain autour de la plaine et les pitons verts du Col : le terrain n'y est plus qu'un replat.
   [modèle, u, v, largeur (m), rotation, étirement vertical, altitude de la base] — la base est toujours sous le sol (aucun bord en l'air) */
const MTS = [
  // la plaine, à l'ouest puis à l'est (premier rang, au ras du talus)
  ['mont', -149, 317, 230, 0.5, 1.1, -17], ['pic', -188, 215, 125, 1.57, 1, 5.7], ['mont', -275, 130, 260, 2.1, 1.1, -10.8], ['pic', -176, 35, 140, 1.82, 1, 5.2], ['mont', -176, -45, 250, 4, 1.15, -19.6], ['pic', 137, 305, 130, -1.77, 1, 7.8], ['mont', 203, 215, 250, 3.4, 1.1, -10.9], ['pic', 273, 130, 150, -1.42, 1, 3.9], ['mont', 225, 45, 200, 1.1, 1.3, -15.5], ['mont', 266, 10, 270, 5.3, 1.15, -13.9],
  // au sud, derrière la porte
  ['mont', 0, 441, 260, 1.2, 1.2, -16.7], ['mont', -107, 360, 200, 3, 1.1, -12.2], ['mont', 109, 366, 210, 5, 1.1, -8.9],
  // le second rang, plus grand et plus loin : il bouche les cols entre les premiers
  ['mont', -330, 250, 340, 1, 1.3, -28.9], ['pic', -350, 95, 200, 1.57, 1, 12], ['mont', -340, -40, 350, 3.1, 1.3, -30.5], ['mont', 340, 270, 350, 2.2, 1.3, -30], ['pic', 360, 150, 210, -1.57, 1, 11.8], ['mont', 390, -20, 340, 0.3, 1.3, -28.5], ['pic', -180, 470, 190, 0.2, 1, 12.8], ['mont', 40, 500, 360, 4.4, 1.3, -33], ['pic', 220, 450, 180, -0.3, 1, 12.7],
  // au nord : elles recouvrent l'éperon qui monte au Col, de part et d'autre de la bouche de la caverne
  ['mont', -76, -193, 220, 0.8, 1.75, -31], ['mont', 76, -178, 230, 3.9, 1.75, -32.5], ['mont', 0, -197, 200, 2.4, 1.9, -28.2], ['mont', -150, -120, 240, 5.6, 1.6, -23.5], ['mont', 160, -120, 250, 2.2, 1.6, -29.4], ['mont', 45, -164, 170, 1.5, 1.8, -21.7], ['mont', -52, -179, 160, 4.9, 1.8, -17], ['pic', -265, -215, 160, 0.15, 1, 14.1], ['pic', 245, -160, 165, -0.2, 1, 14.6], ['mont', 84, -218, 230, 4.6, 1.6, -19.2], ['mont', 165, -262, 240, 3, 1.5, -18.5],
  // autour du Col et du Palais : leur pied est sous la mer de nuages
  ['pic', -205, -335, 190, 1.57, 1, 13.2], ['mont', -150, -455, 330, 0.7, 1.35, 0.5], ['pic', -210, -585, 180, 1.87, 1, 44], ['mont', -120, -700, 300, 2.9, 1.35, 6.4], ['mont', 150, -345, 320, 3.3, 1.35, -26.8], ['pic', 215, -470, 200, -1.57, 1, 43], ['mont', 195, -600, 330, 5.1, 1.35, 1.8], ['mont', 0, -781, 380, 1.3, 1.45, -10.4],
  // au loin dans les nuages
  ['mont', -430, -380, 420, 4, 1.4, -44.8], ['pic', -440, -620, 230, 1.57, 1, 41.5], ['mont', 440, -430, 430, 2, 1.4, -20.1], ['pic', 430, -690, 240, -1.57, 1, 41], ['pic', -260, -900, 220, 0.3, 1, 42], ['mont', 250, -920, 400, 0.4, 1.4, -11.4],
  // les chaînes de l'horizon, très loin (vues depuis le Col et le Palais)
  ['chaine', -1500, -900, 1900, 2.1, 1.5, -40], ['chaine', 1500, -700, 1900, 4, 1.5, -40], ['chaine', 0, -2200, 2200, 0.6, 1.6, -40],
];
let MT = [];
const mtIndex = L => L.map(([k, u, v, s, ry, sy, y]) => ({ k, u, v, s, ry, sy, y, c: Math.cos(ry), sn: Math.sin(ry), r: s * Math.hypot(0.5, MONTS[k].rz) }));
const mtsIndex = () => { MT = mtIndex(MTS); };
mtsIndex();
/** altitude de la surface des montagnes au-dessus du point (u, v) ; -1e9 s'il n'y en a pas */
const topOf = (L, u, v) => {
  let top = -1e9;
  for (const m of L) { const dx = u - m.u, dz = v - m.v; if (dx * dx + dz * dz > m.r * m.r) continue; const h = montagneH(m.k, (dx * m.c - dz * m.sn) / m.s, (dx * m.sn + dz * m.c) / m.s); if (h > 0.004) top = Math.max(top, m.y + h * m.s * m.sy); }
  return top;
};
function mtnTop(u, v) { return topOf(MT, u, v); }
/** vrai si une montagne recouvre le sol en ce point (rien n'y pousse) */
const underMtn = (u, v, h) => mtnTop(u, v) > h + 0.3;
/* mise au point (console) : remplace la liste des montagnes et les reconstruit */
export function ligueMonts(list) { if (list) { MTS.length = 0; MTS.push(...list); mtsIndex(); if (LS.g) mountains(LS.g); } return { MTS, mtnTop, Hh, wdPlain, riverD, ridgeD, fallK, FALLS }; }

/* ---------- côté Bourg-Pépère : la porte s'adosse à de vraies montagnes (elles remplacent l'ancienne colline du terrain) ---------- */
/* [modèle, x, z (coordonnées locales de la région), largeur, rotation, étirement vertical, altitude de la base] */
const MTS_B = [
  ['mont', 0, 363, 140, -1.57, 1.3, -14.3],   // le massif auquel la porte s'adosse : grand axe en travers, pied enterré, façade juste derrière la muraille
];
let MTB = mtIndex(MTS_B);
/** vrai si une montagne de la porte recouvre le sol en ce point (rien n'y pousse) */
/** vrai sous les montagnes de la porte, et dans la bande juste derrière la muraille (un arbre y passait ses branches à travers les battants) */
export function bourgUnderMtn(lx, lz, h) { return lz > 270 && Math.abs(lx) < 300 && ((lz > 297.5 && lz < 311 && Math.abs(lx) < 38) || topOf(MTB, lx, lz) > h + 0.3); }
function bourgMountains(group) {
  for (const o of LS.montsB) group.remove(o); LS.montsB.length = 0;
  for (const [k, x, z, sc, ry, sy, y] of MTS_B) { const m = montagne(k, sc, sy); if (!m) continue; m.position.set(A.RX + x, y, A.RZ + z); m.rotation.y = ry; m.updateMatrixWorld(); group.add(m); LS.montsB.push(m); }
}
/* mise au point (console) : remplace la liste et reconstruit */
export function bourgMonts(list) { if (list) { MTS_B.length = 0; MTS_B.push(...list); MTB = mtIndex(MTS_B); if (LS.gB) bourgMountains(LS.gB); } return { MTS_B, top: (x, z) => topOf(MTB, x, z) }; }

const W = (u, v) => A.L(LG.x + u, LG.z + v);                                       // point du monde, au sol
const Hh = (u, v) => ligueH(LG.x + u, LG.z + v);
const LS = { g: null, gB: null, monts: [], montsB: [], fx: [], vis: false, gate: null, gateIn: null, busy: false, clouds: [], whenDefs: [], flames: [], vets: [] };
export function initLigue(api) { A = api; }
const F = () => { try { return A.F() || {}; } catch (e) { return {}; } };
const npc = id => A.ADV.byId && A.ADV.byId[id];
function cine(eye, look, snap = false) { A.ADV.cine = { pos: eye.clone(), look: look.clone(), snap }; }
function endCine() { A.ADV.cine = null; A.X().snapCam && A.X().snapCam(); }
async function line(name, text) { await A.say(name, text.replace(/\{nom\}/g, A.P().cfg ? A.P().cfg.pseudo : 'toi')); }
const anim = (ms, fn) => new Promise(res => { const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); fn(k); if (k < 1) requestAnimationFrame(step); else res(); }; step(); });

/* =====================================================================
   LES HAUTES HERBES : des Pokémon rares et de très haut niveau
   ===================================================================== */
export function liguePatches() {
  const mon = A.mon, J = { time: 'jour' }, N = { time: 'nuit' };
  const plaine = [
    mon(128, 's', 'c', 1.6), mon(78, 's', 'c', 1.6), mon(112, 's', 'c', 1.4), mon(227, 's', 'c', 1.2, J), mon(164, 's', 'c', 1.4, N), mon(123, 's', 'c', 1), mon(127, 's', 'c', 1), mon(115, 's', 'c', 0.9), mon(334, 's', 'c', 1), mon(359, 's', 'u', 0.6, N),
    mon(247, 's', 'u', 0.5), mon(372, 's', 'u', 0.5), mon(611, 's', 'u', 0.5), mon(444, 's', 'u', 0.5), mon(886, 's', 'u', 0.5), mon(130, 's', 'u', 0.4), mon(143, 's', 'u', 0.3), mon(59, 's', 'u', 0.5), mon(466, 's', 'u', 0.3), mon(467, 's', 'u', 0.3),
    mon(248, 's', 'r', 0.14), mon(373, 's', 'r', 0.14), mon(612, 's', 'r', 0.14), mon(445, 's', 'r', 0.14), mon(887, 's', 'r', 0.14), mon(149, 's', 'r', 0.08), mon(376, 's', 'r', 0.08), mon(145, 's', 'r', 0.035),
  ].filter(s => s.name !== '?');
  const col = [
    mon(334, 's', 'c', 1.6), mon(277, 's', 'c', 1.2, J), mon(468, 's', 'c', 0.9), mon(700, 's', 'c', 0.9), mon(36, 's', 'c', 0.8, N), mon(282, 's', 'u', 0.6), mon(373, 's', 'u', 0.5), mon(149, 's', 'u', 0.4), mon(445, 's', 'u', 0.4), mon(248, 's', 'u', 0.4), mon(612, 's', 'u', 0.4), mon(887, 's', 'u', 0.4),
    mon(145, 's', 'r', 0.12), mon(146, 's', 'r', 0.05), mon(144, 's', 'r', 0.05), mon(380, 's', 'r', 0.03), mon(381, 's', 'r', 0.03),
  ].filter(s => s.name !== '?');
  const ok = (x, z) => !ligueBlocked(x - A.RX, z - A.RZ) && ligueWD(x - A.RX, z - A.RZ) < -0.8;
  GRASS_A.forEach(([u, v, r], i) => { const lx = LG.x + u, lz = LG.z + v; A.REGION.patches.push({ lx, lz, x: A.RX + lx, z: A.RZ + lz, r, lv: i < 3 ? [66, 70] : i < 6 ? [68, 72] : [70, 74], spawns: plaine, count: r >= 16 ? 4 : 3, ok }); });
  GRASS_B.forEach(([u, v, r]) => { const lx = LG.x + u, lz = LG.z + v; A.REGION.patches.push({ lx, lz, x: A.RX + lx, z: A.RZ + lz, r, lv: [74, 78], spawns: col, count: 3, ok }); });
  // LA Meloetta chromatique : une seule dans tout le jeu, dans les dernières hautes herbes avant le Conseil des 4. Une fois capturée (drapeau meloShiny), elle ne revient plus jamais.
  A.REGION.patches[A.REGION.patches.length - 1].unique = { spec: mon(648, 's', 'legend', 1), lv: [78, 78], done: () => !!F().meloShiny, caught: () => { F().meloShiny = true; } };
}

/* =====================================================================
   CONSTRUCTION DU DÉCOR
   ===================================================================== */
const POLY = ['lg_pk_dracaufeu', 'lg_garde', 'lg_chevalier', 'lg_sage', 'lg_ange', 'lg_cheval', 'lg_cerf', 'lg_torche', 'lg_dorique', 'lg_banniere', 'lg_brasero', 'lg_pont', 'r37', 'r39', 'o1', 'o2', 'o12', 'g11', 'g9'];
const P3 = (u, v, dy = 0) => V3(LG.x + u, Hh(u, v) + dy, LG.z + v);
const col = (u, v, r) => A.REGION.colliders.push({ x: A.RX + LG.x + u, z: A.RZ + LG.z + v, r });
const box = (u0, u1, v0, v1) => A.REGION.boxes.push({ x0: A.RX + LG.x + u0, x1: A.RX + LG.x + u1, z0: A.RZ + LG.z + v0, z1: A.RZ + LG.z + v1 });
function prop(g, name, u, v, o = {}) { const m = poly(name, o); m.position.copy(P3(u, v, o.y || 0)); if (o.abs != null) m.position.y = o.abs; g.add(m); if (o.r) col(u, v, o.r); return m; }
const once = f => { let v = null; return () => v || (v = f()); };
/** une flamme sacrée : trois lueurs qui dansent */
function flame(p, x, y, z, s = 1, cols = ['#fff1a8', '#ffb02e', '#ff5a1a']) {
  const parts = cols.map((c, i) => glow(p, x, y + i * 0.35 * s, z, c, (2.6 - i * 0.6) * s, 0.9 - i * 0.12));
  LS.flames.push({ parts, y, s, ph: Math.random() * 6 }); return parts;
}
export function buildLigue(group) {
  loadPolys(POLY);
  const g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); g.visible = false; g.userData.farLim = 1e7; scene.add(g); LS.g = g;   // farLim : visibilité gérée par ligueUpdate
  EXTRA_LANDS.push({ x: A.RX + LG.x, z: A.RZ + LG.z - 190, limX: 290, limZ: 560, heightFn: (x, z) => ligueH(x - A.RX, z - A.RZ) });
  terrain(g); water(g); bridgeA(g); flora(g); cover(g); pathTufts(g); mountains(g); caveMouths(g); suspension(g); palace(g); clouds(g);
  // la porte, vue de l'intérieur (toujours ouverte : on revient à Bourg-Pépère par là)
  { const gt = makeGate(); gt.g.position.copy(P3(GATE_IN.u, GATE_IN.v - 4)); gt.g.position.z = LG.z + GATE_IN.v; gt.g.rotation.y = Math.PI; g.add(gt.g); gt.setOpen(1); for (let i = 0; i < 8; i++) gt.lit(i, true); LS.gateIn = gt;
    for (const s of [-1, 1]) flame(g, LG.x + s * 11, gt.g.position.y + 19.4, LG.z + GATE_IN.v, 1.6); }
  gateBourg(group);
  buildSalles(A, { exitCaveA: [CAVE_A.u, CAVE_A.v + 8, 0], exitCaveB: [CAVE_B.u, CAVE_B.v - 9, Math.PI], exitPalais: [0, PALAIS.v + PALAIS.d / 2 + 5, 0], LG, flame, glow, blackout, goRoomD, placeOut, cine, endCine, line, anim, stoneTex, badgeT, emblemTex, LS });
  // sorties des salles vers la Route Victoire (aventure.js goOut)
  const out = (id, u, v, ry) => { A.ADV.doorOf[id] = { room: id, x: A.RX + LG.x + u, z: A.RZ + LG.z + v, out: { lx: LG.x + u, lz: LG.z + v }, ry }; };
  out('victoireA', CAVE_A.u, CAVE_A.v + 8, 0); out('victoireB', CAVE_B.u, CAVE_B.v - 9, Math.PI); out('ligue0', 0, PALAIS.v + PALAIS.d / 2 + 5, 0);
  return g;
}

/* ---------- le terrain ---------- */
function terrain(g) {
  const SW = 540, SD = 1080, NX = 216, NZ = 432, cu = 0, cv = -190, row = NX + 1;
  const geo = new THREE.PlaneGeometry(SW, SD, NX, NZ); geo.rotateX(-Math.PI / 2);
  const P = geo.attributes.position, n = P.count, cols = new Float32Array(n * 3), grav = new Float32Array(n), hs = new Float32Array(n), us = new Float32Array(n), vs = new Float32Array(n), c = new THREE.Color();
  MESH = true; for (let i = 0; i < n; i++) { const u = P.getX(i) + cu, v = P.getZ(i) + cv; us[i] = u; vs[i] = v; hs[i] = Hh(u, v); P.setXYZ(i, LG.x + u, hs[i], LG.z + v); } MESH = false;
  const C = h => new THREE.Color(h);
  // les verts tendres du reste de la région (plus de vert fluo uni) ; des nappes de trèfle plus sombres et des clairières dorées
  const g1 = C('#80b65c'), g2 = C('#6ca553'), g3 = C('#a9c978'), clover = C('#4f8c3e'), dry = C('#b9c27c'), dirt = C('#c9a36a'), rockA = C('#b5a88d'), rockB = C('#93856d'), rockC = C('#d3c7ad'), rk = new THREE.Color(), moss = C('#6a9a4a'), snow = C('#f4f8ff'), sand = C('#d8c89a'), pave = C('#d9d0bb'), tall = C('#2f6b2a'), bloom = C('#b9dc72'), deep = C('#2f5a5a'), scrub = C('#45763a');
  for (let i = 0; i < n; i++) {
    const u = us[i], v = vs[i], h = hs[i], ix = i % row, iz = (i / row) | 0;
    const hl = hs[iz * row + Math.max(0, ix - 1)], hr = hs[iz * row + Math.min(NX, ix + 1)], hu = hs[Math.max(0, iz - 1) * row + ix], hd = hs[Math.min(NZ, iz + 1) * row + ix];
    const slope = Math.hypot(hr - hl, hd - hu) / 5, south = v > -200, wd = south ? wdPlain(u, v) : ridgeD(u, v);
    const nn = 0.5 + 0.5 * fbm(u * 0.05 + 7, v * 0.05, 2), big = 0.5 + 0.5 * fbm(u * 0.012 + 40, v * 0.012, 2);
    c.copy(g1).lerp(g2, smooth(0.3, 0.7, nn)).lerp(g3, smooth(0.45, 0.75, big) * 0.6);
    const pat = 0.5 + 0.5 * fbm(u * 0.035 + 21, v * 0.035 - 8, 3); c.lerp(clover, smooth(0.6, 0.85, pat) * 0.55).lerp(dry, smooth(0.3, 0.12, pat) * 0.35);
    if (!south) c.lerp(bloom, 0.35);
    const pd = lineD(u, v, south ? PATH_A : PATH_B); grav[i] = gravW(u, v, h); if (pd < 4.5 && wd < 0) c.lerp(dirt, smooth(4.5, 2.2, pd) * 0.3);   // sous le gravier (nuanceur) : un peu de terre pour la lisière
    if (south) { if (Math.hypot(u, v - 286) < 14 || Math.hypot(u, v + 88) < 12) c.lerp(pave, 0.8 - 0.15 * nn); }
    else if (Math.hypot(u - PLATEAU[0], v - PLATEAU[1]) < PLATEAU[2] + 1) c.lerp(pave, 0.88 - 0.15 * nn);
    const gd = discD(u, v, south ? GRASS_A : GRASS_B); if (gd < 1.5) c.lerp(tall, smooth(1.5, -2, gd) * 0.7);
    if (wd > 0.5) {
      // collines : de l'herbe un peu plus sombre ; la roche (sans bandes) n'apparaît que sur les pentes raides
      c.lerp(moss, smooth(0.5, 8, wd) * 0.45 * (1 - smooth(120, 170, h)));
      // des touffes plus sombres et des plaques sèches, plus marquées dans les pentes : de loin la colline n’est plus un aplat
      const hk = smooth(0.5, 6, wd) * (1 - smooth(150, 176, h)), sc = 0.5 + 0.5 * fbm(u * 0.16 + 3, v * 0.16 - 11, 2);
      c.lerp(scrub, smooth(0.5, 0.78, sc) * (0.3 + smooth(0.5, 1.3, slope) * 0.3) * hk).lerp(dry, smooth(0.32, 0.12, sc) * 0.35 * hk);
      const band = rk.copy(rockA).lerp(rockB, nn), cliff = south ? fallK(u, v) : 0;
      c.lerp(band, smooth(0.5, 5, wd) * Math.max(smooth(1.05, 1.7, slope) * 0.75 * smooth(0.25, 0.6, nn), smooth(1.2, 2.2, slope) * cliff * 0.9));
      c.lerp(rockC, smooth(1.6, 2.6, slope) * 0.2);
    }
    if (h > 176) c.lerp(snow, smooth(176, 200, h) * (1 - smooth(0.9, 1.8, slope) * 0.6));
    if (south) { const rd = riverD(u, v); if (rd < 7.5) c.lerp(sand, smooth(7.5, 4.5, rd)); if (rd < 1) c.lerp(deep, 0.5); }
    cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(cols, 3)); geo.setAttribute('gravel', new THREE.BufferAttribute(grav, 1)); geo.computeVertexNormals(); geo.computeBoundingSphere();
  // la même herbe douce que le reste de la région (une tache tous les ~20 m), + le gravier scanné des routes avec sa lisière fondue
  const dt = softGrassTex().clone(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(SW / 22, SD / 22); dt.needsUpdate = true;
  let mat = antiTile(new THREE.MeshStandardMaterial({ vertexColors: true, map: dt, roughness: 1 }), { taille: 26 }); if (A.gravelMat) mat = A.gravelMat(mat); mat.userData.toon = true;
  const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m);
}

/** part de gravier (0 → 1) du chemin de la Route Victoire et du Col : largeur qui ondule, jamais sur les dalles, le pont ni dans l'eau */
function gravW(u, v, h) {
  const south = v > -200, wb = fbm(u * 0.14 + 7, v * 0.14, 2) * 1.4;
  let w = smooth(4.4, 1.4, lineD(u, v, south ? PATH_A : PATH_B) + wb);
  if (w <= 0) return 0;
  if (south) { if (riverD(u, v) < 3 || onBridgeA(u, v)) return 0; w *= smooth(14.5, 17, Math.hypot(u, v - 286)) * smooth(12.5, 15, Math.hypot(u, v + 88)); }
  else { if (onBridgeB(u, v) || v < -386) return 0; }
  return w;
}

/* ---------- l'eau : la rivière, le lac, les cascades ---------- */
const waterTex = once(() => { const t = canvasTex(128, 256, (c, W, H) => { c.fillStyle = '#3f9fd8'; c.fillRect(0, 0, W, H); const R = rng(5); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(255,255,255,${0.08 + R() * 0.2})`; c.fillRect(R() * W, R() * H, 2 + R() * 5, 14 + R() * 40); } for (let i = 0; i < 30; i++) { c.fillStyle = `rgba(20,70,130,${0.1 + R() * 0.15})`; c.fillRect(R() * W, R() * H, 3 + R() * 6, 20 + R() * 40); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const fallTex = once(() => { const t = canvasTex(128, 256, (c, W, H) => { c.fillStyle = '#bfe6ff'; c.fillRect(0, 0, W, H); const R = rng(9); for (let i = 0; i < 160; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.6})`; c.fillRect(R() * W, R() * H, 1 + R() * 4, 20 + R() * 70); } for (let i = 0; i < 40; i++) { c.fillStyle = `rgba(70,150,220,${0.15 + R() * 0.25})`; c.fillRect(R() * W, R() * H, 2 + R() * 4, 30 + R() * 60); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
function ribbon(pts, half, mat, vScale = 10) {
  const pos = [], uv = [], idx = []; let L = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], p = pts[i]; let tx = b[0] - a[0], tz = b[2] - a[2]; const tl = Math.hypot(tx, tz) || 1; tx /= tl; tz /= tl;
    if (i) L += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1], p[2] - pts[i - 1][2]);
    pos.push(p[0] - tz * half, p[1], p[2] + tx * half, p[0] + tz * half, p[1], p[2] - tx * half); uv.push(0, L / vScale, 1, L / vScale);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.userData.noToon = true; return m;
}
function water(g) {
  const wt = waterTex().clone(); wt.needsUpdate = true; wt.repeat.set(1, 1);
  const wm = new THREE.MeshStandardMaterial({ map: wt, color: '#d8f2ff', transparent: true, opacity: 0.86, roughness: 0.18, metalness: 0.1, side: THREE.DoubleSide });
  const curve = new THREE.CatmullRomCurve3([[-134, 98], ...RIVER, [124, 92]].map(([u, v]) => V3(LG.x + u, WATER_Y, LG.z + v)));
  g.add(ribbon(curve.getPoints(120).map(p => [p.x, p.y, p.z]), 7.4, wm, 14));
  const lt = waterTex().clone(); lt.needsUpdate = true; lt.repeat.set(3, 1.5);
  const lm = new THREE.MeshStandardMaterial({ map: lt, color: '#c8ecff', transparent: true, opacity: 0.88, roughness: 0.15, metalness: 0.1 });
  const lake = new THREE.Mesh(new THREE.CircleGeometry(LAKE[2] + 8, 48).rotateX(-Math.PI / 2), lm); lake.position.set(LG.x + LAKE[0], WATER_Y + 0.02, LG.z + LAKE[1]); lake.userData.noToon = true; g.add(lake);
  const pool = new THREE.Mesh(new THREE.CircleGeometry(13, 32).rotateX(-Math.PI / 2), lm); pool.position.set(LG.x - 130, WATER_Y + 0.02, LG.z + 98); pool.userData.noToon = true; g.add(pool);
  LS.fx.push(dt => { wt.offset.y -= dt * 0.16; lt.offset.y -= dt * 0.03; lt.offset.x += dt * 0.012; });
  // les cascades : un ruban d'eau qui dévale les strates de la falaise
  const ft = fallTex(); const fm = new THREE.MeshBasicMaterial({ map: ft, transparent: true, opacity: 0.93, side: THREE.DoubleSide, depthWrite: false });
  LS.fx.push(dt => { ft.offset.y += dt * 0.9; });
  const fall = (u0, v0, du, dv, w, up = 64) => {
    const L = Math.hypot(du, dv); du /= L; dv /= L; const pts = [];
    for (let s = -1.5; s < 70; s += 1.25) { const u = u0 + du * s, v = v0 + dv * s, h = Math.max(Hh(u, v), Hh(u + du * 1.25, v + dv * 1.25) - 0.6, Hh(u - du * 1.25, v - dv * 1.25) - 0.6, WATER_Y) + 0.5; pts.push([LG.x + u, h, LG.z + v]); if (h - WATER_Y > up) break; }
    g.add(ribbon(pts, w / 2, fm, 11));
    // l'écume et la brume au pied
    const base = V3(LG.x + u0, WATER_Y + 0.6, LG.z + v0), foam = [];
    for (let i = 0; i < 7; i++) foam.push(glow(g, base.x + (i - 3) * w / 7, base.y, base.z, '#ffffff', 3.5 + (i % 3) * 1.4, 0.5));
    const mist = glow(g, base.x + du * 2, base.y + 4, base.z + dv * 2, '#d8f0ff', w * 2.6, 0.22);
    LS.fx.push((dt, t) => { foam.forEach((f, i) => { f.position.y = base.y + Math.abs(Math.sin(t * 3.1 + i * 1.7)) * 1.2; f.material.opacity = 0.35 + 0.25 * Math.sin(t * 4 + i); }); mist.material.opacity = 0.18 + 0.06 * Math.sin(t * 0.8); });
  };
  for (const [u0, v0, du, dv, w] of FALLS) fall(u0, v0, du, dv, w, 30);   // la source de la rivière et le cirque du lac
}

/* ---------- le pont de rondins des plaines ---------- */
function bridgeA(g) {
  const [a, b] = BRIDGE_A, du = b[0] - a[0], dv = b[1] - a[1], len = Math.hypot(du, dv), yaw = Math.atan2(du, dv), mu = (a[0] + b[0]) / 2, mv = (a[1] + b[1]) / 2;
  const B = new THREE.Group(); B.position.set(LG.x + mu, DECK_A, LG.z + mv); B.rotation.y = yaw; g.add(B);
  // un grand pont de bois en dos d'âne (modèle 3D « Small Bridge », Quaternius, CC0), étiré à la largeur du chemin
  const dark = M('#573820', { roughness: 0.9 }), KY = 2, wb = woodBridge(len, 5.6, KY); B.add(wb.g);
  for (const z of [-len / 2 + 5, 0, len / 2 - 5]) for (const s of [-1, 1]) { const top = 1.1 * KY * (1 - (z / (len / 2)) ** 2) - 0.5; cyl(B, 0.38, 0.44, 6.4 + top, dark, s * 2.4, (top - 6.4) / 2, z, 8); }
  A.addFloor(A.RX + LG.x + mu, A.RZ + LG.z + mv, yaw, 2.8, len / 2, DECK_A + wb.top, wb.rise);   // tablier arqué
  bridgeEnds(B, { wx: A.RX + LG.x + mu, wz: A.RZ + LG.z + mv, yaw, half: len / 2, hw: 2.8, y0: wb.top, yWorld: DECK_A + wb.top, ground: (x, z) => Hh(x - A.RX - LG.x, z - A.RZ - LG.z) });   // culées et rampes : le pont touche terre
}

/* ---------- arbres, buissons, fleurs, rochers ---------- */
function flora(g) {
  const R = rng(2026), trees = [], small = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const mat = (x, y, z, ry, s) => { e.set(0, ry, 0); q.setFromEuler(e); return m4.compose(V3(x, y, z), q, V3(s, s, s)).clone(); };
  const flat = (u, v) => Math.abs(Hh(u + 1.6, v) - Hh(u - 1.6, v)) + Math.abs(Hh(u, v + 1.6) - Hh(u, v - 1.6)) < 1.5;
  const put = (type, u, v, k = 1) => { if (underMtn(u, v, Hh(u, v) + (type === 'bush' || type === 'fern' || type === 'bloom' || type === 'wisp' ? 0 : 2.5))) return false; const n = pickNature(type, R); if (!n) return false; const it = { name: n.name, m: mat(LG.x + u, Hh(u, v) - 0.12, LG.z + v, R() * TAU, n.k * k) }; if (['broad', 'pine', 'mystic', 'jungle', 'dead'].includes(type)) trees.push(it); else { if (!small.has(n.name)) small.set(n.name, []); small.get(n.name).push(it.m); } return true; };
  // les plaines : de grands arbres au pied des falaises et sur les corniches, quelques-uns dans les prés
  for (let i = 0, t = 0; i < 300 && t < 9000; t++) {
    const u = -170 + R() * 350, v = -108 + R() * 420, wd = wdPlain(u, v), rd = riverD(u, v);
    if (rd < 4 || !flat(u, v)) continue;
    if (wd > 1.5 && wd < 40) { if (put(R() < 0.6 ? 'broad' : 'pine', u, v, 0.9 + R() * 0.7)) i++; }
    else if (wd < -4 && lineD(u, v, PATH_A) > 7 && connD(u, v) > 7 && discD(u, v, GRASS_A) > 2 && Math.hypot(u, v - 286) > 16 && Math.hypot(u, v + 88) > 14 && R() < 0.1) { if (put('broad', u, v, 0.9 + R() * 0.5)) { col(u, v, 0.8); i++; } }
  }
  // des bosquets sur les pentes douces des collines, et des buissons et fougères qui les habillent
  const slopeOk = (u, v, m) => Math.abs(Hh(u + 1.6, v) - Hh(u - 1.6, v)) + Math.abs(Hh(u, v + 1.6) - Hh(u, v - 1.6)) < m;
  for (let i = 0, t = 0; i < 220 && t < 9000; t++) {
    const u = -175 + R() * 360, v = -108 + R() * 420, wd = wdPlain(u, v);
    if (wd < 3 || wd > 70 || riverD(u, v) < 6 || fallK(u, v) > 0.2 || !slopeOk(u, v, 2.6)) continue;
    const c = R(); if (put(c < 0.5 ? 'broad' : c < 0.85 ? 'pine' : 'mystic', u, v, 0.85 + R() * 0.6)) i++;
  }
  for (let i = 0, t = 0; i < 950 && t < 16000; t++) {
    const u = -175 + R() * 360, v = -108 + R() * 420, wd = wdPlain(u, v);
    if (wd < 0.8 || wd > 60 || riverD(u, v) < 6 || !slopeOk(u, v, 4.6)) continue;
    const k = R(); if (put(k < 0.45 ? 'bush' : k < 0.8 ? 'fern' : 'bloom', u, v, 0.9 + R() * 0.7)) i++;
  }
  // des rochers à moitié enterrés sur les collines et quelques-uns dans les prés : le relief a l’air naturel de loin
  for (let i = 0, t = 0; i < 240 && t < 9000; t++) {
    const u = -180 + R() * 370, v = -108 + R() * 420, wd = wdPlain(u, v); if (wd < 2 || riverD(u, v) < 5 || fallK(u, v) > 0.2 || slopeOk(u, v, 1.2) || !slopeOk(u, v, 7)) continue;
    if (put("rock", u, v, 0.7 + R() * 1.4)) { i++; if (R() < 0.5) put(R() < 0.6 ? "bush" : "fern", u + (R() - 0.5) * 3, v + (R() - 0.5) * 3, 0.9 + R() * 0.5); }
  }
  for (let i = 0, t = 0; i < 60 && t < 3000; t++) { const u = -110 + R() * 230, v = -106 + R() * 414; if (wdPlain(u, v) > -2 || riverD(u, v) < 4 || lineD(u, v, PATH_A) < 5 || discD(u, v, GRASS_A) < 1.5 || Math.hypot(u, v - 286) < 18 || Math.hypot(u, v + 88) < 16) continue; const k = 0.4 + R() * 0.6; if (put("rock", u, v, k)) { col(u, v, 0.4 + k * 0.5); i++; } }
  // sapins accrochés au massif
  for (let i = 0, t = 0; i < 90 && t < 4000; t++) { const u = -200 + R() * 400, v = -250 + R() * 150; if (!flat(u, v) || Hh(u, v) > 172) continue; if (put('pine', u, v, 1 + R() * 0.8)) i++; }
  // fleurs, fougères, buissons, cailloux dans les prés
  for (let i = 0, t = 0; i < 950 && t < 12000; t++) {
    const u = -110 + R() * 230, v = -106 + R() * 414, wd = wdPlain(u, v); if (wd > -0.8 || riverD(u, v) < 2 || lineD(u, v, PATH_A) < 3 || discD(u, v, GRASS_A) < 0) continue;
    const k = R(); if (put(k < 0.55 ? 'bloom' : k < 0.78 ? 'fern' : k < 0.92 ? 'wisp' : 'bush', u, v, 0.8 + R() * 0.6)) i++;
  }
  // une couronne de fleurs autour de chaque carré de hautes herbes : on les repère de loin
  for (const [gu, gv, gr] of GRASS_A) for (let j = 0; j < 46; j++) { const a = j / 46 * TAU + R() * 0.1, r = gr + 1.2 + R() * 2.2, u = gu + Math.cos(a) * r, v = gv + Math.sin(a) * r; if (wdPlain(u, v) > -0.8 || riverD(u, v) < 2 || lineD(u, v, PATH_A) < 3) continue; put(R() < 0.8 ? 'bloom' : 'fern', u, v, 0.9 + R() * 0.5); }
  // le Col de l'Émerveillement : une crête couverte de fleurs
  for (let i = 0, t = 0; i < 700 && t < 9000; t++) {
    const u = -50 + R() * 100, v = -402 + R() * 116, d = ridgeD(u, v); if (d > -0.6 || lineD(u, v, PATH_B) < 2.2 || discD(u, v, GRASS_B) < 0 || Math.hypot(u, v + 298) < 6) continue;
    const k = R(); if (put(k < 0.74 ? 'bloom' : k < 0.9 ? 'fern' : 'bush', u, v, 0.8 + R() * 0.7)) i++;
  }
  // parterres du plateau, de part et d'autre de l'allée
  for (let i = 0, t = 0; i < 260 && t < 4000; t++) { const a = R() * TAU, r = 30 + R() * 30, u = PLATEAU[0] + Math.cos(a) * r, v = PLATEAU[1] + Math.sin(a) * r; if (Math.abs(u) < 16 || v < -552 || (Math.abs(u) < 25 && v < -519) || Math.hypot(u - PLATEAU[0], v - PLATEAU[1]) > PLATEAU[2] - 2) continue; if (put(R() < 0.8 ? 'bloom' : 'bush', u, v, 0.9 + R() * 0.6)) i++; }
  if (trees.length) lodTrees(g, trees);
  for (const [name, list] of small) { const src = NATURE[name]; if (!src) continue; for (const p of src.parts) { const im = new THREE.InstancedMesh(p.geo, p.mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = false; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); } }
  // (plus de gros rochers au pied des collines : ils barraient l'accès aux prés)
}

/* ---------- le tapis végétal : herbe, trèfle, fleurs, fougères jusque sur les collines (Plants Asset Set) ----------
   Rangé en carrés de 64 m (une InstancedMesh par modèle et par carré) : seuls les carrés proches et dans le champ sont dessinés.
   Les instances sont mélangées : en qualité Basse, on n'en dessine qu'une partie (la répartition reste uniforme). */
const COVER = { chunks: [], k: -1 };
function cover(g) {
  const R = rng(4242), CHK = 64, chunks = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), up = V3(0, 1, 0), nv = V3(), sv = V3(), pv = V3();
  const slope = (u, v) => Math.abs(Hh(u + 1.4, v) - Hh(u - 1.4, v)) + Math.abs(Hh(u, v + 1.4) - Hh(u, v - 1.4));
  const put = (type, u, v, s, tilt = 0.6) => {
    const h = Hh(u, v); if (underMtn(u, v, h)) return;
    const n = pickNature(type, R); if (!n) return;
    nv.set(Hh(u - 1, v) - Hh(u + 1, v), 2, Hh(u, v - 1) - Hh(u, v + 1)).normalize(); nv.lerp(up, 1 - tilt).normalize();   // un peu couchée selon la pente
    q.setFromUnitVectors(up, nv).multiply(qy.setFromAxisAngle(up, R() * TAU)); const k = n.k * s;
    m4.compose(pv.set(LG.x + u, h - 0.1, LG.z + v), q, sv.set(k, k * (0.85 + R() * 0.3), k));
    const ck = Math.floor(u / CHK) + ',' + Math.floor(v / CHK); let c = chunks.get(ck); if (!c) chunks.set(ck, c = { u: (Math.floor(u / CHK) + 0.5) * CHK, v: (Math.floor(v / CHK) + 0.5) * CHK, by: new Map() });
    if (!c.by.has(n.name)) c.by.set(n.name, []); c.by.get(n.name).push(m4.clone());
  };
  // où pousse le tapis : partout où le sol est de l'herbe (prés, bords du chemin, collines), pas sur la roche nue, la neige, l'eau ni le chemin
  const ok = (u, v) => {
    const south = v > -200; if (!south && v > -296) return false;
    const h = Hh(u, v); if (h > 172 || slope(u, v) > 6.5) return false;
    if (south) { if (riverD(u, v) < 2.5 || lineD(u, v, PATH_A) < 3.6 || discD(u, v, GRASS_A) < 0.5 || Math.hypot(u, v - 286) < 15 || Math.hypot(u, v + 88) < 13 || Math.hypot(u, v + 106) < 9) return false; if (fallK(u, v) > 0.35 && wdPlain(u, v) > 0) return false; }
    else { if (ridgeD(u, v) > -0.4 || lineD(u, v, PATH_B) < 3.2 || discD(u, v, GRASS_B) < 0.5 || Math.hypot(u - PLATEAU[0], v - PLATEAU[1]) < PLATEAU[2] + 1 || onBridgeB(u, v)) return false; }
    return true;
  };
  const zones = [[-185, 190, -110, 312, 26000], [-60, 60, -404, -296, 2600], [-185, 190, -110, 312, 16000, 1]];   // [u0, u1, v0, v1, essais, collines seulement]
  for (const [u0, u1, v0, v1, N, hill] of zones) for (let i = 0; i < N; i++) {
    const u = u0 + R() * (u1 - u0), v = v0 + R() * (v1 - v0); if ((hill && wdPlain(u, v) < 1.5) || !ok(u, v)) continue;
    const steep = slope(u, v) > 2.9; if (steep) { const y = R(); if (y < 0.55) put("herbe", u, v, 1.6 + R() * 0.9, 0.35); else if (y < 0.8) put("fern", u, v, 1 + R() * 0.6, 0.3); else if (y < 0.9) put("wisp", u, v, 1 + R() * 0.5, 0.3); continue; }   // pentes raides : grosses touffes plus espacées
    const walk = (v > -200 ? wdPlain(u, v) : ridgeD(u, v)) < 0, fl = 0.5 + 0.5 * fbm(u * 0.03 + 3, v * 0.03 - 17, 2), cl = 0.5 + 0.5 * fbm(u * 0.035 + 21, v * 0.035 - 8, 3), x = R();
    // les fleurs poussent en nappes (là où le bruit est haut), le trèfle dans les creux sombres, l'herbe partout
    if (fl > 0.66 && x < 0.45) put(R() < 0.75 ? 'bloom' : 'fleurs', u, v, 0.8 + R() * 0.5);
    else if (cl > 0.62 && x < 0.5) { for (let j = 0; j < 3; j++) put('trefle', u + (R() - 0.5) * 2.2, v + (R() - 0.5) * 2.2, 3.2 + R() * 2.4, 0.9); }
    else if (x < 0.06) put('fern', u, v, 0.8 + R() * 0.5);
    else if (x < 0.085 && !walk) put('wisp', u, v, 0.8 + R() * 0.4);
    else if (x < 0.095 && !walk) put('framboise', u, v, 0.9 + R() * 0.4);
    else put('herbe', u, v, walk ? 0.85 + R() * 0.45 : 1.15 + R() * 0.7);
  }
  const all = []; for (const c of chunks.values()) {
    const cg = new THREE.Group(); cg.userData.cu = c.u; cg.userData.cv = c.v; g.add(cg);
    for (const [name, list] of c.by) {
      const src = NATURE[name]; if (!src) continue;
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }   // mélangées : en Basse on coupe la fin sans faire de trou
      for (const p of src.parts) { const im = new THREE.InstancedMesh(p.geo, p.mat, list.length); list.forEach((mm, i) => im.setMatrixAt(i, mm)); im.castShadow = false; im.receiveShadow = true; im.userData.noFloor = true; im.userData.foliage = true; im.userData.full = list.length; im.computeBoundingSphere(); cg.add(im); all.push(im); }
    }
    COVER.chunks.push(cg);
  }
  COVER.all = all;
}
/* ---------- pose des montagnes 3D (liste MTS, plus haut) ---------- */
function mountains(g) {
  for (const o of LS.monts) g.remove(o); LS.monts.length = 0;
  for (const [k, u, v, sc, ry, sy, y] of MTS) { const m = montagne(k, sc, sy); if (!m) continue; m.position.set(LG.x + u, y, LG.z + v); m.rotation.y = ry; m.updateMatrixWorld(); g.add(m); LS.monts.push(m); }
}
/** chaque image (Route Victoire à l'écran) : carrés lointains masqués ; densité selon la qualité graphique */
function coverUpdate() {
  const k = G.quality === 'basse' ? 0.5 : G.quality === 'normale' ? 0.75 : 1;
  if (k !== COVER.k) { COVER.k = k; for (const im of COVER.all || []) im.count = Math.ceil(im.userData.full * k); }
  const cu = camera.position.x - A.RX - LG.x, cv = camera.position.z - A.RZ - LG.z, far = G.quality === 'basse' ? 230 : 330;
  for (const cg of COVER.chunks) cg.visible = Math.hypot(cg.userData.cu - cu, cg.userData.cv - cv) < far;
}
/* ---------- les touffes basses au bord du chemin (« Stylised Low Poly Grass & Ground Cover », comme sur les routes) ---------- */
async function pathTufts(g) {
  const gl = await new GLTFLoader().loadAsync('assets/sol/couvre-sol/scene.gltf').catch(() => null); if (!gl) return;
  gl.scene.updateMatrixWorld(true); const parts = []; let map = null;
  gl.scene.traverse(o => { if (!o.isMesh) return; map = map || o.material.map; const geo = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
    geo.computeBoundingBox(); const b = geo.boundingBox; geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); parts.push({ geo, size: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) }); });
  const big = parts.filter(p => p.size > 0.9), small = parts.filter(p => p.size <= 0.9); if (!big.length || !small.length) return;
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  const mat = new THREE.MeshStandardMaterial({ map, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 }); mat.color.setRGB(4.4, 2.6, 2.7); mat.userData.foliage = true;   // la texture est très sombre : ramenée au vert du gazon
  const R = rng(919), lists = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), up = V3(0, 1, 0), nv = V3(), sv = V3(), pv = V3();
  const put = (part, u, v, s) => {
    if ((v > -200 && (riverD(u, v) < 2.5 || onBridgeA(u, v))) || (v <= -200 && (onBridgeB(u, v) || v < -386))) return;
    nv.set(Hh(u - 1, v) - Hh(u + 1, v), 2, Hh(u, v - 1) - Hh(u, v + 1)).normalize(); q.setFromUnitVectors(up, nv).multiply(qy.setFromAxisAngle(up, R() * TAU));
    m4.compose(pv.set(LG.x + u, Hh(u, v) + 0.02, LG.z + v), q, sv.set(s, s * (0.8 + R() * 0.5), s)); if (!lists.has(part)) lists.set(part, []); lists.get(part).push(m4.clone());
  };
  for (const line of [PATH_A, PATH_B]) for (let k = 0; k < line.length - 1; k++) {
    const [ax, az] = line[k], [bx2, bz] = line[k + 1], L = Math.hypot(bx2 - ax, bz - az), tx = (bx2 - ax) / L, tz = (bz - az) / L;
    for (let t = 0; t < L; t += 0.6) for (const side of [-1, 1]) {
      if (R() > 0.8) continue;
      const off = side * (3.1 + (R() - 0.45) * 2), u = ax + tx * t - tz * off + (R() - 0.5) * 0.7, v = az + tz * t + tx * off + (R() - 0.5) * 0.7, w = gravW(u, v);
      if (w < 0.05 || w > 0.9) continue;
      if (R() < 0.5) put(big[Math.floor(R() * big.length)], u, v, 0.45 + R() * 0.45); else put(small[Math.floor(R() * small.length)], u, v, 1.2 + R() * 0.9);
    }
  }
  for (const [part, list] of lists) { const im = new THREE.InstancedMesh(part.geo, mat, list.length); list.forEach((mm, i) => im.setMatrixAt(i, mm)); im.receiveShadow = true; im.userData.noFloor = true; im.computeBoundingSphere(); g.add(im); }
}

/* ---------- la porte blindée aux huit badges ---------- */
const armorTex = once(() => { const t = canvasTex(256, 512, (c, W, H) => { c.fillStyle = '#4c5662'; c.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 64) { c.fillStyle = 'rgba(0,0,0,.28)'; c.fillRect(0, y + 60, W, 4); c.fillStyle = 'rgba(255,255,255,.07)'; c.fillRect(0, y, W, 3); } for (let x = 0; x < W; x += 64) { c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(x + 61, 0, 3, H); } c.fillStyle = '#2c333c'; for (let y = 12; y < H; y += 64) for (let x = 12; x < W; x += 64) { c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); c.beginPath(); c.arc(x + 40, y + 40, 5, 0, TAU); c.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const stoneTex = once(() => { const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#958d7e'; c.fillRect(0, 0, W, H); const R = rng(21); for (let y = 0; y < H; y += 32) for (let x = (y / 32 % 2) * 32 - 32; x < W; x += 64) { const v = 130 + R() * 40; c.fillStyle = `rgb(${v + 12},${v + 6},${v - 6})`; c.fillRect(x + 2, y + 2, 60, 28); } c.fillStyle = 'rgba(40,60,30,.12)'; for (let i = 0; i < 30; i++) c.fillRect(R() * W, R() * H, 20 + R() * 30, 6); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const titleTex = once(() => canvasTex(1024, 192, (c, W, H) => { c.fillStyle = '#3a342c'; c.fillRect(0, 0, W, H); c.strokeStyle = '#d9b24a'; c.lineWidth = 10; c.strokeRect(10, 10, W - 20, H - 20); c.fillStyle = '#f2d06a'; c.font = 'bold 104px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('LIGUE  POKÉMON', W / 2, H / 2 + 6); }));
const badgeTex = []; const loaderT = new THREE.TextureLoader();
const badgeT = i => badgeTex[i] || (badgeTex[i] = (() => { const t = loaderT.load(BADGES[i].img); t.colorSpace = THREE.SRGBColorSpace; return t; })());
function makeGate() {
  const g = new THREE.Group();
  const st = stoneTex(), mk = (rx, ry) => { const t = st.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map: t, color: '#d8d2c4', roughness: 0.95 }); };
  const stone = mk(2, 4), wall = mk(4, 2.4), dark = M('#5f594f', { roughness: 0.95 }), gold = M('#d9b24a', { metalness: 0.3, roughness: 0.35, emissive: '#6a4a00', emissiveIntensity: 0.35 });
  const at = armorTex().clone(); at.needsUpdate = true; at.repeat.set(1.6, 1.3);
  const steel = new THREE.MeshStandardMaterial({ map: at, color: '#c6d0dc', metalness: 0.15, roughness: 0.5 });
  for (const s of [-1, 1]) {
    bx(g, 8, 19, 6.6, stone, s * 11, 7.5, 0); bx(g, 9.2, 1.2, 7.8, dark, s * 11, 17.6, 0);
    for (let i = -1; i <= 1; i++) bx(g, 1.9, 1.7, 7.8, dark, s * 11 + i * 3.6, 19, 0);
    bx(g, 2.2, 0.5, 2.2, gold, s * 11, 18.4, 0); cyl(g, 1.0, 0.7, 0.8, dark, s * 11, 19, 0, 10);                 // la vasque de la flamme
    bx(g, 18, 13, 4, wall, s * 23.5, 4.5, -0.6); bx(g, 18.4, 0.9, 4.8, dark, s * 23.5, 11.3, -0.6);
    for (let i = -2; i <= 2; i++) bx(g, 1.8, 1.3, 4.8, dark, s * 23.5 + i * 3.8, 12.3, -0.6);
    bx(g, 0.5, 15, 0.5, gold, s * 7.1, 5.5, 3.2);                                                                  // montants dorés
  }
  bx(g, 14.6, 4.6, 6, dark, 0, 14.3, 0); bx(g, 15.2, 0.5, 6.6, gold, 0, 11.85, 0);
  { const pl = new THREE.Mesh(new THREE.PlaneGeometry(12.4, 2.4), new THREE.MeshStandardMaterial({ map: titleTex(), roughness: 0.6, emissive: '#ffffff', emissiveMap: titleTex(), emissiveIntensity: 0.25 })); pl.position.set(0, 14.3, 3.02); g.add(pl); }
  // derrière les battants : un tunnel sombre peint en perspective, collé à la porte (plus loin, la colline passait devant et l’ouverture paraissait verte)
  { const dk = new THREE.Mesh(new THREE.PlaneGeometry(14.2, 13.4), new THREE.MeshBasicMaterial({ map: tunnelTex(), fog: false })); dk.position.set(0, 5.5, 0.02); dk.userData.noToon = true; g.add(dk); }
  const light = glow(g, 0, 5.4, 0.3, '#fff2c0', 12, 0), light2 = glow(g, 0, 5.4, 1.5, '#ffe9a0', 30, 0);
  const medals = [], leaves = [-1, 1].map(s => {
    const L = new THREE.Group(); L.position.set(s * 3.52, 0, 0.5); g.add(L);
    bx(L, 7, 12, 0.9, steel, 0, 6, 0);
    for (const y of [0.5, 6, 11.5]) bx(L, 7.06, 0.4, 1.02, gold, 0, y, 0);
    bx(L, 0.4, 12, 1.02, gold, -s * 3.3, 6, 0); bx(L, 0.3, 12, 1.0, dark, s * 3.36, 6, 0);
    return L;
  });
  for (let i = 0; i < 8; i++) {
    const L = leaves[i < 4 ? 0 : 1], k = i % 4, x = (k % 2 ? 1.6 : -1.6), y = k < 2 ? 8.7 : 3.3;
    const bg = cyl(L, 1.42, 1.42, 0.14, dark, x, y, 0.5, 28); bg.rotation.x = Math.PI / 2;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.13, 8, 32), gold); ring.position.set(x, y, 0.56); L.add(ring);
    const md = new THREE.Mesh(new THREE.CircleGeometry(1.2, 32), new THREE.MeshStandardMaterial({ map: badgeT(i), transparent: true, alphaTest: 0.05, roughness: 0.4, emissive: '#ffffff', emissiveMap: badgeT(i), emissiveIntensity: 0, color: '#6c6c6c' })); md.position.set(x, y, 0.6); md.userData.noToon = true; L.add(md);
    const halo = glow(L, x, y, 0.7, BADGES[i].col, 4.6, 0);
    medals.push({ md, halo });
  }
  const api = { g, leaves, medals, lights: [light, light2], k: 0,
    setOpen(k) { api.k = k; leaves[0].position.x = -(3.52 + k * 6.7); leaves[1].position.x = 3.52 + k * 6.7; light.material.opacity = k * 0.85; light2.material.opacity = k * 0.22; },
    lit(i, on) { const m = medals[i]; m.md.material.emissiveIntensity = on ? 0.85 : 0; m.md.material.color.set(on ? '#ffffff' : '#6c6c6c'); m.halo.material.opacity = on ? 0.55 : 0; } };
  return api;
}
/** la porte de Bourg-Pépère : derrière la statue de Mew, adossée à la colline */
function gateBourg(group) {
  const gt = makeGate(), y = A.heightLocal(PORTE.x, 296.5) - 0.6;
  gt.g.position.set(A.RX + PORTE.x, y, A.RZ + PORTE.z); gt.g.rotation.y = Math.PI; group.add(gt.g); LS.gate = gt;
  LS.gB = group; bourgMountains(group);   // les montagnes auxquelles la porte s'adosse
  for (const s of [-1, 1]) { A.solid(s * 11, PORTE.z, 8.4, 7); A.solid(s * 23.5, PORTE.z + 0.6, 18, 4.4); LS.gateFlames = (LS.gateFlames || []).concat(flameAt(group, A.RX + s * 11, y + 19.9, A.RZ + PORTE.z, 1.6)); }
  A.REGION.boxes.push({ x0: A.RX - 7.2, x1: A.RX + 7.2, z0: A.RZ + PORTE.z - 1.4, z1: A.RZ + PORTE.z + 3 });   // les battants (fermés ou non : derrière, c'est le tunnel)
  A.ADV.signs.push({ x: A.RX, z: A.RZ + 296.4, r: 2.6, prompt: 'Examiner la grande porte', act: async () => {
    const f = F();
    if (f.ligueOuverte) return A.say(null, 'La porte de la Ligue est grande ouverte. Derrière, un tunnel de lumière : la Route Victoire.');
    await A.say(null, 'Une porte blindée colossale, scellée dans la colline. Huit médaillons y sont gravés : un pour chaque badge de la région.');
    const n = BADGES.filter((b, i) => f['badge' + (i + 1)]).length;
    await A.say(null, n >= 8 ? 'Tes huit badges tremblent dans leur étui… mais la porte reste close. Il manque un signal de la Ligue.' : `Tu possèdes ${n} badge${n > 1 ? 's' : ''} sur 8. « Seul le porteur des huit badges franchira la barrière séculaire. »`);
  } });
}
/** flammes d'un groupe en coordonnées du monde (la porte de Bourg-Pépère vit dans le groupe de la région) */
function flameAt(p, x, y, z, s) { return flame(p, x, y, z, s); }

/* ---------- les deux bouches de la Caverne de la Victoire ---------- */
function caveMouths(g) {
  const mouth = (u, v, ry, yRef) => {
    const m = new THREE.Group(); m.position.set(LG.x + u, yRef - 0.3, LG.z + v); m.rotation.y = ry; g.add(m);
    const dk = new THREE.Mesh(new THREE.CircleGeometry(5.4, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#06050a' })); dk.position.set(0, 0.2, 0.5); dk.userData.noToon = true; m.add(dk);
    const P = (name, x, y, z, o) => { const q = poly(name, o); q.position.set(x, y, z); if (o.rx) q.rotation.x = o.rx; m.add(q); return q; };
    for (let i = 0; i <= 12; i++) { const a = Math.PI * i / 12, r = 6.9, h = 2 + (i % 3) * 0.6; P(i % 2 ? 'o2' : 'o1', Math.cos(a) * r, Math.sin(a) * r * 1.05 - h * 0.35, 0.7, { h, ry: i * 2, rx: i * 0.5 }); }
    P('r39', 0, -1.2, -11, { w: 40, ry: 0.6 });
    for (const s of [-1, 1]) { P('r39', s * 13, -0.6, -3, { h: 9, ry: s * 1.3 }); P('o2', s * 9.4, -0.5, 1.5, { h: 5, ry: s * 2 }); P('g11', s * 7.6, 0, 3, { h: 3.4, ry: s }); P('o12', s * 9, 0, 4.4, { h: 1.8, ry: s * 2.2 }); P('lg_torche', s * 5.6, 0, 3.6, { h: 3.2 }); LS.flames.push({ parts: [glow(m, s * 5.6, 3.5, 3.6, '#ffd070', 2.4, 0.9), glow(m, s * 5.6, 3.9, 3.6, '#ff7a2a', 1.6, 0.8)], y: 3.5, s: 1, ph: s }); }
    const inner = glow(m, 0, 2.6, -0.2, '#8fd8ff', 9, 0.25); LS.fx.push((dt, t) => { inner.material.opacity = 0.18 + 0.08 * Math.sin(t * 1.3 + u); });
  };
  mouth(CAVE_A.u, CAVE_A.v, 0, Hh(0, CAVE_A.v + 4));
  mouth(CAVE_B.u, CAVE_B.v, Math.PI, Hh(0, CAVE_B.v - 4));
}

/* ---------- le pont suspendu du Col de l'Émerveillement ---------- */
function suspension(g) {
  const v0 = BRIDGE_B[0][1], v1 = BRIDGE_B[1][1], len = v0 - v1, mid = (v0 + v1) / 2, Y = COL_Y + 0.42, T0 = -397, T1 = -481, TOP = COL_Y + 31, SAG = COL_Y + 4.6;
  const wood = M('#a8743f', { roughness: 0.9 }), dark = M('#6a4424', { roughness: 0.9 }), stone = new THREE.MeshStandardMaterial({ map: (() => { const t = stoneTex().clone(); t.needsUpdate = true; t.repeat.set(1, 6); return t; })(), color: '#e2dccd', roughness: 0.95 }), gold = M('#d9b24a', { metalness: 0.3, roughness: 0.35, emissive: '#6a4a00', emissiveIntensity: 0.35 }), rope = M('#3a2d22', { roughness: 0.7 }), roof = M('#27406e', { roughness: 0.6 });
  const B = new THREE.Group(); B.position.set(LG.x, 0, LG.z); g.add(B);
  // le tablier
  { const n = Math.floor(len / 1.06), im = new THREE.InstancedMesh(new THREE.BoxGeometry(6.6, 0.24, 0.92), wood, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (let i = 0; i < n; i++) { e.set(0, Math.sin(i * 12.9) * 0.025, 0); q.setFromEuler(e); m4.compose(V3(0, Y - 0.13, v0 - 0.5 - i * 1.06), q, V3(1, 1, 1)); im.setMatrixAt(i, m4); im.setColorAt(i, c.set(i % 3 ? '#ffffff' : '#c9b08a')); }
    im.castShadow = im.receiveShadow = true; B.add(im);
    for (const s of [-1, 1]) { bx(B, 0.5, 0.55, len, dark, s * 2.9, Y - 0.55, mid); bx(B, 0.14, 0.14, len, rope, s * 3.25, Y + 1.25, mid); bx(B, 0.1, 0.1, len, rope, s * 3.25, Y + 0.65, mid); }
    for (let v = v0 - 3; v > v1; v -= 6.2) bx(B, 7, 0.4, 0.5, dark, 0, Y - 0.6, v); }
  // les deux pylônes colossaux
  for (const tv of [T0, T1]) {
    for (const s of [-1, 1]) { bx(B, 3.2, 40, 3.6, stone, s * 5.4, COL_Y + 13, tv); bx(B, 4.2, 1.4, 4.6, gold, s * 5.4, TOP + 2.4, tv); cyl(B, 1.5, 1.0, 1.2, dark, s * 5.4, TOP + 3.6, tv, 10); flame(B, s * 5.4, TOP + 5, tv, 2.2); box(s * 5.4 - 1.7, s * 5.4 + 1.7, tv - 1.9, tv + 1.9); }
    bx(B, 14, 2.2, 3, stone, 0, TOP - 2, tv); bx(B, 14, 1.4, 2.6, stone, 0, COL_Y + 12, tv);
    const rf = bx(B, 17, 0.8, 6, roof, 0, TOP + 0.2, tv); void rf; bx(B, 17.4, 0.3, 6.4, gold, 0, TOP - 0.3, tv);
    const em = new THREE.Mesh(new THREE.CircleGeometry(1.7, 32), new THREE.MeshStandardMaterial({ map: badgeT(7), transparent: true, alphaTest: 0.05, emissive: '#ffffff', emissiveMap: badgeT(7), emissiveIntensity: 0.5 })); em.position.set(0, TOP - 2, tv + (tv === T0 ? 1.56 : -1.56)); if (tv !== T0) em.rotation.y = Math.PI; em.userData.noToon = true; B.add(em);
  }
  // les câbles porteurs, les suspentes et les fanions
  const cableY = v => SAG + (TOP - SAG) * Math.pow((v - (T0 + T1) / 2) / ((T0 - T1) / 2), 2);
  const flags = [], fm4 = new THREE.Matrix4();
  for (const s of [-1, 1]) {
    const pts = [V3(s * 5.4, COL_Y + 0.6, T0 + 15), V3(s * 5.4, TOP, T0)]; for (let v = T0 - 6; v > T1; v -= 6) pts.push(V3(s * 5.0, cableY(v), v)); pts.push(V3(s * 5.4, TOP, T1), V3(s * 5.4, COL_Y + 0.6, T1 - 15));
    const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.2), 110, 0.24, 7), rope); tube.castShadow = true; B.add(tube);
    for (let v = T0 - 4.2; v > T1 + 1; v -= 4.2) { const cy = cableY(v), h = cy - (Y + 1.25); if (h > 0.4) { const c2 = cyl(B, 0.05, 0.05, h, rope, s * (3.25 + (5.0 - 3.25) * 0.5), Y + 1.25 + h / 2, v, 5); c2.rotation.z = -s * Math.atan2(5.0 - 3.25, h); c2.castShadow = false; } cyl(B, 0.12, 0.14, 1.6, dark, s * 3.25, Y + 0.6, v, 6);
      if (Math.abs(v - (T0 + T1) / 2) < 34) flags.push([s * 5.0, cy - 0.75, v]); }
  }
  { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 1.3), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.8 }), flags.length), c = new THREE.Color(); flags.forEach(([x, y, z], i) => { fm4.makeRotationY(Math.PI / 2).setPosition(x, y, z); im.setMatrixAt(i, fm4); im.setColorAt(i, c.set(BADGES[i % 8].col)); }); B.add(im); }
  A.addFloor(A.RX + LG.x, A.RZ + LG.z + mid, 0, 3.35, len / 2, Y);
  { const E = new THREE.Group(); E.position.set(0, 0, mid); B.add(E); bridgeEnds(E, { wx: A.RX + LG.x, wz: A.RZ + LG.z + mid, half: len / 2, hw: 3.35, pw: 6.6, y0: Y, yWorld: Y, th: 0.24, planks: [wood], stone: '#cfc8b8', ground: (x, z) => Hh(x - A.RX - LG.x, z - A.RZ - LG.z) }); }
}

/* ---------- la mer de nuages ---------- */
const cloudTex = once(() => canvasTex(512, 512, (c, W, H) => { c.clearRect(0, 0, W, H); const R = rng(4); for (let i = 0; i < 260; i++) { const x = R() * W, y = R() * H, r = 26 + R() * 70, gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, `rgba(255,255,255,${0.35 + R() * 0.3})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); } const eg = c.createRadialGradient(W / 2, H / 2, W * 0.3, W / 2, H / 2, W * 0.5); eg.addColorStop(0, 'rgba(0,0,0,0)'); eg.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = eg; c.fillRect(0, 0, W, H); }));
function clouds(g) {
  const t = cloudTex(), base = new THREE.Mesh(new THREE.PlaneGeometry(1700, 1700).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t, color: '#ffffff', transparent: true, opacity: 0.97, depthWrite: false, fog: false }));
  base.position.set(LG.x, CLOUD_Y, LG.z - 470); base.userData.noToon = true; base.renderOrder = 2; g.add(base); LS.cloudBase = base;
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1500, 1500).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#eef4fb', transparent: true, opacity: 0.9, depthWrite: false, fog: false, alphaMap: null })); under.position.set(LG.x, CLOUD_Y - 7, LG.z - 470); under.userData.noToon = true; under.renderOrder = 1; g.add(under); LS.cloudUnder = under;
  const R = rng(12), puff = new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0.55, depthWrite: false, fog: false });
  for (let i = 0; i < 90; i++) { const sp = new THREE.Sprite(puff); const u = -330 + R() * 660, v = -760 + R() * 600; if (ridgeD(u, v) < 14 && v < -290) { i--; continue; } const s = 70 + R() * 120; sp.scale.set(s, s * 0.42, 1); sp.position.set(LG.x + u, CLOUD_Y + 1 + R() * 9, LG.z + v); sp.userData.noToon = true; sp.renderOrder = 3; g.add(sp); LS.clouds.push({ sp, x: sp.position.x, sp2: 1.5 + R() * 3, ph: R() * 600 }); }
}

/* ---------- le Palais de la Ligue : cinq étages, éclairés par les flammes sacrées ---------- */
const emblemTex = once(() => canvasTex(512, 512, (c, W, H) => { c.clearRect(0, 0, W, H); c.fillStyle = '#1c2f5c'; c.beginPath(); c.arc(256, 256, 236, 0, TAU); c.fill(); c.strokeStyle = '#f2d06a'; c.lineWidth = 22; c.beginPath(); c.arc(256, 256, 226, 0, TAU); c.stroke(); c.lineWidth = 6; c.beginPath(); c.arc(256, 256, 190, 0, TAU); c.stroke();
  c.fillStyle = '#f2d06a'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 78 : 182; c.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); } c.closePath(); c.fill();
  c.fillStyle = '#1c2f5c'; c.font = 'bold 150px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('W', 256, 266); }));
function palace(g) {
  const B = new THREE.Group(); B.position.set(LG.x, 0, LG.z); g.add(B);
  const Y0 = COL_Y, Y = PALAIS.y + 0.06, pv = PALAIS.v, front = pv + PALAIS.d / 2;
  const tx = (rx, ry) => { const t = stoneTex().clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; };
  const marble = (rx, ry, c = '#f7f2e8') => new THREE.MeshStandardMaterial({ map: tx(rx, ry), color: c, roughness: 0.85 });
  const gold = M('#e6bd52', { metalness: 0.35, roughness: 0.32, emissive: '#7a5200', emissiveIntensity: 0.4 }), roofM = M('#21376b', { roughness: 0.55 }), dark = M('#4d473d', { roughness: 0.9 });
  // le socle et le perron
  bx(B, 82, 34, 54, marble(12, 5, '#e9e3d6'), 0, Y - 17, -579); bx(B, 82.8, 0.6, 54.8, gold, 0, Y - 0.5, -579);
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) bx(B, 1.2, 7.4, 1.2, marble(0.3, 1.6, '#f3eee2'), s * (25 + k * 4), Y0 + 3.7, STAIR.v3 + 0.35);   // pilastres de la façade du socle
  // le grand escalier : deux volées de seize marches, un palier, nez de marche dorés
  const SW = STAIR.w * 2, stepM = marble(5, 0.3, '#fbf7ee'), riserM = marble(5, 0.12, '#e7e0d0');
  const flight = (vStart, vEnd, y0) => { for (let i = 0; i < 16; i++) { const f = vStart - 0.75 * i, d = f - vEnd, yt = y0 + 0.25 * (i + 1);
    bx(B, SW, 0.25, d, i % 2 ? stepM : riserM, 0, yt - 0.125, f - d / 2); bx(B, SW + 0.04, 0.05, 0.12, gold, 0, yt + 0.005, f - 0.06); } };
  bx(B, SW, STAIR.rise, STAIR.v1 - STAIR.v3, marble(5, 1.6, '#ece6d8'), 0, Y0 + STAIR.rise / 2, (STAIR.v1 + STAIR.v3) / 2);   // le massif du palier
  flight(STAIR.v0, STAIR.v1, Y0); flight(STAIR.v2, STAIR.v3, Y0 + STAIR.rise);
  bx(B, SW + 0.04, 0.05, 0.14, gold, 0, Y0 + STAIR.rise + 0.005, STAIR.v1 - 0.07);
  { const rug = new THREE.MeshStandardMaterial({ color: '#9c1f2a', roughness: 0.9 });   // le tapis rouge, au milieu des marches
    for (let i = 0; i < 16; i++) for (const [vs, y0] of [[STAIR.v0, Y0], [STAIR.v2, Y0 + STAIR.rise]]) bx(B, 5.2, 0.03, 0.75, rug, 0, y0 + 0.25 * (i + 1) + 0.016, vs - 0.75 * i - 0.375);
    bx(B, 5.2, 0.03, STAIR.v1 - STAIR.v2, rug, 0, Y0 + STAIR.rise + 0.016, (STAIR.v1 + STAIR.v2) / 2); bx(B, 5.2, 0.03, 6, rug, 0, Y + 0.02, STAIR.v3 - 3); }
  for (const s of [-1, 1]) {
    // la rampe : un mur bas qui suit les deux volées, couronné d'or
    const sh = new THREE.Shape(), H1 = 1.15, L0 = 0, L1 = STAIR.v0 - STAIR.v1, L2 = STAIR.v0 - STAIR.v2, L3 = STAIR.v0 - STAIR.v3;
    sh.moveTo(L0 - 0.6, 0); sh.lineTo(L0 - 0.6, H1 + 0.2); sh.lineTo(L1, STAIR.rise + H1); sh.lineTo(L2, STAIR.rise + H1); sh.lineTo(L3, 2 * STAIR.rise + H1); sh.lineTo(L3, 0); sh.closePath();
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 1.3, bevelEnabled: false }), marble(2, 1, '#efe9dc')); wall.rotation.y = Math.PI / 2; wall.position.set(s * (STAIR.w + 0.65) - 0.65, Y0, STAIR.v0); wall.castShadow = wall.receiveShadow = true; B.add(wall);
    const cap = new THREE.Shape(); cap.moveTo(L0 - 0.75, H1 + 0.2); cap.lineTo(L1, STAIR.rise + H1); cap.lineTo(L2, STAIR.rise + H1); cap.lineTo(L3, 2 * STAIR.rise + H1); cap.lineTo(L3, 2 * STAIR.rise + H1 + 0.22); cap.lineTo(L2, STAIR.rise + H1 + 0.22); cap.lineTo(L1, STAIR.rise + H1 + 0.22); cap.lineTo(L0 - 0.75, H1 + 0.42); cap.closePath();
    const cp = new THREE.Mesh(new THREE.ExtrudeGeometry(cap, { depth: 1.5, bevelEnabled: false }), gold); cp.rotation.y = Math.PI / 2; cp.position.set(s * (STAIR.w + 0.65) - 0.75, Y0, STAIR.v0); B.add(cp);
    // les piliers aux flammes : au pied, au palier et en haut
    for (const [pv2, py] of [[STAIR.v0 - 0.2, 0], [(STAIR.v1 + STAIR.v2) / 2, STAIR.rise], [STAIR.v3 + 0.6, 2 * STAIR.rise]]) {
      bx(B, 1.9, 2.4, 1.9, marble(0.5, 0.6), s * (STAIR.w + 0.65), Y0 + py + 1.2, pv2); bx(B, 2.2, 0.25, 2.2, gold, s * (STAIR.w + 0.65), Y0 + py + 2.5, pv2);
      cyl(B, 0.95, 0.6, 0.8, dark, s * (STAIR.w + 0.65), Y0 + py + 3, pv2, 12); flame(B, s * (STAIR.w + 0.65), Y0 + py + 4.1, pv2, 2.1);
    }
    // deux grands piédestaux de part et d'autre de la volée haute, avec Dracaufeu qui veille sur l'escalier
    const pu = s * 17.5;
    bx(B, 10.4, 2 * STAIR.rise, 12.4, marble(2.4, 2, '#e9e3d6'), pu, Y0 + STAIR.rise, STAIR.v3 + 6.2); bx(B, 11, 0.4, 13, gold, pu, Y0 + 2 * STAIR.rise - 0.2, STAIR.v3 + 6.2);
    bx(B, 10.8, 0.5, 12.8, marble(2.4, 0.2, '#d9d2c1'), pu, Y0 + 0.25, STAIR.v3 + 6.2);
    const d = poly('lg_pk_dracaufeu', { h: 9 }); d.position.set(pu, Y0 + 2 * STAIR.rise, STAIR.v3 + 7.5); d.rotation.y = Math.PI + (s > 0 ? -0.3 : 0.3); B.add(d);   // le modèle regarde vers −z
    box(s > 0 ? STAIR.w : -STAIR.w - 1.4, s > 0 ? STAIR.w + 1.4 : -STAIR.w, STAIR.v3 - 0.6, STAIR.v0 + 1);   // la rampe
    box(s > 0 ? STAIR.w + 1.3 : -23, s > 0 ? 23 : -STAIR.w - 1.3, STAIR.v3 - 0.6, STAIR.v3 + 12.6);       // le piédestal
    box(s > 0 ? STAIR.w : -90, s > 0 ? 90 : -STAIR.w, STAIR.v3 - 1, STAIR.v3 + 0.6);                      // la face du socle
    box(s > 0 ? 31 : -90, s > 0 ? 90 : -31, -640, STAIR.v3 + 0.6);
  }
  box(-34, 34, -604, front - 0.5);
  // les cinq étages
  const tiers = [[66, 40, 14], [52, 30, 10], [40, 22, 9], [28, 15, 8], [17, 9, 7]], wins = [], wm = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  let y = Y;
  tiers.forEach(([w, d, h], i) => {
    bx(B, w, h, d, marble(w / 6, h / 5), 0, y + h / 2, pv);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) bx(B, 1.5, h, 1.5, marble(0.4, h / 5, '#e2dccd'), sx * (w / 2 - 0.2), y + h / 2, pv + sz * (d / 2 - 0.2));   // pilastres d'angle
    // les fenêtres : façade et côtés
    const wh = h * 0.46, wy = y + h * 0.5;
    for (let x = -w / 2 + 3.4; x <= w / 2 - 3.39; x += (w - 6.8) / Math.max(1, Math.round((w - 6.8) / 4.6))) { if (i === 0 && Math.abs(x) < 6.5) continue; wins.push([x, wy, pv + d / 2 + 0.04, 0, wh]); }
    for (let z = -d / 2 + 3.2; z <= d / 2 - 3.19; z += (d - 6.4) / Math.max(1, Math.round((d - 6.4) / 4.6))) for (const s of [-1, 1]) wins.push([s * (w / 2 + 0.04), wy, pv + z, s * Math.PI / 2, wh]);
    y += h;
    bx(B, w + 5, 0.45, d + 5, gold, 0, y + 0.22, pv);
    const nx = tiers[i + 1], rh = nx ? 2.8 : 7, k = nx ? (nx[0] + 2.4) / (w + 5) : 0.02;
    const rf = new THREE.Mesh(new THREE.CylinderGeometry(Math.SQRT1_2 * k, Math.SQRT1_2, rh, 4, 1).rotateY(Math.PI / 4), roofM); rf.scale.set(w + 4.4, 1, d + 4.4); rf.position.set(0, y + 0.45 + rh / 2, pv); rf.castShadow = true; B.add(rf);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const cx = sx * (w / 2 + 1.6), cz = pv + sz * (d / 2 + 1.6); cyl(B, 0.9, 0.6, 0.9, dark, cx, y + 0.9, cz, 10); flame(B, cx, y + 1.9, cz, 1.5 + (4 - i) * 0.12); }
    y += 0.45 + rh;
  });
  { const im = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1), new THREE.MeshBasicMaterial({ color: '#ffe6a0' }), wins.length); wins.forEach(([x, wy, z, ry, wh], i) => { e.set(0, ry, 0); q.setFromEuler(e); wm.compose(V3(x, wy, z), q, V3(1, wh, 1)); im.setMatrixAt(i, wm); }); im.userData.noToon = true; B.add(im);
    const fr = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.9, 1), gold, wins.length); wins.forEach(([x, wy, z, ry, wh], i) => { e.set(0, ry, 0); q.setFromEuler(e); wm.compose(V3(x - Math.sin(ry) * 0.02, wy, z - Math.cos(ry) * 0.02), q, V3(1, wh + 0.4, 1)); fr.setMatrixAt(i, wm); }); B.add(fr); }
  // la flèche et le faisceau de lumière qui monte dans le ciel
  cyl(B, 0.25, 0.7, 13, gold, 0, y + 5.5, pv, 8); const orb = new THREE.Mesh(new THREE.SphereGeometry(1.5, 18, 12), new THREE.MeshBasicMaterial({ color: '#fff6cf' })); orb.position.set(0, y + 12.6, pv); orb.userData.noToon = true; B.add(orb);
  const halo = glow(B, 0, y + 12.6, pv, '#ffe9a0', 26, 0.85);
  const beams = [[1.2, 0.3], [3.4, 0.1]].map(([r, op]) => { const b = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 520, 12, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false })); b.position.set(0, y + 12.6 + 260, pv); b.userData.noToon = true; B.add(b); return b; });
  LS.fx.push((dt, t) => { const k = 0.85 + 0.15 * Math.sin(t * 1.7); halo.material.opacity = 0.7 * k; beams[0].material.opacity = 0.3 * k; beams[1].material.opacity = 0.1 * k; });
  // le portique : huit colonnes, l'entablement aux huit badges, le fronton
  for (const u of [-28, -21, -14, -7, 7, 14, 21, 28]) { const c2 = poly('lg_dorique', { h: 12.4 }); c2.position.set(u, Y, front + 3); B.add(c2); col(u, front + 3, 1.1); }
  bx(B, 68, 1.6, 5.6, marble(11, 0.4), 0, Y + 13.2, front + 2); bx(B, 68.6, 0.3, 6.2, gold, 0, Y + 12.3, front + 2);
  for (let i = 0; i < 8; i++) { const md = new THREE.Mesh(new THREE.CircleGeometry(0.72, 24), new THREE.MeshStandardMaterial({ map: badgeT(i), transparent: true, alphaTest: 0.05, emissive: '#ffffff', emissiveMap: badgeT(i), emissiveIntensity: 0.55 })); md.position.set(-24.5 + i * 7, Y + 13.2, front + 4.83); md.userData.noToon = true; B.add(md); }
  { const sh = new THREE.Shape(); sh.moveTo(-35, 0); sh.lineTo(35, 0); sh.lineTo(0, 7.4); sh.closePath();
    const pd = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 5.6, bevelEnabled: false }), marble(8, 1.2)); pd.position.set(0, Y + 14, front - 0.8); pd.castShadow = true; B.add(pd);
    const sh2 = new THREE.Shape(); sh2.moveTo(-36.4, -0.3); sh2.lineTo(36.4, -0.3); sh2.lineTo(0, 8.2); sh2.closePath();
    const pg = new THREE.Mesh(new THREE.ExtrudeGeometry(sh2, { depth: 6.2, bevelEnabled: false }), roofM); pg.position.set(0, Y + 14, front - 1.4); B.add(pg);
    const em = new THREE.Mesh(new THREE.CircleGeometry(2.7, 40), new THREE.MeshStandardMaterial({ map: emblemTex(), transparent: true, alphaTest: 0.05, emissive: '#ffffff', emissiveMap: emblemTex(), emissiveIntensity: 0.45 })); em.position.set(0, Y + 16.9, front + 4.86); em.userData.noToon = true; B.add(em); }
  // le portail
  { const dk = new THREE.Mesh(new THREE.PlaneGeometry(7, 9.6), new THREE.MeshBasicMaterial({ color: '#0b0a12' })); dk.position.set(0, Y + 4.8, front + 0.05); dk.userData.noToon = true; B.add(dk);
    bx(B, 0.8, 10.4, 0.9, gold, -3.9, Y + 5.2, front + 0.2); bx(B, 0.8, 10.4, 0.9, gold, 3.9, Y + 5.2, front + 0.2); bx(B, 8.6, 0.8, 0.9, gold, 0, Y + 10, front + 0.2);
    const gl = glow(B, 0, Y + 4.6, front + 0.5, '#ffd77a', 13, 0.6); LS.fx.push((dt, t) => { gl.material.opacity = 0.5 + 0.15 * Math.sin(t * 2.1); });
    for (const s of [-1, 1]) { bx(B, 2, 2.4, 2, marble(0.5, 0.6), s * 5.6, Y + 1.2, front + 1.5); cyl(B, 1.25, 0.8, 1, dark, s * 5.6, Y + 2.9, front + 1.5, 12); flame(B, s * 5.6, Y + 4.3, front + 1.5, 2.6); col(s * 5.6, front + 1.5, 1.4); } }
  // l'avenue des statues, entre le pont et le perron
  const stat = ['lg_garde', 'lg_chevalier', 'lg_sage', 'lg_ange', 'lg_cheval', 'lg_cerf'];
  [-500.5, -509.5, -518].forEach((v, i) => { for (const s of [-1, 1]) { const u = s * 11.5; bx(B, 3, 1.8, 3, marble(0.6, 0.4, '#e2dccd'), u, Y0 + 0.9, v); bx(B, 3.3, 0.25, 3.3, gold, u, Y0 + 1.8, v);
    const m = poly(stat[(i * 2 + (s > 0 ? 1 : 0)) % stat.length], { h: 6.2 }); m.position.set(u, Y0 + 1.9, v); m.rotation.y = -s * Math.PI / 2; B.add(m); col(u, v, 2.1); } });
  [-496, -505, -514].forEach(v => { for (const s of [-1, 1]) { const b2 = poly('lg_brasero', { h: 1.5 }); b2.position.set(s * 7.6, Y0, v); B.add(b2); flame(B, s * 7.6, Y0 + 1.9, v, 1.5); col(s * 7.6, v, 0.9); } });
  [-503, -514].forEach(v => { for (const s of [-1, 1]) { const b2 = poly('lg_banniere', { h: 8 }); b2.position.set(s * 17, Y0, v); b2.rotation.y = s * Math.PI / 2; B.add(b2); col(s * 17, v, 0.6); } });
}

/* =====================================================================
   LES DÉPLACEMENTS
   ===================================================================== */
/** poser le joueur dehors, sur la Route Victoire (u, v autour de LG) */
function placeOut(p, u, v, yaw, front) { A.setRoom(p, null); p.tpos.copy(W(u, v)); p.tvy = 0; p.tyaw = yaw; p.camYaw = front ? yaw : yaw + Math.PI; p.camPitch = 0.32; p.camDist = 11; A.X().snapCam && A.X().snapCam(); }
/** poser le joueur dehors, dans la région (coordonnées locales) */
function placeRegion(p, lx, lz, yaw) { A.setRoom(p, null); p.tpos.copy(A.L(lx, lz)); p.tvy = 0; p.tyaw = yaw; p.camYaw = yaw + Math.PI; p.camPitch = 0.32; p.camDist = 11; A.X().snapCam && A.X().snapCam(); }
/** entrer dans une salle (fondu) */
async function goRoomD(dest, sfx = 'door') {
  const p = A.P(), room = ROOMS[dest.room]; if (!room || LS.busy) return;
  LS.busy = true; A.ADV.lock = true;
  try {
    Sound.sfx && Sound.sfx(sfx, 0.5); await A.fade(true);
    A.setRoom(p, room); p.tpos.copy(room.toWorld(dest.lx, dest.lz)); p.tvy = 0; p.tyaw = dest.yaw ?? Math.PI; p.camYaw = 0; p.camPitch = room.camPitch || 0.55; p.camDist = room.camDist || 13; A.X().snapCam && A.X().snapCam();
    await A.fade(false);
  } finally { LS.busy = false; A.ADV.lock = false; }
}
/** défaite : l'équipe est soignée et on se réveille ailleurs (go déplace le joueur pendant le noir) */
async function blackout(go, lines = []) {
  const p = A.P();
  await line(null, '{nom} n\'a plus de Pokémon en forme… Tout devient flou.');
  A.closeDialog(); await A.fade(true); healAll(p); go(p); await wait(500); await A.fade(false);
  for (const [nm, l] of lines) await line(nm, l);
  A.closeDialog();
}

/* =====================================================================
   ACTE 1 — VANCE, l'émissaire de la Ligue
   ===================================================================== */
const VANCE_AT = [PL.x + 151, PL.z + 2.5];
async function vanceScene(n, where) {
  const ADV = A.ADV; if (LS.busy) return; LS.busy = true; ADV.lock = true;
  try {
    const p = A.P(), f = F(), gp = n.char.group.position;
    n.char.lookAt(p.tpos.x, p.tpos.z); n.char.emote && n.char.emote('!');
    const mx = (gp.x + p.tpos.x) / 2, mz = (gp.z + p.tpos.z) / 2, dx = gp.x - p.tpos.x, dz = gp.z - p.tpos.z, l = Math.hypot(dx, dz) || 1;
    cine(V3(mx - dz / l * 7.5, gp.y + 3.4, mz + dx / l * 7.5), V3(mx, gp.y + 1.6, mz), false);
    if (!f.vanceVu) {
      n.char.play('wave');
      await line('Vance', 'Halte, {nom}. Je suis Vance, émissaire officiel et membre d\'élite de la Ligue Pokémon. Je t\'attendais.');
      n.char.play('talk'); cine(V3(gp.x - dx / l * 4.2 - dz / l * 1.6, gp.y + 2.1, gp.z - dz / l * 4.2 + dx / l * 1.6), V3(gp.x, gp.y + 1.75, gp.z), false);
      await line('Vance', 'Incroyable... Tu as conquis la 8e arène, ici, parmi les étoiles. Tu possèdes désormais les 8 badges de la région Pokémon wiwi !');
      await line('Vance', 'Le Conseil des 4 et le Maître t\'attendent. Retourne immédiatement à la ville de départ. Derrière elle, la barrière séculaire de la Ligue vient d\'être levée.');
      await line('Vance', 'Le chemin vers le panthéon est ouvert... si tu parviens à le traverser. Ne les fais pas attendre.');
      f.vanceVu = true; if (where === 'lumi') LS.vanceWalk = true;   // il reste visible jusqu'à ce qu'il soit parti (sinon il disparaît pendant la dernière réplique)
      Sound.jingle && Sound.jingle('item');
      await line(null, where === 'lumi' ? '🏆 La Ligue Pokémon t\'appelle ! Reprends la LUMI-1 et retourne à Bourg-Pépère : la grande porte se trouve derrière la statue de Mew.' : '🏆 La Ligue Pokémon t\'appelle ! Présente tes huit badges devant la grande porte.');
      A.closeDialog(); endCine();
      if (where === 'lumi') { LS.vanceWalk = true; A.walkW(n, gp.x - 16, gp.z + 7, 4.2).then(() => { LS.vanceWalk = false; n.char.group.visible = false; }); }
      A.X().saveGame(); A.X().updateHUD && A.X().updateHUD(true);
    } else if (!f.ligueOuverte) {
      await line('Vance', 'Approche-toi de la porte, {nom}. Elle reconnaît les huit badges : elle s\'ouvrira d\'elle-même.');
    } else {
      n.char.play('talk');
      await line('Vance', 'La Route Victoire : les Plaines de la Frontière, le Labyrinthe des Cavernes, puis le Col de l\'Émerveillement. Tout au bout, le Palais.');
      await line('Vance', 'Les Pokémon sauvages y dépassent le niveau 66, et le Conseil des 4 aligne des équipes de niveau 82 à 85. Entraîne-toi dans les hautes herbes avant de monter… et pense au format Duo : deux Pokémon à la fois.');
    }
  } finally { A.closeDialog(); endCine(); LS.busy = false; ADV.lock = false; }
}

/* =====================================================================
   ACTE 2 — LA PORTE AUX HUIT BADGES
   ===================================================================== */
async function openGate() {
  const ADV = A.ADV, f = F(); if (LS.busy || f.ligueOuverte) return; LS.busy = true; ADV.lock = true;
  try {
    const p = A.P(), gt = LS.gate, c = gt.g.position, v = V3();
    p.tpos.copy(A.L(0, 292.6)); p.tyaw = 0; p.camYaw = Math.PI + 0.55; p.camPitch = 0.4; p.camDist = 9;   // caméra de biais, devant la statue de Mew (dans l'axe, la statue bouchait toute la vue)
    for (let i = 0; i < 8; i++) gt.lit(i, false);
    cine(V3(c.x - 5.5, c.y + 3.6, c.z - 13.6), V3(c.x, c.y + 6.6, c.z), true);
    await line(null, 'Dans leur étui, tes huit badges se mettent à vibrer…');
    A.closeDialog();
    for (let i = 0; i < 8; i++) { gt.lit(i, true); gt.medals[i].md.getWorldPosition(v); sparkle(v.clone(), 1.5, BADGES[i].col, 16, 2.6); Sound.sfx && Sound.sfx('confirm', 0.55); await wait(430); }
    await wait(350); Sound.jingle && Sound.jingle('item'); await wait(900);
    cine(V3(c.x + 4.5, c.y + 1.7, c.z - 14.2), V3(c.x, c.y + 7.6, c.z), false);
    Sound.sfx && Sound.sfx('drop', 0.8); shake(0.6);
    let last = 0;
    await anim(5200, k => { const e = k * k * (3 - 2 * k); gt.setOpen(e); const s = Math.floor(k * 13); if (s !== last) { last = s; shake(0.28); Sound.sfx && Sound.sfx('step', 0.5); } });
    shake(0.5); Sound.sfx && Sound.sfx('door', 0.7);
    for (const s of [-1, 1]) sparkle(V3(c.x + s * 4, c.y + 6, c.z - 1), 2.4, '#ffe9a0', 26, 3.4);
    await wait(700);
    f.ligueOuverte = true;
    await line(null, 'Dans un grondement mécanique, la porte blindée de la Ligue s\'est ouverte !');
    await line(null, 'Au-delà : la Route Victoire. Les dresseurs qui la franchissent ne reviennent pas les mêmes.');
    A.X().saveGame(); A.X().updateHUD && A.X().updateHUD(true);
  } finally { A.closeDialog(); endCine(); LS.busy = false; ADV.lock = false; }
}
async function enterRoute() {
  const ADV = A.ADV, f = F(); if (LS.busy) return; LS.busy = true; ADV.lock = true;
  try {
    const p = A.P();
    Sound.sfx && Sound.sfx('door', 0.5); await A.fade(true); placeOut(p, 0, 291.5, Math.PI); LS.g.visible = true; await wait(400);
    if (!f.rvVue) {
      const a = W(0, 292), b = W(-12, 200);
      cine(V3(a.x + 16, a.y + 13, a.z + 6), V3(b.x, b.y + 8, b.z), true);
      await A.fade(false);
      A.X().toast('🏔️ ROUTE VICTOIRE — Plaines de la Frontière', 5200);
      await anim(6400, k => { const e = k * k * (3 - 2 * k), c = ADV.cine; if (!c) return; c.pos.set(lerp(a.x + 16, a.x - 12, e), a.y + 13 + 30 * e, lerp(a.z + 6, a.z - 60, e)); c.look.set(lerp(b.x, b.x + 14, e), b.y + 8 + 26 * e, lerp(b.z, b.z - 200, e)); });
      f.rvVue = true;
      await line(null, 'Des cascades, des falaises, et des hautes herbes où rôdent des Pokémon de très haut niveau… Tout au nord, le massif de la Victoire.');
      await line(null, 'On raconte que des vétérans se cachent dans les fourrés : ils attaquent toujours à deux.');
      A.closeDialog(); endCine(); A.X().saveGame();
    } else await A.fade(false);
  } finally { A.closeDialog(); endCine(); LS.busy = false; ADV.lock = false; }
}
async function leaveRoute() {
  const ADV = A.ADV; if (LS.busy) return; LS.busy = true; ADV.lock = true;
  try { const p = A.P(); Sound.sfx && Sound.sfx('door', 0.5); await A.fade(true); placeRegion(p, 0, 287, Math.PI); await wait(350); await A.fade(false); }
  finally { LS.busy = false; ADV.lock = false; }
}

/* =====================================================================
   LES VÉTÉRANS EN EMBUSCADE (combats Duo, un camp météo chacun)
   ===================================================================== */
const LOOKS = {
  vance: { model: 'man', colors: { Shirt: '#1c2f5c', Pants: '#f2efe6', Hair: '#e9e4d8' }, scale: 1.14 },
  vet1: { model: 'adventurer', colors: { Green: '#6b5a3a', LightGreen: '#c9a36a', Brown: '#4a3a26', Brown2: '#2a2018', Gold: '#e6bd52' }, scale: 1.1 },
  vet2: { model: 'woman1', colors: { White: '#c9a36a', Orange: '#6b5a3a', Hair_Blond: '#9a9a9a' } },
  vet3: { model: 'man', colors: { Shirt: '#2a75bb', Pants: '#1d3a5a', Hair: '#c8c8c8' }, scale: 1.08 },
  vet4: { model: 'woman3', colors: { Shirt: '#2a9bd6', Pants: '#1d3a5a', Hair: '#3a2a1a', Jacket: '#e8f4ff' } },
  vet5: { model: 'hoodie', colors: { Purple: '#e8f4ff', LightBlue: '#7ac8ff', Hair: '#d8d8d8' }, scale: 1.08 },
  vet6: { model: 'dress', colors: { Dress: '#bfe6ff', Hair: '#f4f4ff' } },
  soin: { model: 'woman1', colors: { White: '#ffffff', Orange: '#ff8ab0', Hair_Blond: '#ff9ac0' } },
  garde: { model: 'swat', colors: { Swat: '#1c2f5c' } },
};
const vetGeom = V => { const fw = [Math.sin(V.yaw), Math.cos(V.yaw)], rt = [fw[1], -fw[0]], C = W(V.at[0], V.at[1]); return { fw, rt, C }; };
const vetSide = (V, s) => { const fw = [Math.sin(V.yaw), Math.cos(V.yaw)], rt = [fw[1], -fw[0]]; return [LG.x + V.at[0] + fw[0] * 9 + rt[0] * s * 5.6, LG.z + V.at[1] + fw[1] * 9 + rt[1] * s * 5.6]; };
const foe = T => ({ name: T.name, title: T.title, team: T.team, tier: 2 });
function groundAt(g) { g.position.y = A.heightLocal(g.position.x - A.RX, g.position.z - A.RZ); }
async function ambush(V) {
  const ADV = A.ADV, f = F(); if (LS.busy || f[V.flag]) return; LS.busy = true; ADV.lock = true; LS.amb = V.id;
  const p = A.P(), a = npc(V.a.id), b = npc(V.b.id), { fw, rt, C } = vetGeom(V), duo = [[a, -1, V.a], [b, 1, V.b]];
  const full = T => `${T.title} ${T.name}`;
  try {
    p.tpos.copy(A.L(LG.x + V.at[0] - fw[0] * 9.5, LG.z + V.at[1] - fw[1] * 9.5)); p.tyaw = V.yaw;
    for (const [n, s] of duo) if (n) { const g = n.char.group; g.position.set(C.x + fw[0] * 7 + rt[0] * s * 9, 0, C.z + fw[1] * 7 + rt[1] * s * 9); groundAt(g); g.visible = true; sparkle(V3(g.position.x, g.position.y + 1.2, g.position.z), 1.5, '#7fd05a', 16, 2.6); }
    Sound.sfx && Sound.sfx('drop', 0.6); shake(0.4);
    cine(V3(C.x - fw[0] * 15 + rt[0] * 6, C.y + 5.5, C.z - fw[1] * 15 + rt[1] * 6), V3(C.x + fw[0] * 7, C.y + 1.6, C.z + fw[1] * 7), true);
    A.X().toast('❗ Embuscade !', 2000);
    await Promise.all(duo.map(([n, s]) => n ? A.walkW(n, C.x + fw[0] * 8.5 + rt[0] * s * 2.3, C.z + fw[1] * 8.5 + rt[1] * s * 2.3, 6.5) : null));
    for (const [n] of duo) if (n) { n.char.lookAt(p.tpos.x, p.tpos.z); n.char.emote && n.char.emote('!'); }
    cine(V3(C.x + fw[0] * 2 + rt[0] * 4.5, C.y + 2.6, C.z + fw[1] * 2 + rt[1] * 4.5), V3(C.x + fw[0] * 8.5, C.y + 1.6, C.z + fw[1] * 8.5), false);
    for (const [nm, l] of V.intro) { const k = nm === V.a.name ? 0 : 1; if (duo[k][0]) duo[k][0].char.play('talk'); await line(full(duo[k][2]), l); }
    A.closeDialog(); endCine();
    const won = await startDuoBattle({ foes: [foe(V.a), foe(V.b)], arena: { x: C.x, y: C.y, z: C.z, yaw: V.yaw }, music: 'combat', title: V.title, placeTrainer: (pos, yaw) => { p.tpos.copy(pos); p.tyaw = yaw; } });
    A.ADV.lock = true;   // le combat Duo rend la main en finissant : on la reprend pour la cinématique de fin
    if (won === null) { LS.cool = V.id; for (const [n] of duo) if (n) n.char.group.visible = false; await line(null, 'Les vétérans te toisent : « Reviens avec au moins deux Pokémon en forme. » Ils disparaissent dans les fourrés.'); return; }
    if (won) {
      f[V.flag] = true; p.money += V.prize;
      cine(V3(C.x + fw[0] * 3 - rt[0] * 4.5, C.y + 2.4, C.z + fw[1] * 3 - rt[1] * 4.5), V3(C.x + fw[0] * 8.5, C.y + 1.5, C.z + fw[1] * 8.5), true);
      for (const [n] of duo) if (n) n.char.play('no');
      for (const [nm, l] of V.lose) { const k = nm === V.a.name ? 0 : 1; if (duo[k][0]) duo[k][0].char.play('talk'); await line(full(duo[k][2]), l); }
      await line(null, `Tu remportes ${V.prize} ₽ !`);
      A.closeDialog();
      await Promise.all(duo.map(([n, s]) => { if (!n) return null; const [lx, lz] = vetSide(V, s); return A.walkW(n, A.RX + lx, A.RZ + lz, 3.2); }));
      for (const [n] of duo) if (n) n.char.lookAt(C.x, C.z);
    } else {
      await line(full(V.a), 'La Route Victoire ne pardonne rien. Reviens quand tu sauras tenir tête à deux adversaires !');
      for (const [n] of duo) if (n) n.char.group.visible = false;
      await blackout(pp => placeOut(pp, 3, 296, Math.PI), [['Garde de la Ligue', 'Hé, doucement ! Je t\'ai ramassé au bord du chemin et j\'ai soigné ton équipe. Les vétérans, ça se prépare : pense à Abri et à la météo.']]);
    }
    A.X().saveGame(); A.X().updateHUD && A.X().updateHUD(true);
  } finally { A.closeDialog(); endCine(); LS.amb = null; LS.busy = false; ADV.lock = false; }
}

/* ---------- les premières vues du Col et du Palais ---------- */
async function colReveal() {
  const ADV = A.ADV, f = F(); if (LS.busy || f.colVu) return; LS.busy = true; ADV.lock = true;
  try {
    const a = W(0, -300), b = W(0, PALAIS.v);
    cine(V3(a.x + 10, COL_Y + 5, a.z + 10), V3(a.x - 6, COL_Y + 6, a.z - 60), true);
    A.X().toast('☁️ COL DE L\'ÉMERVEILLEMENT', 5200);
    await anim(7600, k => { const e = k * k * (3 - 2 * k), c = ADV.cine; if (!c) return; c.pos.set(lerp(a.x + 10, a.x + 46, e), COL_Y + 5 + 44 * e, lerp(a.z + 10, a.z - 70, e)); c.look.set(lerp(a.x - 6, b.x, e), COL_Y + 6 + 22 * e, lerp(a.z - 60, b.z, e)); });
    f.colVu = true;
    await line(null, 'Une crête fleurie, au-dessus d\'une mer de nuages. Au bout du pont suspendu, cinq étages de marbre et de flammes : le Palais de la Ligue.');
    A.closeDialog(); endCine(); A.X().saveGame();
  } finally { A.closeDialog(); endCine(); LS.busy = false; ADV.lock = false; }
}
async function palaisReveal() {
  const ADV = A.ADV, f = F(); if (LS.busy || f.palaisVu) return; LS.busy = true; ADV.lock = true;
  try {
    const c0 = W(0, -494), top = COL_Y + 62;
    cine(V3(c0.x + 4, COL_Y + 2.2, c0.z + 6), V3(c0.x, COL_Y + 8, c0.z - 66), true);
    A.X().toast('🏛️ PALAIS DE LA LIGUE POKÉMON', 5200);
    await anim(6400, k => { const e = k * k * (3 - 2 * k), c = ADV.cine; if (!c) return; c.pos.set(c0.x + 4 - 4 * e, COL_Y + 2.2 + 6 * e, c0.z + 6 - 8 * e); c.look.set(c0.x, lerp(COL_Y + 8, top, e), c0.z - 66 - 20 * e); });
    f.palaisVu = true;
    await line(null, 'Les flammes sacrées brûlent à chaque étage. Quatre étages pour le Conseil des 4… et le cinquième pour le Maître.');
    A.closeDialog(); endCine(); A.X().saveGame();
  } finally { A.closeDialog(); endCine(); LS.busy = false; ADV.lock = false; }
}

/* =====================================================================
   PERSONNAGES, SYNCHRONISATION, MISE À JOUR
   ===================================================================== */
export function ligueNpcs(C) {
  const defs = [
    { id: 'vance8', name: 'Vance', title: 'Émissaire de la Ligue', look: LOOKS.vance, at: [VANCE_AT[0], VANCE_AT[1], -Math.PI / 2 + Math.PI], when: f => !!f.badge8 && (!f.vanceVu || !!LS.vanceWalk), talk: n => vanceScene(n, 'lumi') },
    { id: 'vanceBourg', name: 'Vance', title: 'Émissaire de la Ligue', look: LOOKS.vance, at: [6.4, 293.4, -2.3], when: f => !!f.badge8 && !f.ligue, talk: n => vanceScene(n, 'bourg') },
    { id: 'ligueGarde', name: 'Garde de la Ligue', look: LOOKS.garde, at: [LG.x + 6.5, LG.z + 299, Math.PI + 0.5], talk: n => A.talk(n, ['Bienvenue sur la Route Victoire. La porte derrière moi ramène à Bourg-Pépère : tu peux faire demi-tour quand tu veux.', 'Ici, les Pokémon sauvages sont de niveau 66 et plus. Si ton équipe est à bout, je te ramènerai moi-même.']) },
    { id: 'ligueSoin', name: 'Soigneuse de la Ligue', look: LOOKS.soin, at: [LG.x + 7.5, LG.z - 88, Math.PI - 0.5], talk: async n => { await A.say('Soigneuse de la Ligue', 'La Caverne de la Victoire est juste là. Personne n\'y entre avec une équipe fatiguée : laisse-moi faire.'); healAll(A.P()); Sound.heal && Sound.heal(); A.X().toast('💚 Toute ton équipe est soignée !', 2800); A.X().updateHUD && A.X().updateHUD(true); await A.say('Soigneuse de la Ligue', 'Voilà ! Dans la caverne, pousse les rochers sur les dalles… et méfie-toi des trois Topdresseurs.'); } },
    { id: 'ligueGarde2', name: 'Garde du Palais', look: LOOKS.garde, at: [LG.x + 9.5, LG.z - 493, Math.PI - 0.7], talk: n => A.talk(n, ['Le Palais de la Ligue Pokémon. Cinq étages : Andoni, Lisa, « Suicune », Axel… et tout en haut, le Maître.', 'Une fois dans une salle du Conseil, le combat est un combat Duo. Dans le hall, une soigneuse s\'occupe des équipes entre deux étages.']) },
  ];
  for (const V of VETERANS) for (const [T, s] of [[V.a, -1], [V.b, 1]]) {
    const [lx, lz] = vetSide(V, s);
    defs.push({ id: T.id, name: T.name, title: T.title, look: LOOKS[T.look], at: [lx, lz, V.yaw + Math.PI + s * 0.9], when: f => !!f[V.flag] || LS.amb === V.id,
      talk: n => A.talk(n, [s < 0 ? 'On reprend notre poste dès que tu es passé. Le prochain n\'aura pas ta chance.' : 'Tu nous as battus à la loyale. File, le Palais ne va pas t\'attendre éternellement.']) });
  }
  for (const d of defs) if (d.when) LS.whenDefs.push(d);
  return [...defs, ...sallesNpcs(C)];
}
export function ligueSync(f) {
  f = f || {};
  if (LS.gate && !LS.busy) { LS.gate.setOpen(f.ligueOuverte ? 1 : 0); for (let i = 0; i < 8; i++) LS.gate.lit(i, !!f['badge' + (i + 1)]); }
  sallesSync(f);
}
export function ligueUpdate(dt, p) {
  if (!LS.g) return;
  const ADV = A.ADV, f = F() || {}, t = G.time;
  const camLx = camera.position.x - A.RX, onCam = inLigue(camLx) && Math.abs(camera.position.z - A.RZ - LG.z + 190) < 1600;
  LS.g.visible = onCam;
  // la porte vue de la Route : sa lumière s'éteint quand la caméra recule dedans (sinon elle voile tout l'écran)
  if (onCam && LS.gateIn) { const k = clamp((303.5 - (camera.position.z - A.RZ - LG.z)) / 3, 0, 1); LS.gateIn.lights[0].material.opacity = 0.85 * k; LS.gateIn.lights[1].material.opacity = 0.22 * k; }
  const out = !!p && p.island === A.REGION, lx = out ? p.tpos.x - A.RX : 0, lz = out ? p.tpos.z - A.RZ : 0, onP = out && inLigue(lx), u = lx - LG.x, v = lz - LG.z;
  const nearGate = out && !onP && Math.abs(lx) < 160 && Math.abs(lz - 300) < 160;
  if (ADV.byId) for (const d of LS.whenDefs) { const n = ADV.byId[d.id]; if (n && !n.gone) n.char.group.visible = !!d.when(f); }
  // la musique de la route
  if (!ADV.lock) { if (onP) { ADV.music = v > -200 ? 'aventure1' : 'montagne'; LS.mus = true; } else if (LS.mus) { ADV.music = null; LS.mus = false; } }
  // les flammes sacrées et la mer de nuages
  if (onCam || nearGate) for (const fl of LS.flames) { const k = 1 + 0.12 * Math.sin(t * 9 + fl.ph) + 0.08 * Math.sin(t * 15.3 + fl.ph * 2.1); for (let i = 0; i < fl.parts.length; i++) { const sp = fl.parts[i], s = (2.6 - i * 0.6) * fl.s * k; sp.scale.set(s, s * 1.3, 1); sp.position.y = fl.y + i * 0.35 * fl.s + Math.sin(t * 7 + fl.ph + i) * 0.06 * fl.s; } }
  if (onCam) {
    coverUpdate();
    for (const fn of LS.fx) fn(dt, t);
    const above = camera.position.y > 100; if (LS.cloudBase) { LS.cloudBase.visible = above; LS.cloudUnder.visible = above; LS.cloudBase.material.map.offset.x = t * 0.0015; }
    for (const c of LS.clouds) c.sp.position.x = c.x + Math.sin(t * 0.02 * c.sp2 + c.ph) * 30;
  }
  sallesUpdate(dt, p);
  if (!out || ADV.lock || LS.busy) return;
  // Vance, devant la Serre d'Acier de Lumibrise
  if (f.badge8 && !f.vanceVu && inPlanet(lx)) { const n = npc('vance8'); if (n && Math.hypot(n.char.group.position.x - p.tpos.x, n.char.group.position.z - p.tpos.z) < 9.5) { vanceScene(n, 'lumi'); return; } }
  if (!onP) {
    if (inPlanet(lx)) return;
    // la porte de Bourg-Pépère
    if (Math.abs(lx) < 7 && lz > 288.5 && lz < 299) {
      if (f.badge8 && f.vanceVu && !f.ligueOuverte && lz > 290.5) { openGate(); return; }
      if (f.ligueOuverte && lz > 296.3 && Math.abs(lx) < 3.8) { enterRoute(); return; }
    }
    return;
  }
  // --- sur la Route Victoire ---
  if (v > 304.6 && Math.abs(u) < 4) { leaveRoute(); return; }
  if (v < -102.4 && v > -112 && Math.abs(u) < 4.4) { goRoomD(CAVE_IN); return; }
  if (v > -291.6 && v < -270 && Math.abs(u) < 4.4) { goRoomD(CAVE_OUT); return; }
  if (v < PALAIS.v + PALAIS.d / 2 + 0.75 && Math.abs(u) < 3.6) { goRoomD(HALL_IN); return; }
  if (!f.colVu && v < -294 && v > -330) { colReveal(); return; }
  if (!f.palaisVu && v < -492 && v > -520) { palaisReveal(); return; }
  for (const V of VETERANS) {
    if (f[V.flag]) continue;
    const { fw, rt } = vetGeom2(V), du = u - V.at[0], dv = v - V.at[1], s = du * fw[0] + dv * fw[1], la = du * rt[0] + dv * rt[1], inBand = s > -12 && s < -3.5 && Math.abs(la) < 14;
    if (LS.cool === V.id) { if (!inBand) LS.cool = null; continue; }
    if (inBand) { ambush(V); return; }
  }
}
const vetGeom2 = V => V._g || (V._g = { fw: [Math.sin(V.yaw), Math.cos(V.yaw)], rt: [Math.cos(V.yaw), -Math.sin(V.yaw)] });
/** l'objectif affiché (GPS) */
export function ligueObjective(p, f, room, h) {
  if (!p || !f || !f.badge8 || f.ligue) return null;
  const so = sallesObjective(p, f, room, h); if (so) return so;
  if (room) return null;
  const lx = p.tpos.x - A.RX, onP = p.island === A.REGION && inLigue(lx), gate = A.L(0, 295);
  if (!f.vanceVu) return inPlanet(lx) ? { t: 'Un émissaire de la Ligue t\'attend', s: 'Vance se tient devant la Serre d\'Acier', at: A.L(VANCE_AT[0], VANCE_AT[1]) } : { t: 'Huit badges ! La Ligue Pokémon t\'appelle', s: 'Retourne à Bourg-Pépère : la grande porte est derrière la statue de Mew', at: gate };
  if (!onP) return inPlanet(lx) ? null : { t: f.ligueOuverte ? 'Franchis la porte de la Ligue' : 'Présente tes huit badges à la porte de la Ligue', s: 'Bourg-Pépère, derrière la statue de Mew', at: gate };
  const v = p.tpos.z - A.RZ - LG.z;
  if (v > -200) return { t: 'Traverse les Plaines de la Frontière', s: 'Au nord : la Caverne de la Victoire · des vétérans tendent des embuscades (combats Duo)', at: W(0, -100) };
  return { t: 'Rejoins le Palais de la Ligue', s: 'Traverse le pont suspendu, au-dessus des nuages', at: W(0, PALAIS.v + PALAIS.d / 2 + 4) };
}
