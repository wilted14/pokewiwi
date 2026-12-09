/* =====================================================================
   DES ÉTOILES AUX PROFONDEURS — après le 7e badge
   1. La base spatiale s'anime : hangars, véhicules, radars, traces de la rampe, ouvriers au travail
   2. Un sbire de la Team Flichte barre la route ; Toji et son chat Owen surgissent dans une foreuse
   3. Descente vers le QG souterrain (3 niveaux) : Toji attend au quai, le joueur y va SEUL
      Combats Duo au format VGC (duo.js) : 3 au niveau -1, 4 au niveau -2
   4. Le cœur de commande : Brook et Khiele, Primo-Groudon, Primo-Kyogre, Méga-Rayquaza
   5. Le QG s'effondre, retour à la surface, les Champions, puis la foreuse jusqu'à la fusée
   ===================================================================== */
import { THREE, scene, camera, G, TAU, canvasTex, glowTex, monTexture } from './core.js';
import { EXTRA_LANDS } from './world.js';
import { ROOMS } from './interieurs.js';
import { Sound } from './audio.js';
import { sparkle } from './wild.js';
import { shake } from './feel.js';
import { teamOf, healAll, ppMax } from './combat-ui.js';
import { scaleCap } from './regles.js';
import { maxHp as maxHpFn, MOVES as MV } from './combat.js';
import { startDuoBattle, updateDuo, initDuo, isDuo, VGC_LEVEL } from './duo.js';
import { makeForeuse, drillRide, drillSong, initForeuse } from './foreuse.js';
import { initEspace, voyageLumibrise, voyageTerre } from './espace.js';
import { initPlanete, buildPlanete, planeteUpdate, planeteObjective, planetPad, planeteTour } from './planete.js';
import { sableRocket } from './sable.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let A = null;
export function initQG(api) { A = api; initForeuse(api); initEspace({ ...api, pad: earthPad, planet: lumiPad }); initPlanete({ ...api, home: goHome }); initDuo({ ADV: api.ADV, Sound, cur: () => api.X().cur(), team: teamOf, say: (n, t) => api.say(n, t).then(() => api.closeDialog()), snapCam: () => api.X().snapCam && api.X().snapCam() }); }

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const wait = ms => new Promise(r => setTimeout(r, ms));
const F = () => A.F();
const QG = { g: null, fx: [], foreuse: null, owen: null, rooms: {}, pairs: [], busy: false, signs: [], workers: [], guardPos: {} };

/* ---------- repères (coordonnées locales de la région) ---------- */
const PAD = { x: 684, z: 1846 };
const FS = { x: 650, z: 1838 };                // la foreuse, à la surface
const RAMP = { x: 676, z: 1846 };              // le pied de la fusée (arrivée finale)
const SPACE = [612, 724, 1752, 1902];
const inSpace = (lx, lz) => lx > SPACE[0] && lx < SPACE[1] && lz > SPACE[2] && lz < SPACE[3];
const Y = (lx, lz) => A.REGION.heightFn(A.RX + lx, A.RZ + lz);

/* =====================================================================
   OUTILS DE CONSTRUCTION
   ===================================================================== */
function bx(p, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; b.castShadow = b.receiveShadow = true; p.add(b); return b; }
function cyl(p, rt, rb, h, m, x, y, z, seg = 12) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; p.add(c); return c; }
function glow(p, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; p.add(sp); return sp; }
const neonM = {}; const neon = c => neonM[c] || (neonM[c] = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.2, roughness: 0.3 }));
const once = f => { let v = null; return () => v || (v = f()); };
const crateTex = once(() => canvasTex(128, 128, (g, W, H) => {
  g.fillStyle = '#5a5f68'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 16) { g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(0, y + 14, W, 2); }
  g.strokeStyle = '#2a2d33'; g.lineWidth = 8; g.strokeRect(4, 4, W - 8, H - 8); g.fillStyle = '#b6ff3a'; g.font = 'bold 18px sans-serif'; g.textAlign = 'center'; g.fillText('FLICHTE', W / 2, H / 2 + 6);
}));
const woodTex = once(() => canvasTex(128, 128, (g, W, H) => {
  g.fillStyle = '#b58650'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 21) { g.fillStyle = 'rgba(60,35,15,.4)'; g.fillRect(0, y + 19, W, 2); }
  g.strokeStyle = '#6a4424'; g.lineWidth = 9; g.strokeRect(5, 5, W - 10, H - 10); g.beginPath(); g.moveTo(8, 8); g.lineTo(W - 8, H - 8); g.stroke();
  g.fillStyle = 'rgba(30,30,90,.6)'; g.font = 'bold 14px sans-serif'; g.textAlign = 'center'; g.fillText('LUMI', W / 2, 28);
}));
const flichteTex = once(() => canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#1a0a2e'; g.fillRect(0, 0, W, H); g.fillStyle = '#3a1460'; g.fillRect(14, 14, W - 28, H - 28);
  g.strokeStyle = '#b6ff3a'; g.lineWidth = 16; g.beginPath(); g.arc(W / 2, H * 0.42, 120, 0, TAU); g.stroke();
  g.fillStyle = '#b6ff3a'; g.beginPath(); g.moveTo(W / 2 - 40, H * 0.42 - 90); g.lineTo(W / 2 + 60, H * 0.42 - 90); g.lineTo(W / 2 + 5, H * 0.42); g.lineTo(W / 2 + 55, H * 0.42); g.lineTo(W / 2 - 50, H * 0.42 + 100); g.lineTo(W / 2 - 5, H * 0.42 + 10); g.lineTo(W / 2 - 55, H * 0.42 + 10); g.closePath(); g.fill();
  g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.fillText('TEAM FLICHTE', W / 2, H - 64);
}));
const hazardTex = once(() => { const t = canvasTex(128, 32, (g, W, H) => { g.fillStyle = '#f2c11a'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a1a1a'; for (let x = -H; x < W + H; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 16 - H, H); g.lineTo(x - H, H); g.fill(); } }); t.wrapS = THREE.RepeatWrapping; return t; });
const gridTex = once(() => { const t = canvasTex(128, 128, (g, W, H) => { g.fillStyle = '#3a3f48'; g.fillRect(0, 0, W, H); g.strokeStyle = '#22252b'; g.lineWidth = 3; for (let i = 0; i <= W; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.stroke(); g.beginPath(); g.moveTo(0, i); g.lineTo(W, i); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.05)'; for (let i = 0; i < 30; i++) g.fillRect(Math.random() * W, Math.random() * H, 6, 2); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const rockTex = once(() => { const t = canvasTex(512, 512, (g, W, H) => { g.fillStyle = '#2a2430'; g.fillRect(0, 0, W, H); for (let i = 0; i < 900; i++) { const v = 25 + Math.random() * 40; g.fillStyle = `rgba(${v + 8},${v},${v + 14},.55)`; const r = 4 + Math.random() * 26; g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, r, r * 0.5, Math.random() * 3, 0, TAU); g.fill(); } for (let i = 0; i < 40; i++) { g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 2; g.beginPath(); let x = Math.random() * W, y = Math.random() * H; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += (Math.random() - 0.5) * 60; y += Math.random() * 40; g.lineTo(x, y); } g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
function screenTex(lines, col = '#7dffb0', bg = '#06140c') {
  const t = canvasTex(256, 160, (g, W, H) => { g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = col; g.font = 'bold 15px monospace'; lines.forEach((l, i) => g.fillText(l, 10, 24 + i * 19)); g.fillStyle = 'rgba(255,255,255,.05)'; for (let y = 0; y < H; y += 3) g.fillRect(0, y, W, 1); });
  t.wrapT = THREE.RepeatWrapping; return t;
}
function screen(p, w, h, x, y, z, ry, lines, col, bg) { const t = screenTex(lines, col, bg); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noToon = true; p.add(m); QG.fx.push((dt, tt) => { t.offset.y = Math.floor(tt * 2) * 0.03; }); return m; }

/** la foreuse tourne son foret (et clignote) */
function spinDrill(f, dt) { if (f && f.userData.tick) f.userData.tick(dt, G.time); }

/* =====================================================================
   1. LA BASE SPATIALE S'ANIME (hangars, véhicules, radars, traces de la rampe)
   ===================================================================== */
function hangar(g, x, z, w, d, h, ry, label) {
  const H = new THREE.Group(); H.position.set(x, Y(x, z), z); H.rotation.y = ry; g.add(H);
  const wall = M('#d9d6cf', { roughness: 0.8 }), rib = M('#8f949c', { metalness: 0.5 }), roof = M('#b9bec6', { metalness: 0.4, roughness: 0.5 });
  bx(H, w, h, 0.5, wall, 0, h / 2, -d / 2); for (const s of [-1, 1]) bx(H, 0.5, h, d, wall, s * w / 2, h / 2, 0);
  // toit arrondi
  { const r = new THREE.Mesh(new THREE.CylinderGeometry(w / 2 + 0.4, w / 2 + 0.4, d + 0.6, 24, 1, true, -Math.PI / 2, Math.PI), roof); r.rotation.x = Math.PI / 2; r.rotation.z = Math.PI / 2; r.scale.set(1, 1, 0.42); r.position.y = h; r.material.side = THREE.DoubleSide; r.castShadow = true; H.add(r); }
  for (let k = -d / 2 + 2; k < d / 2; k += 4) for (const s of [-1, 1]) bx(H, 0.3, h, 0.3, rib, s * (w / 2 - 0.3), h / 2, k);
  // porte roulante relevée, bande de danger au sol
  bx(H, w - 1, 1.2, 0.4, rib, 0, h - 0.6, d / 2);
  { const t = hazardTex().clone(); t.needsUpdate = true; t.repeat.set(w / 3, 1); const s = new THREE.Mesh(new THREE.PlaneGeometry(w - 1, 0.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t })); s.position.set(0, 0.06, d / 2 + 0.2); H.add(s); }
  if (label) { const t = canvasTex(512, 96, (c, W, Hh) => { c.fillStyle = '#1d3f7a'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#ffffff'; c.font = 'bold 54px Orbitron, sans-serif'; c.textAlign = 'center'; c.fillText(label, W / 2, 66); }); const s = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.7, w * 0.13), new THREE.MeshBasicMaterial({ map: t })); s.position.set(0, h - 1.9, d / 2 + 0.25); s.userData.noToon = true; H.add(s); }
  // néons intérieurs
  for (let k = -d / 2 + 4; k < d / 2; k += 6) bx(H, w * 0.6, 0.15, 0.4, M('#ffffff', { emissive: '#f4f8ff', emissiveIntensity: 1.6 }), 0, h - 0.4, k);
  // collisions (murs du fond et des côtés)
  const c = Math.cos(ry), sn = Math.sin(ry), W2 = (lx, lz) => [x + lx * c + lz * sn, z - lx * sn + lz * c];
  for (const [lx, lz, ww, dd] of [[0, -d / 2, w, 1.2], [-w / 2, 0, 1.2, d], [w / 2, 0, 1.2, d]]) { const [wx, wz] = W2(lx, lz); const rot = Math.abs(Math.sin(ry)) > 0.5; A.solid(wx, wz, rot ? dd : ww, rot ? ww : dd); }
  return H;
}
function crateL(g, x, z, s = 2, stack = 1, tex = woodTex) { const m = new THREE.MeshStandardMaterial({ map: tex(), roughness: 0.85 }); const y = Y(x, z); for (let i = 0; i < stack; i++) bx(g, s, s, s, m, x + (i % 2) * 0.1, y + s / 2 + i * s, z, (i % 2) * 0.2); A.solid(x, z, s * 1.1, s * 1.1); }
function truck(g, x, z, ry, col, kind = 'box') {
  const T = new THREE.Group(); T.position.set(x, Y(x, z), z); T.rotation.y = ry; g.add(T);
  const c = M(col, { metalness: 0.3, roughness: 0.5 }), dark = M('#1a1c20'), glass = M('#9fd8ff', { emissive: '#1a4a6a', emissiveIntensity: 0.5, roughness: 0.1 });
  bx(T, 2.6, 0.5, 9, M('#2a2d33', { metalness: 0.4 }), 0, 0.9, 0);
  bx(T, 2.6, 2.4, 2.4, c, 0, 2.2, 3.4); bx(T, 2.3, 1, 0.1, glass, 0, 2.8, 4.62);
  if (kind === 'tank') { const tk = cyl(T, 1.25, 1.25, 5.6, M('#e8e8e8', { metalness: 0.5, roughness: 0.3 }), 0, 2.5, -1.2, 18); tk.rotation.x = Math.PI / 2; bx(T, 2.62, 0.3, 5.4, M('#d8302a'), 0, 2.5, -1.2); }
  else if (kind === 'crane') { bx(T, 2.4, 1.2, 5.6, c, 0, 1.8, -1.2); const arm = bx(T, 0.6, 0.6, 12, M('#f2c11a', { metalness: 0.4 }), 0, 4.4, -3); arm.rotation.x = 0.45; QG.fx.push((dt, t) => { arm.rotation.x = 0.45 + Math.sin(t * 0.3) * 0.08; }); }
  else bx(T, 2.6, 3, 5.6, c, 0, 2.5, -1.2);
  for (const zz of [3.2, -0.5, -3.2]) for (const s of [-1, 1]) { const w = cyl(T, 0.55, 0.55, 0.5, dark, s * 1.35, 0.55, zz, 14); w.rotation.z = Math.PI / 2; }
  const cs = Math.abs(Math.sin(ry)) > 0.5; A.solid(x, z, cs ? 9.5 : 3, cs ? 3 : 9.5);
  return T;
}
function jeep(g, x, z, ry, col) {
  const T = new THREE.Group(); T.position.set(x, Y(x, z), z); T.rotation.y = ry; g.add(T);
  bx(T, 2, 0.9, 3.8, M(col, { metalness: 0.3 }), 0, 0.95, 0); bx(T, 1.9, 0.8, 1.8, M('#9fd8ff', { emissive: '#1a4a6a', emissiveIntensity: 0.4, roughness: 0.1 }), 0, 1.8, -0.2);
  for (const zz of [1.2, -1.2]) for (const s of [-1, 1]) { const w = cyl(T, 0.45, 0.45, 0.4, M('#1a1c20'), s * 1.05, 0.45, zz, 12); w.rotation.z = Math.PI / 2; }
  A.solid(x, z, 2.6, 2.6);
}
function crawler(g, x, z, ry) {   // le transporteur à chenilles (il amène la fusée sur sa rampe)
  const T = new THREE.Group(); T.position.set(x, Y(x, z), z); T.rotation.y = ry; g.add(T);
  const grey = M('#8f949c', { metalness: 0.5, roughness: 0.5 }), dark = M('#22252b');
  bx(T, 12, 1.6, 12, grey, 0, 3.2, 0); bx(T, 12.4, 0.3, 12.4, M('#f2c11a'), 0, 4.1, 0);
  for (const [sx, sz] of [[-4.5, -4.5], [4.5, -4.5], [-4.5, 4.5], [4.5, 4.5]]) { bx(T, 3, 2.4, 4.6, dark, sx, 1.2, sz); for (let k = 0; k < 4; k++) { const w = cyl(T, 0.5, 0.5, 3.1, grey, sx, 0.9, sz - 1.6 + k * 1.06, 10); w.rotation.z = Math.PI / 2; } }
  bx(T, 3, 2.4, 2.4, M('#e8e8e8'), -4, 5.4, -4.6); bx(T, 2.6, 1, 0.1, M('#9fd8ff', { emissive: '#1a4a6a', emissiveIntensity: 0.5 }), -4, 5.8, -3.35);
  A.solid(x, z, 13, 13);
}
function radar(g, x, z, s = 1, sp = 0.2) {
  const y = Y(x, z), grey = M('#8f949c', { metalness: 0.5 }), white = M('#f4f4f2', { roughness: 0.4 });
  for (let k = 0; k < 4; k++) { const a = k / 4 * TAU + 0.785; const leg = cyl(g, 0.12 * s, 0.18 * s, 7 * s, grey, x + Math.cos(a) * 1.6 * s, y + 3.3 * s, z + Math.sin(a) * 1.6 * s, 6); leg.rotation.z = Math.cos(a) * 0.2; leg.rotation.x = -Math.sin(a) * 0.2; }
  const D = new THREE.Group(); D.position.set(x, y + 7 * s, z); g.add(D); cyl(D, 0.4 * s, 0.6 * s, 1.2 * s, grey, 0, 0.6 * s, 0, 10);
  const bowl = new THREE.Mesh(new THREE.SphereGeometry(4 * s, 22, 10, 0, TAU, 0, Math.PI * 0.3), white); bowl.material.side = THREE.DoubleSide; bowl.rotation.x = Math.PI / 2 + 0.6; bowl.position.set(0, 2.6 * s, 0); D.add(bowl);
  cyl(D, 0.05 * s, 0.05 * s, 3.2 * s, grey, 0, 3.6 * s, 1.4 * s, 6).rotation.x = 0.6; const tip = glow(D, 0, 4.6 * s, 2.6 * s, '#ff3a2a', 1, 0.9);
  const ph = x * 0.13; QG.fx.push((dt, t) => { D.rotation.y = t * sp + ph; tip.material.opacity = Math.sin(t * 4 + ph) > 0 ? 1 : 0.2; });
  A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 2.4 * s });
}
function decal(g, x, z, w, d, mat, ry = 0) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat); m.position.set(x, Y(x, z) + 0.06, z); m.rotation.y = ry; m.receiveShadow = true; m.userData.noFloor = true; g.add(m); return m; }
function buildPad(g) {
  // traces de la rampe : deux bandes sombres laissées par le transporteur, du hangar d'assemblage au pas de tir
  const trackM = new THREE.MeshStandardMaterial({ color: '#4a4440', roughness: 1, transparent: true, opacity: 0.7, depthWrite: false });
  for (const s of [-1, 1]) decal(g, 667, 1846 + s * 4.5, 18, 2.6, trackM);
  for (const s of [-1, 1]) decal(g, 650 + s * 4.5, 1862, 2.6, 16, trackM);
  // brûlures du dernier essai moteur autour du pas de tir, lignes jaunes peintes
  { const t = canvasTex(256, 256, (c, W, H) => { const gr = c.createRadialGradient(W / 2, H / 2, 20, W / 2, H / 2, W / 2); gr.addColorStop(0, 'rgba(20,16,14,.85)'); gr.addColorStop(0.6, 'rgba(40,30,24,.45)'); gr.addColorStop(1, 'rgba(60,40,30,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
    decal(g, PAD.x, PAD.z, 44, 44, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); }
  const line = new THREE.MeshStandardMaterial({ color: '#f2c11a', roughness: 0.6 });
  for (let x = 622; x < 666; x += 6) decal(g, x, 1830, 3.6, 0.35, line);
  for (let z = 1760; z < 1818; z += 6) decal(g, 664, z, 0.35, 3.6, line);
  // deux hangars de maintenance + le chantier
  hangar(g, 712, 1872, 18, 24, 11, -Math.PI / 2, 'HANGAR 2');
  hangar(g, 625, 1856, 14, 18, 9, Math.PI / 2, 'HANGAR 1');
  for (const [x, z, s, n] of [[707, 1862, 2, 2], [710, 1866, 1.6, 1], [716, 1880, 2, 3], [706, 1882, 1.6, 2], [628, 1850, 1.8, 2], [631, 1862, 1.4, 1], [700, 1890, 2, 1], [720, 1890, 2, 2]]) crateL(g, x, z, s, n);
  // un étage de fusée en réparation dans le hangar 2
  { const y = Y(714, 1874); const seg = cyl(g, 2.2, 2.2, 10, M('#f4f4f2', { roughness: 0.4 }), 714, y + 3, 1874, 20); seg.rotation.x = Math.PI / 2; for (const z of [1870, 1878]) bx(g, 4.6, 1.2, 0.6, M('#d8302a'), 714, y + 0.6, z); }
  // véhicules : citerne, camion-grue, camions, jeeps, le transporteur à chenilles
  truck(g, 702, 1826, 0, '#d8302a', 'tank'); truck(g, 642, 1872, Math.PI / 2, '#f2c11a', 'crane');
  truck(g, 694, 1774, Math.PI / 2, '#2a75bb'); truck(g, 620, 1800, 0, '#e8e8e8');
  jeep(g, 655, 1816, 0.4, '#2a75bb'); jeep(g, 680, 1814, -0.3, '#e8742c'); jeep(g, 618, 1882, Math.PI / 2, '#3a8a4a');
  crawler(g, 650, 1888, 0);
  // ---------- modèles KayKit Space Base (CC0) : éoliennes, champ solaire, mâts d'éclairage, aire d'atterrissage, camions qui roulent
  for (const [x, z, ph] of [[734, 1772, 0], [737, 1800, 1.3], [734, 1830, 2.6]]) kit(g, 'windturbine_tall', x, Y(x, z), z, 9, -Math.PI / 2, { then: o => { const fan = o.getObjectByName('windturbine_tall_fan'); if (fan) QG.fx.push((dt, t) => { fan.rotation.z = t * 0.9 + ph; }); } });
  for (let x = 634; x <= 660; x += 4.2) kit(g, 'solarpanel', x, Y(x, 1760), 1760.5, 4, 0);
  for (const [x, z] of [[666, 1828], [702, 1830], [666, 1866], [700, 1864]]) { kit(g, 'lights', x, Y(x, z), z, 6.5); glow(g, x, Y(x, z) + 6.4, z, '#fff4d0', 3.2, 0.85); A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 1 }); }
  { const x = 696, z = 1795; kit(g, 'landingpad_small', x, Y(x, z), z, 4); kit(g, 'lander_A', x, Y(x, z) + 1.9, z, 3.6, 0.6); A.solid(x, z, 8, 8); const b = glow(g, x + 3.6, Y(x, z) + 2.2, z + 3.6, '#3aff6a', 1.4); QG.fx.push((dt, t) => { b.material.opacity = Math.sin(t * 3) > 0 ? 1 : 0.2; }); }
  for (const [x, z, n] of [[636, 1844, 'cargo_A_stacked'], [639, 1849, 'cargo_B_stacked'], [706, 1838, 'cargo_A_packed']]) { kit(g, n, x, Y(x, z), z, 3.4, x); A.solid(x, z, 3.2, 3.2); }
  // deux camions de service font la navette le long de l'aire (marche avant, marche arrière)
  for (const [x, z0, z1, sp, kind] of [[719, 1786, 1856, 0.07, 'spacetruck_large'], [612, 1834, 1890, 0.09, 'spacetruck']]) {
    const tr = kit(g, kind, x, Y(x, z0), z0, 6, 0, { then: o => { const wh = []; o.traverse(n => { if (/wheel/.test(n.name)) wh.push(n); }); tr.userData.wh = wh; } });
    let last = z0; QG.fx.push((dt, t) => { const k = 0.5 - 0.5 * Math.cos(t * sp * 2 + x), z = z0 + (z1 - z0) * k; tr.position.set(x, Y(x, z), z); const v = z - last; last = z; if (tr.userData.wh) for (const w of tr.userData.wh) w.rotation.x += v * 1.2; });
  }
  buildBoard(g);
  { const t = canvasTex(256, 256, (c, Wd, Ht) => { const gr = c.createRadialGradient(Wd / 2, Ht / 2, 10, Wd / 2, Ht / 2, Wd / 2); gr.addColorStop(0, 'rgba(20,12,8,.95)'); gr.addColorStop(0.45, 'rgba(60,40,24,.7)'); gr.addColorStop(0.75, 'rgba(120,90,60,.35)'); gr.addColorStop(1, 'rgba(120,90,60,0)'); c.fillStyle = gr; c.fillRect(0, 0, Wd, Ht); });
    QG.crater = decal(g, FS.x, FS.z, 14, 14, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); QG.crater.visible = false; }
  // le champ d'antennes radar
  radar(g, 668, 1764, 1, 0.18); radar(g, 684, 1762, 0.85, -0.25); radar(g, 700, 1766, 1.15, 0.12);
  // pylône de télécommunications
  { const x = 716, z = 1768, y = Y(x, z), red = M('#d8302a'), wh = M('#f4f4f2'); for (let i = 0; i < 6; i++) { const w = 1.8 - i * 0.25; bx(g, w, 5, w, i % 2 ? red : wh, x, y + 2.5 + i * 5, z); } const b = glow(g, x, y + 31, z, '#ff2020', 2); QG.fx.push((dt, t) => { b.material.opacity = Math.sin(t * 2.5) > 0 ? 1 : 0.1; }); A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 1.4 }); }
  // conteneurs empilés et bouteilles de gaz
  for (const [x, z, c, ry] of [[620, 1772, '#2a75bb', 0], [620, 1772.1, '#d8302a', 0.05], [628, 1766, '#3a8a4a', 0]]) { const y = Y(x, z) + (c === '#d8302a' ? 3 : 0); bx(g, 3, 2.8, 7, M(c, { metalness: 0.3 }), x, y + 1.4, z, ry); }
  A.solid(620, 1772, 3.4, 7.4); A.solid(628, 1766, 3.4, 7.4);
  for (let k = 0; k < 6; k++) { const x = 690 + k * 1.1, z = 1836, y = Y(x, z); cyl(g, 0.35, 0.35, 1.8, M(k % 2 ? '#2a9bd6' : '#e8e8e8', { metalness: 0.4 }), x, y + 0.9, z, 10); }
  // la foreuse (cachée sous terre jusqu'à la scène)
  const f = makeForeuse(); f.position.set(FS.x, Y(FS.x, FS.z) - 9, FS.z); f.rotation.y = Math.PI / 2; f.visible = false; g.add(f); QG.foreuse = f;
}
function placeForeuseSurface(show) { const f = QG.foreuse; if (!f) return; f.visible = show; f.position.set(FS.x, Y(FS.x, FS.z), FS.z); f.rotation.set(0, Math.PI / 2, 0); }

/* =====================================================================
   2. LE QG SOUTERRAIN : trois cavernes industrielles
   ===================================================================== */
const OY = 300;
function hqRoom(id, name, ox, oz, def) {
  const g = new THREE.Group(); g.position.set(ox, OY, oz); g.visible = false; scene.add(g);
  const rects = def.rects, circ = def.circle;
  // marchable = le point ET ses quatre voisins à 0,4 m sont sur une dalle (n'importe laquelle) :
  // la marge ne s'applique qu'aux bords qui donnent sur le vide, pas aux raccords passerelle ↔ plateforme
  const inAny = (lx, lz) => {
    if (circ) { const r = Math.hypot(lx - circ[0], lz - circ[1]); if (r < circ[2] - 0.2 && r > (circ[3] || 0) + 0.2) return true; }
    return rects.some(([x0, x1, z0, z1]) => lx >= x0 && lx <= x1 && lz >= z0 && lz <= z1);
  };
  const walk = (lx, lz) => inAny(lx, lz) && inAny(lx + 0.4, lz) && inAny(lx - 0.4, lz) && inAny(lx, lz + 0.4) && inAny(lx, lz - 0.4);
  const room = {
    id, name, interior: true, dark: true, noFrontExit: true, music: 'entrepot', biome: 'interieur', x: ox, z: oz, y: OY, w: 160, d: 160, limX: 90, limZ: 90, group: g,
    colliders: [], boxes: [], islets: [], shape: {}, spawns: [], noItems: true, patches: [], camPitch: 0.62, camDist: 15,
    heightFn: () => OY, blocked: (x, z) => !walk(x - ox, z - oz) || room.boxes.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1), walk: (x, z) => walk(x - ox, z - oz), walkable: (x, z) => walk(x - ox, z - oz),
    toWorld: (lx, lz) => new THREE.Vector3(ox + lx, OY, oz + lz), links: [], entry: { x: ox + def.spawn[0], z: oz + def.spawn[1] }, spawnYaw: def.yaw ?? Math.PI,
    fxList: [],
  };
  room.solid = (x, z, w, d) => room.boxes.push({ x0: ox + x - w / 2, x1: ox + x + w / 2, z0: oz + z - d / 2, z1: oz + z + d / 2 });
  room.col = (x, z, r) => room.colliders.push({ x: ox + x, z: oz + z, r });
  // la caverne : paroi rocheuse, voûte, stalactites, gouffre éclairé par en dessous
  { const t = rockTex().clone(); t.needsUpdate = true; t.repeat.set(10, 3); const wallM = new THREE.MeshStandardMaterial({ map: t, color: '#6a6070', roughness: 1, side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(118, 118, 170, 40, 1, true), wallM); shell.position.y = -40; g.add(shell);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(118, 40, 14, 0, TAU, 0, Math.PI / 2), wallM); dome.scale.y = 0.45; dome.position.y = 45; g.add(dome);
    const stM = M('#3a3240', { roughness: 1 }); let s = 17; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 70; i++) { const a = R() * TAU, r = 20 + R() * 90, h = 6 + R() * 18; const c = new THREE.Mesh(new THREE.ConeGeometry(1 + R() * 2.5, h, 7), stM); c.rotation.x = Math.PI; c.position.set(Math.cos(a) * r, 46 + R() * 10 - h / 2, Math.sin(a) * r); g.add(c); }
    const abyss = new THREE.Mesh(new THREE.CircleGeometry(118, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#2a0608' })); abyss.position.y = -110; abyss.userData.noToon = true; g.add(abyss);
    for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 30 + (i % 3) * 25; glow(g, Math.cos(a) * r, -70 - (i % 4) * 8, Math.sin(a) * r, i % 2 ? '#ff2a3a' : '#3a6aff', 40, 0.45); } }
  // plateformes et passerelles (grilles métalliques sur pylônes plongeant dans le gouffre)
  const gt = gridTex().clone(); gt.needsUpdate = true; gt.repeat.set(6, 6);
  const grate = new THREE.MeshStandardMaterial({ map: gt, color: '#9aa2ad', metalness: 0.6, roughness: 0.5 }), steel = M('#4a525c', { metalness: 0.6, roughness: 0.4 }), conc = M('#5e5a62', { roughness: 0.95 });
  for (const [x0, x1, z0, z1, kind] of rects) {
    const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, narrow = Math.min(w, d) < 10;
    bx(g, w, narrow ? 0.4 : 1.6, d, narrow || kind === 'grate' ? grate : conc, cx, narrow ? -0.2 : -0.8, cz);
    if (!narrow) bx(g, w + 0.2, 0.25, d + 0.2, steel, cx, -1.7, cz);
    dressDeck(g, room, x0, x1, z0, z1, narrow, kind);
    // pylônes
    const step = narrow ? 14 : 18;
    for (let x = x0 + 1; x <= x1 - 1 + 0.01; x += Math.max(2, Math.min(step, w - 2))) for (let z = z0 + 1; z <= z1 - 1 + 0.01; z += Math.max(2, Math.min(step, d - 2))) {
      if (x > x0 + 1.5 && x < x1 - 1.5 && z > z0 + 1.5 && z < z1 - 1.5 && !narrow) continue;
      cyl(g, 0.45, 0.6, 110, steel, x, -56, z, 8);
    }
  }
  if (circ) { const ring = new THREE.Mesh(new THREE.RingGeometry(circ[3] || 0, circ[2], 64, 1).rotateX(-Math.PI / 2), grate); ring.position.set(circ[0], 0.01, circ[1]); ring.receiveShadow = true; g.add(ring); cyl(g, circ[2], circ[2] - 2, 2, conc, circ[0], -1.05, circ[1], 64); cyl(g, circ[2] - 4, 4, 100, steel, circ[0], -52, circ[1], 32); }
  // garde-corps et néons sur les bords qui donnent sur le vide (pas là où une autre passerelle se raccorde)
  const railM = M('#7a828c', { metalness: 0.7, roughness: 0.3 });
  const edge = (ax, az, bx2, bz, ox2, oz2, col) => {
    const L = Math.hypot(bx2 - ax, bz - az), n = Math.max(1, Math.round(L / 2));
    for (let i = 0; i < n; i++) {
      const t0 = i / n, t1 = (i + 1) / n, mx = ax + (bx2 - ax) * (t0 + t1) / 2, mz = az + (bz - az) * (t0 + t1) / 2;
      if (walk(mx + ox2 * 1.2, mz + oz2 * 1.2)) continue;
      const sx = ax + (bx2 - ax) * t0, sz = az + (bz - az) * t0, len = L / n, ang = Math.atan2(bx2 - ax, bz - az);
      const top = bx(g, 0.12, 0.12, len, railM, mx, 1.15, mz, ang); top.castShadow = false;
      bx(g, 0.1, 1.15, 0.1, railM, sx, 0.58, sz);
      if (i % 2 === 0) { const ne = bx(g, 0.08, 0.08, len, neon(col), mx, 0.12, mz, ang); ne.castShadow = false; ne.userData.noToon = true; }
    }
  };
  rects.forEach(([x0, x1, z0, z1], k) => { const col = k % 2 ? '#ff2a3a' : '#3a8aff'; edge(x0, z0, x1, z0, 0, -1, col); edge(x0, z1, x1, z1, 0, 1, col); edge(x0, z0, x0, z1, -1, 0, col); edge(x1, z0, x1, z1, 1, 0, col); });
  if (circ) { const n = 72; for (let i = 0; i < n; i++) { const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, r = circ[2] - 0.2; const ax = circ[0] + Math.cos(a0) * r, az = circ[1] + Math.sin(a0) * r, bx2 = circ[0] + Math.cos(a1) * r, bz = circ[1] + Math.sin(a1) * r; edge(ax, az, bx2, bz, Math.cos((a0 + a1) / 2), Math.sin((a0 + a1) / 2), i % 2 ? '#ff2a3a' : '#3a8aff'); } }
  // éclairage : néons rouges et bleus, et quelques projecteurs
  for (const [x, y, z, c, I] of def.lights) { const l = new THREE.PointLight(c, I || 260, 70, 1.5); l.position.set(x, y, z); g.add(l); glow(g, x, y, z, c, 6, 0.7); }
  const hemi = new THREE.HemisphereLight('#8a7aaa', '#3a1018', 0.9); g.add(hemi);
  dressCavern(room, def.seed || 7);
  mergeStatic(g);   // garde-corps, pylônes, poutres : des centaines de pièces fixes → quelques appels de dessin
  def.build && def.build(g, room);
  EXTRA_LANDS.push(room); ROOMS[id] = room; QG.rooms[id] = room;
  return room;
}
/** fusionne les maillages fixes qui partagent un matériau (tout ce qui est posé avant def.build : rien n'y est animé) */
function mergeStatic(g) {
  const by = new Map();
  for (const o of g.children) { if (!o.isMesh || o.userData.anim) continue; const k = o.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const geos = list.map(m => { m.updateMatrix(); const geo = m.geometry.clone().applyMatrix4(m.matrix); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); return geo.index ? geo : null; });
    if (geos.some(x => !x)) continue;
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    const mm = new THREE.Mesh(merged, list[0].material); mm.castShadow = list.some(m => m.castShadow); mm.receiveShadow = true; mm.userData = { ...list[0].userData }; g.add(mm);
    for (const m of list) { g.remove(m); m.geometry.dispose(); }
    geos.forEach(x => x.dispose());
  }
}
/* --- objets du QG --- */
function crate(g, room, x, z, s = 2, stack = 1) { const m = crate.m || (crate.m = new THREE.MeshStandardMaterial({ map: crateTex(), roughness: 0.7, metalness: 0.3 })); for (let i = 0; i < stack; i++) bx(g, s, s, s, m, x + (i % 2) * 0.1, s / 2 + i * s, z, (i % 2) * 0.15); room.solid(x, z, s * 1.15, s * 1.15); }
function container(g, room, x, z, ry, col) { const c = M(col, { metalness: 0.4, roughness: 0.5 }); const b = bx(g, 3, 3, 7.5, c, x, 1.5, z, ry); for (let k = -3; k <= 3; k += 1) bx(g, 3.08, 2.8, 0.12, M('#00000022'.slice(0, 7)), x + Math.sin(ry) * k, 1.5, z + Math.cos(ry) * k, ry); const r = Math.abs(Math.sin(ry)) > 0.5; room.solid(x, z, r ? 7.8 : 3.3, r ? 3.3 : 7.8); return b; }
function barrel(g, room, x, z, col = '#6b2fa0') { cyl(g, 0.7, 0.7, 1.9, M(col, { metalness: 0.4, roughness: 0.5 }), x, 0.95, z, 14); bx(g, 0.5, 0.05, 0.5, neon('#b6ff3a'), x, 1.92, z); room.col(x, z, 0.8); }
function banner(g, x, y, z, ry, w = 6, h = 6) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: flichteTex(), side: THREE.FrontSide, emissive: '#2a0a3a', emissiveIntensity: 0.4 })); m.position.set(x, y, z); m.rotation.y = ry; m.userData.noToon = true; g.add(m); return m; }
function desk(g, room, x, z, ry, lines) { bx(g, 3.2, 0.15, 1.6, M('#4a4f58', { metalness: 0.4 }), x, 1.15, z, ry); for (const s of [-1, 1]) bx(g, 0.12, 1.1, 1.5, M('#2a2d33'), x + Math.cos(ry) * s * 1.5, 0.55, z - Math.sin(ry) * s * 1.5, ry); screen(g, 1.4, 0.9, x + Math.sin(ry) * -0.4, 1.75, z + Math.cos(ry) * -0.4, ry, lines || ['> PROJET ZERO', '> ETAT: ACTIF', '> ...']); const r = Math.abs(Math.sin(ry)) > 0.5; room.solid(x, z, r ? 1.8 : 3.4, r ? 3.4 : 1.8); }
function tube(g, room, x, z, dex, col = '#3affb0') {
  cyl(g, 1.5, 1.6, 0.6, M('#2a2d33', { metalness: 0.6 }), x, 0.3, z, 18); cyl(g, 1.5, 1.5, 0.5, M('#2a2d33', { metalness: 0.6 }), x, 5.75, z, 18);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 5, 20, 1, true), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.35, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false })); glass.position.set(x, 3, z); glass.userData.noToon = true; g.add(glass);
  if (dex) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex), color: '#3a6a5a', transparent: true, opacity: 0.85 })); sp.position.set(x, 3, z); sp.scale.setScalar(2.4); sp.userData.noToon = true; g.add(sp); const ph = x + z; QG.fx.push((dt, t) => { sp.position.y = 3 + Math.sin(t * 0.8 + ph) * 0.25; }); }
  for (let k = 0; k < 4; k++) { const b = glow(g, x, 1, z, col, 0.4, 0.8); const ph = k / 4; QG.fx.push((dt, t) => { const q = (t * 0.3 + ph) % 1; b.position.set(x + Math.sin(k * 2 + t) * 0.6, 0.8 + q * 4.6, z + Math.cos(k * 2 + t) * 0.6); b.material.opacity = 0.8 * (1 - q); }); }
  room.col(x, z, 1.7);
}
function bunk(g, room, x, z, ry) { const fr = M('#5a616b', { metalness: 0.5 }), mat = M('#3a1460'); for (const y of [0.7, 2.4]) { bx(g, 2, 0.4, 4.2, mat, x, y, z, ry); bx(g, 2.1, 0.12, 4.3, fr, x, y - 0.25, z, ry); } for (const [a, b] of [[-0.95, -2], [0.95, -2], [-0.95, 2], [0.95, 2]]) bx(g, 0.12, 3.2, 0.12, fr, x + Math.cos(ry) * a + Math.sin(ry) * b, 1.6, z - Math.sin(ry) * a + Math.cos(ry) * b); const r = Math.abs(Math.sin(ry)) > 0.5; room.solid(x, z, r ? 4.4 : 2.3, r ? 2.3 : 4.4); }
function pipes(g, x0, x1, z, y = 7) { for (let k = 0; k < 3; k++) { const p = cyl(g, 0.35, 0.35, x1 - x0, M(k === 1 ? '#8a2a2a' : '#5a616b', { metalness: 0.6 }), (x0 + x1) / 2, y + k * 0.9, z, 10); p.rotation.z = Math.PI / 2; } }
/** les équipes de garde postées devant un ascenseur */
const LIFT_GUARDS = new Set(['q1c', 'q2d']);
/** ascenseur du QG ; dir : côté de la salle (+1 : vers +z, -1 : vers -z) */
const LIFT_POST = { dx: 4.8, dz: 2.4 };
function lift(g, room, x, z, label, dir = 1) {
  const steel = M('#5a616b', { metalness: 0.7, roughness: 0.3 });
  for (const [sx, sz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) { bx(g, 0.4, 14, 0.4, steel, x + sx, 7, z + sz); room.colliders.push({ x: room.x + x + sx, z: room.z + z + sz, r: 0.25 }); }   // montants solides
  bx(g, 6.6, 0.4, 6.6, steel, x, 14, z); bx(g, 6.2, 0.15, 6.2, M('#2a2d33', { metalness: 0.5 }), x, 0.08, z);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.6, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b6ff3a', transparent: true, opacity: 0.7 })); ring.position.set(x, 0.12, z); ring.userData.noToon = true; g.add(ring);
  const st = { ring, locked: true }; QG.fx.push((dt, t) => { ring.material.color.set(st.locked ? '#ff3a3a' : '#b6ff3a'); ring.material.opacity = 0.5 + Math.sin(t * 4) * 0.25; });
  const t = canvasTex(256, 64, (c, W, H) => { c.fillStyle = '#1a0a2e'; c.fillRect(0, 0, W, H); c.fillStyle = '#b6ff3a'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText(label, W / 2, 42); });
  const s = new THREE.Mesh(new THREE.PlaneGeometry(6, 1.5), new THREE.MeshBasicMaterial({ map: t })); s.position.set(x, 12.6, z + 3.3 * dir); if (dir < 0) s.rotation.y = Math.PI; s.userData.noToon = true; g.add(s);
  // la borne d'appel : un gros bouton lumineux et un panneau à hauteur des yeux, face à la salle
  const up = label.startsWith('↑'), lvl = label.replace(/^[↑↓]\s*/, ''), cx = x + LIFT_POST.dx, cz = z + LIFT_POST.dz * dir, ry = dir < 0 ? Math.PI : 0;
  const dark = M('#262a31', { metalness: 0.6, roughness: 0.35 });
  bx(g, 1.1, 1.3, 1.1, dark, cx, 0.65, cz); bx(g, 0.2, 3.6, 0.2, dark, cx, 1.8, cz - 0.45 * dir);
  const btnMat = new THREE.MeshBasicMaterial({ color: '#b6ff3a' }), btn = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.22, 24), btnMat);
  btn.position.set(cx, 1.42, cz); btn.userData.noToon = true; g.add(btn);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#b6ff3a', transparent: true, opacity: 0.6 })); halo.position.set(cx, 1.54, cz); halo.userData.noToon = true; g.add(halo);
  const pt = canvasTex(512, 256, (c, W, H) => {
    c.fillStyle = '#12081f'; c.fillRect(0, 0, W, H); c.strokeStyle = up ? '#5fd0ff' : '#b6ff3a'; c.lineWidth = 10; c.strokeRect(5, 5, W - 10, H - 10);
    c.textAlign = 'center'; c.fillStyle = up ? '#5fd0ff' : '#b6ff3a'; c.font = 'bold 84px sans-serif'; c.fillText(up ? '▲ MONTER' : '▼ DESCENDRE', W / 2, 100);
    c.fillStyle = '#ffffff'; c.font = 'bold 50px sans-serif'; c.fillText(lvl, W / 2, 166); c.fillStyle = '#ffd84a'; c.font = 'bold 38px sans-serif'; c.fillText('Appuie sur le bouton', W / 2, 222);
  });
  const panel = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.5), new THREE.MeshBasicMaterial({ map: pt })); panel.position.set(cx, 3.1, cz - 0.33 * dir); panel.rotation.y = ry; panel.userData.noToon = true; g.add(panel);
  room.solid(cx, cz, 1.2, 1.2);
  QG.fx.push((dt, tt) => { const c = st.locked ? '#ff3a3a' : (up ? '#5fd0ff' : '#b6ff3a'); btnMat.color.set(c); halo.material.color.set(c); const k = 1 + Math.sin(tt * 5) * 0.12; halo.scale.set(k, 1, k); halo.material.opacity = 0.45 + Math.sin(tt * 5) * 0.25; });
  return st;
}
/** les deux points d'appel d'un ascenseur (dans la cabine et à la borne), avec une portée confortable */
function liftSigns(rid, x, z, dir, o) {
  const R = ROOMS[rid];
  const mk = base => Object.defineProperties(base, Object.getOwnPropertyDescriptors(o));   // garde le « get prompt » dynamique
  return [mk({ x: R.x + x, z: R.z + z, r: 4.6 }), mk({ x: R.x + x + LIFT_POST.dx, z: R.z + z + LIFT_POST.dz * dir, r: 3.4 })];
}

