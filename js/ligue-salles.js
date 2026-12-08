/* =====================================================================
   LA LIGUE POKÉMON — les intérieurs
   · la Caverne de la Victoire : un lac souterrain, des rochers à pousser
     (dalles, pont de rochers sur le courant, pont sur le gouffre) et
     trois Topdresseurs aux points de passage ;
   · le Palais : le hall, les quatre salles du Conseil des 4, la salle du
     Maître WiWi sous sa verrière, et le Panthéon.
   Chaque combat est un combat Duo, précédé et suivi d'une cinématique.
   ===================================================================== */
import { THREE, scene, camera, G, TAU, canvasTex, glowTex, monTexture, composer, renderer } from './core.js';
import { EXTRA_LANDS } from './world.js';
import { ROOMS } from './interieurs.js';
import { Sound } from './audio.js';
import { sparkle } from './wild.js';
import { shake } from './feel.js';
import { teamOf, healAll } from './combat-ui.js';
import { startDuoBattle } from './duo.js';
import { loadPolys, poly } from './polyprops.js';
import { BADGES } from './badges.js';
import { ELITES, CONSEIL, MAITRE } from './ligue-equipes.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

let A = null, X = null;                              // l'API d'aventure.js, et les outils partagés par ligue.js
const OY = 300, OZ = -4600;
const RX0 = { victoire: 7000, ligue0: 7400, ligue1: 7700, ligue2: 8000, ligue3: 8300, ligue4: 8600, ligue5: 8900, pantheon: 9200 };
export const CAVE_IN = { room: 'victoire', lx: 0, lz: 88, yaw: Math.PI };       // on entre par la bouche sud
export const CAVE_OUT = { room: 'victoire', lx: 0, lz: -88, yaw: 0 };           // … ou par la bouche nord (retour)
export const HALL_IN = { room: 'ligue0', lx: 0, lz: 24, yaw: Math.PI };
const S = { puz: [], busy: false, whenDefs: [], cool: null, doors: {}, auras: {}, peds: [], chests: [] };

const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t;
const wait = ms => new Promise(r => setTimeout(r, ms));
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function glow(p, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; sp.userData.anim = true; p.add(sp); return sp; }
function bx(p, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; b.castShadow = b.receiveShadow = true; p.add(b); return b; }
function cyl(p, rt, rb, h, m, x, y, z, seg = 12) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; p.add(c); return c; }
const once = f => { let v = null; return () => v || (v = f()); };
const F = () => { try { return A.F() || {}; } catch (e) { return {}; } };
const npc = id => A.ADV.byId && A.ADV.byId[id];
const pseudo = () => { const p = A.P(); return p && p.cfg ? p.cfg.pseudo : 'toi'; };
const say = (name, text) => A.say(name, text.replace(/\{nom\}/g, pseudo()));
const cine = (eye, look, snap) => X.cine(eye, look, snap), endCine = () => X.endCine();

/* ---------- textures ---------- */
const rockTex = once(() => { const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#7a7480'; c.fillRect(0, 0, W, H); const R = rng(3); for (let i = 0; i < 520; i++) { const v = 90 + R() * 80; c.fillStyle = `rgba(${v},${v - 4},${v + 8},${0.18 + R() * 0.3})`; const s = 6 + R() * 30; c.beginPath(); c.ellipse(R() * W, R() * H, s, s * (0.4 + R() * 0.6), R() * 3, 0, TAU); c.fill(); } for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(20,18,28,${0.2 + R() * 0.3})`; c.lineWidth = 1 + R() * 2; c.beginPath(); let x = R() * W, y = R() * H; c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += (R() - 0.5) * 50; y += (R() - 0.5) * 50; c.lineTo(x, y); } c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const flowTex = once(() => { const t = canvasTex(256, 128, (c, W, H) => { c.fillStyle = '#1f6f9a'; c.fillRect(0, 0, W, H); const R = rng(8); for (let i = 0; i < 120; i++) { c.fillStyle = `rgba(190,240,255,${0.08 + R() * 0.22})`; c.fillRect(R() * W, R() * H, 20 + R() * 60, 1.5 + R() * 3); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const fallTex = once(() => { const t = canvasTex(128, 256, (c, W, H) => { c.fillStyle = '#9fd8f4'; c.fillRect(0, 0, W, H); const R = rng(9); for (let i = 0; i < 170; i++) { c.fillStyle = `rgba(255,255,255,${0.25 + R() * 0.6})`; c.fillRect(R() * W, R() * H, 2 + R() * 5, 20 + R() * 70); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const texR = (src, rx, ry) => { const t = src.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; };

/* =====================================================================
   UNE SALLE : des aires praticables (dalles, rampes, disques), chacune à sa hauteur
   ===================================================================== */
const inA = (a, x, z) => a.c ? Math.hypot(x - a.c[0], z - a.c[1]) <= a.c[2] : x >= a.r[0] && x <= a.r[1] && z >= a.r[2] && z <= a.r[3];
const hA = (a, z) => a.hz ? a.hz[0] + (a.hz[1] - a.hz[0]) * (z - a.r[2]) / (a.r[3] - a.r[2]) : (a.h || 0);
function mkRoom(id, name, def) {
  const ox = RX0[id], oz = OZ, g = new THREE.Group(); g.position.set(ox, OY, oz); g.visible = false; scene.add(g);
  const areas = def.areas;
  const inAny = (x, z) => { for (const a of areas) if (a.on !== false && inA(a, x, z)) return true; return false; };
  const hAt = (x, z) => { let h = -1e9; for (const a of areas) if (a.on !== false && inA(a, x, z)) h = Math.max(h, hA(a, z)); return h < -1e8 ? 0 : h; };
  const walk = (x, z) => inAny(x, z) && inAny(x + 0.4, z) && inAny(x - 0.4, z) && inAny(x, z + 0.4) && inAny(x, z - 0.4);
  const room = {
    id, name, interior: true, dark: def.dark !== false, cave: !!def.cave, noFrontExit: true, music: def.music || 'grotte', biome: 'interieur', x: ox, z: oz, y: OY, w: 200, d: 240, limX: def.lim ? def.lim[0] : 70, limZ: def.lim ? def.lim[1] : 110, group: g,
    colliders: [], boxes: [], islets: [], shape: {}, spawns: [], noItems: true, patches: [], camPitch: def.cam ? def.cam[0] : 0.6, camDist: def.cam ? def.cam[1] : 15,
    heightFn: (x, z) => OY + hAt(x - ox, z - oz), blocked: (x, z) => !walk(x - ox, z - oz) || room.boxes.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1), walk: (x, z) => walk(x - ox, z - oz), walkable: (x, z) => walk(x - ox, z - oz),
    toWorld: (lx, lz) => new THREE.Vector3(ox + lx, OY + hAt(lx, lz), oz + lz), links: [], entry: { x: ox + def.spawn[0], z: oz + def.spawn[1] }, spawnYaw: def.yaw ?? Math.PI, fx: [], areas, hAt, inAny,
  };
  room.solid = (x, z, w, d) => { const b = { x0: ox + x - w / 2, x1: ox + x + w / 2, z0: oz + z - d / 2, z1: oz + z + d / 2 }; room.boxes.push(b); return b; };
  room.unsolid = b => { const i = room.boxes.indexOf(b); if (i >= 0) room.boxes.splice(i, 1); };
  room.col = (x, z, r) => room.colliders.push({ x: ox + x, z: oz + z, r });
  room.link = (x, z, r, o) => room.links.push({ x: ox + x, z: oz + z, r, ...o });
  EXTRA_LANDS.push(room); ROOMS[id] = room;
  return room;
}
/** fusionne les maillages fixes qui partagent un matériau (à appeler avant de poser ce qui s'anime) */
function mergeStatic(g) {
  const by = new Map();
  for (const o of g.children) { if (!o.isMesh || o.isInstancedMesh || o.userData.anim || Array.isArray(o.material)) continue; const k = o.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const geos = list.map(m => { m.updateMatrix(); let geo = m.geometry.clone().applyMatrix4(m.matrix); for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(k)) geo.deleteAttribute(k); if (!geo.index) { const n = geo.attributes.position.count, idx = new Uint32Array(n); for (let i = 0; i < n; i++) idx[i] = i; geo.setIndex(new THREE.BufferAttribute(idx, 1)); } return geo; });
    const merged = mergeGeometries(geos, false); if (!merged) continue;
    const mm = new THREE.Mesh(merged, list[0].material); mm.castShadow = list.some(m => m.castShadow); mm.receiveShadow = true; mm.userData = { ...list[0].userData }; g.add(mm);
    for (const m of list) { g.remove(m); m.geometry.dispose(); }
    geos.forEach(x => x.dispose());
  }
}
const spot = (room, lx, lz, prompt, act, r) => { const s = { x: room.x + lx, z: room.z + lz, prompt, act, lines: [] }; if (r) s.r = r; A.ADV.signs.push(s); return s; };
/** déplacement immédiat dans une salle (pendant un fondu) */
function putIn(id, lx, lz, yaw = Math.PI) { const p = A.P(), room = ROOMS[id]; A.setRoom(p, room); p.tpos.copy(room.toWorld(lx, lz)); p.tvy = 0; p.tyaw = yaw; p.camYaw = 0; p.camPitch = room.camPitch; p.camDist = room.camDist; A.X().snapCam && A.X().snapCam(); }

/* =====================================================================
   LA CAVERNE DE LA VICTOIRE
   ===================================================================== */
const PITS = { P1: [-2.3, 2.3, 17.4, 22], P2: [-2.3, 2.3, 12.8, 17.4], P3: [-2.3, 2.3, -34.6, -30], P4: [-2.3, 2.3, -39.2, -34.6], P5: [-2.3, 2.3, -43.8, -39.2] };
const RR = 1.45;                                     // rayon d'un rocher
function buildCave() {
  const AR = {
    top0: { r: [-6, 6, 84, 94], h: 4 }, ramp0: { r: [-3.6, 3.6, 70, 84], hz: [0, 4] },
    A: { r: [-16, 16, 52, 70], h: 0 }, B: { r: [-3.2, 3.2, 38, 52], h: 0 }, C: { r: [-20, 20, 22, 38], h: 0 },
    P1: { r: PITS.P1, h: 0, on: false, pit: true }, P2: { r: PITS.P2, h: 0, on: false, pit: true },
    D: { r: [-20, 20, -2, 12.8], h: 0 }, E: { r: [-3.2, 3.2, -14, -2], h: 0 }, Fz: { r: [-22, 22, -30, -14], h: 0 },
    P3: { r: PITS.P3, h: 0, on: false, pit: true }, P4: { r: PITS.P4, h: 0, on: false, pit: true }, P5: { r: PITS.P5, h: 0, on: false, pit: true },
    H: { r: [-22, 22, -66, -43.8], h: 0 }, ramp1: { r: [-3.6, 3.6, -84, -66], hz: [5, 0] }, top1: { r: [-6, 6, -94, -84], h: 5 },
  };
  const room = mkRoom('victoire', 'Caverne de la Victoire', { areas: Object.values(AR), spawn: [0, 88], cave: true, music: 'grotte', cam: [0.62, 16], lim: [70, 125] });
  const g = room.group, R = rng(77), WY = -2.6;
  room.AR = AR;
  room.link(0, 93, 1.6, { out: 'victoireA' }); room.link(0, -93, 1.6, { out: 'victoireB' });
  const rock = new THREE.MeshStandardMaterial({ map: texR(rockTex(), 3, 3), color: '#8e889a', roughness: 1 }), rockTop = new THREE.MeshStandardMaterial({ map: texR(rockTex(), 4, 4), color: '#a9a2b4', roughness: 0.95 }), rockDk = M('#4a4556', { roughness: 1 });
  const pitName = a => Object.keys(AR).find(k => AR[k] === a);
  const solidAt = (x, z) => Object.values(AR).some(a => inA(a, x, z));
  // --- les dalles de roche, leurs rebords irréguliers et leurs piliers plongeant dans le lac ---
  for (const a of Object.values(AR)) {
    if (a.pit) continue;
    const [x0, x1, z0, z1] = a.r, w = x1 - x0, d = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (a.hz) { const dh = a.hz[1] - a.hz[0], len = Math.hypot(d, dh), m = bx(g, w, 1.6, len, rockTop, cx, (a.hz[0] + a.hz[1]) / 2 - 0.8, cz); m.rotation.x = -Math.atan2(dh, d); bx(g, w + 1.6, 9, d, rock, cx, Math.min(a.hz[0], a.hz[1]) - 5.2, cz);
      for (let z = z0 + 1; z < z1; z += 2.4) for (const s of [-1, 1]) { const r = 0.7 + R() * 0.6, m2 = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rock); m2.position.set(cx + s * (w / 2 + 0.3), hA(a, z) + r * 0.2, z); m2.rotation.set(R() * 3, R() * 3, 0); g.add(m2); }
      continue; }
    bx(g, w, 3, d, rockTop, cx, a.h - 1.5, cz);
    const edge = (ax, az, bx2, bz, nx, nz) => { const L = Math.hypot(bx2 - ax, bz - az), n = Math.max(1, Math.round(L / 2.3));
      for (let i = 0; i <= n; i++) { const t = i / n, px = ax + (bx2 - ax) * t, pz = az + (bz - az) * t; if (solidAt(px + nx * 1.3, pz + nz * 1.3)) continue;
        const r = 1.1 + R() * 0.9, m2 = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rock); m2.position.set(px + nx * 0.35, a.h - 0.75 - R() * 0.5, pz + nz * 0.35); m2.rotation.set(R() * 3, R() * 3, R() * 3); m2.scale.y = 0.8; g.add(m2);
        if (i % 3 === 1) { const h = 7 + R() * 4, c2 = cyl(g, 1.5 + R(), 0.8 + R() * 0.6, h, rock, px - nx * 0.6, a.h - 2.4 - h / 2, pz - nz * 0.6, 7); c2.rotation.y = R() * 3; } } };
    edge(x0, z0, x1, z0, 0, -1); edge(x0, z1, x1, z1, 0, 1); edge(x0, z0, x0, z1, -1, 0); edge(x1, z0, x1, z1, 1, 0);
  }
  // --- les poutres de pierre des deux vieux ponts (les trous entre elles attendent des rochers) ---
  for (const [za, zb] of [[12.8, 22], [-43.8, -30]]) for (const s of [-1, 1]) { bx(g, 0.9, 1.1, zb - za + 0.6, rockDk, s * 2.85, -0.55, (za + zb) / 2); for (let z = za; z <= zb + 0.01; z += 4.6) bx(g, 6.6, 0.8, 0.5, rockDk, 0, -1.3, z); }
  // --- la voûte, la paroi, les stalactites et les stalagmites ---
  { const wallM = new THREE.MeshStandardMaterial({ map: texR(rockTex(), 14, 4), color: '#5e586c', roughness: 1, side: THREE.BackSide });
    const shell = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 90, 48, 1, true), wallM); shell.scale.set(64, 1, 128); shell.position.y = -8; g.add(shell);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 14, 0, TAU, 0, Math.PI / 2), wallM); dome.scale.set(64, 20, 128); dome.position.y = 36.9; g.add(dome);
    for (let i = 0; i < 110; i++) { const a = R() * TAU, k = Math.sqrt(R()), x = Math.cos(a) * 58 * k, z = Math.sin(a) * 120 * k, h = 5 + R() * 15, top = 37 + 19 * Math.sqrt(Math.max(0, 1 - (x / 64) ** 2 - (z / 128) ** 2)); const c = new THREE.Mesh(new THREE.ConeGeometry(0.9 + R() * 2.2, h, 6), rockDk); c.rotation.x = Math.PI; c.position.set(x, top - h / 2 - 0.5, z); g.add(c); }
    for (let i = 0; i < 90; i++) { const x = (R() - 0.5) * 116, z = (R() - 0.5) * 236; if (solidAt(x, z) || solidAt(x + 3, z) || solidAt(x - 3, z) || solidAt(x, z + 3) || solidAt(x, z - 3) || (z < -29 && z > -45)) continue; const h = 3 + R() * 9; const c = new THREE.Mesh(new THREE.ConeGeometry(0.8 + R() * 1.6, h, 6), i % 3 ? rock : rockDk); c.position.set(x, WY + h / 2 - 0.6, z); g.add(c); } }
  // --- le portail de pierre (énigme des dalles) et son mur ---
  for (const s of [-1, 1]) { bx(g, 12.8, 7, 2.2, rock, s * 9.6, 3.5, 51); for (let x = 4.2; x < 16; x += 2.6) { const m2 = new THREE.Mesh(new THREE.DodecahedronGeometry(1.2 + R() * 0.5, 0), rockDk); m2.position.set(s * x, 7.2, 51 + (R() - 0.5) * 0.5); m2.rotation.set(R() * 3, R() * 3, 0); g.add(m2); } room.solid(s * 9.7, 51, 13, 2.4); }
  mergeStatic(g);
  // --- l'eau : le lac souterrain, le courant, le gouffre et ses cascades ---
  const lakeM = new THREE.MeshStandardMaterial({ color: '#12384e', roughness: 0.25, metalness: 0.2, transparent: true, opacity: 0.93 });
  for (const [za, zb] of [[-30, 130], [-130, -43.8]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(132, zb - za).rotateX(-Math.PI / 2), lakeM); m.position.set(0, WY, (za + zb) / 2); m.receiveShadow = true; g.add(m); }
  const ft = texR(flowTex(), 8, 1), cur = new THREE.Mesh(new THREE.PlaneGeometry(132, 9.2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.3, transparent: true, opacity: 0.9, emissive: '#2a8ab8', emissiveIntensity: 0.25 })); cur.position.set(0, WY + 0.06, 17.4); g.add(cur);
  const wt = texR(fallTex(), 10, 3), fallM = new THREE.MeshBasicMaterial({ map: wt, color: '#6f9fc4', transparent: true, opacity: 0.6, depthWrite: false });
  { const f1 = new THREE.Mesh(new THREE.PlaneGeometry(132, 46), fallM); f1.position.set(0, WY - 23, -43.75); f1.userData.noToon = true; g.add(f1);
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(132, 46), fallM); f2.rotation.y = Math.PI; f2.position.set(0, WY - 23, -30.05); f2.userData.noToon = true; g.add(f2);
    const ab = new THREE.Mesh(new THREE.PlaneGeometry(132, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#04070d' })); ab.position.set(0, -48, -36.9); ab.userData.noToon = true; g.add(ab);
    for (let i = 0; i < 9; i++) glow(g, -52 + i * 13, -14 - (i % 3) * 7, -36.9, i % 2 ? '#8fd8ff' : '#b8a8ff', 26, 0.16);
    for (let i = 0; i < 12; i++) glow(g, -55 + i * 10, WY + 0.6, -44.4, '#e8f8ff', 5, 0.35); }
  // la grande cascade de la paroi ouest, qui nourrit le courant
  const wt2 = texR(fallTex(), 2, 3), fall2 = new THREE.Mesh(new THREE.PlaneGeometry(12, 34), new THREE.MeshBasicMaterial({ map: wt2, color: '#a8cfe6', transparent: true, opacity: 0.85, depthWrite: false })); fall2.rotation.y = Math.PI / 2; fall2.position.set(-58.5, WY + 17, 17.4); fall2.userData.noToon = true; g.add(fall2);
  for (let i = 0; i < 5; i++) glow(g, -57, WY + 0.8, 13.4 + i * 2, '#e8f8ff', 7, 0.5);
  room.fx.push(t => { ft.offset.x = -t * 0.22; wt.offset.y = t * 0.9; wt2.offset.y = t * 1.1; });
  // --- les cristaux (leur lumière remplace le jour) et les vers luisants de la voûte ---
  const cryst = (x, z, col, y = 0, k = 1, light = 0) => { const m = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 0.9, roughness: 0.25, metalness: 0.1, transparent: true, opacity: 0.92 });
    for (let i = 0; i < 4; i++) { const h = (1.6 + R() * 2.4) * k, c = new THREE.Mesh(new THREE.OctahedronGeometry(0.5 * k, 0), m); c.scale.set(1, h, 1); c.position.set(x + (R() - 0.5) * 1.6 * k, y + h * 0.4, z + (R() - 0.5) * 1.6 * k); c.rotation.set((R() - 0.5) * 0.7, R() * 3, (R() - 0.5) * 0.7); c.userData.noToon = true; g.add(c); }
    glow(g, x, y + 1.6 * k, z, col, 9 * k, 0.5); if (light) { const l = new THREE.PointLight(col, light, 46, 1.4); l.position.set(x, y + 3.5, z); g.add(l); } };
  const CR = ['#5ad8ff', '#b07aff', '#ff7ad8', '#7affc8'];
  [[-14, 68, 0, 0, 1, 190], [14, 54, 1, 0, 1, 0], [-18, 36, 2, 0, 1.1, 190], [18, 24, 0, 0, 1, 170], [-18, 10, 3, 0, 1, 0], [17, 0, 1, 0, 1.2, 190], [-20, -16, 0, 0, 1, 190], [20, -28, 2, 0, 1, 170], [-20, -46, 3, 0, 1.2, 190], [18, -62, 0, 0, 1, 190], [-5, -92, 1, 5, 0.8, 0], [5, 86, 3, 4, 0.8, 0]]
    .forEach(([x, z, c, y, k, l]) => { cryst(x, z, CR[c], y, k, l); room.col(x, z, 1.3 * k); });
  for (let i = 0; i < 26; i++) { const x = (R() - 0.5) * 112, z = (R() - 0.5) * 230; if (solidAt(x, z) || (z < -29 && z > -45)) continue; cryst(x, z, CR[i % 4], WY + 0.2, 0.9 + R() * 1.4, 0); }
  { const n = 420, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = R() * TAU, k = Math.sqrt(R()), x = Math.cos(a) * 60 * k, z = Math.sin(a) * 122 * k; pos[i * 3] = x; pos[i * 3 + 1] = 35 + 19 * Math.sqrt(Math.max(0, 1 - (x / 64) ** 2 - (z / 128) ** 2)) - 1.2; pos[i * 3 + 2] = z; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#9ff0ff', size: 0.7, map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); pts.userData.noToon = true; g.add(pts); }
  g.add(new THREE.HemisphereLight('#7a9ad8', '#2a2440', 1.5));
  // le jour, aux deux bouches
  for (const [z, y] of [[96, 4], [-96, 5]]) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(13, 12), new THREE.MeshBasicMaterial({ color: '#fff6d8' })); pl.position.set(0, y + 5.5, z); if (z > 0) pl.rotation.y = Math.PI; pl.userData.noToon = true; g.add(pl); glow(g, 0, y + 5, z - Math.sign(z) * 1.5, '#fff2c0', 34, 0.7); const l = new THREE.PointLight('#ffe9b0', 40, 60, 1.4); l.position.set(0, y + 6, z - Math.sign(z) * 5); g.add(l);
    for (const s of [-1, 1]) { const m2 = new THREE.Mesh(new THREE.DodecahedronGeometry(4.2, 0), rock); m2.position.set(s * 9.4, y + 3, z - Math.sign(z) * 1.2); m2.scale.y = 2; g.add(m2); room.solid(s * 9, z - Math.sign(z) * 1.2, 6, 6); } const top = new THREE.Mesh(new THREE.DodecahedronGeometry(5, 0), rock); top.position.set(0, y + 14.5, z - Math.sign(z) * 1.2); top.scale.set(2.4, 0.9, 1); g.add(top); }
  // --- les torches aux points de passage ---
  for (const [x, z] of [[-4.6, 53.5], [4.6, 53.5], [-4.6, -3.5], [4.6, -3.5], [-5, -64.5], [5, -64.5]]) { const t = poly('lg_torche', { h: 3.2 }); t.position.set(x, 0, z); g.add(t); const fl = [glow(g, x, 3.5, z, '#ffd070', 2.6, 0.9), glow(g, x, 3.9, z, '#ff7a2a', 1.7, 0.8)]; room.fx.push(tt => { const k = 1 + 0.12 * Math.sin(tt * 9 + x + z); fl[0].scale.setScalar(2.6 * k); fl[1].scale.setScalar(1.7 * k); }); room.col(x, z, 0.6); }
  for (const [x, z] of [[0, 55], [0, -1], [0, -62]]) { const l = new THREE.PointLight('#ffb060', 55, 30, 1.5); l.position.set(x, 4.6, z); g.add(l); }
  cavePuzzles(room, rock, rockDk);
  caveChests(room);
  S.cave = room;
}

