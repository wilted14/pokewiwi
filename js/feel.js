/* =====================================================================
   SENSATIONS DE JEU (« juice ») : secousse d'écran, arrêt sur image, poussière, écrasement/étirement.
   Tout est purement visuel : rien ici ne déplace le dresseur, les Pokémon ou les collisions.
   ===================================================================== */
import { THREE, scene, camera } from './core.js';

export const FEEL = {
  strength: 1,     // réglage du joueur (0 = aucune secousse), voir le menu Options
  trauma: 0,       // 0..1 ; la secousse vaut trauma², donc les petits chocs bougent à peine et les gros frappent
  stop: 0,         // arrêt sur image restant (secondes réelles)
};

/* ---------- secousse d'écran ---------- */
const DECAY = 1.5, MAX_OFF = 0.55, MAX_ROLL = 0.035;
let _t = 0;
const _off = new THREE.Vector3(), _applied = new THREE.Vector3();
let _roll = 0;
/** Ajoute un choc (les chocs s'additionnent, sans dépasser 1). */
export function shake(amount) { FEEL.trauma = Math.min(1, FEEL.trauma + amount); }
/** Petit gel de l'action pendant un gros coup (combat uniquement), en temps réel. */
export function hitStop(sec = 0.08) { FEEL.stop = Math.max(FEEL.stop, sec); }
/** Facteur de temps à appliquer pendant un arrêt sur image ; à appeler une fois par image avec le dt réel. */
export function timeScale(realDt) {
  if (FEEL.stop <= 0) return 1;
  FEEL.stop = Math.max(0, FEEL.stop - realDt);
  return 0.06;
}
/** Retire la secousse de l'image précédente : la caméra suit toujours sa vraie position, jamais une position secouée. */
export function unshakeCamera() {
  if (_applied.lengthSq() > 0) { camera.position.sub(_applied); _applied.set(0, 0, 0); }
}
/** Applique la secousse de cette image (après camera.lookAt). dt réel : la secousse ne reste jamais figée de travers. */
export function shakeCamera(dt) {
  if (FEEL.trauma <= 0 || FEEL.strength <= 0) { FEEL.trauma = Math.max(0, FEEL.trauma - DECAY * dt); return; }
  FEEL.trauma = Math.max(0, FEEL.trauma - DECAY * dt);
  const s = FEEL.trauma * FEEL.trauma * FEEL.strength;
  _t += dt * 30;
  // sinus de fréquences sans rapport entre elles : un tremblement doux, jamais un grésillement aléatoire
  _off.set(Math.sin(_t * 1.7) * MAX_OFF * s, Math.sin(_t * 2.3 + 1.3) * MAX_OFF * 0.7 * s, 0).applyQuaternion(camera.quaternion);
  camera.position.add(_off); _applied.copy(_off);
  _roll = Math.sin(_t * 1.1 + 0.4) * MAX_ROLL * s;
  camera.rotateZ(_roll);
}

/* ---------- poussière (sprites recyclés : aucune création pendant le jeu) ---------- */
const DUST_TEX = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,0.95)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
})();
const POOL = [], LIVE = [];
function grab() {
  let s = POOL.pop();
  if (!s) { s = new THREE.Sprite(new THREE.SpriteMaterial({ map: DUST_TEX, transparent: true, depthWrite: false, opacity: 0 })); s.userData.noToon = true; s.renderOrder = 3; s.frustumCulled = false; }
  scene.add(s); return s;
}
const _col = new THREE.Color();
/** Nuage de poussière au sol. n = nombre de bouffées, power = taille et vitesse. */
export function dust(pos, n = 6, power = 1, color = '#e9dcc0') {
  for (let i = 0; i < n; i++) {
    const s = grab(), a = (i / n) * Math.PI * 2 + Math.random() * 0.6, sp = (1.2 + Math.random() * 1.4) * power;
    s.position.set(pos.x + Math.cos(a) * 0.25, pos.y + 0.15, pos.z + Math.sin(a) * 0.25);
    s.material.color.copy(_col.set(color)).offsetHSL(0, 0, (Math.random() - 0.5) * 0.08);
    s.userData.v = new THREE.Vector3(Math.cos(a) * sp, 0.6 + Math.random() * 0.9 * power, Math.sin(a) * sp);
    s.userData.life = 0; s.userData.max = 0.45 + Math.random() * 0.25 + power * 0.1; s.userData.size = (0.7 + Math.random() * 0.4) * (0.7 + power * 0.45);
    LIVE.push(s);
  }
}
/** Met à jour la poussière et les effets d'écrasement ; à appeler une fois par image. */
export function updateFeel(dt) {
  for (let i = LIVE.length - 1; i >= 0; i--) {
    const s = LIVE[i], u = s.userData; u.life += dt;
    const k = u.life / u.max;
    if (k >= 1) { LIVE.splice(i, 1); scene.remove(s); s.material.opacity = 0; POOL.push(s); continue; }
    u.v.multiplyScalar(Math.exp(-dt * 4)); s.position.addScaledVector(u.v, dt);
    s.scale.setScalar(u.size * (0.6 + k * 1.1));
    s.material.opacity = 0.75 * (1 - k) * Math.min(1, k * 6);   // apparaît vite, s'efface doucement
  }
  for (let i = SQ.length - 1; i >= 0; i--) {
    const q = SQ[i]; q.t += dt; const k = Math.min(1, q.t / q.dur);
    const e = 1 - backOut(k);   // revient à 1 en dépassant un peu (rebond), puis se pose exactement sur 1
    const sy = 1 + (q.sy - 1) * e, sxz = 1 + (q.sxz - 1) * e;
    q.obj.scale.set(q.base.x * sxz, q.base.y * sy, q.base.z * sxz);
    if (k >= 1) { q.obj.scale.copy(q.base); SQ.splice(i, 1); }
  }
}

/* ---------- écrasement / étirement (volume à peu près constant) ---------- */
const SQ = [];
function backOut(k) { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2); }
/** sy < 1 écrase, sy > 1 étire ; la largeur compense. Un nouvel effet sur le même objet remplace l'ancien. */
export function squash(obj, sy = 0.8, dur = 0.22) {
  let q = SQ.find(o => o.obj === obj);
  if (!q) { q = { obj, base: obj.scale.clone() }; SQ.push(q); }
  q.sy = sy; q.sxz = 1 / Math.sqrt(sy); q.t = 0; q.dur = dur;
}
