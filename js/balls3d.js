/* =====================================================================
   POKÉ BALLS EN 3D (objets au sol & balls lancées)
   ===================================================================== */
import { THREE, TAU, canvasTex } from './core.js';

/* Rareté des objets au sol → ball de couleur (comme dans les jeux Pokémon) */
export const ITEM_TIERS = [
  { id: 'poke', name: 'Commun', min: 0, glow: '#fff3a0' },
  { id: 'super', name: 'Peu commun', min: 300, glow: '#7fb8ff' },
  { id: 'hyper', name: 'Rare', min: 1500, glow: '#ffd84a' },
  { id: 'master', name: 'Très rare', min: 4000, glow: '#e08cff' },
];
export const tierOf = price => [...ITEM_TIERS].reverse().find(t => price >= t.min);

const DESIGNS = {
  poke: { top: '#e3350d' }, super: { top: '#2a6fd6', patch: '#e3350d' }, hyper: { top: '#26262b', bars: '#ffcb05' }, master: { top: '#7b3fd0', patch: '#ff6fc0', letter: 'M' },
  // autres balls lancées
  ultraball: { top: '#1f2a5a', bars: '#57d0ff' }, safariball: { top: '#7cbf4a', patch: '#4e7a2c' }, scubaball: { top: '#3cb4ff', bars: '#ffffff' }, filetball: { top: '#2fd0d0', patch: '#1d1d22' },
  rapideball: { top: '#3c7fe0', bars: '#ffd23f' }, chronoball: { top: '#e8443a', bars: '#3a3a3a' }, honorball: { top: '#ffffff', band: '#e3350d' }, loveball: { top: '#ff8fc8', patch: '#ffffff' },
  massball: { top: '#5b82ff', bars: '#2f3a5a' }, luxeball: { top: '#2b2f3f', bars: '#ffc93c' }, memoireball: { top: '#ff5a4a', patch: '#ffb46b' }, soinball: { top: '#f7a8d0', bars: '#ffffff' },
  niveauball: { top: '#f2c230', bars: '#e8443a' }, luneball: { top: '#2fb6d8', patch: '#ffd84a' }, bisball: { top: '#e0443a', bars: '#ffd23f' },
  boatball: { top: '#1769c9', bars: '#ffd23f', letter: '⚓' },   // la Boat Ball : on y range son bateau
  pokeball: 'poke', superball: 'super', hyperball: 'hyper', masterball: 'master',
};
const texCache = new Map(), geoCache = new Map();
function ballTexture(key) {
  if (texCache.has(key)) return texCache.get(key);
  let d = DESIGNS[key] || DESIGNS.poke; if (typeof d === 'string') d = DESIGNS[d];
  const t = canvasTex(512, 256, (g, W, H) => {
    g.fillStyle = '#f6f6f4'; g.fillRect(0, H / 2, W, H / 2);   // moitié basse blanche
    g.fillStyle = d.top; g.fillRect(0, 0, W, H / 2);            // moitié haute colorée
    if (d.patch) { g.fillStyle = d.patch; for (const x of [0, W / 2, W]) { g.beginPath(); g.ellipse(x, H * 0.26, W * 0.07, H * 0.16, 0, 0, TAU); g.fill(); } }
    if (d.bars) { g.fillStyle = d.bars; for (const x of [0, W / 2, W]) g.fillRect(x - W * 0.025, 0, W * 0.05, H * 0.47); g.fillRect(0, H * 0.06, W, H * 0.05); }
    if (d.letter) { g.fillStyle = '#ffffff'; g.font = `700 ${H * 0.24}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(d.letter, W * 0.25, H * 0.24); }
    g.fillStyle = d.band || '#1d1d22'; g.fillRect(0, H / 2 - H * 0.035, W, H * 0.07);   // bande centrale
    g.fillStyle = '#1d1d22'; g.beginPath(); g.ellipse(W * 0.25, H / 2, W * 0.045, H * 0.11, 0, 0, TAU); g.fill();   // bouton (face avant)
    g.fillStyle = '#ffffff'; g.beginPath(); g.ellipse(W * 0.25, H / 2, W * 0.028, H * 0.07, 0, 0, TAU); g.fill();
  });
  texCache.set(key, t); return t;
}
/** Une Poké Ball 3D lisse. key = 'poke' | 'super' | 'hyper' | 'master' | identifiant de ball */
export function makeBall(key, radius = 0.38) {
  if (!geoCache.has('s')) geoCache.set('s', new THREE.SphereGeometry(1, 40, 24));
  if (!geoCache.has('m' + key)) geoCache.set('m' + key, new THREE.MeshPhysicalMaterial({ map: ballTexture(key), roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.08 }));
  const m = new THREE.Mesh(geoCache.get('s'), geoCache.get('m' + key));
  m.scale.setScalar(radius); m.castShadow = true; return m;
}
