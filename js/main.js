/* =====================================================================
   L'ARCHIPEL DES CADEAUX — logique du jeu
   Boucle : port → navigation → îles (captures + objets) → retour au port pour vendre et acheter
   ===================================================================== */
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { renderer, skipHiddenMatrices, GPU, perfHelp, lowerRes } from './core.js';
import { setVillageStyle } from './village.js';
import { FEEL, shake, timeScale, unshakeCamera, shakeCamera, dust, squash, updateFeel } from './feel.js';
import { THREE, scene, camera, composer, canvas, G, TAU, clamp, lerp, lerpAngle, updateSky, setQuality, onResize, waveH, softTex, monImg, monArt, roundRect , addGradePass, sky, water, seabed } from './core.js';
import { buildWorld, updateWorld, islandHeight, terrainHeightAt, shoreDistance, boatColliders, chests, refreshChests, PORT_SLOTS, PORT } from './world.js';
import { createShip, buildShipParts, poseShip, buildTrainer, seatTrainer, unseatTrainer, disposeTrainer, ART } from './ship.js';
import { BOAT_STYLES, STYLE_UI, loadBoatStyle } from './bateaux.js';
import { wilds, populateIsland, refreshAllLegends, resetWilds, updateWilds, nearestWild, catchChance, animateThrow, runAnims, fleeWild, captureDone, scheduleRespawn, sparkle } from './wild.js';
import { buildPort, updatePort, nearestVendor, VENDORS, restylePort } from './port.js';
import { stockIsland, updatePickups, nearestPickup, takePickup, resetPickups } from './items.js';
import { makeBall } from './balls3d.js';
import { updateStyle, buildClouds, GradeShader } from './style.js';
import { updateAir } from './air.js';
import { updatePostfx, focusOn, CINE } from './postfx.js';
import { BRUME, brumeLanding, RZ, RZ_OLD } from './aventure.js';
import { snowPrint, snowSink } from './neige.js';
import { CEL } from './celeste.js';
import { celesteResume, ADV, REGION, groundKind, buildRegion, spawnNPCs, updateAdventure, advPrompt, advInteract, startPosition, introScene, healPlaceName, healSpot, placeStart, placeHeal, restoreRoom } from './aventure.js';
import { makeChar } from './persos.js';
import { floorAt } from './sol.js';
import { updateCompanion, toggleCompanion, companionStatus } from './compagnon.js';
import { maxHp as calcMaxHp, TYPE_INFO, STATUS_NAME, expProgress, MOVES } from './combat.js';
import { DLG, dialogKey } from './dialogue.js';
import { openWorldMap, preloadMap } from './carte.js';
import { MER, destinations, setCourse, clearCourse, currentAt, updateMer, onCapButton } from './mer.js';
import { loadFrames, withFx, plateHTML } from './hud-types.js';
import { openRelearn, askLearn } from './combat-ui.js';
import { initCombat, startBattle, battleKey, battleCamera, updateBattle, renderHudTeam, openTeam, openDex, prepPlayer, healAll, teamOf, inTeam, toggleTeam, HEAL_SHOP } from './combat-ui.js';
import { monValue, fmt, STARS, RARITY_NAME, SIZE, rankOf, ballById } from './economy.js';
import { createFinder, pinButton } from './tri-pokemon.js';
import { Sound } from './audio.js';
import { actOf, HELD, boundFromDefault, ACTIONS, BIND, RESERVED, keyName, keyOf, setKey, resetKeys, refreshKeyLabels } from './touches.js';
import { CFG, ECO, ITEMS, LOTS, BALLS, ISLANDS, FIGUREHEADS, ACCESSORIES, HULL_PATTERNS, HULL_FINISHES, TRAINERS, LOOK_PARTS, STRAT_SHOP } from './config.js';
import { CT_CATS, ctInCat } from './cts.js';
import { ctCompatible } from './strategie.js';
import { badgeCount } from './regles.js';
import { BADGES as BADGE_LIST, badgeIcon } from './badges.js';
import { wiwidexProgress, checkWiwidex, hasCharmeWiwi, ligueBattue, celestesOuvertes, WIWI_GOAL, charmeImg, charmeAward } from './wiwidex.js';
import { genList, GEN_NAMES } from './wiwilieux.js';
import { DEX } from './data/pokedex.js';

window.__moduleLoaded = true;
const $ = id => document.getElementById(id);
const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

/* =====================================================================
   ÉTAT
   ===================================================================== */
window.playerShipConfig = null;
let dayNum = 1, prevHour = null;   // numéro du jour en cours · heure à l'image précédente (détection du lever du soleil)
let state = 'loading';            // loading | home | atelier | play
let playerCount = 1, curIdx = 0, editIdx = 0, editCfg = null, previewShip = null, pendingRebuild = false, atelierMode = 'new';
const players = [], visitors = [];
const cur = () => players[curIdx];
const ATELIER_POS = new THREE.Vector3(0, 0, -30);
const PIER_Y = 2.05;
camera.position.set(-6, 15, 4);
const controls = new OrbitControls(camera, canvas);
controls.target.set(ATELIER_POS.x, 6, ATELIER_POS.z); controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.minDistance = 12; controls.maxDistance = 70; controls.maxPolarAngle = 1.47; controls.enablePan = false; controls.autoRotate = true; controls.autoRotateSpeed = 0.7;

const DEFAULT_NAMES = ['Sacha', 'Ondine', 'Pierre', 'Flora'];
const DEFAULT_SHIPS = ['Le Fulgurant', "L'Écume Bleue", 'Le Roc Vaillant', 'La Fleur des Mers'];
const LOOKS = [
  { hull: '#c0392b', trim: '#ffcb05', deck: '#c8a06a', sail: '#ffffff', ball: 'pokeball', fig: 'pikachu', pat: 'eclairs' },
  { hull: '#2a75bb', trim: '#ffffff', deck: '#e8d3a9', sail: '#eaf6ff', ball: 'scubaball', fig: 'lokhlass', pat: 'vagues' },
  { hull: '#1f2937', trim: '#ffcb05', deck: '#8b5a2b', sail: '#fff3d6', ball: 'hyperball', fig: 'dracaufeu', pat: 'flammes' },
  { hull: '#27ae60', trim: '#ffffff', deck: '#f5e6c8', sail: '#fff0f6', ball: 'loveball', fig: 'evoli', pat: 'etoiles' },
];
const PRESETS = {
  hull: ['#c0392b', '#2a75bb', '#27ae60', '#f39c12', '#8e44ad', '#1f2937', '#ffffff', '#e84393', '#0f766e', '#7c2d12'],
  trim: ['#ffcb05', '#ffffff', '#1f2a44', '#e3350d', '#3ecf8e', '#c9a24a', '#ff8af0', '#5ad1ff'],
  deck: ['#c8a06a', '#8b5a2b', '#e8d3a9', '#5d4037', '#9aa5b1', '#2d3436', '#f5e6c8', '#a0522d'],
  sail: ['#ffffff', '#fff3d6', '#ffcb05', '#e3350d', '#2a75bb', '#1f2937', '#a3e4d7', '#f8c8dc', '#c39bd3', '#eaf6ff'],
};
const DEFAULT_TRAINERS = ['pokeball', 'urban', 'explorer', 'scout'];
const OLD_TRAINER = { dresseur3d: 'pokeball', dresseuse3d: 'urban', modele3d: 'pokeball' };
const ACC_DEFAULT = { cannons: true, buoys: true, lights: true, bunting: false, barrels: true, wheel: true, plants: false, statue: false, wings: false, spyglass: false, lanterns: true, tires: true, oar: true };
function defaultCfg(i) {
  const L = LOOKS[i % 4];
  return {
    style: 'classique', pseudo: DEFAULT_NAMES[i % 4], shipName: DEFAULT_SHIPS[i % 4], trainer: DEFAULT_TRAINERS[i % 4], hullColor: L.hull, trimColor: L.trim, deckColor: L.deck, sailColor: L.sail,
    hullPattern: L.pat, hullFinish: 'laque', masts: 1, sailArt: { kind: 'ball', id: L.ball }, flag: { kind: 'couleur' }, figurehead: L.fig, accessories: { ...ACC_DEFAULT }, look: {},
  };
}
const HEX = /^#[0-9a-fA-F]{6}$/;
function validArt(a, allowColor) {
  if (!a || typeof a !== 'object') return null;
  if (a.kind === 'uni' || (allowColor && a.kind === 'couleur')) return { kind: a.kind };
  if (ART[a.kind] && ART[a.kind].some(x => x.id === a.id)) return { kind: a.kind, id: a.id };
  return null;
}
function validLook(l) { const out = {}; if (!l || typeof l !== 'object') return out; for (const [k] of LOOK_PARTS) if (HEX.test(l[k])) out[k] = l[k]; if (l.noHat) out.noHat = true; return out; }
function normalizeCfg(o, i = 0) {
  const d = defaultCfg(i), s = (v, n, def) => (typeof v === 'string' && v.trim()) ? v.trim().slice(0, n) : def;
  const c = {
    style: BOAT_STYLES.some(b => b[0] === o.style) ? o.style : 'classique',
    pseudo: s(o.pseudo, 18, d.pseudo), shipName: s(o.shipName, 24, d.shipName),
    trainer: TRAINERS.some(t => t.id === (OLD_TRAINER[o.trainer] || o.trainer)) ? (OLD_TRAINER[o.trainer] || o.trainer) : d.trainer,
    look: validLook(o.look),
    hullColor: HEX.test(o.hullColor) ? o.hullColor : d.hullColor, trimColor: HEX.test(o.trimColor) ? o.trimColor : d.trimColor,
    deckColor: HEX.test(o.deckColor) ? o.deckColor : d.deckColor, sailColor: HEX.test(o.sailColor) ? o.sailColor : d.sailColor,
    hullPattern: HULL_PATTERNS.some(p => p[0] === o.hullPattern) ? o.hullPattern : d.hullPattern,
    hullFinish: HULL_FINISHES.some(p => p[0] === o.hullFinish) ? o.hullFinish : d.hullFinish,
    masts: o.masts === 2 ? 2 : 1,
    sailArt: validArt(o.sailArt) || (['pokeball', 'superball', 'hyperball'].includes(o.motif) ? { kind: 'ball', id: o.motif } : o.motif === 'uni' ? { kind: 'uni' } : d.sailArt),
    flag: validArt(o.flag, true) || d.flag,
    figurehead: FIGUREHEADS.some(f => f[0] === o.figurehead) ? o.figurehead : d.figurehead,
    accessories: { ...ACC_DEFAULT },
  };
  for (const [k] of ACCESSORIES) if (o.accessories && k in o.accessories) c.accessories[k] = !!o.accessories[k];
  c.sailArt2 = c.sailArt;
  return c;
}

/* ---------- Codes de partage ---------- */
const b64e = s => { const bytes = new TextEncoder().encode(s); let bin = ''; bytes.forEach(b => bin += String.fromCharCode(b)); return btoa(bin); };
const b64d = s => new TextDecoder().decode(Uint8Array.from(atob(s), c => c.charCodeAt(0)));
function encodeCfg(c) { const { sailArt2, ...rest } = c; return 'PKB2-' + b64e(JSON.stringify(rest)); }
function decodeCfg(code) {
  let s = (code || '').trim().replace(/\s+/g, '');
  if (s.startsWith('PKB2-')) return normalizeCfg(JSON.parse(b64d(s.slice(5))));
  if (s.startsWith('PKB1-')) s = s.slice(5);
  const o = JSON.parse(b64d(s));
  if (!HEX.test(o.h)) throw new Error('code invalide');
  return normalizeCfg({ pseudo: o.p, shipName: o.n, hullColor: o.h, deckColor: o.d, sailColor: o.s, motif: o.m, figurehead: o.f, accessories: { cannons: o.a?.[0], buoys: o.a?.[1] } });
}

/* ---------- Lots (mémorisés dans le navigateur) ---------- */
const LOT_KEY = 'archipel-lots-v1';
function lotWins() { try { return JSON.parse(localStorage.getItem(LOT_KEY) || '[]'); } catch { return []; } }
function saveWins(w) { try { localStorage.setItem(LOT_KEY, JSON.stringify(w)); } catch { } }
const winsOf = id => lotWins().filter(w => w.lot === id).length;
const lotLeft = l => l.stock === Infinity ? Infinity : Math.max(0, l.stock - winsOf(l.id));

/* ---------- Sauvegarde ---------- */
const SAVE_KEY = 'archipel-save-v1';
function serializePlayer(p) {
  return { cfg: p.cfg, money: p.money, xp: p.xp, balls: p.balls, mons: p.mons, items: p.items, found: [...p.inventory], owned: [...p.giftsOwned], team: p.team, seen: [...p.dexSeen], caught: [...p.dexCaught], teamInit: p.teamInit, today: [...p.giftsToday], legToday: [...p.legendsToday], lots: p.lots, visited: [...p.visited], uid: p.uid };
}
let saveTimer = 0;
/* ---------- sauvegardes de l'aventure : 3 emplacements, copie de secours, version ----------
   · l'emplacement 1 garde l'ancienne clé : les parties déjà commencées sont retrouvées telles quelles ;
   · chaque sauvegarde porte un numéro de version ; les anciennes sont mises à niveau, les plus récentes refusées ;
   · on n'écrit jamais un état incomplet, et une copie de secours (.bak) est gardée (au plus toutes les 10 min) ;
   · si la sauvegarde est illisible, la copie de secours est chargée. */
const ADV_KEY = 'pokewiwi-aventure-v1', SLOT_KEYS = [ADV_KEY, 'pokewiwi-aventure-s2', 'pokewiwi-aventure-s3'], SLOT_SEL = 'pokewiwi-slot', ADV_SAVE_V = 2;
let slot = (() => { try { const n = parseInt(localStorage.getItem(SLOT_SEL), 10); return n >= 0 && n < SLOT_KEYS.length ? n : 0; } catch { return 0; } })();
const ADV_MIGRATIONS = {
  1: s => { s.adv = s.adv || {}; s.look = s.look || {}; s.player.balls = s.player.balls || {}; return s; },   // v1 → v2 : champs garantis
};
function validAdv(s) { const pl = s && s.player; return !!(pl && pl.cfg && Array.isArray(pl.mons) && s.look && typeof s.look === 'object'); }
/** Lit une sauvegarde : un objet prêt à charger, ou 'newer' / 'bad' / null (vide). */
function parseAdv(raw) {
  if (!raw) return null;
  let s; try { s = JSON.parse(raw); } catch { return 'bad'; }
  if (!s || typeof s !== 'object' || !s.player) return 'bad';
  let v = Number(s.v) || 1;
  if (v > ADV_SAVE_V) return 'newer';
  try { while (v < ADV_SAVE_V) { s = ADV_MIGRATIONS[v](s); v++; s.v = v; } } catch { return 'bad'; }
  if (!validAdv(s)) return 'bad';
  if (!Array.isArray(s.tpos) || s.tpos.length !== 3 || !s.tpos.every(Number.isFinite)) { s.tpos = [0, 0, 0]; s.badPos = true; }   // position perdue : retour à la maison
  return s;
}
function readAdvSave(i = slot, loud = false) {
  let raw = null, bak = null; try { raw = localStorage.getItem(SLOT_KEYS[i]); bak = localStorage.getItem(SLOT_KEYS[i] + '.bak'); } catch { }
  const s = parseAdv(raw); if (s && typeof s === 'object') return s;
  if (s === 'newer') { if (loud) toast('⚠️ Cette sauvegarde vient d’une version plus récente du jeu : elle n’est pas chargée.', 5000); return null; }
  const b = parseAdv(bak); if (b && typeof b === 'object') { if (loud && s === 'bad') setTimeout(() => toast('🛟 La sauvegarde était abîmée : la copie de secours a été chargée.', 5000), 3200); return b; }
  return null;
}
let bakAt = 0, saveWarned = false;
function writeAdv(data) {
  const k = SLOT_KEYS[slot];
  try {
    const json = JSON.stringify(data);
    if (!validAdv(JSON.parse(json)) || !data.tpos.every(Number.isFinite)) { console.warn('Sauvegarde ignorée : état incomplet'); return; }   // ne jamais remplacer une bonne sauvegarde par un état cassé
    const now = Date.now();
    if (now - bakAt > 10 * 60e3) { const old = localStorage.getItem(k); if (old && typeof parseAdv(old) === 'object') localStorage.setItem(k + '.bak', old); bakAt = now; }
    localStorage.setItem(k, json); localStorage.setItem(SLOT_SEL, String(slot));
  } catch (e) {
    console.warn('Sauvegarde impossible', e);
    if (!saveWarned) { saveWarned = true; toast('⚠️ Sauvegarde impossible : l’espace de stockage du navigateur est plein.', 5000); }
  }
}
/** Nouvelle partie : un emplacement libre si l'actuel est pris ; sinon on demande avant de remplacer. */
/** Emplacement vraiment libre : rien d'écrit (une sauvegarde illisible ou plus récente n'est jamais écrasée sans le demander). */
function slotFree(i) { try { return !localStorage.getItem(SLOT_KEYS[i]) && !readAdvSave(i); } catch { return false; } }
function pickNewSlot() {
  if (slotFree(slot)) return true;
  const free = SLOT_KEYS.findIndex((_, i) => slotFree(i));
  if (free >= 0) { slot = free; bakAt = 0; setTimeout(() => toast(`💾 Nouvelle aventure dans l’emplacement ${free + 1} : ta partie précédente reste sauvegardée.`, 4500), 900); return true; }
  return confirm(`Les ${SLOT_KEYS.length} emplacements sont pleins. Remplacer l’aventure de l’emplacement ${slot + 1} ?`);
}
function slotSummary(s) { return `${s.player.cfg.pseudo} · ${(s.adv.badges || []).length} badge(s) · ${s.player.mons.length} Pokémon · ${new Date(s.date).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })}`; }
function openSlots() {
  const box = $('slotList'); box.innerHTML = '';
  SLOT_KEYS.forEach((_, i) => {
    const s = readAdvSave(i), odd = !s && !slotFree(i), row = el('div', 'slot-row' + (i === slot ? ' on' : ''));
    let raw = null; try { raw = localStorage.getItem(SLOT_KEYS[i]); } catch { }
    const oddTxt = parseAdv(raw) === 'newer' ? '⚠️ Sauvegarde d’une version plus récente du jeu' : '⚠️ Sauvegarde illisible';
    row.append(el('b', 'slot-num', String(i + 1)), el('span', 'slot-info', s ? slotSummary(s) : odd ? oddTxt : 'Emplacement vide'));
    const btns = el('div', 'slot-btns');
    const play = el('button', 'chip', s ? '▶ Jouer' : odd ? '✨ Remplacer' : '✨ Commencer');
    play.addEventListener('click', () => { if (odd && !confirm(`Remplacer la sauvegarde de l’emplacement ${i + 1} ?`)) return; slot = i; bakAt = 0; closeModal('slotModal'); if (s) titleGo('start', true); else titleGo('new', true); });
    btns.appendChild(play);
    if (s) {
      const nw = el('button', 'chip', '✨ Nouvelle'); nw.addEventListener('click', () => { if (!confirm(`Remplacer l’aventure de l’emplacement ${i + 1} (${s.player.cfg.pseudo}) ?`)) return; slot = i; bakAt = 0; closeModal('slotModal'); titleGo('new', true); });
      const del = el('button', 'chip', '🗑️'); del.title = 'Effacer';
      del.addEventListener('click', () => { if (!confirm(`Effacer l’aventure de l’emplacement ${i + 1} (${s.player.cfg.pseudo}) ? Une copie de secours est gardée jusqu’à la prochaine partie dans cet emplacement.`)) return; try { localStorage.setItem(SLOT_KEYS[i] + '.bak', localStorage.getItem(SLOT_KEYS[i])); localStorage.removeItem(SLOT_KEYS[i]); } catch { } openSlots(); renderHomeSave(); });
      const ex = el('button', 'chip', '📤 Exporter'); ex.title = 'Enregistrer cette aventure dans un fichier'; ex.addEventListener('click', () => exportSlot(i));
      btns.append(nw, ex, del);
    } else {
      const im = el('button', 'chip', '📥 Importer'); im.title = 'Charger une aventure depuis un fichier exporté'; im.addEventListener('click', () => importSlot(i));
      btns.appendChild(im);
    }
    row.appendChild(btns); box.appendChild(row);
  });
  $('slotImport').onclick = () => importSlot();
  openModal('slotModal');
}
/* Exporter / importer une aventure : un fichier que le joueur garde (copie de secours, autre PC, autre navigateur,
   passage du site à la version téléchargée). Le fichier contient la sauvegarde telle qu'elle est rangée dans le navigateur. */
function exportSlot(i) {
  const s = readAdvSave(i); if (!s) { toast('⚠️ Rien à exporter dans cet emplacement.'); return; }
  delete s.badPos;
  const d = new Date(), p2 = n => String(n).padStart(2, '0');
  const nom = String(s.player.cfg.pseudo || '').normalize('NFD').replace(/[^A-Za-z0-9_-]+/g, '').slice(0, 24) || 'partie';
  const blob = new Blob([JSON.stringify({ jeu: 'PokeWiwi', type: 'sauvegarde-aventure', format: 1, date: d.toISOString(), save: s })], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `PokeWiwi-${nom}-${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}.json`;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  Sound.blip(); toast('📤 Aventure exportée : garde bien ce fichier, il sert à la retrouver ailleurs.', 4500);
}
// un fichier reçu de quelqu'un d'autre reste une donnée : on en retire les chevrons pour qu'aucun texte ne puisse devenir du HTML
const cleanSave = o => typeof o === 'string' ? o.replace(/[<>]/g, '') : Array.isArray(o) ? o.map(cleanSave)
  : o && typeof o === 'object' ? Object.fromEntries(Object.entries(o).map(([k, v]) => [k.replace(/[<>]/g, ''), cleanSave(v)])) : o;
/** Lit le texte d'un fichier : une aventure prête à ranger, ou 'newer' / 'bad' */
function readSaveFile(txt) {
  let o = null; try { o = JSON.parse(txt); } catch { return 'bad'; }
  const brut = o && typeof o === 'object' && o.jeu === 'PokeWiwi' && o.save ? o.save : o;   // fichier exporté, ou sauvegarde nue
  if (!brut || typeof brut !== 'object') return 'bad';
  const s = parseAdv(JSON.stringify(cleanSave(brut)));
  if (!s || typeof s !== 'object') return s === 'newer' ? 'newer' : 'bad';
  if (typeof s.player.cfg.pseudo !== 'string' || !s.adv || typeof s.adv !== 'object') return 'bad';
  delete s.badPos; return s;
}
/** Importe un fichier dans l'emplacement visé ; sans emplacement visé : le premier libre, sinon on demande lequel remplacer */
function importSlot(vise = -1) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.addEventListener('change', async () => {
    const f = inp.files && inp.files[0]; if (!f) return;
    if (f.size > 8e6) { toast('⚠️ Ce fichier est trop gros pour être une sauvegarde PokeWiwi.', 4500); return; }
    let txt = ''; try { txt = await f.text(); } catch { }
    const s = readSaveFile(txt);
    if (s === 'newer') { toast('⚠️ Cette sauvegarde vient d’une version plus récente du jeu : mets d’abord le jeu à jour.', 6000); return; }
    if (s === 'bad') { toast('⚠️ Ce fichier n’est pas une sauvegarde PokeWiwi.', 4500); return; }
    let i = vise;
    if (i < 0) i = SLOT_KEYS.findIndex((_, k) => slotFree(k));
    if (i < 0) {
      const r = prompt(`Les ${SLOT_KEYS.length} emplacements sont déjà pris.\nDans lequel mettre l’aventure de ${s.player.cfg.pseudo} ? Tape 1, 2 ou 3.\n\nElle remplacera l’aventure qui s’y trouve.`);
      if (r == null) return;
      i = parseInt(r, 10) - 1;
      if (!(i >= 0 && i < SLOT_KEYS.length)) { toast('⚠️ Importation annulée : il fallait taper 1, 2 ou 3.', 4500); return; }
    } else if (!slotFree(i) && !confirm(`Remplacer la sauvegarde de l’emplacement ${i + 1} par ce fichier ?`)) return;
    try { const old = localStorage.getItem(SLOT_KEYS[i]); if (old) localStorage.setItem(SLOT_KEYS[i] + '.bak', old); localStorage.setItem(SLOT_KEYS[i], JSON.stringify(s)); }
    catch { toast('⚠️ Importation impossible : l’espace de stockage du navigateur est plein.', 5000); return; }
    Sound.blip(); openSlots(); renderHomeSave(); if (readAdvSave()) $('tsNew').classList.remove('hidden');
    toast(`📥 Aventure de ${s.player.cfg.pseudo} importée dans l’emplacement ${i + 1}.`, 4500);
  });
  inp.click();
}
function saveGame(manual) {
  if (ADV.active) {
    // pas de sauvegarde automatique en aventure : seul le bouton « Sauvegarder » du menu enregistre la partie
    // (et la position exacte du joueur, où il réapparaîtra au prochain chargement)
    if (manual !== true) return;
    const p = cur(); if (!p || !p.adv) return;
    writeAdv(({ v: ADV_SAVE_V, slot, date: Date.now(), hour: G.hour, day: dayNum, player: serializePlayer(p), adv: p.adv, look: p.look, tpos: [p.tpos.x, p.tpos.y, p.tpos.z], tyaw: p.tyaw, rz: RZ, sea: (p.mode === 'boat' || isArchi(p.island)) ? { mode: p.mode, x: p.pos.x, z: p.pos.z, h: p.heading, isl: isArchi(p.island) ? p.island.id : null, anchor: p.anchor } : null, room: p.island && p.island.interior ? p.island.id : null }));
    return;
  }
  if (state !== 'play' && state !== 'atelier') return;
  if (!players.length) return;
  try { localStorage.setItem(SAVE_KEY, JSON.stringify({ v: 1, date: Date.now(), hour: G.hour, day: dayNum, players: players.map(serializePlayer), visitors: visitors.map(v => v.cfg) })); } catch (e) { console.warn('Sauvegarde impossible', e); }
}
function readSave() { try { const s = JSON.parse(localStorage.getItem(SAVE_KEY) || 'null'); return s && s.players && s.players.length ? s : null; } catch { return null; } }

/* =====================================================================
   OUTILS D'INTERFACE
   ===================================================================== */
let toastTimer = 0;
function toast(msg, ms = 2800) { const t = $('toast'); t.textContent = msg; t.classList.remove('hidden'); t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), ms); }
function addLog(msg, kind = '') {
  const e = el('div', 'logItem ' + kind, msg), log = $('log'); log.appendChild(e); while (log.children.length > 5) log.firstChild.remove();
  setTimeout(() => { e.style.transition = 'opacity 1s'; e.style.opacity = '0'; setTimeout(() => e.remove(), 1000); }, 20000);
}
const openModals = new Set();
const uiBlocked = () => openModals.size > 0 || !!enc || DLG.open || ADV.lock || state === 'create';
function openModal(id) { $(id).classList.remove('hidden'); openModals.add(id); if (document.pointerLockElement) document.exitPointerLock(); for (const k in keys) keys[k] = false; }
function closeModal(id) { if (id === 'optModal' && keyWait) keyWait.cancel(); $(id).classList.add('hidden'); openModals.delete(id); if (id === 'resultModal' && pendingLot) { const l = pendingLot; pendingLot = null; showLot(l); } }
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => closeModal(b.dataset.close)));
document.querySelectorAll('.modal-bg').forEach(bg => bg.addEventListener('pointerdown', e => { if (e.target === bg && bg.id !== 'lotModal') closeModal(bg.id); }));
function confetti(colors = ['#ffcb05', '#ff5fa2', '#7fd6ff', '#3ecf8e', '#d36bff', '#ffffff']) {
  const box = el('div', 'confetti'); document.body.appendChild(box);
  for (let i = 0; i < 160; i++) { const c = el('i'); c.style.left = Math.random() * 100 + 'vw'; c.style.background = colors[i % colors.length]; c.style.animationDuration = 2.2 + Math.random() * 2.5 + 's'; c.style.animationDelay = Math.random() * 0.8 + 's'; c.style.transform = `rotate(${Math.random() * 360}deg)`; box.appendChild(c); }
  setTimeout(() => box.remove(), 6000);
}
/* Étiquettes d'un Pokémon (shiny, alpha, taille, rareté) */
function monTags(m, box) {
  if (m.fav) box.appendChild(el('span', 'tag fav', '❤️ Favori'));
  if (m.shiny) box.appendChild(el('span', 'tag shiny', '✨ Shiny'));
  if (m.alpha) box.appendChild(el('span', 'tag alpha', 'α Alpha'));
  if (m.legend) box.appendChild(el('span', 'tag legend', '⭐ Légendaire'));
  if (m.sizeClass && m.sizeClass !== 'normal') box.appendChild(el('span', 'tag size', SIZE[m.sizeClass].label));
  box.appendChild(el('span', 'tag rar r-' + (m.legend ? 'legend' : m.rarity), `${STARS[m.legend ? 'legend' : m.rarity]} ${RARITY_NAME[m.legend ? 'legend' : m.rarity]}`));
}
function monImgEl(m, cls = 'mon') { const im = el('img', cls); im.src = monImg(m.dex, m.shiny); im.onerror = () => { im.onerror = null; im.src = monArt(m.dex, m.shiny); }; im.alt = m.name; im.loading = 'lazy'; return im; }

/* =====================================================================
   ACCUEIL
   ===================================================================== */
function renderHomeLots() {
  const box = $('homeLots'); box.innerHTML = ''; box.appendChild(el('h3', '', '🏆 Lots à gagner'));
  for (const l of LOTS) {
    const left = lotLeft(l), d = el('div', 'lot-mini' + (left === 0 ? ' out' : '')), im = el('img'); im.src = l.img; im.alt = l.name;
    d.append(im, el('span', 'stock', left === 0 ? 'Déjà gagné !' : left === Infinity ? 'Illimité' : `${left} à gagner`)); box.appendChild(d);
  }
}
function renderHomeSave() {
  const a = readAdvSave(); $('advContinueBox').classList.toggle('hidden', !a);
  if (a) $('advContinueInfo').textContent = `Emplacement ${slot + 1} · ${slotSummary(a)}`;
  renderHomeSaveOld();
}
function renderHomeSaveOld() {
  const s = readSave(), box = $('continueBox');
  box.classList.toggle('hidden', !s);
  if (!s) { $('startBtn').textContent = "Ouvrir l'atelier naval →"; return; }
  const p = s.players[0];
  $('continueInfo').textContent = `${s.players.map(x => x.cfg.pseudo).join(', ')} · ${fmt(p.money)} · ${p.mons.length} Pokémon · sauvegardé le ${new Date(s.date).toLocaleString('fr-FR')}`;
  $('startBtn').textContent = '✨ Nouvelle partie';
}
document.querySelectorAll('.count-btn').forEach(b => b.addEventListener('click', () => { playerCount = +b.dataset.n; document.querySelectorAll('.count-btn').forEach(x => x.classList.toggle('sel', x === b)); Sound.blip(); }));
function renderImportList() { const l = $('importList'); l.innerHTML = ''; visitors.forEach(v => l.appendChild(el('span', '', `🌐 ${v.cfg.pseudo} · ${v.cfg.shipName}`))); }
function addVisitor(cfg) {
  const k = visitors.length, ship = createShip(cfg, true);
  visitors.push({ cfg, ship, pos: new THREE.Vector3(-125 - (k % 4) * 26, 0, 4 + Math.floor(k / 4) * 30), heading: Math.PI + (Math.random() - 0.5) * 0.6 });
}
function tryImport(textId, msgId) {
  try {
    const cfg = decodeCfg($(textId).value); addVisitor(cfg); $(textId).value = '';
    $(msgId).textContent = `✅ Le navire de ${cfg.pseudo} a rejoint l'archipel !`; Sound.blip(); renderImportList();
    if (state === 'play') { addLog(`🌐 Le navire « ${cfg.shipName} » de ${cfg.pseudo} a jeté l'ancre près du port !`); saveGame(); }
  } catch (e) { $(msgId).textContent = "❌ Code invalide. Vérifie qu'il est complet."; }
}
$('homeImportBtn').addEventListener('click', () => tryImport('homeImport', 'homeImportMsg'));
$('startBtn').addEventListener('click', () => {
  if (readSave() && !confirm('Commencer une nouvelle partie ? La partie sauvegardée sera remplacée dès que tu joueras.')) return;
  Sound.init(); Sound.blip(); $('home').classList.add('hidden'); startAtelier(0);
});
$('continueBtn').addEventListener('click', () => { Sound.init(); Sound.blip(); $('home').classList.add('hidden'); loadGame(readSave()); });

