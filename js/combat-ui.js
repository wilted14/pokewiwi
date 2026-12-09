/* =====================================================================
   COMBATS, ÉQUIPE & POKÉDEX (interface)
   - combat contre les Pokémon sauvages (ATTAQUE / SAC / POKÉMON / FUITE)
   - apprentissage des capacités, évolutions
   - écran Équipe (6 Pokémon) et Pokédex (collection)
   ===================================================================== */
import { THREE, scene, camera, G, monTexture, monImg, monArt, shadowTex, glowTex } from './core.js';
import { terrainHeightAt as worldH } from './world.js';
/* en intérieur, le sol est plat et on reste entre les murs */
const curIsl = () => { const p = X && X.cur && X.cur(); return p && p.island; };
const terrainHeightAt = (x, z) => { const isl = curIsl(); return isl && isl.interior ? isl.y : worldH(x, z); };
function inRoom(v, m = 1.8) { const r = curIsl(); if (!r || !r.interior) return v; v.x = Math.max(r.x - r.w / 2 + m, Math.min(r.x + r.w / 2 - m, v.x)); v.z = Math.max(r.z - r.d / 2 + m, Math.min(r.z + r.d / 2 - m - 1, v.z)); return v; }
import { BALLS, ITEMS, ISLANDS } from './config.js';
import { levelCap } from './regles.js';
import { buildTrainerMon, trainerTier, ctCompatible } from './strategie.js';
import { inkSprite, liftSprite } from './style.js';
import { shake, hitStop } from './feel.js';
import { wilds, animateThrow, captureDone, scheduleRespawn, sparkle, catchChance, fleeWild } from './wild.js';
import { loadFrames, withFx, slug, typePills } from './hud-types.js';
import { HELD } from './combat.js';
import { createFinder, pinButton, togglePin } from './tri-pokemon.js';
import { monSize, monHeight, Battle, DEX, MOVES, TYPE_INFO, STATUS_NAME, calcStats, maxHp, ensureBattleData, expProgress, addExp, expYield, evolutionFor, evolutionsFor, evolve, evoText, typeEff, talentsOf, talentName, talentDesc, isHiddenTalent, setTalent, fixTalent } from './combat.js';

let X = null;            // fonctions fournies par main.js
export let S = null;     // combat en cours
const $ = id => document.getElementById(id);
function el(tag, cls, txt) { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; }
const wait = ms => new Promise(r => setTimeout(r, ms));
const UP = s => s || '';   // noms affichés tels quels (plus lisible)
const typeColor = t => (TYPE_INFO[t] || TYPE_INFO.Normal)[0];
const typeIcon = t => (TYPE_INFO[t] || TYPE_INFO.Normal)[1];
const CAT = { phy: 'Physique', spe: 'Spéciale', sta: 'Statut' };
const GENDER = { M: ['♂', 'm'], F: ['♀', 'f'], N: ['', ''] };

/* ---------- Soins ---------- */
export const HEAL = { potion: { hp: 20 }, super_potion: { hp: 60 }, hyper_potion: { hp: 120 }, oran: { hp: 10 }, sitrus: { pct: 25 }, total_soin: { cure: 'all' }, ceriz: { cure: 'PAR' }, pecha: { cure: 'PSN' }, prine: { cure: 'all' }, rappel: { revive: 0.5 }, potion_max: { full: true }, guerison: { full: true, cure: 'all' }, huile: { pp: 10 }, huile_max: { pp: 999 }, pp_plus: { ppup: 1 } };
export const HEAL_SHOP = [{ id: 'potion', price: 300, rank: 1 }, { id: 'super_potion', price: 700, rank: 2 }, { id: 'total_soin', price: 600, rank: 2 }, { id: 'hyper_potion', price: 1200, rank: 3 }, { id: 'rappel', price: 1500, rank: 3 }, { id: 'potion_max', price: 2500, rank: 1 }, { id: 'guerison', price: 3000, rank: 1 }, { id: 'huile', price: 1200, rank: 1 }, { id: 'huile_max', price: 2000, rank: 1 }, { id: 'pp_plus', price: 9800, rank: 1 }];
/** PP max d'une capacité : chaque PP Plus ajoute 20 % des PP de base (3 au maximum) */
export const ppMax = x => { const b = (MOVES[x.id] || { pp: 10 }).pp; return b + Math.max(1, Math.floor(b / 5)) * Math.min(3, x.ppUp || 0); };
/** Huile, Huile Max, PP Plus : il faut choisir une capacité */
export const needsMove = id => !!(HEAL[id] && (HEAL[id].pp || HEAL[id].ppup));
const canMove = (x, h) => h.ppup ? (x.ppUp || 0) < 3 : x.pp < ppMax(x);
export function canHeal(m, id) {
  const h = HEAL[id]; if (!h) return false;
  if (h.pp || h.ppup) return m.moves.some(x => canMove(x, h));
  if (h.revive) return m.hp <= 0;
  if (m.hp <= 0) return false;
  if (h.full) return m.hp < maxHp(m) || (!!h.cure && !!m.status);
  if (h.cure) return h.cure === 'all' ? !!m.status : m.status === h.cure;
  return m.hp < maxHp(m);
}
export function applyHeal(m, id, k = 0) {
  const h = HEAL[id], mh = maxHp(m);
  if (h.pp || h.ppup) {
    const x = m.moves[k], nm = (MOVES[x.id] || { name: '?' }).name;
    if (h.ppup) { const b = ppMax(x); x.ppUp = Math.min(3, (x.ppUp || 0) + 1); x.pp += ppMax(x) - b; return `Les PP max de ${nm} augmentent (${ppMax(x)}) !`; }
    const b = x.pp; x.pp = Math.min(ppMax(x), x.pp + h.pp); return `${nm} récupère ${x.pp - b} PP !`;
  }
  if (h.full) { const b = m.hp, st = m.status; m.hp = mh; if (h.cure) m.status = null; return m.hp > b ? `${m.name} récupère ${m.hp - b} PV !` + (h.cure && st ? ' Il est soigné !' : '') : `${m.name} est soigné !`; }
  if (h.revive) { m.hp = Math.max(1, Math.floor(mh * h.revive)); m.status = null; return `${m.name} est ranimé !`; }
  if (h.cure) { m.status = null; return `${m.name} est soigné !`; }
  const before = m.hp; m.hp = Math.min(mh, m.hp + (h.pct ? Math.floor(mh * h.pct / 100) : h.hp)); return `${m.name} récupère ${m.hp - before} PV !`;
}
export function healAll(p) { for (const m of p.mons) { ensureBattleData(m); m.hp = maxHp(m); m.status = null; m.moves.forEach(x => x.pp = ppMax(x)); } }

/* ---------- Équipe & collection ---------- */
export function teamOf(p) { return (p.team || []).map(u => p.mons.find(m => m.uid === u)).filter(Boolean); }
export function prepPlayer(p) {
  if (!Array.isArray(p.team)) p.team = [];
  if (!(p.dexSeen instanceof Set)) p.dexSeen = new Set(p.dexSeen || []);
  if (!(p.dexCaught instanceof Set)) p.dexCaught = new Set(p.dexCaught || []);
  for (const m of p.mons) { ensureBattleData(m); p.dexCaught.add(m.dex); p.dexSeen.add(m.dex); }
  p.team = p.team.filter((u, i, a) => a.indexOf(u) === i && p.mons.some(m => m.uid === u)).slice(0, 6);
  if (!p.teamInit && !p.team.length && p.mons.length) p.team = [...p.mons].sort((a, b) => b.level - a.level).slice(0, 6).map(m => m.uid);
  p.teamInit = true;
}
export const inTeam = (p, m) => p.team.includes(m.uid);
export function toggleTeam(p, m) {
  if (inTeam(p, m)) { p.team = p.team.filter(u => u !== m.uid); return `${m.name} quitte l'équipe.`; }
  if (p.team.length >= 6) return "Ton équipe est déjà complète (6 Pokémon). Retires-en un d'abord.";
  p.team.push(m.uid); return `${m.name} rejoint l'équipe !`;
}

/* =====================================================================
   INITIALISATION : HTML injecté
   ===================================================================== */
export function initCombat(ctx) {
  X = ctx; loadFrames();
  document.body.insertAdjacentHTML('beforeend', `
<div id="battle" class="hidden">
  <div class="b-camhint"><span>🖱️ Glisser : tourner</span><span>Molette : zoom</span><button id="bCamReset">⟲ Recentrer</button></div>
  <div class="b-foewrap" id="bFoe">
    <div class="b-pills"><span class="b-types" id="bFoeTypes"></span><span class="b-status" id="bFoeSt"></span><span class="b-tags" id="bFoeTags"></span></div>
    <div class="np" id="bFoePlate"><div class="np-cover"></div><span class="np-name" id="bFoeName"></span><span class="np-lv" id="bFoeLv"></span><b class="np-g" id="bFoeG"></b><span class="np-hpnum" id="bFoeHpNum"></span><span class="np-bar"><i id="bFoeHp"></i></span></div>
    <div class="b-balls" id="bFoeBalls" title="Pokémon restants du dresseur"></div>
  </div>
  <div class="b-dock" id="bDock">
    <div class="b-top">
      <div class="b-msg" id="bMsg"><p id="bMsgTxt"></p><span class="b-next">▼</span></div>
      <div class="b-tabs mn" id="bTabs" data-t="normal">
        <button data-t="fight" title="Attaque">Attaque</button>
        <button data-t="mons" title="Pokémon">Pokémon</button>
        <button data-t="bag" title="Sac : Poké Balls et soins">Sac</button>
        <button data-t="run" title="Fuite">Fuite</button>
      </div>
    </div>
    <div class="b-main">
      <div class="b-me" id="bMe">
        <div class="b-pills"><span class="b-types" id="bMeTypes"></span><span class="b-st-inline b-status" id="bMeSt"></span><span class="b-balls me" id="bMeBalls" title="Ton équipe"></span></div>
        <div class="np" id="bMePlate"><div class="np-cover"></div><span class="np-name" id="bMeName"></span><span class="np-lv" id="bMeLv"></span><b class="np-g" id="bMeG"></b><span class="np-hpnum" id="bMeHpNum"></span><span class="np-bar"><i id="bMeHp"></i></span></div>
        <div class="b-exp"><b>EXP</b><div class="b-bar exp"><i id="bMeExp"></i></div><span class="b-expnum" id="bMeExpNum"></span></div>
      </div>
      <div class="b-menu" id="bMenu">
        <div class="b-body" id="bBody"></div>
        <div class="b-tip hidden" id="bTip"></div>
      </div>
    </div>
  </div>
</div>
<div id="learnBox" class="ov hidden"><div class="ov-card" id="learnCard"></div></div>
<div id="evoBox" class="ov evo hidden"><div class="evo-stage"><div class="evo-glow"></div><img id="evoOld" alt=""><img id="evoNew" alt=""></div><p id="evoTxt"></p><div class="evo-btns" id="evoBtns"></div></div>
<div id="teamModal" class="modal-bg hidden"><div class="modal glass wide team-modal">
  <button class="close" data-cclose="teamModal">✕</button>
  <div class="tm-head"><h2>⚔️ Mon équipe</h2><span class="muted" id="tmSub"></span></div>
  <div class="tm-grid"><div class="tm-team" id="tmTeam"></div><div class="tm-detail" id="tmDetail"></div></div>
  <h3 class="tm-coll-title" id="tmCollTitle">📦 Collection</h3>
  <div class="tm-coll" id="tmColl"></div>
</div></div>
<div id="dexModal" class="modal-bg hidden"><div class="modal glass wide dex-modal">
  <button class="close" data-cclose="dexModal">✕</button>
  <div class="tm-head"><h2>📕 Pokédex de l'Archipel</h2><span class="muted" id="dexSub"></span></div>
  <div class="dex-filters" id="dexFilters"></div>
  <div class="dex-wrap"><div class="dex-grid" id="dexGrid"></div><div class="dex-detail" id="dexDetail"></div></div>
</div></div>`);
  document.querySelectorAll('[data-cclose]').forEach(b => b.addEventListener('click', () => X.closeModal(b.dataset.cclose)));
  for (const id of ['teamModal', 'dexModal']) $(id).addEventListener('pointerdown', e => { if (e.target.id === id) X.closeModal(id); });
  $('bTabs').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { if (!S || S.busy || b.disabled) return; X.Sound.blip(); if (b.dataset.t === 'run') return tryFlee(); if (S.forced && b.dataset.t !== 'mons') return; S.tab = b.dataset.t; S.sub = null; renderMenu(); }));
  $('bMsg').addEventListener('click', () => { if (S && S.busy) S.skip = true; });
  $('bMsg').addEventListener('mousedown', e => e.preventDefault());   // pas de texte surligné en bleu quand on clique vite
  $('bCamReset').addEventListener('click', () => { if (S) S.orbitT = { ...S.orbit0 }; });
  camInput();
}

/* =====================================================================
   MISE EN SCÈNE 3D
   ===================================================================== */