/* ---------- les rochers à pousser ---------- */
function mkRock(g, x, z) { const m = new THREE.Mesh(new THREE.DodecahedronGeometry(RR, 1), new THREE.MeshStandardMaterial({ map: rockTex(), color: '#cfc6b4', roughness: 0.85 })); m.position.set(x, RR * 0.92, z); m.castShadow = true; m.userData.anim = true; g.add(m); return m; }
function cavePuzzles(room, rock, rockDk) {
  const g = room.group, AR = room.AR, f0 = F() || {};
  const goldM = () => M('#c9a04a', { metalness: 0.6, roughness: 0.3, emissive: '#ffcf5a', emissiveIntensity: 0.15 });
  const lever = (x, z, P) => { const lv = new THREE.Group(); lv.position.set(x, 0, z); g.add(lv); bx(lv, 1.2, 0.6, 1.2, rockDk, 0, 0.3, 0); const st = cyl(lv, 0.1, 0.1, 1.8, M('#8a5a32'), 0, 1.3, 0, 8); st.rotation.z = 0.5; const kn = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 8), M('#e3350d', { emissive: '#e3350d', emissiveIntensity: 0.5 })); kn.position.set(0, 0.95, 0); st.add(kn); room.solid(x, z, 1.4, 1.4);
    spot(room, x, z + 1.3, 'Actionner le levier (remettre les rochers)', async () => { if (P.done) return say(null, 'Le levier fait « clic »… mais l\'énigme est déjà résolue.'); st.rotation.z = -0.5; setTimeout(() => { st.rotation.z = 0.5; }, 600); P.reset(); Sound.sfx && Sound.sfx('door', 0.5); await say(null, 'Grrrrr… Les rochers reviennent à leur place.'); }); };
  const stele = (x, z, lines) => { bx(g, 2.2, 2.6, 0.5, rockDk, x, 1.3, z); const pl = bx(g, 1.8, 1.5, 0.1, goldM(), x, 1.5, z + 0.3); pl.userData.anim = true; room.solid(x, z, 2.4, 0.9); spot(room, x, z + 1.2, 'Lire la stèle', async () => { for (const l of lines) await say(null, l); }); };
  /* un jeu de rochers : bounds = aires où ils roulent ; plates = dalles à enfoncer ; pits = trous à combler, dans l'ordre (du plus proche au plus loin) */
  const mk = def => {
    const P = { ...def, done: false, rocks: [], pushT: 0 };
    P.rocks = def.start.map(([x, z]) => ({ x, z, m: mkRock(g, x, z), locked: false, fall: null }));
    const lane = def.pits ? { x: 0, zs: def.pits.map(k => PITS[k]) } : null;
    const obst = def.obst || [];
    obst.forEach(([x, z, r]) => { const h = 4 + r * 2, c = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), rock); c.position.set(x, h / 2 - 0.2, z); c.castShadow = true; g.add(c); room.col(x, z, r * 0.8); });
    const inB = (x, z) => def.bounds.some(([x0, x1, z0, z1]) => x >= x0 + RR * 0.9 && x <= x1 - RR * 0.9 && z >= z0 + RR * 0.9 && z <= z1 - RR * 0.9);
    const nextPit = () => lane ? def.pits.find(k => AR[k].on === false) : null;
    const inLane = (x, z) => { if (!lane) return false; const np = nextPit(); if (!np) return false; const far = PITS[np][2]; return Math.abs(x - lane.x) < 1.0 && z < def.laneFrom + RR && z > far + 0.4; };
    P.free = (x, z, self) => {
      if (!inB(x, z) && !inLane(x, z)) return false;
      for (const o of P.rocks) if (o !== self && !o.fall && Math.hypot(o.x - x, o.z - z) < RR * 2) return false;
      for (const [ox, oz, r] of obst) if (Math.hypot(ox - x, oz - z) < RR + r * 0.8) return false;
      for (const b of room.boxes) if (x + room.x > b.x0 - RR * 0.8 && x + room.x < b.x1 + RR * 0.8 && z + room.z > b.z0 - RR * 0.8 && z + room.z < b.z1 + RR * 0.8) return false;
      return true; };
    P.plateObjs = (def.plates || []).map(([x, z]) => { const m = cyl(g, 1.75, 1.85, 0.06, goldM(), x, 0.03, z, 24); m.userData.anim = true; const ring = new THREE.Mesh(new THREE.RingGeometry(1.85, 2.1, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0.6 })); ring.position.set(x, 0.07, z); ring.userData.noToon = true; g.add(ring); return { x, z, m, taken: false }; });
    // la rainure qui mène aux trous (un indice gravé dans le sol)
    if (lane) { const zs = def.laneFrom, m = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 9).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0.35 })); m.position.set(0, 0.03, zs + 4.5); m.userData.noToon = true; g.add(m); for (let i = 0; i < 3; i++) { const ar = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.9, 3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0.55 })); ar.position.set(0, 0.05, zs + 1.2 + i * 2.6); ar.scale.y = 0.05; ar.userData.noToon = true; g.add(ar); } }
    const fill = (k, r, instant) => { const [x0, x1, z0, z1] = PITS[k], cx = (x0 + x1) / 2, cz = (z0 + z1) / 2; AR[k].on = true; r.locked = true; r.x = cx; r.z = cz; r.fall = { t: instant ? 1 : 0, y0: r.m.position.y, cz, cx }; if (instant) { r.m.position.set(cx, -1.05, cz); r.m.scale.set(1.5, 0.72, 1.5); } };
    P.solveNow = () => { P.done = true; if (lane) def.pits.forEach((k, i) => fill(k, P.rocks[i], true)); P.plateObjs.forEach((pl, i) => { pl.taken = true; pl.m.material.emissiveIntensity = 1; const r = P.rocks[i]; r.locked = true; r.x = pl.x; r.z = pl.z; r.m.position.set(pl.x, RR * 0.92, pl.z); }); def.onDone && def.onDone(true); };
    P.unsolve = () => { P.done = false; if (lane) def.pits.forEach(k => { AR[k].on = false; }); P.plateObjs.forEach(pl => { pl.taken = false; pl.m.material.emissiveIntensity = 0.15; }); P.rocks.forEach((r, i) => { r.locked = false; r.fall = null; r.x = def.start[i][0]; r.z = def.start[i][1]; r.m.scale.set(1, 1, 1); r.m.position.set(r.x, RR * 0.92, r.z); }); def.onUndo && def.onUndo(); };
    P.reset = () => { P.rocks.forEach((r, i) => { if (r.locked) return; r.x = def.start[i][0]; r.z = def.start[i][1]; r.m.position.set(r.x, RR * 0.92, r.z); }); };
    P.update = (dt, lx, lz, p) => {
      for (const r of P.rocks) {
        if (r.fall) { if (r.fall.t < 1) { r.fall.t = Math.min(1, r.fall.t + dt * 2.2); const e = r.fall.t * r.fall.t; r.m.position.set(lerp(r.m.position.x, r.fall.cx, 0.3), lerp(r.fall.y0, -1.05, e), lerp(r.m.position.z, r.fall.cz, 0.3)); r.m.scale.set(1 + 0.5 * e, 1 - 0.28 * e, 1 + 0.5 * e); if (r.fall.t >= 1) { Sound.sfx && Sound.sfx('drop', 0.8); shake(0.45); sparkle(V3(room.x + r.fall.cx, OY + 0.3, room.z + r.fall.cz), 1.6, def.splash || '#bfe9ff', 22, 3.2); } } continue; }
        const dx = r.x - lx, dz = r.z - lz, d = Math.hypot(dx, dz), need = RR + 0.5;
        if (d < need) {
          let moved = false;
          if (!r.locked && !P.done) {
            const ax = Math.abs(dx) > Math.abs(dz), pen = need - Math.abs(ax ? dx : dz); let nx = r.x + (ax ? Math.sign(dx) * pen : 0), nz = r.z + (ax ? 0 : Math.sign(dz) * pen);
            if (lane && !ax && inLane(nx, nz) && !inB(nx, nz)) nx = lerp(nx, lane.x, 0.25);
            else if (lane && !ax && dz < 0 && Math.abs(nx - lane.x) < 2.6 && nz < def.laneFrom + 7 && nextPit()) { const cx = lerp(nx, lane.x, 0.14); if (P.free(cx, nz, r)) nx = cx; }   // poussé vers le trou, même de travers : le rocher glisse vers la rainure (sinon il butait au bord, à un mètre du but)                // dans la rainure, le rocher se centre tout seul
            if (P.free(nx, nz, r)) { r.m.rotation[ax ? 'z' : 'x'] += (ax ? -Math.sign(dx) : Math.sign(dz)) * pen / RR; r.x = nx; r.z = nz; r.m.position.set(nx, RR * 0.92, nz); moved = true; if ((P.pushT -= dt) <= 0) { P.pushT = 0.35; Sound.sfx && Sound.sfx('step', 0.3); } }
          }
          if (!moved) { const k = need / (d || 0.001); p.tpos.x = room.x + r.x - dx * k; p.tpos.z = room.z + r.z - dz * k; }
        }
        if (r.locked || P.done) continue;
        for (const pl of P.plateObjs) if (!pl.taken && Math.hypot(pl.x - r.x, pl.z - r.z) < 0.95) { pl.taken = true; r.locked = true; r.x = pl.x; r.z = pl.z; r.m.position.set(pl.x, RR * 0.86, pl.z); pl.m.material.emissiveIntensity = 1; Sound.sfx && Sound.sfx('confirm', 0.6); sparkle(V3(room.x + pl.x, OY + 1, room.z + pl.z), 1.4, '#ffe36a', 16, 2.4); }
        const np = nextPit(); if (np && Math.abs(r.x - lane.x) < 1.05) { const z1 = PITS[np][3]; if (r.z < z1 - 0.4) fill(np, r, false); }   // dès que le rocher a basculé au-delà du bord
      }
      if (!P.done && ((P.plateObjs.length && P.plateObjs.every(pl => pl.taken)) || (lane && !nextPit()))) { P.done = true; const f = F(); f[def.flag] = true; def.onDone && def.onDone(false); A.X().saveGame(); }
    };
    S.puz.push(P); return P;
  };
  // 1. les deux dalles dorées : la porte de pierre s'ouvre
  const slab = bx(g, 6.6, 7, 1.7, new THREE.MeshStandardMaterial({ map: texR(rockTex(), 1, 1), color: '#b5a88e', roughness: 0.85 }), 0, 3.5, 51); slab.userData.anim = true;
  const em = new THREE.Mesh(new THREE.OctahedronGeometry(0.8, 0), M('#d9c9a8', { emissive: '#ffcf5a', emissiveIntensity: 0.6, metalness: 0.5 })); em.position.set(0, 0.8, 0.95); em.scale.y = 1.4; slab.add(em);
  const gate = room.solid(0, 51, 6.8, 2.4); let slabT = -1;
  mk({ flag: 'puzV1', start: [[-5, 63], [7, 60]], plates: [[-11, 56.2], [11, 56.2]], bounds: [AR.A.r], obst: [[-11, 62.2, 1], [3.5, 56, 0.9]],
    onUndo: () => { slabT = -1; slab.position.y = 3.5; if (!room.boxes.includes(gate)) room.boxes.push(gate); },
    onDone: instant => { room.unsolid(gate); if (instant) slab.position.y = -3.6; else { slabT = 0; Sound.sfx && Sound.sfx('door', 0.8); shake(0.5); A.X().toast('🪨 Clac ! Les deux dalles sont enfoncées : la porte de pierre s\'ouvre !', 4200); } } });
  room.fx.push(() => { if (slabT >= 0 && slabT < 1) { slabT = Math.min(1, slabT + 0.012); slab.position.y = 3.5 - slabT * 7.1; } });
  lever(-14, 67.5, S.puz[0]); stele(9, 67.3, ['« Seul celui qui déplace les montagnes franchira la Caverne de la Victoire. »', 'Marche contre un rocher pour le faire rouler. Pousse les deux rochers sur les dalles dorées.', 'Un rocher coincé ? Le levier, à gauche, les remet tous à leur place.']);
  // 2. le courant : deux rochers dans les trous du vieux pont
  mk({ flag: 'puzV2', start: [[-10, 30], [9, 33]], pits: ['P1', 'P2'], laneFrom: 22, bounds: [AR.C.r], obst: [[-4, 26.5, 0.9]], splash: '#bfe9ff',
    onDone: instant => { if (!instant) A.X().toast('🌊 Les rochers ont comblé le vieux pont : le courant se traverse à pied sec !', 4200); } });
  lever(17.5, 35.5, S.puz[1]); stele(-17, 35.5, ['« Le courant emporte tout… sauf la pierre. »', 'Le pont est percé de deux trous. Pousse un rocher le long de la rainure dorée : il tombera dans le premier trou et te fera un passage.']);
  // 3. le gouffre : trois rochers, trois trous
  mk({ flag: 'puzV3', start: [[-14, -20], [12, -18], [4, -25]], pits: ['P3', 'P4', 'P5'], laneFrom: -30, bounds: [AR.Fz.r], obst: [[-6, -21.4, 1], [8, -21.5, 0.9], [-12, -26, 0.8]], splash: '#d8c8ff',
    onDone: instant => { if (!instant) A.X().toast('🕳️ Trois rochers, trois trous : le pont du gouffre est rebâti !', 4200); } });
  lever(19.5, -16.5, S.puz[2]); stele(-19, -16.5, ['« Ne regarde pas en bas. »', 'Trois trous dans le pont du gouffre, trois rochers. Les stalagmites barrent la route : contourne-les en poussant dans le bon ordre.']);
}
/* ---------- quelques coffres dans les recoins ---------- */
function caveChests(room) {
  const g = room.group, wood = M('#7a4a22'), gold = M('#e6bd52', { metalness: 0.4, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.4 });
  const NAMES = { guerison: 'Guérison', rappel: 'Rappel', potion_max: 'Potion Max', huile_max: 'Huile Max', pp_plus: 'PP Plus' };
  [['cofV1', 14.5, 68, 'guerison', 2], ['cofV2', 18, 2, 'rappel', 3], ['cofV3', -20, -28, 'potion_max', 3], ['cofV4', 20, -64, 'huile_max', 2], ['cofV5', -20, -64, 'pp_plus', 1]].forEach(([flag, x, z, id, n]) => {
    const c = new THREE.Group(); c.position.set(x, 0, z); g.add(c); bx(c, 1.5, 0.9, 1, wood, 0, 0.45, 0); const lid = bx(c, 1.56, 0.4, 1.06, wood, 0, 1.05, 0); bx(c, 0.3, 0.5, 0.1, gold, 0, 0.8, 0.52); bx(c, 1.6, 0.12, 1.1, gold, 0, 0.9, 0);
    const gl = glow(c, 0, 1.2, 0, '#ffe36a', 3.4, 0.5); room.solid(x, z, 1.7, 1.2);
    const open = () => { lid.rotation.x = -1.1; lid.position.set(0, 1.3, -0.45); gl.visible = false; };
    const close = () => { lid.rotation.x = 0; lid.position.set(0, 1.05, 0); gl.visible = true; }; S.chests.push({ flag, open, close });
    spot(room, x, z + 1.1, 'Ouvrir le coffre', async () => { const f = F(); if (f[flag]) return say(null, 'Le coffre est vide.'); f[flag] = true; open(); const p = A.P(); p.items[id] = (p.items[id] || 0) + n; Sound.item ? Sound.item() : (Sound.jingle && Sound.jingle('item')); await say(null, `Tu trouves ${n} × ${NAMES[id]} !`); A.X().saveGame(); });
  });
}

