/* =====================================================================
   MOTEUR : rendu, ciel réaliste, océan réfléchissant, post-traitement,
   cycle jour/nuit, outils communs.
   ===================================================================== */
import * as THREE from 'three';
import { Water } from 'three/addons/objects/Water.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { CFG } from './config.js';

export { THREE };
// Un fichier (texture, modèle) n'est téléchargé qu'une fois, même s'il sert à plusieurs modèles :
// sans ce cache, chaque arbre et chaque rocher retéléchargeait ses propres textures (≈ 40 Mo de trop au démarrage).
THREE.Cache.enabled = true;

/* ---------- Outils mathématiques ---------- */
export const TAU = Math.PI * 2;
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (e0, e1, x) => { const t = clamp((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t); };
export const lerpAngle = (a, b, t) => { const d = ((b - a + Math.PI) % TAU + TAU) % TAU - Math.PI; return a + d * t; };
export const easeOutBack = x => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
export function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export function hash2(x, y) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v) * 2 - 1;
}
export function fbm(x, y, oct = 4) { let s = 0, a = 0.5, f = 1, n = 0; for (let i = 0; i < oct; i++) { s += a * vnoise(x * f + i * 17.1, y * f - i * 9.7); n += a; a *= 0.5; f *= 2.03; } return s / n; }
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3();
export function compose(x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) {
  _e.set(rx, ry, rz); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
  return new THREE.Matrix4().compose(_p, _q, _s);
}
export function lum(hex) { const c = new THREE.Color(hex); return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; }
export function shade(hex, l) { const c = new THREE.Color(hex); c.offsetHSL(0, 0, l); return '#' + c.getHexString(); }
export function roundRect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }

/* ---------- Performance : calcul des positions ----------
   three.js recalcule à CHAQUE image la matrice de chaque objet (≈ 10 000 ici : maisons, arbres, os des personnages…),
   même s'il n'a pas bougé — c'était plus d'un tiers du temps de calcul d'une image. Ici on ne recalcule un objet
   que si sa position / rotation / échelle / parent a changé, ou si son parent a bougé. Même résultat, beaucoup moins de calcul. */
{
  const P = THREE.Object3D.prototype;
  P.updateMatrixWorld = function (force) {
    if (this.matrixAutoUpdate) {
      const p = this.position, q = this.quaternion, s = this.scale; let k = this._mk;
      if (k === undefined || k[0] !== p.x || k[1] !== p.y || k[2] !== p.z || k[3] !== q._x || k[4] !== q._y || k[5] !== q._z || k[6] !== q._w || k[7] !== s.x || k[8] !== s.y || k[9] !== s.z) {
        if (k === undefined) k = this._mk = new Float64Array(10);
        k[0] = p.x; k[1] = p.y; k[2] = p.z; k[3] = q._x; k[4] = q._y; k[5] = q._z; k[6] = q._w; k[7] = s.x; k[8] = s.y; k[9] = s.z;
        this.matrix.compose(p, q, s); this.matrixWorldNeedsUpdate = true;
      }
    }
    if (this._mpar !== this.parent) { this._mpar = this.parent; this.matrixWorldNeedsUpdate = true; }   // changé de parent
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      this.matrixWorldNeedsUpdate = false; force = true;
    }
    const ch = this.children;
    for (let i = 0, l = ch.length; i < l; i++) { const c = ch[i]; if (c.matrixWorldAutoUpdate === true || force === true) c.updateMatrixWorld(force); }
  };
}

