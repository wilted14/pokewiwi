/* =====================================================================
   TROUVER UN POKÉMON : recherche, filtres, tri et épinglage
   Une barre réutilisable (écran Équipe, sac, comptoir de rachat) :
   · un champ de recherche « intelligent » : nom, surnom, espèce, type, lieu de capture,
     #25 (n° Pokédex), niv>30 / niv<10 / 20-40, shiny, ❤, alpha, légendaire, 📌, K.O., ♂ / ♀,
     un « - » devant un mot l'exclut (-feu) ; tous les mots doivent correspondre ;
   · des puces de type colorées (avec le nombre de Pokémon de chaque type) ;
   · des filtres rapides : ❤️ Favoris, ✨ Chromatiques, 📌 Épinglés, ⭐ Rares ;
   · un tri (niveau, récents, n° Pokédex, nom, puissance…) mémorisé ;
   · les Pokémon ÉPINGLÉS (m.pin = date de l'épinglage) passent toujours en tête.
   Raccourcis : « / » ou Ctrl+F pour chercher, Entrée = le premier résultat, Échap = effacer.
   ===================================================================== */
import { DEX, TYPE_INFO, calcStats } from './combat.js';

const TYPES = Object.keys(TYPE_INFO);
export const norm = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ️]/g, '').toLowerCase().trim();
const TYPE_N = TYPES.map(t => [t, norm(t)]);
const dexNum = m => (DEX[m.dex] && DEX[m.dex].num) || m.dex;
const typesOf = m => (DEX[m.dex] && DEX[m.dex].types) || m.types || [];
const power = m => { try { const s = calcStats(m); return s.pv + s.atk + s.def + s.spa + s.spd + s.spe; } catch (e) { return m.level * 6; } };

/* les mots-clés reconnus dans la recherche */
const FLAG_WORDS = [
  [['shiny', 'chromatique', 'chromatiques', 'chroma', 'brillant', '✨'], m => !!m.shiny],
  [['fav', 'favori', 'favoris', 'favorite', 'coeur', '❤', '♥'], m => !!m.fav],
  [['alpha', 'alphas'], m => !!m.alpha],
  [['legendaire', 'legendaires', 'legend', 'leg'], m => !!m.legend],
  [['epingle', 'epingles', 'pin', 'pins', '📌'], m => !!m.pin],
  [['ko', 'k.o.', 'k.o'], m => m.hp != null && m.hp <= 0],
  [['male', 'males', '♂'], m => m.gender === 'M'],
  [['femelle', 'femelles', '♀'], m => m.gender === 'F'],
];
const FLAG_MAP = new Map(); for (const [ws, f] of FLAG_WORDS) for (const w of ws) FLAG_MAP.set(norm(w), f);
const CMP = { '>': (a, b) => a > b, '<': (a, b) => a < b, '>=': (a, b) => a >= b, '<=': (a, b) => a <= b, '=': (a, b) => a === b };

