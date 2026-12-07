/* =====================================================================
   STYLE « MAQUETTE DOUCE » — essai sur Bourg-Pépère
   Objets modélisés à la main (et pas des pièces de kit) : formes arrondies,
   couleurs pastel accordées entre elles, ombrage doux, pas de contour noir.
   L'ancien décor reste construit à côté : on passe de l'un à l'autre
   dans les Options (« Style du village »).
   ===================================================================== */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { NATURE, lodTrees } from './nature.js';

export const VILLAGE = { style: 'nouveau', oldG: null, neoG: null, trees: [], queue: [], pairs: [], swaps: [] };   // swaps : fonctions (style) => void, pour ce qui change sans être doublé (sol, herbes)   // pairs : bâtiments dont on échange seulement le corps (arènes)

/** les deux versions du village vivent chacune dans son groupe */
export function villageGroups(parent) {
  if (!VILLAGE.oldG) {
    VILLAGE.oldG = new THREE.Group(); VILLAGE.oldG.name = 'village-ancien'; VILLAGE.oldG.userData.noCull = true;
    VILLAGE.neoG = new THREE.Group(); VILLAGE.neoG.name = 'village-nouveau'; VILLAGE.neoG.userData.noCull = true; VILLAGE.neoG.userData.noToon = true;
  }
  if (parent && VILLAGE.oldG.parent !== parent) parent.add(VILLAGE.oldG, VILLAGE.neoG);
  return VILLAGE;
}
export function setVillageStyle(s) {
  VILLAGE.style = s === 'ancien' ? 'ancien' : 'nouveau';
  if (VILLAGE.oldG) { VILLAGE.oldG.visible = VILLAGE.style === 'ancien'; VILLAGE.neoG.visible = VILLAGE.style !== 'ancien'; }
  for (const p of VILLAGE.pairs) { p.old.visible = VILLAGE.style === 'ancien'; p.neo.visible = VILLAGE.style !== 'ancien'; }
  for (const fn of VILLAGE.swaps) fn(VILLAGE.style);
}

/* ---------- herbe douce ---------- */
let grassTex = null;
/** texture du sol : grandes taches floues à peine marquées (multipliée par la couleur du terrain), filtrage lisse */
export function softGrassTex() {
  if (grassTex) return grassTex;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d');
  g.fillStyle = '#f2f2f2'; g.fillRect(0, 0, S, S);
  let a = 91; const r = () => (a = (a * 16807) % 2147483647) / 2147483647;
  const blob = (x, y, rad, v, al) => { for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) { const gr = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, rad); gr.addColorStop(0, `rgba(${v},${v},${v},${al})`); gr.addColorStop(1, `rgba(${v},${v},${v},0)`); g.fillStyle = gr; g.fillRect(x + dx - rad, y + dy - rad, rad * 2, rad * 2); } };
  for (let i = 0; i < 26; i++) blob(r() * S, r() * S, 30 + r() * 50, 255, 0.5);    // reflets clairs
  for (let i = 0; i < 22; i++) blob(r() * S, r() * S, 24 + r() * 40, 214, 0.35);   // creux un peu plus sombres
  for (let i = 0; i < 140; i++) blob(r() * S, r() * S, 3 + r() * 5, r() < 0.5 ? 255 : 222, 0.35);   // petites touffes floues
  grassTex = new THREE.CanvasTexture(c); grassTex.colorSpace = THREE.SRGBColorSpace; grassTex.wrapS = grassTex.wrapT = THREE.RepeatWrapping;
  grassTex.repeat.set(0.4, 0.4); grassTex.anisotropy = 8;   // une tache tous les ~20 m : on devine la matière sans voir de motif
  return grassTex;
}
/** copie d'une touffe d'herbe aux couleurs adoucies (moins saturées, plus claires, un soupçon de jaune) */
export function softenGeo(geo) {
  const out = geo.clone(), col = out.attributes.color, c = new THREE.Color(), hsl = {};
  for (let i = 0; i < col.count; i++) {
    c.fromBufferAttribute(col, i).getHSL(hsl);
    c.setHSL(hsl.h - 0.012, hsl.s * 0.74, Math.min(0.72, hsl.l * 0.85 + 0.09));
    col.setXYZ(i, c.r, c.g, c.b);
  }
  col.needsUpdate = true; return out;
}
/** les villes passées au nouveau style (coordonnées locales de la région) */
export const townAt = (lx, lz) => lz > 150 && lz < 380 && Math.abs(lx) < 140 ? 'bourg' : lz > -275 && lz < -95 && Math.abs(lx) < 135 ? 'galet' : lz > -865 && lz < -620 && lx > -45 && lx < 165 ? 'brume' : lx > -395 && lx < -225 && lz > -485 && lz < -305 ? 'eclair' : lx > -425 && lx < -300 && lz > -50 && lz < 60 ? 'mijot' : null;
export const inStyled = (lx, lz) => !!townAt(lx, lz);

/* ---------- matériaux (partagés) ---------- */
const MATS = new Map();
function M(c, o = {}) {
  const k = c + JSON.stringify(o); if (MATS.has(k)) return MATS.get(k);
  const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0, ...o }); MATS.set(k, m); return m;
}
const soft = (hex, k = 0.14) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#f1e4d2'), k).getHexString();   // un peu de crème dans chaque teinte

/* palette accordée : murs pastel, volets, fleurs */
const PAL = {
  // Bourg-Pépère : pastels frais, volets francs
  bourg: { walls: ['#f3d27a', '#f4bfa0', '#b9dcc6', '#cfc0e4', '#f6e6c6', '#acd0e8'], shutters: ['#2f8f8a', '#3a6ea5', '#4f8f4a', '#b5483a', '#2f8f8a', '#7a5aa8'] },
  // Galetville, « la ville au cœur de pierre » : enduits sable et terre cuite, chaînes d'angle en pierre, volets bois
  galet: { walls: ['#ecd3a6', '#f0c3a0', '#e6dcc8', '#dcc4a2', '#f3ddb6', '#e9c7ae'], shutters: ['#7a5a3a', '#3f6f7a', '#8a4a3a', '#5a7a4a', '#6a5a8a', '#3f6f7a'], quoins: '#cbbfae' },
  // Port-Brume : maisons de pêcheurs, bardage de bois peint (blanc, ciel, sable), volets marine et turquoise
  brume: { walls: ['#f4f1ea', '#cfe4ee', '#f1dcc0', '#e3eef2', '#bcd9e6', '#f6e3d3'], shutters: ['#2a75bb', '#1d4f7a', '#2f8f8a', '#c0392b', '#2a75bb', '#3a9bd0'], boards: true },
  // Mont-Éclair, la ville de l'électricité : enduits clairs et jaune soleil, volets anthracite, panneaux solaires et paratonnerre sur les toits
  eclair: { walls: ['#f2efe6', '#d9dde3', '#f5d76e', '#e8e2d4', '#c9d3dc', '#f0e0b0'], shutters: ['#2a2a38', '#e0b020', '#3a4a5c', '#c0392b', '#2a2a38', '#5c6b78'], solar: true },
  // Castelmijot, le village du cassoulet : « ville rose » en briques, tuiles de terre cuite, volets bleu pastel, saucisses au-dessus des portes
  mijot: { walls: ['#e8a98c', '#f0b9a0', '#e6b49a', '#f2c3a8', '#e9a690', '#f0bfa5'], shutters: ['#7fa8c9', '#6f9cc2', '#8db3d1', '#7fa8c9', '#5f8fb8', '#8db3d1'], roof: '#c8643c', bricks: true, sausages: true },
};
const TRIM = '#fbf6ec', STONE = '#d3c8b8', WOOD = '#a8744a', GLASS = '#8fc3e0';
const FLOWERS = ['#f27a9b', '#ffd25e', '#ff9a5a', '#c58be8', '#ffffff'];

