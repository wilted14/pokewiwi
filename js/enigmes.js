/* =====================================================================
   ÉNIGMES DES ARÈNES
   - Roche (Galetville)   : pousser deux rochers sur des dalles → la porte de pierre s'ouvre
   - Eau (Port-Brume)     : tourner les vannes dans l'ordre des fontaines → le pont se lève
   - Électrik (Mont-Éclair) : interrupteurs « à voisins » → la clôture électrique se coupe
   - Feu (Castelmijot)    : la recette du cassoulet → le passe-plat s'ouvre
   - Combat (Lacsérène)   : frapper les mannequins dans l'ordre des ceintures → les portes du dojo coulissent
   - Dragon/Glace (Cimegivre) : glisser sur le lac gelé jusqu'aux 4 écailles du Dragon → la porte de glace vole en éclats
   - Spectre (Sables-d'Or) : tourner les miroirs de bronze pour conduire le rayon de soleil → la porte du Soleil s'enfonce
   - Plante/Acier (Lumibrise) : tourner les engrenages-fleurs (qui s'entraînent) vers l'étoile → les lianes d'acier reculent
   Chaque énigme bloque le hall d'entrée (z > 20) ; une fois résolue, c'est sauvegardé.
   ===================================================================== */
import { THREE, G, TAU, canvasTex, glowTex } from './core.js';
import { Sound } from './audio.js';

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

/* ===================== 6) ARÈNE DRAGON / GLACE : le lac gelé et les écailles du Dragon =====================
   Sur le lac, on ne freine pas : on glisse tout droit jusqu'au prochain obstacle (rocher de glace, écaille, bord).
   Il faut heurter les 4 écailles de dragon : le Dragon des glaces s'éveille et la porte de glace vole en éclats.
   La grille a été vérifiée (aucune impasse : de n'importe quelle case, on peut toujours revenir sur la rive). */
