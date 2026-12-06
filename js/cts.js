/* =====================================================================
   CT DU VENDEUR (Boutiques, après le 6e badge)
   Une CT par capacité que le moteur de combat sait jouer : réutilisable, achetée une fois.
   Classées en ⭐ conseillées Duo · ⚔️ offensif · 🌐 zone · 🛡️ défensif · 🧠 stratégique.
   Les objets s'appellent « ctm_<capacité> » (ex. ctm_tailwind) et vont dans ITEMS.
   ===================================================================== */
import { MOVES, SPREAD } from './combat.js';
import { ITEMS } from './config.js';

// capacités que le moteur ne sait pas jouer (ou qui n'ont rien à faire en CT)
const SKIP = new Set(['struggle', 'sandstorm', 'snowscape']);

// les incontournables du Duo (VGC), avec un conseil
const TIPS = {
  tailwind: 'Double la Vitesse de ton côté du terrain pendant 4 tours. Le contrôle de vitesse préféré des équipes rapides.',
  'trick-room': 'Pendant 5 tours, les plus lents agissent en premier. Essentiel pour les équipes lentes et costaudes.',
  'u-turn': 'Frappe puis laisse entrer un allié frais : on garde l’avantage sans perdre de tour.',
  'volt-switch': 'Frappe puis laisse entrer un allié frais.',
  'flip-turn': 'Frappe puis laisse entrer un allié frais.',
  protect: 'Quasi obligatoire en Duo : esquive un double ciblage, temporise un tour de Vent Arrière ou de Distorsion.',
  'fake-out': 'Priorité +3 : apeure la cible au premier tour. Parfait pour lancer Vent Arrière ou Distorsion tranquille.',
  'follow-me': 'Attire toutes les attaques adverses sur le lanceur pendant le tour : protège ton attaquant.',
  'rage-powder': 'Comme Par Ici : attire les attaques adverses sur le lanceur.',
  'helping-hand': 'Priorité +5 : augmente de 50 % la puissance de l’attaque de ton allié ce tour-ci.',
  'ally-switch': 'Échange la place des deux Pokémon : l’attaque adverse frappe le mauvais côté !',
  'wide-guard': 'Bloque toutes les attaques de zone pendant un tour, pour toute ton équipe.',
  'iron-defense': 'Augmente fortement la Défense : pour encaisser les attaquants physiques.',
  taunt: 'Pendant 3 tours, la cible ne peut plus utiliser de capacités de statut (Distorsion, Vent Arrière, boosts…).',
  'will-o-wisp': 'Brûle la cible : les attaquants physiques sont calmés immédiatement.',
  'thunder-wave': 'Paralyse la cible : pratique pour reprendre l’avantage de vitesse.',
  'knock-off': 'Retire l’objet tenu par la cible (Ceinture Force, Veste de Combat, Baies, Restes…) en frappant fort.',
  'rock-slide': 'Touche les deux adversaires, 30 % de chances d’apeurer chacun. Redoutable sous Vent Arrière.',
  'dazzling-gleam': 'Attaque Fée spéciale qui touche les deux adversaires. Fiable et précise.',
  earthquake: 'Très puissant, mais touche aussi ton allié ! À associer à un Pokémon Vol, Lévitation ou Abri.',
  'heat-wave': 'Attaque Feu spéciale sur les deux adversaires.',
  'icy-wind': 'Touche les deux adversaires et baisse leur Vitesse : contrôle de vitesse et dégâts.',
  snarl: 'Touche les deux adversaires et baisse leur Attaque Spéciale.',
  'ice-beam': 'Une valeur sûre : attaque Glace précise, peut geler la cible.',
  thunderbolt: 'Une valeur sûre : attaque Électrik précise, peut paralyser la cible.',
  flamethrower: 'Une valeur sûre : attaque Feu précise, peut brûler la cible.',
  'shadow-ball': 'Une valeur sûre : attaque Spectre, peut baisser la Défense Spéciale.',
  'close-combat': 'Puissance brute, au prix de la Défense et de la Défense Spéciale du lanceur.',
  'dragon-dance': 'Augmente l’Attaque et la Vitesse : idéal pour les attaquants physiques.',
  'calm-mind': 'Augmente l’Attaque Spéciale et la Défense Spéciale : pour les profils endurants.',
  'swords-dance': 'Augmente l’Attaque de 2 crans d’un coup.',
  'nasty-plot': 'Augmente l’Attaque Spéciale de 2 crans d’un coup.',
  spore: 'Endort la cible à coup sûr.',
  encore: 'Force la cible à répéter sa dernière capacité pendant 3 tours.',
};

// le défensif parmi les capacités de statut
const DEF = new Set(['protect', 'detect', 'wide-guard', 'quick-guard', 'kings-shield', 'spiky-shield', 'baneful-bunker', 'silk-trap', 'obstruct', 'burning-bulwark', 'mat-block', 'crafty-shield', 'endure',
  'substitute', 'reflect', 'light-screen', 'aurora-veil', 'safeguard', 'mist', 'lucky-chant', 'ingrain', 'aqua-ring', 'wish', 'rest']);
const DEF_STATS = new Set(['def', 'spd', 'eva']);
function catOf(id, M) {
  if (M.cat !== 'sta') return SPREAD.has(id) ? 'zone' : 'off';
  if (DEF.has(id) || M.heal > 0) return 'def';
  if (M.self && M.stats && M.stats.length && M.stats.every(([k, v]) => DEF_STATS.has(k) && v > 0)) return 'def';
  return 'strat';
}
function priceOf(id, M, cat) {
  if (TIPS[id]) return M.cat === 'sta' ? 8000 : 9000;
  if (M.cat !== 'sta') return Math.min(9000, Math.max(2000, Math.round((1500 + (M.pow || 40) * 45 + (cat === 'zone' ? 1000 : 0) + (M.prio > 0 ? 1000 : 0)) / 100) * 100));
  return M.stats && M.self ? 6000 : 4000;
}

export const CT_CATS = [
  { id: 'star', icon: '⭐', name: 'Conseillées Duo' },
  { id: 'off', icon: '⚔️', name: 'Offensif' },
  { id: 'zone', icon: '🌐', name: 'Attaques de zone' },
  { id: 'def', icon: '🛡️', name: 'Défensif' },
  { id: 'strat', icon: '🧠', name: 'Stratégique' },
];
/** toutes les CT : { id (objet), move, cat, star, price, type } */
export const CT_LIST = [];
for (const id of Object.keys(MOVES)) {
  const M = MOVES[id]; if (!M || SKIP.has(id) || M.ohko) continue;
  const cat = catOf(id, M), key = 'ctm_' + id;
  // prix divisés : par 3 pour les conseillées Duo, par 2 pour les autres
  const price = Math.max(500, Math.round(priceOf(id, M, cat) / (TIPS[id] ? 3 : 2) / 100) * 100);
  ITEMS[key] = { name: 'CT ' + M.name, emoji: '💿', price: Math.round(price / 2), ct: id, desc: `Apprend ${M.name} : ${TIPS[id] || M.desc || ''} Réutilisable.` };
  CT_LIST.push({ id: key, move: id, cat, star: !!TIPS[id], price, type: M.type });
}
CT_LIST.sort((a, b) => (b.star - a.star) || a.type.localeCompare(b.type, 'fr') || MOVES[a.move].name.localeCompare(MOVES[b.move].name, 'fr'));
export const ctInCat = (c) => c === 'star' ? CT_LIST.filter(x => x.star) : CT_LIST.filter(x => x.cat === c);
