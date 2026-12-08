/* ============================================================
   EFFETS « CINÉMA » (étape 2 de l'ambiance)
   — ombres douces dans les recoins (occlusion ambiante GTAO de three.js) : pieds des murs, dessous
     des arbres, creux de l'herbe… Les objets ont l'air posés au lieu de flotter ;
   — flou de profondeur en combat et pendant les cinématiques : l'arrière-plan s'adoucit, l'œil va aux Pokémon.
   Les deux lisent la profondeur que la scène vient de dessiner (aucun second dessin de la scène).
   Une seule passe, branchée juste après le dessin de la scène : elle n'écrit jamais dans l'image dont
   elle lit la profondeur (sinon WebGL refuse : boucle de lecture/écriture).
   Ombres douces : qualité Haute et Ultra. Flou : à partir de Normale. Option « Effets cinéma » pour tout couper,
   et coupure automatique des ombres douces si le jeu rame.
   ============================================================ */
import { THREE, scene, camera, composer, G } from './core.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';

const AO_SCALE = 0.5;   // occlusion calculée à demi-résolution puis lissée : quatre fois moins de travail

const DofShader = {
  uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, uNear: { value: 0.3 }, uFar: { value: 14000 }, uFocus: { value: 10 }, uRange: { value: 12 }, uMax: { value: 10 }, uAmt: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse, tDepth; uniform float uNear, uFar, uFocus, uRange, uMax, uAmt; uniform vec2 uRes; varying vec2 vUv;
    float lin(float d){ float z = d * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
    // rayon de flou (0 = net, 1 = maximum) : une large zone nette autour de la mise au point (les deux Pokémon y tiennent),
    // au-delà l'arrière-plan se brouille doucement ; seul le tout premier plan (herbe collée à la caméra) se floute aussi
    float coc(vec2 uv){ float z = lin(texture2D(tDepth, uv).x), nz = uFocus * 0.45;
      float c = max((z - uFocus * 1.5) / uRange, (nz - z) / nz * 0.7); return clamp(c, 0.0, 1.0) * uAmt; }
    void main(){
      vec4 base = texture2D(tDiffuse, vUv);
      float c0 = coc(vUv);
      if (c0 < 0.02) { gl_FragColor = base; return; }
      vec3 acc = base.rgb; float wsum = 1.0;
      for (int i = 0; i < 20; i++) {
        float fi = float(i), r = sqrt((fi + 0.5) / 20.0), a = fi * 2.39996;   // spirale dorée : disque rempli régulièrement
        vec2 uv = vUv + vec2(cos(a), sin(a)) * r * uMax * c0 / uRes;
        float cs = coc(uv);
        float w = smoothstep(r * c0 * 0.6, r * c0 * 0.6 + 0.08, cs);           // un point net ne bave pas sur le flou voisin
        acc += texture2D(tDiffuse, uv).rgb * w; wsum += w;
      }
      gl_FragColor = vec4(acc / wsum, base.a);
    }`,
};

class CinePass extends Pass {
  constructor() {
    super();
    this.needsSwap = true;
    this.ao = new GTAOPass(scene, camera, 2, 2, undefined,
      { radius: 1.1, distanceExponent: 1.6, thickness: 2.2, scale: 1.25, samples: 12, distanceFallOff: 1 },
      { lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, radiusExponent: 1, rings: 2, samples: 12 });
    // profondeur fournie par la scène : la passe reconstruit les normales elle-même (pas de second dessin de la scène)
    this.ao._renderGBuffer = false;
    for (const m of [this.ao.gtaoMaterial, this.ao.pdMaterial]) { m.defines.NORMAL_VECTOR_TYPE = 0; m.defines.DEPTH_SWIZZLING = 'x'; m.uniforms.tNormal.value = null; m.needsUpdate = true; }
    this.ao.blendIntensity = 0.85;
    this.mid = new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType, depthBuffer: false });
    this.dof = new THREE.ShaderMaterial({ ...DofShader, uniforms: THREE.UniformsUtils.clone(DofShader.uniforms), depthTest: false, depthWrite: false });
    this.quad = new FullScreenQuad(this.dof);
    this.aoOn = false; this.dofAmt = 0;
  }
  setSize(w, h) {
    this.ao.setSize(Math.max(1, Math.round(w * AO_SCALE)), Math.max(1, Math.round(h * AO_SCALE)));
    this.mid.setSize(w, h); this.dof.uniforms.uRes.value.set(w, h);
    this.dof.uniforms.uMax.value = 11 * h / 800;   // même flou à l'écran quelle que soit la résolution
  }
  render(renderer, writeBuffer, readBuffer) {
    const depth = readBuffer.depthTexture, dofOn = this.dofAmt > 0.01;
    let src = readBuffer;
    if (this.aoOn && depth) {
      this.ao.gtaoMaterial.uniforms.tDepth.value = depth; this.ao.pdMaterial.uniforms.tDepth.value = depth;
      const out = dofOn ? this.mid : writeBuffer;
      this.ao.render(renderer, out, src);
      src = out;
    }
    if (dofOn && depth) {
      const u = this.dof.uniforms; u.tDiffuse.value = src.texture; u.tDepth.value = depth; u.uNear.value = camera.near; u.uFar.value = camera.far; u.uAmt.value = this.dofAmt;
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
    } else if (!this.aoOn) {   // rien d'actif (la passe est normalement coupée dans ce cas) : simple recopie
      const u = this.dof.uniforms; u.tDiffuse.value = src.texture; u.tDepth.value = depth; u.uAmt.value = 0;
      renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
    }
  }
}

export const cine = new CinePass();
composer.insertPass(cine, 1);   // juste après le dessin de la scène, avant le halo lumineux
cine.setSize(composer._width * composer._pixelRatio || innerWidth, composer._height * composer._pixelRatio || innerHeight);

/** réglages : option du joueur (« on » / « off ») ; coupure automatique des ombres douces si le jeu rame */
export const CINE = { opt: 'on', aoAutoOff: false };
let dofK = 0;
const _v = new THREE.Vector3();
/** focus : distance de mise au point voulue (combat, cinématique), ou 0 quand on joue normalement */
export function updatePostfx(dt, focus) {
  const on = CINE.opt !== 'off', q = G.quality;
  cine.aoOn = on && !CINE.aoAutoOff && (q === 'haute' || q === 'ultra');
  const want = on && q !== 'basse' && focus > 0 ? 1 : 0;
  dofK += (want - dofK) * Math.min(1, dt * 3);
  if (dofK < 0.005) dofK = 0;
  cine.dofAmt = dofK;
  if (focus > 0) { const u = cine.dof.uniforms; u.uFocus.value += (focus - u.uFocus.value) * Math.min(1, dt * 4); u.uRange.value = Math.max(6, u.uFocus.value * 1.6); }
  cine.enabled = cine.aoOn || dofK > 0;
}
/** distance de la caméra à un point (pour la mise au point sur le dresseur) */
export const focusOn = p => _v.copy(p).distanceTo(camera.position);
