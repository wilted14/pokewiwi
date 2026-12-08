/* =====================================================================
   MODE STRATÉGIQUE
   1. IA des dresseurs : vise le K.O., couvre les faiblesses, pose des pièges,
      inflige des statuts, se renforce quand c'est sans danger, se soigne,
      et CHANGE de Pokémon quand le match-up est mauvais (en anticipant
      les attaques du joueur).
   2. Équipes cohérentes : nature adaptée au rôle, IV/EV selon le rang
      du dresseur, objet tenu, et un set de 4 capacités réfléchi.
   Ce module complète la classe Battle (combat.js) sans la modifier.
   ===================================================================== */
import { Battle, MOVES, HELD, species, typeEff, maxHp, calcStats, ensureBattleData, SPREAD, SPREAD_ALL } from './combat.js';

/* ---------- outils ---------- */
const STATS = ['pv', 'atk', 'def', 'spa', 'spd', 'spe'];
const HAZARDS = { 'stealth-rock': 'rocks', spikes: 'spikes', 'toxic-spikes': 'tspikes', 'sticky-web': 'web' };
const SETUP_OK = new Set(['swords-dance', 'dragon-dance', 'calm-mind', 'nasty-plot', 'bulk-up', 'quiver-dance', 'shell-smash', 'coil', 'shift-gear', 'hone-claws', 'work-up', 'growth', 'agility', 'rock-polish', 'iron-defense', 'amnesia', 'cosmic-power', 'curse', 'victory-dance', 'tidy-up']);
const PROTECT = new Set(['protect', 'detect', 'kings-shield', 'spiky-shield', 'baneful-bunker', 'silk-trap', 'burning-bulwark', 'obstruct']);
const PIVOT = new Set(['u-turn', 'volt-switch', 'flip-turn', 'parting-shot', 'teleport']);
const ABSORB = { Électrik: ['volt-absorb', 'motor-drive', 'lightning-rod'], Eau: ['water-absorb', 'storm-drain', 'dry-skin'], Feu: ['flash-fire', 'well-baked-body'], Plante: ['sap-sipper'], Sol: ['earth-eater'] };
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

/** le statut serait-il sans effet sur ce Pokémon ? */
function statusImmune(B, j, ail, id) {
  const t = B.types(j), a = B.ab(j), m = B.act(j);
  if (m.status && m.status !== 'KO' && ail !== 'CNF') return true;
  if (ail === 'CNF') return B.sides[j].vol.cnf > 0 || a === 'own-tempo';
  if (B.sides[j].cond.safeguard) return true;
  if (ail === 'PSN') return t.includes('Poison') || t.includes('Acier') || a === 'immunity' || a === 'poison-heal';
  if (ail === 'BRN') return t.includes('Feu') || a === 'water-veil' || a === 'guts';
  if (ail === 'PAR') return t.includes('Électrik') || a === 'limber' || (id === 'thunder-wave' && (t.includes('Sol') || a === 'volt-absorb'));
  if (ail === 'SLP') return a === 'insomnia' || a === 'vital-spirit' || a === 'sweet-veil' || (/spore|powder/.test(id || '') && t.includes('Plante'));
  if (ail === 'GEL') return t.includes('Glace');
  return false;
}

/** dégâts estimés (sans aléa) de la capacité mv du camp i sur le camp j */
function estDmg(B, i, j, mv) {
  const M0 = MOVES[mv.id]; if (!M0 || M0.cat === 'sta' || M0.ohko) return 0;
  const M = { ...M0, id: mv.id }, type = B.moveType(i, M);
  const fa = B.ab(j); if (ABSORB[type] && ABSORB[type].includes(fa)) return 0;
  const eff = B.eff(i, j, type); if (eff === 0) return 0;
  if (fa === 'wonder-guard' && eff <= 1) return 0;
  if (fa === 'levitate' && type === 'Sol' && !B.field.gravity) return 0;
  let fx; try { fx = B.fixedDmg(i, j, M); } catch { fx = undefined; }
  if (fx === null) return 0;
  if (typeof fx === 'number') return fx;
  let pow = M.pow > 1 ? M.pow : 0;
  if (!pow) { try { pow = B.power(i, j, M, true) || 0; } catch { pow = 0; } }
  if (!pow) return 0;
  const r0 = B.rand; let d = 0;
  B.rand = () => 0.5;
  try { d = B.damage(i, j, { ...M, pow }, type).dmg; } catch { d = 0; } finally { B.rand = r0; }
  if (M.hits) d *= M.hits[0] === 2 && M.hits[1] === 5 ? (B.ab(i) === 'skill-link' ? 5 : 3) : (M.hits[0] + M.hits[1]) / 2;
  if (CHARGE_SLOW(M.id, B, i)) d *= 0.5;
  return d * ((M.acc || 100) / 100);
}
const CHARGE_IDS = new Set(['solar-beam', 'solar-blade', 'sky-attack', 'razor-wind', 'skull-bash', 'fly', 'dig', 'dive', 'bounce', 'phantom-force', 'shadow-force', 'meteor-beam', 'electro-shot', 'freeze-shock', 'ice-burn', 'hyper-beam', 'giga-impact', 'blast-burn', 'frenzy-plant', 'hydro-cannon', 'rock-wrecker', 'roar-of-time', 'prismatic-laser', 'eternabeam']);
function CHARGE_SLOW(id, B, i) { if (!CHARGE_IDS.has(id)) return false; if ((id === 'solar-beam' || id === 'solar-blade') && B.weather() === 'sun') return false; return B.item(i) !== 'herbe_pouvoir'; }