const SIZE_BY_DEX = {};
for (const isl of ISLANDS) for (const s of isl.spawns) SIZE_BY_DEX[s.dex] = { s: 2.2, m: 3.2, l: 4.8, L: 8 }[s.size] || 3;
function stageOf(dex) { const sp = DEX[dex]; return sp && sp.from ? (DEX[sp.from] && DEX[sp.from].from ? 2 : 1) : 0; }
const SIZE_SCALE = { mini: 0.88, normal: 1, grand: 1.12, geant: 1.25 };
/** hauteur VISIBLE du Pokémon (vraie taille du Pokédex) ; l'image est ensuite agrandie selon son cadrage */
function sizeOf(m) {
  if (DEX[m.dex] && DEX[m.dex].h) return monHeight(m.dex) * (SIZE_SCALE[m.sizeClass] || 1) * (m.alpha ? 1.15 : 1);
  if (m.legend) return 5.5;
  if (SIZE_BY_DEX[m.dex]) return SIZE_BY_DEX[m.dex];
  let base = m.dex, st = 0; while (DEX[base] && DEX[base].from && !SIZE_BY_DEX[base]) { base = DEX[base].from; st++; }
  return (SIZE_BY_DEX[base] || 2.2) + st * 1.1;
}
/** cadrage de la silhouette dans l'image : agrandissement à appliquer et position des pieds */
const frameK = tex => { const b = tex && tex.userData.box; return b ? 1 / Math.max(0.2, b.bottom - b.top) : 1.25; };
const feetOf = tex => { const b = tex && tex.userData.box; return b ? b.bottom : 0.96; };
function flippedTex(dex, shiny) {
  const base = monTexture(dex, shiny), t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1;
  const set = () => { t.image = base.image; t.needsUpdate = true; };
  if (base.userData.loaded) set(); else base.addEventListener('loaded', set);
  return t;
}
const tweens = [];
function tween(dur, fn) { return new Promise(res => tweens.push({ t: 0, dur: dur / 1000, fn, res })); }
export function updateBattle(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.res(); } }
  if (!S) return;
  const O = S.orbit, T = S.orbitT, k = 1 - Math.exp(-dt * 8);
  let dy = T.yaw - O.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); O.yaw += dy * k; O.pitch += (T.pitch - O.pitch) * k; O.dist += (T.dist - O.dist) * k;
  if (S.shake > 0) S.shake = Math.max(0, S.shake - dt * 1.6);
  if (S.fx) { const f = S.fx, kk = 1 - Math.exp(-dt * 5); f.zoom += (f.zoomT - f.zoom) * kk; f.fk += (f.fkT - f.fk) * kk; }
  if (S.rings) {
    const pulse = 1 + Math.sin(G.time * 2.5) * 0.04;
    S.rings[1].position.set(S.w.pos.x, S.w.pos.y + 0.08, S.w.pos.z); S.rings[1].scale.setScalar(Math.max(2.2, S.w.size * 0.9) * pulse * (S.w.shrink ?? 1));
    if (S.own) { S.rings[0].position.set(S.own.pos.x, S.own.pos.y + 0.08, S.own.pos.z); S.rings[0].scale.setScalar(Math.max(2.2, S.own.size * 0.9) * pulse * Math.max(0.01, S.own.k)); }
    S.rings[0].visible = !!S.own;
  }
  const c = S.layout.center, R2 = S.layout.radius ** 2;
  for (const w of wilds) if (w !== S.w && w.isl === S.w.isl) { const h = (w.pos.x - c.x) ** 2 + (w.pos.z - c.z) ** 2 < R2; if (h && !w.hidden) { w.hidden = true; S.hiddenWilds.push(w); } }
  if (S.own && S.wTexF) {
    const a = _p.copy(S.own.sprite.position).project(camera).x, b = _q.copy(S.w.sprite.position).project(camera).x, right = b >= a;
    S.own.sprite.material.map = right ? S.own.texF : S.own.texN;
    S.w.sprite.material.map = right ? S.wTexN : S.wTexF;
  }
  placeHud();
  if (S.w.fake) syncFake(S.w, dt);
  const tr = S.p.trainer;
  if (tr && S.cmd > 0) { S.cmd = Math.max(0, S.cmd - dt); const k2 = Math.sin(Math.PI * (1 - S.cmd / 0.8)); tr.armR.rotation.x = -1.9 * k2; tr.armR.rotation.z = -0.25 * k2; }
  if (tr && S.cheer > 0) { S.cheer = Math.max(0, S.cheer - dt); const k3 = Math.min(1, S.cheer * 3) * (0.85 + Math.sin(G.time * 14) * 0.15); tr.armR.rotation.x = tr.armL.rotation.x = -2.7 * k3; }
  if (!S.own) return;
  const o = S.own;
  o.size = o.hReal * frameK(o.texN);
  // respiration (s'étire en hauteur, s'affine en largeur) et petit rebond, pieds toujours au sol
  const br = o.alive ? Math.sin(G.time * 2.6) * 0.035 : 0, sq = 1 + br;
  o.sprite.position.set(o.pos.x + o.off.x, o.pos.y + o.off.y - (1 - feetOf(o.texN)) * o.size * o.k * o.ky * sq, o.pos.z + o.off.z);
  o.sprite.scale.set(o.size * o.k / Math.sqrt(sq), o.size * o.k * o.ky * sq, 1);
  o.shadow.position.set(o.pos.x, o.pos.y + 0.06, o.pos.z); o.shadow.scale.setScalar(o.size * 0.5 * o.k);
}
/** Les panneaux suivent les Pokémon à l'écran : l'adversaire au-dessus de lui, la barre d'actions sous ton Pokémon */
const _s = new THREE.Vector3();
function placeHud() {
  const W = innerWidth, H = innerHeight, foe = $('bFoe'), dock = $('bDock');
  // panneaux fixes (comme dans les jeux Pokémon) : ils ne passent plus devant les Pokémon quand la caméra bouge
  if (foe.style.left) { foe.style.left = ''; foe.style.top = ''; }
  if (dock.style.left) dock.style.left = '';
}
const _cc = new THREE.Vector3();
/** Caméra de combat : renvoie false si aucun combat */
export function battleCamera(posOut, lookOut) {
  if (!S) { G.battleFocus = 0; return false; }
  const O = S.orbit, fx = S.fx || { zoom: 1, fk: 0, focus: S.layout.center }, cp = Math.cos(O.pitch);
  const c = _cc.copy(S.layout.center).lerp(fx.focus, fx.fk), yaw = O.yaw + Math.sin(G.time * 0.33) * 0.05, dist = O.dist * fx.zoom;   // légère dérive : la scène respire
  posOut.set(c.x + Math.sin(yaw) * cp * dist, c.y + Math.sin(O.pitch) * dist, c.z + Math.cos(yaw) * cp * dist);
  lookOut.copy(c); G.battleFocus = dist;   // mise au point du flou de profondeur (postfx.js)
  // décale l'image vers le haut : les Pokémon restent au-dessus des panneaux du bas
  const W = innerWidth, H = innerHeight, v = camera.view;
  if (!v || !v.enabled || v.fullWidth !== W || v.fullHeight !== H) camera.setViewOffset(W, H, 0, Math.round(H * 0.14), W, H);
  return true;
}
function computeLayout() {
  const p = S.p, w = S.w, t = p.tpos;
  const dx = w.pos.x - t.x, dz = w.pos.z - t.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d, rx = -uz, rz = ux;
  // ton Pokémon face au sauvage, un peu sur la gauche ; caméra derrière lui (comme dans les jeux)
  const D = 4.8 + w.size * 0.6, Wp = w.pos;
  const own = inRoom(new THREE.Vector3(Wp.x - ux * D - rx * LAY.side, 0, Wp.z - uz * D - rz * LAY.side)); own.y = Math.max(terrainHeightAt(own.x, own.z), w.swim ? 0.2 : -0.5);
  const cam = new THREE.Vector3(own.x - ux * LAY.back + rx * LAY.camSide, 0, own.z - uz * LAY.back + rz * LAY.camSide);
  cam.y = Math.max(terrainHeightAt(cam.x, cam.z) + 1.2, own.y + LAY.up + w.size * 0.12);
  const look = new THREE.Vector3(own.x + (Wp.x - own.x) * LAY.mid + rx * LAY.lookSide, (own.y + Wp.y) / 2 + w.size * 0.3, own.z + (Wp.z - own.z) * LAY.mid + rz * LAY.lookSide);
  const trainer = inRoom(new THREE.Vector3(own.x - ux * LAY.tBack - rx * LAY.tSide, 0, own.z - uz * LAY.tBack - rz * LAY.tSide), 1.4);
  const center = new THREE.Vector3((own.x + Wp.x) / 2 - rx * LAY.cSide, Math.max(own.y, Wp.y) + 0.8 + w.size * 0.2, (own.z + Wp.z) / 2 - rz * LAY.cSide);
  S.layout = { own, cam, look, center, trainer, dir: new THREE.Vector3(ux, 0, uz), right: new THREE.Vector3(rx, 0, rz), radius: own.distanceTo(Wp) / 2 + 9, near: cam.clone() };
  const v = cam.clone().sub(center), vd = v.length();
  S.orbit0 = { yaw: Math.atan2(v.x, v.z), pitch: Math.max(0.12, Math.asin(v.y / vd)), dist: vd };
  S.orbit = { ...S.orbit0 }; S.orbitT = { ...S.orbit0 };
  S.fx = { zoom: 1, zoomT: 1, fk: 0, fkT: 0, focus: center.clone() };
}
/* ---------- mise en scène dynamique : caméra d'action, projectiles, impacts ---------- */
function camFocus(side, zoom = 0.8, k = 0.4) { if (!S || !S.fx) return; S.fx.focus.copy(centerOf(side)); S.fx.fkT = k; S.fx.zoomT = zoom; }
function camReset() { if (S && S.fx) { S.fx.fkT = 0; S.fx.zoomT = 1; } }
function fxEl(id, cls) { let e = document.getElementById(id); if (!e) { e = document.createElement('div'); e.id = id; e.className = cls; document.body.appendChild(e); } return e; }
function flash(color = '#ffffff', strength = 0.55) { const f = fxEl('bFlash', 'b-flash'); f.style.background = color; f.style.setProperty('--a', strength); f.classList.remove('on'); void f.offsetWidth; f.classList.add('on'); }
function popNumber(side, text, cls = '') {
  if (!S) return; const p = centerOf(side).project(camera); if (p.z > 1) return;
  const d = document.createElement('div'); d.className = 'b-pop ' + cls; d.textContent = text;
  d.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; d.style.top = ((1 - p.y) / 2 * innerHeight - 30) + 'px';
  document.body.appendChild(d); setTimeout(() => d.remove(), 1200);
}
function shock(side, col, big = 1) {
  if (!S) return; const p = side === 0 && S.own ? S.own.pos : S.w.pos;
  const r = new THREE.Mesh(new THREE.RingGeometry(0.7, 1.05, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: col, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  r.position.set(p.x, p.y + 0.15, p.z); r.userData.noToon = true; scene.add(r);
  tween(520, k => { r.scale.setScalar(1 + k * 5 * big); r.material.opacity = 1 - k; }).then(() => { scene.remove(r); r.geometry.dispose(); r.material.dispose(); });
}
async function animProjectile(side, type) {
  const a = centerOf(side), b = centerOf(1 - side), col = typeColor(type || 'Normal');
  const m = new THREE.Mesh(new THREE.SphereGeometry(0.38, 18, 12), new THREE.MeshBasicMaterial({ color: col }));
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.scale.setScalar(2.6); m.add(glow);
  m.userData.noToon = true; scene.add(m); let t = 0;
  await tween(430, k => { m.position.lerpVectors(a, b, k); m.position.y += Math.sin(k * Math.PI) * 1.3; m.scale.setScalar(0.8 + Math.sin(G.time * 40) * 0.15); if ((t++ & 1) === 0) sparkle(m.position.clone(), 0.35, col, 2, 1.2); });
  scene.remove(m); m.geometry.dispose(); m.material.dispose(); glow.material.dispose();
}
async function animAura(side, type) {
  const col = typeColor(type || 'Normal'); shock(side, col, 0.6); sparkle(centerOf(side), 1, col, 20, 4);
  const o = side === 0 ? S.own : null, w = S.w;
  await tween(420, k => { const s = 1 + Math.sin(k * Math.PI) * 0.12; if (o) o.ky = s; else if (w) w.flash = Math.sin(k * Math.PI) * 0.5; }); if (o) o.ky = 1; if (w) w.flash = 0;
}
/* ---------- arène dégagée : arbres, rochers et hautes herbes s'effacent autour du combat ---------- */
const _q = new THREE.Vector3(), _m = new THREE.Matrix4(), _p = new THREE.Vector3(), ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
/** distance² (au sol) d'un point à un segment */
function segD2(p, a, b) { const dx = b.x - a.x, dz = b.z - a.z, L = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / L)); return (a.x + dx * t - p.x) ** 2 + (a.z + dz * t - p.z) ** 2; }
function clearArena() {
  const g = S.w.isl.group; S.cleared = []; if (!g) return;
  const c = S.layout.center, R2 = S.layout.radius ** 2, pts = [S.layout.own, S.w.pos, S.layout.trainer];
  const segs = [[S.layout.near, S.layout.own], [S.layout.near, S.w.pos], [S.layout.near, S.layout.trainer]];
  g.updateMatrixWorld(true);
  g.traverse(o => {
    if (o.isInstancedMesh) {
      const grass = o.userData.kind === 'grass', changed = [];
      for (let i = 0; i < o.count; i++) {
        o.getMatrixAt(i, _m); _p.setFromMatrixPosition(_m).applyMatrix4(o.matrixWorld);
        const nr = (S.layout.near.x - _p.x) ** 2 + (S.layout.near.z - _p.z) ** 2 < 49;
        const hit = grass ? (pts.some(q => (q.x - _p.x) ** 2 + (q.z - _p.z) ** 2 < 4.5) || segs.some(([A, B]) => segD2(_p, A, B) < 2.6) || (S.layout.near.x - _p.x) ** 2 + (S.layout.near.z - _p.z) ** 2 < 30) : (c.x - _p.x) ** 2 + (c.z - _p.z) ** 2 < R2 || nr;
        if (hit) { changed.push([i, _m.clone()]); o.setMatrixAt(i, ZERO); }
      }
      if (changed.length) { o.instanceMatrix.needsUpdate = true; S.cleared.push({ o, changed }); }
    } else if (o.isMesh && o.visible) {
      if (o.userData.keep) return;
      if (o.userData.wall) { o.visible = false; S.cleared.push({ mesh: o }); return; }
      const gm = o.geometry; if (!gm.boundingSphere) gm.computeBoundingSphere();
      const bs = gm.boundingSphere, sc = o.matrixWorld.getMaxScaleOnAxis(), r = bs.radius * sc; if (r > 14) return;
      _p.copy(bs.center).applyMatrix4(o.matrixWorld);
      if ((c.x - _p.x) ** 2 + (c.z - _p.z) ** 2 < R2) { o.visible = false; S.cleared.push({ mesh: o }); }
    }
  });
}
function restoreArena() {
  for (const h of S.cleared || []) {
    if (h.mesh) { h.mesh.visible = true; continue; }
    for (const [i, m] of h.changed) h.o.setMatrixAt(i, m); h.o.instanceMatrix.needsUpdate = true;
  }
  S.cleared = [];
  for (const w of S.hiddenWilds || []) w.hidden = false;
}
/* ---------- cercles au sol sous les deux Pokémon ---------- */
let ringTex = null;
function makeRing(color) {
  if (!ringTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 128; const g = cv.getContext('2d'); const gr = g.createRadialGradient(64, 64, 30, 64, 64, 62); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.72, 'rgba(255,255,255,.08)'); gr.addColorStop(0.86, 'rgba(255,255,255,.9)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); ringTex = new THREE.CanvasTexture(cv); }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ringTex, color, transparent: true, depthWrite: false, opacity: 0.85, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4 }));
  m.renderOrder = 3; scene.add(m); return m;
}
/* ---------- souris : tourner (glisser) et zoomer (molette) ---------- */
let camDrag = null;
function camInput() {
  const cv = document.querySelector('canvas');
  cv.addEventListener('pointerdown', e => { if (!S) return; camDrag = { x: e.clientX, y: e.clientY }; });
  addEventListener('pointerup', () => { camDrag = null; });
  addEventListener('pointermove', e => {
    if (!S || !camDrag) return;
    const dx = e.clientX - camDrag.x, dy = e.clientY - camDrag.y; camDrag.x = e.clientX; camDrag.y = e.clientY;
    S.orbitT.yaw -= dx * 0.006; S.orbitT.pitch = Math.min(1.25, Math.max(0.04, S.orbitT.pitch + dy * 0.004));
  });
  cv.addEventListener('wheel', e => { if (!S) return; e.preventDefault(); S.orbitT.dist = Math.min(34, Math.max(4.5, S.orbitT.dist * Math.exp(e.deltaY * 0.0012))); }, { passive: false });
  cv.addEventListener('dblclick', () => { if (S) S.orbitT = { ...S.orbit0 }; });
}
export const LAY = { side: 3.2, back: 7.2, camSide: 0.6, up: 2.5, mid: 0.5, lookSide: -1.0, tBack: 1.6, tSide: 1.8, cSide: 1.0 };
let shadowMat = null;
function spawnOwn(m) {
  removeOwn();
  const hReal = sizeOf(m);
  const texN = monTexture(m.dex, m.shiny), texF = flippedTex(m.dex, m.shiny), size = hReal * frameK(texN);
  if (S.orbit0) { const back = Math.max(0, hReal - 2.6) * 1.15; if (S.dist0 == null) S.dist0 = S.orbit0.dist; S.orbit0.dist = S.dist0 + back; S.orbitT.dist = Math.max(S.orbitT.dist, S.orbit0.dist); }
  const sprite = new THREE.Sprite(liftSprite(inkSprite(new THREE.SpriteMaterial({ map: texF, transparent: true, alphaTest: 0.08 }))));
  sprite.center.set(0.5, 0); sprite.renderOrder = 4; scene.add(sprite);
  if (!shadowMat) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(0,0,0,.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); shadowMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }); }
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadowMat); scene.add(shadow);
  S.own = { sprite, shadow, size, hReal, pos: S.layout.own.clone(), off: new THREE.Vector3(), k: 0, ky: 1, alive: true, m, texN, texF };
}
function removeOwn() { if (S && S.own) { scene.remove(S.own.sprite, S.own.shadow); S.own.texF.dispose(); S.own.sprite.material.dispose(); S.own.shadow.geometry.dispose(); S.own = null; } }
function centerOf(side) { return side === 0 ? (S.own ? S.own.sprite.position.clone().add(new THREE.Vector3(0, S.own.size * 0.45, 0)) : S.layout.own.clone()) : S.w.sprite.position.clone(); }
async function animSend() {
  const o = S.own; if (!o) return;
  X.Sound.throw(); sparkle(centerOf(0), 0.8, '#ffffff', 16, 4);
  await tween(380, k => { o.k = k < 1 ? 1 - Math.pow(1 - k, 3) * 1.0 : 1; o.ky = 1; });
  X.Sound.cry(o.m.legend);
}
async function animRecall() { const o = S.own; if (!o) return; sparkle(centerOf(0), 0.6, '#ff5a5a', 12, 3); await tween(300, k => { o.k = 1 - k; }); }
async function animLunge(side, type) {
  const a = centerOf(side), b = centerOf(1 - side), v = b.sub(a).multiplyScalar(0.62), col = typeColor(type || 'Normal');
  const hop = t => Math.sin(t * Math.PI) * 0.9;
  if (side === 0 && S.own) {
    const o = S.own;
    await tween(120, k => o.off.copy(v).multiplyScalar(-0.12 * k));
    await tween(150, k => { o.off.copy(v).multiplyScalar(-0.12 + 1.12 * k); o.off.y += hop(k); if (k > 0.3) sparkle(o.sprite.position.clone(), 0.3, col, 1, 1); });
    await tween(260, k => o.off.copy(v).multiplyScalar(1 - k));
    o.off.set(0, 0, 0);
  } else {
    const w = S.w, base = w.pos.clone();
    await tween(120, k => w.pos.copy(base).addScaledVector(v, -0.12 * k));
    await tween(150, k => { w.pos.copy(base).addScaledVector(v, -0.12 + 1.12 * k); w.pos.y += hop(k); if (k > 0.3) sparkle(w.sprite.position.clone(), 0.3, col, 1, 1); });
    await tween(260, k => w.pos.copy(base).addScaledVector(v, 1 - k)); w.pos.copy(base);
  }
}
async function animHit(side, type) {
  sparkle(centerOf(side), side === 0 ? 1 : S.w.size * 0.35, typeColor(type || 'Normal'), 22, 5);
  if (side === 0 && S.own) { const o = S.own; await tween(420, k => { o.off.set(Math.sin(k * 40) * 0.18 * (1 - k), 0, 0); o.sprite.material.opacity = Math.sin(k * 30) > 0 ? 1 : 0.25; }); o.sprite.material.opacity = 1; o.off.set(0, 0, 0); }
  else { const w = S.w, base = w.pos.clone(); await tween(420, k => { w.flash = Math.max(0, Math.sin(k * 30)) * 0.8; w.pos.set(base.x + Math.sin(k * 40) * 0.2 * (1 - k), base.y, base.z); }); w.flash = 0; w.pos.copy(base); }
}
async function animFaint(side) {
  X.Sound.faint();
  if (side === 0 && S.own) { const o = S.own; o.alive = false; await tween(160, k => { o.off.y = Math.sin(k * Math.PI) * 0.6; }); sparkle(centerOf(0), 0.8, '#d9c9a8', 18, 3); await tween(600, k => { o.ky = 1 - k; o.sprite.material.opacity = 1 - k; }); o.off.set(0, 0, 0); }
  else { const w = S.w; await tween(160, k => { w.flash = Math.sin(k * Math.PI); }); sparkle(centerOf(1), 1, '#d9c9a8', 22, 3); shock(1, '#ffffff', 1.2); await tween(600, k => { w.shrink = 1 - k; w.flash = 0; }); }
}

/* =====================================================================
   HUD DE COMBAT
   ===================================================================== */
/** Un message du combat : il s'écrit lettre par lettre, puis reste affiché le temps de le lire.
 *  Espace / Entrée / un clic sur le message ne passe QUE ce message (fin de l'écriture, attente raccourcie) : le reste du tour garde son rythme. */
async function say(text, hold = 650) {
  if (!text || !S) return;
  const t = $('bMsgTxt'); $('bMsg').classList.add('talking'); S.skip = false;
  for (let i = 1; i <= text.length; i++) { t.textContent = text.slice(0, i); await new Promise(r => setTimeout(r, 22)); if (!S) return; if (S.skip) { t.textContent = text; break; } }
  // temps de lecture : la pause demandée, allongée (on a le temps de voir ce qui s'est passé)
  const end = performance.now() + Math.round(hold * 1.5) + 300;
  while (S && performance.now() < end) { if (S.skip && end - performance.now() > 160) break; await new Promise(r => setTimeout(r, 30)); }
  if (S) { S.skip = false; $('bMsg').classList.remove('talking'); }
}
function hpClass(r) { return r > 0.5 ? '' : r > 0.2 ? 'mid' : 'low'; }
/** PV affichés : pendant qu'un tour se joue, les barres montrent où en est l'animation, pas le résultat final du tour
 *  (sinon une brûlure, un objet ou un changement redessinait tout et la vie baissait avant que l'attaque parte) */
