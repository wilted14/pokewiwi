/* =====================================================================
   STYLE PIXEL « VILLE POKÉMON »
   Textures en pixel art dessinées pixel par pixel (filtrage net, sans flou)
   et maisons façon jeux Pokémon : murs clairs en lattes, toit de tuiles
   coloré avec bordure, fenêtres carrées à cadre blanc, jardinières.
   Tout est original : seules les formes simples rappellent le genre.
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------- outils de dessin ---------- */
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const hex = (r, g, b) => `rgb(${r | 0},${g | 0},${b | 0})`;
function shade(c, k) { const o = new THREE.Color(c); return hex(Math.min(255, o.r * 255 * k), Math.min(255, o.g * 255 * k), Math.min(255, o.b * 255 * k)); }
const TEX = new Map();
/** texture pixel : dessinée en petit, affichée sans lissage (les pixels restent carrés et nets) */
export function pixTex(key, w, h, draw) {
  if (TEX.has(key)) return TEX.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
  seed = 7 + key.length * 131; draw(g, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapLinearFilter; t.anisotropy = 8; t.generateMipmaps = true;
  TEX.set(key, t); return t;
}
const px = (g, x, y, c, w = 1, h = 1) => { g.fillStyle = c; g.fillRect(x, y, w, h); };

/* ---------- textures ---------- */
/** mur en lattes horizontales (gris clair, teinté par la couleur du mur) */
export const sidingTex = () => pixTex('siding2', 32, 32, (g, W, H) => {
  // lattes claires : un liseré lumineux en haut, une fine ombre en bas
  for (let y = 0; y < H; y++) { const r = y % 8; const v = r === 0 ? 255 : r === 7 ? 206 : r === 6 ? 236 : 248; px(g, 0, y, hex(v, v, v), W, 1); }
  for (let i = 0; i < 14; i++) { const y = Math.floor(rnd() * 4) * 8 + 2 + Math.floor(rnd() * 3), x = Math.floor(rnd() * W); px(g, x, y, 'rgb(238,238,238)', 2 + Math.floor(rnd() * 4), 1); }
});
/** tuiles du toit (rangées décalées, arrondi au bas de chaque tuile) */
export const roofTex = () => pixTex('roof', 32, 32, (g, W, H) => {
  px(g, 0, 0, 'rgb(225,225,225)', W, H);
  for (let row = 0; row < 4; row++) {
    const y0 = row * 8, off = row % 2 ? 4 : 0;
    px(g, 0, y0, 'rgb(255,255,255)', W, 1); px(g, 0, y0 + 1, 'rgb(242,242,242)', W, 1);
    for (let x = -8; x < W; x += 8) {
      const X = x + off; px(g, X, y0, 'rgb(150,150,150)', 1, 7);          // séparation entre tuiles
      px(g, X + 1, y0 + 6, 'rgb(175,175,175)', 6, 1); px(g, X + 1, y0 + 7, 'rgb(120,120,120)', 6, 1);   // bas arrondi, ombré
      px(g, X + 2, y0 + 2, 'rgb(255,255,255)', 2, 1);                       // reflet
    }
  }
});
/** socle de pierre (gros blocs) */
export const stoneTex = () => pixTex('stone', 32, 32, (g, W, H) => {
  px(g, 0, 0, 'rgb(214,208,196)', W, H);
  for (let row = 0; row < 4; row++) { const y = row * 8, off = row % 2 ? 6 : 0; px(g, 0, y, 'rgb(150,144,134)', W, 1); for (let x = off; x < W + 12; x += 12) { px(g, x % W, y, 'rgb(150,144,134)', 1, 8); px(g, (x + 1) % W, y + 1, 'rgb(238,234,226)', 9, 1); } }
  for (let i = 0; i < 30; i++) px(g, Math.floor(rnd() * W), Math.floor(rnd() * H), 'rgba(140,130,120,.4)');
});
/** brique (cheminées) */
export const brickTex = () => pixTex('brick', 16, 16, (g, W, H) => {
  px(g, 0, 0, 'rgb(176,86,64)', W, H);
  for (let row = 0; row < 4; row++) { const y = row * 4, off = row % 2 ? 4 : 0; px(g, 0, y + 3, 'rgb(120,56,44)', W, 1); for (let x = off; x < W + 8; x += 8) { px(g, x % W, y, 'rgb(120,56,44)', 1, 3); px(g, (x + 1) % W, y, 'rgb(206,118,92)', 5, 1); } }
});
/** fenêtre carrée : cadre blanc, croisillon, vitre bleue avec reflet, rebord */
export const windowTex = () => pixTex('window', 16, 16, (g) => {
  px(g, 0, 0, '#f8f8f4', 16, 16);                    // cadre
  px(g, 0, 15, '#b8b2a6', 16, 1); px(g, 15, 0, '#d6d0c4', 1, 15);
  px(g, 2, 2, '#3f7fc4', 12, 11);                    // vitre
  px(g, 2, 2, '#2c5f9c', 12, 1); px(g, 2, 2, '#2c5f9c', 1, 11);
  for (let i = 0; i < 4; i++) px(g, 4 + i, 9 - i, '#a9dcff', 2, 1);   // reflet en biais
  px(g, 10, 4, '#cfeeff', 2, 1); px(g, 11, 5, '#cfeeff', 1, 1);
  px(g, 7, 2, '#f8f8f4', 2, 11); px(g, 2, 7, '#f8f8f4', 12, 2);      // croisillon
  px(g, 1, 13, '#e9e4da', 14, 2);                                     // rebord
});
/** fenêtre allumée la nuit / vitrine du Centre */
export const shopWindowTex = () => pixTex('shopwin', 32, 16, (g) => {
  px(g, 0, 0, '#f8f8f4', 32, 16); px(g, 0, 15, '#b8b2a6', 32, 1);
  px(g, 2, 2, '#5aa7e0', 28, 11); px(g, 2, 2, '#3c7fbc', 28, 1);
  for (let i = 0; i < 6; i++) px(g, 5 + i, 10 - i, '#c4e8ff', 2, 1);
  for (let i = 0; i < 6; i++) px(g, 17 + i, 10 - i, '#c4e8ff', 1, 1);
  px(g, 15, 2, '#f8f8f4', 2, 11);
});
/** porte en bois : panneaux, poignée dorée */
export const doorPixTex = () => pixTex('door', 16, 32, (g) => {
  px(g, 0, 0, '#8a5530', 16, 32);
  for (let x = 0; x < 16; x += 4) { px(g, x, 0, '#9e6438', 3, 32); px(g, x + 3, 0, '#6e4024', 1, 32); }
  for (const y of [3, 17]) { px(g, 2, y, '#6e4024', 12, 1); px(g, 2, y + 11, '#b47848', 12, 1); px(g, 2, y, '#6e4024', 1, 11); px(g, 13, y, '#b47848', 1, 11); }
  px(g, 12, 16, '#ffd84a', 2, 2); px(g, 12, 16, '#fff3a0', 1, 1);
});
/** jardinière fleurie */
export const flowerTex = () => pixTex('flowers', 16, 8, (g) => {
  px(g, 0, 0, '#3f8f3a', 16, 8);
  const cols = ['#ff5a7a', '#ffd84a', '#ffffff', '#ff8fc8', '#ff7a3a'];
  for (let i = 0; i < 14; i++) { const x = Math.floor(rnd() * 15), y = Math.floor(rnd() * 5); px(g, x, y, '#5cb54a', 2, 2); }
  for (let i = 0; i < 9; i++) { const x = Math.floor(rnd() * 14) + 1, y = Math.floor(rnd() * 4), c = cols[i % cols.length]; px(g, x, y, c, 1, 1); px(g, x - 1, y + 1, c); px(g, x + 1, y + 1, c); px(g, x, y + 2, c); px(g, x, y + 1, '#ffe14a'); }
});
/** auvent rayé */
export const awningTex = (c1, c2) => pixTex('awning' + c1 + c2, 16, 8, (g) => {
  for (let x = 0; x < 16; x++) px(g, x, 0, (x >> 2) % 2 ? c2 : c1, 1, 6);
  for (let x = 0; x < 16; x += 4) { px(g, x, 6, (x >> 2) % 2 ? c2 : c1, 3, 1); px(g, x + 1, 7, (x >> 2) % 2 ? c2 : c1, 1, 1); }
  px(g, 0, 0, 'rgba(255,255,255,.35)', 16, 1);
});
/** herbe en pixels (en niveaux de gris : multipliée par la couleur du terrain) */
export const grassPixTex = () => pixTex('grass2', 64, 64, (g, W, H) => {
  px(g, 0, 0, 'rgb(236,236,236)', W, H);
  for (let i = 0; i < 260; i++) { const x = Math.floor(rnd() * W), y = Math.floor(rnd() * H), v = 216 + Math.floor(rnd() * 18); px(g, x, y, hex(v, v, v), 1 + (rnd() < 0.3), 1); }
  for (let i = 0; i < 70; i++) {   // petites touffes : un « v » sombre surmonté d'un pixel clair
    const x = Math.floor(rnd() * (W - 3)), y = Math.floor(rnd() * (H - 3));
    px(g, x, y + 1, 'rgb(198,198,198)'); px(g, x + 2, y + 1, 'rgb(198,198,198)'); px(g, x + 1, y + 2, 'rgb(208,208,208)'); px(g, x + 1, y, 'rgb(255,255,255)');
  }
});

/* ---------- géométrie : boîte dont les textures gardent une taille fixe (pixels carrés) ---------- */
export function tiledBox(w, h, d, tile = 2) {
  const geo = new THREE.BoxGeometry(w, h, d), uv = geo.attributes.uv;
  const S = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];   // px, nx, py, ny, pz, nz
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * S[f][0] / tile, uv.getY(i) * S[f][1] / tile); }
  return geo;
}
const MATS = new Map();
export function pixMat(map, color = '#ffffff', o = {}) {
  const k = map.uuid + color + JSON.stringify(o); if (MATS.has(k)) return MATS.get(k);
  const m = new THREE.MeshStandardMaterial({ map, color, roughness: 0.85, ...o }); MATS.set(k, m); return m;
}
const plain = c => pixMat(pixTex('plain', 2, 2, g => px(g, 0, 0, '#fff', 2, 2)), c);

