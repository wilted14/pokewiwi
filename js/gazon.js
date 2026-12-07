/* =====================================================================
   GAZON 3D : partout où le sol est de l'herbe, un vrai gazon pousse autour du joueur.
   - brins : « Patch of Grass » (assetfactory, licence Sketchfab Standard) — un seul brin
     (assets/gazon/brin.json + brin.png) assemblé ici en touffes
   - touffes peintes : « Grass » (Adron, CC-BY-4.0) — assets/touffes
   Le gazon est rangé par carrés de terrain (calculés une fois, gardés en mémoire) ;
   seuls les carrés proches du joueur sont affichés, et au loin les brins rentrent dans le sol.
   ===================================================================== */
import { THREE, G, camera } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { splitClumps } from './nature.js';

const CH = 8;          // côté d'un carré de terrain (m)
const RAD = 64;        // rayon du gazon autour du joueur (m)
const NEAR = 30;       // au-delà : une touffe sur trois (de loin, ça ne se voit pas)
const DENS = 4;      // touffes de brins par m²
const ACC = 0.035;     // touffes peintes par m²
const MAXB = 52000, MAXA = 3200;

let ctx = null, root = null, blades = [], accents = [], lastKey = '', ready = false;
const cache = new Map();
const U = { uTime: null, uC: { value: new THREE.Vector3() }, uR: { value: RAD } };

/* le même petit nuanceur pour tout le gazon : vent, rétrécissement au loin, éclairage doux (normales vers le ciel) */
function lawnMat(opts, remap) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1, metalness: 0, ...opts });
  if (remap) { m.userData.lo = { value: new THREE.Color(remap[0]) }; m.userData.hi = { value: new THREE.Color(remap[1]) }; }
  m.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime; sh.uniforms.uC = U.uC; sh.uniforms.uR = U.uR;
    sh.vertexShader = 'uniform float uTime;\nuniform vec3 uC;\nuniform float uR;\n' + sh.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n objectNormal = normalize(mix(objectNormal, vec3(0.0, 1.0, 0.0), 0.65));')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
        transformed *= 1.0 - smoothstep(uR * 0.8, uR, distance(ip.xz, uC.xz));
        float sway = (sin(uTime * 1.7 + ip.x * 0.31 + ip.z * 0.23) + 0.4 * sin(uTime * 3.3 + ip.x * 0.7 + ip.z * 0.5)) * 0.08 * max(position.y, 0.0) * max(position.y, 0.0);
        transformed.x += sway; transformed.z += sway * 0.6;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\n#ifndef FLAT_SHADED\n normal = normalize(vNormal);\n#endif');
    if (remap) {
      sh.uniforms.uLo = m.userData.lo; sh.uniforms.uHi = m.userData.hi;
      sh.fragmentShader = 'uniform vec3 uLo;\nuniform vec3 uHi;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
        { float L = clamp(dot(diffuseColor.rgb, vec3(0.30, 0.59, 0.11)) * 1.75, 0.0, 1.0); diffuseColor.rgb = mix(uLo, uHi, L); }`);
    }
    if (m.alphaTest > 0) sh.fragmentShader = sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec2 ts = vec2(textureSize(map, 0)), du = dFdx(vMapUv * ts), dv = dFdy(vMapUv * ts); diffuseColor.a *= 1.0 + 0.32 * max(0.0, 0.5 * log2(max(dot(du, du), dot(dv, dv)))); }`);
  };
  m.customProgramCacheKey = () => 'gazon' + (remap ? 'R' : '') + (m.alphaTest > 0 ? 'A' : '');
  return m;
}

function rng(seed) { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }

/* une touffe = quelques brins du gazon, tournés et penchés au hasard (hauteur ≈ 1 : l'instance la met à l'échelle) */
function bladeTuft(B, seed) {
  const base = new THREE.BufferGeometry();
  base.setAttribute('position', new THREE.Float32BufferAttribute(B.pos, 3)); base.setAttribute('normal', new THREE.Float32BufferAttribute(B.nor, 3));
  base.setAttribute('uv', new THREE.Float32BufferAttribute(B.uv, 2)); base.setIndex(B.idx);
  base.translate(0.15, 0.05, 0.05); base.scale(0.5, 1 / 16, 0.5);   // brin d'origine : 16 unités de haut ; même finesse que dans le gazon d'origine
  const R = rng(seed), parts = [];
  for (let i = 0; i < 9; i++) {
    const g = base.clone(), a = R() * Math.PI * 2, d = Math.sqrt(R()) * 0.2, h = 0.6 + R() * 0.5;
    g.scale(0.85 + R() * 0.4, h, 0.85 + R() * 0.4); g.rotateX((R() - 0.5) * 0.25); g.rotateY(a); g.translate(Math.cos(a) * d, 0, Math.sin(a) * d); parts.push(g);
  }
  return mergeGeometries(parts);
}