const hpShown = m => S && S.playing && S.shown && S.shown.has(m) ? S.shown.get(m) : m.hp;
function setBar(id, numId, m, hp) {
  if (S) (S.shown || (S.shown = new Map())).set(m, hp);
  const mh = maxHp(m), r = Math.max(0, hp) / mh, bar = $(id);
  bar.style.width = (r * 100) + '%'; bar.className = hpClass(r);
  if (numId) $(numId).textContent = `${Math.max(0, Math.ceil(hp))}/${mh}`;
}
function statusChip(box, st) { box.textContent = st && st !== 'KO' ? `[${STATUS_NAME[st]}]` : ''; box.className = (box.classList.contains('b-st-inline') ? 'b-st-inline ' : '') + 'b-status ' + (st ? 'st-' + st : ''); }
function renderPanels() {
  if (!S) return;
  const foe = S.wildMon, g = GENDER[foe.gender] || GENDER.N;
  $('bFoeName').textContent = UP(foe.name || DEX[foe.dex]?.name); $('bFoeG').textContent = g[0]; $('bFoeG').className = 'np-g ' + g[1];
  $('bFoeLv').textContent = `Niv.${foe.level}`; setBar('bFoeHp', 'bFoeHpNum', foe, hpShown(foe)); statusChip($('bFoeSt'), foe.status);
  const ftypes = foe.types || DEX[foe.dex]?.types || []; $('bFoeTypes').innerHTML = typePills(ftypes);
  const fp = $('bFoePlate'); fp.dataset.t = slug(ftypes[0]); withFx(fp);
  const tg = $('bFoeTags'); tg.innerHTML = '';
  if (S.w.shiny) tg.appendChild(el('span', 'bt shiny', '✨')); if (S.w.alpha) tg.appendChild(el('span', 'bt alpha', 'α')); if (S.w.legend) tg.appendChild(el('span', 'bt legend', '★'));
  if (foe.ace) tg.appendChild(el('span', 'bt ace', '★ AS'));
  if (S.p.dexCaught.has(foe.dex)) tg.appendChild(el('span', 'bt caught', '●'));
  // objet tenu de l'adversaire : visible seulement une fois qu'il a agi pendant le combat
  if (S.B && S.B.revealed && S.B.revealed.has(foe) && foe.item && HELD[foe.item]) {
    const gone = !!(S.B.used && S.B.used.has(foe)), it = ITEMS[foe.item], h = el('span', 'bt held' + (gone ? ' gone' : ''), `${it && it.emoji ? it.emoji + ' ' : '🎒 '}${HELD[foe.item][0]}`);
    h.title = gone ? `${HELD[foe.item][0]} (utilisé ou perdu)` : `${HELD[foe.item][0]} : ${HELD[foe.item][1]}`; tg.appendChild(h);
  }
  // Poké Balls de l'équipe : pleines = encore debout, grises = K.O., creuses = place vide (comme dans les jeux)
  const balls = (id, side) => {
    const box = $(id), sd = S.B && S.B.sides[side], show = !!sd && !(side === 1 && sd.wild);
    box.classList.toggle('hidden', !show); if (!show) return;
    const n = sd.mons.length, alive = sd.mons.filter(m => m.hp > 0).length;
    box.innerHTML = Array.from({ length: Math.max(6, n) }, (_, i) => { const m = sd.mons[i]; return '<i class="bb ' + (!m ? 'vide' : m.hp > 0 ? (m.status ? 'st' : 'ok') : 'ko') + '"></i>'; }).join('') + (side === 1 ? '<b>' + alive + ' / ' + n + '</b>' : '');
  };
  balls('bFoeBalls', 1); balls('bMeBalls', 0);
  const me = S.B ? S.B.act(0) : null;
  $('bMe').classList.toggle('hidden', !me);
  if (me) {
    const gm = GENDER[me.gender] || GENDER.N;
    $('bMeName').textContent = UP(me.name); $('bMeG').textContent = gm[0]; $('bMeG').className = 'np-g ' + gm[1];
    const mt = slug((me.types || [])[0]); $('bMePlate').dataset.t = mt; withFx($('bMePlate')); $('bTabs').dataset.t = mt; withFx($('bTabs'), 5); $('bMeTypes').innerHTML = typePills(me.types);
    $('bMeLv').textContent = `Niv.${me.level}`; setBar('bMeHp', 'bMeHpNum', me, hpShown(me)); statusChip($('bMeSt'), me.status);
    const xp = expProgress(me); $('bMeExp').style.width = (xp.ratio * 100) + '%'; $('bMeExpNum').textContent = me.level >= 100 ? 'NIVEAU MAX' : `${xp.cur} / ${xp.need}`;
  }
}
function hideMenu() { $('bDock').classList.add('busy'); }
function menu() {
  if (!S) return;
  S.busy = false; S.skip = false; S.menuAt = performance.now();
  if (S.forced) S.tab = 'mons';
  const me = S.B ? S.B.act(0) : null;
  $('bMsgTxt').textContent = S.forced ? 'Quel Pokémon envoyer au combat ?' : me ? `Que doit faire ${UP(me.name)} ?` : `Que vas-tu faire ?`;
  $('bDock').classList.remove('busy'); renderMenu();
  // capacité imposée (2e tour de Lance-Soleil, Colère, Roulade, recharge d'Ultralaser, Encore…) : pas de choix à faire
  const lk = S.B && !S.forced && S.B.act(0).hp > 0 ? S.B.lockedIdx(0) : null;
  if (lk != null) { S.busy = true; hideMenu(); setTimeout(() => { if (S && S.B) runTurn({ type: 'move', idx: lk }); }, 350); }
}
function moveCard(mv, i, me, foe) {
  const M = MOVES[mv.id] || { name: mv.id, type: 'Normal', pp: 1 }, c = typeColor(M.type);
  const b = el('button', 'b-move' + (S.sel === i ? ' sel' : '') + (mv.pp <= 0 || (S.B && S.B.cantUse(0, i)) ? ' empty' : ''));
  b.style.setProperty('--c', c); b.dataset.t = slug(M.type);
  const ic = el('span', 'mv-ic', typeIcon(M.type));
  const nm = el('span', 'mv-name', UP(M.name));
  const ppb = el('span', 'mv-ppbar'); const ppi = el('i'); ppi.style.width = (mv.pp / ppMax(mv) * 100) + '%'; ppb.appendChild(ppi);
  const ty = el('span', 'mv-type', M.type); ty.style.background = c;
  const pp = el('span', 'mv-pp', `${M.type} · PP ${mv.pp}/${ppMax(mv)}`);
  const eff = M.pow && foe ? typeEff(M.type, foe.types) : 1;
  if (M.pow && eff !== 1) b.appendChild(el('span', 'mv-eff ' + (eff > 1 ? 'up' : 'down'), eff === 0 ? '×0' : eff > 1 ? '×' + eff : eff === 0.25 ? '×¼' : '×½'));
  b.append(ic, nm, ppb, ty, pp);
  b.addEventListener('mouseenter', () => { S.sel = i; tip(M, eff); document.querySelectorAll('.b-move').forEach((x, k) => x.classList.toggle('sel', k === i)); });
  b.addEventListener('click', () => chooseMove(i));
  return b;
}
function tip(M, eff) {
  const t = $('bTip'); t.classList.remove('hidden');
  t.innerHTML = `<b>${CAT[M.cat] || ''}</b> · Puissance ${M.pow ? (M.fixed ? '—' : M.pow) : '—'} · Précision ${M.acc ? M.acc + ' %' : '—'}${M.pow && eff !== 1 ? ` · <span style="color:${eff > 1 ? '#7dffb0' : '#ffb0a0'}">${eff === 0 ? 'aucun effet' : eff > 1 ? 'super efficace' : 'peu efficace'}</span>` : ''}${M.desc ? `<small>${M.desc}</small>` : ''}`;
}
function renderMenu() {
  const body = $('bBody'); body.innerHTML = ''; body.className = 'b-body t-' + S.tab;
  $('bTabs').querySelectorAll('button').forEach(b => {
    const t = b.dataset.t; b.classList.toggle('on', t === S.tab || (t === 'bag' && S.tab === 'capture'));
    b.disabled = S.tab === 'shift' ? true : S.tab === 'choice' ? t !== 'run' : S.forced ? t !== 'mons' : (!S.B && (t === 'fight' || t === 'mons')) || (S.trainer && t === 'run') || (t === 'bag' && !S.B && S.trainer);
  });
  $('bTip').classList.add('hidden');
  const p = S.p;
  if (S.tab === 'shift' && S.shift) return renderShift(body);
  if (S.tab === 'choice') {
    const box = el('div', 'b-choice'), lead = S.Bwait.act(0);
    const f = el('button', 'fight'); f.append(el('span', 'ch-ic', '⚔️'), el('b', '', 'Combattre'), el('small', '', `Envoie ${lead.name} (Niv. ${lead.level}) : le Pokémon gagne de l'expérience et s'affaiblit, plus facile à capturer.`));
    const c = el('button', 'catch'); const ci = el('img', 'ch-img'); ci.src = 'assets/balls/pokeball.png'; c.append(ci, el('b', '', 'Capturer directement'), el('small', '', 'Lance une ball tout de suite, sans combat (pas d\'expérience).'));
    f.addEventListener('click', () => chooseMode(true)); c.addEventListener('click', () => chooseMode(false));
    box.append(f, c); body.appendChild(box); return;
  }
  const balls = () => {
    const owned = p.mons.some(m => m.dex === S.wildMon.dex); let any = false;
    for (const b of BALLS) {
      const n = p.balls[b.id] || 0; if (!n) continue; any = true;
      const ch = finalChance(b, owned), c = el('button', 'b-item ball');
      const im = el('img'); im.src = b.img; im.alt = '';
      c.append(im, el('span', 'bi-name', b.name), el('span', 'bi-n', '×' + n), el('span', 'bi-pct' + (ch < 0.25 ? ' low' : ''), `${Math.round(ch * 100)} %`));
      c.title = b.desc; c.addEventListener('click', () => throwBall(b)); body.appendChild(c);
    }
    if (!any) body.appendChild(el('div', 'b-empty', 'Plus aucune ball ! Achète-en à la Boutique.'));
  };
  if (S.tab === 'capture') { balls(); return; }
  if (S.tab === 'fight') {
    if (!S.B) { body.appendChild(el('div', 'b-empty', S.team.length ? "Aucun Pokémon de ton équipe n'est en forme : soigne-les au Centre Pokémon du port. Tu peux quand même capturer." : "Ton équipe est vide ! Les Pokémon que tu captures rejoignent ton équipe (jusqu'à 6).")); return; }
    const me = S.B.act(0), foe = S.wildMon;
    const myMoves = S.B.movesOf(0);
    if (S.sel >= myMoves.length) S.sel = 0;
    const fr = el('div', 'atkf'); fr.dataset.t = slug((me.types || [])[0]);
    myMoves.forEach((mv, i) => fr.appendChild(moveCard(mv, i, me, foe)));
    for (let k = myMoves.length; k < 4; k++) { const g = el('button', 'b-move ghost'); g.style.cssText = '--b1:#5a6070;--b2:#3a3f4a;--b3:#8a90a0'; g.appendChild(el('span', 'mv-name', '—')); fr.appendChild(g); }
    withFx(fr); body.appendChild(fr);
    const M = MOVES[myMoves[S.sel].id]; if (M) tip(M, M.pow ? typeEff(M.type, foe.types) : 1);
  } else if (S.tab === 'bag') {
    if (S.sub && S.sub.item) return renderTargetPick(body);
    if (!S.trainer && S.wildMon) { body.appendChild(el('div', 'b-sect', '🔴 Poké Balls')); balls(); body.appendChild(el('div', 'b-sect', '💊 Soins')); }
    const heals = Object.keys(HEAL).filter(id => (p.items[id] || 0) > 0);
    if (!heals.length) body.appendChild(el('div', 'b-empty', 'Aucun soin dans ton sac. Gaston en vend au port (Potions, Rappels…).'));
    if (heals.length) {
      for (const id of heals) { const it = ITEMS[id], c = el('button', 'b-item heal'); c.append(el('span', 'bi-em', it.emoji), el('span', 'bi-name', it.name), el('span', 'bi-n', '×' + p.items[id])); c.title = it.desc; c.disabled = !S.B; c.addEventListener('click', () => { S.sub = { item: id }; renderMenu(); }); body.appendChild(c); }
    }
  } else if (S.tab === 'mons') {
    if (!S.team.length) { body.appendChild(el('div', 'b-empty', 'Ton équipe est vide.')); return; }
    S.team.forEach((m, i) => body.appendChild(teamBtn(m, i, () => chooseSwitch(i))));
  }
}
function teamBtn(m, i, onClick, extra) {
  const active = S.B && S.B.sides[0].active === i && m.hp > 0, r = m.hp / maxHp(m);
  const b = el('button', 'b-tm' + (active ? ' act' : '') + (m.hp <= 0 ? ' ko' : ''));
  const im = el('img'); im.src = monImg(m.dex, m.shiny); im.onerror = () => { im.onerror = null; im.src = monArt(m.dex, m.shiny); };
  const bar = el('span', 'tm-bar'); const fill = el('i', hpClass(r)); fill.style.width = (r * 100) + '%'; bar.appendChild(fill);
  b.append(im, el('span', 'tm-name', m.name), el('span', 'tm-lv', `Lv. ${m.level}`), bar, el('span', 'tm-hp', m.hp <= 0 ? 'K.O.' : `${m.hp}/${maxHp(m)}${m.status ? ' · ' + STATUS_NAME[m.status] : ''}`));
  if (active) b.appendChild(el('span', 'tm-flag', 'Au combat'));
  if (extra) b.appendChild(extra);
  b.addEventListener('click', onClick); return b;
}
function renderTargetPick(body) {
  const id = S.sub.item, it = ITEMS[id];
  if (S.sub.mon) {   // Huile / PP Plus : choix de la capacité
    const m = S.sub.mon, h = HEAL[id];
    body.appendChild(el('div', 'b-sec', `${it.emoji} ${it.name} : quelle capacité de ${m.name} ?`));
    m.moves.forEach((x, k) => { const M = MOVES[x.id] || { name: '?' }, c = el('button', 'b-item heal'); c.append(el('span', 'bi-em', typeIcon(M.type)), el('span', 'bi-name', M.name), el('span', 'bi-n', `PP ${x.pp}/${ppMax(x)}`)); c.disabled = !canMove(x, h); c.addEventListener('click', () => useItem(id, m, k)); body.appendChild(c); });
    const back = el('button', 'b-item back', '← Retour'); back.addEventListener('click', () => { S.sub = { item: id }; renderMenu(); }); body.appendChild(back);
    return;
  }
  body.appendChild(el('div', 'b-sec', `${it.emoji} ${it.name} : sur quel Pokémon ?`));
  S.team.forEach((m, i) => { const b = teamBtn(m, i, () => { if (needsMove(id)) { S.sub = { item: id, mon: m }; renderMenu(); } else useItem(id, m); }); if (!canHeal(m, id)) b.disabled = true; body.appendChild(b); });
  const back = el('button', 'b-item back', '← Retour'); back.addEventListener('click', () => { S.sub = null; renderMenu(); }); body.appendChild(back);
}
function finalChance(ball, owned) {
  const m = S.wildMon; let ch = catchChance(S.w, ball, { turn: S.ballTurn, owned });
  const r = m.hp / maxHp(m); ch = ch * (1 + 1.8 * (1 - r)) * (m.status === 'SLP' || m.status === 'GEL' ? 2 : m.status ? 1.5 : 1);
  return Math.min(ball.id === 'masterball' ? 1 : 0.995, ch);
}

/* =====================================================================
   DÉROULEMENT DU COMBAT
   ===================================================================== */
