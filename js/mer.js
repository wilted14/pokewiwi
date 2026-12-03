/* =====================================================================
   LA MER : relie la région de Lumibrise à l'archipel du jeu de bateau
   - « Courant guide » : on choisit une île, un sillage lumineux se dessine
     sur l'eau en contournant les terres ; dans ce courant, le bateau file
     beaucoup plus vite et se laisse porter.
   - Boussole à l'écran (cap, distance) et menu des destinations.
   - Pokémon de la mer qui sautent autour du bateau, Goélise dans le ciel.
   ===================================================================== */
import { THREE, scene, camera, G, TAU, clamp, waveH, monTexture } from './core.js';
import { terrainHeightAt, PORT } from './world.js';
import { ISLANDS } from './config.js';
import { keyOf } from './touches.js';

export const MER = { dest: null, path: [], mooring: null, onArrive: null };
const LIMIT = 2650, CELL = 30, N = Math.ceil(2 * LIMIT / CELL);

/* ---------- destinations ---------- */
export function destinations(mooring) {
  const list = [{ id: 'brume', name: 'Port-Brume', sub: 'Ton port d\'attache · Arène de Toji', x: mooring.x, z: mooring.z, R: 0, kind: 'brume', color: '#2a75bb' }];
  list.push({ id: PORT.id, name: PORT.name, sub: 'Le grand port de l\'archipel', x: PORT.x, z: PORT.z + 40, R: PORT.R, kind: 'port', color: PORT.mapColor || '#c8955a' });
  for (const i of ISLANDS) list.push({ id: i.id, name: i.name, sub: `${i.region} · Pokémon niv. ${i.levels[0]}–${i.levels[1]}`, x: i.x, z: i.z, R: i.R, kind: 'ile', isl: i, color: i.mapColor || '#7cc47c' });
  return list;
}

/* ---------- grille de navigation (où peut passer un bateau) ---------- */
let GRID = null;
const cellX = i => -LIMIT + (i + 0.5) * CELL;
function buildGrid() {
  GRID = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = cellX(i), z = cellX(j);
    let b = Math.hypot(x, z) > LIMIT - 20;
    if (!b) for (const [ox, oz] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) if (terrainHeightAt(x + ox, z + oz) > -4) { b = true; break; }
    GRID[j * N + i] = b ? 1 : 0;
  }
}
const toCell = v => clamp(Math.floor((v + LIMIT) / CELL), 0, N - 1);
function nearestFree(i, j) {
  if (!GRID[j * N + i]) return [i, j];
  for (let r = 1; r < 20; r++) for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
    if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue; const a = i + di, b = j + dj;
    if (a >= 0 && b >= 0 && a < N && b < N && !GRID[b * N + a]) return [a, b];
  }
  return [i, j];
}
/** plus court chemin sur la grille (A*), puis lissé en lignes droites */
function findPath(x0, z0, x1, z1) {
  if (!GRID) buildGrid();
  const [si, sj] = nearestFree(toCell(x0), toCell(z0)), [gi, gj] = nearestFree(toCell(x1), toCell(z1));
  const S = sj * N + si, Gk = gj * N + gi, g = new Float32Array(N * N).fill(1e9), from = new Int32Array(N * N).fill(-1), closed = new Uint8Array(N * N);
  const heap = []; const push = (k, f) => { heap.push([f, k]); let c = heap.length - 1; while (c > 0) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { const l = 2 * c + 1, r = l + 1; let m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; };
  g[S] = 0; push(S, 0);
  const D8 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.414], [1, -1, 1.414], [-1, 1, 1.414], [-1, -1, 1.414]];
  while (heap.length) {
    const [, k] = pop(); if (closed[k]) continue; closed[k] = 1; if (k === Gk) break;
    const i = k % N, j = (k - i) / N;
    for (const [di, dj, c] of D8) {
      const a = i + di, b = j + dj; if (a < 0 || b < 0 || a >= N || b >= N) continue; const n = b * N + a; if (GRID[n] || closed[n]) continue;
      if (di && dj && (GRID[j * N + a] || GRID[b * N + i])) continue;   // pas de coin coupé contre une côte
      const ng = g[k] + c; if (ng < g[n]) { g[n] = ng; from[n] = k; push(n, ng + Math.hypot(gi - a, gj - b)); }
    }
  }
  if (from[Gk] < 0 && Gk !== S) return [[x0, z0], [x1, z1]];
  const cells = []; for (let k = Gk; k >= 0; k = from[k]) { cells.push([cellX(k % N), cellX(Math.floor(k / N))]); if (k === S) break; }
  cells.reverse(); cells[0] = [x0, z0]; cells.push([x1, z1]);
  // lissage : on garde un point seulement si on ne voit pas plus loin en ligne droite
  const clear = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 10); for (let s = 1; s < n; s++) { const x = a[0] + (b[0] - a[0]) * s / n, z = a[1] + (b[1] - a[1]) * s / n; if (GRID[toCell(z) * N + toCell(x)]) return false; } return true; };
  const out = [cells[0]]; let a = 0;
  while (a < cells.length - 1) { let b = cells.length - 1; while (b > a + 1 && !clear(cells[a], cells[b])) b--; out.push(cells[b]); a = b; }
  return out;
}
/** point d'approche d'une île : sur l'eau, du côté d'où l'on arrive */
function approach(d, fx, fz) {
  if (d.kind === 'brume') return [d.x, d.z - 18];
  const a = Math.atan2(fz - d.z, fx - d.x);
  for (let r = (d.R || 60) * 0.6; r < (d.R || 60) * 3 + 200; r += 6) { const x = d.x + Math.cos(a) * r, z = d.z + Math.sin(a) * r; if (terrainHeightAt(x, z) < -5) return [x + Math.cos(a) * 28, z + Math.sin(a) * 28]; }
  return [d.x + Math.cos(a) * d.R * 2, d.z + Math.sin(a) * d.R * 2];
}

