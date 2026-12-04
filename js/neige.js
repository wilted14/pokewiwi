/* =====================================================================
   LE GRAND NORD (de la 5e à la 6e Arène)
   - La dispute de Merguez et Drake devant l'aérodrome de Lacsérène
   - L'aérodrome (piste, aérogare éclairée, tour de contrôle, personnel de piste)
   - Le vol : décollage, mer de nuages, mer blanche, premiers sommets enneigés
   - L'atterrissage dans la tempête de neige, au Grand Nord
   - La Route 6 : sentier escarpé, pont gelé, passage rocheux, Col des Rafales
     (glace qui glisse, neige profonde, rafales, blocs de glace, zone d'ombre),
     hautes herbes enneigées, dresseurs du froid
   - Cimegivre, la ville de Drake, et son palais de glace (6e Arène)
   Branché sur aventure.js par initNeige(api).
   ===================================================================== */
import { THREE, scene, camera, G, TAU, clamp, lerp, smooth, fbm, canvasTex, monTexture, glowTex, softTex, sparkTex, mulberry32 } from './core.js';
import { Sound } from './audio.js';
import { healAll } from './combat-ui.js';
import { fancySign } from './enseignes.js';
import { EXTRA_LANDS } from './world.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let A = null;   // outils d'aventure.js
export function initNeige(api) { A = api; }
const wait = ms => new Promise(r => setTimeout(r, ms));
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const inBattle = () => document.body.classList.contains('in-battle');
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
const L5 = (dex, level, extra = {}) => ({ dex, level, ...extra });

/* =====================================================================
   GÉOMÉTRIE (coordonnées locales de la région)
   ===================================================================== */
function segD(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L, 0, 1); return Math.hypot(ax + dx * t - px, az + dz * t - pz); }
function lineD(px, pz, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }
function rectD(px, pz, [x0, x1, z0, z1]) { const dx = Math.max(x0 - px, 0, px - x1), dz = Math.max(z0 - pz, 0, pz - z1); return Math.hypot(dx, dz); }

/* ---- Lacsérène : l'aérodrome, juste au sud du dojo ---- */
const AP = [150, 268, -326, -186];
const AP_Y = 4.2;
const RWS = { x0: 152, x1: 268, z: -302, hw: 10 };   // piste est-ouest : on décolle vers l'est, vers la mer
const TERM = [174, 230, -252, -230];                  // aérogare
const PARK = [202, -276];                              // l'avion au parking, nez à l'est
const DSP = [203, -214];                               // là où Merguez et Drake se disputent

/* ---- le Grand Nord ---- */
export const NORD_Z = 1000;   // au-delà : le Grand Nord (relief à part)
const SA = [-114, -8, 1094, 1342];                    // aérodrome du Grand Nord
const APPROACH = [-150, -26, 1000, 1100];             // couloir d'approche (pas de montagne devant la piste)
const RWN = { x: -88, z0: 1102, z1: 1334, hw: 11 };   // piste nord-sud
const NTERM = [-58, -26, 1196, 1230];                  // petite aérogare
const NPARK = [-88, 1266];                             // l'avion s'arrête ici
const R6 = [[-40, 1336], [-14, 1372], [30, 1400], [12, 1442], [-38, 1470], [-60, 1500], [-60, 1560], [-50, 1600], [-62, 1650], [-48, 1700], [-50, 1748]];
const G1 = [8, 92, 1352, 1430];                        // prairie enneigée du sentier escarpé
const COL = [-190, 74, 1600, 1722];                    // le Col des Rafales
const SHADOW = [-190, -100, 1600, 1722];               // zone d'ombre au pied de la falaise
const CITY = [-172, 72, 1744, 1932];                   // Cimegivre
const RAV = { z: 1530, hw: 13 };                       // le ravin
const BRIDGE = { x: -60, hw: 2.6, z0: 1510, z1: 1550 };
const STREETS = [[[-50, 1744], [-50, 1880]], [[-104, 1822], [4, 1822]]];
const PLAZA = [-50, 1822, 20];
const GYM = { x: -50, z: 1898, w: 40, d: 30 };
/* plaques de glace (on glisse), congères (on s'enfonce), rangées de blocs de glace (on contourne) */
const ICE = [[-12, 1660, 8], [36, 1676, 6.5], [-118, 1704, 7.5], [-150, 1626, 6], [60, 1614, 5], [22, 1452, 5], [-44, 1588, 4.2], [-74, 1170, 5.5]];
const DRIFT = [[-96, 1616, 7], [-150, 1668, 9], [44, 1640, 7], [-22, 1712, 6], [-84, 1708, 6], [58, 1382, 6], [-2, 1466, 5]];
const ROWS = [{ z: 1646, x0: -190, x1: 22 }, { z: 1690, x0: -128, x1: 74 }];

const ROUTE_H = lz => 5 + 17 * smooth(1340, 1500, lz) + 2 * smooth(1500, 1600, lz) + 6 * smooth(1600, 1730, lz) + 4 * smooth(1724, 1764, lz);
/** distance au domaine praticable du Grand Nord */
function nordWD(lx, lz) { return Math.min(rectD(lx, lz, SA), lineD(lx, lz, R6) - 7, rectD(lx, lz, G1), rectD(lx, lz, COL), rectD(lx, lz, CITY)); }
/** domaine praticable ajouté à la région (≤ 0 : on peut marcher) */
export function neigeWD(lx, lz) { return lz > NORD_Z ? nordWD(lx, lz) : lx < 120 || lz > -150 ? 1e9 : rectD(lx, lz, AP); }
/** l'aérodrome de Lacsérène est tout plat */
export function aeroFlat(lx, lz, h) { if (lx < 120 || lz > -168 || lz < -360) return h; const d = rectD(lx, lz, AP); return d < 16 ? lerp(AP_Y, h, smooth(1, 16, d)) : h; }
/** relief du Grand Nord : la route qui monte, des montagnes tout autour, le ravin, la côte */
export function neigeH(lx, lz) {
  const dw = nordWD(lx, lz), d = Math.min(dw, rectD(lx, lz, APPROACH));
  let h = ROUTE_H(lz) + fbm(lx * 0.05 + 11, lz * 0.05, 2) * (d > 0 ? 0.9 : 0.22);
  if (d > 0) h += smooth(0, 30, d) * (12 + 26 * (0.5 + 0.5 * fbm(lx * 0.012 + 7, lz * 0.012, 3))) + Math.max(0, d - 35) * 0.5;
  const ds = rectD(lx, lz, SA); if (ds < 6) h = lerp(5, h, smooth(0, 6, ds));   // la piste
  for (const [x, z, r] of DRIFT) { const q = 1 - Math.hypot(lx - x, lz - z) / r; if (q > 0) h += 0.85 * smooth(0, 0.75, q); }   // congères
  const rv = Math.abs(lz - RAV.z); if (rv < RAV.hw + 4 && lx > -280 && lx < 200) h -= smooth(RAV.hw + 4, RAV.hw - 2, rv) * 18;   // le ravin
  const e = Math.hypot((lx + 60) / 330, (lz - 1530) / 520); if (e > 0.88) h = lerp(h, -14, smooth(0.88, 1.0, e));   // la côte
  return h;
}
/** obstacles « durs » : le ravin (on passe par le pont) */
export function neigeBlocked(lx, lz) {
  if (lz < NORD_Z) return false;
  if (Math.abs(lz - RAV.z) < RAV.hw + 4 && Math.abs(lx - BRIDGE.x) > BRIDGE.hw) return true;
  return false;
}
/** sol spécial : glace (on glisse), neige profonde (on ralentit), rafales (on est poussé) */
const GU = { t: 4, g: 0, k: 0, dir: [1, 0.12], v: [0, 0] };
const SF = { ice: false, deep: 0, wind: null };
export function neigeSurface(lx, lz) {
  if (lz < NORD_Z || !A) return null;
  let ice = false, deep = 0;
  for (const [x, z, r] of ICE) if ((lx - x) ** 2 + (lz - z) ** 2 < r * r) { ice = true; break; }
  if (!ice) for (const [x, z, r] of DRIFT) if ((lx - x) ** 2 + (lz - z) ** 2 < r * r * 0.8) { deep = 0.5; break; }
  const windy = GU.k > 0.02 && windZone(lx, lz);
  if (!ice && !deep && !windy) return null;
  SF.ice = ice; SF.deep = deep; SF.wind = windy ? GU.v : null; return SF;
}
const windZone = (lx, lz) => rectD(lx, lz, COL) <= 0 || (Math.abs(lz - RAV.z) < RAV.hw + 6 && Math.abs(lx - BRIDGE.x) < 6);
const onBridgeN = (lx, lz) => lz > BRIDGE.z0 && lz < BRIDGE.z1 && Math.abs(lx - BRIDGE.x) < BRIDGE.hw + 0.3;
export function neigeGround(lx, lz) {
  if (onBridgeN(lx, lz)) return 'bois';
  for (const [x, z, r] of ICE) if ((lx - x) ** 2 + (lz - z) ** 2 < r * r) return 'carreaux';
  if (rectD(lx, lz, CITY) <= 0 && STREETS.some(s => lineD(lx, lz, s) < 3.4)) return 'pave';
  return 'neige';
}
/** nom de la zone (bannière, musique, ambiance) */
export function neigeZone(lx, lz) {
  if (lz < NORD_Z) return lx > 140 && lz < -185 && rectD(lx, lz, AP) <= 0 ? 'Aérodrome de Lacsérène' : null;
  if (lz < 1338 && rectD(lx, lz, SA) <= 0) return 'Aérodrome du Grand Nord';
  if (lz < 1742) return 'Route 6';
  return 'Cimegivre';
}
/** pas de barrière en bois au bout de la piste de Lacsérène (l'avion décolle par là) */
export function neigeFenceSkip(x, z) { return x > 140 && Math.abs(z - RWS.z) < RWS.hw + 4 && (x < RWS.x0 + 6 || x > RWS.x1 - 8); }

/* =====================================================================
   PETITS OUTILS DE CONSTRUCTION
   ===================================================================== */
function bx(parent, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; b.castShadow = b.receiveShadow = true; parent.add(b); return b; }
function cyl(parent, rt, rb, h, m, x, y, z, seg = 12) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; parent.add(c); return c; }
function glow(parent, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; parent.add(sp); return sp; }
const H = (lx, lz) => A.heightLocal(lx, lz);
function boxL(x0, x1, z0, z1) { A.REGION.boxes.push({ x0: A.RX + x0, x1: A.RX + x1, z0: A.RZ + z0, z1: A.RZ + z1 }); }
function colL(lx, lz, r) { A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r }); }
function floorL(x0, x1, z0, z1, y) { A.addFloor(A.RX + (x0 + x1) / 2, A.RZ + (z0 + z1) / 2, 0, (x1 - x0) / 2, (z1 - z0) / 2, y); }
const NS = { anims: [], fx: [], mons: [], whenDefs: [], planeS: null, planeN: null, north: null, south: null, snow: null, streaks: null, powder: [], engine: null, engG: 0 };
const tween = (dur, fn) => new Promise(res => { let t = 0; NS.anims.push(dt => { t += dt; const k = Math.min(1, t / dur); fn(k, t); if (k >= 1) { res(); return true; } return false; }); });

/* ---- textures ---- */
let TX = null;
function texs() {
  if (TX) return TX;
  const rwy = (snowy) => canvasTex(256, 1024, (c, W, Hh) => {
    c.fillStyle = '#3c3f44'; c.fillRect(0, 0, W, Hh);
    for (let i = 0; i < 2600; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.12)' : 'rgba(255,255,255,.06)'; c.fillRect(Math.random() * W, Math.random() * Hh, 2, 2); }
    c.fillStyle = '#f4f4f0'; c.fillRect(10, 0, 6, Hh); c.fillRect(W - 16, 0, 6, Hh);
    for (let y = 70; y < Hh - 70; y += 60) c.fillRect(W / 2 - 3, y, 6, 32);
    for (const y0 of [12, Hh - 52]) for (let x = 30; x < W - 30; x += 22) c.fillRect(x, y0, 12, 40);
    if (snowy) { for (let i = 0; i < 160; i++) { const x = Math.random() * W, y = Math.random() * Hh, gr = c.createRadialGradient(x, y, 1, x, y, 14 + Math.random() * 26); gr.addColorStop(0, 'rgba(240,246,250,.75)'); gr.addColorStop(1, 'rgba(240,246,250,0)'); c.fillStyle = gr; c.fillRect(x - 40, y - 40, 80, 80); }
      c.fillStyle = 'rgba(240,246,250,.85)'; c.fillRect(0, 0, 10, Hh); c.fillRect(W - 10, 0, 10, Hh); }
  }, false);
  const ice = canvasTex(256, 256, (c, W, Hh) => { const gr = c.createLinearGradient(0, 0, W, Hh); gr.addColorStop(0, '#dcf4ff'); gr.addColorStop(1, '#a6d8ee'); c.fillStyle = gr; c.fillRect(0, 0, W, Hh); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 1.5; for (let i = 0; i < 36; i++) { let x = Math.random() * W, y = Math.random() * Hh; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 4; q++) { x += (Math.random() - 0.5) * 60; y += (Math.random() - 0.5) * 60; c.lineTo(x, y); } c.stroke(); } }, false);
  const floe = canvasTex(512, 512, (c, W, Hh) => { c.fillStyle = '#7fb3cc'; c.fillRect(0, 0, W, Hh); for (let i = 0; i < 90; i++) { const x = Math.random() * W, y = Math.random() * Hh, r = 14 + Math.random() * 46; c.fillStyle = Math.random() < 0.7 ? '#f2f7fa' : '#dbe9f1'; c.beginPath(); for (let k = 0; k < 7; k++) { const a = k / 7 * TAU, rr = r * (0.7 + Math.random() * 0.4); c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } c.fill(); } }, false);
  const conc = canvasTex(256, 256, (c, W, Hh) => { c.fillStyle = '#8e9196'; c.fillRect(0, 0, W, Hh); for (let i = 0; i < 1400; i++) { c.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.08)' : 'rgba(255,255,255,.07)'; c.fillRect(Math.random() * W, Math.random() * Hh, 2, 2); } c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; for (let x = 0; x <= W; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, Hh); c.stroke(); c.beginPath(); c.moveTo(0, x); c.lineTo(W, x); c.stroke(); } c.fillStyle = '#ffd23a'; c.fillRect(W / 2 - 3, 0, 6, Hh); }, false);
  const windows = (col) => canvasTex(256, 128, (c, W, Hh) => { c.fillStyle = '#26303a'; c.fillRect(0, 0, W, Hh); for (let x = 6; x < W; x += 32) for (let y = 8; y < Hh; y += 40) { const lit = Math.random() < 0.8; c.fillStyle = lit ? col : '#3a4652'; c.fillRect(x, y, 24, 30); } }, false);
  TX = { rwyS: rwy(false), rwyN: rwy(true), ice, floe, conc, winWarm: windows('#ffd890'), winCold: windows('#bfe9ff') };
  for (const t of Object.values(TX)) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; }
  return TX;
}

/* =====================================================================
   L'AVION (bimoteur à hélices, aile haute, livrée LumiAir)
   ===================================================================== */