export function isBattling() { return !!S; }
/* ---------- Pokémon d'un dresseur : un « faux sauvage » affiché le temps du combat ---------- */
function fakeWild(m, pos, isl) {
  const hReal = m.ace ? sizeOf(m) * 1.15 : sizeOf(m), size = hReal * 1.25;
  const sprite = new THREE.Sprite(liftSprite(inkSprite(new THREE.SpriteMaterial({ map: monTexture(m.dex, m.shiny), transparent: true, alphaTest: 0.08 })))); sprite.renderOrder = 4; scene.add(sprite);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); scene.add(shadow);
  return { fake: true, isl, mon: { dex: m.dex, name: m.name, level: m.level, types: m.types, rarity: 'c' }, shiny: !!m.shiny, alpha: false, legend: false, size, hReal, texN: monTexture(m.dex, m.shiny), sprite, shadow, pos: pos.clone(), home: pos.clone(), state: 'encounter', shrink: 0, flash: 0, swim: false, fly: false, gone: false };
}
function syncFake(w, dt) {
  if (w.hReal) w.size = w.hReal * frameK(w.texN);
  const br = 1 + Math.sin(G.time * 2.6 + 1.3) * 0.035, s = w.size * (w.shrink ?? 1); w.sprite.scale.set(s / Math.sqrt(br), s * br, 1);
  w.sprite.position.set(w.pos.x, w.pos.y + s * br * (feetOf(w.texN) - 0.5), w.pos.z);
  if (w.tint) w.sprite.material.color.set(w.tint).multiplyScalar(w.flash ? 1 + w.flash * 1.2 : 1); else w.sprite.material.color.setScalar(w.flash ? 1 + w.flash * 1.2 : 1);
  if (w.aura) { const k = 1 + Math.sin(G.time * 5) * 0.08; w.aura.scale.set(s * 1.9 * k, s * 1.9 * k, 1); w.aura.position.set(w.pos.x, w.pos.y + s * 0.5, w.pos.z); w.aura.material.opacity = (0.55 + Math.sin(G.time * 7) * 0.15) * (w.shrink ?? 1);
    w.ring2.position.set(w.pos.x, w.pos.y + 0.12, w.pos.z); w.ring2.scale.setScalar(s * 0.9 * (1 + Math.sin(G.time * 3) * 0.1)); w.ring2.rotation.z += dt * 1.5; }
  w.shadow.position.set(w.pos.x, w.pos.y + 0.06, w.pos.z); w.shadow.scale.setScalar(Math.max(0.01, w.size * 0.55 * (w.shrink ?? 1)));
}
function swapFake(w, m) {
  w.mon = { dex: m.dex, name: m.name, level: m.level, types: m.types, rarity: 'c' }; w.hReal = m.ace ? sizeOf(m) * 1.15 : sizeOf(m); w.texN = monTexture(m.dex, m.shiny); w.size = w.hReal * frameK(w.texN); w.tint = m.tint || null;
  w.sprite.material.map = monTexture(m.dex, m.shiny); w.sprite.material.needsUpdate = true;
  if (S.wTexF) S.wTexF.dispose(); S.wTexN = w.sprite.material.map; S.wTexF = flippedTex(m.dex, m.shiny);
}
/** le Champion ne bouge pas (Max) : pas d'animation */
function npcAnim(a) { const tr = S && S.trainer; if (tr && tr.npc && !tr.still) tr.npc.play(a); }
/** aura du Pokémon fétiche */
function addAura(w, color) {
  if (w.aura) return;
  const a = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending })); a.renderOrder = 3; scene.add(a); w.aura = a;
  const r = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.05, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending })); r.geometry.rotateX(0); scene.add(r); w.ring2 = r;
}
/** entrée spectaculaire du dernier Pokémon du Champion */
async function aceEntrance(m) {
  const tr = S.trainer, w = S.w;
  addAura(w, m.aura || '#ffd84a'); w.tint = m.tint || null;
  shake(0.85); flash(m.aura || '#ffffff', 0.75); X.Sound.cry(false); setTimeout(() => S && X.Sound.cry(false), 380);
  camFocus(1, 0.88, 0.6);
  await say(`★ ${UP(m.name)} est le Pokémon fétiche de ${tr.name} ! Une aura terrifiante l'entoure…`, 1100); if (!S) return;
  if (tr.aceLine) for (const l of [].concat(tr.aceLine)) { if (tr.onLine) tr.onLine(l); npcAnim('talk'); await say(`${tr.name} : « ${l} »`, 1500); if (!S) return; }
  await say(`Les statistiques de ${UP(m.name)} sont décuplées !`, 700);
  camReset();
}
/**
 * Combat contre un dresseur. tr = { name, title, team:[{dex, level}], prize, npc (personnage), intro, lose }
 * Renvoie une promesse : true si victoire.
 */