/* ---------- outils de modelage ---------- */
const rbox = (w, h, d, r = 0.08) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.001, h / 2 - 0.001, d / 2 - 0.001));
function put(parent, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) {
  const me = new THREE.Mesh(geo, m); me.position.set(x, y, z); me.rotation.set(rx, ry, rz); parent.add(me); return me;
}
/** fusionne par matériau : une maison = une dizaine d'appels de dessin */
function bake(root) {
  root.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), m4 = new THREE.Matrix4(), by = new Map();
  root.traverse(o => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g);
  });
  const out = new THREE.Group(); out.userData = { ...root.userData, noToon: true };
  for (const [m, list] of by) { const geo = mergeGeometries(list, false); list.forEach(g => g.dispose()); if (!geo) continue; const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = !m.transparent; out.add(me); }
  return out;
}
function rnd(seed) { let a = seed * 9301 + 49297; return () => { a = (a * 9301 + 49297) % 233280; return a / 233280; }; }

/* =====================================================================
   LA MAISON
   même encombrement que l'ancienne (w × d modules de U, `floors` étages, façade côté +z)
   o.door : dessiner une porte (sinon c'est la vraie porte animée du jeu qui s'y place)
   o.skipWin(x, y, z, ry) : vrai si une bannière est accrochée là (on n'y met pas de fenêtre)
   ===================================================================== */
