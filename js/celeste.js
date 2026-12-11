/* =====================================================================
   LES ÎLES CÉLESTES — le passage du monde 3D au monde 2D en pixels
   Après la Ligue, Séraphine attend au milieu de Bourg-Pépère. Elle fait choisir UN Pokémon de l'équipe :
   là-haut, l'aventure repart de zéro (ce Pokémon au niveau 10, un petit sac). L'équipe et le sac du monde 3D
   ne bougent pas, on les retrouve en revenant.
   Le monde 2D est une page à part (dossier iles-celestes/) affichée par-dessus le jeu ; elle parle au jeu par
   l'objet window.__celeste préparé ici. Son état (équipe, sac, position) est rangé dans la sauvegarde : p.adv.celeste.
   ===================================================================== */
import { THREE, camera, composer, renderer } from './core.js';
import { DEX, MOVES } from './combat.js';
import { BIND, setKey, resetKeys, keyName } from './touches.js';

export const CEL = { open: false, paused: false, frame: null };
let K = null;   // les outils d'aventure.js (dialogues, fondu, sauvegarde…)
export function initCeleste(ctx) { K = ctx; }
const wait = ms => new Promise(r => setTimeout(r, ms));

/* ---------- les espèces et leurs attaques, traduites pour le moteur de combat 2D ---------- */
const STAT_DROP = { growl: 'atk', charm: 'atk', 'baby-doll-eyes': 'atk', 'play-nice': 'atk', 'feather-dance': 'atk', 'tail-whip': 'def', leer: 'def', screech: 'def' };
// attaques dont l'effet spécial ferait n'importe quoi en « simple coup » : on ne les apprend pas là-haut
const SKIP = new Set(['self-destruct', 'explosion', 'misty-explosion', 'dream-eater', 'focus-punch', 'last-resort', 'belch', 'snore', 'synchronoise', 'final-gambit', 'memento', 'steel-beam', 'mind-blown', 'chloroblast', 'fake-out']);   // Bluff ne fait peur qu'au premier tour : le moteur 2D ne sait pas le limiter
// effets en plus que le moteur 2D sait jouer : statut (avec sa chance en %), peur, priorité ; les attaques de statut qui font autre chose en plus restent ici
const AILS = new Set(['PAR', 'BRN', 'PSN', 'SLP', 'GEL', 'CNF']), NO_AIL = new Set(['flatter', 'swagger', 'teeter-dance', 'toxic-thread']);
const extra = (id, m) => { const o = {}; if (m.prio > 0) o.prio = m.prio; if (AILS.has(m.ail)) { o.ail = m.ail; o.p = m.ailP || 100; if (id === 'toxic' || id === 'poison-fang') o.tox = 1; } if (m.flinch) o.fl = m.flinch; return Object.keys(o).length ? o : null; };
function move2d(id) {
  const m = MOVES[id]; if (!m || SKIP.has(id)) return null;
  if (m.pow > 0) return { n: m.name, type: m.type, cat: m.cat === 'phy' ? 'P' : 'S', pow: m.pow, acc: m.acc || 0, pp: m.pp || 10, ex: extra(id, m) };
  if (m.cat === 'sta' && AILS.has(m.ail) && !NO_AIL.has(id)) return { n: m.name, type: m.type, cat: 'E', pow: 0, acc: m.acc || 0, pp: m.pp || 20, ex: extra(id, m) };
  if (STAT_DROP[id]) return { n: m.name, type: m.type, cat: 'E', pow: 0, acc: m.acc || 100, pp: m.pp || 20, ex: { stat: STAT_DROP[id] } };
  return null;
}
function species2d(dex) {
  const s = DEX[dex]; if (!s) return null;
  const learn = []; for (const [l, id] of s.learn || []) { const v = move2d(id); if (v) learn.push([l, v]); }
  return { name: s.name, types: s.types.slice(), stats: ['pv', 'atk', 'def', 'spa', 'spd', 'spe'].map(k => s.stats[k]), rate: s.catch || 45, exp: s.exp || 60, learn };
}