/* =====================================================================
   LE PALAIS DE LA LIGUE
   ===================================================================== */
const TH = {
  feu: { main: '#ff7a2a', dim: '#5a1c08', hemi: ['#ffc8a0', '#3a1408'], floor: ['#3b2824', '#c9683a'], flame: ['#fff1a8', '#ffb02e', '#ff5a1a'], wall: '#5a3a30', next: 'le deuxième étage' },
  eau: { main: '#3ab8ff', dim: '#0a2a5a', hemi: ['#b8dcff', '#081a3a'], floor: ['#20304a', '#5aa8e0'], flame: ['#e8fbff', '#7ad8ff', '#2a8aff'], wall: '#2c4468', next: 'le troisième étage' },
  sable: { main: '#e8b85a', dim: '#5a3c12', hemi: ['#ffe2b0', '#3a2a10'], floor: ['#4c3c28', '#d8b070'], flame: ['#fff6c8', '#ffd060', '#e09020'], wall: '#6a5436', next: 'le quatrième étage' },
  ciel: { main: '#9fd4ff', dim: '#4a7ab8', hemi: ['#f4faff', '#9ab8e4'], floor: ['#7e9ac4', '#e8f4ff'], flame: ['#ffffff', '#cfeaff', '#8ac4ff'], wall: '#c8d8ec', next: 'la salle du Maître' },
  hall: { main: '#ffd77a', dim: '#5a4010', hemi: ['#fff0d0', '#3a3020'], floor: ['#efe8da', '#b8323a'], flame: ['#fff1a8', '#ffb02e', '#ff5a1a'], wall: '#8a8272' },
  maitre: { main: '#b07aff', dim: '#2a1450', hemi: ['#d8c8ff', '#140a2a'], floor: ['#1c1830', '#e6bd52'], flame: ['#e0c4ff', '#9a5aff', '#5a1ac8'], wall: '#2a2244' },
};
const tileTex = (c1, c2, seed) => { const t = canvasTex(512, 512, (c, W, H) => { c.fillStyle = c1; c.fillRect(0, 0, W, H); const R = rng(seed); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { c.fillStyle = `rgba(255,255,255,${(x + y) % 2 ? 0.07 : 0})`; c.fillRect(x * 128, y * 128, 128, 128); } for (let i = 0; i < 40; i++) { c.strokeStyle = `rgba(255,255,255,${0.03 + R() * 0.07})`; c.lineWidth = 1 + R() * 1.5; c.beginPath(); let x = R() * W, y = R() * H; c.moveTo(x, y); for (let k = 0; k < 4; k++) { x += (R() - 0.5) * 120; y += (R() - 0.5) * 120; c.lineTo(x, y); } c.stroke(); } c.strokeStyle = c2; c.globalAlpha = 0.55; c.lineWidth = 5; for (let k = 0; k <= 4; k++) { c.beginPath(); c.moveTo(k * 128, 0); c.lineTo(k * 128, H); c.stroke(); c.beginPath(); c.moveTo(0, k * 128); c.lineTo(W, k * 128); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
const ringTex = (col, sym) => canvasTex(512, 512, (c, W, H) => { c.clearRect(0, 0, W, H); c.strokeStyle = col; c.lineWidth = 14; c.beginPath(); c.arc(256, 256, 240, 0, TAU); c.stroke(); c.lineWidth = 4; c.beginPath(); c.arc(256, 256, 210, 0, TAU); c.stroke(); c.fillStyle = col; c.globalAlpha = 0.85; c.beginPath(); for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + i * Math.PI / 8, r = i % 2 ? 70 : 196; c.lineTo(256 + Math.cos(a) * r, 256 + Math.sin(a) * r); } c.closePath(); c.fill(); c.globalAlpha = 1; c.fillStyle = '#ffffff'; c.font = '150px serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(sym, 256, 268); });
const lavaTex = once(() => { const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#ff5a10'; c.fillRect(0, 0, W, H); const R = rng(31); for (let i = 0; i < 90; i++) { const x = R() * W, y = R() * H, r = 10 + R() * 34, gr = c.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, i % 3 ? 'rgba(255,230,120,.85)' : 'rgba(60,10,0,.8)'); gr.addColorStop(1, 'rgba(255,90,16,0)'); c.fillStyle = gr; c.fillRect(x - r, y - r, r * 2, r * 2); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const CODE = ['export function buildLigue(group) {', '  const g = new THREE.Group();', '  terrain(g); water(g); flora(g);', '  suspension(g); palace(g); clouds(g);', '  return g;', '}', '', 'const CONSEIL = [andoni, lisa, suicune, axel];', 'const MAITRE = { name: "WiWi", level: 88 };', '', 'async function bossFight(T) {', '  await intro(T);', '  const won = await startDuoBattle({', '    foes: [T], music: T.music,', '  });', '  if (won) flags[T.flag] = true;', '}', '', 'function levelCap(p) {', '  return p.flags.ligue ? 100 : 88;', '}', '', 'for (const route of REGION.routes) {', '  tracer(route); peupler(route);', '}', 'arenes.forEach(a => modeliser(a));', 'dresseurs.map(imaginer);', '', '// du train deraille jusqu a l espace', 'if (joueur.badges === 8) vance.parle();', 'while (!monde.fini) monde.rever();', '', 'export const createur = "WiWi";'];
const codeTex = once(() => { const t = canvasTex(512, 1024, (c, W, H) => { c.fillStyle = '#070b16'; c.fillRect(0, 0, W, H); c.font = '21px Consolas, monospace'; c.textBaseline = 'top'; CODE.forEach((l, i) => { const y = 8 + i * 30.8; c.fillStyle = '#3a4a6a'; c.fillText(String(i + 1).padStart(2, ' '), 8, y); c.fillStyle = /^\s*\/\//.test(l) ? '#6a8a6a' : /^(export|const|async|function|for|while|if|return)/.test(l.trim()) ? '#c89aff' : '#7ae8c8'; c.fillText(l, 46, y); }); }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });

/** une flamme dans une salle (trois lueurs), animée par la salle */
function rflame(room, x, y, z, s, cols) { const parts = cols.map((c, i) => glow(room.group, x, y + i * 0.35 * s, z, c, (2.6 - i * 0.6) * s, 0.9 - i * 0.12)), ph = x * 1.7 + z; room.fx.push(t => { const k = (1 + 0.12 * Math.sin(t * 9 + ph) + 0.08 * Math.sin(t * 15.3 + ph * 2.1)) * (room.flameK ?? 1); parts.forEach((sp, i) => { const q = (2.6 - i * 0.6) * s * k; sp.scale.set(q, q * 1.3, 1); }); }); return parts; }
/** des particules : mode 'up' (braises), 'down' (pluie), 'side' (sable, vent) ; room.fxK règle leur densité */
function particles(room, n, col, size, mode, box, speed) {
  const [x0, x1, y0, y1, z0, z1] = box, pos = new Float32Array(n * 3), R = rng(n + size * 100);
  for (let i = 0; i < n; i++) { pos[i * 3] = lerp(x0, x1, R()); pos[i * 3 + 1] = lerp(y0, y1, R()); pos[i * 3 + 2] = lerp(z0, z1, R()); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ color: col, size, map: glowTex, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const pts = new THREE.Points(geo, mat); pts.userData.noToon = true; pts.frustumCulled = false; room.group.add(pts);
  let last = 0;
  room.fx.push(t => { const dt = Math.min(0.05, Math.max(0, t - last)); last = t; const k = room.fxK ?? 0.5; mat.opacity = 0.85 * clamp(k * 1.3, 0, 1); pts.visible = k > 0.03; if (!pts.visible) return; const v = speed * (0.5 + k) * dt;
    for (let i = 0; i < n; i++) { const j = i * 3; if (mode === 'up') { pos[j + 1] += v * (0.6 + (i % 5) * 0.2); pos[j] += Math.sin(t * 2 + i) * dt * 0.6; if (pos[j + 1] > y1) pos[j + 1] = y0; } else if (mode === 'down') { pos[j + 1] -= v * (0.8 + (i % 4) * 0.15); if (pos[j + 1] < y0) pos[j + 1] = y1; } else { pos[j] -= v * (0.7 + (i % 5) * 0.15); pos[j + 1] += Math.sin(t * 3 + i) * dt * 0.8; if (pos[j] < x0) pos[j] = x1; } }
    geo.attributes.position.needsUpdate = true; });
  return pts;
}
/** le décor commun d'une salle du Palais : sol de marbre, murs (visibles seulement de l'intérieur), colonnes, braseros */
function hallShell(room, th, o = {}) {
  const g = room.group, [x0, x1, z0, z1] = room.areas[0].r, w = x1 - x0, d = z1 - z0, cz = (z0 + z1) / 2, WX = x1 + 14, H = o.h || 30;
  const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texR(tileTex(th.floor[0], th.floor[1], w), w / 8, d / 8), roughness: 0.45, metalness: 0.1 })); fl.position.set(0, 0, cz); fl.receiveShadow = true; fl.userData.anim = true; g.add(fl);
  bx(g, w + 1.2, 1.2, d + 1.2, M(th.floor[1], { roughness: 0.6 }), 0, -0.62, cz);
  const gold = M('#e6bd52', { metalness: 0.4, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.4 }), marble = new THREE.MeshStandardMaterial({ map: texR(X.stoneTex(), 1, 1), color: '#f2ecdf', roughness: 0.8 });
  if (!o.open) {
    const wm = new THREE.MeshStandardMaterial({ map: texR(X.stoneTex(), 10, 4), color: th.wall, roughness: 0.9 });
    const wall = (ww, x, z, ry) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(ww, H + 10), wm); m.position.set(x, H / 2 - 5, z); m.rotation.y = ry; m.receiveShadow = true; m.userData.anim = true; g.add(m); };
    wall(d + 20, -WX, cz, Math.PI / 2); wall(d + 20, WX, cz, -Math.PI / 2); wall(WX * 2, 0, z0 - 9, 0); wall(WX * 2, 0, z1 + 9, Math.PI);
    const ceil = new THREE.Mesh(new THREE.PlaneGeometry(WX * 2, d + 20).rotateX(Math.PI / 2), M(th.dim, { roughness: 1 })); ceil.position.set(0, H, cz); ceil.userData.anim = true; g.add(ceil);
    for (let z = z0 + 6; z <= z1 - 5; z += 12) for (const s of [-1, 1]) { const st = bx(g, 0.5, H - 2, 1.4, new THREE.MeshBasicMaterial({ color: th.main }), s * (WX - 0.3), H / 2, z + 6); st.userData.noToon = true; st.userData.anim = true; st.castShadow = false; glow(g, s * (WX - 1), H * 0.45, z + 6, th.main, 22, 0.22); }
  }
  // les colonnes, sur leurs socles, de part et d'autre de l'allée
  for (let z = z0 + 6; z <= z1 - 5; z += 12) for (const s of [-1, 1]) { const x = s * (x1 + 2.6); bx(g, 3.4, 2.4, 3.4, marble, x, 0, z); bx(g, 3.7, 0.3, 3.7, gold, x, 1.25, z); const c = poly('lg_colonne', { h: o.colH || 17 }); c.position.set(x, 1.3, z); g.add(c); }
  // les braseros du bord de l'allée
  for (let z = z0 + 12; z <= z1 - 10; z += 20) for (const s of [-1, 1]) { const x = s * (x1 - 3.2), b = poly('lg_brasero', { h: 1.5 }); b.position.set(x, 0, z); g.add(b); rflame(room, x, 2, z, 1.5, th.flame); room.col(x, z, 0.9); }
  g.add(new THREE.HemisphereLight(th.hemi[0], th.hemi[1], o.hemi || 1.5));
  for (const [x, z] of o.lights || [[-10, z0 + 16], [10, z0 + 16], [-10, z1 - 18], [10, z1 - 18]]) { const l = new THREE.PointLight(th.main, o.lightI || 260, 70, 1.3); l.position.set(x, 9, z); g.add(l); }
  return { gold, marble, WX, H };
}
/** une porte monumentale et son voile de lumière, au bout nord de la salle */
function bigDoor(room, th, z, sealed) {
  const g = room.group, gold = M('#e6bd52', { metalness: 0.4, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.4 }), dk = M('#2a2630', { roughness: 0.9 });
  bx(g, 2, 11, 2, dk, -4.6, 5.5, z - 1); bx(g, 2, 11, 2, dk, 4.6, 5.5, z - 1); bx(g, 11.2, 2, 2, dk, 0, 12, z - 1); bx(g, 11.8, 0.4, 2.4, gold, 0, 10.9, z - 1); bx(g, 0.4, 11, 0.4, gold, -3.5, 5.5, z + 0.1); bx(g, 0.4, 11, 0.4, gold, 3.5, 5.5, z + 0.1);
  const back = new THREE.Mesh(new THREE.PlaneGeometry(7, 11), new THREE.MeshBasicMaterial({ color: '#06050c' })); back.position.set(0, 5.5, z - 1.2); back.userData.noToon = true; back.userData.anim = true; g.add(back);
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(7, 11), new THREE.MeshBasicMaterial({ color: th.main, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); veil.position.set(0, 5.5, z - 0.4); veil.userData.noToon = true; veil.userData.anim = true; g.add(veil);
  const gl = glow(g, 0, 5.5, z, th.main, 16, 0.5);
  const D = { k: sealed ? 1 : 0, set(k) { D.k = k; veil.material.opacity = 0.6 * k; veil.visible = k > 0.01; gl.material.opacity = 0.2 + 0.3 * k; } };
  room.fx.push(t => { if (D.k > 0.01) veil.material.opacity = D.k * (0.5 + 0.12 * Math.sin(t * 3)); });
  D.set(D.k); room.solid(-6.5, z - 1, 5.6, 3); room.solid(6.5, z - 1, 5.6, 3);
  return D;
}
/* ---------- les statues de Pokémon (modèles de fans « low poly » de poly.pizza, CC-BY 3.0 : voir assets/CREDITS.txt) ----------
   Dans leurs fichiers, tous regardent vers −z : on les retourne pour qu'ils fassent face à l'entrée. */
const PK = { salameche: 'lg_pk_salameche', magicarpe: 'lg_pk_magicarpe', osselait: 'lg_pk_osselait', dracaufeu: 'lg_pk_dracaufeu', mew: 'lg_pk_mew', ronflex: 'lg_pk_ronflex' };
/** o : { col: couleur du type, stone: couleur du socle, dim: assombrir les teintes, flame: couleurs de flamme (bout de la queue), leap: poisson dressé, float: lévitation } */
function pkStatue(room, kind, x, z, ry, h, o = {}) {
  const g = room.group, col = o.col || '#ffe36a', top = 1.48;
  cyl(g, 2.2, 2.6, 1.3, M(o.stone || '#ddd6c6', { roughness: 0.55 }), x, 0.65, z, 8);
  cyl(g, 2.36, 2.36, 0.18, M('#e6bd52', { metalness: 0.4, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.45 }), x, 1.39, z, 8);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.08, 6, 40).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: col })); ring.position.set(x, 0.9, z); ring.userData.noToon = true; ring.userData.anim = true; g.add(ring);
  const halo = glow(g, x, top + h * 0.45, z, col, h * 1.5, 0.16);
  room.col(x, z, 2.6);
  const hold = new THREE.Group(); hold.position.set(x, top, z); hold.rotation.y = Math.PI + ry; g.add(hold);
  const inner = new THREE.Group(); hold.add(inner);
  inner.add(poly(PK[kind], { h, onReady: (pg, k, size) => {
    if (o.dim) for (const ms of pg.children) { ms.material = ms.material.clone(); ms.material.color.multiplyScalar(o.dim); if (o.tint) ms.material.color.multiply(new THREE.Color(o.tint)); }   // salles très éclairées : on fonce les teintes pour qu'elles ne virent pas au blanc
    if (o.leap) { const sc = h / size.x; pg.scale.setScalar(sc); inner.rotation.z = -Math.PI / 2 + 0.22; inner.position.set(-size.y * sc * 0.5, size.x * sc * 0.5 + 0.1, 0); }   // Magicarpe bondit, la bouche vers le ciel
    if (o.flame) for (const ms of pg.children) { const c = ms.material && ms.material.color; if (!c || !(c.r > 0.9 && c.g < 0.2 && c.b < 0.1)) continue;   // la flamme rouge du bout de la queue
      ms.geometry.computeBoundingBox(); const v = ms.geometry.boundingBox.getCenter(new THREE.Vector3()); pg.updateMatrix(); inner.updateMatrix(); hold.updateMatrix(); v.applyMatrix4(pg.matrix).applyMatrix4(inner.matrix).applyMatrix4(hold.matrix);
      rflame(room, v.x, v.y + 0.1, v.z, h * 0.09, o.flame); break; }
  } }));
  if (o.float) room.fx.push(t => { const y = Math.sin(t * 1.3 + x) * 0.3; hold.position.y = top + 0.7 + y; hold.rotation.y = Math.PI + ry + Math.sin(t * 0.45 + z) * 0.3; halo.position.y = top + 0.7 + y + h * 0.45; });
  return hold;
}
/** le téléporteur vers Bourg-Pépère : il n'apparaît qu'une fois le Maître vaincu */
function tpPad(room, x, z) {
  const pg = new THREE.Group(); room.group.add(pg);
  cyl(pg, 1.7, 1.9, 0.3, M('#2a3550', { roughness: 0.4 }), x, 0.15, z, 24);
  cyl(pg, 1.78, 1.78, 0.06, M('#e6bd52', { metalness: 0.4, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.45 }), x, 0.31, z, 24);
  const disc = new THREE.Mesh(new THREE.CircleGeometry(1.45, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#7ad8ff', transparent: true, opacity: 0.7 })); disc.position.set(x, 0.35, z); disc.userData.noToon = true; pg.add(disc);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.5, 6, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#9ae8ff', transparent: true, opacity: 0.18, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.position.set(x, 3.3, z); beam.userData.noToon = true; pg.add(beam);
  glow(pg, x, 1, z, '#7ad8ff', 6, 0.5);
  const lt = canvasTex(320, 72, (c, W, H) => { c.fillStyle = 'rgba(10,22,44,0.82)'; c.fillRect(0, 0, W, H); c.strokeStyle = '#7ad8ff'; c.lineWidth = 5; c.strokeRect(3, 3, W - 6, H - 6); c.fillStyle = '#ffffff'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('🏠 Bourg-Pépère', W / 2, H / 2 + 2); });
  const lab = new THREE.Sprite(new THREE.SpriteMaterial({ map: lt, transparent: true, depthWrite: false })); lab.scale.set(3.6, 0.81, 1); lab.position.set(x, 4.9, z); lab.userData.noToon = true; pg.add(lab);
  pg.traverse(o => { o.userData.anim = true; });
  room.fx.push(t => { const on = !!F().ligue && !S.photo; pg.visible = on; if (!on) return; disc.material.opacity = 0.5 + 0.25 * Math.sin(t * 3); beam.material.opacity = 0.12 + 0.08 * Math.sin(t * 2.3); beam.rotation.y = t; lab.position.y = 4.9 + Math.sin(t * 1.6) * 0.12; });
}
async function tpHome(D) {
  const ADV = A.ADV; if (S.busy) return; S.busy = true; ADV.lock = true;
  try { const w = ROOMS[D.room].toWorld(D.x, D.z); sparkle(V3(w.x, OY + 1.4, w.z), 2.2, '#9ad8ff', 40, 4); Sound.sfx && Sound.sfx('confirm', 0.7); await wait(700); }
  finally { S.busy = false; ADV.lock = false; }
  await X.goRoomD(D.to, 'confirm');
  A.X().toast('🏠 De retour à la maison, à Bourg-Pépère : Maman t\'attend au salon !', 3600);
}
function statue(room, name, x, z, ry, h = 6) { const g = room.group; bx(g, 3, 1.6, 3, M('#d8d2c4', { roughness: 0.8 }), x, 0.8, z); const m = poly(name, { h }); m.position.set(x, 1.6, z); m.rotation.y = ry; g.add(m); room.col(x, z, 2); }

/* ---------- le hall d'entrée ---------- */
function buildHall() {
  const th = TH.hall, room = mkRoom('ligue0', 'Palais de la Ligue · Hall', { areas: [{ r: [-18, 18, -28, 28], h: 0 }], spawn: [0, 24], music: 'sanctuaire', cam: [0.52, 15], lim: [50, 60] });
  const g = room.group, sh = hallShell(room, th, { h: 26, hemi: 0.9, lightI: 55 });   // sol clair : peu de lumière, sinon tout blanchit
  room.link(0, 27.3, 1.7, { out: 'ligue0' });
  // le tapis rouge, l'emblème et les huit badges incrustés dans le sol
  const carpet = new THREE.Mesh(new THREE.PlaneGeometry(6, 54).rotateX(-Math.PI / 2), M('#a0222c', { roughness: 0.95 })); carpet.position.set(0, 0.02, 0); carpet.userData.anim = true; g.add(carpet);
  for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 54).rotateX(-Math.PI / 2), sh.gold); b.position.set(s * 3, 0.03, 0); b.userData.anim = true; g.add(b); }
  const em = new THREE.Mesh(new THREE.CircleGeometry(5, 48).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: X.emblemTex(), transparent: true, alphaTest: 0.05, emissive: '#ffffff', emissiveMap: X.emblemTex(), emissiveIntensity: 0.35 })); em.position.set(0, 0.05, 2); em.userData.noToon = true; em.userData.anim = true; g.add(em);
  for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, md = new THREE.Mesh(new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: X.badgeT(i), transparent: true, alphaTest: 0.05, emissive: '#ffffff', emissiveMap: X.badgeT(i), emissiveIntensity: 0.5 })); md.position.set(Math.sin(a) * 7.6, 0.05, 2 + Math.cos(a) * 7.6); md.userData.noToon = true; md.userData.anim = true; g.add(md); }
  statue(room, 'lg_chevalier', -13, 20, Math.PI / 2); statue(room, 'lg_garde', 13, 20, -Math.PI / 2); statue(room, 'lg_ange', -13, -6, Math.PI / 2); statue(room, 'lg_sage', 13, -6, -Math.PI / 2);
  for (const s of [-1, 1]) { pkStatue(room, 'ronflex', s * 8.5, -24, -s * 0.5, 5, { col: '#7ac8ff' }); const b = poly('lg_banniere_mur', { h: 7 }); b.position.set(s * 13, 9, -36.6); g.add(b); }
  // le comptoir de la soigneuse
  bx(g, 7, 1.3, 2, M('#7a4a22'), 12, 0.65, 6); bx(g, 7.3, 0.15, 2.3, sh.gold, 12, 1.35, 6); room.solid(12, 6, 7.2, 2.2);
  const cross = bx(g, 1.6, 1.6, 0.2, new THREE.MeshBasicMaterial({ color: '#ff5a7a' }), 12, 4.6, 6); cross.userData.noToon = true; cross.userData.anim = true; glow(g, 12, 4.6, 6, '#ff8aa0', 6, 0.5);
  S.doors.ligue0 = bigDoor(room, th, -28, false);
  mergeStatic(g);
}

