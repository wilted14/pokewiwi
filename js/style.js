/* =====================================================================
   STYLE « ANIME » (cel-shading façon JRPG)
   - tous les matériaux deviennent des matériaux « toon » (ombres franches,
     lumière de contour) en conservant couleurs, textures et vent
   - contour encré autour des personnages et des Pokémon
   - nuages peints dans le ciel
   ===================================================================== */
import { THREE, scene, camera, G, canvasTex } from './core.js';

/* ---------- Dégradés d'ombrage ---------- */
function gradient(values, linear) {
  const t = new THREE.DataTexture(new Uint8Array(values), values.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = linear ? THREE.LinearFilter : THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t;
}
const GRAD = {
  char: gradient([104, 106, 112, 196, 236, 246, 255, 255], true),    // personnages : 2 tons, transition fine et lisse + brillance
  env: gradient([104, 110, 128, 172, 220, 248, 255, 255], true),     // décor : ombre douce peinte, un peu plus profonde
  foliage: gradient([128, 140, 170, 210, 240, 255, 255, 255], true), // feuillages : très doux
};

/* ---------- Conversion des matériaux ---------- */
const cache = new Map();
const RIM = { char: '0.42', env: '0.18', foliage: '0.28' };
function patchRim(sh) {
  sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
    { vec3 vd = normalize(vViewPosition); float rr = 1.0 - clamp(dot(normal, vd), 0.0, 1.0);
      outgoingLight += diffuseColor.rgb * smoothstep(0.55, 1.0, rr) * TOON_RIM; }
    #include <opaque_fragment>`);
}
const defaultOBC = THREE.Material.prototype.onBeforeCompile;
function toToon(m, kind) {
  if (!m || m.userData.toon || !m.isMeshStandardMaterial) return m;
  if (m.userData.keepPBR || m.transmission > 0 || m.iridescence > 0 || m.metalness >= 0.6) return m;
  const key = m.uuid + kind; let t = cache.get(key); if (t) return t;
  t = new THREE.MeshToonMaterial({
    vertexColors: m.vertexColors, emissiveMap: m.emissiveMap, normalMap: m.normalMap, alphaMap: m.alphaMap,
    transparent: m.transparent, side: m.side, alphaTest: m.alphaTest, alphaToCoverage: m.alphaToCoverage, depthWrite: m.depthWrite, fog: m.fog,
    gradientMap: GRAD[kind] || GRAD.env, polygonOffset: m.polygonOffset, polygonOffsetFactor: m.polygonOffsetFactor,
  });
  // on partage les objets modifiés par le jeu (couleur de coque, lumières de nuit…)
  t.color = m.color; t.emissive = m.emissive;
  for (const p of ['map', 'opacity', 'emissiveIntensity', 'visible']) Object.defineProperty(t, p, { get: () => m[p], set: v => { m[p] = v; }, configurable: true });
  const own = { ...(m.defines || {}) }; delete own.STANDARD; delete own.PHYSICAL;
  t.defines = { ...own, TOON_RIM: RIM[kind] || '0.2' };
  const orig = m.onBeforeCompile !== defaultOBC ? m.onBeforeCompile : null;
  t.onBeforeCompile = (sh, r) => { if (orig) orig.call(m, sh, r); patchRim(sh); };
  t.customProgramCacheKey = () => 'toon' + kind + (orig ? m.customProgramCacheKey() + orig.toString().length : '');
  t.userData = { ...m.userData, toon: true, src: m };
  cache.set(key, t); return t;
}
function kindOf(o, inherited) {
  if (o.userData.char) return 'char';
  if (o.userData.foliage) return 'foliage';
  return inherited;
}
function walk(o, kind) {
  if (o.userData.noToon || o.userData.styledTree) return;
  kind = kindOf(o, kind);
  if (o.isMesh && !o.isOutline && o.material) {
    if (Array.isArray(o.material)) o.material = o.material.map(m => toToon(m, kind));
    else if (!o.material.userData.toon) o.material = toToon(o.material, o.material.userData.foliage ? 'foliage' : kind);
  }
  for (const c of o.children) walk(c, kind);
}
export const STYLE = { on: true };
let timer = 0;
/* performance : la scène compte ~60 000 objets ; tout parcourir d'un coup coûtait ~7 ms toutes les 0,7 s (un à-coup régulier).
   Le parcours est maintenant étalé sur plusieurs images (au plus WALK_BUDGET objets par image), puis recommence. */
const WALK_BUDGET = 4000, stackO = [], stackK = [];
let walking = false;
/** À appeler à chaque image : convertit au fil de l'eau les nouveaux objets */
export function updateStyle(dt) {
  if (!STYLE.on) return;
  if (!walking) {
    timer -= dt; if (timer > 0) return; timer = 0.7;
    stackO.length = stackK.length = 0; stackO.push(scene); stackK.push('env'); walking = true;
    updateClouds();
  }
  let budget = WALK_BUDGET;
  while (stackO.length && budget-- > 0) {
    const o = stackO.pop(); let kind = stackK.pop();
    if (o.userData.noToon || o.userData.styledTree) continue;
    kind = kindOf(o, kind);
    if (o.isMesh && !o.isOutline && o.material) {
      if (Array.isArray(o.material)) o.material = o.material.map(m => toToon(m, kind));
      else if (!o.material.userData.toon) o.material = toToon(o.material, o.material.userData.foliage ? 'foliage' : kind);
    }
    for (const c of o.children) { stackO.push(c); stackK.push(kind); }
  }
  if (!stackO.length) walking = false;
}
export function stylizeNow(obj) { if (STYLE.on) walk(obj || scene, 'env'); }
/** Convertit un grand décor statique une fois pour toutes, puis le saute lors des passages suivants */
export function freezeStyle(obj) { if (STYLE.on) { walk(obj, 'env'); obj.userData.styledTree = true; } }

/* ---------- Contour encré (personnages) ---------- */
export const outlineMat = new THREE.ShaderMaterial({
  uniforms: { uColor: { value: new THREE.Color('#24160f') }, uThick: { value: 0.0028 }, uAspect: { value: 1 }, ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog) },
  vertexShader: `uniform float uThick; uniform float uAspect;
    #include <fog_pars_vertex>
    void main(){
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vec4 clip = projectionMatrix * mvPosition;
      vec3 n = normalize(normalMatrix * normal);
      vec2 d = normalize(n.xy + vec2(1e-5));
      float k = uThick * min(1.0, 14.0 / max(clip.w, 0.001));
      clip.xy += vec2(d.x / uAspect, d.y) * k * clip.w;
      gl_Position = clip;
      #include <fog_vertex>
    }`,
  // le contour se fond dans la brume comme le reste (sinon les silhouettes lointaines restent cerclées de noir)
  fragmentShader: `uniform vec3 uColor;
    #include <fog_pars_fragment>
    void main(){ gl_FragColor = vec4(uColor, 1.0);
    #include <fog_fragment>
    }`,
  side: THREE.BackSide, fog: true,
});
addEventListener('resize', () => { outlineMat.uniforms.uAspect.value = innerWidth / innerHeight; });
outlineMat.uniforms.uAspect.value = innerWidth / innerHeight;
/** Ajoute un contour noir aux pièces d'un personnage (ignore les petits détails) */
export function addOutlines(root, minSize = 0.05) {
  const list = [];
  root.traverse(o => { if (o.isMesh && !o.isOutline && !(o.material && o.material.transparent)) list.push(o); });
  const s = new THREE.Vector3();
  for (const o of list) {
    if (!o.geometry.attributes.normal) continue;
    if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
    o.getWorldScale(s); if (o.geometry.boundingSphere.radius * Math.max(s.x, s.y, s.z) < minSize) continue;
    const ol = new THREE.Mesh(o.geometry, outlineMat); ol.isOutline = true; ol.castShadow = false; ol.receiveShadow = false; ol.renderOrder = o.renderOrder;
    o.add(ol);
  }
}

