/* =====================================================================
   POKÉMON SAUVAGES & ANIMATION DE CAPTURE
   ===================================================================== */
import { THREE, scene, camera, G, TAU, clamp, lerp, mulberry32, glowTex, sparkTex, shadowTex, monTexture, urlTexture } from './core.js';
import { islandHeight, spotLocal } from './world.js';
import { floorAt } from './sol.js';
import { CFG, ISLANDS, BALLS } from './config.js';
import { Sound } from './audio.js';
import { rollSize, SIZE as SIZES } from './economy.js';
import { makeBall } from './balls3d.js';
import { inkSprite, liftSprite } from './style.js';
import { dust, shake } from './feel.js';
import { monSize, monHeight } from './combat.js';

export const wilds = [];
const SIZE = { s: 2.2, m: 3.2, l: 4.8, L: 8 };
const BIG_LEGENDS = { 249: 12, 382: 12, 145: 9, 144: 9, 146: 9, 491: 8, 488: 9, 379: 7 };
const shadowMat = new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false });
const shadowGeo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
const rand = Math.random;
const flies = m => m.types.includes('Vol') || m.types.includes('Spectre') || [488, 491, 151, 380, 381, 494].includes(m.dex);
const swims = m => m.types.includes('Eau') && !m.legend && !m.types.includes('Vol');

/* ---------- WiWiDex plus facile à compléter ----------
   les starters (toutes générations) sortent bien plus souvent, les espèces encore jamais attrapées sont favorisées,
   et une espèce déjà présente au même endroit est moins tirée : on ne voit pas toujours les mêmes */
const STARTER_DEX = new Set([1, 4, 7, 152, 155, 158, 252, 255, 258, 387, 390, 393, 495, 498, 501, 650, 653, 656, 722, 725, 728, 810, 813, 816, 906, 909, 912]);
let dexPlayer = null;   // joueur dont on regarde le WiWiDex (pour favoriser ce qu'il n'a pas encore)
const notCaught = dex => !!(dexPlayer && dexPlayer.dexCaught && !dexPlayer.dexCaught.has(dex));
function pickSpecies(isl) {
  const w = { c: 3, u: 2, r: 1.2 };
  const here = new Set(wilds.filter(x => x.isl === isl && !x.legend).map(x => x.mon.dex));
  const wt = m => Math.max(w[m.rarity] || 1, STARTER_DEX.has(m.dex) ? 2 : 0) * (notCaught(m.dex) ? 2 : 1) * (here.has(m.dex) ? 0.6 : 1);
  const tot = isl.spawns.reduce((s, m) => s + wt(m), 0);
  let r = rand() * tot; for (const m of isl.spawns) { r -= wt(m); if (r <= 0) return m; }
  return isl.spawns[0];
}
/** rayon du corps d'un Pokémon au sol, d'après sa taille visible */
const bodyR = w => Math.min(3.2, 0.35 + (w.size || 2) * (w.wide ?? 0.6) * 0.3);
/** touche un obstacle ? (arbres, rochers… en cercles ; maisons, clôtures… en boîtes) */
function hitsObstacle(isl, x, z, rr) {
  for (const c of isl.colliders || []) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + rr) ** 2) return true;
  for (const b of isl.boxes || []) if (x > b.x0 - rr && x < b.x1 + rr && z > b.z0 - rr && z < b.z1 + rr) return true;
  return false;
}
function findSpot(isl, water) {
  for (let k = 0; k < 80; k++) {
    const a = rand() * TAU, rr = Math.sqrt(rand()) * isl.lim, lx = Math.cos(a) * rr, lz = Math.sin(a) * rr, x = isl.x + lx, z = isl.z + lz, h = islandHeight(isl, x, z);
    if (water ? (h < -1.8 || h > 0.2) : (h < 1.6 || h > 40)) continue;
    if (hitsObstacle(isl, x, z, 1.5)) continue;
    if (wilds.some(w => w.isl === isl && (w.home.x - x) ** 2 + (w.home.z - z) ** 2 < 100)) continue;
    return new THREE.Vector3(x, h, z);
  }
  return null;
}
/* ---------- tempérament des Pokémon sauvages ----------
   · craintif (shy)   : s'enfuit si tu arrives en COURANT ; en marchant doucement tu peux l'approcher ;
   · curieux (curious) : vient te voir, s'arrête à quelques pas et te regarde ;
   · agressif (aggro)  : te repère, un « ! » s'affiche, puis il fonce sur toi et lance le combat.
     Il est plus lent que toi quand tu cours (Maj) : on peut toujours l'éviter.
   Le tempérament dépend de l'espèce (toujours le même pour une espèce) ; les Alpha sont toujours agressifs. */
