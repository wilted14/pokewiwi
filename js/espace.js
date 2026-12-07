/* =====================================================================
   L'ESPACE — la fusée, le décollage, le voyage et l'atterrissage sur Lumibrise
   · makeRocket()      : la fusée en planches rouges (nez en métal à hublots,
                         anneau riveté, quatre ailerons sur ressorts, échelle) ;
                         on voit le dresseur par le grand hublot
   · launchSong()      : la musique du voyage (Web Audio, jouée en direct)
   · voyageLumibrise() : compte à rebours, décollage, l'espace, l'atterrissage
   · voyageTerre()     : le retour à la base spatiale de Sables-d'Or
   Décor de l'espace : « Need some space? » (Loïc Norgeot) et
   « Theia Prime C » (ADITYA 3D), licence CC-BY-4.0 (voir assets/CREDITS.txt)
   ===================================================================== */
import { THREE, scene, camera, renderer, G, TAU, canvasTex, glowTex, softTex } from './core.js';
import { Sound } from './audio.js';
import { shake } from './feel.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

let A = null;
/** api : outils d'aventure.js + pad() (la fusée de la Terre) + planet() (la fusée de Lumibrise) */
export function initEspace(api) { A = api; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const wait = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function glow(p, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; p.add(sp); return sp; }

/* =====================================================================
   LA FUSÉE
   repère : origine au sol (bas des ressorts), axe Y vers le nez ;
   azimut a → direction (sin a, 0, cos a) ; le grand hublot est à a = 0
   ===================================================================== */
export const ROCKET = { R: 4, B0: 2.9, B1: 22.9, RING: 1.4, NOSE: 8.8, HATCH: Math.PI / 4, NOZ: 0.8 };
/** rotation à donner à la fusée pour que son écoutille regarde vers l'azimut « face » */
export const rocketYaw = face => face - ROCKET.HATCH;
const once = f => { let v = null; return () => v || (v = f()); };
/* planches rouges : joints, veines du bois, nœuds, clous */
const woodTex = once(() => {
  const t = canvasTex(1024, 1024, (c, W, H) => {
    const R = rng(7), N = 24, pw = W / N;
    for (let i = 0; i < N; i++) {
      const x = i * pw, l = 40 + R() * 8, s = 68 + R() * 14;
      c.fillStyle = `hsl(${2 + R() * 4},${s}%,${l}%)`; c.fillRect(x, 0, pw + 1, H);
      // veines
      for (let k = 0; k < 16; k++) {
        const gx = x + 3 + R() * (pw - 6), a = R() * 6, amp = 1 + R() * 3;
        c.strokeStyle = `rgba(${R() < 0.5 ? '90,8,6' : '255,120,100'},${0.1 + R() * 0.18})`; c.lineWidth = 0.8 + R() * 1.8; c.beginPath();
        for (let y = 0; y <= H; y += 16) c.lineTo(gx + Math.sin(a + y * 0.012) * amp + Math.sin(y * 0.05 + a) * 0.6, y); c.stroke();
      }
      // nœuds
      for (let k = 0; k < 2; k++) if (R() < 0.6) { const kx = x + pw * (0.3 + R() * 0.4), ky = R() * H, g = c.createRadialGradient(kx, ky, 0, kx, ky, 10); g.addColorStop(0, 'rgba(70,6,4,.75)'); g.addColorStop(1, 'rgba(70,6,4,0)'); c.fillStyle = g; c.beginPath(); c.ellipse(kx, ky, 7, 14, 0, 0, TAU); c.fill(); }
      // aboutures (planches mises bout à bout) et clous
      const nj = 1 + Math.floor(R() * 2);
      for (let k = 0; k < nj; k++) { const jy = R() * H; c.fillStyle = 'rgba(55,4,3,.8)'; c.fillRect(x, jy, pw, 3); c.fillStyle = 'rgba(255,150,130,.25)'; c.fillRect(x, jy + 3, pw, 1.5); c.fillStyle = 'rgba(70,70,74,.9)'; for (const nx of [x + pw * 0.28, x + pw * 0.72]) for (const ny of [jy - 9, jy + 12]) { c.beginPath(); c.arc(nx, ny, 2.4, 0, TAU); c.fill(); } }
      // joint entre deux planches
      c.fillStyle = 'rgba(50,3,2,.85)'; c.fillRect(x, 0, 3, H); c.fillStyle = 'rgba(255,160,140,.28)'; c.fillRect(x + 3, 0, 1.5, H);
    }
    // un peu de patine en bas (fumée des décollages)
    const g = c.createLinearGradient(0, H * 0.78, 0, H); g.addColorStop(0, 'rgba(30,10,8,0)'); g.addColorStop(1, 'rgba(30,10,8,.35)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
});
/* métal du nez : tôle brossée, joints, suie */
const metalTex = once(() => {
  const t = canvasTex(512, 512, (c, W, H) => {
    const R = rng(11); c.fillStyle = '#d2d6dc'; c.fillRect(0, 0, W, H);
    for (let i = 0; i < 900; i++) { const x = R() * W, v = R() < 0.5 ? 255 : 60; c.fillStyle = `rgba(${v},${v},${v},${0.03 + R() * 0.06})`; c.fillRect(x, 0, 1 + R() * 2, H); }
    for (const y of [H * 0.32, H * 0.64]) { c.fillStyle = 'rgba(40,44,50,.55)'; c.fillRect(0, y, W, 2.5); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(0, y + 2.5, W, 1); }
    for (let k = 0; k < 8; k++) { const x = k * W / 8; c.fillStyle = 'rgba(40,44,50,.35)'; c.fillRect(x, 0, 2, H); }
    const g = c.createLinearGradient(0, H, 0, H * 0.7); g.addColorStop(0, 'rgba(20,20,24,.28)'); g.addColorStop(1, 'rgba(20,20,24,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
});
/* dégradé des flammes (opaque à la tuyère, transparent au bout) */
const flameTex = once(() => canvasTex(16, 128, (c, W, H) => { const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,1)'); c.fillStyle = g; c.fillRect(0, 0, W, H); }));
class Helix extends THREE.Curve {
  constructor(r, h, turns) { super(); this.r = r; this.h = h; this.n = turns; }
  getPoint(t, o = new THREE.Vector3()) { const a = t * TAU * this.n; return o.set(Math.cos(a) * this.r, t * this.h, Math.sin(a) * this.r); }
}
const PORTS = [{ a: 0, t: 0.3, r: 1.32, seat: true }, { a: 1.3, t: 0.44, r: 0.82 }, { a: -1.3, t: 0.44, r: 0.82 }, { a: Math.PI, t: 0.38, r: 0.95 }];

/**
 * La fusée. userData : seat (où l'on assoit le dresseur), setThrust(k 0..1),
 * tick(dt, t), springs (pour l'écrasement à l'atterrissage), nozzle (position locale de la tuyère)
 */
export function makeRocket(opts = {}) {
  const { R, B0, B1, RING, NOSE, HATCH } = ROCKET, r = new THREE.Group(); r.name = 'fusee';
  const wood = new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.66, metalness: 0.02 });
  const woodFin = wood.clone(); woodFin.map = woodTex().clone(); woodFin.map.repeat.set(0.07, 0.07); woodFin.map.needsUpdate = true;
  const woodDark = new THREE.MeshStandardMaterial({ map: woodTex(), color: '#b05048', roughness: 0.75 });
  const metal = new THREE.MeshStandardMaterial({ map: metalTex(), color: '#eef0f4', metalness: 0.35, roughness: 0.42, side: THREE.DoubleSide });
  const ringM = new THREE.MeshStandardMaterial({ map: metalTex(), color: '#b4bac2', metalness: 0.45, roughness: 0.36 });
  const steel = M('#c4c9d0', { metalness: 0.85, roughness: 0.28 }), dark = M('#2c2f35', { metalness: 0.6, roughness: 0.45 });
  const add = (m, x = 0, y = 0, z = 0) => { m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; r.add(m); return m; };
  // le corps en planches et son fond arrondi
  add(new THREE.Mesh(new THREE.CylinderGeometry(R, R, B1 - B0, 64, 1, true), wood), 0, (B0 + B1) / 2, 0);
  const bot = add(new THREE.Mesh(new THREE.SphereGeometry(R, 64, 10, 0, TAU, Math.PI / 2, Math.PI / 2), wood), 0, B0, 0); bot.scale.y = 0.32;
  // la tuyère
  { const bell = []; for (let i = 0; i <= 12; i++) { const k = i / 12; bell.push(new THREE.Vector2(0.55 + k * k * 0.8, -k * 1.15)); }
    add(new THREE.Mesh(new THREE.LatheGeometry(bell, 28), new THREE.MeshStandardMaterial({ color: '#3a3430', metalness: 0.85, roughness: 0.32, side: THREE.DoubleSide })), 0, B0 - R * 0.32 + 0.35, 0);
    add(new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.1, 8, 28).rotateX(Math.PI / 2), steel), 0, B0 - R * 0.32 + 0.35 - 1.15, 0); }
  // l'anneau riveté entre le corps et le nez
  add(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.32, R + 0.32, RING, 64), ringM), 0, B1 + RING / 2, 0);
  add(new THREE.Mesh(new THREE.CylinderGeometry(R + 0.4, R + 0.4, 0.22, 64), ringM), 0, B1 + 0.11, 0);
  { const n = 40, rv = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), steel, n * 2), m4 = new THREE.Matrix4();
    for (let i = 0; i < n * 2; i++) { const a = (i % n) / n * TAU + (i >= n ? TAU / n / 2 : 0); m4.makeTranslation(Math.sin(a) * (R + 0.33), B1 + (i < n ? 0.42 : RING - 0.3), Math.cos(a) * (R + 0.33)); rv.setMatrixAt(i, m4); }
    rv.castShadow = true; r.add(rv);
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, d = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.1, 14), dark); d.position.set(Math.sin(a) * (R + 0.34), B1 + RING * 0.62, Math.cos(a) * (R + 0.34)); d.rotation.set(Math.PI / 2, 0, 0); d.rotation.y = 0; d.lookAt(d.position.clone().multiplyScalar(2).setY(d.position.y)); d.rotateX(Math.PI / 2); r.add(d); } }
  // le nez en ogive, percé de hublots (les triangles des trous sont retirés : on voit dedans)
  const NB = R + 0.12, Y0 = B1 + RING, nr = t => NB * Math.pow(Math.max(0, 1 - Math.pow(t, 2.2)), 0.55);
  const portC = PORTS.map(q => { const y = q.t * NOSE, rr = nr(q.t), e = 0.01, dr = (nr(q.t + e) - nr(q.t - e)) / (2 * e * NOSE); const n = V3(Math.sin(q.a), -dr, Math.cos(q.a)).normalize(); return { ...q, c: V3(Math.sin(q.a) * rr, y, Math.cos(q.a) * rr), n, rr }; });
  { const prof = []; for (let i = 0; i <= 48; i++) { const t = i / 48; prof.push(new THREE.Vector2(Math.max(0.002, nr(t)), t * NOSE)); }
    const lg = new THREE.LatheGeometry(prof, 96).toNonIndexed(), P = lg.attributes.position, Nn = lg.attributes.normal, U = lg.attributes.uv;
    const keep = [], c = V3(), a = V3(), b = V3(), d = V3();
    for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); d.fromBufferAttribute(P, i + 2); c.copy(a).add(b).add(d).divideScalar(3);
      if (!portC.some(q => c.distanceTo(q.c) < q.r - 0.04)) keep.push(i, i + 1, i + 2); }
    const pos = new Float32Array(keep.length * 3), nor = new Float32Array(keep.length * 3), uv = new Float32Array(keep.length * 2);
    keep.forEach((k, j) => { pos.set([P.getX(k), P.getY(k), P.getZ(k)], j * 3); nor.set([Nn.getX(k), Nn.getY(k), Nn.getZ(k)], j * 3); uv.set([U.getX(k) * 2, U.getY(k)], j * 2); });
    const ng = new THREE.BufferGeometry(); ng.setAttribute('position', new THREE.BufferAttribute(pos, 3)); ng.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); ng.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    add(new THREE.Mesh(ng, metal), 0, Y0, 0);
    add(new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), steel), 0, Y0 + NOSE, 0); }
  // les hublots : cadre riveté, vitre bombée
  const glass = new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.18, roughness: 0.04, metalness: 0.3, depthWrite: false }); glass.userData.noToon = true;
  const Z = V3(0, 0, 1), Yv = V3(0, 1, 0);
  for (const q of portC) {
    const fr = new THREE.Mesh(new THREE.TorusGeometry(q.r + 0.06, 0.17, 10, 44), ringM); fr.position.copy(q.c).addScaledVector(q.n, 0.03); fr.position.y += Y0; fr.quaternion.setFromUnitVectors(Z, q.n); fr.castShadow = true; r.add(fr);
    const k = 1.6, th = Math.asin(1 / k), dome = new THREE.Mesh(new THREE.SphereGeometry(q.r * k, 28, 8, 0, TAU, 0, th), glass); dome.quaternion.setFromUnitVectors(Yv, q.n); dome.position.copy(q.c).addScaledVector(q.n, -q.r * k * Math.cos(th) + 0.05); dome.position.y += Y0; dome.renderOrder = 2; r.add(dome);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, rv = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), steel), t1 = V3(1, 0, 0).applyQuaternion(fr.quaternion), t2 = V3(0, 1, 0).applyQuaternion(fr.quaternion); rv.position.copy(fr.position).addScaledVector(t1, Math.cos(a) * (q.r + 0.06)).addScaledVector(t2, Math.sin(a) * (q.r + 0.06)).addScaledVector(q.n, 0.15); r.add(rv); }
  }
  // la cabine : plancher, tableau de bord lumineux, siège du dresseur (derrière le grand hublot)
  const sp = portC[0], floorY = Y0 + sp.c.y - 1.62;
  { const fl = new THREE.Mesh(new THREE.CircleGeometry(nr((floorY - Y0) / NOSE) - 0.05, 40).rotateX(-Math.PI / 2), woodDark); fl.position.y = floorY; r.add(fl);
    const desk = new THREE.Group(); desk.position.set(Math.sin(sp.a) * (sp.rr - 0.9), floorY, Math.cos(sp.a) * (sp.rr - 0.9)); desk.rotation.y = sp.a; r.add(desk);
    const dk = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.9, 0.6), dark); dk.position.set(0, 0.45, 0); dk.rotation.x = -0.25; desk.add(dk);
    const scr = canvasTex(128, 48, (c, W, H) => { c.fillStyle = '#0a1a24'; c.fillRect(0, 0, W, H); const cols = ['#3aff8a', '#ffd23a', '#ff4a3a', '#5ad8ff']; for (let i = 0; i < 14; i++) { c.fillStyle = cols[i % 4]; c.beginPath(); c.arc(10 + (i % 7) * 18, 14 + Math.floor(i / 7) * 20, 4, 0, TAU); c.fill(); } });
    const pan = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.5), new THREE.MeshBasicMaterial({ map: scr })); pan.position.set(0, 0.92, -0.02); pan.rotation.x = -0.9; pan.userData.noToon = true; desk.add(pan); }
  const seat = new THREE.Object3D(); seat.position.set(Math.sin(sp.a) * (sp.rr - 2.05), floorY, Math.cos(sp.a) * (sp.rr - 2.05)); seat.rotation.y = sp.a; r.add(seat);
  // l'écoutille (côté échelle) et son rebord
  const hy = 11.2, hh = 3.9, hw = 2.7;
  { const h = new THREE.Group(); h.position.set(Math.sin(HATCH) * R, 0, Math.cos(HATCH) * R); h.rotation.y = HATCH; r.add(h);
    const door = new THREE.Mesh(new THREE.BoxGeometry(hw, hh, 0.3), woodDark); door.position.set(0, hy + hh / 2, 0.02); h.add(door);
    for (const [w, hgt, x, y] of [[hw + 0.5, 0.28, 0, hy + hh + 0.14], [0.28, hh + 0.3, -hw / 2 - 0.12, hy + hh / 2], [0.28, hh + 0.3, hw / 2 + 0.12, hy + hh / 2]]) { const f = new THREE.Mesh(new THREE.BoxGeometry(w, hgt, 0.5), wood); f.position.set(x, y, 0.15); f.castShadow = true; h.add(f); }
    const sill = new THREE.Mesh(new THREE.BoxGeometry(hw + 0.9, 0.5, 1.3), wood); sill.position.set(0, hy - 0.05, 0.5); sill.castShadow = true; h.add(sill);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), steel); knob.position.set(hw / 2 - 0.4, hy + hh / 2, 0.24); h.add(knob);
    // l'échelle, à droite de l'écoutille, fixée au corps par trois pattes
    const lx0 = hw / 2 + 0.75, lz = 1.0, top = hy + 1.2;
    for (const dx of [0, 0.85]) { const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, top, 8), steel); rail.position.set(lx0 + dx, top / 2, lz); rail.castShadow = true; h.add(rail); }
    for (let y = 0.5; y < top - 0.2; y += 0.55) { const rung = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.85, 6).rotateZ(Math.PI / 2), steel); rung.position.set(lx0 + 0.425, y, lz); h.add(rung); }
    for (const y of [3, 7, hy - 0.6]) for (const dx of [0, 0.85]) { const x = lx0 + dx, zs = Math.sqrt(R * R - x * x) - R, br = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, lz - zs, 6).rotateX(Math.PI / 2), steel); br.position.set(x, y, (lz + zs) / 2); h.add(br); const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.3, 8), steel); cl.position.set(x, y, lz); h.add(cl); } }
  // les quatre ailerons (une nervure le long du corps qui devient un pied arrondi) sur leurs ressorts
  const springs = [];
  { const s = new THREE.Shape();
    s.moveTo(3.5, 12.2); s.lineTo(4.5, 11.8); s.quadraticCurveTo(4.95, 9.2, 5.0, 6.6); s.quadraticCurveTo(5.1, 3.95, 7.0, 3.8); s.lineTo(8.15, 3.75);
    s.quadraticCurveTo(8.8, 3.65, 8.8, 3.0); s.quadraticCurveTo(8.75, 2.35, 8.1, 2.35); s.lineTo(4.9, 2.35); s.quadraticCurveTo(3.85, 2.4, 3.5, 3.45); s.lineTo(3.5, 12.2);
    const fg = new THREE.ExtrudeGeometry(s, { depth: 1.3, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 3, curveSegments: 10 }); fg.translate(0, 0, -0.65);
    const springG = new THREE.TubeGeometry(new Helix(0.6, 2.3, 6.5), 180, 0.085, 6);
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI / 2, fin = new THREE.Mesh(fg, woodFin); fin.rotation.y = a - Math.PI / 2; fin.castShadow = fin.receiveShadow = true; r.add(fin);
      const sg = new THREE.Group(); sg.position.set(Math.sin(a) * 7.55, 0, Math.cos(a) * 7.55); r.add(sg);
      const sm = new THREE.Mesh(springG, steel); sm.castShadow = true; sg.add(sm); springs.push(sg);
      const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 0.95, 0.14, 16), dark); plate.position.y = 0.07; sg.add(plate);
    }
    // la plaque boulonnée au-dessus de l'aileron avant
    const pl = new THREE.Mesh(new THREE.BoxGeometry(1.9, 2.6, 0.26), wood); pl.position.set(0, 9.6, R + 0.08); r.add(pl);
    for (const x of [-0.45, 0.45]) { const bo = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 6), steel); bo.position.set(x, 10.6, R + 0.24); r.add(bo); } }
  // les flammes : deux cônes additifs, des halos, une lumière (éteints au repos)
  const fl = new THREE.Group(); fl.position.y = ROCKET.NOZ; fl.visible = false; r.add(fl);
  const coneG = new THREE.ConeGeometry(1, 1, 24, 1, true).rotateX(Math.PI).translate(0, -0.5, 0);
  const fm = (c, o) => { const m = new THREE.MeshBasicMaterial({ color: c, map: flameTex(), transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }); m.userData.noToon = true; return m; };
  const outer = new THREE.Mesh(coneG, fm('#ff7a20', 0.75)), mid = new THREE.Mesh(coneG, fm('#ffb040', 0.8)), inner = new THREE.Mesh(coneG, fm('#fff4c8', 0.95));
  fl.add(outer, mid, inner); const g1 = glow(fl, 0, -0.6, 0, '#ffb050', 7, 0.9), g2 = glow(fl, 0, -4, 0, '#ff7a30', 10, 0.5);
  // (plus de lumière ponctuelle sous les moteurs : l'allumer/l'éteindre obligeait three.js à recompiler les matériaux de tout le décor
  //  → la fusée figeait le jeu au décollage, surtout sur Lumibrise. Les halos des flammes suffisent.)
  // un peu de vapeur au repos (si opts.vapor)
  const vap = []; if (opts.vapor) for (let i = 0; i < 10; i++) { const s2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: '#f4f8ff', transparent: true, opacity: 0, depthWrite: false })); s2.userData.noToon = true; r.add(s2); vap.push({ s: s2, t: i / 10, a: i * 2.4 }); }
  let thrust = 0;
  r.userData = {
    seat, springs, nozzle: V3(0, ROCKET.NOZ, 0), busy: false,
    setThrust(k) { thrust = clamp(k, 0, 1.4); fl.visible = thrust > 0.01; },
    get thrust() { return thrust; },
    tick(dt, t) {
      if (thrust > 0.01) {
        const f = 1 + Math.sin(t * 43) * 0.06 + (Math.random() - 0.5) * 0.12, L = (2.2 + thrust * 15) * f;
        outer.scale.set(1.3 + thrust * 0.4, L, 1.3 + thrust * 0.4); mid.scale.set(0.95 + thrust * 0.2, L * 0.72, 0.95 + thrust * 0.2); inner.scale.set(0.6, L * 0.42, 0.6);
        g1.material.opacity = 0.7 + Math.random() * 0.3; g1.scale.setScalar(6 + thrust * 6); g2.position.y = -L * 0.35; g2.scale.setScalar(8 + thrust * 10); g2.material.opacity = 0.35 + thrust * 0.25;
      }
      for (const v of vap) { v.t = (v.t + dt * 0.16) % 1; v.s.position.set(Math.sin(v.a) * (4.5 + v.t * 5), 1 + v.t * 1.4, Math.cos(v.a) * (4.5 + v.t * 5)); v.s.scale.setScalar(1.8 + v.t * 5); v.s.material.opacity = Math.sin(v.t * Math.PI) * 0.38 * (thrust > 0.01 ? 0 : 1); }
    },
  };
  return r;
}