export function startTrainerBattle(tr) {
  return new Promise(async resolve => {
    const p = X.cur(); prepPlayer(p);
    const team = teamOf(p), lead = team.findIndex(m => m.hp > 0);
    if (lead < 0) return resolve(false);
    tr._items = null;
    const foes = tr.team.map((t, k) => { const m = buildTrainerMon(t, tr, k); if (t.ace) { m.tint = t.tint; m.aura = t.aura || tr.aura || '#ffd84a'; } return m; });   // nature, IV/EV, objet et capacités selon le rang (strategie.js)
    for (const f of foes) p.dexSeen.add(f.dex);
    const npcPos = tr.npc ? tr.npc.group.position : p.tpos.clone().add(new THREE.Vector3(0, 0, 10));
    const dir = new THREE.Vector3(npcPos.x - p.tpos.x, 0, npcPos.z - p.tpos.z); const dist = Math.max(4, dir.length()); dir.normalize();
    if (!tr.stay && !(p.island && p.island.interior)) {
      const ok = d => { const L = Math.max(7.5, dist * 0.9), m = p.tpos.clone().addScaledVector(d, L), rx = -d.z, rz = d.x, ow = [m.x - d.x * 5.6 - rx * 3.2, m.z - d.z * 5.6 - rz * 3.2];
        return [[m.x, m.z], [m.x + d.x * 2.6, m.z + d.z * 2.6], [(m.x + p.tpos.x) / 2, (m.z + p.tpos.z) / 2], ow, [ow[0] - d.x * 1.6 - rx * 1.8, ow[1] - d.z * 1.6 - rz * 1.8]].every(([x, z]) => freeSpot(p.island, x, z)); };
      if (!ok(dir)) for (const a of [0.5, -0.5, 1.0, -1.0, 1.57, -1.57, 2.1, -2.1, Math.PI]) { const d = dir.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a); if (ok(d)) { dir.copy(d); break; } }
    }
    const mpos = inRoom(p.tpos.clone().addScaledVector(dir, Math.max(7.5, dist * 0.9)), 3); mpos.y = terrainHeightAt(mpos.x, mpos.z);
    const w = fakeWild(foes[0], mpos, p.island);
    const B = new Battle({ name: p.cfg.pseudo, mons: team, active: lead }, { name: tr.title ? tr.title + ' ' + tr.name : tr.name, wild: false, mons: foes, active: 0 });
    B.sides[1].tier = trainerTier(tr);   // IA stratégique : 0 dresseur, 1 fort, 2 Champion
    S = { w, p, B: null, Bwait: B, wildMon: foes[0], team, tab: 'fight', sel: 0, busy: true, ballTurn: 1, fleeTries: 0, forced: false, own: null, sub: null, fast: false, cmd: 0, cheer: 0, trainer: tr, resolve };
    p.tyaw = Math.atan2(dir.x, dir.z);
    S.wTexN = w.sprite.material.map; S.wTexF = flippedTex(foes[0].dex, false);
    computeLayout(); S.hiddenWilds = []; clearArena(); S.rings = [makeRing('#5ab4ff'), makeRing('#ff6a5a')]; S.shake = 0;
    S.p0 = p.tpos.clone(); placeTrainer();
    if (tr.npc && !tr.stay) { S.npcHome = tr.npc.group.position.clone(); const np = inRoom(mpos.clone().addScaledVector(dir, 2.6), 1.2); np.y = terrainHeightAt(np.x, np.z); tr.npc.group.position.copy(np); tr.npc.lookAt(p.tpos.x, p.tpos.z);
      if (tr.npc2) { S.npc2Home = tr.npc2.group.position.clone(); const q = inRoom(np.clone().add(new THREE.Vector3(-dir.z * 1.9, 0, dir.x * 1.9)).addScaledVector(dir, 0.6), 1.2); q.y = terrainHeightAt(q.x, q.z); tr.npc2.group.position.copy(q); tr.npc2.lookAt(p.tpos.x, p.tpos.z); } }
    else if (tr.npc && !tr.still) tr.npc.lookAt(p.tpos.x, p.tpos.z);
    X.onStart(S);
    document.body.classList.add('in-battle');
    $('battle').classList.remove('hidden'); hideMenu(); renderPanels(); $('bMe').classList.add('hidden');
    await say(`${tr.title ? tr.title + ' ' : ''}${tr.name} veut se battre !`, 700); if (!S) return;
    npcAnim('throw');
    await say(`${tr.name} envoie ${foes[0].name} !`, 150); X.Sound.throw(); await tween(400, k => { w.shrink = k; }); X.Sound.cry(false);
    if (foes[0].ace) { await aceEntrance(foes[0]); if (!S) return; }
    S.B = B; S.tab = 'fight';
    S.p.throwT = 0.5; if (S.p.trainer.play) S.p.trainer.play('throw'); await wait(250);
    spawnOwn(B.act(0)); renderPanels(); await say(`En avant, ${UP(B.act(0).name)} !`, 150); await animSend();
    menu();
  });
}
/** Expérience gagnée après le K.O. d'un Pokémon adverse */
async function awardExp(foe) {
  const B = S.B, gain = Math.round(expYield(foe) * (S.trainer ? 1.5 : 1)), parts = B.sides[0].participants;
  S.leveled = S.leveled || []; S.capSaid = S.capSaid || new Set();
  const cap = levelCap(S.p);
  // d'abord les Pokémon qui ont combattu (leur gain est annoncé), puis les autres (Multi Exp : une seule phrase pour tous)
  const order = S.team.map((_, k) => k).sort((a, b) => (parts.has(b) ? 1 : 0) - (parts.has(a) ? 1 : 0));
  let othersSaid = false;
  for (const k of order) {
    const m = S.team[k]; if (m.hp <= 0 || m.level >= 100) continue;
    // EV : chaque K.O. entraîne la statistique la plus forte de l'adversaire (même au plafond de niveau)
    if (parts.has(k)) { const b = (DEX[foe.dex] || {}).stats; if (b) { const top = ['pv', 'atk', 'def', 'spa', 'spd', 'spe'].reduce((a, c) => b[c] > b[a] ? c : a, 'pv'); m.evs = m.evs || {}; const tot = Object.values(m.evs).reduce((s, x) => s + x, 0), add = Math.min(S.trainer ? 4 : 2, 510 - tot, 252 - (m.evs[top] || 0)); if (add > 0) m.evs[top] = (m.evs[top] || 0) + add; } }
    if (m.level >= cap) {   // plafond de niveau de l'arène : plus d'Exp. jusqu'au prochain badge
      if (!S.capSaid.has(m)) { S.capSaid.add(m); await say(`${UP(m.name)} a atteint le niveau plafond (Nv. ${cap}) : il ne gagne plus d'Exp. avant le prochain badge !`, 500); }
      continue;
    }
    const amt = parts.has(k) ? gain : Math.max(1, Math.floor(gain / 2));
    if (parts.has(k)) await say(`${UP(m.name)} gagne ${amt} points d'Exp. !`, 350);
    else if (!othersSaid) { othersSaid = true; await say("Les autres Pokémon de l'équipe gagnent aussi de l'Exp. grâce au Multi Exp !", 350); }
    const ups = addExp(m, amt, cap);
    if (k === B.sides[0].active) renderPanels();
    for (const u of ups) {
      X.Sound.levelUp(); if (!S.leveled.includes(m)) S.leveled.push(m);
      if (k === B.sides[0].active) { renderPanels(); sparkle(centerOf(0), 0.8, '#ffe680', 18, 4); }
      await say(`${UP(m.name)} monte au niveau ${u.level} !`, 600);
      for (const id of u.moves) await askLearn(m, id);
    }
  }
  B.sides[0].participants = new Set([B.sides[0].active]);
}
export async function startBattle(w) {
  const p = X.cur(); prepPlayer(p);
  const team = teamOf(p);
  const wildMon = ensureBattleData({ dex: w.mon.dex, level: w.mon.level, alpha: !!w.alpha, shiny: w.shiny, legend: w.legend, rarity: w.mon.rarity, sizeClass: w.mon.sizeClass });
  if (!DEX[wildMon.dex]) wildMon.name = w.mon.name;
  p.dexSeen.add(w.mon.dex);
  const lead = team.findIndex(m => m.hp > 0);
  const B = lead >= 0 ? new Battle({ name: p.cfg.pseudo, mons: team, active: lead }, { name: 'Sauvage', wild: true, mons: [wildMon], active: 0 }) : null;
  S = { w, p, B: null, Bwait: B, wildMon, team, tab: 'fight', sel: 0, busy: true, ballTurn: 1, fleeTries: 0, forced: false, own: null, sub: null, fast: false, cmd: 0, cheer: 0 };
  w.state = 'encounter'; w.shrink = 1;
  const dx = w.pos.x - p.tpos.x, dz = w.pos.z - p.tpos.z; p.tyaw = Math.atan2(dx, dz);
  S.wTexN = w.sprite.material.map; S.wTexF = flippedTex(w.mon.dex, w.shiny);
  computeLayout(); S.hiddenWilds = []; clearArena(); S.rings = [makeRing('#5ab4ff'), makeRing('#ff6a5a')]; S.shake = 0;
  placeTrainer();
  X.onStart(S);
  document.body.classList.add('in-battle');
  $('battle').classList.remove('hidden'); hideMenu(); renderPanels(); $('bMe').classList.add('hidden');
  X.Sound.cry(w.legend);
  if (w.shiny) { X.Sound.shiny(); sparkle(w.sprite.position, w.size * 0.6, '#fff2a0', 24); }
  const nm = UP(wildMon.name);
  await say(w.legend ? (w.shiny ? `✨ ${nm} chromatique apparaît ! Il n'en existe qu'une seule… ✨` : `Le légendaire ${nm} apparaît !`) : w.alpha ? `Un ${nm} ALPHA sauvage apparaît ! Il a l'air redoutable…` : w.shiny ? `✨ Un ${nm} chromatique sauvage apparaît ! ✨` : `Un ${nm} sauvage apparaît !`, 700);
  if (!S) return;
  // comme dans un vrai jeu Pokémon : ton Pokémon est envoyé tout de suite, puis ATTAQUE / POKÉMON / SAC / FUITE
  if (B) {
    S.B = B; S.tab = 'fight';
    S.p.throwT = 0.5; if (S.p.trainer && S.p.trainer.play) S.p.trainer.play('throw'); await wait(250); if (!S) return;
    spawnOwn(B.act(0)); renderPanels(); await say(`En avant, ${UP(B.act(0).name)} !`, 150); if (!S) return; await animSend();
    menu(); return;
  }
  // aucun Pokémon en forme : on peut encore lancer une ball (sac) ou fuir
  S.tab = 'bag'; menu();
}
/** Choix du début : combat (avec ton Pokémon) ou capture directe */
async function chooseMode(fight) {
  if (!S || S.busy) return;
  S.busy = true; hideMenu(); X.Sound.blip();
  if (fight) {
    S.B = S.Bwait; S.tab = 'fight';
    S.p.throwT = 0.5; await wait(250);
    spawnOwn(S.B.act(0)); renderPanels(); await say(`En avant, ${UP(S.B.act(0).name)} !`, 150); await animSend();
  } else { S.tab = 'capture'; S.capOnly = true; }
  menu();
}
/** Le dresseur se place derrière son Pokémon, face au sauvage */
/** sol où l'on peut se tenir : praticable ET pas interdit (voies ferrées, quais d'en face, eau…) */
function freeSpot(isl, x, z) { if (!isl || !isl.walkable) return terrainHeightAt(x, z) > 0.4; if (!isl.walkable(x, z)) return false; return !(isl.blocked && isl.blocked(x, z)); }
function placeTrainer() {
  const p = S.p, L = S.layout, tp = L.trainer;
  const isl = p.island, okSpot = freeSpot(isl, tp.x, tp.z);   // sinon on reste où l'on est (jamais coincé sur des rails)
  if (okSpot) { p.tpos.x = tp.x; p.tpos.z = tp.z; p.tpos.y = Math.max(p.tpos.y, terrainHeightAt(tp.x, tp.z)); }
  p.tyaw = Math.atan2(S.w.pos.x - p.tpos.x, S.w.pos.z - p.tpos.z);
  if (p.trainer) { p.trainer.group.visible = true; if (p.trainer.label) p.trainer.label.visible = false; }
}
async function play(ev) {
  if (!S) return;
  const s0 = S; s0.playing = (s0.playing || 0) + 1;
  try { await playEvents(ev); } finally { s0.playing--; }
}
async function playEvents(ev) {
  for (const e of ev) {
    if (!S) return;
    switch (e.t) {
      case 'use': {
        if (e.side === 0) { S.cmd = 0.8; if (S.p.trainer.play) S.p.trainer.play('talk'); } else npcAnim('talk');
        camFocus(e.side, 0.82, 0.35); await say(e.text, 150); X.Sound.attack(e.type);
        const cat = MOVES[e.move] && MOVES[e.move].cat; S.lastType = e.type;
        if (cat === 'phy') await animLunge(e.side, e.type);
        else if (cat === 'spe') await animProjectile(e.side, e.type);
        else await animAura(e.side, e.type);
        camFocus(1 - e.side, 0.78, 0.45); break;
      }
      case 'dmg': {
        if (e.eff === undefined && e.text) {   // dégâts indirects (poison, brûlure, contrecoup, picots…) : le message d'abord, la barre baisse pendant qu'on le lit
          const said = say(e.text, 450); await wait(Math.min(900, e.text.length * 22 + 150)); if (!S) return;
          X.Sound.hit(1, 'Normal', false); shake(0.3); shock(e.side, '#ffffff', 0.8); if (e.amount) popNumber(e.side, '-' + e.amount, '');
          animHit(e.side, 'Normal'); renderBars(e.side, e.hp); await said; if (S) camReset(); break;
        }
        const big = e.eff > 1 || e.crit, type = S.lastType || ev.find(x => x.t === 'use')?.type;   // le type de l'attaque qui vient d'être lancée
        X.Sound.hit(e.eff || 1, type, e.crit); shake(big ? 0.62 : 0.36); if (big) hitStop(0.09); if (S.fx) S.fx.zoom *= big ? 0.86 : 0.93;
        if (big) flash(e.crit ? '#ffffff' : typeColor(type || 'Normal'), e.crit ? 0.6 : 0.4);
        shock(e.side, typeColor(type || 'Normal'), big ? 1.4 : 1);
        if (e.amount) popNumber(e.side, '-' + e.amount, (e.crit ? 'crit ' : '') + (e.eff > 1 ? 'super' : e.eff < 1 && e.eff > 0 ? 'weak' : ''));
        if (e.crit) setTimeout(() => popNumber(e.side, 'Coup critique !', 'tag'), 160);
        await wait(big ? 110 : 60);   // arrêt sur image à l'impact
        animHit(e.side, type); renderBars(e.side, e.hp); await wait(750); if (e.text) await say(e.text, 450); camReset(); break;
      }
      case 'heal': X.Sound.heal(); sparkle(centerOf(e.side), 0.8, '#7dffb0', 16, 3); shock(e.side, '#7dffb0', 0.7); if (e.amount) popNumber(e.side, '+' + e.amount, 'heal'); renderBars(e.side, e.hp); await wait(400); await say(e.text, 450); break;
      case 'status': renderPanels(); sparkle(centerOf(e.side), 0.8, { BRN: '#ff7a3a', PSN: '#b26bff', PAR: '#ffe14a', SLP: '#a0b4ff', GEL: '#9ff0ff' }[e.status] || '#ffffff', 14, 3); await say(e.text); break;
      case 'stat': (e.n > 0 ? X.Sound.statUp : X.Sound.statDown).call(X.Sound); sparkle(centerOf(e.side), 0.7, e.n > 0 ? '#ff9a5a' : '#5aa8ff', 14, e.n > 0 ? 4 : 2); await say(e.text, 500); break;
      case 'faint': if (S.shown && S.B) S.shown.set(S.B.act(e.side), 0);   // K.O. sans ligne de dégâts (Explosion, Prélèvement Destin…) : barre vide
        camFocus(e.side, 0.75, 0.5); shake(0.5); await animFaint(e.side); camReset(); renderPanels(); await say(e.text, 700); break;
      case 'recall': await say(e.text, 150); if (e.side === 0) await animRecall(); else { await tween(300, k => { S.w.shrink = 1 - k; }); } break;
      case 'send': if (S.shown) S.shown.delete(S.B.act(e.side));   // le Pokémon qui entre : ses vrais PV
        if (e.side === 0) { spawnOwn(S.B.act(0)); renderPanels(); await say(e.text, 150); await animSend(); } else { const nx = S.B.act(1); S.wildMon = nx; swapFake(S.w, nx); S.w.shrink = 0; await say(e.text, 150); X.Sound.throw(); await tween(400, k => { S.w.shrink = k; }); X.Sound.cry(false); } renderPanels(); break;
      case 'item': if (e.side === 1) { renderPanels(); const h = $('bFoeTags').querySelector('.bt.held'); if (h) h.classList.add('pop'); X.Sound.sfx('click', 0.6); if (e.text) await say(e.text, 350); } break;
      default: await say(e.text);
    }
  }
}
function renderBars(side, hp) {
  if (side === 1) setBar('bFoeHp', 'bFoeHpNum', S.wildMon, hp);
  else if (S.B) setBar('bMeHp', 'bMeHpNum', S.B.act(0), hp);
}
async function chooseMove(i) {
  if (!S || S.busy || !S.B) return;
  const me = S.B.act(0);
  let idx = i;
  const ms = S.B.movesOf(0);
  if (ms.every((x, k) => x.pp <= 0 || S.B.cantUse(0, k))) { idx = -1; await say(`${UP(me.name)} n'a plus de capacités utilisables !`, 400); }
  else { const why = S.B.cantUse(0, i); if (why) { S.busy = true; say(why, 700).then(() => { if (S) { S.busy = false; menu(); } }); return; } }
  await runTurn({ type: 'move', idx });
}
async function runTurn(action) {
  S.busy = true; hideMenu();
  const ev = S.B.resolve([action, S.B.aiChoice(1)]);
  await play(ev); await afterTurn();
}
async function afterTurn() {
  if (!S) return;
  const B = S.B;
  if (B && B.over && B.escaped) {
    if (!S.trainer && B.endSide === 1 && B.act(1).hp > 0 && S.w && !S.w.fake) { const ww = S.w; end(false); await fleeWild(ww); if (!ww.legend) scheduleRespawn(ww.isl, X.cur); return; }   // le Pokémon sauvage s'en va (Hurlement, Téléport…)
    return end();
  }
  if (B && B.over) return B.winner === 0 ? win() : lose();
  if (B && S.trainer && B.act(1).hp <= 0) {
    await awardExp(B.act(1)); if (!S) return;
    const idx = B.aiReplace ? B.aiReplace(1) : B.sides[1].mons.findIndex(m => m.hp > 0);
    if (idx >= 0) {
      const nx = B.sides[1].mons[idx];
      await say(`${S.trainer.name} va envoyer ${nx.name} !`, 500);
      // comme dans les vrais jeux : on peut changer de Pokémon avant que l'adversaire envoie le suivant (sans perdre de tour)
      if (B.act(0).hp > 0 && S.team.some((m, k) => k !== B.sides[0].active && m.hp > 0)) { await askShift(nx); if (!S) return; }
      const ev2 = []; B.switchIn(1, idx, ev2, false, true);
      S.wildMon = nx; swapFake(S.w, nx); S.w.shrink = 0; npcAnim('throw');
      X.Sound.throw(); await tween(400, k => { S.w.shrink = k; }); X.Sound.cry(false); renderPanels();
      if (nx.ace) { await aceEntrance(nx); if (!S) return; }
      await play(ev2); if (!S) return; B.checkFaint([]); if (B.over) return afterTurn();
    }
  }
  if (B && B.pendingSwitch && B.act(0).hp > 0) { S.pivot = B.pendingSwitch; B.pendingSwitch = null; S.forced = true; S.tab = 'mons'; return menu(); }
  if (B) B.pendingSwitch = null;
  if (B && B.act(0).hp <= 0) { S.forced = true; S.tab = 'mons'; X.saveGame(); return menu(); }
  menu();
}
/** « Le dresseur va envoyer X. Changer de Pokémon ? » — se résout une fois le choix fait (et l'éventuel changement joué) */
function askShift(nx) {
  return new Promise(res => {
    S.shift = { nx, step: 'ask', res }; S.tab = 'shift'; S.sub = null; S.busy = false; S.menuAt = performance.now();
    $('bMsgTxt').textContent = `${S.trainer.name} va envoyer ${nx.name}. Veux-tu changer de Pokémon ?`;
    $('bDock').classList.remove('busy'); renderMenu(); X.Sound.blip();
  });
}
async function shiftDone(i) {
  const sh = S && S.shift; if (!sh) return;
  S.shift = null; S.tab = 'fight'; S.busy = true; hideMenu();
  if (i >= 0 && S.B) { const ev = []; S.B.switchIn(0, i, ev); await play(ev); if (S) renderPanels(); }
  sh.res();
}
function renderShift(body) {
  const sh = S.shift, me = S.B.act(0), act = S.B.sides[0].active;
  if (sh.step === 'ask') {
    const box = el('div', 'b-choice');
    const y = el('button', 'catch'); y.append(el('span', 'ch-ic', '🔄'), el('b', '', 'Changer de Pokémon'), el('small', '', `Choisis qui affrontera ${sh.nx.name}. Le changement ne te fait pas perdre de tour.`));
    const n = el('button', 'fight'); n.append(el('span', 'ch-ic', '⚔️'), el('b', '', `Garder ${me.name}`), el('small', '', `${UP(me.name)} reste au combat face à ${sh.nx.name}.`));
    y.addEventListener('click', () => { X.Sound.blip(); sh.step = 'pick'; $('bMsgTxt').textContent = `Quel Pokémon envoyer contre ${sh.nx.name} ?`; renderMenu(); });
    n.addEventListener('click', () => { X.Sound.blip(); shiftDone(-1); });
    box.append(y, n); body.appendChild(box); return;
  }
  body.classList.add('pick');
  S.team.forEach((m, i) => { const b = teamBtn(m, i, () => shiftDone(i)); if (m.hp <= 0 || i === act) b.disabled = true; body.appendChild(b); });
  const back = el('button', 'b-item back', `← Garder ${me.name}`); back.addEventListener('click', () => { X.Sound.blip(); shiftDone(-1); }); body.appendChild(back);
}
async function chooseSwitch(i) {
  if (!S || S.busy || !S.B) return;
  const m = S.team[i];
  if (m.hp <= 0) { say(`${UP(m.name)} est K.O. et ne peut pas se battre !`, 500).then(() => S && menu()); return; }
  if (S.B.sides[0].active === i && S.B.act(0).hp > 0) { say(`${UP(m.name)} est déjà au combat !`, 500).then(() => S && menu()); return; }
  if (!S.forced && S.B.trapped(0)) { say(`${UP(S.B.act(0).name)} ne peut pas être rappelé !`, 700).then(() => S && menu()); return; }
  S.tab = 'fight';
  if (S.forced) {
    S.busy = true; S.forced = false; hideMenu(); const ev = [], piv = S.pivot; S.pivot = null; if (!piv) removeOwn(); S.B.switchIn(0, i, ev, piv && piv.keep); S.B.checkFaint(ev); await play(ev); return afterTurn();
  }
  await runTurn({ type: 'switch', idx: i });
}
async function useItem(id, m, k = 0) {
  if (!S || S.busy) return;
  const p = S.p; if (!(p.items[id] > 0) || !canHeal(m, id) || (needsMove(id) && !(m.moves[k] && canMove(m.moves[k], HEAL[id])))) return;
  S.busy = true; hideMenu(); S.sub = null;
  p.items[id]--; if (!p.items[id]) delete p.items[id];
  await say(`${p.cfg.pseudo} utilise ${ITEMS[id].name} !`, 250);
  const txt = applyHeal(m, id, k); X.Sound.heal();
  const i = S.team.indexOf(m); if (S.B && S.B.sides[0].active === i) { if (m.hp > 0) sparkle(centerOf(0), 0.8, '#7dffb0', 16, 3); renderPanels(); }
  await say(txt, 500);
  if (S.B) { const ev = S.B.resolve([{ type: 'pass' }, S.B.aiChoice(1)]); await play(ev); }
  await afterTurn();
}
async function throwBall(ball) {
  if (!S || S.busy) return;
  const p = S.p, w = S.w; if (!(p.balls[ball.id] > 0)) return;
  if (S.trainer) { S.busy = true; await say("Hé ! On ne capture pas le Pokémon d'un dresseur, voyons !", 900); return menu(); }
  // (mode Archipel : un seul légendaire par île et par jour ; les légendaires de l'aventure ne sont pas concernés)
  if (w.legend && w.isl.legend && p.legendsToday && p.legendsToday.has(w.isl.id)) { S.busy = true; await say(`${UP(S.wildMon.name)} est insaisissable aujourd'hui… Reviens demain !`, 900); return menu(); }
  S.busy = true; hideMenu();
  p.balls[ball.id]--; if (!p.balls[ball.id]) delete p.balls[ball.id]; p.lastBall = ball.id;
  const owned = p.mons.some(m => m.dex === S.wildMon.dex), ch = finalChance(ball, owned);
  const success = Math.random() < ch, shakes = success ? 3 : Math.random() < ch * 1.6 ? 2 : Math.random() < 0.55 ? 1 : 0;
  await say(`${p.cfg.pseudo} lance une ${ball.name} !`, 100);
  p.throwT = 0.5; if (p.trainer.play) p.trainer.play('throw');
  const from = p.tpos.clone().add(new THREE.Vector3(Math.sin(p.tyaw) * 0.6 + Math.cos(p.tyaw) * 0.5, 2.6, Math.cos(p.tyaw) * 0.6 - Math.sin(p.tyaw) * 0.5));
  const ok = await animateThrow(from, w, ball.id, success, shakes);
  if (!S) return;
  if (ok) {
    S.cheer = 1.6; await say(`Gotcha ! ${UP(S.wildMon.name)} est attrapé !`, 900);
    const m = S.wildMon;
    const rec = { uid: p.uid++, dex: m.dex, name: m.name, types: m.types, rarity: w.mon.rarity, shiny: w.shiny, alpha: !!w.alpha, legend: w.legend, sizeClass: w.mon.sizeClass, level: m.level, ball: ball.id, island: w.isl.name, date: Date.now(), ivs: m.ivs, moves: m.moves.map(x => ({ ...x })), exp: m.exp, hp: Math.max(1, m.hp), status: m.status === 'KO' ? null : m.status, gender: m.gender };
    p.mons.push(rec); p.dexCaught.add(rec.dex);
    let joined = false; if (p.team.length < 6) { p.team.push(rec.uid); joined = true; }
    end(false);
    w.caught = true; captureDone(w);
    X.onCaptured(rec, ball, w, joined);
    return;
  }
  S.ballTurn++;
  await say(['Oh non ! Le Pokémon s\'est libéré !', 'Raah ! Ça y était presque !', 'Mince ! Il y était presque !', 'Aaah ! Il s\'est échappé !'][shakes] || 'Oh non !', 500);
  if (S.B) { const ev = S.B.resolve([{ type: 'pass' }, S.B.aiChoice(1)]); await play(ev); return afterTurn(); }
  const fleeP = w.legend ? 0.08 : (w.alpha ? 0.25 : { c: 0.1, u: 0.15, r: 0.2 }[w.mon.rarity] || 0.12);
  if (Math.random() < fleeP) { await say(`${UP(S.wildMon.name)} s'enfuit !`, 400); const ww = S.w; end(false); await fleeWild(ww); if (!ww.legend) scheduleRespawn(ww.isl, X.cur); return; }
  if (!Object.values(p.balls).some(n => n > 0)) { await say("Tu n'as plus de balls !", 600); return end(); }
  menu();
}
async function tryFlee() {
  if (!S || S.busy || S.forced) return;
  S.busy = true; hideMenu();
  if (!S.B) { await say('Tu prends la fuite !', 400); return end(); }
  if (S.trainer) { await say('Impossible de fuir un combat de dresseur ! Un peu de courage !', 900); return menu(); }
  if (S.B.trapped(0) && !S.B.types(0).includes('Spectre')) { await say(`${UP(S.B.act(0).name)} est piégé : impossible de fuir !`, 800); return menu(); }
  S.fleeTries++;
  const a = S.B.stat(0, 'spe'), b = Math.max(1, S.B.stat(1, 'spe'));
  let ch = Math.min(1, (a * 128 / b + 30 * S.fleeTries) / 256); if (S.w.legend) ch *= 0.6;
  if (Math.random() < ch) { await say('Vous prenez la fuite !', 500); return end(); }
  await say('Impossible de fuir !', 450);
  const ev = S.B.resolve([{ type: 'pass' }, S.B.aiChoice(1)]); await play(ev); await afterTurn();
}
async function win() {
  const p = S.p, foe = S.wildMon, w = S.w;
  X.Sound.victory();
  await awardExp(foe); if (!S) return;
  const leveled = S.leveled || [];
  X.gainXp(p, 8 + Math.round(foe.level / 2)); S.cheer = 1.6; if (p.trainer.play) p.trainer.play('cheer');
  if (S.trainer) {
    const tr = S.trainer; npcAnim('hit');
    await say(`Tu as battu ${tr.title ? tr.title + ' ' : ''}${tr.name} !`, 700);
    if (tr.lose) for (const l of [].concat(tr.lose)) { if (tr.onLine) tr.onLine(l); await say(`${tr.name} : « ${l} »`, 1100); }
    if (tr.prize) { p.money += tr.prize; X.Sound.coins && X.Sound.coins(); await say(`Tu remportes ${tr.prize.toLocaleString('fr-FR')} ₽ !`, 800); }
    S.result = true;
  } else {
    if (w.legend) { if (w.isl.legend) p.legendsToday.add(w.isl.id); } else scheduleRespawn(w.isl, X.cur);
    captureDone(w);
  }
  for (const m of leveled) await evolveAfterLevel(m);
  end();
}
async function lose() {
  const p = S.p; X.Sound.jingle('lose');
  if (S.trainer && S.trainer.win) await say(`${S.trainer.name} : « ${S.trainer.win} »`, 1000);
  if (S.trainer && S.trainer.noWhiteout) { S.result = false; end(); healAll(p); return; }
  await say(`${p.cfg.pseudo} n'a plus de Pokémon en forme !`, 800);
  await say(`${p.cfg.pseudo} se précipite ${X.healPlaceName ? X.healPlaceName() : 'au Centre Pokémon du port'}…`, 900);
  S.result = false;
  end(); healAll(p); X.whiteout();
}
function end(restore = true) {
  if (!S) return;
  const w0 = S.w;
  try { const B = S.B; if (B && B.used) for (const [m, how] of B.used) if (how === 'consumed' && B.sides[0].mons.includes(m)) m.item = null; } catch (e) { /* objets consommés : rien de grave */ }
  try { endInner(restore); } catch (e) { console.error('Fin de combat', e); }
  finally {
    if (restore && w0 && !w0.gone && w0.state === 'encounter') { w0.state = 'idle'; w0.shrink = 1; w0.flash = 0; }   // jamais de Pokémon bloqué « en combat » (il redevient affrontable)
    if (S) { const r = S.resolve; S = null; r && setTimeout(() => r(false), 0); } $('battle').classList.add('hidden'); document.body.classList.remove('in-battle'); camera.clearViewOffset(); X.onEnd(); }
}
function endInner(restore) {
  const w = S.w; removeOwn(); restoreArena();
  if (w.aura && w.ring2) { scene.remove(w.aura, w.ring2); w.aura.material.dispose(); w.ring2.geometry.dispose(); w.ring2.material.dispose(); w.aura = w.ring2 = null; }   // (aura du Pokémon fétiche d'un dresseur : celle des légendaires/shiny sauvages leur appartient)
  if (w.fake) { scene.remove(w.sprite, w.shadow); w.sprite.material.dispose(); w.shadow.geometry.dispose(); w.gone = true; }
  if (S.trainer && S.trainer.npc && S.npcHome) S.trainer.npc.group.position.copy(S.npcHome);
  if (S.trainer && S.trainer.npc2 && S.npc2Home) S.trainer.npc2.group.position.copy(S.npc2Home);
  if (S.p0 && !freeSpot(S.p.island, S.p.tpos.x, S.p.tpos.z)) S.p.tpos.copy(S.p0);   // jamais coincé après un combat
  const resolveFn = S.resolve, result = !!S.result;
  setTimeout(() => resolveFn && resolveFn(result), 0);
  if (S.wTexF) { if (!w.gone) w.sprite.material.map = S.wTexN; S.wTexF.dispose(); } if (S.rings) for (const r of S.rings) { scene.remove(r); r.geometry.dispose(); r.material.dispose(); }
  if (S.p.trainer) { S.p.trainer.group.visible = true; if (S.p.trainer.label) S.p.trainer.label.visible = true; } camera.clearViewOffset();
  if (restore && !w.gone) { w.state = 'idle'; w.shrink = 1; w.flash = 0; w.calmUntil = G.time + 30; }
  $('battle').classList.add('hidden'); document.body.classList.remove('in-battle');
  S = null; X.onEnd(); X.saveGame(); X.updateHUD(true);
}
export function battleKey(e) {
  if (!S) return false;
  const ok = e.code === 'Space' || e.code === 'Enter';
  if (S.busy) { if ((ok || e.code === 'KeyE') && !e.repeat) S.skip = true; return true; }   // E passe aussi le message en cours, comme dans les dialogues
  // touche gardée enfoncée, ou appui fait pour passer le dernier message : ça ne lance pas une attaque sans qu'on l'ait choisie
  if (ok && (e.repeat || performance.now() - (S.menuAt || 0) < 500)) return true;
  if (S.tab === 'fight' && S.B) {
    const n = S.B.act(0).moves.length;
    const mv = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -2, ArrowDown: 2, KeyA: -1, KeyD: 1, KeyW: -2, KeyS: 2 }[e.code];
    if (mv) { S.sel = (S.sel + mv + n * 4) % n; renderMenu(); return true; }
    const d = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Numpad1: 0, Numpad2: 1, Numpad3: 2, Numpad4: 3 }[e.code];
    if (d != null && d < n) { chooseMove(d); return true; }
    if (e.code === 'Enter' || e.code === 'Space') { chooseMove(S.sel); return true; }
  }
  if (S.tab === 'shift' && S.shift) { if (e.code === 'Escape') { if (S.shift.step === 'pick') { S.shift.step = 'ask'; $('bMsgTxt').textContent = `${S.trainer.name} va envoyer ${S.shift.nx.name}. Veux-tu changer de Pokémon ?`; renderMenu(); } else shiftDone(-1); } return true; }
  if (e.code === 'Escape') { if (S.tab === 'choice') return true; const home = S.B ? 'fight' : 'bag'; if (S.sub) S.sub = null; else if (S.tab !== home && !S.forced) S.tab = home; renderMenu(); return true; }
  return true;
}

