/* =====================================================================
   ÉNIGMES DES ARÈNES
   - Roche (Galetville)   : pousser deux rochers sur des dalles → la porte de pierre s'ouvre
   - Eau (Port-Brume)     : tourner les vannes dans l'ordre des fontaines → le pont se lève
   - Électrik (Mont-Éclair) : interrupteurs « à voisins » → la clôture électrique se coupe
   - Feu (Castelmijot)    : la recette du cassoulet → le passe-plat s'ouvre
   - Combat (Lacsérène)   : frapper les mannequins dans l'ordre des ceintures → les portes du dojo coulissent
   Chaque énigme bloque le hall d'entrée (z > 20) ; une fois résolue, c'est sauvegardé.
   ===================================================================== */
import { THREE, G, TAU } from './core.js';

let C = null;                    // contexte fourni par l'aventure (dialogues, toasts, drapeaux, sons…)
export const PUZZLES = [];
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
function mesh(g, geo, mat, x = 0, y = 0, z = 0) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; g.add(m); return m; }
function addBox(room, x0, x1, z0, z1) { const b = { x0: room.x + x0, x1: room.x + x1, z0: room.z + z0, z1: room.z + z1 }; room.boxes.push(b); return b; }
function removeBox(room, b) { const i = room.boxes.indexOf(b); if (i >= 0) room.boxes.splice(i, 1); }
function spot(room, lx, lz, prompt, act) { const s = { x: room.x + lx, z: room.z + lz, prompt, act, lines: [] }; C.signs.push(s); return s; }
function plaque(room, g, lx, lz, lines, col = '#c9a04a') {
  const p = new THREE.Group(); p.position.set(lx, 0, lz); g.add(p);
  mesh(p, new THREE.BoxGeometry(0.25, 2.2, 0.25), M('#3a2a1a'), 0, 1.1, 0);
  mesh(p, new THREE.BoxGeometry(2.4, 1.5, 0.2), M(col, { metalness: 0.5, roughness: 0.35 }), 0, 2.3, 0);
  mesh(p, new THREE.BoxGeometry(2.0, 1.1, 0.05), M('#fff6d8', { emissive: '#ffe9a0', emissiveIntensity: 0.25 }), 0, 2.3, 0.12);
  room.boxes.push({ x0: room.x + lx - 0.4, x1: room.x + lx + 0.4, z0: room.z + lz - 0.4, z1: room.z + lz + 0.4 });
  spot(room, lx, lz + 0.6, 'Lire la plaque de l\'énigme', async () => { for (const l of lines) await C.say(null, l); });
}
/** marque l'énigme comme résolue (sauvegarde + petite fête) */
function solved(P, quiet) {
  if (P.done) return; P.done = true; P.open(quiet);
  if (!quiet) { C.flags()[P.flag] = true; C.save(); C.jingle(); C.toast(P.win, 4500); }
}