/* =====================================================================
   LA MUSIQUE DU VOYAGE (do majeur, 120 bpm) + le grondement des moteurs
   phases : 'count' (tension, tic-tac, timbales), 'lift' (tout l'orchestre,
   le thème héroïque), 'space' (chœur, cloches, thème doux)
   ===================================================================== */
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
const PROG = [[[60, 64, 67], 36], [[59, 62, 67], 43], [[57, 60, 64], 45], [[57, 60, 65], 41], [[60, 64, 67], 36], [[59, 62, 67], 43], [[60, 65, 69], 41], [[62, 67, 71], 43]];
const THEME = [
  [[0, 1.5, 72], [1.5, 0.5, 74], [2, 2, 76]], [[0, 1, 79], [1, 1, 77], [2, 2, 76]],
  [[0, 1.5, 72], [1.5, 0.5, 71], [2, 2, 69]], [[0, 1, 77], [1, 1, 76], [2, 1, 74], [3, 1, 72]],
  [[0, 1.5, 76], [1.5, 0.5, 77], [2, 2, 79]], [[0, 1, 83], [1, 1, 81], [2, 2, 79]],
  [[0, 1.5, 81], [1.5, 0.5, 79], [2, 1, 77], [3, 1, 76]], [[0, 3, 74], [3, 1, 71]],
];
export function launchSong() {
  const ctx = Sound.ctx; if (!ctx || !Sound.master) return null;
  const lvl = Math.min(1.6, (Sound.musicVol ?? 0.42) / 0.42);
  const out = ctx.createGain(); out.gain.value = 0.0001; out.connect(Sound.master); out.gain.setTargetAtTime(0.85 * lvl, ctx.currentTime, 0.5);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.25; comp.connect(out);
  const conv = ctx.createConvolver(); conv.buffer = Sound.evoIR ? Sound.evoIR() : null; const wet = ctx.createGain(); wet.gain.value = 0.38; conv.connect(wet); wet.connect(comp);
  const dry = ctx.createGain(); dry.gain.value = 0.9; dry.connect(comp);
  const send = (n, w = 1) => { n.connect(dry); if (conv.buffer) { const s = ctx.createGain(); s.gain.value = w; n.connect(s); s.connect(conv); } };
  const env = (g, t, a, peak, dur, rel = 0.2) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.setValueAtTime(peak, t + Math.max(a, dur - rel)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + rel); };
  const noiseSrc = (t, dur) => { const s = ctx.createBufferSource(); s.buffer = Sound.white; s.start(t, Math.random() * 1.5, dur + 0.1); return s; };
  const timp = (f, t, vol) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.07);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.3); o.connect(g); send(g, 0.6); o.start(t); o.stop(t + 1.4);
    if (Sound.white) { const n = noiseSrc(t, 0.2), lp = ctx.createBiquadFilter(), ng = ctx.createGain(); lp.type = 'lowpass'; lp.frequency.value = 420; ng.gain.setValueAtTime(vol * 0.9, t); ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); n.connect(lp); lp.connect(ng); send(ng, 0.4); }
  };
  const snare = (t, vol) => {
    if (!Sound.white) return; const n = noiseSrc(t, 0.25), bp = ctx.createBiquadFilter(), g = ctx.createGain(); bp.type = 'bandpass'; bp.frequency.value = 1900; bp.Q.value = 0.6;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2); n.connect(bp); bp.connect(g); send(g, 0.5);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'triangle'; o.frequency.value = 190; og.gain.setValueAtTime(vol * 0.6, t); og.gain.exponentialRampToValueAtTime(0.0001, t + 0.1); o.connect(og); og.connect(dry); o.start(t); o.stop(t + 0.12);
  };
  const hat = (t, vol) => { if (!Sound.white) return; const n = noiseSrc(t, 0.06), hp = ctx.createBiquadFilter(), g = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 7200; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); n.connect(hp); hp.connect(g); g.connect(dry); };
  const crash = (t, vol) => { if (!Sound.white) return; const n = noiseSrc(t, 2.4), hp = ctx.createBiquadFilter(), g = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 4200; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3); n.connect(hp); hp.connect(g); send(g, 0.7); };
  const ost = (f, t, dur, vol) => { const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 560; lp.Q.value = 2; env(g, t, 0.006, vol, dur * 0.85, 0.04); o.connect(lp); lp.connect(g); g.connect(dry); o.start(t); o.stop(t + dur + 0.1); };
  const brass = (fs, t, dur, vol) => {
    for (const f of fs) for (const det of [-7, 6]) {
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; lp.type = 'lowpass'; lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(380, t); lp.frequency.exponentialRampToValueAtTime(2400, t + 0.07); lp.frequency.exponentialRampToValueAtTime(950, t + dur);
      env(g, t, 0.05, vol, dur, 0.18); o.connect(lp); lp.connect(g); send(g, 0.5); o.start(t); o.stop(t + dur + 0.3);
    }
  };
  const choir = (fs, t, dur, vol) => {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; send(lp, 1.3);
    for (const f of fs) for (const det of [-9, 0, 8]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = det ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.5); g.gain.setValueAtTime(vol, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6); o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.7); }
  };
  const lead = (f, t, dur, vol, soft = false) => {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = soft ? 'triangle' : 'sawtooth'; o2.type = soft ? 'sine' : 'square'; o.frequency.value = f; o2.frequency.value = f * 1.002; lfo.frequency.value = 5.2; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    lp.type = 'lowpass'; lp.frequency.value = soft ? 1800 : 2700; env(g, t, soft ? 0.09 : 0.04, vol, dur, 0.14); o.connect(lp); o2.connect(lp); lp.connect(g); send(g, 1);
    for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + dur + 0.3); }
  };
  const bell = (f, t, vol) => { for (const [m, v] of [[1, 1], [2.76, 0.35], [5.4, 0.12]]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6 / m); o.connect(g); send(g, 1.2); o.start(t); o.stop(t + 1.7); } };
  const tick = (t, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'square'; o.frequency.value = 1760; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.05); o.connect(g); g.connect(dry); o.start(t); o.stop(t + 0.06); };
  // le grondement des moteurs : bruit filtré + infrabasse
  const roar = ctx.createGain(); roar.gain.value = 0.0001; roar.connect(Sound.sfxBus || Sound.master);
  let rn = null;
  if (Sound.white) { const s = ctx.createBufferSource(); s.buffer = Sound.white; s.loop = true; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260; lp.Q.value = 0.8; const g1 = ctx.createGain(); g1.gain.value = 0.9; s.connect(lp); lp.connect(g1); g1.connect(roar);
    const crk = ctx.createBiquadFilter(); crk.type = 'bandpass'; crk.frequency.value = 900; crk.Q.value = 0.5; const g3 = ctx.createGain(); g3.gain.value = 0.18; s.connect(crk); crk.connect(g3); g3.connect(roar);
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 38; const g2 = ctx.createGain(); g2.gain.value = 0.55; sub.connect(g2); g2.connect(roar); s.start(); sub.start(); rn = { s, sub, lp }; }
  const beat = 60 / 120, bar = beat * 4, s16 = beat / 4;
  let next = ctx.currentTime + 0.2, b = 0, alive = true, phase = 'count', ck = 0;
  const sched = () => {
    if (!alive) return;
    while (next < ctx.currentTime + 0.8) {
      const [ch, root] = PROG[b % 8], t = next;
      if (phase === 'count') {
        ck = Math.min(1, ck + 0.2);
        choir([48, 55, 60].map(hz), t, bar, 0.012 + ck * 0.012);
        for (let i = 0; i < 4; i++) tick(t + i * beat, 0.025 + ck * 0.02);
        timp(hz(36), t, 0.22 + ck * 0.12); timp(hz(36), t + beat * 2, 0.16 + ck * 0.12);
        if (ck > 0.3) for (let i = 0; i < 8; i++) ost(hz(36 + (i % 4 === 3 ? 7 : 0)), t + i * beat / 2, beat / 2, 0.035 + ck * 0.035);
        if (ck > 0.7) { for (let i = 0; i < 8; i++) snare(t + beat * 2 + i * s16, 0.03 + i * 0.012); }
      } else if (phase === 'lift') {
        choir(ch.map(n => hz(n - 12)), t, bar, 0.02);
        timp(hz(root), t, 0.34); timp(hz(root), t + beat * 2, 0.26); timp(hz(root + 7), t + beat * 3.5, 0.16);
        for (let i = 0; i < 16; i++) { const n = [0, 0, 12, 0, 0, 12, 0, 7][i % 8]; ost(hz(root + n), t + i * s16, s16, 0.075 * (i % 4 === 0 ? 1.25 : 1)); }
        brass(ch.map(hz), t, beat * 1.4, 0.028); brass(ch.map(hz), t + beat * 2.5, beat * 0.9, 0.024);
        snare(t + beat, 0.15); snare(t + beat * 3, 0.15); for (let i = 0; i < 8; i++) hat(t + i * beat / 2, 0.035);
        for (const [s, len, n] of THEME[b % 8]) lead(hz(n), t + s * beat, len * beat * 0.95, 0.042);
        if (b % 4 === 0) crash(t, 0.09);
      } else if (phase === 'space') {
        choir(ch.map(n => hz(n - 12)), t, bar, 0.022);
        timp(hz(root), t, 0.14);
        const arp = [...ch, ch[0] + 12, ch[1] + 12, ch[2] + 12];
        for (let i = 0; i < 8; i++) bell(hz(arp[[0, 1, 2, 3, 4, 3, 2, 1][i]] + 12), t + i * beat / 2, 0.022);
        for (const [s, len, n] of THEME[b % 8]) lead(hz(n), t + s * beat, len * beat * 0.95, 0.03, true);
        ost(hz(root), t, bar * 0.95, 0.05);
      }
      next += bar; b++;
    }
  };
  sched(); const iv = setInterval(sched, 100);
  return {
    setPhase(p) { if (p === phase || !alive) return; phase = p; const t = ctx.currentTime; next = Math.min(next, t + 0.12); if (p === 'lift') { b = 0; crash(t + 0.1, 0.18); timp(hz(36), t + 0.1, 0.5); brass([60, 64, 67, 72].map(hz), t + 0.1, 1.6, 0.04); } if (p === 'space') { b = 0; crash(t + 0.05, 0.1); } },
    setRoar(k) { if (!rn) return; const t = ctx.currentTime; roar.gain.setTargetAtTime(k > 0.01 ? 0.05 + k * 0.32 : 0.0001, t, 0.25); rn.lp.frequency.setTargetAtTime(180 + k * 260, t, 0.3); },
    /** l'arrivée : roulement, grand accord, cymbale */
    finale() {
      if (!alive) return; const t = ctx.currentTime + 0.05;
      for (let i = 0; i < 12; i++) timp(hz(36), t + i * 0.06, 0.1 + i * 0.02);
      brass([60, 64, 67, 72].map(hz), t + 0.75, 2.8, 0.045); choir([48, 55, 60, 64].map(hz), t + 0.75, 3.2, 0.032); timp(hz(36), t + 0.75, 0.5); crash(t + 0.75, 0.18);
      for (const [i, n] of [72, 76, 79, 84].entries()) bell(hz(n), t + 0.8 + i * 0.12, 0.03);
      next = t + 5; b = 0; phase = 'space';
    },
    stop(fade = 1.6) {
      if (!alive) return; alive = false; clearInterval(iv); const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.setTargetAtTime(0.0001, t, fade / 3); roar.gain.setTargetAtTime(0.0001, t, 0.4);
      setTimeout(() => { try { if (rn) { rn.s.stop(); rn.sub.stop(); } out.disconnect(); roar.disconnect(); } catch { } }, fade * 1000 + 2500);
    },
  };
}

