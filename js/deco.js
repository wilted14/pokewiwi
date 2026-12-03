/* =====================================================================
   DÉCORATION DES VILLES, ROUTES ET ARÈNES
   Les illustrations de Wiwi (cartes de dresseur, images Pinterest, Balls,
   œufs) habillent le monde : drapeaux qui ondulent, bannières suspendues
   aux façades, guirlandes de Balls, affiches, œufs lumineux, arches de route.
   ===================================================================== */
import { THREE, G, TAU } from './core.js';
import { fancySign } from './enseignes.js';

const loader = new THREE.TextureLoader(), TEX = new Map();
export function img(path, aspect) {
  if (aspect) return imgFit(path, aspect);
  if (!TEX.has(path)) { const t = loader.load(path); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; TEX.set(path, t); }
  return TEX.get(path);
}
/** image recadrée (« cover ») au format du cadre : jamais étirée ni écrasée */
export function imgFit(path, aspect) {
  const k = path + '|' + aspect.toFixed(3);
  if (!TEX.has(k)) {
    const t = loader.load(path, tx => {
      const ia = tx.image.width / tx.image.height;
      if (ia > aspect) { tx.repeat.set(aspect / ia, 1); tx.offset.set((1 - aspect / ia) / 2, 0); }
      else { tx.repeat.set(1, ia / aspect); tx.offset.set(0, (1 - ia / aspect) * 0.62); }   // portrait : on garde plutôt le haut (les visages)
      tx.needsUpdate = true;
    });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; TEX.set(k, t);
  }
  return TEX.get(k);
}
/* Illustrations en haute définition (assets/fresques, jusqu'à 1200 × 2400) : les anciennes petites images floues ne sont plus utilisées */
const FRESQUES = ['akwakwak', 'amphinobi', 'arcanin', 'arceus', 'carchacrok', 'cisayox', 'cotovol', 'cree', 'creselia', 'darkrai', 'dialga', 'dracaufeu', 'draco', 'drattack', 'gardevoir-nymphali', 'gobou', 'ho-oh', 'jirashi', 'kabutops', 'lagron', 'lanssorien', 'latias', 'leviator', 'lochlass', 'lucario', 'lunala', 'meganium', 'mentali', 'mew', 'miaouss', 'mimiki', 'pika', 'ramoloss', 'rayquaza', 'relicanth', 'suicune', 'toutenkafer', 'typhlosion-hisui', 'tyranocif', 'zarbi'];
const FMAP = { gardevoir_ft_nymphali: 'gardevoir-nymphali', oh_oh: 'ho-oh', thyplo_hisui: 'typhlosion-hisui' };
export const CARTE = n => `assets/fresques/${FMAP[n] || n}.jpg`, PIN = n => `assets/fresques/${FRESQUES[((n * 7) % FRESQUES.length + FRESQUES.length) % FRESQUES.length]}.jpg`, BALL = n => `assets/deco/balls/${n}.png`, EGG = n => `assets/deco/eggs/${n}.png`;
/** emplacements des images accrochées dehors (bannières, affiches) : les maisons n'y mettent ni fenêtre ni jardinière */
export const ART_SPOTS = [];

