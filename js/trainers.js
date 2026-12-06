/* =====================================================================
   DRESSEURS 3D — modélisés d'après tes planches (assets/dresseurs)
   Chaque personnage = un squelette commun (hanches, bras pivotants)
   + des pièces lisses : coiffure, couvre-chef, vêtements, accessoires.
   ===================================================================== */
import { THREE, TAU, canvasTex } from './core.js';
import { addOutlines } from './style.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* ---------- Matériaux ---------- */
const matCache = new Map();
const MAT = (kind, color, extra = {}) => {
  const key = kind + color + JSON.stringify(extra); let m = matCache.get(key); if (m) return m;
  const base = { color };
  if (kind === 'cloth') m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.82, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color('#ffffff').lerp(new THREE.Color(color), 0.6), ...extra });
  else if (kind === 'skin') m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.55, sheen: 0.3, sheenColor: new THREE.Color('#ffb59a'), ...extra });
  else if (kind === 'hair') m = new THREE.MeshPhysicalMaterial({ ...base, vertexColors: true, color: '#ffffff', roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.35, ...extra });
  else if (kind === 'shiny') m = new THREE.MeshPhysicalMaterial({ ...base, roughness: 0.3, clearcoat: 0.8, ...extra });
  else if (kind === 'metal') m = new THREE.MeshStandardMaterial({ ...base, metalness: 0.9, roughness: 0.3, ...extra });
  else if (kind === 'neon') m = new THREE.MeshStandardMaterial({ ...base, emissive: color, emissiveIntensity: 2.2, ...extra });
  else m = new THREE.MeshStandardMaterial({ ...base, roughness: 0.7, ...extra });
  matCache.set(key, m); return m;
};
const cloth = c => MAT('cloth', c), shiny = c => MAT('shiny', c);

/* ---------- Géométries ---------- */
const gc = new Map(), GC = (k, f) => { let g = gc.get(k); if (!g) { g = f(); gc.set(k, g); } return g; };
const SPH = GC('sph', () => new THREE.SphereGeometry(1, 48, 32));
const capsule = (r, l) => GC(`cap${r}_${l}`, () => new THREE.CapsuleGeometry(r, l, 12, 28));
const rbox = (w, h, d, r = 0.035) => GC(`rb${w}_${h}_${d}_${r}`, () => new RoundedBoxGeometry(w, h, d, 3, r));
const cyl = (rt, rb, h, open = false) => GC(`cy${rt}_${rb}_${h}_${open}`, () => new THREE.CylinderGeometry(rt, rb, h, 28, 1, open));
const torus = (R, r, arc = TAU) => GC(`to${R}_${r}_${arc}`, () => new THREE.TorusGeometry(R, r, 12, 40, arc));
function mk(parent, geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; parent.add(m); return m;
}
const sphDir = (th, ph) => new THREE.Vector3(-Math.cos(ph) * Math.sin(th), Math.cos(th), Math.sin(ph) * Math.sin(th));
function rnd(seed) { let a = seed | 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function paint(geo, c1, c2, y0, y1) {
  geo = geo.index ? geo.toNonIndexed() : geo; if (geo.attributes.uv) geo.deleteAttribute('uv');
  const p = geo.attributes.position, a = new Float32Array(p.count * 3), A = new THREE.Color(c1), B = new THREE.Color(c2 || c1), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const k = c2 ? Math.min(1, Math.max(0, (p.getY(i) - y0) / (y1 - y0))) : 0; c.copy(A).lerp(B, k); a.set([c.r, c.g, c.b], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo;
}

/* =====================================================================
   LES 7 DRESSEURS (couleurs relevées sur tes dessins)
   ===================================================================== */
export const TRAINER_DEFS = {
  pokeball: {   // Planche « Dresseur 1 » : face / profil / dos
    skin: '#f3caa6', eyes: '#5b3a26', brow: '#1b1f2a', mouth: 'smile',
    hair: { style: 'spiky', base: '#171b26', tip: '#1d8c86' },
    head: { type: 'cap', front: '#f1f1ee', back: '#2b3d5e', visor: '#e8742c', logo: 'pokeball', button: '#e8742c', strap: '#e8742c' },
    jacket: { top: '#2e4466', bottom: '#e8742c', hem: '#2e4466', sleeveTop: '#2e4466', sleeveBot: '#e8742c', cuff: '#2e4466', open: true, inner: '#36363b', hood: '#36363b', strings: '#e9e9ea', zip: '#c3c7cf', patch: '#e8742c', pockets: '#2e4466' },
    gloves: '#1c1c21', legs: { type: 'pants', color: '#25272d', cuff: '#1d1f24', cargo: true, baggy: true },
    shoes: { type: 'high', main: '#2d3f63', light: '#e8eaee', accent: '#e8742c', sole: '#f2f2f2' },
    pack: { type: 'pack', color: '#6b6648', dark: '#55513a', balls: true },
  },
  street: {     // Style 01 — Urban Tech
    skin: '#f1c7a2', eyes: '#2f7fd0', brow: '#171b26', mouth: 'grin',
    hair: { style: 'spiky', base: '#171b26', tip: '#1d8c86', front: true },
    head: { type: 'capBack', front: '#1b2029', back: '#1b2029', visor: '#1f8f8a', logo: null, button: '#1b2029', strap: '#1f8f8a' },
    jacket: { top: '#e8742c', bottom: '#e8742c', hem: '#2c3b52', sleeveTop: '#2c3b52', sleeveBot: '#e8742c', cuff: '#2c3b52', open: true, inner: '#16181d', hood: '#1f8f8a', hoodUp: false, strings: '#e9e9ea', zip: '#2c3b52', patch: '#2c3b52' },
    gloves: '#1c1c21', legs: { type: 'pants', color: '#2a3142', cuff: '#2a3142', cargo: true, baggy: true, straps: '#1c1c21' },
    shoes: { type: 'boot', main: '#2b2f38', light: '#3c414c', accent: '#e8742c', sole: '#1f2228' },
    extras: ['waistbag'],
  },
  athletic: {   // Style 02 — Athletic
    skin: '#f1c49b', eyes: '#2f7fd0', brow: '#a8782e', mouth: 'smile',
    hair: { style: 'wavy', base: '#c98f3e', tip: '#f0c878' },
    head: { type: 'visor', color: '#4caf3a' },
    jacket: { top: '#f2d22e', bottom: '#f2d22e', hem: '#1d1d22', sleeveTop: '#1d1d22', sleeveBot: null, cuff: null, open: false, zip: '#f7f7f7', sides: '#1d1d22', hood: '#f2d22e', short: true },
    wristbands: '#1d1d22', legs: { type: 'shorts', color: '#1f2024', stripe: '#4caf3a', under: '#1d1d22', underLen: 'knee', socks: '#f4f4f4' },
    shoes: { type: 'sneaker', main: '#f2d22e', light: '#ffffff', accent: '#4caf3a', sole: '#e9e9e9' },
    extras: ['beltballs'],
  },
  explorer: {   // Style 03 — Explorer
    skin: '#c98e64', eyes: '#4a2c1c', brow: '#2e1d12', mouth: 'smile',
    hair: { style: 'spiky', base: '#3e2718', tip: '#6b4428', messy: true, top: true },
    head: { type: 'bandana', color: '#c63a2c' },
    jacket: { top: '#5f7040', bottom: '#5f7040', hem: '#4f5e35', sleeveTop: '#5f7040', sleeveBot: '#5f7040', cuff: '#4f5e35', open: true, inner: '#4b5733', zip: '#3c4628', patch: '#4f5e35', pockets: '#56663a' },
    gloves: '#5b3b26', legs: { type: 'pants', color: '#b7a07a', cuff: '#a28b66', cargo: true },
    shoes: { type: 'boot', main: '#6b4a2e', light: '#7d5a3a', accent: '#4a3220', sole: '#2e2219' },
    pack: { type: 'bigpack', color: '#7a6440', dark: '#5f4d30', roll: '#9a7a50' },
    extras: ['neckerchief', 'binoculars'],
  },
  urban: {      // Style 04 — Street Pop
    skin: '#f5d0b0', eyes: '#6b3f24', brow: '#3a2219', mouth: 'grin', girl: true,
    hair: { style: 'ponytail', base: '#3d241a', tip: '#6b4030' },
    head: { type: 'cap', front: '#f7f2f4', back: '#ef86b4', visor: '#ef86b4', logo: 'pink', button: '#ef86b4', strap: '#ef86b4' },
    jacket: { top: '#8b5cc8', bottom: '#8b5cc8', hem: '#1d1d22', sleeveTop: '#8b5cc8', sleeveBot: '#8b5cc8', cuff: '#1d1d22', open: true, inner: '#1d1d22', crop: true, zip: '#d9d9e0', patch: '#1d1d22', stripe: '#ffffff' },
    legs: { type: 'shorts', color: '#26262e', cuff: '#8a8a94', under: null, socks: '#1d1d22', sockHigh: true, sockBand: '#8b5cc8' },
    shoes: { type: 'sneaker', main: '#f4f2f6', light: '#ffffff', accent: '#8b5cc8', sole: '#e8e4ee' },
    extras: ['crossbody'],
  },
  scout: {      // Style 05 — Adventurer
    skin: '#f3cfae', eyes: '#3f8f4a', brow: '#8a3b1f', mouth: 'smile', girl: true,
    hair: { style: 'braids', base: '#a8482a', tip: '#d0663c' },
    head: { type: 'bucket', color: '#d6c49a', band: '#b9a678' },
    jacket: { top: '#2f8f86', bottom: '#2f8f86', hem: '#26766f', sleeveTop: '#2f8f86', sleeveBot: '#2f8f86', cuff: '#efe3c4', open: true, inner: '#efe3c4', zip: '#26766f', patch: '#c9a24a', pockets: '#287d75' },
    gloves: '#3a3a33', legs: { type: 'shorts', color: '#7f7b4f', cuff: '#6d693f', socks: '#efe6cf', sockHigh: false, cargo: true },
    shoes: { type: 'boot', main: '#7a5434', light: '#8d6644', accent: '#5a3c22', sole: '#2e2219' },
    pack: { type: 'bigpack', color: '#8a6a40', dark: '#6d5230', roll: '#b8a37a' },
  },
  cyber: {      // Style 06 — Cyber Tech
    skin: '#f6dcc8', eyes: '#2f8fe0', brow: '#9fb0c8', mouth: 'smile', girl: true,
    hair: { style: 'bob', base: '#b9c7de', tip: '#e2ebf7', clip: '#2fb8ff' },
    head: { type: 'headphones', color: '#f2f4f8', ring: '#2fb8ff' },
    jacket: { top: '#eef2f8', bottom: '#1c1f28', hem: '#1c1f28', sleeveTop: '#eef2f8', sleeveBot: '#eef2f8', cuff: '#1c1f28', open: false, zip: '#1c1f28', neon: '#2fb8ff', crop: false },
    gloves: '#16181d', legs: { type: 'pants', color: '#1c1f28', cuff: '#1c1f28', neon: '#2fb8ff', slim: true },
    shoes: { type: 'sneaker', main: '#1c1f28', light: '#2fb8ff', accent: '#2fb8ff', sole: '#d9e4f2' },
    extras: ['beltpouch'],
  },
};

const lerpR = (y, y0, y1, r0, r1) => r0 + (r1 - r0) * Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));