/* =====================================================================
   2 bis. L'ANTRE : la caverne de lave où la foreuse débouche, devant la
   façade colossale du QG (on n'arrive pas DANS la base : on la voit d'abord)
   ===================================================================== */
const KK = new Map(), kkLoader = new GLTFLoader();
function kkSrc(path) { if (!KK.has(path)) KK.set(path, kkLoader.loadAsync(path).then(g => g.scene).catch(e => { console.warn('modèle', path, e); return null; })); return KK.get(path); }
/** pose un modèle glTF (KayKit Space Base, rochers Quaternius) ; il apparaît dès qu'il est chargé */
function kit(parent, name, x, y, z, s = 1, ry = 0, o = {}) {
  const h = new THREE.Group(); h.position.set(x, y, z); h.rotation.y = ry; h.scale.setScalar(s); parent.add(h);
  const path = name.includes('/') ? name : `assets/kaykit-space/${name}.gltf`;
  kkSrc(path).then(src => {
    if (!src) return; const c = src.clone(true);
    c.traverse(m => { if (!m.isMesh) return; m.castShadow = !o.noShadow; m.receiveShadow = true; if (o.tint || o.emissive) { m.material = m.material.clone(); if (o.tint) m.material.color.set(o.tint); if (o.emissive) { m.material.emissive = new THREE.Color(o.emissive); m.material.emissiveIntensity = o.ei ?? 0.6; } } });
    h.add(c); o.then && o.then(c);
  });
  return h;
}
const lavaTex = once(() => { const t = canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#7a1206'; g.fillRect(0, 0, W, H);
  const blob = (x, y, r, c) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) { g.save(); g.translate(dx, dy); g.fillRect(x - r, y - r, r * 2, r * 2); g.restore(); } };
  for (let i = 0; i < 90; i++) blob(Math.random() * W, Math.random() * H, 30 + Math.random() * 90, i % 3 ? 'rgba(255,120,20,.55)' : 'rgba(255,210,80,.6)');
  for (let i = 0; i < 70; i++) blob(Math.random() * W, Math.random() * H, 14 + Math.random() * 40, 'rgba(30,8,4,.75)');   // croûte sombre
  g.strokeStyle = 'rgba(255,230,140,.5)'; g.lineWidth = 2; for (let i = 0; i < 40; i++) { g.beginPath(); let x = Math.random() * W, y = Math.random() * H; g.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const basaltTex = once(() => { const t = canvasTex(256, 256, (g, W, H) => {
  g.fillStyle = '#1e1a1c'; g.fillRect(0, 0, W, H); const r = 22, hx = r * Math.sqrt(3);
  for (let row = -1; row < H / (r * 1.5) + 1; row++) for (let col = -1; col < W / hx + 1; col++) {
    const cx = col * hx + (row % 2 ? hx / 2 : 0), cy = row * r * 1.5, v = 40 + Math.random() * 28;
    g.fillStyle = `rgb(${v + 6},${v},${v - 2})`; g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); } g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(cx - 6, cy - 8, 8, 3);
  }
  for (let i = 0; i < 26; i++) { g.strokeStyle = 'rgba(255,90,20,.35)'; g.lineWidth = 1.5; g.beginPath(); let x = Math.random() * W, y = Math.random() * H; g.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (Math.random() - 0.5) * 30; y += (Math.random() - 0.5) * 30; g.lineTo(x, y); } g.stroke(); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const fortTex = once(() => { const t = canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#2a2c34'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 64) { g.fillStyle = 'rgba(0,0,0,.45)'; g.fillRect(0, y, W, 4); g.fillStyle = 'rgba(255,255,255,.05)'; g.fillRect(0, y + 4, W, 2); }
  for (let x = 0; x < W; x += 128) { g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, 0, 3, H); }
  for (let i = 0; i < 1600; i++) { const v = 30 + Math.random() * 40; g.fillStyle = `rgba(${v},${v},${v + 8},.25)`; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 14, 1); }
  for (let y = 20; y < H; y += 64) for (let x = 14; x < W; x += 32) if (Math.random() < 0.55) { const lit = Math.random() < 0.6; g.fillStyle = lit ? (Math.random() < 0.3 ? '#ff4a5a' : '#ffd8a0') : '#101218'; g.fillRect(x, y, 16, 10); }
  for (let i = 0; i < 18; i++) { const x = Math.random() * W, y = Math.random() * H * 0.6, l = 30 + Math.random() * 120; const gg = g.createLinearGradient(0, y, 0, y + l); gg.addColorStop(0, 'rgba(10,8,6,.5)'); gg.addColorStop(1, 'rgba(10,8,6,0)'); g.fillStyle = gg; g.fillRect(x, y, 4 + Math.random() * 6, l); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const flichteNeon = once(() => canvasTex(1024, 160, (g, W, H) => { g.clearRect(0, 0, W, H); g.font = 'bold 110px Orbitron, Bungee, sans-serif'; g.textAlign = 'center'; g.shadowColor = '#ff2a3a'; g.shadowBlur = 30; g.fillStyle = '#ff6a7a'; g.fillText('TEAM FLICHTE', W / 2, 120); g.shadowBlur = 0; g.fillStyle = '#ffe0e4'; g.fillText('TEAM FLICHTE', W / 2, 120); }));
const AN = { ox: 8700, oz: -3400 };
function buildAntre() {
  const ox = AN.ox, oz = AN.oz, g = new THREE.Group(); g.position.set(ox, OY, oz); g.visible = false; scene.add(g);
  const PL = [0, 34, 17];                                   // le plateau où se pose la foreuse
  const RECTS = [[-5.5, 5.5, -36, 22], [-24, 24, -50, -34]];  // la chaussée de basalte, le parvis
  const walk = (lx, lz) => Math.hypot(lx - PL[0], lz - PL[1]) < PL[2] - 0.8 || RECTS.some(([x0, x1, z0, z1]) => lx > x0 + 0.5 && lx < x1 - 0.5 && lz > z0 + 0.5 && lz < z1 - 0.5);
  const room = {
    id: 'qg0', name: 'QG Flichte · L\'antre de lave', interior: true, dark: true, noFrontExit: true, music: 'entrepot', biome: 'interieur', x: ox, z: oz, y: OY, w: 200, d: 200, limX: 100, limZ: 100, group: g,
    colliders: [], boxes: [], islets: [], shape: {}, spawns: [], noItems: true, patches: [], camPitch: 0.5, camDist: 15,
    heightFn: () => OY, blocked: (x, z) => !walk(x - ox, z - oz) || room.boxes.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1), walk: (x, z) => walk(x - ox, z - oz), walkable: (x, z) => walk(x - ox, z - oz),
    toWorld: (lx, lz) => new THREE.Vector3(ox + lx, OY, oz + lz), links: [], entry: { x: ox, z: oz + 30 }, spawnYaw: Math.PI,
  };
  room.solid = (x, z, w, d) => room.boxes.push({ x0: ox + x - w / 2, x1: ox + x + w / 2, z0: oz + z - d / 2, z1: oz + z + d / 2 });
  room.col = (x, z, r) => room.colliders.push({ x: ox + x, z: oz + z, r });
  const fx = QG.antreFx = [];
  // ---------- la caverne : paroi, voûte, stalactites
  { const t = rockTex().clone(); t.needsUpdate = true; t.repeat.set(9, 3); const wallM = new THREE.MeshStandardMaterial({ map: t, color: '#6a4a40', roughness: 1, side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(112, 112, 160, 48, 6, true), wallM); shell.position.y = 50; g.add(shell);
    { const p = shell.geometry.attributes.position; for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 7 + p.getY(i) * 0.05) * 0.05 + Math.sin(a * 17) * 0.025; p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } shell.geometry.computeVertexNormals(); }
    const dome = new THREE.Mesh(new THREE.SphereGeometry(112, 48, 14, 0, TAU, 0, Math.PI / 2), wallM); dome.scale.y = 0.5; dome.position.y = 130; g.add(dome);
    const stM = M('#2e2426', { roughness: 1 }); let s = 31; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 80; i++) { const a = R() * TAU, r = 15 + R() * 92, h = 8 + R() * 26; const c = new THREE.Mesh(new THREE.ConeGeometry(1.4 + R() * 3.5, h, 7), stM); c.rotation.x = Math.PI; c.position.set(Math.cos(a) * r, 128 + R() * 20 - h / 2 - Math.min(1, r / 112) * 30, Math.sin(a) * r); g.add(c); } }
  // ---------- le lac de lave (deux couches qui coulent en sens inverse) et sa lumière
  { const t1 = lavaTex().clone(); t1.needsUpdate = true; t1.repeat.set(7, 7); const t2 = lavaTex().clone(); t2.needsUpdate = true; t2.repeat.set(4.3, 4.3);
    const lava = new THREE.Mesh(new THREE.CircleGeometry(112, 56).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t1, emissive: '#ffffff', emissiveMap: t1, emissiveIntensity: 1.25, roughness: 0.6 })); lava.position.y = -7; lava.userData.noToon = true; g.add(lava);
    const lava2 = new THREE.Mesh(new THREE.CircleGeometry(112, 56).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: t2, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false })); lava2.position.y = -6.8; lava2.userData.noToon = true; g.add(lava2);
    fx.push((dt, t) => { t1.offset.set(t * 0.004, t * 0.011); t2.offset.set(-t * 0.009, t * 0.005); lava.material.emissiveIntensity = 1.15 + Math.sin(t * 0.8) * 0.12; });
    // chutes de lave le long des parois
    for (const [a, h, lit] of [[2.2, 90, 1], [0.95, 70, 1], [3.9, 80, 0], [5.3, 95, 0]]) {
      const tf = lavaTex().clone(); tf.needsUpdate = true; tf.repeat.set(1, 3);
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(9, h, 1, 8), new THREE.MeshBasicMaterial({ map: tf, side: THREE.DoubleSide })); fall.userData.noToon = true;
      const r = 106; fall.position.set(Math.cos(a) * r, -7 + h / 2, Math.sin(a) * r); fall.lookAt(0, fall.position.y, 0); g.add(fall);
      fx.push((dt, t) => { tf.offset.y = t * 0.35; });
      glow(g, Math.cos(a) * (r - 3), -5, Math.sin(a) * (r - 3), '#ff7a20', 26, 0.8);
      if (lit) { const L = new THREE.PointLight('#ff6a20', 240, 60, 1.6); L.position.set(Math.cos(a) * (r - 10), 2, Math.sin(a) * (r - 10)); g.add(L); }
    }
    const hemi = new THREE.HemisphereLight('#3a2a3a', '#ff5a18', 0.95); g.add(hemi);
    for (const [x, z] of [[-16, 18], [14, -26], [0, 54]]) { const L = new THREE.PointLight('#ff7a2a', 200, 46, 1.5); L.position.set(x, -2, z); g.add(L); const ph = x * 0.7 + z; fx.push((dt, t) => { L.intensity = 190 + Math.sin(t * 7 + ph) * 25 + Math.sin(t * 13 + ph) * 15; }); } }
  // ---------- le plateau, la chaussée de basalte, le parvis
  { const t = rockTex().clone(); t.needsUpdate = true; t.repeat.set(4, 2); const rockM = new THREE.MeshStandardMaterial({ map: t, color: '#8a6a5a', roughness: 1 });
    const pl = new THREE.Mesh(new THREE.CylinderGeometry(PL[2] + 0.5, PL[2] + 6, 9, 30, 2), rockM); pl.position.set(PL[0], -4.5, PL[1]); pl.receiveShadow = true; g.add(pl);
    { const p = pl.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) < 4) { const k = 1 + (Math.sin(i * 1.7) * 0.08); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } pl.geometry.computeVertexNormals(); }
    const bt = basaltTex().clone(); bt.needsUpdate = true; bt.repeat.set(1.6, 8); const basM = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.95 });
    const cw = new THREE.Mesh(new THREE.BoxGeometry(11, 9, 58), [rockM, rockM, basM, rockM, rockM, rockM]); cw.position.set(0, -4.5, -7); cw.receiveShadow = true; g.add(cw);
    const gt = gridTex().clone(); gt.needsUpdate = true; gt.repeat.set(10, 4); const plazaM = new THREE.MeshStandardMaterial({ map: gt, color: '#8a8f98', metalness: 0.5, roughness: 0.5 });
    const pz = new THREE.Mesh(new THREE.BoxGeometry(48, 9, 16), [rockM, rockM, plazaM, rockM, rockM, rockM]); pz.position.set(0, -4.5, -42); pz.receiveShadow = true; g.add(pz);
    { const ht = hazardTex().clone(); ht.needsUpdate = true; ht.repeat.set(16, 1); const st = new THREE.Mesh(new THREE.PlaneGeometry(48, 0.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ht })); st.position.set(0, 0.03, -34.6); g.add(st); }
    // des rochers bordent la chaussée (garde-fou naturel), d'autres sortent de la lave
    let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let z = -34; z < 20; z += 3.2) for (const sd of [-1, 1]) if (R() < 0.7) { const n = 1 + Math.floor(R() * 3), x = sd * (6 + R() * 0.6), zz = z + R(), sc = 0.7 + R() * 0.6; kit(g, `assets/nature/Rock_Medium_${n}.gltf`, x, -0.6, zz, sc, R() * TAU, { tint: '#6e5448' }); room.col(x, zz, 0.85 * sc); }   // rochers solides
    for (let i = 0; i < 30; i++) { const a = i / 30 * TAU + R() * 0.2, r = 30 + R() * 66, x = Math.cos(a) * r, z = Math.sin(a) * r; if ((Math.abs(x) < 14 && z > -42 && z < 56) || z < -44) continue; kit(g, `assets/nature/Rock_Medium_${1 + Math.floor(R() * 3)}.gltf`, x, -9, z, 3 + R() * 6, R() * TAU, { tint: '#7a5646' }); }
    for (let i = 0; i < 18; i++) { const a = R() * TAU, r = 20 + R() * 25; const x = Math.cos(a) * r, z = 34 + Math.sin(a) * r; if (Math.hypot(x, z - 34) < PL[2] + 3) continue; kit(g, `assets/nature/Rock_Medium_${1 + Math.floor(R() * 3)}.gltf`, x, -8.5, z, 2 + R() * 3, R() * TAU, { tint: '#7a5646' }); }
    for (const [x, z] of [[-11, 40], [12, 42], [9, 24], [-13, 26], [2, 49]]) { const sc = 1 + Math.abs(z % 3) * 0.3; kit(g, `assets/nature/Rock_Medium_${1 + (Math.abs(x) % 3)}.gltf`, x, -0.4, z, sc, x, { tint: '#8a6450' }); room.col(x, z, 0.95 * sc); }
  }
  // ---------- les braises qui montent de la lave
  { const N = 260, pos = new Float32Array(N * 3), sp = new Float32Array(N); for (let i = 0; i < N; i++) { const a = Math.random() * TAU, r = 8 + Math.random() * 95; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = -7 + Math.random() * 60; pos[i * 3 + 2] = Math.sin(a) * r; sp[i] = 1.5 + Math.random() * 3; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color: '#ffa040', size: 0.9, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); pts.userData.noToon = true; g.add(pts);
    fx.push((dt, t) => { for (let i = 0; i < N; i++) { let y = pos[i * 3 + 1] + sp[i] * dt; if (y > 60) y = -7; pos[i * 3 + 1] = y; pos[i * 3] += Math.sin(t + i) * dt * 0.4; } geo.attributes.position.needsUpdate = true; }); }
  // ---------- LA FAÇADE DU QG : un bloc d'acier taillé dans la roche
  const fz = -51, fortT = fortTex().clone(); fortT.needsUpdate = true; fortT.repeat.set(5, 2.2);
  const fortM = new THREE.MeshStandardMaterial({ map: fortT, color: '#b8bcc8', metalness: 0.55, roughness: 0.55 }), darkM = M('#1c1e24', { metalness: 0.6, roughness: 0.45 }), redN = neon('#ff2a3a'), purN = neon('#b64aff');
  { const main = bx(g, 120, 52, 34, fortM, 0, 24, fz - 17); main.receiveShadow = true;
    const t2 = fortTex().clone(); t2.needsUpdate = true; t2.repeat.set(3, 1); bx(g, 76, 20, 26, new THREE.MeshStandardMaterial({ map: t2, color: '#9aa0ae', metalness: 0.55, roughness: 0.5 }), 0, 60, fz - 22);
    bx(g, 124, 2.2, 38, darkM, 0, 51, fz - 17); bx(g, 80, 1.6, 30, darkM, 0, 70.6, fz - 22);
    // contreforts inclinés et néons verticaux
    for (let k = -4; k <= 4; k++) { if (k === 0) continue; const x = k * 13; const b = bx(g, 4.5, 50, 9, darkM, x, 23, fz + 1.2); b.rotation.x = -0.1; const n = bx(g, 0.35, 40, 0.35, k % 2 ? redN : purN, x, 24, fz + 5.6); n.rotation.x = -0.1; n.userData.noToon = true; n.castShadow = false; }
    // le portail : cadre, deux battants qui coulissent, bandes de danger, gyrophares
    bx(g, 22, 3, 6, darkM, 0, 22, fz + 2); for (const s of [-1, 1]) bx(g, 3, 22, 6, darkM, s * 9.5, 11, fz + 2);
    const ht = hazardTex().clone(); ht.needsUpdate = true; ht.repeat.set(6, 1); const hz = new THREE.MeshStandardMaterial({ map: ht });
    bx(g, 19, 1, 6.2, hz, 0, 20, fz + 2);
    const doors = []; for (const s of [-1, 1]) { const d = new THREE.Group(); d.position.set(s * 4, 0, fz + 0.8); g.add(d); bx(d, 8, 19, 1.4, M('#3a3e48', { metalness: 0.7, roughness: 0.35 }), 0, 9.5, 0); for (let y = 2; y < 19; y += 3.2) bx(d, 7.6, 0.25, 1.5, darkM, 0, y, 0); bx(d, 0.5, 19, 1.5, hz, -s * 3.8, 9.5, 0); doors.push({ d, s }); }
    QG.gate = { doors, open: 0 };
    const lampL = []; for (const s of [-1, 1]) { const b = glow(g, s * 12, 21, fz + 5.5, '#ff2020', 3.2); lampL.push(b); }
    fx.push((dt, t) => { const G2 = QG.gate; for (const { d, s } of G2.doors) d.position.x = s * (4 + G2.open * 7.6); for (const b of lampL) b.material.opacity = G2.open > 0.02 && G2.open < 0.98 ? (Math.sin(t * 12) > 0 ? 1 : 0.15) : 0.35 + Math.sin(t * 2) * 0.15; });
    room.solid(0, fz - 17, 124, 34); room.solid(-9.5, fz + 2, 3.4, 6.5); room.solid(9.5, fz + 2, 3.4, 6.5);
    // l'emblème géant et l'enseigne au néon
    const em = new THREE.Mesh(new THREE.PlaneGeometry(17, 17), new THREE.MeshStandardMaterial({ map: flichteTex(), emissive: '#ffffff', emissiveMap: flichteTex(), emissiveIntensity: 0.5 })); em.position.set(0, 36, fz + 0.15); em.userData.noToon = true; g.add(em);
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(46, 7.2), new THREE.MeshBasicMaterial({ map: flichteNeon(), transparent: true, depthWrite: false })); sg.position.set(0, 47, fz + 0.25); sg.userData.noToon = true; g.add(sg);
    fx.push((dt, t) => { sg.material.opacity = Math.random() < 0.015 ? 0.35 : 1; });
    glow(g, 0, 36, fz + 3, '#ff3a5a', 30, 0.35);
    { const L = new THREE.PointLight('#ff3a4a', 380, 70, 1.4); L.position.set(0, 26, fz + 14); g.add(L); }
    // les tours de garde et leurs projecteurs qui balaient la caverne
    for (const s of [-1, 1]) {
      const x = s * 66, z = fz - 4; cyl(g, 7, 8.5, 74, fortM, x, 30, z, 16); cyl(g, 9, 9, 3, darkM, x, 68, z, 16); for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; bx(g, 2, 3, 1, darkM, x + Math.cos(a) * 8.5, 71, z + Math.sin(a) * 8.5, -a); }
      cyl(g, 0.3, 0.3, 14, darkM, x, 77, z, 6); const tip = glow(g, x, 84.5, z, '#ff2020', 4); fx.push((dt, t) => { tip.material.opacity = Math.sin(t * 3 + s) > 0.2 ? 1 : 0.1; });
      for (let y = 8; y < 64; y += 9) { const n = bx(g, 0.3, 0.3, 0.3, redN, x + 7.2 * Math.cos(Math.PI / 2 * (1 - s)), y, z + 2); n.scale.set(1, 12, 1); }
      const head = new THREE.Group(); head.position.set(x - s * 3, 70.5, z + 6); g.add(head);
      cyl(head, 1.2, 1.6, 2.4, darkM, 0, 0, 0, 12).rotation.x = Math.PI / 2;
      const coneM = new THREE.MeshBasicMaterial({ color: '#fff2d0', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
      const beam = new THREE.Mesh(new THREE.ConeGeometry(9, 90, 24, 1, true).translate(0, -45, 0).rotateX(-Math.PI / 2), coneM); beam.userData.noToon = true; head.add(beam);
      const sl = new THREE.SpotLight('#fff2d0', 1400, 140, 0.16, 0.6, 1.2); sl.position.set(0, 0, 0); head.add(sl); const tg = new THREE.Object3D(); tg.position.set(0, 0, 60); head.add(tg); sl.target = tg;
      fx.push((dt, t) => { head.rotation.y = s * 0.35 + Math.sin(t * 0.32 + s * 1.7) * 0.75; head.rotation.x = 0.55 + Math.sin(t * 0.21 + s) * 0.18; });
    }
    // cheminées fumantes et gros conduits qui s'enfoncent dans la roche
    const smokes = [];
    for (const x of [-26, 0, 26]) { cyl(g, 2.6, 3.2, 30, darkM, x, 82, fz - 26, 14); cyl(g, 3, 3, 1.2, redN, x, 96, fz - 26, 14); for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#4a3e40', transparent: true, opacity: 0, depthWrite: false })); s.userData = { noToon: true, t: i / 6, x }; g.add(s); smokes.push(s); } }
    fx.push((dt) => { for (const s of smokes) { const u = s.userData; u.t = (u.t + dt * 0.12) % 1; s.position.set(u.x + Math.sin(u.t * 5) * 2, 98 + u.t * 26, fz - 26 + u.t * 6); s.scale.setScalar(5 + u.t * 16); s.material.opacity = Math.sin(u.t * Math.PI) * 0.5; } });
    for (const s of [-1, 1]) for (const [y, r] of [[18, 1.8], [30, 1.3]]) { const p = cyl(g, r, r, 46, M('#5a5048', { metalness: 0.6, roughness: 0.5 }), s * 82, y, fz - 6, 14); p.rotation.z = Math.PI / 2; for (let k = 0; k < 4; k++) { const c = cyl(g, r + 0.25, r + 0.25, 0.6, darkM, s * (64 + k * 11), y, fz - 6, 14); c.rotation.z = Math.PI / 2; } }
  }
  // ---------- les équipements de la Team Flichte sur le parvis (KayKit Space Base)
  kit(g, 'cargodepot_B', -18, 0, -43, 4.5, Math.PI / 2, { tint: '#7a7f8c' }); room.solid(-18, -43, 9.5, 9.5);
  kit(g, 'cargodepot_C', 18, 0, -43, 4.5, -Math.PI / 2, { tint: '#7a7f8c' }); room.solid(18, -43, 9.5, 9.5);
  kit(g, 'containers_A', -9, 0, -38, 4.5, 0.3); room.solid(-9, -38, 2.6, 2.6); kit(g, 'containers_C', 9.5, 0, -39, 4.5, -0.4); room.solid(9.5, -39, 2.6, 2.6);
  kit(g, 'cargo_A_stacked', -22, 0, -36.5, 3, 0.2); room.solid(-22, -36.5, 3, 3); kit(g, 'cargo_B_stacked', 22, 0, -36.5, 3, -0.3); room.solid(22, -36.5, 3, 3);
  for (const [x, z] of [[-23, -48], [23, -48], [-5, -35], [5, -35]]) { kit(g, 'lights', x, 0, z, 4); glow(g, x, 4.2, z, '#fff0c0', 3, 0.8); room.col(x, z, 0.8); }
  // des derricks de forage sur des îlots de roche, au milieu de la lave
  for (const [x, z, ry] of [[-38, -14, 0.4], [40, -4, -0.6], [-46, 22, 1.2]]) {
    const isl = new THREE.Mesh(new THREE.CylinderGeometry(7, 10, 10, 9), new THREE.MeshStandardMaterial({ map: rockTex(), color: '#6a5048', roughness: 1 })); isl.position.set(x, -6, z); g.add(isl);
    kit(g, 'drill_structure', x, -1, z, 5, ry, { tint: '#8a8f9c' }); const b = glow(g, x, 10.5, z, '#ff2020', 2.5); fx.push((dt, t) => { b.material.opacity = Math.sin(t * 2.5 + x) > 0 ? 1 : 0.2; });
  }
  kit(g, 'structure_tall', -30, -1, -34, 5, 0.2, { tint: '#6a6f7c' }); kit(g, 'structure_tall', 32, -1, -32, 5, -0.3, { tint: '#6a6f7c' });
  // ---------- le quai de la foreuse sur le plateau : balises, caisses de Toji
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU; const b = glow(g, PL[0] + Math.cos(a) * 15.5, 0.4, PL[1] + Math.sin(a) * 15.5, '#ffb030', 1.3); fx.push((dt, t) => { b.material.opacity = 0.35 + Math.max(0, Math.sin(t * 3 - k * 0.6)) * 0.65; }); }
  // la foreuse de Toji, garée là (elle remplace l'ancien quai du hall)
  const fo = makeForeuse(); fo.position.set(-8, 0, 37); fo.rotation.y = 0.15; g.add(fo); QG.dockForeuse = fo; room.solid(-8, 37, 6, 11);
  for (const [lz, r] of [[-3, 3], [-1.5, 3], [0, 3], [1.5, 3], [3, 3], [-5.5, 1.7], [-7, 1.2], [-8.5, 0.6]]) room.col(-8 + Math.sin(0.15) * lz, 37 + Math.cos(0.15) * lz, r);   // chenilles et foret : solides, de biais comme la foreuse
  QG.dockAt = { x: -8, z: 37, ry: 0.15 };
  room.fxList = [];
  EXTRA_LANDS.push(room); ROOMS.qg0 = room; QG.rooms.qg0 = room;
  return room;
}