/* ---------- la maison ---------- */
const WALLS = ['#fff3d6', '#fbeccc', '#fff8e4', '#f2f0e8', '#ffeede', '#f7efd8'];
/**
 * Maison « ville Pokémon ». w × d modules de U, `floors` étages. Façade (porte) côté +z.
 * Même encombrement que l'ancienne maison : userData.size = { w, d, h, top }.
 */
export function pokeHouse(o = {}) {
  const U = o.U || 4.4, w = (o.w || 3) * U, d = (o.d || 2) * U, floors = o.floors || 2, H = floors * U, roof = o.roof || '#c0392b';
  seed = (o.seed || 1) * 977 + 13; const R = rnd;
  const wallC = o.wall || WALLS[(o.seed || 1) % WALLS.length], trimC = '#ffffff';
  const root = new THREE.Group(), parts = new THREE.Group(); root.add(parts);
  const add = (geo, m, x, y, z, ry = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.y = ry; parts.add(me); return me; };
  const glow = (map, c, k) => pixMat(map, c, { emissive: c, emissiveMap: map, emissiveIntensity: k });
  const wallM = glow(sidingTex(), wallC, 0.32), trimM = glow(pixTex('plain', 2, 2, g => px(g, 0, 0, '#fff', 2, 2)), trimC, 0.3), stoneM = pixMat(stoneTex(), '#ffffff'), roofM = glow(roofTex(), roof, 0.18), roofDark = plain(shade(roof, 0.55)), roofEdge = plain(shade(roof, 0.8));
  // murs, socle de pierre, bandeau entre les étages, poteaux d'angle
  add(tiledBox(w, H, d), wallM, 0, H / 2, 0);
  add(tiledBox(w + 0.3, 1.1, d + 0.3), stoneM, 0, 0.55, 0);
  for (let f = 1; f < floors; f++) add(tiledBox(w + 0.25, 0.35, d + 0.25), trimM, 0, f * U, 0);
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) add(tiledBox(0.45, H, 0.45), trimM, sx * (w / 2 + 0.02), H / 2, sz * (d / 2 + 0.02));
  // toit à deux pans (faîtage selon x), débord, bordure foncée et faîtière
  const ov = 0.9, rh = Math.min(6.5, d * 0.42), ang = Math.atan2(rh, d / 2), tn = Math.tan(ang), th = 0.38;
  const L = (d / 2 + ov) / Math.cos(ang), yEave = H - ov * tn;
  for (const s of [-1, 1]) {
    // pan de toit : du faîtage (z = 0) jusqu'au débord (z = ±(d/2 + ov)), posé sur la pente
    const r = add(tiledBox(w + 2 * ov, th, L, 2), roofM, 0, 0, 0); r.rotation.x = s * ang;
    r.position.set(0, (H + rh + yEave) / 2 + Math.cos(ang) * th / 2, s * (d / 2 + ov) / 2 + s * Math.sin(ang) * th / 2);
    add(tiledBox(w + 2 * ov + 0.1, 0.34, 0.34), roofDark, 0, yEave + 0.05, s * (d / 2 + ov));   // bordure basse
  }
  add(tiledBox(w + 2 * ov + 0.2, 0.42, 0.7), roofEdge, 0, H + rh + 0.12, 0);   // faîtière
  // pignons (triangles de mur) avec petite fenêtre ronde
  const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]), tg = new THREE.ShapeGeometry(tri);
  { const uv = tg.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); }
  for (const s of [-1, 1]) add(tg, wallM, s * (w / 2 + 0.01), H, 0, s * Math.PI / 2);
  // fenêtres : une par module et par étage, sur les quatre faces (sauf la porte), quelques jardinières
  const winM = pixMat(windowTex(), '#ffffff', { emissive: '#000000' }), flowerM = pixMat(flowerTex()), boxM = plain('#8a5a34');
  const winG = new THREE.PlaneGeometry(2.2, 2.2), boxG = tiledBox(2.3, 0.34, 0.42), flG = new THREE.PlaneGeometry(2.25, 0.55);
  const cols = Math.round(w / U), rows = Math.round(d / U), doorI = o.doorAt ?? Math.floor(cols / 2);
  let winId = 0;
  const putWin = (x, y, z, ry, flowers) => {
    // chaque fenêtre (et sa jardinière) reste un objet à part : on peut l'enlever si une bannière est accrochée devant
    const sx = Math.sin(ry), sz = Math.cos(ry), id = ++winId, tag = me => { me.userData.winPart = id; return me; };
    tag(add(winG, winM, x + sx * 0.04, y, z + sz * 0.04, ry));
    if (flowers) { tag(add(boxG, boxM, x + sx * 0.2, y - 1.22, z + sz * 0.2, ry)); tag(add(flG, flowerM, x + sx * 0.42, y - 0.97, z + sz * 0.42, ry)); }
  };
  for (let f = 0; f < floors; f++) {
    const y = f * U + U * 0.56;
    for (let i = 0; i < cols; i++) {
      const x = (i - (cols - 1) / 2) * U;
      if (!(f === 0 && Math.abs(i - doorI) < 0.5) && !(o.topSign && f === floors - 1 && floors > 1)) putWin(x, y, d / 2 + 0.01, 0, f > 0 || R() < 0.55);
      if (R() < 0.75) putWin(x, y, -d / 2 - 0.01, Math.PI, false);
    }
    for (let j = 0; j < rows; j++) { const z = (j - (rows - 1) / 2) * U; for (const s of [-1, 1]) if (R() < 0.7) putWin(s * (w / 2 + 0.01), y, z, s * Math.PI / 2, false); }
  }
  // auvent rayé au-dessus de la porte (couleur du toit)
  { const aw = add(new THREE.PlaneGeometry(3.6, 1.3), pixMat(awningTex(shade(roof, 1.05), '#ffffff'), '#ffffff', { side: THREE.DoubleSide }), (doorI - (cols - 1) / 2) * U, 4.25, d / 2 + 0.62, 0); aw.rotation.x = -0.55; }
  // cheminée en brique
  if (o.chimney !== false) add(tiledBox(1.1, 2.6, 1.1, 1), pixMat(brickTex()), w / 2 - 1.8, H + rh * 0.55, -d * 0.18);
  root.userData.size = { w, d, h: H + rh, top: H + rh + 0.35 };
  return root;
}
/** fusionne par matériau (quelques appels de dessin par maison) */
export function mergeByMat(root) {
  root.updateMatrixWorld(true); const by = new Map(), inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m4 = new THREE.Matrix4();
  const out = new THREE.Group(); out.userData = root.userData;
  root.traverse(o => { if (!o.isMesh) return; let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)); for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (o.userData.winPart) { const me = new THREE.Mesh(g, o.material); me.userData.winPart = o.userData.winPart; me.castShadow = me.receiveShadow = true; out.add(me); return; }
    if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g); });
  for (const [m, list] of by) { const geo = mergeGeometries(list, false); if (!geo) continue; const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; out.add(me); }
  return out;
}

