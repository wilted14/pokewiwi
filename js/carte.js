/* =====================================================================
   LA GRANDE CARTE DE LA RÉGION DE LUMIBRISE
   - le relief est « peint » à partir du vrai terrain du jeu (mer, plages,
     prairies, forêts, montagnes, ombrage), puis mis en cache
   - par-dessus (SVG) : routes, villes, Arènes, grotte, téléporteur, position du joueur
   - autour : les îles des Arènes 4 à 8, l'île de la Team Pflicht, et le
     Plateau Lumière (Route Victoire, Conseil des 4, Maître)
   ===================================================================== */
import { fbm } from './core.js';
import { REGION, ADV, MAPDATA, BRUME } from './aventure.js';
import { terrainHeightAt, PORT } from './world.js';
import { ISLANDS } from './config.js';
import { MER } from './mer.js';
import { BADGES as BADGE_LIST } from './badges.js';
import { NORD_MAP, NORD_Z, neigeH } from './neige.js';
import { SABLE_MAP, sableK } from './sable.js';
import { GARE_MAP } from './gare.js';

// toute la mer : Lumibrise en haut, l'archipel en dessous (coordonnées locales à la région)
const X0 = -2780 - REGION.x, X1 = 2780 - REGION.x, Z0 = -2780 - REGION.z, Z1 = 3640 - REGION.z;
const W = 1160, H = Math.round(W * (Z1 - Z0) / (X1 - X0));
const PIX = 6;   // le relief est mesuré tous les 6 m
const px = lx => (lx - X0) / (X1 - X0) * W, pz = lz => (lz - Z0) / (Z1 - Z0) * H;
/* ---------- l'encart du Grand Nord (on y va en avion depuis Lacsérène : il est dessiné à part, en haut à gauche) ---------- */
const IN = { x0: -420, x1: 840, z0: 1000, z1: 2080, s: 0.3, X: 22, Y: 64 };
const IW = (IN.x1 - IN.x0) * IN.s, IH = (IN.z1 - IN.z0) * IN.s;
const inNord = lz => lz > NORD_Z;
/** position sur la carte (en pixels) d'un point de la région : la carte principale, ou l'encart pour le Grand Nord */
const proj = (lx, lz) => inNord(lz) ? [IN.X + (lx - IN.x0) * IN.s, IN.Y + (lz - IN.z0) * IN.s] : [px(lx), pz(lz)];