/** meilleure attaque du camp i sur le camp j : { idx, dmg, prio } */
function bestHit(B, i, j, usableOnly = true) {
  let best = { idx: -1, dmg: 0, prio: 0 };
  B.movesOf(i).forEach((mv, k) => {
    if (usableOnly && (mv.pp <= 0 || B.cantUse(i, k))) return;
    const d = estDmg(B, i, j, mv); if (d > best.dmg) best = { idx: k, dmg: d, prio: (MOVES[mv.id] || {}).prio || 0 };
  });
  return best;
}
/** le camp i agit-il avant le camp j (à priorité égale) ? */
const faster = (B, i, j) => (B.field.room ? -1 : 1) * (B.stat(i, 'spe') - B.stat(j, 'spe')) > 0;

/** évalue un Pokémon de réserve (idx) du camp i face à l'adversaire actuel : plus c'est haut, mieux c'est */
function matchup(B, i, idx) {
  const s = B.sides[i], j = B.foe(i), keepA = s.active, keepV = s.vol;
  const m = s.mons[idx]; if (!m || m.hp <= 0) return -9;
  s.active = idx; s.vol = { st: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0, eva: 0 }, cnf: 0, flinch: false, sleep: 0 };
  try {
    const foe = B.act(j), out = Math.min(1, bestHit(B, i, j, false).dmg / Math.max(1, foe.hp));
    const inc = Math.min(1.5, bestHit(B, j, i, true).dmg / Math.max(1, m.hp));
    let haz = 0; const c = s.cond; if (c.rocks && B.ab(i) !== 'magic-guard') haz += typeEff('Roche', B.types(i)) / 8;
    if (c.spikes && B.grounded(i)) haz += [0, 1 / 8, 1 / 6, 1 / 4][c.spikes];
    const fast = faster(B, i, j) ? 0.15 : 0;
    return out * 1.0 - inc * 1.1 - haz * (maxHp(m) / Math.max(1, m.hp)) + fast + (m.hp / maxHp(m)) * 0.2;
  } finally { s.active = keepA; s.vol = keepV; }
}

/** rang du dresseur : 0 = dresseur ordinaire, 1 = fort (rival, sous-chef, as), 2 = Champion */
export function trainerTier(tr) {
  if (!tr) return 0;
  if (tr.tier != null) return tr.tier;
  if (tr.leader || /champion|maître|conseil/i.test(tr.title || '')) return 2;
  if (/rival|sous-chef|admin|chef|disciple/i.test(tr.title || '') || (tr.team || []).some(t => t.ace)) return 1;
  return 0;
}

/* ---------- 1. choix d'action ---------- */
const baseChoice = Battle.prototype.aiChoice;
Battle.prototype.aiChoice = function (i) {
  const s = this.sides[i];
  if (s.wild || s.tier == null) return baseChoice.call(this, i);
  try { return smartChoice(this, i); } catch (e) { console.warn('IA', e); return baseChoice.call(this, i); }
};

