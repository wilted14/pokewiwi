/* =====================================================================
   LUMIBRISE, LA PLANÈTE — le spatioport où se pose la LUMI-1
   La planète est une partie lointaine de la région (x local > 4000) :
   relief, sol, zone, obstacles sont branchés sur aventure.js
   (planetH, planetWD, planetBlocked, planetZone, planetGround).
   Étape 1 : le pas de tir, la prairie extraterrestre, le ciel violet,
   la fusée du retour. (La ville et l'Arène de Krostoss : étapes suivantes.)
   ===================================================================== */
import { THREE, scene, camera, G, TAU, canvasTex, glowTex, fbm, detailTex } from './core.js';
import { EXTRA_LANDS } from './world.js';
import { fancySign } from './enseignes.js';
import { makeRocket, rocketYaw } from './espace.js';

let A = null;
export function initPlanete(api) { A = api; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function glow(p, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; p.add(sp); return sp; }

/* ---------- repères (coordonnées locales de la région) ---------- */
export const PL = { x: 9000, z: 9000 };          // le centre du spatioport (le pas de tir)
export const PLANET_X = 4000;                    // au-delà (x local) : on est sur Lumibrise
const LAND_R = 150;                              // rayon du plateau où l'on marche (étape 1)
const PAD_R = 15, BASE = 6;                      // le pas de tir ; altitude du plateau
export const inPlanet = lx => lx > PLANET_X;
const rr = (lx, lz) => Math.hypot(lx - PL.x, lz - PL.z);

/** distance au domaine praticable (≤ 0 : on peut marcher) */
export function planetWD(lx, lz) { return rr(lx, lz) - LAND_R; }
/** le relief : un plateau doucement vallonné, une plage rose, puis la mer violette */
export function planetH(lx, lz) {
  const r = rr(lx, lz);
  let h = BASE + (fbm(lx * 0.02, lz * 0.02, 3) - 0.5) * 2.2 * smooth(PAD_R + 6, PAD_R + 30, r);
  h += smooth(LAND_R - 30, LAND_R + 6, r) * -2.6;                  // la pente vers la plage
  h = lerp(h, -14, smooth(LAND_R + 10, LAND_R + 70, r));           // la mer
  return h;
}
export function planetBlocked(lx, lz) { return rr(lx, lz) > LAND_R - 1; }
export function planetZone() { return 'Lumibrise · Spatioport'; }
export function planetGround(lx, lz) { const r = rr(lx, lz); return r < PAD_R + 2 ? 'pave' : r > LAND_R - 22 ? 'sable' : 'herbe'; }
const W = (lx, lz) => V3(A.RX + lx, planetH(lx, lz), A.RZ + lz);

/* ---------- construction ---------- */
const PS = { g: null, rocket: null, fx: [], sky: null, spores: [], vis: false };
export function buildPlanete() {
  const g = new THREE.Group(); g.position.set(A.RX, 0, A.RZ); g.visible = false; g.userData.farLim = 1e7; scene.add(g); PS.g = g;   // farLim : visibilité gérée par planeteUpdate
  EXTRA_LANDS.push({ x: A.RX + PL.x, z: A.RZ + PL.z, limX: LAND_R + 120, limZ: LAND_R + 120, heightFn: (x, z) => planetH(x - A.RX, z - A.RZ) });
  terrain(g); pad(g); decor(g); skyDeco();
  // le panneau de bienvenue
  { const x = PL.x - 40, z = PL.z - 7, sgG = new THREE.Group(); sgG.position.set(x, planetH(x, z), z); sgG.rotation.y = Math.PI / 2 - 0.25; g.add(sgG);
    const sg = fancySign(['LUMIBRISE · SPATIOPORT', 'Gravité 0,9 g · air mentholé'], 'labo', 11); sg.position.y = 6.4; sgG.add(sg);
    const postM = new THREE.MeshStandardMaterial({ color: '#c8c0e0', metalness: 0.5, roughness: 0.4 });
    for (const s of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 6, 8), postM); post.position.set(s * 4.8, 3, -0.2); post.castShadow = true; sgG.add(post); }
    A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 1.2 }); }
  return g;
}
function terrain(g) {
  const S = 2 * (LAND_R + 110), N = 180, geo = new THREE.PlaneGeometry(S, S, N, N); geo.rotateX(-Math.PI / 2); geo.translate(PL.x, 0, PL.z);
  const P = geo.attributes.position, col = new Float32Array(P.count * 3), c = new THREE.Color();
  const grass = new THREE.Color('#46c4a6'), grass2 = new THREE.Color('#7fe3c4'), lav = new THREE.Color('#a68be6'), stone = new THREE.Color('#d6cfe8'), sand = new THREE.Color('#f2c6dc'), deep = new THREE.Color('#4a2d82');
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), h = planetH(x, z), r = rr(x, z); P.setY(i, h);
    const n = fbm(x * 0.03 + 7, z * 0.03, 3), m = fbm(x * 0.008, z * 0.008 + 3, 2);
    c.copy(grass).lerp(grass2, smooth(0.35, 0.7, n)).lerp(lav, smooth(0.55, 0.72, m) * 0.85);
    if (r < PAD_R + 4) c.lerp(stone, smooth(PAD_R + 4, PAD_R + 1, r));
    c.lerp(sand, smooth(LAND_R - 30, LAND_R - 8, r)); c.lerp(deep, smooth(LAND_R + 14, LAND_R + 50, r));
    col.set([c.r, c.g, c.b], i * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3)); geo.computeVertexNormals();
  const dt = detailTex.clone(); dt.wrapS = dt.wrapT = THREE.RepeatWrapping; dt.repeat.set(S / 9, S / 9); dt.needsUpdate = true;   // grain peint à la main
  const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, map: dt, roughness: 0.92 })); m.receiveShadow = true; g.add(m);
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
function decor(g) {
  const R = rng(77), free = (x, z) => { const r = rr(x, z); return r > PAD_R + 8 && r < LAND_R - 12 && !(Math.abs(z - PL.z) < 7 && x < PL.x); };
  // des flèches de cristal lumineux (cyan, violet, rose)
  const cols = ['#7affd8', '#b07aff', '#ff8ad8'];
  for (let i = 0; i < 26; i++) {
    const a = R() * TAU, r = LAND_R - 8 - R() * 30, x = PL.x + Math.cos(a) * r, z = PL.z + Math.sin(a) * r, cg = new THREE.Group(); cg.position.set(x, planetH(x, z) - 0.3, z); g.add(cg);
    const col = cols[i % 3], mat = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.55, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.88 });
    const n = 3 + Math.floor(R() * 4);
    for (let k = 0; k < n; k++) { const h = 3 + R() * 9, c = new THREE.Mesh(new THREE.OctahedronGeometry(1, 0), mat); c.scale.set(0.7 + R() * 0.8, h, 0.7 + R() * 0.8); c.position.set((R() - 0.5) * 3, h * 0.55, (R() - 0.5) * 3); c.rotation.set((R() - 0.5) * 0.5, R() * 3, (R() - 0.5) * 0.5); c.castShadow = true; cg.add(c); }
    const gl = glow(cg, 0, 3, 0, col, 9, 0.35); const ph = R() * 6; PS.fx.push((dt, t) => { gl.material.opacity = 0.25 + 0.15 * Math.sin(t * 1.4 + ph); });
    A.REGION.colliders.push({ x: A.RX + x, z: A.RZ + z, r: 2.6 });
  }
  // des arbres-sucettes : tronc torsadé, couronne lumineuse
  for (let i = 0, tries = 0; i < 34 && tries < 400; tries++) {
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
  { const N = 1400, tuft = new THREE.ConeGeometry(0.22, 1.1, 4); tuft.translate(0, 0.5, 0);
    const im = new THREE.InstancedMesh(tuft, new THREE.MeshStandardMaterial({ roughness: 0.8 }), N), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    const tc = ['#2fae8e', '#5fd8b4', '#8fe8cc', '#9a7ee0', '#c49af0'];
    let n = 0; for (let tries = 0; n < N && tries < N * 4; tries++) { const x = PL.x + (R() - 0.5) * 2 * LAND_R, z = PL.z + (R() - 0.5) * 2 * LAND_R, r = rr(x, z); if (r < PAD_R + 4 || r > LAND_R - 18) continue;
      const s = 0.45 + R() * 0.6; e.set((R() - 0.5) * 0.5, R() * TAU, (R() - 0.5) * 0.5); q.setFromEuler(e); M.compose(V3(x, planetH(x, z) - 0.1, z), q, V3(s, s * (0.7 + R() * 0.8), s)); im.setMatrixAt(n, M); im.setColorAt(n, c.set(tc[Math.floor(R() * tc.length)])); n++; }
    im.count = n; im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true; g.add(im); }
  { const N = 260, fl = new THREE.IcosahedronGeometry(0.28, 0); fl.translate(0, 0.35, 0);
    const im = new THREE.InstancedMesh(fl, new THREE.MeshStandardMaterial({ emissive: '#ffffff', emissiveIntensity: 0.35, roughness: 0.4 }), N), M = new THREE.Matrix4(), c = new THREE.Color(), fc = ['#ff8ad8', '#ffd36a', '#7affd8', '#ffffff', '#c89aff'];
    let n = 0; for (let tries = 0; n < N && tries < N * 4; tries++) { const x = PL.x + (R() - 0.5) * 2 * LAND_R, z = PL.z + (R() - 0.5) * 2 * LAND_R, r = rr(x, z); if (r < PAD_R + 5 || r > LAND_R - 20) continue;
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
  return { rocket: PS.rocket, yaw: -1.2, ramp: W(PL.x - 22, PL.z), face: -Math.PI / 2, dust: '#e8d0f0' };
}

/* ---------- mise à jour ---------- */
export function planeteUpdate(dt, p) {
  if (!PS.g) return;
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
  if (!p || p.island !== A.REGION || !inPlanet(p.tpos.x - A.RX)) return null;
  return { t: 'Bienvenue sur Lumibrise !', s: 'La ville et l\'Arène de Krostoss (8e badge) arrivent dans la prochaine étape · la LUMI-1 te ramène sur Terre', at: W(PL.x - 17, PL.z) };
}
