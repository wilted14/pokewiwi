// Les Îles Célestes — décors, héros et Centre Pokémon dessinés en pixels par ce code ; les habitants viennent des planches pnj/foret.png et pnj/eau.png
// (fournies par le créateur du jeu). Résolution intérieure 320×180, cases de 16 pixels, comme sur une console d'autrefois.
'use strict';
const C = window.C = { W: 320, H: 180, TS: 16, MW: 110, MH: 100, OH: 58 };   // OH : hauteur du monde extérieur ; en dessous, loin, la salle du Centre Pokémon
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
  const ISL = [{ cx: 37.5, cy: 30.5, rx: 18.5, ry: 12, d: 60 }, { cx: 37.5, cy: 14, rx: 10.5, ry: 6.5, d: 42 }, { cx: 67.5, cy: 30.5, rx: 8, ry: 8.5, d: 46 }, { cx: 8.5, cy: 30.5, rx: 6.5, ry: 6, d: 38 }, { cx: 37.5, cy: 49.5, rx: 7.5, ry: 4.5, d: 32 }, { cx: 67.5, cy: 10.5, rx: 7.5, ry: 5.5, d: 40 }, { cx: 92, cy: 12.5, rx: 9.5, ry: 7.5, d: 46 }, { cx: 92, cy: 29, rx: 8.5, ry: 5, d: 38 }, { cx: 93, cy: 45, rx: 12.5, ry: 7, d: 46 }];   // la huitième : l'Île des Brumes ; la neuvième : l'Île-Cascade   // la septième : l'Île des Foudres, à l'est de l'Île de Cristal   // la sixième : l'Île de Cristal, au nord du Jardin des Nuées
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) for (let k = 0; k < ISL.length; k++) {
    const S = ISL[k], dx = (x + 0.5 - S.cx) / S.rx, dy = (y + 0.5 - S.cy) / S.ry, a = Math.atan2(dy, dx), lim = 1 + 0.06 * Math.sin(a * 3 + k * 1.7) + 0.045 * Math.sin(a * 7 + k);
    if (dx * dx + dy * dy < lim * lim) { map[I(x, y)] = GRASS; isl[I(x, y)] = k; break; }
  }
  const land = t => t !== VOID && t !== CLOUD;
  const edgeDist = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (!land(at(x + i, y + j))) return true; return false; };
  // grande allée est-ouest et nord-sud, ponts de nuages entre les îles
  for (let x = 4; x <= 63; x++) for (let y = 29; y <= 31; y++) { if (at(x, y) === VOID) { if (x > 10 && x < 62) set(x, y, CLOUD); } else set(x, y, PATH); }
  for (let y = 13; y <= 51; y++) for (let x = 36; x <= 38; x++) set(x, y, at(x, y) === VOID ? CLOUD : PATH);
  for (let y = 9; y <= 23; y++) for (let x = 66; x <= 68; x++) set(x, y, at(x, y) === VOID ? CLOUD : PATH);   // le pont de cristal et le sentier de l'Antre
  for (let x = 69; x <= 93; x++) for (let y = 11; y <= 13; y++) set(x, y, at(x, y) === VOID ? CLOUD : PATH);   // le pont d'éther, de l'Île de Cristal à l'Île des Foudres, et son allée
  for (let y = 14; y <= 48; y++) for (let x = 91; x <= 93; x++) set(x, y, at(x, y) === VOID ? CLOUD : PATH);   // vers le sud : le pont d'orage, l'Île des Brumes, la Cascade des Nuages, l'Île-Cascade
  for (let x = 86; x <= 90; x++) for (let y = 29; y <= 30; y++) if (at(x, y) !== VOID) set(x, y, PATH);          // le sentier de la Grotte des Brumes
  for (let x = 94; x <= 96; x++) for (let y = 47; y <= 48; y++) if (at(x, y) !== VOID) set(x, y, PATH);          // le sentier de l'Arène des Flots
  for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) {
    const t = at(x, y), k = isl[I(x, y)]; if (!land(t)) continue;
    if (Math.hypot(x - 37, y - 30) < 5.3) set(x, y, PLAZA);                                   // place de la fontaine
    if (k === 1 && y <= 19 && !edgeDist(x, y, 1)) set(x, y, PLAZA);                            // parvis du temple
    if (k === 3 && Math.hypot(x - 8, y - 30) < 2.7) set(x, y, PLAZA);                          // plate-forme d'arrivée
    if (k === 2 && t === GRASS && ((x + 0.5 - 68.5) / 5.6) ** 2 + ((y + 0.5 - 30) / 6.2) ** 2 < 1) set(x, y, TALL);   // Jardin des Nuées
    if (k === 4 && t === GRASS && x >= 40 && !edgeDist(x, y, 1)) set(x, y, TALL);
    if (k === 2 && Math.hypot(x - 70.5, y - 35.5) < 1.9) set(x, y, WATER);
    if (k === 6 && t === GRASS && y >= 15 && !edgeDist(x, y, 1)) set(x, y, TALL);                                // Île des Foudres : les hautes herbes du sud
    if (k === 6 && y >= 11 && Math.hypot(x + 0.5 - 92.5, y + 0.5 - 13) < 3.3) set(x, y, PLAZA);                   // le parvis de l'Arène de K6
    if (k === 8 && t === GRASS && x >= 82 && x <= 89 && y >= 40 && y <= 44 && !edgeDist(x, y, 1)) set(x, y, TALL);   // Île-Cascade : les hautes herbes du nord-ouest
    if (k === 8 && Math.hypot(x + 0.5 - 98.5, y + 0.5 - 48.5) < 2.7) set(x, y, PLAZA);                             // le parvis de l'Arène des Flots
    if (k === 8 && !edgeDist(x, y, 1) && ((x + 0.5 - 86.5) / 3.2) ** 2 + ((y + 0.5 - 47) / 2.2) ** 2 < 1) set(x, y, WATER);   // le lac suspendu
  }
  // source, ruisseau et cascade ; chemin des maisons du sud avec son petit pont
  for (let y = 34; y <= 35; y++) for (let x = 41; x <= 43; x++) set(x, y, WATER);
  let fallY = 36; for (let y = 36; y < MH && land(at(42, y)); y++) { set(42, y, WATER); fallY = y; }
  let fall2Y = 48; for (let y = 49; y < C.OH && land(at(86, y)); y++) { set(86, y, WATER); fall2Y = y; }   // le lac de l'Île-Cascade se déverse dans le vide
  for (let x = 28; x <= 47; x++) if (at(x, 38) === GRASS) set(x, 38, PATH);
  set(42, 38, BRIDGE);
  const HOUSES = C.HOUSES = [{ x: 25, y: 25, roof: 0, gym: true, box: 'Famille Cumulus. Pas de pub, merci. Sauf pour les Poké Balls.' }, { x: 26, y: 36, roof: 2, box: 'Boîte aux lettres. Une carte postale dépasse : Ici il fait beau. Normal, on est au-dessus de la pluie !' }, { x: 45, y: 36, roof: 1, shop: true, box: 'Boîte aux lettres. Elle est pleine de prospectus pour des parapluies. Personne n\'en a jamais acheté.' }];
  const CENTER = C.center = { x: 44, y: 25, door: [47, 25], out: [47, 26] };
  for (const h of HOUSES) { if (h.y < 30) for (let y = h.y + 1; y <= 28; y++) set(h.x + 2, y, PATH); else set(h.x + 2, h.y + 1, PATH); }
  for (let y = 26; y <= 28; y++) set(47, y, PATH);
  // là où se tiennent les habitants : ni arbre ni fleur
  const KEEP = C.KEEP = [[10, 30], [34, 33], [39, 21], [53, 33], [37, 48], [40, 35], [44, 34], [41, 27], [29, 26], [21, 33], [40, 24], [36, 33], [13, 29], [63, 29], [34, 17], [40, 39], [60, 28], [64, 34], [96, 28], [90, 41], [90, 47], [87, 50]], kept = (x, y, r = 0) => KEEP.some(([a, b]) => Math.abs(a - x) <= r && Math.abs(b - y) <= r);
  const nearHouse = (x, y) => HOUSES.some(h => x >= h.x - 1 && x <= h.x + 5 && y >= h.y - 4 && y <= h.y + 1) || (x >= 32 && x <= 42 && y >= 5 && y <= 13) || (x >= 43 && x <= 51 && y >= 20 && y <= 27) || (x >= 22 && x <= 32 && y >= 20 && y <= 27) || (x >= 62 && x <= 72 && y >= 3 && y <= 10) || (x >= 80 && y < 23) || (x >= 83 && x <= 91 && y >= 24 && y <= 31) || (x >= 93 && x <= 103 && y >= 40 && y <= 51);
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
  { const S = ISL[8], u = (86.5 - S.cx) / S.rx; C.falls = [C.fall, { x: 86 * 16, y: (fall2Y + 1) * 16, len: Math.round(S.d * Math.sqrt(1 - u * u) * 0.72) + 34 }]; }   // toutes les cascades qui tombent d'une île

  /* ===================== objets ===================== */
  const objs = C.objs = [];
  const block = (x, y, w = 1, h = 1) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (inb(x + i, y + j)) solid[I(x + i, y + j)] = 1; };
  const shadow = (cx, cy, rx, ry) => { lg.globalAlpha = 0.2; ell(lg, cx, cy, rx, ry, '#0c3a30'); lg.globalAlpha = 1; };
  // Poké Ball dessinée (enseigne du Centre, tapis, soins)
  const pball = C.pball = (x, cx, cy, r) => { disc(x, cx, cy, r + 1, K); disc(x, cx, cy, r, '#ffffff'); for (let j = -r; j < 0; j++) { const w = Math.floor(Math.sqrt(r * r - j * j)); R(x, cx - w, cy + j, w * 2 + 1, 1, '#e8443c'); } R(x, cx - r, cy - 1, r * 2 + 1, r > 5 ? 2 : 1, K); if (r > 2) { const q = Math.max(1, r >> 2); disc(x, cx, cy, q + 1, K); disc(x, cx, cy, q, '#ffffff'); } };
  const mixb = (a, b, k) => '#' + [1, 3, 5].map(p => Math.round(parseInt(a.substr(p, 2), 16) * (1 - k) + parseInt(b.substr(p, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  /* Les bâtiments : tous bâtis sur le même modèle, vu de face et d'un peu haut. Un grand toit à deux pentes couvert de tuiles en rangs
     (le faîtage part vers le fond), un pignon sous le toit, une façade avec sa porte au milieu. o = { w, h, wall, rise, depth, roof: [couleur, ombre, clair],
     walls: [mur, ombre, joint], post, chimney, front(x, G) } ; G donne les repères de la façade au dessin de la porte, des fenêtres et de l'enseigne. */
  const mkBuild = o => { const W = o.w, H = o.h, [c, x] = mk(W, H), cx = W >> 1, wl = 6, wr = W - 6, bot = H - 1, ey = bot - o.wall, ay = ey - o.rise, D = o.depth, xl = 1, xr = W - 2;
    const fy = X => Math.round(ay + Math.abs(X + 0.5 - cx) * o.rise / (cx - xl));   // le bord avant du toit, colonne par colonne
    const [rb, rd, rl] = o.roof, [wb, wd, wj] = o.walls, rs = mixb(rb, rd, 0.5), rsd = mixb(rd, K, 0.3), post = o.post;
    // la façade et son pignon
    for (let X = wl; X < wr; X++) { const top = Math.min(ey, fy(X) + 2); R(x, X, top, 1, bot - top, wb);
      for (let y = top; y < bot - 5; y++) { if (o.brick ? (y - ey + 400) % 5 === 0 || ((y - ey + 400) % 5 !== 0 && (X + (Math.floor((y - ey + 400) / 5) & 1) * 5) % 10 === 0) : (y - ey + 400) % 4 === 3) P(x, X, y, wj); }
      for (let k = 0; k < 4; k++) if (top + k < bot) P(x, X, top + k, mixb(wb, K, 0.34 - k * 0.07)); }   // l'ombre du toit sur le mur
    R(x, wr - 7, ey + 2, 7, bot - ey - 2, wd); for (let y = ey + 2; y < bot - 5; y++) if (o.brick ? (y - ey + 400) % 5 === 0 : (y - ey + 400) % 4 === 3) R(x, wr - 7, y, 7, 1, mixb(wd, K, 0.16));
    if (post) { for (const px of [wl, wr - 3]) { R(x, px, ey + 1, 3, bot - ey - 1, post); R(x, px, ey + 1, 1, bot - ey - 1, mixb(post, '#ffffff', 0.25)); } R(x, wl, ey, wr - wl, 2, post); R(x, wl, ey, wr - wl, 1, mixb(post, '#ffffff', 0.25)); }
    R(x, wl - 1, bot - 5, wr - wl + 2, 5, o.base || '#8f96ae'); R(x, wl - 1, bot - 5, wr - wl + 2, 1, mixb(o.base || '#8f96ae', '#ffffff', 0.4)); for (let X = wl + 5; X < wr; X += 11) R(x, X, bot - 3, 1, 3, mixb(o.base || '#8f96ae', K, 0.25));
    o.front(x, { W, H, cx, wl, wr, bot, ey, ay, fy });
    // la cheminée, plantée dans le pan de droite (dessinée avant le toit du devant, qui la recouvre en bas)
    const chim = o.chimney ? { X: cx + Math.round(W * 0.2), w: 9 } : null;
    // le toit : rangs de tuiles parallèles au bord avant, pan gauche au soleil, pan droit à l'ombre
    for (let X = xl; X <= xr; X++) { const f = fy(X), left = X < cx; for (let k = D; k >= 0; k--) { const y = f - k, row = k % 4, band = (k / 4) | 0; let col;
        if (k <= 1) col = k ? (o.trim || '#fbf6e8') : mixb(o.trim || '#fbf6e8', K, 0.22);                       // la planche de rive, claire
        else if (k >= D - 1) col = left ? rd : rsd;                                                              // le bord du fond
        else if (row === 0) col = left ? rd : rsd;                                                               // l'ombre entre deux rangs
        else if ((X + (band & 1) * 3) % 6 === 0) col = left ? mixb(rb, rd, 0.55) : mixb(rs, rsd, 0.6);           // le joint entre deux tuiles
        else if (row === 3 && left) col = rl; else col = left ? rb : rs;
        P(x, X, y, col); } }
    for (let k = 2; k < D - 1; k++) { R(x, cx - 2, ay - k, 4, 1, k % 6 === 0 ? rd : rl); P(x, cx - 2, ay - k, mixb(rl, '#ffffff', 0.35)); P(x, cx + 1, ay - k, rb); }   // le faîtage
    R(x, cx - 3, ay - 1, 6, 3, o.trim || '#fbf6e8'); R(x, cx - 3, ay + 1, 6, 1, mixb(o.trim || '#fbf6e8', K, 0.22));
    R(x, xl, fy(xl) - D, 2, D, mixb(rd, K, 0.1)); R(x, xr - 1, fy(xr) - D, 2, D, rsd);
    if (chim) { const X = chim.X, by = fy(X + 4) - Math.round(D * 0.42), top = by - 17; R(x, X, top, chim.w, 17, '#b9705a'); R(x, X + chim.w - 3, top, 3, 17, '#8f4f40'); for (let y = top + 4; y < by; y += 4) R(x, X, y, chim.w, 1, '#8f4f40'); for (let y = top + 2; y < by - 2; y += 8) { P(x, X + 3, y, '#8f4f40'); P(x, X + 3, y + 1, '#8f4f40'); }
      R(x, X - 1, top - 2, chim.w + 2, 3, '#d8d2c6'); R(x, X - 1, top, chim.w + 2, 1, '#a39c8e'); R(x, X + 1, top - 2, chim.w - 2, 1, '#f4f0e6'); R(x, X, by, chim.w, 1, rsd); }
    return outline(c); };
  // une fenêtre à croisillons (avec ou sans jardinière), une vitrine, une porte
  const win = (x, wx, wy, w, h, box, fr = '#ffffff') => { R(x, wx - 1, wy - 1, w + 2, h + 2, mixb(fr, K, 0.35)); R(x, wx, wy, w, h, fr); R(x, wx + 1, wy + 1, w - 2, h - 2, '#3f86d8'); R(x, wx + 1, wy + 1, w - 2, Math.max(2, (h - 2) >> 1), '#7fbdf5'); for (let k = 0; k < Math.min(4, h - 4); k++) P(x, wx + 2 + k, wy + h - 3 - k, '#e0f4ff'); R(x, wx + (w >> 1) - 1, wy, 2, h, fr); R(x, wx, wy + (h >> 1), w, 1, fr);
    if (box) { R(x, wx - 2, wy + h, w + 4, 4, '#9a5c34'); R(x, wx - 2, wy + h, w + 4, 1, '#c88850'); for (let k = 0; k * 4 < w + 2; k++) { R(x, wx - 1 + k * 4, wy + h - 2, 2, 2, ['#f04838', '#ffd84a', '#ff8fb0'][k % 3]); P(x, wx + 1 + k * 4, wy + h - 1, '#3fa860'); } } else { R(x, wx - 1, wy + h + 1, w + 2, 2, mixb(fr, K, 0.2)); } };
  const glassDoor = (x, dx, dy, w, h) => { R(x, dx - 2, dy - 2, w + 4, h + 2, '#585e78'); R(x, dx, dy, w, h, '#bfe6ff'); R(x, dx, dy, w, 5, '#eaf8ff'); R(x, dx + (w >> 1) - 1, dy, 2, h, '#585e78'); for (let k = 0; k < 6; k++) { P(x, dx + 2 + k, dy + h - 4 - k, '#ffffff'); P(x, dx + (w >> 1) + 3 + k, dy + h - 4 - k, '#ffffff'); } R(x, dx - 3, dy + h, w + 6, 2, '#aab0c4'); R(x, dx - 3, dy + h, w + 6, 1, '#d6dae8'); };
  const woodDoor = (x, dx, dy, w, h) => { R(x, dx - 2, dy - 2, w + 4, h + 2, '#5a3a26'); R(x, dx, dy, w, h, '#b87848'); R(x, dx, dy, w, 2, '#dca070'); R(x, dx + 2, dy + 4, w - 4, (h >> 1) - 5, '#99603a'); R(x, dx + 2, dy + (h >> 1) + 1, w - 4, (h >> 1) - 4, '#99603a'); R(x, dx + 2, dy + 4, w - 4, 1, '#7c4a2a'); R(x, dx + 2, dy + (h >> 1) + 1, w - 4, 1, '#7c4a2a'); R(x, dx + w - 4, dy + (h >> 1) - 1, 2, 2, '#f8d858'); R(x, dx - 3, dy + h, w + 6, 2, '#aab0c4'); R(x, dx - 3, dy + h, w + 6, 1, '#d6dae8'); };
  const band = (x, G, y, h, col) => { R(x, G.wl, y, G.wr - G.wl, h, col); R(x, G.wl, y, G.wr - G.wl, 1, mixb(col, '#ffffff', 0.4)); R(x, G.wl, y + h - 1, G.wr - G.wl, 1, mixb(col, K, 0.3)); R(x, G.wr - 7, y, 7, h, mixb(col, K, 0.2)); };
  // les maisons : murs clairs à colombages, toit de tuiles rouges, orangées ou roses, cheminée, jardinières
  const mkHouse = rc => mkBuild({ w: 80, h: 96, wall: 34, rise: 22, depth: 30, roof: rc, walls: ['#f7f2e4', '#e2dccb', '#e4dcc8'], post: '#a9744c', chimney: true,
    front(x, G) { woodDoor(x, 33, G.bot - 26, 14, 21); win(x, 12, G.ey + 9, 14, 12, true); win(x, 54, G.ey + 9, 14, 12, true); win(x, G.cx - 5, G.ay + 13, 10, 9, false); } });
  const ROOFS = [['#e2543e', '#a8332a', '#f58a6c'], ['#e47a36', '#ac5220', '#f7a868'], ['#d64a62', '#9c2e46', '#f08698']].map(mkHouse);
  for (const h of HOUSES) { if (h.gym || h.shop) continue; objs.push({ img: ROOFS[h.roof], x: h.x * 16 - 1, y: (h.y + 1) * 16 - 97, by: (h.y + 1) * 16 - 2 }); block(h.x, h.y - 3, 5, 4); shadow(h.x * 16 + 40, (h.y + 1) * 16, 42, 4); }
  // le Centre Pokémon : grand toit rouge, murs blancs, bandeau rouge, porte vitrée, Poké Ball au pignon
  const mkCenter = () => mkBuild({ w: 112, h: 116, wall: 40, rise: 28, depth: 36, roof: ['#e4443c', '#a82a2c', '#ff8674'], walls: ['#f8f6f0', '#e0ddd4', '#e6e2d8'], base: '#9aa0b8',
    front(x, G) { band(x, G, G.ey + 3, 5, '#e4443c'); win(x, 12, G.ey + 13, 22, 15, false); win(x, 78, G.ey + 13, 22, 15, false); glassDoor(x, 44, G.bot - 29, 24, 24);
      R(x, 40, G.bot - 37, 32, 7, '#a82a2c'); R(x, 40, G.bot - 37, 32, 5, '#e4443c'); R(x, 40, G.bot - 37, 32, 1, '#ff8674'); R(x, 55, G.bot - 36, 2, 4, '#ffffff'); R(x, 54, G.bot - 35, 4, 2, '#ffffff'); pball(x, G.cx, G.ay + 19, 9); } });
  objs.push({ img: mkCenter(), x: CENTER.x * 16 - 1, y: (CENTER.y + 1) * 16 - 117, by: (CENTER.y + 1) * 16 - 2 }); block(CENTER.x, CENTER.y - 4, 7, 5); shadow(CENTER.x * 16 + 56, (CENTER.y + 1) * 16, 58, 4);
  // l'Arène d'Aubenuée : murs de pierre taillée, toit d'ardoise brune, bandeau doré, grande porte double entre deux colonnes, blason à la montagne
  const GYM = C.gym = { x: 24, y: 25, door: [27, 25], out: [27, 26] }, MART = C.mart = { x: 45, y: 36, door: [47, 36], out: [47, 37] };
  const peak = (x, cx, top, h, col, snow) => { for (let j = 0; j < h; j++) R(x, cx - j, top + j, j * 2 + 1, 1, j < snow ? '#ffffff' : col); };
  const mkGym = () => mkBuild({ w: 112, h: 116, wall: 40, rise: 28, depth: 36, roof: ['#8c6a52', '#5a4030', '#b8947a'], walls: ['#d9d2c2', '#bdb5a2', '#bcb4a0'], brick: true, base: '#7c766a', trim: '#f2d67a',
    front(x, G) { band(x, G, G.ey + 3, 5, '#f2b838');
      for (const wx of [13, 81]) { R(x, wx - 1, G.ey + 13, 20, 16, '#5c5648'); R(x, wx, G.ey + 14, 18, 14, '#3f6ea8'); R(x, wx, G.ey + 14, 18, 5, '#7fb0e0'); for (let k = 0; k < 3; k++) R(x, wx + 4 + k * 5, G.ey + 14, 1, 14, '#5c5648'); R(x, wx - 2, G.ey + 29, 22, 2, '#a39c8a'); }
      R(x, 40, G.bot - 33, 32, 28, '#4a3222'); R(x, 42, G.bot - 31, 28, 26, '#a8743c'); R(x, 42, G.bot - 31, 28, 3, '#cc9a60'); R(x, 55, G.bot - 31, 2, 26, '#4a3222'); for (const dx of [45, 59]) { R(x, dx, G.bot - 26, 8, 8, '#8a5a2c'); R(x, dx, G.bot - 15, 8, 8, '#8a5a2c'); R(x, dx, G.bot - 26, 8, 1, '#6c4420'); R(x, dx, G.bot - 15, 8, 1, '#6c4420'); } R(x, 52, G.bot - 18, 2, 3, '#f8d858'); R(x, 58, G.bot - 18, 2, 3, '#f8d858');
      for (const px of [35, 73]) { R(x, px, G.bot - 35, 5, 30, '#efe9da'); R(x, px + 3, G.bot - 35, 2, 30, '#c9c1ae'); R(x, px - 1, G.bot - 37, 7, 3, '#f2b838'); R(x, px - 1, G.bot - 7, 7, 2, '#a39c8a'); }
      R(x, 37, G.bot - 39, 39, 3, '#efe9da'); R(x, 37, G.bot - 37, 39, 1, '#c9c1ae');
      const ex = G.cx - 13, ty = G.ay + 9; R(x, ex - 1, ty - 1, 28, 20, K); R(x, ex, ty, 26, 18, '#f2b838'); R(x, ex, ty, 26, 2, '#ffe07a'); R(x, ex, ty + 16, 26, 2, '#b88018'); peak(x, ex + 8, ty + 7, 8, '#8a7a6c', 0); peak(x, ex + 15, ty + 3, 12, '#6c5c50', 3); R(x, ex + 2, ty + 15, 22, 1, '#5c4c40'); } });
  objs.push({ img: mkGym(), x: GYM.x * 16 - 1, y: (GYM.y + 1) * 16 - 117, by: (GYM.y + 1) * 16 - 2 }); block(GYM.x, GYM.y - 4, 7, 5); shadow(GYM.x * 16 + 56, (GYM.y + 1) * 16, 58, 4);
  // la Boutique : toit de tuiles bleues, bandeau bleu, deux vitrines garnies, porte vitrée, enseigne à la Poké Ball
  const mkMart = () => mkBuild({ w: 80, h: 96, wall: 34, rise: 22, depth: 30, roof: ['#3f7fe0', '#27509f', '#8fc0fb'], walls: ['#f6f6fa', '#dfe2ee', '#e4e6f0'], base: '#9aa0b8',
    front(x, G) { band(x, G, G.ey + 3, 4, '#3f7fe0');
      for (const wx of [10, 53]) { win(x, wx, G.ey + 11, 17, 13, false); R(x, wx + 1, G.ey + 20, 15, 3, '#dfe6f4'); R(x, wx + 3, G.ey + 18, 3, 3, '#e8443c'); R(x, wx + 3, G.ey + 19, 3, 1, K); R(x, wx + 8, G.ey + 17, 3, 4, '#b070e8'); P(x, wx + 9, G.ey + 16, '#e8ecf4'); R(x, wx + 12, G.ey + 17, 3, 4, '#f0a038'); P(x, wx + 13, G.ey + 16, '#e8ecf4'); }
      glassDoor(x, 32, G.bot - 26, 16, 21); R(x, G.cx - 11, G.ay + 9, 22, 16, K); R(x, G.cx - 10, G.ay + 10, 20, 14, '#ffffff'); R(x, G.cx - 10, G.ay + 22, 20, 2, '#c9cee0'); pball(x, G.cx, G.ay + 16, 5); } });
  objs.push({ img: mkMart(), x: MART.x * 16 - 1, y: (MART.y + 1) * 16 - 97, by: (MART.y + 1) * 16 - 2 }); block(MART.x, MART.y - 3, 5, 4); shadow(MART.x * 16 + 40, (MART.y + 1) * 16, 42, 4);
  // barrières blanches des jardins, boîtes aux lettres
  const fence = (x, y) => { if (at(x, y) !== GRASS && at(x, y) !== FLOWER || solid[I(x, y)] || kept(x, y)) return; set(x, y, GRASS); const X = x * 16, Y = y * 16; lg.globalAlpha = 0.2; R(lg, X, Y + 14, 16, 2, '#0c3a30'); lg.globalAlpha = 1; R(lg, X, Y + 6, 16, 2, '#e4e8f4'); R(lg, X, Y + 8, 16, 1, '#a9aec4'); R(lg, X, Y + 11, 16, 1, '#e4e8f4'); R(lg, X, Y + 12, 16, 1, '#a9aec4');
    for (let i = 0; i < 4; i++) { R(lg, X + 1 + i * 4, Y + 3, 3, 12, '#ffffff'); R(lg, X + 3 + i * 4, Y + 4, 1, 11, '#c3c8dc'); P(lg, X + 2 + i * 4, Y + 2, '#ffffff'); P(lg, X + 1 + i * 4, Y + 15, '#7d839c'); P(lg, X + 2 + i * 4, Y + 15, '#7d839c'); } block(x, y); };
  for (const h of HOUSES) if (h.y < 30) for (const dx of [-1, 0, 1, 3, 4, 5]) fence(h.x + dx, h.y + 2);
  const mkMail = () => { const [c, x] = mk(10, 16); R(x, 4, 7, 2, 9, '#8a90a8'); R(x, 0, 0, 10, 8, '#e8443c'); R(x, 0, 0, 10, 2, '#ff8a78'); R(x, 2, 4, 6, 1, '#7a1c1c'); R(x, 8, 1, 2, 3, '#f8d038'); return outline(c); };
  const MAIL = mkMail(), mails = [];
  for (const h of HOUSES) { if (h.gym || h.shop) continue; const x = h.x + 1, y = h.y + 1; set(x, y, GRASS); objs.push({ img: MAIL, x: x * 16 + 2, y: y * 16 + 15 - 18, by: y * 16 + 15 }); block(x, y); mails.push({ x, y, txt: [h.box] }); }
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
  for (const [x, y, txt] of [[54, 28, ["Jardin des Nuées : tout droit vers l'est.", 'Les Pokémon sauvages se promènent dans les hautes herbes.']], [33, 26, ['Aubenuée', 'Première des Îles Célestes. Temple des Vents au nord.']], [49, 26, ['Centre Pokémon d\'Aubenuée', 'Soins gratuits, sourire compris.']], [26, 26, ['Arène d\'Aubenuée. Champion : Max.', 'Sa devise : "J\'aimerais bien me rappeler... mais je peux pas."']], [46, 37, ['Boutique d\'Aubenuée', 'Balls, Potions, Baies et CT. On ne rembourse pas les regrets.']]]) { objs.push({ img: SIGN, x: x * 16 + 8 - 8, y: y * 16 + 15 - 16, by: y * 16 + 15 }); block(x, y); C.signs.push({ x, y, txt }); }
  /* ---------- l'Île de Cristal ---------- */
  const quartz = (x, px, py, h, w = 5) => { for (let pass = 0; pass < 2; pass++) for (let j = 0; j < h; j++) { const k = Math.min(w, 1 + j * 2), x0 = px - (k >> 1), Y = py - h + j;
      if (!pass) { R(x, x0 - 1, Y, k + 2, 1, '#2a5a98'); if (!j) P(x, px, Y - 1, '#2a5a98'); continue; } R(x, x0, Y, k, 1, '#7fdcff'); P(x, x0, Y, '#c8f6ff'); if (k > 2) P(x, x0 + k - 1, Y, '#3aa6d8'); if (k >= 5 && j > 2 && j < h - 2) P(x, x0 + 1, Y, '#ffffff'); if (j < 2) P(x, px, Y, '#e6fbff'); } };
  const mkQGate = () => { const [c, x] = mk(18, 26); for (const [px, h, w] of [[4, 19, 5], [9, 24, 7], [14, 17, 5]]) quartz(x, px, 25, h, w); return c; };
  const QGATE = mkQGate();
  const mkMound = () => { const [c, x] = mk(96, 70);
    ell(x, 48, 50, 47, 20, '#5b4f9a'); ell(x, 48, 40, 40, 28, '#6d61ad'); ell(x, 44, 34, 32, 24, '#8275c0'); ell(x, 40, 28, 22, 16, '#978bd0'); ell(x, 36, 22, 11, 7, '#b4aae4');
    x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 80; i++) { const px = (hash(i, 3, 91) * 96) | 0, py = (hash(i, 5, 92) * 70) | 0; R(x, px, py, 2 + (i & 1), 1, i % 3 ? '#5b4f9a' : '#c2b8ee'); } R(x, 0, 66, 96, 4, '#4a3f86'); x.globalCompositeOperation = 'source-over';
    ell(x, 48, 58, 12, 16, '#27254a'); R(x, 36, 58, 25, 12, '#27254a'); ell(x, 48, 59, 9, 13, '#14102e'); R(x, 39, 59, 19, 11, '#14102e'); ell(x, 48, 64, 5, 6, '#2a3f8a'); R(x, 43, 64, 11, 6, '#2a3f8a'); ell(x, 48, 67, 3, 3, '#4f7fd0');
    for (const [px, py, h, w] of [[14, 54, 16, 5], [22, 60, 11, 5], [80, 56, 18, 7], [72, 62, 10, 5], [30, 22, 12, 5], [62, 18, 15, 7], [50, 12, 9, 5], [8, 64, 8, 3], [88, 66, 9, 3]]) quartz(x, px, py, h, w);
    return outline(c); };
  objs.push({ img: mkMound(), x: 67 * 16 + 8 - 49, y: 9 * 16 - 71, by: 9 * 16 - 2 }); block(65, 6, 5, 3); block(64, 8); block(70, 8); shadow(67 * 16 + 8, 9 * 16, 46, 4);
  for (const [x, y] of [[62, 9], [72, 10], [63, 13], [70, 14], [61, 11], [73, 8]]) if (at(x, y) === GRASS || at(x, y) === FLOWER) { set(x, y, GRASS); objs.push({ img: QGATE, x: x * 16 - 1, y: y * 16 + 15 - 26, by: y * 16 + 15, glow: [x * 16 + 8, y * 16 + 2] }); block(x, y); shadow(x * 16 + 8, y * 16 + 14, 8, 2); }
  { const x = 69, y = 10; if (at(x, y) === GRASS || at(x, y) === FLOWER) { set(x, y, GRASS); objs.push({ img: SIGN, x: x * 16, y: y * 16 + 15 - 16, by: y * 16 + 15 }); block(x, y); C.signs.push({ x, y, txt: ['Antre de Cristal', 'Un labyrinthe de quartz. On dit qu\'un Pokémon légendaire dort tout au fond.'] }); } }
  /* ---------- l'Île des Foudres : l'Arène de K6, des paratonnerres plantés dans l'herbe, un voile d'éther qui ferme le pont ---------- */
  const GYM2 = C.gym2 = { x: 89, y: 10, door: [92, 10], out: [92, 11] };
  const zap = (x, px, py, col, s = 1) => [[3, 3], [2, 3], [1, 3], [0, 6], [3, 3], [2, 3], [1, 2], [0, 1]].forEach(([a, w], j) => R(x, px + a * s, py + j * s, w * s, s, col));   // un éclair
  const mkGym2 = () => mkBuild({ w: 112, h: 116, wall: 40, rise: 28, depth: 36, roof: ['#f2c230', '#b07a14', '#ffe98a'], walls: ['#6a7290', '#4c5470', '#58607c'], base: '#33384c', trim: '#ffd84a',
    front(x, G) { band(x, G, G.ey + 3, 5, '#ffd84a'); for (let i = G.wl + 3; i < G.wr - 8; i += 8) R(x, i, G.ey + 4, 4, 3, K);
      for (const wx of [13, 81]) { R(x, wx - 1, G.ey + 13, 20, 16, K); R(x, wx, G.ey + 14, 18, 14, '#1f4a8c'); R(x, wx, G.ey + 14, 18, 5, '#3f86d8'); zap(x, wx + 6, G.ey + 17, '#ffe98a'); R(x, wx - 2, G.ey + 29, 22, 2, '#8a90a8'); }
      R(x, 40, G.bot - 33, 32, 28, K); R(x, 42, G.bot - 31, 28, 26, '#8a92b0'); R(x, 42, G.bot - 31, 28, 3, '#c9cee0'); R(x, 55, G.bot - 31, 2, 26, K);
      for (const dx of [45, 59]) { R(x, dx, G.bot - 26, 8, 19, '#6a7290'); R(x, dx, G.bot - 26, 8, 1, '#4c5470'); zap(x, dx + 1, G.bot - 21, '#ffd84a'); } R(x, 52, G.bot - 18, 2, 3, '#ffd84a'); R(x, 58, G.bot - 18, 2, 3, '#ffd84a');
      for (const px of [34, 73]) { R(x, px + 1, G.bot - 33, 3, 28, '#c9cee0'); R(x, px + 3, G.bot - 33, 1, 28, '#8a90a8'); for (let k = 0; k < 5; k++) { R(x, px - 1, G.bot - 30 + k * 5, 7, 2, '#d08840'); R(x, px - 1, G.bot - 30 + k * 5, 7, 1, '#f0b060'); } disc(x, px + 2, G.bot - 37, 3, K); disc(x, px + 2, G.bot - 37, 2, '#7fdcff'); P(x, px + 1, G.bot - 38, '#ffffff'); R(x, px - 1, G.bot - 7, 7, 2, '#33384c'); }
      const ex = G.cx - 13, ty = G.ay + 9; R(x, ex - 1, ty - 1, 28, 20, K); R(x, ex, ty, 26, 18, '#ffd84a'); R(x, ex, ty, 26, 2, '#fff6b0'); R(x, ex, ty + 16, 26, 2, '#c89a18'); zap(x, ex + 7, ty + 1, K, 2); } });
  objs.push({ img: mkGym2(), x: GYM2.x * 16 - 1, y: (GYM2.y + 1) * 16 - 117, by: (GYM2.y + 1) * 16 - 2 }); block(GYM2.x, GYM2.y - 4, 7, 5); shadow(GYM2.x * 16 + 56, (GYM2.y + 1) * 16, 58, 4);
  const mkRod = () => { const [c, x] = mk(14, 44); R(x, 3, 40, 8, 3, '#4c5470'); R(x, 4, 38, 6, 2, '#8a92b0'); R(x, 6, 8, 2, 30, '#c9cee0'); R(x, 7, 8, 1, 30, '#8a90a8'); for (const y of [14, 22, 30]) { R(x, 4, y, 6, 2, '#d08840'); R(x, 4, y, 6, 1, '#f0b060'); } R(x, 6, 4, 2, 4, '#e6ebf8'); disc(x, 7, 3, 2, '#ffd84a'); P(x, 6, 2, '#ffffff'); return outline(c); };
  const ROD = mkRod(); C.stormRods = [];
  for (const [x, y] of [[85, 9], [98, 9], [99, 13], [86, 14], [96, 14]]) if (at(x, y) === GRASS) { objs.push({ img: ROD, x: x * 16, y: y * 16 + 15 - 45, by: y * 16 + 15 }); block(x, y); shadow(x * 16 + 8, y * 16 + 14, 6, 2); C.stormRods.push([x * 16 + 8, y * 16 + 15 - 43]); }
  for (const [x, y] of [[87, 10], [87, 14], [97, 11]]) if (at(x, y) === GRASS) { objs.push({ img: LAMP, x: x * 16 + 8 - 7, y: y * 16 + 15 - 31, by: y * 16 + 15, glow: [x * 16 + 8, y * 16 - 10] }); block(x, y); }
  { const x = 88, y = 10; if (at(x, y) === GRASS) { objs.push({ img: SIGN, x: x * 16, y: y * 16 + 15 - 16, by: y * 16 + 15 }); block(x, y); C.signs.push({ x, y, txt: ['Arène des Foudres. Championne : K6.', 'Sa devise : "Tant que ça fait des étincelles, c\'est que ça marche."'] }); } }
  { const x = 84, y = 10; if (at(x, y) === GRASS) { objs.push({ img: SIGN, x: x * 16, y: y * 16 + 15 - 16, by: y * 16 + 15 }); block(x, y); C.signs.push({ x, y, txt: ['Île des Foudres', 'Ici, l\'orage ne s\'arrête jamais. Les Pokémon Électrik adorent. Les parapluies, beaucoup moins.'] }); } }
  C.seal = [[77, 11], [77, 12], [77, 13]];   // le voile d'éther, sur le pont : il ne s'ouvre qu'avec l'Orbe
  /* ---------- l'Île des Brumes (la grotte) et l'Île-Cascade (l'Arène de Toji), au sud de l'Île des Foudres ---------- */
  const GROT = C.grot = { door: [87, 28], out: [87, 29] };
  const mkGrotto = () => { const [c, x] = mk(96, 70);
    ell(x, 48, 50, 47, 20, '#34587c'); ell(x, 48, 40, 40, 28, '#44709a'); ell(x, 44, 34, 32, 24, '#5a8ab4'); ell(x, 40, 28, 22, 16, '#74a4cc'); ell(x, 36, 22, 11, 7, '#9cc4e4');
    x.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 80; i++) { const px = (hash(i, 3, 191) * 96) | 0, py = (hash(i, 5, 192) * 70) | 0; R(x, px, py, 2 + (i & 1), 1, i % 3 ? '#34587c' : '#b4d8f0'); }
    for (let i = 0; i < 34; i++) { const px = 20 + ((hash(i, 7, 193) * 48) | 0), py = 9 + ((hash(i, 9, 194) * 13) | 0); R(x, px, py, 3, 1, '#58c690'); P(x, px + 1, py - 1, '#7fe0aa'); }   // de la mousse sur le dessus
    R(x, 0, 66, 96, 4, '#28466a'); x.globalCompositeOperation = 'source-over';
    for (const fx of [19, 75]) { R(x, fx, 31, 3, 35, '#8cc8ff'); R(x, fx + 1, 31, 1, 35, '#e6f6ff'); R(x, fx - 1, 65, 5, 2, '#ffffff'); P(x, fx - 2, 66, '#ffffff'); P(x, fx + 4, 66, '#ffffff'); }   // deux filets d'eau
    ell(x, 48, 58, 12, 16, K); R(x, 36, 58, 25, 12, K); ell(x, 48, 59, 9, 13, '#0c1c30'); R(x, 39, 59, 19, 11, '#0c1c30'); ell(x, 48, 64, 5, 6, '#1f4a7a'); R(x, 43, 64, 11, 6, '#1f4a7a'); ell(x, 48, 67, 3, 3, '#58a4f0');
    return outline(c); };
  objs.push({ img: mkGrotto(), x: GROT.out[0] * 16 + 8 - 49, y: GROT.out[1] * 16 - 71, by: GROT.out[1] * 16 - 2, mist: [GROT.out[0] * 16 + 8, GROT.out[1] * 16 - 6] }); block(85, 26, 5, 3); block(84, 28); block(90, 28); shadow(GROT.out[0] * 16 + 8, GROT.out[1] * 16, 46, 4);
  const GYM3 = C.gym3 = { x: 95, y: 46, door: [98, 46], out: [98, 47] };
  const drop = (x, px, py, col, li) => { [[2, 1], [2, 1], [1, 3], [1, 3], [0, 5], [0, 5], [0, 5], [1, 3]].forEach(([a, w], j) => R(x, px + a, py + j, w, 1, col)); P(x, px + 1, py + 4, li); P(x, px + 1, py + 5, li); };   // une goutte
  const wave = (x, px, py, k, col) => { for (let i = 0; i < k; i++) { R(x, px + i * 4, py + 1, 2, 1, col); R(x, px + i * 4 + 2, py, 2, 1, col); } };   // une ligne de vagues
  const mkGym3 = () => mkBuild({ w: 112, h: 116, wall: 40, rise: 28, depth: 36, roof: ['#3f86d8', '#1f4a8c', '#a8dcff'], walls: ['#e6eef8', '#b4c6dc', '#cfdcec'], base: '#4a6a8c', trim: '#58a4f0',
    front(x, G) { band(x, G, G.ey + 3, 5, '#58a4f0'); wave(x, G.wl + 4, G.ey + 5, 23, '#ffffff');
      for (const wx of [13, 81]) { R(x, wx - 1, G.ey + 13, 20, 16, K); R(x, wx, G.ey + 14, 18, 14, '#1f4a8c'); R(x, wx, G.ey + 14, 18, 5, '#3f86d8'); wave(x, wx + 1, G.ey + 21, 4, '#a8dcff'); wave(x, wx + 1, G.ey + 24, 4, '#8cc8ff'); R(x, wx - 2, G.ey + 29, 22, 2, '#8a9ab0'); }
      R(x, 40, G.bot - 33, 32, 28, K); R(x, 42, G.bot - 31, 28, 26, '#6aa6d8'); R(x, 42, G.bot - 31, 28, 3, '#bfe4ff'); R(x, 55, G.bot - 31, 2, 26, K);
      for (const dx of [45, 59]) { R(x, dx, G.bot - 26, 8, 19, '#3f7ab8'); R(x, dx, G.bot - 26, 8, 1, '#1f4a8c'); drop(x, dx + 1, G.bot - 22, '#e6f6ff', '#8cc8ff'); } R(x, 52, G.bot - 18, 2, 3, '#ffd84a'); R(x, 58, G.bot - 18, 2, 3, '#ffd84a');
      for (const px of [33, 74]) { R(x, px, G.bot - 35, 5, 3, '#8a9ab0'); R(x, px, G.bot - 35, 5, 1, '#c4d2e4'); R(x, px + 1, G.bot - 32, 3, 27, '#8cc8ff'); R(x, px + 2, G.bot - 32, 1, 27, '#e6f6ff'); R(x, px - 1, G.bot - 6, 7, 2, '#ffffff'); }   // deux filets d'eau de part et d'autre de la porte
      const ex = G.cx - 13, ty = G.ay + 9; R(x, ex - 1, ty - 1, 28, 20, K); R(x, ex, ty, 26, 18, '#3f86d8'); R(x, ex, ty, 26, 2, '#a8dcff'); R(x, ex, ty + 16, 26, 2, '#1f4a8c'); drop(x, ex + 10, ty + 3, '#ffffff', '#a8dcff'); wave(x, ex + 3, ty + 13, 5, '#ffffff'); } });
  objs.push({ img: mkGym3(), x: GYM3.x * 16 - 1, y: (GYM3.y + 1) * 16 - 117, by: (GYM3.y + 1) * 16 - 2 }); block(GYM3.x, GYM3.y - 4, 7, 5); shadow(GYM3.x * 16 + 56, (GYM3.y + 1) * 16, 58, 4);
  const signAt = (x, y, txt) => { if (at(x, y) !== GRASS && at(x, y) !== FLOWER) return; set(x, y, GRASS); objs.push({ img: SIGN, x: x * 16, y: y * 16 + 15 - 16, by: y * 16 + 15 }); block(x, y); C.signs.push({ x, y, txt }); };
  const lampAt = (x, y) => { if (at(x, y) !== GRASS && at(x, y) !== FLOWER) return; set(x, y, GRASS); objs.push({ img: LAMP, x: x * 16 + 8 - 7, y: y * 16 + 15 - 31, by: y * 16 + 15, glow: [x * 16 + 8, y * 16 - 10] }); block(x, y); };
  signAt(94, 26, ['Île des Brumes', 'À l\'ouest : la Grotte des Brumes. On y entend l\'eau gronder, même sans pluie. Surtout sans pluie.']);
  signAt(94, 40, ['Île-Cascade', 'Ici, la pluie tombe d\'un nuage... qui est en dessous. Ne cherche pas à comprendre. Prends un parapluie.']);
  signAt(94, 46, ['Arène des Flots. Champion : Toji.', 'Sa devise : "L\'eau est calme. Moi aussi. OWEN, DESCENDS !!"']);
  for (const [x, y] of [[90, 25], [94, 31], [90, 39], [94, 44], [101, 49]]) lampAt(x, y);
  C.seal2 = [[91, 21], [92, 21], [93, 21]];   // le rideau d'orage, sur le pont du sud : le Badge Déclic l'écarte
  C.seal3 = [[91, 35], [92, 35], [93, 35]];   // le mur de brume, sur la Cascade des Nuages : il tombe quand Kyogre est calmé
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
  C.crystal = outline(cr, '#2a6aa8'); C.crystals = [[17, 24], [58, 22], [57, 39], [18, 38], [26, 12], [50, 12], [76, 20], [3, 23], [47, 47], [27, 47], [70, 42], [81, 23], [103, 35], [79, 38], [104, 26]].filter(([x, y]) => at(x, y) === VOID);

  for (let i = 0; i < map.length; i++) if (map[i] === VOID || map[i] === WATER) solid[i] = 1;
  C.cliffL = outline(cliff, '#2c2460'); C.cloudL = outline(cloud, '#86b6e4'); C.landL = outline(landC, '#1f6b58');
  C.doors = HOUSES.filter(h => !h.gym && !h.shop).map(h => ({ x: h.x + 2, y: h.y })).concat([{ x: 37, y: 12, temple: true }]);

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
  Object.assign(C.room, { x0: RX, x1: RX + RW - 1, door: CENTER.door, out: CENTER.out });

  /* ===================== l'intérieur de l'Arène : trois salles en enfilade, reliées par un tapis rouge. En bas, les rochers à pousser sur les dalles ;
     au milieu, les quatre cristaux de la mémoire ; au fond, la salle de Max. Les deux portes de pierre s'ouvrent quand l'énigme de la salle est résolue. ===================== */
  const GX = 3, GY = 58, GW = 25, GH = 16, GC = 12;   // GC : la colonne du tapis, de l'entrée jusqu'à Max
  const G_STONES = [[13, 12], [4, 14], [21, 14], [0, 11], [24, 11], [0, 15], [24, 15], [0, 9], [24, 9], [0, 4], [24, 4]], G_PILLARS = [[6, 9], [18, 9], [7, 3], [17, 3]];
  const G_PLATES = [[2, 11], [22, 11], [16, 12]], G_ROCKS = [[5, 13], [19, 14], [8, 12]], G_CRYSTALS = [[3, '#e8483c', 'rouge'], [8, '#3fb06c', 'vert'], [16, '#f8c838', 'jaune'], [21, '#4a7fd8', 'bleu']];
  const gHas = (l, i, j) => l.some(e => e[0] === i && e[1] === j);
  const gymSolid = (i, j) => j < 3 || j === 5 || j === 6 || j === 10 ? !(i === GC && j === 5) : ((i === 10 || i === 14) && j === 3) || gHas(G_STONES, i, j) || gHas(G_PILLARS, i, j);   // les deux portes (colonne du tapis) sont fermées au départ
  const mixc = (a, b, k) => '#' + [1, 3, 5].map(p => Math.round(parseInt(a.substr(p, 2), 16) * (1 - k) + parseInt(b.substr(p, 2), 16) * k).toString(16).padStart(2, '0')).join('');
  const rock = (x, px, py, s) => { ell(x, px + 8, py + 9, 8, 6, K); ell(x, px + 8, py + 8, 7, 5, '#857d70'); ell(x, px + 7, py + 7, 5, 4, '#aaa293'); ell(x, px + 6, py + 5, 2, 1, '#d8d2c4'); R(x, px + 9, py + 11, 4, 1, '#5c5648'); if (s > 0.5) { P(x, px + 11, py + 6, '#5c5648'); P(x, px + 4, py + 10, '#5c5648'); } };
  const gBricks = (x, y0, h, FW) => { R(x, 0, y0, FW, h, '#7c7468'); for (let j = 0; j * 6 + 5 <= h - 1; j++) for (let i = -1; i <= FW / 16; i++) { R(x, i * 16 + (j & 1) * 8, y0 + j * 6, 15, 5, '#8e867a'); R(x, i * 16 + (j & 1) * 8, y0 + j * 6, 15, 1, '#a69e90'); } R(x, 0, y0 + h - 2, FW, 2, '#5c5648'); };
  const gWallBand = (x, y0, top, face, FW) => { R(x, 0, y0, FW, top, '#5c5648'); R(x, 0, y0, FW, 1, '#8e867a'); for (let i = 0; i < FW; i += 16) P(x, i + 4 + ((hash(i, y0, 5) * 8) | 0), y0 + 2 + ((hash(i, y0, 6) * (top - 3)) | 0), '#746c60'); gBricks(x, y0 + top, face, FW); };   // un mur vu d'en haut : le dessus, puis la face en briques
  const gTorch = (x, bx, y) => { R(x, bx - 3, y + 11, 6, 12, K); R(x, bx - 2, y + 12, 4, 10, '#5c5648'); R(x, bx - 6, y + 7, 12, 5, K); R(x, bx - 5, y + 8, 10, 3, '#8e867a'); disc(x, bx, y + 4, 3, '#f08030'); disc(x, bx, y + 5, 2, '#f8d038'); P(x, bx, y, '#f08030'); };
  const gPlaque = (x, X, y) => { R(x, X + 3, y, 10, 7, K); R(x, X + 4, y + 1, 8, 5, '#c89858'); R(x, X + 4, y + 1, 8, 1, '#e8c080'); R(x, X + 5, y + 3, 6, 1, '#7a5236'); };
  const mkGymRoom = () => { const [c, x] = mk(GW * 16, GH * 16 + 6), FW = GW * 16, CX = GC * 16;
    for (let j = 3; j < GH; j++) for (let i = 0; i < GW; i++) { const X = i * 16, Y = j * 16, v = hash(i, j, 61), hall = j < 5 ? ['#d6c8a2', '#ccbc94', '#b09e78', '#e8dcb8'] : j < 10 ? ['#bdb4a2', '#b3aa98', '#948c7c', '#d2cab8'] : ['#c8b48c', '#c0aa82', '#a08c68', '#dccca4'];
      R(x, X, Y, 16, 16, v < 0.5 ? hall[0] : hall[1]); R(x, X, Y + 15, 16, 1, hall[2]); R(x, X + 15, Y, 1, 16, hall[2]); P(x, X + 1, Y + 1, hall[3]); if (v > 0.75) { P(x, X + 5, Y + 9, hall[2]); P(x, X + 10, Y + 5, hall[2]); } }
    // le grand mur du fond : bandeau doré, bannières, blason à la montagne, torches
    gBricks(x, 4, 44, FW); R(x, 0, 0, FW, 3, '#f2b838'); R(x, 0, 3, FW, 1, '#b88018'); R(x, 0, 44, FW, 4, '#5c5648'); R(x, 0, 44, FW, 1, '#8e867a');
    disc(x, CX + 8, 23, 17, K); disc(x, CX + 8, 23, 16, '#f2b838'); disc(x, CX + 8, 23, 13, '#ffe07a'); peak(x, CX + 8, 13, 15, '#6c5c50', 4); peak(x, CX - 1, 21, 7, '#857564', 2); peak(x, CX + 17, 21, 7, '#857564', 2);
    for (const bx of [56, 136, 264, 344]) { R(x, bx - 8, 7, 16, 3, K); R(x, bx - 7, 8, 14, 1, '#c89858'); R(x, bx - 6, 10, 12, 24, '#b8404c'); for (let k = 0; k < 6; k++) R(x, bx - 6 + k, 34 + k, 12 - k * 2, 1, '#b8404c'); R(x, bx - 6, 10, 1, 24, '#f2b838'); R(x, bx + 5, 10, 1, 24, '#f2b838'); R(x, bx - 4, 10, 2, 24, '#d05a66'); peak(x, bx, 17, 5, '#f2b838', 0); R(x, bx - 3, 25, 7, 1, '#f2b838'); }
    for (const bx of [24, 96, 168, 232, 304, 376]) gTorch(x, bx, 14);
    // les deux murs intérieurs, percés par le passage du tapis
    gWallBand(x, 80, 12, 20, FW); gWallBand(x, 160, 6, 10, FW);
    for (const [y, h] of [[80, 32], [160, 16]]) { R(x, CX, y, 16, h, '#b3aa98'); R(x, CX - 3, y, 3, h, K); R(x, CX + 16, y, 3, h, K); R(x, CX - 2, y, 1, h, '#a69e90'); R(x, CX + 17, y, 1, h, '#a69e90'); R(x, CX - 4, y + h - 4, 5, 4, '#f2b838'); R(x, CX + 15, y + h - 4, 5, 4, '#f2b838'); R(x, CX - 4, y + h - 1, 5, 1, '#b88018'); R(x, CX + 15, y + h - 1, 5, 1, '#b88018'); }
    for (const [i] of G_CRYSTALS) { const X = i * 16; R(x, X, 92, 16, 18, K); R(x, X + 1, 93, 14, 17, '#3a3630'); R(x, X + 1, 93, 14, 1, '#24201c'); P(x, X + 1, 93, K); P(x, X + 14, 93, K); R(x, X + 2, 107, 12, 3, '#a69e90'); R(x, X + 2, 107, 12, 1, '#d8d2c4'); R(x, X + 6, 112, 4, 2, '#f2b838'); }
    gPlaque(x, 11 * 16, 97); gPlaque(x, 13 * 16, 97); gPlaque(x, 11 * 16, 167); gPlaque(x, 13 * 16, 167);
    for (const bx of [88, 312]) gTorch(x, bx, 84);
    // l'estrade de Max, ses deux brasiers, et le tapis rouge
    R(x, 160, 45, 80, 20, K); R(x, 161, 46, 78, 18, '#e6dcc0'); R(x, 161, 46, 78, 2, '#f6f0dc'); R(x, 161, 61, 78, 3, '#b4a888'); R(x, 161, 59, 78, 1, '#cfc4a4');
    R(x, CX + 1, 46, 14, 197, '#b8404c'); R(x, CX + 1, 46, 1, 197, '#f2b838'); R(x, CX + 14, 46, 1, 197, '#f2b838'); R(x, CX + 2, 46, 1, 197, '#d05a66'); R(x, CX + 13, 46, 1, 197, '#8c2c38');
    for (let y = 54; y < 240; y += 16) { R(x, CX + 7, y - 2, 2, 6, '#f2b838'); R(x, CX + 5, y, 6, 2, '#f2b838'); P(x, CX + 7, y, '#b8404c'); P(x, CX + 8, y + 1, '#b8404c'); }
    for (const i of [10, 14]) { const X = i * 16, Y = 48; R(x, X + 5, Y + 6, 6, 9, K); R(x, X + 6, Y + 7, 4, 7, '#8e867a'); R(x, X + 3, Y + 13, 10, 3, K); R(x, X + 4, Y + 14, 8, 1, '#a69e90'); R(x, X + 1, Y + 2, 14, 5, K); R(x, X + 2, Y + 3, 12, 3, '#c89858'); R(x, X + 2, Y + 3, 12, 1, '#f2d090'); disc(x, X + 8, Y - 1, 4, '#f08030'); disc(x, X + 8, Y, 2, '#f8d038'); P(x, X + 8, Y - 6, '#f08030'); P(x, X + 6, Y - 5, '#f08030'); }
    // les dalles dorées (salle des rochers) et les rochers fixes
    for (const [i, j] of G_PLATES) { const X = i * 16, Y = j * 16; R(x, X + 1, Y + 1, 14, 14, '#7a6a4c'); R(x, X + 2, Y + 2, 12, 12, '#b89c5c'); R(x, X + 2, Y + 2, 12, 1, '#8a7444'); R(x, X + 2, Y + 2, 1, 12, '#8a7444'); R(x, X + 7, Y + 4, 2, 8, '#f8d038'); R(x, X + 4, Y + 7, 8, 2, '#f8d038'); R(x, X + 6, Y + 6, 4, 4, '#fff0a0'); }
    for (const [i, j] of G_STONES) rock(x, i * 16, j * 16, hash(i, j, 62));
    R(x, CX, 243, 16, 13, '#7a5236'); R(x, CX + 1, 244, 14, 11, '#b98850'); for (let j = 0; j < 4; j++) R(x, CX + 5 + j, 247 + j, 6 - j * 2 + 1, 1, '#7a5236'); R(x, CX - 2, 256, 20, 6, '#c8b48c'); R(x, CX - 2, 261, 20, 1, '#a08c68');
    return outline(c); };
  // ce qui bouge ou change dans l'Arène : rochers à pousser, portes de pierre, cristaux éteints et allumés, colonnes
  const mkGymRock = () => { const [c, x] = mk(16, 17); ell(x, 8, 9, 8, 7, '#6a5a44'); ell(x, 8, 8, 7, 6, '#a08a64'); ell(x, 7, 7, 5, 4, '#c4ae84'); ell(x, 6, 4, 2, 1, '#e8d8b0'); R(x, 9, 13, 4, 1, '#6a5a44'); P(x, 12, 6, '#6a5a44'); P(x, 3, 10, '#6a5a44'); R(x, 7, 6, 2, 6, '#f8d038'); R(x, 5, 8, 6, 2, '#f8d038'); return outline(c); };
  const mkGymGate = () => { const [c, x] = mk(16, 18); R(x, 0, 0, 16, 18, '#5c5648'); for (const i of [1, 5, 9, 13]) { R(x, i, 0, 2, 18, '#8e867a'); R(x, i, 0, 1, 18, '#b4ac9e'); } R(x, 0, 3, 16, 2, '#746c60'); R(x, 0, 13, 16, 2, '#746c60'); R(x, 0, 0, 16, 1, '#f2b838'); disc(x, 8, 9, 3, K); disc(x, 8, 9, 2, '#f2b838'); P(x, 8, 9, K); return c; };
  const mkGymCrystal = (col, lit) => { const [c, x] = mk(10, 14), b = lit ? col : mixc(col, '#4c4854', 0.6); [2, 4, 6, 8, 10, 10, 10, 10, 8, 8, 6, 6, 4, 2].forEach((w, j) => { const x0 = 5 - w / 2; R(x, x0, j, w, 1, b); R(x, x0, j, w >> 1, 1, mixc(b, '#ffffff', lit ? 0.45 : 0.2)); R(x, x0 + w - (w > 4 ? 2 : 1), j, w > 4 ? 2 : 1, 1, mixc(b, '#000000', 0.3)); }); if (lit) { R(x, 3, 4, 1, 4, '#ffffff'); P(x, 4, 3, '#ffffff'); } return outline(c); };
  const mkGymPillar = () => { const [c, x] = mk(16, 44); R(x, 0, 0, 16, 5, '#ded2b6'); R(x, 0, 0, 16, 1, '#f4ecd6'); R(x, 1, 5, 14, 2, '#b4a888'); R(x, 3, 7, 10, 30, '#cfc3a4'); R(x, 4, 7, 2, 30, '#ece2c8'); R(x, 7, 7, 1, 30, '#b8ac90'); R(x, 10, 7, 3, 30, '#a89c80'); R(x, 3, 9, 10, 2, '#f2b838'); R(x, 3, 10, 10, 1, '#b88018'); R(x, 1, 37, 14, 3, '#b4a888'); R(x, 0, 40, 16, 4, '#ded2b6'); R(x, 0, 43, 16, 1, '#a89c80'); return outline(c); };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { map[I(GX + i, GY + j)] = INDOOR; solid[I(GX + i, GY + j)] = gymSolid(i, j) ? 1 : 0; }
  { const pil = mkGymPillar(); for (const [i, j] of G_PILLARS) objs.push({ img: pil, x: (GX + i) * 16 - 1, y: (GY + j) * 16 + 16 - 45, by: (GY + j) * 16 + 15 }); }
  const gAbs = ([i, j]) => [GX + i, GY + j];
  C.gymRoom = { img: mkGymRoom(), px: GX * 16 - 1, py: GY * 16 - 1, x0: GX, x1: GX + GW - 1, mat: [GX + GC, GY + 15], door: GYM.door, out: GYM.out, max: [GX + GC, GY + 3], mew: [GX + 13, GY + 3], t1: [GX + GC, GY + 12], t2: [GX + 1, GY + 7], t3: [GX + 23, GY + 7],
    gate1: [GX + GC, GY + 10], gate2: [GX + GC, GY + 6], plates: G_PLATES.map(gAbs), rocks: G_ROCKS.map(gAbs), rockImg: mkGymRock(), gateImg: mkGymGate(),
    crystals: G_CRYSTALS.map(([i, col, name]) => ({ x: GX + i, y: GY + 6, col, name, on: mkGymCrystal(col, true), off: mkGymCrystal(col, false) })) };

  /* ===================== l'intérieur de la Boutique : un long comptoir, trois vendeurs, des rayons pleins ===================== */
  const SX = 56, SY = 63, SW = 11, SHH = 8;
  const mkShopRoom = () => { const [c, x] = mk(SW * 16, SHH * 16 + 6), FW = SW * 16;
    for (let j = 2; j < SHH; j++) for (let i = 0; i < SW; i++) { const X = i * 16, Y = j * 16; R(x, X, Y, 16, 16, (i + j) & 1 ? '#e4f0fc' : '#d6e6f8'); R(x, X, Y + 15, 16, 1, '#b4cce8'); R(x, X + 15, Y, 1, 16, '#b4cce8'); P(x, X + 1, Y + 1, '#f6faff'); }
    for (let i = 1; i <= 9; i++) { R(x, i * 16, 32, 16, 16, '#bcd4f4'); R(x, i * 16, 47, 16, 1, '#98b4dc'); R(x, i * 16 + 15, 32, 1, 16, '#a8c4e8'); }
    R(x, 0, 0, FW, 32, '#eef4fc'); R(x, 0, 0, FW, 3, '#3f7fe0'); R(x, 0, 3, FW, 1, '#2a58b0'); R(x, 0, 28, FW, 4, '#7890b4'); R(x, 0, 28, FW, 1, '#a8bcd8');
    for (const sx of [6, 62, 118]) { R(x, sx, 5, 52, 23, K); R(x, sx + 1, 6, 50, 21, '#c89858'); for (const sy of [15, 25]) R(x, sx + 1, sy, 50, 2, '#8a5a30');
      for (let k = 0; k < 14; k++) { const bx = sx + 4 + (k % 7) * 7, by = 8 + ((k / 7) | 0) * 10; if ((k + sx) % 3 === 0) { R(x, bx, by + 2, 5, 2, '#e8443c'); R(x, bx, by + 4, 5, 1, K); R(x, bx, by + 5, 5, 2, '#ffffff'); } else { R(x, bx + 1, by, 2, 2, '#e8ecf4'); R(x, bx, by + 2, 4, 5, ['#b070e8', '#f0a038', '#58c8f0', '#f06088'][(k * 5 + sx) % 4]); P(x, bx, by + 2, '#ffffff'); } } }
    for (const X of [0, 160]) { R(x, X + 1, 30, 14, 18, K); R(x, X + 2, 31, 12, 16, '#d8a878'); R(x, X + 2, 31, 12, 2, '#f0c898'); R(x, X + 2, 38, 12, 1, '#a87848'); R(x, X + 7, 31, 1, 16, '#a87848'); }
    for (const [i, j] of [[0, 5], [0, 6], [10, 5], [10, 6]]) { const X = i * 16, Y = j * 16; R(x, X + 1, Y - 2, 14, 18, K); R(x, X + 2, Y - 1, 12, 16, '#c89858'); R(x, X + 2, Y + 6, 12, 2, '#8a5a30'); R(x, X + 4, Y + 1, 3, 5, '#58c8f0'); R(x, X + 9, Y + 1, 3, 5, '#f0a038'); R(x, X + 4, Y + 9, 3, 5, '#f06088'); R(x, X + 9, Y + 9, 3, 5, '#b070e8'); }
    plant(x, 0, 126); plant(x, 160, 126);
    R(x, 64, 100, 48, 12, '#2a58b0'); R(x, 66, 102, 44, 8, '#3f7fe0'); R(x, 68, 104, 40, 4, '#8fc0fb');
    R(x, 80, 115, 16, 13, '#7a5236'); R(x, 81, 116, 14, 11, '#b98850'); for (let j = 0; j < 4; j++) R(x, 85 + j, 119 + j, 6 - j * 2 + 1, 1, '#7a5236'); R(x, 78, 128, 20, 6, '#d6e6f8'); R(x, 78, 133, 20, 1, '#98b4dc');
    return outline(c); };
  const mkShopCounter = () => { const [c, x] = mk(144, 22); R(x, 0, 0, 144, 9, '#f4f8ff'); R(x, 0, 0, 144, 2, '#ffffff'); R(x, 0, 8, 144, 1, '#b4c4dc'); R(x, 0, 9, 144, 13, '#3f7fe0'); R(x, 0, 9, 144, 2, '#8fc0fb'); R(x, 0, 19, 144, 3, '#2a58b0'); for (let i = 16; i < 144; i += 16) R(x, i, 11, 1, 8, '#3468c4');
      for (const cx of [24, 72, 120]) pball(x, cx, 15, 3); R(x, 40, 2, 14, 5, '#c9d2e4'); R(x, 40, 2, 14, 1, '#eef2fa'); R(x, 88, 1, 6, 6, '#f0a038'); R(x, 89, 0, 4, 1, '#e8ecf4'); R(x, 98, 2, 5, 5, '#58c8f0'); return outline(c); };
  for (let j = 0; j < SHH; j++) for (let i = 0; i < SW; i++) { map[I(SX + i, SY + j)] = INDOOR; solid[I(SX + i, SY + j)] = j < 2 || j === 3 || (j === 2 && (i < 1 || i > 9)) || ((i === 0 || i === 10) && j >= 5) ? 1 : 0; }
  objs.push({ img: mkShopCounter(), x: (SX + 1) * 16 - 1, y: (SY + 3) * 16 - 7, by: (SY + 3) * 16 + 15 });
  C.shopRoom = { img: mkShopRoom(), px: SX * 16 - 1, py: SY * 16 - 1, x0: SX, x1: SX + SW - 1, mat: [SX + 5, SY + 7], door: MART.door, out: MART.out, clerks: [[SX + 2, SY + 2], [SX + 5, SY + 2], [SX + 8, SY + 2]] };
  /* ===================== l'Antre de Cristal : un labyrinthe de quartz. Deux chemins partent du hall d'entrée, se rejoignent dans la grande salle,
     puis une porte étroite mène à la salle du fond, où dort Méga-Latios. Les éclats au sol sont les « hautes herbes » de la grotte. ===================== */
  const VX = 2, VY = 76, VW = 34, VH = 22, SHARD = C.SHARD = 10, vg = [];
  for (let j = 0; j < VH; j++) vg.push(new Array(VW).fill('#'));
  const carve = (x0, y0, x1, y1, ch = '.') => { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) vg[j][i] = ch; };
  carve(13, 2, 21, 5); carve(17, 6, 17, 7); carve(12, 8, 22, 12); carve(3, 3, 8, 7); carve(25, 3, 30, 7); carve(5, 8, 5, 14); carve(6, 10, 11, 10); carve(28, 8, 28, 14); carve(23, 10, 27, 10);
  carve(3, 15, 7, 20); carve(26, 15, 30, 20); carve(14, 16, 20, 20); carve(8, 18, 13, 18); carve(21, 18, 25, 18); carve(17, 21, 17, 21); carve(17, 13, 17, 15); carve(6, 12, 6, 12); carve(27, 12, 27, 12);
  carve(4, 4, 7, 6, 'g'); carve(26, 4, 29, 6, 'g'); carve(4, 16, 6, 19, 'g'); carve(27, 16, 29, 19, 'g'); carve(14, 9, 20, 11, 'g');
  const vF = (i, j) => j >= 0 && j < VH && i >= 0 && i < VW && vg[j][i] !== '#';
  const mkCave = () => { const [c, x] = mk(VW * 16, VH * 16 + 6); R(x, 0, 0, VW * 16, VH * 16 + 6, '#17132e');
    for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) { const X = i * 16, Y = j * 16, v = hash(i, j, 301);
      if (vF(i, j)) { const deep = j <= 5 && i >= 13 && i <= 21, A = deep ? ['#5d5aa6', '#5653a0', '#4a4790', '#7f7cc8'] : ['#4c4684', '#474180', '#3d3772', '#625ca0'];
        R(x, X, Y, 16, 16, v < 0.5 ? A[0] : A[1]); R(x, X, Y + 15, 16, 1, A[2]); R(x, X + 15, Y, 1, 16, A[2]); P(x, X + 1, Y + 1, A[3]);
        if (v > 0.7) { P(x, X + 5, Y + 9, A[2]); P(x, X + 10, Y + 4, A[2]); P(x, X + 11, Y + 4, A[2]); } if (v < 0.12) P(x, X + 8, Y + 7, '#9fe0ff');
        if (vg[j][i] === 'g') for (let k = 0; k < 5; k++) { const px = X + 2 + ((hash(i * 7 + k, j, 311) * 12) | 0), py = Y + 4 + ((hash(i, j * 7 + k, 312) * 10) | 0); R(x, px, py - 2, 1, 3, '#9fe0ff'); P(x, px - 1, py, '#5ab0e8'); P(x, px + 1, py, '#5ab0e8'); P(x, px, py - 3, '#ffffff'); }
        if (!vF(i, j - 1)) { x.globalAlpha = 0.4; R(x, X, Y, 16, 3, '#17132e'); x.globalAlpha = 1; } }
      else if (vF(i, j + 1)) {   // la face d'un mur de quartz, vue de devant
        R(x, X, Y, 16, 16, '#3f6fc0'); R(x, X, Y, 16, 4, '#8fd4f8'); R(x, X, Y + 4, 16, 5, '#5f9fe0'); R(x, X, Y + 13, 16, 3, '#2a4a98'); R(x, X, Y, 16, 1, '#e6fbff');
        for (let p = 0; p < 16; p++) { const f = hash(X + p, j, 321); if (f > 0.78) R(x, X + p, Y + 1, 1, 14, f > 0.9 ? '#c8f6ff' : '#2f58a8'); } }
      else {   // le dessus d'un mur : roche sombre
        R(x, X, Y, 16, 16, v < 0.5 ? '#231d48' : '#1f1a42'); if (v > 0.6) { P(x, X + 4, Y + 6, '#2f2860'); P(x, X + 11, Y + 10, '#2f2860'); }
        if (vF(i, j - 1)) R(x, X, Y, 16, 2, '#3a3470'); if (vF(i - 1, j)) R(x, X, Y, 2, 16, '#3a3470'); if (vF(i + 1, j)) R(x, X + 14, Y, 2, 16, '#3a3470'); } }
    for (let j = 1; j < VH - 1; j++) for (let i = 0; i < VW; i++) if (!vF(i, j) && !vF(i, j + 1) && !vF(i, j - 1) && hash(i, j, 331) > 0.78) quartz(x, i * 16 + 8, j * 16 + 14, 8 + ((hash(i, j, 332) * 8) | 0), 5);
    { const cx = 17 * 16 + 8, cy = 3 * 16 + 12; for (let a = 0; a < 90; a++) { const an = a / 90 * Math.PI * 2; P(x, cx + Math.cos(an) * 34, cy + Math.sin(an) * 18, a % 3 ? '#9fe0ff' : '#ffffff'); if (a % 2) P(x, cx + Math.cos(an) * 26, cy + Math.sin(an) * 13, '#7fb0f0'); } }   // le cercle de quartz où dort le gardien
    for (const i of [15, 19]) { R(x, i * 16 + 2, 15 * 16 + 3, 12, 10, K); R(x, i * 16 + 3, 15 * 16 + 4, 10, 8, '#e6fbff'); R(x, i * 16 + 5, 15 * 16 + 6, 6, 1, '#3f6fc0'); R(x, i * 16 + 5, 15 * 16 + 8, 6, 1, '#3f6fc0'); R(x, i * 16 + 5, 15 * 16 + 10, 4, 1, '#3f6fc0'); }   // deux plaques gravées
    { const X = 17 * 16, Y = 7 * 16; R(x, X + 2, Y + 3, 12, 10, '#2a4a98'); R(x, X + 3, Y + 4, 10, 8, '#7fdcff'); R(x, X + 3, Y + 4, 10, 1, '#e6fbff'); R(x, X + 6, Y + 7, 4, 2, '#ffffff'); }   // la dalle du raccourci
    { const X = 17 * 16, Y = 21 * 16; R(x, X + 1, Y + 2, 14, 14, '#8fd4f8'); R(x, X + 1, Y + 2, 14, 1, '#e6fbff'); R(x, X + 3, Y + 8, 10, 8, '#e6fbff'); }   // la lumière de la sortie
    return c; };
  for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) { const f = vg[j][i]; map[I(VX + i, VY + j)] = f === 'g' ? SHARD : INDOOR; solid[I(VX + i, VY + j)] = f === '#' ? 1 : 0; }
  const vAbs = (i, j) => [VX + i, VY + j];
  C.cave = { img: mkCave(), px: VX * 16, py: VY * 16, x0: VX, x1: VX + VW - 1, y0: VY, y1: VY + VH - 1, mat: vAbs(17, 21), door: [67, 8], out: [67, 9], boss: vAbs(17, 3), gate: vAbs(17, 13), plate: vAbs(17, 7), tA: vAbs(6, 12), tB: vAbs(27, 12), tC: vAbs(18, 8), gateImg: QGATE, barrier: [[66, 19], [67, 19], [68, 19]], grid: vg };
  C.signs.push({ x: VX + 15, y: VY + 15, txt: ['Gravé dans le quartz : Deux chemins, une seule salle. Les éclats au sol bougent... des Pokémon y vivent.'] }, { x: VX + 19, y: VY + 15, txt: ['Gravé dans le quartz : Celui qui dort au fond garde l\'Éther des îles. Ne le réveille que si ton cœur est prêt.'] });
  /* ===================== l'Arène des Foudres : quatre salles autour d'une grande dynamo. Des arcs bleus et des arcs jaunes ferment les passages,
     jamais ensemble : un interrupteur magnétique les inverse. Trois paratonnerres à charger font tomber le rideau d'éclairs de K6. ===================== */
  const KX = 42, KY = 76, KW = 19, KG = ['###################', '###################', '########...########', '########...########', '########FFF########', '##...............##', '##...............##', '##...............##', '###B###########Y###',
    '#......#####......#', '#......#####......#', '#......#####......#', '#......#####......#', '#......#####......#', '#......#####......#', '###Y###########B###', '#.................#', '#.................#', '#.................#', '#########M#########'], KH = KG.length;
  const kF = (i, j) => j >= 0 && j < KH && i >= 0 && i < KW && KG[j][i] !== '#';
  const K_SW = [[5, 8, 5], [13, 8, 5], [9, 15, -3]], K_RODS = [[1, 14], [17, 14], [9, 6]];   // les trois interrupteurs (colonne, ligne, hauteur du boîtier sur le mur) et les trois paratonnerres
  const mkArena2 = () => { const [c, x] = mk(KW * 16, KH * 16 + 6); R(x, 0, 0, KW * 16, KH * 16 + 6, '#14162a');
    for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) { const X = i * 16, Y = j * 16, v = hash(i, j, 401), ch = KG[j][i];
      if (kF(i, j)) { const A = j <= 3 ? ['#6f7194', '#696b8e', '#585a7e', '#9092b8'] : ['#4a5270', '#454c68', '#383e58', '#66709a'];
        R(x, X, Y, 16, 16, v < 0.5 ? A[0] : A[1]); R(x, X, Y + 15, 16, 1, A[2]); R(x, X + 15, Y, 1, 16, A[2]); P(x, X + 1, Y + 1, A[3]); P(x, X + 13, Y + 13, A[2]); if (v > 0.72) { P(x, X + 4, Y + 10, A[2]); P(x, X + 5, Y + 10, A[2]); }
        if (ch === 'B' || ch === 'Y') { const col = ch === 'B' ? '#4aa8ff' : '#ffd84a'; R(x, X, Y, 16, 16, '#2c3048'); R(x, X, Y, 16, 1, '#1c1e30'); R(x, X, Y + 15, 16, 1, '#1c1e30'); for (let p = 2; p < 14; p += 4) { R(x, X + p, Y + 6, 2, 1, col); R(x, X + p + 1, Y + 7, 2, 1, col); R(x, X + p, Y + 8, 2, 1, col); } }
        if (ch === 'F') { R(x, X, Y, 16, 16, '#3a3c5a'); R(x, X, Y + 6, 16, 4, K); R(x, X, Y + 7, 16, 2, '#ffd84a'); for (let p = 1; p < 16; p += 4) R(x, X + p, Y + 7, 2, 2, K); }
        if (ch === 'M') { R(x, X + 1, Y + 2, 14, 14, '#c9cee0'); R(x, X + 1, Y + 2, 14, 1, '#ffffff'); R(x, X + 3, Y + 8, 10, 8, '#ffffff'); }
        if (!kF(i, j - 1)) { x.globalAlpha = 0.35; R(x, X, Y, 16, 3, '#14162a'); x.globalAlpha = 1; } }
      else if (kF(i, j + 1)) {   // une cloison d'acier, vue de devant
        if (j > 0 && !kF(i, j - 1)) { const y0 = Y - 8; R(x, X, y0, 16, 24, '#6c7696'); R(x, X, y0, 16, 2, '#aab4d0'); R(x, X, y0 + 2, 16, 1, '#8c96b6'); R(x, X, Y + 12, 16, 4, '#474e6a'); R(x, X, Y + 11, 16, 1, '#ffd84a'); R(x, X + 15, y0, 1, 24, '#565e7c'); for (const px of [3, 11]) { P(x, X + px, y0 + 5, '#aab4d0'); P(x, X + px, y0 + 6, '#474e6a'); } }
        else { R(x, X, Y, 16, 5, '#2c3048'); R(x, X, Y, 16, 1, '#454c68'); R(x, X, Y + 5, 16, 11, '#6c7696'); R(x, X, Y + 5, 16, 1, '#aab4d0'); R(x, X, Y + 13, 16, 3, '#474e6a'); R(x, X, Y + 12, 16, 1, '#ffd84a'); R(x, X + 15, Y + 5, 1, 11, '#565e7c'); } }
      else { R(x, X, Y, 16, 16, v < 0.5 ? '#23263c' : '#202338'); if (v > 0.6) R(x, X + 3, Y + 7, 10, 1, '#2c3048'); if (kF(i, j - 1)) R(x, X, Y, 16, 2, '#33384e'); if (kF(i - 1, j)) R(x, X, Y, 2, 16, '#33384e'); if (kF(i + 1, j)) R(x, X + 14, Y, 2, 16, '#33384e'); } }
    // les bornes de chaque passage, de la couleur de son arc
    for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) { const ch = KG[j][i]; if (ch !== 'B' && ch !== 'Y') continue; const X = i * 16, Y = j * 16, col = ch === 'B' ? '#4aa8ff' : '#ffd84a', li = ch === 'B' ? '#bfe4ff' : '#fff6b0';
      for (const ex of [X - 4, X + 16]) { R(x, ex, Y + 1, 4, 15, K); R(x, ex + 1, Y + 2, 2, 13, col); R(x, ex + 1, Y + 2, 2, 2, li); } }
    for (const ex of [8 * 16 - 4, 11 * 16]) { R(x, ex, 4 * 16 - 10, 4, 26, K); R(x, ex + 1, 4 * 16 - 9, 2, 24, '#ffd84a'); R(x, ex + 1, 4 * 16 - 9, 2, 2, '#ffffff'); }   // les deux bornes du rideau de K6
    // les boîtiers des interrupteurs, deux plaques gravées dans le hall
    for (const [i, j, o] of K_SW) { const X = i * 16, Y = j * 16 + o; R(x, X + 1, Y - 1, 14, 11, K); R(x, X + 2, Y, 12, 9, '#dfe4f2'); R(x, X + 2, Y, 12, 1, '#ffffff'); R(x, X + 4, Y + 6, 8, 1, '#8a90a8'); R(x, X + 3, Y + 1, 3, 3, '#1f3a66'); R(x, X + 10, Y + 1, 3, 3, '#6a5a18'); }
    for (const i of [7, 11]) { const X = i * 16, Y = 15 * 16 - 3; R(x, X + 2, Y, 12, 10, K); R(x, X + 3, Y + 1, 10, 8, '#ffe98a'); R(x, X + 5, Y + 3, 6, 1, '#8a6a10'); R(x, X + 5, Y + 5, 6, 1, '#8a6a10'); R(x, X + 5, Y + 7, 4, 1, '#8a6a10'); }
    // la grande dynamo, vue de dessus : grilles, couronne de cuivre, rayons, cœur doré
    { const cx = 152, cy = 186; R(x, 114, 132, 76, 98, '#2c3048'); R(x, 114, 132, 76, 1, '#454c68'); R(x, 114, 229, 76, 1, '#1c1e30'); for (const [px, py] of [[118, 136], [185, 136], [118, 225], [185, 225]]) { disc(x, px, py, 2, '#8a92b0'); P(x, px - 1, py - 1, '#dfe4f2'); }
      R(x, 132, 136, 40, 14, K); R(x, 133, 137, 38, 12, '#565e7c'); for (let p = 0; p < 9; p++) R(x, 135 + p * 4, 139, 2, 8, '#23263c');
      disc(x, cx, cy, 33, K); disc(x, cx, cy, 32, '#7a84a4'); disc(x, cx, cy, 29, '#4a5270'); disc(x, cx, cy, 26, '#a86428'); disc(x, cx, cy, 25, '#d08840'); disc(x, cx, cy, 22, '#f0b060'); for (let a = 0; a < 28; a++) { const an = a / 28 * Math.PI * 2; R(x, Math.round(cx + Math.cos(an) * 23.5) - 1, Math.round(cy + Math.sin(an) * 23.5) - 1, 2, 2, '#a86428'); }
      disc(x, cx, cy, 19, K); disc(x, cx, cy, 18, '#383e58'); for (let a = 0; a < 8; a++) { const an = a / 8 * Math.PI * 2 + 0.39; for (let r = 9; r < 18; r++) P(x, Math.round(cx + Math.cos(an) * r), Math.round(cy + Math.sin(an) * r), '#8a92b0'); }
      disc(x, cx, cy, 9, K); disc(x, cx, cy, 8, '#ffd84a'); disc(x, cx, cy, 5, '#fff6b0'); zap(x, cx - 3, cy - 4, K);
      R(x, 114, cy - 3, 5, 6, K); R(x, 114, cy - 2, 4, 4, '#4aa8ff'); R(x, 185, cy - 3, 5, 6, K); R(x, 186, cy - 2, 4, 4, '#ffd84a'); }
    // le blason de K6 sur le mur du fond, et son tapis jaune
    disc(x, 152, 17, 9, K); disc(x, 152, 17, 8, '#ffd84a'); disc(x, 152, 15, 6, '#ffe98a'); zap(x, 149, 13, K);
    R(x, 9 * 16 + 2, 32, 12, 32, '#c89a18'); R(x, 9 * 16 + 3, 32, 10, 32, '#ffd84a'); R(x, 9 * 16 + 4, 32, 1, 32, '#fff6b0'); R(x, 9 * 16 + 11, 32, 1, 32, '#c89a18');
    return c; };
  const mkRodIn = on => { const [c, x] = mk(14, 34); R(x, 2, 29, 10, 4, '#33384c'); R(x, 3, 27, 8, 3, '#8a92b0'); R(x, 3, 27, 8, 1, '#c9cee0'); R(x, 6, 7, 2, 21, '#c9cee0'); R(x, 7, 7, 1, 21, '#8a90a8'); for (const y of [12, 18, 24]) { R(x, 4, y, 6, 2, on ? '#ffd84a' : '#d08840'); R(x, 4, y, 6, 1, on ? '#fff6b0' : '#f0b060'); } disc(x, 7, 4, 3, on ? '#ffd84a' : '#6c7696'); disc(x, 7, 4, 2, on ? '#fff6b0' : '#8c96b6'); P(x, 6, 3, '#ffffff'); return outline(c); };
  for (let j = 0; j < KH; j++) for (let i = 0; i < KW; i++) { map[I(KX + i, KY + j)] = INDOOR; solid[I(KX + i, KY + j)] = KG[j][i] === '#' ? 1 : 0; }
  for (const [i, j] of K_RODS) solid[I(KX + i, KY + j)] = 1;
  const kAbs = (i, j) => [KX + i, KY + j];
  C.arena2 = { img: mkArena2(), px: KX * 16, py: KY * 16, x0: KX, x1: KX + KW - 1, y0: KY, y1: KY + KH - 1, mat: kAbs(9, 19), door: GYM2.door, out: GYM2.out, k6: kAbs(9, 2), blue: [kAbs(3, 8), kAbs(15, 15)], yellow: [kAbs(15, 8), kAbs(3, 15)], curtain: [kAbs(8, 4), kAbs(9, 4), kAbs(10, 4)],
    sw: K_SW.map(([i, j, o]) => [KX + i, KY + j, o]), rods: K_RODS.map(([i, j]) => kAbs(i, j)), t: [kAbs(2, 13), kAbs(16, 13), kAbs(8, 6)], rodImg: [mkRodIn(false), mkRodIn(true)], core: [KX * 16 + 152, KY * 16 + 186], grid: KG };
  C.signs.push({ x: KX + 7, y: KY + 15, txt: ['Arène des Foudres, règle n° 1 : les arcs BLEUS et les arcs JAUNES ne brillent jamais ensemble.', 'Un interrupteur magnétique les inverse. Il y en a un par salle. Celui du hall est juste à droite.'] },
    { x: KX + 11, y: KY + 15, txt: ['Arène des Foudres, règle n° 2 : trois paratonnerres, trois gardiens. Bats un gardien, puis abaisse la manette de son paratonnerre.', 'Quand les trois brillent, le rideau d\'éclairs de K6 tombe. Signé : K6. Enfin, je crois que c\'est moi.'] });
  /* ===================== la Grotte des Brumes : trois étages reliés par des cascades. Une Pierre des Marées les inverse toutes : elles remontent,
     et un nuage emporte le dresseur vers le haut. Deux Perles de Brume à réveiller ouvrent la Porte d'Écume ; derrière, le bassin de Kyogre. ===================== */
  const flow = C.flow = new Uint8Array(MW * MH), slick = C.slick = new Uint8Array(MW * MH);   // courants (1 à 4 : sens fixe ; 5 : cascade, selon la marée) et sol mouillé
  const BX = 64, BY = 77, BW = 33, BH = 22, bg = [];
  for (let j = 0; j < BH; j++) bg.push(new Array(BW).fill('#'));
  const bcarve = (x0, y0, x1, y1, ch = '.') => { for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) bg[j][i] = ch; };
  bcarve(12, 1, 20, 2, '~'); bcarve(12, 3, 20, 3); bg[2][16] = 'k'; bg[4][16] = 'D'; bcarve(2, 5, 30, 7); bcarve(5, 8, 5, 10, 'c'); bcarve(27, 8, 27, 10, 'c');
  bcarve(2, 11, 11, 13); bcarve(21, 11, 30, 13); bcarve(12, 11, 20, 13, '~'); bcarve(16, 8, 16, 16, 'v'); bcarve(8, 14, 8, 16, 'c'); bcarve(24, 14, 24, 16, 'c');
  bcarve(2, 17, 18, 20); bcarve(21, 17, 30, 20); bg[21][10] = 'M';
  bcarve(12, 18, 17, 20, 'g'); bcarve(10, 11, 11, 13, 'g'); bcarve(29, 11, 30, 13, 'g'); bcarve(19, 5, 24, 6, 'g'); bcarve(26, 19, 30, 20, 'g');   // la brume où vivent les Pokémon sauvages
  const bF = (i, j) => j >= 0 && j < BH && i >= 0 && i < BW && bg[j][i] !== '#', bW = (i, j) => bF(i, j) && '~cvk'.includes(bg[j][i]);
  const B_ST = [[6, 17], [10, 5], [22, 17]], B_PE = [[3, 5], [29, 17]];   // les trois Pierres des Marées, les deux Perles de Brume
  const mkCave2 = () => { const [c, x] = mk(BW * 16, BH * 16 + 6); R(x, 0, 0, BW * 16, BH * 16 + 6, '#0e1c2c');
    for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const X = i * 16, Y = j * 16, v = hash(i, j, 501), ch = bg[j][i];
      if (bW(i, j)) { const deep = ch === '~' || ch === 'k'; R(x, X, Y, 16, 16, deep ? '#2c64b8' : '#4a94e8');
        for (let k = 0; k < 2; k++) { const px = X + 2 + ((hash(i, j, 510 + k) * 9) | 0), py = Y + 4 + k * 7; R(x, px, py, 4, 1, deep ? '#4a86dc' : '#8cc8ff'); R(x, px + 4, py + 1, 2, 1, deep ? '#4a86dc' : '#8cc8ff'); }
        if (!bW(i, j - 1)) { R(x, X, Y, 16, 4, '#1c3c70'); R(x, X, Y + 4, 16, 1, '#7fb8f0'); }
        if (!bW(i - 1, j)) { R(x, X, Y, 2, 16, '#1c3c70'); R(x, X + 2, Y, 1, 16, '#7fb8f0'); } if (!bW(i + 1, j)) { R(x, X + 14, Y, 2, 16, '#1c3c70'); R(x, X + 13, Y, 1, 16, '#7fb8f0'); }
        if (!bW(i, j + 1) && bF(i, j + 1)) { R(x, X, Y + 13, 16, 3, '#e6f6ff'); for (let p = 0; p < 16; p += 3) P(x, X + p, Y + 12, '#ffffff'); } }   // l'écume, là où l'eau rejoint le sol
      else if (bF(i, j)) { const A = j <= 4 ? ['#4f86a8', '#4a80a2', '#3a6a8a', '#7ab0cc'] : ['#3e6a84', '#3a6480', '#2e5068', '#5a8aa4'];
        R(x, X, Y, 16, 16, v < 0.5 ? A[0] : A[1]); R(x, X, Y + 15, 16, 1, A[2]); R(x, X + 15, Y, 1, 16, A[2]); P(x, X + 1, Y + 1, A[3]);
        if (v > 0.7) { P(x, X + 5, Y + 9, A[2]); P(x, X + 10, Y + 4, A[2]); P(x, X + 11, Y + 4, A[2]); } if (v < 0.14) { R(x, X + 6, Y + 8, 4, 1, '#7fb8f0'); R(x, X + 5, Y + 9, 6, 1, '#5a9ad8'); }   // une flaque
        if (ch === 'g') for (let k = 0; k < 4; k++) { const px = X + 3 + ((hash(i * 7 + k, j, 511) * 10) | 0), py = Y + 4 + ((hash(i, j * 7 + k, 512) * 9) | 0); R(x, px - 2, py, 5, 1, '#9fd0e4'); R(x, px - 1, py - 1, 3, 1, '#d8f0fa'); }
        if (ch === 'M') { R(x, X + 1, Y + 2, 14, 14, '#8fd4f8'); R(x, X + 1, Y + 2, 14, 1, '#e6fbff'); R(x, X + 3, Y + 8, 10, 8, '#e6fbff'); }
        if (ch === 'D') { R(x, X, Y, 16, 16, '#2a4a66'); R(x, X, Y, 16, 1, '#1c3c58'); R(x, X + 2, Y + 6, 12, 1, '#3f6a8c'); R(x, X + 2, Y + 10, 12, 1, '#3f6a8c'); }
        if (!bF(i, j - 1)) { x.globalAlpha = 0.4; R(x, X, Y, 16, 3, '#0e1c2c'); x.globalAlpha = 1; } }
      else if (bF(i, j + 1)) {   // la face d'un mur : de la roche mouillée, des filets d'eau
        R(x, X, Y, 16, 16, '#2a5a80'); R(x, X, Y, 16, 4, '#6aa6c8'); R(x, X, Y + 4, 16, 5, '#3f7aa0'); R(x, X, Y + 13, 16, 3, '#1c3c58'); R(x, X, Y, 16, 1, '#bfe4f0');
        for (let p = 0; p < 16; p++) { const q = hash(X + p, j, 521); if (q > 0.8) R(x, X + p, Y + 1, 1, 14, q > 0.92 ? '#bfe4ff' : '#22486a'); } }
      else { R(x, X, Y, 16, 16, v < 0.5 ? '#16283a' : '#132434'); if (v > 0.6) { P(x, X + 4, Y + 6, '#20384e'); P(x, X + 11, Y + 10, '#20384e'); }
        if (bF(i, j - 1)) R(x, X, Y, 16, 2, '#2a4a66'); if (bF(i - 1, j)) R(x, X, Y, 2, 16, '#2a4a66'); if (bF(i + 1, j)) R(x, X + 14, Y, 2, 16, '#2a4a66'); } }
    for (const i of [3, 13]) { const X = i * 16, Y = 16 * 16; R(x, X + 2, Y + 3, 12, 10, K); R(x, X + 3, Y + 4, 10, 8, '#e6fbff'); R(x, X + 5, Y + 6, 6, 1, '#2a5a80'); R(x, X + 5, Y + 8, 6, 1, '#2a5a80'); R(x, X + 5, Y + 10, 4, 1, '#2a5a80'); }   // deux plaques gravées
    for (const ex of [16 * 16 - 4, 17 * 16]) { R(x, ex, 4 * 16 - 9, 4, 25, K); R(x, ex + 1, 4 * 16 - 8, 2, 23, '#8cc8ff'); R(x, ex + 1, 4 * 16 - 8, 2, 2, '#ffffff'); }   // les montants de la Porte d'Écume
    return c; };
  const mkTide = up => { const [c, x] = mk(14, 23); R(x, 2, 18, 10, 4, '#2a4a66'); R(x, 3, 16, 8, 3, '#5a8aa4'); R(x, 3, 16, 8, 1, '#9fd0e4'); R(x, 5, 11, 4, 6, '#6aa6c8'); R(x, 5, 11, 1, 6, '#bfe4f0'); R(x, 8, 11, 1, 6, '#3f7aa0');
    disc(x, 7, 6, 6, up ? '#8a4ac8' : '#1f5aa8'); disc(x, 7, 6, 5, up ? '#c89af8' : '#6ab4f8'); P(x, 4, 3, '#ffffff'); P(x, 5, 3, '#ffffff');
    for (const [px, py] of up ? [[7, 3], [6, 4], [7, 4], [8, 4], [5, 5], [7, 5], [9, 5], [7, 6], [7, 7], [7, 8], [7, 9]] : [[7, 3], [7, 4], [7, 5], [7, 6], [5, 7], [7, 7], [9, 7], [6, 8], [7, 8], [8, 8], [7, 9]]) P(x, px, py, K); return outline(c); };   // la flèche dit le sens des cascades
  const mkPearl = on => { const [c, x] = mk(14, 20); R(x, 1, 15, 12, 4, '#2a4a66'); R(x, 2, 13, 10, 3, '#5a8aa4'); R(x, 2, 13, 10, 1, '#9fd0e4'); ell(x, 7, 11, 6, 3, '#d888b0'); ell(x, 7, 10, 5, 2, '#ffc8e0');
    disc(x, 7, 6, 4, on ? '#bfeeff' : '#5a6884'); disc(x, 7, 6, 3, on ? '#f2fdff' : '#7c8aa6'); P(x, 5, 4, on ? '#ffffff' : '#a8b4cc'); P(x, 6, 4, on ? '#ffffff' : '#a8b4cc'); return outline(c); };
  for (let j = 0; j < BH; j++) for (let i = 0; i < BW; i++) { const ch = bg[j][i], p = I(BX + i, BY + j); map[p] = ch === 'g' ? SHARD : INDOOR; solid[p] = ch === '#' || ch === '~' || ch === 'D' ? 1 : 0; flow[p] = ch === 'c' ? 5 : ch === 'v' ? 1 : 0; }
  for (const [i, j] of B_ST.concat(B_PE)) solid[I(BX + i, BY + j)] = 1;
  const bAbs = (i, j) => [BX + i, BY + j];
  C.cave2 = { img: mkCave2(), px: BX * 16, py: BY * 16, x0: BX, x1: BX + BW - 1, y0: BY, y1: BY + BH - 1, mat: bAbs(10, 21), door: GROT.door, out: GROT.out, boss: bAbs(16, 2), gate: bAbs(16, 4), stones: B_ST.map(([i, j]) => bAbs(i, j)), pearls: B_PE.map(([i, j]) => bAbs(i, j)),
    t: [bAbs(6, 11), bAbs(6, 5), bAbs(28, 17)], tideImg: [mkTide(false), mkTide(true)], pearlImg: [mkPearl(false), mkPearl(true)], grid: bg };
  C.signs.push({ x: BX + 3, y: BY + 16, txt: ['Gravé dans la roche : Ici, l\'eau obéit à la lune. Touche une Pierre des Marées, et toutes les cascades s\'inversent : elles remontent !', 'Une cascade qui monte t\'emporte en haut, sur un nuage. Une cascade qui descend te ramène en bas.'] },
    { x: BX + 13, y: BY + 16, txt: ['Gravé dans la roche : Deux Perles de Brume dorment dans la grotte. Réveille-les toutes les deux, et la Porte d\'Écume s\'ouvrira.', 'La grande chute du milieu descend toujours. C\'est le chemin du retour.'] });
  /* ===================== l'Arène des Flots : un pont de bois sec, puis un grand sol mouillé où l'on glisse tout droit jusqu'au prochain obstacle
     (une bouée, un nageur, un mur). Tout en haut, la porte de Toji, son bassin, et Owen qui pêche. ===================== */
  const TX = 70, TY = 58, TW = 21, T_OBS = [[15, 12], [10, 12], [17, 5], [7, 13], [9, 9], [16, 12], [5, 6], [16, 10], [13, 5]], T_TR = [[4, 8], [14, 11]], TG = [];
  for (let j = 0; j < 18; j++) { const row = []; for (let i = 0; i < TW; i++) row.push(j === 17 ? (i === 10 ? 'M' : '#') : j >= 14 ? (i >= 1 && i <= 19 ? '.' : '#') : j >= 5 ? (i >= 1 && i <= 19 ? 's' : '#') : j === 4 ? (i === 10 ? '.' : '#') : j >= 1 ? (i >= 6 && i <= 14 ? '.' : '#') : '#'); TG.push(row); }
  for (const [i, j] of T_OBS) TG[j][i] = 'o'; for (const [i, j] of T_TR) TG[j][i] = 't'; for (const [i, j] of [[6, 1], [7, 1], [13, 1], [14, 1], [6, 2], [14, 2]]) TG[j][i] = '~';
  const TH = TG.length, tF = (i, j) => j >= 0 && j < TH && i >= 0 && i < TW && TG[j][i] !== '#', tW = (i, j) => tF(i, j) && TG[j][i] === '~';
  const mkArena3 = () => { const [c, x] = mk(TW * 16, TH * 16 + 6); R(x, 0, 0, TW * 16, TH * 16 + 6, '#10243c');
    for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const X = i * 16, Y = j * 16, v = hash(i, j, 601), ch = TG[j][i];
      if (tW(i, j)) { R(x, X, Y, 16, 16, '#3f9cf0'); for (let k = 0; k < 2; k++) { const px = X + 2 + ((hash(i, j, 610 + k) * 9) | 0), py = Y + 4 + k * 7; R(x, px, py, 4, 1, '#9fd8ff'); R(x, px + 4, py + 1, 2, 1, '#9fd8ff'); }
        if (!tW(i, j - 1)) { R(x, X, Y, 16, 3, '#1f5aa8'); R(x, X, Y + 3, 16, 1, '#bfe4ff'); } if (!tW(i - 1, j)) R(x, X, Y, 2, 16, '#dfe8f2'); if (!tW(i + 1, j)) R(x, X + 14, Y, 2, 16, '#dfe8f2'); if (!tW(i, j + 1)) { R(x, X, Y + 13, 16, 3, '#dfe8f2'); R(x, X, Y + 13, 16, 1, '#ffffff'); } }
      else if (tF(i, j)) {
        if (ch === 's' || ch === 'o' || ch === 't') { R(x, X, Y, 16, 16, (i + j) & 1 ? '#a4dcf6' : '#b4e4fa'); R(x, X, Y + 15, 16, 1, '#7cc0e8'); R(x, X + 15, Y, 1, 16, '#7cc0e8'); R(x, X, Y, 16, 1, '#d8f4ff');   // une dalle mouillée, qui brille
          for (let p = 0; p < 4; p++) P(x, X + 3 + p, Y + 6 - p, '#ffffff'); if (v > 0.5) for (let p = 0; p < 3; p++) P(x, X + 9 + p, Y + 12 - p, '#eafaff'); if (v < 0.2) { R(x, X + 5, Y + 9, 5, 1, '#7cc0e8'); R(x, X + 4, Y + 10, 7, 1, '#8cd0f0'); }
          if (ch === 't') { R(x, X + 1, Y + 3, 14, 11, '#e8483c'); for (let p = 2; p < 15; p += 4) R(x, X + p, Y + 3, 2, 11, '#ffffff'); R(x, X + 1, Y + 3, 14, 1, '#ffb0a8'); R(x, X + 1, Y + 13, 14, 1, '#a82828'); } }   // la serviette d'un nageur
        else if (j >= 14) { R(x, X, Y, 16, 16, v < 0.5 ? '#c89a5c' : '#c29456'); R(x, X, Y + 7, 16, 1, '#a07840'); R(x, X, Y + 15, 16, 1, '#a07840'); R(x, X, Y, 16, 1, '#deb478'); R(x, X, Y + 8, 16, 1, '#deb478'); R(x, X + ((i * 5) % 11) + 2, Y, 1, 7, '#a07840'); R(x, X + ((i * 7 + 3) % 11) + 2, Y + 8, 1, 7, '#a07840'); P(x, X + 3, Y + 3, '#8a6430'); P(x, X + 12, Y + 11, '#8a6430');   // le pont de bois, bien sec
          if (ch === 'M') { R(x, X + 1, Y + 2, 14, 14, '#c9e4f8'); R(x, X + 1, Y + 2, 14, 1, '#ffffff'); R(x, X + 3, Y + 8, 10, 8, '#ffffff'); } }
        else { R(x, X, Y, 16, 16, v < 0.5 ? '#dfe8f2' : '#d8e2ee'); R(x, X, Y + 15, 16, 1, '#b4c6dc'); R(x, X + 15, Y, 1, 16, '#b4c6dc'); P(x, X + 1, Y + 1, '#ffffff'); if (v > 0.7) P(x, X + 9, Y + 6, '#b4c6dc'); }   // l'estrade de Toji, en pierre claire
        if (!tF(i, j - 1)) { x.globalAlpha = 0.3; R(x, X, Y, 16, 3, '#10243c'); x.globalAlpha = 1; } }
      else if (tF(i, j + 1)) {   // un mur carrelé, vu de devant
        const up = j > 0 && tF(i, j - 1), y0 = j > 0 && !up ? Y - 8 : Y; R(x, X, y0, 16, Y + 9 - y0, '#eef4fb'); R(x, X, y0, 16, up ? 1 : 2, up ? '#9fb2c8' : '#ffffff'); for (let q = y0 + 7; q < Y + 9; q += 8) R(x, X, q, 16, 1, '#c4d2e4'); R(x, X + 7, y0, 1, Y + 9 - y0, '#c4d2e4'); R(x, X + 15, y0, 1, Y + 9 - y0, '#c4d2e4');
        R(x, X, Y + 9, 16, 4, '#3f86d8'); R(x, X, Y + 9, 16, 1, '#a8dcff'); R(x, X, Y + 13, 16, 3, '#8a9ab0'); }
      else { R(x, X, Y, 16, 16, v < 0.5 ? '#1c3450' : '#19304a'); if (v > 0.6) R(x, X + 3, Y + 7, 10, 1, '#22405e'); if (tF(i, j - 1)) R(x, X, Y, 16, 2, '#34587c'); if (tF(i - 1, j)) R(x, X, Y, 2, 16, '#34587c'); if (tF(i + 1, j)) R(x, X + 14, Y, 2, 16, '#34587c'); } }
    // le tapis bleu qui mène à Toji, son blason, la flèche peinte sur la bonne planche, les deux panneaux jaunes
    R(x, 10 * 16 + 2, 2 * 16, 12, 48, '#1f5aa8'); R(x, 10 * 16 + 3, 2 * 16, 10, 48, '#3f86d8'); R(x, 10 * 16 + 4, 2 * 16, 1, 48, '#a8dcff'); R(x, 10 * 16 + 11, 2 * 16, 1, 48, '#1f5aa8');
    { const X = 7 * 16 + 3, Y = 1 * 16 + 9; R(x, X, Y, 27, 5, K); R(x, X + 1, Y + 1, 25, 3, '#ffffff'); for (let p = 3; p < 24; p += 6) R(x, X + p, Y + 1, 3, 3, '#58a4f0'); R(x, X + 21, Y + 5, 4, 5, K); R(x, X + 22, Y + 5, 2, 4, '#8a9ab0'); }   // le plongeoir d'Owen
    disc(x, 168, 5, 9, K); disc(x, 168, 5, 8, '#3f86d8'); disc(x, 168, 4, 6, '#6ab4f8'); drop(x, 166, 1, '#ffffff', '#a8dcff');
    { const X = 9 * 16, Y = 14 * 16; for (const [px, py, w] of [[7, 2, 2], [6, 3, 4], [5, 4, 6], [4, 5, 8], [7, 6, 2], [7, 7, 2], [7, 8, 2], [7, 9, 2], [7, 10, 2], [7, 11, 2]]) R(x, X + px, Y + py, w, 1, '#3f86d8'); }
    for (const i of [1, 19]) { const X = i * 16, Y = 16 * 16; R(x, X + 2, Y + 14, 12, 2, '#8a6430'); for (let q = 0; q < 12; q++) { const w = 2 + ((q * 10 / 12) | 0); R(x, X + 8 - (w >> 1), Y + 1 + q, w, 1, '#ffd84a'); } R(x, X + 7, Y + 1, 2, 1, '#fff6b0'); R(x, X + 7, Y + 5, 2, 4, K); R(x, X + 7, Y + 10, 2, 2, K); R(x, X + 2, Y + 13, 12, 1, '#c89a18'); }
    return c; };
  const mkBuoy = () => { const [c, x] = mk(16, 24); R(x, 3, 20, 10, 3, '#4a6a8c'); R(x, 4, 19, 8, 2, '#8aa6c0'); R(x, 6, 3, 4, 17, '#dfe8f2'); R(x, 6, 3, 1, 17, '#ffffff'); R(x, 9, 3, 1, 17, '#a8b8cc'); disc(x, 8, 2, 2, '#3f86d8'); P(x, 7, 1, '#a8dcff');
    disc(x, 8, 12, 6, '#e8483c'); R(x, 7, 6, 3, 3, '#ffffff'); R(x, 7, 16, 3, 3, '#ffffff'); R(x, 2, 11, 3, 3, '#ffffff'); R(x, 12, 11, 3, 3, '#ffffff'); disc(x, 8, 12, 3, '#c9d6e6'); R(x, 7, 9, 3, 7, '#dfe8f2'); R(x, 7, 9, 1, 7, '#ffffff'); P(x, 4, 8, '#ff9a90'); P(x, 5, 7, '#ff9a90'); return outline(c); };   // un poteau et sa bouée de sauvetage
  for (let j = 0; j < TH; j++) for (let i = 0; i < TW; i++) { const ch = TG[j][i], p = I(TX + i, TY + j); map[p] = INDOOR; solid[p] = ch === '#' || ch === '~' || ch === 'o' ? 1 : 0; slick[p] = ch === 's' ? 1 : 0; }
  const tAbs = (i, j) => [TX + i, TY + j]; for (const i of [1, 19]) solid[I(TX + i, TY + 16)] = 1;
  C.arena3 = { img: mkArena3(), px: TX * 16, py: TY * 16, x0: TX, x1: TX + TW - 1, y0: TY, y1: TY + TH - 1, mat: tAbs(10, 17), door: GYM3.door, out: GYM3.out, toji: tAbs(10, 1), owen: tAbs(8, 1), pool: tAbs(7, 1), t: [tAbs(4, 8), tAbs(14, 11), tAbs(12, 3)], obs: T_OBS.map(([i, j]) => tAbs(i, j)), obsImg: mkBuoy(), grid: TG };
  C.signs.push({ x: TX + 1, y: TY + 16, txt: ['ATTENTION, SOL MOUILLÉ ! Sur les dalles bleues, on glisse tout droit jusqu\'au prochain obstacle.', 'Le pont de bois est sec. Coincé ? Laisse-toi glisser jusqu\'ici et recommence.'] },
    { x: TX + 19, y: TY + 16, txt: ['Panneau jaune : les bouées arrêtent les glissades. Les nageurs aussi, mais eux, ils râlent.', 'La porte de Toji est tout en haut, au milieu. Un indice : pars de la planche marquée d\'une flèche bleue.'] });
  C.rooms = [C.room, C.gymRoom, C.shopRoom, C.cave, C.arena2, C.cave2, C.arena3];
  C.counter = (x, y) => C.room.counter(x, y) || (y === SY + 3 && x >= SX + 1 && x <= SX + 9);
  C.signs.push({ x: SX, y: SY + 5, txt: ['Un rayon de Potions. Les prix sont écrits très, très petit.'] }, { x: SX + 10, y: SY + 5, txt: ['Des Baies bien rangées. L\'une d\'elles a déjà été croquée.'] }, { x: GX + 13, y: GY + 12, txt: ['Un rocher sans signe doré. Gravé dessus : Max a été ici. Et dessous, plus petit : je crois.'] }, { x: GX + 4, y: GY + 14, txt: ['Un rocher. Il te regarde de travers. Enfin... autant qu\'un rocher le peut.'] },
    { x: GX + 11, y: GY + 10, txt: ['Salle de la Force. Trois rochers au signe doré, trois dalles dorées. Pousse chaque rocher sur une dalle, et la porte s\'ouvrira.', 'Un rocher coincé ? Sors de l\'Arène et reviens : tout se remet en place. Ici, même les rochers oublient où ils étaient.'] },
    { x: GX + 13, y: GY + 10, txt: ['Arène d\'Aubenuée. Salle 1 : la Force. Salle 2 : la Mémoire. Salle 3 : Max. Dans cet ordre. Enfin, on croit.'] },
    { x: GX + 11, y: GY + 6, txt: ['Salle de la Mémoire. Quatre cristaux, un seul ordre. Max le connaissait par cœur.', 'Aujourd\'hui, chacun de ses dresseurs n\'en garde qu\'un morceau. Bats-les : la défaite, ça rafraîchit la mémoire.'] },
    { x: GX + 13, y: GY + 6, txt: ['Gravé dans la pierre, presque effacé : "Après le ciel vient le soleil."'] });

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
    icon(x => { R(x, 1, 1, 12, 9, '#585e78'); R(x, 2, 2, 10, 7, '#9fe8ff'); R(x, 2, 2, 10, 2, '#e8fbff'); R(x, 4, 5, 2, 2, '#e8483c'); R(x, 8, 5, 2, 2, '#4a7fd8'); R(x, 6, 10, 2, 2, '#585e78'); R(x, 3, 12, 8, 2, '#8a90a8'); }),   // Boîte PC : un écran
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
