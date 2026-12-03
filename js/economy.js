/* =====================================================================
   ÉCONOMIE : prix des Pokémon et des objets, rangs, argent
   ===================================================================== */
import { ECO, ITEMS, BALLS } from './config.js';
import { DEX } from './data/pokedex.js';

export const SIZE = Object.fromEntries(ECO.sizes.map(([id, label, scale, weight, mult]) => [id, { id, label, scale, weight, mult }]));
export function rollSize() {
  const tot = ECO.sizes.reduce((s, x) => s + x[3], 0); let r = Math.random() * tot;
  for (const s of ECO.sizes) { r -= s[3]; if (r <= 0) return s[0]; } return 'normal';
}
/** Prix de revente d'un Pokémon (rareté × niveau × taille × alpha × shiny) */
export function monValue(m) {
  const base = ECO.baseValue[m.legend ? 'legend' : m.rarity] || 150;
  let v = base * (1 + (m.level || 10) / 40) * (SIZE[m.sizeClass || 'normal']?.mult || 1);
  const sp = DEX[m.dex], stage = sp && sp.from ? (DEX[sp.from] && DEX[sp.from].from ? 2 : 1) : 0;
  v *= 1 + stage * 0.35;   // une forme évoluée vaut plus cher
  if (m.alpha) v *= ECO.alphaMult;
  if (m.shiny) v *= ECO.shinyMult;
  return Math.round(v / 10) * 10;
}
export const itemValue = id => ITEMS[id]?.price || 0;
export const fmt = n => Math.round(n).toLocaleString('fr-FR') + ' ₽';
export const STARS = { c: '★', u: '★★', r: '★★★', legend: '★★★★' };
export const RARITY_NAME = { c: 'Commun', u: 'Peu commun', r: 'Rare', legend: 'Légendaire' };

export function rankOf(xp) {
  let i = 0; for (let k = 0; k < ECO.ranks.length; k++) if (xp >= ECO.ranks[k].xp) i = k;
  const cur = ECO.ranks[i], next = ECO.ranks[i + 1];
  return { level: i + 1, name: cur.name, xp, next: next ? next.xp : null, progress: next ? (xp - cur.xp) / (next.xp - cur.xp) : 1 };
}
export const ballById = id => BALLS.find(b => b.id === id);