/* ---------- HABITANTS DU PORT (inspirés de tes images de port) ---------- */
const npc = (o) => ({ skin: '#f1c49b', eyes: '#4a2c1c', brow: '#3a2a1c', mouth: 'smile', gloves: null, ...o });
Object.assign(TRAINER_DEFS, {
  npc_balls: npc({   // marchand de balls (étal rayé rouge et blanc)
    hair: { style: 'short', base: '#3e2a1c', tip: '#5a3d28' }, face: ['mustache'],
    jacket: { top: '#e9eef2', bottom: '#e9eef2', hem: '#d5dde3', sleeveTop: '#e9eef2', sleeveBot: '#f1c49b', cuff: '#d5dde3', open: false, zip: '#c9d1d8' },
    legs: { type: 'pants', color: '#3b4a5e', cuff: '#33404f' }, shoes: { type: 'sneaker', main: '#5a3d28', light: '#6e4e34', accent: '#4a3220', sole: '#2e2219' },
    extras: ['apron'], apron: '#3f8f55',
  }),
  npc_mons: npc({    // collectionneur de Pokémon (professeur en blouse)
    skin: '#f3cfae', hair: { style: 'short', base: '#8e98a3', tip: '#c3cad2' }, face: ['glasses', 'mustache'], beard: '#8e98a3',
    jacket: { top: '#f7f8fa', bottom: '#f7f8fa', hem: '#e6e9ee', sleeveTop: '#f7f8fa', sleeveBot: '#f7f8fa', cuff: '#e6e9ee', open: true, inner: '#6f93bf', zip: '#e6e9ee', long: true },
    legs: { type: 'pants', color: '#4a4a55', cuff: '#3f3f49' }, shoes: { type: 'sneaker', main: '#3a2c22', light: '#4a3a2e', accent: '#2e2219', sole: '#1e1814' },
  }),
  npc_items: npc({   // marchande du marché aux trésors (marinière)
    girl: true, skin: '#f5d0b0', eyes: '#3f7a4a', brow: '#5a3422',
    hair: { style: 'ponytail', base: '#6b3f26', tip: '#8a5636' }, head: { type: 'bandana', color: '#2a75bb' },
    jacket: { top: '#ffffff', bottom: '#ffffff', hem: '#24365c', sleeveTop: '#ffffff', sleeveBot: '#f5d0b0', cuff: '#24365c', open: false, zip: '#ffffff', stripes: '#24365c' },
    legs: { type: 'pants', color: '#3d5a8a', cuff: '#33507a' }, shoes: { type: 'sneaker', main: '#f2f2f2', light: '#ffffff', accent: '#2a75bb', sole: '#dddddd' },
    extras: ['apron'], apron: '#f4efe4',
  }),
  npc_ferry: npc({   // capitaine du port (embarcadère)
    skin: '#e8b48f', hair: { style: 'short', base: '#d8d8d8', tip: '#f0f0f0' }, face: ['beard', 'mustache'], beard: '#e2e2e2', head: { type: 'sailor' },
    jacket: { top: '#f4f6f8', bottom: '#f4f6f8', hem: '#24365c', sleeveTop: '#f4f6f8', sleeveBot: '#f4f6f8', cuff: '#24365c', open: false, zip: '#c9a24a' },
    legs: { type: 'pants', color: '#f4f6f8', cuff: '#e4e7ea' }, shoes: { type: 'sneaker', main: '#1d1f26', light: '#2a2d36', accent: '#1d1f26', sole: '#111' },
    extras: ['neckerchief'],
  }),
  npc_ship: npc({    // charpentier naval
    skin: '#d79f78', hair: { style: 'short', base: '#4a2e1c', tip: '#6b4428' }, face: ['beard'], beard: '#4a2e1c', head: { type: 'bandana', color: '#b03a2e' },
    jacket: { top: '#b03a2e', bottom: '#b03a2e', hem: '#7a2a22', sleeveTop: '#b03a2e', sleeveBot: '#d79f78', cuff: '#7a2a22', open: false, zip: '#7a2a22', stripes: '#7a2a22' },
    gloves: '#6b4a2e', legs: { type: 'pants', color: '#5a5040', cuff: '#4a4234', cargo: true }, shoes: { type: 'boot', main: '#5a3d28', light: '#6e4e34', accent: '#3e2a1c', sole: '#2e2219' },
    extras: ['apron'], apron: '#7a5230',
  }),
  npc_lots: npc({    // hôtesse du Centre Pokémon
    girl: true, skin: '#f7d8c0', eyes: '#c0507a', brow: '#d0608a', hair: { style: 'ponytail', base: '#f08ab5', tip: '#ffb3d1' }, head: { type: 'nurse' },
    jacket: { top: '#ffffff', bottom: '#f7b6cf', hem: '#f7b6cf', sleeveTop: '#ffffff', sleeveBot: '#f7d8c0', cuff: '#f7b6cf', open: false, zip: '#f7b6cf' },
    legs: { type: 'shorts', color: '#f7b6cf', cuff: '#f39ac0', socks: '#ffffff', sockHigh: true }, shoes: { type: 'sneaker', main: '#ffffff', light: '#ffffff', accent: '#f39ac0', sole: '#eeeeee' },
    extras: ['apron'], apron: '#ffffff',
  }),
  npc_sailor: npc({ hair: { style: 'short', base: '#2b1d14', tip: '#3e2a1c' }, head: { type: 'sailor' },
    jacket: { top: '#ffffff', bottom: '#ffffff', hem: '#24365c', sleeveTop: '#ffffff', sleeveBot: '#ffffff', cuff: '#24365c', open: false, zip: '#ffffff', stripes: '#2a4a8a' },
    legs: { type: 'pants', color: '#24365c', cuff: '#1d2c4c' }, shoes: { type: 'sneaker', main: '#1d1f26', light: '#2a2d36', accent: '#1d1f26', sole: '#111' } }),
  npc_fisher: npc({ skin: '#d79f78', hair: { style: 'short', base: '#3a2a1c', tip: '#4a3424' }, face: ['beard'], head: { type: 'bucket', color: '#6b7a3a', band: '#55622e' },
    jacket: { top: '#5f7040', bottom: '#5f7040', hem: '#4f5e35', sleeveTop: '#5f7040', sleeveBot: '#5f7040', cuff: '#4f5e35', open: true, inner: '#c9c0a0', zip: '#3c4628', pockets: '#56663a' },
    legs: { type: 'pants', color: '#3d4a5e', cuff: '#33404f' }, shoes: { type: 'boot', main: '#2e3a2a', light: '#3a4a36', accent: '#222', sole: '#151515' }, extras: ['rod'] }),
  npc_tourist: npc({ girl: true, skin: '#f5d0b0', eyes: '#2f6fc0', brow: '#6b4a2a', hair: { style: 'ponytail', base: '#c98f3e', tip: '#f0c878' }, head: { type: 'visor', color: '#ff8fc8' },
    jacket: { top: '#ff8fc8', bottom: '#ff8fc8', hem: '#e46fa8', sleeveTop: '#ff8fc8', sleeveBot: '#f5d0b0', cuff: '#e46fa8', open: false, zip: '#ffffff', short: true },
    legs: { type: 'shorts', color: '#3d6fb0', cuff: '#33609c', socks: '#ffffff' }, shoes: { type: 'sneaker', main: '#ffffff', light: '#ffffff', accent: '#ff8fc8', sole: '#e8e8e8' },
    pack: { type: 'pack', color: '#e8a33d', dark: '#c4862c' } }),
  npc_kid: npc({ scale: 0.72, skin: '#f3cfae', eyes: '#3a2a1c', hair: { style: 'short', base: '#2b1d14', tip: '#3e2a1c' }, head: { type: 'cap', front: '#ffffff', back: '#e3350d', visor: '#e3350d', logo: 'pokeball', button: '#e3350d', strap: '#e3350d' },
    jacket: { top: '#3d7fd0', bottom: '#3d7fd0', hem: '#2f66aa', sleeveTop: '#3d7fd0', sleeveBot: '#f3cfae', cuff: '#2f66aa', open: false, zip: '#ffffff', short: true },
    legs: { type: 'shorts', color: '#e8a33d', cuff: '#c4862c', socks: '#ffffff' }, shoes: { type: 'sneaker', main: '#e3350d', light: '#ffffff', accent: '#ffffff', sole: '#eeeeee' } }),
});