/* ---------- Rendu ---------- */
export const canvas = document.getElementById('c');
export const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.62;
export const maxAniso = renderer.capabilities.getMaxAnisotropy();
/** le navigateur dessine-t-il sans la carte graphique ? (accélération matérielle coupée : tout passe par le processeur, le jeu rame énormément) */
export const GPU = (() => {
  let name = '';
  try { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch { }
  const software = /swiftshader|llvmpipe|softpipe|software|basic render|microsoft basic/i.test(name) || location.search.includes('testgpu');
  // puce graphique intégrée au processeur (Intel UHD/Iris, AMD « Radeon Graphics ») : sur un PC portable avec une vraie carte NVIDIA/AMD, Windows met souvent le navigateur dessus
  const integrated = !software && (/intel(?!.*\barc\b)|radeon\(tm\)( \d+m)? graphics|radeon\(tm\) vega|vega \d+ graphics/i.test(name) || location.search.includes('testigpu'));
  // nom lisible : « ANGLE (NVIDIA, NVIDIA GeForce RTX 4060 Ti (0x...) Direct3D11 ...) » → « NVIDIA GeForce RTX 4060 Ti »
  const m = name.match(/^ANGLE \([^,]*, ([^,(]+?)(?: \(0x|,|\))/), short = (m ? m[1] : name).trim() || 'inconnue';
  return { name, short, software, integrated };
})();
const ACCEL_HELP = '• <b>Chrome / Edge</b> : Paramètres → Système → coche « <b>Utiliser l’accélération graphique si disponible</b> », puis relance le navigateur.<br>• <b>Firefox</b> : Paramètres → Performances → décoche « Utiliser les paramètres recommandés » puis coche « Utiliser l’accélération graphique ».';
const IGPU_HELP = 'Ton navigateur utilise la petite puce graphique du processeur au lieu de ta vraie carte graphique (NVIDIA / AMD). Pour la forcer :<br>• <b>Windows</b> : Paramètres → Système → Écran → <b>Graphiques</b> → choisis ton navigateur (Chrome, Edge, Opera, Firefox…) → <b>Hautes performances</b>, puis relance le navigateur.<br>• PC portable : branche le chargeur.';
/** bandeau d'aide en haut de l'écran (un seul à la fois) */
export function gpuBanner(html) {
  const old = document.getElementById('gpuWarn'); if (old) old.remove();
  const b = document.createElement('div'); b.id = 'gpuWarn';
  b.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:100000;max-width:min(640px,92vw);padding:14px 44px 14px 18px;border-radius:14px;background:#2a1606f2;color:#fff;font:15px/1.45 system-ui,sans-serif;box-shadow:0 6px 30px #0008;border:2px solid #ffb02e';
  b.innerHTML = html + '<button type="button" aria-label="Fermer" style="position:absolute;right:8px;top:8px;width:30px;height:30px;border:0;border-radius:8px;background:#fff2;color:#fff;font-size:18px;cursor:pointer">×</button>';
  b.querySelector('button').addEventListener('click', e => { e.stopPropagation(); b.remove(); });
  b.addEventListener('click', e => e.stopPropagation()); b.addEventListener('keydown', e => e.stopPropagation());
  document.body.appendChild(b);
}
if (GPU.software) gpuBanner('<b style="color:#ffcf5a">⚠️ Ton navigateur n’utilise pas ta carte graphique</b><br>Le jeu va être très lent. Pour l’activer :<br>' + ACCEL_HELP);
/** le jeu rame (mesuré) : on explique pourquoi, avec la carte graphique réellement utilisée par le navigateur */
export function perfHelp(fps) {
  const why = GPU.software ? 'Ton navigateur n’utilise pas ta carte graphique. Pour l’activer :<br>' + ACCEL_HELP
    : GPU.integrated ? IGPU_HELP
    : 'J’ai baissé la résolution pour que ça tourne mieux. Ce qui aide aussi :<br>• fermer les autres onglets et logiciels (surtout les vidéos, Discord en partage d’écran…) ;<br>• désactiver le mode « Économiseur d’énergie » de Chrome / Edge et de Windows ;<br>• vérifier que l’accélération graphique est activée :<br>' + ACCEL_HELP;
  gpuBanner(`<b style="color:#ffcf5a">🐢 Le jeu tourne lentement chez toi (${fps} images/s)</b><br>Carte graphique utilisée par le navigateur : <b>${GPU.short.replace(/</g, '&lt;')}</b><br>${why}<br><span style="opacity:.7;font-size:13px">📸 Une capture de ce message aide le créateur du jeu à corriger. Touche F9 : compteur d’images.</span>`);
}
/** résolution de secours quand le jeu rame : chaque appel la réduit d'un quart (minimum 45 %) */
export function lowerRes() {
  const pr = renderer.getPixelRatio(), n = Math.max(0.45, pr * 0.75); if (n >= pr - 0.01) return false;
  renderer.setPixelRatio(n); composer.setPixelRatio(n); onResize(); return true;
}

export const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x9ec3e6, 0.00016);
export const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.3, 14000);

/* État partagé entre modules */
export const G = { time: 0, night: 0, hour: 10, quality: 'ultra', uTime: { value: 0 }, wind: { value: 0 } };

/* ---------- Textures procédurales & images ---------- */
export function canvasTex(w, h, draw, srgb = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h, c);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = Math.min(16, maxAniso); return t;
}
const radial = stops => canvasTex(128, 128, g => { const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64); stops.forEach(([o, c]) => gr.addColorStop(o, c)); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); });
export const glowTex = radial([[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,0.65)'], [0.5, 'rgba(255,255,255,0.18)'], [1, 'rgba(255,255,255,0)']]);
export const sparkTex = radial([[0, 'rgba(255,255,255,1)'], [0.15, 'rgba(255,255,255,0.9)'], [0.4, 'rgba(255,255,255,0.2)'], [1, 'rgba(255,255,255,0)']]);
export const softTex = radial([[0, 'rgba(255,255,255,0.6)'], [0.5, 'rgba(255,255,255,0.25)'], [1, 'rgba(255,255,255,0)']]);
export const shadowTex = radial([[0, 'rgba(0,0,0,0.55)'], [0.55, 'rgba(0,0,0,0.25)'], [1, 'rgba(0,0,0,0)']]);

const imgCache = new Map();
/** Charge une image (Promise<HTMLImageElement>), avec cache. */
export function loadImage(src, cross = false) {
  if (imgCache.has(src)) return imgCache.get(src);
  const p = new Promise((res, rej) => { const im = new Image(); if (cross) im.crossOrigin = 'anonymous'; im.onload = () => res(im); im.onerror = rej; im.src = src; });
  imgCache.set(src, p); return p;
}
const texCache = new Map();
const texLoader = new THREE.TextureLoader();
/** Texture depuis une URL (avec image de secours si elle n'existe pas). */
/** cadre de la silhouette dans l'image (fractions 0..1) : haut, bas, gauche, droite */
function silhouette(img) {
  try {
    const N = 96, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0, N, N);
    const d = g.getImageData(0, 0, N, N).data; let t = N, b = -1, l = N, r = -1;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (d[(y * N + x) * 4 + 3] > 40) { if (y < t) t = y; if (y > b) b = y; if (x < l) l = x; if (x > r) r = x; }
    if (b < 0) return null;
    return { top: t / N, bottom: (b + 1) / N, left: l / N, right: (r + 1) / N };
  } catch (e) { return null; }
}
/* ---------- RELIEF : l'image plate d'un Pokémon devient une petite figurine éclairée ----------
   À partir de la silhouette (canal alpha) on calcule une carte de hauteur bombée (distance au bord),
   enrichie par les détails du dessin ; on en tire des normales, puis on éclaire (lumière en haut à gauche,
   reflet brillant, bords dans l'ombre) et on ajoute une tranche sombre dessous : l'épaisseur. */
export function reliefImage(img) {
  try {
    const W0 = img.naturalWidth || img.width, H0 = img.naturalHeight || img.height;
    const N = Math.min(512, Math.max(W0, H0)); if (!N) return img;
    const c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0, N, N);
    const id = g.getImageData(0, 0, N, N), d = id.data, n = N * N;
    // 1) distance au bord (chanfrein 2 passes)
    const D = new Float32Array(n), BIG = 1e6;
    for (let i = 0; i < n; i++) D[i] = d[i * 4 + 3] > 110 ? BIG : 0;
    const S2 = 1.4142;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const i = y * N + x; if (!D[i]) continue; let v = D[i];
      if (x > 0) v = Math.min(v, D[i - 1] + 1); else v = Math.min(v, 1);
      if (y > 0) { v = Math.min(v, D[i - N] + 1); if (x > 0) v = Math.min(v, D[i - N - 1] + S2); if (x < N - 1) v = Math.min(v, D[i - N + 1] + S2); } else v = Math.min(v, 1);
      D[i] = v;
    }
    for (let y = N - 1; y >= 0; y--) for (let x = N - 1; x >= 0; x--) {
      const i = y * N + x; if (!D[i]) continue; let v = D[i];
      if (x < N - 1) v = Math.min(v, D[i + 1] + 1); else v = Math.min(v, 1);
      if (y < N - 1) { v = Math.min(v, D[i + N] + 1); if (x < N - 1) v = Math.min(v, D[i + N + 1] + S2); if (x > 0) v = Math.min(v, D[i + N - 1] + S2); } else v = Math.min(v, 1);
      D[i] = v;
    }
    // 2) hauteur : dôme arrondi près du bord + relief léger du dessin (zones claires bombées, traits sombres creusés)
    const R = Math.max(5, N * 0.075), Hm = new Float32Array(n), Lm = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      if (!D[i]) continue; const t = Math.min(1, D[i] / R), dome = Math.sqrt(1 - (1 - t) * (1 - t));
      const j = i * 4, lum = (d[j] * 0.3 + d[j + 1] * 0.59 + d[j + 2] * 0.11) / 255;
      Hm[i] = dome * R * 0.85; Lm[i] = (lum - 0.5) * R * 0.12 * t;
    }
    // le dôme est lissé (flou en deux passes, dans la silhouette seulement) : la distance « en chanfrein » y laissait des rayons droits, visibles comme des stries sur le corps du Pokémon
    { const r = Math.max(2, Math.round(N / 170)), T = new Float32Array(n);
      for (let pass = 0; pass < 2; pass++) {
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!D[i]) continue; let sm = 0, c = 0; for (let k = Math.max(-r, -x); k <= r && x + k < N; k++) if (D[i + k]) { sm += Hm[i + k]; c++; } T[i] = sm / c; }
        for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const i = y * N + x; if (!D[i]) continue; let sm = 0, c = 0; for (let k = Math.max(-r, -y); k <= r && y + k < N; k++) if (D[i + k * N]) { sm += T[i + k * N]; c++; } Hm[i] = sm / c; }
      }
      for (let i = 0; i < n; i++) Hm[i] += Lm[i]; }
    const Hb = new Float32Array(n);   // lissage 3×3
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) { const i = y * N + x; Hb[i] = (Hm[i] * 4 + Hm[i - 1] + Hm[i + 1] + Hm[i - N] + Hm[i + N]) / 8; }
    // 3) éclairage
    let lx = -0.42, ly = -0.62, lz = 0.66; { const l = Math.hypot(lx, ly, lz); lx /= l; ly /= l; lz /= l; }
    let hx = lx, hy = ly, hz = lz + 1; { const l = Math.hypot(hx, hy, hz); hx /= l; hy /= l; hz /= l; }
    const out = g.createImageData(N, N), o = out.data, side = g.createImageData(N, N), sd = side.data;
    for (let y = 1; y < N - 1; y++) for (let x = 1; x < N - 1; x++) {
      const i = y * N + x, j = i * 4, a = d[j + 3]; if (!a) continue;
      let nx = -(Hb[i + 1] - Hb[i - 1]) * 0.5, ny = -(Hb[i + N] - Hb[i - N]) * 0.5, nz = 1; const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
      const dif = nx * lx + ny * ly + nz * lz, shade = Math.min(1.32, Math.max(0.5, 0.5 + 0.75 * dif));
      const sp = Math.pow(Math.max(0, nx * hx + ny * hy + nz * hz), 34) * 70 * (1 - nz * 0.6);
      const ao = D[i] ? 0.86 + 0.14 * Math.min(1, D[i] / (R * 0.6)) : 0.86;   // bords un peu plus sombres
      for (let k = 0; k < 3; k++) o[j + k] = Math.min(255, d[j + k] * shade * ao + sp);
      o[j + 3] = a;
      for (let k = 0; k < 3; k++) sd[j + k] = d[j + k] * 0.32 + 8; sd[j + 3] = a;
    }
    // 4) épaisseur : la tranche sombre décalée vers le bas, puis la face éclairée par-dessus
    const sc = document.createElement('canvas'); sc.width = sc.height = N; sc.getContext('2d').putImageData(side, 0, 0);
    const fc = document.createElement('canvas'); fc.width = fc.height = N; fc.getContext('2d').putImageData(out, 0, 0);
    g.clearRect(0, 0, N, N);
    const depth = Math.max(2, Math.round(N * 0.014));
    for (let k = depth; k >= 1; k--) g.drawImage(sc, k * 0.35, k);
    g.drawImage(fc, 0, 0);
    return c;
  } catch (e) { return img; }
}
export function urlTexture(url, fallback, relief = false) {
  const key = url + '|' + (fallback || '') + (relief ? '|r' : '');
  if (texCache.has(key)) return texCache.get(key);
  const t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(16, maxAniso);
  const tryLoad = (u, next) => texLoader.load(u, tx => { t.image = relief ? reliefImage(tx.image) : tx.image; t.needsUpdate = true; t.userData.loaded = true; t.userData.box = silhouette(t.image); t.dispatchEvent({ type: 'loaded' }); }, undefined, () => { if (next) tryLoad(next); });
  tryLoad(url, fallback);
  texCache.set(key, t); return t;
}
/* Sprites Pokémon (rendus 3D « HOME », normal & shiny) */
const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
export const monImg = (dex, shiny) => `${SPR}other/home/${shiny ? 'shiny/' : ''}${dex}.png`;
export const monArt = (dex, shiny) => `${SPR}other/official-artwork/${shiny ? 'shiny/' : ''}${dex}.png`;
export const monTexture = (dex, shiny) => urlTexture(monImg(dex, shiny), monArt(dex, shiny), true);