let PM = null;
function planeMats() {
  if (PM) return PM;
  const livery = canvasTex(512, 384, (c, W, Hh) => { c.fillStyle = '#2a75bb'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#ffd23a'; c.beginPath(); c.moveTo(0, Hh * 0.8); c.lineTo(W, Hh * 0.3); c.lineTo(W, Hh * 0.48); c.lineTo(0, Hh * 0.98); c.fill(); c.fillStyle = '#ffffff'; c.font = 'bold 110px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText('L', W * 0.55, Hh * 0.52); });
  const name = canvasTex(1024, 128, (c, W, Hh) => { c.clearRect(0, 0, W, Hh); c.fillStyle = '#2a75bb'; c.font = 'bold 84px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText('LumiAir', W / 2, 92); });
  PM = { white: M('#f4f6f8', { roughness: 0.32, metalness: 0.15 }), blue: M('#2a75bb', { roughness: 0.4 }), yellow: M('#ffd23a', { roughness: 0.4 }), dark: M('#2b3138', { metalness: 0.5, roughness: 0.4 }), glass: M('#16222e', { roughness: 0.08, metalness: 0.7 }), grey: M('#a9b1ba', { metalness: 0.6, roughness: 0.35 }), rubber: M('#1d1d1d'),
    tail: new THREE.MeshStandardMaterial({ map: livery, roughness: 0.4, side: THREE.DoubleSide }), name: new THREE.MeshBasicMaterial({ map: name, transparent: true, depthWrite: false }),
    disc: new THREE.MeshBasicMaterial({ color: '#2b3138', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide }) };
  PM.name.userData.noToon = true; PM.disc.userData.noToon = true;
  return PM;
}
/** nez vers +x, roues au sol à y = 0 ; side = côté de la porte et de l'escalier (+1 : +z, −1 : −z) */
function makePlane(side = 1) {
  const T = planeMats(), g = new THREE.Group(), st = new THREE.Group(); g.add(st);
  const Y = 2.7;
  const fus = new THREE.Mesh(new THREE.CylinderGeometry(1.65, 1.65, 20, 24).rotateZ(Math.PI / 2), T.white); fus.position.set(-1, Y, 0); st.add(fus);
  const nose = new THREE.Mesh(new THREE.SphereGeometry(1.65, 24, 12, 0, TAU, 0, Math.PI / 2).rotateZ(-Math.PI / 2), T.white); nose.scale.set(1.8, 1, 1); nose.position.set(9, Y, 0); st.add(nose);
  const tailc = new THREE.Mesh(new THREE.ConeGeometry(1.65, 7, 24).rotateZ(Math.PI / 2), T.white); tailc.position.set(-14.5, Y, 0); st.add(tailc);
  for (const s of [-1, 1]) {
    bx(st, 19.6, 0.32, 0.06, T.blue, -1, Y - 0.25, s * 1.635); bx(st, 19.6, 0.12, 0.06, T.yellow, -1, Y - 0.58, s * 1.56);
    for (let x = -8.4; x < 6.6; x += 1.15) bx(st, 0.42, 0.55, 0.06, T.glass, x, Y + 0.45, s * 1.6);
    const wnd = bx(st, 1.15, 0.5, 0.06, T.glass, 10.5, Y + 0.72, s * 0.8); wnd.rotation.y = s * 0.55;
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(6, 0.75), T.name); nm.position.set(-3, Y + 1.12, s * 1.36); if (s < 0) nm.rotation.y = Math.PI; nm.rotation.x = -s * 0.6 * 0; st.add(nm);
  }
  { const w = bx(st, 0.06, 0.48, 1.1, T.glass, 11.05, Y + 0.7, 0); w.rotation.z = 0.7; }
  bx(st, 1.0, 1.9, 0.07, T.grey, 6.2, Y + 0.05, side * 1.63);   // la porte
  // ailes hautes, moteurs, hélices
  bx(st, 3.2, 0.32, 27, T.white, 0.6, Y + 1.62, 0); bx(st, 4.2, 0.55, 2.8, T.white, 0.6, Y + 1.38, 0);
  for (const s of [-1, 1]) bx(st, 3.25, 0.36, 0.7, T.blue, 0.6, Y + 1.62, s * 13.3);
  const props = [], discs = [];
  for (const s of [-1, 1]) {
    const nac = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.55, 4.6, 16).rotateZ(Math.PI / 2), T.white); nac.position.set(1.7, Y + 1.0, s * 4.6); st.add(nac);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.0, 16).rotateZ(-Math.PI / 2), T.blue); sp.position.set(4.45, Y + 1.0, s * 4.6); st.add(sp);
    const pr = new THREE.Group(); pr.position.set(4.15, Y + 1.0, s * 4.6); g.add(pr);
    for (let i = 0; i < 6; i++) { const arm = new THREE.Group(); arm.rotation.x = i / 6 * TAU; pr.add(arm); const bl = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.85, 0.3), T.dark); bl.position.y = 1.0; bl.rotation.y = 0.35; arm.add(bl); }
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.95, 28).rotateY(Math.PI / 2), T.disc); disc.position.copy(pr.position); disc.visible = false; g.add(disc);
    props.push(pr); discs.push(disc);
  }
  // dérive (livrée) et empennage en T
  const fin = new THREE.Shape(); fin.moveTo(0, 0); fin.lineTo(4.8, 0); fin.lineTo(5.9, 5.0); fin.lineTo(3.7, 5.0); fin.lineTo(0, 0);
  const fg = new THREE.ExtrudeGeometry(fin, { depth: 0.3, bevelEnabled: false }); fg.translate(0, 0, -0.15);
  { const pos = fg.attributes.position, uv = fg.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) / 5.9, pos.getY(i) / 5.0); }
  const fm = new THREE.Mesh(fg, T.tail); fm.position.set(-18.2, Y + 0.6, 0); st.add(fm);
  bx(st, 2.4, 0.22, 9.4, T.white, -15.3, Y + 5.55, 0);
  // train d'atterrissage
  cyl(st, 0.1, 0.1, 1.1, T.grey, 7.6, 0.95, 0, 8); { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.3, 14).rotateX(Math.PI / 2), T.rubber); w.position.set(7.6, 0.38, 0); st.add(w); }
  for (const s of [-1, 1]) { cyl(st, 0.12, 0.12, 1.0, T.grey, -1.2, 1.0, s * 1.35, 8); for (const dx of [-0.35, 0.35]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.32, 14).rotateX(Math.PI / 2), T.rubber); w.position.set(-1.2 + dx, 0.48, s * 1.4); st.add(w); } }
  // feux de navigation (rouge à gauche, vert à droite, flash blanc sur la queue)
  const navL = glow(g, 0.6, Y + 1.62, -13.7, '#ff3030', 1.3), navR = glow(g, 0.6, Y + 1.62, 13.7, '#30ff60', 1.3), strobe = glow(g, -18.6, Y + 5.8, 0, '#ffffff', 2.2);
  // l'escalier (posé à la porte quand l'avion est garé)
  const stairs = new THREE.Group(); g.add(stairs);
  for (let i = 0; i < 6; i++) bx(stairs, 1.2, 0.1, 0.42, T.grey, 6.2, Y - 0.9 - i * 0.31, side * (1.95 + i * 0.36));
  for (const dx of [-0.62, 0.62]) { const r = bx(stairs, 0.06, 0.06, 2.4, T.dark, 6.2 + dx, Y - 0.1 - 0.85, side * 2.85); r.rotation.x = side * 0.7; }
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  g.userData = { props, discs, stairs, navL, navR, strobe, spin: 0 };
  return g;
}
function spinProps(pl, dt, rpm) {
  const u = pl.userData; u.spin += dt * rpm;
  u.props.forEach((p, i) => { p.rotation.x = u.spin * (i ? 1 : -1); });
  u.discs.forEach(d => { d.visible = rpm > 18; });
  u.props.forEach(p => { p.visible = rpm <= 30; });
  u.strobe.material.opacity = (G.time * 1.2) % 1 < 0.08 ? 1 : 0.05;
}

/* =====================================================================
   SONS : moteurs de l'avion (synthèse), sifflement des rafales
   ===================================================================== */
function engineVol(v, pitch = 1) {
  if (!Sound.ctx || !Sound.master) return;
  if (!NS.engine) {
    if (v <= 0) return;
    const c = Sound.ctx, o1 = c.createOscillator(), o2 = c.createOscillator(), lp = c.createBiquadFilter(), g = c.createGain();
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; const nf = c.createBiquadFilter(); nf.type = 'bandpass'; nf.frequency.value = 700; nf.Q.value = 0.7; const ng = c.createGain(); ng.gain.value = 0.35;
    o1.type = 'sawtooth'; o1.frequency.value = 64; o2.type = 'square'; o2.frequency.value = 96.5; lp.type = 'lowpass'; lp.frequency.value = 380; g.gain.value = 0;
    o1.connect(lp); o2.connect(lp); ns.connect(nf); nf.connect(ng); ng.connect(lp); lp.connect(g); g.connect(Sound.master); o1.start(); o2.start(); ns.start();
    NS.engine = { g, o1, o2, lp };
  }
  const e = NS.engine, t = Sound.ctx.currentTime;
  if (Math.abs(v - NS.engG) > 0.002) { NS.engG = v; e.g.gain.setTargetAtTime(v, t, 0.35); }
  e.o1.frequency.setTargetAtTime(64 * pitch, t, 0.5); e.o2.frequency.setTargetAtTime(96.5 * pitch, t, 0.5); e.lp.frequency.setTargetAtTime(300 + 260 * pitch, t, 0.5);
}
function gustSound() { if (!Sound.ctx) return; Sound.noise && Sound.noise(420, 0.6, 2.6, 0.16); Sound.noise && Sound.noise(1300, 1.4, 1.8, 0.05, 0.3); Sound.p3 && Sound.p3('vol', 0.35, 0.6); }

/* =====================================================================
   L'AÉRODROME DE LACSÉRÈNE
   ===================================================================== */
function buildAeroSud(group) {
  const T = texs(), g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); group.add(g); NS.south = g;
  const Y = AP_Y;
  // piste, taxiway et parking, parvis
  { const t = T.rwyS.clone(); t.needsUpdate = true; t.repeat.set(1, 1); t.rotation = Math.PI / 2; t.center.set(0.5, 0.5);
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(RWS.x1 - RWS.x0, RWS.hw * 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.9 }));
    rw.position.set((RWS.x0 + RWS.x1) / 2, Y + 0.05, RWS.z); rw.receiveShadow = true; g.add(rw); }
  { const t = T.conc.clone(); t.needsUpdate = true; t.repeat.set(6, 3);
    const ap = new THREE.Mesh(new THREE.PlaneGeometry(96, 36).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 })); ap.position.set(214, Y + 0.04, -273); ap.receiveShadow = true; g.add(ap); }
  { const pv = new THREE.Mesh(new THREE.PlaneGeometry(66, 40).rotateX(-Math.PI / 2), M('#d9cdb4', { roughness: 0.9 })); pv.position.set(202, Y + 0.04, -210); pv.receiveShadow = true; g.add(pv); }
  // balises de piste (blanches sur les bords, vertes au seuil, rouges au bout)
  for (let x = RWS.x0 + 2; x <= RWS.x1; x += 12) for (const s of [-1, 1]) { cyl(g, 0.12, 0.14, 0.4, M('#d0d4d8'), x, Y + 0.2, RWS.z + s * (RWS.hw + 0.6), 6); glow(g, x, Y + 0.5, RWS.z + s * (RWS.hw + 0.6), x < RWS.x0 + 4 ? '#5aff7a' : x > RWS.x1 - 10 ? '#ff4040' : '#fff6d0', 1.4, 0.9); }
  // indicateurs de pente d'approche (PAPI)
  for (let i = 0; i < 4; i++) { bx(g, 0.9, 0.5, 0.6, M('#2b3138'), RWS.x0 + 26, Y + 0.3, RWS.z - RWS.hw - 3 - i * 1.3); glow(g, RWS.x0 + 26.5, Y + 0.45, RWS.z - RWS.hw - 3 - i * 1.3, i < 2 ? '#ffffff' : '#ff3030', 1.2); }
  // l'aérogare : grandes baies vitrées éclairées, toit plat, auvent d'entrée
  { const [x0, x1, z0, z1] = TERM, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0, h = 9;
    const wall = M('#eef1f4', { roughness: 0.6 }), blue = M('#2a75bb', { roughness: 0.45 });
    const winM = new THREE.MeshStandardMaterial({ map: (() => { const t = T.winWarm.clone(); t.needsUpdate = true; t.repeat.set(w / 8, 1); return t; })(), emissive: '#ffe0a0', emissiveMap: T.winWarm, emissiveIntensity: 0.7, roughness: 0.2, metalness: 0.3 });
    winM.emissiveMap = winM.map; winM.userData.noToon = true;
    bx(g, w, 1.2, d, wall, cx, Y + 0.6, cz);
    const body = new THREE.Mesh(new THREE.BoxGeometry(w - 0.6, h - 2.2, d - 0.6), [wall, wall, wall, wall, winM, winM]); body.position.set(cx, Y + 1.2 + (h - 2.2) / 2, cz); body.castShadow = body.receiveShadow = true; g.add(body);
    bx(g, w + 2.4, 0.8, d + 2.4, blue, cx, Y + h + 0.1, cz); bx(g, w * 0.5, 2.6, d * 0.5, wall, cx + 6, Y + h + 1.8, cz);
    for (let x = x0 + 2; x <= x1 - 2; x += 6.75) for (const z of [z0 - 0.1, z1 + 0.1]) bx(g, 0.35, h - 1.2, 0.35, M('#c9d0d8', { metalness: 0.5 }), x, Y + (h - 1.2) / 2 + 0.6, z);
    // auvent et portes vitrées
    bx(g, 16, 0.4, 7, blue, cx, Y + 5.2, z1 + 3.4); for (const s of [-1, 1]) cyl(g, 0.22, 0.22, 5, M('#c9d0d8', { metalness: 0.5 }), cx + s * 7.4, Y + 2.6, z1 + 6.5, 10);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.6), new THREE.MeshBasicMaterial({ color: '#fff1c8' })); door.position.set(cx, Y + 1.8, z1 + 0.04); door.userData.noToon = true; g.add(door);
    const sg = fancySign(['AÉRODROME DE LACSÉRÈNE', 'Vols LumiAir · Grand Nord'], 'arene_eau', 14); sg.position.set(cx, Y + h + 2.9, z1 + 1.4); g.add(sg);
    const sg2 = fancySign(['LUMIAIR'], 'arene_eau', 9); sg2.position.set(cx, Y + h + 2.9, z0 - 1.4); sg2.rotation.y = Math.PI; g.add(sg2);
    A.solid(cx, cz, w, d);
    // le panneau des départs
    const board = new THREE.Mesh(new THREE.PlaneGeometry(5, 2.4), new THREE.MeshBasicMaterial({ map: canvasTex(512, 256, (c, W, Hh) => { c.fillStyle = '#111820'; c.fillRect(0, 0, W, Hh); c.fillStyle = '#ffd23a'; c.font = 'bold 34px monospace'; c.fillText('DÉPARTS', 18, 44); c.font = 'bold 26px monospace'; c.fillStyle = '#e8f4ff'; c.fillText('LA6  GRAND NORD    PISTE 09', 18, 104); c.fillText('LA2  CASTELMIJOT   ANNULÉ', 18, 150); c.fillText('LA9  ÎLES ÉCUME    18:40', 18, 196); c.fillStyle = '#5aff7a'; c.fillText('EMBARQUEMENT', 300, 104 + 44); }) })); board.position.set(cx - 14, Y + 4, z1 + 0.06); board.userData.noToon = true; g.add(board);
  }
  // la tour de contrôle
  { const [x, z] = [160, -242], gm = M('#e8ebee', { roughness: 0.6 });
    cyl(g, 2.0, 2.6, 16, gm, x, Y + 8, z, 12); cyl(g, 3.6, 3.0, 0.6, M('#2a75bb'), x, Y + 16.3, z, 12);
    const cab = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.2, 3, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#9fd8ff', emissive: '#4a8ab0', emissiveIntensity: 0.4, transparent: true, opacity: 0.55, roughness: 0.05, side: THREE.DoubleSide })); cab.position.set(x, Y + 18.1, z); cab.userData.noToon = true; g.add(cab);
    cyl(g, 3.8, 3.8, 0.5, M('#2a75bb'), x, Y + 19.8, z, 12); cyl(g, 0.08, 0.08, 4, M('#888'), x, Y + 22, z, 6);
    const bl = glow(g, x, Y + 24.1, z, '#ff2020', 2.2); NS.fx.push((dt, t) => { bl.material.opacity = Math.sin(t * 3) > 0 ? 1 : 0.15; });
    colL(x, z, 2.8); }
  // le hangar (toit voûté)
  { const x = 250, z = -238, hg = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 22, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), M('#b9c2cb', { metalness: 0.45, roughness: 0.5 }));
    hg.rotation.set(0, Math.PI / 2, 0); hg.position.set(x, Y, z); hg.castShadow = hg.receiveShadow = true; g.add(hg);
    const front = new THREE.Mesh(new THREE.CircleGeometry(9, 20, 0, Math.PI), M('#5c6b78')); front.position.set(x, Y, z - 11.05); front.rotation.y = Math.PI; g.add(front);
    A.solid(x, z, 18, 22); }
  // manche à air
  { const x = 262, z = -320; cyl(g, 0.12, 0.14, 7, M('#c9d0d8'), x, Y + 3.5, z, 8); const sock = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 12, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex(64, 32, (c) => { for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff5a1a'; c.fillRect(i * 13, 0, 13, 32); } }), side: THREE.DoubleSide })); sock.position.set(x - 1.7, Y + 6.8, z); g.add(sock); NS.fx.push((dt, t) => { sock.rotation.y = Math.sin(t * 0.7) * 0.35; sock.rotation.z = -0.12 + Math.sin(t * 2.1) * 0.05; }); }
  // chariots à bagages, camion-citerne, plots
  { const cart = (x, z, ry) => { const c = new THREE.Group(); c.position.set(x, Y, z); c.rotation.y = ry; g.add(c); bx(c, 2.6, 0.2, 1.4, M('#5c6b78'), 0, 0.6, 0); for (const [dx, dz] of [[-1, -0.6], [1, -0.6], [-1, 0.6], [1, 0.6]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.14, 10).rotateX(Math.PI / 2), M('#1d1d1d')); w.position.set(dx, 0.22, dz); c.add(w); } const cols = ['#c0392b', '#2a75bb', '#3d8a4a', '#e0b020']; for (let i = 0; i < 4; i++) bx(c, 0.7, 0.55, 0.45, M(cols[i]), -0.8 + (i % 2) * 1.0, 1.0 + Math.floor(i / 2) * 0.5, (i % 2 ? 0.3 : -0.3)); boxL(x - 1.6, x + 1.6, z - 1.0, z + 1.0); };
    cart(182, -262, 0); cart(178, -266, 0.2);
    const tk = new THREE.Group(); tk.position.set(228, Y, -287); g.add(tk); bx(tk, 2.6, 2.2, 2.4, M('#e8ebee'), 2.6, 1.6, 0); cyl(tk, 1.1, 1.1, 5, M('#d8302a'), -1.2, 1.7, 0, 16).rotation.z = Math.PI / 2; bx(tk, 7.6, 0.4, 2.4, M('#2b3138'), 0.3, 0.6, 0); for (const dx of [-3, 0, 3]) for (const s of [-1, 1]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.3, 12).rotateX(Math.PI / 2), M('#1d1d1d')); w.position.set(dx, 0.45, s * 1.2); tk.add(w); } boxL(224, 232.6, -288.6, -285.4);
    for (const [x, z] of [[190, -258], [196, -258], [218, -258], [224, -258]]) { cyl(g, 0.05, 0.25, 0.7, M('#ff7a1a'), x, Y + 0.35, z, 8); } }
  // réverbères du parvis
  for (const x of [178, 190, 214, 226]) { cyl(g, 0.1, 0.13, 5.4, M('#3a4250', { metalness: 0.5 }), x, Y + 2.7, -198, 8); bx(g, 0.9, 0.2, 0.5, M('#3a4250'), x, Y + 5.4, -198); glow(g, x, Y + 5.2, -198, '#ffe6a8', 2.6, 0.8); A.ADV.lamps.push(V3(A.RX + x, Y + 5, A.RZ - 198)); }
  // l'avion, au parking
  NS.planeS = makePlane(1); NS.planeS.position.set(PARK[0], Y + 0.05, PARK[1]); g.add(NS.planeS);
  boxL(PARK[0] - 18.5, PARK[0] + 12.6, PARK[1] - 1.8, PARK[1] + 1.8);   // le fuselage
  A.signpost(group, 204, -190, ['Aérodrome de Lacsérène', 'Vols vers le Grand Nord'], 0);
  A.ADV.signs[A.ADV.signs.length - 1].lines = ['{b}Aérodrome de Lacsérène{/b} — compagnie LumiAir.', 'Vol LA6 vers le {b}Grand Nord{/b} (6e Arène). Présentez-vous au pilote, sur le tarmac.'];
}