/* tissu qui ondule (drapeaux, bannières) : déformation dans le shader, aucun coût CPU */
function clothMaterial(map, mode = 'flag', amp = 0.35) {
  const m = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide });
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      ${mode === 'flag'
        ? `float k = uv.x; transformed.z += sin(uTime * 3.2 + position.x * 1.4 + position.y * 0.5) * ${amp.toFixed(2)} * k; transformed.y -= k * k * 0.25;`
        : `float k = 1.0 - uv.y; transformed.z += sin(uTime * 1.6 + position.y * 1.1 + position.x) * ${amp.toFixed(2)} * k * k;`}`);
  };
  m.customProgramCacheKey = () => 'cloth' + mode + amp;
  m.userData.noToon = true;
  return m;
}
const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o });
const GOLD = () => M('#e0b040', { metalness: 0.7, roughness: 0.3 });

/** Drapeau sur un mât, image au choix (format paysage ou portrait) */
export function flag(parent, x, y, z, imgPath, o = {}) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = o.ry || 0; parent.add(g);
  const h = o.h || 10, w = o.w || 4.2, fh = o.fh || w * 1.3;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.17, h, 8), M(o.pole || '#f4f1ea', { metalness: 0.4, roughness: 0.4 })); pole.position.y = h / 2; pole.castShadow = true; g.add(pole);
  const top = new THREE.Mesh(new THREE.SphereGeometry(0.32, 14, 10), GOLD()); top.position.y = h + 0.25; g.add(top);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.7, 0.5, 10), M('#8a8072')); base.position.y = 0.25; g.add(base);
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, fh, 14, 8).translate(w / 2 + 0.14, 0, 0), clothMaterial(img(imgPath, w / fh), 'flag', 0.45));
  cloth.position.y = h - fh / 2 - 0.3; g.add(cloth);
  return g;
}
/** Bannière verticale suspendue (façade, mur d'Arène, intérieur) : tringle dorée, pompons */
export function banner(parent, x, y, z, ry, imgPath, w = 2.4, h = 4.8) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, w + 0.6, 8).rotateZ(Math.PI / 2), GOLD()); g.add(rod);
  for (const sx of [-1, 1]) { const k = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), GOLD()); k.position.x = sx * (w / 2 + 0.3); g.add(k); }
  const cloth = new THREE.Mesh(new THREE.PlaneGeometry(w, h, 4, 10).translate(0, -h / 2, 0.02), clothMaterial(img(imgPath, w / h), 'banner', 0.18)); g.add(cloth);
  g.updateMatrixWorld(true); const c = new THREE.Vector3(0, -h / 2, 0).applyMatrix4(g.matrixWorld);
  ART_SPOTS.push({ x: c.x, y: c.y, z: c.z, ry, w: w + 0.8, h: h + 1.2 });
  // bordure dorée et pointe en bas
  const tip = new THREE.Mesh(new THREE.ConeGeometry(w * 0.5, 0.6, 3).rotateZ(Math.PI), M('#c9a04a', { metalness: 0.5 })); tip.scale.z = 0.05; tip.position.set(0, -h - 0.28, 0.02); g.add(tip);
  return g;
}
/** Guirlande de fanions entre deux points : triangles colorés + médaillons de Balls */
export function bunting(parent, a, b, o = {}) {
  const n = o.n || Math.max(6, Math.round(a.distanceTo(b) / 1.6)), sag = o.sag ?? 1.6, cols = o.colors || ['#e3350d', '#ffd84a', '#2a75bb', '#3ecf8e', '#ff8fc8', '#ffffff'];
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0))); }
  parent.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, 0.04, 4), M('#2a2a2a')));
  const dir = new THREE.Vector3().subVectors(b, a); const ry = Math.atan2(dir.x, dir.z) - Math.PI / 2;
  const tri = new THREE.ConeGeometry(0.42, 0.9, 3); tri.rotateZ(Math.PI); tri.scale(1, 1, 0.08);
  for (let i = 1; i < n; i++) {
    const t = i / n, p = new THREE.Vector3().lerpVectors(a, b, t); p.y -= Math.sin(t * Math.PI) * sag;
    let m;
    if (o.balls && i % 3 === 0) { m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20), new THREE.MeshBasicMaterial({ map: img(BALL(o.balls[(i / 3) % o.balls.length | 0])), transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })); m.userData.noToon = true; p.y -= 0.45; }
    else { m = new THREE.Mesh(tri, M(cols[i % cols.length], { side: THREE.DoubleSide })); p.y -= 0.42; }
    m.position.copy(p); m.rotation.y = ry; parent.add(m);
  }
}
/** Affiche encadrée sur pied (comme au cinéma) avec une petite légende */
export function poster(parent, x, y, z, ry, imgPath, caption, style = 'route') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const w = 3, h = 4.2;
  for (const sx of [-1, 1]) { const leg = new THREE.Mesh(new THREE.BoxGeometry(0.16, 6.2, 0.16), M('#3a2a1a')); leg.position.set(sx * (w / 2 + 0.15), 3.1, 0); g.add(leg); }
  const fr = new THREE.Mesh(new THREE.BoxGeometry(w + 0.4, h + 0.4, 0.2), GOLD()); fr.position.y = 4; g.add(fr);
  const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: img(imgPath, w / h) })); pic.position.set(0, 4, 0.11); pic.userData.noToon = true; g.add(pic);
  if (caption) { const s = fancySign([caption], style, 3.2); s.position.set(0, 1.25, 0.12); s.scale.setScalar(0.9); g.add(s); }
  return g;
}
/** Œuf de type sur un socle de pierre, qui tourne doucement et brille */
export function eggPedestal(parent, x, y, z, type, glow = '#ffffff', list) {
  const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g);
  const st = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.15, 1.6, 12), M('#8a8072')); st.position.y = 0.8; st.castShadow = true; g.add(st);
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 0.25, 12), GOLD()); cap.position.y = 1.7; g.add(cap);
  const egg = new THREE.Sprite(new THREE.SpriteMaterial({ map: img(EGG(type)), transparent: true, alphaTest: 0.2 })); egg.scale.set(1.8, 2.2, 1); egg.position.y = 3.0; egg.userData.noToon = true; g.add(egg);
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.9, 1.25, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); halo.position.y = 1.86; halo.userData.noToon = true; g.add(halo);
  if (list) list.push(t => { egg.position.y = 3.0 + Math.sin(t * 1.8 + x) * 0.18; halo.material.opacity = 0.35 + Math.sin(t * 2.4 + z) * 0.2; });
  return g;
}
/** Grand médaillon de Ball (emblème) au-dessus d'une porte ou sur un mur */
export function ballEmblem(parent, x, y, z, ry, ball, size = 2.4, list) {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(size * 0.55, 0.12, 8, 32), GOLD()); g.add(ring);
  const face = new THREE.Mesh(new THREE.CircleGeometry(size * 0.52, 32), new THREE.MeshBasicMaterial({ map: img(BALL(ball)), transparent: true, alphaTest: 0.2 })); face.position.z = 0.03; face.userData.noToon = true; g.add(face);
  if (list) list.push(t => { face.rotation.z = Math.sin(t * 0.8 + x) * 0.25; });
  return g;
}
/** Arche d'entrée de route : deux piliers, une enseigne « brillante », des drapeaux */
export function gateway(parent, x, y, z, ry, title, sub, imgs, style = 'route') {
  const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; parent.add(g);
  const wood = M('#7a5634'), stone = M('#9a9284');
  for (const sx of [-1, 1]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.2, 1.6), stone); base.position.set(sx * 7, 0.6, 0); base.castShadow = true; g.add(base);
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.9, 8.5, 0.9), wood); p.position.set(sx * 7, 5.4, 0); p.castShadow = true; g.add(p);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.9, 1.2, 4).rotateY(Math.PI / 4), M('#c0392b')); cap.position.set(sx * 7, 10.2, 0); g.add(cap);
    if (imgs && imgs[sx < 0 ? 0 : 1]) banner(g, sx * 7, 8.6, 0.55, 0, imgs[sx < 0 ? 0 : 1], 1.7, 3.4);
  }
  const beam = new THREE.Mesh(new THREE.BoxGeometry(15, 0.6, 0.6), wood); beam.position.y = 9.3; g.add(beam);
  const s = fancySign(sub ? [title, sub] : [title], style, 8); s.position.set(0, 8.1, 0.45); g.add(s);
  const s2 = fancySign(sub ? [title, sub] : [title], style, 8); s2.position.set(0, 8.1, -0.45); s2.rotation.y = Math.PI; g.add(s2);
  return g;
}
export { clothMaterial };