const hash01 = n => { const h = Math.sin(n * 91.345 + 7.13) * 43758.5453; return h - Math.floor(h); };
function temperOf(spec, alpha) {
  if (alpha) return 'aggro';
  const t = spec.types || [], r = hash01(spec.dex || 0);
  if (t.some(x => ['Combat', 'Ténèbres', 'Dragon'].includes(x))) return r < 0.75 ? 'aggro' : 'calm';
  if (t.some(x => ['Poison', 'Insecte', 'Roche', 'Sol', 'Feu'].includes(x))) return r < 0.3 ? 'aggro' : r < 0.55 ? 'curious' : 'calm';
  if (t.some(x => ['Fée', 'Psy', 'Spectre'].includes(x))) return r < 0.6 ? 'shy' : 'calm';
  if (t.some(x => ['Électrik', 'Eau', 'Glace'].includes(x))) return r < 0.45 ? 'curious' : r < 0.7 ? 'shy' : 'calm';
  return r < 0.3 ? 'shy' : r < 0.6 ? 'curious' : 'calm';   // Normal, Plante, Vol…
}
/* bulle au-dessus de la tête (« ! », « ? », « … ») : une petite texture par signe, partagée */
const EMO = {};
function emoTex(ch, col) {
  const k = ch + col; if (EMO[k]) return EMO[k];
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.strokeStyle = '#2a2a3a'; g.lineWidth = 4;
  g.beginPath(); g.arc(32, 28, 22, 0, TAU); g.moveTo(24, 46); g.lineTo(32, 60); g.lineTo(38, 46); g.fill(); g.stroke();
  g.fillStyle = '#fff'; g.fillRect(25, 42, 12, 6);
  g.fillStyle = col; g.font = 'bold 34px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, 32, 30);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return EMO[k] = t;
}
function emote(w, ch, col = '#e23b3b', sec = 1.3) {
  if (!w.emo) { w.emo = new THREE.Sprite(new THREE.SpriteMaterial({ map: emoTex(ch, col), transparent: true, depthTest: false })); w.emo.renderOrder = 7; scene.add(w.emo); }
  else w.emo.material.map = emoTex(ch, col);
  w.emoT = sec; w.emoAge = 0;
}
export function makeWild(isl, spec, pos, legend) {
  const shiny = spec.shiny ?? (rand() < CFG.shinyChance), alpha = !legend && rand() < CFG.alphaChance;   // (spec.shiny : chromatique imposé, pour un Pokémon unique)
  const sizeClass = legend ? 'normal' : alpha ? (rand() < 0.5 ? 'grand' : 'geant') : rollSize();
  const level = spec.lv ? Math.round(lerp(spec.lv[0], spec.lv[1], rand())) + (alpha ? 3 : 0) : legend ? isl.levels[1] + 5 : Math.min(100, Math.round(lerp(isl.levels[0], isl.levels[1], rand())) + (alpha ? 12 : 0));
  const hReal = legend ? monHeight(spec.dex) : monHeight(spec.dex) * SIZES[sizeClass].scale * (alpha ? 1.15 : 1) * (0.98 + rand() * 0.04);
  const size = hReal / 0.8;   // estimation, corrigée dès que la silhouette de l'image est connue
  const tex = monTexture(spec.dex, shiny);
  const sprite = new THREE.Sprite(liftSprite(inkSprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.08 }))));
  sprite.scale.set(size, size, 1); sprite.renderOrder = 4; scene.add(sprite);
  const shadow = new THREE.Mesh(shadowGeo, shadowMat); shadow.scale.setScalar(size * 0.55); shadow.renderOrder = 3; scene.add(shadow);
  let aura = null;
  if (legend || shiny || alpha) { aura = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: spec.aura || (legend ? '#9fd8ff' : alpha ? '#ff3b3b' : '#ffe680'), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })); aura.scale.setScalar(size * 1.6); scene.add(aura); }
  const w = {
    isl, mon: { ...spec, level, legend: !!legend, alpha, shiny, sizeClass }, shiny, alpha, legend: !!legend, size, hReal, tex, sprite, shadow, aura,
    home: pos.clone(), pos: pos.clone(), target: pos.clone(), timer: 1 + rand() * 3, state: 'idle', facing: 1,
    fly: flies(spec), swim: swims(spec), phase: rand() * 10, fadeIn: 0, gone: false,
    temper: legend ? 'calm' : temperOf(spec, alpha), senseT: rand() * 0.2, dist: Infinity, calmUntil: 0,
  };
  wilds.push(w); return w;
}
/** Hautes herbes de l'aventure : chaque zone a ses Pokémon et ses niveaux */
/* Rotation des Pokémon : chaque jour certaines espèces sont plus fréquentes (« Pokémon du jour »),
   certaines ne sortent que la nuit ou le jour, et les Pokémon finissent par repartir pour laisser la place à d'autres. */
