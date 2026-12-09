/* =====================================================================
   DIALOGUES façon Pokémon
   - grande boîte de texte centrée en bas, nom du personnage, texte qui
     s'écrit lettre par lettre, ▼ pour continuer
   - choix (Oui / Non, liste) affichés au-dessus de la boîte
   Touches : Espace / Entrée / E (la touche « parler ») ou clic = continuer ; touche gardée enfoncée = le texte défile vite ; ↑ ↓ pour les choix
   ===================================================================== */
import { Sound } from './audio.js';

const $ = id => document.getElementById(id);
export const DLG = { open: false, speed: 1 };   // speed : 0.5 lent, 1 normal, 2 rapide
let advance = null, typing = false, skip = false, choice = null, heldAt = 0;

document.body.insertAdjacentHTML('beforeend', `
<div id="dlg" class="hidden">
  <div class="dlg-choices hidden" id="dlgChoices"></div>
  <div class="dlg-box" id="dlgBox">
    <div class="dlg-name" id="dlgName"></div>
    <p class="dlg-text" id="dlgText"></p>
    <span class="dlg-next" id="dlgNext"><kbd data-k="act">E</kbd> ▼</span>
  </div>
</div>`);
$('dlgBox').addEventListener('click', () => next());
$('dlg').addEventListener('mousedown', e => e.preventDefault());   // des clics rapides ne surlignent plus le texte en bleu (double-clic = sélection d'un mot)

function next() {
  if (choice) return;
  if (typing) { skip = true; return; }
  if (advance) { const f = advance; advance = null; Sound.sfx && Sound.sfx('click', 0.25, 0.05); f(); }
}
/** Ouvre la boîte (sinon elle s'ouvre toute seule au premier say) */
export function openDialog() { DLG.open = true; $('dlg').classList.remove('hidden'); Sound.dialogDuck && Sound.dialogDuck(true); }
export function closeDialog() { Sound.dialogDuck && Sound.dialogDuck(false); DLG.open = false; $('dlg').classList.add('hidden'); $('dlgChoices').classList.add('hidden'); }
/**
 * Affiche une réplique. name = nom affiché (ou null pour un texte de narration).
 * Le texte peut contenir {b}mot{/b} pour du gras coloré.
 */
/* la devise de la Team Pflicht (même mal prononcée) s'affiche en violet, lettres qui tremblent */
const MOTTO = /(?:f+l+i+s+h+t+i+n+|f+a+z+e+n+|f+u+c+h+t+e+)(?:[\s,]+(?:f+l+i+s+h+t+i+n+|f+a+z+e+n+|f+u+c+h+t+e+))*/gi;
const MINT_RE = /M+E+N+T+H+E+[E!]*/g;
function mottoFx(html) { html = html.replace(MINT_RE, m => '<span class="mint-shout">' + [...m].map((c, i) => `<i style="animation-delay:${(-i * 0.05).toFixed(2)}s">${c}</i>`).join('') + '</span>'); return html.replace(MOTTO, m => '<span class="pf-motto">' + [...m].map((c, i) => c === ' ' ? ' ' : `<i style="animation-delay:${(-i * 0.06).toFixed(2)}s">${c}</i>`).join('') + '</span>'); }
export function say(name, text, opts = {}) {
  openDialog();
  const nm = $('dlgName'), tx = $('dlgText'), nx = $('dlgNext');
  nm.textContent = name || ''; nm.classList.toggle('hidden', !name); nm.style.background = opts.color || '';
  nx.classList.add('hidden');
  const html = mottoFx(text.replace(/[<>&]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c])).replace(/\{b\}(.*?)\{\/b\}/g, '<b>$1</b>'));
  return new Promise(res => {
    typing = DLG.typing = true; skip = false; tx.innerHTML = '';
    const plain = text.replace(/\{\/?b\}/g, ''); let i = 0;
    const step = () => {
      if (skip || i >= plain.length) { tx.innerHTML = html; typing = DLG.typing = false; nx.classList.remove('hidden'); advance = res; if (opts.auto) setTimeout(() => { if (advance === res) next(); }, opts.auto); return; }
      i = Math.min(plain.length, i + Math.max(1, Math.round(DLG.speed * 1.5)));
      tx.textContent = plain.slice(0, i);
      if (i % 3 === 0 && Sound.ctx && !opts.silent) Sound.tone(560 + (i % 5) * 40, Sound.now(), 0.03, 'square', 0.012);
      setTimeout(step, 22 / DLG.speed);
    };
    step();
  });
}
/** Pose une question avec des choix ; renvoie l'index choisi */
export async function ask(name, text, options, opts = {}) {
  await sayNoWait(name, text, opts);
  const box = $('dlgChoices'); box.innerHTML = ''; box.classList.remove('hidden');
  return new Promise(res => {
    let sel = 0;
    const btns = options.map((o, i) => { const b = document.createElement('button'); b.className = 'dlg-choice'; b.innerHTML = typeof o === 'string' ? o : o.html; b.addEventListener('mouseenter', () => { sel = i; draw(); }); b.addEventListener('click', () => pick(i)); box.appendChild(b); return b; });
    const draw = () => btns.forEach((b, i) => b.classList.toggle('sel', i === sel));
    const pick = i => { choice = null; box.classList.add('hidden'); Sound.blip && Sound.blip(); res(i); };
    choice = { up: () => { sel = (sel + btns.length - 1) % btns.length; draw(); Sound.sfx && Sound.sfx('click', 0.2); }, down: () => { sel = (sel + 1) % btns.length; draw(); Sound.sfx && Sound.sfx('click', 0.2); }, ok: () => pick(sel), cancel: () => pick(options.length - 1) };
    draw();
  });
}
/* même chose que say mais sans attendre le clic (pour les questions) */
function sayNoWait(name, text, opts) {
  return new Promise(res => { say(name, text, opts).then(() => {}); const wait = () => { if (!typing) { advance = null; $('dlgNext').classList.add('hidden'); res(); } else setTimeout(wait, 30); }; wait(); });
}
/** Gestion du clavier : renvoie true si la touche a été utilisée par le dialogue */
export function dialogKey(e) {
  if (!DLG.open) return false;
  if (choice) {
    if (['ArrowUp', 'KeyW'].includes(e.code)) choice.up();
    else if (['ArrowDown', 'KeyS'].includes(e.code)) choice.down();
    else if (['Enter', 'Space', 'KeyE'].includes(e.code)) { if (!e.repeat) choice.ok(); }   // jamais avec une touche restée enfoncée : on ne répond pas à une question sans l'avoir lue
    else if (e.code === 'Escape') choice.cancel();
    e.preventDefault(); return true;
  }
  // un appui = la suite ; touche gardée enfoncée = le texte défile (un pas toutes les 110 ms : fin de l'écriture, puis réplique suivante)
  if (['Enter', 'Space', 'KeyE'].includes(e.code)) { e.preventDefault(); const t = performance.now(); if (!e.repeat || t - heldAt > 110) { heldAt = t; next(); } }
  return true;
}
