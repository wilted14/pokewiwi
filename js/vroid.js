/* =====================================================================
   PNJ VRoid (modèles CC0 du projet VRoid, assets/persos/vroid, préparés par outils/vroid-prep.html)
   - les animations des personnages Quaternius sont recopiées sur le squelette VRoid (« retargeting ») :
     on prend, pour chaque os, sa rotation dans le monde par rapport à une pose de référence, et on l'applique à l'os VRoid
   - matériaux « anime » éclairés (ombre en aplats), recoloration des cheveux, haut, bas, chaussures…
   - visage vivant : clignement des yeux, expressions (joie, colère, tristesse, amusement) et bouche qui parle
   ===================================================================== */
import { THREE } from './core.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';

/* os Quaternius → os VRoid (le bassin Quaternius s'appelle « Body ») */
const MAP = { Body: 'J_Bip_C_Hips', Abdomen: 'J_Bip_C_Spine', Torso: 'J_Bip_C_Chest', Chest: 'J_Bip_C_UpperChest', Neck: 'J_Bip_C_Neck', Head: 'J_Bip_C_Head' };
for (const S of ['L', 'R']) {
  Object.assign(MAP, { ['Shoulder' + S]: `J_Bip_${S}_Shoulder`, ['UpperArm' + S]: `J_Bip_${S}_UpperArm`, ['LowerArm' + S]: `J_Bip_${S}_LowerArm`, ['Wrist' + S]: `J_Bip_${S}_Hand`,
    ['UpperLeg' + S]: `J_Bip_${S}_UpperLeg`, ['LowerLeg' + S]: `J_Bip_${S}_LowerLeg` });
  for (const [q, v] of [['Index', 'Index'], ['Middle', 'Middle'], ['Ring', 'Ring'], ['Pinky', 'Little'], ['Thumb', 'Thumb']]) for (let i = 1; i <= 3; i++) MAP[q + i + S] = `J_Bip_${S}_${v}${i}`;
}
/* pour aligner les directions des os (bras le long du corps → bras en T du modèle VRoid) : os → os « enfant » visé */
const AIM = {};
for (const S of ['L', 'R']) {
  // (pas les clavicules : celles des modèles Quaternius montent en biais, recopiées elles haussaient les épaules et cachaient le cou)
  Object.assign(AIM, { ['UpperArm' + S]: 'LowerArm' + S, ['LowerArm' + S]: 'Wrist' + S, ['Wrist' + S]: 'Middle1' + S,
    ['UpperLeg' + S]: 'LowerLeg' + S, ['LowerLeg' + S]: ['Foot' + S, `J_Bip_${S}_Foot`] });
  for (const q of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb']) { AIM[q + 1 + S] = q + 2 + S; AIM[q + 2 + S] = q + 3 + S; }
}
const F = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI), Fi = F.clone().invert();   // VRM 0 regarde vers -Z, Quaternius vers +Z
const wq = o => o.getWorldQuaternion(new THREE.Quaternion()), wp = o => o.getWorldPosition(new THREE.Vector3());

