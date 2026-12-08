/* =====================================================================
   MOTEUR DE COMBAT POKÉMON (logique pure, sans affichage)
   - statistiques, expérience, niveaux, capacités, évolutions
   - résolution d'un tour : renvoie une liste d'événements que l'interface
     joue (messages, dégâts, statuts…).
   Le moteur est déterministe (graine aléatoire) : deux joueurs en ligne
   pourront s'échanger uniquement leurs choix et obtenir le même combat.
   ===================================================================== */
import { DEX, MOVES } from './data/pokedex.js';
import { TALENTS, DEX_TALENTS } from './data/talents.js';
import './data/ajouts.js';   // Meloetta, Sylveroy, Pamo / Pamoss / Pohmarmotte
export { DEX, MOVES, TALENTS };
// Eau Revoir : absente du Pokédex généré (le moteur la connaît déjà comme capacité de relais)
if (!MOVES['flip-turn']) MOVES['flip-turn'] = { name: 'Eau Revoir', type: 'Eau', cat: 'phy', pow: 60, acc: 100, pp: 20, prio: 0, desc: 'Le lanceur attaque, puis revient à toute vitesse à côté de son Dresseur pour laisser la place à un allié.' };

/* ---------- Types ---------- */
export const TYPE_INFO = {
  Normal: ['#a8a77a', '✦'], Feu: ['#ee8130', '🔥'], Eau: ['#6390f0', '💧'], Plante: ['#7ac74c', '🌿'], 'Électrik': ['#f7d02c', '⚡'], Glace: ['#96d9d6', '❄️'],
  Combat: ['#c22e28', '🥊'], Poison: ['#a33ea1', '☠️'], Sol: ['#e2bf65', '⛰️'], Vol: ['#a98ff3', '🪶'], Psy: ['#f95587', '🔮'], Insecte: ['#a6b91a', '🐛'],
  Roche: ['#b6a136', '🪨'], Spectre: ['#735797', '👻'], Dragon: ['#6f35fc', '🐉'], 'Ténèbres': ['#705746', '🌑'], Acier: ['#b7b7ce', '⚙️'], 'Fée': ['#d685ad', '🧚'],
};
const CHART = {
  Normal: [[], ['Roche', 'Acier'], ['Spectre']],
  Feu: [['Plante', 'Glace', 'Insecte', 'Acier'], ['Feu', 'Eau', 'Roche', 'Dragon'], []],
  Eau: [['Feu', 'Sol', 'Roche'], ['Eau', 'Plante', 'Dragon'], []],
  'Électrik': [['Eau', 'Vol'], ['Électrik', 'Plante', 'Dragon'], ['Sol']],
  Plante: [['Eau', 'Sol', 'Roche'], ['Feu', 'Plante', 'Poison', 'Vol', 'Insecte', 'Dragon', 'Acier'], []],
  Glace: [['Plante', 'Sol', 'Vol', 'Dragon'], ['Feu', 'Eau', 'Glace', 'Acier'], []],
  Combat: [['Normal', 'Glace', 'Roche', 'Ténèbres', 'Acier'], ['Poison', 'Vol', 'Psy', 'Insecte', 'Fée'], ['Spectre']],
  Poison: [['Plante', 'Fée'], ['Poison', 'Sol', 'Roche', 'Spectre'], ['Acier']],
  Sol: [['Feu', 'Électrik', 'Poison', 'Roche', 'Acier'], ['Plante', 'Insecte'], ['Vol']],
  Vol: [['Plante', 'Combat', 'Insecte'], ['Électrik', 'Roche', 'Acier'], []],
  Psy: [['Combat', 'Poison'], ['Psy', 'Acier'], ['Ténèbres']],
  Insecte: [['Plante', 'Psy', 'Ténèbres'], ['Feu', 'Combat', 'Poison', 'Vol', 'Spectre', 'Acier', 'Fée'], []],
  Roche: [['Feu', 'Glace', 'Vol', 'Insecte'], ['Combat', 'Sol', 'Acier'], []],
  Spectre: [['Psy', 'Spectre'], ['Ténèbres'], ['Normal']],
  Dragon: [['Dragon'], ['Acier'], ['Fée']],
  'Ténèbres': [['Psy', 'Spectre'], ['Combat', 'Ténèbres', 'Fée'], []],
  Acier: [['Glace', 'Roche', 'Fée'], ['Feu', 'Eau', 'Électrik', 'Acier'], []],
  'Fée': [['Combat', 'Dragon', 'Ténèbres'], ['Feu', 'Poison', 'Acier'], []],
};
export function typeEff(atk, defTypes) {
  const c = CHART[atk]; if (!c) return 1; let m = 1;
  for (const t of defTypes) { if (c[2].includes(t)) return 0; if (c[0].includes(t)) m *= 2; else if (c[1].includes(t)) m *= 0.5; }
  return m;
}
export const STATUS_NAME = { BRN: 'BRÛ', PSN: 'PSN', PAR: 'PAR', SLP: 'SOM', GEL: 'GEL', KO: 'K.O.' };
export const STAT_NAME = { atk: "l'Attaque", def: 'la Défense', spa: "l'Attaque Spéciale", spd: 'la Défense Spéciale', spe: 'la Vitesse', acc: 'la Précision', eva: "l'Esquive" };

/* ---------- Aléatoire déterministe ---------- */
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/* ---------- Espèces, niveaux, statistiques ---------- */
export const species = dex => DEX[dex] || null;

/* ---------- Talents ---------- */
/** talents possibles d'une espèce : les normaux, puis le talent caché */
export function talentsOf(dex) { const t = DEX_TALENTS[dex]; if (!t) return []; return t.h && !t.n.includes(t.h) ? [...t.n, t.h] : t.n.slice(); }
export const isHiddenTalent = (dex, id) => { const t = DEX_TALENTS[dex]; return !!t && t.h === id && !t.n.includes(id); };
export const talentName = id => TALENTS[id] ? TALENTS[id].name : '—';
export const talentDesc = id => TALENTS[id] ? TALENTS[id].desc : '';
/** Donne (ou corrige après une évolution) le talent d'un Pokémon : on garde le même emplacement */
export function fixTalent(m, rand = Math.random) {
  if (m.abilityOv) { m.ability = m.abilityOv; return; }
  const t = DEX_TALENTS[m.dex]; if (!t || !t.n.length) return;
  const list = talentsOf(m.dex);
  if (!(m.ability && list.includes(m.ability))) {
    let s = m.abilitySlot;
    if (s == null) s = t.h && rand() < 0.05 ? 'h' : Math.floor(rand() * t.n.length);
    m.ability = s === 'h' && t.h ? t.h : t.n[Math.min(s === 'h' ? 0 : s, t.n.length - 1)];
  }
  m.abilitySlot = t.n.includes(m.ability) ? t.n.indexOf(m.ability) : 'h';
}
/** Le joueur choisit un talent parmi ceux de l'espèce */
export function setTalent(m, id) { if (!talentsOf(m.dex).includes(id)) return false; m.ability = id; m.abilitySlot = isHiddenTalent(m.dex, id) ? 'h' : DEX_TALENTS[m.dex].n.indexOf(id); return true; }
export function expForLevel(growth, n) {
  if (n <= 1) return 0;
  switch (growth) {
    case 'lent': return Math.floor(5 * n ** 3 / 4);
    case 'rapide': return Math.floor(4 * n ** 3 / 5);
    case 'parabolique': return Math.max(0, Math.floor(6 / 5 * n ** 3 - 15 * n * n + 100 * n - 140));
    default: return n ** 3;
  }
}
/* Natures : [nom, stat +10 %, stat −10 %] (les 5 natures neutres n'ont ni bonus ni malus) */
export const NATURES = {
  hardi: ['Hardi'], solo: ['Solo', 'atk', 'def'], brave: ['Brave', 'atk', 'spe'], rigide: ['Rigide', 'atk', 'spa'], mauvais: ['Mauvais', 'atk', 'spd'],
  assure: ['Assuré', 'def', 'atk'], docile: ['Docile'], relax: ['Relax', 'def', 'spe'], malin: ['Malin', 'def', 'spa'], lache: ['Lâche', 'def', 'spd'],
  timide: ['Timide', 'spe', 'atk'], presse: ['Pressé', 'spe', 'def'], serieux: ['Sérieux'], jovial: ['Jovial', 'spe', 'spa'], naif: ['Naïf', 'spe', 'spd'],
  modeste: ['Modeste', 'spa', 'atk'], doux: ['Doux', 'spa', 'def'], discret: ['Discret', 'spa', 'spe'], pudique: ['Pudique'], foufou: ['Foufou', 'spa', 'spd'],
  calme: ['Calme', 'spd', 'atk'], gentil: ['Gentil', 'spd', 'def'], malpoli: ['Malpoli', 'spd', 'spe'], prudent: ['Prudent', 'spd', 'spa'], bizarre: ['Bizarre'],
};
export const natureMult = (m, k) => { const n = NATURES[m.nature]; return !n ? 1 : n[1] === k ? 1.1 : n[2] === k ? 0.9 : 1; };
export const EV_MAX = 252, EV_TOTAL = 510;
export function calcStats(m) {
  const sp = species(m.dex); const b = m.baseOv || (sp ? sp.stats : { pv: 50, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 });   // baseOv : formes Primo / Méga
  const iv = m.ivs || {}, ev = m.evs || {}, L = m.level, boost = (m.alpha ? 1.15 : 1) * (m.ace ? 1.25 : 1), s = {};
  const e = k => Math.floor(Math.min(EV_MAX, ev[k] || 0) / 4);
  s.pv = Math.floor((Math.floor((2 * b.pv + (iv.pv || 0) + e('pv')) * L / 100) + L + 10) * boost);
  for (const k of ['atk', 'def', 'spa', 'spd', 'spe']) s[k] = Math.floor(Math.floor((Math.floor((2 * b[k] + (iv[k] || 0) + e(k)) * L / 100) + 5) * natureMult(m, k)) * boost);
  return s;
}
export const maxHp = m => calcStats(m).pv;
/** Les 4 dernières capacités apprises à ce niveau (comme un Pokémon sauvage) */
export function movesAtLevel(dex, level) {
  const sp = species(dex); if (!sp) return [{ id: 'tackle', pp: 35 }];
  const ids = []; for (const [l, id] of sp.learn) if (l <= level && MOVES[id] && !ids.includes(id)) ids.push(id);
  let pick = ids.slice(-4);
  if (!pick.some(id => MOVES[id].pow)) { const dmg = ids.filter(id => MOVES[id].pow).pop() || 'tackle'; pick = [dmg, ...pick.filter(i => i !== dmg)].slice(0, 4); }
  return pick.map(id => ({ id, pp: MOVES[id].pp }));
}
/** Capacités qu'apprend une espèce en atteignant exactement ce niveau (evo = aussi celles apprises en évoluant) */
export function movesLearnedAt(dex, level, evo = false) {
  const sp = species(dex); if (!sp) return [];
  return sp.learn.filter(([l, id]) => MOVES[id] && (l === level || (evo && l === 0))).map(([, id]) => id);
}
/** Prépare un Pokémon pour le combat (ajoute IV, capacités, PV, expérience s'il n'en a pas encore) */
export function ensureBattleData(m, rand = Math.random) {
  const sp = species(m.dex);
  if (sp) { m.name = m.nick || sp.name; m.types = m.typesOv || sp.types; }   // typesOv : formes Primo / Méga
  if (!m.ivs) { m.ivs = {}; for (const k of ['pv', 'atk', 'def', 'spa', 'spd', 'spe']) m.ivs[k] = Math.floor(rand() * 32); }
  if (!m.moves || !m.moves.length) m.moves = movesAtLevel(m.dex, m.level);
  if (!m.nature || !NATURES[m.nature]) { const ks = Object.keys(NATURES); m.nature = ks[Math.floor(rand() * ks.length)]; }
  if (!m.evs) m.evs = {};
  fixTalent(m, rand);
  if (m.exp == null) m.exp = expForLevel(sp ? sp.growth : 'moyen', m.level);
  if (!m.gender) { const g = sp ? sp.gender : 4; m.gender = g < 0 ? 'N' : rand() * 8 < g ? 'F' : 'M'; }
  const mh = maxHp(m); if (m.hp == null || m.hp > mh) m.hp = mh;
  if (m.status === undefined) m.status = null;
  return m;
}
export function expProgress(m) {
  const sp = species(m.dex), g = sp ? sp.growth : 'moyen', a = expForLevel(g, m.level), b = expForLevel(g, m.level + 1);
  return { cur: m.exp - a, need: b - a, ratio: m.level >= 100 ? 1 : Math.max(0, Math.min(1, (m.exp - a) / (b - a))) };
}
/**
 * Ajoute de l'expérience. Renvoie la liste des niveaux gagnés, avec les
 * capacités que le Pokémon peut apprendre à chacun : [{level, moves:[id]}]
 */
export function addExp(m, amount, cap = 100) {
  const sp = species(m.dex), g = sp ? sp.growth : 'moyen', ups = [];
  cap = Math.min(100, Math.max(1, cap));
  if (m.level >= cap) return ups;
  m.exp += amount;
  while (m.level < cap && m.exp >= expForLevel(g, m.level + 1)) {
    const before = maxHp(m); m.level++; const after = maxHp(m);
    if (m.status !== 'KO') m.hp = Math.min(after, m.hp + (after - before));
    ups.push({ level: m.level, moves: movesLearnedAt(m.dex, m.level).filter(id => !m.moves.some(x => x.id === id)) });
  }
  if (m.level >= cap) m.exp = Math.min(m.exp, expForLevel(g, m.level));   // au plafond : l'Exp. ne s'accumule plus
  return ups;
}
/** Expérience donnée par un Pokémon vaincu */
export function expYield(foe, trainer = false) {
  const sp = species(foe.dex); return Math.max(1, Math.floor((sp ? sp.exp : 60) * foe.level / 5 * (trainer ? 1.5 : 1) * (foe.alpha ? 1.5 : 1)));
}
/** Toutes les évolutions possibles maintenant (ctx = { hour, item }). Plusieurs à la fois : Insécateur (Cizayox ou Hachécateur),
 *  Ramoloss, Debugant, Chenipotte, Kirlia mâle… → le joueur choisit (combat-ui.js, evolveAfterLevel). */
export function evolutionsFor(m, ctx = {}) {
  const sp = species(m.dex); if (!sp || !sp.evo) return [];
  const day = ctx.hour == null || (ctx.hour >= 6 && ctx.hour < 19), out = [];
  for (const e of sp.evo) {
    if (!DEX[e.to]) continue;
    if (e.gender && m.gender !== e.gender) continue;
    if (ctx.item) { if (e.item === ctx.item) out.push(e); continue; }
    if (e.item) continue;
    if (e.cond === 'jour' && !day) continue; if (e.cond === 'nuit' && day) continue;
    if (e.level && m.level >= e.level) out.push(e);
  }
  return out;
}
/** Évolution possible ? (la première trouvée) */
export function evolutionFor(m, ctx = {}) { return evolutionsFor(m, ctx)[0] || null; }
/** Applique l'évolution ; renvoie les capacités à proposer */
export function evolve(m, to) {
  const ratio = m.hp / maxHp(m); m.dex = to; const sp = species(to); m.name = m.nick || sp.name; m.types = sp.types; fixTalent(m);
  if (m.status !== 'KO') m.hp = Math.max(1, Math.round(maxHp(m) * ratio));
  return movesLearnedAt(to, m.level, true).filter(id => !m.moves.some(x => x.id === id));
}
/** Texte qui décrit comment évolue une espèce */
export function evoText(e, ITEMS) {
  if (e.item) return `avec ${ITEMS && ITEMS[e.item] ? ITEMS[e.item].name : 'une pierre'}`;
  return `au niveau ${e.level}${e.cond === 'jour' ? ' (le jour)' : e.cond === 'nuit' ? ' (la nuit)' : ''}${e.gender === 'F' ? ' (femelle)' : e.gender === 'M' ? ' (mâle)' : ''}`;
}

/* =====================================================================
   COMBAT
   side = { name, mons:[Pokémon], active, wild }
   ===================================================================== */
const STAGE = s => s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
const ACC_STAGE = s => s >= 0 ? (3 + s) / 3 : 3 / (3 - s);
const freshVol = () => ({ st: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, acc: 0, eva: 0 }, cnf: 0, flinch: false, sleep: 0 });

/* ---------- Effets des talents en combat ----------
   (les talents liés aux objets tenus ou aux combats doubles n'ont pas d'effet ici) */
const PINCH = { overgrow: 'Plante', blaze: 'Feu', torrent: 'Eau', swarm: 'Insecte' };
const SKIN = { pixilate: 'Fée', refrigerate: 'Glace', aerilate: 'Vol', galvanize: 'Électrik' };
const NO_LOWER = ['clear-body', 'white-smoke', 'full-metal-body'];
const STATUS_IMMUNE = { SLP: ['insomnia', 'vital-spirit', 'sweet-veil', 'comatose'], PAR: ['limber', 'comatose'], PSN: ['immunity', 'pastel-veil', 'comatose'], BRN: ['water-veil', 'water-bubble', 'comatose'], GEL: ['magma-armor', 'comatose'], CNF: ['own-tempo', 'oblivious'] };
/** contact : on considère que les attaques physiques touchent l'adversaire (sauf quelques-unes) */
const NO_CONTACT = new Set(['earthquake', 'rock-slide', 'rock-throw', 'rock-blast', 'stone-edge', 'bulldoze', 'magnitude', 'fissure', 'bonemerang', 'bone-rush', 'pin-missile', 'icicle-spear', 'icicle-crash', 'bullet-seed', 'seed-bomb', 'gunk-shot', 'poison-sting', 'twineedle', 'razor-leaf', 'egg-bomb', 'smack-down', 'rock-tomb', 'precipice-blades', 'stone-axe', 'barb-barrage', 'beat-up', 'present', 'fling', 'self-destruct', 'explosion', 'sacred-fire', 'feint', 'spirit-shackle', 'meteor-assault', 'headlong-rush', 'pay-day', 'attack-order', 'leafage', 'ice-shard', 'triple-arrows', 'thousand-arrows', 'diamond-storm', 'scale-shot', 'beak-blast', 'bullet-punch-x', 'stomping-tantrum-x']);
const isContact = M => M.cat === 'phy' && !NO_CONTACT.has(M.id);
const UPF = s => s[0].toUpperCase() + s.slice(1);
const SOUND = /sing|roar|growl|screech|supersonic|hyper-voice|bug-buzz|boomburst|uproar|snore|perish-song|metal-sound|chatter|echoed-voice|round|disarming-voice|sparkling-aria|torch-song|clanging|overdrive|relic-song|snarl|noble-roar|parting-shot|grass-whistle/;

