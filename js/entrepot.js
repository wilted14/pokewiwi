/* =====================================================================
   INTÉRIEURS DE LA LIGNE EXPRESS
   - L'entrepôt n° 7 de la Team Flichte, sur 3 niveaux (escaliers entre les niveaux)
     RDC : hall industriel, caisses, machines à l'arrêt
     1er : passerelles, stockage, générateurs et dispositifs de la Team Flichte
     2e  : salle principale, champs de confinement (Meloetta, Suicune, Sylveroy)
   - L'Arène de Lacsérène : le dojo du Maître Kinku (Combat / Électrik)
   - Le Centre Pokémon et la Boutique de Lacsérène
   Appelé par interieurs.js (addExpressRooms) avec ses outils de construction.
   ===================================================================== */
import { THREE, canvasTex, TAU, monTexture, glowTex } from './core.js';

let T = null;   // outils d'interieurs.js : box, M, floorTex, sign, counter, plant, gymExtra…
const inBattle = () => document.body.classList.contains('in-battle');

/* ---------- textures ---------- */
const once = f => { let v = null; return () => v || (v = f()); };
const crateTex = once(() => canvasTex(128, 128, (g, W, H) => {
  g.fillStyle = '#a8794a'; g.fillRect(0, 0, W, H);
  for (let y = 0; y < H; y += 21) { g.fillStyle = `rgba(${90 + (y % 3) * 10},55,25,.18)`; g.fillRect(0, y, W, 19); g.fillStyle = 'rgba(60,35,15,.45)'; g.fillRect(0, y + 19, W, 2); }
  g.strokeStyle = '#5e3c1e'; g.lineWidth = 10; g.strokeRect(5, 5, W - 10, H - 10); g.beginPath(); g.moveTo(8, 8); g.lineTo(W - 8, H - 8); g.stroke();
  g.fillStyle = 'rgba(40,20,10,.55)'; g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.fillText('FRAGILE', W / 2, H - 20);
}));
const flichteTex = once(() => canvasTex(512, 512, (g, W, H) => {
  g.fillStyle = '#3a1460'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#6b2fa0'; g.fillRect(16, 16, W - 32, H - 32);
  g.strokeStyle = '#b6ff3a'; g.lineWidth = 18; g.beginPath(); g.arc(W / 2, H * 0.42, 120, 0, TAU); g.stroke();
  g.fillStyle = '#b6ff3a'; g.beginPath(); g.moveTo(W / 2 - 40, H * 0.42 - 90); g.lineTo(W / 2 + 60, H * 0.42 - 90); g.lineTo(W / 2 + 5, H * 0.42); g.lineTo(W / 2 + 55, H * 0.42); g.lineTo(W / 2 - 50, H * 0.42 + 100); g.lineTo(W / 2 - 5, H * 0.42 + 10); g.lineTo(W / 2 - 55, H * 0.42 + 10); g.closePath(); g.fill();   // l'éclair « F »
  g.font = 'bold 64px sans-serif'; g.textAlign = 'center'; g.fillText('TEAM FLICHTE', W / 2, H - 70);
}));
const hazardTex = once(() => { const t = canvasTex(128, 32, (g, W, H) => { g.fillStyle = '#f2c11a'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a1a1a'; for (let x = -H; x < W + H; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 16 - H, H); g.lineTo(x - H, H); g.fill(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const shojiTex = once(() => { const t = canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#f7efd9'; g.fillRect(0, 0, W, H); g.strokeStyle = '#6a3a22'; g.lineWidth = 8; g.strokeRect(0, 0, W, H); g.lineWidth = 4; for (let i = 1; i < 4; i++) { g.beginPath(); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.stroke(); } for (let i = 1; i < 6; i++) { g.beginPath(); g.moveTo(0, i * H / 6); g.lineTo(W, i * H / 6); g.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const tatamiTex = once(() => canvasTex(512, 1024, (g, W, H) => {
  for (let y = 0; y < 8; y++) for (let x = 0; x < 4; x++) {
    const v = 200 + ((x + y) % 2) * 12; g.fillStyle = `rgb(${v},${v - 12},${v - 70})`; g.fillRect(x * 128, y * 128, 128, 128);
    for (let k = 0; k < 128; k += 4) { g.fillStyle = 'rgba(120,100,40,.12)'; g.fillRect(x * 128 + ((x + y) % 2 ? k : 0), y * 128 + ((x + y) % 2 ? 0 : k), (x + y) % 2 ? 2 : 128, (x + y) % 2 ? 128 : 2); }
    g.strokeStyle = '#3a5a2a'; g.lineWidth = 6; g.strokeRect(x * 128 + 3, y * 128 + 3, 122, 122);
  }
  g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 10; g.beginPath(); g.arc(W / 2, H / 2, 110, 0, TAU); g.stroke();
}));

/* ---------- objets de l'entrepôt ---------- */
function crate(g, room, x, z, s = 2, stack = 1, ry = 0) {
  const cm = crate.m || (crate.m = new THREE.MeshStandardMaterial({ map: crateTex(), roughness: 0.85 }));
  for (let i = 0; i < stack; i++) T.box(g, s, s, s, cm, x + (i % 2) * 0.12, s / 2 + i * s, z, ry + (i % 2) * 0.18);
  room.boxes.push({ x0: room.x + x - s * 0.62, x1: room.x + x + s * 0.62, z0: room.z + z - s * 0.62, z1: room.z + z + s * 0.62 });
}
function barrel(g, room, x, z, col = '#2a5ca8') {
  const b = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 1.9, 16), T.M(col, { metalness: 0.4, roughness: 0.5 })); b.position.set(x, 0.95, z); b.castShadow = true; g.add(b);
  for (const y of [0.45, 1.45]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.71, 0.05, 6, 20).rotateX(Math.PI / 2), T.M('#2a2a2a', { metalness: 0.6 })); r.position.set(x, y, z); g.add(r); }
  room.colliders.push({ x: room.x + x, z: room.z + z, r: 0.8 });
}
function stripes(g, x, z, w, d) { const t = hazardTex().clone(); t.needsUpdate = true; t.repeat.set(w / 2, 1); const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 })); m.position.set(x, 0.03, z); m.receiveShadow = true; g.add(m); }
function glowPad(g, x, z, col = '#c8f0ff') { const m = new THREE.Mesh(new THREE.CircleGeometry(2.4, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.4, depthWrite: false })); m.position.set(x, 0.06, z); m.userData.noToon = true; g.add(m); return m; }
/** escalier vers un autre niveau (up : on monte, sinon trémie sombre qui descend) */
function stairs(g, room, x, up, dest, label) {
  const { d } = room, steel = T.M('#5a616b', { metalness: 0.6, roughness: 0.4 }), back = -d / 2;
  if (up) {
    for (let i = 0; i < 7; i++) T.box(g, 5, 0.5 * (i + 1), 1.3, T.M(i % 2 ? '#6a7078' : '#5e646c', { metalness: 0.5, roughness: 0.5 }), x, 0.25 * (i + 1), back + 9.6 - i * 1.3);
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(5, 7), new THREE.MeshBasicMaterial({ color: '#050507' })); hole.position.set(x, 6.5, back + 0.05); hole.userData.noToon = true; g.add(hole);
    for (const s of [-1, 1]) { const r = T.box(g, 0.12, 0.12, 9.6, steel, x + s * 2.6, 3.4, back + 5.6); r.rotation.x = -0.33; for (let i = 0; i < 4; i++) T.box(g, 0.1, 1.2, 0.1, steel, x + s * 2.6, 1.2 + i * 0.75, back + 9.2 - i * 2.4); }
    room.boxes.push({ x0: room.x + x - 2.8, x1: room.x + x + 2.8, z0: room.z + back, z1: room.z + back + 8.2 });
  } else {
    const hole = new THREE.Mesh(new THREE.PlaneGeometry(5, 8).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#060608' })); hole.position.set(x, 0.035, back + 5.5); hole.userData.noToon = true; g.add(hole);
    for (let i = 0; i < 3; i++) T.box(g, 4.6, 0.04, 1, T.M('#4a5058', { metalness: 0.5 }), x, 0.05, back + 8.9 - i * 1.6 + 0.3);
    for (const s of [-1, 1]) { T.box(g, 0.12, 1.2, 8, steel, x + s * 2.7, 0.6, back + 5.5); T.box(g, 0.12, 0.12, 8, steel, x + s * 2.7, 1.2, back + 5.5); room.boxes.push({ x0: room.x + x + s * 2.7 - 0.2, x1: room.x + x + s * 2.7 + 0.2, z0: room.z + back, z1: room.z + back + 9.5 }); }
    T.box(g, 5.6, 1.2, 0.12, steel, x, 0.6, back + 1.4);
  }
  glowPad(g, x, back + 10.2);
  if (label) T.sign(g, label, x, 5.6, back + 0.4, 6.4, '#3a1460', '#b6ff3a');
  (room.links = room.links || []).push({ x: room.x + x, z: room.z + back + 10.2, r: 2.3, dest });
}
/** base commune : poutres, piliers, fenêtres hautes, lampes industrielles, bannière Flichte */
function warehouse(g, room, lvl) {
  const { w, d } = room, wh = 16, steel = T.M('#4a4f58', { metalness: 0.6, roughness: 0.45 }), rustM = T.M('#7a4a2e', { roughness: 0.9 });
  room.lampColor = lvl === 2 ? '#e6d8ff' : '#dfe8ff'; room.camPitch = 0.62; room.camDist = 15;
  for (const [x, z] of [[-16, 10], [16, 10], [-16, -2], [16, -2]]) { T.box(g, 0.9, wh, 0.9, steel, x, wh / 2, z); T.box(g, 1.5, 0.3, 1.5, rustM, x, 0.15, z); room.boxes.push({ x0: room.x + x - 0.6, x1: room.x + x + 0.6, z0: room.z + z - 0.6, z1: room.z + z + 0.6 }); }
  for (let z = -d / 2 + 4; z < d / 2; z += 8) T.box(g, w, 0.7, 0.5, steel, 0, wh - 1.2, z);
  for (const x of [-16, 16]) T.box(g, 0.5, 0.6, d, steel, x, wh - 0.6, 0);
  // fenêtres hautes : lumière du jour, certaines carreaux cassés
  const day = new THREE.MeshStandardMaterial({ color: '#cfe6ff', emissive: '#9fc8ff', emissiveIntensity: 0.55 }), broken = new THREE.MeshBasicMaterial({ color: '#0d0f14' });
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) {
    const z = -d / 2 + 6 + i * (d - 12) / 4;
    for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(1.25, 1.1), (i * 7 + k * 3 + lvl) % 9 === 0 ? broken : day); p.position.set(s * (w / 2 - 0.05), 11.4 + Math.floor(k / 3) * 1.25, z - 1.3 + (k % 3) * 1.3); p.rotation.y = -s * Math.PI / 2; p.userData.noToon = true; g.add(p); }
    T.box(g, 0.2, 2.8, 4.2, steel, s * (w / 2 - 0.1), 12, z).scale.set(1, 1, 1);
  }
  // lampes industrielles (abat-jour coniques)
  const shade = T.M('#2f343b', { metalness: 0.5, roughness: 0.5, side: THREE.DoubleSide }), bulb = new THREE.MeshStandardMaterial({ color: '#fff3c4', emissive: '#ffd98a', emissiveIntensity: 1.6 });
  for (const x of [-10, 10]) for (const z of [-12, 2, 14]) { T.box(g, 0.06, 4, 0.06, steel, x, wh - 3.2, z); const c = new THREE.Mesh(new THREE.ConeGeometry(1.1, 0.8, 16, 1, true), shade); c.position.set(x, wh - 5.4, z); g.add(c); const b = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 8), bulb); b.position.set(x, wh - 5.75, z); b.userData.noToon = true; g.add(b); }
  // chaînes et crochets qui pendent
  for (const [x, z, l] of [[-6, 8, 5], [-4.6, 8.4, 3.5], [7, -6, 6]]) { for (let k = 0; k < l * 2; k++) { const c = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.04, 6, 10), steel); c.position.set(x, wh - 1.6 - k * 0.32, z); c.rotation.y = k % 2 ? Math.PI / 2 : 0; g.add(c); } }
  // bannière de la Team Flichte au mur du fond
  const ban = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshStandardMaterial({ map: flichteTex(), roughness: 0.8 })); ban.position.set(lvl === 1 ? 0 : -6, 7.5, -d / 2 + 0.08); g.add(ban);
  // tuyaux le long des murs
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, d - 2, 10).rotateX(Math.PI / 2), T.M(s < 0 ? '#8a3a2a' : '#3a6a8a', { metalness: 0.4, roughness: 0.5 })); t.position.set(s * (w / 2 - 0.6), 9.2, 0); g.add(t); }
}
/** générateur cylindrique à anneaux lumineux (s'éteint quand la Team Flichte est vaincue) */
function generator(g, room, x, z, col = '#b6ff3a') {
  const steel = T.M('#565d66', { metalness: 0.7, roughness: 0.35 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.8, 4.2, 20), steel); body.position.set(x, 2.1, z); body.castShadow = true; g.add(body);
  T.box(g, 4.2, 0.4, 4.2, T.M('#2f343b', { metalness: 0.5 }), x, 0.2, z);
  const glowM = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.6 }), rings = [];
  for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.12, 8, 28).rotateX(Math.PI / 2), glowM); r.position.set(x, 1.1 + k * 1.2, z); r.userData.noToon = true; g.add(r); rings.push(r); }
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 10, 0, TAU, 0, Math.PI / 2), glowM); cap.position.set(x, 4.2, z); cap.userData.noToon = true; g.add(cap);
  room.colliders.push({ x: room.x + x, z: room.z + z, r: 2.2 });
  (room.fx = room.fx || []).push(t => { glowM.emissiveIntensity = room.powerOff ? 0.05 : 1.2 + Math.sin(t * 6 + x) * 0.5; rings.forEach((r, i) => { r.position.y = 1.1 + i * 1.2 + (room.powerOff ? 0 : Math.sin(t * 2 + i) * 0.15); }); });
}
function panel(g, room, x, z, ry = 0, w = 4) {
  T.box(g, w, 2.6, 1, T.M('#3a3f47', { metalness: 0.5 }), x, 1.3, z, ry);
  const leds = [];
  for (let i = 0; i < 10; i++) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.18, 0.05), new THREE.MeshStandardMaterial({ color: '#222', emissive: ['#ff3a2a', '#3aff6a', '#ffd23a'][i % 3], emissiveIntensity: 1 })); const a = -w / 2 + 0.5 + (i % 5) * (w - 1) / 4; l.position.set(x + Math.cos(ry) * a + Math.sin(ry) * 0.53, 1.8 + Math.floor(i / 5) * 0.4, z - Math.sin(ry) * a + Math.cos(ry) * 0.53); l.rotation.y = ry; l.userData.noToon = true; g.add(l); leds.push(l); }
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.55, 0.9), new THREE.MeshStandardMaterial({ color: '#0a1a12', emissive: '#3aff8a', emissiveIntensity: 0.45 })); scr.position.set(x + Math.sin(ry) * 0.52, 0.95, z + Math.cos(ry) * 0.52); scr.rotation.y = ry; scr.userData.noToon = true; g.add(scr);
  room.boxes.push({ x0: room.x + x - w / 2 - 0.3, x1: room.x + x + w / 2 + 0.3, z0: room.z + z - 0.8, z1: room.z + z + 0.8 });
  (room.fx = room.fx || []).push(t => leds.forEach((l, i) => { l.material.emissiveIntensity = room.powerOff && i % 3 ? 0.05 : (Math.sin(t * (3 + i) + i * 1.7) > 0 ? 1.4 : 0.15); }));
}
function rack(g, room, x, z, ry = 0, len = 8) {
  const steel = T.M('#3a6a9a', { metalness: 0.4, roughness: 0.5 }), wood = T.M('#b98a5e'), c = Math.cos(ry), s = Math.sin(ry);
  for (const a of [-len / 2, 0, len / 2]) for (const b of [-0.8, 0.8]) T.box(g, 0.15, 6, 0.15, steel, x + c * a + s * b, 3, z - s * a + c * b);
  for (const y of [0.3, 2.2, 4.1]) { T.box(g, len + 0.3, 0.12, 1.8, wood, x, y, z, ry); for (let k = 0; k < 4; k++) { const a = -len / 2 + 1 + k * (len - 2) / 3, cb = new THREE.Mesh(new THREE.BoxGeometry(1.3, 1.1, 1.2), k % 2 ? T.M('#c9a26a') : crate.m || T.M('#a8794a')); cb.position.set(x + c * a, y + 0.62, z - s * a); cb.rotation.y = ry; cb.castShadow = true; g.add(cb); } }
  const hw = Math.abs(c) * len / 2 + Math.abs(s) * 1, hd = Math.abs(s) * len / 2 + Math.abs(c) * 1;
  room.boxes.push({ x0: room.x + x - hw, x1: room.x + x + hw, z0: room.z + z - hd, z1: room.z + z + hd });
}
/** les étages supérieurs : pas de sortie par la façade (le passage est bouché par des caisses) */
function closeFront(g, room) {
  room.noFrontExit = true; const b = room.blocked, half = room.d / 2;
  room.blocked = (x, z) => b(x, z) || z - room.z > half - 1.6;
  for (let i = 0; i < 4; i++) T.box(g, 2, 2, 2, crate.m || T.M('#a8794a'), -3 + i * 2.05, 1, half - 0.6, i * 0.2);
}

