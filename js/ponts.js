/* =====================================================================
   LES PONTS DE BOIS — modèle 3D « Small Bridge » de Quaternius (CC0, assets/poly/lg_pont.glb)
   Le modèle n'a qu'une seule teinte : on recolore chaque pièce (planche, poteau, lisse, longeron)
   pour retrouver un vrai pont de charpente — planches claires alternées, structure sombre.
   Le pont est en dos d'âne : le tablier monte de RISE (unités du modèle) entre les bords et le milieu,
   et ses bouts sont à END au-dessus du pied du modèle. Longueur LEN, tablier praticable sur ±DECK_HW.
   ===================================================================== */
import * as THREE from 'three';
import { loadPoly } from './polyprops.js';

export const PONT = { LEN: 6.94, RISE: 1.1, END: 0.26, DECK_HW: 0.8 };
let TINTED = null;

/** une couleur par pièce (les pièces sont les morceaux du maillage qui ne se touchent pas) */
function tintPieces(src) {
  const geo = src.clone(), P = geo.attributes.position, n = P.count;
  const par = new Int32Array(n); for (let i = 0; i < n; i++) par[i] = i;
  const find = i => { while (par[i] !== i) { par[i] = par[par[i]]; i = par[i]; } return i; };
  const uni = (a, b) => { a = find(a); b = find(b); if (a !== b) par[a] = b; };
  const seen = new Map();
  for (let i = 0; i < n; i++) {
    const k = Math.round(P.getX(i) * 400) + ',' + Math.round(P.getY(i) * 400) + ',' + Math.round(P.getZ(i) * 400);
    if (seen.has(k)) uni(i, seen.get(k)); else seen.set(k, i);
    if (i % 3) uni(i, i - 1);
  }
  const box = new Map();
  for (let i = 0; i < n; i++) { const r = find(i); let b = box.get(r); if (!b) box.set(r, b = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9, z0: 1e9, z1: -1e9 }); const x = P.getX(i), y = P.getY(i), z = P.getZ(i); if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y; if (z < b.z0) b.z0 = z; if (z > b.z1) b.z1 = z; }
  // le modèle compte 14 pièces : 2 lisses cintrées, 6 poteaux, 6 morceaux de tablier (recouverts ensuite de vraies planches)
  const tone = new Map(), c = new THREE.Color();
  for (const [r, b] of box) { const deck = b.z1 - b.z0 > 1.1, post = !deck && b.x1 - b.x0 < 0.6; tone.set(r, deck ? '#7a5230' : post ? '#573820' : '#6f4726'); }
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { c.set(tone.get(find(i))); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return geo;
}

/**
 * Un pont de bois : length le long de z (local), largeur praticable width, hauteur d'arche = PONT.RISE × ky.
 * Le pied du modèle est posé pour que les deux bouts du tablier soient à y = 0 (local).
 * Renvoie { g, rise, top } : on marche à y = top + rise × (1 − t²), t = −1…1 le long du pont (g se remplit quand le modèle est chargé).
 */
export function woodBridge(length, width, ky = 2) {
  const g = new THREE.Group(); g.name = 'pont';
  const kx = length / PONT.LEN, kz = width / 2 / PONT.DECK_HW;
  loadPoly('lg_pont').then(t => {
    if (!t) return;
    if (!TINTED) TINTED = t.parts.map(p => ({ geo: tintPieces(p.geo), mat: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 }) }));
    const m = new THREE.Group(); m.rotation.y = Math.PI / 2; m.scale.set(kx, ky, kz); m.position.y = -PONT.END * ky;
    for (const p of TINTED) { const mesh = new THREE.Mesh(p.geo, p.mat); mesh.castShadow = mesh.receiveShadow = true; m.add(mesh); }
    g.add(m);
  });
  // les planches, posées une à une sur le dos d'âne (elles suivent la pente)
  const rise = PONT.RISE * ky, n = Math.round(length / 0.92), step = length / n;
  const mats = ['#c9935a', '#b07a45', '#bf8850', '#a36f3c'].map(col => new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 }));
  for (let i = 0; i < n; i++) { const z = -length / 2 + (i + 0.5) * step, t = z / (length / 2), y = rise * (1 - t * t), slope = -2 * rise * t / (length / 2);
    const pl = new THREE.Mesh(new THREE.BoxGeometry(width + 0.5 + (i % 3) * 0.12, 0.14, step - 0.07), mats[(i * 7 + (i >> 1)) % 4]); pl.position.set(0, y + 0.02, z); pl.rotation.x = -Math.atan(slope); pl.rotation.y = Math.sin(i * 12.9) * 0.02; pl.castShadow = pl.receiveShadow = true; g.add(pl); }
  return { g, rise, top: 0.09 };
}

/* =====================================================================
   LES ABORDS DES PONTS
   Un pont ne flotte pas : à chaque bout, une culée de pierre s'enfonce dans la berge et une rampe de planches
   descend jusqu'à la terre ferme (on la monte à pied, pontFloor). Sur les côtés, on ne passe ni à travers
   les lisses ni sous le tablier (pontBlocked) : on entre sur un pont par ses bouts, pas autrement.
   ===================================================================== */
