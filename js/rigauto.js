/* =====================================================================
   RIG AUTOMATIQUE — donne un squelette et les animations d'un personnage Quaternius
   à un modèle 3D immobile (par ex. un dresseur venu de Sketchfab, sans os ni animation).
   1. on recopie le squelette du modèle de base et on place ses articulations sur celles du nouveau modèle
      (en tournant les os, pour que les animations d'origine gardent leur sens : bras le long du corps, etc.)
   2. chaque sommet du nouveau modèle est attaché aux os les plus proches (poids lissés, jamais à travers le corps)
   3. les animations du modèle de base sont recopiées, la hauteur des hanches mise à l'échelle
   ===================================================================== */
import { THREE } from './core.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();

/** position monde d'un os */
const wpos = (o, v = new THREE.Vector3()) => o.getWorldPosition(v);
/** place l'os directement à une position monde (sans toucher à sa rotation) */
function placeAt(bone, P) { bone.position.copy(bone.parent.worldToLocal(P.clone())); bone.updateMatrixWorld(true); }
/** tourne l'os pour que son enfant pointe vers T (puis ajuste la longueur) — l'animation garde ainsi son sens */
function aimAt(bone, child, T) {
  const A = wpos(bone), B = wpos(child), d0 = B.sub(A), d1 = T.clone().sub(A);
  if (d0.lengthSq() < 1e-12 || d1.lengthSq() < 1e-12) return;
  _q.setFromUnitVectors(d0.clone().normalize(), d1.clone().normalize());   // rotation monde à appliquer
  bone.getWorldQuaternion(_q2); _q2.premultiply(_q);                         // nouvelle orientation monde
  const pq = new THREE.Quaternion(); bone.parent.getWorldQuaternion(pq);
  bone.quaternion.copy(pq.invert().multiply(_q2)); bone.updateMatrixWorld(true);
  child.position.multiplyScalar(d1.length() / d0.length()); child.updateMatrixWorld(true);
}
/** distance d'un point à un segment */
function segDist(p, a, b) { _a.subVectors(b, a); const L = _a.lengthSq(); let t = L > 0 ? _b.subVectors(p, a).dot(_a) / L : 0; t = Math.max(0, Math.min(1, t)); return p.distanceTo(_b.copy(a).addScaledVector(_a, t)); }

/**
 * R = { src, base (modèle Quaternius dont on prend os + animations), J: articulations (unités du modèle source, Y en haut, face +Z),
 *       rigid: { motif du nom de maillage: os }, headY (au-dessus : tout suit la tête), spineOnly: motif des maillages tenus par le buste }
 * baseData = résultat de loadChar(base) ; loader = GLTFLoader
 */
