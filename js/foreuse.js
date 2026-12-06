/* =====================================================================
   LA FOREUSE DE TOJI — le véhicule, la descente sous terre et sa musique
   · makeForeuse() : le véhicule (chenilles, cabine vitrée, foret qui tourne)
   · drillRide()   : le voyage sous terre, filmé « en coupe » comme une maquette :
                     strates de roche, fossiles, géode, nappe, magma… et les
                     Pokémon Sol qui vivent là (Taupiqueur, Triopikeur, Onix…)
   · drillSong()   : une musique épique jouée en direct (Web Audio), dont
                     l'intensité monte avec la profondeur, et le bruit du foret
   ===================================================================== */
import { THREE, scene, TAU, canvasTex, glowTex, monTexture } from './core.js';
import { EXTRA_LANDS } from './world.js';
import { ROOMS } from './interieurs.js';
import { Sound } from './audio.js';

let A = null;
export function initForeuse(api) { A = api; }
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const wait = ms => new Promise(r => setTimeout(r, ms));
function rng(seed) { let a = seed >>> 0 || 1; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function bx(p, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); if (ry) b.rotation.y = ry; b.castShadow = b.receiveShadow = true; p.add(b); return b; }
function cyl(p, rt, rb, h, m, x, y, z, seg = 12) { const c = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); c.position.set(x, y, z); c.castShadow = c.receiveShadow = true; p.add(c); return c; }
function glow(p, x, y, z, col, s, op = 1) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.position.set(x, y, z); sp.scale.setScalar(s); sp.userData.noToon = true; p.add(sp); return sp; }

/* =====================================================================
   LE VÉHICULE
   ===================================================================== */
