/* =====================================================================
   LES 8 BADGES DE LUMIBRISE
   Une seule liste pour le HUD, la carte de dresseur, la carte du monde
   et l'animation de remise du badge. Images : assets/badges/<id>.png
   ===================================================================== */
export const BADGES = [
  { id: 'galet', name: 'Rocaille', type: 'Roche', col: '#b07a3a', ic: '🪨', img: 'assets/badges/galet.png' },
  { id: 'ressac', name: 'Torrent', type: 'Eau', col: '#2a9bd6', ic: '🌊', img: 'assets/badges/ressac.png' },
  { id: 'foudre', name: 'Voltage', type: 'Électrik', col: '#ffd000', ic: '⚡', img: 'assets/badges/foudre.png' },
  { id: 'cassoulet', name: 'Cassoulet', type: 'Feu', col: '#e8742c', ic: '🍲', img: 'assets/badges/cassoulet.png' },
  { id: 'harmonie', name: 'Harmonie', type: 'Combat', col: '#e0a020', ic: '🥊', img: 'assets/badges/harmonie.png' },
  { id: 'givredragon', name: 'Givredragon', type: 'Dragon / Glace', col: '#6ad0ff', ic: '❄️', img: 'assets/badges/givredragon.png' },
  { id: 'mirage', name: 'Mirage', type: 'Spectre', col: '#a070ff', ic: '👻', img: 'assets/badges/mirage.png' },
  { id: 'spatial', name: 'Spatial', type: 'Plante / Acier', col: '#7a5aff', ic: '🪐', img: 'assets/badges/spatial.png' },
];
export const badgeById = id => BADGES.find(b => b.id === id);
/** petite image du badge (ou son emoji s'il n'a pas encore d'image) */
export function badgeIcon(B, cls = '') {
  if (!B.img) { const s = document.createElement('span'); s.textContent = B.ic || '🏅'; return s; }
  const im = document.createElement('img'); im.src = B.img; im.alt = 'Badge ' + B.name; im.draggable = false; if (cls) im.className = cls; return im;
}

/** la remise du badge : le badge tourne et apparaît en grand, avec des rayons de lumière */
export function badgeAward(id) {
  const B = badgeById(id); if (!B || !B.img) return Promise.resolve();
  return new Promise(res => {
    const ov = document.createElement('div'); ov.className = 'badge-award'; ov.style.setProperty('--c', B.col);
    ov.innerHTML = `<div class="ba-rays"></div><div class="ba-glow"></div><img src="${B.img}" alt=""><div class="ba-name">Badge ${B.name}</div><div class="ba-sub">Type ${B.type}</div>`;
    document.body.appendChild(ov);
    let done = false;
    const key = e => { if (['Space', 'Enter', 'KeyE', 'Escape'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); end(); } };
    const end = () => { if (done) return; done = true; window.removeEventListener('keydown', key, true); ov.classList.add('out'); setTimeout(() => { ov.remove(); res(); }, 450); };
    setTimeout(() => { if (done) return; ov.addEventListener('click', end); window.addEventListener('keydown', key, true); }, 800);   // pas de clic perdu juste après le combat
    setTimeout(end, 4200);
  });
}
// préchargées : les images sont prêtes quand le badge apparaît
if (typeof Image !== 'undefined') for (const b of BADGES) if (b.img) { const i = new Image(); i.src = b.img; }
