/* =====================================================================
   RÈGLES DE PROGRESSION — plafond de niveau par arène
   Tant que l'arène suivante n'est pas battue, les Pokémon du joueur ne
   peuvent pas dépasser le niveau de l'as de son Champion : impossible de
   « farmer » pour écraser l'arène, il faut une vraie stratégie.
   maxLevelCap[arene_id] = niveau maximum AVANT d'avoir battu cette arène.
   ===================================================================== */
export const maxLevelCap = { arene: 14, arene2: 20, arene3: 25, arene4: 33, arene5: 43, arene6: 50, arene7: 56, arene8: 63 };
/* l'ordre des arènes (badge1 → arene, badge2 → arene2, …) */
export const ARENA_ORDER = ['arene', 'arene2', 'arene3', 'arene4', 'arene5', 'arene6', 'arene7', 'arene8'];
export const LEAGUE_CAP = 100;
export const PRE_LEAGUE_CAP = 88;

/** nombre de badges (flags badge1…badge8) */
export function badgeCount(p) {
  const f = p && p.adv && p.adv.flags; if (!f) return 0;
  let n = 0; while (n < ARENA_ORDER.length && f['badge' + (n + 1)]) n++;
  return n;
}
/** la prochaine arène à battre (ou null si toutes sont battues) */
export function nextArena(p) { const n = badgeCount(p); return n < ARENA_ORDER.length ? ARENA_ORDER[n] : null; }
/** plafond de niveau actuel ; hors mode aventure (pas de flags), aucun plafond */
export function levelCap(p) {
  if (!p || !p.adv || !p.adv.flags) return LEAGUE_CAP;
  const a = nextArena(p);
  if (a) return maxLevelCap[a] || LEAGUE_CAP;
  return LEAGUE_CAP;   // huit badges : plus aucun plafond, on peut monter jusqu'au niveau 100 avant même la Ligue
}
/** niveau de référence des dresseurs qui se règlent sur le joueur (QG Flichte) : comme le plafond, mais sans bondir à 100 dès le 8e badge */
export function scaleCap(p) { const cap = levelCap(p); return cap < LEAGUE_CAP || !p || !p.adv || !p.adv.flags || p.adv.flags.ligue ? cap : PRE_LEAGUE_CAP; }