/* ---------- sols des intérieurs en pixel art ---------- */
export const floorPix = {
  /** parquet : lattes décalées, liseré clair, joints sombres */
  bois: () => pixTex('f-bois2', 32, 32, (g, W, H) => {
    for (let row = 0; row < 8; row++) {
      const y = row * 4, off = (row * 11) % 16;
      for (let x = -16; x < W; x += 16) { const v = 128 + Math.floor(rnd() * 24); px(g, x + off, y, hex(v + 52, v + 4, v - 54), 16, 4); px(g, x + off, y, hex(v + 75, v + 30, v - 30), 16, 1); px(g, x + off, y + 3, hex(v + 10, v - 30, v - 80), 16, 1); px(g, x + off + 15, y, hex(v - 10, v - 46, v - 90), 1, 4); }
    }
  }),
  /** carrelage en damier avec petit relief */
  carreaux: (a = '#f4f1ea', b = '#e6dccb') => pixTex('f-car' + a + b, 32, 32, (g) => {
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const c = (x + y) % 2 ? a : b; px(g, x * 4, y * 4, c, 4, 4); px(g, x * 4, y * 4, shade(c, 1.06), 4, 1); px(g, x * 4, y * 4 + 3, shade(c, 0.9), 4, 1); }
  }),
  /** dallage de pierre */
  pierre: () => pixTex('f-pierre', 32, 32, (g, W, H) => {
    px(g, 0, 0, 'rgb(120,112,100)', W, H);
    for (let row = 0; row < 4; row++) for (let k = 0; k < 3; k++) { const x = k * 11 + (row % 2) * 5, y = row * 8, v = 140 + Math.floor(rnd() * 26); px(g, x % W, y + 1, hex(v, v - 6, v - 16), 10, 6); px(g, x % W, y + 1, hex(v + 22, v + 16, v + 4), 10, 1); }
  }),
};