/* ---------- Règles des capacités spéciales ---------- */
/** attaques en deux tours : [message du 1er tour, état pendant la préparation, stat montée au 1er tour] */
const CHARGE = {
  'solar-beam': ['absorbe la lumière du soleil !'], 'solar-blade': ['absorbe la lumière du soleil !'], 'sky-attack': ["est entouré d'une lumière intense !"], 'razor-wind': ['crée un tourbillon !'],
  'skull-bash': ['baisse la tête !', null, ['def', 1]], 'meteor-beam': ["accumule de l'énergie cosmique !", null, ['spa', 1]], 'freeze-shock': ["s'entoure d'un air glacial !"], 'ice-burn': ["s'entoure d'un air glacial !"],
  fly: ["s'envole très haut !", 'air'], bounce: ['rebondit très haut !', 'air'], dig: ["s'enfonce dans le sol !", 'ground'], dive: ["plonge sous l'eau !", 'water'],
  'phantom-force': ['disparaît soudainement !', 'vanish'], 'shadow-force': ['disparaît soudainement !', 'vanish'], geomancy: ["absorbe l'énergie de la nature !"],
};
const RECHARGE = new Set(['hyper-beam', 'giga-impact', 'blast-burn', 'frenzy-plant', 'hydro-cannon', 'rock-wrecker', 'roar-of-time', 'prismatic-laser', 'eternabeam', 'meteor-assault']);
const RAMPAGE = new Set(['thrash', 'outrage', 'petal-dance', 'raging-fury']);
const TRAPPING = { wrap: 'Ligotage', bind: 'Étreinte', 'fire-spin': 'Danse Flammes', whirlpool: 'Siphon', 'sand-tomb': 'Tourbi-Sable', clamp: 'Claquoir', infestation: 'Harcèlement', 'magma-storm': 'Vortex Magma', 'snap-trap': 'Troquenard', 'thunder-cage': 'Cage-Éclair' };
const PROTECTS = { protect: 1, detect: 1, 'spiky-shield': 1, 'kings-shield': 1, 'baneful-bunker': 1, obstruct: 1, 'silk-trap': 1, 'burning-bulwark': 1 };
const BREAK_PROTECT = new Set(['feint', 'phantom-force', 'shadow-force', 'hyperspace-hole', 'hyperspace-fury']);
/** capacités dont les baisses de stats touchent le LANCEUR (les données les donnaient à la cible) */
const SELF_DROP = new Set(['superpower', 'close-combat', 'leaf-storm', 'hammer-arm', 'overheat', 'dragon-ascent', 'psycho-boost', 'v-create', 'ice-hammer', 'draco-meteor', 'fleur-cannon', 'headlong-rush', 'clanging-scales', 'armor-cannon', 'make-it-rain', 'spin-out', 'hyperspace-fury']);
const CRASH = new Set(['high-jump-kick', 'jump-kick', 'axe-kick', 'supercell-slam']);
const HIT_AIR = new Set(['gust', 'twister', 'thunder', 'hurricane', 'sky-uppercut', 'smack-down', 'thousand-arrows']);
const HIT_GROUND = new Set(['earthquake', 'magnitude', 'fissure']);
const HIT_WATER = new Set(['surf', 'whirlpool']);
const FORCE_OUT = new Set(['roar', 'whirlwind', 'dragon-tail', 'circle-throw']);
const PIVOT = new Set(['u-turn', 'volt-switch', 'flip-turn', 'parting-shot', 'baton-pass', 'shed-tail', 'chilly-reception']);
const SELF_KO = new Set(['explosion', 'self-destruct', 'misty-explosion', 'memento', 'healing-wish', 'lunar-dance', 'final-gambit']);
/* Duo : attaques qui touchent les deux adversaires… et celles qui touchent tout le monde, partenaire compris */
export const SPREAD_ALL = new Set(['earthquake', 'magnitude', 'bulldoze', 'surf', 'discharge', 'sludge-wave', 'lava-plume', 'boomburst', 'explosion', 'self-destruct', 'misty-explosion', 'petal-blizzard', 'parabolic-charge', 'searing-shot', 'teeter-dance']);
export const SPREAD = new Set([...SPREAD_ALL, 'rock-slide', 'heat-wave', 'blizzard', 'dazzling-gleam', 'muddy-water', 'precipice-blades', 'origin-pulse', 'hyper-voice', 'icy-wind', 'electroweb', 'snarl', 'eruption', 'water-spout', 'air-cutter', 'bubble', 'razor-leaf', 'powder-snow', 'swift', 'struggle-bug', 'breaking-swipe', 'glaciate', 'diamond-storm', 'overdrive', 'make-it-rain', 'glacial-lance', 'acid', 'bleakwind-storm', 'wildbolt-storm', 'sandsear-storm', 'springtide-storm', 'matcha-gotcha', 'clanging-scales', 'core-enforcer', 'fiery-wrath', 'mortal-spin', 'thousand-arrows', 'thousand-waves', 'land-s-wrath', 'twister', 'leaf-tornado', 'heat-wave', 'snipe-shot']);
const CALLERS = new Set(['metronome', 'mirror-move', 'copycat', 'assist', 'sleep-talk', 'nature-power', 'me-first']);
const NO_CALL = new Set([...CALLERS, 'struggle', 'transform', 'mimic', 'sketch', 'protect', 'detect', 'endure', 'counter', 'mirror-coat', 'metal-burst', 'bide', 'focus-punch', 'feint', 'fake-out', 'first-impression', 'destiny-bond', 'baton-pass', 'teleport', 'roar', 'whirlwind', 'spiky-shield', 'kings-shield', 'baneful-bunker', 'obstruct', 'helping-hand', 'follow-me', 'rage-powder', 'switcheroo', 'trick', 'ally-switch', 'after-you', 'quash', 'quick-guard', 'wide-guard']);
const SLEEP_OK = new Set(['sleep-talk', 'snore']);
/** capacités de statut qui visent l'adversaire (bloquées par Abri, Clonage, la précision…) */
const FOE_STA = new Set(['leech-seed', 'worry-seed', 'gastro-acid', 'encore', 'disable', 'spite', 'mean-look', 'block', 'taunt', 'switcheroo', 'trick', 'soak', 'roar', 'whirlwind', 'reflect-type', 'yawn', 'psycho-shift', 'torment', 'pain-split', 'attract', 'simple-beam', 'entrainment', 'skill-swap', 'transform', 'sketch', 'mimic', 'heart-swap', 'power-swap', 'guard-swap', 'power-split', 'guard-split', 'role-play', 'psych-up', 'foresight', 'odor-sleuth', 'miracle-eye', 'lock-on', 'mind-reader', 'conversion-2', 'memento']);
/** ignorées par Clonage */
const SUB_OK = new Set(['transform', 'sketch', 'role-play', 'psych-up', 'heart-swap', 'power-swap', 'guard-swap', 'power-split', 'guard-split', 'roar', 'whirlwind', 'reflect-type', 'conversion-2', 'lock-on', 'mind-reader', 'foresight', 'odor-sleuth', 'miracle-eye', 'spite', 'encore', 'disable', 'taunt', 'torment', 'attract', 'skill-swap']);
const WEATHER = { 'sunny-day': ['sun', 'Le soleil brille fort !'], 'rain-dance': ['rain', 'Il commence à pleuvoir !'], sandstorm: ['sand', 'Une tempête de sable se lève !'], hail: ['hail', 'Il commence à grêler !'], snowscape: ['snow', 'Il commence à neiger !'] };
const WEATHER_END = { sun: 'Le soleil s’affaiblit.', rain: 'La pluie s’arrête.', sand: 'La tempête de sable se calme.', hail: 'La grêle s’arrête.', snow: 'La neige s’arrête.' };
const TERRAIN = { 'electric-terrain': ['electric', 'Électrik', "De l'électricité parcourt le terrain !"], 'grassy-terrain': ['grassy', 'Plante', "De l'herbe recouvre le terrain !"], 'misty-terrain': ['misty', 'Fée', 'De la brume recouvre le terrain !'], 'psychic-terrain': ['psychic', 'Psy', 'Le terrain devient bizarre !'] };
const TERRAIN_NAME = { electric: 'Champ Électrifié', grassy: 'Champ Herbu', misty: 'Champ Brumeux', psychic: 'Champ Psychique' };
/* Objets tenus (effets en combat) : nom + description courte */
export const HELD = {
  energie_booster: ['Énergie Booster', 'Active Paléosynthèse ou Charge Quantique sans soleil ni champ électrifié.'],
  restes: ['Restes', 'Rend 1/16 des PV max à chaque fin de tour.'],
  orbe_rouge: ['Orbe Rouge', 'Orbe qui brille d’une lueur rouge. Il réveille la forme primitive de Groudon.'],
  orbe_bleu: ['Orbe Bleu', 'Orbe qui brille d’une lueur bleue. Il réveille la forme primitive de Kyogre.'],
  boue_noire: ['Boue Noire', 'Soigne 1/16 des PV par tour un Pokémon Poison ; blesse les autres (1/8).'],
  orbe_vie: ['Orbe Vie', 'Attaques +30 %, mais coûte 1/10 des PV à chaque attaque qui touche.'],
  bandeau_choix: ['Bandeau Choix', 'Attaque ×1,5, mais bloque sur la première capacité choisie.'],
  lunettes_choix: ['Lunettes Choix', 'Attaque Spé. ×1,5, mais bloque sur la première capacité choisie.'],
  mouchoir_choix: ['Mouchoir Choix', 'Vitesse ×1,5, mais bloque sur la première capacité choisie.'],
  ceinture_force: ['Ceinture Force', 'À PV max, survit à un coup qui devrait le mettre K.O. (1 fois).'],
  veste_combat: ['Veste de Combat', 'Défense Spé. ×1,5, mais interdit les capacités de statut.'],
  casque_brut: ['Casque Brut', 'Le Pokémon qui le frappe au contact perd 1/6 de ses PV.'],
  grosseracine: ['Grosseracine', 'Les capacités qui drainent les PV soignent 30 % de plus.'],
  herbe_blanche: ['Herbe Blanche', 'Annule une baisse de statistiques (1 fois).'],
  herbe_pouvoir: ['Herbe Pouvoir', 'Lance tout de suite une attaque en deux tours (1 fois).'],
  sitrus: ['Baie Sitrus', 'À la moitié des PV, rend 1/4 des PV max (1 fois).'],
  prine: ['Baie Prine', 'Soigne n\'importe quel problème de statut ou la confusion (1 fois).'],
  orbe_flamme: ['Orbe Flamme', 'Brûle son porteur à la fin du tour (idéal avec Cran).'],
  orbe_toxik: ['Orbe Toxik', 'Empoisonne gravement son porteur à la fin du tour (idéal avec Soin Poison).'],
  lentilscope: ['Lentilscope', 'Augmente le taux de coups critiques.'],
  bandeau_muscle: ['Bandeau Muscle', 'Attaques physiques +10 %.'],
  lunettes_sages: ['Lunettes Sages', 'Attaques spéciales +10 %.'],
  ceinture_pro: ['Ceinture Pro', 'Attaques super efficaces +20 %.'],
  evoluroc: ['Évoluroc', 'Défense et Déf. Spé. ×1,5 si le porteur peut encore évoluer.'],
  grelot_coque: ['Grelot Coque', 'Rend 1/8 des dégâts infligés.'],
  ballon: ['Ballon', 'Immunisé contre le Sol jusqu’à ce qu’une attaque le touche.'],
  herbe_mental: ['Herbe Mental', 'Libère de la Provoc, de l’Encore et de l’attirance (1 fois).'],
  grosses_bottes: ['Grosses Bottes', 'Ignore les pièges posés sur le terrain.'],
  vulne_assurance: ['Vulné-Assurance', 'Touché par une attaque super efficace : Attaque et Atq. Spé. +2 (1 fois).'],
  des_pipes: ['Dés Pipés', 'Les attaques à coups multiples frappent 4 ou 5 fois.'],
  cape_furtive: ['Cape Furtive', 'Protège des effets secondaires des attaques adverses.'],
  lumargile: ['Lumargile', 'Protection, Mur Lumière et Voile Aurore durent 8 tours.'],
  roche_chaude: ['Roche Chaude', 'Le soleil qu’il déclenche dure 8 tours.'],
  roche_humide: ['Roche Humide', 'La pluie qu’il déclenche dure 8 tours.'],
  roche_lisse: ['Roche Lisse', 'La tempête de sable qu’il déclenche dure 8 tours.'],
  roche_glace: ['Roche Glace', 'La grêle ou la neige qu’il déclenche dure 8 tours.'],
};
/** le Pokémon peut-il encore évoluer ? (Évoluroc) */
const canEvolve = m => { const sp = species(m.dex); return !!(sp && sp.evo && sp.evo.some(e => DEX[e.to])); };
/** roche qui prolonge chaque météo */
const WEATHER_ROCK = { sun: 'roche_chaude', rain: 'roche_humide', sand: 'roche_lisse', hail: 'roche_glace', snow: 'roche_glace' };
const CHOICE = { bandeau_choix: 1, lunettes_choix: 1, mouchoir_choix: 1 };
const HAZ_NAME = { spikes: 'Picots', tspikes: 'Pics Toxik', rocks: 'Piège de Roc', web: 'Toile Gluante' };