/* =====================================================================
   LE GRAND NORD : relief, piste, route, ville, arène
   ===================================================================== */
const NB = [-420, 300, 1000, 2080];   // emprise du terrain du Grand Nord
function buildTerrainN(g) {
  const [x0, x1, z0, z1] = NB, W = x1 - x0, D = z1 - z0, geo = new THREE.PlaneGeometry(W, D, Math.round(W / 2.6), Math.round(D / 2.6)); geo.rotateX(-Math.PI / 2); geo.translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const p = geo.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const cSnow = new THREE.Color('#f4f8fb'), cSnow2 = new THREE.Color('#d9e6f0'), cRock = new THREE.Color('#66707c'), cPath = new THREE.Color('#c3cbd4'), cStreet = new THREE.Color('#a59f96'), cIce = new THREE.Color('#9fd3ea'), cShade = new THREE.Color('#93a7bd'), cGrass = new THREE.Color('#b4cbbd'), cDeep = new THREE.Color('#2b5f7a'), cWet = new THREE.Color('#c4d2db');
  const pts = A.REGION.patches.filter(q => q.snow);
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), lz = p.getZ(i), h = neigeH(lx, lz); p.setY(i, h);
    const n = fbm(lx * 0.04, lz * 0.04, 2), n2 = fbm(lx * 0.11 + 5, lz * 0.11, 2), d = nordWD(lx, lz);
    c.copy(cSnow).lerp(cSnow2, 0.35 + 0.35 * n);
    if (d > 8) c.lerp(cRock, smooth(8, 34, d) * (1 - smooth(52, 82, h)) * (0.55 + 0.3 * n2));
    if (lineD(lx, lz, R6) < 3.4) c.lerp(cPath, 0.55);
    if (rectD(lx, lz, CITY) <= 0) { for (const s of STREETS) if (lineD(lx, lz, s) < 3.6) c.lerp(cStreet, 0.62); if (Math.hypot(lx - PLAZA[0], lz - PLAZA[1]) < PLAZA[2]) c.lerp(cStreet, 0.5); }
    if (Math.abs(lz - RAV.z) < 7 && h < ROUTE_H(lz) - 12) c.lerp(cIce, 0.85);
    if (rectD(lx, lz, SHADOW) < 6) c.lerp(cShade, 0.4 * (1 - smooth(0, 6, rectD(lx, lz, SHADOW))));
    if (d < 0.5) for (const q of pts) { const k = 1 - Math.hypot(lx - q.lx, lz - q.lz) / (q.r + 1.5); if (k > 0) c.lerp(cGrass, smooth(0, 0.3, k) * 0.65); }
    if (h < 1.4) c.lerp(cWet, smooth(1.4, 0.2, h)); if (h < -0.5) c.lerp(cDeep, smooth(-0.5, -8, h));
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 })); m.receiveShadow = true; g.add(m);
  // la mer gelée : des plaques de banquise tout autour
  { const geoF = new THREE.CylinderGeometry(1, 1, 0.5, 6), R = mulberry32(17), list = [];
    for (let i = 0; i < 260; i++) { const a = R() * TAU, e = 1.0 + R() * 0.7, lx = -60 + Math.cos(a) * 330 * e, lz = 1530 + Math.sin(a) * 520 * e; if (lz < 1050 && Math.abs(lx + 88) < 50) continue; const r = 4 + R() * 14; list.push(new THREE.Matrix4().compose(V3(lx, 0.12, lz), new THREE.Quaternion().setFromAxisAngle(V3(0, 1, 0), R() * TAU), V3(r, 1, r * (0.6 + R() * 0.5)))); }
    const im = new THREE.InstancedMesh(geoF, M('#eef5f9', { roughness: 0.5 }), list.length); list.forEach((q, i) => im.setMatrixAt(i, q)); im.receiveShadow = true; g.add(im); }
}
/** sapins enneigés et rochers (instances) */
function buildForestN(g) {
  const R = mulberry32(606), trunks = [], greens = [], caps = [], rocks = [], rcaps = [];
  const q = new THREE.Quaternion(), up = V3(0, 1, 0);
  const tree = (lx, lz, s, col) => { const y = neigeH(lx, lz) - 0.3; q.setFromAxisAngle(up, R() * TAU); const sc = V3(s, s * (0.9 + R() * 0.3), s); trunks.push(new THREE.Matrix4().compose(V3(lx, y, lz), q, sc)); greens.push(new THREE.Matrix4().compose(V3(lx, y, lz), q, sc)); caps.push(new THREE.Matrix4().compose(V3(lx, y, lz), q, sc)); if (col) colL(lx, lz, 0.7 * s); };
  for (let lx = NB[0] + 4; lx < NB[1]; lx += 7) for (let lz = NB[2] + 4; lz < NB[3]; lz += 7) {
    const x = lx + (R() - 0.5) * 6, z = lz + (R() - 0.5) * 6, d = nordWD(x, z), h = neigeH(x, z);
    if (d < 3 || h < 2 || h > 78 || rectD(x, z, APPROACH) < 12 || rectD(x, z, SA) < 10) continue;
    if (Math.abs(z - RAV.z) < RAV.hw + 6) continue;
    const dens = d < 14 ? 0.55 : d < 40 ? 0.25 : 0.06; if (R() > dens) continue;
    tree(x, z, 0.9 + R() * 0.8, d < 6);
  }
  // quelques sapins dans la ville, le long des rues
  for (const [x, z] of [[-150, 1760], [-160, 1800], [56, 1760], [62, 1800], [-158, 1912], [58, 1914], [-90, 1918], [-10, 1918], [-76, 1760], [-24, 1760]]) tree(x, z, 0.9 + R() * 0.3, true);
  for (let i = 0; i < 340; i++) {
    const x = NB[0] + R() * (NB[1] - NB[0]), z = NB[2] + R() * (NB[3] - NB[2]), d = nordWD(x, z); if (d < 1.5 || d > 30 || rectD(x, z, SA) < 8 || rectD(x, z, APPROACH) < 8) continue;
    const s = 0.8 + R() * 2.2, y = neigeH(x, z); q.setFromEuler(new THREE.Euler(R(), R() * TAU, R())); rocks.push(new THREE.Matrix4().compose(V3(x, y + s * 0.2, z), q, V3(s, s * 0.7, s)));
    rcaps.push(new THREE.Matrix4().compose(V3(x, y + s * 0.62, z), new THREE.Quaternion().setFromAxisAngle(up, R() * TAU), V3(s * 0.95, s * 0.45, s * 0.95))); if (d < 4) colL(x, z, s * 0.9);
  }
  // passage rocheux après le pont : de gros blocs de chaque côté
  for (let z = 1556; z < 1600; z += 4.5) for (const s of [-1, 1]) { const x = (z < 1580 ? -60 : -55) + s * (7.5 + R() * 2), sc = 2.2 + R() * 1.6, y = neigeH(x, z); rocks.push(new THREE.Matrix4().compose(V3(x, y + sc * 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(R(), R() * 3, R())), V3(sc, sc * 1.2, sc))); rcaps.push(new THREE.Matrix4().compose(V3(x, y + sc * 1.0, z), new THREE.Quaternion(), V3(sc * 0.9, sc * 0.4, sc * 0.9))); colL(x, z, sc * 0.95); }
  const trunkG = new THREE.CylinderGeometry(0.22, 0.32, 2.4, 6).translate(0, 1.2, 0);
  const greenG = mergeGeometries([new THREE.ConeGeometry(2.4, 3.2, 8).translate(0, 3.2, 0), new THREE.ConeGeometry(1.9, 2.8, 8).translate(0, 4.9, 0), new THREE.ConeGeometry(1.3, 2.4, 8).translate(0, 6.4, 0)]);
  const capG = mergeGeometries([new THREE.ConeGeometry(1.7, 1.2, 8).translate(0, 4.25, 0), new THREE.ConeGeometry(1.3, 1.1, 8).translate(0, 5.85, 0), new THREE.ConeGeometry(0.9, 1.1, 8).translate(0, 7.15, 0)]);
  const add = (geo, mat, list, shadow = true) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = shadow; im.receiveShadow = true; im.computeBoundingSphere(); g.add(im); };
  add(trunkG, M('#5a3d28'), trunks); add(greenG, M('#2f5a46', { flatShading: true }), greens); add(capG, M('#f6fafc', { flatShading: true, roughness: 0.6 }), caps);
  add(new THREE.DodecahedronGeometry(1, 0), M('#76808b', { flatShading: true }), rocks); add(new THREE.SphereGeometry(1, 8, 5, 0, TAU, 0, Math.PI / 2), M('#f4f8fb', { flatShading: true }), rcaps, false);
}
/** un chalet de Cimegivre : murs de pierre et de bois, toit couvert de neige, fenêtres chaudes, cheminée qui fume */
function chalet(g, x, z, ry, o = {}) {
  const w = o.w || 10, d = o.d || 8, hh = o.h || 5, y = neigeH(x, z), c = new THREE.Group(); c.position.set(x, y - 0.1, z); c.rotation.y = ry; g.add(c);
  const stone = M('#8d8a86', { roughness: 0.9 }), wood = M(o.wood || '#7a4a2a', { roughness: 0.8 }), snow = M('#f6fafc', { roughness: 0.55 }), win = new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb850', emissiveIntensity: 1.1 }); win.userData.noToon = true;
  bx(c, w + 0.6, 1.4, d + 0.6, stone, 0, 0.7, 0); bx(c, w, hh, d, wood, 0, 1.4 + hh / 2, 0);
  const pitch = 0.55, rl = (w / 2 + 0.9) / Math.cos(pitch);
  for (const s of [-1, 1]) { const r = bx(c, rl, 0.35, d + 1.6, M(o.roof || '#5a2a1f'), s * (w / 4 + 0.2), 1.4 + hh + Math.tan(pitch) * w / 4 + 0.2, 0); r.rotation.z = -s * pitch; const sn = bx(c, rl, 0.3, d + 1.7, snow, s * (w / 4 + 0.2), 1.4 + hh + Math.tan(pitch) * w / 4 + 0.47, 0); sn.rotation.z = -s * pitch; }
  const gable = new THREE.Shape(); gable.moveTo(-w / 2, 0); gable.lineTo(w / 2, 0); gable.lineTo(0, Math.tan(pitch) * w / 2); gable.lineTo(-w / 2, 0);
  for (const s of [-1, 1]) { const gm = new THREE.Mesh(new THREE.ShapeGeometry(gable), wood); gm.position.set(0, 1.4 + hh, s * d / 2); if (s < 0) gm.rotation.y = Math.PI; c.add(gm); }
  for (const s of [-1, 1]) for (const fx of [-w / 4, w / 4]) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.5), win); wn.position.set(fx, 1.4 + hh * 0.55, s * (d / 2 + 0.03)); if (s < 0) wn.rotation.y = Math.PI; c.add(wn); bx(c, 1.6, 0.15, 0.3, snow, fx, 1.4 + hh * 0.55 - 0.85, s * (d / 2 + 0.12)); }
  bx(c, 1.6, 2.6, 0.12, M('#4a2a14'), 0, 2.7, d / 2 + 0.06);   // la porte
  const ch = bx(c, 1.1, 3, 1.1, stone, w / 4, 1.4 + hh + 2, -d / 4); bx(c, 1.3, 0.3, 1.3, snow, w / 4, 1.4 + hh + 3.6, -d / 4);
  // la fumée de la cheminée
  const sm = []; for (let i = 0; i < 6; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#d8dde2', transparent: true, depthWrite: false })); s.userData.noToon = true; c.add(s); sm.push({ s, t: i / 6 }); }
  NS.fx.push((dt) => { if (!NS.north.visible) return; for (const q of sm) { q.t = (q.t + dt * 0.12) % 1; q.s.position.set(w / 4 + q.t * 2.4, 1.4 + hh + 4 + q.t * 7, -d / 4 + q.t * 0.8); q.s.scale.setScalar(1 + q.t * 4); q.s.material.opacity = Math.sin(q.t * Math.PI) * 0.45; } });
  // lanterne chaude à côté de la porte
  glow(c, w / 2 - 0.8, 3.4, d / 2 + 0.8, '#ffc870', 2.2, 0.9);
  const rot = Math.abs(Math.sin(ry)) > 0.5; A.solid(x, z, (rot ? d : w) + 1, (rot ? w : d) + 1);
  return c;
}
/** une lanterne de rue (poteau sombre, globe chaud) */
function lantern(g, x, z) { const y = neigeH(x, z); cyl(g, 0.12, 0.16, 4.6, M('#2b2f36', { metalness: 0.5 }), x, y + 2.3, z, 8); const gl = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.9, 0.7), new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb850', emissiveIntensity: 1.6 })); gl.position.set(x, y + 4.9, z); gl.userData.noToon = true; g.add(gl); bx(g, 0.9, 0.18, 0.9, M('#f6fafc'), x, y + 5.45, z); glow(g, x, y + 4.9, z, '#ffbe6a', 4.2, 0.85); colL(x, z, 0.35); A.ADV.lamps.push(V3(A.RX + x, y + 4.8, A.RZ + z)); }

