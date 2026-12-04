/* =====================================================================
   LE VOL VERS LE GRAND NORD : ce qui se passe autour de l'avion
   Tiré au hasard à chaque vol :
   - des vols de Pokémon oiseaux qui croisent l'avion (devant la caméra)
   - un grand Pokémon qui escorte l'avion, visible par le hublot
   - montgolfières, arc-en-ciel, éclairs dans la mer de nuages
   - Pokémon des glaces, aurores boréales au-dessus de la mer blanche
   - et parfois un Pokémon légendaire…
   Les positions sont en coordonnées locales de la scène du vol (l'avion
   avance selon +x, le côté hublot est +z).
   ===================================================================== */
import { THREE, camera, TAU, smooth, canvasTex, monTexture, glowTex, softTex } from './core.js';

const WARM = [16, 17, 18, 21, 22, 276, 277, 278, 279, 396, 397, 12, 441, 333, 627];
const HIGH = [334, 227, 468, 149, 18, 22, 279, 628, 663];
const COLD = [225, 373, 149, 334, 715, 468, 144];
const ESCORT = [149, 334, 468, 373, 6, 445, 635];
const RARE = [[249, 'Lugia'], [384, 'Rayquaza'], [144, 'Artikodin'], [145, 'Électhor'], [151, 'Mew']];
const NAMES = { 16: 'Roucool', 17: 'Roucoups', 18: 'Roucarnage', 21: 'Piafabec', 22: 'Rapasdepic', 276: 'Nirondelle', 277: 'Hélédelle', 278: 'Goélise', 279: 'Bekipan', 396: 'Étourmi', 397: 'Étourvol', 12: 'Papilusion', 441: 'Pijako', 333: 'Tylton', 627: 'Furaiglon', 334: 'Altaria', 227: 'Airmure', 468: 'Togekiss', 149: 'Dracolosse', 628: 'Gueriaigle', 663: 'Flambusard', 225: 'Cadoizo', 373: 'Drattak', 715: 'Bruyverne', 144: 'Artikodin', 6: 'Dracaufeu', 445: 'Carchacrok', 635: 'Trioxhydre' };
// taille à l'écran (en mètres) des grands Pokémon
const BIG = { 149: 7, 334: 6, 468: 5.5, 373: 7, 6: 7, 445: 7, 635: 7, 249: 16, 384: 22, 144: 9, 145: 9, 151: 3, 715: 6, 18: 4.2, 22: 4, 279: 3.6, 628: 4.5, 663: 4, 227: 4.4 };

/* couloirs de passage, selon le plan de caméra en cours : [départ, arrivée] relatifs à l'avion (x devant, y haut, z côté hublot) */
const LANES = [
  () => [[95, 2 + Math.random() * 10, -24 + Math.random() * 30], -70],    // derrière l'avion, à gauche
  () => [[80, -2 + Math.random() * 9, -14 - Math.random() * 18], -80],    // caméra de côté (z −40) : ils passent devant l'objectif
  () => [[130, -8 + Math.random() * 18, -10 + Math.random() * 40], -70],  // vue d'en haut
  () => [[70, 0 + Math.random() * 6, 9 + Math.random() * 16], -40],       // par le hublot
  () => [[60, -4 + Math.random() * 10, 16 + Math.random() * 20], -140],   // caméra de l'autre côté (z +48)
  () => [[170, 4 + Math.random() * 26, -30 + Math.random() * 60], -110],  // derrière, en hauteur
];

function spriteOf(dex, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dex, Math.random() < 0.02), transparent: true, alphaTest: 0.08, fog: false }));
  s.userData.noToon = true; s.userData.k = size; s.scale.set(size, size, 1); return s;
}
const pick = a => a[Math.floor(Math.random() * a.length)];