/* ---------- les quatre salles du Conseil ---------- */
const PKT = { feu: ['salameche', 5.2, 0.42], eau: ['magicarpe', 5.6, 0.6], sable: ['osselait', 5.4, 0.45], ciel: ['dracaufeu', 7.5, 1] };   // Feu, Eau, Sol, Vol
const SYM = { feu: '☀', eau: '☂', sable: '⌛', ciel: '➶' };
function buildChamber(i) {
  const T = CONSEIL[i], th = TH[T.theme], id = 'ligue' + (i + 1), open = T.theme === 'ciel';
  const room = mkRoom(id, `Palais de la Ligue · ${T.name}`, { areas: [{ r: [-20, 20, -38, 36], h: 0 }], spawn: [0, 31], music: 'sanctuaire', cam: [0.5, 15], lim: [60, 70] });
  const g = room.group, sh = hallShell(room, th, { open, h: 34, hemi: open ? 1.1 : 1.3, lightI: open ? 60 : 280 }), f0 = F() || {};
  room.fxK = f0[T.flag] ? 0.25 : 0.5; room.fxT = room.fxK; room.T = T;
  // l'arène : un grand cercle gravé, et l'estrade du membre du Conseil
  const rt = ringTex(th.main, SYM[T.theme]);
  const ring = new THREE.Mesh(new THREE.CircleGeometry(9.5, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0.8, depthWrite: false })); ring.position.set(0, 0.04, -7.5); ring.userData.noToon = true; ring.userData.anim = true; g.add(ring);
  cyl(g, 6.4, 6.8, 0.24, M(th.floor[1], { roughness: 0.5 }), 0, 0.12, -19.5, 40); const dr = new THREE.Mesh(new THREE.RingGeometry(6.1, 6.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: th.main })); dr.position.set(0, 0.26, -19.5); dr.userData.noToon = true; dr.userData.anim = true; g.add(dr);
  const aura = glow(g, 0, 2.4, -19.5, th.main, 16, 0.3);
  // les douves à thème, de chaque côté de l'allée
  let moat = null;
  if (T.theme === 'feu') { const lt = texR(lavaTex(), 3, 10); moat = new THREE.MeshBasicMaterial({ map: lt }); room.fx.push(t => { lt.offset.y = t * 0.03; lt.offset.x = Math.sin(t * 0.3) * 0.05; }); }
  if (T.theme === 'eau') { const ft = texR(flowTex(), 1, 6); moat = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.2, emissive: '#1a6aa8', emissiveIntensity: 0.4 }); room.fx.push(t => { ft.offset.y = t * 0.1; }); }
  if (T.theme === 'sable') moat = M('#d8b070', { roughness: 1 });
  if (moat) for (const s of [-1, 1]) { const sand = T.theme === 'sable', geo = new THREE.PlaneGeometry(13, 96, sand ? 12 : 1, sand ? 60 : 1).rotateX(-Math.PI / 2); if (sand) { const P = geo.attributes.position; for (let k = 0; k < P.count; k++) P.setY(k, Math.sin(P.getX(k) * 0.9 + P.getZ(k) * 0.35) * 0.7 + Math.sin(P.getZ(k) * 0.8) * 0.4 + 0.9); geo.computeVertexNormals(); } const m = new THREE.Mesh(geo, moat); m.position.set(s * 27.2, -0.9, -1); m.userData.anim = true; if (!sand) m.userData.noToon = true; g.add(m); }
  // les statues de l'entrée et les dragons de l'estrade
  statue(room, i % 2 ? 'lg_garde' : 'lg_chevalier', -15, 31, Math.PI * 0.75); statue(room, i % 2 ? 'lg_sage' : 'lg_ange', 15, 31, -Math.PI * 0.75);
  for (const s of [-1, 1]) { pkStatue(room, PKT[T.theme][0], s * 11, -30, -s * 0.55, PKT[T.theme][1], { col: th.main, dim: PKT[T.theme][2], flame: T.theme === 'feu' ? th.flame : null, leap: T.theme === 'eau' }); rflame(room, s * 6.4, 2.2, -25.5, 2, th.flame); cyl(g, 1.1, 0.7, 1.3, M('#2a2630'), s * 6.4, 0.65, -25.5, 10); room.col(s * 6.4, -25.5, 1.1); }
  if (!open) for (const s of [-1, 1]) for (const z of [-20, 4, 28]) { const b = poly('lg_banniere_mur', { h: 8 }); b.position.set(s * (sh.WX - 0.4), 12, z); b.rotation.y = -s * Math.PI / 2; g.add(b); }
  // --- le décor propre à chaque membre ---
  if (T.theme === 'feu') {
    const sun = new THREE.Mesh(new THREE.SphereGeometry(4.2, 28, 18), new THREE.MeshBasicMaterial({ color: '#ffd870' })); sun.position.set(0, 21, -34); sun.userData.noToon = true; sun.userData.anim = true; g.add(sun);
    const halo = glow(g, 0, 21, -34, '#ffb040', 46, 0.6), sl = new THREE.PointLight('#ffb060', 300, 110, 1.2); sl.position.set(0, 20, -30); g.add(sl);
    room.fx.push(t => { const k = room.fxK; sun.scale.setScalar(0.45 + k * 0.75 + 0.03 * Math.sin(t * 3)); halo.scale.setScalar(26 + 44 * k); halo.material.opacity = 0.25 + 0.5 * k; sl.intensity = 120 + 520 * k; room.flameK = 0.7 + 0.8 * k; });
    particles(room, 260, '#ffb040', 0.5, 'up', [-33, 33, -1, 22, -44, 40], 5);
    for (const s of [-1, 1]) for (const z of [-26, -6, 14]) rflame(room, s * 27, 0.6, z, 3.4, th.flame);
  }
  if (T.theme === 'eau') {
    const wt = texR(fallTex(), 1, 2), fm = new THREE.MeshBasicMaterial({ map: wt, transparent: true, opacity: 0.85, depthWrite: false });
    for (const s of [-1, 1]) for (const z of [-26, -2, 22]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(7, 30), fm); f.position.set(s * (sh.WX - 0.5), 14, z); f.rotation.y = -s * Math.PI / 2; f.userData.noToon = true; f.userData.anim = true; g.add(f); glow(g, s * (sh.WX - 2), 0.4, z, '#e8f8ff', 8, 0.4); }
    const back = new THREE.Mesh(new THREE.PlaneGeometry(26, 30), fm); back.position.set(0, 15, -46.4); back.userData.noToon = true; back.userData.anim = true; g.add(back);
    room.fx.push(t => { wt.offset.y = t * 0.8; });
    particles(room, 520, '#bfe6ff', 0.34, 'down', [-30, 30, 0, 28, -42, 38], 26);
    const fogG = glow(g, 0, 3, -6, '#7ac8ff', 70, 0.1); room.fx.push(() => { fogG.material.opacity = 0.04 + 0.16 * room.fxK; });
  }
  if (T.theme === 'sable') {
    // le grand sablier, et les anneaux de la Distorsion qui tournent à l'envers
    const glass = new THREE.MeshStandardMaterial({ color: '#cfe8ff', transparent: true, opacity: 0.28, roughness: 0.1, metalness: 0.3, side: THREE.DoubleSide }), sandM = M('#e8b85a', { emissive: '#7a5210', emissiveIntensity: 0.5 });
    const hg = new THREE.Group(); hg.position.set(0, 0, -36); g.add(hg);
    const c1 = new THREE.Mesh(new THREE.ConeGeometry(4.4, 7, 24, 1, true), glass); c1.position.y = 13.5; c1.rotation.x = Math.PI; hg.add(c1); const c2 = new THREE.Mesh(new THREE.ConeGeometry(4.4, 7, 24, 1, true), glass); c2.position.y = 6.5; hg.add(c2);
    const s1 = new THREE.Mesh(new THREE.ConeGeometry(3, 3.4, 20), sandM); s1.position.y = 13.4; s1.rotation.x = Math.PI; hg.add(s1); const s2 = new THREE.Mesh(new THREE.ConeGeometry(3.6, 2.6, 20), sandM); s2.position.y = 4.4; hg.add(s2);
    cyl(hg, 0.09, 0.09, 6, sandM, 0, 8.4, 0, 6);
    for (const y of [3, 17]) cyl(hg, 5, 5, 0.6, sh.gold, 0, y, 0, 28); for (let k = 0; k < 4; k++) cyl(hg, 0.22, 0.22, 14, sh.gold, Math.cos(k * Math.PI / 2 + 0.8) * 4.6, 10, Math.sin(k * Math.PI / 2 + 0.8) * 4.6, 8);
    const rings = [7, 8.6, 10.2].map((r, k) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 8, 64), new THREE.MeshBasicMaterial({ color: k % 2 ? '#ff8ad8' : '#b07aff', transparent: true, opacity: 0.8 })); m.position.set(0, 10, -36); m.userData.noToon = true; m.userData.anim = true; g.add(m); return m; });
    room.fx.push(t => { const k = room.fxK; rings.forEach((m, q) => { m.rotation.set(-t * (0.5 + q * 0.2), t * 0.4 * (q % 2 ? 1 : -1), q); m.material.opacity = 0.15 + 0.75 * k; }); s1.scale.y = 0.6 + 0.4 * Math.abs(Math.sin(t * 0.1)); });
    particles(room, 480, '#e8c888', 0.42, 'side', [-34, 34, 0, 16, -44, 40], 22);
    const hz = glow(g, 0, 5, -6, '#e8b85a', 80, 0.1); room.fx.push(() => { hz.material.opacity = 0.03 + 0.2 * room.fxK; });
  }
  if (open) {
    // la terrasse du ciel : pas de murs, la mer de nuages tout autour
    const sky = new THREE.Mesh(new THREE.SphereGeometry(260, 32, 16), new THREE.MeshBasicMaterial({ map: canvasTex(16, 256, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a6ad8'); gr.addColorStop(0.5, '#7ab8f4'); gr.addColorStop(0.62, '#e8f4ff'); gr.addColorStop(1, '#ffffff'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }), side: THREE.BackSide, fog: false })); sky.userData.noToon = true; sky.userData.anim = true; g.add(sky);
    const R = rng(44), puff = new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0.8, depthWrite: false, fog: false });
    const cl = []; for (let k = 0; k < 70; k++) { const sp = new THREE.Sprite(puff), a = R() * TAU, r = 46 + R() * 150, s = 40 + R() * 70; sp.scale.set(s, s * 0.42, 1); sp.position.set(Math.cos(a) * r, -14 + R() * 10 + (r > 120 ? R() * 30 : 0), Math.sin(a) * r); sp.userData.noToon = true; g.add(sp); cl.push({ sp, x: sp.position.x, v: 2 + R() * 4, ph: R() * 9 }); }
    const sea = new THREE.Mesh(new THREE.CircleGeometry(250, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f4f9ff', fog: false })); sea.position.y = -18; sea.userData.noToon = true; sea.userData.anim = true; g.add(sea);
    const sunG = glow(g, 60, 90, -160, '#fff6d0', 120, 0.9); sunG.material.fog = false;
    const dl = new THREE.DirectionalLight('#fff4d8', 2.2); dl.position.set(30, 60, -40); g.add(dl); g.add(dl.target);
    room.fx.push(t => { for (const c of cl) c.sp.position.x = c.x - ((t * c.v * (0.5 + room.fxK * 2) + c.ph * 40) % 80) + 40; });
    particles(room, 320, '#ffffff', 0.5, 'side', [-40, 40, 0.5, 16, -44, 40], 46);
    for (const s of [-1, 1]) for (const z of [-26, -2, 22]) { const b = poly('lg_banniere', { h: 9 }); b.position.set(s * 25.6, 0, z); b.rotation.y = s * Math.PI / 2; g.add(b); }
  }
  S.doors[id] = bigDoor(room, th, -38, !f0[T.flag]);
  S.auras[id] = aura;
  mergeStatic(g);
}

/** le trône du Maître : dossier haut de velours, cadre d'or, pointes et gemmes ; il fait face à l'entrée (+z) */
function bigThrone(g, gold0, x, y, z) {
  const T = new THREE.Group(); T.position.set(x, y, z); g.add(T);
  const gold = M('#b8862a', { metalness: 0.5, roughness: 0.28, emissive: '#4a3000', emissiveIntensity: 0.35 });   // un or plus profond : sous les lumières violettes, l'or clair virait au blanc
  const vel = M('#3a0f5e', { roughness: 0.95 }), velD = M('#1e0836', { roughness: 0.95 }), gem = c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.15 });
  bx(T, 4.4, 0.5, 3.4, gold, 0, 0.25, 0);                       // le socle
  bx(T, 3.6, 0.9, 2.8, velD, 0, 0.95, 0.1); bx(T, 3.3, 0.35, 2.5, vel, 0, 1.55, 0.25);   // l'assise et son coussin
  bx(T, 3.8, 6.4, 0.6, gold, 0, 4.4, -1.2); bx(T, 3.1, 5.6, 0.3, vel, 0, 4.4, -0.85);     // le dossier : cadre d'or, velours
  for (const k of [0, 1, 2]) bx(T, 2.4 - k * 0.6, 0.16, 0.32, gold, 0, 2.6 + k * 1.6, -0.7);   // les galons
  const top = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.6, 32, 1, false, -Math.PI / 2, Math.PI), gold); top.rotation.x = Math.PI / 2; top.position.set(0, 7.6, -1.2); T.add(top);   // le fronton arrondi
  for (const [px, h] of [[0, 2.2], [-1.15, 1.5], [1.15, 1.5], [-1.9, 1.1], [1.9, 1.1]]) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.22, h, 8), gold); c.position.set(px, (px ? 7.6 + Math.sqrt(Math.max(0, 3.6 - px * px)) * 0.95 : 9.5) + h / 2 - 0.2, -1.2); T.add(c); }
  const g1 = new THREE.Mesh(new THREE.OctahedronGeometry(0.42, 0), gem('#ff3a6a')); g1.position.set(0, 8.1, -0.82); g1.scale.y = 1.4; T.add(g1);
  for (const s of [-1, 1]) { const gs = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), gem('#5ae8c8')); gs.position.set(s * 1.1, 6.6, -0.82); T.add(gs);
    bx(T, 0.55, 1.1, 2.6, gold, s * 1.95, 1.85, 0.15); bx(T, 0.7, 0.2, 2.9, gold, s * 1.95, 2.45, 0.2);     // les accoudoirs
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.38, 14, 10), gold); ball.position.set(s * 1.95, 2.75, 1.5); T.add(ball);
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.32, 7, 10), gold); p.position.set(s * 2.05, 3.9, -1.2); T.add(p); const pb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 10), gold); pb.position.set(s * 2.05, 7.6, -1.2); T.add(pb); }
  T.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  return T;
}
/* ---------- la salle du Maître : la verrière et les écrans ---------- */
function buildMaitre() {
  const th = TH.maitre, room = mkRoom('ligue5', 'Palais de la Ligue · Salle du Maître', { areas: [{ c: [0, 0, 27], h: 0 }], spawn: [0, 23], music: 'sanctuaire', cam: [0.5, 15], lim: [60, 60] });
  const g = room.group, gold = M('#e6bd52', { metalness: 0.4, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.4 }), f0 = F() || {};
  room.fxK = 0.4;
  const fl = new THREE.Mesh(new THREE.CircleGeometry(31.6, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texR(tileTex(th.floor[0], th.floor[1], 5), 8, 8), roughness: 0.35, metalness: 0.2 })); fl.receiveShadow = true; g.add(fl);
  cyl(g, 31.8, 31.8, 1.4, M('#14101f'), 0, -0.72, 0, 64);   // le sol va jusqu'au mur (avant : un anneau noir, des colonnes dans le vide)
  const em = new THREE.Mesh(new THREE.CircleGeometry(8.5, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: X.emblemTex(), transparent: true, opacity: 0.9, depthWrite: false })); em.position.set(0, 0.04, -2); em.userData.noToon = true; g.add(em);
  // la verrière : une coupole de verre et d'or, sous un ciel d'étoiles
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 12), new THREE.MeshBasicMaterial({ color: '#070a1c', side: THREE.BackSide, fog: false })); sky.userData.noToon = true; g.add(sky);
  { const n = 700, pos = new Float32Array(n * 3), R = rng(91); for (let i = 0; i < n; i++) { const a = R() * TAU, e = R() * 1.45 + 0.08; pos[i * 3] = Math.cos(a) * Math.cos(e) * 280; pos[i * 3 + 1] = Math.sin(e) * 280; pos[i * 3 + 2] = Math.sin(a) * Math.cos(e) * 280; } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const st = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#ffffff', size: 2.6, map: glowTex, transparent: true, depthWrite: false, fog: false, blending: THREE.AdditiveBlending })); st.userData.noToon = true; g.add(st); }
  const domeG = new THREE.IcosahedronGeometry(32, 2), dome = new THREE.Mesh(domeG, new THREE.MeshStandardMaterial({ color: '#9ac8ff', transparent: true, opacity: 0.1, roughness: 0.05, metalness: 0.6, side: THREE.BackSide, depthWrite: false })); dome.scale.y = 0.85; g.add(dome);
  const ribs = new THREE.LineSegments(new THREE.EdgesGeometry(domeG), new THREE.LineBasicMaterial({ color: '#e6bd52', transparent: true, opacity: 0.75, fog: false })); ribs.scale.y = 0.85; ribs.userData.noToon = true; g.add(ribs);
  const wallM = new THREE.MeshStandardMaterial({ map: texR(X.stoneTex(), 16, 1), color: th.wall, roughness: 0.8, side: THREE.BackSide }); const drum = new THREE.Mesh(new THREE.CylinderGeometry(31.4, 31.4, 7, 64, 1, true), wallM); drum.position.y = 2.6; g.add(drum);
  // les écrans : le code du jeu défile autour du trône
  const ct = codeTex(), screens = [];
  for (let k = -3; k <= 3; k++) { if (k === 0) continue; const a = Math.PI + k * 0.33, x = Math.sin(a) * 29.6, z = Math.cos(a) * 29.6, t = ct.clone(); t.needsUpdate = true; t.repeat.set(1, 0.42); t.offset.y = k * 0.13;
    const fr = bx(g, 9, 12.8, 0.3, M('#0c0a16'), x * 1.008, 10.5, z * 1.008); fr.lookAt(0, 10.5, 0); fr.castShadow = false;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 12.4), new THREE.MeshBasicMaterial({ map: t })); m.position.set(x, 10.5, z); m.lookAt(0, 10.5, 0); m.userData.noToon = true; g.add(m); screens.push(t); glow(g, x * 0.96, 10.5, z * 0.96, '#5ae8c8', 16, 0.14); }
  room.fx.push(t => { screens.forEach((s, k) => { s.offset.y = -t * (0.02 + 0.07 * room.fxK) + k * 0.13; }); });
  // le trône, la couronne, les trophées, l'épée dans la pierre
  cyl(g, 7.5, 8.2, 0.5, M('#2a2244'), 0, 0.25, -19, 40); cyl(g, 5.4, 6, 0.5, M('#3a2f5e'), 0, 0.75, -20, 40); bigThrone(g, gold, 0, 1, -21.5); room.col(0, -21.5, 2.6); room.col(0, -20, 5.3);   // la haute marche de l'estrade : solide (on en fait le tour pour gagner la porte du Panthéon)
  const cr = poly('lg_couronne', { h: 1.5 }); cr.position.set(0, 11.4, -21.5); g.add(cr); const crG = glow(g, 0, 12, -21.5, '#ffe36a', 9, 0.6); room.fx.push(t => { cr.rotation.y = t * 0.8; cr.position.y = 11.4 + Math.sin(t * 1.5) * 0.25; crG.material.opacity = 0.45 + 0.2 * Math.sin(t * 2); });
  for (const s of [-1, 1]) { for (const [x, z, n, h] of [[11, -17, 'lg_trophee', 2.6], [16.5, -9, 'lg_trophee', 2.6], [20, 0, 'lg_epee', 3]]) { bx(g, 2, 1.4, 2, M('#3a2f5e'), s * x, 0.7, z); bx(g, 2.2, 0.15, 2.2, gold, s * x, 1.45, z); const m = poly(n, { h }); m.position.set(s * x, 1.5, z); g.add(m); room.col(s * x, z, 1.5); glow(g, s * x, 3, z, '#ffe36a', 6, 0.35); }
    pkStatue(room, 'mew', s * 9.5, -23.5, -s * 0.6, 4.6, { col: '#ff9ad8', stone: '#3a2f5e', float: true, dim: 0.55, tint: '#ffa8d4' }); rflame(room, s * 5, 2.4, -16.5, 2, th.flame); cyl(g, 1.1, 0.7, 1.4, M('#14101f'), s * 5, 0.7, -16.5, 10); room.col(s * 5, -16.5, 1.1); }
  // la majesté : un tapis de velours jusqu'à l'estrade, des braseros, l'emblème géant derrière le trône, une colonne de lumière, des cristaux en orbite
  const velvet = M('#3a1660', { roughness: 0.9 });
  for (const [z0, z1] of [[26.6, 6.8], [-10.6, -15.4]]) { const L = z0 - z1, c = new THREE.Mesh(new THREE.PlaneGeometry(5.2, L).rotateX(-Math.PI / 2), velvet); c.position.set(0, 0.035, (z0 + z1) / 2); c.receiveShadow = true; c.userData.anim = true; g.add(c);
    for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.PlaneGeometry(0.34, L).rotateX(-Math.PI / 2), gold); b.position.set(s * 2.77, 0.045, (z0 + z1) / 2); b.userData.anim = true; g.add(b); } }
  for (const s of [-1, 1]) for (const z of [20.5, 13]) { cyl(g, 0.9, 0.55, 1.3, M('#14101f'), s * 4.8, 0.65, z, 10); cyl(g, 1, 1, 0.12, gold, s * 4.8, 1.32, z, 10); rflame(room, s * 4.8, 1.9, z, 1.25, th.flame); room.col(s * 4.8, z, 1); }
  const embl = new THREE.Mesh(new THREE.CircleGeometry(6.2, 48), new THREE.MeshBasicMaterial({ map: X.emblemTex(), transparent: true, opacity: 0.92, depthWrite: false, side: THREE.DoubleSide })); embl.position.set(0, 15.2, -27.2); embl.userData.noToon = true; embl.userData.anim = true; g.add(embl);
  const emR = new THREE.Mesh(new THREE.TorusGeometry(6.6, 0.28, 10, 64), gold); emR.position.copy(embl.position); emR.userData.anim = true; g.add(emR);
  const emR2 = new THREE.Mesh(new THREE.TorusGeometry(7.6, 0.1, 6, 64), new THREE.MeshBasicMaterial({ color: '#c89aff' })); emR2.position.copy(embl.position); emR2.userData.noToon = true; emR2.userData.anim = true; g.add(emR2);
  const emG = glow(g, 0, 15.2, -27.6, '#c89aff', 24, 0.45);
  const col = new THREE.Mesh(new THREE.CylinderGeometry(2.8, 3.6, 44, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe9a0', transparent: true, opacity: 0.07, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); col.position.set(0, 22, -21.5); col.userData.noToon = true; col.userData.anim = true; g.add(col);
  const cry = []; for (let k = 0; k < 8; k++) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.7, 0), new THREE.MeshStandardMaterial({ color: k % 2 ? '#ffe36a' : '#c89aff', emissive: k % 2 ? '#a07a10' : '#6a3ac8', emissiveIntensity: 0.8, roughness: 0.2 })); m.scale.y = 1.7; m.userData.anim = true; g.add(m); cry.push(m); }
  room.fx.push(t => { embl.rotation.z = t * 0.12; emR2.rotation.z = -t * 0.2; emG.material.opacity = 0.3 + 0.25 * room.fxK + 0.08 * Math.sin(t * 1.7); col.material.opacity = 0.05 + 0.05 * room.fxK;
    cry.forEach((m, k) => { const a = t * 0.25 + k / 8 * TAU; m.position.set(Math.sin(a) * 10.5, 7.5 + Math.sin(t * 1.1 + k) * 0.8, -20 + Math.cos(a) * 10.5); m.rotation.y = t * 1.5 + k; }); });
  tpPad(room, 14, 12);
  for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + 0.31, x = Math.sin(a) * 25, z = Math.cos(a) * 25; if (Math.abs(x) < 6) continue; const c = poly('lg_colonne', { h: 13 }); c.position.set(x * 1.17, 0, z * 1.17); g.add(c); }
  g.add(new THREE.HemisphereLight(th.hemi[0], th.hemi[1], 1.4));
  for (const [x, z, c] of [[-12, -8, '#b07aff'], [12, -8, '#5ae8c8'], [0, 14, '#ffd77a'], [0, -7, '#ffd77a']]) { const l = new THREE.PointLight(c, z === -7 ? 170 : 280, 70, 1.3); l.position.set(x, z === -7 ? 12 : 9, z); g.add(l); }   // la lumière du trône reste à distance : de trop près, le velours virait au rose vif
  particles(room, 200, '#c89aff', 0.4, 'up', [-26, 26, 0, 26, -26, 26], 2.2);
  // au nord, derrière le trône : la porte dorée du Panthéon
  room.areas.push({ r: [-3.4, 3.4, -29.4, -24], h: 0 });
  const veil = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 8), new THREE.MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); veil.position.set(0, 4, -29.8); veil.userData.noToon = true; g.add(veil);
  const dg = glow(g, 0, 4, -29.4, '#ffe36a', 12, 0.4); for (const s of [-1, 1]) bx(g, 0.8, 9, 0.8, gold, s * 2.7, 4.5, -29.9); bx(g, 6.2, 0.8, 0.8, gold, 0, 8.6, -29.9);
  S.doors.ligue5 = { k: 0, set(k) { this.k = k; veil.material.opacity = 0.15 + 0.5 * k; dg.material.opacity = 0.15 + 0.35 * k; } }; S.doors.ligue5.set(f0.ligue ? 1 : 0);
  S.maitre = room; room.camR = 30.2;
}