function buildNord(group) {
  const T = texs(), g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); g.userData.noCull = true; group.add(g); NS.north = g;
  buildTerrainN(g); buildForestN(g);
  // ---------- l'aérodrome du Grand Nord ----------
  { const t = T.rwyN.clone(); t.needsUpdate = true;
    const rw = new THREE.Mesh(new THREE.PlaneGeometry(RWN.hw * 2, RWN.z1 - RWN.z0).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 })); rw.position.set(RWN.x, 5.04, (RWN.z0 + RWN.z1) / 2); rw.receiveShadow = true; g.add(rw);
    // bourrelets de neige chassée par les chasse-neige, balises bleues et blanches
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.8, RWN.z1 - RWN.z0 - 8, 4, 8).rotateX(Math.PI / 2), M('#f2f7fa')); b.scale.set(1.6, 0.6, 1); b.position.set(RWN.x + s * (RWN.hw + 3.2), 5.1, (RWN.z0 + RWN.z1) / 2); g.add(b); }
    for (let z = RWN.z0 + 2; z <= RWN.z1; z += 14) for (const s of [-1, 1]) { cyl(g, 0.12, 0.14, 0.5, M('#d0d4d8'), RWN.x + s * (RWN.hw + 0.8), 5.25, z, 6); glow(g, RWN.x + s * (RWN.hw + 0.8), 5.6, z, s > 0 ? '#9fdcff' : '#ffffff', 1.6, 0.95); }
    // rampe d'approche lumineuse au-dessus du couloir d'approche (on la voit dans la tempête)
    for (let k = 1; k <= 8; k++) { const z = RWN.z0 - k * 12, y = neigeH(RWN.x, z); cyl(g, 0.1, 0.12, Math.max(1, 5.5 - y), M('#3a4250'), RWN.x, (y + 5.5) / 2, z, 6); for (const dx of [-3, 0, 3]) { const gl = glow(g, RWN.x + dx, 5.8, z, '#ffffff', 2.2); NS.fx.push((dt, t) => { gl.material.opacity = ((t * 2 - k * 0.12) % 1 + 1) % 1 < 0.15 ? 1 : 0.35; }); } }
  }
  // petite aérogare, poste de contrôle, hangar, chasse-neige, manche à air
  { const [x0, x1, z0, z1] = NTERM, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, w = x1 - x0, d = z1 - z0;
    const stone = M('#8d8a86'), wood = M('#6b4a2e'), snow = M('#f6fafc', { roughness: 0.55 }), winM = new THREE.MeshStandardMaterial({ color: '#ffd890', emissive: '#ffb850', emissiveIntensity: 1.0 }); winM.userData.noToon = true;
    bx(g, w, 1.4, d, stone, cx, 5.7, cz); bx(g, w - 0.8, 6, d - 0.8, wood, cx, 9.4, cz); bx(g, w + 1.6, 0.6, d + 1.6, M('#3a2a20'), cx, 12.7, cz); bx(g, w + 1.8, 0.7, d + 1.8, snow, cx, 13.3, cz);
    for (let z = z0 + 3; z < z1 - 2; z += 4.2) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.2), winM); wn.position.set(x0 - 0.02, 9.2, z); wn.rotation.y = -Math.PI / 2; g.add(wn); }
    const dr = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 3.2), new THREE.MeshBasicMaterial({ color: '#fff1c8' })); dr.position.set(cx, 8.0, z1 + 0.04); dr.userData.noToon = true; g.add(dr);
    const sg = fancySign(['AÉRODROME DU GRAND NORD', 'Cimegivre · 6e Arène · par la Route 6'], 'arene_eau', 12); sg.position.set(x0 - 0.6, 15.4, cz); sg.rotation.y = -Math.PI / 2; g.add(sg);
    A.solid(cx, cz, w, d);
    // poste de contrôle
    cyl(g, 1.6, 2, 9, M('#e8ebee'), -18, 9.5, 1180, 10); const cab = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.4, 2.4, 8, 1, true), new THREE.MeshStandardMaterial({ color: '#9fd8ff', emissive: '#4a8ab0', emissiveIntensity: 0.5, transparent: true, opacity: 0.6, side: THREE.DoubleSide })); cab.position.set(-18, 15.2, 1180); cab.userData.noToon = true; g.add(cab); cyl(g, 2.9, 2.9, 0.5, snow, -18, 16.6, 1180, 10); colL(-18, 1180, 2.2);
    const bl = glow(g, -18, 17.4, 1180, '#ff2020', 2.2); NS.fx.push((dt, t) => { bl.material.opacity = Math.sin(t * 3) > 0 ? 1 : 0.15; });
    // hangar voûté, toit enneigé
    const hg = new THREE.Mesh(new THREE.CylinderGeometry(8, 8, 20, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), M('#9aa6b2', { metalness: 0.4, roughness: 0.5 })); hg.position.set(-30, 5, 1300); g.add(hg);
    const hs = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 8.2, 20.4, 20, 1, false, -0.7, 1.4).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), snow); hs.position.set(-30, 5, 1300); g.add(hs);
    const hf = new THREE.Mesh(new THREE.CircleGeometry(8, 20, 0, Math.PI), M('#4a5866')); hf.position.set(-40.05, 5, 1300); hf.rotation.y = -Math.PI / 2; g.add(hf); A.solid(-30, 1300, 20, 16);
    // le chasse-neige jaune
    const pl = new THREE.Group(); pl.position.set(-48, 5, 1252); pl.rotation.y = 0.3; g.add(pl); bx(pl, 3, 2.4, 5, M('#e0b020'), 0, 1.9, 0); bx(pl, 2.6, 1.4, 2, M('#26303a'), 0, 3.6, -0.8); const bl2 = bx(pl, 4.2, 1.4, 0.3, M('#c0392b'), 0, 0.9, 3.1); bl2.rotation.x = -0.3; for (const [dx, dz] of [[-1.5, -1.5], [1.5, -1.5], [-1.5, 1.5], [1.5, 1.5]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.5, 12).rotateZ(Math.PI / 2), M('#1d1d1d')); w.position.set(dx, 0.7, dz); pl.add(w); } const gy = glow(pl, 0, 4.5, -0.8, '#ffb020', 1.6); NS.fx.push((dt, t) => { gy.material.opacity = Math.sin(t * 8) > 0 ? 1 : 0.2; }); colL(-48, 1252, 2.8);
    // manche à air
    cyl(g, 0.12, 0.14, 7, M('#c9d0d8'), -66, 8.5, 1150, 8); const sock = new THREE.Mesh(new THREE.ConeGeometry(0.7, 3.4, 12, 1, true).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: canvasTex(64, 32, (c) => { for (let i = 0; i < 5; i++) { c.fillStyle = i % 2 ? '#ffffff' : '#ff5a1a'; c.fillRect(i * 13, 0, 13, 32); } }), side: THREE.DoubleSide })); sock.position.set(-64.3, 11.8, 1150); g.add(sock); NS.fx.push((dt, t) => { sock.rotation.y = -0.3 + Math.sin(t * 1.6) * 0.25 + GU.k * 0.3; sock.rotation.z = 0.05 + Math.sin(t * 5) * 0.06; });
  }
  // l'avion, arrêté au bout de la piste (nez au nord), escalier côté est
  NS.planeN = makePlane(-1); NS.planeN.position.set(NPARK[0], 5.05, NPARK[1]); NS.planeN.rotation.y = -Math.PI / 2; g.add(NS.planeN);
  boxL(NPARK[0] - 1.8, NPARK[0] + 1.8, NPARK[1] - 18.5, NPARK[1] + 12.6);
  // le refuge de l'explorateur, au départ de la Route 6
  chalet(g, -4, 1326, -Math.PI / 2 + 0.3, { w: 9, d: 7, h: 4, roof: '#3a2a20' });
  A.signpost(group, -30, 1338, ['Route 6', 'Vers Cimegivre · prudence !'], Math.PI * 0.85);
  A.ADV.signs[A.ADV.signs.length - 1].lines = ['{b}Route 6{/b} — vers Cimegivre (6e Arène).', 'Sentier escarpé, pont gelé, Col des Rafales. Plaques de glace, congères et rafales : prudence !'];
  A.signpost(group, 6, 1446, ['Sentier escarpé', 'La pente est raide'], Math.PI);
  A.signpost(group, -52, 1500, ['Pont gelé', 'Un dresseur à la fois'], Math.PI);
  A.signpost(group, -44, 1604, ['Col des Rafales', 'Avancez entre deux rafales'], Math.PI);
  // ---------- le pont gelé au-dessus du ravin ----------
  { const yb = ROUTE_H(RAV.z) + 0.45, plank = M('#6b4a2e', { roughness: 0.7 }), rope = M('#c9b48a'), frost = M('#eef7fb', { roughness: 0.4 });
    bx(g, BRIDGE.hw * 2, 0.3, BRIDGE.z1 - BRIDGE.z0, plank, BRIDGE.x, yb - 0.15, (BRIDGE.z0 + BRIDGE.z1) / 2);
    for (let z = BRIDGE.z0 + 0.6; z < BRIDGE.z1; z += 1.2) bx(g, BRIDGE.hw * 2 + 0.3, 0.12, 0.9, frost, BRIDGE.x, yb + 0.04, z);
    floorL(BRIDGE.x - BRIDGE.hw, BRIDGE.x + BRIDGE.hw, BRIDGE.z0, BRIDGE.z1, yb);
    for (const s of [-1, 1]) { for (let z = BRIDGE.z0; z <= BRIDGE.z1; z += 4) { cyl(g, 0.13, 0.13, 1.4, plank, BRIDGE.x + s * BRIDGE.hw, yb + 0.6, z, 6); for (let k = 0; k < 2; k++) { const ic = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.6 + Math.random() * 0.6, 5), frost); ic.rotation.x = Math.PI; ic.position.set(BRIDGE.x + s * BRIDGE.hw + (Math.random() - 0.5) * 0.4, yb - 0.6, z + Math.random() * 3); g.add(ic); } }
      const rp = bx(g, 0.08, 0.08, BRIDGE.z1 - BRIDGE.z0, rope, BRIDGE.x + s * BRIDGE.hw, yb + 1.25, (BRIDGE.z0 + BRIDGE.z1) / 2); rp.castShadow = false; }
    // le torrent gelé au fond du ravin
    const rv = new THREE.Mesh(new THREE.PlaneGeometry(500, 9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: (() => { const t = T.ice.clone(); t.needsUpdate = true; t.repeat.set(40, 1); return t; })(), roughness: 0.08, metalness: 0.3 })); rv.position.set(-40, ROUTE_H(RAV.z) - 17.6, RAV.z); g.add(rv);
  }
  // ---------- plaques de glace (elles épousent le relief) ----------
  { const mat = new THREE.MeshStandardMaterial({ map: (() => { const t = T.ice.clone(); t.needsUpdate = true; t.repeat.set(2, 2); return t; })(), roughness: 0.05, metalness: 0.35, emissive: '#2a6a8a', emissiveIntensity: 0.15, transparent: true, opacity: 0.94 });
    for (const [x, z, r] of ICE) { const geo = new THREE.CircleGeometry(r, 36).rotateX(-Math.PI / 2), p = geo.attributes.position; for (let i = 0; i < p.count; i++) { const wx = x + p.getX(i), wz = z + p.getZ(i), q = Math.hypot(p.getX(i), p.getZ(i)) / r; p.setX(i, wx + Math.sin(i * 1.7) * 0.6 * q); p.setY(i, neigeH(wx, wz) + 0.07); p.setZ(i, wz); } geo.computeVertexNormals(); const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; g.add(m); } }
  // ---------- rangées de blocs de glace dans le Col des Rafales (on doit faire des détours) ----------
  { const blockM = new THREE.MeshStandardMaterial({ color: '#bfe9ff', roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.88, emissive: '#2a7fb0', emissiveIntensity: 0.22 }), R = mulberry32(31);
    for (const row of ROWS) for (let x = row.x0 + 1.4; x < row.x1; x += 2.8) { const s = 2.6 + R() * 0.4, hh = 2.4 + R() * 1.8, y = neigeH(x, row.z); const b = bx(g, s, hh, s, blockM, x, y + hh / 2 - 0.2, row.z + (R() - 0.5) * 0.6); b.rotation.y = (R() - 0.5) * 0.3; if (R() < 0.35) bx(g, s * 0.8, 1.6, s * 0.8, blockM, x, y + hh + 0.6, row.z).rotation.y = R(); boxL(x - 1.4, x + 1.4, row.z - 1.6, row.z + 1.6); } }
  // ---------- la falaise qui plonge le pied du col dans l'ombre ----------
  { const cm = M('#56606c', { flatShading: true }); for (let z = 1596; z < 1726; z += 9) { const h = 30 + Math.random() * 16, r = 9 + Math.random() * 5, c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 6), cm); c.position.set(-204 - Math.random() * 6, neigeH(-200, z) + h / 2 - 4, z); c.rotation.y = Math.random() * 3; g.add(c); const cap = new THREE.Mesh(new THREE.ConeGeometry(r * 0.45, h * 0.3, 6), M('#f4f8fb', { flatShading: true })); cap.position.set(c.position.x, c.position.y + h * 0.36, z); cap.rotation.y = c.rotation.y; g.add(cap); } }
  // ---------- CIMEGIVRE ----------
  buildCity(group, g);
  // ---------- neige qui tombe, traînées de vent, poudreuse soulevée ----------
  { const N = 5200, pos = new Float32Array(N * 3); for (let i = 0; i < N; i++) { pos[i * 3] = (Math.random() - 0.5) * 80; pos[i * 3 + 1] = Math.random() * 40; pos[i * 3 + 2] = (Math.random() - 0.5) * 80; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const pts = new THREE.Points(geo, new THREE.PointsMaterial({ map: sparkTex, color: '#ffffff', size: 0.8, transparent: true, opacity: 0.95, depthWrite: false })); pts.frustumCulled = false; pts.userData.noToon = true; pts.visible = false; scene.add(pts);
    NS.snow = { pts, geo, N, sp: new Float32Array(N).map(() => 1.6 + Math.random() * 2.2), ph: new Float32Array(N).map(() => Math.random() * 10), n: N }; }
  { const N = 180, pos = new Float32Array(N * 6), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const ln = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); ln.frustumCulled = false; ln.userData.noToon = true; scene.add(ln);
    NS.streaks = { ln, geo, N, p: new Float32Array(N * 3).map((_, i) => (Math.random() - 0.5) * (i % 3 === 1 ? 10 : 70)) }; }
  for (let i = 0; i < 26; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false })); s.userData.noToon = true; s.visible = false; scene.add(s); NS.powder.push({ s, life: 0, v: V3() }); }
  // ---------- des Pokémon Glace qui se promènent dans la poudreuse, près de la piste ----------
  for (const [dex, k, fly] of [[220, 1.0, 0], [361, 1.0, 0], [363, 1.1, 0], [459, 1.4, 0], [220, 0.9, 0], [215, 1.1, 0], [225, 1.3, 1]]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 })); s.userData.noToon = true; s.scale.set(k, k, 1); g.add(s);
    const west = NS.mons.length % 2 === 0, x = west ? -108 : -68, z = 1180 + Math.random() * 140;
    NS.mons.push({ s, k, fly, x, z, tx: x, tz: z, west, t: Math.random() * 4, face: 1 });
  }
  // le Grand Nord compte comme une terre pour le reste du monde (caméra, bateau)
  EXTRA_LANDS.push({ x: A.RX - 60, z: A.RZ + 1530, limX: 360, limZ: 560, heightFn: (x, z) => neigeH(x - A.RX, z - A.RZ) });
}