export function cozyHouse(o = {}) {
  const U = o.U || 4.4, w = (o.w || 3) * U, d = (o.d || 2) * U, floors = o.floors || 2, H = floors * U, seed = o.seed || 1, R = rnd(seed);
  const P = PAL[o.town] || PAL.bourg, pal = seed % P.walls.length, shutC = o.neoShutter || P.shutters[pal];
  const wallM = M(o.neoWall || P.walls[pal], { roughness: 0.9 }), trimM = M(TRIM, { roughness: 0.7 }), stoneM = M(STONE, { roughness: 0.95 });
  const shutM = M(shutC, { roughness: 0.6 }), roofC = soft((o.neoWall ? o.roof : P.roof || o.roof) || '#c0392b'), roofM = M(roofC, { roughness: 0.75 });   // Centre, Boutique, Labo (neoWall) : on garde leur couleur de toit
  const roofDark = M('#' + new THREE.Color(roofC).multiplyScalar(0.72).getHexString(), { roughness: 0.75 });
  const glassM = M(GLASS, { roughness: 0.15, metalness: 0.1, emissive: '#ffcf80', emissiveIntensity: 0 }), woodM = M(WOOD), leafM = M('#6fb35a', { roughness: 0.9, flatShading: true });
  const root = new THREE.Group();

  // socle, murs aux arêtes adoucies, bandeaux et pilastres d'angle
  put(root, rbox(w + 0.5, 2.0, d + 0.5, 0.18), stoneM, 0, -0.85, 0);   // socle : ne dépasse pas de la zone où l’on ne peut pas marcher (0,5 m autour des murs)
  put(root, rbox(w, H, d, 0.22), wallM, 0, H / 2, 0);
  if (P.bricks) {   // briques : une assise tous les 35 cm, joints clairs
    const jm = M('#' + new THREE.Color(o.neoWall || P.walls[pal]).lerp(new THREE.Color('#fff4e6'), 0.45).getHexString(), { roughness: 0.95 });
    for (let y = 0.75; y < H - 0.3; y += 0.35) { put(root, new THREE.BoxGeometry(w - 0.1, 0.04, d + 0.04), jm, 0, y, 0); put(root, new THREE.BoxGeometry(w + 0.04, 0.04, d - 0.1), jm, 0, y, 0); }
  }
  if (P.boards) {   // bardage : lames de bois horizontales tout autour (un trait plus sombre tous les 50 cm)
    const bm = M('#' + new THREE.Color(o.neoWall || P.walls[pal]).multiplyScalar(0.86).getHexString(), { roughness: 0.9 });
    for (let y = 0.9; y < H - 0.35; y += 0.5) { put(root, new THREE.BoxGeometry(w - 0.1, 0.06, d + 0.05), bm, 0, y, 0); put(root, new THREE.BoxGeometry(w + 0.05, 0.06, d - 0.1), bm, 0, y, 0); }
  }
  for (let f = 1; f < floors; f++) put(root, rbox(w + 0.3, 0.32, d + 0.3, 0.1), trimM, 0, f * U, 0);
  put(root, rbox(w + 0.5, 0.45, d + 0.5, 0.12), trimM, 0, H - 0.1, 0);   // corniche
  if (P.quoins) {   // chaînes d'angle : pierres de taille alternées, une longue une courte
    const qm = M(P.quoins, { roughness: 0.95 });
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) for (let k = 0, y = 0.45; y < H - 0.3; k++, y += 0.78) { const lw = k % 2 ? 0.75 : 1.15, lz2 = k % 2 ? 1.15 : 0.75; put(root, rbox(lw, 0.7, lz2, 0.1), qm, sx * (w / 2 - lw / 2 + 0.12), y, sz * (d / 2 - lz2 / 2 + 0.12)); }
  } else for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(root, rbox(0.55, H, 0.55, 0.12), trimM, sx * (w / 2 - 0.12), H / 2, sz * (d / 2 - 0.12));

  // toit à deux pans (faîtage selon x) : tuiles arrondies, débord, faîtière ronde
  const ov = 0.8, rh = Math.min(6, d * 0.44), ang = Math.atan2(rh, d / 2), th = 0.42, L = (d / 2 + ov) / Math.cos(ang), yEave = H - ov * Math.tan(ang);
  for (const s of [-1, 1]) {
    const r = put(root, rbox(w + 2 * ov, th, L, 0.14), roofM, 0, (H + rh + yEave) / 2 + Math.cos(ang) * th / 2, s * (d / 2 + ov) / 2 + s * Math.sin(ang) * th / 2); r.rotation.x = s * ang;
    // rangées de tuiles : de légers bourrelets parallèles au faîtage
    for (let k = 1; k <= 3; k++) { const t = k / 4, y = lerp(H + rh, yEave, t), z = s * (d / 2 + ov) * t; const row = put(root, new THREE.CylinderGeometry(0.11, 0.11, w + 2 * ov - 0.2, 8), roofDark, 0, y + Math.cos(ang) * (th + 0.02), z + s * Math.sin(ang) * (th + 0.02)); row.rotation.z = Math.PI / 2; }
  }
  { const ridge = put(root, new THREE.CylinderGeometry(0.3, 0.3, w + 2 * ov + 0.1, 12), roofDark, 0, H + rh + 0.32, 0); ridge.rotation.z = Math.PI / 2; }
  if (P.solar) {
    // panneaux solaires posés sur le pan de toit côté rue (cadre alu, cellules bleu nuit, quadrillage)
    const cell = M('#1f3558', { roughness: 0.25, metalness: 0.4 }), alu = M('#c9ced6', { roughness: 0.4, metalness: 0.5 });
    const n = Math.max(1, Math.round(w / U) - 1), pw = Math.min(3.2, (w - 1.5) / n - 0.4), pl = L * 0.5, t = 0.5;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * (pw + 0.4), pan = new THREE.Group(); root.add(pan);
      pan.position.set(x, lerp(H + rh, yEave, t) + Math.cos(ang) * (th + 0.2), (d / 2 + ov) * t + Math.sin(ang) * (th + 0.2)); pan.rotation.x = ang;
      put(pan, rbox(pw + 0.16, 0.1, pl + 0.16, 0.03), alu, 0, 0, 0);
      put(pan, new THREE.BoxGeometry(pw, 0.06, pl), cell, 0, 0.05, 0);
      for (let k = 1; k < 3; k++) put(pan, new THREE.BoxGeometry(0.04, 0.07, pl), alu, -pw / 2 + k * pw / 3, 0.06, 0);
      for (let k = 1; k < 4; k++) put(pan, new THREE.BoxGeometry(pw, 0.07, 0.04), alu, 0, 0.06, -pl / 2 + k * pl / 4);
    }
    // paratonnerre au bout du faîtage
    const iron = M('#3a4048', { roughness: 0.4, metalness: 0.6 });
    put(root, new THREE.CylinderGeometry(0.05, 0.07, 2.4, 6), iron, -w / 2 + 0.6, H + rh + 1.5, 0);
    put(root, new THREE.SphereGeometry(0.16, 10, 8), M('#e0b020', { roughness: 0.3, metalness: 0.6 }), -w / 2 + 0.6, H + rh + 2.75, 0);
  }
  // pignons (triangles de mur) avec un œil-de-bœuf
  { const tri = new THREE.Shape([new THREE.Vector2(-d / 2, 0), new THREE.Vector2(d / 2, 0), new THREE.Vector2(0, rh)]);
    const g = new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false }); g.translate(0, 0, -0.15);
    for (const s of [-1, 1]) {
      put(root, g, wallM, s * (w / 2 - 0.15), H, 0, 0, Math.PI / 2);
      const x = s * (w / 2 + 0.02), y = H + rh * 0.38;
      put(root, new THREE.TorusGeometry(0.62, 0.12, 8, 20), trimM, x, y, 0, 0, Math.PI / 2);
      put(root, new THREE.CylinderGeometry(0.55, 0.55, 0.1, 20), glassM, x - s * 0.02, y, 0, 0, 0, Math.PI / 2);
    } }
  // cheminée en briques
  put(root, rbox(1.2, 3.2, 1.2, 0.1), M('#c26b52'), w / 2 - 1.8, H + rh * 0.42, -d * 0.2);
  put(root, rbox(1.5, 0.28, 1.5, 0.08), M('#8f949c'), w / 2 - 1.8, H + rh * 0.42 + 1.7, -d * 0.2);

  // fenêtres : cadre blanc, croisillon, appui, volets, jardinière fleurie
  const win = (x, y, z, ry, opt = {}) => {
    if (o.skipWin && o.skipWin(x, y, z, ry)) return;
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g);
    const W = opt.w || 1.9, Hh = opt.h || 2.3;
    put(g, new THREE.BoxGeometry(W - 0.3, Hh - 0.3, 0.06), glassM, 0, 0, 0.04);
    for (const sx of [-1, 1]) put(g, rbox(0.2, Hh, 0.26, 0.05), trimM, sx * (W / 2 - 0.1), 0, 0.12);
    for (const sy of [-1, 1]) put(g, rbox(W, 0.2, 0.26, 0.05), trimM, 0, sy * (Hh / 2 - 0.1), 0.12);
    put(g, new THREE.BoxGeometry(0.1, Hh - 0.3, 0.1), trimM, 0, 0, 0.1); put(g, new THREE.BoxGeometry(W - 0.3, 0.1, 0.1), trimM, 0, 0.15, 0.1);
    put(g, rbox(W + 0.35, 0.18, 0.5, 0.06), trimM, 0, -Hh / 2 - 0.05, 0.22);
    if (opt.shutters) for (const sx of [-1, 1]) {
      const sh = put(g, rbox(W * 0.46, Hh - 0.05, 0.12, 0.04), shutM, sx * (W / 2 + W * 0.25 + 0.06), 0, 0.08);
      for (let k = -2; k <= 2; k++) put(sh, new THREE.BoxGeometry(W * 0.36, 0.05, 0.04), M('#' + new THREE.Color(shutC).multiplyScalar(0.8).getHexString()), 0, k * 0.36, 0.07);
    }
    if (opt.flowers) {
      put(g, rbox(W + 0.1, 0.42, 0.5, 0.08), woodM, 0, -Hh / 2 - 0.32, 0.36);
      for (let i = 0; i < 7; i++) { const fx = -W / 2 + 0.2 + i * (W - 0.4) / 6;
        put(g, new THREE.IcosahedronGeometry(0.2, 0), leafM, fx, -Hh / 2 - 0.02, 0.36 + (i % 2 ? 0.08 : -0.06));
        put(g, new THREE.IcosahedronGeometry(0.14, 1), M(FLOWERS[(R() * FLOWERS.length) | 0], { roughness: 0.7 }), fx + 0.05, -Hh / 2 + 0.16, 0.42); }
    }
  };
  const cols = Math.round(w / U), rows = Math.round(d / U);
  const balcony = floors > 1 && cols >= 3 && seed % 2 === 1 && !o.topSign && !(o.skipWin && (o.skipWin(-1.8, (floors - 1) * U + 1, d / 2) || o.skipWin(1.8, (floors - 1) * U + 1, d / 2)));   // pas de balcon coincé entre deux bannières
  for (let f = 0; f < floors; f++) {
    const y = f * U + U * 0.55;
    for (let i = 0; i < cols; i++) {
      let x = (i - (cols - 1) / 2) * U;
      const narrow = f === 0 && cols % 2 === 0;   // façade étroite : petites fenêtres sans volets de part et d’autre de la porte
      if (f === 0 && Math.abs(x) < 2.4) { if (narrow) x = Math.sign(x) * (w / 2 - 1.4); else continue; }   // la porte est au milieu
      const mid = Math.abs(x) < 0.1;
      if (balcony && f === floors - 1 && mid) win(x, y - 0.25, d / 2, 0, { h: 2.9, shutters: true });   // porte-fenêtre du balcon
      else if (!(o.topSign && f === floors - 1 && floors > 1)) win(x, y, d / 2, 0, { w: narrow ? 1.5 : 1.9, shutters: !narrow, flowers: f > 0 || R() < 0.5 });
      if (R() < 0.7) win(x, y, -d / 2, Math.PI, { shutters: R() < 0.5 });
    }
    for (let j = 0; j < rows; j++) { const z = (j - (rows - 1) / 2) * U; for (const s of [-1, 1]) if (R() < 0.65) win(s * w / 2, y, z, s * Math.PI / 2, { shutters: true }); }
  }
  // balcon : dalle, garde-corps à barreaux, deux pots de fleurs
  if (balcony) {
    const y = (floors - 1) * U, z = d / 2 + 0.7;
    put(root, rbox(3.6, 0.26, 1.4, 0.08), trimM, 0, y - 0.05, z);
    put(root, rbox(3.6, 0.12, 0.12, 0.04), trimM, 0, y + 1.0, z + 0.62);
    for (const sx of [-1, 1]) put(root, rbox(0.12, 0.12, 1.3, 0.04), trimM, sx * 1.74, y + 1.0, z);
    for (let k = 0; k <= 10; k++) put(root, new THREE.CylinderGeometry(0.04, 0.04, 1.0, 6), M('#2f3a40', { roughness: 0.5 }), -1.74 + k * 0.348, y + 0.5, z + 0.62);
    for (const sx of [-1, 1]) { put(root, new THREE.CylinderGeometry(0.28, 0.22, 0.45, 10), M('#c26b52'), sx * 1.3, y + 0.32, z); put(root, new THREE.IcosahedronGeometry(0.42, 1), leafM, sx * 1.3, y + 0.8, z); put(root, new THREE.IcosahedronGeometry(0.16, 1), M(FLOWERS[0]), sx * 1.3 + 0.15, y + 1.05, z + 0.15); }
  }
  // porte d'entrée (si le jeu n'en pose pas une animée), auvent, applique
  const dz = d / 2;
  if (o.door) {
    put(root, rbox(2.1, 3.3, 0.2, 0.06), shutM, 0, 1.75, dz + 0.06);
    for (const sx of [-1, 1]) put(root, rbox(0.25, 3.6, 0.3, 0.06), trimM, sx * 1.15, 1.8, dz + 0.1);
    put(root, rbox(2.6, 0.25, 0.3, 0.06), trimM, 0, 3.6, dz + 0.1);
    put(root, new THREE.SphereGeometry(0.1, 10, 8), M('#e8c25a', { metalness: 0.6, roughness: 0.3 }), 0.7, 1.7, dz + 0.22);
    put(root, rbox(2.6, 0.3, 1.2, 0.08), stoneM, 0, 0.15, dz + 0.6);
  }
  { const aw = put(root, rbox(3.4, 0.2, 1.6, 0.08), roofM, 0, 4.15, dz + 0.75); aw.rotation.x = 0.32;
    for (const sx of [-1, 1]) { const br = put(root, new THREE.BoxGeometry(0.1, 0.1, 1.3), trimM, sx * 1.4, 3.75, dz + 0.6); br.rotation.x = -0.6; } }
  if (P.sausages) {
    const rope = M('#e8d9b8'), saus = M('#9a3b24', { roughness: 0.55 }), ham = M('#c46a4a', { roughness: 0.6 });
    const cord = put(root, new THREE.CylinderGeometry(0.03, 0.03, 3.0, 5), rope, 0, 3.86, dz + 1.38); cord.rotation.z = Math.PI / 2;
    for (let k = 0; k < 6; k++) { const x = -1.25 + k * 0.5, s = put(root, new THREE.CapsuleGeometry(k % 3 === 1 ? 0.16 : 0.11, k % 3 === 1 ? 0.32 : 0.5, 4, 8), k % 3 === 1 ? ham : saus, x, k % 3 === 1 ? 3.52 : 3.48, dz + 1.38); s.rotation.z = (k % 2 ? 0.08 : -0.08); }
  }
  { const lx = cols % 2 === 0 ? 1.88 : o.door ? 1.75 : 2.15;
    const iron = M('#2f3a40', { roughness: 0.5 });   // applique : potence, lanterne vitrée, chapeau
    put(root, new THREE.BoxGeometry(0.08, 0.08, 0.42), iron, lx, 3.5, dz + 0.2);
    put(root, new THREE.CylinderGeometry(0.17, 0.13, 0.42, 6), M('#fff1c4', { emissive: '#ffcf70', emissiveIntensity: 0.9 }), lx, 3.1, dz + 0.42);
    put(root, new THREE.ConeGeometry(0.27, 0.22, 6), iron, lx, 3.42, dz + 0.42);
    put(root, new THREE.CylinderGeometry(0.15, 0.1, 0.1, 6), iron, lx, 2.85, dz + 0.42); }
  // petit massif au pied de la façade
  for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
    const x = sx * (2.0 + i * 0.6 + R() * 0.2); if (Math.abs(x) > w / 2 - 0.4) continue;
    put(root, new THREE.IcosahedronGeometry(0.26 + R() * 0.06, 1), leafM, x, 0.3, dz + 0.2);   // collé au mur : on ne marche pas dedans
    if (R() < 0.7) put(root, new THREE.IcosahedronGeometry(0.12, 1), M(FLOWERS[(R() * FLOWERS.length) | 0]), x + 0.1, 0.56, dz + 0.32);
  }
  const out = bake(root);
  out.userData.size = { w, d, h: H + rh, top: H + rh + 0.4 };
  return out;
}
const lerp = (a, b, t) => a + (b - a) * t;