const dayBoost = (dex, day) => { const h = Math.sin(dex * 12.9898 + day * 78.233) * 43758.5453; const f = h - Math.floor(h); return f > 0.82 ? 3.5 : f < 0.25 ? 0.35 : 1; };
function spawnWeight(m, here) {
  if (m.time === 'nuit' && G.night < 0.5) return 0;
  if (m.time === 'jour' && G.night >= 0.5) return 0;
  // écarts resserrés (racine carrée) : une rareté à 0,04 passe à 0,2 face à 1,7 pour un commun (au lieu de 0,04 face à 3)
  let k = Math.sqrt(m.w || 1) * (m.rarity === 'r' ? 1 : dayBoost(m.dex, G.day || 1));
  if (STARTER_DEX.has(m.dex)) k = Math.max(k, 1);
  if (notCaught(m.dex)) k *= 2;
  if (here && here.has(m.dex)) k *= 0.35;
  return k;
}
export function populatePatches(isl, player) {
  if (player) dexPlayer = player;
  for (const pt of isl.patches) {
    // les Pokémon s'en vont au bout d'une à deux minutes (s'ils ne sont pas en combat) : d'autres espèces prennent leur place
    for (const w of wilds.filter(w => w.patch === pt && w.state !== 'encounter')) { const age = G.time - (w.born || 0), life = w.life || 90; if (age > life && (camera.position.distanceTo(w.pos) > 30 || age > life * 1.5)) removeWild(w); }
    // un Pokémon UNIQUE (un seul dans tout le jeu) : il attend dans ses herbes tant qu'il n'a pas été capturé ; battu ou enfui, il revient un peu plus tard
    const U = pt.unique;
    if (U) {
      const cur = wilds.find(w => w.unique === U);
      if (U.done()) { if (cur && cur.state !== 'encounter') removeWild(cur); }
      else if (!cur && G.time >= (U.backAt || 0)) {
        let x = 0, z = 0, ok = false;
        for (let k = 0; k < 20 && !ok; k++) { const a = rand() * TAU, d = Math.sqrt(rand()) * pt.r * 0.5; x = pt.x + Math.cos(a) * d; z = pt.z + Math.sin(a) * d; ok = !(pt.ok ? !pt.ok(x, z) : isl.blocked && isl.blocked(x, z)) && !hitsObstacle(isl, x, z, 1.2); }
        if (ok) { const w = makeWild(isl, { ...U.spec, lv: U.lv, shiny: true, aura: '#ffe680' }, new THREE.Vector3(x, isl.heightFn(x, z), z), true); w.unique = U; }
      }
    }
    const have = wilds.filter(w => w.patch === pt).length;
    for (let i = have; i < pt.count; i++) {
      const here = new Set(wilds.filter(w => w.patch === pt).map(w => w.mon.dex));
      const tot = pt.spawns.reduce((s, m) => s + spawnWeight(m, here), 0); if (tot <= 0) break;
      let r = rand() * tot, spec = null;
      for (const m of pt.spawns) { r -= spawnWeight(m, here); if (r <= 0) { spec = m; break; } }
      if (!spec) continue;
      // un endroit où l'on peut marcher (pas sur la montagne, pas dans la rivière)
      let x = 0, z = 0, ok = false;
      for (let k = 0; k < 10 && !ok; k++) { const a = rand() * TAU, d = Math.sqrt(rand()) * pt.r * 0.85; x = pt.x + Math.cos(a) * d; z = pt.z + Math.sin(a) * d; ok = !(pt.ok ? !pt.ok(x, z) : isl.blocked && isl.blocked(x, z)) && !hitsObstacle(isl, x, z, 1.2); }
      if (!ok) continue;
      const w = makeWild(isl, { ...spec, lv: pt.lv }, new THREE.Vector3(x, isl.heightFn(x, z), z), false); w.patch = pt; w.roam = pt.r * 0.5; w.born = G.time; w.life = 50 + rand() * 70;
    }
  }
}
function removeWild(w) {
  w.gone = true; scene.remove(w.sprite, w.shadow); if (w.aura) scene.remove(w.aura); if (w.emo) { scene.remove(w.emo); w.emo.material.dispose(); }
  w.sprite.material.dispose(); if (w.aura) w.aura.material.dispose();
  const i = wilds.indexOf(w); if (i >= 0) wilds.splice(i, 1);
}
/** Fait apparaître les Pokémon d'une île (et son légendaire si le joueur ne l'a pas encore) */
export function populateIsland(isl, player) {
  if (player) dexPlayer = player;
  if (isl.patches) return populatePatches(isl, player);
  const have = wilds.filter(w => w.isl === isl && !w.legend).length;
  for (let i = have; i < CFG.wildPerIsland; i++) {
    const spec = pickSpecies(isl), pos = findSpot(isl, swims(spec) && rand() < 0.6);
    if (pos) makeWild(isl, spec, pos, false);
  }
  refreshLegend(isl, player);
}
export function refreshLegend(isl, player) {
  const caught = player && player.legendsToday && player.legendsToday.has(isl.id);
  const cur = wilds.find(w => w.isl === isl && w.legend);
  if (caught) { if (cur) removeWild(cur); return; }
  if (cur) return;
  const [lx, lz] = spotLocal(isl, isl.legend.at), x = isl.x + lx, z = isl.z + lz;
  const spec = isl.legend.alt && rand() < 0.5 ? isl.legend.alt : isl.legend;
  makeWild(isl, spec, new THREE.Vector3(x, Math.max(0, islandHeight(isl, x, z)), z), true);
}
/** Nouveau jour : tous les Pokémon sauvages disparaissent (les îles se repeupleront à l'arrivée) */
export function resetWilds() { for (const w of [...wilds]) if (w.state !== 'encounter') removeWild(w); }
export function refreshAllLegends(player) { for (const isl of ISLANDS) if (wilds.some(w => w.isl === isl)) refreshLegend(isl, player); }
export function scheduleRespawn(isl, player) { setTimeout(() => { if (wilds.length < 500) populateIsland(isl, player()); }, 12000); }