/** un mot de la recherche → un test sur un Pokémon */
function tokenTest(tok) {
  let neg = false;
  if (tok.length > 1 && (tok[0] === '-' || tok[0] === '!')) { neg = true; tok = tok.slice(1); }
  let f = null, r;
  if ((r = /^#?(\d+)$/.exec(tok))) { const n = +r[1]; f = m => dexNum(m) === n || m.dex === n; }
  else if ((r = /^(?:niv|niveau|nv|lv|lvl|n)?(>=|<=|>|<|=)(\d+)$/.exec(tok))) { const op = CMP[r[1]], n = +r[2]; f = m => op(m.level, n); }
  else if ((r = /^(?:niv|niveau|nv|lv|lvl)(\d+)$/.exec(tok))) { const n = +r[1]; f = m => m.level === n; }
  else if ((r = /^(?:niv|niveau|nv|lv|lvl)?(\d+)-(\d+)$/.exec(tok))) { const a = Math.min(+r[1], +r[2]), b = Math.max(+r[1], +r[2]); f = m => m.level >= a && m.level <= b; }
  else if (FLAG_MAP.has(tok)) f = FLAG_MAP.get(tok);
  else {
    const tps = TYPE_N.filter(([, n]) => n === tok || (tok.length >= 3 && n.startsWith(tok))).map(([t]) => t);
    f = m => {
      if (tps.length && typesOf(m).some(t => tps.includes(t))) return true;
      const sp = DEX[m.dex];
      return norm(m.name).includes(tok) || norm(m.nick).includes(tok) || (sp && norm(sp.name).includes(tok)) || norm(m.island).includes(tok);
    };
  }
  return neg ? m => !f(m) : f;
}
/** la recherche entière → un test (tous les mots doivent correspondre) */
export function searchTest(q) {
  const s = norm(q).replace(/\s*(>=|<=|>|<|=)\s*/g, '$1');
  const toks = s.split(/[\s,;]+/).filter(Boolean);
  if (!toks.length) return null;
  const tests = toks.map(tokenTest);
  return m => tests.every(t => t(m));
}

const QUICK = [
  ['fav', '❤️ Favoris', m => !!m.fav],
  ['shiny', '✨ Chromatiques', m => !!m.shiny],
  ['pin', '📌 Épinglés', m => !!m.pin],
  ['rare', '⭐ Rares', m => !!(m.legend || m.alpha || m.rarity === 'r')],
];
const SORTS = {
  level: ['Niveau ↓', (a, b) => b.level - a.level],
  recent: ['Plus récents', (a, b) => (b.date || 0) - (a.date || 0) || (b.uid || 0) - (a.uid || 0)],
  old: ['Plus anciens', (a, b) => (a.date || 0) - (b.date || 0) || (a.uid || 0) - (b.uid || 0)],
  dex: ['N° Pokédex', (a, b) => dexNum(a) - dexNum(b) || b.level - a.level],
  name: ['Nom A → Z', (a, b) => a.name.localeCompare(b.name, 'fr')],
  power: ['Plus puissants', null],   // (calculé avec un cache)
  value: ['Plus chers', null],
};

/** épingler / désépingler un Pokémon (il passe en tête de toutes les listes) */
export function togglePin(m) { if (m.pin) delete m.pin; else m.pin = Date.now(); return !!m.pin; }
/** petit bouton 📌 pour une carte */
export function pinButton(m, cls, after) {
  const b = document.createElement('button'); b.type = 'button';
  b.className = cls + (m.pin ? ' on' : ''); b.textContent = '📌';
  b.title = m.pin ? 'Épinglé en tête de liste (clique pour le désépingler)' : 'Épingler en tête de liste';
  b.addEventListener('pointerdown', e => e.stopPropagation());
  b.addEventListener('click', e => { e.stopPropagation(); const on = togglePin(m); after && after(on); });
  return b;
}

const ALL = [];
/**
 * crée une barre de recherche.
 * opts : id (mémorise le tri), sorts (liste de clés de SORTS), def (tri par défaut), onChange() (redessiner),
 *        onEnter(m) (Entrée : premier résultat), valueOf(m) (pour le tri « Plus chers »)
 */
export function createFinder(opts) {
  const key = 'pokewiwi_tri_' + opts.id, sorts = opts.sorts || ['level', 'recent', 'dex', 'name', 'power'];
  let saved = null; try { saved = localStorage.getItem(key); } catch (e) { /* rien */ }
  const st = { q: '', types: new Set(), quick: new Set(), sort: sorts.includes(saved) ? saved : (opts.def || sorts[0]) };
  const mk = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };
  const bar = mk('div', 'fdr'), row = mk('div', 'fdr-row'), box = mk('label', 'fdr-search'), inp = mk('input'), clr = mk('button', 'fdr-clear', '✕');
  inp.type = 'search'; inp.spellcheck = false; inp.autocomplete = 'off';
  inp.placeholder = 'Chercher : nom, type, #25, niv>30, shiny, ❤…   ( touche / )';
  inp.title = 'Exemples :\n• « pika » → Pikachu\n• « feu » ou « eau vol » → par type\n• « #150 » → n° du Pokédex\n• « niv>40 », « niv<10 », « 20-30 » → par niveau\n• « shiny », « ❤ », « alpha », « légendaire », « 📌 », « ko », « ♀ »\n• « -feu » → tout sauf Feu\nEntrée : ouvrir le premier résultat · Échap : effacer';
  clr.type = 'button'; clr.title = 'Effacer la recherche et les filtres';
  box.append(mk('span', 'fdr-ico', '🔍'), inp, clr);
  const quick = mk('div', 'fdr-quick'), count = mk('span', 'fdr-count'), sel = mk('select', 'sel-sort fdr-sort');
  for (const k of sorts) { const o = mk('option', '', SORTS[k][0]); o.value = k; sel.appendChild(o); }
  sel.value = st.sort; sel.title = 'Trier la liste (les Pokémon épinglés 📌 restent en tête)';
  row.append(box, quick, count, sel);
  const types = mk('div', 'fdr-types'), empty = mk('div', 'fdr-empty');
  bar.append(row, types);
  const F = { bar, st, shown: [], input: inp };
  const change = () => {
    const had = document.activeElement === inp, pos = inp.selectionStart;
    opts.onChange();
    if (had && document.activeElement !== inp && bar.isConnected) { inp.focus(); try { inp.setSelectionRange(pos, pos); } catch (e) { /* rien */ } }
  };
  F.reset = () => { st.q = ''; inp.value = ''; st.types.clear(); st.quick.clear(); };
  inp.addEventListener('input', () => { st.q = inp.value; change(); });
  inp.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'Enter') { e.preventDefault(); if (F.shown[0] && opts.onEnter) opts.onEnter(F.shown[0]); }
    else if (e.key === 'Escape') { e.preventDefault(); if (inp.value) { inp.value = ''; st.q = ''; change(); } else inp.blur(); }
  });
  clr.addEventListener('click', e => { e.preventDefault(); F.reset(); change(); inp.focus(); });
  sel.addEventListener('change', () => { st.sort = sel.value; try { localStorage.setItem(key, st.sort); } catch (e) { /* rien */ } change(); });
  sel.addEventListener('keydown', e => e.stopPropagation());
  /** filtre et trie la liste, met la barre à jour ; renvoie la liste à afficher */
  F.apply = all => {
    const t = searchTest(st.q), qs = QUICK.filter(([k]) => st.quick.has(k));
    const pass = m => (!t || t(m)) && qs.every(([, , f]) => f(m)) && (!st.types.size || typesOf(m).some(x => st.types.has(x)));
    const out = all.filter(pass);
    let cmp = SORTS[st.sort] && SORTS[st.sort][1];
    if (st.sort === 'power') { const c = new Map(); const pw = m => { if (!c.has(m)) c.set(m, power(m)); return c.get(m); }; cmp = (a, b) => pw(b) - pw(a); }
    if (st.sort === 'value') cmp = (a, b) => (opts.valueOf ? opts.valueOf(b) - opts.valueOf(a) : 0);
    out.sort((a, b) => (b.pin || 0) - (a.pin || 0) || (cmp ? cmp(a, b) : 0) || b.level - a.level);
    F.shown = out;
    // filtres rapides (avec leur nombre ; cachés quand il n'y en a aucun)
    quick.innerHTML = '';
    for (const [k, label, f] of QUICK) {
      const n = all.filter(f).length; if (!n && !st.quick.has(k)) continue;
      const b = mk('button', 'chip fdr-q' + (st.quick.has(k) ? ' on' : '')); b.type = 'button'; b.append(label + ' ', mk('i', '', n));
      b.addEventListener('click', () => { st.quick.has(k) ? st.quick.delete(k) : st.quick.add(k); change(); });
      quick.appendChild(b);
    }
    // puces de type : seulement les types présents, dans l'ordre officiel
    types.innerHTML = '';
    const cnt = new Map(); for (const m of all) for (const x of typesOf(m)) cnt.set(x, (cnt.get(x) || 0) + 1);
    for (const tp of TYPES) {
      const n = cnt.get(tp) || 0; if (!n && !st.types.has(tp)) continue;
      const [col, emo] = TYPE_INFO[tp], b = mk('button', 'fdr-type' + (st.types.has(tp) ? ' on' : '')); b.type = 'button';
      b.style.setProperty('--tc', col); b.append(`${emo} ${tp} `, mk('i', '', n));
      b.title = st.types.has(tp) ? `Enlever le filtre ${tp}` : `Montrer seulement les Pokémon de type ${tp} (plusieurs types possibles)`;
      b.addEventListener('click', () => { st.types.has(tp) ? st.types.delete(tp) : st.types.add(tp); change(); });
      types.appendChild(b);
    }
    types.classList.toggle('hidden', all.length < 2);
    const filtering = !!(t || qs.length || st.types.size);
    count.textContent = filtering ? `${out.length} / ${all.length}` : `${all.length} Pokémon`;
    count.classList.toggle('on', filtering);
    clr.classList.toggle('hidden', !filtering);
    F.filtering = filtering;
    return out;
  };
  /** message « aucun résultat » avec un bouton pour tout effacer */
  F.emptyNote = () => {
    empty.innerHTML = ''; empty.append(mk('span', '', 'Aucun Pokémon ne correspond à ta recherche. '));
    const b = mk('button', 'btn small', 'Tout afficher'); b.type = 'button'; b.addEventListener('click', () => { F.reset(); change(); }); empty.appendChild(b);
    return empty;
  };
  ALL.push(F);
  return F;
}

// « / » ou Ctrl+F : aller dans la recherche de la liste ouverte
addEventListener('keydown', e => {
  const t = e.target; if (t && t.matches && t.matches('input,textarea,select')) return;
  if (!(e.key === '/' || ((e.ctrlKey || e.metaKey) && e.code === 'KeyF'))) return;
  const F = ALL.filter(f => f.bar.isConnected && f.bar.offsetParent).pop(); if (!F) return;
  e.preventDefault(); e.stopImmediatePropagation(); F.input.focus(); F.input.select();
}, true);
