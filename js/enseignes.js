/* =====================================================================
   ENSEIGNES — un seul gabarit pour tous les panneaux du jeu
   · lettres capitales, police géométrique épaisse
   · taille ajustée automatiquement à la largeur (rien ne déborde)
   · contour sombre + léger biseau (lisible sur pierre, bois ou métal)
   · cadre biseauté, texte centré sur le point d'ancrage
   ===================================================================== */
import { THREE, canvasTex, G } from './core.js';

const FONT = '"Barlow Condensed", "Arial Black", "Arial Narrow", sans-serif';
export async function loadSignFont() {
  const list = [`900 80px ${FONT}`, `700 40px ${FONT}`, ...Object.values(STYLES).map(st => `${st.weight || 400} 80px "${st.font}"`)];
  try { await Promise.race([Promise.all(list.map(f => document.fonts.load(f).catch(() => { }))), new Promise(r => setTimeout(r, 4000))]); } catch (e) { }
}

/* =====================================================================
   ENSEIGNES « BRILLANTES » : une typographie par type de bâtiment
   (inspirées de la carte de dresseur : dégradés métalliques, holo, paillettes)
   ===================================================================== */
export const STYLES = {
  arene:      { font: 'Cinzel Decorative', weight: 900, bg: ['#3d2a17', '#1c120a'], ink: ['#fffbe6', '#ffe08a', '#e0a533', '#9a6512', '#ffe9a8'], stroke: '#2a1806', frame: '#d9a93a', glint: '#fff6c8', sub: '#f6d77a', deco: 'gems' },
  arene_eau:  { font: 'Cinzel Decorative', weight: 900, bg: ['#0e3a5e', '#071a2c'], ink: ['#ffffff', '#d8f4ff', '#6cc4f0', '#1d7fc0', '#e8fbff'], stroke: '#051624', frame: '#9fd8f5', glint: '#e8fbff', sub: '#bfe9ff', deco: 'bubbles' },
  arene_feu:  { font: 'Lilita One', weight: 400, bg: ['#8a2410', '#3d0f08'], ink: ['#fffbe6', '#ffe08a', '#ffb040', '#e05a10', '#fff0c0'], stroke: '#2a0a04', frame: '#ffb040', glint: '#fff6c8', sub: '#ffd9a0', deco: 'gems' },
  arene_elec: { font: 'Orbitron', weight: 900, bg: ['#24242e', '#0e0e14'], ink: ['#fffbe0', '#fff07a', '#ffd000', '#ff9a00', '#fff7b0'], stroke: '#151005', frame: '#ffd000', glint: '#ffffff', sub: '#ffe680', deco: 'bolts' },
  centre:     { font: 'Luckiest Guy', weight: 400, bg: ['#ff7b7b', '#d72a24'], ink: ['#ffffff', '#ffffff', '#ffe3ea', '#ffc2d1', '#ffffff'], stroke: '#7a0a10', frame: '#ffffff', glint: '#ffffff', sub: '#fff0f3', deco: 'hearts' },
  boutique:   { font: 'Bungee', weight: 400, bg: ['#58b0ff', '#1b5fc4'], ink: ['#ffffff', '#e9f6ff', '#a6d8ff', '#5aa8f0', '#ffffff'], stroke: '#08265c', frame: '#e8eef5', glint: '#ffffff', sub: '#e1f1ff', deco: 'stars' },
  labo:       { font: 'Orbitron', weight: 900, bg: ['#0f3a30', '#06201a'], ink: ['#eafff6', '#a8ffe0', '#3ef0b0', '#12b07e', '#d6fff0'], stroke: '#03140f', frame: '#7fe8c4', glint: '#e8fff6', sub: '#bff7e2', deco: 'neon' },
  route:      { font: 'Lilita One', weight: 400, bg: ['#9a6a3e', '#5b3a1e'], ink: ['#fffaf0', '#fff1cf', '#f3d9a0', '#d8b070', '#fff6df'], stroke: '#2e1a08', frame: '#4a3322', glint: '#fff3d0', sub: '#fbe7bf', deco: 'wood' },
  marche:     { font: 'Shrikhand', weight: 400, bg: ['#7a3fb0', '#3e1a66'], ink: ['#fffbe6', '#ffe08a', '#f2b632', '#c47a12', '#fff0b8'], stroke: '#230a3a', frame: '#f2c96a', glint: '#fff6c8', sub: '#f8e6ff', deco: 'stars' },
  pflicht:    { font: 'Black Ops One', weight: 400, bg: ['#5a2390', '#2a0e48'], ink: ['#f4ffe0', '#d8ff7a', '#b6ff3a', '#6bbf10', '#efffc8'], stroke: '#140524', frame: '#b6ff3a', glint: '#f4ffe0', sub: '#e6ffc0', deco: 'none' },
};
function star(g, x, y, r, col) { g.save(); g.fillStyle = col; g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.closePath(); g.fill(); g.restore(); }
/** Texture d'enseigne stylée : fond, cadre, texte métallique biseauté, paillettes */
export function fancyTexture(lines, styleName = 'route', W = 1024, H = 360) {
  const st = STYLES[styleName] || STYLES.route, txt = lines.map(l => String(l).toUpperCase());
  return canvasTex(W, H, (g) => {
    let rnd = 7; const R = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    // fond : dégradé + motif propre au style
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, st.bg[0]); gr.addColorStop(1, st.bg[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    if (st.deco === 'wood') { for (let y = 0; y < H; y += 6) { g.fillStyle = `rgba(40,20,5,${0.04 + R() * 0.08})`; g.fillRect(0, y, W, 2 + R() * 3); } }
    if (styleName === 'centre') { g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(0, H * 0.5, W, H * 0.06); }
    if (st.deco === 'neon') { g.strokeStyle = 'rgba(62,240,176,.12)'; g.lineWidth = 2; for (let x = 0; x < W; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); } for (let y = 0; y < H; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); } }
    const hol = g.createLinearGradient(0, 0, W, H); ['rgba(255,122,184,.10)', 'rgba(255,211,106,.10)', 'rgba(122,255,192,.10)', 'rgba(106,208,255,.10)', 'rgba(176,140,255,.10)'].forEach((c, i) => hol.addColorStop(i / 4, c)); g.fillStyle = hol; g.fillRect(0, 0, W, H);
    // cadre biseauté (double filet)
    const b = Math.round(H * 0.055); g.lineWidth = b; g.strokeStyle = st.frame; g.strokeRect(b / 2, b / 2, W - b, H - b);
    g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.55)'; g.strokeRect(b * 1.5, b * 1.5, W - b * 3, H - b * 3);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.strokeRect(b * 1.5 + 4, b * 1.5 + 4, W - b * 3 - 8, H - b * 3 - 8);
    // texte
    const sizes = txt.map((_, i) => (i ? 0.17 : txt.length > 1 ? 0.38 : 0.5) * H), gap = H * 0.05;
    const fontOf = (i, size) => i ? `700 ${size}px "Barlow Condensed", sans-serif` : `${st.weight} ${size}px "${st.font}", "Arial Black", sans-serif`;
    const fit = (t, s0, i) => { let size = s0; g.font = fontOf(i, size); while (g.measureText(t).width > W * 0.84 && size > 12) { size -= 2; g.font = fontOf(i, size); } return size; };
    const final = txt.map((t, i) => fit(t, sizes[i], i)), total = final.reduce((a, v) => a + v, 0) + gap * (txt.length - 1);
    let y = H / 2 - total / 2;
    g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    txt.forEach((t, i) => {
      const size = final[i]; g.font = fontOf(i, size);
      if (i === 0) {
        g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = size * 0.25; g.shadowOffsetY = size * 0.08; g.strokeStyle = st.stroke; g.lineWidth = size * 0.2; g.strokeText(t, W / 2, y); g.restore();
        if (st.deco === 'neon' || st.deco === 'bolts') { g.save(); g.shadowColor = st.ink[2]; g.shadowBlur = size * 0.5; g.fillStyle = st.ink[2]; g.fillText(t, W / 2, y); g.restore(); }
        const tg = g.createLinearGradient(0, y, 0, y + size); st.ink.forEach((c, k) => tg.addColorStop(k / (st.ink.length - 1), c)); g.fillStyle = tg; g.fillText(t, W / 2, y);
        g.save(); g.globalCompositeOperation = 'source-atop'; g.restore();
        g.save(); g.lineWidth = Math.max(2, size * 0.035); g.strokeStyle = 'rgba(255,255,255,.65)'; g.beginPath(); g.restore();
        // reflet : fin trait clair dans le haut des lettres
        g.save(); g.beginPath(); g.rect(0, y, W, size * 0.42); g.clip(); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillText(t, W / 2, y); g.restore();
      } else {
        g.save(); g.strokeStyle = st.stroke; g.lineWidth = size * 0.18; g.strokeText(t, W / 2, y); g.fillStyle = st.sub; g.fillText(t, W / 2, y); g.restore();
      }
      y += size + gap;
    });
    // paillettes / motifs
    const sp = st.deco === 'hearts' ? '#ffffff' : st.glint;
    for (let i = 0; i < 14; i++) star(g, b * 2 + R() * (W - b * 4), b * 2 + R() * (H - b * 4), 4 + R() * 9, sp);
    if (st.deco === 'gems') for (const x of [b * 3.2, W - b * 3.2]) { g.save(); g.translate(x, H / 2); g.rotate(Math.PI / 4); const gg = g.createLinearGradient(-14, -14, 14, 14); gg.addColorStop(0, '#fff6c8'); gg.addColorStop(1, '#c98b1e'); g.fillStyle = gg; g.fillRect(-14, -14, 28, 28); g.restore(); }
    if (st.deco === 'bolts') for (const x of [b * 3.4, W - b * 3.4]) { g.save(); g.fillStyle = '#ffd000'; g.shadowColor = '#ffd000'; g.shadowBlur = 14; g.beginPath(); g.moveTo(x + 6, H * 0.3); g.lineTo(x - 10, H * 0.53); g.lineTo(x, H * 0.53); g.lineTo(x - 6, H * 0.72); g.lineTo(x + 12, H * 0.46); g.lineTo(x + 2, H * 0.46); g.closePath(); g.fill(); g.restore(); }
    if (st.deco === 'bubbles') for (let i = 0; i < 10; i++) { g.save(); g.strokeStyle = 'rgba(191,233,255,.7)'; g.lineWidth = 2; g.beginPath(); g.arc(b * 2 + R() * (W - b * 4), b * 2 + R() * (H - b * 4), 4 + R() * 10, 0, Math.PI * 2); g.stroke(); g.restore(); }
  });
}
/* matériau « brillant » : un reflet de lumière balaie l'enseigne de temps en temps */
const SHINE = [];
export function shineMaterial(map, glint = '#ffffff') {
  const m = new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uTime: G.uTime, uGlint: { value: new THREE.Color(glint) }, uSeed: { value: Math.random() * 10 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D map; uniform float uTime; uniform vec3 uGlint; uniform float uSeed; varying vec2 vUv;
      void main(){ vec4 c = texture2D(map, vUv); float lum = dot(c.rgb, vec3(0.299, 0.587, 0.114));
        float ph = fract((uTime + uSeed) * 0.22) * 2.4 - 0.7; float d = vUv.x + (vUv.y - 0.5) * 0.45 - ph;
        float band = smoothstep(0.09, 0.0, abs(d)) * (0.35 + 0.65 * smoothstep(0.45, 0.85, lum));
        float tw = pow(max(0.0, sin(uTime * 3.0 + vUv.x * 40.0 + uSeed) * sin(uTime * 2.3 + vUv.y * 33.0)), 24.0) * smoothstep(0.7, 0.95, lum);
        gl_FragColor = vec4(c.rgb + uGlint * (band * 0.75 + tw * 0.8), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  m.userData.noToon = true; return m;
}
/** Enseigne stylée prête à poser (plaque brillante + cadre en relief), ancrée au centre */
export function fancySign(lines, styleName = 'route', w = 8) {
  const st = STYLES[styleName] || STYLES.route, g = new THREE.Group(), h = w * 0.35;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), shineMaterial(fancyTexture(lines, styleName), st.glint)); face.position.z = 0.16; face.userData.noToon = true; g.add(face);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.55, h + 0.55, 0.28), new THREE.MeshStandardMaterial({ color: st.frame, metalness: styleName.startsWith('arene') || styleName === 'marche' ? 0.65 : 0.1, roughness: 0.35 })); fr.castShadow = true; g.add(fr);
  // petites ampoules autour des enseignes de Centre et de Boutique (comme une devanture)
  if (styleName === 'centre' || styleName === 'boutique' || styleName === 'marche') {
    const bulbM = new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd27a', emissiveIntensity: 1.4 });
    const n = Math.round(w * 1.6); for (let i = 0; i <= n; i++) for (const yy of [h / 2 + 0.28, -h / 2 - 0.28]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), bulbM); b.position.set(-w / 2 - 0.27 + (w + 0.54) * i / n, yy, 0.17); g.add(b); }
  }
  return g;
}

