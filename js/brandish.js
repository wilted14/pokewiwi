/* ============================================================
   Brandish : un vendeur de pare-brise qui suit le dresseur PARTOUT
   et crie son slogan sans arrêt (bulle au-dessus de la tête + voix du navigateur).
   Il marche ou court derrière lui, s'arrête à deux pas, et se tait pendant
   les dialogues et les menus (mais il reste là…).
   Couper le son du jeu (bouton « Son ») coupe aussi sa voix ; la bulle reste.
   ============================================================ */
import * as THREE from 'three';
import { makeChar } from './persos.js';
import { Sound } from './audio.js';

const L1 = 'SALUT, C\'EST BRANDISH !', L2 = 'UN IMPACT SUR VOTRE PARE-BRISE ?';
const VOICE = 'Salut, c\'est Brandish ! Un impact sur votre pare-brise ?';
const LOOK = { model: 'man', colors: { Shirt: '#e0262b', Pants: '#f6c400', Hair: '#2b1d14' }, nom: 'Brandish' };   // un homme : haut rouge, bas jaune
const NEAR = 2.1, FAR = 2.9;      // il s'arrête à NEAR du dresseur et repart quand il s'éloigne à plus de FAR
const SHOUT = 3.4, PAUSE = 2.4;   // secondes de bulle, puis de silence (pas longtemps !)

let B = null, loading = false, tex = null;

function bubbleTex() {
  if (tex) return tex;
  const W = 800, H = 250, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  c.fillStyle = '#ffffff'; c.strokeStyle = '#c4161c'; c.lineWidth = 10; c.lineJoin = 'round';
  c.beginPath(); c.roundRect(12, 12, W - 24, H - 58, 44); c.fill(); c.stroke();
  c.beginPath(); c.moveTo(W / 2 - 28, H - 48); c.lineTo(W / 2, H - 8); c.lineTo(W / 2 + 24, H - 48); c.fill(); c.stroke();
  c.fillStyle = '#ffffff'; c.fillRect(W / 2 - 23, H - 54, 43, 11);
  c.textAlign = 'center'; c.textBaseline = 'middle';
  const line = (txt, y, px, fill, edge) => {
    c.font = `900 ${px}px "Luckiest Guy", "Lilita One", sans-serif`;
    const w = c.measureText(txt).width, k = Math.min(1, (W - 70) / w);   // tient toujours dans la bulle
    c.save(); c.translate(W / 2, y); c.scale(k, 1); c.lineWidth = 9; c.strokeStyle = edge; c.strokeText(txt, 0, 0); c.fillStyle = fill; c.fillText(txt, 0, 0); c.restore();
  };
  line(L1, 70, 60, '#ffd21f', '#8f0d12'); line(L2, 140, 50, '#e0262b', '#ffffff');
  tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
  return tex;
}

/* la voix : synthèse vocale du navigateur (rien à télécharger). Pas de voix si le jeu est muet ou si le navigateur n'en a pas. */
const synth = () => (typeof speechSynthesis !== 'undefined' ? speechSynthesis : null);
function speak() {
  const s = synth(); if (!s || Sound.muted || s.speaking || s.pending) return;
  try {
    const u = new SpeechSynthesisUtterance(VOICE); u.lang = 'fr-FR'; u.rate = 1.12; u.pitch = 0.8; u.volume = 0.85;
    const fr = s.getVoices().filter(v => /^fr/i.test(v.lang)), v = fr.find(v => /paul|claude|henri|thomas|male|homme/i.test(v.name)) || fr[0]; if (v) u.voice = v;   // une voix d'homme s'il y en a une
    s.speak(u);
  } catch (e) { /* pas de voix : la bulle suffit */ }
}
function hush() { const s = synth(); if (s && (s.speaking || s.pending)) s.cancel(); }

function load(scene) {
  loading = true;
  makeChar({ ...LOOK }).then(char => {
    const bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: bubbleTex(), transparent: true, depthWrite: false, depthTest: false }));   // toujours visible, même derrière un mur ou un toit
    bubble.userData.noToon = true; bubble.renderOrder = 20; bubble.visible = false; scene.add(bubble);
    char.group.visible = false; char.group.name = 'pnj-brandish';
    B = { char, bubble, pos: new THREE.Vector3(), yaw: 0, spd: 0, shown: false, go: false, t: 1.2, on: false };
  }).catch(e => { console.warn('Brandish introuvable', e); });   // loading reste vrai : on ne réessaie pas à chaque image
}