/* Carte de normales tuilable pour l'océan (générée, aucun fichier externe) */
function makeWaterNormals(N = 512) {
  const h = new Float32Array(N * N), per = [4, 8, 16, 32, 64];
  const r = mulberry32(99), grads = per.map(p => Array.from({ length: p * p }, () => r() * TAU));
  const noiseP = (x, y, p, gi) => { // bruit de gradient périodique
    const x0 = Math.floor(x) % p, y0 = Math.floor(y) % p, fx = x - Math.floor(x), fy = y - Math.floor(y);
    const g = (ix, iy, dx, dy) => { const a = grads[gi][((iy + p) % p) * p + ((ix + p) % p)]; return Math.cos(a) * dx + Math.sin(a) * dy; };
    const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
    return lerp(lerp(g(x0, y0, fx, fy), g(x0 + 1, y0, fx - 1, fy), u), lerp(g(x0, y0 + 1, fx, fy - 1), g(x0 + 1, y0 + 1, fx - 1, fy - 1), u), v);
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0, a = 1;
    per.forEach((p, i) => { s += a * noiseP(x / N * p, y / N * p, p, i); a *= 0.5; });
    h[y * N + x] = s;
  }
  const data = new Uint8Array(N * N * 4), k = 9;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const hx = h[y * N + (x + 1) % N] - h[y * N + (x - 1 + N) % N], hy = h[((y + 1) % N) * N + x] - h[((y - 1 + N) % N) * N + x];
    const nx = -hx * k, ny = -hy * k, nz = 1, l = Math.hypot(nx, ny, nz), i = (y * N + x) * 4;
    data[i] = (nx / l * 0.5 + 0.5) * 255; data[i + 1] = (ny / l * 0.5 + 0.5) * 255; data[i + 2] = (nz / l * 0.5 + 0.5) * 255; data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
  return t;
}
/* Texture de détail (grain du sol) */
export const detailTex = canvasTex(512, 512, (g, w, h) => {
  // texture « peinte à la main » : grandes taches douces + milliers de petits coups de pinceau
  const img = g.createImageData(w, h), d = img.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = 0.5 + 0.5 * (vnoise(x / 64, y / 64) * 0.6 + vnoise(x / 21 + 9, y / 21) * 0.4);
    const v = 196 + n * 44, i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  let sd = 7; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  g.lineCap = 'round';
  for (let k = 0; k < 9000; k++) {
    const x = r() * w, y = r() * h, len = 5 + r() * 12, ang = -Math.PI / 2 + (r() - 0.5) * 1.1, v = Math.round(170 + r() * 85);
    g.strokeStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.35 + r() * 0.4).toFixed(2) + ')'; g.lineWidth = 1.2 + r() * 2.2;
    for (const ox of [0, -w, w]) for (const oy of [0, -h, h]) {
      if ((ox && Math.abs(x + ox - w / 2) > w / 2 + len) || (oy && Math.abs(y + oy - h / 2) > h / 2 + len)) continue;
      g.beginPath(); g.moveTo(x + ox, y + oy); g.quadraticCurveTo(x + ox + Math.cos(ang + 0.4) * len * 0.5, y + oy + Math.sin(ang + 0.4) * len * 0.5, x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len); g.stroke();
    }
  }
}, false);
detailTex.wrapS = detailTex.wrapT = THREE.RepeatWrapping;

