/* =====================================================================
   INTÉRIEURS (maisons, labo, Centre Pokémon, Boutique, Arène)
   On entre en marchant dans la porte : petit fondu, et on se retrouve
   dans la pièce. Les pièces sont construites loin du monde, dans une
   « boîte noire » : depuis l'intérieur on ne voit que la pièce.
   Meubles : KayKit Furniture Bits (licence CC0).
   ===================================================================== */
import { THREE, scene, camera, canvasTex, glowTex, TAU } from './core.js';
import { floorPix } from './pixel.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EXTRA_LANDS } from './world.js';
import { pickNature, NATURE, NATURE_MAP, aloePot } from './nature.js';
import { signTexture } from './enseignes.js';
import { banner, img, PIN, CARTE, BALL } from './deco.js';
import { addExpressRooms } from './entrepot.js';
import { pottedCactus } from './sable.js';   // cactus en pot : la plante vient des nouveaux packs de cactus

export const ROOMS = {};   // id → pièce (+ _void, _lamp : objets techniques)
const BASE = { x: 3200, y: 300, z: -3400 };
const FS = 1.65;   // échelle des meubles KayKit
const loader = new GLTFLoader(), cache = new Map();
const furn = name => { if (!cache.has(name)) cache.set(name, loader.loadAsync(`assets/meubles/${name}.gltf`).then(g => /^cactus_/.test(name) ? pottedCactus(g.scene, name) : g.scene).catch(() => null)); return cache.get(name); };
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
function box(g, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; g.add(b); return b; }

/* ---------- textures de sol ---------- */
const floorTex = {
  bois: () => canvasTex(512, 512, (g, W, H) => { for (let y = 0; y < H; y += 32) for (let x = -((y / 32) % 2) * 64; x < W; x += 128) { const v = 150 + Math.random() * 40; g.fillStyle = `rgb(${v + 40},${v},${v - 50})`; g.fillRect(x, y, 128, 32); g.strokeStyle = 'rgba(60,30,10,.35)'; g.lineWidth = 3; g.strokeRect(x, y, 128, 32); } }),
  carreaux: (a = '#f4f1ea', b = '#e6dccb') => canvasTex(512, 512, (g, W, H) => { for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? a : b; g.fillRect(x * 64, y * 64, 64, 64); } g.strokeStyle = 'rgba(0,0,0,.08)'; for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 64, 0); g.lineTo(i * 64, H); g.stroke(); g.beginPath(); g.moveTo(0, i * 64); g.lineTo(W, i * 64); g.stroke(); } }),
  pierre: () => canvasTex(512, 512, (g, W, H) => { g.fillStyle = '#8f8576'; g.fillRect(0, 0, W, H); for (let i = 0; i < 70; i++) { const x = Math.random() * W, y = Math.random() * H, r = 30 + Math.random() * 40, v = 120 + Math.random() * 50; g.fillStyle = `rgb(${v},${v - 8},${v - 20})`; g.beginPath(); g.ellipse(x, y, r, r * 0.7, Math.random() * 3, 0, TAU); g.fill(); g.strokeStyle = 'rgba(40,30,20,.35)'; g.lineWidth = 4; g.stroke(); } }),
};
function floor(g, w, d, kind, rep = 4) {
  const t = (floorPix[kind[0]] || floorTex[kind[0]])(...(kind.slice(1))).clone(); t.needsUpdate = true; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(w / 4, d / 4);   // sol en pixel art (pixels d'environ 12 cm)
  const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, roughness: 0.8 }));
  f.receiveShadow = true; g.add(f);
}
/* ---------- pièce générique ---------- */
async function buildRoom(id, idx, def) {
  const ox = def.ox ?? (BASE.x + idx * 140), oz = BASE.z, oy = BASE.y, { w, d } = def, wh = def.wallH || 12;   // murs assez hauts : on ne voit plus le vide noir au-dessus
  const g = new THREE.Group(); g.position.set(ox, oy, oz); g.visible = false; scene.add(g); g.updateMatrixWorld(true);
  if (def.model) { const r = await buildModelRoom(id, def, ox, oz, oy, g); if (r) return r; }   // pièce faite d'un modèle 3D complet (Centres Pokémon)
  floor(g, w, d, def.floor || ['bois']);
  const wallM = M(def.wall || '#f3ead8'), lowM = M(def.low || '#b98a5e');
  // murs du fond et des côtés (avec soubassement), muret devant pour voir dedans
  const W = (...a) => { const b = box(...a); b.userData.wall = true; return b; };
  W(g, w + 1, wh, 1, wallM, 0, wh / 2, -d / 2 - 0.5); W(g, w + 1, 1.6, 1.1, lowM, 0, 0.8, -d / 2 - 0.45);
  for (const s of [-1, 1]) { W(g, 1, wh, d + 1, wallM, s * (w / 2 + 0.5), wh / 2, 0); W(g, 1.1, 1.6, d + 1, lowM, s * (w / 2 + 0.45), 0.8, 0); }
  const gap = def.door || 5;
  for (const s of [-1, 1]) box(g, (w - gap) / 2 + 0.5, 1.4, 1, lowM, s * (gap / 2 + (w - gap) / 4 + 0.25), 0.7, d / 2 + 0.5);
  // plafond (visible seulement d'en dessous : il ne gêne jamais la caméra)
  { const c = new THREE.Mesh(new THREE.PlaneGeometry(w + 2, d + 3).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: def.ceil || (def.wallH ? '#2e2a26' : '#fbf6ee'), roughness: 0.9 })); c.position.set(0, wh, 0.8); g.add(c); }
  // mur de façade (avec l'ouverture de la porte) : visible quand on se retourne, caché quand la caméra est dehors
  const front = new THREE.Group(); g.add(front);
  for (const s of [-1, 1]) { const fw = (w - gap) / 2 + 0.5; const m = box(front, fw, wh, 1, wallM, s * (gap / 2 + fw / 2), wh / 2, d / 2 + 1.05); m.castShadow = false; }
  { const m = box(front, gap + 0.2, wh - 6.4, 1, wallM, 0, 6.4 + (wh - 6.4) / 2, d / 2 + 1.05); m.castShadow = false; box(front, gap + 0.8, 0.5, 1.3, lowM, 0, 6.35, d / 2 + 1.05); }
  // la porte : un passage noir, on voit tout de suite par où on sort
  { const lt = canvasTex(64, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#000000'); gr.addColorStop(0.8, '#06060a'); gr.addColorStop(1, '#14141c'); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
    const dl = new THREE.Mesh(new THREE.PlaneGeometry(gap + 0.4, 6.6), new THREE.MeshBasicMaterial({ map: lt, side: THREE.DoubleSide })); dl.position.set(0, 3.3, d / 2 + 2.2); dl.userData.noToon = true; front.add(dl); }
  // tapis de sortie
  box(g, gap - 0.6, 0.06, 2.2, M('#c0392b'), 0, 0.03, d / 2 - 1.4);
  const room = {
    id, name: def.name, interior: true, floor: def.floor || ['bois'], music: def.music || 'menu', x: ox, z: oz, y: oy, limX: w / 2 + 6, limZ: d / 2 + 6, biome: 'interieur', group: g,
    colliders: [], boxes: [], islets: [], shape: {}, spawns: [], noItems: true,
    heightFn: () => oy,
    walkable: (x, z) => !room.blocked(x, z),
    blocked: (x, z) => { const lx = x - ox, lz = z - oz; if (Math.abs(lx) > w / 2 - 0.6) return true; if (lz < -d / 2 + 0.8) return true; if (lz > d / 2 - 0.4 && Math.abs(lx) > gap / 2 - 0.4) return true; return lz > d / 2 + 0.8; },
    exit: { x: ox, z: oz + d / 2 - 0.2 }, entry: { x: ox, z: oz + d / 2 - 3.5 }, w, d, front,
    toWorld: (lx, lz) => new THREE.Vector3(ox + lx, oy, oz + lz),
  };
  // meubles
  for (const [name, lx, lz, ry = 0, sc = 1, solid = true] of def.furn || []) {
    const src = await furn(name); if (!src) continue;
    const o = src.clone(true); o.scale.setScalar(FS * sc); if (/^rug/.test(name)) o.scale.y *= 0.12;   // tapis plats (3 cm) : les pieds restent dessus
    o.position.set(lx, /^pictureframe_(large|medium|small)/.test(name) ? 3.2 : name === 'lamp_table' ? 1.65 : 0, lz); o.rotation.y = ry; g.add(o);
    o.traverse(m => { if (m.isMesh) { m.castShadow = m.receiveShadow = true; } });
    if (solid) { const bb = new THREE.Box3().setFromObject(o); room.boxes.push({ x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z }); }
  }
  if (def.extra) def.extra(g, room);
  if (def.art) decorateRoom(g, room, def.art);
  if (!def.wallH) cozy(g, room, def, wh, wallM);
  EXTRA_LANDS.push(room); ROOMS[id] = room;
  return room;
}

/* ---------- pièce entièrement modélisée (glTF) : le Centre Pokémon « RSE » de Wesai (CC-BY 4.0) ----------
   Le modèle est mis à l'échelle des personnages (profondeur def.model.depth), la porte centrée sur son tapis,
   le sol à y = 0 ; les meubles nommés deviennent des obstacles. Les murs du modèle n'ont qu'une face (vers
   l'intérieur) : vus de dehors ils disparaissent, la caméra voit donc toujours dans la pièce. */
const modelCache = new Map();
const roomModel = src => { if (!modelCache.has(src)) modelCache.set(src, loader.loadAsync(src).then(x => x.scene).catch(e => { console.warn('Pièce 3D', src, e); return null; })); return modelCache.get(src); };
/** recolore une texture pixel par pixel (en HSL) ; mise en cache, partagée par toutes les pièces qui l'utilisent */
const recolorCache = new Map();
function recolorTex(tex, fn) {
  const ck = tex.uuid + fn.name; if (recolorCache.has(ck)) return recolorCache.get(ck);
  const im = tex.image; if (!im || !im.width) return tex;
  const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height;
  const c = cv.getContext('2d'); c.drawImage(im, 0, 0); const D = c.getImageData(0, 0, cv.width, cv.height), a = D.data;
  for (let i = 0; i < a.length; i += 4) { const o = fn(a[i], a[i + 1], a[i + 2]); a[i] = o[0]; a[i + 1] = o[1]; a[i + 2] = o[2]; }
  c.putImageData(D, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.channel = tex.channel;
  t.magFilter = THREE.NearestFilter; t.minFilter = tex.minFilter; t.generateMipmaps = tex.generateMipmaps;
  recolorCache.set(ck, t); return t;
}
/** les rouges, oranges, roses et crèmes deviennent des bleus (même clarté) : la Boutique en bleu */
function toBlue(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, dd = mx - mn;
  if (dd < 0.02) return [r * 255, g * 255, b * 255];
  const s = l > 0.5 ? dd / (2 - mx - mn) : dd / (mx + mn);
  let h = mx === r ? (g - b) / dd + (g < b ? 6 : 0) : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; h *= 60;
  if (s < 0.1 || (h > 75 && h < 315)) return [r * 255, g * 255, b * 255];   // les verts (plante), gris et bleus restent tels quels
  const h2 = 198 + ((h + 45) % 360) * 0.33, s2 = Math.min(1, s * 1.05);
  const k = n => (n + h2 / 30) % 12, A = s2 * Math.min(l, 1 - l), f = n => l - A * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1));
  return [f(0) * 255, f(8) * 255, f(4) * 255];
}
/** Ferme une pièce modélisée avec les murs du modèle lui-même (mêmes panneaux, mêmes couleurs) :
    une 2e rangée de panneaux au-dessus des murs (la caméra est plus haute qu'eux), une façade en panneaux autour de la porte,
    un plafond, et une coque sombre tout autour. Les pièces flottent au-dessus de la carte : sans tout ça, on voyait la plage et la mer. */