/* ---------- Contour encré des Pokémon (images) ---------- */
/** Ajoute un fin contour sombre autour de l'illustration d'un Pokémon */
export function inkSprite(mat, px = 0.0045) {
  mat.onBeforeCompile = sh => {
    // Contour LISSE : avant, « encre ou pas » se décidait pixel par pixel (bords en escalier). Maintenant les deux bords du trait
    // (vers l'extérieur et vers le Pokémon) font un dégradé large d'un pixel d'écran, quelle que soit la taille du Pokémon à l'image.
    sh.fragmentShader = sh.fragmentShader.replace('#include <alphatest_fragment>', `
      #ifdef USE_MAP
      {
        float sa = diffuseColor.a, a = sa; vec2 o = vec2(${px.toFixed(4)});
        a = max(a, texture2D(map, vMapUv + vec2(o.x, 0.0)).a); a = max(a, texture2D(map, vMapUv - vec2(o.x, 0.0)).a);
        a = max(a, texture2D(map, vMapUv + vec2(0.0, o.y)).a); a = max(a, texture2D(map, vMapUv - vec2(0.0, o.y)).a);
        a = max(a, texture2D(map, vMapUv + o * 0.7).a); a = max(a, texture2D(map, vMapUv - o * 0.7).a);
        a = max(a, texture2D(map, vMapUv + vec2(o.x, -o.y) * 0.7).a); a = max(a, texture2D(map, vMapUv + vec2(-o.x, o.y) * 0.7).a);
        float cover = clamp((a - 0.5) / max(fwidth(a), 0.0008) + 0.5, 0.0, 1.0);    // 1 = Pokémon ou trait, 0 = dehors
        float body = clamp((sa - 0.5) / max(fwidth(sa), 0.0008) + 0.5, 0.0, 1.0);   // 1 = le Pokémon, 0 = le trait d'encre
        diffuseColor = vec4(mix(vec3(0.14, 0.09, 0.07), diffuseColor.rgb, body), cover * mix(1.0, opacity, body));   // (un Pokémon en fondu garde son trait plein, comme avant)
      }
      #endif
      #include <alphatest_fragment>`);
  };
  mat.customProgramCacheKey = () => 'ink3' + px;
  mat.needsUpdate = true;
  return mat;
}