/* --- les trois niveaux --- */
/* =====================================================================
   2 ter. L'HABILLAGE DU QG : tôles, faisceaux, brume du gouffre,
   façades taillées dans la roche, machines qui travaillent
   ===================================================================== */
const plateTex = once(() => { const t = canvasTex(256, 256, (g, W, H) => {
  g.fillStyle = '#4a4e57'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 ? 8 : 0; x < W; x += 16) { g.save(); g.translate(x + 4, y + 4); g.rotate((y / 16) % 2 ? 0.8 : -0.8); g.fillStyle = 'rgba(255,255,255,.10)'; g.fillRect(-4, -1, 8, 2.5); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(-4, 1.5, 8, 1.2); g.restore(); }
  g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, 0, W, 3); g.fillRect(0, 0, 3, H);
  g.fillStyle = 'rgba(255,255,255,.08)'; g.fillRect(0, 3, W, 1); g.fillRect(3, 0, 1, H);
  for (const [x, y] of [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10], [W / 2, 10], [10, H / 2]]) { g.fillStyle = '#2a2d33'; g.beginPath(); g.arc(x, y, 3, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.arc(x - 1, y - 1, 1.2, 0, TAU); g.fill(); }
  for (let i = 0; i < 14; i++) { const x = Math.random() * W, y = Math.random() * H, r = 10 + Math.random() * 30; const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(10,8,12,.35)'); gr.addColorStop(1, 'rgba(10,8,12,0)'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return t; });
const chaseTex = once(() => { const t = canvasTex(128, 8, (g, W, H) => { g.clearRect(0, 0, W, H); const gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.75, 'rgba(255,255,255,.3)'); gr.addColorStop(1, 'rgba(255,255,255,1)'); g.fillStyle = gr; g.fillRect(0, 2, W, 4); for (let x = 8; x < W; x += 16) { g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x - 2, 1, 4, 6); } }); t.wrapS = THREE.RepeatWrapping; return t; });
const beamTex = once(() => canvasTex(8, 128, (g, W, H) => { const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,.95)'); gr.addColorStop(0.45, 'rgba(255,255,255,.32)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); }));
const mistTex = once(() => { const t = canvasTex(256, 256, (g, W, H) => { g.clearRect(0, 0, W, H); for (let i = 0; i < 60; i++) { const x = Math.random() * W, y = Math.random() * H, r = 20 + Math.random() * 60; for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r); gr.addColorStop(0, 'rgba(255,255,255,.22)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const ledTex = once(() => { const t = canvasTex(64, 128, (g, W, H) => { g.fillStyle = '#0b0d12'; g.fillRect(0, 0, W, H); for (let y = 6; y < H; y += 8) { g.fillStyle = '#1a1d24'; g.fillRect(3, y - 3, W - 6, 6); for (let x = 8; x < W - 4; x += 7) if (Math.random() < 0.55) { g.fillStyle = ['#3aff8a', '#3aff8a', '#5ab0ff', '#ffb43a', '#ff3a4a'][Math.floor(Math.random() * 5)]; g.fillRect(x, y - 1, 3, 2); } } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; return t; });
const energyTex = once(() => { const t = canvasTex(64, 256, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); for (let i = 0; i < 26; i++) { const y = Math.random() * H, h = 6 + Math.random() * 40, gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, `rgba(255,255,255,${0.35 + Math.random() * 0.6})`); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(Math.random() * W * 0.8, y, 4 + Math.random() * 20, h); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const hexTex = once(() => { const t = canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#000'; g.fillRect(0, 0, W, H); const r = 18, hx = r * Math.sqrt(3); g.lineWidth = 2;
  for (let row = -1; row < H / (r * 1.5) + 1; row++) for (let col = -1; col < W / hx + 1; col++) { const cx = col * hx + (row % 2 ? hx / 2 : 0), cy = row * r * 1.5, lit = Math.random(); g.strokeStyle = `rgba(255,255,255,${0.25 + lit * 0.5})`; g.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; g.lineTo(cx + Math.cos(a) * (r - 2), cy + Math.sin(a) * (r - 2)); } g.closePath(); g.stroke(); if (lit > 0.86) { g.fillStyle = 'rgba(255,255,255,.35)'; g.fill(); } }
}); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const runeTex = once(() => canvasTex(1024, 1024, (g, W, H) => { g.clearRect(0, 0, W, H); const c = W / 2; g.strokeStyle = '#fff'; g.fillStyle = '#fff'; g.lineCap = 'round';
  const circ = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(c, c, r, 0, TAU); g.stroke(); };
  circ(500, 6); circ(486, 2); circ(400, 3); circ(300, 5); circ(288, 2);
  for (let i = 0; i < 120; i++) { const a = i / 120 * TAU, l = i % 5 ? 10 : 26; g.lineWidth = i % 5 ? 2 : 4; g.beginPath(); g.moveTo(c + Math.cos(a) * 486, c + Math.sin(a) * 486); g.lineTo(c + Math.cos(a) * (486 - l), c + Math.sin(a) * (486 - l)); g.stroke(); }
  g.lineWidth = 3; for (let k = 0; k < 2; k++) { g.beginPath(); for (let i = 0; i <= 3; i++) { const a = k * Math.PI / 3 + i / 3 * TAU - Math.PI / 2; g[i ? 'lineTo' : 'moveTo'](c + Math.cos(a) * 400, c + Math.sin(a) * 400); } g.stroke(); }
  g.font = 'bold 34px Orbitron, Bungee, sans-serif'; g.textAlign = 'center'; const txt = 'PROJET ZÉRO ✦ ORBE ROUGE ✦ ORBE BLEU ✦ LE TRIO ORIGINEL ✦ TEAM FLICHTE ✦ '; const R0 = 445;
  for (let i = 0; i < txt.length; i++) { const a = i / txt.length * TAU - Math.PI / 2; g.save(); g.translate(c + Math.cos(a) * R0, c + Math.sin(a) * R0); g.rotate(a + Math.PI / 2); g.fillText(txt[i], 0, 12); g.restore(); }
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; g.lineWidth = 3; g.beginPath(); g.arc(c + Math.cos(a) * 350, c + Math.sin(a) * 350, 30, 0, TAU); g.stroke(); g.beginPath(); g.arc(c + Math.cos(a) * 350, c + Math.sin(a) * 350, 10, 0, TAU); g.fill(); }
}));
const additive = (map, col, op) => new THREE.MeshBasicMaterial({ map, color: col, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
function fxOf(room, fn) { room.fxList.push(fn); }
/** faisceau de lumière volumétrique (cône additif, la pointe à l'origine, il s'évase vers le bas) */
function beam(p, x, y, z, len, r, col, op = 0.2) { const m = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.1, r, len, 24, 1, true).translate(0, -len / 2, 0), additive(beamTex(), col, op)); m.position.set(x, y, z); m.userData.noToon = true; m.userData.noFloor = true; p.add(m); return m; }
function pool(p, x, y, z, s, col, op = 0.3) { const m = new THREE.Mesh(new THREE.PlaneGeometry(s, s).rotateX(-Math.PI / 2), additive(glowTex, col, op)); m.position.set(x, y, z); m.userData.noToon = true; m.userData.noFloor = true; p.add(m); return m; }
function lamp(g, x, z, h = 15, col = '#ffe9c8', r = 5) {
  const hs = bx(g, 2.4, 0.6, 1.3, M('#22252b', { metalness: 0.7, roughness: 0.35 }), x, h, z); hs.castShadow = false;
  const l = bx(g, 2, 0.08, 1, neon(col), x, h - 0.32, z); l.castShadow = false;
  const w = cyl(g, 0.05, 0.05, 30, M('#111216'), x, h + 15, z, 4); w.castShadow = false;
  beam(g, x, h - 0.35, z, h - 0.35, r, col, 0.13); pool(g, x, 0.04, z, r * 2.8, col, 0.22); glow(g, x, h - 0.5, z, col, 3, 0.7);
}
/** gyrophare tournant */
function beacon(room, p, x, y, z, col = '#ffae1a', sp = 3.2) {
  cyl(p, 0.36, 0.42, 0.3, M('#22252b', { metalness: 0.6 }), x, y, z, 12).castShadow = false;
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 8), neon(col)); bulb.position.set(x, y + 0.35, z); bulb.userData.noToon = true; p.add(bulb);
  const piv = new THREE.Group(); piv.position.set(x, y + 0.35, z); p.add(piv);
  for (const s of [1, -1]) { const b = beam(piv, 0, 0, 0, 8, 2, col, 0.2); b.rotation.z = s * Math.PI / 2; }
  const gl = glow(p, x, y + 0.35, z, col, 2.6, 0.8); const ph = x * 0.37 + z * 0.11;
  fxOf(room, (dt, t) => { piv.rotation.y = t * sp + ph; gl.material.opacity = 0.55 + Math.sin(t * sp * 2 + ph) * 0.3; });
  return piv;
}
/** évent : de temps en temps, un jet de vapeur */
function vent(room, x, z, ph = 0) {
  const g = room.group, d = cyl(g, 0.9, 0.95, 0.1, M('#1a1c22', { metalness: 0.7, roughness: 0.4 }), x, 0.05, z, 16); d.castShadow = false;
  for (let k = -2; k <= 2; k++) { const s = bx(g, 1.5, 0.04, 0.12, M('#0a0b0e'), x, 0.11, z + k * 0.3); s.castShadow = false; }
  const puffs = []; for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#cfcad8', transparent: true, opacity: 0, depthWrite: false })); s.userData.noToon = true; s.position.set(x, 0, z); g.add(s); puffs.push({ s, k: i / 10, live: false }); }
  fxOf(room, (dt, t) => { const on = ((t * 0.18 + ph) % 1) < 0.3; for (const P of puffs) { P.k += dt * 0.85; if (P.k >= 1) { P.k -= 1; P.live = on; } const k = P.k; P.s.position.set(x + Math.sin(k * 5 + ph) * 0.6 * k, 0.3 + k * 7.5, z + Math.cos(k * 4 + ph) * 0.5 * k); P.s.scale.setScalar(0.8 + k * 4.5); P.s.material.opacity = P.live ? 0.5 * (1 - k) : 0; } });
}
/** poussières, étincelles : un nuage de points qui monte doucement */
function motes(room, n, cx, cz, sx, y0, y1, sz, col, size, speed) {
  const pos = new Float32Array(n * 3), sp = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = cx + (Math.random() - 0.5) * sx; pos[i * 3 + 1] = y0 + Math.random() * (y1 - y0); pos[i * 3 + 2] = cz + (Math.random() - 0.5) * sz; sp[i] = 0.4 + Math.random() * 0.8; }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: glowTex, color: col, size, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false })); pts.userData.noToon = true; pts.frustumCulled = false; room.group.add(pts);
  fxOf(room, (dt, t) => { for (let i = 0; i < n; i++) { pos[i * 3 + 1] += sp[i] * dt * speed; pos[i * 3] += Math.sin(t * 0.4 + i) * dt * 0.2; if (pos[i * 3 + 1] > y1) pos[i * 3 + 1] = y0; } geo.attributes.position.needsUpdate = true; });
  return pts;
}
function mist(room, y, col, op, sp, rep = 3) { const t = mistTex().clone(); t.needsUpdate = true; t.repeat.set(rep, rep); const m = new THREE.Mesh(new THREE.CircleGeometry(116, 40).rotateX(-Math.PI / 2), additive(t, col, op)); m.position.y = y; m.userData.noToon = true; room.group.add(m); fxOf(room, (dt, tt) => { t.offset.set(tt * sp, tt * sp * 0.6); }); return m; }
/** arcs électriques : des segments brisés, régénérés plusieurs fois par seconde */
function arcs(room, pairs, col = '#bfe4ff', rate = 0.07, keep = 0.55) {
  const N = 10, segs = pairs.length * N, pos = new Float32Array(segs * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const L = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })); L.userData.noToon = true; L.frustumCulled = false; room.group.add(L);
  let acc = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), q = new THREE.Vector3(), prev = new THREE.Vector3();
  fxOf(room, (dt) => { acc -= dt; if (acc > 0) return; acc = rate; let o = 0;
    for (const pr of pairs) { const [A0, B0] = typeof pr === 'function' ? pr() : pr; a.copy(A0); b.copy(B0); const on = Math.random() < keep, j = a.distanceTo(b) * 0.09; prev.copy(a);
      for (let i = 1; i <= N; i++) { q.lerpVectors(a, b, i / N); if (i < N) q.add(new THREE.Vector3((Math.random() - 0.5) * j, (Math.random() - 0.5) * j, (Math.random() - 0.5) * j)); if (on) { pos.set([prev.x, prev.y, prev.z, q.x, q.y, q.z], o); } else pos.fill(0, o, o + 6); o += 6; prev.copy(q); } }
    geo.attributes.position.needsUpdate = true; });
  return L;
}
/** le sol des plateformes : tôle larmée, bandes de danger, néon sous la tranche ; chemins lumineux sur les passerelles */
function dressDeck(g, room, x0, x1, z0, z1, narrow, kind) {
  const w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  if (narrow) {
    const long = d > w, L = long ? d : w;
    for (const s of [-1, 1]) { const t = chaseTex().clone(); t.needsUpdate = true; t.repeat.set(L / 3, 1); (QG.chase || (QG.chase = [])).push(t);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.22).rotateX(-Math.PI / 2), additive(t, s > 0 ? '#ff3a4a' : '#3a9aff', 0.9)); if (long) m.rotation.y = Math.PI / 2;
      m.position.set(long ? cx + s * (w / 2 - 0.35) : cx, 0.03, long ? cz : cz + s * (d / 2 - 0.35)); m.userData.noToon = true; m.userData.noFloor = true; g.add(m); }
    return;
  }
  if (kind !== 'grate') { const t = plateTex().clone(); t.needsUpdate = true; t.repeat.set(w / 6, d / 6);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, color: '#c4c8d2', roughness: 0.5, metalness: 0.55 })); top.position.set(cx, 0.015, cz); top.receiveShadow = true; top.userData.noFloor = true; g.add(top); }
  const hz = (L, x, z, ry) => { const t = hazardTex().clone(); t.needsUpdate = true; t.repeat.set(L / 2.4, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 0.6).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.position.set(x, 0.025, z); m.rotation.y = ry; m.receiveShadow = true; m.userData.noFloor = true; g.add(m); };
  hz(w - 1, cx, z0 + 0.7, 0); hz(w - 1, cx, z1 - 0.7, 0); hz(d - 2.2, x0 + 0.7, cz, Math.PI / 2); hz(d - 2.2, x1 - 0.7, cz, Math.PI / 2);
  const col = (Math.round(cx + cz) & 1) ? '#ff2a3a' : '#3a8aff';
  for (const [L, x, z, ry] of [[w, cx, z0 - 0.12, 0], [w, cx, z1 + 0.12, 0], [d, x0 - 0.12, cz, Math.PI / 2], [d, x1 + 0.12, cz, Math.PI / 2]]) { const s = bx(g, L, 0.14, 0.14, neon(col), x, -1.5, z, ry); s.castShadow = false; s.userData.noToon = true; }
}
/** la caverne : façades éclairées taillées dans la roche, poutres, câbles, brume et étincelles du gouffre */
function dressCavern(room, seed) {
  const g = room.group, R = 96, N = 18, steel = M('#2c3038', { metalness: 0.7, roughness: 0.45 });
  const ft = fortTex().clone(); ft.needsUpdate = true; ft.repeat.set(1, 1.6);
  const facade = new THREE.MeshStandardMaterial({ map: ft, emissiveMap: ft, emissive: '#ffffff', emissiveIntensity: 0.6, roughness: 0.85 });
  for (let k = 0; k < N; k++) {
    const a = k / N * TAU, x = Math.cos(a) * R, z = Math.sin(a) * R;
    const c = bx(g, 2.6, 160, 2.6, steel, x, -50, z, -a); c.castShadow = false;
    const st = bx(g, 0.3, 160, 0.3, neon(k % 2 ? '#ff2a3a' : '#3a8aff'), Math.cos(a) * (R - 1.4), -50, Math.sin(a) * (R - 1.4), -a); st.castShadow = false; st.userData.noToon = true;
    const a2 = (k + 0.5) / N * TAU, w = 2 * R * Math.sin(Math.PI / N) - 2.8;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, 70), facade); f.position.set(Math.cos(a2) * (R + 0.8), -22 + (k % 3) * 7, Math.sin(a2) * (R + 0.8)); f.lookAt(0, f.position.y, 0); f.userData.noToon = true; g.add(f);
  }
  for (const y of [-40, -8, 16, 30]) { const ring = new THREE.Mesh(new THREE.TorusGeometry(R - 0.6, 0.7, 6, 72), steel); ring.rotation.x = Math.PI / 2; ring.position.y = y; g.add(ring); }
  // les câbles qui pendent de la voûte
  { const m = M('#121318', { roughness: 0.6 }); let s = seed; const Rn = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 12; i++) { const a = Rn() * TAU, b = a + 0.5 + Rn() * 1.4, r1 = 62 + Rn() * 32, r2 = 62 + Rn() * 32, y = 26 + Rn() * 12;
      const P0 = V3(Math.cos(a) * r1, y, Math.sin(a) * r1), P1 = V3(Math.cos(b) * r2, y + (Rn() - 0.5) * 6, Math.sin(b) * r2), mid = P0.clone().lerp(P1, 0.5); mid.y -= 10 + Rn() * 12;
      const c = new THREE.Mesh(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(P0, mid, P1), 24, 0.18 + Rn() * 0.22, 5), m); c.userData.noToon = true; g.add(c); } }
  // le gouffre : deux nappes de brume (rouge, bleue) et des étincelles qui remontent
  mist(room, -30, '#ff3a4a', 0.32, 0.004); mist(room, -55, '#3a6aff', 0.32, -0.003, 2);
  motes(room, 160, 0, 0, 200, -90, -2, 200, '#ff6a2a', 0.55, 5);
  motes(room, 260, 0, -4, 96, 0.5, 22, 96, '#ffd2a8', 0.22, 0.35);
}