function encloseModelRoom(g, room, M0, { x0, x1, z0, z1, xl, xr, gap, walls }) {
  const C = M0.enclose, cxm = (x0 + x1) / 2, W = x1 - x0, gi = g.matrixWorld.clone().invert();
  const mat = walls[0].material.clone(); mat.side = THREE.DoubleSide;   // même texture (recolorée en bleu dans les Boutiques)
  // hauteur des murs du modèle
  let top = 0; const v = new THREE.Vector3();
  for (const m of walls) { const P = m.geometry.attributes.position, M = gi.clone().multiply(m.matrixWorld); for (let i = 0; i < P.count; i++) top = Math.max(top, v.fromBufferAttribute(P, i).applyMatrix4(M).y); }
  const H = top * 2;
  // 1. 2e rangée : chaque face verticale des murs du modèle (entre le sol et le haut) est recopiée juste au-dessus
  { const pos = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
    for (const m of walls) {
      const geo = m.geometry, P = geo.attributes.position, U = geo.attributes.uv, idx = geo.index, M = gi.clone().multiply(m.matrixWorld);
      const nt = (idx ? idx.count : P.count) / 3, vi = i => idx ? idx.getX(i) : i;
      for (let t = 0; t < nt; t++) {
        a.fromBufferAttribute(P, vi(3 * t)).applyMatrix4(M); b.fromBufferAttribute(P, vi(3 * t + 1)).applyMatrix4(M); c.fromBufferAttribute(P, vi(3 * t + 2)).applyMatrix4(M);
        n.subVectors(b, a).cross(v.subVectors(c, a)).normalize();
        if (Math.abs(n.y) > 0.3 || Math.min(a.y, b.y, c.y) < -0.05 || Math.max(a.y, b.y, c.y) > top + 0.05) continue;
        for (const [q, j] of [[a, 3 * t], [b, 3 * t + 1], [c, 3 * t + 2]]) { pos.push(q.x, q.y + top, q.z); uv.push(U.getX(vi(j)), U.getY(vi(j))); }
      }
    }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals();
    const up = new THREE.Mesh(ge, mat); up.receiveShadow = true; up.userData.wall = true; g.add(up); }
  // 2. murs en panneaux construits (module de panneau relevé sur le modèle) : façade autour de la porte, et un fond derrière
  //    les murs de côté et du fond, qui bouche leurs ouvertures (passage de l'escalator…)
  const doorH = 5;
  const panels = (pn, list) => {
    const pos = [], uv = [];
    const quad = (ax, az, bx, bz, ya, yb, frac) => {   // un panneau (ou un morceau), texture calée sur la grille des panneaux
      const k = Math.floor((ya + 1e-4) / top), ky = k * top, va = pn.v[0] + (ya - ky) / top * (pn.v[1] - pn.v[0]), vb = pn.v[0] + (yb - ky) / top * (pn.v[1] - pn.v[0]);
      const ua = pn.u[0], ub = pn.u[0] + (pn.u[1] - pn.u[0]) * frac;
      pos.push(ax, ya, az, bx, ya, bz, bx, yb, bz, ax, ya, az, bx, yb, bz, ax, yb, az); uv.push(ua, va, ub, va, ub, vb, ua, va, ub, vb, ua, vb);
    };
    for (const [ax, az, bx, bz, ya, yb] of list) {
      const L = Math.hypot(bx - ax, bz - az), nM = Math.max(1, Math.round(L / pn.w)), f = Math.min(1, L / nM / pn.w);
      for (let i = 0; i < nM; i++) { const x0_ = ax + (bx - ax) * i / nM, z0_ = az + (bz - az) * i / nM, x1_ = ax + (bx - ax) * (i + 1) / nM, z1_ = az + (bz - az) * (i + 1) / nM;
        for (let y = ya; y < yb - 1e-3;) { const ny = Math.min(yb, (Math.floor((y + 1e-4) / top) + 1) * top); quad(x0_, z0_, x1_, z1_, y, ny, f); y = ny; } }
    }
    const ge = new THREE.BufferGeometry(); ge.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); ge.computeVertexNormals();
    const me = new THREE.Mesh(ge, mat); me.receiveShadow = true; me.userData.wall = true; return me;
  };
  { const zf = z1 + 0.05;
    room.front.add(panels(M0.panel, [[xl, zf, -gap / 2, zf, 0, H], [gap / 2, zf, xr, zf, 0, H], [-gap / 2, zf, 0, zf, doorH, H], [0, zf, gap / 2, zf, doorH, H]]));
    const bk = 0.3, ps = M0.panelSide || M0.panel;
    g.add(panels(ps, [[xl - bk, z1, xl - bk, z0 - bk, 0, H], [xr + bk, z0 - bk, xr + bk, z1, 0, H]]));
    g.add(panels(M0.panel, [[xl - bk, z0 - bk, xr + bk, z0 - bk, 0, H]]));
    // encadrement de la porte (couleur des bandes du mur)
    const lowM = M(C.low); for (const sx of [-1, 1]) box(room.front, 0.35, doorH, 0.3, lowM, sx * (gap / 2 + 0.17), doorH / 2, zf - 0.1); box(room.front, gap + 0.7, 0.35, 0.3, lowM, 0, doorH + 0.17, zf - 0.1); }
  // 3. plafond juste au-dessus de la 2e rangée : uni, dans la teinte claire des panneaux (même texture, donc bleu dans les Boutiques)
  { const ge = new THREE.PlaneGeometry(W + 2, z1 - z0 + 3).rotateX(Math.PI / 2), U = ge.attributes.uv, [cu, cv] = M0.ceilUV || [0.06, 0.6];
    for (let i = 0; i < U.count; i++) U.setXY(i, cu, cv);
    const c = new THREE.Mesh(ge, mat); c.position.set(cxm, H, (z0 + z1) / 2 + 0.8); g.add(c); }
  // 4. la coque : quoi qu'il arrive, autour de la pièce il n'y a que du noir (jamais la plage ni la mer)
  { const sh = new THREE.Mesh(new THREE.BoxGeometry(W + 8, 60, z1 - z0 + 30), new THREE.MeshBasicMaterial({ color: '#07070b', side: THREE.BackSide })); sh.position.set(cxm, 20, (z0 + z1) / 2 + 11); sh.userData.noToon = true; g.add(sh); }
}
async function buildModelRoom(id, def, ox, oz, oy, g) {
  const M0 = def.model;
  const base = await roomModel(M0.src); if (!base) return null;
  const src = base.clone(true);
  for (const n of M0.hide || []) { const o = src.getObjectByName(n); if (o) o.visible = false; }
  src.traverse(m => { if (!m.isMesh) return; m.castShadow = m.receiveShadow = true; const mt = m.material = m.material.clone(); mt.side = THREE.FrontSide; mt.roughness = 0.85; mt.metalness = 0; if (mt.map) { mt.map.magFilter = THREE.NearestFilter; mt.map.needsUpdate = true; if (M0.recolor) mt.map = recolorTex(mt.map, M0.recolor); } });
  src.updateMatrixWorld(true);
  const bbOf = name => { const o = src.getObjectByName(name); return o ? new THREE.Box3().setFromObject(o) : null; };
  const floorB = bbOf(M0.floor || 'Floor') || new THREE.Box3().setFromObject(src), doorB = bbOf(M0.door || 'Carpet');
  const k = M0.depth / (floorB.max.z - floorB.min.z);
  const holder = new THREE.Group(); holder.add(src); holder.scale.setScalar(k);
  const cx = doorB ? (doorB.min.x + doorB.max.x) / 2 : (floorB.min.x + floorB.max.x) / 2, cz = (floorB.min.z + floorB.max.z) / 2;
  holder.position.set(-cx * k, -floorB.max.y * k, -cz * k); g.add(holder); g.updateMatrixWorld(true);
  // meubles passés de l'autre côté de la pièce (symétrie par rapport à l'axe de la porte)
  if (M0.mirror) {
    const px = new THREE.Vector3(); g.getWorldPosition(px);
    const R = new THREE.Matrix4().makeTranslation(px.x, 0, 0).multiply(new THREE.Matrix4().makeScale(-1, 1, 1)).multiply(new THREE.Matrix4().makeTranslation(-px.x, 0, 0));
    for (const n of M0.mirror) { const o = src.getObjectByName(n); if (!o) continue; const L = o.parent.matrixWorld.clone().invert().multiply(R.clone().multiply(o.matrixWorld)); L.decompose(o.position, o.quaternion, o.scale); }
    g.updateMatrixWorld(true);
  }
  // la plante en pot du modèle (texture en pixels) : remplacée par un aloès en pot (pack « Aloe Plant Set »)
  if (NATURE_MAP.aloe) { const t = src.getObjectByName('Tree'); if (t && t.visible) { const b = new THREE.Box3().setFromObject(t), lo = g.worldToLocal(new THREE.Vector3((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2)); t.visible = false; const p = aloePot(Math.random, Math.min(2.6, (b.max.y - b.min.y) * 0.95)); p.position.copy(lo); g.add(p); } }
  // le modèle n'a pas de mur à droite (on voyait la mer) : on recopie le mur de gauche, en miroir, de l'autre côté
  let rightWall = null;
  if (M0.closeRight) {
    let wm = null; const wo = src.getObjectByName(M0.closeRight); if (wo) wo.traverse(o => { if (o.isMesh && !wm) wm = o; });
    if (wm) {
      const gi = g.matrixWorld.clone().invert(), toG = gi.multiply(wm.matrixWorld), geo = wm.geometry, idx = geo.index, P = geo.attributes.position, v = new THREE.Vector3();
      const nTri = (idx ? idx.count : P.count) / 3, vi = i => idx ? idx.getX(i) : i, keep = [];
      const lx0 = (floorB.min.x - cx) * k;
      for (let t = 0; t < nTri; t++) { let ok = true; for (let j = 0; j < 3; j++) { v.fromBufferAttribute(P, vi(t * 3 + j)).applyMatrix4(toG); if (v.x > lx0 + (M0.closeW || 0.8)) { ok = false; break; } } if (ok) keep.push(t); }
      if (keep.length) {
        const ng = new THREE.BufferGeometry(), get = ['getX', 'getY', 'getZ', 'getW'];
        for (const nm in geo.attributes) { const a = geo.attributes[nm], is = a.itemSize, arr = new Float32Array(keep.length * 3 * is); let o = 0; for (const t of keep) for (let j = 0; j < 3; j++) { const q = vi(t * 3 + j); for (let c = 0; c < is; c++) arr[o++] = a[get[c]](q); } ng.setAttribute(nm, new THREE.BufferAttribute(arr, is)); }
        const lx1 = (floorB.max.x - cx) * k, R = new THREE.Matrix4().makeTranslation(lx0 + lx1, 0, 0).multiply(new THREE.Matrix4().makeScale(-1, 1, 1));
        const wmat = wm.material.clone(); wmat.side = THREE.DoubleSide; const wr = new THREE.Mesh(ng, wmat); rightWall = wr; wr.matrixAutoUpdate = false; wr.matrix.copy(R.multiply(toG)); wr.castShadow = wr.receiveShadow = true; g.add(wr); g.updateMatrixWorld(true);
      }
    }
  }
  const x0 = (floorB.min.x - cx) * k, x1 = (floorB.max.x - cx) * k, z0 = (floorB.min.z - cz) * k, z1 = (floorB.max.z - cz) * k, w = x1 - x0, d = z1 - z0;
  const xl = M0.wallT ? x0 + M0.wallT : x0, xr = M0.wallT && M0.closeRight ? x1 - M0.wallT : x1;   // murs épais : on bute contre leur face intérieure
  const gap = doorB ? (doorB.max.x - doorB.min.x) * k : 5, m = M0.margin ?? 1.1;
  const room = {
    id, name: def.name, interior: true, floor: def.floor || ['carreaux'], music: def.music || 'menu', x: ox, z: oz, y: oy, limX: Math.max(-x0, x1) + 6, limZ: d / 2 + 6, biome: 'interieur', group: g,
    colliders: [], boxes: [], islets: [], shape: {}, spawns: [], noItems: true, model: true,
    heightFn: () => oy,
    walkable: (x, z) => !room.blocked(x, z),
    blocked: (x, z) => { const lx = x - ox, lz = z - oz; if (lx < xl + m || lx > xr - m) return true; if (lz < z0 + m) return true; if (lz > z1 - 0.4 && Math.abs(lx) > gap / 2 - 0.4) return true; if (lz > z1 + 0.8) return true; return room.boxes.some(b => x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1); },
    exit: { x: ox, z: oz + z1 - 0.2 }, entry: { x: ox, z: oz + z1 - 3.5 }, w, d, front: new THREE.Group(), npcAt: M0.npcAt || null,
    toWorld: (lx, lz) => new THREE.Vector3(ox + lx, oy, oz + lz),
  };
  g.add(room.front);
  for (const [name, pad = 0.15] of M0.solid || []) { const o = src.getObjectByName(name); if (!o) continue; const b = new THREE.Box3().setFromObject(o); room.boxes.push({ x0: b.min.x - pad, x1: b.max.x + pad, z0: b.min.z - pad, z1: b.max.z + pad }); }
  // la sortie : un passage sombre derrière le tapis, on voit tout de suite par où on sort
  { const lt = canvasTex(64, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#000000'); gr.addColorStop(1, '#14141c'); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
    const dl = new THREE.Mesh(new THREE.PlaneGeometry(gap, 5), new THREE.MeshBasicMaterial({ map: lt })); dl.position.set(0, 2.5, z1 + 0.25); dl.rotation.y = Math.PI; dl.userData.noToon = true; g.add(dl); }
  // lumière douce de Centre Pokémon
  { const [sky, ground] = M0.hemi || ['#fff6f0', '#e8b8b8']; g.add(new THREE.HemisphereLight(sky, ground, 0.55)); }
  room.lampColor = M0.lampColor || '#fff1e6'; room.lampI = def.lampI || 220;
  if (M0.enclose) {
    const walls = []; const wo = src.getObjectByName(M0.closeRight || 'Wall'); if (wo) wo.traverse(o => { if (o.isMesh && !walls.length) walls.push(o); }); if (rightWall) walls.push(rightWall);
    if (walls.length) encloseModelRoom(g, room, M0, { x0, x1, z0, z1, xl, xr, gap, walls });
  }
  { const side = (def.art && def.art.side) || M0.posters; if (side && M0.enclose) side.slice(0, 2).forEach((p, i) => frame(g, i ? xr - 0.08 : xl + 0.08, 3.6, i && M0.posterZr != null ? M0.posterZr : -2, i ? -Math.PI / 2 : Math.PI / 2, p, 2.4, 3.2)); }   // deux affiches simples, une par mur
  if (M0.extra) M0.extra(g, room, src);
  EXTRA_LANDS.push(room); ROOMS[id] = room;
  return room;
}

/* ---------- illustrations dans les pièces : cadres dorés, mur de Balls, bannières ---------- */
function frame(g, x, y, z, ry, path, w = 3, h = 4) {
  const f = new THREE.Group(); f.position.set(x, y, z); f.rotation.y = ry; g.add(f);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h + 0.4, 0.15), new THREE.MeshStandardMaterial({ color: '#d9a93a', metalness: 0.7, roughness: 0.3 })); f.add(fr);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: img(path, w / h) })); pic.position.z = 0.09; pic.userData.noToon = true; f.add(pic);
}
/* ---------- un intérieur plus vivant : corniche, fenêtres à rideaux, suspensions, plantes, horloge ---------- */
const skyTex = () => canvasTex(128, 128, (c, W, H) => {
  const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#7cc4f4'); gr.addColorStop(1, '#d4efff'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
  c.fillStyle = 'rgba(255,255,255,.9)'; for (const [x, y, r] of [[30, 40, 14], [44, 36, 18], [60, 42, 13], [92, 80, 12], [104, 76, 16]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
  c.fillStyle = '#7fcf6a'; c.fillRect(0, H * 0.82, W, H * 0.18);
});
let SKY = null;
function sideWindow(g, x, z, ry, curtain) {
  const f = new THREE.Group(); f.position.set(x, 4.6, z); f.rotation.y = ry; g.add(f);
  box(f, 4.6, 3.8, 0.25, M('#ffffff'), 0, 0, 0);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.2), new THREE.MeshBasicMaterial({ map: SKY || (SKY = skyTex()) })); glass.position.z = 0.14; glass.userData.noToon = true; f.add(glass);
  box(f, 0.16, 3.2, 0.1, M('#ffffff'), 0, 0, 0.18); box(f, 4, 0.16, 0.1, M('#ffffff'), 0, 0, 0.18);
  box(f, 5, 0.3, 0.6, M('#ffffff'), 0, -2.05, 0.25);   // rebord
  box(f, 5.8, 0.12, 0.12, M('#b8892f', { metalness: 0.6, roughness: 0.3 }), 0, 2.3, 0.45);   // tringle
  for (const s of [-1, 1]) { const c = box(f, 1.1, 4.4, 0.18, M(curtain, { roughness: 0.95 }), s * 2.55, 0.1, 0.42); c.castShadow = false; }
}
function pendant(g, x, z, y, col) {
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 2.4, 6), M('#333')); cord.position.set(x, y + 1.2, z); g.add(cord);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(1.1, 1, 20, 1, true), M(col, { side: THREE.DoubleSide, roughness: 0.5 })); shade.position.set(x, y - 0.3, z); g.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), new THREE.MeshStandardMaterial({ color: '#fff6d8', emissive: '#ffd98a', emissiveIntensity: 2 })); bulb.position.set(x, y - 0.75, z); g.add(bulb);
}
function wallClock(g, x, y, z, ry) {
  const c = new THREE.Group(); c.position.set(x, y, z); c.rotation.y = ry; g.add(c);
  const face = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.8, 0.12, 28).rotateX(Math.PI / 2), M('#fffaf0')); c.add(face);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.09, 8, 28), M('#e3350d')); c.add(rim);
  box(c, 0.06, 0.55, 0.05, M('#222'), 0, 0.25, 0.09); box(c, 0.4, 0.06, 0.05, M('#222'), 0.18, 0, 0.09);
}
function cozy(g, room, def, wh, wallM) {
  const { w, d } = room, trim = M('#ffffff'), curtain = def.curtain || (def.low || '#c96f3a');
  // corniche en haut des murs, plinthe claire
  box(g, w + 1, 0.45, 0.6, trim, 0, wh - 0.25, -d / 2 + 0.05);
  for (const s of [-1, 1]) box(g, 0.6, 0.45, d + 1, trim, s * (w / 2 - 0.05), wh - 0.25, 0);
  // fenêtres à rideaux sur les côtés (là où il n'y a pas de tableau)
  for (const s of [-1, 1]) sideWindow(g, s * (w / 2 - 0.02), d / 4 + 0.5, -s * Math.PI / 2, curtain);
  // suspensions lumineuses
  for (const x of [-w / 4, w / 4]) pendant(g, x, 0, wh - 2.4, def.lamp || '#2f3e55');
  // plantes près de l'entrée et horloge
  plant(g, -w / 2 + 2, d / 2 - 2.6, 0.9); plant(g, w / 2 - 2, d / 2 - 2.6, 0.9);
  room.boxes.push({ x0: room.x - w / 2, x1: room.x - w / 2 + 3, z0: room.z + d / 2 - 4, z1: room.z + d / 2 - 1.2 }, { x0: room.x + w / 2 - 3, x1: room.x + w / 2, z0: room.z + d / 2 - 4, z1: room.z + d / 2 - 1.2 });
  wallClock(g, w / 2 - 0.15, 7.6, -d / 2 + 3, -Math.PI / 2);
}
function decorateRoom(g, room, art) {
  const { w, d } = room, back = -d / 2 + 0.12;
  if (art.frames) art.frames.forEach((p, i, a) => frame(g, (i - (a.length - 1) / 2) * (art.gap || 7.5) + (art.shift || 0), art.y || 4.6, back, 0, p, art.fw || 3, art.fh || 4));
  if (art.side) art.side.forEach((p, i) => frame(g, (i % 2 ? 1 : -1) * (w / 2 - 0.12), art.y || 4.6, -d / 4 + Math.floor(i / 2) * 8, (i % 2 ? -1 : 1) * Math.PI / 2, p, 2.6, 3.4));
  if (art.balls) { art.balls.forEach((b, i) => { const col = i % 5, row = Math.floor(i / 5); const m = new THREE.Mesh(new THREE.CircleGeometry(0.7, 24), new THREE.MeshBasicMaterial({ map: img(BALL(b)), transparent: true, alphaTest: 0.25 })); m.position.set(art.bx + (col - 2) * 1.7, 3.4 - row * 1.6, back + 0.05); m.userData.noToon = true; g.add(m); }); }
  if (art.banners) art.banners.forEach((p, i) => banner(g, (i % 2 ? 1 : -1) * (w / 2 - 0.4), 12.5, -d / 2 + 14 + Math.floor(i / 2) * 18, (i % 2 ? -1 : 1) * Math.PI / 2, CARTE(p), 4, 8));
}
/* ---------- éléments spéciaux ---------- */
function counter(g, room, x, z, w, color = '#f2f2f2', top = '#e0392e') {
  box(g, w, 1.5, 2, M(color), x, 0.75, z); box(g, w + 0.4, 0.25, 2.4, M(top, { roughness: 0.4 }), x, 1.62, z);
  room.boxes.push({ x0: room.x + x - w / 2 - 0.2, x1: room.x + x + w / 2 + 0.2, z0: room.z + z - 1.2, z1: room.z + z + 1.2 });
}
function healMachine(g, x, z) {
  box(g, 4, 2.4, 2, M('#d9dde2', { metalness: 0.3, roughness: 0.4 }), x, 1.2, z);
  for (let i = 0; i < 6; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.28, 16, 10), M(i % 2 ? '#ffffff' : '#e3350d', { roughness: 0.3, emissive: '#ff5a5a', emissiveIntensity: 0.15 })); b.position.set(x - 1.4 + (i % 3) * 1.4, 2.65, z - 0.4 + Math.floor(i / 3) * 0.8); g.add(b); }
}
/** enseigne intérieure moderne : bandeau arrondi, petite Poké Ball, texte en Fredoka (minuscules, bien lisible) */
function sign(g, text, x, y, z, w = 8, bg = '#e0392e', fg = '#fff') {
  const W = 1024, H = 200;
  const t = canvasTex(W, H, () => {}), draw = () => {
    const c = t.image.getContext('2d'); c.clearRect(0, 0, W, H);
    const r = 70; c.beginPath(); c.roundRect(6, 6, W - 12, H - 12, r); c.fillStyle = bg; c.fill();
    c.lineWidth = 8; c.strokeStyle = 'rgba(255,255,255,.85)'; c.beginPath(); c.roundRect(20, 20, W - 40, H - 40, r - 14); c.stroke();
    // petite Poké Ball
    const bx = 120, by = H / 2, br = 46; c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, br, 0, TAU); c.fill();
    c.fillStyle = bg; c.beginPath(); c.arc(bx, by, br - 7, Math.PI, 0); c.fill(); c.fillStyle = '#222'; c.fillRect(bx - br + 7, by - 4, (br - 7) * 2, 8);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(bx, by, 13, 0, TAU); c.fill(); c.lineWidth = 5; c.strokeStyle = '#222'; c.stroke();
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; let fs = 104; c.font = `600 ${fs}px Fredoka, 'Barlow Condensed', sans-serif`;
    while (c.measureText(text).width > W - 300 && fs > 50) { fs -= 4; c.font = `600 ${fs}px Fredoka, 'Barlow Condensed', sans-serif`; }
    c.fillText(text, W / 2 + 60, H / 2 + 6); t.needsUpdate = true;
  };
  draw(); if (document.fonts) document.fonts.load('600 100px Fredoka').then(draw).catch(() => {});
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w * H / W), new THREE.MeshBasicMaterial({ map: t, transparent: true })); m.position.set(x, y, z); m.userData.noToon = true; g.add(m); return m;
}
function shelfItems(g, x, z, rows = 3, w = 6) {
  box(g, w, 5.6, 1.4, M('#b98a5e'), x, 2.8, z);
  const cols = ['#e3350d', '#2a75bb', '#f2d22e', '#3ecf8e', '#8b5cc8', '#ff8fc8'];
  for (let r = 0; r < rows; r++) for (let i = 0; i < 6; i++) { const it = new THREE.Mesh(i % 2 ? new THREE.SphereGeometry(0.28, 12, 8) : new THREE.BoxGeometry(0.5, 0.7, 0.4), M(cols[(i + r) % cols.length], { roughness: 0.4 })); it.position.set(x - w / 2 + 0.6 + i * (w - 1.2) / 5, 1.1 + r * 1.7, z + 0.75); g.add(it); }
}
function plant(g, x, z, s = 1, room) { if (room) room.colliders.push({ x: room.x + x, z: room.z + z, r: 0.7 * s });   // le pot est solide
  if (NATURE_MAP.aloe) { const p = aloePot(Math.random, 2.3 * s); p.position.set(x, 0, z); g.add(p); return; } const q = pickNature('bush', Math.random); if (!q) return; for (const p of q.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.scale.setScalar(q.k * 0.7 * s); m.position.set(x, 1.1, z); g.add(m); } box(g, 1.6 * s, 1.2, 1.6 * s, M('#c96f3a'), x, 0.6, z); }

