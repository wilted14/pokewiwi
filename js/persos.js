/* =====================================================================
   PERSONNAGES 3D ANIMÉS (Quaternius, licence CC0 — assets/persos)
   - chargement + clonage (squelette) + recoloration des vêtements
   - animations : repos, marche, course, salut, parler, coup reçu, saut…
   - bulles de réaction au-dessus de la tête (!, ?, ♪, …, ❤)
   ===================================================================== */
import { THREE, scene, camera, canvasTex } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { buildRigged } from './rigauto.js';
import { loadVroid, vroidFace, tintVroid, vroidLook } from './vroid.js';
import { DLG } from './dialogue.js';

/* Modèles disponibles (les « modulaires » partagent 24 animations) */
export const CHAR_MODELS = {
  ethan: { label: 'Ethan', sexe: 'M' },
  acef: { label: 'Dresseuse', sexe: 'F' },
  hoodie: { label: 'Sweat à capuche', sexe: 'M' }, casual: { label: 'Décontracté', sexe: 'M' }, adventurer: { label: 'Aventurier', sexe: 'M' },
  woman1: { label: 'Citadine', sexe: 'F' }, woman3: { label: 'Robe d\'été', sexe: 'F' }, adventurer2: { label: 'Aventurière', sexe: 'F' },
  worker: { label: 'Ouvrier', sexe: 'M' }, swat: { label: 'Agent', sexe: 'M' }, man: { label: 'Monsieur', sexe: 'M' }, dress: { label: 'Dame', sexe: 'F' }, human: { label: 'Passant', sexe: 'M' }, steve: { label: 'Petit gars', sexe: 'M' }, woman2: { label: 'Passante', sexe: 'F' },
};
/* Noms logiques -> noms des animations selon les modèles */
const ANIM = {
  idle: ['Idle_Neutral', 'Idle', 'Female_Idle', 'Man_Idle'], walk: ['Walk', 'Walking', 'Female_Walk', 'Man_Walk'], run: ['Run', 'Running', 'Female_Run', 'Man_Run'],
  wave: ['Wave', 'Female_Clapping', 'Man_Clapping', 'Yes'], talk: ['Interact', 'Yes', 'Female_Standing', 'Man_Standing', 'PickUp'], hit: ['HitRecieve', 'HitReact', 'HitRecieve_2'],
  cheer: ['Wave', 'Female_Clapping', 'Man_Clapping', 'Jump'], no: ['No', 'HitRecieve_2', 'Interact'], jump: ['Jump', 'Roll', 'Female_Jump', 'Man_Jump'], sit: ['Sitting', 'SitIdle', 'Female_Sitting', 'Man_Sitting'],
  throw: ['Punch_Right', 'Punch', 'Female_Punch', 'Man_Punch', 'Sword_Slash'], ko: ['Death', 'Female_Death', 'Man_Death'],
};
const ONCE = new Set(['wave', 'talk', 'hit', 'cheer', 'no', 'jump', 'throw', 'ko']);
export const CHAR_H = 2.9;
const WALK_REF = 5.5, RUN_REF = 15;   // vitesses (unités/s) auxquelles les animations de marche et de course tombent juste   // hauteur d'un personnage dans le monde du jeu

const cache = new Map();
const loader = new GLTFLoader();
/* modèles 3D sans squelette (Sketchfab) : on leur donne les os et les animations d'un modèle Quaternius (voir rigauto.js).
   Articulations relevées sur le modèle (mètres, Y en haut, face +Z, +X = côté gauche du personnage) */
const RIGS = {
  ethan: { src: 'assets/persos/ethan/scene.gltf', base: 'casual', face: { tex: 'Face', skin: 'Skin', tint: [0.93, 0.83, 0.74] }, unit: 0.01, noChibi: true, fingers: true, midX: 0.03, headY: 1.17, spineOnly: '^bag',
    rigid: { pokegear: 'LowerArmL', 'hair|face|eye|mouth|teeth|brows|expression': 'Head' },
    J: { hips: [0, 0.74, 0], abdomen: [0, 0.82, 0], torso: [0, 0.91, 0], chest: [0, 1.0, 0], neck: [0, 1.10, 0], head: [0, 1.16, 0], headTop: [0, 1.43, 0],
      clavicle: [0.03, 1.07, 0], shoulder: [0.11, 1.055, 0], elbow: [0.245, 0.955, 0], wrist: [0.385, 0.85, 0], hand: [0.54, 0.75, 0],
      hip: [0.075, 0.71, 0], knee: [0.075, 0.39, 0], ankle: [0.075, 0.095, -0.01], toe: [0.08, 0.03, 0.12] },
    // parties recolorables (choisies à la création) : maillage, hauteur (m) et quels pixels de la texture changent
    parts: { cap: { mesh: '^[.]001', y: [1.17, 9], pix: 'dark' }, top: { mesh: '^[.]001', y: [0.6, 1.17], pix: 'red' },
      bottom: { mesh: '^[.]001', y: [0.25, 0.8], pix: 'grey' }, bag: { mesh: '^bag', pix: 'light' }, hair: { mesh: '^hair', pix: 'all' } } },
  // la dresseuse : modèle déjà riggé mais sans animation, en T (paumes vers le bas), en mètres
  acef: { src: 'assets/persos/acef/scene.gltf', base: 'casual', unit: 1, noChibi: true, straightHead: true, fingers: true, palm: [0, -1, 0], midX: 0.03, headY: 1.31,
    rigid: { '7_mesh0': 'Head' },
    parts: { cap: { mesh: '7_mesh1', y: [1.45, 9], pix: 'blue' }, top: { mesh: '7_mesh1', y: [0.72, 1.33], pix: 'blue' }, bottom: { mesh: '7_mesh1', y: [0.55, 0.86], pix: 'dark' },
      hair: [{ mesh: '7_mesh1', y: [1.3, 9], pix: 'brown' }, { mesh: '7_mesh0', pix: 'fringe' }] },
    J: { hips: [0, 0.86, 0], abdomen: [0, 0.95, 0], torso: [0, 1.04, 0], chest: [0, 1.13, 0], neck: [0, 1.27, -0.02], head: [0, 1.32, -0.01], headTop: [0, 1.64, 0],
      clavicle: [0.039, 1.25, -0.02], shoulder: [0.105, 1.222, -0.02], elbow: [0.334, 1.222, -0.02], wrist: [0.563, 1.222, -0.02], hand: [0.74, 1.222, -0.02],
      hip: [0.072, 0.783, 0], knee: [0.072, 0.444, 0], ankle: [0.072, 0.105, 0], toe: [0.072, 0.036, 0.13] } },
  // le professeur Fougère : modèle riggé sans animation, en T (paumes vers le bas), ~6,6 unités de haut
  fougere: { src: 'assets/persos/fougere/scene.gltf', base: 'casual', unit: 1, noChibi: true, straightHead: true, fingers: true, palm: [0, -1, 0], midX: 0.1, headY: 5.2,
    rigid: { 'eye|hair': 'Head' },
    J: { hips: [0, 2.85, 0.1], abdomen: [0, 3.16, 0.12], torso: [0, 3.68, 0.14], chest: [0, 4.19, 0.16], neck: [0, 4.86, 0.06], head: [0, 5.11, 0.13], headTop: [0, 6.55, 0.15],
      clavicle: [0.193, 4.786, 0.079], shoulder: [0.607, 4.546, 0.052], elbow: [1.531, 4.548, 0.005], wrist: [2.423, 4.546, 0.052], hand: [3.2, 4.546, 0.05],
      hip: [0.327, 2.685, 0.103], knee: [0.327, 1.545, 0.059], ankle: [0.327, 0.412, -0.069], toe: [0.327, 0.15, 0.55] } },
};
export const isRigged = name => !!RIGS[name];
/* visage du héros : la bouche peinte était un trait droit très fin qui suit la joue (de trois quarts, le côté éloigné retombe : il a l'air de bouder)
   → on la repeint en léger sourire, dans chaque case de l'atlas d'expressions ; et la peau, presque blanche à l'écran, prend un ton plus naturel
   (même teinte sur la texture du visage, hors blanc des yeux, et sur le matériau de la peau du corps). */
