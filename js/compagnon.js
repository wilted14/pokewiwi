/* ============================================================
   Compagnon 3D : Victini suit le dresseur (seulement si le joueur en possède un).
   Modèle « Victini » par adriaFranqueasa (CC-BY 4.0, voir assets/CREDITS.txt).
   Le modèle n'a pas de squelette : tout le mouvement est procédural
   (ressort amorti pour suivre, vol ondulant, inclinaison dans les virages,
   oreilles qui traînent derrière le mouvement, pirouettes de joie).
   Le joueur peut le rentrer dans sa ball ou le faire sortir (touche « comp », V par défaut) :
   le choix est gardé sur le Pokémon lui-même (m.rentre), donc dans la sauvegarde.
   ============================================================ */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { makeBall } from './balls3d.js';
import { sparkle } from './wild.js';
import { Sound } from './audio.js';

const DEX = 494;          // n° de Victini
const H = 1.2;            // hauteur à l'écran (le dresseur fait ~1,8)
const HOVER = 0.55;       // vole à cette hauteur au-dessus du sol
const FACE = 0;           // décalage d'orientation du modèle (il regarde vers +Z)

let C = null, loading = false, ownT = 0, owns = false, lastShow = false;
let ANIM = null;   // { kind: 'recall' | 'release', t, ... } : animation de rappel / de sortie en cours
const vic = p => p && p.mons ? p.mons.find(m => m.dex === DEX) : null;