/* --- NIVEAU -1 : le hall industriel au travail --- */
function decoQ1(g, room) {
  const yel = M('#f2c11a', { metalness: 0.5, roughness: 0.4 }), dk = M('#262930', { metalness: 0.65, roughness: 0.4 });
  // les dépôts et cargaisons (KayKit Space Base)
  kit(g, 'cargodepot_B', -20, 0, -39.5, 4, Math.PI / 2, { tint: '#8a8f9c' }); room.solid(-20, -39.5, 8.4, 8.4);
  kit(g, 'containers_B', 19, 0, -39, 9, 0.3); room.solid(19, -39, 5.6, 5.6);
  kit(g, 'cargo_A_stacked', 11.5, 0, -43.5, 3, 0.4); room.solid(11.5, -43.5, 3, 3);
  kit(g, 'cargo_B_stacked', -11.5, 0, -43.5, 3, -0.2); room.solid(-11.5, -43.5, 3, 3);
  kit(g, 'spacetruck_large', -12, 0.1, 31, 5, 0, { tint: '#9aa0ac' }); room.solid(-12, 31, 3.4, 6);
  kit(g, 'spacetruck_trailer', -12, 0.1, 37, 5, 0); room.solid(-12, 37, 2.4, 5);
  kit(g, 'structure_low', 38, 0, -12, 3.2, 0.2, { tint: '#6a6f7c' }); room.solid(38, -12, 5.6, 5.6);
  // marquage au sol
  { const t = canvasTex(512, 256, (c, W, H) => { c.clearRect(0, 0, W, H); c.font = 'bold 150px Orbitron, Bungee, sans-serif'; c.textAlign = 'center'; c.fillStyle = 'rgba(242,193,26,.8)'; c.fillText('B1', W / 2, 160); c.font = 'bold 34px sans-serif'; c.fillText('HALL INDUSTRIEL · QUAI 3', W / 2, 222); });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(10, 5).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.8 })); m.position.set(7, 0.035, 28); m.userData.noFloor = true; g.add(m); }
  // le pont roulant : il parcourt tout le hall avec un conteneur suspendu
  { const Y0 = 18;
    for (const sx of [-1, 1]) { bx(g, 0.9, 1.2, 86, dk, sx * 13, Y0, -3).castShadow = false; for (const z of [-44, -20, 10, 39]) { cyl(g, 0.6, 0.8, 130, dk, sx * 13, Y0 - 65, z, 8).castShadow = false; bx(g, 1.6, 0.25, 1.6, yel, sx * 13, 0.12, z); } room.col(sx * 13, 39, 1); room.col(sx * 13, -44, 1); }
    const cr = new THREE.Group(); g.add(cr); bx(cr, 27.5, 1.4, 1.6, yel, 0, Y0 + 1.2, 0); for (const sx of [-1, 1]) bx(cr, 1.8, 1.8, 4.2, yel, sx * 13, Y0 + 1.1, 0);
    { const t = hazardTex().clone(); t.needsUpdate = true; t.repeat.set(10, 1); const hs = new THREE.Mesh(new THREE.PlaneGeometry(26, 0.6), new THREE.MeshStandardMaterial({ map: t })); hs.position.set(0, Y0 + 1.2, 0.81); cr.add(hs); const hs2 = hs.clone(); hs2.rotation.y = Math.PI; hs2.position.z = -0.81; cr.add(hs2); }
    const tr = new THREE.Group(); cr.add(tr); bx(tr, 2.8, 1.4, 2.6, dk, 0, Y0 + 0.1, 0);
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) cyl(tr, 0.05, 0.05, 3.4, M('#0e0f12'), a * 0.9, Y0 - 2.3, b * 2.6, 4).castShadow = false;
    const box = bx(tr, 3, 3, 7.5, M('#6b2fa0', { metalness: 0.45, roughness: 0.45 }), 0, Y0 - 5.5, 0); box.castShadow = false;
    for (let k = -3; k <= 3; k++) bx(tr, 3.1, 2.8, 0.12, M('#4a1e70', { metalness: 0.4 }), 0, Y0 - 5.5, k).castShadow = false;
    beam(tr, 0, Y0 - 7.1, 0, Y0 - 7.1, 3.2, '#ffd27a', 0.1); beacon(room, cr, 13, Y0 + 2, 0); beacon(room, cr, -13, Y0 + 2, 0);
    fxOf(room, (dt, t) => { cr.position.z = -3 + Math.sin(t * 0.11) * 31; tr.position.x = Math.sin(t * 0.23) * 8; tr.rotation.y = Math.sin(t * 0.17) * 0.12; });
  }
  // le tapis roulant de l'entrepôt : les caisses partent… dans le gouffre
  { const x0 = -27.5, x1 = -44, z = -7, len = x0 - x1, cxm = (x0 + x1) / 2;
    bx(g, len, 0.85, 1.5, dk, cxm, 0.42, z); for (let x = x1 + 1; x < x0; x += 3) bx(g, 0.25, 0.85, 1.7, yel, x, 0.42, z);
    const bt = canvasTex(64, 16, (c, W, H) => { c.fillStyle = '#16171b'; c.fillRect(0, 0, W, H); c.fillStyle = '#2c2e35'; for (let x = 0; x < W; x += 8) c.fillRect(x, 0, 4, H); }); bt.wrapS = THREE.RepeatWrapping; bt.repeat.set(len / 0.8, 1);
    const belt = new THREE.Mesh(new THREE.PlaneGeometry(len, 1.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: bt, roughness: 0.9 })); belt.position.set(cxm, 0.86, z); g.add(belt); room.solid(cxm, z, len, 1.7);
    const cm = new THREE.MeshStandardMaterial({ map: crateTex(), roughness: 0.7, metalness: 0.3 }), crates = [];
    for (let i = 0; i < 5; i++) { const c = bx(g, 1.25, 1.25, 1.25, cm, x0, 1.5, z); crates.push({ c, x: x0 - i * (len / 5), vy: 0, y: 1.5 }); }
    beacon(room, g, x1 + 0.4, 1.1, z + 1.1, '#ff5a1a', 4.5); room.col(x1 + 0.4, z + 1.1, 0.4);
    fxOf(room, (dt, t) => { bt.offset.x += dt * 1.6 / 0.8 * 0.5; for (const C of crates) { if (C.x > x1) { C.x -= dt * 1.6; C.y = 1.5; C.vy = 0; } else { C.x -= dt * 1.2; C.vy -= 22 * dt; C.y += C.vy * dt; C.c.rotation.z += dt * 2; if (C.y < -45) { C.x = x0 + 0.5; C.y = 1.5; C.vy = 0; C.c.rotation.z = 0; } } C.c.position.set(C.x, C.y, z); C.c.scale.setScalar(C.x > x0 - 0.6 ? Math.max(0.05, (x0 + 0.5 - C.x) / 1.1) : 1); } });
  }
  // le chariot de la baie est, en va-et-vient (on ne passe pas à travers)
  { const h = new THREE.Group(); h.position.set(34.5, 0.1, 0); g.add(h); kit(h, 'spacetruck', 0, 0, 0, 6, 0, { tint: '#d8c070' }); const cl = { x: room.x + 34.5, z: room.z, r: 2.4 }; room.colliders.push(cl); beacon(room, h, 0, 3.4, 0, '#ffae1a', 5);
    fxOf(room, (dt, t) => { const k = 0.5 - 0.5 * Math.cos(t * 0.35), zz = -11 + k * 12; h.position.z = zz; cl.z = room.z + zz; }); }
  // le robot soudeur
  { const x = 43, z = -3, base = cyl(g, 0.9, 1.1, 0.8, dk, x, 0.4, z, 16), arm = new THREE.Group(); arm.position.set(x, 0.8, z); g.add(arm); room.col(x, z, 1.4);
    const s1 = new THREE.Group(); s1.position.y = 0.4; arm.add(s1); bx(s1, 0.5, 3, 0.5, yel, 0, 1.5, 0); const s2 = new THREE.Group(); s2.position.y = 3; s1.add(s2); cyl(s2, 0.35, 0.35, 0.6, dk, 0, 0, 0, 10).rotation.z = Math.PI / 2; bx(s2, 0.4, 0.4, 2.6, yel, 0, 0, 1.3); const tip = glow(s2, 0, -0.2, 2.7, '#bfe4ff', 1.2, 1);
    const pl = new THREE.PointLight('#8ab8ff', 0, 14, 2); pl.position.set(x - 1.5, 2, z); g.add(pl); const wp = new THREE.Vector3();
    fxOf(room, (dt, t) => { arm.rotation.y = -Math.PI / 2 + Math.sin(t * 0.5) * 0.6; s1.rotation.x = 0.35 + Math.sin(t * 0.7) * 0.15; s2.rotation.x = 0.6 + Math.sin(t * 0.9) * 0.2; const weld = Math.sin(t * 1.3) > 0.2, fl = weld ? 0.4 + Math.random() * 0.6 : 0; tip.material.opacity = fl; tip.scale.setScalar(0.6 + fl * 1.6); pl.intensity = fl * 60;
      if (weld && Math.random() < 0.35) { tip.getWorldPosition(wp); sparkle(wp, 0.5, '#ffd27a', 2, 2.5); } }); }
  // éclairage du hall
  for (const [x, z] of [[-6, 31], [8, 33], [-16, -30], [16, -30], [24, -12], [24, 3], [-36, 3], [-21, 6]]) lamp(g, x, z, 15);
  vent(room, -19, 20, 0.1); vent(room, 22, -25, 0.5); vent(room, 17, 4, 0.8);
  beacon(room, g, 3.2, 14.3, -37.8, '#ff3a2a');
}
/* --- NIVEAU -2 : laboratoires, serveurs, drones, bobines Tesla --- */
function decoQ2(g, room) {
  const dk = M('#23262d', { metalness: 0.7, roughness: 0.35 });
  // la baie de serveurs (ouest)
  { const lt = ledTex(), racks = [];
    for (let i = 0; i < 6; i++) { const x = -37 + i * 2.2; bx(g, 2, 3.6, 1.2, dk, x, 1.8, -7.1); const t = lt.clone(); t.needsUpdate = true; t.repeat.set(1, 1); t.offset.set(i * 0.31, i * 0.17); const f = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 3.2), new THREE.MeshBasicMaterial({ map: t })); f.position.set(x, 1.85, -6.49); f.userData.noToon = true; g.add(f); racks.push(t); bx(g, 2, 0.1, 1.25, neon('#3a8aff'), x, 3.62, -7.1).castShadow = false; }
    room.solid(-31.5, -7.1, 13.4, 1.4);
    fxOf(room, (dt, t) => { racks.forEach((tx, i) => { tx.offset.x = (Math.floor(t * 4 + i * 1.7) * 0.137) % 1; }); }); }
  // l'hologramme d'ADN (laboratoires)
  { const x = -34, z = 1.5, H = new THREE.Group(); H.position.set(x, 1, z); g.add(H); cyl(g, 1.4, 1.6, 0.5, dk, x, 0.25, z, 20); const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.08, 6, 32), neon('#3affd0')); ring.rotation.x = Math.PI / 2; ring.position.set(x, 0.52, z); g.add(ring);
    const sm = new THREE.MeshBasicMaterial({ color: '#7dffe0', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }), rm = new THREE.MeshBasicMaterial({ color: '#3a9aff', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }), bg = new THREE.SphereGeometry(0.13, 8, 6);
    for (let i = 0; i < 22; i++) { const y = 0.2 + i * 0.2, a = i * 0.55; for (const s of [0, Math.PI]) { const b = new THREE.Mesh(bg, sm); b.position.set(Math.cos(a + s) * 0.8, y, Math.sin(a + s) * 0.8); H.add(b); } if (i % 2 === 0) { const r = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.04, 0.04), rm); r.position.y = y; r.rotation.y = -a; H.add(r); } }
    H.traverse(o => o.userData.noToon = true); beam(g, x, 0.6, z, 5.5, 1.8, '#3affd0', 0.12).rotation.x = Math.PI; glow(g, x, 3, z, '#3affd0', 6, 0.35); room.col(x, z, 1.7);
    fxOf(room, (dt, t) => { H.rotation.y = t * 0.8; }); }
  // la salle d'expérience : quatre bobines Tesla qui crachent des éclairs sur le générateur
  { const cx = -28, cz = -25, core = V3(cx, 4, cz), tops = [];
    for (const [x, z] of [[-39, -33], [-17, -33], [-39, -17], [-17, -17]]) { cyl(g, 0.9, 1.2, 1, dk, x, 0.5, z, 14); cyl(g, 0.35, 0.5, 4.5, M('#8a5a2a', { metalness: 0.8, roughness: 0.3 }), x, 3.2, z, 12); for (let k = 0; k < 5; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.08, 6, 20), M('#c08a4a', { metalness: 0.9, roughness: 0.25 })); r.rotation.x = Math.PI / 2; r.position.set(x, 1.6 + k * 0.7, z); g.add(r); }
      const top = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.35, 10, 24), M('#d0d4dc', { metalness: 0.9, roughness: 0.2 })); top.rotation.x = Math.PI / 2; top.position.set(x, 5.8, z); g.add(top); const gl = glow(g, x, 6, z, '#bfe4ff', 2.5, 0.6); tops.push([V3(x, 6, z), gl]); room.col(x, z, 1.3); }
    arcs(room, tops.map(([p]) => () => [p, core]), '#cfe8ff', 0.06, 0.5);
    arcs(room, [() => [tops[0][0], tops[1][0]], () => [tops[2][0], tops[3][0]]], '#b6ff3a', 0.09, 0.3);
    fxOf(room, (dt, t) => { for (const [, gl] of tops) gl.material.opacity = 0.3 + Math.random() * 0.6; });
    const pl = new THREE.PointLight('#bfe4ff', 0, 30, 1.6); pl.position.set(cx, 6, cz); g.add(pl); fxOf(room, () => { pl.intensity = 40 + Math.random() * 140; }); }
  // les drones de sécurité qui patrouillent (projecteur rouge)
  { const body = M('#1c1e24', { metalness: 0.7, roughness: 0.3 });
    for (const [cx, cz, r, sp, ph] of [[-25, 3, 11, 0.32, 0], [25, 3, 12, -0.28, 2], [28, -25, 10, 0.36, 4], [0, -39, 9, -0.3, 1]]) {
      const d = new THREE.Group(); g.add(d); const s = new THREE.Mesh(new THREE.SphereGeometry(0.55, 16, 10), body); d.add(s); const rg = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 6, 24), neon('#ff2a3a')); rg.rotation.x = Math.PI / 2; d.add(rg);
      for (const k of [0, 1, 2, 3]) { const pr = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.04, 12), M('#2a2d33')); pr.position.set(Math.cos(k * Math.PI / 2) * 1.05, 0.1, Math.sin(k * Math.PI / 2) * 1.05); d.add(pr); }
      const eye = glow(d, 0, -0.3, 0.45, '#ff2a3a', 0.9, 1); const bm = beam(d, 0, -0.45, 0, 6.5, 2.2, '#ff3a3a', 0.12); const pd = pool(g, cx, 0.05, cz, 4.5, '#ff2a3a', 0.35);
      fxOf(room, (dt, t) => { const a = t * sp + ph, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; d.position.set(x, 6.4 + Math.sin(t * 2 + ph) * 0.25, z); d.rotation.y = -a + (sp > 0 ? 0 : Math.PI); bm.rotation.z = Math.sin(t * 1.3 + ph) * 0.25; pd.position.set(x, 0.05, z); eye.material.opacity = 0.6 + Math.sin(t * 9) * 0.4; });
    } }
  for (const [x, z] of [[-30, 5], [-16, 6], [16, 4], [34, 4], [0, 36], [0, -38], [28, -25]]) lamp(g, x, z, 14, x > 0 && z > 0 ? '#ffe9c8' : '#d8f4ff');
  vent(room, -8, 11, 0.2); vent(room, 7, -5, 0.6); vent(room, -12, -33, 0.9);
  beacon(room, g, 3.2, 14.3, -40.8, '#ff3a2a'); beacon(room, g, 3.2, 14.3, 43.2, '#3aff8a');
}
/* --- NIVEAU -3 : le cœur de commande, le réacteur du Projet Zéro --- */
function decoQ3(g, room) {
  // le sol runique qui tourne lentement
  { const m = new THREE.Mesh(new THREE.RingGeometry(7.6, 29.6, 96, 1).rotateX(-Math.PI / 2), additive(runeTex(), '#ff3a4a', 0.55)); m.position.y = 0.04; m.userData.noToon = true; m.userData.noFloor = true; g.add(m);
    const m2 = new THREE.Mesh(new THREE.RingGeometry(7.6, 29.6, 96, 1).rotateX(-Math.PI / 2), additive(runeTex(), '#3a8aff', 0.3)); m2.position.y = 0.05; m2.scale.setScalar(0.72); m2.userData.noToon = true; m2.userData.noFloor = true; g.add(m2);
    fxOf(room, (dt, t) => { m.rotation.y = t * 0.04; m2.rotation.y = -t * 0.07; m.material.opacity = 0.45 + Math.sin(t * 1.4) * 0.12; }); }
  // le réacteur : une colonne d'énergie qui jaillit du gouffre jusqu'au sommet du dôme
  { const H = 130, y = 25 - H / 2, et = energyTex().clone(); et.needsUpdate = true; et.repeat.set(2, 6); const et2 = energyTex().clone(); et2.needsUpdate = true; et2.repeat.set(3, 3);
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, H, 16, 1, true), additive(et, '#c8ffd8', 0.7)); core.material.side = THREE.FrontSide; core.position.y = y; core.userData.noToon = true; g.add(core);
    const sh = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, H, 24, 1, true), additive(et2, '#9aff3a', 0.16)); sh.material.side = THREE.FrontSide; sh.position.y = y; sh.userData.noToon = true; g.add(sh);
    const rings = []; for (let k = 0; k < 4; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(3.2 + k * 0.4, 0.1, 6, 40), neon(k % 2 ? '#ff2a3a' : '#3a8aff')); r.position.y = -4 + k * 7; r.rotation.x = Math.PI / 2; g.add(r); rings.push(r); }
    const emit = new THREE.Mesh(new THREE.TorusGeometry(3, 0.6, 10, 32), M('#2a2d33', { metalness: 0.8, roughness: 0.3 })); emit.rotation.x = Math.PI / 2; emit.position.y = 24.5; g.add(emit); glow(g, 0, 24, 0, '#b6ff3a', 14, 0.6);
    fxOf(room, (dt, t) => { et.offset.y -= dt * 0.6; et2.offset.y -= dt * 0.25; et2.offset.x += dt * 0.05; rings.forEach((r, k) => { r.position.y = -4 + ((k * 7 + t * 3) % 28); r.scale.setScalar(1 + Math.sin(t * 3 + k) * 0.08); }); sh.material.opacity = 0.13 + Math.sin(t * 6) * 0.05; });
    // les orbes rouge et bleu en orbite
    const orbs = [['#ff3a1a', 0], ['#2a7aff', Math.PI]].map(([c, ph]) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.75, 20, 14), new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 2.4, roughness: 0.15 })); o.userData.noToon = true; g.add(o); const gl = glow(g, 0, 0, 0, c, 5, 0.75); const trail = []; for (let i = 0; i < 10; i++) trail.push(glow(g, 0, 0, 0, c, 1.6 - i * 0.12, 0.5 - i * 0.045)); return { o, gl, ph, trail }; });
    fxOf(room, (dt, t) => { for (const O of orbs) { const at = k => { const a = (t - k * 0.06) * 0.7 + O.ph; return [Math.cos(a) * 5.4, 13 + Math.sin((t - k * 0.06) * 1.3 + O.ph) * 1.2, Math.sin(a) * 5.4]; }; const [x, yy, z] = at(0); O.o.position.set(x, yy, z); O.gl.position.set(x, yy, z); O.trail.forEach((s, i) => s.position.set(...at(i + 1))); } });
    // éclairs du réacteur vers les nervures du dôme
    const ribs = []; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, e = 0.35 + (k % 3) * 0.2; ribs.push(V3(Math.cos(a) * 34 * Math.cos(e), 34 * Math.sin(e) * 0.75, Math.sin(a) * 34 * Math.cos(e))); }
    arcs(room, [0, 1, 2].map(() => () => [V3(0, 6 + Math.random() * 16, 0), ribs[Math.floor(Math.random() * ribs.length)]]), '#e4ffd0', 0.09, 0.4);
    const pl = new THREE.PointLight('#b6ff3a', 120, 40, 1.4); pl.position.set(0, 12, 0); g.add(pl); fxOf(room, (dt, t) => { pl.intensity = 100 + Math.sin(t * 6) * 30 + Math.random() * 30; });
  }
  // le dôme : panneaux hexagonaux qui s'allument par vagues
  if (QG.dome) { const ht = hexTex().clone(); ht.needsUpdate = true; ht.repeat.set(10, 4);
    QG.dome.material = new THREE.MeshStandardMaterial({ color: '#0e0a14', emissive: '#ff2a3a', emissiveMap: ht, emissiveIntensity: 0.9, roughness: 0.55, metalness: 0.5, side: THREE.BackSide });
    fxOf(room, (dt, t) => { ht.offset.y = t * 0.01; QG.dome.material.emissiveIntensity = 0.6 + Math.sin(t * 0.9) * 0.35; QG.dome.material.emissive.setHSL(0.805 + 0.185 * Math.sin(t * 0.15), 1, 0.5); }); }
  // projecteurs qui balaient la salle depuis le dôme
  for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + 0.26, piv = new THREE.Group(); piv.position.set(Math.cos(a) * 18, 21, Math.sin(a) * 18); g.add(piv); bx(piv, 1.2, 0.8, 1.2, M('#22252b', { metalness: 0.7 }), 0, 0.3, 0); const b = beam(piv, 0, 0, 0, 22, 3.4, k % 2 ? '#ff4a5a' : '#5a9aff', 0.11);
    fxOf(room, (dt, t) => { piv.rotation.x = Math.sin(t * 0.4 + k) * 0.35; piv.rotation.z = Math.cos(t * 0.33 + k * 1.7) * 0.35; }); }
  motes(room, 220, 0, 0, 56, 0.5, 24, 56, '#ffb0c0', 0.24, 0.6);
  vent(room, -24, -12, 0.3); vent(room, 24, -12, 0.7);
}

