/* =====================================================================
   LE PORT DE DÉPART — quai des marchands, marché, jetée du phare,
   embarcadère du ferry (d'après tes images assets/img port)
   ===================================================================== */
import { THREE, scene, G, TAU, lerp, lerpAngle, canvasTex, glowTex, softTex, monTexture, shadowTex, onNight } from './core.js';
import { benchModel } from './vie.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PORT, PORT_ZONES, mk, glowSprite, addBeam, stoneMat, whiteMat, redMat, woodMat, metalMat, lampMat, treeMesh } from './world.js';
import { pickNature } from './nature.js';
/** arbre réaliste du pack d'arbres (sinon l'ancien arbre du jeu) */
function natTree(type, s) { const q = pickNature(type, Math.random); if (!q) return treeMesh(type, s); const t = new THREE.Group(); for (const p of q.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.castShadow = m.receiveShadow = true; t.add(m); } t.scale.setScalar(s * q.k * 0.8); t.rotation.y = Math.random() * Math.PI * 2; return t; }
import { buildTrainerModel } from './trainers.js';
import { makeLabel } from './ship.js';
import { makeChar } from './persos.js';
import { cozyHouse } from './village.js';
import { fancySign } from './enseignes.js';
import { makeBall } from './balls3d.js';
import { antiTile } from './anti-repetition.js';

export const VENDORS = [];   // { id, name, role, title, line, pos, model }
const walkers = [], critters = [];
const OLD = [];   // bâtiments du jeu de bateau (remplacés par ceux de l'aventure)
const Y = 2.4, DECK = 2.05;
const col = (x, z, r) => PORT.colliders.push({ x, z, r });
function colBox(x, z, w, d, rot = 0) {   // un bâtiment = une rangée de cercles de collision
  const r = Math.min(w, d) / 2, n = Math.max(1, Math.ceil(Math.max(w, d) / (r * 1.4))), long = w > d;
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n - 0.5, lx = long ? t * w : 0, lz = long ? 0 : t * d; col(x + lx * Math.cos(rot) + lz * Math.sin(rot), z - lx * Math.sin(rot) + lz * Math.cos(rot), r + 0.2); }
}