function load(scene) {
  loading = true;
  new GLTFLoader().load('assets/victini/scene.gltf', gl => {
    gl.scene.updateMatrixWorld(true);
    let src = null; gl.scene.traverse(o => { if (o.isMesh && !src) src = o; });
    if (!src) return;
    // géométrie « cuite » : pieds en y = 0, hauteur 1, centrée en x/z → le shader des oreilles travaille en unités simples
    const geo = src.geometry.clone(); geo.applyMatrix4(src.matrixWorld); geo.computeBoundingBox();
    const b = geo.boundingBox, s = 1 / (b.max.y - b.min.y);
    geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); geo.scale(s, s, s);
    geo.computeBoundingSphere();
    const mat = src.material.clone(); mat.roughness = 0.7; mat.metalness = 0;
    // uArm = épaule (descente droite, descente gauche, balancier droit, balancier gauche), uTip = la même chose en plus au bout du bras (radians)
    const U = { uSway: { value: new THREE.Vector2() }, uFlap: { value: 0 }, uArm: { value: new THREE.Vector4(1.3, 1.3, 0, 0) }, uTip: { value: new THREE.Vector4(0.1, 0.1, -0.15, -0.15) } };
    // Les bras du modèle sont écartés à l'horizontale (hauteur 0,23–0,32, |x| de 0,17 à 0,38, épaule vers x = 0,17).
    // On ne les pivote pas d'un bloc (effet robot) : l'angle grandit le long du bras, qui se courbe doucement
    // vers le bas et un peu vers l'avant ; le bout (uTip) suit l'épaule avec retard, comme un bras souple.
    // Les petites ailes du dos (z ≈ -0,16) ne bougent pas.
    const HEAD = `uniform vec2 uSway; uniform float uFlap; uniform vec4 uArm; uniform vec4 uTip;
      float armW(vec3 p) { return smoothstep(0.165, 0.2, abs(p.x)) * smoothstep(-0.11, -0.07, p.z) * smoothstep(0.19, 0.22, p.y) * (1.0 - smoothstep(0.33, 0.36, p.y)); }
      vec3 armRot(vec3 v, vec3 p) {   // v : vecteur relatif à l'épaule (ou normale), p : position d'origine
        float w = armW(p); if (w <= 0.0) return v;
        float s = sign(p.x), r = s > 0.0 ? 1.0 : 0.0, t = clamp((abs(p.x) - 0.17) / 0.206, 0.0, 1.0);
        float k = 0.85 + 0.15 * t, tt = t * t * (3.0 - 2.0 * t);                    // le haut du bras tourne moins que l'avant-bras → courbe
        float a = -s * (mix(uArm.y, uArm.x, r) * k + mix(uTip.y, uTip.x, r) * tt) * w;
        float b = (mix(uArm.w, uArm.z, r) * k + mix(uTip.w, uTip.z, r) * tt) * w;
        v = vec3(v.x * cos(a) - v.y * sin(a), v.x * sin(a) + v.y * cos(a), v.z);    // descente (autour de l'axe avant-arrière)
        return vec3(v.x, v.y * cos(b) - v.z * sin(b), v.y * sin(b) + v.z * cos(b)); // balancier (autour de l'axe des épaules)
      }\n`;
    const patch = sh => {
      Object.assign(sh.uniforms, U);
      sh.vertexShader = HEAD + sh.vertexShader
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = armRot(objectNormal, position);')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
        { vec3 S = vec3(sign(position.x) * 0.17, 0.28, 0.0); if (armW(position) > 0.0) transformed = S + armRot(transformed - S, position); }
        { float w = smoothstep(0.5, 1.0, position.y); w *= w;                     // le haut (grandes oreilles en V) plie, le corps reste
          transformed.xz += uSway * w;
          transformed.x += sign(position.x) * w * uFlap * 0.06;                  // les oreilles s'écartent / se resserrent
          transformed.y -= dot(uSway, uSway) * w * 0.6; }`);
    };
    mat.onBeforeCompile = patch; mat.customProgramCacheKey = () => 'victini-body';
    const depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); depth.onBeforeCompile = patch; depth.customProgramCacheKey = () => 'victini-depth';   // l'ombre suit aussi bras et oreilles
    const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = false; mesh.customDepthMaterial = depth;
    const body = new THREE.Group(); body.add(mesh); mesh.rotation.y = FACE; mesh.position.y = -0.5; body.position.y = 0.5;   // body : roulis / tangage / écrasement
    const root = new THREE.Group(); root.add(body); root.scale.setScalar(H); root.visible = false; root.name = 'compagnon-victini';
    scene.add(root);
    C = { root, body, mesh, U, pos: new THREE.Vector3(), vel: new THREE.Vector3(), yaw: 0, yawV: 0, roll: 0, pitch: 0,
      sway: new THREE.Vector2(), swayV: new THREE.Vector2(), t: Math.random() * 10, idleT: 0, spinT: -1, spinNext: 5, hopV: 0, hop: 0,
      shown: false, pop: 0, side: 1, arm: [1.3, 1.3, 0, 0], armV: [0, 0, 0, 0], tip: [0.1, 0.1, -0.15, -0.15], tipV: [0, 0, 0, 0], armPh: 0 };
  }, undefined, () => { loading = false; });
}

const ownsVictini = p => !!vic(p);
const handOf = p => { const ty = p.tyaw || 0; return new THREE.Vector3(p.tpos.x + Math.cos(ty) * 0.35 + Math.sin(ty) * 0.25, p.tpos.y + 1.25, p.tpos.z - Math.sin(ty) * 0.35 + Math.cos(ty) * 0.25); };
/** termine tout de suite l'animation en cours (combat, bateau, changement de zone…) */
function endAnim() {
  if (!ANIM) return;
  if (ANIM.beam) { ANIM.beam.parent && ANIM.beam.parent.remove(ANIM.beam); ANIM.beam.material.dispose(); }
  if (ANIM.ball) ANIM.ball.parent && ANIM.ball.parent.remove(ANIM.ball);
  if (ANIM.kind === 'recall') { ANIM.mon.rentre = true; if (C) { C.root.visible = false; C.shown = false; } }
  if (C) { C.mesh.material.emissive.setRGB(0, 0, 0); C.mesh.material.emissiveIntensity = 1; }
  ANIM = null;
}
/** état pour le HUD : null (pas de Victini), 'in' (dans sa ball) ou 'out' (il se balade) */
export function companionStatus(p) { const m = vic(p); return m ? (m.rentre ? 'in' : 'out') : null; }
/**
 * Rentre Victini dans sa ball (rayon rouge, il rétrécit vers la main du dresseur)
 * ou le fait sortir (la ball part en cloche à côté du dresseur, s'ouvre, il jaillit).
 * Renvoie 'none' (pas de Victini), 'busy', 'in' ou 'out'.
 */
export function toggleCompanion(p) {
  const m = vic(p); if (!m) return 'none';
  if (ANIM) return 'busy';
  if (!m.rentre) {
    if (C && C.root.visible && C.shown && lastShow) {
      const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, 1, 8, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
      C.root.parent.add(beam); ANIM = { kind: 'recall', t: 0, mon: m, beam, start: C.pos.clone() }; Sound.absorb && Sound.absorb();
    } else m.rentre = true;
    return 'in';
  }
  delete m.rentre;
  if (lastShow) { ANIM = { kind: 'release', t: 0, mon: m }; Sound.throw && Sound.throw(); }
  return 'out';
}

/**
 * À appeler à chaque image.
 * o = { scene, show (le dresseur se promène à pied), ground(x, z, yRef) → hauteur du sol }
 */
export function updateCompanion(dt, p, o) {
  ownT -= dt; if (ownT <= 0) { ownT = 1; owns = ownsVictini(p); }
  lastShow = !!(o.show && p && p.tpos);
  const mon = owns ? vic(p) : null;
  const want = owns && lastShow && mon && (!mon.rentre || ANIM);
  if (!want) { endAnim(); if (C) { C.root.visible = false; C.shown = false; } return; }
  if (!C) { if (!loading) load(o.scene); return; }
  if (ANIM && animate(dt, p, o)) return;   // rappel / sortie : l'animation pilote Victini
  const rawDt = Math.max(dt, 1e-4), rdt = Math.min(rawDt, 0.25); dt = Math.min(dt, 0.05);   // rdt : la physique rattrape les images lentes (sous-pas)
  const c = C, tp = p.tpos, ty = p.tyaw || 0;
  c.t += dt;
  // vitesse du dresseur (pour savoir s'il marche, court ou attend)
  const lp = c.lastT || (c.lastT = tp.clone()), tvx0 = (tp.x - lp.x) / rawDt, tvz0 = (tp.z - lp.z) / rawDt; lp.copy(tp);
  const tSpd = Math.hypot(tvx0, tvz0), tk = tSpd > 25 ? 0 : 0.8, tvx = tvx0 * tk, tvz = tvz0 * tk;   // téléportation : pas de vitesse fantôme
  c.idleT = tSpd > 0.8 ? 0 : c.idleT + dt;
  // point visé : à côté du dresseur, un peu en arrière ; à l'arrêt, il vient se placer devant lui en biais pour le regarder
  const idle = c.idleT > 1.6;
  const sx = Math.cos(ty), sz = -Math.sin(ty), fx = Math.sin(ty), fz = Math.cos(ty);   // côté droit / devant du dresseur
  const side = idle ? 1.5 : 1.35, fwd = idle ? 1.2 : -0.7 - Math.min(tSpd, 15) * 0.05;
  let gx = tp.x + sx * side * c.side + fx * fwd, gz = tp.z + sz * side * c.side + fz * fwd;
  // trop loin (porte, téléportation, chute) : il réapparaît à côté avec un petit éclat
  if (!c.shown || Math.hypot(c.pos.x - tp.x, c.pos.z - tp.z) > 16 || Math.abs(c.pos.y - tp.y) > 8) {
    c.pos.set(gx, tp.y + HOVER + 0.6, gz); c.vel.set(0, 0, 0); c.yaw = ty; c.shown = true; c.pop = 0;
  }
  // ressort un peu sous-amorti : il dépasse légèrement puis revient, comme un être vivant
  const k = 26, damp = 2 * Math.sqrt(k) * 0.72;
  const gy = Math.max(o.ground(c.pos.x, c.pos.z, tp.y), tp.y - 0.5) + HOVER
    + Math.sin(c.t * 2.1) * 0.16 + Math.sin(c.t * 1.27 + 1) * 0.07 + c.hop;   // vol ondulant
  // + anticipation de la vitesse du dresseur (80 %) : il ne traîne pas loin derrière en pleine course
  let ax = 0, az = 0; const ns = Math.ceil(rdt / 0.02), h = rdt / ns;
  for (let i = 0; i < ns; i++) {
    ax = (gx - c.pos.x) * k + (tvx - c.vel.x) * damp; az = (gz - c.pos.z) * k + (tvz - c.vel.z) * damp; const ay = (gy - c.pos.y) * k * 0.7 - c.vel.y * damp * 0.85;
    c.vel.x += ax * h; c.vel.y += ay * h; c.vel.z += az * h; c.pos.addScaledVector(c.vel, h);
  }
  const spd = Math.hypot(c.vel.x, c.vel.z);
  // petits bonds de joie quand le dresseur court
  if (tSpd > 11 && c.hop <= 0.001 && Math.random() < dt * 1.2) c.hopV = 4.2;
  c.hopV -= 14 * dt; c.hop = Math.max(0, c.hop + c.hopV * dt); if (c.hop === 0 && c.hopV < 0) c.hopV = 0;
  // orientation : vers où il va ; à l'arrêt, vers le dresseur
  const yGoal = spd > 1.2 ? Math.atan2(c.vel.x, c.vel.z) : Math.atan2(tp.x - c.pos.x, tp.z - c.pos.z);
  let dy = yGoal - c.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  const yk = 40, yawA = dy * yk - c.yawV * 2 * Math.sqrt(yk) * 0.8; c.yawV += yawA * dt; c.yaw += c.yawV * dt;
  // pirouette de temps en temps quand on attend
  if (idle) { c.spinNext -= dt; if (c.spinNext <= 0 && c.spinT < 0) { c.spinT = 0; c.spinNext = 7 + Math.random() * 8; c.hopV = 5; } }
  let spin = 0; if (c.spinT >= 0) { c.spinT += dt / 1.1; const e = Math.min(1, c.spinT); spin = (e < 0.5 ? 4 * e * e * e : 1 - Math.pow(-2 * e + 2, 3) / 2) * Math.PI * 2; if (c.spinT >= 1) c.spinT = -1; }
  // penché dans les virages (roulis) et vers l'avant quand il file (tangage)
  const fwdA = Math.sin(c.yaw) * ax + Math.cos(c.yaw) * az, latA = Math.cos(c.yaw) * ax - Math.sin(c.yaw) * az;
  const rollG = THREE.MathUtils.clamp(-c.yawV * spd * 0.045 - latA * 0.012, -0.7, 0.7), pitchG = THREE.MathUtils.clamp(spd * 0.035 + fwdA * 0.01, -0.35, 0.55);
  const kk = 1 - Math.exp(-dt * 7); c.roll += (rollG - c.roll) * kk; c.pitch += (pitchG - c.pitch) * kk;
  // oreilles : elles traînent à l'opposé de l'accélération puis se balancent (ressort)
  const ca = Math.cos(c.yaw), sa = Math.sin(c.yaw);
  const lax = -(ca * ax - sa * az) * 0.004, laz = -(sa * ax + ca * az) * 0.004;   // accélération dans le repère du corps
  const sk = 55, sd = 2 * Math.sqrt(sk) * 0.35;
  c.swayV.x += ((THREE.MathUtils.clamp(lax, -0.22, 0.22) + Math.sin(c.t * 1.7) * 0.025) - c.sway.x) * sk * dt - c.swayV.x * sd * dt;
  c.swayV.y += ((THREE.MathUtils.clamp(laz - spd * 0.012, -0.25, 0.22)) - c.sway.y) * sk * dt - c.swayV.y * sd * dt;
  c.sway.x += c.swayV.x * dt; c.sway.y += c.swayV.y * dt;
  c.U.uSway.value.copy(c.sway); c.U.uFlap.value = Math.sin(c.t * 3.4) * (idle ? 0.5 : 0.25) + c.vel.y * 0.08;
  // bras le long du corps, souples : l'épaule traîne vers l'arrière quand il file et se balance un peu (sans régularité de métronome),
  // le bout du bras suit l'épaule avec retard (ressort plus mou) ; ils s'écartent un peu quand il monte, le bras extérieur s'ouvre en virage
  c.armPh += dt * (1.6 + Math.min(spd, 16) * 0.45);
  const back = THREE.MathUtils.clamp(spd * 0.03 + fwdA * 0.006, -0.25, 0.6);
  const amp = Math.min(0.3, spd * 0.025) * (0.75 + 0.25 * Math.sin(c.armPh * 0.37)), alt = Math.sin(c.armPh) * amp;
  const br = Math.sin(c.t * 1.3) * 0.06, bl = Math.sin(c.t * 1.3 + 0.9) * 0.06;   // respiration au repos, pas en miroir parfait
  const lift = THREE.MathUtils.clamp(c.vel.y * 0.06, -0.1, 0.3), turn = THREE.MathUtils.clamp(latA * 0.007, -0.2, 0.2);
  const armGoal = [1.3 - lift + turn + br * 0.5, 1.3 - lift - turn + bl * 0.5, back + alt + br, back - alt + bl];
  for (let i = 0; i < 4; i++) {
    const ak = 40, ad = 2 * Math.sqrt(ak) * 0.55; c.armV[i] += ((armGoal[i] - c.arm[i]) * ak - c.armV[i] * ad) * dt; c.arm[i] += c.armV[i] * dt;
    const tg = (i < 2 ? 0.1 : -0.15) - c.armV[i] * (i < 2 ? 0.08 : 0.12), tk = 30, td = 2 * Math.sqrt(tk) * 0.4;   // retard du bout du bras
    c.tipV[i] += ((tg - c.tip[i]) * tk - c.tipV[i] * td) * dt; c.tip[i] += c.tipV[i] * dt;
  }
  c.U.uArm.value.set(c.arm[0], c.arm[1], c.arm[2], c.arm[3]); c.U.uTip.value.set(c.tip[0], c.tip[1], c.tip[2], c.tip[3]);
  // écrasement / étirement selon la vitesse verticale, + « pop » d'apparition
  c.pop = Math.min(1, c.pop + dt * 3); const popS = c.pop < 1 ? 1 + Math.sin(c.pop * Math.PI) * 0.35 - (1 - c.pop) * 0.6 : 1;
  const st = THREE.MathUtils.clamp(1 + c.vel.y * 0.035, 0.85, 1.18);
  c.root.position.copy(c.pos); c.root.rotation.set(0, c.yaw + spin, 0); c.root.scale.setScalar(H * Math.max(0.05, popS));
  c.body.rotation.set(c.pitch, 0, c.roll, 'YXZ'); c.body.scale.set(1 / Math.sqrt(st), st, 1 / Math.sqrt(st));
  c.root.visible = true;
}

/* rappel et sortie de la ball ; renvoie true tant que l'animation pilote Victini */
function animate(dt, p, o) {
  const c = C, A = ANIM, hand = handOf(p), mat = c.mesh.material;
  if (A.kind === 'recall') {
    A.t += Math.min(dt, 0.1) / 0.55; const e = Math.min(1, A.t), ee = e * e;
    c.pos.lerpVectors(A.start, hand, ee * 0.85);
    c.root.position.copy(c.pos); c.root.scale.setScalar(H * Math.max(0.02, 1 - Math.pow(e, 1.4)));
    mat.emissive.setRGB(1, 0.18, 0.12); mat.emissiveIntensity = 0.4 + e * 1.6;   // il devient rouge en entrant dans la ball
    const mid = c.pos.clone().add(new THREE.Vector3(0, 0.45 * H * (1 - e), 0)), d = mid.clone().sub(hand), L = d.length();
    A.beam.position.copy(hand).addScaledVector(d, 0.5); A.beam.scale.set(1, Math.max(0.01, L), 1);
    A.beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); A.beam.material.opacity = 0.85 * (1 - e * 0.6);
    if (e >= 1) { sparkle(hand, 0.4, '#ff5a4a', 10, 2); Sound.sfx && Sound.sfx('latch', 0.45); endAnim(); return true; }
    return true;
  }
  // sortie : la ball part de la main, retombe à côté du dresseur, s'ouvre
  if (!A.ball) {
    const ty = p.tyaw || 0, tx = p.tpos.x + Math.cos(ty) * 1.5 + Math.sin(ty) * 1.2, tz = p.tpos.z - Math.sin(ty) * 1.5 + Math.cos(ty) * 1.2;
    A.from = hand; A.to = new THREE.Vector3(tx, Math.max(o.ground(tx, tz, p.tpos.y), p.tpos.y - 0.5) + 0.2, tz);
    A.ball = makeBall(A.mon.ball || 'poke', 0.14); c.root.parent.add(A.ball); c.root.visible = false;
    p.throwT = 0.5; if (p.trainer && p.trainer.play) p.trainer.play('throw');
  }
  A.t += Math.min(dt, 0.1) / 0.6; const e = Math.min(1, A.t);
  A.ball.position.lerpVectors(A.from, A.to, e); A.ball.position.y += Math.sin(e * Math.PI) * 1.1; A.ball.rotation.x += dt * 14;
  c.root.visible = false;
  if (e < 1) return true;
  sparkle(A.to.clone().add(new THREE.Vector3(0, 0.3, 0)), 0.9, '#ffffff', 18, 3.5); sparkle(A.to, 0.6, '#ffc24a', 10, 2.5);
  Sound.sfx && Sound.sfx('pop', 0.6); Sound.cry && Sound.cry(false);
  c.pos.copy(A.to); c.vel.set(0, 3, 0); c.shown = true; c.pop = 0; c.hopV = 4; c.yaw = Math.atan2(p.tpos.x - A.to.x, p.tpos.z - A.to.z);
  endAnim(); return false;   // il jaillit : la suite normale prend le relais (pop d'apparition)
}

/** pour les tests / le débogage */
export function companionState() { return C ? { pos: C.pos.clone(), visible: C.root.visible } : null; }