/* =====================================================================
   LA SCÈNE DE L'ESPACE (construite à la demande, loin de tout)
   un ciel de nébuleuses, la galaxie, la planète Lumibrise et ses lunes,
   un soleil, des astéroïdes, et la fusée
   ===================================================================== */
const SPO = V3(-14000, 3000, -14000);
let SPC = null;
const nebulaTex = once(() => canvasTex(2048, 1024, (c, W, H) => {
  const R = rng(42); c.fillStyle = '#04030c'; c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = 'lighter';
  const blob = (x, y, rx, ry, col, a) => { const g = c.createRadialGradient(x, y, 0, x, y, rx); g.addColorStop(0, col.replace('A', a)); g.addColorStop(1, col.replace('A', 0)); c.fillStyle = g; c.save(); c.translate(x, y); c.scale(1, ry / rx); c.translate(-x, -y); c.beginPath(); c.arc(x, y, rx, 0, TAU); c.fill(); c.restore(); };
  // la Voie lactée : une bande diagonale de poussière lumineuse
  for (let i = 0; i < 70; i++) { const u = R(), x = u * W, y = H * 0.5 + Math.sin(u * TAU) * H * 0.18 + (R() - 0.5) * 90; blob(x, y, 60 + R() * 140, 30 + R() * 60, R() < 0.5 ? 'rgba(150,120,220,A)' : 'rgba(120,170,230,A)', 0.05 + R() * 0.06); }
  // nébuleuses colorées
  for (const [x, y, r2, col] of [[W * 0.18, H * 0.3, 260, 'rgba(200,60,170,A)'], [W * 0.62, H * 0.72, 300, 'rgba(40,170,190,A)'], [W * 0.85, H * 0.28, 220, 'rgba(120,70,220,A)'], [W * 0.4, H * 0.18, 180, 'rgba(255,120,90,A)']]) for (let k = 0; k < 7; k++) blob(x + (R() - 0.5) * r2, y + (R() - 0.5) * r2 * 0.6, r2 * (0.4 + R() * 0.6), r2 * (0.3 + R() * 0.4), col, 0.06 + R() * 0.07);
  c.globalCompositeOperation = 'source-over';
  // les étoiles
  for (let i = 0; i < 4200; i++) { const x = R() * W, y = R() * H, s = R() < 0.97 ? 0.5 + R() * 0.9 : 1.5 + R() * 1.6, t = R(); c.fillStyle = t < 0.15 ? '#bcd4ff' : t < 0.25 ? '#ffe2b8' : '#ffffff'; c.globalAlpha = 0.35 + R() * 0.65; c.beginPath(); c.arc(x, y, s, 0, TAU); c.fill(); }
  c.globalAlpha = 1;
  for (let i = 0; i < 40; i++) { const x = R() * W, y = R() * H, s = 6 + R() * 10, g = c.createRadialGradient(x, y, 0, x, y, s); g.addColorStop(0, 'rgba(255,255,255,.9)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(x - s, y - s, s * 2, s * 2); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(x - s * 1.6, y - 0.5, s * 3.2, 1); c.fillRect(x - 0.5, y - s * 1.6, 1, s * 3.2); }
}));
/* l'atmosphère : un halo qui s'allume sur le bord de la planète */
function atmoMat(col, power = 3, k = 1.2) {
  const m = new THREE.ShaderMaterial({
    uniforms: { col: { value: new THREE.Color(col) }, p: { value: power }, k: { value: k } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 col; uniform float p; uniform float k; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(vN, vV)), p) * k; gl_FragColor = vec4(col * f, f); }',
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  m.userData.noToon = true; return m;
}
function buildSpaceScene() {
  if (SPC) return SPC;
  const g = new THREE.Group(); g.position.copy(SPO); g.visible = false; g.userData.farLim = 1e7; scene.add(g);   // farLim : visibilité gérée ici, pas par le tri des objets lointains
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2900, 48, 32), new THREE.MeshBasicMaterial({ map: nebulaTex(), side: THREE.BackSide, fog: false, depthWrite: false })); sky.renderOrder = -10; sky.userData.noToon = true; g.add(sky);
  // étoiles proches (elles défilent un peu : on sent la vitesse)
  { const n = 2600, p = new Float32Array(n * 3), col = new Float32Array(n * 3), R = rng(5), cc = new THREE.Color();
    for (let i = 0; i < n; i++) { const u = R() * 2 - 1, a = R() * TAU, s = Math.sqrt(1 - u * u), d = 900 + R() * 1700; p.set([Math.cos(a) * s * d, u * d, Math.sin(a) * s * d], i * 3); cc.set(R() < 0.2 ? '#bcd4ff' : R() < 0.3 ? '#ffe2b8' : '#ffffff').multiplyScalar(0.6 + R() * 0.4); col.set([cc.r, cc.g, cc.b], i * 3); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const st = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2, sizeAttenuation: false, vertexColors: true, transparent: true, depthWrite: false, fog: false })); st.renderOrder = -9; g.add(st); }
  // le soleil
  const sunPos = V3(2300, 700, -900);
  { const s1 = glow(g, sunPos.x, sunPos.y, sunPos.z, '#fff4d8', 520, 1), s2 = glow(g, sunPos.x, sunPos.y, sunPos.z, '#ffb070', 1400, 0.45); s1.material.fog = s2.material.fog = false; }
  const sun = new THREE.DirectionalLight('#fff2dc', 2.5); sun.position.copy(sunPos); g.add(sun); g.add(sun.target);
  g.add(new THREE.HemisphereLight('#8a90ff', '#1a0a24', 0.55));
  // la planète Lumibrise (posée plus loin, dans la direction -Z) et son atmosphère
  const PC = V3(0, -260, -1900), PR = 420;
  const planet = new THREE.Group(); planet.position.copy(PC); planet.userData.noToon = true; g.add(planet);
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(PR * 1.035, 64, 48), atmoMat('#7affd8', 2.6, 1.4)); planet.add(atmo);
  const atmo2 = new THREE.Mesh(new THREE.SphereGeometry(PR * 1.12, 64, 48), atmoMat('#b07aff', 4, 0.9)); planet.add(atmo2);
  // en attendant le modèle : une boule teintée
  const stand = new THREE.Mesh(new THREE.SphereGeometry(PR, 64, 48), new THREE.MeshStandardMaterial({ color: '#2f7a6a', roughness: 0.9, fog: false })); planet.add(stand);
  const S = { g, sky, sun, planet, PC, PR, stand, clouds: null, moons: [], rocks: [], rocket: null, galaxy: null, loaded: false };
  const L = new GLTFLoader();
  L.load('assets/espace/planete/scene.gltf', gl => {
    const root = gl.scene; let pl = null, cl = null;
    root.traverse(o => { if (o.name === 'plane_2') pl = o; if (o.name === 'cloud_3') cl = o; });
    for (const node of [pl, cl]) if (node) node.traverse(o => { if (o.isMesh) { o.material.fog = false; o.material.userData.noToon = true; if (o.material.map) o.material.map.anisotropy = 8; } });
    // on garde la planète et ses nuages, à la bonne taille (rayon 13,1 dans le fichier)
    const k = PR / 13.1;
    if (pl) { pl.removeFromParent(); pl.position.set(0, 0, 0); pl.scale.setScalar(13.1 * k); planet.add(pl); stand.visible = false; S.pl = pl; }
    if (cl) { cl.removeFromParent(); cl.position.set(0, 0, 0); cl.scale.setScalar(13.13 * k * 1.012); cl.traverse(o => { if (o.isMesh) { o.material.transparent = true; o.material.depthWrite = false; } }); planet.add(cl); S.clouds = cl; }
    // les lunes du système
    root.traverse(o => { if (o.isMesh && /moon/i.test(o.material.name || '')) { const m = new THREE.Mesh(o.geometry, o.material); m.material.fog = false; m.userData.noToon = true; S.moons.push(m); } });
    const MO = [[PR * 0.16, V3(-760, 120, -1500), 0.05], [PR * 0.09, V3(640, 260, -1300), -0.07], [PR * 0.06, V3(-260, 420, -2300), 0.09]];
    S.moons.forEach((m, i) => { const q = MO[i % MO.length]; m.geometry.computeBoundingSphere(); const s = q[0] / (m.geometry.boundingSphere.radius || 1); m.scale.setScalar(s); m.position.copy(q[1]); m.userData.spin = q[2]; g.add(m); });
    S.loaded = true;
  });
  L.load('assets/espace/galaxie/scene.gltf', gl => {
    const gx = new THREE.Group(); gx.add(gl.scene); gx.position.set(-1500, 650, -1700); gx.scale.setScalar(260); gx.rotation.set(0.5, 0.6, -0.3); g.add(gx); S.galaxy = gx;
    gl.scene.traverse(o => { if (o.isPoints) { o.material = new THREE.PointsMaterial({ size: 2.2, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }); o.renderOrder = -8; o.frustumCulled = false; } });
  });
  // des astéroïdes le long du trajet (parallaxe)
  { const R = rng(9), rm = new THREE.MeshStandardMaterial({ color: '#7a6e64', roughness: 0.95, flatShading: true });
    for (let i = 0; i < 46; i++) { const geo = new THREE.DodecahedronGeometry(2 + R() * 9, 1), P = geo.attributes.position; for (let k = 0; k < P.count; k++) { const s = 0.75 + R() * 0.5; P.setXYZ(k, P.getX(k) * s, P.getY(k) * s, P.getZ(k) * s); } geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, rm); const side = R() < 0.5 ? -1 : 1; m.position.set(side * (60 + R() * 260), (R() - 0.5) * 220, 500 - R() * 1400); m.rotation.set(R() * 3, R() * 3, R() * 3); m.userData.spin = V3(R() - 0.5, R() - 0.5, R() - 0.5).multiplyScalar(0.6); g.add(m); S.rocks.push(m); } }
  // la fusée de l'espace et sa traînée
  const rk = makeRocket(); g.add(rk); S.rocket = rk;
  S.trail = []; for (let i = 0; i < 40; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb060', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); s.visible = false; g.add(s); S.trail.push({ s, life: 0 }); }
  // le plasma de l'entrée dans l'atmosphère
  S.plasma = new THREE.Mesh(new THREE.SphereGeometry(7.5, 24, 16, 0, TAU, 0, Math.PI * 0.55), new THREE.MeshBasicMaterial({ color: '#ff8a3a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); S.plasma.userData.noToon = true; rk.add(S.plasma);
  SPC = S; return S;
}
export function preloadSpace() { buildSpaceScene(); }
/** prépare (dans le noir) les shaders de tout ce qui va apparaître : l'espace, les flammes des moteurs, la fumée */
function precompileSpace() {
  const g = SPC && SPC.loaded ? SPC.g : null, was = g && g.visible;
  try { if (g) g.visible = true; renderer.compile(scene, camera); } catch (e) { } finally { if (g) g.visible = was; }
}

/* =====================================================================
   OUTILS DES SCÈNES : écran du compte à rebours, panneau de vol, flash,
   fumée, dresseur assis dans la fusée, masquage du reste du monde
   ===================================================================== */
function css() {
  if (document.getElementById('lumiCss')) return;
  const s = document.createElement('style'); s.id = 'lumiCss';
  s.textContent = `@keyframes lumiPop{0%{transform:scale(1.9);opacity:0}35%{opacity:1}100%{transform:scale(1);opacity:1}}
#lumiCount{position:fixed;left:50%;top:11%;transform:translateX(-50%);z-index:66;pointer-events:none;text-align:center;color:#fff}
#lumiCount .m{font:800 14px Orbitron,'Barlow Condensed',sans-serif;letter-spacing:5px;color:#ffd890;text-shadow:0 2px 8px #000;background:linear-gradient(90deg,transparent,rgba(10,8,20,.7),transparent);padding:6px 40px}
#lumiCount .n{font:400 120px Bungee,'Luckiest Guy',Orbitron,sans-serif;line-height:1.05;text-shadow:0 0 24px #ff8a2a,0 0 60px #ff5a1a,0 6px 12px #000;animation:lumiPop .55s ease-out}
#lumiCount .n.go{font-size:84px;color:#fff6c8}
#lumiHud{position:fixed;top:18px;right:22px;z-index:65;pointer-events:none;font:800 15px 'Barlow Condensed',sans-serif;letter-spacing:2px;color:#bfefff;text-align:right;text-shadow:0 2px 6px #000;background:linear-gradient(90deg,transparent,rgba(8,10,28,.75));padding:8px 14px 8px 44px;border-right:4px solid #7affd8}
#lumiHud .d{font-size:32px;color:#fff;line-height:1.05}
#lumiCap{position:fixed;left:50%;bottom:9%;transform:translateX(-50%);z-index:65;pointer-events:none;font:700 22px 'Barlow Condensed',sans-serif;letter-spacing:1px;color:#fff;text-shadow:0 2px 8px #000;background:linear-gradient(90deg,transparent,rgba(8,8,24,.72),transparent);padding:8px 70px;opacity:0;transition:opacity .6s}
#lumiCap.on{opacity:1}
#lumiFlash{position:fixed;inset:0;z-index:70;pointer-events:none;background:#07060f;opacity:0;transition:opacity .5s ease-in-out}`;
  document.head.appendChild(s);
}
function countHud(on) {
  let el = document.getElementById('lumiCount');
  if (!on) { if (el) el.remove(); return null; }
  css(); if (!el) { el = document.createElement('div'); el.id = 'lumiCount'; el.innerHTML = '<div class="m">MISSION LUMI-1 · DESTINATION LUMIBRISE</div><div class="n"></div>'; document.body.appendChild(el); }
  return el;
}
function setCount(el, txt, go = false) { if (!el) return; const old = el.querySelector('.n'), n = document.createElement('div'); n.className = 'n' + (go ? ' go' : ''); n.textContent = txt; old.replaceWith(n); }
function flightHud(on, title) {
  let el = document.getElementById('lumiHud');
  if (!on) { if (el) el.remove(); return null; }
  css(); if (!el) { el = document.createElement('div'); el.id = 'lumiHud'; el.innerHTML = `<div>🚀 ${title}</div><div class="d">—</div><div class="c" style="opacity:.85">—</div>`; document.body.appendChild(el); }
  return el;
}
function caption(txt) {
  css(); let el = document.getElementById('lumiCap'); if (!el) { el = document.createElement('div'); el.id = 'lumiCap'; document.body.appendChild(el); }
  if (!txt) { el.classList.remove('on'); return; } el.textContent = txt.replace(/\{nom\}/g, A.P().cfg.pseudo); el.classList.add('on');
}
/* passage d'une scène à l'autre : un fondu doux vers le noir de l'espace (plus de flash blanc) */
function flash(on, sec = 0.5) { css(); let el = document.getElementById('lumiFlash'); if (!el) { el = document.createElement('div'); el.id = 'lumiFlash'; document.body.appendChild(el); } el.style.transition = `opacity ${sec}s ease-in-out`; el.style.opacity = on ? 1 : 0; return wait(sec * 1000); }
function cleanUi() { countHud(false); flightHud(false); caption(null); const f = document.getElementById('lumiFlash'); if (f) f.style.opacity = 0; }

/* la fumée : un réservoir de sprites, au niveau de la scène */
/** attend n images : la première image d'un plan (shaders, ombres, textures) se calcule encore dans le noir, pas pendant le fondu */
const frames = n => new Promise(r => { const f = () => (--n <= 0 ? r() : requestAnimationFrame(f)); requestAnimationFrame(f); });
function smokePool(n, col = '#f2ece2') {
  const L = []; for (let i = 0; i < n; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: col, transparent: true, opacity: 0, depthWrite: false })); s.userData.noToon = true; s.visible = false; scene.add(s); L.push({ s, life: 0, max: 1, v: V3(), s0: 1, s1: 1, op: 0.6 }); }
  return {
    emit(pos, vel, life, s0, s1, op = 0.6) { const q = L.find(o => o.life <= 0); if (!q) return; q.life = q.max = life; q.s.position.copy(pos); q.v.copy(vel); q.s0 = s0; q.s1 = s1; q.op = op; q.s.visible = true; q.s.material.rotation = Math.random() * TAU; },
    update(dt, drag = 1.2) { for (const q of L) { if (q.life <= 0) continue; q.life -= dt; const k = 1 - q.life / q.max; q.v.multiplyScalar(Math.exp(-drag * dt)); q.v.y += dt * 1.2; q.s.position.addScaledVector(q.v, dt); q.s.scale.setScalar(lerp(q.s0, q.s1, Math.sqrt(k))); const dc = q.s.position.distanceTo(camera.position) - q.s.scale.x * 0.5; q.s.material.opacity = q.op * Math.min(1, k * 6) * (1 - k) * clamp((dc - 2) / 12, 0, 1); if (q.life <= 0) q.s.visible = false; } },   // près de la caméra, la fumée s'efface (pas d'écran tout blanc)
    dispose() { for (const q of L) { scene.remove(q.s); q.s.material.dispose(); } },
  };
}
/* le dresseur prend place derrière le grand hublot */
function seatIn(rk) {
  const t = A.P().trainer; if (!t) return; rk.userData.seat.add(t.group); t.group.position.set(0, 0, 0); t.group.rotation.set(0, 0, 0);
  for (const k of ['hipL', 'hipR', 'armL', 'armR']) if (t[k]) t[k].rotation.x = 0;
  if (t.setBase) t.setBase('idle'); if (t.label) t.label.visible = false; t.group.visible = true;
}
function unseat() { const p = A.P(), t = p.trainer; if (!t) return; scene.add(t.group); t.group.position.copy(p.tpos); t.group.rotation.set(0, p.tyaw, 0); if (t.label) t.label.visible = true; t.group.visible = true; }
function wave(kind = 'wave') { const t = A.P().trainer; if (t && t.play) t.play(kind); }
/* pendant le voyage dans l'espace, tout le reste du monde est masqué */
let hidden = null;
function hideWorld(keep) {
  if (!hidden) hidden = new Map();
  // (on retient ce que le jeu veut afficher, pas l'état du moment : un objet masqué parce que trop loin
  //  (core.js farCull) se lit « invisible » ; le remettre ainsi l'aurait caché pour toujours — villes et planète vides après le voyage)
  for (const o of scene.children) { if (o === keep || o.isLight || o.isCamera) continue; if (!hidden.has(o)) hidden.set(o, o.userData.__cull ? o.userData.__cull.want : o.visible); o.visible = false; }
}
function showWorld() { if (!hidden) return; for (const [o, v] of hidden) o.visible = v; hidden = null; }
/* plan de caméra exact à chaque image */
const _e = V3(), _l = V3();
function shot(eye, look) { const ADV = A.ADV; if (!ADV.cine) ADV.cine = { pos: V3(), look: V3(), snap: true }; ADV.cine.pos.copy(eye); ADV.cine.look.copy(look); ADV.cine.snap = true; }
const until = cond => new Promise(res => { const iv = setInterval(() => { if (cond()) { clearInterval(iv); res(); } }, 30); });

