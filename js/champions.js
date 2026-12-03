/* =====================================================================
   LES CHAMPIONS : mise en scène de leurs Arènes
   - drapeaux et affiches tout autour du terrain (restent visibles en combat)
   - Max (Roche) : son énorme rocher « juste au milieu de la piste »
   - Toji (Eau)  : Owen, son chat, qui saute de perchoir en perchoir à chaque « OWEN, DESCENDS !! »
   - K6 (Électrik) : table de bouteilles de citron, affiche et statue de Corvaillus
   ===================================================================== */
import { THREE, G, TAU, canvasTex, monTexture, shadowTex } from './core.js';
import { inkSprite } from './style.js';
import { flag, poster, PIN, CARTE } from './deco.js';
import { monStatue } from './vie.js';

const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
const keep = o => { o.traverse(m => { m.userData.keep = true; }); return o; };
function block(room, x, z, r) { room.boxes.push({ x0: room.x + x - r, x1: room.x + x + r, z0: room.z + z - r, z1: room.z + z + r }); }

/* drapeaux le long du terrain + affiches aux quatre coins, aux couleurs de l'Arène */
function dressField(room, pins, cartes, captions, style) {
  const g = room.group; let k = 0;
  for (const sx of [-1, 1]) for (const z of [-22, -14, -6, 2, 10, 16]) {
    const f = flag(g, sx * 12.3, 0, z, PIN(pins[k++ % pins.length]), { ry: sx < 0 ? Math.PI : 0, h: 9.5, w: 3.4 }); keep(f); block(room, sx * 12.3, z, 0.4);
  }
  [[-14.3, 14.6], [14.3, 14.6], [-13.4, -18.6], [13.4, -18.6]].forEach(([x, z], i) => {
    const p = poster(g, x, 0, z, Math.atan2(0 - x, -4 - z), CARTE(cartes[i % cartes.length]), captions[i % captions.length], style); keep(p); block(room, x, z, 1.7);
  });
}

/* ---------- Max : l'énorme rocher ---------- */
function maxRock(room) {
  const g = room.group, m = new THREE.Mesh(new THREE.DodecahedronGeometry(3.4, 1), M('#8a7d6b', { roughness: 0.95 }));
  m.scale.set(1.2, 0.9, 1.05); m.position.set(-7, 2.6, -18.5); m.rotation.set(0.3, 0.8, 0.1); m.castShadow = m.receiveShadow = true; g.add(m); keep(m);
  for (const [dx, dz, s] of [[2.6, 1.8, 0.9], [-2.4, 2.2, 0.7], [1.2, -2.5, 0.6]]) { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), M('#7d7266')); r.position.set(-7 + dx, s * 0.6, -18.5 + dz); r.rotation.y = dx; r.castShadow = true; g.add(r); keep(r); }
  block(room, -7, -18.5, 3.8);
}

/* ---------- Toji : Owen le chat et ses perchoirs ---------- */
export const OWEN = { perches: [], i: 0, t: 1, from: null, to: null, sp: null, sh: null, room: null };
function owenPerches(room) {
  const g = room.group, wood = M('#8a5a32'), cushion = M('#2a9bd6');
  for (const [x, z, h] of [[-10, -27, 6], [10.5, -27, 7.5], [0, -33.2, 4.2], [-15.5, -10, 5]]) {
    { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.45, h, 10), wood); post.position.set(x, h / 2, z); post.castShadow = true; g.add(post); keep(post); block(room, x, z, 0.6); }
    const top = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.35, 16), cushion); top.position.set(x, h + 0.15, z); g.add(top); keep(top);
    OWEN.perches.push(new THREE.Vector3(room.x + x, room.y + h + 0.35, room.z + z));
  }
  const sp = new THREE.Sprite(inkSprite(new THREE.SpriteMaterial({ map: monTexture(431, false), transparent: true, alphaTest: 0.08 })));
  sp.scale.set(1.7, 1.7, 1); sp.userData.noToon = true; sp.userData.keep = true; g.parent.add(sp);
  OWEN.sp = sp; OWEN.room = room; OWEN.from = OWEN.perches[0].clone(); OWEN.to = OWEN.perches[0].clone();
}
/** « OWEN, DESCENDS !! » : le chat saute sur un autre perchoir */
export function owenJump() {
  if (!OWEN.sp) return;
  OWEN.from.copy(OWEN.sp.position).setY(OWEN.sp.position.y - 0.85);
  let j = OWEN.i; while (j === OWEN.i) j = Math.floor(Math.random() * OWEN.perches.length);
  OWEN.i = j; OWEN.to.copy(OWEN.perches[j]); OWEN.t = 0;
}

