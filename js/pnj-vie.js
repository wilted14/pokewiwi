/* =====================================================================
   LA VIE DES PNJ : regards, petites bulles, salutations, conversations
   - la tête suit le joueur quand il passe, ou la personne qui parle (persos.js : c.lookAtPt)
   - les habitants proches discutent entre eux : petites bulles au-dessus de la tête, bouche qui bouge,
     l'autre écoute en le regardant, rit, répond… (on les entend en passant, sans ouvrir de dialogue)
   - ils saluent le joueur quand il arrive, les marchands appellent les clients, les promeneurs disent
     bonjour aux habitants qu'ils croisent, et chacun regarde autour de lui de temps en temps
   ===================================================================== */
import { THREE, scene, camera, canvasTex } from './core.js';

let CTX = null;
const GROUPS = [];
/** ctx = { ADV, P, pname, CONVOS } (appelé par aventure.js) */
export function initVie(ctx) { CTX = ctx; }

/* ---------- les phrases ---------- */
const HELLO = ['Bonjour, {nom} !', 'Salut {nom} ! Belle journée, hein ?', 'Oh, un dresseur ! Bonjour !', 'Coucou {nom} !', 'Tiens, {nom} ! Bonne route !',
  'Bonjour, jeune dresseur !', 'Ah, {nom} ! Toujours en vadrouille ?', 'Salut ! Tes Pokémon ont l\'air en forme !'];
const RUSH = ['Oh là ! Doucement !', 'Hé ! On ne court pas en ville !', 'Whoa ! Tu m’as fait peur !', 'Attention, tu vas renverser quelqu’un !'];
const HELLO_SHOP = ['Bienvenue, {nom} !', 'Bonjour ! Je peux t\'aider ?', 'Entre, entre !'];
const CALLS = {
  Marchande: ['Pommes, oranges, ananas !', 'Tout frais, tout beau !', 'Approchez, approchez !'],
  Boulanger: ['Baguettes toutes chaudes !', 'Croissants du matin !', 'Le pain sort du four !'],
  Poissonnier: ['Poisson frais ! Pêché ce matin !', 'Sardines, maquereaux, approchez !', 'Pas de Magicarpe, promis !'],
  Crêpière: ['Crêpes ! Crêpes chaudes !', 'Sucre, caramel, sel de mer !'],
  Glacier: ['Glaces ! Fraise, vanille !', 'Une glace pour la route ?'],
  Cafetier: ['Un petit café ?', 'Croissant « Racaillou » tout frais !'],
  Barista: ['Expresso ! Ça réveille pour trois jours !', 'Un café bien serré ?'],
  Bouchère: ['Saucisses de Castelmijot !', 'Approchez, c\'est du bon !'],
  Fleuriste: ['Des fleurs ? Des fleurs !', 'Un bouquet pour ta maman ?'],
};
/* petites conversations « passe-partout » (habitants voisins sans dialogue écrit pour eux) : [qui parle (0 ou 1), texte] */
const SMALL = [
  [[0, 'Tu as vu le temps qu\'il fait ?'], [1, 'Parfait pour une sieste avec un Ronflex.']],
  [[0, 'Mon Chenipan a évolué ce matin !'], [1, 'Déjà ? Le mien mange encore mes rideaux.']],
  [[0, 'J\'ai croisé un Évoli sauvage hier.'], [1, 'Et tu l\'as attrapé ?'], [0, 'Non… c\'est lui qui m\'a suivi jusqu\'à la maison.']],
  [[0, 'Tu crois que la Team Pflicht va revenir ?'], [1, 'Pas tant qu\'il y aura des dresseurs comme ce petit, là.']],
  [[0, 'Mon Psykokwak a encore mal à la tête.'], [1, 'Essaie la camomille.'], [0, 'Il l\'a bue. Maintenant il a mal au ventre.']],
  [[0, 'On dit que Mew vit sur une île de l\'archipel.'], [1, 'On dit aussi que Magicarpe sait voler.'], [0, 'Bon. Faut pas tout croire.']],
  [[0, 'Ton Pokémon préféré ?'], [1, 'Celui qui ne mord pas.'], [0, 'Donc… aucun ?']],
  [[0, 'Il fait chaud, non ?'], [1, 'Demande à Salamèche : lui, il trouve qu\'il fait frais.']],
  [[0, 'J\'ai encore perdu mes clés.'], [1, 'Demande à Miaouss. Il ramasse tout ce qui brille.']],
  [[0, 'Tu as entendu ? Un dresseur collectionne les badges.'], [1, 'Tous les huit ? Il est courageux !'], [0, 'Ou un peu fou.']],
  [[0, 'Mon Roucool m\'a réveillé à cinq heures.'], [1, 'Le mien chante faux. Toute la rue est au courant.']],
  [[0, 'Ce soir, je fais une tarte aux baies.'], [1, 'Je passe ! … Par hasard, bien sûr.'], [0, 'Bien sûr.']],
];

