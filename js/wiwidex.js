/* =====================================================================
   LA QUÊTE DU WIWIDEX
   - attraper 20 espèces différentes de chaque génération (1 à 9)
   - récompense : l'objet clé « Charme WiWi »
   - WiWiDex complet ET Ligue battue : les Îles Célestes s'ouvrent
   Le compteur lit le Pokédex (p.dexCaught) : une espèce compte dès sa
   capture (ou son évolution), même si on la relâche ensuite.
   ===================================================================== */
import { DEX } from './data/pokedex.js';

export const WIWI_GOAL = 20;
/** dernier numéro de chaque génération */
const GEN_END = [151, 251, 386, 493, 649, 721, 809, 905, 1025];
export const genOf = dex => (DEX[dex] && DEX[dex].gen) || GEN_END.findIndex(m => dex <= m) + 1;   // gen : formes régionales (Axoloto de Paldea → Paldea)

/** progression : [{ gen, n, goal }] pour les générations 1 à 9 */
export function wiwidexProgress(p) {
  const out = GEN_END.map((_, i) => ({ gen: i + 1, n: 0, goal: WIWI_GOAL }));
  for (const d of p.dexCaught || []) { if (!DEX[d]) continue; const g = genOf(+d); if (g > 0) out[g - 1].n++; }
  return out;
}
export const wiwidexComplete = p => wiwidexProgress(p).every(g => g.n >= g.goal);
/** la Ligue (Conseil des 4 puis Maître) : drapeau posé quand on la bat */
export const ligueBattue = p => !!(p.adv && p.adv.flags && p.adv.flags.ligue);
export const hasCharmeWiwi = p => !!(p.adv && p.adv.flags && p.adv.flags.charmeWiwi);
export const celestesOuvertes = p => wiwidexComplete(p) && ligueBattue(p);

/**
 * à appeler quand le Pokédex ou la Ligue changent : donne le Charme WiWi dès que le WiWiDex
 * est complet, puis ouvre les Îles Célestes quand la Ligue est aussi battue.
 * Renvoie les messages à afficher (vide s'il ne se passe rien de nouveau).
 */
export function checkWiwidex(p) {
  const f = p.adv && p.adv.flags; if (!f) return [];
  const msgs = [];
  if (!f.charmeWiwi && wiwidexComplete(p)) {
    f.charmeWiwi = true;
    msgs.push('🔮 WiWiDex complet ! Tu reçois le {b}Charme WiWi{/b} et le cadre de profil arc-en-ciel !');
    if (!ligueBattue(p)) msgs.push('Reviens après avoir vaincu la {b}Ligue{/b} pour les {b}Îles Célestes{/b} !');
  }
  if (f.charmeWiwi && !f.celestes && ligueBattue(p) && wiwidexComplete(p)) {
    f.celestes = true;
    msgs.push('☁️ Accès aux {b}Îles Célestes{/b} débloqué !');
  }
  return msgs;
}

/** les répliques du PNJ du WiWiDex, selon l'avancement */
export function wiwidexLines(p) {
  const prog = wiwidexProgress(p), done = prog.filter(g => g.n >= g.goal).length;
  const intro = [
    'Bienvenue dans la quête du {b}WiWiDex{/b} ! Réunis {b}20 Pokémon différents de chaque génération{/b}, de la 1re à la 9e.',
    'Tous les Pokémon nécessaires se trouvent dans le jeu : hautes herbes, îles de l\'archipel, évolutions… Chacun peut compléter la collecte !',
    'En finissant le WiWiDex, tu obtiens le {b}Charme WiWi{/b} ! Et si tu as aussi battu la {b}Ligue{/b}, les {b}Îles Célestes{/b} s\'ouvrent à toi.',
  ];
  if (!hasCharmeWiwi(p)) {
    const manque = prog.filter(g => g.n < g.goal).map(g => `Gén. ${g.gen} : ${g.n}/${g.goal}`).join(' · ');
    return [...intro, `Tu as complété {b}${done}/9{/b} générations. Il te manque encore : ${manque}.`, 'Suis ta progression directement dans le {b}Menu{/b} (touche Échap) !'];
  }
  if (!ligueBattue(p)) return ['Le {b}Charme WiWi{/b} brille dans ton sac ! Ton WiWiDex est complet, bravo !', 'Reviens après avoir vaincu la {b}Ligue{/b} pour les {b}Îles Célestes{/b} !'];
  return ['WiWiDex complet et Ligue vaincue… Tu es une légende vivante !', 'Accès aux {b}Îles Célestes{/b} débloqué.'];
}

/** l'image du Charme WiWi (détourée) */
export const CHARME_IMG = 'assets/objets/charme_wiwi.png';
export function charmeImg(cls = '') { const im = document.createElement('img'); im.src = CHARME_IMG; im.alt = 'Charme WiWi'; im.draggable = false; if (cls) im.className = cls; return im; }
/** la remise du Charme WiWi : il apparaît en grand, avec des rayons de lumière (comme un badge) */
export function charmeAward() {
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'badge-award charme-award'; ov.style.setProperty('--c', '#b98bff');
    ov.innerHTML = `<div class="ba-rays"></div><div class="ba-glow"></div><img src="${CHARME_IMG}" alt=""><div class="ba-name">Charme WiWi</div><div class="ba-sub">WiWiDex complet · 20 Pokémon de chaque génération !</div>`;
    document.body.appendChild(ov);
    let done = false;
    const key = e => { if (['Space', 'Enter', 'KeyE', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); end(); } };
    const end = () => { if (done) return; done = true; window.removeEventListener('keydown', key, true); ov.classList.add('out'); setTimeout(() => { ov.remove(); res(); }, 450); };
    setTimeout(() => { if (done) return; ov.addEventListener('click', end); window.addEventListener('keydown', key, true); }, 900);
    setTimeout(end, 5200);
  });
}
if (typeof Image !== 'undefined') { const i = new Image(); i.src = CHARME_IMG; }