/* =====================================================================
   LE LAMPADAIRE : socle mouluré, fût fin, lanterne vitrée à six pans, chapeau pointu
   ===================================================================== */
let LAMP = null;
export function cozyLamp() {
  if (!LAMP) {
    const r = new THREE.Group(), iron = M('#2f3a40', { roughness: 0.45, metalness: 0.3 }), gold = M('#d9b45a', { roughness: 0.35, metalness: 0.5 });
    put(r, new THREE.CylinderGeometry(0.42, 0.55, 0.5, 8), iron, 0, 0.25, 0);
    put(r, new THREE.CylinderGeometry(0.26, 0.38, 0.6, 8), iron, 0, 0.8, 0);
    put(r, new THREE.CylinderGeometry(0.09, 0.12, 3.0, 8), iron, 0, 2.6, 0);
    put(r, new THREE.TorusGeometry(0.15, 0.04, 6, 12), gold, 0, 1.5, 0, Math.PI / 2);
    put(r, new THREE.TorusGeometry(0.15, 0.04, 6, 12), gold, 0, 3.9, 0, Math.PI / 2);
    put(r, new THREE.CylinderGeometry(0.34, 0.2, 0.22, 6), iron, 0, 4.15, 0);
    put(r, new THREE.CylinderGeometry(0.4, 0.3, 0.9, 6), M('#fff1c4', { emissive: '#ffcf70', emissiveIntensity: 1.4, roughness: 0.3 }), 0, 4.7, 0);
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; put(r, new THREE.BoxGeometry(0.05, 0.95, 0.05), iron, Math.cos(a) * 0.37, 4.7, Math.sin(a) * 0.37); }
    put(r, new THREE.ConeGeometry(0.62, 0.7, 6), iron, 0, 5.5, 0);
    put(r, new THREE.SphereGeometry(0.1, 10, 8), gold, 0, 5.95, 0);
    LAMP = bake(r);
  }
  return LAMP.clone();
}

/* =====================================================================
   LES ARBRES : tronc qui se divise, houppier en boules facettées ;
   certains sont en fleurs (rose) ou dorés, comme dans un jardin entretenu
   ===================================================================== */