/* ---------- le Panthéon ---------- */
function buildPantheon() {
  const room = mkRoom('pantheon', 'Panthéon de la Ligue', { areas: [{ c: [0, 0, 18], h: 0 }], spawn: [0, 14], music: 'sanctuaire', cam: [0.5, 14], lim: [40, 40] });
  const g = room.group, gold = M('#e6bd52', { metalness: 0.5, roughness: 0.25, emissive: '#7a5200', emissiveIntensity: 0.5 });
  const fl = new THREE.Mesh(new THREE.CircleGeometry(21.2, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: texR(tileTex('#a89f8c', '#b08a3a', 9), 5.8, 5.8), roughness: 0.7, metalness: 0.05 })); fl.receiveShadow = true; g.add(fl);
  const wallM = new THREE.MeshStandardMaterial({ map: texR(X.stoneTex(), 14, 4), color: '#cfc4ac', roughness: 0.85, side: THREE.BackSide }); const drum = new THREE.Mesh(new THREE.CylinderGeometry(21, 21, 30, 48, 1, true), wallM); drum.position.y = 14; g.add(drum);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(21, 48, 14, 0, TAU, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#21376b', roughness: 0.6, side: THREE.BackSide })); dome.position.y = 29; dome.scale.y = 0.6; g.add(dome);
  const eye = glow(g, 0, 40, 0, '#fff6d0', 30, 0.9); const beam = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 5.4, 42, 20, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); beam.position.y = 21; beam.userData.noToon = true; g.add(beam);
  room.fx.push(t => { beam.material.opacity = 0.1 + 0.04 * Math.sin(t * 1.3); eye.material.opacity = 0.75 + 0.15 * Math.sin(t * 1.7); });
  // l'autel central et les six socles
  cyl(g, 3, 3.4, 1, M('#a59c8a'), 0, 0.5, -3, 32); cyl(g, 3.2, 3.2, 0.14, gold, 0, 1.05, -3, 32); const tr = poly('lg_trophee', { h: 3.4 }); tr.position.set(0, 1.1, -3); g.add(tr); room.col(0, -3, 3.4);
  S.peds = [];
  for (let i = 0; i < 6; i++) { const a = Math.PI + (i - 2.5) * 0.44, x = Math.sin(a) * 13.5, z = Math.cos(a) * 13.5;
    cyl(g, 1.7, 2, 1.2, M('#a59c8a'), x, 0.6, z, 20); cyl(g, 1.85, 1.85, 0.14, gold, x, 1.25, z, 20); room.col(x, z, 2);
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, opacity: 0, depthWrite: false })); spr.position.set(x, 3.6, z); spr.scale.setScalar(0.01); spr.userData.noToon = true; g.add(spr);
    const gl = glow(g, x, 3.4, z, '#ffe36a', 8, 0); const ray = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.7, 26, 14, 1, true), new THREE.MeshBasicMaterial({ color: '#fff0b8', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); ray.position.set(x, 14, z); ray.userData.noToon = true; g.add(ray);
    S.peds.push({ x, z, spr, gl, ray }); }
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU + 0.26; if (Math.cos(a) > 0.2) continue;   // pas de colonne côté caméra : elles masqueraient la salle
    const c = poly('lg_colonne', { h: 16 }); c.position.set(Math.sin(a) * 19.6, 0, Math.cos(a) * 19.6); g.add(c); }
  for (const s of [-1, 1]) { const b = poly('lg_ange', { h: 6 }); b.position.set(s * 15, 0, 3); b.rotation.y = -s * 1.2; g.add(b); room.col(s * 15, 3, 1.8); }
  g.add(new THREE.HemisphereLight('#fff4d8', '#4a4030', 0.7));
  for (const [x, z] of [[0, 0], [-10, -8], [10, -8], [0, 10]]) { const l = new THREE.PointLight('#ffe9b0', 16, 60, 1.3); l.position.set(x, 10, z); g.add(l); }
  tpPad(room, 8.5, 7); photoTripod(room, -8.5, 7);
  room.fxK = 1; particles(room, 160, '#ffe9a0', 0.36, 'up', [-17, 17, 0, 26, -17, 17], 1.6);
  S.pantheon = room; room.camR = 19.6;   // la caméra ne sort pas du mur rond (sinon : le vide noir derrière)
}