/* ---------- les bulles ---------- */
const TEX = new Map();
function bubbleTex(text) {
  if (TEX.has(text)) return TEX.get(text);
  if (TEX.size > 160) { const [k, v] = TEX.entries().next().value; v.tex.dispose(); TEX.delete(k); }
  const FONT = '600 38px Fredoka, "Trebuchet MS", Arial, sans-serif', MAXW = 470, PAD = 24, LH = 46;
  const cv = document.createElement('canvas').getContext('2d'); cv.font = FONT;
  const lines = []; let cur = '';
  // (« ? », « ! », « : » restent collés au mot d'avant : espace insécable)
  for (const w of text.replace(/ ([?!:;»])/g, ' $1').split(' ')) { const t = cur ? cur + ' ' + w : w; if (cv.measureText(t).width > MAXW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur);
  const tw = Math.max(...lines.map(l => cv.measureText(l).width)), W = Math.ceil(tw + PAD * 2 + 8), H = lines.length * LH + PAD * 2 + 26;
  const tex = canvasTex(W, H, (g) => {
    g.fillStyle = '#ffffff'; g.strokeStyle = '#24160f'; g.lineWidth = 5;
    g.beginPath(); g.roundRect(4, 4, W - 8, H - 34, 26); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(W / 2 - 16, H - 32); g.lineTo(W / 2, H - 5); g.lineTo(W / 2 + 14, H - 32); g.fill(); g.stroke();
    g.fillRect(W / 2 - 13, H - 37, 25, 8);
    g.fillStyle = '#24160f'; g.font = FONT; g.textAlign = 'center'; g.textBaseline = 'middle';
    lines.forEach((l, i) => g.fillText(l, W / 2, PAD + 4 + LH * (i + 0.5)));
  });
  const o = { tex, w: W, h: H }; TEX.set(text, o); return o;
}
const nameOf = n => n.name || '';
const fill = (t, n, other) => t.replace(/\{nom\}/g, CTX.pname()).replace(/\{autre\}/g, other ? nameOf(other) : '');
/** fait dire une petite phrase à un PNJ (bulle + bouche qui bouge) */
function say(n, text, dur) {
  const v = n.vie, c = n.char; if (!v || !c) return;
  dur = dur || Math.max(2.6, Math.min(6.5, 1.6 + text.length * 0.055));
  if (!v.bub) { v.bub = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthWrite: false, depthTest: false })); v.bub.userData.noToon = true; v.bub.renderOrder = 22; v.bub.center.set(0.5, 0); scene.add(v.bub); }
  const b = bubbleTex(text); v.bub.material.map = b.tex; v.bub.material.needsUpdate = true; v.bw = b.w; v.bh = b.h;
  v.say = { t: dur, T: dur, talk: Math.min(dur * 0.8, 0.8 + text.length * 0.045) };
  c.shouting = true;
}
function endSay(n) { const v = n.vie; v.say = null; if (v.bub) v.bub.visible = false; if (n.char) n.char.shouting = false; }

