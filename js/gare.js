/* =====================================================================
   LA LIGNE EXPRESS DE LUMIBRISE
   - Gare de Castelmijot (après la 4e Arène) : verrière, horloge, tableaux
     des départs, guichets, distributeurs, tourniquets, quais, express
   - Le voyage en train… et le déraillement à la Friche de Rouillac
   - L'entrepôt n° 7 de la Team Flichte (intérieurs : entrepot.js)
   - Lacsérène, sa prairie fournie et le dojo du Maître Kinku (5e Arène)
   Branché sur aventure.js par initGare(api).
   ===================================================================== */
import { THREE, scene, camera, G, TAU, clamp, lerp, smooth, fbm, canvasTex, monTexture, glowTex, softTex, mulberry32 } from './core.js';
import { benchModel } from './vie.js';
import { bridgeEnds } from './ponts.js';
import { Sound } from './audio.js';
import { DEX, monSize } from './combat.js';
import { teamOf, healAll } from './combat-ui.js';
import { ROOMS } from './interieurs.js';
import { pickNature } from './nature.js';
import { fancySign } from './enseignes.js';
import { mergeByMat } from './pixel.js';
import { makeChar } from './persos.js';

let A = null;   // outils d'aventure.js
export function initGare(api) { A = api; }
const wait = ms => new Promise(r => setTimeout(r, ms));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const inBattle = () => document.body.classList.contains('in-battle');
const once = f => { let v = null; return () => v || (v = f()); };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });

/* =====================================================================
   GÉOMÉTRIE (coordonnées locales de la région)
   ===================================================================== */
function segD(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L, 0, 1); return Math.hypot(ax + dx * t - px, az + dz * t - pz); }
function lineD(px, pz, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }
function rectD(px, pz, [x0, x1, z0, z1]) { const dx = Math.max(x0 - px, 0, px - x1), dz = Math.max(z0 - pz, 0, pz - z1); return Math.hypot(dx, dz); }
export const GR = {
  gare: [-412, -326, 49, 92],       // gare de Castelmijot (sur le plateau, au nord du village)
  friche: [-268, -164, 104, 200],   // friche industrielle de Rouillac
  lacG: [138, 242, 58, 84],         // halte de Lacsérène
  lacV: [146, 256, 2, 60],          // le village
  prairie: [144, 264, -114, 4],     // la prairie fournie
  sanct: [166, 246, -184, -112],    // le sanctuaire du dojo
};
const CX = -369;   // axe de la gare de Castelmijot
const S = { zF: 52.5, zT: 64, q1: 71, v1: 73.6, q2a: 76.2, q2b: 82.3, v2: 84.6, zB: 89.5, hw: 34 };
const LH = { x0: 148, x1: 216, z0: 64, z1: 73.8, track: 76.2, st0: 178, st1: 202 };   // halte de Lacsérène
const FR = { track: 112, x0: -272, x1: -160 };   // voie de la friche
const WH = { x: -214, z: 162, w: 50, d: 26, h: 21 };   // l'entrepôt n° 7
const DJ = { x: 206, z: -154, w: 32, d: 22 };   // le dojo
const PATH5 = [[200, 62], [200, 8], [194, -22], [204, -52], [196, -82], [206, -110], [206, -138]];
const STREAM = [[250, 58], [244, 34], [236, 8], [240, -28], [232, -62], [228, -96], [228, -118]];
const PONDS = [[186, -128, 7.5], [228, -127, 7.5]];
const BRIDGE5 = [234, 246, -29.8, -26.2];
/** données utiles à la grande carte de la région */
export const GARE_MAP = { PATH5, DJ, WH, FR, LH };

/** domaine praticable ajouté à la région (≤ 0 : on peut marcher) */
export function gareWD(lx, lz) {
  return Math.min(rectD(lx, lz, GR.friche), rectD(lx, lz, GR.lacG), rectD(lx, lz, GR.lacV), rectD(lx, lz, GR.prairie), rectD(lx, lz, GR.sanct), lineD(lx, lz, PATH5) - 7);
}
/** la gare est à la hauteur du plateau de Castelmijot (le relief n'en tient compte qu'à l'ouest) */
export function garePlateau(lx, lz) { return rectD(lx, lz, GR.gare) + Math.max(0, lx + 300) * 2; }
/** creux du ruisseau et des bassins */
export function gareDip(lx, lz) {
  if (lx < 130 || lx > 272 || lz > 72 || lz < -150) return 0;
  let d = 0; const s = lineD(lx, lz, STREAM); if (s < 3.4) d = smooth(3.4, 1.2, s) * 1.4;
  for (const [x, z, r] of PONDS) { const q = Math.hypot(lx - x, lz - z); if (q < r + 1.6) d = Math.max(d, smooth(r + 1.6, r - 1.5, q) * 1.6); }
  return d;
}
/** obstacles « durs » (voies, murs des quais, ruisseau, sbire devant l'entrepôt) */
export function gareBlocked(lx, lz) {
  if (lx < -320 && lx > -420 && lz > 48 && lz < 94) {   // gare de Castelmijot
    const x = lx - CX;
    if (lz > 52 && Math.abs(x) > 33.6) return true;
    if (lz > 52 && lz < 53.4 && Math.abs(x) > 16) return true;                                 // façade
    if (lz > S.q1 - 0.25 && lz < S.q2a + 0.25 && !(x > -28.6 && x < -25.4)) return true;       // voie 1 (sauf la traversée)
    if (lz > S.q2b - 0.25) return true;                                                       // voie 2, l'express
    return false;
  }
  if (lx > -275 && lx < -155 && lz > 100 && lz < 205) {   // friche
    if (lz < FR.track + 2.7) return true;
    const p = A && A.P && A.P(); if (p && p.adv && !p.adv.defeated.includes('hans5') && Math.hypot(lx - WH.x, lz - (WH.z - WH.d / 2 - 0.5)) < 4.4) { A.ADV.bump = 'hans5'; return true; }
    return false;
  }
  if (lx > 128 && lx < 250 && lz > 58 && lz < 92) {   // halte de Lacsérène
    if (lz > LH.z1 - 0.25) return true;
    if (lz > LH.z0 - 0.4 && (lx < LH.x0 + 0.4 || lx > LH.x1 - 0.4)) return true;
    if (lz > LH.z0 - 2.4 && lz < LH.z0 && lx > LH.x0 && lx < LH.x1 && !(lx > LH.st0 && lx < LH.st1)) return true;   // mur du quai : on monte par l'escalier
  }
  if (lx > 140 && lx < 268 && lz < 64 && lz > -190) {   // ruisseau et bassins
    if (lineD(lx, lz, STREAM) < 2.0 && !(lx > BRIDGE5[0] && lx < BRIDGE5[1] && lz > BRIDGE5[2] && lz < BRIDGE5[3])) return true;
    for (const [x, z, r] of PONDS) if (Math.hypot(lx - x, lz - z) < r - 0.3) return true;
  }
  return false;
}
/** nom de la zone (bannière, musique) */
export function gareZone(lx, lz) {
  if (rectD(lx, lz, GR.gare) <= 0 && lz > 51.5) return 'Gare de Castelmijot';
  if (rectD(lx, lz, GR.friche) < 6) return 'Friche de Rouillac';
  if (lx < 120) return null;
  if (rectD(lx, lz, GR.sanct) <= 0) return 'Sanctuaire de Lacsérène';
  if (rectD(lx, lz, GR.prairie) <= 0 && lz < 0) return 'Prairie de Lacsérène';
  if (rectD(lx, lz, GR.lacG) <= 2 || rectD(lx, lz, GR.lacV) <= 2) return 'Lacsérène';
  return null;
}
/** pas de barrière en bois là où il y a des murs, des voies ou de l'eau */
export function fenceSkip(x, z) { return rectD(x, z, GR.gare) < 7 || rectD(x, z, GR.lacG) < 4 || lineD(x, z, STREAM) < 5 || (Math.abs(z - FR.track) < 7 && x > -282 && x < -150); }
/** pas de buisson aléatoire sur les quais, les chemins, l'eau, les places */
export function gareClear(lx, lz) {
  if (rectD(lx, lz, GR.gare) < 4 || rectD(lx, lz, GR.friche) < 2) return true;
  if (lx < 125) return false;
  if (rectD(lx, lz, GR.lacG) < 3 || rectD(lx, lz, GR.lacV) <= 0 || rectD(lx, lz, GR.sanct) < 2 || lineD(lx, lz, PATH5) < 5 || lineD(lx, lz, STREAM) < 4) return true;
  return PONDS.some(([x, z, r]) => Math.hypot(lx - x, lz - z) < r + 3);
}
/** couleurs du sol : pavés, gravier, chemins clairs, pierre du sanctuaire, lit du ruisseau */
const TC = { pave: new THREE.Color('#d9cdb4'), gravel: new THREE.Color('#9a958a'), asph: new THREE.Color('#5e5b58'), path: new THREE.Color('#e3d2a8'), stone: new THREE.Color('#e6dfcf'), moss: new THREE.Color('#5f9a4a'), bed: new THREE.Color('#5a7a6a'), dirt: new THREE.Color('#8a7356') };
export function gareTint(lx, lz, c, n, neo = false) {
  if (lx < -150) {
    if (rectD(lx, lz, GR.gare) < 1) { c.lerp(TC.pave, 0.85); return; }
    if (rectD(lx, lz, GR.friche) < 3) { c.lerp(TC.gravel, 0.75 - 0.2 * Math.abs(n)); if (fbm(lx * 0.04 + 9, lz * 0.04, 2) > 0.12) c.lerp(TC.asph, 0.45); if (Math.abs(lz - FR.track) < 3.6) c.lerp(TC.dirt, 0.6); }
    return;
  }
  if (lx < 128 || lx > 275) return;
  if (rectD(lx, lz, GR.lacG) < 0.5) c.lerp(TC.pave, 0.8);
  if (Math.hypot(lx - 200, lz - 36) < 15) c.lerp(TC.pave, 0.8);
  const dp = lineD(lx, lz, PATH5); if (!neo && dp < 3.4) c.lerp(TC.path, smooth(3.4, 2.0, dp) * 0.9);   // nouveau style : gravier du nuanceur
  if (rectD(lx, lz, GR.sanct) <= 0) { if (rectD(lx, lz, [DJ.x - 22, DJ.x + 22, DJ.z - 16, DJ.z + 24]) <= 0) c.lerp(TC.stone, 0.65); else c.lerp(TC.moss, 0.25); }
  const s = lineD(lx, lz, STREAM); if (s < 3.2) c.lerp(TC.bed, smooth(3.2, 1.6, s));
  for (const [x, z, r] of PONDS) if (Math.hypot(lx - x, lz - z) < r + 1.2) c.lerp(TC.bed, 0.8);
}

/* =====================================================================
   TEXTURES
   ===================================================================== */
