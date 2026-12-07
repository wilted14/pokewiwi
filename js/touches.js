/* =====================================================================
   TOUCHES CONFIGURABLES
   Chaque action du jeu a une touche (code physique du clavier, donc la
   même place sur un clavier AZERTY ou QWERTY). Le joueur peut toutes les
   changer dans Menu → Options ; le choix est gardé sur ce navigateur.
   Le jeu lit les déplacements dans `keys` sous un code « virtuel » fixe
   (celui par défaut de l'action) : il n'a pas à connaître la touche choisie.
   ===================================================================== */
const STORE = 'pokewiwi-touches';

/** [action, libellé, touche par défaut] */
export const ACTIONS = [
  ['up', '⬆️ Avancer', 'KeyW'],
  ['down', '⬇️ Reculer', 'KeyS'],
  ['left', '⬅️ Gauche (tourner en bateau)', 'KeyA'],
  ['right', '➡️ Droite (tourner en bateau)', 'KeyD'],
  ['run', '💨 Courir / accélérer le bateau', 'ShiftLeft'],
  ['jump', '⤴️ Sauter', 'Space'],
  ['act', '💬 Parler / interagir / accoster', 'KeyE'],
  ['bag', '🎒 Sac à dos', 'KeyI'],
  ['team', '⚔️ Équipe', 'KeyP'],
  ['map', '🗺️ Carte', 'KeyC'],
  ['dex', '📕 Pokédex', 'KeyX'],
  ['lots', '🏆 Lots', 'KeyL'],
  ['cap', '⛵ Choisir une île (près du bateau)', 'KeyT'],
  ['ball', '🔵 Boat Ball : ranger / relancer le bateau', 'KeyB'],
  ['comp', '🔴 Victini : le rentrer / le faire sortir de sa ball', 'KeyV'],
  ['time', '🌓 Changer l’heure', 'KeyH'],
  ['mute', '🔊 Couper / remettre le son', 'KeyM'],
];
export const DEFAULT = Object.fromEntries(ACTIONS.map(([a, , c]) => [a, c]));
/** code « virtuel » lu par le jeu dans `keys` pour les actions tenues (déplacement, course, saut) */
export const HELD = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', jump: 'Space' };
/** touches réservées : on ne peut pas les attribuer */
export const RESERVED = new Set(['Escape', 'Tab', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight']);

export const BIND = Object.assign({}, DEFAULT, (() => { try { return JSON.parse(localStorage.getItem(STORE) || '{}'); } catch { return {}; } })());
for (const a in BIND) if (!(a in DEFAULT)) delete BIND[a];
let REV = {};
const rebuild = () => { REV = {}; for (const a in BIND) REV[BIND[a]] = a; };
rebuild();
const save = () => { try { localStorage.setItem(STORE, JSON.stringify(BIND)); } catch { } };

/** action liée à une touche (ou null). Maj droite compte comme la touche de course si c'est Maj gauche. */
export function actOf(code) {
  const a = REV[code]; if (a) return a;
  if (code === 'ShiftRight' && BIND.run === 'ShiftLeft') return 'run';
  if (code === 'ControlRight' && BIND.run === 'ControlLeft') return 'run';
  return null;
}
/** change la touche d'une action ; si elle servait déjà, les deux actions échangent leurs touches. Renvoie l'action échangée. */
export function setKey(act, code) {
  const other = REV[code], old = BIND[act];
  if (other === act) return null;
  BIND[act] = code; if (other) BIND[other] = old;
  rebuild(); save(); refreshKeyLabels();
  return other || null;
}
export function resetKeys() { Object.assign(BIND, DEFAULT); rebuild(); save(); refreshKeyLabels(); }
/** touche actuelle d'une action, à partir de son code par défaut (sert à la manette) */
export function boundFromDefault(code) { const a = ACTIONS.find(x => x[2] === code); return a ? BIND[a[0]] : code; }

/* ---------- nom lisible d'une touche (selon la disposition du clavier quand le navigateur la donne) ---------- */
let LAYOUT = null;
try { navigator.keyboard && navigator.keyboard.getLayoutMap && navigator.keyboard.getLayoutMap().then(m => { LAYOUT = m; refreshKeyLabels(); }).catch(() => { }); } catch { }
const FR = /^fr/i.test(navigator.language || '');
const AZERTY = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', Semicolon: 'M', KeyM: ',' };
const NAMES = { Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', CapsLock: 'Verr. Maj', Backspace: 'Retour', Delete: 'Suppr', Insert: 'Inser', Home: 'Début', End: 'Fin', PageUp: 'Page ↑', PageDown: 'Page ↓', Enter: 'Entrée', Escape: 'Échap', Tab: 'Tab', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', ContextMenu: 'Menu' };
export function keyName(code) {
  if (!code) return '—';
  if (NAMES[code]) return NAMES[code];
  const l = LAYOUT && LAYOUT.get(code);
  if (l && l.trim()) return l.toUpperCase();
  if (FR && !LAYOUT && AZERTY[code]) return AZERTY[code];
  if (/^Key[A-Z]$/.test(code)) return code.slice(3);
  if (/^Digit\d$/.test(code)) return code.slice(5);
  if (/^Numpad/.test(code)) return 'Pavé ' + code.slice(6).replace('Add', '+').replace('Subtract', '−').replace('Multiply', '×').replace('Divide', '÷').replace('Decimal', ',');
  return code;
}
export const keyOf = act => keyName(BIND[act]);

/** met à jour tous les <kbd data-k="action"> de la page */
export function refreshKeyLabels() {
  document.querySelectorAll('kbd[data-k]').forEach(k => { k.textContent = keyOf(k.dataset.k); });
}
