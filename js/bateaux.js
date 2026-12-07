/* =====================================================================
   BATEAUX MODÉLISÉS (Sketchfab, CC-BY — voir assets/CREDITS.txt)
   goélette en bois · jonque des lanternes · voilier de course
   Chaque modèle est mis à l'échelle du jeu (≈ 16 m, proue vers +z, ligne de flottaison en y = 0),
   puis peint selon la configuration du joueur : les mêmes réglages que le galion (couleurs, illustration,
   drapeau, accessoires), interprétés de façon cohérente pour chaque style.
   ===================================================================== */
import { THREE, loadImage, roundRect, TAU } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DecalGeometry } from 'three/addons/geometries/DecalGeometry.js';
import { PM, mesh, metal, gSph, bulbMats, lanternMat, lanternGlowMat, catenary, flagTexture, artInfo, buildFigurehead, makeLabel, mergeShipBody, buildShipParts } from './ship.js';

/** styles proposés (le galion « classique » est construit par ship.js) */
export const BOAT_STYLES = [
  ['classique', '🏴‍☠️', 'Galion Pokémon', 'le grand navire du port, à voiles illustrées'],
  ['goelette', '⛵', 'Goélette en bois', 'deux mâts, coque de bois, figure de proue'],
  ['jonque', '🏮', 'Jonque des lanternes', 'toit de soie, lanternes et bannière'],
  ['kaiman', '🛥️', 'Voilier de course', 'coque fine, voiles rayées, rapide et élégant'],
];
/** ce que l'atelier montre pour chaque style (libellés, réglages qui ont un sens, accessoires disponibles) */
export const STYLE_UI = {
  classique: { tabs: {}, labels: {}, hide: [], acc: ['cannons', 'buoys', 'lights', 'bunting', 'barrels', 'wheel', 'plants', 'statue', 'wings', 'spyglass'] },
  goelette: {
    tabs: { sail: 'Voiles' }, hide: ['pattern', 'finish', 'masts'],
    labels: { hull: 'Teinte du bois de la coque', trim: 'Couleur des fanions en haut des mâts', deck: 'Couleur du pont et du rouf', sail: 'Couleur des voiles', art: 'Illustration de la grand-voile', flag: 'Pavillon (à la poupe)' },
    acc: ['buoys', 'lights', 'bunting', 'barrels'],
  },
  jonque: {
    tabs: { sail: 'Toit & bannière', fig: null }, hide: ['pattern', 'finish', 'masts'],
    labels: { hull: 'Couleur de la coque', trim: 'Couleur des lanternes', deck: 'Couleur du plancher', sail: 'Couleur du toit de soie', art: 'Illustration des bannières (avant et arrière)', flag: 'Pavillon (à la poupe)' },
    acc: ['lanterns', 'tires', 'oar', 'lights', 'bunting'],
  },
  kaiman: {
    tabs: { fig: null }, hide: ['pattern', 'finish', 'masts'],
    labels: { hull: 'Couleur de la coque', trim: 'Couleur des liserés', deck: 'Couleur du pont', sail: 'Couleur des bandes des voiles', art: 'Illustration de la grand-voile', flag: 'Pavillon (à la poupe)' },
    acc: ['buoys', 'lights', 'bunting', 'plants'],
  },
};

