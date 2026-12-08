/* =====================================================================
   LUMIBRISE, LA PLANÈTE — le spatioport où se pose la LUMI-1
   La planète est une partie lointaine de la région (x local > 4000) :
   relief, sol, zone, obstacles sont branchés sur aventure.js
   (planetH, planetWD, planetBlocked, planetZone, planetGround).
   Étape 1 : le pas de tir, la prairie extraterrestre, le ciel violet,
   la fusée du retour. Étape 2 : la ville. Étape 3 : l'Arène de Krostoss (la Serre d'Acier)
   et les hautes herbes violettes, à l'est du spatioport.
   ===================================================================== */
import { THREE, scene, camera, G, TAU, canvasTex, glowTex, fbm, detailTex, monTexture } from './core.js';
import { benchModel } from './vie.js';
import { EXTRA_LANDS } from './world.js';
import { fancySign } from './enseignes.js';
import { makeRocket, rocketYaw } from './espace.js';
import { freezeStyle, inkSprite } from './style.js';
import { monSize } from './combat.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Sound } from './audio.js';
import { antiTile } from './anti-repetition.js';

let A = null;
export function initPlanete(api) { A = api; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const L5 = (dex, level, extra = {}) => ({ dex, level, ...extra });
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function glow(p, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; p.add(sp); return sp; }

/* ---------- repères (coordonnées locales de la région) ---------- */
export const PL = { x: 9000, z: 9000 };          // le centre du spatioport (le pas de tir)
export const PLANET_X = 4000;                    // au-delà (x local) : on est sur Lumibrise
const LAND_R = 230;                              // rayon du plateau où l'on marche
const PAD_R = 15, BASE = 6;                      // le pas de tir ; altitude du plateau
export const inPlanet = lx => lx > PLANET_X;
const rr = (lx, lz) => Math.hypot(lx - PL.x, lz - PL.z);

/* ---------- la ville (modèle « Planet Express » retouché, à l'ouest du pas de tir) ----------
   coordonnées du modèle (mx, mz) → locales : lx = CITY.x + CITY.S·mx ; le hangar regarde vers +x (le pas de tir) */
export const CITY = { x: PL.x - 72, z: PL.z + 4, S: 1.6 };
const toM = (lx, lz) => [(lx - CITY.x) / CITY.S, (lz - CITY.z) / CITY.S];
export const cityL = (mx, mz) => [CITY.x + CITY.S * mx, CITY.z + CITY.S * mz];
/** dans l'emprise du modèle (pad > 0 : marge, < 0 : rétréci), en mètres */
function cityIn(lx, lz, pad = 0) {
  const [mx, mz] = toM(lx, lz), p = pad / CITY.S;
  return (mz >= -33 - p && mz < 26 + p && mx >= -42 - p && mx <= 7 + p) || (mz >= 26 - p && mz <= 39 + p && mx >= -40 - p && mx <= 7 + p) || (mx >= -7 - p && mx <= 7 + p && mz >= -56 - p && mz < -33 + p);
}
function cityStreet(lx, lz) { const [mx, mz] = toM(lx, lz); return ((mz >= -33 && mz < -26) || (mz >= 19 && mz < 26)) && mx >= -44 && mx < 7 || (mx >= -13 && mx < -7 && mz >= -26 && mz < 39); }
// la zone aplanie : la ville, la place et les quartiers neufs
const FLAT = { x0: PL.x - 150, x1: PL.x - 8, z0: PL.z - 96, z1: PL.z + 78 };
const flatD = (lx, lz) => Math.hypot(Math.max(FLAT.x0 - lx, 0, lx - FLAT.x1), Math.max(FLAT.z0 - lz, 0, lz - FLAT.z1));
export const inTown = (lx, lz, m = 0) => flatD(lx, lz) <= m;
// repères de la ville, relatifs au pas de tir (x vers l'est, z vers le sud)
const RP = (x, z) => [PL.x + x, PL.z + z];
const ESPL = { x0: -61, x1: -16, z0: -36, z1: 45 };                 // l'esplanade pavée entre la ville et le pas de tir
const PLAZA = { x: -40, z: 4, r: 17 };                               // la place ronde et sa fontaine de cristal
const PC8 = { x: -40, z: -42, w: 20, d: 12, ry: 0, signW: 10 }, SHOP8 = { x: -40, z: 50, w: 16, d: 10, ry: Math.PI, signW: 8 };
const inEspl = (lx, lz) => { const x = lx - PL.x, z = lz - PL.z; return x > ESPL.x0 && x < ESPL.x1 && z > ESPL.z0 && z < ESPL.z1; };
const RAIL = { r: 150, y: 19 };                                      // le monorail fait le tour de la ville et du spatioport
// l'Arène de Krostoss, la Serre d'Acier (à l'est, au-delà du monorail), et les hautes herbes violettes tout autour
const GYM8 = { x: 180, z: 0, w: 26, d: 34, ry: -Math.PI / 2 };       // w : largeur (voûte), d : longueur ; l'entrée regarde le pas de tir (ouest)
const gymD = (lx, lz) => Math.hypot(Math.max(Math.abs(lx - PL.x - GYM8.x) - GYM8.d / 2 - 3, 0), Math.max(Math.abs(lz - PL.z - GYM8.z) - GYM8.w / 2 - 3, 0));
const VIOLET = [[172, -42, 11], [202, -30, 8], [150, -72, 10], [184, -80, 9], [120, -112, 10], [172, 42, 11], [202, 30, 8], [150, 72, 10], [184, 80, 9], [120, 112, 10]];
const violetD = (lx, lz) => { let d = 1e9; for (const [x, z, r] of VIOLET) d = Math.min(d, Math.hypot(lx - PL.x - x, lz - PL.z - z) - r); return d; };

/** distance au domaine praticable (≤ 0 : on peut marcher) */
export function planetWD(lx, lz) { return rr(lx, lz) - LAND_R; }
/** le relief : un plateau doucement vallonné, une plage rose, puis la mer violette */
export function planetH(lx, lz) {
  const r = rr(lx, lz);
  if (cityIn(lx, lz)) return BASE + (cityStreet(lx, lz) ? -0.32 : 0);
  let h = BASE + (fbm(lx * 0.02, lz * 0.02, 3) - 0.5) * 2.2 * smooth(PAD_R + 6, PAD_R + 30, r) * smooth(0, 30, flatD(lx, lz));
  h += smooth(LAND_R - 30, LAND_R + 6, r) * -2.6;                  // la pente vers la plage
  { const gd = gymD(lx, lz); if (gd < 14) h = lerp(h, BASE, 1 - smooth(0, 14, gd)); }   // le terre-plein de la Serre d'Acier
  h = lerp(h, -14, smooth(LAND_R + 10, LAND_R + 70, r));           // la mer
  return h;
}
export function planetBlocked(lx, lz) { return rr(lx, lz) > LAND_R - 1; }
export function planetZone(lx, lz) { return rr(lx, lz) < PAD_R + 6 ? 'Lumibrise · Spatioport' : inTown(lx, lz, 14) ? 'Lumibrise' : gymD(lx, lz) < 6 ? 'Lumibrise · Serre d\'Acier' : violetD(lx, lz) < 3 ? 'Hautes herbes violettes' : 'Prairie de Lumibrise'; }
export function planetGround(lx, lz) { const r = rr(lx, lz); return r < PAD_R + 2 || cityIn(lx, lz) || inEspl(lx, lz) || gymD(lx, lz) <= 0 ? 'pave' : violetD(lx, lz) < 1 ? 'hautes' : r > LAND_R - 22 ? 'sable' : 'herbe'; }
const W = (lx, lz) => V3(A.RX + lx, planetH(lx, lz), A.RZ + lz);

/* ---------- construction ---------- */
const PS = { g: null, rocket: null, fx: [], sky: null, spores: [], vis: false, res: [], p: null };   // res : emplacements réservés (bâtiments) [lx, lz, r]
const reserved = (x, z, m = 0) => PS.res.some(([a, b, r]) => (x - a) ** 2 + (z - b) ** 2 < (r + m) ** 2);
export function buildPlanete() {
  const g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); g.visible = false; g.userData.farLim = 1e7; scene.add(g); PS.g = g;   // farLim : visibilité gérée par planeteUpdate
  EXTRA_LANDS.push({ x: A.RX + PL.x, z: A.RZ + PL.z, limX: LAND_R + 120, limZ: LAND_R + 120, heightFn: (x, z) => planetH(x - A.RX, z - A.RZ) });
  terrain(g); pad(g); city(g); ville(g); decor(g); skyDeco();
  // le panneau de bienvenue
  { const [x, z] = RP(-21, -27), sgG = new THREE.Group(); sgG.position.set(x, planetH(x, z), z); sgG.rotation.y = 0.55; g.add(sgG);
    const sg = fancySign(['LUMIBRISE · SPATIOPORT', 'Gravité 0,9 g · air mentholé'], 'labo', 11); sg.position.y = 6.4; sgG.add(sg);
    const postM = new THREE.MeshStandardMaterial({ color: '#c8c0e0', metalness: 0.5, roughness: 0.4 });
    for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 6, 8), postM); post.position.set(s * 4.8, 3, -0.2); post.castShadow = true; sgG.add(post); }
    A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 1.2 }); }
  return g;
}
function terrain(g) {
  const S = 2 * (LAND_R + 110), N = 240, geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2); geo.translate(PL.x, 0, PL.z);
  const P = geo.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
  const grass = new THREE.Color('#46c4a6'), grass2 = new THREE.Color('#7fe3c4'), lav = new THREE.Color('#a68be6'), stone = new THREE.Color('#d6cfe8'), sand = new THREE.Color('#f2c6dc'), deep = new THREE.Color('#4a2d82'), violetG = new THREE.Color('#6a3cb4');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), h = cityIn(x, z, -4) ? BASE - 0.6 : planetH(x, z), r = rr(x, z); P.setY(i, h);   // sous la ville : caché sous les dalles du modèle
    const n = fbm(x * 0.03 + 7, z * 0.03, 3), m = fbm(x * 0.008, z * 0.008 + 3, 2);
    c.copy(grass).lerp(grass2, smooth(0.35, 0.7, n)).lerp(lav, smooth(0.55, 0.72, m) * 0.85);
    if (r < PAD_R + 4) c.lerp(stone, smooth(PAD_R + 4, PAD_R + 1, r));
    c.lerp(violetG, (1 - smooth(-3, 4, violetD(x, z))) * 0.85);   // le sol violet sous les hautes herbes
    c.lerp(sand, smooth(LAND_R - 30, LAND_R - 8, r)); c.lerp(deep, smooth(LAND_R + 14, LAND_R + 50, r));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const dt = detailTex.clone(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(S / 9, S / 9); dt.needsUpdate = true;   // grain peint à la main
  const m = new THREE.Mesh(geo, antiTile(new THREE.MeshStandardMaterial({ vertexColors: true, map: dt, roughness: 0.92 }))); m.receiveShadow = true; g.add(m);
}
function pad(g) {
  const conc = new THREE.MeshStandardMaterial({ color: '#d8d2ea', roughness: 0.85 }), rim = new THREE.MeshStandardMaterial({ color: '#7affd8', emissive: '#3affc0', emissiveIntensity: 1.6 });
  const pl = new THREE.Mesh(new THREE.CylinderGeometry(PAD_R - 2, PAD_R - 1, 2.2, 8), conc); pl.position.set(PL.x, BASE + 1.1, PL.z); pl.receiveShadow = pl.castShadow = true; g.add(pl);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(PAD_R - 1.6, 0.14, 6, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8), rim); ring.position.set(PL.x, BASE + 2.25, PL.z); g.add(ring);
  // les feux de balisage tout autour
  for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, b = glow(g, PL.x + Math.cos(a) * (PAD_R + 1.5), BASE + 0.6, PL.z + Math.sin(a) * (PAD_R + 1.5), i % 2 ? '#7affd8' : '#d07aff', 1.6, 0.9); PS.fx.push((dt, t) => { b.material.opacity = 0.35 + 0.55 * (0.5 + 0.5 * Math.sin(t * 3 - i * 0.6)); }); }
  A.REGION.colliders.push({ x: A.RX + PL.x, z: A.RZ + PL.z, r: PAD_R });
  // la fusée du retour (même fusée que sur Terre : c'est elle qui fait l'aller-retour)
  const rk = makeRocket({ vapor: true }); rk.position.set(PL.x, BASE + 2.2, PL.z); rk.rotation.y = rocketYaw(-Math.PI / 2); g.add(rk); PS.rocket = rk;
  PS.fx.push((dt, t) => { if (!rk.userData.busy) rk.userData.tick(dt, t); });
  // le panneau à l'échelle : rentrer sur Terre
  A.ADV.signs.push({ x: A.RX + PL.x - 17, z: A.RZ + PL.z, r: 4.6, get prompt() { return '🚀 Monter à bord de la LUMI-1 (retour sur Terre)'; }, act: () => A.home() });
}
/* ---------- la ville : le modèle 3D, ses obstacles ---------- */
// obstacles du modèle [x0, x1, z0, z1] (unités du modèle), calculés depuis sa géométrie (murs, hangar, pylônes, voitures)
const CITY_BOXES = [[-40.5,-30.5,-26.5,-25],[-30,-15,-26.5,-25],[-2,7,-23.5,-16],[-40.5,-39,-25,-15],[-16.5,-15,-25,-15],[-40.5,-38,-15,-12.5],[-18.5,-15,-15,-12.5],[3,5,-15,-12.5],[-40.5,-39,-12.5,-10.5],[-16.5,-15,-12.5,-10.5],[-18.5,-16.5,-10.5,-10],[-40.5,-38,-10.5,-8],[3,5,-10.5,-8],[-18.5,-15,-10,-8],[-4,4,-5,-4.5],[-5,5,-4.5,-2.5],[-5,9,-2.5,-1],[-40.5,-39,-8,0],[-16.5,-15,-8,0],[-4,9,-1,3.5],[-7.5,-5.5,2,3.5],[-4,4.5,3.5,5],[-19,-15,0,5.5],[-40.5,-39,0.5,6],[-24,-15,5.5,6],[-40.5,-36.5,6,7],[-35,-33.5,6,7.5],[-32.5,-15,6,7.5],[-39,-36.5,7,7.5],[-5,5,5,8.5],[-3,3,8.5,9],[-3,3.5,9,10],[-3.5,3.5,10,14],[-24,-15,7.5,14.5],[-3,3,14,14.5],[-2,2.5,14.5,15],[4.5,8.5,13.5,15.5],[-2,2,15,15.5],[-16.5,-14.5,17,18.5],[1.5,3.5,17,18.5],[-16,-14.5,18.5,19],[2,3.5,18.5,19],[6,7.5,18.5,21.5],[-5.5,-3.5,24,24.5],[-5.5,4,24.5,25],[-5.5,5,25,26.5],[-4,5,26.5,27],[-4,4,27,27.5],[-4,4.5,27.5,32]];
function city(g) {
  const S = CITY.S;
  for (const [x0, x1, z0, z1] of CITY_BOXES) { const [a, b] = cityL((x0 + x1) / 2, (z0 + z1) / 2); A.solid(a, b, (x1 - x0) * S, (z1 - z0) * S); }
  const root = new THREE.Group(); root.position.set(CITY.x, BASE, CITY.z); root.scale.setScalar(S); g.add(root); PS.city = root;
  new GLTFLoader().load('assets/lumibrise/ville.glb', gl => {
    gl.scene.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; const m = o.material; if (m && m.map) m.map.anisotropy = 8; } });
    root.add(gl.scene); freezeStyle(root);
  });
}
/* =====================================================================
   LA VILLE DE LUMIBRISE : l'esplanade et sa fontaine de cristal, le Centre Pokémon,
   la boutique, les gratte-ciel, les maisons-dômes, le monorail, les voitures volantes
   ===================================================================== */
