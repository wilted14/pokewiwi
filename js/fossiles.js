/* =====================================================================
   LE MAÎTRE DES FOSSILES : un même personnage, très reconnaissable, dans chaque ville.
   - On lui confie un fossile ; sa machine le ranime : le Pokémon est prêt après un minuteur.
   - Ses laboratoires sont reliés : on récupère son Pokémon auprès de n'importe quel Maître.
   - Le stand : arche « MAÎTRE DES FOSSILES », table aux fossiles, capsule de résurrection
     (elle bouillonne quand un fossile est en cours), et un os doré qui flotte au-dessus de lui.
   Branché sur aventure.js par initFossiles(api).
   ===================================================================== */
import { THREE, scene, G, TAU, clamp, canvasTex, glowTex } from './core.js';
import { Sound } from './audio.js';
import { ITEMS } from './config.js';
import { DEX, ensureBattleData } from './combat.js';
import { levelCap, badgeCount } from './regles.js';
import { fancySign } from './enseignes.js';

let A = null;
export function initFossiles(api) { A = api; }

/** fossile → Pokémon ranimé */
export const FOSSILS = { nautile: 138, dome: 140, ambre: 142, racine: 345, griffe: 347, crane: 408, armure: 410 };
const TIMER = 3 * 60 * 1000;   // 3 minutes (temps réel : le minuteur tourne même jeu fermé)
const MAXQ = 3;                // 3 fossiles en même temps dans les machines

/** Brandish, dans chaque ville : [ville, x, z (coordonnées locales de la région), orientation (face au portail de la ville)] */
const SPOTS = [
  ['Bourg-Pépère', 37.2, 178.2, -2.36], ['Galetville', -72, -195, -1.57], ['Port-Brume', 125, -646, -1.57], ['Mont-Éclair', -252, -343.2, 2.98],
  ['Castelmijot', -325, 8, -1.57], ['Lacsérène', 197.6, 59.9, -2.04], ['Cimegivre', 37, 1840, -1.57], ["Sables-d'Or", 561, 1798, -1.57],
];
const idOf = town => 'fossile_' + town.normalize('NFD').replace(/[^a-zA-Z]/g, '').toLowerCase();

const LOOK = { model: 'adventurer', colors: { Green: '#c9a46a', LightGreen: '#8a5a2a', Brown: '#4a2a14', Brown2: '#f2e6c8', Gold: '#e0a830' }, scale: 1.1, acc: 'fossile' };
const NAME = 'Brandish', TITLE = 'Maître des fossiles';
const HELLO = "Salut c'est Brandish ! Un impact sur votre fossile ? Pas de soucis, je vais réparer ça !!";

const queue = f => (Array.isArray(f.fossiles) ? f.fossiles : (f.fossiles = []));
const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)), m = Math.floor(s / 60); return m ? `${m} min ${String(s % 60).padStart(2, '0')}` : `${s} s`; };
const monName = dex => (DEX[dex] && DEX[dex].name) || 'Pokémon';
const itemName = id => (ITEMS[id] && ITEMS[id].name) || id;

/* =====================================================================
   LES PERSONNAGES
   ===================================================================== */
export function fossileNpcs() {
  return SPOTS.map(([town, lx, lz, ry]) => {
    return { id: idOf(town), name: NAME, title: TITLE, look: LOOK, at: [lx, lz, ry], reach: 4.5, town, talk: n => talkMaster(n) };
  });
}