/* --- textures du véhicule (peintes une fois) --- */
let FT = null;
function foreTex() {
  if (FT) return FT;
  const hull = canvasTex(512, 256, (g, W, H) => {
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2a7ab0'); gr.addColorStop(1, '#174f78'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // tôles : joints, rivets, éraflures, coulures
    g.strokeStyle = 'rgba(5,20,35,.75)'; g.lineWidth = 3; for (let x = 0; x <= W; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y <= H; y += 85) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.08)'; for (let x = 0; x < W; x += 128) g.fillRect(x + 3, 0, 2, H);
    for (let x = 6; x < W; x += 128) for (let y = 8; y < H; y += 14) { g.fillStyle = 'rgba(8,24,40,.8)'; g.beginPath(); g.arc(x, y, 2.2, 0, TAU); g.fill(); g.fillStyle = 'rgba(180,220,255,.35)'; g.beginPath(); g.arc(x - 0.7, y - 0.7, 1, 0, TAU); g.fill(); }
    for (let i = 0; i < 70; i++) { g.strokeStyle = `rgba(220,235,245,${0.08 + Math.random() * 0.18})`; g.lineWidth = 1; g.beginPath(); const x = Math.random() * W, y = Math.random() * H; g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 30, y + (Math.random() - 0.5) * 8); g.stroke(); }
    for (let i = 0; i < 14; i++) { const x = Math.random() * W, y = Math.random() * H * 0.5, l = 20 + Math.random() * 70; const gg = g.createLinearGradient(0, y, 0, y + l); gg.addColorStop(0, 'rgba(40,30,20,.35)'); gg.addColorStop(1, 'rgba(40,30,20,0)'); g.fillStyle = gg; g.fillRect(x, y, 3 + Math.random() * 4, l); }
    const dirt = g.createLinearGradient(0, H * 0.7, 0, H); dirt.addColorStop(0, 'rgba(90,70,50,0)'); dirt.addColorStop(1, 'rgba(90,70,50,.55)'); g.fillStyle = dirt; g.fillRect(0, 0, W, H);
  });
  const steel = canvasTex(256, 256, (g, W, H) => {
    g.fillStyle = '#56606c'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 2600; i++) { const v = 70 + Math.random() * 50; g.fillStyle = `rgba(${v},${v + 6},${v + 14},.18)`; g.fillRect(Math.random() * W, Math.random() * H, 1 + Math.random() * 10, 1); }
    g.strokeStyle = 'rgba(0,0,0,.45)'; g.lineWidth = 2; for (let x = 0; x <= W; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); }
    for (let x = 5; x < W; x += 64) for (let y = 6; y < H; y += 20) { g.fillStyle = '#2a3038'; g.beginPath(); g.arc(x, y, 2, 0, TAU); g.fill(); }
  });
  const tread = canvasTex(64, 256, (g, W, H) => {
    g.fillStyle = '#15171b'; g.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 32) { g.fillStyle = '#2c3036'; g.fillRect(2, y + 2, W - 4, 22); g.fillStyle = '#3e434b'; g.fillRect(2, y + 2, W - 4, 4); g.fillStyle = '#0a0b0d'; g.fillRect(W / 2 - 3, y + 8, 6, 12); g.fillStyle = 'rgba(120,95,70,.35)'; g.fillRect(2, y + 20, W - 4, 4); }
  }); tread.wrapS = tread.wrapT = THREE.RepeatWrapping;
  const stripe = canvasTex(256, 32, (g, W, H) => { g.fillStyle = '#f2c11a'; g.fillRect(0, 0, W, H); g.fillStyle = '#16181c'; for (let x = -H; x < W + H; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 16, 0); g.lineTo(x + 16 - H, H); g.lineTo(x - H, H); g.fill(); } }); stripe.wrapS = THREE.RepeatWrapping;
  const name = canvasTex(512, 128, (g, W, H) => { g.clearRect(0, 0, W, H); g.font = 'bold 62px Orbitron, Bungee, sans-serif'; g.fillStyle = '#f4f8ff'; g.strokeStyle = '#0a2a44'; g.lineWidth = 8; g.textAlign = 'center'; g.strokeText('AQUA-FOREUSE', W / 2, 72); g.fillText('AQUA-FOREUSE', W / 2, 72); g.font = 'bold 26px sans-serif'; g.fillStyle = '#ffd23a'; g.fillText('ARÈNE EAU · T-01', W / 2, 112); });
  const drop = canvasTex(128, 128, (g) => { g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(64, 10); g.bezierCurveTo(110, 70, 100, 118, 64, 118); g.bezierCurveTo(28, 118, 18, 70, 64, 10); g.fill(); g.fillStyle = '#2a9bd6'; g.beginPath(); g.moveTo(64, 26); g.bezierCurveTo(98, 72, 92, 108, 64, 108); g.bezierCurveTo(36, 108, 30, 72, 64, 26); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.ellipse(50, 74, 8, 16, 0.4, 0, TAU); g.fill(); });
  return (FT = { hull, steel, tread, stripe, name, drop });
}
/** profil extrudé (coque, cabine) : pts = [[z, y]…] dans le plan latéral, largeur w centrée en x */
function profile(pts, w, mat, bev = 0.18) {
  const sh = new THREE.Shape(); pts.forEach(([z, y], i) => i ? sh.lineTo(-z, y) : sh.moveTo(-z, y)); sh.closePath();
  const geo = new THREE.ExtrudeGeometry(sh, { depth: w - bev * 2, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelSegments: 2, curveSegments: 4 });
  geo.translate(0, 0, -(w - bev * 2) / 2); geo.rotateY(Math.PI / 2);   // extrusion le long de x : le profil (−z, y) tourné d'un quart de tour redonne (z, y)
  geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, mat); m.castShadow = m.receiveShadow = true; return m;
}
export function makeForeuse() {
  const f = new THREE.Group(); f.rotation.order = 'YXZ';   // lacet puis tangage : la foreuse peut piquer du nez
  const T = foreTex();
  const hullT = T.hull.clone(); hullT.needsUpdate = true; hullT.wrapS = hullT.wrapT = THREE.RepeatWrapping; hullT.repeat.set(0.16, 0.32);
  const blue = new THREE.MeshStandardMaterial({ map: hullT, metalness: 0.45, roughness: 0.42 });
  const stT = T.steel.clone(); stT.needsUpdate = true; stT.wrapS = stT.wrapT = THREE.RepeatWrapping; stT.repeat.set(0.5, 0.5);
  const steel = new THREE.MeshStandardMaterial({ map: stT, color: '#c8ced6', metalness: 0.7, roughness: 0.38 });
  const dark = M('#16191e', { metalness: 0.5, roughness: 0.6 }), yel = M('#f2c11a', { roughness: 0.45, metalness: 0.2 }), chrome = M('#dfe6ee', { metalness: 0.95, roughness: 0.15 });
  const stripeT = T.stripe.clone(); stripeT.needsUpdate = true; stripeT.wrapS = THREE.RepeatWrapping; stripeT.repeat.set(3, 1); const stripe = new THREE.MeshStandardMaterial({ map: stripeT, roughness: 0.5 });
  const glass = new THREE.MeshStandardMaterial({ color: '#8fd8ff', emissive: '#1a5a7a', emissiveIntensity: 0.55, roughness: 0.04, metalness: 0.4, transparent: true, opacity: 0.55, depthWrite: false });
  // ---------- chenilles : bande de roulement animée, galets, barbotin, garde-boue jaune
  const treads = [];
  for (const s of [-1, 1]) {
    const tt = T.tread.clone(); tt.needsUpdate = true; tt.wrapS = tt.wrapT = THREE.RepeatWrapping; tt.repeat.set(1, 4); treads.push(tt);
    const belt = new THREE.MeshStandardMaterial({ map: tt, roughness: 0.9, metalness: 0.3 });
    const path = new THREE.Shape(); const L = 4.3, R = 0.82; path.absarc(-L, 0.85, R, Math.PI / 2, Math.PI * 1.5, false); path.lineTo(L, 0.85 - R); path.absarc(L, 0.85, R, -Math.PI / 2, Math.PI / 2, false); path.closePath();
    const hole = new THREE.Path(); hole.absarc(-L, 0.85, R - 0.24, Math.PI / 2, Math.PI * 1.5, false); hole.lineTo(L, 0.85 - R + 0.24); hole.absarc(L, 0.85, R - 0.24, -Math.PI / 2, Math.PI / 2, false); hole.closePath(); path.holes.push(hole);
    const tg = new THREE.ExtrudeGeometry(path, { depth: 1.3, bevelEnabled: false, curveSegments: 10 }); tg.translate(0, 0, -0.65); tg.rotateY(Math.PI / 2);
    // UV en longueur : on projette le long de z pour que la texture « défile »
    { const pos = tg.attributes.position, uv = tg.attributes.uv; for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 0.65) / 1.3, (pos.getZ(i) + pos.getY(i) * 0.6) / 2.2); }
    const tm = new THREE.Mesh(tg, belt); tm.position.x = s * 2.45; tm.castShadow = tm.receiveShadow = true; f.add(tm);
    for (let k = 0; k < 6; k++) { const w = cyl(f, 0.5, 0.5, 1.0, steel, s * 2.45, 0.72, -3.4 + k * 1.36, 16); w.rotation.z = Math.PI / 2; const hub = cyl(f, 0.2, 0.2, 1.06, yel, s * 2.45, 0.72, -3.4 + k * 1.36, 10); hub.rotation.z = Math.PI / 2; }
    for (const zz of [-4.3, 4.3]) { const sp = cyl(f, 0.62, 0.62, 1.1, dark, s * 2.45, 0.85, zz, 12); sp.rotation.z = Math.PI / 2; }
    bx(f, 1.55, 0.18, 9.4, yel, s * 2.45, 1.86, 0); bx(f, 1.55, 0.6, 0.18, stripe, s * 2.45, 1.6, -4.75);
    for (let k = 0; k < 5; k++) bx(f, 0.1, 0.5, 0.1, dark, s * 3.2, 1.56, -3.6 + k * 1.8);
  }
  // ---------- coque blindée profilée (nez incliné vers le foret, arrière droit avec la rampe)
  const hull = profile([[-3.9, 1.5], [3.6, 1.5], [3.6, 3.7], [-1.2, 3.9], [-3.1, 3.5], [-3.9, 2.9]], 3.9, blue, 0.22); f.add(hull);
  bx(f, 4.3, 0.22, 7.9, steel, 0, 3.98, -0.1);                                    // pont supérieur
  for (const s of [-1, 1]) { bx(f, 0.12, 0.16, 7.2, chrome, s * 2.12, 4.25, -0.1); for (let k = 0; k < 5; k++) cyl(f, 0.04, 0.04, 0.5, chrome, s * 2.12, 4.1, -3.4 + k * 1.6, 6); }   // garde-corps
  for (const s of [-1, 1]) for (const zz of [-2.9, 2.9]) { const p = bx(f, 0.08, 1.4, 1.1, steel, s * 2.02, 2.65, zz); p.castShadow = false; }   // plaques de blindage (aux extrémités)
  for (const s of [-1, 1]) { const st = bx(f, 0.06, 0.34, 7.2, stripe, s * 2.04, 1.72, -0.1); st.castShadow = false; }
  // ---------- la cabine : pare-brise incliné, vitres latérales, gyrophare, projecteurs de toit
  const cab = profile([[0.0, 3.95], [3.2, 3.95], [3.2, 6.0], [0.9, 6.05], [-0.15, 4.6]], 3.3, blue, 0.15); f.add(cab);
  { const ws = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 1.35), glass); ws.position.set(0, 5.3, 0.33); ws.rotation.x = -0.92; ws.userData.noToon = true; ws.renderOrder = 3; f.add(ws);
    for (const s of [-1, 1]) { const sw = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.05), glass); sw.position.set(s * 1.69, 5.25, 1.75); sw.rotation.y = s * Math.PI / 2; sw.userData.noToon = true; sw.renderOrder = 3; f.add(sw); }
    bx(f, 3.5, 0.24, 3.4, yel, 0, 6.15, 1.6); bx(f, 3.0, 0.12, 0.3, steel, 0, 4.0, 0.2);
    // intérieur : sièges, tableau de bord lumineux (on l'aperçoit derrière les vitres)
    const inside = M('#1a2230', { roughness: 0.9 }); bx(f, 3.1, 1.9, 2.9, inside, 0, 4.95, 1.75); for (const s of [-1, 1]) bx(f, 0.8, 0.9, 0.7, M('#3a2a20'), s * 0.75, 4.55, 2.2);
    const dash = bx(f, 2.6, 0.35, 0.4, M('#0a1420', { emissive: '#3affb0', emissiveIntensity: 0.9 }), 0, 4.55, 0.9); dash.userData.noToon = true; }
  cyl(f, 0.07, 0.07, 1.5, steel, 1.25, 6.95, 2.7, 6); const bea = glow(f, 1.25, 7.75, 2.7, '#ffb030', 1.3); cyl(f, 0.18, 0.18, 0.3, M('#ffb030', { emissive: '#ff8a10', emissiveIntensity: 1.5 }), 1.25, 7.75, 2.7, 10);
  cyl(f, 0.03, 0.03, 2.4, chrome, -1.3, 7.4, 2.9, 5);                               // antenne radio
  for (const s of [-1, 1]) { const pj = cyl(f, 0.22, 0.28, 0.35, dark, s * 1.2, 6.45, 0.4, 10); pj.rotation.x = Math.PI / 2; const lens = cyl(f, 0.2, 0.2, 0.05, M('#ffffff', { emissive: '#fff4d0', emissiveIntensity: 2.2 }), s * 1.2, 6.45, 0.21, 10); lens.rotation.x = Math.PI / 2; lens.userData.noToon = true; }
  // ---------- inscriptions : nom et goutte d'eau de l'Arène de Toji
  for (const s of [-1, 1]) {
    const nm = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.9), new THREE.MeshBasicMaterial({ map: T.name, transparent: true, depthWrite: false })); nm.position.set(s * 2.08, 2.6, 0); nm.rotation.y = s * Math.PI / 2; nm.userData.noToon = true; f.add(nm);
    const d = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.2), new THREE.MeshBasicMaterial({ map: T.drop, transparent: true, depthWrite: false })); d.position.set(s * 1.7, 5.3, 3.24); d.rotation.y = 0; d.userData.noToon = true; if (s > 0) f.add(d);
  }
  // ---------- échappements fumants, réservoirs, caisse à outils, échelle
  const pipes = [];
  for (const s of [-1, 1]) { const ex = cyl(f, 0.2, 0.24, 2.4, chrome, s * 1.55, 5.0, 3.25, 10); cyl(f, 0.26, 0.26, 0.2, dark, s * 1.55, 6.25, 3.25, 10); pipes.push(V3(s * 1.55, 6.4, 3.25)); }
  for (const s of [-1, 1]) { const tk = cyl(f, 0.42, 0.42, 2.6, M('#d8302a', { metalness: 0.4, roughness: 0.4 }), s * 1.1, 4.45, -2.0, 14); tk.rotation.x = Math.PI / 2; for (const zz of [-2.9, -1.1]) { const bd = cyl(f, 0.45, 0.45, 0.1, steel, s * 1.1, 4.45, zz, 14); bd.rotation.x = Math.PI / 2; } }
  bx(f, 1.2, 0.5, 0.7, yel, -1.3, 4.35, -0.6);
  for (let k = 0; k < 6; k++) bx(f, 0.5, 0.06, 0.08, chrome, 2.25, 1.9 + k * 0.38, 3.0); for (const zz of [2.75, 3.25]) bx(f, 0.06, 2.3, 0.06, chrome, 2.5, 2.9, zz);
  // ---------- feux arrière, phares avant
  for (const s of [-1, 1]) { const rl = bx(f, 0.5, 0.25, 0.08, M('#ff2020', { emissive: '#ff1010', emissiveIntensity: 1.8 }), s * 1.5, 3.3, 3.66); rl.userData.noToon = true; }
  for (const s of [-1, 1]) { const hl = cyl(f, 0.3, 0.34, 0.3, chrome, s * 1.45, 3.05, -3.72, 14); hl.rotation.x = Math.PI / 2; const ln = cyl(f, 0.26, 0.26, 0.04, M('#ffffff', { emissive: '#fff2c0', emissiveIntensity: 2.4 }), s * 1.45, 3.05, -3.88, 14); ln.rotation.x = Math.PI / 2; ln.userData.noToon = true; glow(f, s * 1.45, 3.05, -4.0, '#fff2c0', 2.4, 0.8); }
  // ---------- la rampe arrière (charnière en bas) : elle s'abaisse pour monter à bord
  const hatch = new THREE.Group(); hatch.position.set(0, 1.55, 3.62); f.add(hatch);
  { const pl = bx(hatch, 2.6, 2.0, 0.16, steel, 0, 1.0, 0.0); for (let k = 0; k < 6; k++) bx(hatch, 2.3, 0.06, 0.08, dark, 0, 0.25 + k * 0.32, -0.1); const st = bx(hatch, 2.6, 0.22, 0.17, stripe, 0, 1.9, 0.0); st.castShadow = false;
    const door = bx(f, 2.4, 1.9, 0.1, M('#0c1018'), 0, 2.55, 3.52); door.castShadow = false; }
  // ---------- le foret : boîtier, vérins, cône à double hélice, dents en carbure
  cyl(f, 1.75, 1.95, 0.9, steel, 0, 2.6, -4.15, 24).rotation.x = Math.PI / 2;
  for (const s of [-1, 1]) { const v = cyl(f, 0.12, 0.12, 2.2, chrome, s * 1.5, 3.4, -3.3, 8); v.rotation.x = Math.PI / 2 - 0.35; const v2 = cyl(f, 0.18, 0.18, 1.0, yel, s * 1.5, 3.62, -2.6, 8); v2.rotation.x = Math.PI / 2 - 0.35; }
  { const ring = new THREE.Mesh(new THREE.TorusGeometry(1.86, 0.12, 8, 28), stripe); ring.position.set(0, 2.6, -4.62); f.add(ring); }
  const drill = new THREE.Group(); drill.position.set(0, 2.6, -4.6); f.add(drill);
  {
    const coneM = M('#c9ced6', { metalness: 0.85, roughness: 0.22 });
    const lp = []; for (let i = 0; i <= 16; i++) { const k = i / 16; lp.push(new THREE.Vector2(Math.max(0.02, 1.72 * (1 - k) * (1 - k * 0.12)), k * 4.8)); }
    const cone = new THREE.Mesh(new THREE.LatheGeometry(lp, 28).rotateX(-Math.PI / 2), coneM); cone.castShadow = true; drill.add(cone);
    const flute = M('#7a828c', { metalness: 0.9, roughness: 0.3 });
    for (const ph of [0, Math.PI]) {
      const pts = []; for (let i = 0; i <= 60; i++) { const k = i / 60, r = 1.72 * (1 - k) * (1 - k * 0.12) + 0.08, a = ph + k * TAU * 2.6; pts.push(V3(Math.cos(a) * r, Math.sin(a) * r, -k * 4.7)); }
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 90, 0.13, 6), flute); tube.castShadow = true; drill.add(tube);
      for (let i = 2; i < 58; i += 6) { const p = pts[i], tooth = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.34, 5), M('#2a2d33', { metalness: 0.8 })); tooth.position.copy(p).multiplyScalar(1.06); tooth.lookAt(V3(p.x * 3, p.y * 3, p.z)); tooth.rotateX(Math.PI / 2); drill.add(tooth); }
    }
    const hot = new THREE.Mesh(new THREE.ConeGeometry(0.7, 1.6, 14).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: '#ff5a10', emissiveIntensity: 0, roughness: 0.4 })); hot.position.z = -3.95; drill.add(hot); f.userData.hot = hot.material;
  }
  // Owen, le chat de Toji, assis contre la vitre de la cabine (une image plate DANS la cabine : elle suit la foreuse quand elle pique du nez)
  const ow = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 1.15), new THREE.MeshBasicMaterial({ map: monTexture(431), transparent: true, alphaTest: 0.08, side: THREE.DoubleSide })); ow.position.set(-1.45, 5.05, 1.75); ow.rotation.y = -Math.PI / 2; ow.visible = false; ow.userData.noToon = true; ow.renderOrder = 2; f.add(ow);
  // fumée des échappements
  const smoke = []; for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#6a6a70', transparent: true, opacity: 0, depthWrite: false })); s.userData.noToon = true; s.userData.t = i / 10; s.userData.p = pipes[i % 2]; f.add(s); smoke.push(s); }
  f.userData = { ...f.userData, drill, spin: 1.2, owen: ow, bea, heat: 0, hatch, treads, smoke, track: 0, engine: 1 };
  f.userData.setHatch = k => { hatch.rotation.x = k * 1.32; };
  f.userData.tick = (dt, t) => {
    const u = f.userData; u.drill.rotation.z += dt * u.spin; u.bea.material.opacity = Math.sin(t * 6) > 0 ? 1 : 0.15; if (u.hot) u.hot.emissiveIntensity = u.heat * 2.4;
    if (u.track) for (const tt of u.treads) tt.offset.y -= dt * u.track * 0.25;
    for (const s of u.smoke) { const d = s.userData; d.t = (d.t + dt * (0.45 + u.engine * 0.5)) % 1; s.position.set(d.p.x + Math.sin(d.t * 7 + d.p.x) * 0.2, d.p.y + d.t * 2.6, d.p.z + d.t * 0.9); s.scale.setScalar(0.4 + d.t * 1.8); s.material.opacity = u.engine * Math.sin(d.t * Math.PI) * 0.35; }
  };
  return f;
}