const LAC = ['R..........', '.......R.R.', '.R..R..C...', '......C....', '...C..R..R.', 'CRR.R.....R', 'R..R.......', '.......R...'];
function glacePuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene6', badge: 'badge6', done: false, gateZ: 8, title: 'Énigme : les écailles du Dragon', hint: 'Sur le lac gelé, on glisse jusqu\'au prochain obstacle : fonce droit sur les 4 écailles de dragon pour les réveiller', win: '🐉 GROOOAAAR ! Le Dragon des glaces s\'éveille : la porte de glace vole en éclats !' };
  const S = 2.75, NC = 11, NR = 8, GC = 5, Z0 = 9, HX = NC * S / 2, Z1 = Z0 + NR * S, LW = NC * S, LD = NR * S, LZ = (Z0 + Z1) / 2;
  const cx = c => (c - GC) * S, cz = r => Z0 + S / 2 + r * S;
  const R = (() => { let s = 616; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const halo = (col, s, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); sp.userData.noToon = true; return sp; };
  const iceM = new THREE.MeshStandardMaterial({ color: '#d4f1ff', roughness: 0.06, metalness: 0.2, transparent: true, opacity: 0.86, emissive: '#3a9fd8', emissiveIntensity: 0.4 });
  const snowM = M('#f3f9fd', { roughness: 0.95 });

  // ---- le fond du lac : bleu profond, et la silhouette d'un dragon pris dans la glace ----
  const deepT = canvasTex(1024, 744, (c, W, H) => {
    const gr = c.createRadialGradient(W / 2, H / 2, 40, W / 2, H / 2, W * 0.62); gr.addColorStop(0, '#2f86b8'); gr.addColorStop(0.6, '#1d5f8e'); gr.addColorStop(1, '#0d3354'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    // le dragon endormi : un long corps ondulé, des ailes repliées, la tête près de la porte
    const pts = []; for (let i = 0; i <= 120; i++) { const t = i / 120; pts.push([W * (0.86 - t * 0.66) + Math.sin(t * 9) * 70 * (1 - t * 0.4), H * (0.92 - t * 0.8) + Math.cos(t * 7) * 40, 8 + 34 * Math.sin(Math.min(1, t * 1.3) * Math.PI * 0.9)]); }
    c.fillStyle = 'rgba(8,28,58,.55)'; for (const [x, y, r] of pts) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    const [hx, hy] = pts[120]; c.beginPath(); c.moveTo(hx - 34, hy + 10); c.lineTo(hx + 30, hy - 70); c.lineTo(hx + 44, hy + 6); c.closePath(); c.fill();
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(hx + s * 14, hy - 6); c.lineTo(hx + s * 40, hy - 46); c.lineTo(hx + s * 22, hy - 2); c.fill(); }
    for (const t of [0.35, 0.5]) { const [x, y] = pts[Math.round(t * 120)]; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + s * 150, y - 120, x + s * 210, y - 10); c.quadraticCurveTo(x + s * 120, y - 20, x, y + 20); c.fill(); } }
    const eg = c.createRadialGradient(hx + 12, hy - 20, 1, hx + 12, hy - 20, 16); eg.addColorStop(0, 'rgba(160,240,255,.95)'); eg.addColorStop(1, 'rgba(160,240,255,0)'); c.fillStyle = eg; c.fillRect(hx - 10, hy - 42, 44, 44);
    c.fillStyle = 'rgba(220,245,255,.35)'; for (let i = 0; i < 140; i++) { c.beginPath(); c.arc(R() * W, R() * H, 1 + R() * 3, 0, TAU); c.fill(); }   // bulles prises dans la glace
  });
  const deep = mesh(g, new THREE.PlaneGeometry(LW, LD).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: deepT, roughness: 0.4, emissive: '#0b3a5e', emissiveIntensity: 0.35 }), 0, 0.03, LZ); deep.castShadow = false;
  // ---- la glace : transparente, brillante, des fissures et un quadrillage discret (on voit où l'on s'arrêtera) ----
  const iceT = canvasTex(1024, 744, (c, W, H) => {
    const gr = c.createLinearGradient(0, 0, W, H); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(0.5, 'rgba(200,240,255,.12)'); gr.addColorStop(1, 'rgba(255,255,255,.3)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,.22)'; c.lineWidth = 2; for (let i = 1; i < NC; i++) { c.beginPath(); c.moveTo(i * W / NC, 0); c.lineTo(i * W / NC, H); c.stroke(); } for (let j = 1; j < NR; j++) { c.beginPath(); c.moveTo(0, j * H / NR); c.lineTo(W, j * H / NR); c.stroke(); }
    c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1.5; for (let i = 0; i < 46; i++) { let x = R() * W, y = R() * H; c.beginPath(); c.moveTo(x, y); for (let q = 0; q < 4; q++) { x += (R() - 0.5) * 90; y += (R() - 0.5) * 90; c.lineTo(x, y); } c.stroke(); }
    c.fillStyle = 'rgba(255,255,255,.3)'; for (let i = 0; i < 26; i++) { c.save(); c.translate(R() * W, R() * H); c.rotate(-0.7); c.fillRect(-50, -3, 100, 6); c.restore(); }
    c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 10; c.strokeRect(0, 0, W, H);
  });
  const ice = new THREE.Mesh(new THREE.PlaneGeometry(LW, LD).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: iceT, color: '#e6f7ff', transparent: true, opacity: 0.55, roughness: 0.03, metalness: 0.45 }));
  ice.position.set(0, 0.1, LZ); ice.userData.noToon = true; g.add(ice);
  // reflets qui glissent sur la glace
  const sheenT = canvasTex(256, 64, (c, W, H) => { const gr = c.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.5, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }, false);
  sheenT.wrapS = sheenT.wrapT = THREE.RepeatWrapping; sheenT.repeat.set(0.8, 0.8); sheenT.center.set(0.5, 0.5); sheenT.rotation = 0.75;   // reflets en biais
  const sheen = new THREE.Mesh(new THREE.PlaneGeometry(LW, LD).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: sheenT, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false }));
  sheen.position.set(0, 0.12, LZ); sheen.userData.noToon = true; g.add(sheen);
  // la rive enneigée (côté entrée)
  const shore = mesh(g, new THREE.PlaneGeometry(52, 38 - Z1).rotateX(-Math.PI / 2), snowM, 0, 0.04, (Z1 + 38) / 2); shore.castShadow = false;
  for (let x = -HX; x < HX; x += 1.1) { const s = mesh(g, new THREE.SphereGeometry(0.55 + R() * 0.3, 8, 6), snowM, x + 0.5, 0.02, Z1 + 0.25); s.scale.y = 0.28; s.castShadow = false; s.userData.noFloor = true; }

  // ---- les berges : falaises de neige, blocs de glace, cristaux, sapins givrés, cascades gelées ----
  const crysM = [new THREE.MeshStandardMaterial({ color: '#e8fbff', emissive: '#4ab8ff', emissiveIntensity: 1.1, roughness: 0.1 }), new THREE.MeshStandardMaterial({ color: '#efe6ff', emissive: '#8f7cff', emissiveIntensity: 1.1, roughness: 0.1 })];
  const pineM = M('#2f5a5a', { flatShading: true }), rimeM = M('#eaf6ff', { flatShading: true, roughness: 0.8 });
  for (const sx of [-1, 1]) {
    const bw = 26 - HX, bx0 = sx * (HX + bw / 2);
    mesh(g, new THREE.BoxGeometry(bw, 1.6, LD + 0.1), snowM, bx0, 0.8, LZ);
    addBox(room, sx < 0 ? -26 : HX, sx < 0 ? -HX : 26, Z0, Z1);
    for (let z = Z0 + 0.8; z < Z1; z += 1.5) { const b = mesh(g, new THREE.DodecahedronGeometry(0.8 + R() * 0.5, 0), iceM, sx * (HX + 0.35), 0.5 + R() * 0.5, z); b.rotation.set(R() * 3, R() * 3, 0); }
    for (const z of [Z0 + 0.8, Z0 + 0.8 + 1.5 * 14]) room.colliders.push({ x: room.x + sx * (HX + 0.35), z: room.z + z, r: 0.8 });   // les blocs de glace qui dépassent au bout des rives sont solides
    for (let k = 0; k < 7; k++) { const z = Z0 + 2 + k * 3.1, x = sx * (HX + 3 + R() * 6.5);
      if (k % 2) { const t = new THREE.Group(); t.position.set(x, 1.6, z); g.add(t); for (let l = 0; l < 3; l++) { mesh(t, new THREE.ConeGeometry(1.4 - l * 0.35, 1.7, 7), l === 2 ? rimeM : pineM, 0, 0.9 + l * 0.95, 0); mesh(t, new THREE.ConeGeometry(1.42 - l * 0.35, 0.5, 7), rimeM, 0, 1.55 + l * 0.95, 0); } t.scale.setScalar(0.9 + R() * 0.5); }
      else { const cl = new THREE.Group(); cl.position.set(x, 1.6, z); g.add(cl); const m = crysM[k % 4 === 0 ? 1 : 0]; for (let q = 0; q < 5; q++) { const c = mesh(cl, new THREE.OctahedronGeometry(0.35 + R() * 0.4, 0), m, (R() - 0.5) * 1.4, 0.6, (R() - 0.5) * 1.4); c.scale.y = 2.4; c.rotation.set((R() - 0.5) * 0.7, R() * 3, (R() - 0.5) * 0.7); } const h = halo(k % 4 === 0 ? '#b9a8ff' : '#8fe0ff', 4, 0.45); h.position.y = 1.2; cl.add(h); } }
    // une cascade gelée sur le mur
    const fallT = canvasTex(128, 256, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#e8fbff'); gr.addColorStop(1, '#8fd0f0'); c.fillStyle = gr; c.fillRect(0, 0, W, H); for (let i = 0; i < 60; i++) { c.fillStyle = `rgba(255,255,255,${0.2 + R() * 0.5})`; c.fillRect(R() * W, R() * H * 0.3, 2 + R() * 6, H * (0.4 + R() * 0.6)); } });
    const fall = mesh(g, new THREE.PlaneGeometry(9, 10.5), new THREE.MeshStandardMaterial({ map: fallT, roughness: 0.08, metalness: 0.2, emissive: '#4ab0e8', emissiveIntensity: 0.35, transparent: true, opacity: 0.92 }), sx * 25.85, 6.85, LZ - 1); fall.rotation.y = -sx * Math.PI / 2; fall.castShadow = false;
    for (let k = 0; k < 9; k++) { const ic = mesh(g, new THREE.ConeGeometry(0.4, 1.4 + R() * 2.2, 5), iceM, sx * 25.4, 1.6 + 0.6, LZ - 5 + k * 1.05); ic.rotation.x = Math.PI; ic.position.y = 2.6 + R() * 0.5; }
    const fh = halo('#9fe6ff', 9, 0.25); fh.position.set(sx * 25, 7, LZ - 1); g.add(fh);
  }

  // ---- le mur de glace et la Porte du Dragon ----
  const wallM = [new THREE.MeshStandardMaterial({ color: '#8fc2e4', roughness: 0.08, metalness: 0.3, transparent: true, opacity: 0.9, emissive: '#1d5f9e', emissiveIntensity: 0.3 }), new THREE.MeshStandardMaterial({ color: '#acd6f0', roughness: 0.1, metalness: 0.3, transparent: true, opacity: 0.9, emissive: '#2a7fc0', emissiveIntensity: 0.25 })];
  const GW = S / 2, WZ = Z0 - 1;
  for (const sx of [-1, 1]) {
    for (let row = 0; row < 3; row++) for (let x = GW + 1.3 + (row % 2) * 1.3; x < 26; x += 2.6) {
      const bw = Math.min(2.5, 26 - x + 1.25), b = mesh(g, new THREE.BoxGeometry(bw, 1.9, 1.9), wallM[(row + Math.round(x)) % 2], sx * x, 0.95 + row * 1.95, WZ + (R() - 0.5) * 0.12); b.rotation.y = (R() - 0.5) * 0.05;
      if (row === 2 && Math.round(x / 2.6) % 2 === 0) mesh(g, new THREE.BoxGeometry(Math.min(1.6, bw), 1.0, 1.6), wallM[1], sx * x, 6.4, WZ);   // créneaux
    }
    addBox(room, sx < 0 ? -26 : GW, sx < 0 ? -GW : 26, WZ - 1, WZ + 1);
  }
  // l'arche : deux piliers, une voûte, deux têtes de dragon qui se font face
  const archM = new THREE.MeshStandardMaterial({ color: '#7fa6c8', roughness: 0.3, metalness: 0.5 });
  for (const sx of [-1, 1]) { mesh(g, new THREE.BoxGeometry(1.1, 7.4, 2.3), archM, sx * (GW + 0.55), 3.7, WZ); mesh(g, new THREE.BoxGeometry(1.5, 0.5, 2.6), archM, sx * (GW + 0.55), 7.6, WZ); }
  const arch = mesh(g, new THREE.TorusGeometry(GW + 0.55, 0.5, 8, 24, Math.PI), archM, 0, 7.4, WZ); arch.scale.z = 2.2;
  const eyeMs = [], breathS = [];
  for (const sx of [-1, 1]) {
    const hd = new THREE.Group(); hd.position.set(sx * (GW + 0.55), 8.7, WZ + 0.4); hd.rotation.y = sx * 0.6; g.add(hd);
    mesh(hd, new THREE.BoxGeometry(1.1, 0.9, 1.4), archM, 0, 0, 0);
    const sn = mesh(hd, new THREE.ConeGeometry(0.5, 1.7, 6).rotateX(Math.PI / 2), archM, 0, -0.05, 1.4); sn.scale.y = 0.7;
    const jw = mesh(hd, new THREE.ConeGeometry(0.4, 1.4, 6).rotateX(Math.PI / 2), archM, 0, -0.5, 1.1); jw.rotation.x = 0.4; jw.scale.y = 0.5;
    const em = new THREE.MeshStandardMaterial({ color: '#2a3a4a', emissive: '#6ad0ff', emissiveIntensity: 0 }); eyeMs.push(em);
    for (const e of [-1, 1]) { mesh(hd, new THREE.SphereGeometry(0.13, 8, 6), em, e * 0.45, 0.2, 0.55); const hn = mesh(hd, new THREE.ConeGeometry(0.16, 1.8, 5), M('#e8f6ff', { roughness: 0.2 }), e * 0.4, 0.7, -0.6); hn.rotation.set(-1.0, 0, -e * 0.25); }
    const br = halo('#bff4ff', 2, 0); br.position.set(0, -0.3, 2.4); hd.add(br); breathS.push(br);
  }
  // les 4 alvéoles des écailles, sur la voûte
  const SC = ['#6ad0ff', '#9f8cff', '#7dffe0', '#e8fbff'];
  const sockets = SC.map((col, i) => { const a = Math.PI * (0.2 + i * 0.2); const m = new THREE.MeshStandardMaterial({ color: '#5a6f86', emissive: col, emissiveIntensity: 0, roughness: 0.2 }); const o = mesh(g, new THREE.OctahedronGeometry(0.32, 0), m, Math.cos(a) * (GW + 0.55), 7.4 + Math.sin(a) * (GW + 0.55), WZ + 1.25); o.scale.y = 1.5; const h = halo(col, 2.2, 0); h.position.copy(o.position); g.add(h); return { m, h }; });
  // la dalle de glace qui ferme la porte, avec l'emblème du Dragon
  const embT = canvasTex(256, 512, (c, W, H) => {
    c.fillStyle = 'rgba(180,230,255,.25)'; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 6; c.strokeRect(10, 10, W - 20, H - 20);
    c.shadowColor = '#6ad0ff'; c.shadowBlur = 20; c.strokeStyle = '#e8fbff'; c.lineWidth = 9; c.lineCap = c.lineJoin = 'round';
    c.beginPath(); c.moveTo(W / 2, 90); c.quadraticCurveTo(W * 0.85, 160, W / 2, 250); c.quadraticCurveTo(W * 0.15, 330, W / 2, 420); c.stroke();   // le corps en S
    c.beginPath(); c.moveTo(W / 2 - 40, 70); c.lineTo(W / 2, 110); c.lineTo(W / 2 + 40, 70); c.stroke();   // les cornes
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(W / 2, 240); c.quadraticCurveTo(W / 2 + s * 120, 170, W / 2 + s * 110, 290); c.stroke(); }   // les ailes
  });
  const slab = mesh(g, new THREE.BoxGeometry(S + 0.1, 6.6, 1.4), new THREE.MeshStandardMaterial({ color: '#cfeeff', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.85, emissive: '#3a9fd8', emissiveIntensity: 0.45 }), 0, 3.3, WZ);
  const embP = new THREE.Mesh(new THREE.PlaneGeometry(S - 0.2, 5.8), new THREE.MeshBasicMaterial({ map: embT, transparent: true, depthWrite: false })); embP.position.set(0, 0, 0.72); embP.userData.noToon = true; slab.add(embP);
  const gate = addBox(room, -GW, GW, WZ - 1, WZ + 1);

  // ---- les obstacles : rochers de glace et écailles de dragon ----
  const rockM = new THREE.MeshStandardMaterial({ color: '#a9d4ea', roughness: 0.25, metalness: 0.1, flatShading: true, emissive: '#1d5f8e', emissiveIntensity: 0.15 });
  const beamT = canvasTex(8, 128, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,.9)'); c.fillStyle = gr; c.fillRect(0, 0, W, H); }, false);
  const scales = [];
  LAC.forEach((row, r) => [...row].forEach((v, c) => {
    if (v === '.') return;
    const x = cx(c), z = cz(r);
    addBox(room, x - 0.8, x + 0.8, z - 0.8, z + 0.8);
    if (v === 'R') {
      const gp = new THREE.Group(); gp.position.set(x, 0, z); gp.rotation.y = R() * TAU; g.add(gp);
      const b = mesh(gp, new THREE.DodecahedronGeometry(1.0, 0), rockM, 0, 0.62, 0); b.scale.set(1.05, 0.72, 0.95); b.rotation.set(R(), R(), R());
      const cap = mesh(gp, new THREE.SphereGeometry(0.75, 10, 6, 0, TAU, 0, Math.PI / 2), snowM, 0.1, 1.05, -0.05); cap.scale.y = 0.45;
      if (R() < 0.5) { const s = mesh(gp, new THREE.DodecahedronGeometry(0.45, 0), rockM, 0.75, 0.3, 0.5); s.rotation.set(R(), R(), 0); }
      return;
    }
    // une écaille du Dragon : un grand cristal hexagonal, éteint tant qu'on ne l'a pas heurté
    const i = scales.length, col = SC[i];
    const m = new THREE.MeshStandardMaterial({ color: '#7f97b8', emissive: col, emissiveIntensity: 0.12, roughness: 0.12, metalness: 0.3, transparent: true, opacity: 0.92 });
    const gp = new THREE.Group(); gp.position.set(x, 0, z); g.add(gp);
    const main = mesh(gp, new THREE.CylinderGeometry(0.5, 0.68, 2.3, 6), m, 0, 1.15, 0); mesh(main, new THREE.ConeGeometry(0.5, 0.9, 6), m, 0, 1.6, 0);
    for (const [ox, oz, k, rz] of [[0.6, 0.25, 0.55, -0.45], [-0.5, -0.35, 0.45, 0.5], [0.1, -0.6, 0.38, 0.3]]) { const s = mesh(gp, new THREE.CylinderGeometry(0.3 * k * 1.6, 0.42 * k * 1.6, 1.6 * k * 1.6, 6), m, ox, 0.7 * k * 1.6, oz); s.rotation.set(oz * 0.6, 0, rz); }
    const h = halo(col, 4.5, 0); h.position.y = 1.6; gp.add(h);
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.8, 12, 16, 1, true), new THREE.MeshBasicMaterial({ map: beamT, color: col, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    beam.position.y = 6; beam.userData.noToon = true; gp.add(beam);
    scales.push({ c, r, m, h, beam, gp, lit: false, k: 0, sock: sockets[i] });
  }));
  const scaleAt = (c, r) => scales.find(s => s.c === c && s.r === r);

  plaque(room, g, -5.5, 34.6, ['« Sous la glace dort le Dragon de Cimegivre. Réveille ses quatre écailles, et sa porte s\'ouvrira. »', 'Sur le {b}lac gelé{/b}, impossible de freiner : tu glisses tout droit jusqu\'à heurter un {b}rocher{/b}, une {b}écaille{/b} ou le bord du lac.', 'Pour réveiller une écaille, fonce droit dessus ! Chaque écaille allume une alvéole sur la porte du Dragon.', 'Perdu au milieu du lac ? Glisse vers l\'entrée : tu reviendras toujours sur la rive.'], '#4a6f8a');

  // ---- la glissade ----
  const L = { cell: null, lx: null, lz: null, slide: null, shards: [], wake: 0 };
  function plan(c, r, dc, dr) {
    for (;;) {
      const nc = c + dc, nr = r + dr;
      if (nr >= NR) return { x: cx(c), z: Z1 + 1.3, out: true };                                 // la rive
      if (nr < 0) return nc === GC && P.done ? { x: 0, z: WZ - 2.6, out: true } : { x: cx(c), z: cz(r), c, r };   // la porte (ouverte) ou le mur
      if (nc < 0 || nc >= NC) return { x: cx(c), z: cz(r), c, r };                                // la berge
      if (LAC[nr][nc] !== '.') return { x: cx(c), z: cz(r), c, r, hit: LAC[nr][nc] === 'C' ? scaleAt(nc, nr) : 'rock' };
      c = nc; r = nr;
    }
  }
  function startSlide(c, r, dc, dr) {
    const t = plan(c, r, dc, dr);
    if (!t.out && t.c === c && t.r === r) { L.cell = { c, r }; if (t.hit && (t.hit !== 'rock' && !t.hit.lit || G.time - (L.bumpT || 0) > 0.6)) { L.bumpT = G.time; bump(t.hit); } return false; }   // collé à l'obstacle : on ne bouge pas
    L.slide = { ...t, dc, dr }; Sound.p3 && Sound.p3('swish', 0.3, 0.8); return true;
  }
  function bump(hit) {
    if (hit === 'rock') { Sound.thump && Sound.thump(0.25, 140, 50, 0.18); return; }
    if (hit.lit) { Sound.p3 && Sound.p3('glace', 0.25, 1.3); return; }
    hit.lit = true; const n = scales.filter(s => s.lit).length;
    Sound.p3 && Sound.p3('glace', 0.7); Sound.sfx2 && Sound.sfx2('magic', 0.5);
    if (n >= 4) { solved(P); return; }
    C.toast(`✨ L'écaille du Dragon s'illumine ! (${n}/4)`, 2400);
  }
  // une case libre de la ligne r, la plus proche de x
  const nearCol = (lx, r) => { let best = null; for (let c = 0; c < NC; c++) if (LAC[r][c] === '.' && (best == null || Math.abs(cx(c) - lx) < Math.abs(cx(best) - lx))) best = c; return best; };
  P.update = (dt, p) => {
    const t = G.time, lx = p.tpos.x - room.x, lz = p.tpos.z - room.z;
    // effets : écailles, porte, reflets, éclats
    sheenT.offset.x = t * 0.05;
    for (const s of scales) { s.k += ((s.lit ? 1 : 0) - s.k) * Math.min(1, dt * 3); const pulse = 0.85 + 0.15 * Math.sin(t * 3 + s.c);
      s.m.emissiveIntensity = 0.12 + s.k * 1.6 * pulse; s.h.material.opacity = s.k * 0.85 * pulse; s.beam.material.opacity = s.k * 0.32 * pulse; s.beam.rotation.y = t * 0.6;
      s.sock.m.emissiveIntensity = s.k * 2.2; s.sock.h.material.opacity = s.k * 0.8; if (s.lit && s.k > 0.5) s.m.color.set('#dff4ff'); }
    L.wake += ((P.done ? 1 : 0) - L.wake) * Math.min(1, dt * 1.5);
    eyeMs.forEach(m => { m.emissiveIntensity = L.wake * 3; }); breathS.forEach((b, i) => { const k = 0.5 + 0.5 * Math.sin(t * 2.4 + i * 2); b.material.opacity = L.wake * (0.3 + 0.4 * k); b.scale.setScalar(1.6 + k * 1.6); });
    for (let i = L.shards.length - 1; i >= 0; i--) { const q = L.shards[i]; q.t += dt; q.v.y -= 16 * dt; q.m.position.addScaledVector(q.v, dt); if (q.m.position.y < 0.15) { q.m.position.y = 0.15; q.v.multiplyScalar(0.4); q.v.y = Math.abs(q.v.y) * 0.3; } q.m.rotation.x += q.w * dt; q.m.rotation.z += q.w * 0.7 * dt; if (q.t > 1.6) q.m.scale.multiplyScalar(Math.max(0, 1 - dt * 3)); if (q.t > 2.6) { g.remove(q.m); L.shards.splice(i, 1); } }
    // la glissade en cours
    if (L.slide) {
      const sl = L.slide, V = 15, k = 1 - Math.exp(-dt * 22);
      let nx = lx, nz = lz;
      if (sl.dc) { nx = lx + Math.sign(sl.x - lx) * Math.min(Math.abs(sl.x - lx), V * dt); nz = lz + (sl.z - lz) * k; }
      else { nz = lz + Math.sign(sl.z - lz) * Math.min(Math.abs(sl.z - lz), V * dt); nx = lx + (sl.x - lx) * k; }
      if (Math.abs(nx - sl.x) < 0.01 && Math.abs(nz - sl.z) < 0.01) { nx = sl.x; nz = sl.z; L.slide = null; L.cell = sl.out ? null : { c: sl.c, r: sl.r }; if (sl.hit) bump(sl.hit); }
      p.tpos.x = room.x + nx; p.tpos.z = room.z + nz; p.tyaw = Math.atan2(sl.dc, sl.dr);
      if (p.trainer && p.trainer.group) { p.trainer.group.position.x = p.tpos.x; p.trainer.group.position.z = p.tpos.z; p.trainer.group.rotation.y = p.tyaw; }
      L.lx = nx; L.lz = nz; return;
    }
    const on = Math.abs(lx) < HX && lz > Z0 && lz < Z1;
    if (on) {
      const r = Math.max(0, Math.min(NR - 1, Math.floor((lz - Z0) / S)));
      if (!L.cell) {
        // on vient de poser le pied sur le lac (depuis la rive, ou par la porte du Dragon)
        const c = nearCol(lx, r); if (c == null) { L.lx = lx; L.lz = lz; return; }
        const dx = L.lx == null ? 0 : lx - L.lx, dz = L.lz == null ? 0 : lz - L.lz, dl = Math.hypot(dx, dz);
        L.cell = { c, r };
        if (dl > 0.001 && dl < 3) { if (Math.abs(dx) > Math.abs(dz)) startSlide(c, r, Math.sign(dx), 0); else startSlide(c, r, 0, Math.sign(dz)); }
        else { p.tpos.x = room.x + cx(c); p.tpos.z = room.z + cz(r); }
      } else {
        const ox = lx - cx(L.cell.c), oz = lz - cz(L.cell.r);
        if (Math.hypot(ox, oz) > 0.03) {
          p.tpos.x = room.x + cx(L.cell.c); p.tpos.z = room.z + cz(L.cell.r);
          if (Math.abs(ox) > Math.abs(oz)) startSlide(L.cell.c, L.cell.r, Math.sign(ox), 0); else startSlide(L.cell.c, L.cell.r, 0, Math.sign(oz));
        }
      }
    } else L.cell = null;
    L.lx = p.tpos.x - room.x; L.lz = p.tpos.z - room.z;
  };
  P.open = quiet => {
    removeBox(room, gate); scales.forEach(s => { s.lit = true; if (quiet) s.k = 1; });
    if (quiet) { slab.visible = false; L.wake = 1; return; }
    // le Dragon s'éveille : rugissement, la dalle de glace vole en éclats
    Sound.p3 && Sound.p3('roar', 0.8, 0.8); Sound.p3 && Sound.p3('givre', 0.7); Sound.sfx && Sound.sfx('glass', 0.8);
    setTimeout(() => { Sound.sfx && Sound.sfx('glass', 0.7, 0.1, 0.8); Sound.thump && Sound.thump(0.6, 90, 30, 0.4); }, 350);
    slab.visible = false;
    const shM = new THREE.MeshStandardMaterial({ color: '#dff4ff', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.9, emissive: '#4ab8ff', emissiveIntensity: 0.6 });
    for (let i = 0; i < 46; i++) { const m = new THREE.Mesh(new THREE.TetrahedronGeometry(0.18 + R() * 0.38, 0), shM); m.position.set((R() - 0.5) * S, 0.4 + R() * 6, WZ + (R() - 0.5)); m.userData.noFloor = true; g.add(m);
      L.shards.push({ m, t: 0, w: (R() - 0.5) * 14, v: new THREE.Vector3((R() - 0.5) * 9, 2 + R() * 6, (R() < 0.8 ? 1 : -1) * (3 + R() * 7)) }); }
    const fl = halo('#bff4ff', 2, 1); fl.position.set(0, 3.5, WZ + 1); g.add(fl); let ft = 0; const f = () => { ft += 0.03; fl.scale.setScalar(2 + ft * 26); fl.material.opacity = Math.max(0, 1 - ft * 1.4); if (ft < 0.75) requestAnimationFrame(f); else g.remove(fl); }; f();
  };
  P.focus = () => { const s = scales.find(q => !q.lit); return s ? room.toWorld(cx(s.c), cz(s.r)) : room.toWorld(0, WZ); };
  return P;
}