/* ---------- les îles à venir ---------- */
const ISLES = [
  { id: 'braise', name: 'Île Braise', x: 860, z: -360, r: 210, peak: 46, seed: 3.1, pal: 'feu', gym: { n: 4, type: 'Feu', badge: 'Braise', col: '#ee8130', ic: '🔥' }, blurb: 'Un volcan endormi… pas tant que ça. Arène de type Feu.' },
  { id: 'givre', name: 'Île Givrée', x: 760, z: -1240, r: 200, peak: 52, seed: 7.4, pal: 'glace', gym: { n: 5, type: 'Glace', badge: 'Givre', col: '#96d9d6', ic: '❄️' }, blurb: 'Banquises, aurores boréales et Pokémon qui glissent partout. Arène de type Glace.' },
  { id: 'mirage', name: 'Archipel Mirage', x: 820, z: 470, r: 150, peak: 26, seed: 11.2, pal: 'psy', multi: 3, gym: { n: 6, type: 'Psy', badge: 'Mirage', col: '#f95587', ic: '🔮' }, blurb: 'Des îlots qui changent de place… ou c\'est toi qui rêves. Arène de type Psy.' },
  { id: 'brume', name: 'Île Brumeuse', x: -1150, z: -260, r: 210, peak: 34, seed: 5.6, pal: 'spectre', gym: { n: 7, type: 'Spectre', badge: 'Spectre', col: '#735797', ic: '👻' }, blurb: 'Un manoir, un brouillard éternel, des rires dans le noir. Arène de type Spectre.' },
  { id: 'draco', name: 'Île des Dragons', x: -1050, z: -1320, r: 230, peak: 58, seed: 9.9, pal: 'dragon', gym: { n: 8, type: 'Dragon', badge: 'Draco', col: '#6f35fc', ic: '🐉' }, blurb: 'Falaises vertigineuses et nids de dragons. La dernière Arène. Arène de type Dragon.' },
  { id: 'pflicht', name: 'Île Pflicht', x: 330, z: -1330, r: 120, peak: 22, seed: 2.2, pal: 'pflicht', blurb: 'Le QG secret de la Team Pflicht. Tout y est parfaitement rangé. Flishtin fazen fuchte !' },
  { id: 'ligue', name: 'Plateau Lumière', x: -160, z: -1700, r: 300, peak: 80, seed: 13.7, pal: 'ligue', blurb: 'La Route Victoire grimpe jusqu\'à la Ligue Pokémon : le Conseil des 4, puis le Maître de Lumibrise.' },
];
const PAL = {
  base: { sand: [241, 223, 166], grass: [134, 201, 91], grass2: [106, 181, 72], forest: [79, 154, 69], hill: [169, 160, 106], rock: [143, 135, 124], snow: [244, 246, 250] },
  feu: { sand: [60, 52, 50], grass: [120, 74, 52], grass2: [150, 82, 50], forest: [98, 62, 46], hill: [176, 70, 40], rock: [80, 60, 56], snow: [255, 140, 40] },
  glace: { sand: [226, 238, 246], grass: [214, 234, 244], grass2: [190, 220, 238], forest: [150, 190, 214], hill: [200, 222, 240], rock: [150, 170, 190], snow: [255, 255, 255] },
  psy: { sand: [246, 222, 214], grass: [214, 160, 214], grass2: [196, 140, 210], forest: [160, 110, 190], hill: [230, 180, 220], rock: [170, 140, 180], snow: [255, 240, 255] },
  spectre: { sand: [150, 146, 160], grass: [96, 92, 120], grass2: [84, 80, 110], forest: [62, 58, 90], hill: [110, 100, 130], rock: [90, 84, 110], snow: [200, 190, 230] },
  dragon: { sand: [200, 190, 150], grass: [70, 130, 90], grass2: [56, 112, 80], forest: [40, 90, 66], hill: [120, 110, 90], rock: [96, 90, 86], snow: [236, 236, 244] },
  pflicht: { sand: [214, 206, 190], grass: [150, 110, 190], grass2: [128, 90, 170], forest: [100, 66, 150], hill: [182, 255, 58], rock: [110, 90, 130], snow: [182, 255, 58] },
  ligue: { sand: [238, 226, 186], grass: [128, 196, 96], grass2: [100, 176, 80], forest: [70, 140, 70], hill: [180, 168, 120], rock: [150, 144, 136], snow: [255, 255, 255] },
};
function isleH(I, lx, lz) {
  let best = -60;
  const parts = I.multi ? [[0, 0, 1], [150, 120, 0.6], [-120, 150, 0.55]] : [[0, 0, 1]];
  for (const [ox, oz, k] of parts) {
    const dx = lx - I.x - ox, dz = lz - I.z - oz, d = Math.hypot(dx, dz), r = I.r * k;
    if (d > r * 1.7) continue;
    const wob = fbm(lx * 0.006 + I.seed, lz * 0.006 - I.seed, 3), rr = r * (0.78 + 0.32 * wob);
    const t = 1 - d / rr, rough = 0.65 + 0.55 * (0.5 + 0.5 * fbm(lx * 0.018 + I.seed * 3, lz * 0.018, 4));
    best = Math.max(best, t > 0 ? 1.5 + t * t * I.peak * k * rough * 1.2 + t * 3 : t * 26);
  }
  return best;
}
const MAIN = { x0: -610, x1: 390, z0: -960, z1: 460 };
/** relief réel du jeu (région + îles de l'archipel + Port de Départ) et palette de l'endroit */
const BIOME_TXT = { glace: '❄️ Île glacée.', volcan: '🌋 Île volcanique.', tropical: '🌴 Île tropicale.', mystique: '🔮 Île mystique.', rocher: '🪨 Île rocheuse.', prairie: '🌿 Île de prairies.', sombre: '🌑 Île sombre.', jungle: '🌳 Île de jungle.', fer: '⚙️ Île de fer.' };
const BIOME_PAL = { prairie: 'base', tropical: 'tropic', jungle: 'jungle', glace: 'glace', volcan: 'feu', rocher: 'roc', mystique: 'psy', sombre: 'spectre', fer: 'fer', port: 'port' };
function worldAt(lx, lz) {
  const x = REGION.x + lx, z = REGION.z + lz, h = terrainHeightAt(x, z);
  if (h <= 0.4) return [h, null];
  if (lx > MAIN.x0 && lx < MAIN.x1 && lz > MAIN.z0 && lz < MAIN.z1) return [h, 'main'];
  if (x > -150 && x < 150 && z > -40 && z < 180) return [h, 'port'];
  let best = null, bd = 1e9; for (const I of ISLANDS) { const d = Math.hypot(x - I.x, z - I.z); if (d < bd) { bd = d; best = I; } }
  return [h, best ? BIOME_PAL[best.biome] || 'base' : 'base'];
}
function heightAt(lx, lz) {
  let h = -40, pal = null, near = 1e9;
  // l'île principale : vrai relief du jeu, côte légèrement découpée
  const em = Math.hypot(lx / (lx < 0 ? 560 : 360), (lz + 230) / 720), ec = 0.885 + 0.045 * fbm(lx * 0.007 + 2, lz * 0.007, 3);
  if (em < ec && lx > MAIN.x0 && lx < MAIN.x1 && lz > MAIN.z0 && lz < MAIN.z1) { h = REGION.heightFn(REGION.x + lx, REGION.z + lz); if (h < 0.9) h = 0.9 + (ec - em) * 30; return [h, 'main']; }
  near = (em - ec) * 520;
  for (const I of ISLES) { const dd = Math.hypot(lx - I.x, lz - I.z) - I.r * 0.9; near = Math.min(near, dd); if (dd > I.r * 1.2) continue; const ih = isleH(I, lx, lz); if (ih > 0.4 && ih > h) { h = ih; pal = I.pal; } }
  for (const [x, z, r] of [[460, -880, 40], [420, 260, 34], [-760, 300, 50], [-700, -760, 46], [160, 720, 38], [1180, -820, 44], [-1320, -880, 36]]) { const d = Math.hypot(lx - x, lz - z); near = Math.min(near, d - r); if (d < r * 1.6) { const t = 1 - d / (r * (0.85 + 0.3 * fbm(lx * 0.02 + x, lz * 0.02, 2))); if (t > 0 && 1 + t * 10 > h) { h = 1 + t * 10; pal = 'base'; } } }
  if (h > 0.4) return [h, pal];
  return [-1.2 - 22 * sm(0, 130, Math.max(0, near)) - 6 * fbm(lx * 0.004, lz * 0.004, 2), null];   // la mer : plus profonde loin des côtes
}
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
function sm(a, b, x) { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function landColor(h, P, n) {
  let c;
  if (h < 1.8) c = P.sand;
  else if (h < 9) c = mix(P.grass, P.grass2, 0.5 + 0.5 * n);
  else if (h < 15) c = mix(P.grass2, P.forest, sm(9, 15, h));
  else if (h < 26) c = mix(P.forest, P.hill, sm(15, 26, h));
  else if (h < 40) c = mix(P.hill, P.rock, sm(26, 40, h));
  else c = mix(P.rock, P.snow, sm(40, 52, h));
  return c;
}
let CACHE = null, PAINTING = null, URGENT = false, PROG = null, GEN = 0;
/** peint la carte en arrière-plan pendant les temps morts du jeu (par petites tranches, sans faire ramer) */
export function preloadMap() { if (!CACHE && !PAINTING) { URGENT = false; PROG = null; PAINTING = paintNow(++GEN).catch(() => { PAINTING = null; return null; }); } }
/** pause entre deux tranches : très courte si le joueur attend la carte, sinon on laisse respirer le jeu */
let _t = 0;
const breathe = () => { const now = performance.now(); if (now - _t < (URGENT ? 50 : 6)) return null; return new Promise(r => setTimeout(() => { _t = performance.now(); r(); }, URGENT ? 0 : 25)); };
/** le joueur ouvre la carte : on (re)dessine tout de suite, à pleine vitesse.
 *  (avant, on attendait le dessin d'arrière-plan, qui pouvait rester bloqué : la carte ne s'affichait jamais) */
function paint(onProgress) {
  if (CACHE) return Promise.resolve(CACHE);
  URGENT = true; PROG = onProgress || null;
  return PAINTING = paintNow(++GEN);
}
/* palettes de couleurs par type d'île */
const PX_PAL = {
  base:   { sand: [240, 222, 150], g1: [126, 206, 92], g2: [98, 184, 76], forest: [56, 140, 66], hill: [176, 160, 104], rock: [140, 132, 120], snow: [250, 250, 255] },
  tropic: { sand: [252, 236, 164], g1: [104, 214, 112], g2: [70, 190, 96], forest: [34, 146, 82], hill: [168, 176, 96], rock: [130, 140, 120], snow: [250, 250, 255] },
  jungle: { sand: [226, 210, 140], g1: [74, 176, 72], g2: [52, 150, 60], forest: [30, 112, 52], hill: [110, 120, 70], rock: [100, 104, 90], snow: [230, 240, 230] },
  glace:  { sand: [222, 236, 246], g1: [210, 232, 246], g2: [186, 216, 240], forest: [140, 184, 214], hill: [196, 220, 240], rock: [140, 164, 190], snow: [255, 255, 255] },
  feu:    { sand: [96, 84, 80], g1: [130, 84, 64], g2: [150, 92, 60], forest: [104, 66, 52], hill: [190, 80, 44], rock: [84, 66, 62], snow: [255, 150, 50] },
  roc:    { sand: [226, 206, 150], g1: [168, 156, 110], g2: [148, 136, 96], forest: [112, 110, 80], hill: [150, 130, 100], rock: [120, 110, 100], snow: [235, 230, 220] },
  psy:    { sand: [244, 222, 214], g1: [214, 164, 214], g2: [190, 140, 206], forest: [150, 104, 184], hill: [226, 180, 220], rock: [170, 140, 180], snow: [255, 240, 255] },
  spectre:{ sand: [160, 156, 170], g1: [104, 98, 130], g2: [88, 84, 116], forest: [62, 58, 92], hill: [116, 106, 136], rock: [92, 86, 112], snow: [206, 196, 236] },
  fer:    { sand: [200, 200, 196], g1: [150, 160, 150], g2: [130, 140, 132], forest: [96, 108, 100], hill: [150, 150, 156], rock: [120, 124, 132], snow: [230, 232, 240] },
  desert: { sand: [246, 222, 160], g1: [236, 206, 140], g2: [222, 186, 118], forest: [204, 160, 100], hill: [184, 132, 92], rock: [150, 112, 88], snow: [236, 214, 170] },
  port:   { sand: [214, 176, 116], g1: [196, 156, 98], g2: [180, 140, 88], forest: [150, 112, 70], hill: [200, 170, 120], rock: [150, 140, 130], snow: [240, 230, 210] },
};
function smoothLand(h, P, n) {
  const g = { sand: P.sand, grass: P.g1, grass2: P.g2, forest: P.forest, hill: P.hill, rock: P.rock, snow: P.snow };
  return landColor(h, g, n);
}
/** relief mesuré sur une grille (sample(lx, lz) → [hauteur, palette]), puis peint en douceur (dégradés, ombrage) */
async function paintGrid(x0, z0, PW, PH, pix, sample, gen, onProgress, p0, p1) {
  const pr = k => onProgress(p0 + (p1 - p0) * k);
  const small = document.createElement('canvas'); small.width = PW; small.height = PH; const sg = small.getContext('2d');
  const img = sg.createImageData(PW, PH), d = img.data, hs = new Float32Array(PW * PH), pals = new Array(PW * PH);
  for (let y = 0; y < PH; y++) {
    const lz = z0 + (y + 0.5) * pix;
    for (let x = 0; x < PW; x++) { const lx = x0 + (x + 0.5) * pix, [h, p] = sample(lx, lz); hs[y * PW + x] = h; pals[y * PW + x] = p; }
    const b = breathe(); if (b) { pr(y / PH * 0.75); await b; if (gen !== GEN) return null; }
  }
  // distance à la côte (en pixels, jusqu'à 12) : haut-fonds clairs près des îles, mer profonde au large
  const dist = new Float32Array(PW * PH).fill(99);
  for (let i = 0; i < hs.length; i++) if (hs[i] > 0.4) dist[i] = 0;
  for (let pass = 0; pass < 12; pass++) for (let y = 1; y < PH - 1; y++) for (let x = 1; x < PW - 1; x++) { const i = y * PW + x; const m = Math.min(dist[i - 1], dist[i + 1], dist[i - PW], dist[i + PW]) + 1; if (m < dist[i]) dist[i] = m; }
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    if (x === 0) { const b = breathe(); if (b) { pr(0.75 + y / PH * 0.25); await b; if (gen !== GEN) return null; } }
    const i = y * PW + x, h = hs[i], n = fbm(x * 0.06, y * 0.06, 2);
    let c;
    if (h <= 0.4) {
      const k = Math.min(1, dist[i] / 12);
      c = mix([150, 222, 236], [30, 92, 150], sm(0, 1, k));
      if (dist[i] <= 1) c = mix(c, [236, 250, 252], 0.6);
      const wave = Math.sin(x * 0.2 + Math.sin(y * 0.09) * 2.2 + y * 0.05) * Math.sin(y * 0.16 + x * 0.04);
      if (k > 0.6 && wave > 0.93) c = mix(c, [190, 230, 245], 0.3);
    } else {
      const P = PX_PAL[pals[i] === 'main' ? 'base' : (pals[i] || 'base')];
      c = smoothLand(h, P, n);
      const hx = (x < PW - 1 ? hs[i + 1] : h) - (x > 0 ? hs[i - 1] : h), hz = (y < PH - 1 ? hs[i + PW] : h) - (y > 0 ? hs[i - PW] : h);
      const sh = Math.max(0.66, Math.min(1.25, 1 - (hx + hz) * 0.03));
      c = [c[0] * sh, c[1] * sh, c[2] * sh];
      if (h < 1.4) c = mix(c, [255, 248, 220], 0.25);
    }
    const k4 = i * 4; d[k4] = c[0]; d[k4 + 1] = c[1]; d[k4 + 2] = c[2]; d[k4 + 3] = 255;
  }
  sg.putImageData(img, 0, 0);
  return small;
}
/** le Grand Nord : neige, puis le dégel et le désert des Sables d'Or */
const nordAt = (lx, lz) => [neigeH(lx, lz), sableK(lx, lz) > 0.5 ? 'desert' : 'glace'];
async function paintNow(gen) {
  const onProgress = k => PROG && PROG(k);
  const PW = Math.round((X1 - X0) / PIX), PH = Math.round((Z1 - Z0) / PIX);
  const small = await paintGrid(X0, Z0, PW, PH, PIX, worldAt, gen, onProgress, 0, 0.8); if (!small) return null;
  const IP = 4, inset = await paintGrid(IN.x0, IN.z0, Math.round((IN.x1 - IN.x0) / IP), Math.round((IN.z1 - IN.z0) / IP), IP, nordAt, gen, onProgress, 0.8, 0.97); if (!inset) return null;
  // agrandi en douceur, puis grain du papier et vignette
  const SS = 2, cv = document.createElement('canvas'); cv.width = PW * SS; cv.height = PH * SS; cv.style.width = W + 'px'; cv.style.height = H + 'px';
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; g.drawImage(small, 0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'multiply';
  for (let i = 0; i < 30000; i++) { g.fillStyle = `rgba(120,96,60,${Math.random() * 0.06})`; g.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2, 2); }
  const vg = g.createRadialGradient(cv.width / 2, cv.height / 2, cv.width * 0.4, cv.width / 2, cv.height / 2, cv.width * 0.85); vg.addColorStop(0, 'rgba(255,255,255,1)'); vg.addColorStop(1, 'rgba(200,172,124,1)'); g.fillStyle = vg; g.fillRect(0, 0, cv.width, cv.height);
  g.globalCompositeOperation = 'source-over';
  { const k = cv.width / W, x = IN.X * k, y = IN.Y * k, w = IW * k, h = IH * k, m = 6 * k;
    g.fillStyle = 'rgba(40,24,10,.35)'; g.fillRect(x - m + 4 * k, y - m + 5 * k, w + 2 * m, h + 2 * m);   // ombre portée
    g.fillStyle = '#f3e3bf'; g.fillRect(x - m, y - m, w + 2 * m, h + 2 * m);
    g.drawImage(inset, x, y, w, h);
    g.strokeStyle = '#6b4a2e'; g.lineWidth = 2.5 * k; g.strokeRect(x - m, y - m, w + 2 * m, h + 2 * m); g.lineWidth = 1.2 * k; g.strokeRect(x, y, w, h); }
  if (gen !== GEN) return null;
  cv.className = 'wm-canvas'; CACHE = cv; onProgress(1); return cv;
}