/* ---------- Visage (yeux d'anime peints) ---------- */
function faceTexture(d) {
  return canvasTex(512, 256, (g, W, H) => {
    g.clearRect(0, 0, W, H);
    for (const s of [-1, 1]) {
      const cx = W / 2 + s * 104, cy = 126, E = 1.22;   // grands yeux d'anime
      // sourcils
      g.strokeStyle = d.brow; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx - s * 56, cy - 92); g.quadraticCurveTo(cx - s * 6, cy - 108, cx + s * 52, cy - 84); g.stroke();
      // blanc de l'œil
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx, cy, 42 * E, 52 * E, 0, 0, TAU); g.fill();
      // iris en dégradé (sombre en haut, lumineux en bas) + reflet coloré
      const ir = g.createLinearGradient(0, cy - 52 * E, 0, cy + 52 * E); ir.addColorStop(0, '#000000'); ir.addColorStop(0.32, d.eyes); ir.addColorStop(1, new THREE.Color(d.eyes).offsetHSL(0, 0.05, 0.28).getStyle());
      g.fillStyle = ir; g.beginPath(); g.ellipse(cx - s * 4, cy + 6, 32 * E, 46 * E, 0, 0, TAU); g.fill();
      g.strokeStyle = 'rgba(0,0,0,0.55)'; g.lineWidth = 4; g.beginPath(); g.ellipse(cx - s * 4, cy + 6, 32 * E, 46 * E, 0, 0, TAU); g.stroke();
      g.fillStyle = '#0a0a0e'; g.beginPath(); g.ellipse(cx - s * 4, cy + 10, 15 * E, 24 * E, 0, 0, TAU); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.ellipse(cx - s * 4, cy + 36 * E, 20 * E, 9 * E, 0, 0, TAU); g.fill();
      g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(cx - 14, cy - 16, 13 * E, 16 * E, -0.3, 0, TAU); g.fill(); g.beginPath(); g.arc(cx + 12, cy + 26, 6 * E, 0, TAU); g.fill();
      // paupière supérieure épaisse + cils
      g.strokeStyle = '#141418'; g.lineWidth = d.girl ? 16 : 13; g.beginPath(); g.ellipse(cx, cy + 3, 45 * E, 55 * E, 0, Math.PI * 1.06, Math.PI * 1.94); g.stroke();
      if (d.girl) { g.lineWidth = 8; g.beginPath(); g.moveTo(cx + s * 52, cy - 26); g.lineTo(cx + s * 74, cy - 46); g.stroke(); g.beginPath(); g.moveTo(cx + s * 50, cy - 10); g.lineTo(cx + s * 72, cy - 18); g.stroke(); }
      g.strokeStyle = 'rgba(20,20,24,0.5)'; g.lineWidth = 4; g.beginPath(); g.ellipse(cx, cy, 42 * E, 52 * E, 0, Math.PI * 0.22, Math.PI * 0.78); g.stroke();
      // joues roses (tous les personnages, plus marquées pour les filles)
      g.fillStyle = d.girl ? 'rgba(255,110,130,0.32)' : 'rgba(255,120,110,0.18)'; g.beginPath(); g.ellipse(cx + s * 18, cy + 84, 34, 14, 0, 0, TAU); g.fill();
    }
    // bouche
    // petit nez (ombre)
    g.fillStyle = 'rgba(160,80,60,0.35)'; g.beginPath(); g.ellipse(W / 2 + 6, 196, 7, 4, 0, 0, TAU); g.fill();
    const my = 230;
    if (d.mouth === 'grin') { g.fillStyle = '#7a2a2a'; g.beginPath(); g.moveTo(W / 2 - 30, my - 8); g.quadraticCurveTo(W / 2, my + 26, W / 2 + 30, my - 8); g.closePath(); g.fill(); g.fillStyle = '#ffffff'; g.fillRect(W / 2 - 22, my - 7, 44, 7); }
    else { g.strokeStyle = '#7a3a30'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(W / 2 - 22, my - 4); g.quadraticCurveTo(W / 2 + 2, my + 12, W / 2 + 24, my - 6); g.stroke(); }
  });
}
/* Couronne de casquette (panneau avant + logo) */
function capTexture(h) {
  return canvasTex(1024, 256, (g, W, H) => {
    g.fillStyle = h.back; g.fillRect(0, 0, W, H);
    const cx = W * 0.25;
    g.fillStyle = h.front; g.beginPath(); g.moveTo(cx - 175, H); g.quadraticCurveTo(cx - 150, 40, cx, 0); g.quadraticCurveTo(cx + 150, 40, cx + 175, H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(0,0,0,0.18)'; g.lineWidth = 4; for (const x of [cx - 175, cx + 175, cx + 512 * 0.5, cx + 512 * 0.5 + 256]) { g.beginPath(); g.moveTo(x % W, H); g.lineTo(cx + (x > cx ? 1 : -1) * 4, 0); g.stroke(); }
    if (h.logo) {
      const ly = H * 0.62, r = 54, top = h.logo === 'pink' ? '#ef86b4' : '#e3350d';
      g.fillStyle = top; g.beginPath(); g.arc(cx, ly, r, Math.PI, 0); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(cx, ly, r, 0, Math.PI); g.fill();
      g.fillStyle = '#1d1d22'; g.fillRect(cx - r, ly - 6, 2 * r, 12); g.lineWidth = 7; g.strokeStyle = '#1d1d22'; g.beginPath(); g.arc(cx, ly, r, 0, TAU); g.stroke();
      g.beginPath(); g.arc(cx, ly, 17, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, ly, 10, 0, TAU); g.fill();
    }
  });
}
function pokeball(parent, x, y, z, r = 0.085) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  mk(g, GC('hb1', () => new THREE.SphereGeometry(1, 24, 12, 0, TAU, 0, Math.PI / 2)), shiny('#e3350d'), 0, 0, 0, 0, 0, 0, r);
  mk(g, GC('hb2', () => new THREE.SphereGeometry(1, 24, 12, 0, TAU, Math.PI / 2, Math.PI / 2)), shiny('#f6f6f6'), 0, 0, 0, 0, 0, 0, r);
  mk(g, cyl(1.02, 1.02, 0.16, true), MAT('std', '#1d1d22'), 0, 0, 0, 0, 0, 0, r);
  mk(g, cyl(0.32, 0.32, 0.1), shiny('#f6f6f6'), 0, 0, r, Math.PI / 2, 0, 0, r, r, r);
  return g;
}