const shadeHex = (hex, k) => { const c = new THREE.Color(hex); c.multiplyScalar(k); return '#' + c.getHexString(); };
/** Fond, texte, tons d'un matériau : bois, pierre, métal ou couleur de marque */
function palette(bg, fg) { return { top: shadeHex(bg, 1.22), bot: shadeHex(bg, 0.78), edgeL: shadeHex(bg, 1.5), edgeD: shadeHex(bg, 0.45), fg: fg || '#fff4d6' }; }

/**
 * Dessine une enseigne (1 à 3 lignes). La première ligne est le titre.
 * @returns CanvasTexture
 */
export function signTexture(lines, bg = '#5b3a1e', fg = '#fff4d6', W = 1024, H = 360) {
  const P = palette(bg, fg), txt = lines.map(l => String(l).toUpperCase());
  return canvasTex(W, H, (g) => {
    // fond en dégradé + cadre biseauté (clair en haut à gauche, sombre en bas à droite)
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, P.top); gr.addColorStop(1, P.bot); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const b = Math.round(H * 0.06);
    g.fillStyle = P.edgeD; g.fillRect(0, H - b, W, b); g.fillRect(W - b, 0, b, H);
    g.fillStyle = P.edgeL; g.fillRect(0, 0, W, b * 0.7); g.fillRect(0, 0, b * 0.7, H);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.strokeRect(b * 1.6, b * 1.6, W - b * 3.2, H - b * 3.2);
    // texte : titre grand, sous-titres plus petits, le tout centré verticalement
    const sizes = txt.map((_, i) => (i ? 0.2 : txt.length > 1 ? 0.36 : 0.48) * H), gap = H * 0.05;
    const fit = (t, s, weight) => { let size = s; g.font = `${weight} ${size}px ${FONT}`; while (g.measureText(t).width > W * 0.84 && size > 12) { size -= 2; g.font = `${weight} ${size}px ${FONT}`; } return size; };
    const final = txt.map((t, i) => fit(t, sizes[i], i ? 700 : 900));
    const total = final.reduce((s, v) => s + v, 0) + gap * (txt.length - 1);
    let y = H / 2 - total / 2;
    g.textAlign = 'center'; g.textBaseline = 'top'; g.lineJoin = 'round';
    txt.forEach((t, i) => {
      const size = final[i]; g.font = `${i ? 700 : 900} ${size}px ${FONT}`; if (i === 0) g.letterSpacing = '2px'; else g.letterSpacing = '1px';
      g.fillStyle = 'rgba(0,0,0,.55)'; g.fillText(t, W / 2 + size * 0.04, y + size * 0.06);                       // ombre portée (relief)
      g.strokeStyle = 'rgba(15,10,6,.92)'; g.lineWidth = Math.max(4, size * 0.16); g.strokeText(t, W / 2, y);      // contour sombre
      const tg = g.createLinearGradient(0, y, 0, y + size); tg.addColorStop(0, shadeHex(P.fg, 1.08)); tg.addColorStop(1, shadeHex(P.fg, 0.86)); g.fillStyle = tg; g.fillText(t, W / 2, y);
      y += size + gap;
    });
  });
}
/** Panneau prêt à poser : plaque + cadre en relief, ancré en son centre */
export function signMesh(lines, w = 8, bg = '#5b3a1e', fg = '#fff4d6', frame = '#4a3322') {
  const g = new THREE.Group(), h = w * 0.35;
  const face = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: signTexture(lines, bg, fg) })); face.position.z = 0.14; face.userData.noToon = true; g.add(face);
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.5, h + 0.5, 0.25), new THREE.MeshStandardMaterial({ color: frame, roughness: 0.7 })); fr.castShadow = true; g.add(fr);
  return g;
}