/* ---------- Lumières ---------- */
export const hemi = new THREE.HemisphereLight(0xdceeff, 0x4a5a40, 0.35); scene.add(hemi);
/* lumière d'ambiance douce : éclaircit les ombres du style « anime » */
export const ambient = new THREE.AmbientLight(0xc8d8ff, 0.5); scene.add(ambient);
export const sun = new THREE.DirectionalLight(0xffffff, 3);
sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 700 });
sun.shadow.camera.updateProjectionMatrix(); sun.shadow.bias = -0.00025; sun.shadow.normalBias = 0.05;
scene.add(sun, sun.target);

/* ---------- Ciel (dégradé atmosphérique + soleil) ---------- */
/* Ciels peints : le jour « FREE - SkyBox Anime Sky » (Paul), la nuit « Fantasy Sky Background » (Hannes Delbeke), CC-BY-4.0.
   jour.jpg = seulement la moitié haute (horizon en bas, zénith en haut), sans les terres ; nuit.jpg = panorama complet.
   Les nuages défilent lentement ; le dégradé d'origine sert encore aux teintes des régions (Grand Nord, désert, planète). */
const skyTex = (url, done) => { const t = texLoader.load(url, () => { done && done(); }); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; return t; };
const SU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() }, sunVis: { value: 1 }, dusk: { value: 0 },
  tDay: { value: skyTex('assets/ciel/jour.jpg', () => { G.skyTex = true; }) }, tNight: { value: skyTex('assets/ciel/nuit.jpg') }, dayK: { value: 1 }, regK: { value: 0 }, uT: { value: 0 }, texOn: { value: 0 } };