function buildHQ() {
  buildAntre();
  // NIVEAU -1 : hall industriel, docks de la foreuse, entrepôts
  QG.q1 = hqRoom('qg1', 'QG Flichte · Niveau -1 · Hall industriel', 9000, -3400, {
    rects: [[-22, 22, 18, 40], [-3.5, 3.5, -22, 18, 'grate'], [-44, -14, -8, 12], [-14, -3.5, 0, 5, 'grate'], [14, 44, -16, 6], [3.5, 14, -7, -2, 'grate'], [-26, 26, -46, -22]],
    spawn: [0, 24], yaw: Math.PI,
    lights: [[0, 14, 30, '#ffffff', 220], [-30, 12, 2, '#ff2a3a'], [30, 12, -5, '#3a8aff'], [0, 14, -34, '#ff2a3a'], [0, 10, 0, '#3a8aff', 160]],
    build: (g, room) => {
      // le quai de déchargement : rails, butoirs, grue portique
      for (const s of [-1, 1]) bx(g, 0.3, 0.2, 20, M('#8a8f98', { metalness: 0.8 }), -12 + s * 2.4, 0.1, 30);
      for (const s of [-1, 1]) { bx(g, 0.8, 12, 0.8, M('#f2c11a', { metalness: 0.4 }), -12 + s * 8, 6, 22); } bx(g, 17, 1, 1, M('#f2c11a', { metalness: 0.4 }), -12, 12.5, 22); room.col(-20, 22, 0.8); room.col(-4, 22, 0.8);
      // le grand portail du hall (vers l'antre de lave et la foreuse)
      { const dk = M('#1c1e24', { metalness: 0.6 }); for (const sx of [-1, 1]) bx(g, 2, 12, 2, dk, sx * 7, 6, 40.2); bx(g, 16, 2, 2, dk, 0, 12, 40.2); const dm = new THREE.Mesh(new THREE.PlaneGeometry(12, 11), new THREE.MeshBasicMaterial({ color: '#ff6a20', transparent: true, opacity: 0.35 })); dm.position.set(0, 5.5, 40.1); dm.rotation.y = Math.PI; dm.userData.noToon = true; g.add(dm); glow(g, 0, 5, 39, '#ff6a20', 14, 0.5); }
      banner(g, 0, 9, 39.6, Math.PI, 7, 7); banner(g, 18, 8, 39.6, Math.PI, 5, 5);
      for (const [x, z, s, n] of [[14, 26, 2, 2], [17, 29, 2, 1], [14, 33, 1.6, 3], [19, 35, 2, 2]]) crate(g, room, x, z, s, n);
      // entrepôts (ouest) : conteneurs, caisses, fûts
      container(g, room, -40, -2, 0, '#6b2fa0'); container(g, room, -36, 5, Math.PI / 2, '#2a2d33'); container(g, room, -24, -4, 0, '#8a2a2a');
      for (const [x, z, s, n] of [[-30, 8, 2, 3], [-27, 8, 2, 2], [-19, 9, 1.6, 1], [-31, -5, 2, 2]]) crate(g, room, x, z, s, n);
      for (let k = 0; k < 5; k++) barrel(g, room, -42 + k * 1.6, 10.5, k % 2 ? '#6b2fa0' : '#2a2d33');
      // la baie est : chariots, palettes, tableau de bord
      for (const [x, z, s, n] of [[42, -14, 2, 2], [42, -10, 2, 1], [16, -14, 2, 2]]) crate(g, room, x, z, s, n);
      desk(g, room, 40, 3, -Math.PI / 2, ['> INVENTAIRE', '> ORBES: 2', '> FOREUSES: 1 (VOLEE)']);
      pipes(g, -44, 44, -46, 9); banner(g, 0, 10, -45.6, 0, 8, 8);
      QG.lift1 = lift(g, room, 0, -41, '↓ NIVEAU -2');
      decoQ1(g, room);
    },
  });
  // NIVEAU -2 : laboratoires, bureaux, dortoirs
  QG.q2 = hqRoom('qg2', 'QG Flichte · Niveau -2 · Laboratoires & quartiers', 9300, -3400, {
    rects: [[-10, 10, 26, 44], [-4, 4, -30, 26, 'grate'], [-46, -4, -8, 14], [4, 46, -8, 14], [10, 46, -36, -14], [4, 10, -26, -20, 'grate'], [-46, -10, -36, -14], [-10, -4, -26, -20, 'grate'], [-14, 14, -48, -30]],
    spawn: [0, 34], yaw: Math.PI,
    lights: [[0, 12, 34, '#ffffff', 180], [-28, 11, 3, '#3affb0', 220], [28, 11, 3, '#3a8aff'], [28, 11, -25, '#ff2a3a'], [-28, 11, -25, '#3affb0'], [0, 12, -40, '#ff2a3a']],
    build: (g, room) => {
      QG.lift2up = lift(g, room, 0, 40, '↑ NIVEAU -1', -1); QG.lift2up.locked = false;
      // laboratoires (ouest) : cuves d'expérience, paillasses
      tube(g, room, -42, 10, 382); tube(g, room, -42, 2, 383, '#ff8a3a'); tube(g, room, -42, -5, 384, '#7dffb0');
      desk(g, room, -30, 10, 0, ['> SUJET: KYOGRE', '> ENERGIE: 87%', '> ORBE BLEU: OK']); desk(g, room, -22, 10, 0, ['> SUJET: GROUDON', '> ENERGIE: 91%', '> ORBE ROUGE: OK']);
      desk(g, room, -14, -4, Math.PI / 2, ['> SIMULATION', '> FUSION: 3%', '> ERREUR...']);
      // bureaux (est)
      for (const [x, z] of [[14, 10], [22, 10], [30, 10], [38, 10]]) desk(g, room, x, z, 0, ['> RAPPORT', '> QUOTA: OK', '> CAFE: VIDE']);
      banner(g, 45.6, 6, 3, -Math.PI / 2, 6, 6);
      // dortoirs (nord-est)
      for (const x of [16, 23, 30, 37, 44]) bunk(g, room, x, -32, 0);
      for (const x of [16, 30, 44]) { bx(g, 1.4, 2.6, 1, M('#5a616b', { metalness: 0.5 }), x, 1.3, -15.2); room.solid(x, -15.2, 1.6, 1.2); }
      // salle d'expérimentation (nord-ouest) : générateur à anneaux
      { const x = -28, z = -25; cyl(g, 3, 3.4, 1, M('#2a2d33', { metalness: 0.6 }), x, 0.5, z, 24); const core = new THREE.Mesh(new THREE.SphereGeometry(1.6, 20, 14), new THREE.MeshStandardMaterial({ color: '#b6ff3a', emissive: '#b6ff3a', emissiveIntensity: 2 })); core.position.set(x, 4, z); core.userData.noToon = true; g.add(core);
        const rings = []; for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.6 + k * 0.5, 0.12, 8, 40), neon(k === 1 ? '#ff2a3a' : '#3a8aff')); r.position.set(x, 4, z); g.add(r); rings.push(r); }
        QG.fx.push((dt, t) => { rings.forEach((r, k) => { r.rotation.x = t * (0.6 + k * 0.3); r.rotation.y = t * (0.4 - k * 0.2); }); core.scale.setScalar(1 + Math.sin(t * 5) * 0.06); }); room.col(x, z, 3.6); glow(g, x, 4, z, '#b6ff3a', 9, 0.6); }
      pipes(g, -46, 46, -48, 9); banner(g, 0, 10, -47.6, 0, 8, 8);
      QG.lift2 = lift(g, room, 0, -44, '↓ NIVEAU -3');
      decoQ2(g, room);
    },
  });
  // NIVEAU -3 : le cœur de commande, salle ronde sous un dôme
  QG.q3 = hqRoom('qg3', 'QG Flichte · Niveau -3 · Cœur de commande', 9600, -3400, {
    rects: [[-4, 4, 26, 48, 'grate']], circle: [0, 0, 30, 7.5],
    spawn: [0, 40], yaw: Math.PI,
    lights: [[0, 18, 0, '#ff2a3a', 320], [-22, 10, -14, '#3a8aff'], [22, 10, -14, '#3a8aff'], [0, 10, 38, '#ffffff', 140]],
    build: (g, room) => {
      QG.lift3up = lift(g, room, 0, 44, '↑ NIVEAU -2', -1); QG.lift3up.locked = false;
      // le dôme : nervures lumineuses
      { const dm = new THREE.Mesh(new THREE.SphereGeometry(34, 24, 10, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#1a1424', emissive: '#3a0a1a', emissiveIntensity: 0.6, wireframe: true, transparent: true, opacity: 0.55 })); dm.scale.y = 0.75; dm.userData.noToon = true; g.add(dm); QG.dome = dm;
        for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, arc = new THREE.Mesh(new THREE.TorusGeometry(34, 0.25, 6, 40, Math.PI / 2), neon(k % 2 ? '#ff2a3a' : '#3a8aff')); arc.rotation.y = a; arc.scale.y = 0.75; arc.userData.noToon = true; g.add(arc); } }
      // les consoles centrales
      for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, x = Math.cos(a) * 6, z = Math.sin(a) * 6; const b = bx(g, 3.6, 1.3, 1.3, M('#2a2d33', { metalness: 0.6 }), x, 0.65, z, -a + Math.PI / 2); const sc = screen(g, 3, 1, x * 1.06, 1.7, z * 1.06, -a - Math.PI / 2, ['> PROJET ZERO', `> NOEUD ${k + 1}/8`, '> SYNCHRO...'], k % 2 ? '#ff6a6a' : '#7dc8ff', '#0a0612'); sc.rotation.x = -0.4; }
      { const holo = new THREE.Group(); holo.position.set(0, 7, 0); g.add(holo); QG.holo = holo;
        for (const [dex, a] of [[383, 0], [382, TAU / 3], [384, TAU * 2 / 3]]) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex), color: dex === 383 ? '#ff6a3a' : dex === 382 ? '#3a8aff' : '#3aff8a', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false })); sp.scale.setScalar(6); sp.position.set(Math.cos(a) * 4, 0, Math.sin(a) * 4); sp.userData.noToon = true; holo.add(sp); }
        cyl(g, 1.2, 1.6, 0.6, neon('#b6ff3a'), 0, 0.3, 0, 24); glow(g, 0, 3, 0, '#b6ff3a', 10, 0.5);
        const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 1.4, 14, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#b6ff3a', transparent: true, opacity: 0.18, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); beam.position.y = 7; beam.userData.noToon = true; g.add(beam);
        QG.fx.push((dt, t) => { holo.rotation.y = t * 0.4; }); }
      // grands écrans muraux
      for (let k = 0; k < 6; k++) { const a = -Math.PI / 2 + (k - 2.5) * 0.42, x = Math.cos(a) * 33, z = Math.sin(a) * 33; screen(g, 7, 4, x, 7, z, -a - Math.PI / 2, ['PROJET ZERO', '', `PHASE ${k + 1}`, 'REVEIL DU TRIO', 'ORIGINEL'], k % 2 ? '#ff4a4a' : '#7dc8ff', '#0a0612'); }
      banner(g, -14, 9, -30, 0.45, 7, 7); banner(g, 14, 9, -30, -0.45, 7, 7);
      decoQ3(g, room);
    },
  });
}

/* =====================================================================
   3. LES PERSONNAGES
   ===================================================================== */
const LOOK = {
  sbire: { model: 'worker', colors: { Worker_Vest: '#6b2fa0', Worker_Yellow: '#b6ff3a', Worker_Orange: '#ff7a1a' } },
  sbireF: { model: 'woman1', colors: { White: '#6b2fa0', Orange: '#b6ff3a', Hair_Blond: '#f0d070' } },
  chercheur: { model: 'man', colors: { Shirt: '#f4f4f2', Pants: '#3a1460', Hair: '#c9a04a' } },
  chercheuse: { model: 'woman1', colors: { White: '#f4f4f2', Orange: '#6b2fa0', Hair_Blond: '#2a1a12' } },
  inge: { model: 'worker', colors: { Worker_Vest: '#3a1460', Worker_Yellow: '#ff7a1a', Worker_Orange: '#b6ff3a' } },
  ingeF: { model: 'woman3', colors: { Shirt: '#ff7a1a', Pants: '#3a1460', Hair: '#1a1a1a', Jacket: '#3a1460' } },
  garde: { model: 'swat', colors: { Swat: '#3a1460' } },
  elite: { model: 'adventurer', colors: { Green: '#2b1240', LightGreen: '#6b2fa0', Brown: '#b6ff3a', Brown2: '#1a0b2a', Gold: '#b6ff3a' }, scale: 1.06 },
  eliteF: { model: 'woman3', colors: { Shirt: '#2b1240', Pants: '#1a0b2a', Hair: '#f0f0f0', Jacket: '#b6ff3a' }, scale: 1.04 },
  brook: { model: 'man', colors: { Shirt: '#14141c', Pants: '#2b1240', Hair: '#d8d8d8' }, scale: 1.18 },
  khiele: { model: 'woman3', colors: { Shirt: '#2b1240', Pants: '#0e0e14', Hair: '#c0392b', Jacket: '#14141c' }, scale: 1.08 },
  kinku: { model: 'casual', colors: { LightBrown: '#ffffff', White: '#ffffff', LightBlue: '#1d1d22', Hair: '#1a1a1a', Red_Dark: '#ffd000' }, scale: 1.1 },
  ouvrier: { model: 'worker', colors: { Worker_Vest: '#f2c11a', Worker_Yellow: '#ffffff', Worker_Orange: '#2a75bb' } },
  ouvriere: { model: 'woman1', colors: { White: '#f2c11a', Orange: '#2a75bb', Hair_Blond: '#6b3f26' } },
  savant: { model: 'man', colors: { Shirt: '#ffffff', Pants: '#2a75bb', Hair: '#e8e8e8' } },
  savante: { model: 'woman1', colors: { White: '#ffffff', Orange: '#1d3f7a', Hair_Blond: '#c9a04a' } },
  astro: { model: 'swat', colors: { Swat: '#e8e8e8' } },
};
const T = (dex, moves, item, extra = {}) => ({ dex, level: VGC_LEVEL, moves, item, ...extra });
/** les combats Duo du QG : deux dresseurs, un camp chacun */
const PAIRS = [
  // ---------- niveau -1 ----------
  { id: 'q1a', lv: -6, room: 'qg1', flag: 'qg1a', C: [0, 4], yaw: Math.PI, prize: 3200, title: 'Combat Duo · Passerelle', music: 'combat',
    a: { id: 'q1a1', name: 'Kurt', title: 'Sbire Flichte', look: LOOK.sbire, team: [T(430, ['brave-bird', 'sucker-punch', 'tailwind', 'protect'], 'orbe_vie'), T(229, ['heat-wave', 'dark-pulse', 'will-o-wisp', 'protect'], 'sitrus')] },
    b: { id: 'q1a2', name: 'Greta', title: 'Sbire Flichte', look: LOOK.sbireF, team: [T(452, ['knock-off', 'poison-jab', 'swords-dance', 'protect'], 'restes'), T(82, ['thunderbolt', 'flash-cannon', 'volt-switch', 'protect'], 'ceinture_force')] },
    intro: [['Kurt', 'Halt ! Un intrus sur la passerelle !'], ['Greta', 'Ici, on se bat à DEUX contre deux, Kleiner. Tu vas voir ce que c\'est, le travail d\'équipe !']],
    lose: [['Kurt', 'Ach… Il commande deux Pokémon mieux que nous deux réunis.'], ['Greta', 'Le travail d\'équipe, hein ? … Tais-toi, Kurt.']] },
  { id: 'q1b', lv: -5, room: 'qg1', flag: 'qg1b', C: [26, -5], yaw: Math.PI / 2, prize: 3400, title: 'Combat Duo · Baie de chargement', music: 'combat',
    a: { id: 'q1b1', name: 'Udo', title: 'Sbire Flichte', look: LOOK.sbire, team: [T(59, ['extreme-speed', 'flare-blitz', 'will-o-wisp', 'protect'], 'sitrus', { ability: 'intimidate' }), T(186, ['hypnosis', 'muddy-water', 'ice-beam', 'helping-hand'], 'restes')] },
    b: { id: 'q1b2', name: 'Lene', title: 'Sbire Flichte', look: LOOK.sbireF, team: [T(135, ['thunderbolt', 'shadow-ball', 'helping-hand', 'protect'], 'orbe_vie'), T(169, ['tailwind', 'cross-poison', 'brave-bird', 'protect'], 'restes')] },
    intro: [['Udo', 'Tu crois qu\'on charge des caisses toute la journée ? On charge aussi des DRESSEURS. Dans la benne.'], ['Lene', 'Vent Arrière, Coup d\'Main… On a révisé, cette fois. Los !']],
    lose: [['Udo', 'On a révisé… le mauvais chapitre.'], ['Lene', 'Le chef va nous mettre de corvée de Bretzels pendant un mois.']] },
  { id: 'q1c', lv: -4, room: 'qg1', flag: 'qg1c', C: [0, -28], yaw: Math.PI, prize: 3800, title: 'Combat Duo · Accès niveau -2', music: 'combat',
    a: { id: 'q1c1', name: 'Rolf', title: 'Garde du quai', look: LOOK.garde, team: [T(248, ['rock-slide', 'crunch', 'protect', 'dragon-dance'], 'restes'), T(212, ['bullet-punch', 'u-turn', 'swords-dance', 'protect'], 'orbe_vie', { ability: 'technician' })] },
    b: { id: 'q1c2', name: 'Mia', title: 'Garde du quai', look: LOOK.garde, team: [T(36, ['follow-me', 'moonblast', 'helping-hand', 'protect'], 'sitrus'), T(473, ['icicle-crash', 'earthquake', 'ice-shard', 'protect'], 'ceinture_force')] },
    intro: [['Rolf', 'L\'ascenseur vers le niveau -2 ? Il faut d\'abord passer par nous.'], ['Mia', 'Tempête de sable, Par Ici, Éclats Glace… Notre défense est imprenable !']],
    lose: [['Rolf', 'Imprenable… sauf par toi, apparemment.'], ['Mia', 'L\'ascenseur est libre. Mais là-dessous, les chercheurs ne plaisantent pas.']] },
  // ---------- niveau -2 ----------
  { id: 'q2a', lv: -3, room: 'qg2', flag: 'qg2a', C: [-24, 3], yaw: -Math.PI / 2, prize: 4400, title: 'Combat Duo · Laboratoires', music: 'combat',
    a: { id: 'q2a1', name: 'Dr Ilse', title: 'Chercheuse Flichte', look: LOOK.chercheuse, team: [T(437, ['trick-room', 'gyro-ball', 'body-press', 'protect'], 'restes'), T(80, ['trick-room', 'psychic', 'muddy-water', 'slack-off'], 'sitrus')] },
    b: { id: 'q2a2', name: 'Dr Otto', title: 'Chercheur Flichte', look: LOOK.chercheur, team: [T(464, ['rock-slide', 'high-horsepower', 'protect', 'swords-dance'], 'ceinture_force'), T(286, ['spore', 'mach-punch', 'seed-bomb', 'protect'], 'orbe_toxik', { ability: 'poison-heal' })] },
    intro: [['Dr Ilse', 'Expérience n° 47 : un dresseur sous Distorsion. Hypothèse : il panique.'], ['Dr Otto', 'Mes Pokémon sont lents, très lents… et sous Distorsion, ils frappent les premiers. Wunderbar, nicht ?']],
    lose: [['Dr Ilse', 'Hypothèse réfutée. Je note : « le sujet ne panique pas ».'], ['Dr Otto', 'Il faudra recalibrer… tout.']] },
  { id: 'q2b', lv: -3, room: 'qg2', flag: 'qg2b', C: [24, 3], yaw: Math.PI / 2, prize: 4400, title: 'Combat Duo · Bureaux', music: 'combat',
    a: { id: 'q2b1', name: 'Franz', title: 'Ingénieur Flichte', look: LOOK.inge, team: [T(462, ['thunderbolt', 'flash-cannon', 'volt-switch', 'protect'], 'lunettes_sages'), T(466, ['thunder-punch', 'cross-chop', 'ice-punch', 'protect'], 'orbe_vie')] },
    b: { id: 'q2b2', name: 'Heidi', title: 'Ingénieure Flichte', look: LOOK.ingeF, team: [T(330, ['tailwind', 'earthquake', 'dragon-claw', 'protect'], 'ceinture_force', { ability: 'levitate' }), T(214, ['close-combat', 'megahorn', 'rock-slide', 'protect'], 'orbe_flamme', { ability: 'guts' })] },
    intro: [['Franz', 'Ces bureaux ont coûté trois millions. Je ne te laisserai pas abîmer ma machine à café.'], ['Heidi', 'Lévitation, Séisme, et Vent Arrière pour toute l\'équipe. C\'est de l\'ingénierie, ça.']],
    lose: [['Franz', 'Mon budget… ma machine à café…'], ['Heidi', 'Ton plan de bataille était plus propre que nos plans de construction.']] },
  { id: 'q2c', lv: -2, room: 'qg2', flag: 'qg2c', C: [0, -6], yaw: Math.PI, prize: 4800, title: 'Combat Duo · Coursive centrale', music: 'combat',
    a: { id: 'q2c1', name: 'Bruno', title: 'Garde d\'élite', look: LOOK.garde, team: [T(68, ['dynamic-punch', 'rock-slide', 'bullet-punch', 'protect'], 'restes', { ability: 'no-guard' }), T(242, ['soft-boiled', 'seismic-toss', 'helping-hand', 'protect'], 'restes')] },
    b: { id: 'q2c2', name: 'Ursula', title: 'Garde d\'élite', look: LOOK.garde, team: [T(445, ['earthquake', 'dragon-claw', 'rock-slide', 'protect'], 'orbe_vie'), T(373, ['dragon-claw', 'tailwind', 'fly', 'protect'], 'sitrus', { ability: 'intimidate' })] },
    intro: [['Bruno', 'Personne ne passe la coursive. Personne.'], ['Ursula', 'Mon Carchacrok fait trembler tout l\'étage. Pas de panique : c\'est voulu.']],
    lose: [['Bruno', 'Quelqu\'un est passé.'], ['Ursula', 'Le niveau -3… Brook et Khiele t\'attendent. Bonne chance. Sincèrement.']] },
  { id: 'q2d', lv: -1, room: 'qg2', flag: 'qg2d', C: [0, -32], yaw: Math.PI, prize: 5600, title: 'Combat Duo · Élite de la Team Flichte', music: 'champion',
    a: { id: 'q2d1', name: 'Konrad', title: 'Sbire d\'élite', look: LOOK.elite, team: [T(230, ['muddy-water', 'dragon-pulse', 'ice-beam', 'protect'], 'lunettes_sages', { ability: 'swift-swim' }), T(260, ['waterfall', 'earthquake', 'rock-slide', 'protect'], 'restes')] },
    b: { id: 'q2d2', name: 'Petra', title: 'Sbire d\'élite', look: LOOK.eliteF, team: [T(461, ['fake-out', 'ice-shard', 'knock-off', 'protect'], 'ceinture_force'), T(186, ['rain-dance', 'helping-hand', 'hypnosis', 'ice-beam'], 'roche_humide', { ability: 'drizzle' })] },
    intro: [['Konrad', 'Nous sommes la garde personnelle de Brook. Pluie, Glissade, et pas de quartier.'], ['Petra', 'Bluff au premier tour, puis l\'orage. Prépare tes Abri, Kind.']],
    lose: [['Konrad', '… Vas-y. Le cœur de commande est juste en dessous.'], ['Petra', 'Brook ne perd jamais. Mais toi… tu ne perds pas non plus, on dirait.']] },
];
const PRIMO = {
  groudon: { name: 'Primo-Groudon', sprite: 10078, types: ['Sol', 'Feu'], ability: 'drought', stats: { pv: 100, atk: 180, def: 160, spa: 150, spd: 90, spe: 90 } },
  kyogre: { name: 'Primo-Kyogre', sprite: 10077, types: ['Eau'], ability: 'drizzle', stats: { pv: 100, atk: 150, def: 90, spa: 180, spd: 160, spe: 90 } },
  rayquaza: { name: 'Méga-Rayquaza', sprite: 10079, types: ['Dragon', 'Vol'], ability: 'air-lock', stats: { pv: 105, atk: 180, def: 100, spa: 180, spd: 100, spe: 115 } },
};
const BOSS = {
  brook: { name: 'Brook', title: 'Leader Flichte', tier: 2, team: [T(383, ['precipice-blades', 'stone-edge', 'swords-dance', 'protect'], 'orbe_rouge', { form: PRIMO.groudon }), T(384, ['dragon-ascent', 'dragon-dance', 'extreme-speed', 'earthquake'], 'ceinture_force', { form: PRIMO.rayquaza }), T(250, ['sacred-fire', 'brave-bird', 'tailwind', 'protect'], 'sitrus', { ability: 'regenerator' })] },
  khiele: { name: 'Khiele', title: 'Leader Flichte', tier: 2, team: [T(382, ['origin-pulse', 'thunder', 'ice-beam', 'protect'], 'orbe_bleu', { form: PRIMO.kyogre }), T(484, ['spacial-rend', 'hydro-pump', 'thunderbolt', 'protect'], 'lunettes_sages')] },
};
export function qgNpcs(C) {
  const f = () => F(), up = f => f.qgIntro && !f.qgBoss;
  const defs = [
    // ---------- la base spatiale : du monde au travail ----------
    { id: 'qw1', name: 'Bastien', title: 'Mécanicien', look: LOOK.ouvrier, at: [708, 1860, Math.PI], work: true, talk: n => A.chat(n, ['Ce boulon est le 4 812e de la journée. Il en reste 3 000. La LUMI-1, c\'est un puzzle géant.']) },
    { id: 'qw2', name: 'Nadia', title: 'Soudeuse', look: LOOK.ouvriere, at: [716, 1866, -Math.PI / 2], work: true, talk: n => A.chat(n, ['Attention aux étincelles ! Mon Magnéti adore les ramasser. Il croit que c\'est des bonbons.']) },
    { id: 'qw3', name: 'Dr Hubert', title: 'Ingénieur propulsion', look: LOOK.savant, at: [693, 1834, Math.PI], work: true, talk: n => A.chat(n, ['Quatre propulseurs d\'appoint, un premier étage, un deuxième étage… et un pilote qui a peur du vide. On y travaille.']) },
    { id: 'qw4', name: 'Dr Inès', title: 'Météorologue', look: LOOK.savante, at: [676, 1768, 0], work: true, talk: n => A.chat(n, ['Les radars scrutent le ciel. Fenêtre de tir : dès que la météo… et le Ministère… et le pilote seront d\'accord.']) },
    { id: 'qw5', name: 'Jo', title: 'Cariste', look: LOOK.ouvrier, at: [628, 1858, Math.PI / 2], work: true, talk: n => A.chat(n, ['Le transporteur à chenilles ? Il roule à 1 km/h. Mon Escargaume me double tous les matins.']) },
    { id: 'qw6', name: 'Lucie', title: 'Technicienne radar', look: LOOK.ouvriere, at: [690, 1770, 0.4], work: true, talk: n => A.chat(n, ['Depuis quelques jours, le radar capte des vibrations… sous nos pieds. Comme si quelqu\'un creusait.']) },
    { id: 'qw7', name: 'Marcel', title: 'Chef de chantier', look: LOOK.ouvrier, at: [646, 1866, -0.6], work: true, talk: n => A.chat(n, ['Casque obligatoire sur le chantier ! … Toi, tu as une casquette. Bon, ça ira pour cette fois.']) },
    { id: 'qw8', name: 'Dr Yuki', title: 'Astrophysicienne', look: LOOK.savante, at: [652, 1800, Math.PI], work: true, talk: n => A.chat(n, ['On dit qu\'il y a une Arène… dans l\'espace. Une station en orbite. Je te jure, c\'est dans mes calculs !']) },
    { id: 'qw9', name: 'Pilote Rémi', title: 'Astronaute', look: LOOK.astro, at: [672, 1828, -2.4], talk: n => A.chat(n, ['L\'entraînement en centrifugeuse, c\'est comme un manège. Sauf que le manège ne s\'arrête pas quand tu cries.']) },
    // ---------- l'interception ----------
    { id: 'sbireFusee', name: 'Dieter', title: 'Sbire Flichte', look: LOOK.sbire, at: [664, 1834, -Math.PI / 2], when: f => f.badge7 && !f.qgIntro, talk: n => A.talk(n, ['Halt ! Personne ne s\'approche de la navette.']) },
    // ---------- Toji : au quai du QG (il garde la foreuse), puis au pied de la fusée ----------
    { id: 'tojiQG', name: 'Toji', title: 'Champion', look: C.maelle, room: 'qg0', at: [-1.5, 30, Math.PI * 0.9], when: up, talk: n => tojiTalk(n, f()) },
    { id: 'tojiPad', name: 'Toji', title: 'Champion', look: C.maelle, at: [RAMP.x - 6, RAMP.z - 12, 0.6], when: f => !!f.qgFin, talk: n => A.talk(n, ['La LUMI-1 est prête à décoller, et ton billet pour la 8e Arène t\'attend là-haut.', 'Owen refuse de mettre une combinaison spatiale. On négocie. Avec des croquettes.', 'Pour monter à bord, c\'est l\'échelle, à l\'ouest du pas de tir.']) },
    // ---------- les Champions, à la sortie de la foreuse ----------
    { id: 'chMerguez', name: 'Merguez', title: 'Champion', look: C.merguez, at: [664, 1830, -2.2], when: f => f.qgBoss && !f.champsGone, talk: n => A.talk(n, ['Un sacré feu d\'artifice sous terre !']) },
    { id: 'chK6', name: 'Kassis « K6 »', title: 'Championne', look: C.elio, at: [667, 1834, -2.6], when: f => f.qgBoss && !f.champsGone, talk: n => A.talk(n, ['Statistiquement, tu étais favori. Mais je n\'aime pas les statistiques que je n\'ai pas calculées moi-même.']) },
    { id: 'chMax', name: 'Max', title: 'Champion', look: C.pierrot, at: [661, 1826, -1.8], when: f => f.qgBoss && !f.champsGone, talk: n => A.talk(n, ['…']) },
    { id: 'chKinku', name: 'Kinku', title: 'Maître', look: LOOK.kinku, at: [668, 1840, -2.9], when: f => f.qgBoss && !f.champsGone, talk: n => A.talk(n, ['La vérité est dans le combat. Et ton combat ne mentait pas.']) },
    // ---------- les deux leaders ----------
    { id: 'brook', name: 'Brook', title: 'Leader Flichte', look: LOOK.brook, room: 'qg3', at: [-1.9, 7.6, 0], when: f => !f.qgBoss, talk: () => bossFight() },
    { id: 'khiele', name: 'Khiele', title: 'Leader Flichte', look: LOOK.khiele, room: 'qg3', at: [1.9, 7.6, 0], when: f => !f.qgBoss, talk: () => bossFight() },
  ];
  // les dresseurs des combats Duo
  for (const P of PAIRS) {
    const fw = [Math.sin(P.yaw), Math.cos(P.yaw)], rt = [fw[1], -fw[0]];
    for (const [k, t] of [[0, P.a], [1, P.b]]) {
      const s = k ? 1 : -1, lx = P.C[0] + fw[0] * 10.5 + rt[0] * s * 1.9, lz = P.C[1] + fw[1] * 10.5 + rt[1] * s * 1.9;
      // les gardes d'un ascenseur : une fois battus, ils se rangent sur le côté pour libérer la cabine et la borne
      if (LIFT_GUARDS.has(P.id)) QG.guardPos[t.id] = { room: P.room, at: [lx, lz], aside: [P.C[0] + fw[0] * 6.5 + rt[0] * s * 10, P.C[1] + fw[1] * 6.5 + rt[1] * s * 10], flag: P.flag };
      defs.push({ id: t.id, name: t.name, title: t.title, look: t.look, room: P.room, at: [lx, lz, P.yaw + Math.PI], when: f => !f.qgBoss, pair: P.id,
        talk: n => F()[P.flag] ? A.talk(n, [P.lose[k][1]]) : pairFight(P) });
    }
  }
  for (const d of defs) if (d.when) QG.whenDefs.push(d);
  return defs;
}
QG.whenDefs = [];
export const qgWalkers = () => [
  { id: 'qwk1', name: 'Technicien', look: LOOK.ouvrier, path: [[638, 1836], [656, 1836], [656, 1862], [638, 1862]], speed: 2.4, lines: ['Check-list n° 212 : vérifier la check-list n° 211.'] },
  { id: 'qwk2', name: 'Livreur', look: LOOK.ouvrier, path: [[618, 1822], [700, 1822], [700, 1856], [704, 1856]], speed: 3, lines: ['Trois cents sandwichs pour la cantine. Le personnel de la base mange comme des Ronflex.'] },
  { id: 'qwk3', name: 'Chercheuse', look: LOOK.savante, path: [[630, 1796], [660, 1796], [660, 1808], [630, 1808]], speed: 2, lines: ['Les données de télémétrie sont parfaites. Trop parfaites. Je me méfie.'] },
  { id: 'qwk4', name: 'Mécanicienne', look: LOOK.ouvriere, path: [[700, 1844], [706, 1880], [722, 1880], [722, 1844]], speed: 2.3, lines: ['Clé de 12, clé de 14, clé de 12… Qui a encore pris ma clé de 13 ?!'] },
  { id: 'qwk5', name: 'Ingénieur', look: LOOK.savant, path: [[664, 1770], [706, 1770], [706, 1778], [664, 1778]], speed: 2.1, lines: ['Ces antennes pourraient écouter un Mélofée chanter sur la Lune.'] },
  { id: 'qwk6', name: 'Agent de sécurité', look: { model: 'swat', colors: { Swat: '#2a4a7a' } }, path: [[616, 1760], [720, 1760], [720, 1896], [616, 1896]], speed: 2.6, lines: ['Ronde de sécurité. Rien à signaler. Sauf ce drôle de trou dans le sable, là-bas.'] },
  { id: 'qwk7', name: 'Cariste', look: LOOK.ouvrier, path: [[632, 1878], [660, 1878], [660, 1892], [632, 1892]], speed: 2.8, lines: ['Bip, bip, bip ! Je recule ! … Ah non, j\'avance.'] },
];

