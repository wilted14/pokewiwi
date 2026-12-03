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
export { DEX, MOVES, TALENTS };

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
export function calcStats(m) {
  const sp = species(m.dex); const b = sp ? sp.stats : { pv: 50, atk: 50, def: 50, spa: 50, spd: 50, spe: 50 };
  const iv = m.ivs || {}, L = m.level, boost = (m.alpha ? 1.15 : 1) * (m.ace ? 1.25 : 1), s = {};
  s.pv = Math.floor((Math.floor((2 * b.pv + (iv.pv || 0)) * L / 100) + L + 10) * boost);
  for (const k of ['atk', 'def', 'spa', 'spd', 'spe']) s[k] = Math.floor((Math.floor((2 * b[k] + (iv[k] || 0)) * L / 100) + 5) * boost);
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
  if (sp) { m.name = m.nick || sp.name; m.types = sp.types; }
  if (!m.ivs) { m.ivs = {}; for (const k of ['pv', 'atk', 'def', 'spa', 'spd', 'spe']) m.ivs[k] = Math.floor(rand() * 32); }
  if (!m.moves || !m.moves.length) m.moves = movesAtLevel(m.dex, m.level);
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
export function addExp(m, amount) {
  const sp = species(m.dex), g = sp ? sp.growth : 'moyen', ups = [];
  m.exp += amount;
  while (m.level < 100 && m.exp >= expForLevel(g, m.level + 1)) {
    const before = maxHp(m); m.level++; const after = maxHp(m);
    if (m.status !== 'KO') m.hp = Math.min(after, m.hp + (after - before));
    ups.push({ level: m.level, moves: movesLearnedAt(m.dex, m.level).filter(id => !m.moves.some(x => x.id === id)) });
  }
  if (m.level >= 100) m.exp = Math.min(m.exp, expForLevel(g, 100));
  return ups;
}
/** Expérience donnée par un Pokémon vaincu */
export function expYield(foe, trainer = false) {
  const sp = species(foe.dex); return Math.max(1, Math.floor((sp ? sp.exp : 60) * foe.level / 5 * (trainer ? 1.5 : 1) * (foe.alpha ? 1.5 : 1)));
}
/** Évolution possible ? ctx = { hour, item } */
export function evolutionFor(m, ctx = {}) {
  const sp = species(m.dex); if (!sp || !sp.evo) return null;
  const day = ctx.hour == null || (ctx.hour >= 6 && ctx.hour < 19);
  for (const e of sp.evo) {
    if (!DEX[e.to]) continue;
    if (e.gender && m.gender !== e.gender) continue;
    if (ctx.item) { if (e.item === ctx.item) return e; continue; }
    if (e.item) continue;
    if (e.cond === 'jour' && !day) continue; if (e.cond === 'nuit' && day) continue;
    if (e.level && m.level >= e.level) return e;
  }
  return null;
}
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
   (les talents liés à la météo, aux objets tenus ou aux combats doubles n'ont pas d'effet ici) */
const PINCH = { overgrow: 'Plante', blaze: 'Feu', torrent: 'Eau', swarm: 'Insecte' };
const SKIN = { pixilate: 'Fée', refrigerate: 'Glace', aerilate: 'Vol', galvanize: 'Électrik' };
const NO_LOWER = ['clear-body', 'white-smoke', 'full-metal-body'];
const STATUS_IMMUNE = { SLP: ['insomnia', 'vital-spirit', 'sweet-veil', 'comatose'], PAR: ['limber', 'comatose'], PSN: ['immunity', 'pastel-veil', 'comatose'], BRN: ['water-veil', 'water-bubble', 'comatose'], GEL: ['magma-armor', 'comatose'], CNF: ['own-tempo', 'oblivious'] };
/** contact : on considère que les attaques physiques touchent l'adversaire */
const isContact = M => M.cat === 'phy';
const UPF = s => s[0].toUpperCase() + s.slice(1);

export class Battle {
  constructor(a, b, opts = {}) {
    this.sides = [a, b]; this.rand = rng(opts.seed ?? (Math.random() * 2 ** 32)); this.turn = 0; this.over = false; this.winner = null;
    for (const s of this.sides) { s.vol = freshVol(); s.participants = new Set([s.active]); s.mons.forEach(m => ensureBattleData(m, this.rand)); }
  }
  act(i) { const s = this.sides[i]; return s.mons[s.active]; }
  name(i) { const s = this.sides[i], m = this.act(i); return i === 1 ? (s.wild ? `${m.name} sauvage` : `${m.name} ennemi`) : m.name; }
  /** talent actif d'un camp (null si K.O.) */
  ab(i) { const m = this.act(i); return m && m.hp > 0 ? m.ability || null : null; }
  /** message « talent » : ✦ Intimidation de Caninos ! */
  talMsg(i, ev, text) { ev.push({ t: 'msg', side: i, text: `✦ ${talentName(this.act(i).ability)} de ${this.name(i)} ${text || '!'}` }); }
  stat(i, k) {
    const m = this.act(i), a = this.ab(i);
    let v = calcStats(m)[k] * STAGE(this.sides[i].vol.st[k]);
    if (k === 'spe') { if (a === 'quick-feet' && m.status) return v * 1.5; if (m.status === 'PAR') v /= 2; }
    return v;
  }
  canFight(i) { return this.sides[i].mons.some(m => m.hp > 0); }
  /** type réel d'une capacité (Peau Féérique & co. changent les capacités Normal) */
  moveType(i, M) { const a = this.ab(i); return SKIN[a] && M.type === 'Normal' ? SKIN[a] : M.type; }
  /** efficacité, avec Querelleur (Normal / Combat touchent les Spectre) */
  eff(i, j, type) {
    const t = this.act(j).types;
    if (this.ab(i) === 'scrappy' && (type === 'Normal' || type === 'Combat')) return typeEff(type, t.filter(x => x !== 'Spectre'));
    return typeEff(type, t);
  }
  /** Choix de l'adversaire (IA simple : préfère les attaques efficaces) */
  aiChoice(i) {
    const me = this.act(i), foe = this.act(1 - i), opts = [];
    me.moves.forEach((mv, k) => {
      if (mv.pp <= 0) return; const M = MOVES[mv.id]; if (!M) return;
      let sc;
      if (M.pow) sc = M.pow * (me.types.includes(M.type) ? 1.5 : 1) * typeEff(M.type, foe.types) * ((M.acc || 100) / 100);
      else if (M.ail) sc = foe.status ? 2 : 45;
      else if (M.heal) sc = me.hp < maxHp(me) / 2 ? 70 : 3;
      else sc = 25;
      opts.push([k, Math.max(1, sc) * (0.7 + this.rand() * 0.6)]);
    });
    if (!opts.length) return { type: 'move', idx: -1 };
    opts.sort((x, y) => y[1] - x[1]);
    return { type: 'move', idx: this.rand() < 0.75 ? opts[0][0] : opts[Math.floor(this.rand() * opts.length)][0] };
  }
  /** talents qui agissent quand un Pokémon arrive au combat */
  entry(ev) {
    for (const i of [0, 1]) {
      const s = this.sides[i]; if (s.vol.entered || this.act(i).hp <= 0) continue; s.vol.entered = true;
      const a = this.ab(i), j = 1 - i;
      if (a === 'intimidate' && this.act(j).hp > 0) { this.talMsg(i, ev); this.boost(j, 'atk', -1, ev, true); }
      else if (a === 'pressure') this.talMsg(i, ev, 'exerce une forte pression !');
      else if (a === 'download' && this.act(j).hp > 0) { const f = calcStats(this.act(j)); this.talMsg(i, ev); this.boost(i, f.def < f.spd ? 'atk' : 'spa', 1, ev, false); }
      else if (a === 'unnerve') this.talMsg(i, ev, 'rend l\'adversaire nerveux !');
    }
  }
  /**
   * Résout un tour. actions = [actionCamp0, actionCamp1]
   * action = { type:'move', idx } | { type:'switch', idx } | { type:'pass' }
   */
  resolve(actions) {
    const ev = []; this.turn++;
    for (const s of this.sides) s.vol.flinch = false;
    this.entry(ev);
    // changements de Pokémon d'abord
    actions.forEach((a, i) => { if (a && a.type === 'switch') this.switchIn(i, a.idx, ev); });
    const movers = [0, 1].filter(i => actions[i] && actions[i].type === 'move');
    const prio = i => { const a = actions[i]; const M = a.idx >= 0 ? MOVES[this.act(i).moves[a.idx].id] : null; return M ? M.prio + (this.ab(i) === 'prankster' && M.cat === 'sta' ? 1 : 0) : 0; };
    movers.sort((x, y) => prio(y) - prio(x) || this.stat(y, 'spe') - this.stat(x, 'spe') || (this.rand() < 0.5 ? -1 : 1));
    for (const i of movers) {
      if (this.over) break;
      if (this.act(i).hp <= 0) continue;
      this.useMove(i, actions[i].idx, ev, i === movers[0]);
      this.checkFaint(ev);
    }
    // fin de tour : brûlure / poison, puis talents de fin de tour
    if (!this.over) for (const i of [0, 1]) {
      const m = this.act(i), a = this.ab(i); if (m.hp <= 0) continue;
      if (m.status === 'PSN' && a === 'poison-heal') { if (m.hp < maxHp(m)) { m.hp = Math.min(maxHp(m), m.hp + Math.max(1, Math.floor(maxHp(m) / 8))); ev.push({ t: 'heal', side: i, hp: m.hp, text: `✦ Soin Poison : ${this.name(i)} récupère des PV !` }); } }
      else if ((m.status === 'BRN' || m.status === 'PSN') && a !== 'magic-guard') {
        const d = Math.max(1, Math.floor(maxHp(m) / (m.status === 'BRN' ? 16 : 8)));
        m.hp = Math.max(0, m.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: m.hp, text: `${this.name(i)} souffre ${m.status === 'BRN' ? 'de sa brûlure' : 'du poison'} !` });
      }
      if (m.hp <= 0) continue;
      if (a === 'speed-boost' && this.turn > 0) { this.talMsg(i, ev); this.boost(i, 'spe', 1, ev, false); }
      if (a === 'shed-skin' && m.status && m.status !== 'KO' && this.rand() < 0.3) { m.status = null; ev.push({ t: 'status', side: i, status: null, text: `✦ Mue : ${this.name(i)} est guéri !` }); }
      if (a === 'moody') {
        const ks = ['atk', 'def', 'spa', 'spd', 'spe'], st = this.sides[i].vol.st, up = ks.filter(k => st[k] < 6), dn = ks.filter(k => st[k] > -6);
        if (up.length) { const u = up[Math.floor(this.rand() * up.length)]; this.talMsg(i, ev); this.boost(i, u, 2, ev, false); const d2 = dn.filter(k => k !== u); if (d2.length) this.boost(i, d2[Math.floor(this.rand() * d2.length)], -1, ev, false); }
      }
    }
    this.checkFaint(ev);
    return ev;
  }
  switchIn(i, idx, ev) {
    const s = this.sides[i]; if (idx === s.active || !s.mons[idx] || s.mons[idx].hp <= 0) return;
    const out = this.act(i);
    if (out.hp > 0) {
      ev.push({ t: 'recall', side: i, text: i === 0 ? `${out.name}, reviens !` : `${s.name} rappelle ${out.name} !` });
      if (out.ability === 'natural-cure' && out.status && out.status !== 'KO') out.status = null;
      if (out.ability === 'regenerator') out.hp = Math.min(maxHp(out), out.hp + Math.floor(maxHp(out) / 3));
    }
    s.active = idx; s.vol = freshVol(); s.participants.add(idx);
    ev.push({ t: 'send', side: i, idx, text: i === 0 ? `En avant, ${this.act(i).name} !` : `${s.name} envoie ${this.act(i).name} !` });
    this.entry(ev);
  }
  checkFaint(ev) {
    for (const i of [0, 1]) {
      const m = this.act(i);
      if (m.hp <= 0 && m.status !== 'KO') { m.hp = 0; m.status = 'KO'; ev.push({ t: 'faint', side: i, text: `${this.name(i)} est K.O. !` }); }
    }
    for (const i of [0, 1]) if (!this.canFight(i)) { this.over = true; this.winner = 1 - i; }
  }
  /** change un niveau de statistique (avec Simple, Contraire, Corps Sain, Acharné…) */
  boost(tgt, k, c, ev, byFoe) {
    if (!k || !(k in this.sides[tgt].vol.st) || this.act(tgt).hp <= 0) return false;
    const a = this.ab(tgt), nm = this.name(tgt), st = this.sides[tgt].vol.st;
    if (a === 'simple') c *= 2; if (a === 'contrary') c = -c;
    if (c < 0 && byFoe && (NO_LOWER.includes(a) || (a === 'hyper-cutter' && k === 'atk') || (a === 'keen-eye' && k === 'acc') || (a === 'big-pecks' && k === 'def'))) {
      ev.push({ t: 'msg', side: tgt, text: `✦ ${talentName(a)} : ${STAT_NAME[k]} de ${nm} ne peut pas baisser !` }); return false;
    }
    const old = st[k]; st[k] = Math.max(-6, Math.min(6, old + c));
    ev.push({ t: 'stat', side: tgt, stat: k, n: c, text: st[k] === old ? `${UPF(STAT_NAME[k])} de ${nm} ne peut plus ${c > 0 ? 'monter' : 'baisser'} !` : `${UPF(STAT_NAME[k])} de ${nm} ${c > 0 ? (c > 1 ? 'augmente beaucoup' : 'augmente') : (c < -1 ? 'baisse beaucoup' : 'baisse')} !` });
    if (c < 0 && byFoe && st[k] !== old) {
      if (a === 'defiant') { this.talMsg(tgt, ev); this.boost(tgt, 'atk', 2, ev, false); }
      else if (a === 'competitive') { this.talMsg(tgt, ev); this.boost(tgt, 'spa', 2, ev, false); }
    }
    return true;
  }
  /** talents qui annulent une capacité de ce type (Lévitation, Absorb Eau…) ; renvoie true si bloquée */
  absorb(i, j, M, type, ev) {
    const a = this.ab(j), foe = this.act(j), nm = this.name(j);
    const heal = () => { if (foe.hp < maxHp(foe)) { foe.hp = Math.min(maxHp(foe), foe.hp + Math.floor(maxHp(foe) / 4)); ev.push({ t: 'heal', side: j, hp: foe.hp, text: `✦ ${talentName(a)} : ${nm} récupère des PV !` }); } else this.talMsg(j, ev, ': ça n\'a aucun effet !'); return true; };
    if (a === 'levitate' && type === 'Sol') { ev.push({ t: 'msg', text: `✦ Lévitation : ${nm} flotte, ça ne l'affecte pas !` }); return true; }
    if ((a === 'water-absorb' || a === 'dry-skin') && type === 'Eau') return heal();
    if (a === 'volt-absorb' && type === 'Électrik') return heal();
    if (a === 'motor-drive' && type === 'Électrik') { this.talMsg(j, ev); this.boost(j, 'spe', 1, ev, false); return true; }
    if (a === 'lightning-rod' && type === 'Électrik') { this.talMsg(j, ev); this.boost(j, 'spa', 1, ev, false); return true; }
    if (a === 'storm-drain' && type === 'Eau') { this.talMsg(j, ev); this.boost(j, 'spa', 1, ev, false); return true; }
    if (a === 'sap-sipper' && type === 'Plante') { this.talMsg(j, ev); this.boost(j, 'atk', 1, ev, false); return true; }
    if (a === 'flash-fire' && type === 'Feu') { this.sides[j].vol.flash = true; this.talMsg(j, ev, ': ses capacités Feu deviennent plus fortes !'); return true; }
    if (a === 'wonder-guard' && M.pow && this.eff(i, j, type) <= 1) { ev.push({ t: 'msg', text: `✦ Garde Mystik : ça n'affecte pas ${nm} !` }); return true; }
    if (a === 'soundproof' && /sing|roar|growl|screech|supersonic|hyper-voice|bug-buzz|boomburst|uproar|snore|perish-song|metal-sound|chatter|echoed-voice|round|disarming-voice/.test(M.id || '')) { this.talMsg(j, ev, ': ça ne l\'affecte pas !'); return true; }
    return false;
  }
  useMove(i, idx, ev, first) {
    const s = this.sides[i], me = this.act(i), j = 1 - i, foe = this.act(j), vol = s.vol, a = this.ab(i), fa = () => this.ab(j);
    let mv = idx >= 0 ? me.moves[idx] : null, M = mv ? MOVES[mv.id] : null, id = mv ? mv.id : 'struggle';
    if (!M || mv.pp <= 0) { id = 'struggle'; M = MOVES.struggle || { name: 'Lutte', type: 'Normal', cat: 'phy', pow: 50, acc: 0, pp: 1 }; mv = null; }
    M = { ...M, id };
    // empêchements
    if (vol.flinch) { ev.push({ t: 'msg', text: `${this.name(i)} a peur et n'attaque pas !` }); if (a === 'steadfast') { this.talMsg(i, ev); this.boost(i, 'spe', 1, ev, false); } return; }
    if (a === 'truant') { vol.loaf = !vol.loaf; if (!vol.loaf) { ev.push({ t: 'msg', text: `✦ Absentéisme : ${this.name(i)} paresse…` }); return; } }
    if (me.status === 'SLP') {
      if (vol.sleep <= 0) vol.sleep = 1 + Math.floor(this.rand() * 3);
      vol.sleep -= a === 'early-bird' ? 2 : 1; if (vol.sleep > 0) { ev.push({ t: 'msg', side: i, text: `${this.name(i)} dort profondément…` }); return; }
      me.status = null; ev.push({ t: 'status', side: i, status: null, text: `${this.name(i)} se réveille !` });
    }
    if (me.status === 'GEL') {
      if (this.rand() < 0.2) { me.status = null; ev.push({ t: 'status', side: i, status: null, text: `${this.name(i)} n'est plus gelé !` }); }
      else { ev.push({ t: 'msg', text: `${this.name(i)} est gelé ! Il ne peut pas bouger !` }); return; }
    }
    if (me.status === 'PAR' && this.rand() < 0.25) { ev.push({ t: 'msg', text: `${this.name(i)} est paralysé ! Il ne peut pas attaquer !` }); return; }
    if (vol.cnf > 0) {
      vol.cnf--;
      if (vol.cnf === 0) ev.push({ t: 'msg', text: `${this.name(i)} n'est plus confus !` });
      else {
        ev.push({ t: 'msg', text: `${this.name(i)} est confus…` });
        if (this.rand() < 0.33) {
          const d = this.damage(i, i, { pow: 40, cat: 'phy', type: '???' }).dmg; me.hp = Math.max(0, me.hp - d);
          ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `Il se blesse dans sa confusion !` }); return;
        }
      }
    }
    if (mv) { mv.pp--; if (fa() === 'pressure' && mv.pp > 0) mv.pp--; }
    const type = this.moveType(i, M);
    ev.push({ t: 'use', side: i, move: id, type, cat: M.cat, text: `${this.name(i)} utilise ${M.name} !` });
    const targetsFoe = !(M.cat === 'sta' && (M.self || M.heal) && !M.ail);
    // talents de l'adversaire qui bloquent la capacité
    if (targetsFoe && foe.hp > 0 && (M.pow || M.ail) && this.absorb(i, j, M, type, ev)) return;
    // précision
    const noGuard = a === 'no-guard' || fa() === 'no-guard';
    if (M.acc && targetsFoe && !noGuard) {
      let acc = M.acc / 100 * ACC_STAGE(vol.st.acc - this.sides[j].vol.st.eva);
      if (a === 'compound-eyes') acc *= 1.3; if (a === 'victory-star') acc *= 1.1; if (a === 'hustle' && M.cat === 'phy') acc *= 0.8;
      if (this.rand() >= acc) { ev.push({ t: 'miss', side: i, text: `${this.name(j)} évite l'attaque !` }); return; }
    }
    const serene = a === 'serene-grace' ? 2 : 1, sheer = a === 'sheer-force' && ((M.ail && M.pow) || M.flinch || (M.stats && !M.self && M.pow)), dust = fa() === 'shield-dust';
    // dégâts
    if (M.pow) {
      const eff = this.eff(i, j, type);
      if (eff === 0) { ev.push({ t: 'msg', text: `Ça n'affecte pas ${this.name(j)}…` }); return; }
      if (M.ohko) {
        if (fa() === 'sturdy') { this.talMsg(j, ev, ': il tient bon !'); return; }
        const d = foe.hp; foe.hp = 0; ev.push({ t: 'dmg', side: j, amount: d, hp: 0, eff: 1, text: 'K.O. en un coup !' }); return;
      }
      const hits = M.hits ? (a === 'skill-link' ? M.hits[1] : M.hits[0] + Math.floor(this.rand() * (M.hits[1] - M.hits[0] + 1))) : 1;
      let total = 0, n = 0;
      for (let h = 0; h < hits && foe.hp > 0; h++) {
        const full = foe.hp >= maxHp(foe), r = this.damage(i, j, M, type); let dmg = r.dmg;
        if (full && dmg >= foe.hp && fa() === 'sturdy') { dmg = foe.hp - 1; }
        foe.hp = Math.max(0, foe.hp - dmg); total += dmg; n++;
        ev.push({ t: 'dmg', side: j, amount: dmg, hp: foe.hp, eff: r.eff, crit: r.crit, text: r.crit ? 'Coup critique !' : '' });
        if (full && foe.hp === 1 && fa() === 'sturdy') this.talMsg(j, ev, ': il encaisse le coup !');
        if (r.crit && fa() === 'anger-point' && foe.hp > 0) { this.sides[j].vol.st.atk = 6; this.talMsg(j, ev, ': son Attaque est au maximum !'); }
      }
      if (eff > 1) ev.push({ t: 'msg', text: "C'est super efficace !" }); else if (eff < 1) ev.push({ t: 'msg', text: "Ce n'est pas très efficace…" });
      if (hits > 1) ev.push({ t: 'msg', text: `Touché ${n} fois !` });
      if (foe.status === 'GEL' && type === 'Feu' && foe.hp > 0) { foe.status = null; ev.push({ t: 'status', side: j, status: null, text: `${this.name(j)} dégèle !` }); }
      if (M.drain && total) {
        const d = Math.max(1, Math.floor(total * Math.abs(M.drain) / 100));
        if (M.drain > 0) { me.hp = Math.min(maxHp(me), me.hp + d); ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(j)} a perdu de l'énergie !` }); }
        else if (a !== 'rock-head' && a !== 'magic-guard') { me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} subit le contrecoup !` }); }
      }
      if (id === 'struggle') { const d = Math.max(1, Math.floor(maxHp(me) / 4)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} subit le contrecoup !` }); }
      if (M.flinch && first && foe.hp > 0 && !sheer && !dust && fa() !== 'inner-focus' && this.rand() * 100 < M.flinch * serene) this.sides[j].vol.flinch = true;
      // talents touchés au contact / par le type de l'attaque
      if (total && foe.hp > 0) {
        const f = fa();
        if (f === 'justified' && type === 'Ténèbres') { this.talMsg(j, ev); this.boost(j, 'atk', 1, ev, false); }
        if (f === 'stamina') { this.talMsg(j, ev); this.boost(j, 'def', 1, ev, false); }
        if (f === 'weak-armor' && M.cat === 'phy') { this.talMsg(j, ev); this.boost(j, 'def', -1, ev, false); this.boost(j, 'spe', 2, ev, false); }
      }
      if (total && isContact(M) && me.hp > 0) {
        const f = this.act(j).ability;   // marche même si le défenseur vient d'être mis K.O.
        const roll = this.rand();
        if (f === 'static' && roll < 0.3 && !me.status) { this.talMsg(j, ev); this.inflict(i, 'PAR', ev, false); }
        else if (f === 'flame-body' && roll < 0.3 && !me.status) { this.talMsg(j, ev); this.inflict(i, 'BRN', ev, false); }
        else if (f === 'poison-point' && roll < 0.3 && !me.status) { this.talMsg(j, ev); this.inflict(i, 'PSN', ev, false); }
        else if (f === 'effect-spore' && roll < 0.3 && !me.status && !me.types.includes('Plante')) { this.talMsg(j, ev); this.inflict(i, ['PSN', 'PAR', 'SLP'][Math.floor(this.rand() * 3)], ev, false); }
        if ((f === 'rough-skin' || f === 'iron-barbs') && a !== 'magic-guard') { const d = Math.max(1, Math.floor(maxHp(me) / 8)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `✦ ${talentName(f)} de ${this.name(j)} blesse ${this.name(i)} !` }); }
        if (a === 'poison-touch' && foe.hp > 0 && !foe.status && this.rand() < 0.3) { this.talMsg(i, ev); this.inflict(j, 'PSN', ev, false); }
      }
      if (foe.hp <= 0) { if (a === 'moxie' && me.hp > 0) { this.talMsg(i, ev); this.boost(i, 'atk', 1, ev, false); } return; }
    }
    // soin
    if (M.heal > 0) {
      if (me.hp >= maxHp(me)) ev.push({ t: 'msg', text: `Les PV de ${this.name(i)} sont au max !` });
      else { me.hp = Math.min(maxHp(me), me.hp + Math.floor(maxHp(me) * M.heal / 100)); ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(i)} récupère des PV !` }); }
    }
    // altération d'état
    let did = !!M.pow || M.heal > 0;
    const secOk = !M.pow || (!sheer && !dust);
    if (M.ail && foe.hp > 0 && secOk && this.rand() * 100 < (M.ailP || 100) * (M.pow ? serene : 1)) { did = this.inflict(j, M.ail, ev, !M.pow, i) || did; if (!M.pow) did = true; }
    // statistiques
    if (M.stats && (M.self || secOk) && !(M.self && sheer) && this.rand() * 100 < (M.statP || 100) * (M.pow ? serene : 1)) {
      const tgt = M.self ? i : j;
      if (this.act(tgt).hp > 0) for (const [k, c] of M.stats) if (this.boost(tgt, k, c, ev, tgt !== i)) did = true;
    }
    if (!did && !M.pow) ev.push({ t: 'msg', text: 'Mais rien ne se passe !' });
  }
  /** src : camp qui a causé l'altération (pour Synchro) */
  inflict(j, ail, ev, verbose, src) {
    const m = this.act(j), nm = this.name(j), a = this.ab(j);
    if (STATUS_IMMUNE[ail] && STATUS_IMMUNE[ail].includes(a)) { if (verbose || ail !== 'CNF') ev.push({ t: 'msg', text: `✦ ${talentName(a)} : ${nm} est protégé !` }); return false; }
    if (ail === 'CNF') { if (this.sides[j].vol.cnf > 0) { if (verbose) ev.push({ t: 'msg', text: `${nm} est déjà confus !` }); return false; } this.sides[j].vol.cnf = 2 + Math.floor(this.rand() * 4); ev.push({ t: 'msg', text: `${nm} devient confus !` }); return true; }
    if (m.status) { if (verbose) ev.push({ t: 'msg', text: `Mais cela échoue !` }); return false; }
    const immune = (ail === 'BRN' && m.types.includes('Feu')) || (ail === 'PSN' && (m.types.includes('Poison') || m.types.includes('Acier'))) || (ail === 'PAR' && m.types.includes('Électrik')) || (ail === 'GEL' && m.types.includes('Glace'));
    if (immune) { if (verbose) ev.push({ t: 'msg', text: `Ça n'affecte pas ${nm}…` }); return false; }
    m.status = ail; if (ail === 'SLP') this.sides[j].vol.sleep = 1 + Math.floor(this.rand() * 3);
    const TXT = { BRN: 'est brûlé', PSN: 'est empoisonné', PAR: 'est paralysé ! Il aura du mal à attaquer', SLP: "s'endort", GEL: 'est gelé' };
    ev.push({ t: 'status', side: j, status: ail, text: `${nm} ${TXT[ail]} !` });
    if (a === 'synchronize' && src != null && src !== j && ['BRN', 'PSN', 'PAR'].includes(ail) && this.act(src).hp > 0 && !this.act(src).status) { this.talMsg(j, ev); this.inflict(src, ail, ev, false); }
    return true;
  }
  damage(i, j, M, type = M.type) {
    const me = this.act(i), foe = this.act(j), a = i === j ? null : this.ab(i), fa = i === j ? null : this.ab(j);
    if (M.fixed) { const d = M.fixed === 'lvl' ? me.level : M.fixed === 'half' ? Math.max(1, Math.floor(foe.hp / 2)) : M.fixed; return { dmg: d, eff: 1, crit: false }; }
    const phys = M.cat === 'phy', ak = phys ? 'atk' : 'spa', dk = phys ? 'def' : 'spd';
    // Inconscient : on ignore les niveaux de stats de l'autre
    let A = fa === 'unaware' ? calcStats(me)[ak] : this.stat(i, ak), D = a === 'unaware' ? calcStats(foe)[dk] : this.stat(j, dk);
    const noCrit = fa === 'battle-armor' || fa === 'shell-armor';
    const critP = [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, (M.crit || 0) + (a === 'super-luck' ? 1 : 0))], crit = i !== j && !noCrit && this.rand() < critP;
    if (crit) { A = Math.max(A, calcStats(me)[ak]); D = Math.min(D, calcStats(foe)[dk]); }
    if (phys) {
      if (a === 'huge-power' || a === 'pure-power') A *= 2;
      if (a === 'guts' && me.status && me.status !== 'KO') A *= 1.5;
      if (a === 'hustle') A *= 1.5;
      if (fa === 'marvel-scale' && foe.status && foe.status !== 'KO') D *= 1.5;
      if (fa === 'fur-coat') D *= 2;
    }
    let pow = M.pow;
    if (a === 'technician' && pow <= 60) pow *= 1.5;
    if (PINCH[a] === type && me.hp <= maxHp(me) / 3) pow *= 1.5;
    if (a === 'flash-fire' && type === 'Feu' && this.sides[i].vol.flash) pow *= 1.5;
    if (SKIN[a] && M.type === 'Normal') pow *= 1.2;
    if (a === 'tough-claws' && phys) pow *= 1.3;
    if (a === 'sheer-force' && ((M.ail && M.pow) || M.flinch || (M.stats && !M.self))) pow *= 1.3;
    if (a === 'reckless' && M.drain < 0) pow *= 1.2;
    if (M.id) {
      if (a === 'iron-fist' && /punch/.test(M.id)) pow *= 1.2;
      if (a === 'strong-jaw' && /fang|bite|crunch|jaw/.test(M.id)) pow *= 1.5;
      if (a === 'mega-launcher' && /pulse|aura-sphere/.test(M.id)) pow *= 1.5;
      if (a === 'sharpness' && /slash|cut|blade|cutter|razor|sword|ceaseless/.test(M.id)) pow *= 1.5;
    }
    let d = Math.floor(Math.floor(Math.floor(2 * me.level / 5 + 2) * pow * A / D) / 50) + 2;
    const eff = type === '???' ? 1 : this.eff(i, j, type);
    const stab = me.types.includes(type) ? (a === 'adaptability' ? 2 : 1.5) : 1;
    const burn = phys && me.status === 'BRN' && a !== 'guts' ? 0.5 : 1;
    let mod = 1;
    if ((fa === 'thick-fat' && (type === 'Feu' || type === 'Glace')) || (fa === 'heatproof' && type === 'Feu')) mod *= 0.5;
    if (fa === 'dry-skin' && type === 'Feu') mod *= 1.25;
    if (fa === 'fluffy') mod *= phys ? 0.5 : type === 'Feu' ? 2 : 1;
    if (fa === 'ice-scales' && !phys) mod *= 0.5;
    if ((fa === 'filter' || fa === 'solid-rock' || fa === 'prism-armor') && eff > 1) mod *= 0.75;
    if ((fa === 'multiscale' || fa === 'shadow-shield') && foe.hp >= maxHp(foe)) mod *= 0.5;
    if (a === 'tinted-lens' && eff < 1) mod *= 2;
    d *= stab * eff * (crit ? (a === 'sniper' ? 2.25 : 1.5) : 1) * (0.85 + this.rand() * 0.15) * burn * mod;
    return { dmg: Math.max(1, Math.floor(d)), eff, crit };
  }
}

/** Taille d'affichage d'un Pokémon d'après sa vraie taille (un dresseur ≈ 1,6 m ≈ 2,9 unités) */
/** hauteur visible réaliste d'un Pokémon, en unités du monde (le dresseur mesure 1,60 m = 2,9 unités).
 *  Les extrêmes sont adoucis : au moins 40 cm, et au-delà de 3 m la taille augmente moins vite. */
export const UNIT_PER_M = 2.9 / 1.6;
export function monHeight(dex) {
  const sp = DEX[dex]; let m = sp && sp.h ? sp.h : 0.8;
  // un peu plus grands que nature (surtout les petits, pour dépasser des hautes herbes), l'ordre des tailles est conservé
  m = 0.55 + m * 0.85;
  if (m > 3) m = 3 + (m - 3) * 0.45;
  return m * UNIT_PER_M;
}
export function monSize(dex) {
  const sp = DEX[dex]; if (!sp || !sp.h) return 2.2;
  // le dresseur mesure 2,9 unités (≈ 1,6 m) ; l'image d'un Pokémon occupe ≈ 78 % de son carré
  return Math.max(0.95, Math.min(16, sp.h * 2.3 + 0.25));
}