/* ===================== 7) ARÈNE SPECTRE (Sables-d'Or) : les miroirs du soleil ===================== */
function miroirPuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene7', badge: 'badge7', done: false, title: 'Énigme : les miroirs du soleil', hint: 'Tourne les miroirs de bronze (E) pour conduire le rayon de soleil jusqu\'au disque d\'or de la porte', win: '☀️ Le rayon frappe le disque d\'or : la porte du Soleil s\'enfonce dans le sable !' };
  const halo = (col, s, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); sp.userData.noToon = true; return sp; };
  const stone = M('#d2ad74', { roughness: 0.9 }), stone2 = M('#bf965c', { roughness: 0.9 }), gold = M('#e0a830', { metalness: 0.75, roughness: 0.28 });
  const cx = c => -18 + c * 6, cz = r => 24 + r * 5, BY = 1.7, WZ = 20;
  // le mur de grès en travers du temple, la porte du Soleil (scellée) au milieu
  for (const [x0, x1] of [[-26, -3], [3, 26]]) {
    mesh(g, new THREE.BoxGeometry(x1 - x0, 5.2, 1.8), stone, (x0 + x1) / 2, 2.6, WZ);
    for (let x = x0 + 2; x < x1 - 1; x += 4) mesh(g, new THREE.BoxGeometry(2.6, 0.5, 0.1), stone2, x, 3.6, WZ + 0.92);
    mesh(g, new THREE.BoxGeometry(x1 - x0, 0.5, 2.2), stone2, (x0 + x1) / 2, 5.4, WZ);
    addBox(room, x0, x1, WZ - 1, WZ + 1);
  }
  const slab = mesh(g, new THREE.BoxGeometry(6.2, 5.2, 1.4), stone2, 0, 2.6, WZ);
  const disc = mesh(slab, new THREE.CylinderGeometry(1.3, 1.3, 0.2, 32).rotateX(Math.PI / 2), M('#c9a04a', { metalness: 0.8, roughness: 0.25, emissive: '#ffb030', emissiveIntensity: 0.1 }), 0, BY - 2.6, 0.8);
  for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, r = mesh(slab, new THREE.ConeGeometry(0.22, 0.9, 4), gold, Math.cos(a) * 1.9, BY - 2.6 + Math.sin(a) * 1.9, 0.75); r.rotation.z = a - Math.PI / 2; }
  const dh = halo('#ffd060', 4, 0); dh.position.set(0, BY, WZ + 1.2); g.add(dh);
  const gate = addBox(room, -3.1, 3.1, WZ - 1, WZ + 1);
  // l'ouverture du mur ouest : le soleil entre par là
  const src = new THREE.Group(); src.position.set(-25.4, 0, cz(1)); g.add(src);
  mesh(src, new THREE.BoxGeometry(0.8, 3.6, 3.6), stone2, 0, BY, 0); const sun = mesh(src, new THREE.CircleGeometry(1.1, 24).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#fff2c0' }), 0.42, BY, 0); sun.userData.noToon = true; const sh = halo('#ffd890', 5, 0.85); sh.position.set(0.6, BY, 0); src.add(sh);
  // les miroirs de bronze sur leurs colonnettes ('/' ou '\') : c, r, état de départ, solution (null = leurre)
  const DEF = [[1, 1, '/', '\\'], [1, 2, '\\', '\\'], [4, 2, '\\', '/'], [4, 0, '/', '\\'], [3, 0, '\\', '\\'], [5, 1, '/', null]];
  const mirM = new THREE.MeshStandardMaterial({ color: '#ffe6a8', metalness: 0.55, roughness: 0.18, emissive: '#c8962a', emissiveIntensity: 0.55, side: THREE.DoubleSide });
  const mirrors = DEF.map(([c, r, s0, sol], i) => {
    const x = cx(c), z = cz(r), base = new THREE.Group(); base.position.set(x, 0, z); g.add(base);
    mesh(base, new THREE.CylinderGeometry(0.75, 0.9, 1.0, 10), stone, 0, 0.5, 0); mesh(base, new THREE.CylinderGeometry(0.22, 0.22, 0.9, 8), gold, 0, 1.1, 0);
    const pivot = new THREE.Group(); pivot.position.y = BY; base.add(pivot);
    mesh(pivot, new THREE.PlaneGeometry(1.9, 1.4), mirM, 0, 0, 0); mesh(pivot, new THREE.BoxGeometry(2.1, 0.14, 0.1), gold, 0, 0.75, 0); mesh(pivot, new THREE.BoxGeometry(2.1, 0.14, 0.1), gold, 0, -0.75, 0);
    const m = { c, r, s: s0, sol, pivot, x, z, rot: 0 }; m.rot = m.s === '/' ? Math.PI / 4 : -Math.PI / 4; pivot.rotation.y = m.rot;
    room.boxes.push({ x0: room.x + x - 0.95, x1: room.x + x + 0.95, z0: room.z + z - 0.95, z1: room.z + z + 0.95 });
    spot(room, x, z + 1.5, 'Tourner le miroir de bronze', async () => {
      if (P.done) return C.say(null, 'Le rayon atteint déjà la porte. Mieux vaut ne plus toucher aux miroirs.');
      m.s = m.s === '/' ? '\\' : '/'; C.sfx('step', 0.4); C.sfx('confirm', 0.25); trace();
    });
    return m;
  });
  plaque(room, g, -20, 35.5, ['« Celui qui guide la lumière trouve le chemin. Celui qui la fuit se perd dans les mirages. »', 'Le soleil entre par l\'ouverture du {b}mur ouest{/b}. Tourne les {b}miroirs de bronze{/b} (touche E) pour faire rebondir le rayon jusqu\'au {b}disque d\'or{/b} de la porte du Soleil.', 'Attention : l\'un des miroirs est un {b}leurre{/b}. Suis le rayon des yeux, miroir après miroir.'], '#b07a30');
  // le rayon : des segments lumineux recalculés à chaque rotation de miroir
  const beamM = new THREE.MeshBasicMaterial({ color: '#ffb020', transparent: true, opacity: 0.8, depthWrite: false });
  const coreM = new THREE.MeshBasicMaterial({ color: '#fffbe8' });
  const segs = [], hits = [];
  for (let i = 0; i < 10; i++) { const o = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1, 10).rotateZ(Math.PI / 2), beamM); o.userData.noToon = true; o.userData.noFloor = true; o.visible = false; g.add(o); const k = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 1, 8).rotateZ(Math.PI / 2), coreM); k.userData.noToon = true; k.userData.noFloor = true; o.add(k); segs.push(o); const h = halo('#ffd060', 1.8, 0.8); h.visible = false; g.add(h); hits.push(h); }
  const at = (c, r) => mirrors.find(m => m.c === c && m.r === r);
  let lit = false;
  function trace() {
    let c = -1, r = 1, dx = 1, dz = 0, px = -25, pz = cz(1), n = 0, win = false;
    const seg = (x0, z0, x1, z1) => { const o = segs[n]; if (!o) return; const L = Math.hypot(x1 - x0, z1 - z0); o.visible = L > 0.01; o.position.set((x0 + x1) / 2, BY, (z0 + z1) / 2); o.rotation.set(0, Math.atan2(-(z1 - z0), x1 - x0), 0); o.scale.set(Math.max(L, 0.01), 1, 1); n++; };
    for (let step = 0; step < 40; step++) {
      c += dx; r += dz;
      if (c < 0 || c > 6 || r < 0 || r > 2) {
        let ex = px, ez = pz;
        if (dx > 0) ex = 25.8; else if (dx < 0) ex = -25.8; else if (dz < 0) { ez = WZ + 0.95; win = c === 3; } else ez = 37.6;
        seg(px, pz, ex, ez); break;
      }
      const m = at(c, r); if (!m) continue;
      seg(px, pz, m.x, m.z); px = m.x; pz = m.z;
      const h = hits[n - 1]; if (h) { h.visible = true; h.position.set(m.x, BY, m.z); }
      if (m.s === '/') { const t = dx; dx = -dz; dz = -t; } else { const t = dx; dx = dz; dz = t; }
    }
    for (let i = n; i < segs.length; i++) { segs[i].visible = false; }
    for (let i = Math.max(0, n - 1); i < hits.length; i++) hits[i].visible = false;
    lit = win;
    if (win && !P.done) solved(P);
  }
  P.update = (dt) => {
    if (P.anim !== undefined && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 0.45); slab.position.y = 2.6 - P.anim * 5.6; }
    for (const m of mirrors) { const target = m.s === '/' ? Math.PI / 4 : -Math.PI / 4; m.rot += (target - m.rot) * Math.min(1, dt * 10); m.pivot.rotation.y = m.rot; }
    const t = G.time; beamM.opacity = 0.72 + 0.12 * Math.sin(t * 9); sh.material.opacity = 0.75 + 0.15 * Math.sin(t * 2.3);
    disc.material.emissiveIntensity = lit ? 1.6 + 0.4 * Math.sin(t * 5) : 0.1; dh.material.opacity = lit ? 0.75 + 0.2 * Math.sin(t * 5) : 0;
    for (const h of hits) if (h.visible) h.scale.setScalar(1.6 + 0.3 * Math.sin(t * 7));
  };
  P.open = quiet => {
    removeBox(room, gate);
    if (quiet) { for (const m of mirrors) if (m.sol) m.s = m.sol; trace(); P.anim = 1; slab.position.y = -3; return; }
    P.anim = 0; Sound.thump && Sound.thump(0.5, 70, 30, 0.6); C.sfx('door', 0.6);
  };
  P.focus = () => { const m = mirrors.find(q => q.sol && q.s !== q.sol); return m ? room.toWorld(m.x, m.z + 1.5) : room.toWorld(0, WZ); };
  trace();
  return P;
}