export class Battle {
  constructor(a, b, opts = {}) {
    this.sides = opts.duo ? [a, b, opts.duo[0], opts.duo[1]] : [a, b]; this.duo = !!opts.duo; this.tgt = {}; this.spreadN = 1; this.forceT = null; this.rand = rng(opts.seed ?? (Math.random() * 2 ** 32)); this.turn = 0; this.over = false; this.winner = null;
    this.field = { weather: null, wT: 0, terrain: null, tT: 0, room: 0, gravity: 0, wonder: 0, sport: {} }; this.lastMove = null;
    for (const s of this.sides) { s.vol = freshVol(); s.vol.enterTurn = 1; s.cond = {}; s.participants = new Set([s.active]); s.mons.forEach(m => ensureBattleData(m, this.rand)); }
    if (this.duo) { this.sides[2].cond = this.sides[0].cond; this.sides[3].cond = this.sides[1].cond; }   // protections et pièges : partagés par les deux dresseurs d'un camp
  }
  act(i) { const s = this.sides[i]; return s.mons[s.active]; }
  /** Duo : un Pokémon K.O. resté sur sa place (personne pour le remplacer) est ranimé par un Rappel : il revient comme s'il entrait */
  reviveActive(i) { const s = this.sides[i]; s.vol = freshVol(); s.vol.enterTurn = this.turn + 1; s.participants.add(s.active); }
  /* ----- emplacements (1 contre 1 : 0 et 1 ; Duo : 0 et 2 contre 1 et 3) ----- */
  all() { return this.duo ? [0, 1, 2, 3] : [0, 1]; }
  foes(i) { return this.all().filter(k => (k & 1) !== (i & 1)); }
  /** la cible de l'emplacement i : en Duo, l'adversaire choisi (ou l'autre s'il est K.O.) */
  foe(i) {
    if (this.forceT && this.forceT[0] === i) return this.forceT[1];
    if (!this.duo) return 1 - i;
    if (this.redirect) { const r = this.foes(i).find(k => this.sides[k].vol.center && this.act(k).hp > 0 && !(this.sides[k].vol.center === 'rage-powder' && (this.types(i).includes('Plante') || this.ab(i) === 'overcoat'))); if (r != null && !['stalwart', 'propeller-tail'].includes(this.ab(i))) return r; }
    const up = k => k != null && (k & 1) !== (i & 1) && this.act(k) && this.act(k).hp > 0, t = this.tgt[i];
    if (up(t)) return t; if (t != null && up(t ^ 2)) return t ^ 2;
    const f = this.foes(i); return f.find(up) ?? f[0];
  }
  /** un camp entier (les deux dresseurs en Duo) peut-il encore se battre ? */
  teamCan(t) { return (this.duo ? [t, t + 2] : [t]).some(k => this.canFight(k)); }
  /* ----- objets tenus ----- */
  /** objet tenu par le Pokémon actif (null s'il est consommé, arraché ou si le Pokémon est K.O.) */
  /** objet tenu pendant ce combat (Tour de Magie / Passe-Passe peuvent l'avoir échangé) */
  held(m) { return this.iov && this.iov.has(m) ? this.iov.get(m) : m.item; }
  item(i) { const m = this.act(i); if (!m || this.field.magic) return null; const it = this.held(m); if (!it || !HELD[it]) return null; this.used = this.used || new Map(); return this.used.has(m) ? null : it; }
  /** l'objet est consommé (baie, herbe, ceinture) ou perdu pour ce combat (Sabotage) */
  useItem(i, ev, text, how = 'consumed') { const m = this.act(i); (this.used = this.used || new Map()).set(m, how); if (text) ev.push({ t: 'msg', side: i, text }); this.reveal(i, ev); }
  /** l'objet tenu se dévoile la 1re fois qu'il agit : le combat l'affiche alors près des PV de l'adversaire.
      loud : l'effet est discret (bonus de dégâts…), on l'annonce par un message */
  reveal(i, ev, loud = false) {
    const m = this.act(i), it = m && this.held(m); if (!it || !HELD[it]) return;
    const r = this.revealed || (this.revealed = new Set()); if (r.has(m)) return; r.add(m);
    ev.push({ t: 'item', side: i, id: it, text: loud && (i & 1) ? `🎒 ${this.name(i)} tient ${HELD[it][0]} !` : '' });
  }
  /** effets discrets des objets au moment d'un coup qui touche */
  procHit(i, j, M, r, ev) {
    const phys = M.cat === 'phy', ai = this.item(i), dj = i !== j ? this.item(j) : null;
    if (ai === 'orbe_vie') this.reveal(i, ev);   // le message de recul de l'Orbe Vie suit
    else if ((ai === 'ceinture_pro' && r.eff > 1) || ((ai === 'bandeau_muscle' || ai === 'bandeau_choix') && phys) || ((ai === 'lunettes_sages' || ai === 'lunettes_choix') && !phys) || (ai === 'lentilscope' && r.crit)) this.reveal(i, ev, true);
    if ((dj === 'veste_combat' && !phys) || (dj === 'evoluroc' && canEvolve(this.act(j)))) this.reveal(j, ev, true);
  }
  /** baies et herbes : vérifiées après chaque action */
  itemCheck(ev) {
    for (const i of this.all()) {
      const m = this.act(i); if (!m || m.hp <= 0) continue; const it = this.item(i), v = this.sides[i].vol, nm = this.name(i);
      if (it === 'sitrus' && m.hp <= maxHp(m) / 2) { m.hp = Math.min(maxHp(m), m.hp + Math.floor(maxHp(m) / 4)); this.useItem(i, ev); ev.push({ t: 'heal', side: i, hp: m.hp, text: `${nm} mange sa Baie Sitrus et récupère des PV !` }); }
      else if (it === 'prine' && ((m.status && m.status !== 'KO') || v.cnf > 0)) { m.status = null; m.tox = false; v.cnf = 0; v.sleep = 0; this.useItem(i, ev); ev.push({ t: 'status', side: i, status: null, text: `${nm} mange sa Baie Prine et guérit !` }); }
      else if (it === 'herbe_mental' && (v.taunt || v.encore || v.attract)) { v.taunt = 0; v.encore = null; v.attract = false; this.useItem(i, ev, `L'Herbe Mental de ${nm} lui rend ses esprits !`); }
      else if (it === 'herbe_blanche' && Object.values(v.st).some(x => x < 0)) { for (const k in v.st) if (v.st[k] < 0) v.st[k] = 0; this.useItem(i, ev, `L'Herbe Blanche de ${nm} restaure ses statistiques !`); }
    }
  }
  /** l'emplacement appartient-il au joueur (en Duo, il commande ses deux Pokémon) ? */
  mine(i) { return i === 0 || (this.duo && i === 2 && this.sides[2].mons === this.sides[0].mons); }
  name(i) { const s = this.sides[i], m = this.act(i); if (this.mine(i)) return m.name; if (this.duo && i) return `${m.name} de ${s.short || s.name}`; return i === 1 ? (s.wild ? `${m.name} sauvage` : `${m.name} ennemi`) : m.name; }
  /** talent actif d'un camp (null si K.O. ou annulé par Suc Digestif) */
  ab(i) { const m = this.act(i), v = this.sides[i].vol; if (!m || m.hp <= 0) return null; return v.ability !== undefined ? v.ability : m.ability || null; }
  /** types du moment (Détrempage, Conversion, Morphing… ne durent que le combat) */
  types(i) { return this.sides[i].vol.types || this.act(i).types; }
  /** capacités utilisables (Morphing en copie d'autres) */
  movesOf(i) { return this.sides[i].vol.tmoves || this.act(i).moves; }
  /** message « talent » : ✦ Intimidation de Caninos ! */
  talMsg(i, ev, text) { ev.push({ t: 'msg', side: i, text: `✦ ${talentName(this.ab(i) || this.act(i).ability)} de ${this.name(i)} ${text || '!'}` }); }
  weather() { const w = this.field.weather; if (!w) return null; for (const i of this.all()) if (['cloud-nine', 'air-lock'].includes(this.ab(i))) return null; return w; }
  grounded(i) { const v = this.sides[i].vol; if (this.field.gravity || v.grounded) return true; if (this.item(i) === 'ballon') return false; return !this.types(i).includes('Vol') && this.ab(i) !== 'levitate' && !v.magnetRise; }
  /** stat renforcée par Paléosynthèse / Charge Quantique (la plus haute, hors PV), ou null */
  protoKey(i) {
    const a = this.ab(i); if (a !== 'protosynthesis' && a !== 'quark-drive') return null;
    if (!(this.item(i) === 'energie_booster' || (a === 'protosynthesis' ? this.weather() === 'sun' : this.field.terrain === 'electric'))) return null;
    const st = calcStats(this.act(i)); let best = 'atk'; for (const q of ['def', 'spa', 'spd', 'spe']) if (st[q] > st[best]) best = q; return best;
  }
  stat(i, k) {
    const m = this.act(i), a = this.ab(i), v = this.sides[i].vol, w = this.weather();
    let base = (v.ov && v.ov[k] != null) ? v.ov[k] : calcStats(m)[k];
    let x = base * STAGE(v.st[k]);
    if (this.protoKey(i) === k) x *= k === 'spe' ? 1.5 : 1.3;   // Paléosynthèse (soleil) / Charge Quantique (champ électrifié) / Énergie Booster : la meilleure stat monte
    if (k === 'atk' && a === 'orichalcum-pulse' && w === 'sun') x *= 4 / 3;
    if (k === 'spa' && a === 'hadron-engine' && this.field.terrain === 'electric') x *= 4 / 3;
    if (k === 'spa' && a !== 'vessel-of-ruin' && this.all().some(q => q !== i && this.act(q).hp > 0 && this.ab(q) === 'vessel-of-ruin')) x *= 0.75;   // Urne du Fléau : l'Attaque Spéciale des autres baisse
    if (k === 'spe') {
      if (a === 'quick-feet' && m.status && m.status !== 'KO') x *= 1.5; else if (m.status === 'PAR') x /= 2;
      if (this.sides[i].cond.tailwind) x *= 2;
      if ((a === 'swift-swim' && w === 'rain') || (a === 'chlorophyll' && w === 'sun') || (a === 'sand-rush' && w === 'sand') || (a === 'slush-rush' && (w === 'hail' || w === 'snow'))) x *= 2;
    }
    const it = this.item(i);
    if (it && ((k === 'spe' && it === 'mouchoir_choix') || (k === 'atk' && it === 'bandeau_choix') || (k === 'spa' && it === 'lunettes_choix') || (k === 'spd' && it === 'veste_combat'))) x *= 1.5;
    if ((k === 'def' || k === 'spd') && it === 'evoluroc' && canEvolve(m)) x *= 1.5;
    if (k === 'spd' && w === 'sand' && this.types(i).includes('Roche')) x *= 1.5;
    if (k === 'def' && w === 'snow' && this.types(i).includes('Glace')) x *= 1.5;
    return x;
  }
  canFight(i) { return this.sides[i].mons.some(m => m.hp > 0); }
  /** type réel d'une capacité (Peau Féérique, Ball'Météo…) */
  moveType(i, M) {
    const a = this.ab(i);
    if (M.id === 'weather-ball') { const w = this.weather(); return { sun: 'Feu', rain: 'Eau', sand: 'Roche', hail: 'Glace', snow: 'Glace' }[w] || 'Normal'; }
    if (M.id === 'terrain-pulse' && this.field.terrain && this.grounded(i)) return TERRAIN[this.field.terrain + '-terrain']?.[1] || M.type;
    if (M.id === 'judgment' || M.id === 'revelation-dance') return this.types(i)[0];
    if (a === 'normalize') return 'Normal';
    return SKIN[a] && M.type === 'Normal' ? SKIN[a] : M.type;
  }
  /** efficacité, avec Querelleur / Clairvoyance (Normal et Combat touchent les Spectre) */
  eff(i, j, type) {
    let t = this.types(j);
    if ((this.ab(i) === 'scrappy' || this.sides[j].vol.foresight) && (type === 'Normal' || type === 'Combat')) t = t.filter(x => x !== 'Spectre');
    if (type === 'Sol' && !this.grounded(j) && !t.includes('Vol')) return 0;   // Lévitation / Vol Magnétik
    if (type === 'Sol' && this.grounded(j)) t = t.filter(x => x !== 'Vol');
    return typeEff(type, t);
  }
  /* ----- ce qu'un camp peut / doit faire ----- */
  /** capacité imposée (préparation, Colère, Roulade, Encore…) ; null sinon */
  lockedIdx(i) {
    const v = this.sides[i].vol; if (this.act(i).hp <= 0) return null;
    if (v.recharge) return v.recharge.idx;
    if (v.lock) return v.lock.idx;
    if (v.encore && this.movesOf(i)[v.encore.idx] && this.movesOf(i)[v.encore.idx].pp > 0) return v.encore.idx;
    return null;
  }
  /** pourquoi une capacité ne peut pas être choisie (ou null) */
  /** pourquoi la capacité ne peut pas être choisie (null = elle peut) ; during : on est en train de jouer le tour */
  cantUse(i, idx, during = false) {
    const v = this.sides[i].vol, mv = this.movesOf(i)[idx]; if (!mv) return null; const M = MOVES[mv.id] || {};
    if (mv.pp <= 0) return "Il n'y a plus de PP pour cette capacité !";
    // Bluff / Escarmouche : seulement au 1er tour du Pokémon sur le terrain, on ne la propose plus ensuite (au lieu de gâcher le tour)
    if (!during && (mv.id === 'fake-out' || mv.id === 'first-impression') && v.enterTurn !== this.turn + 1) return `${UPF(M.name || mv.id)} ne marche qu'au premier tour où ${this.name(i)} arrive au combat !`;
    const it = this.item(i);
    if (it && CHOICE[it] && v.choice != null && v.choice !== idx && this.movesOf(i)[v.choice] && this.movesOf(i)[v.choice].pp > 0) return `${this.name(i)} est bloqué sur ${MOVES[this.movesOf(i)[v.choice].id]?.name || 'sa capacité'} par son ${HELD[it][0]} !`;
    if (it === 'veste_combat' && M.cat === 'sta') return `La Veste de Combat empêche ${this.name(i)} d'utiliser des capacités de statut !`;
    if (v.disable && v.disable.idx === idx) return `${UPF(M.name || mv.id)} est bloquée !`;
    if (v.taunt && M.cat === 'sta') return `${this.name(i)} ne peut pas utiliser ${M.name} à cause de la Provoc !`;
    if (v.torment && v.lastIdx === idx && v.lastId === mv.id) return `${this.name(i)} ne peut pas utiliser deux fois de suite ${M.name} (Tourmente) !`;
    if (this.foes(i).some(k => this.sides[k].vol.imprison && this.act(k) && this.act(k).hp > 0 && this.movesOf(k).some(x => x.id === mv.id))) return `${this.name(i)} ne peut pas utiliser ${M.name} (Possessif) !`;
    if (v.encore && v.encore.idx !== idx) return `${this.name(i)} doit refaire ${MOVES[this.movesOf(i)[v.encore.idx]?.id]?.name || 'la même capacité'} (Encore) !`;
    return null;
  }
  /** le Pokémon actif est-il piégé (ne peut ni fuir ni être rappelé) ? */
  trapped(i) {
    const v = this.sides[i].vol; if (this.types(i).includes('Spectre')) return false;
    if (v.trap || v.trapped || v.ingrain) return true;
    for (const k of this.foes(i)) {
      const fa = this.ab(k);
      if (fa === 'shadow-tag' && this.ab(i) !== 'shadow-tag') return true;
      if (fa === 'arena-trap' && this.grounded(i)) return true;
      if (fa === 'magnet-pull' && this.types(i).includes('Acier')) return true;
    }
    return false;
  }
  /** Choix de l'adversaire : préfère les attaques efficaces, évite les capacités inutiles */
  aiChoice(i) {
    const lk = this.lockedIdx(i); if (lk != null) return { type: 'move', idx: lk };
    const me = this.act(i), J = this.foe(i), foe = this.act(J), opts = [];
    this.movesOf(i).forEach((mv, k) => {
      if (mv.pp <= 0 || this.cantUse(i, k)) return; const M = MOVES[mv.id]; if (!M) return;
      let sc; const pow = M.pow > 1 ? M.pow : (this.estPower(i, mv.id) || 0);
      if (pow) sc = pow * (this.types(i).includes(M.type) ? 1.5 : 1) * this.eff(i, J, this.moveType(i, { ...M, id: mv.id })) * ((M.acc || 100) / 100);
      else if (M.ail) sc = foe.status || (M.ail === 'CNF' && this.sides[J].vol.cnf) ? 1 : 45;
      else if (M.heal) sc = me.hp < maxHp(me) / 2 ? 70 : 2;
      else sc = this.useless(i, mv.id) ? 1 : 28;
      if (['fake-out', 'first-impression'].includes(mv.id) && this.sides[i].vol.enterTurn !== this.turn + 1) sc = 0.1;
      if (PROTECTS[mv.id] && this.sides[i].vol.protN) sc = 1;
      opts.push([k, Math.max(0.1, sc) * (0.7 + this.rand() * 0.6)]);
    });
    if (!opts.length) return { type: 'move', idx: -1 };
    opts.sort((x, y) => y[1] - x[1]);
    return { type: 'move', idx: this.rand() < 0.8 ? opts[0][0] : opts[Math.floor(this.rand() * opts.length)][0] };
  }
  /** pour l'IA : la capacité de statut ne servirait à rien maintenant */
  useless(i, id) {
    const J = this.foe(i), s = this.sides[i], o = this.sides[J], v = s.vol, ov = o.vol, me = this.act(i), foe = this.act(J);
    if (WEATHER[id]) return this.field.weather === WEATHER[id][0];
    if (TERRAIN[id]) return this.field.terrain === TERRAIN[id][0];
    const c = { reflect: s.cond.reflect, 'light-screen': s.cond.lightScreen, 'aurora-veil': s.cond.veil, safeguard: s.cond.safeguard, mist: s.cond.mist, tailwind: s.cond.tailwind, 'leech-seed': ov.leech || this.types(J).includes('Plante'), substitute: v.sub, 'focus-energy': v.focus, taunt: ov.taunt, 'aqua-ring': v.aquaRing, ingrain: v.ingrain, 'stealth-rock': o.cond.rocks, 'sticky-web': o.cond.web, spikes: (o.cond.spikes || 0) >= 3, 'toxic-spikes': (o.cond.tspikes || 0) >= 2, 'mean-look': ov.trapped, block: ov.trapped, yawn: ov.yawn || foe.status, 'perish-song': v.perish, rest: me.hp >= maxHp(me) * 0.6, 'belly-drum': v.st.atk >= 6 || me.hp <= maxHp(me) / 2, wish: s.cond.wish, encore: !ov.lastId, disable: !ov.lastId, 'destiny-bond': v.destiny, 'lock-on': v.lockOn, 'mind-reader': v.lockOn, splash: true, teleport: !s.wild, 'healing-wish': true, 'lunar-dance': true, memento: true, 'helping-hand': !this.duo || !(this.sides[i ^ 2] && this.act(i ^ 2).hp > 0), 'follow-me': !this.duo, 'rage-powder': !this.duo, 'after-you': true, 'ally-switch': true, quash: true, 'wide-guard': !this.duo, recycle: true, switcheroo: true, trick: true, 'magic-room': true, 'water-sport': true, 'mud-sport': true, grudge: true, imprison: true, 'trick-room': !!this.field.room };
    return !!c[id];
  }
  /** puissance estimée des attaques à puissance variable (pour l'IA) */
  estPower(i, id) { if (['counter', 'mirror-coat', 'metal-burst', 'bide', 'fling'].includes(id)) return 0; try { return this.power(i, this.foe(i), { ...MOVES[id], id }, true) || 0; } catch { return 0; } }