/* =====================================================================
   ATELIER (création et chantier naval)
   ===================================================================== */
let artKind = 'ball', flagKind = 'couleur';
function swatchRow(key, field) {
  const row = $('sw-' + key);
  PRESETS[key].forEach(c => { const b = el('button', 'sw'); b.style.background = c; b.dataset.c = c; b.title = c; b.addEventListener('click', () => { editCfg[field] = c; changed(); }); row.appendChild(b); });
  const inp = el('input'); inp.type = 'color'; inp.title = 'Couleur personnalisée'; inp.addEventListener('input', () => { editCfg[field] = inp.value; refreshAtelierUI(); pendingRebuild = true; }); row.appendChild(inp);
}
function patternPreview(cv, id) {
  const g = cv.getContext('2d'), W = cv.width, H = cv.height; g.clearRect(0, 0, W, H);
  g.fillStyle = editCfg.hullColor; roundRect(g, 0, 0, W, H, 12); g.fill(); g.fillStyle = editCfg.trimColor; g.strokeStyle = editCfg.trimColor;
  if (id === 'bandes') { g.fillRect(0, H * 0.35, W, 8); g.fillRect(0, H * 0.55, W, 4); }
  if (id === 'vagues') { g.lineWidth = 6; g.beginPath(); for (let x = 0; x <= W; x += 3) g.lineTo(x, H * 0.45 + Math.sin(x / 8) * 5); g.stroke(); }
  if (id === 'flammes') { for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(W, H * 0.4 + i * 6); g.quadraticCurveTo(W * 0.4, H * 0.3 + i * 8, W * 0.1, H * 0.45 + i * 5); g.quadraticCurveTo(W * 0.5, H * 0.52, W, H * 0.6); g.fill(); } }
  if (id === 'eclairs') { g.lineWidth = 6; g.beginPath(); for (let x = 0, k = 0; x <= W; x += 14, k++) g.lineTo(x, H * (k % 2 ? 0.35 : 0.6)); g.stroke(); }
  if (id === 'etoiles') for (let i = 0; i < 6; i++) { const x = 10 + i * 15, y = H * (0.35 + (i % 2) * 0.25); g.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, r = k % 2 ? 2.5 : 6; g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } g.fill(); }
  if (id === 'pokeball') for (let x = 14; x < W; x += 28) { g.fillStyle = '#e3350d'; g.beginPath(); g.arc(x, H / 2, 9, Math.PI, 0); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x, H / 2, 9, 0, Math.PI); g.fill(); g.fillStyle = '#1d1d22'; g.fillRect(x - 9, H / 2 - 1, 18, 2); }
  if (id === 'ecailles') { g.strokeStyle = 'rgba(0,0,0,.3)'; g.lineWidth = 2; for (let r = 0; r < 4; r++) for (let x = (r % 2) * 7; x < W; x += 14) { g.beginPath(); g.arc(x, 14 + r * 10, 7, 0.1, Math.PI - 0.1); g.stroke(); } }
  g.fillStyle = '#5a1712'; g.fillRect(0, H * 0.8, W, H * 0.2);
}
function artGrid(gridId, kind, sel, onPick) {
  const grid = $(gridId); grid.innerHTML = ''; grid.classList.toggle('poster', kind === 'poster');
  if (kind === 'uni' || kind === 'couleur') { grid.appendChild(el('p', 'muted', kind === 'uni' ? 'Voile unie, de la couleur de la toile.' : "Drapeau aux couleurs de la coque, avec l'emblème Pokéball.")); return; }
  for (const a of ART[kind]) {
    const b = el('button', `art ${kind}` + (sel && sel.kind === kind && sel.id === a.id ? ' sel' : '')), im = el('img'); im.loading = 'lazy'; im.src = a.img; im.alt = a.name;
    b.append(im, el('span', '', a.name)); b.title = a.name; b.addEventListener('click', () => onPick(a.id)); grid.appendChild(b);
  }
}
let previewTrainer = null;
function rebuildPreviewTrainer() { if (previewTrainer) disposeTrainer(previewTrainer); previewTrainer = buildTrainer(editCfg); seatTrainer(previewTrainer, previewShip); }
const _tp = new THREE.Vector3();
function focusTrainer() {
  if (!previewTrainer) return;
  previewShip.root.position.set(ATELIER_POS.x, previewShip.root.position.y || -0.4, ATELIER_POS.z); previewShip.root.rotation.y = 0.55;
  previewTrainer.group.getWorldPosition(_tp); _tp.y += 1.6;
  controls.target.copy(_tp); controls.minDistance = 3.5; controls.autoRotate = false;
  const a = 0.55 + 0.85; camera.position.set(_tp.x + Math.sin(a) * 6.5, _tp.y + 0.5, _tp.z + Math.cos(a) * 6.5);
}
function focusShip(force) { const h = (previewShip && previewShip.labelY) || 22; controls.target.set(ATELIER_POS.x, Math.max(6, h * 0.3), ATELIER_POS.z); controls.minDistance = 12; controls.maxDistance = 70; if (force || camera.position.distanceTo(controls.target) < 14) camera.position.set(ATELIER_POS.x - 6, 15, ATELIER_POS.z + 32); }
function buildAtelierUI() {
  document.querySelectorAll('#atTabs .tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('#atTabs .tab').forEach(x => x.classList.toggle('on', x === t));
    document.querySelectorAll('[data-pane]').forEach(p => p.classList.toggle('hidden', p.dataset.pane !== t.dataset.tab)); Sound.blip();
    if (t.dataset.tab === 'trainer') focusTrainer(); else focusShip();
  }));
  TRAINERS.forEach(t => {
    const b = el('button', 'tile trainer'); b.dataset.v = t.id;
    const H = 116, W = 84, s = H / t.crop[3], th = el('div', 'thumb');
    const [SW, SH] = t.sheetSize || [2730, 1536];
    th.style.cssText = `width:${W}px;height:${H}px;background-image:url("${t.sheet}");background-size:${SW * s}px ${SH * s}px;background-position:${-t.crop[0] * s + (W - t.crop[2] * s) / 2}px ${-t.crop[1] * s}px`;
    b.append(th, el('b', '', t.name), el('small', '', t.style));
    b.addEventListener('click', () => { editCfg.trainer = t.id; Sound.blip(); refreshAtelierUI(); rebuildPreviewTrainer(); focusTrainer(); });
    $('trainerTiles').appendChild(b);
  });
  // personnalisation des couleurs du dresseur
  const lr = $('lookRows');
  for (const [key, label, colors] of LOOK_PARTS) {
    const row = el('div', 'look-row'); row.dataset.k = key; row.appendChild(el('span', 'look-lbl', label));
    const sw = el('div', 'look-sw');
    const orig = el('button', 'sw orig', '↺'); orig.title = "Couleur d'origine du personnage"; orig.addEventListener('click', () => { delete editCfg.look[key]; lookChanged(); }); sw.appendChild(orig);
    for (const c of colors) { const b = el('button', 'sw'); b.style.background = c; b.dataset.c = c; b.title = c; b.addEventListener('click', () => { editCfg.look[key] = c; lookChanged(); }); sw.appendChild(b); }
    const inp = el('input'); inp.type = 'color'; inp.title = 'Couleur libre'; inp.addEventListener('input', () => { editCfg.look[key] = inp.value; lookChanged(); }); sw.appendChild(inp);
    row.appendChild(sw); lr.appendChild(row);
  }
  const hatBtn = el('button', 'chip', '🧢 Sans couvre-chef'); hatBtn.id = 'noHatBtn'; hatBtn.addEventListener('click', () => { editCfg.look.noHat = !editCfg.look.noHat; lookChanged(); });
  const resetBtn = el('button', 'chip', '↺ Tout remettre d\'origine'); resetBtn.addEventListener('click', () => { editCfg.look = {}; lookChanged(); });
  const rnd = el('button', 'chip', '🎲 Couleurs au hasard'); rnd.addEventListener('click', () => { editCfg.look = {}; for (const [k, , cs] of LOOK_PARTS) if (Math.random() < 0.75) editCfg.look[k] = cs[Math.floor(Math.random() * cs.length)]; lookChanged(); });
  const lb = el('div', 'chips look-btns'); lb.append(hatBtn, rnd, resetBtn); lr.appendChild(lb);
  BOAT_STYLES.forEach(([id, emo, name, desc]) => {
    const b = el('button', 'tile style'); b.dataset.v = id; const im = el('img'); im.alt = emo; im.src = `assets/bateaux/apercu-${id}.jpg`; im.onerror = () => { im.replaceWith(el('span', 'emo', emo)); };
    b.append(im, el('b', '', `${emo} ${name}`), el('small', '', desc)); b.addEventListener('click', () => { if (editCfg.style === id) return; editCfg.style = id; changed(); loadBoatStyle(id).then(() => { if (state === 'atelier' && !document.querySelector('#atTabs [data-tab="trainer"].on')) focusShip(); }); }); $('styleTiles').appendChild(b);
  });
  swatchRow('hull', 'hullColor'); swatchRow('trim', 'trimColor'); swatchRow('deck', 'deckColor'); swatchRow('sail', 'sailColor');
  [[1, '⛵ Voilier (1 mât)'], [2, '🚢 Brick (2 mâts)']].forEach(([n, label]) => { const b = el('button', 'chip radio', label); b.dataset.v = n; b.addEventListener('click', () => { editCfg.masts = n; changed(); }); $('mastChips').appendChild(b); });
  HULL_PATTERNS.forEach(([id, label]) => { const b = el('button', 'tile'); b.dataset.v = id; const cv = el('canvas'); cv.width = 104; cv.height = 104; b.append(cv, label); b.addEventListener('click', () => { editCfg.hullPattern = id; changed(); }); $('patternTiles').appendChild(b); });
  HULL_FINISHES.forEach(([id, label]) => { const b = el('button', 'chip radio', label); b.dataset.v = id; b.addEventListener('click', () => { editCfg.hullFinish = id; changed(); }); $('finishChips').appendChild(b); });
  [['uni', 'Uni'], ['ball', '🔴 Balls'], ['icon', '🏅 Médaillons'], ['poster', '🖼️ Fresques']].forEach(([k, label]) => { const b = el('button', 'chip radio', label); b.dataset.v = k; b.addEventListener('click', () => { artKind = k; if (k === 'uni') { editCfg.sailArt = { kind: 'uni' }; changed(); } else refreshAtelierUI(); }); $('artKinds').appendChild(b); });
  [['couleur', '🎨 Couleurs'], ['ball', '🔴 Balls'], ['icon', '🏅 Médaillons']].forEach(([k, label]) => { const b = el('button', 'chip radio', label); b.dataset.v = k; b.addEventListener('click', () => { flagKind = k; if (k === 'couleur') { editCfg.flag = { kind: 'couleur' }; changed(); } else refreshAtelierUI(); }); $('flagKinds').appendChild(b); });
  FIGUREHEADS.forEach(([id, emo, label]) => { const b = el('button', 'tile'); b.dataset.v = id; b.append(el('span', 'emo', emo), label); b.addEventListener('click', () => { editCfg.figurehead = id; changed(); }); $('figTiles').appendChild(b); });
  ACCESSORIES.forEach(([id, emo, label]) => { const b = el('button', 'chip'); b.dataset.v = id; b.dataset.label = `${emo} ${label}`; b.addEventListener('click', () => { editCfg.accessories[id] = !editCfg.accessories[id]; changed(); }); $('accToggles').appendChild(b); });
  $('inPseudo').addEventListener('input', () => { editCfg.pseudo = $('inPseudo').value.slice(0, 18); pendingRebuild = true; });
  $('inShip').addEventListener('input', () => { editCfg.shipName = $('inShip').value.slice(0, 24); pendingRebuild = true; });
  $('randBtn').addEventListener('click', () => {
    const pick = a => a[Math.floor(Math.random() * a.length)], kind = pick(['ball', 'icon', 'poster', 'ball']);
    Object.assign(editCfg, {
      hullColor: pick(PRESETS.hull), trimColor: pick(PRESETS.trim), deckColor: pick(PRESETS.deck), sailColor: pick(PRESETS.sail), hullPattern: pick(HULL_PATTERNS)[0], hullFinish: pick(HULL_FINISHES)[0],
      masts: Math.random() < 0.4 ? 2 : 1, sailArt: { kind, id: pick(ART[kind]).id }, figurehead: pick(FIGUREHEADS)[0], flag: Math.random() < 0.5 ? { kind: 'couleur' } : { kind: 'icon', id: pick(ART.icon).id },
      accessories: Object.fromEntries(ACCESSORIES.map(([k]) => [k, Math.random() < 0.5])),
    });
    artKind = kind; changed();
  });
  $('validateBtn').addEventListener('click', validateShip);
}
function changed() { Sound.blip(); refreshAtelierUI(); pendingRebuild = true; }
let lookTimer = 0;
function lookChanged() { Sound.blip(); refreshAtelierUI(); clearTimeout(lookTimer); lookTimer = setTimeout(() => { rebuildPreviewTrainer(); }, 60); }
function refreshAtelierUI() {
  editCfg.sailArt2 = editCfg.sailArt;
  for (const [key, field] of [['hull', 'hullColor'], ['trim', 'trimColor'], ['deck', 'deckColor'], ['sail', 'sailColor']]) {
    const v = editCfg[field].toLowerCase();
    $('sw-' + key).querySelectorAll('.sw').forEach(b => b.classList.toggle('sel', b.dataset.c.toLowerCase() === v));
    $('sw-' + key).querySelector('input').value = v;
  }
  $('trainerTiles').querySelectorAll('.tile').forEach(b => b.classList.toggle('sel', b.dataset.v === editCfg.trainer));
  if (!editCfg.look) editCfg.look = {};
  document.querySelectorAll('#lookRows .look-row').forEach(r => { const v = (editCfg.look[r.dataset.k] || '').toLowerCase(); r.querySelectorAll('.sw').forEach(b => b.classList.toggle('sel', b.classList.contains('orig') ? !v : (b.dataset.c || '').toLowerCase() === v)); if (v) r.querySelector('input').value = v; });
  $('noHatBtn').classList.toggle('on', !!editCfg.look.noHat);
  applyStyleUI();
  $('mastChips').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', +b.dataset.v === editCfg.masts));
  $('patternTiles').querySelectorAll('.tile').forEach(b => { b.classList.toggle('sel', b.dataset.v === editCfg.hullPattern); patternPreview(b.querySelector('canvas'), b.dataset.v); });
  $('finishChips').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.v === editCfg.hullFinish));
  $('artKinds').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.v === artKind));
  artGrid('artGrid', artKind, editCfg.sailArt, id => { editCfg.sailArt = { kind: artKind, id }; changed(); });
  $('flagKinds').querySelectorAll('.chip').forEach(b => b.classList.toggle('on', b.dataset.v === flagKind));
  artGrid('flagGrid', flagKind, editCfg.flag, id => { editCfg.flag = { kind: flagKind, id }; changed(); });
  $('figTiles').querySelectorAll('.tile').forEach(b => b.classList.toggle('sel', b.dataset.v === editCfg.figurehead));
  $('accToggles').querySelectorAll('.chip').forEach(b => { const on = editCfg.accessories[b.dataset.v]; b.classList.toggle('on', on); b.textContent = b.dataset.label + (on ? ' ✓' : ''); });
}
const LBL0 = {};
const TAB0 = {};
/** l'atelier s'adapte au style de bateau : libellés, réglages et accessoires cohérents avec le modèle */
function applyStyleUI() {
  const st = editCfg.style || 'classique', ui = STYLE_UI[st] || STYLE_UI.classique;
  $('styleTiles').querySelectorAll('.tile').forEach(b => b.classList.toggle('sel', b.dataset.v === st));
  for (const k of ['hull', 'trim', 'deck', 'sail', 'art', 'flag', 'pattern', 'finish', 'masts']) { const e = $('lbl-' + k); if (!e) continue; if (!(k in LBL0)) LBL0[k] = e.textContent; e.textContent = ui.labels[k] || LBL0[k]; }
  const hide = (lblId, boxId, on) => { $(lblId).classList.toggle('hidden', on); $(boxId).classList.toggle('hidden', on); };
  hide('lbl-pattern', 'patternTiles', ui.hide.includes('pattern')); hide('lbl-finish', 'finishChips', ui.hide.includes('finish')); hide('lbl-masts', 'mastChips', ui.hide.includes('masts'));
  document.querySelectorAll('#atTabs .tab').forEach(t => { const k = t.dataset.tab; if (!(k in TAB0)) TAB0[k] = t.textContent; const v = ui.tabs[k]; t.classList.toggle('hidden', v === null); t.textContent = v || TAB0[k]; });
  $('accToggles').querySelectorAll('.chip').forEach(b => b.classList.toggle('hidden', !ui.acc.includes(b.dataset.v)));
  const on = document.querySelector('#atTabs .tab.on'); if (on && on.classList.contains('hidden')) document.querySelector('#atTabs [data-tab="id"]').click();
}
function openAtelier(cfg, step, btn) {
  state = 'atelier'; editCfg = cfg; artKind = cfg.sailArt.kind; flagKind = cfg.flag.kind; editCfg.sailArt2 = editCfg.sailArt;
  if (!previewShip) previewShip = createShip(editCfg); else { previewShip.cfg = editCfg; buildShipParts(previewShip); }
  previewShip.root.visible = true;
  rebuildPreviewTrainer();
  controls.enabled = true;
  $('hud').classList.add('hidden'); $('atelier').classList.remove('hidden');
  $('atStep').textContent = step; $('validateBtn').textContent = btn;
  $('inPseudo').value = editCfg.pseudo; $('inShip').value = editCfg.shipName;
  document.querySelector('#atTabs [data-tab="trainer"]').click();
  refreshAtelierUI();
}
function startAtelier(i) { atelierMode = 'new'; editIdx = i; openAtelier(defaultCfg(i), playerCount > 1 ? `Joueur ${i + 1} / ${playerCount} — à toi de jouer !` : 'Capitaine solo', '⛵ Valider et partir au port'); }
function startShipyard(p) { atelierMode = 'edit'; editIdx = p.idx; for (const k in keys) keys[k] = false; openAtelier(structuredClone(p.cfg), `🔨 Chantier naval de Bruno — ${p.cfg.pseudo}`, '✅ Appliquer les changements'); }
function validateShip() {
  editCfg.pseudo = ($('inPseudo').value.trim() || DEFAULT_NAMES[editIdx % 4]).slice(0, 18);
  editCfg.shipName = ($('inShip').value.trim() || DEFAULT_SHIPS[editIdx % 4]).slice(0, 24);
  const cfg = structuredClone(editCfg);
  disposeTrainer(previewTrainer); previewTrainer = null;
  Sound.splash();
  if (atelierMode === 'adv') {
    const p = players[0]; cfg.pseudo = p.cfg.pseudo; p.cfg = cfg; p.ship.cfg = cfg; buildShipParts(p.ship);
    if (p.mode === 'boat') seatTrainer(p.trainer, p.ship);
    previewShip.root.visible = false; closeAdvShipyard(); backToPlay(); Sound.jingle('item', 0.5);
    toast(`🔨 Le « ${cfg.shipName} » est prêt ! Il t'attend au bout du ponton.`, 3600); saveGame(); return;
  }
  if (atelierMode === 'edit') {
    const p = players[editIdx]; p.cfg = cfg; p.ship.cfg = cfg; buildShipParts(p.ship);
    disposeTrainer(p.trainer); p.trainer = buildTrainer(cfg);
    if (p.mode === 'boat') seatTrainer(p.trainer, p.ship); else { unseatTrainer(p.trainer); p.trainer.group.position.copy(p.tpos); }
    previewShip.root.visible = false; window.playerShipConfig = cfg;
    backToPlay(); toast('🔨 Ton navire et ton dresseur ont été modifiés !'); saveGame(); return;
  }
  window.playerShipConfig = cfg;
  previewShip.cfg = cfg; buildShipParts(previewShip);
  players.push(createPlayer(editIdx, cfg, previewShip));
  previewShip = null; focusShip();
  if (editIdx + 1 < playerCount) { toast(`⚓ « ${cfg.shipName} » est amarré au port ! Au tour du joueur ${editIdx + 2}.`); startAtelier(editIdx + 1); }
  else startGame();
}
function backToPlay() { state = 'play'; $('atelier').classList.add('hidden'); $('hud').classList.remove('hidden'); controls.enabled = false; controls.autoRotate = false; updateHUD(true); updateHint(); }

/* =====================================================================
   JOUEURS
   ===================================================================== */
function createPlayer(idx, cfg, ship, data = null) {
  const slot = PORT_SLOTS[idx % 4], trainer = buildTrainer(cfg);
  const p = {
    idx, cfg, ship, trainer,
    pos: new THREE.Vector3(slot.x, 0, slot.z), heading: Math.PI, speed: 0, angVel: 0,
    mode: 'foot', island: PORT, anchor: { x: slot.x, z: 26 },
    tpos: new THREE.Vector3(slot.x, PIER_Y, 26), tvy: 0, tGround: true, tyaw: Math.PI, walkPhase: 0, lastStep: 0, throwT: 0,
    money: ECO.startMoney, xp: 0, balls: { ...ECO.startBalls }, mons: [], items: {}, inventory: new Set(), giftsOwned: new Set(), giftsToday: new Set(), legendsToday: new Set(), team: [], dexSeen: new Set(), dexCaught: new Set(), teamInit: false, lots: [], visited: new Set(), uid: 1,
    lastBall: 'pokeball', camYaw: 0, camPitch: 0.3, camDist: 10, boatCamDist: 36, boatYawOff: 0,
  };
  if (data) {
    Object.assign(p, { money: data.money ?? p.money, xp: data.xp ?? 0, balls: data.balls || p.balls, mons: data.mons || [], items: data.items || {}, lots: data.lots || [], uid: data.uid || 1 });
    p.inventory = new Set(data.found || []); p.giftsOwned = new Set(data.owned || []); p.visited = new Set(data.visited || []);
    p.giftsToday = new Set(data.today || []); p.legendsToday = new Set(data.legToday || []);
    p.team = data.team || []; p.dexSeen = new Set(data.seen || []); p.dexCaught = new Set(data.caught || []); p.teamInit = !!data.teamInit;
  }
  unseatTrainer(trainer); trainer.group.position.copy(p.tpos); trainer.group.rotation.y = p.tyaw;
  return p;
}
function startGame() {
  state = 'play';
  $('atelier').classList.add('hidden'); $('hud').classList.remove('hidden');
  controls.enabled = false; controls.autoRotate = false; camLook.copy(cur().tpos);
  camera.position.set(cur().tpos.x, cur().tpos.y + 5, cur().tpos.z + 10);
  $('turnBtn').classList.toggle('hidden', players.length < 2);
  setCurrentPlayer(0, true);
  addLog('⚓ Bienvenue au Port de Départ ! Achète des balls chez Gaston, puis embarque pour capturer des Pokémon.');
  addLog('💡 Reviens au port pour vendre tes Pokémon et tes trouvailles : plus ils sont rares, plus ils rapportent !');
  saveGame();
}
function loadGame(s) {
  playerCount = s.players.length;
  s.players.forEach((d, i) => { const cfg = normalizeCfg(d.cfg, i); const ship = i === 0 && previewShip ? previewShip : createShip(cfg); ship.cfg = cfg; buildShipParts(ship); if (i === 0) previewShip = null; players.push(createPlayer(i, cfg, ship, d)); });
  (s.visitors || []).forEach(c => addVisitor(normalizeCfg(c)));
  if (typeof s.hour === 'number') G.hour = s.hour; dayNum = s.day || 1; G.day = dayNum; prevHour = G.hour;
  startGame(); toast(`▶ Partie reprise — bon retour, ${cur().cfg.pseudo} !`);
}
function setCurrentPlayer(i, first = false) {
  if (enc) endEncounter();
  curIdx = i; const p = cur(); window.playerShipConfig = p.cfg;
  refreshChests(p.giftsToday); refreshAllLegends(p);
  if (document.pointerLockElement) document.exitPointerLock();
  $('turnBtn').innerHTML = ''; $('turnBtn').append(el('span', '', `🎮 Tour du Joueur ${i + 1} : ${p.cfg.pseudo}`), el('span', 'sub', 'Joueur suivant ⇄ Tab'));
  lastRank = rankOf(p.xp).level; updateHUD(true); updateHint();
  if (!first) { toast(`🎮 Tour du Joueur ${i + 1} : ${p.cfg.pseudo}`); Sound.blip(); }
}
function nextPlayer() { if (players.length > 1) setCurrentPlayer((curIdx + 1) % players.length); }
$('turnBtn').addEventListener('click', nextPlayer);

/* ---------- Argent, expérience, balls ---------- */
let lastRank = 1;
function gainXp(p, n) {
  p.xp += Math.round(n); const r = rankOf(p.xp);
  if (p === cur() && r.level > lastRank) {
    lastRank = r.level; Sound.victory(); confetti(['#ffcb05', '#ffffff', '#2a75bb']);
    toast(ADV.active ? `🎖️ Rang ${r.level} : ${ADV_RANKS[r.level - 1]} ! De nouvelles Balls sont en vente dans les Boutiques.` : `🎖️ Rang ${r.level} : ${r.name} ! De nouvelles balls sont en vente au port.`, 5000);
    addLog(`🎖️ ${p.cfg.pseudo} passe au rang ${r.level} : ${r.name} !`, 'gold');
  }
}
const totalBalls = p => Object.values(p.balls).reduce((s, n) => s + n, 0);

/* =====================================================================
   HUD
   ===================================================================== */
let lastHint = '', lastPrompt = null, hudCache = '';
function fmtHour() { const h = Math.floor(G.hour), m = Math.floor((G.hour - h) * 60); const ic = G.hour < 5.5 || G.hour > 20.5 ? '🌙' : G.hour < 8 ? '🌅' : G.hour < 17.5 ? '☀️' : '🌇'; return `${ic} Jour ${dayNum} · ${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`; }
function placeName(p) {
  if (p.mode === 'foot') return `📍 ${p.island.name}`;
  let best = null, bd = 1e9; for (const isl of [PORT, ...ISLANDS]) { const d = Math.hypot(p.pos.x - isl.x, p.pos.z - isl.z) - isl.R; if (d < bd) { bd = d; best = isl; } }
  return bd < 250 ? `🧭 Près de : ${best.name}` : '🌊 En pleine mer';
}
function updateHUD(force = false) {
  const p = cur(); if (!p) return;
  if (ADV.active) { renderAdvBar(p); return; }
  const r = rankOf(p.xp), sh = p.mons.filter(m => m.shiny).length, itemsN = Object.values(p.items).reduce((s, n) => s + n, 0);
  const key = [p.money, p.xp, p.mons.length, itemsN, JSON.stringify(p.balls), p.mode, Math.round(Math.abs(p.speed)), Math.floor(G.hour * 6), dayNum, placeName(p)].join('|');
  if (!force && key === hudCache) { renderHudTeam(p); return; } hudCache = key;
  $('hudDot').style.background = p.cfg.hullColor; $('hudShip').textContent = p.cfg.shipName; $('hudPseudo').textContent = 'Capitaine ' + p.cfg.pseudo;
  $('hudMoney').textContent = fmt(p.money);
  $('hudRank').textContent = `Rang ${r.level} · ${r.name}`; $('hudXpTxt').textContent = r.next ? `${r.xp} / ${r.next} XP` : `${r.xp} XP · max`; $('hudXp').style.width = (r.progress * 100) + '%';
  $('hudMode').textContent = p.mode === 'boat' ? `⛵ ${Math.round(Math.abs(p.speed) * 1.3)} nœuds${(keys.ShiftLeft || keys.ShiftRight) && p.speed > 5 ? ' 💨' : ''}` : '🥾 À pied';
  $('hudMons').textContent = `🔴 ${p.mons.length} Pokémon${sh ? ` · ✨ ${sh}` : ''} · 🎒 ${itemsN} objet${itemsN > 1 ? 's' : ''}`;
  $('hudTime').textContent = fmtHour();
  renderHudTeam(p);
  $('placeBanner').textContent = placeName(p);
  const bb = $('hudBalls'); bb.innerHTML = '';
  const shown = BALLS.filter(b => (p.balls[b.id] || 0) > 0).slice(0, 7);
  if (!shown.length) bb.appendChild(el('span', 'noballs', '⚠️ Plus de balls ! Achète-en au port.'));
  for (const b of shown) { const d = el('span', 'hb'); const im = el('img'); im.src = b.img; im.title = b.name; d.append(im, el('b', '', '×' + p.balls[b.id])); bb.appendChild(d); }
}
function updateHint() {
  const p = cur(); if (!p) return;
  const h = p.mode === 'boat'
    ? '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> naviguer · <kbd>Maj</kbd> turbo · <kbd>E</kbd> accoster'
    : '<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> marcher · <kbd>Maj</kbd> courir · <kbd>Espace</kbd> sauter · <kbd>E</kbd> interagir';
  if (h !== lastHint) { $('hint').innerHTML = kbdFix(h) + (players.length > 1 ? ' · <kbd>Tab</kbd> joueur suivant' : ''); lastHint = h; }
}
/** remplace les touches écrites en dur dans les aides par celles choisies dans les options */
function kbdFix(html) {
  if (!html) return html;
  const K = a => `<kbd>${keyOf(a)}</kbd>`;
  return html.replace('<kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd>', K('up') + K('left') + K('down') + K('right')).split('<kbd>E</kbd>').join(K('act')).split('<kbd>T</kbd>').join(K('cap')).split('<kbd>Maj</kbd>').join(K('run')).split('<kbd>Espace</kbd>').join(K('jump'));
}
function setPrompt(html) { if (html === lastPrompt) return; lastPrompt = html; const e = $('prompt'); if (!html) e.classList.add('hidden'); else { e.innerHTML = kbdFix(html); e.classList.remove('hidden'); } }

/* =====================================================================
   SAC À DOS
   ===================================================================== */