/* =====================================================================
   4. MISE EN SCÈNE
   ===================================================================== */
const npc = id => A.ADV.byId && A.ADV.byId[id];
const who = n => n.title ? `${n.title} ${n.name}` : n.name;
const W = (lx, lz) => A.L(lx, lz);
function cine(eye, look, snap = false) { A.ADV.cine = { pos: eye.clone(), look: look.clone(), snap }; }
function endCine() { A.ADV.cine = null; A.X().snapCam && A.X().snapCam(); }
async function line(name, text) { await A.say(name, text.replace(/\{nom\}/g, A.P().cfg.pseudo)); }
function rumble(sec = 1.5, vol = 0.25) { Sound.noise && Sound.noise(110, 0.6, sec, vol); Sound.noise && Sound.noise(60, 0.8, sec, vol * 0.8, 0.1); }
/** écran de transition dans la foreuse (strates de roche qui défilent) */
function tunnel(on, up = false) {
  let el = document.getElementById('qgTunnel');
  if (!on) { if (el) { el.classList.add('out'); setTimeout(() => el.remove(), 500); } return; }
  if (!document.getElementById('qgTunCss')) { const st = document.createElement('style'); st.id = 'qgTunCss'; st.textContent = `
#qgTunnel{position:fixed;inset:0;z-index:67;overflow:hidden;background:#120c0a;transition:opacity .5s}#qgTunnel.out{opacity:0}
#qgTunnel .rk{position:absolute;inset:-50% 0;background:repeating-linear-gradient(0deg,#3a2a22 0 38px,#2a1e18 38px 70px,#4a3426 70px 82px,#1e1612 82px 140px,#5a4030 140px 150px,#2e221a 150px 210px);animation:qgRk .9s linear infinite}
#qgTunnel.up .rk{animation-direction:reverse}
#qgTunnel .vg{position:absolute;inset:0;background:radial-gradient(ellipse at center,rgba(255,220,150,.28) 0,rgba(0,0,0,.2) 35%,rgba(0,0,0,.92) 70%)}
#qgTunnel .win{position:absolute;inset:8% 10% 22%;border:14px solid #2a3442;border-radius:28px;box-shadow:inset 0 0 60px rgba(0,0,0,.8),0 0 0 4000px rgba(10,12,16,.92)}
#qgTunnel .lbl{position:absolute;top:20px;left:0;right:0;text-align:center;font:800 18px 'Barlow Condensed',sans-serif;letter-spacing:3px;color:#9fe4ff}
#qgTunnel .dep{position:absolute;top:44px;left:0;right:0;text-align:center;font:800 40px 'Barlow Condensed',sans-serif;color:#ffd84a;text-shadow:0 0 18px rgba(255,216,74,.5)}
@keyframes qgRk{from{transform:translateY(0)}to{transform:translateY(210px)}}
#qgTunnel{animation:qgSh .12s infinite}@keyframes qgSh{0%{transform:translate(0,0)}50%{transform:translate(1px,-1px)}100%{transform:translate(-1px,1px)}}`; document.head.appendChild(st); }
  if (el) el.remove(); el = document.createElement('div'); el.id = 'qgTunnel'; if (up) el.classList.add('up');
  el.innerHTML = '<div class="rk"></div><div class="vg"></div><div class="win"></div><div class="lbl">FOREUSE · PROFONDEUR</div><div class="dep">0 m</div>';
  document.body.appendChild(el);
  let d = up ? 412 : 0; const iv = setInterval(() => { if (!document.body.contains(el)) return clearInterval(iv); d = Math.max(0, Math.min(412, d + (up ? -7 : 7))); el.querySelector('.dep').textContent = `−${d} m`; }, 120);
}
function goRoom(id, lx, lz, yaw = Math.PI) { const p = A.P(), room = ROOMS[id]; A.setRoom(p, room); p.tpos.copy(room.toWorld(lx, lz)); p.tvy = 0; p.tyaw = yaw; p.camYaw = 0; p.camPitch = room.camPitch || 0.55; p.camDist = room.camDist || 13; A.X().snapCam && A.X().snapCam(); }
function goSurface(lx, lz, yaw = 0) { const p = A.P(); A.setRoom(p, null); p.tpos.copy(W(lx, lz)); p.tvy = 0; p.tyaw = yaw; p.camYaw = yaw; p.camPitch = 0.35; p.camDist = 12; A.X().snapCam && A.X().snapCam(); }
/** Owen, le chat de Toji (un sprite qui suit son maître et saute partout) */
function owenSprite() {
  if (QG.owen) return QG.owen;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(431), transparent: true, alphaTest: 0.08 })); sp.center.set(0.5, 0); sp.scale.set(1.6, 1.6, 1); sp.visible = false; sp.userData.noToon = true; scene.add(sp);
  QG.owen = { sp, follow: null, hop: null }; return QG.owen;
}
function owenHop(to, ms = 700) { const o = owenSprite(), from = o.sp.position.clone(); return new Promise(res => { const t0 = performance.now(); o.hop = () => { const k = Math.min(1, (performance.now() - t0) / ms); o.sp.position.lerpVectors(from, to, k); o.sp.position.y += Math.sin(k * Math.PI) * 2.4; if (k >= 1) { o.hop = null; res(); } }; }); }
/** un Pokémon monture (sprite) qui emporte un Champion */
function mount(dex, pos, h = 3.6, flip = false) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex), transparent: true, alphaTest: 0.08 })); sp.center.set(0.5, 0.15); sp.scale.set(flip ? -h : h, h, 1); sp.position.copy(pos); sp.userData.noToon = true; scene.add(sp); return sp; }

/* --- le panneau de lancement : rouge tant que la Team Flichte tient le code de mise à feu --- */
function boardTex(ok) {
  return canvasTex(512, 256, (c, Wd, Ht) => {
    c.fillStyle = '#0a0d14'; c.fillRect(0, 0, Wd, Ht); c.strokeStyle = ok ? '#3aff8a' : '#ff2a2a'; c.lineWidth = 10; c.strokeRect(5, 5, Wd - 10, Ht - 10);
    c.textAlign = 'center'; c.fillStyle = '#9fb4d0'; c.font = 'bold 22px Orbitron, sans-serif'; c.fillText('LUMI-1 · SÉQUENCE DE LANCEMENT', Wd / 2, 48);
    c.fillStyle = ok ? '#3aff8a' : '#ff3a3a'; c.font = 'bold 54px Orbitron, sans-serif'; c.fillText(ok ? 'PRÊTE' : 'VERROUILLÉE', Wd / 2, 132, Wd - 40);
    c.font = 'bold 34px monospace'; c.fillText(ok ? 'T − 00:10:00' : 'T − --:--:--', Wd / 2, 194);
    c.fillStyle = ok ? '#bfffd8' : '#ffb030'; c.font = 'bold 20px sans-serif'; c.fillText(ok ? 'CODE DE MISE À FEU : ACCEPTÉ' : 'CODE DE MISE À FEU : INTROUVABLE', Wd / 2, 232);
  });
}
function buildBoard(g) {
  const x = 670, z = 1826, B = new THREE.Group(); B.position.set(x, Y(x, z), z); B.rotation.y = -Math.PI / 2; g.add(B);
  for (const s of [-1, 1]) bx(B, 0.4, 6.5, 0.4, M('#5a616b', { metalness: 0.6 }), s * 4.2, 3.2, 0);
  bx(B, 9, 4.8, 0.4, M('#22252b', { metalness: 0.5 }), 0, 6.8, -0.12);
  QG.boardT = [boardTex(false), boardTex(true)];
  const sc = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 4.2), new THREE.MeshBasicMaterial({ map: QG.boardT[0] })); sc.position.set(0, 6.8, 0.1); sc.userData.noToon = true; B.add(sc); QG.board = sc;
  const lamps = [glow(B, -4.6, 9.6, 0.3, '#ff2a2a', 2.4), glow(B, 4.6, 9.6, 0.3, '#ff2a2a', 2.4)];
  QG.fx.push((dt, t) => { const ok = !!F().qgFin; lamps.forEach((l, i) => { l.material.color.set(ok ? '#3aff8a' : '#ff2a2a'); l.material.opacity = ok ? 0.9 : (Math.sin(t * 5 + i * Math.PI) > 0 ? 1 : 0.12); }); });
  A.solid(x, z, 1.4, 9);
}
/** une sirène d'alarme (deux tons qui montent et descendent) */
function siren(sec = 2.5, vol = 0.05) {
  const ctx = Sound.ctx; if (!ctx) return; const t = ctx.currentTime, o = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), g = ctx.createGain();
  o.type = 'sawtooth'; o.frequency.value = 760; lfo.frequency.value = 0.9; lg.gain.value = 190; lfo.connect(lg); lg.connect(o.frequency);
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.1); g.gain.setValueAtTime(vol, t + sec - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + sec);
  o.connect(lp); lp.connect(g); g.connect(Sound.sfxBus || Sound.master); o.start(t); lfo.start(t); o.stop(t + sec + 0.1); lfo.stop(t + sec + 0.1);
}
/** fait marcher le dresseur jusqu'à un point (pendant une scène) */
function walkPlayer(x, z, ms = 1200) {
  const p = A.P(), tr = p.trainer, from = p.tpos.clone(), to = V3(x, from.y, z); p.tyaw = Math.atan2(x - from.x, z - from.z); tr && tr.setBase && tr.setBase('walk');
  return new Promise(res => { const t0 = performance.now(); const step = () => { const k = Math.min(1, (performance.now() - t0) / ms); p.tpos.lerpVectors(from, to, k); if (k < 1) requestAnimationFrame(step); else { tr && tr.setBase && tr.setBase('idle'); res(); } }; step(); });
}
/** une petite boucle d'animation (k de 0 à 1 en `ms` millisecondes) */
function anim(ms, fn) { return new Promise(res => { const t0 = performance.now(); let last = t0; const step = () => { const now = performance.now(), k = Math.min(1, (now - t0) / ms); fn(k, (now - last) / 1000, (now - t0) / 1000); last = now; if (k < 1) requestAnimationFrame(step); else res(); }; step(); }); }
const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
function dust(lx, lz, n = 2, col = '#e0c088') { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = 2 + Math.random() * 5; sparkle(W(lx + Math.cos(a) * r, lz + Math.sin(a) * r).add(V3(0, 0.5, 0)), 1.8, col, 3, 3.5); } }
/** la foreuse jaillit du sol (nez en l'air), à la surface */
async function emergeForeuse(ms = 2200) {
  const fo = QG.foreuse, gy = Y(FS.x, FS.z); fo.visible = true; fo.userData.spin = 16; fo.userData.heat = 0.8; fo.position.set(FS.x, gy - 9, FS.z); fo.rotation.set(0.55, Math.PI / 2, 0);
  rumble(ms / 1000 + 0.4, 0.35); shake(0.6);
  await anim(ms, (k, dt, t) => { const e = 1 - Math.pow(1 - k, 3); fo.position.y = gy - 9 + 9 * e; fo.rotation.x = 0.55 * (1 - ease(k)); fo.userData.tick(dt, t); if (Math.random() < 0.7) dust(FS.x, FS.z, 1); });
  shake(0.3); fo.userData.spin = 1.2; fo.userData.heat = 0;
}