function paint(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function treeGeo(kind) {
  const R = rnd(11 + kind * 7), parts = [], bark = '#8a5a3c';
  const leaf = [['#7fbf5f', '#6aa94f', '#8fcd6a'], ['#7fbf5f', '#6aa94f', '#f4a3bf'], ['#a9cf5a', '#93bd4c', '#f2cf63'], ['#5f9e55', '#6fae5c', '#86c06a']][kind];
  const trunk = new THREE.CylinderGeometry(0.26, 0.42, 3.4, 7).translate(0, 1.7, 0); parts.push(paint(trunk.toNonIndexed(), bark));
  for (const s of [-1, 1]) { const b = new THREE.CylinderGeometry(0.1, 0.17, 1.6, 6); b.rotateZ(s * 0.7); b.translate(s * 0.5, 3.4, 0); parts.push(paint(b.toNonIndexed(), bark)); }
  const blobs = kind === 3 ? [[0, 5.2, 0, 2.0], [0, 6.9, 0, 1.5], [0, 8.2, 0, 1.0]] : [[0, 5.3, 0, 2.1], [1.4, 4.7, 0.5, 1.5], [-1.3, 4.8, -0.4, 1.55], [0.3, 4.9, -1.4, 1.4], [-0.3, 6.5, 0.4, 1.5], [0.4, 4.6, 1.4, 1.3]];
  blobs.forEach(([x, y, z, r], i) => {
    const g = new THREE.IcosahedronGeometry(r, 1); g.scale(1, 0.88, 1); g.translate(x, y, z);
    parts.push(paint(g.toNonIndexed(), leaf[i === 4 && kind ? 2 : i % 2]));
    if (kind === 1 || kind === 2) for (let k = 0; k < 3; k++) { const a = R() * Math.PI * 2, e = R() * 1.2 - 0.3; const f = new THREE.IcosahedronGeometry(0.32, 0).translate(x + Math.cos(a) * r * 0.9, y + e, z + Math.sin(a) * r * 0.9); parts.push(paint(f.toNonIndexed(), leaf[2])); }
  });
  const g = mergeGeometries(parts.map(p => { for (const n of Object.keys(p.attributes)) if (!['position', 'normal', 'color'].includes(n)) p.deleteAttribute(n); return p; }));
  g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
const TREE_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, flatShading: true });
/** VILLAGE.trees = [[x, y, z, ry, s], …] → quatre variantes en instances */
export function buildCozyTrees(parent) {
  // arbres réalistes du pack « Gravel Rally » (deni_spa, CC-BY) : charmes, bouleaux, hêtres… ; jeunes arbres dans les bacs.
  // Par carrés de 120 m : arbres détaillés de près, imposteurs (3 plans croisés) au loin — VILLAGE.treeLods, géré par cullChunks
  const names = ['GR_Hornbeam', 'GR_Birch', 'GR_Beech', 'GR_Oak', 'GR_Fruit_tree', 'GR_Hornbeam'].filter(n => NATURE[n]);
  if (names.length) {
    const m4 = () => new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    lodTrees(parent, VILLAGE.trees.map(([x, y, z, ry, s], i) => {
      const n = s < 0.7 ? (NATURE.GR_Sapling ? 'GR_Sapling' : 'GR_Fruit_tree') : names[(((i * 7 + (x | 0)) % names.length) + names.length) % names.length], k = 9 / NATURE[n].h;   // même hauteur que les anciens arbres (≈ 9 m × s)
      e.set(0, ry, 0); q.setFromEuler(e); v.set(x, y, z); sc.setScalar(s * k); return { name: n, m: m4().compose(v, q, sc) };
    }), { noToon: true });
    return;
  }

  const by = [[], [], [], []];
  VILLAGE.trees.forEach((t, i) => by[(i * 7 + (t[0] | 0)) % 10 < 5 ? 0 : (i * 7 + (t[0] | 0)) % 10 < 7 ? 3 : (i % 2 ? 1 : 2)].push(t));
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
  by.forEach((list, kind) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(treeGeo(kind), TREE_MAT, list.length);
    list.forEach(([x, y, z, ry, s], i) => { e.set(0, ry, 0); q.setFromEuler(e); v.set(x, y, z); sc.setScalar(s); im.setMatrixAt(i, m4.compose(v, q, sc)); });
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.userData.noToon = true; parent.add(im);
  });
}

/* =====================================================================
   L'ARÈNE : grand hall à voûte, même plan que l'ancienne (36 × 28, porche à z = 15,5)
   Le décor de chaque arène (bannières, braseros, bassins, bobines, barbecues…) reste celui du jeu ;
   on ne change que le bâtiment.
   ===================================================================== */
const GYM_WALL = { roche: '#f1e2c6', eau: '#e8f3f8', elec: '#f4f2ea', feu: '#f7e3cc' };
const GYM_GLOW = { roche: '#ffcf80', eau: '#7fd8ff', elec: '#fff07a', feu: '#ff9a50' };
export function cozyGym(theme = 'roche', roof = '#d8302a') {
  const w = 36, z0 = -15, z1 = 13, d = z1 - z0, zc = (z0 + z1) / 2, H = 16;
  const roofC = soft(roof, 0.1), wallM = M(GYM_WALL[theme] || '#f4efe6', { roughness: 0.9 }), trimM = M(TRIM, { roughness: 0.7 }), stoneM = M('#cfc4b2', { roughness: 0.95 });
  const roofM = M(roofC, { roughness: 0.6, side: THREE.DoubleSide }), roofDark = M('#' + new THREE.Color(roofC).multiplyScalar(0.7).getHexString(), { roughness: 0.6 });
  const glassM = M(GLASS, { roughness: 0.15, metalness: 0.1, emissive: GYM_GLOW[theme] || '#ffcf80', emissiveIntensity: 0.18 });
  const root = new THREE.Group();
  // socle, murs, soubassement de pierre, bandeau à la couleur du Champion, pilastres d'angle
  put(root, rbox(w + 1, 2.0, 32, 0.25), stoneM, 0, -0.85, 0);
  put(root, rbox(w, H, d, 0.4), wallM, 0, H / 2, zc);
  put(root, rbox(w + 0.5, 2.6, d + 0.5, 0.2), stoneM, 0, 1.3, zc);
  put(root, rbox(w + 0.4, 1.5, d + 0.4, 0.15), M(roofC, { roughness: 0.6 }), 0, H - 0.75, zc);
  for (const [sx, z] of [[-1, z0], [1, z0], [-1, z1], [1, z1]]) { put(root, rbox(1.4, H + 0.3, 1.4, 0.2), trimM, sx * w / 2, H / 2, z); put(root, rbox(1.8, 0.5, 1.8, 0.12), trimM, sx * w / 2, H + 0.35, z); }
  // voûte : demi-cylindre aplati, nervures plus sombres, gouttières
  const ov = 1.2, Rr = w / 2 + ov, k = 0.45, lift = k * Math.sqrt(Rr * Rr - (w / 2) ** 2), cy = H - lift, L = d + 2 * ov;
  const arch = (r, len) => { const g = new THREE.CylinderGeometry(r, r, len, 56, 1, true, Math.PI / 2, Math.PI); g.rotateX(Math.PI / 2); g.scale(1, k, 1); return g; };
  put(root, arch(Rr, L), roofM, 0, cy, zc);
  for (let z = z0 - ov + 0.4; z <= z1 + ov - 0.3; z += (L - 0.8) / 5) put(root, arch(Rr + 0.14, 0.55), M(roofDark.color.getStyle(), { roughness: 0.6, side: THREE.DoubleSide }), 0, cy, z);
  for (const s of [-1, 1]) put(root, rbox(0.6, 0.6, L + 0.2, 0.2), roofDark, s * Rr, cy + 0.1, zc);
  // pignons arrondis (avec un peu d'épaisseur)
  const cap = new THREE.Shape(); cap.moveTo(-w / 2, 0);
  for (let i = 0; i <= 40; i++) { const x = -w / 2 + w * i / 40; cap.lineTo(x, cy + k * Math.sqrt(Math.max(0, Rr * Rr - x * x)) - H); }
  cap.lineTo(w / 2, 0);
  const capG = new THREE.ExtrudeGeometry(cap, { depth: 0.4, bevelEnabled: false });
  put(root, capG, wallM, 0, H, z1 - 0.38); put(root, capG, wallM, 0, H, z0 - 0.02);
  // fenêtres en plein cintre : vitrage, arc et montants blancs, appui
  const archWin = (x, y, z, ry) => {
    const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; root.add(g);
    put(g, new THREE.BoxGeometry(2.8, 4, 0.08), glassM, 0, 0, 0.02);
    put(g, new THREE.CircleGeometry(1.4, 20, 0, Math.PI), glassM, 0, 2, 0.07);
    put(g, new THREE.TorusGeometry(1.55, 0.18, 6, 20, Math.PI), trimM, 0, 2, 0.14);
    for (const sx of [-1, 1]) put(g, rbox(0.32, 4.1, 0.36, 0.06), trimM, sx * 1.55, 0, 0.14);
    put(g, new THREE.BoxGeometry(0.12, 5.3, 0.12), trimM, 0, 0.6, 0.12); put(g, new THREE.BoxGeometry(2.8, 0.12, 0.12), trimM, 0, 0.6, 0.12);
    put(g, rbox(3.7, 0.25, 0.6, 0.08), trimM, 0, -2.1, 0.25);
  };
  for (const z of [-10, -3.5, 3]) for (const s of [-1, 1]) archWin(s * (w / 2 + 0.02), 8.6, z, s * Math.PI / 2);
  for (const x of [-12, -4, 4, 12]) archWin(x, 8.6, z0 - 0.02, Math.PI);
  for (const s of [-1, 1]) archWin(s * 15.2, 8.6, z1 + 0.02, 0);
  // rosace sur le pignon arrière
  put(root, new THREE.TorusGeometry(2.3, 0.25, 8, 28), trimM, 0, H + 2.4, z0 - 0.45);
  put(root, new THREE.CircleGeometry(2.1, 28), glassM, 0, H + 2.4, z0 - 0.42, 0, Math.PI, 0);
  // porche : colonnes blanches à chapiteau coloré, linteau (l'enseigne s'y accroche), corniche, vitrines
  const pz = 15.5, pd = pz - z1;
  for (const s of [-1, 1]) {
    put(root, new THREE.CylinderGeometry(0.75, 0.85, 10.4, 16), trimM, s * 7.6, 5.2, pz - 0.6);
    put(root, rbox(2.1, 0.6, 2.1, 0.12), stoneM, s * 7.6, 0.3, pz - 0.6);
    put(root, rbox(2.1, 0.7, 2.1, 0.12), M(roofC, { roughness: 0.6 }), s * 7.6, 10.6, pz - 0.6);
  }
  put(root, rbox(16.8, 3.4, pd + 0.3, 0.15), M(roofC, { roughness: 0.6 }), 0, 9.4, z1 + pd / 2);
  put(root, rbox(17.8, 0.6, pd + 1.4, 0.15), roofDark, 0, 11.4, z1 + pd / 2 + 0.2);
  for (const s of [-1, 1]) {
    put(root, rbox(3.8, 7.7, pd, 0.12), wallM, s * 5.0, 3.85, z1 + pd / 2);
    put(root, new THREE.BoxGeometry(3.0, 4.8, 0.08), glassM, s * 5.0, 3.8, pz + 0.02);
    for (const sx of [-1, 1]) put(root, rbox(0.25, 5.0, 0.3, 0.05), trimM, s * 5.0 + sx * 1.55, 3.8, pz + 0.1);
    for (const sy of [-1, 1]) put(root, rbox(3.35, 0.25, 0.3, 0.05), trimM, s * 5.0, 3.8 + sy * 2.5, pz + 0.1);
  }
  const out = bake(root);
  out.userData.size = { w, d, h: H, top: cy + k * Rr };
  return out;
}