/* ===================== 1) ARÈNE ROCHE : rochers et dalles ===================== */
function rockPuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene', badge: 'badge1', done: false, title: 'Énigme : pousse les rochers', hint: 'Pousse les deux rochers sur les dalles dorées pour ouvrir la porte de pierre', win: '🪨 Clac ! Les deux dalles sont enfoncées : la porte de pierre s\'ouvre !' };
  const rockM = M('#7d7266', { roughness: 0.9 }), rock2 = M('#6a6054', { roughness: 0.9 });
  // mur de pierre en travers de l'Arène, avec une porte massive au milieu
  for (const [x0, x1] of [[-26, -3], [3, 26]]) {
    mesh(g, new THREE.BoxGeometry(x1 - x0, 4.6, 2), rockM, (x0 + x1) / 2, 2.3, 20);
    for (let x = x0 + 1.5; x < x1; x += 3.2) { const r = mesh(g, new THREE.DodecahedronGeometry(1.1 + ((x * 7) % 3) * 0.2, 0), rock2, x, 4.9, 20 + (((x * 13) % 5) - 2) * 0.15); r.rotation.set(x, x * 2, 0); }
    addBox(room, x0, x1, 19, 21);
  }
  const slab = mesh(g, new THREE.BoxGeometry(6.2, 4.6, 1.6), M('#8a7d6b', { roughness: 0.8 }), 0, 2.3, 20);
  for (let i = 0; i < 3; i++) mesh(slab, new THREE.BoxGeometry(5.6, 0.12, 0.1), M('#5a5046'), 0, -1.4 + i * 1.4, 0.82);
  const emb = mesh(slab, new THREE.OctahedronGeometry(0.7, 0), M('#d9c9a8', { emissive: '#ffcf5a', emissiveIntensity: 0.4, metalness: 0.5 }), 0, 0.6, 0.9); emb.scale.y = 1.4;
  const gate = addBox(room, -3.1, 3.1, 19, 21);
  // dalles dorées
  const plates = [[-12, 24.2], [12, 24.2]].map(([x, z]) => {
    const m = mesh(g, new THREE.CylinderGeometry(1.7, 1.8, 0.05, 24), M('#c9a04a', { metalness: 0.6, roughness: 0.3, emissive: '#ffcf5a', emissiveIntensity: 0.15 }), x, 0.025, z);   // dalle plate : on marche dessus, pas dedans
    mesh(g, new THREE.RingGeometry(1.8, 2.05, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0.6 }), x, 0.06, z);
    return { x, z, m, taken: false };
  });
  // les deux rochers à pousser
  const R = 1.5, start = [[-6, 29.5], [12, 31]];
  const rocks = start.map(([x, z]) => { const m = mesh(g, new THREE.DodecahedronGeometry(R, 1), M('#9a8f80', { roughness: 0.85 }), x, R * 0.9, z); m.scale.y = 0.9; return { x, z, m, locked: false }; });
  plaque(room, g, -5.5, 34.6, ['« Seul celui qui sait déplacer les montagnes peut affronter Max. »', 'Pousse les deux rochers sur les {b}dalles dorées{/b} : marche simplement contre un rocher pour le faire rouler.', 'Un rocher coincé ? Le {b}levier{/b} près du mur les remet à leur place.']);
  // levier de réinitialisation
  const lv = new THREE.Group(); lv.position.set(-21, 0, 33); g.add(lv); mesh(lv, new THREE.BoxGeometry(1.2, 0.6, 1.2), M('#5a5046'), 0, 0.3, 0); const stick = mesh(lv, new THREE.CylinderGeometry(0.1, 0.1, 1.8, 8), M('#8a5a32'), 0, 1.3, 0); stick.rotation.z = 0.5; mesh(stick, new THREE.SphereGeometry(0.25, 10, 8), M('#e3350d'), 0, 0.95, 0);
  room.boxes.push({ x0: room.x - 21.7, x1: room.x - 20.3, z0: room.z + 32.3, z1: room.z + 33.7 });
  spot(room, -21, 34, 'Actionner le levier (remettre les rochers)', async () => {
    if (P.done) return C.say(null, 'La porte est déjà ouverte. Le levier fait « clic »… pour rien.');
    stick.rotation.z = -0.5; setTimeout(() => { stick.rotation.z = 0.5; }, 600);
    rocks.forEach((r, i) => { r.locked = false; r.x = start[i][0]; r.z = start[i][1]; }); plates.forEach(pl => { pl.taken = false; pl.m.material.emissiveIntensity = 0.15; });
    C.sfx('door', 0.5); await C.say(null, 'Grrrrr… Les rochers reviennent à leur place.');
  });
  let pushT = 0;
  P.update = (dt, p) => {
    const lx = p.tpos.x - room.x, lz = p.tpos.z - room.z, need = R + 0.5;
    if (P.anim !== undefined && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 0.6); slab.position.y = 2.3 - P.anim * 4.8; }
    for (const r of rocks) {
      const dx = r.x - lx, dz = r.z - lz, d = Math.hypot(dx, dz);
      if (d < need) {
        let moved = false;
        if (!r.locked && !P.done) {
          const ax = Math.abs(dx) > Math.abs(dz), pen = need - Math.abs(ax ? dx : dz), nx = r.x + (ax ? Math.sign(dx) * pen : 0), nz = r.z + (ax ? 0 : Math.sign(dz) * pen);
          if (free(nx, nz, r)) { r.m.rotation[ax ? 'z' : 'x'] += (ax ? -Math.sign(dx) : Math.sign(dz)) * pen / R; r.x = nx; r.z = nz; moved = true; if ((pushT -= dt) <= 0) { pushT = 0.35; C.sfx('step', 0.25); } }
        }
        if (!moved) { const k = need / (d || 0.001); p.tpos.x = room.x + r.x - dx * k; p.tpos.z = room.z + r.z - dz * k; }
      }
      if (!r.locked) for (const pl of plates) if (!pl.taken && Math.hypot(r.x - pl.x, r.z - pl.z) < 1.5) { r.x = pl.x; r.z = pl.z; r.locked = pl.taken = true; pl.m.material.emissiveIntensity = 1.2; C.sfx('confirm', 0.6); C.toast('✨ Le rocher s\'enfonce dans la dalle !', 2000); }
      r.m.position.set(r.x, R * 0.9 - (r.locked ? 0.25 : 0), r.z);
    }
    if (!P.done && plates.every(pl => pl.taken)) solved(P);
  };
  function free(x, z, self) {
    if (x < -22.5 || x > 22.5 || z < 22.6 || z > 34.2) return false;
    if (Math.abs(x) < 5 && z > 32.2) return false;   // on ne bouche pas la porte d'entrée
    for (const o of rocks) if (o !== self && Math.hypot(o.x - x, o.z - z) < R * 2) return false;
    for (const b of room.boxes) { const bx = b.x0 - room.x, bx1 = b.x1 - room.x, bz = b.z0 - room.z, bz1 = b.z1 - room.z; if (x > bx - R && x < bx1 + R && z > bz - R && z < bz1 + R && bz > 21.5) return false; }
    return true;
  }
  P.open = quiet => { removeBox(room, gate); if (quiet) { slab.position.y = -2.5; P.anim = 1; rocks.forEach((r, i) => { r.x = plates[i].x; r.z = plates[i].z; r.locked = true; plates[i].taken = true; plates[i].m.material.emissiveIntensity = 1.2; r.m.position.set(r.x, R * 0.9 - 0.25, r.z); }); } else P.anim = 0; };
  P.focus = () => { const r = rocks.find(o => !o.locked); return r ? room.toWorld(r.x, r.z) : room.toWorld(0, 20); };
  return P;
}