/* --- l'interception, sur le pas de tir --- */
async function interception() {
  const ADV = A.ADV, p = A.P(), f = F(); QG.busy = true; ADV.lock = true;
  try {
    const sb = npc('sbireFusee'), top = W(PAD.x, PAD.z).add(V3(0, 30, 0));
    cine(W(636, 1862).add(V3(0, 9, 0)), top, true);
    await line(null, 'Vous arrivez devant l\'immense complexe de lancement. La fusée est colossale, entourée d\'une activité fébrile.');
    // l'alarme : la séquence de mise à feu ne répond plus
    cine(W(657, 1832).add(V3(0, 4.5, 0)), W(670, 1826).add(V3(0, 6.8, 0)));
    alarm(true); siren(3.2);
    await line(null, 'Soudain, une sirène hurle. Sur le grand panneau du pas de tir, un mot se met à clignoter en rouge : « VERROUILLÉE ».');
    await line('Haut-parleur', '« Alerte ! La séquence de mise à feu de la LUMI-1 ne répond plus. Je répète : la LUMI-1 ne répond plus ! »');
    alarm(false); A.closeDialog();
    // le sbire
    cine(p.tpos.clone().add(V3(-6, 3.5, 7)), sb.char.group.position.clone().add(V3(0, 1.6, 0)));
    sb.char.setBase('run'); await A.walkW(sb, p.tpos.x + 3.2, p.tpos.z, 8); sb.char.setBase('idle');
    sb.char.lookAt(p.tpos.x, p.tpos.z); p.tyaw = Math.atan2(sb.char.group.position.x - p.tpos.x, sb.char.group.position.z - p.tpos.z);
    cine(p.tpos.clone().add(V3(-2.5, 2.6, 4.5)), sb.char.group.position.clone().add(V3(0, 1.7, 0)));
    sb.char.play('no');
    await line(who(sb), 'Halt ! Stehen bleiben !');
    await line(null, '(Halte ! Plus un geste !)');
    sb.char.play('talk');
    await line(who(sb), 'Schnell, komm mit ! Der Boss wartet auf dich. Jetzt oder nie… sonst fliegst du nie mit dieser Rakete !');
    await line(null, '(Vite, viens avec moi ! Le boss t\'attend. Ce sera maintenant ou jamais… sinon tu ne partiras jamais dans cette fusée !)');
    await line(who(sb), 'Tu vois ce panneau rouge ? C\'est nous. Nos ingénieurs ont pris le contrôle de la mise à feu. Le seul code capable de la débloquer est entre les mains du Maître Brook…');
    await line(who(sb), '… tout au fond de notre QG. Sous tes pieds. Sans ce code, ta précieuse fusée restera clouée au sol. Für immer. Pour toujours.');
    await line(who(sb), 'Et ta 8e Arène, là-haut dans les étoiles ? Tu pourras la regarder dans un télescope. Also ? Tu viens avec nous de gré… ou de force ?');
    A.closeDialog();
    // un silence… puis le sol tremble
    await wait(900); rumble(1.4, 0.16); shake(0.2);
    await line(null, '… Le sol se met à trembler. D\'abord doucement. Puis de plus en plus fort.');
    sb.char.play('hit'); rumble(1.6, 0.26); shake(0.35);
    await line(who(sb), 'W-was ist das ?! Qu\'est-ce que c\'est que ça ?!');
    A.closeDialog();
    // la foreuse jaillit du sol
    cine(W(FS.x - 14, FS.z + 12).add(V3(0, 6, 0)), W(FS.x, FS.z).add(V3(0, 2, 0)), true);
    await emergeForeuse(2400);
    await line('Voix familière', 'On dirait qu\'on a de la compagnie, non ?');
    // Toji et Owen descendent
    const toji = npc('tojiTmp'); toji.char.group.visible = true; toji.char.group.position.copy(W(FS.x + 5.4, FS.z + 0.6)); toji.char.setBase('idle');
    const o = owenSprite(); o.scene = true; o.sp.visible = true; o.sp.position.copy(W(FS.x + 4, FS.z).add(V3(0, 4.2, 0))); owenHop(W(FS.x + 6.4, FS.z + 1.8), 600);
    cine(p.tpos.clone().add(V3(-8, 4, 9)), W(FS.x + 4, FS.z + 1).add(V3(0, 1.6, 0)));
    await A.walkW(toji, p.tpos.x - 2.2, p.tpos.z + 2.4, 6); toji.char.lookAt(p.tpos.x, p.tpos.z); o.follow = toji;
    toji.char.play('wave');
    await line('Toji', 'Salut l\'artiste. J\'ai entendu dire que le grand méchant loup de la Team Flichte voulait faire un tour de manège. Owen n\'aime pas les ascenseurs, mais la foreuse, ça le botte ! On monte ?');
    sb.char.play('hit');
    await line(who(sb), 'Der Wasser-Champion ?! Das war nicht geplant ! (Le Champion de l\'eau ?! Ce n\'était pas prévu !) … Le Maître Brook va en entendre parler !');
    A.closeDialog(); sb.char.setBase('run'); A.walkW(sb, 718, 1846, 12).then(() => { sb.char.group.visible = false; });
    await wait(500);
    toji.char.play('talk');
    await line('Toji', 'J\'ai tout entendu. S\'ils tiennent le code de mise à feu, on va le chercher chez eux. Pas de code, pas de fusée. Pas de fusée… pas de 8e Arène.');
    await line('Toji', 'Leur QG est à plus de quatre cents mètres sous la piste. Par l\'ascenseur, il faudrait un badge de la Team Flichte. Par la foreuse… il faut juste du courage. Et un chat.');
    o.follow = null; await owenHop(W(FS.x + 5, FS.z).add(V3(0, 3.6, 0)), 700); o.sp.visible = false;
    await line('Owen', 'Miaou…');
    await line(null, '(Owen saute dans la foreuse et s\'installe sur le siège du copilote, la queue en point d\'interrogation.)');
    await line('Toji', 'Monte, je t\'en prie. Accroche-toi bien : elle va tourner sur elle-même, et ensuite… elle plonge.');
    A.closeDialog();
    // on embarque par l'écoutille arrière
    cine(W(FS.x + 12, FS.z + 9).add(V3(0, 4, 0)), W(FS.x + 4, FS.z).add(V3(0, 2, 0)));
    // la rampe arrière s'abaisse ; on monte, on disparaît dans la soute, la rampe se referme : rien ne dépasse
    const fo = QG.foreuse, ramp = W(FS.x + 6.4, FS.z), door = W(FS.x + 4.2, FS.z);
    Sound.sfx && Sound.sfx('door', 0.5); await anim(800, k => fo.userData.setHatch(ease(k)));
    await new Promise(res => A.walkW(toji, ramp.x, ramp.z - 0.4, 5).then(() => A.walkW(toji, door.x, door.z - 0.3, 2.5)).then(() => { toji.char.group.visible = false; res(); }));
    await walkPlayer(ramp.x, ramp.z + 0.4, 1100); await walkPlayer(door.x, door.z + 0.3, 700); if (p.trainer) p.trainer.group.visible = false;
    await anim(800, k => fo.userData.setHatch(1 - ease(k))); Sound.sfx && Sound.sfx('latch', 0.7); await wait(500);
    f.qgIntro = true; A.X().saveGame();
    await digIn();
    await firstDescent();
  } finally { QG.busy = false; ADV.lock = false; A.closeDialog(); const tr = A.P().trainer; if (tr) tr.group.visible = true; if (QG.owen) QG.owen.scene = false; }
}
/** la foreuse tourne sur ses chenilles, pique du nez et s'enfonce dans le sol */
async function digIn() {
  const ADV = A.ADV, fo = QG.foreuse, gy = Y(FS.x, FS.z), base = W(FS.x, FS.z);
  if (QG.song) QG.song.stop(0.5); QG.song = drillSong(); if (QG.song) { QG.song.setIntensity(0.12); QG.song.setDrill(0.25); }
  ADV.music = '__foreuse';
  ADV.cine = { snap: true, pos: V3(), look: V3() };
  let boom = false;
  await anim(7400, (k, dt, t) => {
    const k1 = Math.min(1, t / 3.4), k2 = Math.max(0, Math.min(1, (t - 3.7) / 3.5)), e1 = ease(k1);
    fo.rotation.y = Math.PI / 2 + e1 * TAU;                 // un tour complet sur ses chenilles
    fo.position.x = FS.x + Math.sin(e1 * TAU) * 0.6;
    fo.rotation.x = -k2 * Math.PI / 2 * 0.95;              // puis le nez plonge…
    fo.position.y = gy - k2 * k2 * 16;                     // …et elle s'enfonce
    fo.userData.spin = 2 + k1 * 12 + k2 * 26; fo.userData.heat = k2; fo.userData.tick(dt, t);
    if (k1 > 0.1 && k1 < 1 && Math.random() < 0.5) dust(FS.x, FS.z, 1, '#d8b888');
    if (k2 > 0) { if (Math.random() < 0.9) dust(FS.x, FS.z, 2, '#c8a070'); if (!boom) { boom = true; rumble(3.6, 0.4); shake(0.7); } }
    if (QG.song) { QG.song.setDrill(0.25 + k1 * 0.3 + k2 * 0.5); QG.song.setIntensity(0.12 + k2 * 0.2); }
    const a = 0.7 + t * 0.32, r = 18 - k2 * 3;
    ADV.cine.pos.set(base.x + Math.cos(a) * r, base.y + 5.5 + k2 * 4 + (Math.random() - 0.5) * k2 * 0.3, base.z + Math.sin(a) * r);
    ADV.cine.look.set(base.x, base.y + 2 - k2 * 5, base.z); ADV.cine.snap = true;
  });
  QG.crater && (QG.crater.visible = true);
  await A.fade(true); fo.visible = false;
}
/** le premier voyage : la descente commentée par Toji */
async function firstDescent() {
  await drillRide({
    dir: 'down', song: QG.song, keepSong: true, inten: 0.3, script: async R => {
      await wait(500);
      await line('Toji', 'Et c\'est parti ! Foret à pleine puissance… Owen, ta ceinture !'); await line('Owen', 'Miaou !');
      A.closeDialog(); R.inten = 0.4;
      await R.until(10); R.view('side', 7);
      await line('Toji', 'Regarde sur le côté, contre la paroi : des Taupiqueur ! Ils creusent ici depuis toujours. On est chez eux.');
      A.closeDialog();
      await R.until(36); R.view('side', 7);
      await line('Toji', 'Et voilà toute la famille : des Triopikeur ! Trois têtes, zéro casque. Respect.');
      await line('Toji', 'Cette foreuse est un gouffre financier, c\'est clair. Mais la vue sur la roche est magnifique, n\'est-ce pas ?');
      A.closeDialog(); R.inten = 0.5;
      await R.until(110); R.view('side', 7);
      await line('Toji', 'Des fossiles ! Cette roche a des millions d\'années… et un Ossatueur monte la garde devant sa couche. Bonjour, monsieur.');
      A.closeDialog(); R.inten = 0.6;
      await R.until(146); R.view('wide', 8);
      await line('Toji', 'ATTENTION ! … Ah. C\'est un Onix. Il passe. Il est juste… très, très long.');
      A.closeDialog();
      await R.until(186); R.racer(); R.view('side', 8);
      await wait(1500);
      await line('Toji', 'Hé ! Un Minotaupe nous double ?! C\'est une foreuse de compétition, ça, monsieur ! Owen, on accélère !');
      await line('Owen', 'Miaouuu !');
      A.closeDialog(); R.base = 30; R.inten = 0.75;
      await R.until(228); R.view('wide', 8);
      await line('Toji', 'Une géode géante… et des Strassie ! On dirait un ciel étoilé, sous la terre.');
      await line('Toji', 'Je me demande ce que Brook a prévu comme cadeau de bienvenue. Probablement pas des Bretzels.');
      await line('Owen', 'Miaou ?'); await line('Toji', 'Non, Owen. Pas de Bretzels. Pour personne.');
      A.closeDialog(); R.inten = 0.8;
      await R.until(268); R.view('cabin', 6);
      await line('Toji', 'Une nappe d\'eau souterraine… Le blindage est étanche. Normalement.');
      A.closeDialog();
      await R.until(306); R.view('side', 8); R.inten = 0.92;
      await line('Toji', 'Il commence à faire chaud, là-dedans… On longe une chambre de magma. Ne touche pas aux parois. Ni aux boutons. Ni à Owen.');
      A.closeDialog();
      await R.until(343); R.view('wide', 8);
      await line(null, 'Dans la lave, très loin, une silhouette colossale remue… Deux immenses yeux rouges s\'ouvrent, fixent la foreuse… puis s\'éteignent.');
      await line('Toji', 'Tu… tu as vu ça ? Non. Rien. J\'ai rien vu. On continue. On continue TRÈS vite.');
      A.closeDialog(); R.inten = 1; R.base = 32;
      await R.until(384); R.view('top', 7);
      await line('Toji', 'Des poutres d\'acier, des câbles, des néons rouges… On y est ! Le QG de la Team Flichte est juste en dessous. Accroche-toi : on traverse le plafond !');
      A.closeDialog(); QG.song && QG.song.fill();
    },
  });
  await breakThrough(true);
}
/** la foreuse perce le plafond de la caverne et se pose sur le quai du niveau -1 */
async function breakThrough(first) {
  const room = ROOMS.qg0, fo = QG.dockForeuse, p = A.P(), ADV = A.ADV, g = room.group, DK = QG.dockAt;
  goRoom('qg0', 2, 26, Math.PI); if (p.trainer) p.trainer.group.visible = false;
  QG.hideToji = true; syncNow();
  fo.position.set(DK.x, 60, DK.z); fo.rotation.set(-Math.PI / 2, DK.ry, 0); fo.userData.spin = 34; fo.userData.heat = 1;
  const rockM = M('#4a3e3a', { roughness: 1 }), rocks = [];
  for (let i = 0; i < 40; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.4 + Math.random() * 1.3, 0), rockM); r.position.set(DK.x + (Math.random() - 0.5) * 12, 56 + Math.random() * 8, DK.z + (Math.random() - 0.5) * 12); r.userData.v = V3((Math.random() - 0.5) * 6, -Math.random() * 6, (Math.random() - 0.5) * 6); r.userData.d = Math.random() * 0.5; r.visible = false; g.add(r); rocks.push(r); }
  const hole = glow(g, DK.x, 58, DK.z, '#ffb060', 30, 0); ADV.music = '__foreuse';
  ADV.cine = { snap: true, pos: room.toWorld(12, 14).add(V3(0, 3, 0)), look: room.toWorld(DK.x, DK.z).add(V3(0, 44, 0)) };
  await wait(80); await A.fade(false);
  rumble(3, 0.45); shake(0.8); Sound.sfx2 && Sound.sfx2('hitBig', 0.9);
  const dur = first ? 4200 : 3000; let land = false;
  await anim(dur, (k, dt, t) => {
    const k1 = Math.min(1, k / 0.55), k2 = Math.max(0, (k - 0.55) / 0.45);
    fo.position.y = 60 - 51 * (1 - Math.pow(1 - k1, 2)) - 9 * ease(k2);
    fo.rotation.x = -Math.PI / 2 * (1 - ease(k2)); fo.rotation.y = DK.ry;
    fo.userData.spin = 34 * (1 - k2) + 1.2; fo.userData.heat = 1 - k2; fo.userData.tick(dt, t);
    hole.material.opacity = Math.max(0, 1 - k * 1.6) * 0.9;
    for (const r of rocks) { if (t < r.userData.d) continue; r.visible = true; r.userData.v.y -= 30 * dt; r.position.addScaledVector(r.userData.v, dt); r.rotation.x += dt * 4; if (r.position.y < -60) r.visible = false; }
    if (Math.random() < 0.5) sparkle(room.toWorld(DK.x + (Math.random() - 0.5) * 8, DK.z + (Math.random() - 0.5) * 8).add(V3(0, Math.max(0.5, fo.position.y - 8), 0)), 2, '#bfa080', 3, 3);
    if (k2 > 0.95 && !land) { land = true; shake(0.6); rumble(1.2, 0.4); Sound.sfx2 && Sound.sfx2('metal', 0.9); }
    ADV.cine.look.copy(room.toWorld(DK.x, DK.z)).add(V3(0, Math.max(2, fo.position.y - 4), 0)); ADV.cine.pos.copy(room.toWorld(12, 14)).add(V3(0, 3 + (1 - k) * 2, 0)); ADV.cine.snap = false;
  });
  for (const r of rocks) { g.remove(r); r.geometry.dispose(); } g.remove(hole);
  fo.userData.spin = 1.2; fo.userData.heat = 0; fo.position.set(DK.x, 0, DK.z); fo.rotation.set(0, DK.ry, 0);
  if (QG.song) { QG.song.finale(); const s = QG.song; QG.song = null; setTimeout(() => s.stop(3), 5200); }
  for (let i = 0; i < 10; i++) sparkle(room.toWorld(DK.x + (Math.random() - 0.5) * 9, DK.z + (Math.random() - 0.5) * 11).add(V3(0, 1, 0)), 2.5, '#d8d0c8', 4, 2.5);
  // l'écoutille s'ouvre : Toji, Owen et le dresseur descendent
  await wait(500); Sound.sfx && Sound.sfx('door', 0.6); await anim(700, k => fo.userData.setHatch && fo.userData.setHatch(ease(k)));
  QG.hideToji = false; syncNow(); if (p.trainer) p.trainer.group.visible = true;
  p.tpos.copy(room.toWorld(-3, 31)); p.tyaw = Math.PI;
  const o = owenSprite(); o.scene = true; o.sp.visible = true; o.sp.position.copy(room.toWorld(DK.x, DK.z + 6).add(V3(0, 1.6, 0))); await owenHop(room.toWorld(-3, 32.5), 650); o.scene = false; anim(700, k => fo.userData.setHatch && fo.userData.setHatch(1 - ease(k)));
  ADV.music = null;
  if (first) {
    const toji = npc('tojiQG');
    cine(room.toWorld(6, 30).add(V3(0, 7, 12)), room.toWorld(0, -51).add(V3(0, 24, 0)), true);
    await line(null, 'La foreuse a débouché dans une caverne colossale. Sous le plateau, un lac de lave bouillonne ; des chutes de feu dévalent les parois.');
    cine(room.toWorld(0, -10).add(V3(0, 14, 0)), room.toWorld(0, -51).add(V3(0, 30, 0)));
    await line(null, 'Au bout d\'une chaussée de basalte, taillée à même la roche, se dresse une forteresse d\'acier hérissée de projecteurs : le QG de la Team Flichte.');
    cine(toji.char.group.position.clone().add(V3(4, 3.5, 6)), toji.char.group.position.clone().add(V3(0, 1.6, 0)));
    await line('Toji', 'La base est tout simplement spectaculaire, je dois l\'admettre. Du vrai travail d\'orfèvre… diabolique, mais d\'orfèvre. Mais c\'est ici que ça s\'arrête pour la Team Flichte.');
    await line('Toji', 'Owen et moi, on garde la foreuse : si quelqu\'un nous la vole, on est coincés ici pour toujours. Et Owen n\'a emporté que trois croquettes.');
    await line('Toji', 'Les sbires d\'ici se battent en {b}Duo{/b} : tu commandes {b}deux Pokémon à la fois{/b}, avec tes vrais Pokémon. Les deux premiers de ton équipe ouvrent le combat, et tu ne verras leurs Pokémon qu\'une fois sur le terrain.');
    await line('Toji', 'Range bien ton équipe avant chaque combat : l\'ordre compte ! Et chaque victoire rapporte de l\'Exp., comme d\'habitude.');
    await line('Toji', 'Abri, Bluff, Vent Arrière, Distorsion, attaques de zone… Montre-leur ce que vaut un vrai stratège. Le code de mise à feu est chez Brook, tout en bas, au niveau -3. Fonce !');
    A.closeDialog(); endCine();
    A.X().toast('⚔️ Combats Duo : tes 2 premiers Pokémon ouvrent · tu commandes les deux · Exp. gagnée', 5200);
  } else { endCine(); A.X().snapCam && A.X().snapCam(); }
}
/** un aller (surface → QG) ou un retour (QG → surface), en version courte */
async function shortRide(down) {
  const ADV = A.ADV; QG.busy = true; ADV.lock = true;
  try {
    QG.song = drillSong();
    const bands = down ? ['terre', 'granite', 'geode', 'magma', 'flichte'] : ['flichte', 'magma', 'nappe', 'fossiles', 'terre'];
    await drillRide({ dir: down ? 'down' : 'up', bands, speed: 38, song: QG.song, keepSong: true, inten: 0.7, shots: [['side', 3.5], ['top', 2.5], ['low', 2.5], ['cabin', 2.5]] });
    if (down) await breakThrough(false);
    else {
      goSurface(FS.x - 6, FS.z + 3, Math.PI * 0.8);
      cine(W(FS.x - 15, FS.z + 13).add(V3(0, 6, 0)), W(FS.x, FS.z).add(V3(0, 2, 0)), true); await wait(60); await A.fade(false);
      await emergeForeuse(1800);
      if (QG.song) { QG.song.finale(); const s = QG.song; QG.song = null; setTimeout(() => s.stop(3), 4200); }
      endCine();
    }
  } finally { QG.busy = false; ADV.lock = false; ADV.music = null; A.closeDialog(); }
}

/* --- les combats Duo du QG --- */
/** l'équipe d'un dresseur, au niveau voulu par rapport au plafond actuel du joueur (cap + lv) */
const leveled = (tr, lv, tier) => ({ ...tr, tier, team: tr.team.map(x => ({ ...x, level: Math.max(5, Math.min(100, scaleCap(A.P()) + lv)) })) });
/** l'équipe a-t-elle besoin de soins (PV, K.O., statut, PP) ? */
const teamHurt = () => teamOf(A.P()).some(m => m.hp < maxHpOf(m) || m.status || m.moves.some(x => x.pp < ppMax(x)));
/** Toji, au quai devant le QG : il soigne l'équipe (pas de Centre Pokémon sous terre, inutile de remonter à la surface !) */
async function tojiTalk(n, fl) {
  if (teamHurt()) {
    const ko = teamOf(A.P()).some(m => m.hp <= 0);
    await A.talk(n, [ko ? 'Aïe, certains de tes Pokémon sont K.O. ! Pas besoin de remonter à la surface : ma trousse de Champion fait des miracles.' : 'Tes Pokémon ont pris des coups ! Bouge pas, ma trousse de Champion fait des miracles…']);
    await tojiHeal();
    return A.talk(n, ['Et voilà : toute ton équipe est en pleine forme, PP compris !', 'Reviens me voir chaque fois que ça chauffe en bas. Owen et moi, on ne bouge pas de ce quai.']);
  }
  return A.talk(n, fl.qg1a && fl.qg1b && fl.qg1c
    ? ['Owen et moi, on garde la foreuse. Toi, descends : Brook doit être tout en bas, au niveau -3.', 'Si tes Pokémon sont K.O., reviens me voir ici : je les soigne. Pas besoin de remonter à la surface !']
    : ['Ici, les sbires se battent en {b}Duo{/b} : tu commandes deux Pokémon à la fois, comme les pros.', 'Tes deux premiers Pokémon ouvrent le combat, alors range bien ton équipe. Pense à Abri, au Bluff, aux attaques de zone… et à ta vitesse !', 'Et si tes Pokémon sont K.O., reviens me voir ici : je les soigne avec ma trousse de Champion. Owen et moi, on garde la foreuse. File !']);
}
async function tojiHeal() {
  const p = A.P(); if (!teamHurt()) return;
  healAll(p); Sound.heal && Sound.heal(); A.X().toast('💚 Toji a soigné toute ton équipe avec sa trousse de Champion.', 3200); A.X().saveGame();
}
const maxHpOf = m => { try { return maxHpFn(m); } catch { return m.hp; } };
/** défaite : comme dans les jeux, l'équipe est soignée… et Toji te récupère au quai de la foreuse */
async function blackout(who) {
  const p = A.P();
  await line(null, p.cfg ? `${p.cfg.pseudo} n'a plus de Pokémon en forme… Tout devient flou.` : "Tu n'as plus de Pokémon en forme… Tout devient flou.");
  A.closeDialog(); await A.fade(true);
  healAll(p); goRoom('qg0', 2, 29, Math.PI * 0.85); await wait(500); await A.fade(false);
  const t = npc('tojiQG'); if (t) t.char.lookAt(p.tpos.x, p.tpos.z);
  await line('Toji', who === 'boss' ? 'Owen t\'a ramené jusqu\'ici en te tirant par la manche. Brook et Khiele… ils ne plaisantent pas, hein ?' : 'Hé, ça va ? Owen t\'a retrouvé dans une coursive et t\'a ramené au quai.');
  await line('Toji', 'J\'ai soigné toute ton équipe avec ma trousse de Champion. Repose-toi deux secondes, et retourne leur montrer qui commande ici.');
  if (who === 'boss') await line('Toji', 'Un conseil : Primo-Groudon et Primo-Kyogre se battent pour la météo, et Méga-Rayquaza l\'annule. Profite de leur chaos… et garde un Abri sous la patte !');
  A.closeDialog();
}
function pairArena(P) { const room = ROOMS[P.room], fw = [Math.sin(P.yaw), Math.cos(P.yaw)]; const C = room.toWorld(P.C[0], P.C[1]); return { x: C.x, y: C.y, z: C.z, yaw: P.yaw, fw }; }
async function pairFight(P) {
  const ADV = A.ADV, f = F(); if (QG.busy || f[P.flag]) return;
  QG.busy = true; ADV.lock = true;
  const p = A.P(), a = npc(P.a.id), b = npc(P.b.id), ar = pairArena(P);
  try {
    const tpos = V3(ar.x - ar.fw[0] * 9.5, ar.y, ar.z - ar.fw[1] * 9.5); p.tpos.copy(tpos); p.tyaw = P.yaw;
    for (const n of [a, b]) if (n) n.char.lookAt(p.tpos.x, p.tpos.z);
    cine(V3(ar.x - ar.fw[0] * 16, ar.y + 5, ar.z - ar.fw[1] * 16), V3(ar.x + ar.fw[0] * 9, ar.y + 2, ar.z + ar.fw[1] * 9), true);
    if (!f.duoTuto) { f.duoTuto = true; await line(null, '⚔️ Premier combat Duo ! Tu commandes tes DEUX Pokémon : choisis une capacité et une cible pour chacun. Les attaques de zone (🌐 / 🎯🎯) touchent plusieurs Pokémon, mais font 25 % de dégâts en moins.'); }
    for (const [nm, l] of P.intro) { const n = nm === P.a.name ? a : b; if (n) n.char.play('talk'); await line(`${(nm === P.a.name ? P.a : P.b).title} ${nm}`, l); }
    A.closeDialog(); endCine();
    const tier = P.id.startsWith('q2') ? 2 : 1;
    const won = await startDuoBattle({ foes: [leveled(P.a, P.lv, tier), leveled(P.b, P.lv, tier)], arena: ar, music: P.music, title: P.title,
      placeTrainer: (pos, yaw) => { p.tpos.copy(pos); p.tyaw = yaw; } });
    if (won === null) return;
    if (won) {
      f[P.flag] = true; p.money += P.prize;
      for (const [nm, l] of P.lose) await line(`${(nm === P.a.name ? P.a : P.b).title} ${nm}`, l);
      await line(null, `Tu remportes ${P.prize} ₽ !`);
      // ils s'écartent du passage
      const rt = [ar.fw[1], -ar.fw[0]]; if (a) A.walkW(a, a.char.group.position.x - rt[0] * 1.2, a.char.group.position.z - rt[1] * 1.2, 3); if (b) A.walkW(b, b.char.group.position.x + rt[0] * 1.2, b.char.group.position.z + rt[1] * 1.2, 3);
      const left = PAIRS.filter(q => q.room === P.room && !f[q.flag]).length;
      if (!left) { Sound.jingle && Sound.jingle('item'); A.X().toast(P.room === 'qg1' ? '🔓 L\'ascenseur vers le niveau -2 est déverrouillé !' : '🔓 L\'ascenseur vers le niveau -3 est déverrouillé !', 4200); }
    } else {
      await line(`${P.a.title} ${P.a.name}`, 'Ha ! Reviens quand tu sauras commander deux Pokémon à la fois !');
      QG.cool = P.id; await blackout('pair');
    }
    A.X().saveGame(); A.X().updateHUD && A.X().updateHUD(true);
  } finally { A.closeDialog(); endCine(); QG.busy = false; ADV.lock = false; }
}

/* --- le cœur de commande : Brook et Khiele --- */
async function bossIntro() {
  const ADV = A.ADV, f = F(), room = ROOMS.qg3; if (QG.busy || f.qgBossVu || f.qgBoss) return;
  QG.busy = true; ADV.lock = true;
  try {
    const br = npc('brook'), kh = npc('khiele');
    cine(room.toWorld(0, 40).add(V3(0, 20, 6)), room.toWorld(0, 0).add(V3(0, 8, 0)), true);
    await line(null, 'Une salle ronde, immense, sous un dôme strié de néons. Au centre, des consoles projettent trois silhouettes colossales : Groudon, Kyogre… et Rayquaza.');
    cine(room.toWorld(0, 20).add(V3(0, 3, 0)), room.toWorld(0, 7.6).add(V3(0, 2.2, 0)));
    br.char.lookAt(A.P().tpos.x, A.P().tpos.z); kh.char.lookAt(A.P().tpos.x, A.P().tpos.z);
    await line('Brook', 'Willkommen. Le jeune dresseur… seul. Ton ami le Champion de l\'eau attend sagement au quai, ja ? Quel courage. Ou quelle inconscience.');
    await line('Brook', 'Tu penses vraiment pouvoir arrêter le projet ZÉRO ? Réveiller le trio originel, plier la terre, la mer et le ciel… Nos ambitions dépassent ton simple entendement.');
    kh.char.play('talk');
    await line('Khiele', 'Laisse tomber, Brook. Ils ne comprennent jamais rien à la grandeur du plan. Il veut juste se battre.');
    await line('Khiele', 'Faisons-lui plaisir et montrons-lui ce qu\'est la vraie puissance ! Komm schon, lass uns kämpfen !');
    br.char.play('no');
    await line('Brook', '… Et cette fois, Khiele, garde ton orage loin de mon soleil.');
    await line('Khiele', 'Ton soleil ? C\'est MON Kyogre qui porte cette équipe depuis le début, Liebling.');
    await line(null, 'Le combat Duo final contre les leaders de la Team Flichte commence ! Les légendes de la terre, de la mer et du ciel se dressent devant toi. La musique devient incroyablement épique !');
    A.closeDialog(); endCine();
    f.qgBossVu = true; A.X().saveGame();
  } finally { A.closeDialog(); endCine(); QG.busy = false; ADV.lock = false; }
  await bossFight(true);
}
async function bossFight(direct) {
  const ADV = A.ADV, f = F(); if (QG.busy || f.qgBoss) return;
  if (!f.qgBossVu) return bossIntro();
  QG.busy = true; ADV.lock = true;
  const p = A.P(), room = ROOMS.qg3;
  try {
    if (!direct) { await line('Khiele', 'Tu reviens déjà ? Brook, il est têtu. J\'aime bien les têtus. Ils tombent de plus haut.'); A.closeDialog(); }
    const C = room.toWorld(0, 18);
    const won = await startDuoBattle({ foes: [leveled(BOSS.brook, 1, 2), leveled(BOSS.khiele, 1, 2)], arena: { x: C.x, y: C.y, z: C.z, yaw: Math.PI }, music: 'legende', title: 'COMBAT FINAL · BROOK & KHIELE',
      placeTrainer: (pos, yaw) => { p.tpos.copy(pos); p.tyaw = yaw; } });
    if (won === null) return;
    if (!won) {
      await line('Brook', 'Nein. Ce n\'était pas suffisant. Reviens quand tu seras prêt à affronter le projet ZÉRO.');
      await blackout('boss'); return;
    }
    f.qgBoss = true; p.money += 20000; A.X().saveGame();
    await aftermath();
  } finally { A.closeDialog(); endCine(); QG.busy = false; ADV.lock = false; }
}