/** recopie les animations du modèle de base sur le modèle VRoid (scène VRM sans pivot) ; renvoie les clips par nom */
function retarget(vrm, base) {
  const src = SkeletonUtils.clone(base.gltf.scene), SB = {}; src.traverse(o => { if (o.name) SB[o.name] = o; });
  const TB = {}; vrm.traverse(o => { if (o.name) TB[o.name] = o; });
  vrm.updateMatrixWorld(true);
  const restT = {}, posT = {}; for (const n in TB) { restT[n] = wq(TB[n]); posT[n] = wp(TB[n]); }
  // pose de référence de la source : 1re image du repos, bien droite et de face
  const mx = new THREE.AnimationMixer(src); const ref = base.clips.Idle_Neutral || base.clips.Idle;
  const refAct = mx.clipAction(ref); refAct.play(); mx.update(0); src.updateMatrixWorld(true);
  const Rp = {}; let lastAlign = {};
  for (const s in MAP) {
    if (!SB[s] || !TB[MAP[s]]) continue;
    let al = new THREE.Quaternion();
    const aim = AIM[s];
    if (aim) {
      const [sc, tc] = Array.isArray(aim) ? aim : [aim, MAP[aim]];
      if (SB[sc] && TB[tc]) {
        const ds = wp(SB[sc]).sub(wp(SB[s])).normalize(), dt = posT[tc].clone().sub(posT[MAP[s]]).applyQuaternion(Fi).normalize();
        if (ds.lengthSq() > 0.5 && dt.lengthSq() > 0.5) al.setFromUnitVectors(ds, dt);
      } else if (lastAlign[s.replace(/\d/, m => m - 1)]) al.copy(lastAlign[s.replace(/\d/, m => m - 1)]);
    } else if (/[23][LR]$/.test(s)) { const p = s.replace(/(\d)([LR])$/, (_, d, S) => (d - 1) + S); if (lastAlign[p]) al.copy(lastAlign[p]); }   // dernière phalange : comme la précédente
    lastAlign[s] = al; Rp[s] = al.clone().multiply(wq(SB[s])).invert();   // (rotation de référence corrigée)⁻¹
  }
  const hipRef = wp(SB.Body), hipT = posT.J_Bip_C_Hips, k = hipT.y / Math.max(0.01, hipRef.y);
  const hipParentInv = TB.J_Bip_C_Hips.parent.matrixWorld.clone().invert();
  refAct.stop();
  // ordre de parcours du squelette cible (parents d'abord)
  const order = []; vrm.traverse(o => { if (o.isBone || TB[o.name] === o) order.push(o); });
  const inv = {}; for (const s in Rp) inv[MAP[s]] = s;
  const clips = {}, W = new Map(), _q = new THREE.Quaternion(), _d = new THREE.Quaternion();
  for (const name in base.clips) {
    const clip = base.clips[name], act = mx.clipAction(clip); act.play();
    const fps = 30, n = Math.max(2, Math.round(clip.duration * fps) + 1), times = new Float32Array(n);
    const qv = {}; for (const t in inv) qv[t] = new Float32Array(n * 4); const pv = new Float32Array(n * 3);
    for (let f = 0; f < n; f++) {
      const t = Math.min(clip.duration, f / fps); times[f] = t; act.time = t; mx.update(0); src.updateMatrixWorld(true);
      W.clear();
      for (const o of order) {
        const pW = W.get(o.parent) || (o.parent ? wq(o.parent) : new THREE.Quaternion());
        const s = inv[o.name];
        if (s) {
          _d.copy(wq(SB[s])).multiply(Rp[s]);           // rotation « monde » de l'os depuis la pose de référence (repère Quaternius)
          _d.premultiply(F).multiply(Fi);                // → repère VRoid
          const w = _d.clone().multiply(restT[o.name]); W.set(o, w);
          _q.copy(pW).invert().multiply(w); _q.toArray(qv[o.name], f * 4);
        } else W.set(o, pW.clone().multiply(o.quaternion));
      }
      const d = wp(SB.Body).sub(hipRef).multiplyScalar(k).applyQuaternion(F);
      hipT.clone().add(d).applyMatrix4(hipParentInv).toArray(pv, f * 3);
    }
    act.stop();
    const tracks = Object.keys(qv).map(t => new THREE.QuaternionKeyframeTrack(`${t}.quaternion`, times, qv[t]));
    tracks.push(new THREE.VectorKeyframeTrack('J_Bip_C_Hips.position', times, pv));
    clips[name] = new THREE.AnimationClip(name, clip.duration, tracks);
  }
  // remet le squelette cible au repos (les calculs ne l'ont pas touché, par sécurité)
  return clips;
}