const _right = new THREE.Vector3(), _mv = new THREE.Vector3();
/** peut-on se tenir là ? (zone d'herbes de l'aventure, ou île du mode bateau) */
function canStand(w, x, z) {
  const pt = w.patch, isl = w.isl;
  if (pt) return (pt.ok ? pt.ok(x, z) : !(isl.blocked && isl.blocked(x, z))) && !hitsObstacle(isl, x, z, bodyR(w));
  const h = islandHeight(isl, x, z);
  return w.swim ? (h > -2 && h < 0.3) : (h > 1.4 && !hitsObstacle(isl, x, z, Math.max(1, bodyR(w))));
}
/** un Pokémon coincé dans un arbre, un rocher ou une maison est replacé à l'endroit libre le plus proche */
function unstick(w) {
  if (!hitsObstacle(w.isl, w.pos.x, w.pos.z, bodyR(w) * 0.8)) return;
  for (let r = 0.6; r <= 14; r += 0.6) for (let k = 0; k < 14; k++) {
    const a = k / 14 * TAU, x = w.pos.x + Math.cos(a) * r, z = w.pos.z + Math.sin(a) * r;
    if (hitsObstacle(w.isl, x, z, bodyR(w)) || (!w.legend && !canStand(w, x, z))) continue;
    w.pos.x = x; w.pos.z = z; w.target.copy(w.pos); if (!w.legend) w.home.set(x, w.home.y, z); return;
  }
}
const leashOf = w => w.patch ? Math.max(8, w.patch.r * 1.3) : 16;
/** pas de pilotage : avance dans la direction (dx, dz) ; si c'est bloqué, essaie en biais (±45°, ±90°). Rend false si coincé. */
function steer(w, dx, dz, speed, dt) {
  const l = Math.hypot(dx, dz); if (l < 1e-4) return true; dx /= l; dz /= l;
  const step = speed * dt;
  for (const a of [0, 0.785, -0.785, 1.571, -1.571]) {
    const c = Math.cos(a), s = Math.sin(a), vx = dx * c - dz * s, vz = dx * s + dz * c, x = w.pos.x + vx * step, z = w.pos.z + vz * step;
    if ((x - w.home.x) ** 2 + (z - w.home.z) ** 2 > (leashOf(w) * 1.6) ** 2 && (vx * (w.home.x - w.pos.x) + vz * (w.home.z - w.pos.z)) < 0) continue;   // ne quitte pas son coin d'herbes
    if (!canStand(w, x, z)) continue;
    w.pos.x = x; w.pos.z = z;
    const side = vx * _right.x + vz * _right.z; if (Math.abs(side) > 0.2) w.facing = side > 0 ? -1 : 1;
    return true;
  }
  return false;
}
function face(w, tx, tz) { const side = (tx - w.pos.x) * _right.x + (tz - w.pos.z) * _right.z; if (Math.abs(side) > 0.3) w.facing = side > 0 ? -1 : 1; }
const calm = (w, sec) => { w.state = 'idle'; w.timer = 1 + rand() * 2; w.calmUntil = G.time + sec; };
/* distances (m) : on remarque à « notice », on abandonne à « lose » (écart = pas d'hésitation à la limite) */
const AI = {
  shy: { notice: 11, lose: 17, speed: 7, time: 3 },       // seulement si tu cours
  curious: { notice: 10, lose: 15, speed: 4.2, time: 12, stop: 3.4 },
  aggro: { notice: 8, lose: 14, speed: 11, time: 6 },     // tu cours à 15 : on peut lui échapper
};
/**
 * ctx (facultatif) : { active: le joueur est libre de ses mouvements (à pied, pas de combat ni de fenêtre),
 *                      run: il court, touch(w): un agressif l'a rattrapé → combat (rend false si impossible) }
 */