/* =====================================================================
   LA MUSIQUE DE LA DESCENTE (épique, jouée en direct) + le bruit du foret
   ré mineur, 128 bpm : timbales, ostinato de cordes graves, cuivres,
   chœur, et un thème héroïque qui arrive quand ça s'emballe.
   ===================================================================== */
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
const PROG = [   // accords (voix), basse
  [[62, 65, 69], 38], [[62, 65, 70], 34], [[60, 65, 69], 41], [[60, 64, 67], 36],
  [[62, 65, 69], 38], [[62, 65, 70], 34], [[62, 67, 70], 43], [[61, 64, 69], 45],
];
const THEME = [   // [début en temps, durée en temps, note]
  [[0, 1.5, 69], [1.5, 0.5, 74], [2, 1, 77], [3, 1, 76]], [[0, 2, 74], [2, 1, 72], [3, 1, 70]],
  [[0, 1.5, 69], [1.5, 0.5, 72], [2, 2, 77]], [[0, 1, 76], [1, 1, 79], [2, 1, 76], [3, 1, 72]],
  [[0, 2, 81], [2, 1, 77], [3, 1, 74]], [[0, 1.5, 77], [1.5, 0.5, 76], [2, 2, 74]],
  [[0, 1, 70], [1, 1, 74], [2, 2, 79]], [[0, 1.5, 81], [1.5, 0.5, 79], [2, 1, 76], [3, 1, 73]],
];
export function drillSong() {
  const ctx = Sound.ctx; if (!ctx || !Sound.master) return null;
  const lvl = Math.min(1.6, (Sound.musicVol ?? 0.42) / 0.42);
  const out = ctx.createGain(); out.gain.value = 0.0001; out.connect(Sound.master); out.gain.setTargetAtTime(0.85 * lvl, ctx.currentTime, 0.4);
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.25; comp.connect(out);
  const conv = ctx.createConvolver(); conv.buffer = Sound.evoIR ? Sound.evoIR() : null; const wet = ctx.createGain(); wet.gain.value = 0.32; conv.connect(wet); wet.connect(comp);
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
  const crash = (t, vol) => { if (!Sound.white) return; const n = noiseSrc(t, 2.2), hp = ctx.createBiquadFilter(), g = ctx.createGain(); hp.type = 'highpass'; hp.frequency.value = 4200; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1); n.connect(hp); hp.connect(g); send(g, 0.7); };
  const ost = (f, t, dur, vol) => { const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = 2; env(g, t, 0.006, vol, dur * 0.85, 0.04); o.connect(lp); lp.connect(g); g.connect(dry); o.start(t); o.stop(t + dur + 0.1); };
  const brass = (fs, t, dur, vol) => {
    for (const f of fs) for (const det of [-7, 6]) {
      const o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det; lp.type = 'lowpass'; lp.Q.value = 1.2;
      lp.frequency.setValueAtTime(380, t); lp.frequency.exponentialRampToValueAtTime(2300, t + 0.07); lp.frequency.exponentialRampToValueAtTime(950, t + dur);
      env(g, t, 0.05, vol, dur, 0.18); o.connect(lp); lp.connect(g); send(g, 0.5); o.start(t); o.stop(t + dur + 0.3);
    }
  };
  const choir = (fs, t, dur, vol) => {
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1500; send(lp, 1.2);
    for (const f of fs) for (const det of [-9, 0, 8]) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = det ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = det; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.45); g.gain.setValueAtTime(vol, t + dur - 0.2); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.5); o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.6); }
  };
  const lead = (f, t, dur, vol) => {
    const o = ctx.createOscillator(), o2 = ctx.createOscillator(), lfo = ctx.createOscillator(), lg = ctx.createGain(), lp = ctx.createBiquadFilter(), g = ctx.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; o.frequency.value = f; o2.frequency.value = f * 1.002; lfo.frequency.value = 5.4; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency); lg.connect(o2.frequency);
    lp.type = 'lowpass'; lp.frequency.value = 2600; env(g, t, 0.04, vol, dur, 0.12); o.connect(lp); o2.connect(lp); lp.connect(g); send(g, 0.9);
    for (const x of [o, o2, lfo]) { x.start(t); x.stop(t + dur + 0.3); }
  };
  // le foret : bruit filtré + grondement grave + sifflement du moteur, réglés par la vitesse
  const drone = ctx.createGain(); drone.gain.value = 0.0001; drone.connect(Sound.sfxBus || Sound.master);
  let dn = null;
  if (Sound.white) {
    const s = ctx.createBufferSource(); s.buffer = Sound.white; s.loop = true; const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 160; bp.Q.value = 1.1; const g1 = ctx.createGain(); g1.gain.value = 0.55; s.connect(bp); bp.connect(g1); g1.connect(drone);
    const sub = ctx.createOscillator(); sub.type = 'sine'; sub.frequency.value = 44; const g2 = ctx.createGain(); g2.gain.value = 0.5; sub.connect(g2); g2.connect(drone);
    const mot = ctx.createOscillator(); mot.type = 'sawtooth'; mot.frequency.value = 88; const mlp = ctx.createBiquadFilter(); mlp.type = 'lowpass'; mlp.frequency.value = 300; const g3 = ctx.createGain(); g3.gain.value = 0.12; mot.connect(mlp); mlp.connect(g3); g3.connect(drone);
    const wh = ctx.createOscillator(); wh.type = 'sine'; wh.frequency.value = 1150; const g4 = ctx.createGain(); g4.gain.value = 0.012; wh.connect(g4); g4.connect(drone);
    s.start(); sub.start(); mot.start(); wh.start(); dn = { s, sub, mot, wh, bp };
  }
  const beat = 60 / 128, bar = beat * 4, s16 = beat / 4;
  let next = ctx.currentTime + 0.25, b = 0, alive = true, inten = 0.3, fill = false;
  const sched = () => {
    if (!alive) return;
    while (next < ctx.currentTime + 0.8) {
      const [ch, root] = PROG[b % 8], t = next, I = inten;
      choir(ch.map(n => hz(n - 12)), t, bar, 0.012 + I * 0.01);
      timp(hz(root), t, 0.32); if (I > 0.35) timp(hz(root), t + beat * 2, 0.24); if (I > 0.75) { timp(hz(root + 7), t + beat * 3.5, 0.16); timp(hz(root), t + beat * 3.75, 0.2); }
      if (I > 0.2) for (let i = 0; i < 16; i++) { const n = [0, 0, 12, 0, 0, 12, 0, 7][i % 8]; ost(hz(root + n), t + i * s16, s16, (0.05 + I * 0.03) * (i % 4 === 0 ? 1.25 : 1)); }
      else ost(hz(root), t, bar * 0.9, 0.06);
      if (I > 0.3) { brass(ch.map(hz), t, beat * 1.4, 0.016 + I * 0.012); if (I > 0.55) brass(ch.map(hz), t + beat * 2.5, beat * 0.9, 0.016 + I * 0.01); }
      if (I > 0.5) { snare(t + beat, 0.1 + I * 0.06); snare(t + beat * 3, 0.1 + I * 0.06); }
      if (I > 0.65) for (let i = 0; i < 8; i++) hat(t + i * beat / 2, 0.03);
      if (fill || (I > 0.6 && b % 8 === 7)) { for (let i = 0; i < 8; i++) snare(t + beat * 2 + i * s16, 0.04 + i * 0.015); fill = false; }
      if (I > 0.42) for (const [s, len, n] of THEME[b % 8]) lead(hz(n), t + s * beat, len * beat * 0.95, 0.03 + I * 0.012);
      if (b % 8 === 0 && I > 0.6) crash(t, 0.07);
      next += bar; b++;
    }
  };
  sched(); const iv = setInterval(sched, 100);
  return {
    setIntensity(x) { inten = clamp(x, 0, 1); },
    setDrill(v) { if (!dn) return; const t = ctx.currentTime; drone.gain.setTargetAtTime(v > 0 ? 0.05 + v * 0.12 : 0.0001, t, 0.3); dn.bp.frequency.setTargetAtTime(120 + v * 120, t, 0.3); dn.mot.frequency.setTargetAtTime(70 + v * 50, t, 0.3); dn.wh.frequency.setTargetAtTime(900 + v * 700, t, 0.3); },
    fill() { fill = true; },
    /** l'arrivée : roulement, accord de ré majeur, cymbale */
    finale() {
      if (!alive) return; const t = ctx.currentTime + 0.05;
      for (let i = 0; i < 12; i++) timp(hz(38), t + i * 0.06, 0.1 + i * 0.02);
      brass([62, 66, 69, 74].map(hz), t + 0.75, 2.6, 0.04); choir([50, 57, 62, 66].map(hz), t + 0.75, 3, 0.03); timp(hz(38), t + 0.75, 0.45); crash(t + 0.75, 0.16);
      next = t + 4.6; b = 0; inten = 0.15;
    },
    stop(fade = 1.6) {
      if (!alive) return; alive = false; clearInterval(iv); const t = ctx.currentTime;
      out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.setTargetAtTime(0.0001, t, fade / 3); drone.gain.setTargetAtTime(0.0001, t, 0.4);
      setTimeout(() => { try { if (dn) { dn.s.stop(); dn.sub.stop(); dn.mot.stop(); dn.wh.stop(); } out.disconnect(); drone.disconnect(); } catch { } }, fade * 1000 + 2500);
    },
  };
}