function rep(tex, x, y) { const t = tex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; }
function liveTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); draw(g, w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.redraw = d => { g.clearRect(0, 0, w, h); d(g, w, h); t.needsUpdate = true; }; return t; }
const paveTex = once(() => canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#cfc6b4'; g.fillRect(0, 0, W, H); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 226 + ((x * 7 + y * 3) % 5) * 5; g.fillStyle = `rgb(${v},${v - 8},${v - 24})`; g.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); } g.fillStyle = 'rgba(0,0,0,.05)'; for (let i = 0; i < 400; i++) g.fillRect(Math.random() * W, Math.random() * H, 2, 2); }));
const brickTex = once(() => canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#d8cfc0'; g.fillRect(0, 0, W, H); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const v = 150 + Math.random() * 40; g.fillStyle = `rgb(${v + 30},${v - 30},${v - 60})`; g.fillRect(x * 32 + (y % 2) * 16 + 1, y * 16 + 1, 30, 14); } }));
const corrugTex = once(() => canvasTex(256, 256, (g, W, H) => {
  for (let x = 0; x < W; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#5f6b74'); gr.addColorStop(0.5, '#a3b0b9'); gr.addColorStop(1, '#56626b'); g.fillStyle = gr; g.fillRect(x, 0, 16, H); }
  for (let k = 0; k < 22; k++) { const x = Math.random() * W, len = 40 + Math.random() * 170, y = Math.random() * 60, gr = g.createLinearGradient(0, y, 0, y + len); gr.addColorStop(0, 'rgba(150,70,25,.6)'); gr.addColorStop(1, 'rgba(150,70,25,0)'); g.fillStyle = gr; g.fillRect(x, y, 4 + Math.random() * 9, len); }
}));
const clockTex = once(() => canvasTex(256, 256, (g, W) => {
  const c = W / 2; g.fillStyle = '#fffdf6'; g.beginPath(); g.arc(c, c, 124, 0, TAU); g.fill(); g.strokeStyle = '#1d2a3a'; g.lineWidth = 6; g.stroke(); g.fillStyle = '#1d2a3a';
  for (let i = 0; i < 60; i++) { g.save(); g.translate(c, c); g.rotate(i / 60 * TAU); const big = i % 5 === 0; g.fillRect(big ? -4 : -1.5, -118, big ? 8 : 3, big ? 18 : 9); g.restore(); }
  g.font = 'bold 28px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; for (let i = 1; i <= 12; i++) { const a = i / 12 * TAU; g.fillText(String(i), c + Math.sin(a) * 80, c - Math.cos(a) * 80); }
  g.font = 'bold 13px sans-serif'; g.fillStyle = '#c0392b'; g.fillText('LUMIBRISE', c, c + 42);
}));
function vendTex(col, label) {
  return canvasTex(128, 256, (g, W, H) => {
    g.fillStyle = col; g.fillRect(0, 0, W, H); g.fillStyle = '#ffffff'; g.font = 'bold 17px sans-serif'; g.textAlign = 'center'; g.fillText(label, W / 2, 26);
    g.fillStyle = '#0d1a2e'; g.fillRect(10, 38, 80, 150); const cs = ['#e3350d', '#2a75bb', '#3ecf8e', '#ffd23a', '#ff8fc8', '#f2a93b'];
    for (let r = 0; r < 5; r++) for (let c = 0; c < 4; c++) { g.fillStyle = cs[(r * 4 + c + label.length) % cs.length]; g.fillRect(16 + c * 19, 46 + r * 29, 12, 22); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(18 + c * 19, 48 + r * 29, 3, 18); }
    g.fillStyle = '#c9ced6'; g.fillRect(96, 60, 24, 60); g.fillStyle = '#222'; g.fillRect(100, 70, 16, 6); g.fillRect(100, 90, 16, 20); g.fillStyle = '#111'; g.fillRect(20, 206, 70, 30);
  });
}
const logoTex = once(() => canvasTex(512, 64, (g, W, H) => {
  g.clearRect(0, 0, W, H); g.fillStyle = '#d8302a'; g.beginPath(); g.arc(30, 32, 24, Math.PI, 0); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(30, 32, 24, 0, Math.PI); g.fill(); g.fillStyle = '#1d2a3a'; g.fillRect(6, 29, 48, 6); g.beginPath(); g.arc(30, 32, 8, 0, TAU); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(30, 32, 4.5, 0, TAU); g.fill();
  g.font = 'italic bold 40px sans-serif'; g.textBaseline = 'middle'; g.fillStyle = '#1d3f7a'; g.fillText('EXPRESS LUMIBRISE', 66, 34);
}));
const grilleTex = once(() => canvasTex(128, 64, (g, W, H) => { g.fillStyle = '#2a2d33'; g.fillRect(0, 0, W, H); g.fillStyle = '#4a4f58'; for (let x = 4; x < W; x += 8) g.fillRect(x, 4, 4, H - 8); }));
const waterTex = once(() => { const t = canvasTex(128, 256, (g, W, H) => { g.fillStyle = '#4fb3dc'; g.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(255,255,255,${0.15 + Math.random() * 0.35})`; g.lineWidth = 1.5; const x = Math.random() * W, y = Math.random() * H; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 6, y + 3, x + 14, y); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const noteTex = once(() => canvasTex(64, 64, (g) => { g.fillStyle = '#fff6c8'; g.strokeStyle = '#a86a00'; g.lineWidth = 3; g.font = 'bold 50px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.strokeText('♪', 32, 34); g.fillText('♪', 32, 34); }));
const petalTex = once(() => canvasTex(32, 32, (g) => { g.fillStyle = '#ffc4da'; g.beginPath(); g.ellipse(16, 16, 12, 7, 0.5, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(13, 14, 5, 2, 0.5, 0, TAU); g.fill(); }));
const shaftTex = once(() => canvasTex(64, 256, (g, W, H) => { const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(255,248,210,0)'); gr.addColorStop(0.5, 'rgba(255,248,210,.9)'); gr.addColorStop(1, 'rgba(255,248,210,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); const gv = g.createLinearGradient(0, 0, 0, H); gv.addColorStop(0, 'rgba(0,0,0,1)'); gv.addColorStop(0.25, 'rgba(0,0,0,0)'); gv.addColorStop(0.8, 'rgba(0,0,0,0)'); gv.addColorStop(1, 'rgba(0,0,0,1)'); g.globalCompositeOperation = 'destination-out'; g.fillStyle = gv; g.fillRect(0, 0, W, H); }));
const shojiTex = once(() => canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#fbf3de'; g.fillRect(0, 0, W, H); g.strokeStyle = '#5a2416'; g.lineWidth = 10; g.strokeRect(0, 0, W, H); g.lineWidth = 5; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.stroke(); } for (let i = 1; i < 5; i++) { g.beginPath(); g.moveTo(0, i * H / 5); g.lineTo(W, i * H / 5); g.stroke(); } }));
const grassStageTex = once(() => canvasTex(128, 128, (g, W, H) => { g.fillStyle = '#7cba56'; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { const v = Math.random(); g.fillStyle = v < 0.5 ? 'rgba(60,120,40,.35)' : 'rgba(170,220,110,.3)'; g.fillRect(Math.random() * W, Math.random() * H, 1.5, 3 + Math.random() * 3); } for (let i = 0; i < 10; i++) { g.fillStyle = ['#fff4a0', '#ffffff', '#ffb3cf'][i % 3]; g.fillRect(Math.random() * W, Math.random() * H, 2.5, 2.5); } }));
const ballastTex = once(() => canvasTex(128, 128, (g, W, H) => {
  g.fillStyle = '#8b857a'; g.fillRect(0, 0, W, H); for (let i = 0; i < 700; i++) { const v = 100 + Math.random() * 80; g.fillStyle = `rgb(${v},${v - 4},${v - 12})`; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 2, 2 + Math.random() * 2); }
  for (const x of [14, 78]) { g.fillStyle = '#6a4a32'; g.fillRect(x, H * 0.1, 30, H * 0.8); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + 26, H * 0.1, 4, H * 0.8); }
}));
function boardRows(kind, f) {
  if (kind === 'arr') return [['10:20', 'EXPRESS', 'de Lacsérène', '2', f.derail && !f.trainOk ? 'RETARD' : 'ARRIVÉ'], ['10:55', 'OMNIBUS', 'du Plateau (Route 4)', '1', 'À L\'HEURE'], ['11:40', 'NAVETTE', 'de Rouillac', '1', f.derail && !f.trainOk ? 'SUPPRIMÉ' : 'À L\'HEURE']];
  if (f.derail && !f.trainOk) return [['10:42', 'EXPRESS', 'Lacsérène', '2', 'INTERROMPU'], ['11:05', 'DRAISINE', 'Friche de Rouillac', '2', 'SERVICE'], ['——', 'INFO', 'Incident à Rouillac', '-', 'RETARD']];
  if (f.trainOk) return [['10:42', 'EXPRESS', 'Lacsérène', '2', 'RÉTABLI'], ['11:05', 'EXPRESS', 'Friche de Rouillac', '2', 'À L\'HEURE'], ['11:30', 'EXPRESS', 'Lacsérène', '2', 'À L\'HEURE']];
  return [['10:42', 'EXPRESS', 'Lacsérène', '2', 'À L\'HEURE'], ['11:05', 'NAVETTE', 'Friche de Rouillac', '1', 'SUPPRIMÉ'], ['11:30', 'EXPRESS', 'Lacsérène', '2', 'À L\'HEURE']];
}
function drawBoard(title, rows) {
  return (g, W, H) => {
    g.fillStyle = '#0d1a2e'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d3f7a'; g.fillRect(0, 0, W, 50);
    g.fillStyle = '#ffffff'; g.font = 'bold 32px sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText(title, 18, 26);
    g.font = 'bold 17px sans-serif'; g.fillStyle = '#9fc3ff'; const cols = [18, 120, 270, 690, 770]; ['HEURE', 'TRAIN', 'DESTINATION', 'VOIE', 'INFO'].forEach((h, i) => g.fillText(h, cols[i], 68));
    rows.forEach((r, j) => { const y = 106 + j * 48; g.fillStyle = j % 2 ? 'rgba(255,255,255,.04)' : 'rgba(255,255,255,.08)'; g.fillRect(8, y - 22, W - 16, 44); g.font = 'bold 25px monospace';
      r.forEach((txt, i) => { g.fillStyle = i === 4 ? (/INTERROMPU|SUPPRIMÉ|RETARD/.test(txt) ? '#ff5a4a' : /HEURE|ARRIVÉ|SERVICE|RÉTABLI/.test(txt) ? '#7dff8a' : '#ffd84a') : '#ffd84a'; g.fillText(txt, cols[i], y); }); });
  };
}

/* =====================================================================
   PETITS OUTILS DE CONSTRUCTION
   ===================================================================== */
function bx(parent, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; b.castShadow = b.receiveShadow = true; parent.add(b); return b; }
function cyl(parent, rt, rb, h, m, x, y, z, seg = 12) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; parent.add(c); return c; }
function glow(parent, x, y, z, col, s) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; parent.add(sp); return sp; }
/** fusionne les pièces immobiles par matériau (beaucoup moins d'objets à dessiner) */
function merge(parent, st) {
  const m = mergeByMat(st); parent.remove(st); parent.add(m);
  m.traverse(o => { if (!o.isMesh) return; const mt = o.material; if (mt.transparent || (mt.emissive && mt.emissive.getHex() && mt.emissiveIntensity > 0.4)) o.userData.noToon = true; if (mt.transparent) { o.castShadow = false; o.renderOrder = 2; } });
  return m;
}
function glassM(col = '#cfe9ff', op = 0.24) { const g = new THREE.MeshStandardMaterial({ color: col, transparent: true, opacity: op, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }); g.userData.noToon = true; return g; }
function lampPost(parent, st, x, y, z, h = 5.2, col = '#fff1c4') {
  const steel = M('#2f3a44', { metalness: 0.6, roughness: 0.4 });
  cyl(st, 0.12, 0.18, h, steel, x, y + h / 2, z, 8); bx(st, 0.5, 0.3, 0.5, steel, x, y + h + 0.1, z);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 8), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.4 })); bulb.position.set(x, y + h - 0.2, z); st.add(bulb);
  glow(parent, x, y + h - 0.2, z, '#ffe2a0', 2.4);
}
function bench(st, x, y, z, ry, wood, steel) {
  const g = benchModel(0.92); g.position.set(x, y, z); g.rotation.y = ry; st.add(g);   // banc 3D (vie.js)
}
function luggageCart(st, x, y, z, ry, T) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; st.add(g);
  bx(g, 2.6, 0.18, 1.4, T.steel, 0, 0.55, 0); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) bx(g, 0.18, 0.42, 0.18, T.dark, a * 1.1, 0.24, b * 0.55);
  bx(g, 0.1, 1.4, 1.4, T.steel, 1.3, 1.3, 0); bx(g, 0.1, 0.1, 1.4, T.steel, 1.3, 2.0, 0);
  const cols = ['#c0392b', '#2a75bb', '#e0a030', '#3d8a4a'];
  bx(g, 1.4, 0.8, 1.0, M(cols[Math.abs(Math.round(x)) % 4]), -0.5, 1.05, 0); bx(g, 1.0, 0.6, 0.8, M(cols[(Math.abs(Math.round(x)) + 1) % 4]), -0.4, 1.75, 0.05); bx(g, 0.8, 0.9, 0.5, M(cols[(Math.abs(Math.round(z)) + 2) % 4]), 0.6, 1.1, 0.2);
}
/** voie ferrée : ballast, traverses (instances), rails */
function track(g, st, x0, x1, z, y, T) {
  const L = x1 - x0, cx = (x0 + x1) / 2;
  bx(st, L, 0.65, 4.4, T.ballast, cx, y - 0.075, z);
  const n = Math.floor(L / 1.2), sl = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, 0.18, 3.0), T.sleeper, n), m4 = new THREE.Matrix4();
  for (let i = 0; i < n; i++) sl.setMatrixAt(i, m4.makeTranslation(x0 + 0.6 + i * 1.2, y + 0.34, z));
  sl.castShadow = sl.receiveShadow = true; sl.computeBoundingSphere(); g.add(sl);
  for (const s of [-1, 1]) bx(st, L, 0.2, 0.16, T.rail, cx, y + 0.45, z + s * 0.78);
}
/** portail de tunnel dans la montagne : arche de pierre, bouche sombre, rochers tout autour */
function tunnelPortal(group, wx, wy, wz, ry, w = 9, h = 8.5) {
  const g = new THREE.Group(); g.position.set(wx, wy, wz); g.rotation.y = ry; group.add(g);
  const stone = M('#8d877c'), stone2 = M('#76705f'), rock = M('#7f7a6e', { flatShading: true }), st = new THREE.Group(); g.add(st);
  const dark = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: '#050505' })); dark.position.set(0, h / 2, -0.6); dark.userData.noToon = true; g.add(dark);
  const half = new THREE.Mesh(new THREE.CircleGeometry(w / 2, 24, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#050505' })); half.position.set(0, h, -0.6); half.userData.noToon = true; g.add(half);
  for (const s of [-1, 1]) bx(st, 1.6, h + 0.4, 2.4, stone, s * (w / 2 + 0.8), (h + 0.4) / 2, 0.2);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(w / 2 + 0.8, 0.8, 8, 24, Math.PI), stone2); ring.position.set(0, h, 0.2); st.add(ring);
  bx(st, w + 6, 2.2, 2.6, stone, 0, h + w / 2 + 1.6, 0.2);
  const R = mulberry32(Math.round(wx * 3 + wz));
  for (let i = 0; i < 16; i++) { const r = 4 + R() * 6, a = R() * Math.PI, d = w / 2 + 4 + R() * 9; const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rock); b.position.set(Math.cos(a) * d * (R() < 0.5 ? 1 : -1), Math.sin(a) * d * 0.8 + 1, -r * 0.6 - R() * 4); b.rotation.set(R() * 3, R() * 3, R() * 3); st.add(b); }
  for (let i = 0; i < 6; i++) { const r = 6 + R() * 5; const b = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rock); b.position.set((R() - 0.5) * (w + 8), h + w / 2 + 3 + R() * 6, -r - R() * 3); b.rotation.set(R() * 3, R() * 3, R() * 3); st.add(b); }
  merge(g, st); return g;
}

/* =====================================================================
   LE TRAIN EXPRESS (locomotive + voitures, portes coulissantes, vitres)
   repère : x le long du train (avant = +x), y = 0 au-dessus du rail
   ===================================================================== */
const LOCO = 14, CAR = 12.6, GAP = 0.6;
const trainMats = once(() => {
  const T = {
    white: M('#f4f1e8', { roughness: 0.45 }), blue: M('#1d3f7a', { roughness: 0.5 }), red: M('#d8302a', { roughness: 0.45 }), gold: M('#f2c94c', { metalness: 0.4, roughness: 0.35 }),
    dark: M('#24272d', { metalness: 0.5, roughness: 0.5 }), grey: M('#8a8f99', { metalness: 0.5, roughness: 0.4 }), black: M('#121316'), steel: M('#6a737e', { metalness: 0.6, roughness: 0.4 }),
    glass: glassM('#bfe6ff', 0.26), wind: new THREE.MeshStandardMaterial({ color: '#1b2a3f', metalness: 0.7, roughness: 0.12, emissive: '#22344e', emissiveIntensity: 0.3 }),
    seat: M('#2f5ea8', { roughness: 0.9 }), floor: M('#5c6068'), light: new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#fff1c0', emissiveIntensity: 1.2 }),
    lamp: new THREE.MeshStandardMaterial({ color: '#fffbe6', emissive: '#fff3b0', emissiveIntensity: 2 }), roof: M('#a9afb8', { metalness: 0.4, roughness: 0.45, side: THREE.DoubleSide }),
    logo: new THREE.MeshStandardMaterial({ map: logoTex(), transparent: true, alphaTest: 0.1, roughness: 0.5 }), grille: new THREE.MeshStandardMaterial({ map: grilleTex(), roughness: 0.6, metalness: 0.4 }),
    carpet: M('#7a2430', { roughness: 1 }), curtain: M('#d9b45a', { roughness: 0.95 }),
    screen: new THREE.MeshBasicMaterial({ map: canvasTex(256, 64, (g, W, H) => { g.fillStyle = '#10141c'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffb02a'; g.font = 'bold 22px monospace'; g.fillText('EXPRESS LUMIBRISE', 10, 26); g.fillStyle = '#ffe08a'; g.font = '18px monospace'; g.fillText('▸ Prochain arrêt : Lacsérène', 10, 52); }) }),
    wood: M('#8a5a32'), ballast: M('#8b857a', { roughness: 1 }), sleeper: M('#5e4330', { roughness: 0.95 }), rail: M('#9aa0a8', { metalness: 0.8, roughness: 0.3 }),
  };
  T.wind.userData.noToon = true; return T;
});
function bogie(v, st, T, x, wheels) {
  bx(st, 3.0, 0.45, 3.0, T.dark, x, 0.62, 0); for (const s of [-1, 1]) bx(st, 3.2, 0.5, 0.14, T.black, x, 0.5, s * 1.08);
  const wg = new THREE.CylinderGeometry(0.45, 0.45, 0.16, 16).rotateX(Math.PI / 2);
  for (const ax of [-0.85, 0.85]) for (const s of [-1, 1]) { const w = new THREE.Mesh(wg, T.black); w.position.set(x + ax, 0.45, s * 0.78); w.castShadow = true; v.add(w); wheels.push(w); }
}
function seatPair(st, T, x, z, dir) {
  bx(st, 0.6, 0.55, 1.2, T.dark, x, 1.12, z); bx(st, 0.95, 0.3, 1.5, T.seat, x, 1.5, z);
  bx(st, 0.22, 1.35, 1.5, T.seat, x + dir * 0.46, 2.25, z); bx(st, 0.24, 0.32, 1.0, T.white, x + dir * 0.48, 2.78, z);
}
function roofHalf(L, T) { const r = new THREE.Mesh(new THREE.CylinderGeometry(2.12, 2.12, L, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), T.roof); r.scale.y = 0.3; return r; }
function makeCar(T, num, doors, wheels) {
  const v = new THREE.Group(), st = new THREE.Group(), L = CAR, h = L / 2; v.add(st);
  bx(st, L, 0.3, 4.1, T.dark, 0, 0.7, 0); bx(st, L - 0.4, 0.04, 3.9, T.floor, 0, 0.87, 0); bx(st, L - 1.4, 0.5, 3.4, T.dark, 0, 0.3, 0);
  const segs = [[h, h - 1], [h - 2.6, -h + 2.6], [-h + 1, -h]];
  for (const s of [-1, 1]) {
    const z = s * 2.05;
    for (const [a, b] of segs) {
      const w = a - b, cx = (a + b) / 2; bx(st, w, 1.1, 0.12, T.blue, cx, 1.4, z); bx(st, w, 0.14, 0.16, T.red, cx, 1.97, z);
      if (w < 2) bx(st, w, 2.1, 0.12, T.white, cx, 3.05, z);
    }
    const mA = h - 2.6, mB = -h + 2.6, mw = mA - mB, nP = Math.round(mw / 1.95);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(mw, 2.1), T.glass); gl.position.set(0, 3.05, z); st.add(gl);
    for (let k = 0; k <= nP; k++) { bx(st, 0.3, 2.1, 0.14, T.white, mB + k * mw / nP, 3.05, z); bx(st, 0.36, 2.2, 0.05, T.curtain, mB + k * mw / nP, 3.1, s * 1.95); }
    bx(st, L, 0.9, 0.12, T.white, 0, 4.55, z); bx(st, L, 0.1, 0.16, T.gold, 0, 4.12, z);
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.65), T.logo); lg.position.set(-0.6, 4.6, s * 2.12); if (s < 0) lg.rotation.y = Math.PI; st.add(lg);
  }
  const roof = roofHalf(L, T); roof.position.y = 5.0; st.add(roof);
  for (const s of [-1, 1]) bx(st, 0.14, 4.2, 4.1, T.white, s * (h - 0.07), 2.95, 0);
  bx(st, 0.62, 3.4, 2.3, T.grey, h + 0.31, 2.65, 0); for (let r = 0; r < 5; r++) bx(st, 0.05, 3.52, 2.42, T.dark, h + 0.08 + r * 0.12, 2.65, 0);   // soufflet en accordéon
  bx(st, 0.05, 2.9, 1.3, T.white, h + 0.64, 2.45, 0); bx(st, 0.06, 1.0, 0.85, T.wind, h + 0.65, 3.05, 0); bx(st, 0.06, 0.12, 1.3, T.red, h + 0.66, 1.95, 0);   // porte d'intercirculation
  bx(st, L - 1.6, 0.03, 0.9, T.carpet, 0, 0.9, 0);
  { const sc = new THREE.Mesh(new THREE.PlaneGeometry(2.0, 0.5).rotateY(-Math.PI / 2), T.screen); sc.position.set(h - 0.16, 4.35, 0); sc.userData.noToon = true; st.add(sc); }
  for (let x = h - 3.6, k = 0; x > -h + 2.9; x -= 1.95, k++) for (const s of [-1, 1]) seatPair(st, T, x, s * 1.25, k % 2 ? 1 : -1);
  bx(st, L - 1.4, 0.06, 0.45, T.light, 0, 4.96, 0); for (const s of [-1, 1]) bx(st, L - 5.6, 0.06, 0.6, T.grey, 0, 4.05, s * 1.6);
  for (const x of [h - 2.3, -h + 2.3]) bogie(v, st, T, x, wheels);
  // portes coulissantes (deux par côté)
  for (const [a, b] of [[h - 1, h - 2.6], [-h + 2.6, -h + 1]]) for (const s of [-1, 1]) {
    const cx = (a + b) / 2, leaves = [];
    for (const k of [-1, 1]) { const lf = new THREE.Group(); lf.position.set(cx + k * 0.4, 0, s * 2.03); const pnl = new THREE.Mesh(new THREE.BoxGeometry(0.78, 3.2, 0.08), T.red); pnl.position.y = 2.45; pnl.castShadow = true; lf.add(pnl); const w = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 1.1), T.glass); w.position.set(0, 3.1, s * 0.05); lf.add(w); v.add(lf); leaves.push({ m: lf, x0: lf.position.x, k }); }
    const ind = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.14, 0.06), new THREE.MeshStandardMaterial({ color: '#ffb02a', emissive: '#ff9a00', emissiveIntensity: 0 })); ind.position.set(cx, 4.25, s * 2.13); ind.userData.noToon = true; v.add(ind);
    doors.push({ v, leaves, cx, s, k: 0, ind });
  }
  const numT = canvasTex(64, 64, g => { g.fillStyle = '#1d3f7a'; g.beginPath(); g.arc(32, 32, 28, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 40px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 32, 35); });
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ map: numT })); n.position.set(h - 0.5, 3.2, s * 2.13); if (s < 0) n.rotation.y = Math.PI; n.userData.noToon = true; v.add(n); }
  v.add(merge(v, st)); v.userData.len = L; return v;
}
function makeLoco(T, wheels) {
  const v = new THREE.Group(), st = new THREE.Group(); v.add(st);
  bx(st, 13.4, 0.3, 4.0, T.dark, -0.3, 0.7, 0); bx(st, 12.4, 0.5, 3.4, T.dark, -0.4, 0.3, 0);
  bx(st, 10.6, 1.1, 4.2, T.blue, -1.7, 1.4, 0); bx(st, 10.64, 0.14, 4.26, T.red, -1.7, 1.97, 0); bx(st, 10.6, 3.04, 4.2, T.white, -1.7, 3.48, 0); bx(st, 10.64, 0.1, 4.26, T.gold, -1.7, 4.12, 0);
  const roof = roofHalf(10.6, T); roof.position.set(-1.7, 5.0, 0); st.add(roof);
  for (const s of [-1, 1]) {
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(5, 1.3), T.grille); gr.position.set(-3.4, 3.2, s * 2.11); if (s < 0) gr.rotation.y = Math.PI; st.add(gr);
    const cw = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.2), T.wind); cw.position.set(2.6, 3.7, s * 2.11); if (s < 0) cw.rotation.y = Math.PI; st.add(cw);
    const lg = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 0.65), T.logo); lg.position.set(-3.2, 4.55, s * 2.12); if (s < 0) lg.rotation.y = Math.PI; st.add(lg);
  }
  // le nez profilé (profil extrudé), jupe bleue, pare-brise incliné
  const prof = (pts, depth, m) => { const sh = new THREE.Shape(); pts.forEach(([x, y], i) => i ? sh.lineTo(x, y) : sh.moveTo(x, y)); const geo = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2 }); geo.translate(0, 0, -depth / 2); const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; st.add(me); return me; };
  prof([[3.6, 0.55], [7.0, 0.55], [7.2, 1.3], [6.7, 2.4], [5.6, 4.0], [4.4, 4.9], [3.6, 5.0]], 4.16, T.white);
  prof([[3.6, 0.55], [7.0, 0.55], [7.2, 1.3], [7.03, 1.9], [3.6, 1.9]], 4.24, T.blue);
  prof([[3.6, 1.9], [7.03, 1.9], [6.96, 2.04], [3.6, 2.04]], 4.25, T.red);
  { const ang = Math.atan2(1.1, 1.6), ws = new THREE.Mesh(new THREE.PlaneGeometry(3.7, 1.94).rotateY(Math.PI / 2).rotateZ(ang), T.wind); ws.position.set(6.15 + Math.cos(ang) * 0.06, 3.2 + Math.sin(ang) * 0.06, 0); st.add(ws); }
  for (const s of [-1, 1]) { const hl = new THREE.Mesh(new THREE.CircleGeometry(0.26, 16).rotateY(Math.PI / 2), T.lamp); hl.position.set(7.17, 1.5, s * 1.3); st.add(hl); glow(v, 7.4, 1.5, s * 1.3, '#fff3c0', 1.6); }
  bx(st, 0.5, 0.5, 1.2, T.dark, 7.3, 0.9, 0);
  // pantographe
  bx(st, 1.6, 0.25, 1.6, T.dark, -3.5, 5.55, 0); for (const s of [-1, 1]) { const a = bx(st, 0.1, 2.0, 0.1, T.grey, -3.5 + s * 0.45, 6.4, 0); a.rotation.z = s * 0.55; }
  bx(st, 0.18, 0.12, 2.6, T.grey, -3.5, 7.25, 0); bx(st, 2.4, 0.5, 1.8, T.grey, 0.4, 5.55, 0); bx(st, 1.6, 0.4, 1.4, T.grey, -6.2, 5.5, 0);
  for (const x of [3.6, -4.6]) bogie(v, st, T, x, wheels);
  v.add(merge(v, st)); v.userData.len = LOCO; return v;
}
function makeTrain(nCars = 3) {
  const T = trainMats(), g = new THREE.Group(), veh = [], doors = [], wheels = [];
  let x = 0;
  const lo = makeLoco(T, wheels); lo.position.x = x - LOCO / 2 - (-0.0); g.add(lo); veh.push(lo); x -= LOCO + GAP;
  // la loco est construite de −7 à +7,2 : son centre est à −7 du nez
  lo.position.x = -7.2;
  for (let i = 0; i < nCars; i++) { const c = makeCar(T, i + 1, doors, wheels); c.position.x = x - CAR / 2; g.add(c); veh.push(c); x -= CAR + GAP; }
  g.userData = { veh, doors, wheels, len: -x - GAP, base: veh.map(v => v.position.x), noCull: true };
  return g;
}
/** installe le dresseur assis dans une voiture (côté fenêtre « side ») ; renvoie la position monde de ses pieds */
const _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion(), _sv = new THREE.Vector3(), _ss = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
const _sh = new THREE.Vector3();
/** position (repère de la voiture) d'un personnage assis : ses hanches posées au fond du coussin du siège x */
function seatLocal(ch, x, z, dir, out) {
  const hl = ch.hips && ch.base === 'sit' ? ch.hips() : null;
  if (!hl || hl.y < 0.4 || hl.y > 2.2) return out.set(x - dir * 0.73, 0.8, z);   // repli : mesures de l'animation « assis » d'origine
  hl.multiply(ch.group.scale);
  return out.set(x + dir * 0.1 + dir * hl.z, 1.74 - hl.y, z - dir * hl.x);
}
function seatPlayer(car, side, bounce = 0) {
  const p = A.P(), tr = p.trainer, k = 2, x = CAR / 2 - 3.6 - k * 1.95, dir = -1;
  car.updateMatrixWorld(true);
  seatLocal(tr, x, side * 1.25, dir, _sh); _sh.y += bounce;
  _sm.compose(_sh, _sq.setFromAxisAngle(_up, -dir * Math.PI / 2), _ss.set(1, 1, 1)).premultiply(car.matrixWorld);
  _sm.decompose(_sv, _sq, _ss); tr.group.position.copy(_sv); tr.group.quaternion.copy(_sq); tr.group.visible = true;
  p.tpos.copy(_sv); p.tvy = 0; p.tGround = true;
  return _sh.set(x + dir * 0.1, 1.74, side * 1.25).applyMatrix4(car.matrixWorld);   // les hanches, dans le monde
}
/** remet le dresseur debout, bien droit */
function standUp(yaw) { const tr = A.P().trainer; tr.group.rotation.set(0, yaw, 0); tr.setBase && tr.setBase('idle'); }
function whistle() { if (!Sound.ctx || !Sound.tone) return; const t = Sound.now(); Sound.tone(1480, t, 0.32, 'sine', 0.05); Sound.tone(1980, t + 0.05, 0.55, 'sine', 0.04); Sound.tone(1480, t + 0.7, 0.9, 'sine', 0.05); Sound.tone(1980, t + 0.75, 0.85, 'sine', 0.035); }

/* le départ et l'arrivée, filmés sur le quai avec le vrai train de la gare (le dresseur assis à la fenêtre) */
const STATION_TRAIN = { mijot: () => GS.express, friche: () => GS.fTrain, lac: () => GS.lTrain };
const STATION_SIDE = { mijot: -1, friche: 1, lac: -1 };   // côté du quai par rapport à la voie
async function stationScene(stId, mode) {
  const train = STATION_TRAIN[stId] && STATION_TRAIN[stId](); if (!train) return false;
  if (!(train.userData.__cull ? train.userData.__cull.want : train.visible)) return false;   // (un train lointain est masqué par la distance : on regarde s'il doit être là)
  const ADV = A.ADV, X = A.X(), p = A.P(), tr = p.trainer, side = STATION_SIDE[stId], u = train.userData, car = u.veh[1];
  const x0 = train.position.x, tz = train.position.z, dep = mode === 'dep', DUR = dep ? 6.6 : 7.4, ACC = 3.2, T0 = 2.3, TA = 4.6;
  const doors = u.doors.filter(d => d.s === side), head = new THREE.Vector3(), head0 = new THREE.Vector3();
  const setDoors = k => doors.forEach(d => { d.k = k; for (const l of d.leaves) l.m.position.x = l.x0 + l.k * 0.76 * k; if (d.ind) d.ind.material.emissiveIntensity = 0; });
  setDoors(dep ? 1 : 0); tr.setBase && tr.setBase('sit');
  ADV.rideZone = dep ? STATIONS[stId].name : 'Express Lumibrise';
  ADV.cine = { snap: true, pos: new THREE.Vector3(), look: new THREE.Vector3() };
  let t = 0, run = false, done = null, shot = -1, closed = false, blown = false, opened = false;
  const frame = dt => {
    // le train : il démarre doucement (départ) ou freine jusqu'à son arrêt (arrivée)
    const off = dep ? (t < T0 ? 0 : 0.5 * ACC * (t - T0) ** 2) : (t < TA ? -0.5 * ACC * (TA - t) ** 2 : 0);
    const v = dep ? Math.max(0, ACC * (t - T0)) : Math.max(0, ACC * (TA - t));
    train.position.x = x0 + off;
    for (const w of u.wheels) w.rotation.z -= v * dt / 0.45;
    u.veh.forEach((vh, i) => { vh.position.y = v > 0.1 ? Math.sin(t * 9 + i) * 0.025 * Math.min(1, v / 6) : 0; });
    // les portes côté quai
    const open = dep ? t < 0.8 : t > TA + 0.7;
    doors.forEach(d => animDoor(d, open, dt));
    if (dep && t > 0.8 && !closed) { closed = true; Sound.sfx && Sound.sfx('door', 0.35); }
    if (dep && t > 1.4 && !blown) { blown = true; whistle(); }
    if (!dep && t > TA + 0.7 && !opened) { opened = true; Sound.sfx && Sound.sfx('door', 0.35); chime(); }
    // le dresseur, assis à la fenêtre côté quai
    head.copy(seatPlayer(car, side)); head.y += 0.75; if (t === 0 || !head0.lengthSq()) head0.copy(head);
    // plans : la fenêtre en gros plan, puis le train qui part (ou qui arrive) vu du quai
    const close = dep ? t < T0 + 0.2 : t > TA - 0.2, c = ADV.cine;
    const want = close ? 0 : 1; if (want !== shot) { shot = want; c.snap = true; }
    if (close) { c.pos.set(head.x - 1.5, head.y + 0.25, tz + side * 4.7); c.look.set(head.x + 0.3, head.y - 0.2, tz + side * 1.1); }
    else if (dep) { c.pos.set(x0 - 4, head0.y + 0.7, tz + side * 6.2); c.look.set(head.x, head.y - 0.3, tz); }
    else { c.pos.set(x0 - 2, head0.y + 0.9, tz + side * 6.5); c.look.set(Math.max(head.x, x0 - 60), head.y - 0.3, tz); }
  };
  ADV.ride = dt => { const d = Math.min(dt, 0.05); if (run) t += d; frame(run ? d : 0); if (run && t >= DUR && done) { run = false; done(); } };
  ADV.ride(0); X.snapCam && X.snapCam();
  if (!dep) X.toast('🎙️ « Mesdames et messieurs, nous arrivons en gare de ' + STATIONS[stId].name + '. »', 3800);
  await wait(150); await A.fade(false);
  await new Promise(res => { done = res; run = true; });
  await A.fade(true);
  ADV.ride = null; ADV.cine = null; train.position.x = x0; u.veh.forEach(vh => { vh.position.y = 0; }); setDoors(0);
  return true;
}
function resetPose(tr) { const u = tr.userData; u.veh.forEach((v, i) => { v.position.set(u.base[i], 0, 0); v.rotation.set(0, 0, 0); }); }
/** déraillement : la loco pique du nez hors des rails, les voitures se mettent en portefeuille */
const DERAIL = [[2.6, -0.45, 5.4, 0.18, 0.46, -0.06], [0.7, -0.28, 1.7, -0.12, 0.15, 0], [-0.3, -0.1, 0.35, 0.05, -0.04, 0], [-0.7, 0, 0, 0, 0, 0]];
function derailPose(tr, k = 1) { const u = tr.userData; u.veh.forEach((v, i) => { const d = DERAIL[Math.min(i, 3)]; v.position.set(u.base[i] + d[0] * k, d[1] * k, d[2] * k); v.rotation.set(d[3] * k, d[4] * k, d[5] * k); }); }
function derailAnim(tr, c) {
  derailPose(tr, smooth(0, 1, c));
  const u = tr.userData, b = Math.sin(Math.PI * Math.min(1, c * 1.3)) * (1 - c * 0.6) * (c < 1 ? 1 : 0), lo = u.veh[0];
  lo.position.y += b * 1.5; lo.rotation.z += b * 0.32; lo.rotation.x += Math.sin(c * 10) * 0.07 * (1 - c);
  u.veh.slice(1).forEach((v, i) => { v.position.y += Math.abs(Math.sin(c * 15 + i)) * 0.3 * (1 - c); v.rotation.x += Math.sin(c * 12 + i * 2) * 0.06 * (1 - c); });
}
function animDoor(d, open, dt) {
  const k0 = d.k; d.k += ((open ? 1 : 0) - d.k) * Math.min(1, dt * 5);
  if (Math.abs(d.k - k0) < 1e-4) return;
  for (const l of d.leaves) l.m.position.x = l.x0 + l.k * 0.76 * d.k;
  if (d.ind) d.ind.material.emissiveIntensity = d.k > 0.05 && d.k < 0.95 ? 2 : d.k > 0.5 ? 0.6 : 0;
  if (k0 < 0.05 && d.k >= 0.05) { Sound.tone && Sound.ctx && (Sound.tone(880, Sound.now(), 0.12, 'sine', 0.04), Sound.tone(660, Sound.now() + 0.14, 0.16, 'sine', 0.04)); Sound.noise && Sound.ctx && Sound.noise(1400, 0.5, 0.5, 0.05, 0.1); }
}
function makeDraisine() {
  const T = trainMats(), g = new THREE.Group(), st = new THREE.Group(); g.add(st);
  bx(st, 3.4, 0.3, 2.4, T.wood, 0, 1.05, 0); bx(st, 3.0, 0.5, 1.6, T.dark, 0, 0.65, 0);
  for (const s of [-1, 1]) { bx(st, 3.4, 0.08, 0.08, T.grey, 0, 2.0, s * 1.15); for (const x of [-1.6, 0, 1.6]) bx(st, 0.08, 0.8, 0.08, T.grey, x, 1.6, s * 1.15); }
  bx(st, 0.3, 1.5, 0.3, T.dark, 0, 1.95, 0); bx(st, 0.6, 0.12, 2.4, T.red, 1.4, 1.26, 0);
  const lever = new THREE.Group(); lever.position.set(0, 2.75, 0); g.add(lever); bx(lever, 2.8, 0.14, 0.14, T.red, 0, 0, 0); for (const s of [-1, 1]) bx(lever, 0.12, 0.12, 1.4, T.dark, s * 1.4, 0, 0);
  const wheels = [], wg = new THREE.CylinderGeometry(0.4, 0.4, 0.14, 14).rotateX(Math.PI / 2);
  for (const x of [-1.1, 1.1]) for (const s of [-1, 1]) { const w = new THREE.Mesh(wg, T.black); w.position.set(x, 0.4, s * 0.78); g.add(w); wheels.push(w); }
  merge(g, st); g.userData = { lever, wheels, noCull: true }; return g;
}

/* =====================================================================
   OUTILS (région)
   ===================================================================== */
const GS = { anims: [], gates: [], doors: [], boards: [], annT: 14, hum: null, humG: 0, lacDoors: [], smoke: [], petals: [], koi: [], fx: [], dyn: [], cols: { derail: [] } };
const W = (lx, lz, dy = 0) => new THREE.Vector3(A.RX + lx, A.heightLocal(lx, lz) + dy, A.RZ + lz);
function floorRect(x0, x1, z0, z1, y) { A.addFloor(A.RX + (x0 + x1) / 2, A.RZ + (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, y); }
function boxW(x0, x1, z0, z1) { const b = { x0: A.RX + x0, x1: A.RX + x1, z0: A.RZ + z0, z1: A.RZ + z1 }; A.REGION.boxes.push(b); return b; }
function colW(lx, lz, r) { const c = { x: A.RX + lx, z: A.RZ + lz, r }; A.REGION.colliders.push(c); return c; }
function setCols(list, on) { for (const c of list) { const arr = c.r !== undefined ? A.REGION.colliders : A.REGION.boxes, i = arr.indexOf(c); if (on && i < 0) arr.push(c); if (!on && i >= 0) arr.splice(i, 1); } }
function texBoxM(tex, w, h, col = '#ffffff', o = {}) { return new THREE.MeshStandardMaterial({ map: rep(tex, w, h), color: col, roughness: 0.85, ...o }); }
function poster(lines, bg, fg, accent) {
  return canvasTex(256, 360, (g, W2, H) => {
    g.fillStyle = bg; g.fillRect(0, 0, W2, H); g.fillStyle = accent; g.fillRect(0, H - 70, W2, 70); g.beginPath(); g.arc(W2 / 2, 140, 70, 0, TAU); g.fill();
    g.fillStyle = fg; g.textAlign = 'center'; g.font = 'bold 30px Fredoka, sans-serif'; g.fillText(lines[0], W2 / 2, 42);
    g.font = 'bold 19px sans-serif'; lines.slice(1).forEach((l, i) => g.fillText(l, W2 / 2, H - 42 + i * 22 - (lines.length - 2) * 11));
    g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(6, 6, W2 - 12, H - 12);
  });
}

/* =====================================================================
   LA GARE DE CASTELMIJOT
   repère local : x = lx − CX, y au-dessus du pavé de la place (Y0), z = lz
   ===================================================================== */
function buildStation(group) {
  const Y0 = A.heightLocal(CX, 60), FY = 1.4, g = new THREE.Group(); g.position.set(A.RX + CX, Y0, A.RZ); group.add(g);
  const st = new THREE.Group(); g.add(st); GS.Y0 = Y0; GS.stG = g;
  const T = trainMats(), hw = S.hw, wallTop = FY + 9.5;
  const brick = texBoxM(brickTex(), 10, 3, '#f0d8c8'), stone = M('#e9e0cc'), steel = M('#2f3a44', { metalness: 0.6, roughness: 0.4 }), steel2 = M('#46525e', { metalness: 0.6, roughness: 0.35 });
  const wood = M('#a0683a', { roughness: 0.7 }), yellow = M('#ffd23a', { roughness: 0.6 }), white = M('#f4f1e8'), green = M('#3d6b4a');
  // ---- dalles : hall + quai 1, quai 2, traversée en planches, marches de la façade
  const pave1 = texBoxM(paveTex(), 34, 9.25), pave2 = texBoxM(paveTex(), 34, 3);
  bx(st, hw * 2, 1.6, S.q1 - S.zF, pave1, 0, FY - 0.8, (S.zF + S.q1) / 2);
  bx(st, hw * 2, 1.6, S.q2b - S.q2a, pave2, 0, FY - 0.8, (S.q2a + S.q2b) / 2);
  bx(st, 3.4, 0.25, S.q2a - S.q1 + 0.2, wood, -27, FY - 0.125, (S.q1 + S.q2a) / 2); for (const z of [72.2, 75]) bx(st, 3.0, FY - 0.25, 0.4, steel, -27, (FY - 0.25) / 2, z);
  for (let k = 0; k < 3; k++) bx(st, 32 - k * 0.001, (k + 1) * FY / 3, 3 - k, stone, 0, (k + 1) * FY / 6, S.zF - 3 + (k + (3 - k) / 2));
  floorRect(CX - hw, CX + hw, S.zF, S.q1, Y0 + FY); floorRect(CX - hw, CX + hw, S.q2a, S.q2b, Y0 + FY); floorRect(CX - 28.7, CX - 25.3, S.q1 - 0.2, S.q2a + 0.2, Y0 + FY);
  for (let k = 0; k < 3; k++) floorRect(CX - 16, CX + 16, S.zF - 3 + k, S.zF, Y0 + (k + 1) * FY / 3);
  // bords de quai : carrelage blanc + ligne jaune de sécurité
  for (const [z, s] of [[S.q1, -1], [S.q2a, 1], [S.q2b, -1]]) { bx(st, hw * 2, 0.04, 0.45, white, 0, FY + 0.02, z + s * 0.25); bx(st, hw * 2, 0.04, 0.3, yellow, 0, FY + 0.025, z + s * 0.9); }
  { const dots = new THREE.MeshStandardMaterial({ map: rep(canvasTex(32, 32, (c) => { c.fillStyle = '#ffd23a'; c.fillRect(0, 0, 32, 32); c.fillStyle = '#e0b020'; for (const [x, y] of [[8, 8], [24, 8], [8, 24], [24, 24]]) { c.beginPath(); c.arc(x, y, 5, 0, TAU); c.fill(); } }), hw * 2 / 0.6, 1), roughness: 0.7 });
    for (const [z, s] of [[S.q1, -1], [S.q2a, 1], [S.q2b, -1]]) bx(st, hw * 2, 0.04, 0.6, dots, 0, FY + 0.03, z + s * 1.4); }
  // ---- murs : façade (grande entrée au milieu), pignons, mur du fond
  const wt = 0.9;
  for (const s of [-1, 1]) {
    bx(st, hw - 16, wallTop, wt, brick, s * (16 + (hw - 16) / 2), wallTop / 2, S.zF + wt / 2);
    bx(st, hw - 16, 1.4, wt + 0.2, stone, s * (16 + (hw - 16) / 2), 0.7, S.zF + wt / 2);
    for (const x of [21, 29]) { bx(st, 3.4, 5.4, 0.08, T.wind, s * x, 5.6, S.zF - 0.02); bx(st, 3.4, 5.4, 0.08, T.wind, s * x, 5.6, S.zF + wt + 0.02); bx(st, 4, 0.4, wt + 0.3, stone, s * x, 2.8, S.zF + wt / 2); const ar = new THREE.Mesh(new THREE.CircleGeometry(1.7, 20, 0, Math.PI), T.wind); ar.position.set(s * x, 8.3, S.zF - 0.03); ar.rotation.y = Math.PI; st.add(ar); }
    bx(st, wt, wallTop, S.q1 - S.zF, brick, s * (hw - wt / 2), wallTop / 2, (S.zF + S.q1) / 2);   // pignon, côté hall
    bx(st, wt, wallTop - 7.6, S.zB - S.q1, brick, s * (hw - wt / 2), 7.6 + (wallTop - 7.6) / 2, (S.q1 + S.zB) / 2);   // linteau au-dessus des voies
    bx(st, 0.12, 1.1, S.q2b - S.q2a, steel, s * (hw - 0.3), FY + 0.55, (S.q2a + S.q2b) / 2);   // garde-corps au bout du quai 2
  }
  bx(st, 32, wallTop - 8, wt, brick, 0, 8 + (wallTop - 8) / 2, S.zF + wt / 2);   // linteau de l'entrée
  bx(st, 34, 3.6, wt + 0.3, stone, 0, wallTop + 1.8, S.zF + wt / 2); bx(st, hw * 2 + 0.6, 0.5, wt + 0.5, stone, 0, wallTop, S.zF + wt / 2);
  bx(st, hw * 2, wallTop, wt, brick, 0, wallTop / 2, S.zB + wt / 2);
  for (const s of [-1, 1]) { cyl(st, 0.62, 0.7, 6.6, stone, s * 5.5, FY + 3.3, S.zF + 0.45, 16); colW(CX + s * 5.5, S.zF + 0.45, 0.85); }
  { const sg = fancySign(['GARE DE CASTELMIJOT', 'Express Lumibrise · Lacsérène'], 'route', 15); sg.position.set(0, wallTop + 1.8, S.zF - 0.25); sg.rotation.y = Math.PI; g.add(sg); }
  // marquise vitrée au-dessus de l'entrée
  bx(st, 34, 0.25, 4.2, steel, 0, 8.6, S.zF - 2.1); const mq = new THREE.Mesh(new THREE.PlaneGeometry(33, 3.8).rotateX(-Math.PI / 2), glassM('#d8f0ff', 0.35)); mq.position.set(0, 8.8, S.zF - 2.1); st.add(mq);
  for (const x of [-16, -8, 0, 8, 16]) { const t = bx(st, 0.12, 0.12, 4.8, steel, x, 9.6, S.zF - 2); t.rotation.x = -0.38; }
  // ---- la verrière : voûte en berceau, arcs en fer, pignons vitrés
  const R = 24, half = (S.zB - S.zF) / 2, zc = (S.zB + S.zF) / 2, cy = wallTop - Math.sqrt(R * R - half * half), th0 = Math.acos(half / R), thL = Math.PI - 2 * th0;
  const vault = new THREE.Mesh(new THREE.CylinderGeometry(R, R, hw * 2, 48, 1, true, th0, thL).rotateZ(Math.PI / 2), glassM('#d6efff', 0.18)); vault.position.set(0, cy, zc); vault.renderOrder = 3; g.add(vault);
  const ribG = new THREE.TorusGeometry(R, 0.17, 6, 40, thL).rotateZ(th0).rotateY(Math.PI / 2);
  for (let x = -hw; x <= hw + 0.01; x += 5.66) { const rb = new THREE.Mesh(ribG, steel); rb.position.set(x, cy, zc); st.add(rb); }
  for (let k = 1; k < 8; k++) { const a = th0 + thL * k / 8; bx(st, hw * 2, 0.14, 0.14, steel2, 0, cy + R * Math.sin(a), zc - R * Math.cos(a)); }
  { const sh = new THREE.Shape(); for (let i = 0; i <= 24; i++) { const a = th0 + thL * i / 24; const x = R * Math.cos(a), y = R * Math.sin(a) - (wallTop - cy); i ? sh.lineTo(x, y) : sh.moveTo(x, y); } sh.closePath();
    const gg = new THREE.ShapeGeometry(sh); for (const s of [-1, 1]) { const m = new THREE.Mesh(gg, glassM('#d6efff', 0.22)); m.position.set(s * hw, wallTop, zc); m.rotation.y = Math.PI / 2; m.renderOrder = 3; g.add(m);
      for (let i = -3; i <= 3; i++) { const z = i * half / 3.5, top = Math.sqrt(R * R - z * z) + cy - wallTop; if (top > 0.2) bx(st, 0.14, top, 0.14, steel, s * hw, wallTop + top / 2, zc + z); } } }
  // ---- voies, tunnels
  track(g, st, -hw - 9, hw + 9, S.v1, 0, T); track(g, st, -hw - 9, hw + 9, S.v2, 0, T);
  tunnelPortal(group, A.RX + CX - hw - 7, Y0 - 0.2, A.RZ + (S.v1 + S.v2) / 2, Math.PI / 2, 17, 8.6);
  tunnelPortal(group, A.RX + CX + hw + 7, Y0 - 0.2, A.RZ + (S.v1 + S.v2) / 2, -Math.PI / 2, 17, 8.6);
  // ---- hall : guichets, distributeurs, bancs, horloge, tableaux, plantes
  { const x0 = -hw, x1 = -27, z0 = 54.6, z1 = 62.4;
    bx(st, x1 - x0, 1.3, 0.8, wood, (x0 + x1) / 2, FY + 0.65, z0); bx(st, x1 - x0, 1.3, 0.8, wood, (x0 + x1) / 2, FY + 0.65, z1);
    bx(st, 0.8, 1.25, z1 - z0, wood, x1, FY + 0.62, (z0 + z1) / 2); bx(st, 1.3, 0.12, z1 - z0 + 0.8, M('#d9b48a'), x1, FY + 1.3, (z0 + z1) / 2);
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(z1 - z0, 2.2), glassM('#cfe9ff', 0.3)); gl.position.set(x1, FY + 2.5, (z0 + z1) / 2); gl.rotation.y = Math.PI / 2; st.add(gl);
    for (const z of [z0, (z0 + z1) / 2 - 1.3, (z0 + z1) / 2 + 1.3, z1]) bx(st, 0.18, 2.4, 0.18, wood, x1, FY + 2.5, z);
    for (const z of [(z0 + z1) / 2 - 2.6, (z0 + z1) / 2, (z0 + z1) / 2 + 2.6]) { const h = new THREE.Mesh(new THREE.CircleGeometry(0.28, 14), M('#1d1d22')); h.position.set(x1 + 0.02, FY + 1.9, z); h.rotation.y = Math.PI / 2; st.add(h); }
    bx(st, x1 - x0 + 0.6, 0.3, z1 - z0 + 0.8, wood, (x0 + x1) / 2, FY + 3.75, (z0 + z1) / 2);
    const sg = fancySign(['GUICHETS', 'Billets · Informations'], 'route', 5.6); sg.position.set(x1 + 0.5, FY + 4.7, (z0 + z1) / 2); sg.rotation.y = Math.PI / 2; g.add(sg);
    boxW(CX + x0, CX + x1 + 0.5, z0 - 0.4, z0 + 0.4); boxW(CX + x0, CX + x1 + 0.5, z1 - 0.4, z1 + 0.4); boxW(CX + x1 - 0.5, CX + x1 + 0.5, z0, z1); }
  [['#d8302a', 'BOISSONS'], ['#2a75bb', 'SNACKS'], ['#3d8a4a', 'BAIES']].forEach(([c, l], i) => {
    const z = 55.4 + i * 2.6, mats = [M(c), new THREE.MeshStandardMaterial({ map: vendTex(c, l), roughness: 0.4, emissive: '#ffffff', emissiveMap: vendTex(c, l), emissiveIntensity: 0.25 }), M(c), M(c), M(c), M(c)];
    const vm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.1, 2.1), mats); vm.position.set(hw - 1.6, FY + 1.55, z); vm.castShadow = vm.receiveShadow = true; g.add(vm); boxW(CX + hw - 2.3, CX + hw, z - 1.1, z + 1.1);
  });
  for (const [x, z, ry] of [[-13, 57.2, 0], [13, 57.2, 0], [-13, 58.6, Math.PI], [13, 58.6, Math.PI], [-4, 66.4, Math.PI], [12, 66.4, Math.PI], [-18, 79.8, 0], [12, 79.8, 0]]) { bench(st, x, FY, z, ry, wood, steel); boxW(CX + x - 1.9, CX + x + 1.9, z - 0.55, z + 0.55); }
  for (const [x, z] of [[-17, 53.6], [17, 53.6], [-30, 63], [30, 63]]) { cyl(st, 0.7, 0.55, 1.1, M('#c46a3a'), x, FY + 0.55, z, 14); const b = new THREE.Mesh(new THREE.IcosahedronGeometry(1.0, 1), M('#3f8a3a', { flatShading: true })); b.position.set(x, FY + 1.75, z); b.castShadow = true; st.add(b); colW(CX + x, z, 0.85); }
  // horloge suspendue à deux faces (elle donne l'heure du jeu)
  { const c = new THREE.Group(); c.position.set(0, 10.2, 58.6); g.add(c); const cm = new THREE.MeshBasicMaterial({ map: clockTex() }); cm.userData.noToon = true;
    const hands = [];
    for (const s of [-1, 1]) { const f = new THREE.Mesh(new THREE.CircleGeometry(1.55, 40), cm); f.position.z = s * 0.2; f.rotation.y = s < 0 ? Math.PI : 0; c.add(f);
      const hh = new THREE.Group(), mh = new THREE.Group(); hh.position.z = mh.position.z = s * 0.24; c.add(hh, mh);
      const hm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.85, 0.03), M('#1d2a3a')); hm.position.y = 0.38; hh.add(hm);
      const mm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.25, 0.03), M('#1d2a3a')); mm.position.y = 0.58; mh.add(mm); hands.push({ hh, mh, s }); }
    const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 0.5, 40, 1, true).rotateX(Math.PI / 2), M('#c9a24a', { metalness: 0.7, roughness: 0.3, side: THREE.DoubleSide })); c.add(rim);
    for (const s of [-1, 1]) bx(c, 0.08, 5.6, 0.08, steel, s * 0.9, 4.4, 0); bx(c, 2.2, 0.2, 0.3, steel, 0, 1.75, 0);
    GS.clock = hands; }
  // tableaux des départs et des arrivées, au-dessus des tourniquets
  for (const [x, kind, title] of [[-6.4, 'dep', 'DÉPARTS'], [6.4, 'arr', 'ARRIVÉES']]) {
    const tex = liveTex(1024, 300, drawBoard(title, boardRows(kind, {}))), m = new THREE.MeshBasicMaterial({ map: tex }); m.userData.noToon = true;
    const b = new THREE.Group(); b.position.set(x, 6.6, 63.4); g.add(b); bx(b, 6.2, 2.1, 0.3, steel, 0, 0, 0);
    for (const s of [-1, 1]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(5.9, 1.75), m); pl.position.z = s * 0.17; if (s < 0) pl.rotation.y = Math.PI; b.add(pl); }
    for (const s of [-1, 1]) bx(b, 0.08, 8.5, 0.08, steel, s * 2.6, 5.3, 0);
    GS.boards.push({ tex, kind, title });
  }
  // tourniquets (on passe entre les bornes ; les tripodes tournent quand on passe)
  { const zT = S.zT, top = new THREE.MeshStandardMaterial({ color: '#3ecf8e', emissive: '#2aff8a', emissiveIntensity: 0.8 }); top.userData.noToon = true;
    for (let i = 0; i <= 10; i++) { const x = -13.25 + i * 2.65; bx(st, 0.5, 1.15, 1.7, T.grey, x, FY + 0.58, zT); bx(st, 0.52, 0.06, 0.5, top, x, FY + 1.18, zT - 0.5); boxW(CX + x - 0.3, CX + x + 0.3, zT - 0.85, zT + 0.85);
      if (i < 10) { const arm = new THREE.Group(); arm.position.set(x + 0.28, FY + 0.95, zT); arm.rotation.z = -0.5; g.add(arm); for (let k = 0; k < 3; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.9, 6), T.grey); b.position.set(0, 0, 0); const p = new THREE.Group(); p.rotation.x = k * TAU / 3; b.position.y = 0.45; b.rotation.z = 0; p.add(b); arm.add(p); }
        GS.gates.push({ x: x + 1.32, arm, k: 0, was: false }); } }
    for (const s of [-1, 1]) { bx(st, hw - 13.6, 0.12, 0.12, steel, s * (13.6 + (hw - 13.6) / 2), FY + 1.05, zT); for (let x = 14.2; x < hw; x += 2.4) bx(st, 0.1, 1.1, 0.1, steel, s * x, FY + 0.55, zT); bx(st, hw - 13.6, 0.08, 0.08, steel, s * (13.6 + (hw - 13.6) / 2), FY + 0.5, zT); } }
  // ---- quais : réverbères, chariots à bagages, panneaux
  for (const x of [-22, -6, 10, 26]) lampPost(g, st, x, FY, 69.4, 5.4);
  for (const x of [-25, 9, 22]) lampPost(g, st, x, FY, 79.3, 5.4);
  luggageCart(st, 24, FY, 67.4, 0.3, T); luggageCart(st, -10, FY, 80.6, -0.2, T); boxW(CX + 22.4, CX + 25.6, 66.4, 68.4); boxW(CX - 11.6, CX - 8.4, 79.6, 81.6);
  for (const [x, z, lines] of [[-12, 68.2, ['QUAI 1', 'Omnibus · Voie 1']], [-2, 79.3, ['QUAI 2 · EXPRESS', '→ Lacsérène · 5e Arène']]]) {
    const sg = fancySign(lines, 'route', 6.4); sg.position.set(x, 6.4, z); sg.rotation.y = Math.PI; g.add(sg); for (const s of [-1, 1]) bx(st, 0.06, 3.2, 0.06, steel, x + s * 2.8, 9.4, z);
  }
  { const sg = fancySign(['→ Quai 2', 'Express Lacsérène'], 'route', 3.4); sg.position.set(-31.6, FY + 2.6, S.q1 - 1.2); sg.rotation.y = Math.PI + 0.35; g.add(sg); bx(st, 0.14, 2.2, 0.14, steel, -31.6, FY + 1.1, S.q1 - 1.1); }   // sur le côté : le passage vers la traversée reste dégagé
  // affiches sur le mur du fond (on les voit du quai 2, par-dessus le train)
  [[['LACSÉRÈNE', 'Ses jardins, son lac,', 'et le dojo de Kinku !'], '#bfe8d0', '#1d4a3a', '#ffc4da'], [['EXPRESS', 'Lumibrise', 'Confort · Vitesse'], '#1d3f7a', '#ffffff', '#d8302a'], [['ATTENTION', 'Signalez tout individu', 'en violet suspect !'], '#3a1460', '#b6ff3a', '#6b2fa0']].forEach(([l, bg, fg, ac], i) => {
    const m = new THREE.MeshStandardMaterial({ map: poster(l, bg, fg, ac), roughness: 0.6 }), pl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 3.65), m); pl.position.set(-18 + i * 18, 8.2, S.zB - 0.05); pl.rotation.y = Math.PI; st.add(pl);
  });
  merge(g, st);
  // l'Express sur la voie 2, la draisine de secours
  GS.express = makeTrain(3); GS.express.position.set(A.RX + CX + 28, Y0 + 0.55, A.RZ + S.v2); group.add(GS.express);
  GS.doors.push(...GS.express.userData.doors.filter(d => d.s < 0).map(d => ({ d, tr: GS.express })));
  GS.draisine = makeDraisine(); GS.draisine.position.set(A.RX + CX + 8, Y0 + 0.55, A.RZ + S.v2); group.add(GS.draisine);
}

/* =====================================================================
   LA FRICHE DE ROUILLAC : halte en bois, train déraillé, entrepôt n° 7
   ===================================================================== */
function container(st, x, y, z, ry, col, len = 12) {
  const m = new THREE.MeshStandardMaterial({ map: rep(corrugTex(), len / 3, 1.3), color: col, roughness: 0.7, metalness: 0.3 });
  const b = bx(st, len, 5.2, 4.8, m, x, y + 2.6, z, ry);
  for (const s of [-1, 1]) bx(st, 0.18, 5.3, 4.9, M('#3a3a3a', { metalness: 0.5 }), x + Math.cos(ry) * s * len / 2, y + 2.6, z - Math.sin(ry) * s * len / 2, ry);
  return b;
}
/* ---------- l'entrepôt n° 7 : vrai bâtiment industriel (briques, bardage, toit en dents de scie, quais, bureau, cheminée) ---------- */
const redBrickTex = once(() => canvasTex(256, 256, (g, W, H) => {
  g.fillStyle = '#6e4a3c'; g.fillRect(0, 0, W, H);
  for (let r = 0; r < 16; r++) for (let c = -1; c < 5; c++) { const x = c * 64 + (r % 2) * 32, y = r * 16, v = 0.85 + Math.random() * 0.3; g.fillStyle = `rgb(${150 * v | 0},${78 * v | 0},${58 * v | 0})`; g.fillRect(x + 2, y + 2, 60, 12); }
  for (let k = 0; k < 30; k++) { g.fillStyle = `rgba(40,30,25,${0.05 + Math.random() * 0.12})`; g.fillRect(Math.random() * W, Math.random() * H, 10 + Math.random() * 40, 4 + Math.random() * 10); }
}));
const slatTex = once(() => canvasTex(128, 128, (g, W, H) => {
  for (let y = 0; y < H; y += 8) { const gr = g.createLinearGradient(0, y, 0, y + 8); gr.addColorStop(0, '#9aa3a8'); gr.addColorStop(0.6, '#c9d0d4'); gr.addColorStop(1, '#6d777d'); g.fillStyle = gr; g.fillRect(0, y, W, 8); }
}));
const hazardTex = once(() => canvasTex(128, 32, (g, W, H) => { g.fillStyle = '#ffd23a'; g.fillRect(0, 0, W, H); g.fillStyle = '#1d1d1d'; for (let x = -32; x < W + 32; x += 32) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 16, H); g.lineTo(x + 32, 0); g.lineTo(x + 16, 0); g.fill(); } }));
const factWinTex = once(() => canvasTex(128, 96, (g, W, H) => {
  g.fillStyle = '#2b3a40'; g.fillRect(0, 0, W, H);
  for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) { const gr = g.createLinearGradient(0, r * 32, 0, r * 32 + 30); gr.addColorStop(0, '#9ec9d6'); gr.addColorStop(1, '#4f7d8c'); g.fillStyle = gr; g.fillRect(c * 32 + 3, r * 32 + 3, 26, 26); if ((r * 4 + c) % 5 === 2) { g.fillStyle = '#10161a'; g.beginPath(); g.moveTo(c * 32 + 3, r * 32 + 3); g.lineTo(c * 32 + 29, r * 32 + 18); g.lineTo(c * 32 + 12, r * 32 + 29); g.fill(); } }
}));
function triPanel(parent, m, x0, x1, y0, y1, z) {   // pignon triangulaire d'une dent de scie
  const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y0);
  const me = new THREE.Mesh(new THREE.ShapeGeometry(s), m); me.position.z = z; me.castShadow = me.receiveShadow = true; parent.add(me);
}
function forklift(st, x, y, z, ry) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; st.add(g);
  const yel = M('#f2b31a', { roughness: 0.5, metalness: 0.2 }), blk = M('#1d1d1d', { roughness: 0.7 }), steel = M('#4a5258', { metalness: 0.7, roughness: 0.35 });
  bx(g, 1.7, 1.1, 2.6, yel, 0, 1.0, 0); bx(g, 1.6, 0.9, 0.9, steel, 0, 1.0, -1.45);   // châssis + contrepoids
  for (const [a, b] of [[-0.78, 0.9], [0.78, 0.9], [-0.78, -0.9], [0.78, -0.9]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.34, 14).rotateZ(Math.PI / 2), blk); w.position.set(a, 0.42, b); w.castShadow = true; g.add(w); }
  for (const [a, b] of [[-0.75, 0.6], [0.75, 0.6], [-0.75, -0.9], [0.75, -0.9]]) bx(g, 0.08, 1.9, 0.08, blk, a, 2.5, b);   // cage
  bx(g, 1.7, 0.1, 1.7, blk, 0, 3.45, -0.15); bx(g, 0.7, 0.5, 0.6, blk, 0, 1.8, -0.4);   // toit + siège
  for (const s of [-0.45, 0.45]) bx(g, 0.12, 3.4, 0.14, steel, s, 1.9, 1.4);   // mât
  bx(g, 1.1, 0.12, 0.12, steel, 0, 1.0, 1.5); for (const s of [-0.35, 0.35]) bx(g, 0.14, 0.08, 1.6, steel, s, 0.25, 2.25);   // fourches
}
function pallet(st, x, y, z, ry, n = 1, load = null) {
  const w = M('#b88a55', { roughness: 0.9 });
  for (let k = 0; k < n; k++) { const yy = y + k * 0.42; for (const s of [-0.5, 0, 0.5]) bx(st, 1.2, 0.12, 0.16, w, x + Math.sin(ry) * s, yy + 0.06, z + Math.cos(ry) * s, ry); bx(st, 1.2, 0.04, 1.2, w, x, yy + 0.38, z, ry); for (const s of [-0.5, 0, 0.5]) bx(st, 0.16, 0.24, 1.2, w, x + Math.cos(ry) * s, yy + 0.24, z - Math.sin(ry) * s, ry); }
  if (load) bx(st, 1.1, 0.9, 1.1, load, x, y + n * 0.42 + 0.45, z, ry);
}
function buildWarehouse(g, T, dark, rust, conc) {
  const { x, z, w, d, h } = WH, Yw = A.heightLocal(x, z), hw = w / 2, hd = d / 2;
  const wh = new THREE.Group(); wh.position.set(x, Yw, z); g.add(wh); const ws = new THREE.Group(); wh.add(ws);
  const brickM = (u, v) => new THREE.MeshStandardMaterial({ map: rep(redBrickTex(), u, v), roughness: 0.9 });
  const cladM = (u, v) => new THREE.MeshStandardMaterial({ map: rep(corrugTex(), u, v), color: '#9fb4bd', roughness: 0.6, metalness: 0.35 });
  const steel = M('#34424c', { metalness: 0.6, roughness: 0.4 }), trim = M('#2a6f8a', { metalness: 0.4, roughness: 0.5 }), winM = new THREE.MeshStandardMaterial({ map: factWinTex(), roughness: 0.3, metalness: 0.2 });
  const hazM = new THREE.MeshStandardMaterial({ map: rep(hazardTex(), 2, 1), roughness: 0.6 }), slatM = new THREE.MeshStandardMaterial({ map: rep(slatTex(), 1, 2.5), roughness: 0.5, metalness: 0.4 });
  const B = 4.2;   // hauteur du soubassement en briques
  bx(ws, w + 1.2, 0.8, d + 1.2, conc, 0, 0.1, 0);
  // murs : briques en bas, bardage ondulé en haut (une face = un matériau, sinon la fusion les perd)
  for (const s of [-1, 1]) {
    bx(ws, w, B, 0.6, brickM(w / 6, 1), 0, B / 2, s * hd); bx(ws, w, h - B, 0.4, cladM(w / 4, (h - B) / 5), 0, B + (h - B) / 2, s * hd);
    bx(ws, 0.6, B, d, brickM(d / 6, 1), s * hw, B / 2, 0); bx(ws, 0.4, h - B, d, cladM(d / 4, (h - B) / 5), s * hw, B + (h - B) / 2, 0);
    bx(ws, w + 0.8, 0.35, 0.8, trim, 0, B + 0.1, s * hd); bx(ws, 0.8, 0.35, d + 0.8, trim, s * hw, B + 0.1, 0);   // bandeau
    bx(ws, w + 0.9, 0.5, 0.9, trim, 0, h, s * hd); bx(ws, 0.9, 0.5, d + 0.9, trim, s * hw, h, 0);   // acrotère
  }
  for (let i = -5; i <= 5; i++) for (const s of [-1, 1]) bx(ws, 0.5, h - B, 0.55, steel, i * hw / 5, B + (h - B) / 2, s * (hd + 0.1));   // poteaux apparents
  // grandes fenêtres d'atelier (deux rangées), quelques carreaux cassés
  for (const [yy, hh] of [[B + 4.6, 4.2], [B + 11.4, 3.4]]) for (let i = -5; i <= 4; i++) {
    const cx = i * hw / 5 + hw / 10;
    for (const s of [-1, 1]) {
      if (s < 0 && (yy < 10 ? Math.abs(cx) < 6 : (cx > -21 && cx < -13) || (cx > -3 && cx < 11))) continue;   // porte, auvent, enseignes
      bx(ws, 4.2, hh, 0.12, winM, cx, yy, s * (hd + 0.22)); bx(ws, 4.5, 0.22, 0.5, steel, cx, yy - hh / 2 - 0.1, s * (hd + 0.3)); }
  }
  for (const s of [-1, 1]) for (const zz of [-6, 6]) { bx(ws, 0.12, 4.2, 5.6, winM, s * (hw + 0.22), B + 4.6, zz); }
  // toit en dents de scie : pentes en bac acier + verrières orientées au nord
  const n = 5, tw = w / n, rH = 3.8, roofM = new THREE.MeshStandardMaterial({ map: rep(corrugTex(), 1, d / 4), color: '#7d6a5c', roughness: 0.7, metalness: 0.3 }), skyM = glassM('#bfe6ff', 0.55), gabM = M('#8fa3ab', { side: THREE.DoubleSide, roughness: 0.7 });
  for (let i = 0; i < n; i++) {
    const x0 = -hw + i * tw, L = Math.hypot(tw, rH), sl = bx(ws, L, 0.25, d + 0.6, roofM, x0 + tw / 2, h + rH / 2 + 0.25, 0); sl.rotation.z = Math.atan2(rH, tw);
    bx(ws, 0.16, rH, d - 0.4, skyM, x0 + tw - 0.1, h + rH / 2 + 0.25, 0);
    for (const zz of [-hd + 0.4, -hd / 3, hd / 3, hd - 0.4]) bx(ws, 0.2, rH, 0.25, steel, x0 + tw - 0.05, h + rH / 2 + 0.25, zz);
    for (const s of [-1, 1]) triPanel(ws, gabM, x0, x0 + tw, h + 0.25, h + rH + 0.25, s * (hd + 0.05));
  }
  for (const [vx, vz] of [[-14, -5], [6, 6], [-2, -8]]) { cyl(ws, 0.55, 0.55, 1.4, steel, vx, h + 1.2, vz, 10); const c = new THREE.Mesh(new THREE.ConeGeometry(0.9, 0.6, 10), steel); c.position.set(vx, h + 2.2, vz); ws.add(c); }   // extracteurs
  // gouttières et descentes d'eau
  for (const s of [-1, 1]) { bx(ws, w + 1, 0.3, 0.4, steel, 0, h - 0.35, s * (hd + 0.65)); for (const xx of [-hw + 0.8, hw - 0.8]) cyl(ws, 0.14, 0.14, h, steel, xx, h / 2, s * (hd + 0.75), 8); }
  // porte principale : roulante, à moitié levée (on entre par-dessous), cadre jaune et noir, auvent
  { const fz = -hd - 0.35;
    const dk = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 4.4), new THREE.MeshBasicMaterial({ color: '#050505' })); dk.position.set(0, 2.2, fz - 0.02); dk.rotation.y = Math.PI; dk.userData.noToon = true; wh.add(dk);
    bx(ws, 5.8, 2.6, 0.16, slatM, 0, 5.7, fz - 0.05); bx(ws, 6.4, 0.8, 0.9, dark, 0, 7.4, fz - 0.2);
    for (const s of [-1, 1]) bx(ws, 0.45, 7.0, 0.4, hazM, s * 3.1, 3.5, fz - 0.15);
    bx(ws, 6.6, 0.45, 0.4, hazM, 0, 7.0, fz - 0.15);
    const aw = bx(ws, 9.5, 0.25, 3.4, trim, 0, 8.6, fz - 1.6); aw.rotation.x = -0.12;
    for (const s of [-1, 1]) { const br = bx(ws, 0.15, 0.15, 3.6, steel, s * 4.2, 9.4, fz - 1.4); br.rotation.x = 0.5; }
    const gr = new THREE.Mesh(new THREE.PlaneGeometry(5, 0.5).rotateX(-Math.PI / 2), M('#ffd23a')); gr.position.set(0, 0.52, fz - 1.9); ws.add(gr);
    glow(wh, 0, 8.2, fz - 0.9, '#ffd9a0', 2.2); }
  // deux quais de chargement fermés, avec leur plateforme, butoirs et marches
  { const fz = -hd - 0.35, dkX0 = 7, dkX1 = 23, dkD = 3.2;
    bx(ws, dkX1 - dkX0, 1.3, dkD, conc, (dkX0 + dkX1) / 2, 0.65, fz - dkD / 2); bx(ws, dkX1 - dkX0, 0.12, 0.3, M('#ffd23a'), (dkX0 + dkX1) / 2, 1.32, fz - dkD + 0.15);
    for (const bxX of [11, 19]) { bx(ws, 4.6, 4.2, 0.18, slatM, bxX, 3.4, fz - 0.06); for (const s of [-1, 1]) { bx(ws, 0.35, 4.6, 0.35, hazM, bxX + s * 2.5, 3.6, fz - 0.15); bx(ws, 0.5, 0.7, 0.4, M('#151515'), bxX + s * 1.6, 0.9, fz - dkD - 0.15); } bx(ws, 5.2, 0.35, 0.35, hazM, bxX, 5.8, fz - 0.15); glow(wh, bxX, 6.4, fz - 0.5, '#ffe7b0', 1.4); }
    for (let k = 0; k < 3; k++) bx(ws, 0.6, 1.3 * (3 - k) / 3, dkD, conc, dkX0 - 0.3 - k * 0.6, 1.3 * (3 - k) / 6, fz - dkD / 2);
    pallet(ws, 21, 1.3, fz - 1.4, 0.1, 2, M('#a8794a')); pallet(ws, 14.6, 1.3, fz - 1.6, -0.2, 1, M('#5a7a8a'));
    A.solid(x + (dkX0 + dkX1) / 2, z + fz - dkD / 2, dkX1 - dkX0, dkD); }
  // bureau en briques accolé au pignon ouest (fenêtres, porte, climatiseur, enseigne)
  { const ox = -hw - 5.2, oz = -hd + 6.4, ow = 10, od = 12, oh = 7.2;
    bx(ws, ow, oh, od, brickM(ow / 5, oh / 5), ox, oh / 2, oz); bx(ws, ow + 0.6, 0.5, od + 0.6, trim, ox, oh + 0.25, oz);
    for (const xx of [-2.6, 2.6]) { bx(ws, 2.4, 1.8, 0.12, winM, ox + xx, 4.4, oz - od / 2 - 0.07); bx(ws, 2.7, 0.18, 0.4, steel, ox + xx, 3.4, oz - od / 2 - 0.2); }
    for (const zz of [-3, 2]) bx(ws, 0.12, 1.8, 2.4, winM, ox - ow / 2 - 0.07, 4.4, oz + zz);
    bx(ws, 1.6, 2.6, 0.14, M('#3a4650'), ox, 1.3, oz - od / 2 - 0.08); bx(ws, 2.4, 0.15, 1.2, steel, ox, 2.9, oz - od / 2 - 0.6);
    bx(ws, 2.2, 1.0, 1.4, M('#c9ccd0', { metalness: 0.4 }), ox + 2, oh + 1.0, oz + 2); cyl(ws, 0.4, 0.4, 0.12, M('#2a2a2a'), ox + 2, oh + 1.56, oz + 2, 12);
    const sg = fancySign(['BUREAU', 'Accès réservé'], 'pflicht', 3.2); sg.position.set(ox, 5.9, oz - od / 2 - 0.12); sg.rotation.y = Math.PI; wh.add(sg);
    glow(wh, ox, 3.2, oz - od / 2 - 0.6, '#ffe2a0', 1.3);
    A.solid(x + ox, z + oz, ow + 0.4, od + 0.4); }
  // grande cheminée de brique (avec fumée) derrière le bâtiment
  { const cx = hw - 6, cz = hd + 3.4, ch = 31;
    bx(ws, 4.6, 3, 4.6, brickM(1.5, 0.6), cx, 1.5, cz);
    const chim = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.9, ch, 18, 1, true), new THREE.MeshStandardMaterial({ map: rep(redBrickTex(), 3, 6), roughness: 0.9, side: THREE.DoubleSide })); chim.position.set(cx, 3 + ch / 2, cz); chim.castShadow = true; ws.add(chim);
    for (const yy of [12, 22, ch + 2.2]) cyl(ws, yy > ch ? 1.45 : 1.75 - yy / ch * 0.5, yy > ch ? 1.45 : 1.75 - yy / ch * 0.5, 0.6, dark, cx, yy, cz, 18);
    colW(x + cx, z + cz, 2.6);
    const puffs = []; for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#8d8882', transparent: true, depthWrite: false, opacity: 0 })); s.userData.noToon = true; wh.add(s); puffs.push({ s, t: i / 10 }); }
    GS.fx.push(dt => { for (const q of puffs) { q.t = (q.t + dt * 0.08) % 1; const k = q.t; q.s.position.set(cx + k * 6, 3 + ch + 1 + k * 16, cz + Math.sin(k * 5 + q.t) * 1.5); q.s.scale.setScalar(2 + k * 8); q.s.material.opacity = Math.sin(k * Math.PI) * 0.42; } }); }
  // escalier de secours en zigzag sur le pignon est, citerne sur le toit
  for (let f = 0; f < 3; f++) { const y0 = f * 7, xs = hw + 1.8; bx(ws, 3, 0.2, 6, dark, xs, y0 + 7, -d / 4 + 1); const fl = bx(ws, 2.2, 0.2, 8.6, dark, xs, y0 + 3.5, f % 2 ? 2 : -2); fl.rotation.x = (f % 2 ? 1 : -1) * 0.95; bx(ws, 0.08, 1.1, 6, dark, xs + 1.5, y0 + 7.6, -d / 4 + 1); }
  for (const zz of [-hd + 2, hd - 2]) bx(ws, 0.2, h, 0.2, dark, hw + 3.2, h / 2, zz);
  { const tx = 14, tz = 4, hy = h + rH + 0.4; for (const [a, b] of [[-1.6, -1.6], [1.6, -1.6], [-1.6, 1.6], [1.6, 1.6]]) bx(ws, 0.3, 4, 0.3, dark, tx + a, hy + 2, tz + b); cyl(ws, 2.6, 2.6, 4.4, M('#8a5a3a', { roughness: 0.8 }), tx, hy + 6.2, tz, 18); const cn = new THREE.Mesh(new THREE.ConeGeometry(2.9, 1.6, 18), rust); cn.position.set(tx, hy + 9.2, tz); ws.add(cn); }
  // lampes murales
  for (const xx of [-16, -8, 27]) { bx(ws, 0.6, 0.3, 0.6, steel, Math.min(xx, hw - 1), 9.6, -hd - 0.5); glow(wh, Math.min(xx, hw - 1), 9.4, -hd - 0.8, '#ffe2a0', 1.6); }
  // grand « 7 » peint, bannière de la Team Flichte
  { const seven = canvasTex(256, 256, c => { c.clearRect(0, 0, 256, 256); c.font = 'bold 230px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#f4f1e8'; c.fillText('7', 128, 140); });
    const s7 = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ map: seven, transparent: true, alphaTest: 0.1 })); s7.position.set(-17, 16.4, -hd - 0.5); s7.rotation.y = Math.PI; wh.add(s7);
    const bn = fancySign(['ENTREPÔT N° 7', 'Team Flichte · Zutritt verboten !'], 'pflicht', 11); bn.position.set(4, 16.6, -hd - 0.6); bn.rotation.y = Math.PI; wh.add(bn); }
  merge(wh, ws);
  A.solid(x, z, w + 1.2, d + 1.2);
  A.addDoor(x, z, Math.PI, hd + 0.3, 'entrepot0', { none: true });
  // les abords : clôture grillagée, portail, chariot élévateur, palettes, projecteurs, herbes folles, traces au sol
  const st = new THREE.Group(); g.add(st);
  const fenceM = new THREE.MeshStandardMaterial({ map: canvasTex(64, 64, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = '#b9c3c8'; c.lineWidth = 2; for (let i = -64; i < 128; i += 12) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i + 64, 64); c.stroke(); c.beginPath(); c.moveTo(i + 64, 0); c.lineTo(i, 64); c.stroke(); } }), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide, metalness: 0.5, roughness: 0.4 });
  fenceM.map.wrapS = fenceM.map.wrapT = THREE.RepeatWrapping;
  const fenceRun = (ax, az, bx2, bz) => { const L = Math.hypot(bx2 - ax, bz - az), cxx = (ax + bx2) / 2, czz = (az + bz) / 2, ry = Math.atan2(-(bz - az), bx2 - ax), y = A.heightLocal(cxx, czz);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(L, 2.6), fenceM.clone()); p.material.map = fenceM.map.clone(); p.material.map.needsUpdate = true; p.material.map.repeat.set(L / 2, 1.3); p.position.set(cxx, y + 1.5, czz); p.rotation.y = ry; p.userData.noToon = true; st.add(p);
    for (let k = 0; k <= Math.ceil(L / 3); k++) { const t = k / Math.ceil(L / 3), px = ax + (bx2 - ax) * t, pz = az + (bz - az) * t; cyl(st, 0.09, 0.09, 3, steel, px, A.heightLocal(px, pz) + 1.5, pz, 6); }
    bx(st, L, 0.08, 0.08, steel, cxx, y + 2.85, czz, ry);
    const n2 = Math.ceil(L / 4); for (let k = 0; k < n2; k++) { const t = (k + 0.5) / n2, px = ax + (bx2 - ax) * t, pz = az + (bz - az) * t; colW(px, pz, L / n2 / 2 + 0.1); } };
  const L0 = x - hw - 13, R0 = x + hw + 4.5, Bz = z + hd + 9;
  fenceRun(L0, Bz, R0, Bz); fenceRun(L0, Bz, L0, z - 4); fenceRun(R0, Bz, R0, z + 2);
  { const gx = L0, gz = z - 4; for (const s of [0, 1]) { const gp = cyl(st, 0.22, 0.22, 3.4, M('#ffd23a'), gx, A.heightLocal(gx, gz) + 1.7, gz - s * 0.2, 8); } const gate = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.4), fenceM); gate.position.set(gx - 2.2, A.heightLocal(gx, gz) + 1.4, gz - 2.4); gate.rotation.y = Math.PI / 2 + 0.6; gate.userData.noToon = true; st.add(gate); }
  forklift(st, x + 26, A.heightLocal(x + 26, z - hd - 9), z - hd - 9, -0.6); colW(x + 26, z - hd - 9, 2.2);
  for (const [px, pz, n2, ry] of [[x - 22, z - hd - 4, 3, 0.2], [x - 24.4, z - hd - 4.6, 1, -0.3], [x + 28, z - hd - 3, 2, 0.4], [x - 30, z + 6, 4, 0.1]]) { pallet(st, px, A.heightLocal(px, pz), pz, ry, n2, n2 > 2 ? null : M('#8a6a48')); colW(px, pz, 1.1); }
  for (const [px, pz, ry] of [[x - 30, z - hd - 10, 0.5], [x - 28, z + hd + 5, 2.6]]) { const y = A.heightLocal(px, pz); cyl(st, 0.16, 0.22, 11, steel, px, y + 5.5, pz, 8); const hd2 = bx(st, 2.4, 0.9, 0.6, steel, px, y + 11, pz, ry); hd2.rotation.x = 0.4; glow(g, px, y + 10.8, pz - 0.6, '#fff2c8', 4.2); colW(px, pz, 0.5); }
  const weed = M('#5d7a3a', { roughness: 1 });
  for (let i = 0; i < 70; i++) { const a = i * 2.39996, r = 4 + (i * 37 % 29), px = x + Math.cos(a) * (hw + r * 0.6), pz = z + Math.sin(a) * (hd + r * 0.5); if (Math.abs(px - x) < hw + 1 && Math.abs(pz - z) < hd + 1) continue; const y0 = A.heightLocal(px, pz); for (let b = 0; b < 5; b++) { const hh = 0.6 + ((i + b) % 4) * 0.18, t = new THREE.Mesh(new THREE.ConeGeometry(0.07, hh, 4), weed); t.position.set(px + Math.cos(b * 1.3) * 0.18, y0 + hh / 2, pz + Math.sin(b * 1.3) * 0.18); t.rotation.set(Math.sin(b * 2.1) * 0.35, 0, Math.cos(b * 1.7) * 0.35); st.add(t); } }   // touffes d'herbes folles
  for (const [px, pz, r] of [[x - 6, z - hd - 6, 1.6], [x + 15, z - hd - 6, 1.2], [x + 24, z - hd - 11, 1.3]]) { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 16).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1e1c1a', transparent: true, opacity: 0.55, roughness: 0.3 })); o.scale.x = 1.5; o.position.set(px, A.heightLocal(px, pz) + 0.05, pz); o.userData.noToon = true; g.add(o); }
  merge(g, st);
}
function buildFriche(group) {
  const T = trainMats(), Yf = A.heightLocal(-218, FR.track), g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); group.add(g); const st = new THREE.Group(); g.add(st); GS.Yf = Yf;
  const wood = M('#8a6a48', { roughness: 0.9 }), dark = M('#3a3a3a', { metalness: 0.5, roughness: 0.6 }), rust = M('#8a4a2a', { roughness: 0.85, metalness: 0.3 }), conc = M('#8d8a84');
  // la voie, entre deux tunnels
  track(g, st, FR.x0, FR.x1, FR.track, Yf, T);
  tunnelPortal(group, A.RX + FR.x0 + 2, Yf - 0.2, A.RZ + FR.track, Math.PI / 2, 8.6, 8);
  tunnelPortal(group, A.RX + FR.x1 - 2, Yf - 0.2, A.RZ + FR.track, -Math.PI / 2, 8.6, 8);
  // halte en bois : quai, deux marches, abri, banc, panneau
  const x0 = -252, x1 = -204, z0 = FR.track + 2.2, z1 = FR.track + 6.5, PY = Yf + 0.9;
  const deck = new THREE.MeshStandardMaterial({ map: rep(canvasTex(128, 64, (c, w, h) => { for (let i = 0; i < 4; i++) { const v = 120 + i % 2 * 16; c.fillStyle = `rgb(${v + 20},${v - 10},${v - 50})`; c.fillRect(0, i * 16, w, 15); } }), (x1 - x0) / 2, 1), roughness: 0.9 });
  bx(st, x1 - x0, 1.2, z1 - z0, deck, (x0 + x1) / 2, PY - 0.6, (z0 + z1) / 2);
  for (const [k, h] of [[0, 0.6], [1, 0.3]]) { bx(st, x1 - x0, h, 0.8, wood, (x0 + x1) / 2, Yf + h / 2 - 0.05, z1 + 0.4 + k * 0.8); floorRect(x0, x1, z1 + k * 0.8, z1 + 0.8 + k * 0.8, Yf + h); }
  floorRect(x0, x1, z0, z1, PY); bx(st, x1 - x0, 0.04, 0.3, M('#ffd23a'), (x0 + x1) / 2, PY + 0.02, z0 + 0.7);
  { const ax = -238; for (const [dx, dz] of [[-3.2, 1], [3.2, 1], [-3.2, 3.8], [3.2, 3.8]]) bx(st, 0.25, 3.2, 0.25, wood, ax + dx, PY + 1.6, z0 + dz);
    const rf = bx(st, 7.6, 0.2, 4.2, M('#5c3a22'), ax, PY + 3.3, z0 + 2.4); rf.rotation.x = 0.12; bench(st, ax, PY, z0 + 3.4, 0, wood, dark); boxW(ax - 1.9, ax + 1.9, z0 + 2.9, z0 + 4);
    const sg = fancySign(['ROUILLAC', 'Halte · Friche industrielle'], 'route', 5); sg.position.set(ax, PY + 4.3, z0 + 2.4); sg.rotation.y = Math.PI; g.add(sg); }
  for (const x of [-248, -226, -204]) lampPost(g, st, x, PY, z1 - 0.6, 4.6, '#ffd9a0');
  // l'entrepôt n° 7 : voir buildWarehouse
  buildWarehouse(g, T, dark, rust, conc);
  // conteneurs, wagon rouillé, caisses, fûts, flaques, clôture cassée
  container(st, -258, Yf, 140, Math.PI / 2, '#c0392b'); container(st, -258, Yf, 154, Math.PI / 2, '#2a75bb'); container(st, -258, Yf + 5.2, 147, Math.PI / 2, '#3d8a4a');
  boxW(-260.6, -255.4, 133.8, 160.2);
  container(st, -176, Yf, 182, 0.15, '#e0a030'); container(st, -170, Yf, 170, -0.1, '#6b2fa0', 10); boxW(-183, -165, 166.5, 185.5);
  { const wg = new THREE.Group(); wg.position.set(-178, Yf + 0.55, 132); wg.rotation.y = 0.35; g.add(wg); const ws = new THREE.Group(); wg.add(ws);
    bx(ws, 11, 3.2, 3.6, rust, 0, 2.4, 0); bx(ws, 11.4, 0.4, 3.8, M('#4a3a2a'), 0, 4.1, 0); for (const xx of [-3.6, 3.6]) for (const s of [-1, 1]) { const wl = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.2, 12).rotateX(Math.PI / 2), dark); wl.position.set(xx, 0.45, s * 0.8); ws.add(wl); }
    bx(ws, 13, 0.18, 0.16, T.rail, 0, -0.1, -0.78); bx(ws, 13, 0.18, 0.16, T.rail, 0, -0.1, 0.78);
    const tag = new THREE.Mesh(new THREE.PlaneGeometry(4, 1.2), new THREE.MeshBasicMaterial({ map: canvasTex(256, 80, c => { c.font = 'bold 44px sans-serif'; c.fillStyle = '#b6ff3a'; c.fillText('FLICHTE !!', 10, 56); }), transparent: true })); tag.position.set(0, 2.6, 1.83); wg.add(tag);
    merge(wg, ws); colW(-178, 132, 6.2); colW(-183, 130, 4); colW(-173, 134, 4); }
  const crateM = M('#a8794a', { roughness: 0.85 });
  for (const [x, z, s] of [[-246, 128, 1.6], [-244.2, 128.6, 1.2], [-200, 140, 1.8], [-198, 142, 1.4], [-226, 186, 1.6], [-192, 128, 1.4]]) { const c = bx(st, s, s, s, crateM, x, A.heightLocal(x, z) + s / 2, z, x * 0.3); colW(x, z, s * 0.75); }
  for (const [x, z, c] of [[-248, 132, '#3a7a4a'], [-246.6, 133.4, '#c0392b'], [-208, 142, '#2a75bb'], [-232, 140, '#7a7a7a']]) { cyl(st, 0.6, 0.6, 1.6, M(c, { metalness: 0.4, roughness: 0.6 }), x, A.heightLocal(x, z) + 0.8, z, 14); colW(x, z, 0.75); }
  for (const [x, z, r] of [[-230, 128, 2.6], [-214, 136, 1.8], [-198, 152, 2.2], [-240, 144, 1.6]]) { const p = new THREE.Mesh(new THREE.CircleGeometry(r, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#2a3a4a', metalness: 0.9, roughness: 0.08 })); p.scale.z = 0.6; p.position.set(x, A.heightLocal(x, z) + 0.04, z); g.add(p); }
  for (let x = -266; x < -164; x += 2.6) { if ((x * 13) % 7 < 1.5) continue; const z = 198, p = bx(st, 0.16, 1.6, 0.16, dark, x, A.heightLocal(x, z) + 0.8, z); if ((x * 7) % 5 < 1) p.rotation.z = 0.4; }
  for (const [x, z] of [[-262, 126], [-184, 150], [-232, 192], [-206, 194]]) lampPost(g, st, x, A.heightLocal(x, z), z, 6, '#ffcf80');
  merge(g, st);
  // le train : déraillé (après l'accident) ou réparé, à la halte
  GS.fTrainD = makeTrain(3); GS.fTrainD.position.set(A.RX - 172, Yf + 0.55, A.RZ + FR.track); derailPose(GS.fTrainD); group.add(GS.fTrainD);
  GS.cols.derail = [colW(-171, FR.track + 2.6, 2.6), colW(-176.6, FR.track + 5.4, 2.8), colW(-182.4, FR.track + 8.2, 2.6), colW(-188, FR.track + 1.2, 2.4), colW(-195, FR.track + 2.2, 2.4)];
  GS.fTrain = makeTrain(3); GS.fTrain.position.set(A.RX - 198, Yf + 0.55, A.RZ + FR.track); group.add(GS.fTrain);
  GS.lacDoors.push(...GS.fTrain.userData.doors.filter(d => d.s > 0).map(d => ({ d, tr: GS.fTrain })));
  GS.fDrai = makeDraisine(); GS.fDrai.position.set(A.RX - 252, Yf + 0.55, A.RZ + FR.track); group.add(GS.fDrai);
  // fumée qui s'échappe de la locomotive accidentée
  for (let i = 0; i < 14; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#6a6660', transparent: true, depthWrite: false, opacity: 0 })); s.userData.noToon = true; s.position.copy(W(-172, FR.track + 5, 5)); group.add(s); GS.smoke.push({ s, t: i / 14 }); }
}

/* =====================================================================
   LACSÉRÈNE : la halte, le village, le ruisseau, la prairie, le sanctuaire
   ===================================================================== */
function scatter(group, list, tint) {
  // list : [type, lx, lz, scale] → instances regroupées par modèle
  const R = mulberry32(777), by = new Map();
  for (const [type, lx, lz, sc] of list) { const q = pickNature(type, R); if (!q) continue; let b = by.get(q.name); if (!b) by.set(q.name, b = { parts: q.parts, ms: [], k: q.k }); b.ms.push(new THREE.Matrix4().compose(new THREE.Vector3(A.RX + lx, A.heightLocal(lx, lz) - 0.15, A.RZ + lz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, R() * TAU, 0)), new THREE.Vector3().setScalar(sc * q.k))); }
  for (const b of by.values()) for (const part of b.parts) { const im = new THREE.InstancedMesh(part.geo, part.mat, b.ms.length); b.ms.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); }
}
function waterRibbon(group, pts, width) {
  // ruban d'eau qui suit le lit du ruisseau (le creux de gareDip)
  const pos = [], uv = [], idx = []; let acc = 0, n = 0;
  const samp = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx2, bz] = pts[i + 1], L = Math.hypot(bx2 - ax, bz - az), k = Math.ceil(L / 2); for (let j = 0; j < k; j++) samp.push([lerp(ax, bx2, j / k), lerp(az, bz, j / k)]); } samp.push(pts[pts.length - 1]);
  for (let i = 0; i < samp.length; i++) {
    const [x, z] = samp[i], [px, pz] = samp[Math.max(0, i - 1)], [nx, nz] = samp[Math.min(samp.length - 1, i + 1)], dx = nx - px, dz = nz - pz, L = Math.hypot(dx, dz) || 1, ox = -dz / L * width / 2, oz = dx / L * width / 2;
    if (i) acc += Math.hypot(x - samp[i - 1][0], z - samp[i - 1][1]);
    const y = A.heightLocal(x, z) + 0.75;
    pos.push(A.RX + x + ox, y, A.RZ + z + oz, A.RX + x - ox, y, A.RZ + z - oz); uv.push(0, acc / 6, 1, acc / 6);
    if (i) { const a = n - 2, b = n - 1, c = n, d = n + 1; idx.push(a, c, b, b, c, d); } n += 2;
  }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const tex = waterTex().clone(); tex.needsUpdate = true; tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const m = new THREE.MeshStandardMaterial({ map: tex, color: '#9fe0ff', transparent: true, opacity: 0.82, roughness: 0.08, metalness: 0.15, emissive: '#2a6a8a', emissiveIntensity: 0.25, side: THREE.DoubleSide }); m.userData.noToon = true;
  const me = new THREE.Mesh(geo, m); me.receiveShadow = true; me.renderOrder = 1; group.add(me); GS.fx.push(dt => { tex.offset.y -= dt * 0.35; });
  return me;
}
function stoneLantern(st, gl, x, z, s = 1) {
  const y = A.heightLocal(x, z), stn = M('#b9b3a6', { roughness: 0.6 });
  bx(st, 1.1 * s, 0.4 * s, 1.1 * s, stn, x, y + 0.2 * s, z); cyl(st, 0.22 * s, 0.28 * s, 1.5 * s, stn, x, y + 1.15 * s, z, 8);
  bx(st, 0.9 * s, 0.2 * s, 0.9 * s, stn, x, y + 1.95 * s, z);
  const lm = new THREE.MeshStandardMaterial({ color: '#fff1c4', emissive: '#ffb347', emissiveIntensity: 1.3 }); bx(st, 0.62 * s, 0.6 * s, 0.62 * s, lm, x, y + 2.35 * s, z);
  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.85 * s, 0.6 * s, 4), stn); cap.rotation.y = Math.PI / 4; cap.position.set(x, y + 2.95 * s, z); st.add(cap);
  glow(gl, x, y + 2.35 * s, z, '#ffcf70', 2.2 * s); colW(x, z, 0.7 * s);
}
function cherry(st, x, z, s = 1) {
  const y = A.heightLocal(x, z), bark = M('#5a3a2a', { roughness: 0.9 }), pink = M('#ffbfd6', { roughness: 0.8, flatShading: true }), pink2 = M('#ff9fc2', { roughness: 0.8, flatShading: true });
  const tr = new THREE.Mesh(new THREE.CylinderGeometry(0.35 * s, 0.55 * s, 4 * s, 8), bark); tr.position.set(x, y + 2 * s, z); tr.rotation.z = 0.08; tr.castShadow = true; st.add(tr);
  const R = mulberry32(Math.round(x * 31 + z * 7));
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.IcosahedronGeometry((1.5 + R() * 1.2) * s, 1), i % 2 ? pink : pink2); b.position.set(x + (R() - 0.5) * 4 * s, y + (4 + R() * 2.2) * s, z + (R() - 0.5) * 4 * s); b.castShadow = true; st.add(b); }
  colW(x, z, 0.7 * s);
}
function bamboo(st, x, z, n = 9) {
  const R = mulberry32(Math.round(x * 17 + z)), gm = M('#6aa84a', { roughness: 0.6 }), lm = M('#5a9a3a', { roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < n; i++) { const bx2 = x + (R() - 0.5) * 3, bz = z + (R() - 0.5) * 3, h = 6 + R() * 4, y = A.heightLocal(bx2, bz); const c = cyl(st, 0.12, 0.15, h, gm, bx2, y + h / 2, bz, 6); c.rotation.z = (R() - 0.5) * 0.1;
    for (let k = 1; k < 4; k++) { const lf = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.3), lm); lf.position.set(bx2 + 0.5, y + h * k / 4, bz); lf.rotation.set(R(), R() * 3, 0.4); st.add(lf); } }
  colW(x, z, 1.6);
}
/** tuiles bleu ardoise : rangées parallèles à l'égout */
const roofTiles = once(() => { const t = canvasTex(128, 128, (c, W, H) => { for (let y = 0; y < H; y += 16) { const g = c.createLinearGradient(0, y, 0, y + 16); g.addColorStop(0, '#5a6b82'); g.addColorStop(0.75, '#3a475a'); g.addColorStop(1, '#232c3a'); c.fillStyle = g; c.fillRect(0, y, W, 16); } c.fillStyle = 'rgba(0,0,0,.28)'; for (let x = 0; x < W; x += 12) c.fillRect(x, 0, 3, H); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
/** toit japonais à quatre pans : profil creusé, coins relevés, dessous en bois, bordure épaisse (origine à l'égout) */
function curvedRoof(w, d, h, lift, nu = 44, nv = 32) {
  const hw = w / 2, hd = d / 2, rl = Math.max(0, hw - hd), TH = 0.38;
  const f = (u, v) => { const x = u * hw, z = v * hd, t = Math.min(1, Math.max(Math.max(0, Math.abs(x) - rl) / hd, Math.abs(z) / hd)); return [x, h * Math.pow(1 - t, 1.55) + lift * Math.pow(Math.abs(u * v), 4), z, t]; };
  const surf = dy => { const geo = new THREE.PlaneGeometry(2, 2, nu, nv), p = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < p.count; i++) { const [x, y, z, t] = f(p.getX(i), -p.getY(i)); p.setXYZ(i, x, y + dy, z); uv.setXY(i, x / 3, t * hd / 1.1); } geo.computeVertexNormals(); return geo; };
  const g = new THREE.Group();
  const topM = new THREE.MeshStandardMaterial({ map: roofTiles(), roughness: 0.5 }), under = new THREE.MeshStandardMaterial({ color: '#5a3a22', roughness: 0.8, side: THREE.BackSide }), edgeM = new THREE.MeshStandardMaterial({ color: '#2a1c12', roughness: 0.7, side: THREE.DoubleSide });
  const top = new THREE.Mesh(surf(0), topM); top.castShadow = top.receiveShadow = true; g.add(top);
  const bot = new THREE.Mesh(surf(-TH), under); bot.receiveShadow = true; g.add(bot);
  const ring = []; for (let i = 0; i < nu; i++) ring.push([-1 + 2 * i / nu, -1]); for (let i = 0; i < nv; i++) ring.push([1, -1 + 2 * i / nv]); for (let i = 0; i < nu; i++) ring.push([1 - 2 * i / nu, 1]); for (let i = 0; i < nv; i++) ring.push([-1, 1 - 2 * i / nv]);
  const pos = [], idx = []; ring.forEach(([u, v], i) => { const [x, y, z] = f(u, v); pos.push(x, y + 0.05, z, x, y - TH - 0.05, z); const a = i * 2, b = ((i + 1) % ring.length) * 2; idx.push(a, a + 1, b, b, a + 1, b + 1); });
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); eg.setIndex(idx); eg.computeVertexNormals(); g.add(new THREE.Mesh(eg, edgeM));
  return g;
}
function hipRoof(w, d, h, m, flat = false) {
  // toit à quatre pans : pyramide (ou tronc de pyramide) à base carrée, étirée sur le rectangle
  const geo = flat ? new THREE.CylinderGeometry(0.42, 1, 1, 4, 1) : new THREE.ConeGeometry(1, 1, 4, 1); geo.rotateY(Math.PI / 4);
  const r = new THREE.Mesh(geo, m); r.scale.set(w / Math.SQRT2, h, d / Math.SQRT2); r.castShadow = r.receiveShadow = true; return r;
}
function buildLac(group) {
  const T = trainMats(), g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); group.add(g); const st = new THREE.Group(); g.add(st);
  const wood = M('#8a5a32', { roughness: 0.8 }), dark = M('#2f3a44', { metalness: 0.6, roughness: 0.4 }), stone = M('#e6dfcf', { roughness: 0.45 }), red = M('#c0392b', { roughness: 0.5 }), cream = M('#f6efe0');
  // ---- la halte : quai surélevé, escalier, abri à colonnes, horloge, la voie et son tunnel
  const Yl = A.heightLocal(182, LH.track), FY = Yl + 1.4; GS.Yl = Yl;
  bx(st, LH.x1 - LH.x0, FY - Yl + 1.2, LH.z1 - LH.z0, texBoxM(paveTex(), (LH.x1 - LH.x0) / 2, (LH.z1 - LH.z0) / 2), (LH.x0 + LH.x1) / 2, (FY + Yl - 1.2) / 2, (LH.z0 + LH.z1) / 2);
  floorRect(LH.x0, LH.x1, LH.z0, LH.z1, FY);
  for (let k = 0; k < 3; k++) { const z = LH.z0 - 2.4 + k * 0.8; bx(st, LH.st1 - LH.st0, (k + 1) * (FY - Yl) / 3 + 0.6, 0.8, stone, (LH.st0 + LH.st1) / 2, Yl + ((k + 1) * (FY - Yl) / 3 - 0.6) / 2, z + 0.4); floorRect(LH.st0, LH.st1, z, z + 0.8, Yl + (k + 1) * (FY - Yl) / 3); }
  bx(st, LH.x1 - LH.x0, 0.04, 0.3, M('#ffd23a'), (LH.x0 + LH.x1) / 2, FY + 0.02, LH.z1 - 0.9); bx(st, LH.x1 - LH.x0, 0.05, 0.4, M('#ffffff'), (LH.x0 + LH.x1) / 2, FY + 0.02, LH.z1 - 0.2);
  track(g, st, 128, 238, LH.track, Yl, T);
  tunnelPortal(group, A.RX + 132, Yl - 0.2, A.RZ + LH.track, Math.PI / 2, 8.6, 8);
  { const bs = new THREE.Group(); bs.position.set(237, Yl, LH.track); st.add(bs); bx(bs, 0.6, 1.4, 3.4, M('#d8302a'), 0, 0.9, 0); for (const s of [-1, 1]) bx(bs, 1.6, 0.3, 0.3, dark, -0.6, 0.5, s * 1.2); }
  { const cx = 182, cz = (LH.z0 + LH.z1) / 2 - 0.6;
    for (let i = 0; i < 6; i++) for (const dz of [-2.6, 2.2]) cyl(st, 0.22, 0.26, 4.4, cream, cx - 12 + i * 4.8, FY + 2.2, cz + dz, 10);
    const rf = hipRoof(28, 7.6, 2.2, M('#2a75bb', { roughness: 0.5 }), true); rf.position.set(cx, FY + 5.5, cz); st.add(rf); bx(st, 25.6, 0.5, 5.8, cream, cx, FY + 4.55, cz);
    bench(st, cx - 6, FY, cz + 0.4, Math.PI, wood, dark); bench(st, cx + 6, FY, cz + 0.4, Math.PI, wood, dark); boxW(cx - 7.9, cx - 4.1, cz - 0.2, cz + 0.9); boxW(cx + 4.1, cx + 7.9, cz - 0.2, cz + 0.9);
    const sg = fancySign(['LACSÉRÈNE', 'Halte de l\'Express · 5e Arène'], 'route', 8.6); sg.position.set(cx, FY + 6.3, cz - 3.9); sg.rotation.y = Math.PI; g.add(sg);
    const sg2 = fancySign(['LACSÉRÈNE'], 'route', 6); sg2.position.set(cx, FY + 6.3, cz + 3.9); g.add(sg2);
    const ck = new THREE.Mesh(new THREE.CircleGeometry(0.9, 32), new THREE.MeshBasicMaterial({ map: clockTex() })); ck.position.set(cx + 9, FY + 3.6, cz - 2.9); ck.rotation.y = Math.PI; ck.userData.noToon = true; g.add(ck); }
  for (const x of [154, 170, 196, 212]) lampPost(g, st, x, FY, LH.z0 + 1.2, 4.8);
  // ---- le village : Centre Pokémon, Boutique, fontaine, maisons, lanternes, fleurs
  A.pokeCenter(group, 176, 22, 'centre5', 'Lacsérène', 0);
  A.shop(group, 224, 20, 'boutique5', 0);
  A.kprop(group, 'fountain-round', 200, 38, 0, 4.6, 0); A.kprop(group, 'fountain-center', 200, 38, 0, 4.6, 0); colW(200, 38, 4.8);
  A.styledHouse(group, 158, 50, Math.PI, { w: 2, d: 2, floors: 2, roof: '#3d8a8a', seed: 91 });
  A.styledHouse(group, 230, 48, Math.PI, { w: 2, d: 2, floors: 1, roof: '#c0392b', seed: 92 });
  for (const [lx, lz] of [[188, 30], [212, 30], [188, 46], [212, 46], [200, 8]]) { A.kprop(group, 'lantern', lx, lz, 0, 3.6, 0.6); A.ADV.lamps.push(A.L(lx, lz)); }
  A.signpost(group, 206, 58, ['Lacsérène', 'Au sud : la Prairie et le Dojo'], 0);
  A.ADV.signs[A.ADV.signs.length - 1].lines = ['Lacsérène — le village au bord des jardins clairs.', 'Plein sud : la {b}Prairie de Lacsérène{/b}, puis le {b}Dojo du Maître Kinku{/b} (5e Arène).'];
  // ---- le ruisseau clair, sa source, sa passerelle ; les bassins aux carpes
  waterRibbon(group, STREAM, 3.4);
  { const y = A.heightLocal(250, 58); for (let i = 0; i < 7; i++) { const a = i / 7 * TAU, r = new THREE.Mesh(new THREE.DodecahedronGeometry(1 + (i % 3) * 0.4, 0), M('#7f8a7a', { flatShading: true })); r.position.set(250 + Math.cos(a) * 2.4, y + 0.3, 58 + Math.sin(a) * 2.4 + 1.5); st.add(r); } colW(250, 60, 2.8); }
  { const bz = (BRIDGE5[2] + BRIDGE5[3]) / 2, x0 = BRIDGE5[0], x1 = BRIDGE5[1], yb = Math.max(A.heightLocal(x0, bz), A.heightLocal(x1, bz)) + 0.25;
    bx(st, x1 - x0, 0.3, BRIDGE5[3] - BRIDGE5[2], wood, (x0 + x1) / 2, yb, bz); floorRect(x0, x1, BRIDGE5[2], BRIDGE5[3], yb + 0.15);
    { const E = new THREE.Group(); E.position.set((x0 + x1) / 2, 0, bz); E.rotation.y = Math.PI / 2; st.add(E); bridgeEnds(E, { wx: A.RX + (x0 + x1) / 2, wz: A.RZ + bz, yaw: Math.PI / 2, half: (x1 - x0) / 2, hw: (BRIDGE5[3] - BRIDGE5[2]) / 2, pw: BRIDGE5[3] - BRIDGE5[2], y0: yb + 0.15, yWorld: yb + 0.15, th: 0.3, planks: [wood], ground: (x, z) => A.heightLocal(x - A.RX, z - A.RZ) }); }   // culées et rampes : la passerelle touche terre
    for (const s of [-1, 1]) { bx(st, x1 - x0, 0.14, 0.14, red, (x0 + x1) / 2, yb + 1.1, bz + s * 1.75); for (let x = x0; x <= x1; x += 3) bx(st, 0.18, 1.1, 0.18, red, x, yb + 0.6, bz + s * 1.75); } }
  for (const [x, z, r] of PONDS) {
    const y = A.heightLocal(x, z) + 0.9; const w = new THREE.Mesh(new THREE.CircleGeometry(r + 0.6, 40).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#7fd4ee', transparent: true, opacity: 0.78, roughness: 0.05, metalness: 0.2, emissive: '#1f5a7a', emissiveIntensity: 0.3 })); w.position.set(A.RX + x, y, A.RZ + z); w.material.userData = { noToon: true }; w.userData.noToon = true; group.add(w);
    for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, rk = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + (i % 3) * 0.3, 0), M(i % 4 ? '#8d877c' : '#6f8a5a', { flatShading: true })); rk.position.set(x + Math.cos(a) * (r + 1.2), A.heightLocal(x + Math.cos(a) * (r + 1.2), z + Math.sin(a) * (r + 1.2)) + 0.2, z + Math.sin(a) * (r + 1.2)); rk.rotation.set(i, i * 2, 0); st.add(rk); }
    for (let i = 0; i < 5; i++) { const lp = new THREE.Mesh(new THREE.CircleGeometry(0.55, 12, 0.3, TAU - 0.6).rotateX(-Math.PI / 2), M('#4f9a3a')); lp.position.set(A.RX + x + Math.cos(i * 2.3) * r * 0.6, y + 0.02, A.RZ + z + Math.sin(i * 2.3) * r * 0.6); group.add(lp); }
    for (let i = 0; i < 4; i++) { const k = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.5, 3, 6).rotateZ(Math.PI / 2), M(i % 2 ? '#ff7a2a' : '#ffffff', { roughness: 0.4 })); k.position.y = y - 0.12; group.add(k); GS.koi.push({ k, x: A.RX + x, z: A.RZ + z, r: r * (0.35 + i * 0.12), ph: i * 1.7, sp: 0.4 + i * 0.07 }); }
  }
  // ---- la prairie : fleurs, arbres, rochers moussus
  { const R = mulberry32(55), L = [], moss = [];
    for (let i = 0; i < 520; i++) { const lx = 144 + R() * 122, lz = -112 + R() * 116; if (gareClear(lx, lz) || A.REGION.patches.some(p => (p.lx - lx) ** 2 + (p.lz - lz) ** 2 < (p.r + 1) ** 2)) continue; const r = R(); L.push([r < 0.6 ? 'bloom' : r < 0.78 ? 'fern' : 'bush', lx, lz, 0.8 + R() * 0.6]); }
    for (let i = 0; i < 60; i++) { const lx = 140 + R() * 130, lz = -120 + R() * 180, edge = Math.min(lx - 142, 266 - lx); if (edge > 9 || gareClear(lx, lz)) continue; L.push(['broad', lx, lz, 0.9 + R() * 0.5]); colW(lx, lz, 0.9); }
    scatter(group, L);
    const mossM = M('#5f8a4a', { flatShading: true, roughness: 0.9 }), rockM = M('#8a8478', { flatShading: true });
    for (let i = 0; i < 26; i++) { const lx = 146 + R() * 118, lz = -110 + R() * 110; if (gareClear(lx, lz) || lineD(lx, lz, PATH5) < 6) continue; const s = 0.8 + R() * 1.4, y = A.heightLocal(lx, lz);
      const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockM); rk.position.set(lx, y + s * 0.3, lz); rk.rotation.set(R() * 3, R() * 3, R() * 3); rk.scale.y = 0.7; st.add(rk);
      const ms = new THREE.Mesh(new THREE.SphereGeometry(s * 0.95, 8, 5, 0, TAU, 0, Math.PI / 2.6), mossM); ms.position.set(lx, y + s * 0.55, lz); st.add(ms); colW(lx, lz, s * 0.9); }
    // des pierres plates (pas japonais) le long du sentier du sanctuaire
    for (let z = -112; z > -140; z -= 2.2) { const x = 206 + Math.sin(z * 0.4) * 0.6, p = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.2, 10), M('#c9c2b2', { roughness: 0.35 })); p.position.set(x, A.heightLocal(x, z) + 0.06, z); p.receiveShadow = true; st.add(p); } }
  // ---- le sanctuaire : torii, lanternes de pierre, cerisiers, bambous, et le dojo du Maître Kinku
  { const tx = 206, tz = -116, y = A.heightLocal(tx, tz), lac = M('#d8302a', { roughness: 0.45 }), blk = M('#1d1d22');
    for (const s of [-1, 1]) { cyl(st, 0.45, 0.52, 7.4, lac, tx + s * 4.4, y + 3.7, tz, 12); cyl(st, 0.6, 0.6, 0.6, blk, tx + s * 4.4, y + 0.3, tz, 12); colW(tx + s * 4.4, tz, 0.75); }
    bx(st, 11.4, 0.55, 0.8, lac, tx, y + 6.0, tz); const top = bx(st, 13.6, 0.5, 1.0, blk, tx, y + 7.45, tz); const k1 = bx(st, 13.2, 0.4, 0.9, lac, tx, y + 7.05, tz);
    for (const s of [-1, 1]) { const tip = bx(st, 1.4, 0.5, 1.0, blk, tx + s * 7.1, y + 7.62, tz); tip.rotation.z = s * 0.25; }
    bx(st, 0.5, 1.35, 0.3, blk, tx, y + 6.7, tz - 0.42); }
  for (let z = -120; z >= -132; z -= 6) for (const s of [-1, 1]) stoneLantern(st, g, 206 + s * 5.2, z);
  for (const [x, z, s] of [[176, -118, 1.1], [236, -116, 1.2], [172, -150, 1.0], [242, -150, 1.1], [186, -176, 0.9], [228, -178, 1.0]]) cherry(st, x, z, s);
  for (const [x, z] of [[170, -134], [170, -168], [244, -134], [244, -166]]) bamboo(st, x, z, 10);
  { const DY = A.heightLocal(DJ.x, DJ.z), dy = new THREE.Group(); dy.position.set(DJ.x, DY, DJ.z); g.add(dy); const ds = new THREE.Group(); dy.add(ds);
    const { w, d } = DJ, base = 0.5, P = 1.1, wallH = 5.6, T0 = base + P, EAVE = T0 + wallH + 0.7;
    const stoneM = M('#b9b2a4', { roughness: 0.85 }), capM = M('#ddd6c6', { roughness: 0.55 }), pil = M('#b8322a', { roughness: 0.45 }), timber = M('#3b2618', { roughness: 0.7 }), plank = M('#8a5a32', { roughness: 0.6 }), gold = M('#e0b030', { metalness: 0.65, roughness: 0.3 }), plaster = M('#f7f0de', { roughness: 0.85 }), dark = M('#1d1d22', { roughness: 0.6 });
    const shoji = len => new THREE.MeshStandardMaterial({ map: rep(shojiTex(), Math.max(1, len / 2.4), 1), emissive: '#ffe2a8', emissiveMap: rep(shojiTex(), Math.max(1, len / 2.4), 1), emissiveIntensity: 0.55, roughness: 0.9 });
    bx(ds, w + 10, base, d + 12, M('#e6dfcf', { roughness: 0.3, metalness: 0.05 }), 0, base / 2 - 0.05, 1);   // dalle de pierre polie
    floorRect(DJ.x - w / 2 - 5, DJ.x + w / 2 + 5, DJ.z - d / 2 - 5, DJ.z + d / 2 + 7, DY + base - 0.05);
    // ---- l'estrade de pierre, sa corniche et l'escalier d'honneur
    const PW = w + 1.6, PD = d + 1.6;
    bx(ds, PW, P, PD, stoneM, 0, base + P / 2, 0); bx(ds, PW + 0.4, 0.18, PD + 0.4, capM, 0, T0 - 0.05, 0);
    for (let x = -PW / 2 + 2; x < PW / 2 - 1; x += 2.6) for (const s of [-1, 1]) bx(ds, 0.05, P - 0.3, 0.04, M('#8f887b'), x, base + P / 2, s * (PD / 2 + 0.01));   // joints des pierres
    for (let k = 0; k < 3; k++) bx(ds, 9 + k * 0.3, P * (3 - k) / 3, 0.38, capM, 0, base + P * (3 - k) / 6, PD / 2 + 0.19 + k * 0.36);
    // ---- la galerie (engawa) en bois et sa balustrade vermillon
    bx(ds, PW - 0.4, 0.22, PD - 0.4, plank, 0, T0 + 0.11, 0);
    const rail = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0); const b = bx(ds, L, 0.14, 0.14, pil, (x0 + x1) / 2, T0 + 0.95, (z0 + z1) / 2); b.rotation.y = -Math.atan2(z1 - z0, x1 - x0); const b2 = bx(ds, L, 0.08, 0.08, pil, (x0 + x1) / 2, T0 + 0.5, (z0 + z1) / 2); b2.rotation.y = b.rotation.y; };
    const ex = PW / 2 - 0.35, ez = PD / 2 - 0.35;
    rail(-ex, -ez, ex, -ez); rail(-ex, -ez, -ex, ez); rail(ex, -ez, ex, ez); rail(-ex, ez, -4.8, ez); rail(4.8, ez, ex, ez);
    // ---- le corps du dojo : soubassement en bois sombre, shoji lumineux, poutres apparentes
    const HW = (w - 2) / 2, HD = (d - 2) / 2, up = T0 + 1.1, top = T0 + wallH - 0.6, sh = top - up;
    const wall = (len, x, z, ry, gapW = 0) => {   // un pan de mur centré en (x, z), tourné de ry (face vers l'extérieur)
      const seg = gapW ? [[-len / 2, -gapW / 2], [gapW / 2, len / 2]] : [[-len / 2, len / 2]];
      const grp = new THREE.Group(); grp.position.set(x, 0, z); grp.rotation.y = ry; ds.add(grp);
      for (const [a, b] of seg) { const L = b - a, c = (a + b) / 2;
        bx(grp, L, 1.1, 0.3, timber, c, T0 + 0.55, 0);
        const p = new THREE.Mesh(new THREE.PlaneGeometry(L, sh), shoji(L)); p.position.set(c, up + sh / 2, 0.02); grp.add(p);
        for (let q = a; q <= b + 0.01; q += L / Math.max(1, Math.round(L / 2.4))) bx(grp, 0.2, sh, 0.24, timber, q, up + sh / 2, 0.08); }
      bx(grp, len, 0.6, 0.3, plaster, 0, top + 0.3, 0); bx(grp, len + 0.2, 0.22, 0.36, timber, 0, up, 0.06); bx(grp, len + 0.2, 0.26, 0.36, timber, 0, top, 0.06); bx(grp, len + 0.2, 0.26, 0.36, timber, 0, top + 0.6, 0.06);
      return grp;
    };
    wall(w - 2, 0, HD, 0, 7.2); wall(w - 2, 0, -HD, Math.PI); wall(d - 2, HW, 0, Math.PI / 2); wall(d - 2, -HW, 0, -Math.PI / 2);
    // l'entrée : portes coulissantes entrouvertes, salle éclairée au fond (tatamis), rideau noren
    { const inside = new THREE.Mesh(new THREE.PlaneGeometry(7.2, wallH - 0.6), new THREE.MeshBasicMaterial({ color: '#ffe3a6' })); inside.position.set(0, T0 + (wallH - 0.6) / 2, HD - 0.6); inside.userData.noToon = true; ds.add(inside);
      const tat = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 2).rotateX(-Math.PI / 2), M('#cbbf7a', { roughness: 0.9 })); tat.position.set(0, T0 + 0.25, HD - 0.1); ds.add(tat);
      for (const s of [-1, 1]) { const dr = new THREE.Mesh(new THREE.PlaneGeometry(1.9, wallH - 0.6), shoji(1.9)); dr.position.set(s * 3.55, T0 + (wallH - 0.6) / 2, HD + 0.2); ds.add(dr); bx(ds, 0.24, wallH - 0.6, 0.3, timber, s * 3.65, T0 + (wallH - 0.6) / 2, HD + 0.08); }
      const nr = new THREE.Mesh(new THREE.PlaneGeometry(7, 1.7), new THREE.MeshStandardMaterial({ map: canvasTex(320, 80, c => { c.fillStyle = '#1d2a5a'; c.fillRect(0, 0, 320, 80); c.fillStyle = '#fbf3de'; for (let i = 1; i < 5; i++) c.fillRect(i * 64 - 1, 36, 2, 44); c.font = 'bold 30px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText('⚡ DOJO KINKU ⚡', 160, 30); }), side: THREE.DoubleSide })); nr.position.set(0, top - 0.75, HD + 0.32); dy.add(nr);
      GS.fx.push((dt, t) => { nr.rotation.x = Math.sin(t * 1.3) * 0.05; }); }
    // ---- les piliers vermillon, leurs socles, les consoles dorées et la poutre de ceinture
    const PX = PW / 2 - 0.7, PZ = PD / 2 - 0.7;
    const posts = []; for (let i = 0; i <= 8; i++) for (const s of [-1, 1]) posts.push([-PX + i * PX / 4, s * PZ]); for (let i = 1; i < 5; i++) for (const s of [-1, 1]) posts.push([s * PX, -PZ + i * PZ / 2.5]);
    for (const [x, z] of posts) { if (z > 0 && Math.abs(x) < 4.8) continue; cyl(ds, 0.3, 0.33, wallH + 0.5, pil, x, T0 + (wallH + 0.5) / 2, z, 12); cyl(ds, 0.45, 0.5, 0.35, capM, x, T0 + 0.18, z, 12); bx(ds, 0.9, 0.35, 0.9, gold, x, T0 + wallH + 0.35, z); }
    for (const s of [-1, 1]) { bx(ds, PW - 1, 0.42, 0.42, pil, 0, T0 + wallH + 0.15, s * PZ); bx(ds, 0.42, 0.42, PD - 1, pil, s * PX, T0 + wallH + 0.15, 0); }
    // ---- le grand toit courbe, coins relevés, tuiles bleu ardoise
    const R1 = curvedRoof(w + 11, d + 11, 5, 1.6); R1.position.y = EAVE; ds.add(R1);
    { const rl = (w + 11) / 2 - (d + 11) / 2; bx(ds, rl * 2 + 1.2, 0.55, 0.7, dark, 0, EAVE + 5.15, 0); for (const s of [-1, 1]) { bx(ds, 0.8, 1.1, 0.9, dark, s * (rl + 0.7), EAVE + 5.4, 0); } }
    // ---- l'étage : petite salle lumineuse, puis second toit et la flèche dorée
    const B2 = EAVE + 2.3, w2 = 16, d2 = 11, h2 = 3.6;
    bx(ds, w2, h2, d2, plaster, 0, B2 + h2 / 2, 0);
    for (const [len, x, z, ry] of [[w2, 0, d2 / 2, 0], [w2, 0, -d2 / 2, Math.PI], [d2, w2 / 2, 0, Math.PI / 2], [d2, -w2 / 2, 0, -Math.PI / 2]]) { const g2 = new THREE.Group(); g2.position.set(x, 0, z); g2.rotation.y = ry; ds.add(g2); const p = new THREE.Mesh(new THREE.PlaneGeometry(len - 1.2, 1.6), shoji(len - 1.2)); p.position.set(0, B2 + h2 - 1.3, 0.03); g2.add(p); bx(g2, len + 0.1, 0.22, 0.2, timber, 0, B2 + h2 - 0.4, 0.06); bx(g2, len + 0.1, 0.22, 0.2, timber, 0, B2 + h2 - 2.2, 0.06); }
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(ds, 0.28, 0.28, h2, pil, sx * w2 / 2, B2 + h2 / 2, sz * d2 / 2, 10);
    const R2 = curvedRoof(w2 + 8, d2 + 8, 3.8, 1.2); R2.position.y = B2 + h2 + 0.2; ds.add(R2);
    { const yt = B2 + h2 + 0.2 + 3.8, rl = (w2 + 8 - d2 - 8) / 2; bx(ds, rl * 2 + 1, 0.5, 0.6, dark, 0, yt + 0.15, 0);
      for (const s of [-1, 1]) { const fish = new THREE.Group(); fish.position.set(s * (rl + 0.5), yt + 0.5, 0); fish.rotation.y = s < 0 ? Math.PI : 0; ds.add(fish);   // shachihoko dorés
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.55, 12, 8), gold); body.scale.set(0.8, 1.3, 0.7); body.position.y = 0.6; fish.add(body);
        const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.1, 8), gold); tail.position.set(-0.45, 1.45, 0); tail.rotation.z = 0.9; fish.add(tail); }
      cyl(ds, 0.12, 0.12, 4.2, gold, 0, yt + 2.2, 0, 8); for (let k = 0; k < 7; k++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.42 - k * 0.03, 0.08, 6, 16).rotateX(Math.PI / 2), gold); ring.position.y = yt + 0.9 + k * 0.42; ds.add(ring); }
      const jewel = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: '#ffe680', emissive: '#ffb020', emissiveIntensity: 0.8, metalness: 0.6, roughness: 0.25 })); jewel.position.y = yt + 4.6; ds.add(jewel); glow(dy, 0, yt + 4.6, 0, '#ffd870', 4); }
    // ---- le porche d'entrée au fronton arrondi (karahafu)
    { const pz = PD / 2 - 0.2, py = T0 + wallH - 0.4;
      for (const s of [-1, 1]) { cyl(ds, 0.32, 0.36, wallH - 0.4, pil, s * 4.4, T0 + (wallH - 0.4) / 2, pz, 12); cyl(ds, 0.5, 0.55, 0.35, capM, s * 4.4, T0 + 0.18, pz, 12); }
      bx(ds, 9.6, 0.4, 0.4, pil, 0, py + 0.1, pz); bx(ds, 0.4, 0.4, 4, pil, -4.4, py + 0.1, pz - 2); bx(ds, 0.4, 0.4, 4, pil, 4.4, py + 0.1, pz - 2);
      const arch = new THREE.CylinderGeometry(5.4, 5.4, 4.6, 28, 1, true, -Math.PI / 2, Math.PI); arch.rotateX(Math.PI / 2); const roofT = new THREE.MeshStandardMaterial({ map: roofTiles(), roughness: 0.55, side: THREE.DoubleSide });
      const am = new THREE.Mesh(arch, roofT); am.scale.y = 0.42; am.position.set(0, py + 0.35, pz - 1.6); am.castShadow = true; ds.add(am);
      const face = new THREE.Mesh(new THREE.CircleGeometry(5.3, 28, 0, Math.PI), plaster); face.scale.y = 0.42; face.position.set(0, py + 0.35, pz + 0.66); ds.add(face);
      const board = new THREE.Mesh(new THREE.TorusGeometry(5.45, 0.2, 6, 28, Math.PI), dark); board.scale.y = 0.42; board.position.set(0, py + 0.35, pz + 0.72); ds.add(board);
      const crest = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24), gold); crest.position.set(0, py + 1.3, pz + 0.72); ds.add(crest);
      // corde sacrée (shimenawa) et papiers en zigzag
      const curve = new THREE.CatmullRomCurve3([V3(-4.2, py - 0.5, pz + 0.3), V3(-2, py - 1.15, pz + 0.35), V3(0, py - 1.3, pz + 0.35), V3(2, py - 1.15, pz + 0.35), V3(4.2, py - 0.5, pz + 0.3)]);
      const rope = new THREE.Mesh(new THREE.TubeGeometry(curve, 30, 0.2, 8), M('#d8c38a', { roughness: 0.9 })); rope.castShadow = true; ds.add(rope);
      const paper = new THREE.MeshStandardMaterial({ color: '#ffffff', side: THREE.DoubleSide, roughness: 0.7 });
      for (const k of [0.2, 0.4, 0.6, 0.8]) { const q = curve.getPoint(k); for (let j = 0; j < 4; j++) { const pp = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.3), paper); pp.position.set(q.x + (j % 2 ? 0.12 : -0.12), q.y - 0.32 - j * 0.28, q.z + 0.05); ds.add(pp); } } }
    // ---- l'enseigne de l'Arène
    const sg = fancySign(['ARÈNE DE LACSÉRÈNE', 'Maître : Kinku · Combat / Électrik'], 'arene_elec', 12); sg.position.set(0, EAVE + 4.2, d / 2 + 5.2); dy.add(sg);
    // ---- lanternes rouges suspendues sous l'avant-toit (elles se balancent)
    { const lm = new THREE.MeshStandardMaterial({ color: '#ff5a2a', emissive: '#ff3a10', emissiveIntensity: 0.9, roughness: 0.6 });
      for (const x of [-14, -10, -6.5, 6.5, 10, 14]) { const pv = new THREE.Group(); pv.position.set(x, EAVE - 0.3, PD / 2 + 1.6); dy.add(pv);
        const body = new THREE.Mesh(new THREE.SphereGeometry(0.5, 14, 10), lm); body.scale.y = 1.35; body.position.y = -1.2; pv.add(body);
        for (const yy of [-0.55, -1.85]) { const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.14, 12), dark); cap.position.y = yy; pv.add(cap); }
        const str = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), dark); str.position.y = -0.25; pv.add(str);
        const gl = glow(pv, 0, -1.2, 0, '#ff8a4a', 2.6); pv.userData.noToon = true; body.userData.noToon = true;
        GS.fx.push((dt, t) => { pv.rotation.z = Math.sin(t * 1.1 + x) * 0.06; pv.rotation.x = Math.sin(t * 0.8 + x * 0.3) * 0.04; gl.material.opacity = 0.7 + Math.sin(t * 2 + x) * 0.15; }); } }
    // ---- bannières nobori, tambour taiko, pins taillés, jardin zen
    for (const s of [-1, 1]) { const x = s * 6.6, z = PD / 2 + 3.0; cyl(dy, 0.09, 0.09, 6.6, dark, x, base + 3.3, z, 8); bx(dy, 1.4, 0.08, 0.08, dark, x + s * 0.65, base + 6.4, z);
      const cloth = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 4.6, 1, 6), new THREE.MeshStandardMaterial({ map: canvasTex(96, 320, c => { c.fillStyle = s < 0 ? '#ffd23a' : '#2a5fbb'; c.fillRect(0, 0, 96, 320); c.fillStyle = s < 0 ? '#1d2a5a' : '#ffd23a'; c.font = 'bold 64px sans-serif'; c.textAlign = 'center'; c.fillText(s < 0 ? '⚡' : '✊', 48, 80); c.font = 'bold 30px Fredoka, sans-serif'; for (const [i, ch] of [...'KINKU'].entries()) c.fillText(ch, 48, 140 + i * 36); c.fillStyle = '#c0392b'; c.fillRect(0, 0, 96, 12); c.fillRect(0, 308, 96, 12); }), side: THREE.DoubleSide, roughness: 0.8 }));
      cloth.position.set(x + s * 0.68, base + 4.1, z); dy.add(cloth); GS.fx.push((dt, t) => { cloth.rotation.y = Math.sin(t * 1.7 + s) * 0.18; });
      colW(DJ.x + x, DJ.z + z, 0.4); }
    { const tx = 10.6, tz = PD / 2 + 2.4, tk = new THREE.Group(); tk.position.set(tx, base, tz); tk.rotation.y = -0.5; dy.add(tk);
      for (const s of [-1, 1]) { const leg = bx(tk, 0.18, 2.2, 0.18, timber, s * 0.75, 1.1, 0); leg.rotation.z = s * 0.25; }
      const drum = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.0, 1.2, 24).rotateZ(Math.PI / 2), M('#7a3a1e', { roughness: 0.5 })); drum.position.y = 2.0; tk.add(drum);
      for (const s of [-1, 1]) { const skin = new THREE.Mesh(new THREE.CircleGeometry(0.95, 24), new THREE.MeshStandardMaterial({ map: canvasTex(128, 128, c => { c.fillStyle = '#f3e6c4'; c.fillRect(0, 0, 128, 128); c.fillStyle = '#c0392b'; c.beginPath(); c.arc(64, 64, 26, 0, TAU); c.fill(); c.fillStyle = '#f3e6c4'; c.beginPath(); c.arc(64, 64, 9, 0, TAU); c.fill(); }) })); skin.position.set(s * 0.61, 2.0, 0); skin.rotation.y = s * Math.PI / 2; tk.add(skin); }
      colW(DJ.x + tx, DJ.z + tz, 1.3); }
    const pine = (x, z, k) => { const pg = new THREE.Group(); pg.position.set(x, base, z); pg.scale.setScalar(k); dy.add(pg); const tr = cyl(pg, 0.18, 0.28, 2.6, M('#5a3a22'), 0, 1.3, 0, 7); tr.rotation.z = 0.25;
      for (const [px, py, pz, r] of [[0.5, 2.6, 0, 1.3], [-0.4, 2.1, 0.5, 0.95], [0.9, 3.3, -0.3, 0.9], [0.2, 3.7, 0.3, 0.7]]) { const cl = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 6), M('#2f6a3a', { roughness: 0.8, flatShading: true })); cl.scale.y = 0.45; cl.position.set(px, py, pz); pg.add(cl); }
      colW(DJ.x + x, DJ.z + z, 0.8 * k); };
    pine(-10.5, PD / 2 + 3.4, 1.1); pine(15.5, PD / 2 + 3.6, 0.95); pine(-PW / 2 - 2.6, -2, 1.2); pine(PW / 2 + 2.6, 3, 1.1);
    { const gm = new THREE.MeshStandardMaterial({ map: rep(canvasTex(128, 128, c => { c.fillStyle = '#e9e2d0'; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#cfc6b0'; c.lineWidth = 3; for (let y = 4; y < 128; y += 10) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= 128; x += 8) c.lineTo(x, y + Math.sin(x / 20) * 1.5); c.stroke(); } }), 3, 2), roughness: 0.95 });
      for (const s of [-1, 1]) { const gz = new THREE.Mesh(new THREE.PlaneGeometry(9, 4).rotateX(-Math.PI / 2), gm); gz.position.set(s * -12.5, base + 0.02, PD / 2 + 3.4); gz.receiveShadow = true; dy.add(gz);
        for (const [rx, rz, rs] of [[-1.5, 0.3, 0.9], [1.8, -0.6, 0.6], [0.4, 1, 0.45]]) { const rk = new THREE.Mesh(new THREE.DodecahedronGeometry(rs, 0), M('#7d776c', { flatShading: true })); rk.scale.y = 0.6; rk.position.set(s * -12.5 + rx, base + rs * 0.3, PD / 2 + 3.4 + rz); dy.add(rk); } } }
    merge(dy, ds);
    A.solid(DJ.x, DJ.z, w + 3.8, d + 3.8);
    A.addDoor(DJ.x, DJ.z, 0, d / 2 + 1.9, 'arene5', { none: true, labelY: 6.1, labelDist: -1.7 });
    // rayons de lumière dorée entre les arbres, poussières qui scintillent
    const sm = new THREE.MeshBasicMaterial({ map: shaftTex(), transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }); sm.userData.noToon = true;
    for (const [x, z, a] of [[-20, 8, 0.5], [18, 10, -0.4], [-14, 22, 0.3], [22, 20, -0.6]]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(4, 18), sm); p.position.set(x, 8, z); p.rotation.set(0, a, 0.35); dy.add(p); }
    for (let i = 0; i < 22; i++) { const m = glow(dy, (Math.random() - 0.5) * 50, 1 + Math.random() * 6, (Math.random() - 0.5) * 30 + 10, '#fff3b0', 0.35); GS.fx.push((dt, t) => { m.position.y = 1 + ((t * 0.3 + i * 0.37) % 1) * 6; m.material.opacity = 0.4 + Math.sin(t * 3 + i) * 0.4; }); }
  }
  // pétales de cerisier qui tombent autour du sanctuaire
  for (let i = 0; i < 46; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: petalTex(), transparent: true, depthWrite: false })); s.scale.setScalar(0.45); s.userData.noToon = true; group.add(s); GS.petals.push({ s, x: 166 + Math.random() * 80, z: -184 + Math.random() * 72, y: Math.random() * 9, sp: 0.6 + Math.random() * 0.5, ph: Math.random() * 6 }); }
  merge(g, st);
  // l'Express, garé à la halte quand la ligne est rétablie
  GS.lTrain = makeTrain(3); GS.lTrain.position.set(A.RX + 214, Yl + 0.55, A.RZ + LH.track); group.add(GS.lTrain);
  GS.lacDoors.push(...GS.lTrain.userData.doors.filter(d => d.s < 0).map(d => ({ d, tr: GS.lTrain })));
}

/* =====================================================================
   LE VOYAGE : une scène à part (un paysage qui défile autour du train)
   ===================================================================== */
const STG = { x: 5200, y: 420, z: 600 };   // décalage par rapport à la région (loin de tout, au-dessus de la mer)
function buildStage() {
  if (GS.stage) return GS.stage;
  const root = new THREE.Group(); root.position.set(A.RX + STG.x, STG.y, A.RZ + STG.z); root.visible = false; scene.add(root);
  const S2 = { root, movers: [], tex: [] };
  const gt = grassStageTex().clone(); gt.needsUpdate = true; gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(300, 300);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: gt, roughness: 1 })); ground.receiveShadow = true; root.add(ground); S2.tex.push([gt, 10]);
  const skirt = new THREE.Mesh(new THREE.CylinderGeometry(1500, 1500, 500, 48, 1, true), M('#5a8a4a', { side: THREE.BackSide })); skirt.position.y = -250; root.add(skirt);
  const bt = ballastTex().clone(); bt.needsUpdate = true; bt.wrapS = bt.wrapT = THREE.RepeatWrapping; bt.repeat.set(3000 / 2.4, 1);
  const bal = new THREE.Mesh(new THREE.BoxGeometry(3000, 0.5, 4.4), [M('#8b857a'), M('#8b857a'), new THREE.MeshStandardMaterial({ map: bt, roughness: 1 }), M('#8b857a'), M('#8b857a'), M('#8b857a')]); bal.position.y = 0.05; bal.receiveShadow = true; root.add(bal); S2.tex.push([bt, 2.4]);
  const T = trainMats(); for (const s of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(3000, 0.2, 0.16), T.rail); r.position.set(0, 0.45, s * 0.78); root.add(r); }
  // un deuxième chemin (route de campagne) qui longe la voie
  const rd = new THREE.Mesh(new THREE.PlaneGeometry(3000, 5).rotateX(-Math.PI / 2), M('#cbb58a')); rd.position.set(0, 0.03, 22); root.add(rd);
  // catenaires : poteaux (ils défilent) et câble (fixe)
  const mast = new THREE.Group(); { const st = new THREE.Group(); bx(st, 0.3, 7, 0.3, T.dark, 0, 3.5, -3.4); bx(st, 0.18, 0.18, 4, T.dark, 0, 6.6, -1.6); const m = mergeByMat(st); mast.add(m); }
  for (let i = 0; i < 40; i++) { const o = mast.clone(); o.position.x = -600 + i * 30; root.add(o); S2.movers.push({ o, span: 1200, k: 1 }); }
  { const w = new THREE.Mesh(new THREE.BoxGeometry(3000, 0.05, 0.05), T.dark); w.position.set(0, 6.4, 0); root.add(w); }
  // arbres, buissons, fleurs, rochers qui défilent (plus ils sont loin, plus ils défilent lentement… comme dans la réalité, ils défilent tous à la même vitesse, c'est la perspective qui fait le travail)
  const R = mulberry32(99);
  const addN = (type, x, z, sc, span) => { const q = pickNature(type, R); if (!q) return; const o = new THREE.Group(); for (const p of q.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = true; o.add(m); } o.scale.setScalar(sc * q.k); o.position.set(x, 0, z); o.rotation.y = R() * TAU; root.add(o); S2.movers.push({ o, span, k: 1 }); };
  for (let i = 0; i < 70; i++) { const side = R() < 0.5 ? -1 : 1, z = side * (12 + R() * 80); if (Math.abs(z - 22) < 4) continue; addN(R() < 0.75 ? 'broad' : 'pine', -700 + R() * 1400, z, 0.9 + R() * 0.7, 1400); }
  for (let i = 0; i < 60; i++) { const side = R() < 0.5 ? -1 : 1, z = side * (6 + R() * 40); if (Math.abs(z - 22) < 4) continue; addN(R() < 0.6 ? 'bloom' : 'bush', -500 + R() * 1000, z, 0.9 + R() * 0.6, 1000); }
  // collines lointaines (fixes : on ne voit pas qu'elles ne bougent pas)
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, r = 700 + R() * 500, h = 80 + R() * 220, m = new THREE.Mesh(new THREE.ConeGeometry(160 + R() * 160, h, 7), M(i % 3 ? '#6a9a5a' : '#7aa8c0', { flatShading: true })); m.position.set(Math.cos(a) * r, h / 2 - 10, Math.sin(a) * r); root.add(m); }
  // le train, des Ponyta qui galopent, des oiseaux
  S2.train = makeTrain(3); S2.train.position.y = 0.55; root.add(S2.train);
  S2.pony = [77, 78, 77].map((dex, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 })); s.userData.noToon = true; const k = dex === 78 ? 2.6 : 1.9; s.scale.set(k, k, 1); s.userData.k = k; root.add(s); return s; });
  S2.birds = [16, 17, 396, 16, 21].map(dex => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 })); s.userData.noToon = true; s.scale.setScalar(1.4); root.add(s); return s; });
  S2.sparks = []; for (let i = 0; i < 30; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffcf60', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.userData.noToon = true; s.visible = false; root.add(s); S2.sparks.push({ s, v: new THREE.Vector3(), life: 0 }); }
  // le piège de la Team Flichte posé sur la voie (un « Phasen-Klemme » qui clignote en violet)
  { const c = new THREE.Group(), pm = new THREE.MeshStandardMaterial({ color: '#5a2390', emissive: '#7a28c0', emissiveIntensity: 0.35, roughness: 0.4, metalness: 0.5 }), lime = new THREE.MeshStandardMaterial({ color: '#b6ff3a', emissive: '#7aff1a', emissiveIntensity: 1.2 });
    bx(c, 1.4, 0.22, 2.4, T.dark, 0, 0.62, 0); for (const s of [-1, 1]) { bx(c, 0.9, 0.7, 0.9, pm, 0, 1.08, s * 0.78); bx(c, 0.92, 0.1, 0.92, lime, 0, 1.2, s * 0.78); bx(c, 0.95, 0.06, 0.95, T.black, 0, 1.46, s * 0.78); }
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 8, 24), lime); ring.position.set(0, 1.2, 0); ring.rotation.y = Math.PI / 2; c.add(ring);
    cyl(c, 0.04, 0.04, 1.2, T.grey, 0.3, 1.9, 0.78, 6); const tip = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), lime); tip.position.set(0.3, 2.55, 0.78); c.add(tip);
    c.userData.glow = glow(c, 0, 1.4, 0, '#b04aff', 3.2); c.userData.ring = ring; c.visible = false; root.add(c); S2.clamp = c;
    S2.flash = glow(root, 0, 1.5, 0, '#c070ff', 1); S2.flash.visible = false; }
  S2.dust = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#a8916c', transparent: true, depthWrite: false, opacity: 0 })); s.userData.noToon = true; s.visible = false; root.add(s); S2.dust.push({ s, v: new THREE.Vector3(), life: 0, max: 1 }); }
  // des passagers : des Pokémon sur les sièges, et quelques voyageurs assis
  S2.pass = [];
  const seatAt = (car, k, side) => { const x = CAR / 2 - 3.6 - k * 1.95, dir = k % 2 ? 1 : -1; return { x, z: side * 1.25, dir, car }; };
  for (const [ci, k, side, dex, sc] of [[1, 1, 1, 35, 1.1], [1, 2, 1, 54, 1.2], [2, 0, -1, 39, 1.0], [2, 3, 1, 52, 1.0], [3, 1, 1, 25, 0.9]]) {
    const car = S2.train.userData.veh[ci]; if (!car) continue; const q = seatAt(car, k, side);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 })); s.userData.noToon = true; s.scale.setScalar(sc); s.position.set(q.x, 1.62 + sc / 2, q.z); car.add(s); S2.pass.push({ s, y: s.position.y, ph: S2.pass.length * 1.7 });
  }
  for (const [ci, k, side, look] of [[1, 0, 1, LOOK.voyageuse], [1, 3, -1, LOOK.voyageur], [2, 1, 1, LOOK.gamin], [2, 2, -1, { model: 'dress', colors: {} }]]) {
    const car = S2.train.userData.veh[ci]; if (!car) continue; const q = seatAt(car, k, side);
    makeChar(look).then(ch => { ch.setBase('sit'); ch.update(1); car.add(ch.group); ch.group.rotation.y = -q.dir * Math.PI / 2; seatLocal(ch, q.x, q.z, q.dir, ch.group.position); }).catch(() => {});
  }
  GS.stage = S2; return S2;
}
const STATIONS = {
  mijot: { name: 'Castelmijot', land: () => [CX - 12, S.q2a + 2.4], yaw: Math.PI / 2 },
  friche: { name: 'la Friche de Rouillac', land: () => [-226, FR.track + 4.3], yaw: Math.PI },
  lac: { name: 'Lacsérène', land: () => [191.6, LH.z1 - 6], yaw: Math.PI },   // entre deux colonnes de l'abri, loin du train (place pour la caméra)
};
/** le voyage en train (ou en draisine). opts.derail : l'accident près de la Friche de Rouillac */
export async function rideTrain(from, to, opts = {}) {
  const X = A.X(), p = A.P(), f = A.F(), ADV = A.ADV;
  if (inBattle()) return;
  ADV.lock = true;
  try {
    Sound.sfx && Sound.sfx('latch', 0.7);
    if (from === 'mijot' && !opts.draisine) { X.toast('🎙️ « Attention au départ : le train express en direction de Lacsérène va quitter le quai n°2. Veuillez vérifier vos billets et vos équipes Pokémon. »', 5200); chime(); await wait(1600); }
    await A.fade(true); await wait(220);
    if (!opts.draisine) await stationScene(from, 'dep');
    const S2 = buildStage(); S2.root.visible = true; S2.root.updateMatrixWorld(true); resetPose(S2.train); S2.train.visible = !opts.draisine;
    let drai = null; if (opts.draisine) { drai = makeDraisine(); drai.position.y = 0.55; S2.root.add(drai); }
    const tr = p.trainer; tr.setBase && tr.setBase(opts.draisine ? 'idle' : 'sit');
    const DUR = opts.derail ? 21000 : opts.draisine ? 12000 : 21000, V = opts.draisine ? 14 : 36, KH = 0.6, KC = 0.24, TL = trainMats().light;
    let slow = 1, hit = false;
    ADV.rideZone = opts.draisine ? 'Draisine de secours' : 'Express Lumibrise'; ADV.music = opts.derail ? 'aventure2' : 'aventure1';
    const said = new Set(), voice = (k, at, txt) => { if (k > at && !said.has(at)) { said.add(at); X.toast(txt, 3800); } };
    const seat = new THREE.Vector3(), eye = new THREE.Vector3(), look = new THREE.Vector3(), R0 = S2.root.position;
    let crash = 0, shake = 0, braked = false, boom = false;
    if (S2.clamp) S2.clamp.visible = false; S2.dust.forEach(q => { q.life = 0; q.s.visible = false; });
    const puff = (x, y, z, vx, vy, vz, life, col) => { const q = S2.dust.find(d => d.life <= 0); if (!q) return; q.life = q.max = life; q.s.position.set(x, y, z); q.v.set(vx, vy, vz); q.s.material.color.set(col); q.s.visible = true; };
    const frame = (t, dt) => {
      const k = Math.min(1, t * 1000 / DUR);
      // vitesse : départ en douceur, freinage à l'arrivée (ou freinage d'urgence)
      let v = V * Math.min(1, t / 3.5) * (opts.derail ? 1 : 1 - smooth(0.85, 1, k));
      if (opts.derail && k > KH) { crash = clamp((k - KH) / KC, 0, 1); v = V * (1 - crash) ** 1.4; shake = crash < 1 ? 0.6 * Math.sin(crash * Math.PI) + 0.1 : 0; }
      slow = opts.derail && crash > 0.28 && crash < 0.72 ? 0.42 : 1;   // ralenti au moment où la loco quitte les rails
      for (const [tx, per] of S2.tex) tx.offset.x += v * dt / per;
      for (const m of S2.movers) { m.o.position.x -= v * dt; if (m.o.position.x < -m.span / 2) m.o.position.x += m.span; }
      for (const w of S2.train.userData.wheels) w.rotation.z -= v * dt / 0.45;
      if (drai) { drai.userData.wheels.forEach(w => { w.rotation.z -= v * dt / 0.4; }); drai.userData.lever.rotation.x = Math.sin(t * 5) * 0.4; }
      // le train oscille un peu sur les rails ; en cas d'accident, il sort des rails
      if (opts.derail) {
        // le piège violet sur la voie, qui se rapproche… puis l'impact
        const ahead = (KH - k) * DUR / 1000 * V;
        if (S2.clamp) { S2.clamp.visible = k > 0.44 && !hit; S2.clamp.position.x = 7.6 + Math.max(0, ahead); S2.clamp.userData.ring.rotation.x = t * 6; S2.clamp.userData.glow.scale.setScalar(2.6 + Math.sin(t * 14) * 0.8); }
        if (k >= KH && !hit) { hit = true; S2.flash.visible = true; S2.flash.position.set(8, 1.5, 0); Sound.sfx2 && Sound.sfx2('magic', 0.9); Sound.sfx2 && Sound.sfx2('metal', 0.9); for (let i = 0; i < 10; i++) puff(8, 0.8, (Math.random() - 0.5) * 2, 4 + Math.random() * 4, 2 + Math.random() * 3, (Math.random() - 0.5) * 6, 0.9, '#b070ff'); }
        if (S2.flash.visible) { const fk = clamp((k - KH) / 0.03, 0, 1); S2.flash.scale.setScalar(2 + fk * 16); S2.flash.material.opacity = 1 - fk; if (fk >= 1) S2.flash.visible = false; }
        // les lumières de la voiture clignotent, puis s'éteignent (panne)
        if (crash > 0) TL.emissiveIntensity = crash < 0.4 ? (Math.random() < 0.45 ? 0.08 : 1.5) : 0.12;
        // poussière et terre soulevées par la loco, puis fumée
        const lo = S2.train.userData.veh[0];
        if (crash > 0.12 && crash < 0.95) for (let i = 0; i < 3; i++) puff(lo.position.x + 4 - Math.random() * 12, 0.4, lo.position.z + (Math.random() - 0.5) * 4, -2 + Math.random() * 3, 1.2 + Math.random() * 2.2, (Math.random() - 0.3) * 3, 1.6 + Math.random() * 1.2, '#a8916c');
        if (crash >= 1 && Math.random() < 0.25) puff(lo.position.x + 2, 4.6, lo.position.z, -0.4, 1.6, 0.2, 3, '#5d5a57');
        if (crash > 0) derailAnim(S2.train, crash);
        else S2.train.userData.veh.forEach((vh, i) => { vh.position.y = Math.sin(t * 9 + i) * 0.03 * Math.min(1, v / 10); vh.rotation.x = Math.sin(t * 2.3 + i * 0.7) * 0.012; });
        for (const q of S2.pass) q.s.position.y = q.y + (crash > 0 && crash < 0.6 ? Math.abs(Math.sin(t * 13 + q.ph)) * 0.45 : 0);
      } else S2.train.userData.veh.forEach((vh, i) => { vh.position.y = Math.sin(t * 9 + i) * 0.03 * Math.min(1, v / 10); vh.rotation.x = Math.sin(t * 2.3 + i * 0.7) * 0.012; });
      // le dresseur : assis à la fenêtre dans la première voiture (debout sur la draisine)
      const car = S2.train.userData.veh[1];
      if (drai) { seat.set(R0.x - 0.4, R0.y + 1.75, R0.z + 0.2); p.tpos.copy(seat); p.tvy = 0; p.tGround = true; p.tyaw = Math.PI / 2; tr.group.position.copy(seat); tr.group.rotation.set(0, p.tyaw, 0); }
      else seat.copy(seatPlayer(car, -1, opts.derail && crash > 0 && crash < 0.6 ? Math.abs(Math.sin(t * 13 + 0.6)) * 0.3 : 0));
      // Ponyta qui galopent à côté du train
      const pOn = !opts.draisine && k > 0.25 && k < 0.62;
      S2.pony.forEach((s, i) => { s.visible = pOn; if (!pOn) return; const gal = t * 11 + i * 2.1; s.position.set(-16 - i * 7 + Math.sin(t * 0.7 + i) * 4, s.userData.k / 2 + Math.abs(Math.sin(gal)) * 0.6, -7.5 - i * 2.4); s.scale.set(s.userData.k * (1 + Math.sin(gal) * 0.05), s.userData.k * (1 - Math.sin(gal) * 0.05), 1); });
      S2.birds.forEach((s, i) => { const ph = t * 1.3 + i; s.visible = k > 0.08 && k < 0.5; s.position.set(-30 + i * 6 + Math.sin(ph) * 3, 9 + Math.sin(ph * 1.7) * 1.5 + i % 2 * 2, 10 + i * 1.5); s.scale.set(1.4, 1.4 * (0.7 + Math.abs(Math.sin(t * 9 + i)) * 0.5), 1); });
      // étincelles sous les roues pendant le freinage d'urgence
      if (opts.derail && crash > 0 && crash < 1) for (const sp of S2.sparks) { if (sp.life <= 0 && Math.random() < 0.4) { sp.life = 0.4 + Math.random() * 0.4; sp.s.position.set(-4 - Math.random() * 30, 0.5, (Math.random() < 0.5 ? -1 : 1) * 0.9); sp.v.set(-6 - Math.random() * 6, 2 + Math.random() * 4, (Math.random() - 0.5) * 6); } }
      for (const q of S2.dust) { if (q.life <= 0) continue; q.life -= dt; const a = 1 - q.life / q.max; q.v.multiplyScalar(1 - dt * 0.8); q.s.position.addScaledVector(q.v, dt); q.s.scale.setScalar(1.2 + a * 6); q.s.material.opacity = Math.sin(Math.min(1, a) * Math.PI) * 0.75; if (q.life <= 0) q.s.visible = false; }
      for (const sp of S2.sparks) { if (sp.life > 0) { sp.life -= dt; sp.s.visible = true; sp.v.y -= 14 * dt; sp.s.position.addScaledVector(sp.v, dt); sp.s.scale.setScalar(0.25 + sp.life * 0.4); } else sp.s.visible = false; }
      if (opts.derail && crash > 0 && !braked) { braked = true; Sound.noise && Sound.noise(3200, 2, 2.6, 0.12); Sound.tone && Sound.ctx && Sound.tone(1900, Sound.now(), 2.4, 'sawtooth', 0.025, 1300); Sound.sfx2 && Sound.sfx2('metal', 0.8); X.toast('🚨 Freinage d\'urgence ! Accrochez-vous !', 2600); }
      if (opts.derail && crash > 0.7 && !boom) { boom = true; Sound.sfx2 && Sound.sfx2('hitBig', 0.9); Sound.sfx2 && Sound.sfx2('metal', 0.9); }
      // plans de caméra
      const lead = new THREE.Vector3(R0.x, R0.y, R0.z);
      if (drai) { if (k < 0.5) { eye.set(lead.x - 9, lead.y + 3.2, lead.z - 6); look.set(lead.x + 2, lead.y + 1.5, lead.z); } else { eye.set(lead.x + 12, lead.y + 2.4, lead.z + 5); look.set(lead.x, lead.y + 1.6, lead.z); } }
      else if (opts.derail && k > 0.47 && k < KH) { const cx = S2.clamp.position.x; eye.set(lead.x + cx + 7, lead.y + 1.0, lead.z - 2.8); look.set(lead.x + cx - 8, lead.y + 1.7, lead.z + 0.4); }   // au ras des rails : le piège, et le train qui arrive
      else if (opts.derail && crash > 0 && crash < 0.2) { car.updateMatrixWorld(true); eye.set(1.75, 2.8, 0.35).applyMatrix4(car.matrixWorld); look.set(-0.5, 2.15, -1.2).applyMatrix4(car.matrixWorld); }   // dans la voiture : secousses, lumières qui clignotent
      else if (opts.derail && crash > 0 && crash < 1) { const lo = S2.train.userData.veh[0].position; eye.set(lead.x + lo.x + 15, lead.y + 3.6, lead.z - 14); look.set(lead.x + lo.x - 6, lead.y + 2, lead.z + lo.z * 0.5); }
      else if (opts.derail && crash >= 1) { const lo = S2.train.userData.veh[0].position, a = -0.9 + (k - KH - KC) / (1 - KH - KC) * 1.3; eye.set(lead.x + lo.x - 4 + Math.cos(a) * 24, lead.y + 8, lead.z + lo.z + Math.sin(a) * 24); look.set(lead.x + lo.x - 6, lead.y + 1.6, lead.z + lo.z * 0.5); }   // l'épave, en tournant lentement autour
      else if (k < 0.12) { eye.set(lead.x - 66, lead.y + 2.6, lead.z - 8.5); look.set(lead.x - 10, lead.y + 2.6, lead.z); }
      else if (k < 0.34) { eye.set(lead.x - 22 + (k - 0.12) * 30, lead.y + 4.2, lead.z - 15); look.set(lead.x - 22, lead.y + 2.4, lead.z); }
      else if (k < 0.44) { car.updateMatrixWorld(true); eye.set(1.75, 2.8, 0.35).applyMatrix4(car.matrixWorld); look.set(-0.5, 2.2, -1.2).applyMatrix4(car.matrixWorld); }   // face au dresseur, assis à la fenêtre
      else if (k < 0.55 && !(opts.derail && k > 0.47)) { car.updateMatrixWorld(true); eye.set(5.2, 3.05, -0.35).applyMatrix4(car.matrixWorld); look.set(-4, 2.3, 0.45).applyMatrix4(car.matrixWorld); }
      else if (k < 0.78) { eye.set(lead.x + 50, lead.y + 24, lead.z - 34); look.set(lead.x - 18, lead.y, lead.z); }
      else { eye.set(lead.x + 18, lead.y + 2.8, lead.z - 9); look.set(lead.x - 6, lead.y + 2.2, lead.z); }
      if (shake) { eye.x += (Math.random() - 0.5) * shake; eye.y += (Math.random() - 0.5) * shake; }
      ADV.cine.pos.copy(eye); ADV.cine.look.copy(look); ADV.cine.snap = true;
      // annonces
      if (opts.draisine) { voice(k, 0.05, '🚃 « Accroche-toi bien, ça secoue ! Et pousse le levier avec moi : un, deux… »'); voice(k, 0.6, '🚃 « On y est presque ! »'); }
      else {
        voice(k, 0.04, `🎙️ « Bienvenue à bord de l'Express Lumibrise. Prochain arrêt : ${STATIONS[to].name}. »`);
        voice(k, 0.27, '🎙️ « Sur votre droite, un troupeau de Ponyta sauvages fait la course avec nous. Merci de ne pas les encourager. »');
        if (!opts.derail) voice(k, 0.8, `🎙️ « Nous arrivons à ${STATIONS[to].name}. Pensez à reprendre vos bagages… et vos Poké Balls. »`);
        else { voice(k, 0.4, '🎙️ « Mesdames et messieurs, nous traversons la Friche de Rouillac. Nous… — hein ? Quel est ce bruit ? »'); voice(k, 0.5, '⚠️ Un engin violet clignote sur la voie, droit devant !'); }
      }
      return k;
    };
    ADV.cine = { snap: true, pos: new THREE.Vector3(), look: new THREE.Vector3() };
    let rt = 0, run = false, done = null;
    ADV.ride = dt => { const d = Math.min(dt, 0.05) * slow; if (run) rt += d; const k = frame(rt, run ? d : 0); if (run && k >= 1 && done) { run = false; done(); } };
    ADV.ride(0); X.snapCam && X.snapCam();
    await wait(150); await A.fade(false);
    await new Promise(res => { done = res; run = true; });
    if (opts.derail) { await A.fade(true); Sound.sfx2 && Sound.sfx2('hitBig', 1); await wait(900); } else { Sound.sfx && Sound.sfx('latch', 0.7); await A.fade(true); await wait(200); }
    ADV.ride = null; ADV.cine = null; ADV.rideZone = null; ADV.music = null; S2.root.visible = false; if (drai) S2.root.remove(drai); resetPose(S2.train);
    if (opts.derail) { f.derail = true; gareSync(f); }
    const st = STATIONS[to], [lx, lz] = st.land();
    if (!opts.derail && !opts.draisine) await stationScene(to, 'arr');
    standUp(st.yaw);
    A.setRoom(p, null); p.tpos.copy(A.L(lx, lz)); p.tvy = 0; p.tGround = true; p.tyaw = st.yaw; p.camYaw = st.yaw + Math.PI; p.camPitch = 0.32; p.camDist = 11; X.snapCam && X.snapCam();
    await wait(200); await A.fade(false); A.closeDialog();
    if (opts.derail) await afterDerail();
    else { Sound.jingle && Sound.jingle('item', 0.5); X.toast(`🚉 Bienvenue à ${st.name} !`, 3000); }
    X.saveGame();
  } finally { if (ADV.ride) standUp(p.tyaw); A.closeDialog(); ADV.lock = false; ADV.ride = null; ADV.cine = null; ADV.rideZone = null; ADV.music = null; if (GS.stage) GS.stage.root.visible = false; trainMats().light.emissiveIntensity = 1.2; }
}
function chime() { if (!Sound.ctx) return; Sound.melody([[659, 0, 0.32], [523, 0.34, 0.32], [784, 0.68, 0.5]], 'sine', 0.06); }
async function afterDerail() {
  const g = A.ADV.byId.gerald;
  await A.say(null, '(Le train s\'est immobilisé dans un fracas de métal… La locomotive est sortie des rails, juste à côté d\'un vieil entrepôt de trois étages.)');
  if (g) { A.face(g); g.char.play && g.char.play('talk'); }
  await A.say('Mécanicien Gérald', 'Tout le monde va bien ? Ouf… Personne n\'est blessé. Mais regarde-moi ça : le {b}module de propulsion{/b} est en miettes !');
  await A.say('Mécanicien Gérald', 'Sans une {b}Pièce de Réparation{/b}, ce train n\'ira nulle part. Et bizarrement, toutes les pièces de rechange de la ligne ont disparu la semaine dernière…');
  await A.say('Mécanicien Gérald', 'J\'ai vu des types en violet entrer dans l\'{b}entrepôt n° 7{/b}, là-bas, avec des caisses entières de matériel. Tu crois que… ?');
  A.closeDialog(); A.X().toast('🏭 Nouvel objectif : fouiller l\'entrepôt n° 7 de la Team Flichte', 3600);
}

/* =====================================================================
   LES SCÈNES DE L'HISTOIRE
   ===================================================================== */
/** le Sous-Chef est battu : les champs s'éteignent, les trois Pokémon s'en vont, la pièce brille */
async function sousChefDown(n) {
  const f = A.F(), room = ROOMS.entrepot2, ADV = A.ADV, p = A.P(); f.sousChef = true;
  const flee = [n, ADV.byId.karl].filter(m => m && m.char.group.visible);
  await Promise.race([Promise.all(flee.map(m => A.walkW(m, room.x + 19, room.z + room.d / 2 - 12, 11))), wait(2600)]);
  for (const m of flee) { m.char.group.visible = false; m.walk = null; }
  ADV.cine = { snap: false, pos: room.toWorld(0, 6).clone().add(V3(0, 6.5, 0)), look: room.toWorld(0, -16).clone().add(V3(0, 3.5, 0)) };
  await wait(500);
  room.powerOff = true; Sound.sfx && Sound.sfx('toggle', 0.8); Sound.tone && Sound.ctx && Sound.tone(220, Sound.now(), 1.4, 'sawtooth', 0.05, 40);
  for (const c of room.cages) { c.on = false; await wait(260); Sound.sfx2 && Sound.sfx2('metal', 0.4); }
  await A.say(null, '(Les champs de confinement se désactivent. Les trois Pokémon se redressent.)');
  const [mel, sui, syl] = room.cages; room.cages.forEach(c => { c.free = true; c.field.visible = false; c.rings.forEach(r => { r.visible = false; }); });
  const tw = (dur, fn) => new Promise(res => { let t = 0; GS.anims.push(dt => { t += dt; const k = Math.min(1, t / dur); fn(k, t); if (k >= 1) { res(); return true; } return false; }); });
  // Meloetta : une note limpide, puis elle s'envole vers l'Est
  ADV.cine.look.copy(room.toWorld(mel.x, mel.z).clone().add(V3(0, 3, 0)));
  Sound.melody && Sound.melody([[784, 0, 0.3], [988, 0.3, 0.3], [1175, 0.6, 0.4], [1568, 1.0, 0.8]], 'sine', 0.07);
  const notes = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: noteTex(), transparent: true, depthWrite: false })); s.userData.noToon = true; s.scale.setScalar(0.8); room.group.add(s); notes.push(s); }
  const pM = A.say(null, '(Meloetta fait vibrer l\'air d\'une note limpide puis s\'envole vers l\'Est.)');
  await tw(2.6, (k, t) => { mel.sp.position.set(mel.x + smooth(0.3, 1, k) * 26, mel.home.y + smooth(0, 0.6, k) * 5 + Math.sin(t * 6) * 0.2, mel.z + smooth(0.3, 1, k) * 6); mel.sp.material.opacity = 1 - smooth(0.75, 1, k); notes.forEach((s, i) => { const a = t * 2 + i; s.position.set(mel.sp.position.x + Math.cos(a) * 1.6, mel.sp.position.y + Math.sin(a * 1.3) * 1.2, mel.sp.position.z + Math.sin(a) * 1.6); s.material.opacity = 1 - smooth(0.6, 1, k); }); });
  mel.sp.visible = false; notes.forEach(s => room.group.remove(s)); await pM;
  // Suicune : un cri clair et un bond vers le Nord, à toute vitesse
  ADV.cine.look.copy(room.toWorld(sui.x, sui.z).clone().add(V3(0, 3, 0)));
  Sound.cry && Sound.cry(true);
  const trail = []; for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#9ff0ff', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.userData.noToon = true; room.group.add(s); trail.push(s); }
  const pS = A.say(null, '(Suicune pousse un cri clair et s\'élance vers le Nord à toute vitesse.)');
  const hist = [];
  await tw(1.6, (k) => { const e = k * k; sui.sp.position.set(sui.x, sui.home.y + Math.sin(k * Math.PI) * 5, sui.z - e * 22); hist.unshift(sui.sp.position.clone()); hist.length = Math.min(hist.length, 20); trail.forEach((s, i) => { const h = hist[Math.min(hist.length - 1, i * 2)]; s.position.copy(h); s.scale.setScalar(2.4 * (1 - i / 11)); s.material.opacity = (1 - i / 10) * (1 - smooth(0.8, 1, k)); }); sui.sp.material.opacity = 1 - smooth(0.7, 1, k); });
  sui.sp.visible = false; trail.forEach(s => room.group.remove(s)); await pS;
  // Sylveroy : un dernier regard grave, puis il s'en va tranquillement
  ADV.cine.look.copy(room.toWorld(syl.x, syl.z).clone().add(V3(0, 2.6, 0)));
  const pY = A.say(null, '(Sylveroy jette un dernier regard grave et s\'éloigne dans une autre direction.)');
  await tw(1.2, (k) => { syl.sp.scale.x = syl.size * (1 - 2 * smooth(0, 1, k)); });   // il se retourne vers le dresseur
  await tw(3.2, (k) => { syl.sp.scale.x = -syl.size; syl.sp.position.set(syl.x + k * 7, syl.home.y + Math.abs(Math.sin(k * 18)) * 0.15, syl.z + k * 9); syl.sp.material.opacity = 1 - smooth(0.6, 1, k); });
  syl.sp.visible = false; await pY;
  ADV.cine.pos.copy(room.toWorld(0, 4).clone().add(V3(0, 4.5, 0))); ADV.cine.look.copy(room.toWorld(0, -12).clone().add(V3(0, 4, 0)));
  await A.say(null, 'Meloetta, Suicune et Sylveroy sont libres et partent chacun de leur côté... Vous sentez que vos chemins se croiseront à nouveau — et qu\'il faudra les affronter plus tard !');
  // la pièce brille près du poste du Sous-Chef
  room.piece.visible = true; Sound.sfx2 && Sound.sfx2('magic', 0.6);
  ADV.cine.pos.copy(room.toWorld(6, 1).clone().add(V3(0, 4, 0))); ADV.cine.look.copy(room.toWorld(12.6, -5.4).clone().add(V3(0, 0.6, 0)));
  await A.say(null, '(Près du poste du Sous-Chef, un objet métallique brille.)');
  ADV.cine = null; A.closeDialog(); A.X().snapCam && A.X().snapCam();
  pieceSign(); A.X().saveGame();
}
function pieceSign() {
  const ADV = A.ADV, room = ROOMS.entrepot2; if (!room || !room.pieceAt || ADV.signs.some(s => s.piece)) return;
  ADV.signs.push({ piece: true, x: room.pieceAt.x, z: room.pieceAt.z, prompt: 'Examiner l\'objet brillant', act: async () => {
    const f = A.F(); if (f.piece) return; f.piece = true; room.piece.visible = false;
    Sound.jingle && Sound.jingle('item', 0.7);
    await A.say(null, 'Vous avez trouvé la {b}Pièce de Réparation du Train{/b} ! Avec ça, le train va pouvoir être remis en état pour rejoindre la 5e arène.');
    const i = ADV.signs.findIndex(s => s.piece); if (i >= 0) ADV.signs.splice(i, 1);
    A.X().toast('🔧 Rapporte la pièce au mécanicien Gérald, à la Friche de Rouillac', 3600); A.X().saveGame();
  } });
}
/** Gérald répare le train avec la pièce */
async function repairTrain(n) {
  const f = A.F(), X = A.X();
  await A.talk(n, ['C\'est… c\'est la {b}Pièce de Réparation{/b} ! Tu l\'as trouvée dans l\'entrepôt ?! Et tu as fait fuir la Team Flichte, en plus ?', 'Donne-moi deux minutes. Un petit coup de clé à molette, un gros coup de marteau, et…']);
  A.closeDialog(); await A.fade(true);
  for (let i = 0; i < 4; i++) { Sound.sfx2 && Sound.sfx2(i % 2 ? 'metal' : 'hit', 0.7); await wait(380); }
  Sound.sfx && Sound.sfx('belt', 0.6); f.trainOk = true; gareSync(f); await wait(400); await A.fade(false);
  Sound.jingle && Sound.jingle('lot'); X.confetti && X.confetti();
  await A.talk(n, ['Et voilà le travail ! Le module de propulsion tourne comme une horloge. L\'{b}Express Lumibrise{/b} est de nouveau en service !', 'Monte quand tu veux : je t\'emmène à {b}Lacsérène{/b}, la ville de la 5e Arène. Ou à Castelmijot, si tu préfères.']);
  X.saveGame();
}
/** menu des destinations, depuis une gare */
async function travelMenu(n, here) {
  const opts = [], dest = [];
  for (const k of ['lac', 'friche', 'mijot']) if (k !== here) { dest.push(k); opts.push({ html: `🚆 <b>${STATIONS[k].name.replace(/^la /, '')}</b>` }); }
  opts.push('Non merci');
  const i = await A.ask(n.title ? `${n.title} ${n.name}` : n.name, 'L\'Express Lumibrise est à quai. Où veux-tu aller ?', opts);
  A.closeDialog(); if (i < dest.length) { A.ADV.lock = false; await rideTrain(here, dest[i]); }
}