  /** talents qui agissent quand un Pokémon arrive au combat */
  entry(ev) {
    for (const i of this.all()) {
      const s = this.sides[i]; if (s.vol.entered || this.act(i).hp <= 0) continue; s.vol.entered = true;
      const a = this.ab(i), j = this.foe(i);
      if (a === 'intimidate' && this.foes(i).some(k => this.act(k).hp > 0)) { this.talMsg(i, ev); for (const k of this.foes(i)) if (this.act(k).hp > 0) this.boost(k, 'atk', -1, ev, true); }
      else if (a === 'pressure') this.talMsg(i, ev, 'exerce une forte pression !');
      else if (a === 'download' && this.act(j).hp > 0) { const f = calcStats(this.act(j)); this.talMsg(i, ev); this.boost(i, f.def < f.spd ? 'atk' : 'spa', 1, ev, false); }
      else if (a === 'unnerve') this.talMsg(i, ev, 'rend l\'adversaire nerveux !');
      else if (a === 'drizzle') this.setWeather('rain', ev, i);
      else if (a === 'drought' || a === 'orichalcum-pulse') this.setWeather('sun', ev, i);
      else if (a === 'hadron-engine') this.setTerrain('electric', ev);
      else if (a === 'vessel-of-ruin') this.talMsg(i, ev, 'affaiblit l’Attaque Spéciale de tous les autres Pokémon !');
      else if (a === 'as-one-glastrier') this.talMsg(i, ev, 'rend l’adversaire nerveux !');
      else if (a === 'good-as-gold') this.talMsg(i, ev, ': les capacités de statut ne l’atteignent pas !');
      else if ((a === 'protosynthesis' || a === 'quark-drive') && this.item(i) === 'energie_booster') this.talMsg(i, ev, 's’active grâce à l’Énergie Booster !');
      else if (a === 'sand-stream') this.setWeather('sand', ev, i);
      else if (a === 'snow-warning') this.setWeather('snow', ev, i);
      else if (a === 'electric-surge') this.setTerrain('electric', ev);
      else if (a === 'grassy-surge') this.setTerrain('grassy', ev);
      else if (a === 'misty-surge') this.setTerrain('misty', ev);
      else if (a === 'psychic-surge') this.setTerrain('psychic', ev);
    }
  }
  setWeather(w, ev, by) {
    if (this.field.weather === w) return false;
    this.field.weather = w; this.field.wT = by != null && this.item(by) === WEATHER_ROCK[w] ? 8 : 5;
    if (by != null && ['drizzle', 'drought', 'sand-stream', 'snow-warning'].includes(this.ab(by))) this.talMsg(by, ev);
    ev.push({ t: 'msg', text: Object.values(WEATHER).find(x => x[0] === w)[1] }); if (by != null && this.item(by) === WEATHER_ROCK[w]) this.reveal(by, ev, true); return true;
  }
  setTerrain(t, ev) { if (this.field.terrain === t) return false; this.field.terrain = t; this.field.tT = 5; ev.push({ t: 'msg', text: TERRAIN[t + '-terrain'][2] }); return true; }
  /**
   * Résout un tour. actions = [actionCamp0, actionCamp1]
   * action = { type:'move', idx } | { type:'switch', idx } | { type:'pass' }
   */
  resolve(actions) {
    const ev = []; this.turn++;
    actions = actions.map(a => a && { ...a });
    this.tgt = {}; actions.forEach((a, i) => { if (a && a.target != null) this.tgt[i] = a.target; });
    for (const s of this.sides) { s.vol.flinch = false; s.vol.protect = null; s.vol.endure = false; s.vol.hitThisTurn = 0; s.vol.dmgThisTurn = 0; s.vol.lastHit = null; s.vol.moved = false; s.vol.magicCoat = false; s.vol.quick = false; s.vol.center = null; s.vol.helped = false; }
    this.entry(ev);
    // capacités imposées (préparation, Colère, Encore…)
    for (const i of this.all()) { const lk = this.lockedIdx(i); if (lk != null && actions[i] && actions[i].type !== 'switch') actions[i] = { type: 'move', idx: lk, target: actions[i].target }; }
    this.actions = actions;
    // changements de Pokémon d'abord
    actions.forEach((a, i) => { if (a && a.type === 'switch') this.switchIn(i, a.idx, ev); });
    if (this.over) return ev;
    const movers = this.all().filter(i => actions[i] && actions[i].type === 'move');
    // Mitra-Poing : le lanceur se concentre en début de tour
    for (const i of movers) { const mv = this.movesOf(i)[actions[i].idx]; if (mv && mv.id === 'focus-punch') ev.push({ t: 'msg', text: `${this.name(i)} se concentre !` }); }
    const prio = i => { const a = actions[i]; const mv = a.idx >= 0 ? this.movesOf(i)[a.idx] : null; const M = mv ? MOVES[mv.id] : null; if (!M) return 0; let p = M.prio + (this.ab(i) === 'prankster' && M.cat === 'sta' ? 1 : 0) + (this.ab(i) === 'gale-wings' && M.type === 'Vol' && this.act(i).hp >= maxHp(this.act(i)) ? 1 : 0); if (this.field.terrain === 'grassy' && mv.id === 'grassy-glide' && this.grounded(i)) p++; return p; };
    const room = this.field.room ? -1 : 1;
    movers.sort((x, y) => prio(y) - prio(x) || room * (this.stat(y, 'spe') - this.stat(x, 'spe')) || (this.rand() < 0.5 ? -1 : 1));
    { const [f, o] = movers; if (o != null && room > 0 && prio(f) === prio(o) && this.item(f) === 'mouchoir_choix' && this.stat(f, 'spe') / 1.5 <= this.stat(o, 'spe')) this.reveal(f, ev, true); }
    this.movers = movers;
    for (let q = 0; q < movers.length; q++) {
      const i = movers[q], v0 = this.sides[i].vol; this.mvPos = q;
      if (this.over) break;
      if (this.act(i).hp <= 0) continue;
      if (this.act(this.foe(i)).hp <= 0 && !this.sides[i].vol.recharge) { const mv = this.movesOf(i)[actions[i].idx]; const MM = mv && MOVES[mv.id]; if (!MM || MM.cat !== 'sta') continue; }   // la cible est déjà K.O. : on n'attaque pas dans le vide
      this.useMove(i, actions[i].idx, ev, this.duo ? this.foes(i).some(k => !this.sides[k].vol.moved && this.act(k).hp > 0) : i === movers[0]);
      v0.moved = true;   // le Pokémon qui vient d'agir (Interversion peut l'avoir changé de place)
      this.checkFaint(ev);
    }
    if (!this.over) this.endTurn(ev);
    this.checkFaint(ev);
    this.pending = {};
    return ev;
  }
  /** fin de tour : météo, poison, Vampigraine, pièges, compteurs… */
  endTurn(ev) {
    const alive = i => this.act(i).hp > 0, hurt = (i, d, text) => { const m = this.act(i); if (m.hp <= 0 || this.ab(i) === 'magic-guard') return; d = Math.max(1, Math.floor(d)); m.hp = Math.max(0, m.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: m.hp, text }); };
    const heal = (i, d, text) => { const m = this.act(i); if (m.hp <= 0 || m.hp >= maxHp(m)) return; m.hp = Math.min(maxHp(m), m.hp + Math.max(1, Math.floor(d))); ev.push({ t: 'heal', side: i, hp: m.hp, text }); };
    const f = this.field, w = this.weather();
    // météo
    if (f.weather) {
      if (--f.wT <= 0) { ev.push({ t: 'msg', text: WEATHER_END[f.weather] }); f.weather = null; }
      else {
        ev.push({ t: 'msg', text: { sun: 'Le soleil brille.', rain: 'Il pleut.', sand: 'La tempête de sable fait rage.', hail: 'La grêle continue de tomber.', snow: 'Il neige.' }[f.weather] });
        if (w === 'sand') for (const i of this.all()) if (alive(i) && !this.types(i).some(t => ['Roche', 'Sol', 'Acier'].includes(t)) && !['sand-veil', 'sand-rush', 'sand-force', 'overcoat'].includes(this.ab(i))) hurt(i, maxHp(this.act(i)) / 16, `${this.name(i)} est blessé par la tempête de sable !`);
        if (w === 'hail') for (const i of this.all()) if (alive(i) && !this.types(i).includes('Glace') && !['ice-body', 'snow-cloak', 'overcoat'].includes(this.ab(i))) hurt(i, maxHp(this.act(i)) / 16, `${this.name(i)} est blessé par la grêle !`);
        for (const i of this.all()) if (alive(i)) { const a = this.ab(i); if ((a === 'rain-dish' && w === 'rain') || (a === 'ice-body' && (w === 'hail' || w === 'snow'))) heal(i, maxHp(this.act(i)) / 16, `✦ ${talentName(a)} : ${this.name(i)} récupère des PV !`); if (a === 'dry-skin' && w === 'rain') heal(i, maxHp(this.act(i)) / 8, `✦ Peau Sèche : ${this.name(i)} récupère des PV !`); if ((a === 'dry-skin' || a === 'solar-power') && w === 'sun') hurt(i, maxHp(this.act(i)) / 8, `✦ ${talentName(a)} : ${this.name(i)} souffre du soleil !`); }
      }
    }
    for (const i of this.all()) {
      const s = this.sides[i], v = s.vol, m = this.act(i), o = this.foe(i);
      // Prescience / Carnareket
      if (s.cond.future && s.cond.future.turn <= this.turn) { const fu = s.cond.future; s.cond.future = null; if (alive(i)) { ev.push({ t: 'msg', text: `${this.name(i)} subit l'attaque ${fu.name} !` }); const d = Math.min(m.hp, fu.dmg); m.hp -= d; ev.push({ t: 'dmg', side: i, amount: d, hp: m.hp, eff: 1, text: '' }); } }
      // Vœu
      if (s.cond.wish && s.cond.wish.turn <= this.turn) { const wi = s.cond.wish; s.cond.wish = null; if (alive(i)) heal(i, wi.hp, `Le vœu de ${wi.from} se réalise !`); }
      if (!alive(i)) continue;
      if (f.terrain === 'grassy' && this.grounded(i)) heal(i, maxHp(m) / 16, `${this.name(i)} est soigné par le Champ Herbu !`);
      if (v.aquaRing) heal(i, maxHp(m) / 16, `L'Anneau Hydro soigne ${this.name(i)} !`);
      if (v.ingrain) heal(i, maxHp(m) / 16, `${this.name(i)} puise de l'énergie par ses racines !`);
      // Vampigraine
      if (v.leech && alive(o) && this.ab(i) !== 'magic-guard') { const d = Math.max(1, Math.floor(maxHp(m) / 8)), dd = Math.min(d, m.hp); m.hp -= dd; ev.push({ t: 'dmg', side: i, amount: dd, hp: m.hp, text: `Vampigraine draine l'énergie de ${this.name(i)} !` }); const om = this.act(o); if (om.hp < maxHp(om)) { om.hp = Math.min(maxHp(om), om.hp + dd); ev.push({ t: 'heal', side: o, hp: om.hp, text: '' }); } }
      if (!alive(i)) continue;
      // brûlure / poison
      const a = this.ab(i);
      if (m.status === 'PSN' && a === 'poison-heal') heal(i, maxHp(m) / 8, `✦ Soin Poison : ${this.name(i)} récupère des PV !`);
      else if (m.status === 'PSN') { if (m.tox) { v.toxN = (v.toxN || 0) + 1; hurt(i, maxHp(m) * Math.min(15, v.toxN) / 16, `${this.name(i)} souffre gravement du poison !`); } else hurt(i, maxHp(m) / 8, `${this.name(i)} souffre du poison !`); }
      else if (m.status === 'BRN') hurt(i, maxHp(m) / (a === 'heatproof' ? 32 : 16), `${this.name(i)} souffre de sa brûlure !`);
      if (v.curse) hurt(i, maxHp(m) / 4, `${this.name(i)} est touché par la malédiction !`);
      if (v.nightmare && m.status === 'SLP') hurt(i, maxHp(m) / 4, `${this.name(i)} fait un cauchemar !`);
      // pièges (Ligotage, Danse Flammes…)
      if (v.trap) { if (--v.trap.n <= 0) { ev.push({ t: 'msg', text: `${this.name(i)} est libéré de ${v.trap.name} !` }); v.trap = null; } else hurt(i, maxHp(m) / 8, `${this.name(i)} est blessé par ${v.trap.name} !`); }
      if (!alive(i)) continue;
      // Bâillement
      if (v.yawn && --v.yawn <= 0) { v.yawn = 0; if (!m.status) this.inflict(i, 'SLP', ev, false); }
      // Requiem
      if (v.perish) { v.perish--; ev.push({ t: 'msg', text: `Le compte à rebours de ${this.name(i)} passe à ${v.perish} !` }); if (v.perish <= 0) { m.hp = 0; ev.push({ t: 'dmg', side: i, amount: 0, hp: 0, text: '' }); } }
      // compteurs
      for (const [k, txt] of [['taunt', "n'est plus sous l'effet de la Provoc !"], ['magnetRise', "ne lévite plus !"], ['lockOn', null], ['charged', null], ['healBlock', null]]) if (v[k] && typeof v[k] === 'number' && --v[k] <= 0) { v[k] = 0; if (txt) ev.push({ t: 'msg', text: `${this.name(i)} ${txt}` }); }
      if (v.encore && --v.encore.n <= 0) { v.encore = null; ev.push({ t: 'msg', text: `L'Encore de ${this.name(i)} prend fin !` }); }
      if (v.disable && --v.disable.n <= 0) { v.disable = null; ev.push({ t: 'msg', text: `La capacité de ${this.name(i)} n'est plus bloquée !` }); }
      // objets tenus de fin de tour
      const it = this.item(i), nIt = ev.length;
      if (it === 'restes') heal(i, maxHp(m) / 16, `${this.name(i)} récupère un peu de PV grâce aux Restes !`);
      else if (it === 'boue_noire') { if (this.types(i).includes('Poison')) heal(i, maxHp(m) / 16, `${this.name(i)} récupère un peu de PV grâce à la Boue Noire !`); else hurt(i, maxHp(m) / 8, `${this.name(i)} est blessé par la Boue Noire !`); }
      else if (it === 'orbe_flamme' && !m.status && !this.types(i).includes('Feu') && a !== 'water-veil') { m.status = 'BRN'; ev.push({ t: 'status', side: i, status: 'BRN', text: `${this.name(i)} est brûlé par l'Orbe Flamme !` }); }
      else if (it === 'orbe_toxik' && !m.status && !this.types(i).some(t => t === 'Poison' || t === 'Acier') && a !== 'immunity') { m.status = 'PSN'; m.tox = true; v.toxN = 0; ev.push({ t: 'status', side: i, status: 'PSN', text: `${this.name(i)} est gravement empoisonné par l'Orbe Toxik !` }); }
      if (it && ev.length > nIt) this.reveal(i, ev);
      if (!alive(i)) continue;
      // talents de fin de tour
      if (a === 'speed-boost' && this.turn > 0) { this.talMsg(i, ev); this.boost(i, 'spe', 1, ev, false); }
      if (a === 'shed-skin' && m.status && m.status !== 'KO' && this.rand() < 0.3) { m.status = null; ev.push({ t: 'status', side: i, status: null, text: `✦ Mue : ${this.name(i)} est guéri !` }); }
      if (a === 'moody') {
        const ks = ['atk', 'def', 'spa', 'spd', 'spe'], st = v.st, up = ks.filter(k => st[k] < 6), dn = ks.filter(k => st[k] > -6);
        if (up.length) { const u = up[Math.floor(this.rand() * up.length)]; this.talMsg(i, ev); this.boost(i, u, 2, ev, false); const d2 = dn.filter(k => k !== u); if (d2.length) this.boost(i, d2[Math.floor(this.rand() * d2.length)], -1, ev, false); }
      }
    }
    // protections de camp
    const SC = { reflect: 'Protection', lightScreen: 'Mur Lumière', veil: 'Voile Aurore', safeguard: 'Rune Protect', mist: 'Brume', tailwind: 'Vent Arrière' };
    for (const i of [0, 1]) for (const k in SC) { const c = this.sides[i].cond; if (c[k] && --c[k] <= 0) { c[k] = 0; ev.push({ t: 'msg', text: `${SC[k]} ${(i & 1) === 0 ? 'de ton équipe' : "de l'équipe adverse"} prend fin !` }); } }
    if (f.terrain && --f.tT <= 0) { ev.push({ t: 'msg', text: `Le ${TERRAIN_NAME[f.terrain]} disparaît.` }); f.terrain = null; }
    if (f.room && --f.room <= 0) ev.push({ t: 'msg', text: "La Distorsion prend fin : l'espace redevient normal." });
    if (f.gravity && --f.gravity <= 0) ev.push({ t: 'msg', text: 'La gravité redevient normale.' });
    if (f.magic && --f.magic <= 0) ev.push({ t: 'msg', text: 'La Zone Magique se dissipe : les objets refonctionnent.' });
    if (f.wonder && --f.wonder <= 0) ev.push({ t: 'msg', text: 'La Zone Étrange disparaît.' });
    for (const k in f.sport) if (f.sport[k] && --f.sport[k] <= 0) delete f.sport[k];
    this.itemCheck(ev);
  }
  /** un Pokémon entre au combat (changement, ou remplaçant d'un K.O.) */
  switchIn(i, idx, ev, keep, quiet) {
    const s = this.sides[i]; if (idx === s.active && this.act(i).hp > 0) return; if (!s.mons[idx] || s.mons[idx].hp <= 0) return;
    const out = this.act(i), ov = s.vol;
    if (out.hp > 0) {
      ev.push({ t: 'recall', side: i, text: this.mine(i) ? `${out.name}, reviens !` : `${s.name} rappelle ${out.name} !` });
      if (out.ability === 'natural-cure' && out.status && out.status !== 'KO') out.status = null;
      if (out.ability === 'regenerator') out.hp = Math.min(maxHp(out), out.hp + Math.floor(maxHp(out) / 3));
    }
    // l'adversaire n'est plus piégé par ce Pokémon
    for (const k of this.foes(i)) { const fv = this.sides[k].vol; if (fv.trap && fv.trap.from === i) fv.trap = null; fv.trapped = false; fv.attract = false; }
    s.active = idx; s.vol = freshVol(); s.vol.enterTurn = this.turn + 1; s.participants.add(idx);
    if (keep) { s.vol.st = { ...ov.st }; for (const k of ['sub', 'focus', 'leech', 'curse', 'aquaRing', 'ingrain', 'perish', 'magnetRise', 'cnf', 'trapped']) if (ov[k]) s.vol[k] = ov[k]; }
    if (!quiet) ev.push({ t: 'send', side: i, idx, text: this.mine(i) ? `En avant, ${this.act(i).name} !` : `${s.name} envoie ${this.act(i).name} !` });
    this.hazards(i, ev);
    this.entry(ev);
    this.itemCheck(ev);
  }
  /** pièges posés sur le terrain + Vœu Soin */
  hazards(i, ev) {
    const s = this.sides[i], c = s.cond, m = this.act(i); if (m.hp <= 0) return;
    if (c.healWish) { c.healWish = false; m.hp = maxHp(m); if (m.status !== 'KO') m.status = null; ev.push({ t: 'heal', side: i, hp: m.hp, text: `${this.name(i)} est entièrement soigné par le vœu !` }); }
    if (this.item(i) === 'ballon') { ev.push({ t: 'msg', side: i, text: `${this.name(i)} flotte grâce à son Ballon !` }); this.reveal(i, ev); }
    if (this.item(i) === 'grosses_bottes' && (c.rocks || c.spikes || c.tspikes || c.web) && this.ab(i) !== 'magic-guard') this.reveal(i, ev, true);
    if (this.ab(i) === 'magic-guard' || this.item(i) === 'grosses_bottes') return;
    if (c.rocks) { const d = Math.max(1, Math.floor(maxHp(m) * typeEff('Roche', this.types(i)) / 8)); m.hp = Math.max(0, m.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: m.hp, text: `Des pierres pointues blessent ${this.name(i)} !` }); }
    if (!this.grounded(i)) return;
    if (c.spikes) { const d = Math.max(1, Math.floor(maxHp(m) * [0, 1 / 8, 1 / 6, 1 / 4][c.spikes])); m.hp = Math.max(0, m.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: m.hp, text: `${this.name(i)} est blessé par les Picots !` }); }
    if (c.tspikes && m.hp > 0) { if (this.types(i).includes('Poison')) { c.tspikes = 0; ev.push({ t: 'msg', text: `${this.name(i)} absorbe les Pics Toxik !` }); } else if (!m.status && !this.types(i).includes('Acier')) this.inflict(i, 'PSN', ev, false, null, c.tspikes >= 2); }
    if (c.web && m.hp > 0) { ev.push({ t: 'msg', text: `${this.name(i)} est pris dans la Toile Gluante !` }); this.boost(i, 'spe', -1, ev, true); }
  }
  /** remplaçant d'un Pokémon K.O. (choisi entre deux tours) */
  replace(i, idx, ev) { this.switchIn(i, idx, ev); }
  checkFaint(ev) {
    for (const i of this.all()) {
      const m = this.act(i);
      if (m.hp <= 0 && m.status !== 'KO') {
        m.hp = 0; m.status = 'KO'; m.tox = false; ev.push({ t: 'faint', side: i, text: `${this.name(i)} est K.O. !` });
        this.sides[i].faintTurn = this.turn;
      }
    }
    if (this.duo) { for (const t of [0, 1]) if (!this.teamCan(t)) { this.over = true; this.winner = 1 - t; } }
    else for (const i of [0, 1]) if (!this.canFight(i)) { this.over = true; this.winner = 1 - i; }
  }
  /** change un niveau de statistique (avec Simple, Contraire, Corps Sain, Brume, Acharné…) */
  boost(tgt, k, c, ev, byFoe) {
    if (!k || !(k in this.sides[tgt].vol.st) || this.act(tgt).hp <= 0) return false;
    const a = this.ab(tgt), nm = this.name(tgt), st = this.sides[tgt].vol.st;
    if (a === 'simple') c *= 2; if (a === 'contrary') c = -c;
    if (c < 0 && byFoe && this.sides[tgt].cond.mist) { ev.push({ t: 'msg', text: `${nm} est protégé par la Brume !` }); return false; }
    if (c < 0 && byFoe && (NO_LOWER.includes(a) || (a === 'hyper-cutter' && k === 'atk') || (a === 'keen-eye' && k === 'acc') || (a === 'big-pecks' && k === 'def'))) {
      ev.push({ t: 'msg', side: tgt, text: `✦ ${talentName(a)} : ${STAT_NAME[k]} de ${nm} ne peut pas baisser !` }); return false;
    }
    const old = st[k]; st[k] = Math.max(-6, Math.min(6, old + c));
    ev.push({ t: 'stat', side: tgt, stat: k, n: c, text: st[k] === old ? `${UPF(STAT_NAME[k])} de ${nm} ne peut plus ${c > 0 ? 'monter' : 'baisser'} !` : `${UPF(STAT_NAME[k])} de ${nm} ${c > 0 ? (c > 2 ? 'augmente énormément' : c > 1 ? 'augmente beaucoup' : 'augmente') : (c < -1 ? 'baisse beaucoup' : 'baisse')} !` });
    if (c < 0 && byFoe && st[k] !== old) {
      if (a === 'defiant') { this.talMsg(tgt, ev); this.boost(tgt, 'atk', 2, ev, false); }
      else if (a === 'competitive') { this.talMsg(tgt, ev); this.boost(tgt, 'spa', 2, ev, false); }
    }
    return st[k] !== old;
  }
  /** talents qui annulent une capacité de ce type (Lévitation, Absorb Eau…) ; renvoie true si bloquée */
  absorb(i, j, M, type, ev) {
    const a = this.ab(j), foe = this.act(j), nm = this.name(j);
    if (this.ab(i) === 'mold-breaker' || this.ab(i) === 'teravolt' || this.ab(i) === 'turboblaze') return false;
    const heal = () => { if (foe.hp < maxHp(foe)) { foe.hp = Math.min(maxHp(foe), foe.hp + Math.floor(maxHp(foe) / 4)); ev.push({ t: 'heal', side: j, hp: foe.hp, text: `✦ ${talentName(a)} : ${nm} récupère des PV !` }); } else this.talMsg(j, ev, ': ça n\'a aucun effet !'); return true; };
    if (a === 'levitate' && type === 'Sol' && !this.grounded(j)) { ev.push({ t: 'msg', text: `✦ Lévitation : ${nm} flotte, ça ne l'affecte pas !` }); return true; }
    if ((a === 'water-absorb' || a === 'dry-skin') && type === 'Eau') return heal();
    if (a === 'volt-absorb' && type === 'Électrik') return heal();
    if (a === 'motor-drive' && type === 'Électrik') { this.talMsg(j, ev); this.boost(j, 'spe', 1, ev, false); return true; }
    if (a === 'lightning-rod' && type === 'Électrik') { this.talMsg(j, ev); this.boost(j, 'spa', 1, ev, false); return true; }
    if (a === 'storm-drain' && type === 'Eau') { this.talMsg(j, ev); this.boost(j, 'spa', 1, ev, false); return true; }
    if (a === 'sap-sipper' && type === 'Plante') { this.talMsg(j, ev); this.boost(j, 'atk', 1, ev, false); return true; }
    if (a === 'flash-fire' && type === 'Feu') { this.sides[j].vol.flash = true; this.talMsg(j, ev, ': ses capacités Feu deviennent plus fortes !'); return true; }
    if (a === 'wonder-guard' && (M.pow || M.dmgMove) && this.eff(i, j, type) <= 1) { ev.push({ t: 'msg', text: `✦ Garde Mystik : ça n'affecte pas ${nm} !` }); return true; }
    if (a === 'soundproof' && SOUND.test(M.id || '')) { this.talMsg(j, ev, ': ça ne l\'affecte pas !'); return true; }
    if (a === 'bulletproof' && /ball|bomb|sphere|bullet|shell|pollen|octazooka|zap-cannon/.test(M.id || '')) { this.talMsg(j, ev, ': ça ne l\'affecte pas !'); return true; }
    return false;
  }
  /* ----- puissance des attaques ----- */
  /** puissance réelle d'une attaque (null = la capacité échoue) ; est = estimation pour l'IA */
  power(i, j, M, est) {
    const me = this.act(i), foe = this.act(j), v = this.sides[i].vol, fv = this.sides[j].vol, id = M.id, w = this.weather();
    const kg = m => (species(m.dex) || {}).kg || 30, r = me.hp / maxHp(me);
    const posBoosts = Object.values(v.st).reduce((a, x) => a + Math.max(0, x), 0);
    switch (id) {
      case 'low-kick': case 'grass-knot': { const k = kg(foe); return k < 10 ? 20 : k < 25 ? 40 : k < 50 ? 60 : k < 100 ? 80 : k < 200 ? 100 : 120; }
      case 'heavy-slam': case 'heat-crash': { const q = kg(me) / Math.max(0.1, kg(foe)); return q >= 5 ? 120 : q >= 4 ? 100 : q >= 3 ? 80 : q >= 2 ? 60 : 40; }
      case 'gyro-ball': return Math.max(1, Math.min(150, Math.floor(25 * this.stat(j, 'spe') / Math.max(1, this.stat(i, 'spe'))) + 1));
      case 'electro-ball': { const q = this.stat(i, 'spe') / Math.max(1, this.stat(j, 'spe')); return q >= 4 ? 150 : q >= 3 ? 120 : q >= 2 ? 80 : q >= 1 ? 60 : 40; }
      case 'reversal': case 'flail': { const p = Math.floor(48 * me.hp / maxHp(me)); return p <= 1 ? 200 : p <= 4 ? 150 : p <= 9 ? 100 : p <= 16 ? 80 : p <= 32 ? 40 : 20; }
      case 'eruption': case 'water-spout': case 'dragon-energy': return Math.max(1, Math.floor(150 * r));
      case 'wring-out': case 'crush-grip': return Math.max(1, Math.floor(120 * foe.hp / maxHp(foe)));
      case 'spit-up': return v.stock ? 100 * v.stock : null;
      case 'beat-up': return 5 + Math.floor(((species(me.dex) || {}).stats || { atk: 50 }).atk / 10);
      case 'present': return est ? 50 : 1;   // tiré au sort au moment de l'attaque
      case 'fling': return null;   // pas d'objet tenu dans ce jeu
      case 'stored-power': case 'power-trip': return 20 + 20 * posBoosts;
      case 'punishment': return Math.min(200, 60 + 20 * Object.values(fv.st).reduce((a, x) => a + Math.max(0, x), 0));
      case 'facade': return me.status && me.status !== 'KO' && me.status !== 'SLP' ? 140 : 70;
      case 'hex': return foe.status && foe.status !== 'KO' ? 130 : 65;
      case 'venoshock': return foe.status === 'PSN' ? 130 : 65;
      case 'brine': return foe.hp <= maxHp(foe) / 2 ? 130 : 65;
      case 'payback': return fv.moved ? 100 : 50;
      case 'avalanche': case 'revenge': return v.lastHit && v.lastHit.from === j ? 120 : 60;
      case 'assurance': return fv.dmgThisTurn ? 120 : 60;
      case 'retaliate': return this.sides[i].faintTurn === this.turn - 1 ? 140 : 70;
      case 'rage-fist': return Math.min(350, 50 + 50 * (me._hits || 0));
      case 'acrobatics': return this.item(i) ? 55 : 110;   // doublée sans objet tenu
      case 'wake-up-slap': return foe.status === 'SLP' ? 140 : 70;
      case 'smelling-salts': return foe.status === 'PAR' ? 140 : 70;
      case 'stomping-tantrum': case 'temper-flare': return v.lastFailed ? 150 : 75;
      case 'echoed-voice': return Math.min(200, 40 * (1 + (this.echo && this.echo.turn === this.turn - 1 ? this.echo.n : 0)));
      case 'fury-cutter': return Math.min(160, 40 * 2 ** (v.lastId === 'fury-cutter' ? Math.min(2, v.cutter || 0) : 0));
      case 'rollout': case 'ice-ball': return 30 * 2 ** ((v.lock && v.lock.id === id ? v.lock.k : 0) + (v.curl ? 1 : 0));
      case 'weather-ball': return w ? 100 : 50;
      case 'solar-beam': case 'solar-blade': return ['rain', 'sand', 'hail', 'snow'].includes(w) ? M.pow / 2 : M.pow;
      case 'terrain-pulse': return this.field.terrain && this.grounded(i) ? 100 : 50;
      case 'rising-voltage': return this.field.terrain === 'electric' && this.grounded(j) ? 140 : 70;
      case 'misty-explosion': return this.field.terrain === 'misty' ? 150 : 100;
      case 'expanding-force': return this.field.terrain === 'psychic' ? 120 : 80;
      case 'lash-out': return v.statDropped ? 150 : 75;
      case 'bolt-beak': case 'fishious-rend': return fv.moved ? 85 : 170;
      case 'trump-card': return 40;
      case 'magnitude': return est ? 70 : [10, 30, 50, 70, 90, 110, 150][[0, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 4, 4, 4, 4, 5, 5, 6][Math.floor(this.rand() * 20)]];
    }
    return M.pow;
  }
  /** dégâts fixes (Riposte, Effort, Frappe Atlas…) ; undefined = calcul normal, null = échec */
  fixedDmg(i, j, M) {
    const me = this.act(i), foe = this.act(j), v = this.sides[i].vol, id = M.id;
    switch (id) {
      case 'counter': return v.lastHit && v.lastHit.from === j && v.lastHit.cat === 'phy' ? v.lastHit.amount * 2 : null;
      case 'mirror-coat': return v.lastHit && v.lastHit.from === j && v.lastHit.cat === 'spe' ? v.lastHit.amount * 2 : null;
      case 'metal-burst': case 'comeuppance': return v.lastHit && v.lastHit.from === j ? Math.floor(v.lastHit.amount * 1.5) : null;
      case 'endeavor': return foe.hp > me.hp ? foe.hp - me.hp : null;
      case 'final-gambit': return me.hp;
      case 'natures-madness': case 'super-fang': case 'ruination': return Math.max(1, Math.floor(foe.hp / 2));
      case 'seismic-toss': case 'night-shade': return me.level;
      case 'psywave': return Math.max(1, Math.floor(me.level * (50 + Math.floor(this.rand() * 101)) / 100));
      case 'dragon-rage': return 40;
      case 'sonic-boom': return 20;
      case 'bide': return v.bideDmg ? v.bideDmg * 2 : null;
    }
    if (M.fixed) return M.fixed === 'lvl' ? me.level : M.fixed === 'half' ? Math.max(1, Math.floor(foe.hp / 2)) : M.fixed;
    return undefined;
  }

  /* ----- utilisation d'une capacité ----- */
  useMove(i, idx, ev, first) {
    const s = this.sides[i], me = this.act(i), j = this.foe(i), vol = s.vol, a = this.ab(i);
    const stop = () => { vol.lock = null; vol.semi = null; vol.lastFailed = true; vol.cutter = 0; };
    // contrecoup d'Ultralaser & co.
    if (vol.recharge) { vol.recharge = null; ev.push({ t: 'msg', text: `${this.name(i)} doit se reposer !` }); vol.lastFailed = false; return; }
    const moves = this.movesOf(i);
    let mv = idx >= 0 ? moves[idx] : null, id = mv ? mv.id : 'struggle';
    const locked = !!(vol.lock && vol.lock.idx === idx);
    if (locked) id = vol.lock.id;
    else if (mv && mv.id === 'mimic' && vol.mimic) id = vol.mimic;
    let M = MOVES[id];
    if (!M || (mv && mv.pp <= 0 && !locked)) { id = 'struggle'; M = MOVES.struggle || { name: 'Lutte', type: 'Normal', cat: 'phy', pow: 50, acc: 0, pp: 1 }; mv = null; idx = -1; }
    M = { ...M, id };
    // empêchements
    if (vol.flinch) { ev.push({ t: 'msg', text: `${this.name(i)} a peur et n'attaque pas !` }); if (a === 'steadfast') { this.talMsg(i, ev); this.boost(i, 'spe', 1, ev, false); } stop(); return; }
    if (a === 'truant') { vol.loaf = !vol.loaf; if (!vol.loaf) { ev.push({ t: 'msg', text: `✦ Absentéisme : ${this.name(i)} paresse…` }); return; } }
    if (me.status === 'SLP') {
      if (vol.sleep <= 0) vol.sleep = 2 + Math.floor(this.rand() * 3);
      vol.sleep -= a === 'early-bird' ? 2 : 1;
      if (vol.sleep > 0) { ev.push({ t: 'msg', side: i, text: `${this.name(i)} dort profondément…` }); if (!SLEEP_OK.has(id)) { stop(); return; } }
      else { me.status = null; vol.nightmare = false; ev.push({ t: 'status', side: i, status: null, text: `${this.name(i)} se réveille !` }); }
    }
    if (me.status === 'GEL') {
      if (this.rand() < 0.2 || ['flame-wheel', 'sacred-fire', 'flare-blitz', 'scald', 'fusion-flare', 'burn-up', 'steam-eruption', 'pyro-ball', 'scorching-sands'].includes(id)) { me.status = null; ev.push({ t: 'status', side: i, status: null, text: `${this.name(i)} n'est plus gelé !` }); }
      else { ev.push({ t: 'msg', text: `${this.name(i)} est gelé ! Il ne peut pas bouger !` }); stop(); return; }
    }
    if (me.status === 'PAR' && this.rand() < 0.25) { ev.push({ t: 'msg', text: `${this.name(i)} est paralysé ! Il ne peut pas attaquer !` }); stop(); return; }
    if (vol.cnf > 0) {
      vol.cnf--;
      if (vol.cnf === 0) ev.push({ t: 'msg', text: `${this.name(i)} n'est plus confus !` });
      else {
        ev.push({ t: 'msg', text: `${this.name(i)} est confus…` });
        if (this.rand() < 0.33) {
          const d = this.damage(i, i, { pow: 40, cat: 'phy', type: '???' }).dmg; me.hp = Math.max(0, me.hp - d);
          ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `Il se blesse dans sa confusion !` }); stop(); return;
        }
      }
    }
    if (vol.attract) { ev.push({ t: 'msg', text: `${this.name(i)} est amoureux de ${this.name(j)} !` }); if (this.rand() < 0.5) { ev.push({ t: 'msg', text: `${this.name(i)} est trop amoureux pour attaquer !` }); stop(); return; } }
    // capacité interdite (Provoc, Entrave, Tourmente…) : le PP n'est pas dépensé
    if (mv && !locked) { const why = this.cantUse(i, idx, true); if (why && !(vol.encore && vol.encore.idx === idx)) { ev.push({ t: 'msg', text: why }); stop(); return; } }
    if (id === 'focus-punch' && vol.hitThisTurn) { ev.push({ t: 'msg', text: `${this.name(i)} perd sa concentration et n'attaque pas !` }); stop(); return; }
    // PP (pas pour le 2e tour d'une attaque en deux temps, ni pendant Colère / Roulade)
    if (mv && !locked) { mv.pp = Math.max(0, mv.pp - 1); if (this.ab(j) === 'pressure' && mv.pp > 0) mv.pp--; }
    if (!locked) { vol.cutter = vol.lastId === 'fury-cutter' && id === 'fury-cutter' ? (vol.cutter || 0) + 1 : 0; }
    vol.destiny = false; vol.grudge = false;
    if (!PROTECTS[id] && id !== 'endure' && id !== 'quick-guard') vol.protN = 0;
    if (id !== 'rage') vol.rage = false; else vol.rage = true;
    vol.lastIdx = idx; vol.lastId = id; (vol.used = vol.used || new Set()).add(idx);
    if (mv && !locked && CHOICE[this.item(i)] && vol.choice == null) vol.choice = idx;   // objets « Choix » : bloqué sur cette capacité
    const ok = this.exec(i, M, ev, first, idx, locked);
    vol.lastFailed = !ok;
    this.itemCheck(ev);
    if (!CALLERS.has(id)) this.lastMove = id;
  }
  /** effet d'une capacité ; renvoie true si elle a fonctionné */
  exec(i, M, ev, first, idx = -1, locked = false, called = false) {
    const s = this.sides[i], me = this.act(i), j = this.foe(i), foe = this.act(j), vol = s.vol, fv = this.sides[j].vol, a = this.ab(i), fa = () => this.ab(j), id = M.id;
    const fail = (t) => { ev.push({ t: 'msg', text: t || 'Mais cela échoue !' }); return false; };
    // capacités qui en appellent une autre
    if (CALLERS.has(id)) {
      ev.push({ t: 'use', side: i, move: id, type: M.type, cat: M.cat, text: `${this.name(i)} utilise ${M.name} !` });
      let pick = null;
      if (id === 'metronome') { const all = Object.keys(MOVES).filter(k => !NO_CALL.has(k)); pick = all[Math.floor(this.rand() * all.length)]; }
      else if (id === 'mirror-move') pick = fv.lastId && !NO_CALL.has(fv.lastId) && fv.lastId !== 'struggle' ? fv.lastId : null;
      else if (id === 'copycat') pick = this.lastMove && !NO_CALL.has(this.lastMove) ? this.lastMove : null;
      else if (id === 'assist') { const all = s.mons.filter(m => m !== me).flatMap(m => m.moves.map(x => x.id)).filter(k => MOVES[k] && !NO_CALL.has(k) && !CHARGE[k]); pick = all.length ? all[Math.floor(this.rand() * all.length)] : null; }
      else if (id === 'sleep-talk') { if (me.status !== 'SLP') return fail(); const all = me.moves.map(x => x.id).filter(k => MOVES[k] && !NO_CALL.has(k) && !CHARGE[k] && k !== 'sleep-talk'); pick = all.length ? all[Math.floor(this.rand() * all.length)] : null; }
      else if (id === 'nature-power') pick = { electric: 'thunderbolt', grassy: 'energy-ball', misty: 'moonblast', psychic: 'psychic' }[this.field.terrain] || 'tri-attack';
      if (!pick || !MOVES[pick]) return fail();
      return this.exec(i, { ...MOVES[pick], id: pick }, ev, first, -1, false, true);
    }
    let type = this.moveType(i, M);
    const fx = this.fixedDmg(i, j, M);
    let pow = M.pow > 0 || fx !== undefined ? this.power(i, j, M) : this.power(i, j, M);
    const isDmg = fx !== undefined || (M.cat !== 'sta' && (pow > 0 || pow === null));
    // Bluff / Escarmouche : seulement au premier tour après l'arrivée au combat
    if ((id === 'fake-out' || id === 'first-impression') && vol.enterTurn !== this.turn) { ev.push({ t: 'use', side: i, move: id, type, cat: M.cat, text: `${this.name(i)} utilise ${M.name} !` }); return fail(); }
    // attaques en deux tours : 1er tour = préparation
    if (CHARGE[id] && !(locked && vol.lock && vol.lock.kind === 'charge')) {
      const [txt, semi, st] = CHARGE[id];
      const sunny = (id === 'solar-beam' || id === 'solar-blade') && this.weather() === 'sun';
      const fast = sunny || (id === 'meteor-beam' && false) || (id === 'electro-shot' && this.weather() === 'rain');
      if (!fast) {
        ev.push({ t: 'msg', side: i, text: `${this.name(i)} ${txt}` });
        if (st) this.boost(i, st[0], st[1], ev, false);
        if (this.item(i) === 'herbe_pouvoir') this.useItem(i, ev, `${this.name(i)} est prêt tout de suite grâce à son Herbe Pouvoir !`);
        else { vol.lock = { kind: 'charge', id, idx }; vol.semi = semi || null; return true; }
      }
    }
    if (locked && vol.lock && vol.lock.kind === 'charge') { vol.lock = null; vol.semi = null; }
    if (id === 'geomancy') { ev.push({ t: 'use', side: i, move: id, type, cat: M.cat, text: `${this.name(i)} utilise ${M.name} !` }); this.boost(i, 'spa', 2, ev, false); this.boost(i, 'spd', 2, ev, false); this.boost(i, 'spe', 2, ev, false); return true; }
    // Patience : 2 tours à encaisser, puis on rend le double
    if (id === 'bide') {
      if (!(locked && vol.lock && vol.lock.kind === 'bide')) { vol.lock = { kind: 'bide', id, idx, n: 2 }; vol.bideDmg = 0; ev.push({ t: 'msg', text: `${this.name(i)} se met à encaisser les coups !` }); return true; }
      if (--vol.lock.n > 0) { ev.push({ t: 'msg', text: `${this.name(i)} encaisse les coups !` }); return true; }
      vol.lock = null; ev.push({ t: 'msg', text: `${this.name(i)} libère son énergie !` });
    }
    ev.push({ t: 'use', side: i, move: id, type, cat: M.cat, text: `${this.name(i)} utilise ${M.name} !` });
    // Prescience / Carnareket : l'attaque frappera dans deux tours
    if (id === 'future-sight' || id === 'doom-desire') { const fc = this.sides[j].cond; if (fc.future || foe.hp <= 0) return fail(); fc.future = { turn: this.turn + 2, dmg: this.damage(i, j, { ...M, pow }, type).dmg, name: M.name }; ev.push({ t: 'msg', text: `${this.name(i)} prévoit une attaque !` }); return true; }
    // capacités de statut qui ne visent pas l'adversaire
    const targetsFoe = isDmg || FOE_STA.has(id) || (M.cat === 'sta' && ((M.ail && !M.self) || (M.stats && !M.self)));
    if (!targetsFoe) return this.statusMove(i, M, ev, first);
    if (this.duo && !(isDmg && SPREAD.has(id)) && !this.forceT) { this.redirect = true; try { return this.execOn(i, M, ev, first, idx, locked, called, type); } finally { this.redirect = false; } }
    if (this.duo && isDmg && SPREAD.has(id)) {
      const tg = this.all().filter(k => k !== i && ((k & 1) !== (i & 1) || SPREAD_ALL.has(id)) && this.act(k).hp > 0);
      if (!tg.length) return fail("Mais il n'y a pas de cible…");
      let any = false; this.spreadN = tg.length; const acc = this.spreadAcc = { total: 0 };
      try { for (const t of tg) { if (this.act(t).hp <= 0) continue; if (this.sides[t].cond.wideGuard === this.turn && (t & 1) !== (i & 1)) { ev.push({ t: 'msg', text: `Garde Large protège ${this.name(t)} !` }); continue; } this.forceT = [i, t]; if (this.execOn(i, M, ev, first, idx, locked, called, type)) any = true; } }
      finally { this.forceT = null; this.spreadN = 1; this.spreadAcc = null; }
      const me = this.act(i);
      if (acc.total && me.hp > 0) {
        if (me.hp < maxHp(me) && this.item(i) === 'grelot_coque') { me.hp = Math.min(maxHp(me), me.hp + Math.max(1, Math.floor(acc.total / 8))); ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(i)} récupère des PV grâce au Grelot Coque !` }); this.reveal(i, ev); }
        if (this.item(i) === 'orbe_vie' && this.ab(i) !== 'magic-guard') { const d = Math.max(1, Math.floor(maxHp(me) / 10)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} perd des PV à cause de l'Orbe Vie !` }); }
      }
      return any;
    }
    return this.execOn(i, M, ev, first, idx, locked, called, type);
  }
  /** la suite d'une capacité qui vise un adversaire précis (this.foe(i)) */
  execOn(i, M, ev, first, idx, locked, called, type) {
    const s = this.sides[i], me = this.act(i), j = this.foe(i), foe = this.act(j), vol = s.vol, fv = this.sides[j].vol, a = this.ab(i), fa = () => this.ab(j), id = M.id;
    const fail = (t) => { ev.push({ t: 'msg', text: t || 'Mais cela échoue !' }); return false; };
    const fx = this.fixedDmg(i, j, M), pow = this.power(i, j, M), isDmg = fx !== undefined || (M.cat !== 'sta' && (pow > 0 || pow === null));
    if (foe.hp <= 0 && !SELF_KO.has(id)) return fail("Mais il n'y a pas de cible…");
    // Abri & co.
    if (fv.protect && !BREAK_PROTECT.has(id) && !(fv.protect === 'quick' && (M.prio || 0) <= 0)) {
      ev.push({ t: 'msg', text: `${this.name(j)} se protège !` });
      if (isContact(M) && isDmg) {
        if (fv.protect === 'spiky-shield' || fv.protect === 'burning-bulwark') { const d = Math.max(1, Math.floor(maxHp(me) / 8)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} est blessé par la protection !` }); }
        if (fv.protect === 'kings-shield') this.boost(i, 'atk', -1, ev, true);
        if (fv.protect === 'obstruct') this.boost(i, 'def', -2, ev, true);
        if (fv.protect === 'silk-trap') this.boost(i, 'spe', -1, ev, true);
        if (fv.protect === 'baneful-bunker' && !me.status) this.inflict(i, 'PSN', ev, false);
      }
      if (CRASH.has(id)) this.crash(i, ev);
      if (RAMPAGE.has(id) || id === 'rollout' || id === 'ice-ball') vol.lock = null;
      if (SELF_KO.has(id) && ['explosion', 'self-destruct', 'misty-explosion'].includes(id)) { me.hp = 0; }
      return false;
    }
    if (BREAK_PROTECT.has(id) && fv.protect) { fv.protect = null; ev.push({ t: 'msg', text: `${this.name(j)} n'est plus protégé !` }); }
    // Reflet Magik : renvoie les capacités de statut
    if (!isDmg && (fv.magicCoat || fa() === 'magic-bounce') && !called) { ev.push({ t: 'msg', text: `${this.name(j)} renvoie ${M.name} !` }); return this.exec(j, M, ev, false, -1, false, true); }
    // Corps en Or : les capacités de statut des autres échouent
    if (!isDmg && i !== j && foe.hp > 0 && fa() === 'good-as-gold' && (FOE_STA.has(id) || (M.ail && !M.self) || (M.stats && !M.self))) return fail(`✦ Corps en Or : ${this.name(j)} n'est pas affecté !`);
    // talents de l'adversaire qui bloquent la capacité
    if (foe.hp > 0 && (isDmg || M.ail) && this.absorb(i, j, { ...M, dmgMove: isDmg }, type, ev)) { if (CRASH.has(id)) this.crash(i, ev); vol.lock = null; return false; }
    // Coup Bas : échoue si la cible ne prépare pas une attaque
    if (id === 'sucker-punch' || id === 'thunderclap') { const fa2 = this.actions && this.actions[j]; const fm = fa2 && fa2.type === 'move' ? MOVES[(this.movesOf(j)[fa2.idx] || {}).id] : null; if (fv.moved || !fm || fm.cat === 'sta') return fail(); }
    if (id === 'dream-eater' && foe.status !== 'SLP') return fail(`${this.name(j)} ne dort pas… Ça n'a aucun effet !`);
    if (id === 'snore' && me.status !== 'SLP') return fail();
    if (id === 'synchronoise' && !this.types(i).some(t => this.types(j).includes(t))) return fail(`Ça n'affecte pas ${this.name(j)}…`);
    if (id === 'last-resort') { const others = this.movesOf(i).map((x, k) => k).filter(k => this.movesOf(i)[k].id !== 'last-resort'); if (!others.length || !others.every(k => vol.used && vol.used.has(k))) return fail(); }
    if (id === 'belch') { /* pas de baies dans ce jeu : on l'autorise */ }
    if (pow === null || fx === null) return fail();
    // précision (Verrouillage, Annule Garde, semi-invulnérabilité…)
    const noGuard = a === 'no-guard' || fa() === 'no-guard';
    if (fv.semi && !noGuard && !vol.lockOn && !(fv.semi === 'air' && HIT_AIR.has(id)) && !(fv.semi === 'ground' && HIT_GROUND.has(id)) && !(fv.semi === 'water' && HIT_WATER.has(id))) {
      ev.push({ t: 'miss', side: i, text: `${this.name(j)} évite l'attaque !` }); if (CRASH.has(id)) this.crash(i, ev); vol.lock = null; return false;
    }
    let acc = M.acc;
    const w = this.weather();
    if ((id === 'thunder' || id === 'hurricane') && w === 'rain') acc = 0; else if ((id === 'thunder' || id === 'hurricane') && w === 'sun') acc = 50;
    if (id === 'blizzard' && (w === 'hail' || w === 'snow')) acc = 0;
    if (id === 'toxic' && this.types(i).includes('Poison')) acc = 0;
    if (M.ohko) acc = Math.max(1, 30 + me.level - foe.level);
    if (acc && !noGuard && !vol.lockOn) {
      if (M.ohko && foe.level > me.level) return fail(`Ça n'affecte pas ${this.name(j)}…`);
      let p = acc / 100;
      if (!M.ohko) p *= ACC_STAGE(Math.max(-6, Math.min(6, vol.st.acc - (fv.foresight ? Math.max(0, 0) : this.sides[j].vol.st.eva))));
      if (a === 'compound-eyes') p *= 1.3; if (a === 'victory-star') p *= 1.1; if (a === 'hustle' && M.cat === 'phy') p *= 0.8;
      if (this.field.gravity) p *= 5 / 3;
      if ((fa() === 'sand-veil' && w === 'sand') || (fa() === 'snow-cloak' && (w === 'hail' || w === 'snow'))) p *= 0.8;
      if (this.rand() >= p) { ev.push({ t: 'miss', side: i, text: `${this.name(j)} évite l'attaque !` }); if (CRASH.has(id)) this.crash(i, ev); if (RAMPAGE.has(id) || id === 'rollout' || id === 'ice-ball') vol.lock = null; if (SELF_KO.has(id) && ['explosion', 'self-destruct', 'misty-explosion'].includes(id)) me.hp = 0; return false; }
    }
    if (vol.lockOn) vol.lockOn = 0;
    if (!isDmg) return this.foeStatus(i, M, ev);
    return this.attack(i, M, ev, first, type, pow, fx, idx, locked);
  }
  crash(i, ev) { const me = this.act(i); if (this.ab(i) === 'magic-guard') return; const d = Math.max(1, Math.floor(maxHp(me) / 2)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} s'écrase au sol !` }); }
  /** partie « dégâts » d'une attaque */
  attack(i, M, ev, first, type, pow, fx, idx, locked) {
    const s = this.sides[i], me = this.act(i), j = this.foe(i), foe = this.act(j), vol = s.vol, fv = this.sides[j].vol, a = this.ab(i), fa = () => this.ab(j), id = M.id;
    const eff = this.eff(i, j, type);
    if (eff === 0) { ev.push({ t: 'msg', text: `Ça n'affecte pas ${this.name(j)}…` }); if (CRASH.has(id)) this.crash(i, ev); vol.lock = null; if (['explosion', 'self-destruct', 'misty-explosion'].includes(id)) me.hp = 0; return false; }
    if (M.ohko) {
      if (fa() === 'sturdy') { this.talMsg(j, ev, ': il tient bon !'); return false; }
      const d = foe.hp; foe.hp = 0; ev.push({ t: 'dmg', side: j, amount: d, hp: 0, eff: 1, text: 'K.O. en un coup !' }); return true;
    }
    // Casse-Brique : brise les protections
    if ((id === 'brick-break' || id === 'psychic-fangs' || id === 'raging-bull') && (this.sides[j].cond.reflect || this.sides[j].cond.lightScreen || this.sides[j].cond.veil)) { const c = this.sides[j].cond; c.reflect = c.lightScreen = c.veil = 0; ev.push({ t: 'msg', text: 'Les protections adverses volent en éclats !' }); }
    // Cadeau : peut soigner la cible
    if (id === 'present') { const r = this.rand(); if (r < 0.2) { if (foe.hp >= maxHp(foe)) return true; foe.hp = Math.min(maxHp(foe), foe.hp + Math.floor(maxHp(foe) / 4)); ev.push({ t: 'heal', side: j, hp: foe.hp, text: `${this.name(j)} récupère des PV !` }); return true; } pow = r < 0.6 ? 40 : r < 0.9 ? 80 : 120; }
    // Colère / Mania : 2 ou 3 tours d'affilée
    if (RAMPAGE.has(id) && !(locked && vol.lock && vol.lock.kind === 'rampage')) vol.lock = { kind: 'rampage', id, idx, n: 2 + Math.floor(this.rand() * 2) };
    if ((id === 'rollout' || id === 'ice-ball') && !(locked && vol.lock && vol.lock.kind === 'roll')) vol.lock = { kind: 'roll', id, idx, k: 0 };
    if (id === 'uproar' && !(locked && vol.lock && vol.lock.kind === 'uproar')) { vol.lock = { kind: 'uproar', id, idx, n: 3 }; ev.push({ t: 'msg', text: `${this.name(i)} fait un BROUHAHA !` }); }
    let hits = M.hits ? (a === 'skill-link' ? M.hits[1] : M.hits[0] + Math.floor(this.rand() * (M.hits[1] - M.hits[0] + 1))) : 1;
    if (M.hits && M.hits[0] === 2 && M.hits[1] === 5 && !(a === 'skill-link')) { const r = this.rand(); hits = r < 0.35 ? 2 : r < 0.7 ? 3 : r < 0.85 ? 4 : 5; }
    if (M.hits && M.hits[0] === 2 && M.hits[1] === 5 && a !== 'skill-link' && this.item(i) === 'des_pipes') { hits = this.rand() < 0.5 ? 4 : 5; this.reveal(i, ev, true); }
    if (id === 'beat-up') hits = Math.max(1, s.mons.filter(m => m.hp > 0 && !m.status).length);
    const serene = a === 'serene-grace' ? 2 : 1, sheer = a === 'sheer-force' && ((M.ail && M.pow) || M.flinch || (M.stats && !M.self && !SELF_DROP.has(id) && M.pow)), dust = fa() === 'shield-dust' || this.item(j) === 'cape_furtive';
    let total = 0, n = 0, broke = false, subHit = false;
    const subOn = () => fv.sub > 0 && !SOUND.test(id) && a !== 'infiltrator';
    for (let h = 0; h < hits && foe.hp > 0; h++) {
      let dmg, r;
      if (fx !== undefined) { dmg = fx; r = { dmg, eff: 1, crit: false }; }
      else { const pw = id === 'triple-kick' ? 10 * (h + 1) : id === 'triple-axel' ? 20 * (h + 1) : pow; r = this.damage(i, j, { ...M, pow: pw }, type); dmg = r.dmg; }
      if (subOn()) {
        subHit = true; const d = Math.min(fv.sub, dmg); fv.sub -= d; total += d; n++;
        ev.push({ t: 'msg', text: `Le clone de ${this.name(j)} encaisse le coup à sa place !` });
        if (fv.sub <= 0) { fv.sub = 0; ev.push({ t: 'msg', text: `Le clone de ${this.name(j)} disparaît…` }); }
        continue;
      }
      const full = foe.hp >= maxHp(foe);
      if (full && dmg >= foe.hp && fa() === 'sturdy') { dmg = foe.hp - 1; }
      if (dmg >= foe.hp && fv.endure) { dmg = foe.hp - 1; ev.push({ t: 'msg', text: `${this.name(j)} tient bon grâce à Ténacité !` }); }
      if ((id === 'false-swipe' || id === 'hold-back') && dmg >= foe.hp) dmg = foe.hp - 1;
      let sash = false;
      if (full && dmg >= foe.hp && foe.hp > 1 && this.item(j) === 'ceinture_force') { dmg = foe.hp - 1; sash = true; }
      dmg = Math.max(0, dmg);
      foe.hp = Math.max(0, foe.hp - dmg); total += dmg; n++;
      fv.hitThisTurn++; fv.dmgThisTurn += dmg; fv.lastHit = { from: i, amount: dmg, cat: M.cat }; foe._hits = (foe._hits || 0) + 1;
      if (fv.lock && fv.lock.kind === 'bide') fv.bideDmg = (fv.bideDmg || 0) + dmg;
      ev.push({ t: 'dmg', side: j, amount: dmg, hp: foe.hp, eff: fx !== undefined ? 1 : r.eff, crit: r.crit, text: r.crit ? 'Coup critique !' : '' });
      if (fx === undefined) this.procHit(i, j, M, r, ev);
      if (full && foe.hp === 1 && fa() === 'sturdy') this.talMsg(j, ev, ': il encaisse le coup !');
      if (sash) this.useItem(j, ev, `${this.name(j)} tient bon grâce à sa Ceinture Force !`);
      if (dmg > 0 && this.item(j) === 'ballon') this.useItem(j, ev, `Le Ballon de ${this.name(j)} éclate !`, 'lost');
      if (dmg > 0 && fx === undefined && r.eff > 1 && foe.hp > 0 && this.item(j) === 'vulne_assurance') { this.useItem(j, ev, `La Vulné-Assurance de ${this.name(j)} s'active !`); this.boost(j, 'atk', 2, ev, false); this.boost(j, 'spa', 2, ev, false); }
      if (r.crit && fa() === 'anger-point' && foe.hp > 0) { this.sides[j].vol.st.atk = 6; this.talMsg(j, ev, ': son Attaque est au maximum !'); }
      // Rancune / Lien du Destin
      if (foe.hp <= 0 && fv.destiny) { ev.push({ t: 'msg', text: `${this.name(j)} emporte ${this.name(i)} avec lui !` }); me.hp = 0; broke = true; }
    }
    if (fx === undefined && !subHit) { if (eff > 1) ev.push({ t: 'msg', text: "C'est super efficace !" }); else if (eff < 1) ev.push({ t: 'msg', text: "Ce n'est pas très efficace…" }); }
    if (hits > 1) ev.push({ t: 'msg', text: `Touché ${n} fois !` });
    if (foe.status === 'GEL' && type === 'Feu' && foe.hp > 0) { foe.status = null; ev.push({ t: 'status', side: j, status: null, text: `${this.name(j)} dégèle !` }); }
    // drain / contrecoup
    if (M.drain && total) {
      const d = Math.max(1, Math.floor(total * Math.abs(M.drain) / 100));
      if (M.drain > 0) { if (me.hp < maxHp(me)) { if (fa() === 'liquid-ooze') { me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `✦ Suintement : ${this.name(i)} aspire un liquide nocif !` }); } else { me.hp = Math.min(maxHp(me), me.hp + Math.floor(d * (this.item(i) === 'grosseracine' ? 1.3 : 1))); ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(j)} a perdu de l'énergie !` }); } } }
      else if (a !== 'rock-head' && a !== 'magic-guard') { me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} subit le contrecoup !` }); }
    }
    if (id === 'struggle') { const d = Math.max(1, Math.floor(maxHp(me) / 4)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} subit le contrecoup !` }); }
    if (['explosion', 'self-destruct', 'misty-explosion', 'final-gambit'].includes(id)) me.hp = 0;
    // attaque de zone (Duo) : Grelot Coque et Orbe Vie ne jouent qu'une fois, après toutes les cibles
    if (this.spreadAcc && total && fx === undefined) this.spreadAcc.total += total;
    if (!this.spreadAcc && total && fx === undefined && me.hp > 0 && me.hp < maxHp(me) && this.item(i) === 'grelot_coque') { me.hp = Math.min(maxHp(me), me.hp + Math.max(1, Math.floor(total / 8))); ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(i)} récupère des PV grâce au Grelot Coque !` }); this.reveal(i, ev); }
    if (!this.spreadAcc && total && fx === undefined && me.hp > 0 && this.item(i) === 'orbe_vie' && a !== 'magic-guard') { const d = Math.max(1, Math.floor(maxHp(me) / 10)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} perd des PV à cause de l'Orbe Vie !` }); }
    if (M.drain > 0 && total && fx === undefined && me.hp > 0 && this.item(i) === 'grosseracine') this.reveal(i, ev, true);
    if (id === 'wake-up-slap' && foe.status === 'SLP' && foe.hp > 0 && !subHit) { foe.status = null; ev.push({ t: 'status', side: j, status: null, text: `${this.name(j)} se réveille !` }); }
    if (id === 'smelling-salts' && foe.status === 'PAR' && foe.hp > 0 && !subHit) { foe.status = null; ev.push({ t: 'status', side: j, status: null, text: `${this.name(j)} n'est plus paralysé !` }); }
    if (id === 'spit-up') { for (const k of ['def', 'spd']) vol.st[k] = Math.max(-6, vol.st[k] - (vol.stock || 0)); vol.stock = 0; }
    if (id === 'echoed-voice') this.echo = { turn: this.turn, n: this.echo && this.echo.turn === this.turn - 1 ? Math.min(4, this.echo.n + 1) : 1 };
    if (M.flinch && first && !fv.moved && foe.hp > 0 && !sheer && !dust && !subHit && fa() !== 'inner-focus' && this.rand() * 100 < M.flinch * serene) fv.flinch = true;
    if (a === 'stench' && first && !fv.moved && foe.hp > 0 && !M.flinch && !subHit && this.rand() < 0.1) fv.flinch = true;
    // effets après les dégâts
    if (total && foe.hp > 0 && !subHit) {
      const f = fa();
      if (f === 'justified' && type === 'Ténèbres') { this.talMsg(j, ev); this.boost(j, 'atk', 1, ev, false); }
      if (f === 'stamina') { this.talMsg(j, ev); this.boost(j, 'def', 1, ev, false); }
      if (f === 'weak-armor' && M.cat === 'phy') { this.talMsg(j, ev); this.boost(j, 'def', -1, ev, false); this.boost(j, 'spe', 2, ev, false); }
      if (f === 'rattled' && ['Insecte', 'Spectre', 'Ténèbres'].includes(type)) { this.talMsg(j, ev); this.boost(j, 'spe', 1, ev, false); }
      if (id === 'rage' || fv.rage) { /* Frénésie : la cible s'énerve si elle l'utilise */ }
      if (fv.rage) { ev.push({ t: 'msg', text: `La Frénésie de ${this.name(j)} augmente !` }); this.boost(j, 'atk', 1, ev, false); }
    }
    if (total && isContact(M) && me.hp > 0 && !subHit) {
      const f = this.act(j).ability;   // marche même si le défenseur vient d'être mis K.O.
      const roll = this.rand();
      if (f === 'static' && roll < 0.3 && !me.status) { this.talMsg(j, ev); this.inflict(i, 'PAR', ev, false); }
      else if (f === 'flame-body' && roll < 0.3 && !me.status) { this.talMsg(j, ev); this.inflict(i, 'BRN', ev, false); }
      else if (f === 'poison-point' && roll < 0.3 && !me.status) { this.talMsg(j, ev); this.inflict(i, 'PSN', ev, false); }
      else if (f === 'effect-spore' && roll < 0.3 && !me.status && !this.types(i).includes('Plante')) { this.talMsg(j, ev); this.inflict(i, ['PSN', 'PAR', 'SLP'][Math.floor(this.rand() * 3)], ev, false); }
      else if (f === 'cute-charm' && roll < 0.3 && this.canAttract(i, j)) { this.talMsg(j, ev); vol.attract = true; ev.push({ t: 'msg', text: `${this.name(i)} tombe amoureux !` }); }
      if ((f === 'rough-skin' || f === 'iron-barbs') && a !== 'magic-guard') { const d = Math.max(1, Math.floor(maxHp(me) / 8)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `✦ ${talentName(f)} de ${this.name(j)} blesse ${this.name(i)} !` }); }
      if (this.item(j) === 'casque_brut' && me.hp > 0 && a !== 'magic-guard') { const d = Math.max(1, Math.floor(maxHp(me) / 6)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `Le Casque Brut de ${this.name(j)} blesse ${this.name(i)} !` }); this.reveal(j, ev); }
      if (a === 'poison-touch' && foe.hp > 0 && !foe.status && this.rand() < 0.3) { this.talMsg(i, ev); this.inflict(j, 'PSN', ev, false); }
    }
    // suite des attaques sur plusieurs tours
    if (vol.lock && vol.lock.kind === 'rampage') { if (--vol.lock.n <= 0) { vol.lock = null; if (me.hp > 0) { ev.push({ t: 'msg', text: `${this.name(i)} est épuisé…` }); this.inflict(i, 'CNF', ev, false); } } }
    if (vol.lock && vol.lock.kind === 'roll') { if (++vol.lock.k >= 5) vol.lock = null; }
    if (vol.lock && vol.lock.kind === 'uproar') { if (--vol.lock.n <= 0) { vol.lock = null; ev.push({ t: 'msg', text: `${this.name(i)} se calme.` }); } }
    if (RECHARGE.has(id) && me.hp > 0) vol.recharge = { idx };
    if (foe.hp <= 0) {
      if ((a === 'moxie' || a === 'chilling-neigh' || a === 'as-one-glastrier') && me.hp > 0) { this.talMsg(i, ev); this.boost(i, 'atk', 1, ev, false); }
      if (id === 'fell-stinger' && me.hp > 0) this.boost(i, 'atk', 3, ev, false);
      if (fv.grudge && idx >= 0 && this.movesOf(i)[idx]) { this.movesOf(i)[idx].pp = 0; ev.push({ t: 'msg', text: `La Rancune de ${this.name(j)} épuise les PP de ${M.name} !` }); }
      if (vol.lock && vol.lock.kind !== 'rampage') vol.lock = null;
      return true;
    }
    if (subHit) { this.afterHitSelf(i, M, ev); return true; }
    // pièges
    if (TRAPPING[id] && foe.hp > 0 && !fv.trap && !this.types(j).includes('Spectre')) { fv.trap = { n: 4 + Math.floor(this.rand() * 2), name: TRAPPING[id], from: i }; ev.push({ t: 'msg', text: `${this.name(j)} est pris dans ${TRAPPING[id]} !` }); }
    if (['anchor-shot', 'spirit-shackle', 'thousand-waves', 'jaw-lock'].includes(id) && foe.hp > 0) { fv.trapped = true; ev.push({ t: 'msg', text: `${this.name(j)} ne peut plus s'enfuir !` }); }
    if (id === 'smack-down' || id === 'thousand-arrows') { if (fv.semi === 'air') fv.semi = null; fv.magnetRise = 0; if (!this.grounded(j)) { fv.grounded = true; ev.push({ t: 'msg', text: `${this.name(j)} tombe au sol !` }); } else fv.grounded = true; }
    if (id === 'clear-smog' && foe.hp > 0) { for (const k in fv.st) fv.st[k] = 0; ev.push({ t: 'msg', text: `Les changements de stats de ${this.name(j)} sont annulés !` }); }
    if (id === 'knock-off' && foe.hp > 0) { const it = this.item(j); if (it) this.useItem(j, ev, `${this.name(i)} fait tomber l'objet ${HELD[it][0]} de ${this.name(j)} !`, 'lost'); }
    if (id === 'rapid-spin' || id === 'mortal-spin') { const c = s.cond; if (c.spikes || c.tspikes || c.rocks || c.web) ev.push({ t: 'msg', text: `${this.name(i)} se débarrasse des pièges !` }); c.spikes = c.tspikes = 0; c.rocks = c.web = false; vol.leech = false; vol.trap = null; }
    if (id === 'future-sight' || id === 'doom-desire') { /* traité dans statusMove */ }
    // altération d'état et stats
    const secOk = !sheer && !dust;
    if (this.item(j) === 'cape_furtive' && fa() !== 'shield-dust' && !sheer && foe.hp > 0 && !subHit && total && (M.ail || M.flinch || (M.stats && !M.self && !SELF_DROP.has(id)))) this.reveal(j, ev, true);
    if (M.ail && foe.hp > 0 && secOk && this.rand() * 100 < (M.ailP || 100) * serene) this.inflict(j, M.ail, ev, false, i, id === 'toxic' || id === 'poison-fang');
    if (M.stats && (this.rand() * 100 < (M.statP || 100) * serene)) {
      const self = M.self || SELF_DROP.has(id);
      if (self ? !(sheer && !SELF_DROP.has(id)) : secOk) { const tgt = self ? i : j; if (this.act(tgt).hp > 0) for (const [k, c] of M.stats) this.boost(tgt, k, c, ev, tgt !== i); }
    }
    this.afterHitSelf(i, M, ev);
    return true;
  }
  /** effets « après coup » pour le lanceur : Demi-Tour, Draco-Queue… */
  afterHitSelf(i, M, ev) {
    const id = M.id, j = this.foe(i);
    if (FORCE_OUT.has(id) && this.act(j).hp > 0) this.forceOut(i, j, ev);
    if (PIVOT.has(id) && this.act(i).hp > 0) this.pivot(i, ev, id === 'baton-pass');
  }
  /** Hurlement, Cyclone, Draco-Queue : renvoie la cible (combat sauvage : il se termine) */
  forceOut(i, j, ev) {
    const s = this.sides[j], o = this.sides[i];
    if (this.ab(j) === 'suction-cups' || s.vol.ingrain) { ev.push({ t: 'msg', text: `${this.name(j)} reste accroché !` }); return false; }
    if (s.wild || o.wild) { ev.push({ t: 'end', side: j, text: j === 1 ? `${this.name(j)} est renvoyé ! Le combat est terminé.` : `${this.name(j)} est chassé ! Le combat est terminé.` }); this.over = true; this.escaped = true; this.endSide = j; this.winner = null; return true; }
    const opts = s.mons.map((m, k) => k).filter(k => k !== s.active && s.mons[k].hp > 0);
    if (!opts.length) { if (FORCE_OUT.has('roar')) ev.push({ t: 'msg', text: 'Mais cela échoue !' }); return false; }
    this.switchIn(j, opts[Math.floor(this.rand() * opts.length)], ev); return true;
  }
  /** Demi-Tour, Change Éclair, Relais… : le lanceur retourne vers son dresseur */
  pivot(i, ev, keep) {
    const s = this.sides[i], al = this.duo ? this.sides[i ^ 2] : null;
    const opts = s.mons.map((m, k) => k).filter(k => k !== s.active && s.mons[k].hp > 0 && !(al && al.mons === s.mons && al.active === k));   // en Duo : jamais le Pokémon déjà sur le terrain à côté
    if (!opts.length || this.over) return false;
    if (this.duo && !(i & 1)) { (this.pendingSw || (this.pendingSw = [])).push({ side: i, keep: !!keep }); return true; }   // Duo : le joueur choisit le remplaçant de chacun de ses Pokémon
    if (i === 0) { this.pendingSwitch = { side: 0, keep: !!keep }; return true; }   // le joueur choisira son remplaçant
    if (s.wild) return false;
    this.switchIn(i, this.aiReplace ? this.aiReplace(i, opts) : opts[Math.floor(this.rand() * opts.length)], ev, keep); return true;
  }
  canAttract(i, j) { const a = this.act(i), b = this.act(j); return a.gender && b.gender && a.gender !== 'N' && b.gender !== 'N' && a.gender !== b.gender && this.ab(i) !== 'oblivious'; }
  /** capacités de statut qui visent l'adversaire */
  foeStatus(i, M, ev) {
    const s = this.sides[i], me = this.act(i), j = this.foe(i), foe = this.act(j), vol = s.vol, fv = this.sides[j].vol, id = M.id, fs = this.sides[j];
    const fail = (t) => { ev.push({ t: 'msg', text: t || 'Mais cela échoue !' }); return false; };
    if (fv.sub > 0 && !SUB_OK.has(id) && !SOUND.test(id) && this.ab(i) !== 'infiltrator') return fail();
    const blocked = () => fs.cond.safeguard && !['yawn'].includes(id);
    switch (id) {
      case 'leech-seed': if (fv.leech || this.types(j).includes('Plante')) return fail(fv.leech ? undefined : `Ça n'affecte pas ${this.name(j)}…`); fv.leech = true; ev.push({ t: 'msg', text: `${this.name(j)} est infecté par Vampigraine !` }); return true;
      case 'worry-seed': if (['truant', 'insomnia'].includes(this.ab(j))) return fail(); fv.ability = 'insomnia'; ev.push({ t: 'msg', text: `${this.name(j)} obtient le talent Insomnia !` }); if (foe.status === 'SLP') { foe.status = null; ev.push({ t: 'status', side: j, status: null, text: `${this.name(j)} se réveille !` }); } return true;
      case 'gastro-acid': fv.ability = null; ev.push({ t: 'msg', text: `Le talent de ${this.name(j)} est neutralisé !` }); return true;
      case 'simple-beam': fv.ability = 'simple'; ev.push({ t: 'msg', text: `${this.name(j)} obtient le talent Simple !` }); return true;
      case 'entrainment': fv.ability = this.ab(i); ev.push({ t: 'msg', text: `${this.name(j)} obtient le talent ${talentName(this.ab(i))} !` }); return true;
      case 'role-play': vol.ability = this.ab(j); ev.push({ t: 'msg', text: `${this.name(i)} copie le talent ${talentName(this.ab(j))} !` }); return true;
      case 'skill-swap': { const x = this.ab(i), y = this.ab(j); vol.ability = y; fv.ability = x; ev.push({ t: 'msg', text: `${this.name(i)} échange son talent avec ${this.name(j)} !` }); return true; }
      case 'encore': { if (!fv.lastId || fv.encore || fv.lastIdx == null || fv.lastIdx < 0 || CALLERS.has(fv.lastId) || fv.lastId === 'encore') return fail(); fv.encore = { idx: fv.lastIdx, n: 3 }; ev.push({ t: 'msg', text: `${this.name(j)} subit une Encore !` }); return true; }
      case 'disable': { if (!fv.lastId || fv.disable || fv.lastIdx == null || fv.lastIdx < 0) return fail(); fv.disable = { idx: fv.lastIdx, n: 4 }; ev.push({ t: 'msg', text: `${MOVES[fv.lastId]?.name || 'La capacité'} de ${this.name(j)} est bloquée !` }); return true; }
      case 'spite': { const m = fv.lastIdx >= 0 ? this.movesOf(j)[fv.lastIdx] : null; if (!m || m.pp <= 0) return fail(); const n = Math.min(4, m.pp); m.pp -= n; ev.push({ t: 'msg', text: `Les PP de ${MOVES[m.id]?.name} de ${this.name(j)} baissent de ${n} !` }); return true; }
      case 'mean-look': case 'block': if (fv.trapped) return fail(); fv.trapped = true; ev.push({ t: 'msg', text: `${this.name(j)} ne peut plus s'enfuir !` }); return true;
      case 'taunt': if (fv.taunt || this.ab(j) === 'oblivious') return fail(); fv.taunt = 3; ev.push({ t: 'msg', text: `${this.name(j)} se laisse provoquer !` }); return true;
      case 'torment': if (fv.torment) return fail(); fv.torment = true; ev.push({ t: 'msg', text: `${this.name(j)} est tourmenté !` }); return true;
      case 'switcheroo': case 'trick': {
        const x = this.item(i), y = this.item(j); if (!x && !y) return fail();
        if (this.ab(j) === 'sticky-hold') return fail(`${this.name(j)} garde son objet grâce à Glue !`);
        const iov = this.iov || (this.iov = new Map()), used = this.used || (this.used = new Map()), rv = this.revealed || (this.revealed = new Set());
        iov.set(me, y); iov.set(foe, x); used.delete(me); used.delete(foe); rv.delete(me); rv.delete(foe); vol.choice = null; fv.choice = null;
        ev.push({ t: 'msg', text: `${this.name(i)} échange son objet avec ${this.name(j)} !` });
        if (y) ev.push({ t: 'msg', text: `${this.name(i)} obtient : ${HELD[y][0]}.` });
        if (x) ev.push({ t: 'msg', text: `${this.name(j)} obtient : ${HELD[x][0]}.` });
        this.reveal(i, ev); this.reveal(j, ev); return true;
      }
      case 'soak': if (this.types(j).length === 1 && this.types(j)[0] === 'Eau') return fail(); fv.types = ['Eau']; ev.push({ t: 'msg', text: `${this.name(j)} devient de type Eau !` }); return true;
      case 'reflect-type': vol.types = this.types(j).slice(); ev.push({ t: 'msg', text: `${this.name(i)} prend le type de ${this.name(j)} !` }); return true;
      case 'conversion-2': { const lt = fv.lastId && MOVES[fv.lastId] ? MOVES[fv.lastId].type : null; if (!lt) return fail(); const res = Object.keys(TYPE_INFO).filter(t => typeEff(lt, [t]) < 1); const t = res[Math.floor(this.rand() * res.length)]; vol.types = [t]; ev.push({ t: 'msg', text: `${this.name(i)} devient de type ${t} !` }); return true; }
      case 'yawn': if (fv.yawn || foe.status || blocked() || (this.field.terrain === 'electric' && this.grounded(j)) || (this.field.terrain === 'misty' && this.grounded(j))) return fail(); fv.yawn = 2; ev.push({ t: 'msg', text: `${this.name(i)} fait bâiller ${this.name(j)} !` }); return true;
      case 'psycho-shift': if (!me.status || me.status === 'KO' || foe.status) return fail(); { const st = me.status; if (!this.inflict(j, st, ev, true, i, me.tox)) return false; me.status = null; me.tox = false; ev.push({ t: 'status', side: i, status: null, text: `${this.name(i)} est guéri !` }); } return true;
      case 'pain-split': { const avg = Math.floor((me.hp + foe.hp) / 2); me.hp = Math.min(maxHp(me), avg); foe.hp = Math.min(maxHp(foe), avg); ev.push({ t: 'heal', side: i, hp: me.hp, text: '' }); ev.push({ t: 'heal', side: j, hp: foe.hp, text: 'Les deux Pokémon partagent leurs PV !' }); return true; }
      case 'attract': if (fv.attract || !this.canAttract(j, i)) return fail(); fv.attract = true; ev.push({ t: 'msg', text: `${this.name(j)} tombe amoureux !` }); return true;
      case 'transform': {
        if (vol.tmoves) return fail();
        const f = calcStats(foe); vol.ov = { atk: f.atk, def: f.def, spa: f.spa, spd: f.spd, spe: f.spe }; vol.types = this.types(j).slice(); vol.st = { ...fv.st }; vol.ability = this.ab(j);
        vol.tmoves = this.movesOf(j).map(x => ({ id: x.id, pp: 5 }));
        ev.push({ t: 'msg', text: `${this.name(i)} se transforme en ${foe.name} !` }); return true;
      }
      case 'sketch': { const lid = fv.lastId; if (!lid || !MOVES[lid] || NO_CALL.has(lid) && lid !== 'protect' || me.moves.some(x => x.id === lid) || idxOf(me, 'sketch') < 0) return fail(); me.moves[idxOf(me, 'sketch')] = { id: lid, pp: MOVES[lid].pp }; ev.push({ t: 'msg', text: `${this.name(i)} copie ${MOVES[lid].name} !` }); return true; }
      case 'mimic': { const lid = fv.lastId; if (!lid || !MOVES[lid] || NO_CALL.has(lid) || lid === 'mimic') return fail(); vol.mimic = lid; ev.push({ t: 'msg', text: `${this.name(i)} apprend ${MOVES[lid].name} pour le combat !` }); return true; }
      case 'heart-swap': { const t = vol.st; vol.st = fv.st; fv.st = t; ev.push({ t: 'msg', text: `${this.name(i)} échange ses changements de stats avec ${this.name(j)} !` }); return true; }
      case 'power-swap': case 'guard-swap': { for (const k of id === 'power-swap' ? ['atk', 'spa'] : ['def', 'spd']) { const t = vol.st[k]; vol.st[k] = fv.st[k]; fv.st[k] = t; } ev.push({ t: 'msg', text: `${this.name(i)} échange des stats avec ${this.name(j)} !` }); return true; }
      case 'power-split': case 'guard-split': { const a1 = calcStats(me), b1 = calcStats(foe); vol.ov = vol.ov || {}; fv.ov = fv.ov || {}; for (const k of id === 'power-split' ? ['atk', 'spa'] : ['def', 'spd']) { const av = Math.floor(((vol.ov[k] ?? a1[k]) + (fv.ov[k] ?? b1[k])) / 2); vol.ov[k] = av; fv.ov[k] = av; } ev.push({ t: 'msg', text: `${this.name(i)} partage sa puissance avec ${this.name(j)} !` }); return true; }
      case 'psych-up': vol.st = { ...fv.st }; ev.push({ t: 'msg', text: `${this.name(i)} copie les changements de stats de ${this.name(j)} !` }); return true;
      case 'foresight': case 'odor-sleuth': case 'miracle-eye': fv.foresight = true; fv.st.eva = Math.min(0, fv.st.eva); ev.push({ t: 'msg', text: `${this.name(i)} identifie ${this.name(j)} !` }); return true;
      case 'lock-on': case 'mind-reader': vol.lockOn = 2; ev.push({ t: 'msg', text: `${this.name(i)} vise ${this.name(j)} !` }); return true;
      case 'roar': case 'whirlwind': return this.forceOut(i, j, ev);
      case 'memento': { let did = false; for (const [k, c] of M.stats || []) did = this.boost(j, k, c, ev, true) || did; me.hp = 0; return true; }
    }
    // capacités génériques : altération et/ou baisse de stats de la cible
    let did = false;
    if (M.ail) {
      if (blocked() && M.ail !== 'CNF') return fail(`${this.name(j)} est protégé par Rune Protect !`);
      if (this.field.terrain === 'misty' && this.grounded(j)) return fail(`${this.name(j)} est protégé par le Champ Brumeux !`);
      if (M.ail === 'SLP' && ((this.field.terrain === 'electric' && this.grounded(j)) || this.uproar())) return fail();
      did = this.inflict(j, M.ail, ev, true, i, id === 'toxic') || did;
    }
    if (M.stats && this.act(j).hp > 0) for (const [k, c] of M.stats) if (this.boost(j, k, c, ev, true)) did = true;
    if (!did && !M.ail) ev.push({ t: 'msg', text: 'Mais rien ne se passe !' });
    if (id === 'parting-shot' || PIVOT.has(id)) this.afterHitSelf(i, M, ev);
    return did;
  }
  uproar() { return this.all().some(i => { const l = this.sides[i].vol.lock; return l && l.kind === 'uproar'; }); }
  /** capacités de statut sur soi-même ou sur le terrain */
  statusMove(i, M, ev, first) {
    const s = this.sides[i], me = this.act(i), j = this.foe(i), vol = s.vol, id = M.id, c = s.cond, oc = this.sides[j].cond, f = this.field, mh = maxHp(me);
    const fail = (t) => { ev.push({ t: 'msg', text: t || 'Mais cela échoue !' }); return false; };
    const heal = (amt, text) => { if (me.hp >= mh) return fail(`Les PV de ${this.name(i)} sont au max !`); me.hp = Math.min(mh, me.hp + Math.max(1, Math.floor(amt))); ev.push({ t: 'heal', side: i, hp: me.hp, text: text || `${this.name(i)} récupère des PV !` }); return true; };
    // protections (chances divisées par 3 à chaque utilisation d'affilée)
    if (PROTECTS[id] || id === 'endure' || id === 'quick-guard') {
      const chain = vol.protN || 0;
      const later = this.duo ? this.all().some(k => k !== i && !this.sides[k].vol.moved && this.act(k).hp > 0 && this.actions && this.actions[k] && this.actions[k].type === 'move') : first;
      if (!later && id !== 'quick-guard') { vol.protN = 0; return fail(); }
      if (chain && this.rand() >= 1 / 3 ** chain) { vol.protN = 0; return fail(); }
      vol.protN = chain + 1;
      if (id === 'endure') { vol.endure = true; ev.push({ t: 'msg', text: `${this.name(i)} se prépare à encaisser !` }); }
      else { vol.protect = id === 'quick-guard' ? 'quick' : id; ev.push({ t: 'msg', text: `${this.name(i)} se protège !` }); }
      return true;
    }
    vol.protN = 0;
    if (WEATHER[id]) { if (!this.setWeather(WEATHER[id][0], ev, i)) return fail(); return true; }
    if (TERRAIN[id]) { if (!this.setTerrain(TERRAIN[id][0], ev)) return fail(); return true; }
    switch (id) {
      case 'reflect': if (c.reflect) return fail(); c.reflect = this.item(i) === 'lumargile' ? (this.reveal(i, ev, true), 8) : 5; ev.push({ t: 'msg', text: 'Protection augmente la résistance aux attaques physiques !' }); return true;
      case 'light-screen': if (c.lightScreen) return fail(); c.lightScreen = this.item(i) === 'lumargile' ? (this.reveal(i, ev, true), 8) : 5; ev.push({ t: 'msg', text: 'Mur Lumière augmente la résistance aux attaques spéciales !' }); return true;
      case 'aurora-veil': if (c.veil || !['hail', 'snow'].includes(this.weather())) return fail(); c.veil = this.item(i) === 'lumargile' ? (this.reveal(i, ev, true), 8) : 5; ev.push({ t: 'msg', text: 'Voile Aurore protège l’équipe !' }); return true;
      case 'safeguard': if (c.safeguard) return fail(); c.safeguard = 5; ev.push({ t: 'msg', text: "Rune Protect protège l'équipe des altérations d'état !" }); return true;
      case 'mist': if (c.mist) return fail(); c.mist = 5; ev.push({ t: 'msg', text: "La Brume protège l'équipe des baisses de stats !" }); return true;
      case 'tailwind': if (c.tailwind) return fail(); c.tailwind = 4; ev.push({ t: 'msg', text: 'Un Vent Arrière souffle derrière ton équipe !'.replace('ton équipe', (i & 1) === 0 ? 'ton équipe' : "l'équipe adverse") }); return true;
      case 'spikes': if ((oc.spikes || 0) >= 3) return fail(); oc.spikes = (oc.spikes || 0) + 1; ev.push({ t: 'msg', text: 'Des Picots sont éparpillés autour de l’adversaire !' }); return true;
      case 'toxic-spikes': if ((oc.tspikes || 0) >= 2) return fail(); oc.tspikes = (oc.tspikes || 0) + 1; ev.push({ t: 'msg', text: 'Des Pics Toxik sont éparpillés autour de l’adversaire !' }); return true;
      case 'stealth-rock': if (oc.rocks) return fail(); oc.rocks = true; ev.push({ t: 'msg', text: 'Des pierres pointues flottent autour de l’adversaire !' }); return true;
      case 'sticky-web': if (oc.web) return fail(); oc.web = true; ev.push({ t: 'msg', text: 'Une Toile Gluante s’étend sous l’adversaire !' }); return true;
      case 'haze': for (const x of this.all()) for (const k in this.sides[x].vol.st) this.sides[x].vol.st[k] = 0; ev.push({ t: 'msg', text: 'Les changements de stats sont annulés !' }); return true;
      case 'focus-energy': if (vol.focus) return fail(); vol.focus = true; ev.push({ t: 'msg', text: `${this.name(i)} se concentre à fond !` }); return true;
      case 'rest': if (me.status === 'SLP' || me.hp >= mh || this.ab(i) === 'insomnia' || this.ab(i) === 'vital-spirit' || this.uproar()) return fail(); me.hp = mh; me.status = 'SLP'; me.tox = false; vol.sleep = 3; ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(i)} s'endort et récupère des PV !` }); ev.push({ t: 'status', side: i, status: 'SLP', text: '' }); return true;
      case 'substitute': { const cost = Math.floor(mh / 4); if (vol.sub || me.hp <= cost) return fail(vol.sub ? `${this.name(i)} a déjà un clone !` : "Trop faible pour créer un clone !"); me.hp -= cost; vol.sub = cost; ev.push({ t: 'dmg', side: i, amount: cost, hp: me.hp, text: `${this.name(i)} crée un clone !` }); return true; }
      case 'belly-drum': if (me.hp <= mh / 2 || vol.st.atk >= 6) return fail(); me.hp -= Math.floor(mh / 2); ev.push({ t: 'dmg', side: i, amount: Math.floor(mh / 2), hp: me.hp, text: `${this.name(i)} sacrifie des PV et maximise son Attaque !` }); vol.st.atk = 6; return true;
      case 'curse':
        if (this.types(i).includes('Spectre')) { const fv = this.sides[j].vol; if (fv.curse) return fail(); const d = Math.floor(mh / 2); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} sacrifie des PV et maudit ${this.name(j)} !` }); fv.curse = true; return true; }
        this.boost(i, 'spe', -1, ev, false); this.boost(i, 'atk', 1, ev, false); this.boost(i, 'def', 1, ev, false); return true;
      case 'acupressure': { const ks = Object.keys(vol.st).filter(k => vol.st[k] < 6); if (!ks.length) return fail(); return this.boost(i, ks[Math.floor(this.rand() * ks.length)], 2, ev, false); }
      case 'aqua-ring': if (vol.aquaRing) return fail(); vol.aquaRing = true; ev.push({ t: 'msg', text: `${this.name(i)} s'entoure d'un voile d'eau !` }); return true;
      case 'ingrain': if (vol.ingrain) return fail(); vol.ingrain = true; ev.push({ t: 'msg', text: `${this.name(i)} plante ses racines !` }); return true;
      case 'magnet-rise': if (vol.magnetRise || vol.ingrain) return fail(); vol.magnetRise = 5; ev.push({ t: 'msg', text: `${this.name(i)} lévite grâce à l'électromagnétisme !` }); return true;
      case 'wish': if (c.wish) return fail(); c.wish = { turn: this.turn + 1, hp: mh / 2, from: me.name }; ev.push({ t: 'msg', text: `${this.name(i)} fait un vœu !` }); return true;
      case 'destiny-bond': vol.destiny = true; ev.push({ t: 'msg', text: `${this.name(i)} veut entraîner l'adversaire avec lui !` }); return true;
      case 'perish-song': { let any = false; for (const x of this.all()) if (!this.sides[x].vol.perish && this.ab(x) !== 'soundproof') { this.sides[x].vol.perish = 4; any = true; } if (!any) return fail(); ev.push({ t: 'msg', text: 'Les Pokémon qui entendent le Requiem seront K.O. dans trois tours !' }); return true; }
      case 'baton-pass': if (!this.pivot(i, ev, true)) return fail(); return true;
      case 'teleport': {
        if (s.wild || this.sides[j].wild) { ev.push({ t: 'end', side: i, text: i === 1 ? `${this.name(i)} se téléporte et s'enfuit !` : `${this.name(i)} se téléporte : vous quittez le combat !` }); this.over = true; this.escaped = true; this.endSide = i; this.winner = null; return true; }
        if (!this.pivot(i, ev)) return fail(); return true;
      }
      case 'helping-hand': { const al = i ^ 2; if (!this.duo || !this.sides[al] || this.act(al).hp <= 0 || this.sides[al].vol.moved) return fail(); this.sides[al].vol.helped = true; ev.push({ t: 'msg', text: `${this.name(i)} est prêt à aider ${this.name(al)} !` }); return true; }
      case 'follow-me': case 'rage-powder': if (!this.duo) return fail(); vol.center = id; ev.push({ t: 'msg', text: `${this.name(i)} devient le centre de l'attention !` }); return true;
      case 'wide-guard': if (!this.duo) return fail(); c.wideGuard = this.turn; ev.push({ t: 'msg', text: `Garde Large protège ${(i & 1) === 0 ? 'ton équipe' : "l'équipe adverse"} !` }); return true;
      case 'spotlight': case 'crafty-shield': return fail();
      case 'recycle': { if (!this.used || this.used.get(me) !== 'consumed') return fail(); this.used.delete(me); const it = this.held(me); ev.push({ t: 'msg', text: `${this.name(i)} recycle : ${HELD[it] ? HELD[it][0] : 'son objet'} !` }); return true; }
      case 'imprison': if (vol.imprison) return fail(); vol.imprison = true; ev.push({ t: 'msg', text: `${this.name(i)} scelle les capacités qu'il connaît : l'adversaire ne peut plus les utiliser !` }); return true;
      case 'magic-room': f.magic = f.magic ? 0 : 5; ev.push({ t: 'msg', text: f.magic ? "Une Zone Magique apparaît : les objets tenus n'ont plus d'effet !" : 'La Zone Magique se dissipe.' }); return true;
      case 'grudge': vol.grudge = true; ev.push({ t: 'msg', text: `${this.name(i)} veut que l'adversaire lui garde rancune…` }); return true;
      case 'after-you': case 'quash': {
        const t = id === 'after-you' ? i ^ 2 : j, ms = this.movers;
        if (!this.duo || !ms || this.act(t).hp <= 0) return fail();
        const p = ms.indexOf(t, this.mvPos + 1); if (p < 0) return fail();
        ms.splice(p, 1); if (id === 'after-you') ms.splice(this.mvPos + 1, 0, t); else ms.push(t);
        ev.push({ t: 'msg', text: id === 'after-you' ? `${this.name(t)} accepte l'offre et agit tout de suite !` : `${this.name(t)} est forcé d'agir en dernier !` }); return true;
      }
      case 'ally-switch': {
        const al = i ^ 2; if (!this.duo || !this.sides[al] || this.act(al).hp <= 0) return fail();
        const A = this.sides[i], Z = this.sides[al], n1 = this.name(i), n2 = this.name(al);
        [A.active, Z.active] = [Z.active, A.active]; [A.vol, Z.vol] = [Z.vol, A.vol]; A.participants.add(A.active); Z.participants.add(Z.active);
        // l'action de chacun suit le Pokémon, pas la place
        if (this.actions) [this.actions[i], this.actions[al]] = [this.actions[al], this.actions[i]];
        [this.tgt[i], this.tgt[al]] = [this.tgt[al], this.tgt[i]];
        const ms = this.movers; if (ms) for (let q = this.mvPos + 1; q < ms.length; q++) if (ms[q] === al) ms[q] = i;
        ev.push({ t: 'recall', side: i, text: `${n1} et ${n2} échangent leurs places !` }); ev.push({ t: 'recall', side: al, text: '' });
        ev.push({ t: 'send', side: i, idx: A.active, text: '' }); ev.push({ t: 'send', side: al, idx: Z.active, text: '' });
        return true;
      }
      case 'splash': ev.push({ t: 'msg', text: 'Mais rien ne se passe !' }); return true;
      case 'trick-room': f.room = f.room ? 0 : 5; ev.push({ t: 'msg', text: f.room ? `${this.name(i)} tord les dimensions ! Les plus lents attaquent en premier !` : "L'espace redevient normal." }); return true;
      case 'gravity': if (f.gravity) return fail(); f.gravity = 5; vol.magnetRise = 0; this.sides[j].vol.magnetRise = 0; ev.push({ t: 'msg', text: 'La gravité s’intensifie !' }); return true;
      case 'wonder-room': f.wonder = f.wonder ? 0 : 5; ev.push({ t: 'msg', text: 'Une Zone Étrange échange la Défense et la Défense Spéciale !' }); return true;
      case 'water-sport': case 'mud-sport': f.sport[id] = 5; ev.push({ t: 'msg', text: id === 'water-sport' ? 'Les attaques Feu sont affaiblies !' : 'Les attaques Électrik sont affaiblies !' }); return true;
      case 'conversion': { const t = MOVES[me.moves[0]?.id]?.type; if (!t || this.types(i).includes(t)) return fail(); vol.types = [t]; ev.push({ t: 'msg', text: `${this.name(i)} devient de type ${t} !` }); return true; }
      case 'camouflage': { const t = { electric: 'Électrik', grassy: 'Plante', misty: 'Fée', psychic: 'Psy' }[f.terrain] || 'Normal'; vol.types = [t]; ev.push({ t: 'msg', text: `${this.name(i)} devient de type ${t} !` }); return true; }
      case 'power-trick': { const st = calcStats(me); vol.ov = vol.ov || {}; const A = vol.ov.atk ?? st.atk, D = vol.ov.def ?? st.def; vol.ov.atk = D; vol.ov.def = A; ev.push({ t: 'msg', text: `${this.name(i)} échange son Attaque et sa Défense !` }); return true; }
      case 'heal-bell': case 'aromatherapy': { for (const m of s.mons) if (m.status && m.status !== 'KO') { m.status = null; m.tox = false; } ev.push({ t: 'status', side: i, status: null, text: "Toute l'équipe est soignée de ses altérations !" }); return true; }
      case 'healing-wish': case 'lunar-dance': if (!s.mons.some(m => m !== me && m.hp > 0)) return fail(); c.healWish = true; me.hp = 0; ev.push({ t: 'msg', text: `${this.name(i)} fait un vœu pour son remplaçant…` }); return true;
      case 'lunar-blessing': { const ok = me.hp < mh || (me.status && me.status !== 'KO'); if (!ok) return fail(); if (me.status) { me.status = null; me.tox = false; ev.push({ t: 'status', side: i, status: null, text: `${this.name(i)} est guéri !` }); } if (me.hp < mh) heal(mh / 4); return true; }
      case 'take-heart': if (me.status && me.status !== 'KO') { me.status = null; me.tox = false; ev.push({ t: 'status', side: i, status: null, text: `${this.name(i)} est guéri !` }); } this.boost(i, 'spa', 1, ev, false); this.boost(i, 'spd', 1, ev, false); return true;
      case 'magic-coat': vol.magicCoat = true; ev.push({ t: 'msg', text: `${this.name(i)} s'entoure d'un voile magique !` }); return true;
      case 'stockpile': if ((vol.stock || 0) >= 3) return fail(`${this.name(i)} ne peut plus stocker !`); vol.stock = (vol.stock || 0) + 1; ev.push({ t: 'msg', text: `${this.name(i)} stocke ${vol.stock} !` }); this.boost(i, 'def', 1, ev, false); this.boost(i, 'spd', 1, ev, false); return true;
      case 'swallow': { if (!vol.stock) return fail(); const r = [0, 0.25, 0.5, 1][vol.stock]; for (const k of ['def', 'spd']) vol.st[k] = Math.max(-6, vol.st[k] - vol.stock); vol.stock = 0; return heal(mh * r); }
      case 'defense-curl': vol.curl = true; break;
      case 'charge': vol.charged = 2; ev.push({ t: 'msg', text: `${this.name(i)} se charge d'électricité !` }); break;
      case 'minimize': vol.minimized = true; break;
      case 'future-sight': case 'doom-desire': break;
      case 'moonlight': case 'synthesis': case 'morning-sun': { const w = this.weather(); return heal(mh * (w === 'sun' ? 2 / 3 : w ? 1 / 4 : 1 / 2)); }
      case 'shore-up': return heal(mh * (this.weather() === 'sand' ? 2 / 3 : 1 / 2));
      case 'rage': break;
    }
    // génériques : soin et/ou stats sur soi
    let did = false;
    if (M.heal > 0) did = heal(mh * M.heal / 100) || did;
    if (M.stats) for (const [k, cc] of M.stats) if (this.boost(i, k, cc, ev, false)) did = true;
    if (M.ail && M.self) did = this.inflict(i, M.ail, ev, true) || did;
    if (['defense-curl', 'charge', 'minimize'].includes(id)) did = true;
    if (!did && !M.heal && !M.stats) { ev.push({ t: 'msg', text: 'Mais rien ne se passe !' }); return false; }
    return did;
  }
  /** src : camp qui a causé l'altération (pour Synchro) ; bad : poison grave (Toxik) */
  inflict(j, ail, ev, verbose, src, bad) {
    const m = this.act(j), nm = this.name(j), a = this.ab(j), v = this.sides[j].vol;
    if (STATUS_IMMUNE[ail] && STATUS_IMMUNE[ail].includes(a)) { if (verbose || ail !== 'CNF') ev.push({ t: 'msg', text: `✦ ${talentName(a)} : ${nm} est protégé !` }); return false; }
    if (src != null && src !== j && this.sides[j].cond.safeguard) { if (verbose) ev.push({ t: 'msg', text: `${nm} est protégé par Rune Protect !` }); return false; }
    if (v.sub > 0 && src != null && src !== j) { if (verbose) ev.push({ t: 'msg', text: 'Mais cela échoue !' }); return false; }
    if (ail === 'CNF') { if (v.cnf > 0) { if (verbose) ev.push({ t: 'msg', text: `${nm} est déjà confus !` }); return false; } v.cnf = 2 + Math.floor(this.rand() * 4); ev.push({ t: 'msg', text: `${nm} devient confus !` }); return true; }
    if (m.status) { if (verbose) ev.push({ t: 'msg', text: m.status === ail ? `${nm} est déjà ${{ BRN: 'brûlé', PSN: 'empoisonné', PAR: 'paralysé', SLP: 'endormi', GEL: 'gelé' }[ail]} !` : `Mais cela échoue !` }); return false; }
    if (this.grounded(j) && this.field.terrain === 'misty' && src != null && src !== j) { if (verbose) ev.push({ t: 'msg', text: `${nm} est protégé par le Champ Brumeux !` }); return false; }
    if (ail === 'SLP' && ((this.grounded(j) && this.field.terrain === 'electric') || this.uproar())) { if (verbose) ev.push({ t: 'msg', text: 'Mais cela échoue !' }); return false; }
    const corrosion = src != null && this.ab(src) === 'corrosion';
    const immune = (ail === 'BRN' && this.types(j).includes('Feu')) || (ail === 'PSN' && !corrosion && (this.types(j).includes('Poison') || this.types(j).includes('Acier'))) || (ail === 'PAR' && this.types(j).includes('Électrik')) || (ail === 'GEL' && (this.types(j).includes('Glace') || this.weather() === 'sun'));
    if (immune) { if (verbose) ev.push({ t: 'msg', text: `Ça n'affecte pas ${nm}…` }); return false; }
    m.status = ail; m.tox = ail === 'PSN' && !!bad; if (m.tox) v.toxN = 0;
    if (ail === 'SLP') v.sleep = 2 + Math.floor(this.rand() * 3);
    const TXT = { BRN: 'est brûlé', PSN: m.tox ? 'est gravement empoisonné' : 'est empoisonné', PAR: 'est paralysé ! Il aura du mal à attaquer', SLP: "s'endort", GEL: 'est gelé' };
    ev.push({ t: 'status', side: j, status: ail, text: `${nm} ${TXT[ail]} !` });
    if (a === 'synchronize' && src != null && src !== j && ['BRN', 'PSN', 'PAR'].includes(ail) && this.act(src).hp > 0 && !this.act(src).status) { this.talMsg(j, ev); this.inflict(src, ail, ev, false); }
    return true;
  }
  damage(i, j, M, type = M.type) {
    const me = this.act(i), foe = this.act(j), a = i === j ? null : this.ab(i), fa = i === j ? null : this.ab(j), v = this.sides[i].vol, w = this.weather(), id = M.id;
    if (M.fixed) { const d = M.fixed === 'lvl' ? me.level : M.fixed === 'half' ? Math.max(1, Math.floor(foe.hp / 2)) : M.fixed; return { dmg: d, eff: 1, crit: false }; }
    const phys = M.cat === 'phy', ak = phys ? 'atk' : 'spa';
    let dk = phys || id === 'psyshock' || id === 'psystrike' || id === 'secret-sword' ? 'def' : 'spd';
    if (this.field.wonder) dk = dk === 'def' ? 'spd' : 'def';
    const atkSide = id === 'foul-play' ? j : i, atkKey = id === 'body-press' ? 'def' : ak;
    // Inconscient : on ignore les niveaux de stats de l'autre
    const raw = (x, k) => { const vv = this.sides[x].vol; return (vv.ov && vv.ov[k] != null) ? vv.ov[k] : calcStats(this.act(x))[k]; };
    let A = fa === 'unaware' ? raw(atkSide, atkKey) : this.stat(atkSide, atkKey), D = a === 'unaware' || ['sacred-sword', 'darkest-lariat', 'chip-away'].includes(id) ? raw(j, dk) : this.stat(j, dk);
    const noCrit = fa === 'battle-armor' || fa === 'shell-armor';
    const stage = (M.crit || 0) + (a === 'super-luck' ? 1 : 0) + (v.focus ? 2 : 0) + (this.item(i) === 'lentilscope' ? 1 : 0) + (['storm-throw', 'frost-breath', 'wicked-blow', 'surging-strikes', 'flower-trick'].includes(id) ? 3 : 0);
    const critP = [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, stage)], crit = i !== j && !noCrit && this.rand() < critP;
    if (crit) { A = Math.max(A, raw(atkSide, atkKey)); D = Math.min(D, raw(j, dk)); }
    if (phys) {
      if (a === 'huge-power' || a === 'pure-power') A *= 2;
      if (a === 'guts' && me.status && me.status !== 'KO') A *= 1.5;
      if (a === 'hustle') A *= 1.5;
      if (fa === 'marvel-scale' && foe.status && foe.status !== 'KO') D *= 1.5;
      if (fa === 'fur-coat') D *= 2;
    } else if (a === 'solar-power' && w === 'sun') A *= 1.5;
    let pow = M.pow;
    if (a === 'technician' && pow <= 60) pow *= 1.5;
    if (PINCH[a] === type && me.hp <= maxHp(me) / 3) pow *= 1.5;
    if (a === 'flash-fire' && type === 'Feu' && this.sides[i].vol.flash) pow *= 1.5;
    if (SKIN[a] && M.type === 'Normal') pow *= 1.2;
    if (a === 'tough-claws' && isContact(M)) pow *= 1.3;
    if (a === 'sheer-force' && ((M.ail && M.pow) || M.flinch || (M.stats && !M.self && !SELF_DROP.has(id)))) pow *= 1.3;
    if (a === 'reckless' && (M.drain < 0 || CRASH.has(id))) pow *= 1.2;
    if (a === 'sand-force' && w === 'sand' && ['Roche', 'Sol', 'Acier'].includes(type)) pow *= 1.3;
    if (v.charged && type === 'Électrik') pow *= 2;
    if (this.field.sport['water-sport'] && type === 'Feu') pow /= 3;
    if (this.field.sport['mud-sport'] && type === 'Électrik') pow /= 3;
    // terrains
    const T = this.field.terrain;
    if (T && this.grounded(i)) { if ((T === 'electric' && type === 'Électrik') || (T === 'grassy' && type === 'Plante') || (T === 'psychic' && type === 'Psy')) pow *= 1.3; }
    if (T === 'misty' && type === 'Dragon' && this.grounded(j)) pow *= 0.5;
    if (T === 'grassy' && ['earthquake', 'bulldoze', 'magnitude'].includes(id)) pow *= 0.5;
    // ennemis semi-invulnérables touchés quand même : dégâts doublés
    const fv = this.sides[j].vol;
    if ((fv.semi === 'ground' && HIT_GROUND.has(id)) || (fv.semi === 'water' && HIT_WATER.has(id)) || (fv.semi === 'air' && ['gust', 'twister'].includes(id))) pow *= 2;
    if (fv.minimized && ['stomp', 'body-slam', 'dragon-rush', 'heat-crash', 'heavy-slam', 'flying-press', 'steamroller'].includes(id)) pow *= 2;
    if (id) {
      if (a === 'iron-fist' && /punch/.test(id)) pow *= 1.2;
      if (a === 'strong-jaw' && /fang|bite|crunch|jaw/.test(id)) pow *= 1.5;
      if (a === 'mega-launcher' && /pulse|aura-sphere/.test(id)) pow *= 1.5;
      if (a === 'sharpness' && /slash|cut|blade|cutter|razor|sword|ceaseless/.test(id)) pow *= 1.5;
    }
    let d = Math.floor(Math.floor(Math.floor(2 * me.level / 5 + 2) * pow * A / Math.max(1, D)) / 50) + 2;
    const eff = type === '???' ? 1 : this.eff(i, j, type);
    const stab = this.types(i).includes(type) ? (a === 'adaptability' ? 2 : 1.5) : 1;
    const burn = phys && me.status === 'BRN' && a !== 'guts' && id !== 'facade' ? 0.5 : 1;
    let mod = 1;
    // météo
    if (w === 'rain') { if (type === 'Eau') mod *= 1.5; else if (type === 'Feu') mod *= 0.5; }
    if (w === 'sun') { if (type === 'Feu') mod *= 1.5; else if (type === 'Eau') mod *= 0.5; }
    // protections (ignorées par les coups critiques)
    const oc = this.sides[j].cond;
    if (!crit && i !== j && a !== 'infiltrator' && (oc.veil || (phys && oc.reflect) || (!phys && oc.lightScreen))) mod *= this.duo ? 2732 / 4096 : 0.5;
    if ((fa === 'thick-fat' && (type === 'Feu' || type === 'Glace')) || (fa === 'heatproof' && type === 'Feu')) mod *= 0.5;
    if (fa === 'dry-skin' && type === 'Feu') mod *= 1.25;
    if (fa === 'fluffy') mod *= isContact(M) ? 0.5 : type === 'Feu' ? 2 : 1;
    if (fa === 'ice-scales' && !phys) mod *= 0.5;
    if ((fa === 'filter' || fa === 'solid-rock' || fa === 'prism-armor') && eff > 1) mod *= 0.75;
    if ((fa === 'multiscale' || fa === 'shadow-shield') && foe.hp >= maxHp(foe)) mod *= 0.5;
    if (a === 'tinted-lens' && eff < 1) mod *= 2;
    if (i !== j && this.item(i) === 'orbe_vie') mod *= 1.3;
    if (i !== j) { const hi = this.item(i); if (hi === 'ceinture_pro' && eff > 1) mod *= 1.2; else if (hi === 'bandeau_muscle' && phys) mod *= 1.1; else if (hi === 'lunettes_sages' && !phys) mod *= 1.1; }
    if (id === 'knock-off' && i !== j && this.item(j)) mod *= 1.5;
    d *= stab * eff * (crit ? (a === 'sniper' ? 2.25 : 1.5) : 1) * (0.85 + this.rand() * 0.15) * burn * mod;
    if (this.spreadN > 1) d *= 0.75;   // attaque de zone en Duo
    if (v.helped && i !== j) d *= 1.5;   // Coup d'Main
    return { dmg: Math.max(1, Math.floor(d)), eff, crit };
  }
}
const idxOf = (m, id) => m.moves.findIndex(x => x.id === id);