/* ---------- surcouche : routes, lieux, étiquettes ---------- */
const BADGES = BADGE_LIST.map(b => [b.id, b.name, b.col, b.ic, b.type, b.img]);
const poly = pts => pts.map(([x, z]) => proj(x, z).map(v => v.toFixed(1)).join(',')).join(' ');
function svgOverlay(p) {
  const f = p.adv.flags || {}, vis = MAPDATA.visited(), badges = p.adv.badges || [];
  const T = [];
  const road = (pts, label, lab) => { T.push(`<polyline class="wm-road-o" points="${poly(pts)}"/><polyline class="wm-road" points="${poly(pts)}"/>`); if (label) { const [lx, ly] = proj(lab[0], lab[1]); T.push(`<text class="wm-lbl road" x="${lx.toFixed(1)}" y="${ly.toFixed(1)}">${label}</text>`); } };
  road(MAPDATA.PATH, 'Route 1', [44, 60]);
  road(MAPDATA.EXIT.concat(MAPDATA.ROUTE2.slice(1)), 'Route 2', [118, -440]);
  road(MAPDATA.ROUTE3, 'Route 3', [-112, -630]);
  road(MAPDATA.ROUTE4, 'Route 4', [-440, -110]);
  // la ligne Express Lumibrise : gare de Castelmijot → friche de Rouillac → halte de Lacsérène
  const RAIL = [[-369, 72], [-330, 96], [-290, 110], [GARE_MAP.FR.x0, GARE_MAP.FR.track], [GARE_MAP.FR.x1, GARE_MAP.FR.track], [-60, 100], [60, 86], [GARE_MAP.LH.x0, GARE_MAP.LH.track], [GARE_MAP.LH.x1, GARE_MAP.LH.track]];
  T.push(`<polyline class="wm-rail-o" points="${poly(RAIL)}"/><polyline class="wm-rail" points="${poly(RAIL)}"/>`);
  road(GARE_MAP.PATH5, 'Route 5', [236, -60]);
  road(NORD_MAP.R6, 'Route 6', [-108, 1560]);
  road(SABLE_MAP.R7, 'Route 7', [300, 1858]);
  T.push(`<polyline class="wm-cable" points="${poly([[-310, -305], [-412, -178]])}"/>`);
  road([[-232, -395], [-254, -395]]);
  // le cap en cours : le courant lumineux, en pointillés dorés
  // les pastilles et les noms gardent une taille lisible quel que soit le zoom (data-s : taille mini à l'écran)
  const at = (x, z) => { const [X, Y] = proj(x, z).map(v => v.toFixed(1)); return `data-x="${X}" data-y="${Y}" transform="translate(${X},${Y})"`; };
  const ptAttrs = (id, info, course) => `data-id="${id}"${course ? ` data-course="${course}"` : ''} data-info="${encodeURIComponent(JSON.stringify(info))}"`;
  const mark = (id, x, z, svg, info, course, s = 0.9) => T.push(`<g class="wm-pt wm-sc${course ? ' wm-go' : ''}" data-s="${s}" ${ptAttrs(id, info, course)} ${at(x, z)}>${svg}</g>`);
  const label = (x, z, html, s) => T.push(`<g class="wm-sc" data-s="${s}" ${at(x, z)}>${html}</g>`);
  const L2 = w => [w[0] - REGION.x, w[1] - REGION.z];
  if (MER.path && MER.path.length > 1) T.push(`<polyline class="wm-course" points="${poly(MER.path.map(L2))}"/>`);
  const town = (name, x, z, col, gymIdx, info) => {
    const known = vis.has(name);
    let gym = '';
    if (gymIdx != null) { const B = BADGES[gymIdx], own = badges.includes(B[0]); gym = `<g class="wm-pt" transform="translate(17,-15)" ${ptAttrs(name + '-arene', { t: 'Arène de ' + name, s: `Type ${B[4]} · Badge ${B[1]}`, d: own ? '🏅 Badge obtenu !' : 'Badge pas encore obtenu' })}><circle r="9" class="wm-gym ${own ? 'own' : ''}" style="--c:${B[2]}"/><text class="wm-ic" y="4">${B[3]}</text></g>`; }
    mark(name, x, z, `<rect x="-11" y="-11" width="22" height="22" rx="5" class="wm-town ${known ? '' : 'unk'}" style="--c:${col}"/><path d="M-7 -1 L0 -7 L7 -1 Z" fill="#fff" opacity=".9"/><rect x="-4.5" y="-1" width="9" height="6" fill="#fff" opacity=".9"/><text class="wm-lbl town" y="28">${name}</text>${gym}`, info);
  };
  const gymMark = (name, x, z, gymIdx, where) => { const B = BADGES[gymIdx], own = badges.includes(B[0]); mark(name + '-arene', x, z, `<circle r="9" class="wm-gym ${own ? 'own' : ''}" style="--c:${B[2]}"/><text class="wm-ic" y="4">${B[3]}</text>`, { t: 'Arène de ' + name, s: `Type ${B[4]} · Badge ${B[1]}`, d: (own ? '🏅 Badge obtenu ! ' : 'Badge pas encore obtenu. ') + where }, null, 0.85); };
  town('Bourg-Pépère', 0, 228, '#3ecf8e', null, { t: 'Bourg-Pépère', s: 'Ta ville natale', d: 'La maison, le labo du Prof. Fougère, un potager et un Ronflex qui dort.' });
  town('Galetville', 0, -165, '#c0392b', 0, { t: 'Galetville', s: 'La ville au cœur de pierre', d: 'Centre Pokémon, Boutique, Café du Roc, marché… et la tour de Téo le Téléporteur.' });
  town('Port-Brume', 62, -745, '#2a75bb', 1, { t: 'Port-Brume', s: 'Port, plage et Arène Eau', d: 'Le ponton du vieux loup de mer, la crêperie et la plus belle plage de la région.' });
  town('Mont-Éclair', -310, -395, '#e0b020', 2, { t: 'Mont-Éclair', s: 'La ville de l\'électricité', d: 'Éoliennes, ferme solaire et Café Volt. La Championne K6 adore le Pulco.' });
  town('Castelmijot', -362, 6, '#e8742c', 3, { t: 'Castelmijot', s: 'Le village gourmand, sur le plateau', d: 'Marché, saucissons qui sèchent au vent… et l\'Arène-boucherie du Champion Merguez. On y monte en téléphérique depuis le Mont-Éclair.' });
  mark('grotte', -205, -520, `<path d="M-11 6 Q-11 -9 0 -9 Q11 -9 11 6 Z" class="wm-cave"/><path d="M-5 6 Q-5 -2 0 -2 Q5 -2 5 6 Z" fill="#120c08"/>`, { t: 'Grotte du Mont-Éclair', s: 'Deux niveaux', d: 'Prends l\'escalier au niveau 1, puis la sortie lumineuse du niveau 2.' }, null, 0.7);
  mark('tele', -93, -203, `<circle r="7" fill="#7a2fd0" stroke="#fff" stroke-width="2"/><text class="wm-ic s" y="3.5">✦</text>`, { t: 'Tour du Téléporteur', s: 'Téo et ses Abra', d: 'Parle à Téo ou à un Abra pour aller dans les villes déjà visitées.' }, null, 0.6);
  // Lacsérène et son dojo (Arène n° 5), la friche, la gare, l'aérodrome
  town('Lacsérène', 200, 30, '#4fb0a0', null, { t: 'Lacsérène', s: 'Jardins, eau claire et dojo', d: 'Le village des jardins, la halte de l\'Express, un ruisseau plein de Poissirène… et, au nord par la Route 5, le dojo du Maître Kinku.' });
  gymMark('Lacsérène', GARE_MAP.DJ.x, GARE_MAP.DJ.z, 4, 'Le dojo du Maître Kinku, au bout de la Route 5, derrière le sanctuaire.');
  mark('gareM', -369, 72, `<rect x="-8" y="-6" width="16" height="12" rx="3" class="wm-gare"/><text class="wm-ic s" y="3.5">🚉</text>`, { t: 'Gare de Castelmijot', s: 'Express Lumibrise', d: 'Le train part du plateau de Castelmijot et file jusqu\'à Lacsérène, en passant par la friche de Rouillac.' }, null, 0.8);
  mark('friche', GARE_MAP.WH.x, GARE_MAP.WH.z, `<circle r="8" class="wm-spot" style="--c:#8a7a6a"/><text class="wm-ic s" y="3.5">🏭</text>`, { t: 'Friche de Rouillac', s: 'Ancienne zone industrielle', d: 'Rails rouillés, wagons abandonnés et le mystérieux entrepôt n° 7.' }, null, 0.8);
  mark('aero', (NORD_MAP.AP[0] + NORD_MAP.AP[1]) / 2, (NORD_MAP.AP[2] + NORD_MAP.AP[3]) / 2, `<circle r="9" class="wm-spot" style="--c:#3a7bd5"/><text class="wm-ic s" y="3.5">✈️</text>`, { t: 'Aérodrome de Lacsérène', s: 'Vols vers le Grand Nord', d: 'Un petit avion t\'emmène jusqu\'au Grand Nord (voir l\'encart en haut à gauche de la carte).' }, null, 0.85);
  // l'encart du Grand Nord
  T.push(`<g class="wm-inset-t"><rect x="${IN.X - 6}" y="${IN.Y - 40}" width="${IW + 12}" height="30" rx="6"/><text x="${IN.X + IW / 2}" y="${IN.Y - 19}">✈️ Le Grand Nord</text></g>`);
  T.push(`<text class="wm-lbl small" x="${IN.X + IW - 8}" y="${IN.Y + IH - 8}" style="text-anchor:end">en avion depuis Lacsérène</text>`);
  { const A = NORD_MAP.SA; mark('aeroN', (A[0] + A[1]) / 2, (A[2] + A[3]) / 2, `<circle r="9" class="wm-spot" style="--c:#3a7bd5"/><text class="wm-ic s" y="3.5">✈️</text>`, { t: 'Aérodrome du Grand Nord', s: 'Arrivée des vols de Lacsérène', d: 'La piste au milieu de la neige. La Route 6 part vers le nord, jusqu\'à Cimegivre.' }, null, 0.85); }
  mark('givrelune', NORD_MAP.LEG.x, NORD_MAP.LEG.z, `<circle r="7" fill="#9fd8ff" stroke="#fff" stroke-width="2"/><text class="wm-ic s" y="3.5">✦</text>`, { t: 'Sanctuaire Givrelune', s: 'Un lieu sacré', d: 'Un sentier part de la prairie enneigée… on dit qu\'un Pokémon légendaire y attend.' }, null, 0.8);
  { const C = NORD_MAP.COL; label((C[0] + C[1]) / 2, (C[2] + C[3]) / 2, `<text class="wm-lbl small">Col des Rafales</text>`, 0.6); }
  { const C = NORD_MAP.CITY; town('Cimegivre', (C[0] + C[1]) / 2, (C[2] + C[3]) / 2 - 10, '#6ad0ff', 5, { t: 'Cimegivre', s: 'La cité des glaces et des dragons', d: 'Une fontaine-dragon sculptée dans la glace, le Centre Pokémon, la boutique… et le palais de glace de Drake.' }); }
  mark('ruines', SABLE_MAP.RUINS.x, SABLE_MAP.RUINS.z, `<circle r="7" class="wm-spot" style="--c:#a8785a"/><text class="wm-ic s" y="3.5">🏛️</text>`, { t: 'Ruines ensablées', s: 'Route 7', d: 'De vieilles colonnes à moitié enfouies dans les dunes. Attention aux sables mouvants !' }, null, 0.75);
  { const C = SABLE_MAP.CITY7; town("Sables-d'Or", (C[0] + C[1]) / 2, (C[2] + C[3]) / 2 - 20, '#e0b040', 6, { t: "Sables-d'Or", s: "L'oasis du désert", d: "Une oasis, un marché sous les voiles… et le Temple des Mirages du Champion Mcrk9." }); }
  mark('fusee', SABLE_MAP.PAD.x, SABLE_MAP.PAD.z, `<circle r="8" class="wm-spot" style="--c:#d0d6e0"/><text class="wm-ic s" y="3.5">🚀</text>`, { t: 'Base spatiale', s: "Sables-d'Or", d: 'La piste de lancement et sa grande fusée, à l\'est de la ville.' }, null, 0.8);
  mark('plage', 40, -868, `<circle r="5" fill="#ffd84a" stroke="#fff" stroke-width="2"/><text class="wm-lbl small" y="-9">Plage</text>`, { t: 'Plage de Port-Brume', s: 'Baignade surveillée', d: 'Parasols, glaces Fraise-Bulbizarre et un Pikachu qui fait du surf.' }, null, 0.6);
  // l'archipel : chaque île est cliquable (fiche, et cap dessus si on a un bateau)
  const boat = !!(f.bateau), seenSet = p.visited || new Set(), U = W / (X1 - X0);
  mark('brume-dock', BRUME.moor.x - REGION.x, BRUME.moor.z - REGION.z, `<circle r="8" class="wm-dock"/><text class="wm-ic s" y="3.5">⚓</text>`, { t: 'Ponton de Port-Brume', s: boat ? 'Ton bateau est amarré ici' : 'Yves y attend les marins', d: boat ? 'Parle à Yves pour le chantier naval, ou monte à bord et appuie sur T pour choisir une île.' : 'Avec le badge de Toji, Yves te confiera un bateau.' }, null, 0.6);
  for (const I of [PORT, ...ISLANDS]) {
    const seen = seenSet.has(I.id), x = I.x - REGION.x, z = I.z - REGION.z, col = I.mapColor || '#7cc47c', R = I.R || 100;
    const info = { t: I.name, s: I.port ? 'Le grand port de l\'archipel' : `${I.region} · Pokémon niv. ${I.levels[0]}–${I.levels[1]}`, d: (seen ? '✓ Déjà visitée. ' : '❔ Pas encore visitée. ') + (I.port ? 'Marchands, chantier naval et départ vers toutes les îles.' : `${BIOME_TXT[I.biome] || ''} On y croise : ${[...new Set((I.spawns || []).map(s => s.name))].slice(0, 5).join(', ')}…${I.legend ? (seen ? ` Légendaire : ${I.legend.name}.` : ' Un Pokémon légendaire s’y cacherait…') : ''}`), boat };
    // toute la surface de l'île est cliquable
    T.push(`<g class="wm-pt wm-hit${boat ? ' wm-go' : ''}" ${ptAttrs('isl-' + I.id, info, boat ? I.id : null)} transform="translate(${px(x).toFixed(1)},${pz(z).toFixed(1)})"><circle r="${Math.max(14, R * U * 1.05).toFixed(1)}" fill="transparent"/></g>`);
    const off = R * 0.62;   // la pastille se met dans un coin : le dessin de l'île reste visible
    mark('isl-' + I.id, x + off, z - off, `<rect x="-8" y="-8" width="16" height="16" class="wm-isle ${seen ? 'seen' : ''}" style="--c:${col}"/><text class="wm-ic s" y="3.5">${I.port ? '⚓' : seen ? '✓' : '?'}</text>`, info, boat ? I.id : null, 0.75);
    label(x, z + R * 0.9, `<text class="wm-lbl isle" y="22">${I.name}</text>`, 0.55);
  }
  // rose des vents
  T.push(`<g transform="translate(${W - 78},${92})" class="wm-rose"><circle r="44" fill="rgba(255,250,235,.75)" stroke="#6b4a2e" stroke-width="2"/><circle r="36" fill="none" stroke="#6b4a2e" stroke-width="1" stroke-dasharray="3 4"/>
    <path d="M0 -40 L7 0 L0 40 L-7 0 Z" fill="#c0392b"/><path d="M0 -40 L7 0 L0 0 Z" fill="#7a1608"/><path d="M-40 0 L0 -6 L40 0 L0 6 Z" fill="#263040"/><text y="-48" class="wm-nesw">N</text><text y="60" class="wm-nesw">S</text><text x="-54" y="5" class="wm-nesw">O</text><text x="54" y="5" class="wm-nesw">E</text></g>`);
  // le joueur
  const me = playerSpot(p);
  if (me) T.push(`<g class="wm-me wm-sc" data-s="0.9" ${at(me.x, me.z)}><circle r="16" class="wm-me-pulse"/><g transform="rotate(${me.deg})"><path d="M0 -13 L7 6 L0 2 L-7 6 Z" fill="#fff" stroke="#c0392b" stroke-width="2.5" stroke-linejoin="round"/></g><text class="wm-lbl me" y="-22">Toi</text></g>`);
  return `<svg class="wm-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${T.join('')}</svg>`;
}
function playerSpot(p) {
  if (p.mode === 'boat') return { x: p.pos.x - REGION.x, z: p.pos.z - REGION.z, deg: Math.atan2(Math.sin(p.heading), -Math.cos(p.heading)) * 180 / Math.PI };   // en mer : le bateau
  let x = p.tpos.x - REGION.x, z = p.tpos.z - REGION.z;
  const isl = p.island;
  if (isl && isl.interior) { const d = ADV.doorOf[isl.id] || (isl.cave ? ADV.doorOf.grotte1 : null); if (!d) return null; x = d.x - REGION.x; z = d.z - REGION.z; }
  return { x, z, deg: Math.atan2(Math.sin(p.tyaw), -Math.cos(p.tyaw)) * 180 / Math.PI };
}