/* =====================================================================
   LES PIÈCES
   ===================================================================== */
const DEFS = {
  maison_joueur: { name: 'Ta maison', w: 30, d: 22, floor: ['bois'], wall: '#f6ecda', low: '#a8744a', music: 'maison',
    furn: [['bed_single_A', -11, -6, 0], ['cabinet_small_decorated', -6.5, -9.6], ['rug_oval_A', 1, 1, 0, 1.4, false], ['couch_pillows', 6, -8, 0], ['table_low', 6, -3.5], ['armchair', 11.5, -3, -Math.PI / 2], ['lamp_standing', 12, -9], ['shelf_B_large_decorated', -1, -10.2], ['table_medium', -9, 4], ['chair_A_wood', -9, 7, Math.PI], ['chair_A_wood', -9, 1.2], ['pictureframe_large_A', 3, -10.4, 0, 1, false], ['cactus_medium_A', 13, 8], ['rug_rectangle_A', -9, 4, 0, 1.25, false], ['shelf_A_small', -14, 1.5, Math.PI / 2], ['pictureframe_large_B', -11, -10.4, 0, 1, false], ['pictureframe_small_A', -14.4, -4, Math.PI / 2, 1, false], ['lamp_standing', -14, -9.4], ['cabinet_medium', 14, 3, -Math.PI / 2], ['cactus_medium_B', -13.5, 9]],
    extra: (g) => { box(g, 5, 3.2, 0.6, M('#22252b', { roughness: 0.3 }), 6, 3.2, -10.3); const scr = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.6), new THREE.MeshStandardMaterial({ color: '#7fd0ff', emissive: '#5ab4ff', emissiveIntensity: 0.9 })); scr.position.set(6, 3.2, -9.95); g.add(scr); } },
  maison_rival: { name: 'Maison de Basile', w: 28, d: 20, floor: ['bois'], wall: '#e8f0f6', low: '#5c6b78',
    furn: [['bed_double_B', -9, -5.5], ['rug_rectangle_stripes_A', 2, 0, 0, 1.3, false], ['couch', 7, -7.5], ['table_medium_long', 0, 4, 0], ['chair_B', -3, 6.8, Math.PI], ['chair_B', 3, 6.8, Math.PI], ['shelf_A_big', 11.5, 2, -Math.PI / 2], ['lamp_standing', -4, -8.8], ['pictureframe_medium', 2, -9.4, 0, 1, false], ['cactus_small_A', -12, 7], ['chair_B', -3, 1.2], ['chair_B', 3, 1.2], ['table_low', 7, -4], ['armchair_pillows', 11.5, -6, -Math.PI / 2], ['shelf_B_small_decorated', -13, 2, Math.PI / 2], ['pictureframe_large_B', -9, -9.6, 0, 1, false], ['cactus_medium_A', 12, 8], ['rug_oval_B', -9, -1.5, 0, 1.1, false]] },
  labo: { name: 'Laboratoire du Prof. Fougère', w: 40, d: 26, floor: ['carreaux', '#eef2f5', '#dfe6ea'], wall: '#f4f7f9', low: '#3d6b4a', music: 'maison', windows: 3,
    furn: [['shelf_B_large_decorated', -14, -12.2], ['shelf_B_large_decorated', -9, -12.2], ['shelf_B_large_decorated', 9, -12.2], ['shelf_B_large_decorated', 14, -12.2], ['book_set', 16, 6], ['cactus_medium_B', -17, 10], ['cactus_medium_A', 17, 10], ['lamp_standing', -17, -11], ['table_medium', -12, 6], ['chair_A', -12, 8.6, Math.PI], ['table_medium', 12, 6], ['chair_A', 12, 8.6, Math.PI], ['cabinet_medium', -19, 0, Math.PI / 2], ['cabinet_medium_decorated', 19, 0, -Math.PI / 2], ['lamp_standing', 17, -11], ['pictureframe_large_A', -4, -12.4, 0, 1, false], ['pictureframe_large_B', 4, -12.4, 0, 1, false], ['rug_rectangle_A', 0, 5, 0, 1.6, false]],
    extra: (g, room) => {
      // grande table avec les trois Poké Balls des starters
      box(g, 10, 1.5, 3.4, M('#f4f4f4'), 0, 0.75, -3); box(g, 10.4, 0.25, 3.8, M('#3d6b4a'), 0, 1.6, -3);
      room.boxes.push({ x0: room.x - 5.2, x1: room.x + 5.2, z0: room.z - 4.9, z1: room.z - 1.1 });
      // le terminal du WiWiDex, à côté de son archiviste
      box(g, 1.6, 1.5, 0.9, M('#2a3140', { roughness: 0.5 }), 2.4, 0.75, -10.6); box(g, 1.3, 0.85, 0.08, M('#5fe0c8', { emissive: '#2fb39a', emissiveIntensity: 0.8 }), 2.4, 2.05, -10.25); box(g, 1.5, 1.05, 0.12, M('#1d222c'), 2.4, 2.05, -10.32);
      room.boxes.push({ x0: room.x + 1.5, x1: room.x + 3.3, z0: room.z - 11.1, z1: room.z - 10.1 });
      for (let i = 0; i < 3; i++) { const b = new THREE.Group(); b.position.set(-3 + i * 3, 2.15, -3); g.add(b); const t = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 10, 0, TAU, 0, Math.PI / 2), M('#e3350d', { roughness: 0.25 })), u = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 10, 0, TAU, Math.PI / 2, Math.PI / 2), M('#ffffff', { roughness: 0.25 })); b.add(t, u); }
      // machines et écrans
      for (const s of [-1, 1]) { box(g, 4, 4.5, 2.2, M('#d9dde2', { metalness: 0.35, roughness: 0.4 }), s * 15, 2.25, -5); const sc = new THREE.Mesh(new THREE.PlaneGeometry(3, 2), new THREE.MeshStandardMaterial({ color: '#3ecf8e', emissive: '#3ecf8e', emissiveIntensity: 0.8 })); sc.position.set(s * 15, 3, -3.85); g.add(sc); room.boxes.push({ x0: room.x + s * 15 - 2.2, x1: room.x + s * 15 + 2.2, z0: room.z - 6.2, z1: room.z - 3.8 }); }
      sign(g, 'Labo du Prof. Fougère', 0, 8.2, -12.9, 10, '#3d6b4a');
    } },
  centre: { name: 'Centre Pokémon de Galetville', w: 38, d: 26, floor: ['carreaux', '#fff3f4', '#f7d9de'], wall: '#fff7f2', low: '#e0392e', music: 'maison', windows: 2,
    furn: [['couch_pillows', -14, 6, Math.PI / 2], ['table_low', -10.5, 6], ['couch_pillows', 14, 6, -Math.PI / 2], ['table_low', 10.5, 6], ['lamp_standing', -17, -1], ['lamp_standing', 17, -1], ['rug_oval_B', 0, 4, 0, 1.6, false], ['couch', -9, 10.5, Math.PI], ['couch', 9, 10.5, Math.PI], ['shelf_B_large_decorated', 12, -12.2], ['cactus_medium_B', -17.5, 11], ['cactus_medium_A', 17.5, 11]],
    extra: (g, room) => { counter(g, room, 0, -6, 14); healMachine(g, 5, -10); sign(g, 'Centre Pokémon', 0, 8.4, -12.9, 8.5); plant(g, -16, -10, 1, room); plant(g, 16, -10, 1, room); box(g, 3, 4, 1.2, M('#2a75bb'), -14, 2, -11.8); const pc = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 1.6), new THREE.MeshStandardMaterial({ color: '#7fd0ff', emissive: '#7fd0ff', emissiveIntensity: 0.9 })); pc.position.set(-14, 2.8, -11.15); g.add(pc); room.boxes.push({ x0: room.x - 15.6, x1: room.x - 12.4, z0: room.z - 12.6, z1: room.z - 11 }); } },
  boutique: { name: 'Boutique', w: 32, d: 22, floor: ['carreaux', '#eef4fb', '#d9e6f4'], wall: '#f5f9fd', low: '#2a75bb', music: 'port',
    furn: [['rug_rectangle_B', 0, 3, 0, 1.4, false], ['lamp_standing', 14, 8], ['cactus_medium_B', -14, 8], ['shelf_B_large_decorated', 14.4, 2, -Math.PI / 2], ['cabinet_medium_decorated', -14.4, 7, Math.PI / 2], ['cactus_small_A', 14, -9.5], ['shelf_B_small_decorated', 14.4, -4, -Math.PI / 2]],
    extra: (g, room) => { counter(g, room, 8, -5, 9, '#ffffff', '#2a75bb'); shelfItems(g, -10, -9.8); shelfItems(g, -3, -9.8); shelfItems(g, -13.8, 0, 3, 5); room.boxes.push({ x0: room.x - 13.2, x1: room.x + 0.2, z0: room.z - 10.6, z1: room.z - 9 }, { x0: room.x - 14.9, x1: room.x - 12.7, z0: room.z - 2.6, z1: room.z + 2.6 }); sign(g, 'Boutique', 8, 8, -10.9, 7, '#2a75bb'); } },
  maison_rose: { name: 'Maison de Mamie Rose', w: 26, d: 20, floor: ['bois'], wall: '#f9e9ef', low: '#9a6b8a',
    furn: [['armchair_pillows', -6, -5, 0.4], ['rug_oval_A', -3, -1, 0, 1.2, false], ['table_small', -2.5, -5.5], ['lamp_table', -2.5, -5.5, 0, 1, false], ['bed_single_B', 8, -6], ['shelf_A_small', 0, -9.4], ['pictureframe_small_B', -6, -9.5, 0, 1, false], ['cactus_small_B', 11, 6], ['cabinet_medium_decorated', -10.5, 4, Math.PI / 2], ['table_medium', 6, 3], ['chair_A', 6, 6, Math.PI], ['chair_A', 6, 0.2], ['rug_rectangle_stripes_B', 6, 3, 0, 1.2, false], ['pictureframe_medium', 8, -9.5, 0, 1, false], ['couch_pillows', -11, -5.5, Math.PI / 2], ['cactus_medium_A', -11.5, 8.5], ['lamp_standing', 11.5, -8.5], ['pictureframe_small_C', 12.4, 1, -Math.PI / 2, 1, false]] },
};
/* ---------- l'Arène : une grande salle de pierre spectaculaire ---------- */
const ROCK = { field: '#b89b70', fire: ['#ffb040', '#ff6a10'], crystal: ['#c9a2ff', '#a070ff'], banner: ['MAX', 'Champion · type Roche'], bg: ['#7a2f22', '#3d1810'], fg: '#ffd84a', emblem: ['#d9c9a8', '#ffcf5a'], stone: '#6d6357', stand: ['#7a6a58', '#8a7a66'], deco: 'rocks' };
const WATER = { field: '#8fc9e0', fire: ['#bff6ff', '#2a9bff'], crystal: ['#9ff0ff', '#2ab4ff'], banner: ['TOJI', 'Champion · type Eau'], bg: ['#1d5f8a', '#0b2a44'], fg: '#bfe9ff', emblem: ['#bfe9ff', '#2ab4ff'], stone: '#5f7f96', stand: ['#4f6f86', '#5f7f96'], deco: 'pools' };
const KITCHEN = { field: '#d9b48a', fire: ['#ffb040', '#ff5a10'], crystal: ['#ffb070', '#ff5a10'], banner: ['MERGUEZ', 'Champion · type Feu'], bg: ['#7a1f0f', '#3d0f08'], fg: '#ffd84a', emblem: ['#ffd9a0', '#ff8a3a'], stone: '#6a3a24', stand: ['#7a4a2a', '#8a5a34'], deco: 'kitchen' };
const ELEC = { field: '#e8d98a', fire: ['#fff7a0', '#ffd000'], crystal: ['#fff59a', '#ffd000'], banner: ['KASSIS « K6 »', 'Championne · type Électrik'], bg: ['#2a2a38', '#111118'], fg: '#ffd84a', emblem: ['#fff59a', '#ffd000'], stone: '#4a4a58', stand: ['#3a3a48', '#4a4a58'], deco: 'coils' };
const gymExtra = (T = ROCK) => (g, room) => {
  const { w, d } = room;
  const R = (() => { let s = 99; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  if (T.deco === 'pools') {
    // bassins le long des murs, nénuphars, cascade au fond
    const waterM = new THREE.MeshStandardMaterial({ color: '#2f9bd6', emissive: '#1a6fa8', emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.9 });
    for (const sd of [-1, 1]) { const pool = new THREE.Mesh(new THREE.PlaneGeometry(7, d - 12).rotateX(-Math.PI / 2), waterM); pool.position.set(sd * (w / 2 - 4), 0.12, 0); g.add(pool); box(g, 0.6, 0.5, d - 12, M('#cfe6f0'), sd * (w / 2 - 7.8), 0.25, 0); room.pools = room.pools || []; room.pools.push(pool);
      for (let i = 0; i < 7; i++) { const lily = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 0.1, 16), M('#4caf50')); lily.position.set(sd * (w / 2 - 4 + Math.sin(i * 2.3) * 2), 0.2, -d / 2 + 8 + i * 8.5); g.add(lily); } }
    const fall = new THREE.Mesh(new THREE.PlaneGeometry(16, 13), new THREE.MeshStandardMaterial({ color: '#9fdcff', emissive: '#4ab0ff', emissiveIntensity: 0.6, transparent: true, opacity: 0.85, map: canvasTex(128, 256, (c, W, H) => { for (let y = 0; y < H; y += 4) { c.fillStyle = `rgba(255,255,255,${0.2 + Math.random() * 0.5})`; c.fillRect(Math.random() * W, y, 6 + Math.random() * 20, 3); } }) }));
    fall.material.map.wrapS = fall.material.map.wrapT = THREE.RepeatWrapping; fall.position.set(0, 7, -d / 2 + 0.3); g.add(fall); room.fall = fall;
    room.boxes.push({ x0: room.x - w / 2, x1: room.x - w / 2 + 8, z0: room.z - d / 2 + 6, z1: room.z + d / 2 - 6 }, { x0: room.x + w / 2 - 8, x1: room.x + w / 2, z0: room.z - d / 2 + 6, z1: room.z + d / 2 - 6 });
  }
  if (T.deco === 'coils') {
    // bobines Tesla le long des murs : arcs électriques et sphères lumineuses
    const metal = new THREE.MeshStandardMaterial({ color: '#8a8f99', metalness: 0.8, roughness: 0.3 }), glowM = new THREE.MeshStandardMaterial({ color: '#fff7a0', emissive: '#ffd000', emissiveIntensity: 2.2 });
    room.coils = [];
    for (const sd of [-1, 1]) for (let k = 0; k < 6; k++) {
      const x = sd * (w / 2 - 3.5), z = -d / 2 + 8 + k * (d - 16) / 5;
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.6, 1.2, 16), metal); base.position.set(x, 0.6, z); g.add(base);
      for (let r = 0; r < 6; r++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.9 - r * 0.07, 0.18, 8, 20).rotateX(Math.PI / 2), metal); t.position.set(x, 1.6 + r * 0.7, z); g.add(t); }
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.9, 18, 12), glowM); orb.position.set(x, 6.4, z); g.add(orb); room.coils.push(orb);
      room.boxes.push({ x0: room.x + x - 1.7, x1: room.x + x + 1.7, z0: room.z + z - 1.7, z1: room.z + z + 1.7 });
    }
  }
  if (T.deco === 'kitchen') {
    // la cuisine de Merguez : marmite géante qui mijote, long comptoir de boucher, saucisses et jambons qui sèchent
    const potM = M('#26221f', { metalness: 0.5, roughness: 0.45 }), copper = M('#c47a3a', { metalness: 0.7, roughness: 0.3 });
    const pz = -25.5;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3, 3.8, 32), potM); pot.position.set(0, 3.3, pz); pot.castShadow = true; g.add(pot);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.22, 10, 36).rotateX(Math.PI / 2), copper); rim.position.set(0, 5.2, pz); g.add(rim);
    for (const s of [-1, 1]) { const h = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.14, 8, 16), copper); h.position.set(s * 3.8, 4.4, pz); h.rotation.y = Math.PI / 2; g.add(h); }
    const stew = new THREE.Mesh(new THREE.CircleGeometry(3.4, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c8742c', emissive: '#8a3a10', emissiveIntensity: 0.45, roughness: 0.35 })); stew.position.set(0, 5.05, pz); g.add(stew);
    const beanM = M('#f2e6cc', { roughness: 0.4 }), bubbles = [];
    for (let i = 0; i < 26; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.16 + R() * 0.1, 8, 6), i % 5 ? beanM : M('#9a3b24')); const a = R() * TAU, r = R() * 3; b.position.set(Math.cos(a) * r, 5.1, pz + Math.sin(a) * r); b.scale.y = 0.7; g.add(b); bubbles.push(b); }
    for (const [x, z] of [[-2.2, 0], [2.2, 0], [0, -2.2], [0, 2.2]]) box(g, 0.8, 1.4, 0.8, M('#3a2a1a'), x, 0.7, pz + z);
    const fireM = new THREE.MeshStandardMaterial({ color: '#ffb040', emissive: '#ff5a10', emissiveIntensity: 2.4 });
    for (let i = 0; i < 6; i++) { const fl = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.6, 8), fireM); const a = i / 6 * TAU; fl.position.set(Math.cos(a) * 1.4, 1.1, pz + Math.sin(a) * 1.4); g.add(fl); room.fires = room.fires || []; room.fires.push(fl); }
    // vapeur qui s'élève de la marmite
    const stT = canvasTex(64, 64, (c, W) => { const gr = c.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.8)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, W); });
    const steam = []; for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: stT, transparent: true, depthWrite: false, opacity: 0 })); s.userData.noToon = true; g.add(s); steam.push(s); }
    (room.fx = room.fx || []).push(t => {
      steam.forEach((s, i) => { const k = (t * 0.22 + i / steam.length) % 1; s.position.set(Math.sin(t * 0.7 + i) * 1.4 * k, 5.4 + k * 8, pz + Math.cos(t * 0.5 + i) * 1.2 * k); s.scale.setScalar(2 + k * 4); s.material.opacity = Math.sin(k * Math.PI) * 0.6; });
      bubbles.forEach((b, i) => { b.position.y = 5.1 + Math.max(0, Math.sin(t * 3 + i * 1.7)) * 0.18; });
    });
    room.boxes.push({ x0: room.x - 4, x1: room.x + 4, z0: room.z + pz - 4, z1: room.z + pz + 4 });
    // grand comptoir de boucher derrière le Champion
    box(g, 26, 1.7, 2.6, M('#8a5a34'), 0, 0.85, -20.4); box(g, 26.6, 0.3, 3, M('#efe6d6', { roughness: 0.3 }), 0, 1.85, -20.4);
    for (let i = 0; i < 5; i++) { const block = box(g, 1.6, 0.5, 1.2, M('#c49a6c'), -10 + i * 5, 2.25, -20.4); block.castShadow = true; }
    room.boxes.push({ x0: room.x - 13.3, x1: room.x + 13.3, z0: room.z - 21.9, z1: room.z - 18.9 });
    // saucisses et jambons suspendus le long des murs
    const sausM = M('#9a3b24', { roughness: 0.5 }), hamM = M('#c46a4a', { roughness: 0.6 }), railM = M('#5a5f69', { metalness: 0.6 });
    for (const sd of [-1, 1]) { const x = sd * (w / 2 - 1.4); box(g, 0.2, 0.2, d - 16, railM, x, 8.2, -4); for (let z = -d / 2 + 9; z < d / 2 - 14; z += 1.1) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.22, 1, 4, 8), (Math.round(z) % 4 === 0) ? hamM : sausM); s.position.set(x, 7.3, z); g.add(s); } }
    // ustensiles géants au mur du fond
    for (const [x, rot] of [[-14, 0.3], [14, -0.3]]) { const sp = new THREE.Group(); sp.position.set(x, 8, -d / 2 + 0.7); sp.rotation.z = rot; g.add(sp); box(sp, 0.35, 5, 0.25, M('#a8744a'), 0, 0, 0); const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.9, 16, 10, 0, TAU, 0, Math.PI / 2), M('#a8744a')); bowl.rotation.x = Math.PI; bowl.position.y = -2.8; sp.add(bowl); }
  }
  if (T.deco === 'rocks') {
  // grandes falaises de roche le long des murs
  for (let i = 0; i < 26; i++) {
    const side = i % 2 ? 1 : -1, z = -d / 2 + 4 + (i >> 1) * (d - 8) / 12, q = pickNature('rock', R); if (!q) break;
    for (const p of q.parts) { const m = new THREE.Mesh(p.geo, p.mat); m.scale.setScalar(q.k * (2.4 + R() * 1.6)); m.position.set(side * (w / 2 - 3 - R() * 2), -0.5, z); m.rotation.y = R() * TAU; m.castShadow = m.receiveShadow = true; g.add(m); }
  }
  }
  // piliers, braseros enflammés et cristaux
  const fireM = new THREE.MeshStandardMaterial({ color: T.fire[0], emissive: T.fire[1], emissiveIntensity: 2.5 }), stone = M(T.stone);
  for (const s of [-1, 1]) for (const z of T.pillarZ || [-30, -21, 18, 27]) {
    const x = s * (w / 2 - 9);
    box(g, 2.2, 9, 2.2, stone, x, 4.5, z); box(g, 3, 0.8, 3, M('#4a4036'), x, 9.2, z);
    const fl = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 10), fireM); fl.position.set(x, 10.6, z); g.add(fl); room.fires = room.fires || []; room.fires.push(fl);
    room.boxes.push({ x0: room.x + x - 1.3, x1: room.x + x + 1.3, z0: room.z + z - 1.3, z1: room.z + z + 1.3 });
  }
  const crystalM = new THREE.MeshStandardMaterial({ color: T.crystal[0], emissive: T.crystal[1], emissiveIntensity: 0.9, roughness: 0.2 });
  if (T.deco !== 'dojo') for (let i = 0; i < 14; i++) { const sz = 0.8 + R() * 1.2, c = new THREE.Mesh(new THREE.OctahedronGeometry(sz, 0), crystalM); c.scale.y = 2.2; c.position.set((R() < 0.5 ? -1 : 1) * (w / 2 - 2 - R() * 3), 1.5, -d / 2 + 4 + R() * (d - 10)); c.rotation.set(R() * 0.4, R() * 3, R() * 0.4); g.add(c); room.colliders.push({ x: room.x + c.position.x, z: room.z + c.position.z, r: sz * 0.85 }); }   // cristaux : solides
  // terrain de combat
  const field = canvasTex(512, 1024, (c, W, H) => { c.fillStyle = T.field; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 12; c.strokeRect(16, 16, W - 32, H - 32); c.beginPath(); c.moveTo(16, H / 2); c.lineTo(W - 16, H / 2); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 90, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(W / 2, H / 2, 26, 0, TAU); c.fill(); });
  const f = new THREE.Mesh(new THREE.PlaneGeometry(22, T.fieldD || 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: field, roughness: 0.9 })); f.position.set(0, 0.05, T.fieldZ ?? -4); f.receiveShadow = true; g.add(f);
  // estrade, bannière et grande Poké Ball du champion
  box(g, 16, 1.4, 6, stone, 0, 0.7, -d / 2 + 4.5);
  const bn = signTexture(T.banner, T.bg[0], T.fg, 1024, 512);
  const b = new THREE.Mesh(new THREE.PlaneGeometry(20, 10), new THREE.MeshBasicMaterial({ map: bn })); b.position.set(0, 8.5, -d / 2 + 0.6);
  // emblème du Badge Roche, lumineux, qui tourne au-dessus de l'estrade
  const em = new THREE.Mesh(new THREE.OctahedronGeometry(1.6, 0), new THREE.MeshStandardMaterial({ color: T.emblem[0], metalness: 0.6, roughness: 0.25, emissive: T.emblem[1], emissiveIntensity: 0.5 })); em.scale.y = 1.4; em.position.set(0, 4.6, -d / 2 + 4.5); g.add(em); room.spin = em;
  // fanions colorés tendus au-dessus du terrain
  const flagC = ['#e3350d', '#ffd84a', '#2a75bb', '#3ecf8e', '#ff8fc8'];
  for (let k = 0; k < (T.noFlags ? 0 : 4); k++) { const z = -24 + k * 13; for (let i = 0; i < 14; i++) { const x = -19 + i * 2.9, sag = Math.sin(i / 13 * Math.PI) * 1.6; const f = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.3, 3), M(flagC[(i + k) % 5])); f.rotation.x = Math.PI; f.position.set(x, 12.2 - sag, z); g.add(f); } } b.userData.noToon = true; g.add(b);
  // gradins pour les spectateurs
  for (const s of [-1, 1]) for (let r = 0; r < 3; r++) box(g, 3, 1 + r * 0.9, 26, M(r % 2 ? T.stand[0] : T.stand[1]), s * (14.5 + r * 2.6), 0.5 + r * 0.45, T.standZ ?? -2);
  { const sz = T.standZ ?? -2; room.boxes.push({ x0: room.x - 22, x1: room.x - 13, z0: room.z + sz - 13, z1: room.z + sz + 13 }, { x0: room.x + 13, x1: room.x + 22, z0: room.z + sz - 13, z1: room.z + sz + 13 }); }
  room.stands = [[-14.5, 1.0], [14.5, 1.0], [-17.1, 1.9], [17.1, 1.9]];
  room.crowdN = 6;
  room.fx = room.fx || [];
  const fieldZ = T.fieldZ ?? -4;
  if (T.deco === 'rocks') {
    // marches de pierre brute (variations de hauteur), cristaux discrets au bord du terrain, poussière en suspension
    const st = M('#7d7266'), st2 = M('#8a8072');
    for (const sx of [-1, 1]) for (let k = 0; k < 3; k++) box(g, 6 - k * 1.5, 0.6 + k * 0.6, 6 - k * 1.5, k % 2 ? st2 : st, sx * 8.5, 0.3 + k * 0.3, -d / 2 + 9 + k * 0.2);
    room.boxes.push({ x0: room.x - 11.5, x1: room.x - 5.5, z0: room.z - d / 2 + 6, z1: room.z - d / 2 + 12 }, { x0: room.x + 5.5, x1: room.x + 11.5, z0: room.z - d / 2 + 6, z1: room.z - d / 2 + 12 });
    const cm = new THREE.MeshStandardMaterial({ color: '#d9c9a8', emissive: '#ffcf5a', emissiveIntensity: 0.35, roughness: 0.3 });
    for (let i = 0; i < 16; i++) { const sx = i % 2 ? 1 : -1, z = fieldZ - 20 + (i >> 1) * 5.6; const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.35 + R() * 0.25, 0), cm); c.scale.y = 1.8; c.position.set(sx * 11.6, 0.4, z); g.add(c); room.colliders.push({ x: room.x + sx * 11.6, z: room.z + z, r: 0.45 }); }
    const n = 260, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * w * 0.8; pos[i * 3 + 1] = R() * 10 + 0.5; pos[i * 3 + 2] = (R() - 0.5) * d * 0.8; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#e8d9b8', size: 0.12, transparent: true, opacity: 0.55, depthWrite: false })); dust.userData.noToon = true; g.add(dust);
    room.fx.push(t => { dust.rotation.y = t * 0.015; dust.position.y = Math.sin(t * 0.3) * 0.4; });
  }
  if (T.deco === 'pools') {
    // ondulations lumineuses (caustiques) sur le terrain + passerelles de bois humide au-dessus des bassins
    const cau = canvasTex(256, 256, (c, W, H) => { c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 3; for (let i = 0; i < 70; i++) { c.beginPath(); const x = Math.random() * W, y = Math.random() * H, r = 10 + Math.random() * 26; c.ellipse(x, y, r, r * (0.5 + Math.random() * 0.5), Math.random() * 3, 0, Math.PI * (1 + Math.random())); c.stroke(); } }, false);
    cau.wrapS = cau.wrapT = THREE.RepeatWrapping; cau.repeat.set(3, 6);
    const ov = new THREE.Mesh(new THREE.PlaneGeometry(22, 44).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: cau, color: '#9fe8ff', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }));
    ov.position.set(0, 0.07, fieldZ); ov.userData.noToon = true; g.add(ov);
    room.fx.push(t => { cau.offset.set(Math.sin(t * 0.4) * 0.15, t * 0.05); ov.material.opacity = 0.28 + Math.sin(t * 1.3) * 0.07; });
    const wet = M('#7a5a3e', { roughness: 0.35 }), wet2 = M('#6a4c34', { roughness: 0.35 });
    for (const sd of [-1, 1]) for (let k = 0; k < 4; k++) { const z = -d / 2 + 14 + k * 15; for (let p = 0; p < 7; p++) box(g, 1.1, 0.18, 3.2, p % 2 ? wet : wet2, sd * (w / 2 - 7.2 + p * 1.15), 0.32, z); }
  }
  if (T.deco === 'coils') {
    // dalles métalliques avec marquage jaune/noir, arcs électriques entre les bobines, éclairage froid
    const plate = canvasTex(512, 1024, (c, W, H) => { c.fillStyle = '#4a4f59'; c.fillRect(0, 0, W, H); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 4; for (let x = 0; x <= W; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y <= H; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.12)'; for (let x = 8; x < W; x += 64) for (let y = 8; y < H; y += 64) { c.fillRect(x, y, 6, 6); c.fillRect(x + 44, y + 44, 6, 6); }
      const bw = 36; for (const [x0, y0, ww, hh] of [[0, 0, W, bw], [0, H - bw, W, bw], [0, 0, bw, H], [W - bw, 0, bw, H]]) { c.save(); c.beginPath(); c.rect(x0, y0, ww, hh); c.clip(); c.fillStyle = '#ffd000'; c.fillRect(x0, y0, ww, hh); c.fillStyle = '#111'; for (let k = -H; k < W + H; k += 48) { c.beginPath(); c.moveTo(k, 0); c.lineTo(k + 24, 0); c.lineTo(k + 24 - H, H); c.lineTo(k - H, H); c.fill(); } c.restore(); }
      c.strokeStyle = '#ffd000'; c.lineWidth = 10; c.beginPath(); c.moveTo(bw, H / 2); c.lineTo(W - bw, H / 2); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 90, 0, TAU); c.stroke(); });
    const f2 = new THREE.Mesh(new THREE.PlaneGeometry(22, 44).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: plate, metalness: 0.55, roughness: 0.4 })); f2.position.set(0, 0.06, fieldZ); f2.receiveShadow = true; g.add(f2);
    room.lampColor = '#cfe6ff';
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
      const a = room.coils[(side < 0 ? 0 : 6) + k], b = room.coils[(side < 0 ? 0 : 6) + k + 1]; if (!a || !b) continue;
      const geo = new THREE.BufferGeometry().setFromPoints(new Array(10).fill(0).map(() => new THREE.Vector3())), line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#fff7a0' })); line.userData.noToon = true; line.frustumCulled = false; g.add(line);
      room.fx.push(t => { const on = Math.sin(t * 5 + k * 1.7 + side) > 0.7; line.visible = on; if (!on) return; const p = geo.attributes.position; for (let i = 0; i < 10; i++) { const v = new THREE.Vector3().lerpVectors(a.position, b.position, i / 9); if (i && i < 9) v.add(new THREE.Vector3((Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 1.2, (Math.random() - 0.5) * 0.8)); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true; });
    }
  }
  if (T.deco === 'ice') {
    // le palais de glace de Drake : aurore boréale sous la voûte, lustres de cristal, terrain de glace polie,
    // cristaux qui flottent, deux grands dragons de glace qui gardent l'estrade. (Le lac gelé et la porte du Dragon : enigmes.js)
    room.lampColor = '#cfe8ff'; room.lampI = 170;
    const iceM = new THREE.MeshStandardMaterial({ color: '#d4f1ff', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.86, emissive: '#3a9fd8', emissiveIntensity: 0.4 });
    const deepM = new THREE.MeshStandardMaterial({ color: '#8fc8e8', roughness: 0.12, metalness: 0.3, emissive: '#1d6a9a', emissiveIntensity: 0.35 });
    const halo = (col, s, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); sp.userData.noToon = true; return sp; };
    // le terrain : glace polie, lignes bleues, un grand flocon au centre
    const fz = T.fieldZ ?? -4, fd = T.fieldD || 44;
    const rinkT = canvasTex(512, 768, (c, W, H) => {
      const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, '#a9daf2'); gr.addColorStop(0.5, '#7fc0e4'); gr.addColorStop(1, '#9fd2ee'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.4; for (let i = 0; i < 55; i++) { let x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 5; q++) { x += (R() - 0.5) * 70; y += (R() - 0.5) * 70; c.lineTo(x, y); } c.stroke(); }
      c.fillStyle = 'rgba(255,255,255,.25)'; for (let i = 0; i < 18; i++) { c.save(); c.translate(R() * W, R() * H); c.rotate(-0.6); c.fillRect(-40, -3, 80, 6); c.restore(); }
      c.shadowColor = '#6ad0ff'; c.shadowBlur = 18; c.strokeStyle = '#ffffff'; c.lineWidth = 10; c.strokeRect(18, 18, W - 36, H - 36);
      c.beginPath(); c.moveTo(18, H / 2); c.lineTo(W - 18, H / 2); c.stroke(); c.beginPath(); c.arc(W / 2, H / 2, 92, 0, TAU); c.stroke();
      c.strokeStyle = '#4ab8ff'; c.lineWidth = 7; c.lineCap = 'round';
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, ca = Math.cos(a), sa = Math.sin(a); c.beginPath(); c.moveTo(W / 2, H / 2); c.lineTo(W / 2 + ca * 70, H / 2 + sa * 70); c.stroke();
        for (const t of [0.45, 0.7]) { const px = W / 2 + ca * 70 * t, py = H / 2 + sa * 70 * t; for (const s of [-1, 1]) { const b = a + s * 0.75; c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(b) * 20, py + Math.sin(b) * 20); c.stroke(); } } }
      c.shadowBlur = 0;
    });
    const rinkF = new THREE.Mesh(new THREE.PlaneGeometry(22, fd).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: rinkT, roughness: 0.1, metalness: 0.25 })); rinkF.position.set(0, 0.07, fz); rinkF.receiveShadow = true; g.add(rinkF);
    // colonnes de glace aux quatre coins du terrain
    for (const sx of [-1, 1]) for (const z of [fz - fd / 2 + 1, fz + fd / 2 - 1]) {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.95, 12.5, 6), iceM); c.position.set(sx * 12, 6.25, z); g.add(c);
      const cap = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), deepM); cap.scale.y = 1.6; cap.position.set(sx * 12, 1.1, z); g.add(cap);
      room.colliders.push({ x: room.x + sx * 12, z: room.z + z, r: 1.0 });
    }
    // l'aurore boréale : trois voiles de lumière qui ondulent sous la voûte
    const auroraT = canvasTex(512, 128, (c, W, H) => {
      for (let x = 0; x < W; x++) {
        const u = x / W, hue = 150 + 120 * (0.5 + 0.5 * Math.sin(u * TAU * 2.3)), k = 0.45 + 0.55 * Math.abs(Math.sin(u * 37) * Math.sin(u * 11 + 1));
        const gr = c.createLinearGradient(0, H, 0, 0); gr.addColorStop(0, `hsla(${hue},100%,70%,${0.95 * k})`); gr.addColorStop(0.35, `hsla(${hue + 20},100%,65%,${0.45 * k})`); gr.addColorStop(1, `hsla(${hue + 40},100%,60%,0)`);
        c.fillStyle = gr; c.fillRect(x, 0, 1, H);
      }
    }, false);
    auroraT.wrapS = THREE.RepeatWrapping;
    const curtains = [];
    for (const [ox, oy, ph] of [[-8, 9.6, 0], [0.5, 10.4, 2.1], [8.5, 9.9, 4.2]]) {
      const geo = new THREE.PlaneGeometry(d - 8, 3.8, 90, 1).rotateY(Math.PI / 2), base = Float32Array.from(geo.attributes.position.array);
      const mat = new THREE.MeshBasicMaterial({ map: auroraT.clone(), transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      mat.map.needsUpdate = true; mat.map.wrapS = THREE.RepeatWrapping; mat.map.repeat.set(1.6, 1);
      const m = new THREE.Mesh(geo, mat); m.position.set(ox, oy, 0); m.userData.noToon = true; m.frustumCulled = false; g.add(m); curtains.push({ geo, base, mat, ph });
    }
    // lustres de cristal au-dessus du terrain
    const chand = [];
    for (const z of [fz - 10, fz + 4]) {
      const ch = new THREE.Group(); ch.position.set(0, 11.6, z); g.add(ch);
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.9, 0), new THREE.MeshStandardMaterial({ color: '#e8fbff', emissive: '#6ad0ff', emissiveIntensity: 1.6, roughness: 0.1 })); core.scale.y = 1.5; ch.add(core);
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r = i % 2 ? 1.6 : 2.4, ic = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.4 + (i % 3) * 0.6, 5), iceM); ic.rotation.x = Math.PI; ic.position.set(Math.cos(a) * r, -0.7 - (i % 3) * 0.3, Math.sin(a) * r); ch.add(ic); }
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.08, 6, 40).rotateX(Math.PI / 2), deepM); ch.add(ring);
      const hl = halo('#8fe0ff', 7, 0.55); ch.add(hl);
      chand.push({ ch, hl });
    }
    // cristaux qui flottent au-dessus du bord du terrain
    const floaters = [], flM = [new THREE.MeshStandardMaterial({ color: '#e8fbff', emissive: '#4ab8ff', emissiveIntensity: 1.3, roughness: 0.1 }), new THREE.MeshStandardMaterial({ color: '#efe6ff', emissive: '#9f8cff', emissiveIntensity: 1.3, roughness: 0.1 })];
    for (let i = 0; i < 10; i++) {
      const sx = i % 2 ? 1 : -1, z = fz - fd / 2 + 3 + (i >> 1) * (fd - 6) / 4, cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), flM[(i >> 1) % 2]); cr.scale.y = 1.9;
      const gp = new THREE.Group(); gp.position.set(sx * 11.8, 5.5, z); gp.add(cr, halo((i >> 1) % 2 ? '#b9a8ff' : '#8fe0ff', 3.2, 0.5)); g.add(gp); floaters.push({ gp, cr, k: i * 1.3 });
    }
    // deux grands dragons de glace dressés de chaque côté de l'estrade, la gueule pleine de givre
    const drM = new THREE.MeshStandardMaterial({ color: '#cdeeff', roughness: 0.05, metalness: 0.25, transparent: true, opacity: 0.9, emissive: '#2f8fd0', emissiveIntensity: 0.45 });
    const eyeM = new THREE.MeshStandardMaterial({ color: '#e8fbff', emissive: '#6ad0ff', emissiveIntensity: 3 });
    const wingShape = new THREE.Shape(); wingShape.moveTo(0, 0); wingShape.lineTo(1.2, 3.4); wingShape.lineTo(3.4, 4.6); wingShape.quadraticCurveTo(3.6, 3.2, 4.6, 2.6); wingShape.quadraticCurveTo(3.6, 2.0, 4.1, 0.8); wingShape.quadraticCurveTo(3.0, 0.7, 3.0, -0.4); wingShape.quadraticCurveTo(1.8, 0.2, 0, 0);
    const breaths = [];
    for (const sx of [-1, 1]) {
      const s = new THREE.Group(); s.position.set(sx * 10.6, 0, -d / 2 + 6.2); s.rotation.y = -sx * 0.55; g.add(s);
      box(s, 3.6, 1.0, 3.6, M('#5f7f96'), 0, 0.5, 0); box(s, 3.9, 0.25, 3.9, M('#e9f6ff', { roughness: 0.9 }), 0, 1.1, 0);
      // le corps : une spirale de glace qui monte jusqu'au cou
      for (let i = 0; i < 16; i++) { const t = i / 15, a = t * TAU * 1.1, r = 1.1 * (1 - t * 0.7), sp = new THREE.Mesh(new THREE.SphereGeometry(0.95 - t * 0.45, 12, 9), drM); sp.position.set(Math.cos(a) * r, 1.7 + t * 4.6, Math.sin(a) * r * 0.8); s.add(sp);
        if (i % 2 === 0) { const sp2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.7, 4), deepM); sp2.position.set(Math.cos(a) * r * 0.6, 1.7 + t * 4.6 + 0.8 - t * 0.3, Math.sin(a) * r * 0.5 - 0.4); sp2.rotation.x = -0.6; s.add(sp2); } }
      // la tête : museau, mâchoire, cornes, yeux
      const hd = new THREE.Group(); hd.position.set(0, 7.0, 0.6); hd.rotation.x = 0.25; s.add(hd);
      const skull = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.95, 1.5), drM); hd.add(skull);
      const snout = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.9, 6).rotateX(Math.PI / 2), drM); snout.position.set(0, -0.05, 1.5); snout.scale.y = 0.7; hd.add(snout);
      const jaw = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.6, 6).rotateX(Math.PI / 2), drM); jaw.position.set(0, -0.55, 1.2); jaw.rotation.x = 0.35; jaw.scale.y = 0.5; hd.add(jaw);
      for (const e of [-1, 1]) {
        const eye = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 6), eyeM); eye.position.set(e * 0.5, 0.2, 0.6); hd.add(eye);
        const horn = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.9, 5), deepM); horn.position.set(e * 0.45, 0.75, -0.6); horn.rotation.set(-1.0, 0, -e * 0.25); hd.add(horn);
        const fin = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.9, 4), drM); fin.position.set(e * 0.68, 0.05, -0.3); fin.rotation.set(-1.3, 0, -e * 0.9); hd.add(fin);
        const wg = new THREE.Mesh(new THREE.ShapeGeometry(wingShape), new THREE.MeshStandardMaterial({ color: '#bfe6ff', roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0.7, emissive: '#2a7fc0', emissiveIntensity: 0.5, side: THREE.DoubleSide, depthWrite: false }));
        wg.userData.noToon = true; wg.position.set(e * 0.6, 5.2, -0.6); wg.rotation.set(0.2, e > 0 ? -0.5 : Math.PI + 0.5, e * 0.25); s.add(wg);
      }
      const br = halo('#bff4ff', 2.6, 0.7); br.position.set(0, -0.3, 2.6); hd.add(br); breaths.push(br);
      const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.55, 1), eyeM); orb.position.set(0, 1.55, 1.6); s.add(orb); const oh = halo('#8fe0ff', 2.8, 0.6); oh.position.copy(orb.position); s.add(oh);
      room.boxes.push({ x0: room.x + sx * 10.6 - 1.9, x1: room.x + sx * 10.6 + 1.9, z0: room.z - d / 2 + 4.3, z1: room.z - d / 2 + 8.1 });
    }
    // givre au bas des murs, stalactites, neige qui tombe doucement
    const frost = new THREE.MeshStandardMaterial({ color: '#f4fbff', roughness: 0.9 });
    for (const sx of [-1, 1]) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, d - 4), frost); m.position.set(sx * (w / 2 - 0.7), 0.35, 0); g.add(m); }
    for (let i = 0; i < 70; i++) { const ic = new THREE.Mesh(new THREE.ConeGeometry(0.25 + R() * 0.3, 1 + R() * 2.4, 5), iceM); ic.rotation.x = Math.PI; ic.position.set((R() - 0.5) * (w - 4), 13 - R() * 0.5, (R() - 0.5) * (d - 6)); g.add(ic); }
    const n = 700, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * w; pos[i * 3 + 1] = R() * 13; pos[i * 3 + 2] = (R() - 0.5) * d; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const flakes = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffffff', size: 0.16, transparent: true, opacity: 0.85, depthWrite: false })); flakes.userData.noToon = true; flakes.frustumCulled = false; g.add(flakes);
    room.fx.push(t => {
      const a = pg.attributes.position; for (let i = 0; i < n; i++) { let y = a.getY(i) - 0.03; if (y < 0) y = 13; a.setY(i, y); a.setX(i, a.getX(i) + Math.sin(t + i) * 0.006); } a.needsUpdate = true;
      for (const C of curtains) { const p = C.geo.attributes.position, b = C.base; for (let i = 0; i < p.count; i++) { const z = b[i * 3 + 2], y = b[i * 3 + 1]; p.setX(i, b[i * 3] + Math.sin(z * 0.11 + t * 0.45 + C.ph) * 2.2 + Math.sin(z * 0.31 - t * 0.8 + C.ph) * 0.5 * (y + 2)); } p.needsUpdate = true; C.mat.map.offset.x = t * 0.012 + C.ph; C.mat.opacity = 0.38 + 0.16 * Math.sin(t * 0.6 + C.ph); }
      for (const q of chand) { q.ch.rotation.y = t * 0.12; q.hl.material.opacity = 0.45 + 0.12 * Math.sin(t * 1.7); }
      for (const q of floaters) { q.gp.position.y = 5.5 + Math.sin(t * 0.9 + q.k) * 0.45; q.cr.rotation.y = t * 0.8 + q.k; }
      breaths.forEach((b, i) => { const k = 0.5 + 0.5 * Math.sin(t * 2.1 + i * 2); b.material.opacity = 0.35 + 0.45 * k; b.scale.setScalar(2 + k * 1.4); });
    });
  }
  if (T.deco === 'temple') {
    // le Temple des Mirages de Mcrk9 : sol de sable, colonnes de grès, rayons de soleil qui tombent des ouvertures,
    // un grand soleil d'or derrière l'estrade, des flammes spectrales violettes et des feux follets. (Les miroirs : enigmes.js)
    room.lampColor = '#ffe8cc'; room.lampI = 140;
    const sandM = M('#e6c88a', { roughness: 1 }), sstone = M('#d2ad74', { roughness: 0.92 }), sstone2 = M('#bf965c', { roughness: 0.92 }), goldM = M('#e0a830', { metalness: 0.75, roughness: 0.28 });
    const ghostM = new THREE.MeshStandardMaterial({ color: '#d8b8ff', emissive: '#8a4aff', emissiveIntensity: 2.4, transparent: true, opacity: 0.85 });
    const halo = (col, s, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); sp.userData.noToon = true; return sp; };
    // le terrain : du sable ratissé, un soleil gravé au centre
    const fz = T.fieldZ ?? -4, fd = T.fieldD || 44;
    const sandT = canvasTex(512, 768, (c, W, H) => {
      c.fillStyle = '#e3c487'; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(150,110,60,.28)'; c.lineWidth = 3; for (let y = 10; y < H; y += 14) { c.beginPath(); for (let x = 0; x <= W; x += 16) c.lineTo(x, y + Math.sin(x * 0.03 + y * 0.01) * 4); c.stroke(); }
      c.fillStyle = 'rgba(255,240,200,.35)'; for (let i = 0; i < 900; i++) c.fillRect(R() * W, R() * H, 2, 2);
      c.strokeStyle = '#8a5a2a'; c.lineWidth = 9; c.strokeRect(18, 18, W - 36, H - 36); c.beginPath(); c.moveTo(18, H / 2); c.lineTo(W - 18, H / 2); c.stroke();
      c.strokeStyle = '#b07a30'; c.lineWidth = 7; c.beginPath(); c.arc(W / 2, H / 2, 70, 0, TAU); c.stroke();
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU; c.beginPath(); c.moveTo(W / 2 + Math.cos(a) * 82, H / 2 + Math.sin(a) * 82); c.lineTo(W / 2 + Math.cos(a) * (k % 2 ? 104 : 124), H / 2 + Math.sin(a) * (k % 2 ? 104 : 124)); c.stroke(); }
      c.fillStyle = '#7a4aa8'; c.beginPath(); c.arc(W / 2, H / 2, 26, 0, TAU); c.fill();
    });
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(22, fd).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: sandT, roughness: 1 })); sf.position.set(0, 0.07, fz); sf.receiveShadow = true; g.add(sf);
    // du sable amoncelé au pied des murs
    for (const sx of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -d / 2 + 5 + i * (d - 10) / 8, s = new THREE.Mesh(new THREE.SphereGeometry(2.4 + R() * 1.2, 12, 8, 0, TAU, 0, Math.PI / 2), sandM); s.scale.set(1, 0.32, 1.6); s.position.set(sx * (w / 2 - 0.6), 0, z); g.add(s); }
    // colonnes de grès le long des murs (fûts cannelés, chapiteaux en lotus, frise de hiéroglyphes)
    const glyphT = canvasTex(256, 64, (c, W, H) => { c.fillStyle = '#c99e62'; c.fillRect(0, 0, W, H); c.strokeStyle = '#6a4220'; c.lineWidth = 3; for (let i = 0; i < 8; i++) { const x = 16 + i * 30; c.beginPath(); if (i % 4 === 0) { c.arc(x, 32, 9, 0, TAU); } else if (i % 4 === 1) { c.moveTo(x - 8, 46); c.lineTo(x, 16); c.lineTo(x + 8, 46); } else if (i % 4 === 2) { c.ellipse(x, 32, 10, 6, 0, 0, TAU); c.moveTo(x - 2, 32); c.arc(x, 32, 2, 0, TAU); } else { c.moveTo(x, 14); c.lineTo(x, 50); c.moveTo(x - 8, 24); c.lineTo(x + 8, 24); } c.stroke(); } });
    for (const sx of [-1, 1]) for (const z of [-30, -20, -10, 0, 10]) {
      const x = sx * (w / 2 - 3.2), col = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.4, 12, 14), sstone); col.position.set(x, 6, z); col.castShadow = true; g.add(col);
      const band = new THREE.Mesh(new THREE.CylinderGeometry(1.42, 1.42, 1.4, 14, 1, true), new THREE.MeshStandardMaterial({ map: glyphT, roughness: 0.9 })); band.position.set(x, 3.2, z); g.add(band);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.25, 1.6, 14), sstone2); cap.position.set(x, 12.6, z); g.add(cap); box(g, 3.4, 0.6, 3.4, sstone2, x, 0.3, z);
      room.colliders.push({ x: room.x + x, z: room.z + z, r: 1.6 });
    }
    // les rayons de soleil qui tombent en biais des ouvertures du plafond (et la poussière qui y danse)
    const rayT = canvasTex(64, 256, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,236,190,.0)'); gr.addColorStop(0.15, 'rgba(255,236,190,.75)'); gr.addColorStop(1, 'rgba(255,220,150,.05)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); const g2 = c.createLinearGradient(0, 0, W, 0); g2.addColorStop(0, 'rgba(0,0,0,1)'); g2.addColorStop(0.5, 'rgba(0,0,0,0)'); g2.addColorStop(1, 'rgba(0,0,0,1)'); c.globalCompositeOperation = 'destination-out'; c.fillStyle = g2; c.fillRect(0, 0, W, H); }, false);
    const rays = [];
    for (const [x, z] of [[-8, -24], [7, -14], [-6, -2], [9, 8], [-10, 14]]) {
      const ray = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 3.2, 15, 16, 1, true), new THREE.MeshBasicMaterial({ map: rayT, transparent: true, opacity: 0.4, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      ray.position.set(x - 2, 7, z); ray.rotation.z = 0.28; ray.userData.noToon = true; g.add(ray);
      const spot = new THREE.Mesh(new THREE.CircleGeometry(3.2, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff0c8', transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false })); spot.position.set(x - 4.1, 0.09, z); spot.scale.x = 1.3; spot.userData.noToon = true; g.add(spot);
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff6d8' })); hole.position.set(x + 0.1, 13.9, z); hole.userData.noToon = true; g.add(hole);
      rays.push({ ray, spot, k: x * 0.7 + z * 0.3 });
    }
    const n = 320, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * w * 0.8; pos[i * 3 + 1] = R() * 12 + 0.5; pos[i * 3 + 2] = (R() - 0.5) * d * 0.8; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const dust = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#ffe6b0', size: 0.13, transparent: true, opacity: 0.7, depthWrite: false })); dust.userData.noToon = true; dust.frustumCulled = false; g.add(dust);
    // derrière l'estrade : un grand soleil d'or, deux gardiens à tête de chacal et deux vasques de flammes spectrales
    const suns = [], eyes = [];
    for (const sx of [-1, 1]) { const sun = new THREE.Group(); sun.position.set(sx * 15.6, 9.2, -d / 2 + 0.9); sun.scale.setScalar(0.62); g.add(sun); suns.push(sun);
    const disk = new THREE.Mesh(new THREE.CircleGeometry(3.4, 40), goldM); sun.add(disk);
    for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, r = new THREE.Mesh(new THREE.ConeGeometry(0.45, k % 2 ? 1.8 : 2.8, 4), goldM); r.position.set(Math.cos(a) * (k % 2 ? 4.2 : 4.7), Math.sin(a) * (k % 2 ? 4.2 : 4.7), 0); r.rotation.z = a - Math.PI / 2; sun.add(r); }
    const eye = new THREE.Mesh(new THREE.CircleGeometry(1.2, 30), ghostM); eye.position.z = 0.05; sun.add(eye); const eh = halo('#a070ff', 9, 0.6); eh.position.z = 0.3; sun.add(eh); eyes.push({ eye, eh }); }
    const jackal = M('#2a1a3a', { roughness: 0.6 });
    for (const sx of [-1, 1]) {
      const st = new THREE.Group(); st.position.set(sx * 11.5, 0, -d / 2 + 5.5); g.add(st);
      box(st, 3, 1.4, 4, sstone2, 0, 0.7, 0); box(st, 1.8, 2.4, 3.2, jackal, 0, 2.6, 0.2); box(st, 1.3, 3, 1.3, jackal, 0, 4.9, -0.9); box(st, 1.1, 1.1, 1.7, jackal, 0, 6.8, -0.5); box(st, 0.55, 0.5, 1.1, jackal, 0, 6.6, 0.7);
      for (const e of [-1, 1]) { const ear = new THREE.Mesh(new THREE.ConeGeometry(0.24, 1.2, 4), jackal); ear.position.set(e * 0.35, 7.9, -0.8); st.add(ear); const ey = new THREE.Mesh(new THREE.SphereGeometry(0.09, 6, 5), goldM); ey.position.set(e * 0.33, 7.0, 0.36); st.add(ey); }
      room.boxes.push({ x0: room.x + sx * 11.5 - 1.6, x1: room.x + sx * 11.5 + 1.6, z0: room.z - d / 2 + 3.4, z1: room.z - d / 2 + 7.6 });
    }
    const flames = [];
    for (const sx of [-1, 1]) { const x = sx * 6.5, z = -d / 2 + 8.5; const bowl = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 0.6, 1.2, 14), goldM); bowl.position.set(x, 1.6, z); g.add(bowl); box(g, 0.6, 1.0, 0.6, sstone2, x, 0.5, z);
      const fl = new THREE.Mesh(new THREE.ConeGeometry(0.85, 2.4, 10), ghostM); fl.position.set(x, 3.3, z); g.add(fl); const fh = halo('#a070ff', 5, 0.7); fh.position.set(x, 3.3, z); g.add(fh); flames.push({ fl, fh, k: sx });
      room.colliders.push({ x: room.x + x, z: room.z + z, r: 1.2 }); }
    // feux follets qui tournent lentement au-dessus du terrain
    const wisps = []; for (let i = 0; i < 8; i++) { const h = halo(i % 3 ? '#b88aff' : '#7affd8', 1.6, 0.7); g.add(h); wisps.push({ h, a: i / 8 * TAU, r: 7 + (i % 3) * 2.5, y: 4 + (i % 4) }); }
    room.fx.push(t => {
      const a = pg.attributes.position; for (let i = 0; i < n; i++) { let y = a.getY(i) + Math.sin(t * 0.7 + i) * 0.004 - 0.004; if (y < 0.3) y = 12.5; a.setY(i, y); a.setX(i, a.getX(i) + 0.006); if (a.getX(i) > w * 0.4) a.setX(i, -w * 0.4); } a.needsUpdate = true;
      for (const q of rays) { const k = 0.32 + 0.1 * Math.sin(t * 0.6 + q.k); q.ray.material.opacity = k; q.spot.material.opacity = k * 0.6; }
      suns.forEach((sn, i) => { sn.rotation.z = t * 0.15 * (i ? -1 : 1); }); for (const q of eyes) { q.eh.material.opacity = 0.45 + 0.2 * Math.sin(t * 1.4); q.eye.scale.setScalar(1 + 0.06 * Math.sin(t * 2)); }
      for (const q of flames) { q.fl.scale.set(1 + Math.sin(t * 7 + q.k) * 0.1, 1 + Math.sin(t * 9.3 + q.k) * 0.2, 1); q.fl.rotation.y = t * 0.9; q.fh.material.opacity = 0.55 + Math.sin(t * 6 + q.k) * 0.15; }
      for (const q of wisps) { const an = q.a + t * 0.25; q.h.position.set(Math.cos(an) * q.r, q.y + Math.sin(t * 1.3 + q.a) * 0.7, fz + Math.sin(an) * q.r * 1.3); q.h.material.opacity = 0.45 + 0.3 * Math.sin(t * 3 + q.a); }
    });
  }
  if (T.deco === 'serre') {
    // la Serre d'Acier de Krostoss : poutres d'acier riveté sous une verrière, jardinières lumineuses le long des murs,
    // lianes d'acier qui grimpent aux murs, un grand arbre d'acier derrière l'estrade, des spores qui flottent. (Les engrenages : enigmes.js)
    room.lampColor = '#e4ffee'; room.lampI = 190;
    const steelM = M('#a4aebc', { metalness: 0.75, roughness: 0.28 }), darkM = M('#3c4652', { metalness: 0.6, roughness: 0.45 }), vineM = M('#7a8696', { metalness: 0.85, roughness: 0.25 });
    const leafM = new THREE.MeshStandardMaterial({ color: '#3ad08a', emissive: '#1aa85a', emissiveIntensity: 0.55, roughness: 0.45 });
    const glowG = new THREE.MeshStandardMaterial({ color: '#9affc8', emissive: '#3aff8a', emissiveIntensity: 1.6 }), glowV = new THREE.MeshStandardMaterial({ color: '#e0c8ff', emissive: '#b07aff', emissiveIntensity: 1.6 });
    const halo = (col, s, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); sp.userData.noToon = true; return sp; };
    // le terrain : mousse et dalles d'acier, une grande feuille gravée au centre
    const fz = T.fieldZ ?? -4, fd = T.fieldD || 44;
    const mossT = canvasTex(512, 768, (c, W, H) => {
      c.fillStyle = '#4f8a6a'; c.fillRect(0, 0, W, H);
      for (let i = 0; i < 1600; i++) { c.fillStyle = `rgba(${R() < 0.5 ? '120,200,140' : '40,90,60'},${0.2 + R() * 0.3})`; c.beginPath(); c.arc(R() * W, R() * H, 2 + R() * 5, 0, TAU); c.fill(); }
      c.strokeStyle = 'rgba(30,40,50,.35)'; c.lineWidth = 3; for (let x = 0; x <= W; x += 64) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H); c.stroke(); } for (let y = 0; y <= H; y += 64) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
      c.strokeStyle = '#c8d0dc'; c.lineWidth = 12; c.strokeRect(18, 18, W - 36, H - 36); c.beginPath(); c.moveTo(18, H / 2); c.lineTo(W - 18, H / 2); c.stroke();
      c.strokeStyle = '#7affb0'; c.lineWidth = 7; c.shadowColor = '#3aff8a'; c.shadowBlur = 14;
      c.beginPath(); c.ellipse(W / 2, H / 2, 60, 110, 0.5, 0, TAU); c.stroke(); c.beginPath(); c.moveTo(W / 2 - 55, H / 2 + 95); c.lineTo(W / 2 + 55, H / 2 - 95); c.stroke();
      for (let k = -3; k <= 3; k++) { const x = W / 2 + k * 15, y = H / 2 - k * 26; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 38, y + 10); c.stroke(); c.beginPath(); c.moveTo(x, y); c.lineTo(x - 18, y - 30); c.stroke(); }
      c.shadowBlur = 0;
    });
    const mf = new THREE.Mesh(new THREE.PlaneGeometry(22, fd).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: mossT, roughness: 0.85, metalness: 0.15 })); mf.position.set(0, 0.07, fz); mf.receiveShadow = true; g.add(mf);
    // la verrière : des poutres d'acier en travers, une verrière vert pâle au plafond
    for (let k = 0; k < 7; k++) { const z = -d / 2 + 4 + k * (d - 8) / 6; box(g, w, 0.7, 0.7, steelM, 0, 13.2, z); for (const sx of [-1, 1]) { const brace = box(g, 0.4, 4.6, 0.4, steelM, sx * (w / 2 - 1.8), 11.4, z); brace.rotation.z = sx * 0.6; } }
    box(g, 0.7, 0.7, d, steelM, 0, 13.5, 0);
    const roof = new THREE.Mesh(new THREE.PlaneGeometry(w - 2, d - 2).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c8ffe8', emissive: '#6affc0', emissiveIntensity: 0.35, transparent: true, opacity: 0.5 })); roof.position.set(0, 13.85, 0); roof.userData.noToon = true; g.add(roof);
    // des jardinières le long des murs : buissons lumineux, fleurs violettes
    for (const sx of [-1, 1]) {
      box(g, 3.2, 1.2, d - 14, darkM, sx * (w / 2 - 2), 0.6, 2); room.boxes.push({ x0: room.x + sx * (w / 2 - 2) - 1.6, x1: room.x + sx * (w / 2 - 2) + 1.6, z0: room.z + 2 - (d - 14) / 2, z1: room.z + 2 + (d - 14) / 2 });
      for (let i = 0; i < 12; i++) { const z = -d / 2 + 9 + i * (d - 16) / 11, b = new THREE.Mesh(new THREE.SphereGeometry(1 + R() * 0.6, 12, 9), leafM); b.position.set(sx * (w / 2 - 2), 1.6 + R() * 0.4, z); b.scale.y = 0.8; g.add(b);
        if (i % 2) { const fl = new THREE.Mesh(new THREE.SphereGeometry(0.35, 10, 8), i % 4 === 1 ? glowV : glowG); fl.position.set(sx * (w / 2 - 2.6), 2.5, z + 0.5); g.add(fl); } }
    }
    // des lianes d'acier qui grimpent aux murs, avec leurs feuilles
    for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
      const z0 = -d / 2 + 8 + i * (d - 16) / 5, pts = []; for (let k = 0; k <= 24; k++) { const t = k / 24; pts.push(new THREE.Vector3(sx * (w / 2 - 0.35), 1.2 + t * 11.5, z0 + Math.sin(t * 9 + i) * 1.3)); }
      const vine = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.14, 6), vineM); g.add(vine);
      for (let k = 2; k < 24; k += 3) { const q = pts[k], lf = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), leafM); lf.position.set(q.x - sx * 0.25, q.y, q.z + 0.3); lf.scale.set(0.3, 0.6, 1); g.add(lf); }
    }
    // des pots suspendus qui se balancent doucement
    const pots = [];
    for (const [x, z] of [[-14, -12], [14, -12], [-14, 8], [14, 8], [-9, 24], [9, 24]]) { const pg = new THREE.Group(); pg.position.set(x, 13, z); g.add(pg);
      box(pg, 0.06, 3.2, 0.06, steelM, 0, -1.6, 0); const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 0.55, 0.9, 12), darkM); pot.position.y = -3.6; pg.add(pot);
      for (let k = 0; k < 5; k++) { const l = new THREE.Mesh(new THREE.ConeGeometry(0.18, 1.6, 4), leafM); l.position.set(Math.cos(k * 1.3) * 0.5, -4.4, Math.sin(k * 1.3) * 0.5); l.rotation.x = Math.PI; pg.add(l); }
      const gl = halo('#9affc8', 2.2, 0.55); gl.position.y = -3.3; pg.add(gl); pots.push(pg); }
    // de part et d'autre de la bannière : deux arbres d'acier aux feuilles qui brillent, un engrenage qui tourne sur chaque tronc
    const crowns = [], gearsT = [], halos = [];
    for (const sx of [-1, 1]) {
      const tree = new THREE.Group(); tree.position.set(sx * 16.5, 0, -d / 2 + 2.6); g.add(tree);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.8, 1.4, 9, 12), steelM); trunk.position.y = 4.5; tree.add(trunk);
      for (let k = 0; k < 6; k++) { const a = Math.PI * (0.12 + k * 0.76 / 5), br = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 6.5, 0), new THREE.Vector3(Math.cos(a) * 2.4, 8.3 + Math.sin(a) * 1.2, 0.4), new THREE.Vector3(Math.cos(a) * 4.6, 8.9 + Math.sin(a) * 2.2, 0.8)]);
        tree.add(new THREE.Mesh(new THREE.TubeGeometry(br, 12, 0.3, 7), steelM)); const cr = new THREE.Mesh(new THREE.SphereGeometry(1.6, 14, 10), leafM); cr.position.set(Math.cos(a) * 4.6, 9.3 + Math.sin(a) * 2.2, 0.9); tree.add(cr); crowns.push(cr); }
      const th = halo('#7affb0', 15, 0.35); th.position.set(0, 9.5, 1); tree.add(th); halos.push(th);
      const gr = new THREE.Group(); gr.position.set(0, 4.2, 1.5); tree.add(gr); gearsT.push({ gr, sx });
      gr.add(new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.35, 24).rotateX(Math.PI / 2), steelM));
      for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, t2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.55, 0.35), steelM); t2.position.set(Math.cos(a) * 1.65, Math.sin(a) * 1.65, 0); t2.rotation.z = a; gr.add(t2); }
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.45, 18).rotateX(Math.PI / 2), glowG); core.position.z = 0.1; gr.add(core);
      room.boxes.push({ x0: room.x + sx * 16.5 - 2, x1: room.x + sx * 16.5 + 2, z0: room.z - d / 2, z1: room.z - d / 2 + 4.6 });
    }
    // spores lumineuses en suspension
    const n = 240, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { pos[i * 3] = (R() - 0.5) * w * 0.85; pos[i * 3 + 1] = R() * 12 + 0.5; pos[i * 3 + 2] = (R() - 0.5) * d * 0.85; }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const spores = new THREE.Points(pg, new THREE.PointsMaterial({ color: '#c8ffe0', size: 0.16, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending })); spores.userData.noToon = true; spores.frustumCulled = false; g.add(spores);
    room.fx.push(t => {
      spores.rotation.y = t * 0.02; spores.position.y = Math.sin(t * 0.4) * 0.5;
      pots.forEach((q, i) => { q.rotation.z = Math.sin(t * 0.8 + i) * 0.05; q.rotation.x = Math.cos(t * 0.6 + i) * 0.04; });
      crowns.forEach((c, i) => c.scale.setScalar(1 + 0.05 * Math.sin(t * 1.5 + i))); for (const h of halos) h.material.opacity = 0.3 + 0.1 * Math.sin(t * 1.2);
      for (const q of gearsT) q.gr.rotation.z = t * 0.35 * q.sx;
    });
  }
};
DEFS.arene = { name: 'Arène de Galetville', w: 52, d: 76, floor: ['pierre'], wall: '#7d7264', low: '#5a5046', wallH: 14, windows: 0, door: 8, music: 'tropical', extra: gymExtra(ROCK) };
DEFS.centre.model = { src: 'assets/pokecenter-rse/scene.gltf', depth: 26, closeRight: 'Wall', closeW: 3.6, wallT: 1.7, panel: { u: [0, 0.125], v: [0.5, 0.719], w: 3.467 }, panelSide: { u: [0.25, 0.375], v: [0.5, 0.719], w: 3.467 }, enclose: { wall: '#f6ecdf', low: '#e07a2e', ceil: '#f2dcc2' }, posters: [CARTE('pika'), CARTE('meganium')], hide: ['TY_Chansey', 'Occlusion'],
  npcAt: { joelle: [1.0, -9.6, 0], capa: [3.3, -9.6, -0.2] },   // derrière le comptoir, dans le passage libre à droite de la machine de soin (l'aile gauche est pleine : Mémoria y était coincée dans le meuble)
  solid: [['Balcony'], ['Bookshelf'], ['HealingMachine'], ['PC_02'], ['Tree'], ['Table'], ['Chair_01'], ['Chair_02'], ['Chair_03'], ['Chair_04'], ['Chair_05'], ['Chair_06'], ['Escalator', 0.4]] };
