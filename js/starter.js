/* =====================================================================
   CHOIX DU STARTER
   Le Prof. Fougère propose les starters des 9 générations :
   1) on choisit une génération (Kanto → Paldea)
   2) trois Poké Balls sont posées sur la table : on clique pour en ouvrir une
   3) aperçu du Pokémon (type, stats, talent, petite description)
   4) on confirme (ou on repose la balle et on regarde les autres)
   Renvoie { dex, type, blurb, gen, list } ou null (« Je réfléchis encore… »).
   ===================================================================== */
import { DEX, TYPE_INFO, TALENTS } from './combat.js';
import { DEX_TALENTS } from './data/talents.js';
import { monImg, monArt } from './core.js';
import { Sound } from './audio.js';

/* toujours dans l'ordre Plante, Feu, Eau : le rival prend celui qui a l'avantage (index + 1) */
export const STARTER_GENS = [
  { gen: 1, region: 'Kanto', list: [
    { dex: 1, type: 'Plante', blurb: 'une graine sur le dos qui pousse en même temps que votre amitié' },
    { dex: 4, type: 'Feu', blurb: 'un petit lézard dont la flamme au bout de la queue trahit toutes ses émotions' },
    { dex: 7, type: 'Eau', blurb: 'une petite tortue qui rentre dans sa carapace dès qu\'on parle de devoirs' }] },
  { gen: 2, region: 'Johto', list: [
    { dex: 152, type: 'Plante', blurb: 'une feuille sur la tête qui sent bon le thé du matin' },
    { dex: 155, type: 'Feu', blurb: 'timide comme tout, mais son dos s\'enflamme quand il se fâche' },
    { dex: 158, type: 'Eau', blurb: 'un petit croco qui mord tout ce qui bouge… affectueusement' }] },
  { gen: 3, region: 'Hoenn', list: [
    { dex: 252, type: 'Plante', blurb: 'un gecko très cool qui grimpe aux murs pour réfléchir' },
    { dex: 255, type: 'Feu', blurb: 'un poussin tout chaud, parfait pour les nuits d\'hiver' },
    { dex: 258, type: 'Eau', blurb: 'sa nageoire sur la tête sent venir la pluie avant la météo' }] },
  { gen: 4, region: 'Sinnoh', list: [
    { dex: 387, type: 'Plante', blurb: 'une petite tortue qui fait la photosynthèse en faisant la sieste' },
    { dex: 390, type: 'Feu', blurb: 'un singe farceur avec une flamme sur le derrière. Oui, là' },
    { dex: 393, type: 'Eau', blurb: 'un pingouin très fier qui refuse qu\'on l\'aide à se relever' }] },
  { gen: 5, region: 'Unys', list: [
    { dex: 495, type: 'Plante', blurb: 'un serpent élégant qui vous regarde de haut. Même quand il est plus petit' },
    { dex: 498, type: 'Feu', blurb: 'un petit cochon qui crache du feu quand il a faim, donc souvent' },
    { dex: 501, type: 'Eau', blurb: 'une loutre qui se bat avec le coquillage posé sur son ventre' }] },
  { gen: 6, region: 'Kalos', list: [
    { dex: 650, type: 'Plante', blurb: 'un hérisson curieux dont les piquants deviennent durs comme du bois' },
    { dex: 653, type: 'Feu', blurb: 'un petit renard qui grignote des brindilles pour garder sa flamme' },
    { dex: 656, type: 'Eau', blurb: 'une grenouille agile protégée par une mousse de bulles' }] },
  { gen: 7, region: 'Alola', list: [
    { dex: 722, type: 'Plante', blurb: 'un hibou qui tourne la tête à 180° pour ne rien rater' },
    { dex: 725, type: 'Feu', blurb: 'un chat de feu très indépendant, qui crache des boules de poils enflammées' },
    { dex: 728, type: 'Eau', blurb: 'une otarie joueuse qui fait des ballons d\'eau' }] },
  { gen: 8, region: 'Galar', list: [
    { dex: 810, type: 'Plante', blurb: 'un singe qui tape le rythme sur tout ce qu\'il trouve avec sa baguette' },
    { dex: 813, type: 'Feu', blurb: 'un lapin infatigable qui court plus vite que son ombre' },
    { dex: 816, type: 'Eau', blurb: 'un petit lézard timide qui pleure… et devient invisible' }] },
  { gen: 9, region: 'Paldea', list: [
    { dex: 906, type: 'Plante', blurb: 'un chaton Plante un peu snob, qui adore les câlins… mais seulement quand c\'est lui qui décide' },
    { dex: 909, type: 'Feu', blurb: 'un crocodile de Feu très calme, qui chantonne quand il digère' },
    { dex: 912, type: 'Eau', blurb: 'un caneton Eau coquet, obsédé par sa coiffure' }] },
];