/* ---------- matériaux : aplats « anime » éclairés par la scène ---------- */
let grad = null;
const gradient = () => grad || (grad = (() => { const t = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 222, 222, 222, 255, 255, 255, 255, 255]), 3, 1); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })());
/* noms courts des matériaux (pour les couleurs des PNJ) */
const ALIAS = [[/HairBack|_HAIR/, 'Hair'], [/Tops|Onepice|Onepiece/, 'Tops'], [/Bottoms/, 'Bottoms'], [/Shoes/, 'Shoes'], [/Accessory/, 'Accessory'], [/Face_00_SKIN|Body_00_SKIN/, 'Skin'], [/EyeIris/, 'Eyes'], [/FaceBrow/, 'Brows']];
function toonize(root) {
  const done = new Map();
  root.traverse(o => {
    if (!o.isMesh) return; const m0 = o.material;
    if (!done.has(m0)) {
      const face = /_FACE|_EYE/.test(m0.name);
      const m = new THREE.MeshToonMaterial({ map: m0.map, color: m0.color, gradientMap: gradient(), transparent: m0.transparent, alphaTest: m0.alphaTest, side: m0.side, depthWrite: m0.depthWrite });
      // le visage reste lumineux (pas d'ombre dure sur les yeux), légère lueur propre pour garder les couleurs vives des modèles VRoid
      m.emissive = new THREE.Color(m0.color).multiplyScalar(face ? 0.45 : 0.16); m.emissiveMap = m0.map;
      const al = ALIAS.find(([re]) => re.test(m0.name)); m.name = al ? al[1] : m0.name; m.userData.src = m0.name;
      done.set(m0, m);
    }
    o.material = done.get(m0); o.castShadow = true;
    if (/_FACE|_EYE/.test(o.material.userData.src)) o.userData.noOutline = true;   // pas de contour autour des cils, sourcils, reflets
  });
}
/* recoloration : on garde le dessin de la texture (en niveaux de gris) et on le teinte avec la couleur demandée */
const grayCache = new Map();
function grayMap(tex) {
  if (grayCache.has(tex)) return grayCache.get(tex);
  const im = tex.image, w = im.width, h = im.height, cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d'); g.drawImage(im, 0, 0); const id = g.getImageData(0, 0, w, h), d = id.data;
  let sum = 0, cnt = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { sum += 0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]; cnt++; }
  const k = 225 / Math.max(1, sum / Math.max(1, cnt));
  for (let i = 0; i < d.length; i += 4) { const l = Math.min(255, (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) * k); d[i] = d[i + 1] = d[i + 2] = l; }
  g.putImageData(id, 0, 0);
  const t = new THREE.CanvasTexture(cv); t.flipY = tex.flipY; t.colorSpace = tex.colorSpace; t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.userData.shared = true;
  grayCache.set(tex, t); return t;
}
/** teinte un matériau (déjà propre au PNJ) */
export function tintVroid(m, col) {
  if (!m.map) { m.color.set(col); return; }
  if (m.name === 'Skin' || m.name === 'Eyes') { m.color.set(col); m.emissive.copy(m.color).multiplyScalar(m.name === 'Skin' ? 0.4 : 0.4); return; }   // peau, yeux : teinte douce de la texture d'origine
  const g = grayMap(m.userData.origMap || m.map); m.userData.origMap = m.userData.origMap || m.map;
  m.map = g; m.emissiveMap = g; m.color.set(col); m.emissive.set(col).multiplyScalar(0.16); m.needsUpdate = true;
}

/** charge un PNJ VRoid : { gltf: { scene }, h, minY, clips, vrm: { expr } } */
export async function loadVroid(name, base, loader) {
  const [g, meta] = await Promise.all([loader.loadAsync(`assets/persos/vroid/${name}.glb`), fetch(`assets/persos/vroid/${name}.json`).then(r => r.json())]);
  const vrm = g.scene; toonize(vrm);
  const clips = retarget(vrm, base);
  const root = new THREE.Group(); root.name = 'vroid_' + name; const piv = new THREE.Group(); piv.quaternion.copy(F); piv.add(vrm); root.add(piv);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3(); root.traverse(o => { if (o.isSkinnedMesh) { o.computeBoundingBox(); box.union(o.boundingBox.clone().applyMatrix4(o.matrixWorld)); } });
  // taille : les modèles VRoid n'ont pas tous la même stature (cheveux, oreilles…) ; on les met tous à la même hauteur d'yeux
  // (tête à 2,54 unités une fois le personnage mis à l'échelle du jeu, un peu plus haut que la tête du joueur)
  let head = null; root.traverse(o => { if (!head && o.isBone && /head/i.test(o.name) && !/end|top|sec/i.test(o.name)) head = o; });
  const hy = head ? head.getWorldPosition(new THREE.Vector3()).y - box.min.y : 0, h = hy > 0.5 ? hy * 2.9 / 2.54 : 1.62;
  return { gltf: { scene: root, animations: Object.values(clips) }, h, minY: box.min.y, clips, rig: { noChibi: true, vrm: true }, vrm: { expr: meta.expr, name } };
}