function smartChoice(B, i) {
  const s = B.sides[i], j = B.foe(i), me = B.act(i), foe = B.act(j), v = s.vol, tier = s.tier;
  const lk = B.lockedIdx(i); if (lk != null) return { type: 'move', idx: lk };
  const myHp = me.hp / maxHp(me), foeLeft = B.sides[j].mons.filter(m => m.hp > 0).length;
  const iFirst = faster(B, i, j);
  const mine = bestHit(B, i, j), theirs = bestHit(B, j, i);
  const threat = theirs.dmg / Math.max(1, me.hp);   // > 1 : je risque le K.O. ce tour
  const willDie = threat >= 1 && (!iFirst || theirs.prio > 0);
  const opts = [];
  B.movesOf(i).forEach((mv, k) => {
    if (mv.pp <= 0 || B.cantUse(i, k)) return; const M = MOVES[mv.id]; if (!M) return;
    const id = mv.id; let sc = 0;
    if (M.cat !== 'sta') {
      const d = estDmg(B, i, j, mv), frac = Math.min(1, d / Math.max(1, foe.hp));
      sc = frac * 100 * (foe.hp / maxHp(foe) < 1 ? 1 : 0.95);
      if (d >= foe.hp) { sc += 60; if ((M.prio || 0) > 0 && !iFirst) sc += 40; if ((M.acc || 100) >= 100) sc += 10; }
      else if ((M.prio || 0) > 0 && willDie) sc += 25;   // dernier coup avant de tomber
      // Destruction & co. : seulement en dernier recours (PV bas ou K.O. inévitable)
      if (['explosion', 'self-destruct', 'misty-explosion', 'final-gambit', 'memento'].includes(id)) sc *= myHp < 0.35 || willDie ? 1 : 0.25;
      if (M.drain > 0 && myHp < 0.6) sc *= 1.15;
      if (M.drain < 0) sc *= 0.92;
      if (M.stats && M.self === false && M.stats.some(x => x[1] < 0) && d < foe.hp) sc *= 0.9;   // Close Combat & co.
      if (PIVOT.has(id) && tier >= 1 && s.mons.some((m, q) => q !== s.active && m.hp > 0) && threat > 0.5) sc += 15;
      if (CHARGE_IDS.has(id) && CHARGE_SLOW(id, B, i) && threat > 0.5) sc *= 0.5;
      if (id === 'knock-off' && B.item(j)) sc += 8;
      if (id === 'fake-out' && v.enterTurn !== B.turn + 1) sc = 0;
      if (id === 'fake-out' && v.enterTurn === B.turn + 1) sc += 30;
    } else {
      if (B.useless(i, id)) sc = 0.5;
      else if (HAZARDS[id]) sc = foeLeft >= 2 && !willDie ? (B.turn < 3 ? 62 : 38) * (tier >= 1 ? 1 : 0.7) : 3;
      else if (M.ail && !M.pow) sc = statusImmune(B, j, M.ail, id) || B.sides[j].vol.sub ? 0.5 : willDie ? 8 : M.ail === 'SLP' ? 66 : M.ail === 'PAR' ? (iFirst ? 38 : 56) : M.ail === 'BRN' ? (calcStats(foe).atk >= calcStats(foe).spa ? 58 : 30) : M.ail === 'PSN' ? (foe.hp / maxHp(foe) > 0.5 ? 50 : 25) : 30;
      else if (M.heal || id === 'rest' || id === 'roost' || id === 'synthesis' || id === 'moonlight' || id === 'morning-sun' || id === 'slack-off' || id === 'soft-boiled') sc = myHp < 0.45 && threat < 0.5 ? 75 : myHp < 0.6 && threat < 0.35 ? 45 : 2;
      else if (M.stats && M.self && SETUP_OK.has(id)) {
        const st = M.stats[0][0], lvl = v.st[st] || 0;
        sc = threat < 0.35 && myHp > 0.55 && lvl < 2 && mine.dmg < foe.hp ? 58 - lvl * 15 : 3;
      }
      else if (M.stats && M.self === false) sc = threat < 0.3 && myHp > 0.6 ? 14 : 3;   // Rugissement, Grimace…
      else if (PROTECT.has(id)) sc = v.protN ? 0.5 : (['PSN', 'BRN'].includes(foe.status) || B.sides[j].vol.leech || B.item(i) === 'restes' ? 30 : willDie && tier >= 1 ? 22 : 5);
      else if (id === 'substitute') sc = myHp > 0.5 && threat < 0.25 ? 35 : 2;
      else if (id === 'leech-seed') sc = 42;
      else if (['reflect', 'light-screen', 'aurora-veil'].includes(id)) sc = theirs.dmg > 0 && myHp > 0.5 ? 34 : 4;
      else if (['taunt'].includes(id)) sc = 18;
      else if (id === 'trick-room') {   // Distorsion : seulement si notre équipe est plus lente que le Pokémon d'en face (et jamais pour l'annuler)
        if (B.field.room) sc = 0.5;
        else { const alive = s.mons.filter(m => m.hp > 0), avg = alive.reduce((a, m) => a + calcStats(m).spe, 0) / Math.max(1, alive.length); sc = avg < calcStats(foe).spe ? (willDie ? 10 : 72) : 4; }
      }
      else if (['roar', 'whirlwind'].includes(id)) sc = Object.values(B.sides[j].vol.st || {}).some(x => x >= 2) ? 70 : 6;
      else if (['haze', 'clear-smog'].includes(id)) sc = Object.values(B.sides[j].vol.st || {}).some(x => x >= 2) ? 65 : 2;
      else sc = 12;
    }
    opts.push([k, Math.max(0.1, sc)]);
  });
  // ----- changer de Pokémon ? -----
  const sw = switchPlan(B, i, mine, theirs, threat, willDie, opts);
  if (sw != null) { s.switches = (s.switches || 0) + 1; s.lastSwitch = B.turn + 1; return { type: 'switch', idx: sw }; }
  if (!opts.length) return { type: 'move', idx: -1 };
  // erreurs « humaines » selon le rang : un dresseur ordinaire ne joue pas toujours le meilleur coup
  const noise = [0.45, 0.2, 0.08][tier] || 0.2;
  opts.forEach(o => { o[1] *= 1 - noise / 2 + B.rand() * noise; });
  opts.sort((x, y) => y[1] - x[1]);
  const slip = [0.15, 0.05, 0][tier] || 0;
  return { type: 'move', idx: B.rand() < slip && opts.length > 1 ? opts[1][0] : opts[0][0] };
}

