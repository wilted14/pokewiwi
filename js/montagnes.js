/* =====================================================================
   MONTAGNES 3D : trois modèles scannés / sculptés, allégés pour le web
   (outils/reduire-montagne.cjs : ~26 000 triangles de près, ~6 500 de loin,
   texture 2048 px) — voir assets/montagnes/license.txt
     mont   : « Mountain » (WeSVa)                      — massif moussu, large et trapu
     pic    : « Peak, cliff, mountain, rock » (Metazeon) — grande arête de roche grise
     chaine : « Mountain Range 01 » (solararchitect)    — chaîne entière, pour les lointains
   Le pic et la chaîne étaient des tuiles coupées net sur leurs bords :
   outils/fermer-montagne.cjs en fait des montagnes entières (le versant du
   pic est doublé par symétrie, les bords retombent jusqu'au sol) — on peut
   donc les poser n'importe où sans tranche visible.
   Chaque modèle est large de 1 (base à y = 0 ; le pic est profond de 2) : on
   le pose avec une échelle en mètres. Les trois textures sont ramenées à la
   même teinte moyenne (gris-roche un peu chaud) pour aller ensemble.
   ===================================================================== */
import { THREE, G } from './core.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** h : hauteur pour une largeur de 1 ; rz : demi-profondeur ; tint : multiplicateur de couleur qui accorde les trois textures */
export const MONTS = {
  mont: { h: 0.485, rz: 0.5, tint: [1.15, 1.35, 1.6] },
  pic: { h: 1.231, rz: 1, tint: [1.12, 1.0, 1.0] },
  chaine: { h: 0.172, rz: 0.5, tint: [0.8, 0.83, 0.83] },
};
const HN = 96;   // finesse de la carte des hauteurs de chaque modèle
const LIB = {}, ALL = [];
/* le grain de roche : de près, la texture photo d'une montagne de 200 m est forcément douce — on la multiplie par un grain fin qui se répète
   (tous les 8,5 m et tous les 38 m, plaqué selon les trois axes : pas d'étirement sur les parois), qui s'efface au loin. Tout reste net sous le nez. */
const GRAIN_GLSL = 'float mtGrainAt(vec3 p, vec3 n, float k) { vec3 w = pow(abs(n), vec3(4.0)); w /= (w.x + w.y + w.z); return texture2D(mtGrain, p.zy * k).r * w.x + texture2D(mtGrain, p.xz * k).r * w.y + texture2D(mtGrain, p.xy * k).r * w.z; }';
let GRAIN = null;
function grain() {
  if (GRAIN) return GRAIN;
  const N = 512, d = new Uint8Array(N * N * 4), hash = (x, y, p, sd) => { x = ((x % p) + p) % p; y = ((y % p) + p) % p; const t = Math.sin(x * 127.1 + y * 311.7 + sd * 74.7) * 43758.5453; return t - Math.floor(t); };
  const vn = (x, y, p, sd) => { const fx = x * p / N, fy = y * p / N, ix = Math.floor(fx), iy = Math.floor(fy), tx = fx - ix, ty = fy - iy, sx = tx * tx * (3 - 2 * tx), sy = ty * ty * (3 - 2 * ty); return (hash(ix, iy, p, sd) * (1 - sx) + hash(ix + 1, iy, p, sd) * sx) * (1 - sy) + (hash(ix, iy + 1, p, sd) * (1 - sx) + hash(ix + 1, iy + 1, p, sd) * sx) * sy; };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, a = 0.5, t = 0; for (let o = 0, p = 6; o < 6; o++, p *= 2) { v += vn(x, y, p, o) * a; t += a; a *= 0.62; } v /= t;
    const cr = Math.abs(vn(x, y, 12, 9) - 0.5) * 2, crack = 1 - Math.pow(1 - Math.min(1, cr * 3.2), 6) ;      // de fines fissures sombres
    const g = Math.max(0, Math.min(1, 0.5 + (v - 0.5) * 2.1 - (1 - crack) * 0.22)), i = (y * N + x) * 4; d[i] = d[i + 1] = d[i + 2] = Math.round(g * 255); d[i + 3] = 255;
  }
  GRAIN = new THREE.DataTexture(d, N, N, THREE.RGBAFormat); GRAIN.wrapS = GRAIN.wrapT = THREE.RepeatWrapping; GRAIN.minFilter = THREE.LinearMipmapLinearFilter; GRAIN.magFilter = THREE.LinearFilter; GRAIN.generateMipmaps = true; GRAIN.anisotropy = 4; GRAIN.needsUpdate = true;
  return GRAIN;
}
let ready = null, qual = null;