/* ---------- tenue VRoid d'un PNJ décrit pour les anciens personnages Quaternius ---------- */
/* couleurs des anciens modèles : quel matériau = haut, bas, cheveux, accessoire */
const QK = {
  worker: { top: 'Worker_Vest', bottom: 'Worker_Orange', acc: 'Worker_Yellow' }, man: { top: 'Shirt', bottom: 'Pants', hair: 'Hair' },
  woman1: { top: 'White', bottom: 'Orange', hair: 'Hair_Blond' }, woman3: { top: 'Shirt', bottom: 'Pants', hair: 'Hair', acc: 'Jacket' },
  dress: { top: 'Dress', bottom: 'Dress', hair: 'Hair' }, casual: { top: 'LightBrown', bottom: 'LightBlue', hair: 'Hair', acc: 'Red_Dark' },
  hoodie: { top: 'Purple', bottom: 'LightBlue', hair: 'Hair' }, adventurer: { top: 'Green', bottom: 'LightGreen', acc: 'Brown' },
  adventurer2: { top: 'LightGreen', bottom: 'Green' }, swat: { top: 'Swat', bottom: 'Swat' },
};
const POOL = { M: ['basem', 'samplec', 'fumiriya', 'hairm', 'samplec', 'basem', 'fumiriya'], F: ['shino', 'shibu', 'vivi', 'vita', 'victoria', 'basef', 'hairf'] };   // (le garçon au sweat, plus jeune, un peu moins souvent)
const HAIRS = ['#2b1d14', '#3e2718', '#6b3f26', '#a8482a', '#f0c878', '#1d1d22', '#8a5a32', '#c9a04a', '#4a3a6a', '#2a3a5a'];
const SKINS = ['#ffffff', '#fff2ea', '#ffe6d8', '#f6d2bd', '#e9bc9c', '#c99a7a'];
const SHOES = ['#2a2a33', '#5a3a28', '#f2f2f2', '#3a4a6a', '#7a2a2a'];
/* la Team Pflicht : on la reconnaît à ses violets ; elle portera du violet et du noir */
const PFLICHT = new Set(['#6b2fa0', '#4a1f6e', '#2b1240', '#1a0b2a', '#3a1460', '#8b2fd0']);
const FEM = /Germaine|Clémence|Ulrike|Kaede|Aiko|Mia\b|Ursula|Maëlys|Ingrid|Sophie|Ingénieure|Électricienne|Infirmière|Pharmacienne|Championne|Cheffe/;
const MASC = /Kenji|Yann|Edgar|Sethi|Nils\b/;
const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
/** convertit { model: 'worker', colors: { Worker_Vest: … } } en { model: 'vr_basem', colors: { Tops: …, Bottoms: …, Hair: … } } */
export function vroidLook(def, CHAR_MODELS) {
  const q = def.model || 'casual', cols = def.colors || {}, K = QK[q] || {}, nom = def.nom || '', h = hash(q + JSON.stringify(cols) + (def.scale || 1) + nom);
  // le prénom et le métier priment sur l'ancien modèle (une « Pharmacienne » est une femme même si elle portait un modèle d'homme)
  const sexe = FEM.test(nom) ? 'F' : MASC.test(nom) ? 'M' : (CHAR_MODELS[q] && CHAR_MODELS[q].sexe) || 'M';
  const pf = Object.values(cols).some(c => PFLICHT.has(String(c).toLowerCase()));
  const chef = pf && (def.scale || 1) > 1.02;
  let pool = POOL[sexe];
  const blouse = pf && /^#f[0-9a-f]f[0-9a-f]f[0-9a-f]$/i.test(cols[K.top] || '');   // chercheurs de la Team : blouse blanche
  if (pf && sexe === 'F') pool = blouse ? ['basef', 'shino'] : ['darkness'];   // les femmes de la Team : la cape « gothique » (les autres tenues gardent des bas colorés peints sur la peau)
  else if (chef) pool = ['basem', 'fumiriya', 'samplec'];   // les chefs : des adultes (pas le garçon au sweat)
  const model = 'vr_' + (def.vr || pool[h % pool.length]);
  const colors = {};
  const top = cols[K.top], bottom = cols[K.bottom], hair = cols[K.hair], acc = cols[K.acc];
  if (top) colors.Tops = top; if (bottom) colors.Bottoms = bottom; if (acc) colors.Accessory = acc;
  colors.Hair = hair || HAIRS[(h >>> 4) % HAIRS.length];
  colors.Skin = SKINS[(h >>> 8) % SKINS.length];
  colors.Shoes = SHOES[(h >>> 12) % SHOES.length];
  if (pf) {   // grands chefs (plus grands) : noir avec du violet ; sbires : haut violet, bas noir ; chercheurs : blouse blanche, bas noir
    Object.assign(colors, blouse ? { Tops: top, Bottoms: '#17131c', Accessory: '#5b2a8c', Shoes: '#141018' } : chef ? { Tops: '#1b1522', Bottoms: '#3d1a66', Accessory: '#5b2a8c', Shoes: '#141018' } : { Tops: '#5b2a8c', Bottoms: '#17131c', Accessory: '#17131c', Shoes: '#141018' });
  }
  return { ...def, model, colors, vr: undefined, orig: q };
}