/* =====================================================================
   1) LE DÉCOLLAGE (depuis un pas de tir : la Terre ou Lumibrise)
   pad : { rocket, ground (y du sol du pas de tir), yaw (azimut d'où l'on
   filme le plan large), count (secondes de compte à rebours) }
   ===================================================================== */
async function liftoff(o, song) {
  const rk = o.rocket, ud = rk.userData, base = rk.getWorldPosition(V3()), y0 = rk.position.y, ADV = A.ADV;
  // fumée dosée à la seconde (avant : à chaque image, jusqu'à 300 grands sprites transparents par seconde → la carte graphique saturait au décollage)
  const QK = G.quality === 'basse' ? 0.55 : G.quality === 'normale' ? 0.8 : 1;
  const smoke = smokePool(Math.round(110 * QK), '#f2ece2'), plume = smokePool(Math.round(50 * QK), '#e8e2da');
  const st = { t: -o.count, lift: 0, alt: 0, thr: 0, done: false, sa: 0, pa: 0 };
  const el = countHud(true); if (o.label) el.querySelector('.m').textContent = o.label;
  ud.busy = true; seatIn(rk);
  const side = V3(Math.sin(o.yaw), 0, Math.cos(o.yaw)), perp = V3(side.z, 0, -side.x);
  let lastN = null;
  const frame = dt => {
    dt = Math.min(dt, 0.05); st.t += dt; const t = st.t;
    // compte à rebours
    if (st.warm) { /* répétition dans le noir : ni bips, ni « DÉCOLLAGE ! » */ } else if (t < 0) { const n = Math.ceil(-t); if (n !== lastN) { lastN = n; setCount(el, String(n)); Sound.tone && Sound.tone(n <= 3 ? 1320 : 880, Sound.now(), 0.14, 'sine', 0.09); if (n === 3) caption('Allumage des moteurs…'); } }
    else if (lastN !== 0) { lastN = 0; setCount(el, 'DÉCOLLAGE !', true); caption(null); shake(0.9); Sound.noise && Sound.noise(90, 0.7, 2.6, 0.5); if (song) song.setPhase('lift'); setTimeout(() => countHud(false), 2200); }
    // poussée et montée
    const thr = st.warm ? 1.05 : t < -2.2 ? 0 : t < 0 ? 0.25 + (t + 2.2) * 0.2 : 1.05 + Math.sin(t * 9) * 0.04; st.thr = thr; ud.setThrust(thr); ud.tick(dt, t);
    if (song) song.setRoar(st.warm ? 0 : clamp(thr, 0, 1) * (st.alt > 900 ? 0.5 : 1));
    st.alt = t > 0 ? 0.95 * t * t + 0.034 * t * t * t * t : 0;
    rk.position.y = y0 + st.alt + (t > -2 && t < 0.4 ? (Math.random() - 0.5) * 0.06 : 0);
    if (t > -2 && st.alt < 60) shake(dt * (t < 0 ? 0.25 : 1.1));
    // fumée au sol : elle jaillit sous la fusée et roule sur le pas de tir
    if (t > -2.2 && t < 7) { st.sa += dt * (t < 0 ? 34 : 60) * QK; const n = Math.floor(st.sa); st.sa -= n; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = (t < 0 ? 6 : 18) + Math.random() * 16; smoke.emit(V3(base.x + Math.cos(a) * 3, base.y + 0.8, base.z + Math.sin(a) * 3), V3(Math.cos(a) * sp, Math.random() * 3, Math.sin(a) * sp), 3.2 + Math.random() * 2.5, 3, 13 + Math.random() * 8, 0.55); } }
    // la traînée de la fusée qui monte
    if (t > 0 && st.alt < 1800) { const nz = rk.localToWorld(V3(0, ROCKET.NOZ - 1, 0)); st.pa += dt * 30 * QK; const np = Math.floor(st.pa); st.pa -= np; for (let i = 0; i < np; i++) plume.emit(nz.clone().add(V3((Math.random() - 0.5) * 2, -Math.random() * 6, (Math.random() - 0.5) * 2)), V3((Math.random() - 0.5) * 3, -6 - Math.random() * 6, (Math.random() - 0.5) * 3), 2.6 + Math.random() * 1.6, 2.5, 11, 0.55); }
    smoke.update(dt, 0.9); plume.update(dt, 0.5);
    // caméra : plans successifs
    const rp = rk.getWorldPosition(_l.set(0, 0, 0)), cnt = o.count;
    if (t < -cnt * 0.55) { const k = (t + cnt) / (cnt * 0.45); _e.copy(base).addScaledVector(side, 62 - k * 10).addScaledVector(perp, 18 - k * 8); _e.y = base.y + 3 + k * 2; shot(_e, V3(base.x, base.y + 17, base.z)); }
    else if (cnt >= 8 && t < -2.6) { const seat = ud.seat.getWorldPosition(V3()), out = V3(seat.x - rp.x, 0, seat.z - rp.z).normalize(); _e.copy(seat).addScaledVector(out, 7.5).add(V3(0, 1.4 + Math.sin(t) * 0.2, 0)); shot(_e, seat.clone().add(V3(0, 1.4, 0))); if (!st.waved && !st.warm) { st.waved = true; wave('cheer'); } }
    else if (t < 0.6) { _e.copy(base).addScaledVector(side, 32).addScaledVector(perp, 8); _e.y = base.y + 3; shot(_e, V3(base.x, base.y + 6 + st.alt * 0.5, base.z)); }
    else if (t < 4.2) { _e.copy(base).addScaledVector(side, 70).addScaledVector(perp, -26); _e.y = base.y + 2.5; shot(_e, V3(rp.x, rp.y + 14, rp.z)); }
    else if (t < 8) { _e.copy(rp).addScaledVector(side, 46).addScaledVector(perp, 14); _e.y = rp.y + 6 - (t - 4.2) * 2; shot(_e, V3(rp.x, rp.y + 16, rp.z)); }
    // vue du dessus jusqu'au fondu (le dernier plan, filmé du sol, était dans la fumée : écran tout blanc pendant 2 s)
    else { _e.copy(rp).addScaledVector(side, 30).addScaledVector(perp, -10); _e.y = rp.y + 60; shot(_e, V3(rp.x, rp.y - 30, rp.z)); }
  };
  ADV.ride = frame; frame(0);
  // encore dans le noir : les shaders de l'espace et de la fumée se préparent maintenant (avant : un arrêt de 0,2 à 0,8 s pendant la montée)
  st.warm = true; ud.setThrust(1.05); precompileSpace();   // (moteurs allumés le temps de préparer leurs flammes)
  smoke.emit(base.clone(), V3(), 0.25, 1, 1, 0); plume.emit(base.clone(), V3(), 0.25, 1, 1, 0);
  // chaque plan du compte à rebours et de la montée est vu une fois dans le noir (textures et ombres des décors envoyées à la carte graphique)
  for (const tt of [-o.count * 0.8, -3, -1, 2, 6, 10]) { st.t = tt; frame(0); await frames(3); }   // (3 images par plan : le temps que les arbres et décors proches passent en détail)
  st.warm = false; st.t = -o.count; smoke.update(1); plume.update(1); frame(0);
  await frames(2);
  await A.fade(false);
  await until(() => st.t > (o.flyFor || 13));
  await flash(true, 0.9);
  ADV.ride = null; smoke.dispose(); plume.dispose(); ud.setThrust(0); if (song) song.setRoar(0);
  rk.position.y = y0; ud.busy = false; countHud(false); caption(null);
}