// les Boutiques : le même bâtiment, tout en bleu ; plus de machine de soin ni de Leuphorie, les sièges passent à gauche (l'escalator à droite)
DEFS.boutique.model = { ...DEFS.centre.model, posterZr: -6.6, recolor: toBlue, hide: ['TY_Chansey', 'Occlusion', 'HealingMachine_GRP'], mirror: ['TableChair_GRP', 'Escalator'],
  hemi: ['#f2f7ff', '#b8cde8'], lampColor: '#eef5ff', enclose: { wall: '#e9f1fb', low: '#2a6fc4', ceil: '#d9e5f4' }, posters: [CARTE('pika'), CARTE('arcanin')],
  npcAt: { vendeur: [-3.4, -9.6, 0], soin: [1.2, -9.6, 0], rachat: [-19.5, -7.6, 0], ctv: [21.4, -1, -Math.PI / 2] },   // Poké Balls à gauche du comptoir, soins à droite, rachat dans l'aile gauche
  solid: [['Balcony'], ['Bookshelf'], ['PC_02'], ['Tree'], ['Table'], ['Chair_01'], ['Chair_02'], ['Chair_03'], ['Chair_04'], ['Chair_05'], ['Chair_06'], ['Escalator', 0.4]],
  extra: shopModelExtra };