/* ---------- le visage ---------- */
const EMO = ['joy', 'angry', 'sorrow', 'fun'];
const VOW = ['a', 'i', 'u', 'e', 'o'];
/** contrôleur du visage d'un PNJ cloné : clignements, expressions, bouche qui parle */
export function vroidFace(model, data) {
  const meshes = {}; model.traverse(o => { const m = o.isMesh && /^m(\d+)_/.exec(o.name); if (m && o.morphTargetInfluences) (meshes[m[1]] ||= []).push(o); });
  const E = data.vrm.expr, w = {}; for (const k of [...EMO, ...VOW, 'blink']) w[k] = 0;
  const tgt = {}; let emo = null, emoT = 0, blinkT = 1 + Math.random() * 3, blink = 0, mouthT = 0, vow = 'a', vowK = 0;
  const apply = () => {
    for (const list of Object.values(meshes)) for (const o of list) o.morphTargetInfluences.fill(0);
    for (const k in w) { if (w[k] <= 0.001 || !E[k]) continue; for (const [mi, idx, ww] of E[k]) for (const o of meshes[mi] || []) o.morphTargetInfluences[idx] = Math.min(1, o.morphTargetInfluences[idx] + ww * w[k]); }
  };
  return {
    /** expression pendant sec secondes (joy, angry, sorrow, fun) */
    set(name, sec = 1.6, amount = 1) { emo = name; emoT = sec; for (const k of EMO) tgt[k] = k === name ? amount : 0; },
    /** expression selon le geste joué */
    onAnim(a) {
      const m = { wave: ['joy', 1.8], cheer: ['joy', 2], talk: ['fun', 1.4, 0.7], no: ['angry', 1.8], hit: ['sorrow', 1.2], ko: ['sorrow', 3], throw: ['angry', 0.9, 0.6] }[a];
      if (m) this.set(m[0], m[1], m[2] ?? 1);
    },
    update(dt, speaking) {
      if (emoT > 0) { emoT -= dt; if (emoT <= 0) for (const k of EMO) tgt[k] = 0; }
      const e = 1 - Math.exp(-10 * dt);
      for (const k of EMO) w[k] += ((tgt[k] || 0) - w[k]) * e;
      // clignement (pas pendant un grand sourire : les yeux sont déjà fermés en « ^^ »)
      blinkT -= dt; if (blinkT <= 0) { blink = 0.16; blinkT = 2 + Math.random() * 3.5; }
      if (blink > 0) { blink -= dt; const t = 1 - Math.abs(blink / 0.08 - 1); w.blink = Math.max(0, Math.min(1, t)) * (1 - Math.min(1, w.joy * 1.5)); } else w.blink = 0;
      // la bouche : des voyelles qui s'enchaînent tant que le texte s'écrit
      mouthT -= dt; if (speaking && mouthT <= 0) { mouthT = 0.07 + Math.random() * 0.09; vow = VOW[Math.floor(Math.random() * 5)]; vowK = 0.45 + Math.random() * 0.55; }
      const mt = speaking ? vowK * (1 - 0.5 * Math.min(1, w.joy + w.fun)) : 0;
      for (const v of VOW) w[v] += ((v === vow ? mt : 0) - w[v]) * (1 - Math.exp(-22 * dt));
      apply();
    },
  };
}