/* =====================================================================
   2) L'ESPACE : la fusée file vers la planète, on voit le dresseur au
   hublot, puis elle se retourne et freine pour entrer dans l'atmosphère
   ===================================================================== */
async function spaceTrip(song, opts = {}) {
  const S = buildSpaceScene(), ADV = A.ADV, rk = S.rocket, ud = rk.userData, g = S.g;
  hideWorld(g); g.visible = true; G.dimK = 1; g.updateMatrixWorld(true);
  seatIn(rk);
  const T = opts.dur || 26, back = !!opts.home;   // home : on revient vers la Terre (la planète s'éloigne)
  const st = { t: 0, flip: 0 }; const el = flightHud(true, back ? 'LUMI-1 · RETOUR VERS LA TERRE' : 'LUMI-1 · CAP SUR LUMIBRISE');
  if (song) song.setPhase('space');
  // (arrivée à ~240 m au-dessus du sol de la planète, pas 110 : de trop près, son sol flou remplissait l'écran)
  const P0 = back ? V3(0, -40, -1350) : V3(0, 120, 900), P1 = back ? V3(140, 160, 700) : V3(0, -200 + S.PR * 0.05, -1900 + S.PR + 240);
  const ctrl = back ? V3(-260, 60, -300) : V3(-220, 40, -200);
  const bez = (k, o) => { const a = 1 - k; return o.set(a * a * P0.x + 2 * a * k * ctrl.x + k * k * P1.x, a * a * P0.y + 2 * a * k * ctrl.y + k * k * P1.y, a * a * P0.z + 2 * a * k * ctrl.z + k * k * P1.z); };
  const pos = V3(), ahead = V3(), dir = V3(), up = V3(0, 1, 0), q = new THREE.Quaternion(), roll = new THREE.Quaternion(), flipQ = new THREE.Quaternion();
  const ease = k => k < 0.85 ? k / 0.85 * 0.93 : 0.93 + (1 - Math.pow(1 - (k - 0.85) / 0.15, 2)) * 0.07;
  const camAt = (name, tt) => {
    const rp = rk.position, sideV = V3().crossVectors(dir, up).normalize();
    switch (name) {
      case 'side': return [_e.copy(rp).addScaledVector(sideV, 34 - tt * 0.6).addScaledVector(dir, 10 - tt * 3).add(V3(0, 6, 0)), _l.copy(rp).addScaledVector(dir, 8)];
      case 'port': { const seat = ud.seat.getWorldPosition(V3()).sub(g.position), out = V3().subVectors(seat, rp); out.addScaledVector(dir, -out.dot(dir)).normalize(); return [_e.copy(seat).addScaledVector(out, 5.2).addScaledVector(dir, 1.0 + Math.sin(tt * 0.6) * 0.3), _l.copy(seat).addScaledVector(dir, 1.3)]; }
      case 'chase': return [_e.copy(rp).addScaledVector(dir, -48).add(V3(0, 12, 0)).addScaledVector(sideV, 8), _l.copy(rp).addScaledVector(dir, 120)];
      case 'leave': return [_e.copy(rp).addScaledVector(dir, 75 - tt * 1.5).addScaledVector(sideV, 26).add(V3(0, 10, 0)), _l.copy(rp).addScaledVector(dir, -15)];   // devant la fusée : Lumibrise s'éloigne derrière elle
      case 'wide': return [_e.copy(rp).addScaledVector(sideV, -150).addScaledVector(dir, 120).add(V3(0, 50, 0)), _l.copy(rp).lerp(S.PC, 0.04)];   // (0,35 : la fusée sortait du cadre)
      case 'front': return [_e.copy(rp).addScaledVector(dir, -60 + tt * 0.8).addScaledVector(sideV, 26).add(V3(0, 7, 0)), _l.copy(rp).addScaledVector(dir, 70)];   // derrière la fusée : la planète grossit devant elle
      default: return [_e.copy(rp).addScaledVector(sideV, 40).add(V3(0, 10, 0)), _l.copy(rp)];
    }
  };
  const SH = back ? [['chase', 0.3], ['port', 0.3], ['leave', 0.4]] : [['side', 0.22], ['port', 0.2], ['chase', 0.22], ['wide', 0.16], ['front', 0.2]];
  const cum = []; { let a = 0; for (const [n, d] of SH) { cum.push([n, a, a + d]); a += d; } }
  const shotAt = k => cum.find(c => k >= c[1] && k < c[2]) || cum[cum.length - 1];
  /** place la fusée au temps t du voyage (position, direction, demi-tour, roulis) */
  const place = t => {
    const k = clamp(t / T, 0, 1), e = ease(k);
    bez(e, pos); bez(Math.min(1, e + 0.01), ahead); dir.subVectors(ahead, pos); if (dir.lengthSq() < 1e-6) dir.set(0, 0, -1); dir.normalize();
    rk.position.copy(pos);
    // le nez dans la direction du vol ; à l'approche, demi-tour pour freiner (les moteurs vers la planète)
    const fk = back ? 0 : smooth(0.74, 0.86, k); st.flip = fk;
    q.setFromUnitVectors(up, dir); roll.setFromAxisAngle(up, (back ? 0.6 : 0.2) + t * 0.08); flipQ.setFromAxisAngle(V3(1, 0, 0), fk * Math.PI);
    rk.quaternion.copy(q).multiply(flipQ).multiply(roll); rk.updateMatrixWorld(true);
    return k;
  };
  /* la caméra ne rentre jamais dans la fusée (cylindre autour de son axe) ni dans l'atmosphère de la planète */
  const _v = V3(), _ax = V3(), _rad = V3(), _b1 = V3(), _b2 = V3();
  // le profil de la fusée (rayon autour de son axe, mesuré sur le modèle) : ailerons et ressorts jusqu'à 9 m en bas,
  // échelle ~6 m, coque 4,4 m, nez. Avant, la caméra n'évitait qu'un cylindre de 8,5 m : elle traversait les ailerons.
  const HULL = [[-5, 0], [-3, 9.5], [5, 9.5], [7, 6.2], [14, 6.2], [16, 4.7], [29, 4.7], [33, 3.2], [35.5, 0]];
  const hullR = al => { if (al <= HULL[0][0] || al >= HULL[HULL.length - 1][0]) return 0; for (let i = 1; i < HULL.length; i++) if (al <= HULL[i][0]) { const [a0, r0] = HULL[i - 1], [a1, r1] = HULL[i]; return r0 + (r1 - r0) * (al - a0) / (a1 - a0); } return 0; };
  /** repère de la fusée : son axe et deux directions perpendiculaires (la caméra tourne autour de la fusée dans ce repère) */
  const frameOf = () => { _ax.set(0, 1, 0).applyQuaternion(rk.quaternion); _b1.set(1, 0, 0).applyQuaternion(rk.quaternion); _b2.crossVectors(_ax, _b1); };
  /** un point en coordonnées autour de la fusée : [hauteur le long de l'axe, angle, distance à l'axe] */
  const toCyl = (p, out) => { frameOf(); _v.subVectors(p, rk.position); out[0] = _v.dot(_ax); out[1] = Math.atan2(_v.dot(_b2), _v.dot(_b1)); out[2] = Math.hypot(_v.dot(_b1), _v.dot(_b2)); return out; };
  const fromCyl = (al, an, r, out) => { frameOf(); return out.copy(rk.position).addScaledVector(_ax, al).addScaledVector(_b1, Math.cos(an) * r).addScaledVector(_b2, Math.sin(an) * r); };
  const keepOut = eye => {
    frameOf(); _v.subVectors(eye, rk.position); const al = _v.dot(_ax), need = hullR(al) + (hullR(al) ? 2.6 : 0);
    if (need > 0) { _rad.copy(_v).addScaledVector(_ax, -al); const L = _rad.length(); if (L < need) { if (L < 1e-3) _rad.copy(_b1); _rad.setLength(need); eye.copy(rk.position).addScaledVector(_ax, al).add(_rad); } }
    _v.subVectors(eye, S.PC); const minR = S.PR * 1.16; if (_v.length() < minR) eye.copy(S.PC).add(_v.setLength(minR));
    return eye;
  };
  const _c0 = [0, 0, 0], _c1 = [0, 0, 0];
  /* les astéroïdes s'écartent du trajet de la fusée et des caméras (avant : ils traversaient la fusée ou la caméra) */
  { const pts = [];
    for (let i = 0; i <= 240; i++) { const t = T * i / 240, k = place(t), c = shotAt(k); pts.push([pos.clone(), 60]); const [ey] = camAt(c[0], (k - c[1]) * T); const eye = keepOut(ey.clone()); pts.push([eye, 10]); for (const f of [0.25, 0.5, 0.75]) pts.push([eye.clone().lerp(pos, f), 12]); }   // (26 m : un astéroïde semblait posé sur un aileron)
    for (const r of S.rocks) {
      if (!r.userData.p0) { r.userData.p0 = r.position.clone(); r.geometry.computeBoundingSphere(); r.userData.rad = r.geometry.boundingSphere.radius * 1.3; }
      r.position.copy(r.userData.p0);
      for (let pass = 0; pass < 2; pass++) for (const [p, m] of pts) { _v.subVectors(r.position, p); const need = r.userData.rad + m, L = _v.length(); if (L < need) r.position.copy(p).add(L < 1e-3 ? _v.set(0, need, 0) : _v.setLength(need)); }
    }
  }
  let lastShot = null, prevShot = null, blendT = 9; const BLEND = 1.6, _e0 = V3(), _l0 = V3(), _e1 = V3(), _l1 = V3();
  const frame = dt => {
    dt = Math.min(dt, 0.05); st.t += dt; const k = place(st.t), e = ease(k);
    // poussée : en croisière, puis freinage
    const thr = back ? 0.85 : k < 0.72 ? 0.9 : k < 0.86 ? 0.25 : 1.15; ud.setThrust(thr); ud.tick(dt, st.t); if (song) song.setRoar(thr * 0.18);
    // traînée de lueurs
    if (Math.random() < 0.9) { const tr = S.trail.find(o => o.life <= 0); if (tr) { tr.life = 1.4; tr.s.visible = true; tr.s.position.copy(rk.localToWorld(V3(0, -2, 0))).sub(g.position); } }
    for (const tr of S.trail) { if (tr.life <= 0) continue; tr.life -= dt; tr.s.scale.setScalar(3 + (1.4 - tr.life) * 6); tr.s.material.opacity = Math.max(0, tr.life / 1.4) * 0.5; if (tr.life <= 0) tr.s.visible = false; }
    // le plasma de l'entrée dans l'atmosphère (côté moteurs, après le demi-tour)
    const pk = back ? 0 : smooth(0.88, 0.97, k); S.plasma.material.opacity = pk * (0.24 + 0.05 * Math.sin(st.t * 6.3) * Math.sin(st.t * 2.1));
    S.plasma.position.y = -1.5; S.plasma.rotation.x = Math.PI; S.plasma.scale.setScalar(0.85 + pk * 0.25);
    if (pk > 0.1) shake(dt * pk * 0.9);
    // la planète tourne, les nuages aussi ; lunes, astéroïdes
    if (S.pl) S.pl.rotation.y += dt * 0.012; if (S.clouds) S.clouds.rotation.y += dt * 0.02;
    for (const m of S.moons) m.rotation.y += dt * (m.userData.spin || 0.05);
    for (const r of S.rocks) { r.rotation.x += dt * r.userData.spin.x; r.rotation.y += dt * r.userData.spin.y; }
    // caméra
    const cur = shotAt(k); if (cur[0] !== lastShot) { prevShot = lastShot ? cum.find(c => c[0] === lastShot) : null; blendT = 0; lastShot = cur[0]; if (cur[0] === 'port') { wave(back ? 'cheer' : 'wave'); caption(back ? '{nom} regarde Lumibrise s\'éloigner…' : '{nom} colle son nez au hublot : les étoiles défilent !'); } else caption(null); }
    // d'un plan à l'autre, la caméra glisse (1,6 s) au lieu de sauter
    blendT += dt; { const [a, b] = camAt(cur[0], (k - cur[1]) * T); _e1.copy(a); _l1.copy(b); }
    // pendant le glissement, la caméra tourne AUTOUR de la fusée (hauteur, angle et distance interpolés autour de son axe) :
    // une ligne droite d'un plan à l'autre passait à travers la coque et les ailerons
    if (prevShot && blendT < BLEND) {
      const [a, b] = camAt(prevShot[0], (k - prevShot[1]) * T); _e0.copy(a); _l0.copy(b); const s = smooth(0, BLEND, blendT);
      toCyl(_e0, _c0); toCyl(_e1, _c1); let da = _c1[1] - _c0[1]; da -= Math.round(da / TAU) * TAU;
      const al = lerp(_c0[0], _c1[0], s), r = lerp(_c0[2], _c1[2], s);
      fromCyl(al, _c0[1] + da * s, r, _e1); _l1.lerpVectors(_l0, _l1, s);
    }
    keepOut(_e1); shot(_e1.clone().add(g.position), _l1.clone().add(g.position));
    // panneau de vol
    if (el) { const dist = back ? Math.round(lerp(1200, 384400, e)) : Math.round(lerp(384400, 120, e)); el.querySelector('.d').textContent = `${dist.toLocaleString('fr-FR')} km`; el.querySelector('.c').textContent = !back && k > 0.86 ? 'Entrée dans l\'atmosphère !' : !back && k > 0.74 ? 'Demi-tour : freinage' : `${Math.round(lerp(28000, 40000, Math.sin(k * Math.PI)))} km/h`; }
    hideWorld(g); G.dimK = 1;
  };
  ADV.ride = frame; frame(0); await frames(4);
  await flash(false, 0.9);
  await until(() => st.t >= T);
  await flash(true, back ? 0.9 : 0.5);
  ADV.ride = null; ud.setThrust(0); S.plasma.material.opacity = 0; caption(null); flightHud(false);
  g.visible = false; G.dimK = 0; showWorld();
}