/* ---------- Cheveux ---------- */
const R = 0.34;   // rayon de la tête
function hair(head, h, hasHat, seed) {
  const r = rnd(seed), hm = MAT('hair', '#fff'), parts = [];
  const solid = (geo) => parts.push(paint(geo, h.base, h.tip, 0.05, 0.4));
  // calotte + arrière
  solid(new THREE.SphereGeometry(R * 1.06, 40, 20, 0, TAU, 0, 1.28));
  const backTo = h.style === 'bob' ? 2.28 : h.style === 'braids' || h.style === 'ponytail' ? 1.95 : 1.85;
  const open = h.style === 'bob' ? 0.78 : 0.92;
  solid(new THREE.SphereGeometry(R * (h.style === 'bob' ? 1.1 : 1.05), 40, 20, Math.PI / 2 + open, TAU - open * 2, 1.0, backTo - 1.0));
  const spike = (th, ph, len, rad, down, fwd = 0) => {
    const n = sphDir(th, ph), d = n.clone().lerp(new THREE.Vector3(0, -1, fwd), down).normalize();
    const g = paint(new THREE.ConeGeometry(rad, len, 10, 3).translate(0, len / 2, 0), h.base, h.tip, len * 0.35, len);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); g.translate(n.x * R * 0.96, n.y * R * 0.96, n.z * R * 0.96); parts.push(g);
  };
  if (h.style === 'spiky') {
    const n = h.messy ? 20 : 16;
    for (let i = 0; i < n; i++) { const ph = Math.PI / 2 + 0.95 + i / (n - 1) * (TAU - 1.9); spike(1.35 + r() * 0.35, ph, 0.22 + r() * 0.14, 0.07 + r() * 0.025, 0.45 + r() * 0.15); }
    for (let i = 0; i < 6; i++) spike(0.9 + r() * 0.08, Math.PI / 2 + (i / 5 - 0.5) * 1.15, 0.16 + r() * 0.05, 0.075, 0.62, 0.3);
    for (const s of [-1, 1]) spike(1.5, Math.PI / 2 + s * 1.08, 0.24, 0.065, 0.85);
    if (!hasHat || h.top) for (let i = 0; i < (h.messy ? 14 : 9); i++) spike(0.25 + r() * 0.8, r() * TAU, 0.18 + r() * 0.16, 0.08, 0.05 + r() * 0.2);
    if (h.front) for (let i = 0; i < 4; i++) spike(0.9, Math.PI / 2 + (i / 3 - 0.5) * 0.8, 0.26, 0.08, 0.5, 0.6);
  } else if (h.style === 'wavy') {
    for (let i = 0; i < 26; i++) { const th = 0.2 + r() * 1.45, ph = r() * TAU; if (th > 1.0 && Math.abs(((ph - Math.PI / 2 + Math.PI) % TAU) - Math.PI) < 0.75) continue; const n = sphDir(th, ph), g = paint(new THREE.SphereGeometry(0.1 + r() * 0.05, 14, 10), h.base, h.tip, -0.1, 0.12); g.scale(1, 0.8, 1); g.translate(n.x * R * 1.02, n.y * R * 1.02, n.z * R * 1.02); parts.push(g); }
    for (let i = 0; i < 5; i++) spike(1.0 + r() * 0.15, Math.PI / 2 + (i / 4 - 0.5) * 1.1, 0.22, 0.09, 0.6, 0.4);
  } else if (h.style === 'ponytail') {
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.22, -0.28), new THREE.Vector3(0, 0.36, -0.5), new THREE.Vector3(0.02, 0.12, -0.66), new THREE.Vector3(0.05, -0.32, -0.62), new THREE.Vector3(0.1, -0.62, -0.5)]);
    const tube = new THREE.TubeGeometry(curve, 30, 1, 12, false), p = tube.attributes.position, nrm = tube.attributes.normal;
    for (let i = 0; i <= 30; i++) { const c = curve.getPointAt(i / 30), rr = 0.07 + Math.sin(Math.PI * Math.min(1, i / 30 * 1.3)) * 0.09 * (1 - i / 45); for (let j = 0; j <= 12; j++) { const k = i * 13 + j; p.setXYZ(k, c.x + nrm.getX(k) * rr, c.y + nrm.getY(k) * rr, c.z + nrm.getZ(k) * rr); } }
    tube.computeVertexNormals(); parts.push(paint(tube, h.base, h.tip, -0.6, 0.3));
    for (const s of [-1, 1]) spike(1.2, Math.PI / 2 + s * 0.62, 0.42, 0.06, 0.92);
    for (let i = 0; i < 4; i++) spike(1.08, Math.PI / 2 + (i / 3 - 0.5) * 0.9, 0.2, 0.07, 0.75, 0.3);
  } else if (h.style === 'braids') {
    for (const s of [-1, 1]) for (let k = 0; k < 7; k++) { const g = paint(new THREE.SphereGeometry(0.075 - k * 0.004, 14, 10), h.base, h.tip, -0.05, 0.05); g.scale(1, 1.25, 1); g.translate(s * (0.3 - k * 0.012), -0.18 - k * 0.095, 0.06 + k * 0.035); parts.push(g); }
    for (let i = 0; i < 6; i++) spike(1.12, Math.PI / 2 + (i / 5 - 0.5) * 1.1, 0.2, 0.075, 0.7, 0.3);
  } else if (h.style === 'bob') {
    const bang = paint(new THREE.SphereGeometry(R * 1.08, 40, 20, Math.PI / 2 - 0.85, 1.7, 0, 1.4), h.base, h.tip, 0.1, 0.4); parts.push(bang);
    for (const s of [-1, 1]) spike(1.45, Math.PI / 2 + s * 0.82, 0.34, 0.07, 0.95);
  } else if (h.style === 'short') {   // coupe courte (habitants du port)
    for (let i = 0; i < 10; i++) spike(1.2 + r() * 0.3, Math.PI / 2 + 1.0 + i / 9 * (TAU - 2.0), 0.12, 0.08, 0.7);
    for (let i = 0; i < 5; i++) spike(0.95, Math.PI / 2 + (i / 4 - 0.5) * 1.0, 0.12, 0.08, 0.6, 0.3);
  }
  const m = new THREE.Mesh(mergeGeometries(parts), hm); m.castShadow = true; m.receiveShadow = true; head.add(m);
  if (h.clip) mk(head, rbox(0.1, 0.035, 0.03, 0.012), MAT('neon', h.clip), 0.24, 0.13, 0.25, 0, 0.8, 0.5);
}