const mm = (col, o = {}) => new THREE.MeshStandardMaterial({ color: col, roughness: 0.45, ...o });
const glowM = (col, k = 1.1) => mm(col, { emissive: col, emissiveIntensity: k, roughness: 0.3 });
function add(p, geo, mat, x = 0, y = 0, z = 0, cast = true) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; p.add(m); return m; }
const groundAt = (x, z) => { const [lx, lz] = RP(x, z); return planetH(lx, lz); };
/* les fenêtres des tours : une texture claire (façade) et une texture « allumée » (lumière émise) */
let WT = null;
function winTex() {
  if (WT) return WT;
  const draw = lit => (c, W, H) => { const R = rng(5); c.fillStyle = lit ? '#000000' : '#dcd6f0'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < 16; y++) for (let x = 0; x < 8; x++) { const on = R(), col = on < 0.36 ? '#ffe2a0' : on < 0.52 ? '#9ef4ff' : on < 0.6 ? '#ffb0e8' : null, px = x * 32 + 3, py = y * 32 + 4;
      if (lit) { if (col) { c.fillStyle = col; c.fillRect(px, py, 26, 24); } }
      else { const gr = c.createLinearGradient(px, py, px + 26, py + 24); gr.addColorStop(0, col ? '#7a8ccc' : '#4a5a9e'); gr.addColorStop(1, col ? '#5a6aa8' : '#2e3670'); c.fillStyle = gr; c.fillRect(px, py, 26, 24); c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(px, py, 26, 3); } } };
  WT = { map: canvasTex(256, 512, draw(false)), em: canvasTex(256, 512, draw(true)) }; return WT;
}
function facadeMat(ru, rv, k = 0.75) {
  const T = winTex(), map = T.map.clone(), em = T.em.clone();
  for (const t of [map, em]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(ru, rv); t.anisotropy = 8; t.needsUpdate = true; }
  return mm('#ffffff', { map, emissiveMap: em, emissive: '#ffffff', emissiveIntensity: k, roughness: 0.3 });
}
let TILE = null;
function tileTex() {
  return TILE || (TILE = canvasTex(256, 256, (c, W, H) => { const R = rng(4); c.fillStyle = '#8f84b8'; c.fillRect(0, 0, W, H);
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = 178 + (R() * 22 | 0); c.fillStyle = `rgb(${v - 8},${v - 16},${v + 22})`; c.fillRect(x * 64 + 2, y * 64 + 2, 60, 60); }
    c.fillStyle = 'rgba(122,255,216,.55)'; c.fillRect(126, 0, 4, H); c.fillRect(0, 126, W, 4); }));
}
function rosaceTex() {
  return canvasTex(512, 512, (c, W) => { const m = W / 2; c.fillStyle = '#cfc4ea'; c.fillRect(0, 0, W, W);
    const ring = (r, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.arc(m, m, r, 0, TAU); c.stroke(); };
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; c.fillStyle = i % 2 ? '#b4a6dc' : '#c8bce8'; c.beginPath(); c.moveTo(m, m); c.arc(m, m, 250, a, a + TAU / 24); c.fill(); }
    ring(250, '#b07aff', 8); ring(196, '#7affd8', 6); ring(120, '#ff8ad8', 6); ring(60, '#b07aff', 5);
    c.fillStyle = '#7affd8'; c.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * TAU, r = i % 2 ? 62 : 150; c.lineTo(m + Math.cos(a) * r, m + Math.sin(a) * r); } c.closePath(); c.globalAlpha = 0.55; c.fill(); c.globalAlpha = 1; });
}
function holoTex(text, col) {
  return canvasTex(2048, 96, (c, W, H) => { c.clearRect(0, 0, W, H); c.font = '900 64px "Barlow Condensed", "Arial Black", sans-serif'; c.textBaseline = 'middle'; c.fillStyle = col; c.shadowColor = col; c.shadowBlur = 16;
    const w = c.measureText(text).width; for (let x = 0; x < W; x += w) c.fillText(text, x, H / 2); });
}

function ville(g) {
  const V = new THREE.Group(); g.add(V); PS.ville = V;
  esplanade(V); fountain(V);
  { const [cx, cz] = RP(PC8.x, PC8.z); if (!A.pokeCenter(A.REGION.group, cx, cz, 'centre8', 'Lumibrise', PC8.ry)) hub(V, PC8, 'centre8', ['Centre Pokémon', 'Lumibrise'], 'centre', '#e8423a', '#ffd0e0', '#e3350d'); else PS.res.push([cx, cz, 14]); }   // le même Centre Pokémon que partout ailleurs
  hub(V, SHOP8, 'boutique8', ['Boutique', 'Balls · Potions'], 'boutique', '#2a75bb', '#cfe8ff', '#2a75bb');
  // la skyline : des gratte-ciel tout autour, à l'ouest, derrière le vieux hangar (on les voit dès l'atterrissage)
  const TOWERS = [[118, 182, 'step', 46, 7, '#ff8ad8'], [127, 200, 'cyl', 58, 6, '#7affd8'], [135, 170, 'needle', 52, 5, '#b07aff'], [143, 196, 'cyl', 72, 7.5, '#ffb86a'], [151, 178, 'step', 60, 8, '#7affd8'],
    [159, 202, 'needle', 64, 6, '#ff8ad8'], [166, 184, 'cyl', 86, 8, '#c89aff'], [174, 204, 'step', 54, 7, '#ffd36a'], [181, 172, 'needle', 72, 6.5, '#7affd8'], [189, 198, 'cyl', 66, 7, '#ff8ad8'],
    [197, 178, 'step', 50, 8, '#b07aff'], [205, 202, 'cyl', 60, 6, '#ffb86a'], [213, 172, 'needle', 48, 5.5, '#7affd8'], [222, 194, 'step', 44, 7, '#ff8ad8'], [232, 180, 'cyl', 40, 6, '#c89aff'], [242, 196, 'needle', 38, 5, '#ffd36a']];
  for (const [a, r, kind, h, rad, col] of TOWERS) { const k = a * Math.PI / 180; tower(V, Math.cos(k) * r, Math.sin(k) * r, kind, h, rad, col); }
  // les maisons-dômes des habitants, au nord et au sud de l'esplanade
  const DOMES = [[-52, 74, '#ff8ad8'], [-28, 80, '#7affd8'], [-4, 72, '#ffd36a'], [18, 80, '#b07aff'], [-40, 100, '#ffb86a'], [-14, 104, '#7affd8'],
    [-52, -66, '#7affd8'], [-28, -72, '#ff8ad8'], [-4, -64, '#b07aff'], [18, -72, '#ffd36a'], [-40, -94, '#ff8ad8'], [-14, -98, '#7affd8']];
  DOMES.forEach(([x, z, col], i) => domeHouse(V, x, z, col, Math.atan2(PLAZA.x - x, PLAZA.z - z) + (i % 2 ? 0.2 : -0.2)));
  // à l'est : l'Arène de Krostoss et les hautes herbes violettes (réservées avant le monorail et le décor)
  gym8(V); violetDeco(V);
  for (const [x, z, r] of VIOLET) { const [a, b] = RP(x, z); PS.res.push([a, b, r + 1]); }
  PS.res.push([...RP(150, 0), 3]);   // pas de pilier du monorail au milieu de l'allée de l'Arène
  monorail(V); hoverCars(V); fieldGarden(V); life(V);
  freezeStyle(V);
}
/* ---------- l'Arène de Krostoss : la Serre d'Acier ----------
   une grande serre en voûte de verre sur une armature d'acier ; dedans, un arbre d'acier aux feuilles lumineuses.
   Des lianes d'acier grimpent aux piliers d'angle, deux fleurs d'acier géantes gardent l'entrée, des engrenages tournent sur le pignon. */