/* ---------- le sillage lumineux sur l'eau ---------- */
const chevron = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const chev = (dy, w) => { g.beginPath(); g.moveTo(32, 4 + dy); g.lineTo(60, 36 + dy); g.lineTo(46, 36 + dy); g.lineTo(32, 20 + dy); g.lineTo(18, 36 + dy); g.lineTo(4, 36 + dy); g.closePath(); };
  g.lineJoin = 'round'; g.lineWidth = 7; g.strokeStyle = '#1b3a5c'; chev(10); g.stroke(); g.fillStyle = '#ffffff'; chev(10); g.fill();   // chevron blanc cerclé de bleu nuit (bien visible sur l'eau)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const MAXA = 900;
const arrows = new THREE.InstancedMesh(new THREE.PlaneGeometry(8.5, 8.5).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: chevron, transparent: true, depthWrite: false, color: '#ffffff', fog: false, toneMapped: false }), MAXA);
arrows.count = 0; arrows.frustumCulled = false; arrows.userData.noToon = true; arrows.renderOrder = 3; arrows.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(MAXA * 3), 3); scene.add(arrows);
let PTS = [];   // points du sillage : [x, z, angle, distance cumulée]
function layTrail(path) {
  PTS = []; let acc = 0;
  for (let s = 0; s < path.length - 1; s++) {
    const [ax, az] = path[s], [bx, bz] = path[s + 1], L = Math.hypot(bx - ax, bz - az), ang = Math.atan2(bx - ax, bz - az);
    for (let d = s ? 0 : 20; d < L && PTS.length < MAXA; d += 13) PTS.push([ax + (bx - ax) * d / L, az + (bz - az) * d / L, ang, acc + d]);
    acc += L;
  }
  arrows.count = PTS.length;
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color(), UP = new THREE.Vector3(0, 1, 0);
function animTrail(t) {
  if (!PTS.length) return;
  const cx = camera.position.x, cz = camera.position.z;
  for (let i = 0; i < PTS.length; i++) {
    const [x, z, a, d] = PTS[i], k = Math.max(0, Math.sin(d * 0.045 - t * 5)) ** 3; if ((x - cx) ** 2 + (z - cz) ** 2 > 700 * 700) { _s.setScalar(0.0001); } else _s.setScalar(0.85 + 0.35 * k);
    _q.setFromAxisAngle(UP, a + Math.PI); _p.set(x, waveH(x, z, t) + 0.45, z);   // la pointe du chevron indique le sens du courant _m.compose(_p, _q, _s); arrows.setMatrixAt(i, _m);
    _c.setRGB(1, 0.78 + 0.22 * k, 0.2 + 0.8 * k); arrows.setColorAt(i, _c);   // or qui pulse vers le blanc
  }
  arrows.instanceMatrix.needsUpdate = true; arrows.instanceColor.needsUpdate = true;
}

/** met le cap sur une destination (calcule le chemin, dessine le sillage) */
export function setCourse(fromX, fromZ, dest) {
  const [gx, gz] = approach(dest, fromX, fromZ);
  MER.dest = { ...dest, gx, gz }; MER.path = findPath(fromX, fromZ, gx, gz); layTrail(MER.path);
  MER.length = MER.path.reduce((s, p, i) => i ? s + Math.hypot(p[0] - MER.path[i - 1][0], p[1] - MER.path[i - 1][1]) : 0, 0);
  return MER.dest;
}
export function clearCourse() { MER.dest = null; MER.path = []; PTS = []; arrows.count = 0; }

/** courant marin : si le bateau est dans le sillage, il est porté (vitesse et direction) */
export function currentAt(x, z, heading) {
  if (!MER.path.length) return null;
  let best = null, bd = 1e9;
  for (let s = 0; s < MER.path.length - 1; s++) {
    const [ax, az] = MER.path[s], [bx, bz] = MER.path[s + 1], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1, k = clamp(((x - ax) * dx + (z - az) * dz) / L2, 0, 1);
    const d = Math.hypot(ax + dx * k - x, az + dz * k - z); if (d < bd) { bd = d; const L = Math.sqrt(L2); best = { dx: dx / L, dz: dz / L, d, cx: ax + dx * k, cz: az + dz * k }; }
  }
  if (!best || bd > 22) return null;
  const align = Math.sin(heading) * best.dx + Math.cos(heading) * best.dz;
  if (align < 0.2) return null;
  return { ...best, k: (1 - bd / 22) * Math.min(1, (align - 0.2) / 0.5) };
}

/* ---------- Pokémon de la mer ---------- */
const SEA_MONS = [320, 131, 226, 72, 116, 129, 370, 222, 456, 90, 98, 120, 170, 223, 318, 321, 134, 7, 54, 60, 118, 183];
const SKY_MONS = [278, 279, 16, 21, 333, 396];
const jumpers = [], flyers = [];
function makeSprite(dex, size) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, Math.random() < 0.02), transparent: true, alphaTest: 0.08, fog: true })); s.userData.noToon = true; s.scale.setScalar(size); s.visible = false; scene.add(s); return s; }
for (let i = 0; i < 3; i++) jumpers.push({ s: makeSprite(SEA_MONS[i % SEA_MONS.length], 6), t: -Math.random() * 4, dur: 1.6, x: 0, z: 0, h: 6, dir: 1 });
for (let i = 0; i < 2; i++) flyers.push({ s: makeSprite(SKY_MONS[i], 4.5), a: Math.random() * TAU, r: 30 + i * 12, h: 22 + i * 4, sp: 0.35 + i * 0.08 });
const splashes = [];
{ const g = new THREE.RingGeometry(0.6, 1.2, 20).rotateX(-Math.PI / 2); for (let i = 0; i < 12; i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, fog: true })); m.userData.noToon = true; m.visible = false; scene.add(m); splashes.push({ m, t: 1 }); } }
function splash(x, z) { const s = splashes.find(q => q.t >= 1); if (!s) return; s.t = 0; s.m.position.set(x, waveH(x, z, G.time) + 0.2, z); s.m.visible = true; }
function respawnJumper(j, px, pz, heading) {
  // devant ou sur le côté du bateau, parfois le long du courant
  const a = heading + (Math.random() - 0.5) * 2.6, r = 45 + Math.random() * 110;
  let x = px + Math.sin(a) * r, z = pz + Math.cos(a) * r;
  if (PTS.length && Math.random() < 0.5) { const q = PTS[Math.floor(Math.random() * PTS.length)]; if ((q[0] - px) ** 2 + (q[1] - pz) ** 2 < 260 * 260) { x = q[0] + (Math.random() - 0.5) * 30; z = q[1] + (Math.random() - 0.5) * 30; } }
  if (terrainHeightAt(x, z) > -3) { j.t = -1; j.live = false; return; }
  j.live = true;
  const dex = SEA_MONS[Math.floor(Math.random() * SEA_MONS.length)]; j.s.material.map = monTexture(dex, Math.random() < 0.03); j.s.material.needsUpdate = true;
  const big = [320, 131, 130, 321, 226].includes(dex); j.size = big ? 9 : 5; j.h = big ? 7 : 5 + Math.random() * 3; j.dur = big ? 2.2 : 1.4;
  j.x = x; j.z = z; j.vx = Math.sin(a + 1.4) * 6; j.vz = Math.cos(a + 1.4) * 6; j.t = 0; j.dir = Math.random() < 0.5 ? 1 : -1; splash(x, z);
}