export const sky = new THREE.Mesh(new THREE.SphereGeometry(9000, 48, 24), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false, uniforms: SU,
  vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunVis, dusk, dayK, regK, uT, texOn; uniform sampler2D tDay, tNight; varying vec3 vW;
    void main(){ vec3 d = normalize(vW - cameraPosition); float h = d.y;
      vec3 grad = mix(hor, top, pow(clamp(h, 0.0, 1.0), 0.42));
      grad = mix(grad, hor * 0.55, smoothstep(0.0, -0.25, h));
      vec3 col = grad;
      if (texOn > 0.5) {
        float az = atan(d.z, d.x) / 6.2831853 + 0.5, e = asin(clamp(h, -1.0, 1.0)) / 1.5707963;
        // jour : les nuages dérivent lentement ; sous l'horizon, la couleur de l'horizon qui se fond dans la brume
        vec3 cd = texture2D(tDay, vec2(az + uT * 0.0016, clamp(e, 0.004, 0.996))).rgb * 1.18;
        cd = mix(vec3(dot(cd, vec3(0.3, 0.55, 0.15))), cd, 0.8);           // bleu moins criard, plus doux
        cd = mix(cd, grad, smoothstep(0.0, -0.12, h) * 0.85);
        // nuit : le ciel fantastique tourne doucement en sens inverse, assombri pour garder la nuit
        vec3 cn = texture2D(tNight, vec2(az - uT * 0.0009, 0.5 + e * 0.5)).rgb * 0.4;
        vec3 tex = mix(cn, cd, dayK);
        tex *= mix(vec3(1.0), vec3(1.05, 0.66, 0.5), dusk * 0.75);       // le soleil couchant dore les nuages
        col = mix(tex, grad, regK);                                       // régions à l'ambiance propre : on garde leur teinte
        col = mix(col, hor, exp(-max(h, 0.0) * 8.0) * 0.8 * (1.0 - regK));  // large voile clair sur l'horizon : il rejoint la brume du décor
      }
      vec3 sd = normalize(sunDir); float s = max(dot(d, sd), 0.0);
      float band = exp(-abs(h) * 9.0) * dusk;                          // lueur du couchant sur l'horizon
      col += vec3(1.0, 0.45, 0.2) * band * (0.35 + 0.65 * pow(s, 3.0)) * 0.9;
      col += sunCol * (pow(s, 2200.0) * 40.0 + pow(s, 90.0) * 0.6 + pow(s, 8.0) * 0.18) * sunVis;
      gl_FragColor = vec4(col, 1.0); }`
}));
SU.texOn.value = 1;
sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);
const SKY = { dayTop: new THREE.Color('#1d64c4'), dayHor: new THREE.Color('#9fcff2'), duskTop: new THREE.Color('#2b3a78'), duskHor: new THREE.Color('#f4a072'), nightTop: new THREE.Color('#01040c'), nightHor: new THREE.Color('#0e1f3d') };
/* Éclairage d'ambiance (reflets) : un ciel simplifié aux couleurs maîtrisées */
const envU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, bot: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3(0, 1, 0) }, sunCol: { value: new THREE.Color() } };
const skyScene = new THREE.Scene();
skyScene.add(new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, uniforms: envU,
  vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
  fragmentShader: `uniform vec3 top, hor, bot, sunDir, sunCol; varying vec3 vD; void main(){ vec3 d = normalize(vD);
    vec3 c = d.y > 0.0 ? mix(hor, top, pow(d.y, 0.5)) : mix(hor, bot, pow(-d.y, 0.4));
    c += sunCol * pow(max(dot(d, normalize(sunDir)), 0.0), 64.0) * 3.0;
    gl_FragColor = vec4(c, 1.0); }`
})));
const pmrem = new THREE.PMREMGenerator(renderer);
let envRT = null, lastEnvSun = new THREE.Vector3(9, 9, 9), envTimer = 0;
const ENV = { dayTop: new THREE.Color('#5b9ad6'), dayHor: new THREE.Color('#b9d3e6'), duskHor: new THREE.Color('#e39a6a'), nightTop: new THREE.Color('#05070f'), nightHor: new THREE.Color('#0f1830'), bot: new THREE.Color('#2a3a44') };
function refreshEnvironment() {
  if (envRT) envRT.dispose();
  envRT = pmrem.fromScene(skyScene, 0, 0.1, 1000);
  scene.environment = envRT.texture;
}

/* Étoiles & lune */
export const stars = (() => {
  const g = new THREE.BufferGeometry(), p = [], c = [], r = mulberry32(42);
  for (let i = 0; i < 4000; i++) {
    const u = r() * TAU, v = Math.acos(r() * 0.98), R = 9000;
    p.push(Math.sin(v) * Math.cos(u) * R, Math.cos(v) * R, Math.sin(v) * Math.sin(u) * R);
    const k = 0.6 + r() * 0.4, tint = r(); c.push(k * (tint > 0.8 ? 1 : 0.85), k * 0.9, k * (tint < 0.2 ? 0.75 : 1));
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const s = new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  s.frustumCulled = false; s.renderOrder = -9; scene.add(s);
  s.layers.set(1); camera.layers.enable(1);   // calque à part : pas de reflets d'étoiles parasites dans l'eau
  return s;
})();
const moonTex = canvasTex(256, 256, (g) => {
  const gr = g.createRadialGradient(110, 110, 10, 128, 128, 128); gr.addColorStop(0, '#fffef4'); gr.addColorStop(1, '#d9d6c4'); g.fillStyle = gr; g.beginPath(); g.arc(128, 128, 126, 0, TAU); g.fill();
  const r = mulberry32(5); for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(150,145,130,${0.15 + r() * 0.2})`; g.beginPath(); g.arc(30 + r() * 196, 30 + r() * 196, 6 + r() * 22, 0, TAU); g.fill(); }
});
export const moon = new THREE.Sprite(new THREE.SpriteMaterial({ map: moonTex, fog: false, depthWrite: false, transparent: true }));
moon.scale.setScalar(380);
const moonGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#a9b8ff', transparent: true, opacity: 0.5, depthWrite: false, fog: false, blending: THREE.AdditiveBlending }));
moonGlow.scale.setScalar(2.8); moon.add(moonGlow); scene.add(moon);

/* ---------- Océan réfléchissant ---------- */
export const water = new Water(new THREE.PlaneGeometry(40000, 40000), {
  textureWidth: 1024, textureHeight: 1024, waterNormals: makeWaterNormals(), sunDirection: new THREE.Vector3(0, 1, 0),
  sunColor: 0xffffff, waterColor: 0x0a4f73, distortionScale: 3.2, fog: true,
});
water.rotation.x = -Math.PI / 2; water.material.uniforms.size.value = 1.6; water.receiveShadow = false; scene.add(water);
/* le reflet de l'océan ne redessine pas les objets listés dans G.mirrorHide (la région de l'aventure : sinon tout est dessiné deux fois) */
/* performance : le reflet est recalculé une image sur deux (le précédent reste affiché, avec sa propre projection),
   et sans retraverser toute la scène (les positions viennent d'être calculées pour l'image principale) */
{ const before = water.onBeforeRender; let tick = 0;
  water.onBeforeRender = function (...a) {
    if ((tick++ % (G.quality === 'basse' ? 4 : 2)) !== 0) return;   // Basse : une image sur 4
    const h = G.mirrorHide || [], st = h.map(o => o.userData.__cull ? o.userData.__cull.want : o.visible); for (const o of h) o.visible = false;
    scene.matrixWorldAutoUpdate = false;
    try { before.apply(this, a); } finally { scene.matrixWorldAutoUpdate = true; h.forEach((o, i) => { o.visible = st[i]; }); }
  }; }
