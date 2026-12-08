/* =====================================================================
   ANTI-RÉPÉTITION des textures de sol (dalles, pavés…)
   Une texture répétée finit par dessiner une grille visible de loin. Ici, chaque pixel lit
   la texture DEUX fois : à l'endroit, puis tournée (≈ 37°), un peu agrandie et décalée.
   Un bruit lent (à l'échelle de plusieurs dalles) choisit laquelle des deux on voit ; la
   transition suit le relief de l'image (les pierres claires passent devant les joints sombres),
   donc pas de flou de fondu. Par-dessus, une variation douce de teinte et de clarté.
   Usage : antiTile(materiau, { taille: 0.35, teinte: 0.12 })
   ===================================================================== */
export const GLSL = /* glsl */`
float atHash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float atNoise(vec2 p) {
  vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(atHash(i), atHash(i + vec2(1.0, 0.0)), f.x), mix(atHash(i + vec2(0.0, 1.0)), atHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float atFbm(vec2 p) { return atNoise(p) * 0.6 + atNoise(p * 2.13 + 17.1) * 0.3 + atNoise(p * 4.37 + 5.3) * 0.1; }
`;
/** applique l'anti-répétition à un matériau qui a une « map » (garde un éventuel nuanceur existant) */
export function antiTile(mat, o = {}) {
  const freq = (o.taille ?? 0.35).toFixed(3), tint = (o.teinte ?? 0.12).toFixed(3);
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey ? mat.customProgramCacheKey.bind(mat) : () => '';
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
  vec2 atUv = vMapUv;
  vec2 atUv2 = mat2(0.799, -0.602, 0.602, 0.799) * atUv * 0.83 + vec2(0.37, 0.71);
  vec4 atA = texture2D(map, atUv), atB = texture2D(map, atUv2);
  float atN = atFbm(atUv * ${freq});
  float atLa = dot(atA.rgb, vec3(0.333)), atLb = dot(atB.rgb, vec3(0.333));
  float atW = clamp((atN - 0.5) * 5.0 + (atLb - atLa) * 2.5 + 0.5, 0.0, 1.0);
  vec4 sampledDiffuseColor = mix(atA, atB, atW);
  float atV = atFbm(atUv * ${freq} * 0.37 + 9.7);
  sampledDiffuseColor.rgb *= (1.0 - ${tint}) + 2.0 * ${tint} * atV;
  sampledDiffuseColor.rgb = mix(sampledDiffuseColor.rgb, sampledDiffuseColor.rgb * vec3(1.05, 0.98, 0.9), atFbm(atUv * ${freq} * 0.21 + 3.1) * ${tint} * 4.0);
  diffuseColor *= sampledDiffuseColor;
#endif`);
  };
  mat.customProgramCacheKey = () => prevKey() + '|antitile' + freq + tint;
  mat.needsUpdate = true;
  return mat;
}