const CSS = `
#starterPick .ov-card{width:min(900px,calc(100vw - 32px));padding:22px 26px 26px}
#starterPick .sp-kick{font-size:15px;font-weight:800;color:#ffd84a;letter-spacing:2px;text-transform:uppercase}
#starterPick .sp-q{font-size:clamp(24px,2.6vw,34px);font-weight:800;margin:4px 0 14px}
#starterPick .sp-gens{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}
#starterPick .sp-gen{display:flex;flex-direction:column;align-items:center;gap:4px;padding:10px 8px 12px;border-radius:14px;border:2px solid #56616b;background:linear-gradient(#2a3440,#1d252e);color:#fff;font-family:var(--bf);cursor:pointer;transition:transform .15s,border-color .15s,box-shadow .15s}
#starterPick .sp-gen:hover,#starterPick .sp-gen:focus-visible{transform:translateY(-3px);border-color:#ffd84a;box-shadow:0 0 18px rgba(255,216,74,.35);outline:none}
#starterPick .sp-gen b{font-size:21px}#starterPick .sp-gen small{font-size:15px;color:#c9d2d9}
#starterPick .sp-gen .sp-minis{display:flex;gap:2px}#starterPick .sp-gen .sp-minis img{width:46px;height:46px;object-fit:contain}
#starterPick .sp-table{position:relative;display:flex;justify-content:center;gap:clamp(18px,5vw,64px);padding:34px 10px 30px;margin:4px 0 10px;border-radius:18px;background:radial-gradient(ellipse at 50% 40%,#6b4b2e,#3e2a18);box-shadow:inset 0 6px 20px rgba(0,0,0,.45)}
#starterPick .sp-ball{--c:#888;position:relative;width:110px;height:150px;background:none;border:0;cursor:pointer;padding:0;font-family:var(--bf);color:#fff}
#starterPick .sp-ball .pb{position:absolute;left:15px;top:10px;width:80px;height:80px;border-radius:50%;background:linear-gradient(#e8302a 0 46%,#222 46% 54%,#f4f4f4 54%);box-shadow:inset -8px -10px 0 rgba(0,0,0,.18),0 10px 14px rgba(0,0,0,.45);transition:transform .2s}
#starterPick .sp-ball .pb:after{content:'';position:absolute;left:29px;top:29px;width:16px;height:16px;border-radius:50%;background:#fff;border:5px solid #222}
#starterPick .sp-ball:hover .pb,#starterPick .sp-ball:focus-visible .pb{animation:spWob .6s ease-in-out infinite}
#starterPick .sp-ball:focus-visible{outline:none}
#starterPick .sp-ball .tag{position:absolute;left:0;right:0;bottom:4px;font-size:16px;font-weight:800;padding:3px 0;border-radius:10px;background:color-mix(in srgb,var(--c) 75%,#000);box-shadow:0 0 0 2px rgba(255,255,255,.25)}
#starterPick .sp-ball.open .pb{animation:spOpen .45s ease-out forwards}
@keyframes spWob{0%,100%{transform:rotate(0)}25%{transform:rotate(-12deg)}75%{transform:rotate(12deg)}}
@keyframes spOpen{0%{transform:scale(1)}40%{transform:scale(1.15) rotate(-8deg)}100%{transform:scale(0);opacity:0}}
#starterPick .sp-prev{display:grid;grid-template-columns:220px 1fr;gap:18px;align-items:center;text-align:left;animation:fade .3s}
#starterPick .sp-art{width:220px;height:220px;object-fit:contain;filter:drop-shadow(0 10px 16px rgba(0,0,0,.55));animation:spPop .5s cubic-bezier(.3,1.6,.5,1)}
@keyframes spPop{0%{transform:scale(.2);opacity:0}100%{transform:scale(1);opacity:1}}
#starterPick .sp-name{font-size:34px;font-weight:800}
#starterPick .sp-types{display:flex;gap:8px;margin:4px 0 8px}
#starterPick .sp-types span{padding:3px 12px;border-radius:999px;font-size:16px;font-weight:800;text-shadow:0 1px 2px rgba(0,0,0,.5)}
#starterPick .sp-blurb{font-family:'Fredoka',sans-serif;font-size:18px;color:#e3e9ee;margin-bottom:8px}
#starterPick .sp-stats{display:grid;grid-template-columns:auto 38px 1fr;gap:3px 10px;align-items:center;font-size:15px}
#starterPick .sp-stats i{display:block;height:10px;border-radius:6px;background:linear-gradient(90deg,#ffd84a,#ff8a3a)}
#starterPick .sp-tal{font-size:15px;color:#c9d2d9;margin-top:6px}
#starterPick .sp-btns{display:flex;justify-content:center;flex-wrap:wrap;gap:12px;margin-top:16px}
#starterPick .sp-btns .btn{font-family:var(--bf);font-size:20px}
@media (max-width:640px){#starterPick .sp-gens{grid-template-columns:repeat(2,1fr)}#starterPick .sp-prev{grid-template-columns:1fr;text-align:center}#starterPick .sp-art{width:160px;height:160px;margin:auto}#starterPick .sp-types{justify-content:center}}
`;