export const seabed = new THREE.Mesh(new THREE.PlaneGeometry(40000, 40000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#0b3550', roughness: 1 }));
seabed.position.y = -16; scene.add(seabed);

/* Petites vagues pour faire tanguer les bateaux (l'eau elle-même est animée par le shader) */
export function waveH(x, z, t) {
  return 0.35 * Math.sin(0.05 * x + t * 0.9) + 0.3 * Math.sin(0.065 * z - t * 1.1 + 1.3) + 0.15 * Math.sin(0.11 * (x + z) + t * 1.7);
}

/* ---------- Post-traitement : MSAA + bloom ---------- */
/* Garde-fou contre les flashs noirs : un seul pixel « non-nombre » (NaN) ou infini dans l'image HDR est étalé par le bloom
   en une grande tache noire pendant une image. Les vitres et métaux très lisses (cabines du téléphérique, fenêtres des villes)
   en produisaient au bord des reflets. Chaque matériau du jeu borne donc sa couleur de sortie (le bloom part à 3,2 : 64 suffit). */
THREE.ShaderChunk.opaque_fragment += '\ngl_FragColor.rgb = any( isnan( gl_FragColor.rgb ) ) ? vec3( 0.0 ) : clamp( gl_FragColor.rgb, 0.0, 64.0 );';
// la profondeur de la scène reste lisible ensuite (ombres douces dans les recoins, flou de profondeur : postfx.js)
const rt = new THREE.WebGLRenderTarget(window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(window.innerWidth, window.innerHeight) });
export const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
export const bloom = new UnrealBloomPass(new THREE.Vector2(window.innerWidth, window.innerHeight), 0.5, 0.4, 3.2);
composer.addPass(bloom);
composer.addPass(new OutputPass());
/* étalonnage « anime » (défini dans style.js, branché ici pour rester après la conversion des couleurs) */
export const gradePass = { pass: null };
export function addGradePass(shader) { gradePass.pass = new ShaderPass(shader); composer.addPass(gradePass.pass); }

/** performance : three.js recalcule chaque image la position de TOUS les objets, même cachés (intérieurs, ancien village, îles lointaines…).
 *  On fige la scène et les grands groupes (ils ne bougent jamais), et on saute les sous-arbres invisibles. Un objet qui réapparaît
 *  est remis à jour à l'image suivante, avant d'être dessiné. */
/** performance : au-delà de FAR_CULL le brouillard cache déjà tout (> 99 %) — on ne fait même plus parcourir ces objets au moteur.
 *  On ne touche pas à « visible » tel que le jeu le voit : chaque objet garde ce que le jeu veut (want) et un drapeau « trop loin » (far) ;
 *  le moteur ne dessine que si want && !far. Sphère englobante calculée une fois, recalculée si l'objet bouge (bateaux). */
const FAR_CULL = 2000, _cb = new THREE.Box3(), _cs = new THREE.Sphere(), _cp = new THREE.Vector3();
let farTick = 0; const _cp2 = new THREE.Vector3(), _lastCull = new THREE.Vector3(1e9, 0, 0);
let budget = 0;
/** kid : enfant d'un grand groupe marqué cullKids (port…) → limite selon sa taille (une caisse disparaît vers 400 m, une maison vers 1 800 m) */
function cullOne(c, kid) {
  let u = c.userData.__cull;
  if (!u) {
    u = c.userData.__cull = { want: c.visible, far: false, ok: false, x: 0, y: 0, z: 0, r: 0, px: NaN, pz: NaN, at: -1e9 };
    // réapparition (intérieur, île) : affichée tout de suite, sans attendre le prochain tri
    Object.defineProperty(c, 'visible', { get() { return u.want && !u.far; }, set(v) { if (v && !u.want) u.far = false; u.want = v; }, configurable: true });
  }
  const moved = c.position.x !== u.px || c.position.z !== u.pz;
  if ((!u.ok || (moved && farTick - u.at > 30)) && budget > 0) {
    budget--; u.at = farTick; u.px = c.position.x; u.pz = c.position.z;
    _cb.setFromObject(c);
    if (_cb.isEmpty()) { u.ok = 'never'; return u; }
    _cb.getBoundingSphere(_cs);
    if (!isFinite(_cs.radius) || !isFinite(_cs.center.x)) { u.ok = 'never'; return u; }
    // personnages animés (os) : la boîte calculée est absurde (des centaines de km) → ils n'étaient jamais masqués au loin
    // et les ~70 habitants des îles lointaines s'animaient à chaque image. On prend leur position, avec une petite marge.
    if (_cs.radius > 1500 && c.position.lengthSq() > 0) { c.getWorldPosition(_cs.center); _cs.radius = 30; }
    u.ok = true; u.x = _cs.center.x; u.y = _cs.center.y; u.z = _cs.center.z; u.r = _cs.radius;
  }
  if (u.ok !== true) { u.far = false; return u; }
  const dx = u.x - _cp.x, dy = u.y - _cp.y, dz = u.z - _cp.z, lim = (c.userData.farLim || (kid ? 250 + u.r * 160 : FAR_CULL)) + u.r;
  u.far = dx * dx + dy * dy + dz * dz > lim * lim;
  return u;
}
function farCull(skip) {
  camera.getWorldPosition(_cp);
  budget = 40;   // sphères recalculées au plus 40 par passage (pas d'à-coup au chargement)
  for (const c of scene.children) {
    if (c.isLight || c.isCamera || c.isSprite || c.isPoints || skip.includes(c)) continue;
    const u = cullOne(c, false);
    // performance : vu de la mer, le port de l'archipel dessinait ~1 000 pièces (caisses, PNJ, lampes…) à 1 300 m
    if (c.userData.cullKids && !u.far && u.want) for (const k of c.children) if (!k.isLight) cullOne(k, true);
  }
}
export function skipHiddenMatrices(groups) {
  camera.getWorldPosition(_cp2);
  if ((farTick++ % 6) === 0 || _cp2.distanceToSquared(_lastCull) > 2500) { _lastCull.copy(_cp2); farCull(groups); }   // téléportation : on retrie aussitôt
  if (scene.matrixAutoUpdate) { scene.updateMatrix(); scene.matrixAutoUpdate = false; scene.matrixWorldNeedsUpdate = true; }
  for (const c of scene.children) c.matrixWorldAutoUpdate = c.visible;
  for (const g of groups) {
    if (!g) continue;
    if (g.matrixAutoUpdate) { g.updateMatrix(); g.matrixAutoUpdate = false; g.matrixWorldNeedsUpdate = true; }
    for (const c of g.children) c.matrixWorldAutoUpdate = c.visible;
  }
}
export function setQuality(q) {
  G.quality = q;
  // Ultra : on calcule l'image plus grande que l'écran puis on la réduit (bords bien lisses)
  // Basse : image calculée un peu plus petite que l'écran, sans lissage ni halo, ombres légères (PC portables, petites cartes graphiques)
  const dpr = window.devicePixelRatio || 1, pr = q === 'ultra' ? Math.min(dpr * 1.5, 2.25) : q === 'basse' ? Math.min(dpr, 1) * 0.8 : Math.min(dpr, q === 'haute' ? 1.5 : 1);
  renderer.setPixelRatio(pr); composer.setPixelRatio(pr);
  const ns = q === 'basse' ? 0 : q === 'normale' ? 2 : q === 'haute' ? 4 : 8; if (rt.samples !== ns) { rt.samples = ns; rt.dispose(); composer.renderTarget1.samples = composer.renderTarget2.samples = ns; composer.renderTarget1.dispose(); composer.renderTarget2.dispose(); }
  // Basse : pas d'ombres du tout (la passe d'ombre redessine tout ce qui est autour du joueur une 2e fois)
  sun.castShadow = q !== 'basse';
  const sm = q === 'basse' ? 1024 : q === 'normale' ? 2048 : 4096; sun.shadow.mapSize.set(sm, sm);
  if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
  bloom.enabled = q !== 'normale' && q !== 'basse';
  onResize();
}
export function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight); composer.setSize(window.innerWidth, window.innerHeight);
}
addEventListener('resize', onResize);