/* ---------- Nuages peints ---------- */
let clouds = null;
function cloudTexture(seed) {
  return canvasTex(512, 256, (g, W, H) => {
    let s = seed; const r = () => (s = (s * 9301 + 49297) % 233280) / 233280;
    const blobs = []; for (let i = 0; i < 14; i++) blobs.push([W * (0.15 + r() * 0.7), H * (0.45 + r() * 0.25), 40 + r() * 70]);
    // ombre (dessous bleuté) puis corps blanc et reflet chaud
    for (const [pass, col, dy] of [[0, 'rgba(160,185,220,0.95)', 14], [1, 'rgba(255,255,255,1)', 0], [2, 'rgba(255,246,228,0.9)', -14]]) {
      g.fillStyle = col;
      for (const [x, y, rr] of blobs) { g.beginPath(); g.arc(x, y + dy - (pass === 2 ? rr * 0.25 : 0), rr * (pass === 2 ? 0.6 : 1), 0, Math.PI * 2); g.fill(); }
    }
    g.globalCompositeOperation = 'destination-in';
    const fade = g.createLinearGradient(0, 0, 0, H); fade.addColorStop(0, 'rgba(0,0,0,1)'); fade.addColorStop(0.8, 'rgba(0,0,0,1)'); fade.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = fade; g.fillRect(0, 0, W, H);
  });
}
export function buildClouds() {
  clouds = new THREE.Group(); clouds.userData.noToon = true; scene.add(clouds);
  const texs = [1, 2, 3, 4].map(cloudTexture);
  for (let i = 0; i < 26; i++) {
    const m = new THREE.SpriteMaterial({ map: texs[i % 4], transparent: true, depthWrite: false, fog: false, opacity: 0.95 });
    const sp = new THREE.Sprite(m), a = (i / 26) * Math.PI * 2 + Math.random() * 0.2, d = 2600 + Math.random() * 1800, sc = 900 + Math.random() * 900;
    sp.position.set(Math.cos(a) * d, 520 + Math.random() * 520, Math.sin(a) * d); sp.scale.set(sc, sc * 0.5, 1); sp.renderOrder = -5; sp.layers.set(1);   // calque 1 : pas de reflet dans l'eau
    sp.userData.a = a; sp.userData.d = d; sp.userData.v = 0.004 + Math.random() * 0.006;
    clouds.add(sp);
  }
}
const _cl = new THREE.Color(), DAY = new THREE.Color('#ffffff'), DUSK = new THREE.Color('#ffc39a'), NIGHT = new THREE.Color('#2a3558');
function updateClouds() {
  if (!clouds) return;
  clouds.position.set(camera.position.x, 0, camera.position.z);
  const dusk = Math.max(0, 1 - Math.abs(G.hour - 19) / 1.6) + Math.max(0, 1 - Math.abs(G.hour - 6.5) / 1.4);
  _cl.copy(DAY).lerp(DUSK, Math.min(1, dusk)).lerp(NIGHT, G.night);
  clouds.visible = !G.skyTex;   // le ciel peint a ses propres nuages
  if (G.skyTex) return;
  for (const sp of clouds.children) {
    sp.userData.a += sp.userData.v * 0.25 * 0.02;
    sp.position.x = Math.cos(sp.userData.a) * sp.userData.d; sp.position.z = Math.sin(sp.userData.a) * sp.userData.d;
    sp.material.color.copy(_cl); sp.material.opacity = 0.95 - G.night * 0.45;
  }
}