/* ---------- Couvre-chefs ---------- */
function headwear(head, w) {
  if (w.type === 'cap' || w.type === 'capBack') {
    const g = new THREE.Group(); head.add(g); if (w.type === 'capBack') g.rotation.y = Math.PI;
    const crownMat = new THREE.MeshPhysicalMaterial({ map: capTexture(w), roughness: 0.75, sheen: 0.5, sheenRoughness: 0.6 });
    mk(g, GC('crown', () => new THREE.SphereGeometry(0.385, 48, 24, 0, TAU, 0, Math.PI / 2)), crownMat, 0, 0.1, -0.01, -0.12, 0, 0, 1, 0.74, 1.06);
    mk(g, GC('visor', () => new THREE.CylinderGeometry(0.33, 0.33, 0.035, 40, 1, false, -Math.PI / 2, Math.PI)), cloth(w.visor), 0, 0.115, 0.22, 0.16, 0, 0, 1, 1, 1.25);
    mk(g, SPH, cloth(w.button), 0, 0.385, -0.05, 0, 0, 0, 0.04, 0.025, 0.04);
    mk(g, rbox(0.2, 0.07, 0.04, 0.02), cloth(w.strap), 0, 0.16, -0.39, 0.25);
  } else if (w.type === 'visor') {
    mk(head, torus(0.355, 0.045), cloth(w.color), 0, 0.13, 0, Math.PI / 2 - 0.12, 0, 0, 1, 1.06, 1);
    mk(head, GC('visor', () => new THREE.CylinderGeometry(0.33, 0.33, 0.035, 40, 1, false, -Math.PI / 2, Math.PI)), shiny(w.color), 0, 0.15, 0.22, 0.2, 0, 0, 1, 1, 1.25);
  } else if (w.type === 'bandana') {
    mk(head, torus(0.36, 0.05), cloth(w.color), 0, 0.14, 0, Math.PI / 2 - 0.1, 0, 0, 1, 1.06, 1);
    for (const s of [-1, 1]) mk(head, GC('knot', () => new THREE.ConeGeometry(0.07, 0.3, 12).translate(0, -0.15, 0)), cloth(w.color), s * 0.07, 0.12, -0.38, -0.6, 0, s * 0.5, 1, 1, 0.35);
  } else if (w.type === 'bucket') {
    mk(head, cyl(0.31, 0.38, 0.3), cloth(w.color), 0, 0.3, -0.01);
    mk(head, SPH, cloth(w.color), 0, 0.45, -0.01, 0, 0, 0, 0.31, 0.06, 0.31);
    mk(head, cyl(0.39, 0.39, 0.07, true), cloth(w.band), 0, 0.2, -0.01);
    mk(head, GC('brim', () => new THREE.CylinderGeometry(0.4, 0.58, 0.1, 48, 1, true)), MAT('cloth', w.color, { side: THREE.DoubleSide }), 0, 0.13, 0);
    [['#e3350d', -0.15], ['#2f8f86', 0.02], ['#f0c040', 0.16]].forEach(([c, x]) => mk(head, cyl(0.045, 0.045, 0.02), shiny(c), x, 0.3, 0.33, Math.PI / 2 - 0.25, 0, 0));
  } else if (w.type === 'headphones') {
    mk(head, torus(0.39, 0.035, Math.PI), shiny(w.color), 0, 0.02, -0.02, 0, 0, 0, 1, 1.05, 1);
    for (const s of [-1, 1]) { mk(head, cyl(0.12, 0.12, 0.1), shiny(w.color), s * 0.37, 0.0, -0.02, 0, 0, Math.PI / 2); mk(head, torus(0.085, 0.018), MAT('neon', w.ring), s * 0.425, 0.0, -0.02, 0, Math.PI / 2, 0); }
  } else if (w.type === 'sailor') {   // bachi de marin
    mk(head, cyl(0.37, 0.34, 0.14), cloth(w.color || '#f6f7f9'), 0, 0.24, 0, -0.1);
    mk(head, cyl(0.345, 0.345, 0.05, true), cloth(w.band || '#24365c'), 0, 0.19, 0.01, -0.1);
    mk(head, SPH, cloth(w.pompon || '#e3350d'), 0, 0.33, -0.02, 0, 0, 0, 0.06);
  } else if (w.type === 'nurse') {
    mk(head, rbox(0.34, 0.14, 0.2, 0.05), cloth('#ffffff'), 0, 0.33, 0.05, -0.3);
    mk(head, rbox(0.1, 0.03, 0.01, 0.005), cloth('#e3350d'), 0, 0.36, 0.155, -0.3); mk(head, rbox(0.03, 0.1, 0.01, 0.005), cloth('#e3350d'), 0, 0.36, 0.155, -0.3);
  }
}
function faceExtras(head, d) {
  const ex = d.face || [];
  if (ex.includes('mustache')) for (const s of [-1, 1]) mk(head, SPH, MAT('hair', '#fff', { vertexColors: false, color: d.beard || '#3a2a1c' }), s * 0.065, -0.12, 0.31, 0, 0, s * 0.35, 0.08, 0.03, 0.035);
  if (ex.includes('beard')) mk(head, SPH, MAT('hair', '#fff', { vertexColors: false, color: d.beard || '#3a2a1c' }), 0, -0.2, 0.12, 0, 0, 0, 0.3, 0.2, 0.25);
  if (ex.includes('glasses')) { for (const s of [-1, 1]) mk(head, torus(0.075, 0.012), MAT('metal', '#2a2a2e'), s * 0.1, 0.0, 0.33); mk(head, cyl(0.008, 0.008, 0.06), MAT('metal', '#2a2a2e'), 0, 0.0, 0.34, 0, 0, Math.PI / 2); }
}