/* =====================================================================
   APPRENDRE UNE CAPACITÉ (fenêtre « veut apprendre… »)
   ===================================================================== */
function moveInfo(id, cls = '') {
  const M = MOVES[id], c = typeColor(M.type), d = el('div', 'lm-move ' + cls); d.style.setProperty('--c', c);
  const ty = el('span', 'mv-type', M.type); ty.style.background = c;
  d.append(el('span', 'mv-ic', typeIcon(M.type)), el('span', 'lm-name', UP(M.name)), ty, el('span', 'lm-stats', `${CAT[M.cat]} · Puiss. ${M.pow && !M.fixed ? M.pow : '—'} · Préc. ${M.acc ? M.acc + '%' : '—'} · PP ${M.pp}`));
  if (M.desc) d.appendChild(el('span', 'lm-desc', M.desc));
  return d;
}
export function askLearn(m, id) {
  return new Promise(resolve => {
    if (!MOVES[id] || m.moves.some(x => x.id === id)) return resolve(false);
    const box = $('learnBox'), card = $('learnCard'), nm = UP(m.name), mvn = UP(MOVES[id].name);
    const done = (txt, ok) => { card.innerHTML = ''; card.append(artImg(m), el('p', 'lm-q', txt)); const b = el('button', 'btn btn-primary btn-big', 'OK'); b.addEventListener('click', () => { box.classList.add('hidden'); X.saveGame(); resolve(ok); }); card.appendChild(b); if (ok) X.Sound.levelUp(); };
    const ask = () => {
      card.innerHTML = '';
      card.append(artImg(m), el('div', 'lm-kicker', 'Nouvelle capacité'), el('p', 'lm-q', `${nm} veut apprendre ${mvn} !`), moveInfo(id, 'new'));
      if (m.moves.length < 4) {
        const row = el('div', 'lm-btns'), yes = el('button', 'btn btn-primary btn-big', '✔ Oui, apprendre'), no = el('button', 'btn btn-big', '✖ Non');
        yes.addEventListener('click', () => { m.moves.push({ id, pp: MOVES[id].pp }); done(`${nm} a appris ${mvn} !`, true); });
        no.addEventListener('click', () => done(`${nm} n'a pas appris ${mvn}.`, false));
        row.append(yes, no); card.appendChild(row);
      } else {
        card.appendChild(el('p', 'lm-sub', `Mais ${nm} connaît déjà 4 capacités. Choisis celle à oublier pour apprendre ${mvn} :`));
        const list = el('div', 'lm-list');
        m.moves.forEach((x, k) => { const b = moveInfo(x.id, 'old'); b.classList.add('pick'); b.addEventListener('click', () => { const old = UP(MOVES[x.id].name); m.moves[k] = { id, pp: MOVES[id].pp }; done(`1, 2 et… Tadaaa ! ${nm} a oublié ${old} et a appris ${mvn} !`, true); }); list.appendChild(b); });
        card.appendChild(list);
        const no = el('button', 'btn btn-big', `Ne pas apprendre ${mvn}`); no.addEventListener('click', () => done(`${nm} n'a pas appris ${mvn}.`, false)); card.appendChild(no);
      }
    };
    ask(); box.classList.remove('hidden'); X.Sound.blip();
  });
}
/** capacités que ce Pokémon a déjà pu apprendre (niveau ≤ le sien) et qu'il ne connaît plus */
export function relearnable(m) {
  const sp = DEX[m.dex]; if (!sp) return [];
  const ids = []; for (const [l, id] of sp.learn) if (l <= m.level && MOVES[id] && !ids.includes(id) && !m.moves.some(x => x.id === id)) ids.push(id);
  return ids;
}
/** Maîtresse des Capacités : on choisit un Pokémon de l'équipe, puis la capacité à réapprendre */
export function openRelearn() {
  return new Promise(resolve => {
    const p = X.cur(); prepPlayer(p); const team = teamOf(p);
    const box = $('learnBox'), card = $('learnCard');
    const close = () => { box.classList.add('hidden'); X.saveGame(); resolve(); };
    const pickMon = () => {
      card.innerHTML = '';
      card.append(el('div', 'lm-kicker', '📖 Maîtresse des Capacités'), el('p', 'lm-q', 'Quel Pokémon doit se souvenir d’une capacité ?'));
      const list = el('div', 'rl-mons');
      if (!team.length) list.appendChild(el('p', 'lm-sub', 'Tu n’as aucun Pokémon dans ton équipe.'));
      for (const m of team) {
        const n = relearnable(m).length, b = el('button', 'rl-mon' + (n ? '' : ' off'));
        b.append(artImg(m, 'rl-art'), el('b', '', UP(m.name)), el('small', '', `Niv. ${m.level} · ${n ? n + (n > 1 ? ' capacités' : ' capacité') : 'rien à réapprendre'}`));
        if (n) b.addEventListener('click', () => { X.Sound.blip(); pickMove(m); }); else b.disabled = true;
        list.appendChild(b);
      }
      card.appendChild(list);
      const q = el('button', 'btn btn-big', 'Au revoir !'); q.addEventListener('click', close); card.appendChild(q);
    };
    const pickMove = m => {
      card.innerHTML = '';
      card.append(artImg(m), el('div', 'lm-kicker', `${UP(m.name)} · Niv. ${m.level}`), el('p', 'lm-q', 'Quelle capacité doit-il réapprendre ?'));
      const cur = el('p', 'lm-sub', 'Il connaît : ' + m.moves.map(x => MOVES[x.id] ? UP(MOVES[x.id].name) : x.id).join(' · ')); card.appendChild(cur);
      const list = el('div', 'lm-list rl-moves');
      for (const id of relearnable(m)) {
        const b = moveInfo(id, 'old'); b.classList.add('pick');
        b.addEventListener('click', async () => { await askLearn(m, id); box.classList.remove('hidden'); relearnable(m).length ? pickMove(m) : pickMon(); });
        list.appendChild(b);
      }
      card.appendChild(list);
      const back = el('button', 'btn btn-big', '← Autre Pokémon'); back.addEventListener('click', pickMon); card.appendChild(back);
    };
    pickMon(); box.classList.remove('hidden'); X.Sound.blip();
  });
}
function artImg(m, cls = 'lm-art') { const im = el('img', cls); im.src = monArt(m.dex, m.shiny); im.onerror = () => { im.onerror = null; im.src = monImg(m.dex, m.shiny); }; return im; }

/* =====================================================================
   ÉVOLUTION
   ===================================================================== */
/** Après une montée de niveau : évolue s'il le peut. Plusieurs évolutions possibles en même temps → le joueur choisit. */
export async function evolveAfterLevel(m) {
  const list = evolutionsFor(m, { hour: G.hour });
  if (!list.length || m.evoCancel === m.level) return false;
  const e = list.length > 1 ? await pickEvolution(m, list) : list[0];
  if (!e) { m.evoCancel = m.level; return false; }
  return evolveFlow(m, e);
}
/** Écran de choix : « Insécateur peut évoluer ! En quoi ? » — un bouton par évolution, et « Pas maintenant » */
export function pickEvolution(m, list) {
  return new Promise(resolve => {
    const box = $('evoBox'), old = $('evoOld'), nw = $('evoNew'), txt = $('evoTxt'), btns = $('evoBtns');
    const t0 = ((DEX[m.dex] && DEX[m.dex].types) || ['Normal'])[0], c = typeColor(t0);
    box.style.setProperty('--evo-c', c); box.style.setProperty('--evo-c2', c);
    box.className = 'ov evo intro'; box.classList.remove('hidden');
    const fx = box.querySelector('canvas.evo-fx'); if (fx) fx.getContext('2d').clearRect(0, 0, fx.width, fx.height);
    old.src = monArt(m.dex, m.shiny); old.style.opacity = 1; old.style.transform = ''; nw.style.opacity = 0;
    txt.textContent = `${UP(m.name)} peut évoluer ! En quoi veux-tu le faire évoluer ?`; txt.classList.remove('evo-txt-in'); void txt.offsetWidth; txt.classList.add('evo-txt-in');
    btns.innerHTML = ''; btns.style.flexWrap = 'wrap';
    const done = e => { btns.innerHTML = ''; btns.style.flexWrap = ''; if (!e) box.classList.add('hidden'); resolve(e); };
    for (const e of list) {
      const b = el('button', 'btn btn-big btn-primary'); b.style.cssText = 'display:inline-flex;align-items:center;gap:8px';
      const im = el('img'); im.alt = ''; im.style.cssText = 'width:44px;height:44px;object-fit:contain'; im.src = monArt(e.to, m.shiny); im.onerror = () => { im.onerror = null; im.src = monImg(e.to, m.shiny); };
      b.append(im, document.createTextNode(DEX[e.to].name)); b.addEventListener('click', () => { X.Sound.blip(); done(e); }); btns.appendChild(b);
    }
    const no = el('button', 'btn btn-big', '✋ Pas maintenant'); no.addEventListener('click', () => done(null)); btns.appendChild(no);
    X.Sound.cry && X.Sound.cry(false);
  });
}
export function evolveFlow(m, e) {
  return new Promise(resolve => {
    const box = $('evoBox'), old = $('evoOld'), nw = $('evoNew'), txt = $('evoTxt'), btns = $('evoBtns'), stage = box.querySelector('.evo-stage');
    const sp = DEX[e.to], before = UP(m.name);
    const tOld = ((DEX[m.dex] && DEX[m.dex].types) || ['Normal'])[0], tNew = (sp.types || ['Normal'])[0];
    const c1 = typeColor(tOld), c2 = typeColor(tNew);
    box.style.setProperty('--evo-c', c1); box.style.setProperty('--evo-c2', c2);
    old.src = monArt(m.dex, m.shiny); nw.src = monArt(e.to, m.shiny);
    // décor : toile de particules, rayons de lumière, flash
    let cv = box.querySelector('canvas.evo-fx'); if (!cv) { cv = document.createElement('canvas'); cv.className = 'evo-fx'; box.prepend(cv); }
    if (!stage.querySelector('.evo-rays')) stage.prepend(el('div', 'evo-rays'));
    let flash = box.querySelector('.evo-flash'); if (!flash) { flash = el('div', 'evo-flash'); box.appendChild(flash); } flash.classList.remove('go');
    box.className = 'ov evo intro'; box.classList.remove('hidden'); btns.innerHTML = '';
    txt.textContent = `Quoi ? ${before} évolue !`; txt.classList.remove('evo-txt-in'); void txt.offsetWidth; txt.classList.add('evo-txt-in');
    old.style.opacity = 1; nw.style.opacity = 0; old.style.transform = nw.style.transform = '';
    X.Sound.cry(false);
    const song = X.Sound.evoSong ? X.Sound.evoSong(e.to, tNew) : null;
    let cancelled = false, phase = 'build', t0 = performance.now(), tEnd = 0, raf = 0, live = true, ph = 0, last = t0;
    const stop = el('button', 'btn btn-big', '✋ Arrêter l\'évolution'); stop.addEventListener('click', () => { cancelled = true; }); btns.appendChild(stop);
    const g = cv.getContext('2d'), dpr = Math.min(2, window.devicePixelRatio || 1);
    const rgb = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
    const C1 = rgb(c1), C2 = rgb(c2), GOLD = [255, 226, 140], WHITE = [255, 255, 255];
    const motes = [], spiral = [], burst = [], rings = [];
    const W = () => cv.width / dpr, Hh = () => cv.height / dpr;
    const resize = () => { const r = box.getBoundingClientRect(); cv.width = Math.max(1, r.width * dpr); cv.height = Math.max(1, r.height * dpr); };
    resize();
    for (let i = 0; i < 70; i++) motes.push({ x: Math.random() * W(), y: Math.random() * Hh(), r: 0.8 + Math.random() * 2.4, v: 8 + Math.random() * 22, ph: Math.random() * 7, c: Math.random() < 0.5 ? C1 : WHITE });
    const center = () => { const a = stage.getBoundingClientRect(), b = box.getBoundingClientRect(); return [a.left - b.left + a.width / 2, a.top - b.top + a.height / 2, a.width / 2]; };
    let ringT = 0;
    const DUR = 8200;
    const step = now => {
      if (!live) return;
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      const t = now - t0, k = Math.min(1, t / DUR);
      if (cv.width !== Math.round(box.clientWidth * dpr)) resize();
      const [cx, cy, rad] = center();
      // --- les Pokémon ---
      if (phase === 'build') {
        if (t > 1300 && !box.classList.contains('running')) { box.classList.remove('intro'); box.classList.add('running'); }
        if (t > 1300) {
          const u = Math.min(1, (t - 1300) / (DUR - 1300 - 700)), freq = 0.45 + u * u * 4.6; ph += dt * freq * Math.PI * 2;
          let w = 0.5 + 0.5 * Math.cos(ph); if (t > DUR - 700) w = Math.max(0, w - (t - (DUR - 700)) / 700);
          const sq = t > DUR - 700 ? 1 - (t - (DUR - 700)) / 700 * 0.35 : 1;
          old.style.opacity = w; nw.style.opacity = 1 - w;
          old.style.transform = `scale(${(0.82 + 0.18 * w) * sq})`; nw.style.transform = `scale(${(0.82 + 0.18 * (1 - w)) * sq})`;
          song && song.setIntensity(u);
        } else { const s = 1 + Math.sin(t / 260) * 0.03; old.style.transform = `scale(${s})`; }
        // des lumières qui tournent en spirale vers le Pokémon
        if (t > 1000) { const n = Math.random() < 0.2 + k * 1.6 ? (k > 0.6 ? 3 : 1) : 0; for (let i = 0; i < n; i++) spiral.push({ a: Math.random() * Math.PI * 2, d: rad * (1.6 + Math.random() * 1.4), s: 0.6 + Math.random() * 0.8, c: Math.random() < 0.35 ? GOLD : Math.random() < 0.5 ? C1 : WHITE, r: 1.5 + Math.random() * 2.5 }); }
        ringT += dt; if (t > 1300 && ringT > 1.4 - k * 0.9) { ringT = 0; rings.push({ r: rad * 0.4, a: 0.55, c: C1, v: 160 }); }
        if (cancelled) {
          phase = 'cancel'; box.classList.remove('running', 'intro'); old.style.opacity = 1; nw.style.opacity = 0; old.style.transform = ''; nw.style.transform = '';
          txt.textContent = `Hein ? ${before} n'a pas évolué !`; m.evoCancel = m.level; song && song.sad(); spiral.length = 0; finish(false);
        } else if (t >= DUR) {
          phase = 'done'; tEnd = now; box.classList.remove('running', 'intro'); box.classList.add('done');
          flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
          old.style.opacity = 0; nw.style.opacity = 1; spiral.length = 0;
          for (let i = 0; i < 140; i++) { const a = Math.random() * Math.PI * 2, v = 90 + Math.random() * 420; burst.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, life: 1.6 + Math.random() * 2.2, max: 0, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 8, petal: Math.random() < 0.55, r: 3 + Math.random() * 5, c: [C2, WHITE, GOLD, C2][i % 4] }); burst[burst.length - 1].max = burst[burst.length - 1].life; }
          for (let i = 0; i < 3; i++) rings.push({ r: rad * 0.5, a: 0.9 - i * 0.2, c: i ? C2 : WHITE, v: 380 - i * 90 });
          X.Sound.evolve && !song && X.Sound.evolve(); song && song.finale();
          const learn = evolve(m, e.to); m.evoCancel = null; X.onEvolved && X.onEvolved(m);
          txt.textContent = `Félicitations ! Ton ${before} a évolué en ${UP(sp.name)} !`; txt.classList.remove('evo-txt-in'); void txt.offsetWidth; txt.classList.add('evo-txt-in');
          finish(true, learn);
        }
      } else if (phase === 'done') {
        const u = Math.min(1, (now - tEnd) / 900), ease = 1 + 0.28 * Math.sin(u * Math.PI) * (1 - u) - 0.0;   // apparition avec un léger rebond
        nw.style.transform = `translateY(${Math.sin((now - tEnd) / 900) * 7}px) scale(${(0.7 + 0.3 * (1 - Math.pow(1 - u, 3))) * ease})`;
        if (Math.random() < 0.12) burst.push({ x: cx + (Math.random() - 0.5) * rad * 2, y: cy + rad * 0.9, vx: (Math.random() - 0.5) * 20, vy: -30 - Math.random() * 40, life: 3, max: 3, rot: 0, vr: 1, petal: true, r: 2.5 + Math.random() * 3, c: Math.random() < 0.5 ? C2 : GOLD });
      }
      // --- la toile ---
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W(), Hh()); g.globalCompositeOperation = 'lighter';
      const dot = (x, y, r, c, a) => { const gr = g.createRadialGradient(x, y, 0, x, y, r * 3); gr.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},${a})`); gr.addColorStop(0.35, `rgba(${c[0]},${c[1]},${c[2]},${a * 0.35})`); gr.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`); g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 3, 0, Math.PI * 2); g.fill(); };
      for (const q of motes) { q.y -= q.v * dt; q.x += Math.sin(now / 1400 + q.ph) * 0.3; if (q.y < -10) { q.y = Hh() + 10; q.x = Math.random() * W(); q.c = phase === 'done' ? (Math.random() < 0.5 ? C2 : WHITE) : q.c; } dot(q.x, q.y, q.r, q.c, 0.35 + 0.3 * Math.sin(now / 500 + q.ph)); }
      for (let i = spiral.length - 1; i >= 0; i--) { const q = spiral[i]; q.d -= (60 + 260 * k) * q.s * dt; q.a += (1.2 + 3 * k) * dt * (rad / Math.max(20, q.d)); if (q.d < rad * 0.12) { spiral.splice(i, 1); continue; } dot(cx + Math.cos(q.a) * q.d, cy + Math.sin(q.a) * q.d * 0.85, q.r, q.c, Math.min(1, (q.d / rad - 0.12) * 1.2) * 0.9); }
      for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; q.r += q.v * dt; q.a -= dt * 0.45; if (q.a <= 0) { rings.splice(i, 1); continue; } g.strokeStyle = `rgba(${q.c[0]},${q.c[1]},${q.c[2]},${q.a})`; g.lineWidth = 2.5; g.beginPath(); g.arc(cx, cy, q.r, 0, Math.PI * 2); g.stroke(); }
      g.globalCompositeOperation = 'source-over';
      for (let i = burst.length - 1; i >= 0; i--) {
        const q = burst[i]; q.life -= dt; if (q.life <= 0) { burst.splice(i, 1); continue; }
        q.vx *= 1 - dt * 1.4; q.vy = q.vy * (1 - dt * 1.4) + 30 * dt; q.x += q.vx * dt + Math.sin(now / 400 + i) * 0.4; q.y += q.vy * dt; q.rot += q.vr * dt;
        const a = Math.min(1, q.life / q.max * 2.2); g.save(); g.translate(q.x, q.y); g.rotate(q.rot); g.fillStyle = `rgba(${q.c[0]},${q.c[1]},${q.c[2]},${a})`;
        if (q.petal) { g.beginPath(); g.ellipse(0, 0, q.r * 1.5, q.r * 0.6, 0, 0, Math.PI * 2); g.fill(); }
        else { g.beginPath(); for (let j = 0; j < 8; j++) { const rr = j % 2 ? q.r * 0.4 : q.r * 1.3, aa = j * Math.PI / 4; g.lineTo(Math.cos(aa) * rr, Math.sin(aa) * rr); } g.closePath(); g.fill(); }
        g.restore();
      }
      raf = requestAnimationFrame(step);
    };
    const finish = (ok, learn = []) => {
      btns.innerHTML = ''; const b = el('button', 'btn btn-primary btn-big', 'Continuer');
      b.addEventListener('click', async () => { live = false; cancelAnimationFrame(raf); song && song.stop(1.6); box.classList.add('hidden'); nw.style.transform = old.style.transform = ''; for (const id of learn) await askLearn(m, id); X.saveGame(); resolve(ok); }); btns.appendChild(b);
    };
    raf = requestAnimationFrame(step);
  });
}