export async function buildRigged(R, baseData, loader) {
  const src = (await loader.loadAsync(R.src)).scene; src.updateMatrixWorld(true);
  // le squelette du modèle de base (sans ses maillages)
  const root = SkeletonUtils.clone(baseData.gltf.scene); root.updateMatrixWorld(true);
  let baseSk = null; const drop = [];
  root.traverse(o => { if (o.isSkinnedMesh) { if (!baseSk) baseSk = o.skeleton; drop.push(o); } else if (o.isMesh) drop.push(o); });
  for (const o of drop) o.parent.remove(o);
  const B = {}; root.traverse(o => { if (o.name && !B[o.name]) B[o.name] = o; });
  /* la pose de départ du modèle de base est tordue (hanches tournées, genoux pivotés) : on se cale sur la première image
     du repos, bien droite et de face — sinon la torsion se retrouve dans le nouveau modèle (jambes qui se croisent en courant) */
  const neutral = baseData.clips.Idle_Neutral || baseData.clips.Idle;
  if (neutral) { const mx = new THREE.AnimationMixer(root); mx.clipAction(neutral).play(); mx.update(0); root.updateMatrixWorld(true); }   // (sans arrêter l action : l arrêter remettrait la pose tordue)
  // mise à l'échelle : le modèle source est ramené à la taille du modèle de base
  const srcBox = new THREE.Box3().setFromObject(src), srcH = srcBox.max.y - srcBox.min.y;
  const s = baseData.h / srcH, sj = s / (R.unit || 1), J = {}; for (const k in R.J) J[k] = new THREE.Vector3(...R.J[k]).multiplyScalar(sj);   // R.unit : taille d'une unité du modèle source dans les unités des articulations
  const oldBodyY = B.Body.position.clone();
  // 1. les articulations (tronc d'abord, puis bras et jambes)
  placeAt(B.Body, J.hips);
  const spine = [['Hips', 'Abdomen', 'abdomen'], ['Abdomen', 'Torso', 'torso'], ['Torso', 'Chest', 'chest'], ['Chest', 'Neck', 'neck'], ['Neck', 'Head', 'head'], ['Head', 'Head_end', 'headTop']];
  for (const [a, b, k] of spine) aimAt(B[a], B[b], J[k]);
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const M = v => new THREE.Vector3(v.x * sx, v.y, v.z);
    placeAt(B['Shoulder' + S], M(J.clavicle)); placeAt(B['UpperArm' + S], M(J.shoulder));
    aimAt(B['UpperArm' + S], B['LowerArm' + S], M(J.elbow)); aimAt(B['LowerArm' + S], B['Wrist' + S], M(J.wrist));
    if (R.fingers) {   // la main : paume (Middle1) puis trois phalanges qui se replient en poing (voir persos.js)
      const H = t => M(J.wrist).lerp(M(J.hand), t);
      aimAt(B['Wrist' + S], B['Middle1' + S], H(0.3)); aimAt(B['Middle1' + S], B['Middle2' + S], H(0.5));
      aimAt(B['Middle2' + S], B['Middle3' + S], H(0.68)); aimAt(B['Middle3' + S], B['Middle4' + S], H(0.84));
      // axe de repli des doigts : perpendiculaire à la main et à la normale de la paume (paume tournée vers le corps par défaut)
      const d = M(J.hand).sub(M(J.wrist)).normalize(), pn = R.palm ? new THREE.Vector3(R.palm[0] * sx, R.palm[1], R.palm[2]) : new THREE.Vector3(-sx, 0, 0);
      const ax = new THREE.Vector3().crossVectors(d, pn).normalize();
      for (const n of ['Middle2', 'Middle3', 'Middle4']) { const b = B[n + S]; b.updateMatrixWorld(true); const wq = b.getWorldQuaternion(new THREE.Quaternion()).invert(); b.userData.curl = ax.clone().applyQuaternion(wq).toArray(); }
    } else aimAt(B['Wrist' + S], B['Middle1' + S], M(J.wrist).lerp(M(J.hand), 0.45));
    placeAt(B['UpperLeg' + S], M(J.hip)); aimAt(B['UpperLeg' + S], B['LowerLeg' + S], M(J.knee)); aimAt(B['LowerLeg' + S], B['LowerLeg' + S + '_end'], M(J.ankle));
  }
  root.updateMatrixWorld(true);
  const restQ = {}; for (const n of ['Neck', 'Head']) restQ[n] = B[n].getWorldQuaternion(new THREE.Quaternion());   // orientation du cou et de la tête du modèle source (pose de liaison)
  // 2. les segments d'os (pour les poids)
  const P = n => wpos(B[n]);
  const segs = [
    ['Hips', P('Body'), P('Abdomen'), 0], ['Abdomen', P('Abdomen'), P('Torso'), 0], ['Torso', P('Torso'), P('Chest'), 0], ['Chest', P('Chest'), P('Neck'), 0],
    ['Neck', P('Neck'), P('Head'), 0], ['Head', P('Head'), P('Head_end'), 0],
  ];
  for (const [S, sx] of [['L', 1], ['R', -1]]) {
    const hand = new THREE.Vector3(J.hand.x * sx, J.hand.y, J.hand.z), toe = new THREE.Vector3(J.toe.x * sx, J.toe.y, J.toe.z);
    segs.push(['Shoulder' + S, P('Shoulder' + S), P('UpperArm' + S), sx], ['UpperArm' + S, P('UpperArm' + S), P('LowerArm' + S), sx], ['LowerArm' + S, P('LowerArm' + S), P('Wrist' + S), sx],
      ...(R.fingers ? [['Wrist' + S, P('Wrist' + S), P('Middle1' + S), sx], ['Middle1' + S, P('Middle1' + S), P('Middle2' + S), sx], ['Middle2' + S, P('Middle2' + S), P('Middle3' + S), sx],
        ['Middle3' + S, P('Middle3' + S), P('Middle4' + S), sx], ['Middle4' + S, P('Middle4' + S), hand, sx]] : [['Wrist' + S, P('Wrist' + S), hand, sx]]), ['UpperLeg' + S, P('UpperLeg' + S), P('LowerLeg' + S), sx], ['LowerLeg' + S, P('LowerLeg' + S), P('LowerLeg' + S + '_end'), sx],
      ['LowerLeg' + S, P('LowerLeg' + S + '_end'), toe, sx]);   // le pied suit le tibia (les os de pied du modèle de base sont pilotés à part)
  }
  const bones = baseSk.bones.map(b => B[b.name]), idxOf = n => bones.indexOf(B[n]);
  const spineNames = new Set(['Hips', 'Abdomen', 'Torso', 'Chest']);
  // 3. chaque maillage du modèle source devient un maillage animé par ce squelette
  const out = new THREE.Group(); out.name = 'rigged';
  const byTex = new Map();   // pour chaque texture : triangles (en coordonnées de texture) et filtre de chaque partie recolorable
  const meshes = []; src.traverse(o => { if (o.isMesh) meshes.push(o); });
  const scaleM = new THREE.Matrix4().makeScale(s, s, s), p = new THREE.Vector3();
  for (const m of meshes) {
    const geo = m.geometry.clone();
    if (m.isSkinnedMesh) {   // modèle déjà riggé (sans animations) : on fige sa pose actuelle, puis on lui donne nos os
      const ps = geo.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < ps.count; i++) { m.getVertexPosition(i, v); ps.setXYZ(i, v.x, v.y, v.z); }
      geo.deleteAttribute('skinIndex'); geo.deleteAttribute('skinWeight');
    }
    geo.applyMatrix4(new THREE.Matrix4().multiplyMatrices(scaleM, m.matrixWorld));
    const pos = geo.attributes.position, n = pos.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
    const nm = (m.material && m.material.name) + ' ' + m.name;
    const rigid = Object.entries(R.rigid || {}).find(([re]) => new RegExp(re, 'i').test(nm));
    const spineOnly = R.spineOnly && new RegExp(R.spineOnly, 'i').test(nm);
    for (let i = 0; i < n; i++) {
      p.fromBufferAttribute(pos, i);
      if (rigid || p.y > R.headY * sj) { si[i * 4] = idxOf(rigid ? rigid[1] : 'Head'); sw[i * 4] = 1; continue; }
      const mid = p.y < J.hip.y ? 0 : R.midX * sj, side = p.x > mid ? 1 : p.x < -mid ? -1 : 0;   // sous les hanches, chaque jambe ne prend que son côté
      const cand = [];
      for (const [bn, a, b, sx] of segs) {
        if (spineOnly && !spineNames.has(bn)) continue;
        if (sx && side && sx !== side) continue;   // jamais un os du côté opposé
        const d = segDist(p, a, b) / sj + 0.004; cand.push([bn, 1 / Math.pow(d, 5)]);
      }
      cand.sort((x, y) => y[1] - x[1]);
      // un même os peut apparaître deux fois (tibia + pied) : on fusionne
      const acc = new Map(); for (const [bn, w] of cand.slice(0, 5)) acc.set(bn, (acc.get(bn) || 0) + w);
      const top = [...acc.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4), tot = top.reduce((t, x) => t + x[1], 0);
      top.forEach(([bn, w], k) => { si[i * 4 + k] = idxOf(bn); sw[i * 4 + k] = w / tot; });
    }
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    if (R.parts && geo.attributes.uv) {
      const uv = geo.attributes.uv, ix = geo.index, nt = (ix ? ix.count : n) / 3, vi = k => ix ? ix.getX(k) : k;
      for (const [part, dl] of Object.entries(R.parts)) for (const d of [].concat(dl)) {   // une partie peut toucher plusieurs maillages / textures
        if (!new RegExp(d.mesh, 'i').test(nm) || !m.material.map) continue;
        const tx = m.material.map; if (!byTex.has(tx)) byTex.set(tx, { tris: {}, pix: {} });
        const E = byTex.get(tx); E.pix[part] = d.pix || 'all';
        const arr = E.tris[part] || (E.tris[part] = []);
        for (let t = 0; t < nt; t++) {
          let cy = 0; for (let j = 0; j < 3; j++) cy += pos.getY(vi(t * 3 + j)); cy /= 3 * sj;
          if (d.y && (cy < d.y[0] || cy > d.y[1])) continue;
          for (let j = 0; j < 3; j++) { const q = vi(t * 3 + j); arr.push(uv.getX(q), uv.getY(q)); }
        }
      }
    }
    const mat = m.material.clone(); mat.name = m.material.name;
    const sm = new THREE.SkinnedMesh(geo, mat); sm.name = m.name; out.add(sm);
  }
  root.add(out); root.updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);   // inverses calculées dans la pose ajustée = pose du modèle source
  out.traverse(o => { if (o.isSkinnedMesh) o.bind(skeleton, o.matrixWorld); });
  // 4. les animations : on garde les rotations, on met à l'échelle la hauteur des hanches, on retire les cibles de pieds
  const ry = B.Body.position.y / oldBodyY.y, clips = {}, anims = [];
  for (const [k, c] of Object.entries(baseData.clips)) {
    const tracks = [];
    for (const t of c.tracks) {
      const bn = t.name.split('.')[0];
      if (/^(Foot|PT)[LR]/.test(bn) || /_end$/.test(bn)) continue;
      if (R.fingers && /^(Index|Middle|Ring|Pinky|Thumb)[0-9][LR]$/.test(bn)) continue;   // doigts pilotés à la main (poing en courant)
      if (t.name.endsWith('.position')) { if (bn !== 'Body') continue;   // (les épaules aussi ont une piste de position : on garde celle du modèle)
        const t2 = t.clone(); for (let i = 0; i < t2.values.length; i++) t2.values[i] *= ry; tracks.push(t2); }
      else tracks.push(R.straightHead && /^(Neck|Head)$/.test(bn) ? t.clone() : t);   // (copie : on va les corriger sans toucher au modèle de base)
    }
    const c2 = new THREE.AnimationClip(c.name, c.duration, tracks); clips[k] = c2; anims.push(c2);
  }
  /* 5. tête droite : au repos, le cou et la tête du modèle de base penchent en avant ; sur un modèle aux proportions différentes,
     la tête pique du nez. On tourne leurs pistes pour qu'à la première image du repos, cou et tête retrouvent l'orientation du modèle source
     (les mouvements de l'animation sont gardés, seul le décalage fixe disparaît) ; R.headUp ajoute un léger redressement (radians) */
  const neu = clips.Idle_Neutral || clips.Idle;
  if (R.straightHead && neu) for (const n of ['Neck', 'Head']) {
    const mx = new THREE.AnimationMixer(root); mx.clipAction(neu).play(); mx.update(0); root.updateMatrixWorld(true);
    const Pq = B[n].parent.getWorldQuaternion(new THREE.Quaternion()), Wq = B[n].getWorldQuaternion(new THREE.Quaternion());
    const D = restQ[n].clone().multiply(Wq.invert());
    if (n === 'Head' && R.headUp) D.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -R.headUp));
    const corr = Pq.clone().invert().multiply(D).multiply(Pq), q = new THREE.Quaternion();
    for (const c of anims) for (const t of c.tracks) if (t.name === n + '.quaternion') for (let i = 0; i < t.values.length; i += 4) { q.fromArray(t.values, i).premultiply(corr); q.toArray(t.values, i); }
    mx.stopAllAction(); mx.uncacheRoot(root);
  }
  return { scene: root, animations: anims, clips, skeleton, atlases: [...byTex.keys()], recolor: byTex.size ? multiRecolorer(byTex) : null };
}