function buildCity(group, g) {
  const stone = M('#9aa3ad', { roughness: 0.85 }), snow = M('#f6fafc', { roughness: 0.55 }), ice = new THREE.MeshStandardMaterial({ color: '#c8f0ff', roughness: 0.08, metalness: 0.15, transparent: true, opacity: 0.85, emissive: '#3aa0d8', emissiveIntensity: 0.35 });
  // la porte de la ville
  { const y = neigeH(-50, 1746); for (const s of [-1, 1]) { bx(g, 2.2, 8, 2.2, stone, -50 + s * 7, y + 4, 1746); bx(g, 2.6, 0.6, 2.6, snow, -50 + s * 7, y + 8.2, 1746); colL(-50 + s * 7, 1746, 1.6); }
    bx(g, 16.4, 1.4, 2, stone, -50, y + 8.6, 1746); bx(g, 16.8, 0.5, 2.4, snow, -50, y + 9.5, 1746);
    const sg = fancySign(['CIMEGIVRE', 'La cité des glaces'], 'arene_eau', 9); sg.position.set(-50, y + 11.4, 1745); sg.rotation.y = Math.PI; g.add(sg);
    for (const s of [-1, 1]) glow(g, -50 + s * 7, y + 9, 1744.6, '#ffbe6a', 3, 0.9); }
  // les maisons
  for (const [x, z, ry, o] of [[-82, 1764, Math.PI / 2, {}], [-82, 1790, Math.PI / 2, { roof: '#2a4a6a' }], [-18, 1764, -Math.PI / 2, { roof: '#2a4a6a' }], [-18, 1790, -Math.PI / 2, {}],
    [-140, 1772, 0, { w: 12 }], [30, 1772, 0, { w: 12, roof: '#3a5a3a' }], [-136, 1858, Math.PI, { roof: '#2a4a6a' }], [-100, 1862, Math.PI, { w: 9 }], [6, 1862, Math.PI, { w: 9, roof: '#3a5a3a' }], [40, 1858, Math.PI],
    [-150, 1900, Math.PI / 2, { w: 9 }], [50, 1900, -Math.PI / 2, { w: 9, roof: '#2a4a6a' }]]) chalet(g, x, z, ry, o);
  // le Centre Pokémon et la Boutique, face à la place
  A.pokeCenter(group, -104, 1822, 'centre6', 'Cimegivre', Math.PI / 2);
  A.shop(group, 4, 1822, 'boutique6', -Math.PI / 2);
  // la place gelée : une fontaine prise par la glace et une sculpture de dragon
  { const [px, pz] = PLAZA, y = neigeH(px, pz);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(6, 0.55, 8, 32).rotateX(Math.PI / 2), stone); ring.position.set(px, y + 0.5, pz); g.add(ring);
    const pond = new THREE.Mesh(new THREE.CircleGeometry(6, 32).rotateX(-Math.PI / 2), ice); pond.position.set(px, y + 0.35, pz); g.add(pond);
    cyl(g, 0.9, 1.3, 2.4, stone, px, y + 1.2, pz, 10);
    const dr = new THREE.Group(); dr.position.set(px, y + 2.4, pz); g.add(dr);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.85, 4, 8), ice); neck.position.set(0, 2, 0); neck.rotation.x = 0.3; dr.add(neck);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.7, 2.4, 6).rotateX(Math.PI / 2), ice); head.position.set(0, 4.3, 1.1); dr.add(head);
    for (const e of [-1, 1]) { const wing = new THREE.Mesh(new THREE.ConeGeometry(2, 4.4, 3), ice); wing.position.set(e * 1.8, 2.4, -0.4); wing.rotation.set(0, 0, e * 1.15); wing.scale.z = 0.2; dr.add(wing); const horn = new THREE.Mesh(new THREE.ConeGeometry(0.14, 1.2, 5), ice); horn.position.set(e * 0.35, 5.0, 0.5); horn.rotation.x = -0.7; dr.add(horn); }
    const gl = glow(g, px, y + 4.5, pz, '#9fe8ff', 9, 0.35); NS.fx.push((dt, t) => { gl.material.opacity = 0.25 + Math.sin(t * 1.3) * 0.1; });
    colL(px, pz, 6.8);
    for (let a = 0; a < 8; a++) { const x = px + Math.cos(a / 8 * TAU) * 15, z = pz + Math.sin(a / 8 * TAU) * 15; if (Math.abs(x - px) < 4 && z < pz) continue; lantern(g, x, z); } }
  // les lanternes de la grand-rue
  for (let z = 1756; z < 1800; z += 14) for (const s of [-1, 1]) lantern(g, -50 + s * 6.5, z);
  for (let z = 1846; z < 1878; z += 14) for (const s of [-1, 1]) lantern(g, -50 + s * 6.5, z);
  // ---------- LE PALAIS DE GLACE : l'Arène de Drake ----------
  { const { x, z, w, d } = GYM, y = neigeH(x, z), pg = new THREE.Group(); pg.position.set(x, y, z); g.add(pg);
    const pale = M('#dbe9f3', { roughness: 0.5 }), deep = M('#3a5f86', { roughness: 0.45 }), glassI = new THREE.MeshStandardMaterial({ color: '#bff0ff', emissive: '#5ac8ff', emissiveIntensity: 0.8, roughness: 0.1 }); glassI.userData.noToon = true;
    bx(pg, w + 6, 1.4, d + 8, stone, 0, 0.5, 1.5);
    for (let k = 0; k < 3; k++) bx(pg, 14 - k * 1.5, 0.45, 1.6, stone, 0, 0.25 + k * 0.45, -d / 2 - 3.2 + k * 1.2);   // le perron
    bx(pg, w - 6, 13, d - 6, pale, 0, 7.6, 0);
    // la grande voûte d'entrée, lumineuse
    const arch = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 1.6, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), deep); arch.rotation.set(0, 0, 0); arch.position.set(0, 7.2, -d / 2 + 2.2); pg.add(arch);
    bx(pg, 9.6, 7.4, 1.6, deep, 0, 4.4, -d / 2 + 2.2);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(6.4, 6.6), new THREE.MeshBasicMaterial({ color: '#dff6ff' })); door.position.set(0, 4.5, -d / 2 + 1.35); door.rotation.y = Math.PI; door.userData.noToon = true; pg.add(door);
    glow(pg, 0, 4.5, -d / 2 + 0.6, '#9fe8ff', 9, 0.6);
    // colonnes de glace devant la façade
    for (const s of [-1, 1]) for (const k of [0, 1]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.0, 11, 6), ice); c.position.set(s * (7 + k * 5), 6.4, -d / 2 + 0.6); pg.add(c); }
    // quatre tours aux toits de cristal
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { cyl(pg, 3.2, 3.6, 20, pale, sx * (w / 2 - 3), 10.6, sz * (d / 2 - 3), 10); cyl(pg, 3.8, 3.8, 0.8, deep, sx * (w / 2 - 3), 20.8, sz * (d / 2 - 3), 10);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(3.6, 8, 6), ice); roof.position.set(sx * (w / 2 - 3), 25.2, sz * (d / 2 - 3)); pg.add(roof);
      for (let k = 0; k < 3; k++) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.8), glassI); const a = sz < 0 ? Math.PI : 0; wn.position.set(sx * (w / 2 - 3) + Math.sin(a) * 3.55, 8 + k * 4, sz * (d / 2 - 3) + Math.cos(a) * 3.55); wn.rotation.y = a; pg.add(wn); } }
    // toiture enneigée, rangée de stalactites, flèche centrale de cristal
    bx(pg, w - 4.6, 0.8, d - 4.6, deep, 0, 14.5, 0); bx(pg, w - 4.2, 0.6, d - 4.2, snow, 0, 15.1, 0);
    for (let i = 0; i < 26; i++) { const ic = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.8 + Math.random() * 1.6, 5), ice); ic.rotation.x = Math.PI; ic.position.set(-w / 2 + 3 + i * (w - 6) / 25, 13.4, -d / 2 + 2.85); pg.add(ic); }
    const spire = new THREE.Mesh(new THREE.OctahedronGeometry(2.6, 0), ice); spire.scale.y = 3.2; spire.position.set(0, 24, 0); pg.add(spire); NS.fx.push((dt) => { spire.rotation.y += dt * 0.35; });
    glow(pg, 0, 24, 0, '#9fe8ff', 16, 0.45);
    for (let k = 0; k < 5; k++) { const wn = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 3.2), glassI); wn.position.set(-10 + k * 5, 10, -d / 2 + 2.98); wn.rotation.y = Math.PI; if (Math.abs(k - 2) > 0) pg.add(wn); }
    // deux statues de dragons de part et d'autre du perron
    const drM = M('#7fa6c8', { roughness: 0.35, metalness: 0.4 }), eyeM = new THREE.MeshStandardMaterial({ color: '#6ad0ff', emissive: '#6ad0ff', emissiveIntensity: 2 });
    for (const s of [-1, 1]) { const st = new THREE.Group(); st.position.set(s * 12, 1.2, -d / 2 - 4.5); st.rotation.y = Math.PI + s * 0.35; pg.add(st);
      bx(st, 3, 1.6, 3, stone, 0, 0.8, 0); const nk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.9, 5, 8), drM); nk.position.set(0, 4, 0); nk.rotation.x = 0.25; st.add(nk);
      const hd = new THREE.Mesh(new THREE.ConeGeometry(0.75, 2.6, 6).rotateX(Math.PI / 2), drM); hd.position.set(0, 6.7, 1.1); st.add(hd);
      for (const e of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), eyeM); eye.position.set(e * 0.42, 6.95, 0.9); st.add(eye); const wing = new THREE.Mesh(new THREE.ConeGeometry(1.8, 4, 3), drM); wing.position.set(e * 1.5, 4.8, -0.4); wing.rotation.set(0, 0, e * 1.1); wing.scale.z = 0.2; st.add(wing); }
      colL(x + s * 12, z - d / 2 - 4.5, 1.9); }
    const sg = fancySign(['ARÈNE DE CIMEGIVRE', 'Champion : Drake · Dragon / Glace'], 'arene_eau', 13); sg.position.set(0, 17.6, -d / 2 + 1.6); sg.rotation.y = Math.PI; pg.add(sg);
    A.solid(x, z, w + 2, d + 2);
    A.addDoor(x, z, Math.PI, d / 2 + 1.0, 'arene6', { none: true });
  }
}

/* =====================================================================
   LES PERSONNAGES
   ===================================================================== */