/* ---------- qui fait quoi ---------- */
const SHOP_RE = /^(Marchande?|Boulanger|Poissonnier|Crêpière|Glacier|Cafetier|Barista|Bouchère|Fleuriste)$/;
/* les méchants (sbires, chefs de la Team), les champions et les personnages de l'histoire ne font pas la causette */
const FOE = /Sbire|Pflicht|Flichte|Champion|Maître|Conseil|Chef|Garde|Agent|Commandant|Général|Scientifique|Admin/;
const quiet = n => n.trainer || n.leader || n.still || n.mint || n.ctv || n.noVie || n.partnerOf || n.duo || /^rachat/.test(n.id || '') || /^qg/.test(n.room || '') || FOE.test(n.title || '');
const headOf = (n, out) => { const c = n.char, g = c.group.position, s = c.def.scale || 1; return out.set(g.x, g.y + (c.base === 'sit' ? 2.0 : 2.65) * s, g.z); };
function stateOf(n) {
  return n.vie = { idleT: 2 + Math.random() * 8, greetCd: 0, callCd: 4 + Math.random() * 8, far: true, lookN: null, lookT: 0, glance: null, glanceT: 0,
    pt: new THREE.Vector3(), say: null, bub: null, reply: null, group: null };
}

/** après spawnNPCs : forme les groupes de conversation (listes écrites + voisins proches) */
export function buildConvos(npcs) {
  for (const G of GROUPS) for (const m of G.m) if (m.vie) m.vie.group = null;
  GROUPS.length = 0;
  const byId = {}; for (const n of npcs) byId[n.id] = n;
  const used = new Set();
  for (const cv of CTX.CONVOS || []) {
    const m = cv.ids.map(id => byId[id]).filter(Boolean); if (m.length < 2) continue;
    GROUPS.push({ m, scripts: cv.lines, far: !!cv.far, face: cv.face !== false, last: -1, i: 0, script: null, timer: 2 + Math.random() * 5 });
    for (const n of m) used.add(n);
  }
  // voisins sans dialogue écrit pour eux : des habitants immobiles à moins de 7 m l'un de l'autre
  const free = npcs.filter(n => n.char && n.villager && !n.room && !used.has(n) && !n.wander && !quiet(n));
  for (let i = 0; i < free.length; i++) {
    const a = free[i]; if (used.has(a)) continue;
    let best = null, bd = 7;
    for (let j = i + 1; j < free.length; j++) { const b = free[j]; if (used.has(b) || (a.room || '') !== (b.room || '')) continue;
      const d = a.char.group.position.distanceTo(b.char.group.position); if (d < bd) { bd = d; best = b; } }
    if (!best) continue;
    used.add(a); used.add(best);
    GROUPS.push({ m: [a, best], scripts: SMALL, far: false, face: bd < 5, last: -1, i: 0, script: null, timer: 3 + Math.random() * 8, small: true });
  }
  for (const G of GROUPS) {
    for (const n of G.m) (n.vie || stateOf(n)).group = G;
    // debout et pas trop loin : ils se tournent l'un vers l'autre (ils y reviennent après avoir regardé le joueur)
    if (G.face) for (const n of G.m) { if (n.pose || n.still || n.wander) continue;
      const o = G.m.find(k => k !== n), a = n.char.group.position, b = o.char.group.position; if (a.distanceTo(b) > 9) continue;
      n.ry = Math.atan2(b.x - a.x, b.z - a.z); n.char.group.rotation.y = n.ry; }
  }
}