async function talkMaster(n) {
  const p = A.P(), f = A.F(), q = queue(f), who = `${TITLE} ${NAME}`, X = A.X();
  // sa phrase, à chaque fois qu'on lui parle
  Sound.sfx2 && Sound.sfx2('metal', 0.35);
  await A.talk(n, [HELLO]);
  // la première rencontre : présentation et un fossile offert
  if (!f.fossileVu) {
    f.fossileVu = true;
    await A.talk(n, ["Moi, c'est {b}Brandish{/b}, le {b}Maître des fossiles{/b} ! Le seul, l'unique !", 'Tu me reconnaîtras partout : le chapeau, la barbe… et mon ammonite porte-bonheur, sur le dos. Elle a 300 millions d\'années. Elle est de meilleure humeur que moi.',
      'J\'ai un laboratoire dans {b}chaque ville{/b}, et ils sont tous reliés : confie-moi un fossile ici, ma machine le ranime, et tu récupères ton Pokémon auprès de n\'importe lequel de mes stands !']);
    const gift = Math.random() < 0.5 ? 'nautile' : 'dome';
    p.items[gift] = (p.items[gift] || 0) + 1; Sound.jingle && Sound.jingle('item');
    await A.talk(n, [`Tiens, cadeau de bienvenue : un {b}${itemName(gift)}{/b} ! Je l\'ai trouvé dans ma soupe. Ne pose pas de questions.`]);
    X.saveGame && X.saveGame();
  }
  // les Pokémon prêts
  const now = Date.now(), ready = q.filter(e => e.ready <= now);
  for (const e of ready) { q.splice(q.indexOf(e), 1); await revive(n, e, p, f); }
  // ceux qui sont encore dans la machine
  const pend = q.filter(e => e.ready > now);
  if (pend.length) await A.talk(n, pend.map(e => `Ton {b}${itemName(e.item)}{/b} est dans la machine : ton {b}${monName(e.dex)}{/b} sera prêt dans {b}${fmt(e.ready - now)}{/b}.`).concat(['La science, c\'est comme la cuisson des œufs : il ne faut pas ouvrir la porte toutes les deux minutes.']));
  // les fossiles du sac
  const have = Object.keys(FOSSILS).filter(id => (p.items[id] || 0) > 0);
  if (!have.length) {
    if (!ready.length && !pend.length) await A.talk(n, ['Tu n\'as pas de fossile sur toi ? Fouille les îles ! On en trouve sur les îles {b}rocheuses{/b}, {b}volcaniques{/b}, {b}sombres{/b}, {b}tropicales{/b}, de {b}fer{/b}…',
      `Il en existe sept : Nautile, Dôme, Vieil Ambre, Racine, Griffe, Crâne et Armure. Rapporte-les-moi : ${Math.round(TIMER / 60000)} minutes de machine, et hop, un Pokémon préhistorique !`]);
    return;
  }
  if (q.length >= MAXQ) { await A.talk(n, ['Mes trois machines sont déjà pleines ! Reviens quand un de tes Pokémon sera prêt.']); return; }
  const opts = have.map(id => `${ITEMS[id].emoji} ${ITEMS[id].name} ×${p.items[id]} → ${monName(FOSSILS[id])}`).concat(['Pas maintenant']);
  const i = await A.ask(who, 'Quel fossile veux-tu que je ranime ?', opts); A.closeDialog();
  if (i == null || i < 0 || i >= have.length) { await A.talk(n, ['Reviens quand tu veux ! Les fossiles, eux, ont tout leur temps.']); return; }
  const id = have[i]; p.items[id]--; if (!p.items[id]) delete p.items[id];
  q.push({ item: id, dex: FOSSILS[id], ready: Date.now() + TIMER, told: false });
  Sound.sfx2 && Sound.sfx2('magic', 0.6); Sound.p3 && Sound.p3('glace', 0.25, 0.6);
  FX.burst = 1.2;
  X.saveGame && X.saveGame(); X.updateHUD && X.updateHUD(true);
  await A.talk(n, [`Parfait ! Je place le {b}${itemName(id)}{/b} dans la capsule… Bzzzt ! La machine est lancée.`, `Ton {b}${monName(FOSSILS[id])}{/b} sera prêt dans {b}${fmt(TIMER)}{/b}. Reviens me voir ici… ou dans n\'importe quelle autre ville : je te préviendrai !`]);
}

async function revive(n, e, p, f) {
  const sp = DEX[e.dex]; if (!sp) return;
  const level = clamp(8 + 6 * badgeCount(p), 8, levelCap(p));
  const m = ensureBattleData({ uid: p.uid++, dex: e.dex, name: sp.name, types: sp.types, rarity: 'r', shiny: Math.random() < 1 / 128, alpha: false, legend: false, sizeClass: 'normal', level, ball: 'pokeball', island: 'Labo des fossiles', date: Date.now() });
  p.mons.push(m); p.dexCaught && p.dexCaught.add(e.dex); p.dexSeen && p.dexSeen.add(e.dex);
  let joined = false; if (p.team.length < 6) { p.team.push(m.uid); joined = true; }
  FX.burst = 1.6; Sound.jingle && Sound.jingle('gotcha'); Sound.cry && Sound.cry(false);
  A.X().saveGame && A.X().saveGame(); A.X().updateHUD && A.X().updateHUD(true);
  await A.talk(n, [`Ta-daaa ! La capsule s'ouvre… Le {b}${itemName(e.item)}{/b} est revenu à la vie : voici {b}${sp.name}{/b} (Niv. ${level})${m.shiny ? ', et il est {b}chromatique{/b} ✨ !' : ' !'}`,
    joined ? `${sp.name} rejoint ton équipe. Prends-en soin : il a raté quelques millions d'années d'actualité.` : `Ton équipe est complète : ${sp.name} t'attend avec tes autres Pokémon. Il a l'habitude d'attendre.`]);
}