/* =====================================================================
   LE PUITS : une maquette « en coupe » qui défile
   La foreuse reste au centre ; la roche défile autour d'elle. Le décor est
   fait de 5 tranches de 60 m qui se recyclent : chaque tranche reçoit sa
   couche (terre, grès, fossiles, granite, géode, nappe, basalte, magma, QG).
   ===================================================================== */
const SH = { ox: 9960, oz: -3400, oy: 300, H: 60, W: 96, R: 3.9 };
const BAND = {
  terre:    { cols: ['#6b4a2e', '#5a3c24', '#7a5634', '#4e3420', '#634328'], wall: '#5a3c24', glow: 0.5, name: 'Terre et racines' },
  terre2:   { cols: ['#5e4128', '#6e4c2e', '#4a3220', '#7a5836'], wall: '#4e3420', glow: 0.5, name: 'Argile' },
  gres:     { cols: ['#c9935a', '#b8804a', '#d8a46a', '#a9703e', '#c08850'], wall: '#a9703e', glow: 0.45, name: 'Grès' },
  fossiles: { cols: ['#a88d6a', '#968060', '#bfa37c', '#8a7050'], wall: '#8a7050', glow: 0.45, name: 'Couche fossile' },
  granite:  { cols: ['#6e6a70', '#5e5a62', '#7c7880', '#4e4a52'], wall: '#5e5a62', glow: 0.45, name: 'Granite' },
  granite2: { cols: ['#646068', '#56525a', '#726e76', '#48444c'], wall: '#56525a', glow: 0.45, name: 'Granite profond' },
  geode:    { cols: ['#4a4058', '#3e3450', '#56486a', '#3a3048'], wall: '#3e3450', glow: 0.5, light: ['#b070ff', 160], name: 'Géode de cristal' },
  nappe:    { cols: ['#3e4e5a', '#344450', '#4a5a66', '#2e3e4a'], wall: '#344450', glow: 0.5, light: ['#4ab0ff', 120], name: 'Nappe souterraine' },
  basalte:  { cols: ['#2e2a2c', '#262224', '#3a3436', '#221e20'], wall: '#262224', glow: 0.55, light: ['#ff6a2a', 90], name: 'Basalte' },
  magma:    { cols: ['#3a1a10', '#2a120a', '#4a2010', '#30140c'], wall: '#3a1a10', glow: 0.85, light: ['#ff4a10', 320], name: 'Chambre magmatique' },
  flichte:  { cols: ['#2a2630', '#22202a', '#34303c', '#1e1c24'], wall: '#22202a', glow: 0.6, light: ['#ff2a3a', 160], name: 'Fondations du QG Flichte' },
};
export const DESCENT = ['terre', 'terre2', 'gres', 'fossiles', 'granite', 'granite2', 'geode', 'nappe', 'basalte', 'magma', 'flichte'];
let S = null;
let _rock = null;
function rockTexOf() { if (_rock) return _rock; _rock = canvasTex(256, 256, (g, W, H) => { g.fillStyle = '#7a7470'; g.fillRect(0, 0, W, H); for (let i = 0; i < 500; i++) { const v = 90 + Math.random() * 80; g.fillStyle = `rgba(${v},${v - 6},${v - 12},.5)`; const r = 3 + Math.random() * 14; g.beginPath(); g.ellipse(Math.random() * W, Math.random() * H, r, r * 0.6, Math.random() * 3, 0, TAU); g.fill(); } }); _rock.wrapS = _rock.wrapT = THREE.RepeatWrapping; return _rock; }
const PX = 768, PY = 480;
const cx = x => (x + SH.W / 2) / SH.W * PX, cy = y => (SH.H / 2 - y) / SH.H * PY, cs = u => u / SH.W * PX;