/* ===================== 2) ARÈNE EAU : vannes et fontaines ===================== */
function waterPuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene2', badge: 'badge2', done: false, title: 'Énigme : les trois vannes', hint: 'Observe l\'ordre des fontaines, puis tourne les vannes dans le même ordre', win: '🌊 Glouglou… Le pont de bois sort de l\'eau !' };
  const waterM = new THREE.MeshStandardMaterial({ color: '#2f9bd6', emissive: '#1a6fa8', emissiveIntensity: 0.35, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.9 });
  const w = mesh(g, new THREE.PlaneGeometry(36, 4.6).rotateX(-Math.PI / 2), waterM, 0, 0.14, 21.2); w.receiveShadow = true; w.castShadow = false;
  for (const z of [18.75, 23.65]) mesh(g, new THREE.BoxGeometry(36.4, 0.5, 0.5), M('#cfe6f0'), 0, 0.25, z);
  const moat = [addBox(room, -18, -2.6, 18.9, 23.5), addBox(room, 2.6, 18, 18.9, 23.5)], mid = addBox(room, -2.6, 2.6, 18.9, 23.5);
  // pont de bois (immergé tant que l'énigme n'est pas résolue)
  const bridge = new THREE.Group(); bridge.position.set(0, -1.3, 21.2); g.add(bridge);
  for (let i = 0; i < 6; i++) mesh(bridge, new THREE.BoxGeometry(5.2, 0.25, 0.75), M(i % 2 ? '#8a5a32' : '#a87848'), 0, 0.3, -1.9 + i * 0.76);
  for (const sx of [-2.7, 2.7]) mesh(bridge, new THREE.BoxGeometry(0.2, 1.1, 4.8), M('#6b4a2e'), sx, 0.8, 0);
  // trois fontaines dans le canal ; elles jaillissent dans l'ordre secret
  const COLS = ['#2a9bff', '#3ecf8e', '#e3350d'], NAMES = ['bleue', 'verte', 'rouge'], ORDER = [1, 0, 2];
  const fountains = [-10, 0, 10].map((x, i) => {
    const c = [2, 0, 1][i];      // couleur de chaque fontaine (mélangée par rapport à sa place)
    mesh(g, new THREE.CylinderGeometry(1.1, 1.3, 0.6, 16), M('#cfe6f0'), x, 0.3, 21.2);
    mesh(g, new THREE.TorusGeometry(1.1, 0.14, 8, 20).rotateX(Math.PI / 2), M(COLS[c], { emissive: COLS[c], emissiveIntensity: 0.8 }), x, 0.62, 21.2);
    const jet = mesh(g, new THREE.CylinderGeometry(0.25, 0.6, 1, 10, 1, true), new THREE.MeshStandardMaterial({ color: COLS[c], emissive: COLS[c], emissiveIntensity: 1.2, transparent: true, opacity: 0.75, side: THREE.DoubleSide }), x, 0.6, 21.2);
    jet.castShadow = false; jet.userData.noToon = true; return { c, jet };
  });
  // vannes
  const valves = [[-12, 26.4, 0], [12, 26.4, 1], [-12, 31.6, 2]].map(([x, z, c]) => {
    const v = new THREE.Group(); v.position.set(x, 0, z); g.add(v);
    mesh(v, new THREE.CylinderGeometry(0.5, 0.6, 1.6, 12), M('#8a8f99', { metalness: 0.6, roughness: 0.3 }), 0, 0.8, 0);
    const wheel = new THREE.Group(); wheel.position.y = 1.9; v.add(wheel);
    mesh(wheel, new THREE.TorusGeometry(0.85, 0.12, 8, 24).rotateX(Math.PI / 2), M(COLS[c], { metalness: 0.4, roughness: 0.3 }));
    for (let k = 0; k < 4; k++) { const s = mesh(wheel, new THREE.BoxGeometry(1.7, 0.1, 0.1), M('#c9ced6', { metalness: 0.6 })); s.rotation.y = k * Math.PI / 4; }
    room.boxes.push({ x0: room.x + x - 0.8, x1: room.x + x + 0.8, z0: room.z + z - 0.8, z1: room.z + z + 0.8 });
    const V = { c, wheel, spin: 0 };
    spot(room, x, z + (z > 30 ? -1.5 : 1.5), `Tourner la vanne ${NAMES[c]}`, async () => {
      if (P.done) return C.say(null, 'Le pont est levé. La vanne ne bouge plus.');
      V.spin = 1; C.sfx('door', 0.4);
      if (c === ORDER[P.k]) { P.k++; fountains.find(f => f.c === c).lit = true; if (P.k >= 3) { solved(P); return; } C.toast(`💧 Vanne ${NAMES[c]} : ça glougloute… (${P.k}/3)`, 1800); }
      else { P.k = 0; fountains.forEach(f => { f.lit = false; }); P.splash = 1; C.sfx('drop', 0.7); await C.say(null, 'Pschhhh ! L\'eau gicle partout… Mauvais ordre ! Les vannes se remettent à zéro.'); }
    });
    return V;
  });
  P.k = 0;
  plaque(room, g, -5.5, 34.6, ['« L\'eau a sa propre mémoire. Écoute les fontaines… »', 'Les trois fontaines du canal jaillissent {b}l\'une après l\'autre{/b}. Retiens l\'ordre de leurs couleurs.', 'Puis tourne les {b}vannes{/b} de la même couleur, dans le même ordre, pour faire sortir le pont.'], '#5aa8d8');
  P.update = dt => {
    const t = G.time, cyc = (t % 5.2), on = P.done ? -1 : Math.floor(cyc / 1.2);   // une fontaine à la fois, puis une pause
    for (const f of fountains) { const k = ORDER.indexOf(f.c), active = f.lit || on === k; const h = active ? 3.2 + Math.sin(t * 9) * 0.25 : 0.2; f.jet.scale.y += (h - f.jet.scale.y) * Math.min(1, dt * 8); f.jet.position.y = 0.6 + f.jet.scale.y / 2; f.jet.visible = f.jet.scale.y > 0.25; }
    for (const v of valves) if (v.spin > 0) { v.spin = Math.max(0, v.spin - dt); v.wheel.rotation.y += dt * 9; }
    if (P.splash > 0) { P.splash = Math.max(0, P.splash - dt); w.position.y = 0.14 + Math.sin(P.splash * 20) * 0.15 * P.splash; }
    if (P.anim !== undefined && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 0.5); bridge.position.y = -1.3 + P.anim * 1.25; }
  };
  P.open = quiet => { removeBox(room, mid); fountains.forEach(f => { f.lit = true; }); if (quiet) { P.anim = 1; bridge.position.y = -0.05; } else P.anim = 0; };
  P.focus = () => room.toWorld(0, 26.5);
  return P;
}