/* =====================================================================
   PETITE ÉQUIPE DANS LE HUD
   ===================================================================== */
let hudKey = '';
export function renderHudTeam(p) {
  let box = $('hudTeam'); if (!box) { const ic = $('infoCard'); if (!ic) return; box = el('div', 'hud-team'); box.id = 'hudTeam'; ic.appendChild(box); box.addEventListener('click', () => openTeam()); box.title = 'Mon équipe (P)'; }
  prepPlayer(p);
  const team = teamOf(p), key = team.map(m => `${m.dex}${m.shiny ? 's' : ''}:${m.level}:${m.hp}`).join('|');
  if (key === hudKey && box.childElementCount) return; hudKey = key;
  box.innerHTML = '';
  for (let i = 0; i < 6; i++) {
    const m = team[i], d = el('span', 'ht' + (m ? '' : ' empty') + (m && m.hp <= 0 ? ' ko' : ''));
    if (m) { const im = el('img'); im.src = monImg(m.dex, m.shiny); im.onerror = () => { im.onerror = null; im.src = monArt(m.dex, m.shiny); }; const r = m.hp / maxHp(m), bar = el('b'), f = el('i', hpClass(r)); f.style.width = r * 100 + '%'; bar.appendChild(f); d.append(im, bar); d.title = `${m.name} · Niv. ${m.level} · ${m.hp}/${maxHp(m)} PV`; }
    box.appendChild(d);
  }
}

/* =====================================================================
   ÉCRAN ÉQUIPE
   ===================================================================== */
let tmSel = null;
const tmFinder = createFinder({ id: 'equipe', sorts: ['level', 'recent', 'old', 'dex', 'name', 'power'], def: 'level', onChange: () => renderTeam(),
  onEnter: m => { tmSel = m; renderTeam(); const d = $('tmDetail'); if (d) d.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } });
export function openTeam() {
  const p = X.cur(); prepPlayer(p);
  if (!$('teamModal').classList.contains('hidden')) { X.closeModal('teamModal'); return; }
  const t = teamOf(p); if (!tmSel || !p.mons.includes(tmSel)) tmSel = t[0] || p.mons[p.mons.length - 1] || null;
  renderTeam(); X.openModal('teamModal');
}
function statBars(m) {
  const s = calcStats(m), box = el('div', 'tm-stats'), names = { pv: 'PV', atk: 'Attaque', def: 'Défense', spa: 'Atq. Spé.', spd: 'Déf. Spé.', spe: 'Vitesse' };
  for (const k in names) { const v = s[k], r = el('div', 'st'); const bar = el('span', 'sb'); const f = el('i'); f.style.width = Math.min(100, v / (m.level * 2.2 + 30) * 100) + '%'; bar.appendChild(f); r.append(el('span', 'sn', names[k]), el('b', '', k === 'pv' ? `${m.hp}/${v}` : v), bar); box.appendChild(r); }
  return box;
}
/* ---------- glisser-déposer à la souris (ou au doigt) dans l'écran Équipe ----------
   · un Pokémon de l'équipe glissé sur une autre place : il change de place (les autres se décalent) ;
   · un Pokémon de la collection glissé sur une place : il rejoint l'équipe (sur une place prise, il échange avec celui qui y était) ;
   · un Pokémon de l'équipe glissé dans la collection : il quitte l'équipe. */
let tmDrag = null, tmJustDragged = false;
function tmDraggable(node, info) {
  node.classList.add('tm-drag');
  node.addEventListener('pointerdown', e => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    tmDrag = { info, node, x0: e.clientX, y0: e.clientY, on: false, over: null };
  });
}
function tmDropTarget(x, y) {
  const t = document.elementFromPoint(x, y); if (!t) return null;
  return t.closest('#tmTeam .tm-slot') || t.closest('#tmColl, .tm-coll-title');
}
function tmDropApply(info, target) {
  const p = X.cur(), m = info.m; let msg = null;
  if (target.closest('#tmTeam')) {
    const j = +target.dataset.slot;
    if (info.kind === 'team') {
      const i = p.team.indexOf(m.uid); if (i < 0) return;
      const to = Math.min(j, p.team.length - 1); if (to === i) return;
      p.team.splice(i, 1); p.team.splice(to, 0, m.uid);
      msg = to === 0 ? `⭐ ${m.name} passe en tête de l'équipe !` : `${m.name} passe à la place ${to + 1}.`;
    } else {
      if (j < p.team.length) { const old = p.mons.find(x => x.uid === p.team[j]); p.team[j] = m.uid; msg = `${m.name} prend la place de ${old ? old.name : '?'}, qui retourne dans la collection.`; }
      else if (p.team.length < 6) { p.team.push(m.uid); msg = `${m.name} rejoint l'équipe !`; }
      else return;
    }
  } else if (info.kind === 'team') msg = toggleTeam(p, m);
  else return;
  tmSel = m; X.Sound.blip && X.Sound.blip(); if (msg) X.toast(msg);
  renderTeam(); X.updateHUD(true); X.saveGame();
}
function tmDragEnd() {
  const d = tmDrag; tmDrag = null; if (!d) return;
  if (d.ghost) d.ghost.remove(); d.node.classList.remove('dragging'); document.body.classList.remove('tm-dragging');
  if (d.over) d.over.classList.remove('drop-on');
  return d;
}
addEventListener('pointermove', e => {
  const d = tmDrag; if (!d) return;
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6) return;
    d.on = true; const r = d.node.getBoundingClientRect();
    d.dx = d.x0 - r.left; d.dy = d.y0 - r.top;
    d.ghost = d.node.cloneNode(true); d.ghost.classList.add('tm-ghost'); d.ghost.style.width = r.width + 'px'; d.ghost.style.height = r.height + 'px';
    document.body.appendChild(d.ghost); d.node.classList.add('dragging'); document.body.classList.add('tm-dragging');
  }
  d.ghost.style.left = (e.clientX - d.dx) + 'px'; d.ghost.style.top = (e.clientY - d.dy) + 'px';
  const t = tmDropTarget(e.clientX, e.clientY), ok = t && !(t.closest('#tmColl, .tm-coll-title') && d.info.kind === 'coll');
  const over = ok ? (t.closest('.tm-coll-title') ? $('tmColl') : t) : null;
  if (over !== d.over) { if (d.over) d.over.classList.remove('drop-on'); d.over = over; if (over) over.classList.add('drop-on'); }
});
addEventListener('pointerup', e => {
  const d = tmDragEnd(); if (!d || !d.on) return;
  tmJustDragged = true; setTimeout(() => { tmJustDragged = false; }, 0);   // pas de « clic » à la fin d'un glisser
  const t = tmDropTarget(e.clientX, e.clientY); if (t) tmDropApply(d.info, t);
});
addEventListener('pointercancel', () => { tmDragEnd(); });
function renderTeam() {
  const p = X.cur(), team = teamOf(p), tb = $('tmTeam'); tb.innerHTML = '';
  $('tmSub').textContent = `${team.length} / 6 Pokémon · ${p.mons.length} dans ta collection`;
  for (let i = 0; i < 6; i++) {
    const m = team[i];
    if (!m) { const e = el('div', 'tm-slot empty', 'Emplacement libre — glisse ici un Pokémon de ta collection'); e.dataset.slot = i; tb.appendChild(e); continue; }
    const r = m.hp / maxHp(m), xp = expProgress(m), d = el('div', 'tm-slot' + (m === tmSel ? ' sel' : '') + (m.hp <= 0 ? ' ko' : '') + (m.shiny ? ' shiny' : ''));
    const im = el('img'); im.src = monImg(m.dex, m.shiny); im.onerror = () => { im.onerror = null; im.src = monArt(m.dex, m.shiny); };
    const g = GENDER[m.gender] || GENDER.N;
    const top = el('div', 'ts-top'); top.append(el('b', '', (m.fav ? '❤️ ' : '') + m.name), el('span', 'b-gender ' + g[1], g[0]), el('span', 'ts-lv', `Niv. ${m.level}`));
    const hb = el('div', 'ts-bar'); const hf = el('i', hpClass(r)); hf.style.width = r * 100 + '%'; hb.appendChild(hf);
    const xb = el('div', 'ts-bar xp'); const xf = el('i'); xf.style.width = xp.ratio * 100 + '%'; xb.appendChild(xf);
    const info = el('div', 'ts-info'); info.append(top, hb, el('span', 'ts-hp', m.hp <= 0 ? 'K.O.' : `${m.hp} / ${maxHp(m)} PV${m.status ? ' · ' + STATUS_NAME[m.status] : ''}`), xb);
    d.append(el('span', 'ts-n', i + 1), im, info);
    d.dataset.slot = i; d.title = 'Glisse-le pour changer sa place dans l’équipe';
    d.addEventListener('click', () => { if (tmJustDragged) return; tmSel = m; renderTeam(); });
    tmDraggable(d, { kind: 'team', m });
    tb.appendChild(d);
  }
  renderTeamDetail();
  // collection : la barre de recherche (au-dessus de la grille, jamais redessinée pendant qu'on tape), puis les cartes
  const coll = $('tmColl'); coll.innerHTML = '';
  if (!tmFinder.bar.isConnected) coll.before(tmFinder.bar);
  const all = p.mons.filter(m => !inTeam(p, m)), rest = tmFinder.apply(all);
  $('tmCollTitle').textContent = `📦 Collection (${all.length}) — clique pour voir, glisse un Pokémon sur une place de l'équipe (ou « + »), 📌 pour l'épingler en tête`;
  if (!all.length) coll.appendChild(el('p', 'empty', 'Tous tes Pokémon sont dans ton équipe. Capture-en d\'autres sur les îles !'));
  else if (!rest.length) coll.appendChild(tmFinder.emptyNote());
  for (const m of rest) {
    const d = el('div', 'tc' + (m === tmSel ? ' sel' : '') + (m.shiny ? ' shiny' : ''));
    const im = el('img'); im.src = monImg(m.dex, m.shiny); im.loading = 'lazy'; im.onerror = () => { im.onerror = null; im.src = monArt(m.dex, m.shiny); };
    const add = el('button', 'tc-add', '+'); add.title = "Ajouter à l'équipe"; add.disabled = p.team.length >= 6;
    add.addEventListener('click', ev => { ev.stopPropagation(); X.toast(toggleTeam(p, m)); tmSel = m; renderTeam(); X.updateHUD(true); X.saveGame(); });
    const pin = pinButton(m, 'tc-pin', on => { X.Sound.blip && X.Sound.blip(); X.toast(on ? `📌 ${m.name} est épinglé en tête de ta collection.` : `${m.name} n’est plus épinglé.`); X.saveGame(); renderTeam(); });
    if (m.pin) d.classList.add('pinned');
    d.append(im, el('b', '', (m.fav ? '❤️ ' : '') + m.name), el('span', '', `Niv. ${m.level}`), add, pin);
    d.addEventListener('click', () => { if (tmJustDragged) return; tmSel = m; renderTeam(); });
    tmDraggable(d, { kind: 'coll', m });
    coll.appendChild(d);
  }
}
/** fiche du Pokémon : glisser une capacité sur une autre pour changer l'ordre (souris ou doigt) */
function mvDragStart(e, node, list, m) {
  if (e.button !== 0) return;
  e.preventDefault();
  const from = +node.dataset.k, x0 = e.clientX, y0 = e.clientY; let on = false, over = null;
  const clear = () => list.querySelectorAll('.drop-over').forEach(n => n.classList.remove('drop-over'));
  const move = ev => {
    if (!on && Math.hypot(ev.clientX - x0, ev.clientY - y0) < 6) return;
    on = true; node.classList.add('dragging'); node.style.transform = `translateY(${ev.clientY - y0}px)`;
    node.style.pointerEvents = 'none'; const t = document.elementFromPoint(ev.clientX, ev.clientY); node.style.pointerEvents = '';
    const tg = t && t.closest('.lm-move'); over = tg && tg !== node && list.contains(tg) ? tg : null;
    clear(); if (over) over.classList.add('drop-over');
  };
  const up = () => {
    window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
    node.classList.remove('dragging'); node.style.transform = ''; clear();
    if (!on || !over) return;
    const to = +over.dataset.k; if (Number.isNaN(to) || to === from) return;
    const [mv] = m.moves.splice(from, 1); m.moves.splice(to, 0, mv);
    X.Sound.blip(); X.saveGame(); renderTeamDetail();
  };
  window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
}
function renderTeamDetail() {
  const p = X.cur(), box = $('tmDetail'), m = tmSel; box.innerHTML = '';
  if (!m) { box.appendChild(el('p', 'empty', 'Capture des Pokémon sur les îles pour former ton équipe de 6 !')); return; }
  const sp = DEX[m.dex], g = GENDER[m.gender] || GENDER.N;
  const head = el('div', 'td-head'); head.appendChild(artImg(m, 'td-art'));
  const hi = el('div', 'td-hi'); const nm = el('h3', '', m.name); nm.appendChild(el('span', 'b-gender ' + g[1], ' ' + g[0]));
  // renommer : un petit crayon à côté du nom
  const ren = el('button', 'td-rename', '✏️ Renommer'); ren.title = 'Donner un surnom à ce Pokémon'; nm.appendChild(ren);
  // favori : protège le Pokémon contre la vente au comptoir de rachat
  const fav = el('button', 'td-rename td-fav' + (m.fav ? ' on' : ''), m.fav ? '❤️ Favori' : '🤍 Favori'); fav.title = m.fav ? 'En favori : il ne peut pas être vendu (clique pour l\'enlever)' : 'Mettre en favori : il ne pourra pas être vendu par erreur';
  fav.addEventListener('click', () => { m.fav = !m.fav; if (!m.fav) delete m.fav; X.Sound.blip(); X.toast(m.fav ? `❤️ ${m.name} est en favori : il ne peut plus être vendu.` : `${m.name} n'est plus en favori.`); X.saveGame(); renderTeam(); });
  nm.appendChild(fav);
  // épingler : le Pokémon passe en tête de la collection (et du sac), quel que soit le tri
  const pn = el('button', 'td-rename td-pin' + (m.pin ? ' on' : ''), m.pin ? '📌 Épinglé' : '📌 Épingler'); pn.title = m.pin ? 'Épinglé en tête de liste (clique pour le désépingler)' : 'Épingler en tête de la collection et du sac';
  pn.addEventListener('click', () => { const on = togglePin(m); X.Sound.blip(); X.toast(on ? `📌 ${m.name} est épinglé en tête de ta collection.` : `${m.name} n’est plus épinglé.`); X.saveGame(); renderTeam(); });
  nm.appendChild(pn);
  ren.addEventListener('click', () => {
    const f = el('div', 'td-renbox'), inp = el('input'); inp.maxLength = 12; inp.value = m.nick || ''; inp.placeholder = sp ? sp.name : m.name;
    const ok = el('button', 'btn small btn-primary', 'OK'), no = el('button', 'btn small', 'Annuler');
    const done = save => {
      if (save) {
        const v = inp.value.replace(/[<>{}]/g, '').trim().slice(0, 12);
        if (v && (!sp || v !== sp.name)) m.nick = v; else delete m.nick;
        m.name = m.nick || (sp ? sp.name : m.name);
        X.toast(m.nick ? `✏️ Ton Pokémon s'appelle maintenant ${m.name} !` : `✏️ ${m.name} a retrouvé son nom.`); X.saveGame(); X.updateHUD(true);
      }
      renderTeam();
    };
    ok.addEventListener('click', () => done(true)); no.addEventListener('click', () => done(false));
    inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') done(true); else if (e.key === 'Escape') done(false); });
    f.append(inp, ok, no); nm.replaceWith(f); inp.focus(); inp.select();
  });
  hi.appendChild(nm);
  hi.appendChild(el('div', 'muted', `N° ${String((sp && sp.num) || m.dex).padStart(3, '0')} · Niveau ${m.level} · capturé ${m.island ? 'à ' + m.island : ''}`));
  const types = el('div', 'td-types'); (sp ? sp.types : m.types).forEach(t => { const c = el('span', 'mv-type', `${typeIcon(t)} ${t}`); c.style.background = typeColor(t); types.appendChild(c); }); hi.appendChild(types);
  const tags = el('div', 'tags'); X.monTags(m, tags); hi.appendChild(tags);
  // talent : on choisit parmi ceux de l'espèce (✨ = talent caché)
  fixTalent(m);
  const tl = talentsOf(m.dex);
  if (tl.length) {
    const tb = el('div', 'td-talent'); tb.appendChild(el('span', 'tt-lbl', 'Talent :'));
    for (const id of tl) {
      const hid = isHiddenTalent(m.dex, id), b = el('button', 'tt-opt' + (m.ability === id ? ' on' : '') + (hid ? ' hid' : ''), (hid ? '✨ ' : '') + talentName(id));
      b.title = talentDesc(id) + (hid ? ' (talent caché)' : '');
      b.addEventListener('click', () => { if (m.ability === id) return; setTalent(m, id); X.Sound.blip(); X.toast(`✦ ${m.name} a maintenant le talent ${talentName(id)} !`); X.saveGame(); renderTeamDetail(); });
      tb.appendChild(b);
    }
    hi.appendChild(tb); hi.appendChild(el('div', 'tt-desc', talentDesc(m.ability)));
  }
  // objet tenu (mode stratégique) : on le donne depuis le sac, il y retourne quand on le retire
  {
    const hb = el('div', 'td-talent td-held'); hb.appendChild(el('span', 'tt-lbl', 'Objet tenu :'));
    const cur = m.item && ITEMS[m.item] ? ITEMS[m.item] : null;
    if (cur) {
      hb.appendChild(el('span', 'tt-opt on', `${cur.emoji} ${cur.name}`));
      const rm = el('button', 'tt-opt', '↩ Retirer'); rm.title = "Remettre l'objet dans le sac";
      rm.addEventListener('click', () => { p.items[m.item] = (p.items[m.item] || 0) + 1; X.toast(`🎒 ${cur.name} retourne dans le sac.`); m.item = null; X.Sound.blip(); X.saveGame(); renderTeamDetail(); });
      hb.appendChild(rm);
    } else hb.appendChild(el('span', 'muted', ' aucun '));
    const bag = Object.keys(p.items).filter(id => (p.items[id] || 0) > 0 && ITEMS[id] && ITEMS[id].held && HELD[id] && id !== m.item);
    for (const id of bag) {
      const b = el('button', 'tt-opt', `${ITEMS[id].emoji} ${ITEMS[id].name} ×${p.items[id]}`); b.title = 'Donner : ' + ITEMS[id].desc;
      b.addEventListener('click', () => { p.items[id]--; if (!p.items[id]) delete p.items[id]; if (m.item && ITEMS[m.item]) p.items[m.item] = (p.items[m.item] || 0) + 1; m.item = id; X.Sound.blip(); X.toast(`🎒 ${m.name} tient maintenant : ${ITEMS[id].name}`); X.saveGame(); renderTeamDetail(); });
      hb.appendChild(b);
    }
    hi.appendChild(hb);
    if (cur) hi.appendChild(el('div', 'tt-desc', cur.desc));
    else if (!bag.length) hi.appendChild(el('div', 'tt-desc', 'Achète des objets de combat (Restes, Orbe Vie…) dans une Boutique pour les faire tenir.'));
  }
  const xp = expProgress(m); const capNow = levelCap(X.cur && X.cur()); hi.appendChild(el('div', 'td-xp', m.level >= 100 ? 'Niveau maximum' : m.level >= capNow ? `Plafond atteint (Nv. ${capNow}) : bats le prochain Champion pour continuer à progresser` : `Exp. ${xp.cur} / ${xp.need} avant le niveau ${m.level + 1}` + (capNow < 100 ? ` · plafond Nv. ${capNow}` : '')));
  head.appendChild(hi); box.appendChild(head);
  const cols = el('div', 'td-cols');
  const left = el('div'); left.appendChild(el('h4', '', 'Statistiques')); left.appendChild(statBars(m)); cols.appendChild(left);
  const right = el('div'); right.appendChild(el('h4', '', 'Capacités'));
  // capacités : on les réordonne en les glissant à la souris (hors combat : les numéros de capacité servent pendant un combat)
  const canSort = !S && !document.body.classList.contains('in-battle') && m.moves.length > 1;
  if (canSort) right.appendChild(el('div', 'td-sort-hint', '✋ Glisse une capacité pour changer son ordre'));
  const mvs = el('div', 'td-moves' + (canSort ? ' sortable' : ''));
  m.moves.forEach((x, k) => {
    const d = moveInfo(x.id); d.querySelector('.lm-stats').textContent += ` · reste ${x.pp}`; mvs.appendChild(d);
    if (!canSort) return;
    d.dataset.k = k; d.prepend(el('span', 'td-grip', '⠿'));
    d.addEventListener('pointerdown', e => mvDragStart(e, d, mvs, m));
  });
  right.appendChild(mvs);
  const next = sp ? sp.learn.filter(([l, id]) => l > m.level && MOVES[id] && !m.moves.some(x => x.id === id)).slice(0, 4) : [];
  if (next.length) right.appendChild(el('div', 'td-next', 'Prochaines capacités : ' + next.map(([l, id]) => `Niv. ${l} ${MOVES[id].name}`).join(' · ')));
  cols.appendChild(right); box.appendChild(cols);
  // évolution
  const evo = el('div', 'td-evo');
  if (sp && sp.evo && sp.evo.length) {
    for (const e of sp.evo) {
      if (!DEX[e.to]) continue;
      if (e.gender && m.gender !== e.gender) continue;
      const row = el('div', 'te-row'); const im = el('img'); im.src = monImg(e.to, m.shiny); im.onerror = () => { im.onerror = null; im.src = monArt(e.to, m.shiny); };
      row.append(im, el('span', '', `Évolue en ${DEX[e.to].name} ${evoText(e, ITEMS)}`));
      if (e.item) {
        const n = p.items[e.item] || 0, b = el('button', 'btn small' + (n ? ' btn-primary' : ''), n ? `Utiliser (${n})` : 'Aucune pierre'); b.disabled = !n;
        b.addEventListener('click', async () => { p.items[e.item]--; if (!p.items[e.item]) delete p.items[e.item]; X.closeModal('teamModal'); const ok = await evolveFlow(m, e); if (!ok) p.items[e.item] = (p.items[e.item] || 0) + 1; X.saveGame(); X.updateHUD(true); openTeam(); });
        row.appendChild(b);
      } else if (evolutionsFor(m, { hour: G.hour }).includes(e)) {
        const b = el('button', 'btn small btn-primary', '✨ Faire évoluer'); b.addEventListener('click', async () => { X.closeModal('teamModal'); await evolveFlow(m, e); X.updateHUD(true); openTeam(); }); row.appendChild(b);
      }
      evo.appendChild(row);
    }
  } else evo.appendChild(el('span', 'muted', "Ce Pokémon n'évolue pas."));
  box.appendChild(evo);
  // actions
  const act = el('div', 'td-act');
  const t = el('button', 'btn' + (inTeam(p, m) ? '' : ' btn-primary'), inTeam(p, m) ? "Retirer de l'équipe" : "Ajouter à l'équipe");
  t.disabled = !inTeam(p, m) && p.team.length >= 6;
  t.addEventListener('click', () => { X.toast(toggleTeam(p, m)); renderTeam(); X.updateHUD(true); X.saveGame(); });
  act.appendChild(t);
  if (inTeam(p, m)) {
    const i = p.team.indexOf(m.uid);
    const up = el('button', 'btn', '▲ Monter'); up.disabled = i === 0; up.addEventListener('click', () => { [p.team[i - 1], p.team[i]] = [p.team[i], p.team[i - 1]]; renderTeam(); X.updateHUD(true); X.saveGame(); });
    const dn = el('button', 'btn', '▼ Descendre'); dn.disabled = i === p.team.length - 1; dn.addEventListener('click', () => { [p.team[i + 1], p.team[i]] = [p.team[i], p.team[i + 1]]; renderTeam(); X.updateHUD(true); X.saveGame(); });
    const lead = el('button', 'btn', '⭐ En tête'); lead.disabled = i === 0; lead.addEventListener('click', () => { p.team.splice(i, 1); p.team.unshift(m.uid); renderTeam(); X.updateHUD(true); X.saveGame(); });
    act.append(up, dn, lead);
  }
  // CT de pièges : réutilisables
  for (const id of Object.keys(p.items).filter(id => (p.items[id] || 0) > 0 && ITEMS[id] && ITEMS[id].ct)) {
    const mv = ITEMS[id].ct; if (m.moves.some(x => x.id === mv)) continue;
    const ok = ctCompatible(m, mv), b = el('button', 'btn small' + (ok ? ' btn-primary' : ''), ok ? `💿 Apprendre ${MOVES[mv].name}` : `💿 ${MOVES[mv].name} : incompatible`); b.disabled = !ok; b.title = ITEMS[id].desc;
    b.addEventListener('click', async () => { await askLearn(m, mv); renderTeamDetail(); });
    act.appendChild(b);
  }
  const heals = Object.keys(HEAL).filter(id => (p.items[id] || 0) > 0 && canHeal(m, id));
  const pick = el('div', 'actions');   // choix de la capacité (Huile, PP Plus)
  for (const id of heals) {
    const b = el('button', 'btn small', `${ITEMS[id].emoji} ${ITEMS[id].name} (${p.items[id]})`); b.title = ITEMS[id].desc;
    const use = k => { if (!(p.items[id] > 0)) return; p.items[id]--; if (!p.items[id]) delete p.items[id]; X.toast(applyHeal(m, id, k)); X.Sound.heal(); renderTeam(); X.updateHUD(true); X.saveGame(); };
    b.addEventListener('click', () => {
      if (!needsMove(id)) return use();
      pick.innerHTML = ''; pick.appendChild(el('span', 'muted', `${ITEMS[id].emoji} ${ITEMS[id].name} : quelle capacité ?`));
      m.moves.forEach((x, k) => { const mb = el('button', 'btn small btn-primary', `${(MOVES[x.id] || { name: '?' }).name} · PP ${x.pp}/${ppMax(x)}`); mb.disabled = !canMove(x, HEAL[id]); mb.addEventListener('click', () => use(k)); pick.appendChild(mb); });
    });
    act.appendChild(b);
  }
  box.appendChild(act); box.appendChild(pick);
}