/* ---------- boussole (en haut au centre) ---------- */
let HUDE = null;
function hud() {
  if (HUDE) return HUDE;
  HUDE = document.createElement('div'); HUDE.id = 'seaHud'; HUDE.className = 'hidden';
  HUDE.innerHTML = `<div class="sh-rose"><i class="sh-needle"></i></div><div class="sh-txt"><b class="sh-name">Choisis une destination</b><small class="sh-sub"><kbd>T</kbd> carte des îles · suis le courant lumineux</small></div><button class="sh-btn" title="Choisir une destination (T)">🧭 Cap</button>`;
  document.body.appendChild(HUDE); return HUDE;
}
export function onCapButton(fn) { hud().querySelector('.sh-btn').addEventListener('click', fn); }

/* ---------- mise à jour à chaque image ---------- */
let wasOn = false;
export function updateMer(dt, p, atSea) {
  const t = G.time, h = hud();
  h.classList.toggle('hidden', !atSea);
  animTrail(t);
  // Pokémon : seulement quand on est en mer
  for (const j of jumpers) {
    if (!atSea) { j.s.visible = false; j.live = false; continue; }
    j.t += dt; if (j.t < 0) continue;
    if (!j.live) { respawnJumper(j, p.pos.x, p.pos.z, p.heading); continue; }
    const k = j.t / j.dur;
    if (k > 1) { if (j.s.visible) { splash(j.x, j.z); j.s.visible = false; } if (j.t > j.dur + 1.2) { j.live = false; j.t = -3 - Math.random() * 5; } continue; }
    j.x += j.vx * dt; j.z += j.vz * dt; const y = waveH(j.x, j.z, t) + Math.sin(k * Math.PI) * j.h - 1.2;
    j.s.visible = true; j.s.position.set(j.x, y, j.z); j.s.scale.set(j.size * j.dir, j.size, 1); j.s.material.rotation = (k - 0.5) * -1.2 * j.dir;
  }
  for (const f of flyers) {
    f.s.visible = atSea; if (!atSea) continue;
    f.a += dt * f.sp; f.s.position.set(p.pos.x + Math.cos(f.a) * f.r, f.h + Math.sin(t * 2 + f.r) * 1.2, p.pos.z + Math.sin(f.a) * f.r); f.s.scale.set(4.5 * (Math.sin(f.a) > 0 ? 1 : -1), 4.5, 1);
  }
  for (const s of splashes) { if (s.t >= 1) continue; s.t += dt * 1.4; const k = Math.min(1, s.t); s.m.scale.setScalar(1 + k * 5); s.m.material.opacity = (1 - k) * 0.8; if (k >= 1) s.m.visible = false; }
  if (!atSea) return null;
  // boussole
  const d = MER.dest; const nm = h.querySelector('.sh-name'), sb = h.querySelector('.sh-sub'), nd = h.querySelector('.sh-needle');
  if (!d) { nm.textContent = 'Choisis une destination'; sb.innerHTML = `<kbd>${keyOf('cap')}</kbd>` + ' ou 🧭 Cap : choisis une île, puis suis le courant lumineux'; nd.style.transform = `rotate(${t * 40 % 360}deg)`; return null; }
  const dx = d.gx - p.pos.x, dz = d.gz - p.pos.z, dist = Math.hypot(dx, dz), rel = Math.atan2(dx, dz) - p.heading;
  nm.textContent = `Cap : ${d.name}`; const on = currentAt(p.pos.x, p.pos.z, p.heading);
  sb.innerHTML = `${Math.round(dist)} m · ${on ? '🌊 <b>Dans le courant !</b>' : 'rejoins le courant lumineux'}`;
  nd.style.transform = `rotate(${-rel * 180 / Math.PI}deg)`;
  if (on && !wasOn) h.classList.add('flash'); else if (!on) h.classList.remove('flash'); wasOn = !!on;
  if (dist < 40) { const arrived = MER.dest; clearCourse(); return { arrived }; }
  return null;
}