/* =====================================================================
   LES COMBATS : une cinématique avant, une cinématique après
   ===================================================================== */
const LOOKS = {
  elite1: { model: 'woman3', colors: { Shirt: '#6b2fa0', Pants: '#1a1030', Hair: '#e8e0ff', Jacket: '#b07aff' }, scale: 1.06 },
  elite2: { model: 'man', colors: { Shirt: '#1f2a3a', Pants: '#0f141c', Hair: '#2a2a2a' }, scale: 1.12 },
  elite3: { model: 'woman1', colors: { White: '#f4efe4', Orange: '#e6bd52', Hair_Blond: '#f6e7a8' }, scale: 1.08 },
  andoni: { model: 'adventurer', colors: { Green: '#b8321a', LightGreen: '#ff8a3a', Brown: '#3a1a10', Brown2: '#1a0c08', Gold: '#ffd060' }, scale: 1.18 },
  lisa: { model: 'woman3', colors: { Shirt: '#2a9bd6', Pants: '#12365a', Hair: '#1d5f8a', Jacket: '#bfe6ff' }, scale: 1.1 },
  suicune: { model: 'hoodie', colors: { Purple: '#3a2a50', LightBlue: '#e8b85a', Hair: '#bfe6ff' }, scale: 1.16 },
  axel: { model: 'casual', colors: { LightBrown: '#2a75bb', LightBlue: '#1c2f5c', Hair: '#f2e6c4' }, scale: 1.18 },   // un homme : blouson d'aviateur bleu ciel, cheveux blonds
  wiwi: { model: 'hoodie', colors: { Purple: '#2a1450', LightBlue: '#e6bd52', Hair: '#1a1a22' }, scale: 1.22 },
  soin: { model: 'woman1', colors: { White: '#ffffff', Orange: '#ff8ab0', Hair_Blond: '#ff9ac0' } },
  heraut: { model: 'man', colors: { Shirt: '#f2efe6', Pants: '#1c2f5c', Hair: '#6a6a6a' }, scale: 1.05 },
};
const ELITE_POS = {
  eliteA: { C: [0, 37.5], side: [6.5, 26.5], back: [0, 49], trig: (x, z) => z < 46.5 && z > 38 && Math.abs(x) < 3.6 },
  eliteB: { C: [0, -8], side: [6.5, -17.5], back: [0, 0.5], trig: (x, z) => z < -2.6 && z > -14 && Math.abs(x) < 3.6 },
  eliteC: { C: [0, -53], side: [7, -63], back: [0, -41], trig: (x, z) => z < -46 && z > -66 },
};
/** un travelling : la caméra glisse d'un plan à l'autre */
async function dolly(ms, e0, l0, e1, l1) { cine(e0, l0, true); await X.anim(ms, k => { const c = A.ADV.cine; if (!c) return; const e = k * k * (3 - 2 * k); c.pos.lerpVectors(e0, e1, e); c.look.lerpVectors(l0, l1, e); }); }
async function fight(o) {
  const ADV = A.ADV, f = F(); if (S.busy || X.LS.busy || f[o.T.flag]) return; S.busy = true; ADV.lock = true;
  const p = A.P(), room = ROOMS[o.room], n = npc(o.npcId), Cw = room.toWorld(o.C[0], o.C[1]);
  try {
    p.tpos.copy(room.toWorld(o.C[0], o.C[1] + 9.5)); p.tyaw = Math.PI;
    if (n) { n.char.group.position.copy(room.toWorld(o.C[0], o.C[1] - 10.5)); n.char.lookAt(p.tpos.x, p.tpos.z); }
    await o.intro(n, room, Cw);
    A.closeDialog(); endCine();
    const won = await startDuoBattle({ foes: [{ name: o.T.name, title: o.T.title, team: o.T.team, tier: 2 }], arena: { x: Cw.x, y: Cw.y, z: Cw.z, yaw: Math.PI }, music: o.T.music || 'champion', title: o.T.banner || o.T.title2,
      placeTrainer: (pos, yaw) => { p.tpos.copy(pos); p.tyaw = yaw; } });
    ADV.lock = true;   // le combat Duo rend la main en finissant : on la reprend pour la cinématique de fin
    if (won === null) { S.cool = o.T.id; await say(null, 'Il te faut au moins deux Pokémon en forme pour un combat Duo.'); p.tpos.copy(room.toWorld(o.back[0], o.back[1])); return; }
    if (won) { f[o.T.flag] = true; p.money += o.T.prize; await o.won(n, room, Cw); }
    else await o.lost(n, room, Cw);
    A.X().saveGame(); A.X().updateHUD && A.X().updateHUD(true);
  } finally { A.closeDialog(); endCine(); S.busy = false; ADV.lock = false; }
}
const eliteFight = E => { const P = ELITE_POS[E.id], who = `${E.title} ${E.name}`; return fight({ T: E, room: 'victoire', npcId: E.id, C: P.C, back: P.back,
  intro: async (n, room, Cw) => {
    if (n) n.char.emote && n.char.emote('!'); Sound.sfx && Sound.sfx('drop', 0.5); shake(0.3);
    A.X().toast(`⚔️ ${who} te barre la route !`, 2600);
    await dolly(1900, V3(Cw.x + 9, Cw.y + 7, Cw.z + 15), V3(Cw.x, Cw.y + 1.6, Cw.z - 6), V3(Cw.x + 3.4, Cw.y + 2.6, Cw.z - 4.5), V3(Cw.x, Cw.y + 1.7, Cw.z - 10.5));
    for (const l of E.intro) { if (n) n.char.play('talk'); await say(who, l); }
  },
  won: async (n, room, Cw) => {
    cine(V3(Cw.x - 3.2, Cw.y + 2.4, Cw.z - 5), V3(Cw.x, Cw.y + 1.6, Cw.z - 10.5), true); if (n) n.char.play('no');
    for (const l of E.lose) { if (n) n.char.play('talk'); await say(who, l); }
    await say(null, `Tu remportes ${E.prize} ₽ !`); A.closeDialog();
    if (n) { const w = room.toWorld(P.side[0], P.side[1]); await A.walkW(n, w.x, w.z, 3.4); n.char.lookAt(Cw.x, Cw.z); }
  },
  lost: async n => { await say(who, 'La Caverne de la Victoire porte mal son nom, pour toi. Reviens plus fort !');
    await X.blackout(pp => X.placeOut(pp, 3, -93, 0, true), [['Soigneuse de la Ligue', 'Te revoilà… Un Topdresseur t\'a porté jusqu\'à la bouche de la caverne. J\'ai soigné toute ton équipe : retournes-y quand tu es prêt.']]); },
}); };
const conseilFight = i => { const T = CONSEIL[i], id = 'ligue' + (i + 1), th = TH[T.theme]; return fight({ T, room: id, npcId: T.id, C: [0, -7.5], back: [0, 16],
  intro: async (n, room) => {
    const Wp = (x, y, z) => V3(room.x + x, OY + y, room.z + z);
    room.fxT = 1; Sound.sfx && Sound.sfx('drop', 0.7); shake(0.45);
    A.X().toast(`⚔️ ${T.banner}`, 4200);
    await dolly(3800, Wp(15, 17, 32), Wp(0, 4, -8), Wp(-10, 4.6, 0), Wp(0, 3, -18));
    if (n) { n.char.play('wave'); sparkle(Wp(0, 2, -18), 2.4, th.main, 30, 4); }
    await dolly(1500, Wp(-10, 4.6, 0), Wp(0, 3, -18), Wp(-2.8, 2.5, -12.2), Wp(0, 2.1, -18));
    for (const l of T.intro) { if (n) n.char.play('talk'); await say(T.name, l); }
    shake(0.4); sparkle(Wp(0, 3, -18), 3, th.main, 40, 5);
  },
  won: async (n, room) => {
    const Wp = (x, y, z) => V3(room.x + x, OY + y, room.z + z), f = F();
    room.fxT = 0.25;
    cine(Wp(2.8, 2.5, -12.4), Wp(0, 2, -18), true); if (n) n.char.play('no');
    for (const l of T.lose) { if (n) n.char.play('talk'); await say(T.name, l); }
    await say(null, `Tu remportes ${T.prize} ₽ !`); A.closeDialog();
    const side = n ? (async () => { const w = room.toWorld(7, -15); await A.walkW(n, w.x, w.z, 3.2); n.char.lookAt(room.x, room.z - 30); })() : null;   // il s'écarte : la caméra passe au-dessus de l'estrade sans lui couper la tête
    await Promise.all([dolly(1900, Wp(2.8, 2.5, -12.4), Wp(0, 2, -18), Wp(0, 7, -12), Wp(0, 5.5, -38)), side]);
    Sound.sfx && Sound.sfx('door', 0.8); shake(0.45);
    await X.anim(1900, k => S.doors[id].set(1 - k));
    sparkle(Wp(0, 5.5, -37), 3.4, th.main, 40, 4.4); Sound.jingle && Sound.jingle('item');
    await say(null, `🔓 Le voile de lumière se dissipe : la voie vers ${th.next} est ouverte !`);
    if (i === 3) await say(null, '🏅 Le Conseil des 4 est vaincu ! Derrière la dernière porte, sous la verrière, t\'attend le Maître de la Ligue.');
    if (CONSEIL.every(c => f[c.flag])) f.conseil = true;
  },
  lost: async (n, room) => { await say(T.name, T.win); room.fxT = 0.5;
    await X.blackout(() => putIn('ligue0', 7.5, 9.5, Math.PI / 2), [['Soigneuse de la Ligue', `${T.name} t'a fait redescendre… J'ai soigné toute ton équipe. Reprends ton souffle : l'élévateur sacré, au fond du hall, te ramène à son étage.`]]); },
}); };
const maitreFight = () => fight({ T: { ...MAITRE, title: 'Maître' }, room: 'ligue5', npcId: 'wiwi', C: [0, -2], back: [0, 18],
  intro: async (n, room) => {
    const Wp = (x, y, z) => V3(room.x + x, OY + y, room.z + z);
    room.fxT = 1; shake(0.3);
    await dolly(5600, Wp(23, 6, 15), Wp(0, 10, -22), Wp(-17, 13, 8), Wp(0, 6, -20));
    A.X().toast('👑 MAÎTRE DE LA LIGUE · WIWI, le Créateur', 4600);
    await dolly(2300, Wp(-17, 13, 8), Wp(0, 6, -20), Wp(2.6, 2.7, -7), Wp(0, 2.2, -12.5));
    for (const l of MAITRE.intro) { if (n) n.char.play('talk'); await say('Maître WiWi', l); }
    shake(0.5); sparkle(Wp(0, 3, -12.5), 3.4, '#c89aff', 44, 5); Sound.sfx && Sound.sfx('drop', 0.8);
  },
  won: async (n, room) => {
    const Wp = (x, y, z) => V3(room.x + x, OY + y, room.z + z);
    room.fxT = 0.3;
    cine(Wp(-2.6, 2.6, -7.2), Wp(0, 2.1, -12.5), true);
    await say('Maître WiWi', MAITRE.lose[0]); if (n) n.char.play('talk'); await say('Maître WiWi', MAITRE.lose[1]);
    A.closeDialog();
    if (n) await X.anim(2600, k => { n.char.group.rotation.x = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.5; });   // il s'incline
    if (n) n.char.group.rotation.x = 0;
    await say(null, 'WiWi s\'incline devant toi, le sourire aux lèvres.');
    if (n) n.char.play('wave'); await say('Maître WiWi', MAITRE.lose[2]);
    await say(null, `Tu remportes ${MAITRE.prize} ₽ !`); A.closeDialog();
    S.doors.ligue5.set(1);
    await hallOfFame();
  },
  lost: async n => { await say('Maître WiWi', MAITRE.win);
    await X.blackout(() => putIn('ligue0', 7.5, 9.5, Math.PI / 2), [['Soigneuse de la Ligue', 'Le Maître en personne t\'a raccompagné jusqu\'ici. Ton équipe est soignée. Tu as battu le Conseil des 4 : l\'élévateur sacré te ramène directement devant lui.']]); },
});