/* =====================================================================
   GARE DU TÉLÉPHÉRIQUE : même plan que l'ancienne (dalle 14 × 16, piliers aux mêmes places),
   hall couvert à deux pans, roue du câble sur sa colonne, guichet, garde-corps fleuris.
   L'enseigne, la vitre du guichet et l'écriteau « Billets » restent ceux du jeu.
   Repère de la gare : +z = entrée, −z = côté câble.
   ===================================================================== */
export function cozyStation(accent = '#f2c94c', roof = '#d8574a', HANG = 7.6, LANE = 2.4) {
  const roofC = soft(roof, 0.1), trimM = M(TRIM, { roughness: 0.7 }), stoneM = M('#ddd2bf', { roughness: 0.95 }), paveM = M('#cdc3b2', { roughness: 0.95 });
  const roofM = M(roofC, { roughness: 0.6 }), roofDark = M('#' + new THREE.Color(roofC).multiplyScalar(0.72).getHexString(), { roughness: 0.6 }), accM = M(soft(accent), { roughness: 0.6 });
  const woodM = M(soft(WOOD, 0.2), { roughness: 0.8 }), slate = M('#5c6b78', { roughness: 0.5, metalness: 0.3 }), gold = M('#e0b84a', { roughness: 0.35, metalness: 0.5 });
  const root = new THREE.Group();
  // socle arrondi, quai plus foncé, liseré de sécurité devant le quai
  put(root, rbox(14.4, 1.4, 16.4, 0.35), stoneM, 0, -0.5, 0);
  put(root, rbox(12.2, 0.08, 9.2, 0.04), paveM, 0, 0.22, -2.9);
  put(root, rbox(12.2, 0.09, 0.32, 0.04), accM, 0, 0.24, 1.55);
  // piliers ronds : base de pierre, fût blanc, chapiteau couleur de la gare
  for (const [x, z] of [[-6.2, -7.4], [6.2, -7.4], [-6.2, 1.6], [6.2, 1.6]]) {
    put(root, rbox(1.3, 0.7, 1.3, 0.15), stoneM, x, 0.55, z);
    put(root, new THREE.CylinderGeometry(0.42, 0.48, 7.6, 16), trimM, x, 4.6, z);
    put(root, rbox(1.2, 0.5, 1.2, 0.15), accM, x, 8.2, z);
  }
  // plafond blanc ceinturé d'un bandeau de couleur
  put(root, rbox(13.9, 0.3, 10.3, 0.1), accM, 0, 8.45, -2.9);
  put(root, rbox(13.4, 0.5, 9.8, 0.15), trimM, 0, 8.7, -2.9);
  // toit à deux pans (faîtage dans l'axe du câble) : tuiles arrondies, gouttières, faîtière
  for (const s of [-1, 1]) {
    const side = new THREE.Group(); side.position.set(s * 3.5, 9.75, -3.3);   // le toit s’arrête derrière l’enseigne (z = 1,9)
    side.rotation.z = s * -0.28; root.add(side);
    put(side, rbox(7.8, 0.45, 10.4, 0.16), roofM, 0, 0, 0);
    for (const x of [-2.4, -0.6, 1.2, 3.0]) { const row = put(side, new THREE.CylinderGeometry(0.11, 0.11, 10.2, 8), roofDark, s * x, 0.25, 0); row.rotation.x = Math.PI / 2; }
    put(side, rbox(0.3, 0.3, 10.6, 0.1), trimM, s * 3.95, -0.1, 0);
  }
  { const ridge = put(root, new THREE.CylinderGeometry(0.32, 0.32, 10.6, 12), roofDark, 0, 10.95, -3.3); ridge.rotation.x = Math.PI / 2; }
  // pignons : celui de devant porte l'enseigne, celui de derrière a un œil-de-bœuf
  const tri = new THREE.Shape(); tri.moveTo(-6.6, 0); tri.lineTo(6.6, 0); tri.lineTo(0, 1.8); tri.lineTo(-6.6, 0);
  const triG = new THREE.ExtrudeGeometry(tri, { depth: 0.3, bevelEnabled: false });
  put(root, triG, trimM, 0, 8.95, 1.4); put(root, triG, trimM, 0, 8.95, -8.15);
  put(root, new THREE.TorusGeometry(0.42, 0.1, 8, 20), accM, 0, 9.6, -8.2);
  put(root, new THREE.CircleGeometry(0.36, 20), M(GLASS, { roughness: 0.2 }), 0, 9.6, -8.18, 0, Math.PI, 0);
  // colonne de la roue : fût ardoise, socle de pierre, bague dorée
  put(root, rbox(1.9, 0.6, 1.9, 0.15), stoneM, 0, 0.5, -6.4);
  put(root, new THREE.CylinderGeometry(0.55, 0.72, HANG - 0.5, 16), slate, 0, (HANG - 0.5) / 2 + 0.3, -6.4);
  put(root, new THREE.CylinderGeometry(0.66, 0.66, 0.3, 16), gold, 0, HANG - 0.9, -6.4);
  // garde-corps en bois arrondi, jardinières accrochées côté extérieur
  for (const s of [-1, 1]) {
    for (let z = -6.6; z <= 0.61; z += 1.8) put(root, new THREE.CylinderGeometry(0.1, 0.12, 1.3, 8), woodM, s * 6.6, 0.85, z);
    put(root, rbox(0.26, 0.16, 7.7, 0.06), woodM, s * 6.6, 1.5, -3);
    put(root, rbox(0.14, 0.12, 7.5, 0.05), woodM, s * 6.6, 0.9, -3);
    for (const [k, z] of [[0, -5.7], [1, -3.0], [2, -0.3]]) {
      put(root, rbox(0.42, 0.36, 1.3, 0.08), accM, s * 6.88, 1.22, z);
      put(root, rbox(0.36, 0.16, 1.2, 0.08), M('#6fae5a', { roughness: 0.9 }), s * 6.88, 1.44, z);
      for (let f = 0; f < 4; f++) put(root, new THREE.SphereGeometry(0.11, 8, 6), M(FLOWERS[(k * 2 + f) % FLOWERS.length], { roughness: 0.7 }), s * 6.88 + (f % 2 ? 0.08 : -0.08), 1.56, z - 0.45 + f * 0.3);
    }
  }
  // guichet : petite cabane pastel, toit à la couleur de la gare, cadre de vitre blanc, tablette
  put(root, rbox(3.0, 0.3, 2.0, 0.1), stoneM, 4.6, 0.35, 4.6);
  put(root, rbox(2.8, 2.5, 1.8, 0.25), M('#b9dcc6', { roughness: 0.9 }), 4.6, 1.5, 4.6);
  put(root, rbox(3.4, 0.32, 2.4, 0.12), roofM, 4.6, 2.78, 4.6);
  for (const sy of [-1, 1]) put(root, rbox(2.1, 0.14, 0.14, 0.05), trimM, 4.6, 1.8 + sy * 0.52, 5.55);
  for (const sx of [-1, 1]) put(root, rbox(0.14, 1.2, 0.14, 0.05), trimM, 4.6 + sx * 0.98, 1.8, 5.55);
  put(root, rbox(2.2, 0.1, 0.45, 0.04), trimM, 4.6, 1.22, 5.7);
  // lanternes et horloge de gare suspendues au plafond, à l'entrée
  const glow = M('#ffe3a0', { roughness: 0.5, emissive: '#ffc860', emissiveIntensity: 0.55 });
  for (const sx of [-1, 1]) {
    put(root, new THREE.CylinderGeometry(0.03, 0.03, 0.9, 5), slate, sx * 4.4, 8.0, 1.2);
    put(root, new THREE.SphereGeometry(0.34, 14, 10), glow, sx * 4.4, 7.3, 1.2);
    put(root, new THREE.CylinderGeometry(0.16, 0.22, 0.14, 10), gold, sx * 4.4, 7.66, 1.2);
  }
  put(root, new THREE.CylinderGeometry(0.04, 0.04, 0.8, 5), slate, 0, 8.05, 1.3);
  put(root, new THREE.CylinderGeometry(0.62, 0.62, 0.16, 24), trimM, 0, 7.05, 1.3, Math.PI / 2, 0, 0);
  put(root, new THREE.TorusGeometry(0.64, 0.07, 8, 24), gold, 0, 7.05, 1.3);
  for (const sz of [-1, 1]) {   // aiguilles sur les deux faces (10 h 10)
    put(root, new THREE.BoxGeometry(0.06, 0.42, 0.02), slate, -0.1, 7.2, 1.3 + sz * 0.09, 0, 0, 0.6);
    put(root, new THREE.BoxGeometry(0.05, 0.5, 0.02), slate, 0.12, 7.25, 1.3 + sz * 0.09, 0, 0, -0.5);
  }
  const out = bake(root);
  // la roue horizontale du câble tourne : elle reste à part (rayons et moyeu tournent avec elle)
  const wheel = new THREE.Group(); wheel.position.set(0, HANG, -6.4); out.add(wheel);
  put(wheel, new THREE.TorusGeometry(LANE, 0.24, 10, 40).rotateX(Math.PI / 2), slate, 0, 0, 0);
  put(wheel, new THREE.CylinderGeometry(0.5, 0.5, 0.5, 16), gold, 0, 0, 0);
  for (let k = 0; k < 4; k++) put(wheel, rbox(LANE * 2, 0.14, 0.14, 0.05), slate, 0, 0, 0, 0, k * Math.PI / 4, 0);
  wheel.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  out.userData.wheel = wheel;
  return out;
}