/* ---------- la peinture d'une tranche ---------- */
function strata(c, cols, R) {
  c.fillStyle = cols[0]; c.fillRect(0, 0, PX, PY);
  let y = 0, k = 0;
  while (y < PY) {
    const h = 14 + R() * 46, col = cols[k++ % cols.length], a = R() * 6, f = 0.004 + R() * 0.01;
    c.fillStyle = col; c.beginPath(); c.moveTo(0, y + Math.sin(a) * 6);
    for (let x = 0; x <= PX; x += 16) c.lineTo(x, y + Math.sin(a + x * f) * 6 + Math.sin(x * 0.05 + a) * 2);
    for (let x = PX; x >= 0; x -= 16) c.lineTo(x, y + h + Math.sin(a + 1 + x * f) * 6);
    c.closePath(); c.fill(); y += h;
  }
  for (let i = 0; i < 520; i++) {   // cailloux
    const x = R() * PX, yy = R() * PY, r = 1 + R() * R() * 7, l = R() < 0.5;
    c.fillStyle = l ? 'rgba(255,240,220,.14)' : 'rgba(0,0,0,.2)'; c.beginPath(); c.ellipse(x, yy, r, r * (0.5 + R() * 0.5), R() * 3, 0, TAU); c.fill();
  }
  c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 1.5;   // fissures
  for (let i = 0; i < 18; i++) { c.beginPath(); let x = R() * PX, yy = R() * PY; c.moveTo(x, yy); for (let k2 = 0; k2 < 6; k2++) { x += (R() - 0.5) * 40; yy += (R() - 0.3) * 30; c.lineTo(x, yy); } c.stroke(); }
}
function cavity(c, x, y, rx, ry, R, inner = '#120c08', rim = 'rgba(255,230,200,.22)') {
  const X = cx(x), Y = cy(y), RX = cs(rx), RY = cs(ry), n = 28, pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU, k = 0.85 + R() * 0.25; pts.push([X + Math.cos(a) * RX * k, Y + Math.sin(a) * RY * k]); }
  const path = () => { c.beginPath(); pts.forEach(([px, py], i) => i ? c.lineTo(px, py) : c.moveTo(px, py)); c.closePath(); };
  c.save(); path(); c.lineWidth = 7; c.strokeStyle = rim; c.stroke();
  const g = c.createRadialGradient(X, Y + RY * 0.3, 2, X, Y, Math.max(RX, RY)); g.addColorStop(0, inner); g.addColorStop(1, 'rgba(0,0,0,.92)'); c.fillStyle = g; c.fill(); c.restore();
}
function tunnel(c, y, h, R, inner = '#0e0a08') {
  const Y = cy(y), Hh = cs(h); c.fillStyle = inner; c.beginPath(); c.moveTo(0, Y - Hh / 2);
  for (let x = 0; x <= PX; x += 24) c.lineTo(x, Y - Hh / 2 + (R() - 0.5) * 10); for (let x = PX; x >= 0; x -= 24) c.lineTo(x, Y + Hh / 2 + (R() - 0.5) * 10);
  c.closePath(); c.fill(); c.strokeStyle = 'rgba(255,230,200,.18)'; c.lineWidth = 4; c.stroke();
}
function roots(c, R) { c.strokeStyle = 'rgba(40,24,12,.75)'; for (let i = 0; i < 12; i++) { c.lineWidth = 2 + R() * 5; c.beginPath(); let x = R() * PX, y = 0; c.moveTo(x, y); for (let k = 0; k < 9; k++) { x += (R() - 0.5) * 30; y += 12 + R() * 22; c.lineTo(x, y); } c.stroke(); } }
function ammonite(c, x, y, r) { const X = cx(x), Y = cy(y), Rr = cs(r); c.save(); c.strokeStyle = '#efe0c0'; c.fillStyle = 'rgba(239,224,192,.35)'; c.lineWidth = 3; c.beginPath(); for (let a = 0; a < TAU * 3; a += 0.1) { const rr = Rr * Math.exp(-0.18 * a) ; c.lineTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr); } c.fill(); c.stroke(); for (let a = 0; a < TAU * 2.2; a += 0.5) { const rr = Rr * Math.exp(-0.18 * a); c.beginPath(); c.moveTo(X + Math.cos(a) * rr, Y + Math.sin(a) * rr); c.lineTo(X + Math.cos(a) * rr * 0.72, Y + Math.sin(a) * rr * 0.72); c.stroke(); } c.restore(); }
function bone(c, x, y, len, a) { const X = cx(x), Y = cy(y), L = cs(len); c.save(); c.translate(X, Y); c.rotate(a); c.fillStyle = '#efe4cc'; c.fillRect(-L / 2, -4, L, 8); for (const s of [-1, 1]) for (const t of [-1, 1]) { c.beginPath(); c.arc(s * L / 2, t * 5, 6, 0, TAU); c.fill(); } c.restore(); }
function lava(c, R, yTop) {
  const Y = cy(yTop); const g = c.createLinearGradient(0, Y, 0, PY); g.addColorStop(0, '#ffdd55'); g.addColorStop(0.15, '#ff8a1a'); g.addColorStop(1, '#a01a04');
  c.fillStyle = g; c.beginPath(); c.moveTo(0, PY); for (let x = 0; x <= PX; x += 20) c.lineTo(x, Y + Math.sin(x * 0.02 + R() * 0.3) * 8); c.lineTo(PX, PY); c.closePath(); c.fill();
  c.fillStyle = 'rgba(60,10,0,.55)'; for (let i = 0; i < 40; i++) { c.beginPath(); c.ellipse(R() * PX, Y + 20 + R() * (PY - Y), 8 + R() * 30, 3 + R() * 6, 0, 0, TAU); c.fill(); }
}
function veins(c, R, col = '#ff7a1a', n = 10) { c.save(); c.shadowColor = col; c.shadowBlur = 14; c.strokeStyle = col; for (let i = 0; i < n; i++) { c.lineWidth = 1.5 + R() * 3; c.beginPath(); let x = R() * PX, y = R() * PY; c.moveTo(x, y); for (let k = 0; k < 8; k++) { x += (R() - 0.5) * 60; y += (R() - 0.5) * 40; c.lineTo(x, y); } c.stroke(); } c.restore(); }
function steel(c, R) {
  c.save();
  for (const y of [-12, 14]) { const Y = cy(y); c.fillStyle = '#5a616b'; c.fillRect(0, Y - 10, PX, 20); c.fillStyle = '#7a828c'; c.fillRect(0, Y - 10, PX, 4); c.fillStyle = '#2a2d33'; for (let x = 6; x < PX; x += 22) { c.beginPath(); c.arc(x, Y, 2.5, 0, TAU); c.fill(); } }
  for (const x of [-34, -20, 20, 34]) { const X = cx(x); c.fillStyle = '#4a525c'; c.fillRect(X - 9, 0, 18, PY); c.fillStyle = '#6a727c'; c.fillRect(X - 9, 0, 4, PY); }
  c.strokeStyle = '#8a2a2a'; c.lineWidth = 9; c.beginPath(); c.moveTo(0, cy(3)); c.bezierCurveTo(PX * 0.3, cy(-2), PX * 0.6, cy(8), PX, cy(2)); c.stroke();
  c.shadowColor = '#ff2a3a'; c.shadowBlur = 18; c.strokeStyle = '#ff4a5a'; c.lineWidth = 4; for (const y of [-20, 22]) { c.beginPath(); c.moveTo(0, cy(y)); c.lineTo(PX, cy(y)); c.stroke(); }
  c.shadowBlur = 0; c.fillStyle = '#b6ff3a'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('TEAM FLICHTE · SECTEUR -1', cx(-26), cy(-2)); c.fillText('⚠ ZONE INTERDITE ⚠', cx(26), cy(-2));
  c.restore();
}
/** évide la fente du puits (bords irréguliers) et l'ombre autour */
function bore(c, R) {
  const L = cx(-SH.R - 0.2), Rr = cx(SH.R + 0.2);
  const g1 = c.createLinearGradient(L - 50, 0, L, 0); g1.addColorStop(0, 'rgba(0,0,0,0)'); g1.addColorStop(1, 'rgba(0,0,0,.6)'); c.fillStyle = g1; c.fillRect(L - 50, 0, 50, PY);
  const g2 = c.createLinearGradient(Rr, 0, Rr + 50, 0); g2.addColorStop(0, 'rgba(0,0,0,.6)'); g2.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g2; c.fillRect(Rr, 0, 50, PY);
  c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(L, 0);
  for (let y = 0; y <= PY; y += 12) c.lineTo(L - R() * 6, y); for (let y = PY; y >= 0; y -= 12) c.lineTo(Rr + R() * 6, y);
  c.closePath(); c.fill(); c.restore();
}