/* ---------- les trois niveaux ---------- */
function rdc(g, room) {
  warehouse(g, room, 0);
  // allée centrale marquée au sol, zones dangereuses
  stripes(g, 0, 12, 10, 0.6); stripes(g, 18, 4, 7, 0.5); stripes(g, -19, -10.2, 6, 0.5);
  // piles de caisses, palettes, fûts
  for (const [x, z, s, n] of [[-22, 16, 2.2, 2], [-19.6, 16, 2.2, 1], [-22, 13.6, 2.2, 3], [-8, -16, 2, 2], [-5.8, -16.4, 2, 1], [22, -16, 2.4, 3], [19.4, -16, 2.4, 2], [22, -13.4, 2.4, 1], [-23, 2, 2, 2], [8, 16, 1.8, 1]]) crate(g, room, x, z, s, n);
  for (const [x, z, c] of [[24, 15, '#2a5ca8'], [24, 12.8, '#c0392b'], [22.2, 14.2, '#2a5ca8'], [-12, -18, '#3a7a4a'], [4, -19, '#c0392b']]) barrel(g, room, x, z, c);
  for (const [x, z] of [[-2, 17], [14, 18]]) { T.box(g, 2.4, 0.3, 2.4, T.M('#b98a5e'), x, 0.15, z); room.boxes.push({ x0: room.x + x - 1.2, x1: room.x + x + 1.2, z0: room.z + z - 1.2, z1: room.z + z + 1.2 }); }
  // tapis roulant à l'arrêt
  const belt = T.M('#26292e', { roughness: 0.9 }), steel = T.M('#7a828c', { metalness: 0.6, roughness: 0.4 });
  T.box(g, 16, 0.4, 2.2, belt, 6, 1.4, 6); for (let i = 0; i < 8; i++) for (const s of [-1, 1]) T.box(g, 0.25, 1.2, 0.25, steel, -1.5 + i * 2.15, 0.6, 6 + s * 1.0);
  for (let i = 0; i < 4; i++) T.box(g, 1.1, 0.8, 1.1, crate.m || T.M('#a8794a'), 0 + i * 3.6, 2.0, 6, i * 0.3);
  room.boxes.push({ x0: room.x - 2.2, x1: room.x + 14.2, z0: room.z + 4.6, z1: room.z + 7.4 });
  // presse hydraulique (machine à l'arrêt)
  T.box(g, 4, 0.6, 4, steel, 18, 0.3, -4); for (const s of [-1, 1]) T.box(g, 0.6, 7, 0.6, steel, 18 + s * 1.6, 3.5, -4); T.box(g, 4, 1, 4, T.M('#c0392b', { metalness: 0.3 }), 18, 7.2, -4);
  const piston = T.box(g, 2.4, 0.8, 2.4, steel, 18, 4.4, -4); void piston;
  room.boxes.push({ x0: room.x + 15.6, x1: room.x + 20.4, z0: room.z - 6.4, z1: room.z - 1.6 });
  // chariot élévateur abandonné
  { const fy = T.M('#f2b21a', { roughness: 0.5 }); T.box(g, 2.2, 1.4, 3.2, fy, -8, 1.1, -4); T.box(g, 2.0, 0.2, 2.0, fy, -8, 3.2, -4.4); for (const s of [-1, 1]) T.box(g, 0.12, 3.2, 0.12, T.M('#333'), -8 + s * 0.9, 2.3, -5.4); for (const s of [-1, 1]) T.box(g, 0.2, 0.12, 2.2, T.M('#444'), -8 + s * 0.5, 0.3, -6.5); for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.4, 12).rotateZ(Math.PI / 2), T.M('#1a1a1a')); w.position.set(-8 + a * 1.1, 0.45, -4 + b * 1.1); g.add(w); } room.boxes.push({ x0: room.x - 9.3, x1: room.x - 6.7, z0: room.z - 7.6, z1: room.z - 2.3 }); }
  stairs(g, room, -19, true, { room: 'entrepot1', lx: -19, lz: -7, yaw: 0 }, '↑ 1er étage');
  T.sign(g, 'Entrepôt n° 7 · Rez-de-chaussée', 10, 9.5, -room.d / 2 + 0.2, 11, '#3a1460', '#b6ff3a');
}
function etage1(g, room) {
  warehouse(g, room, 1); closeFront(g, room);
  // passerelles en hauteur le long des murs (avec garde-corps)
  const steel = T.M('#4f5660', { metalness: 0.6, roughness: 0.4 }), grate = T.M('#3a3f47', { metalness: 0.5, roughness: 0.6 });
  for (const s of [-1, 1]) { T.box(g, 3.2, 0.25, room.d - 6, grate, s * (room.w / 2 - 1.8), 6, 0); for (let z = -room.d / 2 + 4; z < room.d / 2 - 2; z += 3) { T.box(g, 0.1, 1.2, 0.1, steel, s * (room.w / 2 - 3.4), 6.7, z); T.box(g, 0.12, 0.25, 0.25, steel, s * (room.w / 2 - 1.8), 5.7, z); } T.box(g, 0.1, 0.1, room.d - 6, steel, s * (room.w / 2 - 3.4), 7.3, 0); }
  T.box(g, room.w - 7, 0.25, 3, grate, 0, 6, -room.d / 2 + 1.6); for (let x = -room.w / 2 + 4; x < room.w / 2 - 3; x += 3) T.box(g, 0.1, 1.2, 0.1, steel, x, 6.7, -room.d / 2 + 3.1);
  // générateurs et dispositifs de la Team Flichte
  for (const z of [-1, 7, 15]) generator(g, room, 21, z);
  { const orbM = new THREE.MeshStandardMaterial({ color: '#d9a0ff', emissive: '#a050ff', emissiveIntensity: 1.8, transparent: true, opacity: 0.85 }), orb = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 16), orbM);
    T.box(g, 3, 1, 3, T.M('#3a1460', { metalness: 0.4 }), 0, 0.5, 8); for (let k = 0; k < 4; k++) { const a = k * TAU / 4; T.box(g, 0.25, 3.2, 0.25, T.M('#b6ff3a', { emissive: '#7acc10', emissiveIntensity: 0.6 }), Math.cos(a) * 1.2, 2.4, 8 + Math.sin(a) * 1.2); }
    orb.position.set(0, 3.4, 8); orb.userData.noToon = true; g.add(orb); room.colliders.push({ x: room.x, z: room.z + 8, r: 2 });
    T.sign(g, 'Phasenfeld-Verstärker', 0, 5.6, 9.6, 5, '#3a1460', '#b6ff3a');
    (room.fx = room.fx || []).push(t => { orb.scale.setScalar(room.powerOff ? 0.8 : 1 + Math.sin(t * 4) * 0.08); orbM.emissiveIntensity = room.powerOff ? 0.1 : 1.5 + Math.sin(t * 7) * 0.5; orb.rotation.y = t; }); }
  panel(g, room, 0, -room.d / 2 + 1.2, 0, 6); panel(g, room, 8, -room.d / 2 + 1.2, 0, 4);
  // zone de stockage : étagères pleines de caisses
  rack(g, room, -23, 6, Math.PI / 2, 9); rack(g, room, -23, -6, Math.PI / 2, 7); rack(g, room, -6, 16, 0, 8);
  for (const [x, z, c] of [[12, 17, '#3a7a4a'], [14, 17, '#3a7a4a'], [10, -14, '#c0392b']]) barrel(g, room, x, z, c);
  // faisceaux de câbles au sol
  for (const z of [-1, 7, 15]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 18, 8).rotateZ(Math.PI / 2), T.M('#1a1a1a')); c.position.set(11, 0.16, z + 0.6); g.add(c); }
  stripes(g, 0, 3.5, 6, 0.5);
  stairs(g, room, -19, false, { room: 'entrepot0', lx: -19, lz: -7, yaw: 0 }, '↓ Rez-de-chaussée');
  stairs(g, room, 19, true, { room: 'entrepot2', lx: 19, lz: -7, yaw: 0 }, '↑ 2e étage');
  T.sign(g, 'Entrepôt n° 7 · 1er étage', 0, 10.2, -room.d / 2 + 0.2, 9, '#3a1460', '#b6ff3a');
}
function etage2(g, room) {
  warehouse(g, room, 2); closeFront(g, room);
  // l'emblème de la Team Flichte peint au sol
  const em = new THREE.Mesh(new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: flichteTex(), roughness: 0.8, transparent: true, opacity: 0.75 })); em.position.set(0, 0.04, 2); g.add(em);
  // les trois champs de confinement
  room.cages = [];
  const cageDefs = [[648, -12, 2.6, '#ffe7a0'], [245, 0, 4.4, '#9ff0ff'], [898, 12, 3.2, '#c8ffb0']];
  for (const [dex, x, size, tint] of cageDefs) {
    const z = -16, base = T.M('#3a3f47', { metalness: 0.6, roughness: 0.4 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(3, 3.3, 0.8, 28), base); pad.position.set(x, 0.4, z); g.add(pad);
    const top = new THREE.Mesh(new THREE.CylinderGeometry(3, 3, 0.6, 28), base); top.position.set(x, 9.4, z); g.add(top);
    for (let k = 0; k < 4; k++) { const a = k * TAU / 4 + 0.4; T.box(g, 0.3, 9, 0.3, base, x + Math.cos(a) * 2.9, 4.9, z + Math.sin(a) * 2.9); }
    const fieldM = new THREE.MeshBasicMaterial({ color: '#b6ff3a', transparent: true, opacity: 0.22, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false });
    const field = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 8.4, 32, 1, true), fieldM); field.position.set(x, 4.9, z); field.userData.noToon = true; g.add(field);
    const ringM = new THREE.MeshBasicMaterial({ color: '#d9a0ff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }), rings = [];
    for (let k = 0; k < 3; k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.07, 6, 40).rotateX(Math.PI / 2), ringM); r.position.set(x, 2 + k * 2.8, z); r.userData.noToon = true; g.add(r); rings.push(r); }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08, color: tint })); sp.scale.set(size, size, 1); sp.position.set(x, 1.2 + size / 2, z); sp.userData.noToon = true; g.add(sp);
    const cage = { dex, x, z, size, sp, field, fieldM, rings, ringM, home: new THREE.Vector3(x, 1.2 + size / 2, z), free: false, on: true };
    room.cages.push(cage); room.colliders.push({ x: room.x + x, z: room.z + z, r: 3.4 });
    // câbles vers la console centrale
    const cb = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, Math.abs(x) + 0.01, 8).rotateZ(Math.PI / 2), T.M('#1a1a1a')); cb.position.set(x / 2, 0.15, z + 3.6); g.add(cb);
  }
  // console centrale, poste du Sous-Chef (bureau, écrans), pièce du train cachée près du poste
  panel(g, room, 0, -11.4, 0, 5);
  { const desk = T.M('#4a3a5a', { roughness: 0.6 }); T.box(g, 5, 1.4, 2.4, desk, 9, 0.7, -8); T.box(g, 5.4, 0.2, 2.8, T.M('#2a1a3a'), 9, 1.5, -8);
    for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), new THREE.MeshStandardMaterial({ color: '#0a0a14', emissive: ['#b6ff3a', '#a050ff', '#3ad0ff'][i], emissiveIntensity: 0.6 })); s.position.set(7.4 + i * 1.6, 2.3, -8.7); s.rotation.y = (1 - i) * 0.25; s.userData.noToon = true; g.add(s); T.box(g, 1.5, 1, 0.08, T.M('#1a1a1a'), 7.4 + i * 1.6, 2.3, -8.76, (1 - i) * 0.25); }
    room.boxes.push({ x0: room.x + 6.3, x1: room.x + 11.7, z0: room.z - 9.4, z1: room.z - 6.6 });
    T.box(g, 1.2, 1.1, 1.2, T.M('#2a1a3a'), 9, 0.55, -5.9); room.colliders.push({ x: room.x + 9, z: room.z - 5.9, r: 0.6 }); }   // le fauteuil (solide)
  { const steel = new THREE.MeshStandardMaterial({ color: '#d9dde2', metalness: 0.9, roughness: 0.2, emissive: '#5a6a7a', emissiveIntensity: 0.3 }), piece = new THREE.Group();
    const gear = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.2, 8, 12), steel); gear.rotation.x = Math.PI / 2; piece.add(gear);
    for (let k = 0; k < 10; k++) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.3, 0.3), steel); const a = k * TAU / 10; t.position.set(Math.cos(a) * 0.8, 0, Math.sin(a) * 0.8); t.rotation.y = -a; piece.add(t); }
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 10).rotateZ(Math.PI / 2), steel); piece.add(axle);
    const glint = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff7c0', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glint.scale.setScalar(2.4); glint.userData.noToon = true; piece.add(glint);
    piece.position.set(12.6, 0.5, -5.4); piece.visible = false; g.add(piece); room.piece = piece; room.pieceAt = room.toWorld(12.6, -5.4);
    (room.fx = room.fx || []).push(t => { if (!piece.visible) return; piece.rotation.y = t * 0.8; piece.position.y = 0.5 + Math.sin(t * 2.4) * 0.1; glint.material.opacity = 0.55 + Math.sin(t * 5) * 0.4; }); }
  // animation des champs : pulsation, anneaux qui montent, Pokémon qui flottent
  (room.fx = room.fx || []).push(t => {
    for (const c of room.cages) {
      if (c.free) continue;
      c.field.visible = c.on; c.rings.forEach(r => { r.visible = c.on; });
      if (c.on) { c.fieldM.opacity = 0.18 + Math.sin(t * 5 + c.x) * 0.06 + (Math.random() < 0.03 ? 0.2 : 0); c.rings.forEach((r, i) => { r.position.y = 0.9 + ((t * 1.4 + i * 2.8) % 8.4); }); }
      c.sp.position.y = c.home.y + Math.sin(t * 1.6 + c.x) * (c.on ? 0.12 : 0.3);
    }
  });
  for (const [x, z, c] of [[-24, 16, '#3a7a4a'], [-21.8, 16.6, '#c0392b']]) barrel(g, room, x, z, c);
  for (const [x, z, s, n] of [[24, 16, 2.2, 2], [21.6, 16, 2.2, 1]]) crate(g, room, x, z, s, n);
  stairs(g, room, 19, false, { room: 'entrepot1', lx: 19, lz: -7, yaw: 0 }, '↓ 1er étage');
  T.sign(g, 'Kontrollraum · Défense d\'entrer', -2, 11.6, -room.d / 2 + 0.2, 9, '#3a1460', '#b6ff3a');
}