const LOOK = {
  pilote: { model: 'man', colors: { Shirt: '#ffffff', Pants: '#1d2a3a', Hair: '#2a2a2a' } },
  copilote: { model: 'woman1', colors: { White: '#ffffff', Orange: '#1d2a3a', Hair_Blond: '#3a2a1a' } },
  hotesse: { model: 'woman1', colors: { White: '#1d3f7a', Orange: '#ffd23a', Hair_Blond: '#5a3a22' } },
  piste: { model: 'worker', colors: { Worker_Vest: '#ff7a1a', Worker_Yellow: '#ffffff', Worker_Orange: '#2a3a5a' } },
  pisteF: { model: 'woman1', colors: { White: '#ff7a1a', Orange: '#2a3a5a', Hair_Blond: '#f0c878' } },
  drake: { model: 'adventurer', colors: { Green: '#1d3f6a', LightGreen: '#bfe9ff', Brown: '#0b1a33', Brown2: '#e8fbff', Gold: '#6ad0ff' }, scale: 1.14 },
  explo: { model: 'adventurer2', colors: { LightGreen: '#c0392b', Green: '#5a2a14' } },
  skieuse: { model: 'woman1', colors: { White: '#e8fbff', Orange: '#d8302a', Hair_Blond: '#f0d070' } },
  alpiniste: { model: 'adventurer', colors: { Green: '#d86a1a', LightGreen: '#2a3a5a', Brown: '#5a3a22', Brown2: '#2a2a2a', Gold: '#ffd23a' } },
  patineur: { model: 'casual', colors: { LightBrown: '#6ad0ff', White: '#ffffff', LightBlue: '#1d3f6a', Hair: '#3a2a1a', Red_Dark: '#ffffff' } },
  dragonne: { model: 'woman3', colors: { Shirt: '#1d3f6a', Pants: '#0b1a33', Hair: '#bfe9ff', Jacket: '#6ad0ff' } },
  montagnard: { model: 'man', colors: { Shirt: '#8a3a2a', Pants: '#3a2a1a', Hair: '#e8e8e8' } },
  villageoise: { model: 'dress', colors: { Dress: '#7a1f2a', Hair: '#f0d070' } },
  enfant: { model: 'casual', colors: { LightBrown: '#ff7a1a', LightBlue: '#2a75bb', Hair: '#3e2718' }, scale: 0.8 },
  sculpteur: { model: 'worker', colors: { Worker_Vest: '#1d3f6a', Worker_Yellow: '#bfe9ff', Worker_Orange: '#5a3a22' } },
  disciple: { model: 'casual', colors: { LightBrown: '#bfe9ff', White: '#ffffff', LightBlue: '#1d3f6a', Hair: '#1a1a1a', Red_Dark: '#6ad0ff' } },
};
export function neigeNpcs(C) {
  const f = () => A.F(), who = n => n.title ? `${n.title} ${n.name}` : n.name;
  const defs = [
    // ---------- l'aérodrome de Lacsérène ----------
    { id: 'merguezA', name: 'Merguez', title: 'Champion', look: C.merguez, at: [DSP[0] - 4.5, DSP[1] + 1, 0.3], when: F => !!F.badge5 && !F.badge6,
      talk: n => f().dispute ? A.talk(n, ['Ce glaçon ambulant est parti en Dracolosse, comme d\'habitude. Monsieur ne prend jamais l\'avion, c\'est trop « commun ».', 'Toi, tu prends l\'avion. Et tu vas lui montrer ce que c\'est, un vrai feu intérieur ! Le pilote t\'attend sur le tarmac.']) : dispute() },
    { id: 'drakeA', name: 'Drake', title: 'Champion', look: LOOK.drake, at: [DSP[0] + 4.5, DSP[1] - 1, -0.3], when: F => !!F.badge5 && !F.dispute, talk: () => dispute() },
    { id: 'pilote', name: 'Aldo', title: 'Capitaine', look: LOOK.pilote, at: [PARK[0] + 10, PARK[1] + 8, Math.PI], reach: 5.5, talk: async n => {
      const F = f();
      if (!F.badge5) return A.talk(n, ['Le vol LA6 pour le Grand Nord est réservé aux dresseurs qui ont décroché le {b}Badge Harmonie{/b}.', 'Là-haut, l\'Arène de Drake ne reçoit que les dresseurs aguerris. Va d\'abord voir le Maître Kinku, au dojo.']);
      if (!F.dispute) return A.talk(n, ['On décolle bientôt pour le Grand Nord. Mais… tu entends ces éclats de voix devant l\'aérogare ? Deux Champions qui se chamaillent, encore.']);
      if (F.nord) { await A.talk(n, ['Re-bonjour ! L\'avion est prêt, les hélices aussi. On remonte vers le Grand Nord ?']); const i = await A.ask(who(n), 'On décolle ?', ['✈️ Vol pour le Grand Nord', 'Pas tout de suite']); A.closeDialog(); if (i === 0) { A.ADV.lock = false; await volRapide('nord'); } return; }
      await A.talk(n, ['Tout est paré pour le vol vers le secteur enneigé de la 6e arène. Attachez votre ceinture, le spectacle commence !']);
      const i = await A.ask(who(n), 'On embarque ?', ['✈️ Embarquer pour le Grand Nord', 'Pas tout de suite']); A.closeDialog();
      if (i === 0) { A.ADV.lock = false; await vol(); }
    } },
    { id: 'hotesse', name: 'Nadia', title: 'Hôtesse', look: LOOK.hotesse, at: [188, -224, 0], talk: n => A.chat(n, ['Bienvenue à l\'aérodrome de Lacsérène ! Un seul vol aujourd\'hui : le {b}LA6{/b}, pour le Grand Nord.', 'Là-haut, il fait si froid que même les Pokémon Feu portent des écharpes. Couvre-toi bien !']) },
    { id: 'pisteS', name: 'Marc', title: 'Agent de piste', look: LOOK.piste, at: [226, -262, -Math.PI / 2], talk: n => A.chat(n, ['Je guide les avions avec mes deux bâtons lumineux. Un jour, un Roucool a cru que je lui faisais signe. Il s\'est posé sur ma tête.', 'Depuis, il revient tous les matins. On est collègues, maintenant.']) },
    { id: 'bagage', name: 'Lina', title: 'Bagagiste', look: LOOK.pisteF, at: [178, -260, Math.PI / 2], talk: n => A.chat(n, ['Des valises, des valises… et une Poké Ball qui tremble. Celle-là, je la porte avec beaucoup de précautions.']) },
    // ---------- l'aérodrome du Grand Nord ----------
    { id: 'piloteN', name: 'Yann', title: 'Copilote', look: LOOK.copilote, at: [NPARK[0] + 18, NPARK[1] - 6, -1.2], reach: 5.5, talk: async n => {
      await A.talk(n, ['Bienvenue dans le Grand Nord ! Brrr. Moi, je reste près de l\'avion : les moteurs sont encore chauds.']);
      const i = await A.ask(who(n), 'Tu veux redescendre ?', ['✈️ Retour à Lacsérène', 'Rester ici']); A.closeDialog();
      if (i === 0) { A.ADV.lock = false; await volRapide('sud'); }
    } },
    { id: 'chefPiste', name: 'Sven', title: 'Chef de piste', look: LOOK.piste, at: [-62, 1236, -Math.PI / 2], talk: n => A.chat(n, ['Je déneige cette piste trois fois par jour. Et trois fois par jour, des Marcacrin viennent y creuser des trous pour chercher des champignons.', 'Les champignons ne poussent pas sur le bitume. Personne n\'a osé le leur dire.']) },
    { id: 'explo', name: 'Edgar', title: 'Explorateur enneigé', look: LOOK.explo, at: [-22, 1342, -2.3], talk: async n => {
      await A.talk(n, ['Ne sous-estime pas ce chemin ! Entre les pièges de la glace, les Pokémon sauvages dans les herbes et les dresseurs d\'ici, il faut garder la tête froide... et l\'équipe bien au chaud !']);
      const i = await A.ask(who(n), 'Un chocolat chaud au refuge avant de partir ? Ça requinque toute l\'équipe.', ['☕ Volontiers !', 'Non merci']);
      if (i === 0) { healAll(A.P()); Sound.heal && Sound.heal(); A.X().updateHUD && A.X().updateHUD(true); await A.talk(n, ['Et voilà : tes Pokémon sont en pleine forme. Reviens quand tu veux, le refuge est toujours ouvert.', 'Conseil d\'ami : sur la glace, lâche les touches pour ralentir… et dans le Col des Rafales, avance entre deux bourrasques.']); }
    } },
    // ---------- les dresseurs de la Route 6 ----------
    { id: 'margaux', name: 'Margaux', title: 'Skieuse', look: LOOK.skieuse, at: [16, 1440, -1.2], trainer: { team: [L5(225, 42), L5(221, 43)], prize: 1720, intro: ['Hé, toi ! Tu montes à pied ? Moi, je descends en ski. Mais d\'abord : un combat !'], lose: ['J\'ai pris une gamelle… et pas qu\'à ski.'], win: 'Hors piste, hors combat !', after: 'Plus haut, il y a un pont au-dessus d\'un ravin. Ne regarde pas en bas. Moi, je regarde toujours en bas. C\'est une erreur.' } },
    { id: 'pepin', name: 'Pépin', title: 'Montagnard', look: LOOK.montagnard, at: [70, 1404, -1.6], trainer: { team: [L5(297, 43), L5(229, 43)], prize: 1760, intro: ['Dans la prairie enneigée, les hautes herbes cachent de tout : Glace, Acier, Eau, Vol, Combat… et même du Feu, pour se réchauffer !'], lose: ['Ah ! Tu as le sang chaud, toi.'], win: 'Le froid m\'a donné des ailes !', after: 'Un Pokémon Feu dans l\'équipe, ici, c\'est comme une bouillotte. Vivement conseillé.' } },
    { id: 'bruno', name: 'Bruno', title: 'Alpiniste', look: LOOK.alpiniste, at: [-54, 1574, Math.PI], trainer: { team: [L5(227, 43), L5(297, 44), L5(305, 43)], prize: 1840, intro: ['Tu as traversé le pont gelé ? Pas mal. Mais le passage rocheux, c\'est moi qui le garde !'], lose: ['Je me suis fait doubler en pleine paroi…'], win: 'La montagne a toujours le dernier mot !', after: 'Le Col des Rafales est juste après. Quand le vent souffle, ne lutte pas : attends qu\'il faiblisse, puis fonce.' } },
    { id: 'elliot', name: 'Elliot', title: 'Patineur', look: LOOK.patineur, at: [-12, 1671, 0.6], trainer: { team: [L5(364, 44), L5(87, 44), L5(215, 44)], prize: 1880, intro: ['Regarde-moi glisser ! Triple axel… et combat !'], lose: ['Je suis tombé sur les fesses. Les deux.'], win: 'Une note parfaite : 6,0 !', after: 'Les plaques de glace, c\'est comme la vie : si tu paniques, tu glisses encore plus.' } },
    { id: 'solene', name: 'Solène', title: 'Dragonnière', look: LOOK.dragonne, at: [-60, 1730, Math.PI], trainer: { team: [L5(371, 44), L5(372, 45), L5(148, 45)], prize: 2000, aura: '#6ad0ff', intro: ['Halte ! Je suis l\'élève de Drake. Avant d\'entrer dans Cimegivre, montre-moi que tu respectes la noblesse draconique !'], lose: ['Tes Pokémon ont un cœur de dragon… Drake va adorer. Enfin, il ne le montrera pas.'], win: 'La noblesse draconique l\'emporte !', after: 'Drake parle peu, mais il observe tout. Et quand Merguez l\'appelle « glaçon ambulant », il sourit en cachette.' } },
    // ---------- Cimegivre ----------
    { id: 'ingrid', name: 'Ingrid', look: LOOK.villageoise, at: [-70, 1806, 0.8], villager: true, talk: n => A.chat(n, ['Bienvenue à Cimegivre ! Ici, on a des lanternes à chaque coin de rue. La nuit tombe tôt, mais elle est toujours dorée.', 'Drake ? Il est sévère, mais il déneige lui-même l\'entrée de l\'école chaque matin. Avec son Dracolosse.']) },
    { id: 'timo', name: 'Timo', look: LOOK.enfant, at: [-30, 1838, -2.4], villager: true, talk: n => A.chat(n, ['J\'ai lancé une boule de neige sur Drake. Il ne l\'a même pas sentie.', 'Puis son Lokhlass m\'en a lancé une. Je l\'ai très, très bien sentie.'], 'wave') },
    { id: 'bjorn', name: 'Bjorn', title: 'Sculpteur de glace', look: LOOK.sculpteur, at: [-40, 1806, 0.4], talk: n => A.chat(n, ['C\'est moi qui ai sculpté le dragon de la fontaine. Drake est venu le voir une heure entière sans rien dire.', 'Puis il a dit « les ailes sont trop petites ». J\'ai pris ça comme un compliment.']) },
    { id: 'joelle6', name: 'Infirmière Sigrid', look: C.joelle2, room: 'centre6', at: [0, -8.6, 0], talk: A.talkJoelle },
    { id: 'capa6', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre6', at: [-5, -8.6, 0], talk: A.talkCapa },
    { id: 'vendeur6', name: 'Olav', title: 'Vendeur', look: C.vendeur, room: 'boutique6', at: [5.6, -7.4, 0], talk: async n => { await A.talk(n, ['Bienvenue à la Boutique de Cimegivre ! Nos Hyper Balls sont conservées au frais. Littéralement.']); A.X().openShop({ role: 'balls', only: 'balls', name: 'Olav', title: 'Vendeur de Cimegivre', icon: '🛒', line: 'Une bonne Ball, ça ne gèle jamais.' }); } },
    { id: 'soin6', name: 'Freja', title: 'Pharmacienne', look: C.vendeuse, room: 'boutique6', at: [10.4, -7.4, 0], talk: async n => { await A.talk(n, ['Rayon soins de Cimegivre ! Après la Route 6, tout le monde a besoin d\'un Anti-Gel… et d\'un bon chocolat.']); A.X().openShop({ role: 'balls', only: 'heal', name: 'Freja', title: 'Pharmacienne · rayon soins', icon: '🧪', line: 'Une Potion, et ça repart !' }); } },
    // ---------- l'Arène de Drake ----------
    { id: 'guide6', name: 'Guide de l\'Arène', look: C.guide, room: 'arene6', at: [14, 31, -0.9], talk: n => A.talk(n, f().badge6 ? ['Le Badge Givredragon ! Tu as gardé la tête froide. Moi, j\'ai juste froid.'] : ['Bienvenue dans le palais de glace ! Attention : le sol est une vraie patinoire. Lâche les touches pour freiner, et contourne les blocs.', 'Drake utilise des Pokémon {b}Dragon{/b} et {b}Glace{/b}. Contre ses Dragons : la {b}Glace{/b} et la {b}Fée{/b}. Contre ses Pokémon Glace : le {b}Combat{/b}, la {b}Roche{/b}, l\'{b}Acier{/b} et le {b}Feu{/b}.', 'Et méfie-toi de son Dracolosse. Il paraît qu\'il a déjà fait fondre un glacier en éternuant.']) },
    { id: 'givrin', name: 'Givrin', title: 'Disciple', look: LOOK.disciple, room: 'arene6', at: [-9, 30.5, 0.4], trainer: { team: [L5(362, 45), L5(460, 46)], prize: 1900, intro: ['Bienvenue au palais ! Tu glisses déjà ? Attends de voir mes Pokémon !'], lose: ['Fondu… comme neige au soleil.'], win: 'Le froid gagne toujours !', after: 'Drake dit que la glace fige les imprudents. Moi, elle me fige surtout les orteils.' } },
    { id: 'neve', name: 'Névé', title: 'Dragonnière', look: LOOK.dragonne, room: 'arene6', at: [6, -1.5, -0.4], trainer: { team: [L5(444, 46), L5(365, 46), L5(334, 46)], prize: 1960, aura: '#6ad0ff', intro: ['Tu as traversé la patinoire sans tomber ? Impressionnant. Maintenant, tiens debout face à mes Dragons !'], lose: ['Tu es prêt. Va : Drake t\'attend sur l\'estrade.'], win: 'Reviens quand tes pieds et ton cœur tiendront sur la glace.', after: 'Combat ET Glace ET Dragon… prépare une équipe variée. Drake n\'a pas de point faible évident.' } },
    { id: 'drake', name: 'Drake', title: 'Champion', look: LOOK.drake, room: 'arene6', at: [0, -16, 0], leader: true,
      badge: { id: 'givredragon', name: 'Badge Givredragon', flag: 'badge6', n: 6, reward: { hyperball: 6 },
        lines: ['… Tu as tenu face à la glace et aux Dragons. Prends le {b}Badge Givredragon{/b}, et ces 6 {b}Hyper Balls{/b}.', 'Merguez va dire que je t\'ai ménagé. Je ne ménage personne. Tu le lui diras… avec ce badge.', 'Au-delà des glaciers, la route continue vers la 7e Arène. Garde la tête froide et le cœur brûlant.'] },
      trainer: { team: [L5(334, 45), L5(131, 46), L5(473, 47), L5(373, 48), L5(149, 50, { ace: true, moves: ['dragon-dance', 'outrage', 'ice-beam', 'extreme-speed'] })], prize: 10400, aura: '#6ad0ff',
        intro: async () => {
          await A.say('Drake', 'Te voilà enfin. La neige ne t\'a pas arrêté, à ce que je vois. Merguez doit déjà être en train de crier au scandale en pensant que je t\'ai ménagé.');
          Sound.p3 && Sound.p3('roar', 0.7, 0.85); Sound.p3 && Sound.p3('givre', 0.5);
          await A.say('Drake', 'Ici, la glace fige les imprudents et les Dragons balaient ceux qui hésitent. Montre-moi si ton équipe mérite le 6e badge !');
        },
        aceLine: ['Dracolosse ! Montre-lui la noblesse draconique !'],
        lose: ['… La neige et les Dragons s\'inclinent. Tu as gardé la tête froide, et le cœur brûlant.'],
        win: 'Les Dragons ne pardonnent pas l\'hésitation. Reviens quand ta flamme tiendra face au froid.',
        after: ['Merguez m\'a envoyé trois messages depuis ta victoire. Il dit que je t\'ai ménagé.', '… Ne lui répète pas que son Arcanin m\'impressionne un peu.'] } },
  ];
  for (const d of defs) if (d.when) NS.whenDefs.push(d);
  return defs;
}
export const neigeWalkers = () => [
  { id: 'w11', name: 'Promeneur emmitouflé', look: { model: 'man', colors: { Shirt: '#2a4a6a', Pants: '#3a2a1a', Hair: '#c9c9c9' } }, path: [[-72, 1800], [-28, 1800], [-28, 1846], [-72, 1846]], speed: 2.8, lines: ['Il fait −12 °C. C\'est presque le printemps, ici.', 'Mon Cochignon adore les promenades. Moi, j\'adore mon écharpe.'] },
  { id: 'w12', name: 'Voyageuse', look: { model: 'woman2', colors: {} }, path: [[200, -204], [212, -204], [212, -196], [196, -196]], speed: 2.6, lines: ['J\'attends mon vol pour le Grand Nord. J\'ai mis trois pulls. Je ne peux plus baisser les bras.'] },
];

/* =====================================================================
   HAUTES HERBES ENNEIGÉES (Glace, Acier, Eau, Vol, Combat… et un peu de Feu)
   ===================================================================== */
export function neigePatches() {
  const mon = A.mon, ok = (x, z) => A.REGION.walkable(x, z) && !neigeBlocked(x - A.RX, z - A.RZ);
  const P = (lx, lz, r, lv, spawns, count) => A.REGION.patches.push({ lx, lz, x: A.RX + lx, z: A.RZ + lz, r, lv, spawns, count, ok, snow: true });
  const J = { time: 'jour' }, N = { time: 'nuit' };
  const neige = [
    mon(220, 's', 'c', 1.8), mon(221, 's', 'u', 0.7), mon(361, 's', 'c', 1.6), mon(362, 's', 'u', 0.6), mon(363, 's', 'c', 1.3), mon(364, 's', 'u', 0.6),
    mon(459, 's', 'c', 1.4), mon(460, 's', 'r', 0.3), mon(215, 's', 'u', 0.9, N), mon(225, 's', 'u', 1), mon(238, 's', 'c', 1, J), mon(124, 's', 'u', 0.5),   // Glace
    mon(81, 's', 'c', 1), mon(82, 's', 'u', 0.5), mon(227, 's', 'u', 0.8), mon(304, 's', 'u', 0.8), mon(305, 's', 'r', 0.3), mon(436, 's', 'u', 0.7), mon(410, 's', 'r', 0.3),   // Acier
    mon(86, 's', 'c', 1.1), mon(90, 's', 'c', 1), mon(87, 's', 'u', 0.5), mon(91, 's', 'r', 0.25), mon(393, 's', 'u', 0.7), mon(394, 's', 'r', 0.25),   // Eau
    mon(278, 's', 'c', 1.1, J), mon(279, 's', 'u', 0.5), mon(22, 's', 'u', 0.7), mon(41, 's', 'c', 1, N), mon(42, 's', 'u', 0.5, N),   // Vol
    mon(66, 's', 'c', 1), mon(67, 's', 'u', 0.5), mon(296, 's', 'c', 1), mon(297, 's', 'r', 0.3), mon(236, 's', 'u', 0.6), mon(307, 's', 'u', 0.6),   // Combat
    mon(58, 's', 'u', 0.5), mon(77, 's', 'r', 0.3), mon(228, 's', 'u', 0.5, N), mon(126, 's', 'r', 0.2),   // Feu (pour se réchauffer)
    mon(478, 's', 'r', 0.1), mon(473, 's', 'r', 0.08), mon(471, 's', 'r', 0.12), mon(866, 's', 'r', 0.1), mon(131, 's', 'r', 0.06),   // raretés du Grand Nord
  ];
  for (const [lx, lz, r, lv] of [[-24, 1150, 7, [40, 42]], [30, 1372, 9, [40, 42]], [62, 1394, 10, [41, 43]], [44, 1420, 8, [41, 43]], [80, 1364, 7, [40, 42]], [-30, 1482, 6, [41, 43]],
    [-160, 1614, 9, [42, 44]], [-100, 1664, 9, [42, 44]], [-170, 1706, 8, [43, 45]], [48, 1664, 8, [42, 44]], [2, 1622, 8, [42, 44]], [-34, 1676, 6, [43, 45]]]) P(lx, lz, r, lv, neige, 4);
}

/* =====================================================================
   CONSTRUCTION, SYNCHRONISATION
   ===================================================================== */
export function buildNeige(group) {
  buildAeroSud(group); buildNord(group);
  neigeSync(flagsNow());
}
function flagsNow() { const p = A.X() && A.X().cur && A.X().cur(); return (p && p.adv && p.adv.flags) || {}; }
export function neigeSync(f) {
  f = f || {};
  const ADV = A.ADV; if (ADV.byId) for (const d of NS.whenDefs) { const n = ADV.byId[d.id]; if (n && !n.camHid && !n.gone) n.char.group.visible = !!d.when(f); }
}

/* =====================================================================
   MISE À JOUR : froid, neige, rafales, Pokémon Glace, scènes déclenchées
   ===================================================================== */
const _cam = new THREE.Vector3();
export function neigeUpdate(dt, p) {
  const t = G.time, ADV = A.ADV, outside = p.island === A.REGION, lx = p.tpos.x - A.RX, lz = p.tpos.z - A.RZ;
  for (let i = NS.anims.length - 1; i >= 0; i--) if (NS.anims[i](dt)) NS.anims.splice(i, 1);
  for (const fn of NS.fx) fn(dt, t);
  NS.syncT = (NS.syncT || 0) - dt; if (NS.syncT <= 0) { NS.syncT = 0.5; neigeSync(A.F()); }
  // le Grand Nord n'est dessiné que quand la caméra s'en approche
  const camLz = camera.position.z - A.RZ, camLx = camera.position.x - A.RX;
  if (NS.north) NS.north.visible = NS.cine ? NS.cine.north : camLz > 560 && camLx > -900 && camLx < 800;
  // le froid : ciel blanc-bleu, brume de neige, pénombre dans la zone d'ombre
  const inN = outside && lz > NORD_Z && !NS.cine;
  const city = inN && lz > 1742, shade = inN && rectD(lx, lz, SHADOW) <= 0;
  const k = 1 - Math.exp(-dt * 1.4);
  const tCold = NS.cine ? NS.cine.cold : inN ? 1 : 0, tFog = NS.cine ? NS.cine.fog : inN ? (shade ? 0.0085 : city ? 0.003 : 0.0052) : 0;
  G.coldK = NS.cine && NS.cine.snapCold ? tCold : lerp(G.coldK || 0, tCold, k); if (G.coldK < 0.002) G.coldK = 0;
  G.fogX = NS.cine && NS.cine.snapCold ? tFog : lerp(G.fogX || 0, tFog, k); if (G.fogX < 0.00002) G.fogX = 0;
  G.dimK = lerp(G.dimK || 0, shade ? 1 : 0, k); if (G.dimK < 0.002) G.dimK = 0;
  // les rafales du Col des Rafales (et du pont)
  const windy = inN && windZone(lx, lz) && !ADV.lock;
  if (GU.g > 0) { GU.g -= dt; GU.k = Math.sin(clamp(1 - GU.g / 2.8, 0, 1) * Math.PI); if (GU.g <= 0) { GU.k = 0; GU.t = 4.5 + Math.random() * 4; } }
  else if (windy) { GU.t -= dt; if (GU.t <= 0) { GU.g = 2.8; const a = (Math.random() - 0.5) * 0.4; GU.dir = [Math.cos(a), Math.sin(a) * 0.6 + 0.1]; gustSound(); const F = A.F(); if (F && !F.rafaleVue) { F.rafaleVue = true; A.X().toast('🌬️ Une rafale glaciale vous repousse ! Avancez quand le vent faiblit.', 3600); } } }
  else { GU.k = Math.max(0, GU.k - dt * 2); GU.g = 0; }
  GU.v[0] = GU.dir[0] * 5.6 * GU.k; GU.v[1] = GU.dir[1] * 5.6 * GU.k;
  // la neige qui tombe autour de la caméra
  updateSnow(dt, inN || (NS.cine && NS.cine.snow), city ? 0.45 : 1);
  updateStreaks(dt, windy || GU.k > 0.02);
  updatePowder(dt, inN && !city, p);
  // les Pokémon Glace près de la piste
  if (NS.north && NS.north.visible) for (const m of NS.mons) {
    m.t -= dt; if (m.t <= 0) { m.t = 2 + Math.random() * 4; m.tx = (m.west ? -110 : -72) + Math.random() * 10; m.tz = 1150 + Math.random() * 170; }
    const dx = m.tx - m.x, dz = m.tz - m.z, d = Math.hypot(dx, dz), sp = m.fly ? 4 : 1.3;
    if (d > 0.3) { const st = Math.min(d, sp * dt); m.x += dx / d * st; m.z += dz / d * st; if (Math.abs(dx) > 0.2) m.face = dx > 0 ? 1 : -1; }
    const y = neigeH(m.x, m.z) + (m.fly ? 9 + Math.sin(t * 1.3 + m.k) * 1.5 : m.k / 2 + Math.abs(Math.sin(t * 6 + m.x)) * (d > 0.3 ? 0.18 : 0.03));
    m.s.position.set(m.x, y, m.z); m.s.scale.set(m.k * m.face * (m.fly ? 1 : 1 + Math.sin(t * 5 + m.z) * 0.04), m.k * (m.fly ? 0.75 + Math.abs(Math.sin(t * 9)) * 0.35 : 1), 1);
  }
  // les hélices de l'avion garé tournent doucement (moteurs en chauffe) au Grand Nord
  if (NS.planeN && NS.north && NS.north.visible && !NS.cine) spinProps(NS.planeN, dt, 3);
  if (NS.planeS && !NS.cine) spinProps(NS.planeS, dt, 0);
  if (!NS.cine) engineVol(0);
  if (!outside || ADV.lock || ADV.ride || inBattle()) return;
  // scènes déclenchées
  const F = A.F(); if (!F) return;
  if (F.badge5 && !F.dispute && Math.hypot(lx - DSP[0], lz - DSP[1]) < 15) { dispute(); return; }
  if (inN) {
    if (!F.route6Vue && lz > 1338) { F.route6Vue = true; narrate('La route vers la ville de Drake est longue et semée d\'embûches : glace glissante, neige épaisse et hautes herbes enneigées où se cachent de nombreux Pokémon sauvages.'); return; }
    if (!F.glaceVue && neigeSurface(lx, lz) && SF.ice) { F.glaceVue = true; A.X().toast('🧊 Plaque de glace : ça glisse ! Lâche les touches pour ralentir.', 3200); }
    if (!F.colVue && rectD(lx, lz, COL) <= 0) { F.colVue = true; A.X().toast('🏔️ Col des Rafales : blocs de glace, congères… et un vent à décorner les Cornèbre.', 3600); }
    if (!F.ombreVue && shade) { F.ombreVue = true; A.X().toast('🌑 Zone d\'ombre : la falaise cache le soleil et la neige tourbillonne. On n\'y voit presque rien !', 3600); }
    if (!F.cimeVue && lz > 1752) { F.cimeVue = true; narrate('Cimegivre apparaît enfin : des toits couverts de neige, des lanternes chaleureuses qui tranchent avec le blanc et le bleu glacier… et, tout au nord, le palais de glace de l\'Arène de Drake.'); }
  }
}
function narrate(txt) { const ADV = A.ADV; ADV.lock = true; A.say(null, txt).then(() => { A.closeDialog(); ADV.lock = false; A.X().saveGame(); }); }
function updateSnow(dt, on, dens) {
  const S = NS.snow; if (!S) return; S.pts.visible = !!on; if (!on) return;
  const n = Math.round(S.N * dens); S.geo.setDrawRange(0, n);
  const a = S.geo.attributes.position, cx = camera.position.x, cy = camera.position.y, cz = camera.position.z, wx = 1.4 + GU.v[0] * 1.6, wz = 0.4 + GU.v[1] * 1.6, t = G.time;
  for (let i = 0; i < n; i++) {
    let x = a.getX(i) + (wx + Math.sin(t * 0.8 + S.ph[i]) * 0.6) * dt, y = a.getY(i) - S.sp[i] * dt, z = a.getZ(i) + (wz + Math.cos(t * 0.7 + S.ph[i]) * 0.5) * dt;
    if (x - cx > 40) x -= 80; else if (x - cx < -40) x += 80;
    if (z - cz > 40) z -= 80; else if (z - cz < -40) z += 80;
    if (y < cy - 18) y += 40; else if (y > cy + 22) y -= 40;
    a.setXYZ(i, x, y, z);
  }
  a.needsUpdate = true;
}
function updateStreaks(dt, on) {
  const S = NS.streaks; if (!S) return; const mat = S.ln.material; mat.opacity = lerp(mat.opacity, on ? GU.k * 0.55 : 0, 1 - Math.exp(-dt * 6)); S.ln.visible = mat.opacity > 0.01; if (!S.ln.visible) return;
  const a = S.geo.attributes.position, cx = camera.position.x, cy = camera.position.y - 2, cz = camera.position.z, dx = GU.dir[0], dz = GU.dir[1], sp = 26;
  for (let i = 0; i < S.N; i++) {
    let x = S.p[i * 3] + dx * sp * dt, y = S.p[i * 3 + 1], z = S.p[i * 3 + 2] + dz * sp * dt;
    if (x > 35) x -= 70; if (x < -35) x += 70; if (z > 35) z -= 70; if (z < -35) z += 70;
    S.p[i * 3] = x; S.p[i * 3 + 2] = z;
    a.setXYZ(i * 2, cx + x, cy + y, cz + z); a.setXYZ(i * 2 + 1, cx + x + dx * 2.2, cy + y, cz + z + dz * 2.2);
  }
  a.needsUpdate = true;
}
function updatePowder(dt, on, p) {
  for (const q of NS.powder) {
    if (q.life <= 0) { q.s.visible = false; if (!on || Math.random() > (GU.k > 0.1 ? 0.5 : 0.04)) continue;
      const a = Math.random() * TAU, r = 4 + Math.random() * 22, x = p.tpos.x + Math.cos(a) * r, z = p.tpos.z + Math.sin(a) * r;
      q.life = q.max = 1.6 + Math.random() * 1.6; q.s.position.set(x, A.REGION.heightFn(x, z) + 0.3, z); q.v.set(1.5 + GU.v[0] * 1.4, 0.4 + Math.random() * 0.6, GU.v[1] * 1.4 + (Math.random() - 0.5)); q.s.visible = true; }
    q.life -= dt; const k = 1 - q.life / q.max; q.s.position.addScaledVector(q.v, dt); q.s.scale.setScalar(1 + k * 5); q.s.material.opacity = Math.sin(Math.min(1, k) * Math.PI) * 0.45;
  }
}

/* =====================================================================
   LA DISPUTE : Merguez et Drake devant l'aérogare
   ===================================================================== */
let disputing = false;
async function dispute() {
  const ADV = A.ADV, f = A.F(), mg = ADV.byId && ADV.byId.merguezA, dk = ADV.byId && ADV.byId.drakeA;
  if (disputing || !mg || !dk || f.dispute) return; disputing = true;
  ADV.lock = true;
  const p = A.P(), X = A.X();
  try {
    const gm = mg.char.group.position, gd = dk.char.group.position, mid = gm.clone().lerp(gd, 0.5);
    // le dresseur s'approche, la caméra cadre les deux Champions
    p.tyaw = Math.atan2(mid.x - p.tpos.x, mid.z - p.tpos.z);
    ADV.cine = { snap: false, pos: mid.clone().add(V3(-3.5, 3.2, 10.5)), look: mid.clone().add(V3(0, 1.8, 0)) };
    const faceTo = (n, o) => n.char.lookAt(o.x, o.z), talkAnim = n => n.char.play && n.char.play('talk');
    faceTo(mg, p.tpos); faceTo(dk, gm);
    await A.say(null, '(Devant l\'aérogare, deux silhouettes se toisent : Merguez, le Champion du Feu… et un grand dresseur vêtu de bleu glacier.)');
    talkAnim(mg); await A.say('Merguez', 'Alors comme ça tu files vers le Grand Nord voir Drake ? Bonne chance pour supporter ce glaçon ambulant ! Il passe son temps à faire la tête et à parler de « noblesse draconique » !');
    faceTo(dk, gm); faceTo(mg, gd); ADV.cine.pos.copy(gd.clone().add(V3(4, 2.6, 6))); ADV.cine.look.copy(gd.clone().add(V3(0, 1.9, 0)));
    talkAnim(dk); await A.say('Drake', 'Au moins, je ne m\'énerve pas pour un oui ou pour un non comme un grillon surchauffé, Merguez. Tes stratégies sont aussi bruyantes que prévisibles.');
    ADV.cine.pos.copy(gm.clone().add(V3(-4, 2.4, 6))); ADV.cine.look.copy(gm.clone().add(V3(0, 1.9, 0)));
    talkAnim(mg); Sound.p3 && Sound.p3('flamme', 0.4); await A.say('Merguez', 'Répète un peu ça pour voir, tête de lézard givré ! Si tu crois que tes Dragons vont impressionner le dresseur qui vient de me battre, tu rêves debout !');
    faceTo(dk, p.tpos); ADV.cine.pos.copy(mid.clone().add(V3(2.5, 2.8, 9))); ADV.cine.look.copy(gd.clone().add(V3(0, 1.9, 0)));
    talkAnim(dk); await A.say('Drake', 'Qu\'il vienne donc. La neige et les Dragons ne pardonnent pas les amateurs. À toi de jouer, dresseur.');
    // Drake siffle : son Dracolosse descend du ciel et l'emporte vers le nord
    A.closeDialog();
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(149, false), transparent: true, alphaTest: 0.08 })); sp.userData.noToon = true; sp.scale.setScalar(4.2); scene.add(sp);
    const from = gd.clone().add(V3(60, 45, -70)), to = gd.clone().add(V3(0, 2.6, 0.6)), away = gd.clone().add(V3(-30, 140, 420));
    Sound.p3 && Sound.p3('roar', 0.9, 0.9);
    ADV.cine.pos.copy(mid.clone().add(V3(-6, 3, 14))); ADV.cine.look.copy(gd.clone().add(V3(10, 8, -10)));
    await tween(2.2, (q) => { const e = smooth(0, 1, q); sp.position.lerpVectors(from, to, e); sp.position.y += Math.sin(q * Math.PI) * 6; sp.scale.set(4.2 * (to.x < from.x ? -1 : 1), 4.2, 1); ADV.cine.look.lerp(sp.position, 0.08); });
    Sound.p3 && Sound.p3('vol', 0.6); dk.char.group.visible = false; dk.gone = true;
    await A.say(null, '(Drake monte sur le dos de son Dracolosse sans un mot de plus.)');
    A.closeDialog();
    await tween(3.2, (q) => { const e = q * q; sp.position.lerpVectors(to, away, e); sp.material.opacity = 1 - smooth(0.75, 1, q); ADV.cine.look.lerp(sp.position, 0.1); });
    scene.remove(sp);
    ADV.cine.pos.copy(gm.clone().add(V3(-3, 2.4, 6.5))); ADV.cine.look.copy(gm.clone().add(V3(0, 1.9, 0))); faceTo(mg, p.tpos);
    talkAnim(mg); await A.say('Merguez', 'Frimeur ! Même pas capable de prendre l\'avion comme tout le monde… Bon. Le pilote t\'attend sur le tarmac. Va lui montrer ce que c\'est, un vrai feu intérieur !');
    f.dispute = true; X.saveGame();
    A.X().toast('✈️ Nouvel objectif : embarquer pour le Grand Nord (le pilote est près de l\'avion)', 3800);
  } finally { ADV.cine = null; A.closeDialog(); ADV.lock = false; disputing = false; X.snapCam && X.snapCam(); }
}