/** le comptoir de rachat (aile gauche) et la vitrine de Poké Balls derrière le vendeur */
function shopModelExtra(g, room) {
  counter(g, room, -19.5, -5.2, 6, '#ffffff', '#2a75bb');
  sign(g, 'Rachat', -19.5, 4.2, -6.3, 5, '#2a75bb');
  // le comptoir des CT stratégiques (aile droite, entre les chaises et l'escalator) : le vendeur arrive avec le 6e badge
  box(g, 2, 1.5, 5, M('#ffffff'), 19.3, 0.75, -1); box(g, 2.4, 0.25, 5.4, M('#7b3fd6', { roughness: 0.4 }), 19.3, 1.62, -1);
  room.boxes.push({ x0: room.x + 18.1, x1: room.x + 20.5, z0: room.z - 3.7, z1: room.z + 1.7 });
  { const s = sign(g, 'CT stratégiques', 22.42, 4.3, -1, 5.6, '#7b3fd6'); s.rotation.y = -Math.PI / 2; }   // à plat sur le mur de droite, au-dessus du vendeur
  const art = DEFS[room.id] && DEFS[room.id].art;
  if (art && art.balls) art.balls.forEach((b, i) => { const col = i % 5, row = Math.floor(i / 5); const m = new THREE.Mesh(new THREE.CircleGeometry(0.6, 24), new THREE.MeshBasicMaterial({ map: img(BALL(b)), transparent: true, alphaTest: 0.25 })); m.position.set(-3.5 + (col - 2) * 1.35, 4.5 - row * 1.3, -11.2); m.userData.noToon = true; g.add(m); });
}
DEFS.centre2 = { ...DEFS.centre, name: 'Centre Pokémon de Port-Brume' };
DEFS.centre3 = { ...DEFS.centre, name: 'Centre Pokémon du Mont-Éclair' };
DEFS.boutique3 = { ...DEFS.boutique, name: 'Boutique du Mont-Éclair' };
DEFS.arene3 = { name: 'Arène du Mont-Éclair', w: 52, d: 76, floor: ['carreaux', '#3a3a48', '#2c2c38'], wall: '#55556a', low: '#2a2a38', wallH: 14, windows: 0, door: 8, music: 'tropical', extra: gymExtra(ELEC) };
DEFS.boutique2 = { ...DEFS.boutique, name: 'Boutique de Port-Brume' };
DEFS.arene4 = { name: 'Arène de Castelmijot', w: 52, d: 76, floor: ['carreaux', '#ead6b8', '#d8bc94'], wall: '#8a4a2a', low: '#5a2a14', wallH: 14, windows: 0, door: 8, music: 'tropical', extra: gymExtra(KITCHEN), ox: 6150 };
DEFS.centre4 = { ...DEFS.centre, name: 'Centre Pokémon de Castelmijot', ox: 6300 };
DEFS.arene2 = { name: 'Arène de Port-Brume', w: 52, d: 76, floor: ['carreaux', '#e3f3fa', '#c7e4f0'], wall: '#6f9cbc', low: '#3d6b8a', wallH: 14, windows: 0, door: 8, music: 'tropical', extra: gymExtra(WATER) };
// illustrations de Wiwi dans chaque pièce
DEFS.centre.art = { frames: [PIN(14), PIN(21)], gap: 20, y: 4.2, side: [PIN(24), PIN(31)] };
DEFS.centre2.art = { frames: [PIN(43), PIN(46)], gap: 20, y: 4.2, side: [PIN(28), PIN(0)] };
DEFS.centre3.art = { frames: [PIN(13), PIN(10)], gap: 20, y: 4.2, side: [PIN(39), PIN(20)] };
DEFS.centre4.art = { frames: [CARTE('dracaufeu'), CARTE('arcanin')], gap: 20, y: 4.2, side: [CARTE('meganium'), CARTE('ramoloss')] };
DEFS.arene4.art = { banners: ['dracaufeu', 'arcanin', 'typhlosion-hisui', 'miaouss'] };
DEFS.boutique.art = { balls: ['pokeball', 'superball', 'hyperball', 'masterball', 'honorball', 'luxeball', 'loveball', 'luneball', 'rapideball', 'filetball'], bx: 8 };
DEFS.boutique2.art = ({ balls: ['scubaball', 'filetball', 'luneball', 'pokeball', 'superball', 'hyperball', 'soinball', 'bisball', 'chronoball', 'safariball'], bx: 8 });
DEFS.boutique3.art = { balls: ['rapideball', 'niveauball', 'massball', 'memoireball', 'hyperball', 'superball', 'pokeball', 'masterball', 'luxeball', 'honorball'], bx: 8 };
DEFS.maison_joueur.art = { frames: [PIN(25), PIN(33)], y: 5.4, fw: 2.4, fh: 3.2, shift: -6 };
DEFS.maison_rival.art = { frames: [PIN(35)], y: 5.4, fw: 2.4, fh: 3.2, shift: 8 };
DEFS.maison_rose.art = { frames: [PIN(45)], y: 5.2, fw: 2.2, fh: 2.9, shift: 6 };
DEFS.labo.art = { side: [CARTE('mew'), CARTE('arceus'), CARTE('meganium'), CARTE('dracaufeu')], y: 4.6 };
DEFS.arene.art = { banners: ['tyranocif', 'carchacrok', 'kabutops', 'relicanth', 'toutenkafer', 'draco'] };
DEFS.arene2.art = { banners: ['amphinobi', 'akwakwak', 'leviator', 'lochlass', 'suicune', 'lagron'] };
DEFS.arene3.art = { banners: ['pika', 'jirashi', 'rayquaza', 'dialga', 'arceus', 'zarbi'] };