function switchPlan(B, i, mine, theirs, threat, willDie, opts) {
  const s = B.sides[i], j = B.foe(i), tier = s.tier, me = B.act(i);
  if (tier < 1 || B.trapped(i)) return null;
  const maxSw = tier >= 2 ? 4 : 2;
  if ((s.switches || 0) >= maxSw || s.lastSwitch === B.turn) return null;   // pas de va-et-vient
  const bench = s.mons.map((m, k) => k).filter(k => k !== s.active && s.mons[k].hp > 0);
  if (!bench.length) return null;
  const foe = B.act(j);
  if (mine.dmg >= foe.hp && (!willDie || faster(B, i, j))) return null;   // je peux le mettre K.O. : on reste
  // bloqué par un objet Choix sur une capacité inutile
  const ch = s.vol.choice != null ? B.movesOf(i)[s.vol.choice] : null;
  const choiceBad = ch && estDmg(B, i, j, ch) < foe.hp * 0.15 && !(MOVES[ch.id] && MOVES[ch.id].cat === 'sta');
  const cur = matchup(B, i, s.active);
  let best = null, bestSc = -9;
  for (const k of bench) { if (s.mons[k].ace && bench.length > 1) continue; const sc = matchup(B, i, k); if (sc > bestSc) { bestSc = sc; best = k; } }
  if (best == null) return null;
  const gain = bestSc - cur;
  const meHp = me.hp / maxHp(me);
  if (choiceBad && gain > 0.05) return best;
  if (willDie && meHp > 0.35 && gain > 0.35 && mine.dmg < foe.hp * 0.6) return best;
  if (threat > 0.7 && mine.dmg < foe.hp * 0.3 && gain > 0.55) return best;
  // les Champions anticipent : un Pokémon qui ne fait presque rien et encaisse lourdement est rappelé
  if (tier >= 2 && mine.dmg < foe.hp * 0.15 && threat > 0.4 && gain > 0.4 && B.rand() < 0.7) return best;
  return null;
}

/* ---------- 2. remplaçant après un K.O. / Demi-Tour ---------- */
Battle.prototype.aiReplace = function (i, opts) {
  const s = this.sides[i];
  opts = opts || (this.duo ? benchOf(this, i) : s.mons.map((m, k) => k).filter(k => k !== s.active && s.mons[k].hp > 0));
  if (!opts.length) return -1;
  if (s.tier == null || s.wild) return opts[0];
  const pool = opts.filter(k => !s.mons[k].ace); const list = pool.length ? pool : opts;   // l'as passe en dernier
  if (s.tier === 0) return list[0];
  let best = list[0], bs = -9; for (const k of list) { const sc = matchup(this, i, k); if (sc > bs) { bs = sc; best = k; } }
  return best;
};

/* ---------- CT de pièges : qui peut les apprendre ? ---------- */
const CT_TYPES = { 'stealth-rock': ['Roche', 'Sol', 'Acier', 'Dragon'], spikes: ['Sol', 'Insecte', 'Acier', 'Poison', 'Plante'], 'toxic-spikes': ['Poison', 'Insecte', 'Plante'], 'sticky-web': ['Insecte'],
  // CT stratégiques du Duo : la capacité de la liste d'apprentissage, ou un type qui « colle »
  tailwind: ['Vol', 'Dragon'], 'trick-room': ['Psy', 'Spectre', 'Fée'], 'u-turn': ['Insecte', 'Vol', 'Ténèbres', 'Combat'], 'volt-switch': ['Électrik'], 'flip-turn': ['Eau'],
  taunt: ['Ténèbres', 'Combat', 'Vol', 'Spectre'], 'will-o-wisp': ['Feu', 'Spectre', 'Psy'], 'thunder-wave': ['Électrik', 'Normal', 'Psy', 'Fée'], 'knock-off': ['Ténèbres', 'Combat', 'Poison', 'Insecte'],
  'rock-slide': ['Roche', 'Sol', 'Combat', 'Acier', 'Dragon'], 'dazzling-gleam': ['Fée', 'Psy'], earthquake: ['Sol', 'Roche', 'Combat', 'Dragon', 'Acier'], 'ice-beam': ['Glace', 'Eau'],
  thunderbolt: ['Électrik'], flamethrower: ['Feu', 'Dragon'], 'shadow-ball': ['Spectre', 'Psy', 'Ténèbres'], 'close-combat': ['Combat'], 'dragon-dance': ['Dragon'], 'calm-mind': ['Psy', 'Fée'],
  'swords-dance': ['Acier', 'Combat', 'Plante', 'Insecte', 'Ténèbres', 'Normal'], 'nasty-plot': ['Ténèbres', 'Psy', 'Spectre', 'Feu'],
  'fake-out': ['Normal', 'Combat', 'Ténèbres'], 'follow-me': ['Normal', 'Fée'], 'rage-powder': ['Insecte', 'Plante'], 'ally-switch': ['Psy', 'Fée', 'Spectre'], 'iron-defense': ['Acier', 'Roche'], 'wide-guard': ['Roche', 'Combat', 'Acier'] };