/* ---------- ce qui vit dans chaque couche (sprites et objets animés) ---------- */
function mon(slot, dex, x, y, s, o = {}) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex), color: o.tint || '#e8dccb', transparent: true, alphaTest: 0.08, opacity: o.op ?? 1, depthWrite: o.op == null }));
  sp.center.set(0.5, o.cy ?? 0); sp.scale.set(o.flip ? -s : s, s, 1); sp.position.set(x, y, o.z ?? 0.6); sp.userData.noToon = true; slot.fg.add(sp); return sp;
}
/** un Pokémon qui sort la tête de son trou quand la foreuse passe (Taupiqueur & co.) */
function popper(slot, dex, x, y, s, ph = 0) {
  const sp = mon(slot, dex, x, y - s * 0.55, s); const y0 = sp.position.y;
  slot.upd.push((sy, t) => { const near = clamp(1 - Math.abs(sy + y) / 26, 0, 1), up = near * (0.6 + 0.4 * Math.max(0, Math.sin(t * 2.2 + ph))); sp.position.y = y0 + up * s * 0.55; sp.scale.y = s * (0.92 + Math.abs(Math.sin(t * 6 + ph)) * 0.08 * near); });
  return sp;
}
function crystals(slot, x, y, n, R, cols = ['#b070ff', '#60e0ff', '#ff70d0']) {
  for (let i = 0; i < n; i++) {
    const col = cols[i % cols.length], h = 1.2 + R() * 3.4, m = new THREE.Mesh(new THREE.ConeGeometry(0.35 + R() * 0.55, h, 6), new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: 1.1, roughness: 0.15, metalness: 0.2, transparent: true, opacity: 0.9 }));
    const up = R() < 0.6; m.position.set(x + (R() - 0.5) * 18, y + (up ? -1 : 1) * (8 + R() * 3), 0.6 + R() * 1.2); m.rotation.z = (R() - 0.5) * 0.9 + (up ? 0 : Math.PI); m.userData.noToon = true; slot.fg.add(m);
  }
  const gl = glow(slot.fg, x, y, 1.2, cols[0], 26, 0.35); slot.upd.push((sy, t) => { gl.material.opacity = 0.28 + Math.sin(t * 2) * 0.08; });
}
function decorate(slot, key, j) {
  const B = BAND[key] || BAND.granite, R = rng(j * 7919 + key.length * 131 + 7), c = slot.cv.getContext('2d');
  // on vide la tranche précédente
  for (const o of [...slot.fg.children]) { slot.fg.remove(o); if (o.material) o.material.dispose(); if (o.geometry) o.geometry.dispose(); }
  slot.upd.length = 0; slot.key = key; slot.j = j;
  strata(c, B.cols, R);
  const side = j % 2 ? 1 : -1;   // alterne à gauche / à droite de la foreuse
  switch (key) {
    case 'terre': roots(c, R); cavity(c, -17 * side, 6, 5, 3.6, R); cavity(c, 19 * side, -9, 5, 3.6, R); cavity(c, 33 * side, 12, 4, 3, R);
      popper(slot, 50, -17 * side, 4.4, 3.4, 0); popper(slot, 50, 19 * side, -10.6, 3.4, 1.7); popper(slot, 50, 33 * side, 10.6, 2.8, 3.1); break;
    case 'terre2': roots(c, R); cavity(c, -20 * side, -5, 8, 4.4, R); cavity(c, 18 * side, 9, 6, 4, R);
      popper(slot, 51, -20 * side, -7, 5.2, 0.4); popper(slot, 27, 18 * side, 7.4, 3.6, 2); break;
    case 'gres': { cavity(c, 20 * side, -8, 6, 4.4, R); const X = cx(-18 * side), Y = cy(4); c.fillStyle = '#e8c088'; c.beginPath(); c.moveTo(X - cs(9), Y - cs(5)); c.lineTo(X + cs(9), Y - cs(5)); c.lineTo(X, Y + cs(6)); c.closePath(); c.fill(); c.fillStyle = 'rgba(0,0,0,.25)'; c.beginPath(); c.moveTo(X - cs(3), Y + cs(2)); c.lineTo(X + cs(3), Y + cs(2)); c.lineTo(X, Y + cs(6)); c.fill();
      popper(slot, 328, -18 * side, -0.4, 3.4, 1); popper(slot, 449, 20 * side, -10.2, 4, 0.2);
      for (let i = 0; i < 18; i++) { const g = glow(slot.fg, -18 * side + (R() - 0.5) * 12, 6, 0.8, '#ffd9a0', 0.6, 0.6); const ph = R() * 5; slot.upd.push((sy, t) => { const q = (t * 0.4 + ph) % 1; g.position.y = 7 - q * 9; g.position.x = -18 * side + Math.sin(ph * 9) * 6 * (1 - q); }); } break; }
    case 'fossiles': ammonite(c, -24 * side, 10, 4.5); ammonite(c, 30 * side, -14, 3.2); ammonite(c, -36 * side, -12, 2.6); bone(c, 26 * side, 12, 7, 0.4); bone(c, -14 * side, -18, 6, -0.7); bone(c, 38 * side, 2, 5, 1.2);
      cavity(c, 17 * side, 0, 5.4, 4.4, R); cavity(c, -19 * side, -4, 4.4, 3.4, R);
      popper(slot, 105, 17 * side, -2.4, 4.2, 0.8); popper(slot, 140, -19 * side, -5.6, 2.6, 2.4); break;
    case 'granite': { tunnel(c, 9, 11, R); const on = mon(slot, 95, 70, 4.5, 15, { cy: 0 }); slot.upd.push(sy => { const k = clamp((26 - sy) / 52, 0, 1); on.position.x = 70 - k * 140; on.position.y = 4.4 + Math.sin(k * 14) * 0.4; });
      cavity(c, -20 * side, -14, 5, 3.6, R); popper(slot, 74, -20 * side, -15.4, 2.8, 0.6); popper(slot, 74, -17 * side, -15.6, 2.2, 2.1); break; }
    case 'granite2': { tunnel(c, -7, 12, R); const st = mon(slot, 208, -80, -12.5, 18, { flip: true }); slot.upd.push(sy => { const k = clamp((26 - sy) / 52, 0, 1); st.position.x = -80 + k * 160; });
      cavity(c, 20 * side, 12, 5.4, 4, R); popper(slot, 76, 20 * side, 10.4, 3.8, 1.2); break; }
    case 'geode': { cavity(c, -22 * side, 0, 15, 13, R, '#2a1440', 'rgba(220,170,255,.35)'); for (let i = 0; i < 26; i++) { const X = cx(-22 * side + (R() - 0.5) * 24), Y = cy((R() - 0.5) * 20); c.fillStyle = ['#d6a8ff', '#a8f0ff', '#ffb8ec'][i % 3]; c.beginPath(); c.moveTo(X, Y - 10); c.lineTo(X + 5, Y); c.lineTo(X, Y + 10); c.lineTo(X - 5, Y); c.fill(); }
      crystals(slot, -22 * side, 0, 16, R);
      for (const [dx, dy, ph] of [[-4, 1, 0], [5, -3, 2]]) { const sp = mon(slot, 703, -22 * side + dx, dy, 3, { z: 1.6 }); slot.upd.push((sy, t) => { sp.position.y = dy + Math.sin(t * 1.6 + ph) * 0.8; }); }
      cavity(c, 20 * side, 10, 4.6, 3.4, R); popper(slot, 299, 20 * side, 8.8, 3, 1.4); break; }
    case 'nappe': { const Y = cy(-3); const g = c.createLinearGradient(0, Y, 0, PY); g.addColorStop(0, '#5ab8e8'); g.addColorStop(1, '#14405a'); c.fillStyle = g; c.fillRect(0, Y, PX, PY - Y); c.strokeStyle = 'rgba(220,250,255,.5)'; c.lineWidth = 2; for (let i = 0; i < 30; i++) { const x = R() * PX, y = Y + 8 + R() * (PY - Y - 10); c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + 10, y - 4, x + 22, y); c.stroke(); }
      const sw = mon(slot, 195, 0, -12, 4, { z: 0.9 }); slot.upd.push((sy, t) => { const k = clamp((26 - sy) / 52, 0, 1); sw.position.x = side * (-44 + k * 88); sw.position.y = -12 + Math.sin(t * 2) * 0.6; });
      const ba = mon(slot, 340, 22 * side, -18, 4.6, { z: 0.8 }); slot.upd.push((sy, t) => { ba.position.y = -18 + Math.sin(t * 1.3) * 1.2; });
      for (let i = 0; i < 14; i++) { const b = glow(slot.fg, (R() - 0.5) * 80, -20, 0.8, '#bfefff', 0.5, 0.6); const ph = R() * 4, x0 = b.position.x; slot.upd.push((sy, t) => { const q = (t * 0.35 + ph) % 1; b.position.set(x0 + Math.sin(t + ph) * 0.6, -26 + q * 22, 0.8); b.material.opacity = 0.7 * (1 - q); }); } break; }
    case 'basalte': veins(c, R, '#ff7a1a', 14); cavity(c, -18 * side, 4, 6.4, 5, R, '#3a1004', 'rgba(255,140,60,.4)'); cavity(c, 21 * side, -9, 5.4, 4, R);
      { const ca = popper(slot, 323, -18 * side, 1.6, 4.6, 0.3); ca.material.color.set('#ffd8b8'); } popper(slot, 111, 21 * side, -10.8, 3.8, 1.6);
      { const gl = glow(slot.fg, -18 * side, 4, 1, '#ff6a20', 16, 0.45); slot.upd.push((sy, t) => { gl.material.opacity = 0.35 + Math.sin(t * 3) * 0.12; }); } break;
    case 'magma': { veins(c, R, '#ffb02a', 18); lava(c, R, -6);
      // une ombre immense dans la lave… deux yeux rouges s'ouvrent quand la foreuse passe
      const gx = -26 * side, sh = mon(slot, 383, gx, -21, 30, { tint: '#000000', op: 0.88, flip: side > 0, z: 0.5 });
      const eyes = [glow(slot.fg, gx - side * 6.4, 0.6, 0.9, '#ff1a00', 2.4, 0), glow(slot.fg, gx - side * 3.6, 1.2, 0.9, '#ff1a00', 2.4, 0)];
      slot.upd.push((sy, t) => { const k = clamp(1 - Math.abs(sy) / 14, 0, 1), blink = Math.sin(t * 0.9) > -0.85 ? 1 : 0.1; eyes.forEach(e => { e.material.opacity = k * blink; e.scale.setScalar(2 + k * 1.6); }); sh.position.y = -21 + Math.sin(t * 0.5) * 0.5; if (k > 0.6) S.ride && (S.ride.evt.yeux = true); });
      for (let i = 0; i < 20; i++) { const b = glow(slot.fg, (R() - 0.5) * 90, -8, 0.8, '#ffb040', 0.7, 0.8); const ph = R() * 4, x0 = b.position.x; slot.upd.push((sy, t) => { const q = (t * 0.5 + ph) % 1; b.position.set(x0 + Math.sin(t * 2 + ph) * 1.2, -8 + q * 16, 0.8); b.material.opacity = 0.9 * (1 - q); }); }
      cavity(c, 22 * side, 14, 5, 3.6, R, '#3a1004', 'rgba(255,140,60,.4)'); popper(slot, 324, 22 * side, 12.4, 3.4, 0.5); break; }
    case 'flichte': steel(c, R); { const cam = mon(slot, 81, 12 * side, 6, 2.6, { z: 1 }); slot.upd.push((sy, t) => { cam.position.x = 12 * side + Math.sin(t * 1.4) * 2; }); } break;
  }
  bore(c, R);
  slot.tex.needsUpdate = true;
  slot.plane.material.emissiveIntensity = B.glow;
  slot.wall.material.color.set(B.wall);
  if (B.light) { slot.light.color.set(B.light[0]); slot.light.intensity = B.light[1]; } else slot.light.intensity = 0;
}