let bagTab = 'mons';
document.querySelectorAll('#bagTabs .chip').forEach(b => b.addEventListener('click', () => { bagTab = b.dataset.bt; renderBag(); Sound.blip(); }));
$('bagSort').classList.add('hidden');   // remplacé par la barre de recherche (tri-pokemon.js)
// trouver un Pokémon : recherche, filtres, tri, épinglés en tête (dans le sac et au comptoir de rachat)
const bagFinder = createFinder({ id: 'sac', sorts: ['recent', 'value', 'level', 'old', 'dex', 'name', 'power'], def: 'recent', valueOf: monValue, onChange: () => renderBag() });
const sellFinder = createFinder({ id: 'vente', sorts: ['value', 'level', 'recent', 'dex', 'name'], def: 'value', valueOf: monValue, onChange: () => renderShop() });
function toggleBag() { Sound.sfx('cloth', 0.5); if (openModals.has('bagModal')) closeModal('bagModal'); else { renderBag(); openModal('bagModal'); } }
function card(cls) { return el('div', 'slot ' + (cls || '')); }
function priceBar(v, label = 'Prix de vente') { const d = el('div', 'price'); d.append(el('span', '', label), el('b', '', fmt(v))); return d; }
function itemsList(p) { return Object.entries(p.items).filter(([, n]) => n > 0).map(([id, n]) => ({ id, n, ...ITEMS[id] })).sort((a, b) => b.price - a.price); }
/** boutons « Apprendre à … » d'une CT (réutilisable : autant de Pokémon qu'on veut) */
function ctLearnRow(p, itemId, redraw) {
  const mv = ITEMS[itemId] && ITEMS[itemId].ct, box = el('div', 'ct-learn'); if (!mv || !MOVES[mv]) return box;
  const team = teamOf(p);
  if (!team.length) { box.appendChild(el('div', 'ds', 'Ajoute des Pokémon à ton équipe pour leur apprendre cette CT.')); return box; }
  box.appendChild(el('div', 'ct-learn-t', '💿 Apprendre à :'));
  let any = false;
  for (const m of team) {
    const knows = m.moves.some(x => x.id === mv), ok = ctCompatible(m, mv);
    if (!ok && !knows) continue; any = true;
    const b = el('button', 'btn small' + (knows ? '' : ' btn-primary'), knows ? `✔ ${m.name}` : m.name);
    b.disabled = knows; b.title = knows ? `${m.name} connaît déjà ${MOVES[mv].name}` : `Apprendre ${MOVES[mv].name} à ${m.name}`;
    b.addEventListener('click', async () => { if (await askLearn(m, mv)) { toast(`💿 ${m.name} a appris ${MOVES[mv].name} !`); saveGame(); } redraw(); });
    box.appendChild(b);
  }
  if (!any) box.appendChild(el('div', 'ds', '✖ Aucun Pokémon de ton équipe ne peut l’apprendre.'));
  return box;
}
function renderBag() {
  const p = cur(), grid = $('bagGrid'); grid.innerHTML = ''; prepPlayer(p);
  $('bagTitle').textContent = `🎒 Sac à dos de ${p.cfg.pseudo}`;
  const monsVal = p.mons.reduce((s, m) => s + monValue(m), 0), itemsVal = itemsList(p).reduce((s, i) => s + i.price * i.n, 0), giftsVal = p.giftsOwned.size * ECO.giftValue;
  $('bagMoney').textContent = fmt(p.money);
  $('bagWorth').textContent = `Valeur de revente du sac : ${fmt(monsVal + itemsVal + giftsVal)} — à vendre aux marchands du port`;
  const counts = { mons: p.mons.length, items: itemsList(p).length, balls: totalBalls(p), gifts: p.giftsOwned.size, lots: p.lots.length };
  document.querySelectorAll('#bagTabs .chip').forEach(b => { b.classList.toggle('on', b.dataset.bt === bagTab); b.querySelector('i').textContent = counts[b.dataset.bt]; });
  if (!bagFinder.bar.isConnected) grid.before(bagFinder.bar);
  bagFinder.bar.classList.toggle('hidden', bagTab !== 'mons' || !p.mons.length);
  const mk = (d, cls, txt) => { const e = el('div', cls, txt); d.appendChild(e); return e; };
  if (bagTab === 'mons') {
    if (!p.mons.length) grid.appendChild(el('p', 'empty', "Aucun Pokémon pour l'instant. Accoste sur une île, approche-toi d'un Pokémon sauvage et appuie sur E !"));
    const list = bagFinder.apply(p.mons);
    if (p.mons.length && !list.length) grid.appendChild(bagFinder.emptyNote());
    for (const m of list) {
      const d = card((m.shiny ? 'shiny ' : '') + (m.alpha ? 'alpha ' : '') + (m.legend ? 'legend ' : '') + (m.pin ? 'pinned' : ''));
      d.appendChild(monImgEl(m)); const bi = el('img', 'ballico'); bi.src = ballById(m.ball).img; d.appendChild(bi);
      d.appendChild(pinButton(m, 'pin-btn', on => { Sound.blip(); toast(on ? `📌 ${m.name} est épinglé en tête de la liste.` : `${m.name} n’est plus épinglé.`); renderBag(); saveGame(); }));
      mk(d, 'nm', m.name); mk(d, 'sub', `Niv. ${m.level} · ${m.hp != null ? (m.hp > 0 ? `${m.hp} PV` : 'K.O.') : ''} · ${m.island}`); const tg = mk(d, 'tags'); monTags(m, tg);
      const tb = el('button', 'btn small team-tog' + (inTeam(p, m) ? ' on' : ''), inTeam(p, m) ? "⚔️ Dans l'équipe" : '＋ Équipe'); tb.addEventListener('click', ev => { ev.stopPropagation(); toast(toggleTeam(p, m)); renderBag(); updateHUD(true); saveGame(); }); d.appendChild(tb);
      d.appendChild(priceBar(monValue(m))); grid.appendChild(d);
    }
  } else if (bagTab === 'items') {
    const list = itemsList(p);
    if (p.adv && hasCharmeWiwi(p)) { const d = card('item charme'); mk(d, 'em').appendChild(charmeImg('charme-ic')); mk(d, 'nm', 'Charme WiWi'); mk(d, 'qty', 'Objet clé'); mk(d, 'ds', 'La preuve que ton WiWiDex est complet : 20 Pokémon de chaque génération !'); grid.appendChild(d); }
    if (!list.length && !(p.adv && hasCharmeWiwi(p))) grid.appendChild(el('p', 'empty', 'Aucun objet. Sur les îles, marche sur les Poké Balls qui brillent pour ramasser des trésors !'));
    for (const it of list) { if (it.ct) { const d = card('item ct-card'), hd = el('div', 'ct-hd'); hd.append(el('div', 'em', '💿'), el('div', 'nm', MOVES[it.ct] ? MOVES[it.ct].name : it.name)); d.append(hd, el('div', 'ct-tags'), el('div', 'ds', it.desc)); d.querySelector('.ct-tags').appendChild(el('span', 'ct-chip', 'CT réutilisable')); d.appendChild(ctLearnRow(p, it.id, renderBag)); grid.appendChild(d); continue; }
      const d = card('item'); mk(d, 'em', it.emoji); mk(d, 'nm', it.name); mk(d, 'qty', '×' + it.n); mk(d, 'ds', it.desc); d.appendChild(priceBar(it.price * it.n, it.n > 1 ? `${it.n} × ${fmt(it.price)}` : 'Prix de vente')); grid.appendChild(d); }
  } else if (bagTab === 'balls') {
    for (const b of BALLS) { const n = p.balls[b.id] || 0; if (!n) continue; const d = card('ball'); const im = el('img', 'bimg'); im.src = b.img; d.appendChild(im); mk(d, 'nm', b.name); mk(d, 'qty', '×' + n); mk(d, 'ds', b.desc); d.appendChild(priceBar(b.price, 'Prix en boutique')); grid.appendChild(d); }
    if (!totalBalls(p)) grid.appendChild(el('p', 'empty', 'Ton sac est vide ! Achète des balls chez Gaston, au Port de Départ.'));
  } else if (bagTab === 'gifts') {
    for (const isl of ISLANDS) {
      const it = isl.gift, found = p.inventory.has(it.id), owned = p.giftsOwned.has(it.id), d = card(found ? 'found' : 'locked');
      mk(d, 'em', found ? it.emoji : '❔'); mk(d, 'isl', isl.name); mk(d, 'nm', found ? it.name : '???'); mk(d, 'ds', found ? (owned ? it.desc : 'Vendu au marché.') : `Une Pokéball dorée brille quelque part ${isl.onName}…`);
      if (owned) d.appendChild(priceBar(ECO.giftValue)); grid.appendChild(d);
    }
  } else {
    if (!p.lots.length) grid.appendChild(el('p', 'empty', 'Capture des Pokémon (surtout shiny, alpha ou légendaires) pour tenter de gagner un lot !'));
    for (const w of p.lots) { const l = LOTS.find(x => x.id === w.lot), d = card('found'), im = el('img', 'lotimg'); im.src = l.img; d.appendChild(im); mk(d, 'nm', l.name); mk(d, 'ds', `${l.sub} — gagné grâce à ${w.mon}${w.shiny ? ' ✨' : ''} ${w.island}`); grid.appendChild(d); }
  }
}
$('bagBtn').addEventListener('click', toggleBag);
$('teamBtn').addEventListener('click', () => openTeam());
$('dexBtn').addEventListener('click', () => openDex());

/* =====================================================================
   MARCHANDS DU PORT
   ===================================================================== */
let shopVendor = null, monSel = new Set();
function openShop(v) {
  shopVendor = v; monSel = new Set(); Sound.blip();
  if (v.role === 'moves') { ADV.lock = true; openRelearn().finally(() => { ADV.lock = false; updateHUD(true); }); return; }
  if (ADV.active && v.role === 'lots') { const p = cur(); prepPlayer(p); healAll(p); Sound.heal(); toast('🏥 « Et voilà ! Tes Pokémon sont en pleine forme ! » — Iluna a soigné toute ton équipe.', 3800); updateHUD(true); saveGame(); return; }
  if (ADV.active && v.role === 'ship') { openAdvShipyard(); return; }
  if (v.role === 'lots') { const p = cur(); prepPlayer(p); healAll(p); Sound.heal(); toast('🏥 « Tes Pokémon sont en pleine forme ! » — tous tes Pokémon ont été soignés.', 3500); updateHUD(true); saveGame(); renderLots(); openModal('lotsModal'); return; }
  if (v.role === 'ship') { startShipyard(cur()); return; }
  renderShop(); openModal('shopModal');
}
function renderShop() {
  const v = shopVendor, p = cur(), body = $('shopBody'); body.innerHTML = '';
  $('shopIcon').textContent = v.icon; $('shopName').textContent = v.name; $('shopTitle').textContent = v.title; $('shopLine').textContent = `« ${v.line} »`;
  $('shopMoney').textContent = fmt(p.money);
  const r = rankOf(p.xp); $('shopRank').textContent = `Rang ${r.level} · ${r.name}`;
  const actions = $('shopActions'); actions.innerHTML = '';
  if (v.role === 'ct') { renderCtShop(v, p, body); return; }
  if (v.role === 'balls') {
    if (v.only !== 'heal') for (const b of [...BALLS].sort((a, c) => a.rank - c.rank || a.price - c.price)) {
      const locked = r.level < b.rank, d = el('div', 'slot ball' + (locked ? ' locked' : ''));
      const im = el('img', 'bimg'); im.src = b.img; d.appendChild(im);
      d.append(el('div', 'nm', b.name), el('div', 'qty', `En sac : ×${p.balls[b.id] || 0}`), el('div', 'ds', b.desc));
      if (locked) d.appendChild(el('div', 'lock', `🔒 Rang ${b.rank} : ${ECO.ranks[b.rank - 1].name}`));
      else {
        const row = el('div', 'buyrow');
        for (const n of [1, 5, 10]) { const bt = el('button', 'btn small' + (n === 10 ? ' btn-primary' : ''), `+${n}`); bt.disabled = p.money < b.price * n; bt.title = fmt(b.price * n); bt.addEventListener('click', () => buyBall(b, n)); row.appendChild(bt); }
        d.appendChild(row);
      }
      d.appendChild(priceBar(b.price, "Prix à l'unité")); body.appendChild(d);
    }
    if (!v.only) body.appendChild(el('h3', 'shop-sec', '🧪 Soins pour ton équipe'));
    if (v.only !== 'balls') for (const h of HEAL_SHOP) {
      const it = ITEMS[h.id], locked = r.level < h.rank, d = el('div', 'slot item' + (locked ? ' locked' : ''));
      d.append(el('div', 'em', it.emoji), el('div', 'nm', it.name), el('div', 'qty', `En sac : ×${p.items[h.id] || 0}`), el('div', 'ds', it.desc));
      if (locked) d.appendChild(el('div', 'lock', `🔒 Rang ${h.rank} : ${ECO.ranks[h.rank - 1].name}`));
      else { const row = el('div', 'buyrow'); for (const n of [1, 5]) { const bt = el('button', 'btn small' + (n === 5 ? ' btn-primary' : ''), `+${n}`); bt.disabled = p.money < h.price * n; bt.title = fmt(h.price * n); bt.addEventListener('click', () => buyHeal(h, n)); row.appendChild(bt); } d.appendChild(row); }
      d.appendChild(priceBar(h.price, "Prix à l'unité")); body.appendChild(d);
    }
    // objets de combat (mode stratégique) : objets tenus et CT de pièges, débloqués avec les badges
    if (v.only !== 'heal') {
      body.appendChild(el('h3', 'shop-sec', '⚔️ Objets de combat · à faire tenir à tes Pokémon (touche P → fiche du Pokémon)'));
      const adv = !!(p.adv && p.adv.flags), nb = badgeCount(p);
      for (const s of STRAT_SHOP) {
        const it = ITEMS[s.id]; if (!it) continue;
        const locked = adv ? nb < s.badges : r.level < 2, owned = it.ct && (p.items[s.id] || 0) > 0;
        const d = el('div', 'slot item' + (locked ? ' locked' : ''));
        d.append(el('div', 'em', it.emoji), el('div', 'nm', it.name), el('div', 'qty', it.ct ? (owned ? 'Déjà possédée' : 'CT réutilisable') : `En sac : ×${p.items[s.id] || 0}`), el('div', 'ds', it.desc));
        if (locked) d.appendChild(el('div', 'lock', adv ? `🔒 ${s.badges} badge${s.badges > 1 ? 's' : ''} nécessaire${s.badges > 1 ? 's' : ''}` : '🔒 Rang 2'));
        else if (!owned) { const row = el('div', 'buyrow'); for (const n of it.ct ? [1] : [1, 3]) { const bt = el('button', 'btn small' + (n === 1 ? ' btn-primary' : ''), `+${n}`); bt.disabled = p.money < s.price * n; bt.title = fmt(s.price * n); bt.addEventListener('click', () => buyHeal(s, n)); row.appendChild(bt); } d.appendChild(row); }
        d.appendChild(priceBar(s.price, it.ct ? 'Prix' : "Prix à l'unité")); body.appendChild(d);
      }
    }
  } else if (v.role === 'mons') {
    prepPlayer(p);
    const forSale = p.mons.filter(m => !inTeam(p, m));
    if (forSale.length > 1) body.appendChild(sellFinder.bar);
    const list = sellFinder.apply(forSale);
    if (forSale.length && !list.length) body.appendChild(sellFinder.emptyNote());
    if (p.team.length) body.appendChild(el('p', 'muted shop-note', `⚔️ Les ${p.team.length} Pokémon de ton équipe ne sont pas proposés à la vente (touche P pour gérer ton équipe).`));
    if (!forSale.length) body.appendChild(el('p', 'empty', "Tu n'as aucun Pokémon à vendre (ton équipe ne compte pas). Capture-en dans les hautes herbes !"));
    if (list.some(m => m.fav)) body.appendChild(el('p', 'muted shop-note', '❤️ Tes Pokémon favoris sont protégés : ils ne peuvent pas être vendus (clique sur le cœur pour les retirer des favoris).'));
    for (const m of list) {
      if (m.fav) monSel.delete(m.uid);
      const d = el('div', 'slot sel-able' + (monSel.has(m.uid) ? ' picked' : '') + (m.fav ? ' fav' : '') + (m.shiny ? ' shiny' : '') + (m.alpha ? ' alpha' : '') + (m.legend ? ' legend' : ''));
      d.appendChild(monImgEl(m)); d.append(el('div', 'nm', m.name), el('div', 'sub', `Niv. ${m.level} · ${m.island}`)); const tg = el('div', 'tags'); monTags(m, tg); d.appendChild(tg);
      // cœur : met le Pokémon en favori (il ne peut plus être vendu)
      const fv = el('button', 'fav-btn' + (m.fav ? ' on' : ''), m.fav ? '❤️' : '🤍'); fv.title = m.fav ? 'Favori : protégé contre la vente (clique pour l\'enlever des favoris)' : 'Mettre en favori (protège contre la vente)';
      fv.addEventListener('click', ev => { ev.stopPropagation(); m.fav = !m.fav; if (!m.fav) delete m.fav; else monSel.delete(m.uid); Sound.blip(); renderShop(); saveGame(); });
      d.appendChild(fv);
      d.appendChild(el('div', 'check', m.fav ? '🔒' : monSel.has(m.uid) ? '✔' : ''));
      d.appendChild(priceBar(monValue(m)));
      d.addEventListener('click', () => { if (m.fav) { toast('❤️ Ce Pokémon est en favori : il ne peut pas être vendu.'); return; } monSel.has(m.uid) ? monSel.delete(m.uid) : monSel.add(m.uid); Sound.blip(); renderShop(); });
      body.appendChild(d);
    }
    const total = p.mons.filter(m => monSel.has(m.uid) && !m.fav).reduce((s, m) => s + monValue(m), 0);
    const a1 = el('button', 'btn', sellFinder.filtering ? `Sélectionner les ${list.length} affichés` : 'Tout sélectionner'); a1.title = sellFinder.filtering ? 'Seulement les Pokémon qui correspondent à ta recherche (sauf les favoris)' : 'Sauf les favoris'; a1.addEventListener('click', () => { list.forEach(m => { if (!m.fav) monSel.add(m.uid); }); renderShop(); });
    const a2 = el('button', 'btn', 'Sélection : communs seulement'); a2.title = 'Sélectionne tout sauf les favoris, shiny, alpha, rares et légendaires'; a2.addEventListener('click', () => { monSel = new Set(list.filter(m => !m.fav && !m.shiny && !m.alpha && !m.legend && m.rarity !== 'r').map(m => m.uid)); renderShop(); });
    const a3 = el('button', 'btn', 'Vider la sélection'); a3.addEventListener('click', () => { monSel.clear(); renderShop(); });
    const sell = el('button', 'btn btn-primary', `💰 Vendre ${monSel.size} Pokémon · ${fmt(total)}`); sell.disabled = !monSel.size; sell.addEventListener('click', sellMons);
    actions.append(a1, a2, a3, sell);
  } else if (v.role === 'items') {
    const list = itemsList(p), gifts = ISLANDS.filter(i => p.giftsOwned.has(i.gift.id));
    if (!list.length && !gifts.length) body.appendChild(el('p', 'empty', "Tu n'as rien à vendre. Ramasse les objets brillants sur les îles !"));
    for (const it of list) {
      const d = el('div', 'slot item'); d.append(el('div', 'em', it.emoji), el('div', 'nm', it.name), el('div', 'qty', '×' + it.n), el('div', 'ds', it.desc));
      const row = el('div', 'buyrow'); const b1 = el('button', 'btn small', 'Vendre 1'); b1.addEventListener('click', () => sellItem(it.id, 1)); const ba = el('button', 'btn small btn-primary', `Tout (${fmt(it.price * it.n)})`); ba.addEventListener('click', () => sellItem(it.id, it.n)); row.append(b1, ba); d.appendChild(row);
      d.appendChild(priceBar(it.price, "Prix à l'unité")); body.appendChild(d);
    }
    for (const isl of gifts) {
      const it = isl.gift, d = el('div', 'slot item found'); d.append(el('div', 'em', it.emoji), el('div', 'nm', it.name), el('div', 'isl', 'Trésor unique · ' + isl.name), el('div', 'ds', it.desc));
      const row = el('div', 'buyrow'); const b1 = el('button', 'btn small btn-primary', 'Vendre le trésor'); b1.addEventListener('click', () => { if (confirm(`Vendre ${it.name} pour ${fmt(ECO.giftValue)} ? Il disparaîtra de ta collection.`)) sellGift(isl); }); row.appendChild(b1); d.appendChild(row);
      d.appendChild(priceBar(ECO.giftValue)); body.appendChild(d);
    }
    const bulk = list.filter(i => !i.held && !i.ct), all = bulk.reduce((s, i) => s + i.price * i.n, 0);   // les objets de combat et les CT ne partent pas avec « Tout vendre »
    const sa = el('button', 'btn btn-primary', `💰 Tout vendre (objets) · ${fmt(all)}`); sa.disabled = !bulk.length; sa.title = 'Hors objets de combat et CT'; sa.addEventListener('click', () => { for (const it of itemsList(p)) if (!it.held && !it.ct) sellItem(it.id, it.n, true); renderShop(); });
    actions.appendChild(sa);
  } else if (v.role === 'ferry') {
    for (const isl of ISLANDS) {
      const ok = p.visited.has(isl.id), d = el('div', 'slot item' + (ok ? '' : ' locked'));
      d.append(el('div', 'em', ok ? '🏝️' : '❔'), el('div', 'nm', isl.name), el('div', 'isl', isl.region), el('div', 'ds', ok ? `Voyage direct vers ${isl.name}, ton navire t'attend sur place.` : "Pas encore visitée : rejoins-la une première fois en bateau."));
      if (ok) { const b = el('button', 'btn small btn-primary', `⛴️ Voyager · ${fmt(ECO.ferryPrice)}`); b.disabled = p.money < ECO.ferryPrice; b.addEventListener('click', () => ferryTo(isl)); const row = el('div', 'buyrow'); row.appendChild(b); d.appendChild(row); }
      body.appendChild(d);
    }
  }
}
/** le vendeur de CT : onglets (conseillées, offensif, zone, défensif, stratégique), filtre par type, recherche */
const scrollerOf = e => { for (let n = e; n && n !== document.body; n = n.parentElement) { const o = getComputedStyle(n).overflowY; if ((o === 'auto' || o === 'scroll') && n.scrollHeight > n.clientHeight) return n; } return null; };
const CTV = { tab: 'star', type: '', q: '' };
function renderCtShop(v, p, body) {
  const team = teamOf(p);
  const head = el('div', 'ct-head');
  const tabs = el('div', 'ct-tabs');
  for (const c of CT_CATS) { const b = el('button', 'btn small' + (CTV.tab === c.id ? ' btn-primary' : ''), `${c.icon} ${c.name} (${ctInCat(c.id).length})`); b.addEventListener('click', () => { CTV.tab = c.id; renderShop(); }); tabs.appendChild(b); }
  const types = [...new Set(ctInCat(CTV.tab).map(x => x.type))].sort((x, y) => x.localeCompare(y, 'fr'));
  const sel = el('select', 'ct-type'); sel.appendChild(new Option('Tous les types', '')); for (const t of types) sel.appendChild(new Option(t, t)); sel.value = types.includes(CTV.type) ? CTV.type : '';
  sel.addEventListener('change', () => { CTV.type = sel.value; fill(); });
  const q = el('input', 'ct-q'); q.type = 'search'; q.placeholder = '🔎 Chercher une capacité…'; q.value = CTV.q; q.addEventListener('input', () => { CTV.q = q.value; fill(); });
  const mine = el('label', 'ct-mine'); const cb = el('input'); cb.type = 'checkbox'; cb.checked = !!CTV.mine; cb.addEventListener('change', () => { CTV.mine = cb.checked; fill(); }); mine.append(cb, document.createTextNode(' Seulement pour mon équipe'));
  const row = el('div', 'ct-filters'); row.append(sel, q, mine);
  head.append(tabs, row); body.appendChild(head);
  body.appendChild(el('div', 'ds', 'Chaque CT s’achète une seule fois et sert à volonté : apprends-la à autant de Pokémon que tu veux, ici, depuis le Sac (onglet Objets) ou depuis la fiche du Pokémon (touche P). Un Pokémon peut apprendre les capacités de sa liste et celles de son type.'));
  const list = el('div', 'ct-list'); body.appendChild(list);
  const norm = t => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  function fill() {
    list.innerHTML = ''; const nq = norm(CTV.q.trim()); let n = 0;
    for (const x of ctInCat(CTV.tab)) {
      const it = ITEMS[x.id], M = MOVES[x.move]; if (!it || !M) continue;
      if (CTV.type && x.type !== CTV.type) continue;
      if (nq && !norm(M.name).includes(nq)) continue;
      const ok = team.filter(m => ctCompatible(m, x.move) && !m.moves.some(y => y.id === x.move));
      if (CTV.mine && !ok.length) continue;
      if (++n > 160) break;
      const owned = (p.items[x.id] || 0) > 0, d = el('div', 'slot item ct-card' + (x.star ? ' star' : ''));
      const info = M.cat === 'sta' ? 'Statut' : `${M.cat === 'phy' ? 'Physique' : 'Spéciale'} · ${M.pow || '—'}`;
      const hd = el('div', 'ct-hd'); hd.append(el('div', 'em', '💿'), el('div', 'nm', M.name));
      const tags = el('div', 'ct-tags'); tags.append(el('span', 'ct-chip', 'CT · ' + x.type), el('span', 'ct-chip', info + (M.prio ? ` · prio ${M.prio > 0 ? '+' : ''}${M.prio}` : '')));
      if (x.star) tags.appendChild(el('span', 'ct-chip ct-star', '⭐ Conseillée Duo'));
      d.append(hd, tags, el('div', 'ds', it.desc));
      d.appendChild(el('div', 'ds', ok.length ? '✔ Pour : ' + ok.map(m => m.name).join(', ') : '✖ Aucun Pokémon de ton équipe ne peut l’apprendre'));
      if (owned) { d.appendChild(el('div', 'ct-own', '✅ Possédée · réutilisable')); d.appendChild(ctLearnRow(p, x.id, () => { const sc = scrollerOf(body), y = sc && sc.scrollTop; fill(); if (sc) sc.scrollTop = y; })); }
      else { const r2 = el('div', 'buyrow'), bt = el('button', 'btn small btn-primary', 'Acheter'); bt.disabled = p.money < x.price; bt.title = fmt(x.price); bt.addEventListener('click', () => { const sc = scrollerOf(body), y = sc && sc.scrollTop; buyHeal(x, 1); if (sc) sc.scrollTop = y; }); r2.appendChild(bt); d.appendChild(r2); }
      d.appendChild(priceBar(x.price, 'Prix')); list.appendChild(d);
    }
    if (!n) list.appendChild(el('div', 'ds', 'Aucune CT ne correspond.'));
    else if (n > 160) list.appendChild(el('div', 'ds', 'Liste raccourcie : affine avec le type ou la recherche.'));
  }
  fill();
}
function buyHeal(h, n) {
  const p = cur(), cost = h.price * n; if (p.money < cost) { toast("💸 Pas assez d'argent !"); return; }
  p.money -= cost; p.items[h.id] = (p.items[h.id] || 0) + n; Sound.coins(); toast(`🛒 +${n} ${ITEMS[h.id].name} (−${fmt(cost)})`); renderShop(); updateHUD(true); saveGame();
}
function buyBall(b, n) {
  const p = cur(), cost = b.price * n; if (p.money < cost) { toast('💸 Pas assez d\'argent !'); return; }
  p.money -= cost; p.balls[b.id] = (p.balls[b.id] || 0) + n; Sound.coins(); toast(`🛒 +${n} ${b.name} (−${fmt(cost)})`); renderShop(); updateHUD(true); saveGame();
}
function sellMons() {
  const p = cur(), sold = p.mons.filter(m => monSel.has(m.uid) && !inTeam(p, m) && !m.fav); if (!sold.length) return;   // les favoris ne partent jamais
  const total = sold.reduce((s, m) => s + monValue(m), 0), precious = sold.filter(m => m.shiny || m.alpha || m.legend);
  if (precious.length && !confirm(`Attention : ta sélection contient ${precious.length} Pokémon précieux (shiny, alpha ou légendaire). Vendre quand même pour ${fmt(total)} ?`)) return;
  const soldIds = new Set(sold.map(m => m.uid)); p.mons = p.mons.filter(m => !soldIds.has(m.uid)); p.money += total; monSel.clear();
  gainXp(p, total / 20); Sound.coins(); Sound.jingle('coin'); confetti(['#ffcb05', '#ffe680', '#ffffff']);
  toast(`💰 ${sold.length} Pokémon vendu(s) : +${fmt(total)}`); addLog(`💰 ${p.cfg.pseudo} a vendu ${sold.length} Pokémon pour ${fmt(total)}.`, 'gold');
  renderShop(); updateHUD(true); saveGame();
}
function sellItem(id, n, quiet = false) {
  const p = cur(), have = p.items[id] || 0; n = Math.min(n, have); if (!n) return;
  const total = ITEMS[id].price * n; p.items[id] = have - n; if (!p.items[id]) delete p.items[id]; p.money += total; gainXp(p, total / 20); Sound.coins();
  Sound.blip(); if (!quiet) { toast(`💰 ${n} × ${ITEMS[id].name} : +${fmt(total)}`); renderShop(); } updateHUD(true); saveGame();
}
function sellGift(isl) { const p = cur(); p.giftsOwned.delete(isl.gift.id); p.money += ECO.giftValue; gainXp(p, ECO.giftValue / 20); Sound.gotcha(); toast(`💰 ${isl.gift.name} vendu : +${fmt(ECO.giftValue)}`); renderShop(); updateHUD(true); saveGame(); }
function ferryTo(isl) {
  const p = cur(); if (p.money < ECO.ferryPrice) return;
  p.money -= ECO.ferryPrice; closeModal('shopModal');
  const a = Math.atan2(-isl.z, -isl.x); let rr = isl.R * 1.6 + 30, x, z;
  for (let k = 0; k < 60; k++) { x = isl.x + Math.cos(a) * rr; z = isl.z + Math.sin(a) * rr; if (!boatBlocked(x, z, 0)) break; rr += 10; }
  p.pos.set(x, 0, z); p.heading = Math.atan2(isl.x - x, isl.z - z); p.speed = 0; p.angVel = 0;
  if (ADV.active && p.adv) { p.adv.flags.boatBall = false; p.ship.root.visible = true; p.ship.root.scale.setScalar(1); }
  p.mode = 'boat'; p.island = null; seatTrainer(p.trainer, p.ship);
  camera.position.set(x - Math.sin(p.heading) * 36, 18, z - Math.cos(p.heading) * 36); camLook.set(x, 6, z);
  Sound.splash(); toast(`⛴️ Le ferry t'a déposé près de ${isl.name} !`); addLog(`⛴️ ${p.cfg.pseudo} a pris le ferry pour ${isl.name}.`); updateHint(); updateHUD(true); saveGame();
}

/* ---------- Lots ---------- */
function renderLots() {
  const wins = lotWins(), list = $('lotsList'); list.innerHTML = '';
  $('lotsInfo').textContent = `Chances par capture : ${Math.round(CFG.lotChance * 100)} % (Pokémon normal) · ${Math.round(CFG.lotChanceShiny * 100)} % (shiny) · ${Math.round(CFG.lotChanceLegend * 100)} % (légendaire). Les gagnants sont mémorisés sur cet ordinateur.`;
  for (const l of LOTS) {
    const row = el('div', 'lotrow'), im = el('img'); im.src = l.img; const info = el('div');
    const left = lotLeft(l); info.appendChild(el('div', 'big-name', l.name)); info.appendChild(el('div', 'muted', `${l.sub} · ${left === Infinity ? 'illimité' : left + ' / ' + l.stock + ' restant(s)'}`));
    const w = wins.filter(x => x.lot === l.id), wl = el('div', 'winners');
    wl.textContent = w.length ? w.map(x => `🏆 ${x.pseudo} — ${x.mon}${x.shiny ? ' ✨' : ''} ${x.island} (${new Date(x.date).toLocaleString('fr-FR')})`).join('\n') : 'Pas encore de gagnant.';
    wl.style.whiteSpace = 'pre-line'; info.appendChild(wl); row.append(im, info); list.appendChild(row);
  }
}
$('lotsBtn').addEventListener('click', () => { renderLots(); openModal('lotsModal'); });
$('lotsReset').addEventListener('click', () => { if (confirm('Remettre tous les lots en jeu ? La liste des gagnants sera effacée.')) { saveWins([]); renderLots(); renderHomeLots(); toast('♻️ Les lots sont de nouveau en jeu !'); } });
let pendingLot = null;
function rollLot(p, w) {
  const ch = w.legend ? CFG.lotChanceLegend : (w.shiny || w.alpha) ? CFG.lotChanceShiny : CFG.lotChance;
  if (Math.random() >= ch) return null;
  const avail = LOTS.filter(l => lotLeft(l) > 0); if (!avail.length) return null;
  let r = Math.random() * avail.reduce((s, l) => s + l.weight, 0), lot = avail[0];
  for (const l of avail) { r -= l.weight; if (r <= 0) { lot = l; break; } }
  const win = { lot: lot.id, pseudo: p.cfg.pseudo, mon: w.mon.name, shiny: w.shiny, island: w.isl.onName, date: new Date().toISOString() };
  const all = lotWins(); all.push(win); saveWins(all); p.lots.push(win);
  return lot;
}
function showLot(l) {
  $('lotImg').src = l.img; $('lotImg').style.setProperty('--lc', l.color);
  $('lotDesc').textContent = `${cur().cfg.pseudo} remporte : ${l.name} (${l.sub}) ! Montre cet écran à l'organisateur pour récupérer ton lot.`;
  openModal('lotModal'); Sound.lot(); confetti([l.color, l.color2, '#ffffff', '#ffcb05']);
  addLog(`🏆 ${cur().cfg.pseudo} a gagné le lot « ${l.name} » !`, 'lot');
}