function fixFace(root, o) {
  const [tr, tg, tb] = o.tint, done = new Map(), all = [];
  root.traverse(m => { if (m.isMesh && m.material) all.push(m); });
  for (const m of all) {
    const mat = m.material, nm = mat.name || '';
    if (new RegExp('^' + o.skin, 'i').test(nm)) { mat.color.setRGB(tr, tg, tb, THREE.SRGBColorSpace); continue; }
    if (!new RegExp('^' + o.tex, 'i').test(nm) || !mat.map || !mat.map.image || mat.map.userData.smile) continue;
    const src = mat.map, im = src.image, W = im.width, H = im.height, c = document.createElement('canvas'); c.width = W; c.height = H;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, 0, 0);
    const D = g.getImageData(0, 0, W, H), d = D.data, C = W / 4, k = C / 512;   // atlas 4 × 4 cases
    const dark = (x, y) => { const i = (Math.round(y) * W + Math.round(x)) * 4; return d[i] + d[i + 1] + d[i + 2] < 420; };
    const cuts = [];
    for (let cy = 0; cy < 4; cy++) for (let cx = 0; cx < 4; cx++) {
      const x0 = cx * C, y0 = cy * C;
      // la bouche : une ligne sombre de x 192 à 319 (repère d'une case de 512), près du haut OU du bas de la case selon le sens de l'image ; le nez est du côté du visage
      let mouth = -1, nose = -1;
      for (let y = 0; y < 512 && mouth < 0; y++) { let n = 0; for (let x = 200; x < 312; x += 4) if (dark(x0 + x * k, y0 + y * k)) n++; if (n > 24) mouth = y; }
      if (mouth < 0) continue;
      for (let y = 0; y < 512 && nose < 0; y++) if (Math.abs(y - mouth) > 20 && Math.abs(y - mouth) < 110 && dark(x0 + 255.5 * k, y0 + y * k) && !dark(x0 + 225 * k, y0 + y * k)) nose = y;
      cuts.push({ x0, y0, mouth: mouth + 2, s: nose < 0 || nose > mouth ? 1 : -1 });
    }
    // peau plus naturelle : les pixels couleur chair de la texture (pas le blanc des yeux, ni les traits)
    for (let i = 0; i < d.length; i += 4) { const r = d[i], gg = d[i + 1], b = d[i + 2]; if (r > 200 && r - b > 30 && r - b < 75 && gg > b) { d[i] = r * tr; d[i + 1] = gg * tg; d[i + 2] = b * tb; } }
    g.putImageData(D, 0, 0);
    const chair = 'rgb(' + (255 * tr | 0) + ',' + (223 * tg | 0) + ',' + (207 * tb | 0) + ')';
    for (const q of cuts) {
      const X = x => q.x0 + x * k, Y = y => q.y0 + y * k, my = q.mouth, s = q.s;
      g.fillStyle = chair; g.fillRect(X(186), Y(my - 8), 140 * k, 15 * k);   // on efface le trait droit
      // le sourire : les coins remontent vers le nez (s = sens du nez dans l'image), trait plus épais au milieu
      g.strokeStyle = '#5a2c1e'; g.lineCap = 'round';
      for (const [w, a] of [[4.6, 1], [2.4, 0.9]]) { g.lineWidth = w * k; g.globalAlpha = a; g.beginPath(); g.moveTo(X(200), Y(my + s * 11)); g.quadraticCurveTo(X(256), Y(my - s * 17), X(312), Y(my + s * 11)); g.stroke(); }
      g.globalAlpha = 0.55; g.lineWidth = 2 * k; for (const e of [-1, 1]) { g.beginPath(); g.moveTo(X(256 + e * 52), Y(my + s * 8)); g.quadraticCurveTo(X(256 + e * 60), Y(my + s * 11), X(256 + e * 61), Y(my + s * 17)); g.stroke(); }   // petites fossettes aux coins
      g.globalAlpha = 1;
    }
    const t = new THREE.CanvasTexture(c); t.flipY = src.flipY; t.colorSpace = src.colorSpace; t.wrapS = src.wrapS; t.wrapT = src.wrapT; t.offset.copy(src.offset); t.repeat.copy(src.repeat);
    t.anisotropy = src.anisotropy; t.userData.smile = true; done.set(src, t);
  }
  // la même texture sert aussi aux yeux (eye_L, eye_R) : sinon des carrés de peau pâle restent autour des yeux
  for (const m of all) { const t = done.get(m.material.map); if (t) { m.material.map = t; m.material.needsUpdate = true; } }
}
const _fv = new THREE.Vector3();
export function loadChar(name) {
  if (/^vr_/.test(name) && !cache.has(name)) cache.set(name, loadChar('casual').then(base => loadVroid(name.slice(3), base, loader)));
  if (RIGS[name] && !cache.has(name)) cache.set(name, loadChar(RIGS[name].base).then(async base => {
    const r = await buildRigged(RIGS[name], base, loader), box = new THREE.Box3();
    if (RIGS[name].face) fixFace(r.scene, RIGS[name].face);
    r.scene.updateMatrixWorld(true); r.scene.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
    return { gltf: { scene: r.scene, animations: r.animations }, h: Math.max(0.1, box.max.y - box.min.y), minY: box.min.y, clips: r.clips, rig: RIGS[name], atlases: r.atlases, recolor: r.recolor };
  }));
  if (!cache.has(name)) cache.set(name, loader.loadAsync(`assets/persos/${name}.glb`).then(g => {
    g.scene.updateMatrixWorld(true);
    const box = new THREE.Box3();
    g.scene.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } else if (o.isMesh) box.expandByObject(o); });
    const clips = {}; for (const c of g.animations) clips[c.name.split('|').pop()] = c;
    return { gltf: g, h: Math.max(0.1, box.max.y - box.min.y), minY: box.min.y, clips };
  }));
  return cache.get(name);
}
export function preloadChars(names) { return Promise.all(names.map(n => loadChar(n).catch(e => console.warn('Personnage introuvable', n, e)))); }

/* ---------- Contour encré compatible avec les personnages animés ---------- */
const outlineMat = new THREE.MeshBasicMaterial({ color: '#24160f', side: THREE.BackSide });
outlineMat.onBeforeCompile = sh => {
  sh.uniforms.uThick = { value: 0.0026 }; sh.uniforms.uAspect = { value: 1 };
  sh.vertexShader = 'uniform float uThick; uniform float uAspect;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
    #ifdef USE_SKINNING
      vec3 onrm = objectNormal;
    #else
      vec3 onrm = normal;
    #endif
    vec3 vn = normalize(normalMatrix * onrm);
    float ok = uThick * min(1.0, 14.0 / max(gl_Position.w, 0.001));
    gl_Position.xy += normalize(vn.xy + vec2(1e-5)) * vec2(1.0 / uAspect, 1.0) * ok * gl_Position.w;`);
  outlineMat.userData.sh = sh;
};
outlineMat.userData.noToon = true;
addEventListener('resize', () => { const s = outlineMat.userData.sh; if (s) s.uniforms.uAspect.value = innerWidth / innerHeight; });
setTimeout(() => { const s = outlineMat.userData.sh; if (s) s.uniforms.uAspect.value = innerWidth / innerHeight; }, 1500);
function outline(root) {
  const list = []; root.traverse(o => { if ((o.isSkinnedMesh || o.isMesh) && !o.userData.isOutline && !o.userData.noOutline) list.push(o); });
  for (const o of list) {
    let ol;
    if (o.isSkinnedMesh) { ol = new THREE.SkinnedMesh(o.geometry, outlineMat); ol.bind(o.skeleton, o.bindMatrix); }
    else ol = new THREE.Mesh(o.geometry, outlineMat);
    ol.userData.isOutline = true; ol.isOutline = true; ol.frustumCulled = false; ol.castShadow = false;
    ol.position.copy(o.position); ol.quaternion.copy(o.quaternion); ol.scale.copy(o.scale);
    o.parent.add(ol);
  }
}

/* ---------- Bulles de réaction ---------- */
const emoteTex = {};
function emoteTexture(k) {
  if (emoteTex[k]) return emoteTex[k];
  return emoteTex[k] = canvasTex(128, 128, (g, W, H) => {
    g.fillStyle = '#ffffff'; g.strokeStyle = '#24160f'; g.lineWidth = 7;
    g.beginPath(); g.ellipse(64, 56, 50, 44, 0, 0, Math.PI * 2); g.fill(); g.stroke();
    g.beginPath(); g.moveTo(50, 94); g.lineTo(64, 122); g.lineTo(76, 94); g.closePath(); g.fill(); g.stroke();
    g.fillStyle = '#ffffff'; g.fillRect(48, 86, 32, 12);
    const col = { '!': '#e3350d', '?': '#2a75bb', '♪': '#3ecf8e', '…': '#555', '❤': '#ff4f8b', '💢': '#e3350d', '★': '#f5b800' }[k] || '#222';
    g.fillStyle = col; g.font = `900 ${k === '…' ? 64 : 70}px Fredoka, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(k, 64, k === '…' ? 44 : 58);
  });
}