/* ---------- la photo du Panthéon : le dresseur et ses six Pokémon, puis encadrée dans sa chambre ----------
   L'image (un JPEG) est rangée à part dans le navigateur (clé pokewiwi_photo_<id>) pour ne pas alourdir la sauvegarde ;
   la sauvegarde garde l'id, la date et l'équipe (p.adv.hofPhoto). */
const PHOTO_KEY = 'pokewiwi_photo_';
const PH = { id: null, url: null, shown: undefined, mesh: null, frame: null, sign: null };
function photoUrl() {
  const p = A.P(), h = p && p.adv && p.adv.hofPhoto; if (!h) return null;
  if (PH.id !== h.id) { PH.id = h.id; PH.url = null; try { PH.url = localStorage.getItem(PHOTO_KEY + h.id); } catch (e) { } }
  return PH.url;
}
/** l'image affichée à l'écran, mise en page façon photo souvenir (bord blanc, légende) */
function snapPhoto() {
  const W = 880, H = 600, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  composer.render(); const src = renderer.domElement;   // le rendu du jeu, avec son bloom et son étalonnage
  c.fillStyle = '#fbf7ee'; c.fillRect(0, 0, W, H);
  const iw = W - 50, ih = H - 130, dr = iw / ih; let sw = src.width, sh = src.height, sx = 0, sy = 0;
  if (sw / sh > dr) { sw = sh * dr; sx = (src.width - sw) / 2; } else { sh = sw / dr; sy = (src.height - sh) / 2; }
  c.drawImage(src, sx, sy, sw, sh, 25, 25, iw, ih);
  c.strokeStyle = 'rgba(60,40,10,0.25)'; c.lineWidth = 2; c.strokeRect(25, 25, iw, ih);
  c.textAlign = 'center'; c.fillStyle = '#3a2a10'; c.font = 'bold 34px Georgia, serif'; c.fillText('🏆 Panthéon de la Ligue Pokémon', W / 2, H - 62);
  c.fillStyle = '#7a6235'; c.font = 'italic 24px Georgia, serif';
  c.fillText(`${pseudo()}, Maître de la Ligue, et son équipe · ${new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}`, W / 2, H - 26);
  return cv.toDataURL('image/jpeg', 0.84);
}
function keepPhoto(url, team) {
  const p = A.P(), old = p.adv.hofPhoto && p.adv.hofPhoto.id, id = Date.now().toString(36);
  p.adv.hofPhoto = { id, date: Date.now(), team: team.map(m => ({ dex: m.dex, shiny: !!m.shiny, name: m.name, level: m.level })) };
  PH.id = id; PH.url = url;
  try { localStorage.setItem(PHOTO_KEY + id, url); if (old) localStorage.removeItem(PHOTO_KEY + old); } catch (e) { console.warn('Photo du Panthéon : place insuffisante dans le navigateur', e); }
}
function flash() {
  const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:9998;background:#fff;opacity:1;pointer-events:none;transition:opacity .8s ease-out';
  document.body.appendChild(d); requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '0'; })); setTimeout(() => d.remove(), 900);
}
/** la photo en grand ; une touche ou un clic la referme */
function showPhoto(url, sub) {
  return new Promise(res => {
    const t0 = Date.now(), d = document.createElement('div');
    d.style.cssText = 'position:fixed;inset:0;z-index:9999;background:rgba(10,8,24,.8);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;opacity:0;transition:opacity .35s;cursor:pointer';
    const im = new Image(); im.src = url; im.alt = 'Photo du Panthéon';
    im.style.cssText = 'max-width:min(88vw,860px);max-height:76vh;border-radius:4px;box-shadow:0 20px 60px rgba(0,0,0,.65);transform:rotate(-2deg) scale(.9);transition:transform .55s cubic-bezier(.2,1.4,.4,1)';
    const t = document.createElement('div'); t.textContent = sub; t.style.cssText = 'color:#fff;font:600 17px system-ui,sans-serif;text-align:center;text-shadow:0 2px 6px #000;padding:0 20px';
    d.append(im, t); document.body.appendChild(d);
    requestAnimationFrame(() => requestAnimationFrame(() => { d.style.opacity = '1'; im.style.transform = 'rotate(-1.2deg) scale(1)'; }));
    const close = () => { removeEventListener('keydown', key, true); d.style.opacity = '0'; setTimeout(() => d.remove(), 360); res(); };
    const key = e => { e.stopImmediatePropagation(); e.preventDefault(); if (Date.now() - t0 > 600) close(); };
    addEventListener('keydown', key, true); d.addEventListener('click', () => { if (Date.now() - t0 > 600) close(); });
  });
}
/** la séance photo : le dresseur face à l'objectif, ses six Pokémon autour de lui, au pied de l'autel */
async function photoShoot(ceremony) {
  const p = A.P(), room = S.pantheon, Wp = (x, y, z) => V3(room.x + x, OY + y, room.z + z), team = teamOf(p).slice(0, 6);
  const w = npc('wiwiP'), wPos = w && w.char.group.position.clone(), sprs = [];
  await A.fade(true);
  putIn('pantheon', 0, 5.3, 0);   // tyaw 0 : il regarde vers +z, donc vers l'appareil
  S.photo = true;   // WiWi, le téléporteur et l'appareil sortent du cadre
  for (const pd of S.peds) pd.spr.visible = false;
  // un arc autour du dresseur : les plus éloignés un peu plus grands, pour que tous paraissent de la même taille
  const at = [[-2.8, 3.8, 3], [2.8, 3.8, 3], [-6, 2.6, 3.4], [6, 2.6, 3.4], [-10.2, 0.8, 3.8], [10.2, 0.8, 3.8]];
  team.forEach((m, i) => { const [x, z, sc] = at[i], sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(m.dex, !!m.shiny), transparent: true, alphaTest: 0.08 }));
    sp.scale.setScalar(sc); sp.position.set(x, sc * 0.5, z); sp.userData.noToon = true; room.group.add(sp); sprs.push(sp); });
  cine(Wp(0, 2.6, 14), Wp(0, 2.4, 2.5), true);
  await wait(500); await A.fade(false);
  await say(ceremony ? 'Maître WiWi' : null, ceremony ? 'Tout le monde regarde l\'objectif… Souriez ! Trois… deux… un…' : '📸 Le retardateur se déclenche… Tout le monde regarde l\'objectif ! Trois… deux… un…');
  A.closeDialog(); await wait(450);
  const url = snapPhoto(); flash(); Sound.sfx && Sound.sfx('swish', 0.7); Sound.sfx && Sound.sfx('bell', 0.5);
  keepPhoto(url, team);
  await wait(700);
  await showPhoto(url, '📸 Clic ! La photo sera encadrée dans ta chambre, à Bourg-Pépère. (Appuie sur une touche)');
  await A.fade(true);
  for (const sp of sprs) { room.group.remove(sp); sp.material.dispose(); }
  for (const pd of S.peds) pd.spr.visible = true;
  S.photo = false; showPeds(true);
  if (w && wPos) { w.char.group.position.copy(wPos); w.char.group.visible = true; w.char.lookAt(room.x, room.z - 3); }
  if (ceremony) putIn('pantheon', 0, 9, Math.PI); else { putIn('pantheon', -8.5, 9.6, Math.PI); endCine(); }
  await wait(300); await A.fade(false);
  A.X().saveGame();
}
/** l'appareil photo sur son trépied, dans le Panthéon (on peut reprendre la photo avec son équipe du moment) */
function photoTripod(room, x, z) {
  const g = new THREE.Group(); room.group.add(g); g.userData.anim = true; const wood = M('#6b4a2e'), dark = M('#22252b', { roughness: 0.35, metalness: 0.3 }), brass = M('#e6bd52', { metalness: 0.45, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.4 });
  for (let k = 0; k < 3; k++) { const a = k / 3 * TAU + 0.5, leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 2.7, 6), wood); leg.position.set(x + Math.sin(a) * 0.45, 1.25, z + Math.cos(a) * 0.45); leg.rotation.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2); leg.castShadow = true; g.add(leg); }
  bx(g, 1.1, 0.75, 0.8, dark, x, 2.85, z); bx(g, 1.16, 0.1, 0.86, brass, x, 3.26, z);
  const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.3, 0.5, 16).rotateX(Math.PI / 2), dark); lens.position.set(x, 2.85, z - 0.6); g.add(lens);
  const glass = new THREE.Mesh(new THREE.CircleGeometry(0.2, 16), new THREE.MeshBasicMaterial({ color: '#7ac8ff' })); glass.position.set(x, 2.85, z - 0.86); glass.rotation.y = Math.PI; glass.userData.noToon = true; g.add(glass);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff6c8' })); bulb.position.set(x + 0.4, 3.5, z); bulb.userData.noToon = true; bulb.userData.anim = true; g.add(bulb);
  const gl = glow(g, x + 0.4, 3.5, z, '#fff0b0', 1.6, 0.5); room.fx.push(t => { g.visible = !S.photo; gl.material.opacity = 0.35 + 0.25 * Math.max(0, Math.sin(t * 2.2)); });
  room.col(x, z, 0.9);
  spot(room, x, z, '📸 Prendre une photo de groupe avec ton équipe', () => photoShoot(false), 2.6);
}
/** le cadre de la chambre (mur du fond, au-dessus du lit, devant le cadre vide) ; il n'apparaît qu'une fois la photo prise */
function buildPhotoFrame() {
  const room = ROOMS.maison_joueur; if (!room || !room.group || PH.frame) return;
  const g = new THREE.Group(); g.position.set(-11, 2.55, -10.16); g.visible = false; room.group.add(g);
  const wood = M('#7a4a22', { roughness: 0.6 }), gold = M('#e6bd52', { metalness: 0.45, roughness: 0.3, emissive: '#7a5200', emissiveIntensity: 0.35 });
  bx(g, 2.84, 2.08, 0.14, wood, 0, 0, 0); bx(g, 2.62, 1.86, 0.16, gold, 0, 0, 0.02);
  const ph = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.64), new THREE.MeshBasicMaterial({ color: '#ffffff' })); ph.position.z = 0.115; ph.userData.noToon = true; g.add(ph);
  const plate = canvasTex(256, 48, (c, W, H) => { c.fillStyle = '#e6bd52'; c.fillRect(0, 0, W, H); c.fillStyle = '#4a3410'; c.font = 'bold 24px Georgia, serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('Panthéon de la Ligue', W / 2, H / 2 + 1); });
  const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.22), new THREE.MeshBasicMaterial({ map: plate })); pl.position.set(0, -1.2, 0.04); pl.userData.noToon = true; g.add(pl);
  g.traverse(o => { o.userData.anim = true; });
  PH.frame = g; PH.mesh = ph;
  // le cadre vide accroché là d'origine : on le décroche quand la photo arrive
  { const b = new THREE.Box3(), c = new THREE.Vector3(); room.group.updateMatrixWorld(true); PH.old = room.group.children.find(o => o !== g && !b.setFromObject(o).isEmpty() && (b.getCenter(c), Math.abs(c.x - room.x + 11) < 0.4 && Math.abs(c.z - room.z + 10.23) < 0.3 && Math.abs(c.y - (room.y ?? 0) - 3.2) < 0.4)) || null; }
  const w = room.toWorld(-11, -5.5);
  PH.sign = { x: w.x, z: w.z, r: 0.001, prompt: '🖼️ Regarder la photo du Panthéon', lines: [], act: async () => { const u = photoUrl(); if (u) await showPhoto(u, '🏆 Toi et ton équipe, au Panthéon de la Ligue. (Appuie sur une touche)'); } };
  A.ADV.signs.push(PH.sign);
}
function photoFrameSync() {
  if (!PH.frame) { buildPhotoFrame(); if (!PH.frame) return; }
  const u = photoUrl(); if (u === PH.shown) return;
  PH.shown = u; PH.frame.visible = !!u; PH.sign.r = u ? 3.6 : 0.001; if (PH.old) PH.old.visible = !u;
  if (!u) return;
  const im = new Image(); im.onload = () => { if (PH.shown !== u) return; const t = new THREE.Texture(im); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; const old = PH.mesh.material.map; PH.mesh.material.map = t; PH.mesh.material.needsUpdate = true; if (old) old.dispose(); }; im.src = u;
}