/* ===================== 3) ARÈNE ÉLECTRIK : interrupteurs ===================== */
function elecPuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene3', badge: 'badge3', done: false, title: 'Énigme : les quatre interrupteurs', hint: 'Chaque interrupteur inverse sa lampe et celles de ses voisins : allume les 4 en vert', win: '⚡ Bzzz… clac ! La clôture électrique s\'éteint !' };
  const metal = M('#8a8f99', { metalness: 0.7, roughness: 0.3 }), barM = new THREE.MeshStandardMaterial({ color: '#fff7a0', emissive: '#ffd000', emissiveIntensity: 2.4, transparent: true, opacity: 0.85 });
  const bars = [];
  for (let x = -26; x <= 26; x += 4.33) { mesh(g, new THREE.BoxGeometry(0.4, 4.2, 0.4), metal, x, 2.1, 20); mesh(g, new THREE.SphereGeometry(0.35, 10, 8), M('#ffd000', { emissive: '#ffd000', emissiveIntensity: 1 }), x, 4.4, 20); }
  for (const y of [0.9, 1.9, 2.9, 3.8]) { const b = mesh(g, new THREE.BoxGeometry(52, 0.24, 0.24), barM, 0, y, 20); b.castShadow = false; b.userData.noToon = true; bars.push(b); }
  // voile d'énergie entre les barreaux
  const veil = mesh(g, new THREE.PlaneGeometry(52, 4.2), new THREE.MeshBasicMaterial({ color: '#ffe14a', transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }), 0, 2.1, 20); veil.castShadow = false; veil.userData.noToon = true; bars.push(veil);
  const fence = addBox(room, -26, 26, 19.3, 20.7);
  // panneau « danger »
  const st = [0, 1, 1, 0], xs = [-12, -4, 4, 12];
  const lamps = xs.map((x, i) => {
    const s = new THREE.Group(); s.position.set(x, 0, 26); g.add(s);
    mesh(s, new THREE.BoxGeometry(1.6, 1.2, 1.6), M('#3a3a48', { metalness: 0.5 }), 0, 0.6, 0);
    const btn = mesh(s, new THREE.CylinderGeometry(0.55, 0.55, 0.25, 16), M('#e3350d', { emissive: '#e3350d', emissiveIntensity: 0.4 }), 0, 1.3, 0);
    mesh(s, new THREE.CylinderGeometry(0.08, 0.08, 2.6, 8), metal, 0.6, 2.4, -0.6);
    const orb = mesh(s, new THREE.SphereGeometry(0.55, 16, 12), new THREE.MeshStandardMaterial({ color: '#ff4a3a', emissive: '#ff2a1a', emissiveIntensity: 0.9 }), 0.6, 3.9, -0.6); orb.castShadow = false;
    room.boxes.push({ x0: room.x + x - 0.9, x1: room.x + x + 0.9, z0: room.z + 25.1, z1: room.z + 26.9 });
    const L = { orb, btn, press: 0 };
    spot(room, x, 27.6, `Appuyer sur l'interrupteur ${i + 1}`, async () => {
      if (P.done) return C.say(null, 'Le courant est coupé. Les boutons ne répondent plus.');
      for (const j of [i - 1, i, i + 1]) if (j >= 0 && j < 4) st[j] ^= 1;
      L.press = 0.3; C.sfx('latch', 0.6); paint();
      if (st.every(v => v)) solved(P);
    });
    return L;
  });
  function paint() { lamps.forEach((L, i) => { const on = !!st[i]; L.orb.material.color.set(on ? '#22d64a' : '#ff3a2a'); L.orb.material.emissive.set(on ? '#0aa02a' : '#d01a0a'); }); }
  paint();
  plaque(room, g, -5.5, 34.6, ['« Le courant ne passe que si tout est au vert. »', 'Chaque {b}interrupteur{/b} inverse sa propre lampe… et aussi celles de ses {b}voisins{/b} !', 'Allume les {b}4 lampes en vert{/b} pour couper la clôture électrique.'], '#ffd000');
  P.update = dt => {
    const t = G.time;
    if (!P.done) for (let k = 0; k < 4; k++) { bars[k].scale.y = bars[k].scale.z = 0.8 + Math.abs(Math.sin(t * 23 + k * 1.7)) * 0.5; bars[k].position.y = [0.9, 1.9, 2.9, 3.8][k] + Math.sin(t * 31 + k) * 0.03; }
    for (const L of lamps) if (L.press > 0) { L.press = Math.max(0, L.press - dt); L.btn.position.y = 1.3 - Math.sin(L.press / 0.3 * Math.PI) * 0.15; }
  };
  P.open = () => { removeBox(room, fence); for (const b of bars) b.visible = false; st.fill(1); paint(); };
  P.focus = () => room.toWorld(0, 26);
  return P;
}

