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
  // la petite image d'un chromatique : il n'en existe pas de toute faite, alors on repeint la petite image normale
  // avec les couleurs de sa grande image chromatique (chaque couleur normale → sa couleur chromatique)
  const shinies = {}, shinyIco = dex => { if (shinies[dex]) return shinies[dex]; const c = shinies[dex] = document.createElement('canvas'); c.width = c.height = 0;
    const a = ico(dex), n = CB.sprite(dex, false, false), s = CB.sprite(dex, false, true); let left = 3;
    const go = () => { if (--left || !a.naturalWidth || !n.naturalWidth || n.naturalWidth !== s.naturalWidth || n.naturalHeight !== s.naturalHeight) return;
      try { const px = im => { const [o, x] = mk(im.naturalWidth, im.naturalHeight); x.drawImage(im, 0, 0); return x.getImageData(0, 0, o.width, o.height); }, N = px(n).data, S = px(s).data, votes = {};
        for (let i = 0; i < N.length; i += 4) { if (N[i + 3] < 200 || S[i + 3] < 200) continue; const k = N[i] << 16 | N[i + 1] << 8 | N[i + 2], v = votes[k] || (votes[k] = {}), q = S[i] << 16 | S[i + 1] << 8 | S[i + 2]; v[q] = (v[q] || 0) + 1; }
        const pal = Object.keys(votes).map(k => { let b = 0, bn = 0; for (const q in votes[k]) if (votes[k][q] > bn) { bn = votes[k][q]; b = +q; } return [k >> 16 & 255, k >> 8 & 255, k & 255, (b >> 16 & 255) - (k >> 16 & 255), (b >> 8 & 255) - (k >> 8 & 255), (b & 255) - (k & 255)]; }); if (!pal.length) return;
        // à quelle couleur de la grande image ressemble une couleur de la petite : pour une couleur vive, la même teinte
        // (la petite image a souvent des tons un peu différents) ; pour un gris ou un noir, la couleur la plus proche
        const ton = q => { const mx = Math.max(q[0], q[1], q[2]), mn = Math.min(q[0], q[1], q[2]), ch = mx - mn; let h = 0; if (ch) { h = mx === q[0] ? ((q[1] - q[2]) / ch + 6) % 6 : mx === q[1] ? (q[2] - q[0]) / ch + 2 : (q[0] - q[1]) / ch + 4; } return [ch, h * 60, (mx + mn) / 2]; };
        for (const q of pal) q.t = ton(q);
        const vifs = pal.filter(q => q.t[0] > 40), ternes = pal.filter(q => q.t[0] <= 60), memo = {};
        const proche = (r, g2, b2) => { const k = r << 16 | g2 << 8 | b2; if (memo[k]) return memo[k]; const t = ton([r, g2, b2]); let best = null, bd = 1e9;
          if (t[0] > 40) for (const q of vifs) { let dh = Math.abs(q.t[1] - t[1]); if (dh > 180) dh = 360 - dh; if (dh > 60) continue; const e = (dh / 60) ** 2 + ((q.t[2] - t[2]) / 100) ** 2; if (e < bd) { bd = e; best = q; } }
          if (!best) for (const q of (t[0] <= 40 && ternes.length ? ternes : pal)) { const e = (q[0] - r) ** 2 + (q[1] - g2) ** 2 + (q[2] - b2) ** 2; if (e < bd) { bd = e; best = q; } }
          return memo[k] = best; };
        const d = px(a), p = d.data; for (let i = 0; i < p.length; i += 4) { if (!p[i + 3]) continue; const best = proche(p[i], p[i + 1], p[i + 2]); for (let k = 0; k < 3; k++) p[i + k] = Math.max(0, Math.min(255, p[i + k] + best[3 + k])); }
        c.width = a.naturalWidth; c.height = a.naturalHeight; c.getContext('2d').putImageData(d, 0, 0); } catch (e) { } };
    for (const im of [a, n, s]) { if (im.complete) go(); else { im.addEventListener('load', go); im.addEventListener('error', go); } } return c; };
  C.shinyIco = shinyIco;
  const whiteOf = c => { const [o, x] = mk(c.width, c.height); x.drawImage(c, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); return o; };
  const heroW = C.heroF.map(d => d.map(whiteOf));

  /* ---------- texte en pixels (police Press Start 2P, rendue nette) ---------- */
  let FONT = '8px "Press Start 2P", monospace'; const glyphs = {};
  const ACC = { 'É': ['E', 0], 'È': ['E', 1], 'Ê': ['E', 2], 'À': ['A', 1], 'Î': ['I', 2], 'Ô': ['O', 2] }, ACCENT = [[[4, 0, 2], [3, 1, 2]], [[1, 0, 2], [2, 1, 2]], [[2, 0, 3], [1, 1, 2], [4, 1, 2]]];
  const hex = c => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  // chaque lettre est tracée quatre fois plus grande, puis on ne garde que le centre de chaque carré : des pixels francs, sans bavure
  const glyph = (ch, col) => { const k = ch + col; if (glyphs[k]) return glyphs[k];
    if (ch === '₽') { const [c, x] = mk(8, 12); x.fillStyle = col; ['.XXXXX.', '.XX..XX', '.XX..XX', '.XXXXX.', 'XXXX...', '.XX....', '.XX....'].forEach((r, j) => { for (let p = 0; p < 7; p++) if (r[p] === 'X') x.fillRect(p, 2 + j, 1, 1); }); return glyphs[k] = c; } const [big, bx] = mk(32, 48), [c, x] = mk(8, 12), cap = ACC[ch]; bx.font = '32px "Press Start 2P", monospace'; bx.textBaseline = 'alphabetic'; bx.fillStyle = '#fff'; bx.fillText(cap ? cap[0] : ch, 0, 40);
    const a = bx.getImageData(0, 0, 32, 48).data; x.fillStyle = col; for (let j = 0; j < 12; j++) for (let p = 0; p < 8; p++) if (a[((j * 4 + 2) * 32 + p * 4 + 2) * 4 + 3] > 128) x.fillRect(p, j, 1, 1);
    if (cap) for (const [ax, ay, aw] of ACCENT[cap[1]]) x.fillRect(ax, ay, aw, 1);   // majuscules accentuées : la police les rapetisse, on pose donc l'accent nous-mêmes
    return glyphs[k] = c; };
  const text = (c, s, x, y, col = '#303850', sh = null) => { for (let i = 0; i < s.length; i++) { if (s[i] === ' ') continue; if (sh) c.drawImage(glyph(s[i], sh), x + i * 8 + 1, y + 1); c.drawImage(glyph(s[i], col), x + i * 8, y); } };
  const wrap = (s, n) => { const out = [], ws = []; let l = ''; for (const w of s.split(' ')) { if (ws.length && /^[!?:;»]+$/.test(w)) ws[ws.length - 1] += ' ' + w; else ws.push(w); }   /* un « ! » ne part jamais seul à la ligne : il emmène son mot */ for (const w of ws) { if ((l + ' ' + w).trim().length > n) { out.push(l); l = w; } else l = (l + ' ' + w).trim(); } if (l) out.push(l); return out; };
  const box = (c, x, y, w, h) => { R(c, x + 1, y, w - 2, h, '#2c4a9a'); R(c, x, y + 1, w, h - 2, '#2c4a9a'); R(c, x + 1, y + 1, w - 2, h - 2, '#8fc8ff'); R(c, x + 2, y + 2, w - 4, h - 4, '#f8fbff'); R(c, x + 2, y + h - 4, w - 4, 2, '#dfeafa'); };
  const CB = C.Combat({ g, text, box, wrap, ico, img, ok });   // les combats (combat.js)
  Object.keys(C.DEX).forEach(d => ico(+d));   // icônes chargées d'avance, pour qu'elles n'apparaissent pas en retard

  /* ---------- commandes ---------- */
  // les flèches et Entrée marchent toujours ; les autres touches (E pour valider, au départ) sont celles du monde 3D et se règlent dans Menu, Options
  const held = [], ARROWS = { ArrowDown: 0, ArrowLeft: 1, ArrowRight: 2, ArrowUp: 3 }, DIRACT = { down: 0, left: 1, right: 2, up: 3 };
  const keyOf = e => { const a = C.keyAct(e.code); return { a, d: ARROWS[e.code] != null ? ARROWS[e.code] : DIRACT[a] != null ? DIRACT[a] : null, yes: a === 'act' || (!a && (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter')) }; };
  const quick = a => { if (scene !== 'ville' || intro !== 2 || dlg || enc || healFx || spot || menu || CB.active || hero.mv > 0) return; held.length = 0; CB.open(a, () => { syncFollowers(); persist(); }); };   // la touche du sac ou de l'équipe : ouverture directe
  let act = false, run = false;
  addEventListener('keydown', e => { const { a, d, yes } = keyOf(e); if (CB.capturing) { e.preventDefault(); if (!e.repeat) CB.key(e.code); return; } if (d != null || yes) e.preventDefault(); if (e.repeat) return;
    if (CB.active) { if (d != null) CB.dir(d); else if (yes) act = true; else if (e.code === 'Escape' || e.code === 'Backspace' || (!a && e.code === 'KeyX')) CB.back(); return; }
    if (d != null) { if (!held.includes(d)) held.push(d); if (scene === 'bourg' && bd.mode === 'ask') bd.sel = d === 1 || d === 3 ? 0 : 1; if (scene === 'ville' && menu) menuMove(d); } else if (yes) act = true; else if (a === 'run') run = true; else if (e.code === 'Escape' || (!a && (e.key === 'm' || e.key === 'M'))) toggleMenu(); else if (a === 'bag' || a === 'team') quick(a); else if (!BR && !a && e.code === 'KeyR') restart(); else if (!BR && !a && e.code === 'KeyV') land(); });
  addEventListener('keyup', e => { const { a, d } = keyOf(e); if (d != null) { const i = held.indexOf(d); if (i >= 0) held.splice(i, 1); } if (a === 'run') run = false; });
  addEventListener('blur', () => { held.length = 0; run = false; });
  let btns = [];
  cv.addEventListener('pointerdown', e => { const r = cv.getBoundingClientRect(), x = (e.clientX - r.left) * cv.width / r.width, y = (e.clientY - r.top) * cv.height / r.height; if (scene === 'bourg' && bd.mode === 'ask') { const b = btns.findIndex(b => x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3]); if (b >= 0) { bd.sel = b; act = true; } }
    else if (scene === 'ville') { const bx = (x - vx) / S, by = (y - vy) / S; if (CB.active) { if (!CB.click(bx, by) && !CB.choosing) act = true; } else if (menu) { const i = menuHit(bx, by); if (i >= 0) { menu.sel = i; act = true; } else if (bx < 34 || bx > 286 || by < 6 || by > 174) menu = null; } else if (bx >= 268 && by <= 28 && intro === 2 && !dlg && !enc) toggleMenu(); else act = true; }
    else act = true; });
  addEventListener('pointerup', () => { if (scene === 'ville' && CB.active) CB.release(); });   // fin d'un glisser dans l'écran Équipe
  cv.addEventListener('wheel', e => { if (scene === 'ville' && CB.active) { CB.wheel(e.deltaY > 0 ? 0 : 3); e.preventDefault(); } }, { passive: false });   // la molette : monter et descendre dans les listes
  cv.addEventListener('pointermove', e => { if (scene !== 'ville' || !(menu || CB.active)) return; const r = cv.getBoundingClientRect(), bx = ((e.clientX - r.left) * cv.width / r.width - vx) / S, by = ((e.clientY - r.top) * cv.height / r.height - vy) / S; if (CB.active) return CB.dragMove(bx, by) || CB.hover(bx, by); const i = menuHit(bx, by); if (i >= 0) menu.sel = i; });

  /* ---------- état ---------- */
  let healFx = null, scene = 'bourg', st = 0, T = 0, dlg = null, enc = null, intro = 0, camX = 0, camY = 0, streamY = 0, spin = 0, menu = null, fade = 0;
  // le menu : les mêmes entrées que celui du monde 3D, en plus simple ; le choix n° 9 est le grand bouton « Retourner dans le monde 3D »
  const MENU = ['Équipe', 'Pokédex', 'Sac', 'Carte', 'Dresseur', 'Options', 'Sauver', 'Boîte PC', 'Titre'], MENU_3D = 'Retourner dans le monde 3D';
  const tileRect = i => i === 9 ? [42, 149, 236, 20] : [42 + (i % 3) * 80, 40 + ((i / 3) | 0) * 36, 76, 32];
  const menuHit = (bx, by) => { for (let i = 0; i < 10; i++) { const [x, y, w, h] = tileRect(i); if (bx >= x && bx < x + w && by >= y && by < y + h) return i; } return -1; };
  function toggleMenu() { if (scene !== 'ville' || intro !== 2 || dlg || enc || healFx || spot || CB.active) return; menu = menu ? null : { sel: 0, t: 0 }; C.sfx(menu ? 'menu' : 'menuClose'); }
  function menuMove(d) { let s = menu.sel; if (s === 9) { if (d === 3) s = 7; } else if (d === 1) s = s % 3 ? s - 1 : s + 2; else if (d === 2) s = s % 3 === 2 ? s - 2 : s + 1; else if (d === 3) s = s >= 3 ? s - 3 : 9; else s = s >= 6 ? 9 : s + 3; menu.sel = s; }
  const DIRS = [[0, 1], [-1, 0], [1, 0], [0, -1]];
  const ent = (tx, ty, o) => Object.assign({ tx, ty, x: tx * 16, y: ty * 16, dir: 0, mv: 0, sp: 1, step: 0, turn: 0, cont: 0 }, o);
  const hero = ent(8, 30), shOf = m => m.shiny === 2 ? 2 : m.shiny ? 1 : 0, followers = C.follow ? [ent(7, 30, { dex: C.follow.dex, shiny: shOf(C.follow), on: false, pop: 0, dir: 2 })] : [];   // le Pokémon sorti de sa Ball suit le héros (on le choisit dans le menu Équipe)
  const syncFollowers = () => { const m = C.team.includes(C.follow) ? C.follow : null, f = followers[0]; if (!m) { followers.length = 0; return; } if (f) { if (f.dex !== m.dex) f.pop = 0.4; if (f.shiny !== shOf(m)) f.pop = 0.4; f.dex = m.dex; f.shiny = shOf(m); } else followers.push(ent(hero.tx, hero.ty, { dex: m.dex, shiny: shOf(m), on: true, pop: 0.4, dir: hero.dir })); };
  const persist = () => { if (BR) BR.store(Object.assign(C.snapshot(), { pos: [hero.tx, hero.ty] })); };
  const parts = [];
  // les habitants : planches de personnages fournies par le créateur du jeu (pnj/foret.png et pnj/eau.png : 16 personnages par planche, 3 images × 4 directions de 18 × 26)
  const SH = [img('pnj/foret.png'), img('pnj/eau.png')], BS = [img('pnj/foret-combat.png'), img('pnj/eau-combat.png')];   // en marche (18 × 26) et en pose de combat (64 × 64), dans le même ordre
  // quelques personnages reprennent un dessin des planches avec d'autres couleurs : Max (casque jaune, veste brune), la Team Pflicht (violet), Helga (orange et violet)
  const mn = Math.min, TINTS = {
    max: (r, g, b, y, top) => r > g * 2.2 && r > b * 2.2 ? (y < top ? [mn(255, r * 1.15), r * 0.84, r * 0.16] : [r * 0.62, r * 0.47, r * 0.33]) : null,
    pflicht: (r, g, b) => g > r * 1.12 && g > b * 1.12 ? [g * 0.78, g * 0.34, mn(255, g * 1.12)] : null,
    k6: (r, g, b) => r > 150 && g > 150 && b > 150 && Math.max(r, g, b) - mn(r, g, b) < 44 ? [mn(255, r * 1.04), g * 0.83, b * 0.2] : null,
    volt: (r, g, b) => g > r * 1.12 && g > b * 1.12 ? [mn(255, g * 1.95), mn(255, g * 1.58), g * 0.34] : null,
    helga: (r, g, b) => r > g * 2.2 && r > b * 2.2 ? [mn(255, r * 1.12), r * 0.5, r * 0.1] : b > r * 1.25 && b > g * 1.1 ? [b * 0.5, b * 0.22, b * 0.66] : null };
  const tinted = {}, tintSheet = (im, ch, f, top) => { const [c, x] = mk(im.naturalWidth, im.naturalHeight); x.drawImage(im, 0, 0); const D = x.getImageData(0, 0, c.width, c.height), d = D.data;
    for (let p = 0; p < d.length; p += 4) { if (d[p + 3] < 20) continue; const o = f(d[p], d[p + 1], d[p + 2], (((p >> 2) / c.width) | 0) % ch, top); if (o) { d[p] = o[0]; d[p + 1] = o[1]; d[p + 2] = o[2]; } } x.putImageData(D, 0, 0); return c; };
  const sheet = (set, sh, tint) => { const im = set[sh]; if (!tint) return im; const k = (set === SH ? 'o' : 'b') + sh + tint; if (!tinted[k] && ok(im)) tinted[k] = tintSheet(im, set === SH ? 26 : 64, TINTS[tint], set === SH ? 13 : 14); return tinted[k] || null; };
  const F = C.flags; let spot = null, flash = 0;
  // la musique du lieu : chaque endroit a la sienne (voir musique.js) ; les combats passent devant, puis elle reprend
  const tune = () => { if (!C.music) return; let k = null; if (scene === 'voyage' || scene === 'retour') k = 'voyage';
    else if (scene !== 'bourg') { const r = roomOf(); k = r === C.cave || r === C.cave2 ? 'grotte' : r === C.gymRoom || r === C.arena2 || r === C.arena3 ? 'arene' : r === C.shopRoom ? 'boutique' : r ? 'centre' : hero.tx >= 55 ? 'route' : 'ville'; }   // une grotte n'a pas encore son morceau à elle : « grotte » joue celui de l'Arène (voir musique.js)
    if (k !== C.music.place) C.music.set(k); };
  // la carte du menu : tout le monde extérieur, photographié une fois puis réduit ; avec l'endroit où se trouve le héros
  let mapImg = null; C.mapShot = () => { if (!mapImg) { const Wd = C.MW * 16, Hd = C.OH * 16, [big, bx] = C.mk(Wd, Hd), [tmp, tx] = C.mk(C.W, C.H), [flat, fx] = C.mk(C.W, C.H), sky = C.sky, cl = C.clouds; R(fx, 0, 0, C.W, C.H, '#a9d8fb'); C.sky = flat; C.clouds = [];
      for (const y of [0, 180, 360, 540, 720, Hd - 180]) for (let x = 0; x < Wd; x += C.W) { drawWorld(tx, x, y, true); bx.drawImage(tmp, x, y); } C.sky = sky; C.clouds = cl; mapImg = big; }
    const r = roomOf(); return { img: mapImg, hero: r ? [r.out[0] * 16 + 8, r.out[1] * 16 + 8] : [hero.x + 8, hero.y + 8] }; };
  const roomOf = () => hero.ty < C.OH ? null : hero.ty >= C.cave.y0 ? (hero.tx >= C.cave2.x0 ? C.cave2 : hero.tx >= C.arena2.x0 ? C.arena2 : C.cave) : hero.tx >= C.arena3.x0 ? C.arena3 : [C.gymRoom, C.shopRoom].find(r => hero.tx >= r.x0 && hero.tx <= r.x1) || C.room;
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
  npcs[0].talk[0] = ['Bienvenue à Aubenuée, la première des Îles Célestes ! Enfin... c\'est ce qui est écrit sur le panneau. Moi, je ne me souviens de rien.', 'L\'Arène de Max a un toit brun : au nord-ouest de la fontaine. Le Centre Pokémon a un toit rouge : au nord-est. La Boutique a un toit bleu : au sud-est.', 'Les Pokémon sauvages se promènent dans les hautes herbes du Jardin des Nuées, tout à l\'est. Attrapes-en : tu en auras besoin contre Max.', 'Pour parler et valider : la touche ' + C.keyName(C.keys.bind.act) + ', ou Entrée. Toutes les touches se changent dans le menu, page Options : ce sont les mêmes que dans le monde 3D.', 'Pense à sauvegarder depuis le menu (touche Échap). C\'est aussi par là que tu retournes dans le monde 3D, quand tu veux.'];
  // tout le monde a perdu la mémoire : chacun le dit à sa façon, avant ses phrases habituelles
  const AMN = { 'Mamie Coco': ['Je ne sais plus comment je m\'appelle. Mais je sais que ce jus d\'ananas est à moi. On n\'oublie pas l\'essentiel.'],
    'Mirette': ['Tout le monde a perdu la mémoire ce matin. Sauf moi ! Grâce au chapeau. Enfin... je crois que je m\'appelle Mirette. C\'est écrit dans le chapeau.'],
    'Costaud Rocco': ['J\'ai oublié mon nom, mon âge et mon adresse. Mais pas mes biceps. Eux, ils sont inoubliables.'],
    'Capucine': ['Ce matin, j\'ai trouvé ces fleurs devant moi. Je ne sais pas à qui elles sont. Je les arrose quand même, au cas où ce serait à moi.'],
    'Randonneur Basile': ['L\'Arène ? Le grand toit brun, à l\'ouest. Max y est assis depuis ce matin. Il regarde ses mains et répète : j\'aimerais bien me rappeler... mais je peux pas.'],
    'Vieux Barnabé': ['Perdre la mémoire à mon âge, c\'est reposant. Je n\'ai plus aucune dette. Enfin... plus aucune dont je me souvienne.'],
    'Prof. Bécher': ['Tout le monde a tout oublié le même matin, juste quand ces gens en violet sont passés. Coïncidence ? Je ne sais pas : j\'ai oublié ce que veut dire coïncidence.'],
    'Timéo': ['On dit que le dernier Pokémon de Max est un Pokémon Psy terrifiant. Les attaques Psy ne font rien aux Pokémon Ténèbres... et il y a parfois des Cornèbre dans le Jardin des Nuées !'],
    'Pêcheur Gaston': ['J\'ai oublié comment on pêche. Du coup, j\'attends que les poissons m\'expliquent.'],
    'Lilou': ['Maman a oublié mon prénom ce matin. Elle m\'appelle Machine. J\'aime bien, en fait.'] };
  npcs.forEach(n => { if (AMN[n.name]) n.talk.unshift(AMN[n.name]); });
  // la Team Pflicht, présente à l'arrivée (elle repart à la fin de la scène)
  const PF = [ent(5, 30, { sh: 0, ch: 7, tint: 'helga', name: 'Kommandantin Helga', dir: 2, talk: [['...']] }),
    ent(5, 29, { sh: 0, ch: 14, tint: 'pflicht', name: 'Sbire Bodo', dir: 2, talk: [['...']], tr: { id: 'bodo', sight: 0, team: [[19, 5], [41, 6]], money: 300, lose: 'Flishtin... fazen... aïe.', before: ['...'], after: [['...']] } }),
    ent(5, 31, { sh: 0, ch: 15, tint: 'pflicht', name: 'Sbire Heidi', dir: 2, talk: [['...']] })];
  if (!F.intro) npcs.push(...PF);
  const G = C.gymRoom, K = C.shopRoom.clerks;
  npcs.push(
    // dresseurs du Jardin des Nuées et du Centre
    ent(60, 28, { sh: 0, ch: 13, name: 'Scoute Zoé', dir: 0, tr: { id: 'zoe', sight: 3, team: [[396, 6], [300, 7]], money: 280, lose: 'Toujours prête... à perdre, apparemment.',
      before: ['Halte ! Chez les scouts, on ne passe pas sans combattre. Enfin... je crois. J\'ai oublié le règlement.'], after: [['Je ne me souviens plus du règlement des scouts. Mais je me souviens de ma défaite. C\'est injuste.'], ['Le Jardin des Nuées est juste là. Les Pokémon rares aiment le fond du jardin.']] } }),
    ent(64, 34, { sh: 0, ch: 4, name: 'Chasseuse Maya', dir: 2, tr: { id: 'maya', sight: 3, team: [[415, 7], [193, 8]], money: 320, lose: 'Mes insectes ! Rentrez dans le filet ! Ou l\'inverse !',
      before: ['Mon filet ! Mes insectes ! Je ne sais plus lequel sert à attraper l\'autre. Combattons, ça me reviendra !'], after: [['Ça ne m\'est pas revenu. Mais la Filet Ball de la Boutique marche très bien sur les Pokémon Insecte. Ça, je l\'ai lu sur l\'étiquette.']] } }),
    ent(42, 66, { sh: 0, ch: 8, name: 'Chercheuse Ada', dir: 1, tr: { id: 'ada', sight: 0, team: [[433, 8], [358, 9]], money: 400, lose: 'Résultat de l\'expérience : j\'ai perdu. Et ça, hélas, je m\'en souviendrai.',
      before: ['J\'étudie la perte de mémoire d\'Aubenuée. Hypothèse : un bon combat stimule les neurones. Tu veux bien servir de cobaye ?'], after: [['Conclusion : le combat ne rend pas la mémoire. Mais il fait passer le temps.'], ['Le dernier Pokémon de Max attaque avec l\'esprit. Les Pokémon Ténèbres y sont insensibles. Note-le. Moi, je vais l\'oublier.']] } }),
    // l'Arène : un gardien dans la salle des rochers, deux dresseurs dans la salle des cristaux (chacun connaît un morceau du code), puis Max et son Mewtwo
    ent(G.t1[0], G.t1[1], { sh: 0, ch: 2, name: 'Montagnard Gaspard', dir: 0, tr: { id: 'gaspard', sight: 3, team: [[74, 10], [27, 10], [74, 11]], money: 480, lose: 'Mes cailloux... J\'avais un nom pour chacun. Envolés.',
      before: ['Halte ! Qui va là ? ... Et moi, je vais où ? Peu importe : je garde la Salle de la Force. Ça, mes jambes s\'en souviennent !'],
      after: [['Un souvenir me revient ! Les cristaux de la salle suivante... on commence toujours par le BLEU. Bleu comme le ciel d\'ici.'], ['Les rochers au signe doré se poussent : marche contre eux. Trois rochers, trois dalles. Ça, mes bras s\'en souviennent.'], ['Le premier cristal, c\'est le BLEU. Je te le redis, des fois que tu aurais oublié. Ça arrive à des gens très bien.']] } }),
    ent(G.t2[0], G.t2[1], { sh: 0, ch: 3, name: 'Montagnarde Hilda', dir: 2, tr: { id: 'hilda', sight: 9, team: [[66, 11], [74, 11], [95, 12]], money: 520, lose: 'Bien joué. Je vais l\'écrire sur mon autre main.',
      before: ['Stop ! Personne ne touche aux cristaux sans passer par moi. Je ne sais plus pourquoi. Mais c\'est écrit sur ma main.'],
      after: [['Sur ma main, il y a aussi écrit : "le ROUGE vient juste après le JAUNE". Je ne sais pas ce que ça ouvre. Toi, peut-être.'], ['Attention au dernier Pokémon de Max. Il ne vient pas d\'ici. Il est apparu ce matin à côté de lui, comme s\'il veillait sur lui.'], ['Le ROUGE, juste après le JAUNE. C\'est toujours écrit. J\'ai vérifié.']] } }),
    ent(G.t3[0], G.t3[1], { sh: 0, ch: 10, name: 'Ermite Anselme', dir: 1, tr: { id: 'anselme', sight: 9, team: [[41, 11], [27, 12], [95, 12]], money: 540, lose: 'Bah. À mon âge, perdre, c\'est encore faire quelque chose.',
      before: ['Chut ! J\'essayais de me rappeler si j\'ai fermé le gaz. Il y a quarante ans. Tu m\'as déconcentré : en garde !'],
      after: [['Une seule chose est sûre dans la vie : le VERT vient toujours en dernier. Ne me demande pas pourquoi.'], ['Quatre cristaux, quatre couleurs. Si tu te trompes, ils s\'éteignent, et tu recommences. Comme moi tous les matins.'], ['Le VERT en dernier. Et le gaz... non, ça, je ne sais toujours pas.']] } }),
    ent(G.max[0], G.max[1], { sh: 0, ch: 6, tint: 'max', name: 'Max', dir: 0, tr: { id: 'max', sight: 0, potion: 1, money: 2600, lose: 'Ce combat... Je l\'ai déjà perdu contre toi, pas vrai ?',
      team: [[74, 13, ['Charge', 'Jet-Pierres', 'Roulade', 'Piétisol']], [111, 14, ['Coup de Boule', 'Piétisol', 'Jet-Pierres']], [95, 15, ['Charge', 'Jet-Pierres', 'Piétisol', 'Éboulement']], [150, 16, ['Choc Mental', 'Étonnement', 'Rafale Psy', 'Météores'], { mega: 1 }]],
      before: ['... Toi. Ton visage me dit quelque chose.', 'Je suis Max. Enfin... c\'est écrit sur la porte. Il paraît que j\'étais champion d\'arène, tout en bas, dans une autre vie.', 'Une arène de roche. Un Onix. Un casque. J\'aimerais bien me rappeler... mais je peux pas.', 'Et ce Pokémon, à côté de moi ? Aucune idée d\'où il sort. Il me suit depuis ce matin. Il a l\'air... très, très fort.', 'Tu as ouvert mes deux portes. Même moi, je ne savais plus comment. Bats-toi contre moi : mes mains, elles, se souviennent peut-être.'],
      won: () => { F.badge = 1; caveSync(); CB.give('ct:Éboulement'); persist(); C.sfx('heal'); say(['Bourg... Bourg-quelque chose. Pépère ? Oui ! Bourg-Pépère ! C\'est là qu\'on s\'est battus, toi et moi !', 'Et après... après... J\'aimerais bien me rappeler la suite... mais je peux pas.', 'Une chose me revient quand même : quand on perd, on donne un badge. Tiens. Le Badge Souvenir. Le nom m\'est venu tout seul.', 'Tu reçois le Badge Souvenir ! Max te tend aussi la CT Éboulement, retrouvée au fond de sa poche.', 'Les gens en violet... Ils sont passés ce matin, juste avant que tout le monde oublie tout. Ils parlaient de trois Pokémon légendaires, et d\'une base, loin vers l\'est.', 'Retrouve-les. Moi, je reste ici. Je vais essayer de me rappeler où j\'ai rangé ma mémoire.'], 'Max', giftMax); },
      after: [['J\'aimerais bien me rappeler ce que je voulais te dire... mais je peux pas.'], ['Mewtwo ? C\'est son nom ? Joli. Je vais l\'écrire quelque part. Sur ma main, tiens.'], ['Traverse le Jardin des Nuées, à l\'est, puis prends le pont de cristal vers le nord. Mon Badge ouvre le passage. Enfin... je crois.']] } }),
    ent(G.mew[0], G.mew[1], { mon: 150, name: 'Mewtwo' }),
    // la Boutique : trois vendeurs derrière le comptoir
    ent(K[0][0], K[0][1], { sh: 1, ch: 1, name: 'Vendeuse Marine', shop: 'balls', hello: 'Bienvenue ! Ici, toutes les Balls. J\'ai oublié les prix ce matin, alors je les ai réinventés. Coup de chance : ce sont les mêmes qu\'en bas.' }),
    ent(K[1][0], K[1][1], { sh: 0, ch: 1, name: 'Herboriste Flora', shop: 'soins', hello: 'Potions, Rappels et Baies du jardin ! Je ne sais plus lesquelles soignent. Mais mes clients reviennent, c\'est bon signe.' }),
    ent(K[2][0], K[2][1], { sh: 1, ch: 8, name: 'Vendeur Marius', shop: 'ct', hello: 'Des CT, et des objets à faire tenir à tes Pokémon ! Un disque, et hop : ton Pokémon apprend une attaque. Moi, j\'aimerais bien un disque pour me rappeler mon prénom.' }));
  // l'Arène : les rochers à pousser sur les dalles (salle 1), puis les quatre cristaux à allumer dans le bon ordre (salle 2)
  const ROCKS = G.rocks.map(([x, y]) => ent(x, y, { rock: true, name: 'Rocher' })), CODE = [3, 2, 0, 1]; let lit = []; npcs.push(...ROCKS);
  const gymInit = () => { ROCKS.forEach((r, i) => { const p = F.g1 ? G.plates[i] : G.rocks[i]; Object.assign(r, ent(p[0], p[1], { rock: true, name: 'Rocher' })); }); solid[I(G.gate1[0], G.gate1[1])] = F.g1 ? 0 : 1; solid[I(G.gate2[0], G.gate2[1])] = F.g2 ? 0 : 1; lit = F.g2 ? CODE.slice() : []; };
  gymInit();
  const pushRock = (r, d) => { if (F.g1 || r.mv > 0) return; const tx = r.tx + DIRS[d][0], ty = r.ty + DIRS[d][1]; if (ty <= G.gate1[1] || (tx === G.mat[0] && ty === G.mat[1]) || occupied(tx, ty, r)) return; startTo(r, tx, ty, run ? 2 : 1); C.sfx('tick'); };
  const gymTick = () => { if (F.g1 || !ROCKS.every(r => r.mv === 0 && G.plates.some(p => p[0] === r.tx && p[1] === r.ty))) return; F.g1 = 1; solid[I(G.gate1[0], G.gate1[1])] = 0; C.sfx('door'); flash = 0.5; persist(); say(['Clac ! Les trois dalles s\'enfoncent. Dans un grondement de pierre, la première porte s\'ouvre.']); };
  const touchCrystal = i => { const k = G.crystals[i]; if (F.g2) return say(['Le cristal ' + k.name + ' brille doucement. La porte de Max est ouverte.']); if (lit.includes(i)) return say(['Le cristal ' + k.name + ' brille déjà.']); lit.push(i);
    if (lit.length < 4) { C.sfx('pop'); return say(['Tu poses la main sur le cristal ' + k.name + '. Il s\'allume !']); }
    if (lit.every((v, j) => v === CODE[j])) { F.g2 = 1; solid[I(G.gate2[0], G.gate2[1])] = 0; C.sfx('heal'); flash = 0.6; persist(); return say(['Le cristal ' + k.name + ' s\'allume... et les quatre cristaux se mettent à chanter ensemble !', 'L\'Arène s\'est souvenue de son code. La grande porte de Max s\'ouvre.']); }
    lit = []; C.sfx('door'); say(['Le cristal ' + k.name + ' s\'allume... puis les quatre s\'éteignent d\'un coup.', 'Ce n\'était pas le bon ordre. Les dresseurs de l\'Arène se souviennent chacun d\'un morceau du code.']); };
  /* ---------- l'Antre de Cristal : trois sbires de la Team Pflicht, un raccourci à ouvrir, et Méga-Latios endormi au fond ---------- */
  const V = C.cave, sbire = (p, ch, dir, name, id, team, money, before, lose, after) => ent(p[0], p[1], { sh: 0, ch, tint: 'pflicht', name, dir, tr: { id, sight: 1, team, money, lose, before, after: [after] } });
  npcs.push(sbire(V.tA, 15, 1, 'Sbire Greta', 'c1a', [[41, 17], [302, 18]], 720, ['Halte ! Cette grotte appartient à la Team Pflicht, maintenant.', 'La Kommandantin veut le Pokémon qui dort au fond. Toi, tu vas avoir une défaite.'], 'Flishtin... Mes pauvres petits...', ['Je ne t\'ai pas vu. Tu ne m\'as pas vue. D\'accord ?']),
    sbire(V.tB, 14, 2, 'Sbire Otto', 'c1b', [[304, 17], [74, 18]], 720, ['Flishtin fazen fuchte ! Un intrus dans le quartz !', 'Mes Pokémon sont durs comme ces murs. Tu vas t\'y casser les dents.'], 'Durs comme les murs... mais les murs ne gagnent jamais.', ['Le quartz renvoie mon reflet. Il a l\'air déçu de moi.']),
    sbire(V.tC, 14, 1, 'Sbire Bruno', 'c1c', [[41, 19], [302, 19], [304, 20]], 1200, ['Stop. Derrière moi, c\'est la salle du Pokémon légendaire.', 'Ordre de la Kommandantin Helga : personne ne passe avant elle. Et surtout pas toi.'], 'La Kommandantin va être furieuse...', ['Vas-y, passe. Moi, je n\'entre pas là-dedans. Ce Pokémon me donne des frissons.']));
  const BOSS = ent(V.boss[0], V.boss[1], { boss: 381, name: 'Méga-Latios' }); if (!F.c1) npcs.push(BOSS); CB.preload(C.MEGA[381].spr, false);
  if (!BR && /[?&]max\b/.test(location.search)) { F.g1 = F.g2 = 1; F.t.max = 1; F.badge = 1; gymInit(); }   // maquette seule, adresse finie par ?max : Max est déjà battu, pour essayer la suite tout de suite
  const caveSync = () => { for (const [x, y] of V.barrier) solid[I(x, y)] = F.badge ? 0 : 1; solid[I(V.gate[0], V.gate[1])] = F.cg ? 0 : 1; }; caveSync();
  C.inCave = () => roomOf() === V;
  const caveAct = (fx, fy) => !F.badge && V.barrier.some(b => b[0] === fx && b[1] === fy) ? ['Un mur de quartz barre le pont de nuages. Il est froid, lisse, et il bourdonne tout bas.', 'On dirait qu\'il attend quelque chose. Un Badge, peut-être ?'] : !F.cg && fx === V.gate[0] && fy === V.gate[1] ? ['Un mur de quartz ferme ce couloir. Il doit s\'ouvrir de l\'autre côté.'] : null;
  let bossArm = true, quake = 0;
  function bossWake() { if (F.c1 || !npcs.includes(BOSS)) return; bossArm = false; held.length = 0; hero.dir = 3; if (C.music) C.music.battle('legendaire');
    say(['Au fond de la salle, un Pokémon immense dort sur un cercle de quartz. Sa peau brille comme un miroir.', 'Le sol se met à trembler...'], null, () => { quake = 1.3; flash = 0.4; C.sfx('door'); BOSS.awake = true;
      say(['Ses yeux s\'ouvrent d\'un coup. L\'air vibre. C\'est MÉGA-LATIOS, le gardien de l\'Antre !', 'Il te fixe... et il fonce sur toi !'], null, () => { enc = { t: 0.55, key: 'legendaire', go: bossFight }; }); }); }
  function bossFight() { fade = 1; CB.boss({ dex: 381, lv: 22, mega: true, name: 'Méga-Latios', hp: 1.8, music: 'legendaire', moves: ['Draco-Souffle', 'Choc Mental', 'Rafale Psy', 'Aéropique'] }, res => { fade = 1; held.length = 0; syncFollowers();
      if (res === 'victoire') { F.c1 = 1; const i = npcs.indexOf(BOSS); if (i >= 0) npcs.splice(i, 1); flash = 1; C.sfx('heal'); CB.give('orbe_ether'); persist();
        for (let k = 0; k < 30; k++) { const a = k / 30 * Math.PI * 2; parts.push({ x: BOSS.x + 8, y: BOSS.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 26 - 40, s: 2, col: k & 1 ? '#ffffff' : '#9fe8ff', life: 0.9, world: true }); }
        return say(['Méga-Latios pousse un cri clair. Sa colère retombe d\'un coup, comme un orage qui s\'éloigne.', 'Il te regarde longtemps. Puis il s\'envole par une faille du plafond, dans un éclair de lumière.', 'À sa place, une sphère flotte au-dessus du quartz. Tu reçois l\'Orbe d\'Éther !', 'L\'Orbe vibre et se tourne vers l\'est. Dehors, à droite de l\'Antre, un pont de nuages part vers l\'Île des Foudres.', 'Un voile de lumière le ferme encore. L\'Orbe saura sûrement l\'ouvrir...']); }
      persist(); if (res === 'ko') { BOSS.awake = false; warp(C.room.spot[0], C.room.spot[1], 3); return say(['Tes Pokémon étaient à bout de forces... Je les ai remis sur pied !', 'Un Pokémon géant, au fond d\'une grotte ? Prends des Potions. Beaucoup de Potions.'], 'Infirmière Iluna'); }
      say(['Méga-Latios ne te poursuit pas. Il flotte, immobile, au milieu du quartz. Il t\'attend.']); }); }
  const caveTick = () => { if (roomOf() !== V) { bossArm = true; return; } if (hero.mv > 0) return;
    if (!F.cg && hero.tx === V.plate[0] && hero.ty === V.plate[1]) { F.cg = 1; caveSync(); C.sfx('door'); flash = 0.4; persist(); return say(['Clac ! La dalle de quartz s\'enfonce sous ton pied.', 'Plus bas dans la grotte, un mur de cristal s\'abaisse : un raccourci vers l\'entrée !']); }
    const inRoom = hero.ty <= V.y0 + 5 && Math.abs(hero.tx - V.boss[0]) <= 4; if (!inRoom) bossArm = true; else if (bossArm && !F.c1) bossWake(); };
  // le cadeau de Max : un Pokémon qui peut méga-évoluer, au choix parmi trois, avec sa Méga-Gemme ; il suit le joueur tout de suite
  function giftMax() { if (F.gift) return; say(['Attends ! Autre chose me revient... Ce bracelet, à mon poignet. Un Méga-Bracelet !', 'Avec lui et une Méga-Gemme, un Pokémon peut méga-évoluer en plein combat. Ça, je m\'en souviens !', 'Prends le bracelet. Et choisis un compagnon : j\'en garde trois, chacun avec sa gemme. Un seul partira avec toi.'], 'Max', () => CB.gift([448, 282, 334], r => { F.gift = r.m.dex; C.follow = r.m; syncFollowers(); persist();
      say([r.m.name + ' rejoint ton équipe avec sa ' + C.MEGA[r.m.dex].gem + ' ! Il te suit déjà partout.'].concat(r.out ? [r.out.name + ' part se reposer dans la Boîte PC : ton équipe était pleine.'] : [], ['En combat, choisis Attaque, puis le bouton MÉGA au-dessus des attaques. Une seule fois par combat !', 'Les gens en violet sont partis vers le nord-est. Traverse le Jardin des Nuées : mon Badge ouvre le pont de cristal.']), 'Max'); })); }
  /* ---------- l'Île des Foudres et l'Arène de K6 : des arcs bleus et jaunes qu'un interrupteur inverse, trois paratonnerres gardés à charger ---------- */
  const A2 = C.arena2, volt = (p, ch, tint, dir, name, id, sight, team, money, before, lose, after) => ent(p[0], p[1], { sh: 0, ch, tint, name, dir, tr: { id, sight, team, money, lose, before, after: [after] } });
  npcs.push(volt(A2.t[0], 14, 'volt', 2, 'Électricien Watt', 'k6a', 4, [[81, 22], [309, 22]], 880, ['Hé ! On ne touche pas à mon paratonnerre sans permis !', 'Tu n\'as pas de permis ? Alors il te faut une victoire. C\'est le règlement.'], 'Disjoncté... J\'ai disjoncté.', ['La manette est à toi. Abaisse-la doucement : elle a mauvais caractère.']),
    volt(A2.t[1], 15, 'volt', 1, 'Électricienne Ampère', 'k6b', 4, [[100, 22], [404, 23]], 920, ['Stop ! Zone sous tension. Très haute tension.', 'K6 dit qu\'un bon combat, ça recharge les batteries. Viens me recharger !'], 'Plus de jus. Plus du tout.', ['Les arcs bleus et les arcs jaunes ne s\'allument jamais ensemble. C\'est l\'interrupteur qui choisit.']),
    volt(A2.t[2], 9, 'k6', 1, 'Ingénieur Ohm', 'k6c', 5, [[82, 23], [239, 23], [180, 24]], 1200, ['Ce paratonnerre est le dernier avant le rideau de K6. Je l\'ai réglé moi-même.', 'J\'ai oublié mon nom ce matin. Mais pas la loi d\'Ohm. Elle va te faire mal !'], 'La résistance... était inutile.', ['Trois paratonnerres chargés, et le rideau d\'éclairs tombe. K6 est juste derrière. Elle boit un truc jaune.']),
    ent(A2.k6[0], A2.k6[1], { sh: 0, ch: 8, tint: 'k6', name: 'K6', dir: 0, tr: { id: 'k6', sight: 0, potion: 1, money: 4200, music: 'champion:k6', lose: 'Court-circuit total ! Tu m\'as complètement déchargée !',
      team: [[462, 24, ['Onde de Choc', 'Bombe Aimant', 'Luminocanon', 'Éclair']], [479, 24, ['Étonnement', 'Onde de Choc', "Ball'Ombre", 'Éclair']], [145, 25, ['Aéropique', 'Onde de Choc', 'Picpic', "Coup d'Jus"]], [330, 26, ['Draco-Griffe', 'Séisme', "Coup d'Jus", 'Ouragan'], { mega: 1 }]],
      before: ['(Elle boit une grande gorgée à sa gourde et fait une grimace.) Aaah ! Acide ! Je ne sais plus ce que c\'est, mais j\'adore ça.', 'Sur la gourde, il y a écrit K6. Alors je m\'appelle K6. Logique, non ?', 'Ce matin, j\'ai tout oublié. Sauf deux choses : comment on règle un paratonnerre, et qu\'un grand oiseau d\'acier noir me manque terriblement.', 'Tu as fait tomber mon rideau d\'éclairs. Personne n\'y arrive, d\'habitude. Même pas moi.', 'Allez ! Montre-moi si tu tiens la haute tension !'],
      won: () => { F.badge2 = 1; CB.give('ct:Tonnerre'); persist(); C.sfx('heal'); say(['Bzzzt ! Ça y est, ça me revient ! Le Mont-Éclair ! Mon Arène, tout en bas ! Et toi... tu m\'avais déjà battue là-bas !', 'Et la boisson, c\'est du Pulco citron ! Je le savais, que c\'était important.', 'Tiens : le Badge Déclic. Parce que ça vient de faire clic dans ma tête.', 'Tu reçois le Badge Déclic ! K6 te donne aussi la CT Tonnerre, encore toute chaude.', 'Tu as dompté la foudre céleste, mais Toji t\'attend sur les flots d\'en haut !', 'Il vit sur un lac suspendu, plus loin dans le ciel. Le passage n\'est pas encore ouvert... Reviens bientôt !'], 'K6'); },
      after: [['L\'oiseau d\'acier noir... Corvaillus ! Voilà son nom ! Il porte des taxis entiers. Moi, je porte à peine mon pack de Pulco.'], ['Les gens en violet voulaient brancher une machine sur mon orage. Je leur ai envoyé une petite décharge. Au citron.'], ['Toji t\'attend sur les flots d\'en haut. Prends des Pokémon Plante. Ou un parapluie. Ou les deux.']] } }),
    ent(95, 12, { sh: 1, ch: 2, name: 'Secouriste Nina', dir: 1, cure: true, hello: ['Bienvenue sur l\'Île des Foudres ! Ici, tout le monde prend un coup de jus un jour ou l\'autre.', 'Tes Pokémon ont l\'air fatigués. Laisse-moi faire : c\'est mon métier. Enfin, je crois.'], bye: ['Et voilà ! Tes Pokémon sont en pleine forme.', 'Dans l\'Arène, si tu te perds : les arcs bleus et les arcs jaunes ne brillent jamais ensemble.'] }));
  CB.preload(C.MEGA[448].spr, false); CB.preload(C.MEGA[330].spr, false); CB.preload(C.MEGA[150].spr, false);
  if (!BR && /[?&]k6\b/.test(location.search)) { F.g1 = F.g2 = 1; F.t.max = 1; F.badge = 1; F.c1 = 1; F.cg = 1; F.intro = 1; C.startAt = [74, 12]; gymInit(); caveSync(); const i = npcs.indexOf(BOSS); if (i >= 0) npcs.splice(i, 1); }   // maquette seule, adresse finie par ?k6 : tout est fait jusqu'au pont de l'Île des Foudres
  const arenaSync = () => { const put = (l, v) => l.forEach(([x, y]) => { solid[I(x, y)] = v ? 1 : 0; }); put(A2.blue, !F.pol); put(A2.yellow, !!F.pol); put(A2.curtain, (F.rod | 0) !== 7); put(C.seal, !F.e1); }; arenaSync();
  const rodsOn = () => [1, 2, 4].filter(b => (F.rod | 0) & b).length;
  const arenaAct = (fx, fy) => { const hit = l => l.some(p => p[0] === fx && p[1] === fy);
    if (roomOf() !== A2) { if (F.e1 || !hit(C.seal)) return false; say(['Un voile de lumière ferme le pont de nuages. Derrière, très loin, le ciel gronde.', 'Le voile est fait d\'éther pur. Il faudrait une clé faite de la même lumière...']); return true; }
    if (hero.dir === 3 && hit(A2.sw)) { F.pol = F.pol ? 0 : 1; arenaSync(); C.sfx('door'); flash = 0.25; persist(); say([F.pol ? 'Clac ! Les arcs BLEUS s\'éteignent. Les arcs JAUNES s\'allument.' : 'Clac ! Les arcs JAUNES s\'éteignent. Les arcs BLEUS s\'allument.']); return true; }
    const ri = A2.rods.findIndex(p => p[0] === fx && p[1] === fy);
    if (ri >= 0) { const bit = 1 << ri;
      if ((F.rod | 0) & bit) say(['Le paratonnerre crépite doucement. Il est chargé.']);
      else if (!F.t[['k6a', 'k6b', 'k6c'][ri]]) say(['Une manette, au pied du paratonnerre. Son gardien te fait non de la tête : il faut d\'abord le battre.']);
      else { F.rod = (F.rod | 0) | bit; arenaSync(); C.sfx('heal'); flash = 0.5; persist(); for (let k = 0; k < 14; k++) parts.push({ x: fx * 16 + 8, y: fy * 16 - 14, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 50, s: 1 + (k & 1), col: k % 3 ? '#ffd84a' : '#ffffff', life: 0.5 + Math.random() * 0.3, world: true });
        say(['Tu abaisses la manette. Le paratonnerre attrape un éclair et se met à briller !', rodsOn() < 3 ? 'Paratonnerres chargés : ' + rodsOn() + ' sur 3.' : 'Les trois paratonnerres brillent. Tout au nord, le rideau d\'éclairs de K6 s\'éteint !']); }
      return true; }
    if (solid[I(fx, fy)] && hit(A2.blue)) { say(['Un arc électrique bleu barre le passage. Mieux vaut ne pas y mettre les doigts.', 'Un interrupteur magnétique doit pouvoir l\'éteindre.']); return true; }
    if (solid[I(fx, fy)] && hit(A2.yellow)) { say(['Un arc électrique jaune barre le passage. Mieux vaut ne pas y mettre les doigts.', 'Un interrupteur magnétique doit pouvoir l\'éteindre.']); return true; }
    if (solid[I(fx, fy)] && hit(A2.curtain)) { say(['Un rideau d\'éclairs. Derrière, quelqu\'un boit bruyamment à la gourde.', 'Paratonnerres chargés : ' + rodsOn() + ' sur 3.']); return true; }
    return false; };
  const foudreTick = () => { if (F.e1 || !F.c1 || roomOf() || hero.mv > 0 || hero.tx !== C.seal[0][0] - 1 || hero.ty < C.seal[0][1] || hero.ty > C.seal[2][1]) return; F.e1 = 1; arenaSync(); held.length = 0; flash = 0.8; C.sfx('heal'); persist();
    for (const [x, y] of C.seal) for (let k = 0; k < 10; k++) parts.push({ x: x * 16 + 8, y: y * 16 + 4, vx: (Math.random() - 0.5) * 60, vy: -10 - Math.random() * 50, s: 1 + (k & 1), col: k & 1 ? '#ffffff' : '#9fe8ff', life: 0.6 + Math.random() * 0.4, world: true });
    say(['Dans ton sac, l\'Orbe d\'Éther se met à chanter.', 'Le voile de lumière frémit, puis s\'ouvre comme un rideau. Le pont vers l\'Île des Foudres est libre !']); };
  C.inArena2 = () => roomOf() === A2;
  /* ---------- la Grotte des Brumes : des cascades qu'une Pierre des Marées inverse, deux Perles de Brume gardées, et Primo-Kyogre au fond ---------- */
  const V2 = C.cave2, A3 = C.arena3, sbire2 = (p, ch, dir, sight, name, id, team, money, before, lose, after) => { const e = sbire(p, ch, dir, name, id, team, money, before, lose, after); e.tr.sight = sight; return e; };
  npcs.push(sbire2(V2.t[0], 14, 0, 2, 'Sbire Otto', 'c2a', [[318, 28], [453, 29]], 1160, ['Flishtin fazen... Oh non. Encore toi.', 'La dernière fois, c\'était le quartz. Cette fois, j\'ai les pieds dans l\'eau. Et le moral aussi. En garde !'], 'Glou... glou... perdu.', ['La Kommandantin veut le Pokémon qui gronde là-haut. Moi, je veux juste des chaussettes sèches.']),
    sbire2(V2.t[1], 15, 0, 2, 'Sbire Greta', 'c2b', [[42, 29], [319, 30]], 1200, ['Halte ! Tu m\'as suivie depuis l\'Antre de Cristal, avoue !', 'Cette Perle de Brume est à la Team Pflicht. Enfin... dès que je trouve comment on l\'allume.'], 'Flishtin... Trempée ET battue.', ['Les cascades qui remontent, ça me donne le mal de mer. Vas-y, toi.']),
    sbire2(V2.t[2], 14, 0, 3, 'Sbire Bruno', 'c2c', [[454, 30], [42, 30], [319, 31]], 1550, ['Stop. Je connais cette tête. Tu es le cauchemar de la Kommandantin.', 'Cette fois, j\'ai pris des Pokémon qui mordent. Et qui nagent. Les deux en même temps !'], 'Ils mordent... mais pas assez fort.', ['La Perle est à toi. Moi, je reste là. Le nuage qui remonte les cascades, très peu pour moi.']),
    ent(96, 28, { sh: 1, ch: 6, name: 'Secouriste Malo', dir: 1, cure: true, hello: ['Bienvenue sur l\'Île des Brumes ! Ne t\'inquiète pas pour le brouillard : c\'est la grotte qui respire.', 'Tes Pokémon ont l\'air trempés. Viens, je m\'en occupe.'], bye: ['Et voilà ! Secs et en pleine forme.', 'Dans la grotte, retiens ceci : une cascade qui descend ne se remonte pas. Cherche les Pierres des Marées.'] }),
    ent(90, 41, { sh: 1, ch: 8, name: 'Touriste Gaspard', dir: 2, talk: [['J\'ai pris une chemise à fleurs pour les vacances. Il pleut depuis mon arrivée. Les fleurs sont ravies.'], ['On m\'a dit : l\'Île-Cascade, c\'est le paradis. On ne m\'a pas dit : apporte un tuba.']] }),
    ent(90, 47, { sh: 1, ch: 3, name: 'Pêcheur Gaston', dir: 1, talk: [['Ça mord ? Non. Depuis qu\'un chat est venu pêcher dans ce lac, les poissons se méfient de tout.'], ['Ce chat a pêché toute la matinée. Il est tombé à l\'eau sept fois. Je compte, ça m\'occupe.']] }),
    ent(87, 50, { sh: 1, ch: 15, name: 'Petit Léo', dir: 1, talk: [['Je regarde la cascade tomber dans le vide. Elle tombe depuis ce matin. Je crois qu\'elle ne s\'arrêtera pas.'], ['En bas, il y a des gens sous la pluie. Ils ne savent pas que c\'est NOTRE pluie.']] }));
  const KYO = ent(V2.boss[0], V2.boss[1], { boss: 382, name: 'Primo-Kyogre' }); CB.preload(C.MEGA[382].spr, false); CB.preload(C.MEGA[55].spr, false); CB.preload(778, false); CB.preload(10143, false);
  /* ---------- l'Arène des Flots : un sol mouillé où l'on glisse, trois nageurs, puis Toji et son chat Owen ---------- */
  const flot = (p, ch, dir, name, id, sight, team, money, before, lose, after) => ent(p[0], p[1], { sh: 1, ch, name, dir, tr: { id, sight, team, money, lose, before, after: [after] } });
  const OWEN = ent(F.t.toji ? A3.toji[0] - 1 : A3.owen[0], A3.owen[1], { cat: 431, name: 'Owen', dir: 1 }); let owenDone = false;
  npcs.push(flot(A3.t[0], 0, 0, 'Nageuse Maïa', 't3a', 0, [[118, 32], [117, 33]], 1320, ['Hé ! Tu viens de me glisser dessus !', 'Ici, c\'est MON couloir de nage. Enfin... de glissade. On règle ça en combat !'], 'Plouf. Coulée.', ['Astuce : vise toujours un obstacle avant de te lancer. Moi, par exemple. Mais doucement.']),
    flot(A3.t[1], 4, 0, 'Nageur Loïc', 't3b', 0, [[72, 32], [419, 33]], 1320, ['Tu glisses bien, pour un débutant. Moi, je glisse ici depuis ce matin.', 'Je ne sais plus comment on s\'arrête. Un combat, ça m\'occupera !'], 'J\'ai bu la tasse.', ['Le toit ? Toji l\'a fait enlever. Il dit que la pluie l\'aide à se souvenir. Résultat : ça glisse.']),
    flot(A3.t[2], 14, 1, 'Plongeur Yann', 't3c', 3, [[121, 33], [171, 34]], 1700, ['Halte ! Dernier contrôle avant le champion.', 'Toji médite. Owen pêche. Moi, je garde. C\'est le seul vrai travail, ici !'], 'Je remonte à la surface...', ['Vas-y. Et si le chat te regarde de travers, c\'est normal. Il regarde tout le monde de travers.']),
    flot([A3.x0 + 17, A3.y0 + 16], 3, 3, 'Pêcheur Marcel', 't3d', 0, [[129, 30], [129, 30], [130, 33]], 1200, ['Chut ! Je pêche. Dans le carrelage, oui. Et alors ?', 'J\'ai attrapé deux Magicarpe ce matin. Tu vas voir de quoi ils sont capables !'], 'De rien du tout, en fait.', ['Le troisième, c\'était un Léviator. Je ne sais pas comment il est arrivé là. Lui non plus.']),
    OWEN,
    ent(A3.toji[0], A3.toji[1], { sh: 1, ch: 5, name: 'Toji', dir: 0, tr: { id: 'toji', sight: 0, potion: 1, money: 5400, music: 'champion:toji', lose: 'Emporté par le courant... Bien joué.',
      team: [[778, 33, ['Ombre Portée', 'Griffe Ombre', 'Câlinerie'], { ab: 'disguise' }], [130, 34, ['Morsure', 'Aqua-Jet', 'Aéropique', 'Mâchouille']], [658, 34, ['Sheauriken', 'Feinte', 'Vibraqua', 'Vibrobscur']], [395, 35, ["Bulles d'O", 'Griffe Acier', 'Vent Glace', 'Luminocanon']], [748, 35, ['Acide', "Bulles d'O", 'Direct Toxik']], [55, 36, ['Surf', 'Extrasenseur', 'Laser Glace', 'Aqua-Jet'], { mega: 1 }]],
      before: ['Owen, reste assis. On a encore un titre à défendre.', 'Te revoilà. L\'eau n\'oublie rien. Moi, si. Mais pas toi : montre-moi ce que tu as appris !'],
      won: () => { F.badge3 = 1; CB.give('ct:Surf'); persist(); C.sfx('heal'); say(['Impressionnant... Kinku ne rigolera pas quand il verra ça !', 'Attends. Kinku ? ... Oui ! Kinku ! Le champion d\'après ! Ça me revient !', 'Et moi, je suis Toji, le champion des eaux, tout en bas ! Lui, c\'est Owen. Ça, je le savais déjà.', 'Tiens : le Badge Reflet. Parce que je viens de me reconnaître dans l\'eau.', 'Tu reçois le Badge Reflet ! Toji te donne aussi la CT Surf. Owen te donne un regard noir.', 'Kinku vit plus haut encore, là où le ciel est pur. Le passage n\'est pas encore ouvert... Reviens vite !'], 'Toji'); },
      after: [['Owen a encore essayé de pêcher Oratoria. Elle lui a chanté une berceuse. Il a dormi trois heures.'], ['Les gens en violet ? Ils voulaient vider mon bassin pour y chercher un Pokémon. Owen les a griffés. Pour une fois qu\'il sert à quelque chose.'], ['Kinku ne rigolera pas. Il ne rigole jamais, d\'ailleurs. Je crois. Ma mémoire prend encore l\'eau.']] } }));
  if (!BR && /[?&](toji|flots)\b/.test(location.search)) { F.g1 = F.g2 = 1; F.t.max = F.t.k6 = F.t.k6a = F.t.k6b = F.t.k6c = 1; F.badge = F.badge2 = 1; F.c1 = F.cg = F.e1 = 1; F.rod = 7; F.intro = 1; C.startAt = [92, 16]; gymInit(); caveSync(); arenaSync(); const i = npcs.indexOf(BOSS); if (i >= 0) npcs.splice(i, 1);   // maquette seule, adresse finie par ?toji : tout est fait jusqu'à K6, départ au sud de l'Île des Foudres
    if (/[?&]flots\b/.test(location.search)) { F.e2 = F.c2 = 1; F.se = 3; F.t.c2a = F.t.c2b = F.t.c2c = 1; C.startAt = [98, 48]; } }   // ?flots : la grotte est finie aussi, départ devant l'Arène de Toji
  if (!F.c2) npcs.push(KYO);
  const flotSync = () => { const put = (l, v) => l.forEach(([x, y]) => { solid[I(x, y)] = v ? 1 : 0; }); put(C.seal2, !F.e2); put(C.seal3, !F.c2); put([V2.gate], (F.se | 0) !== 3); }; flotSync();
  C.inCave2 = () => roomOf() === V2; C.inArena3 = () => roomOf() === A3; C.rainy = () => { const r = roomOf(); return r === A3 || (!r && hero.tx >= 79 && hero.ty >= 37); };   // sur l'Île-Cascade et dans son Arène, il pleut : les combats aussi
  // les courants : une cascade porte dans son sens (vers le bas, ou vers le haut si la marée est inversée) ; le sol mouillé fait glisser tout droit
  const flowDir = (x, y) => { const f = C.flow[I(x, y)]; return !f ? -1 : f === 5 ? (F.fl ? 3 : 0) : f - 1; }, onFlow = e => C.flow[I(Math.round(e.x / 16), Math.round(e.y / 16))];
  const freeAt = (x, y) => inb(x, y) && !solid[I(x, y)] && !npcs.some(o => o.tx === x && o.ty === y);
  const stepHero = (nx, ny, sp) => { let lx = hero.tx, ly = hero.ty; startTo(hero, nx, ny, sp); for (const f of followers) { if (!f.on) continue; const px = f.tx, py = f.ty; if (px !== lx || py !== ly) startTo(f, lx, ly, sp); lx = px; ly = py; } };
  const pearlsOn = () => [1, 2].filter(b => (F.se | 0) & b).length;
  const flotAct = (fx, fy) => { const r = roomOf(), hit = l => l.some(p => p[0] === fx && p[1] === fy);
    if (!r) { if (!F.e2 && hit(C.seal2)) { say(['Un rideau d\'éclairs barre le pont du sud. Il crépite au rythme de l\'orage.', 'On dit que la foudre obéit à K6. Son Badge saurait sûrement l\'écarter...']); return true; }
      if (!F.c2 && hit(C.seal3)) { say(['Un mur de brume ferme le pont. On n\'y voit pas à un pas, et le vide est juste en dessous.', 'La brume sort de la grotte, à l\'ouest de l\'île. Quelque chose de très gros y respire...']); return true; } return false; }
    if (r !== V2) return false;
    if (hit(V2.stones)) { F.fl = F.fl ? 0 : 1; C.sfx('door'); flash = 0.3; persist(); say([F.fl ? 'La Pierre des Marées vire au violet. Dans toute la grotte, les cascades s\'inversent : elles REMONTENT !' : 'La Pierre des Marées redevient bleue. Partout dans la grotte, les cascades DESCENDENT à nouveau.']); return true; }
    const pi = V2.pearls.findIndex(p => p[0] === fx && p[1] === fy);
    if (pi >= 0) { const bit = 1 << pi;
      if ((F.se | 0) & bit) say(['La Perle de Brume brille doucement. Elle est éveillée.']);
      else if (!F.t[['c2b', 'c2c'][pi]]) say([pi ? '« Pas touche à ma Perle ! » crie le sbire qui la garde. Il faut d\'abord le battre.' : '« Pas touche à ma Perle ! » crie la sbire qui la garde. Il faut d\'abord la battre.']);
      else { F.se = (F.se | 0) | bit; flotSync(); C.sfx('heal'); flash = 0.5; persist(); for (let k = 0; k < 14; k++) parts.push({ x: fx * 16 + 8, y: fy * 16 + 2, vx: (Math.random() - 0.5) * 70, vy: -20 - Math.random() * 50, s: 1 + (k & 1), col: k % 3 ? '#bfeeff' : '#ffffff', life: 0.5 + Math.random() * 0.3, world: true });
        say(['Tu poses la main sur la Perle de Brume. Elle s\'éveille et se met à briller !', pearlsOn() < 2 ? 'Perles de Brume éveillées : 1 sur 2.' : 'Les deux Perles brillent. Tout en haut de la grotte, la Porte d\'Écume s\'ouvre dans un grondement !']); }
      return true; }
    if ((F.se | 0) !== 3 && fx === V2.gate[0] && fy === V2.gate[1]) { say(['Un rideau d\'eau épais comme un mur : la Porte d\'Écume. Impossible de passer.', 'Perles de Brume éveillées : ' + pearlsOn() + ' sur 2.']); return true; }
    const fl = C.flow[I(fx, fy)]; if (fl && flowDir(fx, fy) !== hero.dir) { say(fl === 5 ? ['Cette cascade ' + (F.fl ? 'remonte' : 'descend') + '. Impossible d\'y entrer à contre-courant.', 'Une Pierre des Marées pourrait l\'inverser.'] : ['La grande chute tombe trop fort. Ici, on ne fait que descendre.']); return true; }
    return false; };
  let kyoArm = true;
  function kyoWake() { if (F.c2 || !npcs.includes(KYO)) return; kyoArm = false; held.length = 0; hero.dir = 3; if (C.music) C.music.battle('legendaire');
    say(['Dans le bassin, une ombre immense tourne lentement. L\'eau est noire, et pourtant elle brille.', 'La grotte entière se met à gronder...'], null, () => { quake = 1.3; flash = 0.4; C.sfx('door'); KYO.awake = true;
      say(['Une vague se dresse jusqu\'au plafond. Des marques de lumière s\'allument sur son dos. C\'est PRIMO-KYOGRE, le maître des eaux du ciel !', 'La pluie se met à tomber DANS la grotte. Il plonge vers toi !'], null, () => { enc = { t: 0.55, key: 'legendaire', go: kyoFight }; }); }); }
  function kyoFight() { fade = 1; CB.boss({ dex: 382, lv: 32, mega: true, name: 'Primo-Kyogre', hp: 1.8, rain: true, music: 'legendaire', moves: ['Écume', 'Vibraqua', 'Vent Glace', 'Pouvoir Antique'] }, res => { fade = 1; held.length = 0; syncFollowers();
      if (res === 'victoire') { F.c2 = 1; const i = npcs.indexOf(KYO); if (i >= 0) npcs.splice(i, 1); flotSync(); flash = 1; C.sfx('heal'); CB.give('larme_kyogre'); persist();
        for (let k = 0; k < 30; k++) { const a = k / 30 * Math.PI * 2; parts.push({ x: KYO.x + 8, y: KYO.y, vx: Math.cos(a) * 50, vy: Math.sin(a) * 26 - 40, s: 2, col: k & 1 ? '#ffffff' : '#8cc8ff', life: 0.9, world: true }); }
        return say(['Primo-Kyogre pousse un long chant grave. La pluie s\'arrête d\'un coup.', 'Les marques de lumière s\'éteignent sur son dos. Il te regarde, calme, puis plonge sans une éclaboussure.', 'À la surface du bassin, une goutte reste suspendue, brillante comme une perle.', 'Tu reçois la Larme de Kyogre !', 'Dehors, la brume se déchire. Au sud de l\'île, la Cascade des Nuages est ouverte : elle mène à l\'Île-Cascade.', 'C\'est là que vit Toji, le champion des flots. Avec son chat. Surtout avec son chat.']); }
      persist(); if (res === 'ko') { KYO.awake = false; warp(C.room.spot[0], C.room.spot[1], 3); return say(['Tes Pokémon étaient à bout de forces... Je les ai remis sur pied !', 'Un Pokémon qui fait pleuvoir dans une grotte ? Prends des Pokémon Plante ou Électrik. Et des Potions.'], 'Infirmière Iluna'); }
      say(['Primo-Kyogre ne te poursuit pas. Il tourne dans son bassin, lentement. Il t\'attend.']); }); }
  const flotTick = () => { const r = roomOf(); if (r !== V2) kyoArm = true; if (hero.mv > 0) return;
    if (!r && !F.e2 && F.badge2 && hero.ty === C.seal2[0][1] - 1 && hero.tx >= C.seal2[0][0] && hero.tx <= C.seal2[2][0]) { F.e2 = 1; flotSync(); held.length = 0; flash = 0.8; C.sfx('heal'); persist();
      for (const [x, y] of C.seal2) for (let k = 0; k < 10; k++) parts.push({ x: x * 16 + 8, y: y * 16 + 4, vx: (Math.random() - 0.5) * 60, vy: -10 - Math.random() * 50, s: 1 + (k & 1), col: k & 1 ? '#ffffff' : '#ffd84a', life: 0.6 + Math.random() * 0.4, world: true });
      return say(['Dans ton sac, le Badge Déclic se met à crépiter.', 'Le rideau d\'éclairs s\'écarte comme une porte. Le pont du sud est libre : il mène à l\'Île des Brumes !']); }
    if (r === V2) { if (hero.ty > V2.y0 + 3) kyoArm = true; else if (kyoArm && !F.c2) kyoWake(); } };
  // Owen pêche au bout du plongeoir ; Toji le rappelle à l'ordre, le chat sursaute et tombe à l'eau
  function tojiScene(n) { owenDone = true; if (C.music) C.music.battle('champion:toji');
    say(['(Un homme est assis en tailleur au bord du bassin, les yeux fermés. Il respire lentement. Très lentement.)', 'L\'eau est calme... Je suis calme... Je ne sais plus comment je m\'appelle, mais je suis très calme.', '(Derrière lui, un chat avance au bout du plongeoir. Il tend la patte vers un Pokémon qui nage sous lui. Il se penche... encore un peu...)', 'OWEN ! Descends de là, on a un titre à défendre !'], n.name, () => {
      startTo(OWEN, A3.pool[0], A3.pool[1], 2); C.sfx('pop'); flash = 0.2; for (let k = 0; k < 22; k++) parts.push({ x: A3.pool[0] * 16 + 8, y: A3.pool[1] * 16 + 8, vx: (Math.random() - 0.5) * 90, vy: -30 - Math.random() * 70, s: 1 + (k & 1), col: k % 3 ? '#9fd8ff' : '#ffffff', life: 0.5 + Math.random() * 0.4, world: true });
      say(['PLOUF !', '(Le chat sursaute, glisse et disparaît dans le bassin. Il ressort trempé et vexé, l\'air de rien.)'], null, () => { startTo(OWEN, A3.owen[0], A3.owen[1], 1);
        say(['Lui, c\'est Owen. Il pêche des Pokémon célestes depuis ce matin. Résultat : zéro Pokémon, un rhume.', 'Moi... sur ma serviette, il y a écrit Toji. Alors je suis Toji. Et sur le mur, il y a écrit Champion. Alors on a un titre à défendre, lui et moi.', 'Tu as traversé mon sol mouillé sans finir dans le bassin. Owen n\'y arrive toujours pas.', 'Allez. Que la pluie céleste décide !'], n.name, () => { startTo(OWEN, A3.toji[0] - 1, A3.toji[1], 1); fight(n); }); }); }); }
  npcs.forEach(n => { if (solid[I(n.tx, n.ty)]) console.error('habitant dans un mur : ' + n.name); });
  npcs.concat(PF).forEach(n => { if (n.tr) for (const t of n.tr.team) CB.preload(t[0], false); });   // les Pokémon des dresseurs, chargés d'avance
  const tallTiles = []; for (let y = 0; y < MH; y++) for (let x = 0; x < MW; x++) if (at(x, y) === C.TALL) tallTiles.push([x, y]);
  const wilds = [334, 333, 546, 187, 425, 468, 35, 587, 39, 16, 183, 300, 276, 179].map((dex, i) => ent(0, 0, { dex, name: C.DEX[dex][0], wild: true, wait: 0.5 + i * 0.3, gone: 0, zone: i < 11 ? 'e' : 'w', life: 0, out: 0, pop: 0, shiny: false }));
  [41, 74, 299, 304, 302, 703, 41, 304].forEach((dex, i) => wilds.push(ent(0, 0, { dex, name: C.DEX[dex][0], wild: true, wait: 0.5 + i * 0.3, gone: 0, zone: 'c', life: 0, out: 0, pop: 0, shiny: false })));
  [81, 100, 309, 403, 404, 239, 81, 309].forEach((dex, i) => wilds.push(ent(0, 0, { dex, name: C.DEX[dex][0], wild: true, wait: 0.5 + i * 0.3, gone: 0, zone: 'f', life: 0, out: 0, pop: 0, shiny: false })));
  [54, 120, 170, 72, 363, 349, 54, 170].forEach((dex, i) => wilds.push(ent(0, 0, { dex, name: C.DEX[dex][0], wild: true, wait: 0.5 + i * 0.3, gone: 0, zone: 'b', life: 0, out: 0, pop: 0, shiny: false })));
  [270, 60, 194, 418, 279, 271, 270, 194].forEach((dex, i) => wilds.push(ent(0, 0, { dex, name: C.DEX[dex][0], wild: true, wait: 0.5 + i * 0.3, gone: 0, zone: 't', life: 0, out: 0, pop: 0, shiny: false })));
  const ZT = { e: tallTiles.filter(t => t[0] > 55 && t[0] < 80), w: tallTiles.filter(t => t[0] <= 55), f: tallTiles.filter(t => t[0] >= 80 && t[1] < 22), t: tallTiles.filter(t => t[0] >= 80 && t[1] >= 37), c: [], b: [] }; for (let y = V.y0; y <= V.y1; y++) for (let x = V.x0; x <= V.x1; x++) if (at(x, y) === C.SHARD) ZT.c.push([x, y]); for (let y = V2.y0; y <= V2.y1; y++) for (let x = V2.x0; x <= V2.x1; x++) if (at(x, y) === C.SHARD) ZT.b.push([x, y]);
  const occupied = (tx, ty, me) => { if (!inb(tx, ty) || solid[I(tx, ty)]) return true; for (const e of [hero, ...npcs, ...wilds, ...followers]) if (e !== me && !(e.wild && e.gone > 0) && !(e.dex && !e.wild && !e.on) && e.tx === tx && e.ty === ty) return true; return false; };
  // les Pokémon sauvages vont et viennent : ils sortent des herbes près du joueur, se promènent un moment, puis disparaissent ; 1 sur 256 est chromatique, 1 sur 512 est « super chromatique » (shiny = 2)
  const tier = (n, l) => l.map(d => [d, n]), SHINY = 1 / 256, SUPER = 1 / 512; let forceShiny = false;
  const TABLE = [...tier(10, [333, 546, 187, 16, 21, 276, 396, 519, 298, 300, 572, 179, 43]), ...tier(5, [35, 39, 425, 183, 278, 580, 415, 427, 433, 527, 280, 175, 188, 417, 193]), ...tier(2, [334, 12, 176, 315, 200, 198, 587, 147, 371, 351, 358, 357]), ...tier(1, [468, 189, 227])];
  const TABLE_W = tier(1, [333, 546, 187, 16, 276, 396, 519, 300, 572, 179, 43, 183, 427]), TABLE_C = [...tier(10, [41, 74, 299, 304]), ...tier(5, [302, 703]), ...tier(1, [95])], TABLE_F = [...tier(10, [81, 100, 309, 403]), ...tier(5, [404, 239, 180]), ...tier(2, [82, 310]), ...tier(1, [125])],
    TABLE_B = [...tier(10, [54, 120, 170, 72]), ...tier(5, [363, 349]), ...tier(2, [184, 55]), ...tier(1, [131])], TABLE_T = [...tier(10, [270, 60, 194, 418]), ...tier(5, [279, 271, 61]), ...tier(2, [195, 419])];
  const pickDex = (t, w) => { const here = new Set(wilds.filter(o => o !== w && o.gone <= 0).map(o => o.dex)); let d = t[0][0]; for (let k = 0; k < 8; k++) { let r = Math.random() * t.reduce((s, e) => s + e[1], 0); for (const e of t) if ((r -= e[1]) < 0) { d = e[0]; break; } if (!here.has(d)) break; } return d; };   // de préférence une espèce qu'on ne voit pas déjà
  const leaves = (x, y) => { for (let i = 0; i < 9; i++) parts.push({ x: x + 8, y: y + 10, vx: (Math.random() - 0.5) * 50, vy: -8 - Math.random() * 34, s: 1 + (i & 1), col: i % 3 ? '#9af0b8' : '#f2fff6', life: 0.35 + Math.random() * 0.25, world: true }); };
  // un chromatique attend un quart d'heure dans l'herbe, et reste là si on le fuit : le temps d'aller le chercher et de retenter sa chance
  const place = (w, first) => { for (let k = 0; k < 90; k++) { const L = ZT[w.zone], [x, y] = L[(Math.random() * L.length) | 0], d = Math.abs(x - hero.tx) + Math.abs(y - hero.ty); if (occupied(x, y, w) || d < 3 || (!first && k < 60 && d > 10)) continue;
      if (!first) { w.dex = pickDex(({ e: TABLE, c: TABLE_C, f: TABLE_F, b: TABLE_B, t: TABLE_T })[w.zone] || TABLE_W, w); w.name = C.DEX[w.dex][0]; leaves(x * 16, y * 16); } { const r = Math.random(); w.shiny = forceShiny || (r < SUPER ? 2 : r < SUPER + SHINY); } forceShiny = false; CB.preload(w.dex, w.shiny); if (w.shiny && !first) C.sfx('shinyFar');
      w.tx = x; w.ty = y; w.x = x * 16; w.y = y * 16; w.mv = 0; w.out = 0; w.pop = first ? 0 : 0.4; w.life = w.shiny ? 900 : 10 + Math.random() * 16; w.wait = 0.6 + Math.random(); return; } w.gone = 1; };
  const star = (c, x, y, k, red) => { const a = red ? '#ff4a5a' : '#ffe98a', b = red ? '#ffb0b8' : '#fff6c0'; P(c, x, y, '#ffffff'); if (k > 0.35) { P(c, x - 1, y, a); P(c, x + 1, y, a); P(c, x, y - 1, a); P(c, x, y + 1, a); } if (k > 0.8) { P(c, x - 2, y, b); P(c, x + 2, y, b); P(c, x, y - 2, b); P(c, x, y + 2, b); } };
  const sparkle = (c, x, y, red) => { for (let i = 0; i < 3; i++) { const u = T * 1.5 + i / 3, a = i * 2.1 + Math.floor(u) * 1.7; star(c, Math.round(x + Math.cos(a) * 9), Math.round(y + 4 + Math.sin(a) * 7), Math.sin((u % 1) * Math.PI), red); } };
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
  function upBourg(dt) { const t = bdText(); bd.n += dt * 48 * C.opt.text; if (!act) return; if (bd.n < t.length) { bd.n = 1e9; return; } bd.n = 0;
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
  const present = () => { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height); if (bars > 0) { ctx.fillStyle = 'rgba(255,255,255,' + clamp(bars) + ')'; ctx.fillRect(0, 0, cv.width, cv.height); } ctx.imageSmoothingEnabled = false; ctx.drawImage(buf, vx, vy, vw, vh);
    if (CB.active && C.hi) for (const h of C.hi) ctx.drawImage(h[0], h[1], h[2], h[3], h[4], vx + h[5] * S, vy + h[6] * S, h[7] * S, h[8] * S); };   // les Pokémon des fiches, nets à la taille de l'écran

  /* ---------- la ville d'Aubenuée ---------- */
  function upVille(dt) { if (fade > 0) fade -= dt * 2.5; if (flash > 0) flash -= dt * 1.1;
    if (bolt) { if ((bolt.t -= dt) <= 0) bolt = null; } else if (C.stormRods.length && hero.tx >= 74 && hero.ty < 24 && !roomOf() && (boltT -= dt) <= 0) { const r = C.stormRods[(Math.random() * C.stormRods.length) | 0]; bolt = { x: r[0], y: r[1], t: 0.22, s: (Math.random() * 999) | 0, dx: Math.round((Math.random() - 0.5) * 60) }; boltT = 2.5 + Math.random() * 4; } if (!dlg && !CB.active) { gymTick(); if (!dlg && !enc && intro === 2) caveTick(); if (!dlg && !enc && intro === 2) foudreTick(); if (!dlg && !enc && intro === 2) flotTick(); }
    if (CB.active) { CB.update(dt, act); return; }
    if (menu) { menu.t += dt; if (act) { const s = menu.sel; menu = null; act = false; C.sfx('sel'); if (s === 9) { persist(); scene = 'retour'; st = 0; spin = 0; parts.length = 0; return; } if (s === 0 || s === 2) { CB.open(s ? 'bag' : 'team', () => { syncFollowers(); persist(); menu = { sel: s, t: 1 }; }); return; }
      if (s === 6) { if (BR) { persist(); BR.save(); say(['Partie sauvegardée ! Ton aventure des Îles Célestes est bien gardée.']); } else say(['Dans le jeu, ce bouton sauvegarde ta partie.']); }
      else if (s === 8) { if (BR) BR.title(); else say(['Dans le jeu, ce bouton ramène à l\'écran titre.']); }
      else if (s === 5) CB.options(() => { held.length = 0; menu = { sel: 5, t: 1 }; });
      else { const back = () => { held.length = 0; syncFollowers(); persist(); menu = { sel: s, t: 1 }; }; if (s === 1) CB.dex(back); else if (s === 3) CB.map(back); else if (s === 4) CB.card(back); else if (s === 7) CB.pcBox(back); } } }
    for (let i = parts.length - 1; i >= 0; i--) { const p = parts[i]; p.x += p.vx * dt; p.y += p.vy * dt; if ((p.life -= dt) <= 0) parts.splice(i, 1); }
    followers.forEach((f, i) => { if (!f.on && st > 0.8 + i * 0.4) { f.on = true; f.pop = 0.4; } if (f.pop > 0) f.pop -= dt; });
    if (!intro && st > 2.3) { intro = 1; if (C.startAt) { const [tx, ty] = C.startAt; Object.assign(hero, ent(tx, ty, { dir: 2 })); followers.forEach((fo, i) => Object.assign(fo, ent(tx - 1 - i, ty, { dex: fo.dex, on: true, pop: 0, dir: 2 }))); intro = 2; } else if (F.intro) { hero.dir = 2; say(['Te revoilà à Aubenuée ! Rien n\'a bougé. Enfin, je crois. Je ne m\'en souviens plus.'], npcs[0].name, () => { intro = 2; }); } else story(); }
    if (dlg) { const len = dlg.pages[dlg.i].join('').length; dlg.n += dt * 42 * C.opt.text; if (act) { if (dlg.n < len) dlg.n = 1e9; else { C.sfx('next'); if (++dlg.i >= dlg.pages.length) { const f = dlg.onEnd; dlg = null; f && f(); } else dlg.n = 0; } } }
    else if (enc) { if (!enc.on) { enc.on = true; if (C.music) C.music.battle(enc.key || 'sauvage'); } enc.t += dt; if (enc.go) { if (enc.t > 1.6) { const go = enc.go; enc = null; go(); } } else if (enc.t > 1.6) { const w = enc.w; fade = 1; CB.start(w.dex, res => { enc = null; fade = 1; if (w.shiny && res !== 'capture' && res !== 'victoire') w.life = 900; else w.gone = 2 + Math.random() * 2; w.out = 0; held.length = 0; syncFollowers(); persist();
      if (res === 'ko') { warp(C.room.spot[0], C.room.spot[1], 3); say(['Tes Pokémon étaient à bout de forces... Je les ai remis sur pied !', 'La prochaine fois, pense aux Potions. Ou à courir très vite.'], 'Infirmière Iluna'); } }, w.shiny); } }
    else if (healFx) { const h = healFx, was = h.t; h.t += dt; for (let i = 0; i < C.team.length; i++) { const ti = 0.4 + i * 0.35; if (was < ti && h.t >= ti) C.sfx('tick'); } if (was < h.end && h.t >= h.end) C.sfx('heal');
      if (h.t >= h.end + 1.5) { healFx = null; CB.heal(); persist(); h.n.dir = 0; say(['Et voilà ! Tes Pokémon sont en pleine forme.', 'Reviens quand tu veux ! Enfin... le moins souvent possible. Ça voudra dire que tout va bien.'], h.n.name); } }
    else if (spot) upSpot(dt);
    else if (intro === 2 && !menu && !(hero.mv === 0 && seen())) heroInput();
    for (const e of [hero, ...followers, ...npcs, ...wilds]) stepEnt(e);
    for (const w of wilds) { if (w.pop > 0) w.pop -= dt; if (w.out > 0) w.out -= dt; if (w.gone > 0) { if ((w.gone -= dt) <= 0) place(w); continue; } if (w.mv > 0 || enc || dlg || menu) continue;
      if ((w.life -= dt) <= 0 && Math.abs(w.tx - hero.tx) + Math.abs(w.ty - hero.ty) > 1) { w.out = 0.35; w.gone = 1 + Math.random() * 2.5; leaves(w.x, w.y); continue; }   // il repart dans les herbes ; un autre sortira ailleurs
      if ((w.wait -= dt) > 0) continue; w.wait = 0.5 + Math.random() * 2.2; const d = (Math.random() * 4) | 0, nx = w.tx + DIRS[d][0], ny = w.ty + DIRS[d][1]; if (at(nx, ny) !== (w.zone === 'c' || w.zone === 'b' ? C.SHARD : C.TALL)) continue; if (nx === hero.tx && ny === hero.ty && intro === 2) { w.dir = d; if (hero.mv === 0) enc = { w, t: 0 }; continue; } if (!occupied(nx, ny, w)) startTo(w, nx, ny, 0.5); }
    for (const n of npcs) { if (!n.wander || n.mv > 0 || dlg) continue; if ((n.wait -= dt) > 0) continue; n.wait = 0.8 + Math.random() * 2; const d = (Math.random() * 4) | 0, nx = n.tx + DIRS[d][0], ny = n.ty + DIRS[d][1]; if (Math.abs(nx - n.home[0]) > 3 || Math.abs(ny - n.home[1]) > 2 || at(nx, ny) === C.CLOUD || occupied(nx, ny, n)) continue; startTo(n, nx, ny, 0.5); }
    const rm = roomOf(); if (rm) { const iw = rm.img.width, ih = rm.img.height; camX = iw > W ? clamp(hero.x + 8 - W / 2, rm.px, rm.px + iw - W) : rm.px - ((W - iw) >> 1); camY = ih > H ? clamp(hero.y + 8 - H / 2, rm.py, rm.py + ih - H) : rm.py - ((H - ih) >> 1); } else { camX = clamp(hero.x + 8 - W / 2, 0, MW * 16 - W); camY = clamp(hero.y + 8 - 96 - 44 * ease(clamp((21 - hero.y / 16) / 6)), 0, C.OH * 16 - H); } if (quake > 0) { quake -= dt; camX += Math.round(Math.sin(T * 70) * 2); }   // près du temple, la vue remonte pour le montrer en entier
  }
  const warp = (tx, ty, dir) => { Object.assign(hero, ent(tx, ty, { dir })); followers.forEach(f => Object.assign(f, ent(tx, ty, { dex: f.dex, on: true, pop: 0, dir }))); fade = 1; held.length = 0; persist(); };
  // l'arrivée : la Team Pflicht est déjà là, puis le garde explique que tout le monde a perdu la mémoire
  function story() { const [helga, bodo] = PF, N = npcs[0]; hero.dir = 1;
    say(['Flishtin fazen fuchte ! Kommandantin, on y est ! Les Îles Célestes ! Personne ne nous a vus monter !'], bodo.name, () => say(['Silence, Bodo. Nous ne sommes pas seuls.', 'Toi... Le petit Maître de la Ligue. Celui qui a ruiné tous nos plans, en bas.', 'Regarde bien cet uniforme. La Team Pflicht est de retour. Plus puissante que jamais.', 'Nous avons vu TROIS Pokémon légendaires dans cette région. Trois ! Et ils seront à nous.', 'Bodo. Occupe-toi de lui.'], helga.name, () => fight(bodo, win =>
      say(win ? ['Kommandantin... il est toujours aussi fort...'] : ['Flishtin fazen fuchte ! Trop facile !'], bodo.name, () => say([win ? 'Pff. Peu importe. Nous n\'avons pas de temps à perdre ici.' : 'Bien, Bodo. Tu vois ? Plus puissants que jamais.', 'Nous allons bâtir notre base ailleurs, loin de cette île de rien du tout.', 'Et quand elle sera prête, avec les trois légendaires... nous nous vengerons. De toi. De tout le monde.', 'Flishtin fazen fuchte !'], helga.name, () => {
        flash = 1; C.sfx('pop'); for (const p of PF) { const i = npcs.indexOf(p); if (i >= 0) npcs.splice(i, 1); } hero.dir = 2; N.dir = 1; N.k = 1;
        say(['... Hein ? Quoi ? Qui étaient ces gens en violet ? Et toi, tu es qui ? Et moi... je suis qui ?', 'Ah, oui : garde. C\'est écrit sur ma casquette. Heureusement.', 'Écoute : ce matin, tout Aubenuée s\'est réveillé sans le moindre souvenir. Tout le monde ! Même Max, le champion de l\'Arène.', 'Il reste assis là-bas et répète : j\'aimerais bien me rappeler... mais je peux pas.', 'Son Arène a un toit brun, au nord-ouest de la fontaine. Bats ses dresseurs, puis bats Max : un bon combat, ça réveille peut-être la mémoire.', 'La Boutique au toit bleu, au sud-est, vend Balls, Potions, Baies et CT. Le Centre Pokémon au toit rouge soigne ton équipe. Bonne chance... euh... toi.'], N.name, () => { F.intro = 1; intro = 2; persist(); }); }))))); }
  // un dresseur : il te repère dans sa ligne de vue (ou tu lui parles), s'approche, puis le combat commence
  const seen = () => { for (const n of npcs) { const t = n.tr; if (!t || !t.sight || F.t[t.id] || n.mv > 0) continue; const [dx, dy] = DIRS[n.dir];
      for (let k = 1; k <= t.sight; k++) { const x = n.tx + dx * k, y = n.ty + dy * k; if (x === hero.tx && y === hero.ty) { spot = { n, t: 0 }; C.sfx('pop'); if (C.music) C.music.battle(fightKey(n)); return true; } if (!inb(x, y) || solid[I(x, y)] || npcs.some(o => o.tx === x && o.ty === y)) break; } } return false; };
  function upSpot(dt) { const n = spot.n; spot.t += dt; if (spot.t < 0.7 || n.mv > 0) return; const nx = n.tx + DIRS[n.dir][0], ny = n.ty + DIRS[n.dir][1];
    if ((nx === hero.tx && ny === hero.ty) || occupied(nx, ny, n)) { spot = null; /* arrivé devant le héros, ou arrêté par un obstacle : le combat commence */ hero.dir = [3, 2, 1, 0][n.dir]; say(n.tr.before, n.name, () => fight(n)); } else startTo(n, nx, ny, 1); }
  const fightKey = n => n.tr.music || (n.tr.id === 'max' ? 'champion:max' : n.tint === 'pflicht' || n.tint === 'helga' ? 'pflicht' : 'dresseur');   // la musique du combat contre ce dresseur
  function fight(n, then) { const key = fightKey(n); enc = { t: 0.55, key, go: () => duel(n, then, key) }; }
  function duel(n, then, key) { const t = n.tr; fade = 1; CB.trainer({ name: n.name, music: key, team: t.team, money: t.money, lose: t.lose, potion: t.potion, spr: { im: sheet(BS, n.sh, n.tint), sx: (n.ch % 4) * 64, sy: (n.ch >> 2) * 64 } }, res => { fade = 1; held.length = 0; syncFollowers(); const win = res === 'victoire'; if (win) F.t[t.id] = 1; persist();
      if (then) return then(win); if (win) { if (t.won) t.won(); else say(t.after[0], n.name); return; }
      warp(C.room.spot[0], C.room.spot[1], 3); say(['Tes Pokémon étaient à bout de forces... Je les ai remis sur pied !', n.name + ' ? Coriace, oui. Reviens avec plus de Pokémon, ou des Potions. Ou les deux.'], 'Infirmière Iluna'); }); }
  function talkTo(n) { if (n.boss) return n.boss === 382 ? kyoWake() : bossWake();
    if (n.cat) return say(F.t.toji ? ['Mrrraou.', '(Owen te tourne le dos. Chez les chats, c\'est une marque de respect. Ou de mépris. On ne sait jamais.)'] : ['Miaou.', '(Il fixe l\'eau sans cligner des yeux. Sa queue fouette l\'air. Il ne t\'a même pas regardé.)'], n.name);
    if (n.tr && n.tr.id === 'toji' && !F.t.toji && !owenDone) return tojiScene(n); if (n.rock) return say([F.g1 ? 'Le rocher est bien calé sur sa dalle. Il ne bougera plus.' : 'Un gros rocher marqué d\'un signe doré. En marchant contre lui, tu peux le pousser.']);
    if (n.mon) return say([F.badge ? 'Mewtwo incline légèrement la tête. On dirait... du respect.' : 'Mewtwo te fixe sans cligner des yeux. Ta tête bourdonne, comme si quelqu\'un feuilletait tes souvenirs.'], n.name);
    if (n.mv === 0) n.dir = [3, 2, 1, 0][hero.dir];
    if (n.tr) { if (!F.t[n.tr.id]) { if (C.music) C.music.battle(fightKey(n));   /* la musique de rencontre = ta musique du combat qui arrive */ return say(n.tr.before, n.name, () => fight(n)); } if (n.tr.id === 'max' && F.badge && !F.gift) return giftMax(); const t = n.tr.after; n.k = (n.k | 0) + 1; return say(t[(n.k - 1) % t.length], n.name); }
    if (n.shop) return say([n.hello], n.name, () => CB.shop(n.shop, () => { persist(); say(['Merci ! Reviens quand tu veux. Ou quand tu as de l\'argent, surtout.'], n.name); }));
    if (n.cure) return say(n.hello, n.name, () => { CB.heal(); C.sfx('heal'); flash = 0.35; persist(); say(n.bye, n.name); });
    if (n.heal) return say(['Bonjour ! Bienvenue au Centre Pokémon d\'Aubenuée.', 'Je vais soigner tes Pokémon. Ils ne sentiront rien. Enfin... presque rien.'], n.name, () => { healFx = { t: 0, n, end: 0.7 + C.team.length * 0.35 }; n.dir = 3; });
    const t = n.talk; n.k = (n.k | 0) + 1; say(t[(n.k - 1) % t.length], n.name); }
  function heroInput() { if (hero.mv > 0) return;
    { const fd = flowDir(hero.tx, hero.ty), sd = fd >= 0 ? fd : C.slick[I(hero.tx, hero.ty)] && hero.sl != null ? hero.sl : -1;   // emporté par une cascade, ou en pleine glissade : on continue tout droit
      if (sd >= 0) { const nx = hero.tx + DIRS[sd][0], ny = hero.ty + DIRS[sd][1]; if (freeAt(nx, ny)) { hero.glide = true; if (fd < 0 && !C.slick[I(nx, ny)]) hero.sl = null; return stepHero(nx, ny, 2); } if (fd >= 0) return; hero.sl = null; C.sfx('bump'); } hero.glide = false; }
    const fx = hero.tx + DIRS[hero.dir][0], fy = hero.ty + DIRS[hero.dir][1];
    if (act) { const cv = caveAct(fx, fy); if (cv) return say(cv); if (arenaAct(fx, fy)) return; if (flotAct(fx, fy)) return; const ci = G.crystals.findIndex(k => k.x === fx && k.y === fy); if (ci >= 0) return touchCrystal(ci); let n = npcs.find(n => n.tx === fx && n.ty === fy); if (!n && C.counter(fx, fy)) n = npcs.find(n => n.tx === fx + DIRS[hero.dir][0] && n.ty === fy + DIRS[hero.dir][1]); const w = wilds.find(w => w.gone <= 0 && w.tx === fx && w.ty === fy), s = C.signs.find(s => s.x === fx && s.y === fy), d = C.doors.find(d => d.x === fx && d.y === fy);
      if (n) return talkTo(n); if (w) { enc = { w, t: 0 }; return; } if (s) return say(typeof s.txt === 'function' ? s.txt() : s.txt); if (d) return say([d.temple ? 'Les portes du Temple des Vents sont closes. Une lueur bleue filtre par l\'entrée…' : 'La porte est fermée à clé. À l\'intérieur, quelqu\'un ronfle très fort.']);
      if (fx >= 36 && fx <= 38 && fy >= 29 && fy <= 31) return say(['L\'eau de la fontaine scintille comme des étoiles.']); }
    const d = held.length ? held[held.length - 1] : -1; if (d < 0) { hero.turn = 0; return; }
    if (hero.dir !== d) { hero.dir = d; if (!hero.cont) { hero.turn = 5; return; } } if (hero.turn > 0) { hero.turn--; return; }
    const nx = hero.tx + DIRS[d][0], ny = hero.ty + DIRS[d][1], w = wilds.find(w => w.gone <= 0 && w.tx === nx && w.ty === ny); if (w) { enc = { w, t: 0 }; return; }
    for (const r of C.rooms) { if (d === 3 && nx === r.door[0] && ny === r.door[1]) { C.sfx('door'); if (r === G) gymInit(); return warp(r.mat[0], r.mat[1], 3); } if (d === 0 && hero.tx === r.mat[0] && hero.ty === r.mat[1]) { C.sfx('door'); return warp(r.out[0], r.out[1], 0); } }   // les portes du Centre, de l'Arène et de la Boutique
    { const rk = npcs.find(n => n.rock && n.tx === nx && n.ty === ny); if (rk) return pushRock(rk, d); }
    if (!inb(nx, ny) || solid[I(nx, ny)] || npcs.some(n => n.tx === nx && n.ty === ny) || (C.flow[I(nx, ny)] && flowDir(nx, ny) !== d)) { const now = performance.now(); if (now - (hero.bumpAt || 0) > 450) { hero.bumpAt = now; C.sfx('bump'); } return; }
    hero.sl = C.slick[I(nx, ny)] ? d : null; stepHero(nx, ny, run ? 2 : 1); if (at(nx, ny) === C.TALL) C.sfx('grass'); }

  function drawMon(c, e, sx, sy) { let im = e.shiny === 2 ? C.supIm(ico(e.dex), 'i' + e.dex) : e.shiny ? shinyIco(e.dex) : ico(e.dex); if (e.shiny && e.shiny !== 2 && !ok(im)) im = ico(e.dex); const hop = e.mv > 0 ? -Math.round(Math.abs(Math.sin((16 - e.mv) / 16 * Math.PI)) * 3) : (Math.sin(T * 4 + e.dex) > 0.7 ? -1 : 0);
    if (!ok(im)) { const fr = im.complete ? CB.sprite(e.dex, false, e.shiny === 2 ? 2 : !!e.shiny) : null; if (fr && ok(fr)) { c.save(); if (e.dir === 2) { c.translate(sx + 8, 0); c.scale(-1, 1); c.translate(-sx - 8, 0); } c.drawImage(fr, 0, 0, fr.naturalWidth, fr.naturalHeight, sx - 6, sy - 12 + hop, 28, 28); c.restore(); } else if (im.complete) { disc(c, sx + 8, sy + 8 + hop, 5, '#ffffff'); P(c, sx + 6, sy + 7 + hop, '#27254a'); P(c, sx + 10, sy + 7 + hop, '#27254a'); } return; }
    if (e.dir === 2) { c.save(); c.translate(sx + 8, 0); c.scale(-1, 1); c.drawImage(im, -20, sy - 13 + hop); c.restore(); } else c.drawImage(im, sx + 8 - 20, sy - 13 + hop); }
  function drawOutside(c, cx, cy) { c.drawImage(C.sky, 0, 0);
    for (const cl of C.clouds) { const x = (((cl.x - cx * cl.f + T * cl.v) % cl.sx) + cl.sx) % cl.sx - 100, y = (((cl.y - cy * cl.f) % cl.sy) + cl.sy) % cl.sy - 30; c.drawImage(cl.img, x | 0, y | 0); }
    c.drawImage(C.cliffL, -cx - 1, -cy - 1);
    for (const f of C.falls) { const X = f.x - cx, Y = f.y - cy; if (X > -20 && X < W && Y < H && Y + f.len > 0) { for (let p = 2; p < 14; p++) for (let q = -3; q < f.len; q++) { const k = q / f.len; if (k > 0.6 && hash(p, q, 3) < (k - 0.6) * 2.4) continue; const v = (((q - T * 70 + hash(p, 0, 9) * 40) % 14) + 14) % 14; P(c, X + p, Y + q, v < 3 ? '#ffffff' : v < 8 ? '#a8e2ff' : '#62bdf4'); } for (let i = 0; i < 5; i++) { const a = T * 3 + i * 1.7; disc(c, X + 8 + Math.sin(a) * 7, Y + f.len - 3 + Math.cos(a * 1.3) * 3, 2 + (i & 1), '#ffffff'); } } }
    c.drawImage(C.cloudL, -cx - 1, -cy - 1); c.drawImage(C.landL, -cx - 1, -cy - 1);
    const x0 = Math.max(0, cx >> 4), x1 = Math.min(MW - 1, (cx + W) >> 4), y0 = Math.max(0, cy >> 4), y1 = Math.min(MH - 1, (cy + H) >> 4);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const t = at(x, y), X = x * 16 - cx, Y = y * 16 - cy;
      if (t === C.WATER) { const ph = ((T * 3 + hash(x, y, 1) * 4) | 0) % 4; R(c, X + 5 + ph, Y + 8, 3, 1, '#b8deff'); R(c, X + 8 - ph, Y + 10, 2, 1, '#b8deff'); if (hash(x, y, (T * 2) | 0) > 0.86) P(c, X + 5 + ((hash(x, y, 7) * 6) | 0), Y + 7 + ((hash(x, y, 8) * 4) | 0), '#ffffff'); }
      else if (t === C.FLOWER) { const wh = hash(x, y, 3) < 0.22, col = wh ? '#ffffff' : '#f04838', dk = wh ? '#c3cbe0' : '#a82828';   // massifs de fleurs rouges (quelques blanches), qui se balancent l'une après l'autre
        for (let i = 0; i < 2; i++) { const up = (((T * 2) | 0) + i) & 1, fx = X + 3 + i * 8, fy = Y + 4 + i * 6 - up; R(c, fx + 1, fy + 3, 1, 3 + up, '#2f9468'); P(c, fx, fy + 5, '#3fb06c'); P(c, fx + 2, fy + 4, '#3fb06c'); R(c, fx, fy, 3, 3, col); P(c, fx - 1, fy + 1, col); P(c, fx + 3, fy + 1, col); P(c, fx + 1, fy - 1, col); P(c, fx + 1, fy + 3, dk); P(c, fx, fy + 2, dk); P(c, fx + 2, fy + 2, dk); P(c, fx + 1, fy + 1, '#ffd84a'); } } }
    { const a = 0.35 + 0.25 * Math.sin(T * 3), X = C.pad.x - cx, Y = C.pad.y - cy; c.globalAlpha = a; for (let i = 0; i < 40; i++) { const an = i / 40 * Math.PI * 2 + T; P(c, X + Math.cos(an) * 17, Y + Math.sin(an) * 17, '#ffffff'); } c.globalAlpha = 1; }
  }
  const arcH = (c, X, Y, col, li, seed) => { c.globalAlpha = 0.22; R(c, X, Y + 1, 16, 14, col); c.globalAlpha = 1; for (let k = 0; k < 3; k++) { const ph = Math.floor(T * 14) + k * 7 + seed; let py = Y + 3 + k * 4 + ((hash(99, ph, 77) * 5) | 0); for (let p = 0; p < 16; p += 2) { const ny = Y + 2 + k * 4 + ((hash(p, ph, 77) * 6) | 0); R(c, X + p, Math.min(py, ny), 2, Math.abs(ny - py) + 1, (p + ph) & 2 ? col : li); py = ny; } } };
  // des éclairs cernés de sombre : sur un pont de nuage blanc, le jaune seul ne se voit pas
  const boltV = (c, X, Y, seed) => { for (let pass = 0; pass < 2; pass++) for (let k = 0; k < 2; k++) { const ph = Math.floor(T * 10) + k * 7 + seed; let px = X + 3 + k * 8 + ((hash(99, ph, 78) * 3) | 0); for (let q = -14; q < 16; q += 3) { const nx = X + 2 + k * 8 + ((hash(q + 20, ph, 78) * 5) | 0), x0 = Math.min(px, nx), w = Math.abs(nx - px) + 2; if (pass) R(c, x0, Y + q, w, 3, (q + ph) % 3 ? '#ffd84a' : '#fffbe0'); else R(c, x0 - 1, Y + q - 1, w + 2, 5, '#27254a'); px = nx; } } };
  const arcV = (c, X, Y, col, li, seed) => { c.globalAlpha = 0.2; R(c, X, Y - 10, 16, 26, col); c.globalAlpha = 1; for (let k = 0; k < 3; k++) { const ph = Math.floor(T * 14) + k * 5 + seed; let px = X + 2 + k * 5 + ((hash(99, ph, 78) * 4) | 0); for (let q = -10; q < 16; q += 2) { const nx = X + 1 + k * 5 + ((hash(q + 20, ph, 78) * 5) | 0); R(c, Math.min(px, nx), Y + q, Math.abs(nx - px) + 1, 2, (q + ph) & 2 ? col : li); px = nx; } } };
  const veil = (c, X, Y, i) => { c.globalAlpha = 0.5 + 0.12 * Math.sin(T * 3 + i); R(c, X + 1, Y - 8, 14, 24, '#58c8f8'); c.globalAlpha = 0.6 + 0.15 * Math.sin(T * 4 + i * 2); R(c, X + 5, Y - 8, 6, 24, '#e6fbff'); c.globalAlpha = 0.8; R(c, X + 1, Y - 8, 1, 24, '#b070e8'); R(c, X + 14, Y - 8, 1, 24, '#b070e8'); c.globalAlpha = 1; for (let k = 0; k < 3; k++) { const u = (T * 0.9 + k / 3 + i * 0.21) % 1; star(c, X + 3 + ((hash(i, k, 55) * 10) | 0), Math.round(Y + 14 - u * 22), Math.sin(u * Math.PI)); } };
  let bolt = null, boltT = 2;
  function storm(c, cx, cy) { const k = clamp((cx + W / 2 - 78 * 16) / 96) * clamp((25.5 * 16 - cy - H / 2) / 64); if (k <= 0) { bolt = null; return; }   // plus on approche de l'Île des Foudres, plus le ciel s'assombrit ; de temps en temps, la foudre tombe sur un paratonnerre
    c.globalAlpha = 0.34 * k; R(c, 0, 0, W, H, '#1c1848'); c.globalAlpha = 1; if (!bolt) return; const X = bolt.x - cx, Y = bolt.y - cy, a = clamp(bolt.t / 0.22);
    if (X > -20 && X < W + 20) { let px = X + bolt.dx; for (let q = Y - 150, i = 0; q < Y; q += 6, i++) { const nx = q + 6 >= Y ? X : X + Math.round((hash(i, bolt.s, 81) - 0.5) * 18 + bolt.dx * (1 - (q - Y + 150) / 150)); for (let p = 0; p < 6; p++) { const lx = Math.round(px + (nx - px) * p / 6); R(c, lx - 1, q + p, 3, 1, '#fff6b0'); P(c, lx, q + p, '#ffffff'); } px = nx; }
      c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.5 * a; disc(c, X, Y, 12, '#ffe98a'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
    c.globalAlpha = 0.28 * a * k; R(c, 0, 0, W, H, '#ffffff'); c.globalAlpha = 1; }
  // la brume de l'Île des Brumes, la pluie de l'Île-Cascade
  const rainFx = (c, a, cx) => { c.globalAlpha = a; for (let i = 0; i < 60; i++) { const y = ((hash(i, 1, 130) * 200 + T * (190 + hash(i, 2, 131) * 90)) % 200) - 8, x = Math.round((((hash(i, 3, 132) * 400 - y * 0.35 - cx) % 400) + 400) % 400 - 40); R(c, x, Math.round(y), 1, 3, '#cfeaff'); P(c, x - 1, Math.round(y) + 3, '#cfeaff'); } c.globalAlpha = 1; };
  function weather(c, cx, cy) { const mx = cx + W / 2, my = cy + H / 2, kx = clamp((mx - 79 * 16) / 80), km = kx * clamp((my - 22.5 * 16) / 48) * clamp((36.5 * 16 - my) / 48), kr = kx * clamp((my - 36 * 16) / 56);
    if (km > 0) { for (let i = 0; i < 7; i++) { c.globalAlpha = 0.14 * km; const x = (((hash(i, 1, 120) * 420 + T * (5 + i * 2) - cx * 0.6) % 420) + 420) % 420 - 60, y = (((hash(i, 2, 121) * 200 - cy * 0.6) % 200) + 200) % 200 - 10; ell(c, x, y, 46 + i * 5, 6 + (i & 3), '#ffffff'); } c.globalAlpha = 0.1 * km; R(c, 0, 0, W, H, '#dff2ff'); c.globalAlpha = 1; }
    if (kr > 0) { c.globalAlpha = 0.16 * kr; R(c, 0, 0, W, H, '#1c3a66'); c.globalAlpha = 1; rainFx(c, 0.55 * kr, cx); } }
  const fog = (c, X, Y, i) => { for (let k = 0; k < 6; k++) { c.globalAlpha = 0.82 + 0.14 * Math.sin(T * 1.3 + i + k); ell(c, X + 8 + Math.round(Math.sin(T * 0.7 + i * 2.1 + k * 1.9) * 4), Y + 13 - k * 6, 12 - k, 5, ['#8fa8c4', '#b8cce0', '#a2b8d2'][(k + i) % 3]); } c.globalAlpha = 1; };   // un mur de brume grise, bien visible sur le pont blanc
  const foam = (c, X, Y) => { R(c, X, Y - 9, 16, 25, '#2c64b8'); for (let p = 0; p < 16; p++) for (let q = -9; q < 16; q++) { const v = (((q - T * 60 + hash(p, 3, 9) * 14) % 14) + 14) % 14; if (v < 2) P(c, X + p, Y + q, '#ffffff'); else if (v < 6) P(c, X + p, Y + q, '#8cc8ff'); } for (let i = 0; i < 4; i++) { const a = T * 3 + i * 1.7; disc(c, X + 8 + Math.sin(a) * 6, Y + 14 + Math.cos(a * 1.3) * 2, 2, '#ffffff'); } };
  const torrent = (c, x, y, cx, cy, up) => { const X = x * 16 - cx, Y = y * 16 - cy, sg = up ? -1 : 1; for (let p = 2; p < 14; p += 1) for (let q = 0; q < 16; q++) { const v = ((((y * 16 + q) * sg - T * 52 + hash(p, x, 9) * 14) % 14) + 14) % 14; if (v < 2) P(c, X + p, Y + q, up ? '#f6eaff' : '#ffffff'); else if (v < 5) P(c, X + p, Y + q, up ? '#d2a8ff' : '#bfe4ff'); } };
  const puff = (c, sx, sy) => { ell(c, sx + 8, sy + 15, 10, 3, '#bcd8f0'); ell(c, sx + 8, sy + 14, 9, 3, '#ffffff'); ell(c, sx + 2, sy + 12, 4, 3, '#ffffff'); ell(c, sx + 14, sy + 12, 4, 3, '#eef8ff'); };   // le petit nuage qui porte sur les cascades
  function drawWorld(c, cx, cy, hideHero) { cx |= 0; cy |= 0; const rm = cy > C.OH * 16 - 100 ? roomOf() || C.room : null, room = !!rm;   // une salle (Centre, Arène, Boutique) : entourée de noir
    if (room) { R(c, 0, 0, W, H, '#0c0c14'); c.drawImage(rm.img, rm.px - cx, rm.py - cy); } else drawOutside(c, cx, cy);
    const list = [];
    for (const o of C.objs) if (o.x - cx < W && o.x - cx + o.img.width > 0 && o.y - cy < H + 20 && o.y - cy + o.img.height > -20) list.push({ by: o.by, o });
    for (const n of npcs) list.push({ by: n.y + 16, n }); for (const w of wilds) if (w.gone <= 0 || w.out > 0) list.push({ by: w.y + 16, m: w }); for (const f of followers) if (f.on) list.push({ by: f.y + 15, m: f }); if (!hideHero) list.push({ by: hero.y + 16, h: hero });
    C.crystals.forEach(([x, y], i) => list.push({ by: y * 16 + 40, cr: [x * 16 + 4, y * 16 + Math.round(Math.sin(T * 2 + i) * 2), i] }));
    if (rm === G) { for (const [f, p] of [[F.g1, G.gate1], [F.g2, G.gate2]]) if (!f) list.push({ by: p[1] * 16 + 15, g: [G.gateImg, p[0] * 16, p[1] * 16 - 2] }); G.crystals.forEach((k, i) => { const on = lit.includes(i); list.push({ by: k.y * 16 + 14, g: [on ? k.on : k.off, k.x * 16 + 2, k.y * 16 - 4, on ? k.col : null] }); }); }
    if (rm === V) { if (!F.cg) list.push({ by: V.gate[1] * 16 + 15, g: [V.gateImg, V.gate[0] * 16 - 1, V.gate[1] * 16 - 11] });
      for (let y = Math.max(V.y0, cy >> 4); y <= Math.min(V.y1, (cy + H) >> 4); y++) for (let x = Math.max(V.x0, cx >> 4); x <= Math.min(V.x1, (cx + W) >> 4); x++) if (at(x, y) === C.SHARD) { const u = T * 0.7 + hash(x, y, 5) * 9, k = u % 1; if (hash(x, y, Math.floor(u)) > 0.55) star(c, x * 16 - cx + 3 + ((hash(x, y, Math.floor(u) + 40) * 10) | 0), y * 16 - cy + 3 + ((hash(x, y, Math.floor(u) + 80) * 10) | 0), Math.sin(k * Math.PI)); } }
    if (rm === A2) { const B = ['#4aa8ff', '#bfe4ff'], Y = ['#ffd84a', '#fff6b0'];
      for (const [x, y, o] of A2.sw) { const X = x * 16 - cx, Yy = y * 16 - cy + o; R(c, X + 3, Yy + 1, 3, 3, F.pol ? '#1f3a66' : '#4aa8ff'); R(c, X + 10, Yy + 1, 3, 3, F.pol ? '#ffd84a' : '#6a5a18'); if (!F.pol) P(c, X + 3, Yy + 1, '#ffffff'); else P(c, X + 10, Yy + 1, '#ffffff'); R(c, X + (F.pol ? 9 : 4), Yy + 5, 3, 3, '#27254a'); R(c, X + (F.pol ? 9 : 4), Yy + 5, 2, 2, '#e8483c'); }
      { const X = A2.core[0] - cx, Yy = A2.core[1] - cy; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.22 + 0.12 * Math.sin(T * 5); disc(c, X, Yy, 13, '#ffd84a'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; for (let i = 0; i < 4; i++) { const an = T * 2.2 + i * 1.571; P(c, X + Math.cos(an) * 24, Yy + Math.sin(an) * 24, '#ffffff'); P(c, X + Math.cos(an - 0.12) * 24, Yy + Math.sin(an - 0.12) * 24, '#fff6b0'); } }
      if (!F.pol) A2.blue.forEach(([x, y], i) => list.push({ by: y * 16 + 15, fn: () => arcH(c, x * 16 - cx, y * 16 - cy, B[0], B[1], i * 31) })); else A2.yellow.forEach(([x, y], i) => list.push({ by: y * 16 + 15, fn: () => arcH(c, x * 16 - cx, y * 16 - cy, Y[0], Y[1], 13 + i * 31) }));
      if ((F.rod | 0) !== 7) A2.curtain.forEach(([x, y], i) => list.push({ by: y * 16 + 15, fn: () => arcV(c, x * 16 - cx, y * 16 - cy, Y[0], '#ffffff', i * 17) }));
      A2.rods.forEach(([x, y], i) => { const on = (F.rod | 0) & (1 << i); list.push({ by: y * 16 + 15, g: [A2.rodImg[on ? 1 : 0], x * 16, y * 16 + 15 - 35, on ? '#ffd84a' : null] }); }); }
    if (rm === V2) { const xa = Math.max(V2.x0, cx >> 4), xb = Math.min(V2.x1, (cx + W) >> 4), ya = Math.max(V2.y0, cy >> 4), yb = Math.min(V2.y1, (cy + H) >> 4);
      for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) { const fl = C.flow[I(x, y)]; if (fl) torrent(c, x, y, cx, cy, fl === 5 && F.fl); else if (at(x, y) === C.SHARD) { const u = T * 0.5 + hash(x, y, 5) * 9; c.globalAlpha = 0.22 + 0.14 * Math.sin(u); ell(c, x * 16 - cx + 8 + Math.round(Math.sin(u * 0.7) * 3), y * 16 - cy + 10, 7, 2, '#e6f6ff'); c.globalAlpha = 1; } }
      if ((F.se | 0) !== 3) list.push({ by: V2.gate[1] * 16 + 15, fn: () => foam(c, V2.gate[0] * 16 - cx, V2.gate[1] * 16 - cy) });
      for (const [x, y] of V2.stones) list.push({ by: y * 16 + 15, g: [V2.tideImg[F.fl ? 1 : 0], x * 16 + 1, y * 16 + 15 - 23, F.fl ? '#c89af8' : '#6ab4f8'] });
      V2.pearls.forEach(([x, y], i) => { const on = (F.se | 0) & (1 << i); list.push({ by: y * 16 + 15, g: [V2.pearlImg[on ? 1 : 0], x * 16 + 1, y * 16 + 15 - 20, on ? '#bfeeff' : null] }); }); }
    if (rm === A3) for (const [x, y] of A3.obs) list.push({ by: y * 16 + 15, g: [A3.obsImg, x * 16, y * 16 + 16 - 24] });
    if (!rm && !F.e2) C.seal2.forEach(([x, y], i) => list.push({ by: y * 16 + 15, fn: () => boltV(c, x * 16 - cx, y * 16 - cy, i * 17) }));
    if (!rm && !F.c2) C.seal3.forEach(([x, y], i) => list.push({ by: y * 16 + 15, fn: () => fog(c, x * 16 - cx, y * 16 - cy, i) }));
    if (!rm && !F.e1) C.seal.forEach(([x, y], i) => list.push({ by: y * 16 + 15, fn: () => veil(c, x * 16 - cx, y * 16 - cy, i) }));
    if (!rm && !F.badge) for (const [x, y] of V.barrier) list.push({ by: y * 16 + 15, g: [V.gateImg, x * 16 - 1, y * 16 - 11, '#7fdcff'] });
    list.sort((a, b) => a.by - b.by);
    const grass = e => { const tx = Math.round(e.x / 16), ty = Math.round(e.y / 16); if (at(tx, ty) === C.TALL) c.drawImage(C.tallFront[C.tallVar(tx, ty)], tx * 16 - cx, ty * 16 - cy + 4); };
    const shade = (sx, sy) => { c.globalAlpha = 0.22; ell(c, sx + 8, sy + 15, 5, 2, '#0c3a30'); c.globalAlpha = 1; };
    for (const it of list) {
      if (it.o) { const o = it.o; c.drawImage(o.img, o.x - cx, o.y - cy);
        if (o.glow) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.16 + 0.07 * Math.sin(T * 3 + o.x); disc(c, o.glow[0] - cx, o.glow[1] - cy, 9, '#9fe8ff'); disc(c, o.glow[0] - cx, o.glow[1] - cy, 5, '#dffaff'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
        if (o.mist) for (let i = 0; i < 4; i++) { const u = (T * 0.22 + i / 4) % 1; c.globalAlpha = 0.5 * Math.sin(u * Math.PI); ell(c, o.mist[0] - cx + Math.round(Math.sin(i * 2.3 + u * 3) * 7), o.mist[1] - cy + Math.round(u * 12), 5 + Math.round(u * 8), 2 + Math.round(u * 2), '#eef8ff'); c.globalAlpha = 1; }   // la brume qui sort de la grotte
        if (o.fountain) { const X = o.fountain[0] - cx, Y = o.fountain[1] - cy; for (let i = 0; i < 10; i++) { const ph = (T * 0.9 + i / 10) % 1, an = i * 2.4, r = 15 * ph; P(c, X + Math.cos(an) * r, Y + 2 + Math.sin(an) * r * 0.4 + ph * ph * 22 - ph * 7, ph < 0.5 ? '#ffffff' : '#bfeaff'); } for (let i = 0; i < 4; i++) if (hash(i, (T * 3) | 0, 2) > 0.5) P(c, X - 14 + hash(i, (T * 3) | 0, 3) * 28, Y + 12 + hash(i, (T * 3) | 0, 4) * 12, '#ffffff'); } }
      else if (it.fn) it.fn();
      else if (it.g) { const [im, x, y, col] = it.g; c.drawImage(im, x - cx, y - cy); if (col) { c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.24 + 0.1 * Math.sin(T * 4 + x); disc(c, x - cx + 6, y - cy + 8, 10, col); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; } }
      else if (it.n && it.n.rock) c.drawImage(G.rockImg, it.n.x - cx - 1, it.n.y - cy - 2);
      else if (it.n && it.n.boss) { const n = it.n, sx = n.x - cx, sy = n.y - cy, im = CB.sprite(C.MEGA[n.boss].spr, false, false), bob = Math.round(Math.sin(T * (n.awake ? 4 : 1.3)) * (n.awake ? 2 : 1));
        c.globalAlpha = 0.3; ell(c, sx + 8, sy + 14, 20, 5, '#0c0c30'); c.globalAlpha = 1; c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.16 + 0.08 * Math.sin(T * 2.5); disc(c, sx + 8, sy - 10, 30, '#7fdcff'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
        if (ok(im)) c.drawImage(im, sx + 8 - 48, sy + 14 - 84 + bob + (n.boss === 382 ? 24 : 0));   /* Kyogre est plus bas : il sort de son bassin */ if (!n.awake) { const k = (T * 0.8) % 1; text(c, 'z', sx + 30 + Math.round(k * 6), sy - 44 - Math.round(k * 10), '#ffffff', '#27254a'); } }
      else if (it.n && it.n.cat) { const n = it.n, sx = n.x - cx, sy = n.y - cy, wet = n.tx === A3.pool[0] && n.ty === A3.pool[1] && n.mv < 9, board = n.tx === A3.owen[0] && n.mv === 0;   // Owen : sur son plongeoir, ou dans le bassin
        if (wet) { c.save(); c.beginPath(); c.rect(sx - 14, sy - 26, 44, 34); c.clip(); drawMon(c, { dex: n.cat, mv: 0, dir: n.dir }, sx, sy + 7 + Math.round(Math.sin(T * 5))); c.restore(); R(c, sx - 2, sy + 8, 20, 1, '#ffffff'); R(c, sx + 1, sy + 10, 14, 1, '#bfe4ff'); }
        else { if (!board) shade(sx, sy); drawMon(c, { dex: n.cat, mv: n.mv, dir: n.dir }, sx, sy - (board ? 4 : 0)); } }
      else if (it.n && it.n.mon) { const n = it.n, sx = n.x - cx, sy = n.y - cy; shade(sx, sy); c.globalCompositeOperation = 'lighter'; c.globalAlpha = 0.2 + 0.08 * Math.sin(T * 2.5); disc(c, sx + 8, sy + 1, 13, '#b070e8'); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; drawMon(c, { dex: n.mon, mv: 0, dir: 0 }, sx, sy - 2 + Math.round(Math.sin(T * 2) * 1.5)); }
      else if (it.n) { const n = it.n, sx = n.x - cx, sy = n.y - cy, sh = sheet(SH, n.sh, n.tint); if (!ok(sh)) continue; shade(sx, sy); c.drawImage(sh, (n.ch % 4) * 54 + (n.mv > 8 ? (n.step ? 0 : 2) : 1) * 18, (n.ch >> 2) * 104 + n.dir * 26, 18, 26, sx - 1, sy - 9, 18, 26); }
      else if (it.m) { const m = it.m, sx = m.x - cx, sy = m.y - cy; if (!m.wild && onFlow(m)) puff(c, sx, sy); if (at(Math.round(m.x / 16), Math.round(m.y / 16)) !== C.TALL) shade(sx, sy); const out = m.out > 0 ? 1 - m.out / 0.35 : 0; if (out) c.globalAlpha = 1 - out; drawMon(c, m, sx, sy + Math.round(out * 5)); c.globalAlpha = 1; grass(m); if (m.shiny && !out) sparkle(c, sx + 8, sy, m.shiny === 2); if (m.pop > 0) { c.globalAlpha = clamp(m.pop / 0.4); disc(c, sx + 8, sy + 6, Math.round(10 * (1 - m.pop / 0.4)) + 3, '#ffffff'); c.globalAlpha = 1; } }
      else if (it.h) { const sx = hero.x - cx, sy = hero.y - cy, fr = hero.glide ? 0 : hero.mv > 8 ? (hero.step ? 1 : 3) : 0, surf = onFlow(hero); if (surf) puff(c, sx, sy); else if (at(Math.round(hero.x / 16), Math.round(hero.y / 16)) !== C.TALL) shade(sx, sy); c.drawImage(C.heroF[hero.dir][fr], sx, sy - 5 - (surf ? 3 : 0)); grass(hero); }
      else if (it.cr) { const [x, y, i] = it.cr; c.drawImage(C.crystal, x - cx, y - cy); if (Math.sin(T * 5 + i * 2) > 0.8) { P(c, x - cx - 2, y - cy + 2, '#ffffff'); P(c, x - cx + 10, y - cy + 7, '#ffffff'); } }
    }
    if (room && healFx) { const k = Math.min(C.team.length, Math.floor((healFx.t - 0.4) / 0.35) + 1), fl = healFx.t > healFx.end && ((healFx.t * 9) | 0) & 1;   // les Poké Balls se posent une à une sur la machine, puis elle clignote
      for (let i = 0; i < k; i++) { const [bx, by] = C.room.slot(i), X = bx - cx, Y = by - cy; R(c, X - 1, Y - 1, 3, 1, fl ? '#fffbe0' : '#e8443c'); R(c, X - 1, Y, 3, 1, fl ? '#fffbe0' : '#27254a'); P(c, X, Y, '#ffffff'); R(c, X - 1, Y + 1, 3, 1, '#ffffff'); } if (fl) { c.globalAlpha = 0.35; R(c, C.room.px + 87 - cx, C.room.py + 16 - cy, 16, 13, '#9fe8ff'); c.globalAlpha = 1; } }
    for (const p of parts) if (p.world) { c.globalAlpha = clamp(p.life * 2.5); R(c, p.x - cx, p.y - cy, p.s, p.s, p.col); } c.globalAlpha = 1;
    if (!room && !hideHero) { storm(c, cx, cy); weather(c, cx, cy); } if (rm === A3 && !hideHero) rainFx(c, 0.32, cx);
    if (!room) for (let i = 0; i < 14; i++) { const x = (((hash(i, 1, 90) * 360 + T * (8 + hash(i, 2, 91) * 10) - cx * 0.9) % 340) + 340) % 340 - 10, y = (((hash(i, 3, 92) * 200 + T * (5 + hash(i, 4, 93) * 6) + Math.sin(T + i) * 4 - cy * 0.9) % 200) + 200) % 200 - 10; R(c, x, y, 2, 1, '#ffd2e4'); P(c, x + 1, y + 1, '#ff9cc4'); }
  }
  function drawVille() { if (CB.full) { CB.draw(); if (fade > 0) { g.globalAlpha = clamp(fade); R(g, 0, 0, W, H, '#101a40'); g.globalAlpha = 1; } present(); return; }
    drawWorld(g, camX, camY, false);
    if (flash > 0) { g.globalAlpha = clamp(flash); R(g, 0, 0, W, H, '#ffffff'); g.globalAlpha = 1; }
    if (spot && spot.t < 0.7) { const sx = spot.n.x - camX, sy = spot.n.y - camY; box(g, sx + 3, sy - 24, 10, 13); R(g, sx + 7, sy - 21, 2, 5, '#e8483c'); R(g, sx + 7, sy - 15, 2, 2, '#e8483c'); }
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
  function update(dt) { T += dt; st += dt; tune(); if (scene === 'bourg') upBourg(dt); else if (scene === 'voyage') upVoyage(dt); else if (scene === 'retour') upRetour(dt); else upVille(dt); act = false; }
  function draw() { bars = 0; aide.style.opacity = scene === 'voyage' || scene === 'retour' || dlg || enc || CB.active ? 0 : 1; if (scene === 'bourg') drawBourg(); else if (scene === 'voyage') drawVoyage(); else if (scene === 'retour') drawRetour(); else drawVille(); }
  addEventListener('contextmenu', e => { e.preventDefault(); if (CB.active) CB.back(); else if (menu) menu = null; });   // clic droit : revenir en arrière
  C.onOrder = () => { syncFollowers(); persist(); };   // l'ordre de l'équipe a changé (écran Équipe, plaques de gauche : equipe.js)
  const M = C.M = { pause: false, persist, syncFollowers, get scene() { return scene; }, get st() { return st; }, hero, followers, wilds, npcs, buf, cv, held,
    get menu() { return menu; }, toggleMenu, combat: CB, openTeam() { if (scene !== 'ville' || intro !== 2 || dlg || enc || healFx || spot || CB.active) return false; menu = null; C.sfx('sel'); CB.open('team', () => { syncFollowers(); persist(); }); return true; }, fight(dex, shiny) { land(); intro = 2; st = 9; fade = 0; CB.start(dex, () => { enc = null; }, shiny); }, shinyNext(v) { forceShiny = v || true; },
    go(s, t = 0) { if (s === 'ville') land(); else if (s === 'bourg') restart(); else if (s === 'retour') { land(); intro = 2; st = 9; update(1 / 60); scene = 'retour'; spin = 0; parts.length = 0; } else { reset(); scene = 'voyage'; spin = 0; streamY = 0; } st = 0; while (st < t - 1e-9) update(1 / 60); draw(); },
    step(n = 1) { for (let i = 0; i < n; i++) update(1 / 60); draw(); }, tp(tx, ty) { Object.assign(hero, ent(tx, ty)); followers.forEach((f, i) => Object.assign(f, ent(tx - 1 - i, ty, { dex: f.dex, on: true, pop: 0, dir: 2 }))); intro = 2; dlg = null; st = 9; }, act() { act = true; }, say, flags: F, get spot() { return spot; }, get lit() { return lit; }, gymInit, get dlg() { return dlg; }, get intro() { return intro; }, set intro(v) { intro = v; }, duel(name) { const n = npcs.find(o => o.name === name); if (n) fight(n); return !!n; } };
  let last = performance.now(), acc = 0;
  let shown = false;
  function loop(now) { requestAnimationFrame(loop); if (M.pause) { last = now; return; } acc += Math.min(0.1, (now - last) / 1000); last = now; while (acc >= 1 / 60) { update(1 / 60); acc -= 1 / 60; } draw(); if (BR && !shown) { shown = true; BR.ready(); } }
  // dans le jeu : on arrive par le voyage, ou directement en ville quand on reprend une partie sauvegardée là-haut
  function startInGame() { aide.style.display = 'none'; if (BR.mode === 'ville' && !F.intro) { land(); parts.length = 0; } else if (BR.mode === 'ville') { land(); parts.length = 0; intro = 2; st = 9; const p = BR.state && BR.state.pos; if (p && inb(p[0], p[1]) && !solid[I(p[0], p[1])]) { Object.assign(hero, ent(p[0], p[1])); followers.forEach(f => Object.assign(f, ent(p[0], p[1], { dex: f.dex, on: true, pop: 0, dir: 0 }))); } else followers.forEach(f => { f.on = true; }); } else { reset(); scene = 'voyage'; st = 0; spin = 0; streamY = 0; } }
  const fonts = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('8px "Press Start 2P"', 'Éé'), document.fonts.load('600 20px "Barlow Condensed"', 'Éé')]) : Promise.resolve();
  Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).catch(() => { }).then(() => { wilds.forEach(w => place(w, true)); if (BR) startInGame(); else if (location.hash === '#ville' || C.startAt) land();   /* raccourcis de démo (?k6, ?toji, ?flots) : on saute le voyage depuis Bourg-Pépère */ requestAnimationFrame(loop); });
})();