/* =====================================================================
   CABINE DU TÉLÉPHÉRIQUE : mêmes mesures que l'ancienne (3,9 × 4,2 m, plancher à −7,28 sous le câble),
   coque corail arrondie, vitrage, dôme crème, suspente ardoise et dorée, jardinières aux deux bouts.
   ===================================================================== */
export function cozyCabin(num = 1) {
  const coral = M(soft('#d8574a', 0.12), { roughness: 0.5 }), trimM = M(TRIM, { roughness: 0.6 }), slate = M('#5c6b78', { roughness: 0.45, metalness: 0.35 }), gold = M('#e0b84a', { roughness: 0.35, metalness: 0.5 });
  const rr = (w, d, r) => { const s = new THREE.Shape(), x = -w / 2, z = -d / 2; s.moveTo(x + r, z); s.lineTo(x + w - r, z); s.quadraticCurveTo(x + w, z, x + w, z + r); s.lineTo(x + w, z + d - r); s.quadraticCurveTo(x + w, z + d, x + w - r, z + d); s.lineTo(x + r, z + d); s.quadraticCurveTo(x, z + d, x, z + d - r); s.lineTo(x, z + r); s.quadraticCurveTo(x, z, x + r, z); return s; };
  const root = new THREE.Group();
  // hole : épaisseur de paroi (coque creuse : le plancher reste visible, les pieds ne sont plus dans la coque)
  const slab = (w, d, r, h, m, y, bevel = 0.1, hole = 0) => { const sh = rr(w, d, r); if (hole) sh.holes.push(rr(w - 2 * hole, d - 2 * hole, Math.max(0.05, r - hole))); const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 12 }); geo.rotateX(-Math.PI / 2); return put(root, geo, m, 0, y, 0); };
  const W = 3.9, D = 4.2;
  slab(W, D, 1.0, 1.3, coral, -7.5, 0.14, 0.2);                // coque du bas (creuse)
  slab(W, D, 1.0, 0.1, coral, -7.5, 0.1);                      // fond de coque (dessus à −7,30, sous le plancher)
  slab(W + 0.08, D + 0.08, 1.04, 0.18, trimM, -6.2, 0.05, 0.26);   // frise crème (creuse)
  slab(W - 0.4, D - 0.4, 0.8, 0.12, gold, -7.62, 0.04);        // quille dorée
  for (const [x, z] of [[-1.7, -1.85], [1.7, -1.85], [-1.7, 1.85], [1.7, 1.85], [-1.95, 0], [1.95, 0]]) put(root, new THREE.CylinderGeometry(0.09, 0.09, 3.0, 8), trimM, x, -4.54, z);
  slab(W + 0.12, D + 0.12, 1.06, 0.4, coral, -3.04, 0.12);    // toit
  { const dome = put(root, new THREE.SphereGeometry(1.7, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), trimM, 0, -2.55, 0); dome.scale.set(1.05, 0.42, 1.15); }
  put(root, new THREE.TorusGeometry(1.74, 0.08, 6, 32).rotateX(Math.PI / 2), gold, 0, -2.55, 0);
  // intérieur : plancher en bois clair, banquettes menthe
  put(root, rbox(W - 0.3, 0.08, D - 0.3, 0.03), M('#c9a27a', { roughness: 0.85 }), 0, -7.32, 0);
  for (const s of [-1, 1]) { put(root, rbox(W - 0.6, 0.5, 0.75, 0.15), M('#8fc9b0', { roughness: 0.9 }), 0, -7.03, s * 1.55); put(root, rbox(W - 0.6, 1.0, 0.18, 0.08), M('#7dbba0', { roughness: 0.9 }), 0, -6.5, s * 1.9); }
  // jardinières sous les vitres, aux deux bouts
  for (const s of [-1, 1]) {
    put(root, rbox(1.8, 0.32, 0.36, 0.08), trimM, 0, -6.05, s * (D / 2 + 0.22));
    put(root, rbox(1.7, 0.14, 0.3, 0.06), M('#6fae5a', { roughness: 0.9 }), 0, -5.84, s * (D / 2 + 0.22));
    for (let f = 0; f < 5; f++) put(root, new THREE.SphereGeometry(0.1, 8, 6), M(FLOWERS[(f + (s > 0 ? 0 : 2)) % FLOWERS.length], { roughness: 0.7 }), -0.7 + f * 0.35, -5.74, s * (D / 2 + 0.22));
  }
  // suspente : bras ardoise arrondi, bague dorée, pince et galets
  put(root, rbox(0.26, 2.3, 0.26, 0.1), slate, 0, -1.25, 0);
  put(root, new THREE.CylinderGeometry(0.22, 0.22, 0.24, 12), gold, 0, -1.9, 0);
  put(root, rbox(1.3, 0.24, 0.26, 0.1), slate, 0, -2.4, 0);
  put(root, rbox(1.4, 0.48, 0.5, 0.15), slate, 0, 0.05, 0);
  for (const x of [-0.45, 0.45]) put(root, new THREE.CylinderGeometry(0.26, 0.26, 0.2, 16).rotateX(Math.PI / 2), gold, x, 0.32, 0);
  const out = bake(root);
  // vitrage à part (transparent, dessiné après le reste)
  const glass = new THREE.MeshStandardMaterial({ color: '#cfeaff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  { const geo = new THREE.ExtrudeGeometry(rr(W - 0.1, D - 0.1, 0.96), { depth: 3.0, bevelEnabled: false, curveSegments: 12 }); geo.rotateX(-Math.PI / 2); const gl = new THREE.Mesh(geo, glass); gl.position.y = -6.04; gl.renderOrder = 2; out.add(gl); }
  // numéro sur les deux flancs
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = TRIM; g.beginPath(); g.arc(64, 64, 58, 0, Math.PI * 2); g.fill(); g.lineWidth = 7; g.strokeStyle = '#e0b84a'; g.stroke();
  g.fillStyle = soft('#d8574a', 0.12); g.font = 'bold 84px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 64, 70);
  const nt = new THREE.CanvasTexture(c); nt.colorSpace = THREE.SRGBColorSpace;
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ map: nt })); n.position.set(s * (W / 2 + 0.16), -6.85, 0); n.rotation.y = s * Math.PI / 2; out.add(n); }
  return out;
}

