/* =====================================================================
   L'ÉQUIPE À GAUCHE DE L'ÉCRAN, comme dans le monde 3D
   Les cadres par type dessinés par Wiwi pour les Îles (cadres/<type>.png), nettoyés de leur
   texte d'exemple par outils/cadres-iles/nettoyer.js : le jeu y écrit le nom, le niveau, le type
   et les PV. Un clic sur un cadre ouvre l'écran Équipe ; on attrape un cadre à la souris et on le
   glisse plus haut ou plus bas pour changer l'ordre (le premier part au combat).
   ===================================================================== */
(function () {
  const C = window.C; if (!C || !C.M) return;
  const M = C.M, CB = M.combat, team = C.team;
  const TSLUG = { Eau: 'eau', Feu: 'feu', Plante: 'plante', 'Électrik': 'electrik', Glace: 'glace', Dragon: 'dragon', Spectre: 'spectre', 'Ténèbres': 'tenebres', Psy: 'psy', Sol: 'sol', Vol: 'vol', Insecte: 'insecte', Poison: 'poison', Acier: 'acier', Combat: 'combat', 'Fée': 'fee', Normal: 'normal', Roche: 'roche' };
  const slug = t => TSLUG[t] || 'normal';

  // couleurs relevées sur chaque dessin : [contour, étiquette haut, étiquette bas, lettres du type]
  const COUL = { feu: ['#3b0d06', '#6a230d', '#631c0c', '#ffbe55'], normal: ['#262621', '#474740', '#41403a', '#e8e6da'], plante: ['#0e2912', '#1f4d23', '#1a4620', '#b5f58c'], eau: ['#0a1c3d', '#183a6a', '#133364', '#9ce4ff'], electrik: ['#2e2b07', '#504b0e', '#4a460d', '#fff570'], glace: ['#0f323d', '#255a68', '#1e5362', '#d9fbff'], poison: ['#270b33', '#491d5c', '#431855', '#eb9eff'], combat: ['#360c0a', '#601c16', '#591813', '#ff9e8a'], sol: ['#36230c', '#5e411c', '#573b18', '#ffd88a'], vol: ['#1b223b', '#364267', '#303b60', '#d6e3ff'], insecte: ['#212c09', '#405314', '#3a4b11', '#dcff7a'], psy: ['#330e2b', '#581f4c', '#511c45', '#ffa8ec'], roche: ['#292217', '#4b402e', '#453a29', '#e6d5b8'], spectre: ['#19102b', '#32234f', '#2d1f48', '#c9a8ff'], tenebres: ['#110e12', '#252028', '#211c23', '#b8a6c4'], dragon: ['#130f3b', '#292266', '#241e5f', '#b8b0ff'], acier: ['#21272e', '#414a54', '#3b434d', '#e6eff7'], fee: ['#3b1229', '#662a4d', '#602346', '#ffc4e6'] };
  let tcss = '';
  for (const [t, c] of Object.entries(COUL)) tcss += `#equipe [data-t="${t}"]{background-image:url("cadres/${t}.png");--o:${c[0]};--g1:${c[1]};--g2:${c[2]};--tt:${c[3]}}\n`;

  // les cotes sont celles du dessin (936 × 216 pixels) : 1 unité = var(--u)
  const st = document.createElement('style');
  st.textContent = tcss + `
#equipe{position:fixed;left:calc(var(--eqw) * 0.27 + 10px);top:50%;transform:translateY(-50%);z-index:5;display:flex;flex-direction:column;gap:calc(var(--eqw) * 0.012);--eqw:min(250px,calc((100vh - 60px) / 1.6),32vw);--u:calc(var(--eqw) / 936)}
#equipe.cache{display:none}
#equipe .eq-slot{position:relative;cursor:grab;touch-action:none;user-select:none;transition:transform .15s}
#equipe .eq-slot:hover{transform:translateX(6px) scale(1.02)}
#equipe .eq-pl{position:relative;width:calc(var(--u) * 936);height:calc(var(--u) * 216);background-position:center;background-size:100% 100%;background-repeat:no-repeat;font-family:Consolas,'DejaVu Sans Mono',Menlo,monospace;line-height:1;white-space:nowrap;color:#fff}
#equipe .eq-pl span{position:absolute}
#equipe .eq-nom,#equipe .eq-pv,#equipe .eq-niv{text-shadow:calc(var(--u) * 5) calc(var(--u) * 5) 0 var(--o)}
#equipe .eq-nom{left:calc(var(--u) * 70);top:calc(var(--u) * 35.6);font-size:calc(var(--u) * 80)}
#equipe .eq-niv{right:calc(var(--u) * 281);top:calc(var(--u) * 50.4);font-size:calc(var(--u) * 60);color:#f8fafc}
#equipe .eq-tag{left:calc(var(--u) * 672);top:calc(var(--u) * 45);width:calc(var(--u) * 161);height:calc(var(--u) * 51);border-radius:calc(var(--u) * 12);background:linear-gradient(var(--g1),var(--g2));color:var(--tt);display:flex;align-items:center;justify-content:center;font-size:calc(var(--u) * 42);letter-spacing:.03em}
#equipe .eq-tag b{font-weight:400}
#equipe .eq-pv{left:calc(var(--u) * 70);top:calc(var(--u) * 109);font-size:calc(var(--u) * 75)}
#equipe .eq-bar{left:calc(var(--u) * 297);top:calc(var(--u) * 123);width:calc(var(--u) * 528);height:calc(var(--u) * 30)}
#equipe .eq-bar i{display:block;height:100%;border-radius:calc(var(--u) * 3);--b:#22c55e;--l:#77e8a0;--d:#199547;background:linear-gradient(var(--b) 0 10%,var(--l) 10% 40%,var(--b) 40% 70%,var(--d) 70% 90%,var(--b) 90%)}
#equipe .eq-bar i.mid{--b:#eab308;--l:#fde68a;--d:#ca8a04}
#equipe .eq-bar i.low{--b:#ef4444;--l:#fca5a5;--d:#b91c1c}
#equipe .eq-pic{position:absolute;left:calc(var(--eqw) * -0.27);top:50%;width:calc(var(--eqw) * 0.26);transform:translateY(-55%);image-rendering:pixelated;cursor:pointer;transition:transform .12s}
#equipe .eq-pic:hover{transform:translateY(-55%) scale(1.15)}
#equipe .eq-pic.suit{filter:drop-shadow(0 0 3px #fff) drop-shadow(0 0 2px #fff)}
#equipe .eq-slot.ko .eq-pic.suit{filter:grayscale(1) brightness(.7) drop-shadow(0 0 3px #fff)}
#equipe .eq-slot.lead .eq-pl{filter:drop-shadow(0 0 calc(var(--u) * 16) rgba(255,255,255,.75))}
#equipe .eq-slot.ko .eq-pl,#equipe .eq-slot.ko .eq-pic{filter:grayscale(1) brightness(.7)}
#equipe .eq-star{position:absolute;left:calc(var(--eqw) * -0.27);top:0;font:800 calc(var(--eqw) / 11) 'Barlow Condensed',sans-serif;color:#ffd84a;text-shadow:0 1px 0 #000,0 0 4px rgba(0,0,0,.8);pointer-events:none}
#equipe .eq-star.sup{color:#ff3b4a}
body.eq-sorting,body.eq-sorting .eq-slot{cursor:grabbing!important}
body.eq-sorting #equipe .eq-slot{transition:transform .18s cubic-bezier(.3,1.4,.5,1)}
#equipe .eq-slot.eq-drag{transition:none!important;z-index:6;filter:drop-shadow(0 10px 14px rgba(0,0,0,.45)) brightness(1.08)}
#eqMsg{position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:7;padding:6px 14px;border-radius:10px;background:rgba(16,22,34,.85);color:#fff;font:700 17px 'Barlow Condensed',sans-serif;opacity:0;transition:opacity .3s;pointer-events:none}
#eqMsg.on{opacity:1}`;
  document.head.appendChild(st);

  const box = document.createElement('div'); box.id = 'equipe'; box.className = 'cache'; document.body.appendChild(box);
  const msg = document.createElement('div'); msg.id = 'eqMsg'; document.body.appendChild(msg); let msgT = 0;
  const say = t => { msg.textContent = t; msg.classList.add('on'); clearTimeout(msgT); msgT = setTimeout(() => msg.classList.remove('on'), 1800); };
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  // un texte trop long rétrécit pour tenir à sa place (noms longs, « 353/353 », « ÉLECTRIK »)
  const tient = (el, maxPx) => { const w = el.getBoundingClientRect().width; if (w > maxPx && w > 0) el.style.fontSize = parseFloat(getComputedStyle(el).fontSize) * maxPx / w + 'px'; };

  // l'image du Pokémon : celle du combat (le super chromatique est une image recolorée par le code)
  const supUrl = {};
  const picOf = m => { const im = CB.sprite(m.dex, false, m.shiny === 2 ? 2 : !!m.shiny); if (m.shiny !== 2) return im.src || ''; if (supUrl[m.dex]) return supUrl[m.dex]; if (!im.width) return null; try { return supUrl[m.dex] = im.toDataURL(); } catch (e) { return null; } };

  let key = '', drag = null, justDragged = false;
  function render() {
    const show = M.scene === 'ville' && M.intro === 2 && !CB.active && team.length > 0;
    box.classList.toggle('cache', !show); if (!show || drag) return;
    const pics = team.map(picOf), k = team.map((m, i) => [m.dex, m.shiny, m.lv, m.hp, m.max, m.name, pics[i] ? 1 : 0].join(':')).join('|') + '|' + innerHeight + '|' + team.indexOf(C.follow);
    if (k === key) return; key = k; box.innerHTML = '';
    team.forEach((m, i) => {
      const r = Math.max(0, m.hp) / Math.max(1, m.max), cls = r > 0.5 ? '' : r > 0.2 ? 'mid' : 'low', ko = m.hp <= 0, t = m.types[0];
      const w = document.createElement('div'); w.className = 'eq-slot' + (ko ? ' ko' : '') + (i === 0 ? ' lead' : '');
      w.innerHTML = `<div class="eq-pl" data-t="${slug(t)}"><span class="eq-nom">${esc(m.name.toUpperCase())}</span><span class="eq-niv">Niv.${m.lv}</span><span class="eq-tag"><b>${esc(t.toUpperCase())}</b></span>
        <span class="eq-pv">${Math.max(0, m.hp)}/${m.max}</span><span class="eq-bar"><i class="${cls}" style="width:${r * 100}%"></i></span></div>
        ${pics[i] ? `<img class="eq-pic${C.follow === m ? ' suit' : ''}" src="${pics[i]}" alt="" draggable="false" title="${C.follow === m ? 'Clic : il rentre dans sa Ball' : 'Clic : il te suit'}">` : ''}${m.shiny ? `<b class="eq-star${m.shiny === 2 ? ' sup' : ''}">★</b>` : ''}`;
      w.title = m.name + ' · Niv. ' + m.lv + ' · ' + m.types.join(' / ') + '\n(clic : ton équipe · glisse pour changer l\'ordre)';
      w.addEventListener('pointerdown', e => { if (e.button !== 0) return; e.preventDefault(); drag = { w, i, to: i, x0: e.clientX, y0: e.clientY, on: false }; });
      w.addEventListener('click', e => { if (justDragged) return;
        if (e.target.classList.contains('eq-pic')) {   // clic sur l'image du Pokémon : il sort de sa Ball et te suit (ou il y rentre)
          if (CB.active || M.scene !== 'ville') return; const suit = C.follow !== m; C.follow = suit ? m : null; C.sfx && C.sfx(suit ? 'pop' : 'door'); say(suit ? m.name + ' te suit !' : m.name + ' rentre dans sa Ball.'); M.syncFollowers(); M.persist(); key = ''; render(); return; }
        M.openTeam(); });
      box.appendChild(w);
      const q = s => w.querySelector(s), u = q('.eq-pl').getBoundingClientRect().width / 936;
      tient(q('.eq-nom'), q('.eq-niv').getBoundingClientRect().left - q('.eq-nom').getBoundingClientRect().left - 34 * u);
      tient(q('.eq-pv'), 212 * u); tient(q('.eq-tag b'), 143 * u);
    });
  }
  addEventListener('pointermove', e => {
    const d = drag; if (!d) return;
    if (!d.on) { if (Math.hypot(e.clientX - d.x0, e.clientY - d.y0) < 6 || team.length < 2) return; d.on = true; d.slots = [...box.children]; d.rects = d.slots.map(s => s.getBoundingClientRect()); d.step = d.rects.length > 1 ? d.rects[1].top - d.rects[0].top : d.rects[0].height; d.w.classList.add('eq-drag'); document.body.classList.add('eq-sorting'); C.sfx && C.sfx('sel'); }
    e.preventDefault();
    const dy = e.clientY - d.y0, r = d.rects[d.i], cy = r.top + r.height / 2 + dy; let to = 0;
    d.rects.forEach((q, k) => { if (k !== d.i && q.top + q.height / 2 < cy) to++; });
    if (to !== d.to) { d.to = to; C.sfx && C.sfx('tick'); }
    d.slots.forEach((s, k) => { if (k === d.i) { s.style.transform = `translate(${Math.max(-10, Math.min(30, e.clientX - d.x0))}px, ${dy}px) scale(1.06) rotate(-2deg)`; return; } const off = k > d.i && k <= to ? -d.step : k < d.i && k >= to ? d.step : 0; s.style.transform = off ? `translateY(${off}px)` : ''; });
  }, { passive: false });
  addEventListener('pointerup', () => {
    const d = drag; drag = null; if (!d || !d.on) return;
    justDragged = true; setTimeout(() => { justDragged = false; }, 0);
    document.body.classList.remove('eq-sorting'); d.w.classList.remove('eq-drag'); d.slots.forEach(s => { s.style.transform = ''; });
    if (d.to !== d.i && !CB.active) { const [m] = team.splice(d.i, 1); team.splice(d.to, 0, m); C.sfx && C.sfx('pop'); say(d.to === 0 ? '★ ' + m.name + ' passe en tête de l\'équipe !' : m.name + ' passe à la place ' + (d.to + 1) + '.'); if (C.onOrder) C.onOrder(); }
    key = ''; render();
  });
  setInterval(render, 200); render();
})();