/* ---------- recoloration par parties (casquette, veste, short, sac, cheveux…) ----------
   Les parties partagent une même grande texture : on dessine leurs triangles dans l'espace de la texture (masques),
   puis on ne recolore que les pixels de ces zones qui passent le filtre de la partie (ex. le rouge de la veste, pas ses liserés blancs).
   La clarté de chaque pixel est gardée relativement à la moyenne de la zone : plis, ombres et coutures restent dessinés. */
function rgb2hsl(r, g, b) { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; if (d < 1e-6) return [0, 0, l]; const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); let h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h * 60, s, l]; }
function hsl2rgb(h, s, l) { const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return [f(0), f(8), f(4)]; }
const FILTERS = {
  dark: (h, s, l) => s < 0.35 && l < 0.5, red: (h, s, l) => s > 0.25 && (h < 40 || h > 330), grey: (h, s, l) => s < 0.3 && l < 0.6,
  light: (h, s, l) => s < 0.3 && l > 0.3, all: () => true, yellow: (h, s, l) => s > 0.3 && h > 35 && h < 70,
  blue: (h, s, l) => s > 0.12 && h > 170 && h < 260, brown: (h, s, l) => (h < 50 || h > 330) && s > 0.08 && l < 0.6,
  // frange dessinée en haut de chaque vignette de visage (4 expressions en 2 × 2)
  fringe: (h, s, l, x, y) => (h < 50 || h > 330) && s > 0.08 && l < 0.6 && ((y % 0.5) < 0.17 || (x % 0.5) < 0.07),
};
/** plusieurs textures : renvoie colors => Map(texture d'origine → texture recolorée) */
function multiRecolorer(byTex) {
  const list = [...byTex].map(([tx, E]) => [tx, makeRecolorer(tx, E.pix, E.tris)]);
  return colors => { const m = new Map(); for (const [tx, f] of list) { const t = f(colors); if (t) m.set(tx, t); } return m; };
}
function makeRecolorer(tex, defs, partTris) {
  const img = tex.image, W = img.width, H = img.height;
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d', { willReadFrequently: true });
  c.drawImage(img, 0, 0); const orig = c.getImageData(0, 0, W, H);
  const parts = {};
  for (const [part, tris] of Object.entries(partTris)) {
    c.clearRect(0, 0, W, H); c.fillStyle = '#fff';
    for (let i = 0; i < tris.length; i += 6) { c.beginPath(); c.moveTo(tris[i] * W, tris[i + 1] * H); c.lineTo(tris[i + 2] * W, tris[i + 3] * H); c.lineTo(tris[i + 4] * W, tris[i + 5] * H); c.closePath(); c.fill(); }
    const mk = c.getImageData(0, 0, W, H).data, f = FILTERS[defs[part] || 'all'], idx = [], lum = []; let sum = 0;
    for (let p = 0, o = 0; p < W * H; p++, o += 4) {
      if (mk[o + 3] < 128) continue; const hsl = rgb2hsl(orig.data[o] / 255, orig.data[o + 1] / 255, orig.data[o + 2] / 255);
      if (!f(hsl[0], hsl[1], hsl[2], (p % W) / W, Math.floor(p / W) / H)) continue; idx.push(o); lum.push(hsl[2]); sum += hsl[2];
    }
    parts[part] = { idx: Int32Array.from(idx), lum: Float32Array.from(lum), mean: idx.length ? sum / idx.length : 0.5 };
  }
  const cache = new Map();
  return colors => {
    const use = Object.keys(parts).filter(k => colors && colors[k]); if (!use.length) return null;
    const key = use.map(k => k + colors[k]).join('|'); if (cache.has(key)) return cache.get(key);
    const out = new ImageData(new Uint8ClampedArray(orig.data), W, H), d = out.data;
    for (const k of use) {
      const P = parts[k], col = new THREE.Color(colors[k]), [ht, st, lt] = rgb2hsl(col.r, col.g, col.b);
      for (let i = 0; i < P.idx.length; i++) { const l = Math.max(0.03, Math.min(0.97, lt + (P.lum[i] - P.mean) * 0.9)), rgb = hsl2rgb(ht, st, l), o = P.idx[i]; d[o] = rgb[0] * 255; d[o + 1] = rgb[1] * 255; d[o + 2] = rgb[2] * 255; }
    }
    const cv2 = document.createElement('canvas'); cv2.width = W; cv2.height = H; cv2.getContext('2d').putImageData(out, 0, 0);
    const t = new THREE.CanvasTexture(cv2); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.channel = tex.channel; t.anisotropy = 4;
    if (cache.size > 2) { const k0 = cache.keys().next().value; cache.get(k0).dispose(); cache.delete(k0); }
    cache.set(key, t); return t;
  };
}