/* =====================================================================
   LES STANDS
   ===================================================================== */
const STANDS = [];
const FX = { burst: 0, tick: 0 };
let BONE = null;
function boneTex() {
  return BONE || (BONE = canvasTex(128, 128, (c, W, H) => {
    const gr = c.createRadialGradient(64, 64, 6, 64, 64, 62); gr.addColorStop(0, 'rgba(255,214,110,.95)'); gr.addColorStop(0.5, 'rgba(255,170,40,.35)'); gr.addColorStop(1, 'rgba(255,150,20,0)');
    c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.save(); c.translate(64, 64); c.rotate(-0.6); c.fillStyle = '#fff6dc'; c.strokeStyle = '#8a5a20'; c.lineWidth = 4;
    c.beginPath(); c.roundRect(-30, -8, 60, 16, 6); c.fill(); c.stroke();
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) { c.beginPath(); c.arc(sx * 32, sy * 9, 11, 0, TAU); c.fill(); c.stroke(); }
    c.beginPath(); c.roundRect(-28, -6, 56, 12, 5); c.fill(); c.restore();
  }));
}
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.75, ...o });
function bx(g, w, h, d, m, x, y, z) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; }

export function buildFossiles(group) {
  const wood = M('#7a5634'), dark = M('#4a2a14'), bone = M('#f2e6c8', { roughness: 0.6 }), stone = M('#9a8f80', { flatShading: true }), amber = M('#ffb030', { emissive: '#ff8a10', emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.15 }), brass = M('#c99a3a', { metalness: 0.7, roughness: 0.3 });
  amber.userData.noToon = true;
  for (const [town, lx, lz, ry] of SPOTS) {
    const y = A.heightLocal(lx, lz), g = new THREE.Group(); g.position.set(A.RX + lx, y, A.RZ + lz); g.rotation.y = ry; group.add(g);
    const cr = Math.cos(ry), sr = Math.sin(ry), col = (fx, fz, r) => A.REGION.colliders.push({ x: A.RX + lx + fx * cr + fz * sr, z: A.RZ + lz - fx * sr + fz * cr, r });   // obstacle (coordonnées du stand)
    // l'arche du stand, avec l'enseigne des deux côtés
    for (const sx of [-1, 1]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.4, 8), wood); post.position.set(sx * 3.7, 2.7, -0.6); post.castShadow = true; g.add(post); col(sx * 3.7, -0.6, 0.4); }
    bx(g, 8.0, 0.35, 0.4, dark, 0, 5.35, -0.6);
    for (const back of [0, 1]) { const s = fancySign(['MAÎTRE DES FOSSILES', 'Brandish · labo n°' + (SPOTS.findIndex(q => q[0] === town) + 1)], 'route', 6.4); s.position.set(0, 6.25, -0.6 + (back ? -0.08 : 0.08)); if (back) s.rotation.y = Math.PI; g.add(s); }
    // de vraies petites ammonites accrochées à l'arche
    for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.13, 8, 18), stone); t.position.set(sx * 3.7, 5.6, -0.6); t.rotation.y = Math.PI / 2; g.add(t); }
    // la table aux fossiles (+x)
    bx(g, 2.0, 0.12, 1.2, wood, 2.6, 1.0, 0); for (const [dx, dz] of [[-0.85, -0.5], [0.85, -0.5], [-0.85, 0.5], [0.85, 0.5]]) bx(g, 0.1, 1.0, 0.1, dark, 2.6 + dx, 0.5, dz);
    const sh = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.09, 8, 16), stone); sh.position.set(2.1, 1.2, 0); sh.rotation.x = -1.2; g.add(sh);
    const am = new THREE.Mesh(new THREE.DodecahedronGeometry(0.17, 0), amber); am.position.set(2.65, 1.22, 0.15); g.add(am);
    const bn = new THREE.Group(); bx(bn, 0.5, 0.08, 0.08, bone, 0, 0, 0); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), bone); k.position.set(sx * 0.25, 0, sz * 0.04); bn.add(k); } bn.position.set(3.15, 1.12, -0.2); bn.rotation.y = 0.5; g.add(bn);
    const sk = new THREE.Group(); bx(sk, 0.42, 0.3, 0.55, bone, 0, 0, 0); const jaw = bx(sk, 0.36, 0.08, 0.5, bone, 0, -0.18, 0.06); jaw.rotation.x = 0.25; for (const sx of [-1, 1]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), dark); eye.position.set(sx * 0.13, 0.05, 0.12); sk.add(eye); const h = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.2, 6), bone); h.position.set(sx * 0.15, 0.2, -0.1); h.rotation.x = -0.6; sk.add(h); }
    sk.position.set(2.7, 1.3, -0.35); sk.rotation.y = -0.4; g.add(sk);
    col(2.6, 0, 1.1);
    // la capsule de résurrection (−x) : socle de cuivre, verre, liquide ambré qui bouillonne
    bx(g, 1.5, 0.5, 1.5, brass, -2.6, 0.25, 0);
    const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 2.2, 20, 1, true), new THREE.MeshStandardMaterial({ color: '#d8f4ff', transparent: true, opacity: 0.28, roughness: 0.05, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false })); glass.position.set(-2.6, 1.6, 0); glass.userData.noToon = true; g.add(glass);
    const liquid = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.6, 20), new THREE.MeshStandardMaterial({ color: '#ffb84a', emissive: '#ff9a20', emissiveIntensity: 0.5, transparent: true, opacity: 0.55, depthWrite: false })); liquid.position.set(-2.6, 1.3, 0); liquid.userData.noToon = true; g.add(liquid);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.3, 20), brass); cap.position.set(-2.6, 2.85, 0); g.add(cap);
    const fos = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.09, 8, 16), stone); fos.position.set(-2.6, 1.4, 0); g.add(fos);
    const bubbles = []; for (let i = 0; i < 8; i++) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.05 + Math.random() * 0.04, 6, 5), new THREE.MeshBasicMaterial({ color: '#fff2c0', transparent: true, opacity: 0.8 })); b.userData.noToon = true; b.position.set(-2.6 + (Math.random() - 0.5) * 0.7, 0.6, (Math.random() - 0.5) * 0.7); g.add(b); bubbles.push({ m: b, t: Math.random() }); }
    const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb040', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.4 })); lamp.position.set(-2.6, 1.6, 0); lamp.scale.setScalar(3); lamp.userData.noToon = true; g.add(lamp);
    col(-2.6, 0, 0.95);
    // l'os doré qui flotte au-dessus du Maître : on le repère de loin
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: boneTex(), transparent: true, depthWrite: false })); icon.scale.setScalar(1.7); icon.userData.noToon = true; scene.add(icon);
    A.ADV.lamps && A.ADV.lamps.push(new THREE.Vector3(A.RX + lx, y + 5, A.RZ + lz));
    STANDS.push({ id: idOf(town), g, liquid, fos, bubbles, lamp, icon, y });
  }
}