/* ---------- la scène à Bourg-Pépère : le héros de face, Séraphine à côté, une caméra de cinéma ---------- */
const FEET_V = 0.722, HEAD_V = 0.086, FEET_U = 0.375;   // où le héros doit se trouver dans l'image (la maquette 2D est réglée là-dessus)
let heroH = 0;
function stage(p, npc) {
  const g = p.trainer.group;
  if (!heroH) { const b = new THREE.Box3().setFromObject(g); heroH = Math.max(1.5, b.max.y - g.position.y); }
  const h = heroH, home = npc.home;
  // le héros juste à gauche de Séraphine, tourné vers la caméra ; dans son dos, l'arche de la Route 1
  p.tpos.set(home.x - 0.8 * h, home.y, home.z); p.tpos.y = K.heightAt(p.tpos.x, p.tpos.z); p.tvy = 0; p.tyaw = 0;
  g.position.copy(p.tpos); g.rotation.y = 0;
  npc.char.group.position.copy(home); npc.char.lookAt(p.tpos.x, p.tpos.z);
  // la caméra : devant le héros, réglée pour qu'il occupe la même place à l'écran que dans la maquette
  const asp = renderer.domElement.width / renderer.domElement.height, cropV = Math.min(1, asp / (16 / 9)), cropH = Math.min(1, (16 / 9) / asp), t = Math.tan(camera.fov * Math.PI / 360);
  const yf = 0.5 + (FEET_V - 0.5) * cropV, yh = 0.5 + (HEAD_V - 0.5) * cropV, xc = 0.5 + (FEET_U - 0.5) * cropH;
  const pitch = 0.14, aF = Math.atan((2 * yf - 1) * t) + pitch, aH = Math.atan((1 - 2 * yh) * t) - pitch;
  const d = h / (Math.tan(aF) + Math.tan(Math.max(0.02, aH))), yc = d * Math.tan(aF), beta = Math.atan((1 - 2 * xc) * t * asp);
  const pos = new THREE.Vector3(p.tpos.x, p.tpos.y + yc, p.tpos.z + d);
  const dir = new THREE.Vector3(Math.sin(beta), -Math.tan(pitch), -Math.cos(beta));   // regard vers le nord, tourné un peu à droite : le héros passe à gauche de l'image
  const look = pos.clone().addScaledVector(dir, 10);
  K.ADV.cine = { snap: true, pos, look };
  return { pos, look };
}
/** deux images du jeu (avec et sans le héros), recadrées en 16:9, et la place des pieds du héros dans l'image */
function shoot(p, cam) {
  const src = renderer.domElement;
  camera.position.copy(cam.pos); camera.lookAt(cam.look); camera.updateMatrixWorld();
  let sw = src.width, sh = src.height, sx = 0, sy = 0;
  if (sw / sh > 16 / 9) { sw = sh * 16 / 9; sx = (src.width - sw) / 2; } else { sh = sw * 9 / 16; sy = (src.height - sh) / 2; }
  const grab = () => { composer.render(); const c = document.createElement('canvas'); c.width = 1280; c.height = 720; c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, 1280, 720); return c; };
  const a = grab(); p.trainer.group.visible = false; const b = grab(); p.trainer.group.visible = true; composer.render();
  const v = p.tpos.clone().project(camera), px = (v.x * 0.5 + 0.5) * src.width, py = (0.5 - v.y * 0.5) * src.height;
  return { a, b, hx: (px - sx) / sw * 1280, hy: (py - sy) / sh * 720 };
}

/* ---------- ouvrir le monde 2D, puis en revenir ---------- */
const warn = on => { const w = document.getElementById('gpuWarn'); if (w) w.style.display = on ? '' : 'none'; };   // le message « le jeu tourne lentement » parle du monde 3D : on le cache tant qu'on est en pixels
const quiet = () => { const S = K.Sound; if (!S) return; try { S.setMusic && S.setMusic(null); S.setAmbience && S.setAmbience(null); } catch (e) { } };   // là-haut, le monde 2D joue ses propres musiques : celle du monde 3D se tait (elle revient au retour)
function openFrame(p, mode, photos, start) {
  return new Promise(done => {
    const f = document.createElement('iframe'); CEL.frame = f; f.id = 'celesteFrame'; f.title = 'Les Îles Célestes';
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;z-index:99990;opacity:0;transition:opacity .35s ease;background:transparent';
    const state = p.adv.celeste && p.adv.celeste.team ? p.adv.celeste : null;
    window.__celeste = {
      mode, photos, state, start, species: species2d,
      volume: () => K.Sound && K.Sound.muted ? 0 : 1,
      keys: { bind: BIND, set: setKey, reset: resetKeys, name: keyName },   // les touches choisies dans Menu → Options : les mêmes là-haut, et on peut les y changer
      opt(k, v) { if (window.__pwOpt) window.__pwOpt(k, v); },              // volume des sons, vitesse du texte
      store(s) { p.adv.celeste = Object.assign({}, s, { in: true }); },
      save() { K.saveGame(true); },
      title() { if (confirm('Retourner à l’écran titre ? Tout ce qui n’a pas été sauvegardé sera perdu.')) location.reload(); },
      ready() { f.style.opacity = '1'; CEL.focus(); warn(false); quiet(); setTimeout(() => { if (CEL.frame === f) { CEL.paused = true; quiet(); } }, 450); },   // le monde 3D se met en pause derrière
      async back() {
        CEL.paused = false; warn(true); if (p.adv.celeste) p.adv.celeste.in = false;
        await wait(160); f.style.opacity = '0'; await wait(380); f.remove(); CEL.frame = null; window.__celeste = null; window.focus(); done();
      },
    };
    f.src = 'iles-celestes/index.html?h=' + Math.floor(Date.now() / 36e5);
    document.body.appendChild(f);
  });
}
CEL.focus = () => { const f = CEL.frame; if (f) { try { f.focus(); f.contentWindow && f.contentWindow.focus(); } catch (e) { } } };
addEventListener('focus', () => CEL.focus());

/** le voyage complet : mise en scène, prise de vue, monde 2D, puis retour à Bourg-Pépère */
export async function goCeleste(p, npc, { start = null, resume = false } = {}) {
  if (CEL.open) return; CEL.open = true; K.ADV.lock = true; document.body.classList.add('cine');
  try {
    await K.fade(true);
    const cam = stage(p, npc); K.snapCam && K.snapCam();
    await wait(320);
    if (!resume) { await K.fade(false); await wait(550); }
    const photos = shoot(p, cam);
    const opened = openFrame(p, resume ? 'ville' : 'voyage', photos, start);
    if (resume) { await wait(900); await K.fade(false); }
    await opened;
    npc.char.play && npc.char.play('wave');
    await K.say('Séraphine', 'Te revoilà à Bourg-Pépère, en relief et en couleurs ! Les Îles Célestes te restent ouvertes : reviens me voir quand tu veux.');
  } finally {
    K.closeDialog(); K.ADV.cine = null; K.snapCam && K.snapCam(); document.body.classList.remove('cine'); K.ADV.lock = false; CEL.open = false; CEL.paused = false;
  }
}