export function updateWilds(dt, trainerPos, ctx = null) {
  _right.set(1, 0, 0).applyQuaternion(camera.quaternion);
  const active = !!(ctx && ctx.active && trainerPos);
  for (const w of [...wilds]) {
    const far = w.pos.distanceToSquared(camera.position) > 700 * 700;
    w.sprite.visible = w.shadow.visible = !far && !w.hidden; if (w.aura) w.aura.visible = !far && !w.hidden;
    if (far) continue;
    w.fadeIn = Math.min(1, w.fadeIn + dt * 1.5);
    if (w.state === 'idle' || w.state === 'walk') {
      w.timer -= dt;
      if (w.state === 'idle' && w.timer <= 0 && !w.legend) {
        const a = rand() * TAU, d = 3 + rand() * 7, x = w.home.x + Math.cos(a) * d, z = w.home.z + Math.sin(a) * d, h = islandHeight(w.isl, x, z);
        if (canStand(w, x, z)) { w.target.set(x, h, z); w.state = 'walk'; } w.timer = 2 + rand() * 4;
      }
      if (w.state === 'walk') {
        _mv.subVectors(w.target, w.pos); _mv.y = 0; const d = _mv.length();
        if (d < 0.3) { w.state = 'idle'; w.timer = 1.5 + rand() * 3.5; }
        else { _mv.normalize(); if (!steer(w, _mv.x, _mv.z, w.fly ? 3.5 : 2.6, dt)) { w.state = 'idle'; w.timer = 0.6 + rand() * 1.5; } }
      }
    }
    // --- perception : 5 fois par seconde, décalé d'un Pokémon à l'autre ---
    if (active && (w.senseT -= dt) <= 0) { w.senseT = 0.2; w.dist = Math.hypot(trainerPos.x - w.pos.x, trainerPos.z - w.pos.z); }
    else if (!active) w.dist = Infinity;
    const A = AI[w.temper], busy = w.state === 'encounter' || w.state === 'captured';
    if (!busy && A) {
      // --- décision ---
      if ((w.state === 'idle' || w.state === 'walk') && active && G.time > w.calmUntil && !w.swim) {
        const sees = w.temper === 'shy' ? ctx.run && w.dist < A.notice : w.dist < A.notice;
        if (sees) {
          w.state = 'alert'; w.timer = w.alert0 = w.temper === 'aggro' ? 0.6 : 0.35;   // petit temps de réaction : le joueur voit venir
          if (w.temper === 'aggro') { emote(w, '!', '#e23b3b'); Sound.cry && Sound.cry(false); } else emote(w, w.temper === 'shy' ? '!' : '?', w.temper === 'shy' ? '#3b7be2' : '#e2a33b');
        }
      }
      if (w.state === 'alert') {
        face(w, trainerPos ? trainerPos.x : w.pos.x, trainerPos ? trainerPos.z : w.pos.z);
        if (!active) calm(w, 3);
        else if ((w.timer -= dt) <= 0) { w.state = w.temper === 'shy' ? 'flee' : w.temper === 'curious' ? 'follow' : 'charge'; w.timer = A.time; if (w.temper !== 'curious') dust(w.pos, 4, 0.6); }
      } else if (w.state === 'flee' || w.state === 'follow' || w.state === 'charge') {
        w.timer -= dt;
        if (!active || w.dist > A.lose || w.timer <= 0) { calm(w, w.state === 'flee' ? 6 : 15); if (w.state === 'charge' && active) emote(w, '…', '#555', 1); }
        else {
          const dx = trainerPos.x - w.pos.x, dz = trainerPos.z - w.pos.z, d = Math.hypot(dx, dz);
          if (w.state === 'flee') { if (!steer(w, -dx, -dz, A.speed * (w.fly ? 1.2 : 1), dt)) calm(w, 6); }
          else if (w.state === 'follow') { if (d > A.stop) { if (!steer(w, dx, dz, A.speed, dt)) calm(w, 15); } else face(w, trainerPos.x, trainerPos.z); }
          else {
            if (d < 1.6 + w.size * 0.25) { calm(w, 25); if (ctx.touch && ctx.touch(w) === false) emote(w, '…', '#555', 1); }
            else if (!steer(w, dx, dz, A.speed, dt)) calm(w, 15);
          }
        }
      }
    }
    if (w.emo) {
      w.emoT -= dt; w.emoAge += dt;
      const show = w.emoT > 0 && !w.hidden && !busy, pop = Math.min(1, w.emoAge * 8), sz = w.size * 0.22 + 0.9;
      w.emo.visible = show;
      if (show) { w.emo.scale.setScalar(sz * (pop < 1 ? 0.6 + pop * 0.55 : 1)); w.emo.material.opacity = Math.min(1, w.emoT * 4); }
    }
    let ground = islandHeight(w.isl, w.pos.x, w.pos.z);
    // dans l'eau seulement s'il y a vraiment de l'eau sous lui (un Pokémon Eau dans les herbes marche sur le sol, pas sous le terrain)
    const water = ground < 0.3 && (w.swim || w.mon.types.includes('Eau'));
    if (water) ground = Math.max(0, ground);
    else {   // gros Pokémon sur une pente : on prend le sol le plus haut sous ses pieds, sinon un côté s'enfonce
      const half = (w.wide ?? 0.6) * w.size * 0.35;
      if (half > 0.35) for (const k of [-1, -0.5, 0.5, 1]) ground = Math.max(ground, islandHeight(w.isl, w.pos.x + _right.x * half * k, w.pos.z + _right.z * half * k));
      // les places, dalles, ponts, marches posés sur le relief : il marche dessus, comme le joueur (sinon il passait dessous)
      if (!far) ground = floorAt(w.pos.x, w.pos.z, ground, w.pos.y);
    }
    if (!busy && (w.stuckT = (w.stuckT ?? rand()) - dt) <= 0) { w.stuckT = 1.5; unstick(w); }
    w.pos.y = ground;
    const t = G.time + w.phase;
    const moving = w.state === 'walk' || w.state === 'flee' || w.state === 'charge' || (w.state === 'follow' && w.dist > 3.6);
    // pas sautillés : les petits bondissent, les gros avancent lourdement ; écrasés à l'atterrissage, étirés en l'air
    const hr = w.hReal || w.size * 0.8, amp = hr > 6 ? 0.12 : Math.min(0.55, 0.18 + hr * 0.12);
    const ph = t * (w.state === 'walk' || w.state === 'follow' ? (hr > 6 ? 4.5 : 8) : 13);
    const walking = moving && !w.fly && !w.swim;
    const hop = walking ? Math.abs(Math.sin(ph)) * amp : w.state === 'alert' ? Math.max(0, Math.sin(Math.min(1, (w.alert0 - w.timer) / w.alert0) * Math.PI)) * 0.6 : 0;
    const stretch = walking ? 1 - 0.1 * Math.cos(2 * ph) : 1;
    // demi-tour en douceur (l'image pivote au lieu de se retourner d'un coup) et dandinement en marchant
    w.fs = w.fs == null ? w.facing : w.fs + (w.facing - w.fs) * Math.min(1, dt * 9);
    const lean = walking ? Math.sin(ph) * 0.07 * Math.min(1, 1.8 / hr) : w.fly ? Math.sin(t * 1.6) * 0.05 : 0;
    w.sprite.material.rotation += (lean - w.sprite.material.rotation) * Math.min(1, dt * 12);
    // taille réelle : la silhouette visible mesure hReal, quel que soit le cadrage de l'image
    const box = w.tex && w.tex.userData.box;
    if (box && !w.boxed) { w.boxed = true; const fh = Math.max(0.2, box.bottom - box.top); w.size = (w.hReal || w.size * 0.8) / fh; w.feet = box.bottom; w.wide = box.right - box.left; if (!busy) unstick(w); }
    const hover = w.fly ? 1.6 + Math.sin(t * 1.6) * 0.5 : water ? Math.sin(t * 2) * 0.15 - Math.min(0.6, (w.hReal || w.size) * 0.15) : 0;
    const breathe = (1 + Math.sin(t * 2.4) * 0.03) * stretch;
    const s = w.size * (w.shrink ?? 1), fsx = Math.sign(w.fs || 1) * Math.max(0.08, Math.abs(w.fs));
    w.sprite.scale.set(s * fsx / Math.sqrt(breathe), s * breathe, 1);
    w.sprite.position.set(w.pos.x, w.pos.y + s * breathe * ((w.feet ?? 0.96) - 0.5) + hop + hover, w.pos.z);
    w.sprite.material.opacity = w.fadeIn * (w.fade ?? 1);
    w.sprite.material.color.setScalar(w.flash ? 1 + w.flash * 1.2 : 1);
    w.shadow.position.set(w.pos.x, (water ? 0.05 : ground + 0.08), w.pos.z); w.shadow.material.opacity = 1;
    w.shadow.scale.setScalar(w.size * (w.wide ?? 0.6) * 0.75 * (w.shrink ?? 1) * (w.fly ? 0.7 : 1));
    if (w.emo && w.emo.visible) w.emo.position.set(w.pos.x, w.pos.y + s * breathe * (w.feet ?? 0.96) + hop + hover + 0.7 + w.size * 0.12, w.pos.z);
    if (w.aura) { w.aura.position.copy(w.sprite.position); w.aura.material.opacity = (0.35 + Math.sin(t * 3) * 0.15) * (w.fade ?? 1) * (w.shrink ?? 1); }
    if (w.shiny && (!w.legend || w.unique) && rand() < dt * 0.8) sparkle(w.sprite.position, w.size * 0.5, '#fff2a0', 6);
    if (w.alpha && rand() < dt * 0.6) sparkle(w.sprite.position, w.size * 0.5, '#ff4a4a', 4, 2);
  }
  updateFx(dt);
}
export function nearestWild(pos, maxD) {
  let best = null, bd = maxD * maxD;
  for (const w of wilds) { if (w.state === 'encounter' || w.state === 'captured' || w.gone) continue; const d = (w.pos.x - pos.x) ** 2 + (w.pos.z - pos.z) ** 2; if (d < bd + (w.size * 0.5) ** 2) { bd = d; best = w; } }
  return best;
}