const STAT_LBL = [['pv', 'PV'], ['atk', 'Attaque'], ['def', 'Défense'], ['spa', 'Atq. Spé.'], ['spd', 'Déf. Spé.'], ['spe', 'Vitesse']];
const esc = s => String(s).replace(/[<>&"]/g, c => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]));
let box = null;
function ensureBox() {
  if (box) return box;
  const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
  box = document.createElement('div'); box.id = 'starterPick'; box.className = 'ov hidden';
  box.innerHTML = '<div class="ov-card" role="dialog" aria-modal="true" aria-label="Choix du starter"></div>';
  document.body.appendChild(box);
  return box;
}
const typeChip = t => { const [c, ic] = TYPE_INFO[t] || ['#888', '']; return `<span style="background:${c}">${ic} ${esc(t)}</span>`; };

/** ouvre l'écran ; startGen : la génération à afficher directement (après un « Non, attends ») */
export function chooseStarter(startGen = 0) {
  const ov = ensureBox(), card = ov.firstElementChild;
  return new Promise(resolve => {
    let gen = null, view = 'gens';
    const focusFirst = () => { const b = card.querySelector('[data-focus]') || card.querySelector('button'); b && b.focus({ preventScroll: true }); };
    const done = v => { window.removeEventListener('keydown', onKey, true); ov.classList.add('hidden'); card.innerHTML = ''; resolve(v); };
    const click = () => { Sound.sfx && Sound.sfx('click', 0.3, 0.05); };
    const showGens = () => {
      view = 'gens'; gen = null;
      card.innerHTML = `<div class="sp-kick">Prof. Fougère</div><div class="sp-q">De quelle génération veux-tu ton premier Pokémon ?</div>
        <div class="sp-gens">${STARTER_GENS.map((g, i) => `<button class="sp-gen" data-g="${i}"${i === 0 ? ' data-focus' : ''}><b>Génération ${g.gen}</b><small>${g.region}</small><span class="sp-minis">${g.list.map(s => `<img src="${monImg(s.dex, false)}" alt="">`).join('')}</span></button>`).join('')}</div>
        <div class="sp-btns"><button class="btn" data-act="later">Je réfléchis encore…</button></div>`;
      card.querySelectorAll('.sp-gen').forEach(b => b.onclick = () => { click(); showTable(STARTER_GENS[+b.dataset.g]); });
      card.querySelector('[data-act=later]').onclick = () => { click(); done(null); };
      focusFirst();
    };
    const showTable = g => {
      view = 'table'; gen = g;
      card.innerHTML = `<div class="sp-kick">Génération ${g.gen} · ${g.region}</div><div class="sp-q">Trois Poké Balls sont posées sur la table. Laquelle ouvres-tu ?</div>
        <div class="sp-table">${g.list.map((s, i) => `<button class="sp-ball" data-i="${i}" style="--c:${(TYPE_INFO[s.type] || ['#888'])[0]}" aria-label="Poké Ball ${s.type}"${i === 0 ? ' data-focus' : ''}><span class="pb"></span><span class="tag">${(TYPE_INFO[s.type] || ['', ''])[1]} ${s.type}</span></button>`).join('')}</div>
        <div class="sp-btns"><button class="btn" data-act="back">← Changer de génération</button></div>`;
      card.querySelectorAll('.sp-ball').forEach(b => b.onclick = async () => {
        if (b.classList.contains('open')) return;
        b.classList.add('open'); Sound.sfx && Sound.sfx('pop', 0.6); await new Promise(r => setTimeout(r, 420));
        if (view === 'table' && gen === g) showPreview(g, g.list[+b.dataset.i]);
      });
      card.querySelector('[data-act=back]').onclick = () => { click(); showGens(); };
      focusFirst();
    };
    const showPreview = (g, s) => {
      view = 'preview'; const d = DEX[s.dex]; const tl = DEX_TALENTS[s.dex];
      const tal = tl && tl.n && tl.n[0] && TALENTS[tl.n[0]] ? TALENTS[tl.n[0]] : null;
      card.innerHTML = `<div class="sp-kick">Génération ${g.gen} · ${g.region}</div>
        <div class="sp-prev"><img class="sp-art" src="${monArt(s.dex, false)}" alt="${esc(d.name)}" onerror="this.src='${monImg(s.dex, false)}'">
        <div><div class="sp-name">${esc(d.name)}</div><div class="sp-types">${d.types.map(typeChip).join('')}</div>
        <div class="sp-blurb">${esc(d.name)}, ${esc(s.blurb)}.</div>
        <div class="sp-stats">${STAT_LBL.map(([k, l]) => `<span>${l}</span><b>${d.stats[k]}</b><i style="width:${Math.min(100, d.stats[k] / 1.3).toFixed(0)}%"></i>`).join('')}</div>
        ${tal ? `<div class="sp-tal">Talent : <b>${esc(tal.name)}</b> — ${esc(tal.desc || '')}</div>` : ''}</div></div>
        <div class="sp-btns"><button class="btn" data-act="pick" data-focus>✔ Choisir ${esc(d.name)} !</button><button class="btn" data-act="other">↺ Reposer la Poké Ball</button><button class="btn" data-act="back">← Autre génération</button></div>`;
      try { Sound.cry && Sound.cry(s.dex); } catch (e) { /* pas de cri : tant pis */ }
      card.querySelector('[data-act=pick]').onclick = () => { click(); done({ ...s, gen: g.gen, list: g.list }); };
      card.querySelector('[data-act=other]').onclick = () => { click(); showTable(g); };
      card.querySelector('[data-act=back]').onclick = () => { click(); showGens(); };
      focusFirst();
    };
    /* clavier : flèches pour se déplacer, Entrée/Espace pour valider, Échap pour revenir en arrière ; le jeu ne reçoit rien */
    const onKey = e => {
      e.stopImmediatePropagation();
      if (e.type !== 'keydown') return;
      const btns = [...card.querySelectorAll('button')];
      if (e.code === 'Escape') { e.preventDefault(); if (view === 'preview') showTable(gen); else if (view === 'table') showGens(); else done(null); return; }
      if (['ArrowRight', 'ArrowDown', 'ArrowLeft', 'ArrowUp'].includes(e.code)) {
        e.preventDefault(); const i = btns.indexOf(document.activeElement); const dir = e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : -1;
        const step = view === 'gens' && (e.code === 'ArrowDown' || e.code === 'ArrowUp') ? 3 : 1;
        const n = i < 0 ? 0 : Math.max(0, Math.min(btns.length - 1, i + dir * step)); btns[n] && btns[n].focus(); return;
      }
      if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyE') { e.preventDefault(); if (btns.includes(document.activeElement)) document.activeElement.click(); else focusFirst(); }
    };
    window.addEventListener('keydown', onKey, true);
    ov.classList.remove('hidden');
    const g0 = STARTER_GENS.find(g => g.gen === startGen);
    if (g0) showTable(g0); else showGens();
  });
}