/* ---------- chaque image ---------- */
const _ph = new THREE.Vector3(), _v = new THREE.Vector3();
let gap = 0, pairT = 0, lastX = null, lastZ = 0, pSpeed = 0;
const pairCd = new Map();
export function updateVie(dt, p) {
  if (!CTX || !p) return;
  const { ADV } = CTX, inB = document.body.classList.contains('in-battle'), hush = inB || ADV.lock || !!ADV.cine;
  _ph.set(p.tpos.x, p.tpos.y + 2.5, p.tpos.z);
  if (lastX !== null && dt > 0) { const sp = Math.hypot(p.tpos.x - lastX, p.tpos.z - lastZ) / dt; pSpeed = Math.max(pSpeed - dt * 12, sp > 40 ? 0 : sp); }   // vitesse du joueur (pic tenu un instant ; un saut de téléportation ne compte pas)
  lastX = p.tpos.x; lastZ = p.tpos.z;
  gap -= dt; let shown = 0;
  for (const n of ADV.npcs) {
    const c = n.char; if (!c) continue;
    const v = n.vie || stateOf(n), g = c.group.position;
    const on = c.active && c.group.visible && !n.camHid;
    if (!on) { if (v.say) endSay(n); c.lookAtPt = null; continue; }
    const d = Math.hypot(p.tpos.x - g.x, p.tpos.z - g.z), dy = Math.abs(p.tpos.y - g.y);
    v.d = dy < 5 ? d : 999;
    // --- la bulle ---
    if (v.say) {
      v.say.t -= dt; if (v.say.T - v.say.t > v.say.talk) c.shouting = false;
      if (v.say.t <= 0 || hush || ADV.talking === n || v.d > 45) endSay(n);
      else {
        const b = v.bub, age = v.say.T - v.say.t, k = Math.min(1, age * 7) * Math.min(1, v.say.t * 5);
        b.visible = true; shown++;
        headOf(n, b.position); b.position.y += 0.55 * (c.def.scale || 1);
        const dist = Math.max(1, Math.min(2.6, camera.position.distanceTo(b.position) / 13)) * 0.0064;   // lisible de loin comme de près
        b.scale.set(v.bw * dist * k, v.bh * dist * k, 1);
      }
    }
    if (v.reply && (v.reply.t -= dt) <= 0) { const r = v.reply; v.reply = null; if (!hush && !v.say) { say(n, r.text); v.lookN = r.to; v.lookT = 2.6; } }
    // --- le regard ---
    v.lookT -= dt; v.glanceT -= dt;
    let look = null;
    if (ADV.talking === n || (d < 4.5 && dy < 4)) look = _ph;
    else if (v.lookN && v.lookT > 0 && v.lookN.char && v.lookN.char.group.visible) look = headOf(v.lookN, v.pt);
    else if (v.d < 8 && !(v.group && v.group.script)) look = _ph;
    else if (v.glance && v.glanceT > 0) look = v.glance;
    c.lookAtPt = ADV.cine && ADV.talking !== n ? null : look;   // (cinématique : on ne détourne pas les regards de la mise en scène)
    if (hush || n.trainer || n.leader) continue;
    // --- saluer le joueur qui arrive ---
    if (v.d > 10) v.far = true;
    v.greetCd -= dt; v.callCd -= dt;
    if (!quiet(n) && v.far && v.d < 6 && v.greetCd <= 0 && gap <= 0 && !v.say && !(v.group && v.group.script)) {
      v.far = false; v.greetCd = 50 + Math.random() * 40; gap = 2.2;
      const pool = SHOP_RE.test(n.title || '') ? HELLO_SHOP : HELLO;
      say(n, fill(pool[Math.floor(Math.random() * pool.length)], n));
      c.expr('joy', 1.8, 0.8);
      if (!n.pose && !n.still && !n.walk && Math.random() < 0.6) c.play('wave');
    } else if (v.d < 6) v.far = false;
    // --- le joueur passe en courant tout près : sursaut ---
    if (!quiet(n) && v.d < 3.2 && pSpeed > 11 && !v.say && (v.rushCd || 0) <= 0) {
      v.rushCd = 25; c.emote('!', 1.2); c.expr('sorrow', 1.2, 0.7); say(n, RUSH[Math.floor(Math.random() * RUSH.length)], 2.4);
      if (!n.pose && !n.still && !n.walk) c.play('hit');
    } else if (v.rushCd > 0) v.rushCd -= dt;
    // --- les marchands appellent les clients ---
    const calls = CALLS[(n.title || '').replace(/^Marchand$/, 'Marchande')];
    if (calls && v.d > 6 && v.d < 20 && v.callCd <= 0 && gap <= 0 && !v.say && shown < 4) {
      v.callCd = 11 + Math.random() * 10; gap = 1.5; say(n, calls[Math.floor(Math.random() * calls.length)]);
      if (!n.pose && !n.still && Math.random() < 0.5) c.play('wave');
    }
    // --- regarder autour de soi ---
    if ((v.idleT -= dt) <= 0 && !n.walk) {
      v.idleT = 5 + Math.random() * 9;
      const r = Math.random();
      if (r < 0.5) { const a = c.group.rotation.y + (Math.random() - 0.5) * 2; v.glance = (v.glance || new THREE.Vector3()).set(g.x + Math.sin(a) * 6, g.y + 1.4 + Math.random() * 2.2, g.z + Math.cos(a) * 6); v.glanceT = 1.5 + Math.random() * 2; }
      else if (r < 0.8) { let best = null, bd = 15; for (const o of ADV.npcs) { if (o === n || !o.char || !o.char.active || !o.char.group.visible) continue; const dd = o.char.group.position.distanceTo(g); if (dd < bd) { bd = dd; best = o; } } if (best) { v.lookN = best; v.lookT = 2 + Math.random() * 2; } }
      else if (r < 0.9 && !(v.group && v.group.script) && v.d < 25) c.emote(Math.random() < 0.7 ? '♪' : '…', 1.6);
      else c.expr(Math.random() < 0.5 ? 'fun' : 'joy', 1.5, 0.6);
    }
  }
  // --- les conversations ---
  for (const G of GROUPS) updateGroup(G, dt, hush, shown);
  // --- les promeneurs disent bonjour aux habitants qu'ils croisent ---
  if ((pairT -= dt) <= 0 && !hush) {
    pairT = 0.5;
    for (const [k, t] of pairCd) if (t < performance.now()) pairCd.delete(k);
    for (const w of ADV.npcs) {
      if (!w.wander || !w.char || !w.char.active || !w.vie || w.vie.say || w.vie.d > 30 || !w.name) continue;
      for (const o of ADV.npcs) {
        if (o === w || !o.char || !o.char.active || !o.char.group.visible || !o.vie || o.vie.say || o.vie.reply || quiet(o) || !o.name || (o.vie.group && o.vie.group.script)) continue;
        if (o.anon || o.char.group.position.distanceTo(w.char.group.position) > 7) continue;
        const key = w.id + '|' + o.id; if (pairCd.has(key)) continue;
        pairCd.set(key, performance.now() + 90000);
        say(w, `Bonjour, ${o.name} !`); w.vie.lookN = o; w.vie.lookT = 2.5; w.char.expr('joy', 1.5, 0.7);
        o.vie.lookN = w; o.vie.lookT = 3.5; o.vie.reply = { t: 1.4, text: ['Salut, {autre} !', 'Bonjour, {autre} ! Belle journée !', 'Oh, {autre} ! Ça va ?'][Math.floor(Math.random() * 3)].replace('{autre}', w.name), to: w };
        break;
      }
    }
  }
}
function updateGroup(G, dt, hush, shown) {
  const m = G.m, P = CTX.P();
  const on = m.every(n => n.char && n.char.active && n.char.group.visible && !n.camHid && n.vie);
  const near = on && m.some(n => n.vie.d < (G.far ? 45 : 32));
  const busy = !on || hush || m.some(n => n.vie.d < 3.5 || CTX.ADV.talking === n);
  if (!near || busy) { if (G.script && !near) { G.script = null; G.timer = 3; } else G.timer = Math.max(G.timer, 1.2); if (!near) return; }
  if ((G.timer -= dt) > 0) return;
  if (!G.script) {
    if (shown >= 4) { G.timer = 1; return; }
    let k = Math.floor(Math.random() * G.scripts.length); if (k === G.last && G.scripts.length > 1) k = (k + 1) % G.scripts.length;
    G.last = k; G.script = G.scripts[k]; G.i = 0;
  }
  const line = G.script[G.i];
  if (!line) { G.script = null; G.timer = 7 + Math.random() * 10; for (const n of m) if (Math.random() < 0.35) n.char.expr(Math.random() < 0.5 ? 'joy' : 'fun', 1.6, 0.8); return; }
  const sp = m[line[0]] || m[0], others = m.filter(n => n !== sp), text = fill(line[1], sp, others[0]);
  if (sp.vie.say) { G.timer = 0.4; return; }
  say(sp, text); const dur = sp.vie.say.T;
  sp.vie.lookN = others[0]; sp.vie.lookT = dur;
  for (const o of others) { o.vie.lookN = sp; o.vie.lookT = dur + 0.8; }
  if (!sp.pose && !sp.still && Math.random() < 0.45) sp.char.play('talk');
  else sp.char.expr('fun', dur * 0.8, 0.45);
  G.i++; G.timer = dur + 0.35;
  void P;
}
