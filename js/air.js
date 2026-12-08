/* ============================================================
   L'AIR QUI VIT : particules d'ambiance autour du dresseur
   — le jour, du pollen et des graines duveteuses qui dérivent dans la lumière ;
   — la nuit, des lucioles qui clignotent doucement ;
   — aux Sables d'Or, des grains de sable poussés par le vent.
   Tout est calculé par la carte graphique : les points vivent dans une boîte qui suit
   le dresseur et « bouclent » d'un bord à l'autre (aucun calcul par image côté processeur).
   Le Grand Nord (neige) et Lumibrise (lucioles violettes) ont déjà leurs propres effets.
   ============================================================ */
import { THREE, scene, camera, renderer, G, lerp, smooth } from './core.js';

const N = 420;
const half = new THREE.Vector3(18, 5, 18);
const pos = new Float32Array(N * 3), seed = new Float32Array(N);
{ let s = 918273; const R = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < N; i++) { pos[i * 3] = (R() * 2 - 1) * half.x; pos[i * 3 + 1] = (R() * 2 - 1) * half.y; pos[i * 3 + 2] = (R() * 2 - 1) * half.z; seed[i] = R(); } }
const geo = new THREE.BufferGeometry();
geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
geo.setAttribute('seed', new THREE.BufferAttribute(seed, 1));

const U = {
  uT: { value: 0 }, uC: { value: new THREE.Vector3() }, uHalf: { value: half }, uWind: { value: new THREE.Vector3() },
  uCol: { value: new THREE.Color() }, uSize: { value: 0.08 }, uAlpha: { value: 0 }, uDens: { value: 1 }, uPulse: { value: 0 }, uWob: { value: 0.6 }, uScale: { value: 600 },
};
const mat = new THREE.ShaderMaterial({
  uniforms: U, transparent: true, depthWrite: false, fog: false,
  vertexShader: /* glsl */`
    attribute float seed;
    uniform float uT, uSize, uAlpha, uDens, uPulse, uWob, uScale; uniform vec3 uC, uHalf, uWind;
    varying float vA;
    void main(){
      vec3 p = position + uWind * uT * (0.6 + 0.8 * seed);
      p += vec3(sin(uT * 0.7 + seed * 40.0), 0.6 * sin(uT * 0.9 + seed * 23.0), cos(uT * 0.6 + seed * 31.0)) * uWob;
      vec3 r = mod(p - uC + uHalf, 2.0 * uHalf) - uHalf;          // place dans la boîte qui suit le dresseur
      vec4 mv = viewMatrix * vec4(uC + r, 1.0);
      gl_Position = projectionMatrix * mv;
      float e = max(max(abs(r.x) / uHalf.x, abs(r.z) / uHalf.z), abs(r.y) / uHalf.y);
      vA = uAlpha * (1.0 - smoothstep(0.6, 1.0, e))                // s'efface au bord de la boîte : pas d'apparition brutale
         * smoothstep(1.2, 3.5, -mv.z)                             // ni de grosse tache collée à la caméra
         * step(seed, uDens);
      vA *= mix(1.0, pow(0.5 + 0.5 * sin(uT * (1.3 + seed * 1.8) + seed * 60.0), 2.0), uPulse);
      gl_PointSize = clamp(uSize * (0.6 + 0.8 * fract(seed * 7.31)) * uScale / max(-mv.z, 0.1), 0.0, 40.0);
    }`,
  fragmentShader: /* glsl */`
    uniform vec3 uCol; varying float vA;
    void main(){
      vec2 q = gl_PointCoord - 0.5; float d = clamp(dot(q, q) * 4.0, 0.0, 1.0);
      float a = vA * (1.0 - d) * (1.0 - d);
      if (a < 0.004) discard;
      gl_FragColor = vec4(uCol, a);
    }`,
});
const pts = new THREE.Points(geo, mat);
pts.frustumCulled = false; pts.renderOrder = 6; pts.userData.noToon = true; pts.visible = false;
scene.add(pts);

/* réglages de chaque ambiance */
const MODES = {
  pollen: { col: new THREE.Color(1.15, 1.08, 0.9), size: 0.1, wind: new THREE.Vector3(0.28, -0.04, 0.14), wob: 0.7, pulse: 0, dens: 0.75, alpha: 0.8 },
  lucioles: { col: new THREE.Color(2.6, 3.6, 0.9), size: 0.17, wind: new THREE.Vector3(0.05, 0.02, 0.03), wob: 1.3, pulse: 1, dens: 0.55, alpha: 1 },
  sable: { col: new THREE.Color(1.05, 0.86, 0.6), size: 0.05, wind: new THREE.Vector3(3.6, 0.15, 1.3), wob: 0.25, pulse: 0, dens: 1, alpha: 0.55 },
};
const _col = new THREE.Color(), _w = new THREE.Vector3(), _sz = new THREE.Vector2();
let fade = 0;
const mix = (k, a, b) => lerp(a, b, k);

/** focus = position du dresseur quand il marche dehors (sinon null : les particules s'effacent) */
export function updateAir(dt, focus) {
  const outdoor = !!focus && !G.cave, wild = 1 - Math.max(G.coldK || 0, G.spaceK || 0);
  fade = lerp(fade, outdoor ? wild : 0, Math.min(1, dt * 2.5));
  if (fade < 0.01) { pts.visible = false; return; }
  pts.visible = true;
  const n = smooth(0.35, 0.8, G.night), h = G.heatK || 0, P = MODES.pollen, L = MODES.lucioles, S = MODES.sable;
  // jour ↔ nuit, puis vers le sable quand il fait chaud
  _col.copy(P.col).lerp(L.col, n).lerp(S.col, h); U.uCol.value.copy(_col);
  U.uSize.value = mix(h, mix(n, P.size, L.size), S.size);
  _w.copy(P.wind).lerp(L.wind, n).lerp(S.wind, h); U.uWind.value.copy(_w);
  U.uWob.value = mix(h, mix(n, P.wob, L.wob), S.wob);
  U.uPulse.value = mix(h, mix(n, P.pulse, L.pulse), S.pulse);
  U.uDens.value = mix(h, mix(n, P.dens, L.dens), S.dens);
  // le pollen ne se voit qu'en pleine lumière, les lucioles seulement dans le noir : creux au crépuscule
  const dayA = P.alpha * (1 - smooth(0.15, 0.45, G.night)), nightA = L.alpha * smooth(0.5, 0.85, G.night);
  U.uAlpha.value = fade * mix(h, Math.max(dayA, nightA), S.alpha);
  U.uT.value = (G.time % 1800);
  U.uC.value.set(focus.x, focus.y + 3, focus.z);
  renderer.getDrawingBufferSize(_sz);
  U.uScale.value = _sz.y / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
}