// la ligne Express : entrepôt de la Team Flichte (3 niveaux), dojo du Maître Kinku, Centre et Boutique de Lacsérène
addExpressRooms(DEFS, { box, M, floorTex, sign, plant, counter, gymExtra });
// le Grand Nord : l'Arène de Drake (Dragon / Glace), le Centre et la Boutique de Cimegivre
const ICE = { field: '#dff1fa', fire: ['#e8fbff', '#6ad0ff'], crystal: ['#c8f4ff', '#4ab8ff'], banner: ['DRAKE', 'Champion · Dragon / Glace'], bg: ['#1d3f6a', '#0b1a33'], fg: '#bfe9ff', emblem: ['#e8fbff', '#6ad0ff'], stone: '#8fa9bd', stand: ['#5f7f96', '#6f8fa6'], deco: 'ice', fieldZ: -10, fieldD: 32, standZ: -8, pillarZ: [-31, -25, 18, 27], noFlags: true };
DEFS.arene6 = { name: 'Arène de Cimegivre', w: 52, d: 76, floor: ['carreaux', '#b4d3e6', '#9fc2da'], wall: '#3d5f86', low: '#223a58', wallH: 14, windows: 0, door: 8, music: 'sanctuaire', extra: gymExtra(ICE), ox: 7400 };
DEFS.centre6 = { ...DEFS.centre, name: 'Centre Pokémon de Cimegivre', ox: 7560 };
DEFS.boutique6 = { ...DEFS.boutique, name: 'Boutique de Cimegivre', ox: 7700 };
DEFS.arene6.art = { banners: ['draco', 'lochlass', 'carchacrok', 'rayquaza'] };
// les Sables d'Or : le Temple des Mirages (Arène Spectre de Mcrk9), le Centre et la Boutique de Sables-d'Or
const TEMPLE = { field: '#e3c487', fire: ['#e8d0ff', '#8a4aff'], crystal: ['#e0c8ff', '#a070ff'], banner: ['MCRK9', 'Champion · type Spectre'], bg: ['#2a1a3a', '#120a1e'], fg: '#e0c8ff', emblem: ['#e8d0ff', '#a070ff'], stone: '#c49a62', stand: ['#a87e4a', '#b88e58'], deco: 'temple', fieldZ: -10, fieldD: 30, standZ: -9, pillarZ: [-31, -25], noFlags: true };
DEFS.arene7 = { name: 'Arène de Sables-d\'Or', w: 52, d: 76, floor: ['carreaux', '#e6d4ae', '#d9c299'], wall: '#b8925a', low: '#6a4a2a', wallH: 14, windows: 0, door: 8, music: 'grotte', extra: gymExtra(TEMPLE), ox: 7860 };
DEFS.centre7 = { ...DEFS.centre, name: 'Centre Pokémon de Sables-d\'Or', ox: 8020 };
DEFS.boutique7 = { ...DEFS.boutique, name: 'Boutique de Sables-d\'Or', ox: 8160 };
DEFS.arene7.art = { banners: ['arcanin', 'darkrai', 'lunala', 'mimiki'] };
DEFS.centre8 = { ...DEFS.centre, name: 'Centre Pokémon de Lumibrise', ox: 8300 };
DEFS.boutique8 = { ...DEFS.boutique, name: 'Boutique de Lumibrise', ox: 8440 };
DEFS.centre8.art = { frames: [CARTE('mew'), CARTE('arceus')], gap: 20, y: 4.2, side: [CARTE('rayquaza'), CARTE('dialga')] };
// Lumibrise : la Serre d'Acier (Arène Plante / Acier de Krostoss)
const SERRE = { field: '#4f8a6a', fire: ['#d8ffe8', '#3aff8a'], crystal: ['#c8ffe0', '#3aff8a'], banner: ['KROSTOSS', 'Champion · Plante / Acier'], bg: ['#1e3a30', '#0c1a16'], fg: '#c8ffe0', emblem: ['#d6dbe4', '#3aff8a'], stone: '#6f7a8a', stand: ['#4a5262', '#5a6272'], deco: 'serre', fieldZ: -10, fieldD: 30, standZ: -9, pillarZ: [-31, -25], noFlags: true };
DEFS.arene8 = { name: 'Arène de Lumibrise', w: 52, d: 76, floor: ['carreaux', '#cdd6d2', '#b7c4be'], wall: '#55665f', low: '#2c3a36', wallH: 14, windows: 0, door: 8, music: 'sanctuaire', extra: gymExtra(SERRE), ox: 8600 };
DEFS.arene8.art = { banners: ['meganium', 'cisayox', 'jirashi', 'lucario'] };
DEFS.centre7.art = { frames: [CARTE('arcanin'), CARTE('mimiki')], gap: 20, y: 4.2, side: [CARTE('zarbi'), CARTE('toutenkafer')] };