const CT_ALL = new Set(['protect', 'helping-hand', 'endure', 'rest', 'substitute', 'sleep-talk', 'facade']);   // tout le monde peut les apprendre
export function ctCompatible(m, id) {
  const sp = species(m.dex); if (!sp || !MOVES[id]) return false;
  if (CT_ALL.has(id)) return true;
  if (sp.learn.some(([, x]) => x === id)) return true;
  if (sp.types.some(t => (CT_TYPES[id] || []).includes(t))) return true;
  // les CT du vendeur : un Pokémon apprend les capacités de son propre type
  return !CT_TRAPS.has(id) && sp.types.includes(MOVES[id].type);
}
const CT_TRAPS = new Set(['stealth-rock', 'spikes', 'toxic-spikes', 'sticky-web']);   // les pièges gardent leurs règles à eux

/* ---------- 3. équipes de dresseurs ---------- */
const NAT = { physFast: 'jovial', physSlow: 'rigide', specFast: 'timide', specSlow: 'modeste', wallDef: 'malin', wallSpd: 'prudent' };
/** rôle d'une espèce d'après ses statistiques de base */
export function roleOf(dex) {
  const b = (species(dex) || {}).stats || { pv: 50, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 };
  const phys = b.atk >= b.spa, off = Math.max(b.atk, b.spa), bulk = b.pv + b.def + b.spd;
  const wall = bulk > off * 3.2 && off < 90;
  return { phys, fast: b.spe >= 85, wall, frail: bulk < 190, b };
}
function pickMoves(dex, level, role, tier, rand) {
  const sp = species(dex); if (!sp) return null;
  const ids = []; for (const [l, id] of sp.learn) if (l <= level && MOVES[id] && !ids.includes(id)) ids.push(id);
  const types = sp.types, cat = role.phys ? 'phy' : 'spe';
  const val = id => { const M = MOVES[id]; if (!M || M.cat === 'sta' || !M.pow || M.pow < 2 || M.ohko) return 0; let v = M.pow * ((M.acc || 100) / 100) * (types.includes(M.type) ? 1.5 : 1) * (M.cat === cat ? 1 : 0.6); if (M.hits) v *= 3; if (CHARGE_IDS.has(id)) v *= 0.55; if (M.drain < 0) v *= 0.9; if (M.prio > 0) v *= 0.85; return v; };
  const dmg = ids.filter(id => val(id) > 0).sort((a, b) => val(b) - val(a));
  const out = [];
  // 1) la meilleure attaque STAB de chaque type
  for (const t of types) { const m = dmg.find(id => MOVES[id].type === t && !out.includes(id)); if (m) out.push(m); }
  // 2) une couverture : le meilleur type qui ne double pas un type déjà pris
  const cov = dmg.find(id => !out.includes(id) && !out.some(o => MOVES[o].type === MOVES[id].type) && val(id) > 40); if (cov) out.push(cov);
  // 3) une capacité de soutien : piège (rangs 1-2), statut, renforcement ou soin
  const sup = ids.filter(id => MOVES[id].cat === 'sta');
  const prefer = [
    tier >= 1 && sup.find(id => HAZARDS[id]),
    sup.find(id => ['spore', 'sleep-powder', 'hypnosis', 'yawn'].includes(id)),
    sup.find(id => ['toxic', 'will-o-wisp', 'thunder-wave', 'glare', 'stun-spore'].includes(id)),
    sup.find(id => SETUP_OK.has(id) && MOVES[id].stats && MOVES[id].stats.some(([k]) => k === (role.phys ? 'atk' : 'spa') || k === 'spe')),
    role.wall && sup.find(id => MOVES[id].heal || ['roost', 'rest', 'synthesis', 'moonlight', 'morning-sun', 'slack-off', 'soft-boiled', 'recover', 'wish'].includes(id)),
    sup.find(id => id === 'leech-seed' || id === 'substitute' || PROTECT.has(id)),
  ].filter(Boolean);
  if (prefer.length && out.length < 4) out.push(prefer[0]);
  if (role.wall && prefer[1] && out.length < 4 && !out.includes(prefer[1])) out.push(prefer[1]);
  // 4) on complète : d'abord des types nouveaux, puis du soutien, et seulement ensuite des doublons de type
  for (const id of dmg) { if (out.length >= 4) break; if (!out.includes(id) && !out.some(o => MOVES[o].type === MOVES[id].type)) out.push(id); }
  for (const id of prefer) { if (out.length >= 4) break; if (!out.includes(id)) out.push(id); }
  for (const id of sup.filter(id => SETUP_OK.has(id) || MOVES[id].heal || MOVES[id].ail)) { if (out.length >= 4) break; if (!out.includes(id)) out.push(id); }
  for (const id of dmg) { if (out.length >= 4) break; if (!out.includes(id)) out.push(id); }
  for (const id of ids.slice().reverse()) { if (out.length >= 4) break; if (!out.includes(id)) out.push(id); }
  if (!out.some(id => val(id) > 0) && dmg[0]) out[0] = dmg[0];
  return out.slice(0, 4).map(id => ({ id, pp: MOVES[id].pp }));
}
function pickItem(m, role, tier, moves, used) {
  const a = m.ability, ids = moves.map(x => x.id), types = (species(m.dex) || {}).types || [];
  const cand = [];
  if (a === 'guts' || a === 'flare-boost') cand.push('orbe_flamme');
  if (a === 'poison-heal' || a === 'toxic-boost') cand.push('orbe_toxik');
  if (ids.some(id => MOVES[id] && MOVES[id].drain > 0) && role.wall) cand.push('grosseracine');
  if (ids.some(id => CHARGE_IDS.has(id) && !['hyper-beam', 'giga-impact'].includes(id))) cand.push('herbe_pouvoir');
  if (ids.some(id => id === 'shell-smash' || id === 'close-combat' || id === 'superpower')) cand.push('herbe_blanche');
  if (role.wall) cand.push(types.includes('Poison') ? 'boue_noire' : 'restes', 'casque_brut', 'veste_combat');
  if (role.frail) cand.push('ceinture_force');
  if (role.wall && (species(m.dex) || {}).evo && species(m.dex).evo.some(e => species(e.to))) cand.unshift('evoluroc');   // Évoluroc sur un Pokémon pas encore évolué
  if (ids.some(id => MOVES[id] && MOVES[id].hits && MOVES[id].hits[1] === 5)) cand.unshift('des_pipes');
  if (ids.some(id => ['reflect', 'light-screen', 'aurora-veil'].includes(id))) cand.unshift('lumargile');
  const allAtk = ids.every(id => MOVES[id] && MOVES[id].cat !== 'sta');
  if (role.phys) cand.push(role.fast ? 'orbe_vie' : allAtk ? 'bandeau_choix' : 'orbe_vie');
  else cand.push(role.fast ? 'orbe_vie' : allAtk ? 'lunettes_choix' : 'orbe_vie');
  if (allAtk && !role.fast && role.b.spe >= 60) cand.push('mouchoir_choix');
  if (allAtk) cand.push('veste_combat');
  if (types.includes('Électrik') || types.includes('Acier') || types.includes('Feu')) cand.push('ballon');
  cand.push('ceinture_pro', 'grelot_coque', 'vulne_assurance', 'sitrus', 'restes', 'prine');
  if (tier < 2) return cand.find(x => !used.has(x) && ['sitrus', 'restes', 'prine', 'ceinture_force', 'orbe_vie'].includes(x)) || 'sitrus';
  return cand.find(x => !used.has(x) && HELD[x]) || 'sitrus';
}
/** Pokémon d'un dresseur, prêt au combat (t = entrée de tr.team) */
export function buildTrainerMon(t, tr, idx, rand = Math.random) {
  const tier = trainerTier(tr), role = roleOf(t.dex);
  const m = { dex: t.dex, level: t.level, rarity: 'c', ace: !!t.ace, nick: t.nick }; if (t.ability) m.ability = t.ability; if (t.shiny) m.shiny = true;
  if (t.form) { m.form = t.form; m.baseOv = { ...t.form.stats }; m.typesOv = t.form.types.slice(); if (t.form.ability) m.abilityOv = t.form.ability; if (t.form.name) m.nick = t.form.name; }   // Primo-Groudon, Méga-Rayquaza…
  // capacités : celles imposées par le scénario sont respectées
  if (t.moves) m.moves = t.moves.map(id => ({ id, pp: (MOVES[id] || { pp: 10 }).pp }));
  else if (tier >= 1 || t.ace) m.moves = pickMoves(t.dex, t.level, role, tier, rand) || undefined;
  // nature selon le rôle
  m.nature = t.nature || (tier >= 1 || t.ace ? (role.wall ? (role.b.def >= role.b.spd ? NAT.wallSpd : NAT.wallDef) : role.phys ? (role.fast ? NAT.physFast : NAT.physSlow) : (role.fast ? NAT.specFast : NAT.specSlow)) : undefined);
  // IV : Champions parfaits, dresseurs forts bons, dresseurs ordinaires au hasard
  if (tier >= 1) { m.ivs = {}; for (const k of STATS) m.ivs[k] = tier >= 2 ? 31 : 16 + Math.floor(rand() * 16); }
  // EV : 252 / 252 / 4 (progressifs avec le niveau pour ne pas écraser le début de l'aventure)
  if (t.evs) m.evs = { ...t.evs };
  else if (tier >= 1 || t.ace) {
    const cap = Math.min(252, Math.round(t.level * (tier >= 2 ? 6 : 4))), main = role.wall ? 'pv' : role.phys ? 'atk' : 'spa', sec = role.wall ? (role.b.def >= role.b.spd ? 'def' : 'spd') : 'spe';
    m.evs = { [main]: cap, [sec]: cap, [role.wall ? (role.phys ? 'atk' : 'spa') : 'pv']: Math.min(4, cap) };
  }
  ensureBattleData(m, rand);
  if (t.types) m.types = t.types.slice();
  // objet tenu
  if (t.item !== undefined) m.item = t.item;
  else if (tier >= 2 || (tier === 1 && (t.ace || rand() < 0.5)) || (t.ace && t.level >= 20)) { tr._items = tr._items || new Set(); m.item = pickItem(m, role, tier, m.moves, tr._items); tr._items.add(m.item); }
  return m;
}