/* ---------- Carte du monde ---------- */
function drawWorldMap(cv, opts) {
  const g = cv.getContext('2d'), W = cv.width, c = W / 2, p = cur();
  const range = opts.range, cx = opts.center ? opts.center.x : 0, cz = opts.center ? opts.center.z : 0, s = (c - 16) / range, P = (x, z) => [c + (x - cx) * s, c + (z - cz) * s];
  g.clearRect(0, 0, W, W); g.save();
  if (opts.round) { g.beginPath(); g.arc(c, c, c - 3, 0, TAU); g.clip(); }
  const grd = g.createRadialGradient(c, c, 20, c, c, c * 1.2); grd.addColorStop(0, '#1f78b4'); grd.addColorStop(1, '#082846'); g.fillStyle = grd; g.fillRect(0, 0, W, W);
  g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 2; for (let r = 500; r < 3000; r += 500) { g.beginPath(); g.arc(P(0, 0)[0], P(0, 0)[1], r * s, 0, TAU); g.stroke(); }
  const fs = opts.round ? 24 : 26;
  const label = (txt, x, y, col = '#fff', size = fs) => { g.font = `700 ${size}px Fredoka, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 6; g.strokeStyle = 'rgba(5,15,35,0.92)'; g.strokeText(txt, x, y); g.fillStyle = col; g.fillText(txt, x, y); };
  // port
  { const [x, y] = P(-100, 21); g.fillStyle = '#c8955a'; g.fillRect(x, y, Math.max(10, 200 * s), Math.max(8, 107 * s)); g.strokeStyle = '#fff'; g.lineWidth = 2; g.strokeRect(x, y, Math.max(10, 200 * s), Math.max(8, 107 * s)); const [px, py] = P(0, 60); label('⚓ Port', px, py + Math.max(14, 60 * s), '#ffcb05'); }
  for (const isl of ISLANDS) {
    const [x, y] = P(isl.x, isl.z), rr = Math.max(isl.R * s, opts.round ? 6 : 9);
    if (x < -80 || y < -80 || x > W + 80 || y > W + 80) continue;
    g.fillStyle = isl.mapColor; g.beginPath(); g.arc(x, y, rr, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 2.5; g.stroke();
    const ty = y + rr + fs * 0.75; label(isl.mapName, x, ty);
    if (p && !opts.round) {
      const gift = p.inventory.has(isl.gift.id), leg = p.mons.some(m => m.dex === isl.legend.dex || m.dex === isl.legend.alt?.dex), vis = p.visited.has(isl.id);
      label(`${vis ? '' : '❔ '}${gift ? '🎁' : ''}${leg ? '⭐' : ''} ${isl.region}`, x, ty + 26, '#ffcb05', 20);
    }
  }
  for (const v of visitors) { const [x, y] = P(v.pos.x, v.pos.z); g.fillStyle = '#cfd6e6'; g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); }
  const arrow = (x, y, ang, col, size) => { g.save(); g.translate(x, y); g.rotate(ang); g.beginPath(); g.moveTo(size, 0); g.lineTo(-size * 0.7, size * 0.65); g.lineTo(-size * 0.35, 0); g.lineTo(-size * 0.7, -size * 0.65); g.closePath(); g.fillStyle = col; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore(); };
  for (const q of players) { if (q === p) continue; const [x, y] = P(q.pos.x, q.pos.z); g.fillStyle = q.cfg.hullColor; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); }
  if (p) {
    if (p.mode === 'boat') { const [x, y] = P(p.pos.x, p.pos.z); arrow(x, y, Math.atan2(Math.cos(p.heading), Math.sin(p.heading)), p.cfg.hullColor, 20); }
    else { const [bx, by] = P(p.pos.x, p.pos.z); g.fillStyle = p.cfg.hullColor; g.fillRect(bx - 6, by - 6, 12, 12); const [x, y] = P(p.tpos.x, p.tpos.z); arrow(x, y, Math.atan2(Math.cos(p.tyaw), Math.sin(p.tyaw)), '#ffcb05', 16); }
  }
  g.restore();
  if (opts.round) {
    g.lineWidth = 6; g.strokeStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.arc(c, c, c - 4, 0, TAU); g.stroke();
    [['N', c, 26, '#ffcb05'], ['S', c, W - 26, '#fff'], ['E', W - 26, c, '#fff'], ['O', 26, c, '#fff']].forEach(([t, x, y, col]) => label(t, x, y, col, 30));
  }
}
function toggleMap() { Sound.sfx('book', 0.5); if (openModals.has('mapModal')) closeModal('mapModal'); else { drawWorldMap($('worldMap'), { range: 2350 }); openModal('mapModal'); } }
$('mapBtn').addEventListener('click', toggleMap);
$('minimap').addEventListener('click', toggleMap);

/* ---------- Partage ---------- */
$('exportBtn').addEventListener('click', () => {
  const p = cur(); $('exportCode').value = encodeCfg(p.cfg);
  $('exportTitle').textContent = `Code du navire « ${p.cfg.shipName} » de ${p.cfg.pseudo}. Envoie-le à un ami : il le colle dans son jeu pour voir ton bateau !`;
  $('copyMsg').textContent = ''; $('importMsg').textContent = ''; openModal('exportModal');
});
$('copyBtn').addEventListener('click', () => {
  const ta = $('exportCode'), done = () => { $('copyMsg').textContent = '✅ Copié !'; Sound.blip(); };
  if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(ta.value).then(done).catch(() => { ta.select(); document.execCommand('copy'); done(); });
  else { ta.select(); document.execCommand('copy'); done(); }
});
$('importBtn').addEventListener('click', () => tryImport('importCode', 'importMsg'));

/* ---------- Heure / son / qualité / aide ---------- */
function nextTimeOfDay() { const stops = [[7, '🌅 Le soleil se lève'], [12.5, '☀️ Plein midi'], [18.7, '🌇 Coucher de soleil'], [22.5, '🌙 Nuit étoilée']]; const n = stops.find(s => s[0] > G.hour + 0.05) || stops[0]; G.hour = n[0]; toast(n[1]); Sound.blip(); }
function toggleMute() { Sound.setMuted(!Sound.muted); $('muteBtn').innerHTML = (Sound.muted ? '🔇 Muet' : '🔊 Son') + ` <kbd data-k="mute">${keyOf('mute')}</kbd>`; toast(Sound.muted ? '🔇 Son coupé' : '🔊 Son activé'); }
const QUAL = [['ultra', '💎 Qualité : Ultra'], ['haute', '✨ Qualité : Haute'], ['normale', '⚡ Qualité : Normale']];
$('qualBtn').addEventListener('click', () => { const i = (QUAL.findIndex(q => q[0] === G.quality) + 1) % QUAL.length; setQuality(QUAL[i][0]); $('qualBtn').textContent = QUAL[i][1]; toast(QUAL[i][1]); });
$('timeBtn').addEventListener('click', nextTimeOfDay);
$('muteBtn').addEventListener('click', toggleMute);
$('helpBtn').addEventListener('click', () => openModal('helpModal'));

/* =====================================================================
   RENCONTRE & CAPTURE
   ===================================================================== */
let enc = null;   // combat en cours (géré par combat-ui.js)
function startEncounter(w) {
  const p = cur(); prepPlayer(p);
  const fit = teamOf(p).some(m => m.hp > 0);
  if (!fit && !totalBalls(p)) { toast(teamOf(p).length ? "⚠️ Ton équipe est K.O. et tu n'as plus de balls ! Retourne au port." : "⚠️ Tu n'as plus de balls ! Retourne au port en acheter chez Gaston.", 4000); return; }
  startBattle(w);
}
function endEncounter() {}
/** un Pokémon agressif t'a rattrapé : combat (sauf si l'équipe est K.O., pour ne pas coincer le joueur) */
function wildTouch(w) {
  const p = cur(); if (!p || enc || !teamOf(p).some(m => m.hp > 0)) return false;
  toast(`❗ ${w.mon.name} sauvage te fonce dessus !`, 1800); startEncounter(w); return true;
}
initCombat({ healPlaceName: () => ADV.active ? healPlaceName() : "au Centre Pokémon du port", cur, toast, addLog, saveGame, updateHUD: f => updateHUD(f), gainXp, openModal, closeModal, monTags, Sound, confetti, onCaptured, whiteout,
  onStart: s => { enc = s; if (document.pointerLockElement) document.exitPointerLock(); for (const k in keys) keys[k] = false; },
  onEnd: () => { enc = null; } });
/** Appelé par le combat quand un Pokémon est capturé */
function onCaptured(rec, ball, w, joined) {
  const p = cur(), val = monValue(rec); gainXp(p, 20 + val / 10);
  const lot = rollLot(p, w);
  addLog(`🔴 ${p.cfg.pseudo} a capturé ${rec.name}${w.shiny ? ' ✨ shiny' : ''}${w.alpha ? ' α alpha' : ''}${w.legend ? ' (légendaire !)' : ''} — valeur ${fmt(val)}`, w.shiny || w.legend || w.alpha ? 'gold' : '');
  showCaptureResult(rec, ball, w, joined);
  if (lot) pendingLot = lot;
  if (w.legend) { if (w.isl.legend) p.legendsToday.add(w.isl.id); } else scheduleRespawn(w.isl, cur);   // (légendaires de l'aventure : pas de limite par jour)
  updateHUD(true); saveGame();
}
/** Toute l'équipe est K.O. : retour au Centre Pokémon du port (équipe soignée) */
function whiteout() {
  if (ADV.active) {
    const p = cur(); if (p.mode === 'boat') { p.mode = 'foot'; unseatTrainer(p.trainer); } if (hasBoat(p)) moorAtBrume(p); clearCourse(); placeHeal(p); p.tvy = 0; healAll(p); snapCam();
    toast(`🏥 Tu te réveilles ${healPlaceName()}. Ton équipe est soignée.`, 4500); updateHUD(true); saveGame(); return;
  }
  const p = cur(), slot = PORT_SLOTS[players.indexOf(p) % PORT_SLOTS.length];
  p.pos.set(slot.x, 0, slot.z); p.heading = Math.PI; p.speed = 0; p.angVel = 0;
  p.mode = 'foot'; p.island = PORT; p.anchor = { x: slot.x, z: 26 }; p.tpos.set(slot.x, PIER_Y, 26); p.tvy = 0; p.tyaw = Math.PI;
  unseatTrainer(p.trainer); p.trainer.group.position.copy(p.tpos);
  camera.position.set(p.tpos.x, p.tpos.y + 5, p.tpos.z + 10); camLook.copy(p.tpos);
  toast('🏥 Infirmière Iluna a soigné ton équipe. Tes Pokémon sont en pleine forme !', 4500);
  addLog(`🏥 ${p.cfg.pseudo} est revenu au Centre Pokémon du port.`); updateHint(); updateHUD(true); saveGame();
}
function showCaptureResult(rec, ball, w, joined) {
  const card = $('resultCard'); card.innerHTML = '';
  card.appendChild(el('div', 'kicker', rec.shiny ? '✨ Gotcha ! Un shiny ! ✨' : rec.alpha ? '🔥 Gotcha ! Un Alpha ! 🔥' : rec.legend ? '⭐ Gotcha ! Un légendaire ! ⭐' : '🎉 Gotcha !'));
  card.appendChild(monImgEl(rec, 'big-img'));
  card.appendChild(el('div', 'big-name', `${rec.name} a été capturé !`));
  const tg = el('div', 'tags center'); monTags(rec, tg); card.appendChild(tg);
  card.appendChild(el('p', 'desc', `Niveau ${rec.level} · capturé avec une ${ball.name} ${w.isl.onName}.`));
  card.appendChild(el('div', 'big-price', `💰 Valeur : ${fmt(monValue(rec))}`));
  if (joined) card.appendChild(el('p', 'desc', `⚔️ ${rec.name} rejoint ton équipe !`)); else card.appendChild(el('p', 'desc', `📦 Ton équipe est complète : ${rec.name} est envoyé dans ta collection (touche P pour gérer l'équipe).`));
  const btn = el('button', 'btn btn-primary btn-big', 'Continuer'); btn.addEventListener('click', () => closeModal('resultModal')); card.appendChild(btn);
  openModal('resultModal'); if (rec.shiny || rec.legend || rec.alpha) confetti();
}

/* =====================================================================
   ENTRÉES
   ===================================================================== */
const keys = {};
/** même touche, mais vue comme la touche par défaut de son action (les menus, dialogues et combats lisent Z/Q/S/D/E…) */
const VK = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', act: 'KeyE', jump: 'Space' };
function virtualKey(e, act) {
  let code = e.code;
  if (act && VK[act]) code = VK[act];
  else if (['KeyW', 'KeyS', 'KeyA', 'KeyD', 'KeyE', 'Space'].includes(code) && code !== 'Space') code = 'Unbound' + code;   // cette touche sert à autre chose maintenant
  if (code === e.code) return e;
  return { code, key: e.key, repeat: e.repeat, shiftKey: e.shiftKey, ctrlKey: e.ctrlKey, altKey: e.altKey, target: e.target, preventDefault: () => e.preventDefault(), stopPropagation: () => e.stopPropagation() };
}
addEventListener('keydown', e => {
  if (e.target.matches && e.target.matches('input,textarea,select')) return;
  if (state !== 'play') return;
  if (CEL.frame) { CEL.focus(); return; }   // les touches vont au monde 2D
  const act = actOf(e.code), ve = virtualKey(e, act);
  if (dialogKey(ve)) return;
  if (e.code === 'Tab') { e.preventDefault(); if (!uiBlocked()) nextPlayer(); return; }
  if (openModals.has('lotModal')) { if (e.code === 'Enter' || e.code === 'Escape') closeModal('lotModal'); return; }
  if (openModals.has('resultModal')) { if (e.code === 'Enter' || e.code === 'Escape' || e.code === 'Space') { e.preventDefault(); closeModal('resultModal'); } return; }
  if (enc) { if (!document.getElementById('learnBox').classList.contains('hidden') || !document.getElementById('evoBox').classList.contains('hidden')) return; if (battleKey(ve)) e.preventDefault(); return; }
  if (e.code === 'Escape') { const last = [...openModals].pop(); if (last) closeModal(last); else if (ADV.active && !ADV.lock) openAdvMenu(); return; }
  if (act === 'bag') { toggleBag(); return; }
  if (act === 'map') { if (ADV.active) { if (openModals.has('regionMap')) closeModal('regionMap'); else if (!ADV.lock && !enc) showWorldMap(); } else toggleMap(); return; }
  if (act === 'team') { openTeam(); return; }
  if (act === 'dex') { openDex(); return; }
  if (act === 'lots') { if (openModals.has('lotsModal')) closeModal('lotsModal'); else { renderLots(); openModal('lotsModal'); } return; }
  if (uiBlocked()) return;
  if (act && HELD[act]) keys[HELD[act]] = true;
  if (e.code.startsWith('Arrow')) keys[e.code] = true;
  if (e.code === 'Space' || e.code.startsWith('Arrow') || act) e.preventDefault();
  if (e.repeat) return;
  if (act === 'cap' && ADV.active && hasBoat(cur()) && !(cur().island && cur().island.interior)) { openCap(near.embark); return; }   // près du bateau : choisir une île fait aussi embarquer
  if (act === 'ball' && ADV.active) { boatBallKey(cur()); return; }
  if (act === 'comp') { compKey(); return; }
  if (act === 'act') interact();
  else if (act === 'time') nextTimeOfDay();
  else if (act === 'mute') toggleMute();
});
addEventListener('keyup', e => { const act = actOf(e.code); if (act && HELD[act]) keys[HELD[act]] = false; if (e.code.startsWith('Arrow')) keys[e.code] = false; });

/* =====================================================================
   MANETTE (disposition « standard » : Xbox, PlayStation, Switch Pro…)
   Elle passe par les mêmes commandes que le clavier :
   · en jeu : stick gauche / croix = se déplacer, stick droit = caméra, A = parler, B ou RT = courir, X = sauter,
     Y = équipe, LB = sac, RB = carte, Start = menu, Select = Pokédex ;
   · dialogues et combats : croix / stick = flèches, A = valider, B = retour ;
   · fenêtres (boutique, options, sauvegardes…) : la croix déplace une sélection bien visible, A clique, B ferme.
   ===================================================================== */
const PAD = { prev: [], dir: '', dirT: 0, moving: false, run: false, jump: false, focus: null };
const PAD_KEY = { Enter: 'Enter', Escape: 'Escape', ArrowUp: 'ArrowUp', ArrowDown: 'ArrowDown', ArrowLeft: 'ArrowLeft', ArrowRight: 'ArrowRight', KeyE: 'e', KeyI: 'i', KeyC: 'c', KeyP: 'p', KeyX: 'x' };
function padKey(code) { code = boundFromDefault(code); const o = { code, key: PAD_KEY[code] || '', bubbles: true, cancelable: true }; dispatchEvent(new KeyboardEvent('keydown', o)); dispatchEvent(new KeyboardEvent('keyup', o)); }
addEventListener('pointermove', () => { if (PAD.used) { PAD.used = false; padFocus(null); } });   // la souris reprend la main
addEventListener('gamepadconnected', e => { toast(`🎮 Manette connectée : ${(e.gamepad.id || '').replace(/\(.*$/, '').trim() || 'manette'}`, 3200); });
/** éléments cliquables visibles d'une fenêtre */
function padItems(scope) {
  return [...scope.querySelectorAll('button, input[type=range], [data-pad], .chip, a[href]')]
    .filter(el => !el.disabled && !el.closest('.hidden') && el.getClientRects().length && getComputedStyle(el).visibility !== 'hidden');
}
function padFocus(el) {
  if (PAD.focus && PAD.focus !== el) PAD.focus.classList.remove('pad-focus');
  PAD.focus = el; if (!el) return;
  el.classList.add('pad-focus'); try { el.focus({ preventScroll: true }); } catch { }
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
/** sélection spatiale : l'élément le plus proche dans la direction demandée */
function padMove(scope, dx, dy) {
  const items = padItems(scope); if (!items.length) return;
  let cur = PAD.focus && items.includes(PAD.focus) ? PAD.focus : null;
  if (!cur) { padFocus(items.find(el => el.classList.contains('on') || el.classList.contains('sel')) || items[0]); return; }
  if (cur.type === 'range' && dx) { if (dx > 0) cur.stepUp(); else cur.stepDown(); cur.dispatchEvent(new Event('input', { bubbles: true })); cur.dispatchEvent(new Event('change', { bubbles: true })); return; }
  const a = cur.getBoundingClientRect(), ax = a.left + a.width / 2, ay = a.top + a.height / 2;
  let best = null, bs = Infinity;
  for (const el of items) {
    if (el === cur) continue;
    const r = el.getBoundingClientRect(), vx = r.left + r.width / 2 - ax, vy = r.top + r.height / 2 - ay;
    const along = vx * dx + vy * dy; if (along <= 4) continue;
    const s = along + Math.abs(vx * dy - vy * dx) * 2.5; if (s < bs) { bs = s; best = el; }
  }
  if (best) padFocus(best);
}
/** fenêtre « du dessus » où naviguer à la croix, ou null */
function padScope() {
  if (openModals.size) return $([...openModals].pop());
  if (state === 'create') return $('advCreate');
  if (state === 'home' && $('titleScreen') && !$('titleScreen').classList.contains('hidden')) return null;
  if (state !== 'play') { const h = $('home'); return h && !h.classList.contains('hidden') ? h : null; }
  return null;
}
function pollPad(dt) {
  const pads = navigator.getGamepads ? navigator.getGamepads() : [];
  let gp = null; for (const g of pads) if (g && g.connected) { gp = g; break; }
  if (!gp) { if (PAD.moving) { keys.KeyW = keys.KeyS = keys.KeyA = keys.KeyD = false; PAD.moving = false; } return; }
  const B = i => !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
  const prev = PAD.prev, now = gp.buttons.map((_, i) => B(i)), edge = i => now[i] && !prev[i]; PAD.prev = now;
  const dead = (x, y, d = 0.24) => { const m = Math.hypot(x, y); return m < d ? [0, 0] : [x * (m - d) / (1 - d) / m, y * (m - d) / (1 - d) / m]; };   // zone morte ronde, puis 0..1 continu
  const [lx, ly] = dead(gp.axes[0] || 0, gp.axes[1] || 0), [rx, ry] = dead(gp.axes[2] || 0, gp.axes[3] || 0);
  const dpx = (B(15) ? 1 : 0) - (B(14) ? 1 : 0), dpy = (B(13) ? 1 : 0) - (B(12) ? 1 : 0);
  const box = enc ? ['learnBox', 'evoBox'].map($).find(b => b && !b.classList.contains('hidden')) : null;   // apprendre une capacité, évolution : des boutons
  const dock = enc && !box && !DLG.open ? $('bDock') : null;   // menu de combat (Attaque, Pokémon, Sac, Fuite) : sélection à la croix
  if (now.some(Boolean) || lx || ly || rx || ry) PAD.used = true;
  const scope = box || dock || padScope(), talking = !box && !dock && (DLG.open || !!enc), playing = state === 'play' && !uiBlocked();
  if (playing) {
    // déplacement : les mêmes touches que le clavier
    const mx = dpx || (Math.abs(lx) > 0.3 ? Math.sign(lx) : 0), my = dpy || (Math.abs(ly) > 0.3 ? Math.sign(ly) : 0);
    keys.KeyW = my < 0; keys.KeyS = my > 0; keys.KeyA = mx < 0; keys.KeyD = mx > 0; PAD.moving = true;
    keys.ShiftLeft = B(1) || B(7); keys.Space = B(2); PAD.run = PAD.jump = true;
    const p = cur();
    if (p && (rx || ry)) {
      if (p.mode === 'foot') { p.camYaw -= rx * dt * 2.8 * OPT.cam; p.camPitch = clamp(p.camPitch + ry * dt * 1.6 * OPT.cam, -0.15, 1.25); }
      else { p.boatYawOff -= rx * dt * 2.4; lastDragT = G.time; }
    }
    if (edge(0)) padKey('KeyE'); if (edge(3)) padKey('KeyP'); if (edge(4)) padKey('KeyI'); if (edge(5)) padKey('KeyC'); if (edge(8)) padKey('KeyX'); if (edge(9)) padKey('Escape');
    padFocus(null); return;
  }
  if (PAD.moving) { keys.KeyW = keys.KeyS = keys.KeyA = keys.KeyD = false; PAD.moving = false; }
  if (PAD.run) { keys.ShiftLeft = false; PAD.run = false; } if (PAD.jump) { keys.Space = false; PAD.jump = false; }
  // directions (croix ou stick), avec répétition quand on maintient
  const sx = dpx || (Math.abs(lx) > 0.55 ? Math.sign(lx) : 0), sy = dpy || (Math.abs(ly) > 0.55 ? Math.sign(ly) : 0);
  const dir = sy ? (sy < 0 ? 'ArrowUp' : 'ArrowDown') : sx ? (sx < 0 ? 'ArrowLeft' : 'ArrowRight') : '';
  let fire = false;
  if (dir !== PAD.dir) { PAD.dir = dir; PAD.dirT = 0.38; fire = !!dir; } else if (dir) { PAD.dirT -= dt; if (PAD.dirT <= 0) { PAD.dirT = 0.11; fire = true; } }
  if (talking || !scope) {   // dialogues, combats, écran titre : des flèches et Entrée / Échap
    padFocus(null);
    if (fire) padKey(dir);
    if (edge(0)) padKey('Enter'); if (edge(1)) padKey('Escape'); if (edge(9) && !talking) padKey('Enter');
    return;
  }
  if (PAD.used && (!PAD.focus || !PAD.focus.isConnected || !scope.contains(PAD.focus) || !PAD.focus.getClientRects().length)) padMove(scope, 0, 0);   // une fenêtre s'ouvre : quelque chose est déjà sélectionné
  if (fire) padMove(scope, dir === 'ArrowLeft' ? -1 : dir === 'ArrowRight' ? 1 : 0, dir === 'ArrowUp' ? -1 : dir === 'ArrowDown' ? 1 : 0);
  if (edge(0)) { if (dock && dock.querySelector('.busy, [data-busy]')) padKey('Enter'); else if (PAD.focus && scope.contains(PAD.focus) && !PAD.focus.disabled) PAD.focus.click(); else if (dock) padKey('Enter'); else padMove(scope, 0, 1); }
  if (dock && edge(2)) padKey('Enter');   // X : faire défiler le texte du combat
  if (edge(1) || edge(9)) { if (dock) padKey('Escape'); else if (openModals.size) closeModal([...openModals].pop()); padFocus(null); }
}

addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
const camLook = new THREE.Vector3().copy(controls.target);
let dragging = false, lastDragT = -10;
canvas.addEventListener('pointerdown', e => {
  if (state !== 'play' || uiBlocked()) return; dragging = true; lastDragT = G.time;
  const p = cur(); if (p.mode === 'foot' && !document.pointerLockElement && e.button === 0) lockMouse();
});
/* Souris : on demande le mouvement « brut » (sans l'accélération de Windows, qui rend la caméra
   tantôt ultra rapide, tantôt molle). Si le navigateur ne sait pas, verrouillage normal. */
function lockMouse() {
  const plain = () => { try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => { }); } catch (err) { } };
  try { const r = canvas.requestPointerLock({ unadjustedMovement: true }); if (r && r.catch) r.catch(plain); } catch (err) { plain(); }
}
let lockChangedAt = 0;
document.addEventListener('pointerlockchange', () => { lockChangedAt = performance.now(); });
addEventListener('pointerup', () => { dragging = false; lastDragT = G.time; });
addEventListener('mousemove', e => {
  if (state !== 'play') return;
  const locked = document.pointerLockElement === canvas; if (!locked && !dragging) return;
  // juste après le verrouillage, et lors des « sauts » parasites de Chrome, movementX vaut n'importe quoi : on ignore
  if (performance.now() - lockChangedAt < 120) return;
  let dx = e.movementX || 0, dy = e.movementY || 0;
  if (Math.abs(dx) > 400 || Math.abs(dy) > 400) return;
  dx = clamp(dx, -120, 120); dy = clamp(dy, -120, 120);
  const p = cur();
  if (p.mode === 'foot') { p.camYaw -= dx * 0.0045 * OPT.cam; p.camPitch = clamp(p.camPitch + dy * 0.0035 * OPT.cam, -0.15, 1.25); }
  else { p.boatYawOff -= dx * 0.005; lastDragT = G.time; }
});
canvas.addEventListener('wheel', e => {
  if (state !== 'play' || enc) return; e.preventDefault();
  const p = cur(), k = Math.exp(e.deltaY * 0.001);
  if (p.mode === 'foot') p.camDist = clamp(p.camDist * k, 4, 24); else p.boatCamDist = clamp(p.boatCamDist * k, 16, 90);
}, { passive: false });

/* =====================================================================
   NAVIGATION
   ===================================================================== */
const near = { island: null, embark: false, wild: null, vendor: null };
let lastReefToast = -10;
const HULL_PTS = [[0, 0], [7.8, 0], [-6.4, 0], [0, 2.9], [0, -2.9], [4.5, 2.2], [4.5, -2.2], [-4.5, 2.6], [-4.5, -2.6]];
function boatBlocked(x, z, h) {
  const fx = Math.sin(h), fz = Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
  for (const [a, b] of HULL_PTS) { const px = x + fx * a + rx * b, pz = z + fz * a + rz * b; if (terrainHeightAt(px, pz) > -2.0) return '🪸 Attention, haut-fond ! Le navire touche le rivage.'; }
  for (const c of boatColliders) { const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + 5) ** 2) return '🧊 Obstacle droit devant !'; }
  return null;
}
function otherShips(p) { const out = []; for (const q of players) if (q !== p) out.push(q.pos); for (const v of visitors) out.push(v.pos); return out; }