/* ---------- Étalonnage des couleurs (saturation, contraste, tons chauds/froids, vignette) ---------- */
export const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uSat: { value: 1.2 }, uCon: { value: 1.07 }, uTone: { value: 1 }, uVig: { value: 0.2 }, uCurve: { value: 0.32 },
    uTint: { value: new THREE.Color(1, 1, 1) }, uSunP: { value: new THREE.Vector2(0.5, 0.5) }, uSunK: { value: 0 }, uSunC: { value: new THREE.Color(1, 0.9, 0.7) }, uAsp: { value: 1.6 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float uSat, uCon, uTone, uVig, uCurve, uSunK, uAsp; uniform vec3 uTint, uSunC; uniform vec2 uSunP; varying vec2 vUv;
    void main(){
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.299, 0.587, 0.114));
      c = mix(vec3(l), c, uSat);
      c = (c - 0.5) * uCon + 0.5;
      c = clamp(c, 0.0, 1.0); c = mix(c, c * c * (3.0 - 2.0 * c), uCurve);   // courbe en S : ombres plus franches, lumières plus vives, sans brûler
      c += mix(vec3(-0.012, 0.004, 0.035), vec3(0.035, 0.018, -0.018), smoothstep(0.15, 0.85, l)) * uTone;
      c *= uTint;                                                   // teinte de l'heure (doré au couchant, bleu la nuit)
      { vec2 q = (vUv - uSunP) * vec2(uAsp, 1.0); float r = dot(q, q);   // halo doux du soleil (éblouissement léger)
        c += uSunC * (exp(-r * 9.0) * 0.16 + exp(-r * 60.0) * 0.12) * uSunK * (1.0 - 0.6 * l); }
      float d = distance(vUv, vec2(0.5));
      c *= mix(1.0, 1.0 - uVig, smoothstep(0.42, 0.9, d));
      gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
    }`,
};

/** Le sprite d'un Pokémon ne s'enfonce plus dans le sol : on le rapproche de la caméra pour le test de profondeur
 *  (sa taille et sa place à l'écran ne changent pas), d'une fraction de sa hauteur. Ainsi une pente, une berge
 *  ou des hautes herbes juste devant ses pieds ne le coupent plus. */
export function liftSprite(mat, k = 0.3) {
  const prev = mat.onBeforeCompile, key = mat.customProgramCacheKey;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    sh.vertexShader = sh.vertexShader.replace('gl_Position = projectionMatrix * mvPosition;', `{ float zc = max(0.001, -mvPosition.z); mvPosition.xyz *= max(0.05, (zc - ${k.toFixed(3)} * abs(scale.y)) / zc); }
	gl_Position = projectionMatrix * mvPosition;`);
  };
  mat.customProgramCacheKey = () => (key ? key.call(mat) : '') + '|lift' + k;
  return mat;
}
