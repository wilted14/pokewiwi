/* =====================================================================
   CADRES « LIQUIDES » PAR TYPE (planches de Wiwi, dossier « encadrer hud »)
   Les cadres découpés sont dans assets/hud :
     plate_<type>.png  → plaque de nom (nom, niveau, sexe, PV)
     menu_<type>.png   → menu ATTAQUE / POKÉMON / SAC / FUITE
     atk_<type>.png    → panneau des 4 attaques
   Ce module crée les variables CSS de chaque type et les petites particules animées.
   ===================================================================== */
export const TSLUG = { Eau: 'eau', Feu: 'feu', Plante: 'plante', 'Électrik': 'electrik', Glace: 'glace', Dragon: 'dragon', Spectre: 'spectre', 'Ténèbres': 'tenebres', Psy: 'psy', Sol: 'sol', Vol: 'vol', Insecte: 'insecte', Poison: 'poison', Acier: 'acier', Combat: 'combat', 'Fée': 'fee', Normal: 'normal', Roche: 'roche' };
export const TICON = { eau: '💧', feu: '🔥', plante: '🍃', electrik: '⚡', glace: '❄️', dragon: '🐉', spectre: '👻', tenebres: '🌑', psy: '🌀', sol: '⛰️', vol: '🪶', insecte: '🐛', poison: '☠️', acier: '⚙️', combat: '🥊', fee: '✨', normal: '⚪', roche: '🪨' };
export const TNAME = { eau: 'EAU', feu: 'FEU', plante: 'PLANTE', electrik: 'ÉLECTRIK', glace: 'GLACE', dragon: 'DRAGON', spectre: 'SPECTRE', tenebres: 'TÉNÈBRES', psy: 'PSY', sol: 'SOL', vol: 'VOL', insecte: 'INSECTE', poison: 'POISON', acier: 'ACIER', combat: 'COMBAT', fee: 'FÉE', normal: 'NORMAL', roche: 'ROCHE' };
/* couleur « bouton » de chaque type (pour les boutons d'attaque) : [haut, bas, bord] */
export const TBTN = {
  eau: ['#5ab6ec', '#2a78c0', '#9fdcff'], feu: ['#f0743a', '#c0391a', '#ffc08a'], plante: ['#5cc25a', '#2e8a34', '#a8f0a0'], electrik: ['#f2cf4a', '#c99a14', '#fff2a0'],
  glace: ['#9fe0ee', '#5aa9c4', '#e6fbff'], dragon: ['#6a5ae0', '#3a2ca8', '#b8aaff'], spectre: ['#8a6ac8', '#54408e', '#cdb8f5'], tenebres: ['#4a4a5e', '#22222e', '#9a9ab0'],
  psy: ['#f0709a', '#c2386a', '#ffc0d4'], sol: ['#c48a4a', '#8a5a2a', '#ecc08a'], vol: ['#86b0ec', '#4a7ac8', '#d0e4ff'], insecte: ['#9ccc3a', '#6a9a1a', '#d8f590'],
  poison: ['#a65ad0', '#6e2e9a', '#e0b0ff'], acier: ['#b8c2cc', '#7a8692', '#f0f4f8'], combat: ['#e8702a', '#b0400e', '#ffb880'], fee: ['#f4a0d2', '#d06aa8', '#ffe0f2'],
  normal: ['#bfc2c4', '#8a8e92', '#eef0f2'], roche: ['#b89a6a', '#7e6440', '#e8d4a8'],
};
export const slug = t => TSLUG[t] || 'normal';
let loaded = null;
/** crée les variables CSS : images des cadres et couleurs de l'intérieur (pour cacher le texte d'origine) */
export function loadFrames() {
  if (loaded) return loaded;
  loaded = fetch('assets/hud/cadres.json').then(r => r.json()).then(meta => {
    let css = ''; const U = f => new URL('assets/hud/' + f, location.href).href;   // adresse absolue (sinon résolue depuis css/)
    for (const t of Object.values(TSLUG)) {
      const p = meta['plate_' + t] || meta.plate_normal, a = meta['atk_' + t] ? 'atk_' + t : 'menu_' + t, A = meta[a] || {};
      const b = TBTN[t];
      css += `[data-t="${t}"]{--np:url("${U(`plate_${t}.png`)}");--mn:url("${U(`menu_${t}.png`)}");--atk:url("${U(`${a}.png`)}");--c1:${p.c1};--c2:${p.c2};--a1:${A.c1 || p.c1};--a2:${A.c2 || p.c2};--b1:${b[0]};--b2:${b[1]};--b3:${b[2]}}\n`;
      if (!meta['atk_' + t]) css += `.atkf[data-t="${t}"]{--atkmenu:1}\n`;
      const P = meta['profil_' + t]; if (P) css += `.pf[data-t="${t}"]{--pf:url("${U(`profil_${t}.png`)}");--p1:${P.c1};--p2:${P.c2};--p3:${P.c3};--m1:${P.m1};--m2:${P.m2}}\n`;
    }
    const st = document.createElement('style'); st.id = 'hudTypesCss'; st.textContent = css; document.head.appendChild(st);
    return meta;
  }).catch(e => { console.warn('Cadres du HUD introuvables', e); return {}; });
  return loaded;
}
/** ajoute (une seule fois) les particules animées propres au type */
export function withFx(el, n = 7) {
  if (el.querySelector(':scope > .fx')) return el;
  const fx = document.createElement('span'); fx.className = 'fx';
  for (let i = 0; i < n; i++) { const p = document.createElement('i'); p.style.setProperty('--i', i); p.style.setProperty('--r', (Math.sin(i * 12.9898) * 43758.5453 % 1 + 1) % 1); fx.appendChild(p); }
  el.appendChild(fx); return el;
}
/** pastilles de type (comme sur la planche : icône + nom) */
export function typePills(types) { return (types || []).map(t => { const s = slug(t); return `<span class="tpill" data-t="${s}">${TICON[s]} ${TNAME[s]}</span>`; }).join(''); }
/** plaque de nom complète (HTML) pour un Pokémon */
export function plateHTML(m, max, opts = {}) {
  const s = slug((m.types || [])[0]), r = Math.max(0, m.hp) / Math.max(1, max), cls = r > 0.5 ? '' : r > 0.2 ? 'mid' : 'low';
  const g = m.gender === 'M' ? '<b class="np-g m">♂</b>' : m.gender === 'F' ? '<b class="np-g f">♀</b>' : '';
  return `<div class="np${opts.ko ? ' ko' : ''}${opts.lead ? ' lead' : ''}" data-t="${s}"><div class="np-cover"></div>
    <span class="np-name">${String(m.name || '').toUpperCase()}</span><span class="np-lv">Niv.${m.level}</span>${g}
    <span class="np-hpnum">${Math.max(0, m.hp)}/${max}</span><span class="np-bar"><i class="${cls}" style="width:${r * 100}%"></i></span>
    ${opts.img ? `<img class="np-img" src="${opts.img}" alt="">` : ''}${opts.status ? `<span class="np-st st-${opts.status}">${opts.status}</span>` : ''}</div>`;
}