const wake = { list: [], idx: 0, acc: 0 };
{
  const geo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  for (let i = 0; i < 260; i++) { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: softTex, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); m.visible = false; m.renderOrder = 3; scene.add(m); wake.list.push({ m, life: 0, max: 1, x: 0, z: 0, s0: 1, s1: 3, vx: 0, vz: 0, o: 0.7 }); }
}
function spawnWake(x, z, s0, s1, life, o, vx = 0, vz = 0) { const w = wake.list[wake.idx]; wake.idx = (wake.idx + 1) % wake.list.length; Object.assign(w, { life: 0, max: life, x, z, s0, s1, o, vx, vz }); w.m.visible = true; }
function updateWake(dt) {
  for (const w of wake.list) {
    if (!w.m.visible) continue;
    w.life += dt; const k = w.life / w.max; if (k >= 1) { w.m.visible = false; continue; }
    w.x += w.vx * dt; w.z += w.vz * dt; const s = lerp(w.s0, w.s1, k);
    w.m.scale.set(s, 1, s); w.m.position.set(w.x, waveH(w.x, w.z, G.time) + 0.12, w.z); w.m.material.opacity = w.o * (1 - k) * (1 - k) * (1 - G.night * 0.6);
  }
}
function boatPhysics(p, dt) {
  const f = keys.KeyW || keys.ArrowUp, b = keys.KeyS || keys.ArrowDown, l = keys.KeyA || keys.ArrowLeft, r = keys.KeyD || keys.ArrowRight, turbo = keys.ShiftLeft || keys.ShiftRight;
  // courant guide : dans le sillage lumineux, le bateau est porté (plus vite, et il suit la route tout seul)
  const cu = ADV.active ? currentAt(p.pos.x, p.pos.z, p.heading) : null;
  if (cu) {
    if (!l && !r) p.heading = lerpAngle(p.heading, Math.atan2(cu.dx, cu.dz), 1 - Math.exp(-dt * 1.6 * cu.k));
    p.speed += 22 * cu.k * dt; p.pos.x += (cu.cx - p.pos.x) * Math.min(1, dt * 0.5 * cu.k); p.pos.z += (cu.cz - p.pos.z) * Math.min(1, dt * 0.5 * cu.k);
  }
  const maxF = (turbo ? 62 : 40) + (cu ? 55 * cu.k : 0);
  if (f) p.speed += (turbo ? 20 : 12) * dt;
  if (b) p.speed -= (p.speed > 0 ? 18 : 8) * dt;
  if (!f && !b) p.speed -= Math.sign(p.speed) * Math.min(Math.abs(p.speed), 3.5 * dt);
  if (p.speed > maxF) p.speed = lerp(p.speed, maxF, dt * 2);
  p.speed = clamp(p.speed * (1 - 0.1 * dt), -10, Math.max(62, maxF));
  const steer = (l ? 1 : 0) - (r ? 1 : 0), sf = 0.3 + 0.7 * Math.min(1, Math.abs(p.speed) / 10), dir = p.speed < -0.3 ? -1 : 1;
  p.angVel = lerp(p.angVel, steer * 0.85 * sf * dir, 1 - Math.exp(-dt * 2.5));
  const nh = p.heading + p.angVel * dt, fx = Math.sin(nh), fz = Math.cos(nh);
  const nx = p.pos.x + fx * p.speed * dt, nz = p.pos.z + fz * p.speed * dt;
  const hit = boatBlocked(nx, nz, nh);
  if (hit && !boatBlocked(p.pos.x, p.pos.z, p.heading)) {
    if (Math.abs(p.speed) > 4) { Sound.bump(); if (G.time - lastReefToast > 3) { toast(hit); lastReefToast = G.time; } }
    p.speed *= -0.25; p.angVel *= 0.3;
  } else { p.pos.x = nx; p.pos.z = nz; p.heading = nh; }
  for (const o of otherShips(p)) {
    const dx = p.pos.x - o.x, dz = p.pos.z - o.z, d = Math.hypot(dx, dz);
    if (d < 11 && d > 0.001) { const tx = o.x + dx / d * 11, tz = o.z + dz / d * 11; if (!boatBlocked(tx, tz, p.heading)) { p.pos.x = tx; p.pos.z = tz; } p.speed *= 0.6; }
  }
  const rr = Math.hypot(p.pos.x, p.pos.z);
  if (rr > 2700) { p.pos.x *= 2700 / rr; p.pos.z *= 2700 / rr; p.speed *= 0.5; if (G.time - lastReefToast > 4) { toast("🌀 Les courants vous ramènent vers l'archipel…"); lastReefToast = G.time; } }
  const as = Math.abs(p.speed);
  if (as > 1.5) {
    wake.acc += dt; const hx = Math.sin(p.heading), hz = Math.cos(p.heading), rx2 = Math.cos(p.heading), rz2 = -Math.sin(p.heading), k = Math.min(1, as / 30);
    while (wake.acc > 0.045) {
      wake.acc -= 0.045;
      spawnWake(p.pos.x - hx * 6.8 + (Math.random() - 0.5), p.pos.z - hz * 6.8 + (Math.random() - 0.5), 1.3, 5 + k * 3, 3, 0.4 + 0.4 * k);
      for (const s of [-1, 1]) spawnWake(p.pos.x + hx * 5 + rx2 * s * 2.2, p.pos.z + hz * 5 + rz2 * s * 2.2, 0.6, 2.6, 1.6, 0.55 * k, rx2 * s * 3.5, rz2 * s * 3.5);
    }
  }
}
function dockTarget(isl, x, z) {
  if (isl.port) return [0, 60];
  const cands = [[isl.x, isl.z]];
  for (const s of isl.islets) cands.push([isl.x + s[0], isl.z + s[1]]);
  if (isl.shape.cluster) { cands.length = 0; for (const c of isl.shape.cluster) cands.push([isl.x + c[0], isl.z + c[1]]); }
  cands.sort((a, b) => Math.hypot(a[0] - x, a[1] - z) - Math.hypot(b[0] - x, b[1] - z));
  return cands[0];
}
/** aventure : la plage de l'île PRINCIPALE, du côté du bateau (on part du centre vers le bateau et on s'arrête au bord de l'eau) */
function mainBeach(isl, bx, bz) {
  const parts = isl.shape && isl.shape.cluster ? isl.shape.cluster.map(([x, z, r]) => [isl.x + x, isl.z + z, r]) : [[isl.x, isl.z, isl.R]];
  parts.sort((a, b) => Math.hypot(a[0] - bx, a[1] - bz) - Math.hypot(b[0] - bx, b[1] - bz));
  const [cx, cz, R] = parts[0], a = Math.atan2(bz - cz, bx - cx);
  for (const da of [0, 0.25, -0.25, 0.5, -0.5, 0.8, -0.8]) {
    const ux = Math.cos(a + da), uz = Math.sin(a + da); let last = null;
    for (let s = 0; s < R * 1.6; s += 1) { const x = cx + ux * s, z = cz + uz * s; if (islandHeight(isl, x, z) >= 1.0) last = [x, z]; else if (last) break; }
    if (last) return { beach: [last[0] - ux * 2.5, last[1] - uz * 2.5], ux: -ux, uz: -uz };
  }
  return null;
}
function dock(p, isl) {
  const [cx, cz] = dockTarget(isl, p.pos.x, p.pos.z), dx = cx - p.pos.x, dz = cz - p.pos.z, d = Math.hypot(dx, dz);
  let ux = dx / d, uz = dz / d, beach = null;
  if (ADV.active && !isl.port) { const mb = mainBeach(isl, p.pos.x, p.pos.z); if (mb) { beach = mb.beach; ux = mb.ux; uz = mb.uz; } }
  else for (let s = 0; s < d; s += 0.5) { const x = p.pos.x + ux * s, z = p.pos.z + uz * s; if (islandHeight(isl, x, z) >= 1.0) { beach = [x + ux * 2, z + uz * 2]; break; } }
  if (!beach) return;
  // le bateau se range au bord de cette plage (on le retrouve en revenant)
  if (ADV.active && !isl.port) { for (let s = 6; s < 90; s += 2) { const x = beach[0] - ux * s, z = beach[1] - uz * s; if (terrainHeightAt(x, z) < -2.5) { p.pos.set(x - ux * 6, 0, z - uz * 6); p.heading = Math.atan2(ux, uz); break; } } }
  p.speed = 0; p.angVel = 0; p.mode = 'foot'; p.island = isl; p.anchor = { x: beach[0], z: beach[1] };
  p.tpos.set(beach[0], islandHeight(isl, beach[0], beach[1]), beach[1]); p.tvy = 0; p.tGround = true;
  p.tyaw = Math.atan2(ux, uz); p.camYaw = Math.atan2(-ux, -uz); p.camPitch = 0.32;
  unseatTrainer(p.trainer); p.trainer.group.position.copy(p.tpos); p.trainer.group.rotation.set(0, p.tyaw, 0);
  if (!isl.port) {
    populateIsland(isl, p); if (!ADV.active) stockIsland(isl);
    if (!p.visited.has(isl.id)) { p.visited.add(isl.id); gainXp(p, 50); addLog(`🗺️ Nouvelle île découverte : ${isl.name} ! Le ferry pourra désormais t'y conduire.`, 'gold'); }
  }
  Sound.splash(); toast(isl.port ? '⚓ De retour au Port de Départ ! Va voir les marchands pour vendre tes trouvailles.' : `🏝️ ${p.cfg.pseudo} accoste ${isl.onName} !`, 3500);
  if (!isl.port) addLog(`⚓ ${p.cfg.pseudo} a accosté ${isl.onName} (${isl.region}).`);
  updateHint(); saveGame();
}
function embark(p) {
  p.mode = 'boat'; seatTrainer(p.trainer, p.ship); p.island = null; p.boatYawOff = 0;
  if (document.pointerLockElement) document.exitPointerLock();
  Sound.splash(); toast(`⛵ Retour à bord du « ${p.cfg.shipName} »`); updateHint();
}
/* =====================================================================
   LA MER DANS L'AVENTURE : le bateau du joueur relie Port-Brume à l'archipel
   ===================================================================== */
const hasBoat = p => !!(p && p.adv && p.adv.flags && p.adv.flags.bateau);
const isArchi = isl => !!isl && (isl === PORT || ISLANDS.includes(isl));
function moorAtBrume(p) { if (p.adv && p.adv.flags) p.adv.flags.boatBall = false; p.ship.root.scale.setScalar(1); p.pos.set(BRUME.moor.x, 0, BRUME.moor.z); p.heading = BRUME.moor.heading; p.speed = 0; p.angVel = 0; p.anchor = { x: 1e7, z: 1e7 }; p.ship.root.visible = true; }
function archiState(p) {
  const all = [PORT, ...ISLANDS], seen = all.filter(i => p.visited && p.visited.has(i.id)).length;
  const from = p.mode === 'boat' ? p.pos : { x: BRUME.moor.x, z: BRUME.moor.z };
  const next = all.filter(i => !(p.visited && p.visited.has(i.id))).sort((a, b) => Math.hypot(a.x - from.x, a.z - from.z) - Math.hypot(b.x - from.x, b.z - from.z))[0];
  return { seen, total: all.length, next };
}
/** les niveaux des îles suivent la distance depuis Port-Brume (les plus proches d'abord) */
function adventureLevels() {
  const list = [...ISLANDS].sort((a, b) => Math.hypot(a.x - BRUME.moor.x, a.z - BRUME.moor.z) - Math.hypot(b.x - BRUME.moor.x, b.z - BRUME.moor.z));
  list.forEach((isl, i) => { isl.baseLevels = isl.baseLevels || isl.levels.slice(); isl.levels = [14 + i * 3, 20 + i * 3]; isl.populated = false; });
}
function boardAdv(p) {
  if (!hasBoat(p) || p.mode === 'boat') return;
  ADV.lock = false; embark(p); p.speed = 0; p.boatCamDist = 34; snapCam();
  toast(MER.dest ? `🧭 Cap sur ${MER.dest.name} : suis le courant lumineux sur l'eau !` : '⛵ À la barre ! Appuie sur T (ou 🧭 Cap) pour choisir une île.', 4200);
  saveGame();
}
/* ---------- BOAT BALL : on range son bateau dans une grosse Poké Ball, et on le relance depuis n'importe quel rivage ---------- */
const boatStored = p => !!(p && p.adv && p.adv.flags && p.adv.flags.boatBall);
let bbFx = null, bbWaterT = 0, bbWater = null;
/** un coin d'eau assez profonde pour le bateau, près du joueur (ou null) */
function findBoatWater(p) {
  const x0 = p.tpos.x, z0 = p.tpos.z;
  for (let r = 6; r <= 30; r += 3) for (let i = 0; i < 24; i++) {
    const a = i / 24 * TAU + r * 0.1, ux = Math.cos(a), uz = Math.sin(a), x = x0 + ux * (r + 8), z = z0 + uz * (r + 8);
    if (terrainHeightAt(x, z) < -2.5 && terrainHeightAt(x + ux * 8, z + uz * 8) < -2.5 && terrainHeightAt(x - uz * 5, z + ux * 5) < -2 && terrainHeightAt(x + uz * 5, z - ux * 5) < -2) return { x, z, ux, uz };
  }
  return null;
}
function boatBallWater(p) { bbWaterT -= 1 / 60; if (bbWaterT <= 0) { bbWaterT = 0.3; bbWater = findBoatWater(p); } return bbWater; }
function makeBoatBall() { const g = new THREE.Group(), b = makeBall('boatball', 1.1); g.add(b); g.userData.ball = b; scene.add(g); return g; }
function boatBeam() {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.userData.noToon = true; scene.add(m); return m;
}
/* Victini : le rentrer dans sa ball / le faire sortir (touche V ou bouton du HUD) ; le choix est gardé sur le Pokémon (sauvegarde) */
function compKey() {
  const p = cur(); if (!p || uiBlocked()) return;
  const r = toggleCompanion(p);
  if (r === 'none') { toast("Tu n'as pas encore de Victini pour se balader avec toi."); return; }
  if (r === 'busy') return;
  toast(r === 'in' ? '🔴 Reviens, Victini ! Il se repose dans sa ball.' : '✨ Victini, à toi ! Il se balade avec toi.', 2600);
  compHudT = 0; saveGame();
}
let compHudT = 0, compHudSt;
function refreshCompHud(dt, p) {
  compHudT -= dt; if (compHudT > 0) return; compHudT = 0.5;
  const st = p && state === 'play' ? companionStatus(p) : null; if (st === compHudSt) return; compHudSt = st;
  const b = document.getElementById('abComp'); if (!b) return;
  b.classList.toggle('hidden', !st); document.getElementById('abCompTxt').textContent = st === 'in' ? 'Sortir Victini' : 'Rentrer Victini';
}
function boatBallKey(p) {
  if (!p || !hasBoat(p) || bbFx || enc || ADV.lock || ADV.cine || uiBlocked()) return;
  if (p.mode === 'boat') { toast('🔵 Accoste d\'abord : on range le bateau depuis la terre ferme.', 3000); return; }
  if (!isArchi(p.island)) { toast(p.island && p.island.interior ? '🔵 Pas de Boat Ball à l\'intérieur !' : '🔵 La Boat Ball sert sur les îles de l\'archipel. Ici, ton bateau reste amarré au ponton de Port-Brume.', 3400); return; }
  if (boatStored(p)) {
    const w = findBoatWater(p); if (!w) { toast('🔵 Approche-toi du rivage : il faut de l\'eau assez profonde pour ton bateau.', 3200); return; }
    const ball = makeBoatBall(), from = p.tpos.clone().add(new THREE.Vector3(0, 1.8, 0));
    p.tyaw = Math.atan2(w.ux, w.uz); if (p.trainer.play) p.trainer.play('throw'); Sound.throw && Sound.throw();
    bbFx = { kind: 'throw', t: 0, ball, from, to: new THREE.Vector3(w.x, 0.6, w.z), w, p };
  } else {
    const d = Math.hypot(p.tpos.x - p.pos.x, p.tpos.z - p.pos.z);
    if (d > 90) { toast('🔵 Ton bateau est trop loin : rapproche-toi pour le rappeler dans sa Boat Ball.', 3000); return; }
    const ball = makeBoatBall(); ball.position.copy(p.tpos).add(new THREE.Vector3(Math.sin(p.tyaw) * 0.9, 1.7, Math.cos(p.tyaw) * 0.9));
    p.tyaw = Math.atan2(p.pos.x - p.tpos.x, p.pos.z - p.tpos.z); if (p.trainer.play) p.trainer.play('throw');
    Sound.sfx && Sound.sfx('pop', 0.6); bbFx = { kind: 'recall', t: 0, ball, beam: boatBeam(), p };
  }
}
function endBoatFx() { if (!bbFx) return; scene.remove(bbFx.ball); if (bbFx.beam) { scene.remove(bbFx.beam); bbFx.beam.geometry.dispose(); bbFx.beam.material.dispose(); } bbFx = null; }
function updateBoatBall(dt) {
  const f = bbFx; if (!f) return; const p = f.p, sh = p.ship.root; f.t += dt;
  if (f.kind === 'recall') {
    const k = Math.min(1, f.t / 1.1), tgt = sh.position.clone().add(new THREE.Vector3(0, 4, 0));
    f.ball.rotation.y += dt * 8; f.ball.position.y += Math.sin(f.t * 9) * 0.01;
    const a = f.ball.position, len = a.distanceTo(tgt); f.beam.position.copy(a); f.beam.lookAt(tgt); f.beam.scale.set(1 + Math.sin(f.t * 30) * 0.3, 1 + Math.sin(f.t * 30) * 0.3, len);
    f.beam.material.opacity = 0.85 * (1 - Math.max(0, k - 0.8) * 5);
    sh.scale.setScalar(Math.max(0.001, 1 - k * k));
    if (f.t > 0.35 && !f.puff) { f.puff = true; sparkle(tgt, 6, '#ff6a5a', 40, 9); }
    if (k >= 1) {
      sh.visible = false; sh.scale.setScalar(1); p.adv.flags.boatBall = true; sparkle(f.ball.position.clone(), 1.6, '#7fd0ff', 26, 5);
      Sound.jingle ? Sound.jingle('gotcha', 0.5) : 0; endBoatFx();
      toast(`🔵 Le « ${p.cfg.shipName} » est rangé dans la Boat Ball ! Fais le tour de l'île, puis ${keyOf('ball')} au bord de l'eau pour le relancer.`, 4800); updateHint(); saveGame();
    }
    return;
  }
  // lancer : la ball décrit un arc, s'ouvre au-dessus de l'eau, et le bateau en sort
  const T = 0.9;
  if (f.t <= T) { const k = f.t / T; f.ball.position.lerpVectors(f.from, f.to, k); f.ball.position.y = f.from.y + (f.to.y - f.from.y) * k + Math.sin(k * Math.PI) * 9; f.ball.rotation.x += dt * 14; return; }
  if (!f.out) {
    f.out = true; const w = f.w; f.ball.visible = false;
    p.pos.set(w.x, 0, w.z); p.heading = Math.atan2(w.ux, w.uz); p.speed = 0; p.angVel = 0; p.anchor = { x: p.tpos.x, z: p.tpos.z };
    p.adv.flags.boatBall = false; sh.visible = true; sh.scale.setScalar(0.001);
    sparkle(new THREE.Vector3(w.x, 3, w.z), 7, '#ffffff', 50, 10); Sound.splash(); shake && shake(0.25);
  }
  const k = Math.min(1, (f.t - T) / 0.7), e = 1 + 2.7 * Math.pow(k - 1, 3) + 1.7 * Math.pow(k - 1, 2);   // petit rebond à l'arrivée
  sh.scale.setScalar(Math.max(0.001, e));
  if (k >= 1) { sh.scale.setScalar(1); endBoatFx(); toast(`⛵ Le « ${p.cfg.shipName} » sort de sa Boat Ball ! Appuie sur E près de lui pour monter à bord.`, 3800); updateHint(); saveGame(); }
}
/** bouton de la carte : retour express au ponton de Port-Brume (le bateau y est amarré) */
function goHomePort(p) {
  if (!p || !hasBoat(p)) return;
  if (enc || ADV.lock || ADV.cine || bbFx) { toast('⚓ Pas maintenant !', 2000); return; }
  if (p.island && p.island.interior) { toast('⚓ Sors d’abord du bâtiment pour rentrer au port.', 3000); return; }
  closeModal('regionMap'); Sound.sfx && Sound.sfx('confirm', 0.6);
  landBrume(p);
}
function landBrume(p) {
  p.speed = 0; p.angVel = 0; p.mode = 'foot'; p.island = REGION; moorAtBrume(p);
  p.tpos.copy(brumeLanding()); p.tvy = 0; p.tGround = true; p.tyaw = 0; p.camYaw = Math.PI; p.camPitch = 0.3;
  unseatTrainer(p.trainer); p.trainer.group.position.copy(p.tpos); p.trainer.group.rotation.set(0, 0, 0);
  if (MER.dest && MER.dest.kind === 'brume') clearCourse();
  Sound.splash(); toast('⚓ De retour à Port-Brume ! Ton bateau reste amarré au bout du ponton.', 3500); snapCam(); saveGame();
}
/** menu des destinations : les îles, triées de la plus proche à la plus lointaine */
function openCap(fromYves = false) {
  const p = cur(); if (!hasBoat(p)) return;
  if (boatStored(p) && p.mode !== 'boat') { toast(`🔵 Ton bateau dort dans sa Boat Ball : approche-toi de l'eau et appuie sur ${keyOf('ball')} pour le relancer.`, 3800); return; }
  if (openModals.has('capModal')) { closeModal('capModal'); return; }
  const from = p.pos;   // le bateau : en mer, amarré à Port-Brume ou au bord d'une île
  const list = destinations(BRUME.moor).filter(d => d.kind !== 'brume' || p.island !== REGION).map(d => ({ ...d, dist: Math.hypot(d.x - from.x, d.z - from.z) })).sort((a, b) => a.dist - b.dist);
  const box = $('capList'); box.innerHTML = '';
  for (const d of list) {
    const seen = d.kind === 'brume' || (p.visited && p.visited.has(d.id)), b = el('button', 'cap-item' + (MER.dest && MER.dest.id === d.id ? ' sel' : ''));
    b.innerHTML = `<i style="--c:${d.color}"></i><span><b>${d.name}</b><small>${d.sub}</small></span><em class="${seen ? 'seen' : 'new'}">${seen ? '✓ visitée' : '★ à découvrir'}<br>${Math.round(d.dist)} m</em>`;
    b.addEventListener('click', () => {
      setCourse(from.x, from.z, d); closeModal('capModal'); Sound.sfx('confirm', 0.7);
      toast(`🧭 Cap sur ${d.name} ! Un courant lumineux te montre le chemin.`, 3200);
      if (fromYves && p.mode !== 'boat') boardAdv(p);
    });
    box.appendChild(b);
  }
  if (MER.dest) { const c = el('button', 'cap-item cap-clear', '✖ Annuler le cap'); c.addEventListener('click', () => { clearCourse(); closeModal('capModal'); }); box.appendChild(c); }
  openModal('capModal');
}
/** chantier naval de Port-Brume : l'atelier du jeu de bateau, sans la partie « dresseur » */
function openAdvShipyard() {
  const p = cur(); atelierMode = 'adv'; editIdx = 0; for (const k in keys) keys[k] = false;
  ATELIER_POS.set(BRUME.moor.x + 34, 0, BRUME.moor.z - 6); document.body.classList.add('at-adv'); p.ship.root.visible = false;
  openAtelier(structuredClone(p.cfg), '🔨 Chantier naval de Port-Brume', '✅ Mettre à l’eau');
  if (previewTrainer) previewTrainer.group.visible = false;
  document.querySelector('#atTabs [data-tab="id"]').click(); focusShip(true);
}
function closeAdvShipyard() { ATELIER_POS.set(0, 0, -30); document.body.classList.remove('at-adv'); const p = cur(); if (p && hasBoat(p) && !boatStored(p)) p.ship.root.visible = true; }
function interact() {
  const p = cur();
  if (ADV.active) {
    if (p.mode === 'boat') { if (near.brume) landBrume(p); else if (near.island) { dock(p, near.island); if (MER.dest && MER.dest.id === near.island.id) clearCourse(); } return; }
    if (near.vendor) { openShop(near.vendor); return; }
    if (advInteract()) return;
    if (near.embark) { boardAdv(p); return; }
    if (near.wild) startEncounter(near.wild); return;
  }
  if (p.mode === 'boat') { if (near.island) dock(p, near.island); return; }
  if (near.vendor) { openShop(near.vendor); return; }
  if (near.wild) { startEncounter(near.wild); return; }
  if (near.embark) embark(p);
}

/* ---------- À pied ---------- */
/** couleur de la poussière selon le sol */
const DUST_COL = { herbe: '#d9cfae', sable: '#f0dcae', neige: '#ffffff', pierre: '#cfc8bd', grotte: '#b9ab98', bois: '#d8c4a0', carreaux: '#e8e2d6' };
function footPhysics(p, dt) {
  if (ADV.ride) { ADV.ride(dt); return; }   // téléphérique : la cabine porte le dresseur
  const isl = p.island, tr = p.trainer;
  const held = !(ADV.lock || DLG.open);   // pendant un dialogue ou une scène, on ne marche plus, même avec la touche restée enfoncée (sinon on traversait les cinématiques en courant)
  const f = held && (keys.KeyW || keys.ArrowUp) ? 1 : 0, b = held && (keys.KeyS || keys.ArrowDown) ? 1 : 0, l = held && (keys.KeyA || keys.ArrowLeft) ? 1 : 0, r = held && (keys.KeyD || keys.ArrowRight) ? 1 : 0;
  const fwx = -Math.sin(p.camYaw), fwz = -Math.cos(p.camYaw), rtx = Math.cos(p.camYaw), rtz = -Math.sin(p.camYaw);
  let mx = fwx * (f - b) + rtx * (r - l), mz = fwz * (f - b) + rtz * (r - l);
  const len = Math.hypot(mx, mz), moving = len > 0.01 && !enc;
  let spd = (keys.ShiftLeft || keys.ShiftRight) ? 15 : 8.5;
  if (islandHeight(isl, p.tpos.x, p.tpos.z) < 0.1) spd *= 0.6;
  // sol spécial (Grand Nord, Arène de Drake) : glace qui glisse, neige profonde qui ralentit, rafales qui poussent
  const sf = isl.surface && !ADV.lock ? isl.surface(p.tpos.x, p.tpos.z) : null;
  if (sf && sf.deep) spd *= sf.deep;
  if (!p.iceV) p.iceV = { x: 0, z: 0 };
  // obstacles (arbres, rochers, maisons, meubles) : on sort le dresseur du côté d'où il vient ;
  // jamais vers un endroit interdit (mer, falaise, passage gardé)
  const solve = () => {
    for (let it = 0; it < 2; it++) {
      for (const c of isl.colliders) {
        const dx = p.tpos.x - c.x, dz = p.tpos.z - c.z, rr = c.r + 0.45, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr) { const d = Math.sqrt(d2) || 0.001, nx = c.x + dx / d * rr, nz = c.z + dz / d * rr; if (islandHeight(isl, nx, nz) >= -2.3 && !(isl.blocked && isl.blocked(nx, nz))) { p.tpos.x = nx; p.tpos.z = nz; } }
      }
      if (isl.boxes) for (const bx of isl.boxes) {
        const x = p.tpos.x, z = p.tpos.z, m = 0.5;
        if (x > bx.x0 - m && x < bx.x1 + m && z > bx.z0 - m && z < bx.z1 + m) {
          const dl = x - (bx.x0 - m), dr = bx.x1 + m - x, dt2 = z - (bx.z0 - m), db = bx.z1 + m - z, mn = Math.min(dl, dr, dt2, db);
          let nx = x, nz = z; if (mn === dl) nx = bx.x0 - m; else if (mn === dr) nx = bx.x1 + m; else if (mn === dt2) nz = bx.z0 - m; else nz = bx.z1 + m;
          if (!(isl.blocked && isl.blocked(nx, nz)) || stuck0) { p.tpos.x = nx; p.tpos.z = nz; }
          else { p.tpos.x = px0; p.tpos.z = pz0; }   // de l'autre côté, c'est interdit : on reste où on était
        }
      }
    }
  };
  const px0 = p.tpos.x, pz0 = p.tpos.z, stuck0 = isl.walkable && !isl.walkable(px0, pz0);
  let vx = 0, vz = 0; if (moving) { vx = mx / len * spd; vz = mz / len * spd; }
  if (sf && sf.ice && !enc) { const k = 1 - Math.exp(-dt * (moving ? 1.5 : 0.45)); p.iceV.x += (vx - p.iceV.x) * k; p.iceV.z += (vz - p.iceV.z) * k; vx = p.iceV.x; vz = p.iceV.z; }
  else { p.iceV.x = vx; p.iceV.z = vz; }
  if (sf && sf.wind && !enc) { vx += sf.wind[0]; vz += sf.wind[1]; }
  const vl = Math.hypot(vx, vz);
  if (vl > 0.05 && !enc) {
    if (moving) { mx /= len; mz /= len; }
    const stuck = stuck0;   // déjà coincé : on laisse sortir
    // hors du domaine (poussé par quelqu'un, mauvais point d'arrivée…) : on ne peut que revenir vers l'intérieur, jamais s'éloigner
    const back = (nx, nz) => { if (isl.walkable(nx, nz)) return true; const s = ADV.safe; if (!s || ADV.safeIsl !== isl) return false; return Math.hypot(nx - s.x, nz - s.z) < Math.hypot(p.tpos.x - s.x, p.tpos.z - s.z); };
    const tryMove = (dx, dz) => { const nx = p.tpos.x + dx, nz = p.tpos.z + dz; if (stuck) { if (!back(nx, nz)) return false; } else { if (islandHeight(isl, nx, nz) < -2.3) return false; if (isl.blocked && isl.blocked(nx, nz)) return false; if (isl.walkable && !isl.walkable(nx, nz)) return false; } p.tpos.x = nx; p.tpos.z = nz; return true; };
    // petits pas (≤ 0,3) : même quand le jeu rame, on ne traverse plus les murs fins ni les meubles
    const steps = Math.max(1, Math.ceil(vl * dt / 0.3)), dx = vx * dt / steps, dz = vz * dt / steps;
    for (let s = 0; s < steps; s++) { if (!tryMove(dx, dz)) { if (!tryMove(dx, 0)) { p.iceV.x *= 0.2; tryMove(0, dz); } else p.iceV.z *= 0.2; } solve(); }
    if (moving) p.tyaw = lerpAngle(p.tyaw, Math.atan2(mx, mz), 1 - Math.exp(-dt * 12));
  } else solve();
  const ground = floorAt(p.tpos.x, p.tpos.z, islandHeight(isl, p.tpos.x, p.tpos.z), p.tpos.y);   // le relief, ou la dalle / le tapis / la marche posés dessus
  if (p.tGround && keys.Space && !enc) { p.tvy = 11; p.tGround = false; Sound.jump(); squash(tr.group, 1.14, 0.26); }
  p.tvy -= 30 * dt; p.tpos.y += p.tvy * dt;
  if (p.tpos.y <= ground) { if (!p.tGround && p.tvy < -8) { const gk = groundKind(p.tpos.x, p.tpos.z, isl), fall = Math.min(1, (-p.tvy - 8) / 16); Sound.step(gk, 1.6); p.tpos.y = ground; squash(tr.group, 0.86 - fall * 0.14, 0.24 + fall * 0.08); if (ground > 0.05) dust(p.tpos, 6 + Math.round(fall * 6), 0.8 + fall * 0.6, DUST_COL[gk] || DUST_COL.herbe); if (fall > 0.4) shake(0.18 + fall * 0.2); } p.tpos.y = ground; p.tvy = 0; p.tGround = true; }
  else if (p.tGround && p.tvy <= 0 && p.tpos.y - ground < 1.2) { p.tpos.y = ground; p.tvy = 0; }
  else p.tGround = false;
  if (isl.id === 'cramois' && Math.hypot(p.tpos.x - isl.x, p.tpos.z - isl.z) < 16 && p.tpos.y < 37.2) {
    p.tpos.set(isl.x, 0, isl.z - 30); p.tpos.y = islandHeight(isl, p.tpos.x, p.tpos.z) + 0.5; p.tvy = 0;
    toast('🔥 Aïe ! La lave est brûlante… retour sur le bord du cratère.'); Sound.bump();
  }
  const walking = moving && p.tGround;
  p.walkPhase += dt * (walking ? spd * 1.1 : 0);
  const sw = walking ? Math.sin(p.walkPhase) * 0.8 : 0, kk = 1 - Math.exp(-dt * 14);
  p.throwT = Math.max(0, p.throwT - dt);
  tr.hipL.rotation.x = lerp(tr.hipL.rotation.x, p.tGround ? sw : -0.5, kk); tr.hipR.rotation.x = lerp(tr.hipR.rotation.x, p.tGround ? -sw : 0.3, kk);
  tr.armL.rotation.x = lerp(tr.armL.rotation.x, p.tGround ? -sw : -2.6, kk);
  tr.armR.rotation.x = p.throwT > 0 ? -2.8 + (0.5 - p.throwT) * 7 : lerp(tr.armR.rotation.x, p.tGround ? sw : -2.6, kk);
  if (!tr.trackSteps) { tr.trackSteps = true; if (tr._feet) { tr._feet(); if (tr._fb) p.lastStep = tr.steps; } }   // le son part quand un pied touche le sol (os des pieds, persos.js) ; sinon au rythme de la marche
  const si = tr._fb ? tr.steps : Math.floor(p.walkPhase / Math.PI); if (si !== p.lastStep) { p.lastStep = si; if (walking && p.tGround) { const gk = groundKind(p.tpos.x, p.tpos.z, isl); Sound.step(gk, spd > 10 ? 1.25 : 1); if ((gk === 'neige' || gk === 'sable') && isl === REGION) snowPrint(p.tpos.x, p.tpos.z, p.tyaw, si & 1 ? 1 : -1, (tr.height || 2.9) / 2.9); if (spd > 10 && p.tpos.y > 0.05 && !isl.interior) dust(p.tpos, 2, 0.45, DUST_COL[gk] || DUST_COL.herbe); } }
  // dans la neige du Grand Nord, les pieds s'enfoncent (beaucoup plus dans les congères)
  p.sink = lerp(p.sink || 0, p.tGround && isl === REGION ? snowSink(p.tpos.x, p.tpos.z) : 0, 1 - Math.exp(-dt * 8));
  tr.group.position.set(p.tpos.x, p.tpos.y + 0.02 - p.sink + (walking ? Math.abs(Math.sin(p.walkPhase)) * 0.08 : 0), p.tpos.z);
  tr.group.rotation.y = enc ? lerpAngle(tr.group.rotation.y, p.tyaw, kk) : p.tyaw;
  if (isl.port) return;
  for (const c of chests) {
    if (c.isl !== isl || c.opened || p.giftsToday.has(c.item.id)) continue;
    const dx = c.root.position.x - p.tpos.x, dz = c.root.position.z - p.tpos.z;
    if (dx * dx + dz * dz < 2.8 * 2.8 && Math.abs(c.root.position.y - p.tpos.y) < 4) collectGift(p, c);
  }
  const pk = nearestPickup(p.tpos, 2.0);
  if (pk && Math.abs(pk.g.position.y - p.tpos.y) < 3) collectItem(p, pk);
}
function collectItem(p, pk) {
  const it = takePickup(pk); p.items[it.id] = (p.items[it.id] || 0) + 1; gainXp(p, 5 + it.price / 100);
  sparkle(new THREE.Vector3(pk.x, pk.g.position.y + 0.5, pk.z), 1, '#ffe680', 14, 4); Sound.item(); Sound.sfx('pop', 0.4);
  toast(`${it.emoji} ${it.name} trouvé ! · ball ${it.tier.name.toLowerCase()} · valeur ${fmt(it.price)}`);
  if (it.price >= 2000) addLog(`${it.emoji} ${p.cfg.pseudo} a trouvé ${it.name} (${fmt(it.price)}) !`, 'gold');
  updateHUD(true); saveGame();
}
/** Coffre d'une île dont on possède déjà le cadeau : il se remplit chaque jour d'un trésor revendable */
function collectTreasure(p, c) {
  const it = ITEMS.tresor; c.opened = true; c.openT = 0; p.items.tresor = (p.items.tresor || 0) + 1; gainXp(p, 40);
  sparkle(c.root.position.clone().add(new THREE.Vector3(0, 1.6, 0)), 1.2, '#ffd54a', 24, 5); Sound.gotcha();
  toast(`${it.emoji} ${it.name} trouvé dans le coffre ${c.isl.onName} ! (valeur ${fmt(it.price)})`, 3500);
  updateHUD(true); saveGame();
}
/** Lever du soleil : toutes les îles se réinitialisent (Pokémon, légendaires, objets et coffres) */
function newDay() {
  dayNum++; G.day = dayNum;
  resetWilds(); resetPickups();
  for (const isl of ISLANDS) { isl.populated = false; isl.topUp = 0; }
  for (const q of players) { q.giftsToday.clear(); q.legendsToday.clear(); }
  const p = cur(); refreshChests(p.giftsToday); refreshAllLegends(p);
  popTimer = 0;
  if (!ADV.active) toast(`🌅 Jour ${dayNum} — un nouveau jour se lève : les îles sont de nouveau pleines de Pokémon et d'objets !`, 5000);
  addLog(`🌅 Jour ${dayNum} : toutes les îles ont été réinitialisées.`, 'gold');
  Sound.blip(); saveGame();
}
function collectGift(p, c) {
  p.giftsToday.add(c.item.id);
  if (p.inventory.has(c.item.id)) return collectTreasure(p, c);
  p.inventory.add(c.item.id); p.giftsOwned.add(c.item.id); c.opened = true; c.openT = 0; gainXp(p, 150);
  sparkle(c.root.position.clone().add(new THREE.Vector3(0, 1.6, 0)), 1.5, '#ffd54a', 40, 7); Sound.victory();
  const card = $('resultCard'); card.innerHTML = '';
  card.appendChild(el('div', 'kicker', '✨ Cadeau unique trouvé ! ✨'));
  const em = el('div', '', c.item.emoji); em.style.cssText = 'font-size:96px;filter:drop-shadow(0 0 22px rgba(255,203,5,.8))'; card.appendChild(em);
  card.appendChild(el('div', 'big-name', c.item.name)); card.appendChild(el('div', 'muted', `📍 ${c.isl.name} · ${p.inventory.size} / ${ISLANDS.length} cadeaux`));
  card.appendChild(el('p', 'desc', c.item.desc)); card.appendChild(el('div', 'big-price', `💰 Revendable ${fmt(ECO.giftValue)} au marché`));
  const btn = el('button', 'btn btn-primary btn-big', 'Génial !'); btn.addEventListener('click', () => closeModal('resultModal')); card.appendChild(btn);
  openModal('resultModal');
  addLog(`✨ ${p.cfg.pseudo} a trouvé ${c.item.det}${c.item.name} ${c.isl.onName} !`, 'gold');
  if (p.inventory.size === ISLANDS.length) setTimeout(() => { addLog(`🏆 ${p.cfg.pseudo} a trouvé les ${ISLANDS.length} cadeaux uniques ! Maître de l'Archipel !`, 'gold'); toast(`🏆 ${p.cfg.pseudo} est Maître de l'Archipel !`, 5000); }, 2000);
  saveGame();
}
function updatePrompts(p) {
  near.island = null; near.embark = false; near.wild = null; near.vendor = null; near.brume = false;
  if (uiBlocked()) { setPrompt(null); return; }
  if (ADV.active) {
    if (p.mode === 'boat') {
      let h = null;
      if (Math.hypot(p.pos.x - BRUME.moor.x, p.pos.z - BRUME.moor.z) < 50) { near.brume = true; h = '<kbd>E</kbd> Accoster au ponton de <b>Port-Brume</b>'; }
      else if (shoreDistance(PORT, p.pos.x, p.pos.z) < 30) { near.island = PORT; h = `<kbd>E</kbd> Accoster au <b>${PORT.name}</b>`; }
      else for (const isl of ISLANDS) { if (Math.hypot(p.pos.x - isl.x, p.pos.z - isl.z) > isl.R * 2.6) continue; if (shoreDistance(isl, p.pos.x, p.pos.z) < 55) { near.island = isl; h = `<kbd>E</kbd> Accoster ${isl.onName} · Pokémon niv. ${isl.levels[0]}–${isl.levels[1]}`; break; } }
      setPrompt(h); return;
    }
    if (p.island === PORT) { const v = nearestVendor(p.tpos, 5); if (v) { near.vendor = v; setPrompt(`<kbd>E</kbd> Parler à <b>${v.name}</b> — ${v.title}`); return; } }
    let h = advPrompt(p);
    if (!h && p.adv.flags.starter) { const w = nearestWild(p.tpos, 7); if (w) { near.wild = w; h = `<kbd>E</kbd> Affronter ${w.shiny ? '✨ ' : ''}<b>${w.mon.name}</b> sauvage · Niv. ${w.mon.level}`; } }
    if (!h && hasBoat(p) && boatStored(p) && isArchi(p.island)) { if (boatBallWater(p)) h = `<kbd>${keyOf('ball')}</kbd> Lancer la <b>Boat Ball</b> : ton bateau apparaît dans l'eau`; }
    if (!h && hasBoat(p) && !boatStored(p) && p.island && !p.island.interior) {
      const ds = Math.hypot(p.tpos.x - p.pos.x, p.tpos.z - p.pos.z), da = Math.hypot(p.tpos.x - p.anchor.x, p.tpos.z - p.anchor.z);
      if (ds < (p.island === REGION ? 24 : 18) || da < 10) { near.embark = true; h = `<kbd>E</kbd> Monter à bord du <b>${p.cfg.shipName.replace(/[<>&]/g, '')}</b> · <kbd>T</kbd> choisir une île${isArchi(p.island) ? ` · <kbd>${keyOf('ball')}</kbd> le ranger dans la Boat Ball` : ''}`; }
    }
    setPrompt(h); return;
  }
  let html = null;
  if (p.mode === 'boat') {
    if (shoreDistance(PORT, p.pos.x, p.pos.z) < 30) { near.island = PORT; html = 'Appuyer sur <kbd>E</kbd> pour accoster au <b>Port de Départ</b>'; }
    else for (const isl of ISLANDS) { if (Math.hypot(p.pos.x - isl.x, p.pos.z - isl.z) > isl.R * 2.2) continue; if (shoreDistance(isl, p.pos.x, p.pos.z) < 30) { near.island = isl; html = `Appuyer sur <kbd>E</kbd> pour accoster sur <b>${isl.name}</b>`; break; } }
  } else {
    const v = p.island.port ? nearestVendor(p.tpos) : null;
    if (v) { near.vendor = v; html = `Appuyer sur <kbd>E</kbd> pour parler à <b>${v.name}</b> — ${v.title}`; }
    else {
      const w = p.island.port ? null : nearestWild(p.tpos, 7);
      if (w) { near.wild = w; html = `Appuyer sur <kbd>E</kbd> pour capturer ${w.shiny ? '✨ ' : ''}${w.alpha ? 'α ' : ''}<b>${w.mon.name}</b> (niv. ${w.mon.level})${w.legend ? ' ⭐' : ''}`; }
      else {
        const da = Math.hypot(p.tpos.x - p.anchor.x, p.tpos.z - p.anchor.z), ds = Math.hypot(p.tpos.x - p.pos.x, p.tpos.z - p.pos.z);
        if (da < 10 || ds < 18) { near.embark = true; html = `Appuyer sur <kbd>E</kbd> pour monter à bord du <b>${p.cfg.shipName.replace(/[<>&]/g, '')}</b>`; }
      }
    }
  }
  setPrompt(html);
}