/* ===================== 4) ARÈNE FEU : la recette du cassoulet ===================== */
function emojiTex(e) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#fff6e0'; g.beginPath(); g.arc(64, 64, 60, 0, TAU); g.fill(); g.lineWidth = 6; g.strokeStyle = '#7a1f0f'; g.stroke();
  g.font = '72px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(e, 64, 70);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function kitchenPuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene4', badge: 'badge4', done: false, title: 'Énigme : la recette du cassoulet', hint: 'Mets les ingrédients dans la marmite dans l\'ordre de la recette (voir la plaque)', win: '🍲 Ça mijote ! Le passe-plat s\'ouvre : le Chef t\'attend.' };
  const wood = M('#8a5a34'), top = M('#efe6d6', { roughness: 0.3 }), metal = M('#2a2a2e', { metalness: 0.6, roughness: 0.4 });
  // passe-plat : deux comptoirs et un portillon de bois au milieu
  for (const [x0, x1] of [[-26, -3], [3, 26]]) { mesh(g, new THREE.BoxGeometry(x1 - x0, 1.8, 2), wood, (x0 + x1) / 2, 0.9, 20); mesh(g, new THREE.BoxGeometry(x1 - x0 + 0.3, 0.25, 2.3), top, (x0 + x1) / 2, 1.9, 20); addBox(room, x0, x1, 19, 21); }
  const gate = [];
  for (const s of [-1, 1]) { const piv = new THREE.Group(); piv.position.set(s * 3, 0, 20); g.add(piv); const leaf = mesh(piv, new THREE.BoxGeometry(3, 1.8, 0.2), M('#a8744a'), -s * 1.5, 0.9, 0); gate.push({ piv, s }); }
  const mid = addBox(room, -3, 3, 19, 21);
  // la marmite du passe-plat, qui se remplit
  mesh(g, new THREE.CylinderGeometry(1.4, 1.6, 0.9, 16), metal, 0, 0.45, 23.4);
  const pot = mesh(g, new THREE.CylinderGeometry(1.3, 1.05, 1.5, 24), M('#26221f', { metalness: 0.5, roughness: 0.4 }), 0, 1.65, 23.4);
  const soup = mesh(g, new THREE.CircleGeometry(1.2, 24).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#c8742c', emissive: '#8a3a10', emissiveIntensity: 0.4 }), 0, 1.5, 23.4); soup.visible = false;
  addBox(room, -1.7, 1.7, 21.8, 25);
  // quatre fourneaux, un ingrédient chacun (dans le désordre)
  const ING = [['haricots', 'les haricots blancs', '🫘'], ['couenne', 'la couenne', '🥓'], ['confit', 'le confit de canard', '🍗'], ['saucisse', 'la saucisse de Toulouse', '🌭']];
  const ORDER = ['haricots', 'couenne', 'confit', 'saucisse'], PLACE = ['saucisse', 'haricots', 'confit', 'couenne'];
  const flameM = new THREE.MeshStandardMaterial({ color: '#ffb040', emissive: '#ff5a10', emissiveIntensity: 2.2 });
  const stoves = [-12, -4.5, 4.5, 12].map((x, i) => {
    const [id, name, emo] = ING.find(q => q[0] === PLACE[i]);
    const s = new THREE.Group(); s.position.set(x, 0, 27); g.add(s);
    mesh(s, new THREE.BoxGeometry(2.4, 1.6, 2), metal, 0, 0.8, 0); mesh(s, new THREE.BoxGeometry(2.6, 0.15, 2.2), M('#5a5f69', { metalness: 0.7 }), 0, 1.65, 0);
    const fl = mesh(s, new THREE.ConeGeometry(0.4, 0.9, 8), flameM, 0, 2.1, 0); fl.visible = false; fl.castShadow = false;
    const icon = new THREE.Sprite(new THREE.SpriteMaterial({ map: emojiTex(emo), transparent: true })); icon.scale.setScalar(1.5); icon.position.set(0, 3.3, 0); icon.userData.noToon = true; s.add(icon);
    room.boxes.push({ x0: room.x + x - 1.3, x1: room.x + x + 1.3, z0: room.z + 26, z1: room.z + 28 });
    const S = { id, fl, icon, used: false };
    spot(room, x, 28.6, `Mettre ${name} dans la marmite`, async () => {
      if (P.done) return C.say(null, 'Le cassoulet mijote déjà. Merguez t\'attend !');
      if (S.used) return C.say(null, 'C\'est déjà dans la marmite !');
      C.sfx('drop', 0.6);
      if (id === ORDER[P.k]) { S.used = true; fl.visible = true; icon.material.opacity = 0.35; P.k++; soup.visible = true; soup.position.y = 1.5 + P.k * 0.18; if (P.k >= 4) { solved(P); return; } C.toast(`🍲 ${name[0].toUpperCase() + name.slice(1)} : dans la marmite ! (${P.k}/4)`, 1800); }
      else { P.k = 0; stoves.forEach(q => { q.used = false; q.fl.visible = false; q.icon.material.opacity = 1; }); soup.visible = false; P.splash = 1; await C.say(null, 'Pfff ! Ça attache au fond de la marmite… Ce n\'est pas l\'ordre de la recette ! On recommence.'); }
    });
    return S;
  });
  P.k = 0;
  plaque(room, g, -5.5, 34.6, ['« La recette du cassoulet de Castelmijot, par le Chef Merguez »', '1) D\'abord les {b}haricots blancs{/b}, bien trempés.', '2) Puis la {b}couenne{/b}, pour le moelleux.', '3) Ensuite le {b}confit de canard{/b}.', '4) Et la {b}saucisse de Toulouse{/b} pour finir. Le tout dans la marmite du passe-plat !'], '#c0392b');
  P.update = dt => {
    const t = G.time;
    for (const s of stoves) if (s.fl.visible) s.fl.scale.set(1 + Math.sin(t * 11 + s.icon.id) * 0.15, 1 + Math.sin(t * 13) * 0.2, 1);
    if (P.anim !== undefined && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 0.8); for (const q of gate) q.piv.rotation.y = q.s * P.anim * 1.6; }
  };
  P.open = quiet => { removeBox(room, mid); soup.visible = true; soup.position.y = 2.2; stoves.forEach(q => { q.used = true; q.fl.visible = true; }); if (quiet) { P.anim = 1; for (const q of gate) q.piv.rotation.y = q.s * 1.6; } else P.anim = 0; };
  P.focus = () => room.toWorld(0, 27);
  return P;
}