/** Taille d'affichage d'un Pokémon d'après sa vraie taille (un dresseur ≈ 1,6 m ≈ 2,9 unités) */
/** hauteur visible d'un Pokémon, en unités du monde, d'après sa VRAIE taille du Pokédex (le dresseur mesure 1,60 m = 2,9 unités).
 *  Pikachu 0,4 m, Dracaufeu 1,7 m, Onix 8,8 m… Seuls les géants extrêmes (Wailord 14,5 m) sont un peu réduits pour tenir à l'écran. */
export const UNIT_PER_M = 2.9 / 1.6;
/** hauteur affichée (unités du jeu). Échelle « homogène » : les écarts de taille réels sont fortement
 *  resserrés (puissance 0,4) pour que les petits Pokémon (Rattata, Pikachu…) restent bien visibles
 *  et que les géants (Onix, Wailord…) ne deviennent pas démesurés. 1 m ≈ 2,6 unités ; le dresseur ≈ 2,9. */
export function monHeight(dex) {
  const sp = DEX[dex], m = Math.max(0.1, sp && sp.h ? sp.h : 0.8);
  return Math.max(1.35, Math.min(8, 2.6 * Math.pow(m, 0.4)));
}
export function monSize(dex) {
  const sp = DEX[dex]; if (!sp || !sp.h) return 2.2;
  return Math.max(0.95, Math.min(16, monHeight(dex) / 1.1));
}