/* ---------- 4. Duo façon VGC : chaque emplacement note toutes ses options (capacité × cible),
   en tenant compte de ce que son partenaire a déjà décidé ce tour-ci (focus, Coup d'Main, Abri…) ---------- */
const SPEED_CTRL = new Set(['tailwind', 'trick-room', 'icy-wind', 'electroweb']);
const REDIRECT = new Set(['follow-me', 'rage-powder']);
/** les Pokémon sur le banc (sans compter celui que le partenaire a déjà au combat quand l'équipe est partagée) */
export function benchOf(B, i) {
  const s = B.sides[i], al = B.duo ? B.sides[i ^ 2] : null;
  return s.mons.map((m, k) => k).filter(k => k !== s.active && s.mons[k].hp > 0 && !(al && al.mons === s.mons && al.active === k) && !(B.pending && B.pending[i ^ 2] === k && al && al.mons === s.mons));
}
/** à quel point les adversaires menacent l'emplacement i (fraction de ses PV, le pire des deux + la somme) */
function threatOn(B, i) {
  const hp = Math.max(1, B.act(i).hp); let worst = 0, sum = 0, outsped = 0;
  for (const k of B.foes(i)) { if (B.act(k).hp <= 0) continue; const h = bestHit(B, k, i); const r = h.dmg / hp; worst = Math.max(worst, r); sum += r; if (h.prio > 0 || faster(B, k, i)) outsped = Math.max(outsped, r); }
  return { worst, sum, outsped };
}
/** ce que le Pokémon t pourrait infliger à notre camp (le pire, en fraction de PV) */
function dangerOf(B, t) { let w = 0; for (const k of B.foes(t)) if (B.act(k).hp > 0) w = Math.max(w, bestHit(B, t, k).dmg / Math.max(1, B.act(k).hp)); return w; }
Battle.prototype.duoChoice = function (i) {
  const B = this, me = B.act(i), al = i ^ 2, allyUp = B.sides[al] && B.act(al).hp > 0;
  const foes = B.foes(i).filter(k => B.act(k).hp > 0);
  if (!foes.length || me.hp <= 0) return { type: 'pass' };
  B.plan = B.plan || {};
  const mine = B.plan[al] && B.plan[al].turn === B.turn ? B.plan[al] : null;   // la décision du partenaire, s'il a déjà choisi
  const lk = B.lockedIdx(i);
  if (lk != null) { const t = foes[0]; B.plan[i] = { turn: B.turn, t, dmg: 0 }; return { type: 'move', idx: lk, target: t }; }
  const th = threatOn(B, i), mh = maxHp(me), tier = B.sides[i].tier ?? 1, v = B.sides[i].vol, newIn = v.enterTurn === B.turn + 1;
  const ourSpe = [i, al].filter(k => B.sides[k] && B.act(k).hp > 0).map(k => calcStats(B.act(k)).spe), theirSpe = foes.map(k => calcStats(B.act(k)).spe);
  const slowerTeam = ourSpe.length && theirSpe.length && Math.max(...ourSpe) < Math.min(...theirSpe);
  const opts = [];
  B.movesOf(i).forEach((mv, idx) => {
    if (mv.pp <= 0 || B.cantUse(i, idx)) return; const M = MOVES[mv.id]; if (!M) return; const id = mv.id;
    if (M.cat !== 'sta') {
      if (SPREAD.has(id)) {
        let sc = 0;
        for (const t of foes) { const r = Math.min(1.2, 0.75 * estDmg(B, i, t, mv) / Math.max(1, B.act(t).hp)); sc += r + (r >= 1 ? 0.4 : 0); }
        if (SPREAD_ALL.has(id) && allyUp) { const r = 0.75 * estDmg(B, i, al, mv) / Math.max(1, B.act(al).hp); sc -= 1.5 * Math.min(1, r) + (r >= 1 ? 1 : 0); }
        if (id === 'icy-wind' || id === 'electroweb') sc += slowerTeam ? 0.35 : 0.1;
        opts.push({ idx, t: foes[0], sc, dmg: 0 });
      } else {
        for (const t of foes) {
          const d = estDmg(B, i, t, mv), hp = Math.max(1, B.act(t).hp); let r = d / hp;
          if (id === 'fake-out') { if (!newIn || B.types(t).includes('Spectre') || ['inner-focus', 'shield-dust'].includes(B.ab(t))) continue; r += 0.55 + 0.4 * threatOn(B, t).worst / 2; }
          const allyD = mine && mine.t === t ? mine.dmg : 0;
          let sc = Math.min(1, r) + (r >= 1 ? 0.5 : 0);
          if (allyD) { if (allyD >= hp) sc *= 0.25; else if (allyD + d >= hp) sc += 0.55; }   // pas de K.O. inutile ; focus quand on finit à deux
          if (r >= 1) sc += 0.3 * Math.min(1.5, dangerOf(B, t));   // abattre d'abord le plus dangereux
          if (M.prio > 0 && r >= 1 && !faster(B, i, t)) sc += 0.3;   // Vitesse Extrême pour finir
          opts.push({ idx, t, sc, dmg: d });
        }
      }
      return;
    }
    // capacités de statut
    let sc = 0;
    if (PROTECT.has(id)) sc = v.protN ? 0.02 : (th.outsped >= 0.85 ? 0.85 : th.worst >= 0.6 ? 0.55 : 0.12) + (B.field.room && B.field.room <= 1 ? 0.2 : 0) + (B.sides[i].cond.tailwind === 1 ? 0.1 : 0) - (newIn ? 0.25 : 0);
    else if (id === 'tailwind') sc = B.sides[i].cond.tailwind ? 0 : slowerTeam || theirSpe.some(x => ourSpe.some(y => x > y)) ? 0.95 : 0.3;
    else if (id === 'trick-room') sc = B.field.room ? (slowerTeam ? 0 : 0.5) : slowerTeam ? 1.1 : 0.15;
    else if (id === 'helping-hand') sc = allyUp && (!mine || mine.dmg > 0) ? 0.25 + (mine ? 0.5 * Math.min(1, mine.dmg / Math.max(1, B.act(mine.t).hp)) : 0.3) : 0;
    else if (REDIRECT.has(id)) sc = allyUp && th.worst < 0.7 && threatOn(B, al).worst >= 0.6 ? 0.9 : 0.15;
    else if (id === 'wide-guard') sc = foes.some(k => B.movesOf(k).some(m2 => SPREAD.has(m2.id))) ? 0.45 : 0;
    else if (SETUP_OK.has(id)) sc = th.worst < 0.45 && (v.st.atk + v.st.spa) < 3 ? 0.7 : th.worst < 0.7 ? 0.25 : 0.03;
    else if (B.useless(i, id)) sc = 0;
    else if (M.heal) sc = me.hp < mh * 0.5 ? 0.65 : 0.05;
    else if (M.ail) { const t = foes.find(k => !statusImmune(B, k, M.ail, id)); if (t == null) return; opts.push({ idx, t, sc: 0.35 + (M.ail === 'SLP' ? 0.3 : 0), dmg: 0 }); return; }
    else sc = 0.2;
    if (sc > 0) opts.push({ idx, t: foes[0], sc, dmg: 0 });
  });
  // changement : très menacé, inutile ici, et un remplaçant qui encaisse mieux
  if (tier >= 1) {
    const best = opts.reduce((x, o) => Math.max(x, o.sc), 0), bench = benchOf(B, i);
    if (bench.length && th.outsped >= 1 && best < 0.45 && !B.trapped(i) && B.rand() < 0.6) {
      let bk = -1, bs = -9; for (const k of bench) { const sc = matchup(B, i, k); if (sc > bs) { bs = sc; bk = k; } }
      if (bk >= 0 && bs > 0) { B.plan[i] = { turn: B.turn, t: foes[0], dmg: 0 }; B.pending = B.pending || {}; B.pending[i] = bk; return { type: 'switch', idx: bk }; }
    }
  }
  if (!opts.length) { B.plan[i] = { turn: B.turn, t: foes[0], dmg: 0 }; return { type: 'move', idx: -1, target: foes[0] }; }
  // un peu d'imprévu (moins chez les dresseurs forts)
  const noise = tier >= 2 ? 0.08 : tier === 1 ? 0.18 : 0.35;
  for (const o of opts) o.sc *= 1 - noise / 2 + B.rand() * noise;
  opts.sort((x, y) => y.sc - x.sc);
  const o = opts[0];
  B.plan[i] = { turn: B.turn, t: o.t, dmg: o.dmg };
  return { type: 'move', idx: o.idx, target: o.t };
};
