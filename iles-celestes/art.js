// Les Îles Célestes — décors, héros et Centre Pokémon dessinés en pixels par ce code ; les habitants viennent des planches pnj/foret.png et pnj/eau.png
// (fournies par le créateur du jeu). Résolution intérieure 320×180, cases de 16 pixels, comme sur une console d'autrefois.
'use strict';
const C = window.C = { W: 320, H: 180, TS: 16, MW: 80, MH: 74, OH: 58 };   // OH : hauteur du monde extérieur ; en dessous, loin, la salle du Centre Pokémon
(() => {
  const { MW, MH } = C;
  const mk = C.mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); x.imageSmoothingEnabled = false; return [c, x]; };
  const hash = C.hash = (x, y, s = 0) => { let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const R = C.R = (c, x, y, w, h, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  const P = C.P = (c, x, y, col) => { c.fillStyle = col; c.fillRect(Math.round(x), Math.round(y), 1, 1); };
  const ell = C.ell = (c, cx, cy, rx, ry, col) => { c.fillStyle = col; for (let y = -ry; y <= ry; y++) { const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))) + 0.4); c.fillRect(Math.round(cx) - w, Math.round(cy) + y, w * 2 + 1, 1); } };
  const disc = C.disc = (c, cx, cy, r, col) => ell(c, cx, cy, r, r, col);
  const K = '#27254a';
  /** entoure une image d'un trait sombre d'un pixel (le dessin gagne 1 pixel de chaque côté) */
  const outline = C.outline = (src, col = K) => { const [o, x] = mk(src.width + 2, src.height + 2); for (const [dx, dy] of [[0, 1], [2, 1], [1, 0], [1, 2]]) x.drawImage(src, dx, dy); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, o.width, o.height); x.globalCompositeOperation = 'source-over'; x.drawImage(src, 1, 1); return o; };
  const sprite = (rows, pal, w = 16) => { const [c, x] = mk(w, rows.length); rows.forEach((r, j) => { if (r.length !== w) console.error('sprite : ligne de ' + r.length + ' au lieu de ' + w, r); for (let i = 0; i < w; i++) { const p = pal[r[i]]; if (p) P(x, i, j, p); } }); return c; };
  const flip = C.flip = c => { const [o, x] = mk(c.width, c.height); x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(c, 0, 0); return o; };

  /* ===================== personnages (16 × 21) ===================== */
  const HEAD_N = ['....kkkkkkkk....', '...kHHJJJJHHk...', '..kHHJJJJJJHHk..', '..kHHHHHHHHHHk..', '.kHHHHHHHHHHHHk.', '.kHHsHHssHHsHHk.', '.kHssssssssssHk.', '.kHsessssssesHk.', '.kHsessssssesHk.', '..kssssddssssk..', '...kssssssssk...', '....kkkkkkkk....'];
  const B_N = ['...kwwwwwwwwk...', '..kwwwwyywwwwk..', '..kgwwwwwwwwgk..', '..kswyyyyyywsk..', '...kwwwwwwwwk...', '...kwwwwwwwwk...', '..kwwwwwwwwwwk..', '..kgwwwwwwwwgk..', '...kkkkkkkkkk...'];
  const body = (head, b, pal) => { const [c, x] = mk(16, 21); x.drawImage(sprite(head, pal), 0, 0); x.drawImage(sprite(b, pal), 0, 12); return c; };
  // le héros : tiré du modèle voxel « Trainer Red - Pokémon (3D Sprite) » de MatiasH290 (Sketchfab, licence CC-BY-4.0), regardé de face, de dos et de profil ;
  // sa casquette est recolorée comme celle du héros du monde 3D (lettres majuscules), et les pas de la marche sont ajoutés ici
  const PAL_RED = {a: '#f86848',b: '#c03838',c: '#e8e8f8',d: '#682828',e: '#b0b0d0',f: '#1c1a34',g: '#383878',h: '#a87840',i: '#784040',j: '#d89070',k: '#f8c090',l: '#70a0c0',m: '#b89838',n: '#f8d858',A: '#5a5a76',B: '#34344e',C: '#f8d038',D: '#1e1d36',E: '#c98a10'};
  const R_F0 = ['...AAAAAAAA...', '..BAAAAAAAAB..', '.BBAAAAAAAABB.', '.BBBAAAAAABBB.', '.BBBBBCCBBBBB.', '.DDEBEBBEBEDD.', '.ffgCCCCCCgff.', '.hijggggggjih.', '.jjjkfkkfkjjj.', '..ijjikkijji..', '.fgfijjjjifgf.', 'kkggbffffbggkk', 'jjjgbbeebbgjjj', '..ffbaccabff..', '..glgffffglg..', '..ffllffllff..', '..fggf..fggf..', '...ff....ff...'];
  const R_F1 = ['...AAAAAAAA...', '..BAAAAAAAAB..', '.BBAAAAAAAABB.', '.BBBAAAAAABBB.', '.BBBBBCCBBBBB.', '.DDEBEBBEBEDD.', '.ffgCCCCCCgff.', '.hijggggggjih.', '.jjjkfkkfkjjj.', '..ijjikkijji..', '.fgfijjjjifgf.', 'kkggbffffbggkk', 'jjjgbbeebbgjjj', '..ffbaccabff..', '..glgffffglg..', '..fggfffllff..', '...ff...fggf..', '.........ff...'];
  const R_B0 = ['...AAAAAAAA...', '..BAAAAAAAAB..', '.BBAAAAAAAABB.', '.BBBBBBBBBBBB.', '.BBBBBBBBBBBB.', '.DDDBBffBBDDD.', '.iiiDDDDDDiii.', '.iiiihiihiiii.', '.jiiiiiiiiiij.', '..iiiiiiiiii..', '.fgimbbbbmigf.', 'kfgbmnnnnmbgfk', 'jjfbinnnnibfjj', '..fbmnnnnmbf..', '..glmmmmmmlg..', '..fflmiimlff..', '..fggf..fggf..', '...ff....ff...'];
  const R_B1 = ['...AAAAAAAA...', '..BAAAAAAAAB..', '.BBAAAAAAAABB.', '.BBBBBBBBBBBB.', '.BBBBBBBBBBBB.', '.DDDBBffBBDDD.', '.iiiDDDDDDiii.', '.iiiihiihiiii.', '.jiiiiiiiiiij.', '..iiiiiiiiii..', '.fgimbbbbmigf.', 'kfgbmnnnnmbgfk', 'jjfbinnnnibfjj', '..fbmnnnnmbf..', '..glmmmmmmlg..', '..fggfiimlff..', '...ff...fggf..', '.........ff...'];
  const R_S0 = ['...AAAAAAA....', '..BAAAAAAAA...', '.BBAAAAAAAAA..', '.BBBAAAAAAAB..', '.BBBBBBBBCCB..', '.DDDDBBBBEEDD.', '.iiiDDDgCCCCCC', '.iiiihjjjkgg..', '.iiiijjkkfkk..', '..iiijjkkkkj..', '..fiijjjjjf...', '.nmfggbbbbf...', 'nnmfgkkbbbaf..', 'nmmfbjjbbbaf..', '.mmfglllllf...', '...fllffllf...', '...fggffggf...', '....ff..ff....'];
  const R_S1 = ['...AAAAAAA....', '..BAAAAAAAA...', '.BBAAAAAAAAA..', '.BBBAAAAAAAB..', '.BBBBBBBBCCB..', '.DDDDBBBBEEDD.', '.iiiDDDgCCCCCC', '.iiiihjjjkgg..', '.iiiijjkkfkk..', '..iiijjkkkkj..', '..fiijjjjjf...', '.nmfggbbbbf...', 'nnmfbggkkbaf..', 'nmmfbbbjjbaf..', '.mmfglllllf...', '..fllf.flllf..', '.fggf...fggf..', '..ff.....ff...'];
  const R_S2 = ['...AAAAAAA....', '..BAAAAAAAA...', '.BBAAAAAAAAA..', '.BBBAAAAAAAB..', '.BBBBBBBBCCB..', '.DDDDBBBBEEDD.', '.iiiDDDgCCCCCC', '.iiiihjjjkgg..', '.iiiijjkkfkk..', '..iiijjkkkkj..', '..fiijjjjjf...', '.nmfggbbbbf...', 'nnmfkkgbbbaf..', 'nmmfjjbbbbaf..', '.mmfglllllf...', '....fllllf....', '....fggggf....', '.....ffff.....'];
  const red = rows => { const [c, x] = mk(16, 21); x.drawImage(sprite(rows, PAL_RED, 14), 1, 3); return c; };
  const [F0, F1, B0, B1, S0, S1, S2] = [R_F0, R_F1, R_B0, R_B1, R_S0, R_S1, R_S2].map(red);
  // heroF[direction][image] : directions 0 bas, 1 gauche, 2 droite, 3 haut ; images 0 arrêt, 1 pas, 2 arrêt, 3 autre pas
  C.heroF = [[F0, F1, F0, flip(F1)], [flip(S0), flip(S1), flip(S0), flip(S2)], [S0, S1, S0, S2], [B0, B1, B0, flip(B1)]];
  const npcPal = (robe, shade, hair, hairL) => ({ k: K, w: robe, g: shade, y: '#f2d368', s: '#ffd0a8', d: '#e09878', e: K, H: hair, J: hairL });
  C.npcF = [npcPal('#eaf3ff', '#b9d6ff', '#e8c860', '#fff0b8'), npcPal('#ffe1ee', '#f5a8c8', '#7a5236', '#a87a56'), npcPal('#e2f8e6', '#9fd8b0', '#5a5a8a', '#8a8ac0'), npcPal('#fff3cf', '#f2c56a', '#c8503c', '#f08a6a'), npcPal('#e8e4ff', '#b0a4f0', '#f4f4ff', '#ffffff')].map(p => body(HEAD_N, B_N, p));

  /* ===================== carte ===================== */
  const VOID = 0, GRASS = 1, PATH = 2, TALL = 3, WATER = 4, CLOUD = 5, PLAZA = 6, FLOWER = 7, BRIDGE = 8, INDOOR = 9;
  Object.assign(C, { VOID, GRASS, PATH, TALL, WATER, CLOUD, PLAZA, FLOWER, BRIDGE, INDOOR });
  const map = C.map = new Uint8Array(MW * MH), isl = new Int8Array(MW * MH).fill(-1), solid = C.solid = new Uint8Array(MW * MH);
  const I = C.I = (x, y) => y * MW + x, inb = C.inb = (x, y) => x >= 0 && y >= 0 && x < MW && y < MH;
  const at = C.at = (x, y) => inb(x, y) ? map[I(x, y)] : VOID;
  const set = (x, y, t) => { if (inb(x, y)) map[I(x, y)] = t; };
  const ISL = [{ cx: 37.5, cy: 30.5, rx: 18.5, ry: 12, d: 60 }, { cx: 37.5, cy: 14, rx: 10.5, ry: 6.5, d: 42 }, { cx: 67.5, cy: 30.5, rx: 8, ry: 8.5, d: 46 }, { cx: 8.5, cy: 30.5, rx: 6.5, ry: 6, d: 38 }, { cx: 37.5, cy: 49.5, rx: 7.5, ry: 4.5, d: 32 }];
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) for (let k = 0; k < ISL.length; k++) {
    const S = ISL[k], dx = (x + 0.5 - S.cx) / S.rx, dy = (y + 0.5 - S.cy) / S.ry, a = Math.atan2(dy, dx), lim = 1 + 0.06 * Math.sin(a * 3 + k * 1.7) + 0.045 * Math.sin(a * 7 + k);
    if (dx * dx + dy * dy < lim * lim) { map[I(x, y)] = GRASS; isl[I(x, y)] = k; break; }
  }
  const land = t => t !== VOID && t !== CLOUD;
  const edgeDist = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (!land(at(x + i, y + j))) return true; return false; };
  // grande allée est-ouest et nord-sud, ponts de nuages entre les îles
  for (let x = 4; x <= 63; x++) for (let y = 29; y <= 31; y++) { if (at(x, y) === VOID) { if (x > 10 && x < 62) set(x, y, CLOUD); } else set(x, y, PATH); }
  for (let y = 13; y <= 51; y++) for (let x = 36; x <= 38; x++) set(x, y, at(x, y) === VOID ? CLOUD : PATH);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = at(x, y), k = isl[I(x, y)]; if (!land(t)) continue;
    if (Math.hypot(x - 37, y - 30) < 5.3) set(x, y, PLAZA);                                   // place de la fontaine
    if (k === 1 && y <= 19 && !edgeDist(x, y, 1)) set(x, y, PLAZA);                            // parvis du temple
    if (k === 3 && Math.hypot(x - 8, y - 30) < 2.7) set(x, y, PLAZA);                          // plate-forme d'arrivée
    if (k === 2 && t === GRASS && ((x + 0.5 - 68.5) / 5.6) ** 2 + ((y + 0.5 - 30) / 6.2) ** 2 < 1) set(x, y, TALL);   // Jardin des Nuées
    if (k === 4 && t === GRASS && x >= 40 && !edgeDist(x, y, 1)) set(x, y, TALL);
    if (k === 2 && Math.hypot(x - 70.5, y - 35.5) < 1.9) set(x, y, WATER);
  }
  // source, ruisseau et cascade ; chemin des maisons du sud avec son petit pont
  for (let y = 34; y <= 35; y++) for (let x = 41; x <= 43; x++) set(x, y, WATER);
  let fallY = 36; for (let y = 36; y < MH && land(at(42, y)); y++) { set(42, y, WATER); fallY = y; }
  for (let x = 28; x <= 47; x++) if (at(x, 38) === GRASS) set(x, 38, PATH);
  set(42, 38, BRIDGE);
  const HOUSES = C.HOUSES = [{ x: 25, y: 25, roof: 0, box: 'Famille Cumulus. Pas de pub, merci. Sauf pour les Poké Balls.' }, { x: 26, y: 36, roof: 2, box: 'Boîte aux lettres. Une carte postale dépasse : Ici il fait beau. Normal, on est au-dessus de la pluie !' }, { x: 45, y: 36, roof: 1, box: 'Boîte aux lettres. Elle est pleine de prospectus pour des parapluies. Personne n\'en a jamais acheté.' }];
  const CENTER = C.center = { x: 44, y: 25, door: [47, 25], out: [47, 26] };
  for (const h of HOUSES) { if (h.y < 30) for (let y = h.y + 1; y <= 28; y++) set(h.x + 2, y, PATH); else set(h.x + 2, h.y + 1, PATH); }
  for (let y = 26; y <= 28; y++) set(47, y, PATH);
  // là où se tiennent les habitants : ni arbre ni fleur
  const KEEP = C.KEEP = [[10, 30], [34, 33], [39, 21], [53, 33], [37, 48], [40, 35], [44, 34], [41, 27], [29, 26], [21, 33], [40, 24], [36, 33], [13, 29], [63, 29], [34, 17], [40, 39]], kept = (x, y, r = 0) => KEEP.some(([a, b]) => Math.abs(a - x) <= r && Math.abs(b - y) <= r);
  const nearHouse = (x, y) => HOUSES.some(h => x >= h.x - 1 && x <= h.x + 5 && y >= h.y - 4 && y <= h.y + 1) || (x >= 32 && x <= 42 && y >= 5 && y <= 13) || (x >= 43 && x <= 51 && y >= 20 && y <= 27);
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (at(x, y) === GRASS && hash(x, y, 11) > 0.93 && !nearHouse(x, y) && !kept(x, y)) set(x, y, FLOWER);
  // massifs de fleurs devant les maisons, le Centre et autour de la mare
  const bed = (x, y) => { if (at(x, y) === GRASS && !kept(x, y)) set(x, y, FLOWER); };
  for (const h of HOUSES) for (const dx of [-1, 0, 4, 5]) bed(h.x + dx, h.y + 1);
  for (const dx of [0, 1, 5, 6]) bed(CENTER.x + dx, CENTER.y + 1);
  for (const [x, y] of [[40, 34], [44, 35], [40, 36], [41, 36], [43, 36], [44, 36], [41, 33], [42, 33], [43, 33]]) bed(x, y);

  /* ===================== tuiles ===================== */
  const tGrass = (c, x, y, tall) => { const X = x * 16, Y = y * 16; R(c, X, Y, 16, 16, tall ? '#36a472' : '#6ad49c'); if (tall) return;
    for (let i = 0; i < 3; i++) { const a = hash(x, y, i), b = hash(x, y, i + 9), px = X + 1 + ((a * 12) | 0), py = Y + 2 + ((b * 11) | 0); P(c, px, py, '#4cba86'); P(c, px + 1, py + 1, '#4cba86'); P(c, px + 2, py, '#4cba86'); if (a > 0.45) P(c, px + 1, py - 1, '#98ecbc'); } };
  const tPath = (c, x, y) => { const X = x * 16, Y = y * 16, o = (x + y) & 1; R(c, X, Y, 16, 16, '#f0e8d8'); R(c, X, Y + 7, 16, 1, '#cfc2aa'); R(c, X, Y + 15, 16, 1, '#cfc2aa'); R(c, X, Y + 8, 16, 1, '#fbf7ee'); R(c, X, Y, 16, 1, '#fbf7ee');
    R(c, X + (o ? 5 : 11), Y, 1, 7, '#cfc2aa'); R(c, X + (o ? 11 : 4), Y + 8, 1, 7, '#cfc2aa'); for (let i = 0; i < 2; i++) P(c, X + 2 + ((hash(x, y, i + 30) * 12) | 0), Y + 2 + ((hash(x, y, i + 40) * 12) | 0), '#e2d8c4'); };
  const tPlaza = (c, x, y) => { const X = x * 16, Y = y * 16; R(c, X, Y, 16, 16, '#f6f1e6'); R(c, X, Y, 16, 1, '#dbd1bd'); R(c, X, Y, 1, 16, '#dbd1bd'); R(c, X + 1, Y + 1, 15, 1, '#fffdf7');
    if ((x + y) & 1) { for (let j = -3; j <= 3; j++) R(c, X + 8 - (3 - Math.abs(j)), Y + 8 + j, (3 - Math.abs(j)) * 2 + 1, 1, '#a9d8f6'); R(c, X + 7, Y + 6, 2, 2, '#e9f7ff'); } else { R(c, X + 7, Y + 7, 3, 3, '#edc14e'); P(c, X + 7, Y + 7, '#fff0b0'); } };
  const ROCK = ['#5e4028', '#b88858', '#e4bc84', '#8a6238'];
  const tWater = (c, x, y) => { const X = x * 16, Y = y * 16; R(c, X, Y, 16, 16, '#58a4f0'); const w = t => t === WATER || t === BRIDGE;
    for (let i = 0; i < 2; i++) { const px = X + 3 + ((hash(x, y, 70 + i) * 7) | 0), py = Y + 5 + i * 6; R(c, px, py, 4, 1, '#8cc8ff'); R(c, px + 4, py + 1, 2, 1, '#8cc8ff'); }
    const N = !w(at(x, y - 1)), S_ = !w(at(x, y + 1)) && land(at(x, y + 1)), Wt = !w(at(x - 1, y)), E = !w(at(x + 1, y)), gap = (p, s) => hash(p, s, 81) > 0.74;
    if (N) R(c, X, Y + 5, 16, 2, '#3a7cd0'); if (Wt) R(c, X + 4, Y, 1, 16, '#3a7cd0');
    if (N) { R(c, X, Y, 16, 5, ROCK[0]); R(c, X, Y + 1, 16, 2, ROCK[2]); R(c, X, Y + 3, 16, 1, ROCK[1]); for (let p = 0; p < 16; p++) if (gap(x * 16 + p, y)) R(c, X + p, Y + 1, 1, 3, ROCK[3]); }
    if (S_) { R(c, X, Y + 12, 16, 4, ROCK[0]); R(c, X, Y + 13, 16, 1, ROCK[2]); R(c, X, Y + 14, 16, 1, ROCK[1]); for (let p = 0; p < 16; p++) if (gap(x * 16 + p, y + 9)) R(c, X + p, Y + 13, 1, 2, ROCK[3]); }
    if (Wt) { R(c, X, Y, 4, 16, ROCK[0]); R(c, X + 1, Y, 1, 16, ROCK[2]); R(c, X + 2, Y, 1, 16, ROCK[1]); for (let p = 0; p < 16; p++) if (gap(y * 16 + p, x + 31)) R(c, X + 1, Y + p, 2, 1, ROCK[3]); }
    if (E) { R(c, X + 12, Y, 4, 16, ROCK[0]); R(c, X + 13, Y, 1, 16, ROCK[2]); R(c, X + 14, Y, 1, 16, ROCK[1]); for (let p = 0; p < 16; p++) if (gap(y * 16 + p, x + 57)) R(c, X + 13, Y + p, 2, 1, ROCK[3]); } };
  const tBridge = (c, x, y) => { const X = x * 16, Y = y * 16; tWater(c, x, y); R(c, X, Y + 1, 16, 13, '#b99432'); R(c, X, Y + 2, 16, 11, '#f0e8d8'); for (let i = 3; i < 16; i += 5) R(c, X + i, Y + 2, 1, 11, '#cfc2aa'); R(c, X, Y + 2, 16, 1, '#f6dc7a'); R(c, X, Y + 12, 16, 1, '#f6dc7a'); R(c, X, Y + 14, 16, 2, '#2f86cc'); };
  // hautes herbes : deux rangs de grands brins sombres par case ; ceux du fond dépassent sur la case du dessus, ceux de devant passent devant les personnages jusqu'à la taille
  const [tall, tx_] = mk(16, 20), [tallF, tf_] = mk(16, 12);
  const blade = (c, x, base, h, [L, M, D]) => { R(c, x, base - h + 2, 2, h - 2, M); R(c, x + 1, base - h + 3, 1, h - 3, D); P(c, x, base - h, L); P(c, x, base - h + 1, L); P(c, x + 1, base - h + 1, M); };
  const BACK = ['#7fdc9c', '#2c9668', '#196b4c'], FRONT = ['#d4ffd2', '#4ccc86', '#1f8258'];
  R(tx_, 0, 11, 16, 3, '#1c7352'); [[0, 11], [3, 13], [6, 10], [9, 12], [12, 11], [14, 9]].forEach(([x, h]) => blade(tx_, x, 14, h, BACK));
  for (const [c, oy] of [[tx_, 20], [tf_, 12]]) { R(c, 0, oy - 3, 16, 3, '#196b4c'); [[1, 8], [4, 6], [7, 9], [10, 7], [13, 8]].forEach(([x, h]) => blade(c, x, oy, h, FRONT)); }
  // deux variantes (l'une est le miroir de l'autre), tirées au sort case par case pour casser la répétition
  const talls = [tall, flip(tall)]; C.tallFront = [tallF, flip(tallF)]; C.tallVar = (x, y) => hash(x, y, 77) < 0.5 ? 0 : 1;
  C.tallTile = tall;

  /* ===================== calques du monde ===================== */
  const PW = MW * 16, PH = MH * 16;
  const [cliff, cg] = mk(PW, PH), [cloud, clg] = mk(PW, PH), [landC, lg] = mk(PW, PH);
  // dessous rocheux des îles : plus profond au milieu, déchiqueté
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    if (!land(at(x, y)) || land(at(x, y + 1))) continue; const k = Math.max(0, isl[I(x, y)]), S = ISL[k], y0 = (y + 1) * 16;
    for (let p = 0; p < 16; p++) { const wx = x * 16 + p, u = (wx / 16 - S.cx) / S.rx, dep = Math.round(S.d * Math.sqrt(Math.max(0.04, 1 - u * u)) * 0.72 + 7 * Math.abs(Math.sin(wx * 0.19 + k * 2)) + 6 * hash(wx >> 1, k, 7) + 4);
      for (let q = 0; q < dep; q++) { const f = q / dep, li = hash(wx >> 1, q >> 2, k + 3) > 0.7; P(cg, wx, y0 + q, q < 3 ? '#4a3f86' : f < 0.3 ? (li ? '#c2b8ee' : '#a99ddd') : f < 0.62 ? (li ? '#978bd0' : '#8275c0') : (li ? '#6d61ad' : '#5b4f9a')); } }
  }
  // ponts de nuages
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (at(x, y) === CLOUD) {
    const X = x * 16, Y = y * 16; R(clg, X, Y, 16, 16, '#f6fbff');
    if (at(x, y - 1) === VOID) for (const b of [4, 12]) disc(clg, X + b, Y + 1, 5, '#f6fbff'); if (at(x - 1, y) === VOID) for (const b of [4, 12]) disc(clg, X + 1, Y + b, 5, '#f6fbff'); if (at(x + 1, y) === VOID) for (const b of [4, 12]) disc(clg, X + 14, Y + b, 5, '#f6fbff');
    if (at(x, y + 1) === VOID) { for (const b of [4, 12]) disc(clg, X + b, Y + 15, 5, '#c4e0f8'); for (const b of [4, 12]) disc(clg, X + b, Y + 12, 5, '#f6fbff'); }
    for (let i = 0; i < 2; i++) { const a = hash(x, y, 50 + i), b = hash(x, y, 60 + i); ell(clg, X + 3 + a * 10, Y + 4 + b * 8, 3, 1, '#dcedfb'); }
  }
  const isGreen = t => t === GRASS || t === TALL || t === FLOWER;
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = at(x, y); if (!land(t)) continue; const X = x * 16, Y = y * 16;
    if (t === PATH) tPath(lg, x, y); else if (t === PLAZA) tPlaza(lg, x, y); else if (t === WATER) tWater(lg, x, y); else if (t === BRIDGE) tBridge(lg, x, y); else { tGrass(lg, x, y, t === TALL); if (t === TALL) lg.drawImage(talls[C.tallVar(x, y)], X, Y - 4); }
    if (t === PATH || t === PLAZA) {   // liseré doré contre l'herbe
      if (isGreen(at(x, y - 1))) { R(lg, X, Y, 16, 1, '#c9a43c'); R(lg, X, Y + 1, 16, 1, '#f6dc7a'); } if (isGreen(at(x, y + 1))) { R(lg, X, Y + 15, 16, 1, '#c9a43c'); R(lg, X, Y + 14, 16, 1, '#f6dc7a'); }
      if (isGreen(at(x - 1, y))) { R(lg, X, Y, 1, 16, '#c9a43c'); R(lg, X + 1, Y, 1, 16, '#f6dc7a'); } if (isGreen(at(x + 1, y))) { R(lg, X + 15, Y, 1, 16, '#c9a43c'); R(lg, X + 14, Y, 1, 16, '#f6dc7a'); }
    }
    const n = at(x, y - 1) === VOID, s = at(x, y + 1) === VOID, w = at(x - 1, y) === VOID, e = at(x + 1, y) === VOID;
    if (n) R(lg, X, Y, 16, 2, '#b8f6d0'); if (w) R(lg, X, Y, 2, 16, '#b8f6d0'); if (e) R(lg, X + 14, Y, 2, 16, '#3fae7c');
    if (s) { R(lg, X, Y + 13, 16, 3, '#3fae7c'); for (let p = 0; p < 16; p += 2) P(lg, X + p, Y + 12, '#3fae7c'); }
    if (n && w) { lg.clearRect(X, Y, 3, 1); lg.clearRect(X, Y + 1, 2, 1); lg.clearRect(X, Y + 2, 1, 1); } if (n && e) { lg.clearRect(X + 13, Y, 3, 1); lg.clearRect(X + 14, Y + 1, 2, 1); lg.clearRect(X + 15, Y + 2, 1, 1); }
    if (s && w) { lg.clearRect(X, Y + 15, 3, 1); lg.clearRect(X, Y + 14, 2, 1); lg.clearRect(X, Y + 13, 1, 1); } if (s && e) { lg.clearRect(X + 13, Y + 15, 3, 1); lg.clearRect(X + 14, Y + 14, 2, 1); lg.clearRect(X + 15, Y + 13, 1, 1); }
  }
  // plate-forme d'arrivée : cercle gravé
  { const cx = 8 * 16 + 8, cy = 30 * 16 + 8; disc(lg, cx, cy, 21, '#c9a43c'); disc(lg, cx, cy, 20, '#f6dc7a'); disc(lg, cx, cy, 18, '#fdf8e8'); disc(lg, cx, cy, 15, '#8fd4ff'); disc(lg, cx, cy, 13, '#e8f6ff'); for (let j = -6; j <= 6; j++) R(lg, cx - (6 - Math.abs(j)), cy + j, (6 - Math.abs(j)) * 2 + 1, 1, '#f2d368'); for (let j = -3; j <= 3; j++) R(lg, cx - (3 - Math.abs(j)), cy + j, (3 - Math.abs(j)) * 2 + 1, 1, '#fffbe0'); }
  C.pad = { x: 8 * 16 + 8, y: 30 * 16 + 8 };
  C.fall = { x: 42 * 16, y: (fallY + 1) * 16, len: 0 };
  { const S = ISL[0], u = (42.5 - S.cx) / S.rx; C.fall.len = Math.round(S.d * Math.sqrt(1 - u * u) * 0.72) + 34; }

  /* ===================== objets ===================== */
  const objs = C.objs = [];
  const block = (x, y, w = 1, h = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inb(x + i, y + j)) solid[I(x + i, y + j)] = 1; };
  const shadow = (cx, cy, rx, ry) => { lg.globalAlpha = 0.2; ell(lg, cx, cy, rx, ry, '#0c3a30'); lg.globalAlpha = 1; };
  const mkHouse = rc => { const [c, x] = mk(80, 74);
    R(x, 6, 38, 68, 34, '#f6f6fa'); for (let j = 44; j < 66; j += 4) R(x, 6, j, 68, 1, '#d8dbe8'); R(x, 66, 38, 8, 34, '#dfe2ee'); for (let j = 44; j < 66; j += 4) R(x, 66, j, 8, 1, '#c3c7d8'); R(x, 6, 41, 68, 2, '#b9bed2');
    R(x, 6, 66, 68, 6, '#9aa0b8'); R(x, 6, 66, 68, 1, '#c9cee0'); for (let i = 0; i < 6; i++) R(x, 12 + i * 12, 68, 1, 3, '#7d839c');
    R(x, 31, 47, 18, 25, '#5a3a26'); R(x, 33, 49, 14, 23, '#b87848'); R(x, 33, 49, 14, 2, '#d89860'); R(x, 35, 52, 10, 8, '#9a6038'); R(x, 35, 62, 10, 8, '#9a6038'); R(x, 44, 60, 2, 2, '#f8d858');
    for (const wx of [11, 53]) { R(x, wx, 46, 16, 14, '#ffffff'); R(x, wx + 1, 47, 14, 12, '#3f8ee0'); R(x, wx + 1, 47, 14, 4, '#8fc8ff'); for (let k = 0; k < 4; k++) P(x, wx + 3 + k, 56 - k, '#d8f0ff'); R(x, wx + 7, 47, 2, 12, '#ffffff'); R(x, wx + 1, 52, 14, 1, '#ffffff'); R(x, wx - 1, 60, 18, 3, '#a8683c'); R(x, wx - 1, 60, 18, 1, '#c88850'); for (let k = 0; k < 4; k++) { R(x, wx + 1 + k * 4, 58, 2, 2, k & 1 ? '#ffd84a' : '#f04838'); P(x, wx + 3 + k * 4, 59, '#3fa860'); } }
    for (let j = 0; j < 36; j++) { const ins = Math.round((35 - j) * 0.3), y = 4 + j; R(x, ins, y, 80 - ins * 2, 1, j % 5 === 4 ? rc[1] : rc[0]); if (j % 5 === 0) R(x, ins + 2, y, 76 - ins * 2, 1, rc[2]); R(x, ins, y, 2, 1, rc[1]); R(x, 78 - ins, y, 2, 1, rc[1]); }
    R(x, 10, 1, 60, 4, '#f6f6fa'); R(x, 10, 4, 60, 1, '#b9bed2'); R(x, 0, 39, 80, 2, '#f6f6fa'); R(x, 0, 41, 80, 1, '#9aa0b8');
    R(x, 57, 0, 11, 13, '#7d839c'); R(x, 58, 2, 9, 11, '#c9cee0'); R(x, 64, 2, 3, 11, '#9aa0b8');
    R(x, 30, 13, 20, 3, rc[1]); R(x, 32, 16, 16, 15, '#f6f6fa'); R(x, 34, 18, 12, 11, '#3f8ee0'); R(x, 34, 18, 12, 4, '#8fc8ff'); R(x, 39, 18, 2, 11, '#f6f6fa');
    return outline(c); };
  const ROOFS = [['#e8503c', '#b83028', '#f88868'], ['#e86a34', '#b84c20', '#f89c68'], ['#d84458', '#a82c40', '#f07c90']].map(mkHouse);
  for (const h of HOUSES) { objs.push({ img: ROOFS[h.roof], x: h.x * 16 - 1, y: (h.y + 1) * 16 - 75, by: (h.y + 1) * 16 - 2 }); block(h.x, h.y - 1, 5, 2); shadow(h.x * 16 + 40, (h.y + 1) * 16, 42, 4); }
  // Poké Ball dessinée (enseigne du Centre, tapis, soins)
  const pball = C.pball = (x, cx, cy, r) => { disc(x, cx, cy, r + 1, K); disc(x, cx, cy, r, '#ffffff'); for (let j = -r; j < 0; j++) { const w = Math.floor(Math.sqrt(r * r - j * j)); R(x, cx - w, cy + j, w * 2 + 1, 1, '#e8443c'); } R(x, cx - r, cy - 1, r * 2 + 1, r > 5 ? 2 : 1, K); if (r > 2) { const q = Math.max(1, r >> 2); disc(x, cx, cy, q + 1, K); disc(x, cx, cy, q, '#ffffff'); } };
  // le Centre Pokémon : murs blancs, bandeau et toit rouges, porte vitrée, grande Poké Ball
  const mkCenter = () => { const [c, x] = mk(112, 88), RD = '#e8443c', RDK = '#b02c2c', RL = '#ff8a78', WH = '#f8f6f0';
    R(x, 4, 44, 104, 40, WH); R(x, 96, 44, 12, 40, '#e2dfd6'); R(x, 4, 46, 104, 2, '#c9c6bc'); R(x, 4, 50, 104, 4, RD); R(x, 4, 53, 104, 1, RDK); R(x, 4, 78, 104, 6, '#9aa0b8'); R(x, 4, 78, 104, 1, '#c9cee0');
    for (const wx of [10, 78]) { R(x, wx, 58, 24, 16, '#ffffff'); R(x, wx + 1, 59, 22, 14, '#3f8ee0'); R(x, wx + 1, 59, 22, 5, '#8fc8ff'); for (let k = 0; k < 6; k++) { P(x, wx + 4 + k, 70 - k, '#d8f0ff'); P(x, wx + 14 + k, 71 - k, '#d8f0ff'); } R(x, wx + 11, 59, 2, 14, '#ffffff'); }
    R(x, 42, 56, 28, 28, '#6b7088'); R(x, 44, 58, 24, 26, '#bfe6ff'); R(x, 44, 58, 24, 6, '#e6f6ff'); R(x, 55, 58, 2, 26, '#6b7088'); for (let k = 0; k < 7; k++) { P(x, 46 + k, 78 - k, '#ffffff'); P(x, 59 + k, 78 - k, '#ffffff'); } R(x, 44, 82, 24, 2, '#8a90a8');
    R(x, 38, 49, 36, 8, RDK); R(x, 38, 49, 36, 6, RD); R(x, 38, 49, 36, 1, RL); R(x, 55, 50, 2, 5, '#ffffff'); R(x, 53, 52, 6, 1, '#ffffff');
    for (let j = 0; j < 38; j++) { const ins = Math.round((37 - j) * 0.32), y = 6 + j; R(x, ins, y, 112 - ins * 2, 1, j % 5 === 4 ? RDK : RD); if (j % 5 === 0) R(x, ins + 2, y, 108 - ins * 2, 1, RL); R(x, ins, y, 2, 1, RDK); R(x, 110 - ins, y, 2, 1, RDK); }
    R(x, 12, 3, 88, 4, WH); R(x, 12, 6, 88, 1, '#c9c6bc'); R(x, 0, 43, 112, 2, WH); R(x, 0, 45, 112, 1, '#9aa0b8');
    pball(x, 56, 24, 13); R(x, 48, 14, 4, 2, RL);
    return outline(c); };
  objs.push({ img: mkCenter(), x: CENTER.x * 16 - 1, y: (CENTER.y + 1) * 16 - 89, by: (CENTER.y + 1) * 16 - 2 }); block(CENTER.x, CENTER.y - 1, 7, 2); shadow(CENTER.x * 16 + 56, (CENTER.y + 1) * 16, 58, 4);
  // barrières blanches des jardins, boîtes aux lettres
  const fence = (x, y) => { if (at(x, y) !== GRASS && at(x, y) !== FLOWER || solid[I(x, y)] || kept(x, y)) return; set(x, y, GRASS); const X = x * 16, Y = y * 16; lg.globalAlpha = 0.2; R(lg, X, Y + 14, 16, 2, '#0c3a30'); lg.globalAlpha = 1; R(lg, X, Y + 6, 16, 2, '#e4e8f4'); R(lg, X, Y + 8, 16, 1, '#a9aec4'); R(lg, X, Y + 11, 16, 1, '#e4e8f4'); R(lg, X, Y + 12, 16, 1, '#a9aec4');
    for (let i = 0; i < 4; i++) { R(lg, X + 1 + i * 4, Y + 3, 3, 12, '#ffffff'); R(lg, X + 3 + i * 4, Y + 4, 1, 11, '#c3c8dc'); P(lg, X + 2 + i * 4, Y + 2, '#ffffff'); P(lg, X + 1 + i * 4, Y + 15, '#7d839c'); P(lg, X + 2 + i * 4, Y + 15, '#7d839c'); } block(x, y); };
  for (const h of HOUSES) if (h.y < 30) for (const dx of [-1, 0, 1, 3, 4, 5]) fence(h.x + dx, h.y + 2);
  const mkMail = () => { const [c, x] = mk(10, 16); R(x, 4, 7, 2, 9, '#8a90a8'); R(x, 0, 0, 10, 8, '#e8443c'); R(x, 0, 0, 10, 2, '#ff8a78'); R(x, 2, 4, 6, 1, '#7a1c1c'); R(x, 8, 1, 2, 3, '#f8d038'); return outline(c); };
  const MAIL = mkMail(), mails = [];
  for (const h of HOUSES) { const x = h.x + 1, y = h.y + 1; set(x, y, GRASS); objs.push({ img: MAIL, x: x * 16 + 2, y: y * 16 + 15 - 18, by: y * 16 + 15 }); block(x, y); mails.push({ x, y, txt: [h.box] }); }
  const mkLamp = () => { const [c, x] = mk(12, 30); R(x, 5, 10, 2, 18, '#dcd9ee'); R(x, 6, 10, 1, 18, '#a9a5c6'); R(x, 3, 27, 6, 2, '#8a86a8'); R(x, 4, 25, 4, 2, '#c9c6de'); R(x, 3, 9, 6, 1, '#f2d368');
    [1, 3, 5, 5, 5, 3, 1].forEach((w, j) => { R(x, 6 - ((w + 1) >> 1) + (w === 1 ? 0 : 0), 1 + j, w, 1, '#8fe8ff'); }); R(x, 5, 3, 1, 3, '#e8fbff'); R(x, 7, 5, 1, 2, '#3aa6d8'); return outline(c); };
  const LAMP = mkLamp();
  for (const [x, y] of [[35, 23], [39, 23], [35, 40], [39, 40], [23, 28], [23, 32], [52, 28], [52, 32], [34, 20], [40, 20], [11, 28], [11, 32], [61, 28], [61, 32], [34, 47], [40, 47]]) if (at(x, y) === GRASS || at(x, y) === FLOWER) { set(x, y, GRASS); objs.push({ img: LAMP, x: x * 16 + 8 - 7, y: y * 16 + 15 - 31, by: y * 16 + 15, glow: [x * 16 + 8, y * 16 - 10] }); block(x, y); }
  const mkFountain = () => { const [c, x] = mk(50, 46); ell(x, 24, 30, 23, 14, '#a9a5c6'); ell(x, 24, 27, 23, 14, '#eeeaf8'); ell(x, 24, 27, 19, 10, '#3f9ee0'); ell(x, 24, 26, 16, 8, '#6cc4f6'); R(x, 21, 9, 6, 17, '#eeeaf8'); R(x, 25, 9, 2, 17, '#b7b3d2'); ell(x, 24, 11, 9, 3, '#d9d5ea'); ell(x, 24, 10, 9, 3, '#f6f3ff'); ell(x, 24, 10, 6, 1, '#6cc4f6');
    [1, 3, 5, 3, 1].forEach((w, j) => R(x, 24 - (w >> 1), 1 + j, w, 1, '#8fe8ff')); P(x, 23, 3, '#ffffff'); R(x, 23, 6, 3, 3, '#f2d368'); return outline(c); };
  objs.push({ img: mkFountain(), x: 37 * 16 + 8 - 26, y: 30 * 16 + 8 - 28, by: 31 * 16 + 4, fountain: [37 * 16 + 8, 30 * 16 - 8] }); block(36, 29, 3, 3); solid[I(36, 29)] = 0; solid[I(38, 29)] = 0;
  const mkTemple = () => { const [c, x] = mk(144, 110);
    R(x, 12, 44, 120, 48, '#f3efe2'); R(x, 12, 44, 120, 4, '#cfc8b4'); R(x, 58, 56, 28, 2, '#f2d368'); R(x, 60, 58, 24, 34, '#1d2a5a'); R(x, 63, 62, 18, 30, '#2f4c9a'); R(x, 66, 68, 12, 24, '#4f7fd0'); R(x, 69, 76, 6, 16, '#9fd4ff');
    R(x, 4, 92, 136, 7, '#e4e0f2'); R(x, 4, 92, 136, 1, '#ffffff'); R(x, 4, 98, 136, 1, '#a9a5c6'); R(x, 40, 99, 64, 11, '#d9d5ea'); for (const j of [99, 103, 107]) { R(x, 40, j, 64, 1, '#f8f6ff'); R(x, 40, j + 3, 64, 1, '#b7b3d2'); }
    for (const cx of [10, 30, 50, 86, 106, 126]) { R(x, cx, 40, 8, 52, '#fbf8ff'); R(x, cx + 5, 40, 3, 52, '#d2cde6'); R(x, cx + 2, 42, 1, 48, '#e6e2f4'); R(x, cx - 2, 38, 12, 3, '#f2d368'); R(x, cx - 2, 38, 12, 1, '#fff0b0'); R(x, cx - 2, 89, 12, 3, '#d2cde6'); }
    R(x, 2, 30, 140, 8, '#fbf8ff'); R(x, 2, 36, 140, 2, '#d2cde6'); for (let i = 0; i < 14; i++) R(x, 7 + i * 10, 32, 4, 3, '#6cbcf0');
    for (let j = 0; j <= 24; j++) { const half = Math.round(j * 70 / 24); R(x, 72 - half, 5 + j, half * 2, 1, '#eef4ff'); R(x, 72 - half, 5 + j, 3, 1, '#5aa8ee'); R(x, 72 + half - 3, 5 + j, 3, 1, '#5aa8ee'); }
    disc(x, 72, 20, 6, '#f2d368'); disc(x, 72, 20, 3, '#fff6c8'); for (const [i, j] of [[0, -9], [0, 9], [-9, 0], [9, 0], [-7, -7], [7, -7]]) P(x, 72 + i, 20 + j, '#f2d368'); R(x, 71, 0, 2, 6, '#f2d368'); return outline(c); };
  objs.push({ img: mkTemple(), x: 33 * 16 - 1, y: 13 * 16 - 111, by: 13 * 16 - 2 }); block(33, 9, 9, 4); shadow(33 * 16 + 72, 13 * 16, 70, 4);
  const mkSign = () => { const [c, x] = mk(14, 15); R(x, 6, 8, 2, 7, '#7a5236'); R(x, 0, 0, 14, 9, '#b98850'); R(x, 1, 1, 12, 7, '#e0b47c'); R(x, 3, 3, 8, 1, '#7a5236'); R(x, 3, 5, 6, 1, '#7a5236'); return outline(c); };
  const SIGN = mkSign(); C.signs = mails;
  for (const [x, y, txt] of [[54, 28, ["Jardin des Nuées : tout droit vers l'est.", 'Les Pokémon sauvages se promènent dans les hautes herbes.']], [33, 26, ['Aubenuée', 'Première des Îles Célestes. Temple des Vents au nord.']], [49, 26, ['Centre Pokémon d\'Aubenuée', 'Soins gratuits, sourire compris.']]]) { objs.push({ img: SIGN, x: x * 16 + 8 - 8, y: y * 16 + 15 - 16, by: y * 16 + 15 }); block(x, y); C.signs.push({ x, y, txt }); }
  const mkTree = (p, seed) => { const [c, x] = mk(34, 46); R(x, 15, 28, 4, 14, '#7a5236'); R(x, 15, 28, 1, 14, '#9a6c48'); R(x, 18, 28, 1, 14, '#5a3a26'); R(x, 13, 41, 8, 2, '#5a3a26');
    const blobs = [[17, 14, 11], [9, 19, 7], [25, 19, 7], [12, 9, 7], [22, 9, 7], [17, 22, 8]];
    for (const [bx, by, r] of blobs) disc(x, bx, by + 1, r, p[2]); for (const [bx, by, r] of blobs) disc(x, bx - 1, by - 1, r - 1, p[1]); for (const [bx, by, r] of blobs) disc(x, bx - 2, by - 3, Math.max(2, r - 4), p[0]);
    x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 34; i++) { const px = 3 + ((hash(i, seed, 1) * 28) | 0), py = 2 + ((hash(i, seed, 2) * 26) | 0), li = hash(i, seed, 3) > 0.5; P(x, px, py, li ? p[3] : p[2]); P(x, px + 1, py, li ? p[3] : p[2]); } x.globalCompositeOperation = 'source-over';
    return outline(c); };
  const TREES = [['#ffd2e4', '#ff9cc4', '#d8689c', '#ffffff'], ['#e6fbff', '#aee4f6', '#6cb4d8', '#ffffff'], ['#b8f09c', '#6fd07c', '#3a9a62', '#e6ffc8']].map((p, i) => mkTree(p, i + 1));
  const placed = [];
  for (let y = 2; y < MH - 2; y++) for (let x = 2; x < MW - 2; x++) {
    if (at(x, y) !== GRASS || hash(x, y, 21) < 0.83 || nearHouse(x, y) || kept(x, y, 1) || isl[I(x, y)] === 2 && hash(x, y, 22) < 0.5) continue;
    let ok = true; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) { const t = at(x + i, y + j); if (t === PATH || t === PLAZA || t === WATER || t === CLOUD || t === BRIDGE) { ok = false; break; } }
    for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) if (solid[I(x + i, y + j)]) { ok = false; break; }
    if (!ok || placed.some(([a, b]) => Math.abs(a - x) < 3 && Math.abs(b - y) < 2)) continue; placed.push([x, y]);
    const k = isl[I(x, y)] === 2 ? 2 : hash(x, y, 23) < 0.6 ? 0 : hash(x, y, 24) < 0.6 ? 1 : 2;
    objs.push({ img: TREES[k], x: x * 16 + 8 - 18, y: y * 16 + 14 - 44, by: y * 16 + 15 }); block(x, y); shadow(x * 16 + 8, y * 16 + 13, 10, 3);
  }
  // cristaux flottants au-dessus du vide
  const [cr, crx] = mk(7, 11); [1, 3, 5, 7, 7, 7, 5, 5, 3, 3, 1].forEach((w, j) => R(crx, 3 - (w >> 1), j, w, 1, j < 4 ? '#c8f6ff' : '#7fdcff')); R(crx, 2, 3, 1, 4, '#ffffff'); R(crx, 4, 5, 1, 4, '#3aa6d8');
  C.crystal = outline(cr, '#2a6aa8'); C.crystals = [[17, 24], [58, 22], [57, 39], [18, 38], [26, 12], [50, 12], [76, 20], [3, 23], [47, 47], [27, 47], [70, 42]].filter(([x, y]) => at(x, y) === VOID);

  for (let i = 0; i < map.length; i++) if (map[i] === VOID || map[i] === WATER) solid[i] = 1;
  C.cliffL = outline(cliff, '#2c2460'); C.cloudL = outline(cloud, '#86b6e4'); C.landL = outline(landC, '#1f6b58');
  C.doors = HOUSES.map(h => ({ x: h.x + 2, y: h.y })).concat([{ x: 37, y: 12, temple: true }]);

  /* ===================== l'intérieur du Centre Pokémon (rangé loin sous la carte, entouré de noir) ===================== */
  const RX = 32, RY = 62, RW = 15, RH = 9;
  const plant = (x, px, py) => { const L = [[8, -16, 5], [4, -13, 4], [12, -13, 4], [8, -21, 3]]; R(x, px + 3, py - 9, 10, 9, K); R(x, px + 4, py - 8, 8, 7, '#c8683c'); R(x, px + 4, py - 8, 8, 2, '#e8885c'); for (const [dx, dy, r] of L) disc(x, px + dx, py + dy, r + 1, K); for (const [dx, dy, r] of L) { disc(x, px + dx, py + dy, r, '#3fae6a'); disc(x, px + dx - 1, py + dy - 1, Math.max(1, r - 2), '#7fdc9c'); } };
  const mkRoom = () => { const [c, x] = mk(RW * 16, RH * 16 + 6), FW = RW * 16;
    for (let j = 2; j < RH; j++) for (let i = 0; i < RW; i++) { const X = i * 16, Y = j * 16; R(x, X, Y, 16, 16, (i + j) & 1 ? '#f8ecd0' : '#f2e0bc'); R(x, X, Y + 15, 16, 1, '#e2cc9c'); R(x, X + 15, Y, 1, 16, '#e2cc9c'); P(x, X + 1, Y + 1, '#fffaf0'); }
    for (let i = 4; i <= 10; i++) { R(x, i * 16, 32, 16, 16, '#f6c6c0'); R(x, i * 16, 47, 16, 1, '#dc9c98'); R(x, i * 16 + 15, 32, 1, 16, '#e8b0aa'); }
    R(x, 0, 0, FW, 32, '#fbe3cc'); R(x, 0, 0, FW, 3, '#e8443c'); R(x, 0, 3, FW, 1, '#b02c2c'); R(x, 0, 20, FW, 3, '#f4a8a0'); R(x, 0, 28, FW, 4, '#b88860'); R(x, 0, 28, FW, 1, '#d8a878'); for (let i = 12; i < FW; i += 24) R(x, i, 5, 1, 14, '#f2d2b6');
    pball(x, 120, 12, 7);
    // machine de soin et ses six alvéoles
    R(x, 82, 8, 28, 34, K); R(x, 83, 9, 26, 32, '#c9d2e4'); R(x, 83, 9, 26, 3, '#eef2fa'); R(x, 104, 12, 5, 29, '#9aa6c0'); R(x, 86, 15, 16, 13, '#27354f'); for (let k = 0; k < 6; k++) disc(x, 89 + (k % 3) * 5, 19 + ((k / 3) | 0) * 6, 1, '#4c6488'); R(x, 86, 31, 8, 3, '#58d878'); R(x, 96, 31, 6, 3, '#f8d038'); R(x, 105, 15, 3, 3, '#e8443c'); R(x, 86, 36, 16, 1, '#9aa6c0');
    // carte des îles au mur, meuble bas, étagère de potions, PC
    R(x, 20, 6, 30, 18, K); R(x, 21, 7, 28, 16, '#8fd0ff'); ell(x, 30, 15, 5, 3, '#6ad49c'); ell(x, 41, 12, 4, 2, '#6ad49c'); ell(x, 40, 19, 3, 1, '#ffffff'); ell(x, 26, 10, 3, 1, '#ffffff');
    R(x, 16, 30, 48, 14, K); R(x, 17, 31, 46, 12, '#d8a878'); R(x, 17, 31, 46, 2, '#f0c898'); for (const dx of [32, 48]) R(x, dx, 33, 1, 10, '#a87848'); for (const dx of [23, 39, 55]) R(x, dx, 37, 3, 1, '#7a5236');
    R(x, 176, 6, 32, 36, K); R(x, 177, 7, 30, 34, '#c89858'); for (const sy of [17, 28, 39]) R(x, 177, sy, 30, 2, '#8a5a30'); for (let k = 0; k < 12; k++) { const bx = 180 + (k % 4) * 7, by = 10 + ((k / 4) | 0) * 11; R(x, bx + 1, by, 2, 2, '#e8ecf4'); R(x, bx, by + 2, 4, 5, ['#b070e8', '#f0a038', '#58c8f0', '#f06088'][(k * 7 + 1) % 4]); P(x, bx, by + 2, '#ffffff'); }
    R(x, 212, 12, 22, 18, K); R(x, 213, 13, 20, 16, '#dfe5f2'); R(x, 215, 15, 16, 11, '#2a5ea8'); R(x, 215, 15, 16, 3, '#58a0f0'); R(x, 217, 20, 8, 1, '#bfe6ff'); R(x, 217, 22, 5, 1, '#bfe6ff'); P(x, 231, 27, '#58d878');
    R(x, 210, 30, 26, 14, K); R(x, 211, 31, 24, 12, '#b8c0d6'); R(x, 211, 31, 24, 2, '#e6eaf4'); R(x, 214, 36, 12, 3, '#7d869e');
    plant(x, 0, 46); plant(x, 224, 142); plant(x, 0, 142);
    // tapis, banc, table
    R(x, 96, 82, 48, 28, '#b02c2c'); R(x, 98, 84, 44, 24, '#e8443c'); R(x, 100, 86, 40, 20, '#f06a5c'); pball(x, 120, 96, 7);
    R(x, 1, 80, 14, 32, K); R(x, 2, 81, 12, 30, '#4a86d8'); R(x, 2, 81, 4, 30, '#2f5ea8'); R(x, 7, 83, 6, 12, '#7fb4f4'); R(x, 7, 97, 6, 12, '#7fb4f4');
    ell(x, 216, 106, 8, 5, K); ell(x, 216, 105, 7, 4, '#d8a878'); ell(x, 216, 104, 7, 4, '#f0c898'); R(x, 215, 98, 3, 5, '#58c8f0'); disc(x, 216, 96, 2, '#f04838'); P(x, 216, 96, '#ffd84a');
    // paillasson et seuil de la sortie
    R(x, 112, 131, 16, 13, '#7a5236'); R(x, 113, 132, 14, 11, '#b98850'); for (let j = 0; j < 4; j++) R(x, 117 + j, 135 + j, 6 - j * 2 + 1, 1, '#7a5236'); R(x, 110, 144, 20, 6, '#f2e0bc'); R(x, 110, 149, 20, 1, '#b88860');
    return outline(c); };
  const mkCounter = () => { const [c, x] = mk(112, 22); R(x, 0, 0, 112, 9, '#fff6ee'); R(x, 0, 0, 112, 2, '#ffffff'); R(x, 0, 8, 112, 1, '#d8b8b0'); R(x, 0, 9, 112, 13, '#e8443c'); R(x, 0, 9, 112, 2, '#ff8a78'); R(x, 0, 19, 112, 3, '#b02c2c'); for (let i = 14; i < 112; i += 14) R(x, i, 11, 1, 8, '#c83830'); pball(x, 56, 15, 4); R(x, 14, 2, 18, 5, '#c9d2e4'); R(x, 14, 2, 18, 1, '#eef2fa'); disc(x, 92, 4, 2, '#f8d038'); P(x, 92, 2, '#fff6c8'); return outline(c); };
  for (let j = 0; j < RH; j++) for (let i = 0; i < RW; i++) { map[I(RX + i, RY + j)] = INDOOR; solid[I(RX + i, RY + j)] = j < 2 || (j === 2 && (i < 4 || i > 10)) || (j === 3 && i >= 4 && i <= 10) ? 1 : 0; }
  for (const [i, j] of [[0, 5], [0, 6], [13, 6], [0, 8], [14, 8]]) solid[I(RX + i, RY + j)] = 1;
  objs.push({ img: mkCounter(), x: (RX + 4) * 16 - 1, y: (RY + 3) * 16 - 7, by: (RY + 3) * 16 + 15 });
  C.room = { img: mkRoom(), px: RX * 16 - 1, py: RY * 16 - 1, mat: [RX + 7, RY + 8], spot: [RX + 7, RY + 4], nurse: [RX + 7, RY + 2], slot: k => [RX * 16 + 89 + (k % 3) * 5, RY * 16 + 19 + ((k / 3) | 0) * 6], counter: (x, y) => y === RY + 3 && x >= RX + 4 && x <= RX + 10 };
  C.signs.push({ x: RX + 13, y: RY + 2, txt: () => ['Le PC du Centre. À l\'écran : ' + (C.pc.length ? C.pc.length + ' Pokémon dans la Boîte.' : 'Boîte vide.'), 'Un message clignote : Pense à sauvegarder !'] }, { x: RX + 0, y: RY + 5, txt: ['Un banc moelleux. Tes jambes disent oui, l\'aventure dit non.'] }, { x: RX + 0, y: RY + 6, txt: ['Un banc moelleux. Tes jambes disent oui, l\'aventure dit non.'] }, { x: RX + 13, y: RY + 6, txt: ['Une petite table et sa fleur. La fleur te regarde. Enfin, tu crois.'] },
    { x: RX + 11, y: RY + 2, txt: ['Une étagère pleine de potions. Regarder, oui. Toucher, non.'] }, { x: RX + 12, y: RY + 2, txt: ['Une étagère pleine de potions. Regarder, oui. Toucher, non.'] }, { x: RX + 2, y: RY + 2, txt: ['Un meuble bien rangé. Trop bien rangé. Suspect.'] }, { x: RX + 0, y: RY + 8, txt: ['Une plante verte. Elle a l\'air d\'en savoir long.'] }, { x: RX + 14, y: RY + 8, txt: ['Une plante verte. Elle fait semblant de ne pas t\'écouter.'] });

  /* ===================== icônes du menu (16 × 16), dans l'ordre du menu du monde 3D ===================== */
  const icon = f => { const [c, x] = mk(14, 14); f(x); return outline(c); };
  const atop = (x, f) => { x.globalCompositeOperation = 'source-atop'; f(); x.globalCompositeOperation = 'source-over'; };
  C.menuIcons = [
    icon(x => { disc(x, 7, 7, 6, '#e8483c'); atop(x, () => { R(x, 0, 8, 14, 6, '#ffffff'); R(x, 0, 11, 14, 3, '#dcdcec'); R(x, 0, 6, 14, 2, K); R(x, 3, 3, 2, 1, '#ff9a90'); }); R(x, 5, 5, 4, 4, K); R(x, 6, 6, 2, 2, '#ffffff'); }),   // Équipe : une Ball
    icon(x => { R(x, 1, 1, 12, 12, '#e8483c'); R(x, 1, 1, 12, 1, '#ff8a80'); R(x, 11, 2, 2, 11, '#b02c34'); R(x, 1, 6, 12, 1, '#b02c34'); R(x, 2, 2, 3, 3, '#ffffff'); P(x, 3, 3, '#4a9bed'); P(x, 7, 3, '#f8d038'); P(x, 9, 3, '#58c690'); R(x, 3, 8, 8, 4, '#9fe8ff'); R(x, 3, 8, 8, 1, '#e8fbff'); }),   // Pokédex
    icon(x => { R(x, 5, 0, 4, 1, '#7a5236'); R(x, 4, 1, 1, 2, '#7a5236'); R(x, 9, 1, 1, 2, '#7a5236'); R(x, 2, 3, 10, 10, '#e0a040'); R(x, 2, 3, 10, 3, '#c9783a'); R(x, 2, 3, 10, 1, '#e89858'); R(x, 10, 6, 2, 7, '#b87828'); R(x, 4, 8, 6, 4, '#f6c868'); R(x, 4, 8, 6, 1, '#fff0b0'); R(x, 6, 5, 2, 2, '#fff8c0'); }),   // Sac
    icon(x => { R(x, 0, 2, 14, 10, '#f6eed8'); R(x, 4, 2, 1, 10, '#d2c49c'); R(x, 9, 2, 1, 10, '#d2c49c'); R(x, 1, 3, 3, 4, '#58c690'); R(x, 10, 7, 3, 4, '#4a9bed'); R(x, 5, 8, 3, 3, '#8fdca8'); for (const [i, j] of [[6, 4], [8, 4], [7, 5], [6, 6], [8, 6]]) P(x, i, j, '#e8483c'); for (const [i, j] of [[2, 9], [3, 10], [11, 4], [12, 5]]) P(x, i, j, '#7a5236'); }),   // Carte
    icon(x => { R(x, 0, 2, 14, 10, '#4a9bed'); R(x, 0, 2, 14, 2, '#2c4a9a'); R(x, 0, 11, 14, 1, '#2c6fd0'); R(x, 2, 5, 4, 5, '#ffffff'); R(x, 3, 6, 2, 2, '#ffd0a8'); R(x, 3, 5, 2, 1, '#34344e'); R(x, 3, 8, 2, 2, '#e8483c'); R(x, 8, 6, 4, 1, '#ffffff'); R(x, 8, 8, 4, 1, '#cfe6ff'); R(x, 8, 10, 3, 1, '#cfe6ff'); }),   // Carte de dresseur
    icon(x => { R(x, 6, 1, 3, 13, '#b7b3d2'); R(x, 1, 6, 13, 3, '#b7b3d2'); for (const [i, j] of [[2, 2], [10, 2], [2, 10], [10, 10]]) R(x, i, j, 3, 3, '#b7b3d2'); disc(x, 7, 7, 5, '#c9c6de'); disc(x, 7, 7, 4, '#e8e6f6'); disc(x, 7, 7, 2, '#6a6688'); P(x, 7, 7, K); }),   // Options
    icon(x => { R(x, 1, 1, 12, 12, '#4a7fd8'); R(x, 1, 1, 12, 1, '#7aa8f0'); R(x, 11, 2, 2, 11, '#2c5cc0'); R(x, 3, 1, 7, 4, '#e4e2f2'); R(x, 7, 2, 2, 2, '#4a7fd8'); R(x, 3, 8, 8, 5, '#ffffff'); R(x, 4, 10, 6, 1, '#b9d6ff'); }),   // Sauvegarder
    icon(x => { for (let j = -6; j <= 6; j++) R(x, 3, 7 + j, Math.round((6 - Math.abs(j)) * 1.6) + 1, 1, j < 0 ? '#7fe8b0' : '#58c690'); R(x, 3, 1, 1, 13, '#b8f6d0'); }),   // Reprendre
    icon(x => { for (let j = 0; j < 6; j++) R(x, 6 - j, 1 + j, (j + 1) * 2, 1, j ? '#e8483c' : '#ff8a80'); R(x, 2, 7, 10, 6, '#fdf6e0'); R(x, 10, 7, 2, 6, '#e6dcc0'); R(x, 6, 9, 2, 4, '#7a5236'); R(x, 9, 9, 2, 2, '#4a9bed'); R(x, 3, 9, 2, 2, '#4a9bed'); }),   // Écran titre
    icon(x => { for (let i = 0; i < 7; i++) { R(x, i, 5 + (i >> 1), 1, 5, '#4a9bed'); R(x, 13 - i, 5 + (i >> 1), 1, 5, '#2c4a9a'); } [[6, 2], [4, 6], [2, 10], [0, 14], [2, 10], [4, 6], [6, 2]].forEach(([sx, w], j) => R(x, sx, 1 + j, w, 1, j < 3 ? '#e2fbff' : '#b8f0ff')); }),   // Monde 3D : un cube
  ];

  /* ===================== ciel ===================== */
  const [sky, sg] = mk(C.W, C.H); const BANDS = ['#3f8fe8', '#4a9bed', '#57a8f2', '#66b5f6', '#78c1f9', '#8dcdfb', '#a4d9fd'];
  BANDS.forEach((col, i) => { const y = Math.round(i * C.H / BANDS.length), h = Math.ceil(C.H / BANDS.length); R(sg, 0, y, C.W, h, col); if (i) for (let x = 0; x < C.W; x++) { if ((x & 1) === 0) P(sg, x, y, BANDS[i - 1]); if ((x & 3) === 1) P(sg, x, y + 1, BANDS[i - 1]); if ((x & 3) === 3) P(sg, x, y - 1, col); } });
  C.sky = sky;
  const mkCloud = (w, seed, far) => { const h = 22, [c, x] = mk(w, h), n = Math.max(3, Math.round(w / 9)), pts = []; for (let i = 0; i < n; i++) { const f = i / (n - 1), r = Math.round(3 + 6 * Math.sin(Math.PI * (0.15 + 0.7 * f)) * (0.6 + 0.5 * hash(i, seed, 1))); pts.push([8 + f * (w - 16), 15 - r * 0.55, r]); }
    for (const [cx, cy, r] of pts) disc(x, cx, cy + 2, r, far ? '#8fbdee' : '#b4d6f6'); for (const [cx, cy, r] of pts) disc(x, cx, cy, r, far ? '#c4def8' : '#ffffff'); x.clearRect(0, 18, w, 8); for (let i = 4; i < w - 4; i++) if (hash(i, seed, 9) > 0.35) P(x, i, 17, far ? '#8fbdee' : '#b4d6f6'); return c; };
  C.clouds = [];
  for (let i = 0; i < 12; i++) C.clouds.push({ img: mkCloud(26 + ((hash(i, 1, 70) * 30) | 0), i + 3, true), x: hash(i, 2, 71) * 700, y: hash(i, 3, 72) * 300, f: 0.12, v: 2.5, sx: 700, sy: 300 });
  for (let i = 0; i < 9; i++) C.clouds.push({ img: mkCloud(46 + ((hash(i, 4, 73) * 50) | 0), i + 40, false), x: hash(i, 5, 74) * 900, y: hash(i, 6, 75) * 420, f: 0.38, v: 6, sx: 900, sy: 420 });
  C.cloudImgs = [mkCloud(60, 91, false), mkCloud(90, 92, false), mkCloud(40, 93, false), mkCloud(110, 94, false), mkCloud(34, 95, true), mkCloud(52, 96, true)];
})();