/* ---------- l'Arène de Lacsérène : le dojo du Maître Kinku ---------- */
const DOJO = { field: '#d8c690', fire: ['#fff7a0', '#ffd000'], crystal: ['#fff59a', '#ffd000'], banner: ['KINKU', 'Maître · Combat / Électrik'], bg: ['#6a1a10', '#2a0a06'], fg: '#ffd84a', emblem: ['#fff59a', '#ffd000'], stone: '#7a5a3a', stand: ['#6a4a2a', '#7a5a34'], deco: 'dojo' };
function dojo(g, room) {
  T.gymExtra(DOJO)(g, room);
  const { w, d } = room, wood = T.M('#6a3a22', { roughness: 0.7 }), red = T.M('#a8302a', { roughness: 0.55 });
  room.lampColor = '#fff0cf';
  // tatamis sur le terrain
  const tat = new THREE.Mesh(new THREE.PlaneGeometry(22, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: tatamiTex(), roughness: 0.9 })); tat.position.set(0, 0.07, -4); tat.receiveShadow = true; g.add(tat);
  // murs en shoji (papier de riz) et poutres apparentes
  for (const s of [-1, 1]) { const t = shojiTex().clone(); t.needsUpdate = true; t.repeat.set(d / 6, 2); const p = new THREE.Mesh(new THREE.PlaneGeometry(d - 2, 10), new THREE.MeshStandardMaterial({ map: t, emissive: '#fff2d0', emissiveIntensity: 0.25, roughness: 0.9 })); p.position.set(s * (w / 2 - 0.08), 7, 0); p.rotation.y = -s * Math.PI / 2; g.add(p); }
  for (let z = -d / 2 + 2; z < d / 2; z += 9) T.box(g, w, 0.6, 0.6, wood, 0, 13, z);
  // lanternes de papier suspendues
  const lantM = new THREE.MeshStandardMaterial({ color: '#ffb070', emissive: '#ff7a2a', emissiveIntensity: 1.1 }), lants = [];
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 10), lantM); l.scale.y = 1.3; l.position.set(s * 12, 10.2, -d / 2 + 8 + i * 11); l.userData.noToon = true; g.add(l); lants.push(l); T.box(g, 0.05, 2.2, 0.05, wood, s * 12, 12, l.position.z); }
  // jardins zen (sable ratissé + pierres polies) et bonsaïs le long de l'allée d'entrée
  const sand = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#e8dcc0'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(150,130,90,.35)'; c.lineWidth = 3; for (let y = 8; y < H; y += 12) { c.beginPath(); c.moveTo(0, y); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * 0.05) * 3); c.stroke(); } });
  for (const s of [-1, 1]) {
    const zx = s * 8, zz = 27; const gd = new THREE.Mesh(new THREE.PlaneGeometry(7, 9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sand, roughness: 1 })); gd.position.set(zx, 0.05, zz); g.add(gd);
    T.box(g, 7.4, 0.35, 0.3, wood, zx, 0.17, zz - 4.6); T.box(g, 7.4, 0.35, 0.3, wood, zx, 0.17, zz + 4.6);
    for (const [a, b, r] of [[-1.5, -1.5, 0.8], [1.6, 0.6, 1.1], [-0.6, 2.4, 0.6]]) { const st = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), T.M('#6f6a62', { roughness: 0.25, metalness: 0.1 })); st.scale.y = 0.6; st.position.set(zx + a, r * 0.35, zz + b); g.add(st); }
    room.boxes.push({ x0: room.x + zx - 3.7, x1: room.x + zx + 3.7, z0: room.z + zz - 4.8, z1: room.z + zz + 4.8 });
    T.plant(g, s * 20, 31, 1.1, room);
  }
  // le grand gong derrière le Maître
  { const gong = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.4, 0.3, 32).rotateX(Math.PI / 2), T.M('#c9a24a', { metalness: 0.85, roughness: 0.25 })); gong.position.set(-9, 5.2, -d / 2 + 5); g.add(gong);
    for (const s of [-1, 1]) T.box(g, 0.5, 8.6, 0.5, red, -9 + s * 3, 4.3, -d / 2 + 5); T.box(g, 7, 0.5, 0.5, red, -9, 8.6, -d / 2 + 5);
    room.boxes.push({ x0: room.x - 12.5, x1: room.x - 5.5, z0: room.z - d / 2 + 4, z1: room.z - d / 2 + 6 }); }
  // Pohmarmotte, aux côtés du Maître Kinku (étincelles sur les pattes)
  { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(923, false), transparent: true, alphaTest: 0.08 })); const s = 2.4; sp.scale.set(s, s, 1); sp.position.set(2.8, s / 2, -16.2); sp.userData.noToon = true; g.add(sp);
    const sparks = []; for (let i = 0; i < 6; i++) { const k = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#fff36a', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); k.userData.noToon = true; g.add(k); sparks.push(k); }
    room.pohm = sp;
    room.fx.push(t => { const on = !inBattle(); sp.visible = on; const hop = Math.max(0, Math.sin(t * 3)) * 0.25; sp.position.y = s / 2 + hop; sp.scale.set(s * (1 - hop * 0.08), s * (1 + hop * 0.08), 1);
      sparks.forEach((k, i) => { k.visible = on && Math.sin(t * 13 + i * 2.1) > 0.2; k.position.set(2.8 + Math.sin(t * 9 + i) * 0.9, 0.25 + Math.abs(Math.sin(t * 7 + i * 1.3)) * 0.8, -16.2 + Math.cos(t * 8 + i) * 0.4); k.scale.setScalar(0.3 + Math.random() * 0.35); }); }); }
  room.fx.push(t => { lantM.emissiveIntensity = 1 + Math.sin(t * 1.3) * 0.12; lants.forEach((l, i) => { l.rotation.z = Math.sin(t * 0.8 + i) * 0.05; }); });
  dojoPlus(g, room, wood, red);
}