const RAMPES = [], LISSES = [], PIERRE = new Map();
const pierre = col => { if (!PIERRE.has(col)) PIERRE.set(col, new THREE.MeshStandardMaterial({ color: col, roughness: 0.95, flatShading: true })); return PIERRE.get(col); };
let PLANCHES = null;

/** hauteur de marche sur la rampe d'un pont (−Infinity ailleurs) — coordonnées du monde */
export function pontFloor(x, z) {
  let y = -Infinity;
  for (const f of RAMPES) { const dx = x - f.cx, dz = z - f.cz, al = (f.s * dx + f.c * dz) * f.sg; if (al < f.a0 - 0.4 || al > f.a1 || Math.abs(f.c * dx - f.s * dz) > f.hw) continue; const fy = f.y - Math.max(0, al - f.a0) * f.k; if (fy > y) y = fy; }
  return y;
}
/** les côtés d'un pont (lisses, dessous du tablier, flancs des rampes) : infranchissables — coordonnées du monde */
export function pontBlocked(x, z) {
  for (const f of LISSES) { const dx = x - f.cx, dz = z - f.cz, al = f.s * dx + f.c * dz; if (al < f.a0 || al > f.a1) continue; const lat = Math.abs(f.c * dx - f.s * dz); if (lat >= f.l0 && lat <= f.l1) return true; }
  return false;
}

/**
 * Pose les abords d'un pont.
 * parent : groupe dont l'origine est au milieu du pont et dont l'axe z (local) suit le pont
 * wx, wz, yaw : milieu et cap du pont dans le monde · half : demi-longueur · hw : demi-largeur praticable
 * y0 : hauteur de marche aux bouts dans le repère de parent · yWorld : la même, dans le monde
 * ground(x, z) : hauteur du terrain (monde) · pw : largeur des planches · stone : teinte des culées · planks : matériaux des planches
 * Renvoie [rampe du bout −z, rampe du bout +z] (longueurs).
 */
export function bridgeEnds(parent, { wx, wz, yaw = 0, half, hw, y0 = 0.09, yWorld, ground, pw = hw * 2 + 0.5, stone = '#8d877c', planks = null, rail = 1.2, slope = 0.22, th = 0.14 }) {
  const s = Math.sin(yaw), c = Math.cos(yaw), W = pw + 0.5, sm = pierre(stone), runs = [];
  if (!planks) planks = PLANCHES || (PLANCHES = ['#c9935a', '#b07a45', '#bf8850', '#a36f3c'].map(col => new THREE.MeshStandardMaterial({ color: col, roughness: 0.9 })));
  for (const sg of [-1, 1]) {
    // jusqu'où descendre pour retrouver la terre ferme, au milieu comme sur les deux bords
    const gAt = (d, lat) => ground(wx + s * (half + d) * sg + c * lat, wz + c * (half + d) * sg - s * lat);
    let run = 12; for (let d = 0; d <= 12; d += 0.25) if (Math.min(gAt(d, 0), gAt(d, hw), gAt(d, -hw)) >= yWorld - d * slope - 0.02) { run = d; break; }
    run += 0.7; runs.push(run);
    const end = new THREE.Group(); end.position.z = half * sg; if (sg < 0) end.rotation.y = Math.PI; parent.add(end);   // ici, +z regarde vers la terre
    const deep = run * slope + 3.6, add = m => { m.castShadow = m.receiveShadow = true; end.add(m); return m; };
    // la culée : un massif de pierre sous le bout du tablier, enfoncé dans la berge
    add(new THREE.Mesh(new THREE.BoxGeometry(W, deep, 2), sm)).position.set(0, y0 - th - 0.04 - deep / 2, -1);
    // la rampe : un coin de pierre qui plonge dans le sol…
    const geo = new THREE.BoxGeometry(W, 1, run), P = geo.attributes.position;
    for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) > 0 ? y0 - th - 0.01 - (P.getZ(i) + run / 2) * slope : y0 - th - 0.04 - deep);
    geo.computeVertexNormals();
    add(new THREE.Mesh(geo, sm)).position.z = run / 2;
    // … habillé des mêmes planches que le tablier
    const n = Math.max(1, Math.round(run / 0.92)), step = run / n, ang = Math.atan(slope);
    for (let i = 0; i < n; i++) { const d = (i + 0.5) * step, pl = add(new THREE.Mesh(new THREE.BoxGeometry(pw + (i % 3) * 0.12, th, step / Math.cos(ang) - 0.07), planks[(i * 7 + (i >> 1) + 1) % planks.length])); pl.position.set(0, y0 - th / 2 - d * slope, d); pl.rotation.x = ang; }
    RAMPES.push({ cx: wx, cz: wz, c, s, sg, hw: hw + 0.05, a0: half, a1: half + run, y: yWorld, k: slope });
  }
  LISSES.push({ cx: wx, cz: wz, c, s, l0: hw, l1: hw + rail, a0: -(half + runs[0]), a1: half + runs[1] });
  return runs;
}
