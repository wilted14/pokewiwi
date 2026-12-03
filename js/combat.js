/* =====================================================================
   MOTEUR DE COMBAT POKÉMON (logique pure, sans affichage)
   - statistiques, expérience, niveaux, capacités, évolutions
   - résolution d'un tour : renvoie une liste d'événements que l'interface
     joue (messages, dégâts, statuts…).
   Le moteur est déterministe (graine aléatoire) : deux joueurs en ligne
   pourront s'échanger uniquement leurs choix et obtenir le même combat.
   ===================================================================== */
import { DEX, MOVES } from './data/pokedex.js';
export { DEX, MOVES };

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
  const ratio = m.hp / maxHp(m); m.dex = to; const sp = species(to); m.name = m.nick || sp.name; m.types = sp.types;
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

export class Battle {
  constructor(a, b, opts = {}) {
    this.sides = [a, b]; this.rand = rng(opts.seed ?? (Math.random() * 2 ** 32)); this.turn = 0; this.over = false; this.winner = null;
    for (const s of this.sides) { s.vol = freshVol(); s.participants = new Set([s.active]); s.mons.forEach(m => ensureBattleData(m, this.rand)); }
  }
  act(i) { const s = this.sides[i]; return s.mons[s.active]; }
  name(i) { const s = this.sides[i], m = this.act(i); return i === 1 ? (s.wild ? `${m.name} sauvage` : `${m.name} ennemi`) : m.name; }
  stat(i, k) {
    const m = this.act(i), v = calcStats(m)[k] * STAGE(this.sides[i].vol.st[k]);
    return k === 'spe' && m.status === 'PAR' ? v / 2 : v;
  }
  canFight(i) { return this.sides[i].mons.some(m => m.hp > 0); }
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
  /**
   * Résout un tour. actions = [actionCamp0, actionCamp1]
   * action = { type:'move', idx } | { type:'switch', idx } | { type:'pass' }
   */
  resolve(actions) {
    const ev = []; this.turn++;
    for (const s of this.sides) s.vol.flinch = false;
    // changements de Pokémon d'abord
    actions.forEach((a, i) => { if (a && a.type === 'switch') this.switchIn(i, a.idx, ev); });
    const movers = [0, 1].filter(i => actions[i] && actions[i].type === 'move');
    const prio = i => { const a = actions[i]; const M = a.idx >= 0 ? MOVES[this.act(i).moves[a.idx].id] : null; return M ? M.prio : 0; };
    movers.sort((x, y) => prio(y) - prio(x) || this.stat(y, 'spe') - this.stat(x, 'spe') || (this.rand() < 0.5 ? -1 : 1));
    for (const i of movers) {
      if (this.over) break;
      if (this.act(i).hp <= 0) continue;
      this.useMove(i, actions[i].idx, ev, i === movers[0]);
      this.checkFaint(ev);
    }
    // fin de tour : brûlure / poison
    if (!this.over) for (const i of [0, 1]) {
      const m = this.act(i); if (m.hp <= 0) continue;
      if (m.status === 'BRN' || m.status === 'PSN') {
        const d = Math.max(1, Math.floor(maxHp(m) / (m.status === 'BRN' ? 16 : 8)));
        m.hp = Math.max(0, m.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: m.hp, text: `${this.name(i)} souffre ${m.status === 'BRN' ? 'de sa brûlure' : 'du poison'} !` });
      }
    }
    this.checkFaint(ev);
    return ev;
  }
  switchIn(i, idx, ev) {
    const s = this.sides[i]; if (idx === s.active || !s.mons[idx] || s.mons[idx].hp <= 0) return;
    if (this.act(i).hp > 0) ev.push({ t: 'recall', side: i, text: i === 0 ? `${this.act(i).name}, reviens !` : `${s.name} rappelle ${this.act(i).name} !` });
    s.active = idx; s.vol = freshVol(); s.participants.add(idx);
    ev.push({ t: 'send', side: i, idx, text: i === 0 ? `En avant, ${this.act(i).name} !` : `${s.name} envoie ${this.act(i).name} !` });
  }
  checkFaint(ev) {
    for (const i of [0, 1]) {
      const m = this.act(i);
      if (m.hp <= 0 && m.status !== 'KO') { m.hp = 0; m.status = 'KO'; ev.push({ t: 'faint', side: i, text: `${this.name(i)} est K.O. !` }); }
    }
    for (const i of [0, 1]) if (!this.canFight(i)) { this.over = true; this.winner = 1 - i; }
  }
  useMove(i, idx, ev, first) {
    const s = this.sides[i], me = this.act(i), j = 1 - i, foe = this.act(j), vol = s.vol;
    let mv = idx >= 0 ? me.moves[idx] : null, M = mv ? MOVES[mv.id] : null, id = mv ? mv.id : 'struggle';
    if (!M || mv.pp <= 0) { id = 'struggle'; M = MOVES.struggle || { name: 'Lutte', type: 'Normal', cat: 'phy', pow: 50, acc: 0, pp: 1 }; mv = null; }
    // empêchements
    if (vol.flinch) { ev.push({ t: 'msg', text: `${this.name(i)} a peur et n'attaque pas !` }); return; }
    if (me.status === 'SLP') {
      if (vol.sleep <= 0) vol.sleep = 1 + Math.floor(this.rand() * 3);
      vol.sleep--; if (vol.sleep > 0) { ev.push({ t: 'msg', side: i, text: `${this.name(i)} dort profondément…` }); return; }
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
    if (mv) mv.pp--;
    ev.push({ t: 'use', side: i, move: id, type: M.type, cat: M.cat, text: `${this.name(i)} utilise ${M.name} !` });
    const targetsFoe = !(M.cat === 'sta' && (M.self || M.heal) && !M.ail);
    // précision
    if (M.acc && targetsFoe) {
      const acc = M.acc / 100 * ACC_STAGE(vol.st.acc - this.sides[j].vol.st.eva);
      if (this.rand() >= acc) { ev.push({ t: 'miss', side: i, text: `${this.name(j)} évite l'attaque !` }); return; }
    }
    // dégâts
    if (M.pow) {
      const eff = typeEff(M.type, foe.types);
      if (eff === 0) { ev.push({ t: 'msg', text: `Ça n'affecte pas ${this.name(j)}…` }); return; }
      if (M.ohko) { const d = foe.hp; foe.hp = 0; ev.push({ t: 'dmg', side: j, amount: d, hp: 0, eff: 1, text: 'K.O. en un coup !' }); return; }
      const hits = M.hits ? M.hits[0] + Math.floor(this.rand() * (M.hits[1] - M.hits[0] + 1)) : 1;
      let total = 0, n = 0;
      for (let h = 0; h < hits && foe.hp > 0; h++) {
        const r = this.damage(i, j, M); foe.hp = Math.max(0, foe.hp - r.dmg); total += r.dmg; n++;
        ev.push({ t: 'dmg', side: j, amount: r.dmg, hp: foe.hp, eff: r.eff, crit: r.crit, text: r.crit ? 'Coup critique !' : '' });
      }
      if (eff > 1) ev.push({ t: 'msg', text: "C'est super efficace !" }); else if (eff < 1) ev.push({ t: 'msg', text: "Ce n'est pas très efficace…" });
      if (hits > 1) ev.push({ t: 'msg', text: `Touché ${n} fois !` });
      if (foe.status === 'GEL' && M.type === 'Feu' && foe.hp > 0) { foe.status = null; ev.push({ t: 'status', side: j, status: null, text: `${this.name(j)} dégèle !` }); }
      if (M.drain && total) {
        const d = Math.max(1, Math.floor(total * Math.abs(M.drain) / 100));
        if (M.drain > 0) { me.hp = Math.min(maxHp(me), me.hp + d); ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(j)} a perdu de l'énergie !` }); }
        else { me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} subit le contrecoup !` }); }
      }
      if (id === 'struggle') { const d = Math.max(1, Math.floor(maxHp(me) / 4)); me.hp = Math.max(0, me.hp - d); ev.push({ t: 'dmg', side: i, amount: d, hp: me.hp, text: `${this.name(i)} subit le contrecoup !` }); }
      if (M.flinch && first && foe.hp > 0 && this.rand() * 100 < M.flinch) this.sides[j].vol.flinch = true;
      if (foe.hp <= 0) return;
    }
    // soin
    if (M.heal > 0) {
      if (me.hp >= maxHp(me)) ev.push({ t: 'msg', text: `Les PV de ${this.name(i)} sont au max !` });
      else { me.hp = Math.min(maxHp(me), me.hp + Math.floor(maxHp(me) * M.heal / 100)); ev.push({ t: 'heal', side: i, hp: me.hp, text: `${this.name(i)} récupère des PV !` }); }
    }
    // altération d'état
    let did = !!M.pow || M.heal > 0;
    if (M.ail && foe.hp > 0 && this.rand() * 100 < (M.ailP || 100)) { did = this.inflict(j, M.ail, ev, !M.pow) || did; if (!M.pow) did = true; }
    // statistiques
    if (M.stats && this.rand() * 100 < (M.statP || 100)) {
      const tgt = M.self ? i : j;
      if (this.act(tgt).hp > 0) for (const [k, c] of M.stats) {
        if (!k || !(k in this.sides[tgt].vol.st)) continue;
        const st = this.sides[tgt].vol.st, old = st[k]; st[k] = Math.max(-6, Math.min(6, old + c)); did = true;
        const nm = this.name(tgt);
        ev.push({ t: 'stat', side: tgt, stat: k, n: c, text: st[k] === old ? `${STAT_NAME[k][0].toUpperCase() + STAT_NAME[k].slice(1)} de ${nm} ne peut plus ${c > 0 ? 'monter' : 'baisser'} !` : `${STAT_NAME[k][0].toUpperCase() + STAT_NAME[k].slice(1)} de ${nm} ${c > 0 ? (c > 1 ? 'augmente beaucoup' : 'augmente') : (c < -1 ? 'baisse beaucoup' : 'baisse')} !` });
      }
    }
    if (!did && !M.pow) ev.push({ t: 'msg', text: 'Mais rien ne se passe !' });
  }
  inflict(j, ail, ev, verbose) {
    const m = this.act(j), nm = this.name(j);
    if (ail === 'CNF') { if (this.sides[j].vol.cnf > 0) { if (verbose) ev.push({ t: 'msg', text: `${nm} est déjà confus !` }); return false; } this.sides[j].vol.cnf = 2 + Math.floor(this.rand() * 4); ev.push({ t: 'msg', text: `${nm} devient confus !` }); return true; }
    if (m.status) { if (verbose) ev.push({ t: 'msg', text: `Mais cela échoue !` }); return false; }
    const immune = (ail === 'BRN' && m.types.includes('Feu')) || (ail === 'PSN' && (m.types.includes('Poison') || m.types.includes('Acier'))) || (ail === 'PAR' && m.types.includes('Électrik')) || (ail === 'GEL' && m.types.includes('Glace'));
    if (immune) { if (verbose) ev.push({ t: 'msg', text: `Ça n'affecte pas ${nm}…` }); return false; }
    m.status = ail; if (ail === 'SLP') this.sides[j].vol.sleep = 1 + Math.floor(this.rand() * 3);
    const TXT = { BRN: 'est brûlé', PSN: 'est empoisonné', PAR: 'est paralysé ! Il aura du mal à attaquer', SLP: "s'endort", GEL: 'est gelé' };
    ev.push({ t: 'status', side: j, status: ail, text: `${nm} ${TXT[ail]} !` }); return true;
  }
  damage(i, j, M) {
    const me = this.act(i), foe = this.act(j);
    if (M.fixed) { const d = M.fixed === 'lvl' ? me.level : M.fixed === 'half' ? Math.max(1, Math.floor(foe.hp / 2)) : M.fixed; return { dmg: d, eff: 1, crit: false }; }
    const phys = M.cat === 'phy';
    let A = this.stat(i, phys ? 'atk' : 'spa'), D = this.stat(j, phys ? 'def' : 'spd');
    const critP = [1 / 24, 1 / 8, 1 / 2, 1][Math.min(3, M.crit || 0)], crit = i !== j && this.rand() < critP;
    if (crit) { A = Math.max(A, calcStats(me)[phys ? 'atk' : 'spa']); D = Math.min(D, calcStats(foe)[phys ? 'def' : 'spd']); }
    let d = Math.floor(Math.floor(Math.floor(2 * me.level / 5 + 2) * M.pow * A / D) / 50) + 2;
    const eff = M.type === '???' ? 1 : typeEff(M.type, foe.types);
    d *= (me.types.includes(M.type) ? 1.5 : 1) * eff * (crit ? 1.5 : 1) * (0.85 + this.rand() * 0.15) * (phys && me.status === 'BRN' ? 0.5 : 1);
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