/* rouleau de calligraphie (kakemono) : un mot écrit de haut en bas, avec le sceau rouge du Maître */
function scrollTex(word, ink = '#1d1410') {
  return canvasTex(160, 600, (c, W, H) => {
    c.fillStyle = '#7a4a2a'; c.fillRect(0, 0, W, H); c.fillStyle = '#efe4c8'; c.fillRect(14, 22, W - 28, H - 44);
    c.fillStyle = '#c9b48a'; c.fillRect(14, 22, W - 28, 30); c.fillRect(14, H - 52, W - 28, 30);
    const L = [...word], step = Math.min(56, (H - 190) / L.length); c.fillStyle = ink; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `bold ${Math.round(step * 0.95)}px "Palatino Linotype", Georgia, serif`;
    L.forEach((ch, i) => { c.save(); c.translate(W / 2 + Math.sin(i * 2.3) * 3, 92 + i * step + step / 2); c.rotate(Math.sin(i * 1.7) * 0.06); c.fillText(ch, 0, 0); c.restore(); });
    c.fillStyle = '#c0281c'; c.fillRect(W / 2 - 18, H - 104, 36, 36); c.fillStyle = '#f6d2c0'; c.font = 'bold 22px sans-serif'; c.fillText('K', W / 2, H - 85);
  });
}
/* la cascade : de l'eau qui ruisselle (texture qui défile) */
const fallTex = once(() => { const t = canvasTex(64, 256, (c, W, H) => { c.fillStyle = 'rgba(170,225,255,0.55)'; c.fillRect(0, 0, W, H); for (let i = 0; i < 120; i++) { const x = Math.random() * W, y = Math.random() * H, l = 20 + Math.random() * 70, a = 0.25 + Math.random() * 0.55, w = 1 + Math.random() * 2.5; c.fillStyle = `rgba(255,255,255,${a})`; c.fillRect(x, y, w, l); c.fillRect(x, y - H, w, l); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });
const rippleTex = once(() => { const t = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#2f86b8'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = 2; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(Math.random() * W, Math.random() * H, 8 + Math.random() * 20, 4 + Math.random() * 8, Math.random() * 3, 0, TAU); c.stroke(); } }); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; });

/** le dojo du Maître Kinku, en plus détaillé : la cascade d'entraînement, les rouleaux, les mannequins de bois,
 *  le grand tambour, les lanternes de pierre, les gradins habillés et les bannières du public */
function dojoPlus(g, room, wood, red) {
  const { w, d } = room, B = (x0, x1, z0, z1) => room.boxes.push({ x0: room.x + x0, x1: room.x + x1, z0: room.z + z0, z1: room.z + z1 });
  const stoneM = T.M('#8d8678', { roughness: 0.95 }), stone2 = T.M('#77705f', { roughness: 0.95 }), darkW = T.M('#3e2414', { roughness: 0.7 }), straw = T.M('#c9a85a', { roughness: 1 }), gold = T.M('#c9a24a', { metalness: 0.7, roughness: 0.3 });
  const add = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  // ---- 1) la cascade d'entraînement de Pohmarmotte (au fond, à droite de l'estrade)
  { const cx = 13, cz = -d / 2 + 1.6, pz = -d / 2 + 4.2;
    for (const [x, y, z, r] of [[-3, 1.2, 0, 1.6], [3, 1.3, 0, 1.7], [-3.2, 3.8, -0.2, 1.5], [3.1, 4.1, -0.1, 1.5], [-2.8, 6.4, -0.3, 1.4], [3, 6.6, -0.2, 1.4], [-2.4, 8.9, -0.3, 1.3], [2.5, 9, -0.3, 1.3], [-1.2, 10.6, -0.4, 1.3], [1.3, 10.7, -0.4, 1.2], [0, 11.3, -0.6, 1.1], [-4.4, 0.9, 1.4, 1.1], [4.4, 0.9, 1.4, 1.1]]) {
      const m = add(new THREE.DodecahedronGeometry(r, 1), (x * 7 + y) % 2 > 1 ? stoneM : stone2, cx + x, y, cz + z); m.scale.set(1, 0.9, 0.8); m.rotation.set(x, y, 0); }
    add(new THREE.BoxGeometry(5, 11, 1), stone2, cx, 5.5, cz - 0.8);
    const fm = new THREE.MeshBasicMaterial({ map: fallTex(), transparent: true, depthWrite: false, side: THREE.DoubleSide }), fm2 = fm.clone(); fm2.map = fallTex().clone(); fm2.map.needsUpdate = true; fm2.map.repeat.set(1.6, 1.3); fm2.opacity = 0.7;
    const sheet = add(new THREE.PlaneGeometry(2.8, 10.6), fm, cx, 5.6, cz + 0.4); sheet.castShadow = false; sheet.userData.noToon = true;
    const sheet2 = add(new THREE.PlaneGeometry(3.1, 10.6), fm2, cx, 5.6, cz + 0.55); sheet2.castShadow = false; sheet2.userData.noToon = true;
    // le bassin et son écume
    add(new THREE.CylinderGeometry(3.3, 3.5, 0.6, 28), stoneM, cx, 0.3, pz);
    const rp = rippleTex(), pool = add(new THREE.CircleGeometry(2.8, 28).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rp, emissive: '#0d4a74', emissiveIntensity: 0.4, roughness: 0.1, metalness: 0.2 }), cx, 0.62, pz); pool.castShadow = false;
    const foam = []; for (let i = 0; i < 9; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, depthWrite: false, opacity: 0.5 })); s.userData.noToon = true; g.add(s); foam.push({ s, ph: i / 9 }); }
    B(cx - 5.6, cx + 5.6, -d / 2, pz + 3.4);
    room.fx.push(t => { fm.map.offset.y = t * 1.5; fm2.map.offset.y = t * 1.05; rp.offset.set(Math.sin(t * 0.3) * 0.2, t * 0.06);
      for (const q of foam) { const k = (t * 0.6 + q.ph) % 1; q.s.position.set(cx + Math.sin(q.ph * 40) * 1.4 * (0.4 + k), 0.8 + k * 1.6, cz + 1 + k * 1.6); q.s.scale.setScalar(0.8 + k * 1.8); q.s.material.opacity = (1 - k) * 0.45; } }); }
  // ---- 2) rouleaux de calligraphie sur les murs de papier
  [['VÉRITÉ', -1, 14], ['FOUDRE', 1, 14], ['RESPECT', -1, 29.5], ['HARMONIE', 1, 29.5]].forEach(([word, s, z]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 6.2), new THREE.MeshStandardMaterial({ map: scrollTex(word), roughness: 0.85 })); m.position.set(s * (w / 2 - 0.2), 6.6, z); m.rotation.y = -s * Math.PI / 2; g.add(m);
    T.box(g, 0.14, 0.14, 2.1, darkW, s * (w / 2 - 0.25), 9.75, z); T.box(g, 0.14, 0.14, 2.0, darkW, s * (w / 2 - 0.25), 3.5, z);
  });
  { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 6.2), new THREE.MeshStandardMaterial({ map: scrollTex('ESPRIT'), roughness: 0.85 })); m.position.set(-20, 7, -d / 2 + 0.25); g.add(m); }
  // ---- 3) coin d'entraînement : mannequins de bois (mook jong), râtelier de bâtons
  for (const [x, z, ry] of [[-22.6, -27.5, Math.PI / 2], [-22.6, -21, Math.PI / 2], [22.6, -21.5, -Math.PI / 2]]) {
    const mj = new THREE.Group(); mj.position.set(x, 0, z); mj.rotation.y = ry; g.add(mj);
    T.box(mj, 1.4, 0.3, 1.4, darkW, 0, 0.15, 0);
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 3.4, 14), wood); post.position.y = 2; post.castShadow = true; mj.add(post);
    for (const [y, a] of [[2.9, 0.5], [2.9, -0.5], [2.2, 0]]) { const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 1.1, 8), wood); arm.rotation.x = Math.PI / 2; arm.position.set(Math.sin(a) * 0.5, y, Math.cos(a) * 0.65); arm.rotation.y = a; mj.add(arm); }
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 1.2, 8), wood); leg.position.set(0, 0.9, 0.55); leg.rotation.x = 0.9; mj.add(leg);
    room.colliders.push({ x: room.x + x, z: room.z + z, r: 0.9 });
  }
  { const rk = new THREE.Group(); rk.position.set(-17.5, 0, -d / 2 + 0.6); g.add(rk);
    T.box(rk, 5.2, 0.3, 0.6, darkW, 0, 0.6, 0.2); T.box(rk, 5.2, 0.3, 0.3, darkW, 0, 4.2, 0); for (const s of [-1, 1]) T.box(rk, 0.3, 4.6, 0.5, darkW, s * 2.5, 2.3, 0.1);
    for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 4.4, 8), i % 2 ? wood : T.M('#a87a4a')); b.position.set(-2 + i * 0.8, 2.6, 0.35); b.rotation.z = 0.08; b.castShadow = true; rk.add(b); }
    B(-20.4, -14.6, -d / 2, -d / 2 + 1.4); }
  // ---- 4) le grand tambour taiko, à gauche de l'estrade
  { const tk = new THREE.Group(); tk.position.set(-20.5, 0, -30.5); tk.rotation.y = 0.5; g.add(tk);
    for (const s of [-1, 1]) { const l = T.box(tk, 0.25, 2.6, 0.25, darkW, s * 1.2, 1.3, 0); l.rotation.z = s * 0.25; }
    T.box(tk, 2.8, 0.25, 0.4, darkW, 0, 0.4, 0);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 1.6, 24, 1, true).rotateX(Math.PI / 2), T.M('#7a2a18', { side: THREE.DoubleSide })); body.position.y = 2.5; body.castShadow = true; tk.add(body);
    const bulge = new THREE.Mesh(new THREE.SphereGeometry(1.32, 24, 12), T.M('#7a2a18')); bulge.scale.set(1, 1, 0.62); bulge.position.y = 2.5; tk.add(bulge);
    const headT = canvasTex(256, 256, (c, W, H) => { c.fillStyle = '#efe0bd'; c.beginPath(); c.arc(W / 2, H / 2, W / 2, 0, TAU); c.fill(); c.fillStyle = '#c0281c'; for (let k = 0; k < 3; k++) { const a = k * TAU / 3; c.beginPath(); c.arc(W / 2 + Math.cos(a) * 34, H / 2 + Math.sin(a) * 34, 30, 0, TAU); c.fill(); } c.strokeStyle = '#2a1a10'; c.lineWidth = 10; c.beginPath(); c.arc(W / 2, H / 2, W / 2 - 6, 0, TAU); c.stroke(); });
    for (const s of [-1, 1]) { const hd = new THREE.Mesh(new THREE.CircleGeometry(1.18, 32), new THREE.MeshStandardMaterial({ map: headT, roughness: 0.8 })); hd.position.set(0, 2.5, s * 0.82); if (s < 0) hd.rotation.y = Math.PI; tk.add(hd); const rim = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 6, 32), gold); rim.position.set(0, 2.5, s * 0.8); tk.add(rim); }
    room.colliders.push({ x: room.x - 20.5, z: room.z - 30.5, r: 1.7 }); }
  // ---- 5) lanternes de pierre (tōrō) à l'entrée
  const glowM = new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffa040', emissiveIntensity: 1.4 }); glowM.userData = {};
  for (const s of [-1, 1]) {
    const x = s * 9.6, z = 35.2, tl = new THREE.Group(); tl.position.set(x, 0, z); g.add(tl);
    T.box(tl, 1.3, 0.3, 1.3, stoneM, 0, 0.15, 0); const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 1.6, 10), stoneM); col.position.y = 1.1; tl.add(col);
    T.box(tl, 1.1, 0.25, 1.1, stoneM, 0, 1.95, 0); const lamp = T.box(tl, 0.8, 0.75, 0.8, glowM, 0, 2.45, 0); lamp.castShadow = false; lamp.userData.noToon = true;
    for (const c of [-1, 1]) T.box(tl, 0.12, 0.8, 0.85, stoneM, c * 0.42, 2.45, 0);
    const roof = new THREE.Mesh(new THREE.ConeGeometry(1.05, 0.7, 4), stoneM); roof.rotation.y = Math.PI / 4; roof.position.y = 3.15; roof.castShadow = true; tl.add(roof);
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), stoneM); top.position.y = 3.6; tl.add(top);
    room.colliders.push({ x: room.x + x, z: room.z + z, r: 0.8 });
  }
  // ---- 6) gradins habillés : coussins rouges, garde-corps, et grandes bannières (nobori) derrière le public
  const cushM = T.M('#b8322a', { roughness: 0.9 });
  for (const s of [-1, 1]) {
    for (let z = -13.6; z < 10.5; z += 2.1) T.box(g, 1.3, 0.16, 1.2, cushM, s * 19.7, 2.88, z);
    T.box(g, 0.14, 0.14, 26, red, s * 12.95, 1.25, -2); for (let z = -14.8; z <= 10.8; z += 3.2) T.box(g, 0.16, 1.2, 0.16, darkW, s * 12.95, 0.6, z);
    B(s < 0 ? -13.1 : 12.8, s < 0 ? -12.8 : 13.1, -15, 11);
    for (const z of [-12, -2, 8]) {
      T.box(g, 0.14, 8.5, 0.14, darkW, s * 23.6, 4.25, z - 0.9); T.box(g, 0.1, 0.1, 2.0, darkW, s * 23.6, 8.3, z);
      const nb = canvasTex(128, 512, (c, W, H) => { c.fillStyle = s < 0 ? '#c0281c' : '#1d3f7a'; c.fillRect(0, 0, W, H); c.fillStyle = '#ffd84a'; c.beginPath(); c.moveTo(74, 60); c.lineTo(38, 190); c.lineTo(66, 190); c.lineTo(48, 300); c.lineTo(94, 160); c.lineTo(66, 160); c.closePath(); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 34px Fredoka, sans-serif'; c.textAlign = 'center'; c.save(); c.translate(W / 2, 400); c.fillText('OSU !', 0, 0); c.restore(); c.strokeStyle = '#fff'; c.lineWidth = 8; c.strokeRect(6, 6, W - 12, H - 12); });
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 6.4), new THREE.MeshStandardMaterial({ map: nb, side: THREE.DoubleSide, roughness: 0.8 })); fl.position.set(s * 23.55, 5.1, z); fl.rotation.y = Math.PI / 2; g.add(fl);
      room.fx.push(t => { fl.rotation.z = Math.sin(t * 1.1 + z) * 0.02; });
    }
  }
  // ---- 7) un cadre de bois sombre autour des tatamis
  for (const s of [-1, 1]) { T.box(g, 0.45, 0.16, 44.9, darkW, s * 11.2, 0.08, -4); T.box(g, 22.9, 0.16, 0.45, darkW, 0, 0.08, -4 + s * 22.2); }
}