/* ---------- PYLÔNE : colonne crème cerclée de corail (comme un phare), traverse ardoise au-dessus des câbles ----------
   h = hauteur du câble au-dessus du sol ; traverse en travers des câbles (axe x local), le câble suit l'axe z local */
export function cozyPylon(h, LANE = 2.4) {
  const trimM = M(TRIM, { roughness: 0.7 }), coral = M(soft('#d8574a', 0.12), { roughness: 0.55 }), stoneM = M('#ddd2bf', { roughness: 0.95 }), slate = M('#5c6b78', { roughness: 0.45, metalness: 0.35 }), gold = M('#e0b84a', { roughness: 0.35, metalness: 0.5 });
  const root = new THREE.Group(), top = h + 1.3;
  put(root, rbox(2.6, 1.4, 2.6, 0.35), stoneM, 0, 0.2, 0);
  put(root, new THREE.CylinderGeometry(0.3, 0.55, top, 16), trimM, 0, top / 2, 0);
  for (let y = 2.4, k = 0; y < top - 1.2; y += 3.2, k++) { const t = y / top, r = 0.55 + (0.3 - 0.55) * t; put(root, new THREE.CylinderGeometry(r + 0.04, r + 0.05, 1.0, 16), coral, 0, y, 0); }
  put(root, new THREE.CylinderGeometry(0.4, 0.34, 0.5, 16), gold, 0, top - 0.25, 0);
  put(root, rbox(LANE * 2 + 3.0, 0.45, 0.7, 0.18), slate, 0, h + 1.5, 0);
  for (const s of [-1, 1]) {
    const X = s * LANE;
    put(root, new THREE.SphereGeometry(0.3, 14, 10), gold, s * (LANE + 1.5), h + 1.5, 0);
    // berceau à galets sous chaque câble : tiges hors de la pince des cabines (±0,7 m), galets de part et d’autre du bras (±0,13 m), sous la pince
    for (const o of [-1, 1]) {
      put(root, new THREE.CylinderGeometry(0.07, 0.07, 1.72, 8), slate, X + o * 0.95, h + 0.41, 0);
      put(root, rbox(0.1, 0.1, 0.9, 0.04), slate, X + o * 0.95, h - 0.45, 0);
      for (const z of [-0.35, 0.35]) {
        put(root, rbox(0.63, 0.09, 0.09, 0.03), slate, X + o * 0.635, h - 0.45, z);
        put(root, new THREE.CylinderGeometry(0.18, 0.18, 0.1, 16).rotateZ(Math.PI / 2), gold, X + o * 0.38, h - 0.45, z);
      }
    }
  }
  put(root, new THREE.SphereGeometry(0.22, 12, 8), M('#ff6a5a', { roughness: 0.4, emissive: '#ff3a2a', emissiveIntensity: 0.6 }), 0, h + 1.95, 0);   // feu de balisage
  return bake(root);
}