/* ---------- les modèles : repère, rôles des matériaux, points utiles ---------- */
const STY = {
  // jonque : modèle de 6,9 m (proue vers −x) → ×2,3 ; on tient debout sous le toit
  jonque: {
    url: 'assets/bateaux/jonque/scene.gltf', s: 2.3, off: [-0.95, 0.25, -0.31], label: 8.5, seat: { x: 0, z: 3.4, from: 2.4 },
    key: n => { if (n === 'Gold_9') return 'roof'; const b = n.replace(/_\d+$/, ''); return { material: 'hull', Wood: 'deck', material_74: 'oar', FenderTires: 'tires', Ropes: 'ropes', Poles: 'poles', Black: 'black' }[b] || 'lan_' + b; },
    role: k => k.startsWith('lan_') ? 'lanterns' : k === 'oar' ? 'oar' : k === 'tires' ? 'tires' : null,
    hullKey: 'hull',
  },
  // goélette : 10,9 m avec le beaupré (proue vers −x) → ×1,7
  goelette: {
    url: 'assets/bateaux/goelette.glb', s: 1.7, off: [-0.45, -0.6, 0], label: 18, seat: { x: 0, z: 0.9, from: 6 },
    key: n => ({ acmat_5: 'wood', acmat_11: 'sail', acmat_4: 'pennant', acmat_6: 'ropes', acmat_1: 'ropes' })[n] || n,
    role: () => null, hullKey: 'hull', artKey: 'sail', fig: true,
    barrels: [[-1.3, -5.2], [1.3, -5.4], [1.2, 4.6]],
  },
  // voilier de course : 17,4 m (proue vers −x) → ×0,9 ; on barre depuis le cockpit
  kaiman: {
    url: 'assets/bateaux/kaiman/scene.gltf', s: 0.9, off: [-0.2, -0.1, 0], label: 22.5, seat: { x: 0, z: -5.2, from: 4 },
    key: n => ({ acmat_1: 'hull', acmat_9: 'decal', acmat_2: 'deck', acmat_20: 'jib', acmat_21: 'sail', acmat_19: 'emblem', acmat_10: 'hullb' })[n] || n,
    role: k => k === 'emblem' ? 'never' : null, hullKey: 'hull', artKey: 'sail',
    plants: [[-1.4, -6.6], [1.4, -6.6], [-1.2, 5.2], [1.2, 5.2]],
  },
};
export const MODEL_STYLES = { goelette: true, jonque: true, kaiman: true };