/** ajoute les pièces de la ligne Express aux définitions d'interieurs.js */
export function addExpressRooms(DEFS, tools) {
  T = tools;
  // sols : béton taché d'huile, caillebotis métallique
  T.floorTex.beton = (a = '#7a766e') => canvasTex(512, 512, (g, W, H) => {
    g.fillStyle = a; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(0,0,0,.07)' : 'rgba(255,255,255,.05)'; g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 2 + Math.random() * 3); }
    g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 3; for (let x = 0; x <= W; x += 256) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.beginPath(); g.moveTo(0, x); g.lineTo(W, x); g.stroke(); }
    for (let k = 0; k < 6; k++) { const x = Math.random() * W, y = Math.random() * H, gr = g.createRadialGradient(x, y, 2, x, y, 30 + Math.random() * 40); gr.addColorStop(0, 'rgba(20,15,10,.35)'); gr.addColorStop(1, 'rgba(20,15,10,0)'); g.fillStyle = gr; g.fillRect(x - 80, y - 80, 160, 160); }
    g.strokeStyle = 'rgba(30,25,20,.4)'; g.lineWidth = 1.5; for (let k = 0; k < 5; k++) { let x = Math.random() * W, y = Math.random() * H; g.beginPath(); g.moveTo(x, y); for (let q = 0; q < 6; q++) { x += (Math.random() - 0.5) * 50; y += (Math.random() - 0.5) * 50; g.lineTo(x, y); } g.stroke(); }
  });
  T.floorTex.grille = () => canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#2f343b'; g.fillRect(0, 0, W, H); g.fillStyle = '#5c636d'; for (let y = 0; y < H; y += 16) for (let x = (y / 16) % 2 * 8; x < W; x += 16) g.fillRect(x, y, 10, 4); g.strokeStyle = 'rgba(0,0,0,.5)'; g.lineWidth = 4; g.strokeRect(0, 0, W, H); });
  const wh = { wall: '#6f6a62', low: '#3d3a36', wallH: 16, windows: 0, music: 'entrepot', ceil: '#24221f' };
  DEFS.entrepot0 = { name: 'Entrepôt n° 7 · Rez-de-chaussée', w: 56, d: 44, floor: ['beton'], door: 8, ...wh, extra: rdc, ox: 6460 };
  DEFS.entrepot1 = { name: 'Entrepôt n° 7 · 1er étage', w: 56, d: 44, floor: ['grille'], door: 8, ...wh, extra: etage1, ox: 6600 };
  DEFS.entrepot2 = { name: 'Entrepôt n° 7 · 2e étage', w: 56, d: 44, floor: ['beton', '#6a6672'], door: 8, ...wh, wall: '#5a5462', extra: etage2, ox: 6740 };
  DEFS.arene5 = { name: 'Arène de Lacsérène', w: 52, d: 76, floor: ['bois'], wall: '#e9dfc8', low: '#5a2a14', wallH: 14, windows: 0, door: 8, music: 'dojo', extra: dojo, ox: 6900 };
  DEFS.centre5 = { ...DEFS.centre, name: 'Centre Pokémon de Lacsérène', ox: 7060 };
  DEFS.boutique5 = { ...DEFS.boutique, name: 'Boutique de Lacsérène', ox: 7200 };
  if (DEFS.centre3 && DEFS.centre3.art) DEFS.centre5.art = DEFS.centre3.art;
  if (DEFS.boutique.art) DEFS.boutique5.art = DEFS.boutique.art;
  DEFS.arene5.art = { banners: ['pika', 'arceus', 'suicune', 'rayquaza'] };
}