/* =====================================================================
   CAMÉRA
   ===================================================================== */
const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), focus = new THREE.Vector3();
function snapCam() {
  const p = cur(); if (!p) return; const t = p.tpos, cp = Math.cos(p.camPitch), d = p.camDist;
  camera.position.set(t.x + Math.sin(p.camYaw) * cp * d, t.y + 2 + Math.sin(p.camPitch) * d, t.z + Math.cos(p.camYaw) * cp * d); camLook.set(t.x, t.y + 2, t.z);
  clampRoomCam(p, camera.position); camera.lookAt(camLook);
  liftK = 0; armK = 1; camLift = 0; camDistS = d;   // téléportation (porte, train, soin…) : la caméra repart d'une vue normale
}
/** Dans une pièce, la caméra reste à l'intérieur des murs (vue « maison de poupée ») */
function clampRoomCam(p, v) {
  const r = p.island; if (!r || !r.interior) return;
  v.x = clamp(v.x, r.x - r.w / 2 + 1.2, r.x + r.w / 2 - 1.2); v.z = clamp(v.z, r.z - r.d / 2 + 1.2, r.z + r.d / 2 + 9); v.y = Math.max(v.y, r.y + 3.5);
  if (r.camR) { const dx = v.x - r.x, dz = v.z - r.z, h = Math.hypot(dx, dz); if (h > r.camR) { v.x = r.x + dx / h * r.camR; v.z = r.z + dz / h * r.camR; } }   // salle ronde (Panthéon, salle du Maître) : la caméra reste dans le mur circulaire
}
/* ---------- bras de caméra : il se raccourcit devant un bâtiment au lieu de passer à travers ----------
   Une fois pour toutes, la surface des bâtiments (maillages hauts d'au moins 3 m, ni arbres ni sol) est rangée dans une grille
   de cubes de 1,5 m. À chaque image, on avance le long du segment « tête du dresseur → caméra » par pas de 50 cm :
   une trentaine de lectures, quel que soit le nombre de triangles. */
const VOX = 1.5, OCC = { built: false, list: [], vox: new Map() };
const vKey = (x, y, z) => (Math.floor(x / VOX) + 8192) * 33554432 + (Math.floor(y / VOX) + 1024) * 16384 + (Math.floor(z / VOX) + 8192);
const _obb = new THREE.Box3(), _odir = new THREE.Vector3(), _va = new THREE.Vector3(), _vb = new THREE.Vector3(), _vc = new THREE.Vector3();
function markVox(k, n) { const o = OCC.vox.get(k); if (o === undefined) OCC.vox.set(k, n); else if (o !== n) { if (typeof o === 'number') OCC.vox.set(k, [o, n]); else if (!o.includes(n)) o.push(n); } }
function buildOccluders() {
  OCC.built = true; REGION.group.updateMatrixWorld(true);
  REGION.group.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || m.isSkinnedMesh || !m.geometry || !m.geometry.attributes.position || (m.material && m.material.transparent)) return;
    const g = m.geometry, pos = g.attributes.position, idx = g.index, tri = (idx ? idx.count : pos.count) / 3;
    if (tri > 20000) return;   // gros maillages fusionnés (sol, décor) : le relief est déjà géré à part
    if (!g.boundingBox) g.computeBoundingBox();
    _obb.copy(g.boundingBox).applyMatrix4(m.matrixWorld);
    const w = _obb.max.x - _obb.min.x, d = _obb.max.z - _obb.min.z, h = _obb.max.y - _obb.min.y;
    if (h < 3 || Math.min(w, d) < 2 || Math.max(w, d) > 90) return;
    const n = OCC.list.push(m) - 1, M = m.matrixWorld;
    for (let t = 0; t < tri; t++) {   // chaque triangle est échantillonné tous les ~70 cm
      const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
      _va.fromBufferAttribute(pos, i0).applyMatrix4(M); _vb.fromBufferAttribute(pos, i1).applyMatrix4(M); _vc.fromBufferAttribute(pos, i2).applyMatrix4(M);
      const s = Math.max(1, Math.ceil(Math.max(_va.distanceTo(_vb), _vb.distanceTo(_vc), _vc.distanceTo(_va)) / 0.7));
      for (let i = 0; i <= s; i++) for (let j = 0; j <= s - i; j++) {
        const u = i / s, v = j / s;
        markVox(vKey(_va.x + (_vb.x - _va.x) * u + (_vc.x - _va.x) * v, _va.y + (_vb.y - _va.y) * u + (_vc.y - _va.y) * v, _va.z + (_vb.z - _va.z) * u + (_vc.z - _va.z) * v), n);
      }
    }
  });
}
function shownChain(o) { for (; o; o = o.parent) if (!o.visible) return false; return true; }
/** Part libre (0..1) du segment from → to : 1 = rien entre le dresseur et la caméra. */
function armFree(from, to) {
  if (!OCC.built) buildOccluders();
  _odir.subVectors(to, from); const len = _odir.length(); if (len < 0.01) return 1; _odir.divideScalar(len);
  let last = -1;
  for (let dd = 0.8; dd <= len + 0.7; dd += 0.5) {   // on part de 80 cm : un auvent juste au-dessus de la tête ne compte pas
    const k = vKey(from.x + _odir.x * dd, from.y + _odir.y * dd, from.z + _odir.z * dd); if (k === last) continue; last = k;
    const o = OCC.vox.get(k); if (o === undefined) continue;
    const shown = typeof o === 'number' ? shownChain(OCC.list[o]) : o.some(n => shownChain(OCC.list[n]));
    if (shown) return Math.max(0.12, (dd - 0.9) / len);   // un peu avant le cube touché : le plan proche ne traverse pas le mur
  }
  return 1;
}
let armK = 1, liftK = 0, liftP = 0, camMode = '', footK = 1, camLift = 0, camDistS = 10;
const _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
const LIFT_PITCH = 1.1;   // ~63° : vue plongeante quand un mur est juste derrière
const LOW_PITCH = 0.04;   // presque à l'horizontale : pour passer sous un toit (abri de quai, halle, auvent)
/** longueur libre (m) du bras de caméra pour un angle donné */
function armLen(t, yaw, pitch, d) {
  const cp = Math.cos(pitch);
  _v4.set(t.x + Math.sin(yaw) * cp * d, t.y + 2.0 + Math.sin(pitch) * d, t.z + Math.cos(yaw) * cp * d);
  return armFree(_v2, _v4) * d;
}
function updateCamera(dt) {
  if (state === 'create') { controls.update(); focus.copy(controls.target); return; }
  if (state !== 'play') { controls.update(); focus.copy(previewShip ? previewShip.root.position : ATELIER_POS); return; }
  const p = cur();
  if (ADV.cine) {   // scène d'introduction : caméra de cinéma
    if (ADV.cine.snap) { camera.position.copy(ADV.cine.pos); camLook.copy(ADV.cine.look); ADV.cine.snap = false; }
    else { camera.position.lerp(ADV.cine.pos, 1 - Math.exp(-dt * 2.2)); camLook.lerp(ADV.cine.look, 1 - Math.exp(-dt * 2.8)); }
    camMode = 'cine'; focus.copy(ADV.cine.look); camera.lookAt(camLook); return;
  }
  if (enc && battleCamera(_v1, _v2)) {
    camMode = 'combat'; camera.position.lerp(_v1, 1 - Math.exp(-dt * 14)); camLook.lerp(_v2, 1 - Math.exp(-dt * 14)); focus.copy(p.tpos);
  } else if (p.mode === 'boat') {
    camMode = 'bateau'; if (!dragging && G.time - lastDragT > 1.2) p.boatYawOff *= Math.exp(-dt * 1.6);
    const h = p.heading + p.boatYawOff, d = p.boatCamDist;
    _v1.set(p.pos.x - Math.sin(h) * d, 4 + d * 0.38, p.pos.z - Math.cos(h) * d);
    _v2.set(p.pos.x + Math.sin(p.heading) * 6, 6, p.pos.z + Math.cos(p.heading) * 6);
    camera.position.lerp(_v1, 1 - Math.exp(-dt * 3.5)); camLook.lerp(_v2, 1 - Math.exp(-dt * 6)); focus.copy(p.pos);
  } else {
    // Caméra à pied : la rotation (souris / manette) s'applique telle quelle, sans retard ni « raccourci »
    // à travers le cercle : la sensibilité est donc toujours la même. Seuls la distance, la hauteur
    // (relief, murs) et le suivi du dresseur sont lissés.
    if (camMode !== 'foot') { camMode = 'foot'; footK = 0; camLift = 0; camDistS = p.camDist; }
    const t = p.tpos;
    camDistS += (p.camDist - camDistS) * (1 - Math.exp(-dt * 12));
    const d = camDistS;
    _v2.set(t.x, t.y + 2.0, t.z);
    // dos à un mur : plutôt que de se coller au dresseur, la caméra monte et regarde par-dessus (avec une marge, pour ne pas clignoter)
    // Bras gêné : on essaie de passer au-dessus (mur juste derrière) ou en dessous (toit au-dessus de la tête), et on ne garde
    // ce détour que s'il dégage vraiment la vue. Sinon le bras se raccourcit simplement (plus bas). Avant, la caméra montait
    // toujours : sous un toit, elle se collait au-dessus de la tête et ne redescendait qu'une fois 7 m dégagés.
    if (p.island === REGION) {
      const free = armLen(t, p.camYaw, p.camPitch, d), need = Math.min(2.5, d * 0.4), ok = Math.min(4.5, d * 0.6);
      let want = 0, to = liftP;
      if (free < need || (liftK > 0.5 && free < ok)) {
        const up = p.camPitch < LIFT_PITCH - 0.1 ? armLen(t, p.camYaw, LIFT_PITCH, d) : 0;
        const low = p.camPitch > LOW_PITCH + 0.1 ? armLen(t, p.camYaw, LOW_PITCH, d) : 0;
        if (low > free + 1.5 && low >= up - 1) { want = 1; to = LOW_PITCH; }        // passer dessous : la vue reste naturelle
        else if (up > free + 1.5) { want = 1; to = LIFT_PITCH; }
      }
      if (liftK < 0.02) liftP = to; else liftP += (to - liftP) * (1 - Math.exp(-dt * 3));
      liftK += (want - liftK) * (1 - Math.exp(-dt * (want ? 4 : 2)));
    } else liftK = 0;
    const pitch = p.camPitch + (liftP - p.camPitch) * liftK, cp = Math.cos(pitch);
    _v1.set(t.x + Math.sin(p.camYaw) * cp * d, t.y + 2.0 + Math.sin(pitch) * d, t.z + Math.cos(p.camYaw) * cp * d);
    // relief entre le dresseur et la caméra : on monte juste ce qu'il faut, en douceur
    let lift = 0;
    if (!p.island || !p.island.interior) for (let k = 1; k <= 5; k++) { const fr = k / 5, x = lerp(_v2.x, _v1.x, fr), z = lerp(_v2.z, _v1.z, fr), need = terrainHeightAt(x, z) + 1.0, y = lerp(_v2.y, _v1.y, fr); if (need > y) lift = Math.max(lift, (need - y) / fr); }
    lift = Math.min(lift, d * 0.9);
    camLift += (lift - camLift) * (1 - Math.exp(-dt * (lift > camLift ? 10 : 3)));
    _v1.y += camLift;
    clampRoomCam(p, _v1);
    // devant un bâtiment : on raccourcit vite (mais pas d'un coup) ; on ressort doucement quand la vue se dégage
    if (p.island === REGION) {
      const f = armFree(_v2, _v1);
      armK += (f - armK) * (1 - Math.exp(-dt * (f < armK ? 18 : 3)));
      if (armK < 0.995) _v1.lerpVectors(_v2, _v1, armK);
    } else armK = 1;
    camLook.lerp(_v2, 1 - Math.exp(-dt * 16)); focus.copy(t);
    _v3.copy(_v1).sub(_v2).add(camLook);   // même angle que voulu, autour du point suivi
    footK = Math.min(1, footK + dt * 1.2);
    if (footK < 1) camera.position.lerp(_v3, 1 - Math.exp(-dt * (4 + footK * 20)));   // on revient d'un combat / d'une cinématique : transition douce
    else camera.position.copy(_v3);
  }
  const minY = Math.max(terrainHeightAt(camera.position.x, camera.position.z) + 1.0, waveH(camera.position.x, camera.position.z, G.time) + 1.5);
  if (camera.position.y < minY) camera.position.y = minY;
  camera.lookAt(camLook);
}

/* =====================================================================
   BOUCLE PRINCIPALE
   ===================================================================== */
/** Musique selon l'endroit : menu, port, mer, île (tropicale ou non), nuit, combat */
let musicTimer = 0, lastEncMusic = false;
/** ambiance sonore du lieu (oiseaux, vent, vagues, foule, usine…) ; rien en combat, dans les menus et dans la plupart des intérieurs */
const AMB_ZONE = { 'Route 7': 'desert', "Sables-d'Or": 'sablor', 'Aérodrome de Lacsérène': 'aeroport', 'Aérodrome du Grand Nord': 'blizzard', 'Route 6': 'blizzard', 'Cimegivre': 'cimegivre', 'Bourg-Pépère': 'bourg', 'Route 1': 'route1', 'Galetville': 'galetville', 'Route 2': 'route2', 'Port-Brume': 'port', 'Route 3': 'route3', 'Mont-Éclair': 'monteclair', 'Route 4': 'route4', 'Castelmijot': 'castelmijot', 'Gare de Castelmijot': 'gare', 'Friche de Rouillac': 'friche', 'Lacsérène': 'lac', 'Prairie de Lacsérène': 'prairie', 'Sanctuaire de Lacsérène': 'sanctuaire' };
function ambKey(p) {
  if (state !== 'play' || !p || enc) return null;
  if (p.mode === 'boat') return 'mer';
  if (p.island && p.island.interior) return p.island.cave ? 'grotte' : p.island.music === 'entrepot' ? 'entrepot' : null;
  if (ADV.active && ADV.amb) return ADV.amb;   // vol : bruit de cabine
  if (ADV.active && ADV.ride) return null;   // voyage en train : la scène a ses propres sons
  if (ADV.active && p.island === REGION) return AMB_ZONE[ADV.zone] || null;
  return isArchi(p.island) ? (p.island.port ? 'port' : 'ile') : null;
}
function musicKey(p) {
  if (state === 'create') return 'menu';
  if (state !== 'play' || !p) return 'menu';
  if (enc && enc.w && enc.w.legendBoss) return 'legende';   // légendaire d'histoire : musique épique
  if (enc) return enc.trainer && (enc.trainer.stay || /Champion|Rival|Kommand|Direktor/i.test(enc.trainer.title || '')) ? 'champion' : 'combat';   // grands combats : musique de boss
  if (ADV.active && p.mode === 'boat') return G.night > 0.6 ? 'piano' : 'mer';
  if (ADV.active && isArchi(p.island)) return p.island.port ? 'port' : p.island.biome === 'tropical' ? 'tropical' : G.night > 0.6 ? 'nuit' : 'ile';
  if (ADV.active && ADV.music) return ADV.music;   // voyage en train
  if (ADV.active) { if (p.island && p.island.interior) return p.island.music || 'menu'; const z = ADV.zone; if (G.night > 0.6 && z === 'Route 1') return 'nuit'; const N = G.night > 0.6; return { 'Route 7': (N ? 'nuit' : 'aventure2'), "Sables-d'Or": 'tropical', 'Aérodrome de Lacsérène': 'gare', 'Aérodrome du Grand Nord': 'montagne', 'Route 6': (N ? 'nuit' : 'montagne'), 'Cimegivre': 'piano', 'Bourg-Pépère': 'bourg', 'Route 1': 'aventure1', 'Galetville': 'galetville', 'Arène de Galetville': 'tropical', 'Route 2': (N ? 'nuit' : 'aventure2'), 'Port-Brume': 'port', 'Route 3': (N ? 'nuit' : 'route3'), 'Mont-Éclair': 'montagne', 'Route 4': (N ? 'nuit' : 'route4'), 'Castelmijot': 'castelmijot', 'Gare de Castelmijot': 'gare', 'Friche de Rouillac': 'friche', 'Lacsérène': 'piano', 'Prairie de Lacsérène': (N ? 'nuit' : 'prairie'), 'Sanctuaire de Lacsérène': 'sanctuaire', 'Lumibrise · Spatioport': 'sanctuaire', 'Lumibrise': 'tropical', "Lumibrise · Serre d'Acier": 'sanctuaire', 'Hautes herbes violettes': (N ? 'nuit' : 'prairie'), 'Prairie de Lumibrise': (N ? 'nuit' : 'prairie') }[z] || 'ile'; }
  const nearPort = p.mode === 'foot' ? p.island === PORT : Math.hypot(p.pos.x - PORT.x, p.pos.z - PORT.z) < 280;
  if (nearPort) return 'port';
  if (G.night > 0.6) return p.mode === 'boat' ? 'piano' : 'nuit';
  if (p.mode === 'boat') return 'mer';
  return p.island && p.island.biome === 'tropical' ? 'tropical' : 'ile';
}
let last = performance.now(), hudTimer = 0, mapTimer = 0, ambTimer = 0, popTimer = 0, lastW = -1, lastH = -1;
/* L'écran titre (vidéo) recouvre tout : inutile de dessiner le monde 3D derrière à chaque image.
   On le dessine 2 fois par seconde (les effets restent prêts) — la vidéo et les menus restent fluides même sur un petit PC. */
let coverRT = 0, titleEl = null;
const titleCovers = () => { titleEl = titleEl || $('titleScreen'); return !!titleEl && !titleEl.classList.contains('hidden') && !titleEl.classList.contains('gone'); };
/* Surveillance de la fluidité : si le jeu rame (moins de 25 images/s en moyenne sur 4 s), on baisse la résolution
   et on explique au joueur pourquoi (carte graphique réellement utilisée par le navigateur). F9 : compteur d'images. */
const _pf = new THREE.Vector3();
const PERF = { t: 0, n: 0, sum: 0, step: 0, warned: false, fps: 0, el: null, ft: 0, fn: 0 };
function perfWatch(raw) {
  PERF.ft += raw; PERF.fn++;
  if (PERF.ft >= 500) { PERF.fps = Math.round(PERF.fn * 1000 / PERF.ft); PERF.ft = PERF.fn = 0; if (PERF.el) PERF.el.textContent = `${PERF.fps} images/s · ${GPU.short} · résolution ${Math.round(renderer.getPixelRatio() * 100)} %`; }
  if ((state !== 'create' && state !== 'play') || document.hidden || raw > 3000) { PERF.t = PERF.n = PERF.sum = 0; return; }   // onglet caché, gros chargement : on ne compte pas
  PERF.n++; PERF.sum += raw; PERF.t += raw;
  if (PERF.t < 4000) return;
  const ms = PERF.sum / PERF.n; PERF.t = PERF.n = PERF.sum = 0;
  if (ms > 40 && !CINE.aoAutoOff && CINE.opt !== 'off' && (G.quality === 'haute' || G.quality === 'ultra')) { CINE.aoAutoOff = true; return; }   // d'abord couper les ombres douces, avant de baisser la résolution
  if (ms > 40 && PERF.step < 3) { PERF.step++; lowerRes(); if (!PERF.warned) { PERF.warned = true; perfHelp(Math.round(1000 / ms)); } }
}
addEventListener('keydown', e => {
  if (e.code !== 'F9') return; e.preventDefault();
  if (PERF.el) { PERF.el.remove(); PERF.el = null; return; }
  PERF.el = document.createElement('div'); PERF.el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:100000;padding:4px 10px;border-radius:8px;background:#000a;color:#7f7;font:13px monospace;pointer-events:none';
  PERF.el.textContent = '…'; document.body.appendChild(PERF.el);
});
function loop(now) {
  requestAnimationFrame(loop);
  if (CEL.paused) { last = now; return; }   // les Îles Célestes (monde 2D) sont affichées par-dessus : le monde 3D attend
  perfWatch(now - last);
  const dt = Math.min((now - last) / 1000, 0.05); last = now; G.time += dt; G.uTime.value = G.time;
  pollPad(dt);   // manette
  // dès qu'un dialogue, un menu, un combat ou une cinématique s'ouvre, on rend la souris (plus besoin d'Échap pour cliquer)
  if (document.pointerLockElement && (state !== 'play' || uiBlocked())) document.exitPointerLock();
  if (canvas.clientWidth !== lastW || canvas.clientHeight !== lastH) { lastW = canvas.clientWidth; lastH = canvas.clientHeight; if (lastW && lastH) onResize(); }
  if (!lastW || !lastH) return;
  const covered = titleCovers(); if (covered) coverRT -= dt;
  if (state === 'loading') { if (!covered || coverRT <= 0) { coverRT = 0.5; composer.render(); } return; }
  if (pendingRebuild && previewShip && editCfg) { pendingRebuild = false; buildShipParts(previewShip); if (previewTrainer) seatTrainer(previewTrainer, previewShip); }
  const p = state === 'play' ? cur() : null;
  if (p) {
    if (OPT.qualityTip) { OPT.qualityTip = false; applyOptions(); setTimeout(() => toast('🎮 Graphismes en mode léger pour que ça tourne partout. PC puissant ? Monte-les dans Menu → Options → 💎 Qualité graphique.', 7000), 4000); }
    if (!uiBlocked()) { if (p.mode === 'boat') boatPhysics(p, dt); else footPhysics(p, dt); }
    else { if (p.mode === 'boat') p.speed *= 1 - dt; else footPhysics(p, dt); }
    updatePrompts(p);
    hudTimer -= dt; if (hudTimer <= 0) { hudTimer = 0.2; updateHUD(); }
    mapTimer -= dt; if (mapTimer <= 0) { mapTimer = 0.06; drawWorldMap($('minimap'), { range: 1300, center: p.mode === 'boat' ? p.pos : p.tpos, round: true }); }
    popTimer -= dt;
    if (popTimer <= 0) {
      popTimer = 1; const at = p.mode === 'boat' ? p.pos : p.tpos;
      for (const isl of ISLANDS) { const d = Math.hypot(at.x - isl.x, at.z - isl.z); if (d < isl.R + 340) { const t = (isl.topUp || 0) - 1; isl.topUp = t; if (!isl.populated || t <= 0) { isl.populated = true; isl.topUp = 20; populateIsland(isl, p); stockIsland(isl); } } }
    }
    saveTimer -= dt; if (saveTimer <= 0 && !enc) { saveTimer = 20; saveGame(); }
    if (ADV.active) {
      const sea = p.mode === 'boat' && !enc && state === 'play';
      const ev = updateMer(dt, p, sea);
      if (ev && ev.arrived) { Sound.jingle('item', 0.5); toast(`🏝️ ${ev.arrived.name} est droit devant ! Approche du rivage et appuie sur E pour accoster.`, 4200); }
      const show = hasBoat(p) && (p.mode === 'boat' || isArchi(p.island) || camera.position.z < RZ - 600);
      if (show !== archiShown) { archiShown = show; for (const o of ARCHI) o.visible = show; }
    }
  } else if (ADV.active) updateMer(dt, null, false);
  for (const q of players) {
    const aboard = q === p && q.mode === 'boat';
    if (q.ship.label) q.ship.label.visible = !aboard;
    poseShip(q.ship, q.pos, q.heading, dt, aboard ? -q.angVel * clamp(q.speed, 0, 40) * 0.01 : 0);
  }
  for (const v of visitors) poseShip(v.ship, v.pos, v.heading, dt, 0);
  if (previewShip && previewShip.root.visible) poseShip(previewShip, ATELIER_POS, 0.55, dt, 0);
  updateWake(dt);
  updateBoatBall(dt);
  const bdt = dt * timeScale(dt);   // arrêt sur image des gros coups
  runAnims(bdt);
  updateBattle(bdt);
  updateStyle(dt);
  updateAdventure(dt, state === 'play' ? cur() : null);
  refreshCompHud(dt, p);
  if (p) updateCompanion(dt, p, { scene, show: state === 'play' && p.mode === 'foot' && !enc && !ADV.ride && !!p.island, ground: (x, z, y) => floorAt(x, z, islandHeight(p.island, x, z), y) });   // Victini suit le dresseur s'il en possède un
  if (!!enc !== lastEncMusic) { lastEncMusic = !!enc; musicTimer = 0; }   // début / fin de combat : on change de musique aussitôt
  musicTimer -= dt; if (musicTimer <= 0) { musicTimer = 1; Sound.setMusic(musicKey(p)); Sound.setAmbience && Sound.setAmbience(ambKey(p), G.night); }
  Sound.ambTick && Sound.ambTick(dt);
  {   // les Pokémon sauvages réagissent au dresseur seulement quand il se promène librement
    const free = !!p && state === 'play' && p.mode === 'foot' && !enc && !uiBlocked() && !DLG.open && (!ADV.active || !!(p.adv && p.adv.flags.starter));
    updateWilds(dt, p ? p.tpos : null, { active: free, run: !!(keys.ShiftLeft || keys.ShiftRight) && (keys.KeyW || keys.KeyS || keys.KeyA || keys.KeyD || keys.ArrowUp || keys.ArrowDown || keys.ArrowLeft || keys.ArrowRight), touch: wildTouch });
  }
  unshakeCamera(); updateCamera(dt); if (state === 'play') shakeCamera(dt);
  updateFeel(dt);
  updateSky(dt, focus);
  {   // flou de profondeur : en combat sur la scène du combat, en cinématique sur le dresseur
    const bc = document.body.classList, fF = bc.contains('in-battle') ? (G.battleFocus || 0) : bc.contains('cine') && p && p.tpos ? focusOn(_pf.copy(p.tpos).setY(p.tpos.y + 1.2)) : 0;
    updatePostfx(dt, fF);
  }
  updateAir(dt, p && state === 'play' && p.mode === 'foot' && p.island && !p.island.interior ? p.tpos : null);   // pollen, lucioles, sable dans l'air
  if (state === 'play') { const h = G.hour; if (prevHour !== null && ((prevHour < 6 && h >= 6) || (h < prevHour && h >= 6))) newDay(); prevHour = h; }
  updateWorld(dt, camera.position);
  updatePort(dt, camera, p && p.mode === 'foot' ? p.tpos : null);
  updatePickups(dt, camera.position);
  ambTimer -= dt;
  if (ambTimer <= 0) {
    ambTimer = 0.25;
    if (!p) Sound.amb(0.16, 0.03);
    else if (p.mode === 'boat') { const k = Math.min(1, Math.abs(p.speed) / 40); Sound.amb(0.1 + 0.1 * k, 0.02 + 0.05 * k); }   // vagues plus douces : on entend la musique de mer
    else if (Sound.lieu && Sound.lieu.key) Sound.amb(0.015, 0.01);   // une vraie ambiance du lieu joue : le souffle de mer synthétique s'efface
    else Sound.amb(p.island.port ? 0.12 : 0.08, p.island.biome === 'glace' ? 0.1 : 0.03);
  }
  if (covered && coverRT > 0) return;   // écran titre : le monde est caché par la vidéo
  coverRT = 0.5;
  skipHiddenMatrices([REGION.group]);   // performance : on ne recalcule pas ce qui est caché
  composer.render();
}