const loader = new GLTFLoader(), TPL = {}, READY = {};
/** charge (une seule fois) un modèle et le prépare : géométries dans le repère du bateau, matériaux regroupés, points utiles */
export function loadBoatStyle(style) {
  if (!STY[style]) return Promise.resolve(null);
  return TPL[style] || (TPL[style] = loader.loadAsync(STY[style].url).then(g => (READY[style] = prepare(style, g.scene))).catch(e => { console.warn('bateau', style, e); delete TPL[style]; return null; }));
}
function prepare(style, src) {
  const st = STY[style], W = new THREE.Group(), I = new THREE.Group();
  W.rotation.y = Math.PI / 2; W.scale.setScalar(st.s); I.position.set(-st.off[0], -st.off[1], -st.off[2]); W.add(I); I.add(src); W.updateMatrixWorld(true);
  const parts = [], mats = {};
  src.traverse(o => {
    if (!o.isMesh) return;
    const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld);
    if (o.matrixWorld.determinant() < 0 && geo.index) { const a = geo.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
    for (const n of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(n)) geo.deleteAttribute(n);
    if (!geo.attributes.normal) geo.computeVertexNormals();
    const key = st.key(o.material.name); if (!mats[key]) mats[key] = o.material;
    geo.computeBoundingBox(); parts.push({ geo, key, role: st.role(key) });
  });
  // goélette : un seul matériau pour toute la coque → on sépare le pont (faces tournées vers le haut) du bordé
  for (const p of parts.filter(q => q.key === 'wood')) {
    const g = p.geo.index ? p.geo.toNonIndexed() : p.geo, P = g.attributes.position, sel = [[], []], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    for (let i = 0; i < P.count; i += 3) { a.fromBufferAttribute(P, i); b.fromBufferAttribute(P, i + 1); c.fromBufferAttribute(P, i + 2); n.subVectors(c, b).cross(a.clone().sub(b)).normalize(); sel[n.y > 0.7 && (a.y + b.y + c.y) / 3 > 0.9 ? 1 : 0].push(i); }
    const sub = idx => { const out = new THREE.BufferGeometry(); for (const [k, at] of Object.entries(g.attributes)) { const arr = new Float32Array(idx.length * 3 * at.itemSize); idx.forEach((i, j) => { for (let v = 0; v < 3; v++) for (let e = 0; e < at.itemSize; e++) arr[(j * 3 + v) * at.itemSize + e] = at.array[(i + v) * at.itemSize + e]; }); out.setAttribute(k, new THREE.BufferAttribute(arr, at.itemSize)); } out.computeBoundingBox(); return out; };
    parts.splice(parts.indexOf(p), 1, { geo: sub(sel[0]), key: 'hull', role: null }, { geo: sub(sel[1]), key: 'deck', role: null });
    mats.hull = mats.deck = mats.wood;
  }
  const T = { style, parts, mats };
  // rayons sur la coque : hauteur du pont, flancs…
  const solid = parts.filter(p => !['sail', 'jib', 'ropes', 'pennant'].includes(p.key) && !p.role).map(p => new THREE.Mesh(p.geo)), ray = new THREE.Raycaster();
  const hit = (o, d, list = solid) => { ray.set(o, d); const h = ray.intersectObjects(list, false)[0]; return h ? h.point : null; };
  T.deckHit = (x, z, from) => hit(new THREE.Vector3(x, from, z), new THREE.Vector3(0, -1, 0));
  T.deckY = (x, z, from) => { const h = T.deckHit(x, z, from); return h ? h.y : 1; };
  const hullParts = parts.filter(p => p.key === st.hullKey).map(p => new THREE.Mesh(p.geo));
  T.side = (z, y, s) => { const h = hit(new THREE.Vector3(s * 12, y, z), new THREE.Vector3(-s, 0, 0), hullParts); return h ? h.x : s * 1.5; };
  const hb = new THREE.Box3(); for (const p of parts) if (p.key === st.hullKey) hb.union(p.geo.boundingBox); T.hull = hb;
  const all = new THREE.Box3(); for (const p of parts) all.union(p.geo.boundingBox); T.all = all;
  // vraies extrémités du pont (la boîte englobante de la coque dépasse parfois)
  { let z0 = hb.min.z, z1 = hb.max.z; while (z0 < 0 && !T.deckHit(0, z0, st.seat.from)) z0 += 0.2; while (z1 > 0 && !T.deckHit(0, z1, st.seat.from)) z1 -= 0.2; T.zS = z0; T.zB = z1; }
  T.seat = { x: st.seat.x, z: st.seat.z, y: T.deckY(st.seat.x, st.seat.z, st.seat.from) };
  // sommet du mât (le point le plus haut hors voiles), pour les guirlandes
  { let top = null; for (const p of parts) { if (['sail', 'jib', 'ropes', 'pennant'].includes(p.key) || p.role) continue; const P = p.geo.attributes.position; for (let i = 0; i < P.count; i++) if (!top || P.getY(i) > top.y) top = new THREE.Vector3().fromBufferAttribute(P, i); } T.top = top; }
  // jonque : bas du toit (bannières, guirlandes) et position des lanternes (halo la nuit)
  if (style === 'jonque') {
    const roof = parts.filter(p => p.key === 'roof').map(p => new THREE.Mesh(p.geo)), rb = new THREE.Box3(); for (const p of parts) if (p.key === 'roof') rb.union(p.geo.boundingBox);
    const under = z => { const h = hit(new THREE.Vector3(0, T.deckY(0, z, 2.4) + 0.3, z), new THREE.Vector3(0, 1, 0), roof); return h ? h.y : rb.max.y - 1; };
    T.roof = { box: rb, yF: under(rb.max.z - 0.6), yB: under(rb.min.z + 0.6) };
    T.glows = parts.filter(p => p.key === 'lan_Light').map(p => p.geo.boundingBox.getCenter(new THREE.Vector3()));
  }
  // grand-voile : on y projette l'illustration (décalque centré sur la plus grande voile)
  if (st.artKey) T.art = sailDecal(parts.filter(p => p.key === st.artKey));
  return T;
}
/** décalque d'illustration au centre de la plus grande voile (composante connexe la plus vaste) */
function sailDecal(list) {
  let best = null;
  for (const p of list) {
    const g = p.geo, P = g.attributes.position, idx = g.index ? g.index.array : [...Array(P.count).keys()];
    // composantes connexes (union-find sur les sommets)
    const par = new Int32Array(P.count).map((_, i) => i), f = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; };
    for (let t = 0; t < idx.length; t += 3) { const a = f(idx[t]), b = f(idx[t + 1]), c = f(idx[t + 2]); par[b] = a; par[f(c)] = a; }
    const comp = new Map(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n = new THREE.Vector3();
    for (let t = 0; t < idx.length; t += 3) {
      A.fromBufferAttribute(P, idx[t]); B.fromBufferAttribute(P, idx[t + 1]); C.fromBufferAttribute(P, idx[t + 2]);
      n.subVectors(B, A).cross(C.clone().sub(A)); const ar = n.length() / 2; if (!ar) continue;
      const r = f(idx[t]); let c = comp.get(r); if (!c) comp.set(r, c = { area: 0, cen: new THREE.Vector3(), nor: new THREE.Vector3(), tris: [] });
      n.normalize(); if (c.nor.lengthSq() && n.dot(c.nor) < 0) n.negate();
      c.area += ar; c.cen.addScaledVector(A.clone().add(B).add(C), ar / 3); c.nor.addScaledVector(n, ar); c.tris.push(idx[t], idx[t + 1], idx[t + 2]);
    }
    for (const c of comp.values()) if (!best || c.area > best.area) best = { ...c, geo: g };
  }
  if (!best) return null;
  const cen = best.cen.divideScalar(best.area), nor = best.nor.normalize();
  if (Math.abs(nor.y) > 0.9) return null;
  // côté « tribord » vers l'extérieur : l'illustration se lit depuis l'arrière-gauche comme sur le galion
  const g = new THREE.BufferGeometry(); g.setAttribute('position', best.geo.attributes.position); if (best.geo.attributes.normal) g.setAttribute('normal', best.geo.attributes.normal); g.setIndex(best.tris);
  const right = new THREE.Vector3(0, 1, 0).cross(nor).normalize(), up = nor.clone().cross(right).normalize(), P = g.attributes.position, v = new THREE.Vector3();
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const i of best.tris) { v.fromBufferAttribute(P, i).sub(cen); const a = v.dot(right), b = v.dot(up); x0 = Math.min(x0, a); x1 = Math.max(x1, a); y0 = Math.min(y0, b); y1 = Math.max(y1, b); }
  // centre de la toile : milieu de la largeur à mi-hauteur (le centroïde des surfaces tire vers la bordure basse)
  const c2 = cen.clone().addScaledVector(right, (x0 + x1) / 2).addScaledVector(up, (y0 + y1) / 2 * 0.6);
  const size = Math.min(x1 - x0, y1 - y0) * 0.62;
  const o = new THREE.Object3D(); o.position.copy(c2); o.lookAt(c2.clone().add(nor)); o.updateMatrixWorld();
  const m = new THREE.Mesh(g); m.updateMatrixWorld();
  const dg = new DecalGeometry(m, c2, o.rotation, new THREE.Vector3(size, size, 4)); dg.computeBoundingBox();
  return { geo: dg, size };
}

