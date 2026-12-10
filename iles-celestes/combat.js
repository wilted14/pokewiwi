// Maquette « Îles Célestes » — combats 2D à l'ancienne (déroulé des jeux de la 3e génération) :
// Attaque / Sac / Pokémon / Fuite, sprites de face et de dos, barres de PV, capture, expérience.
// L'interface est dessinée par ce code ; les sprites des Pokémon viennent du dépôt PokeAPI, déjà utilisé par le jeu.
'use strict';
C.Combat = ui => {
  const { g, text, box, wrap, ico, img, ok } = ui, { W, H, R, P, ell, disc, mk, outline } = C;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k), easeOut = k => 1 - (1 - k) * (1 - k), rnd = Math.random;
  const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
  const BR = C.BR = (() => { try { return window.parent !== window && window.parent.__celeste || null; } catch (e) { return null; } })();   // le jeu 3D, quand cette page tourne dedans
  const sprites = {}, sprite = (dex, back, shiny) => { const k = (back ? 'b' : 'f') + (shiny ? 's' : '') + dex; return sprites[k] || (sprites[k] = img(SPR + (back ? 'back/' : '') + (shiny ? 'shiny/' : '') + dex + '.png')); };
  const SEQ = { shiny: [1568, 2093, 2637, 3136, 2637, 3136, 4186, 3136, 4186, 5274], shinyFar: [2093, 2637, 3136, 4186], tick: [1319], door: [330, 247], heal: [659, 784, 1047, 784, 1047, 1319, 1568], pop: [784, 1175] };
  let AC = null; const sfx = C.sfx = name => { try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume(); const vol = (BR && BR.volume ? BR.volume() : 1) * (name === 'shinyFar' ? 0.5 : 1), t0 = AC.currentTime + 0.02;
      (SEQ[name] || SEQ.shiny).forEach((f, i) => { const o = AC.createOscillator(), gn = AC.createGain(), t = t0 + i * (name === 'heal' ? 0.14 : 0.075); o.type = i % 2 ? 'triangle' : 'sine'; o.frequency.setValueAtTime(f, t); gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(0.1 * vol, t + 0.012); gn.gain.exponentialRampToValueAtTime(0.0006, t + 0.38); o.connect(gn); gn.connect(AC.destination); o.start(t); o.stop(t + 0.4); }); } catch (e) { } };
  const spriteOf = (mon, back) => { const im = sprite(mon.dex, back, mon.shiny); return back && im.complete && !im.naturalWidth ? sprite(mon.dex, false, mon.shiny) : im; };   // pas d'image de dos : celle de face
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
    'Draco-Souffle': ['Dragon', 'S', 60, 100, 20], 'Aéropique': ['Vol', 'P', 60, 0, 20], 'Rugissement': ['Normal', 'E', 0, 100, 40, { stat: 'atk' }], 'Éclat Magique': ['Fée', 'S', 80, 100, 10],
    'Picpic': ['Vol', 'P', 35, 100, 35], 'Cru-Ailes': ['Vol', 'P', 60, 100, 35], 'Vent Féérique': ['Fée', 'S', 40, 100, 30], 'Méga-Sangsue': ['Plante', 'S', 40, 100, 15], "Tranch'Herbe": ['Plante', 'P', 55, 95, 25],
    'Étonnement': ['Spectre', 'P', 30, 100, 15], 'Tornade': ['Vol', 'S', 40, 100, 35], 'Représailles': ['Ténèbres', 'P', 50, 100, 10], "Ball'Ombre": ['Spectre', 'S', 80, 100, 15], "Lame d'Air": ['Vol', 'S', 75, 95, 15], "Écras'Face": ['Normal', 'P', 40, 100, 35], 'Lutte': ['Normal', 'P', 50, 0, 1],
    'Pistolet à O': ['Eau', 'S', 40, 100, 25], "Bulles d'O": ['Eau', 'S', 65, 100, 20], 'Hydroqueue': ['Eau', 'P', 90, 90, 10], 'Choc Mental': ['Psy', 'S', 50, 100, 25], 'Rafale Psy': ['Psy', 'S', 65, 100, 20], 'Extrasenseur': ['Psy', 'S', 80, 100, 20],
    'Feinte': ['Ténèbres', 'P', 60, 0, 20], 'Poursuite': ['Ténèbres', 'P', 40, 100, 20], 'Acide': ['Poison', 'S', 40, 100, 30], 'Bomb-Beurk': ['Poison', 'S', 90, 100, 10], 'Piqûre': ['Insecte', 'P', 60, 100, 20], 'Vent Argenté': ['Insecte', 'S', 60, 100, 5], 'Bourdon': ['Insecte', 'S', 90, 100, 10],
    'Ouragan': ['Dragon', 'S', 40, 100, 20], 'Draco-Griffe': ['Dragon', 'P', 80, 100, 15], "Aile d'Acier": ['Acier', 'P', 70, 90, 25], 'Plaquage': ['Normal', 'P', 85, 100, 15], 'Giga-Sangsue': ['Plante', 'S', 75, 100, 10], 'Feuille Magik': ['Plante', 'S', 60, 0, 20], 'Bec Vrille': ['Vol', 'P', 80, 100, 20],
    'Onde de Choc': ['Électrik', 'S', 60, 0, 20], 'Roulade': ['Roche', 'P', 30, 90, 20], "Ball'Météo": ['Normal', 'S', 50, 100, 10], 'Poudreuse': ['Glace', 'S', 40, 100, 25], 'Flammèche': ['Feu', 'S', 40, 100, 25], 'Jackpot': ['Normal', 'P', 40, 100, 20], 'Coup de Boule': ['Normal', 'P', 70, 100, 15],
  };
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
    587: ['Emolga', ['Électrik', 'Vol'], [55, 75, 60, 75, 60, 103], 200, 150, ['Éclair', 'Vive-Attaque', 'Étincelle', 'Aéropique']],
  };
  C.DEX = DEX; for (const d in DEX) for (const n of DEX[d][5]) if (!MOVES[n]) console.error('attaque inconnue : ' + n + ' (' + DEX[d][0] + ')');
  const WILD_LV = {}; [[7, [334, 12, 176, 315, 200, 198, 587, 147, 371, 351, 358, 357]], [9, [468, 189, 227]], [5, [35, 39, 425, 183, 278, 580, 415, 427, 433, 527, 280, 175, 188, 417, 193]]].forEach(([l, ds]) => ds.forEach(d => { WILD_LV[d] = l; }));
  const wildLv = dex => (WILD_LV[dex] || 3) + ((rnd() * 3) | 0);   // une première route : niveaux 3 à 11 selon la rareté
  const calc = m => { const b = m.base, f = v => Math.floor((2 * v + 31) * m.lv / 100) + 5; m.max = Math.floor((2 * b[0] + 31) * m.lv / 100) + m.lv + 10; m.atk = f(b[1]); m.def = f(b[2]); m.spa = f(b[3]); m.spd = f(b[4]); m.spe = f(b[5]); };
  // dans le jeu, les espèces et leurs attaques par niveau viennent du Pokédex du monde 3D ; la table ci-dessus sert de secours
  const LEARN = {}, short = n => n.length > 13 ? n.slice(0, 12) + '.' : n;
  const addMove = v => { if (!MOVES[v.n]) MOVES[v.n] = [v.type, v.cat, v.pow, v.acc, v.pp, v.ex || {}]; return v.n; };
  const spec = dex => { if (BR && !LEARN[dex]) { const s = BR.species(dex); LEARN[dex] = s ? s.learn.filter(e => TC[e[1].type]).map(([l, v]) => [l, addMove(v)]) : []; if (s && !DEX[dex]) DEX[dex] = [s.name, s.types.filter(t => TC[t]), s.stats, s.rate, s.exp, []]; } return DEX[dex]; };
  const movesAt = (dex, lv) => { const d = spec(dex), L = LEARN[dex]; let ns = [];
    if (L && L.length) { for (const [l, n] of L) if (l <= lv && !ns.includes(n)) ns.push(n); ns = ns.slice(-4); if (!ns.some(n => MOVES[n][1] !== 'E')) { const dmg = L.map(e => e[1]).find(n => MOVES[n][1] !== 'E'); ns = [dmg || 'Charge', ...ns].slice(0, 4); } }
    else ns = lv < 12 ? d[5].slice(0, 2) : d[5].slice();
    if (!ns.length) ns = ['Charge']; return ns.map(n => ({ n, pp: MOVES[n][4] })); };
  const mkMon = (dex, lv, shiny = false, nick = null) => { const d = spec(dex), m = { dex, shiny, nick, name: (nick || d[0]).slice(0, 10), types: d[1], base: d[2], rate: d[3], bexp: d[4], lv, moves: movesAt(dex, lv), exp: lv ** 3 }; calc(m); m.hp = m.max; return m; };

  /* ---------- petites images dessinées ici ---------- */
  const icon = f => { const [c, x] = mk(14, 14); f(x); return outline(c); }, atop = (x, f) => { x.globalCompositeOperation = 'source-atop'; f(); x.globalCompositeOperation = 'source-over'; };
  const ballIcon = top => icon(x => { disc(x, 7, 7, 6, top); atop(x, () => { R(x, 0, 8, 14, 6, '#ffffff'); R(x, 0, 11, 14, 3, '#dcdcec'); R(x, 0, 6, 14, 2, '#27254a'); R(x, 3, 3, 2, 1, '#ffffff'); }); R(x, 5, 5, 4, 4, '#27254a'); R(x, 6, 6, 2, 2, '#ffffff'); });
  const potIcon = col => icon(x => { R(x, 5, 0, 4, 2, '#e4e2f2'); R(x, 6, 2, 2, 2, '#b7b3d2'); R(x, 3, 4, 8, 9, '#f4f4ff'); R(x, 3, 7, 8, 5, col); R(x, 3, 7, 8, 1, '#ffffff'); R(x, 9, 4, 2, 9, '#c9c6de'); R(x, 4, 5, 1, 2, '#ffffff'); });
  const ITEM = { potion: { n: 'Potion', heal: 20, d: 'Rend 20 PV à un Pokémon.', ic: potIcon('#b070e8') }, superpotion: { n: 'Super Potion', heal: 50, d: 'Rend 50 PV à un Pokémon.', ic: potIcon('#f0a038') },
    pokeball: { n: 'Poké Ball', ball: 1, d: 'Pour attraper un Pokémon sauvage.', ic: ballIcon('#e8483c') }, superball: { n: 'Super Ball', ball: 1.5, d: 'Plus efficace que la Poké Ball.', ic: ballIcon('#4a7fd8') } };
  /* ---------- l'aventure des Îles Célestes : elle repart de zéro, avec UN Pokémon au niveau 10 et un petit sac ---------- */
  const SAVE = BR && BR.state && BR.state.team && BR.state.team.length ? BR.state : null, ST = BR && BR.start;
  const load = s => { const m = mkMon(s.dex, s.lv, !!s.shiny, s.nick || null); m.exp = Math.max(m.exp, s.exp | 0); m.hp = clamp(s.hp | 0, 0, m.max); const mv = (s.moves || []).filter(v => MOVES[v[0]]).map(v => ({ n: v[0], pp: Math.min(v[1], MOVES[v[0]][4]) })); if (mv.length) m.moves = mv; return m; };
  const team = C.team = SAVE ? SAVE.team.map(load) : [ST ? mkMon(ST.dex, 10, !!ST.shiny, ST.nick) : mkMon(25, 10)];
  const pc = C.pc = SAVE && SAVE.box ? SAVE.box.map(load) : [];   // les Pokémon attrapés quand l'équipe est pleine
  const bag = C.bag = (SAVE && SAVE.bag || [['potion', 3], ['pokeball', 5]]).filter(e => ITEM[e[0]]).map(([id, q]) => ({ ...ITEM[id], id, q }));
  C.follow = SAVE && SAVE.follow != null ? team[SAVE.follow] || null : team[0];   // le Pokémon sorti de sa Ball, qui suit le héros (aucun : null)
  C.snapshot = () => { const ser = m => ({ dex: m.dex, shiny: m.shiny, nick: m.nick, lv: m.lv, exp: m.exp, hp: m.hp, moves: m.moves.map(v => [v.n, v.pp]) }); return { v: 1, team: team.map(ser), box: pc.map(ser), bag: bag.map(it => [it.id, it.q]), follow: team.indexOf(C.follow) }; };
  const heal = () => { for (const m of team) { m.hp = m.max; for (const v of m.moves) v.pp = MOVES[v.n][4]; } };
  for (const m of team) { sprite(m.dex, false, m.shiny); sprite(m.dex, true, m.shiny); }   // chargés d'avance ; ceux des sauvages le sont quand ils sortent des herbes
  const TRAINER = (() => { const [c, x] = mk(46, 60);   // le dresseur vu de dos, aux couleurs du héros : casquette sombre, cheveux bruns, veste rouge, sac jaune
    ell(x, 23, 20, 15, 11, '#784040'); for (let i = 0; i < 6; i++) R(x, 9 + i * 5, 29, 3, 3, '#784040'); R(x, 12, 26, 3, 2, '#a87840'); R(x, 31, 26, 3, 2, '#a87840');
    ell(x, 23, 13, 15, 11, '#34344e'); R(x, 8, 13, 31, 8, '#34344e'); ell(x, 18, 8, 9, 5, '#5a5a76'); R(x, 8, 20, 31, 2, '#1e1d36'); R(x, 19, 16, 9, 4, '#1e1d36'); R(x, 20, 17, 7, 3, '#784040');
    R(x, 6, 22, 2, 5, '#f8c090'); R(x, 38, 22, 2, 5, '#d89070'); R(x, 19, 31, 8, 4, '#f8c090'); R(x, 19, 33, 8, 2, '#d89070');
    ell(x, 23, 41, 15, 7, '#c03838'); R(x, 8, 41, 30, 19, '#c03838'); R(x, 8, 41, 3, 19, '#f86848'); R(x, 33, 39, 5, 21, '#8f2a2a'); R(x, 16, 34, 14, 3, '#383878');
    R(x, 4, 40, 5, 5, '#383878'); R(x, 4, 45, 5, 15, '#f8c090'); R(x, 37, 40, 5, 5, '#2c2c60'); R(x, 37, 45, 5, 15, '#d89070');
    R(x, 14, 39, 18, 21, '#f8d858'); R(x, 14, 39, 18, 7, '#d8b040'); R(x, 14, 45, 18, 1, '#b89838'); R(x, 28, 46, 4, 14, '#d8b040'); R(x, 14, 39, 1, 21, '#fff0a0'); R(x, 21, 49, 5, 5, '#b89838'); R(x, 22, 50, 3, 3, '#fff0a0');
    return outline(c); })();
  const [bgC, bg] = mk(W, 136);
  { const cols = ['#9fd2fb', '#aedafc', '#bde2fd', '#cdeafd', '#dcf1fe', '#eaf7ff', '#f6fbff']; cols.forEach((c, i) => { const y = Math.round(i * 136 / cols.length); R(bg, 0, y, W, Math.ceil(136 / cols.length), c); }); for (let y = 0; y < 136; y += 3) { bg.globalAlpha = 0.16; R(bg, 0, y, W, 1, '#ffffff'); } bg.globalAlpha = 0.75;
    bg.drawImage(C.cloudImgs[1], 14, 18); bg.drawImage(C.cloudImgs[0], 130, 6); bg.drawImage(C.cloudImgs[5], 250, 30); bg.drawImage(C.cloudImgs[4], 96, 50); bg.globalAlpha = 1; }
  const plat = (cx, cy, rx, ry) => { ell(g, cx, cy + 3, rx, ry, '#2f8f6a'); ell(g, cx, cy, rx, ry, '#58c690'); ell(g, cx, cy - 1, rx - 6, ry - 3, '#7fe0aa'); for (let i = 0; i < 9; i++) { const a = i * 2.4, x = cx + Math.cos(a) * (rx - 14) * 0.9, y = cy + Math.sin(a) * (ry - 4) * 0.8; P(g, x, y, '#3fae7c'); P(g, x + 1, y - 1, '#3fae7c'); P(g, x + 2, y, '#3fae7c'); } };
  const rbox = (x, y, w, h, col) => { R(g, x + 1, y, w - 2, h, col); R(g, x, y + 1, w, h - 2, col); };
  const star = (x, y) => { R(g, x + 2, y, 1, 5, '#e8a820'); R(g, x, y + 2, 5, 1, '#e8a820'); R(g, x + 1, y + 1, 3, 3, '#ffd84a'); P(g, x + 2, y + 2, '#ffffff'); };
  const tri = (x, y, col = '#e8483c') => { for (let j = 0; j < 4; j++) R(g, x + j, y + j, 1, 7 - j * 2, col); };

  /* ---------- état ---------- */
  const FOE = { cx: 236, foot: 80, s: 1 }, ME = { cx: 92, foot: 136, s: 1 };
  let B = null, script = null, onEnd = null, DT = 1 / 60, time = 0, hits = [];
  const IN = { act: false, back: false, dir: null, click: false }, fx = [];
  const side = (mon, mine) => ({ mon, mine, pos: mine ? ME : FOE, k: mine ? 0 : 1, white: 0, dx: 0, dy: 0, hide: false, clip: false, hp: mon ? mon.hp : 0, boxK: 0, st: { atk: 0, def: 0 } });
  const who = S => S.mon.name + (S.mine ? '' : ' sauvage');
  const burst = (x, y, col, n) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + rnd(), v = 30 + rnd() * 50; fx.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.25 + rnd() * 0.3, col: i % 3 ? col : '#ffffff', s: 2 + (i & 1) }); } };
  const mid = S => ({ x: S.pos.cx, y: S.pos.foot - 28 * S.pos.s });

  /* ---------- briques du déroulé (chaque « yield » attend une image) ---------- */
  function* wait(t) { while ((t -= DT) > 0) yield; }
  function* tween(t, f) { let k = 0; while (k < 1) { k = Math.min(1, k + DT / t); f(k); yield; } }
  function* say(s, auto) { const L = wrap(s, 36); for (let i = 0; i < L.length; i += 2) { const m = B.msg = { lines: L.slice(i, i + 2), n: 0 }, len = m.lines.join('').length; yield; while (m.n < len) { m.n += DT * 55; if (IN.act) m.n = len; yield; } if (auto) yield* wait(auto); else { m.arrow = true; while (!IN.act) yield; m.arrow = false; yield; } } }
  function* pick(m, slot = 'menu') { B[slot] = m; yield; for (;;) { if (IN.dir != null) { m.move(IN.dir); m.note = null; } if (IN.act) return m.sel; if (IN.back && m.back) return -1; yield; } }
  const grid = n => function (d) { const s = this.sel ^ (d === 1 || d === 2 ? 1 : 2); if (s < n) this.sel = s; }, list = n => function (d) { if (d === 3) this.sel = (this.sel + n - 1) % n; else if (d === 0) this.sel = (this.sel + 1) % n; };
  function* hpTo(S, to) { const from = S.hp; yield* tween(clamp(Math.abs(from - to) / S.mon.max, 0.18, 1) * 0.9, k => { S.hp = lerp(from, to, k); }); S.hp = to; }

  function* partyScreen(title, canBack, valid, note) { const s = { kind: 'party', title, note, sel: Math.max(0, B.cur || 0), move: list(team.length + (canBack ? 1 : 0)), back: canBack, canBack };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i === team.length) { B.screen = null; return -1; } const err = valid ? valid(i) : null; if (err) { s.note = err; continue; } B.screen = null; return i; } }
  function* bagScreen(inBattle, note, sel = 0) { const s = { kind: 'bag', sel, note, move: list(bag.length + 1), back: true };
    for (;;) { const i = yield* pick(s, 'screen'); if (i < 0 || i === bag.length) { B.screen = null; return null; } const it = bag[i];
      if (it.q <= 0) { s.note = "Tu n'en as plus !"; continue; }
      if (it.ball) { if (!inBattle) { s.note = 'À lancer en combat, pas ici.'; continue; } B.screen = null; return { k: 'ball', it }; }
      const t = yield* partyScreen('Sur quel Pokémon ?', true, j => team[j].hp <= 0 ? 'Il est K.O. : sans effet.' : team[j].hp >= team[j].max ? 'Ses PV sont déjà au maximum.' : null);
      if (t >= 0) { B.screen = null; return { k: 'item', it, t, i }; } } }

  function* sendOut(i, first) { const M = B.me, m = team[i]; B.cur = i; B.lastMove = 0; Object.assign(M, side(m, true)); yield* say(m.name + ' ! Go !', 0.2);
    if (first) { yield* tween(0.45, k => { B.heroX = -120 * ease(k); }); B.heroShow = false; }
    const b = B.ball = { x: 0, y: 0, ic: ITEM.pokeball.ic, tilt: 0 }; yield* tween(0.32, k => { b.x = lerp(20, ME.cx, k); b.y = lerp(120, ME.foot - 24, k) - Math.sin(k * Math.PI) * 26; b.tilt = Math.sin(k * 14) * 0.5; }); B.ball = null; burst(ME.cx, ME.foot - 24, '#ffffff', 12);
    yield* tween(0.3, k => { M.k = easeOut(k); M.white = 1 - k; }); M.white = 0; if (m.shiny) yield* shine(M); yield* tween(0.2, k => { M.boxK = k; }); }
  function* recall() { const M = B.me; yield* say(M.mon.name + ', reviens !', 0.25); yield* tween(0.25, k => { M.k = 1 - k; M.white = k; }); yield* tween(0.15, k => { M.boxK = 1 - k; }); }
  function* shine(S) { const O = mid(S); sfx('shiny'); for (let r = 0; r < 3; r++) { for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2 + r * 0.3; fx.push({ x: O.x + Math.cos(a) * 6, y: O.y + Math.sin(a) * 6, vx: Math.cos(a) * 62, vy: Math.sin(a) * 46, life: 0.55, col: i & 1 ? '#ffe98a' : '#ffffff', s: 1, star: true }); } yield* tween(0.34, k => { S.white = 0.75 * (1 - k); }); } S.white = 0; yield* wait(0.15); }
  function* faint(S) { yield* wait(0.25); S.clip = true; yield* tween(0.45, k => { S.dy = k * k * 90 * S.pos.s; }); S.k = 0; yield* say(who(S) + ' est K.O. !'); if (S.mine) yield* tween(0.15, k => { S.boxK = 1 - k; }); }

  function* attack(A, D, mv) { const [type, cat, pow, acc, , ex] = MOVES[mv.n], a = A.mon, d = D.mon, dir = A.mine ? 1 : -1; if (mv.pp > 0) mv.pp--;
    yield* say(who(A) + ' utilise ' + mv.n + ' !', 0.35);
    if (acc && rnd() * 100 >= acc) { yield* say('Mais ' + who(A) + ' rate sa cible !'); return; }
    if (cat === 'E') { yield* tween(0.3, k => { A.dy = -Math.sin(k * Math.PI) * 6; }); A.dy = 0; if (D.st[ex.stat] <= -6) { yield* say("Mais cela n'a aucun effet !"); return; } D.st[ex.stat]--;
      yield* tween(0.5, k => { D.white = Math.sin(k * Math.PI) * 0.6; D.dy = Math.sin(k * Math.PI * 3) * 1.5; }); D.white = D.dy = 0; yield* say((ex.stat === 'atk' ? "L'Attaque de " : 'La Défense de ') + who(D) + ' baisse !'); return; }
    const e = eff(type, d.types), T = mid(D);
    if (cat === 'P') yield* tween(0.14, k => { A.dx = dir * 14 * k; A.dy = -dir * 7 * k; });
    else { A.white = 0.8; const O = mid(A); for (let i = 0; i < 7; i++) fx.push({ x: O.x + (rnd() - 0.5) * 14, y: O.y + (rnd() - 0.5) * 14, vx: (T.x - O.x) / 0.3, vy: (T.y - O.y) / 0.3, life: 0.3 + i * 0.015, col: i & 1 ? TC[type] : '#ffffff', s: 3 }); yield* wait(0.3); A.white = 0; }
    if (e === 0) { A.dx = A.dy = 0; yield* say("Cela n'a aucun effet sur " + who(D) + '...'); return; }
    const crit = rnd() < 1 / 16, stage = v => v >= 0 ? (2 + v) / 2 : 2 / (2 - v), atk = cat === 'P' ? a.atk * stage(A.st.atk) : a.spa, def = cat === 'P' ? d.def * stage(D.st.def) : d.spd;
    const dmg = Math.max(1, Math.floor((Math.floor(Math.floor(Math.floor(2 * a.lv / 5 + 2) * pow * atk / def) / 50) + 2) * (a.types.includes(type) ? 1.5 : 1) * e * (crit ? 2 : 1) * (0.85 + rnd() * 0.15)));
    burst(T.x, T.y, TC[type], 14); B.shake = e > 1 || crit ? 0.3 : 0.14; B.flash = e > 1 ? 0.12 : 0;
    if (cat === 'P') yield* tween(0.12, k => { A.dx = dir * 14 * (1 - k); A.dy = -dir * 7 * (1 - k); }); A.dx = A.dy = 0;
    yield* tween(0.4, k => { D.hide = ((k * 8) | 0) % 2 === 0; }); D.hide = false;
    d.hp = Math.max(0, d.hp - dmg); yield* hpTo(D, d.hp);
    if (crit) yield* say('Coup critique !'); if (e > 1) yield* say("C'est super efficace !"); else if (e < 1) yield* say("Ce n'est pas très efficace..."); }

  function* throwBall(it) { const F = B.foe, f = F.mon, top = FOE.foot - 46, b = B.ball = { x: 30, y: 118, ic: it.ic, tilt: 0 }; yield* say('Tu lances une ' + it.n + ' !', 0.15);
    yield* tween(0.5, k => { b.x = lerp(30, FOE.cx, k); b.y = lerp(118, top, k) - Math.sin(k * Math.PI) * 40; b.tilt = Math.sin(k * 16) * 0.5; }); b.tilt = 0; burst(FOE.cx, top + 8, '#ffffff', 10);
    yield* tween(0.3, k => { F.k = 1 - k; F.white = k; }); F.k = 0;
    yield* tween(0.3, k => { b.y = lerp(top, FOE.foot - 8, k * k); }); yield* tween(0.22, k => { b.y = FOE.foot - 8 - Math.sin(k * Math.PI) * 7; });
    const a = Math.min(255, ((3 * f.max - 2 * f.hp) * f.rate * it.ball) / (3 * f.max)), p = a >= 255 ? 1 : Math.pow(a / 255, 0.25); let caught = true;
    for (let i = 0; i < 3; i++) { yield* wait(0.5); yield* tween(0.35, k => { b.tilt = Math.sin(k * Math.PI * 2); }); b.tilt = 0; if (rnd() > p) { caught = false; break; } }
    if (caught) { yield* wait(0.45); b.dark = true; for (let i = 0; i < 3; i++) fx.push({ x: b.x, y: b.y - 4, vx: (i - 1) * 34, vy: -46, life: 0.5, col: '#ffe98a', s: 3 }); yield* wait(0.3);
      yield* say('Et hop ! ' + f.name + ' est attrapé !'); if (team.length < 6) { team.push(f); yield* say(f.name + ' rejoint ton équipe !'); } else { pc.push(f); yield* say(f.name + ' est envoyé dans une Boîte du PC.'); } return true; }
    B.ball = null; burst(FOE.cx, FOE.foot - 26, '#ffffff', 14); yield* tween(0.25, k => { F.k = k; F.white = 1 - k; }); F.k = 1; F.white = 0; yield* say('Oh non ! ' + f.name + " s'est libéré !"); return false; }

  function* gainExp() { const m = B.me.mon, F = B.foe.mon; if (m.hp <= 0) return; let gain = Math.floor(F.bexp * F.lv / 7 * 1.5); yield* say(m.name + ' gagne ' + gain + " points d'Exp. !");
    while (gain > 0 && m.lv < 100) { const next = (m.lv + 1) ** 3, step = Math.min(gain, next - m.exp), from = m.exp; yield* tween(clamp(step / (next - m.lv ** 3), 0.12, 1) * 0.9, k => { m.exp = Math.round(lerp(from, from + step, k)); }); m.exp = from + step; gain -= step;
      if (m.exp >= next) { const old = m.max; m.lv++; calc(m); m.hp += m.max - old; B.me.hp = m.hp; const O = mid(B.me); burst(O.x, O.y, '#ffe98a', 18); yield* say(m.name + ' monte au niveau ' + m.lv + ' !'); yield* learn(m); } } }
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
        const i = yield* pick({ kind: 'moves', sel: B.lastMove || 0, move: grid(m.moves.length), back: true });
        if (i >= 0) { B.menu = null; if (m.moves[i].pp <= 0) { yield* say("Il n'y a plus de PP pour cette attaque !"); continue; } B.lastMove = i; return { k: 'move', mv: m.moves[i] }; } }
      else if (a === 1) { B.menu = null; const it = yield* bagScreen(true); if (it) return it; }
      else if (a === 2) { B.menu = null; const i = yield* partyScreen('Choisis un Pokémon.', true, j => j === B.cur ? 'Il est déjà au combat !' : team[j].hp <= 0 ? 'Il est K.O. !' : null); if (i >= 0) return { k: 'switch', i }; }
      else { B.menu = null; return { k: 'run' }; } } }

  function* battle(dex, shiny) { const F = B.foe = side(mkMon(dex, wildLv(dex), shiny), false), M = B.me = side(null, true); B.slide = 0; B.heroX = 0; B.heroShow = true; B.msg = { lines: [], n: 0 };
    yield* tween(0.9, k => { B.slide = easeOut(k); }); yield* tween(0.2, k => { F.boxK = k; }); if (shiny) yield* shine(F); yield* say('Un ' + F.mon.name + ' sauvage apparaît !'); if (shiny) yield* say('Il scintille... C\'est un Pokémon chromatique !');
    yield* sendOut(team.findIndex(m => m.hp > 0), true);
    const prio = mv => (MOVES[mv.n][5] || {}).prio || 0, foeMove = () => { const l = F.mon.moves.filter(v => v.pp > 0); return l.length ? l[(rnd() * l.length) | 0] : { n: 'Lutte', pp: 1 }; };
    for (let tries = 0; ;) { const a = yield* choose(); let foeActs = true;
      if (a.k === 'run') { tries++; if (M.mon.spe >= F.mon.spe || rnd() < 0.45 + 0.2 * tries) { yield* say('Tu prends la fuite !'); return 'fuite'; } yield* say('Impossible de fuir !'); }
      else if (a.k === 'switch') { yield* recall(); yield* sendOut(a.i); }
      else if (a.k === 'item') { a.it.q--; const m = team[a.t], to = Math.min(m.max, m.hp + a.it.heal), gain = to - m.hp; yield* say('Tu utilises une ' + a.it.n + '.', 0.4); m.hp = to; if (a.t === B.cur) yield* hpTo(M, to); yield* say(m.name + ' récupère ' + gain + ' PV.'); }
      else if (a.k === 'ball') { a.it.q--; if (yield* throwBall(a.it)) return 'capture'; }
      else { const fm = foeMove(), first = prio(a.mv) !== prio(fm) ? prio(a.mv) > prio(fm) : M.mon.spe !== F.mon.spe ? M.mon.spe > F.mon.spe : rnd() < 0.5; foeActs = false;
        for (const [A, D, mv] of first ? [[M, F, a.mv], [F, M, fm]] : [[F, M, fm], [M, F, a.mv]]) { if (A.mon.hp <= 0) continue; yield* attack(A, D, mv); if (D.mon.hp <= 0) { yield* faint(D); break; } } }
      if (foeActs && F.mon.hp > 0) { yield* attack(F, M, foeMove()); if (M.mon.hp <= 0) yield* faint(M); }
      if (F.mon.hp <= 0) { yield* gainExp(); return 'victoire'; }
      if (M.mon.hp <= 0) { if (team.every(m => m.hp <= 0)) { yield* say("Tu n'as plus de Pokémon en forme..."); yield* say('Tout devient blanc... Tu te réveilles près de la fontaine, tes Pokémon soignés.'); heal(); return 'ko'; }
        const i = yield* partyScreen('Qui envoyer au combat ?', false, j => team[j].hp <= 0 ? 'Il est K.O. !' : null); yield* sendOut(i); } } }
  // hors combat : les mêmes écrans, ouverts depuis le menu
  function* soloTeam() { yield* partyScreen('Qui te suit ?', true, j => { const m = team[j]; if (C.follow === m) { C.follow = null; sfx('door'); return m.name + ' rentre se reposer.'; } C.follow = m; sfx('pop'); return m.name + ' te suit !'; }, 'Choisis qui sort de sa Ball.'); }
  function* soloBag() { let note = null, sel = 0; for (;;) { const a = yield* bagScreen(false, note, sel); if (!a) return; const m = team[a.t], to = Math.min(m.max, m.hp + a.it.heal); note = m.name + ' récupère ' + (to - m.hp) + ' PV.'; sel = a.i; a.it.q--; m.hp = to; } }

  /* ---------- dessin ---------- */
  const drawSpr = (S) => { const im = S.mon ? spriteOf(S.mon, S.mine) : null, { cx, foot, s } = S.pos; if (!im || S.hide || S.k <= 0) return; if (!ok(im)) { disc(g, cx, foot - 16 * s, 10 * s, '#ffffff'); return; }
    const b = bbox(im), z = s * S.k, w = im.naturalWidth * z, h = im.naturalHeight * z, ft = S.mine ? Math.max(foot, 42 + (b.y1 - b.y0) * s) : foot, x = Math.round(cx - (b.x0 + b.x1) / 2 * z + S.dx), y = Math.round(ft - b.y1 * z + S.dy);
    g.save(); if (S.clip) { g.beginPath(); g.rect(0, 0, W, ft); g.clip(); } g.drawImage(im, x, y, w, h); if (S.white > 0) { g.globalAlpha = clamp(S.white); g.drawImage(whiteOf(im), x, y, w, h); } g.restore(); };
  const bar = (x, y, w, k) => { R(g, x - 1, y - 1, w + 2, 6, '#27254a'); R(g, x, y, w, 4, '#56607a'); const f = Math.round(w * clamp(k)); if (f > 0) { const c = k > 0.5 ? ['#58d080', '#a8f0b8'] : k > 0.2 ? ['#f0b828', '#ffe488'] : ['#f05848', '#ff9a90']; R(g, x, y, f, 4, c[0]); R(g, x, y, f, 1, c[1]); } };
  function hpBox(S, x, y) { const m = S.mon, mine = S.mine, w = 132, h = mine ? 40 : 28; x += Math.round((1 - S.boxK) * (mine ? 150 : -150));
    rbox(x, y + 2, w, h, 'rgba(16,26,64,.28)'); rbox(x, y, w, h, '#27356b'); rbox(x + 1, y + 1, w - 2, h - 2, '#f2d368'); rbox(x + 2, y + 2, w - 4, h - 4, '#fdf9ee');
    text(g, m.name, x + 7, y + 3, '#303850'); if (m.shiny) star(x + 9 + m.name.length * 8, y + 6); const lv = 'N.' + m.lv; text(g, lv, x + w - 7 - lv.length * 8, y + 3, '#2c4a9a');
    rbox(x + 6, y + 15, 20, 10, '#3a4470'); text(g, 'P', x + 8, y + 14, '#ffd84a'); text(g, 'V', x + 16, y + 14, '#ffd84a'); bar(x + 30, y + 18, w - 40, S.hp / m.max);
    if (mine) { const t = Math.round(S.hp) + '/' + m.max; text(g, t, x + w - 8 - t.length * 8, y + 23, '#303850'); const a = m.lv ** 3, k = (m.exp - a) / ((m.lv + 1) ** 3 - a); R(g, x + 7, y + 35, w - 14, 2, '#b9c4dc'); R(g, x + 7, y + 35, Math.round((w - 14) * clamp(k)), 2, '#4a9bed'); } }
  const drawBall = b => { const x = Math.round(b.x + b.tilt * 5), y = Math.round(b.y); g.drawImage(b.ic, x - 8, y - 8); if (b.dark) { g.globalAlpha = 0.35; disc(g, x, y, 6, '#101a40'); g.globalAlpha = 1; } };
  function frame(title, right) { g.globalAlpha = 0.55; R(g, 0, 0, W, H, '#101a40'); g.globalAlpha = 1; const X = 34, Y = 6, w = 252, h = 168;
    rbox(X, Y, w, h, '#27356b'); rbox(X + 1, Y + 1, w - 2, h - 2, '#f2d368'); rbox(X + 2, Y + 2, w - 4, h - 4, '#fdf9ee'); R(g, X + 3, Y + 3, w - 6, 24, '#3f8fe8'); R(g, X + 3, Y + 3, w - 6, 1, '#8dcdfb'); R(g, X + 3, Y + 15, w - 6, 10, '#4a9bed'); R(g, X + 3, Y + 25, w - 6, 2, '#2c6fd0'); R(g, X + 3, Y + 27, w - 6, 1, '#f2d368');
    text(g, title, X + 10, Y + 8, '#ffffff', '#2456b0'); if (right) { const on = right.on, rw = right.t.length * 8 + 12, rx = X + w - 8 - rw; rbox(rx, Y + 7, rw, 16, on ? '#f8d038' : '#2456b0'); rbox(rx + 1, Y + 8, rw - 2, 14, on ? '#fff8dc' : '#3f8fe8'); text(g, right.t, rx + 6, Y + 9, on ? '#8a5a00' : '#ffffff'); hits.push([rx, Y + 7, rw, 16, right.i]); } }
  const row = (x, y, w, h, on) => { rbox(x, y, w, h, on ? '#c98a10' : '#9fc0ea'); rbox(x + 1, y + 1, w - 2, h - 2, on ? '#f8d038' : '#f6faff'); if (on) rbox(x + 2, y + 2, w - 4, h - 4, '#fff8dc'); };
  function drawParty(s) { frame(s.title, s.canBack ? { t: 'Retour', on: s.sel === team.length, i: team.length } : null);
    team.forEach((m, i) => { const y = 37 + i * 21, on = s.sel === i, ko = m.hp <= 0; row(40, y, 240, 20, on); if (B.cur === i && !B.solo) R(g, 41, y + 1, 3, 18, '#4a9bed'); if (B.solo && C.follow === m) { R(g, 41, y + 1, 3, 18, '#3fbf6a'); R(g, 222, y + 2, 5, 5, '#3fbf6a'); R(g, 223, y + 3, 3, 3, '#c8ffd8'); } const ic = ico(m.dex), up = on && Math.sin(time * 9) > 0 ? 1 : 0, fr = sprite(m.dex, false, m.shiny); g.globalAlpha = ko ? 0.45 : 1; if (ok(ic)) g.drawImage(ic, 44, y - 10 - up); else if (ic.complete && ok(fr)) g.drawImage(fr, 0, 0, fr.naturalWidth, fr.naturalHeight, 50, y - 4 - up, 28, 28); g.globalAlpha = 1;
      text(g, m.name, 86, y, ko ? '#8a8aa0' : '#303850'); if (m.shiny) star(88 + m.name.length * 8, y + 3); const lv = 'N.' + m.lv; text(g, lv, 172, y, '#2c4a9a'); bar(88, y + 13, 86, m.hp / m.max); const t = ko ? 'K.O.' : m.hp + '/' + m.max; text(g, t, 274 - t.length * 8, y + 7, ko ? '#e8483c' : '#303850'); hits.push([40, y, 240, 20, i]); });
    for (let i = team.length; i < 6; i++) { const y = 37 + i * 21; rbox(40, y, 240, 20, '#dfe7f4'); rbox(41, y + 1, 238, 18, '#f3f6fb'); R(g, 150, y + 9, 20, 2, '#d3dcec'); }
    if (s.note) { rbox(40, 164 - 2, 240, 11, '#fff3c4'); text(g, s.note.slice(0, 29), 44, 160, '#8a5a00'); } }
  function drawBag(s) { frame('Sac', null);
    for (let i = 0; i <= bag.length; i++) { const y = 38 + i * 20, on = s.sel === i, it = bag[i]; row(40, y, 240, 19, on); hits.push([40, y, 240, 19, i]); if (!it) { text(g, 'Retour', 66, y + 3, on ? '#8a5a00' : '#303850'); continue; }
      g.globalAlpha = it.q > 0 ? 1 : 0.4; g.drawImage(it.ic, 46, y + 1); g.globalAlpha = 1; text(g, it.n, 68, y + 3, it.q > 0 ? (on ? '#8a5a00' : '#303850') : '#8a8aa0'); const q = 'x' + it.q; text(g, q, 272 - q.length * 8, y + 3, '#2c4a9a'); }
    const it = bag[s.sel], t = s.note || (it ? it.d : 'Fermer le sac.'); rbox(40, 142, 240, 28, s.note ? '#fff3c4' : '#e0ebfa'); wrap(t, 28).slice(0, 2).forEach((l, i) => text(g, l, 46, 143 + i * 12, s.note ? '#8a5a00' : '#303850')); }

  const pill = (ty, x, y) => { rbox(x, y, 66, 15, '#27254a'); rbox(x + 1, y + 1, 64, 13, TC[ty]); const pale = LIGHT.includes(ty); text(g, ty, x + ((66 - ty.length * 8) >> 1), y + 2, pale ? '#27254a' : '#ffffff', pale ? null : 'rgba(0,0,0,.4)'); };
  function drawForget(s) { frame('Oublier laquelle ?', null); const mv = s.mon.moves;
    for (let i = 0; i < 5; i++) { const y = 38 + i * 20, on = s.sel === i, v = mv[i]; row(40, y, 240, 19, on); hits.push([40, y, 240, 19, i]); if (!v) { text(g, 'Ne rien oublier', 46, y + 3, on ? '#8a5a00' : '#303850'); continue; }
      const d = MOVES[v.n], pw = d[2] ? 'P.' + d[2] : '-'; text(g, short(v.n), 46, y + 3, on ? '#8a5a00' : '#303850'); pill(d[0], 158, y + 2); text(g, pw, 274 - pw.length * 8, y + 3, '#2c4a9a'); }
    const d = MOVES[s.nw]; rbox(40, 142, 240, 28, '#fff3c4'); text(g, 'Nouvelle : ' + short(s.nw), 46, 143, '#8a5a00'); text(g, d[0] + (d[2] ? ' - puissance ' + d[2] : ' - effet'), 46, 155, '#8a5a00'); }
  const drawScreen = s => (s.kind === 'bag' ? drawBag : s.kind === 'forget' ? drawForget : drawParty)(s);
  function draw() { hits = []; if (!B) return; if (B.solo) { if (B.screen) drawScreen(B.screen); return; }
    const sx = B.shake > 0 ? Math.round(Math.sin(time * 70) * 2) : 0; g.save(); g.translate(sx, 0);
    g.drawImage(bgC, 0, 0); const fx_ = Math.round(lerp(-90, FOE.cx, B.slide)), mx = Math.round(lerp(420, ME.cx, B.slide));
    plat(fx_, FOE.foot - 6, 56, 11); g.save(); g.translate(fx_ - FOE.cx, 0); drawSpr(B.foe); g.restore();
    plat(mx, 127, 62, 12); if (B.heroShow) g.drawImage(TRAINER, Math.round(mx - 24 + B.heroX), 78); if (B.me.mon) drawSpr(B.me);
    if (B.ball) drawBall(B.ball);
    for (const p of fx) { g.globalAlpha = clamp(p.life * 5); if (p.star) { const x = Math.round(p.x), y = Math.round(p.y); R(g, x - 2, y, 5, 1, p.col); R(g, x, y - 2, 1, 5, p.col); P(g, x, y, '#ffffff'); } else R(g, p.x, p.y, p.s, p.s, p.col); } g.globalAlpha = 1;
    if (B.flash > 0) { g.globalAlpha = 0.5; R(g, 0, 0, W, 136, '#ffffff'); g.globalAlpha = 1; }
    g.restore();
    if (B.foe.boxK > 0) hpBox(B.foe, 8, 8); if (B.me.mon && B.me.boxK > 0) hpBox(B.me, 180, 90);
    R(g, 0, 134, W, 46, '#27356b'); box(g, 4, 136, 312, 42); const m = B.msg;
    if (m && !(B.menu && B.menu.kind === 'moves')) { let left = Math.floor(m.n); m.lines.forEach((l, i) => { if (left <= 0) return; text(g, l.slice(0, left), 12, 141 + i * 14, '#303850', '#c8d4e8'); left -= l.length; }); if (m.arrow && Math.sin(time * 8) > 0) for (let j = 0; j < 4; j++) R(g, 298 + j, 166 + j, 7 - j * 2, 1, '#e8483c'); }
    const mn = B.menu;
    if (mn && mn.kind === 'act') { box(g, 172, 136, 144, 42); ['Attaque', 'Sac', 'Pokémon', 'Fuite'].forEach((s, i) => { const x = 190 + (i & 1) * 72, y = 141 + (i >> 1) * 14; if (mn.sel === i) tri(x - 9, y + 3); text(g, s, x, y, '#303850', '#c8d4e8'); hits.push([x - 12, y, 70, 14, i]); }); }
    if (mn && mn.kind === 'moves') { const mv = B.me.mon.moves; box(g, 4, 136, 236, 42); box(g, 242, 136, 74, 42);
      rbox(246, 164, 66, 10, '#9fc0ea'); rbox(247, 165, 64, 8, '#f6faff'); for (let j = 0; j < 3; j++) R(g, 252 - j, 167 + j, 1, 5 - j * 2, '#e8483c'); text(g, 'Retour', 257, 163, '#2c4a9a'); hits.push([244, 163, 70, 13, -1]);
      mv.forEach((v, i) => { const x = 18 + (i & 1) * 114, y = 141 + (i >> 1) * 14; if (mn.sel === i) tri(x - 9, y + 3); text(g, short(v.n), x, y, v.pp > 0 ? '#303850' : '#a0a0b8', '#c8d4e8'); hits.push([x - 12, y, 112, 14, i]); });
      const v = mv[mn.sel], ty = MOVES[v.n][0]; pill(ty, 246, 137); const pp = 'PP ' + v.pp + '/' + MOVES[v.n][4]; text(g, pp, 247, 152, v.pp > 0 ? '#303850' : '#e8483c'); }
    if (B.screen) drawScreen(B.screen); }

  function update(dt, act) { DT = dt; time += dt; IN.act = act || IN.click; IN.click = false;
    for (let i = fx.length - 1; i >= 0; i--) { const p = fx[i]; p.x += p.vx * dt; p.y += p.vy * dt; if ((p.life -= dt) <= 0) fx.splice(i, 1); } if (B) { if (B.shake > 0) B.shake -= dt; if (B.flash > 0) B.flash -= dt; }
    if (script) { const r = script.next(); if (r.done) { const cb = onEnd; script = null; B = null; onEnd = null; fx.length = 0; cb && cb(r.value); } }
    IN.act = IN.back = false; IN.dir = null; }
  const begin = (gen, state, cb) => { B = state; onEnd = cb; IN.act = IN.back = IN.click = false; IN.dir = null; script = gen; script.next(); };
  return { team, bag, pc, heal, sprite, update, draw, get active() { return !!script; }, get full() { return !!B && !B.solo; }, get state() { return B; }, get choosing() { return !!(B && (B.screen || B.menu)); },
    hover(bx, by) { const m = B && (B.screen || B.menu); if (m) for (const [x, y, w, h, i] of hits) if (i >= 0 && bx >= x && bx < x + w && by >= y && by < y + h) m.sel = i; },
    start(dex, cb, shiny) { begin(battle(dex, !!shiny), { cur: 0 }, cb); }, preload(dex, shiny) { sprite(dex, false, shiny); sprite(dex, true, shiny); }, open(kind, cb) { begin(kind === 'bag' ? soloBag() : soloTeam(), { solo: true, cur: -1 }, cb); },
    dir(d) { IN.dir = d; }, back() { IN.back = true; },
    click(bx, by) { const m = B && (B.screen || B.menu); if (m) for (const [x, y, w, h, i] of hits) if (bx >= x && bx < x + w && by >= y && by < y + h) { if (i < 0) { IN.back = true; return true; } m.sel = i; m.note = null; IN.click = true; return true; } if (m && m.back && B.screen && (bx < 34 || bx > 286 || by < 6 || by > 174)) { IN.back = true; return true; } return false; } };
};