/**
 * À appeler à chaque image.
 * o = { scene, show (le dresseur se promène à pied), quiet (dialogue, menu : il se tait), ground(x, z, yRef) → hauteur du sol }
 */
export function updateBrandish(dt, p, o) {
  const want = !!(o.show && p && p.tpos);
  if (!want) { if (B) { if (B.char.group.visible) hush(); B.char.group.visible = false; B.bubble.visible = false; B.shown = false; B.on = false; B.char.shouting = false; } return; }
  if (!B) { if (!loading) load(o.scene); return; }
  dt = Math.min(dt, 0.05);
  const b = B, c = b.char, g = c.group, tp = p.tpos, ty = p.tyaw || 0;
  let dx = tp.x - b.pos.x, dz = tp.z - b.pos.z, d = Math.hypot(dx, dz);
  // trop loin (porte, téléportation, bateau, vol…) : il réapparaît juste derrière le dresseur. On ne lui échappe pas.
  if (!b.shown || d > 32 || Math.abs(b.pos.y - tp.y) > 9) {
    b.pos.set(tp.x - Math.sin(ty) * 2.4 - Math.cos(ty) * 0.9, tp.y, tp.z - Math.cos(ty) * 2.4 + Math.sin(ty) * 0.9);
    b.pos.y = Math.max(o.ground(b.pos.x, b.pos.z, tp.y), tp.y - 0.5);
    b.yaw = ty; b.spd = 0; b.go = false; b.shown = true; c.setBase('idle');
    dx = tp.x - b.pos.x; dz = tp.z - b.pos.z; d = Math.hypot(dx, dz);
  }
  // il repart quand le dresseur s'éloigne, s'arrête à deux pas de lui (deux seuils : pas de va-et-vient à la limite)
  if (!b.go && d > FAR) b.go = true; else if (b.go && d < NEAR) b.go = false;
  const goal = b.go ? Math.min(19, 3.5 + (d - NEAR) * 4.5) : 0;                // plus le dresseur est loin, plus il se dépêche (il rattrape la course)
  b.spd += (goal - b.spd) * (1 - Math.exp(-dt * (goal > b.spd ? 7 : 12)));
  if (b.spd > 0.05 && d > 1e-3) { const st = Math.min(Math.max(0, d - NEAR * 0.9), b.spd * dt); b.pos.x += dx / d * st; b.pos.z += dz / d * st; }
  const gy = Math.max(o.ground(b.pos.x, b.pos.z, tp.y), tp.y - 0.5);
  b.pos.y += (gy - b.pos.y) * (1 - Math.exp(-dt * 14));
  // il regarde où il va ; arrêté, il regarde le dresseur (pour bien lui crier dessus)
  let dy = Math.atan2(dx, dz) - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += dy * (1 - Math.exp(-dt * 10));
  const base = b.spd > 9.5 ? 'run' : b.spd > 0.7 ? 'walk' : 'idle';
  if (base !== c.base && !(base !== 'idle' && c.base !== 'idle' && Math.abs(b.spd - 9.5) < 1.2)) c.setBase(base);   // pas de bascule marche / course à la limite
  g.position.copy(b.pos); g.rotation.y = b.yaw; g.visible = true;
  // le slogan, encore et encore
  if (o.quiet) { if (b.on) { b.on = false; b.t = 0.8; hush(); } }
  else if ((b.t -= dt) <= 0) {
    b.on = !b.on; b.t = b.on ? SHOUT : PAUSE;
    if (b.on) { speak(); c.expr && c.expr('joy', SHOUT, 1); if (b.spd < 0.5) c.play('cheer'); }
  }
  c.shouting = b.on;   // la bouche bouge pendant qu'il crie
  const s = b.bubble; s.visible = b.on;
  if (b.on) {
    const k = Math.min(1, (SHOUT - b.t) * 7) * Math.min(1, b.t * 5), wob = 1 + Math.sin(performance.now() / 70) * 0.025;
    s.scale.set(5.6 * k * wob, 1.75 * k * wob, 1); s.position.set(b.pos.x, b.pos.y + c.height + 1.35 + Math.sin(performance.now() / 160) * 0.07, b.pos.z);
  }
}

/** pour les tests / le débogage */
export function brandishState() { return B ? { pos: B.pos.clone(), visible: B.char.group.visible, spd: B.spd, base: B.char.base, on: B.on } : null; }