/** charge les trois montagnes (une seule fois) ; en cas d'échec le jeu continue sans elles */
export function loadMontagnes() {
  return ready || (ready = (async () => {
    const gl = new GLTFLoader(), tl = new THREE.TextureLoader(), geo = async f => { const s = await gl.loadAsync('assets/montagnes/' + f + '.glb'); let g = null; s.scene.traverse(o => { if (o.isMesh) g = o.geometry; }); g.computeBoundingSphere(); return g; };
    await Promise.all(Object.keys(MONTS).map(async k => {
      const [hi, lo, map] = await Promise.all([geo(k), geo(k + '-loin'), tl.loadAsync('assets/montagnes/' + k + '.jpg')]);
      map.flipY = false; map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 8;
      // les deux faces sont dessinées, avec le même éclairage : les petits triangles retournés des scans ne font ni trou ni tache sombre
      const mat = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0, side: THREE.DoubleSide }); mat.color.setRGB(...MONTS[k].tint);
      mat.onBeforeCompile = sh => {
        sh.uniforms.mtGrain = { value: grain() };
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vMtW; varying vec3 vMtN;').replace('#include <project_vertex>', '#include <project_vertex>\nvMtW = (modelMatrix * vec4(transformed, 1.0)).xyz; vMtN = normalize(mat3(modelMatrix) * objectNormal);');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D mtGrain; varying vec3 vMtW; varying vec3 vMtN;\n' + GRAIN_GLSL)
          .replace('#include <map_fragment>', '#include <map_fragment>\n{ float gk = 1.0 - smoothstep(110.0, 420.0, distance(vMtW, cameraPosition)); if (gk > 0.0) { float g = mtGrainAt(vMtW, vMtN, 0.118) * 0.62 + mtGrainAt(vMtW + 31.7, vMtN, 0.0263) * 0.38; diffuseColor.rgb *= mix(1.0, 0.5 + g * 1.0, gk); } }')
          .replace('#include <normal_fragment_begin>', THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'));
      };
      LIB[k] = { hi, lo, mat, hm: hmap(lo, MONTS[k].rz) };
    }));
  })().catch(e => { console.warn('montagnes 3D indisponibles', e); }));
}

/* carte des hauteurs d'un modèle (vu de dessus, le point le plus haut de chaque case) : sert à savoir où la montagne recouvre le sol */
function hmap(geo, rz) {
  const P = geo.attributes.position.array, I = geo.index.array, NZ = Math.round(HN * rz * 2), H = new Float32Array(HN * NZ);
  const gx = x => (x + 0.5) * HN, gz = z => (z + rz) * HN;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3, ax = gx(P[a]), az = gz(P[a + 2]), bx = gx(P[b]), bz = gz(P[b + 2]), cx = gx(P[c]), cz = gz(P[c + 2]);
    const x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx))), x1 = Math.min(HN - 1, Math.floor(Math.max(ax, bx, cx))), z0 = Math.max(0, Math.floor(Math.min(az, bz, cz))), z1 = Math.min(NZ - 1, Math.floor(Math.max(az, bz, cz)));
    const top = Math.max(P[a + 1], P[b + 1], P[c + 1]);
    for (let z = z0; z <= z1; z++) for (let x = x0; x <= x1; x++) if (top > H[z * HN + x]) H[z * HN + x] = top;
  }
  return { H, NZ, rz };
}
/** hauteur du modèle (pour une largeur de 1) au point x, z de son emprise ; 0 en dehors */
export function montagneH(kind, x, z) {
  const L = LIB[kind]; if (!L) return 0; const { H, NZ, rz } = L.hm, fx = (x + 0.5) * HN - 0.5, fz = (z + rz) * HN - 0.5;
  if (fx < 0 || fz < 0 || fx > HN - 1 || fz > NZ - 1) return 0;
  const ix = Math.min(HN - 2, fx | 0), iz = Math.min(NZ - 2, fz | 0), tx = fx - ix, tz = fz - iz, i = iz * HN + ix;
  return (H[i] * (1 - tx) + H[i + 1] * tx) * (1 - tz) + (H[i + HN] * (1 - tx) + H[i + HN + 1] * tx) * tz;
}

/** une montagne prête à poser : s = largeur en mètres, sy = étirement vertical. Deux niveaux de détail (le léger au loin). */
export function montagne(kind, s, sy = 1) {
  const L = LIB[kind]; if (!L) return null;
  const lod = new THREE.LOD(), far = kind === 'chaine' ? 1 : 260 + s * 0.9;   // les chaînes de l'horizon : toujours le modèle léger
  for (const [geo, d] of [[L.hi, 0], [L.lo, far]]) { const m = new THREE.Mesh(geo, L.mat); m.castShadow = false; m.receiveShadow = false; m.userData.noToon = true; m.userData.noFloor = true; lod.addLevel(m, d); }
  lod.scale.set(s, s * sy, s); lod.userData.noToon = true; lod.userData.noFloor = true;
  ALL.push({ lod, far }); qual = null;
  return lod;
}

/** à appeler de temps en temps : en qualité Basse, le modèle léger prend le relais plus tôt */
export function montagnesUpdate() {
  if (G.quality === qual) return; qual = G.quality;
  for (const { lod, far } of ALL) lod.levels[1].distance = qual === 'basse' ? far * 0.6 : far;
}
