// Maquette « Îles Célestes » — combats 2D à l'ancienne (déroulé des jeux de la 3e génération) :
// Attaque / Sac / Pokémon / Fuite, sprites de face et de dos, barres de PV, capture, expérience.
// L'interface est dessinée par ce code ; les sprites des Pokémon viennent du dépôt PokeAPI, déjà utilisé par le jeu.
'use strict';
C.Combat = ui => {
  const { g, text, box, wrap, ico, img, ok } = ui, { W, H, R, P, ell, disc, mk, outline } = C;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), easeOut = k => 1 - (1 - k) * (1 - k), rnd = Math.random;
  const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const BR = C.BR = (() => { try { return window.parent !== window && window.parent.__celeste || null; } catch (e) { return null; } })();   // le jeu 3D, quand cette page tourne dedans
  // les réglages, partagés avec le monde 3D (même mémoire du navigateur) : volume des sons, vitesse du texte, touches
  const lsGet = k => { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }, lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const OPT = C.opt = (o => ({ sfx: o.sfx >= 0 && o.sfx <= 100 ? +o.sfx : 90, music: o.music >= 0 && o.music <= 100 ? +o.music : 70, text: [0.5, 1, 2.2].includes(o.text) ? o.text : 1 }))(lsGet('pokewiwi-options'));
  const setOpt = (k, v) => { OPT[k] = v; if (BR && BR.opt) BR.opt(k, v); else { const o = lsGet('pokewiwi-options'); o[k] = v; lsSet('pokewiwi-options', o); } };
  const KDEF = { up: 'KeyW', down: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', jump: 'Space', act: 'KeyE', bag: 'KeyI', team: 'KeyP', map: 'KeyC', dex: 'KeyX', lots: 'KeyL', cap: 'KeyT', ball: 'KeyB', comp: 'KeyV', time: 'KeyH', mute: 'KeyM' };   // les mêmes actions et les mêmes touches de départ que le monde 3D
  const KEYS = C.keys = BR && BR.keys ? BR.keys : (() => { const bind = Object.assign({}, KDEF, lsGet('pokewiwi-touches')); for (const a in bind) if (!(a in KDEF)) delete bind[a];
    return { bind, set(a, code) { const other = Object.keys(bind).find(k => bind[k] === code), old = bind[a]; if (other === a) return null; bind[a] = code; if (other) bind[other] = old; lsSet('pokewiwi-touches', bind); return other || null; }, reset() { Object.assign(bind, KDEF); lsSet('pokewiwi-touches', bind); } }; })();
  const KEY_ACTS = [['up', 'Avancer'], ['down', 'Reculer'], ['left', 'Gauche'], ['right', 'Droite'], ['run', 'Courir'], ['act', 'Valider / parler'], ['bag', 'Ouvrir le sac'], ['team', "Ouvrir l'équipe"]], K_RESERVED = new Set(['Escape', 'Tab', 'Enter', 'NumpadEnter', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'F5', 'F11', 'F12', 'MetaLeft', 'MetaRight']);
  C.keyAct = code => { const b = KEYS.bind; for (const [a] of KEY_ACTS) if (b[a] === code) return a; return code === 'ShiftRight' && b.run === 'ShiftLeft' ? 'run' : null; };   // l'action liée à une touche, parmi celles qui servent ici
  const KN = { Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj droite', ControlLeft: 'Ctrl', ControlRight: 'Ctrl droite', AltLeft: 'Alt', AltRight: 'Alt Gr', CapsLock: 'Verr. Maj', Backspace: 'Retour', Delete: 'Suppr', Insert: 'Inser' }, AZ = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', Semicolon: 'M', KeyM: ',' };
  let KLAY = null; try { navigator.keyboard.getLayoutMap().then(m => { KLAY = m; }).catch(() => { }); } catch (e) { }
  const keyName = C.keyName = code => { if (BR && BR.keys && BR.keys.name) return BR.keys.name(code); if (!code) return '-'; if (KN[code]) return KN[code]; const l = KLAY && KLAY.get(code); if (l && l.trim()) return l.toUpperCase(); if (/^fr/i.test(navigator.language || '') && !KLAY && AZ[code]) return AZ[code]; if (/^Key[A-Z]$/.test(code)) return code.slice(3); if (/^Digit\d$/.test(code)) return code.slice(5); return code; };
  // « super chromatique » (1 sur 512, shiny = 2) : l'image normale, repeinte aux couleurs opposées (le jaune devient bleu, le rouge turquoise, le vert rose) ;
  // ce qui est gris ou blanc vire au bleu, pour qu'on le reconnaisse toujours du premier coup d'œil
  const supers = {}, supIm = C.supIm = (src, key, alt) => { if (supers[key]) return supers[key]; const c = supers[key] = document.createElement('canvas'); c.width = c.height = 0;
    const go = im => { const done = () => { if (!im.naturalWidth) { if (alt) { const a = alt(); alt = null; go(a); } return; } const w = im.naturalWidth, h = im.naturalHeight; c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(im, 0, 0);
        try { const d = x.getImageData(0, 0, w, h), p = d.data; for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), l = (mx + mn) / 2, dl = mx - mn; let hh = 0, s = 0;
            if (dl > 0.001) { s = dl / (1 - Math.abs(2 * l - 1)); hh = mx === r ? ((gg - b) / dl + 6) % 6 : mx === gg ? (b - r) / dl + 2 : (r - gg) / dl + 4; hh /= 6; }
            if (l < 0.13) continue;   // les contours restent sombres
            if (s < 0.2) { hh = 0.6; s = l > 0.82 ? 0.45 : 0.5; } else { hh = (hh + 0.5) % 1; s = Math.min(1, s * 1.15); }
            const q = l < 0.5 ? l * (1 + s) : l + s - l * s, pp = 2 * l - q, f = t => { t = (t % 1 + 1) % 1; return t < 1 / 6 ? pp + (q - pp) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? pp + (q - pp) * (2 / 3 - t) * 6 : pp; };
            p[i] = Math.round(f(hh + 1 / 3) * 255); p[i + 1] = Math.round(f(hh) * 255); p[i + 2] = Math.round(f(hh - 1 / 3) * 255); } x.putImageData(d, 0, 0); } catch (e) { }
        c.naturalWidth = w; c.naturalHeight = h; c.complete = true; };
      if (im.complete) done(); else { im.addEventListener('load', done); im.addEventListener('error', done); } }; go(src); return c; };
  // Méga-Évolutions inventées pour le jeu : aucune image toute faite. On part du dessin de l'espèce, on change ses couleurs,
  // puis on redessine par-dessus, pixel par pixel (une lettre = une couleur de pal, « _ » efface, « . » ne touche à rien).
  // petits outils de dessin pour les Méga inventées : trait, polygone plein bordé de noir, éclair, arc électrique (derrière le Pokémon)
  const KIT = (px, back) => { const ln = (x0, y0, x1, y1, f) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)); for (let i = 0; i <= n; i++) f(Math.round(x0 + (x1 - x0) * i / (n || 1)), Math.round(y0 + (y1 - y0) * i / (n || 1))); };
    const poly = (pts, ch, out = '#', paint = px) => { const ys = pts.map(p => p[1]), y0 = Math.min(...ys), y1 = Math.max(...ys), on = new Set(); for (let y = y0; y <= y1; y++) { const xs = []; for (let i = 0; i < pts.length; i++) { const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length]; if ((ay <= y + 0.5 && by > y + 0.5) || (by <= y + 0.5 && ay > y + 0.5)) xs.push(ax + (y + 0.5 - ay) * (bx - ax) / (by - ay)); } xs.sort((a, b) => a - b); for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) on.add(x + ',' + y); }
      for (let i = 0; i < pts.length; i++) ln(pts[i][0], pts[i][1], pts[(i + 1) % pts.length][0], pts[(i + 1) % pts.length][1], (x, y) => on.add(x + ',' + y));
      const has = (x, y) => on.has(x + ',' + y); for (const k of on) { const [x, y] = k.split(',').map(Number), edge = !has(x - 1, y) || !has(x + 1, y) || !has(x, y - 1) || !has(x, y + 1); paint(x, y, edge && out ? out : typeof ch === 'function' ? ch(x, y) : ch); } };
    const bolt = (pts, core, side) => { for (let i = 0; i + 1 < pts.length; i++) ln(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], (x, y) => { px(x + 1, y, side); px(x, y + 1, side); }); for (let i = 0; i + 1 < pts.length; i++) ln(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], (x, y) => px(x, y, core)); };
    const arc = pts => { for (let i = 0; i + 1 < pts.length; i++) ln(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], (x, y) => { back(x, y, 'C'); back(x + 1, y, 'c'); }); for (let i = 0; i + 1 < pts.length; i++) ln(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], (x, y) => back(x, y, 'W')); };
    return { ln, poly, bolt, arc }; };
  const MADE = { m55: { dex: 55, swap: { a4c5ff: '8fd0ff', '8bacd5': '3f6fd0', '7b7bb4': '2b2f86', '31526a': '101a4a' },   // un corps bien plus sombre
    pal: { '#': '101010', D: '101a4a', B: '3f6fd0', L: '8fd0ff', S: '2b2f86', C: '7ff6ff', c: '2fb4ee', W: 'ffffff', r: 'de1818', R: '8b0000', p: 'ff8a9a' },
    draw(row, px, back) {
      // l'aura : des flammes d'eau qui montent du sol, derrière lui (back ne peint que là où il n'y a rien)
      const flame = (x, yb, h, wid, ph) => { for (let k = 0; k <= h; k++) { const t = k / h, Y = yb - k, w = Math.max(1, Math.round(wid * (1 - Math.pow(t, 1.4)))), cx = x + Math.round(Math.sin(k * 0.42 + ph) * 1.6 * t), L = cx - (w >> 1); for (let j = 0; j < w; j++) back(L + j, Y, w >= 3 && (j === 0 || j === w - 1) ? 'c' : w >= 5 && j === (w >> 1) && t < 0.55 ? 'W' : 'C'); } };
      flame(20, 79, 11, 5, 0.5); flame(29, 79, 20, 7, 2.2); flame(46, 79, 16, 7, 4); flame(60, 79, 12, 5, 1.2); flame(68, 79, 19, 7, 5.2); flame(77, 79, 10, 5, 3);
      // une lame : base (x0, yb), longueur, pente vers l'arrière, largeur selon la hauteur ; pointe lumineuse
      const blade = (x0, yb, len, sl, W, col, edge) => { let top = x0; for (let k = 0; k < len; k++) { const Y = yb - k, w = W(k), L = x0 + Math.floor(k * sl), tip = k >= len - 3; top = L; px(L - 1, Y, 'D'); for (let j = 0; j < w; j++) px(L + j, Y, tip ? (k === len - 1 ? 'W' : 'C') : j === 0 && (edge || w > 2) ? (edge || 'L') : j === w - 1 && w > 2 ? 'S' : col); px(L + w, Y, '#'); } px(top, yb - len, 'D'); };
      // la couronne : les petites pointes de la tête laissent la place à cinq longues lames
      for (let Y = 16; Y <= 24; Y++) for (let X = 36; X <= 54; X++) px(X, Y, '_');
      blade(55, 26, 9, 1, k => k < 4 ? 2 : 1, 'B'); blade(50, 24, 13, 0.8, k => k < 5 ? 3 : k < 10 ? 2 : 1, 'B'); blade(45, 24, 19, 0.5, k => k < 8 ? 4 : k < 13 ? 3 : k < 16 ? 2 : 1, 'B'); blade(41, 24, 14, 0.3, k => k < 6 ? 3 : k < 11 ? 2 : 1, 'B'); blade(37, 24, 8, 0.12, k => k < 4 ? 2 : 1, 'S');
      // la gemme du front, devenue énorme
      row(38, 31, 'LLL'); row(38, 32, 'BBB'); row(39, 33, 'BB'); row(39, 28, 'R'); row(38, 29, 'RrR'); row(37, 30, 'RrWrR'); row(37, 31, 'RprrR'); row(38, 32, 'RrR'); row(39, 33, 'R');
      // les yeux brillent et laissent une traînée de lumière
      px(36, 33, 'C'); px(36, 34, 'W'); px(45, 33, 'C'); px(43, 34, 'W'); px(44, 34, 'C'); px(45, 34, 'W'); px(44, 35, 'W'); px(45, 35, 'C'); px(42, 35, 'C'); row(46, 32, 'CC'); row(48, 31, 'Cc'); row(50, 30, 'c');
      // la queue finit en grand trident
      px(72, 13, 'D'); row(71, 14, 'DW#'); row(71, 15, 'DC#'); row(71, 16, 'DC#'); row(65, 17, 'D.....DC#.....D'); row(64, 18, 'DW#...DCB#...DW#'); row(64, 19, 'DC#...DBB#...DC#'); row(64, 20, 'DCB#..DBB#..DCB#'); row(64, 21, 'DBB#..DBB#..DBB#'); row(65, 22, 'DBBDDDBBDDDBB#');
      row(66, 23, 'DLBBBBBBBBB#'); row(67, 24, 'DLBBBBBBB#'); row(68, 25, 'DLBBBBB#'); row(69, 26, 'DBBBB#'); row(70, 27, 'DBBB#'); for (let Y = 28; Y <= 33; Y++) row(71, Y, 'DB#');
      // une lame d'eau sur chaque bras
      blade(56, 39, 12, 0.55, k => Math.max(1, 6 - (k >> 1)), 'B', 'C'); blade(20, 39, 11, 0.5, k => Math.max(1, 5 - (k >> 1)), 'B', 'C'); } },
    // Méga-Libégon, pour K6 : un dragon d'orage. Corps bleu nuit, ailes jaunes traversées d'un éclair, couronne et queue en éclair, arcs électriques autour
    m330: { dex: 330, regions: [{ seeds: [[20, 30], [16, 27], [65, 30], [60, 36], [55, 42]], over: ['b4de73', '8ba452', 'deff8b', '83bd62'], swap: { b4de73: 'ffe14a', '8ba452': 'f2a516', deff8b: 'fff6b0', '83bd62': 'e8b830' } }],
      swap: { b4de73: '3a4f9e', '8ba452': '2a3878', deff8b: '6d86d6', '83bd62': '34489a', '526220': '121a44', '94d59c': 'f2d43c', '6aa473': 'c08a10', '315a5a': '4a2c06', '5a7b52': '7a5a10', de6273: '6ff2ff', cd394a: '2fb4ee', '832939': '1a3a8a', ffa4b4: 'e0fbff' },
      pal: { '#': '101010', N: '121a44', B: '3a4f9e', Y: 'ffe14a', A: 'f2a516', C: '6ff2ff', c: '2fb4ee', W: 'ffffff', G: 'f2d43c', O: 'c08a10' },
      draw(row, px, back) { const { poly, bolt, arc } = KIT(px, back);
        arc([[11, 20], [7, 24], [10, 26], [5, 31]]); arc([[79, 18], [84, 20], [82, 23], [88, 25]]); arc([[86, 50], [90, 53], [87, 55], [92, 59]]);   /* rien sous ses pieds : le dessin se pose sur son socle */ arc([[9, 46], [5, 50], [8, 51], [4, 56]]);
        bolt([[17, 27], [25, 31], [21, 33], [31, 39], [27, 40], [35, 45]], 'N', 'A'); bolt([[73, 25], [64, 30], [68, 32], [57, 38], [61, 39], [52, 44]], 'N', 'A');
        poly([[37, 20], [33, 9], [37, 11], [36, 2], [44, 16], [40, 15], [42, 21]], (x, y) => y < 8 ? 'W' : 'Y');
        for (let Y = 37; Y <= 51; Y++) for (let X = 62; X <= 77; X++) px(X, Y, '_');
        poly([[90, 30], [82, 42], [87, 42], [73, 56], [77, 46], [71, 46], [82, 31]], (x, y) => y < 38 ? 'W' : 'Y'); } },
    // Méga-Mewtwo V, pour Max : Mewtwo devenu ombre. Corps noir violacé, couronne en V, ailes d'ombre en V, ventre et queue d'un bleu spectral, une sphère de vide dans la main
    m150: { dex: 150, swap: { ded5e6: '3c3658', b4acc5: '2b2742', '837b9c': '1d1a2f', '393952': '0d0b18', eee6ee: '5e5886', ffffff: 'a8a2d8', '6a319c': '1fb8c8', '9441bd': '4fe6e6', b44aee: 'c8fff8', '392052': '0a4a5a' },
      pal: { '#': '0d0b18', K: '0d0b18', B: '3c3658', C: '4fe6e6', c: '1fb8c8', T: '0a4a5a', W: 'ffffff', M: 'ff3fa4', m: 'b0186a', P: 'ff9ad0', V: '4a1f7a', v: '2c1050', U: '7a3ab8' },
      draw(row, px, back) { const { poly, ln } = KIT(px, back);
        poly([[50, 46], [93, 4], [82, 24], [90, 22], [74, 40], [80, 39], [62, 52]], (x, y) => (x + y) % 8 === 0 ? 'M' : (x + y) % 8 === 1 ? 'U' : 'V', 'v', back);
        poly([[40, 44], [3, 8], [12, 27], [4, 26], [20, 40], [14, 40], [30, 52]], (x, y) => (x - y + 96) % 8 === 0 ? 'M' : (x - y + 96) % 8 === 1 ? 'U' : 'V', 'v', back);
        poly([[31, 25], [19, 5], [40, 20]], 'B'); poly([[37, 20], [57, 5], [45, 26]], 'B');   /* pointes à y = 4 au moins : en combat, le haut de l'image est coupé */
        ln(20, 7, 33, 22, (x, y) => { px(x + 1, y, 'C'); px(x + 2, y, 'c'); }); ln(55, 7, 42, 23, (x, y) => { px(x - 1, y, 'C'); px(x - 2, y, 'c'); });
        row(36, 20, 'KMMK'); row(36, 21, 'MPMm'); row(37, 22, 'Mm');
        for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) { const r = Math.hypot(x, y); if (r <= 7.2) back(10 + x, 52 + y, r > 6.2 ? 'T' : r > 5.2 ? 'C' : r > 4.4 ? 'M' : 'K'); } back(8, 50, 'W'); back(9, 49, 'P');
        row(41, 40, 'M...M'); row(41, 41, 'M...M'); row(42, 42, 'M.M'); row(42, 43, 'MPM'); row(43, 44, 'M'); } } };
  const madeIms = {}, madeIm = (id, back) => { const key = id + (back ? 'b' : 'f'); if (madeIms[key]) return madeIms[key]; const A = MADE[id], c = madeIms[key] = document.createElement('canvas'); c.width = c.height = 0; const src = sprite(A.dex, back, false);
    const done = () => { const w = src.naturalWidth, h = src.naturalHeight; if (!w) return; c.width = w; c.height = h; const x = c.getContext('2d'); x.drawImage(src, 0, 0);
      try { const d = x.getImageData(0, 0, w, h), p = d.data, put = (i, s) => { p[i] = parseInt(s.slice(0, 2), 16); p[i + 1] = parseInt(s.slice(2, 4), 16); p[i + 2] = parseInt(s.slice(4, 6), 16); p[i + 3] = 255; };
        const hx = i => ((1 << 24) | (p[i] << 16) | (p[i + 1] << 8) | p[i + 2]).toString(16).slice(1), reg = new Int8Array(w * h).fill(-1);
        if (!back) (A.regions || []).forEach((Rg, ri) => { const st = Rg.seeds.map(([X, Y]) => Y * w + X); while (st.length) { const q = st.pop(); if (reg[q] >= 0 || !p[q * 4 + 3] || !Rg.over.includes(hx(q * 4))) continue; reg[q] = ri; const X = q % w, Y = (q / w) | 0; if (X > 0) st.push(q - 1); if (X < w - 1) st.push(q + 1); if (Y > 0) st.push(q - w); if (Y < h - 1) st.push(q + w); } });
        for (let q = 0; q < w * h; q++) { const i = q * 4; if (!p[i + 3]) continue; const s = (reg[q] >= 0 ? A.regions[reg[q]].swap : A.swap)[hx(i)]; if (s) put(i, s); }
        if (!back && w === 96 && h === 96) { const px = (X, Y, ch) => { if (X < 0 || Y < 0 || X >= w || Y >= h) return; const i = (Y * w + X) * 4; if (ch === '_') p[i + 3] = 0; else put(i, A.pal[ch]); }, full = new Uint8Array(w * h); for (let i = 0; i < w * h; i++) full[i] = p[i * 4 + 3] ? 1 : 0;
          A.draw((X, Y, s) => { for (let i = 0; i < s.length; i++) if (s[i] !== '.') px(X + i, Y, s[i]); }, px, (X, Y, ch) => { if (X >= 0 && Y >= 0 && X < w && Y < h && !full[Y * w + X]) px(X, Y, ch); }); }   // de dos, on ne change que les couleurs
        x.putImageData(d, 0, 0); } catch (e) { }
      c.naturalWidth = w; c.naturalHeight = h; c.complete = true; c.dispatchEvent(new Event('load')); };
    if (src.complete) done(); else { src.addEventListener('load', done); src.addEventListener('error', done); } return c; };
  const sprites = {}, sprite = (dex, back, shiny) => { if (shiny === 2) return supIm(sprite(dex, back, false), (back ? 'b' : 'f') + dex, back ? () => sprite(dex, false, false) : null); if (MADE[dex]) return madeIm(dex, back); const k = (back ? 'b' : 'f') + (shiny ? 's' : '') + dex; return sprites[k] || (sprites[k] = img(SPR + (back ? 'back/' : '') + (shiny ? 'shiny/' : '') + dex + '.png')); };
  const SEQ = { shiny: [1568, 2093, 2637, 3136, 2637, 3136, 4186, 3136, 4186, 5274], shinyFar: [2093, 2637, 3136, 4186], tick: [1319], door: [330, 247], heal: [659, 784, 1047, 784, 1047, 1319, 1568], pop: [784, 1175] };
  /* petits bruitages façon jeux Pokémon, fabriqués par le code : une voix (carrée, triangle...) qui glisse, ou un souffle filtré (herbe, lancer, coups) */
  const tone = (A, o, type, f0, f1, t, dur, v) => { const s = A.createOscillator(), g = A.createGain(); s.type = type; s.frequency.setValueAtTime(f0, t); if (f1 !== f0) s.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + Math.min(0.008, dur / 4)); g.gain.exponentialRampToValueAtTime(0.0003, t + dur); s.connect(g); g.connect(o); s.start(t); s.stop(t + dur + 0.02); };
  const hiss = (A, o, f0, f1, q, t, dur, v, att = 0.004) => { const s = A.createBufferSource(), f = A.createBiquadFilter(), g = A.createGain(); s.buffer = C.synth.noise(A); s.loop = true; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(f0, t); if (f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t + dur); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.4, t + att); g.gain.exponentialRampToValueAtTime(0.0003, t + dur); s.connect(f); f.connect(g); g.connect(o); s.start(t, Math.random() * 0.9); s.stop(t + dur + 0.02); };
  const seqT = (A, o, t, L, dt, dur, v, type = 'square') => L.forEach((f, i) => tone(A, o, type, f, f, t + i * dt, i === L.length - 1 ? dur * 2.5 : dur, v));
  const FX = {
    grass: (A, o, t, v) => { const b = STEPS.length ? STEPS[lastStep = (lastStep + 1 + ((Math.random() * Math.max(1, STEPS.length - 1)) | 0)) % STEPS.length] : null;   // un vrai pas dans l'herbe, comme dans le monde 3D
      if (b) { const s = A.createBufferSource(), lp = A.createBiquadFilter(), g = A.createGain(); s.buffer = b; s.playbackRate.value = 0.96 * (0.94 + Math.random() * 0.12); lp.type = 'lowpass'; lp.frequency.value = 3000; lp.Q.value = 0.4; g.gain.value = 0.22 * v * (0.88 + Math.random() * 0.24); s.connect(lp); lp.connect(g); g.connect(o); s.start(t); }
      const f1 = 2200 * (0.9 + Math.random() * 0.2), f2 = 1400 * (0.9 + Math.random() * 0.2); hiss(A, o, f1, f1 * 0.8, 0.5, t, 0.14, (b ? 0.07 : 0.2) * v); hiss(A, o, f2, f2 * 0.8, 0.6, t + 0.02, 0.09, (b ? 0.05 : 0.14) * v); },   // + léger froissement des hautes herbes (doux : filtré bas, à peine audible)
    bump: (A, o, t, v) => tone(A, o, 'square', 120, 70, t, 0.09, 0.07 * v),   // on se cogne
    menu: (A, o, t, v) => seqT(A, o, t, [988, 1319], 0.05, 0.05, 0.04 * v), menuClose: (A, o, t, v) => seqT(A, o, t, [1319, 988], 0.05, 0.05, 0.04 * v),
    sel: (A, o, t, v) => tone(A, o, 'square', 1760, 1760, t, 0.045, 0.035 * v),   // on valide un choix
    throw: (A, o, t, v) => hiss(A, o, 500, 3200, 2, t, 0.34, 0.9 * v, 0.14),   // la Ball fend l'air
    ballOpen: (A, o, t, v) => { hiss(A, o, 1200, 6500, 1.2, t, 0.36, 0.7 * v); tone(A, o, 'triangle', 400, 1700, t, 0.3, 0.1 * v); },   // la Ball s'ouvre, le Pokémon sort
    absorb: (A, o, t, v) => { tone(A, o, 'triangle', 1800, 280, t, 0.42, 0.1 * v); hiss(A, o, 5200, 800, 1.5, t, 0.42, 0.5 * v, 0.02); },   // rayon rouge : il rentre dans la Ball
    click: (A, o, t, v) => { tone(A, o, 'square', 1500, 1500, t, 0.03, 0.06 * v); hiss(A, o, 3000, 3000, 2, t, 0.04, 0.8 * v, 0.002); },
    wobble: (A, o, t, v) => { tone(A, o, 'triangle', 700, 340, t, 0.07, 0.14 * v); hiss(A, o, 2500, 2500, 3, t, 0.03, 0.7 * v, 0.002); tone(A, o, 'triangle', 600, 300, t + 0.13, 0.07, 0.1 * v); },   // la Ball remue
    caught: (A, o, t, v) => { FX.click(A, o, t, v); seqT(A, o, t + 0.16, [1047, 1319, 1568, 2093], 0.09, 0.09, 0.045 * v); },
    breakfree: (A, o, t, v) => { hiss(A, o, 800, 4200, 0.8, t, 0.26, 1 * v, 0.003); tone(A, o, 'square', 300, 900, t, 0.15, 0.05 * v); },
    flee: (A, o, t, v) => { for (let i = 0; i < 3; i++) hiss(A, o, 2600 - i * 500, 900 - i * 150, 1.6, t + i * 0.11, 0.1, 0.9 * v); },   // fuite : trois pas rapides
    hit: (A, o, t, v) => { hiss(A, o, 1400, 300, 0.7, t, 0.16, 1.3 * v, 0.002); tone(A, o, 'square', 160, 60, t, 0.12, 0.08 * v); },
    hitWeak: (A, o, t, v) => hiss(A, o, 2200, 900, 1.2, t, 0.09, 0.9 * v, 0.002),   // pas très efficace : un petit coup sec
    hitSuper: (A, o, t, v) => { hiss(A, o, 1000, 150, 0.6, t, 0.32, 1.5 * v, 0.002); tone(A, o, 'square', 140, 45, t, 0.26, 0.1 * v); hiss(A, o, 4200, 1500, 1, t + 0.05, 0.2, 0.7 * v); },   // super efficace : gros impact
    crit: (A, o, t, v) => tone(A, o, 'sawtooth', 2600, 600, t, 0.13, 0.035 * v),
    faint: (A, o, t, v) => tone(A, o, 'square', 700, 70, t, 0.7, 0.05 * v),   // il tombe K.O.
    levelup: (A, o, t, v) => { seqT(A, o, t, [784, 988, 1175, 1568], 0.08, 0.08, 0.045 * v); seqT(A, o, t, [392, 494, 587, 784], 0.08, 0.08, 0.06 * v, 'triangle'); },
    statDown: (A, o, t, v) => { for (let i = 0; i < 4; i++) tone(A, o, 'square', 1300 - i * 230, 1050 - i * 230, t + i * 0.07, 0.07, 0.035 * v); },
    statUp: (A, o, t, v) => { for (let i = 0; i < 4; i++) tone(A, o, 'square', 610 + i * 230, 860 + i * 230, t + i * 0.07, 0.07, 0.035 * v); },
    potion: (A, o, t, v) => seqT(A, o, t, [1319, 1568, 2093, 2637], 0.06, 0.07, 0.07 * v, 'sine'),   // soin : petites étincelles
    buy: (A, o, t, v) => seqT(A, o, t, [1976, 2637], 0.07, 0.07, 0.04 * v) };   // ka-ching
  const STEPS = []; let lastStep = 0, stepsAsked = false;   // les pas dans l'herbe (assets/audio/pas, Kenney « Impact Sounds », CC0)
  const loadSteps = A => { if (stepsAsked) return; stepsAsked = true; for (let i = 0; i < 5; i++) fetch('../assets/audio/pas/herbe' + i + '.ogg').then(r => r.arrayBuffer()).then(a => A.decodeAudioData(a)).then(b => { STEPS.push(b); }).catch(() => { }); };
  let AC = null; const sfx = C.sfx = (name, X) => { try { if (!X) { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); loadSteps(AC); } const A = X || AC, vol = (BR && BR.volume ? BR.volume() : 1) * (name === 'shinyFar' ? 0.5 : 1) * (X ? 90 : OPT.sfx) / 90, t0 = A.currentTime + 0.02;
      if (FX[name]) { if (vol > 0) FX[name](A, A.destination, t0, vol); C.sfxLog = (C.sfxLog || []).concat(name).slice(-30); return; }
      if (name === 'next') { const o = AC.createOscillator(), gn = AC.createGain(); o.type = 'square'; o.frequency.setValueAtTime(1397, t0); o.frequency.setValueAtTime(1047, t0 + 0.035); gn.gain.setValueAtTime(0.0001, t0); gn.gain.linearRampToValueAtTime(0.05 * vol, t0 + 0.005); gn.gain.setValueAtTime(0.05 * vol, t0 + 0.05); gn.gain.exponentialRampToValueAtTime(0.0005, t0 + 0.1); o.connect(gn); gn.connect(AC.destination); o.start(t0); o.stop(t0 + 0.11); C.sfxN = (C.sfxN | 0) + 1; return; }   /* le petit « bip » quand on passe une phrase */
      (SEQ[name] || SEQ.shiny).forEach((f, i) => { const o = AC.createOscillator(), gn = AC.createGain(), t = t0 + i * (name === 'heal' ? 0.14 : 0.075); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f, t); gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(0.1 * vol, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0006, t + 0.38); o.connect(gn); gn.connect(AC.destination); o.start(t); o.stop(t + 0.4); }); } catch (e) { } };
  /* le cri de chaque Pokémon : fabriqué par ce code à partir de son numéro, donc toujours le même pour une espèce et différent d'une espèce à l'autre.
     Grave et long pour les costauds, aigu et bref pour les petits ; low : plus grave et traînant (K.O.). Deux voix carrées qui glissent, plus un souffle. */
  const cry = C.cry = (dex, low, X) => { try { if (!X) { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); } const A = X || AC, d = DEX[dex] || DEX[25], SY = C.synth;
      let s = (Math.imul(dex | 0, 2654435761) ^ 0x5bd1e995) >>> 0; const r = () => { s = (Math.imul(s ^ (s >>> 15), 2246822507) + 0x9e3779b9) >>> 0; return (s >>> 8) / 16777216; };
      const leg = d[3] <= 3, big = clamp((d[2].reduce((a, b) => a + b, 0) - 200) / 480, 0, 1), vol = (BR && BR.volume ? BR.volume() : 1) * (X ? 90 : OPT.sfx) / 90 * 0.15, slow = (low ? 1.4 : 1) * (leg ? 1.8 : 1);
      let out = A.destination; if (leg) { const inp = A.createGain(), dl = A.createDelay(1), fb = A.createGain(), wet = A.createGain(); dl.delayTime.value = 0.19; fb.gain.value = 0.4; wet.gain.value = 0.6; inp.connect(A.destination); inp.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(A.destination); out = inp; }   // les légendaires résonnent
      const f0 = (1150 - 800 * big) * (0.8 + r() * 0.45) * (low ? 0.7 : 1) * (leg ? 0.72 : 1), n = (leg ? 3 : 2) + ((r() * 3) | 0), duty = [0.125, 0.25, 0.5][(r() * 3) | 0], harm = [1.5, 2, 0.5, 1.25, 0.75][(r() * 5) | 0]; let t = A.currentTime + 0.03; const t0 = t;
      for (let i = 0; i < n; i++) { const dur = (0.07 + r() * 0.16 + big * 0.1) * slow, a = f0 * (0.6 + r() * 0.9), b = a * (0.55 + r()), vib = r() < 0.4 ? 18 + r() * 30 : 0;
        for (const [mul, v, dl] of leg ? [[1, 1, 0], [harm, 0.45, 0.012], [0.5, 0.75, 0.02]] : [[1, 1, 0], [harm, 0.45, 0.012]]) { const o = A.createOscillator(), gn = A.createGain(), ts = t + dl; if (SY) o.setPeriodicWave(SY.pulse(A, duty)); else o.type = 'square';
          o.frequency.setValueAtTime(a * mul, ts); o.frequency.exponentialRampToValueAtTime(Math.max(40, b * mul), ts + dur);
          if (vib) { const l = A.createOscillator(), lg = A.createGain(); l.frequency.value = vib; lg.gain.value = a * mul * 0.06; l.connect(lg); lg.connect(o.frequency); l.start(ts); l.stop(ts + dur + 0.1); }
          gn.gain.setValueAtTime(0.0001, ts); gn.gain.linearRampToValueAtTime(vol * v, ts + 0.008); gn.gain.setValueAtTime(vol * v, ts + dur * 0.7); gn.gain.exponentialRampToValueAtTime(0.0002, ts + dur + 0.04); o.connect(gn); gn.connect(out); o.start(ts); o.stop(ts + dur + 0.06); }
        t += dur * (0.75 + r() * 0.3); }
      if (SY && r() < 0.75) { const src = A.createBufferSource(), f = A.createBiquadFilter(), gn = A.createGain(), len = Math.min(0.35, (t - t0) * (0.4 + r() * 0.5)), ts = t - len; src.buffer = SY.noise(A); f.type = 'bandpass'; f.frequency.value = (2600 - 1800 * big) * (0.7 + r() * 0.6); f.Q.value = 1.2;
        gn.gain.setValueAtTime(0.0001, ts); gn.gain.linearRampToValueAtTime(vol * 2.2, ts + 0.02); gn.gain.exponentialRampToValueAtTime(0.0002, ts + len + 0.05); src.connect(f); f.connect(gn); gn.connect(A.destination); src.start(ts, r() * 0.4, len + 0.08); }
      C.cries = (C.cries || []).concat([[dex, !!low, +(t - t0).toFixed(2)]]).slice(-12); return t - t0; } catch (e) { return 0; } };
  let TAL = null; C.talReady = import('../js/data/talents.js').then(mod => { TAL = mod; for (const m of team.concat(pc)) ab(m); }).catch(() => { });
  const talents = dex => { const t = TAL && TAL.DEX_TALENTS[dex]; if (!t) return []; return t.h && !t.n.includes(t.h) ? [...t.n, t.h] : t.n.slice(); };
  const hiddenT = (dex, id) => { const t = TAL && TAL.DEX_TALENTS[dex]; return !!t && t.h === id && !t.n.includes(id); }, TLOC = { disguise: 'Déguisement' }, tname = id => TLOC[id] || (TAL && TAL.TALENTS[id] ? TAL.TALENTS[id].name : '...');   // TLOC : les talents que le jeu en relief ne connaît pas
  const ab = C.ab = m => { if (m.mega) return m.ab; if (m.ab && (!TAL || talents(m.dex).includes(m.ab))) return m.ab; const t = TAL && TAL.DEX_TALENTS[m.dex]; if (!t || !t.n.length) return m.ab || null; m.ab = t.h && !t.n.includes(t.h) && Math.random() < 0.05 ? t.h : t.n[(Math.random() * t.n.length) | 0]; return m.ab; };
  // ce que chaque talent fait dans les combats des Îles Célestes (les autres n'ont pas encore d'effet ici)
  const AB = { overgrow: 'Au tiers de ses PV, ses attaques Plante font x1,5.', blaze: 'Au tiers de ses PV, ses attaques Feu font x1,5.', torrent: 'Au tiers de ses PV, ses attaques Eau font x1,5.', swarm: 'Au tiers de ses PV, ses attaques Insecte font x1,5.',
    intimidate: "À son entrée, l'Attaque de l'adversaire baisse.", levitate: 'Les attaques Sol ne le touchent pas.', 'water-absorb': 'Les attaques Eau le soignent au lieu de le blesser.', 'volt-absorb': 'Les attaques Électrik le soignent au lieu de le blesser.',
    'lightning-rod': 'Les attaques Électrik ne le touchent pas.', 'motor-drive': 'Les attaques Électrik ne le touchent pas.', 'flash-fire': 'Les attaques Feu ne le touchent pas.', 'sap-sipper': 'Les attaques Plante ne le touchent pas.', 'storm-drain': 'Les attaques Eau ne le touchent pas.',
    'thick-fat': 'Les attaques Feu et Glace lui font moitié moins mal.', sturdy: 'Avec tous ses PV, il survit à un coup fatal avec 1 PV.', 'shell-armor': 'Il ne subit jamais de coup critique.', 'battle-armor': 'Il ne subit jamais de coup critique.',
    sniper: 'Ses coups critiques font x3 au lieu de x2.', 'super-luck': 'Ses coups critiques sont deux fois plus fréquents.', technician: 'Ses attaques de puissance 60 ou moins font x1,5.', adaptability: 'Le bonus de son propre type passe à x2.',
    hustle: 'Attaques physiques x1,5, mais un peu moins précises.', 'huge-power': 'Ses attaques physiques sont doublées.', 'pure-power': 'Ses attaques physiques sont doublées.', 'tinted-lens': 'Ses attaques peu efficaces font quand même x2.',
    drizzle: 'Il fait tomber la pluie : attaques Eau x1,5 et attaques Feu x0,5.',
    pressure: "Les attaques qu'il subit coûtent 1 PP de plus.", 'clear-body': 'Ses statistiques ne peuvent pas baisser.', 'white-smoke': 'Ses statistiques ne peuvent pas baisser.', 'full-metal-body': 'Ses statistiques ne peuvent pas baisser.',
    'hyper-cutter': 'Son Attaque ne peut pas baisser.', 'big-pecks': 'Sa Défense ne peut pas baisser.', 'run-away': 'Il réussit toujours à fuir les Pokémon sauvages.', 'speed-boost': 'Sa Vitesse augmente à chaque fin de tour.',
    moxie: 'Quand il met un ennemi K.O., son Attaque monte.', regenerator: 'Il récupère 1/3 de ses PV en quittant le combat.', filter: 'Les attaques super efficaces lui font moins mal.', 'solid-rock': 'Les attaques super efficaces lui font moins mal.',
    multiscale: 'Avec tous ses PV, il subit moitié moins de dégâts.', defiant: 'Si une statistique baisse, son Attaque monte beaucoup.', scrappy: 'Ses attaques Normal et Combat touchent les Spectre.', unnerve: "L'adversaire ne peut plus manger ses Baies.", 'magic-guard': "L'Orbe Vie ne lui coûte plus de PV.", disguise: 'Son déguisement encaisse le premier coup à sa place.',
    static: 'Qui le frappe au corps à corps peut être paralysé.', 'flame-body': 'Qui le frappe au corps à corps peut être brûlé.', 'poison-point': 'Qui le frappe au corps à corps peut être empoisonné.', limber: 'Il ne peut pas être paralysé.', insomnia: 'Il ne peut pas s\'endormir.', 'vital-spirit': 'Il ne peut pas s\'endormir.',
    immunity: 'Il ne peut pas être empoisonné.', 'water-veil': 'Il ne peut pas être brûlé.', 'magma-armor': 'Il ne peut pas être gelé.', 'own-tempo': 'Il ne peut pas être confus.', 'inner-focus': "Il n'a jamais peur.", 'shield-dust': 'Les effets en plus des attaques ne le touchent pas.', guts: 'Avec un problème de statut, son Attaque fait x1,5 (même brûlé).' };
  const IMM = { levitate: 'Sol', 'water-absorb': 'Eau', 'storm-drain': 'Eau', 'volt-absorb': 'Électrik', 'lightning-rod': 'Électrik', 'motor-drive': 'Électrik', 'flash-fire': 'Feu', 'sap-sipper': 'Plante' }, PINCH = { overgrow: 'Plante', blaze: 'Feu', torrent: 'Eau', swarm: 'Insecte' };
  const CHOICE = { bandeau_choix: 1, lunettes_choix: 1, mouchoir_choix: 1 };
  const spriteOf = (mon, back) => { const d = mon.mega ? MEGA[mon.dex].spr : mon.busted ? 10143 : mon.dex, im = sprite(d, back, mon.shiny);   /* 10143 : Mimiqui au déguisement cassé */ return back && im.complete && !im.naturalWidth ? sprite(d, false, mon.shiny) : im; };   // pas d'image de dos : celle de face
  // contour réel du dessin dans son image (pour poser les pieds sur le socle) et copie toute blanche (éclairs)
  const boxes = new Map(), bbox = im => { if (boxes.has(im)) return boxes.get(im); let b = { x0: 0, y0: 0, x1: im.naturalWidth, y1: im.naturalHeight };
    try { const [c, x] = mk(im.naturalWidth, im.naturalHeight); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let x0 = c.width, y0 = c.height, x1 = -1, y1 = -1;
      for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) if (d[(j * c.width + i) * 4 + 3] > 20) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (j < y0) y0 = j; if (j > y1) y1 = j; }
      if (x1 >= x0) b = { x0, y0, x1: x1 + 1, y1: y1 + 1 }; } catch (e) { }
    boxes.set(im, b); return b; };
  const whites = new Map(), whiteOf = im => { if (whites.has(im)) return whites.get(im); const [c, x] = mk(im.naturalWidth, im.naturalHeight); x.drawImage(im, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); whites.set(im, c); return c; };

  /* ---------- données : types, attaques, Pokémon ---------- */
  const TC = { Normal: '#a8a878', Feu: '#f08030', Eau: '#6890f0', Plante: '#58b850', 'Électrik': '#e8b820', Glace: '#78c8c8', Combat: '#c03028', Poison: '#a040a0', Sol: '#c8a048', Vol: '#8f7ae8', Psy: '#f85888', Insecte: '#98a820', Roche: '#b8a038', Spectre: '#705898', Dragon: '#7038f8', 'Ténèbres': '#705848', Acier: '#8a8aa8', 'Fée': '#e87a9c' };
  // pour chaque type d'attaque : [super efficace contre, peu efficace contre, sans effet sur]
  const CH = { Normal: ['', 'Roche Acier', 'Spectre'], Feu: ['Plante Glace Insecte Acier', 'Feu Eau Roche Dragon', ''], Eau: ['Feu Sol Roche', 'Eau Plante Dragon', ''], Plante: ['Eau Sol Roche', 'Feu Plante Poison Vol Insecte Dragon Acier', ''],
    'Électrik': ['Eau Vol', 'Électrik Plante Dragon', 'Sol'], Glace: ['Plante Sol Vol Dragon', 'Feu Eau Glace Acier', ''], Combat: ['Normal Glace Roche Ténèbres Acier', 'Poison Vol Psy Insecte Fée', 'Spectre'], Poison: ['Plante Fée', 'Poison Sol Roche Spectre', 'Acier'],
    Sol: ['Feu Électrik Poison Roche Acier', 'Plante Insecte', 'Vol'], Vol: ['Plante Combat Insecte', 'Électrik Roche Acier', ''], Psy: ['Combat Poison', 'Psy Acier', 'Ténèbres'], Insecte: ['Plante Psy Ténèbres', 'Feu Combat Poison Vol Spectre Acier Fée', ''],
    Roche: ['Feu Glace Vol Insecte', 'Combat Sol Acier', ''], Spectre: ['Psy Spectre', 'Ténèbres', 'Normal'], Dragon: ['Dragon', 'Acier', 'Fée'], 'Ténèbres': ['Psy Spectre', 'Combat Ténèbres Fée', ''], Acier: ['Glace Roche Fée', 'Feu Eau Électrik Acier', ''], 'Fée': ['Combat Dragon Ténèbres', 'Feu Poison Acier', ''] };
  for (const k in CH) CH[k] = CH[k].map(s => s.split(' '));
  const LIGHT = ['Normal', 'Électrik', 'Glace', 'Sol', 'Roche', 'Insecte', 'Acier'];
  const eff = (t, types) => types.reduce((m, d) => m * (CH[t][2].includes(d) ? 0 : CH[t][0].includes(d) ? 2 : CH[t][1].includes(d) ? 0.5 : 1), 1);
  // attaque : [type, P physique / S spéciale / E effet, puissance, précision (0 = ne rate jamais), PP, options]
  const MOVES = {
    'Éclair': ['Électrik', 'S', 40, 100, 30], 'Étincelle': ['Électrik', 'P', 65, 100, 20], 'Vive-Attaque': ['Normal', 'P', 40, 100, 30, { prio: 1 }], 'Queue de Fer': ['Acier', 'P', 100, 75, 15],
    'Charge': ['Normal', 'P', 40, 100, 35], 'Morsure': ['Ténèbres', 'P', 60, 100, 25], 'Mimi-Queue': ['Normal', 'E', 0, 100, 30, { stat: 'def' }], 'Météores': ['Normal', 'S', 60, 0, 20],
    'Forte-Paume': ['Combat', 'P', 60, 100, 10], 'Griffe Acier': ['Acier', 'P', 50, 95, 35], 'Aurasphère': ['Combat', 'S', 80, 0, 20], 'Close Combat': ['Combat', 'P', 120, 100, 5],
    'Bombe Aimant': ['Acier', 'P', 60, 0, 20], 'Luminocanon': ['Acier', 'S', 80, 100, 10], "Coup d'Jus": ['Électrik', 'S', 80, 100, 15], 'Crocs Éclair': ['Électrik', 'P', 65, 95, 15], 'Poing-Éclair': ['Électrik', 'P', 75, 100, 15],
    'Draco-Souffle': ['Dragon', 'S', 60, 100, 20], 'Aéropique': ['Vol', 'P', 60, 0, 20], 'Rugissement': ['Normal', 'E', 0, 100, 40, { stat: 'atk' }], 'Éclat Magique': ['Fée', 'S', 80, 100, 10],
    'Picpic': ['Vol', 'P', 35, 100, 35], 'Cru-Ailes': ['Vol', 'P', 60, 100, 35], 'Vent Féérique': ['Fée', 'S', 40, 100, 30], 'Méga-Sangsue': ['Plante', 'S', 40, 100, 15], "Tranch'Herbe": ['Plante', 'P', 55, 95, 25],
    'Étonnement': ['Spectre', 'P', 30, 100, 15], 'Tornade': ['Vol', 'S', 40, 100, 35], 'Représailles': ['Ténèbres', 'P', 50, 100, 10], "Ball'Ombre": ['Spectre', 'S', 80, 100, 15], "Lame d'Air": ['Vol', 'S', 75, 95, 15], "Écras'Face": ['Normal', 'P', 40, 100, 35], 'Lutte': ['Normal', 'P', 50, 0, 1],
    'Pistolet à O': ['Eau', 'S', 40, 100, 25], "Bulles d'O": ['Eau', 'S', 65, 100, 20], 'Hydroqueue': ['Eau', 'P', 90, 90, 10], 'Choc Mental': ['Psy', 'S', 50, 100, 25], 'Rafale Psy': ['Psy', 'S', 65, 100, 20], 'Extrasenseur': ['Psy', 'S', 80, 100, 20],
    'Feinte': ['Ténèbres', 'P', 60, 0, 20], 'Poursuite': ['Ténèbres', 'P', 40, 100, 20], 'Acide': ['Poison', 'S', 40, 100, 30], 'Bomb-Beurk': ['Poison', 'S', 90, 100, 10], 'Piqûre': ['Insecte', 'P', 60, 100, 20], 'Vent Argenté': ['Insecte', 'S', 60, 100, 5], 'Bourdon': ['Insecte', 'S', 90, 100, 10],
    'Ouragan': ['Dragon', 'S', 40, 100, 20], 'Draco-Griffe': ['Dragon', 'P', 80, 100, 15], "Aile d'Acier": ['Acier', 'P', 70, 90, 25], 'Plaquage': ['Normal', 'P', 85, 100, 15], 'Giga-Sangsue': ['Plante', 'S', 75, 100, 10], 'Feuille Magik': ['Plante', 'S', 60, 0, 20], 'Bec Vrille': ['Vol', 'P', 80, 100, 20],
    'Onde de Choc': ['Électrik', 'S', 60, 0, 20], 'Roulade': ['Roche', 'P', 30, 90, 20], "Ball'Météo": ['Normal', 'S', 50, 100, 10], 'Poudreuse': ['Glace', 'S', 40, 100, 25], 'Flammèche': ['Feu', 'S', 40, 100, 25], 'Jackpot': ['Normal', 'P', 40, 100, 20], 'Coup de Boule': ['Normal', 'P', 70, 100, 15],
    'Jet-Pierres': ['Roche', 'P', 50, 90, 15], 'Éboulement': ['Roche', 'P', 75, 90, 10], 'Piétisol': ['Sol', 'P', 60, 100, 20], 'Séisme': ['Sol', 'P', 100, 100, 10], 'Psyko': ['Psy', 'S', 90, 100, 10], 'Tonnerre': ['Électrik', 'S', 90, 100, 15], 'Lance-Flammes': ['Feu', 'S', 90, 100, 15], 'Laser Glace': ['Glace', 'S', 90, 100, 10], 'Surf': ['Eau', 'S', 90, 100, 15],
    'Écume': ['Eau', 'S', 40, 100, 30], 'Vibraqua': ['Eau', 'S', 60, 0, 20], 'Cascade': ['Eau', 'P', 80, 100, 15], 'Ombre Portée': ['Spectre', 'P', 40, 100, 30, { prio: 1 }], 'Griffe Ombre': ['Spectre', 'P', 70, 100, 15], 'Câlinerie': ['Fée', 'P', 90, 90, 10], 'Aqua-Jet': ['Eau', 'P', 40, 100, 20, { prio: 1 }], 'Sheauriken': ['Eau', 'S', 45, 100, 20, { prio: 1 }], "Aria de l'Écume": ['Eau', 'S', 90, 100, 10],
    'Voix Enjôleuse': ['Fée', 'S', 40, 0, 15], 'Vent Glace': ['Glace', 'S', 55, 95, 15], 'Pouvoir Antique': ['Roche', 'S', 60, 100, 5], 'Mâchouille': ['Ténèbres', 'P', 80, 100, 15], 'Vibrobscur': ['Ténèbres', 'S', 80, 100, 15], 'Direct Toxik': ['Poison', 'P', 80, 100, 20],
    'Marto-Poing': ['Combat', 'P', 100, 90, 10], 'Tir de Boue': ['Sol', 'S', 55, 95, 15],
  };
  // effets en plus des dégâts, repris du jeu 3D : un statut (ail) avec sa chance en % (p), la peur (fl, en %) ; et quelques attaques de statut
  const SEC = { 'Éclair': { ail: 'PAR', p: 10 }, 'Étincelle': { ail: 'PAR', p: 30 }, 'Morsure': { fl: 30 }, 'Forte-Paume': { ail: 'PAR', p: 30 }, "Coup d'Jus": { ail: 'PAR', p: 30 }, 'Crocs Éclair': { ail: 'PAR', p: 10, fl: 10 }, 'Draco-Souffle': { ail: 'PAR', p: 30 }, 'Étonnement': { fl: 30 },
    "Lame d'Air": { fl: 30 }, 'Choc Mental': { ail: 'CNF', p: 10 }, 'Rafale Psy': { ail: 'CNF', p: 10 }, 'Extrasenseur': { fl: 10 }, 'Ouragan': { fl: 20 }, 'Plaquage': { ail: 'PAR', p: 30 }, 'Poudreuse': { ail: 'GEL', p: 10 }, 'Flammèche': { ail: 'BRN', p: 10 }, 'Éboulement': { fl: 30 },
    'Tonnerre': { ail: 'PAR', p: 10 }, 'Lance-Flammes': { ail: 'BRN', p: 10 }, 'Laser Glace': { ail: 'GEL', p: 10 }, 'Vibraqua': { ail: 'CNF', p: 20 }, 'Cascade': { fl: 20 }, 'Vibrobscur': { fl: 20 }, 'Direct Toxik': { ail: 'PSN', p: 30 }, 'Poing-Éclair': { ail: 'PAR', p: 10 }, 'Bomb-Beurk': { ail: 'PSN', p: 30 }, 'Coup de Boule': { fl: 30 } };
  for (const n in SEC) if (MOVES[n]) MOVES[n][5] = Object.assign({}, MOVES[n][5], SEC[n]);
  Object.assign(MOVES, { 'Cage Éclair': ['Électrik', 'E', 0, 90, 20, { ail: 'PAR' }], 'Onde Folie': ['Spectre', 'E', 0, 100, 10, { ail: 'CNF' }], 'Ultrason': ['Normal', 'E', 0, 55, 20, { ail: 'CNF' }], 'Toxik': ['Poison', 'E', 0, 90, 10, { ail: 'PSN', tox: 1 }],
    'Feu Follet': ['Feu', 'E', 0, 85, 15, { ail: 'BRN' }], 'Hypnose': ['Psy', 'E', 0, 60, 20, { ail: 'SLP' }], 'Poudre Dodo': ['Plante', 'E', 0, 75, 15, { ail: 'SLP' }], 'Para-Spore': ['Plante', 'E', 0, 75, 30, { ail: 'PAR' }] });
  // Pokémon : [nom, types, stats de base (PV, Att, Déf, Att Spé, Déf Spé, Vit), taux de capture, expérience de base, attaques]
  const DEX = {
    25: ['Pikachu', ['Électrik'], [35, 55, 40, 50, 50, 90], 190, 112, ['Éclair', 'Vive-Attaque', 'Étincelle', 'Queue de Fer']],
    133: ['Évoli', ['Normal'], [55, 55, 50, 45, 65, 55], 45, 65, ['Charge', 'Vive-Attaque', 'Morsure', 'Mimi-Queue']],
    448: ['Lucario', ['Combat', 'Acier'], [70, 110, 70, 115, 70, 90], 45, 184, ['Forte-Paume', 'Griffe Acier', 'Aurasphère', 'Close Combat']],
    334: ['Altaria', ['Dragon', 'Vol'], [75, 70, 90, 70, 105, 80], 45, 172, ['Draco-Souffle', 'Aéropique', 'Rugissement', 'Éclat Magique']],
    333: ['Tylton', ['Normal', 'Vol'], [45, 40, 60, 40, 75, 50], 255, 62, ['Picpic', 'Rugissement', 'Vent Féérique', 'Cru-Ailes']],
    546: ['Doudouvet', ['Plante', 'Fée'], [40, 27, 60, 37, 50, 66], 190, 56, ['Méga-Sangsue', 'Vent Féérique', "Tranch'Herbe", 'Mimi-Queue']],
    187: ['Granivol', ['Plante', 'Vol'], [35, 35, 40, 35, 55, 50], 255, 50, ['Charge', "Tranch'Herbe", 'Vent Féérique', 'Mimi-Queue']],
    425: ['Baudrive', ['Spectre', 'Vol'], [90, 50, 34, 60, 44, 70], 125, 70, ['Étonnement', 'Tornade', 'Représailles', "Ball'Ombre"]],
    468: ['Togekiss', ['Fée', 'Vol'], [85, 50, 95, 120, 115, 80], 30, 245, ["Lame d'Air", 'Éclat Magique', 'Aurasphère', 'Météores']],
    35: ['Mélofée', ['Fée'], [70, 45, 48, 60, 65, 35], 150, 113, ["Écras'Face", 'Vent Féérique', 'Rugissement', 'Météores']],
    16: ['Roucool', ['Normal', 'Vol'], [40, 45, 40, 35, 35, 56], 255, 50, ['Charge', 'Tornade', 'Vive-Attaque', 'Cru-Ailes']],
    21: ['Piafabec', ['Normal', 'Vol'], [40, 60, 30, 31, 31, 70], 255, 52, ['Picpic', 'Rugissement', 'Poursuite', 'Aéropique']],
    12: ['Papilusion', ['Insecte', 'Vol'], [60, 45, 50, 90, 80, 70], 45, 178, ['Tornade', 'Choc Mental', 'Vent Argenté', 'Bourdon']],
    39: ['Rondoudou', ['Normal', 'Fée'], [115, 45, 20, 45, 25, 20], 170, 95, ["Écras'Face", 'Roulade', 'Vent Féérique', 'Plaquage']],
    43: ['Mystherbe', ['Plante', 'Poison'], [45, 50, 55, 75, 65, 30], 255, 64, ['Acide', 'Méga-Sangsue', 'Feuille Magik', 'Giga-Sangsue']],
    147: ['Minidraco', ['Dragon'], [41, 64, 45, 50, 50, 50], 45, 60, ['Ouragan', 'Plaquage', 'Draco-Souffle', 'Hydroqueue']],
    175: ['Togepi', ['Fée'], [35, 20, 65, 40, 65, 20], 190, 49, ['Rugissement', 'Vent Féérique', 'Météores', 'Extrasenseur']],
    176: ['Togetic', ['Fée', 'Vol'], [55, 40, 85, 80, 105, 40], 75, 142, ['Vent Féérique', 'Météores', "Lame d'Air", 'Éclat Magique']],
    179: ['Wattouat', ['Électrik'], [55, 40, 40, 65, 45, 35], 235, 56, ['Charge', 'Rugissement', 'Éclair', 'Onde de Choc']],
    183: ['Marill', ['Eau', 'Fée'], [70, 20, 50, 20, 50, 40], 190, 88, ['Charge', 'Pistolet à O', 'Roulade', "Bulles d'O"]],
    188: ['Floravol', ['Plante', 'Vol'], [55, 45, 50, 45, 65, 80], 120, 119, ['Vent Féérique', 'Méga-Sangsue', 'Aéropique', 'Feuille Magik']],
    189: ['Cotovol', ['Plante', 'Vol'], [75, 55, 70, 55, 95, 110], 45, 207, ['Giga-Sangsue', 'Aéropique', 'Vent Féérique', 'Feuille Magik']],
    193: ['Yanma', ['Insecte', 'Vol'], [65, 65, 45, 75, 45, 95], 75, 78, ['Vive-Attaque', 'Piqûre', 'Cru-Ailes', 'Vent Argenté']],
    198: ['Cornèbre', ['Ténèbres', 'Vol'], [60, 85, 42, 85, 42, 91], 30, 81, ['Picpic', 'Poursuite', 'Feinte', 'Cru-Ailes']],
    200: ['Feuforêve', ['Spectre'], [60, 60, 60, 85, 85, 85], 45, 87, ['Étonnement', 'Choc Mental', 'Rafale Psy', "Ball'Ombre"]],
    227: ['Airmure', ['Acier', 'Vol'], [65, 80, 140, 40, 70, 70], 25, 163, ['Picpic', 'Aéropique', "Aile d'Acier", 'Bec Vrille']],
    276: ['Nirondelle', ['Normal', 'Vol'], [40, 55, 30, 30, 30, 85], 200, 54, ['Picpic', 'Vive-Attaque', 'Cru-Ailes', 'Aéropique']],
    278: ['Goélise', ['Eau', 'Vol'], [40, 30, 30, 55, 30, 85], 190, 54, ['Pistolet à O', 'Cru-Ailes', 'Vive-Attaque', "Bulles d'O"]],
    280: ['Tarsal', ['Psy', 'Fée'], [28, 25, 25, 45, 35, 40], 235, 40, ['Rugissement', 'Choc Mental', 'Vent Féérique', 'Feuille Magik']],
    298: ['Azurill', ['Normal', 'Fée'], [50, 20, 40, 20, 40, 20], 150, 38, ['Charge', 'Pistolet à O', 'Mimi-Queue', 'Vent Féérique']],
    300: ['Skitty', ['Normal'], [50, 45, 45, 35, 35, 50], 255, 52, ['Charge', 'Mimi-Queue', 'Jackpot', 'Feinte']],
    315: ['Rosélia', ['Plante', 'Poison'], [50, 60, 45, 100, 80, 65], 150, 140, ['Méga-Sangsue', 'Acide', 'Feuille Magik', 'Bomb-Beurk']],
    351: ['Morphéo', ['Normal'], [70, 70, 70, 70, 70, 70], 45, 147, ["Ball'Météo", 'Pistolet à O', 'Flammèche', 'Poudreuse']],
    357: ['Tropius', ['Plante', 'Vol'], [99, 68, 83, 72, 87, 51], 200, 161, ['Tornade', 'Feuille Magik', 'Plaquage', "Lame d'Air"]],
    358: ['Éoko', ['Psy'], [75, 50, 80, 95, 90, 65], 45, 159, ['Étonnement', 'Choc Mental', 'Rafale Psy', 'Extrasenseur']],
    371: ['Draby', ['Dragon'], [45, 75, 60, 40, 30, 50], 45, 60, ['Morsure', 'Coup de Boule', 'Draco-Souffle', 'Draco-Griffe']],
    396: ['Étourmi', ['Normal', 'Vol'], [40, 55, 30, 30, 30, 60], 255, 49, ['Charge', 'Rugissement', 'Vive-Attaque', 'Cru-Ailes']],
    415: ['Apitrini', ['Insecte', 'Vol'], [30, 30, 42, 30, 42, 70], 120, 49, ['Tornade', 'Piqûre', 'Charge', 'Bourdon']],
    417: ['Pachirisu', ['Électrik'], [60, 45, 70, 45, 90, 95], 200, 142, ['Vive-Attaque', 'Étincelle', 'Météores', 'Onde de Choc']],
    427: ['Laporeille', ['Normal'], [55, 66, 44, 44, 56, 85], 190, 70, ["Écras'Face", 'Vive-Attaque', 'Mimi-Queue', 'Feinte']],
    433: ['Korillon', ['Psy'], [45, 30, 50, 65, 50, 45], 120, 57, ['Étonnement', 'Choc Mental', 'Rugissement', 'Extrasenseur']],
    519: ['Poichigeon', ['Normal', 'Vol'], [50, 55, 50, 36, 30, 43], 255, 53, ['Tornade', 'Rugissement', 'Vive-Attaque', 'Aéropique']],
    527: ['Chovsourir', ['Psy', 'Vol'], [65, 45, 43, 55, 43, 72], 190, 65, ['Choc Mental', 'Tornade', 'Aéropique', 'Rafale Psy']],
    572: ['Chinchidou', ['Normal'], [55, 50, 40, 40, 40, 75], 255, 60, ["Écras'Face", 'Mimi-Queue', 'Jackpot', 'Météores']],
    580: ['Couaneton', ['Eau', 'Vol'], [62, 44, 50, 44, 50, 55], 190, 61, ['Pistolet à O', 'Cru-Ailes', "Bulles d'O", 'Aéropique']],
    // les Pokémon des dresseurs (pas dans les hautes herbes)
    19: ['Rattata', ['Normal'], [30, 56, 35, 25, 35, 72], 255, 51, ['Charge', 'Vive-Attaque', 'Morsure', 'Mimi-Queue']],
    27: ['Sabelette', ['Sol'], [50, 75, 85, 20, 30, 40], 255, 60, ['Charge', 'Piétisol', 'Roulade', 'Météores']],
    41: ['Nosferapti', ['Poison', 'Vol'], [40, 45, 35, 30, 40, 55], 255, 49, ['Étonnement', 'Morsure', 'Cru-Ailes', 'Acide']],
    66: ['Machoc', ['Combat'], [70, 80, 50, 35, 35, 35], 180, 61, ['Charge', 'Forte-Paume', 'Représailles', 'Coup de Boule']],
    74: ['Racaillou', ['Roche', 'Sol'], [40, 80, 100, 30, 30, 20], 255, 60, ['Charge', 'Jet-Pierres', 'Roulade', 'Piétisol']],
    95: ['Onix', ['Roche', 'Sol'], [35, 45, 160, 30, 45, 70], 45, 77, ['Charge', 'Jet-Pierres', 'Piétisol', 'Éboulement']],
    111: ['Rhinocorne', ['Sol', 'Roche'], [80, 85, 95, 30, 30, 25], 120, 69, ['Charge', 'Piétisol', 'Jet-Pierres', 'Coup de Boule']],
    150: ['Mewtwo', ['Psy'], [106, 110, 90, 154, 90, 130], 3, 340, ['Choc Mental', 'Météores', 'Rafale Psy', 'Psyko']],
    587: ['Emolga', ['Électrik', 'Vol'], [55, 75, 60, 75, 60, 103], 200, 150, ['Éclair', 'Vive-Attaque', 'Étincelle', 'Aéropique']],
    282: ['Gardevoir', ['Psy', 'Fée'], [68, 65, 65, 125, 115, 80], 45, 233, ['Choc Mental', 'Vent Féérique', 'Rafale Psy', 'Éclat Magique']],
    381: ['Latios', ['Dragon', 'Psy'], [80, 90, 80, 130, 110, 110], 3, 270, ['Draco-Souffle', 'Choc Mental', 'Rafale Psy', 'Draco-Griffe']],
    302: ['Ténéfix', ['Ténèbres', 'Spectre'], [50, 75, 75, 65, 65, 50], 45, 133, ['Étonnement', 'Poursuite', 'Feinte', 'Représailles']],
    304: ['Galekid', ['Acier', 'Roche'], [50, 70, 100, 40, 40, 30], 180, 66, ['Charge', 'Griffe Acier', 'Jet-Pierres', 'Coup de Boule']],
    299: ['Tarinor', ['Roche'], [30, 45, 135, 45, 90, 30], 255, 75, ['Charge', 'Jet-Pierres', 'Roulade', 'Éboulement']],
    703: ['Strassie', ['Roche', 'Fée'], [50, 50, 150, 50, 150, 50], 60, 100, ['Charge', 'Jet-Pierres', 'Vent Féérique', 'Éclat Magique']],
    81: ['Magnéti', ['Électrik', 'Acier'], [25, 35, 70, 95, 55, 45], 190, 65, ['Charge', 'Éclair', 'Onde de Choc', 'Bombe Aimant']],
    82: ['Magnéton', ['Électrik', 'Acier'], [50, 60, 95, 120, 70, 70], 60, 163, ['Éclair', 'Onde de Choc', 'Bombe Aimant', 'Luminocanon']],
    462: ['Magnézone', ['Électrik', 'Acier'], [70, 70, 115, 130, 90, 60], 30, 241, ['Onde de Choc', 'Bombe Aimant', 'Luminocanon', "Coup d'Jus"]],
    100: ['Voltorbe', ['Électrik'], [40, 30, 50, 55, 55, 100], 190, 66, ['Charge', 'Éclair', 'Onde de Choc', 'Météores']],
    309: ['Dynavolt', ['Électrik'], [40, 45, 40, 65, 40, 65], 120, 59, ['Charge', 'Éclair', 'Morsure', 'Étincelle']],
    310: ['Élecsprint', ['Électrik'], [70, 75, 60, 105, 60, 105], 45, 166, ['Morsure', 'Étincelle', 'Onde de Choc', "Coup d'Jus"]],
    403: ['Lixy', ['Électrik'], [45, 65, 34, 40, 34, 45], 235, 53, ['Charge', 'Morsure', 'Étincelle', 'Rugissement']],
    404: ['Luxio', ['Électrik'], [60, 85, 49, 60, 49, 60], 120, 127, ['Morsure', 'Étincelle', 'Vive-Attaque', 'Crocs Éclair']],
    239: ['Élekid', ['Électrik'], [45, 63, 37, 65, 55, 95], 45, 72, ['Vive-Attaque', 'Éclair', 'Étincelle', 'Météores']],
    125: ['Élektek', ['Électrik'], [65, 83, 57, 95, 85, 105], 45, 172, ['Vive-Attaque', 'Étincelle', 'Onde de Choc', 'Poing-Éclair']],
    180: ['Lainergie', ['Électrik'], [70, 55, 55, 80, 60, 45], 120, 128, ['Charge', 'Éclair', 'Onde de Choc', 'Plaquage']],
    479: ['Motisma', ['Électrik', 'Spectre'], [50, 50, 77, 95, 77, 91], 45, 154, ['Étonnement', 'Éclair', 'Onde de Choc', "Ball'Ombre"]],
    145: ['Électhor', ['Électrik', 'Vol'], [90, 90, 85, 125, 90, 100], 3, 261, ['Picpic', 'Aéropique', 'Onde de Choc', "Coup d'Jus"]],
    // la Grotte des Brumes et l'Île-Cascade
    54: ['Psykokwak', ['Eau'], [50, 52, 48, 65, 50, 55], 190, 64, ['Pistolet à O', 'Choc Mental', "Bulles d'O", 'Rafale Psy']],
    55: ['Akwakwak', ['Eau'], [80, 82, 78, 95, 80, 85], 75, 175, ["Bulles d'O", 'Rafale Psy', 'Vibraqua', 'Extrasenseur']],
    120: ['Stari', ['Eau'], [30, 45, 55, 70, 55, 85], 225, 68, ['Pistolet à O', 'Météores', "Bulles d'O", 'Rafale Psy']],
    121: ['Staross', ['Eau', 'Psy'], [60, 75, 85, 100, 85, 115], 60, 182, ["Bulles d'O", 'Météores', 'Rafale Psy', 'Extrasenseur']],
    170: ['Loupio', ['Eau', 'Électrik'], [75, 38, 38, 56, 56, 67], 190, 66, ['Écume', 'Éclair', "Bulles d'O", 'Onde de Choc']],
    171: ['Lanturn', ['Eau', 'Électrik'], [125, 58, 58, 76, 76, 67], 75, 161, ["Bulles d'O", 'Éclair', 'Onde de Choc', 'Vibraqua']],
    72: ['Tentacool', ['Eau', 'Poison'], [40, 40, 35, 50, 100, 70], 190, 67, ['Acide', 'Pistolet à O', "Bulles d'O", 'Direct Toxik']],
    73: ['Tentacruel', ['Eau', 'Poison'], [80, 70, 65, 80, 120, 100], 60, 180, ["Bulles d'O", 'Acide', 'Direct Toxik', 'Bomb-Beurk']],
    363: ['Obalie', ['Glace', 'Eau'], [70, 40, 50, 55, 50, 25], 255, 58, ['Poudreuse', 'Pistolet à O', 'Roulade', 'Vent Glace']],
    349: ['Barpau', ['Eau'], [20, 15, 20, 10, 55, 80], 255, 40, ['Charge', 'Écume', 'Pistolet à O', 'Vibraqua']],
    184: ['Azumarill', ['Eau', 'Fée'], [100, 50, 80, 60, 80, 50], 75, 189, ['Écume', 'Vent Féérique', 'Aqua-Jet', "Bulles d'O"]],
    131: ['Lokhlass', ['Eau', 'Glace'], [130, 85, 80, 85, 95, 60], 45, 187, ["Bulles d'O", 'Vent Glace', 'Plaquage', 'Laser Glace']],
    279: ['Bekipan', ['Eau', 'Vol'], [60, 50, 100, 95, 70, 65], 45, 154, ['Pistolet à O', 'Cru-Ailes', "Bulles d'O", "Lame d'Air"]],
    270: ['Nénupiot', ['Eau', 'Plante'], [40, 30, 30, 40, 50, 30], 255, 44, ['Écume', 'Méga-Sangsue', "Bulles d'O", 'Feuille Magik']],
    271: ['Lombre', ['Eau', 'Plante'], [60, 50, 50, 60, 70, 50], 120, 119, ["Bulles d'O", 'Méga-Sangsue', 'Feinte', 'Giga-Sangsue']],
    60: ['Ptitard', ['Eau'], [40, 50, 40, 40, 40, 90], 255, 60, ['Écume', 'Pistolet à O', "Bulles d'O", 'Plaquage']],
    61: ['Têtarte', ['Eau'], [65, 65, 65, 50, 50, 90], 120, 135, ["Bulles d'O", 'Tir de Boue', 'Plaquage', 'Cascade']],
    194: ['Axoloto', ['Eau', 'Sol'], [55, 45, 45, 25, 25, 15], 255, 42, ['Pistolet à O', 'Tir de Boue', 'Piétisol', "Bulles d'O"]],
    195: ['Maraiste', ['Eau', 'Sol'], [95, 85, 85, 65, 65, 35], 90, 151, ["Bulles d'O", 'Tir de Boue', 'Piétisol', 'Plaquage']],
    418: ['Mustébouée', ['Eau'], [55, 65, 35, 60, 30, 85], 190, 66, ['Vive-Attaque', 'Pistolet à O', 'Aqua-Jet', 'Poursuite']],
    419: ['Mustéflott', ['Eau'], [85, 105, 55, 85, 50, 115], 75, 173, ['Aqua-Jet', 'Vive-Attaque', 'Morsure', 'Cascade']],
    318: ['Carvanha', ['Eau', 'Ténèbres'], [45, 90, 20, 65, 20, 65], 225, 61, ['Morsure', 'Pistolet à O', 'Aqua-Jet', 'Feinte']],
    319: ['Sharpedo', ['Eau', 'Ténèbres'], [70, 120, 40, 95, 40, 95], 60, 161, ['Aqua-Jet', 'Morsure', 'Feinte', 'Mâchouille']],
    453: ['Cradopaud', ['Poison', 'Combat'], [48, 61, 40, 61, 40, 50], 140, 60, ['Acide', 'Poursuite', 'Feinte', 'Forte-Paume']],
    454: ['Coatox', ['Poison', 'Combat'], [83, 106, 65, 86, 65, 85], 75, 172, ['Feinte', 'Forte-Paume', 'Acide', 'Direct Toxik']],
    42: ['Nosferalto', ['Poison', 'Vol'], [75, 80, 70, 65, 75, 90], 90, 159, ['Morsure', 'Cru-Ailes', 'Acide', 'Aéropique']],
    118: ['Poissirène', ['Eau'], [45, 67, 60, 35, 50, 63], 225, 64, ['Picpic', 'Pistolet à O', 'Coup de Boule', 'Cascade']],
    119: ['Poissoroy', ['Eau'], [80, 92, 65, 65, 80, 68], 60, 158, ['Picpic', 'Coup de Boule', 'Cascade', 'Bec Vrille']],
    116: ['Hypotrempe', ['Eau'], [30, 40, 70, 70, 25, 60], 225, 59, ['Écume', 'Pistolet à O', 'Ouragan', "Bulles d'O"]],
    117: ['Hypocéan', ['Eau'], [55, 65, 95, 95, 45, 85], 75, 154, ["Bulles d'O", 'Ouragan', 'Draco-Souffle', 'Vibraqua']],
    129: ['Magicarpe', ['Eau'], [20, 10, 55, 15, 20, 80], 255, 40, ['Charge', 'Écume']],
    339: ['Barloche', ['Eau', 'Sol'], [50, 48, 43, 46, 41, 60], 190, 58, ['Tir de Boue', 'Pistolet à O', 'Piétisol', "Bulles d'O"]],
    340: ['Barbicha', ['Eau', 'Sol'], [110, 78, 73, 76, 71, 60], 75, 164, ["Bulles d'O", 'Tir de Boue', 'Piétisol', 'Cascade']],
    730: ['Oratoria', ['Eau', 'Fée'], [80, 74, 74, 126, 116, 60], 45, 239, ['Voix Enjôleuse', "Bulles d'O", 'Vent Glace', "Aria de l'Écume"]],
    130: ['Léviator', ['Eau', 'Vol'], [95, 125, 79, 60, 100, 81], 45, 189, ['Morsure', 'Aqua-Jet', 'Aéropique', 'Mâchouille']],
    658: ['Amphinobi', ['Eau', 'Ténèbres'], [72, 95, 67, 103, 71, 122], 45, 239, ['Sheauriken', 'Feinte', 'Vibraqua', 'Vibrobscur']],
    395: ['Pingoléon', ['Eau', 'Acier'], [84, 86, 88, 111, 101, 60], 45, 239, ["Bulles d'O", 'Griffe Acier', 'Vent Glace', 'Luminocanon']],
    330: ['Libégon', ['Sol', 'Dragon'], [80, 100, 80, 80, 80, 100], 45, 260, ['Draco-Griffe', 'Séisme', 'Ouragan', 'Piétisol']],
    778: ['Mimiqui', ['Spectre', 'Fée'], [55, 90, 80, 50, 105, 96], 45, 167, ['Étonnement', 'Ombre Portée', 'Griffe Ombre', 'Câlinerie']],
    748: ['Prédastérie', ['Poison', 'Eau'], [50, 63, 152, 53, 142, 35], 75, 173, ['Acide', "Bulles d'O", 'Direct Toxik', 'Bomb-Beurk']],
    260: ['Laggron', ['Eau', 'Sol'], [100, 110, 90, 85, 90, 60], 45, 241, ['Tir de Boue', 'Piétisol', 'Cascade', 'Marto-Poing']],
    382: ['Kyogre', ['Eau'], [100, 100, 90, 150, 140, 90], 3, 302, ['Écume', 'Vibraqua', 'Vent Glace', 'Pouvoir Antique']],
    431: ['Chaglam', ['Normal'], [49, 55, 42, 42, 37, 85], 190, 62, ['Charge', 'Vive-Attaque', 'Feinte', 'Coup de Boule']],
  };
  C.DEX = DEX; for (const d in DEX) for (const n of DEX[d][5]) if (!MOVES[n]) console.error('attaque inconnue : ' + n + ' (' + DEX[d][0] + ')');
  const WILD_LV = {}; [[7, [334, 12, 176, 315, 200, 198, 587, 147, 371, 351, 358, 357]], [9, [468, 189, 227]], [5, [35, 39, 425, 183, 278, 580, 415, 427, 433, 527, 280, 175, 188, 417, 193]], [16, [41, 74, 299, 304]], [18, [302, 703]], [19, [95]], [22, [81, 100, 309, 403]], [23, [404, 239, 180]], [24, [82, 310]], [25, [125]], [27, [54, 120, 170, 72]], [28, [363, 349]], [29, [184, 55]], [30, [131]], [31, [270, 60, 194, 418]], [32, [279, 271, 61, 195, 419]]].forEach(([l, ds]) => ds.forEach(d => { WILD_LV[d] = l; }));
  const wildLv = dex => (WILD_LV[dex] || 3) + ((rnd() * 3) | 0);   // une première route : niveaux 3 à 11 selon la rareté
  const SUPER_X = 1.5;   // un super chromatique a toutes ses statistiques x1,5
  const calc = m => { const b = m.base, k = m.shiny === 2 ? SUPER_X : 1, f = v => Math.floor((Math.floor((2 * v + 31) * m.lv / 100) + 5) * k); m.max = Math.floor((Math.floor((2 * b[0] + 31) * m.lv / 100) + m.lv + 10) * k); m.atk = f(b[1]); m.def = f(b[2]); m.spa = f(b[3]); m.spd = f(b[4]); m.spe = f(b[5]); };
  // dans le jeu, les espèces et leurs attaques par niveau viennent du Pokédex du monde 3D ; la table ci-dessus sert de secours
  const LEARN = {}, short = n => n.length > 13 ? n.slice(0, 12) + '.' : n;
  const addMove = v => { if (!MOVES[v.n]) MOVES[v.n] = [v.type, v.cat, v.pow, v.acc, v.pp, v.ex || {}]; return v.n; };
  const spec = dex => { if (BR && !LEARN[dex]) { const s = BR.species(dex); LEARN[dex] = s ? s.learn.filter(e => TC[e[1].type]).map(([l, v]) => [l, addMove(v)]) : []; if (s && !DEX[dex]) DEX[dex] = [s.name, s.types.filter(t => TC[t]), s.stats, s.rate, s.exp, []]; } return DEX[dex]; };
  const movesAt = (dex, lv) => { const d = spec(dex), L = LEARN[dex]; let ns = [];
    if (L && L.length) { for (const [l, n] of L) if (l <= lv && !ns.includes(n)) ns.push(n); ns = ns.slice(-4); if (!ns.some(n => MOVES[n][1] !== 'E')) { const dmg = L.map(e => e[1]).find(n => MOVES[n][1] !== 'E'); ns = [dmg || 'Charge', ...ns].slice(0, 4); } }
    else ns = lv < 12 ? d[5].slice(0, 2) : d[5].slice();
    if (!ns.length) ns = ['Charge']; return ns.map(n => ({ n, pp: MOVES[n][4] })); };
  const mkMon = (dex, lv, shiny = false, nick = null) => { const d = spec(dex), m = { dex, shiny, nick, name: (nick || d[0]).slice(0, 10), types: d[1], base: d[2], rate: d[3], bexp: d[4], lv, moves: movesAt(dex, lv), exp: lv ** 3 }; calc(m); m.hp = m.max; return m; };
  // Méga-Évolution : avec sa Méga-Gemme, une fois par combat ; l'image, les types, les statistiques et le talent changent, puis tout redevient normal à la fin du combat
  const MEGA = C.MEGA = { 448: { n: 'Méga-Lucario', spr: 10059, types: ['Combat', 'Acier'], base: [70, 145, 88, 140, 70, 112], ab: 'adaptability', gem: 'Lucarite' }, 282: { n: 'Méga-Gardevoir', spr: 10051, types: ['Psy', 'Fée'], base: [68, 85, 65, 165, 135, 100], ab: 'pixilate', gem: 'Gardevoirite' },
    334: { n: 'Méga-Altaria', spr: 10067, types: ['Dragon', 'Fée'], base: [75, 110, 110, 110, 105, 80], ab: 'pixilate', gem: 'Altarite' }, 381: { n: 'Méga-Latios', spr: 10063, types: ['Dragon', 'Psy'], base: [80, 130, 100, 160, 120, 110], ab: 'levitate', gem: 'Latiosite' },
    382: { n: 'Primo-Kyogre', spr: 10077, types: ['Eau'], base: [100, 150, 90, 165, 150, 90], ab: 'drizzle', gem: 'Gemme Bleue' }, 260: { n: 'Méga-Laggron', spr: 10064, types: ['Eau', 'Sol'], base: [100, 150, 110, 95, 110, 70], ab: 'torrent', gem: 'Laggronite' },
    330: { n: 'Méga-Libégon', spr: 'm330', types: ['Dragon', 'Électrik'], base: [80, 130, 95, 105, 85, 125], ab: 'speed-boost', gem: 'Libégonite' },   // inventée pour K6
    150: { n: 'Méga-Mewtwo V', spr: 'm150', types: ['Psy', 'Spectre'], base: [106, 150, 95, 165, 100, 140], ab: 'pressure', gem: 'Mewtwoïte V' },   // inventée pour Max
    55: { n: 'Méga-Akwakwak', spr: 'm55', types: ['Eau', 'Psy'], base: [80, 92, 88, 135, 100, 105], ab: 'tinted-lens', gem: 'Akwakwakite' } };   // inventée pour le jeu, à la demande de son créateur : le champion Toji en fait son atout
  const megaOn = m => { const G = MEGA[m.dex]; if (!G || m.mega) return; m.mega = { base: m.base, types: m.types, ab: m.ab }; m.base = G.base; m.types = G.types; m.ab = G.ab; const hp = m.hp; calc(m); m.hp = Math.min(m.max, hp); };
  const megaOff = m => { const o = m.mega; if (!o) return; m.base = o.base; m.types = o.types; m.ab = o.ab; m.mega = null; const hp = m.hp; calc(m); m.hp = Math.min(m.max, hp); };
  const canMega = m => !!(MEGA[m.dex] && !m.mega && m.item === 'mega:' + m.dex);
  // un boss : un seul Pokémon, déjà méga-évolué, avec plus de PV ; on ne peut pas le capturer
  const bossMon = b => { const m = mkMon(b.dex, b.lv); if (b.moves) m.moves = b.moves.map(n => ({ n, pp: MOVES[n][4] })); if (b.mega) megaOn(m); if (b.name) m.name = b.name; m.max = Math.round(m.max * (b.hp || 1)); m.hp = m.max; return m; };

  /* ---------- petites images dessinées ici ---------- */
  const icon = f => { const [c, x] = mk(14, 14); f(x); return outline(c); }, atop = (x, f) => { x.globalCompositeOperation = 'source-atop'; f(); x.globalCompositeOperation = 'source-over'; };
  const ballIcon = top => icon(x => { disc(x, 7, 7, 6, top); atop(x, () => { R(x, 0, 8, 14, 6, '#ffffff'); R(x, 0, 11, 14, 3, '#dcdcec'); R(x, 0, 6, 14, 2, '#27254a'); R(x, 3, 3, 2, 1, '#ffffff'); }); R(x, 5, 5, 4, 4, '#27254a'); R(x, 6, 6, 2, 2, '#ffffff'); });
  const potIcon = col => icon(x => { R(x, 5, 0, 4, 2, '#e4e2f2'); R(x, 6, 2, 2, 2, '#b7b3d2'); R(x, 3, 4, 8, 9, '#f4f4ff'); R(x, 3, 7, 8, 5, col); R(x, 3, 7, 8, 1, '#ffffff'); R(x, 9, 4, 2, 9, '#c9c6de'); R(x, 4, 5, 1, 2, '#ffffff'); });
  const berryIcon = col => icon(x => { disc(x, 7, 8, 5, col); R(x, 6, 1, 2, 3, '#3fa860'); R(x, 8, 2, 3, 1, '#58c878'); R(x, 4, 6, 2, 2, '#ffffff'); }), discIcon = col => icon(x => { disc(x, 7, 7, 6, '#e8ecf4'); disc(x, 7, 7, 4, col); disc(x, 7, 7, 1, '#ffffff'); R(x, 3, 3, 2, 1, '#ffffff'); });
  const reviveIcon = icon(x => { [2, 4, 6, 8, 10, 12, 12, 10, 8, 6, 4, 2].forEach((w, j) => R(x, 7 - w / 2, 1 + j, w, 1, j < 5 ? '#ffe98a' : '#f8c838')); R(x, 5, 4, 2, 2, '#ffffff'); });
  // les objets du jeu 3D, aux mêmes prix : soins, Rappel, Baies, toutes les Balls, et les CT
  const ITEM = { potion: { n: 'Potion', heal: 20, price: 150, d: 'Rend 20 PV à un Pokémon.', ic: potIcon('#b070e8') }, superpotion: { n: 'Super Potion', heal: 60, price: 350, d: 'Rend 60 PV à un Pokémon.', ic: potIcon('#f0a038') },
    hyperpotion: { n: 'Hyper Potion', heal: 120, price: 600, d: 'Rend 120 PV à un Pokémon.', ic: potIcon('#f06088') }, potionmax: { n: 'Potion Max', heal: 9999, price: 1250, d: 'Rend tous ses PV à un Pokémon.', ic: potIcon('#58c8f0') },
    rappel: { n: 'Rappel', g: 'un ', revive: 1, price: 750, d: 'Ranime un Pokémon K.O. avec la moitié de ses PV.', ic: reviveIcon },
    oran: { n: 'Baie Oran', heal: 10, price: 30, d: 'Une baie bleue : rend 10 PV.', ic: berryIcon('#4a7fd8') }, sitrus: { n: 'Baie Sitrus', heal: 30, price: 80, d: 'Une baie rare : rend 30 PV.', ic: berryIcon('#f8d038') },
    framby: { n: 'Baie Framby', bait: 1.5, price: 40, d: 'À lancer à un Pokémon sauvage : il se laisse attraper plus facilement.', ic: berryIcon('#f06088') } };
  const owned = dex => team.some(m => m.dex === dex) || pc.some(m => m.dex === dex);
  const BALLS = [['pokeball', 'Poké Ball', '#e8483c', 200, 1, 'La Ball classique.'], ['superball', 'Super Ball', '#4a7fd8', 600, 1.5, 'Plus efficace (x1,5).'], ['hyperball', 'Hyper Ball', '#f8c838', 1200, 2, 'Très efficace (x2).'], ['honorball', 'Honor Ball', '#bfe6ff', 300, 1, 'Élégante, efficacité normale.'],
    ['filetball', 'Filet Ball', '#2fd0d0', 1000, f => f.types.includes('Eau') || f.types.includes('Insecte') ? 3 : 1, 'Pokémon Eau ou Insecte : x3.'], ['scubaball', 'Scuba Ball', '#3cb4ff', 1000, f => f.types.includes('Eau') ? 3.5 : 1, 'Pokémon Eau : x3,5.'],
    ['rapideball', 'Rapide Ball', '#ffd23f', 1000, (f, t) => t === 1 ? 5 : 1, 'Au tout premier tour : x5.'], ['chronoball', 'Chrono Ball', '#e8443a', 1000, (f, t) => Math.min(4, 1 + 0.5 * (t - 1)), 'Plus forte à chaque tour.'],
    ['niveauball', 'Niveau Ball', '#f2c230', 1000, f => f.lv < 20 ? 4 : f.lv < 30 ? 2 : 1, 'Pokémon de bas niveau : x4.'], ['safariball', 'Safari Ball', '#7cbf4a', 1000, 1.2, 'Pour les jardins (x1,2).'], ['soinball', 'Soin Ball', '#c9a6ff', 800, 1.2, 'Douce et apaisante (x1,2).'],
    ['luxeball', 'Luxe Ball', '#ffc93c', 1500, 1.2, 'Luxueuse (x1,2).'], ['bisball', 'Bis Ball', '#e0443a', 1500, f => owned(f.dex) ? 3.5 : 1, 'Espèce déjà capturée : x3,5.'], ['loveball', 'Love Ball', '#ff8fc8', 1500, f => f.types.includes('Fée') ? 3 : 1, 'Pokémon Fée : x3.'],
    ['memoireball', 'Mémoire Ball', '#ff5a4a', 2000, 1.5, 'Pour les grands moments.'], ['ultraball', 'Ultra Ball', '#57d0ff', 5000, f => f.rate <= 3 ? 5 : 0.3, 'Légendaires : x5. Faible sinon.'], ['masterball', 'Master Ball', '#a35cff', 50000, 999, 'Capture à coup sûr !']];
  for (const [id, n, col, price, ball, d] of BALLS) ITEM[id] = { n, ball, price, d, ic: ballIcon(col) };
  const TMS = ['Éboulement', 'Piétisol', 'Séisme', 'Onde de Choc', 'Tonnerre', 'Lance-Flammes', 'Surf', 'Laser Glace', 'Giga-Sangsue', 'Aéropique', "Lame d'Air", 'Psyko', "Ball'Ombre", 'Feinte', 'Bourdon', 'Bomb-Beurk', 'Draco-Griffe', "Aile d'Acier", 'Plaquage', 'Éclat Magique', 'Aurasphère'];
  for (const n of TMS) { const m = MOVES[n]; ITEM['ct:' + n] = { n: 'CT ' + n, tm: n, price: m[2] <= 60 ? 1500 : m[2] <= 75 ? 2000 : m[2] <= 80 ? 2500 : m[2] <= 90 ? 3500 : 5000, d: m[0] + ' - puissance ' + m[2] + '.', ic: discIcon(TC[m[0]]) }; }
  const hIcon = (k, col) => icon(x => { const W_ = '#ffffff';
    if (k === 'apple') { disc(x, 7, 8, 5, '#e8483c'); disc(x, 12, 8, 2, '#fbe8c0'); R(x, 6, 1, 2, 3, '#7a5236'); R(x, 8, 2, 3, 1, '#58c878'); R(x, 4, 6, 2, 2, '#ff9a90'); }
    else if (k === 'orb') { disc(x, 7, 7, 6, col); x.globalAlpha = 0.4; disc(x, 6, 6, 3, W_); x.globalAlpha = 1; R(x, 4, 4, 2, 2, W_); }
    else if (k === 'band') { R(x, 1, 5, 10, 4, col); x.globalAlpha = 0.5; R(x, 1, 5, 10, 1, W_); x.globalAlpha = 1; R(x, 10, 4, 3, 6, col); R(x, 11, 10, 2, 3, col); R(x, 9, 10, 1, 2, col); }
    else if (k === 'glasses') { disc(x, 4, 7, 3, '#27254a'); disc(x, 4, 7, 2, col); disc(x, 10, 7, 3, '#27254a'); disc(x, 10, 7, 2, col); R(x, 6, 6, 2, 1, '#27254a'); P(x, 3, 6, W_); P(x, 9, 6, W_); }
    else if (k === 'scarf') { R(x, 1, 3, 12, 4, col); R(x, 8, 7, 4, 6, col); R(x, 1, 3, 12, 1, W_); R(x, 9, 11, 1, 2, W_); }
    else if (k === 'belt') { R(x, 0, 5, 14, 4, col); R(x, 5, 3, 5, 8, '#f8d038'); R(x, 6, 5, 3, 4, col); }
    else if (k === 'vest') { R(x, 2, 2, 10, 11, col); R(x, 0, 3, 2, 5, col); R(x, 12, 3, 2, 5, col); R(x, 5, 2, 4, 3, '#27254a'); R(x, 6, 5, 2, 7, '#f8d038'); }
    else if (k === 'helmet') { for (let j = 0; j <= 5; j++) { const w = Math.round(Math.sqrt(36 - j * j)); R(x, 7 - w, 10 - j, w * 2 + 1, 1, j > 3 ? '#c8ccdc' : '#9aa0b8'); } R(x, 0, 10, 14, 2, '#6c728a'); for (const p of [3, 7, 11]) R(x, p, p === 7 ? 1 : 3, 1, 3, '#6c728a'); }
    else if (k === 'herb') { ell(x, 4, 7, 2, 4, col); ell(x, 10, 7, 2, 4, col); ell(x, 7, 5, 2, 4, col); R(x, 7, 9, 1, 5, '#3fa860'); }
    else if (k === 'bell') { ell(x, 7, 6, 5, 5, '#f8d038'); R(x, 2, 7, 11, 4, '#f8d038'); R(x, 1, 10, 13, 2, '#d8a820'); R(x, 6, 12, 2, 2, '#a87818'); R(x, 4, 4, 2, 2, W_); }
    else if (k === 'egg') { ell(x, 7, 8, 5, 6, '#fff6e0'); R(x, 4, 6, 2, 2, '#e8483c'); R(x, 9, 9, 2, 2, '#e8483c'); R(x, 6, 11, 2, 1, '#e8483c'); R(x, 5, 3, 2, 1, W_); }
    else { for (let j = 0; j < 7; j++) { const w = j < 4 ? j : 6 - j; R(x, 7 - w * 2, 1 + j * 2, w * 4 + 1, 2, col); } R(x, 6, 3, 2, 2, W_); } });   // sinon : un cristal à la couleur du type
  const HELD = [['restes', 'Restes', 4000, 'Rend 1/16 de ses PV à chaque fin de tour.', 'apple'], ['orbe_vie', 'Orbe Vie', 4000, 'Attaques x1,3, mais chaque coup lui coûte 1/10 de ses PV.', 'orb', '#e8483c'],
    ['bandeau_choix', 'Bandeau Choix', 4000, 'Attaques physiques x1,5, mais bloqué sur la première attaque choisie.', 'band', '#e8483c'], ['lunettes_choix', 'Lunettes Choix', 4000, 'Attaques spéciales x1,5, mais bloqué sur la première attaque choisie.', 'glasses', '#4a7fd8'],
    ['mouchoir_choix', 'Mouchoir Choix', 4000, 'Vitesse x1,5, mais bloqué sur la première attaque choisie.', 'scarf', '#58c690'], ['ceinture_force', 'Ceinture Force', 2500, 'Avec tous ses PV, survit à un coup fatal avec 1 PV (une fois).', 'belt', '#f0a038'],
    ['veste_combat', 'Veste de Combat', 3500, "Défense Spé. x1,5, mais pas d'attaques de statut.", 'vest', '#4a7fd8'], ['casque_brut', 'Casque Brut', 3000, 'Qui le frappe au corps à corps perd 1/6 de ses PV.', 'helmet'],
    ['herbe_blanche', 'Herbe Blanche', 1500, 'Annule une baisse de statistique (une fois).', 'herb', '#f6f6ff'], ['grelot_coque', 'Grelot Coque', 2500, "Rend 1/8 des dégâts qu'il inflige.", 'bell'],
    ['ceinture_pro', 'Ceinture Pro', 3000, 'Attaques super efficaces +20%.', 'belt', '#3a3a5c'], ['bandeau_muscle', 'Bandeau Muscle', 1500, 'Attaques physiques +10%.', 'band', '#f0a038'], ['lunettes_sages', 'Lunettes Sages', 1500, 'Attaques spéciales +10%.', 'glasses', '#3a3a5c'],
    ['lentilscope', 'Lentilscope', 2000, 'Coups critiques deux fois plus fréquents.', 'glasses', '#f8d038'], ['oeuf_chance', 'Oeuf Chance', 3000, "Points d'Exp. gagnés x1,5.", 'egg']];
  for (const [id, n, price, d, k, col] of HELD) ITEM[id] = { n, price, d: 'À tenir. ' + d, hd: d, hold: true, ic: hIcon(k, col) };
  for (const [t, n] of [['Feu', 'Charbon'], ['Eau', 'Eau Mystique'], ['Plante', 'Graine Miracle'], ['Électrik', 'Aimant'], ['Glace', 'Glace Éternelle'], ['Combat', 'Ceinture Noire'], ['Poison', 'Pic Venin'], ['Sol', 'Sable Doux'], ['Vol', 'Bec Pointu'], ['Psy', 'Cuillère Tordue'], ['Insecte', 'Poudre Argentée'], ['Roche', 'Pierre Dure'], ['Spectre', 'Rune Sort'], ['Dragon', 'Croc Dragon'], ['Ténèbres', 'Lunettes Noires'], ['Acier', 'Peau Métal'], ['Normal', 'Mouchoir Soie']])
    ITEM['boost:' + t] = { n, price: 1000, d: 'À tenir. Attaques ' + t + ' +20%.', hd: 'Ses attaques ' + t + ' font +20%.', hold: true, ic: hIcon('gem', TC[t]) };
  Object.assign(ITEM, { total_soin: { n: 'Total Soin', g: 'un ', cure: 1, price: 300, d: 'Soigne tous les problèmes de statut (et la confusion en combat).', ic: potIcon('#f8d038') }, guerison: { n: 'Guérison', cure: 1, heal: 9999, price: 1500, d: 'Rend tous ses PV et soigne tous ses problèmes de statut.', ic: potIcon('#3fbf6a') },
    prine: { n: 'Baie Prine', price: 200, hold: true, d: 'À tenir. Soigne un problème de statut ou la confusion, une fois.', hd: 'Elle le soigne d\'un problème de statut ou de la confusion, une fois.', ic: berryIcon('#f0a038') } });
  Object.assign(ITEM.oran, { hold: true, hd: 'À la moitié de ses PV, il la mange et récupère 10 PV.' }); Object.assign(ITEM.sitrus, { hold: true, hd: 'À la moitié de ses PV, il la mange et récupère 1/4 de ses PV.' });
  const HELD_IDS = HELD.map(h => h[0]).concat(Object.keys(ITEM).filter(k => k.startsWith('boost:')));
  const megaIcon = icon(x => { disc(x, 7, 7, 6, '#f6faff'); atop(x, () => { R(x, 0, 0, 5, 14, '#ff6a8a'); R(x, 5, 0, 4, 14, '#5ac8ff'); R(x, 9, 0, 5, 14, '#ffd84a'); R(x, 6, 2, 2, 10, '#ffffff'); R(x, 3, 3, 2, 2, '#ffffff'); }); });
  for (const d in MEGA) ITEM['mega:' + d] = { n: MEGA[d].gem, price: 0, d: 'À tenir. Méga-Gemme de ' + DEX[d][0] + '.', hd: 'Avec elle, ' + DEX[d][0] + ' peut méga-évoluer une fois par combat.', hold: true, ic: megaIcon };
  ITEM.orbe_ether = { n: "Orbe d'Éther", price: 0, d: "Laissé par Méga-Latios. Il ouvre la route de l'Île des Foudres.", key: true, ic: hIcon('orb', '#7fdcff') };
  ITEM.larme_kyogre = { n: 'Larme de Kyogre', price: 0, d: 'Laissée par Primo-Kyogre. Elle a dissipé la brume de la Cascade des Nuages.', key: true, ic: hIcon('orb', '#4a94e8') };
  // les problèmes de statut, comme dans les jeux : ils restent après le combat, jusqu'au Centre Pokémon ou à un Total Soin
  const STA = { PAR: ['PAR', '#d8a818', ' est paralysé ! Il aura du mal à attaquer !'], BRN: ['BRU', '#e8603c', ' est brûlé !'], PSN: ['PSN', '#a050c8', ' est empoisonné !'], SLP: ['SOM', '#8a8aa8', " s'endort !"], GEL: ['GEL', '#4aa8e0', ' est gelé !'] };
  const STA_T = { BRN: ['Feu'], PAR: ['Électrik'], PSN: ['Poison', 'Acier'], GEL: ['Glace'] }, STA_AB = { BRN: ['water-veil', 'water-bubble'], PAR: ['limber'], PSN: ['immunity'], SLP: ['insomnia', 'vital-spirit', 'sweet-veil'], GEL: ['magma-armor'], CNF: ['own-tempo'] }, CONTACT_AB = { static: 'PAR', 'flame-body': 'BRN', 'poison-point': 'PSN' };
  const canSta = (S, k) => { const m = S.mon; return m.hp > 0 && !(STA_AB[k] || []).includes(m.ab) && (k === 'CNF' ? !(S.cnf > 0) : !m.status && !(STA_T[k] || []).some(t => m.types.includes(t))); };
  const SHOPS = { balls: BALLS.map(b => b[0]), soins: ['potion', 'superpotion', 'hyperpotion', 'potionmax', 'total_soin', 'guerison', 'rappel', 'oran', 'sitrus', 'prine', 'framby'], ct: TMS.map(n => 'ct:' + n).concat(HELD_IDS) }, SHOP_T = { balls: 'Boutique : Balls', soins: 'Soins et Baies', ct: 'CT et objets' };
  /* ---------- l'aventure des Îles Célestes : elle repart de zéro, avec UN Pokémon au niveau 10 et un petit sac ---------- */
  const SAVE = BR && BR.state && BR.state.team && BR.state.team.length ? BR.state : null, ST = BR && BR.start;
  const load = s => { const m = mkMon(s.dex, s.lv, s.shiny === 2 ? 2 : !!s.shiny, s.nick || null); m.exp = Math.max(m.exp, s.exp | 0); m.hp = clamp(s.hp | 0, 0, m.max); const mv = (s.moves || []).filter(v => MOVES[v[0]]).map(v => ({ n: v[0], pp: Math.min(v[1], MOVES[v[0]][4]) })); if (mv.length) m.moves = mv; if (s.ab) m.ab = s.ab; if (s.item && ITEM[s.item] && ITEM[s.item].hold) m.item = s.item; if (STA[s.st] && m.hp > 0) { m.status = s.st; m.tox = !!s.tox; m.sleep = s.zz | 0; } return m; };
  const DEMO = !BR && /^(localhost|127\.0\.0\.1)$/.test(location.hostname);   // la maquette ouverte seule, sur l'ordinateur : pour essayer vite
  const team = C.team = SAVE ? SAVE.team.map(load) : DEMO ? [mkMon(150, 100), mkMon(25, 10)].concat(/[?&](k6|toji|flots)\b/.test(location.search) ? [Object.assign(mkMon(448, 36), { item: 'mega:448' })] : []) : [ST ? mkMon(ST.dex, 10, !!ST.shiny, ST.nick) : mkMon(25, 10)];   // en démo : un Mewtwo niveau 100 en tête d'équipe
  const pc = C.pc = SAVE && SAVE.box ? SAVE.box.map(load) : [];   // les Pokémon attrapés quand l'équipe est pleine
  const bag = C.bag = (SAVE && SAVE.bag || [['potion', 3], ['pokeball', 5]]).filter(e => ITEM[e[0]]).map(([id, q]) => ({ ...ITEM[id], id, q }));
  C.follow = SAVE && SAVE.follow != null ? team[SAVE.follow] || null : team[0];   // le Pokémon sorti de sa Ball, qui suit le héros (aucun : null)
  C.snapshot = () => { const ser = m => ({ dex: m.dex, shiny: m.shiny, nick: m.nick, lv: m.lv, exp: m.exp, hp: m.hp, moves: m.moves.map(v => [v.n, v.pp]), ab: m.ab || null, item: m.item || null, st: m.status || null, tox: m.tox ? 1 : 0, zz: m.sleep | 0 }); return { v: 1, team: team.map(ser), box: pc.map(ser), bag: bag.filter(it => it.q > 0).map(it => [it.id, it.q]), follow: team.indexOf(C.follow), money: C.money, flags: C.flags }; };
  C.money = SAVE && SAVE.money != null ? SAVE.money | 0 : 3000; C.flags = Object.assign({ t: {} }, SAVE && SAVE.flags);   // l'argent, et ce qui est déjà arrivé (histoire, dresseurs battus, badge)
  const give = (id, q = 1) => { const it = bag.find(b => b.id === id); if (it) it.q += q; else if (ITEM[id]) bag.push({ ...ITEM[id], id, q }); };
  const applyItem = (it, m) => { it.q--; if (it.revive) { m.hp = Math.max(1, m.max >> 1); return m.name + ' est ranimé !'; } if (it.cure) { m.status = null; m.tox = false; m.sleep = 0; if (B && B.me && B.me.mon === m) B.me.cnf = 0; } if (!it.heal) return m.name + ' est guéri !'; const to = Math.min(m.max, m.hp + it.heal), gain = to - m.hp; m.hp = to; return gain ? m.name + ' récupère ' + gain + ' PV' + (it.cure ? ' et il est guéri !' : '.') : m.name + ' est guéri !'; };
  const heal = () => { for (const m of team) { m.hp = m.max; m.status = null; m.tox = false; m.sleep = 0; for (const v of m.moves) v.pp = MOVES[v.n][4]; } };
  for (const m of team) { sprite(m.dex, false, m.shiny); sprite(m.dex, true, m.shiny); }   // chargés d'avance ; ceux des sauvages le sont quand ils sortent des herbes
  // le héros vu de dos : quatre images tirées de son modèle 3D (repos, bras armé, bras levé, lancer), casquette noire et jaune
  const HERO_IM = img('dresseurs/heros-dos.png'); let heroFr = null;
  // le héros de dos : 4 images de 96×84 rendues depuis le modèle 3D du héros, tourné vers l'adversaire
  // (repos, bras armé, bras levé, bras tendu). La Ball tenue en main est dessinée ici, sur les images 1 et 2.
  const K = '#27254a', HAND = [null, [50, 29], [58, 19], null];
  const heroFrames = () => { if (!heroFr && ok(HERO_IM)) heroFr = HAND.map((h, i) => { const [c, x] = mk(96, 84); x.drawImage(HERO_IM, i * 96, 0, 96, 84, 0, 0, 96, 84);
    if (h) { const [bx, by] = h; disc(x, bx, by, 3, K); R(x, bx - 1, by - 2, 3, 1, '#e8483c'); R(x, bx - 2, by - 1, 5, 1, '#e8483c'); R(x, bx - 2, by, 5, 1, K); R(x, bx, by, 1, 1, '#ffffff'); R(x, bx - 2, by + 1, 5, 1, '#ffffff'); R(x, bx - 1, by + 2, 3, 1, '#dcdcec'); R(x, bx - 1, by - 2, 1, 1, '#ff9a8c'); }
    return outline(c); }); return heroFr; };
  C.heroFrames = heroFrames;
  // les Poké Balls du dresseur adverse : une par Pokémon, grise quand il est K.O.
  const partyBalls = (x, y, mons) => { g.globalAlpha = 0.55; rbox(x - 3, y - 2, mons.length * 9 + 4, 11, '#27254a'); g.globalAlpha = 1;
    mons.forEach((m, i) => { const cx = x + 3 + i * 9, cy = y + 3, on = m.hp > 0; disc(g, cx, cy, 3, K); R(g, cx - 1, cy - 2, 3, 1, on ? '#e8483c' : '#6c6c80'); R(g, cx - 2, cy - 1, 5, 1, on ? '#e8483c' : '#6c6c80'); R(g, cx - 2, cy, 5, 1, on ? K : '#4c4c5c'); R(g, cx - 2, cy + 1, 5, 1, on ? '#ffffff' : '#9a9aae'); R(g, cx - 1, cy + 2, 3, 1, on ? '#dcdcec' : '#8a8a9e'); if (on) R(g, cx, cy, 1, 1, '#ffffff'); }); };
  const [bgC, bg] = mk(W, 136);
  { const cols = ['#9fd2fb', '#aedafc', '#bde2fd', '#cdeafd', '#dcf1fe', '#eaf7ff', '#f6fbff']; cols.forEach((c, i) => { const y = Math.round(i * 136 / cols.length); R(bg, 0, y, W, Math.ceil(136 / cols.length), c); }); for (let y = 0; y < 136; y += 3) { bg.globalAlpha = 0.16; R(bg, 0, y, W, 1, '#ffffff'); } bg.globalAlpha = 0.75;
    bg.drawImage(C.cloudImgs[1], 14, 18); bg.drawImage(C.cloudImgs[0], 130, 6); bg.drawImage(C.cloudImgs[5], 250, 30); bg.drawImage(C.cloudImgs[4], 96, 50); bg.globalAlpha = 1; }
  // dans l'Antre de Cristal : un fond de grotte, des pointes de quartz, des socles de pierre
  const [bgV, bv] = mk(W, 136), hsh = C.hash, CAVE = () => !!(C.inCave && C.inCave());
  { ['#141033', '#1a1540', '#211b4e', '#28215c', '#30286a', '#382f76', '#403682'].forEach((c, i) => R(bv, 0, Math.round(i * 136 / 7), W, 20, c));
    for (let i = 0; i < 44; i++) P(bv, (hsh(i, 7, 405) * W) | 0, (hsh(i, 8, 406) * 110) | 0, i % 3 ? '#6f8fe0' : '#ffffff');
    for (let i = 0; i < 30; i++) { const far = i < 16, x = (hsh(i, 1, 401) * W) | 0, h = (far ? 12 : 22) + ((hsh(i, 2, 402) * (far ? 26 : 44)) | 0), w = (far ? 5 : 9) + ((hsh(i, 3, 403) * 6) | 0), y0 = far ? 84 + ((hsh(i, 4, 404) * 14) | 0) : 112 + ((hsh(i, 4, 404) * 30) | 0);
      for (let j = 0; j < h; j++) { const k = Math.min(w, 1 + j), x0 = x - (k >> 1); R(bv, x0, y0 - h + j, k, 1, far ? '#34428c' : '#4f7fd0'); R(bv, x0, y0 - h + j, Math.max(1, k >> 2), 1, far ? '#4a5eb0' : '#9fe0ff'); if (k > 3) R(bv, x0 + k - 1, y0 - h + j, 1, 1, far ? '#28326e' : '#2f58a8'); } }
    R(bv, 0, 96, W, 40, '#2c2560'); R(bv, 0, 96, W, 1, '#4a4290'); for (let i = 0; i < 60; i++) R(bv, (hsh(i, 5, 407) * W) | 0, 98 + ((hsh(i, 6, 408) * 36) | 0), 3 + (i & 3), 1, i % 4 ? '#352d70' : '#4a4290'); }
  const [bgK, bk] = mk(W, 136), VOLT = () => !!(C.inArena2 && C.inArena2());
  { ['#1a1c30', '#202338', '#272a42', '#2e324c', '#363a56'].forEach((c, i) => R(bk, 0, i * 20, W, 20, c));
    for (let x = 0; x < W; x += 32) { R(bk, x, 0, 1, 96, '#14162a'); R(bk, x + 1, 0, 1, 96, '#3c4260'); for (const y of [10, 50, 86]) { P(bk, x + 5, y, '#565e7c'); P(bk, x + 27, y, '#565e7c'); } }
    R(bk, 0, 30, W, 3, '#14162a'); R(bk, 0, 31, W, 1, '#ffd84a'); for (let x = 2; x < W; x += 8) R(bk, x, 31, 4, 1, '#27254a');
    for (const [x, h] of [[26, 44], [70, 34], [250, 34], [296, 46]]) { R(bk, x - 2, 96 - h, 5, h, '#14162a'); R(bk, x - 1, 96 - h, 3, h, '#8a92b0'); R(bk, x - 1, 96 - h, 1, h, '#c9cee0'); for (let k = 0; k * 7 + 8 < h; k++) { R(bk, x - 4, 96 - h + 6 + k * 7, 9, 3, '#14162a'); R(bk, x - 3, 96 - h + 7 + k * 7, 7, 1, '#f0b060'); } R(bk, x - 4, 96 - h - 7, 9, 9, '#14162a'); R(bk, x - 3, 96 - h - 6, 7, 7, '#ffd84a'); R(bk, x - 2, 96 - h - 5, 3, 3, '#fff6b0'); }
    for (const x of [150, 170]) { R(bk, x - 1, 40, 3, 56, '#14162a'); R(bk, x, 40, 1, 56, '#565e7c'); } R(bk, 140, 44, 41, 22, '#14162a'); R(bk, 141, 45, 39, 20, '#3c4260'); for (let p = 0; p < 9; p++) R(bk, 144 + p * 4, 48, 2, 14, '#202338');
    R(bk, 0, 96, W, 40, '#454c68'); R(bk, 0, 96, W, 1, '#7a84a4'); R(bk, 0, 97, W, 2, '#ffd84a'); for (let x = 0; x < W; x += 12) R(bk, x, 97, 6, 2, '#27254a'); for (let y = 108; y < 136; y += 12) R(bk, 0, y, W, 1, '#383e58'); for (let i = 0; i < 14; i++) R(bk, (hsh(i, 5, 417) * W) | 0, 100, 1, 36, '#383e58'); }
  const [bgB, bb] = mk(W, 136), BRUME = () => !!(C.inCave2 && C.inCave2());
  { ['#0e1c2c', '#12263a', '#163048', '#1a3a56', '#1e4464', '#224e72', '#265880'].forEach((c, i) => R(bb, 0, Math.round(i * 136 / 7), W, 20, c));
    for (let i = 0; i < 26; i++) { const x = (hsh(i, 1, 443) * W) | 0, h = 8 + ((hsh(i, 2, 444) * 24) | 0), w = 5 + ((hsh(i, 3, 445) * 7) | 0); for (let j = 0; j < h; j++) { const k = Math.max(1, Math.round(w * (1 - j / h))); R(bb, x - (k >> 1), j, k, 1, '#2a4a66'); P(bb, x - (k >> 1), j, '#44709a'); } }
    for (const [x, w] of [[36, 14], [116, 8], [202, 18], [280, 10]]) { R(bb, x - 1, 0, w + 2, 96, '#1c3c70'); R(bb, x, 0, w, 96, '#4a94e8'); R(bb, x + 1, 0, 2, 96, '#8cc8ff'); R(bb, x + w - 3, 0, 1, 96, '#2c64b8'); for (let i = 0; i < 16; i++) R(bb, x + 1 + ((hsh(i, x, 441) * (w - 2)) | 0), (hsh(i, x, 442) * 88) | 0, 1, 6, '#e6f6ff'); ell(bb, x + (w >> 1), 95, w, 3, '#e6f6ff'); ell(bb, x + (w >> 1), 94, w - 3, 2, '#ffffff'); }
    R(bb, 0, 96, W, 40, '#2e5068'); R(bb, 0, 96, W, 1, '#5a8aa4'); for (let i = 0; i < 60; i++) R(bb, (hsh(i, 5, 447) * W) | 0, 99 + ((hsh(i, 6, 448) * 35) | 0), 3 + (i & 3), 1, i % 4 ? '#3a6480' : '#7fb8f0');
    bb.globalAlpha = 0.16; for (const [y, h] of [[70, 6], [80, 5], [88, 6]]) for (let x = -20; x < W; x += 46) ell(bb, x + ((y * 7) % 40), y, 30, h, '#d8f0fa'); bb.globalAlpha = 1; }
  const [bgT, bt] = mk(W, 136), FLOT = () => !!(C.inArena3 && C.inArena3());
  { R(bt, 0, 0, W, 96, '#e6eef8'); for (let x = 15; x < W; x += 16) R(bt, x, 0, 1, 96, '#c4d2e4'); for (let y = 15; y < 96; y += 16) R(bt, 0, y, W, 1, '#c4d2e4');
    for (const x of [22, 124, 226]) { R(bt, x - 2, 8, 76, 48, '#27254a'); R(bt, x, 10, 72, 44, '#6a86ac'); R(bt, x, 10, 72, 14, '#4a648c'); R(bt, x, 24, 72, 10, '#587498'); ell(bt, x + 20, 46, 18, 5, '#9fb4d0'); ell(bt, x + 54, 40, 15, 4, '#8aa2c4'); ell(bt, x + 40, 50, 26, 4, '#b4c6dc'); R(bt, x + 35, 10, 2, 44, '#27254a'); R(bt, x, 31, 72, 1, '#27254a'); R(bt, x - 3, 56, 78, 2, '#8a9ab0');
      for (let i = 0; i < 12; i++) { const px = x + 2 + ((hsh(i, x, 451) * 68) | 0), py = 12 + ((hsh(i, x, 452) * 36) | 0); R(bt, px, py, 1, 3, '#cfe0f4'); } }
    R(bt, 0, 62, W, 6, '#3f86d8'); R(bt, 0, 62, W, 1, '#a8dcff'); R(bt, 0, 67, W, 1, '#1f4a8c'); for (let x = 3; x < W; x += 8) { R(bt, x, 65, 2, 1, '#ffffff'); R(bt, x + 2, 64, 2, 1, '#ffffff'); }
    R(bt, 0, 74, W, 3, '#dfe8f2'); R(bt, 0, 74, W, 1, '#ffffff'); R(bt, 0, 77, W, 19, '#3f9cf0'); R(bt, 0, 77, W, 2, '#1f5aa8'); for (let i = 0; i < 40; i++) { const px = (hsh(i, 5, 453) * W) | 0, py = 81 + ((hsh(i, 6, 454) * 13) | 0); R(bt, px, py, 5, 1, '#9fd8ff'); R(bt, px + 5, py + 1, 2, 1, '#9fd8ff'); }
    for (let x = 30; x < W; x += 86) { R(bt, x, 77, 3, 19, '#ffffff'); for (let y = 79; y < 96; y += 6) R(bt, x, y, 3, 3, '#e8483c'); }
    R(bt, 0, 96, W, 40, '#a4dcf6'); R(bt, 0, 96, W, 2, '#ffffff'); for (let x = 12; x < W; x += 24) R(bt, x, 98, 1, 38, '#7cc0e8'); for (const y of [109, 122]) R(bt, 0, y, W, 1, '#7cc0e8'); for (let i = 0; i < 18; i++) { const px = (hsh(i, 5, 455) * W) | 0, py = 100 + ((hsh(i, 6, 456) * 32) | 0); for (let p = 0; p < 4; p++) P(bt, px + p, py - p, '#ffffff'); } }
  const bgNow = () => FLOT() ? bgT : BRUME() ? bgB : VOLT() ? bgK : CAVE() ? bgV : bgC;
  const plat = (cx, cy, rx, ry) => { const q = FLOT() ? ['#3a7aa8', '#dfe8f2', '#ffffff', '#3f86d8'] : BRUME() ? ['#16283a', '#3e6a84', '#5a8aa4', '#7fb8f0'] : VOLT() ? ['#23263c', '#6c7696', '#8c96b6', '#ffd84a'] : CAVE() ? ['#231d50', '#5a52a0', '#7a72c4', '#463e88'] : ['#2f8f6a', '#58c690', '#7fe0aa', '#3fae7c']; ell(g, cx, cy + 3, rx, ry, q[0]); ell(g, cx, cy, rx, ry, q[1]); ell(g, cx, cy - 1, rx - 6, ry - 3, q[2]); for (let i = 0; i < 9; i++) { const a = i * 2.4, x = cx + Math.cos(a) * (rx - 14) * 0.9, y = cy + Math.sin(a) * (ry - 4) * 0.8; P(g, x, y, q[3]); P(g, x + 1, y - 1, q[3]); P(g, x + 2, y, q[3]); } };
  const rbox = (x, y, w, h, col) => { R(g, x + 1, y, w - 2, h, col); R(g, x, y + 1, w, h - 2, col); };
  const star = (x, y, red) => { const a = red ? '#b8141f' : '#e8a820', b = red ? '#ff4a4a' : '#ffd84a'; R(g, x + 2, y, 1, 5, a); R(g, x, y + 2, 5, 1, a); R(g, x + 1, y + 1, 3, 3, b); P(g, x + 2, y + 2, red ? '#ffd0d0' : '#ffffff'); };   // étoile jaune : chromatique ; étoile rouge : super chromatique
  const tri = (x, y, col = '#e8483c') => { for (let j = 0; j < 4; j++) R(g, x + j, y + j, 1, 7 - j * 2, col); };

  /* ---------- état ---------- */
  const FOE = { cx: 236, foot: 80, s: 1 }, ME = { cx: 92, foot: 136, s: 1 };
  let B = null, script = null, onEnd = null, DT = 1 / 60, time = 0, hits = [];
  const IN = { act: false, back: false, dir: null, click: false }, fx = [];
  const side = (mon, mine) => ({ mon, mine, pos: mine ? ME : FOE, k: mine ? 0 : 1, white: 0, dx: 0, dy: 0, hide: false, clip: false, hp: mon ? mon.hp : 0, boxK: 0, st: { atk: 0, def: 0, spe: 0 }, in: false, done: false, cnf: 0, flinch: false, acted: false, toxN: 0 });
  const stage = v => v >= 0 ? (2 + v) / 2 : 2 / (2 - v), spd = S => S.mon.spe * stage(S.st.spe || 0) * (S.mon.item === 'mouchoir_choix' ? 1.5 : 1) * (S.mon.status === 'PAR' ? 0.5 : 1);
  const abOf = (S, txt) => tname(S.mon.ab) + ' de ' + who(S) + (txt ? ' : ' + txt : ' !');
  // une statistique baisse (ou pas : talents qui l'empêchent, Herbe Blanche qui l'annule, Acharné qui répond)
  function* lower(S, stat) { const a = S.mon.ab; if (a === 'clear-body' || a === 'white-smoke' || a === 'full-metal-body' || (stat === 'atk' && a === 'hyper-cutter') || (stat === 'def' && a === 'big-pecks')) { yield* say(abOf(S, 'la baisse est empêchée !')); return; }
    if (S.st[stat] <= -6) { yield* say("Mais cela n'a aucun effet !"); return; } S.st[stat]--; sfx('statDown');
    yield* tween(0.5, k => { S.white = Math.sin(k * Math.PI) * 0.6; S.dy = Math.sin(k * Math.PI * 3) * 1.5; }); S.white = S.dy = 0; yield* say((stat === 'atk' ? "L'Attaque de " : stat === 'def' ? 'La Défense de ' : 'La Vitesse de ') + who(S) + ' baisse !');
    if (S.mon.item === 'herbe_blanche') { S.st[stat]++; S.mon.item = null; yield* say(who(S) + ' utilise son Herbe Blanche : la baisse est annulée !'); }
    else if (a === 'defiant' && S.st.atk < 6) { S.st.atk = Math.min(6, S.st.atk + 2); sfx('statUp'); yield* say(abOf(S, 'son Attaque monte beaucoup !')); } }
  // une Baie tenue : mangée à la moitié des PV
  function* berry(S, O) { const m = S.mon; if (m.hp <= 0 || m.hp > m.max / 2 || !(m.item === 'oran' || m.item === 'sitrus') || (O && O.mon && O.mon.hp > 0 && O.mon.ab === 'unnerve')) return;
    const n = ITEM[m.item].n, gain = m.item === 'oran' ? 10 : Math.floor(m.max / 4); m.item = null; m.hp = Math.min(m.max, m.hp + gain); sfx('potion'); yield* hpTo(S, m.hp); yield* say(who(S) + ' mange sa ' + n + ' et récupère des PV !'); }
  // les talents qui agissent à l'entrée (Intimidation), une fois les deux Pokémon sur le terrain
  function* entries() { for (const [S, O] of [[B.me, B.foe], [B.foe, B.me]]) { if (!S || !O || !S.in || !O.in || S.done || S.mon.hp <= 0 || O.mon.hp <= 0) continue; S.done = true; if (S.mon.ab === 'intimidate') { yield* say(abOf(S), 0.3); yield* lower(O, 'atk'); } if (S.mon.ab === 'drizzle' && !B.rain) { B.rain = 1; yield* say(abOf(S, 'la pluie se met à tomber !'), 0.3); } } }
  const who = S => S.mon.name + (S.mine || B.boss ? '' : B.T ? ' ennemi' : ' sauvage');
  const burst = (x, y, col, n) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd(), v = 30 + rnd() * 50; fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + rnd() * 0.3, col: i % 3 ? col : '#ffffff', s: 2 + (i & 1) }); } };
  const mid = S => ({ x: S.pos.cx, y: S.pos.foot - 28 * S.pos.s });

  /* ---------- briques du déroulé (chaque « yield » attend une image) ---------- */
  function* wait(t) { while ((t -= DT) > 0) yield; }
  function* tween(t, f) { let k = 0; while (k < 1) { k = Math.min(1, k + DT / t); f(k); yield; } }
  function* say(s, auto) { const L = wrap(s, 36); for (let i = 0; i < L.length; i += 2) { const m = B.msg = { lines: L.slice(i, i + 2), n: 0 }, len = m.lines.join('').length; yield; while (m.n < len) { m.n += DT * 55 * OPT.text; if (IN.act) m.n = len; yield; } if (auto) yield* wait(auto); else { m.arrow = true; while (!IN.act) yield; m.arrow = false; sfx('next'); yield; } } }
  function* pick(m, slot = 'menu') { B[slot] = m; yield; for (;;) { if (IN.dir != null) { m.move(IN.dir); m.note = null; } if (IN.act) { sfx('sel'); return m.sel; } if (IN.back && m.back) return -1; yield; } }
  const grid = n => function (d) { const s = this.sel ^ (d === 1 || d === 2 ? 1 : 2); if (s < n) this.sel = s; }, list = n => function (d) { if (d === 3) this.sel = (this.sel + n - 1) % n; else if (d === 0) this.sel = (this.sel + 1) % n; };
  function* hpTo(S, to) { const from = S.hp; yield* tween(clamp(Math.abs(from - to) / S.mon.max, 0.18, 1) * 0.9, k => { S.hp = lerp(from, to, k); }); S.hp = to; }

  function* partyScreen(title, canBack, valid, note, sel0) { const s = { kind: 'party', title, note, sel: sel0 != null ? sel0 : Math.max(0, B.cur || 0), move: list(team.length + (canBack ? 1 : 0)), back: canBack, canBack };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i === team.length) { B.screen = null; return -1; } const err = valid ? valid(i) : null; if (err) { s.note = err; continue; } B.screen = null; return i; } }
  function* bagScreen(inBattle, note, sel = 0) { for (let i = bag.length - 1; i >= 0; i--) if (bag[i].q <= 0) bag.splice(i, 1);
    const s = { kind: 'bag', sel: Math.min(sel, bag.length), top: 0, note, move: function (d) { list(bag.length + 1).call(this, d); }, back: true };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i >= bag.length) { B.screen = null; return null; } const it = bag[i];
      if (it.ball || it.bait) { if (!inBattle) { s.note = 'À utiliser en combat, pas ici.'; continue; } if (B.T) { s.note = it.ball ? "On ne capture pas le Pokémon d'un dresseur !" : 'Garde-la pour un Pokémon sauvage.'; continue; } B.screen = null; return { k: it.ball ? 'ball' : 'bait', it }; }
      if (it.key) { s.note = it.d; continue; }
      if (it.hold && !it.heal) { s.note = 'Objet à tenir : donne-le depuis la fiche du Pokémon (menu Équipe, bouton Objet).'; continue; }
      if (it.tm) { if (inBattle) { s.note = 'Pas en plein combat !'; continue; } const t = yield* partyScreen('Qui apprend la CT ?', true, j => team[j].moves.some(v => v.n === it.tm) ? 'Il connaît déjà cette attaque.' : null); if (t >= 0) { B.screen = null; return { k: 'tm', it, t, i }; } continue; }
      const t = yield* partyScreen('Sur quel Pokémon ?', true, j => { const m = team[j], sick = !!m.status || (inBattle && j === B.cur && B.me && B.me.cnf > 0); if (it.revive) return m.hp > 0 ? "Il n'est pas K.O." : null; if (m.hp <= 0) return 'Il est K.O. : sans effet.'; if (it.cure && (sick || !it.heal)) return sick ? null : "Il n'a aucun problème de statut."; return m.hp >= m.max ? 'Ses PV sont déjà au maximum.' : null; });
      if (t >= 0) { B.screen = null; return { k: 'item', it, t, i }; } } }
  function* shopScreen(kind) { const L = SHOPS[kind], s = { kind: 'shop', L, title: SHOP_T[kind], sel: 0, top: 0, move: list(L.length + 1), back: true };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i === L.length) { B.screen = null; return; } const id = L[i], it = ITEM[id], own = bag.find(b => b.id === id);
      if (it.tm && own && own.q > 0) { s.note = 'Tu as déjà cette CT.'; continue; } if (C.money < it.price) { s.note = "Tu n'as pas assez d'argent !"; continue; }
      C.money -= it.price; give(id); sfx('buy'); s.note = it.n + ' : ' + (it.tm ? 'achetée !' : 'acheté ! Tu en as ' + bag.find(b => b.id === id).q + '.'); } }

  function* sendOut(i, first) { const M = B.me, m = team[i]; B.cur = i; B.lastMove = 0; B.lock = null; ab(m); Object.assign(M, side(m, true)); yield* say(m.name + ' ! Go !', 0.2);
    if (first) { B.heroF = 1; yield* wait(0.24); B.heroF = 2; yield* wait(0.13); B.heroF = 3; yield* wait(0.22); yield* tween(0.45, k => { B.heroX = -150 * ease(k); }); B.heroShow = false; }
    const b = B.ball = { x: 0, y: 0, ic: ITEM.pokeball.ic, tilt: 0 }; sfx('throw'); yield* tween(0.32, k => { b.x = lerp(20, ME.cx, k); b.y = lerp(120, ME.foot - 24, k) - Math.sin(k * Math.PI) * 26; b.tilt = Math.sin(k * 14) * 0.5; }); B.ball = null; burst(ME.cx, ME.foot - 24, '#ffffff', 12); sfx('ballOpen'); cry(m.dex);
    yield* tween(0.3, k => { M.k = easeOut(k); M.white = 1 - k; }); M.white = 0; if (m.shiny) yield* shine(M); yield* tween(0.2, k => { M.boxK = k; }); M.in = true; yield* entries(); }
  function* recall() { const M = B.me; { const m = M.mon; if (m.ab === 'regenerator' && m.hp > 0) m.hp = Math.min(m.max, m.hp + Math.floor(m.max / 3)); } yield* say(M.mon.name + ', reviens !', 0.25); sfx('absorb'); yield* tween(0.25, k => { M.k = 1 - k; M.white = k; }); yield* tween(0.15, k => { M.boxK = 1 - k; }); }
  function* shine(S) { const O = mid(S), sup = S.mon && S.mon.shiny === 2; sfx('shiny'); for (let r = 0; r < 3; r++) { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + r * 0.3; fx.push({ x: O.x + Math.cos(a) * 6, y: O.y + Math.sin(a) * 6, vx: Math.cos(a) * 62, vy: Math.sin(a) * 46, life: 0.55, col: sup ? (i & 1 ? '#ff5a6a' : '#8fd8ff') : i & 1 ? '#ffe98a' : '#ffffff', s: 1, star: true }); } yield* tween(0.34, k => { S.white = 0.75 * (1 - k); }); } S.white = 0; yield* wait(0.15); }
  function* megaEvo(S) { const m = S.mon, G = MEGA[m.dex], O = mid(S), old = who(S); if (!G || m.mega) return; const RB = ['#ff5a6a', '#ffb040', '#ffe860', '#6fe08a', '#5ac8ff', '#b07cff'];
    yield* say(S.mine ? 'La ' + G.gem + ' de ' + m.name + ' réagit à ton Méga-Bracelet !' : 'La Méga-Gemme ' + (/^[AEIOUYÉÈÊaeiouy]/.test(old) ? "d'" : 'de ') + old + ' se met à briller !', 0.5); sfx('shiny');
    yield* tween(1, k => { S.white = k; if (rnd() < 0.7) { const a = rnd() * Math.PI * 2, r = 40 * (1 - k) + 8; fx.push({ x: O.x + Math.cos(a) * r, y: O.y + Math.sin(a) * r, vx: -Math.cos(a) * 45, vy: -Math.sin(a) * 45, life: 0.3, col: RB[(rnd() * 6) | 0], s: 2 }); } });
    megaOn(m); S.hp = m.hp; B.flash = 0.2; B.shake = 0.3; cry(m.dex); for (let i = 0; i < 6; i++) burst(O.x, O.y, RB[i], 6);
    yield* tween(0.5, k => { S.white = 1 - k; }); S.white = 0; sfx('statUp'); yield* say(old + ' méga-évolue en ' + G.n + ' !'); S.done = false; yield* entries(); }
  // le cadeau de Max : un Pokémon au choix, qui arrive avec sa Méga-Gemme
  function* giftScreen(L) { const s = { kind: 'gift', L, sel: 1, ok: -1, move(d) { const n = L.length; if (d === 1) this.sel = (this.sel + n - 1) % n; else if (d === 2) this.sel = (this.sel + 1) % n; else return; this.ok = -1; sfx('tick'); } };
    for (const d of L) { spec(d); sprite(d, false, false); sprite(MEGA[d].spr, false, false); }
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i >= L.length) continue; if (s.ok !== i) { s.ok = i; cry(L[i]); continue; } break; }
    const d = L[s.sel], m = mkMon(d, 15); m.item = 'mega:' + d; ab(m); dexMark(d, 2); let out = null; if (team.length >= 6) { out = team.pop(); pc.push(out); } team.push(m); sfx('heal'); B.screen = null; return { m, out }; }
  function* faint(S) { yield* wait(0.25); cry(S.mon.dex, true); S.clip = true; yield* wait(0.3); sfx('faint'); yield* tween(0.45, k => { S.dy = k * k * 90 * S.pos.s; }); S.k = 0; yield* say(who(S) + ' est K.O. !'); if (S.mine) yield* tween(0.15, k => { S.boxK = 1 - k; }); }

  function* inflict(S, k, loud, tox) { const m = S.mon;
    if (!canSta(S, k)) { if (loud && m.hp > 0) yield* say((STA_AB[k] || []).includes(m.ab) ? abOf(S, 'il est protégé !') : 'Mais cela échoue !'); return; }
    sfx('statDown'); yield* tween(0.45, q => { S.white = Math.sin(q * Math.PI) * 0.5; S.dy = Math.sin(q * Math.PI * 4) * 1.5; }); S.white = S.dy = 0;
    if (k === 'CNF') { S.cnf = 2 + ((rnd() * 4) | 0); yield* say(who(S) + ' devient confus !'); }
    else { m.status = k; m.tox = !!tox && k === 'PSN'; S.toxN = 0; if (k === 'SLP') m.sleep = 2 + ((rnd() * 3) | 0); yield* say(who(S) + (m.tox ? ' est gravement empoisonné !' : STA[k][2])); }
    yield* lum(S); }
  function* lum(S) { const m = S.mon; if (m.item !== 'prine' || m.hp <= 0 || !(m.status || S.cnf > 0)) return; m.item = null; m.status = null; m.tox = false; m.sleep = 0; S.cnf = 0; sfx('potion'); yield* say(who(S) + ' mange sa Baie Prine : il est guéri !'); }
  // avant d'attaquer : sommeil (1 à 3 tours), gel (20 % de chances de dégeler), peur, confusion (2 à 5 tours, 1 chance sur 3 de se frapper), paralysie (1 chance sur 4 de rester bloqué)
  function* canAct(A) { const m = A.mon; A.acted = true;
    if (m.status === 'SLP') { if (--m.sleep > 0) { yield* say(who(A) + ' dort profondément...'); return false; } m.status = null; m.sleep = 0; yield* say(who(A) + ' se réveille !'); }
    if (m.status === 'GEL') { if (rnd() >= 0.2) { yield* say(who(A) + ' est gelé ! Il ne peut pas bouger !'); return false; } m.status = null; yield* say(who(A) + ' dégèle !'); }
    if (A.flinch) { yield* say(who(A) + " a peur ! Il n'attaque pas !"); return false; }
    if (A.cnf > 0) { if (--A.cnf <= 0) yield* say(who(A) + " n'est plus confus !");
      else { yield* say(who(A) + ' est confus...'); if (rnd() < 1 / 3) { const dmg = Math.max(1, Math.floor(Math.floor(Math.floor(2 * m.lv / 5 + 2) * 40 * m.atk * stage(A.st.atk) / (m.def * stage(A.st.def))) / 50) + 2);
        sfx('hit'); B.shake = 0.14; yield* tween(0.4, q => { A.hide = ((q * 8) | 0) % 2 === 0; }); A.hide = false; m.hp = Math.max(0, m.hp - dmg); yield* hpTo(A, m.hp); yield* say('Il se blesse dans sa confusion !'); return false; } } }
    if (m.status === 'PAR' && rnd() < 0.25) { yield* say(who(A) + ' est paralysé ! Il ne peut pas attaquer !'); return false; }
    return true; }
  function* attack(A, D, mv) { const [type, cat, pow, acc, , ex] = MOVES[mv.n], a = A.mon, d = D.mon, dir = A.mine ? 1 : -1; if (mv.pp > 0) mv.pp--; if (mv.pp > 0 && d.ab === 'pressure') mv.pp--; if (A.mine && CHOICE[a.item] && !B.lock) B.lock = mv.n;
    yield* say(who(A) + ' utilise ' + mv.n + ' !', 0.35);
    if (acc && rnd() * 100 >= acc * (cat === 'P' && a.ab === 'hustle' ? 0.8 : 1)) { yield* say('Mais ' + who(A) + ' rate sa cible !'); return; }
    if (cat === 'E') { yield* tween(0.3, k => { A.dy = -Math.sin(k * Math.PI) * 6; }); A.dy = 0;
      if (ex.ail) { if (type === 'Électrik' && eff(type, d.types) === 0) yield* say("Cela n'a aucun effet sur " + who(D) + '...'); else yield* inflict(D, ex.ail, true, ex.tox); return; } yield* lower(D, ex.stat); return; }
    const e = mv.n === 'Lutte' ? 1 : eff(type, a.ab === 'scrappy' && (type === 'Normal' || type === 'Combat') ? d.types.filter(t => t !== 'Spectre') : d.types), T = mid(D);
    if (cat === 'P') yield* tween(0.14, k => { A.dx = dir * 14 * k; A.dy = -dir * 7 * k; });
    else { A.white = 0.8; const O = mid(A); for (let i = 0; i < 7; i++) fx.push({ x: O.x + (rnd() - 0.5) * 14, y: O.y + (rnd() - 0.5) * 14, vx: (T.x - O.x) / 0.3, vy: (T.y - O.y) / 0.3, life: 0.3 + i * 0.015, col: i & 1 ? TC[type] : '#ffffff', s: 3 }); yield* wait(0.3); A.white = 0; }
    if (e === 0) { A.dx = A.dy = 0; yield* say("Cela n'a aucun effet sur " + who(D) + '...'); return; }
    if (IMM[d.ab] === type) { A.dx = A.dy = 0; if ((d.ab === 'water-absorb' || d.ab === 'volt-absorb') && d.hp < d.max) { d.hp = Math.min(d.max, d.hp + (d.max >> 2)); yield* hpTo(D, d.hp); yield* say(abOf(D, 'il récupère des PV !')); } else yield* say(abOf(D, "l'attaque n'a aucun effet !")); return; }
    if (d.ab === 'disguise' && !d.busted) { d.busted = 1; A.dx = A.dy = 0; burst(T.x, T.y, '#f4e6b0', 12); sfx('hit'); B.shake = 0.14; yield* tween(0.3, k => { D.white = Math.sin(k * Math.PI) * 0.7; }); D.white = 0; yield* say(abOf(D, 'il encaisse le coup à sa place !')); return; }
    const crit = d.ab !== 'shell-armor' && d.ab !== 'battle-armor' && rnd() < (a.ab === 'super-luck' || a.item === 'lentilscope' ? 1 / 8 : 1 / 16), atk = cat === 'P' ? a.atk * stage(A.st.atk) : a.spa, def = cat === 'P' ? d.def * stage(D.st.def) : d.spd * (d.item === 'veste_combat' ? 1.5 : 1);
    let mod = 1; const it = a.item; if (B.rain) { if (type === 'Eau') mod *= 1.5; else if (type === 'Feu') mod *= 0.5; } if (PINCH[a.ab] === type && a.hp <= a.max / 3) mod *= 1.5; if (a.ab === 'technician' && pow <= 60) mod *= 1.5; if (cat === 'P' && a.ab === 'hustle') mod *= 1.5; if (cat === 'P' && (a.ab === 'huge-power' || a.ab === 'pure-power')) mod *= 2; if (a.ab === 'tinted-lens' && e < 1) mod *= 2; if (cat === 'P' && a.status === 'BRN' && a.ab !== 'guts') mod *= 0.5; if (cat === 'P' && a.status && a.ab === 'guts') mod *= 1.5;
    if (d.ab === 'thick-fat' && (type === 'Feu' || type === 'Glace')) mod *= 0.5; if ((d.ab === 'filter' || d.ab === 'solid-rock') && e > 1) mod *= 0.75; if (d.ab === 'multiscale' && d.hp === d.max) mod *= 0.5;
    if (it === 'orbe_vie') mod *= 1.3; if ((it === 'bandeau_choix' && cat === 'P') || (it === 'lunettes_choix' && cat === 'S')) mod *= 1.5; if ((it === 'bandeau_muscle' && cat === 'P') || (it === 'lunettes_sages' && cat === 'S')) mod *= 1.1; if (it === 'ceinture_pro' && e > 1) mod *= 1.2; if (it === 'boost:' + type) mod *= 1.2;
    let dmg = Math.max(1, Math.floor((Math.floor(Math.floor(Math.floor(2 * a.lv / 5 + 2) * pow * atk / def) / 50) + 2) * (a.types.includes(type) && mv.n !== 'Lutte' ? (a.ab === 'adaptability' ? 2 : 1.5) : 1) * e * (crit ? (a.ab === 'sniper' ? 3 : 2) : 1) * mod * (0.85 + rnd() * 0.15)));
    let hold1 = null; if (dmg >= d.hp && d.hp === d.max && d.max > 1) { if (d.ab === 'sturdy') { dmg = d.hp - 1; hold1 = abOf(D, 'il tient bon !'); } else if (d.item === 'ceinture_force') { dmg = d.hp - 1; d.item = null; hold1 = who(D) + ' tient bon grâce à sa Ceinture Force !'; } }
    burst(T.x, T.y, TC[type], 14); sfx(e > 1 ? 'hitSuper' : e < 1 ? 'hitWeak' : 'hit'); if (crit) sfx('crit'); B.shake = e > 1 || crit ? 0.3 : 0.14; B.flash = e > 1 ? 0.12 : 0;
    if (cat === 'P') yield* tween(0.12, k => { A.dx = dir * 14 * (1 - k); A.dy = -dir * 7 * (1 - k); }); A.dx = A.dy = 0;
    yield* tween(0.4, k => { D.hide = ((k * 8) | 0) % 2 === 0; }); D.hide = false;
    d.hp = Math.max(0, d.hp - dmg); yield* hpTo(D, d.hp);
    if (crit) yield* say('Coup critique !'); if (e > 1) yield* say("C'est super efficace !"); else if (e < 1) yield* say("Ce n'est pas très efficace..."); if (hold1) yield* say(hold1);
    { const o = ex || {}; if (d.hp > 0 && type === 'Feu' && d.status === 'GEL') { d.status = null; yield* say(who(D) + ' dégèle !'); }
      if (d.hp > 0 && d.ab !== 'shield-dust') { if (o.ail && rnd() * 100 < (o.p || 100)) yield* inflict(D, o.ail, false, o.tox); if (o.fl && !D.acted && d.ab !== 'inner-focus' && rnd() * 100 < o.fl) D.flinch = true; }
      const ca = CONTACT_AB[d.ab]; if (cat === 'P' && ca && a.hp > 0 && canSta(A, ca) && rnd() < 0.3) { yield* say(abOf(D), 0.3); yield* inflict(A, ca, false); } }
    if (it === 'grelot_coque' && a.hp > 0 && a.hp < a.max) { a.hp = Math.min(a.max, a.hp + Math.max(1, dmg >> 3)); yield* hpTo(A, a.hp); yield* say(who(A) + ' récupère des PV grâce au Grelot Coque.'); }
    if (cat === 'P' && d.item === 'casque_brut' && a.hp > 0 && a.ab !== 'magic-guard') { a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.max / 6))); yield* hpTo(A, a.hp); yield* say(who(A) + ' est blessé par le Casque Brut !'); }
    if (it === 'orbe_vie' && a.hp > 0 && a.ab !== 'magic-guard') { a.hp = Math.max(0, a.hp - Math.max(1, Math.floor(a.max / 10))); yield* hpTo(A, a.hp); yield* say(who(A) + " perd des PV à cause de l'Orbe Vie."); }
    if (mv.n === 'Lutte' && a.hp > 0) { a.hp = Math.max(0, a.hp - Math.max(1, a.max >> 2)); yield* hpTo(A, a.hp); yield* say(who(A) + ' se blesse en contrecoup !'); }
    yield* berry(D, A); yield* berry(A, D); if (d.hp <= 0 && a.ab === 'moxie' && a.hp > 0 && A.st.atk < 6) { A.st.atk++; sfx('statUp'); yield* say(abOf(A, 'son Attaque monte !')); } }

  function* throwBall(it) { const F = B.foe, f = F.mon, top = FOE.foot - 46, b = B.ball = { x: 30, y: 118, ic: it.ic, tilt: 0 }; yield* say('Tu lances une ' + it.n + ' !', 0.15); sfx('throw');
    yield* tween(0.5, k => { b.x = lerp(30, FOE.cx, k); b.y = lerp(118, top, k) - Math.sin(k * Math.PI) * 40; b.tilt = Math.sin(k * 16) * 0.5; }); b.tilt = 0; burst(FOE.cx, top + 8, '#ffffff', 10); sfx('absorb');
    yield* tween(0.3, k => { F.k = 1 - k; F.white = k; }); F.k = 0;
    yield* tween(0.3, k => { b.y = lerp(top, FOE.foot - 8, k * k); }); sfx('click'); yield* tween(0.22, k => { b.y = FOE.foot - 8 - Math.sin(k * Math.PI) * 7; });
    const mult = (typeof it.ball === 'function' ? it.ball(f, B.turn || 1) : it.ball) * (B.bait || 1) * ({ SLP: 2.5, GEL: 2.5, PAR: 1.5, BRN: 1.5, PSN: 1.5 }[f.status] || 1), a = Math.min(255, ((3 * f.max - 2 * f.hp) * f.rate * mult) / (3 * f.max)), p = a >= 255 ? 1 : Math.pow(a / 255, 0.25); let caught = true;
    for (let i = 0; i < 3; i++) { yield* wait(0.5); sfx('wobble'); yield* tween(0.35, k => { b.tilt = Math.sin(k * Math.PI * 2); }); b.tilt = 0; if (rnd() > p) { caught = false; break; } }
    if (caught) { yield* wait(0.45); b.dark = true; sfx('caught'); if (C.music) C.music.battle('capture');   /* attrapé : l'air de fête */ for (let i = 0; i < 3; i++) fx.push({ x: b.x, y: b.y - 4, vx: (i - 1) * 34, vy: -46, life: 0.5, col: '#ffe98a', s: 3 }); yield* wait(0.3);
      dexMark(f.dex, 2); yield* say('Et hop ! ' + f.name + ' est attrapé !'); if (team.length < 6) { team.push(f); yield* say(f.name + ' rejoint ton équipe !'); } else { pc.push(f); yield* say(f.name + ' est envoyé dans une Boîte du PC.'); } return true; }
    B.ball = null; burst(FOE.cx, FOE.foot - 26, '#ffffff', 14); sfx('breakfree'); yield* tween(0.25, k => { F.k = k; F.white = 1 - k; }); F.k = 1; F.white = 0; yield* say('Oh non ! ' + f.name + " s'est libéré !"); return false; }

  function* gainExp() { const F = B.foe.mon, base = F.bexp * F.lv / 7 * 1.5, M0 = B.me.mon;
    if (M0.hp > 0) yield* addExp(M0, Math.floor(base * (M0.item === 'oeuf_chance' ? 1.5 : 1)), true);
    let said = false; for (const m of team) { if (m === M0 || m.hp <= 0 || m.lv >= 100) continue;   // Multi Exp : les autres Pokémon de l'équipe gagnent la moitié
      if (!said) { said = true; yield* say("Les autres Pokémon de l'équipe gagnent aussi de l'Exp. grâce au Multi Exp !"); } yield* addExp(m, Math.max(1, Math.floor(base / 2 * (m.item === 'oeuf_chance' ? 1.5 : 1))), false); } }
  function* addExp(m, gain, front) { if (front) yield* say(m.name + ' gagne ' + gain + " points d'Exp. !");
    while (gain > 0 && m.lv < 100) { const next = (m.lv + 1) ** 3, step = Math.min(gain, next - m.exp), from = m.exp; if (front) yield* tween(clamp(step / (next - m.lv ** 3), 0.12, 1) * 0.9, k => { m.exp = Math.round(lerp(from, from + step, k)); }); m.exp = from + step; gain -= step;
      if (m.exp >= next) { const old = m.max; m.lv++; calc(m); m.hp += m.max - old; if (front) { B.me.hp = m.hp; const O = mid(B.me); burst(O.x, O.y, '#ffe98a', 18); } sfx('levelup'); yield* say(m.name + ' monte au niveau ' + m.lv + ' !'); yield* learn(m); } } }
  function* learn(m) { for (const [l, n] of LEARN[m.dex] || []) { if (l !== m.lv || m.moves.some(v => v.n === n)) continue;
      if (m.moves.length < 4) { m.moves.push({ n, pp: MOVES[n][4] }); yield* say(m.name + ' apprend ' + n + ' !'); continue; }
      yield* say(m.name + ' veut apprendre ' + n + ". Mais 4 attaques, c'est le maximum !");
      const i = yield* pick({ kind: 'forget', mon: m, nw: n, sel: 0, move: list(5), back: true }, 'screen'); B.screen = null;
      if (i < 0 || i === 4) { yield* say(m.name + " n'apprend pas " + n + '.'); continue; }
      const old = m.moves[i].n; m.moves[i] = { n, pp: MOVES[n][4] }; yield* say('1, 2 et... hop ! ' + m.name + ' oublie ' + old + ' et apprend ' + n + ' !'); } }

  function* choose() { const M = B.me, m = M.mon; let sel = 0;
    for (;;) { B.msg = { lines: wrap('Que doit faire ' + m.name + ' ?', 19), n: 99 };
      const a = yield* pick({ kind: 'act', sel, move: grid(4) }); sel = a;
      if (a === 0) { if (m.moves.every(v => v.pp <= 0)) { B.menu = null; return { k: 'move', mv: { n: 'Lutte', pp: 1 } }; }
        const cm = canMega(m) && !B.megaUsed, nm = m.moves.length; let i = B.lastMove || 0;
        for (;;) { i = yield* pick({ kind: 'moves', sel: i, mega: cm, move: cm ? function (d) { if (this.sel === 4) { if (d === 0) this.sel = 0; } else if (d === 3 && this.sel < 2) this.sel = 4; else grid(nm).call(this, d); } : grid(nm), back: true }); if (i !== 4) break; B.megaGo = !B.megaGo; sfx(B.megaGo ? 'statUp' : 'tick'); i = 4; }
        if (i >= 0) { B.menu = null; if (m.moves[i].pp <= 0) { yield* say("Il n'y a plus de PP pour cette attaque !"); continue; }
          if (CHOICE[m.item] && B.lock && m.moves[i].n !== B.lock && m.moves.some(v => v.n === B.lock)) { yield* say(m.name + ' est bloqué sur ' + B.lock + ' à cause de son ' + ITEM[m.item].n + ' !'); continue; }
          if (m.item === 'veste_combat' && MOVES[m.moves[i].n][1] === 'E') { yield* say('La Veste de Combat empêche les attaques de statut !'); continue; } B.lastMove = i; return { k: 'move', mv: m.moves[i], mega: cm && !!B.megaGo }; } B.megaGo = false; }
      else if (a === 1) { B.menu = null; const it = yield* bagScreen(true); if (it) return it; }
      else if (a === 2) { B.menu = null; const i = yield* partyScreen('Choisis un Pokémon.', true, j => j === B.cur ? 'Il est déjà au combat !' : team[j].hp <= 0 ? 'Il est K.O. !' : null); if (i >= 0) return { k: 'switch', i }; }
      else { B.menu = null; return { k: 'run' }; } } }

  // un combat : contre un Pokémon sauvage (dex, shiny), ou contre un dresseur T = { name, team: [[dex, niveau, attaques]], money, lose, potion, spr }
  function* battle(dex, shiny, T, boss) { const foes = T ? T.team.map(([d, l, mv, o]) => { const m = mkMon(d, l); m.name = spec(d)[0].slice(0, 12);   /* chez un dresseur, le nom entier (Prédastérie) : la boîte de PV sait le serrer */ if (mv) m.moves = mv.map(n => ({ n, pp: MOVES[n][4] })); if (o && o.mega) m.megaFoe = true; if (o && o.ab) m.ab = o.ab; return m; }) : [boss ? bossMon(boss) : mkMon(dex, wildLv(dex), shiny)]; dexMark(foes[0].dex, 1); for (const m of foes.concat(team)) ab(m); let fi = 0, pots = T && T.potion || 0;
    const F = B.foe = side(foes[0], false), M = B.me = side(null, true); B.T = T || null; B.boss = boss || null; B.megaUsed = false; B.megaGo = false; B.foeMega = !!boss; B.rain = (boss && boss.rain) || (T && T.rain) || (C.rainy && C.rainy()) ? 1 : 0; B.foes = T ? foes : null; B.turn = 0; B.bait = 1; B.slide = 0; B.heroX = 0; B.heroF = 0; B.heroShow = true; B.msg = { lines: [], n: 0 };
    function* foeIn() { yield* say(T.name + ' envoie ' + F.mon.name + ' !', 0.3); burst(FOE.cx, FOE.foot - 24, '#ffffff', 12); cry(F.mon.dex); yield* tween(0.3, k => { F.k = easeOut(k); F.white = 1 - k; }); F.white = 0; yield* tween(0.2, k => { F.boxK = k; }); F.in = true; yield* entries(); if (F.mon.megaFoe && !B.foeMega) { B.foeMega = true; yield* megaEvo(F); } }
    if (T) { F.k = 0; B.tr = { x: 0, on: true }; for (const m of foes) sprite(m.dex, false, false); yield* tween(0.9, k => { B.slide = easeOut(k); }); yield* say(T.name + ' veut se battre !'); yield* tween(0.4, k => { B.tr.x = 130 * ease(k); }); B.tr.on = false; yield* foeIn(); }
    else { yield* tween(0.9, k => { B.slide = easeOut(k); }); cry(F.mon.dex); yield* tween(0.2, k => { F.boxK = k; }); if (shiny) yield* shine(F); yield* say(boss ? F.mon.name + ' se dresse devant toi !' : 'Un ' + F.mon.name + ' sauvage apparaît !'); if (shiny) yield* say(shiny === 2 ? 'Ses couleurs sont incroyables... C\'est un SUPER chromatique !' : 'Il scintille... C\'est un Pokémon chromatique !'); F.in = true; }
    if (B.rain) yield* say(boss ? 'Un déluge céleste s\'abat sur la grotte !' : 'Une pluie céleste tombe sur le terrain !', 0.3);
    yield* sendOut(team.findIndex(m => m.hp > 0), true);
    const prio = mv => mv.potion ? 9 : (MOVES[mv.n][5] || {}).prio || 0;
    // l'adversaire : un sauvage attaque au hasard ; un dresseur choisit l'attaque qui fera le plus mal, et soigne son dernier Pokémon s'il a une Potion
    const foeMove = () => { const f = F.mon, d = M.mon, l = f.moves.filter(v => v.pp > 0); if (!l.length) return { n: 'Lutte', pp: 1 }; if (!T && !boss) return l[(rnd() * l.length) | 0];
      if (pots > 0 && fi === foes.length - 1 && f.hp < f.max * 0.3) { pots--; return { potion: 60 }; }
      let best = l[0], bs = -1; for (const v of l) { const [ty, cat, pow, acc, , ex] = MOVES[v.n]; let sc = cat === 'E' ? (ex.ail ? (canSta(M, ex.ail) && !(ty === 'Électrik' && eff(ty, d.types) === 0) ? { SLP: 80, GEL: 80, PAR: 65, BRN: 60, PSN: 55, CNF: 50 }[ex.ail] * (acc || 100) / 100 * (d.hp > d.max / 3 ? 1 : 0.3) : 0) : (M.st[ex.stat] > -2 ? 20 : 0)) :   /* un statut vaut un bon coup, tant que la cible n'en a pas et n'est pas presque K.O. */ pow * eff(ty, d.types) * (f.types.includes(ty) ? 1.5 : 1) * (acc || 100) / 100 * (cat === 'P' ? f.atk / d.def : f.spa / d.spd); sc *= 0.8 + rnd() * 0.4; if (sc > bs) { bs = sc; best = v; } } return best; };
    function* foeTurn(fm) { if (fm.potion) { const f = F.mon, to = Math.min(f.max, f.hp + fm.potion); yield* say(T.name + ' utilise une Super Potion !', 0.4); f.hp = to; sfx('potion'); yield* hpTo(F, to); yield* say(f.name + ' ennemi récupère des PV.'); } else if (yield* canAct(F)) yield* attack(F, M, fm); }
    for (let tries = 0; ;) { const a = yield* choose(); let foeActs = true; B.turn++;
      if (a.k === 'run') { if (T) { foeActs = false; yield* say('On ne tourne pas le dos à un dresseur !'); } else { tries++; if (M.mon.ab === 'run-away' || spd(M) >= spd(F) || rnd() < 0.45 + 0.2 * tries) { sfx('flee'); yield* say('Tu prends la fuite !'); return 'fuite'; } yield* say('Impossible de fuir !'); } }
      else if (a.k === 'switch') { yield* recall(); yield* sendOut(a.i); }
      else if (a.k === 'item') { const m = team[a.t]; yield* say('Tu utilises ' + (a.it.g || 'une ') + a.it.n + '.', 0.4); const msg = applyItem(a.it, m); sfx('potion'); if (a.t === B.cur) yield* hpTo(M, m.hp); yield* say(msg); }
      else if (a.k === 'bait') { a.it.q--; B.bait = a.it.bait; yield* say('Tu lances une ' + a.it.n + ' à ' + F.mon.name + '.', 0.4); yield* tween(0.5, k => { F.dy = -Math.abs(Math.sin(k * Math.PI * 2)) * 5; }); F.dy = 0; yield* say(F.mon.name + ' se régale ! Il sera plus facile à attraper.'); }
      else if (a.k === 'ball') { if (boss) { yield* say('Tu lances une ' + a.it.n + '...', 0.3); sfx('door'); yield* say("Son aura la repousse ! Impossible de le capturer... pour l'instant."); } else { a.it.q--; if (yield* throwBall(a.it)) return 'capture'; } }
      else { if (a.mega && canMega(M.mon)) { B.megaUsed = true; B.megaGo = false; yield* megaEvo(M); } const fm = foeMove(), first = prio(a.mv) !== prio(fm) ? prio(a.mv) > prio(fm) : spd(M) !== spd(F) ? spd(M) > spd(F) : rnd() < 0.5; foeActs = false;
        for (const [A, D, mv] of first ? [[M, F, a.mv], [F, M, fm]] : [[F, M, fm], [M, F, a.mv]]) { if (A.mon.hp <= 0) continue; if (A === F) yield* foeTurn(mv); else if (yield* canAct(A)) yield* attack(A, D, mv); const dK = D.mon.hp <= 0, aK = A.mon.hp <= 0; if (dK) yield* faint(D); if (aK) yield* faint(A); if (dK || aK) break; } }
      if (foeActs && F.mon.hp > 0) { yield* foeTurn(foeMove()); if (M.mon.hp <= 0) yield* faint(M); if (F.mon.hp <= 0) yield* faint(F); }
      for (const S of [M, F]) { const m = S.mon; if (!m || m.hp <= 0) continue;   // fin du tour : Restes, Turbo
        if (m.item === 'restes' && m.hp < m.max) { m.hp = Math.min(m.max, m.hp + Math.max(1, m.max >> 4)); sfx('potion'); yield* hpTo(S, m.hp); yield* say(who(S) + ' récupère un peu de PV grâce aux Restes.'); }
        if ((m.status === 'BRN' || m.status === 'PSN') && m.ab !== 'magic-guard') { const n = m.status === 'BRN' ? Math.max(1, m.max >> 4) : m.tox ? Math.max(1, Math.floor(m.max * Math.min(15, S.toxN = (S.toxN | 0) + 1) / 16)) : Math.max(1, m.max >> 3);
          sfx('hit'); yield* tween(0.3, q => { S.hide = ((q * 6) | 0) % 2 === 0; }); S.hide = false; m.hp = Math.max(0, m.hp - n); yield* hpTo(S, m.hp); yield* say(who(S) + (m.status === 'BRN' ? ' souffre de sa brûlure !' : ' souffre du poison !')); if (m.hp <= 0) { yield* faint(S); continue; } yield* berry(S); }
        if (m.ab === 'speed-boost' && (S.st.spe | 0) < 6) { S.st.spe = (S.st.spe | 0) + 1; sfx('statUp'); yield* say(abOf(S, 'sa Vitesse augmente !')); } }
      M.flinch = F.flinch = false; M.acted = F.acted = false;   // la peur ne dure qu'un tour
      if (F.mon.hp <= 0) { if (!T && C.music) C.music.battle('victoire:sauvage');   /* un Pokémon sauvage battu : le petit air de victoire */ yield* gainExp();
        if (++fi < foes.length) { dexMark(foes[fi].dex, 1);
          if (M.mon.hp > 0 && team.some((m, j) => j !== B.cur && m.hp > 0)) { yield* say(T.name + ' va envoyer ' + foes[fi].name + ' !'); B.msg = { lines: wrap('Veux-tu changer de Pokémon ?', 26), n: 99 };
            const yn = yield* pick({ kind: 'yn', sel: 0, move: list(2), back: true }); B.menu = null;
            if (yn === 0) { const i = yield* partyScreen('Qui envoyer au combat ?', true, j => j === B.cur ? 'Il est déjà au combat !' : team[j].hp <= 0 ? 'Il est K.O. !' : null); if (i >= 0) { yield* recall(); yield* sendOut(i); } } }
          Object.assign(F, side(foes[fi], false)); F.k = 0; yield* foeIn(); }
        else { if (T) { B.tr.on = true; yield* tween(0.4, k => { B.tr.x = 130 * (1 - ease(k)); }); if (C.music) C.music.battle('victoire'); yield* say('Tu as battu ' + T.name + ' !'); if (T.lose) yield* say(T.name + ' : ' + T.lose); C.money += T.money; yield* say('Tu gagnes ' + T.money + ' ₽ !'); } return 'victoire'; } }
      if (M.mon.hp <= 0) { if (team.every(m => m.hp <= 0)) { yield* say("Tu n'as plus de Pokémon en forme..."); if (T) yield* say(T.name + ' remporte le combat.'); yield* say('Tout devient blanc... Quand tu rouvres les yeux, tes Pokémon sont soignés.'); heal(); return 'ko'; }
        const i = yield* partyScreen('Qui envoyer au combat ?', false, j => team[j].hp <= 0 ? 'Il est K.O. !' : null); yield* sendOut(i); } } }
  // hors combat : les mêmes écrans, ouverts depuis le menu
  function* soloTeam() { let sel = 0; for (;;) { const j = yield* partyScreen('Ton équipe', true, null, 'Valide pour voir sa fiche.', sel); if (j < 0) return; sel = j; yield* ficheScreen(team[j], 'team'); } }
  /* ---------- la fiche d'un Pokémon : son image (chromatique ou non), son profil, son talent (à changer), son objet tenu (à donner ou reprendre), ses forces et ses attaques ---------- */
  const PAGES = ['Profil', 'Talent', 'Objet tenu', 'Statistiques', 'Attaques'];
  function* ficheScreen(m, from) { ab(m); cry(m.dex);
    const s = { kind: 'fiche', m, from, page: 3, _s: 0, back: true, get sel() { return this._s; }, set sel(v) { if (v >= 100) { this.page = v - 100; sfx('tick'); } else this._s = v; },
      move(d) { if (d === 1 || d === 2) { this.page = (this.page + (d === 2 ? 1 : PAGES.length - 1)) % PAGES.length; sfx('tick'); } else this._s = (this._s + (d === 0 ? 1 : 3)) % 4; } };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i === 3) { B.screen = null; return null; } if (i >= 100) continue;
      if (i === 0) { if (from === 'pc') { B.screen = null; return 'take'; } if (C.follow === m) { C.follow = null; sfx('door'); s.note = m.name + ' rentre se reposer.'; } else { C.follow = m; sfx('pop'); s.note = m.name + ' te suit !'; } }
      else if (i === 1) { const L = talents(m.dex); s.page = 1; if (!L.length) s.note = 'Les talents ne sont pas encore chargés.'; else if (L.length < 2) s.note = "Son espèce n'a qu'un seul talent."; else { m.ab = L[(L.indexOf(ab(m)) + 1) % L.length]; sfx('pop'); s.note = m.name + ' a maintenant le talent ' + tname(m.ab) + ' !'; } }
      else { yield* holdScreen(m); s.page = 2; } } }
  function* holdScreen(m) { const L = () => bag.filter(it => it.hold && it.q > 0), s = { kind: 'hold', m, sel: 0, top: 0, back: true, move(d) { list(L().length + 2).call(this, d); } };
    for (;;) { const items = L(), i = yield* pick(s, 'screen'); if (i < 0 || i === items.length + 1) return;
      if (i === items.length) { if (!m.item) { s.note = m.name + ' ne tient rien.'; continue; } give(m.item); s.note = 'Tu reprends : ' + ITEM[m.item].n + '.'; m.item = null; sfx('door'); continue; }
      const it = items[i]; if (m.item) give(m.item); it.q--; m.item = it.id; sfx('pop'); s.note = m.name + ' tient maintenant : ' + it.n + ' !'; for (let k = bag.length - 1; k >= 0; k--) if (bag[k].q <= 0) bag.splice(k, 1); s.sel = Math.min(s.sel, L().length + 1); } }
  // les options : volume des sons, vitesse du texte, et les touches (on valide une ligne, puis on appuie sur la touche voulue)
  const TEXT_V = [[0.5, 'Lente'], [1, 'Normale'], [2.2, 'Rapide']], textStep = d => { const i = Math.max(0, TEXT_V.findIndex(e => e[0] === OPT.text)); setOpt('text', TEXT_V[(i + d + 3) % 3][0]); sfx('tick'); };
  function* capture() { IN.key = null; B.capture = true; yield; while (!IN.key) yield; B.capture = false; const k = IN.key; IN.key = null; return k === 'Escape' ? null : k; }
  function* optScreen() { const N = KEY_ACTS.length + 5, s = { kind: 'opts', sel: 0, top: 0, back: true, move(d) { if (d === 0 || d === 3) list(N).call(this, d); else if (this.sel === 0) { setOpt('sfx', clamp(OPT.sfx + (d === 2 ? 10 : -10), 0, 100)); sfx('tick'); } else if (this.sel === 1) setOpt('music', clamp(OPT.music + (d === 2 ? 10 : -10), 0, 100)); else if (this.sel === 2) textStep(d === 2 ? 1 : -1); } };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i === N - 1) { B.screen = null; return; }
      if (i === 0) { setOpt('sfx', OPT.sfx >= 100 ? 0 : OPT.sfx + 10); sfx('pop'); } else if (i === 1) setOpt('music', OPT.music >= 100 ? 0 : OPT.music + 10); else if (i === 2) textStep(1);
      else if (i === N - 2) { KEYS.reset(); sfx('pop'); s.note = 'Les touches sont revenues comme au départ.'; }
      else { const [a, label] = KEY_ACTS[i - 3]; s.note = label + ' : appuie sur la nouvelle touche. (Échap : annuler)'; const code = yield* capture();
        if (!code) s.note = 'Annulé : la touche ne change pas.'; else if (K_RESERVED.has(code)) s.note = 'Cette touche est réservée. Choisis-en une autre.';
        else { const other = KEYS.set(a, code), o = other && KEY_ACTS.find(e => e[0] === other); sfx('pop'); s.note = label + ' : touche ' + keyName(code) + '.' + (o ? ' ' + o[1] + ' prend ' + keyName(KEYS.bind[other]) + '.' : ''); } } } }
  /* ---------- les pages du menu : Pokédex, Boîte PC, Carte, Carte de dresseur ---------- */
  // le Pokédex retient ce qu'on a vu (1) et attrapé (2) là-haut ; ce qui est dans l'équipe ou la Boîte compte comme attrapé
  const DX = () => C.flags.dex || (C.flags.dex = {}), dexMark = (dex, v) => { const d = DX(); if ((d[dex] | 0) < v) d[dex] = v; }, dexState = dex => owned(dex) ? 2 : DX()[dex] | 0;
  const dexIds = () => [...new Set(Object.keys(DEX).concat(Object.keys(DX())).map(Number))].filter(d => spec(d)).sort((a, b) => a - b);
  // quelles CT un Pokémon peut apprendre : celles de ses types, les CT de type Normal, et celles des types voisins des siens
  const AFF = { Normal: ['Électrik', 'Spectre', 'Glace', 'Eau'], Feu: ['Sol', 'Dragon', 'Combat'], Eau: ['Glace', 'Sol'], Plante: ['Poison', 'Sol'], 'Électrik': ['Acier'], Glace: ['Eau'], Combat: ['Roche', 'Sol'], Poison: ['Ténèbres', 'Plante', 'Spectre'], Sol: ['Roche'], Vol: ['Acier', 'Insecte'],
    Psy: ['Fée', 'Spectre', 'Électrik'], Insecte: ['Vol', 'Poison', 'Plante'], Roche: ['Sol', 'Acier'], Spectre: ['Ténèbres', 'Poison', 'Psy'], Dragon: ['Feu', 'Eau', 'Électrik', 'Vol', 'Sol'], 'Ténèbres': ['Spectre', 'Poison'], Acier: ['Roche', 'Électrik'], 'Fée': ['Psy', 'Plante'] };
  const canTM = C.canTM = (dex, n) => { const t = MOVES[n][0], ty = (spec(dex) || [0, []])[1]; return t === 'Normal' || ty.includes(t) || ty.some(y => (AFF[y] || []).includes(t)); };
  function* dexScreen() { const ids = dexIds(), s = { kind: 'dex', ids, sel: 0, top: 0, back: true, move: list(ids.length) };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0) { B.screen = null; return; } const d = ids[i], st = dexState(d); if (!st) { s.note = 'Pokémon encore inconnu. Cherche-le dans les hautes herbes !'; continue; } cry(d);
      const mv = LEARN[d] && LEARN[d].length ? LEARN[d].map(([l, n]) => 'N.' + l + ' ' + short(n)) : spec(d)[5].map(n => short(n)), ct = TMS.filter(n => canTM(d, n)).map(n => 'CT ' + short(n));
      const p = { kind: 'dexinfo', dex: d, st, page: 0, off: 0, mv, ct, back: true, move(k) { const n = this.page === 1 ? mv.length : this.page === 2 ? ct.length : 0; if (k === 1 || k === 2) { this.page = (this.page + (k === 2 ? 1 : 2)) % 3; this.off = 0; sfx('tick'); } else this.off = clamp(this.off + (k === 0 ? 1 : -1), 0, Math.max(0, n - 6)); } };
      for (;;) { const r = yield* pick(p, 'screen'); if (r < 0) break; p.move(2); } } }
  function* pcScreen() { const s = { kind: 'pc', sel: 0, top: 0, back: true, move(d) { list(pc.length + 1).call(this, d); } };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0) { B.screen = null; return; }
      if (i === 0) { if (team.length < 2) { s.note = 'Garde au moins un Pokémon avec toi.'; continue; } const j = yield* partyScreen('Qui déposer dans la Boîte ?', true); if (j >= 0) { const m = team.splice(j, 1)[0]; if (C.follow === m) C.follow = null; m.hp = m.max; pc.push(m); sfx('door'); s.note = m.name + ' part se reposer dans la Boîte.'; } continue; }
      const m = pc[i - 1]; if ((yield* ficheScreen(m, 'pc')) !== 'take') continue; if (team.length < 6) { pc.splice(i - 1, 1); team.push(m); sfx('pop'); s.note = m.name + ' est avec toi !'; s.sel = Math.min(s.sel, pc.length); }
      else { const j = yield* partyScreen('Équipe pleine : échanger qui ?', true); if (j >= 0) { const o = team[j]; if (C.follow === o) C.follow = null; team[j] = m; o.hp = o.max; pc[i - 1] = o; sfx('pop'); s.note = m.name + ' prend la place de ' + o.name + '.'; } } } }
  // la carte : on passe d'un lieu à l'autre, la carte glisse jusqu'à lui et son nom s'affiche dessous
  const PLACES = [['Tu es ici', 0, 0, 'Gauche / droite : autre lieu'], ['Aubenuée', 37.5, 31, 'Première des Îles Célestes.'], ['Centre Pokémon', 47.5, 23.5, 'Soins gratuits, jour et nuit'], ["Arène d'Aubenuée", 27.5, 23.5, "Champion : Max, l'amnésique."], ['Boutique', 47.5, 35, 'Balls, Potions, Baies et CT.'],
    ['Temple des Vents', 37.5, 12, 'Ses portes restent closes...'], ['Jardin des Nuées', 67.5, 30.5, 'Pokémon sauvages en liberté.'], ['Île de Cristal', 67.5, 10.5, "L'Antre de Cristal s'y cache."], ['Île des Foudres', 92, 12.5, "L'Arène de K6, sous l'orage."], ['Île des Brumes', 92, 29, "On y entend gronder l'eau."], ['Île-Cascade', 93, 45, "L'Arène de Toji, sous la pluie"], ["Îlot de l'Arrivée", 8.5, 30.5, "Là où le portail t'a déposé."], ['Îlot du Sud', 37.5, 49.5, 'Un coin tranquille, au sud.']];
  function* mapScreen() { const n = PLACES.length, s = { kind: 'map', sel: 0, oy: null, back: true, move(d) { this.sel = (this.sel + (d === 0 || d === 2 ? 1 : n - 1)) % n; this.hand = false; sfx('tick'); } };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0) { B.screen = null; return; } s.move(0); } }
  function* pageScreen(kind) { yield* pick({ kind, sel: 0, back: true, move() { } }, 'screen'); B.screen = null; }
  function* soloBag() { let note = null, sel = 0; for (;;) { const a = yield* bagScreen(false, note, sel); if (!a) return; const m = team[a.t]; sel = a.i;
      if (a.k === 'tm' && !canTM(m.dex, a.it.tm)) note = m.name + ' ne peut pas apprendre ' + a.it.tm + '.';
      else if (a.k === 'tm') { const n = a.it.tm; let i = m.moves.length < 4 ? m.moves.length : -1;
        if (i < 0) { i = yield* pick({ kind: 'forget', mon: m, nw: n, sel: 0, move: list(5), back: true }, 'screen'); B.screen = null; }
        if (i < 0 || i === 4) note = m.name + " n'apprend pas " + n + '.'; else { m.moves[i] = { n, pp: MOVES[n][4] }; sfx('heal'); note = m.name + ' apprend ' + n + ' !'; } }
      else { note = applyItem(a.it, m); sfx('potion'); } } }

  /* ---------- dessin ---------- */
  const drawSpr = (S) => { const im = S.mon ? spriteOf(S.mon, S.mine) : null, { cx, foot, s } = S.pos; if (!im || S.hide || S.k <= 0) return; if (!ok(im)) { disc(g, cx, foot - 16 * s, 10 * s, '#ffffff'); return; }
    const b = bbox(im), z = s * S.k, w = im.naturalWidth * z, h = im.naturalHeight * z, ft = S.mine ? Math.max(foot, 42 + (b.y1 - b.y0) * s) : foot, x = Math.round(cx - (b.x0 + b.x1) / 2 * z + S.dx), y = Math.round(ft - b.y1 * z + S.dy);
    g.save(); if (S.clip) { g.beginPath(); g.rect(0, 0, W, ft); g.clip(); } g.drawImage(im, x, y, w, h); if (S.white > 0) { g.globalAlpha = clamp(S.white); g.drawImage(whiteOf(im), x, y, w, h); } g.restore(); };
  const bar = (x, y, w, k) => { R(g, x - 1, y - 1, w + 2, 6, '#27254a'); R(g, x, y, w, 4, '#56607a'); const f = Math.round(w * clamp(k)); if (f > 0) { const c = k > 0.5 ? ['#58d080', '#a8f0b8'] : k > 0.2 ? ['#f0b828', '#ffe488'] : ['#f05848', '#ff9a90']; R(g, x, y, f, 4, c[0]); R(g, x, y, f, 1, c[1]); } };
  const stTag = (st, x, y) => { const t = STA[st]; if (!t) return; rbox(x, y, 28, 10, t[1]); text(g, t[0], x + 2, y - 1, '#ffffff'); };
  function hpBox(S, x, y) { const m = S.mon, mine = S.mine, w = 132, h = mine ? 40 : 28; x += Math.round((1 - S.boxK) * (mine ? 150 : -150));
    rbox(x, y + 2, w, h, 'rgba(16,26,64,.28)'); rbox(x, y, w, h, '#27356b'); rbox(x + 1, y + 1, w - 2, h - 2, '#f2d368'); rbox(x + 2, y + 2, w - 4, h - 4, '#fdf9ee');
    const lv = ((m.name.length + 4) * 8 > w - 8 ? 'N' : 'N.') + m.lv, pad = (m.name.length + lv.length) * 8 > w - 16 ? 4 : 7;   /* un nom très long (Primo-Kyogre) : le niveau perd son point */   /* un nom long (Méga-Latios) : on serre les marges */ text(g, m.name, x + pad, y + 3, '#303850'); if (m.shiny) star(x + pad + 2 + m.name.length * 8, y + 6, m.shiny === 2); text(g, lv, x + w - pad - lv.length * 8, y + 3, '#2c4a9a');
    rbox(x + 6, y + 15, 20, 10, '#3a4470'); text(g, 'P', x + 8, y + 14, '#ffd84a'); text(g, 'V', x + 16, y + 14, '#ffd84a'); bar(x + 30, y + 18, w - 40, S.hp / m.max); if (m.hp > 0) stTag(m.status, mine ? x + 7 : x + w - 32, mine ? y + 25 : y + h + 1);
    if (mine) { const t = Math.round(S.hp) + '/' + m.max; text(g, t, x + w - 8 - t.length * 8, y + 23, '#303850'); const a = m.lv ** 3, k = (m.exp - a) / ((m.lv + 1) ** 3 - a); R(g, x + 7, y + 35, w - 14, 2, '#b9c4dc'); R(g, x + 7, y + 35, Math.round((w - 14) * clamp(k)), 2, '#4a9bed'); } }
  const drawBall = b => { const x = Math.round(b.x + b.tilt * 5), y = Math.round(b.y); g.drawImage(b.ic, x - 8, y - 8); if (b.dark) { g.globalAlpha = 0.35; disc(g, x, y, 6, '#101a40'); g.globalAlpha = 1; } };
  function frame(title, right) { g.globalAlpha = 0.55; R(g, 0, 0, W, H, '#101a40'); g.globalAlpha = 1; const X = 34, Y = 6, w = 252, h = 168;
    rbox(X, Y, w, h, '#27356b'); rbox(X + 1, Y + 1, w - 2, h - 2, '#f2d368'); rbox(X + 2, Y + 2, w - 4, h - 4, '#fdf9ee'); R(g, X + 3, Y + 3, w - 6, 24, '#3f8fe8'); R(g, X + 3, Y + 3, w - 6, 1, '#8dcdfb'); R(g, X + 3, Y + 15, w - 6, 10, '#4a9bed'); R(g, X + 3, Y + 25, w - 6, 2, '#2c6fd0'); R(g, X + 3, Y + 27, w - 6, 1, '#f2d368');
    text(g, title, X + 10, Y + 8, '#ffffff', '#2456b0'); if (right) { const on = right.on, rw = right.t.length * 8 + 12, rx = X + w - 8 - rw; rbox(rx, Y + 7, rw, 16, on ? '#f8d038' : '#2456b0'); rbox(rx + 1, Y + 8, rw - 2, 14, on ? '#fff8dc' : '#3f8fe8'); text(g, right.t, rx + 6, Y + 9, on ? '#8a5a00' : '#ffffff'); hits.push([rx, Y + 7, rw, 16, right.i]); } }
  const row = (x, y, w, h, on) => { rbox(x, y, w, h, on ? '#c98a10' : '#9fc0ea'); rbox(x + 1, y + 1, w - 2, h - 2, on ? '#f8d038' : '#f6faff'); if (on) rbox(x + 2, y + 2, w - 4, h - 4, '#fff8dc'); };
  function drawParty(s) { frame(s.title, s.canBack ? { t: 'Retour', on: s.sel === team.length, i: team.length } : null);
    const d = s.drag && s.drag.on ? s.drag : null, ord = team.map((_, i) => i).filter(i => !d || i !== d.i).concat(d ? [d.i] : []);   // la ligne qu'on glisse est dessinée en dernier, par-dessus
    ord.forEach(i => { const m = team[i], y = !d ? 37 + i * 21 : i === d.i ? clamp(37 + i * 21 + d.dy, 33, 41 + (team.length - 1) * 21) : 37 + (i > d.i && i <= d.to ? i - 1 : i < d.i && i >= d.to ? i + 1 : i) * 21, on = s.sel === i || (d && d.i === i), ko = m.hp <= 0; if (d && d.i === i) { R(g, 42, y + 3, 240, 20, 'rgba(20,24,60,0.35)'); } row(40, y, 240, 20, on); if (B.cur === i && !B.solo) R(g, 41, y + 1, 3, 18, '#4a9bed'); if (B.solo && C.follow === m) { R(g, 41, y + 1, 3, 18, '#3fbf6a'); R(g, 222, y + 2, 5, 5, '#3fbf6a'); R(g, 223, y + 3, 3, 3, '#c8ffd8'); } const ic = m.shiny === 2 ? supIm(ico(m.dex), 'i' + m.dex) : ico(m.dex), up = on && Math.sin(time * 9) > 0 ? 1 : 0, fr = sprite(m.dex, false, m.shiny); g.globalAlpha = ko ? 0.45 : 1; if (ok(ic)) g.drawImage(ic, 44, y - 10 - up); else if (ic.complete && ok(fr)) g.drawImage(fr, 0, 0, fr.naturalWidth, fr.naturalHeight, 50, y - 4 - up, 28, 28); g.globalAlpha = 1;
      text(g, m.name, 86, y, ko ? '#8a8aa0' : '#303850'); if (m.shiny) star(88 + m.name.length * 8, y + 3, m.shiny === 2); const lv = 'N.' + m.lv; text(g, lv, 172, y, '#2c4a9a'); bar(88, y + 13, 86, m.hp / m.max); const t = ko ? 'K.O.' : m.hp + '/' + m.max; text(g, t, 274 - t.length * 8, y + 7, ko ? '#e8483c' : '#303850'); if (!ko) stTag(m.status, 180, y + 10); hits.push([40, y, 240, 20, i]); });
    for (let i = team.length; i < 6; i++) { const y = 37 + i * 21; rbox(40, y, 240, 20, '#dfe7f4'); rbox(41, y + 1, 238, 18, '#f3f6fb'); R(g, 150, y + 9, 20, 2, '#d3dcec'); }
    if (s.note) { rbox(40, 164 - 2, 240, 11, '#fff3c4'); text(g, s.note.slice(0, 29), 44, 160, '#8a5a00'); } else if (B.solo && team.length > 1) text(g, 'Glisse à la souris pour ranger.', 44, 160, '#9aa6c0'); }
  // liste à cinq lignes visibles qui défile (sac, boutique) : barre à droite, cliquable pour monter ou descendre
  function listRows(s, n, f) { const top = s.top = clamp(s.top | 0, Math.max(0, s.sel - 4), Math.max(0, Math.min(s.sel, n - 5)));
    for (let i = top; i < Math.min(n, top + 5); i++) { const y = 38 + (i - top) * 20, on = s.sel === i; row(40, y, 230, 19, on); hits.push([40, y, 230, 19, i]); f(i, y, on); }
    if (n > 5) { rbox(274, 38, 6, 99, '#c8d6ee'); const th = Math.max(14, Math.round(99 * 5 / n)), ty = 38 + Math.round((99 - th) * top / (n - 5)); rbox(274, ty, 6, th, '#4a7fd8'); if (top > 0) hits.push([270, 36, 12, 50, top - 1, 1]); if (top + 5 < n) hits.push([270, 88, 12, 50, top + 5, 1]); } }
  const notes = (L, warm) => { rbox(40, 142, 240, 28, warm ? '#fff3c4' : '#e0ebfa'); L.slice(0, 2).forEach((l, i) => text(g, l, 46, 143 + i * 12, warm ? '#8a5a00' : '#303850')); };
  function drawBag(s) { frame('Sac', null); const mo = C.money + ' ₽'; text(g, mo, 276 - mo.length * 8, 14, '#fff6c0', '#2456b0');
    listRows(s, bag.length + 1, (i, y, on) => { const it = bag[i]; if (!it) { text(g, 'Retour', 66, y + 3, on ? '#8a5a00' : '#303850'); return; }
      g.drawImage(it.ic, 46, y + 1); text(g, it.n, 68, y + 3, on ? '#8a5a00' : '#303850'); const q = it.tm ? 'CT' : 'x' + it.q; text(g, q, 262 - q.length * 8, y + 3, '#2c4a9a'); });
    const it = bag[s.sel]; notes(wrap(s.note || (it ? it.d : 'Fermer le sac.'), 28), !!s.note); }
  function drawShop(s) { frame(s.title, null); const mo = C.money + ' ₽'; text(g, mo, 276 - mo.length * 8, 14, '#fff6c0', '#2456b0');
    listRows(s, s.L.length + 1, (i, y, on) => { const id = s.L[i], it = ITEM[id]; if (!it) { text(g, 'Retour', 66, y + 3, on ? '#8a5a00' : '#303850'); return; }
      const own = it.tm && bag.some(b => b.id === id && b.q > 0), p = own ? 'acquise' : it.price + ' ₽'; g.drawImage(it.ic, 46, y + 1); text(g, it.n, 68, y + 3, own ? '#8a8aa0' : on ? '#8a5a00' : '#303850'); text(g, p, 264 - p.length * 8, y + 3, own ? '#8a8aa0' : C.money < it.price ? '#e8483c' : '#2c4a9a'); });
    const id = s.L[s.sel], it = ITEM[id], own = bag.find(b => b.id === id);
    notes(s.note ? wrap(s.note, 28) : it ? [wrap(it.d, 28)[0], it.tm ? 'CT réutilisable à volonté.' : 'Dans ton sac : x' + (own ? own.q : 0)] : ['Quitter la boutique.'], !!s.note); }

  function drawOpts(s) { frame('Options', null); const N = KEY_ACTS.length + 5;
    listRows(s, N, (i, y, on) => { let l, v = ''; if (i === 0) { l = 'Volume des sons'; v = OPT.sfx + ' %'; } else if (i === 1) { l = 'Volume de la musique'; v = OPT.music + ' %'; } else if (i === 2) { l = 'Vitesse du texte'; v = (TEXT_V.find(e => e[0] === OPT.text) || TEXT_V[1])[1]; } else if (i === N - 2) l = 'Touches par défaut'; else if (i === N - 1) l = 'Retour'; else { const a = KEY_ACTS[i - 3]; l = a[1]; v = B.capture && on ? '...' : keyName(KEYS.bind[a[0]]); }
      text(g, l, 46, y + 3, on ? '#8a5a00' : '#303850'); if (v) text(g, v, 264 - v.length * 8, y + 3, '#2c4a9a'); });
    notes(wrap(s.note || (s.sel < 3 ? 'Gauche ou droite : régler. Réglage partagé avec le monde 3D.' : s.sel < N - 2 ? 'Valide, puis appuie sur la touche voulue. Flèches et Entrée marchent toujours.' : s.sel === N - 2 ? 'Remet toutes les touches comme au début du jeu.' : 'Fermer les options.'), 28), !!s.note); }
  const pill = (ty, x, y) => { rbox(x, y, 66, 15, '#27254a'); rbox(x + 1, y + 1, 64, 13, TC[ty]); const pale = LIGHT.includes(ty); text(g, ty, x + ((66 - ty.length * 8) >> 1), y + 2, pale ? '#27254a' : '#ffffff', pale ? null : 'rgba(0,0,0,.4)'); };
  function drawForget(s) { frame('Oublier laquelle ?', null); const mv = s.mon.moves;
    for (let i = 0; i < 5; i++) { const y = 38 + i * 20, on = s.sel === i, v = mv[i]; row(40, y, 240, 19, on); hits.push([40, y, 240, 19, i]); if (!v) { text(g, 'Ne rien oublier', 46, y + 3, on ? '#8a5a00' : '#303850'); continue; }
      const d = MOVES[v.n], pw = d[2] ? 'P.' + d[2] : '-'; text(g, short(v.n), 46, y + 3, on ? '#8a5a00' : '#303850'); pill(d[0], 158, y + 2); text(g, pw, 274 - pw.length * 8, y + 3, '#2c4a9a'); }
    const d = MOVES[s.nw]; rbox(40, 142, 240, 28, '#fff3c4'); text(g, 'Nouvelle : ' + short(s.nw), 46, 143, '#8a5a00'); text(g, d[0] + (d[2] ? ' - puissance ' + d[2] : ' - effet'), 46, 155, '#8a5a00'); }
  const mball = (cx, cy) => { disc(g, cx, cy, 3, K); R(g, cx - 1, cy - 2, 3, 1, '#e8483c'); R(g, cx - 2, cy - 1, 5, 1, '#e8483c'); R(g, cx - 2, cy, 5, 1, K); R(g, cx - 2, cy + 1, 5, 1, '#ffffff'); R(g, cx - 1, cy + 2, 3, 1, '#dcdcec'); R(g, cx, cy, 1, 1, '#ffffff'); };
  const BACK = { t: 'Retour', on: false, i: -1 }, dexCount = () => { let seen = 0, got = 0; for (const d of dexIds()) { const st = dexState(d); if (st) seen++; if (st === 2) got++; } return [seen, got]; };
  function drawDex(s) { frame('Pokédex', BACK); const ids = s.ids, [seen, got] = dexCount();
    listRows(s, ids.length, (i, y, on) => { const d = ids[i], st = dexState(d); text(g, 'N.' + String(d).padStart(3, '0'), 46, y + 3, '#2c4a9a'); text(g, st ? spec(d)[0] : '- - - - -', 104, y + 3, st ? (on ? '#8a5a00' : '#303850') : '#9aa4bc'); if (st === 2) mball(258, y + 9); else if (st) text(g, 'vu', 246, y + 3, '#7a88a8'); });
    notes(s.note ? wrap(s.note, 28) : ['Vus : ' + seen + '   Attrapés : ' + got, 'Valide pour ouvrir la fiche.'], !!s.note); }
  const STAT_N = ['PV', 'Attaque', 'Défense', 'Att. Spé', 'Déf. Spé', 'Vitesse'];
  function drawDexInfo(p) { const d = spec(p.dex), got = p.st === 2, X = 124; frame('N.' + String(p.dex).padStart(3, '0') + ' ' + d[0], BACK);
    rbox(40, 36, 78, 102, '#9fc0ea'); rbox(41, 37, 76, 100, '#eef5ff'); hiSprite(sprite(p.dex, false, false), 43, 40, 72, 62); d[1].forEach((t, i) => pill(t, 46, 104 + i * 16));
    rbox(X - 3, 36, 160, 13, p.sel === 0 ? '#c8dcf8' : '#dfe9f8'); text(g, ['Forces', 'Attaques', 'CT compatibles'][p.page], X, 37, '#2c4a9a'); text(g, (p.page + 1) + '/3', 252, 37, '#7a88a8'); hits.push([X - 3, 36, 160, 13, 0]);
    if (!got) { text(g, 'Pas encore attrapé.', X, 60, '#303850'); text(g, 'Attrape-le pour', X, 80, '#7a88a8'); text(g, 'lire sa fiche.', X, 92, '#7a88a8'); }
    else if (p.page === 0) d[2].forEach((v, i) => { const y = 53 + i * 14, t = String(v); text(g, STAT_N[i], X, y, '#303850'); bar(X + 72, y + 3, 44, v / 150); text(g, t, 274 - t.length * 8, y, '#2c4a9a'); });
    else { const L = p.page === 1 ? p.mv : p.ct; if (!L.length) text(g, 'Aucune.', X, 56, '#7a88a8'); L.slice(p.off, p.off + 6).forEach((n, i) => text(g, n, X, 53 + i * 14, '#303850'));
      if (L.length > 6) { rbox(276, 53, 4, 82, '#c8d6ee'); const th = Math.max(10, Math.round(82 * 6 / L.length)); rbox(276, 53 + Math.round((82 - th) * p.off / (L.length - 6)), 4, th, '#4a7fd8'); } }
    notes(['Gauche / droite : autre page', got && p.page ? 'Haut / bas : faire défiler' : 'Échap : retour à la liste'], false); }
  function drawPc(s) { frame('Boîte PC', BACK);
    listRows(s, pc.length + 1, (i, y, on) => { if (!i) { text(g, 'Déposer un Pokémon', 46, y + 3, on ? '#8a5a00' : '#303850'); return; } const m = pc[i - 1], ic = m.shiny === 2 ? supIm(ico(m.dex), 'i' + m.dex) : ico(m.dex); if (ok(ic)) g.drawImage(ic, 44, y - 11); text(g, m.name, 86, y + 3, on ? '#8a5a00' : '#303850'); if (m.shiny) star(88 + m.name.length * 8, y + 6, m.shiny === 2); const lv = 'N.' + m.lv; text(g, lv, 262 - lv.length * 8, y + 3, '#2c4a9a'); });
    notes(s.note ? wrap(s.note, 28) : [pc.length ? 'Valide : voir sa fiche.' : 'La Boîte est vide.', 'Équipe ' + team.length + '/6   Boîte ' + pc.length], !!s.note); }
  function drawMap(s) { frame('Carte des Îles', BACK); const mp = C.mapShot && C.mapShot(); rbox(40, 36, 240, 104, '#27356b'); R(g, 41, 37, 238, 102, '#a9d8fb'); if (!mp) return;
    const VX = 42, VY = 38, VW = 236, VH = 100, SX = 16, SY = 64, SW = 1216, SH = 848, k = VW / SW, full = SH * k, pos = i => i ? [PLACES[i][1] * 16, PLACES[i][2] * 16] : mp.hero, here = pos(s.sel);
    const maxX = Math.max(0, (C.MW * 16 - 2 * SX) * k - VW), maxY = full - VH; s.view = { VX, VY, VW, VH, maxX, maxY, at: null };
    const goal = clamp((here[1] - SY) * k - VH / 2, 0, maxY); s.oy = s.hand ? clamp(s.oy, 0, maxY) : s.oy == null ? goal : s.oy + (goal - s.oy) * Math.min(1, DT * 7); const oy = s.hand || Math.abs(goal - s.oy) >= 0.5 ? s.oy : goal;
    const goalX = clamp((here[0] - SX) * k - VW / 2, 0, maxX); s.ox = s.hand ? clamp(s.ox, 0, maxX) : s.ox == null ? goalX : s.ox + (goalX - s.ox) * Math.min(1, DT * 7); const ox = s.hand || Math.abs(goalX - s.ox) >= 0.5 ? s.ox : goalX;
    g.imageSmoothingEnabled = true; g.drawImage(mp.img, SX + ox / k, SY + oy / k, SW, VH / k, VX, VY, VW, VH); g.imageSmoothingEnabled = false;
    const at = s.view.at = p => [Math.round(VX + (p[0] - SX) * k - ox), Math.round(VY + (p[1] - SY) * k - oy)], inV = q => q[1] > VY + 3 && q[1] < VY + VH - 3 && q[0] > VX + 3 && q[0] < VX + VW - 3;
    for (let i = 1; i < PLACES.length; i++) { const q = at(pos(i)); if (!inV(q)) continue; disc(g, q[0], q[1], 2, '#27254a'); disc(g, q[0], q[1], 1, i === s.sel ? '#ffd84a' : '#ffffff'); }
    const hq = at(mp.hero), big = Math.sin(time * 7) > 0; if (inV(hq)) { disc(g, hq[0], hq[1], big ? 4 : 3, '#27254a'); disc(g, hq[0], hq[1], big ? 3 : 2, '#e8483c'); P(g, hq[0] - 1, hq[1] - 1, '#ffffff'); }
    if (s.sel) { const q = at(here), r = 6 + (big ? 1 : 0); for (let a = 0; a < 16; a++) { const an = a / 16 * Math.PI * 2; P(g, q[0] + Math.round(Math.cos(an) * r), q[1] + Math.round(Math.sin(an) * r), a & 1 ? '#27254a' : '#ffd84a'); } }
    if (ox > 0.5) triH(VX + 3, VY + (VH >> 1) - 3, true); if (ox < maxX - 0.5) triH(VX + VW - 7, VY + (VH >> 1) - 3, false); if (oy > 0.5) tri2(VX + VW - 10, VY + 3, true); if (oy < full - VH - 0.5) tri2(VX + VW - 10, VY + VH - 8, false);
    rbox(40, 142, 240, 28, '#e0ebfa'); text(g, PLACES[s.sel][0], 46, 143, '#2c4a9a'); text(g, PLACES[s.sel][3], 46, 155, '#303850'); const nb = (s.sel + 1) + '/' + PLACES.length; text(g, nb, 274 - nb.length * 8, 143, '#7a88a8'); }
  const triH = (x, y, left) => { for (let j = 0; j < 4; j++) { const h = left ? j * 2 + 1 : 7 - j * 2; R(g, x + j, y + ((7 - h) >> 1), 1, h, '#27254a'); } };
  const tri2 = (x, y, up) => { for (let j = 0; j < 4; j++) { const w = up ? j * 2 + 1 : 7 - j * 2; R(g, x + ((7 - w) >> 1), y + j, w, 1, '#27254a'); } };
  function drawCard() { frame('Carte de dresseur', BACK); const F = C.flags, [seen, got] = dexCount(), sh = team.concat(pc).filter(m => m.shiny).length;
    rbox(40, 36, 240, 102, '#27356b'); rbox(41, 37, 238, 100, '#4a9bed'); R(g, 42, 38, 236, 13, '#2c6fd0'); R(g, 42, 51, 236, 1, '#8dcdfb'); text(g, 'ÎLES CÉLESTES', 48, 39, '#ffffff', '#16306e');
    rbox(46, 56, 58, 76, '#ffffff'); rbox(47, 57, 56, 74, '#dff0ff'); const hf = C.heroF && C.heroF[0][0]; if (hf) g.drawImage(hf, 0, 0, hf.width, hf.height, 75 - Math.round(hf.width * 1.5), 94 - Math.round(hf.height * 1.5), hf.width * 3, hf.height * 3);
    [['Argent', C.money + ' ₽'], ['Badges', (F.badge ? 1 : 0) + (F.badge2 ? 1 : 0) + (F.badge3 ? 1 : 0) + ' / 8'], ['Dresseurs', String(Object.keys(F.t).length)], ['Pokédex', got + ' sur ' + seen + ' vus'], ['Chromatiques', String(sh)]].forEach(([a, b], i) => { const y = 57 + i * 15; text(g, a, 112, y, '#e6f4ff', '#2456b0'); text(g, b, 274 - b.length * 8, y, '#ffffff', '#2456b0'); });
    const BY = 77, BX = i => 174 + i * 15;   /* sur la ligne « Badges », du premier au dernier gagné */
    if (F.badge) { const x = BX(0); disc(g, x, BY, 6, '#27254a'); disc(g, x, BY, 5, '#f2b838'); disc(g, x, BY, 3, '#ffe07a'); P(g, x - 2, BY - 2, '#ffffff'); }
    if (F.badge2) { const x = BX(1); disc(g, x, BY, 6, '#27254a'); disc(g, x, BY, 5, '#ffd84a'); [[2, 2], [1, 2], [0, 4], [2, 2], [1, 2], [0, 1]].forEach(([a, w], j) => R(g, x - 2 + a, BY - 3 + j, w, 1, '#27254a')); }
    if (F.badge3) { const x = BX(2); disc(g, x, BY, 6, '#27254a'); disc(g, x, BY, 5, '#3f86d8'); disc(g, x, BY - 1, 3, '#6ab4f8'); [[2, 1], [2, 1], [1, 3], [0, 5], [0, 5], [1, 3]].forEach(([a, w], j) => R(g, x - 2 + a, BY - 3 + j, w, 1, '#ffffff')); }
    notes(F.badge3 ? ['Souvenir, Déclic et Reflet !', 'Prochain défi : Kinku.'] : F.badge2 ? ['Badges Souvenir et Déclic !', 'Prochain défi : Toji.'] : F.badge ? ['Badge Souvenir obtenu !', 'Max a retrouvé un souvenir.'] : ['Aucun badge pour l\'instant.', 'Max attend dans son Arène.'], false); }
  /* le rectangle vraiment dessiné d'une image (sans le vide transparent autour), calculé une fois par image */
  const TRIM = new WeakMap(), trim = im => { let r = TRIM.get(im); if (r) return r; const W_ = im.naturalWidth || im.width, H_ = im.naturalHeight || im.height; r = [0, 0, W_, H_]; try { const c = document.createElement('canvas'); c.width = W_; c.height = H_; const x = c.getContext('2d'); x.drawImage(im, 0, 0); const d = x.getImageData(0, 0, W_, H_).data; let x0 = W_, y0 = H_, x1 = -1, y1 = -1; for (let y = 0; y < H_; y++) for (let i = 0; i < W_; i++) if (d[(y * W_ + i) * 4 + 3] > 20) { if (i < x0) x0 = i; if (i > x1) x1 = i; if (y < y0) y0 = y; if (y > y1) y1 = y; } if (x1 >= x0) r = [x0, y0, x1 - x0 + 1, y1 - y0 + 1]; } catch (e) { } TRIM.set(im, r); return r; };
  function drawFiche(s) { const m = s.m, d = spec(m.dex), X = 126, sh = m.shiny; frame(m.name, BACK);
    rbox(40, 36, 80, 84, sh === 2 ? '#b8141f' : sh ? '#d89818' : '#9fc0ea'); rbox(41, 37, 78, 82, sh === 2 ? '#e6f0ff' : sh ? '#fff6d8' : '#eef5ff'); R(g, 42, 100, 76, 18, sh === 2 ? '#cfe0fa' : sh ? '#f6e6b0' : '#dbe8f8');
    if (sh) { star(44, 40, sh === 2); star(110, 106, sh === 2); }
    hiSprite(sprite(m.dex, false, sh), 42, 37, 76, 78, Math.sin(time * 3) > 0.6 ? 1 : 0);   // le Pokémon remplit son cadre (le vide autour du dessin est retiré)
    d[1].forEach((t, i) => pill(t, 47, 123 + i * 16 - (d[1].length > 1 ? 2 : 0)));
    rbox(X - 2, 36, 156, 14, '#3f8fe8'); text(g, PAGES[s.page], X + 2, 37, '#ffffff', '#2456b0'); const pn = (s.page + 1) + '/' + PAGES.length; text(g, pn, 276 - pn.length * 8, 37, '#dceeff'); hits.push([X - 2, 36, 156, 14, 100 + (s.page + 1) % PAGES.length, 1]);
    const tx = (t, y, col = '#303850') => { if (!(s.note && y > 108)) text(g, t, X, y, col); }, lines = (t, y, n) => wrap(t, 19).slice(0, n).forEach((l, i) => tx(l, y + i * 12));
    if (s.page === 0) { tx('N.' + String(m.dex).padStart(3, '0') + ' ' + d[0], 54, '#2c4a9a'); tx('Niveau ' + m.lv, 67); const nx = (m.lv + 1) ** 3, b0 = m.lv ** 3; tx('Exp.', 81, '#7a88a8'); bar(X + 40, 84, 110, m.lv >= 100 ? 1 : (m.exp - b0) / (nx - b0)); tx(m.lv >= 100 ? 'Niveau maximum !' : 'Encore ' + (nx - m.exp) + ' pts', 93, '#7a88a8');
      tx(sh === 2 ? 'SUPER chromatique !' : sh ? 'Chromatique !' : 'Couleurs normales', 108, sh === 2 ? '#c8202c' : sh ? '#b07800' : '#7a88a8'); tx('PV ' + m.hp + '/' + m.max, 122); tx(s.from === 'pc' ? 'Dans la Boîte PC' : C.follow === m ? 'Te suit dehors' : 'Dans sa Ball', 135, '#2c4a9a'); }
    else if (s.page === 1) { const a = ab(m), L = talents(m.dex), hid = a && hiddenT(m.dex, a); tx(tname(a), 54, '#2c4a9a'); if (hid) tx('(talent caché)', 66, '#b07800'); lines(AB[a] || "Pas encore d'effet en combat dans les Îles Célestes.", hid ? 80 : 68, 4); const o = L.filter(t => t !== a); if (o.length) { tx('Autres talents :', 118, '#7a88a8'); tx(o.map(tname).join(', ').slice(0, 19), 130); } }
    else if (s.page === 2) { const it = m.item && ITEM[m.item]; if (it) { g.drawImage(it.ic, X, 52); text(g, it.n, X + 20, 54, '#2c4a9a'); lines(it.hd || it.d, 72, 5); } else { tx('Il ne tient rien.', 54, '#7a88a8'); lines('Bouton Objet : donne-lui un objet de ton sac.', 72, 3); } }
    else if (s.page === 3) { const sup = sh === 2, vc = sup ? '#c8202c' : '#2c4a9a', pv = m.hp + '/' + m.max;
      R(g, X - 2, 51, 156, 21, '#f6faff'); text(g, 'PV', X, 52, '#303850'); if (sup) { star(X + 22, 52, true); text(g, 'x1,5', X + 34, 52, '#c8202c'); } text(g, pv, 278 - pv.length * 8, 52, vc);
      R(g, X + 2, 63, 148, 6, '#27254a'); R(g, X + 3, 64, 146, 4, '#3a4058'); const r = m.hp / m.max, bw = Math.round(146 * r); R(g, X + 3, 64, bw, 4, r > 0.5 ? '#58d070' : r > 0.2 ? '#f8c038' : '#f05040'); R(g, X + 3, 64, bw, 1, r > 0.5 ? '#a8f0b8' : r > 0.2 ? '#ffe890' : '#ffa090');
      [['Attaque', m.atk], ['Défense', m.def], ['Atq. Spé.', m.spa], ['Déf. Spé.', m.spd], ['Vitesse', m.spe]].forEach(([l, v], i) => { const y = 73 + i * 12, t = String(v); R(g, X - 2, y, 156, 12, i % 2 ? '#f6faff' : '#e3edfa'); text(g, l, X, y + 1, '#303850'); text(g, t, 278 - t.length * 8, y + 1, vc); });
      R(g, X - 2, 135, 156, 15, '#3f8fe8'); text(g, 'Talent', X, 136, '#dceeff'); text(g, tname(ab(m)).slice(0, 12), X + 52, 136, '#ffffff', '#2456b0'); }
    else m.moves.forEach((v, i) => { const mv = MOVES[v.n], y = 54 + i * 23, pp = v.pp + '/' + mv[4]; tx(v.n, y); R(g, X, y + 13, 5, 5, TC[mv[0]]); text(g, mv[0], X + 8, y + 10, '#5a6480'); text(g, pp, 278 - pp.length * 8, y + 10, '#2c4a9a'); });
    const acts = [s.from === 'pc' ? 'Prendre' : C.follow === m ? 'Rentrer' : 'Suivre', 'Talent', 'Objet', 'Retour'];
    acts.forEach((t, i) => { const x = 40 + i * 61, on = s.sel === i; rbox(x, 153, 57, 16, on ? '#c98a10' : '#9fc0ea'); rbox(x + 1, 154, 55, 14, on ? '#f8d038' : '#f6faff'); text(g, t, x + ((57 - t.length * 8) >> 1), 155, on ? '#8a5a00' : '#303850'); hits.push([x, 153, 57, 16, i]); });
    if (s.note) { const L = wrap(s.note, 28).slice(0, 2); rbox(40, 124, 240, 27, '#27254a'); rbox(41, 125, 238, 25, '#fff3c4'); L.forEach((l, i) => text(g, l, 46, 126 + i * 12, '#8a5a00')); } }
  function drawHold(s) { const m = s.m, items = bag.filter(it => it.hold && it.q > 0), n = items.length + 2; frame('Objet de ' + m.name, null);
    listRows(s, n, (i, y, on) => { const c = on ? '#8a5a00' : '#303850'; if (i === items.length) { text(g, m.item ? "Reprendre l'objet" : 'Ne rien tenir', 46, y + 3, c); return; } if (i === n - 1) { text(g, 'Retour', 46, y + 3, c); return; } const it = items[i]; g.drawImage(it.ic, 46, y + 1); text(g, it.n, 68, y + 3, c); const q = 'x' + it.q; text(g, q, 262 - q.length * 8, y + 3, '#2c4a9a'); });
    const it = items[s.sel], cur = m.item && ITEM[m.item]; notes(s.note ? wrap(s.note, 28) : it ? wrap(it.hd || it.d, 28) : [cur ? 'Il tient : ' + cur.n : 'Il ne tient rien.', items.length ? '' : 'Marius vend des objets à tenir.'], !!s.note); }
  function drawGift(s) { frame('Le cadeau de Max', null); const L = s.L;
    L.forEach((d, i) => { const x = 42 + i * 80, on = s.sel === i, D = spec(d); row(x, 38, 76, 100, on); hiSprite(sprite(on && s.ok === i ? MEGA[d].spr : d, false, false), x + 8, 40, 60, 52); text(g, D[0], x + ((76 - D[0].length * 8) >> 1), 94, on ? '#8a5a00' : '#303850'); D[1].forEach((t, j) => pill(t, x + 5, 107 + j * 15)); hits.push([x, 38, 76, 100, i]); });
    const d = L[s.sel]; notes(s.ok === s.sel ? ['Il devient ' + MEGA[d].n + ' !', "Valide encore pour l'avoir."] : ['Lequel te suivra ? Un seul !', 'Sa gemme : ' + MEGA[d].gem + '.'], s.ok === s.sel); }
  const drawScreen = s => (s.kind === 'gift' ? drawGift : s.kind === 'fiche' ? drawFiche : s.kind === 'hold' ? drawHold : s.kind === 'dex' ? drawDex : s.kind === 'dexinfo' ? drawDexInfo : s.kind === 'pc' ? drawPc : s.kind === 'map' ? drawMap : s.kind === 'card' ? drawCard : s.kind === 'bag' ? drawBag : s.kind === 'shop' ? drawShop : s.kind === 'opts' ? drawOpts : s.kind === 'forget' ? drawForget : drawParty)(s);
  const HI = C.hi = [];   // images à poser par-dessus, à la pleine résolution de l'écran (jeu.js, present)
  const hiSprite = (im, x, y, w, h, up) => { if (!ok(im)) return; const [bx, by, bw, bh] = trim(im), k = Math.min(w / bw, h / bh), dw = bw * k, dh = bh * k; HI.push([im, bx, by, bw, bh, x + (w - dw) / 2, y + h - dh - (up || 0), dw, dh]); };
  function draw() { hits = []; HI.length = 0; if (!B) return; if (B.solo) { if (B.screen) drawScreen(B.screen); return; }
    const sx = B.shake > 0 ? Math.round(Math.sin(time * 70) * 2) : 0; g.save(); g.translate(sx, 0);
    g.drawImage(bgNow(), 0, 0); const fx_ = Math.round(lerp(-90, FOE.cx, B.slide)), mx = Math.round(lerp(420, ME.cx, B.slide));
    plat(fx_, FOE.foot - 6, 56, 11); g.save(); g.translate(fx_ - FOE.cx, 0); drawSpr(B.foe); g.restore();
    { const sp = B.T && B.T.spr; if (B.tr && B.tr.on && sp && ok(sp.im)) g.drawImage(sp.im, sp.sx, sp.sy, 64, 64, Math.round(fx_ - 32 + B.tr.x), FOE.foot - 58, 64, 64); }   // le dresseur adverse, de face
    plat(mx, 127, 62, 12); if (B.heroShow) { const hf = heroFrames(); if (hf) g.drawImage(hf[B.heroF | 0], Math.round(mx - 35 + B.heroX), 53); } if (B.me.mon) drawSpr(B.me);
    if (B.ball) drawBall(B.ball);
    for (const p of fx) { g.globalAlpha = clamp(p.life * 5); if (p.star) { const x = Math.round(p.x), y = Math.round(p.y); R(g, x - 2, y, 5, 1, p.col); R(g, x, y - 2, 1, 5, p.col); P(g, x, y, '#ffffff'); } else R(g, p.x, p.y, p.s, p.s, p.col); } g.globalAlpha = 1;
    if (B.rain) { g.globalAlpha = 0.6; for (let i = 0; i < 44; i++) { const y = ((hsh(i, 1, 430) * 150 + time * (170 + hsh(i, 2, 431) * 90)) % 150) - 8, x = Math.round((((hsh(i, 3, 432) * 380 - y * 0.35) % 380) + 380) % 380 - 30); R(g, x, Math.round(y), 1, 3, '#cfeaff'); P(g, x - 1, Math.round(y) + 3, '#cfeaff'); } g.globalAlpha = 1; }   // la pluie
    if (B.flash > 0) { g.globalAlpha = 0.5; R(g, 0, 0, W, 136, '#ffffff'); g.globalAlpha = 1; }
    g.restore();
    if (B.foes) partyBalls(13, 40, B.foes);
    if (B.foe.boxK > 0) hpBox(B.foe, 8, 8); if (B.me.mon && B.me.boxK > 0) hpBox(B.me, 180, 90);
    R(g, 0, 134, W, 46, '#27356b'); box(g, 4, 136, 312, 42); const m = B.msg;
    if (m && !(B.menu && B.menu.kind === 'moves')) { let left = Math.floor(m.n); m.lines.forEach((l, i) => { if (left <= 0) return; text(g, l.slice(0, left), 12, 141 + i * 14, '#303850', '#c8d4e8'); left -= l.length; }); if (m.arrow && Math.sin(time * 8) > 0) for (let j = 0; j < 4; j++) R(g, 298 + j, 166 + j, 7 - j * 2, 1, '#e8483c'); }
    const mn = B.menu;
    if (mn && mn.kind === 'act') { box(g, 172, 136, 144, 42); ['Attaque', 'Sac', 'Pokémon', 'Fuite'].forEach((s, i) => { const x = 190 + (i & 1) * 72, y = 141 + (i >> 1) * 14; if (mn.sel === i) tri(x - 9, y + 3); text(g, s, x, y, '#303850', '#c8d4e8'); hits.push([x - 12, y, 70, 14, i]); }); }
    if (mn && mn.kind === 'yn') { box(g, 244, 136, 72, 42); ['Oui', 'Non'].forEach((s, i) => { const x = 266, y = 141 + i * 14; if (mn.sel === i) tri(x - 9, y + 3); text(g, s, x, y, '#303850', '#c8d4e8'); hits.push([x - 12, y, 56, 14, i]); }); }
    if (mn && mn.kind === 'moves') { const mv = B.me.mon.moves; box(g, 4, 136, 236, 42); box(g, 242, 136, 74, 42);
      rbox(246, 164, 66, 10, '#9fc0ea'); rbox(247, 165, 64, 8, '#f6faff'); for (let j = 0; j < 3; j++) R(g, 252 - j, 167 + j, 1, 5 - j * 2, '#e8483c'); text(g, 'Retour', 257, 163, '#2c4a9a'); hits.push([244, 163, 70, 13, -1]);
      mv.forEach((v, i) => { const x = 18 + (i & 1) * 114, y = 141 + (i >> 1) * 14; if (mn.sel === i) tri(x - 9, y + 3); text(g, short(v.n), x, y, v.pp > 0 ? '#303850' : '#a0a0b8', '#c8d4e8'); hits.push([x - 12, y, 112, 14, i]); });
      if (mn.mega) { const on = !!B.megaGo, hot = mn.sel === 4, RB = ['#ff5a6a', '#ffb040', '#ffe860', '#6fe08a', '#5ac8ff', '#b07cff']; rbox(4, 118, 92, 17, hot ? '#f8d038' : '#27254a'); rbox(5, 119, 90, 15, '#27356b');
        if (on) for (let p = 0; p < 88; p++) R(g, 6 + p, 120, 1, 13, RB[(((p + time * 40) / 15) | 0) % 6]); else rbox(6, 120, 88, 13, hot ? '#4a66c0' : '#34448a'); g.drawImage(megaIcon, 8, 119); text(g, on ? 'MÉGA !' : 'MÉGA', 28, 121, '#ffffff', on ? '#27254a' : '#1c2450'); if (hot) tri(84, 123, '#ffffff'); hits.push([4, 118, 92, 17, 4]); }
      const v = mv[Math.min(mn.sel, mv.length - 1)], ty = MOVES[v.n][0]; pill(ty, 246, 137); const pp = 'PP ' + v.pp + '/' + MOVES[v.n][4]; text(g, pp, 247, 152, v.pp > 0 ? '#303850' : '#e8483c'); }
    if (B.screen) drawScreen(B.screen); }

  function update(dt, act) { DT = dt; time += dt; IN.act = act || IN.click; IN.click = false;
    for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.x += p.vx * dt; p.y += p.vy * dt; if ((p.life -= dt) <= 0) fx.splice(i, 1); } if (B) { if (B.shake > 0) B.shake -= dt; if (B.flash > 0) B.flash -= dt; }
    if (script) { const r = script.next(); if (r.done) { for (const m of team.concat(pc)) { megaOff(m); m.busted = 0; } const cb = onEnd; script = null; B = null; onEnd = null; fx.length = 0; if (C.music) C.music.battle(null); cb && cb(r.value); } }
    IN.act = IN.back = false; IN.dir = null; }
  const begin = (gen, state, cb) => { B = state; onEnd = cb; IN.act = IN.back = IN.click = false; IN.dir = null; script = gen; script.next(); };
  return { team, bag, pc, heal, sprite, update, draw, get active() { return !!script; }, get full() { return !!B && !B.solo; }, get state() { return B; }, get choosing() { return !!(B && (B.screen || B.menu)); },
    options(cb) { begin(optScreen(), { solo: true, cur: -1 }, cb); }, dex(cb) { begin(dexScreen(), { solo: true, cur: -1 }, cb); }, pcBox(cb) { begin(pcScreen(), { solo: true, cur: -1 }, cb); }, map(cb) { begin(mapScreen(), { solo: true, cur: -1 }, cb); }, card(cb) { begin(pageScreen('card'), { solo: true, cur: -1 }, cb); },
    wheel(d) { if (B && B.screen && !B.capture) IN.dir = d; },   // la molette fait défiler les listes (boutique, sac, options, Pokédex, Boîte)
    get capturing() { return !!(B && B.capture); }, key(code) { IN.key = code; },
    hover(bx, by) { const m = B && !B.capture && (B.screen || B.menu); if (m) for (const [x, y, w, h, i, only] of hits) if (i >= 0 && !only && bx >= x && bx < x + w && by >= y && by < y + h) m.sel = i; },
    start(dex, cb, shiny) { if (C.music) C.music.battle('sauvage'); begin(battle(dex, shiny === 2 ? 2 : !!shiny), { cur: 0 }, cb); }, trainer(T, cb) { if (C.music) C.music.battle(T.music || 'dresseur'); begin(battle(0, false, T), { cur: 0 }, cb); },
    boss(b, cb) { if (C.music) C.music.battle(b.music || 'sauvage'); begin(battle(0, false, null, b), { cur: 0 }, cb); }, gift(L, cb) { begin(giftScreen(L), { solo: true, cur: -1 }, cb); }, megaOf: m => m.mega ? MEGA[m.dex] : null, shop(kind, cb) { begin(shopScreen(kind), { solo: true, cur: -1 }, cb); }, give, preload(dex, shiny) { sprite(dex, false, shiny); sprite(dex, true, shiny); }, open(kind, cb) { begin(kind === 'bag' ? soloBag() : soloTeam(), { solo: true, cur: -1 }, cb); },
    dir(d) { IN.dir = d; }, back() { IN.back = true; },
    // glisser une ligne de l'écran Équipe (hors combat) : on appuie, on déplace, on lâche ; un simple clic valide comme avant
    press(bx, by) { const s = B && B.solo && !B.capture && B.screen; if (s && s.kind === 'map' && s.view) { const v = s.view; if (bx < v.VX || bx >= v.VX + v.VW || by < v.VY || by >= v.VY + v.VH) return false; s.pan = { x: bx, y: by, ox: s.ox, oy: s.oy, on: false }; return true; }
      if (!s || s.kind !== 'party') return false; for (let i = 0; i < team.length; i++) { const y = 37 + i * 21; if (bx >= 40 && bx < 280 && by >= y && by < y + 20) { s.drag = { i, to: i, y0: by, dy: 0, on: false }; s.sel = i; s.note = null; return true; } } return false; },
    dragMove(bx, by) { const s = B && B.screen, p = s && s.pan; if (p) { const dx = bx - p.x, dy = by - p.y; if (!p.on && Math.hypot(dx, dy) > 2) { p.on = true; s.hand = true; } if (p.on) { s.ox = clamp(p.ox - dx, 0, s.view.maxX); s.oy = clamp(p.oy - dy, 0, s.view.maxY); } return true; }
      const d = s && s.drag; if (!d) return false; d.dy = by - d.y0; if (!d.on && Math.abs(d.dy) > 3 && team.length > 1) { d.on = true; sfx('sel'); }
      if (d.on) { const cy = 47 + d.i * 21 + d.dy; let to = 0; for (let k = 0; k < team.length; k++) if (k !== d.i && 47 + k * 21 < cy) to++; if (to !== d.to) { d.to = to; sfx('tick'); } } return true; },
    release() { const s = B && B.screen, p = s && s.pan; if (p) { s.pan = null; if (!p.on && s.view && s.view.at) { let best = -1, bd = 7; for (let i = 1; i < PLACES.length; i++) { const q = s.view.at([PLACES[i][1] * 16, PLACES[i][2] * 16]), dd = Math.hypot(q[0] - p.x, q[1] - p.y); if (dd < bd) { bd = dd; best = i; } } if (best > 0 && best !== s.sel) { s.sel = best; sfx('tick'); } } return true; }
      const d = s && s.drag; if (!d) return false; s.drag = null; if (!d.on) { s.sel = d.i; IN.click = true; return true; }
      if (d.to !== d.i) { const [m] = team.splice(d.i, 1); team.splice(d.to, 0, m); s.sel = d.to; sfx('pop'); s.note = d.to === 0 ? m.name + ' passe en tête !' : m.name + ' : place ' + (d.to + 1) + '.'; if (C.onOrder) C.onOrder(); } return true; },
    click(bx, by) { if (B && B.capture) return true; if (this.press(bx, by)) return true; const m = B && (B.screen || B.menu); if (m) for (const [x, y, w, h, i, only] of hits) if (bx >= x && bx < x + w && by >= y && by < y + h) { if (i < 0) { IN.back = true; return true; } m.sel = i; m.note = null; if (!only) IN.click = true; return true; } if (m && m.back && B.screen && (bx < 34 || bx > 286 || by < 6 || by > 174)) { IN.back = true; return true; } return false; } };
};