/* ---------- Textures ---------- */
const tex = (w, h, draw, rx = 1, ry = 1) => { const t = canvasTex(w, h, draw); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); return t; };
const cobble = () => tex(512, 512, (g, W, H) => {
  g.fillStyle = '#9d978c'; g.fillRect(0, 0, W, H);
  let s = 3; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let y = 0; y < H; y += 32) for (let x = -(y / 32 % 2) * 24; x < W; x += 48) {
    const c = 150 + r() * 40 | 0; g.fillStyle = `rgb(${c},${c - 6},${c - 14})`; g.beginPath(); g.roundRect ? g.roundRect(x + 2, y + 2, 44, 28, 8) : g.rect(x + 2, y + 2, 44, 28); g.fill();
    g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(x + 6, y + 5, 30, 4);
  }
});
const planks = () => tex(512, 512, (g, W, H) => {
  g.fillStyle = '#8a5e3a'; g.fillRect(0, 0, W, H);
  let s = 9; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
  for (let i = 0; i < 8; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,230,200'},${0.05 + r() * 0.08})`; g.fillRect(i * 64, 0, 64, H); g.fillStyle = 'rgba(40,20,5,0.55)'; g.fillRect(i * 64, 0, 3, H); let y = r() * 200; while (y < H) { g.fillRect(i * 64, y, 64, 3); y += 180 + r() * 160; } }
  for (let k = 0; k < 120; k++) { g.fillStyle = 'rgba(30,15,5,0.35)'; g.beginPath(); g.arc(r() * W, r() * H, 2, 0, TAU); g.fill(); }
});
const roofTex = (c) => tex(256, 256, (g, W, H) => { g.fillStyle = c; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 32) { g.fillStyle = 'rgba(0,0,0,0.22)'; g.fillRect(0, y + 28, W, 4); for (let x = (y / 32 % 2) * 16; x < W; x += 32) { g.fillStyle = 'rgba(0,0,0,0.15)'; g.fillRect(x, y, 3, 28); g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x + 4, y + 3, 24, 5); } } }, 3, 2);
const wallTex = (c) => tex(256, 256, (g, W, H) => { g.fillStyle = c; g.fillRect(0, 0, W, H); for (let k = 0; k < 300; k++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.04})`; g.fillRect(Math.random() * W, Math.random() * H, 6, 6); } }, 2, 2);
function awningTex(c1, c2) {
  const t = canvasTex(512, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H); const n = 8, sw = W / n;
    for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? c2 : c1; g.fillRect(i * sw, 0, sw, H - 40); g.beginPath(); g.arc(i * sw + sw / 2, H - 40, sw / 2, 0, Math.PI); g.fill(); }
    g.fillStyle = 'rgba(0,0,0,0.12)'; g.fillRect(0, 0, W, 10);
  });
  return t;
}
const M = (o) => new THREE.MeshStandardMaterial(o);
const MATS = {};
function mats() {
  MATS.cobble = antiTile(M({ map: cobble(), roughness: 0.92 })); MATS.cobble.map.repeat.set(24, 12);
  MATS.planks = M({ map: planks(), roughness: 0.85 }); MATS.planks.map.repeat.set(10, 2);
  MATS.plankV = M({ map: planks(), roughness: 0.85 }); MATS.plankV.map.repeat.set(1, 4); MATS.plankV.map.rotation = Math.PI / 2;
  MATS.seawall = M({ color: '#8d8a84', roughness: 0.95, map: tex(256, 128, (g, W, H) => { g.fillStyle = '#8d8a84'; g.fillRect(0, 0, W, H); for (let y = 0; y < H; y += 32) for (let x = (y / 32 % 2) * 32; x < W; x += 64) { g.strokeStyle = 'rgba(0,0,0,0.3)'; g.lineWidth = 3; g.strokeRect(x, y, 64, 32); } }, 30, 1) });
  MATS.post = M({ color: '#5a3d22', roughness: 0.9 }); MATS.dark = M({ color: '#2b2f38', roughness: 0.5, metalness: 0.6 });
  MATS.crate = M({ color: '#b0804a', roughness: 0.85 }); MATS.barrel = M({ color: '#7a4f2c', roughness: 0.8 }); MATS.rope = M({ color: '#c9a66b', roughness: 1 });
  MATS.glass = new THREE.MeshPhysicalMaterial({ color: '#9fd6ff', roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.7, emissive: '#5ab0ff', emissiveIntensity: 0.1 });
  MATS.window = M({ color: '#ffe9b0', emissive: '#ffb850', emissiveIntensity: 0.1, roughness: 0.3 });
  MATS.frame = M({ color: '#f4f1ea', roughness: 0.6 }); MATS.door = M({ color: '#6b4428', roughness: 0.7 });
  onNight(n => { MATS.window.emissiveIntensity = 0.1 + 2.4 * n; MATS.glass.emissiveIntensity = 0.1 + 1.4 * n; });
}

/* ---------- Éléments de décor ---------- */
function crate(g, x, z, s = 1.2, y = Y, r = 0) { g.add(mk(new RoundedBoxGeometry(s, s, s, 2, 0.06), MATS.crate, x, y + s / 2, z, 0, r, 0)); }
function barrel(g, x, z, y = Y) { g.add(mk(new THREE.CylinderGeometry(0.5, 0.5, 1.2, 20), MATS.barrel, x, y + 0.6, z)); for (const dy of [0.25, 0.95]) g.add(mk(new THREE.TorusGeometry(0.51, 0.04, 6, 24), MATS.dark, x, y + dy, z, Math.PI / 2)); }
function ropeCoil(g, x, z, y = DECK) { for (let k = 0; k < 3; k++) g.add(mk(new THREE.TorusGeometry(0.55 - k * 0.12, 0.07, 8, 24), MATS.rope, x, y + 0.08 + k * 0.1, z, Math.PI / 2)); }
function bollard(g, x, z, y = DECK) { g.add(mk(new THREE.CylinderGeometry(0.32, 0.38, 0.8, 16), MATS.post, x, y + 0.4, z)); g.add(mk(new THREE.TorusGeometry(0.34, 0.06, 6, 20), MATS.rope, x, y + 0.55, z, Math.PI / 2)); }
function lamp(g, x, z) {
  g.add(mk(new THREE.CylinderGeometry(0.1, 0.16, 4.2, 12), MATS.dark, x, Y + 2.1, z));
  g.add(mk(new RoundedBoxGeometry(0.5, 0.7, 0.5, 2, 0.06), lampMat, x, Y + 4.5, z), mk(new THREE.ConeGeometry(0.45, 0.35, 4), MATS.dark, x, Y + 5.0, z, 0, Math.PI / 4));
  const gl = glowSprite('#ffd98a', 4, 0.0); gl.position.set(x, Y + 4.5, z); g.add(gl); onNight(n => { gl.material.opacity = 0.9 * n; });
  col(x, z, 0.3);
}
function buoyRing(g, x, y, z, ry) { const gg = new THREE.Group(); gg.position.set(x, y, z); gg.rotation.y = ry; g.add(gg); gg.add(mk(new THREE.TorusGeometry(0.5, 0.14, 10, 24, Math.PI), redMat, 0, 0, 0), mk(new THREE.TorusGeometry(0.5, 0.14, 10, 24, Math.PI), whiteMat, 0, 0, 0, 0, 0, Math.PI)); }
function house(g, x, z, w, d, h, roof, wall, rot = 0) {
  const b = new THREE.Group(); b.position.set(x, Y, z); b.rotation.y = rot; g.add(b);
  b.add(mk(new RoundedBoxGeometry(w, h, d, 2, 0.15), M({ map: wallTex(wall), roughness: 0.85 }), 0, h / 2, 0));
  const sh = new THREE.Shape(); sh.moveTo(-w / 2 - 0.6, 0); sh.lineTo(0, h * 0.55); sh.lineTo(w / 2 + 0.6, 0); sh.lineTo(-w / 2 - 0.6, 0);
  const rg = new THREE.ExtrudeGeometry(sh, { depth: d + 1.2, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.1, bevelSegments: 2 }); rg.translate(0, 0, -(d + 1.2) / 2);
  b.add(mk(rg, M({ map: roofTex(roof), roughness: 0.6 }), 0, h, 0));
  b.add(mk(new RoundedBoxGeometry(1.2, 1.6, 1.2, 2, 0.1), M({ color: '#8d8a84', roughness: 0.9 }), w * 0.25, h + h * 0.4, -d * 0.2));
  b.add(mk(new RoundedBoxGeometry(1.6, 2.6, 0.2, 2, 0.05), MATS.door, 0, 1.3, d / 2 + 0.05));
  for (const sx of [-1, 1]) for (const yy of [1.6, h - 1.4]) { if (yy < 2.5 && Math.abs(sx * w * 0.3) < 1.2) continue; b.add(mk(new RoundedBoxGeometry(1.3, 1.2, 0.18, 1, 0.04), MATS.frame, sx * w * 0.3, yy, d / 2 + 0.06), mk(new RoundedBoxGeometry(1.0, 0.9, 0.2, 1, 0.03), MATS.window, sx * w * 0.3, yy, d / 2 + 0.08)); }
  for (const sx of [-1, 1]) b.add(mk(new RoundedBoxGeometry(0.2, 1.1, 1.0, 1, 0.04), MATS.window, sx * (w / 2 + 0.05), h * 0.6, 0));
  buoyRing(b, w * 0.42, 2.2, d / 2 + 0.2, 0);
  colBox(x, z, w + 0.4, d + 0.4, rot);
  OLD.push({ b, x, z, w, d, rot, kind: 'house' });
}
function pokemonCenter(g, x, z) {
  const b = new THREE.Group(); b.position.set(x, Y, z); b.rotation.y = Math.PI; g.add(b);
  const W = 22, D = 14, H = 7;
  b.add(mk(new RoundedBoxGeometry(W, H, D, 3, 0.3), M({ map: wallTex('#f6f6f2'), roughness: 0.6 }), 0, H / 2, 0));
  b.add(mk(new RoundedBoxGeometry(W + 1.6, 1.6, D + 1.6, 3, 0.5), new THREE.MeshPhysicalMaterial({ color: '#e0392e', roughness: 0.35, clearcoat: 0.8 }), 0, H + 0.6, 0));
  b.add(mk(new RoundedBoxGeometry(W * 0.6, 2.2, D * 0.6, 3, 0.6), new THREE.MeshPhysicalMaterial({ color: '#e0392e', roughness: 0.35, clearcoat: 0.8 }), 0, H + 2.1, 0));
  b.add(mk(new RoundedBoxGeometry(W * 0.7, 4.2, 0.3, 2, 0.1), MATS.glass, 0, 2.6, D / 2 + 0.1));
  b.add(mk(new RoundedBoxGeometry(5, 4.4, 0.35, 2, 0.1), MATS.frame, 0, 2.5, D / 2 + 0.05));
  b.add(mk(new RoundedBoxGeometry(3.6, 3.8, 0.4, 2, 0.1), new THREE.MeshPhysicalMaterial({ color: '#bfe6ff', roughness: 0.05, transparent: true, opacity: 0.6 }), 0, 2.2, D / 2 + 0.12));
  const logo = canvasTex(256, 256, (c) => { c.fillStyle = '#e0392e'; c.beginPath(); c.arc(128, 128, 120, Math.PI, 0); c.fill(); c.fillStyle = '#ffffff'; c.beginPath(); c.arc(128, 128, 120, 0, Math.PI); c.fill(); c.fillStyle = '#1d1d22'; c.fillRect(8, 118, 240, 20); c.lineWidth = 14; c.strokeStyle = '#1d1d22'; c.beginPath(); c.arc(128, 128, 120, 0, TAU); c.stroke(); c.beginPath(); c.arc(128, 128, 38, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(128, 128, 24, 0, TAU); c.fill(); });
  b.add(mk(new THREE.CircleGeometry(2.4, 48), M({ map: logo, transparent: true, roughness: 0.4 }), 0, H + 2.1, D * 0.3 + 0.02));
  const sign = makeLabel('CENTRE POKÉMON', null, '#e0392e', 1.3); sign.position.set(0, H - 0.6, D / 2 + 0.6); b.add(sign);
  colBox(x, z, W + 0.6, D + 0.6);
  OLD.push({ b, x, z, rot: Math.PI, kind: 'centre' });
}
function stall(g, x, z, c1, c2, rot = 0, goods = 'fruits') {
  const b = new THREE.Group(); b.position.set(x, Y, z); b.rotation.y = rot; g.add(b);
  for (const [px, pz] of [[-2.4, -1.4], [2.4, -1.4], [-2.4, 1.4], [2.4, 1.4]]) b.add(mk(new THREE.CylinderGeometry(0.1, 0.12, 3.4, 10), MATS.post, px, 1.7, pz));
  b.add(mk(new RoundedBoxGeometry(5.0, 1.1, 1.3, 2, 0.08), MATS.crate, 0, 0.55, 1.1));
  b.add(mk(new RoundedBoxGeometry(5.0, 0.12, 1.4, 1, 0.04), woodMat, 0, 1.15, 1.1));
  const aw = new THREE.Mesh(new THREE.PlaneGeometry(6, 3.2, 8, 4), M({ map: awningTex(c1, c2), transparent: true, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.8 }));
  const p = aw.geometry.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getY(i) / 3.2 + 0.5) * Math.PI) * 0.25); aw.geometry.computeVertexNormals();
  aw.position.set(0, 3.55, 0.6); aw.rotation.x = -Math.PI / 2 + 0.45; aw.castShadow = true; b.add(aw);
  const R = Math.random;
  if (goods === 'balls') for (let i = 0; i < 9; i++) { const gx = -1.8 + (i % 5) * 0.9, gz = 0.85 + Math.floor(i / 5) * 0.45; b.add(mk(new THREE.SphereGeometry(0.2, 20, 12, 0, TAU, 0, Math.PI / 2), M({ color: ['#e3350d', '#2a6fd6', '#f2c230'][i % 3], roughness: 0.3 }), gx, 1.22, gz), mk(new THREE.SphereGeometry(0.2, 20, 12, 0, TAU, Math.PI / 2, Math.PI / 2), M({ color: '#ffffff', roughness: 0.3 }), gx, 1.22, gz)); }
  else if (goods === 'fish') for (let i = 0; i < 6; i++) b.add(mk(new THREE.SphereGeometry(0.4, 16, 10), M({ color: ['#9fb6c8', '#d98b6a', '#8aa0b0'][i % 3], roughness: 0.3, metalness: 0.2 }), -1.8 + i * 0.72, 1.32, 1.1, 0, R(), 0, 1, 0.35, 0.45));
  else if (goods === 'tools') { b.add(mk(new RoundedBoxGeometry(3, 0.15, 0.4, 1, 0.03), MATS.crate, 0, 1.3, 1.1, 0, 0.1, 0)); b.add(mk(new THREE.TorusGeometry(0.4, 0.06, 8, 20), MATS.dark, 1.5, 1.6, 1.0, 0, 0.3, 0)); }
  else for (let i = 0; i < 12; i++) b.add(mk(new THREE.SphereGeometry(0.17, 12, 10), M({ color: ['#3b5bdb', '#e03131', '#f08c00', '#9c36b5', '#2f9e44'][i % 5], roughness: 0.4 }), -1.9 + (i % 6) * 0.75, 1.3, 0.85 + Math.floor(i / 6) * 0.4));
  crate(b, -3.2, 0.5, 1.0, 0); barrel(b, 3.2, 0.2, 0);
  colBox(x, z + 1.1 * Math.cos(rot), 5.4, 1.6, rot);
}
function ferry(g, x, z) {
  const b = new THREE.Group(); b.position.set(x, 0, z); g.add(b);
  const hull = new THREE.MeshPhysicalMaterial({ color: '#f4f6f8', roughness: 0.3, clearcoat: 1 }), navy = new THREE.MeshPhysicalMaterial({ color: '#22355e', roughness: 0.3, clearcoat: 1 });
  b.add(mk(new RoundedBoxGeometry(9, 4, 34, 4, 1.2), navy, 0, 0.6, 0), mk(new RoundedBoxGeometry(9.2, 2.2, 34.2, 4, 1.0), hull, 0, 3.4, 0));
  b.add(mk(new RoundedBoxGeometry(7.6, 3, 20, 3, 0.4), hull, 0, 6, -2), mk(new RoundedBoxGeometry(6, 2.6, 10, 3, 0.4), hull, 0, 8.7, -4));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.add(mk(new THREE.CircleGeometry(0.4, 16), MATS.window, s * 3.82, 6, -10 + i * 2.2, 0, s * Math.PI / 2));
  b.add(mk(new THREE.CylinderGeometry(1.1, 1.3, 3.5, 24), navy, 0, 11.2, -6), mk(new THREE.CylinderGeometry(1.12, 1.12, 0.5, 24), redMat, 0, 12.2, -6));
  b.add(mk(new THREE.CylinderGeometry(0.1, 0.1, 6, 8), MATS.dark, 0, 12.5, 2));
  return b;
}

/* ---------- Habitants ---------- */
function person(id, x, z, ry = 0, y = Y) { const t = buildTrainerModel(id); t.group.position.set(x, y, z); t.group.rotation.y = ry; scene.add(t.group); return t; }
function vendor(id, model, x, z, ry, name, title, icon, line, role) {
  const t = person(model, x, z, ry);
  const lab = makeLabel(`${icon} ${name}`, title, '#ffcb05', 1.0); lab.material.map.needsUpdate = true; lab.position.set(0, 3.9, 0); t.group.add(lab);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffcb05', transparent: true, opacity: 0.55, depthWrite: false }));
  const k = 3.3; ring.position.set(x + Math.sin(ry) * k, y0(x, z) + 0.05, z + Math.cos(ry) * k); scene.add(ring);
  const v = { label: lab, id, name, title, icon, line, role, pos: new THREE.Vector3(x + Math.sin(ry) * k, Y, z + Math.cos(ry) * k), model: t, ring, phase: Math.random() * 10 };
  VENDORS.push(v); col(x, z, 0.6); return v;
}
const y0 = (x, z) => { for (const k in PORT_ZONES) { const [x0, x1, z0, z1, h] = PORT_ZONES[k]; if (x >= x0 && x <= x1 && z >= z0 && z <= z1) return h; } return Y; };
function walker(id, path, speed = 2.2) { const t = person(id, path[0][0], path[0][1]); walkers.push({ t, path, i: 1, speed, wait: 0, phase: Math.random() * 10 }); }
function critter(dex, x, z, mode, size = 2.2, path = null) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 })); s.scale.set(size, size, 1); scene.add(s);
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); sh.scale.setScalar(size * 0.5); scene.add(sh);
  critters.push({ s, sh, x, z, cx: x, cz: z, mode, size, path, i: 0, phase: Math.random() * 10, facing: 1 });
}

/* =====================================================================
   CONSTRUCTION
   ===================================================================== */
export function buildPort() {
  mats();
  const g = new THREE.Group(); g.userData.cullKids = true; scene.add(g); PORT.group = g;   // cullKids : chaque pièce est masquée au loin selon sa taille (core.js)
  const Z = PORT_ZONES;
  // quai pavé + mur de quai
  const [qx0, qx1, qz0, qz1] = Z.quay, qw = qx1 - qx0, qd = qz1 - qz0;
  g.add(mk(new THREE.BoxGeometry(qw, 0.6, qd), MATS.cobble, (qx0 + qx1) / 2, Y - 0.3, (qz0 + qz1) / 2));
  g.add(mk(new THREE.BoxGeometry(qw, 12, qd), MATS.seawall, (qx0 + qx1) / 2, Y - 6.6, (qz0 + qz1) / 2));
  g.add(mk(new THREE.BoxGeometry(qw, 0.35, 0.6), stoneMat, (qx0 + qx1) / 2, Y + 0.05, qz0 + 0.3));
  // pontons en bois sur pilotis
  for (const k of ['pier', 'jettyW', 'jettyC', 'jettyE', 'fish']) {
    const [x0, x1, z0, z1, h] = Z[k], w = x1 - x0, d = z1 - z0, horiz = w > d;
    const deck = mk(new THREE.BoxGeometry(w, 0.4, d), horiz ? MATS.planks : MATS.plankV, (x0 + x1) / 2, h - 0.2, (z0 + z1) / 2); g.add(deck);
    const post = new THREE.CylinderGeometry(0.28, 0.3, 9, 12);
    for (let a = 0; a <= (horiz ? w : d); a += 5) for (const e of [0, 1]) { const px = horiz ? x0 + a : (e ? x1 : x0), pz = horiz ? (e ? z1 : z0) : z0 + a; g.add(mk(post, MATS.post, px, h - 4.4, pz)); }
    if (!horiz) for (const e of [0, 1]) bollard(g, e ? x1 - 0.4 : x0 + 0.4, z0 + 1, h);
  }
  // jetée du phare
  const [bx0, bx1, bz0, bz1] = Z.breakwater;
  g.add(mk(new THREE.BoxGeometry(bx1 - bx0, 12, bz1 - bz0), MATS.seawall, (bx0 + bx1) / 2, Y - 6.2, (bz0 + bz1) / 2), mk(new THREE.BoxGeometry(bx1 - bx0, 0.3, bz1 - bz0), MATS.cobble, (bx0 + bx1) / 2, Y - 0.15, (bz0 + bz1) / 2));
  for (let k = 0; k < 14; k++) { const a = k / 14 * TAU, s = 1.5 + Math.random() * 1.5; g.add(mk(new THREE.DodecahedronGeometry(1, 1), stoneMat, 59 + Math.cos(a) * 11, -0.5, 23 + Math.sin(a) * 13, Math.random(), Math.random(), 0, s, s * 0.8, s)); }
  const L = { x: 60, z: 24 };
  for (let k = 0; k < 6; k++) g.add(mk(new THREE.CylinderGeometry(2.4 - k * 0.15, 2.5 - k * 0.15, 3, 32), k % 2 ? redMat : whiteMat, L.x, Y + 1.5 + k * 3, L.z));
  g.add(mk(new THREE.CylinderGeometry(2.6, 2.6, 0.4, 32), metalMat, L.x, Y + 18.2, L.z), mk(new THREE.CylinderGeometry(1.3, 1.3, 2.2, 24), lampMat, L.x, Y + 19.5, L.z), mk(new THREE.ConeGeometry(1.8, 1.8, 32), redMat, L.x, Y + 21.5, L.z));
  g.add(mk(new RoundedBoxGeometry(1.4, 2.4, 0.2, 1, 0.05), MATS.door, L.x, Y + 1.2, L.z - 2.45));
  addBeam(g, L.x, Y + 19.5, L.z); col(L.x, L.z, 2.9);
  // bâtiments
  pokemonCenter(g, 0, 104);
  [[-82, 110, 12, 10, 7, '#2f5fa8', '#f3ead8'], [-60, 112, 12, 10, 8, '#c0392b', '#f6f0e2'], [-38, 108, 10, 10, 6.5, '#2f5fa8', '#efe6d0'], [36, 108, 10, 10, 6.5, '#c0392b', '#f3ead8'],
   [58, 112, 12, 10, 8, '#2f5fa8', '#f6f0e2'], [82, 110, 12, 10, 7, '#c0392b', '#efe6d0']].forEach(([x, z, w, d, h, r, wl]) => house(g, x, z, w, d, h, r, wl, Math.PI));
  // capitainerie en bois près du ferry
  house(g, 82, 52, 10, 9, 6, '#2f5fa8', '#c9a27a', -Math.PI / 2);
  // arbres, jardinières, bancs
  for (const [x, z] of [[-20, 96], [20, 96], [-95, 90], [95, 90], [-48, 92], [48, 92]]) { const t = natTree('broad', 1.1); t.position.set(x, Y, z); g.add(t); col(x, z, 0.8); }
  for (const [x, z] of [[-12, 84], [12, 84], [-70, 60], [70, 72]]) { g.add(mk(new RoundedBoxGeometry(3, 0.8, 1.2, 2, 0.1), MATS.crate, x, Y + 0.4, z)); for (let k = 0; k < 6; k++) g.add(mk(new THREE.SphereGeometry(0.28, 12, 8), M({ color: ['#ff5fa2', '#ffd23f', '#ffffff', '#c86bff'][k % 4] }), x - 1.2 + k * 0.48, Y + 0.95, z)); colBox(x, z, 3, 1.2); }
  for (const [x, z] of [[-30, 66], [30, 66], [-8, 60], [8, 60]]) { const b = benchModel(0.8); b.position.set(x, Y, z); g.add(b); colBox(x, z, 3, 0.8); }
  // lampadaires
  for (let x = -90; x <= 90; x += 22.5) { lamp(g, x, 35); lamp(g, x, 92); }
  // étals & marchands
  stall(g, -56, 42, '#1f6fd1', '#ffffff', Math.PI, 'fish');
  stall(g, -26, 42, '#e3350d', '#ffffff', Math.PI, 'balls');
  stall(g, 10, 42, '#2f9e44', '#ffffff', Math.PI, 'fruits');
  stall(g, 40, 42, '#d9c8a0', '#bfa77a', Math.PI, 'tools');
  vendor('items', 'npc_items', -56, 43.4, Math.PI, 'Marine', 'Marché aux trésors', '🐟', "Des trésors des îles ? Je te les rachète au meilleur prix !", 'items');
  vendor('balls', 'npc_balls', -26, 43.4, Math.PI, 'Gaston', 'Boutique des Balls', '🔴', "Bienvenue ! Plus ton rang monte, plus mes balls sont rares.", 'balls');
  vendor('mons', 'npc_mons', 10, 43.4, Math.PI, 'Pr. Léandre', 'Comptoir des Pokémon', '🔬', "Je collectionne les Pokémon rares. Shiny, Alpha, Géant… je paie cher !", 'mons');
  vendor('ship', 'npc_ship', 40, 43.4, Math.PI, 'Bruno', 'Chantier naval', '🔨', "Envie de changer de navire ou de tenue ? Je m'occupe de tout !", 'ship');
  vendor('ferry', 'npc_ferry', 74, 46, -Math.PI / 2, 'Capitaine Anselme', 'Embarcadère du ferry', '⛴️', "Je peux te conduire vers les îles que tu as déjà visitées.", 'ferry');
  vendor('moves', 'npc_lots', -7, 94.5, Math.PI, 'Mémoria', 'Maîtresse des Capacités', '📖', 'Ton Pokémon a oublié une capacité ? Je l’aide à s’en souvenir !', 'moves');
  vendor('lots', 'npc_lots', 0, 94.5, Math.PI, 'Iluna', 'Centre Pokémon — Lots', '🏆', "Ici on garde la liste des lots spéciaux et de leurs gagnants !", 'lots');
  // billetterie du ferry
  g.add(mk(new RoundedBoxGeometry(3, 3.2, 3, 2, 0.1), MATS.crate, 76.5, Y + 1.6, 46), mk(new RoundedBoxGeometry(3.6, 0.3, 3.6, 2, 0.1), MATS.door, 76.5, Y + 3.35, 46));
  const tk = makeLabel('🎫 TICKETS', null, '#e8742c', 1.1); tk.position.set(76.5, Y + 4.4, 46); g.add(tk); colBox(76.5, 46, 3, 3);
  ferry(g, 92, 6);
  // caisses, tonneaux, cordages
  [[-44, 36], [-42.5, 37.4], [22, 36], [52, 37], [53.2, 38.5], [-88, 40], [88, 36]].forEach(([x, z], i) => { crate(g, x, z, 1.2 + (i % 2) * 0.3, Y, i * 0.4); col(x, z, 0.9); });
  [[-38, 36.5], [-90, 44], [26, 37], [64, 36]].forEach(([x, z]) => { barrel(g, x, z); col(x, z, 0.6); });
  [[-12, 27], [14, 29], [-70, 20], [-66, 12]].forEach(([x, z]) => ropeCoil(g, x, z));
  const anchor = new THREE.Group(); anchor.position.set(-6, Y, 37); g.add(anchor); anchor.add(mk(new THREE.CylinderGeometry(0.15, 0.15, 3, 10), MATS.dark, 0, 1.5, 0), mk(new THREE.TorusGeometry(1.1, 0.15, 8, 24, Math.PI), MATS.dark, 0, 0.9, 0, 0, 0, Math.PI), mk(new THREE.TorusGeometry(0.35, 0.08, 8, 16), MATS.dark, 0, 3.2, 0)); col(-6, 37, 1.2);
  // barques
  for (const [x, z, r] of [[-70, 0, 0.3], [-64, -4, -0.2], [-88, 18, 1.2]]) { const bt = new THREE.Group(); bt.position.set(x, 0.1, z); bt.rotation.y = r; g.add(bt); bt.add(mk(new THREE.SphereGeometry(1, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2), M({ color: '#f2f2f2', side: THREE.DoubleSide, roughness: 0.5 }), 0, 0.6, 0, 0, 0, 0, 1.4, 0.8, 3.2), mk(new THREE.TorusGeometry(1, 0.08, 6, 30), M({ color: '#2a75bb' }), 0, 0.6, 0, Math.PI / 2, 0, 0, 1.4, 3.2, 1)); }
  // habitants
  person('npc_fisher', -79, 30, 0, DECK).group.rotation.y = -Math.PI / 2;
  person('npc_fisher', -60, 7, 0, DECK).group.rotation.y = Math.PI;
  person('npc_sailor', 58, 30, -0.4);
  walker('npc_sailor', [[-80, 70], [-10, 72], [40, 74], [85, 68], [40, 55], [-40, 55]], 2.4);
  walker('npc_tourist', [[-60, 80], [-20, 80], [20, 82], [60, 80], [20, 86], [-30, 86]], 1.9);
  walker('npc_kid', [[-20, 72], [20, 72], [20, 52], [-20, 52]], 3.2);
  walker('npc_sailor', [[-40, 28], [40, 28], [40, 30], [-40, 30]], 2.2);
  walker('npc_tourist', [[70, 85], [30, 88], [-30, 88], [-70, 85]], 2.0);
  // Pokémon du port
  critter(54, -4, 64, 'walk', 2.0, [[-4, 64], [18, 66], [12, 76], [-14, 74]]);
  critter(183, -48, 52, 'walk', 1.7, [[-48, 52], [-34, 54], [-30, 62], [-50, 62]]);
  critter(52, -62, 46, 'idle', 1.8);
  critter(278, 0, 60, 'fly', 2.4); critter(278, -30, 20, 'fly', 2.2); critter(278, 50, 50, 'fly', 2.2);
  critter(72, -36, 12, 'swim', 2.4); critter(320, 26, -14, 'swim', 4.5); critter(98, -84, 34.6, 'idle', 1.4);
}

/* =====================================================================
   ANIMATION
   ===================================================================== */
const _r = new THREE.Vector3(), _c = new THREE.Vector3();
export function updatePort(dt, camera, playerPos) {
  const near = camera.position.distanceTo(_c.set(0, 10, 60)) < 700;
  // (la visibilité du port est gérée avec les îles de l'Archipel : masqué pendant l'aventure, il coûtait ~500 dessins par image)
  for (const v of VENDORS) {
    const t = v.model; v.ring.material.opacity = 0.35 + Math.sin(G.time * 3 + v.phase) * 0.2;
    if (v.char) { const cg = v.char.group; if (playerPos && Math.hypot(playerPos.x - v.pos.x, playerPos.z - v.pos.z) < 8) cg.rotation.y = lerpAngle(cg.rotation.y, Math.atan2(playerPos.x - cg.position.x, playerPos.z - cg.position.z), dt * 4); continue; }
    if (playerPos && Math.hypot(playerPos.x - v.pos.x, playerPos.z - v.pos.z) < 8) { const a = Math.atan2(playerPos.x - t.group.position.x, playerPos.z - t.group.position.z); t.group.rotation.y = lerpAngle(t.group.rotation.y, a, dt * 4); }
    t.armR.rotation.x = Math.sin(G.time * 1.5 + v.phase) * 0.08 - 0.1; t.armL.rotation.x = -t.armR.rotation.x;
  }
  if (!near) return;
  for (const w of walkers) {
    if (w.c) { walkChar(w, dt); continue; }
    const t = w.t, gp = t.group.position;
    if (w.wait > 0) { w.wait -= dt; t.hipL.rotation.x = lerp(t.hipL.rotation.x, 0, dt * 8); t.hipR.rotation.x = t.hipL.rotation.x * -1; continue; }
    const [tx, tz] = w.path[w.i], dx = tx - gp.x, dz = tz - gp.z, d = Math.hypot(dx, dz);
    if (d < 0.4) { w.i = (w.i + 1) % w.path.length; if (Math.random() < 0.4) w.wait = 1 + Math.random() * 3; continue; }
    gp.x += dx / d * w.speed * dt; gp.z += dz / d * w.speed * dt; gp.y = y0(gp.x, gp.z);
    t.group.rotation.y = lerpAngle(t.group.rotation.y, Math.atan2(dx, dz), dt * 6);
    w.phase += dt * w.speed * 2.6; const s = Math.sin(w.phase) * 0.7;
    t.hipL.rotation.x = s; t.hipR.rotation.x = -s; t.armL.rotation.x = -s * 0.8; t.armR.rotation.x = s * 0.8;
  }
  _r.set(1, 0, 0).applyQuaternion(camera.quaternion);
  for (const c of critters) {
    const t = G.time + c.phase;
    if (c.mode === 'walk') {
      const [tx, tz] = c.path[c.i], dx = tx - c.x, dz = tz - c.z, d = Math.hypot(dx, dz);
      if (d < 0.3) c.i = (c.i + 1) % c.path.length; else { c.x += dx / d * 1.6 * dt; c.z += dz / d * 1.6 * dt; const side = dx * _r.x + dz * _r.z; if (Math.abs(side) > 0.1) c.facing = side > 0 ? -1 : 1; }
      c.s.position.set(c.x, Y + c.size * 0.46 + Math.abs(Math.sin(t * 7)) * 0.25, c.z);
    } else if (c.mode === 'fly') { c.x = c.cx + Math.cos(t * 0.25) * 35; c.z = c.cz + Math.sin(t * 0.25) * 25; c.facing = Math.sin(t * 0.25) > 0 ? 1 : -1; c.s.position.set(c.x, 22 + Math.sin(t * 1.5) * 2, c.z); }
    else if (c.mode === 'swim') { c.x = c.cx + Math.cos(t * 0.2) * 8; c.z = c.cz + Math.sin(t * 0.2) * 5; c.s.position.set(c.x, Math.sin(t * 1.8) * 0.2 + c.size * 0.2, c.z); }
    else c.s.position.set(c.x, y0(c.x, c.z) + c.size * 0.46 + Math.abs(Math.sin(t * 2)) * 0.05, c.z);
    c.s.scale.set(c.size * c.facing, c.size * (1 + Math.sin(t * 2.4) * 0.03), 1);
    c.sh.visible = c.mode !== 'fly' && c.mode !== 'swim'; c.sh.position.set(c.x, y0(c.x, c.z) + 0.06, c.z);
  }
}
/* =====================================================================
   LE PORT « COMME DANS L'AVENTURE » : maisons, Centre Pokémon et habitants
   du jeu d'aventure à la place des anciens (fait une seule fois)
   ===================================================================== */
const LOOKS = {
  items: { model: 'woman1', colors: { White: '#2a75bb', Orange: '#ffd84a', Hair_Blond: '#a8482a' } },
  balls: { model: 'worker', colors: { Worker_Vest: '#e3350d', Worker_Yellow: '#ffffff' } },
  mons: { model: 'casual', colors: { LightBrown: '#f4f4f4', White: '#ffffff', LightBlue: '#4a5160', Hair: '#c9c9c9', Red_Dark: '#5a3d28' } },
  ship: { model: 'man', colors: { Shirt: '#8a5a2a', Pants: '#3a2a1a', Hair: '#2b1d14' } },
  ferry: { model: 'man', colors: { Shirt: '#1d4f7a', Pants: '#3a2a1a', Hair: '#e8e8e8' } },
  lots: { model: 'woman1', colors: { White: '#ffffff', Orange: '#f7b6cf', Hair_Blond: '#f08ab5' } },
  moves: { model: 'dress', colors: { Dress: '#7a4fc9', Hair: '#eeeeee' } },
};
const WALKERS = [
  { model: 'worker', colors: { Worker_Vest: '#1d4f7a', Worker_Yellow: '#ffffff' } }, { model: 'woman3', colors: { Shirt: '#f08ab5' } },
  { model: 'casual', colors: { LightBrown: '#ffd23f', LightBlue: '#2a75bb', Hair: '#3e2718' }, scale: 0.82 }, { model: 'worker', colors: { Worker_Vest: '#3d6b4a', Worker_Yellow: '#c9c0a0' } },
  { model: 'dress', colors: { Dress: '#6b5aa8', Hair: '#e8e8e8' }, scale: 0.92 },
];
/** en aventure : ce que font les marchands du port (titres et répliques) */
const ADV_ROLE = {
  lots: { title: 'Centre Pokémon — Soins', line: 'Je soigne tes Pokémon gratuitement !' },
  balls: { title: 'Boutique — Balls & Soins', line: 'Poké Balls, Potions, Antidotes… tout pour l’aventure !' },
  items: { title: 'Rachète tes objets et trésors' }, mons: { title: 'Rachète tes Pokémon' }, ship: { title: 'Chantier naval' }, ferry: { title: 'Ferry vers les îles visitées' },
};
function walkChar(w, dt) {
  const c = w.c, gp = c.group.position;
  if (w.wait > 0) { w.wait -= dt; c.setBase('idle'); return; }
  const [tx, tz] = w.path[w.i], dx = tx - gp.x, dz = tz - gp.z, d = Math.hypot(dx, dz);
  if (d < 0.4) { w.i = (w.i + 1) % w.path.length; if (Math.random() < 0.4) w.wait = 1 + Math.random() * 3; return; }
  c.setBase('walk'); gp.x += dx / d * w.speed * dt; gp.z += dz / d * w.speed * dt; gp.y = y0(gp.x, gp.z);
  c.group.rotation.y = lerpAngle(c.group.rotation.y, Math.atan2(dx, dz), dt * 6);
}
let restyled = null;
export function restylePort() {
  if (restyled) return restyled;
  restyled = (async () => {
    const g = PORT.group, U = 4.4;
    // maisons de pêcheurs et Centre Pokémon de l'aventure
    let seed = 40;
    for (const o of OLD) {
      o.b.visible = false;
      if (o.kind === 'centre') {
        const n = cozyHouse({ U, w: 5, d: 3, floors: 2, roof: '#d8302a', seed: 21, town: 'brume', topSign: true, door: true, neoWall: '#f7f1e8', neoShutter: '#d8302a' });
        n.position.set(o.x, Y - 0.05, o.z); n.rotation.y = o.rot; g.add(n);
        const sg = fancySign(['Centre Pokémon', 'Port de Départ'], 'centre', 11); sg.position.set(0, 2 * U - U * 0.42, n.userData.size.d / 2 + 0.25); n.add(sg);
        const ball = makeBall('poke', 2.2); ball.position.set(0, n.userData.size.top + 1.6, 0); ball.rotation.y = -Math.PI / 2; n.add(ball);
      } else {
        const big = o.w >= 11, n = cozyHouse({ U, w: big ? 3 : 2, d: 2, floors: 2, seed: seed++, town: 'brume', door: true });
        n.position.set(o.x, Y - 0.05, o.z); n.rotation.y = o.rot; g.add(n);
      }
    }
    // marchands : les personnages de l'aventure
    for (const v of VENDORS) {
      const t = v.model, c = await makeChar(LOOKS[v.role] || LOOKS.balls); g.add(c.group);
      c.group.position.copy(t.group.position); c.group.rotation.y = t.group.rotation.y; c.setBase('idle');
      t.group.visible = false; if (v.label) { t.group.remove(v.label); v.label.position.set(0, 4.3, 0); c.group.add(v.label); }
      const a = ADV_ROLE[v.role]; if (a) { v.title = a.title; if (a.line) v.line = a.line; }
      v.char = c;
    }
    // promeneurs
    let k = 0;
    for (const w of walkers) { const c = await makeChar(WALKERS[k++ % WALKERS.length]); g.add(c.group); c.group.position.copy(w.t.group.position); w.t.group.visible = false; w.c = c; }
  })().catch(e => { console.warn('Port : nouveau décor impossible', e); });
  return restyled;
}
export function nearestVendor(pos, maxD = 4.5) { let best = null, bd = maxD; for (const v of VENDORS) { const d = Math.hypot(pos.x - v.pos.x, pos.z - v.pos.z); if (d < bd) { bd = d; best = v; } } return best; }