export async function loadGazon() {
  if (blades.length) return true;   // déjà chargé (aventure et mode libre)
  try {
    const tl = new THREE.TextureLoader();
    const [B, tex, adron] = await Promise.all([fetch('assets/gazon/brin.json').then(r => r.json()), tl.loadAsync('assets/gazon/brin.png'), new GLTFLoader().loadAsync('assets/touffes/scene.gltf')]);
    tex.colorSpace = THREE.SRGBColorSpace;
    const bMat = lawnMat({ map: tex }, ['#245219', '#a6d464']);
    blades = [1, 2, 3].map(k => ({ geo: bladeTuft(B, k * 977), mat: bMat }));
    // touffes peintes : chaque bande d'herbe (lambert6) et chaque rosette (lambert7) devient une pièce, posée au sol
    adron.scene.updateMatrixWorld(true); const byMat = new Map();
    adron.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
      const e = byMat.get(o.material.name) || { mat: o.material, geos: [] }; e.geos.push(g); byMat.set(o.material.name, e); });
    for (const [name, e] of byMat) {
      const src = e.mat; if (src.map) src.map.colorSpace = THREE.SRGBColorSpace;
      const mat = lawnMat({ map: src.map, alphaTest: 0.3 });
      const pieces = name === 'lambert6' ? e.geos.map(g => { g.computeBoundingBox(); const b = g.boundingBox; return { geo: g, h: b.max.y - b.min.y }; })
        : splitClumps(mergeGeometries(e.geos), 0.05).filter(c => c.tris >= 4);
      const big = pieces.sort((a, b) => b.h - a.h).slice(0, 3);
      for (const p of big) {
        const g = p.geo; g.computeBoundingBox(); const b = g.boundingBox, c = b.getCenter(new THREE.Vector3()), s = (name === 'lambert6' ? 1.0 : 0.75) / Math.max(0.01, b.max.y - b.min.y);
        g.translate(-c.x, -b.min.y, -c.z); g.scale(s, s, s); accents.push({ geo: g, mat });
      }
    }
    return true;
  } catch (e) { console.warn('Gazon 3D indisponible', e); blades = []; accents = []; return false; }
}

/* ctx : { ok(lx, lz) : herbe ici ?, h(lx, lz) : hauteur du sol, RX, RZ } */
export function initGazon(scene, c) {
  if (!blades.length) return;
  ctx = c; U.uTime = G.uTime; root = new THREE.Group(); root.name = 'gazon'; root.visible = false; scene.add(root);
  const mk = (p, max) => { const im = new THREE.InstancedMesh(p.geo, p.mat, max); im.count = 0; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = true; im.userData.noToon = true; im.userData.noFloor = true; im.userData.foliage = true; im.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3).fill(1), 3); root.add(im); return im; };
  blades = blades.map(p => ({ ...p, im: mk(p, Math.ceil(MAXB / blades.length)) }));
  accents = accents.map(p => ({ ...p, im: mk(p, Math.ceil(MAXA / Math.max(1, accents.length))) }));
  ready = true;
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), V = new THREE.Vector3(), S = new THREE.Vector3(), E = new THREE.Euler();
function chunkAt(cx, cz) {
  const key = cx + ',' + cz; let ch = cache.get(key); if (ch) return ch;
  const R = rng((cx * 73856093) ^ (cz * 19349663)), b = blades.map(() => []), a = accents.map(() => []), bc = blades.map(() => []), ac = accents.map(() => []);
  const put = (arr, col, lx, lz, s, sy, k) => { col.push(k * (0.97 + R() * 0.06), k, k * (0.9 + R() * 0.1)); V.set(ctx.RX + lx, ctx.h(lx, lz) - 0.06, ctx.RZ + lz); Q.setFromEuler(E.set(0, R() * Math.PI * 2, 0)); S.set(s, sy, s); M.compose(V, Q, S); for (let k = 0; k < 16; k++) arr.push(M.elements[k]); };
  const nb = Math.round(CH * CH * DENS), na = Math.max(0, Math.round(CH * CH * ACC + R() - 0.5));
  for (let i = 0; i < nb; i++) { const lx = (cx + R()) * CH, lz = (cz + R()) * CH; if (!ctx.ok(lx, lz)) continue; const s = 0.75 + R() * 0.5; const j = i % b.length; put(b[j], bc[j], lx, lz, s, s * (0.55 + R() * 0.35), 0.78 + R() * 0.32); }
  for (let i = 0; i < na && a.length; i++) { const lx = (cx + R()) * CH, lz = (cz + R()) * CH; if (!ctx.ok(lx, lz)) continue; const s = 0.8 + R() * 0.6; const j = Math.floor(R() * a.length); put(a[j], ac[j], lx, lz, s, s, 0.9 + R() * 0.2); }
  ch = { b: b.map(x => new Float32Array(x)), a: a.map(x => new Float32Array(x)), bc: bc.map(x => new Float32Array(x)), ac: ac.map(x => new Float32Array(x)) };
  if (cache.size > 3000) cache.delete(cache.keys().next().value);
  cache.set(key, ch); return ch;
}