/* ---------- Construction complète ---------- */
/* ---------- Personnalisation : on remplace les couleurs d'origine par celles choisies ---------- */
const shade = (c, l) => new THREE.Color(c).offsetHSL(0, 0, l).getHexString().replace(/^/, '#');
export function applyLook(base, look) {
  const d = structuredClone(base); if (!look) return d;
  const J = d.jacket, L = d.legs, S = d.shoes, Hd = d.head, map = new Map();
  const put = (from, to) => { if (from && to) map.set(from.toLowerCase(), to); };
  if (look.top) { put(J.top, look.top); put(J.sleeveTop, look.top); put(J.hem, J.hem === J.top ? look.top : null); put(J.pockets, shade(look.top, -0.05)); }
  if (look.accent) { const acc = J.bottom !== J.top ? J.bottom : (J.cuff || J.hem); put(acc, look.accent); if (J.patch && J.patch !== J.top) put(J.patch, look.accent); }
  if (look.legs) { put(L.color, look.legs); put(L.cuff, shade(look.legs, -0.05)); }
  if (look.shoes) { put(S.main, look.shoes); put(S.light, shade(look.shoes, 0.1)); }
  if (look.hat && Hd) { const hc = Hd.back || Hd.color; put(hc, look.hat); if (Hd.band) put(Hd.band, shade(look.hat, -0.1)); }
  const walk = o => { for (const k in o) { const v = o[k]; if (typeof v === 'string' && v[0] === '#' && map.has(v.toLowerCase())) o[k] = map.get(v.toLowerCase()); else if (v && typeof v === 'object') walk(v); } };
  for (const k of ['jacket', 'legs', 'shoes', 'head', 'pack']) if (d[k]) walk(d[k]);
  if (look.hat && Hd && Hd.visor && !map.has(Hd.visor.toLowerCase())) Hd.visor = look.hat;
  if (look.skin) d.skin = look.skin;
  if (look.eyes) d.eyes = look.eyes;
  if (look.hair) { d.hair = { ...d.hair, base: look.hair, tip: shade(look.hair, 0.12) }; d.brow = shade(look.hair, -0.08); }
  if (look.noHat) d.head = null;
  return d;
}
const OLD_IDS = { dresseur3d: 'pokeball', dresseuse3d: 'urban', modele3d: 'pokeball' };
export function buildTrainerModel(id, look) {
  id = OLD_IDS[id] || id;
  const d = applyLook(TRAINER_DEFS[id] || TRAINER_DEFS.pokeball, look), J = d.jacket, L = d.legs, S = d.shoes;
  const root = new THREE.Group(), g = new THREE.Group(); root.add(g);
  const skin = MAT('skin', d.skin), girl = !!d.girl;
  if (girl) g.scale.setScalar(0.96);
  /* --- jambes --- */
  const leg = (side) => {
    const pv = new THREE.Group(); pv.position.set(side * 0.16, 1.12, 0); g.add(pv);
    const baggy = L.baggy ? 1.12 : L.slim ? 0.9 : 1;
    if (L.type === 'pants') {
      mk(pv, capsule(0.16 * baggy, 0.34), cloth(L.color), 0, -0.3, 0);
      mk(pv, capsule(0.14 * baggy, 0.34), cloth(L.color), 0, -0.72, 0.01);
      mk(pv, cyl(0.12, 0.12, 0.1), cloth(L.cuff), 0, -0.92, 0.01);
      if (L.cargo) mk(pv, rbox(0.07, 0.2, 0.18, 0.03), cloth(L.color), side * 0.17 * baggy, -0.45, 0.01);
      if (L.straps) mk(pv, rbox(0.03, 0.03, 0.3, 0.01), cloth(L.straps), side * 0.12, -0.55, 0.05, 0, 0, 0.3);
      if (L.neon) mk(pv, rbox(0.018, 0.75, 0.018, 0.008), MAT('neon', L.neon), side * 0.155 * baggy, -0.5, 0.02);
    } else {
      mk(pv, cyl(0.19, 0.17, 0.3), cloth(L.color), 0, -0.12, 0);
      if (L.cuff) mk(pv, cyl(0.175, 0.175, 0.05), cloth(L.cuff), 0, -0.27, 0);
      if (L.stripe) mk(pv, rbox(0.02, 0.28, 0.06, 0.01), cloth(L.stripe), side * 0.185, -0.12, 0);
      if (L.cargo) mk(pv, rbox(0.06, 0.12, 0.14, 0.025), cloth(L.color), side * 0.19, -0.16, 0.01);
      mk(pv, capsule(0.135, 0.3), L.under ? cloth(L.under) : skin, 0, -0.42, 0);
      mk(pv, capsule(0.12, 0.32), L.underLen === 'knee' ? cloth(L.under) : skin, 0, -0.74, 0.01);
      if (L.socks) mk(pv, cyl(L.sockHigh ? 0.142 : 0.125, 0.122, L.sockHigh ? 0.6 : 0.24), cloth(L.socks), 0, L.sockHigh ? -0.65 : -0.86, 0.01);
      if (L.sockBand) for (const y of [-0.39, -0.45]) mk(pv, cyl(0.146, 0.146, 0.025), cloth(L.sockBand), 0, y, 0);
    }
    // chaussures
    const boot = S.type === 'boot';
    mk(pv, rbox(0.27, 0.07, 0.46, 0.03), MAT('std', S.sole), 0, -1.08, 0.07);
    mk(pv, rbox(0.25, 0.17, 0.42, 0.08), shiny(S.main), 0, -0.98, 0.07);
    mk(pv, rbox(0.15, 0.06, 0.2, 0.025), shiny(S.light), 0, -0.9, 0.16);
    if (S.type === 'high' || boot) { mk(pv, cyl(0.145, 0.15, boot ? 0.26 : 0.2), shiny(S.main), 0, -0.86, 0.02); mk(pv, cyl(0.15, 0.15, 0.06), shiny(S.accent), 0, boot ? -0.72 : -0.76, 0.02); }
    else mk(pv, rbox(0.255, 0.05, 0.3, 0.02), shiny(S.accent), 0, -1.0, 0.03);
    mk(pv, rbox(0.03, 0.1, 0.36, 0.015), shiny(S.light), side * 0.125, -0.99, 0.06);
    return pv;
  };
  const hipL = leg(-1), hipR = leg(1);
  /* --- buste --- */
  const prof = (scale) => [[0.31, 1.06], [0.34, 1.22], [0.35, 1.42], [0.375, 1.6], [0.43, 1.84], [0.4, 2.0], [0.16, 2.09]].map(([r, y]) => new THREE.Vector2(r * scale, y));
  const torsoGeo = (y0, y1, sc) => { const pts = prof(sc).filter(p => p.y >= y0 - 0.001 && p.y <= y1 + 0.001); return new THREE.LatheGeometry(pts, 36, Math.PI); };
  const sc = girl ? 0.9 : 1, body = new THREE.Group(); body.scale.z = 0.74; g.add(body);
  const lowerCol = J.crop ? (J.inner || '#1d1d22') : J.bottom;
  mk(body, GC('tl' + sc, () => torsoGeo(1.06, 1.42, sc)), cloth(lowerCol));
  mk(body, GC('tm' + sc, () => torsoGeo(1.42, 1.6, sc)), cloth(J.crop ? J.top : J.bottom));
  mk(body, GC('tu' + sc, () => torsoGeo(1.6, 2.09, sc)), cloth(J.top));
  if (J.crop && girl) mk(body, cyl(0.34 * sc, 0.33 * sc, 0.08), skin, 0, 1.36, 0);
  mk(body, cyl(0.345 * sc, 0.35 * sc, 0.1), cloth(J.hem), 0, J.crop ? 1.44 : 1.1, 0);
  if (J.sides) for (const s of [-1, 1]) mk(body, rbox(0.06, 0.8, 0.34, 0.03), cloth(J.sides), s * 0.35 * sc, 1.52, 0);
  const fz = 0.375 * sc;   // avant du buste (avant l'aplatissement)
  if (J.open) {
    mk(body, rbox(0.26, J.crop ? 0.42 : 0.78, 0.06, 0.03), cloth(J.inner), 0, J.crop ? 1.82 : 1.62, fz - 0.01);
    for (const s of [-1, 1]) { mk(body, rbox(0.06, J.crop ? 0.46 : 0.86, 0.08, 0.025), cloth(J.top), s * 0.155, J.crop ? 1.8 : 1.6, fz); mk(body, rbox(0.012, J.crop ? 0.44 : 0.84, 0.09, 0.005), MAT('metal', J.zip), s * 0.128, J.crop ? 1.8 : 1.6, fz + 0.005); }
    if (J.strings) for (const s of [-1, 1]) mk(body, cyl(0.012, 0.012, 0.3), MAT('std', J.strings), s * 0.06, 1.86, fz + 0.04);
  } else {
    mk(body, rbox(0.016, 0.88, 0.04, 0.008), MAT('metal', J.zip), 0, 1.6, fz - 0.01);
    mk(body, cyl(0.16, 0.2, 0.12), cloth(J.top), 0, 2.07, 0);
  }
  if (J.neon) { for (const s of [-1, 1]) mk(body, rbox(0.016, 0.6, 0.016, 0.008), MAT('neon', J.neon), s * 0.2, 1.65, fz - 0.02, 0, 0, s * 0.15); mk(body, rbox(0.5, 0.016, 0.016, 0.008), MAT('neon', J.neon), 0, 1.44, fz - 0.03); }
  if (J.pockets) for (const s of [-1, 1]) mk(body, rbox(0.12, 0.012, 0.04, 0.005), cloth(J.pockets), s * 0.22, 1.3, fz - 0.04, 0, 0, s * 0.5);
  if (J.hood) { mk(g, torus(0.145, 0.05), cloth(J.hood), 0, 2.05, -0.03, Math.PI / 2 + 0.25, 0, 0, 1, 1.1, 1); mk(g, SPH, cloth(J.hood), 0, 1.98, -0.25, 0.3, 0, 0, 0.26, 0.17, 0.12); }
  mk(g, cyl(0.085, 0.095, 0.18), skin, 0, 2.12, 0);
  /* --- bras --- */
  const arm = (side) => {
    const pv = new THREE.Group(); pv.position.set(side * 0.47 * sc, 1.92, 0); pv.rotation.z = side * 0.1; g.add(pv);
    mk(pv, SPH, cloth(J.sleeveTop), 0, -0.02, 0, 0, 0, 0, 0.16, 0.15, 0.15);
    if (J.short) {
      mk(pv, capsule(0.13, 0.14), cloth(J.sleeveTop), 0, -0.14, 0);
      mk(pv, capsule(0.085, 0.5), skin, 0, -0.5, 0);
      if (d.wristbands) mk(pv, cyl(0.095, 0.095, 0.08), cloth(d.wristbands), 0, -0.74, 0);
    } else {
      mk(pv, capsule(0.13, 0.3), cloth(J.sleeveTop), 0, -0.22, 0);
      mk(pv, capsule(0.12, 0.28), cloth(J.sleeveBot || J.sleeveTop), 0, -0.56, 0);
      if (J.cuff) mk(pv, cyl(0.11, 0.105, 0.09), cloth(J.cuff), 0, -0.76, 0);
      if (J.stripe) mk(pv, rbox(0.02, 0.5, 0.02, 0.008), cloth(J.stripe), side * 0.11, -0.4, 0);
      if (J.neon) mk(pv, rbox(0.014, 0.55, 0.014, 0.007), MAT('neon', J.neon), side * 0.105, -0.42, 0);
      if (J.patch) mk(pv, rbox(0.04, 0.14, 0.12, 0.015), cloth(J.patch), side * 0.115, -0.2, 0.02);
    }
    const hm = d.gloves ? cloth(d.gloves) : skin;
    mk(pv, SPH, skin, 0, -0.8, 0.01, 0, 0, 0, 0.07, 0.05, 0.065);                    // poignet
    mk(pv, rbox(0.15, 0.16, 0.1, 0.045), hm, 0, -0.9, 0.015, 0.08, 0, 0);            // paume
    mk(pv, capsule(0.03, 0.06), hm, -side * 0.075, -0.88, 0.05, 0.4, 0, side * 0.6); // pouce
    mk(pv, rbox(0.14, 0.07, 0.09, 0.035), hm, 0, -0.99, 0.03, 0.35, 0, 0);           // doigts repliés
    if (d.gloves) mk(pv, rbox(0.04, 0.03, 0.06, 0.01), cloth('#c9c9c9'), side * 0.06, -0.86, 0.065);
    return pv;
  };
  const armL = arm(-1), armR = arm(1);
  /* --- tête --- */
  const head = new THREE.Group(); head.position.set(0, 2.5, 0.02); head.scale.setScalar(1.12); g.add(head);   // tête un peu plus grande (style anime)
  const hm = mk(head, SPH, skin, 0, 0, 0, 0, 0, 0, R * 0.92, R, R * 0.96);
  const face = new THREE.Mesh(GC('face', () => new THREE.SphereGeometry(1.006, 48, 24, Math.PI / 2 - 0.75, 1.5, 1.0, 1.05)), new THREE.MeshStandardMaterial({ map: faceTexture(d), transparent: true, alphaTest: 0.05, roughness: 0.35, depthWrite: false }));
  face.scale.copy(hm.scale); face.renderOrder = 2; head.add(face);
  for (const s of [-1, 1]) mk(head, SPH, skin, s * R * 0.9, -0.03, 0, 0, 0, 0, 0.05, 0.08, 0.05);
  mk(head, SPH, skin, 0, -0.06, R * 0.93, 0, 0, 0, 0.025, 0.02, 0.02);
  const hasHat = d.head && ['cap', 'capBack', 'bucket'].includes(d.head.type);
  hair(head, d.hair, hasHat, id.length * 31 + 7);
  if (d.head) headwear(head, d.head);
  faceExtras(head, d);
  if (d.scale) g.scale.multiplyScalar(d.scale);
  if (L.type === 'pants' && !J.long && !J.crop) { mk(body, cyl(0.325 * sc, 0.325 * sc, 0.06, true), cloth('#2a2622'), 0, 1.1, 0); mk(body, rbox(0.09, 0.07, 0.03, 0.012), MAT('metal', '#c9b27a'), 0, 1.1, 0.33 * sc); }
  if (J.long) mk(body, cyl(0.36 * sc, 0.42 * sc, 0.5, true), MAT('cloth', J.bottom, { side: THREE.DoubleSide }), 0, 0.84, 0);
  if (J.stripes) for (let y = 1.2; y < 1.98; y += 0.13) { const rr = y < 1.6 ? lerpR(y, 1.42, 1.6, 0.35, 0.375) : lerpR(y, 1.6, 1.84, 0.375, 0.43); mk(body, cyl(rr * sc + 0.006, rr * sc + 0.006, 0.05, true), cloth(J.stripes), 0, y, 0); }
  /* --- sacs & accessoires --- */
  const P = d.pack;
  if (P) {
    const big = P.type === 'bigpack', bz = -0.35;
    mk(g, rbox(0.56, big ? 0.78 : 0.62, 0.28, 0.07), cloth(P.color), 0, big ? 1.62 : 1.62, bz);
    mk(g, rbox(0.58, 0.22, 0.31, 0.06), cloth(P.dark), 0, big ? 1.96 : 1.88, bz - 0.01, -0.12);
    mk(g, rbox(0.4, 0.26, 0.09, 0.04), cloth(P.dark), 0, 1.45, bz - 0.15);
    for (const s of [-1, 1]) { mk(g, rbox(0.05, 0.22, 0.03, 0.01), cloth(P.dark), s * 0.12, 1.78, bz - 0.16); mk(g, rbox(0.06, 0.04, 0.02, 0.01), MAT('metal', '#b8a070'), s * 0.12, 1.68, bz - 0.17); }
    for (const s of [-1, 1]) { mk(g, rbox(0.07, 0.62, 0.035, 0.015), cloth(P.dark), s * 0.19 * sc, 1.7, 0.285); mk(g, rbox(0.07, 0.035, 0.5, 0.015), cloth(P.dark), s * 0.19 * sc, 2.0, 0.0); }
    if (big) mk(g, cyl(0.12, 0.12, 0.66), cloth(P.roll), 0, 2.1, bz - 0.02, 0, 0, Math.PI / 2);
    if (P.balls) for (const s of [-1, 1]) pokeball(g, s * 0.33, 1.4, bz - 0.02);
  }
  const ex = d.extras || [];
  if (ex.includes('waistbag')) { mk(g, rbox(0.36, 0.15, 0.12, 0.05), cloth('#1d1f26'), 0.04, 1.6, 0.33, 0, 0, -0.5); pokeball(g, 0.0, 1.6, 0.4, 0.05); mk(g, rbox(0.05, 0.95, 0.03, 0.012), cloth('#1d1f26'), 0, 1.68, 0.27, 0, 0, 0.75); }
  if (ex.includes('beltballs')) { mk(g, cyl(0.35, 0.35, 0.06), cloth('#1d1d22'), 0, 1.14, 0, 0, 0, 0, 1, 1, 0.76); pokeball(g, 0.12, 1.06, 0.27, 0.08); pokeball(g, 0.27, 1.07, 0.18, 0.08); }
  if (ex.includes('neckerchief')) { mk(g, torus(0.15, 0.04), cloth('#c63a2c'), 0, 2.05, 0.02, Math.PI / 2); mk(g, GC('kerch', () => new THREE.ConeGeometry(0.14, 0.24, 3)), cloth('#c63a2c'), 0, 1.92, 0.25, Math.PI, 0, 0, 1, 1, 0.3); }
  if (ex.includes('binoculars')) { for (const s of [-1, 1]) mk(g, cyl(0.055, 0.06, 0.18), MAT('std', '#2a2a2e'), s * 0.065, 1.72, 0.34, Math.PI / 2); mk(g, rbox(0.06, 0.04, 0.08, 0.01), MAT('std', '#2a2a2e'), 0, 1.74, 0.34); }
  if (ex.includes('crossbody')) { mk(g, rbox(0.04, 1.0, 0.025, 0.01), cloth('#1d1d22'), 0, 1.55, 0.26, 0, 0, -0.62); pokeball(g, 0.34, 1.1, 0.12, 0.09); }
  if (ex.includes('apron')) { mk(g, rbox(0.56, 1.05, 0.04, 0.03), cloth(d.apron || '#f2f2f2'), 0, 1.32, 0.29); mk(g, rbox(0.04, 0.3, 0.03, 0.01), cloth(d.apron || '#f2f2f2'), 0, 1.96, 0.24); }
  if (ex.includes('rod')) { const rod = new THREE.Group(); rod.position.set(0, -0.86, 0.05); armR.add(rod); mk(rod, cyl(0.02, 0.035, 3.2), MAT('std', '#5a3d22'), 0, 1.2, 0.9, 0.6); mk(rod, cyl(0.05, 0.05, 0.08), MAT('metal', '#9aa0a8'), 0, 0.1, 0.12, Math.PI / 2); }
  if (ex.includes('beltpouch')) { mk(g, cyl(0.34, 0.34, 0.05), cloth('#2a2e3a'), 0, 1.13, 0, 0, 0, 0, 1, 1, 0.76); mk(g, rbox(0.14, 0.14, 0.08, 0.03), cloth('#2a2e3a'), 0.22, 1.05, 0.15); mk(g, rbox(0.1, 0.01, 0.01, 0.004), MAT('neon', '#2fb8ff'), 0.22, 1.08, 0.2); }
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  root.userData.char = true; root.userData.farLim = 350; addOutlines(root);   // au-delà de ~380 m : plus dessiné (quelques pixels), comme les persos 3D
  return { group: root, hipL, hipR, armL, armR, head };
}