/* --- l'effondrement, la remontée, les Champions --- */
function alarm(on) {
  let el = document.getElementById('qgAlarm');
  if (!on) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'qgAlarm'; el.style.cssText = 'position:fixed;inset:0;z-index:30;pointer-events:none;background:radial-gradient(ellipse at center,transparent 40%,rgba(255,0,20,.5));animation:qgAl .9s ease-in-out infinite'; const st = document.createElement('style'); st.textContent = '@keyframes qgAl{0%,100%{opacity:.15}50%{opacity:1}}'; el.appendChild(st); document.body.appendChild(el); }
}
async function aftermath() {
  const room = ROOMS.qg3, br = npc('brook'), kh = npc('khiele'), p = A.P();
  cine(room.toWorld(0, 22).add(V3(0, 3, 0)), room.toWorld(0, 7.6).add(V3(0, 2.2, 0)), true);
  br.char.play('hit');
  await line('Brook', 'Unmöglich… Primo-Groudon, Méga-Rayquaza… vaincus par un enfant ?');
  await line('Khiele', 'Brook… Les orbes. Ils ne répondent plus. Le cœur du réacteur… il surchauffe !');
  alarm(true); rumble(3, 0.4); shake(0.8);
  await line(null, '⚠️ ALERTE ⚠️ Une sirène hurle. Les consoles s\'éteignent une à une, le dôme se fissure. Des blocs de roche s\'écrasent dans le gouffre.');
  // une ombre traverse le dôme
  { const sh = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(491), color: '#000000', transparent: true, opacity: 0.85 })); sh.scale.setScalar(9); sh.userData.noToon = true; scene.add(sh);
    cine(room.toWorld(0, 26).add(V3(0, 4, 0)), room.toWorld(0, -6).add(V3(0, 16, 0)));
    const t0 = performance.now(); await new Promise(res => { const step = () => { const k = Math.min(1, (performance.now() - t0) / 2600); sh.position.copy(room.toWorld(-40 + 80 * k, -8 + Math.sin(k * 3) * 6)).add(V3(0, 18 + Math.sin(k * 7) * 2, 0)); sh.material.opacity = Math.sin(k * Math.PI) * 0.9; if (k < 1) requestAnimationFrame(step); else res(); }; step(); });
    scene.remove(sh); sh.material.dispose(); }
  await line(null, '… Une silhouette noire vient de traverser le dôme. Un Pokémon ? Une ombre ? Elle a disparu dans la roche, comme absorbée.');
  await line('Brook', 'Rückzug ! Khiele, on se replie ! … Le projet ZÉRO n\'est pas terminé, Kind. Wir sehen uns wieder.');
  await line(null, 'Dans sa fuite, Brook laisse tomber une carte magnétique frappée d’une fusée. Tu la ramasses : c’est le {b}code de mise à feu de la LUMI-1{/b} !');
  F().qgCode = true; Sound.jingle && Sound.jingle('item'); A.X().toast('🔑 Code de mise à feu de la LUMI-1 récupéré !', 4200);
  await line('Khiele', 'Tschüss ! Essaie de ne pas finir sous un rocher, ce serait dommage. Pour nous.');
  A.closeDialog(); await A.fade(true); br.char.group.visible = false; kh.char.group.visible = false; endCine();
  await line(null, 'Tu remontes en courant les trois niveaux. Les passerelles tanguent, les néons explosent… Au quai, le moteur de la foreuse rugit déjà !');
  await line('Toji', 'MONTE ! MONTE, MONTE, MONTE ! Owen, lâche ce Bretzel !');
  A.closeDialog(); alarm(false);
  QG.song = drillSong(); alarm(true);
  await drillRide({ dir: 'up', bands: ['flichte', 'magma', 'basalte', 'granite', 'fossiles', 'gres', 'terre'], speed: 44, song: QG.song, keepSong: true, inten: 1, maxDepth: 412,
    shots: [['top', 3], ['side', 3.5], ['low', 2.5], ['cabin', 3], ['wide', 3.5]],
    script: async R => {
      await wait(300); await line('Toji', 'Plein gaz ! Owen, tiens le volant ! … Non, Owen, ne MORDS pas le volant !'); A.closeDialog();
      await R.until(120); R.view('wide', 5); await line(null, 'Sous la foreuse, des pans entiers de roche s’effondrent. Le grondement remonte le long du puits comme une vague.'); A.closeDialog();
      await R.until(250); R.view('cabin', 4); await line('Toji', 'Encore un peu… encore un peu… Je vois la lumière ! Enfin, je crois que c’est la lumière. Ou un Taupiqueur avec une lampe.'); A.closeDialog();
    } });
  alarm(false);
  // la sortie à la surface
  goSurface(FS.x - 6, FS.z + 3, Math.PI * 0.8);
  F().qgDown = true; syncNow();
  for (const id of ['chMerguez', 'chK6', 'chMax', 'chKinku']) { const n = npc(id); if (n) n.char.group.visible = true; }
  cine(W(FS.x - 16, FS.z + 14).add(V3(0, 7, 0)), W(FS.x, FS.z).add(V3(0, 2, 0)), true);
  await wait(60); await A.fade(false);
  await emergeForeuse(2200);
  if (QG.song) { QG.song.finale(); const s = QG.song; QG.song = null; setTimeout(() => s.stop(3), 5200); }
  await line(null, '(La foreuse émerge à la surface dans un bruit de métal et de poussière. Sous la base, le QG gronde une dernière fois… puis s\'effondre totalement.)');
  rumble(2, 0.3); shake(0.4);
  const toji = npc('tojiTmp'); toji.char.group.visible = true; toji.char.group.position.copy(W(FS.x - 3.6, FS.z + 3.4)); toji.char.lookAt(p.tpos.x, p.tpos.z);
  const o = owenSprite(); o.scene = true; o.sp.visible = true; o.sp.position.copy(W(FS.x - 4.6, FS.z + 4.6)); o.follow = toji;
  cine(p.tpos.clone().add(V3(-7, 3.5, 8)), toji.char.group.position.clone().add(V3(0, 1.6, 0)));
  await line('Toji', 'Pfiou ! Ça, c\'était de l\'évasion. Owen en tremble encore. Tu as survécu, c\'est le principal. Regarde, on a de la visite !');
  await champions();
}
async function champions() {
  const p = A.P(), f = F(), me = npc('chMerguez'), k6 = npc('chK6'), mx = npc('chMax'), ki = npc('chKinku'), toji = npc('tojiTmp');
  const crowd = [me, k6, mx, ki].filter(Boolean);
  cine(W(FS.x - 10, FS.z - 4).add(V3(0, 5, 0)), W(664, 1832).add(V3(0, 1.6, 0)));
  await line(null, 'Sur la piste, près de la fusée, plusieurs silhouettes vous attendent : Merguez, K6, Max et le Maître Kinku. Les Champions d\'Arène se précipitent vers vous !');
  A.closeDialog();
  await Promise.all(crowd.map((n, i) => A.walkW(n, p.tpos.x + 3.5 + (i % 2) * 2.2, p.tpos.z - 4 + i * 2.2, 9)));
  for (const n of crowd) { n.char.lookAt(p.tpos.x, p.tpos.z); n.char.play('cheer'); }
  cine(p.tpos.clone().add(V3(-5, 3.2, 7)), W(FS.x - 2, FS.z - 2).add(V3(0, 1.6, 0)));
  me.char.play('talk'); await line('Merguez', 'C\'était un sacré feu d\'artifice sous terre ! Félicitations, gamin ! J\'aurais bien aimé mettre une raclée à ce Brook moi-même, mais tu t\'en es sorti comme un chef.');
  k6.char.play('talk'); await line('Kassis « K6 »', 'Vaincre Brook et Khiele, deux leaders d\'un coup… C\'est stratégiquement impeccable. Je n\'aurais pas fait mieux. Ton équipe a été à la hauteur.');
  ki.char.play('talk'); await line('Maître Kinku', 'Deux Pokémon à la fois, sous la terre, face au trio originel… La vérité était dans ce combat. Et elle était de ton côté.');
  mx.char.play('wave'); await line('Max', '… (Max lève le pouce. Pour lui, c\'est un discours entier.)');
  toji.char.play('talk'); await line('Toji', 'Et ce n\'est pas tout ! Vous n\'imaginez pas ce qu\'on a vu juste avant… Un Pokémon sombre, une ombre…');
  me.char.play('no'); await line('Merguez', 'Un Pokémon sombre ? Pff, tu racontes n\'importe quoi comme d\'hab, Toji ! Le gamin a gagné, c\'est tout ce qui compte.');
  await line('Kassis « K6 »', 'Une anomalie dimensionnelle juste après le combat ? C\'est statistiquement intéressant. Il faudra enquêter là-dessus.');
  await line('Merguez', 'Toujours à vouloir tout analyser ! Tu mets des tableurs dans tes sandwichs, toi.');
  await line('Kassis « K6 »', 'Et toi, tu mets des merguez dans tes stratégies. On voit le résultat.');
  await line('Maître Kinku', 'Silence, tous les deux. Vous vous chamaillez comme des Ouistempo dans un dojo.');
  await line('Max', '… (Max soupire. Un Racaillou roule dans le sable. Personne ne sait d\'où il vient.)');
  await line('Merguez', 'Bon, puisque tout est réglé, je rentre au chaud. T\'as assuré, gamin ! À plus !');
  A.closeDialog();
  // les départs, chacun sur son Pokémon
  const ride = async (n, dex, h, kind, text) => {
    n.char.play('throw'); Sound.throw && Sound.throw(); const base = n.char.group.position.clone(); sparkle(base.clone().add(V3(0, 1.5, 0)), 1.2, '#ffffff', 16, 4);
    const sp = mount(dex, base.clone().add(V3(0.8, 0, 0)), h); Sound.cry && Sound.cry(false);
    cine(base.clone().add(V3(-8, 3, 9)), base.clone().add(V3(0, 2.5, 0)));
    if (text) await line(n.title ? `${n.title} ${n.name}` : n.name, text); A.closeDialog();
    n.char.group.position.y += h * 0.45; const p0 = n.char.group.position.clone(), s0 = sp.position.clone(), t0 = performance.now();
    await new Promise(res => { const step = () => { const k = Math.min(1, (performance.now() - t0) / 2600);
      const d = kind === 'fly' ? V3(k * 40, k * k * 60, -k * 30) : kind === 'hover' ? V3(-k * 30, k * 34, k * 40) : V3(k * 70, 0, k * 10);
      n.char.group.position.copy(p0).add(d); sp.position.copy(s0).add(d); if (kind === 'run') { sp.position.y = s0.y + Math.abs(Math.sin(k * 30)) * 0.5; n.char.group.position.y = p0.y + Math.abs(Math.sin(k * 30)) * 0.5; }
      if (Math.random() < 0.5) sparkle(sp.position.clone(), 0.6, kind === 'fly' ? '#ff8a3a' : '#e0c088', 2, 2);
      if (k < 1) requestAnimationFrame(step); else res(); }; step(); });
    n.char.group.visible = false; scene.remove(sp); sp.material.dispose();
  };
  await ride(me, 6, 4.6, 'fly', 'Dracaufeu ! À la maison, et vite : mes merguez vont refroidir !');
  await line('Kassis « K6 »', 'Je dois aussi retourner à mon arène pour finaliser mes tableaux de bord. Bonne chance pour la suite.');
  await ride(k6, 823, 4.4, 'fly', 'Corvaillus, cap au nord-ouest. Vitesse de croisière optimale, s\'il te plaît.');
  await ride(ki, 923, 3.2, 'run', 'Pohmarmotte ! Le dojo nous attend. Cours, cours comme l\'éclair !');
  await ride(mx, 142, 4.2, 'hover', '… (Max grimpe sur son Ptéra et s\'envole sans un mot.)');
  f.champsGone = true; A.X().saveGame();
  cine(p.tpos.clone().add(V3(-5, 3.2, 7)), toji.char.group.position.clone().add(V3(0, 1.6, 0)));
  toji.char.lookAt(p.tpos.x, p.tpos.z);
  await line('Toji', 'Ils sont incorrigibles. Toujours aussi bavards et pressés. Enfin, on a du pain sur la planche.');
  await line('Toji', 'La fusée pour l\'espace est prête, et tu as ton billet pour la 8e Arène ! On remonte à bord de la foreuse : elle peut aussi faire office de navette jusqu\'à la rampe de lancement principale. C\'est parti !');
  A.closeDialog();
  // la foreuse jusqu'à la rampe de lancement
  await A.fade(true); toji.char.group.visible = false; const o = owenSprite(); o.follow = null; o.sp.visible = false; o.scene = false;
  tunnel(true); document.querySelector('#qgTunnel .lbl').textContent = 'FOREUSE · MODE NAVETTE'; document.querySelector('#qgTunnel .rk').style.background = 'repeating-linear-gradient(90deg,#e0c088 0 60px,#d0b070 60px 140px,#c9a060 140px 160px)';
  rumble(2.2, 0.2); await line('Toji', 'Tu sais ce qu\'il y a là-haut ? Lumibrise, une planète aux reflets violets. Et une Arène, paraît-il, tenue par un certain Krostoss.');
  await line('Owen', 'Miaou !');
  await line('Toji', 'Owen dit qu\'il veut voir la Lune. Je crois surtout qu\'il veut savoir si elle est en fromage.');
  A.closeDialog();
  const fo = QG.foreuse; fo.position.set(RAMP.x - 14, Y(RAMP.x - 14, RAMP.z + 12), RAMP.z + 12); fo.rotation.set(0, Math.PI / 2, 0);
  goSurface(RAMP.x - 9, RAMP.z + 4, Math.PI * 0.75);
  f.qgFin = true; syncNow(); A.X().saveGame();
  tunnel(false); await A.fade(false);
  cine(W(RAMP.x - 20, RAMP.z + 16).add(V3(0, 4, 0)), W(PAD.x, PAD.z).add(V3(0, 26, 0)), true);
  await line(null, 'Te voilà au pied de la LUMI-1. Trente mètres de planches rouges, un nez d\'acier percé de hublots, quatre gros ressorts sous les ailerons… La fusée est prête à décoller.');
  await line('Toji', 'Prends ton temps. Quand tu seras prêt, monte à bord. L\'espace ne va pas s\'envoler. … Enfin, techniquement, si. Avec toi dedans.');
  A.closeDialog(); endCine();
  A.X().toast('🚀 La LUMI-1 est prête à décoller pour Lumibrise !', 6000);
}

/* =====================================================================
   5. CONSTRUCTION, SYNCHRONISATION, MISE À JOUR, OBJECTIF
   ===================================================================== */
export function buildQG(group) {
  const g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); g.userData.noCull = true; group.add(g); QG.g = g;
  buildPad(g); buildHQ();
  // le personnage temporaire de Toji pour les scènes en surface
  QG.signs = [
    { x: A.RX + FS.x - 4, z: A.RZ + FS.z, get prompt() { const f = F(); return f.qgBoss ? 'Regarder la foreuse' : 'Monter dans la foreuse (QG Flichte)'; }, act: async () => { const f = F(); if (!f.qgIntro) return line(null, 'Une foreuse ? Ici ? Elle n\'était pas là tout à l\'heure…'); if (f.qgBoss) return line(null, 'La foreuse de Toji, couverte de poussière. Le QG de la Team Flichte n\'est plus qu\'un tas de gravats, tout au fond.'); A.closeDialog(); await A.fade(true); await shortRide(true); } },
    { x: ROOMS.qg0.x - 3, z: ROOMS.qg0.z + 39, prompt: 'Remonter à la surface (foreuse)', act: async () => { if (F().qgBoss) return; A.closeDialog(); await A.fade(true); await shortRide(false); } },
    { x: ROOMS.qg0.x, z: ROOMS.qg0.z - 47, prompt: 'Entrer dans le QG de la Team Flichte', act: async () => { A.closeDialog(); Sound.sfx && Sound.sfx('door', 0.6); await A.fade(true); goRoom('qg1', 0, 36, Math.PI); await wait(300); await A.fade(false); } },
    { x: ROOMS.qg1.x, z: ROOMS.qg1.z + 38.5, prompt: 'Sortir du QG (vers la foreuse)', act: async () => { A.closeDialog(); Sound.sfx && Sound.sfx('door', 0.6); await A.fade(true); goRoom('qg0', 0, -44, 0); await wait(300); await A.fade(false); } },
    ...liftSigns('qg1', 0, -41, 1, { get prompt() { return QG.lift1 && QG.lift1.locked ? '🔒 Ascenseur verrouillé (bats les gardes de l\'étage)' : '▼ <b>Descendre</b> au niveau -2'; }, act: () => useLift('qg1', 'qg2', 0, 34, Math.PI) }),
    ...liftSigns('qg2', 0, 40, -1, { prompt: '▲ <b>Monter</b> au niveau -1', act: () => useLift('qg2', 'qg1', 0, -35, 0) }),
    ...liftSigns('qg2', 0, -44, 1, { get prompt() { return QG.lift2 && QG.lift2.locked ? '🔒 Ascenseur verrouillé (bats les gardes de l\'étage)' : '▼ <b>Descendre</b> au niveau -3'; }, act: () => useLift('qg2', 'qg3', 0, 40, Math.PI) }),
    ...liftSigns('qg3', 0, 44, -1, { prompt: '▲ <b>Monter</b> au niveau -2', act: () => useLift('qg3', 'qg2', 0, -38, 0) }),
    { x: A.RX + PAD.x - 16.5, z: A.RZ + PAD.z, r: 6, get prompt() { return F().qgFin ? '🚀 Monter à bord de la LUMI-1 (direction Lumibrise)' : 'Regarder la fusée'; }, act: boardLumi },
  ];
  A.ADV.signs.push(...QG.signs);
  buildPlanete();   // Lumibrise, la planète de la 8e Arène (là où se pose la LUMI-1)
}
async function useLift(from, to, lx, lz, yaw) {
  const f = F(), need = PAIRS.filter(q => q.room === from && !f[q.flag]);
  const down = (from === 'qg1' && to === 'qg2') || (from === 'qg2' && to === 'qg3');
  if (down && need.length) { await line(null, `L'ascenseur ne répond pas. Un écran clignote : « ACCÈS VERROUILLÉ — ${need.length} équipe${need.length > 1 ? 's' : ''} de garde encore active${need.length > 1 ? 's' : ''} à ce niveau. »`); return; }
  A.closeDialog(); Sound.sfx && Sound.sfx('drop', 0.5); rumble(1, 0.12);
  await A.fade(true); goRoom(to, lx, lz, yaw); await wait(350); await A.fade(false);
  // (l'intro des chefs au niveau -3 est lancée par qgUpdate, une fois l'action de l'ascenseur terminée :
  //  la lancer ici la faisait fermer aussitôt par la fin du panneau → dialogue invisible, caméra figée)
}
function syncNow() { qgSync(F()); }

/* =====================================================================
   LE VOYAGE VERS LUMIBRISE (espace.js : la fusée, le décollage, l'espace,
   l'atterrissage ; planete.js : le spatioport de Lumibrise)
   ===================================================================== */
/** le pas de tir de la Terre : la fusée, l'angle du plan large, où l'on pose le dresseur au retour */
/** le pas de tir de Lumibrise : on pose le dresseur 2,5 m plus près de l'échelle (avant, à 5 m du panneau de 4,6 m de portée : E ne proposait rien en descendant de la fusée) */
// et on filme décollage et atterrissage depuis le nord : depuis l'est, toute la ville dans le champ coûtait 2 à 3 fois plus cher (saccades)
function lumiPad() { const o = planetPad(); o.ramp.x += 2.5; o.yaw = Math.PI; return o; }
function earthPad() { return { rocket: sableRocket(), yaw: 2.79, ramp: W(PAD.x - 18, PAD.z), face: -Math.PI / 2, dust: '#e0c088' }; }
async function boardLumi() {
  const f = F();
  if (!f.qgFin) return line(null, 'La LUMI-1. Le personnel s\'affaire tout autour : le décollage n\'est pas pour tout de suite.');
  if (!f.lumi) {
    const toji = npc('tojiPad'); if (toji && toji.char.group.visible) { toji.char.lookAt(A.P().tpos.x, A.P().tpos.z); toji.char.play('talk'); }
    await line('Toji', 'C\'est le grand jour, {nom} ! Direction Lumibrise, la planète aux reflets violets. Krostoss, le Champion de la 8e Arène, t\'attend là-haut.');
    await line('Toji', 'La LUMI-1 connaît le chemin : elle fait l\'aller-retour toute seule. Pour rentrer, il suffira de remonter à bord.');
    await line('Owen', 'Miaou ! (Owen agite la patte. Il a finalement refusé la combinaison spatiale.)');
    await line('Toji', 'Allez, grimpe à l\'échelle et attache ta ceinture. Lancement du compte à rebours !');
  } else {
    const i = await A.ask(null, '🚀 Décoller pour Lumibrise ?', ['Oui, décollage !', 'Pas maintenant']); if (i) return;
  }
  A.closeDialog();
  const first = !f.lumi;
  try { await voyageLumibrise(!first); } catch (e) { console.error(e); }
  f.lumi = true; A.X().saveGame();
  await A.fade(false);
  if (first) {
    await line(null, 'La LUMI-1 se pose en douceur sur ses gros ressorts. L\'écoutille s\'ouvre sur un ciel violet où flotte une immense planète à anneaux…');
    A.closeDialog(); A.X().toast && A.X().toast('✦ Lumibrise, la ville des étoiles ✦', 5000);
    await planeteTour();   // la caméra survole la ville, puis revient sur le dresseur
    await line(null, 'Bienvenue sur Lumibrise ! L\'air sent la menthe, des spores lumineuses dansent au-dessus de l\'herbe turquoise.');
    await line(null, 'Le Centre Pokémon est au sud de la place, la boutique au nord. Les habitants ont sûrement plein de choses à te raconter ! (Pour rentrer sur Terre, remonte à bord de la LUMI-1.)');
  }
}
/** le retour sur Terre (le panneau au pied de l'échelle, sur Lumibrise) */
async function goHome() {
  const i = await A.ask(null, '🌍 Rentrer sur Terre, à la base spatiale de Sables-d\'Or ?', ['Oui, on rentre !', 'Pas maintenant']); if (i) return;
  A.closeDialog();
  try { await voyageTerre(); } catch (e) { console.error(e); }
  A.X().saveGame();
  await A.fade(false);
  await line('Toji', 'Bon retour sur Terre, {nom} ! Owen a gardé ta place au chaud. Quand tu voudras repartir, la LUMI-1 est prête.');
}
export function qgSync(f) {
  f = f || {}; const ADV = A.ADV;
  if (ADV.byId) for (const d of QG.whenDefs) { const n = ADV.byId[d.id]; if (n && !n.camHid && !n.gone) n.char.group.visible = !!d.when(f) && !(d.id === 'tojiQG' && QG.hideToji); }
  if (QG.crater) QG.crater.visible = !!f.qgIntro;
  if (QG.board) QG.board.material.map = QG.boardT[f.qgFin ? 1 : 0];
  if (QG.foreuse && !QG.busy) placeForeuseSurface(!!f.qgIntro && !f.qgFin);
  if (QG.foreuse && f.qgFin && !QG.busy) { QG.foreuse.visible = true; QG.foreuse.position.set(RAMP.x - 14, Y(RAMP.x - 14, RAMP.z + 12), RAMP.z + 12); QG.foreuse.rotation.set(0, Math.PI / 2, 0); }
  if (ADV.byId) for (const [id, g] of Object.entries(QG.guardPos)) { const n = ADV.byId[id], Rm = ROOMS[g.room]; if (!n || !Rm) continue; const [x, z] = f[g.flag] ? g.aside : g.at; n.char.group.position.x = Rm.x + x; n.char.group.position.z = Rm.z + z; }
  if (QG.lift1) QG.lift1.locked = PAIRS.some(q => q.room === 'qg1' && !f[q.flag]);
  if (QG.lift2) QG.lift2.locked = PAIRS.some(q => q.room === 'qg2' && !f[q.flag]);
}
/** Toji pour les scènes en surface : un personnage créé à la demande */
export async function qgSceneChars(makeChar, C) {
  const char = await makeChar({ ...C.maelle, nom: 'Champion Toji' }); char.group.visible = false;   // (même nom que dans l'Arène : même personnage)
  const n = { id: 'tojiTmp', name: 'Toji', title: 'Champion', char, ry: 0, still: false, home: char.group.position.clone(), scene: true };
  A.ADV.npcs.push(n); A.ADV.byId.tojiTmp = n;
}
export function qgUpdate(dt, p) {
  const ADV = A.ADV, t = G.time, f = F();
  planeteUpdate(dt, p);
  if (isDuo()) updateDuo(dt);
  const room = p.island && p.island.interior ? p.island : null, hq = room && QG.rooms[room.id];
  // ce qui bouge (seulement si c'est à l'écran)
  const camLx = camera.position.x - A.RX, camLz = camera.position.z - A.RZ, near = !room && camLz > 1650 && camLz < 2050 && camLx > 520 && camLx < 820;
  if (QG.g) QG.g.visible = near || !!ADV.cine;
  if (near || hq || ADV.cine) for (const fn of QG.fx) fn(dt, t);
  if (QG.antreFx && ROOMS.qg0 && ROOMS.qg0.group.visible) {
    if (QG.gate) { const gw = ROOMS.qg0.toWorld(0, -50), near0 = room && room.id === 'qg0' && Math.hypot(p.tpos.x - gw.x, p.tpos.z - gw.z) < 18; QG.gate.open += ((near0 ? 1 : 0) - QG.gate.open) * Math.min(1, dt * 1.6); }
    for (const fn of QG.antreFx) fn(dt, t);
  }
  spinDrill(QG.foreuse, dt); spinDrill(QG.dockForeuse, dt * 0.3);
  if (hq && room.fxList) { for (const fn of room.fxList) fn(dt, t); if (QG.chase) for (const tx of QG.chase) tx.offset.x -= dt * 0.7; }
  { const inQ1 = !!(hq && room.id === 'qg0'), o = inQ1 ? owenSprite() : QG.owen; if (o && !o.scene && !o.hop) { const tq = npc('tojiQG'), show = inQ1 && f && f.qgIntro && !f.qgBoss && tq && tq.char.group.visible; o.sp.visible = !!show; o.follow = show ? tq : null; } }
  if (QG.owen) { const o = QG.owen; if (o.hop) o.hop(); else if (o.follow && o.follow.char.group.visible) { const g = o.follow.char.group.position; o.sp.position.lerp(V3(g.x - 1.2, g.y, g.z + 0.8), 1 - Math.exp(-dt * 4)); } }
  // les ouvriers travaillent (de temps en temps, un geste)
  QG.workT = (QG.workT || 0) - dt; if (QG.workT <= 0 && near && ADV.byId) { QG.workT = 1.2; const ws = ADV.npcs.filter(n => n.work && n.char.group.visible && !n.walk); const n = ws[Math.floor(Math.random() * ws.length)]; if (n) n.char.play(Math.random() < 0.7 ? 'talk' : 'throw'); }
  QG.syncT = (QG.syncT || 0) - dt; if (QG.syncT <= 0) { QG.syncT = 0.5; qgSync(f); }
  if (!f || ADV.lock || QG.busy || isDuo() || (A.X().blocked && A.X().blocked())) return;
  const lx = p.tpos.x - A.RX, lz = p.tpos.z - A.RZ;
  // l'interception, à l'approche du pas de tir
  if (!room && f.badge7 && !f.qgIntro && inSpace(lx, lz) && lx > 640) { interception(); return; }
  // les combats Duo : on s'approche, ils engagent le combat
  if (hq) {
    for (const P of PAIRS) {
      if (P.room !== room.id || f[P.flag]) continue;
      const C = room.toWorld(P.C[0], P.C[1]), d = Math.hypot(p.tpos.x - C.x, p.tpos.z - C.z);
      if (QG.cool === P.id) { if (d > 14) QG.cool = null; continue; }
      if (d < 10) { pairFight(P); return; }
    }
    if (room.id === 'qg3' && !f.qgBoss && !f.qgBossVu) { bossIntro(); return; }
  }
}
export function qgObjective(p, f, room, { npc: npcAt }) {
  if (!f.badge7) return null;
  const rid = room && room.id, R = id => ROOMS[id];
  if (f.qgFin) { const po = planeteObjective(p); if (po) return po; return f.lumi ? { t: 'Retourne sur Lumibrise', s: 'La LUMI-1 t\'attend sur le pas de tir de la base spatiale', at: W(PAD.x - 16.5, PAD.z) } : { t: 'Monte à bord de la LUMI-1 !', s: 'Direction Lumibrise, la planète de la 8e Arène : l\'échelle est à l\'ouest du pas de tir', at: W(PAD.x - 16.5, PAD.z) }; }
  if (!f.qgIntro) return { t: 'Va voir la fusée de la base spatiale', s: 'À l\'est de Sables-d\'Or : on raconte que la Team Flichte rôde autour de la LUMI-1…', at: W(664, 1834) };
  if (f.qgBoss) return { t: 'Rejoins Toji', s: 'Sur la piste de décollage', at: W(FS.x, FS.z) };
  const left = r => PAIRS.filter(q => q.room === r && !f[q.flag]);
  if (rid === 'qg0') return { t: 'Entre dans le QG de la Team Flichte', s: 'Au bout de la chaussée de basalte, derrière le grand portail', at: R('qg0').toWorld(0, -47), room: 'qg0' };
  if (rid === 'qg1') { const l = left('qg1'); if (l.length) return { t: `QG Flichte, niveau -1 : ${3 - l.length} / 3 combats Duo`, s: 'Combats Duo : tes deux premiers Pokémon ouvrent le combat', at: R('qg1').toWorld(l[0].C[0], l[0].C[1]), room: 'qg1' }; return { t: 'Prends l\'ascenseur vers le niveau -2', s: 'Au fond du hall, au nord', at: R('qg1').toWorld(0, -41), room: 'qg1' }; }
  if (rid === 'qg2') { const l = left('qg2'); if (l.length) return { t: `QG Flichte, niveau -2 : ${4 - l.length} / 4 combats Duo`, s: 'Chercheurs, ingénieurs, gardes, élite… Abri et attaques de zone sont tes amis', at: R('qg2').toWorld(l[0].C[0], l[0].C[1]), room: 'qg2' }; return { t: 'Prends l\'ascenseur vers le niveau -3', s: 'Le cœur de commande : Brook et Khiele t\'attendent', at: R('qg2').toWorld(0, -44), room: 'qg2' }; }
  if (rid === 'qg3') return { t: 'Bats Brook et Khiele', s: 'Combat Duo final · Primo-Groudon, Primo-Kyogre, Méga-Rayquaza…', at: R('qg3').toWorld(0, 7.6), room: 'qg3', badge: true };
  return { t: 'Retourne au QG de la Team Flichte', s: 'La foreuse de Toji t\'attend près du pas de tir', at: W(FS.x, FS.z) };
}