/* ---------- textures repeintes (mises en cache : plusieurs bateaux peuvent les partager) ---------- */
const TEXC = new Map();
const cached = (k, mk) => { let t = TEXC.get(k); if (!t) { t = mk(); TEXC.set(k, t); } return t; };
function texCanvas(src, fn) {
  const im = src.image, w = im.width, h = im.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, w, h); fn(d.data, w, h); g.putImageData(d, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.flipY = src.flipY; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.repeat.copy(src.repeat); t.offset.copy(src.offset); t.colorSpace = src.colorSpace; t.channel = src.channel; t.anisotropy = 4; return t;
}
/** niveaux de gris éclaircis : la couleur choisie se pose par-dessus (matériau.color) en gardant le grain */
const grayTex = (src, boost = 1.3) => cached(src.uuid + 'g' + boost, () => texCanvas(src, d => { for (let i = 0; i < d.length; i += 4) { const l = Math.min(255, (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) * boost); d[i] = d[i + 1] = d[i + 2] = l; } }));
const rgb = hex => { const c = new THREE.Color(hex); c.convertLinearToSRGB(); return [c.r * 255, c.g * 255, c.b * 255]; };
/** voiles rayées : la bande colorée prend la couleur choisie, la toile crème reste crème (on garde l'ombrage du tissu) */
const stripeTex = (src, hex) => cached(src.uuid + 's' + hex, () => texCanvas(src, d => {
  const L = []; for (let i = 0; i < d.length; i += 4) L.push(0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]); const sorted = [...L].sort((a, b) => a - b), hi = sorted[Math.floor(L.length * 0.9)], lo = sorted[Math.floor(L.length * 0.1)];
  const cream = [0, 0, 0], str = [0, 0, 0]; let nc = 0, ns = 0;
  for (let i = 0, j = 0; i < d.length; i += 4, j++) { if (L[j] >= hi) { cream[0] += d[i]; cream[1] += d[i + 1]; cream[2] += d[i + 2]; nc++; } else if (L[j] <= lo) { str[0] += d[i]; str[1] += d[i + 1]; str[2] += d[i + 2]; ns++; } }
  for (let k = 0; k < 3; k++) { cream[k] /= nc || 1; str[k] /= ns || 1; }
  const dv = [str[0] - cream[0], str[1] - cream[1], str[2] - cream[2]], dd = dv[0] ** 2 + dv[1] ** 2 + dv[2] ** 2 || 1, T = rgb(hex);
  for (let i = 0; i < d.length; i += 4) {
    const m = Math.max(0, Math.min(1, ((d[i] - cream[0]) * dv[0] + (d[i + 1] - cream[1]) * dv[1] + (d[i + 2] - cream[2]) * dv[2]) / dd));
    const base = [cream[0] + dv[0] * m, cream[1] + dv[1] * m, cream[2] + dv[2] * m], lb = 0.3 * base[0] + 0.59 * base[1] + 0.11 * base[2] || 1, l = 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2], k = l / lb;
    for (let c = 0; c < 3; c++) d[i + c] = Math.min(255, (cream[c] * (1 - m) + T[c] * m) * k);
  }
}));
/** liseré de coque (voilier de course) : fond = couleur de coque, trait = couleur des liserés ; l'emblème d'origine est effacé */
const decalTex = (src, hull, trim) => cached(src.uuid + 'd' + hull + trim, () => texCanvas(src, (d, w, h) => {
  const H = rgb(hull), Tr = rgb(trim), dark = new Uint8Array(w * h), rows = new Int32Array(h);
  for (let i = 0, j = 0; i < d.length; i += 4, j++) if (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2] < 110) { dark[j] = 1; rows[Math.floor(j / w)]++; }
  const line = new Uint8Array(h); for (let y = 0; y < h; y++) if (rows[y] > w * 0.4) for (let k = -Math.ceil(h * 0.03); k <= Math.ceil(h * 0.03); k++) if (y + k >= 0 && y + k < h) line[y + k] = 1;
  for (let i = 0, j = 0; i < d.length; i += 4, j++) { const on = dark[j] && line[Math.floor(j / w)], C = on ? Tr : H; d[i] = C[0]; d[i + 1] = C[1]; d[i + 2] = C[2]; }
}));