function buildShaft() {
  if (S) return S;
  const g = new THREE.Group(); g.position.set(SH.ox, SH.oy, SH.oz); g.visible = false; scene.add(g);
  const room = {
    id: 'qgPuits', name: 'Foreuse · sous la piste', interior: true, dark: true, noFrontExit: true, music: null, biome: 'interieur', x: SH.ox, z: SH.oz, y: SH.oy, w: 30, d: 30, limX: 15, limZ: 15, group: g,
    colliders: [], boxes: [], islets: [], shape: {}, spawns: [], noItems: true, patches: [], camPitch: 0.5, camDist: 12,
    heightFn: () => SH.oy, blocked: () => false, walk: () => true, walkable: () => true, toWorld: (lx, lz) => V3(SH.ox + lx, SH.oy, SH.oz + lz), links: [], entry: { x: SH.ox, z: SH.oz + 20 }, spawnYaw: 0,
  };
  EXTRA_LANDS.push(room); ROOMS.qgPuits = room;
  g.add(new THREE.HemisphereLight('#a89480', '#1a0c06', 1.0));
  const fo = makeForeuse(); g.add(fo);
  const tipL = new THREE.PointLight('#ffa040', 260, 50, 1.6); g.add(tipL);
  const fill = new THREE.PointLight('#cfe0ff', 140, 70, 1.4); fill.position.set(0, 4, 22); g.add(fill);
  // les tranches de roche
  const slots = [];
  const wallTex = rockTexOf();
  for (let i = 0; i < 5; i++) {
    const sg = new THREE.Group(); g.add(sg);
    const tex = canvasTex(PX, PY, () => {}); const cv = tex.image;
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(SH.W, SH.H), new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 1, alphaTest: 0.5 }));
    plane.userData.noToon = true; plane.receiveShadow = true; sg.add(plane);
    const wg = new THREE.CylinderGeometry(SH.R, SH.R, SH.H, 22, 6, true); { const p = wg.attributes.position, R = rng(31 + i); for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), y = p.getY(k), e = Math.abs(y) > SH.H / 2 - 0.01 ? 0 : (R() - 0.5) * 0.7, r = Math.hypot(x, z) || 1; p.setX(k, x * (1 + e / r)); p.setZ(k, z * (1 + e / r)); } wg.computeVertexNormals(); }
    const wt = wallTex.clone(); wt.needsUpdate = true; wt.repeat.set(3, 3);
    const wall = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: wt, color: '#5a3c24', roughness: 1, side: THREE.BackSide, emissive: '#1a120c', emissiveIntensity: 0.4 })); wall.userData.noToon = true; sg.add(wall);
    const light = new THREE.PointLight('#ffffff', 0, 60, 1.4); light.position.set(-18, 0, 10); sg.add(light);
    const fg = new THREE.Group(); sg.add(fg);
    slots.push({ g: sg, cv, tex, plane, wall, light, fg, upd: [], j: null, key: null });
  }
  // rochers au premier plan (parallaxe), poussière, étincelles, éclats
  const fgRocks = []; const rockM = M('#2a2220', { roughness: 1 });
  for (let i = 0; i < 12; i++) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(1.5 + Math.random() * 3, 0), rockM); const sd = i % 2 ? 1 : -1; r.position.set(sd * (9 + Math.random() * 16), (Math.random() - 0.5) * 100, 10 + Math.random() * 8); r.rotation.set(Math.random() * 3, Math.random() * 3, 0); g.add(r); fgRocks.push(r); }
  const motes = []; for (let i = 0; i < 46; i++) { const m = glow(g, (Math.random() - 0.5) * 40, (Math.random() - 0.5) * 70, 1 + Math.random() * 8, '#ffe2b0', 0.35, 0.55); motes.push(m); }
  const sparks = []; for (let i = 0; i < 80; i++) { const s = glow(g, 0, 0, 0, i % 3 ? '#ffb040' : '#fff2a0', 0.4, 0); s.visible = false; sparks.push({ s, v: V3(), life: 0 }); }
  const chips = []; const chipM = M('#6a5040', { roughness: 1 }); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.25 + Math.random() * 0.35), chipM); m.visible = false; g.add(m); chips.push({ m, v: V3(), life: 0 }); }
  // le Minotaupe qui fait la course avec la foreuse
  const racer = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(530), transparent: true, alphaTest: 0.08, color: '#e8dccb' })); racer.scale.set(4.6, 4.6, 1); racer.visible = false; racer.userData.noToon = true; g.add(racer);
  S = { g, room, fo, tipL, slots, fgRocks, motes, sparks, chips, racer, ride: null };
  return S;
}
export const _shaftDbg = () => S;
export function shaftRoom() { return buildShaft().room; }

/* ---------- le voyage ---------- */
function hud(on) {
  let el = document.getElementById('foreHud');
  if (!on) { if (el) el.remove(); return null; }
  if (!el) {
    el = document.createElement('div'); el.id = 'foreHud';
    el.style.cssText = 'position:fixed;top:18px;right:22px;z-index:65;pointer-events:none;font:800 15px "Barlow Condensed",sans-serif;letter-spacing:2px;color:#ffe2a0;text-align:right;text-shadow:0 2px 6px #000;background:linear-gradient(90deg,transparent,rgba(20,12,6,.72));padding:8px 14px 8px 40px;border-right:4px solid #ffb030';
    el.innerHTML = '<div>⛏️ FOREUSE DE TOJI</div><div class="d" style="font-size:34px;color:#fff;line-height:1.05">−0 m</div><div class="c" style="opacity:.85">—</div><div class="v" style="opacity:.6;font-size:12px"></div>';
    document.body.appendChild(el);
  }
  return el;
}
/**
 * Le voyage sous terre. opts : { dir: 'down'|'up', bands, speed, script: async R => {}, inten, maxDepth }
 * Le script peut appeler R.until(m) (attendre une profondeur), R.shot(nom, sec), R.racer(), R.cap.
 * La scène doit déjà être dans le noir (fondu) quand on l'appelle ; elle se termine dans le noir.
 */