/* ---------- le Panthéon : l'équipe monte sur les socles ---------- */
function showPeds(instant) {
  const team = teamOf(A.P()).slice(0, 6);
  S.peds.forEach((pd, i) => { const m = team[i]; if (!m) { pd.spr.material.opacity = 0; pd.gl.material.opacity = 0; pd.ray.material.opacity = 0; return; }
    pd.spr.material.map = monTexture(m.dex, !!m.shiny); pd.spr.material.needsUpdate = true;
    if (instant) { pd.spr.material.opacity = 1; pd.spr.scale.setScalar(4.4); pd.gl.material.opacity = 0.45; pd.ray.material.opacity = 0.14; } else { pd.spr.material.opacity = 0; pd.spr.scale.setScalar(0.01); pd.gl.material.opacity = 0; pd.ray.material.opacity = 0; } });
  return team;
}
async function hallOfFame() {
  const ADV = A.ADV, f = F(), room = S.pantheon, Wp = (x, y, z) => V3(room.x + x, OY + y, room.z + z), was = S.busy;
  S.busy = true; ADV.lock = true; S.hof = true;
  try {
    await A.fade(true); putIn('pantheon', 0, 9, Math.PI);
    const w = npc('wiwiP'); if (w) { w.char.group.visible = true; w.char.group.position.copy(room.toWorld(-3.6, 6.5)); w.char.lookAt(room.x, room.z - 3); }
    const team = showPeds(false);
    cine(Wp(0, 6.5, 17), Wp(0, 4, -8), true); await wait(500); await A.fade(false);
    if (w) w.char.play('talk');
    await say('Maître WiWi', 'Voici le Panthéon. Ici sont gravés, pour toujours, les noms de ceux qui ont vaincu la Ligue… et ceux de leurs Pokémon.');
    A.closeDialog();
    for (let i = 0; i < team.length; i++) { const m = team[i], pd = S.peds[i];
      cine(Wp(pd.x * 0.5, 5.8, pd.z * 0.5), Wp(pd.x, 3.4, pd.z), false); Sound.sfx && Sound.sfx('confirm', 0.6); sparkle(Wp(pd.x, 3.4, pd.z), 1.8, '#ffe36a', 22, 3);   // caméra à mi-chemin, au-dessus du trophée : il ne masque plus le socle
      await X.anim(950, k => { const e = 1 - (1 - k) * (1 - k); pd.spr.material.opacity = e; pd.spr.scale.setScalar(4.4 * (0.3 + 0.7 * e)); pd.gl.material.opacity = 0.45 * e; pd.ray.material.opacity = 0.14 * e; });
      A.X().toast(`✨ ${m.name || 'Pokémon'} · N. ${m.level}`, 1700); await wait(750); }
    await dolly(2600, Wp(0, 5, 12), Wp(0, 4, -8), Wp(0, 9.5, 19), Wp(0, 3, -6));   // plan large : les six socles en haut, le joueur en bas
    Sound.jingle && Sound.jingle('victory'); shake(0.3);
    f.ligue = true; f.pantheonVu = true;
    await say(null, `🏆 ${pseudo()} entre au Panthéon ! Te voilà MAÎTRE DE LA LIGUE POKÉMON WIWI !`);
    if (w) w.char.play('talk');
    await say('Maître WiWi', 'Attends, {nom} ! Avant tout le reste : une photo pour l\'histoire. Toi et ton équipe, au pied de l\'autel.');
    A.closeDialog(); await photoShoot(true);
    cine(Wp(0, 9.5, 19), Wp(0, 3, -6), true);
    if (w) w.char.play('talk');
    await say('Maître WiWi', 'J\'ai imaginé chaque épreuve de ce monde. Je n\'avais pas imaginé que quelqu\'un les surmonterait aussi bien. Bravo, {nom}.');
    await say('Maître WiWi', 'Mais une histoire ne s\'arrête pas au générique. Complète le WiWiDex : le Charme WiWi et les Îles Célestes n\'attendent que le Maître.');
    await say(null, '🔓 Le plafond de niveau est levé : tes Pokémon peuvent désormais atteindre le niveau 100.');
    if (w) w.char.play('wave');
    await say('Maître WiWi', 'Le téléporteur, là, à ta droite, te ramène à Bourg-Pépère. Va voir ta maman : elle doit être morte d\'inquiétude… et de fierté.');
    await say(null, '— PokeWiwi — Un monde imaginé par WiWi. Merci d\'avoir joué jusqu\'au bout !');
    A.closeDialog(); endCine(); A.X().saveGame(); A.X().updateHUD && A.X().updateHUD(true);
  } finally { A.closeDialog(); endCine(); S.hof = false; if (!was) { S.busy = false; ADV.lock = false; } }
}

/* =====================================================================
   PERSONNAGES, PORTES, MISE À JOUR
   ===================================================================== */
export function sallesNpcs() {
  const defs = [];
  for (const E of ELITES) { const P = ELITE_POS[E.id];
    defs.push({ id: E.id, name: E.name, title: E.title, look: LOOKS[E.look], room: 'victoire', at: [P.C[0], P.C[1] - 10.5, 0], talk: n => (F()[E.flag] ? A.talk(n, [E.lose[E.lose.length - 1]]) : eliteFight(E)) }); }
  CONSEIL.forEach((T, i) => defs.push({ id: T.id, name: T.name, title: T.title, look: LOOKS[T.id], room: 'ligue' + (i + 1), at: [0, -18, 0], talk: n => (F()[T.flag] ? A.talk(n, [T.after]) : conseilFight(i)) }));
  defs.push({ id: 'wiwi', name: 'WiWi', title: 'Maître', look: LOOKS.wiwi, room: 'ligue5', at: [0, -12.5, 0], talk: n => (F().ligue ? A.talk(n, ['Le Panthéon est derrière le trône, {nom}. Il porte ton nom, maintenant.'.replace('{nom}', pseudo()), 'Moi ? Je retourne écrire la suite. Un monde, ça ne se termine jamais vraiment.']) : maitreFight()) });
  defs.push({ id: 'wiwiP', name: 'WiWi', title: 'Maître', look: LOOKS.wiwi, room: 'pantheon', at: [-3.6, 6.5, 2.6], when: () => !!S.hof && !S.photo, talk: n => A.talk(n, ['Regarde-les. Ils l\'ont bien mérité.']) });
  defs.push({ id: 'ligueSoin0', name: 'Soigneuse de la Ligue', look: LOOKS.soin, room: 'ligue0', at: [12, 8.3, -0.6], talk: async () => { await say('Soigneuse de la Ligue', 'Bienvenue au Palais. Entre deux étages, redescends me voir : je soigne les équipes de tous les challengers.'); healAll(A.P()); Sound.heal && Sound.heal(); A.X().toast('💚 Toute ton équipe est soignée !', 2800); A.X().updateHUD && A.X().updateHUD(true); A.X().saveGame(); } });
  defs.push({ id: 'ligueHeraut', name: 'Héraut de la Ligue', look: LOOKS.heraut, room: 'ligue0', at: [-9, 12, 0.9], talk: n => A.talk(n, ['Challenger aux huit badges, le Palais te salue ! Quatre étages, quatre membres du Conseil : Andoni, Lisa, « Suicune » et Axel. Au cinquième, le Maître.', 'Chaque combat est un combat Duo : deux Pokémon de chaque côté. Niveau 82 à 85 pour le Conseil, 88 pour le Maître.', 'Tes Pokémon ne dépasseront pas le niveau 88 tant que le Maître tient debout. Ici, on gagne par la stratégie.', 'La dalle dorée, au fond à gauche, est l\'élévateur sacré : il te ramène à l\'étage le plus haut que tu as atteint.']) });
  for (const d of defs) if (d.when) S.whenDefs.push(d);
  return defs;
}
/** le plus haut étage atteint (1 à 5) */
const topFloor = f => { let n = 1; for (const T of CONSEIL) { if (f[T.flag]) n++; else break; } return n; };
const DOORS = () => [
  { room: 'ligue0', x: 0, z: -27, to: { room: 'ligue1', lx: 0, lz: 31, yaw: Math.PI } },
  ...[1, 2, 3, 4].map(i => ({ room: 'ligue' + i, x: 0, z: 35.2, to: i === 1 ? { room: 'ligue0', lx: 0, lz: -22, yaw: 0 } : { room: 'ligue' + (i - 1), lx: 0, lz: -32, yaw: 0 } })),
  ...[1, 2, 3, 4].map(i => ({ room: 'ligue' + i, x: 0, z: -37, need: CONSEIL[i - 1].flag, msg: `Un voile de lumière barre la porte. Il ne tombera que si tu bats ${CONSEIL[i - 1].name}.`, to: i === 4 ? { room: 'ligue5', lx: 0, lz: 22, yaw: Math.PI } : { room: 'ligue' + (i + 1), lx: 0, lz: 31, yaw: Math.PI } })),
  { room: 'ligue5', x: 0, z: 26, to: { room: 'ligue4', lx: 0, lz: -32, yaw: 0 } },
  { room: 'ligue5', x: 0, z: -27.6, need: 'ligue', msg: 'La porte dorée du Panthéon ne s\'ouvre qu\'au vainqueur du Maître.', to: { room: 'pantheon', lx: 0, lz: 13, yaw: Math.PI }, after: () => { showPeds(true); if (!F().pantheonVu) hallOfFame(); } },
  { room: 'pantheon', x: 0, z: 16.6, to: { room: 'ligue5', lx: 0, lz: -24.9, yaw: 0 } },
  { room: 'pantheon', x: 8.5, z: 7, tp: true, r: 1.4, to: { room: 'maison_joueur', lx: -1, lz: 3, yaw: Math.PI } },
  { room: 'ligue5', x: 14, z: 12, tp: true, r: 1.4, to: { room: 'maison_joueur', lx: -1, lz: 3, yaw: Math.PI } },
];
export function buildSalles(api, ctx) {
  A = api; X = ctx;
  loadPolys(['lg_torche', 'lg_colonne', 'lg_brasero', ...Object.values(PK), 'lg_garde', 'lg_chevalier', 'lg_sage', 'lg_ange', 'lg_banniere', 'lg_banniere_mur', 'lg_couronne', 'lg_trophee', 'lg_epee']);
  S.puz = []; S.doors = {}; S.auras = {}; S.peds = []; S.chests = [];
  buildCave(); buildHall(); for (let i = 0; i < 4; i++) buildChamber(i); buildMaitre(); buildPantheon();
  S.doorList = DOORS();
  buildPhotoFrame();   // le cadre de la chambre, à Bourg-Pépère
  // l'élévateur sacré du hall
  { const room = ROOMS.ligue0, g = room.group, m = cyl(g, 2.2, 2.2, 0.12, M('#e6bd52', { metalness: 0.5, roughness: 0.25, emissive: '#ffcf5a', emissiveIntensity: 0.5 }), -12, 0.06, -20, 32); m.userData.anim = true; const gl = glow(g, -12, 2.4, -20, '#ffe36a', 9, 0.35); room.fx.push(t => { gl.material.opacity = 0.25 + 0.15 * Math.sin(t * 2.4); });
    spot(room, -12, -20, 'Élévateur sacré (monter à l\'étage atteint)', async () => { const f = F(), n = topFloor(f); if (n <= 1) return say(null, 'La dalle dorée reste froide. Elle ne s\'éveillera que lorsque tu auras battu un membre du Conseil.'); await say(null, n === 5 ? 'La dalle s\'illumine… Elle t\'emporte jusqu\'à la salle du Maître.' : `La dalle s'illumine… Elle t'emporte au ${['', '', 'deuxième', 'troisième', 'quatrième'][n]} étage.`); A.closeDialog(); await X.goRoomD(n === 5 ? { room: 'ligue5', lx: 0, lz: 22, yaw: Math.PI } : { room: 'ligue' + n, lx: 0, lz: 31, yaw: Math.PI }, 'drop'); }, 2.6); }
}
export function sallesSync(f) {
  f = f || {};
  for (const P of S.puz) { if (f[P.flag] && !P.done) P.solveNow(); else if (!f[P.flag] && P.done) P.unsolve(); }
  for (const c of S.chests) (f[c.flag] ? c.open : c.close)();
  CONSEIL.forEach((T, i) => { const id = 'ligue' + (i + 1), D = S.doors[id], room = ROOMS[id]; if (D && !S.busy) D.set(f[T.flag] ? 0 : 1); if (room && !S.busy) room.fxT = f[T.flag] ? 0.25 : 0.5; });
  if (S.doors.ligue5 && !S.busy) S.doors.ligue5.set(f.ligue ? 1 : 0);
  const by = A && A.ADV.byId; if (!by) return;
  for (const E of ELITES) { const n = by[E.id], P = ELITE_POS[E.id]; if (n && f[E.flag] && !S.busy) { n.char.group.position.copy(ROOMS.victoire.toWorld(P.side[0], P.side[1])); n.char.group.rotation.y = -0.6; } }
}
export function sallesUpdate(dt, p) {
  if (!A || !p) return;
  const ADV = A.ADV, f = F() || {}, room = p.island && p.island.interior ? p.island : null, id = room && room.id;
  if (ADV.byId) for (const d of S.whenDefs) { const n = ADV.byId[d.id]; if (n) n.char.group.visible = !!d.when(f); }
  photoFrameSync();
  if (!room || RX0[id] === undefined) return;
  const lx = p.tpos.x - room.x, lz = p.tpos.z - room.z;
  if (room.fxT !== undefined) room.fxK += (room.fxT - room.fxK) * (1 - Math.exp(-dt * 1.3));
  if (id === 'victoire') for (const P of S.puz) P.update(dt, lx, lz, p);
  if (ADV.lock || S.busy || X.LS.busy) return;
  // les combats qui se déclenchent quand on avance
  if (id === 'victoire') for (const E of ELITES) { if (f[E.flag]) continue; const inT = ELITE_POS[E.id].trig(lx, lz); if (S.cool === E.id) { if (!inT) S.cool = null; continue; } if (inT) { eliteFight(E); return; } }
  const fl = /^ligue([1-4])$/.exec(id);
  if (fl) { const T = CONSEIL[fl[1] - 1], inT = lz < 9; if (!f[T.flag]) { if (S.cool === T.id) { if (!inT) S.cool = null; } else if (inT) { conseilFight(fl[1] - 1); return; } } }
  if (id === 'ligue5' && !f.ligue) { const inT = lz < 12; if (S.cool === MAITRE.id) { if (!inT) S.cool = null; } else if (inT) { maitreFight(); return; } }
  // les portes
  for (const D of S.doorList) { if (D.room !== id || Math.hypot(lx - D.x, lz - D.z) > (D.r || 2.1)) continue;
    if (D.tp) { if (f.ligue) { tpHome(D); return; } continue; }
    if (D.need && !f[D.need]) { const k = 2.6 / (Math.hypot(lx - D.x, lz - D.z) || 1); p.tpos.x = room.x + D.x + (lx - D.x) * k; p.tpos.z = room.z + D.z + (lz - D.z) * k; if (!S.msgT || performance.now() - S.msgT > 3500) { S.msgT = performance.now(); A.X().toast('🚪 ' + D.msg, 3200); } return; }
    X.goRoomD(D.to).then(() => D.after && D.after()); return; }
}
export function sallesObjective(p, f, room) {
  if (!room || RX0[room.id] === undefined) return null;
  const at = (id, x, z) => { const r = ROOMS[id]; return r ? r.toWorld(x, z) : null; }, id = room.id;
  if (id === 'victoire') {
    if (!f.puzV1) return { t: 'Caverne de la Victoire : ouvre la porte de pierre', s: 'Pousse les deux rochers sur les dalles dorées', at: at(id, 0, 56), room: id };
    if (!f.eliteA) return { t: 'Bats la Topdresseuse Ysolde', s: 'Combat Duo : elle joue la Distorsion', at: at(id, 0, 27), room: id };
    if (!f.puzV2) return { t: 'Traverse le courant', s: 'Pousse deux rochers dans les trous du vieux pont, le long de la rainure dorée', at: at(id, 0, 22), room: id };
    if (!f.eliteB) return { t: 'Bats le Topdresseur Gaspard', s: 'Combat Duo : son Togekiss attire les coups', at: at(id, 0, -18.5), room: id };
    if (!f.puzV3) return { t: 'Rebâtis le pont du gouffre', s: 'Trois rochers, trois trous : contourne les stalagmites', at: at(id, 0, -30), room: id };
    if (!f.eliteC) return { t: 'Bats la Topdresseuse Aliénor', s: 'Dernier barrage avant le Col de l\'Émerveillement', at: at(id, 0, -63.5), room: id };
    return { t: 'Sors de la caverne', s: 'La lumière, tout au nord : le Col de l\'Émerveillement', at: at(id, 0, -92), room: id };
  }
  const n = topFloor(f);
  if (id === 'ligue0') return { t: n === 5 ? 'Défie le Maître WiWi' : `Défie ${CONSEIL[n - 1].name}, du Conseil des 4`, s: n > 1 ? 'L\'élévateur sacré, au fond à gauche du hall, te ramène à son étage' : 'La grande porte, au fond du hall', at: n > 1 ? at(id, -12, -20) : at(id, 0, -27), room: id };
  const fl = /^ligue([1-4])$/.exec(id);
  if (fl) { const T = CONSEIL[fl[1] - 1]; return f[T.flag] ? { t: 'Monte à l\'étage suivant', s: 'La porte, derrière l\'estrade, est ouverte', at: at(id, 0, -37), room: id } : { t: `Bats ${T.name}, du Conseil des 4`, s: 'Combat Duo · niveau 82 à 85', at: at(id, 0, -18), room: id, badge: true }; }
  if (id === 'ligue5') return { t: 'Bats le Maître WiWi', s: 'Combat Duo · niveau 88 · son équipe n\'a aucune faille', at: at(id, 0, -12.5), room: id, badge: true };
  return null;
}