/* =====================================================================
   POKEWIWI : AVENTURE (création du dresseur, menu, options, sauvegarde)
   ===================================================================== */
const AC_MODELS = ['ethan', 'acef'];   // deux personnages : Ethan (garçon) et la Dresseuse (fille), riggés, couleurs par partie
const AC_LABEL = { ethan: 'Ethan (garçon)', acef: 'Dresseuse (fille)', hoodie: 'Sweat', casual: 'Décontracté', adventurer: 'Aventurier', woman1: 'Citadine', woman3: 'Robe d\'été', adventurer2: 'Aventurière' };
const AC_PARTS = { hoodie: { top: 'Purple', bottom: 'LightBlue', hair: 'Hair' }, casual: { top: 'LightBrown', bottom: 'LightBlue', hair: 'Hair' }, adventurer: { top: 'Green', bottom: 'Brown', hair: 'Hair' }, woman1: { top: 'White', bottom: 'Orange', hair: 'Hair_Blond' }, woman3: { top: 'LimeGreen', bottom: 'Brown', hair: 'Red' }, adventurer2: { top: 'LightGreen', bottom: 'Green', hair: 'Hair_Brown' } };
const AC_COLORS = { top: ['Haut', ['#e8742c', '#e3350d', '#2a75bb', '#3ecf8e', '#f2d22e', '#8b5cc8', '#ef86b4', '#1d1d22', '#f4f4f4']], bottom: ['Bas', ['#2e3a52', '#1d1d22', '#5a4a3a', '#3d5a8a', '#7f7b4f', '#c9c0a0', '#8b5cc8']], hair: ['Cheveux', ['#2b1d14', '#6b3f26', '#a8482a', '#e8c070', '#1d1d22', '#c9c9c9', '#2fb8ff', '#ef86b4']], skin: ['Peau', ['#f5d0b0', '#e0b08a', '#c98e64', '#9a6646', '#6b4430']] };
/* Ethan : chaque partie de sa tenue se recolore directement (casquette, veste, short, sac, cheveux) */
const AC_RIG_COLORS = { ethan: { cap: ['Casquette', ['#2b2b30', '#e3350d', '#2a75bb', '#3ecf8e', '#f2d22e', '#8b5cc8', '#ef86b4', '#f4f4f4']], top: ['Veste', ['#c8452e', '#e8742c', '#2a75bb', '#3ecf8e', '#f2d22e', '#8b5cc8', '#ef86b4', '#1d1d22', '#f4f4f4']],
  bottom: ['Short', ['#3a3a40', '#1d1d22', '#2e3a52', '#3d5a8a', '#5a4a3a', '#7f7b4f', '#c9c0a0', '#8b5cc8']], bag: ['Sac', ['#c9ccd2', '#f2d22e', '#e3350d', '#2a75bb', '#3ecf8e', '#e8742c', '#1d1d22', '#ef86b4']],
  hair: ['Cheveux', ['#2b1d14', '#6b3f26', '#a8482a', '#e8c070', '#1d1d22', '#c9c9c9', '#2fb8ff', '#ef86b4']] },
  acef: { cap: ['Visière', ['#7fc6ea', '#f4f4f4', '#e3350d', '#2a75bb', '#3ecf8e', '#f2d22e', '#8b5cc8', '#ef86b4', '#1d1d22']], top: ['Haut', ['#9fd3ef', '#f4f4f4', '#e3350d', '#e8742c', '#3ecf8e', '#f2d22e', '#8b5cc8', '#ef86b4', '#1d1d22']],
  bottom: ['Bas', ['#3d6fb0', '#1d1d22', '#2e3a52', '#5a4a3a', '#7f7b4f', '#c9c0a0', '#8b5cc8', '#e3350d']], hair: ['Cheveux', ['#6b4a3f', '#2b1d14', '#a8482a', '#e8c070', '#1d1d22', '#c9c9c9', '#2fb8ff', '#ef86b4']] } };
const OLD_FEMALE = new Set(['woman1', 'woman3', 'adventurer2']);
/** anciennes sauvegardes : les anciens modèles deviennent Ethan ou la Dresseuse (on garde les couleurs haut / bas / cheveux) */
function migrateLook(look) {
  look = look || {}; if (AC_RIG_COLORS[look.model]) return look;
  const o = look.colors || {}, colors = {}; for (const k of ['top', 'bottom', 'hair']) if (o[k]) colors[k] = o[k];
  return Object.assign(look, { model: OLD_FEMALE.has(look.model) ? 'acef' : 'ethan', colors });
}
let acLook = { model: 'ethan', colors: {} }, acChar = null, acBusy = 0;
function lookColors(look) { look.colors = look.colors || {}; if (AC_RIG_COLORS[look.model]) return { ...look.colors }; const parts = AC_PARTS[look.model] || {}, c = {}; for (const k of ['top', 'bottom', 'hair']) if (look.colors[k] && parts[k]) c[parts[k]] = look.colors[k]; if (look.colors.skin) c.Skin = look.colors.skin; return c; }
async function refreshAcChar(anim = 'wave') {
  if (anim === 'talk' && acChar && acChar.setColors && acChar.def.model === acLook.model && AC_RIG_COLORS[acLook.model]) { acChar.setColors(lookColors(acLook)); acChar.play('talk'); return; }
  const id = ++acBusy; const ch = await makeChar({ model: acLook.model, colors: lookColors(acLook), player: true });
  if (id !== acBusy) { ch.dispose(); return; }
  if (acChar) acChar.dispose(); acChar = ch; ch.group.position.copy(startPosition()); ch.group.rotation.y = 0; ch.play(anim);
}
function renderAcUI() {
  const box = $('acModels'); box.innerHTML = '';
  for (const m of AC_MODELS) { const b = el('button', 'ac-model' + (acLook.model === m ? ' sel' : ''), AC_LABEL[m]); b.addEventListener('click', () => { acLook.model = m; acLook.colors = {}; Sound.blip(); renderAcUI(); refreshAcChar(); }); box.appendChild(b); }
  const cb = $('acColors'); cb.innerHTML = '';
  for (const [k, [label, list]] of Object.entries(AC_RIG_COLORS[acLook.model] || AC_COLORS)) {
    const row = el('div', 'ac-row'); row.appendChild(el('span', 'ac-lbl2', label));
    const sw = el('div', 'ac-sw');
    const o = el('button', 'sw orig' + (!acLook.colors[k] ? ' sel' : ''), '↺'); o.title = 'Couleur d\'origine'; o.addEventListener('click', () => { delete acLook.colors[k]; renderAcUI(); refreshAcChar('talk'); }); sw.appendChild(o);
    for (const c of list) { const b = el('button', 'sw' + (acLook.colors[k] === c ? ' sel' : '')); b.style.background = c; b.addEventListener('click', () => { acLook.colors[k] = c; Sound.blip(); renderAcUI(); refreshAcChar('talk'); }); sw.appendChild(b); }
    row.appendChild(sw); cb.appendChild(row);
  }
}
async function openCreate() {
  state = 'create'; $('home').classList.add('hidden'); $('advCreate').classList.remove('hidden');
  for (const o of ARCHI) o.visible = false; archiShown = false;   // les îles de l'Archipel (des millions de triangles) ne se voient pas d'ici
  $('acName').value = ''; renderAcUI(); await refreshAcChar();
  const sp = startPosition(); createCull(sp, 90); controls.enabled = true; controls.target.set(sp.x, sp.y + 1.6, sp.z); controls.minDistance = 4; controls.maxDistance = 12; controls.autoRotate = false;
  camera.position.set(sp.x + 1.5, sp.y + 2.4, sp.z + 7.5);
  setTimeout(() => $('acName').focus(), 100);
}
/* Écran de création : on ne voit que les alentours de la maison. Tout ce qui est à plus de R mètres sort du rendu
   (masque de calques, sans toucher à « visible » que les autres systèmes gèrent) et revient en entrant dans le jeu.
   Sans ça, le jeu dessine tout le village (≈ 2 000 dessins, 2,5 millions de triangles) derrière le menu. */
const createHidden = [], _cs = new THREE.Sphere();
function createCull(c, R) {
  createUncull(); REGION.group.updateMatrixWorld(true);
  REGION.group.traverse(o => {
    if (!(o.isMesh || o.isPoints || o.isLine) || o.frustumCulled === false || o.layers.mask === 0) return;
    if (o.isInstancedMesh) { if (!o.boundingSphere) o.computeBoundingSphere(); _cs.copy(o.boundingSphere); }
    else { const g = o.geometry; if (!g || !g.attributes.position) return; if (!g.boundingSphere) g.computeBoundingSphere(); _cs.copy(g.boundingSphere); }
    _cs.applyMatrix4(o.matrixWorld);
    if (_cs.center.distanceTo(c) - _cs.radius > R) { createHidden.push([o, o.layers.mask]); o.layers.mask = 0; }
  });
}
function createUncull() { for (const [o, m] of createHidden) o.layers.mask = m; createHidden.length = 0; }
function adventurize(p, adv, look, char, fresh) {
  disposeTrainer(p.trainer); p.trainer = char; p.island = REGION; p.anchor = { x: 1e7, z: 1e7 }; p.adv = adv; p.look = look;
  p.ship.root.visible = false; p.pos.set(1e5, 0, 1e5); p.mode = 'foot';
  if (fresh) { p.tpos.copy(startPosition()); p.tyaw = Math.PI / 2; p.balls = {}; p.money = 3000; }
  p.camYaw = p.tyaw + Math.PI; p.camPitch = 0.28; p.camDist = 9;
  char.group.position.copy(p.tpos); char.group.rotation.y = p.tyaw;
}
const ARCHI = []; let archiShown = false;
function enterPlay() {
  state = 'play'; ADV.active = true; restylePort(); document.body.classList.add('adv'); createUncull();
  for (const o of ARCHI) o.visible = false; archiShown = false; adventureLevels();
  if (hasBoat(cur()) && cur().mode !== 'boat' && !isArchi(cur().island)) moorAtBrume(cur());
  $('advCreate').classList.add('hidden'); $('home').classList.add('hidden'); $('atelier').classList.add('hidden'); $('hud').classList.remove('hidden'); $('advBar').classList.remove('hidden');
  controls.enabled = false; controls.autoRotate = false; camLook.copy(cur().tpos);
  setCurrentPlayer(0, true); snapCam(); updateHUD(true);
  // photo de profil : on attend que le personnage ait pris sa pose, puis on la rafraîchit de temps en temps
  portraitURL = null; setTimeout(() => makePortrait(cur()), 1800); clearInterval(window.__portraitT); window.__portraitT = setInterval(() => { if (state === 'play' && !enc && !ADV.cine) makePortrait(cur()); }, 60000);
}
async function beginAdventure() {
  const name = ($('acName').value.trim() || (CHAR_SEXE[acLook.model] === 'F' ? 'Lina' : 'Sacha')).slice(0, 14);
  if (!acChar) return;
  const cfg = defaultCfg(0); cfg.pseudo = name; const ship = createShip(cfg);
  const p = createPlayer(0, cfg, ship);
  adventurize(p, { flags: {}, badges: [], defeated: [], heal: 'maison' }, structuredClone(acLook), acChar, true);
  placeStart(p); acChar.group.position.copy(p.tpos); acChar.group.rotation.y = p.tyaw;
  acChar = null; players.length = 0; players.push(p); curIdx = 0;
  await spawnNPCs(); enterPlay();
  await introScene(); saveGame(true);   // première sauvegarde : la partie existe dans son emplacement
}
const CHAR_SEXE = { acef: 'F', woman1: 'F', woman3: 'F', adventurer2: 'F' };
async function loadAdventure(s) {
  const cfg = normalizeCfg(s.player.cfg, 0), ship = createShip(cfg); const p = createPlayer(0, cfg, ship, s.player);
  p.balls = s.player.balls || {}; p.tpos.set(...s.tpos); p.tyaw = s.tyaw || 0;
  s.look = migrateLook(s.look);
  const char = await makeChar({ model: s.look.model, colors: lookColors(s.look), player: true });
  adventurize(p, Object.assign({ flags: {}, badges: [], defeated: [], heal: 'maison' }, s.adv), s.look, char, false);
  players.length = 0; players.push(p); curIdx = 0;   // avant restoreRoom : les barrières d'histoire lisent les badges du joueur
  if (s.rz === undefined && !s.room) p.tpos.z += RZ - RZ_OLD;   // ancienne sauvegarde : la région a été déplacée près de l'archipel
  const sea = s.sea, sIsl = sea && sea.isl ? (sea.isl === PORT.id ? PORT : ISLANDS.find(i => i.id === sea.isl)) : null;
  if (sea && hasBoat(p)) { p.pos.set(sea.x, 0, sea.z); p.heading = sea.h || 0; p.ship.root.visible = true; }
  if (sIsl && hasBoat(p)) { p.island = sIsl; p.anchor = sea.anchor || { x: 1e7, z: 1e7 }; p.mode = 'foot'; if (boatStored(p)) p.ship.root.visible = false; }
  else if (boatStored(p)) p.adv.flags.boatBall = false;   // (hors de l'archipel, le bateau est toujours au ponton)
  else if (sea && sea.mode === 'boat' && hasBoat(p)) { p.mode = 'boat'; p.island = null; seatTrainer(p.trainer, p.ship); }
  else restoreRoom(p, s.room);
  if (s.badPos) placeStart(p);
  if (typeof s.hour === 'number') G.hour = s.hour; dayNum = s.day || 1; G.day = dayNum; prevHour = G.hour;
  await spawnNPCs(); enterPlay(); toast(`▶ Bon retour, ${p.cfg.pseudo} !`);
  celesteResume(p);   // partie sauvegardée dans les Îles Célestes : on y retourne
}
/* ---------- écran titre (vidéo) : Start lance directement la partie ---------- */
const TITLE = { ready: false, go: null };
function titleGo(kind, chosen = false) {
  if (TITLE.go) return;
  if (kind === 'new' && !chosen && !pickNewSlot()) return;
  TITLE.go = kind; Sound.init(); Sound.sfx('confirm', 0.8);
  $('titleScreen').classList.add('go');
  if (TITLE.ready) setTimeout(titleLaunch, 450); else $('titleScreen').querySelector('.ts-load').classList.remove('hidden');
}
function titleLaunch() {
  const ts = $('titleScreen'), kind = TITLE.go; ts.classList.add('gone'); setTimeout(() => { ts.classList.add('hidden'); $('titleVideo').pause(); }, 700);
  if (kind === 'modes') { for (const o of ARCHI) o.visible = true; $('home').classList.remove('hidden'); Sound.setMusic('menu'); return; }
  const a = readAdvSave(slot, true);
  if (kind === 'new' || !a) openCreate(); else loadAdventure(a);
}
{
  const ts = $('titleScreen'), tv = $('titleVideo');
  // la vidéo tourne en boucle (et repart d'elle-même si un navigateur s'arrête à la fin)
  tv.loop = true; tv.addEventListener('ended', () => { tv.currentTime = 0; tv.play().catch(() => {}); });
  tv.play().catch(() => {});
  if (readAdvSave()) $('tsNew').classList.remove('hidden');
  ts.addEventListener('click', e => { if (e.target.closest('.ts-links')) return; titleGo('start'); });
  // musique de l'écran titre = la bande-son de la vidéo d'ouverture (« Chiptune Adventures », Juhani Junkala, CC0).
  // On essaie de la lancer tout de suite ; si le navigateur bloque le son avant le premier geste,
  // la vidéo tourne sans le son et le bouton « Activer la musique » le remet sans lancer la partie
  const snd = $('tsSound'), sndCheck = () => snd.classList.toggle('hidden', !tv.muted || Sound.muted);
  // bande-son de la vidéo remixée à −26 LUFS (pics à −6,6 dB, aigus adoucis) ; à 0,25 elle sonne vers −38 LUFS, nettement sous la musique du jeu (≈ −24).
  // Le son monte en douceur sur 2,5 s : jamais de musique qui éclate d'un coup à l'ouverture (demande du joueur)
  let fadeT = 0;
  const vidSound = () => { if (Sound.muted) return; const to = Math.min(1, Math.max(0, Sound.musicVol / 0.42 * 0.25)), t0 = performance.now();
    clearInterval(fadeT); tv.volume = 0; tv.muted = false;
    fadeT = setInterval(() => { const k = Math.min(1, (performance.now() - t0) / 2500); tv.volume = to * k * k; if (k >= 1) clearInterval(fadeT); }, 50);
    tv.play().catch(() => { clearInterval(fadeT); tv.muted = true; tv.play().catch(() => {}); sndCheck(); }); };
  Sound.init(); vidSound();
  snd.addEventListener('click', e => { e.stopPropagation(); Sound.unlock(); vidSound(); setTimeout(sndCheck, 400); });
  const sndT = setInterval(() => { sndCheck(); if (ts.classList.contains('hidden')) clearInterval(sndT); }, 700); setTimeout(sndCheck, 1500);
  $('tsNew').addEventListener('click', () => titleGo('new')); $('tsSlots').addEventListener('click', () => { Sound.init(); Sound.blip(); openSlots(); }); $('tsModes').addEventListener('click', () => titleGo('modes'));
  // version à télécharger (zip Windows, fabriqué par outils/telechargement/faire-zip.cjs) : proposée seulement sur le site, sur un PC Windows
  if (/Windows/.test(navigator.userAgent) && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname) && !matchMedia('(pointer: coarse)').matches) { const dl = $('tsDl'); dl.classList.remove('hidden');
    dl.addEventListener('click', () => { if (confirm("Télécharger PokeWiwi pour Windows ? (zip d'environ 330 Mo)\n\nEnsuite : extrais le zip, ouvre le dossier PokeWiwi et double-clique sur « Jouer ».\nAttention : la version téléchargée a ses propres sauvegardes, séparées de celles du site.")) location.href = 'https://github.com/wilted14/pokewiwi/releases/download/telechargement/PokeWiwi.zip'; }); }
  addEventListener('keydown', e => { if (!TITLE.go && !ts.classList.contains('hidden') && !openModals.has('slotModal') && (e.code === 'Enter' || e.code === 'Space' || e.code === 'NumpadEnter')) { e.preventDefault(); e.stopImmediatePropagation(); titleGo('start'); } }, true);
}
$('advNewBtn').addEventListener('click', () => { if (!pickNewSlot()) return; Sound.init(); Sound.blip(); openCreate(); });
$('advContinueBtn').addEventListener('click', () => { const a = readAdvSave(slot, true); if (!a) return; Sound.init(); Sound.blip(); loadAdventure(a); });
$('acGo').addEventListener('click', () => { Sound.init(); Sound.sfx('confirm', 0.6); beginAdventure(); });
$('acName').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); beginAdventure(); } });

/* ---------- HUD de l'aventure : carte de dresseur, équipe, touches ---------- */
export const ADV_RANKS = ['Dresseur Débutant', 'Dresseur Junior', 'Dresseur Confirmé', 'Dresseur As', 'Dresseur d\'Élite', 'Maître Pokémon'];
// les badges : js/badges.js (BADGE_LIST)
let advHudKey = '';
/** portrait du personnage (rendu 3D de son visage) pour le médaillon de la carte de profil */
let portraitURL = null, portraitBusy = false;
function makePortrait(p) {
  const ch = p && p.trainer; if (!ch || !ch.group || portraitBusy) return; portraitBusy = true;
  try {
    const S = 256, LAYER = 7, g = ch.group, rt = new THREE.WebGLRenderTarget(S, S, { samples: 4 }); rt.texture.colorSpace = THREE.SRGBColorSpace;
    const cam = new THREE.PerspectiveCamera(26, 1, 0.1, 60); cam.layers.set(LAYER);
    g.updateMatrixWorld(true);
    let head = null; g.traverse(o => { if (!head && o.isBone && /head/i.test(o.name)) head = o; });
    const hp = head ? head.getWorldPosition(new THREE.Vector3()) : g.position.clone().add(new THREE.Vector3(0, (ch.height || 2.9) * 0.88, 0));
    const yaw = g.rotation.y, fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw));
    const target = hp.clone().add(new THREE.Vector3(0, -0.12, 0));
    cam.position.copy(target).addScaledVector(fwd, 2.5).add(new THREE.Vector3(Math.cos(yaw) * 0.55, 0.18, -Math.sin(yaw) * 0.55)); cam.lookAt(target);
    const tagged = []; g.traverse(o => { if (!o.layers.isEnabled(LAYER)) { o.layers.enable(LAYER); tagged.push(o); } });
    const lights = []; scene.traverse(o => { if (o.isLight && !o.layers.isEnabled(LAYER)) { o.layers.enable(LAYER); lights.push(o); } });
    const key = new THREE.DirectionalLight('#ffffff', 1.6); key.position.copy(cam.position).add(new THREE.Vector3(0, 2, 0)); key.target.position.copy(target); key.layers.set(LAYER); scene.add(key, key.target);
    const oldT = renderer.getRenderTarget(), oldC = renderer.getClearColor(new THREE.Color()), oldA = renderer.getClearAlpha(), fog = scene.fog, bgr = scene.background;
    scene.fog = null; scene.background = null; renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam);
    const px = new Uint8Array(S * S * 4); renderer.readRenderTargetPixels(rt, 0, 0, S, S, px);
    renderer.setRenderTarget(oldT); renderer.setClearColor(oldC, oldA); scene.fog = fog; scene.background = bgr;
    for (const o of tagged) o.layers.disable(LAYER); for (const o of lights) o.layers.disable(LAYER); scene.remove(key, key.target); rt.dispose();
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const c2 = cv.getContext('2d'), img = c2.createImageData(S, S);
    for (let y = 0; y < S; y++) img.data.set(px.subarray((S - 1 - y) * S * 4, (S - y) * S * 4), y * S * 4);   // l'image arrive à l'envers
    c2.putImageData(img, 0, 0);
    portraitURL = cv.toDataURL('image/png');
    applyHudPhoto(p);
  } catch (e) { console.warn('Portrait impossible', e); }
  portraitBusy = false;
}
function renderAdvBar(p) {
  prepPlayer(p); loadFrames();
  const team = teamOf(p), r = rankOf(p.xp), badges = p.adv.badges || [];
  const key = [p.adv.flags.starter, p.money, p.xp, badges.join(), p.dexSeen.size, p.dexCaught.size, team.map(m => [m.uid, m.hp, m.level, m.exp, m.status, m.name].join(':')).join('|')].join('#');
  if (key === advHudKey) return; advHudKey = key;
  { const msgs = checkWiwidex(p); if (msgs.length) (/Charme WiWi/.test(msgs[0]) ? (Sound.sfx('confirm', 0.9), charmeAward()) : Promise.resolve()).then(() => msgs.forEach((m, i) => setTimeout(() => { toast(m.replace(/[{][/]?b[}]/g, ''), 4200); if (!i) Sound.sfx('confirm', 0.8); }, i * 4400))); }
  // carte de dresseur
  applyHudPhoto(p);
  $('ahName').textContent = p.cfg.pseudo;
  $('ahRankN').textContent = r.level; $('ahRank').textContent = ['Débutant', 'Junior', 'Confirmé', 'As', 'Élite', 'Maître'][r.level - 1] || r.name;
  // la carte de profil prend le type du starter (Plante / Feu / Eau)
  const st = { 906: 'plante', 909: 'feu', 912: 'eau', 1: 'plante', 4: 'feu', 7: 'eau' }[p.adv.flags.starter] || 'eau';
  $('ahCard').dataset.t = st; $('ahPill').dataset.t = st; $('ahPill').textContent = { eau: '💧 EAU', feu: '🔥 FEU', plante: '🍃 PLANTE' }[st];
  $('ahBadgeN').textContent = `${badges.length}/8`; withFx($('ahCard').querySelector('.pf-frame'), 6);
  $('ahXp').style.width = (r.progress * 100) + '%'; const nf = n => Math.round(n).toLocaleString('fr-FR'); $('ahXpTxt').textContent = r.next ? `${nf(r.xp)} / ${nf(r.next)} XP` : `${nf(r.xp)} XP · max`;
  $('abMoney').textContent = fmt(p.money);
  $('ahDex').textContent = `📕 ${p.dexCaught.size} pris · ${p.dexSeen.size} vus`;
  const bg = $('abBadges'); bg.innerHTML = '';
  BADGE_LIST.forEach((B, i) => { const own = badges.includes(B.id), b = el('span', 'ah-badge' + (own ? ' own' : '') + (own && B.img ? ' img' : '')); if (own) { b.style.setProperty('--c', B.col); b.appendChild(badgeIcon(B)); b.title = 'Badge ' + B.name; } else b.title = 'Badge ' + (i + 1) + ' : pas encore obtenu'; bg.appendChild(b); });
  // équipe
  const t = $('abTeam'); t.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const m = team[i];
    if (!m) continue;
    const mx = Math.max(1, calcMaxHp(m)), ratio = Math.max(0, m.hp) / mx, ko = m.hp <= 0;
    { const w = el('div', 'ah-slot'); w.innerHTML = plateHTML(m, mx, { ko, lead: i === 0, img: monImg(m.dex, m.shiny), status: ko ? 'KO' : m.status ? (STATUS_NAME[m.status] || m.status) : '' }); const np = w.firstElementChild; withFx(np, 5); w.title = `${m.name} · Niv. ${m.level} · ${(m.types || []).join(' / ')}
(glisse pour changer l'ordre)`; w.addEventListener('click', () => { if (!ahJustDragged) openTeam(); }); w.addEventListener('pointerdown', e => ahDragStart(e, w, i)); w.querySelectorAll('img').forEach(im => im.draggable = false); t.appendChild(w); continue; }
    const tc = (TYPE_INFO[(m.types || [])[0]] || ['#8a8f99'])[0], tc2 = (TYPE_INFO[(m.types || [])[1]] || [tc])[0];
    const d = el('div', 'ah-mon' + (ko ? ' ko' : '') + (i === 0 ? ' lead' : '')); d.style.setProperty('--tc', tc); d.style.setProperty('--tc2', tc2);
    const pic = el('div', 'ah-pic'); pic.appendChild(monImgEl(m, '')); d.appendChild(pic);
    const info = el('div', 'ah-mi');
    const gender = m.gender === 'M' ? '<b class="g m">♂</b>' : m.gender === 'F' ? '<b class="g f">♀</b>' : '';
    const st = ko ? '<span class="ah-st ko">K.O.</span>' : m.status ? `<span class="ah-st st-${m.status}">${STATUS_NAME[m.status] || m.status}</span>` : '';
    const xp = expProgress(m);
    info.innerHTML = `<div class="ah-top"><span class="ah-mn">${m.name}</span>${gender}${st}<span class="ah-lv">N.${m.level}</span></div>
      <div class="ah-hp"><em>PV</em><div class="ah-bar"><i class="${ratio > 0.5 ? '' : ratio > 0.2 ? 'mid' : 'low'}" style="width:${ratio * 100}%"></i></div><span>${Math.max(0, m.hp)}/${mx}</span></div>
      <div class="ah-exp"><i style="width:${xp.ratio * 100}%"></i></div>`;
    d.appendChild(info); d.title = `${m.name} · Niv. ${m.level} · ${(m.types || []).join(' / ')}`;
    d.addEventListener('click', () => openTeam()); t.appendChild(d);
  }
}
/* ---------- glisser une plaque de l'équipe (à gauche) pour changer l'ordre ----------
   la plaque suit la souris (ou le doigt), les autres se poussent pour lui faire de la place ; on lâche : c'est rangé */
let ahDrag = null, ahJustDragged = false;
function ahDragStart(e, w, i) {
  if (e.button !== 0 || document.body.classList.contains('in-battle')) return;
  e.preventDefault();
  ahDrag = { w, i, to: i, x0: e.clientX, y0: e.clientY, on: false };
}
addEventListener('pointermove', e => {
  const d = ahDrag; if (!d) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    d.on = true; d.slots = [...$('abTeam').children]; d.rects = d.slots.map(s => s.getBoundingClientRect());
    d.step = d.rects.length > 1 ? d.rects[1].top - d.rects[0].top : d.rects[0].height;
    d.w.classList.add('ah-dragging'); document.body.classList.add('ah-sorting'); Sound.blip && Sound.blip();
  }
  e.preventDefault();
  const dy = e.clientY - d.y0, r = d.rects[d.i], cy = r.top + r.height / 2 + dy;
  let to = 0; d.rects.forEach((q, k) => { if (k !== d.i && q.top + q.height / 2 < cy) to++; });
  if (to !== d.to) { d.to = to; Sound.sfx && Sound.sfx('click', 0.25, 0.05); }
  d.slots.forEach((s, k) => {
    if (k === d.i) { s.style.transform = `translate(${Math.max(-10, Math.min(30, e.clientX - d.x0))}px, ${dy}px) scale(1.06) rotate(-2deg)`; return; }
    const off = k > d.i && k <= to ? -d.step : k < d.i && k >= to ? d.step : 0;
    s.style.transform = off ? `translateY(${off}px)` : '';
  });
}, { passive: false });
function ahDragEnd() {
  const d = ahDrag; ahDrag = null; if (!d || !d.on) return;
  ahJustDragged = true; setTimeout(() => { ahJustDragged = false; }, 0);
  document.body.classList.remove('ah-sorting'); d.w.classList.remove('ah-dragging');
  d.slots.forEach(s => { s.style.transform = ''; });
  if (d.to === d.i) return;
  const p = cur(), uid = p.team[d.i]; if (uid == null) return;
  p.team.splice(d.i, 1); p.team.splice(d.to, 0, uid);
  const m = p.mons.find(x => x.uid === uid);
  if (m) toast(d.to === 0 ? `⭐ ${m.name} passe en tête de l'équipe !` : `${m.name} passe à la place ${d.to + 1}.`);
  Sound.blip && Sound.blip(); advHudKey = ''; updateHUD(true); saveGame();
}
addEventListener('pointerup', ahDragEnd);
addEventListener('pointercancel', ahDragEnd);
$('abMenuBtn').addEventListener('click', () => openAdvMenu());
$('abComp').addEventListener('click', () => compKey());