/* ---------- illustrations (balls, médaillons, fresques) : toujours entières et centrées ---------- */
function artCanvasTex(art, w, h, frame) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h; const g = cv.getContext('2d'), t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const info = artInfo(art); if (frame) frame(g, w, h);
  if (info) loadImage(info.img).then(im => {
    if (frame) frame(g, w, h); else g.clearRect(0, 0, w, h);
    const pad = frame ? Math.min(w, h) * 0.14 : 0, bw = w - pad * 2, bh = h - pad * 2;
    if (art.kind === 'poster') {   // fresque : contenue entière dans un cadre arrondi, sans rien couper
      const k = Math.min(bw / im.width, bh / im.height), dw = im.width * k, dh = im.height * k, x = (w - dw) / 2, y = (h - dh) / 2;
      g.save(); roundRect(g, x, y, dw, dh, Math.min(dw, dh) * 0.06); g.clip(); g.drawImage(im, x, y, dw, dh); g.restore();
      g.lineWidth = Math.max(4, w * 0.012); g.strokeStyle = 'rgba(255,255,255,0.9)'; roundRect(g, x, y, dw, dh, Math.min(dw, dh) * 0.06); g.stroke();
    } else {
      const s = Math.min(bw, bh) * (art.kind === 'icon' ? 0.8 : 0.9);
      if (art.kind === 'icon') { g.fillStyle = 'rgba(255,255,255,0.9)'; g.beginPath(); g.arc(w / 2, h / 2, s / 2 + s * 0.06, 0, TAU); g.fill(); }
      g.drawImage(im, (w - s) / 2, (h - s) / 2, s, s);
    }
    t.needsUpdate = true;
  }).catch(() => { });
  return t;
}
/** bannière de soie (jonque) : tissu à la couleur du toit, galon doré, illustration au centre */
function bannerFrame(color, trim) {
  return (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, 'rgba(0,0,0,0.18)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.08)'); gr.addColorStop(1, 'rgba(0,0,0,0.18)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    g.strokeStyle = trim; g.lineWidth = w * 0.05; g.strokeRect(w * 0.05, w * 0.05, w * 0.9, h - w * 0.1);
    g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 3; g.strokeRect(w * 0.1, w * 0.1, w * 0.8, h - w * 0.2);
  };
}

