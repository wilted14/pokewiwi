// Maquette « Îles Célestes » — déroulé : Bourg-Pépère (photo du jeu 3D) → transformation en pixels → voyage → ville d'Aubenuée en 2D
'use strict';
(() => {
  const { W, H, MW, MH, mk, hash, R, P, ell, disc, at, I, inb, solid } = C;
  const cv = document.getElementById('ecran'), ctx = cv.getContext('2d');
  const [buf, g] = mk(W, H), [ovl, og] = mk(W, H), [tmp, tg] = mk(W, H), [mz, mg] = mk(24, 66), aide = document.getElementById('aide');
  let vx = 0, vy = 0, vw = W, vh = H, S = 1;
  const resize = () => { const dpr = window.devicePixelRatio || 1; cv.width = Math.round(innerWidth * dpr); cv.height = Math.round(innerHeight * dpr); S = Math.min(cv.width / W, cv.height / H); if (S >= 1) S = Math.floor(S); vw = W * S; vh = H * S; vx = Math.round((cv.width - vw) / 2); vy = Math.round((cv.height - vh) / 2); };
  addEventListener('resize', resize); resize();
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), ease = k => k * k * (3 - 2 * k), easeOut = k => 1 - (1 - k) * (1 - k), lerp = (a, b, k) => a + (b - a) * k;
  const img = src => { const i = new Image(); if (/^https?:/.test(src)) i.crossOrigin = 'anonymous'; i.src = src; return i; };
  const ok = i => !!i && ('naturalWidth' in i ? i.complete && i.naturalWidth > 0 : i.width > 0);   // image chargée, ou dessin déjà prêt
  const BR = (() => { try { return window.parent !== window && window.parent.__celeste || null; } catch (e) { return null; } })();   // le jeu 3D, quand cette page tourne dedans
  // la vue de Bourg-Pépère : dans le jeu, deux images prises à l'instant (avec et sans le héros) ; page seule, deux photos
  const PH = BR && BR.photos ? BR.photos : { a: img('bourg-a.jpg'), b: img('bourg-b.jpg'), hx: 480, hy: 520 }, photoA = PH.a, photoB = PH.b;
  const SPR = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/versions/generation-vii/icons/', icons = {};
  const ico = dex => icons[dex] || (icons[dex] = img(SPR + dex + '.png'));
  const whiteOf = c => { const [o, x] = mk(c.width, c.height); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return o; };
  const heroW = C.heroF.map(d => d.map(whiteOf));

  /* ---------- texte en pixels (police Press Start 2P, rendue nette) ---------- */
  let FONT = '8px "Press Start 2P", monospace'; const glyphs = {};
  const ACC = { 'É': ['E', 0], 'È': ['E', 1], 'Ê': ['E', 2], 'À': ['A', 1], 'Î': ['I', 2], 'Ô': ['O', 2] }, ACCENT = [[[4, 0, 2], [3, 1, 2]], [[1, 0, 2], [2, 1, 2]], [[2, 0, 3], [1, 1, 2], [4, 1, 2]]];
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  // chaque lettre est tracée quatre fois plus grande, puis on ne garde que le centre de chaque carré : des pixels francs, sans bavure
  const glyph = (ch, col) => { const k = ch + col; if (glyphs[k]) return glyphs[k]; const [big, bx] = mk(32, 48), [c, x] = mk(8, 12), cap = ACC[ch]; bx.font = '32px "Press Start 2P", monospace'; bx.textBaseline = 'alphabetic'; bx.fillStyle = '#fff'; bx.fillText(cap ? cap[0] : ch, 0, 40);
    const a = bx.getImageData(0, 0, 32, 48).data; x.fillStyle = col; for (let j = 0; j < 12; j++) for (let p = 0; p < 8; p++) if (a[((j * 4 + 2) * 32 + p * 4 + 2) * 4 + 3] > 128) x.fillRect(p, j, 1, 1);
    if (cap) for (const [ax, ay, aw] of ACCENT[cap[1]]) x.fillRect(ax, ay, aw, 1);   // majuscules accentuées : la police les rapetisse, on pose donc l'accent nous-mêmes
    return glyphs[k] = c; };
  const text = (c, s, x, y, col = '#303850', sh = null) => { for (let i = 0; i < s.length; i++) { if (s[i] === ' ') continue; if (sh) c.drawImage(glyph(s[i], sh), x + i * 8 + 1, y + 1); c.drawImage(glyph(s[i], col), x + i * 8, y); } };
  const wrap = (s, n) => { const out = []; let l = ''; for (const w of s.split(' ')) { if ((l + ' ' + w).trim().length > n) { out.push(l); l = w; } else l = (l + ' ' + w).trim(); } if (l) out.push(l); return out; };
  const box = (c, x, y, w, h) => { R(c, x + 1, y, w - 2, h, '#2c4a9a'); R(c, x, y + 1, w, h - 2, '#2c4a9a'); R(c, x + 1, y + 1, w - 2, h - 2, '#8fc8ff'); R(c, x + 2, y + 2, w - 4, h - 4, '#f8fbff'); R(c, x + 2, y + h - 4, w - 4, 2, '#dfeafa'); };
  const CB = C.Combat({ g, text, box, wrap, ico, img, ok });   // les combats (combat.js)
  Object.keys(C.DEX).forEach(d => ico(+d));   // icônes chargées d'avance, pour qu'elles n'apparaissent pas en retard

  /* ---------- commandes ---------- */
  const held = [], KEYDIR = { ArrowDown: 0, KeyS: 0, ArrowLeft: 1, KeyA: 1, ArrowRight: 2, KeyD: 2, ArrowUp: 3, KeyW: 3 };
  let act = false, run = false;
  addEventListener('keydown', e => { const d = KEYDIR[e.code]; if (d != null || e.code === 'Space' || e.code === 'Enter') e.preventDefault(); if (e.repeat) return;
    if (CB.active) { if (d != null) CB.dir(d); else if (e.code === 'Space' || e.code === 'Enter') act = true; else if (e.code === 'Escape' || e.code === 'Backspace' || e.code === 'KeyX') CB.back(); return; }
    if (d != null) { if (!held.includes(d)) held.push(d); if (scene === 'bourg' && bd.mode === 'ask') bd.sel = d === 1 || d === 3 ? 0 : 1; if (scene === 'ville' && menu) menuMove(d); } else if (e.code === 'Space' || e.code === 'Enter') act = true; else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') run = true; else if (e.code === 'Escape' || e.key === 'm' || e.key === 'M') toggleMenu(); else if (!BR && e.code === 'KeyR') restart(); else if (!BR && e.code === 'KeyV') land(); });
  addEventListener('keyup', e => { const d = KEYDIR[e.code]; if (d != null) { const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); } if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') run = false; });
  addEventListener('blur', () => { held.length = 0; run = false; });
  let btns = [];
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height; if (scene === 'bourg' && bd.mode === 'ask') { const b = btns.findIndex(b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]); if (b >= 0) { bd.sel = b; act = true; } }
    else if (scene === 'ville') { const bx = (x - vx) / S, by = (y - vy) / S; if (CB.active) { if (!CB.click(bx, by) && !CB.choosing) act = true; } else if (menu) { const i = menuHit(bx, by); if (i >= 0) { menu.sel = i; act = true; } else if (bx < 34 || bx > 286 || by < 6 || by > 174) menu = null; } else if (bx >= 268 && by <= 28 && intro === 2 && !dlg && !enc) toggleMenu(); else act = true; }
    else act = true; });
  cv.addEventListener('pointermove', e => { if (scene !== 'ville' || !(menu || CB.active)) return; const r = cv.getBoundingClientRect(), bx = ((e.clientX - r.left) * cv.width / r.width - vx) / S, by = ((e.clientY - r.top) * cv.height / r.height - vy) / S; if (CB.active) return CB.hover(bx, by); const i = menuHit(bx, by); if (i >= 0) menu.sel = i; });

  /* ---------- état ---------- */
  let healFx = null, scene = 'bourg', st = 0, T = 0, dlg = null, enc = null, intro = 0, camX = 0, camY = 0, streamY = 0, spin = 0, menu = null, fade = 0;
  // le menu : les mêmes entrées que celui du monde 3D, en plus simple ; le choix n° 9 est le grand bouton « Retourner dans le monde 3D »
  const MENU = ['Équipe', 'Pokédex', 'Sac', 'Carte', 'Dresseur', 'Options', 'Sauver', 'Reprendre', 'Titre'], MENU_3D = 'Retourner dans le monde 3D';
  const tileRect = i => i === 9 ? [42, 149, 236, 20] : [42 + (i % 3) * 80, 40 + ((i / 3) | 0) * 36, 76, 32];
  const menuHit = (bx, by) => { for (let i = 0; i < 10; i++) { const [x, y, w, h] = tileRect(i); if (bx >= x && bx < x + w && by >= y && by < y + h) return i; } return -1; };
  function toggleMenu() { if (scene !== 'ville' || intro !== 2 || dlg || enc || healFx || CB.active) return; menu = menu ? null : { sel: 0, t: 0 }; }
  function menuMove(d) { let s = menu.sel; if (s === 9) { if (d === 3) s = 7; } else if (d === 1) s = s % 3 ? s - 1 : s + 2; else if (d === 2) s = s % 3 === 2 ? s - 2 : s + 1; else if (d === 3) s = s >= 3 ? s - 3 : 9; else s = s >= 6 ? 9 : s + 3; menu.sel = s; }
  const DIRS = [[0, 1], [-1, 0], [1, 0], [0, -1]];
  const ent = (tx, ty, o) => Object.assign({ tx, ty, x: tx * 16, y: ty * 16, dir: 0, mv: 0, sp: 1, step: 0, turn: 0, cont: 0 }, o);
  const hero = ent(8, 30), followers = C.follow ? [ent(7, 30, { dex: C.follow.dex, on: false, pop: 0, dir: 2 })] : [];   // le Pokémon sorti de sa Ball suit le héros (on le choisit dans le menu Équipe)
  const syncFollowers = () => { const m = C.team.includes(C.follow) ? C.follow : null, f = followers[0]; if (!m) { followers.length = 0; return; } if (f) { if (f.dex !== m.dex) f.pop = 0.4; f.dex = m.dex; } else followers.push(ent(hero.tx, hero.ty, { dex: m.dex, on: true, pop: 0.4, dir: hero.dir })); };
  const persist = () => { if (BR) BR.store(Object.assign(C.snapshot(), { pos: [hero.tx, hero.ty] })); };
  const parts = [];
  // les habitants : planches de personnages fournies par le créateur du jeu (pnj/foret.png et pnj/eau.png : 16 personnages par planche, 3 images × 4 directions de 18 × 26)
  const SH = [img('pnj/foret.png'), img('pnj/eau.png')];
  const npcs = [
    ent(10, 30, { sh: 0, ch: 15, name: 'Garde Nimbe', talk: [['Bienvenue à Aubenuée, la première des Îles Célestes !', 'Ici, une toute nouvelle aventure commence : ton Pokémon repart du niveau 10, et ton sac est presque vide.', 'Les Pokémon sauvages se promènent dans les hautes herbes du Jardin des Nuées, tout à l\'est. Attrapes-en pour agrandir ton équipe !', 'Le Centre Pokémon, avec son toit rouge, est au nord-est de la fontaine. L\'infirmière y soigne tes Pokémon.', 'Pense à sauvegarder depuis le menu (touche Échap). C\'est aussi par là que tu retournes dans le monde 3D, quand tu veux.'], ['Je garde la plate-forme d\'arrivée. Personne n\'est jamais tombé. Enfin... personne n\'est jamais remonté pour se plaindre.'], ['Ma carte ? Elle montre les nuages. Ils ont bougé depuis ce matin. Elle ne sert plus à rien, mais elle est jolie.']] }),
    ent(34, 33, { sh: 1, ch: 9, name: 'Mamie Coco', talk: [['J\'ai jeté une pièce dans la fontaine pour faire un voeu. Puis j\'ai fait le voeu de la récupérer. Les voeux, ça coûte cher.'], ['Ce que je bois ? Du jus d\'ananas. Enfin... surtout du jus d\'ananas. Ne pose pas de questions.']], dir: 2 }),
    ent(39, 21, { sh: 0, ch: 11, name: 'Mirette', talk: [['Mon chapeau en alu ? Il bloque les ondes du Pokémon légendaire qui dort dans le temple. Il n\'a pas encore lu dans mes pensées. Je crois.'], ['Il ne bloque pas la pluie, par contre. J\'ai vérifié. Heureusement, ici, il ne pleut jamais.']] }),
    ent(53, 33, { sh: 0, ch: 5, name: 'Timéo', talk: [['Le pont de nuages mène au Jardin des Nuées. N\'aie pas peur, il est plus solide qu\'il en a l\'air !'], ['J\'ai attrapé un Pokémon avec mon filet, une fois. Bon... c\'était mon chapeau. Mais il s\'est bien débattu !']] }),
    ent(37, 48, { sh: 0, ch: 12, name: 'Loupiot', talk: [['Je fais le tour de l\'île en courant ! J\'en suis au tour numéro douze. Ou deux. J\'ai arrêté de compter à deux.'], ['D\'ici on voit toute la mer de nuages. J\'ai essayé de plonger dedans. Maman n\'a pas voulu.']], wander: true, home: [37,48], wait: 1 }),
    ent(40, 35, { sh: 1, ch: 7, name: 'Pêcheur Gaston', talk: [['Chut ! Ça mord... Ah non. C\'est encore ma botte. Troisième fois ce matin.'], ['Les poissons d\'ici volent mieux qu\'ils ne nagent. Forcément, à cette altitude.']], dir: 2 }),
    ent(44, 34, { sh: 1, ch: 6, name: 'Sauveteur Brice', talk: [['Baignade surveillée ! Bon, c\'est une mare de trois cases. Mais je la surveille très, très fort.'], ['J\'ai sauvé quelqu\'un, hier. Un canard en plastique. Il va bien, merci pour lui.']], dir: 1 }),
    ent(41, 27, { sh: 1, ch: 10, name: 'Costaud Rocco', talk: [['Admire ces biceps ! Je porte mes six Pokémon sur mon dos quand ils sont fatigués. Sans leurs Poké Balls.'], ['Mon secret ? Je soulève des Ronflex. Bon... des photos de Ronflex. Mais encadrées !']] }),
    ent(29, 26, { sh: 0, ch: 1, name: 'Capucine', talk: [['J\'arrose mes fleurs trois fois par jour. Elles ne m\'ont jamais dit merci. Les fleurs sont ingrates.'], ['Ne marche pas sur mes massifs ! Enfin... tu ne peux pas, c\'est moi qui ai mis la barrière. Je suis prévoyante.']] }),
    ent(21, 33, { sh: 0, ch: 6, name: 'Bûcheron Gédéon', talk: [['Je suis bûcheron. Mais ici, les arbres sont roses et sentent la barbe à papa. Je n\'ai pas le coeur de les couper.'], ['Alors je les regarde. C\'est devenu mon métier : regardeur d\'arbres. Ça paie mal, mais c\'est reposant.']] }),
    ent(40, 24, { sh: 0, ch: 2, name: 'Randonneur Basile', talk: [['J\'ai grimpé jusqu\'ici à pied. Trois semaines. Personne ne m\'avait dit qu\'il y avait une plate-forme magique.'], ['Mes mollets, eux, s\'en souviennent. Ils ne me parlent plus.']] }),
    ent(36, 33, { sh: 1, ch: 14, name: 'Plongeur Ondin', talk: [['Je cherche la mer. On m\'a dit : tout en bas. J\'ai regardé par-dessus le bord... c\'est VRAIMENT tout en bas.'], ['En attendant, je m\'entraîne dans la fontaine. J\'ai pied. C\'est un peu vexant.']] }),
    ent(13, 29, { sh: 1, ch: 5, name: 'Matelot Malo', talk: [['Matelot Malo, pour te servir ! Je naviguais sur la mer de nuages. Mon bateau a coulé. Enfin... il est tombé.'], ['Depuis, je garde le pont. Personne ne me l\'a demandé, mais je le garde très bien.']], dir: 2 }),
    ent(63, 29, { sh: 1, ch: 15, name: 'Ondine', talk: [['Il ne pleut jamais au-dessus des nuages. Mais mon parapluie est joli, alors je le sors quand même.'], ['Si tu vois un Pokémon briller dans les hautes herbes, ne cligne pas des yeux. Les chromatiques sont très, très rares !']] }),
    ent(34, 17, { sh: 0, ch: 0, name: 'Églantine', talk: [['Tu as vu comme tout est joli ici ? Même toi, tu es en pixels. Ça te va très bien !'], ['Je danse devant le temple tous les matins. Le Pokémon légendaire n\'a jamais applaudi. Mais il n\'a jamais hué non plus.']], wander: true, home: [34,17], wait: 2 }),
    ent(40, 39, { sh: 0, ch: 10, name: 'Vieux Barnabé', talk: [['J\'habitais en bas. Puis le loyer a monté. Alors moi aussi.'], ['On me demande souvent mon secret pour vivre heureux. Je ne sais pas, je n\'écoute jamais la question jusqu\'au bout.']] }),
    ent(39, 64, { sh: 0, ch: 8, name: 'Infirmière Iluna', talk: [['...']], heal: true }),
    ent(44, 67, { sh: 0, ch: 9, name: 'Prof. Bécher', talk: [['J\'étudie le PC du Centre depuis des années. Ma conclusion : c\'est une boîte. Avec des Pokémon dedans. Fascinant.'], ['Ne touche pas à ma fiole ! Elle sent la fraise, mais elle a un goût de regret.']], dir: 3 }),
    ent(36, 68, { sh: 1, ch: 13, name: 'Lilou', talk: [['Mon Pokémon s\'est cogné contre un nuage. L\'infirmière dit que ça arrive tout le temps, ici.'], ['Quand je serai grande, je serai infirmière. Ou bouée. Je n\'ai pas encore choisi.']], wander: true, home: [36,68], wait: 1.5 }),
    ent(33, 68, { sh: 1, ch: 4, name: 'Nageur Octave', talk: [['J\'attends que mon maillot sèche. Ça fait trois jours. L\'air est humide, dans les nuages.'], ['Je garde mes lunettes de natation. On ne sait jamais : et si le plafond fuyait ?']], dir: 2 }),
  ];
  npcs.forEach(n => { if (solid[I(n.tx, n.ty)]) console.error('habitant dans un mur : ' + n.name); });
  const tallTiles = []; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (at(x, y) === C.TALL) tallTiles.push([x, y]);
  const wilds = [334, 333, 546, 187, 425, 468, 35, 587, 39, 16, 183, 300, 276, 179].map((dex, i) => ent(0, 0, { dex, name: C.DEX[dex][0], wild: true, wait: 0.5 + i * 0.3, gone: 0, east: i < 11, life: 0, out: 0, pop: 0, shiny: false }));
  const occupied = (tx, ty, me) => { if (!inb(tx, ty) || solid[I(tx, ty)]) return true; for (const e of [hero, ...npcs, ...wilds, ...followers]) if (e !== me && !(e.wild && e.gone > 0) && !(e.dex && !e.wild && !e.on) && e.tx === tx && e.ty === ty) return true; return false; };
  // les Pokémon sauvages vont et viennent : ils sortent des herbes près du joueur, se promènent un moment, puis disparaissent ; 1 sur 512 est chromatique
  const tier = (n, l) => l.map(d => [d, n]), SHINY = 1 / 512; let forceShiny = false;
  const TABLE = [...tier(10, [333, 546, 187, 16, 21, 276, 396, 519, 298, 300, 572, 179, 43]), ...tier(5, [35, 39, 425, 183, 278, 580, 415, 427, 433, 527, 280, 175, 188, 417, 193]), ...tier(2, [334, 12, 176, 315, 200, 198, 587, 147, 371, 351, 358, 357]), ...tier(1, [468, 189, 227])];
  const TABLE_W = tier(1, [333, 546, 187, 16, 276, 396, 519, 300, 572, 179, 43, 183, 427]);
  const pickDex = (t, w) => { const here = new Set(wilds.filter(o => o !== w && o.gone <= 0).map(o => o.dex)); let d = t[0][0]; for (let k = 0; k < 8; k++) { let r = Math.random() * t.reduce((s, e) => s + e[1], 0); for (const e of t) if ((r -= e[1]) < 0) { d = e[0]; break; } if (!here.has(d)) break; } return d; };   // de préférence une espèce qu'on ne voit pas déjà
  const leaves = (x, y) => { for (let i = 0; i < 9; i++) parts.push({ x: x + 8, y: y + 10, vx: (Math.random() - 0.5) * 50, vy: -8 - Math.random() * 34, s: 1 + (i & 1), col: i % 3 ? '#9af0b8' : '#f2fff6', life: 0.35 + Math.random() * 0.25, world: true }); };
  const place = (w, first) => { for (let k = 0; k < 90; k++) { const [x, y] = tallTiles[(Math.random() * tallTiles.length) | 0], d = Math.abs(x - hero.tx) + Math.abs(y - hero.ty); if ((x > 55) !== w.east || occupied(x, y, w) || d < 3 || (!first && k < 60 && d > 10)) continue;
      if (!first) { w.dex = pickDex(w.east ? TABLE : TABLE_W, w); w.name = C.DEX[w.dex][0]; leaves(x * 16, y * 16); } w.shiny = forceShiny || Math.random() < SHINY; forceShiny = false; CB.preload(w.dex, w.shiny); if (w.shiny && !first) C.sfx('shinyFar');
      w.tx = x; w.ty = y; w.x = x * 16; w.y = y * 16; w.mv = 0; w.out = 0; w.pop = first ? 0 : 0.4; w.life = (10 + Math.random() * 16) * (w.shiny ? 4 : 1); w.wait = 0.6 + Math.random(); return; } w.gone = 1; };
  const star = (c, x, y, k) => { P(c, x, y, '#ffffff'); if (k > 0.35) { P(c, x - 1, y, '#ffe98a'); P(c, x + 1, y, '#ffe98a'); P(c, x, y - 1, '#ffe98a'); P(c, x, y + 1, '#ffe98a'); } if (k > 0.8) { P(c, x - 2, y, '#fff6c0'); P(c, x + 2, y, '#fff6c0'); P(c, x, y - 2, '#fff6c0'); P(c, x, y + 2, '#fff6c0'); } };
  const sparkle = (c, x, y) => { for (let i = 0; i < 3; i++) { const u = T * 1.5 + i / 3, a = i * 2.1 + Math.floor(u) * 1.7; star(c, Math.round(x + Math.cos(a) * 9), Math.round(y + 4 + Math.sin(a) * 7), Math.sin((u % 1) * Math.PI)); } };
  const startTo = (e, tx, ty, sp) => { const dx = Math.sign(tx - e.tx), dy = Math.sign(ty - e.ty); e.dir = dx < 0 ? 1 : dx > 0 ? 2 : dy < 0 ? 3 : 0; e.tx = tx; e.ty = ty; e.mv = 16; e.sp = sp; e.step ^= 1; };
  const stepEnt = e => { if (e.mv > 0) { const d = Math.min(e.sp, e.mv); e.x += DIRS[e.dir][0] * d; e.y += DIRS[e.dir][1] * d; e.mv -= d; if (e.mv <= 0) { e.x = e.tx * 16; e.y = e.ty * 16; e.cont = 3; } } else if (e.cont > 0) e.cont--; };
  function reset() { Object.assign(hero, ent(8, 30)); followers.forEach((f, i) => Object.assign(f, ent(7 - i, 30, { dex: f.dex, on: false, pop: 0, dir: 2 }))); wilds.forEach(w => { w.gone = 0; place(w, true); }); npcs.forEach(n => { if (n.home) Object.assign(n, ent(n.home[0], n.home[1], { look: n.look, name: n.name, wander: true, home: n.home, wait: 1, talk: n.talk })); }); dlg = null; enc = null; menu = null; intro = 0; fade = 0; parts.length = 0; }
  function restart() { reset(); scene = 'bourg'; st = 0; Object.assign(bd, { i: 0, n: 0, mode: 'talk', sel: 0 }); }
  function land() { reset(); scene = 'ville'; st = 0; for (let i = 0; i < 26; i++) { const a = i / 26 * Math.PI * 2; parts.push({ x: C.pad.x, y: C.pad.y + 6, vx: Math.cos(a) * 46, vy: Math.sin(a) * 20, s: 2, col: i & 1 ? '#ffffff' : '#9fe8ff', life: 0.7, world: true }); } }
  const say = (pages, name, onEnd) => { const out = []; for (const p of pages) { const L = wrap(p.replace(/…/g, '...'), 36); for (let i = 0; i < L.length; i += 3) out.push(L.slice(i, i + 3)); } dlg = { pages: out, i: 0, n: 0, name, onEnd }; };

  /* ---------- Bourg-Pépère : la rencontre ---------- */
  const BOURG = ['Te voilà enfin, Maître de la Ligue. Ta victoire s\'est vue jusque tout là-haut… au-dessus des nuages.', 'Je viens des Îles Célestes. Là-bas, rien ne ressemble à ce que tu connais : le monde y est resté comme autrefois, dessiné pixel par pixel.', 'Je peux t\'y emmener. Et rassure-toi : tu pourras revenir ici quand tu voudras, depuis ton menu.'];
  const RETOUR = 'Te revoilà à Bourg-Pépère, en relief et en couleurs ! Les Îles Célestes te restent ouvertes : tu peux y retourner quand tu veux.';
  const ASK = 'Veux-tu partir pour les Îles Célestes ?', NON = 'Je comprends. Prends ton temps : je t\'attends ici, au milieu de Bourg-Pépère.', OUI = 'Alors ne bouge plus… et laisse-toi devenir pixel.';
  const bd = { i: 0, n: 0, mode: 'talk', sel: 0 };
  const bdText = () => bd.mode === 'talk' ? BOURG[bd.i] : bd.mode === 'ask' ? ASK : bd.mode === 'non' ? NON : bd.mode === 'retour' ? RETOUR : OUI;
  function upBourg(dt) { const t = bdText(); bd.n += dt * 48; if (!act) return; if (bd.n < t.length) { bd.n = 1e9; return; } bd.n = 0;
    if (bd.mode === 'talk') { if (++bd.i >= BOURG.length) bd.mode = 'ask'; } else if (bd.mode === 'ask') bd.mode = bd.sel === 0 ? 'oui' : 'non'; else if (bd.mode === 'non' || bd.mode === 'retour') bd.mode = 'ask'; else { scene = 'voyage'; st = 0; spin = 0; streamY = 0; parts.length = 0; } }
  const FX = PH.hx - 4, FY = PH.hy - 190, FILT = 'url(#poster) saturate(1.25) contrast(1.05)';
  const heroBuf = z => ({ x: (PH.hx - FX * (1 - 1 / z)) * z / 4, y: (PH.hy - FY * (1 - 1 / z)) * z / 4 });
  // dans le jeu, la vue 3D remplit toute la fenêtre : pendant qu'on la montre, l'image fait de même (sinon elle sauterait dans un cadre)
  let bars = 0; const cover = f => { if (!BR) return f(); const s = [vx, vy, vw, vh, S]; S = Math.max(cv.width / W, cv.height / H); vw = W * S; vh = H * S; vx = (cv.width - vw) / 2; vy = (cv.height - vh) / 2; try { f(); } finally { [vx, vy, vw, vh, S] = s; } };
  function photo(im, z, res, post) { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height); if (!ok(im)) return; const sw = 1280 / z, sh = 720 / z, sx = FX * (1 - 1 / z), sy = FY * (1 - 1 / z);
    if (!res) { ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, sx, sy, sw, sh, vx, vy, vw, vh); return; }
    const rw = res, rh = Math.round(res * 9 / 16); if (tmp.width !== rw) { tmp.width = rw; tmp.height = rh; } tg.imageSmoothingEnabled = true; tg.filter = post ? FILT : 'none'; tg.drawImage(im, sx, sy, sw, sh, 0, 0, rw, rh); tg.filter = 'none'; ctx.imageSmoothingEnabled = false; ctx.drawImage(tmp, 0, 0, rw, rh, vx, vy, vw, vh); }
  let B320 = null; const b320 = () => { if (B320 || !ok(photoB)) return B320; const [c, x] = mk(W, H), z = 1.1; x.imageSmoothingEnabled = true; x.filter = FILT; x.drawImage(photoB, FX * (1 - 1 / z), FY * (1 - 1 / z), 1280 / z, 720 / z, 0, 0, W, H); x.filter = 'none'; return B320 = c; };
  function hiBox(name, sub, t, n, choice) { const u = vh / 720, bw = Math.min(vw - 40 * u, 900 * u), bh = 158 * u, bx = vx + (vw - bw) / 2, by = vy + vh - bh - 26 * u; ctx.save();
    const rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };
    rr(bx, by, bw, bh, 18 * u); ctx.fillStyle = 'rgba(12,18,44,.84)'; ctx.fill(); ctx.lineWidth = 2.5 * u; ctx.strokeStyle = 'rgba(150,210,255,.95)'; ctx.stroke();
    ctx.textBaseline = 'alphabetic'; ctx.font = `700 ${29 * u}px "Barlow Condensed", sans-serif`; ctx.fillStyle = '#ffd84a'; ctx.fillText(name, bx + 28 * u, by + 40 * u); const nw = ctx.measureText(name).width; ctx.font = `600 ${20 * u}px "Barlow Condensed", sans-serif`; ctx.fillStyle = 'rgba(190,225,255,.85)'; ctx.fillText(sub, bx + 40 * u + nw, by + 39 * u);
    ctx.font = `600 ${29 * u}px "Barlow Condensed", sans-serif`; ctx.fillStyle = '#fff'; const words = t.split(' '), lines = []; let l = ''; for (const w of words) { const c = l ? l + ' ' + w : w; if (ctx.measureText(c).width > bw - 58 * u) { lines.push(l); l = w; } else l = c; } lines.push(l);
    let left = Math.floor(n); lines.forEach((s, i) => { if (left <= 0) return; ctx.fillText(s.slice(0, left), bx + 28 * u, by + (78 + i * 34) * u); left -= s.length + 1; });
    if (n >= t.length && !choice && Math.sin(T * 6) > 0) { ctx.fillStyle = '#9fd8ff'; ctx.beginPath(); ctx.moveTo(bx + bw - 44 * u, by + bh - 30 * u); ctx.lineTo(bx + bw - 24 * u, by + bh - 30 * u); ctx.lineTo(bx + bw - 34 * u, by + bh - 16 * u); ctx.fill(); }
    btns = []; if (choice && n >= t.length) { ctx.font = `700 ${28 * u}px "Barlow Condensed", sans-serif`; const labs = ['Oui, je pars', 'Pas encore'], w = 210 * u, h = 54 * u; labs.forEach((s, i) => { const x = bx + bw - (2 - i) * (w + 14 * u) + 14 * u, y = by - h - 14 * u, on = bd.sel === i; rr(x, y, w, h, 14 * u); ctx.fillStyle = on ? 'rgba(255,216,74,.96)' : 'rgba(12,18,44,.84)'; ctx.fill(); ctx.strokeStyle = on ? '#fff' : 'rgba(150,210,255,.95)'; ctx.stroke(); ctx.fillStyle = on ? '#1a2040' : '#fff'; ctx.textAlign = 'center'; ctx.fillText(s, x + w / 2, y + 37 * u); ctx.textAlign = 'left'; btns.push([x, y, w, h]); }); }
    ctx.restore(); }
  function drawBourg() { photo(photoA, 1, 0); hiBox('Séraphine', 'Messagère des Îles Célestes', bdText(), bd.n, bd.mode === 'ask'); }

  /* ---------- le voyage : de la 3D aux pixels, puis le ciel ---------- */
  const T_PIX = 3.9, T_RISE = 5.4, T_SKY = 7.4, T_LAND = 10.6, STEPS = [[1.6, 640], [2.0, 480], [2.4, 400], [2.8, 320]];
  function upVoyage(dt) { const hb = heroBuf(st < 1.6 ? 1 + 0.1 * ease(st / 1.6) : 1.1);
    if (st > 0.4 && st < T_SKY) { const n = st < 2 ? 1 : st < T_PIX ? 3 : 2; for (let i = 0; i < n; i++) if (Math.random() < 0.6) { const wide = st > 2 && Math.random() < 0.5; parts.push({ x: wide ? Math.random() * W : hb.x + (Math.random() - 0.5) * 54, y: wide ? H * (0.45 + Math.random() * 0.55) : hb.y + 2 + (Math.random() - 0.5) * 8, vx: 0, vy: -(18 + Math.random() * 50), s: 1 + ((Math.random() * 3) | 0), col: ['#ffffff', '#9fe8ff', '#ffe98a', '#c8f6ff'][(Math.random() * 4) | 0], life: 0.8 + Math.random() * 1.2 }); } }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; p.vy -= 30 * dt; if ((p.life -= dt) <= 0) parts.splice(i, 1); }
    const k = st < T_RISE ? 0 : st < T_SKY ? (st - T_RISE) / 2 : 1 - clamp((st - T_SKY) / 3); spin += dt * (st < T_RISE ? 0 : st < T_SKY ? 4 + 16 * k : 3 + 17 * k * k);
    streamY += dt * (st < T_RISE ? 0 : st < T_SKY ? 600 * k * k : 30 + 650 * k * k);
    if (st >= T_LAND) land(); }
  const drawParts = (c, ox = 0, oy = 0) => { for (const p of parts) { if (p.world) continue; c.globalAlpha = clamp(p.life * 2); R(c, p.x - ox, p.y - oy, p.s, p.s, p.col); } c.globalAlpha = 1; };
  function column(c, x, yb, w, a) { if (w < 1 || a <= 0) return; const x0 = Math.round(x - w / 2); c.globalAlpha = a * 0.5; R(c, x0 - 3, 0, w + 6, yb + 3, '#7fdcff'); c.globalAlpha = a; R(c, x0, 0, w, yb + 3, '#ffffff'); R(c, x0, 0, 2, yb + 3, '#bff2ff'); R(c, x0 + w - 2, 0, 2, yb + 3, '#bff2ff'); for (let y = 0; y < yb + 3; y += 2) { P(c, x0 - 1, y + ((x0) & 1), '#ffffff'); P(c, x0 + w, y, '#ffffff'); } ell(c, x, yb + 2, Math.round(w * 0.75), 4, '#ffffff'); c.globalAlpha = 1; }
  function stream(c, a) { if (a <= 0) return; for (let i = 0; i < 9; i++) { const im = C.cloudImgs[i % C.cloudImgs.length], x = hash(i, 1, 80) * W * 1.2 - 40, y = ((hash(i, 2, 81) * 420 + streamY * (0.5 + hash(i, 3, 82) * 0.7)) % 420) - 60; c.globalAlpha = a; c.drawImage(im, x | 0, y | 0); }
    for (let i = 0; i < 22; i++) { const x = (hash(i, 7, 83) * W) | 0, len = 8 + ((hash(i, 8, 84) * 30) | 0), y = ((hash(i, 9, 85) * 300 + streamY * 2.4) % 300) - 40; c.globalAlpha = a * 0.7; R(c, x, y, 1, len, '#e6f6ff'); } c.globalAlpha = 1; }
  const SPIN = [0, 1, 3, 2];
  const bigHero = (c, dir, fr, cx, feet, s, white = 0) => { const w = 16 * s, h = 21 * s, x = Math.round(cx - w / 2), y = Math.round(feet - h); c.drawImage(C.heroF[dir][fr], x, y, w, h); if (white > 0) { c.globalAlpha = white; c.drawImage(heroW[dir][fr], x, y, w, h); c.globalAlpha = 1; } };
  function drawVoyage() {
    if (st < T_PIX) return cover(() => {   // encore la photo du jeu 3D, que les pixels grignotent
      const z = st < 1.6 ? 1 + 0.1 * ease(st / 1.6) : 1.1, hb = heroBuf(z); let res = 0, since = 9; for (const [t, r] of STEPS) if (st >= t) { res = r; since = st - t; }
      photo(photoA, z, res, res && res <= 400);
      if (since < 0.1) for (let i = 0; i < 4; i++) { const y = vy + ((hash(i, (st * 30) | 0, 5) * vh) | 0), h = (8 + hash(i, 3, (st * 30) | 0) * 40) * S / 4, dx = (hash(i, 4, (st * 30) | 0) - 0.5) * 60 * S / 4; ctx.drawImage(cv, vx, y, vw, h, vx + dx, y, vw, h); }
      og.clearRect(0, 0, W, H); const rk = clamp((st - 0.3) / 1.2);
      if (rk > 0) for (let i = 0; i < 64; i++) { const a = i / 64 * Math.PI * 2 + T * 1.6; if ((i >> 2) & 1) continue; P(og, hb.x + Math.cos(a) * 27 * rk, hb.y + 2 + Math.sin(a) * 7 * rk, '#ffffff'); P(og, hb.x + Math.cos(a) * 27 * rk, hb.y + 3 + Math.sin(a) * 7 * rk, '#9fe8ff'); }
      // le héros 3D se découpe en carrés de plus en plus gros, jusqu'à la taille des pixels de son futur lui
      const blk = st < 2.1 ? 0 : st < 2.5 ? 2 : st < 2.9 ? 3 : st < 3.25 ? 4 : 6, cw = 52 * ease(clamp((st - 2.0) / 0.5));
      if (blk && ok(photoA)) { const bx = Math.round(hb.x) - 24, by = Math.round(hb.y) + 3 - 132, tw = 48 / blk, th = 132 / blk, q = 4 / z;
        if (mz.width !== tw) { mz.width = tw; mz.height = th; } mg.imageSmoothingEnabled = true; mg.imageSmoothingQuality = 'high'; mg.filter = FILT; mg.drawImage(photoA, FX * (1 - 1 / z) + bx * q, FY * (1 - 1 / z) + by * q, 48 * q, 132 * q, 0, 0, tw, th); mg.filter = 'none';
        ctx.save(); ctx.beginPath(); ctx.rect(vx + Math.round(hb.x - cw / 2) * S, vy, Math.round(cw) * S, vh); ctx.clip(); ctx.imageSmoothingEnabled = false; ctx.drawImage(mz, 0, 0, tw, th, vx + bx * S, vy + by * S, 48 * S, 132 * S); ctx.restore(); }
      column(og, hb.x, hb.y, cw, st < 3.3 ? 0.42 * clamp((st - 2.0) / 0.4) : lerp(0.42, 1, clamp((st - 3.3) / 0.3))); drawParts(og);
      ctx.imageSmoothingEnabled = false; ctx.drawImage(ovl, vx, vy, vw, vh);
      if (st > 3.5) { ctx.fillStyle = `rgba(255,255,255,${clamp((st - 3.5) / 0.4)})`; ctx.fillRect(vx, vy, vw, vh); }
    });
    const hb = heroBuf(1.1), bg = b320();
    if (st < T_RISE) {   // le héros est devenu un personnage en pixels
      if (bg) g.drawImage(bg, 0, 0); else R(g, 0, 0, W, H, '#7ab');
      const u = st - T_PIX; column(g, hb.x, hb.y, lerp(50, 34, clamp(u / 0.8)), lerp(1, 0.45, clamp(u / 0.8))); drawParts(g);
      const dir = u > 0.75 && u < 0.98 ? 1 : u > 0.98 && u < 1.2 ? 2 : 0, hop = u > 1.2 ? -5 * Math.abs(Math.sin((u - 1.2) / 0.3 * Math.PI)) : 0; bigHero(g, dir, 0, hb.x, hb.y + 1 + hop, 6, clamp(1 - u / 0.55));
      const f = clamp(0.95 - u / 0.6); if (f > 0) { g.globalAlpha = f; R(g, 0, 0, W, H, '#ffffff'); g.globalAlpha = 1; bars = f; }
    } else if (st < T_SKY) {   // il tourne sur lui-même et s'envole, le monde 3D tombe en gros pixels
      const k = (st - T_RISE) / 2, e = ease(k); g.drawImage(C.sky, 0, 0); stream(g, clamp(k * 1.6));
      if (bg) { const rw = [320, 160, 96, 64, 40, 24][Math.min(5, (k * 6) | 0)], rh = Math.round(rw * 9 / 16); if (tmp.width !== rw) { tmp.width = rw; tmp.height = rh; } tg.imageSmoothingEnabled = true; tg.drawImage(bg, 0, 0, rw, rh); g.globalAlpha = clamp(1 - (k - 0.5) / 0.45); g.drawImage(tmp, 0, 0, rw, rh, 0, Math.round(440 * k * k), W, H); g.globalAlpha = 1; }
      const cx = lerp(hb.x, 160, e), feet = lerp(hb.y, 122, e); column(g, cx, H, lerp(34, 22, k), lerp(0.45, 0.2, k)); drawParts(g); bigHero(g, SPIN[(spin | 0) % 4], 0, cx, feet, Math.round(lerp(6, 3, e)));
    } else {   // au-dessus des nuages : les Îles Célestes descendent à sa rencontre
      const k = (st - T_SKY) / (T_LAND - T_SKY), e = easeOut(clamp((k - 0.28) / 0.62)), cx0 = clamp(hero.x + 8 - W / 2, 0, MW * 16 - W), cy0 = clamp(hero.y + 8 - 96, 0, MH * 16 - H);
      if (k < 0.28) g.drawImage(C.sky, 0, 0); else drawWorld(g, cx0, cy0 + Math.round((1 - e) * 330), true);
      stream(g, clamp(1 - k * 1.5)); const e2 = ease(clamp((k - 0.4) / 0.55)), cx = lerp(160, hero.x - cx0 + 8, e2), feet = lerp(122, hero.y - cy0 + 16, e2);
      column(g, cx, feet, 20, 0.22 * (1 - e2)); bigHero(g, k > 0.96 ? 0 : SPIN[(spin | 0) % 4], 0, cx, feet, Math.round(lerp(3, 1, e2)));
    }
    present();
  }
  const present = () => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height); if (bars > 0) { ctx.fillStyle = 'rgba(255,255,255,' + clamp(bars) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); } ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, vx, vy, vw, vh); };

  /* ---------- la ville d'Aubenuée ---------- */
  function upVille(dt) { if (fade > 0) fade -= dt * 2.5;
    if (CB.active) { CB.update(dt, act); return; }
    if (menu) { menu.t += dt; if (act) { const s = menu.sel; menu = null; act = false; if (s === 9) { persist(); scene = 'retour'; st = 0; spin = 0; parts.length = 0; return; } if (s === 0 || s === 2) { CB.open(s ? 'bag' : 'team', () => { syncFollowers(); persist(); menu = { sel: s, t: 1 }; }); return; }
      if (s === 6) { if (BR) { persist(); BR.save(); say(['Partie sauvegardée ! Ton aventure des Îles Célestes est bien gardée.']); } else say(['Dans le jeu, ce bouton sauvegarde ta partie.']); }
      else if (s === 8) { if (BR) BR.title(); else say(['Dans le jeu, ce bouton ramène à l\'écran titre.']); }
      else if (s !== 7) say([MENU[s] + ' : cette page arrivera bientôt dans les Îles Célestes.']); } }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; if ((p.life -= dt) <= 0) parts.splice(i, 1); }
    followers.forEach((f, i) => { if (!f.on && st > 0.8 + i * 0.4) { f.on = true; f.pop = 0.4; } if (f.pop > 0) f.pop -= dt; });
    if (!intro && st > 2.3) { intro = 1; hero.dir = 2; npcs[0].k = 1; say(npcs[0].talk[0], npcs[0].name, () => { intro = 2; }); }
    if (dlg) { const len = dlg.pages[dlg.i].join('').length; dlg.n += dt * 42; if (act) { if (dlg.n < len) dlg.n = 1e9; else if (++dlg.i >= dlg.pages.length) { const f = dlg.onEnd; dlg = null; f && f(); } else dlg.n = 0; } }
    else if (enc) { enc.t += dt; if (enc.t > 1.6) { const w = enc.w; fade = 1; CB.start(w.dex, res => { enc = null; fade = 1; w.gone = 2 + Math.random() * 2; w.out = 0; held.length = 0; syncFollowers(); persist();
      if (res === 'ko') { warp(C.room.spot[0], C.room.spot[1], 3); say(['Tes Pokémon étaient à bout de forces... Je les ai remis sur pied !', 'La prochaine fois, pense aux Potions. Ou à courir très vite.'], 'Infirmière Iluna'); } }, w.shiny); } }
    else if (healFx) { const h = healFx, was = h.t; h.t += dt; for (let i = 0; i < C.team.length; i++) { const ti = 0.4 + i * 0.35; if (was < ti && h.t >= ti) C.sfx('tick'); } if (was < h.end && h.t >= h.end) C.sfx('heal');
      if (h.t >= h.end + 1.5) { healFx = null; CB.heal(); persist(); h.n.dir = 0; say(['Et voilà ! Tes Pokémon sont en pleine forme.', 'Reviens quand tu veux ! Enfin... le moins souvent possible. Ça voudra dire que tout va bien.'], h.n.name); } }
    else if (intro === 2 && !menu) heroInput();
    for (const e of [hero, ...followers, ...npcs, ...wilds]) stepEnt(e);
    for (const w of wilds) { if (w.pop > 0) w.pop -= dt; if (w.out > 0) w.out -= dt; if (w.gone > 0) { if ((w.gone -= dt) <= 0) place(w); continue; } if (w.mv > 0 || enc || dlg || menu) continue;
      if ((w.life -= dt) <= 0 && Math.abs(w.tx - hero.tx) + Math.abs(w.ty - hero.ty) > 1) { w.out = 0.35; w.gone = 1 + Math.random() * 2.5; leaves(w.x, w.y); continue; }   // il repart dans les herbes ; un autre sortira ailleurs
      if ((w.wait -= dt) > 0) continue; w.wait = 0.5 + Math.random() * 2.2; const d = (Math.random() * 4) | 0, nx = w.tx + DIRS[d][0], ny = w.ty + DIRS[d][1]; if (at(nx, ny) !== C.TALL) continue; if (nx === hero.tx && ny === hero.ty && intro === 2) { w.dir = d; if (hero.mv === 0) enc = { w, t: 0 }; continue; } if (!occupied(nx, ny, w)) startTo(w, nx, ny, 0.5); }
    for (const n of npcs) { if (!n.wander || n.mv > 0 || dlg) continue; if ((n.wait -= dt) > 0) continue; n.wait = 0.8 + Math.random() * 2; const d = (Math.random() * 4) | 0, nx = n.tx + DIRS[d][0], ny = n.ty + DIRS[d][1]; if (Math.abs(nx - n.home[0]) > 3 || Math.abs(ny - n.home[1]) > 2 || at(nx, ny) === C.CLOUD || occupied(nx, ny, n)) continue; startTo(n, nx, ny, 0.5); }
    if (hero.ty >= C.OH) { camX = C.room.px - 39; camY = C.room.py - 14; } else { camX = clamp(hero.x + 8 - W / 2, 0, MW * 16 - W); camY = clamp(hero.y + 8 - 96 - 44 * ease(clamp((21 - hero.y / 16) / 6)), 0, C.OH * 16 - H); }   // près du temple, la vue remonte pour le montrer en entier
  }
  const warp = (tx, ty, dir) => { Object.assign(hero, ent(tx, ty, { dir })); followers.forEach(f => Object.assign(f, ent(tx, ty, { dex: f.dex, on: true, pop: 0, dir }))); fade = 1; held.length = 0; persist(); };
  function talkTo(n) { if (n.mv === 0) n.dir = [3, 2, 1, 0][hero.dir];
    if (n.heal) return say(['Bonjour ! Bienvenue au Centre Pokémon d\'Aubenuée.', 'Je vais soigner tes Pokémon. Ils ne sentiront rien. Enfin... presque rien.'], n.name, () => { healFx = { t: 0, n, end: 0.7 + C.team.length * 0.35 }; n.dir = 3; });
    const t = n.talk; n.k = (n.k | 0) + 1; say(t[(n.k - 1) % t.length], n.name); }
  function heroInput() { if (hero.mv > 0) return; const fx = hero.tx + DIRS[hero.dir][0], fy = hero.ty + DIRS[hero.dir][1];
    if (act) { let n = npcs.find(n => n.tx === fx && n.ty === fy); if (!n && C.room.counter(fx, fy)) n = npcs.find(n => n.tx === fx + DIRS[hero.dir][0] && n.ty === fy + DIRS[hero.dir][1]); const w = wilds.find(w => w.gone <= 0 && w.tx === fx && w.ty === fy), s = C.signs.find(s => s.x === fx && s.y === fy), d = C.doors.find(d => d.x === fx && d.y === fy);
      if (n) return talkTo(n); if (w) { enc = { w, t: 0 }; return; } if (s) return say(typeof s.txt === 'function' ? s.txt() : s.txt); if (d) return say([d.temple ? 'Les portes du Temple des Vents sont closes. Une lueur bleue filtre par l\'entrée…' : 'La porte est fermée à clé. À l\'intérieur, quelqu\'un ronfle très fort.']);
      if (fx >= 36 && fx <= 38 && fy >= 29 && fy <= 31) return say(['L\'eau de la fontaine scintille comme des étoiles.']); }
    const d = held.length ? held[held.length - 1] : -1; if (d < 0) { hero.turn = 0; return; }
    if (hero.dir !== d) { hero.dir = d; if (!hero.cont) { hero.turn = 5; return; } } if (hero.turn > 0) { hero.turn--; return; }
    const nx = hero.tx + DIRS[d][0], ny = hero.ty + DIRS[d][1], w = wilds.find(w => w.gone <= 0 && w.tx === nx && w.ty === ny); if (w) { enc = { w, t: 0 }; return; }
    if (d === 3 && nx === C.center.door[0] && ny === C.center.door[1]) { C.sfx('door'); return warp(C.room.mat[0], C.room.mat[1], 3); }   // la porte vitrée du Centre Pokémon
    if (d === 0 && hero.tx === C.room.mat[0] && hero.ty === C.room.mat[1]) { C.sfx('door'); return warp(C.center.out[0], C.center.out[1], 0); }
    if (!inb(nx, ny) || solid[I(nx, ny)] || npcs.some(n => n.tx === nx && n.ty === ny)) return;
    let lx = hero.tx, ly = hero.ty; const sp = run ? 2 : 1; startTo(hero, nx, ny, sp); for (const f of followers) { if (!f.on) continue; const px = f.tx, py = f.ty; if (px !== lx || py !== ly) startTo(f, lx, ly, sp); lx = px; ly = py; } }

  function drawMon(c, e, sx, sy) { const im = ico(e.dex), hop = e.mv > 0 ? -Math.round(Math.abs(Math.sin((16 - e.mv) / 16 * Math.PI)) * 3) : (Math.sin(T * 4 + e.dex) > 0.7 ? -1 : 0);
    if (!ok(im)) { const fr = im.complete ? CB.sprite(e.dex, false, false) : null; if (fr && ok(fr)) { c.save(); if (e.dir === 2) { c.translate(sx + 8, 0); c.scale(-1, 1); c.translate(-sx - 8, 0); } c.drawImage(fr, 0, 0, fr.naturalWidth, fr.naturalHeight, sx - 6, sy - 12 + hop, 28, 28); c.restore(); } else if (im.complete) { disc(c, sx + 8, sy + 8 + hop, 5, '#ffffff'); P(c, sx + 6, sy + 7 + hop, '#27254a'); P(c, sx + 10, sy + 7 + hop, '#27254a'); } return; }
    if (e.dir === 2) { c.save(); c.translate(sx + 8, 0); c.scale(-1, 1); c.drawImage(im, -20, sy - 13 + hop); c.restore(); } else c.drawImage(im, sx + 8 - 20, sy - 13 + hop); }
  function drawOutside(c, cx, cy) { c.drawImage(C.sky, 0, 0);
    for (const cl of C.clouds) { const x = (((cl.x - cx * cl.f + T * cl.v) % cl.sx) + cl.sx) % cl.sx - 100, y = (((cl.y - cy * cl.f) % cl.sy) + cl.sy) % cl.sy - 30; c.drawImage(cl.img, x | 0, y | 0); }
    c.drawImage(C.cliffL, -cx - 1, -cy - 1);
    { const f = C.fall, X = f.x - cx, Y = f.y - cy; if (X > -20 && X < W && Y < H && Y + f.len > 0) { for (let p = 2; p < 14; p++) for (let q = -3; q < f.len; q++) { const k = q / f.len; if (k > 0.6 && hash(p, q, 3) < (k - 0.6) * 2.4) continue; const v = (((q - T * 70 + hash(p, 0, 9) * 40) % 14) + 14) % 14; P(c, X + p, Y + q, v < 3 ? '#ffffff' : v < 8 ? '#a8e2ff' : '#62bdf4'); } for (let i = 0; i < 5; i++) { const a = T * 3 + i * 1.7; disc(c, X + 8 + Math.sin(a) * 7, Y + f.len - 3 + Math.cos(a * 1.3) * 3, 2 + (i & 1), '#ffffff'); } } }
    c.drawImage(C.cloudL, -cx - 1, -cy - 1); c.drawImage(C.landL, -cx - 1, -cy - 1);
    const x0 = Math.max(0, cx >> 4), x1 = Math.min(MW - 1, (cx + W) >> 4), y0 = Math.max(0, cy >> 4), y1 = Math.min(MH - 1, (cy + H) >> 4);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = at(x, y), X = x * 16 - cx, Y = y * 16 - cy;
      if (t === C.WATER) { const ph = ((T * 3 + hash(x, y, 1) * 4) | 0) % 4; R(c, X + 5 + ph, Y + 8, 3, 1, '#b8deff'); R(c, X + 8 - ph, Y + 10, 2, 1, '#b8deff'); if (hash(x, y, (T * 2) | 0) > 0.86) P(c, X + 5 + ((hash(x, y, 7) * 6) | 0), Y + 7 + ((hash(x, y, 8) * 4) | 0), '#ffffff'); }
      else if (t === C.FLOWER) { const wh = hash(x, y, 3) < 0.22, col = wh ? '#ffffff' : '#f04838', dk = wh ? '#c3cbe0' : '#a82828';   // massifs de fleurs rouges (quelques blanches), qui se balancent l'une après l'autre
        for (let i = 0; i < 2; i++) { const up = (((T * 2) | 0) + i) & 1, fx = X + 3 + i * 8, fy = Y + 4 + i * 6 - up; R(c, fx + 1, fy + 3, 1, 3 + up, '#2f9468'); P(c, fx, fy + 5, '#3fb06c'); P(c, fx + 2, fy + 4, '#3fb06c'); R(c, fx, fy, 3, 3, col); P(c, fx - 1, fy + 1, col); P(c, fx + 3, fy + 1, col); P(c, fx + 1, fy - 1, col); P(c, fx + 1, fy + 3, dk); P(c, fx, fy + 2, dk); P(c, fx + 2, fy + 2, dk); P(c, fx + 1, fy + 1, '#ffd84a'); } } }
    { const a = 0.35 + 0.25 * Math.sin(T * 3), X = C.pad.x - cx, Y = C.pad.y - cy; c.globalAlpha = a; for (let i = 0; i < 40; i++) { const an = i / 40 * Math.PI * 2 + T; P(c, X + Math.cos(an) * 17, Y + Math.sin(an) * 17, '#ffffff'); } c.globalAlpha = 1; }
  }
  function drawWorld(c, cx, cy, hideHero) { cx |= 0; cy |= 0; const room = cy > C.OH * 16 - 100;   // la salle du Centre : entourée de noir
    if (room) { R(c, 0, 0, W, H, '#0c0c14'); c.drawImage(C.room.img, C.room.px - cx, C.room.py - cy); } else drawOutside(c, cx, cy);
    const list = [];
    for (const o of C.objs) if (o.x - cx < W && o.x - cx + o.img.width > 0 && o.y - cy < H + 20 && o.y - cy + o.img.height > -20) list.push({ by: o.by, o });
    for (const n of npcs) list.push({ by: n.y + 16, n }); for (const w of wilds) if (w.gone <= 0 || w.out > 0) list.push({ by: w.y + 16, m: w }); for (const f of followers) if (f.on) list.push({ by: f.y + 15, m: f }); if (!hideHero) list.push({ by: hero.y + 16, h: hero });
    C.crystals.forEach(([x, y], i) => list.push({ by: y * 16 + 40, cr: [x * 16 + 4, y * 16 + Math.round(Math.sin(T * 2 + i) * 2), i] }));
    list.sort((a, b) => a.by - b.by);
    const grass = e => { const tx = Math.round(e.x / 16), ty = Math.round(e.y / 16); if (at(tx, ty) === C.TALL) c.drawImage(C.tallFront[C.tallVar(tx, ty)], tx * 16 - cx, ty * 16 - cy + 4); };
    const shade = (sx, sy) => { c.globalAlpha = 0.22; ell(c, sx + 8, sy + 15, 5, 2, '#0c3a30'); c.globalAlpha = 1; };
    for (const it of list) {
      if (it.o) { const o = it.o; c.drawImage(o.img, o.x - cx, o.y - cy);
        if (o.glow) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.16 + 0.07 * Math.sin(T * 3 + o.x); disc(c, o.glow[0] - cx, o.glow[1] - cy, 9, '#9fe8ff'); disc(c, o.glow[0] - cx, o.glow[1] - cy, 5, '#dffaff'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        if (o.fountain) { const X = o.fountain[0] - cx, Y = o.fountain[1] - cy; for (let i = 0; i < 10; i++) { const ph = (T * 0.9 + i / 10) % 1, an = i * 2.4, r = 15 * ph; P(c, X + Math.cos(an) * r, Y + 2 + Math.sin(an) * r * 0.4 + ph * ph * 22 - ph * 7, ph < 0.5 ? '#ffffff' : '#bfeaff'); } for (let i = 0; i < 4; i++) if (hash(i, (T * 3) | 0, 2) > 0.5) P(c, X - 14 + hash(i, (T * 3) | 0, 3) * 28, Y + 12 + hash(i, (T * 3) | 0, 4) * 12, '#ffffff'); } }
      else if (it.n) { const n = it.n, sx = n.x - cx, sy = n.y - cy, sh = SH[n.sh]; if (!ok(sh)) continue; shade(sx, sy); c.drawImage(sh, (n.ch % 4) * 54 + (n.mv > 8 ? (n.step ? 0 : 2) : 1) * 18, (n.ch >> 2) * 104 + n.dir * 26, 18, 26, sx - 1, sy - 9, 18, 26); }
      else if (it.m) { const m = it.m, sx = m.x - cx, sy = m.y - cy; if (at(Math.round(m.x / 16), Math.round(m.y / 16)) !== C.TALL) shade(sx, sy); const out = m.out > 0 ? 1 - m.out / 0.35 : 0; if (out) c.globalAlpha = 1 - out; drawMon(c, m, sx, sy + Math.round(out * 5)); c.globalAlpha = 1; grass(m); if (m.shiny && !out) sparkle(c, sx + 8, sy); if (m.pop > 0) { c.globalAlpha = clamp(m.pop / 0.4); disc(c, sx + 8, sy + 6, Math.round(10 * (1 - m.pop / 0.4)) + 3, '#ffffff'); c.globalAlpha = 1; } }
      else if (it.h) { const sx = hero.x - cx, sy = hero.y - cy, fr = hero.mv > 8 ? (hero.step ? 1 : 3) : 0; if (at(Math.round(hero.x / 16), Math.round(hero.y / 16)) !== C.TALL) shade(sx, sy); c.drawImage(C.heroF[hero.dir][fr], sx, sy - 5); grass(hero); }
      else if (it.cr) { const [x, y, i] = it.cr; c.drawImage(C.crystal, x - cx, y - cy); if (Math.sin(T * 5 + i * 2) > 0.8) { P(c, x - cx - 2, y - cy + 2, '#ffffff'); P(c, x - cx + 10, y - cy + 7, '#ffffff'); } }
    }
    if (room && healFx) { const k = Math.min(C.team.length, Math.floor((healFx.t - 0.4) / 0.35) + 1), fl = healFx.t > healFx.end && ((healFx.t * 9) | 0) & 1;   // les Poké Balls se posent une à une sur la machine, puis elle clignote
      for (let i = 0; i < k; i++) { const [bx, by] = C.room.slot(i), X = bx - cx, Y = by - cy; R(c, X - 1, Y - 1, 3, 1, fl ? '#fffbe0' : '#e8443c'); R(c, X - 1, Y, 3, 1, fl ? '#fffbe0' : '#27254a'); P(c, X, Y, '#ffffff'); R(c, X - 1, Y + 1, 3, 1, '#ffffff'); } if (fl) { c.globalAlpha = 0.35; R(c, C.room.px + 87 - cx, C.room.py + 16 - cy, 16, 13, '#9fe8ff'); c.globalAlpha = 1; } }
    for (const p of parts) if (p.world) { c.globalAlpha = clamp(p.life * 2.5); R(c, p.x - cx, p.y - cy, p.s, p.s, p.col); } c.globalAlpha = 1;
    if (!room) for (let i = 0; i < 14; i++) { const x = (((hash(i, 1, 90) * 360 + T * (8 + hash(i, 2, 91) * 10) - cx * 0.9) % 340) + 340) % 340 - 10, y = (((hash(i, 3, 92) * 200 + T * (5 + hash(i, 4, 93) * 6) + Math.sin(T + i) * 4 - cy * 0.9) % 200) + 200) % 200 - 10; R(c, x, y, 2, 1, '#ffd2e4'); P(c, x + 1, y + 1, '#ff9cc4'); }
  }
  function drawVille() { if (CB.full) { CB.draw(); if (fade > 0) { g.globalAlpha = clamp(fade); R(g, 0, 0, W, H, '#101a40'); g.globalAlpha = 1; } present(); return; }
    drawWorld(g, camX, camY, false);
    if (intro === 2 && !dlg && !enc && !menu && !CB.active) { box(g, 268, 6, 46, 22); text(g, 'Menu', 275, 10, '#2c4a9a', '#c8dcf8'); }
    if (st > 0.5 && st < 5) { const k = st < 1 ? easeOut((st - 0.5) / 0.5) : st > 4.5 ? 1 - (st - 4.5) / 0.5 : 1, y = Math.round(-24 + 30 * k); box(g, 6, y, 84, 22); text(g, 'Aubenuée', 16, y + 4, '#2c4a9a', '#c8dcf8'); }
    if (enc && !dlg) { const sx = hero.x - camX, sy = hero.y - camY; if (enc.t < 0.55) { box(g, sx + 3, sy - 20, 10, 13); R(g, sx + 7, sy - 17, 2, 5, '#e8483c'); R(g, sx + 7, sy - 11, 2, 2, '#e8483c'); } else if (enc.t < 1.1) { if (((enc.t * 10) | 0) & 1) { g.globalAlpha = 0.7; R(g, 0, 0, W, H, '#ffffff'); g.globalAlpha = 1; } } else { const k = clamp((enc.t - 1.1) / 0.4); for (let i = 0; i < 9; i++) { const w = Math.ceil(W * k); R(g, i & 1 ? W - w : 0, i * 20, w, 20, '#101a40'); } } }
    if (dlg) { box(g, 6, 130, 308, 46); if (dlg.name) { box(g, 10, 119, dlg.name.length * 8 + 12, 15); text(g, dlg.name, 16, 120, '#2c4a9a'); } const L = dlg.pages[dlg.i]; let left = Math.floor(dlg.n); L.forEach((s, i) => { if (left <= 0) return; text(g, s.slice(0, left), 14, 134 + i * 13, '#303850', '#c8d4e8'); left -= s.length; });
      if (dlg.n >= L.join('').length && Math.sin(T * 7) > 0) for (let j = 0; j < 4; j++) R(g, 298 + j, 166 + j, 7 - j * 2, 1, '#e8483c'); }
    if (menu) drawMenu();
    if (CB.active) CB.draw();
    if (fade > 0) { g.globalAlpha = clamp(fade); R(g, 0, 0, W, H, '#101a40'); g.globalAlpha = 1; }
    present(); }
  const rbox = (c, x, y, w, h, col) => { R(c, x + 1, y, w - 2, h, col); R(c, x, y + 1, w, h - 2, col); };
  function drawMenu() { const k = easeOut(clamp(menu.t / 0.16)), oy = Math.round((1 - k) * 10), MX = 34, MY = 6 + oy, PW = 252, PH = 168;
    g.globalAlpha = 0.5 * k; R(g, 0, 0, W, H, '#101a40'); g.globalAlpha = k;
    rbox(g, MX, MY, PW, PH, '#27356b'); rbox(g, MX + 1, MY + 1, PW - 2, PH - 2, '#f2d368'); rbox(g, MX + 2, MY + 2, PW - 4, PH - 4, '#fdf9ee');
    // bandeau : portrait du héros, « Menu », et le lieu
    R(g, MX + 3, MY + 3, PW - 6, 28, '#3f8fe8'); R(g, MX + 3, MY + 3, PW - 6, 1, '#8dcdfb'); R(g, MX + 3, MY + 17, PW - 6, 12, '#4a9bed'); R(g, MX + 3, MY + 29, PW - 6, 2, '#2c6fd0'); R(g, MX + 3, MY + 31, PW - 6, 1, '#f2d368');
    for (let i = 0; i < PW - 6; i += 2) P(g, MX + 3 + i, MY + 16, '#4a9bed');
    disc(g, MX + 20, MY + 17, 11, '#27356b'); disc(g, MX + 20, MY + 17, 10, '#f2d368'); disc(g, MX + 20, MY + 17, 8, '#eaf6ff'); g.drawImage(C.heroF[0][0], 0, 3, 16, 12, MX + 12, MY + 11, 16, 12);
    text(g, 'Menu', MX + 38, MY + 10, '#ffffff', '#2456b0'); const loc = 'Aubenuée'; text(g, loc, MX + PW - 10 - loc.length * 8, MY + 10, '#e6f4ff', '#2456b0');
    MENU.forEach((s, i) => { const [x, y0, w, h] = tileRect(i), y = y0 + oy, on = menu.sel === i;
      rbox(g, x, y, w, h, on ? '#c98a10' : '#9fc0ea'); rbox(g, x + 1, y + 1, w - 2, h - 2, on ? '#f8d038' : '#f6faff'); if (on) rbox(g, x + 2, y + 2, w - 4, h - 4, '#fff8dc'); else R(g, x + 1, y + h - 4, w - 2, 3, '#e0ebfa');
      const ic = C.menuIcons[i]; g.drawImage(ic, x + ((w - ic.width) >> 1), y + 2 - (on && Math.sin(T * 9) > 0 ? 1 : 0)); text(g, s, x + ((w - s.length * 8) >> 1), y + 18, on ? '#8a5a00' : '#303850'); });
    { const [x, y0, w, h] = tileRect(9), y = y0 + oy, on = menu.sel === 9;   // le grand bouton du retour
      rbox(g, x, y, w, h, on ? '#f8d038' : '#16306e'); rbox(g, x + 1, y + 1, w - 2, h - 2, on ? '#3f8fe8' : '#2c5cc0'); R(g, x + 2, y + 2, w - 4, 1, on ? '#a4d9fd' : '#5a8ae0'); R(g, x + 1, y + h - 4, w - 2, 3, on ? '#2c6fd0' : '#234aa6');
      g.drawImage(C.menuIcons[9], x + 6, y + 2 - (on && Math.sin(T * 9) > 0 ? 1 : 0)); text(g, MENU_3D, x + 26, y + 4, on ? '#fff6c0' : '#ffffff', '#16306e'); }
    g.globalAlpha = 1; }

  /* ---------- le retour : des pixels à la 3D (depuis le menu, à tout moment) ---------- */
  let gone = false; const T_R1 = 1.3, T_R2 = 2.6, T_R3 = 4.6, RSTEPS = [[2.6, 320], [3.0, 400], [3.4, 480], [3.8, 640], [4.15, 0]];
  function upRetour(dt) { const hs = st < T_R1 ? { x: hero.x - camX + 8, y: hero.y - camY + 16 } : heroBuf(1.1);
    if (st < T_R2 && Math.random() < 0.8) parts.push({ x: hs.x + (Math.random() - 0.5) * (st < T_R1 ? 22 : 70), y: hs.y - Math.random() * 6, vx: 0, vy: -(20 + Math.random() * 50), s: 1 + ((Math.random() * 2) | 0), col: ['#ffffff', '#9fe8ff', '#ffe98a'][(Math.random() * 3) | 0], life: 0.6 + Math.random() * 0.8 });
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; if ((p.life -= dt) <= 0) parts.splice(i, 1); }
    spin += dt * (st < T_R1 ? 6 + 10 * st : Math.max(0, 14 * (1 - (st - T_R1) / 0.9)));
    if (st >= T_R3) { if (BR) { if (!gone) { gone = true; BR.back(); } return; } reset(); scene = 'bourg'; st = 0; Object.assign(bd, { i: 0, n: 0, mode: 'retour', sel: 0 }); } }
  function drawRetour() {
    const white = (c, f) => { if (f > 0) { c.globalAlpha = f; R(c, 0, 0, W, H, '#ffffff'); c.globalAlpha = 1; } };
    if (st < T_R1) {   // dans la ville : le héros tourne dans une colonne de lumière
      drawWorld(g, camX, camY, true); const sx = hero.x - camX + 8, sy = hero.y - camY + 16;
      column(g, sx, sy, 20 * ease(clamp(st / 0.5)), 0.6 * clamp(st / 0.4)); drawParts(g); bigHero(g, SPIN[(spin | 0) % 4], 0, sx, sy - Math.round(8 * ease(clamp(st / T_R1))), 1, clamp((st - 0.5) / 0.6));
      bars = clamp((st - 0.85) / 0.4); white(g, bars); present(); return; }
    if (st < T_R2) {   // il réapparaît à Bourg-Pépère, encore en gros pixels
      const hb = heroBuf(1.1), bg = b320(), u = st - T_R1; if (bg) g.drawImage(bg, 0, 0); else R(g, 0, 0, W, H, '#7ab');
      column(g, hb.x, hb.y, 40, 0.5); drawParts(g); bigHero(g, u > 0.9 ? 0 : SPIN[(spin | 0) % 4], 0, hb.x, hb.y + 1, 6, clamp((u - 0.95) / 0.3));
      bars = Math.max(clamp(1 - u / 0.45), clamp((u - 1.0) / 0.3)); white(g, bars); present(); return; }
    // puis le monde retrouve sa netteté et son relief, palier par palier
    cover(() => {
    const z = 1.1 - 0.1 * ease(clamp((st - T_R2) / 1.7)), hb = heroBuf(z); let res = 320, since = 9; for (const [t, r] of RSTEPS) if (st >= t) { res = r; since = st - t; }
    photo(photoA, z, res, res && res <= 400);
    if (since < 0.1) for (let i = 0; i < 4; i++) { const y = vy + ((hash(i, (st * 30) | 0, 5) * vh) | 0), h = (8 + hash(i, 3, (st * 30) | 0) * 40) * S / 4, dx = (hash(i, 4, (st * 30) | 0) - 0.5) * 60 * S / 4; ctx.drawImage(cv, vx, y, vw, h, vx + dx, y, vw, h); }
    og.clearRect(0, 0, W, H); const k = clamp((st - T_R2) / 0.9); column(og, hb.x, hb.y, 44 * (1 - ease(k)), 0.5 * (1 - k)); ctx.imageSmoothingEnabled = false; ctx.drawImage(ovl, vx, vy, vw, vh);
    const f = clamp(1 - (st - T_R2) / 0.45); if (f > 0) { ctx.fillStyle = 'rgba(255,255,255,' + f + ')'; ctx.fillRect(vx, vy, vw, vh); }
    });
  }
  function update(dt) { T += dt; st += dt; if (scene === 'bourg') upBourg(dt); else if (scene === 'voyage') upVoyage(dt); else if (scene === 'retour') upRetour(dt); else upVille(dt); act = false; }
  function draw() { bars = 0; aide.style.opacity = scene === 'voyage' || scene === 'retour' || dlg || enc || CB.active ? 0 : 1; if (scene === 'bourg') drawBourg(); else if (scene === 'voyage') drawVoyage(); else if (scene === 'retour') drawRetour(); else drawVille(); }
  addEventListener('contextmenu', e => { e.preventDefault(); if (CB.active) CB.back(); else if (menu) menu = null; });   // clic droit : revenir en arrière
  const M = C.M = { pause: false, persist, syncFollowers, get scene() { return scene; }, get st() { return st; }, hero, followers, wilds, npcs, buf, cv, held,
    get menu() { return menu; }, toggleMenu, combat: CB, fight(dex, shiny) { land(); intro = 2; st = 9; fade = 0; CB.start(dex, () => { enc = null; }, shiny); }, shinyNext() { forceShiny = true; },
    go(s, t = 0) { if (s === 'ville') land(); else if (s === 'bourg') restart(); else if (s === 'retour') { land(); intro = 2; st = 9; update(1 / 60); scene = 'retour'; spin = 0; parts.length = 0; } else { reset(); scene = 'voyage'; spin = 0; streamY = 0; } st = 0; while (st < t - 1e-9) update(1 / 60); draw(); },
    step(n = 1) { for (let i = 0; i < n; i++) update(1 / 60); draw(); }, tp(tx, ty) { Object.assign(hero, ent(tx, ty)); followers.forEach((f, i) => Object.assign(f, ent(tx - 1 - i, ty, { dex: f.dex, on: true, pop: 0, dir: 2 }))); intro = 2; dlg = null; st = 9; }, act() { act = true; }, say };
  let last = performance.now(), acc = 0;
  let shown = false;
  function loop(now) { requestAnimationFrame(loop); if (M.pause) { last = now; return; } acc += Math.min(0.1, (now - last) / 1000); last = now; while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; } draw(); if (BR && !shown) { shown = true; BR.ready(); } }
  // dans le jeu : on arrive par le voyage, ou directement en ville quand on reprend une partie sauvegardée là-haut
  function startInGame() { aide.style.display = 'none'; if (BR.mode === 'ville') { land(); parts.length = 0; intro = 2; st = 9; const p = BR.state && BR.state.pos; if (p && inb(p[0], p[1]) && !solid[I(p[0], p[1])]) { Object.assign(hero, ent(p[0], p[1])); followers.forEach(f => Object.assign(f, ent(p[0], p[1], { dex: f.dex, on: true, pop: 0, dir: 0 }))); } else followers.forEach(f => { f.on = true; }); } else { reset(); scene = 'voyage'; st = 0; spin = 0; streamY = 0; } }
  const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('8px "Press Start 2P"', 'Éé'), document.fonts.load('600 20px "Barlow Condensed"', 'Éé')]) : Promise.resolve();
  Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).catch(() => { }).then(() => { wilds.forEach(w => place(w, true)); if (BR) startInGame(); else if (location.hash === '#ville') land(); requestAnimationFrame(loop); });
})();