/* ---------- menu principal (Échap) ---------- */
/** grande carte de la région (touche C) */
function showWorldMap() {
  openWorldMap(cur(), { close: () => closeModal('regionMap'), canHome: hasBoat(cur()), home: () => goHomePort(cur()), course: id => {   // clic sur une île de la carte : on met le cap dessus
    const p = cur(), d = destinations(BRUME.moor).find(q => q.id === id); if (!d || !hasBoat(p)) return;
    const from = p.pos; setCourse(from.x, from.z, d); closeModal('regionMap'); Sound.sfx('confirm', 0.7);
    toast(p.mode === 'boat' ? `🧭 Cap sur ${d.name} ! Suis le courant lumineux.` : `🧭 Cap sur ${d.name} ! Remonte à bord${p.island === REGION ? ' au bout du ponton de Port-Brume' : ''} : le courant lumineux t'attend.`, 3600);
  } });
  openModal('regionMap'); Sound.sfx('book', 0.5);
}
function openAdvMenu() {
  const g = $('amGrid'); g.innerHTML = '';
  const p = cur();
  const items = [
    ['⚔️', 'Équipe', 'P', () => { closeModal('advMenu'); openTeam(); }],
    ['📕', 'Pokédex', 'X', () => { closeModal('advMenu'); openDex(); }],
    ['🎒', 'Sac', 'I', () => { closeModal('advMenu'); toggleBag(); }],
    ['🗺️', 'Carte de la région', 'C', () => { closeModal('advMenu'); showWorldMap(); }],
    ['🪪', 'Carte de dresseur', '', () => { closeModal('advMenu'); openTrainerCard(); }],
    ['⚙️', 'Options', '', () => { closeModal('advMenu'); openOptions(); }],
    ['💾', 'Sauvegarder', '', () => { saveGame(true); Sound.sfx('confirm', 0.6); toast('💾 Partie sauvegardée !'); closeModal('advMenu'); }],
    ['▶', 'Reprendre', 'Échap', () => closeModal('advMenu')],
    ['🏠', 'Écran titre', '', () => { if (confirm('Retourner à l’écran titre ? Tout ce qui n’a pas été sauvegardé sera perdu.')) location.reload(); }],
  ];
  for (const [ic, label, key, fn] of items) { const b = el('button', 'am-btn'); b.append(el('span', 'am-ic', ic), el('b', '', label)); if (key) b.appendChild(el('kbd', '', key)); b.addEventListener('click', () => { Sound.blip(); fn(); }); g.appendChild(b); }
  // en-tête : photo de profil (clic : la changer) + pseudo
  const head = $('amHead'); head.innerHTML = '';
  const av = avatarEl(p); av.title = 'Changer ma photo de profil'; av.addEventListener('click', () => { Sound.blip(); closeModal('advMenu'); openTrainerCard(true); });
  const who = el('div', 'am-who'), edit = el('button', 'am-edit', '✏️ Changer ma photo');
  edit.addEventListener('click', () => { Sound.blip(); closeModal('advMenu'); openTrainerCard(true); });
  who.append(el('small', '', 'Menu'), el('b', '', p.cfg.pseudo), edit); head.append(av, who);
  // la quête du WiWiDex, directement dans le menu
  const q = $('amQuest'); q.innerHTML = ''; q.append(wiwiQuestEl(p));
  Sound.sfx('open', 0.5); openModal('advMenu');
}
/** le panneau de la quête du WiWiDex : progression par génération, puis la récompense en bas */
function wiwiQuestEl(p) {
  const prog = wiwidexProgress(p), done = prog.filter(g => g.n >= g.goal).length;
  const total = prog.reduce((s, g) => s + Math.min(g.n, g.goal), 0), max = WIWI_GOAL * prog.length;
  const q = el('div', 'wq');
  const head = el('div', 'wq-head'), ttl = el('div');
  ttl.append(el('div', 'wq-kicker', '✦ Grande quête ✦'), el('div', 'wq-title', 'WiWiDex'));
  const cnt = el('div', 'wq-count', String(total)); cnt.append(el('small', '', ` / ${max}`), el('em', '', 'Pokémon réunis'));
  head.append(ttl, cnt); q.append(head);
  const all = el('div', 'wq-all'); all.style.setProperty('--w', (total / max * 100).toFixed(1) + '%'); q.append(all);
  q.append(el('p', 'wq-sub', `Attrape ${WIWI_GOAL} Pokémon différents dans chacune des 9 générations ! 🔍 Clique sur une génération pour voir où les trouver.`));
  const gens = el('div', 'wq-gens');
  for (const g of prog) {
    const ok = g.n >= g.goal, d = el('button', 'wq-gen' + (ok ? ' done' : '')), n = el('b', '', String(Math.min(g.n, g.goal)));
    d.title = `Voir les Pokémon de la génération ${g.gen} (${GEN_NAMES[g.gen - 1]})`; d.addEventListener('click', () => { Sound.blip(); openGenDex(g.gen); });
    n.append(el('small', '', '/' + g.goal)); d.style.setProperty('--w', Math.min(100, g.n / g.goal * 100) + '%');
    d.append(el('span', '', 'Gén. ' + g.gen), n, el('i')); gens.append(d);
  }
  { const d = el('div', 'wq-gen sum' + (done === 9 ? ' done' : '')), n = el('b', '', String(done)); n.append(el('small', '', '/9')); d.style.setProperty('--w', done / 9 * 100 + '%'); d.append(el('span', '', 'Finies'), n, el('i')); gens.append(d); }
  q.append(gens);
  // la récompense, en bas, bien en vue
  const got = hasCharmeWiwi(p), rw = el('div', 'wq-reward' + (got ? ' got' : '')), charm = el('div', 'wq-charm'), txt = el('div', 'wq-rtxt');
  charm.append(charmeImg());
  txt.append(el('small', '', got ? 'Récompense obtenue !' : 'Récompense'), el('b', '', 'Charme WiWi'), el('span', '', '+ le cadre de profil arc-en-ciel WiWi'));
  rw.append(charm, txt, el('div', 'wq-lock', got ? '✔ Dans ton sac' : `🔒 ${done}/9`)); q.append(rw);
  const cel = celestesOuvertes(p), bonus = el('div', 'wq-bonus' + (cel ? ' got' : ''));
  bonus.append(el('span', '', '☁️'), el('b', '', 'Bonus : les Îles Célestes'),
    el('em', '', cel ? 'Débloquées !' : `${got ? '✔' : '⬜'} WiWiDex · ${ligueBattue(p) ? '✔' : '⬜'} Ligue`));
  q.append(bonus);
  q.append(el('p', 'wq-hint', "💡 Wiwi, l'Archiviste du WiWiDex, t'attend dans le labo du Prof. Fougère."));
  return q;
}

/* ---------- la fenêtre d'une génération : les Pokémon du jeu, où les trouver, et ceux déjà attrapés ---------- */
let wqdFilter = 'tous';
function openGenDex(gen) {
  const p = cur(), box = $('wqDexCard'); box.innerHTML = '';
  const list = genList(p, gen), n = list.filter(m => m.caught).length, goal = WIWI_GOAL;
  const close = el('button', 'close', '✕'); close.addEventListener('click', () => closeModal('wqDexModal'));
  const head = el('div', 'wqd-head'), prev = el('button', 'wqd-nav', '‹'), next = el('button', 'wqd-nav', '›'), ttl = el('div', 'wqd-ttl');
  prev.disabled = gen <= 1; next.disabled = gen >= 9; prev.title = 'Génération précédente'; next.title = 'Génération suivante';
  prev.addEventListener('click', () => { Sound.blip(); openGenDex(gen - 1); });
  next.addEventListener('click', () => { Sound.blip(); openGenDex(gen + 1); });
  ttl.append(el('small', '', `✦ WiWiDex · ${GEN_NAMES[gen - 1]} ✦`), el('b', '', `Génération ${gen}`));
  head.append(prev, ttl, next);
  const prog = el('div', 'wqd-prog' + (n >= goal ? ' done' : '')); prog.style.setProperty('--w', Math.min(100, n / goal * 100) + '%');
  const pt = el('div', 'wqd-ptxt'); pt.append(el('b', '', `${Math.min(n, goal)} / ${goal}`), el('span', '', n >= goal ? '✔ Génération complétée !' : `encore ${goal - n} à attraper`));
  prog.append(pt, el('i'), el('em', '', `${list.length} espèces de ${GEN_NAMES[gen - 1]} dans le jeu · ${n} attrapée${n > 1 ? 's' : ''}`));
  const tabs = el('div', 'wqd-tabs'), grid = el('div', 'wqd-grid');
  const render = () => {
    grid.innerHTML = ''; grid.scrollTop = 0;
    for (const b of tabs.children) b.classList.toggle('on', b.dataset.f === wqdFilter);
    const L = list.filter(m => wqdFilter === 'tous' || (wqdFilter === 'pris') === m.caught);
    if (!L.length) grid.append(el('p', 'wqd-empty', wqdFilter === 'pris' ? 'Aucun Pokémon de cette génération pour l’instant… à toi de jouer !' : '🎉 Tu les as tous attrapés !'));
    for (const m of L) grid.append(wqdCard(m));
  };
  for (const [id, label, c] of [['tous', 'Tous', list.length], ['manque', 'À attraper', list.length - n], ['pris', '✔ Attrapés', n]]) {
    const b = el('button', 'wqd-tab', label); b.dataset.f = id; b.append(el('small', '', String(c)));
    b.addEventListener('click', () => { Sound.blip(); wqdFilter = id; render(); }); tabs.append(b);
  }
  box.append(close, head, prog, tabs, grid, el('p', 'wqd-hint', '🌿 hautes herbes · 🏝️ île de l’archipel (en bateau) · ⭐ légendaire · 🧬 évolution · 🦴 fossile · 🎁 cadeau'));
  render();
  if (!openModals.has('wqDexModal')) { Sound.sfx('book', 0.5); openModal('wqDexModal'); }
}
/** une fiche : l'image, le nom, attrapé ou non, et les lieux où le trouver (clic : tous les lieux) */
function wqdCard(m) {
  const c = el('div', 'wqd-mon' + (m.caught ? ' got' : '')), pic = el('div', 'wqd-pic'), im = el('img');
  im.loading = 'lazy'; im.alt = m.name; im.src = monImg(m.dex); im.onerror = () => { im.onerror = null; im.src = monArt(m.dex); };
  pic.append(im); if (m.caught) pic.append(el('i', 'wqd-ok', '✔'));
  const body = el('div', 'wqd-body'), top = el('div', 'wqd-name');
  top.append(el('small', '', '#' + String((DEX[m.dex] && DEX[m.dex].num) || m.dex).padStart(3, '0')), el('b', '', m.name), el('span', 'wqd-tag' + (m.caught ? ' got' : m.seen ? ' seen' : ''), m.caught ? 'Attrapé' : m.seen ? 'Déjà vu' : 'À trouver'));
  const ul = el('ul', 'wqd-how'), how = m.how.length ? m.how : [{ ic: '📕', where: 'Déjà dans ton Pokédex', info: '' }];
  how.forEach((h, i) => { const li = el('li', i >= 2 ? 'x' : ''); li.append(el('span', '', h.ic), el('b', '', h.where)); if (h.info) li.append(el('em', '', h.info)); ul.append(li); });
  if (how.length > 2) {
    const more = el('li', 'more', `+ ${how.length - 2} autre${how.length > 3 ? 's' : ''} façon${how.length > 3 ? 's' : ''} de l'obtenir`); ul.append(more);
    c.classList.add('can'); c.addEventListener('click', () => { const o = c.classList.toggle('open'); more.textContent = o ? '▲ Réduire' : `+ ${how.length - 2} autre${how.length > 3 ? 's' : ''} façon${how.length > 3 ? 's' : ''} de l'obtenir`; Sound.blip(); });
  }
  body.append(top, ul); c.append(pic, body);
  return c;
}

/* ---------- photo de profil : chaque badge d'Arène débloque une photo, un Pokémon et un cadre ---------- */
const BADGE_MON = { galet: 95, ressac: 131, foudre: 25, cassoulet: 6, harmonie: 448, givredragon: 646, mirage: 94 };
function profilChoices(p) {
  const f = p.adv.flags || {}, own = id => p.adv.badges.includes(id);
  const photos = [{ id: 'dresseur', label: 'Ton dresseur', img: portraitURL, emoji: (p.cfg.pseudo || '?').slice(0, 1).toUpperCase(), ok: true }];
  if (f.starter) photos.push({ id: 'starter', label: 'Ton starter', img: monArt(f.starter), ok: true });
  const frames = [{ id: 'base', label: 'Classique', col: '#f4f1e6', ok: true }];
  for (const B of BADGE_LIST) {
    if (!B.img) continue;
    const ok = own(B.id), need = 'Badge ' + B.name;
    photos.push({ id: 'badge:' + B.id, label: need, img: B.img, ok, need });
    if (BADGE_MON[B.id]) photos.push({ id: 'mon:' + B.id, label: 'Type ' + B.type, img: monArt(BADGE_MON[B.id]), ok, need });
    frames.push({ id: B.id, label: B.name, col: B.col, badge: B, ok, need });
  }
  frames.push({ id: 'wiwi', label: 'WiWi', col: '#c9a2ff', wiwi: true, ok: hasCharmeWiwi(p), need: 'Charme WiWi' });
  return { photos, frames };
}
function profilCurrent(p) {
  const pr = p.adv.profil || {}, { photos, frames } = profilChoices(p);
  const photo = photos.find(x => x.id === pr.photo && x.ok) || photos.find(x => x.id === 'starter') || photos[0];
  const frame = frames.find(x => x.id === pr.cadre && x.ok) || frames[0];
  return { photo, frame };
}
function avatarFrom(photo, frame, cls = '') {
  const d = el('div', 'pf-av' + (cls ? ' ' + cls : '') + (frame.wiwi ? ' wiwi' : '')); d.style.setProperty('--c', frame.col);
  if (photo.img) { const i = el('img', 'pf-img' + (photo.id === 'dresseur' ? ' me' : '')); i.src = photo.img; i.alt = ''; i.draggable = false; d.append(i); } else d.append(el('span', 'pf-emo', photo.emoji));
  if (frame.badge) d.append(badgeIcon(frame.badge, 'pf-pin'));
  return d;
}
/** le médaillon de la carte de profil (en haut à gauche) montre la photo et le cadre choisis */
function applyHudPhoto(p) {
  const a = $('ahAva'); if (!a || !p || !p.adv) return;
  const { photo, frame } = profilCurrent(p), me = photo.id === 'dresseur', url = me ? portraitURL : photo.img;
  if (url) {
    a.style.backgroundImage = `url(${url}), radial-gradient(circle at 50% 35%, color-mix(in srgb, var(--bar1) 60%, #fff 40%), var(--bar2) 75%)`;
    a.style.backgroundSize = me ? '115%, cover' : '84%, cover'; a.style.backgroundPosition = me ? 'center 30%, center' : 'center, center';
    a.textContent = ''; a.classList.add('has-photo');
  } else { a.classList.remove('has-photo'); a.style.backgroundImage = ''; a.textContent = (p.cfg.pseudo || '?').slice(0, 1).toUpperCase(); }
  a.style.setProperty('--rc', frame.col); a.classList.toggle('ring', frame.id !== 'base'); a.classList.toggle('wiwi', !!frame.wiwi);
}
const avatarEl = (p, cls) => { const c = profilCurrent(p); return avatarFrom(c.photo, c.frame, cls); };
/** le choix de la photo et du cadre (sur la carte de dresseur) */
function profilPicker(p, refresh) {
  const box = el('div', 'pf-pick'), { photos, frames } = profilChoices(p), cur0 = profilCurrent(p);
  const pr = p.adv.profil || (p.adv.profil = {});
  const section = (title, list, isFrame) => {
    const n = list.filter(x => x.ok).length, h = el('h3', '', title); h.append(el('small', '', `${n}/${list.length} débloqués`));
    const grid = el('div', 'pf-grid');
    for (const o of list) {
      const on = isFrame ? o.id === cur0.frame.id : o.id === cur0.photo.id;
      const b = el('button', 'pf-opt' + (on ? ' on' : '') + (o.ok ? '' : ' lock'));
      b.append(isFrame ? avatarFrom(cur0.photo, o, 'mini') : avatarFrom(o, cur0.frame, 'mini'), el('small', '', o.ok ? o.label : '🔒 ' + o.need));
      b.title = o.ok ? o.label : `À débloquer : ${o.need}`;
      b.addEventListener('click', () => {
        if (!o.ok) { Sound.sfx('click', 0.5); toast(`🔒 Gagne d'abord : ${o.need} !`); return; }
        if (isFrame) pr.cadre = o.id; else pr.photo = o.id;
        Sound.blip(); applyHudPhoto(p); refresh();
      });
      grid.append(b);
    }
    box.append(h, grid);
  };
  section('🖼️ Photo de profil', photos, false);
  section('✨ Cadre', frames, true);
  box.append(el('p', 'pf-hint', "Chaque badge d'Arène débloque une photo du badge, un Pokémon de son type et un cadre à ses couleurs. Le WiWiDex complet offre le cadre arc-en-ciel ! (Pense à sauvegarder.)"));
  return box;
}
function openTrainerCard(pick = false) {
  const p = cur(), c = $('trainerCard'); c.innerHTML = '';
  c.append(el('button', 'close', '✕'));
  c.querySelector('.close').addEventListener('click', () => closeModal('cardModal'));
  c.append(el('h2', '', '🪪 Carte de dresseur'));
  const top = el('div', 'tc-top'), side = el('div', 'tc-side'), av = avatarEl(p, 'big');
  const edit = el('button', 'am-edit', pick ? '✔ Terminé' : '✏️ Modifier');
  edit.addEventListener('click', () => { Sound.blip(); openTrainerCard(!pick); });
  av.addEventListener('click', () => { Sound.blip(); openTrainerCard(!pick); });
  side.append(av, edit);
  const info = el('div', 'tc-info');
  info.append(el('div', 'tc-name', p.cfg.pseudo), el('div', '', `💰 ${fmt(p.money)}`), el('div', '', `📕 Pokédex : ${[...p.dexCaught].length} capturés · ${[...p.dexSeen].length} vus`), el('div', '', `⚔️ Dresseurs battus : ${p.adv.defeated.length}`)); if (hasCharmeWiwi(p)) { const c = el('div', 'tc-charme'); c.append(charmeImg(), el('span', '', 'Charme WiWi')); info.append(c); }
  top.append(side, info);
  // en mode « modifier » : le profil à gauche, le choix de la photo à droite (tout tient sans défiler)
  c.classList.toggle('picking', pick);
  const left = pick ? el('div', 'tc-left') : c; if (pick) { const cols = el('div', 'tc-cols'); cols.append(left, profilPicker(p, () => openTrainerCard(true))); c.appendChild(cols); }
  left.appendChild(top);
  const bg = el('div', 'tc-badges');
  BADGE_LIST.forEach((B, i) => { const own = p.adv.badges.includes(B.id); const b = el('div', 'tc-badge' + (own ? ' own' : '')); b.style.setProperty('--c', B.col); b.append(own ? badgeIcon(B, 'tc-bimg') : el('span', '', '·'), el('small', '', own ? 'Badge ' + B.name : 'Badge ' + (i + 1))); bg.appendChild(b); });
  left.appendChild(bg);
  if ($('cardModal').classList.contains('hidden')) openModal('cardModal');
}

/* ---------- options ---------- */
const OPT_KEY = 'pokewiwi-options';
const OPT = Object.assign({ music: 70, sfx: 90, amb: 100, coups: 100, text: 1, cam: 1, shake: 1, quality: 'basse', village: 'nouveau', cine: 'on' }, (() => { try { return JSON.parse(localStorage.getItem(OPT_KEY) || '{}'); } catch { return {}; } })());
// v2 : le jeu s'ouvre en graphismes « Basse » (léger pour tous les PC). Les anciennes options enregistraient « Ultra » d'office :
// on repasse en Basse une fois ; ensuite, le choix fait dans Menu → Options est gardé.
if ((OPT.qv || 1) < 2) { OPT.quality = 'basse'; OPT.qv = 2; OPT.qualityTip = true; }
setVillageStyle(OPT.village); setQuality(OPT.quality); CINE.opt = OPT.cine || 'on';   // la qualité choisie (Basse par défaut) s'applique dès le lancement
function applyOptions() {
  Sound.musicVol = 0.42 * OPT.music / 70; if (Sound.musicBus) Sound.musicBus.gain.value = Sound.musicVol;
  Object.assign(Sound.lvl, { sfx: OPT.sfx / 90, amb: OPT.amb / 100, punch: OPT.coups / 100 }); Sound.applyLevels(); DLG.speed = OPT.text; FEEL.strength = OPT.shake;
  try { localStorage.setItem(OPT_KEY, JSON.stringify(OPT)); } catch { }
}
window.__pwOpt = (k, v) => { if (k === 'sfx' || k === 'text' || k === 'music') { OPT[k] = v; applyOptions(); } };   // les Îles Célestes (monde en pixels) règlent le volume des sons et la vitesse du texte par ici
function openOptions() {
  const box = $('optList'); box.innerHTML = '';
  const slider = (label, key, min, max, step, fmtv) => { const r = el('div', 'opt-row'); r.appendChild(el('span', 'opt-lbl', label)); const i = el('input'); i.type = 'range'; i.min = min; i.max = max; i.step = step; i.value = OPT[key]; const v = el('b', 'opt-val', fmtv(OPT[key])); i.addEventListener('input', () => { OPT[key] = +i.value; v.textContent = fmtv(OPT[key]); applyOptions(); }); r.append(i, v); box.appendChild(r); };
  const choice = (label, key, opts, onSet) => { const r = el('div', 'opt-row'); r.appendChild(el('span', 'opt-lbl', label)); const g = el('div', 'opt-choices'); for (const [v, t] of opts) { const b = el('button', 'chip' + (OPT[key] === v ? ' on' : ''), t); b.addEventListener('click', () => { OPT[key] = v; applyOptions(); onSet && onSet(v); Sound.blip(); openOptions(); }); g.appendChild(b); } r.appendChild(g); box.appendChild(r); };
  slider('🎵 Volume de la musique', 'music', 0, 100, 5, v => v + ' %');
  slider('🔊 Volume des sons', 'sfx', 0, 100, 5, v => v + ' %');
  slider('🌿 Ambiances (oiseaux, vent, vagues…)', 'amb', 0, 150, 10, v => v + ' %');
  slider('💥 Sons de combat', 'coups', 0, 150, 10, v => v + ' %');
  choice('💬 Vitesse du texte', 'text', [[0.5, 'Lente'], [1, 'Normale'], [2.2, 'Rapide']]);
  slider('🖱️ Sensibilité de la caméra', 'cam', 0.4, 2, 0.1, v => '×' + (+v).toFixed(1));
  choice('📳 Secousses de l’écran', 'shake', [[1, 'Normales'], [0.5, 'Douces'], [0, 'Aucune']], v => { FEEL.strength = v; });
  choice('💎 Qualité graphique', 'quality', [['basse', 'Basse'], ['normale', 'Normale'], ['haute', 'Haute'], ['ultra', 'Ultra']], v => { OPT.qualityTip = false; setQuality(v); });
  choice('🎬 Effets cinéma (flou en combat dès Normale, ombres douces en Haute et Ultra)', 'cine', [['on', 'Activés'], ['off', 'Coupés']], v => { CINE.opt = v; CINE.aoAutoOff = false; });
  choice('🏡 Style des villes (essai : Bourg-Pépère, Galetville, Port-Brume, Mont-Éclair, Castelmijot)', 'village', [['nouveau', 'Nouveau'], ['ancien', 'Ancien']], v => setVillageStyle(v));
  keyOptions(box);
  openModal('optModal');
}
/** Options → Touches : clique sur une touche, puis appuie sur la nouvelle */
var keyWait = null;   // var : connue de closeModal même avant cette ligne
function keyOptions(box) {
  const head = el('div', 'opt-keys-head'); head.append(el('h3', '', '🎮 Touches'), el('small', '', 'Clique sur une touche puis appuie sur celle que tu veux. Les flèches marchent toujours pour se déplacer.'));
  const rst = el('button', 'chip', '↺ Touches par défaut'); rst.addEventListener('click', () => { resetKeys(); lastHint = lastPrompt = null; updateHint(); Sound.blip(); toast('🎮 Touches remises par défaut'); openOptions(); });
  head.appendChild(rst); box.appendChild(head);
  const grid = el('div', 'opt-keys');
  for (const [act, label] of ACTIONS) {
    const r = el('div', 'opt-key'); r.appendChild(el('span', 'ok-lbl', label));
    const b = el('button', 'ok-btn', keyName(BIND[act])); b.dataset.act = act;
    b.addEventListener('click', () => {
      if (keyWait) keyWait.cancel();
      b.classList.add('wait'); b.textContent = 'Appuie sur une touche…';
      const cancel = () => { removeEventListener('keydown', onKey, true); b.classList.remove('wait'); b.textContent = keyName(BIND[act]); keyWait = null; };
      const onKey = e => {
        e.preventDefault(); e.stopImmediatePropagation();
        if (e.code === 'Escape') { cancel(); return; }
        if (RESERVED.has(e.code) || !e.code) { toast('⛔ Cette touche est réservée (Échap, Tab, Entrée, flèches…). Choisis-en une autre.', 2600); return; }
        cancel();
        const other = setKey(act, e.code); Sound.blip(); lastHint = lastPrompt = null; updateHint();
        if (other) toast(`🔁 ${ACTIONS.find(x => x[0] === other)[1]} passe sur ${keyName(BIND[other])}`, 2800);
        openOptions();
      };
      keyWait = { cancel }; addEventListener('keydown', onKey, true);
    });
    r.appendChild(b); grid.appendChild(r);
  }
  box.appendChild(grid);
}
applyOptions(); setTimeout(applyOptions, 1500); refreshKeyLabels();
document.addEventListener('pointerdown', () => setTimeout(applyOptions, 50), { once: true });

/* =====================================================================
   DÉMARRAGE
   ===================================================================== */
requestAnimationFrame(loop);
buildAtelierUI();
const model3DPromise = Promise.resolve();
const LT = window.__chargement = { debut: performance.now() };   // durée de chaque étape du chargement (ms), pour le débogage
buildClouds(); addGradePass(GradeShader);
/* avancement du chargement : la barre ET le texte de l'écran titre (« Chargement de la région… 42 % »), pour qu'on voie que ça avance */
const tsLoadTxt = document.querySelector('#titleScreen .ts-load span'); let loadN = 0;
function loadStep(k, text) { const pc = Math.min(99, Math.round(k * 100)); $('loadBar').style.width = pc + '%'; if (text) $('loadText').textContent = text; if (tsLoadTxt) tsLoadTxt.textContent = `Chargement de la région… ${pc} %`; }
buildWorld((k, name) => loadStep(k * 0.2, k < 1 ? `Création de ${name}…` : 'Construction du port…')).then(async () => {
  LT.monde = Math.round(performance.now() - LT.debut);
  await model3DPromise;
  await new Promise(r => setTimeout(r, 0));
  { const t = performance.now(); buildPort(); LT.port = Math.round(performance.now() - t); }
  // tout ce qui appartient à l'ancien mode Archipel (îles, port, coffres) : masqué pendant l'aventure (gros gain de fluidité)
  for (const o of scene.children) if (!(o.isLight || o.isCamera || o.isSprite || o.isPoints || (o.layers.mask & 2) || o === sky || o === water || o === seabed)) ARCHI.push(o);
  loadStep(0.22, 'Construction de la région de Lumibrise…');
  LT.t1 = performance.now();
  await buildRegion({ progress: t => loadStep(0.22 + 0.74 * Math.min(1, ++loadN / 11), t), cur, toast, saveGame, updateHUD: f => updateHUD(f), openShop, confetti, blocked: () => uiBlocked(), snapCam,
    giveBoat: () => { const p = cur(); moorAtBrume(p); Sound.jingle('item'); toast('⛵ Tu as un bateau ! Il t’attend au bout du ponton.', 4200); },
    openShipyard: () => openAdvShipyard(),
    boatStyle: () => cur().cfg.style || 'classique',
    setBoatStyle: style => { const p = cur(); p.cfg = { ...p.cfg, style }; p.ship.cfg = p.cfg; buildShipParts(p.ship); if (p.mode === 'boat') seatTrainer(p.trainer, p.ship); saveGame(); },
    preloadBoat: style => loadBoatStyle(style), openCap: fromYves => openCap(fromYves), board: () => boardAdv(cur()), archi: () => archiState(cur()) });
  LT.region = Math.round(performance.now() - LT.t1);
  onCapButton(() => openCap());
  { const t0 = performance.now(); buildOccluders(); OCC.ms = Math.round(performance.now() - t0); }   // grille anti-murs de la caméra, préparée pendant le chargement
  // les « recettes » de dessin de la carte graphique (shaders) sont préparées maintenant, en tâche de fond, au lieu de figer la première image du jeu
  loadStep(0.97, 'Préparation de la carte graphique…'); await new Promise(r => setTimeout(r, 0));
  { const t0 = performance.now(); try { await Promise.race([renderer.compileAsync(scene, camera), new Promise(r => setTimeout(r, 10000))]); } catch { } LT.shaders = Math.round(performance.now() - t0); }
  $('loadBar').style.width = '100%';
  previewShip = createShip(defaultCfg(0)); previewShip.cfg.sailArt2 = previewShip.cfg.sailArt;
  if ($('titleScreen')) for (const o of ARCHI) o.visible = false;   // derrière la vidéo du titre : inutile de dessiner les îles
  renderHomeLots(); renderHomeSave(); window.__gameStarted = true; LT.occ = OCC.ms; LT.etapes = ADV.loadT; LT.vq = ADV.loadQ; LT.at = ADV.loadAt; LT.total = Math.round(performance.now() - LT.debut);
  setTimeout(preloadMap, 6000);   // la grande carte se prépare tranquillement en arrière-plan
  setTimeout(() => { $('loading').classList.add('hidden'); state = 'home'; TITLE.ready = true; if (TITLE.go) titleLaunch(); else if (!$('titleScreen')) $('home').classList.remove('hidden'); }, 300);
}).catch(err => { console.error(err); $('loadText').textContent = 'Erreur de chargement : ' + err.message; });
addEventListener('beforeunload', saveGame);

// Accès console pour le débogage
window.__jeu = { ADV, REGION, OCC, get OPT() { return OPT; }, THREE, scene, camera, controls, players, visitors, wilds, chests, ISLANDS, PORT, VENDORS, keys, G, cur, interact, nextPlayer, saveGame, openShop, get state() { return state; }, startEncounter, get enc() { return enc; } };
// Tests en local : relance la boucle quand l'onglet est caché (requestAnimationFrame en pause)
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) window.__jeu.kick = () => { window.requestAnimationFrame = cb => setTimeout(() => cb(performance.now()), 16); requestAnimationFrame(loop); };