/* =====================================================================
   3) L'ATTERRISSAGE sur un pas de tir (la fusée descend, moteurs allumés,
   se pose sur ses ressorts dans un nuage de poussière)
   ===================================================================== */
async function landing(o, song) {
  const rk = o.rocket, ud = rk.userData, ADV = A.ADV, y0 = rk.position.y, H = o.height || 420, T = o.dur || 8.5;
  const base = rk.getWorldPosition(V3()); base.y -= 0;   // sol du pas de tir
  const QK = G.quality === 'basse' ? 0.55 : G.quality === 'normale' ? 0.8 : 1, dust = smokePool(Math.round(80 * QK), o.dust || '#e8d8f0');
  ud.busy = true; seatIn(rk);
  const side = V3(Math.sin(o.yaw), 0, Math.cos(o.yaw)), perp = V3(side.z, 0, -side.x);
  const st = { t: 0, down: false, sq: 0, da: 0 };
  const frame = dt => {
    dt = Math.min(dt, 0.05); st.t += dt; const t = st.t, k = clamp(t / T, 0, 1);
    const alt = H * Math.pow(1 - k, 2.4); rk.position.y = y0 + alt;
    const thr = k < 1 ? 0.55 + (1 - alt / H) * 0.6 : Math.max(0, ud.thrust - dt * 1.5); ud.setThrust(thr); ud.tick(dt, t); if (song) song.setRoar(thr * 0.8);
    if (alt < 40 && k < 1) shake(dt * 0.8);
    if (alt < 26) { st.da += dt * (k < 1 ? 50 : 12) * QK; const n = Math.floor(st.da); st.da -= n; for (let i = 0; i < n; i++) { const a = Math.random() * TAU, sp = 10 + Math.random() * 16 * (1 - alt / 26); dust.emit(V3(base.x + Math.cos(a) * 3, base.y + 0.6, base.z + Math.sin(a) * 3), V3(Math.cos(a) * sp, Math.random() * 2, Math.sin(a) * sp), 2.6 + Math.random() * 2, 3, 14, 0.6); } }
    if (k >= 1 && !st.down) { st.down = true; shake(0.7); Sound.bump && Sound.bump(); Sound.noise && Sound.noise(120, 0.8, 1.2, 0.4); if (song) song.finale(); }
    // les ressorts s'écrasent au contact, puis rebondissent
    if (st.down) { st.sq += dt; const s = 1 - 0.32 * Math.exp(-st.sq * 3) * Math.cos(st.sq * 12); for (const sp of ud.springs) sp.scale.y = s; rk.position.y = y0 - 2.3 * (1 - s) * 0.6; }
    dust.update(dt, 1.1);
    const rp = rk.getWorldPosition(_l.set(0, 0, 0));
    if (t < T * 0.45) { _e.copy(base).addScaledVector(side, 80).addScaledVector(perp, -10); _e.y = base.y + 14; shot(_e, V3(rp.x, rp.y + 12, rp.z)); }
    else if (t < T + 0.6) { _e.copy(base).addScaledVector(side, 34).addScaledVector(perp, 14); _e.y = base.y + 2.2; shot(_e, V3(rp.x, Math.max(base.y + 8, rp.y + 8), rp.z)); }
    else { const kk = clamp((t - T - 0.6) / 3, 0, 1); _e.copy(base).addScaledVector(side, 34 + kk * 16).addScaledVector(perp, 14 - kk * 20); _e.y = base.y + 2.2 + kk * 8; shot(_e, V3(base.x, base.y + 12, base.z)); }
  };
  ADV.ride = frame; frame(0); await frames(4);
  await flash(false, 0.9);
  await until(() => st.t > T + 3.2);
  await A.fade(true);
  ADV.ride = null; dust.dispose(); ud.setThrust(0); for (const sp of ud.springs) sp.scale.y = 1; rk.position.y = y0; ud.busy = false; if (song) song.setRoar(0);
}