/* ---------- l'Arène ---------- */
/**
 * Arène « façon Pokémon » : grand hall clair, socle de pierre, bandeau et toit arrondi (en voûte)
 * à la couleur du champion, porche d'entrée vitré qui avance. Façade côté +z.
 * Encombrement : 36 × 28 (z de -15 à +13) + porche jusqu'à z = 15,5.
 */
export function pokeGym(o = {}) {
  const roof = o.roof || '#d8302a', wallC = o.wall || '#f6eedc', w = 36, z0 = -15, z1 = 13, d = z1 - z0, zc = (z0 + z1) / 2, H = 16;
  const root = new THREE.Group(), parts = new THREE.Group(); root.add(parts);
  const add = (geo, m, x, y, z, ry = 0) => { const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.y = ry; parts.add(me); return me; };
  const glow = (map, c, k, extra = {}) => pixMat(map, c, { emissive: c, emissiveMap: map, emissiveIntensity: k, ...extra });
  const white = pixTex('plain', 2, 2, g => px(g, 0, 0, '#fff', 2, 2));
  const wallM = glow(sidingTex(), wallC, 0.3), bandM = glow(white, roof, 0.22), trimM = glow(white, '#ffffff', 0.3), darkM = plain(shade(roof, 0.55)), stoneM = pixMat(stoneTex());
  const roofM = glow(roofTex(), roof, 0.18, { side: THREE.DoubleSide });
  // hall : murs, socle de pierre, bandeau coloré en haut, poteaux d'angle
  add(tiledBox(w, H, d), wallM, 0, H / 2, zc);
  add(tiledBox(w + 0.4, 2.6, d + 0.4), stoneM, 0, 1.3, zc);
  add(tiledBox(w + 0.35, 1.6, d + 0.35), bandM, 0, H - 0.8, zc);
  for (const [sx, z] of [[-1, z0], [1, z0], [-1, z1], [1, z1]]) add(tiledBox(1.1, H + 0.2, 1.1), trimM, sx * w / 2, H / 2, z);
  // toit en voûte (demi-cylindre aplati) dont l'axe suit la profondeur
  const ov = 1.2, Rr = w / 2 + ov, k = 0.45, lift = k * Math.sqrt(Rr * Rr - (w / 2) ** 2), cy = H - lift, L = d + 2 * ov;
  const cyl = new THREE.CylinderGeometry(Rr, Rr, L, 40, 1, true, Math.PI / 2, Math.PI); cyl.rotateX(Math.PI / 2); cyl.scale(1, k, 1);
  { const uv = cyl.attributes.uv, arc = Math.PI * Rr * 0.72; for (let i = 0; i < uv.count; i++) { const u = uv.getX(i), v = uv.getY(i); uv.setXY(i, v * L / 2, u * arc / 2); } }
  add(cyl, roofM, 0, cy, zc);
  for (const s of [-1, 1]) add(tiledBox(0.5, 0.5, L, 2), darkM, s * Rr, cy + 0.1, zc);   // gouttières
  // pignons arrondis (mur) devant et derrière, avec liseré coloré
  const capShape = new THREE.Shape(); capShape.moveTo(-w / 2, 0);
  for (let i = 0; i <= 32; i++) { const x = -w / 2 + w * i / 32; capShape.lineTo(x, cy + k * Math.sqrt(Math.max(0, Rr * Rr - x * x)) - H); }
  capShape.lineTo(w / 2, 0); const capG = new THREE.ShapeGeometry(capShape);
  { const uv = capG.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 2, uv.getY(i) / 2); }
  add(capG, wallM, 0, H, z1 + 0.01); add(capG, wallM, 0, H, z0 - 0.01, Math.PI);
  // grandes fenêtres hautes sur les côtés et à l'arrière
  const winM = pixMat(windowTex()), winG = new THREE.PlaneGeometry(3.4, 3.4);
  for (let z = z0 + 5; z <= z1 - 4; z += 6.5) for (const s of [-1, 1]) add(winG, winM, s * (w / 2 + 0.03), 9.5, z, s * Math.PI / 2);
  for (let x = -12; x <= 12; x += 8) add(winG, winM, x, 9.5, z0 - 0.03, Math.PI);
  for (const s of [-1, 1]) add(winG, winM, s * 15.6, 9.5, z1 + 0.03);
  // porche d'entrée : colonnes, linteau coloré, vitrines de part et d'autre de la porte, petit toit
  const pz = 15.5, pd = pz - z1;
  for (const s of [-1, 1]) add(tiledBox(1.5, 11, 1.5), bandM, s * 7.6, 5.5, pz - 0.6);
  add(tiledBox(16.8, 3.4, pd + 0.3), bandM, 0, 9.4, z1 + pd / 2);
  add(tiledBox(17.6, 0.7, pd + 1.2), darkM, 0, 11.4, z1 + pd / 2 + 0.2);
  for (const s of [-1, 1]) { add(tiledBox(3.8, 7.7, pd), wallM, s * 5.0, 3.85, z1 + pd / 2); add(new THREE.PlaneGeometry(3.0, 5.0), pixMat(shopWindowTex()), s * 5.0, 3.7, pz + 0.02); }
  root.userData.size = { w, d, h: H, top: cy + k * Rr };
  return root;
}