/* à chaque image : show = le joueur est dehors, dans la région, en style « nouveau » */
export function updateGazon(px, pz, show, c) {
  if (!ready) return;
  if (c && c !== ctx) { ctx = c; cache.clear(); lastKey = ''; }   // autre terrain (une île) : on repart de zéro
  root.visible = show; if (!show) return;
  U.uC.value.set(px, 0, pz);
  // performance : seuls les carrés devant la caméra (avec une marge) sont remplis — derrière, le gazon n'était jamais vu mais toujours dessiné
  camera.getWorldDirection(V); const fl = Math.hypot(V.x, V.z), fx = fl > 0.2 ? V.x / fl : 0, fz = fl > 0.2 ? V.z / fl : 0, look = fl > 0.2;
  const half = Math.atan(Math.tan(camera.fov * Math.PI / 360) * Math.max(1, camera.aspect)) + 0.5, cosH = Math.cos(Math.min(Math.PI, half)), ccx = camera.position.x - ctx.RX - fx * 10, ccz = camera.position.z - ctx.RZ - fz * 10;   // sommet du cône un peu derrière la caméra : marge
  const yawB = look ? Math.round(Math.atan2(fx, fz) / (Math.PI / 12)) : 'x';
  const lx = px - ctx.RX, lz = pz - ctx.RZ, cx0 = Math.floor(lx / CH), cz0 = Math.floor(lz / CH), key = cx0 + ',' + cz0 + ',' + yawB + ',' + Math.floor(ccx / CH) + ',' + Math.floor(ccz / CH);   // la caméra compte aussi (après une téléportation, elle arrive après le joueur)
  if (key === lastKey) return; lastKey = key;
  const n = Math.ceil(RAD / CH) + 1, fills = [...blades, ...accents].map(p => ({ p, k: 0 }));
  for (let dz = -n; dz <= n; dz++) for (let dx = -n; dx <= n; dx++) {
    const cx = cx0 + dx, cz = cz0 + dz, mx = (cx + 0.5) * CH - lx, mz = (cz + 0.5) * CH - lz; if (mx * mx + mz * mz > (RAD + CH * 0.75) ** 2) continue;
    if (look) { const vx = (cx + 0.5) * CH - ccx, vz = (cz + 0.5) * CH - ccz, vl = Math.hypot(vx, vz); if (vl > CH * 2.5 && (vx * fx + vz * fz) / vl < cosH) continue; }   // hors du champ de la caméra
    const ch = chunkAt(cx, cz), part = mx * mx + mz * mz > NEAR * NEAR ? 3 : 1;
    const cols = [...ch.bc, ...ch.ac];
    [...ch.b, ...ch.a].forEach((arr, j) => { const f = fills[j], im = f.p.im, room = im.instanceMatrix.count - f.k; const nn = Math.min(room, Math.ceil(arr.length / 16 / (j < ch.b.length ? part : 1))); if (nn > 0) { im.instanceMatrix.array.set(arr.subarray(0, nn * 16), f.k * 16); im.instanceColor.array.set(cols[j].subarray(0, nn * 3), f.k * 3); f.k += nn; } });
  }
  for (const f of fills) { f.p.im.count = f.k; f.p.im.instanceMatrix.needsUpdate = true; f.p.im.instanceColor.needsUpdate = true; }
}
/** à appeler si le terrain change (nouveau style, zone débloquée…) */
export function resetGazon() { cache.clear(); lastKey = ''; }
