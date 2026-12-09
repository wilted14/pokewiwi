/* =====================================================================
   OÙ TROUVER CHAQUE POKÉMON (pour la quête du WiWiDex)
   L'index est lu directement dans les données du jeu : hautes herbes des
   routes, grotte, îles de l'archipel, légendaires, fossiles, starters…
   puis les évolutions de tout ce qu'on peut attraper.
   ===================================================================== */
import { DEX, evoText } from './combat.js';
import { ISLANDS, ITEMS } from './config.js';
import { REGION, zoneAt } from './aventure.js';
import { ROOMS } from './interieurs.js';
import { FOSSILS } from './fossiles.js';
import { genOf } from './wiwidex.js';

export const GEN_NAMES = ['Kanto', 'Johto', 'Hoenn', 'Sinnoh', 'Unys', 'Kalos', 'Alola', 'Galar', 'Paldea'];
const RANK = { c: 0, u: 1, r: 2, legend: 3 };
const RAR = ['commun', 'peu commun', 'rare', 'légendaire'];

/** dex → [{ ic, where, info }] : toutes les façons d'obtenir chaque espèce */
export function buildLieux(p) {
  const out = new Map(), herbs = new Map();
  const add = (dex, ic, where, info = '') => { if (!out.has(dex)) out.set(dex, []); const L = out.get(dex); if (!L.some(e => e.where === where && e.info === info)) L.push({ ic, where, info }); };
  // hautes herbes : on regroupe par espèce et par lieu (niveaux, rareté, jour / nuit)
  const herb = (dex, where, sp, lv) => {
    const k = dex + '|' + where; let h = herbs.get(k);
    if (!h) herbs.set(k, h = { dex, where, lo: lv[0], hi: lv[1], rank: RANK[sp.rarity] ?? 0, times: new Set() });
    h.lo = Math.min(h.lo, lv[0]); h.hi = Math.max(h.hi, lv[1]); h.rank = Math.min(h.rank, RANK[sp.rarity] ?? 0); h.times.add(sp.time || 'tout');
  };
  for (const pt of REGION.patches || []) { const where = zoneAt(pt.x, pt.z); for (const sp of pt.spawns || []) herb(sp.dex, where, sp, pt.lv); }
  for (const room of Object.values(ROOMS)) {
    if (!room || !room.patches || !room.patches.length) continue;
    const where = String(room.name || 'Grotte').replace(/\s*·\s*Niveau.*$/, '');
    for (const pt of room.patches) for (const sp of pt.spawns || []) herb(sp.dex, where, sp, pt.lv);
  }
  for (const h of herbs.values()) {
    const t = h.times.has('tout') || h.times.size > 1 ? '' : h.times.has('nuit') ? ' · la nuit 🌙' : ' · le jour ☀️';
    add(h.dex, '🌿', h.where, `niv. ${h.lo}–${h.hi} · ${RAR[h.rank]}${t}`);
  }
  // les îles de l'archipel (en bateau depuis Port-Brume)
  for (const isl of ISLANDS) {
    for (const sp of isl.spawns || []) add(sp.dex, '🏝️', isl.name, `archipel · niv. ${isl.levels[0]}–${isl.levels[1]} · ${RAR[RANK[sp.rarity] ?? 0]}`);
    for (const L of [isl.legend, isl.legend && isl.legend.alt]) if (L) add(L.dex, '⭐', isl.name, 'légendaire de l\'archipel · un par jour');
  }
  // les légendaires de l'aventure
  for (const [dex, info] of [[378, 'la stèle en braille du froid'], [377, 'la stèle en braille de la roche'], [379, 'la stèle en braille de l\'acier']]) add(dex, '⭐', 'Ruines ensablées · Route 7', info);
  const f = (p && p.adv && p.adv.flags) || {};
  const r6 = f.r6leg && (f.r6leg !== 648 || f.r6legPris) ? f.r6leg : 0;
  for (const dex of r6 ? [r6] : [245, 898]) add(dex, '⭐', 'Sanctuaire de glace · Route 6', r6 ? 'sur l\'autel de glace' : 'un seul des deux apparaît, au hasard');
  add(648, '✨', "Col de l'Émerveillement · Route Victoire", 'chromatique · une seule dans tout le jeu · dernières hautes herbes avant la Ligue');
  // starters et fossiles
  for (const dex of [906, 909, 912]) add(dex, '🎁', 'Labo du Prof. Fougère', 'Pokémon de départ (un au choix)');
  for (const [id, dex] of Object.entries(FOSSILS)) add(dex, '🦴', 'Maître des fossiles', `à partir du ${ITEMS[id] ? ITEMS[id].name : 'fossile'}`);
  // puis les évolutions de tout ce qu'on peut obtenir (sur plusieurs générations d'évolution)
  for (let pass = 0; pass < 3; pass++) {
    for (const from of [...out.keys()]) {
      for (const e of (DEX[from] && DEX[from].evo) || []) {
        if (!DEX[e.to]) continue;
        add(e.to, '🧬', `Évolution de ${DEX[from].name}`, evoText(e, ITEMS));
      }
    }
  }
  return out;
}

/** les espèces d'une génération : dans le jeu, ou déjà dans le Pokédex du joueur */
export function genList(p, gen, lieux = buildLieux(p)) {
  const caught = p.dexCaught || new Set(), seen = p.dexSeen || new Set(), dexes = new Set();
  for (const d of lieux.keys()) if (genOf(+d) === gen) dexes.add(+d);
  for (const d of caught) if (DEX[d] && genOf(+d) === gen) dexes.add(+d);
  return [...dexes].sort((a, b) => a - b).map(dex => {
    const how = lieux.get(dex) || [];
    // les vrais lieux de capture d'abord, l'évolution ensuite
    how.sort((a, b) => (a.ic === '🧬') - (b.ic === '🧬'));
    return { dex, name: DEX[dex] ? DEX[dex].name : '#' + dex, caught: caught.has(dex) || caught.has(String(dex)), seen: seen.has(dex) || seen.has(String(dex)), how };
  });
}
