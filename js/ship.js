/* =====================================================================
   NAVIRES & DRESSEURS — formes lisses, matériaux réalistes
   ===================================================================== */
import { THREE, scene, G, TAU, clamp, lerp, lum, shade, roundRect, canvasTex, loadImage, glowTex, waveH, onNight, maxAniso } from './core.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BALLS, MEDAILLONS, FRESQUES } from './config.js';
import { buildTrainerModel } from './trainers.js';
import { MODEL_STYLES, buildModelShip } from './bateaux.js';

/* ---------- Matériaux ---------- */
const matCache = new Map();
export function PM(color, o = {}) {   // matériau peint (vernis)
  const key = color + JSON.stringify(o); let m = matCache.get(key);
  if (!m) { m = new THREE.MeshPhysicalMaterial(Object.assign({ color, roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25 }, o)); matCache.set(key, m); }
  return m;
}
export const lanternMat = new THREE.MeshStandardMaterial({ color: '#ffe9a8', emissive: '#ffb43a', emissiveIntensity: 0.3 });
export const lanternGlowMat = new THREE.SpriteMaterial({ map: glowTex, color: '#ffc861', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
export const bulbMats = ['#ff5a5a', '#ffd23f', '#5ad1ff', '#7dff8a', '#ff8af0'].map(c => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.3 }));
export const flameMat = new THREE.MeshStandardMaterial({ color: '#ffcf3a', emissive: '#ff6a00', emissiveIntensity: 2.5 });
onNight(n => { lanternMat.emissiveIntensity = 0.25 + 4 * n; lanternGlowMat.opacity = 0.9 * n; bulbMats.forEach(m => m.emissiveIntensity = 0.3 + 4 * n); });
const woodMat = new THREE.MeshStandardMaterial({ color: '#7a4a24', roughness: 0.7 });
const darkWood = new THREE.MeshStandardMaterial({ color: '#4a2e17', roughness: 0.8 });
export const metal = new THREE.MeshStandardMaterial({ color: '#3a3f4f', metalness: 0.8, roughness: 0.35 });
const brass = new THREE.MeshStandardMaterial({ color: '#c9a24a', metalness: 1, roughness: 0.25 });
const gold = new THREE.MeshPhysicalMaterial({ color: '#ffc93c', metalness: 1, roughness: 0.15, clearcoat: 1 });

export function mesh(geo, mat, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; return m;
}
export const gSph = new THREE.SphereGeometry(1, 32, 20), gHemi = new THREE.SphereGeometry(1, 32, 12, 0, TAU, 0, Math.PI / 2);
const gCone = new THREE.ConeGeometry(1, 1, 24).translate(0, 0.5, 0), gCyl = new THREE.CylinderGeometry(1, 1, 1, 24);
const gTorus = new THREE.TorusGeometry(1, 0.3, 14, 36), gCap = new THREE.CapsuleGeometry(0.5, 1, 8, 16);

/* =====================================================================
   COQUE LISSE
   ===================================================================== */
const HULL = [[-6.6, 2.3, 2.5, -0.5], [-5, 2.8, 2.25, -1.0], [-2, 3.1, 2.05, -1.3], [1.5, 3.05, 2.05, -1.3], [4, 2.5, 2.25, -1.1], [6, 1.5, 2.6, -0.7], [7.6, 0.45, 3.0, 0.0], [8.3, 0.05, 3.3, 0.7]];
function catmull(p0, p1, p2, p3, t) { const t2 = t * t, t3 = t2 * t; return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3); }
const SECTIONS = (() => {   // sections interpolées pour une coque bien ronde
  const out = [], n = HULL.length;
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < 4; s++) {
    const t = s / 4, P = k => HULL[clamp(k, 0, n - 1)];
    out.push([0, 1, 2, 3].map(j => catmull(P(i - 1)[j], P(i)[j], P(i + 1)[j], P(i + 2)[j], t)));
  }
  out.push(HULL[n - 1]); return out;
})();
export const hullWidthAt = z => { for (let i = 0; i < SECTIONS.length - 1; i++) if (z <= SECTIONS[i + 1][0]) return lerp(SECTIONS[i][1], SECTIONS[i + 1][1], clamp((z - SECTIONS[i][0]) / (SECTIONS[i + 1][0] - SECTIONS[i][0]), 0, 1)); return 0.05; };
export const deckYAt = z => { for (let i = 0; i < SECTIONS.length - 1; i++) if (z <= SECTIONS[i + 1][0]) return lerp(SECTIONS[i][2], SECTIONS[i + 1][2], clamp((z - SECTIONS[i][0]) / (SECTIONS[i + 1][0] - SECTIONS[i][0]), 0, 1)); return 3.3; };
const PROF = 20;
function profilePt(sec, v) { const [, w, d, k] = sec, a = (v - 0.5) * Math.PI, s = Math.sin(a); return [w * Math.sign(s) * Math.pow(Math.abs(s), 0.5), k + (d - k) * Math.pow(1 - Math.cos(a), 1.15)]; }
const gHull = (() => {
  const pos = [], uv = [], idx = [], z0 = SECTIONS[0][0], z1 = SECTIONS[SECTIONS.length - 1][0];
  SECTIONS.forEach((sec, i) => { for (let j = 0; j <= PROF; j++) { const v = j / PROF, [x, y] = profilePt(sec, v); pos.push(x, y, sec[0]); uv.push((sec[0] - z0) / (z1 - z0), 1 - Math.abs(v - 0.5) * 2); } });
  for (let i = 0; i < SECTIONS.length - 1; i++) for (let j = 0; j < PROF; j++) { const a = i * (PROF + 1) + j, b = a + PROF + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
})();
const gTransom = (() => { const sec = SECTIONS[0], pts = []; for (let j = 0; j <= PROF; j++) { const [x, y] = profilePt(sec, j / PROF); pts.push(new THREE.Vector2(x, y)); } const sh = new THREE.Shape(pts); const g = new THREE.ShapeGeometry(sh, 8); g.translate(0, 0, sec[0]); return g; })();
const gDeck = (() => {
  const pos = [], uv = [], idx = [], ins = 0.95, drop = 0.3;
  SECTIONS.forEach(([z, w, d]) => { pos.push(-w * ins, d - drop, z, w * ins, d - drop, z); uv.push(0, (z + 6.6) / 15, 1, (z + 6.6) / 15); });
  for (let i = 0; i < SECTIONS.length - 1; i++) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
})();
function railGeo(side) { const pts = SECTIONS.filter((s, i) => i < SECTIONS.length - 1).map(([z, w, d]) => new THREE.Vector3(side * w * 0.985, d + 0.05, z)); pts.push(new THREE.Vector3(0, 3.35, 8.3)); return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.12, 8, false); }
const gRails = [railGeo(-1), railGeo(1)];