/* ---------- K6 : citrons, Corvaillus ---------- */
function k6Decor(room) {
  const g = room.group;
  // table chargée de bouteilles jaunes « Pulco citron »
  const lbl = canvasTex(128, 128, (c, W, H) => { c.fillStyle = '#ffe14a'; c.fillRect(0, 0, W, H); c.fillStyle = '#2f8a2a'; c.fillRect(0, H * 0.32, W, H * 0.36); c.fillStyle = '#fff'; c.font = 'bold 30px sans-serif'; c.textAlign = 'center'; c.fillText('PULCO', W / 2, H * 0.52); c.font = 'bold 18px sans-serif'; c.fillText('citron', W / 2, H * 0.64); c.fillStyle = '#ffd000'; c.beginPath(); c.ellipse(W / 2, H * 0.17, 18, 12, 0, 0, TAU); c.fill(); });
  const bottleM = [M('#ffe14a', { roughness: 0.2, transparent: true, opacity: 0.92 }), M('#ffffff', { map: lbl, roughness: 0.4 }), M('#ffe14a', { roughness: 0.2 })];
  const t = new THREE.Group(); t.position.set(-9.5, 0, -29.5); g.add(t);
  const top = new THREE.Mesh(new THREE.BoxGeometry(5, 0.2, 2.2), M('#e8e8f0', { metalness: 0.3 })); top.position.y = 1.5; t.add(top);
  for (const [x, z] of [[-2.2, -0.9], [2.2, -0.9], [-2.2, 0.9], [2.2, 0.9]]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.5, 0.15), M('#3a3a48')); l.position.set(x, 0.75, z); t.add(l); }
  for (let i = 0; i < 12; i++) {
    const b = new THREE.Group(); b.position.set(-2 + (i % 6) * 0.8, 1.6, -0.45 + Math.floor(i / 6) * 0.9); t.add(b);
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.9, 12), [bottleM[1], bottleM[2], bottleM[2]]); body.position.y = 0.45; b.add(body);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.2, 0.35, 10), bottleM[0]); neck.position.y = 1.05; b.add(neck);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.12, 10), M('#2f8a2a')); cap.position.y = 1.28; b.add(cap);
  }
  const crate = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1, 1.2), M('#ffd000')); crate.position.set(4, 0.5, 0.6); t.add(crate);
  keep(t); block(room, -9.5, -29.5, 2.6);
  // grande affiche de Corvaillus au mur du fond, et sa statue
  const fr = new THREE.Mesh(new THREE.BoxGeometry(8.6, 8.6, 0.3), M('#1a1a22', { metalness: 0.6, roughness: 0.3 })); fr.position.set(-17, 7, -37.3); g.add(fr);
  const art = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 7.8), new THREE.MeshBasicMaterial({ map: monTexture(823, false), transparent: true })); art.position.set(-17, 7, -37.1); art.userData.noToon = true; g.add(art);
  const bg = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 7.8), M('#3a4a6a')); bg.position.set(-17, 7, -37.13); g.add(bg);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(7.8, 1.3), new THREE.MeshBasicMaterial({ map: canvasTex(512, 86, (c, W, H) => { c.fillStyle = '#ffd000'; c.fillRect(0, 0, W, H); c.fillStyle = '#1a1a22'; c.font = 'bold 46px sans-serif'; c.textAlign = 'center'; c.fillText('CORVAILLUS ♥ K6', W / 2, 60); }) })); tag.position.set(-17, 2.2, -37.08); g.add(tag);
  keep(fr); keep(art); keep(bg); keep(tag);
  const st = monStatue(g, 11, 0, -30, -0.4, 823, 4.6, 'bronze'); keep(st); block(room, 11, -30, 2.4);
}

export function buildChampions(ROOMS) {
  const r1 = ROOMS.arene, r2 = ROOMS.arene2, r3 = ROOMS.arene3;
  if (r1) { dressField(r1, [8, 1, 37, 4, 41, 42], ['tyranocif', 'carchacrok', 'kabutops', 'relicanth'], ['Max, roi du repos', 'Défense de pierre', 'Roche solide', 'Arène Roche'], 'arene'); maxRock(r1); }
  if (r2) { dressField(r2, [0, 3, 5, 6, 28, 43], ['lochlass', 'leviator', 'suicune', 'lagron'], ['Toji & Owen', 'Maîtrise des flots', 'Attention : chat', 'Arène Eau'], 'arene_eau'); owenPerches(r2); }
  if (r3) { dressField(r3, [10, 13, 39, 20, 2, 9], ['pika', 'jirashi', 'rayquaza', 'darkrai'], ['K6 : 10 000 volts', 'Haute tension !', 'Team Corvaillus', 'Arène Électrik'], 'arene_elec'); k6Decor(r3); }
}
export function updateChampions(dt, p) {
  if (!OWEN.sp) return;
  const vis = p.island === OWEN.room; OWEN.sp.visible = vis; if (!vis) return;
  if (OWEN.t < 1) {
    OWEN.t = Math.min(1, OWEN.t + dt / 0.75); const k = OWEN.t;
    OWEN.sp.position.lerpVectors(OWEN.from, OWEN.to, k); OWEN.sp.position.y += Math.sin(k * Math.PI) * 4 + 0.85;
    OWEN.sp.material.rotation = Math.sin(k * Math.PI) * 0.5 * Math.sign(OWEN.to.x - OWEN.from.x || 1);
  } else {
    OWEN.sp.position.copy(OWEN.to); OWEN.sp.position.y += 0.85 + Math.abs(Math.sin(G.time * 2.4)) * 0.08; OWEN.sp.material.rotation = Math.sin(G.time * 1.3) * 0.05;
  }
}