/* =====================================================================
   LES VOYAGES
   api.pad()    : { rocket, yaw, ramp: Vector3 (pied de l'échelle), face }
   api.planet() : idem sur Lumibrise
   ===================================================================== */
async function voyage(from, to, opts) {
  const ADV = A.ADV, p = A.P(), prevZone = ADV.rideZone;
  ADV.rideZone = opts.zone; ADV.music = '__fusee';
  const song = launchSong(); buildSpaceScene();   // la planète et la galaxie se chargent pendant le compte à rebours
  try {
    await A.fade(true);
    await liftoff({ rocket: from.rocket, yaw: from.yaw, count: opts.count, flyFor: opts.lift, label: opts.label }, song);
    // pendant le voyage, le dresseur « est » déjà à l'arrivée (une sauvegarde le retrouverait là)
    A.setRoom(p, null); p.tpos.copy(to.ramp); p.tvy = 0;
    await spaceTrip(song, { dur: opts.space, home: opts.home });
    await landing({ rocket: to.rocket, yaw: to.yaw, dur: opts.land, height: opts.height, dust: to.dust }, song);
  } finally {
    ADV.ride = null; ADV.cine = null; G.dimK = 0; showWorld(); cleanUi();
    if (SPC) SPC.g.visible = false;
    for (const r of [from.rocket, to.rocket]) if (r) { r.userData.setThrust(0); r.userData.busy = false; }
    unseat(); p.tpos.copy(to.ramp); p.tyaw = to.face; p.camYaw = to.camYaw != null ? to.camYaw : to.face; p.camPitch = 0.32; p.camDist = 12;
    A.X().snapCam && A.X().snapCam();
    ADV.rideZone = prevZone || null; ADV.music = null;
    if (song) setTimeout(() => song.stop(2.4), 3500);
  }
}
/** de la base spatiale de Sables-d'Or jusqu'à Lumibrise */
export async function voyageLumibrise(quick = false) {
  const from = A.pad(), to = A.planet();
  await voyage(from, to, quick ? { count: 5, lift: 9, space: 14, land: 7, zone: 'Voyage vers Lumibrise', label: 'LUMI-1 · CAP SUR LUMIBRISE' } : { count: 10, lift: 13, space: 26, land: 8.5, zone: 'Voyage vers Lumibrise' });
}
/** de Lumibrise jusqu'à la base spatiale */
export async function voyageTerre() {
  const from = A.planet(), to = A.pad();
  await voyage(from, to, { count: 3, lift: 8, space: 12, land: 7, home: true, zone: 'Retour vers la Terre', label: 'LUMI-1 · RETOUR VERS LA TERRE', height: 360 });
}
export const _espaceDbg = () => ({ SPC, buildSpaceScene, liftoff, spaceTrip, landing });