/* =====================================================================
   LE VOL : décollage, mer de nuages, mer blanche, sommets, atterrissage
   ===================================================================== */
const FS = { x: -9000, z: 9000 };   // la scène du vol (loin de tout, au-dessus de la mer)
let STG = null;
function buildFlight() {
  if (STG) return STG;
  const root = new THREE.Group(); root.position.set(FS.x, 0, FS.z); root.visible = false; scene.add(root);
  const R = mulberry32(2026), S = { root };
  // îles tempérées et côte verdoyante (début du vol)
  const green = M('#6fa856', { flatShading: true }), green2 = M('#5d9548', { flatShading: true }), sand = M('#e8d7a0', { flatShading: true }), forest = M('#3f6f3a', { flatShading: true });
  for (let i = 0; i < 30; i++) { const x = -300 + R() * 1800, z = (R() < 0.5 ? -1 : 1) * (160 + R() * 900), r = 40 + R() * 150, h = 16 + R() * 70;
    const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 2), R() < 0.5 ? green : green2); c.position.set(x, h / 2 - 2, z); c.rotation.y = R() * 3; root.add(c);
    const s = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.14, 2.4, 10), sand); s.position.set(x, 0.2, z); root.add(s);
    for (let k = 0; k < 6; k++) { const a = R() * TAU, rr = R() * r * 0.6, tr = new THREE.Mesh(new THREE.ConeGeometry(5, 14, 6), forest); tr.position.set(x + Math.cos(a) * rr, h * (1 - rr / r) - 4, z + Math.sin(a) * rr); root.add(tr); } }
  for (let i = 0; i < 12; i++) { const x = -500 + i * 170, r = 260 + R() * 160, h = 50 + R() * 90, c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 12, 2), i % 2 ? green : green2); c.position.set(x, h / 2 - 4, -1150 - R() * 200); root.add(c); const s = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.04, r * 1.1, 3, 12), sand); s.position.set(x, 0.3, c.position.z); root.add(s); }
  // la mer de nuages
  const cm = new THREE.SpriteMaterial({ map: softTex, color: '#ffffff', transparent: true, depthWrite: false, opacity: 0.95 });
  for (let i = 0; i < 300; i++) { const s = new THREE.Sprite(cm); s.userData.noToon = true; const x = 700 + R() * 2100, z = (R() - 0.5) * 2200; s.position.set(x, 250 + R() * 70, z); const w = 140 + R() * 160; s.scale.set(w, w * (0.35 + R() * 0.2), 1); root.add(s); }
  for (let i = 0; i < 70; i++) { const s = new THREE.Sprite(cm); s.userData.noToon = true; s.position.set(900 + R() * 1700, 360 + R() * 120, (R() < 0.5 ? -1 : 1) * (40 + R() * 420)); const w = 50 + R() * 80; s.scale.set(w, w * 0.6, 1); root.add(s); }
  // la mer blanche : banquise, icebergs
  { const t = texs().floe.clone(); t.needsUpdate = true; t.repeat.set(7, 8);
    const ice = new THREE.Mesh(new THREE.PlaneGeometry(2800, 3400).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); ice.position.set(3600, 0.6, 0); root.add(ice);
    const bergM = M('#eef6fa', { flatShading: true, roughness: 0.4 });
    for (let i = 0; i < 40; i++) { const b = new THREE.Mesh(new THREE.DodecahedronGeometry(1, 0), bergM); const s = 10 + R() * 40; b.scale.set(s * (1 + R()), s * (0.4 + R() * 0.6), s); b.position.set(2300 + R() * 2000, 0, (R() - 0.5) * 2400); b.rotation.y = R() * 3; root.add(b); } }
  // les premiers sommets enneigés (roche en bas, neige en haut)
  const mountain = (x, z, r, h) => { const geo = new THREE.ConeGeometry(r, h, 9, 5), pos = geo.attributes.position, col = new Float32Array(pos.count * 3), cR = new THREE.Color('#66707c'), cS = new THREE.Color('#f4f8fb'), c = new THREE.Color();
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i) / h + 0.5; pos.setX(i, pos.getX(i) * (1 + (R() - 0.5) * 0.25 * (1 - y))); pos.setZ(i, pos.getZ(i) * (1 + (R() - 0.5) * 0.25 * (1 - y))); c.copy(cR).lerp(cS, smooth(0.3, 0.55, y + (R() - 0.5) * 0.12)); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
    const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 })); m.position.set(x, h / 2 - 6, z); m.rotation.y = R() * 3; root.add(m); };
  for (let i = 0; i < 30; i++) mountain(2500 + R() * 2200, (R() < 0.5 ? -1 : 1) * (320 + R() * 1100), 150 + R() * 220, 220 + R() * 320);
  for (let i = 0; i < 10; i++) mountain(4400 + R() * 600, (R() - 0.5) * 1400, 140 + R() * 120, 120 + R() * 90);
  // côtes enneigées
  const snowL = M('#f2f7fa', { flatShading: true });
  for (let i = 0; i < 14; i++) { const x = 2700 + i * 120, r = 120 + R() * 120, h = 25 + R() * 40; for (const s of [-1, 1]) { const c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 10, 2), snowL); c.position.set(x + R() * 60, h / 2 - 6, s * (240 + R() * 260)); root.add(c); } }
  S.plane = makePlane(1); root.add(S.plane);
  STG = S; return S;
}
/** fait tourner une scène image par image ; frame(t, dt) renvoie true quand c'est fini */
function runRide(frame) {
  const ADV = A.ADV;
  return new Promise(res => {
    let t = 0, done = false;
    ADV.ride = dt => { if (done) return; const d = Math.min(dt, 0.05); t += d; if (frame(t, d)) { done = true; res(); } };
    ADV.ride(0); A.X().snapCam && A.X().snapCam();
  });
}
const _e = new THREE.Vector3(), _l = new THREE.Vector3(), _pp = new THREE.Vector3(), _ca = new THREE.Vector3(), _cb = new THREE.Vector3(), _la = new THREE.Vector3(), _lb = new THREE.Vector3();
/** caméra de cinéma : position et cible lissées (pas de saut brusque) */
function camTo(eye, look, dt, rate = 3) { const c = A.ADV.cine; if (!c) return; if (c.first) { c.pos.copy(eye); c.look.copy(look); c.first = false; } else { const k = 1 - Math.exp(-dt * rate); c.pos.lerp(eye, k); c.look.lerp(look, k); } c.snap = true; }
export async function vol() {
  const X = A.X(), p = A.P(), f = A.F(), ADV = A.ADV;
  if (inBattle() || ADV.lock) return;
  ADV.lock = true;
  const tr = p.trainer;
  try {
    Sound.sfx && Sound.sfx('latch', 0.6);
    await A.fade(true); await wait(250);
    tr.group.visible = false; NS.cine = { north: false, cold: 0, fog: 0, snow: false, snapCold: true };
    ADV.rideZone = 'Vol LumiAir LA6 · Grand Nord'; ADV.music = 'aventure1'; ADV.amb = 'vol';
    ADV.cine = { snap: true, first: true, pos: V3(), look: V3() };
    // ---------- 1) le décollage, à Lacsérène ----------
    const pl = NS.planeS, home = pl.position.clone(), Y = AP_Y + 0.05, said = new Set(), voice = (t, at, txt) => { if (t > at && !said.has(at)) { said.add(at); X.toast(txt, 3800); } };
    pl.userData.stairs.visible = false;
    const fadeIn = (async () => { await wait(150); await A.fade(false); })();
    await runRide((t, dt) => {
      // roulage jusqu'au seuil de piste, puis accélération, rotation, montée vers la mer
      let x, z, y = Y, pitch = 0, yaw = 0;
      if (t < 3) { const q = smooth(0, 3, t); x = lerp(home.x, RWS.x0 + 6, q); z = lerp(home.z, RWS.z, smooth(0.2, 1, q)); yaw = Math.atan2(-(RWS.z - home.z) * (1 - q) * 0.8, 1) * 0 + (q < 1 ? -0.5 * Math.sin(q * Math.PI) : 0); }
      else { const s = t - 3; x = RWS.x0 + 6 + 2.2 * s * s + 4 * s; z = RWS.z; const lift = Math.max(0, x - 222); y = Y + lift * 0.3 * smooth(0, 30, lift) + Math.max(0, x - 250) * 0.06; pitch = 0.2 * smooth(214, 236, x); }
      pl.position.set(x, y, z); pl.rotation.set(0, yaw, pitch);
      spinProps(pl, dt, t < 3 ? 22 : 60); engineVol(t < 3 ? 0.05 : 0.05 + 0.07 * smooth(3, 6, t), t < 3 ? 1 : 1 + 0.5 * smooth(3, 7, t));
      _pp.set(A.RX + x, y, A.RZ + z); p.tpos.copy(_pp);
      if (t < 5.5) { _e.set(A.RX + 236, Y + 5, A.RZ + RWS.z + 40); _l.copy(_pp).add(V3(0, 2.4, 0)); camTo(_e, _l, dt, 4); }
      else { _e.copy(_pp).add(V3(-34, 6 + (t - 5.5) * 1.2, -16)); _l.copy(_pp).add(V3(24, 2, 0)); camTo(_e, _l, dt, 2.2); }
      voice(t, 0.4, '🎙️ « Mesdames et messieurs, ici le Capitaine Aldo. Bienvenue à bord du vol LumiAir LA6 à destination du Grand Nord. »');
      voice(t, 4.5, '🎙️ « Équipage, décollage immédiat ! »');
      return t > 10.5;
    });
    await fadeIn;
    await A.fade(true); await wait(200);
    pl.position.copy(home); pl.rotation.set(0, 0, 0); pl.userData.stairs.visible = true;
    // ---------- 2) le vol : mer de nuages, mer blanche, sommets enneigés ----------
    const S = buildFlight(); S.root.visible = true; const pf = S.plane, R0 = S.root.position, DUR = 34;
    NS.cine = { north: false, cold: 0, fog: 0, snow: false, snapCold: true }; ADV.fogD = 0.00022;
    ADV.cine = { snap: true, first: true, pos: V3(), look: V3() };
    const path = k => { const x = k * 3700, y = 150 + 270 * smooth(0, 0.3, k) - 200 * smooth(0.72, 1, k), z = 70 * Math.sin(k * TAU * 0.75); return [x, y, z]; };
    const shots = [
      (P, k) => [_ca.copy(P).add(V3(-36, 7, -16)), _la.copy(P).add(V3(22, 1, 0))],                      // derrière, à gauche : on quitte les îles
      (P, k) => [_ca.copy(P).add(V3(4, 1.5, -40)), _la.copy(P).add(V3(2, 0, 0))],                        // de côté : l'avion et la côte verte
      (P, k) => [_ca.copy(P).add(V3(-70, 30, 26)), _la.copy(P).add(V3(40, -14, 0))],                     // au-dessus de la mer de nuages
      (P, k) => [_ca.copy(P).add(V3(-2.5, 3.3, 2.3)), _la.copy(P).add(V3(5, 2.2, 10))],                  // par le hublot : l'aile et l'hélice
      (P, k) => [_ca.copy(P).add(V3(14, 5, 48)), _la.copy(P).add(V3(0, -30, -260))],                     // de côté : les sommets enneigés derrière l'avion
      (P, k) => [_ca.copy(P).add(V3(-86, 36, 12)), _la.copy(P).add(V3(220, -50, 0))],                    // derrière, en hauteur : le Grand Nord droit devant
    ];
    const cuts = [0, 0.15, 0.32, 0.5, 0.64, 0.82, 1.01];
    let musicCold = false;
    const said2 = new Set(), voice2 = (k, at, txt) => { if (k > at && !said2.has(at)) { said2.add(at); X.toast(txt, 4200); } };
    const fadeIn2 = (async () => { await wait(150); await A.fade(false); })();
    await runRide((t, dt) => {
      const k = Math.min(1, t / DUR), [x, y, z] = path(k), [x2, y2, z2] = path(Math.min(1, k + 0.002));
      const yaw = -Math.atan2(z2 - z, x2 - x), pitch = Math.atan2(y2 - y, Math.hypot(x2 - x, z2 - z)), roll = -Math.cos(k * TAU * 0.75) * 0.22;
      pf.position.set(x, y, z); pf.rotation.set(roll, yaw, pitch);
      spinProps(pf, dt, 60); engineVol(0.1, 1.45);
      _pp.set(R0.x + x, y, R0.z + z); p.tpos.copy(_pp);
      // le ciel se refroidit : tempéré → nuages d'altitude → mer blanche
      NS.cine.cold = 0.4 * smooth(0.25, 0.45, k) + 0.6 * smooth(0.58, 0.8, k); NS.cine.snapCold = true;
      if (!musicCold && k > 0.56) { musicCold = true; ADV.music = 'piano'; }
      // plans de caméra (fondus enchaînés entre deux plans)
      let i = 0; while (k >= cuts[i + 1]) i++;
      const [ea, la] = shots[i](_pp, k), b = Math.min(shots.length - 1, i + 1), w = smooth(cuts[i + 1] - 0.03, cuts[i + 1], k);
      if (w > 0 && b !== i) { _cb.copy(ea); _lb.copy(la); const [eb, lb] = shots[b](_pp, k); _cb.lerp(eb, w); _lb.lerp(lb, w); camTo(_cb, _lb, dt, 6); } else camTo(ea, la, dt, 6);
      voice2(k, 0.05, '🎙️ « Nous survolons les îles de Lumibrise. Altitude de croisière dans quelques minutes. »');
      voice2(k, 0.34, '🎙️ « Au-dessus de la mer de nuages : profitez de la vue, le soleil brille toujours ici. »');
      voice2(k, 0.6, '🎙️ « Sous nos ailes, la mer blanche : la banquise du Grand Nord. La température extérieure est de −31 °C. »');
      voice2(k, 0.7, '🎙️ « Sur votre gauche, les premiers sommets enneigés du Grand Nord. »');
      voice2(k, 0.86, '🎙️ « Préparez-vous à l\'atterrissage : il neige fort à destination. Attachez bien vos ceintures… et vos Poké Balls. »');
      return k >= 1;
    });
    await fadeIn2;
    await A.fade(true); await wait(250);
    S.root.visible = false; ADV.fogD = null;
    // ---------- 3) l'atterrissage dans la tempête de neige ----------
    const pn = NS.planeN, ry = 5.05;
    NS.cine = { north: true, cold: 1, fog: 0.0042, snow: true, snapCold: true };
    pn.userData.stairs.visible = false; pn.rotation.set(0, -Math.PI / 2, 0);
    ADV.cine = { snap: true, first: true, pos: V3(), look: V3() };
    const TD = 4.4, V0 = 52, DEC = V0 * V0 / (2 * (NPARK[1] - 1124)), TSTOP = TD + V0 / DEC;
    let spray = false;
    const fadeIn3 = (async () => { await wait(150); await A.fade(false); })();
    await runRide((t, dt) => {
      let z, y, pitch;
      if (t < TD) { z = 1124 - V0 * (TD - t); y = ry + (TD - t) * 13; pitch = 0.07; }
      else { const s = Math.min(t, TSTOP) - TD; z = 1124 + V0 * s - DEC * s * s / 2; y = ry; pitch = 0.07 * (1 - smooth(TD, TD + 0.8, t)); }
      pn.position.set(NPARK[0], y, z); pn.rotation.set(0, -Math.PI / 2, pitch);
      const v = t < TSTOP ? (t < TD ? V0 : V0 - DEC * (t - TD)) : 0;
      spinProps(pn, dt, 10 + v * 0.9); engineVol(0.04 + v * 0.0013, 0.9 + v * 0.008);
      if (t > TD && !spray) { spray = true; Sound.sfx2 && Sound.sfx2('hitBig', 0.35); }
      if (t > TD && t < TD + 3.2) for (let i = 0; i < 2; i++) { const q = NS.powder.find(d => d.life <= 0); if (q) { q.life = q.max = 1.2 + Math.random(); q.s.position.set(A.RX + NPARK[0] + (Math.random() - 0.5) * 4, ry + 0.6, A.RZ + z - 3); q.v.set((Math.random() - 0.5) * 6, 1.5 + Math.random() * 2, -6 - Math.random() * 4); q.s.visible = true; } }
      _pp.set(A.RX + NPARK[0], y, A.RZ + z); p.tpos.copy(_pp);
      if (t < TD + 0.6) { _e.set(A.RX + RWN.x + 30, ry + 3.5, A.RZ + 1146); _l.copy(_pp).add(V3(0, 2.4, 0)); camTo(_e, _l, dt, 5); }
      else { _e.copy(_pp).add(V3(17, 6.5, -30)); _l.copy(_pp).add(V3(0, 2.2, 10)); camTo(_e, _l, dt, 1.8); }
      return t > TSTOP + 1.4;
    });
    await fadeIn3;
    Sound.sfx && Sound.sfx('latch', 0.7);
    await A.fade(true); await wait(200);
    engineVol(0); pn.userData.stairs.visible = true;
    ADV.ride = null; ADV.cine = null; ADV.rideZone = null; ADV.music = null; ADV.amb = null; NS.cine = null;
    // le dresseur descend l'escalier, dans la neige
    A.setRoom(p, null); p.tpos.copy(A.L(NPARK[0] + 12, NPARK[1] - 4)); p.tvy = 0; p.tGround = true; p.tyaw = 0.45; p.camYaw = p.tyaw + Math.PI + 0.5; p.camPitch = 0.3; p.camDist = 11;
    tr.group.visible = true; G.coldK = 1; G.fogX = 0.0052; X.snapCam && X.snapCam();
    await wait(200); await A.fade(false);
    f.nord = true; X.saveGame();
    Sound.p3 && Sound.p3('givre', 0.5);
    await A.say(null, 'Il neige à gros flocons. L\'air glacial vous saisit immédiatement, et des Pokémon Glace se déplacent déjà dans la poudreuse !');
    A.closeDialog();
    X.toast('🏔️ Nouvel objectif : rejoindre Cimegivre par la Route 6', 3600);
  } finally {
    A.closeDialog(); ADV.lock = false; ADV.ride = null; ADV.cine = null; ADV.rideZone = null; ADV.music = null; ADV.amb = null; ADV.fogD = null; NS.cine = null;
    if (STG) STG.root.visible = false; tr.group.visible = true; engineVol(0);
    if (NS.planeS) { NS.planeS.position.set(PARK[0], AP_Y + 0.05, PARK[1]); NS.planeS.rotation.set(0, 0, 0); NS.planeS.userData.stairs.visible = true; }
    if (NS.planeN) { NS.planeN.position.set(NPARK[0], 5.05, NPARK[1]); NS.planeN.rotation.set(0, -Math.PI / 2, 0); NS.planeN.userData.stairs.visible = true; }
  }
}
/** les vols suivants (aller ou retour) : un fondu, le bruit des moteurs, et on y est */
async function volRapide(dest) {
  const X = A.X(), p = A.P(), ADV = A.ADV;
  if (inBattle() || ADV.lock) return;
  ADV.lock = true;
  try {
    Sound.sfx && Sound.sfx('latch', 0.6);
    await A.fade(true); engineVol(0.09, 1.3);
    X.toast(dest === 'nord' ? '✈️ Vol LA6 · Lacsérène → Grand Nord… Mer de nuages, puis mer blanche.' : '✈️ Vol LA7 · Grand Nord → Lacsérène… La neige laisse place aux prairies.', 3000);
    await wait(2600); engineVol(0);
    A.setRoom(p, null);
    if (dest === 'nord') { p.tpos.copy(A.L(NPARK[0] + 12, NPARK[1] - 4)); p.tyaw = 0.45; G.coldK = 1; G.fogX = 0.0052; }
    else { p.tpos.copy(A.L(PARK[0] + 6, PARK[1] + 6)); p.tyaw = 0; G.coldK = 0; G.fogX = 0; }
    p.tvy = 0; p.tGround = true; p.camYaw = p.tyaw + Math.PI + 0.5; p.camPitch = 0.3; p.camDist = 11; X.snapCam && X.snapCam();
    await wait(200); await A.fade(false);
    X.toast(dest === 'nord' ? '🏔️ Bienvenue dans le Grand Nord !' : '🌸 Bienvenue à Lacsérène !', 2600);
    X.saveGame();
  } finally { ADV.lock = false; engineVol(0); }
}