/* ===================== 5) ARÈNE COMBAT (dojo de Lacsérène) : les ceintures du karatéka ===================== */
function dojoPuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene5', badge: 'badge5', done: false, title: 'Énigme : les ceintures du karatéka', hint: 'Frappe les 4 mannequins dans l\'ordre des ceintures (lis la plaque près de l\'entrée)', win: '🥋 Osu ! Les portes coulissantes s\'ouvrent : le dojo t\'attend !' };
  const wood = M('#5a2e18', { roughness: 0.7 }), wood2 = M('#8a5432', { roughness: 0.7 }), red = M('#b8322a', { roughness: 0.55 }), black = M('#1d1612', { roughness: 0.6 }), straw = M('#cfae62', { roughness: 1 });
  const shoji = (() => { const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#f7efd9'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#5a2e18'; x.lineWidth = 10; x.strokeRect(0, 0, 256, 256); x.lineWidth = 5; for (let i = 1; i < 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, 256); x.stroke(); } for (let i = 1; i < 5; i++) { x.beginPath(); x.moveTo(0, i * 51.2); x.lineTo(256, i * 51.2); x.stroke(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
  const paper = rx => { const t = shoji.clone(); t.needsUpdate = true; t.repeat.set(rx, 1.6); return new THREE.MeshStandardMaterial({ map: t, emissive: '#fff0c8', emissiveIntensity: 0.3, roughness: 0.9 }); };
  // la cloison de papier en travers du dojo, et ses deux portes coulissantes
  const H = 4.4;
  for (const [x0, x1] of [[-26, -3], [3, 26]]) { mesh(g, new THREE.BoxGeometry(x1 - x0, H, 0.16), paper((x1 - x0) / 2.4), (x0 + x1) / 2, H / 2, 20); addBox(room, x0, x1, 19.5, 20.5); }
  mesh(g, new THREE.BoxGeometry(52, 0.35, 0.42), wood, 0, H + 0.17, 20); mesh(g, new THREE.BoxGeometry(52, 0.1, 0.42), wood, 0, 0.05, 20);
  for (let x = -26; x <= 26.01; x += 52 / 12) if (Math.abs(x) > 3.2 || Math.abs(x) < 0.01) { if (Math.abs(x) < 0.01) continue; mesh(g, new THREE.BoxGeometry(0.3, H, 0.36), wood, x, H / 2, 20); }
  const emb = (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 256; const x = c.getContext('2d'); x.fillStyle = '#c0281c'; x.beginPath(); x.arc(128, 128, 110, 0, Math.PI * 2); x.fill(); x.fillStyle = '#ffd84a'; x.beginPath(); x.moveTo(146, 34); x.lineTo(86, 140); x.lineTo(124, 140); x.lineTo(104, 224); x.lineTo(176, 108); x.lineTo(136, 108); x.closePath(); x.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
  const leaves = [-1, 1].map(s => {
    const lf = new THREE.Group(); lf.position.set(s * 1.5, 0, 20 + s * 0.13); g.add(lf);
    mesh(lf, new THREE.BoxGeometry(3, H - 0.12, 0.1), paper(1.25), 0, H / 2, 0);
    for (const e of [-1, 1]) mesh(lf, new THREE.BoxGeometry(0.16, H - 0.1, 0.16), wood, e * 1.42, H / 2, 0);
    const half = emb.clone(); half.needsUpdate = true; half.repeat.set(0.5, 1); half.offset.set(s < 0 ? 0 : 0.5, 0);
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 2.4), new THREE.MeshBasicMaterial({ map: half, transparent: true })); pl.userData.noToon = true;
    pl.position.set(-s * 0.9, 2.6, 0.07); lf.add(pl);
    return { lf, s };
  });
  const mid = addBox(room, -3, 3, 19.5, 20.5);
  // le portique (torii) au-dessus des portes, et ses quatre lanternes de papier
  for (const s of [-1, 1]) mesh(g, new THREE.CylinderGeometry(0.32, 0.38, 7.4, 14), red, s * 6.6, 3.7, 20);
  mesh(g, new THREE.BoxGeometry(16.5, 0.5, 0.7), black, 0, 7.6, 20); mesh(g, new THREE.BoxGeometry(15.4, 0.35, 0.6), red, 0, 7.15, 20); mesh(g, new THREE.BoxGeometry(14, 0.32, 0.45), red, 0, 6.0, 20);
  mesh(g, new THREE.BoxGeometry(0.4, 1.1, 0.4), red, 0, 6.6, 20);
  const lamps = [-4.5, -1.5, 1.5, 4.5].map(x => {
    mesh(g, new THREE.CylinderGeometry(0.02, 0.02, 0.5, 4), black, x, 5.6, 20);
    const m = new THREE.MeshStandardMaterial({ color: '#efe6d2', emissive: '#ff9a3a', emissiveIntensity: 0, roughness: 0.8 });
    const l = mesh(g, new THREE.SphereGeometry(0.45, 16, 10), m, x, 4.95, 20); l.scale.y = 1.35; l.castShadow = false; l.userData.noToon = true;
    for (const y of [0.55, -0.55]) mesh(l, new THREE.CylinderGeometry(0.28, 0.28, 0.08, 12), black, 0, y / 1.35, 0);
    return { l, m, on: false };
  });
  // les quatre mannequins d'entraînement (makiwara), chacun avec sa ceinture
  const BELTS = { blanche: '#f4f2ea', jaune: '#f2c81a', verte: '#2f9a3a', noire: '#141414' }, ORDER = ['blanche', 'jaune', 'verte', 'noire'];
  const dummies = [[-22.5, 'verte'], [-13.5, 'noire'], [13.5, 'blanche'], [22.5, 'jaune']].map(([x, belt]) => {
    const z = 24, piv = new THREE.Group(); piv.position.set(x, 0.3, z); g.add(piv);
    mesh(g, new THREE.BoxGeometry(1.4, 0.3, 1.4), wood, x, 0.15, z);
    mesh(piv, new THREE.CylinderGeometry(0.2, 0.24, 2.6, 10), wood2, 0, 1.3, 0);
    mesh(piv, new THREE.CylinderGeometry(0.46, 0.42, 1.25, 14), straw, 0, 2.0, 0);
    for (let k = 0; k < 4; k++) mesh(piv, new THREE.TorusGeometry(0.45, 0.025, 5, 18).rotateX(Math.PI / 2), M('#8a6a32'), 0, 1.55 + k * 0.3, 0);
    mesh(piv, new THREE.SphereGeometry(0.34, 14, 10), straw, 0, 2.95, 0);
    for (const s of [-1, 1]) { const a = mesh(piv, new THREE.CylinderGeometry(0.07, 0.07, 0.8, 6), wood2, s * 0.62, 2.25, 0.1); a.rotation.z = s * 1.1; }
    const bm = M(BELTS[belt], { roughness: 0.7 });
    mesh(piv, new THREE.TorusGeometry(0.47, 0.08, 6, 20).rotateX(Math.PI / 2), bm, 0, 1.55, 0);
    mesh(piv, new THREE.BoxGeometry(0.22, 0.2, 0.12), bm, 0, 1.55, 0.48);
    for (const s of [-1, 1]) { const tail = mesh(piv, new THREE.BoxGeometry(0.14, 0.55, 0.05), bm, s * 0.1, 1.27, 0.52); tail.rotation.z = s * 0.15; }
    room.boxes.push({ x0: room.x + x - 0.75, x1: room.x + x + 0.75, z0: room.z + z - 0.75, z1: room.z + z + 0.75 });
    const D = { belt, piv, ang: 0, vel: 0, hit: false };
    spot(room, x, z + 1.5, `Frapper le mannequin à la ceinture ${belt}`, async () => {
      if (P.done) return C.say(null, 'Les portes sont déjà ouvertes. Le mannequin oscille paisiblement.');
      if (D.hit) return C.say(null, 'Tu as déjà frappé ce mannequin ! Passe au suivant.');
      D.vel = -5.5; C.hit && C.hit();
      if (belt === ORDER[P.k]) { D.hit = true; lamps[P.k].on = true; P.k++; if (P.k >= 4) { solved(P); return; } C.toast(`🥋 Hiya ! La ceinture ${belt} : une lanterne s'allume ! (${P.k}/4)`, 2200); }
      else { P.k = 0; dummies.forEach(q => { q.hit = false; }); lamps.forEach(q => { q.on = false; }); C.sfx('drop', 0.5); await C.say(null, 'Bonk ! Les lanternes s\'éteignent toutes… Ce n\'était pas le bon ordre. Relis la plaque et recommence !'); }
    });
    return D;
  });
  P.k = 0;
  plaque(room, g, -5.5, 34.6, ['« Le Maître ne reçoit que ceux qui connaissent le chemin du karatéka. »', 'Frappe les {b}quatre mannequins{/b} dans l\'ordre des {b}ceintures{/b}, de la première à la dernière :', 'd\'abord {b}le flocon de neige{/b}, puis {b}le soleil{/b}, ensuite {b}la feuille de bambou{/b}… et enfin {b}le ciel sans lune{/b}.', 'Chaque bon coup allume une lanterne au-dessus des portes. Un mauvais coup… et tout est à refaire !'], '#b8322a');
  P.update = dt => {
    const t = G.time;
    for (const D of dummies) { D.vel += (-D.ang * 60 - D.vel * 3.2) * dt; D.ang += D.vel * dt; D.piv.rotation.x = D.ang * 0.12; }
    for (const L of lamps) { const k = L.on ? 2.2 + Math.sin(t * 7 + L.l.position.x) * 0.2 : 0; L.m.emissiveIntensity += (k - L.m.emissiveIntensity) * Math.min(1, dt * 6); if (L.lit !== L.on) { L.lit = L.on; L.m.color.set(L.on ? '#ffc070' : '#8f8676'); } L.l.rotation.z = Math.sin(t * 1.3 + L.l.position.x) * 0.05; }
    if (P.anim !== undefined && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 0.7); const e = 1 - (1 - P.anim) ** 3; for (const q of leaves) q.lf.position.x = q.s * (1.5 + e * 2.9); }
  };
  P.open = quiet => { removeBox(room, mid); lamps.forEach(q => { q.on = true; }); dummies.forEach(q => { q.hit = true; }); if (quiet) { P.anim = 1; for (const q of leaves) q.lf.position.x = q.s * 4.4; } else { P.anim = 0; C.sfx('door', 0.6); } };
  P.focus = () => room.toWorld(0, 25);
  return P;
}

/** construit les énigmes (après les intérieurs) */
export function buildPuzzles(ctx, ROOMS) {
  C = ctx; PUZZLES.length = 0;
  for (const [id, fn] of [['arene', rockPuzzle], ['arene2', waterPuzzle], ['arene3', elecPuzzle], ['arene4', kitchenPuzzle], ['arene5', dojoPuzzle]]) {
    const room = ROOMS[id]; if (!room) continue;
    const P = fn(room); room.puzzle = P; P.gateZ = 20; PUZZLES.push(P);
  }
}
/** une partie chargée : les énigmes déjà résolues (ou les badges déjà gagnés) restent ouvertes */
export function syncPuzzles(f) { for (const P of PUZZLES) if (!P.done && (f[P.flag] || f[P.badge])) solved(P, true); }
export function updatePuzzles(dt, p) { const room = p.island; if (room && room.puzzle) room.puzzle.update(dt, p); }