/* =====================================================================
   POKÉDEX
   ===================================================================== */
let dexFilter = 'all', dexSel = null;
const dexNum = d => (DEX[d] && DEX[d].num) || d;   // formes régionales : rangées et numérotées comme l'espèce d'origine
const DEX_IDS = Object.keys(DEX).map(Number).sort((a, b) => dexNum(a) - dexNum(b) || a - b);
function habitat(dex) { return ISLANDS.filter(i => i.spawns.some(s => s.dex === dex) || i.legend.dex === dex || (i.legend.alt && i.legend.alt.dex === dex)).map(i => i.name); }
export function openDex() {
  const p = X.cur(); prepPlayer(p);
  if (!$('dexModal').classList.contains('hidden')) { X.closeModal('dexModal'); return; }
  renderDex(); X.openModal('dexModal');
}
function renderDex() {
  const p = X.cur(), seen = p.dexSeen, caught = p.dexCaught;
  $('dexSub').textContent = `Vus : ${[...seen].filter(d => DEX[d]).length} · Capturés : ${[...caught].filter(d => DEX[d]).length} / ${DEX_IDS.length}`;
  const f = $('dexFilters'); f.innerHTML = '';
  for (const [k, n] of [['all', 'Tous'], ['caught', 'Capturés'], ['seen', 'Vus'], ['missing', 'Manquants'], ['wild', 'Sur les îles']]) { const b = el('button', 'chip' + (dexFilter === k ? ' on' : ''), n); b.addEventListener('click', () => { dexFilter = k; renderDex(); }); f.appendChild(b); }
  const grid = $('dexGrid'); grid.innerHTML = '';
  for (const d of DEX_IDS) {
    const c = caught.has(d), s = seen.has(d) || c, h = habitat(d).length > 0;
    if ((dexFilter === 'caught' && !c) || (dexFilter === 'seen' && !s) || (dexFilter === 'missing' && c) || (dexFilter === 'wild' && !h)) continue;
    const cell = el('div', 'dx' + (c ? ' caught' : s ? ' seen' : ' unknown') + (dexSel === d ? ' sel' : ''));
    const im = el('img'); im.loading = 'lazy'; im.src = monImg(d, false); im.onerror = () => { im.onerror = null; im.src = monArt(d, false); };
    const n = p.mons.filter(m => m.dex === d).length;
    cell.append(el('span', 'dx-n', '#' + String(dexNum(d)).padStart(3, '0')), im, el('b', '', s ? DEX[d].name : '???'));
    if (c) cell.appendChild(el('span', 'dx-own', n ? `●×${n}` : '●'));
    cell.addEventListener('click', () => { dexSel = d; renderDex(); });
    grid.appendChild(cell);
  }
  renderDexDetail();
}
function renderDexDetail() {
  const p = X.cur(), box = $('dexDetail'); box.innerHTML = '';
  const d = dexSel; if (!d || !DEX[d]) { box.appendChild(el('p', 'empty', 'Clique sur un Pokémon pour voir sa fiche.')); return; }
  const sp = DEX[d], c = p.dexCaught.has(d), s = p.dexSeen.has(d) || c;
  const im = el('img', 'dd-art' + (s ? '' : ' sil')); im.src = monArt(d, false); box.appendChild(im);
  box.appendChild(el('h3', '', `#${String(dexNum(d)).padStart(3, '0')} ${s ? sp.name : '???'}`));
  if (!s) { box.appendChild(el('p', 'muted', 'Pokémon jamais rencontré.' + (habitat(d).length ? ` On le dit présent : ${habitat(d).join(', ')}.` : ''))); return; }
  const types = el('div', 'td-types'); sp.types.forEach(t => { const x = el('span', 'mv-type', `${typeIcon(t)} ${t}`); x.style.background = typeColor(t); types.appendChild(x); }); box.appendChild(types);
  const hab = habitat(d); box.appendChild(el('p', 'muted', hab.length ? `📍 ${hab.join(', ')}` : '📍 Obtenu par évolution'));
  box.appendChild(el('p', 'muted', c ? `✔ Capturé · tu en possèdes ${p.mons.filter(m => m.dex === d).length}` : '👁 Vu, pas encore capturé'));
  // stats de base
  const st = el('div', 'tm-stats'), N = { pv: 'PV', atk: 'Attaque', def: 'Défense', spa: 'Atq. Spé.', spd: 'Déf. Spé.', spe: 'Vitesse' };
  for (const k in N) { const r = el('div', 'st'), bar = el('span', 'sb'), f = el('i'); f.style.width = Math.min(100, sp.stats[k] / 160 * 100) + '%'; bar.appendChild(f); r.append(el('span', 'sn', N[k]), el('b', '', sp.stats[k]), bar); st.appendChild(r); }
  box.append(el('h4', '', 'Statistiques de base'), st);
  const tl = talentsOf(d);
  if (tl.length) { const tb = el('div', 'dd-talents'); for (const id of tl) { const r = el('div', 'ddt'); r.append(el('b', '', (isHiddenTalent(d, id) ? '✨ ' : '') + talentName(id) + (isHiddenTalent(d, id) ? ' (caché)' : '')), el('span', '', talentDesc(id))); tb.appendChild(r); } box.append(el('h4', '', 'Talents'), tb); }
  // famille
  let root = d; while (DEX[root] && DEX[root].from && DEX[DEX[root].from]) root = DEX[root].from;
  const fam = el('div', 'dd-fam'), walk = (x, txt) => {
    const k = el('div', 'df' + (x === d ? ' cur' : '')); const i2 = el('img'); i2.src = monImg(x, false); i2.onerror = () => { i2.onerror = null; i2.src = monArt(x, false); };
    if (!(p.dexSeen.has(x) || p.dexCaught.has(x))) i2.className = 'sil';
    k.append(el('small', '', txt || ''), i2, el('span', '', p.dexSeen.has(x) || p.dexCaught.has(x) ? DEX[x].name : '???')); k.addEventListener('click', () => { dexSel = x; renderDex(); }); fam.appendChild(k);
    for (const e of (DEX[x].evo || [])) if (DEX[e.to]) walk(e.to, '→ ' + evoText(e, ITEMS));
  };
  walk(root); box.append(el('h4', '', "Famille d'évolution"), fam);
  const lv = el('div', 'dd-learn'); sp.learn.filter(([, id]) => MOVES[id]).forEach(([l, id]) => { const r = el('span', 'dl'); const t = el('i'); t.style.background = typeColor(MOVES[id].type); r.append(el('b', '', l === 0 ? 'Évo' : `Niv. ${l}`), t, document.createTextNode(MOVES[id].name)); lv.appendChild(r); });
  box.append(el('h4', '', 'Capacités apprises'), lv);
}