/* =====================================================================
   CONSTRUCTION & PASSAGE INTÉRIEUR / EXTÉRIEUR
   ===================================================================== */
export async function buildInteriors() {
  // boîte noire autour des pièces : on ne voit pas le reste du monde depuis l'intérieur
  const voidBox = new THREE.Mesh(new THREE.BoxGeometry(6400, 500, 500), new THREE.MeshBasicMaterial({ color: '#100c0a', side: THREE.BackSide, fog: false }));
  voidBox.position.set(BASE.x + 2700, BASE.y + 150, BASE.z); voidBox.userData.noToon = true; voidBox.visible = false; scene.add(voidBox); ROOMS._void = voidBox;
  // tous les meubles et toutes les pièces 3D sont demandés d'un coup : un par un, le site en ligne attendait ~10 s de plus (250 allers-retours à la file)
  for (const def of Object.values(DEFS)) { for (const f of def.furn || []) furn(f[0]); if (def.model) roomModel(def.model.src); }
  let i = 0; for (const [id, def] of Object.entries(DEFS)) await buildRoom(id, i++, def);
  // éclairage doux d'intérieur (déplacé dans la pièce où l'on se trouve)
  const lamp = new THREE.PointLight('#ffe2b8', 0, 70, 1.4); scene.add(lamp); ROOMS._lamp = lamp;
}
/** N'affiche que la pièce où se trouve le joueur (et la boîte noire autour) */
export function showRooms(room) {
  for (const [id, r] of Object.entries(ROOMS)) if (r && r.group) r.group.visible = r === room;
  // la boîte noire suit la pièce affichée (certaines pièces sont créées plus tard, ailleurs) : depuis la porte, on ne voit jamais la mer ni la carte
  if (ROOMS._void) { ROOMS._void.visible = !!room; if (room) { const v = ROOMS._void, ex = Math.max(room.w || 60, 2 * (room.limX || 0)) + 300, ez = Math.max(room.d || 60, 2 * (room.limZ || 0)) + 300; v.position.set(room.x, (room.y ?? BASE.y) + 150, room.z); v.scale.set(ex / 6400, 1, ez / 500); } }
}
export function roomLight(room) { const l = ROOMS._lamp; if (!l) return; if (room) { l.position.set(room.x, room.y + 14, room.z + 2); l.intensity = room.lampI || (room.lampColor ? 240 : 180); l.color.set(room.lampColor || '#ffe2b8'); } else l.intensity = 0; }
export function animateRooms(t) {
  // mur de façade : visible seulement quand la caméra est dans la pièce (sinon il cacherait l'intérieur)
  for (const r of Object.values(ROOMS)) if (r && r.front && r.group && r.group.visible) r.front.visible = camera.position.z < r.z + r.d / 2 + 0.4;
  for (const r of Object.values(ROOMS)) if (r && r.spin) { r.spin.rotation.y = t * 0.8; r.spin.position.y = r.y * 0 + 4.6 + Math.sin(t * 1.5) * 0.3; }
  for (const r of Object.values(ROOMS)) if (r && r.coils) r.coils.forEach((o, i) => { const k = Math.random() < 0.04 ? 1.6 : 1; o.scale.setScalar(k * (1 + Math.sin(t * 12 + i) * 0.06)); });
  for (const r of Object.values(ROOMS)) if (r && r.fx && r.group && r.group.visible) for (const f of r.fx) f(t);
  for (const r of Object.values(ROOMS)) if (r && r.fall) r.fall.material.map.offset.y = -t * 0.8;
  for (const r of Object.values(ROOMS)) if (r && r.fires) for (const f of r.fires) { f.scale.set(1 + Math.sin(t * 9 + f.position.z) * 0.12, 1 + Math.sin(t * 13 + f.position.x) * 0.18, 1); } }