function gearMesh(p, r, n, mat, hubMat) {
  const gq = new THREE.Group(); p.add(gq);
  add(gq, new THREE.CylinderGeometry(r, r, 0.45, 28).rotateX(Math.PI / 2), mat, 0, 0, 0, false);
  for (let k = 0; k < n; k++) { const a = k / n * TAU, t = add(gq, new THREE.BoxGeometry(0.5, r * 0.28, 0.45), mat, Math.cos(a) * r * 1.08, Math.sin(a) * r * 1.08, 0, false); t.rotation.z = a - Math.PI / 2; }
  add(gq, new THREE.CylinderGeometry(r * 0.32, r * 0.32, 0.6, 18).rotateX(Math.PI / 2), hubMat, 0, 0, 0.05, false);
  for (let k = 0; k < 4; k++) { const s = add(gq, new THREE.BoxGeometry(r * 1.4, 0.18, 0.5), mat, 0, 0, 0, false); s.rotation.z = k * Math.PI / 4; }
  return gq;
}
function gym8(V) {
  const B = GYM8, [lx, lz] = RP(B.x, B.z), h = new THREE.Group(); h.position.set(lx, BASE - 0.02, lz); h.rotation.y = B.ry; V.add(h);
  const W = B.w, D = B.d, R = W / 2, HW = 3.6, Y0 = 0.2 + HW;   // largeur, longueur, rayon de la voûte, hauteur des murets
  const steel = mm('#a4aebc', { metalness: 0.75, roughness: 0.28 }), dark = mm('#4a5262', { metalness: 0.6, roughness: 0.45 }), plate = mm('#d6dbe4', { metalness: 0.4, roughness: 0.38 });
  const green = glowM('#3aff8a', 1.0), violet = glowM('#b07aff', 1.2), leafM = mm('#2fd07a', { emissive: '#1aa85a', emissiveIntensity: 0.5, roughness: 0.4, side: THREE.DoubleSide });
  const glass = mm('#c8ffe8', { emissive: '#3affb0', emissiveIntensity: 0.16, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false });
  // le socle, les murets d'acier riveté et leur bandeau lumineux
  add(h, new THREE.BoxGeometry(W + 5, 0.4, D + 5), dark, 0, 0, 0);
  add(h, new THREE.BoxGeometry(W, HW, D), plate, 0, 0.2 + HW / 2, 0);
  add(h, new THREE.BoxGeometry(W + 0.3, 0.45, D + 0.3), green, 0, Y0 - 0.2, 0, false);
  for (const s of [-1, 1]) for (let k = 0; k < 7; k++) add(h, new THREE.BoxGeometry(0.25, HW - 0.6, 0.25), steel, s * (W / 2 + 0.12), 0.2 + HW / 2, -D / 2 + 2 + k * (D - 4) / 6, false);
  // la voûte de verre, ses pignons et ses arceaux d'acier
  add(h, new THREE.CylinderGeometry(R, R, D, 44, 1, true, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), glass, 0, Y0, 0, false);
  for (const s of [-1, 1]) add(h, new THREE.CircleGeometry(R, 44, 0, Math.PI), glass, 0, Y0, s * D / 2, false);
  for (let k = 0; k <= 8; k++) add(h, new THREE.TorusGeometry(R + 0.05, 0.22, 6, 44, Math.PI), steel, 0, Y0, -D / 2 + k * D / 8, false);
  for (const a of [Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4]) { const b = add(h, new THREE.BoxGeometry(0.4, 0.4, D + 0.4), steel, Math.cos(a) * (R + 0.05), Y0 + Math.sin(a) * (R + 0.05), 0, false); b.rotation.z = a; }
  // dans la serre : l'arbre d'acier aux feuilles lumineuses, des buissons qui brillent, des fleurs violettes
  { const tr = new THREE.Group(); tr.position.set(0, Y0, -4); h.add(tr);
    add(tr, new THREE.CylinderGeometry(0.8, 1.5, 8.5, 10), steel, 0, 4.25, 0, false);
    const crowns = [];
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, br = new THREE.CatmullRomCurve3([V3(0, 6.5, 0), V3(Math.cos(a) * 2.2, 8, Math.sin(a) * 2.2), V3(Math.cos(a) * 4.2, 8.8, Math.sin(a) * 4.2)]);
      add(tr, new THREE.TubeGeometry(br, 10, 0.32, 6), steel, 0, 0, 0, false);
      crowns.push(add(tr, new THREE.SphereGeometry(1.9, 14, 10), mm('#5affa8', { emissive: '#2fd07a', emissiveIntensity: 0.9, roughness: 0.5 }), Math.cos(a) * 4.2, 9.4, Math.sin(a) * 4.2, false)); }
    crowns.push(add(tr, new THREE.SphereGeometry(2.4, 14, 10), mm('#7affc0', { emissive: '#3aff8a', emissiveIntensity: 1, roughness: 0.5 }), 0, 9.9, 0, false));
    const tg = glow(tr, 0, 9, 0, '#7affb0', 22, 0.4);
    PS.fx.push((dt, t) => { crowns.forEach((c, i) => c.scale.setScalar(1 + 0.05 * Math.sin(t * 1.6 + i))); tg.material.opacity = 0.32 + 0.1 * Math.sin(t * 1.3); }); }
  for (const s of [-1, 1]) for (let k = 0; k < 5; k++) { const z = -D / 2 + 4 + k * (D - 8) / 4, x = s * (R - 3.2);
    add(h, new THREE.SphereGeometry(1.5 + (k % 2) * 0.5, 12, 9), mm(k % 2 ? '#3ad08a' : '#5ae0a0', { emissive: '#1a9a5a', emissiveIntensity: 0.5 }), x, Y0 + 1, z, false);
    if (k % 2 === 0) add(h, new THREE.SphereGeometry(0.6, 10, 8), violet, x * 0.8, Y0 + 2.4, z + 0.8, false); }
  glow(h, 0, Y0 + 6, 0, '#9affd0', 30, 0.22);
  // les piliers d'angle et leurs lianes d'acier
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * (W / 2 + 1.1), pz = sz * (D / 2 + 1.1), H = Y0 + 5.5;
    add(h, new THREE.CylinderGeometry(0.55, 0.7, H, 12), steel, px, H / 2, pz); add(h, new THREE.SphereGeometry(0.75, 12, 10), green, px, H + 0.4, pz, false);
    const pts = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * TAU * 3 + sx; pts.push(V3(px + Math.cos(a) * 0.85, 0.3 + t * (H - 0.6), pz + Math.sin(a) * 0.85)); }
    add(h, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 80, 0.16, 6), mm('#7a8696', { metalness: 0.85, roughness: 0.25 }), 0, 0, 0, false);
    for (let i = 2; i < 40; i += 4) { const q = pts[i], lf = add(h, new THREE.ConeGeometry(0.28, 0.8, 4), leafM, q.x + (q.x - px) * 0.3, q.y, q.z + (q.z - pz) * 0.3, false); lf.rotation.set(Math.PI / 2, 0, Math.atan2(q.z - pz, q.x - px)); lf.scale.z = 0.3; }
  }
  // l'entrée (côté +z local, face au pas de tir) : un portique d'acier, des portes de verre qui coulissent
  const fz = D / 2;
  for (const s of [-1, 1]) add(h, new THREE.BoxGeometry(0.8, 7.2, 0.8), steel, s * 3.2, 3.6, fz + 0.4);
  add(h, new THREE.BoxGeometry(7.6, 0.8, 0.9), steel, 0, 7.4, fz + 0.4); add(h, new THREE.BoxGeometry(6.2, 0.2, 0.2), green, 0, 6.95, fz + 0.86, false);
  const doorM = mm('#2a4a3a', { emissive: '#7affc0', emissiveIntensity: 0.3, roughness: 0.1, transparent: true, opacity: 0.85 });
  const leaves = [-1, 1].map(s => add(h, new THREE.BoxGeometry(2.7, 6.6, 0.14), doorM, s * 1.4, 3.5, fz + 0.95, false));
  // l'enseigne et les engrenages qui tournent sur le pignon de verre
  const sg = fancySign(['ARÈNE DE LUMIBRISE', 'Champion : Krostoss · Plante / Acier'], 'labo', 13); sg.position.set(0, 10.6, fz + 0.45); h.add(sg);
  const gears = [[-2.1, 15.3, 1.5, 12, 1], [1.95, 15.3, 1.5, 12, -1], [5.6, 14.2, 1.0, 9, 1.5], [-5.7, 14.2, 1.0, 9, -1.5]].map(([x, y, r, n, sp]) => { const q = gearMesh(h, r, n, steel, green); q.position.set(x, y, fz + 0.3); return { q, sp }; });
  // deux fleurs d'acier géantes de part et d'autre de l'entrée
  const flowers = [];
  for (const s of [-1, 1]) {
    const fl = new THREE.Group(); fl.position.set(s * 8, 0.2, fz + 5); h.add(fl);
    add(fl, new THREE.CylinderGeometry(1.4, 1.7, 0.9, 16), dark, 0, 0.45, 0);
    add(fl, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(0, 0.6, 0), V3(s * 0.5, 3, 0.2), V3(0, 5.5, 0)]), 12, 0.22, 8), steel, 0, 0, 0);
    for (const k of [-1, 1]) { const lf = add(fl, new THREE.SphereGeometry(0.9, 10, 6), steel, k * 0.8, 2.4 + k * 0.4, 0); lf.scale.set(1.1, 0.18, 0.5); lf.rotation.z = k * 0.5; }
    const head = new THREE.Group(); head.position.set(0, 5.6, 0); head.rotation.x = 0.5; fl.add(head);
    for (let k = 0; k < 8; k++) { const a = k / 8 * TAU, pe = add(head, new THREE.SphereGeometry(0.85, 10, 6), steel, Math.cos(a) * 1.1, 0, Math.sin(a) * 1.1); pe.scale.set(1.2, 0.16, 0.55); pe.rotation.y = -a; }
    add(head, new THREE.SphereGeometry(0.55, 14, 10), violet, 0, 0.15, 0, false); const fg = glow(head, 0, 0.3, 0, '#c89aff', 4, 0.7);
    flowers.push({ head, fg, s });
    const wx = lx + Math.cos(B.ry) * fl.position.x + Math.sin(B.ry) * fl.position.z, wz = lz - Math.sin(B.ry) * fl.position.x + Math.cos(B.ry) * fl.position.z;
    A.REGION.colliders.push({ x: A.RX + wx, z: A.RZ + wz, r: 1.8 });
  }
  // les colonnes du portique (repères monde) et les obstacles du bâtiment
  for (const s of [-1, 1]) { const X = s * 3.2, Z = fz + 0.4; A.REGION.colliders.push({ x: A.RX + lx + Math.cos(B.ry) * X + Math.sin(B.ry) * Z, z: A.RZ + lz - Math.sin(B.ry) * X + Math.cos(B.ry) * Z, r: 0.55 }); }
  A.solid(lx, lz, D, W); PS.res.push([lx, lz, Math.hypot(W, D) / 2 + 3]);
  A.addDoor(lx, lz, B.ry, D / 2, 'arene8', { none: true, labelY: 8.6 });
  // l'allée lumineuse depuis le pas de tir
  for (let x = PAD_R + 6; x < B.x - D / 2 - 2; x += 4) for (const s of [-1, 1]) { const [a, b] = RP(x, s * 3.6); add(V, new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), glowM(x % 8 < 4 ? '#3aff8a' : '#b07aff', 1.4), a, planetH(a, b) + 0.06, b, false); }
  // l'animation : engrenages, fleurs, portes
  const dx = A.RX + lx + Math.sin(B.ry) * (D / 2), dz = A.RZ + lz + Math.cos(B.ry) * (D / 2); let k = 0;
  PS.fx.push((dt, t) => {
    for (const g of gears) g.q.rotation.z = t * 0.45 * g.sp;
    for (const f of flowers) { f.head.rotation.y = t * 0.3 * f.s; f.fg.material.opacity = 0.55 + 0.2 * Math.sin(t * 2 + f.s); }
    const p = PS.p, near = p && (p.tpos.x - dx) ** 2 + (p.tpos.z - dz) ** 2 < 64 ? 1 : 0; k += (near - k) * Math.min(1, dt * 6);
    leaves.forEach((l, i) => { l.position.x = (i ? 1 : -1) * (1.4 + k * 2.4); });
  });
}
/* les lucioles violettes qui dansent au-dessus des hautes herbes */
function violetDeco(V) {
  const R = rng(31), flies = [];
  for (const [x, z, r] of VIOLET) for (let i = 0; i < 5; i++) { const [a, b] = RP(x, z), s = glow(V, a, 0, b, i % 2 ? '#d8a0ff' : '#ff9ae8', 0.7, 0.8); flies.push({ s, a, b, r: r * 0.8, ph: R() * TAU, sp: 0.2 + R() * 0.3, y: 1.2 + R() * 2.5 }); }
  PS.fx.push((dt, t) => { for (const f of flies) { const an = f.ph + t * f.sp; f.s.position.set(f.a + Math.cos(an) * f.r * (0.5 + 0.5 * Math.sin(an * 1.7)), BASE + f.y + Math.sin(t * 1.4 + f.ph) * 0.6, f.b + Math.sin(an) * f.r * (0.5 + 0.5 * Math.cos(an * 1.3))); f.s.material.opacity = 0.45 + 0.4 * Math.sin(t * 2.6 + f.ph); } });
}
/** les hautes herbes violettes : des Pokémon venus des étoiles, qu'on ne voit nulle part sur Terre */
export function planetePatches() {
  const mon = A.mon, J = { time: 'jour' }, N = { time: 'nuit' };
  const sp = [
    mon(173, 's', 'c', 1.2), mon(35, 's', 'c', 1), mon(374, 's', 'c', 1), mon(436, 's', 'c', 1), mon(337, 's', 'c', 0.9, N), mon(338, 's', 'c', 0.9, J), mon(120, 's', 'c', 0.8), mon(420, 's', 'c', 1), mon(343, 's', 'c', 0.8),
    mon(121, 's', 'u', 0.5), mon(36, 's', 'u', 0.3), mon(375, 's', 'u', 0.4), mon(437, 's', 'u', 0.35), mon(421, 's', 'u', 0.5), mon(344, 's', 'u', 0.3), mon(345, 's', 'u', 0.4), mon(280, 's', 'u', 0.5), mon(281, 's', 'u', 0.3), mon(137, 's', 'u', 0.4), mon(433, 's', 'u', 0.5), mon(358, 's', 'u', 0.4),
    mon(282, 's', 'r', 0.12), mon(376, 's', 'r', 0.06), mon(233, 's', 'r', 0.1), mon(470, 's', 'r', 0.12), mon(700, 's', 'r', 0.1), mon(346, 's', 'r', 0.12), mon(495, 's', 'r', 0.1), mon(387, 's', 'r', 0.1), mon(906, 's', 'r', 0.1), mon(981, 's', 'r', 0.12),
    mon(385, 's', 'r', 0.02, N), mon(251, 's', 'r', 0.02, J), mon(492, 's', 'r', 0.025, J), mon(488, 's', 'r', 0.015, N), mon(386, 's', 'r', 0.01),   // les légendes des étoiles : Jirachi, Celebi, Shaymin, Cresselia, Deoxys
  ];
  const ok = (x, z) => A.REGION.walkable(x, z) && gymD(x - A.RX, z - A.RZ) > 1;
  VIOLET.forEach(([x, z, r], i) => { const [lx, lz] = RP(x, z); A.REGION.patches.push({ lx, lz, x: A.RX + lx, z: A.RZ + lz, r, lv: i % 5 === 4 ? [57, 61] : [55, 60], spawns: sp, count: r >= 10 ? 4 : 3, ok, violet: true }); });
}
/* l'esplanade : un grand parvis pavé, la rosace de la place, des lampadaires, des bancs, des jardinières */
function esplanade(V) {
  const E = ESPL, w = E.x1 - E.x0, d = E.z1 - E.z0, [cx, cz] = RP((E.x0 + E.x1) / 2, (E.z0 + E.z1) / 2);
  const t = tileTex().clone(); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 8, d / 8); t.anisotropy = 8; t.needsUpdate = true;
  const pv = add(V, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mm('#ffffff', { map: t, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), cx, BASE + 0.03, cz, false);
  // la rosace de la place, autour de la fontaine
  const [px, pz] = RP(PLAZA.x, PLAZA.z);
  add(V, new THREE.CircleGeometry(PLAZA.r, 64).rotateX(-Math.PI / 2), mm('#ffffff', { map: rosaceTex(), roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), px, BASE + 0.06, pz, false);
  add(V, new THREE.TorusGeometry(PLAZA.r, 0.22, 6, 72).rotateX(Math.PI / 2), glowM('#7affd8', 0.9), px, BASE + 0.08, pz, false);
  // des chemins de plots lumineux de la place jusqu'au Centre Pokémon et à la boutique
  for (const [za, zb, col] of [[PLAZA.z - PLAZA.r - 1, PC8.z + PC8.d / 2 + 2, '#ff8ad8'], [PLAZA.z + PLAZA.r + 1, SHOP8.z - SHOP8.d / 2 - 2, '#7affd8']])
    for (let z = za; Math.abs(z - zb) > 1; z += Math.sign(zb - za) * 2.4) for (const s of [-1, 1]) { const [lx, lz] = RP(PLAZA.x + s * 3.2, z); add(V, new THREE.CylinderGeometry(0.22, 0.22, 0.12, 10), glowM(col, 1.4), lx, BASE + 0.08, lz, false); }
  // lampadaires « gouttes de lumière » autour de la place et le long du parvis
  const lampAt = [];
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.31; lampAt.push([PLAZA.x + Math.cos(a) * (PLAZA.r + 2.2), PLAZA.z + Math.sin(a) * (PLAZA.r + 2.2)]); }
  for (const z of [-30, -14, 22, 38]) for (const x of [-58, -22]) lampAt.push([x, z]);
  const poleM = mm('#e8e2f4', { metalness: 0.4, roughness: 0.3 });
  lampAt.forEach(([x, z], i) => { if (Math.abs(z) < 6 && x > -30) return; const [lx, lz] = RP(x, z), y = groundAt(x, z), col = ['#7affd8', '#ff8ad8', '#ffe2a0'][i % 3];
    const lp = new THREE.Group(); lp.position.set(lx, y, lz); V.add(lp);
    add(lp, new THREE.CylinderGeometry(0.12, 0.2, 5.2, 8), poleM, 0, 2.6, 0); add(lp, new THREE.TorusGeometry(0.55, 0.07, 6, 20), poleM, 0, 5.4, 0).rotation.x = Math.PI / 2;
    const bulb = add(lp, new THREE.SphereGeometry(0.42, 16, 12), glowM(col, 1.8), 0, 5.4, 0, false); bulb.scale.y = 1.25; glow(lp, 0, 5.4, 0, col, 4.2, 0.5);
    A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r: 0.5 }); });
  // des bancs autour de la fontaine
  for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + Math.PI / 4, [lx, lz] = RP(PLAZA.x + Math.cos(a) * 11, PLAZA.z + Math.sin(a) * 11), b = benchModel(0.62); b.position.set(lx, BASE, lz); b.rotation.y = -a - Math.PI / 2; V.add(b);   // banc 3D (vie.js)
    A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r: 1.2 }); }
  // des jardinières fleuries aux quatre coins de la place
  const potM = mm('#f4f0fa', { roughness: 0.4 }), soilM = mm('#3a6a5a'), R = rng(21);
  for (const [x, z] of [[-56, -22], [-25, -22], [-56, 30], [-25, 30]]) { const [lx, lz] = RP(x, z), p = new THREE.Group(); p.position.set(lx, BASE, lz); V.add(p);
    add(p, new THREE.CylinderGeometry(2.4, 2.1, 1, 24), potM, 0, 0.5, 0); add(p, new THREE.CylinderGeometry(2.2, 2.2, 0.1, 24), soilM, 0, 1.0, 0);
    add(p, new THREE.TorusGeometry(2.4, 0.1, 6, 32).rotateX(Math.PI / 2), glowM('#7affd8', 0.8), 0, 1.02, 0, false);
    for (let k = 0; k < 18; k++) { const a = R() * TAU, r = R() * 1.9, col = ['#ff8ad8', '#ffd36a', '#7affd8', '#c89aff', '#ffffff'][k % 5]; add(p, new THREE.IcosahedronGeometry(0.22 + R() * 0.12, 0), glowM(col, 0.5), Math.cos(a) * r, 1.25 + R() * 0.3, Math.sin(a) * r, false); }
    // un petit arbre-sucette au milieu
    add(p, new THREE.CylinderGeometry(0.16, 0.22, 3.4, 8), mm('#5a3a8a'), 0, 2.7, 0); const cap = add(p, new THREE.SphereGeometry(1.3, 16, 12), glowM(['#ff8ad8', '#7affd8', '#ffb86a', '#c89aff'][(x + z) & 3], 0.35), 0, 4.7, 0); cap.scale.y = 0.8;
    A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r: 2.6 }); PS.res.push([lx, lz, 3]); }
}
/* la fontaine de cristal, au centre de la place */
function fountain(V) {
  const [lx, lz] = RP(PLAZA.x, PLAZA.z), f = new THREE.Group(); f.position.set(lx, BASE, lz); V.add(f);
  const stoneM = mm('#f2eefa', { roughness: 0.35 }), rimM = glowM('#7affd8', 0.9);
  add(f, new THREE.CylinderGeometry(6, 6.4, 1, 48), stoneM, 0, 0.5, 0); add(f, new THREE.TorusGeometry(6, 0.32, 8, 64).rotateX(Math.PI / 2), rimM, 0, 1.02, 0);
  const water = add(f, new THREE.CircleGeometry(5.7, 48).rotateX(-Math.PI / 2), mm('#6ae8ff', { emissive: '#2ab8e8', emissiveIntensity: 0.7, roughness: 0.05, transparent: true, opacity: 0.85 }), 0, 0.92, 0, false);
  add(f, new THREE.CylinderGeometry(1.1, 1.6, 2.4, 16), stoneM, 0, 1.6, 0); add(f, new THREE.TorusGeometry(1.15, 0.12, 6, 24).rotateX(Math.PI / 2), rimM, 0, 2.8, 0);
  const crM = mm('#9affe6', { emissive: '#3affc8', emissiveIntensity: 1.2, roughness: 0.1, transparent: true, opacity: 0.9 });
  const big = add(f, new THREE.OctahedronGeometry(1.5, 0), crM, 0, 5.4, 0); big.scale.set(1, 2.3, 1);
  const smalls = [0, 1, 2].map(i => { const s = add(f, new THREE.OctahedronGeometry(0.5, 0), glowM(['#ff8ad8', '#b07aff', '#ffd36a'][i], 1.4), 0, 0, 0); s.scale.y = 1.8; return s; });
  glow(f, 0, 5.4, 0, '#7affd8', 12, 0.45);
  // l'anneau holographique qui tourne au-dessus
  const ht = holoTex('✦ LUMIBRISE ✦ VILLE DES ÉTOILES ', '#9affe6'); ht.wrapS = THREE.RepeatWrapping;
  const holo = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 1.1, 64, 1, true), new THREE.MeshBasicMaterial({ map: ht, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  holo.position.y = 9.6; holo.userData.noToon = true; f.add(holo);
  // les jets d'eau : des gouttes de lumière qui retombent dans le bassin
  const drops = []; for (let i = 0; i < 16; i++) { const s = glow(f, 0, 0, 0, i % 2 ? '#c8fff8' : '#9ae8ff', 0.7, 0.9); drops.push({ s, a: i / 16 * TAU, ph: i / 16 }); }
  PS.fx.push((dt, t) => {
    big.rotation.y = t * 0.6; big.position.y = 5.4 + Math.sin(t * 1.3) * 0.25; holo.rotation.y = -t * 0.35;
    smalls.forEach((s, i) => { const a = t * 0.9 + i * TAU / 3; s.position.set(Math.cos(a) * 2.6, 5.2 + Math.sin(t * 2 + i) * 0.5, Math.sin(a) * 2.6); s.rotation.y = t * 2; });
    for (const d of drops) { const k = (t * 0.55 + d.ph) % 1, r = 1.2 + k * 4.2; d.s.position.set(Math.cos(d.a) * r, 2.9 + Math.sin(k * Math.PI) * 3.2 - k * 1.8, Math.sin(d.a) * r); d.s.material.opacity = 0.9 * (1 - k * 0.6); }
    water.material.emissiveIntensity = 0.6 + Math.sin(t * 2.2) * 0.15;
  });
  A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r: 6.7 });
}
/* un grand bâtiment public futuriste (Centre Pokémon, boutique) : corps arrondi, dôme de verre, Poké Ball géante qui tourne, portes coulissantes */
function hub(V, B, room, signLines, signStyle, colA, glassCol, ballCol) {
  const [lx, lz] = RP(B.x, B.z), y0 = groundAt(B.x, B.z), h = new THREE.Group(); h.position.set(lx, y0 - 0.02, lz); h.rotation.y = B.ry; V.add(h);
  const W = B.w, D = B.d, H = 10.5, rE = D / 2, core = W - D;
  const white = mm('#f7f3fc', { roughness: 0.35 }), acc = mm(colA, { emissive: colA, emissiveIntensity: 0.3, roughness: 0.35 }), dark = mm('#b8aed6', { roughness: 0.6 });
  const glass = mm(glassCol, { emissive: glassCol, emissiveIntensity: 0.55, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.85 });
  const stadium = (rr2, hh, mat, y) => { add(h, new THREE.BoxGeometry(core, hh, 2 * rr2), mat, 0, y, 0); for (const s of [-1, 1]) add(h, new THREE.CylinderGeometry(rr2, rr2, hh, 32, 1, false, s < 0 ? Math.PI : 0, Math.PI), mat, s * core / 2, y, 0); };
  stadium(rE + 0.35, 0.5, dark, 0.25); stadium(rE, H, white, H / 2); stadium(rE + 0.18, 1.1, acc, H - 0.55); stadium(rE + 0.12, 0.35, acc, 0.9);
  // la façade vitrée (l'intérieur éclairé) et la porte
  add(h, new THREE.BoxGeometry(core - 0.6, 4.6, 0.2), glass, 0, 3.1, rE + 0.02, false);
  for (const s of [-1, 1]) add(h, new THREE.BoxGeometry(0.5, 4.9, 0.6), acc, s * 1.95, 2.45, rE + 0.1);
  add(h, new THREE.BoxGeometry(4.4, 0.5, 0.6), acc, 0, 4.9, rE + 0.1);
  const doorM = mm('#3a4a7a', { emissive: '#7ad8ff', emissiveIntensity: 0.25, roughness: 0.1, transparent: true, opacity: 0.88 });
  const leaves = [-1, 1].map(s => add(h, new THREE.BoxGeometry(1.7, 4.4, 0.14), doorM, s * 0.85, 2.3, rE + 0.18, false));
  // les hublots ronds tout autour, à l'étage
  const port = (x, z, nx, nz) => { const w = add(h, new THREE.CircleGeometry(0.7, 20), glass, x + nx * 0.03, 7.2, z + nz * 0.03, false); w.rotation.y = Math.atan2(nx, nz); };
  for (const s of [-1, 1]) for (const th of [0.3, 0.5, 0.7, 0.88]) { const a = th * Math.PI; port(s * (core / 2 + rE * Math.sin(a)), rE * Math.cos(a), s * Math.sin(a), Math.cos(a)); }
  for (let k = 0; k < 3; k++) port((k - 1) * core / 3, -rE, 0, -1);
  // le dôme de verre et la Poké Ball géante
  const dome = add(h, new THREE.SphereGeometry(Math.min(4.6, rE - 0.6), 32, 16, 0, TAU, 0, Math.PI / 2), glass, 0, H, 0, false); dome.scale.y = 0.7;
  const ball = new THREE.Group(); ball.position.set(0, H + 3.2 + 2.3, 0); h.add(ball);
  add(ball, new THREE.SphereGeometry(2.2, 32, 16, 0, TAU, 0, Math.PI / 2), mm(ballCol, { roughness: 0.25 })); add(ball, new THREE.SphereGeometry(2.2, 32, 16, 0, TAU, Math.PI / 2, Math.PI / 2), mm('#ffffff', { roughness: 0.25 }));
  add(ball, new THREE.CylinderGeometry(2.23, 2.23, 0.36, 32), mm('#222228')); add(ball, new THREE.CylinderGeometry(0.62, 0.62, 0.3, 24).rotateX(Math.PI / 2), glowM('#ffffff', 0.9), 0, 0, 2.15);
  const halo = glow(h, 0, H + 5.5, 0, ballCol, 9, 0.35);
  // l'enseigne et deux colonnes lumineuses de part et d'autre de la porte
  const sg = fancySign(signLines, signStyle, B.signW); sg.position.set(0, 7.7, rE + 0.32); h.add(sg);
  const cR = Math.cos(B.ry), sR = Math.sin(B.ry);
  for (const s of [-1, 1]) { const X = s * 3.4, Z = rE + 1.3; add(h, new THREE.CylinderGeometry(0.28, 0.28, 3.4, 12), glowM(colA, 1.3), X, 1.7, Z); A.REGION.colliders.push({ x: A.RX + lx + cR * X + sR * Z, z: A.RZ + lz - sR * X + cR * Z, r: 0.5 }); }
  // obstacles, porte (on entre en marchant dedans) et l'animation
  A.solid(lx, lz, Math.abs(Math.sin(B.ry)) > 0.5 ? D : W, Math.abs(Math.sin(B.ry)) > 0.5 ? W : D); PS.res.push([lx, lz, W / 2 + 3]);
  A.addDoor(lx, lz, B.ry, rE, room, { none: true, labelY: 5.6 });
  const sx = Math.sin(B.ry), sz = Math.cos(B.ry), dx = A.RX + lx + sx * rE, dz = A.RZ + lz + sz * rE; let k = 0;
  PS.fx.push((dt, t) => { ball.rotation.y = t * 0.8; halo.material.opacity = 0.28 + Math.sin(t * 2) * 0.08;
    const p = PS.p, near = p && (p.tpos.x - dx) ** 2 + (p.tpos.z - dz) ** 2 < 49 ? 1 : 0; k += (near - k) * Math.min(1, dt * 6);
    leaves.forEach((l, i) => { l.position.x = (i ? 1 : -1) * (0.85 + k * 1.6); }); });
}
/* un gratte-ciel : « cyl » (tour ronde à anneaux), « needle » (tige + soucoupe), « step » (gradins) */
function tower(V, x, z, kind, H, r, col) {
  const [lx, lz] = RP(x, z), y0 = planetH(lx, lz), t = new THREE.Group(); t.position.set(lx, y0 - 0.2, lz); t.rotation.y = Math.atan2(-x, -z); V.add(t);
  const acc = glowM(col, 0.9), white = mm('#f4f0fa', { roughness: 0.3 }), glassT = mm('#bfe8ff', { emissive: col, emissiveIntensity: 0.35, roughness: 0.05, transparent: true, opacity: 0.75 });
  add(t, new THREE.CylinderGeometry(r + 2.2, r + 2.6, 4, 24), white, 0, -1, 0);   // le socle (rattrape les bosses du terrain)
  add(t, new THREE.TorusGeometry(r + 2.3, 0.18, 6, 40).rotateX(Math.PI / 2), acc, 0, 1.05, 0, false);
  let top = H;
  if (kind === 'cyl') {
    add(t, new THREE.CylinderGeometry(r, r * 1.08, H, 32, 1, true), facadeMat(Math.max(2, Math.round(r * 0.6)), H / 40), 0, H / 2, 0);
    for (let y = 12; y < H - 4; y += 12) add(t, new THREE.TorusGeometry(r * 1.06 + 0.3, 0.32, 6, 40).rotateX(Math.PI / 2), acc, 0, y, 0, false);
    add(t, new THREE.CylinderGeometry(r * 0.85, r, 2.4, 32), white, 0, H + 1.2, 0); add(t, new THREE.SphereGeometry(r * 0.8, 24, 12, 0, TAU, 0, Math.PI / 2), glassT, 0, H + 2.4, 0, false); top = H + 2.4 + r * 0.8;
  } else if (kind === 'needle') {
    add(t, new THREE.CylinderGeometry(r * 0.42, r * 0.6, H, 20), facadeMat(2, H / 30, 0.6), 0, H / 2, 0);
    for (const s of [0, 1, 2]) { const a = s / 3 * TAU; add(t, new THREE.BoxGeometry(0.5, H * 0.55, 0.5), acc, Math.cos(a) * r * 0.75, H * 0.3, Math.sin(a) * r * 0.75).rotation.set(Math.sin(a) * 0.12, 0, -Math.cos(a) * 0.12); }
    const sau = add(t, new THREE.SphereGeometry(r * 1.6, 40, 16), facadeMat(Math.round(r * 1.2), 0.25, 0.8), 0, H + 1.2, 0); sau.scale.y = 0.3;
    add(t, new THREE.TorusGeometry(r * 1.6, 0.35, 8, 48).rotateX(Math.PI / 2), acc, 0, H + 1.2, 0, false);
    add(t, new THREE.SphereGeometry(r * 0.75, 24, 12, 0, TAU, 0, Math.PI / 2), glassT, 0, H + 1.9, 0, false); top = H + 1.9 + r * 0.75;
  } else {
    let y = 0, w = 2 * r; for (const [f, s] of [[0.5, 1], [0.3, 0.78], [0.2, 0.56]]) { const hh = H * f, ww = w * s;
      add(t, new THREE.BoxGeometry(ww, hh, ww), facadeMat(Math.max(1, Math.round(ww / 14)), hh / 40), 0, y + hh / 2, 0);
      for (const cx of [-1, 1]) for (const cz of [-1, 1]) add(t, new THREE.BoxGeometry(0.4, hh, 0.4), acc, cx * ww / 2, y + hh / 2, cz * ww / 2, false);
      add(t, new THREE.BoxGeometry(ww + 0.6, 0.5, ww + 0.6), white, 0, y + hh, 0); y += hh; }
    top = H;
  }
  // l'antenne et son feu clignotant
  add(t, new THREE.CylinderGeometry(0.08, 0.2, 9, 6), white, 0, top + 4.5, 0);
  const bl = glow(t, 0, top + 9.2, 0, '#ff5a7a', 5, 0.9), ph = x * 0.13; PS.fx.push((dt, tt) => { bl.material.opacity = (Math.sin(tt * 2.4 + ph) > 0.6) ? 0.95 : 0.1; });
  A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r: r + 2.6 }); PS.res.push([lx, lz, r + 4]);
}
/* une maison-dôme : socle, dôme blanc, bandeau de couleur, porte ronde et hublots */
function domeHouse(V, x, z, col, ry) {
  const [lx, lz] = RP(x, z), h = new THREE.Group(); h.position.set(lx, planetH(lx, lz) - 0.15, lz); h.rotation.y = ry; V.add(h);
  const white = mm('#f6f2fb', { roughness: 0.35 }), acc = glowM(col, 0.5), glassD = mm('#bfefff', { emissive: '#ffe2a0', emissiveIntensity: 0.7, roughness: 0.1 });
  add(h, new THREE.CylinderGeometry(5.6, 5.9, 1.6, 32), white, 0, 0.6, 0);
  const d = add(h, new THREE.SphereGeometry(5.3, 32, 16, 0, TAU, 0, Math.PI / 2), white, 0, 1.4, 0); d.scale.y = 0.82;
  add(h, new THREE.TorusGeometry(5.35, 0.22, 8, 48).rotateX(Math.PI / 2), acc, 0, 1.45, 0, false);
  add(h, new THREE.TorusGeometry(2.4, 0.3, 8, 32).rotateX(Math.PI / 2), acc, 0, 1.4 + 5.3 * 0.82 * 0.82, 0, false);
  // la porte (face à la place) et ses hublots
  add(h, new THREE.BoxGeometry(2.2, 3, 1.2), acc, 0, 1.5, 5.0); add(h, new THREE.BoxGeometry(1.6, 2.5, 0.2), mm('#2b3152', { emissive: col, emissiveIntensity: 0.25 }), 0, 1.4, 5.62, false);
  for (const a of [-0.9, 0.9, 2.2, -2.2]) { const w = add(h, new THREE.CircleGeometry(0.65, 20), glassD, Math.sin(a) * 4.9, 3.0, Math.cos(a) * 4.9, false); w.rotation.y = a; }
  add(h, new THREE.CylinderGeometry(0.06, 0.1, 2.6, 6), white, 0, 1.4 + 4.35 + 1.3, 0); glow(h, 0, 1.4 + 4.35 + 2.7, 0, col, 1.8, 0.9);
  A.REGION.colliders.push({ x: A.RX + lx, z: A.RZ + lz, r: 6 }); PS.res.push([lx, lz, 7.5]);
}
/* le monorail : un anneau suspendu à 19 m, et sa rame qui tourne autour de la ville */
function monorail(V) {
  const [cx, cz] = [PL.x, PL.z], R = RAIL.r, Y = BASE + RAIL.y;
  const beamM = mm('#eeeaf8', { roughness: 0.3, metalness: 0.3 }), stripM = glowM('#7affd8', 1.3);
  add(V, new THREE.TorusGeometry(R, 0.9, 6, 280).rotateX(Math.PI / 2), beamM, cx, Y, cz, false).scale.set(1, 0.55, 1);
  add(V, new THREE.TorusGeometry(R, 0.14, 4, 280).rotateX(Math.PI / 2), stripM, cx, Y - 0.6, cz, false);
  for (let i = 0; i < 40; i++) { const a = i / 40 * TAU, x = cx + Math.cos(a) * R, z = cz + Math.sin(a) * R;
    if (cityIn(x, z, 6) || reserved(x, z, 2) || (x > cx - 30 && Math.abs(z - cz) < 10)) continue;
    const p = new THREE.Group(), y0 = planetH(x, z); p.position.set(x, y0 - 0.3, z); p.rotation.y = -a; V.add(p);
    add(p, new THREE.CylinderGeometry(0.6, 0.85, Y - y0, 12), beamM, 0, (Y - y0) / 2, 0); add(p, new THREE.BoxGeometry(1.2, 0.7, 3.4), beamM, 0, Y - y0 - 0.6, 0);
    add(p, new THREE.TorusGeometry(0.9, 0.08, 4, 16).rotateX(Math.PI / 2), stripM, 0, 2.5, 0, false);
    A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 1.1 }); PS.res.push([x, z, 2]); }
  // la rame : quatre voitures blanches à bandeau lumineux
  const carM = mm('#ffffff', { roughness: 0.25 }), winM = mm('#2b3152', { emissive: '#9ef4ff', emissiveIntensity: 0.9, roughness: 0.1 }), cars = [];
  for (let i = 0; i < 4; i++) { const c = new THREE.Group(); V.add(c); cars.push(c);
    const body = add(c, new THREE.CapsuleGeometry(1.35, 6.2, 6, 16).rotateZ(Math.PI / 2), carM, 0, 0, 0); body.scale.z = 0.95;
    add(c, new THREE.BoxGeometry(6.8, 0.75, 2.62), winM, 0, 0.35, 0, false); add(c, new THREE.BoxGeometry(8.4, 0.22, 2.4), glowM(['#ff8ad8', '#7affd8', '#b07aff', '#ffd36a'][i], 1.2), 0, -0.7, 0, false); }
  let ang = 0.4; const SP = 16 / R;
  PS.fx.push((dt) => { ang += dt * SP; cars.forEach((c, i) => { const a = ang - i * 9.2 / R; c.position.set(cx + Math.cos(a) * R, Y + 2.05, cz + Math.sin(a) * R); c.rotation.y = -a - Math.PI / 2; }); });
}
/* des voitures volantes qui tournent entre les tours */
function hoverCars(V) {
  const R = rng(31), cars = [];
  for (let i = 0; i < 9; i++) { const c = new THREE.Group(); V.add(c); const col = ['#ff8ad8', '#7affd8', '#ffd36a', '#b07aff', '#ffb86a'][i % 5];
    const b = add(c, new THREE.SphereGeometry(1.3, 20, 12), mm(col, { roughness: 0.25, metalness: 0.2 }), 0, 0, 0); b.scale.set(2, 0.6, 1.1);
    const cab = add(c, new THREE.SphereGeometry(0.9, 16, 10, 0, TAU, 0, Math.PI / 2), mm('#bfefff', { emissive: '#7ad8ff', emissiveIntensity: 0.5, transparent: true, opacity: 0.8 }), 0.3, 0.3, 0, false); cab.scale.set(1.3, 0.8, 0.9);
    glow(c, -2.5, -0.1, 0, col, 2.6, 0.85); glow(c, 0, -0.9, 0, col, 3.2, 0.5);
    cars.push({ c, cx: PL.x - 110 + (R() - 0.5) * 70, cz: PL.z + (R() - 0.5) * 120, r: 40 + R() * 70, y: BASE + 26 + R() * 26, a: R() * TAU, sp: (0.18 + R() * 0.16) * (i % 2 ? 1 : -1) }); }
  PS.fx.push((dt, t) => { for (const o of cars) { o.a += o.sp * dt; o.c.position.set(o.cx + Math.cos(o.a) * o.r, o.y + Math.sin(t * 0.8 + o.a) * 1.5, o.cz + Math.sin(o.a) * o.r); o.c.rotation.y = -o.a + (o.sp > 0 ? -Math.PI / 2 : Math.PI / 2); o.c.rotation.z = Math.sin(t + o.a) * 0.06; } });
}
/* le grand terrain noir du hangar, devenu un jardin de cristaux */
function fieldGarden(V) {
  const [x0, z0] = cityL(-39, -25), [x1, z1] = cityL(-16.5, 6), w = x1 - x0, d = z1 - z0;
  const dt = detailTex.clone(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(w / 9, d / 9); dt.needsUpdate = true;
  add(V, new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), antiTile(mm('#5ad0b0', { map: dt, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })), (x0 + x1) / 2, BASE + 0.05, (z0 + z1) / 2, false);
  const R = rng(44), cols = ['#7affd8', '#b07aff', '#ff8ad8'];
  for (let i = 0; i < 9; i++) { const x = x0 + 4 + R() * (w - 8), z = z0 + 4 + R() * (d - 8), col = cols[i % 3], cg = new THREE.Group(); cg.position.set(x, BASE, z); V.add(cg);
    const mat = mm(col, { emissive: col, emissiveIntensity: 0.6, roughness: 0.15, transparent: true, opacity: 0.88 });
    for (let k = 0; k < 4; k++) { const h = 2 + R() * 5, c = add(cg, new THREE.OctahedronGeometry(1, 0), mat, (R() - 0.5) * 2.4, h * 0.5, (R() - 0.5) * 2.4); c.scale.set(0.5 + R() * 0.5, h, 0.5 + R() * 0.5); c.rotation.set((R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5); } }
}
/* des Pokémon dans la ville (sprites) : ils sautillent, flottent, ou suivent un passant */
const PETS = [];
function life(V) {
  const mk = (dex, sz) => { const sp = new THREE.Sprite(inkSprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 }))); sp.scale.set(sz, sz, 1); sp.renderOrder = 3; V.add(sp); return sp; };
  const L = (x, z) => RP(x, z);
  const list = [
    { dex: 35, at: L(-33, 12) }, { dex: 121, at: L(-40, -2.2), y: 1.1, spin: true }, { dex: 137, at: L(-32, -30) }, { dex: 337, at: L(-50, 16), fly: 3.2 }, { dex: 338, at: L(-28, -6), fly: 3.6 },
    { dex: 436, at: L(-33, 40) }, { dex: 374, at: L(-55, -8), fly: 1.2 }, { dex: 173, follow: 'w81' }, { dex: 25, follow: 'w83' }, { dex: 133, at: L(-20, 74) }, { dex: 39, at: L(-8, -58) },
    { dex: 120, at: L(-44.4, 8.4), y: 1.05 }, { dex: 81, at: L(-100, 40), fly: 4 }, { dex: 82, at: L(-118, -42), fly: 5 }, { dex: 36, at: L(-120, 52) }];
  for (const o of list) { const sz = Math.min(2.4, monSize(o.dex) * 0.9); PETS.push({ ...o, s: mk(o.dex, sz), size: sz, hop: Math.random() * 3, ph: Math.random() * TAU }); }
  PS.fx.push((dt, t) => { for (const o of PETS) {
    let x, z, moving = false;
    if (o.follow) { const n = A.ADV.byId && A.ADV.byId[o.follow]; if (!n) continue; const gp = n.char.group.position; if (!o.pos) o.pos = { x: gp.x - A.RX, z: gp.z - A.RZ };
      const dx = gp.x - A.RX - o.pos.x, dz = gp.z - A.RZ - o.pos.z, d = Math.hypot(dx, dz); if (d > 40) { o.pos.x += dx; o.pos.z += dz; } else if (d > 2.2) { const st = Math.min(d - 2.2, 7 * dt); o.pos.x += dx / d * st; o.pos.z += dz / d * st; moving = true; }
      x = o.pos.x; z = o.pos.z; }
    else { [x, z] = o.at; o.hop -= dt; if (o.hop < 0) o.hop = 2 + Math.random() * 4; }
    const base = planetH(x, z) + (o.y || 0), jump = o.fly ? o.fly + Math.sin(t * 1.6 + o.ph) * 0.5 : moving ? Math.abs(Math.sin(t * 9)) * 0.3 : o.hop < 0.5 ? Math.sin(o.hop / 0.5 * Math.PI) * 0.6 : 0;
    o.s.position.set(x, base + o.size * 0.5 + jump, z); } });
}
function decor(g) {
  const R = rng(77), free = (x, z) => { const r = rr(x, z); return r > PAD_R + 8 && r < LAND_R - 12 && !inTown(x, z, 6) && !reserved(x, z, 3) && Math.abs(rr(x, z) - RAIL.r) > 4; };
  // des flèches de cristal lumineux (cyan, violet, rose)
  const cols = ['#7affd8', '#b07aff', '#ff8ad8'];
  for (let i = 0; i < 44; i++) {
    const a = R() * TAU, r = LAND_R - 8 - R() * 30, x = PL.x + Math.cos(a) * r, z = PL.z + Math.sin(a) * r; if (inTown(x, z, 8) || reserved(x, z, 4)) continue; const cg = new THREE.Group(); cg.position.set(x, planetH(x, z) - 0.3, z); g.add(cg);
    const col = cols[i % 3], mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 });
    const n = 3 + Math.floor(R() * 4);
    for (let k = 0; k < n; k++) { const h = 3 + R() * 9, c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), mat); c.scale.set(0.7 + R() * 0.8, h, 0.7 + R() * 0.8); c.position.set((R() - 0.5) * 3, h * 0.55, (R() - 0.5) * 3); c.rotation.set((R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5); c.castShadow = true; cg.add(c); }
    const gl = glow(cg, 0, 3, 0, col, 9, 0.35); const ph = R() * 6; PS.fx.push((dt, t) => { gl.material.opacity = 0.25 + 0.15 * Math.sin(t * 1.4 + ph); });
    A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 2.6 });
  }
  // des arbres-sucettes : tronc torsadé, couronne lumineuse
  for (let i = 0, tries = 0; i < 60 && tries < 800; tries++) {
    const x = PL.x + (R() - 0.5) * 2 * LAND_R, z = PL.z + (R() - 0.5) * 2 * LAND_R; if (!free(x, z)) continue; i++;
    const tg = new THREE.Group(); tg.position.set(x, planetH(x, z) - 0.2, z); g.add(tg);
    const h = 5 + R() * 5, bend = (R() - 0.5) * 2.4, curve = new THREE.CatmullRomCurve3([V3(0, 0, 0), V3(bend * 0.3, h * 0.4, 0), V3(bend, h * 0.8, bend * 0.4), V3(bend * 0.8, h, bend * 0.6)]);
    const tr = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.32, 7), new THREE.MeshStandardMaterial({ color: '#5a3a8a', roughness: 0.7 })); tr.castShadow = true; tg.add(tr);
    const cc = ['#ff8ad8', '#ffb86a', '#7affd8', '#c89aff'][i % 4], cap = new THREE.Mesh(new THREE.SphereGeometry(1.8 + R() * 1.4, 16, 12), new THREE.MeshStandardMaterial({ color: cc, emissive: cc, emissiveIntensity: 0.35, roughness: 0.5 }));
    cap.position.set(bend * 0.8, h + 0.9, bend * 0.6); cap.scale.y = 0.75; cap.castShadow = true; tg.add(cap);
    const ph = R() * 6; PS.fx.push((dt, t) => { cap.position.y = h + 0.9 + Math.sin(t * 1.2 + ph) * 0.15; });
    A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 0.9 });
  }
  // des touffes d'herbe et des petites fleurs lumineuses partout dans la prairie
  { const N = 2600, tuft = new THREE.ConeGeometry(0.22, 1.1, 4); tuft.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ roughness: 0.8 }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    const tc = ['#2fae8e', '#5fd8b4', '#8fe8cc', '#9a7ee0', '#c49af0'];
    let n = 0; for (let tries = 0; n < N && tries < N * 4; tries++) { const x = PL.x + (R() - 0.5) * 2 * LAND_R, z = PL.z + (R() - 0.5) * 2 * LAND_R, r = rr(x, z); if (r < PAD_R + 4 || r > LAND_R - 18 || inTown(x, z, 1) || reserved(x, z)) continue;
      const s = 0.45 + R() * 0.6; e.set((R() - 0.5) * 0.5, R() * TAU, (R() - 0.5) * 0.5); q.setFromEuler(e); M.compose(V3(x, planetH(x, z) - 0.1, z), q, V3(s, s * (0.7 + R() * 0.8), s)); im.setMatrixAt(n, M); im.setColorAt(n, c.set(tc[Math.floor(R() * tc.length)])); n++; }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; g.add(im); }
  { const N = 260, fl = new THREE.IcosahedronGeometry(0.28, 0); fl.translate(0, 0.35, 0);
    const im = new THREE.InstancedMesh(fl, new THREE.MeshStandardMaterial({ emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.4 }), N), M = new THREE.Matrix4(), c = new THREE.Color(), fc = ['#ff8ad8', '#ffd36a', '#7affd8', '#ffffff', '#c89aff'];
    let n = 0; for (let tries = 0; n < N && tries < N * 4; tries++) { const x = PL.x + (R() - 0.5) * 2 * LAND_R, z = PL.z + (R() - 0.5) * 2 * LAND_R, r = rr(x, z); if (r < PAD_R + 5 || r > LAND_R - 20 || inTown(x, z, 1) || reserved(x, z)) continue;
      M.makeTranslation(x, planetH(x, z), z); im.setMatrixAt(n, M); im.setColorAt(n, c.set(fc[n % fc.length])); n++; }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; g.add(im); }
  // des spores lumineuses qui flottent dans l'air
  for (let i = 0; i < 70; i++) { const s = glow(g, 0, 0, 0, ['#c8fff0', '#ffd0f4', '#e0d0ff'][i % 3], 0.5 + R() * 0.6, 0.8); PS.spores.push({ s, x: PL.x + (R() - 0.5) * 220, z: PL.z + (R() - 0.5) * 220, y: 1 + R() * 9, ph: R() * TAU }); }
}
/* le ciel de Lumibrise : une géante gazeuse à anneaux et deux lunes, très loin (elles suivent la caméra) */
function skyDeco() {
  const sky = new THREE.Group(); sky.visible = false; sky.userData.farLim = 1e7; scene.add(sky); PS.sky = sky;
  const gas = canvasTex(512, 256, (c, W, H) => { const R = rng(3); for (let y = 0; y < H; y += 2) { const k = y / H, b = Math.sin(k * 26 + Math.sin(k * 7) * 2) * 0.5 + 0.5; c.fillStyle = `hsl(${290 + b * 40 + R() * 6},${48 + b * 20}%,${52 + b * 18}%)`; c.fillRect(0, y, W, 2); } for (let i = 0; i < 6; i++) { c.fillStyle = 'rgba(255,220,240,.25)'; c.beginPath(); c.ellipse(R() * W, R() * H, 30 + R() * 40, 8 + R() * 10, 0, 0, TAU); c.fill(); } });
  const mk = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.userData.noToon = true; return m; };
  const planet = mk(new THREE.SphereGeometry(900, 48, 32), new THREE.MeshStandardMaterial({ map: gas, roughness: 1, fog: false, emissive: '#3a1a4a', emissiveIntensity: 0.35 })); planet.position.set(-3200, 2600, -5200); planet.rotation.z = 0.35; sky.add(planet);
  const ringT = canvasTex(512, 8, (c, W) => { for (let x = 0; x < W; x++) { const k = x / W, a = (0.25 + 0.5 * Math.abs(Math.sin(k * 40))) * Math.sin(k * Math.PI); c.fillStyle = `rgba(255,${200 + 40 * Math.sin(k * 9)},${230},${a})`; c.fillRect(x, 0, 1, 8); } });
  const ringG = new THREE.RingGeometry(1150, 1900, 96, 1), uv = ringG.attributes.uv, pp = ringG.attributes.position; for (let i = 0; i < uv.count; i++) { const r = Math.hypot(pp.getX(i), pp.getY(i)); uv.setXY(i, (r - 1150) / 750, 0.5); }
  const ring = mk(ringG, new THREE.MeshBasicMaterial({ map: ringT, transparent: true, side: THREE.DoubleSide, depthWrite: false, fog: false })); ring.position.copy(planet.position); ring.rotation.set(Math.PI / 2 - 0.35, 0.25, 0); sky.add(ring);
  const moonT = canvasTex(256, 128, (c, W, H) => { const R = rng(8); c.fillStyle = '#d8d0e8'; c.fillRect(0, 0, W, H); for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(120,100,150,${0.15 + R() * 0.25})`; c.beginPath(); c.arc(R() * W, R() * H, 2 + R() * 9, 0, TAU); c.fill(); } });
  for (const [r, x, y, z] of [[260, 2600, 1900, -4600], [140, 1200, 3100, -5400]]) { const m = mk(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshStandardMaterial({ map: moonT, roughness: 1, fog: false, emissive: '#2a2040', emissiveIntensity: 0.4 })); m.position.set(x, y, z); sky.add(m); }
  const hl = glow(sky, -3200, 2600, -5200, '#ff9ae0', 3600, 0.22); hl.material.fog = false;
}

/* ---------- l'arrivée (appelée après l'atterrissage, écran encore noir) ---------- */
export function planetPad() {
  return { rocket: PS.rocket, yaw: Math.PI / 2, ramp: W(PL.x - 22, PL.z), face: -Math.PI / 2, camYaw: Math.PI / 2, dust: '#e8d0f0' };   // yaw : la caméra filme depuis l'est, la ville en toile de fond
}

/* ---------- mise à jour ---------- */
export function planeteUpdate(dt, p) {
  if (!PS.g) return;
  PS.p = p;
  const t = G.time, camLx = camera.position.x - A.RX, onCam = inPlanet(camLx) && Math.abs(camera.position.z - A.RZ - PL.z) < 3000;
  PS.g.visible = onCam; if (PS.sky) { PS.sky.visible = onCam; if (onCam) PS.sky.position.copy(camera.position); }
  const onP = p && p.island === A.REGION && inPlanet(p.tpos.x - A.RX);
  const k = 1 - Math.exp(-dt * 2);
  G.spaceK = lerp(G.spaceK || 0, onCam || onP ? 1 : 0, onCam ? 1 : k); if (G.spaceK < 0.002) G.spaceK = 0;
  if (G.spaceK > 0) G.fogX = Math.max(G.fogX || 0, 0.0011 * G.spaceK);
  if (!onCam) return;
  for (const fn of PS.fx) fn(dt, t);
  for (const s of PS.spores) { const a = t * 0.25 + s.ph; s.s.position.set(s.x + Math.sin(a) * 4, BASE + s.y + Math.sin(t * 0.9 + s.ph) * 1.2, s.z + Math.cos(a * 0.8) * 4); s.s.material.opacity = 0.45 + 0.4 * Math.sin(t * 2 + s.ph); }
}
/** l'objectif affiché quand on est sur Lumibrise */
export function planeteObjective(p) {
  if (!p) return null;
  const room = p.island && p.island.interior ? p.island : null, f = A.F() || {};
  if (room ? !['arene8', 'centre8', 'boutique8'].includes(room.id) : p.island !== A.REGION || !inPlanet(p.tpos.x - A.RX)) return null;
  const by = A.ADV.byId || {}, door = A.ADV.doorOf && A.ADV.doorOf.arene8, atDoor = door ? V3(door.x, BASE, door.z) : null;
  if (!f.badge8) {
    if (room && room.id === 'arene8') { const k = by.krostoss; return { t: 'Bats Krostoss, Champion de Lumibrise', s: 'Plante / Acier : le Feu est 4 fois plus efficace ; le Sol et le Combat frappent ses Pokémon Acier', at: k && k.char.group.visible ? k.char.group.position : null, room: 'arene8', badge: true }; }
    return { t: 'Défie Krostoss à la Serre d\'Acier', s: 'L\'Arène de Lumibrise : à l\'est du spatioport, suis l\'allée de lumières vertes', at: atDoor };
  }
  if (room) return null;
  const [x, z] = RP(-22, 0);
  return { t: 'Huit badges ! Explore Lumibrise ou rentre sur Terre', s: 'Des Pokémon rares vivent dans les hautes herbes violettes, à l\'est · la LUMI-1 te ramène sur Terre', at: W(x, z) };
}

/* ---------- les habitants de Lumibrise ---------- */
export function planeteNpcs(C) {
  const at = (x, z, ry = 0) => { const [lx, lz] = RP(x, z); return [lx, lz, ry]; };
  const LOOK = {
    agent: { model: 'swat', colors: { Swat: '#e8e2f4' } },
    astronome: { model: 'woman1', colors: { White: '#2b1d5a', Orange: '#7affd8', Hair_Blond: '#e8e0ff' } },
    mamie: { model: 'dress', colors: { Dress: '#b07aff', Hair: '#f0f0ff' }, scale: 0.92 },
    botaniste: { model: 'adventurer2', colors: { LightGreen: '#7affd8', Green: '#3a2a6a' } },
    mecano: { model: 'worker', colors: { Worker_Vest: '#ff8ad8', Worker_Yellow: '#2b1d5a' } },
    conductrice: { model: 'woman3', colors: { Shirt: '#ffffff', Pants: '#2b1d5a', Hair: '#ff8ad8', Jacket: '#7affd8' } },
  };
  return [
    { id: 'orion8', name: 'Orion', title: 'Agent du spatioport', look: LOOK.agent, at: at(-25.5, -7, Math.PI / 2), talk: n => A.talk(n, [
      'Bienvenue à Lumibrise, {nom} ! Ici, la gravité est un peu plus légère : ne saute pas trop haut, tu risquerais de toucher le monorail.',
      'Le {b}Centre Pokémon{/b} est au sud de la place, la {b}Boutique{/b} au nord. Le vieux hangar rouge, en face, c\'est le cœur de la ville.',
      'L\'Arène de {b}Krostoss{/b}, la {b}Serre d\'Acier{/b}, est à l\'est du spatioport, juste après le monorail. Suis l\'allée de lumières vertes !']) },
    { id: 'lyra8', name: 'Lyra', title: 'Astronome', look: LOOK.astronome, at: at(-49, -8, 0.6), talk: n => A.chat(n, [
      'Tu vois la grosse planète à anneaux dans le ciel ? C\'est Vespéra. Ses anneaux sont faits de glace et de poussière d\'étoiles.',
      'Les deux lunes s\'appellent Lumi et Brise. Les jours où elles s\'alignent, les Mélofée dansent autour de la fontaine.']) },
    { id: 'hortense8', name: 'Hortense', look: LOOK.mamie, at: at(-48, 14, 2.4), villager: true, talk: n => A.chat(n, [
      'Le grand hangar rouge, là ? C\'était une compagnie de livraison interplanétaire, bien avant ta naissance. La ville a poussé tout autour.',
      'Aujourd\'hui, les fusées se posent au spatioport, et le monorail fait le tour de la ville en deux minutes. De mon temps, on y allait à pied !']) },
    { id: 'sylve8', name: 'Sylve', title: 'Botaniste', look: LOOK.botaniste, at: at(-23, 33, -1.2), talk: n => A.chat(n, [
      'Ces arbres-sucettes poussent d\'un mètre par nuit ! La terre de Lumibrise est pleine de spores de lumière.',
      'À l\'est, au-delà du monorail, autour de la Serre d\'Acier, poussent de {b}hautes herbes violettes{/b}. Il y vit des Pokémon qu\'on ne voit nulle part sur Terre…',
      'Certains disent même y avoir aperçu {b}Jirachi{/b}, une nuit d\'étoiles filantes. Moi, j\'y ai surtout vu des Mélo. Des centaines de Mélo.']) },
    { id: 'gus8', name: 'Gus', title: 'Mécano', look: LOOK.mecano, at: at(-100, 37.5, 0), talk: n => A.chat(n, [
      'Ces vieilles voitures, je les retape une par une. Un jour, elles voleront toutes, comme celles qui tournent entre les tours !',
      'Mon Magnéti me sert de tournevis. Il adore ça. Enfin, je crois.']) },
    { id: 'vega8', name: 'Véga', title: 'Conductrice du monorail', look: LOOK.conductrice, at: at(-57, 30, Math.PI / 2), talk: n => A.chat(n, [
      'Le monorail de Lumibrise fait le tour de la ville et du spatioport, à dix-neuf mètres de haut. La vue sur les tours, la nuit… magnifique.',
      'La station n\'est pas encore ouverte aux voyageurs. En attendant, regarde-le passer : il ne s\'arrête jamais !']) },
    // ---------- le Centre Pokémon et la boutique ----------
    { id: 'joelle8', name: 'Infirmière Stella', look: C.joelle2, room: 'centre8', at: [0, -8.6, 0], talk: A.talkJoelle },
    { id: 'capa8', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre8', at: [-5, -8.6, 0], talk: A.talkCapa },
    { id: 'vendeur8', name: 'Cosmo', title: 'Vendeur', look: C.vendeur, room: 'boutique8', at: [5.6, -7.4, 0], talk: async n => { await A.talk(n, ['Bienvenue à la Boutique de Lumibrise ! Nos Balls ont été testées en apesanteur : elles ne ratent jamais leur cible.']); A.X().openShop({ role: 'balls', only: 'balls', name: 'Cosmo', title: 'Vendeur de Lumibrise', icon: '🛒', line: 'Des Balls venues des étoiles !' }); } },
    { id: 'soin8', name: 'Astrée', title: 'Pharmacienne', look: C.vendeuse, room: 'boutique8', at: [10.4, -7.4, 0], talk: async n => { await A.talk(n, ['Rayon soins de Lumibrise ! Ici, les Potions pétillent un peu : c\'est l\'air mentholé.']); A.X().openShop({ role: 'balls', only: 'heal', name: 'Astrée', title: 'Pharmacienne · rayon soins', icon: '🧪', line: 'Une Potion, et ça repart !' }); } },
    // ---------- l'Arène de Krostoss : la Serre d'Acier ----------
    { id: 'guide8', name: 'Guide de l\'Arène', look: C.guide, room: 'arene8', at: [13, 35.2, -0.9], talk: n => A.talk(n, A.F().badge8 ? ['Le Badge Spatial ! Huit badges… Tu te rends compte ? Moi, j\'en ai deux. Et l\'un des deux est un bouchon de soda.'] : [
      'Bienvenue à la Serre d\'Acier ! Les {b}lianes d\'acier{/b} de Krostoss bloquent le passage. Pour les faire reculer, il faut remettre la serre en marche.',
      'Les {b}quatre engrenages-fleurs{/b} doivent tous pointer leur pétale vers l\'{b}étoile{/b}, au-dessus des lianes. Mais attention : les engrenages s\'entraînent ! Quand tu en tournes un, ses voisins tournent dans l\'autre sens.',
      'Krostoss utilise des Pokémon {b}Plante{/b} et {b}Acier{/b}. Le {b}Feu{/b} est ton meilleur ami : contre un Pokémon Plante / Acier, c\'est quatre fois plus efficace !',
      'Mais méfie-toi : son Pingoléon ne craint pas le Feu, et ses autres Pokémon répliquent avec des attaques {b}Eau{/b}, {b}Roche{/b} et {b}Sol{/b}. Le Bouldeneu d\'acier connaît même Éboulement !',
      'Le {b}Sol{/b} et le {b}Combat{/b} font très mal à ses Pokémon Acier… mais son Magnézone flotte sur un {b}Ballon{/b}. Il a pensé à tout.',
      'Le plus redoutable : son Archéodong lance {b}Distorsion{/b}. Pendant cinq tours, ce sont les Pokémon les {b}plus lents{/b} qui attaquent en premier… et les siens sont très lents. Mets-le K.O. vite, ou patiente cinq tours !',
      'Ses Pokémon empoisonnent, posent des pièges et se soignent. Prends des {b}Total Soin{/b}, des {b}Rappels{/b} et beaucoup de Potions !']) },
    { id: 'mirabelle8', name: 'Mirabelle', title: 'Jardinière', look: { model: 'woman3', colors: { Shirt: '#3ad08a', Pants: '#2a3a34', Hair: '#c89aff', Jacket: '#8a95a5' } }, room: 'arene8', at: [-12.5, 12, 1.4], trainer: { team: [L5(182, 59, { item: 'restes', moves: ['sleep-powder', 'leech-seed', 'energy-ball', 'moonblast'] }), L5(455, 59, { item: 'casque_brut', moves: ['power-whip', 'knock-off', 'sleep-powder', 'synthesis'] }), L5(407, 60, { item: 'ceinture_force', moves: ['giga-drain', 'sludge-bomb', 'toxic-spikes', 'shadow-ball'] })], prize: 3100, aura: '#3aff8a', intro: ['Chut ! Tu vas réveiller les fleurs d\'acier. Elles détestent qu\'on les dérange.'], lose: ['Mes fleurs se referment… Tu as la main verte, toi.'], win: 'Une fleur fanée, ça se soigne. Un dresseur fané aussi : file au Centre Pokémon !', after: 'Krostoss arrose ses lianes d\'acier avec de l\'huile de moteur. Et elles adorent ça.' } },
    { id: 'ferdinand8', name: 'Ferdinand', title: 'Ingénieur de la serre', look: { model: 'worker', colors: { Worker_Vest: '#a4aebc', Worker_Yellow: '#3aff8a' } }, room: 'arene8', at: [7, -1.5, -0.4], trainer: { team: [L5(82, 60, { item: 'ballon', moves: ['thunderbolt', 'flash-cannon', 'thunder-wave', 'volt-switch'] }), L5(411, 60, { item: 'restes', moves: ['iron-defense', 'body-press', 'stealth-rock', 'roar'] }), L5(476, 60, { item: 'sitrus', moves: ['earth-power', 'flash-cannon', 'stealth-rock', 'thunder-wave'] }), L5(376, 61, { item: 'orbe_vie', moves: ['meteor-mash', 'zen-headbutt', 'earthquake', 'bullet-punch'] })], prize: 3600, aura: '#a4aebc', intro: ['C\'est moi qui graisse les engrenages de la serre. Et mes Pokémon Acier ne rouillent jamais !'], lose: ['Grincement… crac. Bon. Il va falloir resserrer quelques boulons.'], win: 'Ton équipe manque d\'huile. Repasse quand elle tournera rond !', after: 'Un conseil d\'ingénieur : garde ton Pokémon Feu pour le Bouldeneu d\'acier. C\'est lui le dernier, et c\'est lui le plus coriace.' } },
    { id: 'ronce8', name: 'Ronce', title: 'Élagueur', look: { model: 'adventurer', colors: { Green: '#2f9a5a', LightGreen: '#3c4652' } }, room: 'arene8', at: [9, 8.5, -1.3], trainer: { team: [L5(470, 60, { item: 'sitrus', moves: ['swords-dance', 'leaf-blade', 'knock-off', 'synthesis'] }), L5(389, 60, { item: 'restes', moves: ['wood-hammer', 'earthquake', 'stone-edge', 'stealth-rock'] }), L5(497, 61, { item: 'ceinture_force', moves: ['leaf-blade', 'leech-seed', 'protect', 'swords-dance'] })], prize: 3400, aura: '#2f9a5a', intro: ['Halte ! Je taille les lianes d\'acier… et les dresseurs trop pressés.'], lose: ['Couic. Mon sécateur a coupé à côté.'], win: 'Une branche cassée repousse. Reviens plus fort !', after: 'Le Torterra porte un arbre sur son dos. Le mien a même un nid de Mélo dedans.' } },
    { id: 'celia8', name: 'Célia', title: 'Forgeronne', look: { model: 'woman1', colors: { White: '#3c4652', Orange: '#a4aebc', Hair_Blond: '#ff8a3a' } }, room: 'arene8', at: [-8, -8, 0.5], trainer: { team: [L5(212, 61, { item: 'orbe_vie', moves: ['bullet-punch', 'swords-dance', 'x-scissor', 'knock-off'] }), L5(395, 61, { item: 'restes', moves: ['surf', 'flash-cannon', 'ice-beam', 'stealth-rock'] }), L5(448, 61, { item: 'ceinture_force', moves: ['flash-cannon', 'earth-power', 'dragon-pulse', 'calm-mind'] }), L5(303, 62, { item: 'sitrus', moves: ['play-rough', 'iron-head', 'swords-dance', 'fire-fang'] })], prize: 3900, aura: '#ff8a3a', intro: ['Le métal se travaille à chaud. Tu crois que ton Pokémon Feu me fait peur ? J\'ai de quoi refroidir sa forge !'], lose: ['Mon acier a plié… Il était trop tendre. Je recommence la trempe.'], win: 'Trop mou, ton équipe ! Repasse à la forge quand elle sera trempée.', after: 'Krostoss ne craint pas le Feu autant que tu crois : son Pingoléon l\'éteint en deux coups de Surf.' } },
    // ---------- des visiteurs au Centre et des clients à la boutique ----------
    { id: 'line8', name: 'Line', title: 'Dresseuse', look: { model: 'woman3', colors: { Shirt: '#7affd8', Pants: '#2b1d5a', Hair: '#ff8ad8', Jacket: '#ffffff' } }, room: 'centre8', at: [-14, 0, Math.PI / 2], pose: 'sit', seat: 'pouf', talk: n => A.chat(n, ['J\'attends que l\'Infirmière Stella soigne mon équipe. Krostoss l\'a réduite en salade de métal…', 'Un conseil : ne laisse pas son Archéodong poser {b}Distorsion{/b}. Après, tout va à l\'envers !']) },
    { id: 'hugo8', name: 'Hugo', title: 'Touriste', look: { model: 'man', colors: { Shirt: '#ffd36a', Pants: '#2b3152', Hair: '#3a2a1a' } }, room: 'centre8', at: [-5.5, -2.6, Math.PI], talk: n => A.chat(n, ['Ils soignent aussi les Pokémon venus de la Terre ? Ouf… Mon Ramoloss a eu le mal de l\'espace pendant tout le voyage.']) },
    { id: 'zoe8', name: 'Zoé', look: { model: 'woman1', colors: { White: '#ff8ad8', Orange: '#ffd36a', Hair_Blond: '#3a2a1a' }, scale: 0.78 }, room: 'centre8', at: [7, 3, -0.7], talk: n => A.chat(n, ['Quand je serai grande, je serai Infirmière de l\'espace ! Ou Champion. Ou les deux !']) },
    { id: 'sacha8', name: 'Sacha', title: 'Astro-dresseur', look: { model: 'hoodie', colors: { Purple: '#2b1d5a', LightBlue: '#7a4fc9', Hair: '#e8e0ff' } }, room: 'centre8', at: [15.5, -1.5, Math.PI], talk: n => A.chat(n, ['Je dépose mes Pokémon dans le PC. Le signal met trois secondes à arriver sur Terre : c\'est le PC le plus lent de l\'univers !']) },
    { id: 'cliente8', name: 'Nadia', title: 'Cliente', look: { model: 'woman3', colors: { Shirt: '#b07aff', Pants: '#f2e6c8', Hair: '#1a1a22', Jacket: '#3a2a6a' } }, room: 'boutique8', at: [15.6, -3.3, Math.PI], talk: n => A.chat(n, ['Des Hyper Balls « testées en apesanteur »… Je me demande ce que ça change. Elles sont un peu plus légères, peut-être ?']) },
    { id: 'client8', name: 'Bastien', title: 'Client', look: { model: 'casual', colors: { LightBrown: '#3a6a8a', LightBlue: '#2b3152' } }, room: 'boutique8', at: [-12.1, 1.5, 0], talk: n => A.chat(n, ['Je fais le plein de Total Soin avant d\'affronter Krostoss. Ses Pokémon empoisonnent tout ce qui bouge !']) },
    // ---------- des habitants dans les rues ----------
    { id: 'noe8', name: 'Noé', look: { model: 'casual', colors: { LightBrown: '#ff8a3a', LightBlue: '#2b3152' }, scale: 0.78 }, at: at(-30.5, 12.5, -2.25), talk: n => A.chat(n, ['J\'ai lancé une pièce dans la fontaine de cristal. J\'ai fait le vœu d\'avoir un Jirachi. Ça marche, tu crois ?']) },
    { id: 'capucine8', name: 'Capucine', look: { model: 'woman1', colors: { White: '#7affd8', Orange: '#2b1d5a', Hair_Blond: '#c89aff' } }, at: at(-29, 14.5, -2.4), talk: n => A.chat(n, ['Noé passe ses journées à faire des vœux. Hier, il a souhaité que les devoirs soient interdits sur Lumibrise.']) },
    { id: 'basile8', name: 'Basile', look: { model: 'man', colors: { Shirt: '#2b3152', Pants: '#3a3a44', Hair: '#1a1a22' } }, at: at(-47, -26, 0.72), talk: n => A.chat(n, ['On s\'est rencontrés au spatioport, Margaux et moi. Son Mélofée s\'était caché dans ma valise !']) },
    { id: 'margaux8', name: 'Margaux', look: { model: 'dress', colors: { Dress: '#ff8ad8', Hair: '#f0c878' } }, at: at(-45.6, -24.4, 3.86), talk: n => A.chat(n, ['Basile raconte toujours cette histoire. Il oublie de dire qu\'il a crié en ouvrant la valise.']) },
    { id: 'gaspard8', name: 'Gaspard', title: 'Ancien pilote', look: { model: 'man', colors: { Shirt: '#8a95a5', Pants: '#2a2f38', Hair: '#f0f0ff' } }, at: at(-58, -4, Math.PI / 2), pose: 'sit', seat: 'rocher', talk: n => A.chat(n, ['J\'ai piloté des fusées pendant quarante ans. La LUMI-1, c\'est moi qui l\'ai posée ici la toute première fois.', 'Le plus dur, ce n\'est pas le décollage. C\'est de convaincre ton Ronflex de rentrer dans la cabine.']) },
    { id: 'ingenieure8', name: 'Ingénieure Elsa', look: { model: 'woman3', colors: { Shirt: '#ffffff', Pants: '#3a4a6a', Hair: '#ff8a3a', Jacket: '#ffd36a' } }, at: at(13, 15, -2.43), talk: n => A.chat(n, ['Je vérifie la LUMI-1 après chaque vol. Les réacteurs, les ailerons… et les traces de dents de Mélo sur les câbles.']) },
    { id: 'glacier8', name: 'Lucien', title: 'Marchand de glaces', look: { model: 'worker', colors: { Worker_Vest: '#ffffff', Worker_Yellow: '#ff8ad8' } }, at: at(-24, 38, Math.PI), talk: n => A.chat(n, ['Glaces à la poussière d\'étoile ! Goût violet, goût vert… Non, il n\'y a pas de goût chocolat. Ici, on est sur une autre planète !']) },
    { id: 'fan8', name: 'Jules', title: 'Fan de Krostoss', look: { model: 'hoodie', colors: { Purple: '#2f9a5a', LightBlue: '#3c4652', Hair: '#3a2a1a' } }, at: at(156, 7, -Math.PI / 2), talk: n => A.chat(n, ['Krostoss, c\'est le meilleur ! Personne n\'a battu son Bouldeneu d\'acier depuis des mois.', 'Son secret ? Ses Pokémon sont les plus lents de la planète. Et avec Distorsion, ça devient sa plus grande force.']) },
    { id: 'chercheuse8', name: 'Ingrid', title: 'Chercheuse', look: { model: 'woman1', colors: { White: '#ffffff', Orange: '#2f9a5a', Hair_Blond: '#2b1d14' } }, at: at(132, -58, -0.6), talk: n => A.chat(n, ['J\'étudie les hautes herbes violettes. Elles poussent seulement là où les météorites sont tombées.', 'La nuit, elles brillent un peu. Les Pokémon rares adorent s\'y cacher.']) },
    // ---------- des dresseurs dans la prairie ----------
    { id: 'elio8', name: 'Elio', title: 'Astro-dresseur', look: { model: 'swat', colors: { Swat: '#7a4fc9' } }, at: at(70, -10, 0), trainer: { team: [L5(36, 57, { item: 'restes', moves: ['moonblast', 'calm-mind', 'wish', 'thunderbolt'] }), L5(338, 57, { item: 'ceinture_force', moves: ['stealth-rock', 'stone-edge', 'earthquake', 'explosion'] }), L5(337, 58, { item: 'sitrus', moves: ['psychic', 'ice-beam', 'calm-mind', 'earth-power'] })], prize: 2600, aura: '#7a4fc9', intro: ['Tu viens de la Terre ? Ici, on se bat sous deux lunes. Voyons si tu tiens la gravité !'], lose: ['Je suis tombé en orbite… autour de toi.'], win: 'Retourne t\'entraîner au spatioport !', after: 'Séléroc et Solaroc sont tombés du ciel, paraît-il. Comme moi, un peu.' } },
    { id: 'iris8', name: 'Iris', title: 'Botaniste', look: { model: 'woman3', colors: { Shirt: '#2f9a5a', Pants: '#3a2a1a', Hair: '#f0c878', Jacket: '#ffffff' } }, at: at(110, 10, Math.PI), trainer: { team: [L5(154, 57, { item: 'restes', moves: ['leech-seed', 'reflect', 'light-screen', 'energy-ball'] }), L5(272, 57, { item: 'sitrus', moves: ['surf', 'giga-drain', 'ice-beam', 'leech-seed'] }), L5(71, 58, { item: 'ceinture_force', moves: ['sleep-powder', 'power-whip', 'sludge-bomb', 'knock-off'] })], prize: 2600, aura: '#2f9a5a', intro: ['Tu marches sur mes semis ! Tu vas me le payer en combat !'], lose: ['Mes graines n\'ont pas eu le temps de germer…'], win: 'Ne piétine plus mes plantations, d\'accord ?', after: 'Contre Krostoss, attention au poison : ses Pokémon en sèment partout.' } },
    { id: 'meteor8', name: 'Rosalie', title: 'Collectionneuse de météorites', look: { model: 'woman1', colors: { White: '#a4aebc', Orange: '#7affd8', Hair_Blond: '#ffffff' } }, at: at(160, -46, Math.PI), trainer: { team: [L5(476, 58, { item: 'restes', moves: ['stealth-rock', 'earth-power', 'flash-cannon', 'thunder-wave'] }), L5(208, 58, { item: 'sitrus', moves: ['earthquake', 'iron-tail', 'stone-edge', 'roar'] }), L5(306, 59, { item: 'ceinture_force', moves: ['heavy-slam', 'stone-edge', 'earthquake', 'iron-defense'] })], prize: 2800, aura: '#a4aebc', intro: ['Chaque caillou d\'ici vient de l\'espace. Mes Pokémon aussi sont durs comme des météorites !'], lose: ['Pulvérisée… comme une étoile filante.'], win: 'Tu t\'es écrasé comme un météore !', after: 'Les Pokémon Acier et Roche, c\'est du solide. Mais le Combat et le Sol les font trembler.' } },
    { id: 'pilote8', name: 'Victor', title: 'Pilote orbital', look: { model: 'swat', colors: { Swat: '#ff8ad8' } }, at: at(26, 22, -2.3), trainer: { team: [L5(227, 57, { item: 'casque_brut', moves: ['spikes', 'roost', 'brave-bird', 'whirlwind'] }), L5(823, 58, { item: 'restes', moves: ['brave-bird', 'iron-head', 'roost', 'u-turn'] }), L5(82, 58, { item: 'ballon', moves: ['thunderbolt', 'flash-cannon', 'volt-switch', 'thunder-wave'] })], prize: 2700, aura: '#ff8ad8', intro: ['Contrôle au sol, ici Victor : un dresseur en approche. Autorisation de combattre accordée !'], lose: ['Mayday, mayday… Atterrissage forcé.'], win: 'Mission accomplie. Retour à la base !', after: 'Mes Pokémon volent, mais ils sont en acier. Pas facile de trouver ce qui leur fait mal, hein ?' } },
    { id: 'krostoss', name: 'Krostoss', title: 'Champion', look: { model: 'adventurer', colors: { Green: '#3c4652', LightGreen: '#2f9a5a', Brown: '#8a95a5', Brown2: '#2a2f38', Gold: '#7affd8' }, scale: 1.14, acc: 'acier' }, room: 'arene8', at: [0, -16, 0], leader: true,
      badge: { id: 'spatial', name: 'Badge Spatial', flag: 'badge8', n: 8, reward: { hyperball: 10 },
        lines: ['Prends le {b}Badge Spatial{/b}. C\'est le dernier, et le plus rare : il brille même dans le noir de l\'espace.', 'Et ces 10 {b}Hyper Balls{/b}. Les hautes herbes violettes, autour de ma serre, abritent des Pokémon qu\'on ne voit nulle part sur Terre. Elles te serviront.', 'Huit badges… Sur Terre, les meilleurs dresseurs t\'attendent. Rentre avec la LUMI-1 quand tu seras prêt.'] },
      trainer: { team: [   // le dernier Champion : une équipe lente sous Distorsion (les plus lents frappent en premier), des pièges,
          // de quoi punir le Feu (Eau, Roche, Sol) et le Bouldeneu d'acier pour finir
          L5(437, 63, { item: 'casque_brut', moves: ['trick-room', 'stealth-rock', 'gyro-ball', 'earthquake'] }),   // pose Distorsion et Piège de Roc
          L5(395, 63, { item: 'sitrus', moves: ['surf', 'flash-cannon', 'ice-beam', 'protect'] }),               // Eau / Acier : le Feu ne lui fait rien
          L5(346, 63, { item: 'restes', moves: ['giga-drain', 'earth-power', 'recover', 'toxic'] }),             // Roche / Plante : poison, soin, Telluriforce contre le Feu
          L5(462, 64, { item: 'ballon', moves: ['thunderbolt', 'flash-cannon', 'volt-switch', 'thunder-wave'] }),  // flotte sur son ballon : le Sol ne le touche pas
          L5(306, 64, { item: 'ceinture_force', moves: ['heavy-slam', 'stone-edge', 'earthquake', 'iron-defense'] }),   // lent et blindé : parfait sous Distorsion
          L5(465, 65, { ace: true, nick: 'Bouldeneu d\'acier', types: ['Plante', 'Acier'], tint: '#b8d8cc', aura: '#3aff8a', item: 'restes', moves: ['power-whip', 'iron-head', 'earthquake', 'rock-slide'] })], prize: 19000, aura: '#3aff8a',
        intro: async () => {
          await A.say('Krostoss', 'Ah ! Un dresseur venu de la Terre. Bienvenue dans ma Serre d\'Acier.');
          await A.say('Krostoss', 'Ici, les plantes poussent sur le métal, et le métal fleurit. Il m\'a fallu vingt ans pour faire fleurir ma première liane d\'acier.');
          Sound.p3 && Sound.p3('roar', 0.5, 0.6);
          await A.say('Krostoss', 'Tu as sept badges. Mais le huitième ne se cueille pas comme une fleur : il faut des racines solides. Montre-moi les tiennes !');
        },
        aceLine: ['Bouldeneu… Déploie tes lianes d\'acier. Montre-lui que rien ne pousse plus fort que nous.'],
        lose: ['… Mes lianes ont plié. Elles ne cassent jamais, mais elles ont plié. Bravo.'],
        win: 'Une plante sans racines ne résiste pas à la tempête. Reviens quand ton équipe sera bien plantée.',
        after: ['Mon Bouldeneu d\'acier est né ici. Une graine tombée d\'une météorite, au pied d\'un vieux réacteur…', 'Depuis, il pousse un peu chaque nuit. Un jour, il touchera la voûte de verre. Ce jour-là, il faudra agrandir la serre !'] } },
  ];
}
export const planeteWalkers = () => {
  const path = pts => pts.map(([x, z]) => RP(x, z));
  return [
    { id: 'w81', name: 'Promeneuse', look: { model: 'woman1', colors: { White: '#ff8ad8', Orange: '#ffffff', Hair_Blond: '#7affd8' } }, path: path([[-51.5, -7.5], [-28.5, -7.5], [-28.5, 15.5], [-51.5, 15.5]]), speed: 2.2, lines: ['Je fais le tour de la fontaine tous les soirs avec mon Mélo. Les cristaux brillent plus fort quand on leur sourit.'] },
    { id: 'w82', name: 'Livreur', look: { model: 'worker', colors: { Worker_Vest: '#ffd36a', Worker_Yellow: '#2b1d5a' } }, path: path([[-130, 40], [-64, 40]]), speed: 3, lines: ['Un colis pour le Centre Pokémon, un autre pour la boutique… Sur Lumibrise, on livre encore à pied. C\'est la tradition !'] },
    { id: 'w83', name: 'Étudiant', look: { model: 'hoodie', colors: { Purple: '#7a4fc9', LightBlue: '#2b3152', Hair: '#1a1a22' } }, path: path([[-88, -30], [-88, 60]]), speed: 2.6, lines: ['Je révise mon examen d\'astro-dresseur. Question : un Pikachu peut-il faire de l\'électricité dans le vide spatial ? …Je n\'en ai aucune idée.'] },
    { id: 'w84', name: 'Touriste', look: { model: 'man', colors: { Shirt: '#7affd8', Pants: '#f2e6c8', Hair: '#3a2a1a' } }, path: path([[-130, -43], [-64, -43]]), speed: 2.2, lines: ['Arrivé par la LUMI-1, comme toi ! J\'ai déjà pris cent photos de la fontaine. Et une de moi, par erreur.'] },
    { id: 'w85', name: 'Joggeuse', look: { model: 'woman3', colors: { Shirt: '#ff8ad8', Pants: '#2b1d5a', Hair: '#1a1a22', Jacket: '#ff8ad8' } }, path: path([[-60, -30], [-18, -30], [-18, 40], [-60, 40]]), speed: 3.4, lines: ['Un tour de l\'esplanade chaque matin ! Avec la gravité d\'ici, j\'ai l\'impression de voler.'] },
    { id: 'w86', name: 'Postier', look: { model: 'man', colors: { Shirt: '#3a6a8a', Pants: '#2b3152', Hair: '#6b3f26' } }, path: path([[-20, -12], [40, -12], [90, -2]]), speed: 2.6, lines: ['Du courrier pour la Serre d\'Acier ! Krostoss reçoit des lettres de fans du monde entier. Enfin, des deux mondes.'] },
    { id: 'w87', name: 'Promeneur', look: { model: 'casual', colors: { LightBrown: '#7affd8', LightBlue: '#3a3a44' } }, path: path([[-60, 22], [-20, 22], [-20, -16]]), speed: 2, lines: ['Je promène mon Magnéti. Enfin, c\'est plutôt lui qui me promène : il suit les lampadaires.'] },
  ];
};

/** premier atterrissage : la caméra survole la ville, puis revient se placer derrière le dresseur */
export function planeteTour(dur = 13) {
  const ADV = A.ADV, cv = a => new THREE.CatmullRomCurve3(a.map(([x, y, z]) => V3(A.RX + PL.x + x, BASE + y, A.RZ + PL.z + z)), false, 'centripetal');
  const cp = cv([[70, 24, 14], [24, 24, -44], [-52, 30, -62], [-110, 44, -40], [-118, 40, 30], [-60, 20, 40], [-6, 7, 4]]);
  const cl = cv([[-50, 12, 0], [-60, 8, 0], [-100, 12, 0], [-180, 34, 20], [-150, 30, 90], [-40, 6, -20], [-60, 5, 0]]);
  return new Promise(res => {
    const t0 = performance.now();
    const step = () => { const k = Math.min(1, (performance.now() - t0) / 1000 / dur), e = k * k * (3 - 2 * k);
      ADV.cine = { pos: cp.getPoint(e), look: cl.getPoint(e), snap: true };
      if (k < 1) requestAnimationFrame(step); else { ADV.cine = null; A.X().snapCam && A.X().snapCam(); res(); } };
    step();
  });
}