/* ---------- Regard : la tête (et un peu le cou) suit un point ----------
   c.lookAtPt = un Vector3 du monde (le joueur qui passe, la personne qui parle…) ou null. Le regard se tourne en douceur,
   jamais plus de ~65° sur le côté ; si le point passe derrière le personnage, la tête revient droite. */
const _hq = new THREE.Quaternion(), _hg = new THREE.Quaternion(), _hv = new THREE.Vector3(), _hd = new THREE.Vector3(), _hax = new THREE.Vector3(), _hr = new THREE.Quaternion();
function headLook(c, bones, group, dt, ownAdd) {
  const st = c._hl || (c._hl = { y: 0, p: 0, init: false });
  if (!st.init) { st.init = true; ownAdd(bones.head); if (bones.neck) ownAdd(bones.neck); }
  let ty = 0, tp = 0;
  group.getWorldQuaternion(_hg);
  if (c.lookAtPt) {
    bones.head.getWorldPosition(_hv); _hd.copy(c.lookAtPt).sub(_hv).applyQuaternion(_hq.copy(_hg).invert());
    const yaw = Math.atan2(_hd.x, _hd.z), hz = Math.hypot(_hd.x, _hd.z);
    if (Math.abs(yaw) < 2.0 && hz > 0.3) { ty = Math.max(-1.15, Math.min(1.15, yaw)); tp = Math.max(-0.4, Math.min(0.35, Math.atan2(_hd.y, hz))); }
  }
  const e = 1 - Math.exp(-4.5 * dt); st.y += (ty - st.y) * e; st.p += (tp - st.p) * e;
  if (!c.lookAtPt && Math.abs(st.y) < 0.002 && Math.abs(st.p) < 0.002) { st.y = st.p = 0; return; }
  for (const [b, k] of [[bones.neck, 0.4], [bones.head, bones.neck ? 0.6 : 1]]) {
    if (!b) continue;
    b.getWorldQuaternion(_hq); _hq.premultiply(_hr.copy(_hg).invert()).invert();   // repère du personnage → repère de l'os
    b.quaternion.multiply(_hr.setFromAxisAngle(_hax.set(0, 1, 0).applyQuaternion(_hq).normalize(), st.y * k));
    b.quaternion.multiply(_hr.setFromAxisAngle(_hax.set(1, 0, 0).applyQuaternion(_hq).normalize(), -st.p * k));
  }
}

/* ---------- Création d'un personnage ---------- */
const live = new Set();
/* assise par défaut (le banc du jeu : 0,64 m) et épaisseur des fesses sous l’articulation de la hanche */
const SEAT_H = 0.64, BUTT_R = 0.13;
/* pose « assis » fabriquée pour les modèles qui n'ont pas d'animation assise : on plie les hanches et les genoux par-dessus
   l'animation de repos. Les angles des jambes sont calculés avec la longueur des os pour que les pieds touchent le sol
   quelle que soit la hauteur de l'assise. Deux styles :
   - « droit » : dos droit, cuisses à l'horizontale, mains posées sur les cuisses ;
   - « detendu » : nonchalant, buste penché en arrière, jambes allongées devant, appuyé sur les mains posées sur le banc. */