/* Texture de coque avec motifs */
function hullTexture(cfg) {
  return canvasTex(1024, 256, (g, W, H) => {
    const fin = cfg.hullFinish;
    g.fillStyle = cfg.hullColor; g.fillRect(0, 0, W, H);
    if (fin === 'bois') { for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(0,0,0,${0.05 + (i % 3) * 0.03})`; g.fillRect(0, i * H / 9, W, H / 9 - 2); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, (i + 1) * H / 9 - 2, W, 2); } for (let k = 0; k < 60; k++) { g.strokeStyle = 'rgba(0,0,0,0.08)'; g.beginPath(); const y = Math.random() * H; g.moveTo(0, y); g.bezierCurveTo(W / 3, y + 6, W * 2 / 3, y - 6, W, y); g.stroke(); } }
    const T = cfg.trimColor; g.fillStyle = T; g.strokeStyle = T;
    switch (cfg.hullPattern) {
      case 'bandes': g.fillRect(0, H * 0.62, W, H * 0.07); g.fillRect(0, H * 0.48, W, H * 0.04); break;
      case 'vagues': g.lineWidth = 16; for (const y0 of [0.58, 0.44]) { g.beginPath(); for (let x = 0; x <= W; x += 8) g.lineTo(x, H * y0 + Math.sin(x / 40) * 12); g.stroke(); } break;
      case 'flammes': for (let i = 0; i < 9; i++) { const x0 = W - i * 60 - 40, y0 = H * 0.55, len = 160 + (i % 3) * 60; g.beginPath(); g.moveTo(x0 + 40, y0 - 30); g.quadraticCurveTo(x0 - len * 0.5, y0 - 50, x0 - len, y0 - 6); g.quadraticCurveTo(x0 - len * 0.4, y0 + 8, x0 + 40, y0 + 30); g.fill(); } g.fillStyle = shade(T, 0.18); for (let i = 0; i < 9; i++) { const x0 = W - i * 60 - 40, y0 = H * 0.55; g.beginPath(); g.moveTo(x0 + 30, y0 - 14); g.quadraticCurveTo(x0 - 60, y0 - 20, x0 - 110, y0); g.quadraticCurveTo(x0 - 40, y0 + 6, x0 + 30, y0 + 14); g.fill(); } break;
      case 'eclairs': g.lineWidth = 18; g.lineJoin = 'miter'; g.beginPath(); for (let x = 0, k = 0; x <= W; x += 64, k++) g.lineTo(x, H * (k % 2 ? 0.44 : 0.66)); g.stroke(); break;
      case 'etoiles': for (let i = 0; i < 34; i++) { const x = (i * 97) % W, y = H * (0.35 + ((i * 53) % 40) / 100), r = 10 + (i % 3) * 5; g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, rr = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.fill(); } break;
      case 'pokeball': for (let x = 40; x < W; x += 90) { const y = H * 0.55, r = 26; g.fillStyle = '#e3350d'; g.beginPath(); g.arc(x, y, r, Math.PI, 0); g.fill(); g.fillStyle = '#ffffff'; g.beginPath(); g.arc(x, y, r, 0, Math.PI); g.fill(); g.fillStyle = '#1d1d22'; g.fillRect(x - r, y - 3, 2 * r, 6); g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, y, 4.5, 0, TAU); g.fill(); } break;
      case 'ecailles': for (let row = 0; row < 7; row++) for (let x = (row % 2) * 24; x < W; x += 48) { const y = H * 0.3 + row * 18; g.strokeStyle = shade(cfg.hullColor, -0.12); g.lineWidth = 4; g.beginPath(); g.arc(x, y, 22, 0.1, Math.PI - 0.1); g.stroke(); } g.fillStyle = T; g.fillRect(0, H * 0.27, W, 8); break;
    }
    g.fillStyle = T; g.fillRect(0, H * 0.9, W, H * 0.1);                       // liseré du pont
    const wl = g.createLinearGradient(0, 0, 0, H * 0.3); wl.addColorStop(0, '#6e1d17'); wl.addColorStop(1, '#3b0f0c');
    g.fillStyle = wl; g.fillRect(0, 0, W, H * 0.24);                            // ligne de flottaison
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(0, H * 0.24, W, 4);
  });
}
function hullMaterial(cfg) {
  const map = hullTexture(cfg), f = cfg.hullFinish, o = { map, side: THREE.DoubleSide };
  const m = f === 'metal' ? new THREE.MeshPhysicalMaterial({ ...o, metalness: 0.7, roughness: 0.3, clearcoat: 0.5 })
    : f === 'bois' ? new THREE.MeshPhysicalMaterial({ ...o, roughness: 0.55, clearcoat: 0.5, clearcoatRoughness: 0.3 })
      : f === 'nacre' ? new THREE.MeshPhysicalMaterial({ ...o, roughness: 0.22, clearcoat: 1, iridescence: 1, iridescenceIOR: 1.5, iridescenceThicknessRange: [200, 600] })
        : new THREE.MeshPhysicalMaterial({ ...o, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.06 });
  m.userData.own = true; return m;
}
function deckTexture(color) {
  return canvasTex(512, 1024, (g, w, h) => {
    g.fillStyle = color; g.fillRect(0, 0, w, h);
    let s = 7; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    for (let i = 0; i < 10; i++) { g.fillStyle = `rgba(${r() < 0.5 ? '0,0,0' : '255,255,255'},${0.04 + r() * 0.07})`; g.fillRect(i * w / 10, 0, w / 10, h); g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(i * w / 10, 0, 3, h); let y = r() * 200; while (y < h) { g.fillRect(i * w / 10, y, w / 10, 3); y += 200 + r() * 220; } }
    for (let k = 0; k < 400; k++) { g.strokeStyle = 'rgba(0,0,0,0.05)'; g.beginPath(); const x = r() * w; g.moveTo(x, r() * h); g.lineTo(x + (r() - 0.5) * 4, r() * h); g.stroke(); }
  });
}

/* =====================================================================
   VOILES AVEC TES ILLUSTRATIONS
   ===================================================================== */
export const ART = {
  ball: BALLS.map(b => ({ id: b.id, name: b.name, img: b.img })),
  icon: MEDAILLONS, poster: FRESQUES,
};
export const artInfo = art => art && art.kind !== 'uni' ? (ART[art.kind] || []).find(a => a.id === art.id) : null;
function cloth(g, w, h, color) {
  g.fillStyle = color; g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(0,0,0,0.05)'; for (let x = 0; x < w; x += w / 9) g.fillRect(x, 0, 3, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(1, 'rgba(0,0,0,0.14)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
}
function hem(g, w, h) { g.strokeStyle = 'rgba(0,0,0,0.22)'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12); g.setLineDash([10, 8]); g.strokeStyle = 'rgba(255,255,255,0.4)'; g.lineWidth = 2; g.strokeRect(18, 18, w - 36, h - 36); g.setLineDash([]); }
function drawArt(g, w, h, art, im) {
  if (art.kind === 'poster') {
    const s = Math.max(w / im.width, h / im.height), dw = im.width * s, dh = im.height * s;
    g.drawImage(im, (w - dw) / 2, (h - dh) * 0.3, dw, dh);
    g.fillStyle = 'rgba(0,0,0,0.04)'; for (let x = 0; x < w; x += w / 9) g.fillRect(x, 0, 3, h);   // coutures par-dessus
  } else {
    const size = art.kind === 'ball' ? h * 0.86 : h * 0.8;
    if (art.kind === 'icon') { g.fillStyle = 'rgba(255,255,255,0.85)'; g.beginPath(); g.arc(w / 2, h / 2, size / 2 + 10, 0, TAU); g.fill(); }
    g.drawImage(im, (w - size) / 2, (h - size) / 2, size, size);
  }
}
/** Texture de voile ; se redessine quand l'image est chargée */
export function sailTexture(color, art, w = 1024, h = 676) {
  const info = artInfo(art);
  const tex = canvasTex(w, h, (g) => { cloth(g, w, h, color); hem(g, w, h); });
  if (info) loadImage(info.img).then(im => { const g = tex.image.getContext('2d'); cloth(g, w, h, color); drawArt(g, w, h, art, im); hem(g, w, h); tex.needsUpdate = true; }).catch(() => { });
  return tex;
}
export function flagTexture(cfg) {
  const w = 512, h = 312, art = cfg.flag, info = artInfo(art);
  const tex = canvasTex(w, h, (g) => {
    g.fillStyle = cfg.hullColor; g.fillRect(0, 0, w, h);
    g.strokeStyle = '#ffffff'; g.lineWidth = 16; const cx = w * 0.45, cy = h / 2, r = 90;
    g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(cx - r, cy); g.lineTo(cx - 26, cy); g.moveTo(cx + 26, cy); g.lineTo(cx + r, cy); g.stroke(); g.beginPath(); g.arc(cx, cy, 24, 0, TAU); g.stroke();
  });
  if (info) loadImage(info.img).then(im => { const g = tex.image.getContext('2d'); g.fillStyle = cfg.hullColor; g.fillRect(0, 0, w, h); const s = h * 0.9; if (art.kind === 'poster') { const k = Math.max(w / im.width, h / im.height); g.drawImage(im, (w - im.width * k) / 2, (h - im.height * k) * 0.3, im.width * k, im.height * k); } else g.drawImage(im, w * 0.45 - s / 2, (h - s) / 2, s, s); tex.needsUpdate = true; }).catch(() => { });
  return tex;
}
function sailGeo(W, H, b) {
  const g = new THREE.PlaneGeometry(W, H, 20, 14), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) / (W / 2), v = p.getY(i) / H + 0.5; p.setZ(i, b * (1 - 0.75 * u * u) * Math.sin(Math.PI * v)); }
  g.computeVertexNormals(); return g;
}
const SAILG = { main: sailGeo(9.4, 6.2, 1.1), top: sailGeo(6.8, 4.0, 0.7), mizMain: sailGeo(7.6, 5.0, 0.9), mizTop: sailGeo(5.4, 3.2, 0.6) };
const clothMat = (map, extra = {}) => { const m = new THREE.MeshPhysicalMaterial(Object.assign({ map, side: THREE.DoubleSide, roughness: 0.85, sheen: 0.6, sheenRoughness: 0.7, sheenColor: new THREE.Color('#ffffff') }, extra)); m.userData.own = true; return m; };

/* =====================================================================
   FIGURES DE PROUE
   ===================================================================== */
export function buildFigurehead(type) {
  const g = new THREE.Group(), add = (...a) => { const m = mesh(...a); g.add(m); return m; };
  const black = PM('#14141a', { roughness: 0.2, clearcoat: 1 }), white = PM('#ffffff');
  const eye = (x, y, z, r = 0.16, iris = black) => { add(gSph, iris, x, y, z, 0, 0, 0, r); add(gSph, white, x + Math.sign(x) * -r * 0.25, y + r * 0.35, z + r * 0.75, 0, 0, 0, r * 0.3); };
  if (type === 'pikachu') {
    const Y = PM('#ffd51f');
    add(gSph, Y, 0, 0, 0, 0, 0, 0, 1.15, 1, 1);
    for (const s of [-1, 1]) {
      const ear = new THREE.Group(); ear.position.set(s * 0.55, 0.7, -0.1); ear.rotation.set(-0.15, 0, -s * 0.42); g.add(ear);
      ear.add(mesh(gCone, Y, 0, 0, 0, 0, 0, 0, 0.3, 1.6, 0.22), mesh(gCone, black, 0, 1.05, 0, 0, 0, 0, 0.13, 0.55, 0.1));
      eye(s * 0.42, 0.2, 0.83); add(gSph, PM('#e8392f'), s * 0.78, -0.22, 0.6, 0, s * 0.6, 0, 0.26, 0.24, 0.1);
    }
    add(gSph, black, 0, 0.0, 1.0, 0, 0, 0, 0.06);
    add(new THREE.TorusGeometry(0.12, 0.035, 8, 20, Math.PI), black, -0.11, -0.2, 0.96, Math.PI, 0, 0); add(new THREE.TorusGeometry(0.12, 0.035, 8, 20, Math.PI), black, 0.11, -0.2, 0.96, Math.PI, 0, 0);
  } else if (type === 'magicarpe') {
    const O = PM('#ff6a2a'), cream = PM('#ffe0a8'), fin = PM('#ffd34d');
    add(gSph, O, 0, 0, 0, 0, 0, 0, 0.85, 1.1, 1.25);
    for (const s of [-1, 1]) {
      add(gSph, white, s * 0.6, 0.3, 0.6, 0, 0, 0, 0.34); add(gSph, black, s * 0.8, 0.33, 0.8, 0, 0, 0, 0.13);
      const wh = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.3, -0.15, 1.15), new THREE.Vector3(s * 0.8, -0.5, 1.3), new THREE.Vector3(s * 1.0, -1.2, 1.1)]), 12, 0.06, 8); add(wh, cream);
      add(gSph, cream, s * 0.85, -0.6, -0.2, 0, 0, s * 0.8, 0.12, 0.5, 0.35);
    }
    add(gTorus, cream, 0, -0.3, 1.2, 0, 0, 0, 0.3);
    add(gSph, fin, 0, 1.05, 0, 0, 0, 0, 0.1, 0.65, 0.8);
  } else if (type === 'dracaufeu') {
    const O = PM('#f2802a'), belly = PM('#ffd98a'), horn = PM('#d9622a');
    add(gSph, O, 0, 0, 0, 0, 0, 0, 0.95, 0.85, 1.0);
    add(gCap, O, 0, -0.15, 1.0, Math.PI / 2, 0, 0, 1.1, 1, 0.95);
    add(gSph, belly, 0, -0.48, 0.9, 0, 0, 0, 0.6, 0.25, 0.9);
    for (const s of [-1, 1]) {
      add(gCone, horn, s * 0.45, 0.55, -0.4, -1.0, 0, -s * 0.25, 0.18, 1.0, 0.18);
      eye(s * 0.42, 0.25, 0.75, 0.13); add(gSph, black, s * 0.15, 0.05, 1.68, 0, 0, 0, 0.05);
      add(gCone, white, s * 0.3, -0.38, 1.4, Math.PI, 0, 0, 0.07, 0.2, 0.07);
    }
    for (const [x, sc] of [[0, 1], [-0.25, 0.7], [0.25, 0.7]]) { const f = add(gCone, flameMat, x, 0.6, -0.55, -0.5, 0, 0, 0.25 * sc, 1.1 * sc, 0.25 * sc); f.castShadow = false; f.userData.flame = sc; }
  } else if (type === 'lokhlass') {
    const B = PM('#4fb3e8'), dark = PM('#2f86c2'), cream = PM('#e9f1f7'), shell = PM('#8d99ae');
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.0, -0.6), new THREE.Vector3(0, -0.4, 0.1), new THREE.Vector3(0, 0.2, 0.45), new THREE.Vector3(0, 0.6, 0.95)]), 20, 0.36, 16), B);
    add(gSph, B, 0, 0.75, 1.25, 0, 0, 0, 0.55, 0.45, 0.7); add(gSph, B, 0, 0.67, 1.8, 0, 0, 0, 0.32, 0.25, 0.35);
    add(gCone, cream, 0, 1.1, 1.25, 0.9, 0, 0, 0.13, 0.65, 0.13);
    for (const s of [-1, 1]) { add(gCone, dark, s * 0.42, 0.92, 1.05, -0.4, 0, -s * 1.0, 0.16, 0.55, 0.1); eye(s * 0.33, 0.83, 1.62, 0.08); }
    add(gHemi, shell, 0, -1.1, -0.9, 0, 0, 0, 0.9, 0.6, 0.9);
    for (const [x, z] of [[0, -0.9], [-0.45, -1.1], [0.45, -1.1]]) add(gCone, PM('#5d6778'), x, -0.6, z, 0, 0, 0, 0.14, 0.35, 0.14);
  } else if (type === 'leviator') {
    const B = PM('#2f6fd8'), cream = PM('#f3e3b0'), wht = PM('#ffffff'), red = PM('#c9302c');
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.1, -0.8), new THREE.Vector3(0, -0.3, 0), new THREE.Vector3(0, 0.3, 0.4)]), 16, 0.5, 16), B);
    add(gSph, B, 0, 0.55, 0.75, 0, 0, 0, 0.75, 0.6, 0.95);
    add(gSph, B, 0, 0.5, 1.45, -0.15, 0, 0, 0.55, 0.32, 0.6);
    const jaw = add(gSph, cream, 0, 0.12, 1.35, 0.35, 0, 0, 0.5, 0.18, 0.6);
    add(gSph, red, 0, 0.3, 1.45, 0.15, 0, 0, 0.42, 0.12, 0.5);
    for (const s of [-1, 1]) {
      add(gSph, wht, s * 0.42, 0.78, 1.25, 0, 0, s * 0.4, 0.17, 0.1, 0.12); add(gSph, black, s * 0.45, 0.78, 1.33, 0, 0, 0, 0.06);
      add(gCone, wht, s * 0.22, 0.4, 1.85, Math.PI, 0, 0, 0.06, 0.25, 0.06);
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(s * 0.4, 0.45, 1.6), new THREE.Vector3(s * 1.0, 0.6, 1.4), new THREE.Vector3(s * 1.4, 0.2, 0.9)]), 12, 0.05, 8), cream);
    }
    for (let k = 0; k < 3; k++) add(gCone, wht, 0, 0.95, 0.6 - k * 0.45, -0.7, 0, 0, 0.12, 0.9 - k * 0.15, 0.4);
  } else if (type === 'lugia') {
    const W = PM('#f4f6fb'), B = PM('#3e5f9e');
    add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -1.0, -0.8), new THREE.Vector3(0, -0.2, 0.0), new THREE.Vector3(0, 0.55, 0.5), new THREE.Vector3(0, 0.85, 1.1)]), 20, 0.33, 16), W);
    add(gSph, W, 0, 0.95, 1.35, -0.2, 0, 0, 0.42, 0.38, 0.75);
    add(gSph, W, 0, 0.82, 1.95, 0, 0, 0, 0.2, 0.17, 0.3);
    for (const s of [-1, 1]) { add(gSph, B, s * 0.3, 1.0, 1.55, 0, s * 0.4, 0, 0.13, 0.09, 0.25); add(gSph, black, s * 0.34, 1.02, 1.62, 0, 0, 0, 0.05); }
    for (let k = 0; k < 4; k++) add(gCone, B, 0, 0.6 - k * 0.45, 0.3 - k * 0.35, -1.0, 0, 0, 0.08, 0.6, 0.25);
    add(gCone, W, 0, 1.25, 1.0, -1.1, 0, 0, 0.12, 0.6, 0.12);
  } else if (type === 'evoli') {
    const Br = PM('#a86a3a'), cream = PM('#f4e1b6'), dark = PM('#6b3f22');
    add(gSph, Br, 0, 0, 0, 0, 0, 0, 1, 0.92, 0.95);
    for (const s of [-1, 1]) { const ear = new THREE.Group(); ear.position.set(s * 0.55, 0.55, -0.1); ear.rotation.set(-0.1, 0, -s * 0.6); g.add(ear); ear.add(mesh(gCone, Br, 0, 0, 0, 0, 0, 0, 0.42, 1.5, 0.18), mesh(gCone, dark, 0, 0.1, 0.06, 0, 0, 0, 0.26, 1.1, 0.06)); eye(s * 0.38, 0.12, 0.8, 0.17, PM('#3a1f12', { clearcoat: 1, roughness: 0.15 })); }
    add(gSph, black, 0, -0.12, 0.95, 0, 0, 0, 0.07);
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI + Math.PI / 2 * 0; add(gSph, cream, Math.cos(a + Math.PI) * 0.8, -0.75 + Math.sin(a) * 0.1, 0.2 + Math.sin(a) * 0.3, 0, 0, 0, 0.42, 0.35, 0.38); }
  } else if (type === 'mew') {
    const Pk = PM('#f6a5c8'), Bl = PM('#4a8fe0', { clearcoat: 1, roughness: 0.1 });
    add(gSph, Pk, 0, 0, 0, 0, 0, 0, 1, 0.92, 0.95);
    for (const s of [-1, 1]) { add(gCone, Pk, s * 0.6, 0.55, -0.1, -0.1, 0, -s * 0.5, 0.32, 0.8, 0.2); add(gSph, Bl, s * 0.36, 0.12, 0.82, 0, 0, 0, 0.2, 0.27, 0.12); add(gSph, white, s * 0.32, 0.22, 0.92, 0, 0, 0, 0.06); }
    add(new THREE.TorusGeometry(0.14, 0.03, 8, 20, Math.PI), PM('#7a3a55'), 0, -0.25, 0.92, Math.PI, 0, 0);
    const tail = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(0, -0.6, -0.6), new THREE.Vector3(0.8, -1.0, -1.2), new THREE.Vector3(1.4, 0.2, -1.0), new THREE.Vector3(1.0, 1.0, -0.6)]), 30, 0.08, 8); add(tail, Pk);
    add(gSph, Pk, 1.0, 1.05, -0.6, 0, 0, 0, 0.18);
  } else if (type === 'ectoplasma') {
    const Pu = PM('#5b3b8f'), red = PM('#ff2a4a', { emissive: '#ff0030', emissiveIntensity: 0.8 });
    add(gSph, Pu, 0, 0, 0, 0, 0, 0, 1.25, 1.0, 1.0);
    for (let k = 0; k < 7; k++) { const a = (k / 6 - 0.5) * 2.4; add(gCone, Pu, Math.sin(a) * 0.9, 0.55 + Math.cos(a) * 0.35, -0.35, -0.6, 0, -a * 0.6, 0.22, 0.75, 0.22); }
    for (const s of [-1, 1]) { add(gSph, red, s * 0.42, 0.2, 0.86, 0, 0, s * 0.5, 0.25, 0.13, 0.08); add(gSph, black, s * 0.44, 0.2, 0.92, 0, 0, 0, 0.06); add(gCone, Pu, s * 1.1, 0.75, 0, 0, 0, -s * 0.9, 0.25, 0.7, 0.25); }
    add(new THREE.CylinderGeometry(0.5, 0.5, 0.12, 32, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2), white, 0, -0.3, 0.92, 0, 0, Math.PI, 1.2, 1, 0.6);
  } else { // carapuce
    const Bl = PM('#7cc7ef'), Br = PM('#9a5a2a'), cream = PM('#f5e3a8');
    add(gSph, Bl, 0, 0, 0, 0, 0, 0, 1.05, 0.95, 1.0);
    for (const s of [-1, 1]) { add(gSph, white, s * 0.38, 0.15, 0.8, 0, 0, 0, 0.24, 0.3, 0.12); add(gSph, PM('#6b2d2a', { clearcoat: 1, roughness: 0.1 }), s * 0.36, 0.13, 0.9, 0, 0, 0, 0.13, 0.18, 0.06); add(gSph, white, s * 0.33, 0.22, 0.95, 0, 0, 0, 0.04); }
    add(new THREE.TorusGeometry(0.22, 0.035, 8, 20, Math.PI), PM('#3a2a2a'), 0, -0.25, 0.9, Math.PI, 0, 0);
    add(gTorus, Br, 0, -0.85, -0.1, Math.PI / 2, 0, 0, 1.0, 1.0, 0.9); add(gSph, cream, 0, -0.95, 0.35, 0, 0, 0, 0.7, 0.3, 0.6);
  }
  return g;
}

/* =====================================================================
   ACCESSOIRES
   ===================================================================== */
function addCannons(body) {
  const barrel = PM('#2f7fd8', { metalness: 0.5, roughness: 0.25 }), ring = PM('#bde3ff', { metalness: 0.4 }), tank = PM('#5cc8ff', { roughness: 0.1, transparent: true, opacity: 0.62 });   // (plus de « transmission » : elle forçait three.js à redessiner toute la scène une 2e fois)
  for (const s of [-1, 1]) for (const z of [-1.8, 2.6]) {
    const w = hullWidthAt(z), y = deckYAt(z) - 0.6;
    body.add(mesh(new RoundedBoxGeometry(0.7, 0.6, 0.9, 2, 0.1), metal, s * (w - 0.15), y, z));
    body.add(mesh(gCyl, barrel, s * (w + 0.55), y + 0.05, z, 0, 0, Math.PI / 2, 0.3, 1.5, 0.3));
    body.add(mesh(gTorus, ring, s * (w + 1.3), y + 0.05, z, 0, Math.PI / 2, 0, 0.34));
    body.add(mesh(gCyl, tank, s * (w - 0.9), deckYAt(z) - 0.3 + 0.5, z, 0, 0, 0, 0.45, 1.0, 0.45));
  }
}
function addBuoys(body) {
  const red = PM('#e3350d'), wht = PM('#f8f8f8'), blk = PM('#1b1b22'), arc = new THREE.TorusGeometry(0.62, 0.17, 16, 24, Math.PI);
  for (const s of [-1, 1]) for (const z of [-3.9, -0.2, 4.2]) {
    const g = new THREE.Group(); g.position.set(s * (hullWidthAt(z) + 0.2), deckYAt(z) * 0.62, z); g.rotation.y = Math.PI / 2;
    g.add(mesh(arc, red), mesh(arc, wht, 0, 0, 0, 0, 0, Math.PI), mesh(gCyl, blk, 0.62, 0, 0, 0, 0, Math.PI / 2, 0.2, 0.14, 0.2), mesh(gCyl, blk, -0.62, 0, 0, 0, 0, Math.PI / 2, 0.2, 0.14, 0.2));
    body.add(g);
  }
}
export function catenary(a, b, n, sag) { const pts = []; for (let i = 0; i <= n; i++) { const t = i / n; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(Math.PI * t) * sag, 0))); } return pts; }
function addLights(body, mastTop) {
  const lines = [[mastTop, new THREE.Vector3(0, 4.4, 11.4)], [mastTop, new THREE.Vector3(0, 4.3, -6.4)]], bulb = new THREE.SphereGeometry(0.12, 12, 8);
  lines.forEach(([a, b]) => catenary(a, b, 22, 1.2).forEach((p, i) => { const m = mesh(bulb, bulbMats[i % bulbMats.length], p.x, p.y, p.z); m.castShadow = false; body.add(m); }));
}
function addBunting(body, mastTop) {
  const cols = ['#e3350d', '#ffcb05', '#2a75bb', '#3ecf8e', '#ffffff', '#ff8af0'], tri = new THREE.BufferGeometry();
  tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.25, 0, 0, 0.25, 0, 0, 0, -0.55, 0], 3)); tri.computeVertexNormals();
  [[mastTop, new THREE.Vector3(2.6, 2.5, 7.2)], [mastTop, new THREE.Vector3(-2.6, 2.5, 7.2)], [mastTop, new THREE.Vector3(2.4, 2.6, -6.2)], [mastTop, new THREE.Vector3(-2.4, 2.6, -6.2)]].forEach(([a, b]) =>
    catenary(a, b, 16, 0.8).forEach((p, i) => { if (i % 1) return; const m = mesh(tri, PM(cols[i % cols.length], { side: THREE.DoubleSide }), p.x, p.y, p.z); m.lookAt(p.x + 1, p.y, p.z); body.add(m); }));
}
function addBarrels(body) {
  const barrel = new THREE.CylinderGeometry(0.42, 0.42, 1, 20), band = new THREE.TorusGeometry(0.43, 0.04, 6, 24);
  for (const [x, z] of [[-1.9, 4.6], [-1.5, 5.4], [1.9, -1.0]]) { const y = deckYAt(z) - 0.3 + 0.5; body.add(mesh(barrel, PM('#8a5a33', { clearcoat: 0.2 }), x, y, z)); for (const dy of [-0.3, 0.3]) body.add(mesh(band, metal, x, y + dy, z, Math.PI / 2)); }
  for (const [x, z, s] of [[1.8, 4.3, 0.8], [1.6, 5.1, 0.6], [-1.8, -0.5, 0.9]]) body.add(mesh(new RoundedBoxGeometry(s, s, s, 2, 0.06), PM('#b0804a', { clearcoat: 0.1 }), x, deckYAt(z) - 0.3 + s / 2, z, 0, 0.3, 0));
}
function addWheel(body) {
  const g = new THREE.Group(); g.position.set(0, 3.1, -2.85); body.add(g);
  g.add(mesh(new THREE.CylinderGeometry(0.18, 0.25, 1.4, 16), darkWood, 0, -0.55, 0));
  g.add(mesh(new THREE.TorusGeometry(0.75, 0.06, 10, 36), woodMat, 0, 0.3, 0.2));
  for (let k = 0; k < 8; k++) { const a = k / 8 * TAU; g.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.9, 8), woodMat, 0, 0.3, 0.2, 0, 0, a)); g.add(mesh(gSph, woodMat, Math.cos(a) * 0.95, 0.3 + Math.sin(a) * 0.95, 0.2, 0, 0, 0, 0.07)); }
  g.add(mesh(gSph, brass, 0, 0.3, 0.25, 0, 0, 0, 0.12));
}
function addPlants(body) {
  for (const [x, z] of [[-2.2, -2.4], [2.2, -2.4], [-1.2, 6.3], [1.2, 6.3]]) {
    const y = deckYAt(z) - 0.3; body.add(mesh(new THREE.CylinderGeometry(0.35, 0.25, 0.6, 20), PM('#c0623a'), x, y + 0.3, z));
    for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; body.add(mesh(gSph, PM('#3c9d3c', { roughness: 0.6, clearcoat: 0.2 }), x + Math.cos(a) * 0.35, y + 1.0, z + Math.sin(a) * 0.35, 0, -a, 0.9, 0.08, 0.55, 0.18)); }
  }
}
function addStatue(body) {
  const g = new THREE.Group(); g.position.set(0, 4.85, -4.6); body.add(g);
  g.add(mesh(new THREE.SphereGeometry(0.8, 40, 20, 0, TAU, 0, Math.PI / 2), gold), mesh(new THREE.SphereGeometry(0.8, 40, 20, 0, TAU, Math.PI / 2, Math.PI / 2), PM('#ffffff', { clearcoat: 1, roughness: 0.15 })));
  g.add(mesh(new THREE.CylinderGeometry(0.815, 0.815, 0.12, 40, 1, true), PM('#1b1b22')), mesh(gCyl, PM('#1b1b22'), 0, 0, 0.8, Math.PI / 2, 0, 0, 0.24, 0.08, 0.24), mesh(gCyl, gold, 0, 0, 0.83, Math.PI / 2, 0, 0, 0.15, 0.06, 0.15));
  g.add(mesh(new THREE.CylinderGeometry(0.5, 0.65, 0.3, 24), gold, 0, -0.9, 0));
}
function addWings(body) {
  const shape = new THREE.Shape(); shape.moveTo(0, 0); shape.bezierCurveTo(-1, 1.2, -3.5, 1.6, -5.5, 1.0); shape.lineTo(-4.4, 0.55); shape.lineTo(-5.2, 0.2); shape.lineTo(-3.8, -0.1); shape.lineTo(-4.4, -0.6); shape.bezierCurveTo(-2.5, -0.5, -1, -0.3, 0, 0);
  const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 16 });
  for (const s of [-1, 1]) { const m = mesh(geo, PM('#f4f6fb'), s * (hullWidthAt(5) + 0.08), 1.6, 5.2, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0); m.rotation.order = 'YXZ'; body.add(m); const tip = mesh(geo, PM('#3e5f9e'), s * (hullWidthAt(5) + 0.12), 1.55, 5.0, 0, s > 0 ? -Math.PI / 2 : Math.PI / 2, 0, 0.45, 0.45, 1.2); body.add(tip); }
}
function addSpyglass(body, mastZ) {
  body.add(mesh(new THREE.CylinderGeometry(1.0, 0.8, 0.8, 24, 1, true), PM('#8a5a33', { side: THREE.DoubleSide }), 0, 15.0 + 0.4, mastZ));
  body.add(mesh(new THREE.CylinderGeometry(0.85, 0.85, 0.1, 24), darkWood, 0, 15.05, mastZ));
  body.add(mesh(gCyl, brass, 0.6, 16.0, mastZ + 0.5, 1.2, 0, 0, 0.08, 1.0, 0.08));
}

/* =====================================================================
   CONSTRUCTION D'UN NAVIRE
   ===================================================================== */
export function makeLabel(title, sub, color, worldH = 3.4) {
  const W = 512, H = sub ? 168 : 104;
  const tex = canvasTex(W, H, (g) => {
    const f1 = `700 ${sub ? 54 : 58}px Fredoka, "Segoe UI", sans-serif`, f2 = `500 38px Fredoka, "Segoe UI", sans-serif`;
    g.font = f1; const tw = g.measureText(title).width; g.font = f2; const sw = sub ? g.measureText('⛵ ' + sub).width : 0;
    const bw = Math.min(W - 10, Math.max(tw, sw) + 70), x0 = (W - bw) / 2;
    roundRect(g, x0, 5, bw, H - 10, 30); g.fillStyle = 'rgba(12,18,40,0.8)'; g.fill(); g.lineWidth = 6; g.strokeStyle = color; g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = f1; g.fillText(title, W / 2, sub ? 58 : H / 2 + 3, W - 60);
    if (sub) { g.fillStyle = '#ffcb05'; g.font = f2; g.fillText('⛵ ' + sub, W / 2, 118, W - 60); }
  });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false }));
  s.scale.set(worldH * W / H, worldH, 1); s.renderOrder = 10; return s;
}
export function disposeSprite(s) { if (!s) return; s.material.map?.dispose(); s.material.dispose(); s.parent?.remove(s); }
function disposeShipParts(ship) {
  ship.body.traverse(o => {
    if (o.geometry && o.geometry.userData.own) o.geometry.dispose();
    if (o.material && o.material.userData && o.material.userData.own) { if (!o.material.userData.sharedMap) o.material.map?.dispose(); o.material.dispose(); }
  });
  for (const ch of [...ship.body.children]) ship.body.remove(ch);
  disposeSprite(ship.label); ship.label = null;
}
const rigMat = new THREE.LineBasicMaterial({ color: 0x3b2a1a, transparent: true, opacity: 0.85 });

export function buildShipParts(ship) {
  const cfg = ship.cfg, body = ship.body, DS = THREE.DoubleSide;
  disposeShipParts(ship); ship.deck = null; ship.labelY = 22;
  if (MODEL_STYLES[cfg.style]) { buildModelShip(ship); return; }   // goélette, jonque, voilier de course (bateaux.js)
  const hullMat = hullMaterial(cfg);
  body.add(mesh(gHull, hullMat), mesh(gTransom, hullMat));
  const trimM = PM(cfg.trimColor, { roughness: 0.3, clearcoat: 1 });
  gRails.forEach(r => body.add(mesh(r, trimM)));
  const deckMat = new THREE.MeshStandardMaterial({ map: deckTexture(cfg.deckColor), roughness: 0.7, side: DS }); deckMat.userData.own = true;
  body.add(mesh(gDeck, deckMat));
  // cabine
  body.add(mesh(new RoundedBoxGeometry(4.0, 1.7, 2.8, 3, 0.15), PM(shade(cfg.deckColor, -0.1), { clearcoat: 0.3 }), 0, 2.82, -4.6));
  body.add(mesh(new RoundedBoxGeometry(4.5, 0.26, 3.3, 2, 0.1), PM(cfg.hullColor, { clearcoat: 1, roughness: 0.25 }), 0, 3.78, -4.6));
  for (const sx of [-1, 1]) for (const wz of [-5.3, -3.9]) body.add(mesh(new RoundedBoxGeometry(0.08, 0.55, 0.6, 1, 0.03), lanternMat, sx * 2.01, 2.95, wz));
  body.add(mesh(new RoundedBoxGeometry(1.4, 0.55, 0.08, 1, 0.03), lanternMat, 0, 2.95, -6.01), mesh(new RoundedBoxGeometry(0.9, 1.2, 0.08, 1, 0.03), darkWood, 0, 2.6, -3.19));
  // mâts
  const two = cfg.masts === 2, MAIN = two ? 2.6 : 0.8, MIZ = -1.9, mastTop = new THREE.Vector3(0, 18.5, MAIN);
  const mastGeo = new THREE.CylinderGeometry(0.2, 0.32, 16.5, 16);
  body.add(mesh(mastGeo, woodMat, 0, 10.25, MAIN));
  body.add(mesh(gCyl, woodMat, 0, 11.6, MAIN + 0.35, 0, 0, Math.PI / 2, 0.13, 10, 0.13), mesh(gCyl, woodMat, 0, 16.3, MAIN + 0.3, 0, 0, Math.PI / 2, 0.11, 7.4, 0.11));
  body.add(mesh(new THREE.CylinderGeometry(0.12, 0.2, 4.4, 12), woodMat, 0, 4.0, 9.6, Math.PI / 2 - 0.21, 0, 0));
  const mainSail = mesh(SAILG.main, clothMat(sailTexture(cfg.sailColor, cfg.sailArt)), 0, 8.45, MAIN + 0.55);
  const topSail = mesh(SAILG.top, clothMat(sailTexture(cfg.sailColor, { kind: 'uni' }, 1024, 602)), 0, 14.2, MAIN + 0.5);
  body.add(mainSail, topSail); ship.sails = [mainSail, topSail];
  const jibG = new THREE.BufferGeometry(); jibG.userData.own = true;
  jibG.setAttribute('position', new THREE.Float32BufferAttribute([0, 15.6, MAIN + 0.8, 0, 4.4, 11.6, 0.5, 8.6, 6.4, 0, 4.4, 11.6, 0, 3.4, Math.max(4.2, MAIN + 2.4), 0.5, 8.6, 6.4, 0, 3.4, Math.max(4.2, MAIN + 2.4), 0, 15.6, MAIN + 0.8, 0.5, 8.6, 6.4], 3)); jibG.computeVertexNormals();
  body.add(mesh(jibG, PM(cfg.sailColor, { side: DS, roughness: 0.85, clearcoat: 0 })));
  const rig = [...mastTop.toArray(), 0, 4.4, 11.6, ...mastTop.toArray(), -2.1, 4.0, -6.4, ...mastTop.toArray(), 2.1, 4.0, -6.4, 0, 16.3, MAIN, -3.0, 2.1, MAIN - 0.8, 0, 16.3, MAIN, 3.0, 2.1, MAIN - 0.8, 0, 11.6, MAIN, -3.05, 2.1, MAIN - 2.3, 0, 11.6, MAIN, 3.05, 2.1, MAIN - 2.3];
  if (two) {
    body.add(mesh(new THREE.CylinderGeometry(0.17, 0.27, 12.5, 16), woodMat, 0, 8.4, MIZ));
    body.add(mesh(gCyl, woodMat, 0, 9.7, MIZ + 0.3, 0, 0, Math.PI / 2, 0.11, 8.2, 0.11), mesh(gCyl, woodMat, 0, 13.4, MIZ + 0.25, 0, 0, Math.PI / 2, 0.09, 5.8, 0.09));
    const ms = mesh(SAILG.mizMain, clothMat(sailTexture(cfg.sailColor, cfg.sailArt2 || { kind: 'uni' }, 1024, 674)), 0, 7.2, MIZ + 0.45);
    const mt = mesh(SAILG.mizTop, clothMat(sailTexture(cfg.sailColor, { kind: 'uni' }, 1024, 606)), 0, 11.8, MIZ + 0.4);
    body.add(ms, mt); ship.sails.push(ms, mt);
    rig.push(0, 14.6, MIZ, 0, 16.3, MAIN, 0, 14.6, MIZ, -2.0, 3.6, -6.3, 0, 14.6, MIZ, 2.0, 3.6, -6.3);
  }
  const rigG = new THREE.BufferGeometry(); rigG.userData.own = true; rigG.setAttribute('position', new THREE.Float32BufferAttribute(rig, 3)); body.add(new THREE.LineSegments(rigG, rigMat));
  // drapeau animé
  const flagGeo = new THREE.PlaneGeometry(2.8, 1.7, 16, 4); flagGeo.translate(1.4, 0, 0); flagGeo.userData.own = true; flagGeo.userData.base = Float32Array.from(flagGeo.attributes.position.array);
  const fm = new THREE.MeshStandardMaterial({ map: flagTexture(cfg), side: DS, roughness: 0.8 }); fm.userData.own = true;
  const flag = new THREE.Mesh(flagGeo, fm); flag.position.set(0, 17.65, MAIN); flag.rotation.y = Math.PI / 2; flag.castShadow = true; body.add(flag); ship.flag = flag;
  // figure de proue
  const fh = buildFigurehead(cfg.figurehead); fh.position.set(0, 2.0, 8.25); fh.rotation.x = 0.08; fh.scale.setScalar(0.9); body.add(fh);
  // lanternes
  for (const [lx, ly, lz] of [[-1.9, 4.5, -6.0], [1.9, 4.5, -6.0], [-0.9, 3.9, 6.2], [0.9, 3.9, 6.2]]) {
    const bottom = lz < -3 ? 3.91 : deckYAt(lz) - 0.3, hh = ly - 0.25 - bottom;
    body.add(mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 8).translate(0, 0.5, 0), metal, lx, bottom, lz, 0, 0, 0, 1, hh, 1));
    body.add(mesh(new RoundedBoxGeometry(0.3, 0.42, 0.3, 1, 0.05), lanternMat, lx, ly, lz), mesh(new THREE.ConeGeometry(0.28, 0.22, 4), metal, lx, ly + 0.32, lz, 0, Math.PI / 4));
    const gl = new THREE.Sprite(lanternGlowMat); gl.scale.setScalar(3.2); gl.position.set(lx, ly, lz); body.add(gl);
  }
  const A = cfg.accessories;
  if (A.cannons) addCannons(body);
  if (A.buoys) addBuoys(body);
  if (A.lights) addLights(body, mastTop);
  if (A.bunting) addBunting(body, mastTop);
  if (A.barrels) addBarrels(body);
  if (A.wheel) addWheel(body);
  if (A.plants) addPlants(body);
  if (A.statue) addStatue(body);
  if (A.wings) addWings(body);
  if (A.spyglass) addSpyglass(body, MAIN);
  ship.flames = []; body.traverse(o => { if (o.userData.flame) ship.flames.push(o); });
  mergeShipBody(ship);
  ship.label =makeLabel((ship.visitor ? '🌐 ' : '') + cfg.pseudo, cfg.shipName, cfg.hullColor);
  ship.label.position.set(0, 22, 0); ship.root.add(ship.label);
}
export { mergeShipBody };
/** performance : un navire compte ~170 pièces (coque, rambardes, lanternes, tonneaux, bouées…) qui ne bougent jamais
 *  les unes par rapport aux autres. On les fusionne par matériau : quelques dizaines de dessins au lieu de ~170
 *  (×2 avec le reflet de l'océan). Restent à part : voiles, drapeau et flammes (animés), sprites, cordages, transparents. */
function mergeShipBody(ship) {
  const body = ship.body, keep = new Set([...ship.sails, ship.flag, ...ship.flames]), by = new Map();
  body.updateMatrixWorld(true);
  const inv = body.matrixWorld.clone().invert();
  body.traverse(o => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || keep.has(o) || Array.isArray(o.material) || o.material.transparent) return;
    for (let q = o; q && q !== body; q = q.parent) if (keep.has(q)) return;
    const k = o.material.uuid; if (!by.has(k)) by.set(k, []); by.get(k).push(o);
  });
  for (const list of by.values()) {
    if (list.length < 2) continue;
    const geos = list.map(m => {
      const g = m.geometry.clone(); g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
      for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      if (!g.index) { const n = g.attributes.position.count, idx = new (n > 65535 ? Uint32Array : Uint16Array)(n); for (let i = 0; i < n; i++) idx[i] = i; g.setIndex(new THREE.BufferAttribute(idx, 1)); }
      g.morphAttributes = {}; g.clearGroups(); return g;
    });
    const merged = mergeGeometries(geos, false); geos.forEach(g => g.dispose());
    if (!merged) continue;
    merged.userData.own = true;
    const mm = new THREE.Mesh(merged, list[0].material); mm.castShadow = list.some(m => m.castShadow); mm.receiveShadow = true; body.add(mm);
    for (const m of list) { m.parent.remove(m); if (m.geometry.userData.own) m.geometry.dispose(); }
  }
  // groupes vidés (bouées, gouvernail, statue…)
  for (const g of [...body.children]) if (g.isGroup && !g.children.length) body.remove(g);
}
export function createShip(cfg, visitor = false) {
  const root = new THREE.Group(), body = new THREE.Group(), crew = new THREE.Group(); root.add(body, crew);
  const ship = { root, body, crew, cfg, visitor, flag: null, flames: [], sails: [], label: null, phase: Math.random() * 10 };
  buildShipParts(ship); scene.add(root); return ship;
}
export function poseShip(ship, pos, heading, dt, extraRoll) {
  const t = G.time, fx = Math.sin(heading), fz = Math.cos(heading), rx = Math.cos(heading), rz = -Math.sin(heading);
  const hc = waveH(pos.x, pos.z, t), hb = waveH(pos.x + fx * 7, pos.z + fz * 7, t), hs = waveH(pos.x - fx * 6, pos.z - fz * 6, t);
  const hr = waveH(pos.x + rx * 3, pos.z + rz * 3, t), hl = waveH(pos.x - rx * 3, pos.z - rz * 3, t);
  ship.root.position.set(pos.x, (hc + hb + hs) / 3 - 0.15, pos.z); ship.root.rotation.y = heading;
  const k = Math.min(1, dt * 4);
  ship.body.rotation.x = lerp(ship.body.rotation.x, -Math.atan2(hb - hs, 13), k);
  ship.body.rotation.z = lerp(ship.body.rotation.z, Math.atan2(hr - hl, 6) + extraRoll + Math.sin(t * 0.8 + ship.phase) * 0.012, k);
  ship.crew.rotation.x = ship.body.rotation.x; ship.crew.rotation.z = ship.body.rotation.z;
  if (ship.flag) { const fp = ship.flag.geometry.attributes.position, base = ship.flag.geometry.userData.base;
    for (let i = 0; i < fp.count; i++) { const x = base[i * 3]; fp.array[i * 3 + 2] = Math.sin(x * 2.3 - t * 7 + ship.phase) * 0.2 * x; }
    fp.needsUpdate = true; ship.flag.geometry.computeVertexNormals(); }
  for (const s of ship.sails) s.scale.z = 1 + Math.sin(t * 1.3 + ship.phase) * 0.07;
  for (const f of ship.flames) f.scale.y = 1.1 * f.userData.flame * (0.85 + Math.sin(t * 18 + f.position.x * 9) * 0.15 + Math.random() * 0.1);
}

/* =====================================================================
   DRESSEUR (modèles d'après tes planches, voir trainers.js)
   ===================================================================== */
const deckSpot = ship => { if (ship.deck) return ship.deck; const z = ship.cfg.masts === 2 ? 0.4 : 3.0; return { z, y: deckYAt(z) - 0.3 }; };   // place du dresseur sur le pont
export function buildTrainer(cfg) {
  const t = buildTrainerModel(cfg.trainer, cfg.look);
  const label = makeLabel(cfg.pseudo, null, cfg.hullColor, 0.55); label.position.y = 3.6; t.group.add(label); t.label = label;
  scene.add(t.group);
  return t;
}
export function disposeTrainer(t) { if (!t) return; disposeSprite(t.label); t.group.parent?.remove(t.group); }
/** Place le dresseur debout sur le pont (il suit le roulis du navire) */
export function seatTrainer(t, ship) {
  const s = deckSpot(ship); ship.crew.add(t.group); t.group.position.set(s.x || 0, s.y, s.z); t.group.rotation.set(0, 0, 0);
  for (const k of ['hipL', 'hipR', 'armL', 'armR']) if (t[k]) t[k].rotation.x = 0;
  if (t.setBase) t.setBase('idle');   // personnage de l'aventure : debout à la barre
  if (t.label) t.label.visible = false;
}
export function unseatTrainer(t) { scene.add(t.group); if (t.label) t.label.visible = true; }