/* ---------- personnages ---------- */
const LOOK = {
  agent: { model: 'casual', colors: { LightBrown: '#1d3f7a', White: '#ffffff', LightBlue: '#1d2a3a', Hair: '#3a2a1a', Red_Dark: '#d8302a' } },
  guichet: { model: 'woman1', colors: { White: '#1d3f7a', Orange: '#d8302a', Hair_Blond: '#5a3a22' } },
  menage: { model: 'worker', colors: { Worker_Vest: '#3ecf8e', Worker_Yellow: '#ffffff', Worker_Orange: '#2a75bb' } },
  voyageuse: { model: 'woman2', colors: {} }, voyageur: { model: 'man', colors: { Shirt: '#5c6b78', Hair: '#2a2a2a' } }, gamin: { model: 'casual', colors: { LightBrown: '#e8742a', LightBlue: '#3a8de0' }, scale: 0.78 },
  ines: { model: 'adventurer2', colors: { LightGreen: '#2a75bb', Green: '#1d3f7a' } },
  meca: { model: 'worker', colors: { Worker_Vest: '#2a3a5a', Worker_Yellow: '#e0a030', Worker_Orange: '#5a3a22' } },
  agathe: { model: 'woman3', colors: {} },
  flichte: { model: 'worker', colors: { Worker_Vest: '#6b2fa0', Worker_Yellow: '#b6ff3a', Worker_Orange: '#ff7a1a' } },
  flichteF: { model: 'woman1', colors: { White: '#6b2fa0', Orange: '#b6ff3a', Hair_Blond: '#f0d070' } },
  souschef: { model: 'adventurer', colors: { Green: '#3a1460', LightGreen: '#6b2fa0', Brown: '#b6ff3a', Brown2: '#1a0b2a', Gold: '#b6ff3a' }, scale: 1.08 },
  hortense: { model: 'woman1', colors: { White: '#2a75bb', Orange: '#ffd23a', Hair_Blond: '#c9c9c9' } },
  nils: { model: 'adventurer2', colors: { LightGreen: '#7aa84a', Green: '#4a6a2a' } },
  montagnarde: { model: 'adventurer', colors: { Green: '#7a5a32', LightGreen: '#c9a04a' } },
  insecte: { model: 'hoodie', colors: {} }, karate: { model: 'casual', colors: { LightBrown: '#ffffff', White: '#ffffff', LightBlue: '#ffffff', Hair: '#1a1a1a', Red_Dark: '#1a1a1a' } },
  kinku: { model: 'casual', colors: { LightBrown: '#ffffff', White: '#ffffff', LightBlue: '#1d1d22', Hair: '#1a1a1a', Red_Dark: '#ffd000' }, scale: 1.1 },
  disciple: { model: 'casual', colors: { LightBrown: '#f4f1e8', White: '#f4f1e8', LightBlue: '#2a2a33', Hair: '#3a2a1a', Red_Dark: '#c0392b' } },
};
const L5 = (dex, level, extra = {}) => ({ dex, level, ...extra });
export function gareNpcs(C) {
  const f = () => A.F(), who = n => n.title ? `${n.title} ${n.name}` : n.name;
  return [
    // ---------- gare de Castelmijot ----------
    { id: 'gareAgent', name: 'Firmin', title: 'Employé de la gare', look: LOOK.agent, at: [CX + 20, S.q2a + 3.2, -Math.PI / 2], reach: 5.5, talk: async n => {
      const F = f();
      if (!F.badge4) return A.talk(n, ['L\'Express pour Lacsérène est réservé aux dresseurs qui ont décroché le {b}Badge Cassoulet{/b}.', 'Va d\'abord affronter Merguez, à l\'Arène du village. Le train t\'attendra, promis !']);
      if (!F.derail) {
        await A.talk(n, ['Bravo pour ta victoire à la 4e arène ! Le train est prêt juste là. Une fois à bord, le voyage est censé être tranquille jusqu\'à la ville suivante. Bon courage pour la 5e arène !']);
        const i = await A.ask(who(n), 'On embarque ?', ['🚆 Monter à bord de l\'Express', 'Pas tout de suite']); A.closeDialog();
        if (i === 0) { A.ADV.lock = false; openDoorsNear(); await wait(700); await rideTrain('mijot', 'friche', { derail: true }); }
        return;
      }
      if (!F.trainOk) {
        await A.talk(n, ['L\'Express a déraillé à la Friche de Rouillac ?! Quelle histoire… Heureusement, tout le monde va bien.', 'En attendant les réparations, une {b}draisine de secours{/b} fait la navette jusqu\'à la Friche.']);
        const i = await A.ask(who(n), 'Tu veux y aller ?', ['🚃 Prendre la draisine', 'Non merci']); A.closeDialog();
        if (i === 0) { A.ADV.lock = false; await rideTrain('mijot', 'friche', { draisine: true }); }
        return;
      }
      await A.talk(n, ['L\'Express est réparé, grâce à toi ! Toute la ligne te remercie.']); await travelMenu(n, 'mijot');
    } },
    { id: 'guichet', name: 'Odile', title: 'Guichetière', look: LOOK.guichet, at: [CX - 30.6, 58.5, Math.PI / 2], reach: 6.5, talk: async n => {
      const F = f();
      if (!F.billet) { F.billet = true; await A.talk(n, ['Bonjour ! Un billet pour l\'Express ? Pour les dresseurs avec un badge, c\'est gratuit : la Ligue paie la note.', 'Tenez, voici votre billet. Le train part du {b}quai n° 2{/b} : passez les tourniquets, puis la traversée en bois au bout du quai 1.']); Sound.sfx && Sound.sfx('paper', 0.6); A.X().toast('🎫 Billet Express obtenu !', 2600); return; }
      return A.talk(n, F.derail && !F.trainOk ? ['Les trains pour Lacsérène sont suspendus… Un incident à Rouillac, paraît-il. Je n\'ai jamais vu ça en vingt ans !'] : ['Votre billet est toujours valable. Bon voyage, et vérifiez bien vos équipes Pokémon !']);
    } },
    { id: 'colette', name: 'Colette', title: 'Voyageuse', look: LOOK.voyageuse, at: [CX - 16, 67.4, 0.4], talk: n => A.chat(n, ['J\'ai trois valises, deux cartons à chapeaux et un Ronflex en Poké Ball. Le Ronflex, c\'est le plus lourd. Même en Poké Ball.', 'Je pars voir ma sœur à Lacsérène. Elle dit que l\'eau y est si claire qu\'on voit les Poissirène bâiller.']) },
    { id: 'bertrand', name: 'Bertrand', title: 'Homme d\'affaires', look: LOOK.voyageur, at: [CX + 14, 56.2, -2.6], talk: n => A.chat(n, ['Le 10 h 42 pour Lacsérène… J\'ai une réunion très importante. Sur la sieste des Lainergie. C\'est un marché porteur.', 'Vous savez que les tableaux des départs sont mis à jour par un Porygon ? Il ne se trompe jamais. Enfin, presque jamais.']) },
    { id: 'noe', name: 'Noé', title: 'Gamin', look: LOOK.gamin, at: [CX + 2, 67.2, 2.8], talk: n => A.chat(n, ['Quand je serai grand, je serai conducteur de train ! Ou Ponyta. Je n\'ai pas encore décidé.', 'Tu as vu l\'horloge ? Elle est accrochée au plafond par deux fils. Si elle tombe, je la récupère !']) },
    { id: 'ines', name: 'Inès', title: 'Dresseuse en partance', look: LOOK.ines, at: [CX - 8, (S.q2a + S.q2b) / 2, -Math.PI / 2], trainer: { team: [L5(203, 30), L5(234, 31)], prize: 1240,
      intro: ['Tu prends l\'Express, toi aussi ? Je pars m\'entraîner pour la 5e Arène, celle du {b}Maître Kinku{/b}.', 'Un petit combat pour patienter ? Le train ne partira pas sans nous… enfin, j\'espère !'],
      lose: ['Bien joué ! Garde cette énergie pour Kinku : il paraît que son Pohmarmotte frappe plus vite que l\'éclair.'], win: 'Le quai n° 2 est à moi !', after: 'Kinku entraîne ses disciples au bord de l\'eau. Combat et Électrik… pense aux types {b}Sol{/b} et {b}Psy{/b} !' } },
    // ---------- Friche de Rouillac ----------
    { id: 'gerald', name: 'Gérald', title: 'Mécanicien', look: LOOK.meca, at: [-210, FR.track + 7.6, 0.9], when: F => !!F.derail, talk: async n => {
      const F = f();
      if (!F.piece) return A.talk(n, ['Le module de propulsion a rendu l\'âme. Il me faut une {b}Pièce de Réparation{/b}, sinon ce train ne repartira jamais.', 'Les types en violet sont entrés dans l\'{b}entrepôt n° 7{/b} avec des caisses de pièces détachées. Je parie que la nôtre est là-dedans !']);
      if (!F.trainOk) { await repairTrain(n); return travelMenu(n, 'friche'); }
      await A.talk(n, ['La locomotive ronronne comme un Miaouss ! Prêt à repartir ?']); await travelMenu(n, 'friche');
    } },
    { id: 'agathe', name: 'Agathe', title: 'Contrôleuse', look: LOOK.agathe, at: [-240, FR.track + 4.6, 0], when: F => !!F.derail, talk: async n => {
      const F = f();
      await A.talk(n, F.trainOk ? ['Le train est réparé ! Mais je garde ma trousse de secours à portée de main, on ne sait jamais.'] : ['Pas de panique ! J\'ai une trousse de secours et une draisine de secours. Deux secours pour le prix d\'un.']);
      const i = await A.ask(who(n), 'Je peux t\'aider ?', ['💚 Soigner mon équipe', '🚃 Draisine pour Castelmijot', 'Rien, merci']); A.closeDialog();
      if (i === 0) { const p = A.P(); healAll(p); Sound.heal && Sound.heal(); A.X().updateHUD(true); await A.say(who(n), 'Et voilà ! Tes Pokémon sont en pleine forme. Le contrôle des billets, c\'est mon métier ; le contrôle des bobos, c\'est ma passion.'); }
      else if (i === 1) { A.ADV.lock = false; await rideTrain('friche', 'mijot', { draisine: true }); }
    } },
    { id: 'rosine5', name: 'Rosine', title: 'Passagère', look: { model: 'dress', colors: {} }, at: [-230, 126, 2.4], when: F => !!F.derail, talk: n => A.chat(n, ['Je voulais un voyage tranquille. J\'ai eu un voyage… mémorable.', 'Mon Mélofée a dormi pendant tout l\'accident. Je l\'envie.']) },
    { id: 'lucas', name: 'Lucas', title: 'Passager', look: { model: 'hoodie', colors: {} }, at: [-246, 124, 1.2], when: F => !!F.derail, talk: n => A.chat(n, ['J\'ai filmé tout le déraillement ! … Ah non, j\'avais le doigt devant l\'objectif.', 'Tu as vu ces gens en violet, près de l\'entrepôt ? Ils parlent bizarrement. « Halt ! », « Los ! »… C\'est de l\'allemand, non ?']) },
    { id: 'hans5', name: 'Hans', title: 'Sbire Flichte', look: LOOK.flichte, at: [WH.x, WH.z - WH.d / 2 - 2.6, Math.PI], when: F => !!F.derail, trainer: { team: [L5(88, 30), L5(24, 31)], prize: 1200,
      intro: ['Halt ! HALT ! Personne n\'entre dans l\'entrepôt n° 7 ! Ordre du Sous-Chef !', 'Le train a déraillé ? Pfff. Rien à voir avec nous. Absolument rien. Circulez !', '… Tu circules pas ? Los ! Combat !'],
      lose: ['Verdammt… Le Sous-Chef va me passer un savon. Un savon allemand. Très efficace.'], win: 'Ausgezeichnet ! Excellent ! Personne ne passe !', after: 'Vas-y, entre… Le Sous-Chef est au 2e étage. Il ne va pas être content. Il n\'est jamais content.' } },
    // ---------- l'entrepôt n° 7 ----------
    { id: 'greta', name: 'Greta', title: 'Sbire Flichte', look: LOOK.flichteF, room: 'entrepot0', at: [-12, 6, 0.6], trainer: { team: [L5(24, 31), L5(229, 31)], prize: 1240, intro: ['Halt ! Tu n\'as pas de badge d\'accès violet ! Ni de casque ! Ni de formulaire B-12 !', 'Los, los ! Combat !'], lose: ['Mon formulaire de défaite… je l\'ai déjà rempli. Par précaution.'], win: 'Ausgezeichnet !', after: 'Les pièces détachées du train ? Je n\'ai rien vu. Je ne vois jamais rien. C\'est dans mon contrat.' } },
    { id: 'otto5', name: 'Otto', title: 'Sbire Flichte', look: LOOK.flichte, room: 'entrepot0', at: [14, -8, -0.8], trainer: { team: [L5(82, 31), L5(101, 32)], prize: 1280, intro: ['Les machines sont à l\'arrêt, mais moi je suis à fond ! Halt !'], lose: ['Mes Magnéton ont fait court-circuit… Verdammt !'], win: 'Ha ! Du courant à haute tension !', after: 'Le Sous-Chef a fait monter des Pokémon très rares au 2e étage. Je ne devrais pas te le dire. Oups.' } },
    { id: 'liesel', name: 'Liesel', title: 'Sbire Flichte', look: LOOK.flichteF, room: 'entrepot1', at: [10, 8, -0.6], trainer: { team: [L5(435, 32), L5(97, 32)], prize: 1280, intro: ['Les générateurs tournent pour les champs de confinement. Si tu les touches, tu auras affaire à moi ! Los !'], lose: ['Mein Moufflair… Il sent encore plus fort quand il perd.'], win: 'Ausgezeichnet ! Respire bien fort !', after: 'Les générateurs alimentent les cages du 2e étage. Sans le Sous-Chef, personne ne sait les éteindre.' } },
    { id: 'rolf', name: 'Rolf', title: 'Sbire Flichte', look: LOOK.flichte, room: 'entrepot1', at: [-14, -4, 0.8], trainer: { team: [L5(82, 32), L5(125, 33)], prize: 1320, intro: ['Halt ! Les passerelles sont glissantes. Et moi, je suis… combatif !'], lose: ['J\'ai glissé. Façon de parler.'], win: 'Ha ! Tu as glissé !', after: 'Au 2e, il y a un Suicune. Un VRAI Suicune. Il me regarde bizarrement.' } },
    { id: 'ute', name: 'Ute', title: 'Sbire Flichte', look: LOOK.flichteF, room: 'entrepot1', at: [6, -14, 0], trainer: { team: [L5(452, 33), L5(110, 33)], prize: 1320, intro: ['Tu montes au 2e étage ? Pas sans me battre ! Los !'], lose: ['Verdammt… Bon, monte. Mais ne dis pas que c\'est moi qui t\'ai laissé passer.'], win: 'Ausgezeichnet !', after: 'Le Sous-Chef Wolfgang est un génie. Un génie un peu énervé.' } },
    { id: 'karl', name: 'Karl', title: 'Sbire Flichte', look: LOOK.flichte, room: 'entrepot2', at: [-14, 4, 0.9], when: F => !F.sousChef, trainer: { team: [L5(24, 33), L5(42, 33)], prize: 1360, intro: ['Halt ! Tu es dans la salle de contrôle ! Personne n\'entre dans la salle de contrôle ! Sauf moi. Et le Sous-Chef. Et le chat du Sous-Chef.'], lose: ['Le Sous-Chef va me transformer en formulaire.'], win: 'Ausgezeichnet ! Dehors !', after: 'Non, je ne sais pas éteindre les champs. Il faut demander au Sous-Chef. Bonne chance.' } },
    { id: 'wolfgang', name: 'Wolfgang', title: 'Sous-Chef', look: LOOK.souschef, room: 'entrepot2', at: [0, -7.4, 0], when: F => !F.sousChef, onWin: sousChefDown, trainer: { team: [L5(110, 34), L5(229, 35), L5(462, 37, { ace: true, moves: ['flash-cannon', 'thunderbolt', 'tri-attack', 'magnet-rise'] })], prize: 3600, aura: '#b6ff3a',
      intro: ['Halt ! Wer bist du ? Qui es-tu ?! … Le dresseur qui a fait dérailler mon plan ? Non, attends : c\'est NOUS qui avons fait dérailler le train.', 'Je suis {b}Wolfgang{/b}, Sous-Chef de la Team Flichte. Derrière moi : {b}Meloetta{/b}, {b}Suicune{/b} et {b}Sylveroy{/b}, dans nos champs de confinement !', 'Leur énergie va alimenter nos machines. Plus besoin de trains, plus besoin de Centrales : tout marchera à la puissance légendaire !', 'Los ! Mes Pokémon vont t\'écraser comme une canette de soda à la Baie !'],
      aceLine: ['Verdammt ! Tu tiens bon… Magnézone ! Montre-lui la discipline magnétique !'],
      lose: ['Was ?! Impossible... Comment un gamin a-t-il pu faire échouer ce plan ?! Los, zieht euch zurück ! On replie tout !'], win: 'Ausgezeichnet ! La Team Flichte ne recule jamais !', after: '…' } },
    // ---------- Lacsérène ----------
    { id: 'hortense', name: 'Hortense', title: 'Cheffe de gare', look: LOOK.hortense, at: [170, LH.z0 + 4.4, Math.PI], talk: async n => {
      await A.talk(n, ['Bienvenue à Lacsérène ! La halte la plus calme de toute la ligne. Ici, même les trains chuchotent.']);
      if (f().trainOk) await travelMenu(n, 'lac');
    } },
    { id: 'nils', name: 'Nils', title: 'Dresseur du sentier', look: LOOK.nils, at: [205, -2, 0], talk: n => A.talk(n, ['Tu as vu ces herbes ? Elles grouillent de Pokémon ! Si tu veux entraîner ton équipe ou compléter tes rangs avant d\'entrer dans la 5e arène, c\'est l\'endroit rêvé.', 'Fais quand même attention à l\'intérieur : Kinku ne fait pas de cadeau, et son Pohmarmotte est d\'une rapidité et d\'une puissance folles !']) },
    { id: 'clemence5', name: 'Clémence', title: 'Montagnarde', look: LOOK.montagnarde, at: [168, -40, 1.6], trainer: { team: [L5(75, 33), L5(28, 33)], prize: 1320, intro: ['Les rochers moussus de la prairie, c\'est mon terrain de jeu ! Tu veux tester leur solidité ?'], lose: ['Mes Pokémon Roche se sont effrités… Façon de parler.'], win: 'Solide comme la pierre !', after: 'Kinku a des Pokémon Combat : la Roche et le Sol ne tiennent pas longtemps face à eux. Prends du {b}Vol{/b} ou du {b}Psy{/b}.' } },
    { id: 'hugo5', name: 'Hugo', title: 'Chasseur d\'insectes', look: LOOK.insecte, at: [256, -24, -Math.PI / 2], trainer: { team: [L5(15, 32), L5(12, 32), L5(22, 33)], prize: 1280, intro: ['Chut ! Tu vas faire fuir les Papilusion ! … Bon, trop tard. Combat !'], lose: ['Mon filet à papillons est vide, et mon équipe aussi.'], win: 'Bzzz ! La victoire !', after: 'Près du ruisseau, j\'ai vu un {b}Pamo{/b} ! Une petite boule électrique toute mignonne.' } },
    { id: 'ryo', name: 'Ryo', title: 'Karatéka', look: LOOK.karate, at: [184, -88, 0.6], trainer: { team: [L5(57, 33), L5(67, 34)], prize: 1360, intro: ['Hiyaaa ! Je m\'entraîne ici avant de défier le Maître Kinku. Et toi, tu seras mon échauffement !'], lose: ['Ma ceinture… elle est encore blanche. Je comprends pourquoi.'], win: 'Hiyaaa ! Victoire !', after: 'Le Maître Kinku dit : « La vérité du combat ne ment pas. » Je n\'ai pas tout compris, mais c\'est beau.' } },
    { id: 'joelle5', name: 'Infirmière Iluna', look: C.joelle2, room: 'centre5', at: [0, -8.6, 0], talk: A.talkJoelle },
    { id: 'capa5', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre5', at: [-5, -8.6, 0], talk: A.talkCapa },
    { id: 'vendeur5', name: 'Sora', title: 'Vendeuse', look: C.vendeuse, room: 'boutique5', at: [5.6, -7.4, 0], talk: async n => { await A.talk(n, ['Bienvenue à la Boutique de Lacsérène ! Ici, tout est calme… sauf les clients qui sortent du dojo.']); A.X().openShop({ role: 'balls', only: 'balls', name: 'Sora', title: 'Vendeuse de Lacsérène', icon: '🛒', line: 'Une Hyper Ball pour un Pokémon hyper rare !' }); } },
    { id: 'rev6', name: 'Gaétan', title: 'Revendeur', look: { model: 'man', colors: { Shirt: '#c9a04a', Pants: '#3a2a1a', Hair: '#2b1d14' } }, at: [208, 26, 0.3], talk: n => A.talkRevendeur(n) },
    { id: 'flic5', name: 'Ulrike', title: 'Ex-sbire Flichte', look: { model: 'worker', colors: { Worker_Vest: '#6b2fa0', Worker_Yellow: '#b6ff3a', Worker_Orange: '#ff7a1a' } }, at: [194, 24, 0.2], talk: async n => { await A.talk(n, ["Halt ! … Pardon, vieux réflexe. Je suis Ulrike, ancienne sbire de la Team Flichte.","Depuis que Wolfgang s'est fait battre, je me suis reconvertie : je vends des Balls aux dresseurs. C'est moins fatigant que de garder un entrepôt."]); A.X().openShop({ role: 'balls', name: 'Ulrike', title: 'Ex-sbire Flichte · marchand ambulant', icon: '🟣', line: "Des Balls de qualité allemande ! Enfin… de qualité." }); } },
    { id: 'soin5', name: 'Kaede', title: 'Pharmacienne', look: C.vendeur, room: 'boutique5', at: [10.4, -7.4, 0], talk: async n => { await A.talk(n, ['Rayon soins de Lacsérène ! Après un combat au dojo, tout le monde passe ici. Tout le monde.']); A.X().openShop({ role: 'balls', only: 'heal', name: 'Kaede', title: 'Pharmacienne · rayon soins', icon: '🧪', line: 'Un Pokémon en forme est un Pokémon qui gagne.' }); } },
    // ---------- le dojo du Maître Kinku (5e Arène) ----------
    { id: 'guide5', name: 'Guide de l\'Arène', look: C.guide, room: 'arene5', at: [14, 30, -0.9], talk: n => A.talk(n, f().badge5 ? ['Le Badge Harmonie ! Tu as trouvé la vérité du combat. Moi, je cherche encore mes clés.', 'Pour le Grand Nord, c\'est l\'avion : l\'aérodrome est juste derrière le dojo, plein sud.'] : !f().puz_arene5 ? ['Bienvenue au dojo de Lacsérène ! Pour entrer, il faut frapper les mannequins dans l\'ordre des {b}ceintures{/b}.', 'Un indice ? Au karaté, on commence avec une ceinture toute claire… et on finit avec la plus foncée de toutes. Osu !'] : ['Bienvenue au dojo de Lacsérène ! Le {b}Maître Kinku{/b} y enseigne la vérité du combat.', 'Ses Pokémon sont de type {b}Combat{/b} et {b}Électrik{/b}. Le {b}Sol{/b}, le {b}Psy{/b} et le {b}Vol{/b} te seront précieux… et méfie-toi de son Pohmarmotte !']) },
    { id: 'kenji5', name: 'Kenji', title: 'Disciple', look: LOOK.disciple, room: 'arene5', at: [-6, 14, 0.9], trainer: { team: [L5(67, 36), L5(125, 36)], prize: 1440, intro: ['Osu ! Un disciple doit toujours accueillir les visiteurs… par un combat !'], lose: ['Osu… J\'ai encore beaucoup à apprendre.'], win: 'Osu ! La discipline paie !', after: 'Le Maître dit qu\'il faut écouter le bruit de l\'eau pour trouver son rythme. J\'écoute. J\'entends surtout mon ventre.' } },
    { id: 'aiko', name: 'Aiko', title: 'Disciple', look: LOOK.disciple, room: 'arene5', at: [7, 2, -0.9], trainer: { team: [L5(308, 37), L5(107, 36)], prize: 1480, intro: ['Mon esprit est calme comme le lac. Mes poings, eux, sont un peu moins calmes.'], lose: ['Mon lac intérieur a débordé…'], win: 'La sérénité l\'emporte !', after: 'Le Pohmarmotte du Maître s\'entraîne sous la cascade tous les matins. Il est plus rapide qu\'un éclair.' } },
    { id: 'taro', name: 'Taro', title: 'Disciple', look: LOOK.disciple, room: 'arene5', at: [-7, -6, 0.9], trainer: { team: [L5(107, 37), L5(405, 37)], prize: 1480, intro: ['Dernier disciple avant le Maître ! Si tu passes, tu mérites de le rencontrer. Hajime !'], lose: ['Tu es prêt. Va, le Maître t\'attend.'], win: 'Reviens quand tu seras plus fort !', after: 'Combat ET Électrik… Kinku est un maître complet. Ne baisse pas ta garde.' } },
    { id: 'kinku', name: 'Kinku', title: 'Maître', look: LOOK.kinku, room: 'arene5', at: [0, -16, 0], leader: true,
      badge: { id: 'harmonie', name: 'Badge Harmonie', flag: 'badge5', n: 5, reward: { hyperball: 5 },
        lines: ['Tu as trouvé la vérité du combat. Prends le {b}Badge Harmonie{/b}, et ces 5 {b}Hyper Balls{/b}.', 'Mon Pohmarmotte ne s\'était plus incliné depuis longtemps. Il te respecte. Et moi aussi.', 'Meloetta, Suicune, Sylveroy… On raconte qu\'ils rôdent désormais dans la région. Quand tu les croiseras, souviens-toi de ce combat.', 'Le 6e badge t\'attend dans le {b}Grand Nord{/b}, chez Drake. Un avion part de l\'{b}aérodrome{/b}, juste derrière le dojo, au sud.'] },
      trainer: { team: [L5(448, 39), L5(26, 39), L5(68, 40), L5(923, 43, { ace: true, moves: ['thunder-punch', 'close-combat', 'mach-punch', 'bulk-up'] })], prize: 8600, aura: '#ffd000',
        intro: async n => {
          await A.say('Maître Kinku', 'Bienvenue jusqu\'ici. Le voyage n\'a pas été de tout repos, on dirait... de vent de vague des gens qui lag !!  Mais ici, seule compte la vérité du combat. Je suis Kinku, et mon Pohmarmotte est prêt à mettre ta détermination à rude épreuve !');
          Sound.cry && Sound.cry(false); Sound.sfx2 && Sound.sfx2('magic', 0.5);
          await A.say('Pohmarmotte', 'Pohm-marmotte ! (Une étincelle vive crépite sur ses pattes, montrant toute sa puissance.)');
          await A.say(null, 'Le Maître Kinku entre en scène avec son Pokémon le plus fort : Pohmarmotte ! Préparez-vous à un combat intense pour décrocher le 5e badge.');
        },
        aceLine: ['Pohmarmotte ! Montre-lui la foudre de nos poings !'],
        lose: ['… Superbe. Ton cœur et celui de tes Pokémon battent au même rythme. C\'est ça, l\'harmonie.'],
        win: 'La vérité du combat a parlé. Reviens quand ton cœur sera prêt.',
        after: ['Le dojo t\'est toujours ouvert. Pohmarmotte aimerait une revanche… il ne le dira jamais, mais il boude depuis ta victoire.'] } },
  ].map(d => { if (d.when) (GS.whenDefs = GS.whenDefs || []).push(d); return d; });
}
export const gareWalkers = () => [
  { id: 'w9', name: 'Raymond', title: 'Agent d\'entretien', look: LOOK.menage, path: [[CX - 22, 55.5], [CX + 22, 55.5], [CX + 22, 61.6], [CX - 22, 61.6]], speed: 2.6, lines: ['Je nettoie ce hall depuis quinze ans. Les Pokémon Poison, c\'est le pire : ils laissent des traces violettes partout.', 'Et les gens en violet qui sont passés la semaine dernière ? Pareil. Des traces partout.'] },
  { id: 'w10', name: 'Promeneuse', look: { model: 'woman3', colors: {} }, path: [[188, 42], [212, 42], [212, 32], [188, 32]], speed: 3.5, lines: ['Lacsérène est si calme… Le bruit le plus fort, c\'est le ruisseau. Et les cris du dojo.'] },
];

/* =====================================================================
   MISE À JOUR, SYNCHRONISATION, OBJECTIF, POINTS D'ACCROCHE
   ===================================================================== */
export function garePatches() {
  const mon = A.mon, ok = (x, z) => A.REGION.walkable(x, z) && !gareBlocked(x - A.RX, z - A.RZ);
  const P = (lx, lz, r, lv, spawns, count) => A.REGION.patches.push({ lx, lz, x: A.RX + lx, z: A.RZ + lz, r, lv, spawns, count, ok, meadow: true });
  const J = { time: 'jour' }, N = { time: 'nuit' };
  const prairie = [
    mon(28, 's', 'c', 1.6), mon(232, 's', 'u', 1), mon(111, 's', 'u', 0.9),   // Sol
    mon(75, 's', 'c', 1.4), mon(299, 's', 'u', 0.8), mon(744, 's', 'u', 0.8),   // Roche
    mon(70, 's', 'c', 2, J), mon(44, 's', 'c', 2, N), mon(315, 's', 'u', 1.2, J), mon(182, 's', 'u', 0.6, J), mon(192, 's', 'u', 0.8),   // Plante
    mon(17, 's', 'c', 2, J), mon(22, 's', 'c', 1.6), mon(277, 's', 'u', 1),   // Vol
    mon(12, 's', 'c', 1.5, J), mon(15, 's', 'c', 1.5), mon(267, 's', 'u', 1, J), mon(402, 's', 'c', 1.2, N), mon(123, 's', 'r', 0.3), mon(127, 's', 'r', 0.3), mon(214, 's', 'r', 0.25),   // Insecte
    mon(180, 's', 'u', 1.2), mon(404, 's', 'u', 1), mon(310, 's', 'r', 0.35), mon(921, 's', 'c', 1.4), mon(922, 's', 'r', 0.35), mon(25, 's', 'r', 0.2),   // Électrik
    mon(67, 's', 'c', 1.4), mon(57, 's', 'c', 1.4), mon(236, 's', 'u', 1), mon(447, 's', 'r', 0.15), mon(107, 's', 'r', 0.25), mon(106, 's', 'r', 0.25),   // Combat
  ];
  for (const [lx, lz, r, lv] of [[172, -20, 10, [31, 33]], [166, -62, 11, [32, 34]], [176, -100, 9, [33, 35]], [218, -42, 8, [31, 33]], [214, -78, 9, [33, 35]], [252, -6, 8, [31, 33]], [254, -54, 9, [32, 34]], [250, -92, 8, [33, 35]]]) P(lx, lz, r, lv, prairie, 4);
}
export function buildGare(group) {
  buildStation(group); buildFriche(group); buildLac(group);
  gareSync(flagsNow());
}
/** drapeaux de la partie en cours (aucun pendant le chargement) */
function flagsNow() { const p = A.P && A.X() && A.X().cur && A.X().cur(); return (p && p.adv && p.adv.flags) || {}; }
let lastSig = '';
export function gareSync(f) {
  f = f || {};
  const derailed = !!f.derail && !f.trainOk;
  if (GS.express) GS.express.visible = !derailed;
  if (GS.draisine) GS.draisine.visible = derailed;
  if (GS.fTrainD) GS.fTrainD.visible = derailed; setCols(GS.cols.derail, derailed);
  if (GS.fTrain) GS.fTrain.visible = !!f.trainOk;
  if (GS.fDrai) GS.fDrai.visible = derailed;
  if (GS.lTrain) GS.lTrain.visible = !!f.trainOk;
  // personnages qui n'apparaissent qu'à certains moments de l'histoire
  const ADV = A.ADV; if (ADV.byId) for (const d of GS.whenDefs || []) { const n = ADV.byId[d.id]; if (n && !n.camHid) n.char.group.visible = !!d.when(f); }
  GS.smoke.forEach(s => { s.s.visible = derailed; });
  const sig = [f.derail, f.trainOk].join();
  if (sig !== lastSig) { lastSig = sig; for (const b of GS.boards) b.tex.redraw(drawBoard(b.title, boardRows(b.kind, f))); }
  // l'entrepôt après la victoire sur le Sous-Chef
  const r2 = ROOMS.entrepot2;
  if (r2 && r2.cages) {
    r2.powerOff = !!f.sousChef;
    for (const c of r2.cages) { c.on = !f.sousChef; c.free = !!f.sousChef; c.sp.visible = !f.sousChef; c.field.visible = !f.sousChef; c.rings.forEach(r => { r.visible = !f.sousChef; }); }
    if (r2.piece) r2.piece.visible = !!f.sousChef && !f.piece;
    if (f.sousChef && !f.piece) pieceSign();
  }
}
export function gareUpdate(dt, p) {
  const t = G.time, lx = p.tpos.x - A.RX, lz = p.tpos.z - A.RZ, outside = p.island === A.REGION && !A.ADV.ride;
  for (let i = GS.anims.length - 1; i >= 0; i--) if (GS.anims[i](dt)) GS.anims.splice(i, 1);
  for (const fn of GS.fx) fn(dt, t);
  if (!outside) { humVol(0); return; }
  // sécurité : un joueur coincé sur une voie (ancienne sauvegarde) est ramené sur le quai le plus proche
  if (!A.ADV.lock && gareBlocked(lx, lz) && !A.ADV.bump) {
    out: for (let r = 1; r < 16; r += 0.5) for (let a = 0; a < TAU; a += Math.PI / 8) { const x = lx + Math.cos(a) * r, z = lz + Math.sin(a) * r; if (A.REGION.walkable(A.RX + x, A.RZ + z) && !gareBlocked(x, z)) { p.tpos.x = A.RX + x; p.tpos.z = A.RZ + z; break out; } }
  }
  const near = (x0, x1, z0, z1, m = 60) => lx > x0 - m && lx < x1 + m && lz > z0 - m && lz < z1 + m;
  // gare de Castelmijot : horloge, tourniquets, portes du train, annonces, ronronnement de la locomotive
  if (near(...GR.gare)) {
    const h = ((G.hour ?? 10) % 12 + 12) % 12, mn = (h % 1) * 60;
    if (GS.clock) for (const c of GS.clock) { c.hh.rotation.z = -c.s * (h / 12) * TAU; c.mh.rotation.z = -c.s * (mn / 60) * TAU; }
    for (const gt of GS.gates) { const inG = Math.abs(lx - (CX + gt.x)) < 0.9 && Math.abs(lz - S.zT) < 0.8; if (inG && !gt.was) { Sound.sfx && Sound.sfx('click', 0.35); gt.k += TAU / 3; } gt.was = inG; gt.arm.rotation.x += (gt.k - gt.arm.rotation.x) * Math.min(1, dt * 8); }
    if (GS.express && GS.express.visible) for (const { d, tr } of GS.doors) { const dx = tr.position.x + d.v.position.x + d.cx - p.tpos.x, dz = tr.position.z + d.s * 2.05 - p.tpos.z; animDoor(d, dx * dx + dz * dz < 26 || GS.forceOpen > 0, dt); }
    if (GS.forceOpen > 0) GS.forceOpen -= dt;
    const inSt = rectD(lx, lz, GR.gare) <= 0;
    if (inSt && !A.ADV.lock && (GS.annT -= dt) <= 0) {
      GS.annT = 34; const F = A.F() || {}; chime();
      A.X().toast(F.derail && !F.trainOk ? '🎙️ « Suite à un incident à Rouillac, l\'express pour Lacsérène est interrompu. Une draisine de secours dessert la Friche de Rouillac depuis le quai n°2. »'
        : '🎙️ « Attention au départ : le train express en direction de Lacsérène va quitter le quai n°2. Veuillez vérifier vos billets et vos équipes Pokémon. »', 5200);
    }
    const dl = Math.hypot(lx - (CX + 21), lz - S.v2);
    humVol(GS.express && GS.express.visible ? clamp(1 - dl / 46, 0, 1) * 0.05 : 0);
  } else humVol(0);
  // friche : la fumée de la locomotive, les portes du train réparé
  if (near(...GR.friche)) {
    for (const s of GS.smoke) { if (!s.s.visible) break; s.t = (s.t + dt * 0.18) % 1; const k = s.t; s.s.position.set(A.RX - 172 + Math.sin(k * 7 + s.t) * 1.2 + k * 3, GS.Yf + 4 + k * 14, A.RZ + FR.track + 5 + k * 2); s.s.scale.setScalar(1.5 + k * 6); s.s.material.opacity = Math.sin(k * Math.PI) * 0.5; }
  }
  if (lx > 120) {
    for (const { d, tr } of GS.lacDoors) if (tr.visible) { const dx = tr.position.x + d.v.position.x + d.cx - p.tpos.x, dz = tr.position.z + d.s * 2.05 - p.tpos.z; animDoor(d, dx * dx + dz * dz < 26, dt); }
    for (const k of GS.koi) { const a = t * k.sp + k.ph; k.k.position.x = k.x + Math.cos(a) * k.r; k.k.position.z = k.z + Math.sin(a) * k.r * 0.8; k.k.rotation.y = -a; }
    for (const q of GS.petals) { q.y -= dt * q.sp; if (q.y < 0) { q.y = 8 + Math.random() * 3; q.x = 166 + Math.random() * 80; q.z = -184 + Math.random() * 72; } const gx = q.x + Math.sin(t * 0.9 + q.ph) * 1.4, gz = q.z + Math.cos(t * 0.7 + q.ph) * 0.8; q.s.position.set(A.RX + gx, A.heightLocal(q.x, q.z) + q.y, A.RZ + gz); q.s.material.rotation = t * 2 + q.ph; }
    // la prairie : le texte d'action la première fois qu'on y entre
    const F = A.F();
    if (F && !F.prairieVue && !A.ADV.lock && gareZone(lx, lz) === 'Prairie de Lacsérène') { F.prairieVue = true; A.ADV.lock = true; A.say(null, 'Vous traversez une zone très fournie en herbes sauvages juste à côté de la 5e arène. Des Pokémon se cachent un peu partout dans la végétation !').then(() => { A.closeDialog(); A.ADV.lock = false; A.X().saveGame(); }); }
  }
}
function openDoorsNear() { GS.forceOpen = 2.5; Sound.sfx && Sound.sfx('door', 0.4); }
function humVol(v) {
  if (!Sound.ctx || !Sound.master) return;
  if (!GS.hum) { if (v <= 0) return; const c = Sound.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter(); o1.type = 'sawtooth'; o1.frequency.value = 55; o2.type = 'sine'; o2.frequency.value = 110.6; lp.type = 'lowpass'; lp.frequency.value = 320; g.gain.value = 0; o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(Sound.master); o1.start(); o2.start(); GS.hum = { g }; }
  if (Math.abs(v - GS.humG) > 0.002) { GS.humG = v; GS.hum.g.gain.setTargetAtTime(v, Sound.ctx.currentTime, 0.3); }
}
/** l'objectif de la ligne Express (entre la 4e et la 5e Arène) ; null quand le 5e badge est obtenu */
export function gareObjective(p, f, room, { npc, door, inRoom }) {
  if (!f.badge4 || f.badge5) return null;
  const lx = p.tpos.x - A.RX, rid = room && room.id;
  if (!f.derail) return { t: 'Prends l\'Express pour Lacsérène', s: 'La gare est au nord de Castelmijot : l\'employé t\'attend sur le quai n° 2', at: npc('gareAgent') };
  if (!f.sousChef) {
    if (rid === 'entrepot0' || rid === 'entrepot1') { const up = room.links.find(l => l.dest && /entrepot[12]/.test(l.dest.room) && l.dest.room > rid); return { t: 'Entrepôt n° 7 : monte au 2e étage', s: 'Prends les escaliers métalliques', at: up && new THREE.Vector3(up.x, 0, up.z), room: rid }; }
    if (rid === 'entrepot2') return { t: 'Arrête le Sous-Chef de la Team Flichte', s: 'Il retient Meloetta, Suicune et Sylveroy !', at: npc('wolfgang'), room: rid, badge: true };
    return { t: 'Fouille l\'entrepôt n° 7 de la Team Flichte', s: 'Il est juste à côté du train accidenté, à la Friche de Rouillac', at: door('entrepot0') };
  }
  if (!f.piece) return { t: 'Examine l\'objet qui brille', s: 'Près du poste du Sous-Chef, au 2e étage de l\'entrepôt', at: rid === 'entrepot2' ? ROOMS.entrepot2.pieceAt : door('entrepot0'), room: 'entrepot2' };
  if (!f.trainOk) return { t: 'Rapporte la pièce à Gérald', s: 'Le mécanicien t\'attend près du train, à la Friche de Rouillac', at: /^entrepot/.test(rid || '') ? null : npc('gerald') };
  if (rid === 'arene5') return { t: 'Bats le Maître Kinku', s: 'Type Combat / Électrik : le Sol, le Psy et le Vol sont très efficaces', at: npc('kinku'), room: 'arene5', badge: true };
  if (lx > 120) return { t: 'Rejoins le dojo du Maître Kinku', s: 'Traverse la Prairie de Lacsérène, plein sud', at: door('arene5') };
  if (lx > -280 && lx < -150) return { t: 'Prends l\'Express pour Lacsérène', s: 'Parle au mécanicien Gérald', at: npc('gerald') };
  return { t: 'Prends l\'Express pour Lacsérène', s: 'La gare est au nord de Castelmijot (quai n° 2)', at: npc('gareAgent') };
}