/* ---------- Cycle jour / nuit ---------- */
export const sunDir = new THREE.Vector3(), lightDir = new THREE.Vector3(0, 1, 0);
const HEAT = { top: new THREE.Color('#e9b46a'), hor: new THREE.Color('#ffe0a6') };
const COLD = { top: new THREE.Color('#a9bfd4'), hor: new THREE.Color('#eef3f7') }, _cold = new THREE.Color();
const SPACE = { top: new THREE.Color('#3b2486'), hor: new THREE.Color('#f2a6d6'), sea: new THREE.Color('#4a2a86') };
const FOG = { day: new THREE.Color('#9ec3e6'), dusk: new THREE.Color('#e8a37a'), night: new THREE.Color('#0a1328') };
const WC = { day: new THREE.Color('#06507e'), dusk: new THREE.Color('#2a4766'), night: new THREE.Color('#041628') };
const glowUpdaters = [];
export const onNight = f => glowUpdaters.push(f);
const _c = new THREE.Color(), _c2 = new THREE.Color();
/* post-traitement de la lumière selon l'heure : tons dorés au lever et au coucher, nuit bleutée, halo doux autour du soleil à l'écran */
const _sp = new THREE.Vector3(), _fw = new THREE.Vector3();
const ZT = { plaine: new THREE.Color(1.035, 1.0, 0.93), froid: new THREE.Color(0.93, 0.99, 1.08), chaud: new THREE.Color(1.08, 0.98, 0.84), espace: new THREE.Color(1.04, 0.93, 1.1), grotte: new THREE.Color(1.07, 0.97, 0.86) }, _zt = new THREE.Color();
function gradeLight(day, dusk, el) {
  const p = gradePass.pass; if (!p || !p.uniforms.uTint) return;
  const u = p.uniforms, n = G.night;
  u.uTint.value.setRGB(1.015 + 0.09 * dusk - 0.12 * n, 1.0 - 0.02 * dusk - 0.05 * n, 0.985 - 0.14 * dusk + 0.1 * n);
  // une couleur dominante par zone, comme un film : plaine dorée, Grand Nord glacé, Sables d'Or brûlants, Lumibrise violette, grottes ambrées
  const ck = G.coldK || 0, hk = G.heatK || 0, sk = G.spaceK || 0, cv = G.cave ? 1 : 0, pl = Math.max(0, 1 - ck - hk - sk - cv);
  _zt.setRGB(1, 1, 1).lerp(ZT.plaine, pl).lerp(ZT.froid, ck).lerp(ZT.chaud, hk).lerp(ZT.espace, sk).lerp(ZT.grotte, cv);
  u.uTint.value.multiply(_zt);
  u.uSat.value = (1.2 - 0.25 * n + 0.08 * dusk) * (1 - 0.06 * pl - 0.14 * ck - 0.06 * hk);   // vert moins fluo en plaine, neige plus sobre
  u.uVig.value = 0.27 + 0.08 * cv;
  _sp.copy(camera.position).addScaledVector(sunDir, 5000).project(camera); camera.getWorldDirection(_fw);
  const facing = smooth(0.2, 0.75, _fw.dot(sunDir)), inside = _sp.z < 1 ? 1 : 0;
  u.uSunP.value.set(_sp.x * 0.5 + 0.5, _sp.y * 0.5 + 0.5); u.uSunK.value = (G.cave ? 0 : 1) * facing * inside * smooth(-0.04, 0.08, el) * (0.55 + 0.45 * dusk);
  u.uSunC.value.setRGB(1, 0.86 - 0.22 * dusk, 0.62 - 0.32 * dusk); u.uAsp.value = camera.aspect;
}
export function updateSky(dt, focus) {
  G.hour = (G.hour + dt * 24 / (CFG.dayMinutes * 60)) % 24;
  const ang = (G.hour - 6) / 24 * TAU;
  sunDir.set(Math.cos(ang), Math.sin(ang), -0.35).normalize();
  const el = sunDir.y, day = smooth(-0.06, 0.25, el), dusk = Math.exp(-Math.pow((el - 0.02) / 0.13, 2));
  G.night = 1 - smooth(-0.2, 0.03, el);
  SU.sunDir.value.copy(sunDir); SU.dusk.value = dusk; SU.sunVis.value = smooth(-0.06, 0.03, el);
  SU.top.value.copy(SKY.nightTop).lerp(SKY.dayTop, day).lerp(SKY.duskTop, dusk * 0.5);
  SU.hor.value.copy(SKY.nightHor).lerp(SKY.dayHor, day).lerp(SKY.duskHor, dusk * 0.75);
  SU.sunCol.value.setRGB(1, 0.85 - dusk * 0.3, 0.65 - dusk * 0.4);
  // Grand Nord : ciel blanc-bleu, lumière froide (G.coldK de 0 à 1)
  const ck = G.coldK || 0;
  if (ck > 0) { const lv = 0.16 + 0.84 * day; SU.top.value.lerp(_cold.copy(COLD.top).multiplyScalar(lv), ck * 0.75); SU.hor.value.lerp(_cold.copy(COLD.hor).multiplyScalar(lv), ck * 0.85); }
  // Sables d'Or : ciel doré, horizon brûlant, soleil de plomb (G.heatK de 0 à 1)
  const hk = G.heatK || 0;
  if (hk > 0) { const lv = 0.2 + 0.8 * day; SU.top.value.lerp(_cold.copy(HEAT.top).multiplyScalar(lv), hk * 0.45); SU.hor.value.lerp(_cold.copy(HEAT.hor).multiplyScalar(lv), hk * 0.7); }
  // Lumibrise, la planète : ciel violet, horizon rose (G.spaceK de 0 à 1)
  const sk = G.spaceK || 0;
  if (sk > 0) { const lv = 0.22 + 0.78 * day; SU.top.value.lerp(_cold.copy(SPACE.top).multiplyScalar(lv), sk * 0.85); SU.hor.value.lerp(_cold.copy(SPACE.hor).multiplyScalar(lv), sk * 0.8); }
  SU.dayK.value = day; SU.uT.value = G.time; SU.regK.value = Math.min(0.85, Math.max(ck * 0.7, hk * 0.45, sk * 0.8));
  _c.copy(SU.hor.value).multiplyScalar(0.92);
  scene.fog.color.copy(_c);
  if (el > -0.02) { lightDir.copy(sunDir); sun.color.setRGB(1, 0.93 - dusk * 0.28, 0.85 - dusk * 0.45); sun.intensity = 3.2 * smooth(-0.02, 0.2, el); }
  else { lightDir.set(-sunDir.x, -sunDir.y, -sunDir.z); sun.color.set('#9fb4ff'); sun.intensity = 0.9 * smooth(0.02, 0.25, -el); }
  hemi.intensity = (0.15 + 0.3 * day + 0.25 * G.night) * 1.8; hemi.color.copy(_c).lerp(new THREE.Color(1, 1, 1), 0.4);
  ambient.intensity = 0.18 + 0.55 * day + 0.2 * G.night; ambient.color.copy(_c).lerp(new THREE.Color(1, 1, 1), 0.55);
  if (G.cave) { sun.intensity *= 0.12; hemi.intensity *= 0.32; ambient.intensity *= 0.3; scene.fog.color.set('#0d0a08'); scene.fog.density = 0.0085; } else { scene.fog.density = G.fogD || 0.00016; if (G.fogX) scene.fog.density = Math.max(scene.fog.density, G.fogX); }
  if (ck > 0 && !G.cave) { sun.intensity *= 1 - 0.4 * ck; hemi.intensity *= 1 + 0.25 * ck; }
  if (hk > 0 && !G.cave && el > -0.02) { sun.intensity *= 1 + 0.18 * hk; sun.color.lerp(_cold.setRGB(1, 0.86, 0.62), 0.45 * hk); }
  if (G.dimK && !G.cave) { sun.intensity *= 1 - 0.6 * G.dimK; hemi.intensity *= 1 - 0.25 * G.dimK; ambient.intensity *= 1 - 0.2 * G.dimK; }
  water.material.uniforms.sunDirection.value.copy(lightDir);
  water.material.uniforms.sunColor.value.copy(sun.color).multiplyScalar(el > 0 ? smooth(0, 0.15, el) : 0.04 * smooth(0.05, 0.3, -el));
  _c2.copy(WC.night).lerp(WC.day, day).lerp(WC.dusk, dusk * 0.4); if (sk > 0) _c2.lerp(_cold.copy(SPACE.sea).multiplyScalar(0.3 + 0.7 * day), sk * 0.75); water.material.uniforms.waterColor.value.copy(_c2);
  renderer.toneMappingExposure = lerp(1.1, 0.85, day);
  stars.material.opacity = Math.max(G.night, sk * 0.4); stars.position.copy(camera.position);
  sky.position.copy(camera.position);
  moon.visible = -el > -0.25; moon.position.copy(camera.position).addScaledVector(sunDir, -8000);
  // éclairage d'ambiance (reflets) recalculé quand le soleil a bougé
  envU.top.value.copy(ENV.nightTop).lerp(ENV.dayTop, day).multiplyScalar(0.8);
  envU.hor.value.copy(ENV.nightHor).lerp(ENV.dayHor, day).lerp(ENV.duskHor, dusk * 0.6).multiplyScalar(0.8);
  envU.bot.value.copy(ENV.bot).multiplyScalar(0.25 + 0.5 * day);
  envU.sunDir.value.copy(lightDir); envU.sunCol.value.copy(sun.color).multiplyScalar(el > 0 ? 1 : 0.2);
  envTimer -= dt;
  if (envTimer <= 0 && lastEnvSun.distanceToSquared(sunDir) > 0.0004) { envTimer = 1.5; lastEnvSun.copy(sunDir); refreshEnvironment(); }
  for (const f of glowUpdaters) f(G.night);
  gradeLight(day, dusk, el);
  // ombres centrées sur le joueur
  sun.position.copy(focus).addScaledVector(lightDir, 350); sun.target.position.copy(focus); sun.target.updateMatrixWorld();
}
refreshEnvironment();