/* ---------- construction d'un bateau modélisé ---------- */
function paint(style, key, base, cfg) {
  const m = base.clone(); m.userData = { own: true, sharedMap: true };
  if (m.metalness > 0.5 && !/metal|acmat_3|acmat_0|Gold|Poles/.test(base.name)) m.metalness = 0.1;
  const set = (hex, mix = 1) => { m.color.set('#ffffff').lerp(new THREE.Color(hex), mix); };
  if (style === 'jonque') {
    if (key === 'hull') { m.color.set(cfg.hullColor); m.map = null; }
    else if (key === 'roof') { m.color.set(cfg.sailColor); m.roughness = 0.75; m.metalness = 0; }
    else if (key === 'deck' && base.map) { m.map = grayTex(base.map, 1.25); set(cfg.deckColor); }
    else if (key === 'lan_Silk' && base.map) { m.map = grayTex(base.map, 1.9); set(cfg.trimColor); }
    else if (key === 'lan_Light') return lanternMat;
    else if (key.startsWith('lan_') && (base.transparent || base.alphaTest)) { m.transparent = false; m.alphaTest = 0.45; m.side = THREE.DoubleSide; }
  } else if (style === 'goelette') {
    if (key === 'hull' && base.map) { m.map = grayTex(base.map, 1.45); set(cfg.hullColor, 0.85); }
    else if (key === 'deck' && base.map) { m.map = grayTex(base.map, 1.45); set(cfg.deckColor, 0.85); }
    else if (key === 'sail') { set(cfg.sailColor, 0.9); m.side = THREE.DoubleSide; }
    else if (key === 'pennant' && base.map) { m.map = grayTex(base.map, 1.6); set(cfg.trimColor); m.side = THREE.DoubleSide; }
  } else if (style === 'kaiman') {
    if (key === 'hull') { m.map = null; m.color.set(cfg.hullColor); }
    else if (key === 'hullb') { m.map = base.map ? grayTex(base.map, 1.6) : null; m.color.set(cfg.hullColor); }
    else if (key === 'decal' && base.map) { m.map = decalTex(base.map, cfg.hullColor, cfg.trimColor); m.color.set('#ffffff'); }
    else if (key === 'deck') { m.map = null; m.color.set(cfg.deckColor); }
    else if ((key === 'sail' || key === 'jib') && base.map) { m.map = stripeTex(base.map, cfg.sailColor); m.color.set('#ffffff'); m.side = THREE.DoubleSide; }
  }
  return m;
}
export function buildModelShip(ship) {
  const cfg = ship.cfg, style = cfg.style, st = STY[style], T = READY[style], body = ship.body;
  ship.sails = []; ship.flames = []; ship.flag = null; ship.labelY = st.label;
  const label = () => { ship.label = makeLabel((ship.visitor ? '🌐 ' : '') + cfg.pseudo, cfg.shipName, cfg.hullColor); ship.label.position.set(0, st.label, 0); ship.root.add(ship.label); };
  if (!T) {   // pas encore chargé : on le charge, puis on reconstruit (le dresseur se recale sur le pont)
    ship.deck = { x: 0, y: 2, z: 0 }; label();
    loadBoatStyle(style).then(t => { if (t && ship.cfg.style === style) { buildShipParts(ship); for (const c of ship.crew.children) c.position.set(ship.deck.x, ship.deck.y, ship.deck.z); } });
    return;
  }
  const A = cfg.accessories || {}, mats = new Map(), matOf = key => { if (!mats.has(key)) mats.set(key, paint(style, key, T.mats[key], cfg)); return mats.get(key); };
  for (const p of T.parts) {
    if (p.role === 'never' || (p.role && A[p.role] === false)) continue;
    const m = new THREE.Mesh(p.geo, matOf(p.key)); m.castShadow = !['ropes'].includes(p.key); m.receiveShadow = true; body.add(m);
  }
  ship.deck = { ...T.seat };
  const zB = T.zB, zS = T.zS, dY = z => T.deckY(0, z, st.seat.from);
  // illustration : grand-voile (goélette, voilier) ou bannières sous le toit (jonque)
  if (cfg.sailArt && cfg.sailArt.kind !== 'uni') {
    if (T.art) {
      const mat = new THREE.MeshStandardMaterial({ map: artCanvasTex(cfg.sailArt, 512, 512), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, side: THREE.DoubleSide, roughness: 0.85 });
      mat.userData.own = true; const d = new THREE.Mesh(T.art.geo, mat); d.renderOrder = 1; body.add(d);
    }
    if (T.roof) {
      const tex = artCanvasTex(cfg.sailArt, 384, 512, bannerFrame(cfg.sailColor, '#e8c25a')), mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.8 }); mat.userData.own = true;
      const geo = new THREE.PlaneGeometry(1.9, 2.5); geo.userData.own = true;
      for (const [z, y, ry] of [[T.roof.box.max.z - 0.35, T.roof.yF, 0], [T.roof.box.min.z + 0.35, T.roof.yB, Math.PI]]) { const b = mesh(geo, mat, 0, y - 1.3, z, 0, ry, 0); b.castShadow = false; body.add(b); }
    }
  }
  // figure de proue (goélette)
  if (st.fig && cfg.figurehead) { const fh = buildFigurehead(cfg.figurehead); fh.position.set(0, dY(zB - 1.2) - 0.55, zB + 0.15); fh.rotation.x = 0.12; fh.scale.setScalar(0.7); body.add(fh); }
  // pavillon à la poupe, sur une hampe
  { const z = zS + 0.5, y = dY(zS + 1.2), h = 3.2;
    body.add(mesh(new THREE.CylinderGeometry(0.05, 0.07, h, 8).translate(0, h / 2, 0), metal, 0, y, z));
    const flagGeo = new THREE.PlaneGeometry(1.9, 1.15, 12, 3); flagGeo.translate(0.95, 0, 0); flagGeo.userData.own = true; flagGeo.userData.base = Float32Array.from(flagGeo.attributes.position.array);
    const fm = new THREE.MeshStandardMaterial({ map: flagTexture(cfg), side: THREE.DoubleSide, roughness: 0.8 }); fm.userData.own = true;
    const flag = new THREE.Mesh(flagGeo, fm); flag.position.set(0, y + h - 0.6, z); flag.rotation.y = Math.PI / 2; flag.castShadow = true; body.add(flag); ship.flag = flag; }
  // accessoires
  const top = T.top || new THREE.Vector3(0, 10, 0), bow = new THREE.Vector3(0, dY(zB - 0.6) + 0.4, zB - 0.2), stern = new THREE.Vector3(0, dY(zS + 0.6) + 0.4, zS + 0.3);
  const lines = T.roof ? [-1, 1].map(s => { const x = s * (T.roof.box.max.x - 0.15), y = Math.min(T.roof.yF, T.roof.yB) - 0.05; return [new THREE.Vector3(x, y, T.roof.box.max.z - 0.2), new THREE.Vector3(x, y, T.roof.box.min.z + 0.2)]; })
    : [[top, bow], [top, stern]];
  if (A.lights) { const bulb = new THREE.SphereGeometry(0.12, 10, 8); lines.forEach(([a, b]) => catenary(a, b, 22, T.roof ? 0.25 : 1.0).forEach((p, i) => { const m = mesh(bulb, bulbMats[i % bulbMats.length], p.x, p.y, p.z); m.castShadow = false; body.add(m); })); }
  if (A.bunting) {
    const cols = ['#e3350d', '#ffcb05', '#2a75bb', '#3ecf8e', '#ffffff', '#ff8af0'], tri = new THREE.BufferGeometry(); tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.25, 0, 0, 0.25, 0, 0, 0, -0.55, 0], 3)); tri.computeVertexNormals();
    const bl = T.roof ? lines.map(([a, b]) => [a.clone().add(new THREE.Vector3(0, -0.15, 0)), b.clone().add(new THREE.Vector3(0, -0.15, 0))]) : [[top, new THREE.Vector3(T.side(zB - 2.5, dY(zB - 2.5), 1), dY(zB - 2.5) + 0.3, zB - 2.5)], [top, new THREE.Vector3(T.side(zB - 2.5, dY(zB - 2.5), -1), dY(zB - 2.5) + 0.3, zB - 2.5)], [top, new THREE.Vector3(T.side(zS + 2, dY(zS + 2), 1), dY(zS + 2) + 0.3, zS + 2)], [top, new THREE.Vector3(T.side(zS + 2, dY(zS + 2), -1), dY(zS + 2) + 0.3, zS + 2)]];
    bl.forEach(([a, b]) => catenary(a, b, 16, T.roof ? 0.3 : 0.8).forEach((p, i) => { const m = mesh(tri, PM(cols[i % cols.length], { side: THREE.DoubleSide }), p.x, p.y, p.z); m.lookAt(p.x + 1, p.y, p.z); m.castShadow = false; body.add(m); }));
  }
  if (A.buoys && style !== 'jonque') {
    const red = PM('#e3350d'), wht = PM('#f8f8f8'), blk = PM('#1b1b22'), arc = new THREE.TorusGeometry(0.55, 0.15, 14, 20, Math.PI), cyl = new THREE.CylinderGeometry(1, 1, 1, 12);
    for (const s of [-1, 1]) for (const z of [zS * 0.5, 0.2, zB * 0.45]) {
      const y = dY(z) * 0.55, g = new THREE.Group(); g.position.set(T.side(z, y, s) + s * 0.18, y, z); g.rotation.y = Math.PI / 2;
      g.add(mesh(arc, red), mesh(arc, wht, 0, 0, 0, 0, 0, Math.PI), mesh(cyl, blk, 0.55, 0, 0, 0, 0, Math.PI / 2, 0.18, 0.12, 0.18), mesh(cyl, blk, -0.55, 0, 0, 0, 0, Math.PI / 2, 0.18, 0.12, 0.18)); body.add(g);
    }
  }
  if (A.barrels && st.barrels) {
    const barrel = new THREE.CylinderGeometry(0.4, 0.4, 0.95, 16), band = new THREE.TorusGeometry(0.41, 0.04, 6, 20);
    for (const [x, z] of st.barrels) { const y = T.deckY(x, z, st.seat.from) + 0.48; body.add(mesh(barrel, PM('#8a5a33', { clearcoat: 0.2 }), x, y, z)); for (const dy of [-0.28, 0.28]) body.add(mesh(band, metal, x, y + dy, z, Math.PI / 2)); }
  }
  if (A.plants && st.plants) {
    for (const [x, z] of st.plants) { const y = T.deckY(x, z, st.seat.from); body.add(mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.55, 16), PM('#c0623a'), x, y + 0.28, z)); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; body.add(mesh(gSph, PM('#3c9d3c', { roughness: 0.6, clearcoat: 0.2 }), x + Math.cos(a) * 0.3, y + 0.9, z + Math.sin(a) * 0.3, 0, -a, 0.9, 0.07, 0.5, 0.16)); } }
  }
  // jonque : halo des lanternes la nuit
  if (T.glows && A.lanterns !== false) for (const c of T.glows) { const gl = new THREE.Sprite(lanternGlowMat); gl.scale.setScalar(2.4); gl.position.copy(c); body.add(gl); }
  mergeShipBody(ship);
  label();
}