const _fq = new THREE.Quaternion(), _fq2 = new THREE.Quaternion();
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };
function fakeSitPose(model, group, style = 'droit', m = null, sc = 1) {
  const B = {}; model.traverse(o => { if (o.isBone) B[o.name.replace(/[^a-z]/gi, '').toLowerCase()] = o; });
  const out = []; group.updateMatrixWorld(true); group.getWorldQuaternion(_fq2); const gInv = _fq2.clone().invert();
  // rotation d'un os autour d'un axe du personnage (x : gauche-droite, y : vertical, z : avant-arrière)
  const add = (keys, ang, ax = AX.x) => { const b = keys.map(k => B[k]).find(Boolean); if (!b || !ang) return; b.getWorldQuaternion(_fq); _fq.premultiply(gInv).invert();
    const prev = out.find(o => o[0] === b), q = new THREE.Quaternion().setFromAxisAngle(ax.clone().applyQuaternion(_fq).normalize(), ang);
    if (prev) prev[1].premultiply(q); else out.push([b, q, b.quaternion.clone(), new THREE.Quaternion(2, 0, 0, 0)]); };
  const lazy = style === 'detendu';
  // jambes : a = cuisse inclinée vers le bas (depuis l'horizontale), b = tibia penché vers l'avant (depuis la verticale)
  // assise basse (banc) : les genoux remontent à peine au-dessus des hanches et les tibias partent vers l'avant, les pieds restent au sol
  let a = 0, bk = lazy ? 0.55 : 0.08;
  if (m && m.thigh > 0.1) {
    const H = m.seatHip - m.hipOff; let sa = (H - m.foot - m.shin * Math.cos(bk)) / m.thigh;
    if (sa < -0.12) { sa = -0.12; bk = Math.acos(Math.max(0.35, Math.min(1, (H - m.thigh * sa - m.foot) / m.shin))); }
    a = Math.asin(Math.max(-0.12, Math.min(0.75, sa)));
  }
  const bone = keys => keys.map(k => B[k]).find(Boolean);
  const LEG = s => { const side = s === 'l' ? 'left' : 'right'; return [[`upperleg${s}`, `${side}upleg`, `jbip${s}upperleg`], [`lowerleg${s}`, `${side}leg`, `jbip${s}lowerleg`]]; };
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? 1 : -1, [ul, ll] = LEG(s);
    add(ul, -(Math.PI / 2 - a)); add(ll, Math.PI / 2 - a - bk);
    if (lazy) add(ul, sg * 0.1, AX.y);   // genoux un peu écartés
  }
  if (lazy) { add(['jbipcspine', 'spine', 'abdomen'], -0.2); add(['jbipcneck', 'neck'], 0.12); }   // buste en arrière, la tête reste droite
  // les mains posées sur les genoux : petite cinématique inverse à deux os (bras, avant-bras) vers le dessus de chaque genou
  const gInvM = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const P = b => b.getWorldPosition(new THREE.Vector3()).applyMatrix4(gInvM);
  const Q = b => b.getWorldQuaternion(new THREE.Quaternion()).premultiply(gInv);
  const rotOf = b => { const o = out.find(x => x[0] === b); if (!o) return new THREE.Quaternion(); return Q(b).multiply(o[1]).multiply(Q(b).invert()); };   // rotation (repère du perso) déjà donnée à cet os
  const spine = bone(['jbipcspine', 'spine', 'abdomen']), qs = spine ? rotOf(spine) : new THREE.Quaternion(), ps = spine ? P(spine) : new THREE.Vector3();
  const bent = v => v.sub(ps).applyQuaternion(qs).add(ps);   // position après le buste penché (style détendu)
  // les doigts : leur nom garde son numéro (J_Bip_L_Middle1, LeftHandMiddle1, leftMiddleProximal), B ci-dessus l'efface
  const RAW = {}; model.traverse(o => { if (o.isBone) RAW[o.name.toLowerCase().replace(/[^a-z0-9]/g, '')] = o; });
  const fing = (s, side, k, i) => [`jbip${s}${k}${i}`, `${side}hand${k}${i}`, `mixamorig${side}hand${k}${i}`, `${side}${k}${['', 'proximal', 'intermediate', 'distal'][i]}`].map(n => RAW[n]).find(Boolean);
  const skels = []; model.traverse(o => { if (o.isSkinnedMesh && o.skeleton && !skels.includes(o.skeleton)) skels.push(o.skeleton); });
  const restW = b => { for (const k of skels) { const i = k.bones.indexOf(b); if (i >= 0) return new THREE.Matrix4().copy(k.boneInverses[i]).invert(); } return null; };
  const restLocal = b => { const w = restW(b), pw = b.parent && b.parent.isBone ? restW(b.parent) : null; if (!w || !pw) return null; const q = new THREE.Quaternion(); pw.invert().multiply(w).decompose(new THREE.Vector3(), q, new THREE.Vector3()); return q; };   // rotation locale de l'os dans la pose de liaison (T-pose : doigts tendus)
  for (const s of ['l', 'r']) {
    const side = s === 'l' ? 'left' : 'right', sg = s === 'l' ? 1 : -1, [ulK, llK] = LEG(s);
    const ub = bone([`upperarm${s}`, `${side}arm`, `jbip${s}upperarm`]), fb = bone([`lowerarm${s}`, `${side}forearm`, `jbip${s}lowerarm`]), hb = bone([`hand${s}`, `${side}hand`, `jbip${s}hand`]);
    const ulb = bone(ulK), knb = bone(llK);
    if (!ub || !fb || !hb || !ulb || !knb) continue;
    // le genou, une fois la cuisse pliée
    const pu = P(ulb), knee = P(knb).sub(pu).applyQuaternion(rotOf(ulb)).add(pu);
    const T = lazy ? pu.clone().lerp(knee, 0.72) : knee.clone();
    T.y += 0.1 * sc; T.z -= (lazy ? 0.02 : 0.09) * sc; T.x -= sg * 0.03 * sc;   // la main posée sur le dessus du genou (un peu en arrière de la rotule, les doigts dessus)
    const S = bent(P(ub)), E = bent(P(fb)), W = bent(P(hb)), L1 = S.distanceTo(E), L2 = E.distanceTo(W);
    const toT = T.clone().sub(S), d = Math.min(Math.max(toT.length(), 0.05), (L1 + L2) * 0.995), dir = toT.normalize();
    const cosA = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), sinA = Math.sqrt(1 - cosA * cosA);
    const pole = new THREE.Vector3(sg * 0.55, -0.25, -1).normalize(), perp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();   // coude vers l'arrière et un peu dehors
    const eDir = dir.clone().multiplyScalar(cosA).add(perp.multiplyScalar(sinA)), E2 = S.clone().add(eDir.clone().multiplyScalar(L1));
    const qU = new THREE.Quaternion().setFromUnitVectors(E.clone().sub(S).normalize(), eDir);
    const f1 = W.clone().sub(E).normalize().applyQuaternion(qU), qF = new THREE.Quaternion().setFromUnitVectors(f1, T.clone().sub(E2).normalize());
    // en rotations locales des os (le buste penché est déjà compté dans la rotation du parent)
    const Wu = qs.clone().multiply(Q(ub)), Wf = qU.clone().multiply(qs).multiply(Q(fb));
    out.push([ub, Wu.clone().invert().multiply(qU).multiply(Wu), ub.quaternion.clone(), new THREE.Quaternion(2, 0, 0, 0)]);
    out.push([fb, Wf.clone().invert().multiply(qF).multiply(Wf), fb.quaternion.clone(), new THREE.Quaternion(2, 0, 0, 0)]);
    // la main À PLAT sur le genou : paume vers le bas, doigts vers l'avant (un peu vers l'intérieur) qui suivent la cuisse et retombent sur la rotule
    const mid = fing(s, side, 'middle', 1), ix = fing(s, side, 'index', 1), lt = fing(s, side, 'little', 1) || fing(s, side, 'pinky', 1);
    if (mid && ix && lt) {
      // doigts presque tendus (l'animation de repos les garde recroquevillés) : 85 % du chemin vers la pose de repos du modèle, doigts à plat
      for (const k of ['index', 'middle', 'ring', 'little', 'pinky']) for (let i = 1; i <= 3; i++) { const fb2 = fing(s, side, k, i), r = fb2 && restLocal(fb2); if (r) out.push([fb2, fb2.quaternion.clone().invert().multiply(fb2.quaternion.clone().slerp(r, 0.85)), fb2.quaternion.clone(), new THREE.Quaternion(2, 0, 0, 0)]); }
      const R = qF.clone().multiply(qU).multiply(qs), W0 = P(hb);
      const f = P(mid).sub(W0).applyQuaternion(R).normalize(), ac = P(lt).sub(P(ix)).applyQuaternion(R);   // doigts et travers de la paume (index → auriculaire), après le bras
      const F = knee.clone().sub(pu).normalize().add(new THREE.Vector3(-sg * 0.07, -0.3, 0)).normalize();
      const A = new THREE.Vector3(sg, 0, 0); A.sub(F.clone().multiplyScalar(A.dot(F))).normalize();   // auriculaire vers l'extérieur = paume vers le bas
      const basis = (x, y) => { const yy = y.clone().sub(x.clone().multiplyScalar(y.dot(x))).normalize(); return new THREE.Matrix4().makeBasis(x, yy, x.clone().cross(yy)); };
      const qH = new THREE.Quaternion().setFromRotationMatrix(basis(F, A).multiply(basis(f, ac).transpose()));
      const Wh = R.clone().multiply(Q(hb));
      out.push([hb, Wh.clone().invert().multiply(qH).multiply(Wh), hb.quaternion.clone(), new THREE.Quaternion(2, 0, 0, 0)]);
    }
  }
  return out.length >= 4 ? out : null;
}
/** applique (on) ou retire la pose assise fabriquée ; un os que l'animation ne touche pas garde sa rotation d'origine (pas d'accumulation) */
function applyFakeSit(list) {
  // l'os est déjà revenu à la valeur de l'animation (voir « own » dans makeChar) : on ajoute juste le pli
  for (const [b, q] of list) b.quaternion.multiply(q);
}
/**
 * def = { model, colors: { NomMatériau: '#couleur' }, scale }
 * Renvoie un objet compatible avec l'ancien dresseur (group, hipL… factices)
 * + play(nomAnim), emote(symbole), update(dt) automatique.
 */