/** prépare un vol (à appeler avant le décollage : les images ont le temps de se charger) */
export function planFlight(S, toast) {
  if (S.ev) { S.root.remove(S.ev); S.ev.traverse(o => { if (o.material) { o.material.dispose(); } }); }
  const ev = new THREE.Group(); S.root.add(ev); S.ev = ev;
  const flocks = [], fixed = [], fx = [], said = new Set();
  let lastSay = -99, nowT = 0;
  const say = (key, txt, minor) => { if (said.has(key) || (minor && nowT - lastSay < 5)) return; said.add(key); lastSay = nowT; toast(txt, 4200); };
  // réserve de sprites pour les vols (on les recycle)
  const pool = []; for (let i = 0; i < 46; i++) { const s = spriteOf(16, 2); s.visible = false; ev.add(s); pool.push(s); }
  const preload = new Map(); const tex = dex => { if (!preload.has(dex)) preload.set(dex, monTexture(dex, false)); return preload.get(dex); };
  for (const d of [...WARM, ...HIGH, ...COLD, ...ESCORT]) tex(d);

  // la trame du vol : un vol d'oiseaux toutes les 2 à 4 s, plus les grands moments
  const plan = [];
  for (let t = 1.2; t < 32; t += 2 + Math.random() * 2) plan.push({ t, kind: 'flock' });
  const escort = pick(ESCORT), rare = Math.random() < 0.35 ? pick(RARE) : null;
  plan.push({ t: 17.6, kind: 'escort', dex: escort });   // le plan du hublot (k 0,5 → 0,64)
  if (rare) plan.push({ t: rare[0] === 145 ? 14.6 : 25.6, kind: 'rare', dex: rare[0], name: rare[1] });
  plan.sort((a, b) => a.t - b.t);
  let next = 0;

  // montgolfières au-dessus des îles
  if (Math.random() < 0.75) {
    const stripes = ['#e3350d', '#ffd23a', '#2a75bb', '#4fbf5a', '#ff7ab8', '#ffffff'];
    for (let i = 0; i < 7; i++) {
      const a = pick(stripes), b = pick(stripes.filter(c => c !== a));
      const tx = canvasTex(64, 128, (c, W, H) => { for (let k = 0; k < 8; k++) { c.fillStyle = k % 2 ? a : b; c.fillRect(k * W / 8, 0, W / 8 + 1, H); } c.fillStyle = 'rgba(0,0,0,0.15)'; c.fillRect(0, H * 0.82, W, H * 0.18); });
      const g = new THREE.Group(), r = 7 + Math.random() * 4;
      const env = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.7 })); env.scale.y = 1.2; g.add(env);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(r * 0.72, r * 0.9, 18, 1, true).rotateX(Math.PI), env.material); cone.position.y = -r * 1.25; g.add(cone);
      const bk = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.6, 2.2), new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.9 })); bk.position.y = -r * 2.05; g.add(bk);
      const flame = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffb040', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); flame.scale.setScalar(3); flame.position.y = -r * 1.65; flame.userData.noToon = true; g.add(flame);
      const kx = 0.06 + i * 0.035, x = kx * 3700 + 60 + Math.random() * 140, side = Math.random() < 0.5 ? -1 : 1;
      g.position.set(x, 150 + 270 * smooth(0, 0.3, kx) + (Math.random() - 0.4) * 30, side * (30 + Math.random() * 70)); ev.add(g);
      fixed.push({ g, y: g.position.y, ph: Math.random() * 6, flame });
    }
  }
  // un arc-en-ciel droit devant, que l'avion traverse
  if (Math.random() < 0.7) {
    const tx = canvasTex(8, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); ['#ff3030', '#ff9a20', '#ffe830', '#40d040', '#3090ff', '#6040d0', '#a040c0'].forEach((col, i) => gr.addColorStop(i / 6, col)); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
    const arc = new THREE.Mesh(new THREE.RingGeometry(150, 185, 64, 1, 0, Math.PI), new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: 0.32, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    // la texture va de l'intérieur à l'extérieur de l'anneau
    const uv = arc.geometry.attributes.uv, pos = arc.geometry.attributes.position; for (let i = 0; i < uv.count; i++) { const rr = Math.hypot(pos.getX(i), pos.getY(i)); uv.setXY(i, 0.5, (rr - 150) / 35); }
    arc.rotation.y = Math.PI / 2; arc.position.set(1900, 250, 0); arc.userData.noToon = true; ev.add(arc);
    fx.push((k, t, P) => { arc.material.opacity = 0.42 * smooth(40, 260, Math.abs(P.x - arc.position.x)); });
    fx.push((k) => { if (k > 0.42 && k < 0.5) say('arc', '🎙️ « Regardez droit devant : un arc-en-ciel au-dessus des nuages ! »', true); });
  }
  // des éclairs au cœur de la mer de nuages
  const bolts = []; for (let i = 0; i < 3; i++) { const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#cfe4ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); b.userData.noToon = true; ev.add(b); bolts.push({ b, t: 0 }); }
  // des aurores boréales au-dessus de la mer blanche
  const auroraT = canvasTex(256, 64, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(120,255,200,0)'); gr.addColorStop(0.55, 'rgba(110,255,190,0.9)'); gr.addColorStop(0.8, 'rgba(90,200,255,0.6)'); gr.addColorStop(1, 'rgba(160,100,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); for (let x = 0; x < W; x += 3) { c.fillStyle = `rgba(255,255,255,${Math.random() * 0.25})`; c.fillRect(x, 0, 1, H); } });
  auroraT.wrapS = THREE.RepeatWrapping;
  const auroras = [];
  for (let i = 0; i < 3; i++) {
    const geo = new THREE.PlaneGeometry(2400, 260, 64, 1), p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) { const x = p.getX(j); p.setZ(j, Math.sin(x * 0.004 + i) * 220 + Math.sin(x * 0.011 + i * 2) * 60); }
    const t = auroraT.clone(); t.needsUpdate = true; t.repeat.set(3, 1);
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
    m.position.set(4200 + i * 260, 760 + i * 70, -300 + i * 300); m.rotation.y = Math.PI / 2 + (i - 1) * 0.35; m.userData.noToon = true; ev.add(m); auroras.push(m);
  }
  // les flocons de neige qui défilent sur le hublot, vers la fin
  let escortS = null, rareS = null;

  const take = () => pool.find(s => !s.visible);
  function flock(t, k, shot) {
    const cold = k > 0.58, list = cold ? COLD.filter(d => d !== 144) : k > 0.3 ? HIGH : WARM, dex = pick(list), big = BIG[dex] || 2.6;
    const n = big > 5 ? 1 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 5), [st, endX] = LANES[shot]();
    const dur = 3.4 + Math.random() * 1.6, f = { t0: t, dur, birds: [] };
    for (let i = 0; i < n; i++) {
      const s = take(); if (!s) break;
      s.material.map = tex(dex); s.material.needsUpdate = true; s.visible = true;
      const sz = big * (0.85 + Math.random() * 0.3); s.userData.k = sz;
      // en V : le chef devant, les autres en retrait
      const row = Math.ceil(i / 2), sd = i % 2 ? 1 : -1;
      f.birds.push({ s, a: [st[0] + row * 5, st[1] + row * 0.8 + Math.random(), st[2] + sd * row * 3.2], dx: endX - st[0], dy: (Math.random() - 0.5) * 4, ph: Math.random() * 6, rate: 8 + Math.random() * 4 });
    }
    if (f.birds.length) flocks.push(f);
    if (!said.has('vol' + dex) && Math.random() < 0.45 && Math.abs(k - 0.05) > 0.05 && Math.abs(k - 0.34) > 0.04 && Math.abs(k - 0.6) > 0.04 && Math.abs(k - 0.7) > 0.04 && Math.abs(k - 0.86) > 0.04)
      say('vol' + dex, `🎙️ « ${shot === 3 ? 'Par le hublot' : 'Juste à côté de nous'} : ${n > 1 ? (/^[AEIOUÉ]/.test(NAMES[dex] || 'P') ? "un vol d'" : 'un vol de ') : 'un '}${NAMES[dex] || 'Pokémon'} ! »`, true);
  }

  /** à appeler à chaque image du vol */
  function update(k, t, dt, P, shot) {
    nowT = t;
    while (next < plan.length && plan[next].t <= t) {
      const e = plan[next++];
      if (e.kind === 'flock') flock(t, k, shot);
      else if (e.kind === 'escort') { escortS = { s: spriteOf(e.dex, BIG[e.dex] || 6), t0: t, dex: e.dex }; ev.add(escortS.s); say('escort', `🎙️ « Regardez par le hublot : un ${NAMES[e.dex]} escorte notre avion ! »`); }
      else if (e.kind === 'rare') { rareS = { s: spriteOf(e.dex, BIG[e.dex] || 10), t0: t, dex: e.dex }; ev.add(rareS.s); say('rare', `✨ Incroyable… ${e.name} vole juste à côté de l'avion !`); }
    }
    // le sens du vol à l'écran : on retourne l'image si l'avion va vers la droite
    camera.updateMatrixWorld(); const flip = camera.matrixWorld.elements[0] > 0 ? -1 : 1;
    for (let i = flocks.length - 1; i >= 0; i--) {
      const f = flocks[i], q = (t - f.t0) / f.dur;
      if (q >= 1) { for (const b of f.birds) b.s.visible = false; flocks.splice(i, 1); continue; }
      for (const b of f.birds) {
        const s = b.s, flap = 0.78 + Math.abs(Math.sin(t * b.rate + b.ph)) * 0.32;
        s.position.set(P.x + b.a[0] + b.dx * q, P.y + b.a[1] + b.dy * q + Math.sin(t * 2 + b.ph) * 0.6, P.z + b.a[2] + Math.sin(t * 1.3 + b.ph) * 0.8);
        s.scale.set(s.userData.k * flip, s.userData.k * flap, 1);
        s.material.opacity = Math.min(1, q * 8, (1 - q) * 8);
      }
    }
    // l'escorte : elle arrive, vole à côté du hublot, puis s'envole
    if (escortS) {
      const q = t - escortS.t0, s = escortS.s, kk = s.userData.k, inQ = smooth(0, 1.6, q), outQ = smooth(3.8, 5.2, q);
      s.position.set(P.x + 9 + (1 - inQ) * 60 - outQ * 10, P.y + 3 + Math.sin(t * 2.2) * 0.8 + outQ * 40, P.z + 15 + Math.sin(t * 1.1) * 1.2 + outQ * 20);
      s.scale.set(kk * flip, kk * (0.86 + Math.abs(Math.sin(t * 5)) * 0.2), 1);
      if (q > 5.6) { ev.remove(s); s.material.dispose(); escortS = null; }
    }
    // le légendaire : il traverse le ciel en longeant l'avion
    if (rareS) {
      const q = (t - rareS.t0) / 5, s = rareS.s, kk = s.userData.k;
      s.position.set(P.x + 120 - q * 200, P.y + 10 + Math.sin(q * Math.PI) * 6, P.z + (rareS.dex === 145 ? -40 : 30));
      s.scale.set(kk * flip, kk * (0.9 + Math.abs(Math.sin(t * 3)) * 0.12), 1);
      s.material.opacity = Math.min(1, q * 6, (1 - q) * 6);
      if (q >= 1) { ev.remove(s); s.material.dispose(); rareS = null; }
    }
    // montgolfières qui flottent
    for (const b of fixed) { b.g.position.y = b.y + Math.sin(t * 0.7 + b.ph) * 1.5; b.flame.material.opacity = 0.6 + Math.random() * 0.4; }
    // éclairs dans les nuages (k 0,3 → 0,55)
    for (const o of bolts) {
      o.t -= dt;
      if (o.t <= 0 && k > 0.3 && k < 0.55 && Math.random() < dt * 0.6) { o.t = 0.35; o.b.position.set(P.x + 150 + Math.random() * 350, 260 + Math.random() * 40, P.z + (Math.random() - 0.5) * 500); o.b.scale.setScalar(160 + Math.random() * 120); }
      o.b.material.opacity = o.t > 0 ? (Math.sin(o.t * 60) > 0 ? 0.9 : 0.25) * (o.t / 0.35) : 0;
    }
    // aurores
    const ao = 0.55 * smooth(0.6, 0.72, k);
    for (let i = 0; i < auroras.length; i++) { const m = auroras[i]; m.material.opacity = ao * (0.7 + 0.3 * Math.sin(t * 0.8 + i)); m.material.map.offset.x = t * 0.02 * (i % 2 ? 1 : -1); }
    if (k > 0.76 && k < 0.84 && !rare) say('aurore', '🎙️ « Une aurore boréale ! Le Grand Nord nous souhaite la bienvenue. »', true);
    for (const f of fx) f(k, t, P);
  }
  return update;
}