/* =====================================================================
   MISE À JOUR : capsules, os flottants, « ton Pokémon est prêt ! »
   ===================================================================== */
export function fossilesUpdate(dt, p) {
  const t = G.time, f = A.F(), q = f ? queue(f) : [], busy = q.length > 0, outside = p.island === A.REGION;
  FX.burst = Math.max(0, FX.burst - dt);
  for (const s of STANDS) {
    const n = A.ADV.byId && A.ADV.byId[s.id], visible = outside && n && n.char.group.visible;
    s.icon.visible = !!visible;
    if (!visible) continue;
    const gp = n.char.group.position; s.icon.position.set(gp.x, gp.y + 4.6 + Math.sin(t * 2) * 0.18, gp.z); s.icon.material.rotation = Math.sin(t * 1.3) * 0.25;
    const k = busy ? 1 : 0.25;
    s.liquid.material.emissiveIntensity = 0.35 + k * (0.5 + 0.3 * Math.sin(t * 4)) + FX.burst;
    s.lamp.material.opacity = 0.2 + k * 0.35 + FX.burst * 0.4;
    s.fos.rotation.set(t * 0.6, t * 0.9, 0); s.fos.visible = busy;
    for (const b of s.bubbles) { b.t += dt * (busy ? 0.7 : 0.15); if (b.t > 1) { b.t -= 1; b.m.position.x = s.liquid.position.x + (Math.random() - 0.5) * 0.7; b.m.position.z = (Math.random() - 0.5) * 0.7; } b.m.position.y = 0.6 + b.t * 1.4; b.m.material.opacity = 0.8 * Math.sin(b.t * Math.PI); }
  }
  // prévenir quand un Pokémon est prêt (une fois chacun)
  FX.tick -= dt; if (FX.tick > 0 || !f) return; FX.tick = 1;
  const now = Date.now(); let changed = false;
  for (const e of q) if (!e.told && e.ready <= now) { e.told = true; changed = true; A.X().toast(`🦴 Ton ${monName(e.dex)} est prêt ! Va voir le Maître des fossiles : il y en a un dans chaque ville.`, 5000); Sound.jingle && Sound.jingle('item', 0.5); }
  if (changed) A.X().saveGame && A.X().saveGame();
}