/* ---------- Chance de capture ---------- */
const BASE = { c: 0.5, u: 0.35, r: 0.22, legend: 0.06 };
export function catchChance(w, ball, ctx) {
  if (ball.id === 'masterball') return 1;
  const mult = ball.mult({ mon: w.mon, isl: w.isl, turn: ctx.turn, night: G.night > 0.5, owned: ctx.owned });
  let base = BASE[w.mon.rarity];
  if (w.alpha) base *= 0.5;
  if (w.mon.sizeClass === 'geant') base *= 0.8;
  if (w.hard) base *= w.hard;   // légendaire d'histoire : très dur à capturer
  return clamp(1 - Math.pow(1 - base, mult), 0.01, 0.97);
}

/* ---------- Effets : étincelles & lancers ---------- */
const fxList = [];
const sparkMat = c => new THREE.SpriteMaterial({ map: sparkTex, color: c, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
export function sparkle(pos, spread, color = '#ffffff', n = 10, speed = 3) {
  for (let i = 0; i < n; i++) {
    const s = new THREE.Sprite(sparkMat(color)); s.scale.setScalar(0.4 + rand() * 0.5);
    s.position.copy(pos).add(new THREE.Vector3((rand() - 0.5) * spread, (rand() - 0.5) * spread, (rand() - 0.5) * spread)); scene.add(s);
    fxList.push({ s, v: new THREE.Vector3((rand() - 0.5) * speed, rand() * speed, (rand() - 0.5) * speed), life: 0, max: 0.8 + rand() * 0.6 });
  }
}
function updateFx(dt) {
  for (let i = fxList.length - 1; i >= 0; i--) {
    const f = fxList[i]; f.life += dt; f.s.position.addScaledVector(f.v, dt); f.v.y -= 2 * dt;
    f.s.material.opacity = 1 - f.life / f.max; f.s.material.rotation += dt * 3;
    if (f.life >= f.max) { scene.remove(f.s); f.s.material.dispose(); fxList.splice(i, 1); }
  }
}

/**
 * Animation complète : lancer → absorption → secousses → capture ou fuite de la ball.
 * Renvoie une Promise résolue quand c'est fini.
 */
export function animateThrow(from, w, ballId, success, shakes) {
  return new Promise(resolve => {
    const R0 = 0.2, ball = makeBall(ballId, R0); scene.add(ball);
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })); flash.renderOrder = 7; scene.add(flash);
    const target = w.sprite.position.clone(), ground = new THREE.Vector3(w.pos.x, w.pos.y + (w.swim ? 0.25 : R0 + 0.02), w.pos.z);
    const start = from.clone();
    let t = 0, phase = 'fly', k = 0, shakeIdx = 0, bounceIdx = 0;
    Sound.throw();
    const step = (dt) => {
      t += dt;
      if (phase === 'fly') {
        k = Math.min(1, t / 0.75);
        ball.position.lerpVectors(start, target, k); ball.position.y += Math.sin(Math.PI * k) * 3.5;
        ball.rotation.x += dt * 16; ball.rotation.y += dt * 4;
        if (k >= 1) { phase = 'absorb'; t = 0; Sound.absorb(); }
      } else if (phase === 'absorb') {
        k = Math.min(1, t / 0.45);
        w.flash = Math.sin(Math.PI * k); w.shrink = 1 - k; flash.position.copy(target); flash.scale.setScalar(0.8 + k * 2.6); flash.material.opacity = Math.sin(Math.PI * k) * 0.75;
        ball.position.copy(target).add(new THREE.Vector3(0, Math.sin(k * Math.PI) * 0.4, 0));
        if (k >= 1) { phase = 'drop'; t = 0; w.flash = 0; }
      } else if (phase === 'drop') {
        k = Math.min(1, t / 0.4);
        ball.position.lerpVectors(target, ground, k * k); ball.rotation.x = lerp(ball.rotation.x, 0, k);
        if (k >= 1) { phase = 'bounce'; t = 0; ball.rotation.set(0, 0, 0); bounceIdx = 0; if (!w.swim) dust(ground, 5, 0.5); Sound.shake(); }
      } else if (phase === 'bounce') {   // deux rebonds de plus en plus petits, écrasement à chaque contact
        const B = [[0.42, 0.3], [0.14, 0.18]][bounceIdx], kb = Math.min(1, t / B[1]);
        ball.position.copy(ground); ball.position.y += Math.sin(Math.PI * kb) * B[0];
        const sq = kb < 0.18 ? 1 - (0.18 - kb) / 0.18 * (bounceIdx ? 0.12 : 0.22) : 1;
        ball.scale.set(R0 * (2 - sq), R0 * sq, R0 * (2 - sq));
        if (kb >= 1) { bounceIdx++; t = 0; ball.scale.setScalar(R0); if (bounceIdx >= 2) { phase = 'wait'; ball.position.copy(ground); } }
      } else if (phase === 'wait') {
        ball.position.copy(ground);
        if (t > 0.35) { if (shakeIdx < shakes) { phase = 'shake'; t = 0; Sound.shake(); } else { phase = success ? 'caught' : 'break'; t = 0; } }
      } else if (phase === 'shake') {
        k = Math.min(1, t / 0.5);
        ball.rotation.z = Math.sin(k * Math.PI * 2) * 0.45 * (1 - k * 0.3); ball.position.x = ground.x + Math.sin(k * Math.PI * 2) * 0.05;
        if (k >= 1) { shakeIdx++; phase = 'wait'; t = 0; ball.rotation.z = 0; }
      } else if (phase === 'caught') {
        if (t < dt * 1.5) { sparkle(ground.clone().add(new THREE.Vector3(0, 0.5, 0)), 1, '#ffe680', 22, 5); Sound.gotcha(); shake(0.3); }
        ball.scale.setScalar(R0 * (t < 0.25 ? 1 + Math.sin(t / 0.25 * Math.PI) * 0.15 : t > 1.3 ? Math.max(0.001, 1 - (t - 1.3) * 2) : 1));
        if (t > 1.9) return end(true);
      } else if (phase === 'break') {
        if (t < dt * 1.5) { Sound.breakFree(); sparkle(ground.clone().add(new THREE.Vector3(0, 0.6, 0)), 1, '#ffffff', 14, 6); shake(0.35); }
        k = Math.min(1, t / 0.35);
        w.shrink = k; w.flash = 1 - k; ball.scale.setScalar(R0 * Math.max(0.001, 1 - k)); flash.position.copy(target); flash.scale.setScalar(1 + k * 2.4); flash.material.opacity = (1 - k) * 0.7;
        if (k >= 1) { w.flash = 0; w.shrink = 1; return end(false); }
      }
      anims.push(step);
    };
    const end = (ok) => { scene.remove(ball, flash); flash.material.dispose(); resolve(ok); };
    anims.push(step);
  });
}
const anims = [];
export function runAnims(dt) { const list = anims.splice(0); for (const f of list) f(dt); }

export function fleeWild(w) {
  return new Promise(res => {
    let t = 0; Sound.cry(w.legend); if (w.unique) w.unique.backAt = G.time + 90;
    const step = dt => { t += dt; w.fade = Math.max(0, 1 - t * 1.6); w.pos.y += dt * 3; if (t < 0.7) anims.push(step); else { removeWild(w); res(); } };
    anims.push(step);
  });
}
export function captureDone(w) { if (w.unique) { if (w.caught) w.unique.caught(); else w.unique.backAt = G.time + 90; } removeWild(w); }