export async function makeChar(def) {
  if (!def.player && !RIGS[def.model] && !/^vr_/.test(def.model || '')) def = vroidLook(def, CHAR_MODELS);   // tous les PNJ deviennent des personnages VRoid (sauf le joueur et le professeur)
  // aucun PNJ plus petit que le joueur (enfants, mamies, public des Arènes… avaient 0,78 à 0,92) : un PNJ VRoid à l'échelle 1 a déjà la tête
  // un peu plus haute que celle du joueur ; les grands (champions, chefs) gardent leur taille. (Après vroidLook : la tenue ne change pas.)
  if (!def.player) def = { ...def, scale: Math.max(1, def.scale || 1) };
  const data = await loadChar(def.model || 'casual');
  const model = SkeletonUtils.clone(data.gltf.scene);
  const k = CHAR_H / data.h * (def.scale || 1);
  model.scale.multiplyScalar(k); model.position.y = -data.minY * k;
  // recoloration (matériaux propres à ce personnage)
  const mats = new Map();
  model.traverse(o => {
    if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
    const src = o.material; if (!mats.has(src)) { const m = src.clone(); const c = def.colors && def.colors[src.name]; if (c) { if (data.vrm) tintVroid(m, c); else m.color.set(c); } m.roughness = 0.75; m.metalness = 0; mats.set(src, m); }
    o.material = mats.get(src);
  });
  // modèles à parties recolorables (Ethan) : on remplace la texture commune par sa version recolorée
  const recolor = colors => { const res = data.recolor && data.recolor(colors);
    for (const m of mats.values()) { const o = m.userData.origMap || (data.atlases && data.atlases.includes(m.map) && m.map); if (!o) continue; m.userData.origMap = o; m.map = (res && res.get(o)) || o; m.needsUpdate = true; } };
  if (data.recolor && def.colors) recolor(def.colors);
  outline(model);
  // PNJ VRoid (≈ 20 morceaux + contours chacun) : niveaux de détail, voir updateChars
  let vlod = null;
  if (data.vrm) {
    vlod = { outl: [], shad: [], lvl: -1 };
    model.traverse(o => { if (!o.isMesh) return; if (o.userData.isOutline) vlod.outl.push(o); else if (/_FACE|_EYE/.test(o.material.userData.src || '')) o.castShadow = false; else vlod.shad.push(o); });
  }
  const group = new THREE.Group(); group.add(model); group.userData.char = true; group.userData.farLim = 350; scene.add(group);   // au-delà de ~380 m : plus dessiné (≈ 4 pixels de haut)
  // style chibi : tête un peu plus grande, mains et pieds plus expressifs (appliqué après l'animation)
  const chibi = [], bones = {}, noChibi = data.rig && data.rig.noChibi;
  model.traverse(o => { if (!o.isBone) return; const n = o.name.toLowerCase();
    if (!bones.head && /head/.test(n) && !/end|top/.test(n)) { bones.head = o; if (!noChibi) chibi.push([o, 1.2]); }
    else if (noChibi) { if (!bones.neck && /neck/.test(n) && !/sec|twist/.test(n)) bones.neck = o; else if (!bones.chest && /chest/.test(n)) bones.chest = o; }
    else if (/(hand|fist)/.test(n) && !/finger|thumb|end/.test(n)) chibi.push([o, 1.15]);
    else if (/foot/.test(n) && !/end/.test(n)) chibi.push([o, 1.12]);
    else if (!bones.chest && /(chest|spine2|spine\.?00?2|upperchest|spine)/.test(n)) bones.chest = o; });
  // accessoire distinctif (champions…) qui suit la tête ou le dos du personnage
  const acc = def.acc ? buildAccessory(def.acc, def.scale || 1) : null; const accItems = [];
  if (acc) for (const it of acc) { group.add(it.obj); accItems.push(it); }
  const _v = new THREE.Vector3();
  const mixer = new THREE.AnimationMixer(model);
  const face = data.vrm ? vroidFace(model, data) : null;   // clignements, expressions, bouche qui parle
  const actions = {};
  const getAction = name => {
    if (actions[name]) return actions[name];
    const clip = (ANIM[name] || [name]).map(n => data.clips[n]).find(Boolean); if (!clip) return null;
    // « assis » : ces animations font passer de debout à assis puis restent assises ; jouées en boucle, le perso se relevait
    // et s'enfonçait dans le siège à chaque tour → une seule fois, figée sur la dernière image (voir _fade)
    const a = mixer.clipAction(clip); if (ONCE.has(name) || name === 'sit') { a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; }
    return actions[name] = a;
  };
  const dummy = () => new THREE.Object3D();
  /* mouvement « ample » des modèles riggés : cadence des pas réglée sur la vitesse réelle, buste penché en avant quand on court,
     corps incliné dans les virages et bras qui balancent plus largement (comme dans un Zelda) */
  /* os que nous retouchons par-dessus l'animation (bras écartés, pose assise fabriquée) : [os, valeur de l'animation, valeur écrite].
     Le mixeur n'écrit un os que si sa valeur animée change ; s'il ne l'a pas réécrit, on repart de la valeur animée (sinon nos
     retouches s'additionnent d'une image à l'autre et les bras partent dans tous les sens). */
  const own = [];
  const ownAdd = o => { if (!own.some(a => a[0] === o)) own.push([o, o.quaternion.clone(), new THREE.Quaternion(2, 0, 0, 0)]); };
  const amp = data.rig ? { sp: 0, yr: 0, m: 0, lean: 0, bank: 0, px: null, pz: 0, yaw: 0, arms: [], fingers: [], fist: 0.15, abd: [], ab: 0.08 } : null;
  if (amp) model.traverse(o => { if (o.isBone && o.userData.curl) amp.fingers.push([o, new THREE.Vector3(...o.userData.curl), { Middle2: 1.35, Middle3: 1.5, Middle4: 1.1 }[o.name.slice(0, -1)] || 1, o.quaternion.clone()]); });
  if (amp) model.traverse(o => { if (o.isBone) { const k = /^UpperArm[LR]$/.test(o.name) ? 1.3 : 0; if (k) amp.arms.push([o, k, new THREE.Quaternion()]); } });
  const _aq = new THREE.Quaternion();
  function ample(c, dt) {
    const g = c.group;
    if (amp.px === null || dt <= 0) { amp.px = g.position.x; amp.pz = g.position.z; amp.yaw = g.rotation.y; return; }
    const raw = Math.min(40, Math.hypot(g.position.x - amp.px, g.position.z - amp.pz) / dt); amp.px = g.position.x; amp.pz = g.position.z;
    let dy = g.rotation.y - amp.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); amp.yaw = g.rotation.y;
    const e = 1 - Math.exp(-8 * dt); amp.sp += (raw - amp.sp) * e; amp.yr += (Math.max(-8, Math.min(8, dy / dt)) - amp.yr) * e;
    const moving = (c.base === 'walk' || c.base === 'run') && c.onceT <= 0, run = c.base === 'run';
    amp.m += ((moving ? 1 : 0) - amp.m) * (1 - Math.exp(-6 * dt));
    if (moving && c.cur) c.cur.timeScale = Math.max(0.75, Math.min(1.35, amp.sp / (run ? RUN_REF : WALK_REF)));
    const lean = moving ? Math.min(0.16, amp.sp * (run ? 0.0085 : 0.006)) : 0, bank = moving ? Math.max(-0.28, Math.min(0.28, -amp.yr * amp.sp * 0.006)) : 0;
    amp.lean += (lean - amp.lean) * (1 - Math.exp(-5 * dt)); amp.bank += (bank - amp.bank) * (1 - Math.exp(-6 * dt));
    model.rotation.x = amp.lean; model.rotation.z = amp.bank;
    if (amp.m > 0.01) for (const [b, k, rest] of amp.arms) { _aq.copy(rest).slerp(b.quaternion, 1 + (k - 1) * amp.m); b.quaternion.copy(_aq); }
    // bras écartés du corps : ils balancent le long du corps sans rentrer dedans (veste, sac, hanches plus larges que le modèle de base)
    const ab = c.onceT > 0 ? 0 : moving ? (run ? 0.3 : 0.2) : 0.1;
    amp.ab += (ab - amp.ab) * (1 - Math.exp(-8 * dt));
    for (const [b, ax, sg, f] of amp.abd) b.quaternion.premultiply(_aq.setFromAxisAngle(ax, sg * amp.ab * f));
    // les mains : poing fermé en courant, à moitié en marchant, détendues au repos, ouvertes pendant un geste (salut, parler…)
    const fist = c.onceT > 0 ? 0 : run ? 1 : c.base === 'walk' ? 0.45 : 0.15;
    amp.fist += (fist - amp.fist) * (1 - Math.exp(-10 * dt));
    for (const [b, ax, k, rest] of amp.fingers) b.quaternion.copy(rest).multiply(_aq.setFromAxisAngle(ax, k * amp.fist));
  }
  const c = {
    group, model, mixer, def, vlod, height: CHAR_H * (def.scale || 1),
    hipL: dummy(), hipR: dummy(), armL: dummy(), armR: dummy(), head: dummy(), label: null,
    base: 'idle', cur: null, onceT: 0, emoteSprite: null, emoteT: 0,
    /** animation de fond : idle / walk / run */
    setBase(name) {
      if (this.base === name) return; if (this.base === 'sit') this._sitDrop(false); this.base = name;
      if (name === 'sit' && !getAction('sit')) { if (this.fakeSit === undefined) { this._sitMeasure(); this.fakeSit = fakeSitPose(model, group, this.sitStyle, this._sitM, def.scale || 1); if (this.fakeSit) for (const f of this.fakeSit) ownAdd(f[0]); } this._sitDrop(true); if (this.onceT <= 0) this._fade('idle'); return; }
      if (this.onceT <= 0) this._fade(name);
    },
    /* pose assise fabriquée : les jambes se plient aux hanches, mais le corps resterait à hauteur d'homme debout (assis dans le vide).
       On abaisse donc le modèle pour que les hanches tombent à hauteur d'assise (0,84 m au moins, assez pour que les pieds touchent le sol)
       et on les recule de 0,73 m, comme avec l'animation « assis » d'origine : les bancs et les chaises du jeu sont réglés là-dessus. */
    _sitMeasure() {
      this._sitM = null; group.updateMatrixWorld(true);
      let hip = null, knee = null, foot = null, uleg = null; model.traverse(o => { if (!o.isBone) return; const n = o.name.toLowerCase();
        if (!hip && /hips|pelvis/.test(n)) hip = o; else if (!uleg && /(upper.?leg|upleg|thigh)/.test(n) && !/sec|twist/.test(n)) uleg = o; else if (!knee && /(lower.?leg|leftleg$|calf|shin)/.test(n) && !/upper|sec/.test(n)) knee = o; else if (!foot && /foot/.test(n) && !/toe|end|sec/.test(n)) foot = o; });
      if (!hip || !knee || !foot) return;
      const L = o => group.worldToLocal(o.getWorldPosition(new THREE.Vector3())), h = L(hip), kn = L(knee), ft = L(foot), ul = uleg ? L(uleg) : h;
      if (kn.y - ft.y < 0.2 || h.y < kn.y) return;
      const s = def.scale || 1, shin = kn.y - ft.y, footY = Math.max(0, ft.y);
      this._sitM = { y0: model.position.y, z0: model.position.z, hy: h.y, hz: h.z, shin, foot: footY, thigh: Math.max(0, ul.y - kn.y), hipOff: Math.max(0, h.y - ul.y), seatHip: (this.seatH ?? SEAT_H) + Math.max(0, h.y - ul.y) + BUTT_R * s };   // les hanches juste au-dessus de l’assise : fesses posées sur le banc
    },
    /** hauteur de l'assise sous le personnage (mesurée sur le vrai banc) : il s'y pose, les pieds au sol */
    reseat(h) { if (!(h > 0.25 && h < 1.3) || Math.abs((this.seatH ?? SEAT_H) - h) < 0.015) return; this.seatH = h; this._reseat = true; },
    _sitDrop(on) {
      const m = this._sitM; if (!m || !this.fakeSit) return;
      if (!on) { model.position.y = m.y0; model.position.z = m.z0; return; }
      const s = def.scale || 1, target = m.seatHip;
      model.position.y = m.y0 - (m.hy - target); model.position.z = m.z0 - (m.hz + 0.73 * s);
    },
    _fade(name, dur = 0.25) {
      const a = getAction(name); if (!a || a === this.cur) return;
      a.reset(); if (name === 'sit') a.time = a.getClip().duration;   // directement assis (pas la descente)
      a.setEffectiveWeight(1); a.play(); if (this.cur) this.cur.crossFadeTo(a, dur, false); this.cur = a;
    },
    /** animation ponctuelle (salut, parler, coup…) puis retour à l'animation de fond */
    play(name) { if (face) face.onAnim(name); if (this.base === 'sit') return 0;   // assis : on ne joue pas de geste du corps (il écarterait les jambes, se lèverait à moitié) — le visage, lui, réagit
      const a = getAction(name); if (!a) return 0; this._fade(name, 0.18); this.onceT = a.getClip().duration * 0.92; return this.onceT; },
    /** expression du visage (personnages VRoid) : joy, angry, sorrow, fun */
    expr(name, sec, amount) { if (face) face.set(name, sec, amount); },
    emote(sym, sec = 1.8) {
      if (!this.emoteSprite) { this.emoteSprite = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false })); this.emoteSprite.renderOrder = 20; this.emoteSprite.userData.noToon = true; group.add(this.emoteSprite); }
      this.emoteSprite.material.map = emoteTexture(sym); this.emoteSprite.material.needsUpdate = true; this.emoteSprite.visible = true; this.emoteT = sec;
      this.emoteSprite.position.set(0, this.height + 0.75, 0); this.emoteSprite.scale.setScalar(0.01);
    },
    update(dt) {
      mixer.update(dt);
      if (face) face.update(dt, (this.talking && DLG.typing) || this.shouting);   // shouting : crie sans boîte de dialogue (Brandish)
      for (const a of own) { if (a[0].quaternion.equals(a[2])) a[0].quaternion.copy(a[1]); else a[1].copy(a[0].quaternion); }
      if (amp) ample(this, dt);
      if (this.trackSteps && (this.base === 'walk' || this.base === 'run')) this._feet();
      if (this._reseat && this.base === 'sit' && this.fakeSit) {   // nouvelle hauteur d’assise (banc mesuré sous le personnage) : on refait la pose
        this._reseat = false; this._sitDrop(false); this._sitMeasure(); this.fakeSit = fakeSitPose(model, group, this.sitStyle, this._sitM, def.scale || 1) || this.fakeSit; for (const f of this.fakeSit) ownAdd(f[0]); this._sitDrop(true);
      }
      if (this.base === 'sit' && this.fakeSit) applyFakeSit(this.fakeSit);
      if (bones.head && (this.lookAtPt || this._hl)) headLook(this, bones, group, dt, ownAdd);
      for (const a of own) a[2].copy(a[0].quaternion);
      for (const [b, k] of chibi) b.scale.setScalar(k);
      for (const it of accItems) { const b = it.on === 'head' ? bones.head : bones.chest || bones.head; if (!b) continue; b.getWorldPosition(_v); group.worldToLocal(_v); it.obj.position.copy(_v).add(it.off); if (it.obj.userData.anim) it.obj.userData.anim(performance.now() / 1000); }
      if (this.onceT > 0) { this.onceT -= dt; if (this.onceT <= 0) this._fade(this.base === 'sit' && this.fakeSit ? 'idle' : this.base, 0.3); }
      if (this.emoteSprite && this.emoteSprite.visible) {
        this.emoteT -= dt; const s = this.emoteT > 0 ? Math.min(1.1, this.emoteSprite.scale.x + dt * 8) : this.emoteSprite.scale.x - dt * 6;
        this.emoteSprite.scale.setScalar(Math.max(0, s)); this.emoteSprite.position.y = this.height + 0.75 + Math.sin(performance.now() / 160) * 0.05;
        if (s <= 0) this.emoteSprite.visible = false;
      }
    },
    /** pose des pieds : compte un pas (this.steps) chaque fois qu'un pied levé redescend au sol.
     *  Os du pied s'il est accroché à la jambe ; sinon (pieds = cibles IK sur la racine, ex. persos Quaternius) bout du tibia. */
    _feet() {
      if (this._fb === undefined) {
        const isSide = (n, w, c) => new RegExp(w, 'i').test(n) || new RegExp(`(^|[._:\\s-])${c}([._:\\s-]|$)`, 'i').test(n) || new RegExp(`[a-z]${c.toUpperCase()}$`).test(n);
        const side = o => isSide(o.name, 'left', 'l') ? 0 : isSide(o.name, 'right', 'r') ? 1 : -1;
        const onLeg = o => { for (let p = o.parent; p; p = p.parent) if (/leg|thigh|shin|calf|knee/i.test(p.name)) return true; return false; };
        const pick = test => { const f = [null, null]; model.traverse(o => { if (o.isBone && test(o)) { const s = side(o); if (s >= 0 && !f[s]) f[s] = o; } }); return f[0] && f[1] ? f : null; };
        const feet = pick(o => /foot|ankle/i.test(o.name) && !/toe|end|tip/i.test(o.name) && onLeg(o));
        const shins = !feet && pick(o => /lower.?leg|shin|calf|knee/i.test(o.name));
        this._fb = feet ? feet.map(b => ({ b, len: 0 })) : shins ? shins.map(b => ({ b, len: b.position.length() })) : null;
        this.steps = 0; this._up = [false, false];
      }
      if (!this._fb) return;
      const y = this._fb.map(({ b, len }) => { b.updateWorldMatrix(true, false); return _fv.set(0, len, 0).applyMatrix4(b.matrixWorld).y; });
      const g = Math.min(y[0], y[1]), h = this.height;
      for (let i = 0; i < 2; i++) {
        if (y[i] > g + 0.035 * h) this._up[i] = true;                              // pied levé
        else if (this._up[i] && y[i] < g + 0.01 * h) { this._up[i] = false; this.steps++; }   // il retouche le sol
      }
    },
    hips() {
      if (this._hip === undefined) { this._hip = null; model.traverse(o => { if (!this._hip && o.isBone && /hips|pelvis/i.test(o.name)) this._hip = o; }); }
      if (!this._hip) return null; group.updateMatrixWorld(true); return group.worldToLocal(this._hip.getWorldPosition(new THREE.Vector3()));
    },
    lookAt(x, z) { this.group.rotation.y = Math.atan2(x - this.group.position.x, z - this.group.position.z); },
    /** change les couleurs des parties (casquette, veste…) d'un modèle recolorable */
    setColors(colors) { def.colors = colors; recolor(colors); },
    dispose() { live.delete(this); scene.remove(group); mixer.stopAllAction(); },
  };
  c._fade('idle', 0); live.add(c);
  if (amp) { mixer.update(0); for (const a of amp.arms) a[2].copy(a[0].quaternion);
    // axe « avant » du personnage vu depuis l'épaule de chaque bras (pour écarter le bras sur le côté)
    model.updateMatrixWorld(true); const mq = model.getWorldQuaternion(new THREE.Quaternion()).invert();
    model.traverse(o => { if (o.isBone && /^(Upper|Lower)Arm[LR]$/.test(o.name)) { const pq = mq.clone().multiply(o.parent.getWorldQuaternion(new THREE.Quaternion())).invert();
      amp.abd.push([o, new THREE.Vector3(0, 0, 1).applyQuaternion(pq).normalize(), o.name.endsWith('L') ? 1 : -1, /^Upper/.test(o.name) ? 1 : 0.7]); ownAdd(o); } }); }   // pose de repos (bras le long du corps)
  return c;
}
/* accessoires des champions (taille relative à un personnage de 2,9 unités) */
function buildAccessory(kind, sc) {
  const M = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, ...o }), out = [], s = sc;
  const item = (obj, on, x, y, z) => { obj.scale.setScalar(s); obj.traverse(o => { if (o.isMesh) o.castShadow = true; }); out.push({ obj, on, off: new THREE.Vector3(x * s, y * s, z * s) }); };
  if (kind === 'mineur') {
    // casque de mineur avec lampe frontale + pioche dans le dos (Champion Roche)
    const h = new THREE.Group(); h.add(new THREE.Mesh(new THREE.SphereGeometry(0.36, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), M('#e8b020', { roughness: 0.35 })));
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 20), M('#c99418')); h.add(brim);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.1, 12).rotateX(Math.PI / 2), M('#fff4c0', { emissive: '#ffe08a', emissiveIntensity: 1.6 })); lamp.position.set(0, 0.16, 0.33); h.add(lamp);
    item(h, 'head', 0, 0.36, 0.02);
    const p = new THREE.Group(), handle = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.2, 8), M('#6b4a2e')); p.add(handle);
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.1, 0.1), M('#8a8f99', { metalness: 0.6, roughness: 0.3 })); head.position.y = 0.56; p.add(head); p.rotation.z = 0.5;
    item(p, 'chest', 0, -0.05, -0.3);
  } else if (kind === 'casque') {
    // casque audio autour du cou (Championne K6)
    const hp = new THREE.Group(); const arc = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.045, 8, 24, Math.PI), M('#1a1a22')); arc.rotation.x = Math.PI / 2 + 0.3; hp.add(arc);
    for (const sx of [-1, 1]) { const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 14).rotateZ(Math.PI / 2), M('#ffd000', { roughness: 0.35 })); cup.position.set(sx * 0.3, 0, 0.02); hp.add(cup); }
    item(hp, 'chest', 0, 0.42, 0.06);
  } else if (kind === 'moustache') {
    // fausse moustache (très mal collée) + petit chapeau de « citoyen ordinaire »
    const m = new THREE.Group(); for (const sx of [-1, 1]) { const b = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), M('#1a120c')); b.scale.set(1.5, 0.55, 0.6); b.position.set(sx * 0.12, 0, 0); b.rotation.z = sx * 0.35; m.add(b); }
    item(m, 'head', 0, 0.12, 0.3);
    const hat = new THREE.Group(); const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.3, 16), M('#3a2a1a')); top.position.y = 0.15; hat.add(top); hat.add(new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 18), M('#3a2a1a')));
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.285, 0.285, 0.07, 16), M('#b6ff3a')); band.position.y = 0.05; hat.add(band); item(hat, 'head', 0, 0.42, 0.02);
  } else if (kind === 'eau') {
    // cape fluide bleue + ornement goutte d'eau dans les cheveux (Championne Eau)
    const cape = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.3, 1, 6), M('#2a9bd6', { side: THREE.DoubleSide, roughness: 0.4 }));
    const pa = cape.geometry.attributes.position; for (let i = 0; i < pa.count; i++) pa.setZ(i, -Math.pow((0.65 - pa.getY(i)) / 1.3, 2) * 0.35); pa.needsUpdate = true; cape.geometry.computeVertexNormals();
    cape.position.y = -0.62; const cg = new THREE.Group(); cg.add(cape); item(cg, 'chest', 0, 0.05, -0.22);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), M('#9ff0ff', { emissive: '#2ab4ff', emissiveIntensity: 0.6, roughness: 0.15 })); drop.scale.y = 1.4; const dg = new THREE.Group(); dg.add(drop); item(dg, 'head', 0.22, 0.32, 0.05);
  } else if (kind === 'fossile') {
    // Maître des fossiles : grand chapeau d'explorateur à bandeau de dents, barbe blanche touffue,
    // lunettes rondes dorées et une ammonite géante (fossile en spirale) portée sur le dos
    const hat = new THREE.Group(), felt = M('#b8925a', { roughness: 0.8 });
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.27, 0.31, 0.3, 18), felt); crown.position.y = 0.15; hat.add(crown);
    const dent = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 0.5), M('#8a6a3a')); dent.position.y = 0.3; hat.add(dent);
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.035, 24), felt); brim.scale.z = 0.9; hat.add(brim);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.315, 0.315, 0.07, 18), M('#4a2a14')); band.position.y = 0.05; hat.add(band);
    for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2, t = new THREE.Mesh(new THREE.ConeGeometry(0.035, 0.12, 6), M('#f4ead2')); t.position.set(Math.sin(a) * 0.32, 0.03, Math.cos(a) * 0.32); t.rotation.x = Math.PI; hat.add(t); }
    item(hat, 'head', 0, 0.4, 0.02);
    const beard = new THREE.Group(), white = M('#f2f2ee', { roughness: 0.95 });
    const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), white); b1.scale.set(1.15, 1.25, 0.75); beard.add(b1);
    const b2 = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.38, 10), white); b2.rotation.x = Math.PI; b2.position.y = -0.27; beard.add(b2);
    for (const sx of [-1, 1]) { const mu = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), white); mu.scale.set(1.6, 0.55, 0.7); mu.position.set(sx * 0.12, 0.13, 0.08); mu.rotation.z = sx * 0.3; beard.add(mu); }
    item(beard, 'head', 0, -0.02, 0.24);
    const gl = new THREE.Group(), gold = M('#e0a830', { metalness: 0.8, roughness: 0.25 });
    for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 8, 18), gold); r.position.x = sx * 0.1; gl.add(r); const lens = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), M('#fff2c0', { emissive: '#ffb030', emissiveIntensity: 0.9, transparent: true, opacity: 0.7 })); lens.position.set(sx * 0.1, 0, 0.005); gl.add(lens); }
    item(gl, 'head', 0, 0.27, 0.29);
    // l'ammonite géante : une spirale nervurée couleur pierre
    const pts = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 5, r = 0.05 + a * 0.042; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    const curve = new THREE.CatmullRomCurve3(pts), shellG = new THREE.TubeGeometry(curve, 160, 1, 10, false), pa = shellG.attributes.position;
    // le tube s'épaissit vers l'extérieur de la spirale
    for (let i = 0; i < pa.count; i++) { const seg = Math.floor(i / 11) / 160, c = curve.getPointAt(Math.min(1, seg)), k = 0.02 + seg * 0.13; pa.setXYZ(i, c.x + (pa.getX(i) - c.x) * k, c.y + (pa.getY(i) - c.y) * k, c.z + (pa.getZ(i) - c.z) * k); }
    shellG.computeVertexNormals();
    const shell = new THREE.Group(); shell.add(new THREE.Mesh(shellG, M('#c9b48a', { roughness: 0.7, flatShading: true })));
    for (let i = 0; i < 14; i++) { const a = 1.2 + i * 0.85, r = 0.05 + a * 0.042, rib = new THREE.Mesh(new THREE.TorusGeometry(0.02 + (a / (Math.PI * 5)) * 0.13, 0.012, 5, 12), M('#9a8460')); rib.position.set(Math.cos(a) * r, Math.sin(a) * r, 0); rib.rotation.set(Math.PI / 2, 0, a); shell.add(rib); }
    // à plat contre le dos et assez petite pour ne jamais dépasser de la tête
    shell.rotation.y = Math.PI; shell.scale.setScalar(0.42); const sg = new THREE.Group(); sg.add(shell);
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.06, 0.04), M('#4a2a14')); strap.position.z = 0.1; sg.add(strap);
    item(sg, 'chest', 0, -0.12, -0.4);
  } else if (kind === 'spectre') {
    // Mcrk9 (Champion Spectre) : capuche sombre ourlée de violet, longue écharpe effilochée qui flotte,
    // et un petit feu follet violet qui tourne au-dessus de son épaule
    const dark = M('#1c1228', { roughness: 0.85, side: THREE.DoubleSide }), trim = M('#8a4aff', { emissive: '#6a2ad8', emissiveIntensity: 0.8, roughness: 0.5 });
    const hood = new THREE.Group();
    const top = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 8, 0, Math.PI * 2, 0, Math.PI * 0.3), dark); hood.add(top);
    const sides = new THREE.Mesh(new THREE.SphereGeometry(0.42, 20, 8, Math.PI / 2 + 0.85, Math.PI * 2 - 1.7, Math.PI * 0.3, Math.PI * 0.34), dark); hood.add(sides);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.035, 6, 20, Math.PI * 0.95), trim); lip.rotation.set(-0.35, 0, Math.PI * 0.025); lip.position.set(0, 0.06, 0.18); lip.scale.set(1, 0.95, 1); hood.add(lip);
    const drape = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.55, 16, 1, true, Math.PI * 0.7, Math.PI * 1.6), dark); drape.position.set(0, -0.3, -0.08); hood.add(drape);
    hood.scale.set(1, 1.05, 1.08); item(hood, 'head', 0, 0.2, -0.03);
    const scarf = new THREE.Group(); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.08, 8, 22), M('#4a2a6a', { roughness: 0.8 })); ring.rotation.x = Math.PI / 2; scarf.add(ring);
    const tails = [];
    for (const sx of [-1, 1]) { const tl = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 0.9, 1, 6), M('#4a2a6a', { roughness: 0.8, side: THREE.DoubleSide })); tl.geometry.translate(0, -0.45, 0); tl.position.set(sx * 0.08, 0, -0.26); tl.rotation.x = 0.5; scarf.add(tl); tails.push({ tl, sx, base: Float32Array.from(tl.geometry.attributes.position.array) }); }
    scarf.userData.anim = t => { for (const q of tails) { const p = q.tl.geometry.attributes.position, b = q.base; for (let i = 0; i < p.count; i++) { const y = b[i * 3 + 1]; p.setZ(i, Math.sin(t * 3 + y * 5 + q.sx) * 0.07 * -y); } p.needsUpdate = true; q.tl.rotation.x = 0.55 + Math.sin(t * 1.7 + q.sx) * 0.12; } };
    item(scarf, 'chest', 0, 0.36, 0.02);
    const wisp = new THREE.Group(), inner = new THREE.Group(); wisp.add(inner);
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.26, 10), M('#e0c8ff', { emissive: '#9a5aff', emissiveIntensity: 2.6 })); flame.position.y = 0.08; inner.add(flame);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 12, 10), M('#f0e0ff', { emissive: '#b07aff', emissiveIntensity: 2.4 })); inner.add(orb);
    for (const sx of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.018, 6, 5), M('#1a0a2a')); e.position.set(sx * 0.035, 0.01, 0.08); inner.add(e); }
    wisp.userData.anim = t => { inner.position.set(Math.cos(t * 1.1) * 0.12, Math.sin(t * 2.3) * 0.08, Math.sin(t * 1.1) * 0.12); flame.scale.set(1, 1 + Math.sin(t * 9) * 0.2, 1); inner.rotation.y = -t * 1.1; };
    item(wisp, 'chest', 0.52, 0.62, -0.05);
  } else if (kind === 'elec') {
    // lunettes de protection jaunes + batterie dorsale avec antenne (Champion Électrik)
    const gg = new THREE.Group(); for (const sx of [-1, 1]) { const l = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.035, 8, 16), M('#1a1a22')); l.position.set(sx * 0.11, 0, 0); gg.add(l); const gl = new THREE.Mesh(new THREE.CircleGeometry(0.08, 16), M('#ffe14a', { emissive: '#ffd000', emissiveIntensity: 0.6 })); gl.position.set(sx * 0.11, 0, 0.01); gg.add(gl); }
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.03, 6, 24, Math.PI * 1.2), M('#1a1a22')); band.rotation.set(Math.PI / 2, 0, -0.6 + Math.PI); gg.add(band);
    item(gg, 'head', 0, 0.3, 0.27);
    const pack = new THREE.Group(); const bx = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.6, 0.25), M('#ffd000', { roughness: 0.4 })); pack.add(bx);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.12, 0.26), M('#1a1a22')); pack.add(stripe);
    const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.6, 6), M('#8a8f99', { metalness: 0.7 })); ant.position.set(0.18, 0.6, 0); pack.add(ant);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), M('#fff7a0', { emissive: '#ffd000', emissiveIntensity: 2 })); tip.position.set(0.18, 0.92, 0); pack.add(tip);
    item(pack, 'chest', 0, -0.1, -0.28);
  } else if (kind === 'acier') {
    // Krostoss (Champion Plante / Acier) : une couronne de feuilles d'acier, une liane d'acier enroulée en bandoulière
    // avec ses feuilles lumineuses, et un petit engrenage qui flotte au-dessus de son épaule
    const steel = M('#b4bec8', { metalness: 0.8, roughness: 0.25 }), leaf = M('#3ad08a', { emissive: '#1aa85a', emissiveIntensity: 0.7, roughness: 0.4 });
    const crown = new THREE.Group(); const band = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 24), steel); band.rotation.x = Math.PI / 2; crown.add(band);
    for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2, lf = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.26, 4), k % 3 ? steel : leaf); lf.position.set(Math.cos(a) * 0.3, 0.11, Math.sin(a) * 0.3); lf.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35); crown.add(lf); }
    item(crown, 'head', 0, 0.34, 0);
    const vine = new THREE.Group(), pts = []; for (let k = 0; k <= 20; k++) { const t = k / 20, a = t * Math.PI * 2; pts.push(new THREE.Vector3(Math.cos(a) * 0.3, (t - 0.5) * 0.7, Math.sin(a) * 0.24)); }
    vine.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 40, 0.03, 5, true), steel)); vine.rotation.z = 0.7;
    for (let k = 0; k < 20; k += 3) { const lf = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), leaf); lf.position.copy(pts[k]).multiplyScalar(1.12); lf.scale.set(1, 0.45, 1.6); vine.add(lf); }
    item(vine, 'chest', 0, 0.05, 0);
    const gear = new THREE.Group(), inner = new THREE.Group(); gear.add(inner);
    const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.04, 14).rotateX(Math.PI / 2), steel); inner.add(disc);
    for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2, t = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.04), steel); t.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0); t.rotation.z = a; inner.add(t); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), M('#9affc8', { emissive: '#3aff8a', emissiveIntensity: 2.2 })); core.position.z = 0.03; inner.add(core);
    gear.userData.anim = t => { inner.rotation.z = t * 1.6; inner.position.set(Math.cos(t * 0.9) * 0.08, Math.sin(t * 1.7) * 0.06, Math.sin(t * 0.9) * 0.08); };
    item(gear, 'chest', -0.52, 0.62, -0.05);
  }
  return out;
}
/** animations des personnages : complètes de près, une image sur 2 puis sur 4 plus loin, arrêtées au-delà de 400 m
 *  (et quand ils sont cachés) — à cette distance on ne voit pas la différence, mais le calcul des os coûte cher */