/* ---------- la fenêtre ---------- */
let ROOT = null, view = { k: 1, x: 0, y: 0 }, OPEN = 0;
export async function openWorldMap(p, ctx) {
  if (!ROOT) {
    ROOT = document.createElement('div'); ROOT.id = 'regionMap'; ROOT.className = 'modal-bg hidden';
    ROOT.innerHTML = `<div class="wm-frame">
      <div class="wm-head"><div class="wm-title"><small>Carte de Lumibrise et de l'archipel</small>Lumibrise</div><div class="wm-tools"><span class="wm-zoom">×1.0</span><button data-z="1" title="Zoomer (+, molette, double-clic)">＋</button><button data-z="-1" title="Dézoomer (−, molette)">－</button><button data-z="0" title="Vue d'ensemble">⟲</button><button class="wm-home hidden" title="Retour express au ponton de Port-Brume, avec ton bateau">⚓ Retour au port</button><button class="wm-close">✕</button></div></div>
      <div class="wm-view"><div class="wm-stage"></div><div class="wm-loading"><b>Le cartographe dessine la carte…</b><i><span></span></i></div><div class="wm-info hidden"></div></div>
      <div class="wm-foot"><div class="wm-badges"></div><div class="wm-help">🖱️ Molette, <kbd>+</kbd> <kbd>−</kbd> ou double-clic : zoom · glisser : déplacer · clique sur un lieu pour sa fiche (et mettre le cap) · <kbd>C</kbd> ou <kbd>Échap</kbd> pour fermer</div></div></div>`;
    document.body.appendChild(ROOT);
    ROOT.querySelector('.wm-close').addEventListener('click', () => ctx.close());
    ROOT.querySelector('.wm-home').addEventListener('click', () => { if (ROOT._ctx && ROOT._ctx.home) ROOT._ctx.home(); });
    ROOT.addEventListener('click', e => { if (e.target === ROOT) ctx.close(); });
    const vw = ROOT.querySelector('.wm-view'), st = ROOT.querySelector('.wm-stage');
    // les pictos et noms gardent une taille lisible quel que soit le zoom (on contre-agrandit quand on dézoome)
    const apply = () => {
      st.style.transform = `translate(${view.x}px,${view.y}px) scale(${view.k})`;
      if (!(view.k > 0) || ROOT._lastK === view.k) return; ROOT._lastK = view.k;   // fenêtre pas encore dimensionnée : on attend
      st.querySelectorAll('.wm-sc').forEach(g => { const m = Math.max(1, (+g.dataset.s || 1) / view.k); g.setAttribute('transform', `translate(${g.dataset.x},${g.dataset.y}) scale(${m.toFixed(3)})`); });
    };
    ROOT._apply = apply;
    ROOT.querySelectorAll('[data-z]').forEach(b => b.addEventListener('click', () => { const z = +b.dataset.z; if (!z) fit(); else zoomAt(vw.clientWidth / 2, vw.clientHeight / 2, z > 0 ? 1.6 : 1 / 1.6, true); }));
    // zoom : molette, boutons +/−, touches + / −, double-clic (en douceur)
    const zl = ROOT.querySelector('.wm-zoom');
    const zoomAt = (cx, cy, f, smooth) => {
      const k = Math.min(10, Math.max(ROOT._kmin || 0.3, view.k * f)), r = k / view.k; view.x = cx - (cx - view.x) * r; view.y = cy - (cy - view.y) * r; view.k = k;
      st.style.transition = smooth ? 'transform .25s ease-out' : 'none'; apply();
      if (zl) zl.textContent = '×' + (k / (ROOT._kfit || k)).toFixed(1);
    };
    ROOT._zoomAt = zoomAt;
    vw.addEventListener('wheel', e => { e.preventDefault(); const b = vw.getBoundingClientRect(); zoomAt(e.clientX - b.left, e.clientY - b.top, Math.pow(1.0018, -e.deltaY * (e.deltaMode ? 40 : 1))); }, { passive: false });
    vw.addEventListener('dblclick', e => { const b = vw.getBoundingClientRect(); zoomAt(e.clientX - b.left, e.clientY - b.top, e.shiftKey ? 1 / 2 : 2, true); });
    addEventListener('keydown', e => { if (ROOT.classList.contains('hidden')) return; const c = { Equal: 1, NumpadAdd: 1, Minus: -1, NumpadSubtract: -1, Digit6: -1 }[e.code] ?? (e.key === '+' ? 1 : e.key === '-' ? -1 : 0); if (!c) return; e.preventDefault(); e.stopPropagation(); zoomAt(vw.clientWidth / 2, vw.clientHeight / 2, c > 0 ? 1.6 : 1 / 1.6, true); }, true);
    let drag = null;
    vw.addEventListener('pointerdown', e => { if (e.target.closest('.wm-info')) return; drag = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y }; vw.setPointerCapture(e.pointerId); vw.classList.add('drag'); });
    vw.addEventListener('pointermove', e => { if (!drag) return; view.x = drag.vx + e.clientX - drag.x; view.y = drag.vy + e.clientY - drag.y; apply(); });
    vw.addEventListener('pointerup', () => { drag = null; vw.classList.remove('drag'); });
    const fit = () => { const k = Math.min(vw.clientWidth / W, vw.clientHeight / H); ROOT._kmin = k * 0.8; ROOT._kfit = k; view.k = k; if (zl) zl.textContent = '×1.0'; st.style.transition = 'transform .25s ease-out'; view.x = (vw.clientWidth - W * k) / 2; view.y = (vw.clientHeight - H * k) / 2; apply(); };
    ROOT._fit = fit;
    // fiche d'un lieu au survol
    const info = ROOT.querySelector('.wm-info');
    let pinned = null;   // fiche épinglée par un clic (le survol ne la remplace pas)
    const showInfo = (g, pin) => {
      const d = JSON.parse(decodeURIComponent(g.dataset.info)), dest = g.dataset.course, ok = !!(ROOT._ctx && ROOT._ctx.course);
      let btns = '';
      if (pin) {
        if (dest) btns += `<button data-act="go"${ok ? '' : ' disabled'}>⛵ Mettre le cap ici</button>`;
        else if (d.boat === false) btns += `<span class="wm-need">⛵ Il te faut un bateau pour y aller.</span>`;
        btns += `<button data-act="zoom">🔍 Zoomer ici</button><button data-act="x" title="Fermer la fiche">✕</button>`;
      }
      info.innerHTML = `<b>${d.t}</b><small>${d.s}</small><p>${d.d}</p>${pin ? `<div class="wm-acts">${btns}</div>` : ''}`;
      info.classList.toggle('pinned', !!pin); info.classList.remove('hidden');
      info._g = g;
    };
    const unpin = () => { pinned = null; info.classList.add('hidden'); info.classList.remove('pinned'); };
    ROOT._unpin = unpin;
    st.addEventListener('pointerover', e => { if (pinned) return; const g = e.target.closest('.wm-pt'); if (g) showInfo(g, false); });
    st.addEventListener('pointerout', e => { if (!pinned && e.target.closest('.wm-pt')) info.classList.add('hidden'); });
    info.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b || !pinned) return; e.stopPropagation();
      const g = pinned;
      if (b.dataset.act === 'go') { if (g.dataset.course && ROOT._ctx && ROOT._ctx.course) { unpin(); ROOT._ctx.course(g.dataset.course); } }
      else if (b.dataset.act === 'zoom') { const r = g.getBoundingClientRect(), v = vw.getBoundingClientRect(), cx = r.left + r.width / 2 - v.left, cy = r.top + r.height / 2 - v.top, f = Math.max(1.2, (ROOT._kfit || view.k) * 4 / view.k); zoomAt(cx, cy, f, false); const r2 = g.getBoundingClientRect(); view.x += vw.clientWidth / 2 - (r2.left + r2.width / 2 - v.left); view.y += vw.clientHeight / 2 - (r2.top + r2.height / 2 - v.top); st.style.transition = 'transform .25s ease-out'; apply(); }
      else unpin();
    });
    // clic sur un lieu : épingle sa fiche (le clic ne compte pas si on a fait glisser la carte)
    let downAt = null; vw.addEventListener('pointerdown', e => { downAt = e.target.closest('.wm-info') ? null : [e.clientX, e.clientY]; }, true);
    // (la carte capture le pointeur pour le glisser : on retrouve le lieu sous le curseur au relâchement)
    vw.addEventListener('pointerup', e => {
      if (!downAt || Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 6) return;
      const hit = document.elementFromPoint(e.clientX, e.clientY), g = hit && hit.closest && hit.closest('.wm-pt');
      if (!g) { unpin(); return; }
      pinned = g; showInfo(g, true);
    });
  }
  ROOT._ctx = ctx;
  ROOT.querySelector('.wm-home').classList.toggle('hidden', !(ctx.home && ctx.canHome));
  // badges en bas
  const bw = ROOT.querySelector('.wm-badges'); bw.innerHTML = '';
  BADGES.forEach(([id, n, col, ic, type, img], i) => { const own = (p.adv.badges || []).includes(id); const b = document.createElement('div'); b.className = 'wm-badge' + (own ? ' own' : '') + (own && img ? ' img' : ''); b.style.setProperty('--c', col); b.innerHTML = `<i>${own ? (img ? `<img src="${img}" alt="">` : ic) : i + 1}</i><span>${n}</span><small>${type}</small>`; bw.appendChild(b); });
  const st = ROOT.querySelector('.wm-stage'), ld = ROOT.querySelector('.wm-loading');
  const my = ++OPEN;
  if (!CACHE) {
    ld.classList.remove('hidden'); st.innerHTML = ''; ld.querySelector('b').textContent = 'Le cartographe dessine la carte…';
    let cv = null;
    try { cv = await paint(k => { if (my === OPEN) ld.querySelector('span').style.width = (k * 100) + '%'; }); }
    catch (e) { console.error(e); if (my === OPEN) ld.querySelector('b').textContent = '😵 Oups, la carte n’a pas pu être dessinée. Ferme et rouvre-la (C).'; return; }
    if (my !== OPEN || !cv) return;   // la carte a été rouverte entre-temps : c'est l'autre ouverture qui s'en charge
    ld.classList.add('hidden');
  }
  ld.classList.add('hidden');   // (la carte était peut-être déjà prête : le voile de chargement ne doit pas rester par-dessus)
  st.innerHTML = ''; st.appendChild(CACHE); st.insertAdjacentHTML('beforeend', svgOverlay(p));
  ROOT._lastK = null; ROOT._unpin();
  ROOT._fit();
  const me = playerSpot(p), vw = ROOT.querySelector('.wm-view');
  const center = () => { ROOT._fit(); if (!me) return; const z0 = p.mode === 'boat' ? 2.2 : 3.2, k = view.k * z0, [mx, my] = proj(me.x, me.z), cx = mx * k, cy = my * k; view.k = k; view.x = vw.clientWidth / 2 - cx; view.y = vw.clientHeight / 2 - cy; ROOT._apply(); const zl = ROOT.querySelector('.wm-zoom'); if (zl) zl.textContent = '×' + z0.toFixed(1); };
  center(); requestAnimationFrame(center);   // une 2e fois quand la fenêtre a sa taille définitive
}