/* ===================== 8) ARÈNE PLANTE / ACIER : les engrenages-fleurs ===================== */
// Quatre engrenages qui s'entraînent : tourner l'un d'un quart de tour (sens horaire) fait tourner ses voisins
// d'un quart de tour dans l'autre sens. Le but : que les quatre pétales pointent vers l'étoile (en haut).
// (4 engrenages en ligne : toute position a une solution ; avec 5, certaines n'en auraient pas.)
function gearPuzzle(room) {
  const g = room.group, P = { room, flag: 'puz_arene8', badge: 'badge8', done: false, title: 'Énigme : les engrenages-fleurs', hint: 'Tourne les engrenages (E) : chacun entraîne ses voisins dans l\'autre sens. Les quatre pétales doivent viser l\'étoile', win: '⚙️ Les quatre fleurs visent l\'étoile : la serre se remet en marche et les lianes d\'acier reculent !' };
  const halo = (col, s, op) => { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); sp.scale.setScalar(s); sp.userData.noToon = true; return sp; };
  const steel = M('#a4aebc', { metalness: 0.75, roughness: 0.28 }), dark = M('#3c4652', { metalness: 0.6, roughness: 0.45 }), vineM = M('#7a8696', { metalness: 0.85, roughness: 0.25 });
  const leafM = M('#3ad08a', { emissive: '#1aa85a', emissiveIntensity: 0.5, roughness: 0.45 });
  const WZ = 20, GZ = 27.5, GY = 3.4, GR = 2.45, XS = [-9, -3, 3, 9];
  // le mur de lianes d'acier en travers de la serre ; au milieu, un rideau de lianes plus épais (la porte)
  for (const [x0, x1] of [[-26, -3.2], [3.2, 26]]) {
    mesh(g, new THREE.BoxGeometry(x1 - x0, 0.6, 1.4), dark, (x0 + x1) / 2, 0.3, WZ);
    for (let x = x0 + 0.6; x < x1; x += 1.1) { const pts = []; for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(x + Math.sin(k * 1.3 + x) * 0.25, k * 0.7, WZ + Math.cos(k * 1.1 + x) * 0.3)); mesh(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.16, 6), vineM); if ((x * 10 | 0) % 3 === 0) { const lf = mesh(g, new THREE.SphereGeometry(0.35, 8, 6), leafM, x + 0.2, 2 + ((x * 7) % 3), WZ + 0.35); lf.scale.set(1, 0.4, 0.6); } }
    mesh(g, new THREE.BoxGeometry(x1 - x0, 0.5, 0.5), steel, (x0 + x1) / 2, 5.8, WZ);
    addBox(room, x0, x1, WZ - 0.8, WZ + 0.8);
  }
  const curtain = new THREE.Group(); g.add(curtain);
  for (let i = 0; i < 9; i++) { const x = -2.8 + i * 0.7, pts = []; for (let k = 0; k <= 8; k++) pts.push(new THREE.Vector3(x + Math.sin(k * 1.7 + i) * 0.2, k * 0.72, WZ + Math.cos(k * 1.2 + i) * 0.25)); curtain.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.2, 6), vineM)); }
  for (let i = 0; i < 10; i++) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.4, 8, 6), leafM); lf.position.set(-2.5 + (i % 5) * 1.25, 1 + (i >> 1) * 1.0, WZ + 0.4); lf.scale.set(1, 0.4, 0.6); curtain.add(lf); }
  const gate = addBox(room, -3.2, 3.2, WZ - 0.8, WZ + 0.8);
  // l'étoile au-dessus des lianes : elle s'allume quand les quatre fleurs la visent
  const star = new THREE.Group(); star.position.set(0, 8.2, WZ + 0.2); g.add(star);
  { const sh = new THREE.Shape(); for (let k = 0; k < 10; k++) { const a = Math.PI / 2 + k / 10 * TAU, r = k % 2 ? 0.55 : 1.4; sh[k ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
    mesh(star, new THREE.ExtrudeGeometry(sh, { depth: 0.3, bevelEnabled: false }), M('#fff2b0', { emissive: '#ffd040', emissiveIntensity: 0.6, metalness: 0.4, roughness: 0.3 })); }
  const sHalo = halo('#ffe080', 5, 0.35); sHalo.position.z = 0.4; star.add(sHalo);
  // le bâti d'acier des engrenages
  mesh(g, new THREE.BoxGeometry(26, 0.5, 1.2), dark, 0, 0.25, GZ - 0.5);
  for (const x of [-12.6, 12.6]) mesh(g, new THREE.BoxGeometry(0.6, GY + 3.2, 0.6), steel, x, (GY + 3.2) / 2, GZ - 0.5);
  mesh(g, new THREE.BoxGeometry(25.8, 0.4, 0.4), steel, 0, GY + 3, GZ - 0.5);
  addBox(room, -13, 13, GZ - 1.2, GZ + 0.3);
  // les quatre engrenages-fleurs (état : quarts de tour dans le sens horaire, 0 = le pétale vise l'étoile)
  const START = [3, 3, 3, 1];
  const gears = XS.map((x, i) => {
    const base = new THREE.Group(); base.position.set(x, GY, GZ); g.add(base);
    mesh(base, new THREE.CylinderGeometry(0.25, 0.25, 1.4, 10).rotateX(Math.PI / 2), steel, 0, 0, -0.5);
    const rot = new THREE.Group(); base.add(rot);
    mesh(rot, new THREE.CylinderGeometry(GR, GR, 0.4, 32).rotateX(Math.PI / 2), steel);
    for (let k = 0; k < 14; k++) { const a = (k + (i % 2) * 0.5) / 14 * TAU, t = mesh(rot, new THREE.BoxGeometry(0.55, 0.55, 0.4), steel, Math.cos(a) * (GR + 0.2), Math.sin(a) * (GR + 0.2), 0); t.rotation.z = a; }
    for (let k = 0; k < 4; k++) { const hole = mesh(rot, new THREE.CylinderGeometry(0.42, 0.42, 0.42, 14).rotateX(Math.PI / 2), dark, Math.cos(k * Math.PI / 2 + Math.PI / 4) * 1.4, Math.sin(k * Math.PI / 2 + Math.PI / 4) * 1.4, 0.02); void hole; }
    // la fleur : un cœur lumineux et un grand pétale qui sert d'aiguille
    const petalM = M('#c89aff', { emissive: '#8a4aff', emissiveIntensity: 0.7, roughness: 0.35 });
    const petal = mesh(rot, new THREE.SphereGeometry(0.62, 14, 10), petalM, 0, 1.25, 0.32); petal.scale.set(0.75, 1.6, 0.3);
    for (const s of [-1, 1]) { const small = mesh(rot, new THREE.SphereGeometry(0.4, 10, 8), leafM, s * 0.62, -0.45, 0.3); small.scale.set(1.2, 0.6, 0.3); small.rotation.z = s * 0.6; }
    const heart = mesh(rot, new THREE.SphereGeometry(0.42, 14, 10), M('#fff2b0', { emissive: '#ffd040', emissiveIntensity: 0.9 }), 0, 0, 0.35);
    const ok = halo('#7affb0', 3.2, 0); ok.position.set(0, 1.4, 0.6); rot.add(ok);
    const gq = { i, x, s: START[i], vis: -START[i] * Math.PI / 2, rot, petalM, ok, heart };
    rot.rotation.z = gq.vis;
    spot(room, x, GZ + 1.7, 'Tourner l\'engrenage-fleur', async () => {
      if (P.done) return C.say(null, 'Les quatre fleurs visent déjà l\'étoile. La serre ronronne.');
      turn(i); C.sfx('step', 0.4); C.sfx('confirm', 0.25); check();
    });
    return gq;
  });
  // tourner l'engrenage i d'un quart de tour (horaire) : ses voisins tournent d'un quart de tour dans l'autre sens
  function turn(i) { for (const [j, d] of [[i, 1], [i - 1, -1], [i + 1, -1]]) { const q = gears[j]; if (!q) continue; q.s = (q.s + d + 4) % 4; q.target = (q.target ?? q.vis) - d * Math.PI / 2; } }
  plaque(room, g, -17, 34.5, ['« Quand les quatre fleurs regardent l\'étoile, la serre s\'éveille et les lianes s\'écartent. » — Krostoss', 'Chaque {b}engrenage-fleur{/b} tourne d\'un quart de tour quand tu le touches (touche E)… et ses {b}voisins{/b} tournent d\'un quart de tour {b}dans l\'autre sens{/b} : ils sont engrenés !', 'Le but : que les quatre grands pétales violets pointent vers l\'{b}étoile{/b}, tout en haut, au-dessus des lianes. Une fleur bien tournée s\'illumine de vert.'], '#8a95a5');
  let lit = false;
  function check() {
    if (gears.every(q => q.s === 0) && !P.done) { lit = true; solved(P); }
  }
  // la solution (pour l'indice) : nombre de quarts de tour à donner à chaque engrenage, en partant de l'état actuel
  function solution() {
    for (let m = 0; m < 256; m++) { const x = [m & 3, (m >> 2) & 3, (m >> 4) & 3, (m >> 6) & 3];
      if (gears.every((q, i) => (q.s + x[i] - (x[i - 1] || 0) - (x[i + 1] || 0) + 400) % 4 === 0)) return x; }
    return null;
  }
  P.update = (dt) => {
    const t = G.time;
    for (const q of gears) { if (q.target !== undefined) { q.vis += (q.target - q.vis) * Math.min(1, dt * 8); q.rot.rotation.z = q.vis; }
      const good = q.s === 0; q.ok.material.opacity = good ? 0.55 + 0.2 * Math.sin(t * 4 + q.i) : 0; q.petalM.emissive.set(good ? '#3aff8a' : '#8a4aff'); q.petalM.color.set(good ? '#9affc8' : '#c89aff'); }
    const all = gears.every(q => q.s === 0); sHalo.material.opacity = all ? 0.75 + 0.2 * Math.sin(t * 5) : 0.25 + 0.08 * Math.sin(t * 2); star.rotation.y = Math.sin(t * 0.8) * 0.25;
    if (P.anim !== undefined && P.anim < 1) { P.anim = Math.min(1, P.anim + dt * 0.4); curtain.position.y = -P.anim * 6.2; curtain.scale.y = 1 - P.anim * 0.6; }
    void lit;
  };
  P.open = quiet => {
    removeBox(room, gate);
    if (quiet) { for (const q of gears) { q.s = 0; q.vis = 0; q.target = 0; q.rot.rotation.z = 0; } P.anim = 1; curtain.position.y = -6.2; curtain.visible = false; return; }
    P.anim = 0; Sound.thump && Sound.thump(0.5, 70, 30, 0.6); C.sfx('door', 0.6);
  };
  P.focus = () => { const x = solution(); const k = x ? x.findIndex(v => v > 0) : -1; return k >= 0 ? room.toWorld(XS[k], GZ + 1.7) : room.toWorld(0, WZ); };
  return P;
}

/** construit les énigmes (après les intérieurs) */
export function buildPuzzles(ctx, ROOMS) {
  C = ctx; PUZZLES.length = 0;
  for (const [id, fn] of [['arene', rockPuzzle], ['arene2', waterPuzzle], ['arene3', elecPuzzle], ['arene4', kitchenPuzzle], ['arene5', dojoPuzzle], ['arene6', glacePuzzle], ['arene7', miroirPuzzle], ['arene8', gearPuzzle]]) {
    const room = ROOMS[id]; if (!room) continue;
    const P = fn(room); room.puzzle = P; P.gateZ = P.gateZ ?? 20; PUZZLES.push(P);
  }
}
/** une partie chargée : les énigmes déjà résolues (ou les badges déjà gagnés) restent ouvertes */
export function syncPuzzles(f) { for (const P of PUZZLES) if (!P.done && (f[P.flag] || f[P.badge])) solved(P, true); }
export function updatePuzzles(dt, p) { const room = p.island; if (room && room.puzzle) room.puzzle.update(dt, p); }