export async function drillRide(opts = {}) {
  const S = buildShaft(), p = A.P(), ADV = A.ADV, X = A.X(), H = SH.H;
  const dir = opts.dir === 'up' ? -1 : 1, bands = opts.bands || DESCENT, L = (bands.length - 0.5) * H, scale = (opts.maxDepth || 412) / L;
  const tr = p.trainer, trVis = tr ? tr.group.visible : true;
  const R = { s: 0, v: 0, t: 0, cap: opts.script ? 40 : Infinity, base: opts.speed || 22, evt: {}, shot: null, shotT: 0, force: null, rac: null, inten: opts.inten ?? 0.3, done: false };
  S.ride = R;
  A.setRoom(p, S.room); S.g.visible = true;
  if (tr) tr.group.visible = false; p.tpos.set(SH.ox, SH.oy, SH.oz + 30); p.tvy = 0;
  // la foreuse : nez vers le bas (ou vers le haut), cabine face à la caméra
  const fo = S.fo, ctr = V3();
  const centre = () => { ctr.set(0, 3, 0).applyEuler(fo.rotation); fo.position.set(-ctr.x, 0, -ctr.z); };   // l'axe du corps reste au centre du puits
  if (dir > 0) fo.rotation.set(-Math.PI / 2, Math.PI + 0.7, 0); else fo.rotation.set(Math.PI / 2, 0.7, 0);   // de trois quarts : on voit la cabine (et Owen)
  centre(); fo.userData.owen.visible = !opts.noOwen; fo.userData.heat = 0;
  S.tipL.position.set(0, dir * -9.6, 0);
  for (const sl of S.slots) sl.j = null;
  const song = opts.song || drillSong(); if (song) { song.setIntensity(R.inten); song.setDrill(0.2); }
  const el = hud(true), prevZone = ADV.rideZone;
  ADV.rideZone = 'Foreuse de Toji'; ADV.music = '__foreuse';
  const eye = V3(), look = V3(), O = S.g.position;
  const SHOTS = opts.shots || [['top', 5], ['side', 7], ['low', 4], ['side', 6], ['cabin', 4.5], ['wide', 6]];
  let si = 0; R.shot = SHOTS[0][0]; R.shotT = 0;
  const camFor = (name, tt) => {
    const d = dir;
    switch (name) {
      case 'top': eye.set(0.8 * Math.sin(tt * 0.6), d * 15, -0.6 + 0.8 * Math.cos(tt * 0.6)); look.set(0, d * -8, 0); break;
      case 'low': eye.set(5 + Math.sin(tt * 0.3) * 2, d * -21, 10); look.set(0, d * -8, 0); break;
      case 'cabin': { const w = fo.userData.owen.getWorldPosition(V3()).sub(O), out = V3(w.x, 0, w.z).normalize(); eye.copy(w).addScaledVector(out, 6).add(V3(0, d * (0.8 + Math.sin(tt * 0.5) * 0.4), 0)); look.copy(w); break; }
      case 'wide': eye.set(16 * Math.sin(0.4 + tt * 0.05), 7, 46); look.set(-3, -3, 0); break;
      default: eye.set(6 + Math.sin(tt * 0.12) * 7, 3 + Math.sin(tt * 0.17) * 2.5, 33); look.set(0, -2, 0);
    }
  };
  ADV.cine = { snap: true, pos: V3(), look: V3() };
  let hudT = 0, crunchT = 0;
  const frame = dt => {
    dt = Math.min(dt, 0.05); R.t += dt;
    // vitesse : ralentit en approchant du « cap » (le script attend la fin d'un dialogue)
    const room = Math.min(R.cap, L) - R.s, want = room <= 0 ? 0 : R.base * clamp(room / 38, 0.1, 1);
    R.v += (want - R.v) * (1 - Math.exp(-dt * 1.4)); R.s = Math.min(L + 20, R.s + R.v * dt);
    const vk = clamp(R.v / R.base, 0, 1.2);
    // les tranches
    const jc = R.s / H;
    for (let j = Math.floor(jc - 1.6); j <= Math.ceil(jc + 1.6); j++) {
      const y = dir * (R.s - j * H); if (Math.abs(y) > 1.7 * H) continue;
      const sl = S.slots[((j % 5) + 5) % 5]; if (sl.j !== j) decorate(sl, bands[clamp(j, 0, bands.length - 1)], j);
      sl.g.position.y = y; for (const fn of sl.upd) fn(y, R.t, dt);
    }
    // premier plan, poussière
    for (const r of S.fgRocks) { r.position.y += dir * R.v * 1.35 * dt; if (r.position.y > 55) r.position.y -= 110; if (r.position.y < -55) r.position.y += 110; r.rotation.y += dt * 0.2; }
    for (const m of S.motes) { m.position.y += dir * R.v * 0.9 * dt + Math.sin(R.t + m.position.x) * 0.01; if (m.position.y > 35) m.position.y -= 70; if (m.position.y < -35) m.position.y += 70; }
    // le foret : il tourne, chauffe, crache des étincelles et des éclats de roche
    fo.rotation.y += dt * 0.22 * dir; centre();   // la foreuse tourne lentement sur elle-même en creusant
    fo.userData.spin = 6 + vk * 26; fo.userData.heat += ((vk > 0.6 ? 1 : vk) - fo.userData.heat) * dt; fo.userData.tick(dt, R.t);
    const tipY = dir * -9.4;
    for (const sp of S.sparks) {
      if (sp.life <= 0 && Math.random() < 0.35 * vk) { sp.life = 0.25 + Math.random() * 0.35; const a = Math.random() * TAU; sp.s.position.set(Math.cos(a) * 1.2, tipY, Math.sin(a) * 1.2); sp.v.set(Math.cos(a) * (6 + Math.random() * 8), -dir * (2 + Math.random() * 10), Math.sin(a) * (6 + Math.random() * 8)); sp.s.visible = true; }
      if (sp.life > 0) { sp.life -= dt; sp.v.y -= 20 * dt * dir; sp.s.position.addScaledVector(sp.v, dt); sp.s.material.opacity = Math.min(1, sp.life * 4); sp.s.scale.setScalar(0.25 + sp.life); if (sp.life <= 0) sp.s.visible = false; }
    }
    for (const ch of S.chips) {
      if (ch.life <= 0 && Math.random() < 0.12 * vk) { ch.life = 0.6 + Math.random() * 0.6; const a = Math.random() * TAU; ch.m.position.set(Math.cos(a) * 1.6, tipY, Math.sin(a) * 1.6); ch.v.set(Math.cos(a) * 5, dir * (6 + Math.random() * 12), Math.sin(a) * 3 + 2); ch.m.visible = true; }
      if (ch.life > 0) { ch.life -= dt; ch.m.position.addScaledVector(ch.v, dt); ch.m.rotation.x += dt * 9; ch.m.rotation.y += dt * 7; if (ch.life <= 0) ch.m.visible = false; }
    }
    S.tipL.intensity = 160 + vk * 200 + Math.random() * 60;
    // le Minotaupe qui double la foreuse
    if (R.rac) { R.rac.t += dt; const k = R.rac.t / 7; S.racer.visible = k < 1; S.racer.position.set(7.4 + Math.sin(R.rac.t * 3) * 0.3, dir * (34 - k * 80), 1.2); S.racer.material.rotation += dt * 18; if (Math.random() < 0.5) { const sp = S.sparks.find(q => q.life <= 0); if (sp) { sp.life = 0.3; sp.s.position.copy(S.racer.position); sp.v.set((Math.random() - 0.5) * 6, -dir * 6, 2); sp.s.visible = true; } } if (k >= 1) R.rac = null; }
    // caméra : plans successifs (ou un plan imposé par le script)
    R.shotT += dt;
    if (R.force) { R.force.t -= dt; if (R.force.t <= 0) R.force = null; }
    if (!R.force && R.shotT > SHOTS[si][1]) { si = (si + 1) % SHOTS.length; R.shot = SHOTS[si][0]; R.shotT = 0; }
    camFor(R.force ? R.force.name : R.shot, R.force ? R.force.tt += dt : R.shotT);
    const shk = 0.05 + vk * 0.09; eye.x += (Math.random() - 0.5) * shk; eye.y += (Math.random() - 0.5) * shk;
    ADV.cine.pos.copy(eye).add(O); ADV.cine.look.copy(look).add(O); ADV.cine.snap = true;
    // son : craquements de roche, intensité de la musique
    crunchT -= dt; if (crunchT <= 0 && vk > 0.3) { crunchT = 0.25 + Math.random() * 0.5; Sound.noise && Sound.noise(180 + Math.random() * 300, 0.9, 0.18, 0.04 * vk); }
    if (song) { song.setDrill(vk); song.setIntensity(R.inten); }
    hudT -= dt; if (hudT <= 0 && el) { hudT = 0.1; const dep = Math.round((dir > 0 ? R.s : L - R.s) * scale); el.querySelector('.d').textContent = `−${Math.max(0, dep)} m`; const b = BAND[bands[clamp(Math.round(R.s / H), 0, bands.length - 1)]]; el.querySelector('.c').textContent = b ? b.name : ''; el.querySelector('.v').textContent = `${Math.round(R.v * 3.6 * scale)} km/h`; }
  };
  ADV.ride = frame; frame(0);
  // outils pour le script
  R.until = m => new Promise(res => { const tgt = m / scale; if (R.cap < tgt + 30) R.cap = tgt + 30; const iv = setInterval(() => { if (R.s >= tgt || !S.ride) { clearInterval(iv); res(); } }, 50); });
  R.go = m => { R.cap = Math.max(R.cap, m / scale + 30); };
  R.view = (name, sec) => { R.force = { name, t: sec, tt: 0 }; };
  R.racer = () => { R.rac = { t: 0 }; };
  R.end = () => { R.cap = Infinity; };
  await wait(80); await A.fade(false);
  try {
    if (opts.script) { await opts.script(R); A.closeDialog(); }
    R.cap = Infinity;
    await new Promise(res => { const iv = setInterval(() => { if (R.s >= L) { clearInterval(iv); res(); } }, 50); });
    if (opts.onEnd) await opts.onEnd(R);
    await A.fade(true);
  } finally {
    ADV.ride = null; ADV.cine = null; ADV.rideZone = prevZone || null; ADV.music = null; S.ride = null;
    S.g.visible = false; S.racer.visible = false; fo.userData.owen.visible = false; hud(false);
    if (tr) tr.group.visible = trVis;
    if (!opts.keepSong && song) song.stop(); else if (song) song.setDrill(0);
  }
  return { song };
}