const _frus = new THREE.Frustum(), _pm = new THREE.Matrix4(), _sph = new THREE.Sphere();
export function updateChars(dt) {
  const cp = camera.position;
  _frus.setFromProjectionMatrix(_pm.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
  for (const c of live) {
    if (c.sleep || !c.group.visible) continue;
    const e = c.group.matrixWorld.elements, dx = e[12] - cp.x, dy = e[13] - cp.y, dz = e[14] - cp.z, d2 = dx * dx + dy * dy + dz * dz;
    let off = false;
    if (c.vlod) {   // PNJ VRoid : pas dessinés ni animés hors de l'écran ; contours et ombres seulement d'assez près
      _sph.center.set(e[12], e[13] + c.height * 0.5, e[14]); _sph.radius = c.height * 1.4 + 1;
      off = d2 > 25 && (d2 > 250000 || !_frus.intersectsSphere(_sph));   // au-delà de 500 m : plus dessinés non plus (vus de Lumibrise, ceux de la Terre l'étaient encore : ~50 ms par image)
      if (c.model.visible === off) c.model.visible = !off;
      const lvl = d2 < 2500 ? 0 : d2 < 6400 ? 1 : 2, L = c.vlod;   // < 50 m : tout ; < 80 m : sans ombre ; au-delà : sans contour
      if (lvl !== L.lvl) { L.lvl = lvl; for (const o of L.outl) o.visible = lvl < 2; for (const o of L.shad) o.castShadow = lvl < 1; }
    }
    const every = off ? 0 : d2 < 3600 ? 1 : d2 < 22500 ? 2 : d2 < 160000 ? 4 : 0;
    c._acc = (c._acc || 0) + dt; c._tick = (c._tick || 0) + 1;
    const now = every > 0 && c._tick % every === 0;
    // les os ne sont parcourus (calcul des positions) que les images où l'animation avance ; si le perso se déplace, ils suivent quand même
    if (now !== c._anim) { c._anim = now; for (const k of c.group.children) k.matrixWorldAutoUpdate = now; }
    if (!every) { c._acc = 0; continue; }
    if (!now) continue;
    c.update(Math.min(c._acc, 0.2)); c._acc = 0;
  }
}
/** Affiche / masque un personnage sans toucher à sa visibilité « d'histoire » (calque de rendu 5 = invisible) */
export function setCharActive(c, on) {
  if (c.active === on) return; c.active = on; c.sleep = !on;
  c.group.traverse(o => o.layers.set(on ? 0 : 5));
}