/* =====================================================================
   L'OBJECTIF (entre la 5e et la 6e Arène)
   ===================================================================== */
export function neigeObjective(p, f, room, { npc, door }) {
  if (!f.badge5 || f.badge6) return null;
  const lz = p.tpos.z - A.RZ, rid = room && room.id;
  if (!f.dispute) return { t: 'Rejoins l\'aérodrome de Lacsérène', s: 'Juste derrière le dojo du Maître Kinku, plein sud', at: npc('merguezA') || A.L(DSP[0], DSP[1]) };
  if (!f.nord) return { t: 'Embarque pour le Grand Nord', s: 'Le Capitaine Aldo t\'attend près de l\'avion, sur le tarmac', at: npc('pilote') };
  if (rid === 'arene6') return { t: 'Bats Drake, Champion de Cimegivre', s: 'Dragon / Glace : la Glace et la Fée contre ses Dragons ; le Combat, la Roche, l\'Acier et le Feu contre ses Pokémon Glace', at: npc('drake'), room: 'arene6', badge: true };
  if (room) return { t: 'Défie Drake à l\'Arène de Cimegivre', s: 'Le palais de glace, au nord de la ville', at: null };
  if (lz < NORD_Z) return { t: 'Retourne dans le Grand Nord', s: 'Le Capitaine Aldo t\'y ramène depuis l\'aérodrome de Lacsérène', at: npc('pilote') };
  if (lz < 1744) return { t: 'Route 6 : rejoins Cimegivre', s: 'Glace glissante, neige épaisse, rafales… garde la tête froide !', at: A.L(-50, 1750) };
  return { t: 'Défie Drake à l\'Arène de Cimegivre', s: 'Le palais de glace, au nord de la ville', at: door('arene6') };
}
