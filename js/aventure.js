/* =====================================================================
   POKEWIWI — MODE AVENTURE
   Région de Lumibrise : Bourg-Pépère (départ) → Route 1 → Galetville
   (Centre Pokémon, Boutique, Arène de Max) → Route 2 (fermée)
   Dialogues, choix du starter, rival, dresseurs, badge, sauvegarde.
   ===================================================================== */
import { THREE, scene, camera, renderer, G, TAU, clamp, lerp, smooth, fbm, compose, detailTex, canvasTex, monImg, monArt, monTexture, glowTex } from './core.js';
import { inkSprite } from './style.js';
import { EXTRA_LANDS, GAZON_ISL } from './world.js';
import { pickNature, NATURE, NATURE_MAP, PLANTES, plantMat, splitClumps, impostor, TREE_LODS, lodMat, LOD_D } from './nature.js';
import { makeChar, preloadChars, updateChars, setCharActive } from './persos.js';
import { freezeStyle, stylizeNow } from './style.js';
import { say, ask, closeDialog, DLG } from './dialogue.js';
import { startTrainerBattle, healAll, teamOf, prepPlayer, askLearn, openRelearn } from './combat-ui.js';
import { ensureBattleData, DEX, MOVES, monSize } from './combat.js';
import { populatePatches, wilds, sparkle } from './wild.js';
import { Sound } from './audio.js';
import { initCeleste, goCeleste } from './celeste.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { ROOMS, buildInteriors, roomLight, animateRooms, showRooms } from './interieurs.js';
import { loadMedieval, buildHouse, buildCastle, bake, piece } from './medieval.js';
import { buildPuzzles, syncPuzzles, updatePuzzles } from './enigmes.js';
import { buildChampions, updateChampions, owenJump } from './champions.js';
import { floorAt as solFloor } from './sol.js';
import { antiTile, GLSL as AT_GLSL } from './anti-repetition.js';
import { initVie, buildConvos, updateVie } from './pnj-vie.js';
import { loadVie, Props, staticMon, monStatue, updateMons, protoClone, cullZones, benchModel } from './vie.js';
import { buildCave, caveProp } from './grotte.js';
import { signTexture, signMesh, loadSignFont, fancySign, fancyTexture, shineMaterial } from './enseignes.js';
import { flag, banner, bunting, poster, eggPedestal, ballEmblem, gateway, PIN, CARTE, ART_SPOTS } from './deco.js';
import { addOutlines } from './style.js';
import { VILLAGE, villageGroups, setVillageStyle, inStyled, townAt, cozyGym, cozyHouse, cozyLamp, buildCozyTrees, softGrassTex, softenGeo, cozyStation, cozyCabin, cozyPylon } from './village.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pokeHouse, pokeGym, mergeByMat, doorPixTex, stoneTex, pixMat, tiledBox, grassPixTex } from './pixel.js';
import { chooseStarter } from './starter.js';
import { levelCap } from './regles.js';
import { badgeAward } from './badges.js';
import { GR, initGare, gareWD, garePlateau, gareDip, gareBlocked, gareTint, gareClear, fenceSkip, gareZone, garePatches, buildGare, gareSync, gareUpdate, gareNpcs, gareWalkers, gareObjective, GARE_MAP } from './gare.js';
import { PL, PLANET_X, planetH, planetWD, planetBlocked, planetZone, planetGround, planeteNpcs, planeteWalkers, planetePatches } from './planete.js';
import { NORD_Z, initNeige, neigeWD, neigeH, aeroFlat, neigeBlocked, neigeSurface, neigeGround, neigeZone, neigeFenceSkip, neigePatches, buildNeige, neigeSync, neigeUpdate, neigeNpcs, neigeWalkers, neigeObjective } from './neige.js';
import { initSable, sablePatches, buildSable, sableSync, sableUpdate, sableNpcs, sableWalkers, sableObjective } from './sable.js';
import { initQG, buildQG, qgSync, qgUpdate, qgNpcs, qgWalkers, qgObjective, qgSceneChars } from './qg.js';
import { woodBridge, bridgeEnds, pontFloor, pontBlocked } from './ponts.js';
import { LIGUE_X, ligueLawn, initLigue, ligueH, ligueWD, ligueBlocked, ligueZone, ligueGround, ligueGateWD, bourgUnderMtn, ligueFenceSkip, liguePatches, buildLigue, ligueSync, ligueUpdate, ligueNpcs, ligueObjective } from './ligue.js';
import { initFossiles, fossileNpcs, buildFossiles, fossilesUpdate } from './fossiles.js';
import { wiwidexLines, checkWiwidex } from './wiwidex.js';
import { loadGazon, initGazon, updateGazon } from './gazon.js';
import { loadMontagnes, montagne, MONTS, montagnesUpdate } from './montagnes.js';
import { preloadArenaDeco, decorateArenas } from './arenes-deco.js';

let X = null;
const $ = id => document.getElementById(id);
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e; };
const wait = ms => new Promise(r => setTimeout(r, ms));
export const ADV = { active: false, lock: false, zone: '', npcs: [], ready: false };

/* =====================================================================
   1) LA RÉGION : relief, chemins, villes
   ===================================================================== */
export const RX = 0, RZ = 3150;   // Lumibrise est au nord de l'archipel : la plage de Port-Brume donne sur les îles
/** ancien emplacement (sauvegardes faites avant que la région soit reliée à l'archipel) */
export const RZ_OLD = -3400;
/** le bateau du joueur est amarré au bout du ponton de Port-Brume */
export const BRUME = { moor: { x: RX + 61, z: RZ - 908, heading: Math.PI }, land: [61, -890] };
export function brumeLanding() { return new THREE.Vector3(RX + BRUME.land[0], REGION.heightFn(RX + BRUME.land[0], RZ + BRUME.land[1]), RZ + BRUME.land[1]); }
const PATH = [[0, 262], [0, 170], [-18, 120], [14, 60], [-12, 0], [6, -60], [0, -110]];
const EXIT = [[70, -170], [72, -230], [72, -300]];
const ROUTE2 = [[72, -300], [62, -380], [86, -462], [84, -480], [70, -545], [62, -640]];
const RIVER_Z = -470;
const ROUTE3 = [[-30, -705], [-90, -692], [-150, -664], [-184, -640]];
const RECTS = { bourg: [-62, 62, 160, 292], ville: [-100, 104, -218, -104], arene: [-28, 28, -275, -214], brume: [-30, 150, -850, -630], ponton: [55, 67, -895, -845], eclair: [-380, -240, -470, -320], plage: [-24, 118, -892, -838], grotteE: [-250, -227, -401, -389],
  // le plateau de Castelmijot (Arène n° 4), relié au Mont-Éclair par le téléphérique
  mijot: [-410, -312, -40, 50], teleA: [-321, -299, -322, -301], teleB: [-424, -400, -188, -164] };
/** Route 4 : de la gare d'arrivée du téléphérique jusqu'à Castelmijot */
const ROUTE4 = [[-412, -164], [-418, -122], [-398, -86], [-380, -58], [-356, -42]];
/** le plateau est en hauteur (on n'y monte qu'en téléphérique) */
const PLAT_H = 26;
const plateauD = (lx, lz) => Math.min(rectD(lx, lz, RECTS.mijot), rectD(lx, lz, RECTS.teleB), lineD(lx, lz, ROUTE4) - 9, garePlateau(lx, lz));
/** données utiles à la grande carte de la région */
export const MAPDATA = { PATH, EXIT, ROUTE2, ROUTE3, ROUTE4, RECTS, towns: () => TOWNS, visited: () => villesVisitees() };
/** hauteur du dessus des planches du pont (planches de 0,35 posées à +0,05) */
let _deck = null; const bridgeDeck = () => _deck ?? (_deck = heightLocal(85, RIVER_Z - 10) + 0.225);
const onBridge = (lx, lz) => Math.abs(lz - RIVER_Z) < 9 && lineD(lx, lz, ROUTE2) < 3.3;
function segD(px, pz, ax, az, bx, bz) { const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz || 1, t = clamp(((px - ax) * dx + (pz - az) * dz) / L, 0, 1); return Math.hypot(ax + dx * t - px, az + dz * t - pz); }
function lineD(px, pz, pts) { let d = 1e9; for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segD(px, pz, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1])); return d; }
function rectD(px, pz, [x0, x1, z0, z1]) { const dx = Math.max(x0 - px, 0, px - x1), dz = Math.max(z0 - pz, 0, pz - z1); return Math.hypot(dx, dz); }
/** distance au domaine praticable (≤ 0 : on peut marcher) */
function wdist(lx, lz) {
  if (lx > PLANET_X) return planetWD(lx, lz);   // Lumibrise, la planète (très loin à l'est)
  if (lx < LIGUE_X) return ligueWD(lx, lz);     // la Route Victoire et le Palais de la Ligue (très loin à l'ouest)
  let d = Math.min(rectD(lx, lz, RECTS.bourg), rectD(lx, lz, RECTS.ville), rectD(lx, lz, RECTS.arene), rectD(lx, lz, RECTS.brume), rectD(lx, lz, RECTS.ponton), rectD(lx, lz, RECTS.eclair), rectD(lx, lz, RECTS.plage), rectD(lx, lz, RECTS.grotteE), lineD(lx, lz, ROUTE3) - 12, lineD(lx, lz, EXIT) - 9, lineD(lx, lz, ROUTE2) - 18);
  if (lz < 170 && lz > -110) d = Math.min(d, lineD(lx, lz, PATH) - 26);
  if (lx < -280) d = Math.min(d, rectD(lx, lz, RECTS.teleA), plateauD(lx, lz));   // gare du téléphérique, Route 4, Castelmijot
  d = Math.min(d, gareWD(lx, lz));   // la ligne Express : Friche de Rouillac, Lacsérène, sa prairie, son sanctuaire
  d = Math.min(d, neigeWD(lx, lz));   // l'aérodrome de Lacsérène et tout le Grand Nord (Route 6, Cimegivre)
  if (lz > 280) d = Math.min(d, ligueGateWD(lx, lz));   // le parvis de la porte de la Ligue, derrière Bourg-Pépère
  return d;
}
function heightLocal(lx, lz) {
  if (lx > PLANET_X) return planetH(lx, lz);
  if (lx < LIGUE_X) return ligueH(lx, lz);
  if (lz > NORD_Z) return neigeH(lx, lz);   // le Grand Nord a son propre relief
  const d = wdist(lx, lz);
  let h = 4 + fbm(lx * 0.03, lz * 0.03, 3) * (d > 0 ? 0.8 : 0.25);
  if (d > 0) h += smooth(0, 38, d) * (9 + 14 * (0.5 + 0.5 * fbm(lx * 0.015 + 3, lz * 0.015, 3))) + Math.max(0, d - 45) * 0.22;
  if (lx < -280 && lz > -260) { const pd = plateauD(lx, lz); if (pd < 80) h += PLAT_H * (1 - smooth(14, 80, pd)); }   // plateau de Castelmijot, entouré de sommets
  // rivière de la Route 2 (on la traverse par le pont)
  const rv = Math.abs(lz - RIVER_Z); if (rv < 8 && lz < -380) h -= smooth(8, 3.5, rv) * 3.4;   // (la rivière coule aussi SOUS le pont)
  h -= gareDip(lx, lz);   // ruisseau et bassins de Lacsérène
  h = aeroFlat(lx, lz, h);   // l'aérodrome est tout plat
  const e = Math.hypot(lx / (lx < 0 ? 560 : 360), (lz + 230) / 720);
  if (e > 0.86) h = lerp(h, -14, smooth(0.86, 1.0, e));
  if (rectD(lx, lz, RECTS.ponton) <= 0) h = 1.45;   // ponton de Port-Brume
  return h;
}
/** la mer, au bout de la plage (on ne nage pas encore) */
const inSea = (lx, lz) => lz < -836 && rectD(lx, lz, RECTS.ponton) > 0 && heightLocal(lx, lz) < 0.7;
/** dalles sur lesquelles on marche (quais des gares…) : les pieds se posent DESSUS, pas dans la pierre ; rectangle tourné de a, demi-tailles hw × hd, dessus à y */
const FLOORS = [];
function addFloor(cx, cz, a, hw, hd, y, rise = 0) { FLOORS.push({ cx, cz, c: Math.cos(a), s: Math.sin(a), hw, hd, y, rise }); }   // rise : tablier arqué (un pont en dos d'âne), plus haut au milieu
function floorAt(x, z) { let y = -Infinity; for (const f of FLOORS) { const dx = x - f.cx, dz = z - f.cz, al = f.s * dx + f.c * dz; if (Math.abs(f.c * dx - f.s * dz) <= f.hw && Math.abs(al) <= f.hd) { const fy = f.rise ? f.y + f.rise * (1 - (al / f.hd) ** 2) : f.y; if (fy > y) y = fy; } } return y; }
const REGION = {
  id: 'lumibrise', name: 'Région de Lumibrise', onName: 'à Lumibrise', biome: 'prairie', x: RX, z: RZ, R: 330, lim: 420, limX: 620, limZ: 940,
  colliders: [], boxes: [], islets: [], shape: {}, levels: [2, 6], spawns: [], patches: [], noItems: true,
  heightFn: (x, z) => { const lx = x - RX, lz = z - RZ, h = heightLocal(lx, lz); return Math.max(onBridge(lx, lz) ? Math.max(h, bridgeDeck()) : h + paveLift(lx, lz), floorAt(x, z), pontFloor(x, z)); },   // sur le pont, on marche SUR les planches
  walkable: (x, z) => { const lx = x - RX, lz = z - RZ; if (lx < LIGUE_X) return wdist(lx, lz) <= 1.5;   // (la rivière de la région ne coule pas sur la Route Victoire : sans ça, le pont suspendu renvoyait le joueur en arrière)
    return wdist(lx, lz) <= 1.5 && !(Math.abs(lz - RIVER_Z) < 4.6 && lz < -380 && !onBridge(lx, lz)) && !inSea(lx, lz) && !pontBlocked(x, z); },
  blocked: (x, z) => {
    const lx = x - RX, lz = z - RZ;
    if (pontBlocked(x, z)) return true;   // les côtés des ponts : on y entre par les bouts
    if (lx > PLANET_X) return planetBlocked(lx, lz);
    if (lx < LIGUE_X) return ligueBlocked(lx, lz);
    if (wdist(lx, lz) > 1.5 || inSea(lx, lz)) return true;
    if (gareBlocked(lx, lz)) return true;   // voies, quais, ruisseau, sbire devant l'entrepôt
    if (neigeBlocked(lx, lz)) return true;   // pistes, ravin, blocs de glace
    const f = X && X.cur() && X.cur().adv && X.cur().adv.flags;
    if (f && !f.starter && lz < 166 && lz > 120) { ADV.bump = 'margot'; return true; }
    if (Math.abs(lz - RIVER_Z) < 4.6 && lz < -380 && !onBridge(lx, lz)) return true;   // on ne nage pas (encore)
    if (lz < -262 && lx > 50) {
      if (!(f && f.badge1)) { ADV.bump = 'garde'; return true; }
      if (!f.pflichtA && lz < -338) { ADV.bump = 'bodo'; return true; }
      if (!f.pflichtB && lz < -478) { ADV.bump = 'helga'; return true; }
    }
    if (f && !f.badge2 && lx < -36 && lz < -620) { ADV.bump = 'garde3'; return true; }
    if (f && !f.pflichtC && lz < -732 && lz > -762 && lx > 30 && lx < 94) { ADV.bump = 'klaus'; return true; }
    return false;
  },
};
REGION.surface = (x, z) => x - RX > PLANET_X || x - RX < LIGUE_X ? null : neigeSurface(x - RX, z - RZ);   // glace, neige profonde, rafales
export { REGION };
const L = (lx, lz) => new THREE.Vector3(RX + lx, REGION.heightFn(RX + lx, RZ + lz), RZ + lz);   // hauteur de marche (tient compte du pont)

/* ---------- terrain ---------- */
/** part de gravier (0 → 1) des chemins entre les villes : Route 1, sortie de Galetville, Routes 2 et 3, chemin de Lacsérène.
 *  Le bord exact est dessiné par le nuanceur (bruit + relief des cailloux) ; ici, juste un fondu de ~1,5 m. Jamais sur le sable ni dans l'eau. */
function gravelW(lx, lz, h = heightLocal(lx, lz)) {
  if (h < 0.6) return 0;
  const wb = fbm(lx * 0.14 + 7, lz * 0.14, 2) * 1.4;   // la largeur ondule (± ~0,8 m) : pas de bord tiré à la règle
  // fondu large (~3 m) : le nuanceur y découpe une lisière en dents de scie, cailloux épars et terre
  let w = lz < 184 && lz > -128 ? smooth(4.5, 1.5, lineD(lx, lz, PATH) + wb) : 0;
  if (w < 1) w = Math.max(w, smooth(4.6, 1.6, lineD(lx, lz, EXIT) + wb), smooth(5.0, 2.0, lineD(lx, lz, ROUTE2) + wb), smooth(4.8, 1.8, lineD(lx, lz, ROUTE3) + wb), lx > 120 && lx < 285 ? smooth(4.4, 1.5, lineD(lx, lz, GARE_MAP.PATH5) + wb) : 0);
  if (w < 1 && lz > 150 && lz < 270) w = Math.max(w, smooth(2.6, 0, rectD(lx, lz, [-6, 6, 160, 262])));   // l'allée du Bourg : le gravier file sous les dalles
  return w * (1 - smooth(1.6, 0.6, h));
}
const GRAVEL_TILE = 3.4;   // mètres couverts par une répétition de la texture du gravier
function gravelMat(mat) {
  const tex = new THREE.TextureLoader().load('assets/sol/gravier.jpg'); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(mat, sh, r);
    sh.uniforms.gravelMap = { value: tex };
    sh.vertexShader = 'attribute float gravel;\nvarying float vGravel;\nvarying vec2 vGW;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGravel = gravel; vGW = (modelMatrix * vec4(transformed, 1.0)).xz;');
    sh.fragmentShader = 'uniform sampler2D gravelMap;\nvarying float vGravel;\nvarying vec2 vGW;\n' + sh.fragmentShader
      .replace('#include <common>', sh.fragmentShader.includes('float atHash') ? '#include <common>' : '#include <common>\n' + AT_GLSL)   // (antiTile les a peut-être déjà ajoutées)
      .replace('#include <color_fragment>', `#include <color_fragment>
  if (vGravel > 0.01) {
    // gravier scanné : lu deux fois (à l'endroit puis tourné), un bruit lent choisit : pas de motif répété
    vec2 gp = vGW / ${GRAVEL_TILE.toFixed(2)};
    vec4 gA = texture2D(gravelMap, gp), gB = texture2D(gravelMap, mat2(0.799, -0.602, 0.602, 0.799) * gp * 0.83 + vec2(0.37, 0.71));
    float gla = dot(gA.rgb, vec3(0.333)), glb = dot(gB.rgb, vec3(0.333));
    float gs = clamp((atFbm(gp * 0.35) - 0.5) * 5.0 + (glb - gla) * 2.5 + 0.5, 0.0, 1.0);
    vec3 gc = mix(gA.rgb, gB.rgb, gs) * (0.88 + 0.24 * atFbm(gp * 0.13 + 9.7));
    float gl = mix(gla, glb, gs);
    gc = mix(vec3(dot(gc, vec3(0.3, 0.5, 0.2))), gc, 0.6);   // moins rouge : il se marie aux dalles grises des villes
    // lisière : bruit sur trois échelles (2 m, 60 cm, 20 cm) + les cailloux clairs qui débordent dans l'herbe ;
    // entre les deux, une terre où l'herbe s'éclaircit : pas de trait net
    float ge = vGravel + (atFbm(vGW * 0.45 + 4.1) - 0.5) * 0.75 + (atNoise(vGW * 1.7 + 11.3) - 0.5) * 0.5 + (atNoise(vGW * 5.0 + 2.7) - 0.5) * 0.3 + (gl - 0.22) * 1.6;
    float gm = smoothstep(0.5, 0.62, ge);
    float gsoil = smoothstep(0.12, 0.5, ge) * (1.0 - gm);
    vec3 gcol = gc * vec3(1.42, 1.36, 1.22);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(diffuseColor.rgb, gcol * vec3(0.86, 0.8, 0.7), 0.6), gsoil);
    diffuseColor.rgb = mix(diffuseColor.rgb, gcol, gm);
  }`);
  };
  const pk = mat.customProgramCacheKey.bind(mat); mat.customProgramCacheKey = () => pk() + '|gravier';
  return mat;
}
function buildTerrain(group) {
  const W = 1000, D = 1420, g = new THREE.PlaneGeometry(W, D, 380, 560); g.rotateX(-Math.PI / 2); g.translate(-110, 0, -250);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), colN = new Float32Array(p.count * 3), grav = new Float32Array(p.count), c = new THREE.Color();
  const grass = new THREE.Color('#79c64e'), grass2 = new THREE.Color('#5ea83f'), dirt = new THREE.Color('#d8b47a'), pave = new THREE.Color('#d9cdb4'), rock = new THREE.Color('#8d8a80'), sand = new THREE.Color('#e8d7a0'), deep = new THREE.Color('#2b6f8a'), arena = new THREE.Color('#c2a77d'), tallG0 = new THREE.Color('#2f6b2a');
  // nouveau style : verts tendres et un peu crémeux, grandes nappes douces au lieu d'un bruit fin
  const nGrass = new THREE.Color('#80b65c'), nGrass2 = new THREE.Color('#6ca553'), nSun = new THREE.Color('#a9c978'), nTall = new THREE.Color('#4d8a48');
  for (let i = 0; i < p.count; i++) {
    const lx = p.getX(i), lz = p.getZ(i), h = heightLocal(lx, lz); p.setY(i, rectD(lx, lz, RECTS.ponton) < 0.5 && lz < -850 ? Math.min(h, -2.5) : h);   // sous le ponton : de l’eau, pas du sable (les planches restent visibles)
    const n = fbm(lx * 0.05, lz * 0.05, 2), big = fbm(lx * 0.012 + 40, lz * 0.012, 2);
    grav[i] = gravelW(lx, lz, h);
    for (const neo of [false, true]) {
    const tallG = neo ? nTall : tallG0;
    if (neo) c.copy(nGrass).lerp(nGrass2, 0.5 + 0.3 * n).lerp(nSun, smooth(0.05, 0.55, big) * 0.55);
    else c.copy(grass).lerp(grass2, 0.5 + 0.5 * n);
    const dp = lz < 172 && lz > -112 ? lineD(lx, lz, PATH) : 1e9;
    if (!neo && dp < 3.6) c.lerp(dirt, smooth(3.6, 2.2, dp));   // nouveau style : le gravier (nuanceur) remplace la terre peinte
    if (!neo && (lineD(lx, lz, EXIT) < 3.4 || lineD(lx, lz, ROUTE2) < 3.8 || lineD(lx, lz, ROUTE3) < 3.6)) c.lerp(dirt, 0.85);
    if (rectD(lx, lz, [-372, -248, -462, -328]) <= 0) c.lerp(pave, 0.75 - 0.15 * Math.abs(n));
    if (rectD(lx, lz, [-6, 130, -840, -660]) <= 0) c.lerp(pave, 0.8 - 0.15 * Math.abs(n));
    if (rectD(lx, lz, [-36, 36, 176, 206]) < 1 || (!neo && rectD(lx, lz, [-6, 6, 160, 262]) < 0.5)) c.lerp(pave, 0.55);
    if (rectD(lx, lz, [-60, 64, -200, -128]) <= 0) c.lerp(pave, 0.85 - 0.15 * Math.abs(n));
    if (rectD(lx, lz, RECTS.arene) <= 0) c.lerp(arena, 0.9);
    gareTint(lx, lz, c, n, neo);
    if (lz < -838 && rectD(lx, lz, RECTS.plage) < 4) c.lerp(sand, smooth(-837, -842, lz) * (1 - smooth(0, 4, rectD(lx, lz, RECTS.plage))));
    if (wdist(lx, lz) < 0.5) for (const pt of REGION.patches) { const k = 1 - Math.hypot(lx - pt.lx, lz - pt.lz) / (pt.r + 1.5); if (k > 0) c.lerp(tallG, smooth(0, 0.25, k) * 0.75); }
    const steep = wdist(lx, lz); if (steep > 30) c.lerp(rock, smooth(30, 70, steep) * 0.55);
    if (h < 1.5) c.lerp(sand, smooth(1.5, 0.3, h)); if (h < -0.5) c.lerp(deep, smooth(-0.5, -8, h));
    const out = neo ? colN : col; out[i * 3] = c.r; out[i * 3 + 1] = c.g; out[i * 3 + 2] = c.b;
    }
  }
  const colOld = new THREE.BufferAttribute(col, 3), colNeo = new THREE.BufferAttribute(colN, 3);
  g.setAttribute('color', colOld); g.setAttribute('gravel', new THREE.BufferAttribute(grav, 1)); g.computeVertexNormals();
  const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * W / 9, uv.getY(i) * D / 9);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, map: grassPixTex(), roughness: 0.92 }));   // herbe en pixel art
  m.position.set(RX, 0, RZ); m.receiveShadow = true; group.add(m);
  // nouveau style : herbe douce (pas de pixels, éclairage lisse) ; l'ancienne revient telle quelle avec le bouton des Options
  const neoMat = gravelMat(new THREE.MeshStandardMaterial({ vertexColors: true, map: softGrassTex(), roughness: 1 })); neoMat.userData.toon = true;
  VILLAGE.swaps.push(s => {
    const neo = s !== 'ancien'; g.setAttribute('color', neo ? colNeo : colOld);
    if (neo && m.material !== neoMat) { m.userData.oldMat = m.material; m.material = neoMat; }
    else if (!neo && m.material === neoMat) { m.material = m.userData.oldMat; stylizeNow(m); }
  });
}

/* ---------- végétation (modèles Quaternius en instances) ---------- */
function rnd(seed) { let a = seed; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function buildNature(group) {
  const R = rnd(4242), batches = new Map();
  const add = (type, lx, lz, sc, opts = {}) => {
    const q = pickNature(type, R); if (!q) return;
    const h = heightLocal(lx, lz), ck = Math.floor(lx / 120) + ',' + Math.floor(lz / 120), tree = type === 'pine' || type === 'broad' || type === 'grandArbre', bourg = tree && type !== 'grandArbre' && inStyled(lx, lz), key = q.name + (opts.tint || '') + '@' + ck + (bourg ? '#bourg' : '');
    if (tree && opts.skip) { R(); return; }   // arbre écarté (sous une montagne) : même tirage au hasard, le reste de la forêt ne bouge pas
    if (tree) { const cd = cableDist(lx, lz); if (cd < 9) { R(); return; } if (cd < 110) CABLE_TREES.push([RX + lx, h, RZ + lz, sc]); }   // pas d'arbre sous le téléphérique (la cabine passerait dedans) ; on tire quand même le hasard pour garder le reste de la forêt identique
    let b = batches.get(key); if (!b) batches.set(key, b = { parts: q.parts, ms: [], tint: opts.tint, cast: opts.cast !== false, ck, tree, name: q.name, pine: type === 'pine', bourg });
    if (bourg) VILLAGE.trees.push([RX + lx, h - 0.2, RZ + lz, (Math.abs(lx * 12.9898 + lz * 78.233) % TAU), sc]);
    b.ms.push(compose(RX + lx, h - 0.2, RZ + lz, opts.rx || 0, R() * TAU, opts.rz || 0, sc * q.k));
    if (opts.col) REGION.colliders.push({ x: RX + lx, z: RZ + lz, r: opts.col * sc });
  };
  // forêts sur les collines qui bordent les chemins (murs naturels comme dans Pokémon)
  for (let lx = -590; lx <= 380; lx += 8) for (let lz = -920; lz <= 410; lz += 8) {
    // h0 : la hauteur d'avant le remplacement de la colline de la porte par une montagne. Les choix au hasard se font dessus, pour que la forêt reste la même partout ailleurs.
    const x = lx + (R() - 0.5) * 7, z = lz + (R() - 0.5) * 7, d = wdist(x, z), h = heightLocal(x, z), h0 = h + (z > 296 && z < NORD_Z ? smooth(300.5, 314, z) * smooth(80, 34, Math.abs(x)) * smooth(388, 352, z) * 26 : 0);
    if (d < 2.5 || h0 < 2 || h0 > 60) continue;
    const dens = d < 16 ? 0.62 : d < 45 ? 0.2 : 0.05; if (R() > dens) continue;
    add(h0 > 26 && R() < 0.6 ? 'pine' : 'broad', x, z, 0.85 + R() * 0.5, { col: d < 6 ? 0.7 : 0, skip: bourgUnderMtn(x, z, h + 2.5) });   // (rien sous les montagnes de la porte de la Ligue)
  }
  // buissons, fleurs et rochers le long des chemins
  for (let i = 0; i < 2300; i++) {
    const lx = -400 + R() * 620, lz = 290 - R() * 1140, d = wdist(lx, lz); if (d > 1 || d < -40) continue;
    if (Math.abs(lz - RIVER_Z) < 9 || rectD(lx, lz, RECTS.brume) < 2) continue;
    const dp = lz < 170 && lz > -110 ? lineD(lx, lz, PATH) : 99; if (dp < 5) continue;
    if (inPatch(lx, lz) || inBourgSol(lx, lz, -1) || townSolK(lx, lz) > 0.3 || nearBuilding(lx, lz) || rectD(lx, lz, RECTS.arene) < 3 || gareClear(lx, lz)) continue;
    const r = R();
    if (d > -5 && r < 0.45) add('bush', lx, lz, 0.9 + R() * 0.6, { col: 0.9 });
    else if (r < 0.8) add('bloom', lx, lz, 0.9 + R() * 0.5, { cast: false });
    else if (r < 0.88) add('rock', lx, lz, 0.7 + R() * 0.8, { col: 1.2 });
    else add('fern', lx, lz, 1 + R() * 0.5, { cast: false });
  }
  // pack de plantes : touffes d'herbe, fleurs des champs, trèfle et framboisiers dans les prés, grands arbres feuillus au bord des forêts
  if (NATURE.PA_Herbe_0) {
    const R3 = rnd(9191), free = (lx, lz) => !(Math.abs(lz - RIVER_Z) < 9 || rectD(lx, lz, RECTS.brume) < 2 || inPatch(lx, lz) || nearBuilding(lx, lz) || rectD(lx, lz, RECTS.arene) < 3 || gareClear(lx, lz) || heightLocal(lx, lz) < 1.6 || (lz < 170 && lz > -110 && lineD(lx, lz, PATH) < 4.5) || lineD(lx, lz, [...EXIT, ...ROUTE2.slice(1)]) < 4 || lineD(lx, lz, ROUTE3) < 4 || groundKind(RX + lx, RZ + lz, REGION) === 'pave');
    for (let i = 0; i < 9000; i++) {
      const lx = -590 + R3() * 970, lz = 410 - R3() * 1330, d = wdist(lx, lz);
      if (d > 0.6 || d < -70 || !free(lx, lz)) continue;
      const r = R3(), town = inStyled(lx, lz);
      if (r < 0.55) add('herbe', lx, lz, 0.8 + R3() * 0.6, { cast: false });
      else if (r < 0.72) add('fleurs', lx, lz, 0.8 + R3() * 0.5, { cast: false });
      else if (r < 0.84) add('trefle', lx, lz, 1 + R3() * 1.2, { cast: false });
      else if (r < 0.9 && !town) add('framboise', lx, lz, 0.9 + R3() * 0.5, { cast: false });
    }
    // grands arbres : en lisière (juste derrière les chemins), hors des villes
    for (let i = 0; i < 2600; i++) {
      const lx = -590 + R3() * 970, lz = 410 - R3() * 1330, d = wdist(lx, lz);
      if (d < 2.5 || d > 14 || R3() > 0.35 || inStyled(lx, lz) || !free(lx, lz) || heightLocal(lx, lz) > 60) continue;
      add('grandArbre', lx, lz, 0.85 + R3() * 0.4, { col: 0.5 });
    }
  }
  tallGrass(group, R);
  for (const b of batches.values()) for (const part of b.parts) {
    let mat = part.mat; if (b.tint && mat.userData.foliage) { mat = mat.clone(); mat.defines = { ...(part.mat.defines || {}) }; mat.onBeforeCompile = part.mat.onBeforeCompile; mat.customProgramCacheKey = part.mat.customProgramCacheKey; mat.color = new THREE.Color(b.tint); mat.userData = { ...part.mat.userData }; }
    if (b.tree && !b.bourg && /^GR_/.test(b.name)) mat = lodMat(mat);   // fondu progressif vers l'imposteur (arbre par arbre)
    const im = new THREE.InstancedMesh(part.geo, mat, b.ms.length); b.ms.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = b.cast; im.receiveShadow = true; im.computeBoundingSphere(); (b.bourg ? villageGroups(group).oldG : b.tree ? chunkOf(group, b.ck).g : chunkOf(group, b.ck).small).add(im);
  }
  // version légère des arbres pour le lointain (≈ 80 triangles au lieu de plusieurs milliers)
  // performance : regroupée par blocs de 3×3 carrés (LOD_BLK m) : chaque arbre s'efface déjà seul (nuanceur), donc un dessin par espèce et par bloc au lieu de neuf
  const farB = new Map();
  for (const b of batches.values()) if (b.tree && !b.bourg) {
    const [i, j] = b.ck.split(',').map(Number), sk = Math.floor(i / 3) + ',' + Math.floor(j / 3), k = b.name + (/^GR_/.test(b.name) ? '' : b.tint || '') + '@' + sk;
    let e = farB.get(k); if (!e) farB.set(k, e = { b, sk, ms: [] }); for (const m of b.ms) e.ms.push(m);
  }
  for (const { b, sk, ms } of farB.values()) {
    const imp = /^GR_/.test(b.name) ? impostor(b) : null, im = new THREE.InstancedMesh(imp ? imp.geo : proxyGeo(b), imp ? imp.mat : PROXY_MAT, ms.length); ms.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = false; im.receiveShadow = false; im.computeBoundingSphere(); lodOf(group, sk).add(im);
  }
}
const PROXY_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true });
const PROXY = new Map();
function proxyGeo(b) {
  if (PROXY.has(b.name + b.tint)) return PROXY.get(b.name + b.tint);
  const bb = new THREE.Box3(); for (const p of b.parts) { if (!p.geo.boundingBox) p.geo.computeBoundingBox(); bb.union(p.geo.boundingBox); }
  const H = bb.max.y - bb.min.y, W = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z), cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
  const leafC = new THREE.Color(b.tint || (b.pine ? '#2f7d4a' : '#4c9a36'));
  const trunk = new THREE.CylinderGeometry(W * 0.05, W * 0.07, H * 0.5, 6).translate(cx, bb.min.y + H * 0.25, cz).toNonIndexed();
  const crown = (b.pine ? new THREE.ConeGeometry(W * 0.42, H * 0.78, 7).translate(cx, bb.min.y + H * 0.6, cz) : new THREE.IcosahedronGeometry(W * 0.44, 0).scale(1, 0.85, 1).translate(cx, bb.min.y + H * 0.64, cz)).toNonIndexed();
  const paint = (g, c) => { const a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); };
  paint(trunk, new THREE.Color('#7a4a2a')); paint(crown, leafC);
  const g = mergeGeometries([trunk, crown]); g.computeVertexNormals(); PROXY.set(b.name + b.tint, g); return g;
}
/* morceaux de décor : chacun est masqué quand il est loin de la caméra ou quand on est à l'intérieur */
const CHUNKS = new Map();
function chunkOf(group, ck) {
  if (!CHUNKS.has(ck)) { const g = new THREE.Group(), small = new THREE.Group(), lod = new THREE.Group(), [i, j] = ck.split(',').map(Number); group.add(g, small, lod); CHUNKS.set(ck, { g, small, lod, x: RX + (i + 0.5) * 120, z: RZ + (j + 0.5) * 120 }); }
  return CHUNKS.get(ck);
}
/* arbres lointains (imposteurs) : blocs de 3×3 carrés */
const LODS = new Map(), LOD_BLK = 360;
function lodOf(group, sk) {
  if (!LODS.has(sk)) { const g = new THREE.Group(), [i, j] = sk.split(',').map(Number); group.add(g); LODS.set(sk, { g, x: RX + (i + 0.5) * LOD_BLK, z: RZ + (j + 0.5) * LOD_BLK }); }
  return LODS.get(sk).g;
}
/** Près de la caméra : vrais arbres et petits décors ; plus loin : arbres simplifiés ; très loin : rien */
function cullChunks(p) {
  const inside = p.island && p.island.interior, cx = camera.position.x, cz = camera.position.z;
  for (const c of CHUNKS.values()) {
    // chaque arbre passe lui-même, en fondu, de sa version détaillée à son imposteur (nature.js LOD_D) : un carré montre ses deux versions
    // tant qu'un de ses arbres (jusqu'à ~90 m du centre) peut être dans la zone concernée
    const d = Math.hypot(c.x - cx, c.z - cz), R = 90;
    c.g.visible = !inside && d - R < LOD_D.b; c.small.visible = !inside && d < (c.small.visible ? 170 : 160);
    c.lod.visible = !inside && d + R > LOD_D.a && d - R < LOD_D.fb;
  }
  for (const L of LODS.values()) { const d = Math.hypot(L.x - cx, L.z - cz), R = 270; L.g.visible = !inside && d + R > LOD_D.a && d - R < LOD_D.fb; }   // R : demi-diagonale du bloc + un arbre
  for (const L of TREE_LODS) { if (L.ox == null) { L.parent.updateWorldMatrix(true, false); L.ox = L.parent.matrixWorld.elements[12]; L.oz = L.parent.matrixWorld.elements[14]; }   // centre du carré en coordonnées du monde
    const d = Math.hypot(L.x + L.ox - cx, L.z + L.oz - cz); if (L.near) L.near.visible = !inside && d - L.r < LOD_D.b; if (L.far) L.far.visible = !inside && d + L.r > LOD_D.a && d - L.r < LOD_D.fb; }
}
/* ---------- les petits objets lointains (maisons, drapeaux, fanions, panneaux…) ne sont pas dessinés ---------- */
const FAR = [], FAR_R = 460, PROXY_D = 190, PCELL = 110, PROXY_CELLS = [], FAR_L = [];
/** performance : une maison est faite de dizaines de pièces (murs, volets, tuiles, fenêtres…), chacune dessinée à part.
 *  De loin (au-delà de PROXY_D), chaque quartier (carré de PCELL m) est montré par une copie figée où toutes les pièces
 *  de même matériau sont fusionnées : un seul dessin par matériau pour tout le quartier.
 *  Les contours, sprites, personnages, pièces transparentes et matériaux à nuanceur spécial restent tels quels. */
const _pm = new THREE.Matrix4(), _pinv = new THREE.Matrix4(), _pi = new THREE.Matrix4(), BASE_OBC = new THREE.MeshStandardMaterial().onBeforeCompile;
function proxyable(m, parent) {
  if (!m.isMesh || m.isOutline || m.isSkinnedMesh || (m.isInstancedMesh && (m.instanceColor || m.count > 64)) || Array.isArray(m.material) || !m.material || m.material.transparent || m.morphTargetInfluences) return false;
  for (let p = m; p && p !== parent; p = p.parent) if (!p.visible) return false;
  const mt = m.material, g = m.geometry;
  if (mt.isShaderMaterial || (mt.onBeforeCompile !== BASE_OBC && !(mt.userData.toon && /^toon[a-z]*$/i.test(mt.customProgramCacheKey())))) return false;   // nuanceur maison (vent, vagues…)
  // seulement les petites pièces (volets, fenêtres, poutres…) : ce sont elles qui font le nombre de dessins, et la copie reste légère en mémoire
  return !!g.attributes.position && g.attributes.position.count * (m.isInstancedMesh ? m.count : 1) <= 900 && !Object.keys(g.morphAttributes).length && !Object.values(g.attributes).some(v => v.isInterleavedBufferAttribute);
}
function buildProxies() {
  for (const c of PROXY_CELLS) { c.pg.removeFromParent(); c.pg.children.forEach(m => m.geometry.dispose()); } PROXY_CELLS.length = 0;
  const cells = new Map();
  for (const f of FAR) {
    f.hide = null; const p = f.o.parent; if (f.r < 2.5 || !p) continue;
    let vis = true; for (let q = p; q; q = q.parent) if (!q.visible) { vis = false; break; } if (!vis) continue;   // ancien village caché : pas de copie
    const k = p.uuid + ':' + Math.floor(f.x / PCELL) + ',' + Math.floor(f.z / PCELL); let c = cells.get(k); if (!c) cells.set(k, c = { parent: p, ents: [] }); c.ents.push(f);
  }
  for (const c of cells.values()) {
    _pinv.copy(c.parent.matrixWorld).invert();
    const byKey = new Map();
    for (const f of c.ents) f.o.traverse(m => {
      if (!proxyable(m, c.parent)) return; const g = m.geometry;
      const key = m.material.uuid + '|' + (g.index ? 'i' : 'n') + '|' + Object.entries(g.attributes).map(([k, v]) => k + v.itemSize + (v.normalized ? 'n' : '') + v.array.constructor.name).sort().join(',');
      let e = byKey.get(key); if (!e) byKey.set(key, e = { mat: m.material, list: [] }); e.list.push([m, f]);
    });
    const pg = new THREE.Group(); let n = 0;
    for (const e of byKey.values()) {
      if (e.list.length < 2) continue;   // rien à gagner
      const geos = []; for (const [m] of e.list) {
        if (!m.isInstancedMesh) { const g = m.geometry.clone(); g.applyMatrix4(_pm.multiplyMatrices(_pinv, m.matrixWorld)); geos.push(g); continue; }
        for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, _pi); const g = m.geometry.clone(); g.applyMatrix4(_pm.multiplyMatrices(_pinv, m.matrixWorld).multiply(_pi)); geos.push(g); }   // chaque copie d'un « instancié » devient une pièce
      }
      let geo = null; try { geo = mergeGeometries(geos, false); } catch { geo = null; } geos.forEach(g => g.dispose());
      if (!geo) continue;
      geo.computeBoundingSphere();
      const pm = new THREE.Mesh(geo, e.mat); pm.receiveShadow = true; pm.matrixAutoUpdate = false; pg.add(pm);
      for (const [m, f] of e.list) (f.hide || (f.hide = [])).push(m); n += e.list.length;
    }
    if (n < 6) { pg.children.forEach(m => m.geometry.dispose()); for (const f of c.ents) f.hide = null; continue; }
    let x = 0, z = 0; for (const f of c.ents) { x += f.x / c.ents.length; z += f.z / c.ents.length; }
    let r = 0; for (const f of c.ents) r = Math.max(r, Math.hypot(f.x - x, f.z - z) + f.r);
    pg.name = 'loin'; pg.visible = false; pg.matrixAutoUpdate = false; pg.userData.styledTree = true; c.parent.add(pg);
    PROXY_CELLS.push({ pg, x, z, r, ents: c.ents.filter(f => f.hide), loin: false });
  }
}
function buildFarCull() {
  const skip = new Set(); for (const c of CHUNKS.values()) skip.add(c.g).add(c.small).add(c.lod); for (const L of LODS.values()) skip.add(L.g);
  const b = new THREE.Box3(), sp = new THREE.Sphere(); FAR.length = 0;
  // performance : un grand groupe (bornes, clôtures, lampadaires de toute la région, décor des arènes…) était dessiné en entier même à 1 km :
  // on descend dans ses enfants, et chacun est masqué au loin séparément
  const add = (o, depth) => {
    b.setFromObject(o); if (b.isEmpty()) return; b.getBoundingSphere(sp);
    // un groupe large (objets éparpillés sur 100 m autour d'une ville) est découpé : chaque objet est masqué et fusionné séparément
    const split = !o.isMesh && depth < 3 && !o.userData.noCull && o.children.length > 0 && (o.userData.farSplit || sp.radius > 90 || (sp.radius > 40 && !o.children.some(k => k.isSprite || k.isLight)));   // lueurs et lumières : restent masquées avec leur groupe
    if (!split) { if (sp.radius <= 90) FAR.push({ o, x: sp.center.x, z: sp.center.z, r: sp.radius }); return; }
    for (const k of [...o.children]) if (k.name !== 'loin' && k.visible && !k.isSprite && !k.isLight) add(k, depth + 1);
  };
  for (const o of [...REGION.group.children]) {
    if (skip.has(o) || o.isSprite || o.name === 'loin' || o.userData.noCull || o === ADV.barrier || o === ADV.machine) continue;
    add(o, 0);
  }
  // les deux versions du village (groupes « jamais masqués » en entier) : chaque maison, lampe… est masquée au loin, elle aussi
  const V = villageGroups(), pairs = new Set(); for (const q of V.pairs) pairs.add(q.old).add(q.neo);
  for (const vg of [V.oldG, V.neoG]) for (const o of vg ? [...vg.children] : []) {
    if (!o.visible || o.name === 'loin' || pairs.has(o) || o.isSprite) continue;
    b.setFromObject(o); if (b.isEmpty()) continue; b.getBoundingSphere(sp); if (sp.radius > 90) continue;
    FAR.push({ o, x: sp.center.x, z: sp.center.z, r: sp.radius });
  }
  buildProxies();
  // petits sprites (lueurs, étincelles, images…) : leur « visible » appartient au jeu (jour / nuit…), on les retire du dessin au loin par le calque 0
  FAR_L.length = 0;
  const addS = s => {
    if (!s.isSprite || !s.layers.isEnabled(0)) return;
    const e = s.matrixWorld.elements, size = Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]));
    if (size > 12 || e[13] > 200) return;   // grands sprites et ciel : jamais
    FAR_L.push({ o: s, r: s.material.blending === THREE.AdditiveBlending ? Math.max(size, 6) : size, on: true });   // une lueur se voit de plus loin
  };
  REGION.group.updateMatrixWorld(true); REGION.group.traverse(addS);
  // groupes « jamais masqués » (trains, zones désert / neige / éoliennes…) : même chose pour leurs petites pièces, à leur position du moment (les trains roulent)
  for (const o of REGION.group.children) if (o.userData.noCull && o !== V.oldG && o !== V.neoG) o.traverse(m => {
    if (!m.isMesh || m.isInstancedMesh || !m.frustumCulled || !m.layers.isEnabled(0)) return;
    const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (!g.boundingSphere) return;
    const e = m.matrixWorld.elements, r = g.boundingSphere.radius * Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));
    if (r > 0 && r <= 60) FAR_L.push({ o: m, r, c: g.boundingSphere.center.clone(), on: true });
  });
}
let farK = 0;
function cullFar() {
  if (--farK > 0) return; farK = 6;
  const cx = camera.position.x, cz = camera.position.z;
  // les petits objets disparaissent plus tôt (un panneau de 1 m à 200 m fait quelques pixels) : beaucoup moins d'appels de dessin
  for (const f of FAR) {
    const d = Math.min(FAR_R, 140 + f.r * 50) + f.r, d2 = (f.x - cx) ** 2 + (f.z - cz) ** 2, on = d2 < d * d; f.o.visible = on;
  }
  // de loin, la copie fusionnée du quartier remplace les pièces des maisons
  for (const c of PROXY_CELLS) {
    const d2 = (c.x - cx) ** 2 + (c.z - cz) ** 2, loin = d2 > (PROXY_D + c.r) ** 2 && d2 < (FAR_R + c.r) ** 2;
    if (loin !== c.loin) { c.loin = loin; c.pg.visible = loin; for (const f of c.ents) for (const m of f.hide) m.visible = !loin; }
  }
  for (const s of FAR_L) {
    const e = s.o.matrixWorld.elements, c = s.c, x = c ? e[0] * c.x + e[4] * c.y + e[8] * c.z + e[12] : e[12], z = c ? e[2] * c.x + e[6] * c.y + e[10] * c.z + e[14] : e[14];
    const d = Math.min(FAR_R, 140 + s.r * 50) + s.r, on = (x - cx) ** 2 + (z - cz) ** 2 < d * d;
    if (on !== s.on) { s.on = on; if (on) s.o.layers.enable(0); else s.o.layers.disable(0); }
  }
}
/* ---------- collines entre les chemins : elles étaient de grands aplats verts ; un tapis de touffes, fleurs, fougères et cailloux les habille ---------- */
const TERR = { x0: -608, x1: 388, z0: -958, z1: 458 };
/** colline herbeuse hors des chemins (sol « pierre » pour les pas) : ni ville, ni neige, ni plage, ni pente de falaise */
function hillGrass(lx, lz) {
  if (lx < TERR.x0 || lx > TERR.x1 || lz < TERR.z0 || lz > Math.min(TERR.z1, NORD_Z - 20)) return false;
  const h = heightLocal(lx, lz); if (h < 2.2 || h > 140 || bourgUnderMtn(lx, lz, h)) return false;
  return Math.hypot(heightLocal(lx + 1, lz) - heightLocal(lx - 1, lz), heightLocal(lx, lz + 1) - heightLocal(lx, lz - 1)) / 2 < 1.6;
}
const HCOV = { chunks: [], all: [], k: -1 };
function hillCover(group) {
  const R = rnd(5151), CHK = 128, chunks = new Map();   // grands carrés : peu d’appels de dessin
  const put = (type, lx, lz, sc, tilt = 0.5) => {
    const q = pickNature(type, R); if (!q) return;
    const h = heightLocal(lx, lz), n = new THREE.Vector3(heightLocal(lx - 1, lz) - heightLocal(lx + 1, lz), 2, heightLocal(lx, lz - 1) - heightLocal(lx, lz + 1)).normalize().lerp(new THREE.Vector3(0, 1, 0), 1 - tilt).normalize();
    const qt = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), n).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * TAU)), k = q.k * sc;
    const m = new THREE.Matrix4().compose(new THREE.Vector3(RX + lx, h - 0.1, RZ + lz), qt, new THREE.Vector3(k, k * (0.85 + R() * 0.3), k));
    const ck = Math.floor(lx / CHK) + ',' + Math.floor(lz / CHK); let c = chunks.get(ck); if (!c) chunks.set(ck, c = { x: (Math.floor(lx / CHK) + 0.5) * CHK, z: (Math.floor(lz / CHK) + 0.5) * CHK, by: new Map() });
    if (!c.by.has(q.name)) c.by.set(q.name, []); c.by.get(q.name).push(m);
  };
  const W = TERR.x1 - TERR.x0, D = TERR.z1 - TERR.z0;
  for (let i = 0; i < 110000; i++) {
    const lx = TERR.x0 + R() * W, lz = TERR.z0 + R() * D, d = wdist(lx, lz);
    if (d < 2) continue;   // les chemins ont déjà le gazon 3D et leurs bordures
    if (!hillGrass(lx, lz) || inPatch(lx, lz) || nearBuilding(lx, lz) || townSolK(lx, lz) > 0.2 || inBourgSol(lx, lz, 4) || gravelW(lx, lz) > 0.05) continue;
    const fl = 0.5 + 0.5 * fbm(lx * 0.02 + 3, lz * 0.02 - 17, 2), cl = 0.5 + 0.5 * fbm(lx * 0.03 + 21, lz * 0.03 - 8, 2), x = R();
    if (fl > 0.68 && x < 0.5) put(R() < 0.75 ? 'bloom' : 'fleurs', lx, lz, 0.9 + R() * 0.5);
    else if (cl > 0.64 && x < 0.4) { for (let j = 0; j < 3; j++) put('trefle', lx + (R() - 0.5) * 2.4, lz + (R() - 0.5) * 2.4, 3.4 + R() * 2.4, 0.9); }
    else if (x < 0.08) put('fern', lx, lz, 0.9 + R() * 0.6, 0.3);
    else if (x < 0.11) put('wisp', lx, lz, 0.9 + R() * 0.5, 0.3);
    else if (x < 0.12) put('framboise', lx, lz, 0.9 + R() * 0.4, 0.3);
    else if (x < 0.128) put('rock', lx, lz, 0.5 + R() * 1.1, 0.8);
    else put('herbe', lx, lz, 1.2 + R() * 0.9, 0.4);
  }
  for (const c of chunks.values()) {
    const cg = new THREE.Group(); cg.userData.cx = c.x; cg.userData.cz = c.z; group.add(cg);
    for (const [name, list] of c.by) {
      const src = NATURE[name]; if (!src) continue;
      for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; }   // mélangées : en Basse on coupe la fin sans faire de trou
      for (const pt of src.parts) { const im = new THREE.InstancedMesh(pt.geo, pt.mat, list.length); list.forEach((mm, i) => im.setMatrixAt(i, mm)); im.castShadow = false; im.receiveShadow = true; im.userData.noFloor = true; im.userData.foliage = true; im.userData.full = list.length; im.computeBoundingSphere(); cg.add(im); HCOV.all.push(im); }
    }
    HCOV.chunks.push(cg);
  }
}
/** chaque image dans la région : carrés lointains masqués, densité selon la qualité graphique */
function hillCoverUpdate(on) {
  const k = G.quality === 'basse' ? 0.5 : G.quality === 'normale' ? 0.75 : 1;
  if (k !== HCOV.k) { HCOV.k = k; for (const im of HCOV.all) im.count = Math.ceil(im.userData.full * k); }
  const cx = camera.position.x - RX, cz = camera.position.z - RZ, far = G.quality === 'basse' ? 230 : 330;
  for (const cg of HCOV.chunks) cg.visible = on && Math.hypot(cg.userData.cx - cx, cg.userData.cz - cz) < far;
}
/* ---------- bords de routes : transitions naturelles entre les zones ---------- */
function routeEdges(group) {
  const R = rnd(777), batches = new Map(), tufts = [], pebbles = [], moss = [];
  const add = (type, x, z, sc, sy = 1, col = 0) => { if (col) REGION.colliders.push({ x: RX + x, z: RZ + z, r: col }); const q = pickNature(type, R); if (!q) return; let b = batches.get(q.name); if (!b) batches.set(q.name, b = { parts: q.parts, ms: [] }); b.ms.push(compose(RX + x, heightLocal(x, z) - 0.15, RZ + z, 0, R() * TAU, 0, sc * q.k, sc * q.k * sy, sc * q.k)); };
  const along = (pts, step, fn) => { for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / L, nz = (bx - ax) / L; for (let t = 0; t < L; t += step) fn(ax + (bx - ax) * t / L, az + (bz - az) * t / L, nx, nz); } };
  const ok = (x, z) => wdist(x, z) < -0.6 && !inPatch(x, z) && !nearBuilding(x, z) && !(Math.abs(z - RIVER_Z) < 9 && z < -380);
  const side = (x, z, nx, nz, o, sd) => [x + nx * o * sd, z + nz * o * sd];
  // Route 1 : sentier de terre bordé de touffes d'herbe et de fleurs simples
  along(PATH, 1.6, (x, z, nx, nz) => { if (z > 165 || z < -105) return; for (const sd of [-1, 1]) { const [px, pz] = side(x, z, nx, nz, 3.7 + R() * 1.8, sd); if (!ok(px, pz)) continue; tufts.push(compose(RX + px, heightLocal(px, pz) - 0.1, RZ + pz, 0, R() * TAU, 0, 0.32 + R() * 0.2)); if (R() < 0.18) add('bloom', px + (R() - 0.5) * 2, pz + (R() - 0.5) * 2, 0.7 + R() * 0.3); } });
  // Route 2 : petits cailloux, fougères et murets de roche basse
  along([...EXIT, ...ROUTE2.slice(1)], 1.4, (x, z, nx, nz) => {
    for (const sd of [-1, 1]) {
      const [px, pz] = side(x, z, nx, nz, 3.4 + R() * 3, sd); if (ok(px, pz)) pebbles.push(compose(RX + px, heightLocal(px, pz) - 0.05, RZ + pz, R(), R() * TAU, R(), 0.18 + R() * 0.22, 0.12 + R() * 0.12, 0.18 + R() * 0.22));
      if (R() < 0.12) { const [fx, fz] = side(x, z, nx, nz, 6 + R() * 5, sd); if (ok(fx, fz)) add('fern', fx, fz, 0.8 + R() * 0.5); }
    }
  });
  along(ROUTE2, 4.2, (x, z, nx, nz) => { for (const sd of [-1, 1]) { const [px, pz] = side(x, z, nx, nz, 15.5 + R() * 1.5, sd); if (wdist(px, pz) < 0.5 && !(Math.abs(pz - RIVER_Z) < 9)) add('rock', px, pz, 0.8 + R() * 0.4, 0.55, 1.3); } });
  // Route 3 : rochers moussus et ligne électrique jusqu'à la grotte du Mont-Éclair
  along(ROUTE3, 3.5, (x, z, nx, nz) => { for (const sd of [-1, 1]) { const [px, pz] = side(x, z, nx, nz, 7 + R() * 4, sd); if (!ok(px, pz) || R() < 0.45) continue; add('rock', px, pz, 0.6 + R() * 0.5, 0.8, 1.1); add('fern', px + (R() - 0.5) * 3, pz + (R() - 0.5) * 3, 0.9 + R() * 0.4); } });
  const poles = []; along(ROUTE3, 19, (x, z, nx, nz) => { const [px, pz] = side(x, z, nx, nz, 9.5, 1); poles.push([px, pz]); });
  poles.push([-178, -650]);
  const wood = mat('#6b4a2e'), ins = mat('#e8e2d2', { roughness: 0.3 }), tops = [];
  for (const [px, pz] of poles) {
    const y = heightLocal(px, pz), g = new THREE.Group(); g.position.set(RX + px, y, RZ + pz); group.add(g);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 8, 8), wood); pole.position.y = 4; pole.castShadow = true; g.add(pole);
    box(g, 3.2, 0.25, 0.25, wood, 0, 7.4, 0); for (const sx of [-1.3, 0, 1.3]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.4, 8), ins); c.position.set(sx, 7.7, 0); g.add(c); }
    REGION.colliders.push({ x: RX + px, z: RZ + pz, r: 0.6 }); tops.push(new THREE.Vector3(RX + px, y + 7.85, RZ + pz)); addOutlines(g, 0.05);
  }
  const cable = mat('#1c1c22');
  for (let i = 0; i < tops.length - 1; i++) for (const off of [-1.3, 1.3]) {
    const a = tops[i].clone(), b = tops[i + 1].clone(), dx = b.x - a.x, dz = b.z - a.z, L = Math.hypot(dx, dz) || 1, ox = -dz / L * off, oz = dx / L * off; a.x += ox; a.z += oz; b.x += ox; b.z += oz;
    const pts = []; for (let k = 0; k <= 12; k++) { const t = k / 12; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * 1.4, 0))); }
    group.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 16, 0.05, 4), cable));
  }
  // instances
  const tuftGeo = grassClump(R), tuftMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 }); tuftMat.userData.foliage = true;
  const put = (geo, matl, list, cast = false) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, matl, list.length); list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = cast; im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); };
  put(tuftGeo, tuftMat, tufts);
  { const tg = group.children[group.children.length - 1], neoTuft = softenGeo(tuftGeo); if (tufts.length && tg.geometry === tuftGeo) {
    if (PLANTES.ready) {   // nouveau style : touffes du pack de plantes (dans un groupe : le masquage au loin n'y touche pas)
      const wrap = new THREE.Group(), pool = PLANTES.grass, lists = pool.map(() => []); group.remove(tg); wrap.add(tg); group.add(wrap);
      tufts.forEach((m, i) => lists[(i * 5 + (i >> 3)) % pool.length].push(m));
      const ims = pool.map((c, k) => { if (!lists[k].length) return null; const im = new THREE.InstancedMesh(c.geo, plantMat(c.mat, 0.07), lists[k].length); lists[k].forEach((m, i) => im.setMatrixAt(i, m)); im.receiveShadow = true; im.computeBoundingSphere(); wrap.add(im); return im; }).filter(Boolean);
      const vis = s => { tg.visible = s === 'ancien'; for (const im of ims) im.visible = s !== 'ancien'; }; vis(VILLAGE.style); VILLAGE.swaps.push(vis);
    } else VILLAGE.swaps.push(s => { tg.geometry = s !== 'ancien' ? neoTuft : tuftGeo; });
  } }
  put(new THREE.DodecahedronGeometry(1, 0), mat('#9a948a'), pebbles); put(new THREE.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI / 2), mat('#5f8a3a'), moss);
  for (const b of batches.values()) for (const part of b.parts) put(part.geo, part.mat, b.ms, true);
}
/* ---------- hautes herbes « Pokémon » : touffes de brins pointus qui ondulent au vent ---------- */
function grassClump(R) {
  const pos = [], col = [], idx = []; const base = new THREE.Color('#24602a'), mid = new THREE.Color('#3f9438'), tip = new THREE.Color('#a6dc5c'), c = new THREE.Color();
  const blades = 9;
  for (let b = 0; b < blades; b++) {
    const a = b / blades * TAU + R() * 0.6, rr = 0.15 + R() * 0.45, bx = Math.cos(a) * rr, bz = Math.sin(a) * rr;
    const h = 1.35 + R() * 0.75, w = 0.2 + R() * 0.08, lean = 0.25 + R() * 0.35, fa = a + (R() - 0.5) * 0.8, ry = a + Math.PI / 2 + (R() - 0.5);
    const tx = Math.cos(ry), tz = Math.sin(ry), ox = Math.cos(fa), oz = Math.sin(fa), v0 = pos.length / 3, SEG = 4;
    for (let k = 0; k <= SEG; k++) {
      const t = k / SEG, y = t * h, bend = lean * t * t, ww = w * (1 - t) * (k === SEG ? 0 : 1) + (k === SEG ? 0 : 0.01);
      const cx = bx + ox * bend, cz = bz + oz * bend;
      pos.push(cx - tx * ww, y, cz - tz * ww, cx + tx * ww, y, cz + tz * ww);
      c.copy(base).lerp(mid, Math.min(1, t * 1.6)); if (t > 0.6) c.lerp(tip, (t - 0.6) / 0.4);
      for (let j = 0; j < 2; j++) col.push(c.r, c.g, c.b);
      if (k < SEG) { const i = v0 + k * 2; idx.push(i, i + 1, i + 2, i + 1, i + 3, i + 2); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  // normales tournées vers le ciel : éclairage doux et uniforme, comme dans les jeux
  const n = g.attributes.normal; for (let i = 0; i < n.count; i++) { n.setXYZ(i, n.getX(i) * 0.35, 1, n.getZ(i) * 0.35); } n.needsUpdate = true; g.normalizeNormals();
  return g;
}
/** une touffe peut-elle pousser ici ? (au Grand Nord et aux Sables d'Or, la distance vaut 0 à l'intérieur : on teste la neige, le sable ; dans la prairie de Lacsérène, le test de la zone elle-même) */
function grassOff(pt, lx, lz) {
  if (pt.snow || pt.sand) return wdist(lx, lz) > 0.5 || neigeBlocked(lx, lz) || neigeSurface(lx, lz);
  if (pt.meadow) return !pt.ok(RX + lx, RZ + lz);
  return wdist(lx, lz) > -0.8 || (Math.abs(lz - RIVER_Z) < 6 && lz < -380);
}
function tallGrass(group, R) {
  const geos = [grassClump(R), grassClump(R), grassClump(R)], neoGeos = geos.map(softenGeo);
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95 });
  mat.defines = { WIND_AMP: '0.07' };
  mat.onBeforeCompile = sh => {
    sh.uniforms.uTime = G.uTime;
    sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 ip = vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #else
        vec3 ip = vec3(0.0);
      #endif
      float sway = (sin(uTime*1.6 + ip.x*0.21 + ip.z*0.17) + 0.45*sin(uTime*3.1 + ip.x*0.5 + ip.z*0.3)) * WIND_AMP * position.y * position.y;
      transformed.x += sway; transformed.z += sway * 0.6;`);
  };
  mat.customProgramCacheKey = () => 'tallgrass';
  mat.userData.foliage = true;
  // hautes herbes enneigées du Grand Nord : mêmes brins, givrés
  const snowMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.9, color: '#d8ece4', emissive: '#5f7f86', emissiveIntensity: 0.4 });
  // paquets de neige posés sur les touffes (ils ondulent avec les brins)
  const capMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.75, emissive: '#b8cfe0', emissiveIntensity: 0.45, flatShading: true });
  capMat.defines = mat.defines; capMat.onBeforeCompile = mat.onBeforeCompile; capMat.customProgramCacheKey = () => 'tallgrass-cap'; capMat.userData.foliage = true;
  const capGeo = (() => { const parts = [[0, 1.3, 0, 0.5], [0.34, 1.12, 0.22, 0.3], [-0.3, 1.02, -0.24, 0.27], [0.05, 0.9, -0.42, 0.22]].map(([x, y, z, rr]) => { const g = new THREE.IcosahedronGeometry(rr, 1); g.scale(1, 0.5, 1); g.translate(x, y, z); return g; });
    const pos = []; for (const g of parts) { const gi = g.index ? g.toNonIndexed() : g; const p = gi.attributes.position.array; for (let i = 0; i < p.length; i++) pos.push(p[i]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; })();
  snowMat.defines = mat.defines; snowMat.onBeforeCompile = mat.onBeforeCompile; snowMat.customProgramCacheKey = () => 'tallgrass-snow'; snowMat.userData.foliage = true;
  // hautes herbes ensablées des Sables d'Or : brins secs et dorés, avec du sable posé dessus
  const sandMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.95, color: '#e8d48a', emissive: '#6a5020', emissiveIntensity: 0.25 });
  sandMat.defines = mat.defines; sandMat.onBeforeCompile = mat.onBeforeCompile; sandMat.customProgramCacheKey = () => 'tallgrass-sand'; sandMat.userData.foliage = true;
  const sandCapMat = new THREE.MeshStandardMaterial({ color: '#ecd096', roughness: 1, emissive: '#7a5a28', emissiveIntensity: 0.2, flatShading: true });
  sandCapMat.defines = mat.defines; sandCapMat.onBeforeCompile = mat.onBeforeCompile; sandCapMat.customProgramCacheKey = () => 'tallgrass-sandcap'; sandCapMat.userData.foliage = true;
  // hautes herbes violettes de Lumibrise : les mêmes brins, recolorés du violet profond au lilas lumineux
  const violetMat = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.85, emissive: '#5a1aa8', emissiveIntensity: 0.32 });
  violetMat.defines = mat.defines; violetMat.onBeforeCompile = mat.onBeforeCompile; violetMat.customProgramCacheKey = () => 'tallgrass-violet'; violetMat.userData.foliage = true;
  const toViolet = g => { const v = g.clone(), c = v.attributes.color; if (!c) return v; const a = new THREE.Color('#2a0f5a'), b = new THREE.Color('#8a4ae0'), t = new THREE.Color('#f0b8ff'), q = new THREE.Color();
    const arr = new Float32Array(c.array.length); for (let i = 0; i < c.count; i++) { const k = Math.min(1, Math.max(0, (c.getY(i) - 0.14) / 0.72)); q.copy(a).lerp(b, Math.min(1, k * 1.6)).lerp(t, Math.max(0, k - 0.6) / 0.4); arr[i * 3] = q.r; arr[i * 3 + 1] = q.g; arr[i * 3 + 2] = q.b; }
    v.setAttribute('color', new THREE.BufferAttribute(arr, 3)); return v; };
  const vGeos = geos.map(toViolet), vNeo = neoGeos.map(toViolet);
  // nouveau style : vraies touffes d'herbe du pack de plantes (ondulent au vent) ; l'ancien style garde les brins d'origine
  const pack = PLANTES.ready, packMat = (c, pt) => pt.snow ? plantMat(c.mat, 0.06, ['#6f8f99', '#f2fbff'], 'neige') : pt.sand ? plantMat(c.mat, 0.06, ['#6a4c1c', '#f3dd92'], 'sable') : pt.violet ? plantMat(c.mat, 0.07, ['#2a0f5a', '#f0b8ff'], 'violet') : plantMat(c.mat, 0.07, ['#0c3312', '#5fae3c'], 'vert');
  for (const pt of REGION.patches) {
    const lists = geos.map(() => []), caps = [], pool = pack ? (pt.sand && PLANTES.dry.length ? PLANTES.dry : PLANTES.grass) : [], plists = pool.map(() => []), pg = new THREE.Group(); group.add(pg);   // un groupe par zone : le masquage au loin agit sur le groupe, le style sur chaque touffe
    const n = Math.round(pt.r * pt.r * (pt.snow || pt.sand ? 3 : 2.6));
    for (let i = 0; i < n; i++) {
      const a = R() * TAU, d = Math.sqrt(R()) * (pt.r + 0.8), lx = pt.lx + Math.cos(a) * d, lz = pt.lz + Math.sin(a) * d;
      if (grassOff(pt, lx, lz)) continue;   // au Grand Nord, la distance vaut 0 (et pas moins) à l'intérieur
      const edge = 1 - smooth(pt.r - 1.5, pt.r + 0.8, d), sc = (0.75 + R() * 0.4) * (0.55 + 0.45 * edge);
      const m = compose(RX + lx, heightLocal(lx, lz) - 0.15, RZ + lz, 0, R() * TAU, 0, sc * 1.15, sc * (1 + R() * 0.25), sc * 1.15);
      lists[i % 3].push(m); if ((pt.snow || pt.sand) && R() < 0.62) caps.push(m);
      if (pool.length) plists[(i * 7 + (i >> 2)) % pool.length].push(m);
    }
    // les touffes du pack sont plus fines que les anciennes : on en ajoute (tirage à part, pour garder l'ancien style identique)
    if (pool.length) {
      const R4 = rnd(Math.round(pt.lx * 31 + pt.lz * 17) | 0);
      for (let i = 0; i < n * 4.5; i++) {
        const a = R4() * TAU, d = Math.sqrt(R4()) * (pt.r + 0.6), lx = pt.lx + Math.cos(a) * d, lz = pt.lz + Math.sin(a) * d;
        if (grassOff(pt, lx, lz)) continue;
        const edge = 1 - smooth(pt.r - 1.5, pt.r + 0.6, d), sc = (0.8 + R4() * 0.4) * (0.6 + 0.4 * edge);
        plists[Math.floor(R4() * pool.length)].push(compose(RX + lx, heightLocal(lx, lz) - 0.15, RZ + lz, 0, R4() * TAU, 0, sc * 1.6, sc * (1.1 + R4() * 0.3), sc * 1.6));
      }
    }
    if (caps.length) { const im = new THREE.InstancedMesh(capGeo, pt.sand ? sandCapMat : capMat, caps.length); caps.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = false; im.receiveShadow = true; im.userData.kind = 'grass'; im.computeBoundingSphere(); pg.add(im); }
    geos.forEach((g, k) => {
      if (!lists[k].length) return;
      const im = new THREE.InstancedMesh(pt.violet ? vGeos[k] : g, pt.snow ? snowMat : pt.sand ? sandMat : pt.violet ? violetMat : mat, lists[k].length); lists[k].forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = false; im.receiveShadow = true; im.userData.kind = 'grass'; im.computeBoundingSphere(); pg.add(im);
      if (pack) { im.visible = VILLAGE.style === 'ancien'; VILLAGE.swaps.push(s => { im.visible = s === 'ancien'; }); }
      else if (pt.violet) VILLAGE.swaps.push(s => { im.geometry = s !== 'ancien' ? vNeo[k] : vGeos[k]; });
      else VILLAGE.swaps.push(s => { im.geometry = s !== 'ancien' ? neoGeos[k] : g; });   // nouveau style : brins aux tons plus doux
    });
    pool.forEach((c, k) => {
      if (!plists[k].length) return;
      const im = new THREE.InstancedMesh(c.geo, packMat(c, pt), plists[k].length); plists[k].forEach((m, i) => im.setMatrixAt(i, m));
      im.castShadow = false; im.receiveShadow = true; im.userData.kind = 'grass'; im.computeBoundingSphere(); pg.add(im);
      im.visible = VILLAGE.style !== 'ancien'; VILLAGE.swaps.push(s => { im.visible = s !== 'ancien'; });
    });
    if (pool.length && !pt.snow && !pt.sand) grassUnderlay(pg, pt);
  }
}
/** sol plus sombre sous une zone de hautes herbes : de loin, la zone se détache du pré (comme dans les jeux Pokémon) */
const underMat = new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, depthWrite: false, roughness: 1, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
function grassUnderlay(pg, pt) {
  const S = 2 * (pt.r + 3), n = Math.max(8, Math.round(S / 1.5)), geo = new THREE.PlaneGeometry(S, S, n, n); geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 4), c = new THREE.Color(pt.violet ? '#2e1260' : '#1f4f17');
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i), lx = pt.lx + x, lz = pt.lz + z, d = Math.hypot(x, z);
    pos.setY(i, heightLocal(lx, lz) + 0.05);
    const a = (1 - smooth(pt.r - 1, pt.r + 2.6, d)) * (grassOff(pt, lx, lz) ? 0 : 0.72);
    col[i * 4] = c.r; col[i * 4 + 1] = c.g; col[i * 4 + 2] = c.b; col[i * 4 + 3] = a;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.computeVertexNormals();
  const m = new THREE.Mesh(geo, underMat); m.position.set(RX + pt.lx, 0, RZ + pt.lz); m.receiveShadow = true; m.renderOrder = -1;
  m.userData.noFloor = true; m.userData.noToon = true; m.userData.kind = 'grass'; pg.add(m);
  m.visible = VILLAGE.style !== 'ancien'; VILLAGE.swaps.push(s => { m.visible = s !== 'ancien'; });
}
/** nature du sol sous les pieds (pour les bruits de pas) : mêmes règles que la couleur du terrain */
export function groundKind(x, z, isl) {
  if (!isl) return 'herbe';
  if (isl.cave) return 'grotte';
  if (isl.interior) { const f = isl.floor && isl.floor[0]; return f === 'bois' ? 'bois' : f === 'pierre' ? 'pierre' : 'carreaux'; }
  if (isl !== REGION) return { glace: 'neige', tropical: 'sable', volcan: 'pierre', rocher: 'pierre' }[isl.biome] || 'herbe';
  const lx = x - RX, lz = z - RZ;
  if (lx > PLANET_X) return planetGround(lx, lz);
  if (lx < LIGUE_X) return ligueGround(lx, lz);
  if (rectD(lx, lz, RECTS.ponton) <= 0 || onBridge(lx, lz)) return 'bois';
  if (rectD(lx, lz, RECTS.arene) <= 0) return 'terre';
  if (inBourgSol(lx, lz, -2) || townSolK(lx, lz) > 0.5) return 'pave';   // Bourg-Pépère et les autres villes : dalles de pierre
  if (heightLocal(lx, lz) < 1.5 || (lz < -838 && rectD(lx, lz, RECTS.plage) < 2)) return 'sable';
  if (rectD(lx, lz, [-372, -248, -462, -328]) <= 0 || rectD(lx, lz, [-6, 130, -840, -660]) <= 0 || rectD(lx, lz, [-36, 36, 176, 206]) < 1 || rectD(lx, lz, [-6, 6, 160, 262]) < 0.5 || rectD(lx, lz, [-60, 64, -200, -128]) <= 0) return 'pave';
  if (gravelW(lx, lz) > 0.75) return 'terre';   // chemins de gravier : le gazon pousse jusqu'au bord visible du gravier
  if (lz > NORD_Z) return inPatch(lx, lz) ? 'hautes' : neigeGround(lx, lz);
  if (inPatch(lx, lz)) return 'hautes';
  if (wdist(lx, lz) > 30) return 'pierre';
  return 'herbe';
}
const inPatch = (lx, lz) => REGION.patches.some(p => (p.lx - lx) ** 2 + (p.lz - lz) ** 2 < (p.r + 2) ** 2);
const BUILD_SPOTS = [];
const nearBuilding = (lx, lz) => BUILD_SPOTS.some(([x, z, r]) => (x - lx) ** 2 + (z - lz) ** 2 < r * r);

/* ---------- bâtiments ---------- */
const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o });
function box(g, w, h, d, m, x, y, z, ry = 0) { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.rotation.y = ry; b.castShadow = b.receiveShadow = true; g.add(b); return b; }
function signTex(lines, bg = '#5b3a1e', fg = '#fff4d6', w = 1024, h = 360) { return signTexture(lines, bg, fg, 1024, Math.round(1024 * h / w)); }
/** toutes les maisons sont immobiles : on les fusionne par matériau (quelques dizaines d'objets à dessiner au lieu de ~900) */
function mergePixHouses(group) {
  group.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(group.matrixWorld).invert(), m4 = new THREE.Matrix4(), by = new Map(), victims = [];
  group.traverse(o => { if (o.isMesh && o.userData.pixPart) victims.push(o); });
  // une fenêtre ou une jardinière derrière une bannière / affiche : on l'enlève (l'image doit se voir en entier)
  const hidden = new Set(), bb = new THREE.Box3(), c = new THREE.Vector3();
  for (const o of victims) if (o.userData.winPart) {
    bb.setFromObject(o); bb.getCenter(c);
    for (const a of ART_SPOTS) { const dx = c.x - a.x, dz = c.z - a.z, nx = Math.sin(a.ry), nz = Math.cos(a.ry), along = dx * nz - dz * nx, depth = dx * nx + dz * nz;
      if (Math.abs(depth) < 2.2 && Math.abs(along) < a.w / 2 + 1.2 && Math.abs(c.y - a.y) < a.h / 2 + 1.2) { hidden.add(o.parent.uuid + ':' + o.userData.winPart); break; } }
  }
  for (const o of victims) {
    if (o.userData.winPart && hidden.has(o.parent.uuid + ':' + o.userData.winPart)) continue;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld));
    for (const n of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(n)) g.deleteAttribute(n);
    if (!by.has(o.material)) by.set(o.material, []); by.get(o.material).push(g);
  }
  for (const o of victims) { o.parent && o.parent.remove(o); o.geometry.dispose(); }
  const all = new THREE.Group(); all.name = 'maisons'; group.add(all);
  for (const [m, list] of by) { const geo = mergeGeometries(list, false); list.forEach(g => g.dispose()); if (!geo) continue; geo.computeBoundingSphere(); const me = new THREE.Mesh(geo, m); me.castShadow = me.receiveShadow = true; all.add(me); }
  addOutlines(all, 0.5);
}
function solid(lx, lz, w, d) { REGION.boxes.push({ x0: RX + lx - w / 2, x1: RX + lx + w / 2, z0: RZ + lz - d / 2, z1: RZ + lz + d / 2 }); BUILD_SPOTS.push([lx, lz, Math.max(w, d) * 0.75]); }
/* ---------- bâtiments médiévaux fantaisie (kits Kenney assemblés) ---------- */
const U = 4.4;
/** Porte : on entre en marchant dedans (pas besoin d'appuyer sur une touche) */
/* ---------- vraies portes : cadre de pierre, deux battants de bois qui s'ouvrent quand on approche ---------- */
let DOOR_TEX = null;
function doorTex() {
  return DOOR_TEX || (DOOR_TEX = canvasTex(256, 512, (g, W, H) => {
    for (let i = 0; i < 4; i++) { const v = 120 + (i % 2) * 18; g.fillStyle = `rgb(${v + 30},${v - 10},${v - 60})`; g.fillRect(i * 64, 0, 64, H); g.fillStyle = 'rgba(40,20,5,.45)'; g.fillRect(i * 64, 0, 4, H); }
    for (let k = 0; k < 40; k++) { g.fillStyle = 'rgba(60,30,10,.18)'; g.fillRect(Math.random() * W, Math.random() * H, 2, 20 + Math.random() * 60); }
    for (const y of [70, 256, 440]) { g.fillStyle = '#3a3a40'; g.fillRect(0, y - 14, W, 28); g.fillStyle = '#6a6a72'; for (let x = 16; x < W; x += 48) { g.beginPath(); g.arc(x, y, 6, 0, TAU); g.fill(); } }
  }));
}
function makeDoor(w = 2.4, h = 3.4, o = {}) {
  const g = new THREE.Group(), stone = o.stone ? mat(o.stone) : mat('#7a6650'), wood = pixMat(doorPixTex());
  { const dark = new THREE.MeshBasicMaterial({ color: '#000000' }); const b = box(g, w + 0.02, h, 0.04, dark, 0, h / 2, 0.0); b.userData.noToon = true; b.castShadow = false; }   // l'entrée : un trou noir bien visible (devant le mur, derrière les battants)
  for (const sx of [-1, 1]) box(g, 0.4, h + 0.3, 0.5, stone, sx * (w / 2 + 0.2), (h + 0.3) / 2, 0);
  box(g, w + 0.8, 0.4, 0.55, stone, 0, h + 0.25, 0); const step = new THREE.Mesh(tiledBox(w + 1.2, 0.3, 1.3), pixMat(stoneTex())); step.position.set(0, 0.15, 0.45); step.castShadow = step.receiveShadow = true; g.add(step);
  const leaves = [];
  for (const sx of [-1, 1]) {
    const piv = new THREE.Group(); piv.position.set(sx * w / 2, 0, 0.02); g.add(piv);
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.04, h - 0.05, 0.16), wood); leaf.position.set(-sx * w / 4, h / 2, 0); leaf.castShadow = true; piv.add(leaf);
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), mat('#d9a93a', { metalness: 0.7, roughness: 0.3 })); knob.position.set(-sx * (w / 2 - 0.28), h * 0.48, 0.12); piv.add(knob);
    leaves.push({ piv, sx });
  }
  if (o.lantern !== false) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.5, 0.35), new THREE.MeshStandardMaterial({ color: '#ffe7a0', emissive: '#ffb347', emissiveIntensity: 1.2 })); l.position.set(w / 2 + 0.75, h * 0.72, 0.25); g.add(l); box(g, 0.08, 0.08, 0.5, mat('#333'), w / 2 + 0.75, h * 0.72 + 0.32, 0.05); }
  if (o.accent) {   // petit auvent coloré : la porte se repère de loin
    const aw = new THREE.Mesh(new THREE.BoxGeometry(w + 1.5, 0.22, 1.35), mat(o.accent, { roughness: 0.5 })); aw.position.set(0, h + 0.78, 0.62); aw.rotation.x = 0.22; aw.castShadow = true; g.add(aw);
    const tr = new THREE.Mesh(new THREE.BoxGeometry(w + 1.55, 0.12, 0.1), mat('#ffffff', { roughness: 0.5 })); tr.position.set(0, h + 0.6, 1.28); g.add(tr);
    for (const sx of [-1, 1]) box(g, 0.08, 0.08, 1.1, mat('#3a3330'), sx * (w / 2 + 0.55), h + 0.62, 0.55);
  }
  return { g, leaves };
}
/* ---- plaques de nom au-dessus des portes + halo au sol : chaque entrée se voit de loin ---- */
const DOOR_KIND = [[/^centre/, '❤', '#e3350d'], [/^boutique/, '🛒', '#2a75bb'], [/^arene/, '★', '#e0a800'], [/^maison/, '⌂', '#4f9a3a'], [/^grotte/, '⛰', '#8a6a44'], [/^labo/, '⚗', '#2f8a6a'], [/^entrepot/, '⚙', '#6b4fa0']];
const doorKind = room => (DOOR_KIND.find(([re]) => re.test(room || '')) || [null, '➜', '#d8892a']).slice(1);
function doorPlate(name, icon, accent) {
  const H = 168, font = '700 84px Fredoka, sans-serif', cv = document.createElement('canvas'), m0 = cv.getContext('2d'); m0.font = font;
  const W = Math.ceil(m0.measureText(name).width + 236); cv.width = W; cv.height = H; const c = cv.getContext('2d');
  const rr = (x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  rr(4, 4, W - 8, H - 8, 34); const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#2b3550'); gr.addColorStop(1, '#141a2b'); c.fillStyle = gr; c.fill();
  c.lineWidth = 10; c.strokeStyle = accent; c.stroke(); rr(16, 16, W - 32, H - 32, 24); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
  c.fillStyle = accent; c.beginPath(); c.arc(92, H / 2, 54, 0, Math.PI * 2); c.fill(); c.lineWidth = 5; c.strokeStyle = '#ffffff'; c.stroke();
  c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '700 64px Fredoka, sans-serif'; c.fillText(icon, 92, H / 2 + 4);
  c.textAlign = 'left'; c.font = font; c.lineWidth = 10; c.strokeStyle = 'rgba(0,0,0,.55)'; c.strokeText(name, 170, H / 2 + 6); c.fillStyle = '#fff6dc'; c.fillText(name, 170, H / 2 + 6);
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return { t, aspect: W / H };
}
let haloTex = null;
function doorLabels(group) {
  if (!haloTex) haloTex = canvasTex(256, 256, (c, W, H) => { const g = c.createRadialGradient(W / 2, H / 2, W * 0.18, W / 2, H / 2, W / 2); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.55, 'rgba(255,255,255,.9)'); g.addColorStop(0.7, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H); });
  ADV.doorHalos = [];
  const side = new THREE.MeshStandardMaterial({ color: '#1d2433', roughness: 0.6 });
  for (const d of ADV.doors) {
    const R = ROOMS[d.room], name = (d.opt && d.opt.label) || (R && R.name); if (!name || d.opt && d.opt.label === false) continue;
    const [icon, accent] = doorKind(d.room), sx = Math.sin(d.ry), sz = Math.cos(d.ry), o = d.opt || {};
    const ld = d.dist + (o.labelDist != null ? o.labelDist : 0.5), lx = d.lx + sx * ld, lz = d.lz + sz * ld, gy = heightLocal(d.lx + sx * (d.dist + 0.6), d.lz + sz * (d.dist + 0.6));
    const { t, aspect } = doorPlate(name, icon, accent); let hh = 1.05, ww = hh * aspect; if (ww > 8) { ww = 8; hh = ww / aspect; }
    const face = new THREE.MeshBasicMaterial({ map: t, toneMapped: false }); face.userData.noToon = true;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(ww, hh, 0.12), [side, side, side, side, face, side]); plate.userData.noToon = true; plate.userData.noOcc = true;
    const y = gy + (o.labelY != null ? o.labelY : o.none ? 6 : (o.h || 3.4) + 1.3);
    plate.position.set(RX + lx, y, RZ + lz); plate.rotation.y = d.ry; group.add(plate);
    for (const k of [-1, 1]) { const rod = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, 0.6), side); rod.position.set(k * ww * 0.36, hh / 2 - 0.08, -0.33); plate.add(rod); }
    const hm = new THREE.MeshBasicMaterial({ map: haloTex, color: accent, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }); hm.userData.noToon = true;
    const hx = d.lx + sx * (d.dist + 1.9), hz = d.lz + sz * (d.dist + 1.9), halo = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), hm);
    halo.position.set(RX + hx, heightLocal(hx, hz) + 0.09, RZ + hz); halo.renderOrder = 2; halo.userData.noToon = true; group.add(halo); ADV.doorHalos.push(hm);
  }
}
function addDoor(lx, lz, ry, dist, room, dopt = {}) {
  const sx = Math.sin(ry), sz = Math.cos(ry);
  const door = { room, x: RX + lx + sx * (dist + 0.55), z: RZ + lz + sz * (dist + 0.55), out: { lx: lx + sx * (dist + 3.2), lz: lz + sz * (dist + 3.2) }, ry, lx, lz, dist, opt: dopt };
  ADV.doors.push(door); ADV.doorOf[room] = door;
  if (dopt.none) return;
  const d = makeDoor(dopt.w, dopt.h, { accent: doorKind(room)[1], ...dopt }), dx = lx + sx * (dist + 0.08), dz = lz + sz * (dist + 0.08);
  d.g.position.set(RX + dx, heightLocal(dx, dz) - 0.02, RZ + dz); d.g.rotation.y = ry; REGION.group.add(d.g);
  ADV.doorAnims.push({ leaves: d.leaves, x: RX + dx, z: RZ + dz, k: 0 });
  const m = new THREE.Mesh(new THREE.BoxGeometry(3, 0.08, 1.6), mat('#b33a2b')); m.position.set(RX + lx + sx * (dist + 0.9), heightLocal(lx + sx * (dist + 0.9), lz + sz * (dist + 0.9)) + 0.05, RZ + lz + sz * (dist + 0.9)); m.rotation.y = ry; m.receiveShadow = true; REGION.group.add(m);
}
function signBoard(parent, lines, x, y, z, w = 8, bg = '#5b3a1e', fg = '#fff4d6', frame, style) {
  const s = style ? fancySign(lines, style, w) : signMesh(lines, w, bg, fg, frame || '#4a3322'); s.position.set(x, y, z - 0.05); parent.add(s); return s;
}
/** une fenêtre (centre en coordonnées du monde) cachée par une bannière / affiche ? */
function behindArt(x, y, z) {
  for (const a of ART_SPOTS) { const dx = x - a.x, dz = z - a.z, nx = Math.sin(a.ry), nz = Math.cos(a.ry), along = dx * nz - dz * nx, depth = dx * nx + dz * nz;
    if (Math.abs(depth) < 2.2 && Math.abs(along) < a.w / 2 + 1.2 && Math.abs(y - a.y) < a.h / 2 + 1.2) return true; }
  return false;
}
/** maison d'une ville « nouveau style » : l'ancienne (pixel) et la nouvelle (maquette douce), une seule visible (Options) ;
 *  h.userData.onNeo : ce qu'il faut ajouter aussi sur la nouvelle (Poké Ball du Centre, antenne du labo…) */
function styledHouse(group, lx, lz, ry, o, room) {
  const h = medHouse(group, lx, lz, ry, o, room); h.userData.onNeo = [];
  if (!inStyled(lx, lz)) return h;
  const V = villageGroups(group);
  h.traverse(m => { m.userData.pixPart = false; }); V.oldG.add(h);
  VILLAGE.queue.push(() => {   // après la déco : les bannières décident où ne pas mettre de fenêtre
    const c = Math.cos(ry), sn = Math.sin(ry), p = h.position;
    const bb = new THREE.Box3(), ce = new THREE.Vector3(), gone = [];
    h.updateMatrixWorld(true); h.traverse(m => { if (m.isMesh && m.userData.winPart) { bb.setFromObject(m); bb.getCenter(ce); if (behindArt(ce.x, ce.y, ce.z)) gone.push(m); } });
    for (const m of gone) m.parent.remove(m);
    addOutlines(h, 0.5);
    const skipWin = (x, y, z) => behindArt(p.x + x * c + z * sn, p.y + y, p.z - x * sn + z * c);
    const n = cozyHouse({ U, ...o, town: townAt(lx, lz), topSign: !!o.sign, door: !room, skipWin }); n.position.copy(p); n.rotation.y = ry; V.neoG.add(n);
    if (o.sign) signBoard(n, o.sign, 0, (o.floors || 2) * U - U * 0.42, n.userData.size.d / 2 + 0.3, o.signW || 9, o.signBg, o.signFg, null, o.signStyle);
    for (const fn of h.userData.onNeo) fn(n);
  });
  return h;
}
/** Maison médiévale posée sur le terrain (+ socle de pierre, collisions, porte) */
function medHouse(group, lx, lz, ry, opts = {}, room) {
  const h = mergeByMat(pokeHouse({ U, ...opts, topSign: !!opts.sign })), { w, d } = h.userData.size;
  h.position.set(RX + lx, heightLocal(lx, lz) - 0.05, RZ + lz); h.rotation.y = ry; group.add(h);
  { const b = new THREE.Mesh(tiledBox(w + 0.9, 2.2, d + 0.9), pixMat(stoneTex(), '#d8d2c6')); b.position.y = -1.05; b.receiveShadow = true; h.add(b); }
  h.traverse(o => { if (o.isMesh) o.userData.pixPart = true; });   // fusionnées plus tard avec toutes les autres maisons
  const rot = Math.abs(Math.sin(ry)) > 0.5; solid(lx, lz, rot ? d : w, rot ? w : d);
  if (room) addDoor(lx, lz, ry, d / 2, room, opts.doorway ? { w: 2.8, h: 3.7 } : {});
  if (opts.sign) signBoard(h, opts.sign, 0, (opts.floors || 2) * U - U * 0.42, d / 2 + 0.3, opts.signW || 9, opts.signBg, opts.signFg, null, opts.signStyle);
  return h;
}
function pokeBallTop(parent, y, r = 2) {
  const ball = new THREE.Group(); ball.position.set(0, y, 0); parent.add(ball);
  const top = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, TAU, 0, Math.PI / 2), mat('#e3350d', { roughness: 0.3 })), bot = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 16, 0, TAU, Math.PI / 2, Math.PI / 2), mat('#ffffff', { roughness: 0.3 }));
  ball.add(top, bot); ball.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 1.015, r * 1.015, r * 0.17, 32), mat('#222'))); const btn = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.3, r * 0.3, 0.3, 24).rotateX(Math.PI / 2), mat('#ffffff')); btn.position.z = r; ball.add(btn);
  ADV.spin.push(ball); return ball;
}
/* ---------- Centre Pokémon : bâtiment du « Low Poly Pokemon Center Diorama » (tobycvn, CC-BY-4.0) — le bâtiment seul, sans le décor du diorama ---------- */
let CENTRE = null;
// repères mesurés sur le modèle (unités du fichier) : milieu de l'arche, bas du socle, façade, fond
const CM = { cx: 0.3255, bottom: -0.462, front: -0.03, back: -0.847, width: 1.173 }, CS = 17;
async function loadCentreModel() {
  if (CENTRE !== null) return CENTRE;
  try {
    const g = await new GLTFLoader().loadAsync('assets/centre-pokemon/scene.gltf'); g.scene.updateMatrixWorld(true);
    let best = null; g.scene.traverse(o => { if (o.isMesh && (!best || o.geometry.attributes.position.count > best.geometry.attributes.position.count)) best = o; });
    const geo = best.geometry.clone().applyMatrix4(best.matrixWorld); for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
    geo.translate(-CM.cx, -CM.bottom, -CM.front); geo.scale(CS, CS, CS); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const src = best.material, m = new THREE.MeshStandardMaterial({ map: src.map, normalMap: src.normalMap, side: THREE.DoubleSide, roughness: 0.62, metalness: 0, alphaTest: 0.35 });
    if (m.map) m.map.colorSpace = THREE.SRGBColorSpace;
    CENTRE = { geo, mat: m, W: CM.width * CS, D: (CM.front - CM.back) * CS };
  } catch (e) { console.warn('Centre Pokémon (modèle) introuvable', e); CENTRE = false; }
  return CENTRE;
}
function pokeCenter(group, lx, lz, room, town, ry = 0) {
  if (CENTRE) {
    const { W, D } = CENTRE, c = new THREE.Group(); c.position.set(RX + lx, heightLocal(lx, lz) - 0.3, RZ + lz); c.rotation.y = ry; group.add(c);
    const m = new THREE.Mesh(CENTRE.geo, CENTRE.mat); m.position.z = D / 2; m.castShadow = m.receiveShadow = true; c.add(m);   // la façade (et son arche) vers l'avant
    const sg = fancySign(['Centre Pokémon', town], 'centre', 9); sg.position.set(0, 9.4, D / 2 + 1.5); c.add(sg);
    const rot = Math.abs(Math.sin(ry)) > 0.5; solid(lx, lz, rot ? D : W, rot ? W : D);
    addDoor(lx, lz, ry, D / 2, room, { none: true, labelY: 6.5 });   // on entre en marchant dans l'arche
    return c;
  }
  const h = styledHouse(group, lx, lz, ry, { w: 5, d: 3, floors: 2, roof: '#d8302a', seed: 21, doorway: true, banner: 'red', sign: ['Centre Pokémon', town], signW: 11, signStyle: 'centre', neoWall: '#f7f1e8', neoShutter: '#d8302a' }, room);
  pokeBallTop(h, h.userData.size.top + 1.6, 2.2); h.userData.onNeo.push(n => pokeBallTop(n, n.userData.size.top + 1.6, 2.2));
}
function shop(group, lx, lz, room, ry = 0) {
  styledHouse(group, lx, lz, ry, { w: 3, d: 3, floors: 2, roof: '#2a75bb', seed: 33, sign: ['Boutique', 'Balls · Potions'], signW: 9.5, signStyle: 'boutique', neoWall: '#eef3f7', neoShutter: '#2a75bb' }, room);
  kprop(group, 'stall-green', lx + Math.cos(ry) * 10 + Math.sin(ry) * 5, lz - Math.sin(ry) * 10 + Math.cos(ry) * 5, ry, 4.2, 2.4);
}
/** Entrée de grotte : arche de rochers, bouche sombre, cristaux, lanternes */
/* =====================================================================
   CASTELMIJOT (Arène n° 4) et le TÉLÉPHÉRIQUE du Mont-Éclair
   ===================================================================== */
/* ---- le téléphérique : deux gares face à face, deux cabines qui se croisent sur deux câbles ---- */
const ST = (() => { const A = [-310, -312], B = [-412, -170], dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), d = [dx / L, dz / L]; return { A, B, d, aA: Math.atan2(-d[0], -d[1]), aB: Math.atan2(d[0], d[1]) }; })();
/** point d'une gare : (x, z) dans le repère de la gare (+z = entrée, −z = côté câble) → coordonnées locales de la région */
const stLocal = (S, a, x, z) => [S[0] + Math.cos(a) * x + Math.sin(a) * z, S[1] - Math.sin(a) * x + Math.cos(a) * z];
/** sous le câble : couloir où passent les deux cabines (les deux voies ±LANE, la cabine, la couronne d'un arbre) */
function cableDist(lx, lz) {
  const [ax, az] = stLocal(ST.A, ST.aA, 0, -2.6), [bx, bz] = stLocal(ST.B, ST.aB, 0, -2.6), dx = bx - ax, dz = bz - az;
  const t = clamp(((lx - ax) * dx + (lz - az) * dz) / (dx * dx + dz * dz), 0, 1);
  return Math.hypot(lx - ax - dx * t, lz - az - dz * t);
}
const underCable = (lx, lz) => cableDist(lx, lz) < 9;
/** arbres près du téléphérique (monde : x, sol, z, taille) : les plans de caméra du trajet les évitent */
const CABLE_TREES = [];
const CABLE = { lanes: [], cabins: [], ride: null, dockCols: [] };
const LANE = 2.4, HANG = 7.6;   // écart des câbles ; hauteur du câble au-dessus du quai
/** une gare : dalle, hall couvert, grande roue du câble, guichet, garde-corps (tout est solide) */
function cableStation(group, S, a, label) {
  const g = new THREE.Group(), y = heightLocal(S[0], S[1]); g.position.set(RX + S[0], y, RZ + S[1]); g.rotation.y = a; group.add(g);
  addFloor(RX + S[0], RZ + S[1], a, 7, 8, y + 0.22);   // on marche sur la dalle de la gare
  const og = new THREE.Group(); g.add(og);   // l'ancienne gare (on l'échange avec la nouvelle dans les Options)
  const stone = pixMat(stoneTex(), '#d8d2c6'), white = mat('#f6f2ea'), red = mat('#d8302a', { roughness: 0.5 }), dark = mat('#2a2a2e', { metalness: 0.6, roughness: 0.4 }), wood = mat('#a8744a');
  { const b = new THREE.Mesh(tiledBox(14, 1.4, 16), stone); b.position.set(0, -0.5, 0); b.receiveShadow = true; og.add(b); }   // dalle au ras du sol
  { const st = new THREE.Mesh(tiledBox(14, 0.06, 6), pixMat(stoneTex(), '#ffffff')); st.position.set(0, 0.23, 4.5); og.add(st); }
  // hall : piliers, toit rouge à deux pans, frise blanche
  for (const [x, z] of [[-6.2, -7.4], [6.2, -7.4], [-6.2, 1.6], [6.2, 1.6]]) box(og, 0.7, 8.8, 0.7, white, x, 4.4, z);
  for (const s of [-1, 1]) { const r = box(og, 7.6, 0.4, 10.6, red, s * 3.5, 9.6, -2.9); r.rotation.z = s * -0.28; }
  box(og, 14.2, 0.6, 10, white, 0, 8.6, -2.9);
  const sign = fancySign([label, 'Téléphérique'], 'route', 6.4); sign.position.set(0, 10.6, 2.2); g.add(sign);
  // grande roue horizontale où les câbles font demi-tour, sur sa colonne
  box(og, 1.2, HANG, 1.2, dark, 0, HANG / 2, -6.4);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(LANE, 0.22, 10, 36).rotateX(Math.PI / 2), dark); wheel.position.set(0, HANG, -6.4); og.add(wheel); (CABLE.wheels = CABLE.wheels || []).push(wheel);
  for (let k = 0; k < 4; k++) { const sp = box(og, LANE * 2, 0.12, 0.12, dark, 0, HANG, -6.4); sp.rotation.y = k * Math.PI / 4; }
  // quai d'embarquement (garde-corps de chaque côté)
  for (const s of [-1, 1]) { box(og, 0.12, 1.1, 8, wood, s * 6.6, 0.75, -3); for (let z = -6.6; z <= 0.6; z += 1.8) box(og, 0.16, 1.2, 0.16, wood, s * 6.6, 0.6, z); }
  // guichet vitré avec son enseigne « Billets »
  box(og, 2.8, 2.6, 1.8, wood, 4.6, 1.3, 4.6); box(og, 3.2, 0.25, 2.2, red, 4.6, 2.75, 4.6);
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 0.9), new THREE.MeshStandardMaterial({ color: '#bfe6ff', emissive: '#6fb8e6', emissiveIntensity: 0.3 })); win.position.set(4.6, 1.8, 5.52); g.add(win);
  const bil = fancySign(['Billets'], 'boutique', 2.4); bil.position.set(4.6, 3.35, 5.55); g.add(bil);
  // la nouvelle gare (maquette douce) : même plan, couleur propre à chaque gare ; l'enseigne et le guichet vitré restent communs
  { const neo = cozyStation(label === 'Mont-Éclair' ? '#f2c94c' : '#8cc084', '#d8574a', HANG, LANE); g.add(neo); VILLAGE.pairs.push({ old: og, neo }); CABLE.wheels.push(neo.userData.wheel); }
  // tout est solide : piliers, colonne, garde-corps, guichet
  const col = (x, z, r) => { const [wx, wz] = stLocal(S, a, x, z); const c = { x: RX + wx, z: RZ + wz, r }; REGION.colliders.push(c); return c; };
  for (const [x, z] of [[-6.2, -7.4], [6.2, -7.4], [-6.2, 1.6], [6.2, 1.6]]) col(x, z, 0.6);
  col(0, -6.4, 1.1);
  for (const s of [-1, 1]) for (let z = -6.6; z <= 0.6; z += 1.2) col(s * 6.6, z, 0.35);
  col(4.6, 4.6, 1.6);
  for (const s of [-1, 1]) CABLE.dockCols.push(col(s * LANE, -2.6, 2.3));   // les cabines à quai
  return g;
}
/** cabine : coque arrondie rouge, grande bande vitrée, toit blanc, pince sur le câble, banquettes, numéro */
function makeCabin(num) {
  const cab = new THREE.Group(), og = new THREE.Group(); cab.add(og);   // og : l ancienne cabine (Options : style des villes)
  const red = mat('#d8302a', { roughness: 0.4 }), white = mat('#f6f2ea', { roughness: 0.45 }), dark = mat('#2a2a2e', { metalness: 0.7, roughness: 0.35 }), seat = mat('#2f3e55');
  const rr = (w, d, r) => { const s = new THREE.Shape(), x = -w / 2, z = -d / 2; s.moveTo(x + r, z); s.lineTo(x + w - r, z); s.quadraticCurveTo(x + w, z, x + w, z + r); s.lineTo(x + w, z + d - r); s.quadraticCurveTo(x + w, z + d, x + w - r, z + d); s.lineTo(x + r, z + d); s.quadraticCurveTo(x, z + d, x, z + d - r); s.lineTo(x, z + r); s.quadraticCurveTo(x, z, x + r, z); return s; };
  const slab = (w, d, r, h, m, y, bevel = 0.08, hole = 0) => { const sh = rr(w, d, r); if (hole) sh.holes.push(rr(w - 2 * hole, d - 2 * hole, Math.max(0.05, r - hole))); const geo = new THREE.ExtrudeGeometry(sh, { depth: h, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3, curveSegments: 10 }); geo.rotateX(-Math.PI / 2); const m2 = new THREE.Mesh(geo, m); m2.position.y = y; m2.castShadow = true; og.add(m2); return m2; };
  // cabine à taille humaine : 3,9 m de large, 4,2 m de long, 4,1 m sous plafond (le dresseur fait 2,9 m)
  const W = 3.9, D = 4.2;
  slab(W, D, 1.0, 1.3, red, -7.5, 0.08, 0.2);               // coque du bas (creuse : les pieds restent sur le plancher)
  slab(W, D, 1.0, 0.1, red, -7.5);                          // fond de coque (dessus à −7,32)
  slab(W + 0.06, D + 0.06, 1.02, 0.16, white, -6.2, 0.04, 0.24);   // frise blanche (creuse)
  const glass = new THREE.MeshStandardMaterial({ color: '#bfe6ff', transparent: true, opacity: 0.22, roughness: 0.05, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  const gl = slab(W - 0.1, D - 0.1, 0.96, 3.0, glass, -6.04, 0); gl.castShadow = false; gl.userData.noToon = true; gl.renderOrder = 2;
  for (const [x, z] of [[-1.7, -1.85], [1.7, -1.85], [-1.7, 1.85], [1.7, 1.85], [-1.95, 0], [1.95, 0]]) box(og, 0.14, 3.0, 0.14, white, x, -4.54, z);   // montants
  slab(W + 0.1, D + 0.1, 1.04, 0.45, red, -3.04);           // toit
  slab(2.8, 2.8, 0.8, 0.22, white, -2.59, 0.06);             // capot blanc
  box(og, W - 0.3, 0.08, D - 0.3, mat('#8a8f99'), 0, -7.32, 0);   // plancher (dessus à −7,28)
  for (const s of [-1, 1]) { box(og, W - 0.6, 0.5, 0.75, seat, 0, -7.03, s * 1.55); box(og, W - 0.6, 1.0, 0.18, seat, 0, -6.5, s * 1.9); }
  // numéro sur les deux faces
  const nt = canvasTex(128, 128, g => { g.fillStyle = '#f6f2ea'; g.beginPath(); g.arc(64, 64, 58, 0, TAU); g.fill(); g.fillStyle = '#d8302a'; g.font = 'bold 84px Fredoka, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 64, 70); });
  for (const s of [-1, 1]) { const n = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ map: nt })); n.position.set(s * (W / 2 + 0.1), -6.85, 0); n.rotation.y = s * Math.PI / 2; n.userData.noToon = true; og.add(n); }
  // suspente : bras, pince et petites roues sur le câble
  box(og, 0.22, 2.4, 0.22, dark, 0, -1.2, 0); box(og, 1.2, 0.22, 0.22, dark, 0, -2.4, 0);
  const brace = box(og, 0.14, 1.6, 0.14, dark, 0.45, -1.6, 0); brace.rotation.z = 0.5;
  box(og, 1.4, 0.5, 0.5, dark, 0, 0.05, 0);
  for (const x of [-0.45, 0.45]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.2, 14).rotateX(Math.PI / 2), mat('#5a5f69', { metalness: 0.7 })); w.position.set(x, 0.32, 0); og.add(w); }
  { const neo = cozyCabin(num); cab.add(neo); VILLAGE.pairs.push({ old: og, neo }); }   // la nouvelle (maquette douce)
  cab.userData.noCull = true;
  return cab;
}
/** câbles : d'une gare à l'autre, toujours bien au-dessus des crêtes, avec des pylônes */
function buildCable(group) {
  const d = ST.d, side = [d[1], -d[0]], steel = mat('#3a3a42', { metalness: 0.7, roughness: 0.35 });
  const dockA = stLocal(ST.A, ST.aA, 0, -2.6), dockB = stLocal(ST.B, ST.aB, 0, -2.6), yA = heightLocal(...ST.A) + HANG, yB = heightLocal(...ST.B) + HANG, N = 80;
  const base = [];
  for (let i = 0; i <= N; i++) { const k = i / N, lx = lerp(dockA[0], dockB[0], k), lz = lerp(dockA[1], dockB[1], k), lin = lerp(yA, yB, k), clear = k < 0.06 || k > 0.94 ? lin : Math.max(lin, heightLocal(lx, lz) + 16); base.push([lx, clear, lz]); }
  for (let pass = 0; pass < 4; pass++) for (let i = 1; i < N; i++) base[i][1] = Math.max(base[i][1], (base[i - 1][1] + base[i][1] * 2 + base[i + 1][1]) / 4);
  for (const s of [1, -1]) {
    const pts = base.map(([x, y, z]) => new THREE.Vector3(RX + x + side[0] * LANE * s, y, RZ + z + side[1] * LANE * s));
    let len = 0; for (let i = 1; i < pts.length; i++) len += pts[i].distanceTo(pts[i - 1]);
    CABLE.lanes.push({ pts, len });
    const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 200, 0.09, 5), steel); t.userData.noCull = true; group.add(t);
  }
  // pylônes en treillis sur les crêtes (une traverse porte les deux câbles)
  for (let i = 10; i < N - 8; i += 12) {
    const [x, y, z] = base[i], gy = heightLocal(x, z), h = y - gy; if (h < 6) continue;
    const pg = new THREE.Group(); pg.position.set(RX + x, gy, RZ + z); pg.rotation.y = Math.atan2(d[0], d[1]); group.add(pg);   // repère du pylône : x en travers des câbles
    const og = new THREE.Group(); pg.add(og);
    const py = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.75, h + 1, 8), steel); py.position.set(0, h / 2, 0); py.castShadow = true; og.add(py);
    box(og, LANE * 2 + 1.4, 0.4, 0.5, steel, 0, h + 0.35, 0);   // traverse en travers des deux câbles
    const neo = cozyPylon(h, LANE); pg.add(neo); VILLAGE.pairs.push({ old: og, neo });
  }
  // deux cabines : la n° 1 attend au Mont-Éclair, la n° 2 au plateau
  for (const [num, lane, u] of [[1, 0, 0], [2, 1, 1]]) { const c = makeCabin(num); group.add(c); CABLE.cabins.push({ mesh: c, lane, u }); placeCabin(CABLE.cabins[CABLE.cabins.length - 1], u); }
  // la vie autour : des Pokémon broutent sur les crêtes, sous le câble
  for (const [k, off, dex, sz] of [[0.25, 22, 77, 2.2], [0.38, -26, 241, 2.4], [0.52, 18, 74, 1.4], [0.64, -20, 128, 2.6], [0.78, 24, 35, 1.2]]) {
    const i = Math.round(k * N), [x, , z] = base[i], px = x + side[0] * off, pz = z + side[1] * off;
    staticMon(group, RX + px, heightLocal(px, pz), RZ + pz, dex, sz);
  }
}
function cableAt(lane, u) {
  const L = CABLE.lanes[lane]; let d = clamp(u, 0, 1) * L.len;
  for (let i = 1; i < L.pts.length; i++) { const a = L.pts[i - 1], b = L.pts[i], l = a.distanceTo(b); if (d <= l) return { p: a.clone().lerp(b, d / l), dir: b.clone().sub(a).normalize() }; d -= l; }
  const n = L.pts.length; return { p: L.pts[n - 1].clone(), dir: L.pts[n - 1].clone().sub(L.pts[n - 2]).normalize() };
}
function placeCabin(C, u, t = 0, sway = 0) {
  C.u = u; const c = cableAt(C.lane, u), yaw = Math.atan2(ST.d[0], ST.d[1]);
  C.mesh.position.copy(c.p); C.mesh.rotation.set(Math.sin(t * 1.1) * 0.025 * sway - c.dir.y * 0.15, yaw, Math.sin(t * 0.8 + 1) * 0.04 * sway, 'YXZ');
  return c;
}
/** guichetier : accueil, puis le voyage */
async function cableDesk(n, up) {
  const f = F();
  if (!f.badge3) return talk(n, ['Bonjour et bienvenue au {b}Téléphérique du Mont-Éclair{/b} !', 'Désolé, on ne transporte que les dresseurs qui ont le {b}Badge Voltage{/b}. Va voir K6 à l\'Arène, et reviens me voir !']);
  await talk(n, up ? ['Bonjour et bienvenue au {b}Téléphérique du Mont-Éclair{/b} ! On monte au-dessus des nuages, jusqu\'au plateau de la {b}Route 4{/b}.', 'Le Badge Voltage ? Parfait, le voyage est offert aux dresseurs méritants. Il ne reste qu\'à composter ton ticket !']
    : ['Bienvenue à la gare du plateau ! La cabine redescend au {b}Mont-Éclair{/b}, avec vue sur toute la vallée.']);
  const i = await ask(`${n.title} ${n.name}`, up ? 'Je te composte un ticket pour la Route 4 ?' : 'On redescend au Mont-Éclair ?', ['Oui, en route !', 'Pas maintenant']);
  closeDialog(); if (i !== 0) return talk(n, ['Pas de souci ! Les cabines passent toutes les cinq minutes. Enfin, quand le Roucool ne s\'assoit pas sur le câble.']);
  await rideCable(up);
}
/** le voyage : on monte dans la cabine, la caméra varie les plans, des Pokémon accompagnent le trajet */
async function rideCable(up) {
  const p = P(), f = F(), C = CABLE.cabins.find(c => Math.abs(c.u - (up ? 0 : 1)) < 0.01) || CABLE.cabins[up ? 0 : 1], O = CABLE.cabins.find(c => c !== C);
  ADV.lock = true; Sound.sfx && Sound.sfx('latch', 0.7); X.toast('🎫 Ticket composté ! Monte dans la cabine…', 2200);
  await fade(true); await wait(200);
  for (const c of CABLE.dockCols) { const i = REGION.colliders.indexOf(c); if (i >= 0) REGION.colliders.splice(i, 1); }   // on embarque : plus d'obstacle au quai
  CABLE.ride = { up };
  const tr = p.trainer; tr.setBase && tr.setBase('idle');
  // un compagnon : le premier Pokémon de l'équipe voyage sur la banquette
  const lead = teamOf(p).filter(Boolean)[0]; let buddy = null;
  if (lead) { buddy = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(lead.dex, lead.shiny), transparent: true, alphaTest: 0.08 })); buddy.userData.noToon = true; const s = clamp(monSize ? monSize(lead.dex) * 0.5 : 1.2, 0.9, 1.6); buddy.scale.set(s, s, 1); buddy.position.set(0.8, -6.78 + s * 0.45, -1.55); C.mesh.add(buddy); }
  const DUR = 24000, roll = Math.random();
  const sky = roll < 0.1 ? { dex: [384, 249, 250, 144, 145, 146, 380, 381][Math.floor(Math.random() * 8)], legend: true } : roll < 0.4 ? { dex: [149, 334, 227, 18, 142, 6][Math.floor(Math.random() * 6)], legend: false } : null;
  // une volée d'oiseaux Pokémon qui accompagne la cabine
  const birds = [396, 16, 276, 396, 16].map(dx => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(dx, false), transparent: true, alphaTest: 0.08 })); s.userData.noToon = true; s.scale.setScalar(1.6); s.visible = false; scene.add(s); return s; });
  // le Pokémon du ciel est créé dès maintenant (caché) : rien de neuf à préparer pendant le trajet
  const skyFx = sky ? (() => {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: monTexture(sky.dex, false), transparent: true, fog: false, depthWrite: false })); sp.userData.noToon = true; const s = sky.legend ? 26 : 12; sp.scale.set(s, s, 1); sp.visible = false; scene.add(sp);
    const trail = []; for (let i = 0; i < 14; i++) { const g = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: sky.legend ? '#ffe9a0' : '#bfe6ff', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); g.userData.noToon = true; g.visible = false; scene.add(g); trail.push(g); }
    return { sp, trail };
  })() : null;
  const say1 = new Set(), voice = (k, key, txt) => { if (!say1.has(key) && k > +key) { say1.add(key); X.toast(txt, 3600); } };
  let flyer = null, said = false;
  const seatW = new THREE.Vector3(), tmp = new THREE.Vector3(), V3 = THREE.Vector3;
  // ---- plans de caméra : calculés sans rien bouger (on peut les tester à l'avance) ----
  const ease = k => k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
  const S0 = up ? ST.A : ST.B, a0 = up ? ST.aA : ST.aB, S1 = up ? ST.B : ST.A, a1 = up ? ST.aB : ST.aA;
  const toSt = (S, a, w) => { const dx = w.x - RX - S[0], dz = w.z - RZ - S[1]; return [Math.cos(a) * dx - Math.sin(a) * dz, Math.sin(a) * dx + Math.cos(a) * dz]; };
  const s0 = Math.sign(toSt(S0, a0, cableAt(C.lane, up ? 0 : 1).p)[0]) || 1, s1 = Math.sign(toSt(S1, a1, cableAt(C.lane, up ? 1 : 0).p)[0]) || 1;
  // vue de quai : hors du hall, côté câble, à hauteur d'homme sous le toit, entre les piliers et la colonne de la roue
  const quai = (S, a, q, out) => { const [ex, ez] = stLocal(S, a, q.s * q.x, q.z), fl = heightLocal(S[0], S[1]) + 0.22; return out.set(RX + ex, Math.max(fl + 6, heightLocal(ex, ez) + 2.5) + q.lift, RZ + ez); };
  const Q = [{ s: s0, x: 10, z: -18, lift: 0 }, null, null, null, { s: s1, x: 10, z: -18, lift: 0 }];
  const shotOf = k => k < 0.16 ? 0 : k < 0.42 ? 1 : k < 0.62 ? 2 : k < 0.84 ? 3 : 4;
  const LIFT = [0, 0, 0, 0, 0];
  // côté « extérieur » de la voie de notre cabine (les pylônes et l'autre câble sont de l'autre côté)
  const out = (() => { const c = cableAt(C.lane, 0.5), s = new V3(c.dir.z, 0, -c.dir.x); return Math.sign(c.p.clone().sub(cableAt(O.lane, 0.5).p).dot(s)) || 1; })();
  const SGN = [1, out, out, -out, 1];
  const pose = (t, o) => {
    const k = Math.min(1, t * 1000 / DUR), u = up ? ease(k) : 1 - ease(k), c = cableAt(C.lane, u), cab = c.p, i = shotOf(k);
    const side = new V3(c.dir.z, 0, -c.dir.x).normalize(), fwd = new V3(c.dir.x, 0, c.dir.z).normalize().multiplyScalar(up ? 1 : -1);
    const eye = o.eye || (o.eye = new V3()), look = o.look || (o.look = new V3()), gnd = v => heightLocal(v.x - RX, v.z - RZ), sg = SGN[i];
    if (i === 0) { quai(S0, a0, Q[0], eye); look.copy(cab); look.y -= 5; }
    else if (i === 1) { eye.copy(cab).addScaledVector(side, sg * (20 + Math.sin(k * 7) * 3)).addScaledVector(fwd, -4); eye.y += 2 + k * 10; eye.y = Math.max(eye.y, gnd(eye) + 8); look.copy(cab); look.y -= 4.8; }
    else if (i === 2) { eye.copy(cab).addScaledVector(fwd, 7.8).addScaledVector(side, sg * (4.8 + Math.sin(k * 9) * 0.6)); eye.y -= 4.4; eye.y = Math.max(eye.y, gnd(eye) + 3); look.copy(cab); look.y -= 5.4; }   // trois-quarts face : on voit le dresseur derrière la vitre
    else if (i === 3) { eye.copy(cab).addScaledVector(side, sg * 46).addScaledVector(fwd, -18); eye.y += 16; eye.y = Math.max(eye.y, gnd(eye) + 12); look.copy(cab).addScaledVector(fwd, 6); look.y -= 5; }
    else { quai(S1, a1, Q[4], eye); look.copy(cab); look.y -= 5.2; }
    eye.y += LIFT[i];
    o.k = k; o.u = u; o.c = c; o.side = side; o.fwd = fwd; o.i = i; return o;
  };
  // rien entre la caméra et la cabine : ni le relief, ni un bâtiment, ni un arbre (on monte la caméra du plan s'il le faut)
  const tall = (x, z) => { for (const b of REGION.boxes) if (x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1) return true; for (const q of REGION.colliders) if ((x - q.x) ** 2 + (z - q.z) ** 2 < (q.r + 1.2) ** 2) return true; return false; };
  const P0 = new V3(), blocked = (eye, look) => { for (let j = 0; j <= 12; j++) { P0.lerpVectors(eye, look, j / 12); if (P0.distanceTo(look) < 4) break; const h = heightLocal(P0.x - RX, P0.z - RZ); if (P0.y < h + 1.5 || (P0.y < h + 14 && tall(P0.x, P0.z))) return true;
      for (const q of CABLE_TREES) if ((P0.x - q[0]) ** 2 + (P0.z - q[2]) ** 2 < (3.6 * q[3]) ** 2 && P0.y < q[1] + 16 * q[3]) return true; } return false; };
  // pour chaque plan : le côté puis la hauteur (au plus +12 m) où la cabine est le moins souvent cachée ; à égalité, le plus bas
  { const o = {}; for (const [i, k0, k1] of [[1, 0.16, 0.42], [2, 0.42, 0.62], [3, 0.62, 0.84]]) {
    let best = null; const s0i = SGN[i];
    for (const sg of i === 2 ? [s0i] : [s0i, -s0i]) for (let lift = 0; lift <= 12; lift += 2) {
      SGN[i] = sg; LIFT[i] = lift; let n = 0;
      for (let s = 0; s <= 16; s++) { const t = (k0 + (k1 - k0) * Math.min(0.999, s / 16)) * DUR / 1000; if (blocked(pose(t, o).eye, o.look)) n++; }
      if (!best || n < best.n) best = { n, sg, lift }; if (!n) break;
    }
    SGN[i] = best.sg; LIFT[i] = best.lift;
  } }
  // vues de quai : de vrais rayons contre le décor autour de la gare (arbres, piliers…) ; on garde la première place où rien ne cache la cabine
  { const rc = new THREE.Raycaster(), o = {}, D = new V3(), mine = new Set(); for (const cb of [C, O]) cb.mesh.traverse(m => mine.add(m));
    // ce que le style des villes cache (ancienne ou nouvelle version) ne compte pas ; ce qui est seulement masqué au loin, si
    const off = new Set(), V = VILLAGE, anc = V.style === 'ancien'; if (V.oldG) off.add(anc ? V.neoG : V.oldG); for (const q of V.pairs) off.add(anc ? q.neo : q.old);
    const near = S => { const c = new V3(RX + S[0], heightLocal(S[0], S[1]), RZ + S[1]), sp = new THREE.Sphere(), list = [];
      REGION.group.updateMatrixWorld(true);
      const walk = m => { if (off.has(m) || mine.has(m)) return; if (m.isMesh && m.geometry && !m.isSprite) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); if (m.isInstancedMesh && !m.boundingSphere) m.computeBoundingSphere(); sp.copy(m.isInstancedMesh ? m.boundingSphere : g.boundingSphere).applyMatrix4(m.matrixWorld); if ((g.index ? g.index.count : g.attributes.position.count) < 450000 && sp.center.distanceTo(c) < 45 + sp.radius) list.push(m); } for (const ch of m.children) walk(ch); };
      walk(REGION.group); return list; };   // (le terrain, ~400 000 triangles et ~30 ms par rayon, est testé par sa hauteur : sous le relief)
    const underGround = (e, d, L) => { for (let j = 1; j < 10; j++) { P0.copy(e).addScaledVector(d, L * j / 10); if (P0.y < heightLocal(P0.x - RX, P0.z - RZ) + 0.5) return true; } return false; };
    for (const [i, S, k0, k1] of [[0, S0, 0, 0.16], [4, S1, 0.84, 1]]) {
      const list = near(S), s = Q[i].s; let best = null;
      cand: for (const q of [[s, 10, -18], [-s, 10, -18], [s, 8, -15], [-s, 8, -15], [s, 12, -21], [-s, 12, -21]]) for (const lift of [0, 2.5]) {
        Q[i] = { s: q[0], x: q[1], z: q[2], lift }; let n = 0;
        for (const f of [0, 0.35, 0.7, 1]) { pose((k0 + (k1 - k0) * Math.min(0.999, f)) * DUR / 1000, o); D.copy(o.look).sub(o.eye); const L = D.length(); rc.set(o.eye, D.normalize()); rc.far = L - 2.2; if (underGround(o.eye, D, L - 2.2) || rc.intersectObjects(list, false).length) n++; }
        if (!best || n < best.n) best = { n, q: Q[i] }; if (!n) break cand;
      }
      Q[i] = best.q;
    }
  }
  ADV.cableShots = { SGN: SGN.slice(), LIFT: LIFT.slice(), Q: Q.filter(Boolean) };
  const PO = {}; let shotNow = -1;
  const frame = (t, pre) => {
    const { k, u, c, side, fwd, eye, look, i: shot } = pose(t, PO);
    // changement de plan : le décor est trié tout de suite depuis la nouvelle caméra (sinon il apparaît quelques images plus tard)
    if (shot !== shotNow || pre) { shotNow = shot; camera.position.copy(eye); farK = 0; cullFar(); cullChunks(p); cullZones(camera.position, true); }
    placeCabin(C, u, t, Math.sin(k * Math.PI)); placeCabin(O, 1 - u, t + 2, Math.sin(k * Math.PI));
    // le dresseur est debout dans la cabine, face à la vitre (il suit la cabine)
    C.mesh.updateMatrixWorld(true); seatW.set(-0.6, -7.28, 0.2).applyMatrix4(C.mesh.matrixWorld);
    p.tpos.copy(seatW); p.tvy = 0; p.tGround = true; p.tyaw = Math.atan2(c.dir.x, c.dir.z) + (up ? 0 : Math.PI); tr.group.position.copy(seatW); tr.group.rotation.y = p.tyaw;
    const cab = C.mesh.position;
    ADV.cine.pos.copy(eye); ADV.cine.look.copy(look); ADV.cine.snap = true;   // caméra calée sur le plan (pas de retard si l'image saccade)
    for (const w of CABLE.wheels || []) w.rotation.y += 0.05;
    // oiseaux : ils volent à côté de la cabine pendant un moment
    const bOn = pre || (k > 0.22 && k < 0.6);
    birds.forEach((b, i) => { b.visible = bOn; if (!bOn) return; const ph = t * 1.4 + i * 1.3; b.position.copy(cab).addScaledVector(side, 9 + (i % 3) * 3).addScaledVector(fwd, 4 + i * 2.6 + Math.sin(ph) * 1.5).add(tmp.set(0, -2 + Math.sin(ph * 1.7) * 1.2 + (i % 2) * 1.6, 0)); const fl = 0.75 + Math.abs(Math.sin(t * 9 + i)) * 0.5; b.scale.set(1.6 * (fwd.x * side.z - fwd.z * side.x > 0 ? 1 : -1), 1.6 * fl, 1); });
    if (pre) return k;   // préparation pendant le fondu : ni annonces, ni rencontre
    // annonces du haut-parleur
    voice(k, '0.04', '🎙️ « Bienvenue à bord ! Merci de rester à l\'intérieur de la cabine, même pour caresser les Roucool. »');
    voice(k, '0.3', up ? '🎙️ « Sur votre gauche : les éoliennes du Mont-Éclair… et des Étourmi qui nous font la course ! »' : '🎙️ « Sous la cabine : la ville du Mont-Éclair et ses éoliennes. »');
    voice(k, '0.55', '🎙️ « Regardez en bas : des Pokémon sauvages broutent sur les crêtes. »');
    voice(k, '0.66', '🎙️ « Et voici la cabine n° ' + (C === CABLE.cabins[0] ? 2 : 1) + ' qui nous croise. Faites coucou ! »');
    voice(k, '0.86', up ? '🎙️ « Prochain arrêt : plateau de la Route 4. Attention à la marche… et aux très gros Pokémon. »' : '🎙️ « Prochain arrêt : Mont-Éclair. Attention à la marche ! »');
    // rencontre dans le ciel (rare, ou légendaire 1 fois sur 10)
    if (skyFx && !flyer && k > 0.45) flyer = { sp: skyFx.sp, trail: skyFx.trail, t0: t, hist: [] };
    if (flyer) {
      const ft = (t - flyer.t0) / 5.5, cam = ADV.cine.pos, fw = ADV.cine.look.clone().sub(cam).normalize(), right = new THREE.Vector3(-fw.z, 0, fw.x).normalize();
      const pos = cam.clone().addScaledVector(fw, 170).addScaledVector(right, (ft - 0.5) * 320).add(new THREE.Vector3(0, 55 + Math.sin(ft * Math.PI) * 25, 0));
      flyer.sp.position.copy(pos); flyer.sp.material.opacity = Math.min(1, Math.sin(Math.min(1, Math.max(0, ft)) * Math.PI) * 1.6); flyer.sp.visible = ft < 1;
      flyer.hist.unshift(pos.clone()); flyer.hist.length = Math.min(flyer.hist.length, 40);
      flyer.trail.forEach((g, i) => { const h = flyer.hist[Math.min(flyer.hist.length - 1, i * 3)]; if (h) g.position.copy(h); g.visible = true; g.scale.setScalar((sky.legend ? 16 : 8) * (1 - i / 16)); g.material.opacity = ft < 1.3 ? (1 - i / 14) * 0.7 * Math.min(1, (1.3 - ft) * 2) : 0; });
      if (!said && ft > 1) { said = true; if (sky.legend) say(null, 'Qu\'est-ce que c\'était ?! Une silhouette incroyable vient de traverser le ciel…').then(() => closeDialog()); else X.toast(`✨ Un ${DEX[sky.dex] ? DEX[sky.dex].name : 'Pokémon'} rare vole au loin…`, 3500); }
    }
    return k;
  };
  ADV.cine = { snap: true, pos: new THREE.Vector3(), look: new THREE.Vector3() };
  // pendant l'écran noir : on passe une fois par chaque plan pour que tout soit prêt (shaders, textures, décor) → pas d'à-coup pendant le trajet
  ADV.ride = () => {};
  const nextFrame = () => new Promise(r => requestAnimationFrame(() => r()));
  // champ de vision élargi pendant la préparation : on couvre aussi ce que chaque plan découvre en suivant la cabine
  const fov0 = camera.fov; camera.fov = Math.min(110, fov0 + 35); camera.updateProjectionMatrix();
  for (const kk of [0.02, 0.15, 0.17, 0.3, 0.41, 0.43, 0.6, 0.63, 0.75, 0.83, 0.845, 0.92, 1]) {
    frame(kk * DUR / 1000, true);
    if (skyFx) { const cam = ADV.cine.pos, fw = tmp.copy(ADV.cine.look).sub(cam).normalize(); skyFx.sp.visible = true; skyFx.sp.material.opacity = 1; skyFx.sp.position.copy(cam).addScaledVector(fw, 120); skyFx.trail.forEach((g, i) => { g.visible = true; g.material.opacity = 0.5; g.position.copy(cam).addScaledVector(fw, 100 + i); }); }
    await nextFrame(); await nextFrame();
  }
  camera.fov = fov0; camera.updateProjectionMatrix();
  if (skyFx) { skyFx.sp.visible = false; skyFx.trail.forEach(g => { g.visible = false; g.material.opacity = 0; }); }
  let rt = 0, run = false, done = null;
  ADV.ride = dt => { if (run) rt += Math.min(dt, 0.05); const k = frame(rt); if (run && k >= 1 && done) { run = false; done(); } };
  ADV.ride(0); farK = 0; ADV.cine.snap = true;
  await nextFrame(); await nextFrame(); await fade(false);
  await new Promise(res => { done = res; run = true; });
  Sound.sfx && Sound.sfx('latch', 0.7);
  if (skyFx) { scene.remove(skyFx.sp); skyFx.trail.forEach(g => scene.remove(g)); }
  birds.forEach(b => scene.remove(b)); if (buddy) C.mesh.remove(buddy);
  await fade(true); await wait(200);
  ADV.ride = null; placeCabin(C, up ? 1 : 0); placeCabin(O, up ? 0 : 1);
  for (const c of CABLE.dockCols) if (!REGION.colliders.includes(c)) REGION.colliders.push(c);
  const land = up ? stLocal(ST.B, ST.aB, -2.4, 7.2) : stLocal(ST.A, ST.aA, -2.4, 7.2), a = up ? ST.aB : ST.aA;
  setRoom(p, null); p.tpos.copy(L(land[0], land[1])); p.tvy = 0; p.tGround = true; p.tyaw = a; p.camYaw = a + Math.PI; p.camPitch = 0.3; p.camDist = 11;
  ADV.cine = null; CABLE.ride = null; X.snapCam && X.snapCam();
  if (up) f.mijot = true;
  await wait(200); await fade(false); closeDialog(); ADV.lock = false; X.saveGame();
  Sound.jingle && Sound.jingle('item', 0.5);
  X.toast(up ? '🚡 Bienvenue sur le plateau ! La Route 4 mène à Castelmijot.' : '🚡 De retour au Mont-Éclair.', 3200);
}
/** CT Lance-Flammes offerte par Merguez : un Pokémon de l'équipe l'apprend (ou plus tard) */
async function giveCT(n) {
  const p = P(), f = F(), team = teamOf(p).filter(Boolean), who = `${n.title} ${n.name}`;
  if (!team.length) { f.ct_lf = 'pending'; return; }
  const opts = team.map(m => ({ html: `<b>${m.nick || (DEX[m.dex] ? DEX[m.dex].name : m.name)}</b> <small>Niv. ${m.level}</small>` })).concat(['Plus tard']);
  const i = await ask(who, 'Quel Pokémon doit apprendre {b}Lance-Flammes{/b} avec la CT ?', opts);
  closeDialog();
  if (i >= team.length) { f.ct_lf = 'pending'; await say(who, 'Pas de souci ! Reviens me voir quand tu veux, la CT t\'attend au chaud.'); closeDialog(); return; }
  const learned = await askLearn(team[i], 'flamethrower');
  f.ct_lf = learned ? 'used' : 'pending'; X.saveGame();
}
async function afterMerguez(n) {
  const f = F();
  if (f.ct_lf === 'pending') { await talk(n, ['Ah, te revoilà ! Tu n\'as pas encore utilisé ta {b}CT Lance-Flammes{/b}. On s\'en occupe ?']); await giveCT(n); return; }
  await talk(n, ['Repasse quand tu veux, la marmite reste toujours au chaud !', 'Le secret d\'un bon cassoulet ? La patience. Et la couenne. Surtout la couenne.']);
}
function buildMijot(group) {
  // gares du téléphérique et câble
  cableStation(group, ST.A, ST.aA, 'Mont-Éclair');
  cableStation(group, ST.B, ST.aB, 'Plateau de la Route 4');
  buildCable(group);
  // Route 4
  signpost(group, -406, -152, ['Route 4', 'Très gros Pokémon !'], Math.PI * 0.9);
  ADV.signs[ADV.signs.length - 1].lines = ['Route 4 — Attention ! Les herbes d\'ici abritent de très gros Pokémon sauvages.', 'Préparez vos Poké Balls et vos Potions !'];
  // Castelmijot : l'Arène-boucherie, le Centre Pokémon, le marché, quelques maisons
  castleGym(group, -378, -14, 'arene4', '#c0392b', ['ARÈNE DE CASTELMIJOT', 'Champion : Merguez · Feu'], ['#5a1a0a', '#ffd84a', '#ffb040', '#ff6a10'], 'feu');
  pokeCenter(group, -330, 38, 'centre4', 'Castelmijot', Math.PI);
  styledHouse(group, -398, 40, Math.PI, { w: 2, d: 2, floors: 2, roof: '#e08a2e', seed: 81 });
  styledHouse(group, -323, -22, -Math.PI / 2, { w: 2, d: 2, floors: 1, roof: '#8b5cc8', seed: 82 });
  kprop(group, 'stall-red', -372, 27, 0, 4.2, 2.4); kprop(group, 'stall-green', -352, 27, 0, 4.2, 2.4); kprop(group, 'stall', -390, 24, 0.3, 4.2, 2.4);
  for (const [lx, lz] of [[-360, 6], [-318, 6], [-360, 44], [-406, 10]]) { const o = kprop(group, 'lantern', lx, lz, 0, 3.6, 0.6); ADV.lamps.push(L(lx, lz)); if (inStyled(lx, lz)) { const V = villageGroups(group), n = cozyLamp(); n.position.copy(o.position); V.oldG.add(o); V.neoG.add(n); } }
  kprop(group, 'cart', -340, -32, 0.6, 4.2, 2); kprop(group, 'hedge', -316, 20, Math.PI / 2, 4.4, 0);
  // saucissons et jambons qui sèchent au marché
  const saus = mat('#9a3b24', { roughness: 0.55 }), ham = mat('#c46a4a', { roughness: 0.6 }), rope = mat('#e8d9b8');
  for (const [lx, lz] of [[-372, 27], [-352, 27]]) { const y = heightLocal(lx, lz); box(group, 5, 0.1, 0.1, rope, RX + lx, y + 4.4, RZ + lz + 1.6); for (let k = 0; k < 7; k++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.8, 4, 8), k % 3 === 2 ? ham : saus); s.position.set(RX + lx - 2.1 + k * 0.7, y + 3.7, RZ + lz + 1.6); group.add(s); } }
  signpost(group, -352, -46, ['Castelmijot', 'Ici, ça mijote depuis 1832'], 0);
}
function caveMouth(group, lx, lz, ry, room) {
  const g = new THREE.Group(); g.position.set(RX + lx, heightLocal(lx, lz) - 0.3, RZ + lz); g.rotation.y = ry; group.add(g);
  const dark = new THREE.Mesh(new THREE.CircleGeometry(4.6, 32, 0, Math.PI), new THREE.MeshBasicMaterial({ color: '#0a0705' })); dark.position.set(0, 0.2, 0.6); g.add(dark);
  const rockM = mat('#7d7266');
  // arche de rochers 3D (poly.pizza « Rock » / « Rocks », Quaternius)
  for (let i = 0; i <= 10; i++) { const a = Math.PI * i / 10, r = 6.1, h = 1.8 + (i % 3) * 0.5; const b = caveProp(g, i % 2 ? 'o2' : 'o1', Math.cos(a) * r, 0.6, { h, ry: i * 2, y: Math.sin(a) * r * 1.05 - h * 0.35 }); b.rotation.x = i * 0.5; b.updateMatrix(); }
  void rockM;
  const R2 = rnd(lx * 7 + 3);
  // la montagne autour de l'entrée, des rochers, des cailloux et des cristaux (modèles 3D poly.pizza, grotte.js caveProp)
  caveProp(g, 'r39', 0, -8, { w: 30, ry: R2() * TAU, y: -0.8 });
  for (let i = 0; i < 6; i++) { const sx = i % 2 ? 1 : -1; caveProp(g, i < 2 ? 'r39' : i % 3 ? 'o2' : 'o1', sx * (7.5 + R2() * 5), -1 - R2() * 5, { h: i < 2 ? 5 + R2() * 3 : 1.6 + R2() * 2.2, ry: R2() * TAU, y: -0.4 }); }
  for (let i = 0; i < 6; i++) caveProp(g, R2() < 0.5 ? 'o1' : 'o2', (R2() - 0.5) * 14, 2 + R2() * 5, { h: 0.3 + R2() * 0.4, ry: R2() * TAU, y: 0.2 });
  for (const sx of [-1, 1]) { caveProp(g, sx < 0 ? 'o12' : 'g11', sx * 6.6, 1.4, { h: 2.6, ry: sx, y: 0.2 }); caveProp(g, 'o12', sx * 7.6, 2.2, { h: 1.3, ry: sx * 2, y: 0.2 }); const l = piece('town/lantern'); l.scale.setScalar(3.4); l.position.set(sx * 4.2, 0, 3.2); g.add(l); }
  REGION.colliders.push({ x: RX + lx - Math.sin(ry) * 3, z: RZ + lz - Math.cos(ry) * 3, r: 3.2 });
  addDoor(lx, lz, ry, 1.2, room, { none: true, labelY: 7.4 });
}
/* ---------- Laboratoire : « Pokémon home (coloured) » (Mikito11, CC-BY-4.0) ---------- */
let LABO = null;
// repères mesurés sur le modèle (unités du fichier, façade vers −X) : milieu de la porte, façade, fond, bas, côtés
const LM = { door: -2.05, front: -3.38, back: 3.52, bottom: -0.42, z0: -6.41, z1: 6.65 }, LS = 1.7;
async function loadLaboModel() {
  if (LABO !== null) return LABO;
  try {
    const g = await new GLTFLoader().loadAsync('assets/labo/scene.gltf'); g.scene.updateMatrixWorld(true);
    let best = null; g.scene.traverse(o => { if (o.isMesh && !best) best = o; });
    const geo = best.geometry.clone().applyMatrix4(best.matrixWorld); for (const a of Object.keys(geo.attributes)) if (!['position', 'normal', 'uv'].includes(a)) geo.deleteAttribute(a);
    // repère local : la porte en x = 0, la façade vers +Z, le bas du socle en y = 0
    geo.translate(0, -LM.bottom, -LM.door); geo.rotateY(Math.PI / 2); geo.scale(LS, LS, LS); geo.computeBoundingBox(); geo.computeBoundingSphere();
    const src = best.material, m = new THREE.MeshStandardMaterial({ map: src.map, side: THREE.DoubleSide, roughness: 0.8, metalness: 0, alphaTest: 0.05 });
    if (m.map) { m.map.colorSpace = THREE.SRGBColorSpace; m.map.magFilter = THREE.NearestFilter; m.map.minFilter = THREE.NearestFilter; m.map.generateMipmaps = false; m.map.needsUpdate = true; }
    LABO = { geo, mat: m, W: (LM.z1 - LM.z0) * LS, D: (LM.back - LM.front) * LS, front: -LM.front * LS, mid: ((LM.z0 + LM.z1) / 2 - LM.door) * LS };
  } catch (e) { console.warn('Laboratoire (modèle) introuvable', e); LABO = false; }
  return LABO;
}
function lab(group, lx, lz) {
  if (LABO) {   // façade vers −X ; la porte n'est pas au milieu : on la décale pour garder le bâtiment centré sur (lx, lz)
    const ry = -Math.PI / 2, { W, D, front, mid } = LABO, dz = lz - mid;
    const c = new THREE.Group(); c.position.set(RX + lx, heightLocal(lx, lz) - 0.15, RZ + dz); c.rotation.y = ry; group.add(c);
    const m = new THREE.Mesh(LABO.geo, LABO.mat); m.castShadow = m.receiveShadow = true; c.add(m);
    const sg = fancySign(['Laboratoire', 'Prof. Hector Fougère'], 'labo', 6); sg.position.set(0, 6.95, front + 0.5); c.add(sg);
    solid(lx - front + D / 2, lz, D, W);
    addDoor(lx, dz, ry, front, 'labo', { none: true, labelY: 6 });   // on entre en marchant dans la porte
    return c;
  }
  const h = styledHouse(group, lx, lz, -Math.PI / 2, { w: 5, d: 3, floors: 2, roof: '#3d8a4a', seed: 5, banner: 'green', doorway: true, sign: ['Laboratoire', 'Prof. Hector Fougère'], signW: 11, signStyle: 'labo', neoWall: '#f2f4ee', neoShutter: '#3d8a4a' }, 'labo');
  h.userData.onNeo.push(n => { const d2 = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 12, 0, TAU, 0, Math.PI / 2.4), mat('#dfe5ea', { side: THREE.DoubleSide })); d2.rotation.x = -0.8; d2.position.set(8, 2 * U + 4.6, -2); n.add(d2); const p2 = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3), mat('#8d969e')); p2.position.set(8, 2 * U + 3.2, -2); n.add(p2); });
  const dish = new THREE.Mesh(new THREE.SphereGeometry(2.2, 24, 12, 0, TAU, 0, Math.PI / 2.4), mat('#dfe5ea', { side: THREE.DoubleSide })); dish.rotation.x = -0.8; dish.position.set(8, 2 * U + 4.6, -2); h.add(dish);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 3), mat('#8d969e')); pole.position.set(8, 2 * U + 3.2, -2); h.add(pole);
}
/** Arène-château : remparts, tours, porte monumentale, enseigne, braseros */
function castleGym(group, lx, lz, room, roof, lines, colors, theme = 'roche') {
  // Arène « façon Pokémon » en pixel art (hall clair, toit en voûte à la couleur du champion, porche vitré)
  // le bâtiment existe en deux versions (pixel / maquette douce) ; le décor de l'arène est commun aux deux
  const c = new THREE.Group(); c.position.set(RX + lx, heightLocal(lx, lz) - 0.05, RZ + lz); group.add(c);
  const body = mergeByMat(pokeGym({ roof, wall: { roche: '#f4e6cc', eau: '#eef6fa', elec: '#f4f2ea', feu: '#f7e9d6' }[theme] })); c.add(body);
  { const b = new THREE.Mesh(tiledBox(37, 2.2, 32), pixMat(stoneTex(), '#d8d2c6')); b.position.y = -1.05; b.receiveShadow = true; body.add(b); }
  addOutlines(body, 0.5);
  { const neo = cozyGym(theme, roof); c.add(neo); VILLAGE.pairs.push({ old: body, neo }); }
  c.userData.gymH = 16;
  gymFacade(c, theme, lx, lz);
  signBoard(c, lines, 0, 9.4, 15.75, 13, colors[0], colors[1], null, { roche: 'arene', eau: 'arene_eau', elec: 'arene_elec', feu: 'arene_feu' }[theme]);
  for (const sx of [-1, 1]) { box(c, 1.6, 3, 1.6, mat('#6d6357'), sx * 7.5, 1.5, 18.5); const fl = new THREE.Mesh(new THREE.ConeGeometry(0.9, 2.4, 10), new THREE.MeshStandardMaterial({ color: colors[2], emissive: colors[3], emissiveIntensity: 2.5 })); fl.position.set(sx * 7.5, 4.2, 18.5); c.add(fl); ADV.flames.push(fl); REGION.colliders.push({ x: RX + lx + sx * 7.5, z: RZ + lz + 18.5, r: 1.2 }); }
  const carpet = new THREE.Mesh(new THREE.BoxGeometry(4, 0.08, 9), mat('#a3262a')); carpet.position.set(0, 0.06, 20); carpet.receiveShadow = true; c.add(carpet);
  solid(lx, lz, 37, 31); addDoor(lx, lz, 0, 15.5, room, { w: 5, h: 6.4, stone: '#a8987c' });
  return c;
}
/* ---------- façades d'Arène : chaque champion a son architecture ---------- */
function glowLamp(parent, x, y, z, col = '#ffb347', size = 3) {
  const l = piece('town/lantern'); l.scale.setScalar(3.6); l.position.set(x, y, z); parent.add(l); addOutlines(l, 0.08);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(size); s.position.set(x, y + 4.9, z); s.userData.noToon = true; parent.add(s);
}
function carvedPillar(parent, x, z, h = 9, col = '#a89c8a') {
  const m = mat(col), dark = mat('#6d6357');
  box(parent, 2.4, 0.8, 2.4, dark, x, 0.4, z);
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.9, h, 10), m); shaft.position.set(x, 0.8 + h / 2, z); shaft.castShadow = true; parent.add(shaft);
  for (let i = 1; i < 4; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.86, 0.12, 6, 16).rotateX(Math.PI / 2), dark); ring.position.set(x, 0.8 + h * i / 4, z); parent.add(ring); }
  box(parent, 2.2, 0.7, 2.2, dark, x, 1.15 + h, z); const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.6, 0), new THREE.MeshStandardMaterial({ color: '#d9c9a8', emissive: '#ffcf5a', emissiveIntensity: 0.4 })); gem.position.set(x, 2.3 + h, z); parent.add(gem); ADV.spin.push(gem);
}
function catenary(parent, a, b, sag = 2, col = '#1c1c22', r = 0.12) {
  const pts = []; for (let i = 0; i <= 16; i++) { const t = i / 16; pts.push(new THREE.Vector3().lerpVectors(a, b, t).add(new THREE.Vector3(0, -Math.sin(t * Math.PI) * sag, 0))); }
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 24, r, 5), mat(col, { roughness: 0.5 })); parent.add(tube); return tube;
}
function arcLine(parent, a, b) {
  const geo = new THREE.BufferGeometry().setFromPoints(new Array(12).fill(0).map(() => new THREE.Vector3()));
  const line = new THREE.Line(geo, new THREE.LineBasicMaterial({ color: '#fff7a0', transparent: true, opacity: 0.95 })); line.userData.noToon = true; line.frustumCulled = false; parent.add(line);
  ADV.gymFx.push(t => {
    const on = Math.sin(t * 7.3 + a.x) > 0.55 || Math.random() < 0.04; line.visible = on; if (!on) return;
    const p = geo.attributes.position; for (let i = 0; i < 12; i++) { const k = i / 11, v = new THREE.Vector3().lerpVectors(a, b, k); if (i && i < 11) v.add(new THREE.Vector3((Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9, (Math.random() - 0.5) * 0.9)); p.setXYZ(i, v.x, v.y, v.z); } p.needsUpdate = true;
  });
}
function gymFacade(c, theme, lx, lz) {
  const R = rnd(lx * 13 + lz);
  const T = { roche: { cartes: ['tyranocif', 'carchacrok'], egg: 'ancien', glow: '#ffd27a', ball: 'massball' }, eau: { cartes: ['amphinobi', 'akwakwak'], egg: 'eau', glow: '#7fd8ff', ball: 'scubaball' }, elec: { cartes: ['pika', 'rayquaza'], egg: 'electrik', glow: '#fff07a', ball: 'rapideball' }, feu: { cartes: ['dracaufeu', 'arcanin'], egg: 'feu', glow: '#ffb04a', ball: 'luxeball' } }[theme];
  for (const sx of [-1, 1]) { banner(c, sx * 11.2, 11.5, 13.4, 0, CARTE(T.cartes[sx < 0 ? 0 : 1]), 3, 6); eggPedestal(c, sx * 5.6, 0, 24.5, T.egg, T.glow, ADV.gymFx); REGION.colliders.push({ x: RX + lx + sx * 5.6, z: RZ + lz + 24.5, r: 1.3 }); }
  ballEmblem(c, 0, 18.9, 13.25, 0, T.ball, 2.6, ADV.gymFx);
  if (theme === 'roche') {
    // piliers sculptés, lanternes chaudes, rochers de la même pierre que la grotte, marches brutes
    for (const sx of [-1, 1]) { carvedPillar(c, sx * 11, 17.5, 9); glowLamp(c, sx * 4.4, 0, 19.5); }
    for (let i = 0; i < 3; i++) box(c, 9 - i * 1.6, 0.25, 1.6, mat(i % 2 ? '#8a8072' : '#7d7266'), (i % 2 ? 0.4 : -0.3), 0.06 + (2 - i) * 0.12, 22.5 + i * 1.6);
    // (rochers, pics et tours de pierre : modèles 3D posés par arenes-deco.js)
  } else if (theme === 'eau') {
    // bassins de pierre moussue, cascades sur les flancs, reflets bleutés
    const stone = mat('#7f8a78'), moss = mat('#5f8a4a'), water = new THREE.MeshStandardMaterial({ color: '#3aa7e0', emissive: '#1a6fa8', emissiveIntensity: 0.4, roughness: 0.08, transparent: true, opacity: 0.9 });
    for (const sx of [-1, 1]) {
      // (les bassins devant la porte sont maintenant des fontaines 3D : arenes-deco.js)
      // cascade qui tombe du rempart, dans un petit bassin
      const fallTex = canvasTex(64, 256, (g, W, H) => { for (let y = 0; y < H; y += 3) { g.fillStyle = `rgba(255,255,255,${0.25 + Math.random() * 0.6})`; g.fillRect(Math.random() * W, y, 3 + Math.random() * 8, 2); } }); fallTex.wrapS = fallTex.wrapT = THREE.RepeatWrapping;
      const fall = new THREE.Mesh(new THREE.PlaneGeometry(4, 6.4), new THREE.MeshStandardMaterial({ map: fallTex, color: '#bfe9ff', emissive: '#4ab0ff', emissiveIntensity: 0.5, transparent: true, opacity: 0.85, side: THREE.DoubleSide }));
      fall.position.set(sx * 18.7, 3.3, 2); fall.rotation.y = Math.PI / 2; fall.userData.noToon = true; c.add(fall); ADV.gymFx.push(t => { fallTex.offset.y = -t * 1.4; });
      const pool = new THREE.Mesh(new THREE.CircleGeometry(2.6, 20).rotateX(-Math.PI / 2), water); pool.position.set(sx * 20.4, 0.15, 2); c.add(pool);
    }
  } else if (theme === 'elec') {
    // esthétique industrielle : paratonnerres, câbles épais, panneaux solaires, bobines Tesla, marquage jaune et noir
    const steel = mat('#8a8f99', { metalness: 0.7, roughness: 0.35 }), dark = mat('#2a2a32'), glowM = new THREE.MeshStandardMaterial({ color: '#fff7a0', emissive: '#ffd000', emissiveIntensity: 2 });
    const tops = [];
    for (const [x, z] of [[-17.6, -14.4], [17.6, -14.4], [-17.6, 12.4], [17.6, 12.4]]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 6), steel); rod.position.set(x, 19, z); c.add(rod); const ball = new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), glowM); ball.position.set(x, 22.2, z); c.add(ball); tops.push(ball.position.clone()); }
    for (const [a, b] of [[0, 2], [1, 3]]) catenary(c, tops[a].clone().add(new THREE.Vector3(0, -3, 0)), tops[b].clone().add(new THREE.Vector3(0, -3, 0)), 2.5);   // le long des côtés (au-dessus des gouttières)
    arcLine(c, tops[0], tops[2]); arcLine(c, tops[1], tops[3]);
    for (let i = 0; i < 4; i++) { const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.15, 2), mat('#1f3a6e', { metalness: 0.5, roughness: 0.25 })); p.position.set(-6 + i * 4, 12.3, 14.2); p.rotation.x = -0.35; c.add(p); }
    for (const sx of [-1, 1]) {
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.3, 1, 14), dark); base.position.set(sx * 11, 0.5, 19.5); c.add(base);
      for (let r = 0; r < 5; r++) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.75 - r * 0.07, 0.15, 6, 18).rotateX(Math.PI / 2), steel); t.position.set(sx * 11, 1.4 + r * 0.6, 19.5); c.add(t); }
      const orb = new THREE.Mesh(new THREE.SphereGeometry(0.8, 16, 12), glowM); orb.position.set(sx * 11, 5, 19.5); c.add(orb);
      REGION.colliders.push({ x: RX + lx + sx * 11, z: RZ + lz + 19.5, r: 1.6 });
      catenary(c, new THREE.Vector3(sx * 11, 4.4, 19.5), new THREE.Vector3(sx * 17.6, 10, 13.2), 1.2, '#1c1c22', 0.18);
    }
    arcLine(c, new THREE.Vector3(-11, 5, 19.5), new THREE.Vector3(-4.2, 7, 16));
    arcLine(c, new THREE.Vector3(11, 5, 19.5), new THREE.Vector3(4.2, 7, 16));
    const hz = canvasTex(256, 64, (g, W, H) => { g.fillStyle = '#ffd000'; g.fillRect(0, 0, W, H); g.fillStyle = '#1a1a1a'; for (let x = -H; x < W; x += 40) { g.beginPath(); g.moveTo(x, H); g.lineTo(x + 20, H); g.lineTo(x + 20 + H, 0); g.lineTo(x + H, 0); g.fill(); } }); hz.wrapS = THREE.RepeatWrapping; hz.repeat.set(4, 1);
    for (const z of [17.2, 24.6]) { const st = new THREE.Mesh(new THREE.PlaneGeometry(12, 0.9).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: hz })); st.position.set(0, 0.1, z); c.add(st); }
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(12, 6.5).rotateX(-Math.PI / 2), mat('#5a5f69', { metalness: 0.6, roughness: 0.4 })); plate.position.set(0, 0.08, 20.9); c.add(plate);
  } else if (theme === 'feu') {
    // mi-arène, mi-boucherie : auvent rayé, saucisses en vitrine, barbecues qui fument, enseigne « marmite + saucisse »
    const aw = canvasTex(256, 64, (g, W, H) => { for (let x = 0; x < W; x += 32) { g.fillStyle = (x / 32) % 2 ? '#ffffff' : '#c0392b'; g.fillRect(x, 0, 32, H); } g.fillStyle = 'rgba(0,0,0,.15)'; g.fillRect(0, H - 8, W, 8); }); aw.wrapS = THREE.RepeatWrapping; aw.repeat.set(3, 1);
    const awn = new THREE.Mesh(new THREE.PlaneGeometry(17, 3.4), new THREE.MeshStandardMaterial({ map: aw, side: THREE.DoubleSide })); awn.position.set(0, 6.45, 17.3); awn.rotation.x = -0.55; c.add(awn);   // sous l'enseigne, sans la cacher
    const sausM = mat('#a8452a', { roughness: 0.5 });
    for (const sx of [-1, 1]) for (let k = 0; k < 6; k++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.75, 4, 8), sausM); s.position.set(sx * (3.4 + k * 0.55), 5.5 - (k % 2) * 0.25, 15.95); c.add(s); }
    const smokeT = canvasTex(64, 64, (g, W) => { const gr = g.createRadialGradient(32, 32, 2, 32, 32, 30); gr.addColorStop(0, 'rgba(255,255,255,.85)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, W); });
    const puffs = (x, y, z, n, s) => { for (let i = 0; i < n; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeT, color: '#d9d4cc', transparent: true, depthWrite: false, opacity: 0 })); sp.userData.noToon = true; c.add(sp); const ph = i / n; ADV.gymFx.push(t => { const k = (t * 0.25 + ph) % 1; sp.position.set(x + Math.sin(t + i) * 0.6 * k, y + k * 7, z); sp.scale.setScalar(s * (0.6 + k * 1.6)); sp.material.opacity = Math.sin(k * Math.PI) * 0.55; }); } };
    for (const sx of [-1, 1]) {
      const gx = sx * 11.5, gz = 20;
      box(c, 3.2, 1.3, 1.9, mat('#2a2a2e', { metalness: 0.6, roughness: 0.4 }), gx, 0.65, gz);
      const grill = new THREE.Mesh(new THREE.BoxGeometry(3, 0.1, 1.7), new THREE.MeshStandardMaterial({ color: '#ff8a3a', emissive: '#ff4a10', emissiveIntensity: 1.4 })); grill.position.set(gx, 1.33, gz); c.add(grill);
      for (let k = 0; k < 4; k++) { const s = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 1.1, 4, 8).rotateZ(Math.PI / 2), sausM); s.position.set(gx, 1.52, gz - 0.6 + k * 0.4); c.add(s); }
      puffs(gx, 1.8, gz, 5, 1.4);
      REGION.colliders.push({ x: RX + lx + gx, z: RZ + lz + gz, r: 2 });
    }
    puffs(12, 21.5, -6, 6, 3);   // fumée de la cheminée de la cuisine
    // enseigne en potence : marmite fumante et saucisse
    const em = canvasTex(256, 256, (g, W) => {
      g.fillStyle = '#f6e6c4'; g.beginPath(); g.arc(128, 128, 120, 0, TAU); g.fill(); g.lineWidth = 10; g.strokeStyle = '#7a1f0f'; g.stroke();
      g.fillStyle = '#2a2420'; g.beginPath(); g.moveTo(58, 120); g.lineTo(198, 120); g.lineTo(186, 196); g.quadraticCurveTo(128, 214, 70, 196); g.closePath(); g.fill();
      g.fillRect(44, 112, 168, 16); g.fillStyle = '#e8742c'; g.fillRect(62, 104, 132, 10);
      g.strokeStyle = 'rgba(120,110,100,.9)'; g.lineWidth = 8; for (const x of [96, 128, 160]) { g.beginPath(); g.moveTo(x, 96); g.bezierCurveTo(x - 14, 76, x + 14, 64, x, 40); g.stroke(); }
      g.save(); g.translate(128, 160); g.rotate(-0.25); g.fillStyle = '#b0472c'; g.beginPath(); g.ellipse(0, 0, 62, 15, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-46, -8, 80, 4); g.restore();
    });
    // potence au coin du bâtiment, perpendiculaire à la façade : visible de la rue, sans cacher les bannières
    const arm = new THREE.Group(); arm.position.set(17.2, 8.6, 13.2); c.add(arm);
    box(arm, 0.18, 0.18, 3.2, mat('#2a2a2e', { metalness: 0.6 }), 0, 0, 1.5);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.3, 32), new THREE.MeshBasicMaterial({ map: em, side: THREE.DoubleSide })); disc.position.set(0, -1.55, 2.4); disc.rotation.y = Math.PI / 2; disc.userData.noToon = true; arm.add(disc);
    ADV.gymFx.push(t => { disc.rotation.z = Math.sin(t * 1.4) * 0.06; });
  }
}
/** Petit mobilier du kit Kenney (lanternes, étals, charrettes, haies…) */
function kprop(group, name, lx, lz, ry = 0, k = 4.4, r = 0) {
  const o = piece('town/' + name); o.scale.setScalar(k); o.position.set(RX + lx, heightLocal(lx, lz), RZ + lz); o.rotation.y = ry; group.add(o); addOutlines(o, 0.08);
  if (r) REGION.colliders.push({ x: RX + lx, z: RZ + lz, r }); return o;
}
function signpost(group, lx, lz, lines, ry = 0) {
  const g = new THREE.Group(), y = heightLocal(lx, lz); g.position.set(RX + lx, y, RZ + lz); g.rotation.y = ry; group.add(g);
  box(g, 0.3, 2.2, 0.3, mat('#6b4a2e'), 0, 1.1, 0);
  const s = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.3, 0.25), [mat('#7a5634'), mat('#7a5634'), mat('#7a5634'), mat('#7a5634'), shineMaterial(fancyTexture(lines.slice(0, 2), 'route'), '#fff3d0'), mat('#7a5634')]);
  s.position.y = 2.6; s.castShadow = true; g.add(s);
  ADV.signs.push({ x: RX + lx, z: RZ + lz, lines });
}
function fence(group, a, b) { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.2), m = mat('#f2efe8'); for (let i = 0; i <= n; i++) { const lx = lerp(a[0], b[0], i / n), lz = lerp(a[1], b[1], i / n); box(group, 0.35, 1.3, 0.35, m, RX + lx, heightLocal(lx, lz) + 0.65, RZ + lz); if (i < n) { const mx = lerp(a[0], b[0], (i + 0.5) / n), mz = lerp(a[1], b[1], (i + 0.5) / n); box(group, 0.15, 0.25, 2.2, m, RX + mx, heightLocal(mx, mz) + 0.95, RZ + mz, Math.atan2(b[0] - a[0], b[1] - a[1])); } } }

/* ---------- Bourg-Pépère : sol de dalles de pierre et chemins de pas japonais vers chaque bâtiment ----------
   « Stone Ground 01 » (Game industry veteran, CC-BY-4.0) et « Way Path Blocks » (Bull studios, CC-BY-4.0) */
const BOURG_SOL = [-64, 64, 168, 294];
const inBourgSol = (lx, lz, m = 0) => lx > BOURG_SOL[0] - m && lx < BOURG_SOL[1] + m && lz > BOURG_SOL[2] - m && lz < BOURG_SOL[3] + m;
const BOURG_CHEMINS = [
  [[0, 168], [0, 277]],                              // grande allée : de l'arche de la Route 1 à la statue de Mew
  [[-46, 262], [46, 262]],                           // la rue des maisons
  [[-34, 251.6], [-34, 261]], [[34, 251.6], [34, 261]],   // maison du joueur, maison du rival
  [[-46, 272.4], [-46, 263]], [[46, 272.4], [46, 263]],   // maisons du fond
  [[31.4, 194.3], [24, 194.3], [18, 198], [1, 198]], // Laboratoire du Prof. Fougère (porte décalée vers le sud)
  [[1, 232], [12, 232], [16, 222]],                  // l'étal du revendeur
];
/* ---------- les autres villes : le même sol de dalles que Bourg-Pépère (Cimegivre et Sables-d'Or gardent la neige et le sable) ----------
   r : rectangle couvert ; k : où la pierre s'arrête à l'intérieur (eau, plage, étangs) */
const TOWN_SOLS = [
  { id: 'Galetville', r: RECTS.ville },
  { id: 'Port-Brume', r: [RECTS.brume[0], RECTS.brume[1], -834, RECTS.brume[3]], k: (lx, lz, h) => smooth(1.9, 3.1, h) },   // pas sur la plage ni sur les quais
  { id: 'Mont-Éclair', r: RECTS.eclair },
  { id: 'Castelmijot', r: RECTS.mijot },
  { id: 'Lacsérène', get r() { return GR.lacV; }, k: lx => 1 },   // lu au moment voulu (gare.js est un autre module)
];
TOWN_SOLS[4].k = (lx, lz) => 1 - smooth(0.04, 0.5, gareDip(lx, lz) + gareDip(lx + 1.5, lz) * 0.5 + gareDip(lx, lz + 1.5) * 0.5 + gareDip(lx - 1.5, lz) * 0.5 + gareDip(lx, lz - 1.5) * 0.5);   // le ruisseau et les bassins restent dans l'herbe
/** les dalles et les pas japonais sont posés au-dessus du terrain : on marche dessus (et pas les pieds dedans) */
function paveLift(lx, lz) {
  if (VILLAGE.style === 'ancien') return 0;
  if (inBourgSol(lx, lz)) {
    const [x0, x1, z0, z1] = BOURG_SOL, inner = Math.min(lx - x0, x1 - lx, lz - z0, z1 - lz), k = smooth(0, 5, inner + (fbm(lx * 0.09, lz * 0.09, 3) - 0.5) * 6);
    let dp = 99; for (const l of BOURG_CHEMINS) dp = Math.min(dp, lineD(lx, lz, l));
    return Math.max(PAVE_Y * smooth(0, 0.04, k), STONE_Y * (1 - smooth(1.1, 1.45, dp)));
  }
  return PAVE_Y * smooth(0, 0.04, townSolK(lx, lz));
}
const PAVE_Y = 0.07, STONE_Y = 0.2;   // hauteur de la nappe de dalles, du dessus des pas japonais
/** part de dalles à cet endroit (0 : pas de dalles, 1 : en plein dedans) */
function townSolK(lx, lz) {
  for (const t of TOWN_SOLS) { const [x0, x1, z0, z1] = t.r; if (lx < x0 || lx > x1 || lz < z0 || lz > z1) continue;
    const inner = Math.min(lx - x0, x1 - lx, lz - z0, z1 - lz), n = fbm(lx * 0.09, lz * 0.09, 3);
    return smooth(0, 5, inner + (n - 0.5) * 6) * (t.k ? t.k(lx, lz, heightLocal(lx, lz)) : 1); }
  return 0;
}
/** une nappe de dalles qui épouse le relief : alpha par sommet (bords fondus), assombrie sous les chemins (lanes) */
function dallesSheet(wrap, tex, rect, kFn, lanes = []) {
  const [x0, x1, z0, z1] = rect, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, TILE = 6.5;
  const geo = new THREE.PlaneGeometry(x1 - x0, z1 - z0, Math.round(x1 - x0), Math.round(z1 - z0)).rotateX(-Math.PI / 2);
  const pos = geo.attributes.position, uv = geo.attributes.uv, col = new Float32Array(pos.count * 4);
  for (let i = 0; i < pos.count; i++) {
    const lx = cx + pos.getX(i), lz = cz + pos.getZ(i), n = fbm(lx * 0.09, lz * 0.09, 3);
    pos.setXYZ(i, RX + lx, heightLocal(lx, lz) + PAVE_Y, RZ + lz); uv.setXY(i, lx / TILE, lz / TILE);
    const v = 0.88 + n * 0.2, dp = lanes.length ? Math.min(...lanes.map(l => lineD(lx, lz, l))) : 99, lane = (1 - smooth(1.5, 2.4, dp)) * 0.62;   // bordure de terre sombre sous les chemins : on les voit de loin
    col[i * 4] = v * 1.02 * (1 - lane) + 0.36 * lane; col[i * 4 + 1] = v * (1 - lane) + 0.29 * lane; col[i * 4 + 2] = v * 0.96 * (1 - lane) + 0.2 * lane; col[i * 4 + 3] = kFn(lx, lz);
  }
  // on retire les triangles entièrement transparents (eau, plage) : moins de surface dessinée
  const idx = geo.index.array, keep = []; for (let t = 0; t < idx.length; t += 3) if (col[idx[t] * 4 + 3] > 0.01 || col[idx[t + 1] * 4 + 3] > 0.01 || col[idx[t + 2] * 4 + 3] > 0.01) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  geo.setIndex(keep); geo.setAttribute('color', new THREE.BufferAttribute(col, 4)); geo.computeVertexNormals(); geo.computeBoundingSphere();
  const m = new THREE.Mesh(geo, antiTile(new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, transparent: true, roughness: 0.92, polygonOffset: false })));   // anti-répétition : la texture est mélangée à elle-même, tournée, selon un bruit
  m.receiveShadow = true; m.userData.noFloor = true; m.renderOrder = -1; wrap.add(m); return m;
}
/* ---------- bords des chemins de gravier : touffes basses « Stylised Low Poly Grass & Ground Cover » (Varvara, CC-BY-4.0) ----------
   semées des deux côtés de chaque chemin, à cheval sur la limite gravier / herbe (et quelques petites au milieu) : plus de bord net.
   Fusionnées par carré de 120 m : un seul dessin par carré, masqué au loin avec le reste du petit décor. */
async function couvreSol(group) {
  const gl = await new GLTFLoader().loadAsync('assets/sol/couvre-sol/scene.gltf').catch(e => { console.warn('Couvre-sol', e); return null; }); if (!gl) return;
  gl.scene.updateMatrixWorld(true); const parts = []; let map = null;
  gl.scene.traverse(o => {
    if (!o.isMesh) return; map = map || o.material.map;
    const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a);
    g.computeBoundingBox(); const b = g.boundingBox; g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
    parts.push({ g: g.index ? g.toNonIndexed() : g, size: Math.max(b.max.x - b.min.x, b.max.z - b.min.z) });
  });
  if (!parts.length) return;
  const big = parts.filter(p => p.size > 0.9), small = parts.filter(p => p.size <= 0.9); if (!big.length || !small.length) return;
  // hauteur du terrain DESSINÉ (grille de 2,6 m) : la touffe est posée dessus, ni enterrée ni en l'air
  const GX = 1000 / 380, GZ = 1420 / 560, gridH = (lx, lz) => { const fx = (lx + 610) / GX, fz = (lz + 960) / GZ, i = Math.floor(fx), j = Math.floor(fz), u = fx - i, v = fz - j, x0 = -610 + i * GX, z0 = -960 + j * GZ;
    return (heightLocal(x0, z0) * (1 - u) + heightLocal(x0 + GX, z0) * u) * (1 - v) + (heightLocal(x0, z0 + GZ) * (1 - u) + heightLocal(x0 + GX, z0 + GZ) * u) * v; };
  const R = rnd(7373), chunks = new Map(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), nv = new THREE.Vector3(), v = new THREE.Vector3(), sv = new THREE.Vector3();
  const skip = (lx, lz, h) => h < 1.6 || onBridge(lx, lz) || inBourgSol(lx, lz, 1) || townSolK(lx, lz) > 0.01 || inPatch(lx, lz) || nearBuilding(lx, lz) || rectD(lx, lz, RECTS.arene) < 3;
  const put = (part, lx, lz, s) => {
    const h = heightLocal(lx, lz); if (skip(lx, lz, h)) return;
    const y = Math.max(h, gridH(lx, lz)) + 0.02;
    nv.set(heightLocal(lx - 1, lz) - heightLocal(lx + 1, lz), 2, heightLocal(lx, lz - 1) - heightLocal(lx, lz + 1)).normalize();   // couchée selon la pente
    q.setFromUnitVectors(up, nv).multiply(qy.setFromAxisAngle(up, R() * TAU));
    m4.compose(v.set(RX + lx, y, RZ + lz), q, sv.set(s, s * (0.8 + R() * 0.5), s));
    const g = part.g.clone().applyMatrix4(m4), k = 0.84 + R() * 0.3, cl = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < cl.length; i += 3) { cl[i] = k * (0.96 + R() * 0.04); cl[i + 1] = k; cl[i + 2] = k * 0.92; }
    g.setAttribute('color', new THREE.BufferAttribute(cl, 3));
    const ck = Math.floor(lx / 120) + ',' + Math.floor(lz / 120); let a = chunks.get(ck); if (!a) chunks.set(ck, a = []); a.push(g);
  };
  const LINES = [[PATH, 3.0, (lx, lz) => lz < 184 && lz > -128], [EXIT, 3.1], [ROUTE2, 3.5], [ROUTE3, 3.3], [GARE_MAP.PATH5, 2.9]];
  for (const [line, r, ok] of LINES) for (let k = 0; k < line.length - 1; k++) {
    const [ax, az] = line[k], [bx, bz] = line[k + 1], L = Math.hypot(bx - ax, bz - az), tx = (bx - ax) / L, tz = (bz - az) / L;
    for (let t = 0; t < L; t += 0.6) {
      for (const side of [-1, 1]) {
        if (R() > 0.8) continue;
        const off = side * (r + (R() - 0.45) * 2), lx = ax + tx * t - tz * off + (R() - 0.5) * 0.7, lz = az + tz * t + tx * off + (R() - 0.5) * 0.7;
        if (ok && !ok(lx, lz)) continue;
        const w = gravelW(lx, lz); if (w < 0.05 || w > 0.9) continue;
        if (R() < 0.5) put(big[Math.floor(R() * big.length)], lx, lz, 0.45 + R() * 0.45); else put(small[Math.floor(R() * small.length)], lx, lz, 1.2 + R() * 0.9);
      }
      if (R() < 0.07) { const off = (R() - 0.5) * r * 1.3, lx = ax + tx * t - tz * off, lz = az + tz * t + tx * off; if ((!ok || ok(lx, lz)) && gravelW(lx, lz) > 0.6) put(small[Math.floor(R() * small.length)], lx, lz, 0.7 + R() * 0.5); }   // quelques brins au milieu du chemin
    }
  }
  if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
  const mat = new THREE.MeshStandardMaterial({ map, vertexColors: true, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 1 });
  mat.color.setRGB(4.4, 2.6, 2.7);   // la texture est très sombre : on la ramène au vert tendre du gazon mat.userData.toon = true; mat.userData.foliage = true;
  for (const [ck, gs] of chunks) {
    const geo = mergeGeometries(gs, false); gs.forEach(g => g.dispose()); if (!geo) continue; geo.computeBoundingSphere();
    const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.noFloor = true; chunkOf(group, ck).small.add(m);
  }
  const vis = s => { for (const ck of chunks.keys()) for (const o of chunkOf(group, ck).small.children) if (o.material === mat) o.visible = s !== 'ancien'; }; vis(VILLAGE.style); VILLAGE.swaps.push(vis);
}
async function townSols(group) {
  const tex = await new THREE.TextureLoader().loadAsync('assets/sol/dalles.jpg').catch(() => null); if (!tex) return;
  tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const wrap = new THREE.Group(); wrap.userData.noCull = true; group.add(wrap);
  for (const t of TOWN_SOLS) { const [x0, x1, z0, z1] = t.r; dallesSheet(wrap, tex, t.r, (lx, lz) => { const inner = Math.min(lx - x0, x1 - lx, lz - z0, z1 - lz), n = fbm(lx * 0.09, lz * 0.09, 3); return smooth(0, 5, inner + (n - 0.5) * 6) * (t.k ? t.k(lx, lz, heightLocal(lx, lz)) : 1); }); }
  const vis = s => { wrap.visible = s !== 'ancien'; }; vis(VILLAGE.style); VILLAGE.swaps.push(vis);
}
async function bourgSol(group) {
  const tl = new THREE.TextureLoader(), soft = p => p.catch(e => { console.warn('Sol du bourg', e); return null; });
  const [tex, ptex, gl] = await Promise.all([soft(tl.loadAsync('assets/sol/dalles.jpg')), soft(tl.loadAsync('assets/sol/pas-japonais.jpg')), soft(new GLTFLoader().loadAsync('assets/sol/pas/scene.gltf'))]);
  const wrap = new THREE.Group(); wrap.userData.noCull = true; group.add(wrap);   // jamais masqué au loin en bloc : le style décide
  // 1) dalles : une nappe qui épouse le relief, fondue sur les bords (texture en miroir : pas de couture visible)
  if (tex) {
    tex.wrapS = tex.wrapT = THREE.MirroredRepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const [x0, x1, z0, z1] = BOURG_SOL;
    dallesSheet(wrap, tex, BOURG_SOL, (lx, lz) => { const inner = Math.min(lx - x0, x1 - lx, lz - z0, z1 - lz), n = fbm(lx * 0.09, lz * 0.09, 3); return smooth(0, 5, inner + (n - 0.5) * 6); }, BOURG_CHEMINS);
  }
  // 2) pas japonais : la dalle du pack (9 pierres plates) est couchée puis posée bout à bout le long de chaque chemin ; ce sont de vrais objets (on marche dessus)
  if (gl) {
    const geos = []; gl.scene.updateMatrixWorld(true);
    gl.scene.traverse(o => { if (!o.isMesh) return; const g = o.geometry.clone().applyMatrix4(o.matrixWorld); for (const a of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(a)) g.deleteAttribute(a); geos.push(g); });
    const tile = geos.length > 1 ? mergeGeometries(geos, false) : geos[0];
    if (tile) {
      tile.computeBoundingBox(); let b = tile.boundingBox; const ex = b.max.x - b.min.x, ey = b.max.y - b.min.y, ez = b.max.z - b.min.z;
      if (ez < ey && ez <= ex) tile.rotateX(-Math.PI / 2); else if (ex < ey && ex < ez) tile.rotateZ(Math.PI / 2);   // modélisée debout : on la couche
      tile.computeBoundingBox(); b = tile.boundingBox; if (b.max.x - b.min.x > b.max.z - b.min.z) { tile.rotateY(Math.PI / 2); tile.computeBoundingBox(); b = tile.boundingBox; }   // la longueur dans l'axe du chemin
      const W = 2.5, s = W / (b.max.x - b.min.x), TL = (b.max.z - b.min.z) * s;
      tile.translate(-(b.min.x + b.max.x) / 2, -b.max.y, -(b.min.z + b.max.z) / 2); tile.scale(s, 0.18 / (b.max.y - b.min.y), s);
      const pmat = new THREE.MeshStandardMaterial({ map: ptex, color: ptex ? '#fff2d6' : '#e8dcc0', emissive: '#3a2e1c', emissiveIntensity: 0.35, roughness: 0.85 }); if (ptex) ptex.colorSpace = THREE.SRGBColorSpace;
      const R = rnd(5150), m4 = new THREE.Matrix4();
      for (const line of BOURG_CHEMINS) {
        const parts = [];
        for (let k = 0; k < line.length - 1; k++) {
          const [ax, az] = line[k], [bx, bz] = line[k + 1], L = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / L, dz = (bz - az) / L, n = Math.max(1, Math.round(L / TL)), step = L / n;
          for (let i = 0; i < n; i++) {
            const lx = ax + dx * step * (i + 0.5), lz = az + dz * step * (i + 0.5), flip = R() < 0.5, mx = R() < 0.5 ? 1 : -1;
            const g = tile.clone(); g.applyMatrix4(m4.compose(new THREE.Vector3(RX + lx, heightLocal(lx, lz) + STONE_Y, RZ + lz), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.atan2(dx, dz) + (flip ? Math.PI : 0), 0)), new THREE.Vector3(mx, 1, step / TL)));
            if (mx < 0 && g.index) g.index.array.reverse();   // dalle retournée en miroir : on remet les faces à l'endroit
            parts.push(g);
          }
        }
        const geo = mergeGeometries(parts, false); if (!geo) continue; geo.computeVertexNormals(); geo.computeBoundingSphere();
        const me = new THREE.Mesh(geo, pmat); me.receiveShadow = true; me.castShadow = false; wrap.add(me);
      }
    }
  }
  const vis = s => { wrap.visible = s !== 'ancien'; }; vis(VILLAGE.style); VILLAGE.swaps.push(vis);
}

/* Maisons médiévales (toutes assemblées à partir du kit Kenney) */
function houses(group) {
  const spots = [
    // [lx, lz, ry, options, pièce]
    [-34, 246, 0, { w: 3, d: 2, floors: 2, roof: '#c0392b', seed: 3 }, 'maison_joueur'], [34, 246, 0, { w: 3, d: 2, floors: 2, roof: '#2a75bb', seed: 8 }, 'maison_rival'],
    [-46, 278, Math.PI, { w: 2, d: 2, floors: 2, roof: '#3aa36a', seed: 12 }], [46, 278, Math.PI, { w: 3, d: 2, floors: 1, roof: '#e08a2e', seed: 14 }],
    // Galetville
    [-80, -128, Math.PI / 2, { w: 3, d: 2, floors: 3, roof: '#8b5cc8', seed: 41, overhang: true }], [-80, -176, Math.PI / 2, { w: 3, d: 2, floors: 2, roof: '#b0579a', seed: 42 }, 'maison_rose'],
    [88, -128, -Math.PI / 2, { w: 3, d: 2, floors: 2, roof: '#c0392b', seed: 43, banner: 'red' }], [88, -184, -Math.PI / 2, { w: 4, d: 2, floors: 2, roof: '#3aa36a', seed: 44 }],
    [-62, -210, 0, { w: 3, d: 2, floors: 2, roof: '#e08a2e', seed: 45 }], [40, -210, 0, { w: 2, d: 2, floors: 3, roof: '#2a75bb', seed: 46 }],
    // Port-Brume
    [-2, -705, Math.PI / 2, { w: 3, d: 2, floors: 2, roof: '#2a75bb', seed: 51 }], [-2, -752, Math.PI / 2, { w: 3, d: 2, floors: 3, roof: '#3a9bd0', seed: 52, overhang: true }],
    [128, -712, -Math.PI / 2, { w: 3, d: 2, floors: 2, roof: '#e0392e', seed: 53, banner: 'red' }], [128, -758, -Math.PI / 2, { w: 3, d: 2, floors: 2, roof: '#3aa36a', seed: 54 }],
    [18, -812, Math.PI, { w: 3, d: 2, floors: 2, roof: '#e08a2e', seed: 55 }], [104, -812, Math.PI, { w: 2, d: 2, floors: 2, roof: '#8b5cc8', seed: 56 }],
  ];
  for (const [lx, lz, ry, o, room] of spots) {
    styledHouse(group, lx, lz, ry, o, room);
    if (room === 'maison_joueur') ADV.homes.joueur = { lx, lz, d: o.d * U };
  }
}
/* Mobilier : lanternes, étals du marché, charrettes, haies, fontaines (kit Kenney) */
function townProps(group) {
  const lamps = [[-12, -112], [12, -112], [-12, -136], [12, -136], [-14, -196], [14, -196], [-12, 232], [12, 232], [-12, 198], [12, 268], [-22, -232], [22, -232],
    [52, -648], [74, -648], [40, -690], [86, -690], [40, -730], [86, -730], [96, -790], [30, -790]];
  for (const [lx, lz] of lamps) {
    const o = kprop(group, 'lantern', lx, lz, 0, 3.6, 0.6); ADV.lamps.push(L(lx, lz));
    if (inStyled(lx, lz)) { const V = villageGroups(group), n = cozyLamp(); n.position.copy(o.position); V.oldG.add(o); V.neoG.add(n); }
  }
  for (const [lx, lz, ry] of [[-11, -168, Math.PI / 2], [11, -168, -Math.PI / 2], [-20, 252, Math.PI / 2], [20, 252, -Math.PI / 2], [-58, -150, Math.PI / 2], [30, -770, 0], [96, -770, 0]]) kprop(group, 'stall-bench', lx, lz, ry, 3.4, 1.2);
  kprop(group, 'cart', -31, -135.5, 0.6, 3.8, 2); kprop(group, 'cart', 112, -690, -0.4, 3.8, 2); kprop(group, 'cart-high', 26, 214, 1.2, 3.6, 2);   // pas contre la vitrine du Centre
  // marché de Galetville et de Port-Brume
  kprop(group, 'stall-red', -24, -118, 0, 4.2, 2.4); kprop(group, 'stall', 24, -118, 0, 4.2, 2.4);
  // haies autour des maisons du bourg
  for (const [lx, lz, ry] of [[-50, 234, 0], [-18, 234, 0], [18, 234, 0], [50, 234, 0]]) kprop(group, 'hedge', lx, lz, ry, 4.2, 0);
  // fontaines
  for (const [lx, lz] of [[0, -178], [62, -760 + 60]]) { if (lz === -700) continue; kprop(group, 'fountain-round', lx, lz, 0, 4.6, 0); kprop(group, 'fountain-center', lx, lz, 0, 4.6, 0); REGION.colliders.push({ x: RX + lx, z: RZ + lz, r: 4.8 }); }
  // moulin à vent sur la colline du bourg, moulin à eau sur la rivière
  { // vrai moulin : tour de pierre blanchie, toit conique, ailes en treillis qui tournent
    const lx = -53, lz = 205, ry = 0.9, g = new THREE.Group(); g.position.set(RX + lx, heightLocal(lx, lz) - 0.3, RZ + lz); g.rotation.y = ry; group.add(g);
    const wall = mat('#efe6d4'), wood = mat('#7a5634'), roof = mat('#c0392b');
    const tw = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 3.6, 12, 14), wall); tw.position.y = 6; tw.castShadow = true; g.add(tw);
    const rf = new THREE.Mesh(new THREE.ConeGeometry(3.4, 3.6, 14), roof); rf.position.y = 13.8; rf.castShadow = true; g.add(rf);
    box(g, 2.2, 3.4, 0.4, wood, 0, 1.7, 3.35); for (const y of [5.5, 9]) box(g, 1.1, 1.3, 0.3, mat('#5ab4ff', { metalness: 0.3, roughness: 0.2 }), 0, y, 3.05 - (y - 5.5) * 0.12);
    const hub = new THREE.Group(); hub.position.set(0, 11.2, 3.3); g.add(hub);
    hub.add(new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.8, 10).rotateX(Math.PI / 2), wood));
    for (let i = 0; i < 4; i++) { const arm = new THREE.Group(); arm.rotation.z = i * Math.PI / 2; hub.add(arm); box(arm, 0.3, 8.5, 0.2, wood, 0, 4.4, 0.3); const sail = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 6.6), mat('#f4efe2', { side: THREE.DoubleSide })); sail.position.set(0.95, 5.0, 0.32); arm.add(sail); for (let k = 0; k < 6; k++) box(arm, 1.9, 0.08, 0.1, wood, 0.95, 2.0 + k * 1.2, 0.36); }
    addOutlines(g, 0.4); REGION.colliders.push({ x: RX + lx, z: RZ + lz, r: 4.2 }); BUILD_SPOTS.push([lx, lz, 6]); ADV.blades = [hub];
  }
  kprop(group, 'watermill', 112, -462, -Math.PI / 2, 4.6, 4);
  // parterres de fleurs (Quaternius)
  const R = rnd(31);
  const beds = [[-26, 236, 6], [26, 236, 6], [-42, 236, 4], [42, 236, 4], [0, -190, 9], [-24, -162, 5], [24, -162, 5], [-8, 186, 5], [8, 186, 5], [62, -665, 8], [20, -735, 5], [104, -735, 5]];
  for (const [cx, cz, r] of beds) for (let i = 0; i < 7; i++) {
    const a = R() * TAU, rr = r * Math.sqrt(R()), lx = cx + Math.cos(a) * rr, lz = cz + Math.sin(a) * rr * 0.5; if (nearBuilding(lx, lz)) continue;
    const q = pickNature(R() < 0.75 ? 'bloom' : 'bush', R); if (!q) continue;
    for (const part of q.parts) { const m = new THREE.Mesh(part.geo, part.mat); m.position.set(RX + lx, heightLocal(lx, lz), RZ + lz); m.scale.setScalar(q.k * (0.7 + R() * 0.4)); m.rotation.y = R() * TAU; group.add(m); }
  }
}
/* =====================================================================
   DÉCORATION : les illustrations de Wiwi partout (drapeaux, bannières, guirlandes…)
   ===================================================================== */
function decorateWorld(group) {
  const W = (lx, lz, dy = 0) => new THREE.Vector3(RX + lx, heightLocal(lx, lz) + dy, RZ + lz);
  const F = (lx, lz, pin, ry = 0, o = {}) => { const p = W(lx, lz); flag(group, p.x, p.y, p.z, PIN(pin), { ry, ...o }); REGION.colliders.push({ x: p.x, z: p.z, r: 0.8 }); return p.clone().setY(p.y + (o.h || 10) - 0.4); };
  const B = (lx, lz, y, ry, carte, w = 2.4, h = 4.8) => banner(group, RX + lx, heightLocal(lx, lz) + y, RZ + lz, ry, CARTE(carte), w, h);
  const GATE = (lx, lz, ry, title, sub, imgs, style) => { const p = W(lx, lz); gateway(group, p.x, p.y, p.z, ry, title, sub, imgs, style); const c = Math.cos(ry), s = Math.sin(ry); for (const sx of [-1, 1]) REGION.colliders.push({ x: p.x + c * 7 * sx, z: p.z - s * 7 * sx, r: 1.1 }); };
  const POSTER = (lx, lz, ry, img, cap, style) => { const p = W(lx, lz); poster(group, p.x, p.y, p.z, ry, img, cap, style); REGION.colliders.push({ x: p.x, z: p.z, r: 1.6 }); };
  const balls1 = ['pokeball', 'superball', 'hyperball', 'loveball', 'luxeball'], ballsW = ['scubaball', 'filetball', 'luneball', 'pokeball'], ballsE = ['rapideball', 'hyperball', 'niveauball', 'masterball'];

  /* ---- Bourg-Pépère : ambiance douce et colorée ---- */
  { const a = F(-14, 262, 24), b = F(14, 262, 31, Math.PI), c = F(-14, 218, 34), d = F(14, 218, 35, Math.PI);
    bunting(group, a, b, { balls: balls1 }); bunting(group, c, d, { balls: balls1 });
    B(-38.4, 250.75, 7.2, 0, 'meganium'); B(-29.6, 250.75, 7.2, 0, 'mew'); B(29.6, 250.75, 7.2, 0, 'gobou'); B(38.4, 250.75, 7.2, 0, 'cotovol');
    B(-50, 273.25, 7.2, Math.PI, 'mimiki'); B(-42, 273.25, 7.2, Math.PI, 'miaouss'); B(46, 273.25, 3.6, Math.PI, 'ramoloss', 2, 3.6);
    B(32, 189.2, 7.2, -Math.PI / 2, 'mentali', 2.2, 4.4); B(32, 206.6, 7.2, -Math.PI / 2, 'gardevoir_ft_nymphali');   // sur la façade du labo, entre les fenêtres
    POSTER(26, 212, -Math.PI / 2 + 0.3, PIN(32), 'Prof. Fougère', 'labo'); }
  /* ---- Route 1 : arches d'entrée ---- */
  GATE(0, 176, 0, 'Route 1', 'Bourg-Pépère · Galetville', [CARTE('latias'), CARTE('creselia')], 'route');
  GATE(1.4, -98, 0, 'Galetville', 'La ville au cœur de pierre', [CARTE('tyranocif'), CARTE('lucario')], 'arene');
  F(-22, 125, 29); F(22, 70, 36, Math.PI); F(-20, -20, 26);
  /* ---- Galetville : roche, guerriers, marché ---- */
  { const a = F(-14, -125, 8), b = F(14, -125, 1, Math.PI), c = F(-16, -205, 37), d = F(16, -205, 4, Math.PI), e = F(-14, -150, 41), f = F(14, -150, 42, Math.PI);
    bunting(group, a, b, { balls: balls1 }); bunting(group, c, d, { balls: balls1 }); bunting(group, e, f, { balls: balls1, colors: ['#c0392b', '#ffd84a', '#8a8072', '#ffffff'] });
    bunting(group, W(-24, -118, 5.6), W(24, -118, 5.6), { balls: ['pokeball', 'superball', 'honorball'] });
    B(-46, -143.15, 7.2, 0, 'latias'); B(-34, -143.15, 7.2, 0, 'creselia'); B(35, -143.15, 7.2, 0, 'cisayox'); B(45, -143.15, 7.2, 0, 'zarbi');
    B(-75.35, -132.4, 7.2, Math.PI / 2, 'kabutops'); B(-75.35, -123.6, 7.2, Math.PI / 2, 'relicanth');
    B(83.35, -132.4, 7.2, -Math.PI / 2, 'carchacrok'); B(83.35, -123.6, 7.2, -Math.PI / 2, 'draco');
    B(-62, -205.35, 7.2, 0, 'toutenkafer'); B(40, -205.35, 7.2, 0, 'drattack');
    POSTER(-24.5, -139.5, 0.35, PIN(18), 'Soins gratuits', 'centre'); POSTER(28, -140, -0.35, PIN(20), 'Super promo !', 'boutique'); }   // dégagée de l'angle du Centre
  /* ---- Route 2 : arche, drapeaux du pont ---- */
  GATE(72, -226, 0, 'Route 2', 'Vers Port-Brume', [CARTE('lagron'), CARTE('suicune')], 'route');
  F(74, -446, 2); F(96, -446, 3, Math.PI); F(70, -496, 17); F(94, -496, 22, Math.PI);
  F(48, -410, 12); F(96, -560, 30, Math.PI);
  /* ---- Port-Brume : port, eau, bleu ---- */
  { GATE(62, -634, 0, 'Port-Brume', 'Port · Arène Eau', [CARTE('lochlass'), CARTE('leviator')], 'arene_eau');
    const a = F(32, -652, 0), b = F(92, -652, 3, Math.PI), c = F(32, -746, 5), d = F(92, -746, 6, Math.PI), e = F(50, -842, 28), f = F(72, -842, 43, Math.PI);
    bunting(group, a, b, { balls: ballsW, colors: ['#2a75bb', '#ffffff', '#7fd8ff', '#1d4f7a'] }); bunting(group, c, d, { balls: ballsW, colors: ['#2a75bb', '#ffffff', '#7fd8ff', '#1d4f7a'] }); bunting(group, e, f, { balls: ballsW, colors: ['#ffffff', '#2a75bb'] });
    B(16, -668.15, 7.2, 0, 'suicune'); B(28, -668.15, 7.2, 0, 'lunala'); B(101, -668.15, 7.2, 0, 'akwakwak'); B(111, -668.15, 7.2, 0, 'leviator');
    B(2.65, -709.4, 7.2, Math.PI / 2, 'amphinobi'); B(2.65, -700.6, 7.2, Math.PI / 2, 'lochlass'); B(2.65, -756.4, 7.2, Math.PI / 2, 'kabutops'); B(2.65, -747.6, 7.2, Math.PI / 2, 'lagron');
    B(123.35, -716.4, 7.2, -Math.PI / 2, 'oh_oh'); B(123.35, -707.6, 7.2, -Math.PI / 2, 'latias'); B(123.35, -762.4, 7.2, -Math.PI / 2, 'relicanth'); B(18, -816.35, 7.2, Math.PI, 'leviator');
    POSTER(40, -662, 0.4, PIN(46), 'Bienvenue !', 'arene_eau'); POSTER(84, -664, -0.4, PIN(38), 'Promo Scuba Ball', 'boutique'); }
  /* ---- Route 3 : arche, drapeaux sombres près de la grotte ---- */
  GATE(-44, -702, Math.PI / 2, 'Route 3', 'Grotte du Mont-Éclair', [CARTE('darkrai'), CARTE('lucario')], 'route');
  F(-176, -626, 27, -Math.PI / 2); F(-176, -652, 41, -Math.PI / 2); F(-110, -672, 9); F(-150, -690, 19, Math.PI);
  /* ---- Mont-Éclair : électricité, jaune et noir ---- */
  { GATE(-254, -395, Math.PI / 2, 'Mont-Éclair', 'Ville de l\'électricité', [CARTE('pika'), CARTE('jirashi')], 'arene_elec');
    const a = F(-278, -378, 10), b = F(-344, -378, 13, Math.PI), c = F(-278, -424, 39), d = F(-344, -424, 20, Math.PI);
    bunting(group, a, b, { balls: ballsE, colors: ['#ffd000', '#1a1a22', '#ffffff', '#ffd000'] }); bunting(group, c, d, { balls: ballsE, colors: ['#ffd000', '#1a1a22', '#ffffff'] });
    B(-306, -346.95, 7.2, Math.PI, 'pika'); B(-294, -346.95, 7.2, Math.PI, 'jirashi'); B(-351, -346.95, 7.2, Math.PI, 'arceus'); B(-341, -346.95, 7.2, Math.PI, 'dialga');
    B(-367.35, -389.4, 7.2, Math.PI / 2, 'zarbi'); B(-367.35, -380.6, 7.2, Math.PI / 2, 'rayquaza'); B(-367.35, -432.4, 7.2, Math.PI / 2, 'thyplo_hisui'); B(-367.35, -423.6, 7.2, Math.PI / 2, 'darkrai');
    POSTER(-284, -402, Math.PI - 0.3, PIN(39), 'Haute tension !', 'arene_elec'); }
}

/* =====================================================================
   LA VIE DANS LES VILLES : potagers, terrasses, marchés, plage, éoliennes…
   et des Pokémon posés un peu partout, avec leurs dresseurs
   ===================================================================== */
const FLOWERS_OLD = ['nature/flower_redA', 'nature/flower_redB', 'nature/flower_redC', 'nature/flower_yellowA', 'nature/flower_yellowB', 'nature/flower_purpleA', 'nature/flower_purpleB', 'nature/flower_purpleC', 'nature/flower_yellowC'];
const YELLOWS = ['nature/flower_yellowA', 'nature/flower_yellowB', 'nature/flower_yellowC', 'nature/flower_redA'];
let FLOWERS = FLOWERS_OLD;
const BUSHES = ['nature/plant_bushDetailed', 'nature/plant_bush', 'nature/plant_bushSmall', 'nature/mushroom_redGroup'];
const FOOD_H = { apple: 0.42, orange: 0.38, lemon: 0.42, strawberry: 0.36, grapes: 0.7, banana: 0.35, pineapple: 0.95, watermelon: 0.8, cabbage: 0.6, carrot: 0.75, pumpkin: 0.55, fish: 0.5, bread: 0.12, 'loaf-baguette': 0.5, cheese: 0.45, croissant: 0.4, cupcake: 0.8, 'donut-sprinkles': 0.22, pie: 0.28, 'cake-birthday': 0.75, 'cup-coffee': 0.3, soda: 0.8, 'ice-cream': 0.9, coconut: 0.5, bag: 1.0 };
/** sur la plage : z entre le haut du sable (frac 0) et le bord de l'eau (frac 1) */
function sandZ(lx, frac) {
  let zA = null, zB = null;
  for (let lz = -838; lz > -900; lz -= 0.5) { const h = heightLocal(lx, lz); if (zA === null && h < 2.6) zA = lz; if (h < 0.9) { zB = lz; break; } }
  if (zA === null) zA = -846; if (zB === null) zB = zA - 12;
  return lerp(zA, zB, frac);
}
function waterZ(lx) { for (let lz = -838; lz > -940; lz -= 0.5) if (heightLocal(lx, lz) < -0.6) return lz; return -890; }
const paved = (lx, lz) => rectD(lx, lz, [-36, 36, 176, 206]) < 1 || rectD(lx, lz, [-6, 6, 160, 262]) < 0.8 || rectD(lx, lz, [-60, 64, -200, -128]) <= 0 || rectD(lx, lz, [-6, 130, -840, -660]) <= 0 || rectD(lx, lz, [-372, -248, -462, -328]) <= 0 || (lz < 172 && lz > -112 && lineD(lx, lz, PATH) < 4.5);
function freeSpot(lx, lz, r = 1) {
  const x = RX + lx, z = RZ + lz;
  for (const b of REGION.boxes) if (x > b.x0 - r && x < b.x1 + r && z > b.z0 - r && z < b.z1 + r) return false;
  for (const c of REGION.colliders) if ((c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + r) ** 2) return false;
  for (const d of ADV.doors) if ((d.x - x) ** 2 + (d.z - z) ** 2 < 64) return false;
  for (const [bx, bz, br] of BUILD_SPOTS) if ((bx - lx) ** 2 + (bz - lz) ** 2 < br * br) return false;
  return wdist(lx, lz) <= 0;
}
function townLife(group) {
  const R = rnd(4242);
  let cur = null; const zones = [];
  const zone = () => { cur = new Props(); zones.push(cur); };
  const H = (lx, lz) => heightLocal(lx, lz);
  /** pose un objet ; o.abs : hauteur absolue, o.y : décalage, o.r : collision, o.spot : la végétation l'évite */
  const A = (key, lx, lz, ry = 0, o = {}) => { cur.add(key, RX + lx, (o.abs ?? H(lx, lz)) + (o.y || 0), RZ + lz, ry, o); if (o.r) REGION.colliders.push({ x: RX + lx, z: RZ + lz, r: o.r }); if (o.spot) BUILD_SPOTS.push([lx, lz, o.spot]); };
  const off = (ry, dx, dz) => [dx * Math.cos(ry) + dz * Math.sin(ry), -dx * Math.sin(ry) + dz * Math.cos(ry)];
  const ALOES = NATURE_MAP.aloe ? NATURE_MAP.aloe.names.filter(n => NATURE[n].h > 0.6).map(n => 'N:' + n) : null, aloeKey = () => ALOES[(R() * ALOES.length) | 0];
  // fleurs en blocs (Kenney) remplacées par des aloès et les bouquets du pack de plantes (coquelicots, perce-neige)
  FLOWERS = ALOES ? [...ALOES.filter((n, i) => i % 2 === 0), ...(NATURE_MAP.bloom ? NATURE_MAP.bloom.names.filter(n => /^PA_/.test(n)).map(n => 'N:' + n) : [])] : FLOWERS_OLD;
  const PLANTS = ALOES ? [...ALOES.filter((n, i) => i % 3 === 0), ...['GR_Bush', 'GR_Bush', 'GR_Scrub', 'GR_Juniper', 'GR_Hazel'].filter(n => NATURE[n]).map(n => 'N:' + n), 'nature/mushroom_redGroup'] : BUSHES;
  const field = (cx, cz, rx, rz, n, keys = FLOWERS, h0 = 0.7, h1 = 1.15) => { for (let i = 0; i < n; i++) { const lx = cx + (R() * 2 - 1) * rx, lz = cz + (R() * 2 - 1) * rz; if (!freeSpot(lx, lz, 0.5) || paved(lx, lz) || inPatch(lx, lz)) continue; A(keys[(R() * keys.length) | 0], lx, lz, R() * TAU, { h: h0 + R() * (h1 - h0), minOutline: keys === PLANTS ? 99 : 1.3 }); } };
  const MON = (dex, lx, lz, lines, o = {}) => {
    const size = o.size || Math.min(3.0, Math.max(1.1, monSize(dex) * 0.9)), y = o.abs ?? H(lx, lz);
    staticMon(group, RX + lx, y + (o.y || 0), RZ + lz, dex, size, o);
    const nm = DEX[dex] ? DEX[dex].name : 'Pokémon';
    ADV.signs.push({ x: RX + lx, z: RZ + lz, mon: nm, lines: lines || [`${nm} te regarde avec curiosité.`] });
    if (o.r) REGION.colliders.push({ x: RX + lx, z: RZ + lz, r: o.r });
  };
  const FOODS = (lx, lz, ry, y, list, w = 3.4) => list.forEach((f, i) => { const t = list.length > 1 ? i / (list.length - 1) : 0.5, [ox, oz] = off(ry, -w / 2 + t * w, (i % 2 ? -0.35 : 0.25)); A('food/' + f, lx + ox, lz + oz, R() * TAU, { abs: y, h: (FOOD_H[f] || 0.5) * 1.5, minOutline: 0.6 }); });
  const STALL = (lx, lz, ry, v, foods) => { A('etal' + v, lx, lz, ry, { r: 2.6, spot: 3.5 }); FOODS(lx, lz, ry, H(lx, lz) + 1.38, foods); };
  const TABLE = (lx, lz, ry = 0, foods = ['cup-coffee', 'croissant'], umb = true) => { A('table', lx, lz, ry, { r: 1.7 }); if (umb) A('parasolT', lx, lz, ry); FOODS(lx, lz, ry, H(lx, lz) + 1.2, foods, 0.8); };
  const BENCH = (lx, lz, ry) => A('kay/bench', lx, lz, ry, { h: 0.72, r: 1.3 });   // banc à taille humaine : assise à 0,72 m
  const TREEBOX = (lx, lz, k = 'tree', cols = FLOWERS) => {
    const y = H(lx, lz), ring = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.85, 1.0, 14), mat('#a39b8c')); ring.position.set(RX + lx, y + 0.5, RZ + lz); ring.castShadow = ring.receiveShadow = true; group.add(ring);
    const soil = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.1, 14), mat('#5a3d28')); soil.position.set(RX + lx, y + 0.98, RZ + lz); group.add(soil);
    const tp = kprop(group, k, lx, lz, R() * TAU, 4.4, 1.9); BUILD_SPOTS.push([lx, lz, 2.5]);
    if (inStyled(lx, lz)) { villageGroups(group).oldG.add(tp); VILLAGE.trees.push([RX + lx, y + 0.95, RZ + lz, Math.abs(lx * 7.1 + lz * 3.7) % TAU, 0.62]); }   // arbre en bac : version « maquette »
    for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + R(); A(cols[(R() * cols.length) | 0], lx + Math.cos(a) * 1.05, lz + Math.sin(a) * 1.05, R() * TAU, { abs: y + 1.0, h: 0.8, minOutline: 9 }); }
  };
  const SIGN = (lx, lz, ry, lines) => { A('nature/sign', lx, lz, ry, { h: 2.2 }); ADV.signs.push({ x: RX + lx, z: RZ + lz, lines }); };

  /* ================= BOURG-PÉPÈRE ================= */
  zone();
  // potager de Papy Jules (clôture, rangs de légumes, épouvantail, foin)
  for (const x of [-52, -48, -44, -40, -36]) { A('nature/fence_simple', x, 168, 0, { s: 4 }); A('nature/fence_simple', x, 184, 0, { s: 4 }); }
  for (const z of [170, 174, 178, 182]) { A('nature/fence_simple', -54, z, Math.PI / 2, { s: 4 }); if (z !== 178) A('nature/fence_simple', -34, z, Math.PI / 2, { s: 4 }); }
  for (const x of [-49, -44, -39]) for (const z of [172, 176.5, 181]) A('nature/crops_dirtRow', x, z, 0, { s: 5, minOutline: 9 });
  for (let x = -51; x <= -37; x += 2.3) { A('nature/crop_pumpkin', x, 172, R() * TAU, { h: 1.0 }); A('food/cabbage', x + 0.6, 176.5, R() * TAU, { h: 0.75 }); A('nature/crops_cornStageD', x, 181, R() * TAU, { h: 3.2 }); }
  A('epouvantail', -37, 170.5, 0.4); A('foin', -58, 176, 0.3, { r: 1.2 }); A('foin', -58.5, 180.5, 0.1, { r: 1.2 }); A('foin', -58.2, 178.2, 0.2, { y: 1.5 });
  A('pirate/barrel', -32, 169, 0, { h: 1.6, r: 0.9 }); A('pirate/tool-shovel', -31.6, 170.4, 0.3, { h: 2.4, rz: 0.25 });
  MON(1, -31.5, 181.5, ['Bulbizarre arrose les citrouilles avec ses lianes. Il a l\'air très fier de son travail.']);
  // puits, boîtes aux lettres, jardinières sous les fenêtres
  A('puits', -26, 222, 0.3, { r: 2 });
  for (const [x, z, ry] of [[-23.5, 253.5, 0], [44.5, 253.5, 0], [-39.5, 270.6, Math.PI], [55, 270.6, Math.PI]]) A('boite', x, z, ry, { r: 0.5 });
  // jardinières de l'ancien style : collées au mur des maisons pixel ; les nouvelles façades ont déjà les leurs (sous les fenêtres)
  { const keep = cur; cur = VILLAGE.oldProps = new Props();
  for (const hx of [-34, 34]) for (const dx of [-5.2, 5.2]) { const x = hx + dx, z = 251.4; A('jardiniere', x, z, 0); for (let i = 0; i < 5; i++) A(FLOWERS[(R() * FLOWERS.length) | 0], x - 1.2 + i * 0.6, z + (R() - 0.5) * 0.3, R() * TAU, { abs: H(x, z) + 0.68, h: 0.8, minOutline: 9 }); }
  cur = keep; }
  // pique-nique de Clémence
  { const x = -44, z = 221, y = H(x, z); A('nappe', x, z, 0.2); A('panier', x - 1.2, z - 0.9, 0.4, { abs: y + 0.05 });
    for (const [f, dx, dz] of [['cake-birthday', 0.5, 0.6], ['watermelon', 1.3, -0.6], ['soda', -0.8, 1.3], ['bread', 0.9, 1.1], ['apple', -0.2, -0.5], ['strawberry', 0.2, -0.2]]) A('food/' + f, x + dx, z + dz, R() * TAU, { abs: y + 0.07, h: FOOD_H[f] }); }
  MON(25, -41.4, 222.6, ['Pikachu lorgne le gâteau d\'anniversaire. Il fait semblant de ne pas le regarder.'], { size: 1.35 });
  MON(39, -46.6, 219.4, ['Rondoudou fredonne doucement… Attention, ne t\'endors pas !'], { size: 1.3 });
  // l'étang : nénuphars, Psykokwak qui barbote
  { const x = 48, z = 172, y = H(x, z) + 0.22;
    const w = new THREE.Mesh(new THREE.CircleGeometry(6, 32).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#4aa8d8', roughness: 0.1, metalness: 0.2 })); w.position.set(RX + x, y, RZ + z); w.receiveShadow = true; group.add(w);
    const st = mat('#9a948a'); for (let i = 0; i < 18; i++) { const a = i / 18 * TAU, b = new THREE.Mesh(new THREE.DodecahedronGeometry(0.7 + (i % 3) * 0.2, 0), st); b.position.set(RX + x + Math.cos(a) * 6.2, y + 0.05, RZ + z + Math.sin(a) * 6.2); b.scale.y = 0.55; b.rotation.y = i; group.add(b); }
    REGION.colliders.push({ x: RX + x, z: RZ + z, r: 6.4 }); BUILD_SPOTS.push([x, z, 8]);
    for (const [dx, dz, s] of [[-2, 1.5, 6], [2.5, -2, 5], [1, 3, 4.5], [-3, -2.4, 5.5]]) A('nature/lily_large', x + dx, z + dz, R() * TAU, { abs: y + 0.02, s, minOutline: 9 });
    MON(54, x + 0.8, z - 0.5, ['Psykokwak flotte en se tenant la tête. Il a oublié pourquoi il est dans l\'eau.'], { abs: y - 0.25, mode: 'swim', size: 1.6 });
    A('nature/canoe', x + 7.4, z + 4.6, 0.8, { s: 4.5 }); }
  MON(60, 42.2, 165.6, ['Ptitard fait des bulles. Une bulle. Deux bulles. Il est content.'], { size: 1.25 });
  // Ronflex qui dort au bord du chemin
  MON(143, 56, 228, ['Ronflex dort profondément… Il ronfle comme un tracteur.', 'Un panneau griffonné à côté : « NE PAS RÉVEILLER. Sérieusement. »'], { size: 4.4, sleep: true, r: 2.4 });
  // la statue de Mew, les bancs et la vieille dame
  monStatue(group, RX, H(0, 285), RZ + 285, Math.PI, 151, 4.4, 'bronze'); REGION.colliders.push({ x: RX, z: RZ + 285, r: 2.8 }); BUILD_SPOTS.push([0, 285, 4]);
  ADV.signs.push({ x: RX, z: RZ + 281.5, lines: ['« Mew, gardien de Bourg-Pépère ».', 'La statue sourit un peu trop… comme si elle savait quelque chose.'] });
  BENCH(-8.5, 283, Math.PI / 2); BENCH(8.5, 283, -Math.PI / 2);
  MON(52, 11.2, 280.6, ['Miaouss fait sa toilette. Il t\'ignore royalement.'], { size: 1.3 });
  A('linge', -46, 288.5, 0.05);
  // deux petites maisons de plus
  styledHouse(group, -56, 263, Math.PI / 2, { w: 2, d: 2, floors: 1, roof: '#ff8fc8', seed: 71 }); styledHouse(group, 56, 263, -Math.PI / 2, { w: 2, d: 2, floors: 1, roof: '#ffd000', seed: 72 });
  // fleurs et buissons partout
  field(-50, 198, 10, 8, 40); field(52, 222, 9, 10, 40); field(-52, 244, 8, 14, 45); field(52, 244, 8, 12, 45); field(0, 280, 24, 9, 80);
  field(-36, 164, 24, 4, 30); field(30, 165, 10, 4, 18); field(-20, 210, 12, 12, 26); field(22, 226, 8, 6, 18);
  field(0, 230, 60, 60, 26, PLANTS, 0.8, 1.4);
  for (const [x, z] of [[-28, 184], [-28, 200], [20, 184], [20, 200]]) TREEBOX(x, z, 'tree');
  BENCH(-20, 192, Math.PI / 2); BENCH(14, 192, -Math.PI / 2);
  SIGN(-30, 186.5, 0, ['Potager de Papy Jules', 'Les légumes ont le droit de parler. Pas de les manger crus.']);

  /* ================= GALETVILLE ================= */
  zone();
  // Café du Roc (terrasse, parasols, croissants « en pierre »)
  TABLE(-45, -198); TABLE(-45, -188, 0.4, ['cup-coffee', 'donut-sprinkles']); TABLE(-36, -193, 0.2, ['cup-coffee', 'cupcake']); TABLE(-36, -183, 0.6, ['croissant', 'cup-coffee']);
  MON(66, -49, -187.4, ['Machoc porte trois plateaux à la fois. Il n\'en a jamais fait tomber un seul. Enfin, presque.']);
  MON(58, -41.6, -199.6, ['Caninos attend sous la table qu\'un croissant tombe. Il est très patient.']);
  // grande statue d'Onix au milieu de la place
  monStatue(group, RX - 30, H(-30, -170), RZ - 170, 0, 95, 7.5, 'pierre'); REGION.colliders.push({ x: RX - 30, z: RZ - 170, r: 3.6 }); BUILD_SPOTS.push([-30, -170, 5]);
  ADV.signs.push({ x: RX - 30, z: RZ - 166.4, lines: ['« Onix, le premier habitant de Galetville ».', 'Selon la légende, la ville a été construite autour de lui pendant qu\'il faisait la sieste.'] });
  // marché : fruits, légumes, boulangerie
  STALL(36, -196, 0, 0, ['apple', 'orange', 'grapes', 'banana', 'pineapple', 'lemon', 'strawberry']);
  STALL(47.5, -196, 0, 1, ['cabbage', 'carrot', 'pumpkin', 'watermelon', 'carrot', 'cabbage']);
  STALL(59, -196, 0, 3, ['loaf-baguette', 'croissant', 'bread', 'pie', 'croissant', 'cheese']);
  for (const [k, x, z] of [['barrel', 31.2, -197.5], ['crate', 31.4, -194.6], ['crate-bottles', 63.6, -197], ['barrel', 63.6, -194.4]]) A('pirate/' + k, x, z, R() * TAU, { h: k === 'barrel' ? 1.6 : 1.2, r: 0.9 });
  MON(37, 42, -192.8, ['Goupix surveille les pommes. Il prétend être le vigile du marché.'], { size: 1.3 });
  // le fleuriste
  for (const [x, z] of [[57.5, -127.5], [57.5, -138.5], [55.4, -126.6], [55.4, -139.4]]) { A('nature/pot_large', x, z, 0, { h: 0.9 }); if (ALOES) A(aloeKey(), x, z, R() * TAU, { abs: H(x, z) + 0.75, h: 1.1, minOutline: 9 }); else for (let i = 0; i < 4; i++) A(FLOWERS[(R() * 9) | 0], x + (R() - 0.5) * 1.2, z + (R() - 0.5) * 1.2, R() * TAU, { abs: H(x, z) + 0.8, h: 0.9, minOutline: 9 }); }
  MON(43, 55.6, -130.6, ['Mystherbe s\'est planté dans un pot pour se faire passer pour une fleur. Ça marche plutôt bien.'], { size: 1.2 });
  // le dojo de plein air (Kévin)
  A('nature/log_stack', 92, -158, Math.PI / 2, { s: 5, r: 2 }); for (const [x, z] of [[78, -150], [82.5, -153.5], [78, -158]]) A('nature/stump_round', x, z, R() * TAU, { s: 5, r: 0.9 });
  SIGN(70, -145, -Math.PI / 2, ['Dojo du Roc', 'Entraînement tous les jours. Sauf quand il pleut. Ou quand Kévin a la flemme.']);
  MON(107, 73.5, -156, ['Tygnon enchaîne les crochets dans le vide. Il a déjà battu 312 moustiques ce matin.']);
  // jardin de rochers et carrière (Dr Silex)
  for (const [k, x, z, h] of [['rocks-sand-a', -91, -160, 3.4], ['rocks-sand-b', -86, -144, 3.2], ['rocks-sand-c', -95, -149, 2.6]]) A('pirate/' + k, x, z, R() * TAU, { h, r: 2.3, spot: 3 });
  kprop(group, 'cart', -72, -146, 0.8, 3.8, 2); A('pirate/crate', -70, -150.5, 0.3, { h: 1.2, r: 0.9 }); A('pirate/crate', -70.4, -152, 0.1, { h: 1.2, y: 1.15 }); A('pirate/tool-shovel', -73.5, -150, 0, { h: 2.4, rz: 0.3 });
  MON(74, -84, -153, ['Racaillou dort parmi les rochers. Le Dr Silex l\'a déjà étiqueté « caillou n° 48 » deux fois.'], { sleep: true, size: 1.3 });
  MON(104, -77, -159, ['Osselait tapote son os en rythme. Il a l\'oreille musicale.']);
  // entrée de la ville : fleurs, bancs
  field(-50, -114, 34, 7, 55); field(60, -114, 34, 7, 55); field(-88, -196, 10, 14, 30); field(90, -205, 12, 8, 26); field(-92, -112, 6, 6, 14);
  field(0, -160, 100, 50, 30, PLANTS, 0.8, 1.4);
  BENCH(-38, -122, 0); BENCH(40, -122, 0);
  for (const [x, z] of [[-58, -162], [62, -162], [-20, -132], [20, -134], [-52, -132], [52, -128.5]]) TREEBOX(x, z, 'tree-high');

  /* ================= PORT-BRUME ================= */
  zone();
  // marché aux poissons
  STALL(16, -722, Math.PI / 2, 2, ['fish', 'lemon', 'fish', 'fish', 'lemon', 'fish']); STALL(16, -734, Math.PI / 2, 2, ['fish', 'fish', 'bread', 'fish', 'lemon']);
  for (const [k, x, z] of [['barrel', 12, -743], ['barrel', 14, -745.6], ['crate', 19.5, -744.5], ['crate-bottles', 11.6, -715], ['crate', 13, -713]]) A('pirate/' + k, x, z, R() * TAU, { h: k === 'barrel' ? 1.6 : 1.2, r: 0.9 });
  MON(90, 20.2, -740, ['Kokiyas tire la langue aux passants. Il paraît que c\'est un signe d\'affection.'], { size: 1.2 });
  // ponton : caisses, tonneaux, canon, bouées
  for (const [k, x, z, y] of [['crate', 50, -842], ['crate', 50.2, -842, 1.15], ['crate', 51.8, -840.2], ['barrel', 73.5, -840], ['barrel', 72.6, -843.4], ['chest', 47.4, -839.4]]) A('pirate/' + k, x, z, R() * TAU, { h: k === 'barrel' ? 1.6 : k === 'chest' ? 1.4 : 1.2, y, r: y ? 0 : 0.9 });
  A('pirate/cannon', 77, -838, 0.2, { s: 1.6, r: 1.4 }); A('bouee', 53, -844, 0); A('bouee', 69.5, -844, 0);
  // crêperie « Ressac » et sa terrasse
  TABLE(105, -727, 0.2, ['pie', 'soda']); TABLE(105, -745, 0.5, ['cupcake', 'cup-coffee']); TABLE(98, -736, 0.1, ['donut-sprinkles', 'soda']);
  MON(278, 103.6, -749.6, ['Goélise lorgne la crêpe du voisin. Il prépare son coup depuis vingt minutes.'], { size: 1.4 });
  // coin des pêcheurs (barque en réparation, Ramoloss qui pêche dans une flaque)
  A('pirate/boat-row-large', 14, -788, 0.5, { s: 1.6, r: 2.6 }); A('pirate/tool-paddle', 18.6, -785.4, 0.3, { h: 2.6, rz: 0.35 }); A('pirate/barrel', 9, -782, 0, { h: 1.6, r: 0.9 });
  { const x = 6, z = -798, y = H(x, z) + 0.08; const pf = new THREE.Mesh(new THREE.CircleGeometry(1.8, 20).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#5aa8d8', roughness: 0.05 })); pf.position.set(RX + x, y, RZ + z); group.add(pf); }
  MON(79, 8.6, -797, ['Ramoloss pêche avec sa queue… dans une flaque.', 'Il attend depuis trois jours. Il est serein.'], { size: 1.8 });
  // petite capitainerie
  medHouse(group, 114, -790, -Math.PI / 2, { w: 2, d: 2, floors: 1, roof: '#3a9bd0', seed: 74 });
  // fleurs en pots le long des quais
  for (const [x, z] of [[8, -664], [36, -664], [92, -664], [118, -664], [8, -690], [118, -690]]) { A('nature/pot_large', x, z, 0, { h: 0.9, r: 0.7 }); if (ALOES) A(aloeKey(), x, z, R() * TAU, { abs: H(x, z) + 0.75, h: 1.1, minOutline: 9 }); else for (let i = 0; i < 4; i++) A(FLOWERS[(R() * 9) | 0], x + (R() - 0.5) * 1.1, z + (R() - 0.5) * 1.1, R() * TAU, { abs: H(x, z) + 0.8, h: 0.9, minOutline: 9 }); }
  field(-18, -760, 8, 60, 50); field(140, -740, 8, 60, 40);
  for (const [x, z] of [[46, -688], [80, -688], [8, -770], [118, -770], [30, -820], [94, -822]]) TREEBOX(x, z, 'tree', ['nature/flower_purpleA', 'nature/flower_purpleB', 'nature/flower_yellowA']);

  /* ---------- la plage de Port-Brume ---------- */
  const SZ = (x, f) => sandZ(x, f);
  // palmiers
  for (const [x, f, k, h] of [[-16, 0.1, 'palm-detailed-bend', 13], [2, 0.05, 'palm-straight', 12], [18, 0.12, 'palm-detailed-straight', 14], [76, 0.1, 'palm-bend', 12.5], [92, 0.05, 'palm-detailed-bend', 13.5], [106, 0.12, 'palm-straight', 12], [-6, 0.3, 'palm-bend', 11]]) A('pirate/' + k, x, SZ(x, f), R() * TAU, { h, r: 0.8 });
  // parasols, serviettes, transats
  [[-10, 0.45, 0], [8, 0.5, 1], [26, 0.42, 2], [84, 0.45, 3], [98, 0.5, 4]].forEach(([x, f, v]) => { const z = SZ(x, f); A('parasol' + v, x, z, R() * TAU, { r: 0.4 }); A('towel' + v, x + 1.7, z + 0.4, 0.15); A('transat' + ((v + 2) % 5), x - 2.1, z + 0.2, Math.PI + 0.1, { r: 1 }); });
  // deuxième rangée, plus près de la ville
  [[-2, -0.4, 2], [22, -0.45, 3], [44, -0.3, 4], [78, -0.4, 0], [104, -0.3, 1]].forEach(([x, f, v]) => { const z = SZ(x, f); A('parasol' + v, x, z, R() * TAU, { r: 0.4 }); A('towel' + ((v + 1) % 5), x + 1.7, z + 0.2, -0.1); A('towel' + ((v + 3) % 5), x - 1.6, z + 0.5, 0.2); A('panier', x + 0.3, z + 1.8, 0.5); });
  A('ballon', 13, SZ(13, 0.55), 0); A('ballon', 44, SZ(44, 0.35), 0);
  MON(54, 11.6, SZ(8, 0.5) + 1.8, ['Psykokwak a oublié sa crème solaire. Il a mal à la tête. Comme d\'habitude, en fait.'], { size: 1.3 });
  MON(183, 46, SZ(46, 0.33), ['Marill pousse le ballon avec sa queue. Il veut jouer au volley !'], { size: 1.2 });
  MON(278, 24.5, SZ(22, -0.45) + 1.6, ['Goélise surveille ton sandwich. Méfie-toi.'], { size: 1.3 });
  A('volley', 40, SZ(40, 0.42), 0.05, { r: 0 }); REGION.colliders.push({ x: RX + 35.8, z: RZ + SZ(36, 0.42), r: 0.3 }, { x: RX + 44.2, z: RZ + SZ(44, 0.42), r: 0.3 });
  A('maitre', 30, SZ(30, 0.2), Math.PI, { r: 1.4 });
  { const x = 52, z = SZ(52, 0.62); A('chateau', x, z, 0.3, { r: 1.5 }); A('pirate/tool-shovel', x + 1.9, z + 0.6, 0.2, { h: 2.0, rx: 1.3 }); A('food/bag', x - 1.8, z + 0.5, 0.4, { h: 0.8 }); }
  MON(7, 48.6, SZ(48.6, 0.65), ['Carapuce garde le château de sable. Personne ne passe. PERSONNE.'], { size: 1.25 });
  for (const [x, f, v] of [[34, 0.18, 0], [35.4, 0.2, 1], [36.8, 0.18, 2]]) A('surf' + v, x, SZ(x, f), 0.1);
  A('pirate/boat-row-large', 79, SZ(79, 0.78), 0.5, { s: 1.6, r: 2.6 }); A('pirate/boat-row-small', 88, SZ(88, 0.8), -0.4, { s: 1.6, r: 2.4 }); A('nature/canoe', 101, SZ(101, 0.6), 1.2, { s: 5 });
  A('pirate/rocks-sand-a', -20, SZ(-20, 0.75), 0.4, { h: 3.2, r: 2.4 }); A('pirate/rocks-sand-c', 111, SZ(111, 0.55), 1.2, { h: 2.6, r: 2 }); A('pirate/patch-sand-foliage', -1, SZ(-1, 0.05), 0.3, { s: 1.2, minOutline: 9, r: 3.4 }); A('pirate/patch-sand-foliage', 94, SZ(94, 0.12), 2.1, { s: 1.2, minOutline: 9, r: 3.4 });   // dunes : à l'écart des gens, et on ne marche pas dedans
  FOODS(14, SZ(14, 0) + 2.6, 0, H(14, SZ(14, 0) + 1) + 1.42, ['ice-cream', 'ice-cream', 'cupcake', 'ice-cream'], 3);
  MON(98, -16.5, SZ(-16.5, 0.6), ['Krabby fait des bulles et claque des pinces. Il veut que tu partes de SON rocher.'], { size: 1.3 });
  MON(120, 70.5, SZ(70.5, 0.9), ['Stari clignote doucement. On dirait qu\'il envoie un message en morse…'], { size: 1.2 });
  { const zw = waterZ(20); MON(72, 20, zw - 4, ['Tentacool se laisse porter par les vagues.'], { abs: -0.2, mode: 'swim', size: 1.4 }); }
  { const zw = waterZ(-6); MON(131, -6, zw - 26, ['Lokhlass chante au loin. Les marins disent que ça porte bonheur.'], { abs: -0.9, mode: 'swim', size: 6 }); }
  { const x = 62, zw = waterZ(40); A('surf0', 40, zw - 7, 0, { abs: -0.12, rx: -Math.PI / 2, minOutline: 9 }); MON(25, 40, zw - 7.4, ['Un Pikachu fait du surf. Il a même des lunettes de soleil… dans sa tête.'], { abs: 0.05, mode: 'swim', size: 1.3 }); }
  A('pirate/ship-small', -40, -948, 1.1, { abs: -0.6, s: 1.7 });
  SIGN(-2, SZ(-2, 0) + 1, 0, ['Plage de Port-Brume', 'Baignade surveillée par Marco (et par un Lokhlass, au large).']);

  /* ================= MONT-ÉCLAIR ================= */
  zone();
  // ferme solaire
  for (const [x, z] of [[-367, -351], [-367, -343], [-358.5, -351], [-358.5, -343]]) A('solaire', x, z, 0, { r: 1.8 });
  // éoliennes (le rotor tourne)
  ADV.rotors = [];
  for (const [x, z, ry] of [[-266, -337, -0.6], [-405, -352, 0.4], [-412, -440, 0.7], [-226, -462, -0.8], [-400, -470, 0.2]]) {
    A('eolienne', x, z, ry, { r: 0.8 }); const r = protoClone('rotor'); const [ox, oz] = off(ry, 0, 0.9); r.position.set(RX + x + ox, H(x, z) + 16.1, RZ + z + oz); r.rotation.y = ry; group.add(r); ADV.rotors.push(r);
  }
  // poste électrique, pylônes et câbles
  A('transfo', -360, -406, Math.PI / 2, { r: 2.2 });
  for (const [x, z] of [[-398, -406], [-432, -410]]) A('pylone', x, z, Math.PI / 2, { r: 1.4 });
  catenary(group, new THREE.Vector3(RX - 360, H(-360, -406) + 2.8, RZ - 406), new THREE.Vector3(RX - 398, H(-398, -406) + 13.1, RZ - 403.4), 1.6, '#1c1c22', 0.07);
  catenary(group, new THREE.Vector3(RX - 398, H(-398, -406) + 13.1, RZ - 408.6), new THREE.Vector3(RX - 432, H(-432, -410) + 13.1, RZ - 412.6), 2.4, '#1c1c22', 0.07);
  catenary(group, new THREE.Vector3(RX - 398, H(-398, -406) + 13.1, RZ - 403.4), new THREE.Vector3(RX - 432, H(-432, -410) + 13.1, RZ - 407.4), 2.4, '#1c1c22', 0.07);
  MON(100, -355.4, -401.2, ['Voltorbe ressemble beaucoup à une Poké Ball… Ne le ramasse surtout pas.'], { size: 1.2 }); MON(100, -356.4, -411.4, ['Un autre Voltorbe. Il ronronne comme un frigo.'], { size: 1.1 });
  // bornes de recharge « Pokéwatt »
  for (const x of [-284.5, -280.5]) A('borne', x, -352, Math.PI, { r: 0.7 });
  MON(81, -282.5, -355.5, ['Magnéti se recharge à la borne. Batterie : 87 %.'], { mode: 'float', size: 1.4 });
  // Café Volt
  TABLE(-275.5, -411, 0.3, ['cup-coffee', 'soda']); TABLE(-275.5, -429, 0.1, ['cup-coffee', 'donut-sprinkles']);
  MON(239, -271, -412.4, ['Élekid fait tourner ses bras comme une dynamo. Le café est toujours chaud grâce à lui.'], { size: 1.3 });
  // bancs autour de la fontaine
  BENCH(-322, -388.6, Math.PI); BENCH(-322, -407.4, 0);
  MON(179, -318.8, -386.8, ['Wattouat a la laine toute gonflée d\'électricité statique. Câlin déconseillé.'], { size: 1.3 });
  MON(403, -340, -366, ['Lixy fait la sieste au soleil. Ses yeux brillent même quand il dort.'], { sleep: true, size: 1.3 });
  MON(26, -296, -428, ['Raichu monte la garde devant l\'Arène. Il a l\'air sérieux… mais sa queue remue.'], { size: 1.7 });
  field(-310, -395, 70, 70, 40, YELLOWS, 0.7, 1.0); field(-250, -350, 10, 20, 26, YELLOWS); field(-375, -455, 6, 12, 20, YELLOWS);
  monStatue(group, RX - 322, H(-322, -366), RZ - 366, 0, 25, 5, 'or'); REGION.colliders.push({ x: RX - 322, z: RZ - 366, r: 3 }); BUILD_SPOTS.push([-322, -366, 4]);
  ADV.signs.push({ x: RX - 322, z: RZ - 362.5, lines: ['« Pikachu d\'or, protecteur du Mont-Éclair ».', 'Les habitants le frottent pour avoir de la chance. Il est tout lisse au niveau des joues.'] });
  for (const [x, z] of [[-276, -440], [-356, -372], [-262, -372], [-300, -366]]) TREEBOX(x, z, 'tree', YELLOWS);
  SIGN(-372, -362, Math.PI / 2, ['Ferme solaire du Mont-Éclair', 'Fonctionne aussi la nuit (grâce aux Pokémon Électrik).']);

  for (const z of zones) z.build(group);
  if (VILLAGE.oldProps) VILLAGE.oldProps.build(villageGroups(group).oldG);
}


/* =====================================================================
   LE TÉLÉPORTEUR : la tour de Téo à Galetville, un portail + un Abra dans chaque ville
   ===================================================================== */
const TOWNS = [
  { id: 'Bourg-Pépère', land: [28, 163.5], portal: [28, 169], blurb: 'Ta ville natale, calme et fleurie.' },
  { id: 'Galetville', land: [-82.5, -190.5], portal: [-85, -195], blurb: 'La ville au cœur de pierre · Arène Roche' },
  { id: 'Port-Brume', land: [112, -652], portal: [112, -646], blurb: 'Port, plage et Arène Eau' },
  { id: 'Mont-Éclair', land: [-250, -362], portal: [-250, -356], blurb: 'La ville de l\'électricité · Arène Électrik' },
  { id: 'Castelmijot', land: [-338, 14], portal: [-338, 8], blurb: 'Le village gourmand · Arène Feu' },
  { id: 'Lacsérène', land: [196, 50], portal: [186, 54], blurb: 'Jardins, eau claire et dojo · Arène Combat' },
  { id: 'Cimegivre', land: [24, 1832], portal: [24, 1840], blurb: 'La cité des glaces et des dragons · Arène Dragon / Glace' },
  { id: "Sables-d'Or", land: [548, 1792], portal: [548, 1798], blurb: "L'oasis du désert et sa base spatiale · Arène Spectre" },
  // la zone espace : la tour est juste à côté de la passerelle de la LUMI-1 (on descend de la fusée en (-22, 0)), façade tournée vers l'esplanade
  { id: 'Lumibrise', land: [PL.x - 17, PL.z - 21], portal: [PL.x - 11, PL.z - 27], blurb: 'La planète lointaine · Arène Plante / Acier', space: true },
];
export function villesVisitees() {
  const f = F() || {}, s = new Set(f.villes || []); s.add('Bourg-Pépère');
  if (f.lumi) s.add('Lumibrise');   // déjà allé sur la planète en fusée
  if (f.starter) s.add('Galetville'); if (f.pflichtB || f.badge2) s.add('Port-Brume'); if (f.pflichtE || f.badge3) s.add('Mont-Éclair');
  return s;
}
let RUNE_TEX = null;
function runeTex() {
  return RUNE_TEX || (RUNE_TEX = canvasTex(512, 512, (c, W, H) => {
    const cx = W / 2, cy = H / 2;
    const gr = c.createRadialGradient(cx, cy, 20, cx, cy, 250); gr.addColorStop(0, 'rgba(200,140,255,.9)'); gr.addColorStop(0.55, 'rgba(120,60,220,.45)'); gr.addColorStop(1, 'rgba(60,20,140,0)'); c.fillStyle = gr; c.fillRect(0, 0, W, H);
    c.strokeStyle = '#f0e0ff'; c.lineWidth = 6; for (const r of [235, 200, 120]) { c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.stroke(); }
    c.lineWidth = 4; c.beginPath(); for (let i = 0; i < 6; i++) { const a = i / 6 * TAU - Math.PI / 2, b = (i + 2) / 6 * TAU - Math.PI / 2; c.moveTo(cx + Math.cos(a) * 200, cy + Math.sin(a) * 200); c.lineTo(cx + Math.cos(b) * 200, cy + Math.sin(b) * 200); } c.stroke();
    c.fillStyle = '#ffffff'; c.font = 'bold 30px serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    const glyph = '✦☾✧☽✶⚝✦☾✧☽✶⚝'; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; c.save(); c.translate(cx + Math.cos(a) * 218, cy + Math.sin(a) * 218); c.rotate(a + Math.PI / 2); c.fillText(glyph[i], 0, 0); c.restore(); }
    c.font = 'bold 70px serif'; c.fillText('✦', cx, cy);
  }));
}
function portalPad(group, lx, lz, k = 1) {
  const g = new THREE.Group(), y = heightLocal(lx, lz); g.position.set(RX + lx, y + 0.08, RZ + lz); g.scale.setScalar(k); group.add(g);
  const rune = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: runeTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); rune.userData.noToon = true; g.add(rune);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.75, 0.22, 8, 40).rotateX(Math.PI / 2), mat('#8a8098')); ring.position.y = 0.05; g.add(ring);
  const crystals = []; for (let i = 0; i < 3; i++) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.4, 0), new THREE.MeshStandardMaterial({ color: '#d8b0ff', emissive: '#9a4aff', emissiveIntensity: 1.4 })); c.scale.y = 1.7; g.add(c); crystals.push(c); }
  const col = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.6, 7, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#b98aff', transparent: true, opacity: 0.12, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); col.position.y = 3.5; col.userData.noToon = true; g.add(col);
  ADV.portals.push({ rune, crystals, col, ph: lx });
  return g;
}
/** la tour de Téo (pièces du kit Kenney, toit violet) */
function teleTower(group, lx, lz) {
  const t = new THREE.Group(), y = heightLocal(lx, lz); t.position.set(RX + lx, y - 0.1, RZ + lz); t.scale.setScalar(4.6); group.add(t);
  const purple = '#7a2fd0';
  const add = (name, py) => { const p = piece('castle/' + name, purple); p.position.y = py; t.add(p); return p; };
  add('tower-hexagon-base', 0); for (let i = 0; i < 3; i++) add('tower-hexagon-mid', 1.31 + i * 0.46); add('tower-hexagon-roof', 1.31 + 3 * 0.46 + 0.46);
  addOutlines(t, 0.05);
  const orb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), new THREE.MeshStandardMaterial({ color: '#e8d0ff', emissive: '#a060ff', emissiveIntensity: 2.2 })); orb.position.y = 3.45; t.add(orb); ADV.teleOrb = orb;
  const sg = fancySign(['Téléporteur', 'Voyages express · Téo'], 'marche', 6.4); sg.position.set(RX + lx + 4.4, y + 6.2, RZ + lz + 2.2); sg.rotation.y = Math.PI / 2 - 0.5; group.add(sg);
  REGION.colliders.push({ x: RX + lx, z: RZ + lz, r: 3.6 }); BUILD_SPOTS.push([lx, lz, 6]);
}
/** la Tour de Téléportation d'une ville : colonnes de marbre, dôme violet, tourelle lumineuse, cristal flottant ; Alakazam veille devant */
const ALA_LINES = [
  ['Alakazam te fixe de ses yeux perçants. Ses cuillères se mettent à briller…', '(Il a lu dans tes pensées : il sait déjà où tu veux aller. Mais il préfère que tu le dises, par politesse.)'],
  ['Alakazam : « Kazam. » (Son QI est de 5000. Il a calculé ton trajet avant même que tu arrives.)'],
  ['Alakazam lévite tranquillement en croisant les cuillères.', '(Il mémorise chaque ville que tu visites. Il n\'oublie jamais rien. Même pas les gens qui ne disent pas bonjour.)'],
];
function teleTowerTown(group, t) {
  const [x, z] = t.portal, k = t.id === 'Galetville' ? 1.2 : 1, y = heightLocal(x, z);
  const ry = Math.atan2(t.land[0] - x, t.land[1] - z);   // la façade regarde l'endroit où l'on arrive
  const g = new THREE.Group(); g.position.set(RX + x, y, RZ + z); g.rotation.y = ry; g.scale.setScalar(k); group.add(g);
  const marble = mat('#f1ecf7', { roughness: 0.45 }), stone = mat('#cfc6dd', { roughness: 0.7 }), purple = mat('#6a2fc0', { roughness: 0.4, metalness: 0.15 }), gold = mat('#e8c060', { roughness: 0.3, metalness: 0.7 });
  const glowM = new THREE.MeshStandardMaterial({ color: '#e6d2ff', emissive: '#9a5aff', emissiveIntensity: 1.8 }); glowM.userData.noToon = true;
  const C = (rt, rb, h, m, px, py, pz, seg = 16) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(px, py, pz); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  // le socle octogonal, à fleur du sol
  C(4.6, 4.9, 0.3, stone, 0, 0.1, 0, 8).rotation.y = Math.PI / 8; C(4.1, 4.3, 0.16, marble, 0, 0.3, 0, 8).rotation.y = Math.PI / 8;
  // six colonnes (la paire de devant laisse l'entrée libre)
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 6 + i * Math.PI / 3, cx = Math.sin(a) * 3.6, cz = Math.cos(a) * 3.6;
    C(0.46, 0.5, 0.5, purple, cx, 0.55, cz, 8); C(0.26, 0.3, 5.6, marble, cx, 3.6, cz, 12); C(0.42, 0.3, 0.4, gold, cx, 6.5, cz, 8);
    const w = g.localToWorld(new THREE.Vector3(cx, 0, cz)); REGION.colliders.push({ x: w.x, z: w.z, r: 0.5 * k });
  }
  // l'anneau, le dôme, la tourelle et sa flèche
  const band = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.32, 10, 48).rotateX(Math.PI / 2), purple); band.position.y = 6.85; g.add(band);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(3.95, 0.14, 8, 48).rotateX(Math.PI / 2), gold); rim.position.y = 7.15; g.add(rim);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(4.0, 32, 14, 0, TAU, 0, Math.PI / 2), purple); dome.scale.y = 0.72; dome.position.y = 7.1; dome.castShadow = true; g.add(dome);
  for (let i = 0; i < 4; i++) { const rib = new THREE.Mesh(new THREE.TorusGeometry(4.02, 0.09, 6, 40, Math.PI), gold); rib.scale.y = 0.72; rib.position.y = 7.1; rib.rotation.y = i * Math.PI / 4; g.add(rib); }
  C(1.25, 1.45, 2.4, marble, 0, 10.9, 0, 12); const win = C(1.3, 1.3, 0.9, glowM, 0, 11.0, 0, 12); win.castShadow = false;
  C(1.6, 1.6, 0.25, gold, 0, 12.2, 0, 12);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(1.7, 2.6, 12), purple); cone.position.y = 13.6; g.add(cone); C(0.05, 0.08, 1.6, gold, 0, 15.6, 0, 6);
  // le cristal qui flotte au-dessus de la tour
  const top = new THREE.Mesh(new THREE.OctahedronGeometry(0.75, 0), glowM); top.scale.y = 1.6; top.position.y = 17.6; g.add(top);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#b98aff', transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending })); halo.userData.noToon = true; halo.scale.setScalar(6); halo.position.y = 17.6; g.add(halo);
  // l'enseigne, au-dessus de l'entrée
  const sg = fancySign(['Tour de Téléportation', 'Alakazam · voyages express'], 'marche', 6); sg.position.set(0, 8.8, 4.25); g.add(sg);
  // les marches de devant
  for (let i = 0; i < 2; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(3.6 - i * 0.4, 0.14, 0.7), stone); st.position.set(0, 0.07 + i * 0.12, 4.9 - i * 0.5); st.receiveShadow = true; g.add(st); }
  addOutlines(g, 0.04);
  ADV.portals.push({ top, halo, k: x });
  // Alakazam, en lévitation devant la tour
  const a = g.localToWorld(new THREE.Vector3(3.3, 0, 5.4)), al = { x: a.x - RX, z: a.z - RZ };
  staticMon(group, a.x, heightLocal(al.x, al.z), a.z, 65, 2.6, { mode: 'float' });
  ADV.signs.push({ x: a.x, z: a.z, prompt: 'Parler à Alakazam (téléportation)', act: () => teleportMenu('Alakazam', ALA_LINES[Math.floor(Math.random() * ALA_LINES.length)]) });
}
function buildTeleport(group) {
  ADV.portals = [];
  teleTower(group, -93, -203);
  for (const t of TOWNS) {
    const [x, z] = t.portal, big = t.id === 'Galetville';
    portalPad(group, x, z, big ? 1.2 : 1); BUILD_SPOTS.push([x, z, 6]);
    teleTowerTown(group, t);
    if (t.space) spaceBeacon(group, t);
  }
  const tz = TOWNS[1].portal;
  staticMon(group, RX + tz[0] - 2.4, heightLocal(tz[0] - 2.4, tz[1] - 3.6), RZ + tz[1] - 3.6, 64, 2.3);   // Kadabra, l'assistant de Téo
  staticMon(group, RX + tz[0] + 3.6, heightLocal(tz[0] + 3.6, tz[1] - 1), RZ + tz[1] - 1, 63, 1.4);
}
/** Lumibrise : une colonne de lumière violette qui monte au ciel (on la voit de toute la planète) et un panneau au pied de la fusée */
function spaceBeacon(group, t) {
  const [x, z] = t.portal, y = heightLocal(x, z);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.2, 120, 24, 1, true), new THREE.MeshBasicMaterial({ color: '#c08aff', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
  beam.position.set(RX + x, y + 60, RZ + z); beam.userData.noToon = true; group.add(beam);
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.6, 120, 12, 1, true), beam.material.clone()); core.material.opacity = 0.45; core.position.copy(beam.position); core.userData.noToon = true; group.add(core);
  ADV.portals.push({ beam, core });
  // le panneau, au pied de la passerelle de la fusée, tourné vers celui qui en descend
  // au bord de l'esplanade, juste devant la tour, tournée vers celui qui descend de la passerelle (PL.x − 22) : la tour est sur sa droite
  const [sx, sz] = [PL.x - 18.5, PL.z - 16], sg = fancySign(['🌀 Téléporteur', 'Tour d’Alakazam, juste ici →'], 'marche', 5.2);
  sg.position.set(RX + sx, heightLocal(sx, sz) + 3.2, RZ + sz); sg.rotation.y = Math.atan2(PL.x - 22 - sx, PL.z - sz); group.add(sg);
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.16, 3.4, 8), mat('#e8e2f4')); post.position.set(RX + sx, heightLocal(sx, sz) + 1.4, RZ + sz); group.add(post);
  REGION.colliders.push({ x: RX + sx, z: RZ + sz, r: 0.4 });
}
/** menu de destination, puis téléportation */
async function teleportMenu(who, intro) {
  const p = P(), z0 = zoneAt(p.tpos.x, p.tpos.z), here = /^Lumibrise/.test(z0 || '') ? 'Lumibrise' : z0, vis = villesVisitees();   // (Lumibrise · Spatioport… = Lumibrise)
  for (const l of intro || []) await say(who, l);
  const list = TOWNS.filter(t => vis.has(t.id));
  const opts = list.map(t => ({ html: `✨ <b>${t.id}</b> <small>${t.id === here ? '· tu y es déjà' : t.blurb}</small>` })).concat(['Rester ici']);
  const i = await ask(who, 'Où veux-tu aller ?', opts);
  if (i >= list.length) return;
  const t = list[i];
  if (t.id === here) { await say(who, 'Tu es déjà ici ! On ne va pas se téléporter de deux mètres, quand même.'); return; }
  closeDialog(); Sound.sfx && Sound.sfx('glass', 0.6);
  sparkle(p.tpos.clone().add(new THREE.Vector3(0, 1.5, 0)), 2, '#b98aff', 40, 6);
  await fade(true); await wait(250);
  setRoom(p, null); p.tpos.copy(L(t.land[0], t.land[1])); p.tvy = 0; p.tyaw = 0; p.camYaw = Math.PI; p.camPitch = 0.35; p.camDist = 12; X.snapCam && X.snapCam();
  await wait(200); await fade(false);
  sparkle(p.tpos.clone().add(new THREE.Vector3(0, 1.5, 0)), 2, '#b98aff', 40, 6);
  X.toast(t.space ? `✨ Téléportation : ${t.id}… jusque dans l'espace !` : `✨ Téléportation : ${t.id} !`, 2600); X.saveGame();
}
async function talkTeo(npc) {
  const f = F();
  if (!f.teo) { f.teo = true; await talk(npc, ['Bienvenue dans ma tour ! Je suis {b}Téo, le Téléporteur{/b}.', 'Grâce à mes Abra, je peux t\'envoyer dans n\'importe quelle ville que tu as déjà visitée. En un clin d\'œil. Littéralement : Abra cligne des yeux, et hop.', 'J\'ai posé un {b}portail{/b} avec un Abra dans chaque ville. Parle-lui, et il te ramène où tu veux. Gratuit ! Abra accepte juste les caresses.']); }
  else await talk(npc, ['Encore toi ! Mes Abra commencent à t\'aimer bien.']);
  await teleportMenu(`${npc.title} ${npc.name}`);
}


/* =====================================================================
   MÉLISSA, LA FAN DE MENTHE : elle te suit partout et crie « MENTHEEEEE ! »
   ===================================================================== */
const MENTHE_LINES = [
  ['MENTHEEEEE ! … Oh pardon. Bonjour ! Je m\'appelle Mélissa et j\'aime la menthe. Un peu. Beaucoup. MENTHEEEEE !'],
  ['Tu as de la menthe sur toi ? Non ?', '… MENTHEEEEEEE !'],
  ['Sirop de menthe, thé à la menthe, chewing-gum à la menthe, dentifrice à la menthe… Tu vois où je veux en venir ?', 'MENTHEEEEE !'],
  ['Il n\'existe aucun Pokémon de type Menthe. C\'est un scandale. J\'ai écrit 47 lettres à la Ligue.', 'Ils ne m\'ont jamais répondu. MENTHEEEEE !'],
  ['Le Pulco citron de K6 ? Bof. Moi, c\'est MENTHEEEEE !'],
  ['Owen, le chat de Toji, adore l\'herbe à chat. Moi c\'est l\'herbe à… MENTHEEEEE !'],
  ['Max m\'a dit qu\'il aimerait bien crier « menthe » avec moi, mais qu\'il ne peut pas. Trop fatigué.', 'Moi je peux. MENTHEEEEE !'],
  ['La Team Pflicht a une devise : « Flishtin fazen fuchte ». Moi aussi j\'ai une devise.', 'MENTHEEEEE !'],
  ['Phyllali sent bon la menthe. Enfin… je crois. Je lui en mets un peu tous les matins.', 'MENTHEEEEE !'],
  ['J\'ai une sœur jumelle dans chaque ville. Enfin… je crois que c\'est moi. La menthe, ça brouille un peu les idées.', 'MENTHEEEEE !'],
];
const MINT = { k: 0, tex: null };
function mintBubbleTex() {
  return MINT.tex || (MINT.tex = canvasTex(512, 160, (c, W, H) => {
    c.fillStyle = '#ffffff'; c.strokeStyle = '#1f6b3a'; c.lineWidth = 10;
    c.beginPath(); c.roundRect(14, 14, W - 28, H - 48, 40); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(W / 2 - 26, H - 38); c.lineTo(W / 2, H - 6); c.lineTo(W / 2 + 22, H - 38); c.fill(); c.stroke();
    c.fillStyle = '#ffffff'; c.fillRect(W / 2 - 22, H - 44, 42, 10);
    c.font = '900 62px "Luckiest Guy", "Lilita One", sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.lineWidth = 8; c.strokeStyle = '#0d4a24'; c.strokeText('MENTHEEEE !', W / 2, 60); c.fillStyle = '#2fe07a'; c.fillText('MENTHEEEE !', W / 2, 60);
  }));
}
/** Mélissa (une par ville) reste à sa place ; de temps en temps, une petite bulle « MENTHEEEE ! » au-dessus de sa tête */
function updateMint(dt, p) {
  for (const n of ADV.npcs) {
    if (!n.mint) continue;
    if (!n.bubble) { n.bubble = new THREE.Sprite(new THREE.SpriteMaterial({ map: mintBubbleTex(), transparent: true })); n.bubble.userData.noToon = true; n.bubble.renderOrder = 4; scene.add(n.bubble); n.shoutT = 2 + Math.random() * 6; n.bubbleT = 0; }
    const g = n.char.group.position, near = p.island === REGION && n.char.group.visible && (g.x - p.tpos.x) ** 2 + (g.z - p.tpos.z) ** 2 < 70 * 70;
    if (near && !(ADV.lock && ADV.talking === n) && (n.shoutT -= dt) <= 0) { n.shoutT = 7 + Math.random() * 8; n.bubbleT = 2.4; if (!document.body.classList.contains('in-battle')) n.char.play('cheer'); }
    const b = n.bubble; b.visible = near && n.bubbleT > 0;
    if (b.visible) { n.bubbleT -= dt; const k = Math.min(1, (2.4 - n.bubbleT) * 6) * Math.min(1, n.bubbleT * 4); b.scale.set(3.8 * k, 1.19 * k, 1); b.position.set(g.x, g.y + 4.1 + Math.sin(G.time * 6) * 0.08, g.z); }
  }
}
async function talkMenthe(n) {
  const L = MENTHE_LINES[MINT.k++ % MENTHE_LINES.length];
  await talk(n, L, 'wave');
}

/* ---------- Route 2 : rivière et pont, chantier de la Team Pflicht ---------- */
function river(group) {
  const w = new THREE.Mesh(new THREE.PlaneGeometry(420, 13, 60, 2).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#3a9bd0', roughness: 0.12, metalness: 0.15, transparent: true, opacity: 0.88 }));
  w.position.set(RX + 70, 2.4, RZ + RIVER_Z); w.receiveShadow = true; group.add(w); ADV.river = w;
  // pont de bois
  const bz = RIVER_Z, bx = 85, by = heightLocal(bx, bz - 10), g = new THREE.Group(); g.position.set(RX + bx, by, RZ + bz); g.rotation.y = 0.12; group.add(g);
  // un vrai pont de bois en dos d'âne (modèle 3D « Small Bridge », Quaternius, CC0) ; on marche sur son tablier arqué (addFloor … rise)
  const dark = mat('#573820'), wb = woodBridge(18, 6.4, 1.8); wb.g.position.y = 0.225; g.add(wb.g);
  for (const sx of [-1, 1]) for (const z of [-3.2, 3.2]) box(g, 0.7, 5.4, 0.7, dark, sx * 3.7, -1.2, z);
  addFloor(RX + bx, RZ + bz, 0.12, 3.5, 9, by + 0.225 + wb.top, wb.rise);
  bridgeEnds(g, { wx: RX + bx, wz: RZ + bz, yaw: 0.12, half: 9, hw: 3.2, pw: 6.9, y0: 0.225 + wb.top, yWorld: by + 0.225 + wb.top, ground: (x, z) => heightLocal(x - RX, z - RZ) });   // culées et rampes : le pont touche terre
}
function chantier(group) {
  const purple = mat('#6b2fa0'), lime = mat('#b6ff3a', { emissive: '#7aff1a', emissiveIntensity: 0.25 }), white = mat('#f4f4f4'), red = mat('#d8302a');
  // tentes violettes de la Team Pflicht
  for (const [lx, lz] of [[50, -312], [96, -322]]) {
    const t = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.6, 4), purple); t.position.set(RX + lx, heightLocal(lx, lz) + 2.3, RZ + lz); t.rotation.y = Math.PI / 4; t.castShadow = true; group.add(t);
    const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1), lime); flag.position.set(RX + lx + 0.8, heightLocal(lx, lz) + 5.4, RZ + lz); group.add(flag);
    REGION.colliders.push({ x: RX + lx, z: RZ + lz, r: 3.6 });
  }
  for (const [lx, lz] of [[58, -326], [60, -322], [88, -310], [92, -334]]) box(group, 1.6, 1.6, 1.6, mat('#a87848'), RX + lx, heightLocal(lx, lz) + 0.8, RZ + lz, lx * 0.3);
  // barrière de chantier (rayée) : elle disparaît quand Jürgen est battu
  const bar = new THREE.Group(); group.add(bar); ADV.barrier = bar;
  for (let i = 0; i < 9; i++) { const lx = 50 + i * 5.5, lz = -340, y = heightLocal(lx, lz); box(bar, 5, 0.7, 0.3, i % 2 ? red : white, RX + lx, y + 1.3, RZ + lz); box(bar, 0.3, 1.6, 0.3, mat('#333'), RX + lx - 2.4, y + 0.8, RZ + lz); }
  ADV.barrierCols = [...Array(9)].map((_, i) => ({ x: RX + 47.6 + i * 5.5, z: RZ - 340, r: 0.4 })); REGION.colliders.push(...ADV.barrierCols);   // poteaux solides (retirés avec la barrière)
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(9, 3.15), shineMaterial(fancyTexture(['Baustelle · Team Pflicht', 'Zutritt verboten ! (Accès interdit !)'], 'pflicht'), '#f4ffe0'));
  sg.position.set(RX + 46, heightLocal(46, -336) + 3.4, RZ - 334); sg.userData.noToon = true; bar.add(sg);
}
/** Le Phasenfeld-Generator 3000, devant l'Arène de Port-Brume */
function phasenfeld(group, lx, lz) {
  const g = new THREE.Group(), y = heightLocal(lx, lz); g.position.set(RX + lx, y, RZ + lz); group.add(g); ADV.machine = g;
  const purple = mat('#4a1f6e', { metalness: 0.4, roughness: 0.4 }), steel = mat('#9aa3ad', { metalness: 0.6, roughness: 0.3 }), glow = new THREE.MeshStandardMaterial({ color: '#c8ff5a', emissive: '#9cff2a', emissiveIntensity: 1.6 });
  box(g, 12, 1.4, 8, purple, 0, 0.7, 0);
  for (const sx of [-1, 1]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 5, 20), steel); t.position.set(sx * 4, 3.9, 0); g.add(t); const c = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 3.6, 20), glow); c.position.set(sx * 4, 3.9, 0); c.scale.set(1.36, 1, 1.36); g.add(c); }
  for (let i = 0; i < 5; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(1.6 - i * 0.18, 0.22, 10, 32).rotateX(Math.PI / 2), steel); r.position.set(0, 2.4 + i * 1.1, 0); g.add(r); }
  const orb = new THREE.Mesh(new THREE.SphereGeometry(1.5, 24, 16), glow); orb.position.set(0, 8.6, 0); g.add(orb); ADV.orb = orb;
  const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 4), steel); ant.position.set(0, 11.6, 0); g.add(ant);
  const sg = new THREE.Mesh(new THREE.PlaneGeometry(9, 2.2), shineMaterial(fancyTexture(['Phasenfeld-Generator 3000', 'Propriété de la Team Pflicht'], 'pflicht', 1024, 250), '#f4ffe0')); sg.position.set(0, 1.9, 4.05); sg.userData.noToon = true; g.add(sg);
  ADV.machineCol = { x: RX + lx, z: RZ + lz, r: 7 }; REGION.colliders.push(ADV.machineCol);
}
function harbour(group) {
  // ponton de bois qui avance dans la mer
  const g = new THREE.Group(); g.position.set(RX + 61, 0, RZ - 870); group.add(g);
  for (let i = 0; i < 26; i++) box(g, 12, 0.35, 1.9, mat(i % 2 ? '#9a6a3e' : '#a87848'), 0, 1.25, -24 + i * 2);
  for (let i = 0; i < 7; i++) for (const sx of [-1, 1]) box(g, 0.7, 5, 0.7, mat('#6b4a2e'), sx * 5.8, -1, -24 + i * 8);
  // phare (tour de château) au bout de la plage
  const t = new THREE.Group(); t.position.set(RX + 120, heightLocal(120, -832), RZ - 832); t.scale.setScalar(5.5); group.add(t);
  for (let i = 0; i < 3; i++) { const p = piece(i ? 'castle/tower-hexagon-mid' : 'castle/tower-hexagon-base'); p.position.y = i ? 1.31 + (i - 1) * 0.46 : 0; t.add(p); }
  const r = piece('castle/tower-hexagon-roof'); r.position.y = 2.23; t.add(r);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshStandardMaterial({ color: '#fff4c0', emissive: '#ffd84a', emissiveIntensity: 2 })); lamp.position.y = 2.05; t.add(lamp);
  REGION.colliders.push({ x: RX + 120, z: RZ - 832, r: 3 });
}

/* ---------- la vie : oiseaux dans le ciel, papillons, Pokémon de compagnie ---------- */
const LIFE = [];
function lifeSprite(dex, size) {
  const sp = new THREE.Sprite(inkSprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 })));
  sp.scale.set(size, size, 1); sp.renderOrder = 3; REGION.group.add(sp); return sp;
}
function buildLife() {
  const flocks = [[0, 70, 396], [-30, -30, 16], [10, 225, 21], [0, -165, 16], [40, 120, 396], [40, -872, 278], [-20, -900, 278]];
  for (const [cx, cz, dex] of flocks) for (let i = 0; i < 4; i++) LIFE.push({ kind: 'bird', s: lifeSprite(dex, 1.7), cx, cz, r: 16 + i * 3.5, a: i * 1.4, h: 24 + i * 2.5, sp: (0.22 + i * 0.04) * (i % 2 ? 1 : -1) });
  for (const [cx, cz] of [[-26, 236], [26, 236], [0, -186], [-30, 96], [24, 36], [-24, -162], [12, -20]]) for (let i = 0; i < 2; i++) LIFE.push({ kind: 'fly', s: lifeSprite(i ? 12 : 267, 1.2), cx, cz, a: Math.random() * TAU, ph: Math.random() * TAU });
  const pets = [{ dex: 54, at: [7.5, -173] }, { dex: 52, at: [33, -136] }, { dex: 58, follow: 'w2' }, { dex: 470, follow: 'menthe1' }, { dex: 300, follow: 'w3' }, { dex: 133, at: [-30, 228] }, { dex: 16, at: [-11, -176.5], perch: 1.3 }];
  for (const pt of pets) { const sz = Math.min(2.2, monSize(pt.dex) * 0.9); const o = { kind: 'pet', s: lifeSprite(pt.dex, sz), size: sz, ...pt, hop: Math.random() * 3 }; if (pt.at) o.pos = L(pt.at[0], pt.at[1]); LIFE.push(o); }
}
function updateLife(dt, p) {
  const out = p.island === REGION, t = G.time;
  for (const o of LIFE) {
    o.s.visible = out; if (!out) continue;
    if (o.kind === 'bird') { o.a += o.sp * dt; const x = o.cx + Math.cos(o.a) * o.r, z = o.cz + Math.sin(o.a) * o.r; o.s.position.set(RX + x, heightLocal(o.cx, o.cz) + o.h + Math.sin(t * 2 + o.a * 3) * 0.8, RZ + z); }
    else if (o.kind === 'fly') { o.a += dt * 0.8; const x = o.cx + Math.cos(o.a) * 3.2 + Math.sin(t * 1.7 + o.ph) * 1.3, z = o.cz + Math.sin(o.a * 1.3) * 2.4; o.s.position.set(RX + x, heightLocal(x, z) + 1.8 + Math.sin(t * 5 + o.ph) * 0.45, RZ + z); }
    else {
      let moving = false;
      if (o.follow && ADV.byId && ADV.byId[o.follow]) {
        const g = ADV.byId[o.follow].char.group.position; if (!o.pos) o.pos = g.clone();
        if ((g.x - o.pos.x) ** 2 + (g.z - o.pos.z) ** 2 > 1600) o.pos.copy(g);   // elle s'est « téléportée » : il la rejoint
        const dx = g.x - o.pos.x, dz = g.z - o.pos.z, d = Math.hypot(dx, dz);
        if (d > 2.4) { const st = Math.min(d - 2.4, (d > 6 ? 12 : 6) * dt); o.pos.x += dx / d * st; o.pos.z += dz / d * st; moving = true; }
        o.pos.y = solFloor(o.pos.x, o.pos.z, REGION.heightFn(o.pos.x, o.pos.z), o.pos.y);   // sur les places et les marches, pas dessous
      } else if (o.pos) { o.hop -= dt; if (o.hop < 0) o.hop = 2 + Math.random() * 4; }
      if (!o.pos) continue;
      const jump = moving ? Math.abs(Math.sin(t * 9)) * 0.3 : o.hop < 0.5 ? Math.sin(o.hop / 0.5 * Math.PI) * 0.6 : 0;
      o.s.position.set(o.pos.x, o.pos.y + o.size * 0.5 + (o.perch || 0) + jump, o.pos.z);
    }
  }
}

/* =====================================================================
   2) POKÉMON SAUVAGES DE LA ROUTE 1
   ===================================================================== */
const mon = (dex, size = 's', rarity = 'c', w = 1, extra = {}) => ({ dex, name: DEX[dex] ? DEX[dex].name : '?', types: DEX[dex] ? DEX[dex].types : ['Normal'], size, rarity, w, ...extra });
function definePatches() {
  // test « pur » (sans effet de bord) : on peut marcher ici, hors rivière
  const ok = (x, z) => { const lx = x - RX, lz = z - RZ; return wdist(lx, lz) < -0.8 && !(Math.abs(lz - RIVER_Z) < 5 && lz < -380 && !onBridge(lx, lz)); };
  const P = (lx, lz, r, lv, spawns, count) => REGION.patches.push({ lx, lz, x: RX + lx, z: RZ + lz, r, lv, spawns, count, ok });
  const J = { time: 'jour' }, N = { time: 'nuit' };
  // Route 1 : beaucoup d'espèces, qui changent selon le jour, l'heure (jour / nuit) et le « Pokémon du jour »
  const route = [mon(396, 's', 'c', 3), mon(399, 's', 'c', 3), mon(19, 's', 'c', 2.5), mon(161, 's', 'c', 2), mon(263, 's', 'c', 2), mon(10, 's', 'c', 2, J), mon(13, 's', 'c', 2, J), mon(265, 's', 'c', 1.5, J),
    mon(401, 's', 'c', 1.5, N), mon(163, 's', 'c', 2.5, N), mon(167, 's', 'u', 1.2, N), mon(43, 's', 'u', 1.2, N), mon(29, 's', 'u', 1), mon(32, 's', 'u', 1), mon(16, 's', 'u', 1, J), mon(216, 's', 'u', 0.6),
    // raretés : on les croise de temps en temps… ou jamais !
    mon(25, 's', 'r', 0.18), mon(133, 's', 'r', 0.1), mon(147, 's', 'r', 0.04), mon(447, 's', 'r', 0.04), mon(175, 's', 'r', 0.05), mon(403, 's', 'r', 0.08), mon(172, 's', 'r', 0.06, J), mon(92, 's', 'r', 0.05, N), mon(287, 's', 'r', 0.05)];
  P(-26, 108, 12, [2, 4], route, 3); P(28, 62, 11, [2, 4], route, 2); P(-21, 12, 12, [3, 5], route, 3);
  P(15, -30, 11, [4, 6], [...route, mon(27, 's', 'u', 1), mon(74, 's', 'u', 0.8), mon(270, 's', 'u', 1), mon(60, 's', 'u', 1)], 3);   // Nénupiot et Ptitard : de quoi battre l'Arène Roche, même avec le starter Feu
  // Route 2 : plus de variété, un peu plus forts, et quelques raretés
  const route2 = [mon(16, 's', 'c', 2.5, J), mon(21, 's', 'c', 2, J), mon(29, 's', 'c', 1.5), mon(32, 's', 'c', 1.5), mon(43, 's', 'u', 1.2, N), mon(69, 's', 'u', 1.2), mon(48, 's', 'u', 0.9, N), mon(263, 's', 'u', 1), mon(179, 's', 'c', 1.5), mon(39, 's', 'u', 1), mon(84, 's', 'u', 1, J), mon(163, 's', 'c', 2, N), mon(198, 's', 'u', 0.8, N), mon(200, 's', 'r', 0.08, N), mon(35, 's', 'r', 0.1, N), mon(63, 's', 'r', 0.1), mon(315, 's', 'r', 0.08, J), mon(193, 's', 'r', 0.06, J),
    mon(77, 's', 'r', 0.15), mon(58, 's', 'r', 0.15), mon(123, 's', 'r', 0.04), mon(127, 's', 'r', 0.04), mon(280, 's', 'r', 0.05), mon(443, 's', 'r', 0.015)];
  const bank = [mon(60, 's', 'c', 2), mon(54, 's', 'c', 2), mon(129, 's', 'c', 1.5), mon(194, 's', 'u', 1), mon(10253, 's', 'u', 0.8), mon(283, 's', 'u', 0.8, J), mon(339, 's', 'u', 0.8), mon(118, 's', 'u', 1.2), mon(183, 's', 'u', 1), mon(270, 's', 'u', 0.8), mon(131, 's', 'r', 0.03), mon(147, 's', 'r', 0.04)];
  const route3 = [mon(27, 's', 'c', 2), mon(74, 's', 'c', 2), mon(56, 's', 'c', 1.8), mon(21, 's', 'c', 1.5, J), mon(163, 's', 'c', 1.5, N), mon(304, 's', 'u', 0.9), mon(66, 's', 'u', 1), mon(231, 's', 'u', 0.8), mon(206, 's', 'u', 0.7),
    mon(111, 's', 'r', 0.1), mon(228, 's', 'r', 0.08, N), mon(215, 's', 'r', 0.06, N), mon(239, 's', 'r', 0.06), mon(126, 's', 'r', 0.05), mon(371, 's', 'r', 0.015)];
  // Route 4 : herbes hautes très denses, gros Pokémon (niv. 26 à 30)
  const route4 = [mon(128, 's', 'c', 2.2), mon(241, 's', 'c', 2), mon(217, 's', 'c', 1.6), mon(232, 's', 'c', 1.6), mon(111, 's', 'u', 1.2), mon(115, 's', 'u', 1), mon(206, 's', 'u', 1), mon(234, 's', 'u', 1),
    mon(203, 's', 'u', 0.8), mon(449, 's', 'u', 0.9), mon(508, 's', 'u', 0.8), mon(323, 's', 'r', 0.25), mon(450, 's', 'r', 0.2), mon(78, 's', 'r', 0.2), mon(143, 's', 'r', 0.12)];
  P(-424, -148, 11, [26, 28], route4, 4); P(-404, -136, 10, [26, 28], route4, 3); P(-424, -104, 12, [27, 29], route4, 4); P(-404, -96, 9, [27, 29], route4, 3);
  P(-392, -70, 11, [28, 30], route4, 4); P(-370, -64, 10, [28, 30], route4, 3);
  P(-80, -694, 9, [16, 19], route3, 3); P(-140, -668, 9, [17, 20], route3, 3);
  P(60, -400, 10, [9, 12], route2, 3); P(88, -432, 9, [9, 12], route2, 2); P(66, -518, 11, [10, 13], [...route2, ...bank], 3); P(72, -592, 10, [11, 14], route2, 3); P(74, -452, 6, [10, 13], bank, 2);
}

/* =====================================================================
   3) PERSONNAGES & HISTOIRE
   ===================================================================== */
const STARTERS = [{ dex: 906, type: 'Plante', blurb: 'un chaton Plante un peu snob, qui adore les câlins… mais seulement quand c\'est lui qui décide' }, { dex: 909, type: 'Feu', blurb: 'un crocodile de Feu très calme, qui chantonne quand il digère' }, { dex: 912, type: 'Eau', blurb: 'un caneton Eau coquet, obsédé par sa coiffure' }];
const COUNTER = { 906: 909, 909: 912, 912: 906 };
const C = {   // tenues des personnages (couleurs par matériau du modèle)
  maman: { model: 'dress', colors: { Dress: '#d9667b', Hair: '#6b3f26' } },
  prof: { model: 'fougere' },
  rival: { model: 'hoodie', colors: { Purple: '#e8742c', LightBlue: '#2e3a52', Hair: '#2b1d14' } },
  margot: { model: 'woman1', colors: { White: '#ffffff', Orange: '#3d6b4a', Hair_Blond: '#a8482a' } },
  vieux: { model: 'man', colors: { Shirt: '#7a8f6a', Pants: '#5a4a3a', Hair: '#dcdcdc' } },
  theo: { model: 'casual', colors: { LightBrown: '#ffd23f', LightBlue: '#2a75bb', Hair: '#3e2718' }, scale: 0.82 },
  lou: { model: 'woman1', colors: { White: '#ff8fc8', Orange: '#ffffff', Hair_Blond: '#f0c878' }, scale: 0.82 },
  joelle: { model: 'woman1', colors: { White: '#ffffff', Orange: '#f7b6cf', Hair_Blond: '#f08ab5' } },
  vendeur: { model: 'worker', colors: { Worker_Vest: '#2a75bb', Worker_Yellow: '#ffffff' } },
  guide: { model: 'casual', colors: { LightBrown: '#2a2a33', LightBlue: '#1d1d22', Hair: '#1d1d22', Red_Dark: '#e3350d' } },
  rocco: { model: 'adventurer', colors: { Green: '#8a5a32', LightGreen: '#a8744a' } },
  ella: { model: 'adventurer2', colors: { LightGreen: '#c9a04a', Green: '#6b5a32' } },
  pierrot: { model: 'man', colors: { Shirt: '#8a6a4a', Pants: '#4a4036', Hair: '#3a2a1a' }, scale: 1.08, acc: 'mineur' },   // Max (Roche)
  garde: { model: 'swat', colors: { Swat: '#2a4a7a' } },
  mamie: { model: 'dress', colors: { Dress: '#6b5aa8', Hair: '#e8e8e8' }, scale: 0.92 },
  pecheur: { model: 'worker', colors: { Worker_Vest: '#3d6b4a', Worker_Yellow: '#c9c0a0' } },
  revendeur: { model: 'man', colors: { Shirt: '#c9a04a', Pants: '#3a2a1a', Hair: '#2b1d14' } },
  pflicht: { model: 'worker', colors: { Worker_Vest: '#6b2fa0', Worker_Yellow: '#b6ff3a', Worker_Orange: '#ff7a1a' } },
  pflichtF: { model: 'woman1', colors: { White: '#6b2fa0', Orange: '#b6ff3a', Hair_Blond: '#f0d070' } },
  helga: { model: 'woman3', colors: { Shirt: '#4a1f6e', Pants: '#2b1240', Hair: '#f0d070', Jacket: '#ff7a1a' }, scale: 1.05 },
  klaus: { model: 'adventurer', colors: { Green: '#4a1f6e', LightGreen: '#6b2fa0', Brown: '#ff7a1a', Brown2: '#2b1240', Gold: '#b6ff3a' }, scale: 1.12 },
  elio: { model: 'woman1', colors: { White: '#ffd000', Orange: '#1a1a22', Hair_Blond: '#2a2a38' }, scale: 1.05, acc: 'casque' },   // K6 (Électrik)
  merguez: { model: 'man', colors: { Shirt: '#ffffff', Pants: '#7a1f0f', Hair: '#3a2a1a' }, scale: 1.18, acc: 'moustache' },   // Merguez (Feu)
  guichet: { model: 'worker', colors: { Worker_Vest: '#d8302a', Worker_Yellow: '#ffffff', Worker_Orange: '#2f3e55' } },
  guichetF: { model: 'woman1', colors: { White: '#d8302a', Orange: '#ffffff', Hair_Blond: '#6b3f26' } },
  apprenti: { model: 'worker', colors: { Worker_Vest: '#ffffff', Worker_Yellow: '#c0392b', Worker_Orange: '#c0392b' } },
  apprentie: { model: 'woman1', colors: { White: '#ffffff', Orange: '#c0392b', Hair_Blond: '#6b3f26' } },
  direktor: { model: 'man', colors: { Shirt: '#2b1240', Pants: '#1a0b2a', Hair: '#e8e8e8' }, scale: 1.15 },
  randonneur: { model: 'adventurer', colors: { Green: '#7a5a32', LightGreen: '#c9a04a' } },
  pecheuse: { model: 'woman1', colors: { White: '#2a75bb', Orange: '#ffd84a', Hair_Blond: '#a8482a' } },
  maelle: { model: 'casual', colors: { LightBrown: '#1d5f8a', LightBlue: '#ffffff', Hair: '#1a1a22', Red_Dark: '#2a9bd6' }, scale: 1.06, acc: 'eau' },   // Toji (Eau)
  nageur: { model: 'casual', colors: { LightBrown: '#2a9bd6', LightBlue: '#ffffff', Hair: '#f0c878' } },
  marin: { model: 'worker', colors: { Worker_Vest: '#1d4f7a', Worker_Yellow: '#ffffff' } },
  capa: { model: 'dress', colors: { Dress: '#7a4fc9', Hair: '#eeeeee' } },
  joelle2: { model: 'woman1', colors: { White: '#ffffff', Orange: '#f7b6cf', Hair_Blond: '#f08ab5' } },
  vendeuse: { model: 'woman3', colors: { Shirt: '#2a75bb' } },
  loup: { model: 'man', colors: { Shirt: '#1d4f7a', Pants: '#3a2a1a', Hair: '#e8e8e8' } },
};
const NPC_DEFS = [
  { id: 'maman', name: 'Maman', look: C.maman, room: 'maison_joueur', at: [-3, -2, 0.5], talk: talkMaman },
  { id: 'prof', name: 'Prof. Fougère', look: C.prof, room: 'labo', at: [-7.5, -0.5, 0.5], talk: talkProf },
  { id: 'rival', name: 'Basile', look: C.rival, room: 'labo', at: [7.5, -0.5, -0.5], talk: talkRival, when: f => !f.rivalParti },
  { id: 'wiwidex', name: 'Wiwi', title: 'Archiviste du WiWiDex', look: C.capa, room: 'labo', at: [0, -9.4, 0], talk: talkWiwidex, when: f => !!f.starter },
  { id: 'margot', name: 'Margot', look: C.margot, at: [6, 168, Math.PI], talk: talkMargot },
  { id: 'vieux', name: 'Papy Ernest', look: C.vieux, at: [-22, 138, 1.2], talk: talkVieux },
  { id: 'theo', name: 'Théo', title: 'Gamin', look: C.theo, at: [14, 88, -1.4], trainer: { team: [{ dex: 19, level: 4 }, { dex: 396, level: 4 }], prize: 160, intro: ['Hé toi ! Nos regards se sont croisés : c\'est la loi des dresseurs !', 'Mon Rattata a mangé trois croquettes ce matin. Il est IN-AR-RÊ-TA-BLE.'], lose: ['Quoi ?! J\'aurais dû lui donner une quatrième croquette…'], win: 'Ha ! Les croquettes, c\'est la clé !', after: 'Ma maman dit que perdre, ça forge le caractère. Mon caractère est très forgé aujourd\'hui.' } },
  { id: 'lou', name: 'Lou', title: 'Fillette', look: C.lou, at: [-16, -34, 1.3], trainer: { team: [{ dex: 10, level: 5 }, { dex: 10, level: 5 }], prize: 200, intro: ['Tu aimes les Chenipan ? Moi j\'en ai DEUX. Ce sont des jumeaux.', 'Enfin je crois. Ils ne me l\'ont jamais confirmé.'], lose: ['Mes jumeaux… ils ont perdu en équipe. C\'est beau quand même.'], win: 'Le pouvoir des jumeaux !', after: 'Un jour ils deviendront des papillons magnifiques. Ou des cocons. Surtout des cocons, en ce moment.' } },
  { id: 'joelle', name: 'Infirmière Iluna', look: C.joelle, room: 'centre', at: [0, -8.6, 0], talk: talkJoelle },
  { id: 'capa1', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre', at: [-5, -8.6, 0], talk: talkCapa },
  { id: 'vendeur', name: 'Bernard', title: 'Vendeur', look: C.vendeur, room: 'boutique', at: [5.6, -7.4, 0], talk: talkVendeur },
  { id: 'soin1', name: 'Lucie', title: 'Pharmacienne', look: C.vendeuse, room: 'boutique', at: [10.4, -7.4, 0], talk: talkSoins },
  { id: 'guide', name: 'Guide de l\'Arène', look: C.guide, room: 'arene', at: [7, 31, -0.7], talk: talkGuide },
  { id: 'rocco', name: 'Rocco', title: 'Montagnard', look: C.rocco, room: 'arene', at: [-7, 16, 0.9], trainer: { team: [{ dex: 74, level: 8 }], prize: 320, intro: ['Halte ! Pour affronter Max, il faut d\'abord me passer sur le corps !', 'Enfin… façon de parler. Évite vraiment de me passer sur le corps.'], lose: ['Solide comme un roc… mais un roc qui vient de perdre.'], win: 'Tu t\'es cogné contre un mur. Un mur de talent !', after: 'Conseil d\'ami : les Pokémon Plante et Eau, ça marche fort ici.' } },
  { id: 'ella', name: 'Ella', title: 'Campeuse', look: C.ella, room: 'arene', at: [8, -4, -0.9], trainer: { team: [{ dex: 27, level: 8 }, { dex: 74, level: 8 }], prize: 340, intro: ['Je campe dans cette Arène depuis trois semaines. Personne ne m\'a demandé de partir.', 'Alors je reste. Et je combats !'], lose: ['Bon. Je crois que je vais rentrer prendre une douche.'], win: 'Trois semaines d\'entraînement, ça paie !', after: 'Max a un Onix énorme. Il le peigne tous les matins. Oui, on peut peigner un Onix.' } },
  { id: 'pierrot', name: 'Max', title: 'Champion', look: C.pierrot, room: 'arene', at: [0, -16, 0], pose: 'sit', seat: 'rocher', still: true, leader: true,
    badge: { id: 'galet', name: 'Badge Rocaille', flag: 'badge1', n: 1, reward: { superball: 3 },
      lines: ['Tiens, prends le {b}Badge Rocaille{/b}. Et 3 {b}Super Balls{/b}, tant que j\'y suis : elles pèsent trop lourd dans ma poche.', 'L\'Agent Bastien te laissera passer vers la {b}Route 2{/b}, au nord-est de la ville. Je t\'y accompagnerais bien… mais je peux pas.', 'Maintenant, laisse-moi : j\'ai un rendez-vous très important avec ma chaise longue.'] },
    trainer: { team: [{ dex: 74, level: 10 }, { dex: 95, level: 14, ace: true, moves: ['rock-slide', 'rock-tomb', 'bulldoze', 'sandstorm'] }], prize: 2400, aura: '#ffb040',
      intro: ['(Il soupire profondément en regardant un rocher sur le terrain.) Tu vois ce caillou ? Il est juste au milieu de la piste. Les dresseurs me disent tous : « Max, pousse-le, on ne voit rien ! »',
        '(Il se tourne vers toi avec un demi-sourire fatigué.) Tu sais ce que je leur réponds ? « {b}J\'aimerais bien, mais je peux pas.{/b} » J\'ai mal au dos, c\'est de la granitite pure, et en plus il a l\'air bien installé.',
        'D\'ailleurs, je me disais que j\'allais te laisser gagner ce badge sans combattre pour aller faire une sieste… Mais là encore : {b}j\'aimerais bien, mais je peux pas{/b}. C\'est le règlement de la Ligue !',
        'Allez, montre-moi ce que tu vaux, qu\'on en finisse avant que je m\'endorme debout.'],
      aceLine: ['Onix… réveille-toi. Lui non plus n\'aime pas bouger. Mais quand il s\'y met, toute l\'Arène tremble.', 'Oh là là, tu tapes fort… J\'aurais bien esquivé, mais mon Onix est aussi lourd que moi : j\'aimerais bien, mais je peux pas ! Encaisse et riposte !'],
      lose: ['(Il s\'assoit par terre, soulagé.) Pfiou… C\'est terminé. J\'aurais bien demandé une revanche pour l\'honneur de l\'Arène Roche… Mais tu connais la chanson : j\'aimerais bien, mais je peux pas. Trop fatigué.'],
      win: 'J\'aurais bien continué, mais je peux pas. Reviens quand tu veux… pas trop tôt, je fais la sieste.',
      after: ['Zzz… Hein ? Le badge ? Tu l\'as déjà. J\'aimerais bien me lever pour te féliciter… mais je peux pas.'] } },
  { id: 'garde', name: 'Agent Bastien', look: C.garde, at: [72, -258, 0], talk: talkGarde },
  { id: 'mamie', name: 'Mamie Rose', look: C.mamie, room: 'maison_rose', at: [-3.5, -3.5, 0.4], talk: talkMamie },
  { id: 'pecheur', name: 'Marcel', look: C.pecheur, at: [8, -169, -0.6], talk: talkMarcel },
  { id: 'garde3', name: 'Lucien', title: 'Garde-côte', look: C.garde, at: [-34, -712, -Math.PI / 2], talk: talkGarde3 },
  { id: 'rev4', name: 'Gilbert', title: 'Revendeur', look: C.revendeur, at: [-295.8, -401.5, Math.PI], talk: talkRevendeur },
  { id: 'joelle3', name: 'Infirmière Iluna', look: C.joelle2, room: 'centre3', at: [0, -8.6, 0], talk: talkJoelle },
  { id: 'capa3', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre3', at: [-5, -8.6, 0], talk: talkCapa },
  { id: 'vendeur3', name: 'Hector', title: 'Vendeur', look: C.vendeur, room: 'boutique3', at: [5.6, -7.4, 0], talk: async n => { await talk(n, ['Bienvenue au Mont-Éclair ! Ici, même les Poké Balls sont chargées.']); X.openShop({ role: 'balls', only: 'balls', name: 'Hector', title: 'Vendeur du Mont-Éclair', icon: '🛒', line: 'Les Hyper Balls arrivent bientôt. Bientôt bientôt.' }); } },
  { id: 'soin3', name: 'Volta', title: 'Pharmacienne', look: C.vendeuse, room: 'boutique3', at: [10.4, -7.4, 0], talk: talkSoins },
  { id: 'guide3', name: 'Guide de l\'Arène', look: C.guide, room: 'arene3', at: [7, 31, -0.7], talk: talkGuide3 },
  // ----- la grotte -----
  { id: 'roger', name: 'Roger', title: 'Montagnard', look: C.rocco, room: 'grotte1', at: [-14, 6, 0.6], trainer: { team: [{ dex: 74, level: 15 }, { dex: 66, level: 16 }], prize: 640,
    intro: ['Ho ! Un visiteur ! Ça fait trois jours que je n\'ai vu personne. À part des Nosferapti.', 'Ils ne parlent pas beaucoup. Toi, tu te bats ?'], lose: ['Bah ! Je vais retourner parler aux Nosferapti.'], win: 'La montagne, ça endurcit !', after: 'La sortie est au bout du niveau supérieur. Prends l\'escalier, à l\'ouest de la grande salle.' } },
  { id: 'ulrike', name: 'Ulrike', title: 'Sbire Pflicht', look: C.pflichtF, room: 'grotte1', at: [62.4, 0, -Math.PI / 2], onWin: pflichtD, trainer: { team: [{ dex: 41, level: 15 }, { dex: 109, level: 16 }], prize: 640,
    intro: ['Achtung ! Zone d\'extraction de la Team Pflicht ! On creuse ici des {b}Phasen-Kristalle{/b} !', 'Le Direktor dit qu\'avec ces cristaux, le Phasenfeld 2.0 sera deux fois plus ponctuel. Zweimal ! COMBAT !'],
    lose: ['Ach… Ma pioche réglementaire a perdu. Enfin, mes Pokémon.'], win: 'Ordnung ! Extraction terminée !', after: 'Je dois creuser 40 cristaux avant 17 h. Il est 16 h 58. Je suis très stressée.' } },
  { id: 'kenji', name: 'Kenji', title: 'Karatéka', look: C.ella, room: 'grotte2', at: [12, -16, -0.6], trainer: { team: [{ dex: 66, level: 17 }, { dex: 236, level: 17 }], prize: 680,
    intro: ['Je m\'entraîne dans le noir pour développer mes autres sens.', 'Mon odorat me dit… que tu es un dresseur. HAAA !'], lose: ['Mon odorat ne m\'avait pas dit que tu étais fort.'], win: 'Hiyaa ! L\'entraînement paie !', after: 'La lumière là-bas, c\'est la sortie vers le Mont-Éclair. Moi je reste. Le noir, c\'est mon dojo.' } },
  { id: 'fritz', name: 'Fritz', title: 'Sbire Pflicht', look: C.pflicht, room: 'grotte2', at: [-62.4, -10.4, Math.PI / 2], onWin: pflichtE, trainer: { team: [{ dex: 88, level: 17 }, { dex: 58, level: 17 }, { dex: 23, level: 18 }], prize: 720,
    intro: ['Halt ! Ici, c\'est le dépôt de cristaux de la Team Pflicht. Inventaire en cours : 39 cristaux, 1 sandwich.', 'Tu n\'as pas de badge d\'accès Pflicht ? Alors c\'est verboten. COMBAT !'],
    lose: ['Nein ! L\'inventaire est faux maintenant. Il manque… ma dignité.'], win: 'Inventaire validé !', after: 'Le Mont-Éclair produit l\'électricité de toute la région. Le Direktor adore l\'électricité. Je n\'ai rien dit.' } },
  // ----- Arène du Mont-Éclair -----
  { id: 'nina', name: 'Nina', title: 'Ingénieure', look: C.pecheuse, room: 'arene3', at: [-7, 16, 0.9], trainer: { team: [{ dex: 81, level: 19 }, { dex: 100, level: 19 }], prize: 760,
    intro: ['Attention, ça grésille ! Ne touche pas aux bobines, ça décoiffe.', 'Mes Pokémon sont chargés à bloc. Prêt à être électrisé ?'], lose: ['Court-circuit !'], win: 'Bzzzt ! Victoire !', after: 'K6 utilise des Pokémon {b}Électrik{/b}. Les Pokémon {b}Sol{/b} n\'ont pas peur de l\'électricité !' } },
  { id: 'max', name: 'Jimmy', title: 'Rockeur', look: C.rival, room: 'arene3', at: [8, -4, -0.9], trainer: { team: [{ dex: 125, level: 20 }, { dex: 82, level: 20 }], prize: 800,
    intro: ['Ouais ! Bienvenue au concert le plus électrique de la région !', 'Mon ampli est branché sur un Élektek. Littéralement.'], lose: ['Plus de jus… Fin du concert.'], win: 'RAPPEL ! Le public en redemande !', after: 'K6, c\'est mon idole. Elle a battu un orage. En duel.' } },
  { id: 'elio', name: 'Kassis « K6 »', title: 'Championne', look: C.elio, room: 'arene3', at: [0, -16, 0], leader: true,
    badge: { id: 'foudre', name: 'Badge Voltage', flag: 'badge3', n: 3, reward: { superball: 5 },
      lines: ['Tu mérites largement le {b}Badge Voltage{/b} ! Tiens, prends-le. Et 5 {b}Super Balls{/b}, chargées à bloc.', 'La Team Pflicht prépare quelque chose sur une île au large… Il te faudra un {b}bateau{/b}. Le vieux loup de mer de Port-Brume en sait sûrement plus !', 'Moi, je vais me resservir un grand verre de Pulco bien frais et me refaire une session sur Pokémon Z-A pour me remettre de mes émotions !'] },
    trainer: { team: [{ dex: 100, level: 21 }, { dex: 82, level: 22 }, { dex: 330, level: 25, ace: true, types: ['Électrik', 'Dragon'], tint: '#fff2a0', moves: ['thunderbolt', 'dragon-claw', 'spark', 'thunder-wave'] }], prize: 4800, aura: '#ffe14a',
      intro: ['(Elle boit une grande gorgée à la bouteille et fait une grimace acidulée.) Aaaah ! Rien de tel qu\'un bon Pulco pur bien acide pour se recharger les batteries à 10 000 volts ! Tu en veux une gorgée ? Non ? Dommage, ça réveille mieux qu\'une attaque Tonnerre !',
        'Bienvenue dans mon Arène ! Ici, tout le monde m\'appelle {b}K6{/b}, et je gère le courant de toute la ville. Bon, j\'avoue, je préfère le type Électrik…',
        '… mais entre nous, mon vrai chouchou absolu, c\'est {b}Corvaillus{/b} ! Tu l\'as vu dans Légendes Pokémon : Z-A ? Ce charisme, cette armure d\'acier sombre, ce regard… Si je pouvais faire tourner mon Arène uniquement avec des Corvaillus, je le ferais !',
        '(Elle repose sa bouteille de Pulco sur un générateur.) Malheureusement, la Ligue me force à jouer Électrik. Alors prépare-toi à prendre un coup de jus aussi vif qu\'un zeste de citron !'],
      aceLine: ['Pas mal du tout ! Tu résistes à la haute tension ! Allez, un petit shot de Pulco pour la route… (Glouglou.)', 'Et maintenant, plein régime ! Libégon, déploie tes ailes chargées à bloc ! Imagine la classe d\'un Corvaillus en plein vol !'],
      lose: ['Court-circuit total ! Tu m\'as complètement déchargée ! Franchement, même le Taxi Corvaillus d\'Illumis n\'aurait pas pu me sauver sur ce coup-là.'],
      win: 'Bzzzt ! Victoire ! Ça se fête avec un Pulco !',
      after: ['Tu savais qu\'un Corvaillus peut porter un taxi entier ? Moi, je peux à peine porter mon pack de Pulco.', 'La Team Pflicht a essayé de voler l\'électricité de mon Arène. Je leur ai envoyé une petite décharge. Au citron.'] } },
  // ----- Route 4 : le plateau des gros Pokémon -----
  { id: 'guichetA', name: 'Gaëtan', title: 'Guichetier', look: C.guichet, at: [...stLocal(ST.A, ST.aA, 2.0, 5.3), ST.aA], talk: n => cableDesk(n, true) },
  { id: 'guichetB', name: 'Rosine', title: 'Guichetière', look: C.guichetF, at: [...stLocal(ST.B, ST.aB, 2.0, 5.3), ST.aB], talk: n => cableDesk(n, false) },
  { id: 'rando4', name: 'Bernard', title: 'Randonneur', look: C.randonneur, at: [-414, -138, Math.PI], trainer: { team: [{ dex: 232, level: 27 }, { dex: 111, level: 27 }], prize: 1080,
    intro: ['Tu viens d\'arriver par le téléphérique ? Moi j\'ai croisé un Pokémon {b}énorme{/b} dans ces herbes tout à l\'heure, j\'en tremble encore !', 'Allez, voyons si ton équipe fait le poids !'],
    lose: ['Ouf… Toi au moins, tu n\'as pas peur des gros gabarits.'], win: 'Ha ! Les randonneurs ont les mollets solides !', after: 'Le gros Pokémon de tout à l\'heure ? Il ronflait. Très fort. Un Ronflex, peut-être…' } },
  { id: 'monta4', name: 'Odile', title: 'Montagnarde', look: C.ella, at: [-410, -100, Math.PI * 0.8], trainer: { team: [{ dex: 217, level: 28 }], prize: 1120,
    intro: ['Ici, l\'air est pur et les Pokémon sont costauds. Comme moi.', 'Mon Ursaring a mangé trois pots de miel ce matin. Il est d\'humeur… énergique !'],
    lose: ['Il a besoin d\'une sieste. Moi aussi.'], win: 'La montagne a parlé !', after: 'À Castelmijot, le Champion fait des cassoulets qu\'on sent depuis la Route 4. Mon Ursaring en salive.' } },
  { id: 'fermier4', name: 'Hubert', title: 'Fermier', look: C.pecheur, at: [-392, -76, Math.PI * 0.7], trainer: { team: [{ dex: 128, level: 27 }, { dex: 241, level: 28 }], prize: 1120,
    intro: ['Mes Tauros labourent les champs, mon Écrémeuh fait le lait du fromage de Castelmijot.', 'Et quand ils s\'ennuient, ils se battent ! Comme maintenant !'],
    lose: ['Meuh… Même mon Écrémeuh est d\'accord, t\'es fort.'], win: 'Ça, c\'est du terroir !', after: 'Merguez m\'achète toute ma crème. Pour le cassoulet ? Non. Pour son café.' } },
  { id: 'gourmet4', name: 'Lucette', title: 'Gourmette', look: C.mamie, at: [-372, -52, Math.PI * 0.6], trainer: { team: [{ dex: 446, level: 28 }, { dex: 322, level: 29 }], prize: 1160,
    intro: ['Je viens de loin pour goûter le cassoulet de Merguez. Mais avant le dessert… un petit combat en apéritif ?'],
    lose: ['Délicieux ! Ce combat avait du goût.'], win: 'Encore un peu de sauce ?', after: 'Mon conseil : Merguez adore le type {b}Feu{/b}. Prends de l\'{b}Eau{/b}, de la {b}Roche{/b} ou du {b}Sol{/b} !' } },
  // ----- Castelmijot -----
  { id: 'mij1', name: 'Josette', title: 'Bouchère', look: C.vendeuse, at: [-372, 21.5, 0], villager: true, talk: n => chat(n, ['Bienvenue à Castelmijot ! Ici, on mange d\'abord, on parle ensuite.', 'Nos saucisses sèchent au vent de la montagne. Et nos fromages, à l\'ombre de l\'Arène. C\'est la recette du bonheur !']) },
  { id: 'mij2', name: 'Papy Cassou', title: 'Ancien', look: C.vieux, at: [-340, 10, -0.6], villager: true, talk: n => chat(n, ['Merguez ? Je l\'ai connu tout petit. Il cuisinait déjà des cassoulets pour ses Pokémon.', 'Les dresseurs viennent de toute la région pour l\'affronter. Ils repartent souvent battus… mais toujours rassasiés !']) },
  { id: 'mij4', name: 'Germaine', title: 'Épicière', look: C.vendeur, at: [-352, 21.5, 0], villager: true, talk: async n => { await talk(n, ['Balls, Potions, et haricots blancs du terroir ! Les haricots, c\'est pour Merguez, mais le reste est à vendre.']); X.openShop({ role: 'balls', name: 'Germaine', title: 'Épicerie du marché', icon: '🧺', line: 'Tout est frais, même les Hyper Balls !' }); } },
  { id: 'rev5', name: 'Gérald', title: 'Revendeur', look: C.revendeur, at: [-344, 21.5, 0], talk: talkRevendeur },
  { id: 'flic4', name: 'Dieter', title: 'Ex-sbire Pflicht', look: C.pflicht, at: [-316, 24, -0.6], talk: async n => { await talk(n, ['Psst ! Ich bin… euh, JE SUIS un ancien sbire. J\'ai quitté l\'uniforme. Enfin, presque : il est très confortable.', 'Maintenant je vends des Balls et des Potions. Tout est légal ! J\'ai même un ticket de caisse. Quelque part.']); X.openShop({ role: 'balls', name: 'Dieter', title: 'Ex-sbire · marchand ambulant', icon: '🟣', line: 'Prix d\'ami ! Enfin… prix normal.' }); } },
  { id: 'joelle4', name: 'Infirmière Iluna', look: C.joelle2, room: 'centre4', at: [0, -8.6, 0], talk: talkJoelle },
  { id: 'capa4', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre4', at: [-5, -8.6, 0], talk: talkCapa },
  // ----- Arène de Castelmijot : la boucherie de Merguez -----
  { id: 'guide4', name: 'Guide de l\'Arène', look: C.guide, room: 'arene4', at: [7, 31, -0.7], talk: n => talk(n, F().badge4 ? ['Le Badge Cassoulet ! Tu sens encore un peu la saucisse grillée, c\'est normal.'] : ['Bienvenue dans l\'Arène n° 4 ! Ici, ça sent bon les haricots blancs et la saucisse grillée.', 'Le Champion s\'appelle {b}Merguez{/b}. C\'est un boucher passionné qui ne pense qu\'à une seule chose : la bonne bouffe… et surtout le {b}cassoulet{/b} !', 'Pour aller le voir, il faut d\'abord réussir la recette : mets les ingrédients dans la marmite, dans le bon ordre. La recette est sur la plaque.', 'Ses Pokémon sont de type {b}Feu{/b} et {b}Normal{/b}. L\'{b}Eau{/b}, la {b}Roche{/b} et le {b}Sol{/b} te seront précieux !']) },
  { id: 'appr1', name: 'Firmin', title: 'Apprenti boucher', look: C.apprenti, room: 'arene4', at: [-7, 16, 0.9], trainer: { team: [{ dex: 324, level: 27 }, { dex: 264, level: 27 }], prize: 1080,
    intro: ['Halte ! On n\'entre pas en cuisine sans tablier !', 'Bon, tu n\'en as pas. Alors on règle ça au combat !'], lose: ['J\'ai fait brûler les oignons…'], win: 'Service !', after: 'Le Chef dit qu\'un combat, c\'est comme une sauce : faut pas le brusquer.' } },
  { id: 'appr2', name: 'Margaux', title: 'Apprentie bouchère', look: C.apprentie, room: 'arene4', at: [8, 4, -0.9], trainer: { team: [{ dex: 241, level: 28 }, { dex: 77, level: 28 }], prize: 1120,
    intro: ['Je découpe, je grille, je combats ! Dans cet ordre-là, normalement.', 'Allez, à la broche !'], lose: ['Trop cuit… c\'est moi qui suis trop cuite.'], win: 'Grillé à point !', after: 'Merguez garde son meilleur Pokémon pour la fin. Il dit que c\'est le « plat de résistance ».' } },
  { id: 'appr3', name: 'Basile', title: 'Apprenti boucher', look: C.apprenti, room: 'arene4', at: [-8, -6, 0.9], trainer: { team: [{ dex: 508, level: 28 }, { dex: 58, level: 29 }], prize: 1160,
    intro: ['Dernier apprenti avant le Chef ! Il paraît que je fais les meilleures saucisses de Toulouse… de l\'Arène.', 'Montre-moi si tu as de l\'appétit !'], lose: ['Pfff… Le Chef va me faire éplucher les haricots toute la semaine.'], win: 'Au suivant !', after: 'Va voir le Chef. Et dis-lui que la saucisse, c\'est moi qui l\'ai faite.' } },
  { id: 'merguez', name: 'Merguez', title: 'Champion', look: C.merguez, room: 'arene4', at: [0, -16, 0], leader: true,
    badge: { id: 'cassoulet', name: 'Badge Cassoulet', flag: 'badge4', n: 4, reward: { hyperball: 3 },
      lines: ['Tiens, tu as largement mérité le {b}Badge Cassoulet{/b} ! Et repasse quand tu veux, la marmite reste toujours au chaud.', 'Et prends aussi ça : la {b}CT Lance-Flammes{/b} ! Un feu bien maîtrisé, comme pour une bonne cuisson. Et 3 {b}Hyper Balls{/b} pour la route.'],
      after: n => giveCT(n) },
    trainer: { team: [{ dex: 446, level: 29 }, { dex: 323, level: 30 }, { dex: 143, level: 33, ace: true, types: ['Normal', 'Feu'], tint: '#ffbe8a', moves: ['body-slam', 'heat-wave', 'crunch', 'yawn'] }], prize: 6600, aura: '#ff5a1f',
      intro: ['Ah ! Enfin un client ! Dis-moi petit, t\'as mangé avant de venir ? Parce qu\'on ne combat pas le ventre vide chez moi !', 'Moi c\'est {b}Merguez{/b}, boucher de père en fils et 4e Champion de PokeWiWi !',
        'Tu vois, un bon combat Pokémon, c\'est exactement comme un vrai cassoulet : il faut de bons ingrédients, un feu bien maîtrisé, et surtout, il faut laisser mijoter !', 'Allez, passe à table, je vais te servir mon plat du jour !'],
      aceLine: ['Oh là là, ça chauffe dans la marmite !', 'Attention, je rajoute la saucisse de Toulouse… À toi de jouer !'],
      lose: ['Nom d\'un haricot ! Tu m\'as grillé sur place ! Quelle cuisson parfaite…', 'J\'ai rarement vu un dresseur avec autant d\'appétit pour la victoire !'],
      win: 'Ça, c\'est ce que j\'appelle un plat bien servi !',
      after: n => afterMerguez(n) } },
  // revendeurs de Pokémon (un par ville)
  { id: 'rev1', name: 'Gaston', title: 'Revendeur', look: C.revendeur, at: [20.2, 211, 0], talk: talkRevendeur },
  { id: 'rev2', name: 'Gaspard', title: 'Revendeur', look: C.revendeur, at: [28.2, -161, 0], talk: talkRevendeur },
  { id: 'rev3', name: 'Gustave', title: 'Revendeur', look: C.revendeur, at: [32.2, -699, 0], talk: talkRevendeur },
  // ----- Route 2 : la Team Pflicht et les dresseurs -----
  { id: 'heidi', name: 'Heidi', title: 'Sbire Pflicht', look: C.pflichtF, at: [52, -374, 0.5], trainer: { team: [{ dex: 41, level: 10 }, { dex: 88, level: 11 }], prize: 440,
    intro: ['Achtung ! Bodo et Kurt viennent de passer en courant : ils disent qu\'un dresseur a forcé la barrière du chantier… C\'est toi ?!', 'En plus, tu marches sur la pelouse réglementaire de la Team Pflicht ! Amende de 50 Pokédollars… ou un combat. Article Phasenfeld-12 !'],
    lose: ['Mein Gott… Tu es plus rapide qu\'un train allemand. Et nos trains sont TOUJOURS à l\'heure !', '… Presque toujours.'], win: 'Pünktlich und präzis ! Ponctuelle et précise !', after: 'Phasenfeld… Phasen… feld… J\'adore ce mot. Ça sonne comme un éternuement très organisé.' } },
  { id: 'bruno', name: 'Bruno', title: 'Randonneur', look: C.randonneur, at: [92, -412, -0.7], trainer: { team: [{ dex: 74, level: 10 }, { dex: 32, level: 11 }], prize: 400,
    intro: ['Tu as vu ces types en violet ? Ils ont mis des panneaux « Verboten » sur MES rochers !', 'Je suis tellement énervé que je vais me battre contre… toi. Désolé, tu passais par là.'],
    lose: ['Bon… Je vais aller crier sur un rocher. Ça me calme.'], win: 'Ha ! La randonnée, ça forge les mollets ET les Pokémon !', after: 'Si tu croises la Team Pflicht, dis-leur que mes rochers ne remplissent PAS de formulaires.' } },
  { id: 'coralie', name: 'Coralie', title: 'Pêcheuse', look: C.pecheuse, at: [70, -455, 0.9], trainer: { team: [{ dex: 129, level: 8 }, { dex: 129, level: 8 }, { dex: 54, level: 12 }], prize: 380,
    intro: ['Chut ! Tu fais fuir les poissons ! … Ah, c\'était déjà fait. Bon, combat ?'], lose: ['Mes Magicarpe ont fait de leur mieux. C\'est-à-dire : des éclaboussures.'], win: 'Ça mord ! Enfin… ça gagne !', after: 'Un jour je pêcherai un Léviator. En attendant, je pêche des bottes. J\'en ai 14.' } },
  { id: 'helga', name: 'Helga', title: 'Kommandantin', look: C.helga, at: [85, -472, 0], onWin: pflichtB, trainer: { team: [{ dex: 23, level: 12 }, { dex: 37, level: 13 }, { dex: 109, level: 14 }], prize: 1200,
    intro: ['So, so, so… Le petit dresseur qui dérange nos travaux. Bodo, Kurt, Heidi : trois rapports d\'incident en une seule matinée ! Je suis la {b}Kommandantin Helga{/b}, de la Team Pflicht !', 'Notre plan est simple, efficace et parfaitement organisé : le {b}Phasenfeld{/b} !', 'Un champ d\'énergie qui rendra tous les Pokémon de la région… OBÉISSANTS. ET. PONCTUELS.', 'Plus de Ronflex qui dorment au milieu de la route ! Plus de Psykokwak qui oublient pourquoi ils sont venus ! Das ist Pflicht !', 'Mes Pokémon Poison et Feu vont te brûler… ET t\'intoxiquer. Schnell, schnell !'],
    lose: ['Unmöglich ! Impossible ! Mon planning était parfait, au quart de seconde près !'], win: 'Pünktlichkeit ! La ponctualité gagne toujours !', after: 'Je dois remplir le rapport de ma défaite. Formulaire D-404. Il fait douze pages. Recto verso.' } },
  // ----- Port-Brume -----
  { id: 'dieter', name: 'Dieter', title: 'Sbire Pflicht', look: C.pflicht, at: [55, -715.5, 0.25], partnerOf: 'klaus', talk: n => talkPartner(n),
    afterLines: ['Tu sais pourquoi le Phasenfeld est violet ? Parce que… non, je n\'ai pas de chute. Pflicht.'], },
  { id: 'klaus', name: 'Klaus', title: 'Kommandant', look: C.klaus, at: [62, -718, 0], duo: 'dieter', onWin: pflichtC, trainer: { team: [{ dex: 434, level: 16 }, { dex: 240, level: 17 }, { dex: 109, level: 18 }], prize: 2000,
    scene: [['a', 'Willkommen à Port-Brume, petit dresseur ! Je suis le {b}Kommandant Klaus{/b}, bras droit du Direktor.'],
      ['b', 'Kommandant ! C\'est lui ! Le dresseur du formulaire D-404 de la Kommandantin Helga ! Celui qui a battu Bodo, Kurt, Heidi… ET Helga !'],
      ['a', 'Ruhe, Dieter ! … Derrière moi : le {b}Phasenfeld-Generator 3000{/b} ! Précision allemande, notice de 400 pages, garantie deux ans.'],
      ['b', 'Phase… Phasenfeld ! Ha ! Jeu de mots allemand ! … (Silence.) Personne ne rit jamais à mes blagues.'],
      ['a', 'À 15 h 00 précises, tous les Pokémon de Lumibrise obéiront au règlement. Même le champion Toji est coincé dans son Arène : on a posé le Generator devant la porte. Très efficace. Très Pflicht.'],
      ['b', 'Je m\'occupe de lui, Kommandant ? Mon Abo et mon Goupix sont… motivés. Enfin, réveillés.'],
      ['a', 'Nein. Celui-là, c\'est pour moi. Toi, tu tiens la notice. Dann… KAMPF ! Combat !']],
    loseScene: [['b', 'Kommandant… le Generator fait un drôle de bruit. Ça, ce n\'est pas dans la notice.']],
    lose: ['NEIN ! Mein Moufouette ! Mein Magby ! Mein… PLANNING !'], win: 'Ordnung ! Discipline ! Phasenfeld !', after: ['Ich bin… très fatigué. Et mon casque est tout cabossé.', 'Mes hommes sont des idiots qui crient « Flishtin fazen fuchte » à tort et à travers… Mais ils ont du cœur.', 'Et surtout, personne d\'autre n\'a voulu signer le contrat.'] } },
  { id: 'direktor', name: 'Gustav von Pflicht', title: 'Direktor', look: C.direktor, at: [74, -726, -0.5], talk: n => talk(n, ['…']), when: () => false },
  { id: 'joelle2', name: 'Infirmière Iluna', look: C.joelle2, room: 'centre2', at: [0, -8.6, 0], talk: talkJoelle },
  { id: 'capa2', name: 'Mémoria', title: 'Maîtresse des Capacités', look: C.capa, room: 'centre2', at: [-5, -8.6, 0], talk: talkCapa },
  { id: 'vendeur2', name: 'Mireille', title: 'Vendeuse', look: C.vendeuse, room: 'boutique2', at: [5.6, -7.4, 0], talk: talkVendeuse },
  { id: 'soin2', name: 'Fernand', title: 'Pharmacien', look: C.vendeur, room: 'boutique2', at: [10.4, -7.4, 0], talk: talkSoins },
  { id: 'loup', name: 'Yves', title: 'Vieux loup de mer', look: C.loup, at: [61, -858, Math.PI], talk: talkLoup },
  { id: 'guide2', name: 'Guide de l\'Arène', look: C.guide, room: 'arene2', at: [7, 31, -0.7], talk: talkGuide2 },
  { id: 'loic', name: 'Loïc', title: 'Nageur', look: C.nageur, room: 'arene2', at: [-7, 16, 0.9], trainer: { team: [{ dex: 60, level: 15 }, { dex: 118, level: 15 }], prize: 600,
    intro: ['Bienvenue dans l\'Arène la plus humide de la région ! Attention, ça glisse.', 'Mes Pokémon nagent plus vite que toi. Moi aussi, d\'ailleurs. Combat !'], lose: ['Plouf. C\'est le bruit de ma défaite.'], win: 'Tu as bu la tasse !', after: 'Toji utilise des attaques Eau. Pense aux Pokémon Plante… ou Électrik !' } },
  { id: 'yann', name: 'Yann', title: 'Marin', look: C.marin, room: 'arene2', at: [8, -4, -0.9], trainer: { team: [{ dex: 72, level: 16 }, { dex: 98, level: 16 }], prize: 640,
    intro: ['Moussaillon ! Pour voir le champion Toji, il faut d\'abord passer le Cap Yann !', 'C\'est moi, le Cap Yann. À l\'abordage !'], lose: ['Mon navire coule… façon de parler. Je n\'ai pas de navire.'], win: 'Hissez haut !', after: 'Un jour, tu auras ton propre bateau. Et ce jour-là, pense à moi. Ou pas.' } },
  { id: 'maelle', name: 'Toji', title: 'Champion', look: C.maelle, room: 'arene2', at: [0, -16, 0], leader: true,
    badge: { id: 'ressac', name: 'Badge Torrent', flag: 'badge2', n: 2, reward: { superball: 5 },
      lines: ['Tiens, voici le {b}Badge Torrent{/b}. Et 5 {b}Super Balls{/b} : elles flottent, en plus.', 'Tu as su naviguer à travers mes meilleures stratégies. Moi, je vais devoir naviguer jusqu\'au vétérinaire parce que— OWEN, DESCENDS !! C\'EST PAS UN ARBRE À CHAT, C\'EST UN LÉVIATOR !', '(Il se racle la gorge.) La Team Pflicht a été vue à l\'ouest, vers la {b}grotte du Mont-Éclair{/b}, par la Route 3. Le garde-côte te laissera passer maintenant.'] },
    trainer: { team: [{ dex: 54, level: 16 }, { dex: 120, level: 17 }, { dex: 55, level: 20, ace: true, moves: ['aqua-tail', 'water-pulse', 'brine', 'rain-dance'] }], prize: 3200, aura: '#5ac8ff',
      intro: ['(Les bras croisés, le regard tourné vers l\'horizon.) L\'eau est calme… L\'eau est fluide… Un véritable maître de l\'élément Eau doit garder un sang-froid absolu en toute circonstance—',
        '(Il tourne brusquement la tête vers le haut d\'un perchoir, paniqué.) OWEN, DESCENDS !! Non, ne mets pas ta patte dans l\'aquarium des Poissirène ! C\'est pas un buffet à volonté !',
        '(Il se racle la gorge et reprend sa pose sérieuse.) Hum. Pardon. Je disais donc : ma maîtrise des flots est aussi profonde que l\'océan. Mon chat Owen est témoin de ma discipline. D\'ailleurs, il m\'aide à me concentrer— OWEN, DESCENDS !! Arrête de griffer le drapeau de l\'Arène !',
        '(Il soupire.) Bon, oublie le discours philosophique. Viens te battre avant qu\'il ne fasse tomber un projecteur dans le bassin !'],
      aceLine: ['Impressionnant ! Tu mets mes Pokémon sous pression ! Attends deux secondes— OWEN, DESCENDS !! Ne marche pas sur le bouton des vagues artificielles !', '(Splash !) Trop tard… Bon, bah on continue sous la pluie ! Akwakwak, montre-leur la vraie maîtrise des flots !'],
      lose: ['Quelle défaite… Comme une vague qui se brise sur la falaise. Mais je l\'accepte avec honneur et sérénité.'],
      win: 'La marée t\'a emporté ! Reviens quand tu sauras nager ! … OWEN, DESCENDS !!',
      after: ['Owen a enfin accepté de descendre. Il est sur ma tête. C\'est un début.'] } },
];

/* habitants posés dans le décor, chacun avec son Pokémon (pose : 'sit' = assis, dy : décalage vertical) */
const T = lines => n => chat(n, lines);   // habitants : ils se souviennent de toi (voir chat)
const VILLAGERS = [
  // Bourg-Pépère
  { id: 'jules', name: 'Papy Jules', title: 'Jardinier', look: { model: 'man', colors: { Shirt: '#5a8a3a', Pants: '#6b4a2e', Hair: '#e8e8e8' } }, at: [-30.6, 177.6, -Math.PI / 2],
    talk: T(['Mes citrouilles ont gagné le concours du village trois ans de suite.', 'Le secret ? Bulbizarre leur chante des berceuses. Faux, mais avec beaucoup de cœur.']) },
  { id: 'clemence', name: 'Clémence', look: { model: 'woman2', colors: {} }, at: [-44.8, 222.9, 2.7], pose: 'sit', seat: 'coussin', sitStyle: 'detendu',
    talk: T(['Pique-nique ! Tu veux une part de gâteau ?', '… Ah, Pikachu l\'a déjà mangée. Enfin, il dit que non. Mais il a de la crème sur les joues.']) },
  { id: 'lucie', name: 'Mamie Lucie', look: { model: 'dress', vr: 'basef', colors: { Dress: '#7a9ad6', Hair: '#b4b0c2' } }, at: [8.5, 282.45, -Math.PI / 2], pose: 'sit',
    talk: T(['Cette statue de Mew était déjà là quand j\'étais petite. Et elle souriait déjà comme ça.', 'Mon Miaouss pense qu\'elle cache un trésor. Il gratte le socle toutes les nuits.']) },
  { id: 'roger', name: 'Papy Roger', look: { model: 'man', colors: { Shirt: '#8a6a4a', Pants: '#4a4036', Hair: '#d8d8d8' } }, at: [8.5, 283.6, -Math.PI / 2], pose: 'sit',
    talk: T(['Lucie et moi, on vient sur ce banc tous les jours depuis cinquante ans.', 'Le banc a été changé trois fois. Nous, jamais.']) },
  { id: 'ginette', name: 'Ginette', look: { model: 'dress', colors: { Dress: '#5a9a6a', Hair: '#a8744a' } }, at: [-22, 222, Math.PI / 2],
    talk: T(['Je sais tout ce qui se passe à Bourg-Pépère. Tout !', 'Par exemple, toi, tu viens de me parler. Tu vois ? Je le savais.']) },
  { id: 'huguette', name: 'Huguette', look: { model: 'woman2', colors: { Hair: '#6b3f26' } }, at: [-19.6, 222.6, -Math.PI / 2],
    talk: T(['Ginette et moi, on ne fait pas de commérages. On… échange des informations.', 'D\'ailleurs, il paraît que ta maman a préparé un gâteau.']) },
  // Galetville
  { id: 'fernand', name: 'Fernand', title: 'Cafetier', look: { model: 'worker', colors: { Worker_Vest: '#ffffff', Worker_Yellow: '#3a2a1a' } }, at: [-55.4, -194, Math.PI / 2],
    talk: T(['Bienvenue au Café du Roc ! Spécialité : le croissant « Racaillou ».', 'Il est croustillant dehors, tendre dedans. Comme un Racaillou. Enfin… non. Pas du tout comme un Racaillou.']) },
  { id: 'odette', name: 'Odette', look: { model: 'dress', colors: { Dress: '#c96f3a', Hair: '#8a5a3a' } }, at: [-43.7, -198, -Math.PI / 2], pose: 'sit',
    talk: T(['Je viens ici tous les matins depuis 1987. Fernand ne m\'a JAMAIS fait payer.', '… Je crois qu\'il a oublié. Ne lui dis rien.']) },
  { id: 'prune', name: 'Madame Prune', title: 'Marchande', look: { model: 'woman1', colors: { White: '#3ecf8e', Orange: '#ffffff', Hair_Blond: '#6b3f26' } }, at: [36, -198.4, 0],
    talk: T(['Pommes, oranges, ananas ! Tout est cueilli du matin !', 'Goupix surveille les fruits. Il en a mangé que deux. Trois. Bon, une douzaine.']) },
  { id: 'petrin', name: 'Monsieur Pétrin', title: 'Boulanger', look: { model: 'man', colors: { Shirt: '#ffffff', Pants: '#e8d8b8', Hair: '#3a2a1a' } }, at: [59, -198.4, 0],
    talk: T(['Mes baguettes sont si croustillantes qu\'un Onix s\'est cassé une dent dessus.', 'Bon, c\'était peut-être une vraie pierre. Les deux se ressemblent beaucoup, ici.']) },
  { id: 'kevin', name: 'Kévin', title: 'Karatéka', look: { model: 'adventurer', colors: { Green: '#ffffff', LightGreen: '#f4f4f4', Brown: '#1a1a1a', Brown2: '#1a1a1a' } }, at: [77, -164, -0.6],
    talk: T(['HAA ! Je m\'entraîne pour battre Max un jour.', 'Tygnon frappe plus vite que moi. Je suis un peu jaloux. Mais je ne lui dis pas, il est susceptible.']) },
  { id: 'silex', name: 'Dr Silex', title: 'Géologue', look: { model: 'casual', colors: { LightBrown: '#c9a04a', LightBlue: '#5a4a3a', Hair: '#9a9a9a' } }, at: [-75, -153, -Math.PI / 2],
    talk: T(['J\'étudie les cailloux de Galetville. J\'en ai catalogué 4 812.', 'Le n° 48, c\'est un Racaillou. Je l\'ai catalogué deux fois. Il n\'a pas apprécié.']) },
  { id: 'rosine', name: 'Rosine', title: 'Fleuriste', look: { model: 'woman3', colors: { Shirt: '#ff8fc8' } }, at: [57.6, -134.4, -Math.PI / 2],
    talk: T(['Des fleurs pour ta maman ? Pour ton Pokémon ? Pour toi-même ? On ne juge pas, ici.', 'Mystherbe s\'est encore planté dans un pot. Deux clients ont voulu l\'acheter ce matin.']) },
  // Port-Brume
  { id: 'marius', name: 'Marius', title: 'Poissonnier', look: { model: 'worker', colors: { Worker_Vest: '#1d4f7a', Worker_Yellow: '#ffffff' } }, at: [13.4, -728, Math.PI / 2],
    talk: T(['Poisson frais ! Pêché ce matin ! Ou hier. Ou la semaine dernière, je ne sais plus.', 'Pas de Magicarpe à la vente, rassure-toi. Personne n\'en veut, même pas les Magicarpe.']) },
  { id: 'gaelle', name: 'Gaëlle', title: 'Crêpière', look: { model: 'woman1', colors: { White: '#ffffff', Orange: '#2a75bb', Hair_Blond: '#a8482a' } }, at: [116.4, -736, -Math.PI / 2],
    talk: T(['Crêpe au sucre, au caramel, au sel de mer… ou au Phasenfeld, pour les sbires de la Team Pflicht.', 'Celle-là, je la fais brûler exprès.']) },
  { id: 'fanch', name: 'Fañch', title: 'Marin', look: { model: 'man', colors: { Shirt: '#2a4a7a', Pants: '#f2efe8', Hair: '#a8744a' } }, at: [18.6, -790.4, -2.2],
    talk: T(['Ma barque a un petit trou. Je dis « petit »… on voit les Magicarpe à travers.', 'Ramoloss pêche à côté de moi. Il a autant de résultats que moi, mais il est plus détendu.']) },
  { id: 'gino', name: 'Gino', title: 'Glacier', look: { model: 'casual', colors: { LightBrown: '#ff8fc8', LightBlue: '#ffffff', Hair: '#2b1d14' } }, at: [14, 0, 0], bx: 14, beach: 0.0, beachDz: 0.6,
    talk: T(['Glaces ! Fraise, vanille, Fraise-Bulbizarre !', 'Non, il n\'y a pas de Bulbizarre dedans. Juste beaucoup d\'amour. Et un peu de menthe.']) },
  { id: 'sandra', name: 'Sandra', look: { model: 'woman2', colors: {} }, at: [9.7, 0, Math.PI], bx: 8, beach: 0.5, beachDz: 0.4, pose: 'sit', seat: 'pouf', sitStyle: 'detendu',
    talk: T(['Ahhh… le soleil, les vagues, le bruit des Goélise qui volent des sandwichs…', 'Psykokwak a oublié sa crème solaire. Il est un peu rouge. Enfin, plus jaune que d\'habitude.']) },
  { id: 'marco', name: 'Marco', title: 'Maître-nageur', look: { model: 'casual', colors: { LightBrown: '#e3350d', LightBlue: '#ffd84a', Hair: '#f0c878' } }, at: [32.6, 0, Math.PI], beach: 0.22,
    talk: T(['Baignade surveillée ! Enfin, surveillée par moi ET par Lokhlass, au large.', 'Lui, il nage mieux que moi. Mais il n\'a pas de sifflet. Ça compte.']) },
  { id: 'kelly', name: 'Kelly', title: 'Surfeuse', look: { model: 'adventurer2', colors: { LightGreen: '#2a9bd6', Green: '#ffd84a' } }, at: [38.6, 0, Math.PI], beach: 0.24,
    talk: T(['Tu as vu ce Pikachu qui surfe là-bas ? Il est meilleur que moi.', 'Il ne tombe jamais. Il dit que c\'est grâce à ses oreilles. C\'est un aileron naturel.']) },
  { id: 'psyk2', name: 'Paulo', look: { model: 'hoodie', colors: { Purple: '#3ecf8e', LightBlue: '#2e3a52', Hair: '#f0c878' } }, at: [-12.4, 0, Math.PI + 0.3], beach: 0.5,
    talk: T(['J\'ai voulu attraper un Krabby sur le rocher.', 'C\'est lui qui m\'a attrapé. Par le nez.']) },
  { id: 'loic', name: 'Loïc', title: 'Pêcheur', look: { model: 'worker', colors: { Worker_Vest: '#d8a020', Worker_Yellow: '#2a4a7a' } }, at: [40, -705, Math.PI / 2],
    talk: T(['Hier, j\'ai vu un Lokhlass grand comme le phare.', 'Rozenn dit que je raconte des histoires. Elle a raison, mais celle-là est presque vraie.']) },
  { id: 'rozenn', name: 'Rozenn', title: 'Marin', look: { model: 'woman1', colors: { White: '#2a4a7a', Orange: '#f2efe8', Hair_Blond: '#a8482a' } }, at: [42.5, -705.6, -Math.PI / 2],
    talk: T(['Je sens le vent tourner. Demain, grosse houle.', 'Ou alors c\'est Ramoloss qui baille. Avec lui, on ne sait jamais.']) },
  // Mont-Éclair
  { id: 'gaston', name: 'Gaston', title: 'Technicien', look: { model: 'worker', colors: { Worker_Vest: '#ff9a1a', Worker_Yellow: '#1a1a22' } }, at: [-278, -382, Math.PI / 2],
    talk: T(['Je répare le téléphérique. Enfin, je lui parle gentiment. Ça marche une fois sur deux.']) },
  { id: 'lina', name: 'Lina', title: 'Technicienne', look: { model: 'woman3', colors: { Shirt: '#ffd000', Pants: '#2a2a38', Hair: '#1a1a22' } }, at: [-275.6, -381.4, -Math.PI / 2],
    talk: T(['Pikachu m\'aide à tester les câbles. Il les mord. S\'il ne se passe rien, c\'est que le câble est coupé.']) },
  { id: 'volta', name: 'Ingénieure Volta', look: { model: 'worker', colors: { Worker_Vest: '#ffd000', Worker_Yellow: '#1a1a22' } }, at: [-353.2, -405.4, -Math.PI / 2],
    talk: T(['Ce poste électrique alimente toute la ville. Et les Voltorbe adorent faire la sieste à côté.', 'Petit conseil : ne confonds jamais un Voltorbe et une Poké Ball. On a perdu un stagiaire comme ça. Il va bien. Il a juste les cheveux en pétard.']) },
  { id: 'lea', name: 'Léa', title: 'Écolière', look: { model: 'woman1', colors: { White: '#ffd000', Orange: '#2a2a38', Hair_Blond: '#1a1a22' } }, scale: 0.8, at: [-278.4, -358.2, Math.PI],
    talk: T(['Magnéti recharge mon téléphone en échange de câlins.', 'Enfin, il ne demande rien. C\'est moi qui insiste.']) },
  { id: 'watt', name: 'Watt', title: 'Barista', look: { model: 'hoodie', colors: { Purple: '#ffd000', LightBlue: '#1a1a22', Hair: '#1a1a22' } }, at: [-267.6, -418, -Math.PI / 2],
    talk: T(['Bienvenue au Café Volt ! Notre expresso te réveille pour trois jours.', 'Élekid fait tourner la machine. Le jour où il fait grève, toute la ville dort.']) },
  { id: 'papyvolt', name: 'Papy Ampère', look: { model: 'man', colors: { Shirt: '#5c6b78', Pants: '#2a2a38', Hair: '#ffffff' } }, at: [-322, -388.6, Math.PI], pose: 'sit',
    talk: T(['Mon Wattouat produit assez d\'électricité statique pour faire griller du pain.', 'Le problème, c\'est que le pain colle partout ensuite.']) },
];
for (const v of VILLAGERS) v.villager = true;
NPC_DEFS.push(...VILLAGERS);
// Séraphine, la messagère des Îles Célestes : elle attend au milieu de Bourg-Pépère une fois la Ligue vaincue
NPC_DEFS.push({ id: 'seraphine', name: 'Séraphine', title: 'Messagère', look: { model: 'casual', vr: 'shino', colors: { LightBrown: '#1f2a44', LightBlue: '#1f5a48', Hair: '#f0d890' } }, at: [2.6, 226, 0], talk: talkSeraphine, when: f => !!f.ligue });


/* ---------- conversations entre habitants (petites bulles qu'on entend en passant, voir pnj-vie.js) ----------
   ids : les habitants (le 1er parle quand la ligne commence par 0) ; far : ils se parlent de loin (deux étals du marché) */
const CONVOS = [
  { ids: ['odette', 'fernand'], lines: [
    [[0, 'Fernand, ton croissant est encore plus dur qu’hier.'], [1, 'C’est la spécialité, Odette. Il tient au corps.']],
    [[1, 'Je vous remets un petit café, Odette ?'], [0, 'Comme d’habitude, mon petit Fernand.'], [1, '… Et toujours sans payer, j’imagine ?'], [0, 'Pardon ? Je n’entends plus très bien.']],
    [[0, 'Tu as vu passer Max ce matin ?'], [1, 'Il a commandé douze croissants. Il dit que c’est de l’entraînement.']],
  ] },
  { ids: ['prune', 'petrin'], far: true, face: false, lines: [
    [[0, 'Pétrin ! Ta baguette contre trois pommes ?'], [1, 'Marché conclu, Prune ! Mais pas celles que Goupix a goûtées !']],
    [[1, 'Prune ! Ton Goupix rôde encore autour de mes croissants !'], [0, 'Il a juste faim ! … Il a toujours faim.']],
    [[0, 'Belle journée pour le marché, hein, Pétrin ?'], [1, 'Belle journée pour tout, Prune !']],
  ] },
  { ids: ['kelly', 'marco'], lines: [
    [[0, 'Marco, tu viens surfer ?'], [1, 'Je surveille la baignade.'], [0, 'Tu ne sais pas surfer, avoue.'], [1, '… Je surveille la baignade.']],
    [[1, 'Kelly ! Pas trop loin, les vagues sont grosses aujourd’hui !'], [0, 'C’est tout l’intérêt, Marco !']],
  ] },
  { ids: ['sandra', 'gino'], lines: [
    [[0, 'Gino, une glace à la fraise, s’il te plaît !'], [1, 'Tout de suite ! Avec ou sans Psykokwak dessus ?'], [0, '… Sans, merci.']],
    [[1, 'Sandra, tu prends des coups de soleil !'], [0, 'Non non. C’est mon teint naturel. Rouge homard.']],
  ] },
  { ids: ['lucie', 'roger'], lines: [
    [[1, 'Lucie, tu crois qu’elle bouge, cette statue de Mew ?'], [0, 'Seulement quand on ne la regarde pas, Roger.'], [1, '… Je ne vais plus dormir.']],
    [[0, 'Tu te souviens de notre premier Pokémon ?'], [1, 'Un Chétiflor. Il nous a suivis jusqu’à la mairie.'], [0, 'Et il est resté pour le gâteau.']],
    [[1, 'Il fait bon sur ce banc.'], [0, 'Ça fait cinquante ans que tu dis ça.'], [1, 'Et ça fait cinquante ans que c’est vrai.']],
  ] },
  { ids: ['ginette', 'huguette'], lines: [
    [[0, 'Tu as vu ? {nom} part à l’aventure !'], [1, 'Avec un Pokémon tout neuf ! Ça me rappelle ma jeunesse.'], [0, 'Ta jeunesse ? Tu avais un Racaillou apprivoisé.'], [1, 'Il était très affectueux. Pour un caillou.']],
    [[1, 'Le Roucool de Jules a encore chanté toute la nuit.'], [0, 'Ce n’est pas Roucool. C’est Jules.'], [1, '… Ah. Ça explique les fausses notes.']],
    [[0, 'Il paraît que le Professeur a reçu un colis tout gluant.'], [1, 'Encore un Tadmorv ? Il les collectionne, ma parole !']],
  ] },
  { ids: ['loic', 'rozenn'], lines: [
    [[0, 'Tu as vu la taille du Lokhlass, ce matin ?'], [1, 'Grand comme le phare ! … Bon, comme la moitié du phare.'], [0, 'Chaque fois que tu la racontes, il grandit.']],
    [[1, 'Le vent tourne, Loïc. Ça sent la tempête.'], [0, 'Ça sent surtout le poisson de Marius.']],
    [[0, 'Ramoloss a encore pêché plus que moi.'], [1, 'Il ne fait rien, pourtant.'], [0, 'C’est peut-être ça, le secret.']],
  ] },
  { ids: ['gaston', 'lina'], lines: [
    [[0, 'Lina, tu as rebranché le générateur ?'], [1, 'Oui ! … Enfin, c’est Pikachu. Il a juste mordu le câble.']],
    [[1, 'Les Voltorbe dorment encore contre le poste électrique.'], [0, 'Ne les réveille surtout pas. La dernière fois, on a perdu un toit.']],
    [[0, 'Le téléphérique grince un peu, non ?'], [1, 'C’est pour l’ambiance, Gaston.'], [0, 'Je préférais l’ambiance sans grincement.']],
  ] },
  { ids: ['noe8', 'capucine8'], lines: [
    [[0, 'Capucine, regarde ! J’ai fait un vœu !'], [1, 'Encore ? C’est le combientième aujourd’hui ?'], [0, 'Le quarante-deuxième. Mais celui-là, c’est le bon.']],
    [[1, 'Tu as fait tes devoirs, Noé ?'], [0, 'J’ai fait le vœu de les avoir faits.'], [1, '… Ça ne marche pas comme ça.']],
  ] },
  { ids: ['basile8', 'margaux8'], lines: [
    [[0, 'Tu te souviens du spatioport ?'], [1, 'Le jour où tu as crié en ouvrant ta valise ?'], [0, 'J’ai… poussé un cri de joie.']],
    [[1, 'Mélofée a encore dormi dans ta valise.'], [0, 'C’est sa maison, maintenant. Je range mes chaussettes ailleurs.']],
  ] },
  { ids: ['ingrid', 'flic6'], lines: [
    [[1, 'Brrr… Ingrid, il fait toujours aussi froid, ici ?'], [0, 'Seulement l’hiver, Hans-Peter.'], [1, 'Et c’est quand, l’hiver ?'], [0, 'Toute l’année.']],
    [[0, 'Tu veux un chocolat chaud ?'], [1, 'Ja ! Danke ! … Euh, oui, merci !']],
  ] },
  { ids: ['sylve8', 'glacier8'], lines: [
    [[1, 'Une glace à la poussière d’étoile, Sylve ?'], [0, 'Seulement si elle ne fait pas pousser de fleurs dans ma bouche.'], [1, 'Ça n’arrive presque jamais.']],
  ] },
  { ids: ['mij1', 'mij2'], far: true, face: false, lines: [
    [[1, 'Josette ! Tu me gardes deux saucisses pour ce soir ?'], [0, 'Comme tous les soirs, Papy Cassou !']],
    [[0, 'Papy ! Merguez est passé, il cherchait sa toque !'], [1, 'Encore ? Ce garçon perdrait sa tête si elle n’était pas vissée.']],
  ] },
];
initVie({ ADV, P: () => X.cur(), pname: () => (X.cur() && X.cur().cfg.pseudo) || 'toi', CONVOS });

/* ---------- duos de sbires de la Team Pflicht (scènes à deux voix) ---------- */
const DUO_A = { model: 'worker', colors: { Worker_Vest: '#4a1f6e', Worker_Yellow: '#b6ff3a', Worker_Orange: '#8b2fd0' } };   // uniforme Pflicht, variante foncée
const talkPartner = async n => { const m = ADV.byId[n.partnerOf]; if (m && !P().adv.defeated.includes(m.id)) return runTrainer(m); await talk(n, n.afterLines); };
const goneDuo = id => () => !(X && X.cur() && X.cur().adv && X.cur().adv.defeated.includes(id));
const PFLICHT_DUOS = [
  // 1) Route 2 : l'embuscade ratée
  { id: 'bodo', name: 'Bodo', title: 'Sbire Pflicht', look: C.pflicht, at: [69, -331, 0], duo: 'kurt', onWin: pflichtA, when: f => !f.pflichtA && goneDuo('bodo')(),
    trainer: { battleName: 'Bodo & Kurt', battleTitle: 'Sbires Pflicht', team: [{ dex: 109, level: 8 }, { dex: 37, level: 9 }, { dex: 58, level: 10 }], prize: 520, lose: [], leave: true,
      win: 'Flishtin fazen fuchte ! On a gagné ! … On a gagné, hein ?',
      after: ['Le chantier est fermé. Circulez.'],
      scene: [['a', 'HALT ! Kontrolle ! Tu es sur le chantier officiel de la redoutable {b}Team Pflicht{/b} !'],
        ['b', '(Il regarde ses notes.) Euh… chef ? On n\'avait pas dit qu\'on se cachait derrière la barrière, pour l\'embuscade ? Là, on est en plein milieu du chemin.'],
        ['a', 'Tais-toi, tu casses l\'effet dramatique ! … Dresseur ! As-tu ton formulaire B-27 de passage, en trois exemplaires, tamponné par la mairie ?'],
        ['b', 'Il l\'a pas, chef. Personne l\'a. On l\'a inventé ce matin.'],
        ['a', '(Il prend une pose exagérée.) Écoute bien notre devise, car ce sera la dernière chose que tu entendras avant ta défaite : « Flishtin fazen fuchte ! »'],
        ['b', '(Très sérieux.) Flishtin fazen fuchte ! … Attends. Ça veut dire « on vole ses Pokémon » ou « j\'ai oublié mon sandwich au QG » ?'],
        ['a', 'Ça veut dire les deux, imbécile ! C\'est une langue nuancée ! Pflicht ist Pflicht : en garde !']],
      loseScene: [['a', 'Argh ! Nos calculs étaient pourtant parfaits !'], ['b', 'Normal, t\'as compté sur tes doigts avec des moufles…'],
        ['a', 'Bon… tu peux passer. De toute façon, ce n\'était pas un vrai chantier : c\'était une couverture. On mesurait le {b}Phasenfeld{/b} pour la Kommandantin Helga…'],
        ['b', 'Chef ! Tu viens de tout lui raconter !'],
        ['a', 'Ach, Mist ! Repli ! On file prévenir la Kommandantin, sur le pont ! Flishtin fazen fuchte !']] } },
  { id: 'kurt', name: 'Kurt', title: 'Sbire Pflicht', look: DUO_A, at: [74, -332.5, -0.3], partnerOf: 'bodo', when: f => !f.pflichtA && goneDuo('bodo')(), talk: talkPartner, afterLines: ['…'] },
  // 2) Grotte : le sabotage absurde
  { id: 'gerda', name: 'Gerda', title: 'Sbire Pflicht', look: C.pflichtF, room: 'grotte1', at: [11, -11, 0.3], duo: 'otto', when: goneDuo('gerda'),
    trainer: { battleName: 'Gerda & Otto', battleTitle: 'Sbires Pflicht', team: [{ dex: 23, level: 15 }, { dex: 77, level: 16 }, { dex: 88, level: 16 }], prize: 680, lose: [], leave: true,
      win: 'Le cristal est à nous ! Flishtin fazen fuchte !',
      scene: [['a', 'J\'ai trouvé un cristal géant ! Vite, passe-moi la pioche !'],
        ['b', 'Je peux pas, j\'ai les mains prises avec la notice de montage de la foreuse. Et en plus, il y a un gosse qui nous regarde.'],
        ['a', '(Elle se retourne brusquement.) Quoi ?! Un témoin ! Vite, code rouge ! FLISHTIN FAZEN FUCHTE !'],
        ['b', '(Il panique et fait tomber la notice.) FAZEN FUCHTE FLISHTIN !'],
        ['a', 'Non, pas à l\'envers ! Tu viens de dire que tu veux épouser un Racaillou !'],
        ['b', 'Ah mince ! Pardon ! (Il se racle la gorge et prend une grosse voix.) Hum… Flishtin fazen fuchte ! Là, c\'est bon, je lui ai dit qu\'on allait l\'écraser !']],
      loseScene: [['a', 'C\'est de ta faute ! T\'as prononcé le « fuchte » trop mou !'], ['b', 'Et toi, t\'as oublié ton Pokémon dans sa Poké Ball pendant trois tours ! Allez, repli stratégique : Flishtin fazen fuchte ! (Version « on court très vite ».)']] } },
  { id: 'otto', name: 'Otto', title: 'Sbire Pflicht', look: C.pflicht, room: 'grotte1', at: [14.5, -9.5, -0.4], partnerOf: 'gerda', when: goneDuo('gerda'), talk: talkPartner, afterLines: ['…'] },
  // 3) Route 3 : le contrôle d'identité
  { id: 'hans', name: 'Matricule 42', title: 'Sbire Pflicht', look: { ...C.pflicht, acc: 'moustache' }, at: [-102, -686.6, Math.PI / 2], duo: 'lotte',
    trainer: { battleName: 'Matricule 42 & Lotte', battleTitle: 'Sbires Pflicht', team: [{ dex: 109, level: 16 }, { dex: 240, level: 17 }, { dex: 23, level: 17 }], prize: 720, lose: [],
      win: 'Couverture intacte ! … Enfin, presque.',
      scene: [['a', '(Il porte une fausse moustache par-dessus son uniforme.) Circulez, citoyen. Ici, c\'est une zone… euh… très officielle. Rien à voir avec une organisation criminelle au nom imprononçable.'],
        ['b', '(Elle arrive en courant.) Hé, matricule 42 ! Le Kommandant a dit qu\'on devait passer à l\'action ! Flishtin fazen fuchte !'],
        ['a', '(Il lui donne un coup de coude.) Chut ! Je suis en couverture ! Dis-le discrètement !'],
        ['b', '(Elle chuchote très fort.) Fliiiishtin faaaazen fuuuuchte…'],
        ['a', '(Il se frappe le front.) Laisse tomber la discrétion. Dresseur, puisque tu as percé notre camouflage impénétrable, prépare-toi à goûter à la fureur de… Flishtin fazen fuchte !']],
      loseScene: [['a', 'Ma moustache s\'est décollée pendant le combat. Ma couverture est… compromise.'], ['b', '(Elle chuchote très fort.) Fliiiishtin… faaaazen… on rentre ?']],
      after: ['Je ne suis pas un sbire. Je suis un citoyen ordinaire avec une moustache ordinaire. Circulez.'] } },
  { id: 'lotte', name: 'Lotte', title: 'Sbire Pflicht', look: C.pflichtF, at: [-105.5, -683, Math.PI / 2 - 0.4], partnerOf: 'hans', talk: talkPartner, afterLines: ['(Elle chuchote très fort.) Fliiiishtin faaaazen fuuuuchte… Le chef dit que je dois m\'entraîner à être discrète.'] },
  // répliques isolées
  { id: 'touriste', name: 'Touriste louche', look: { model: 'man', colors: { Shirt: '#6b2fa0', Pants: '#2b1240', Hair: '#b6ff3a' } }, at: [-34.8, -193.25, -Math.PI / 2 + 0.2], pose: 'sit', sitStyle: 'detendu', villager: true, anon: true,
    talk: n => talk(n, ['J\'ai commandé un café en disant « Flishtin fazen fuchte ». Le serveur m\'a donné un verre d\'eau tiède.', 'On manque encore d\'influence dans cette région.']) },
];
NPC_DEFS.push(...PFLICHT_DUOS);
for (const [i, at] of [[1, [-20.5, 227, 0.6]], [2, [6, -138, 2.6]], [3, [100, -684, -1.2]], [4, [-306, -382, 0.4]]].map(([i, at]) => [i, at]))
  NPC_DEFS.push({ id: 'menthe' + i, name: 'Mélissa', title: 'Fan de menthe', mint: true, look: { model: 'woman1', colors: { White: '#3ecf8e', Orange: '#e8fff2', Hair_Blond: '#1f9e54' } }, at, talk: n => talkMenthe(n) });
NPC_DEFS.push({ id: 'teo', name: 'Téo', title: 'Téléporteur', look: { model: 'man', colors: { Shirt: '#6b2fa0', Pants: '#2b1240', Hair: '#e8e0ff' }, acc: 'moustache' }, at: [-81.5, -197.5, Math.PI / 2 + 0.4], talk: talkTeo });
/** scène à deux voix : 'a' = le sbire principal, 'b' = son acolyte */
async function duoScene(n, lines) {
  const b = n.duo ? ADV.byId[n.duo] : null, p = P();
  for (const [who, t] of lines) { const sp = who === 'b' && b ? b : n; sp.char.play('talk'); sp.char.lookAt(p.tpos.x, p.tpos.z); await say(sp.title ? `${sp.title} ${sp.name}` : sp.name, t); }
}

/* villageois qui flânent (ils marchent entre plusieurs points) */
const WALKERS = [
  { id: 'w1', name: 'Joggeuse', look: { model: 'woman3', colors: {} }, path: [[-20, -112], [-20, -196], [30, -196], [30, -112]], speed: 9, lines: ['Je cours 10 km par jour ! … Enfin, 10 tours de fontaine. C\'est pareil, non ?'] },
  { id: 'w2', name: 'Monsieur Pépin', look: { model: 'man', colors: { Shirt: '#c96f3a', Hair: '#3a2a1a' } }, path: [[-30, -160], [12, -160], [12, -204], [-30, -204]], speed: 4, lines: ['Galetville, c\'est la ville la plus solide de la région. Même nos croissants sont en pierre. Enfin, ceux de ma boulangerie.'] },
  { id: 'w3', name: 'Lily', look: { model: 'woman2', colors: {} }, path: [[-14, 214], [16, 214], [16, 274], [-14, 274]], speed: 4.5, lines: ['Bourg-Pépère est si calme… Le dernier événement, c\'était un Roucool qui a éternué. On en parle encore.'] },
  { id: 'w5', name: 'Marinette', look: { model: 'woman2', colors: {} }, path: [[40, -652], [86, -652], [86, -674], [40, -674]], speed: 4, lines: ['Depuis que la Team Pflicht est là, il faut un ticket pour faire la queue… pour avoir un ticket.'] },
  { id: 'w7', name: 'Électricienne Sophie', look: { model: 'worker', colors: { Worker_Vest: '#ffd000' } }, path: [[-350, -360], [-260, -360], [-260, -410], [-350, -410]], speed: 4, lines: ['Ici, tout marche à l\'électricité de l\'Arène. Même mon grille-pain. Surtout mon grille-pain.'] },
  { id: 'w4', name: 'Ouvrier Gégé', look: { model: 'worker', colors: {} }, path: [[60, -238], [66, -210], [52, -200]], speed: 3.5, lines: ['La Route 2 ? On y travaille ! … Là, c\'est ma pause. Elle dure depuis mardi.'] },
];
const CROWD_MODELS = ['casual', 'woman1', 'man', 'hoodie', 'woman3', 'worker', 'dress', 'woman2', 'adventurer2'];   // (pas le modèle « human » : tout blanc, sans texture)
const CROWD_COLS = ['#e3350d', '#2a75bb', '#f2d22e', '#3ecf8e', '#8b5cc8', '#ff8fc8', '#f2a93b', '#5c6b78'];

/* ---------- outils de mise en scène ---------- */
const P = () => X.cur();
const F = () => P().adv.flags;
const pname = () => P().cfg.pseudo;
/** assis (banc, rocher…) ou figé : il ne se lève pas, ne pivote pas et ne joue pas d'animation du corps quand on lui parle — seuls le regard (pnj-vie.js) et le visage bougent */
const seated = npc => !!(npc.still || (npc.char && npc.char.base === 'sit'));
function face(npc) { const p = P(); if (!seated(npc)) npc.char.lookAt(p.tpos.x, p.tpos.z); p.tyaw = Math.atan2(npc.char.group.position.x - p.tpos.x, npc.char.group.position.z - p.tpos.z); p.camYaw = p.tyaw + Math.PI + 1.05; p.camPitch = 0.2; p.camDist = 7; }
/* ---------- mémoire des habitants ----------
   Chaque habitant retient (dans la sauvegarde, p.adv.mem) combien de fois tu lui as parlé, quel jour, et combien de badges tu avais.
   La deuxième fois, il te reconnaît, remarque tes nouveaux badges, et te laisse choisir : réécouter son histoire ou juste dire bonjour. */
function memOf(npc) { const a = P().adv; a.mem = a.mem || {}; return a.mem[npc.id] || (a.mem[npc.id] = { n: 0 }); }
const AGAIN_DAY = ['Encore toi, {nom} ? Tu ne peux plus te passer de moi, hein !', 'Re-coucou, {nom} !', 'Tiens, {nom} ! Tu as oublié quelque chose ?'];
const AGAIN = ['Ah, {nom} ! Ça fait plaisir de te revoir !', 'Bonjour, {nom} ! Toujours en vadrouille ?', 'Te revoilà, {nom} ! Alors, cette aventure ?'];
const BYE = ['À plus tard, {nom} !', 'Bonne route, {nom} !', 'Passe le bonjour à tes Pokémon !'];
async function chat(npc, lines, anim = 'talk') {
  const m = memOf(npc), badges = (P().adv.badges || []).length, day = G.day || 1;
  if (m.n === 0) await talk(npc, lines, anim);
  else {
    let hi = (m.day === day ? AGAIN_DAY : AGAIN)[m.n % 3];
    if (m.badges != null && badges > m.badges) hi = `Oh ! ${badges} badge${badges > 1 ? 's' : ''}, maintenant ? Tu en as fait du chemin depuis la dernière fois, {nom} !`;
    if (anim && !seated(npc)) npc.char.play('wave');
    const who = npc.title ? `${npc.title} ${npc.name}` : npc.name;
    const c = await ask(who, hi.replace(/\{nom\}/g, pname()), ['💬 Tu me racontes encore ?', '👋 Je passais juste dire bonjour !']);
    if (c === 0) await talk(npc, lines, anim); else await say(who, BYE[m.n % 3].replace(/\{nom\}/g, pname()));
  }
  m.n++; m.day = day; m.badges = badges;
}
async function talk(npc, lines, anim = 'talk') {
  const ch = npc.char, was = ch && ch.talking; if (ch) ch.talking = true;   // (bouche qui bouge pendant que le texte s'écrit — PNJ VRoid)
  try {
    for (const l of [].concat(lines)) {
      if (anim && !seated(npc)) npc.char.play(anim); else if (anim && ch && ch.expr) ch.expr({ wave: 'joy', no: 'angry', cheer: 'joy' }[anim] || 'fun', 1.6, anim === 'talk' ? 0.6 : 1);   // (assis : seulement le visage)
      if (/OWEN/.test(l)) owenJump(); await say(npc.title ? `${npc.title} ${npc.name}` : npc.name, l.replace(/\{nom\}/g, pname()));
    }
  } finally { if (ch) ch.talking = was; }
}
const baseOf = npc => npc.room && ROOMS[npc.room] ? ROOMS[npc.room] : { x: RX, z: RZ };
function walkTo(npc, lx, lz, speed = 6) { const b = baseOf(npc); return walkW(npc, b.x + lx, b.z + lz, speed); }
function walkW(npc, x, z, speed = 6) {
  return new Promise(res => { npc.walk = { x, z, speed, res }; npc.char.setBase(speed > 8 ? 'run' : 'walk'); });
}
const groundOf = (npc, x, z) => npc.room && ROOMS[npc.room] ? ROOMS[npc.room].y + (npc.yOff || 0) : REGION.heightFn(x, z);
function giveItem(id, n = 1) { const p = P(); p.items[id] = (p.items[id] || 0) + n; Sound.item && Sound.item(); }
function heal(where) { const p = P(); healAll(p); p.adv.heal = where; Sound.heal(); X.updateHUD(true); }
const HEALS = { centre: ['centre', 'au Centre Pokémon de Galetville'], centre2: ['centre2', 'au Centre Pokémon de Port-Brume'], centre3: ['centre3', 'au Centre Pokémon du Mont-Éclair'], centre4: ['centre4', 'au Centre Pokémon de Castelmijot'], centre5: ['centre5', 'au Centre Pokémon de Lacsérène'], centre6: ['centre6', 'au Centre Pokémon de Cimegivre'], centre7: ['centre7', "au Centre Pokémon de Sables-d'Or"], centre8: ['centre8', 'au Centre Pokémon de Lumibrise'], maison: ['maison_joueur', 'chez toi, à Bourg-Pépère'] };
/* la ligne Express (gare.js) : on lui prête les outils d'aventure.js, puis on ajoute ses personnages */
initGare({ RX, RZ, REGION, ADV, L, heightLocal, addFloor, solid, addDoor, pokeCenter, shop, styledHouse, kprop, signpost, mon, talk, chat, say, ask, closeDialog, fade, setRoom, P, F, face, walkW, talkJoelle, talkCapa, talkRevendeur, X: () => X });
NPC_DEFS.push(...gareNpcs(C)); WALKERS.push(...gareWalkers());
/* le Grand Nord (neige.js) */
initNeige({ RX, RZ, REGION, ADV, L, heightLocal, addFloor, solid, addDoor, pokeCenter, shop, kprop, signpost, mon, talk, chat, say, ask, closeDialog, fade, setRoom, P, F, face, walkW, talkJoelle, talkCapa, talkRevendeur, X: () => X, C });
NPC_DEFS.push(...neigeNpcs(C)); WALKERS.push(...neigeWalkers());
/* les Sables d'Or (sable.js) : Route 7, Sables-d'Or et l'Arène de Mcrk9 */
initSable({ RX, RZ, REGION, ADV, L, heightLocal, addFloor, solid, addDoor, pokeCenter, shop, kprop, signpost, mon, talk, chat, say, ask, closeDialog, fade, setRoom, P, F, face, walkW, talkJoelle, talkCapa, talkRevendeur, X: () => X, C });
NPC_DEFS.push(...sableNpcs(C)); WALKERS.push(...sableWalkers());
initQG({ RX, RZ, REGION, ADV, L, heightLocal, addFloor, solid, addDoor, pokeCenter, shop, kprop, signpost, mon, talk, chat, say, ask, closeDialog, fade, setRoom, P, F, face, walkW, talkJoelle, talkCapa, talkRevendeur, X: () => X, C });   // après le 7e badge : la foreuse, le QG Flichte, les combats Duo
NPC_DEFS.push(...qgNpcs(C)); WALKERS.push(...qgWalkers());
NPC_DEFS.push(...planeteNpcs(C)); WALKERS.push(...planeteWalkers());   // Lumibrise, la ville de la planète
initLigue({ RX, RZ, REGION, ADV, L, heightLocal, gravelMat, addFloor, solid, addDoor, mon, talk, chat, say, ask, closeDialog, fade, setRoom, P, F, face, walkW, X: () => X, C });   // après le 8e badge : Vance, la Route Victoire, le Conseil des 4, le Maître
NPC_DEFS.push(...ligueNpcs(C));
initFossiles({ RX, RZ, REGION, ADV, heightLocal, talk, say, ask, closeDialog, P, F, X: () => X });
NPC_DEFS.push(...fossileNpcs());   // le Maître des fossiles, dans chaque ville
// le comptoir de rachat, à gauche dans chaque Boutique : on y vend ses Pokémon et les trouvailles des îles
for (const [room, name, f] of [['boutique', 'Gaëlle', 1], ['boutique2', 'Yannick', 0], ['boutique3', 'Ohmine', 1], ['boutique5', 'Hiro', 0], ['boutique6', 'Sigrid', 1], ['boutique7', 'Karim', 0], ['boutique8', 'Nadia', 1]])
  NPC_DEFS.push({ id: 'rachat' + room.slice(8), name, title: f ? 'Acheteuse' : 'Acheteur', look: f ? { model: 'woman3', colors: { Shirt: '#f2b632' } } : { model: 'man', colors: { Shirt: '#f2b632', Pants: '#1d3f6e', Hair: '#2b1d14' } }, room, at: [-19.5, -7.6, 0], talk: talkRachat });
// le vendeur de CT stratégiques, tout à droite dans chaque Boutique : il arrive avec le 6e badge
for (const [room, name] of [['boutique', 'Silvère'], ['boutique2', 'Maëlys'], ['boutique3', 'Volt'], ['boutique5', 'Ren'], ['boutique6', 'Ingrid'], ['boutique7', 'Tarik'], ['boutique8', 'Kaël']])
  NPC_DEFS.push({ id: 'ctv' + room.slice(8), ctv: true, name, title: 'Vendeur de CT', look: { model: 'man', colors: { Shirt: '#7b3fd6', Pants: '#22223a', Hair: '#1a1a1a' } }, room, at: [21.4, -1, -Math.PI / 2], reach: 6, when: f => !!f.badge6, talk: talkCT });
async function talkCT(npc) {
  const first = !F()['vu_' + npc.id]; F()['vu_' + npc.id] = true;
  await talk(npc, first ? ['Six badges ? Alors tu es prêt pour les vrais combats Duo.', 'Vent Arrière, Distorsion, Abri, Demi-Tour… Mes CT sont réutilisables : achète-la une fois, apprends-la à toute ton équipe !'] : ['Une CT pour ton équipe Duo ?']);
  X.openShop({ role: 'ct', name: npc.name, title: 'CT stratégiques', icon: '💿', line: 'Contrôle de vitesse, protection, relais : tout ce qu’il faut pour gagner en Duo !' });
}
async function talkRachat(npc) {
  const first = !F()['vu_' + npc.id]; F()['vu_' + npc.id] = true;
  await talk(npc, first ? ['Bienvenue au comptoir de rachat ! Moi, je ne vends rien : j\'achète.', 'Tes Pokémon en trop, les objets et les trésors que tu ramènes des îles… Je te reprends tout, cash !'] : ['Re-bonjour ! Qu\'est-ce que tu m\'apportes aujourd\'hui ?']);
  const i = await ask(`${npc.title} ${npc.name}`, 'Qu\'est-ce que tu veux me vendre ?', ['Des Pokémon', 'Des objets et trésors', 'Rien pour l\'instant']); closeDialog();
  if (i === 0) X.openShop({ role: 'mons', name: npc.name, title: 'Rachat de Pokémon', icon: '💰', line: 'Je rachète tous tes Pokémon (sauf ton équipe) !' });
  else if (i === 1) X.openShop({ role: 'items', name: npc.name, title: 'Rachat d\'objets', icon: '🏺', line: 'Des trésors des îles ? Je te les rachète au meilleur prix !' });
}
const healOf = () => HEALS[P().adv.heal] || HEALS.maison;
export function healSpot() { const id = healOf()[0]; return id === 'maison_joueur' ? ROOMS.maison_joueur.toWorld(-1, 3) : ROOMS[id].toWorld(0, 1); }
/** Réveil après K.O. : dans le Centre Pokémon, ou à la maison */
export function placeHeal(p) { setRoom(p, ROOMS[healOf()[0]]); p.tpos.copy(healSpot()); p.tyaw = Math.PI; p.camYaw = 0; p.camPitch = 0.55; p.camDist = 13; }
export function healPlaceName() { return healOf()[1]; }

/* ---------- dialogues ---------- */
async function talkMaman(npc) {
  const f = F();
  if (!f.intro) {
    await talk(npc, ['Ah, {nom} ! Enfin debout ! Il est presque midi, mon chéri.', 'Le Professeur Fougère est passé ce matin. Il veut te voir à son {b}labo{/b}, juste au nord du village.', 'Il a dit que c\'était « un grand jour pour la science ». La dernière fois qu\'il a dit ça, il a fait exploser sa cafetière.']);
    f.intro = true; X.saveGame(); return;
  }
  if (!f.starter) return talk(npc, ['Le labo est juste au nord. Grand bâtiment blanc, une antenne sur le toit. Tu ne peux pas le rater.', '… Enfin, ton père l\'a raté pendant 15 ans. Mais toi tu es malin.']);
  if (!f.chaussures) {
    await talk(npc, ['Oh ! Tu as un Pokémon ! Il est ADORABLE ! Il mange quoi ? Il dort où ? Il paie un loyer ?', 'Bon. Pour ta grande aventure, prends ça : des {b}Chaussures de Course{/b} !', 'Garde la touche {b}Maj{/b} enfoncée pour courir. Et appelle-moi de temps en temps !']);
    f.chaussures = true; giveItem('potion', 2); X.toast('👟 Tu as reçu les Chaussures de Course et 2 Potions !'); X.saveGame();
  }
  if (f.ligue && !f.mamanLigue) {   // retour à la maison après le Panthéon
    await talk(npc, ['{nom} !!! Je t\'ai vu à la télé ! MAÎTRE DE LA LIGUE POKÉMON ! Toute la rue est venue regarder le combat dans notre salon !', 'J\'ai pleuré, j\'ai crié, j\'ai fait brûler le gratin. Je suis tellement fière de toi, mon chéri.', 'Bon. Maintenant que tu es Maître, tu peux bien ranger ta chambre, non ? … Non ? Bon, file : le monde t\'attend encore !'], 'wave');
    f.mamanLigue = true; X.saveGame();
  }
  const team = teamOf(P());
  if (team.some(m => m.hp < 0) || true) { await talk(npc, ['Tu as l\'air fatigué. Viens te reposer un peu…'], 'wave'); heal('maison'); await say(null, 'Ton équipe est en pleine forme !'); }
}
async function talkMargot(npc) {
  const f = F();
  if (!f.starter) return talk(npc, ['Stop ! Tu ne peux pas aller dans les hautes herbes sans Pokémon. C\'est plein de Rattata qui mordent les mollets !', 'Le Professeur Fougère t\'attend dans son labo, le grand bâtiment blanc juste derrière moi.']);
  return talk(npc, ['Je suis l\'assistante du Professeur. Je range ses notes… Il écrit sur des feuilles d\'arbres. Le vent les emporte. Je cours beaucoup.']);
}
async function talkProf(npc) {
  const f = F(), p = P();
  if (!f.starter) {
    await talk(npc, ['Ah ! Te voilà, euh… Kévin ? Non, attends… {nom} ! Bien sûr, {nom} !', 'Je suis le Professeur Hector Fougère. J\'étudie les Pokémon… et les fougères. Surtout les fougères, les week-ends.', 'Le monde de {b}PokeWiwi{/b} est rempli de créatures fantastiques appelées Pokémon. Certains vivent dans les herbes, d\'autres dans les grottes, et un, je crois, dans ma boîte aux lettres.', 'Aujourd\'hui, je vais te confier un Pokémon pour commencer ton aventure ! Choisis bien : c\'est un ami pour la vie.']);
    await talk(npc, ['J\'ai ici des Pokémon venus de toutes les régions, de Kanto à Paldea. Choisis d\'abord une {b}génération{/b}, puis ouvre une des trois {b}Poké Balls{/b} posées sur la table.']);
    closeDialog();
    let chosen = null, gen = 0;
    while (!chosen) {
      const s = await chooseStarter(gen);
      if (!s) { await talk(npc, ['Prends ton temps ! Moi, j\'ai mis 12 ans à choisir mon fond d\'écran.']); return; }
      gen = s.gen;
      const ok = await ask('Prof. Fougère', `${DEX[s.dex].name}, ${s.blurb}. Tu le choisis ? C'est un ami pour la vie !`, ['Oui !', 'Non, attends']);
      if (ok === 0) chosen = s; else closeDialog();
    }
    const m = makeMon(chosen.dex, 5);
    p.mons.push(m); p.team = [m.uid]; p.teamInit = true; p.dexCaught.add(m.dex); p.dexSeen.add(m.dex);
    f.starter = chosen.dex; Sound.gotcha(); X.confetti && X.confetti();
    await say(null, `🎉 ${pname()} reçoit ${m.name} !`);
    await talk(npc, [`${m.name} a l'air de bien t'aimer ! Prends-en soin, il dort souvent sur le dos… c'est normal. Je crois.`]);
    // le rival choisit le starter qui a l'avantage
    const rival = ADV.byId.rival; face(rival); rival.char.emote('!');
    const rdex = chosen.list ? chosen.list[(chosen.list.findIndex(s => s.dex === chosen.dex) + 1) % 3].dex : COUNTER[chosen.dex];
    await talk(rival, [`Moi je prends ${DEX[rdex].name} ! Tout le monde sait que c'est le meilleur, tu ne pouvais pas savoir.`, 'J\'ai sauté le petit-déjeuner pour être le premier ici. Et je suis arrivé deuxième. Tu vas me le payer.', `Allez ${pname()}, on teste nos Pokémon ! Maintenant !`]);
    f.rivalTeam = rdex; X.saveGame(); closeDialog();
    ADV.fightChar = rival.char;
    const won = await startTrainerBattle({ name: 'Basile', title: 'Rival', npc: rival.char, team: [rdex === 912 ? { dex: rdex, level: 5, moves: ['pound', 'growl'] } : rdex === 906 ? { dex: rdex, level: 5, moves: ['scratch', 'tail-whip'] } : rdex === 909 ? { dex: rdex, level: 5, moves: ['tackle', 'leer'] } : { dex: rdex, level: 5 }], prize: 120, noWhiteout: true, lose: ['Hein ?! J\'ai perdu… C\'est parce que j\'ai faim. Voilà. C\'est la faim.'], win: 'Ha ! Je le savais, je suis le meilleur !' });
    f.rival1 = won ? 'win' : 'lose';
    if (!won) { healAll(p); }
    face(rival);
    await talk(rival, won ? ['Bon… La prochaine fois, je mange AVANT. Tu vas voir !', 'Je file à Galetville. Le premier qui bat le champion a gagné !'] : ['Ha ha ! Le grand Basile a encore frappé !', 'Rendez-vous à Galetville. Le premier qui bat le champion a gagné !']);
    rival.char.play('wave'); await walkTo(rival, 0, ROOMS.labo.d / 2 - 0.5, 11); rival.char.group.visible = false; f.rivalParti = true;
    face(npc);
    await talk(npc, ['Quel combat ! J\'en ai fait tomber mes lunettes. Je n\'ai pas de lunettes, mais j\'en ai fait tomber quand même.', 'Tiens, voici un {b}Pokédex{/b} : il enregistre chaque Pokémon que tu rencontres. Touche {b}X{/b}.', 'Et 5 {b}Poké Balls{/b} pour capturer des Pokémon sauvages dans les hautes herbes. Affaiblis-les d\'abord !', 'Ta première étape : {b}Galetville{/b}, au nord, par la Route 1. Son champion, Max, t\'attend à l\'Arène.', 'Et passe voir ta maman avant de partir, elle a sûrement quelque chose pour toi !']);
    p.balls = { pokeball: 5 }; f.pokedex = true; X.toast('📕 Pokédex et 5 Poké Balls reçus !'); healAll(p); X.saveGame(); X.updateHUD(true);
    return;
  }
  if (!f.badge1) return talk(npc, ['Galetville est au nord ! Pense à capturer quelques Pokémon en chemin : une équipe variée, c\'est la clé.', 'Les Pokémon Roche de Max détestent l\'eau et les plantes. Comme moi, le lundi.']);
  return talk(npc, ['Le Badge Rocaille ! Bravo {nom} ! Je le savais. Enfin, je l\'espérais. Enfin, j\'avais parié contre toi, mais ne le dis à personne.']);
}
/** l'Archiviste du WiWiDex (labo du Prof. Fougère) : la quête des 20 Pokémon par génération */
/* ---------- Séraphine : le départ pour les Îles Célestes (le monde 2D en pixels, js/celeste.js) ---------- */
initCeleste({ ADV, fade, say, closeDialog, Sound, saveGame: m => X.saveGame(m), snapCam: () => X.snapCam && X.snapCam(), heightAt: (x, z) => REGION.heightFn(x, z) });
async function talkSeraphine(npc) {
  const p = P(), who = 'Messagère Séraphine', cel = p.adv.celeste && p.adv.celeste.team && p.adv.celeste.team.length ? p.adv.celeste : null;
  let start = null;
  if (cel) {   // l'aventure là-haut est déjà commencée : on y retourne
    const lead = cel.team[0].nick || (DEX[cel.team[0].dex] || {}).name || 'Ton Pokémon';
    await talk(npc, ['Te revoilà, {nom} ! Là-haut, ' + lead + ' t\'attend pour continuer votre aventure.'], 'wave');
    if (await ask(who, 'Veux-tu repartir pour les {b}Îles Célestes{/b} ?', ['☁️ Oui, je pars', 'Pas encore']) !== 0) { await say(who, 'Prends ton temps : je ne bouge pas d\'ici.'); return; }
  } else {
    await talk(npc, ['Te voilà enfin, Maître de la Ligue. Ta victoire s\'est vue jusque tout là-haut… au-dessus des nuages.',
      'Je viens des {b}Îles Célestes{/b}. Là-bas, rien ne ressemble à ce que tu connais : le monde y est resté comme autrefois, dessiné pixel par pixel.',
      'Attention : choisis {b}un seul{/b} de tes Pokémon dans ton équipe. Ce sera le seul qui te restera pour commencer ton aventure dans les Îles Célestes.',
      'Là-haut, tout repart de zéro : il sera au {b}niveau 10{/b}, et ton sac ne contiendra que quelques Potions et Poké Balls. Une toute nouvelle aventure !',
      'Rassure-toi : ton équipe et ton sac d\'ici ne bougent pas. Tu pourras revenir quand tu voudras, depuis ton menu.']);
    for (;;) {
      if (await ask(who, 'Veux-tu partir pour les {b}Îles Célestes{/b} ?', ['☁️ Oui, je pars', 'Pas encore']) !== 0) { await say(who, 'Je comprends. Prends ton temps : je t\'attends ici, au milieu de Bourg-Pépère.'); return; }
      const team = teamOf(p); if (!team.length) { await say(who, 'Il te faut au moins un Pokémon dans ton équipe pour partir.'); return; }
      const i = await ask(who, 'Quel Pokémon emmènes-tu ? Ce sera ton seul compagnon pour commencer.', [...team.map(m => m.name + ' · N. ' + m.level + (m.shiny ? ' ✨' : '')), 'Je réfléchis encore']);
      if (i >= team.length) continue;
      const m = team[i];
      if (await ask(who, '{b}' + m.name + '{/b} repartira du {b}niveau 10{/b}, et ce sera ton seul Pokémon là-haut. On y va ?', ['Oui, c\'est mon choix !', 'Je change de Pokémon']) === 0) { start = { dex: m.dex, shiny: !!m.shiny, nick: m.nick || null }; break; }
    }
  }
  await talk(npc, ['Alors ne bouge plus… et laisse-toi devenir pixel.']);
  closeDialog();
  await goCeleste(p, npc, { start });
}
/** au chargement d'une partie sauvegardée dans les Îles Célestes : on y retourne directement */
export function celesteResume(p) { const n = ADV.byId && ADV.byId.seraphine; if (n && p.adv && p.adv.celeste && p.adv.celeste.in && p.adv.celeste.team) { n.char.group.visible = true; goCeleste(p, n, { resume: true }); } }
async function talkWiwidex(npc) {
  const p = P();
  await talk(npc, wiwidexLines(p));
  const msgs = checkWiwidex(p);
  if (msgs.length) { Sound.sfx && Sound.sfx('confirm', 0.8); await talk(npc, msgs); X.saveGame(); X.updateHUD(true); }
}
async function talkRival(npc) { await talk(npc, ['Le Prof t\'attend ! Moi je suis là depuis 6 h du matin. Je n\'ai pas mangé. Je suis prêt à tout.']); }
async function talkVieux(npc) {
  const f = F();
  if (!f.potionVieux) { await talk(npc, ['Ma hanche me dit qu\'il va pleuvoir. Ma hanche se trompe toujours, mais je l\'écoute quand même.', 'Tiens, prends cette {b}Potion{/b}. Moi, je soigne mes bobos avec de la soupe.']); giveItem('potion', 1); f.potionVieux = true; X.toast('🧪 Tu as reçu une Potion !'); X.saveGame(); return; }
  return talk(npc, ['Les Pokémon cachés dans les hautes herbes adorent surprendre les passants. Moi aussi, mais je suis plus lent.']);
}
async function talkJoelle(npc) {
  await talk(npc, ['Bienvenue au Centre Pokémon ! Nous soignons vos Pokémon gratuitement.', 'Je prends ton équipe une seconde…'], 'talk');
  heal(npc.room || 'centre'); Sound.jingle && Sound.jingle('item', 0.6); await wait(600);
  await talk(npc, ['Et voilà ! Tes Pokémon sont en pleine forme. Si tu tombes K.O., tu reviendras ici.', 'Nous espérons vous revoir bientôt ! … Enfin, pas trop souvent quand même.'], 'wave');
  F().centre = true; X.saveGame();
}
async function talkCapa(npc) {
  const first = !F()['vu_capa']; F()['vu_capa'] = true;
  await talk(npc, first ? ['Bonjour ! Je suis Mémoria, la {b}Maîtresse des Capacités{/b}.', 'Un de tes Pokémon a oublié une capacité qu’il connaissait ? Je peux l’aider à s’en souvenir. Et c’est gratuit !'] : ['Re-bonjour ! Qui doit se souvenir d’une capacité aujourd’hui ?']);
  closeDialog(); await openRelearn();
}
async function talkVendeur(npc) { await talk(npc, ['Bienvenue à la Boutique ! Balls, Potions… et pas de remboursement si votre Pokémon s\'échappe !']); X.openShop({ role: 'balls', only: 'balls', name: 'Bernard', title: 'Vendeur de la Boutique', icon: '🛒', line: 'Le client est roi ! Le roi paie en Pokédollars.' }); }
async function talkGuide(npc) {
  if (F().badge1) return talk(npc, ['Tu as battu Max ! Je savais que tu avais l\'étoffe d\'un champion. Je dis ça à tout le monde, mais là, c\'était vrai !']);
  return talk(npc, ['Yo, futur champion ! Je suis le guide de l\'Arène. Mon conseil : Max utilise des Pokémon {b}Roche{/b}.', 'Les attaques {b}Eau{/b} et {b}Plante{/b} sont super efficaces ! Les attaques Feu… un peu moins. Bon courage si tu as choisi Chochodile !']);
}
async function talkGarde(npc) {
  if (!F().badge1) return talk(npc, ['Halte ! La Route 2 est réservée aux dresseurs qui ont le {b}Badge Rocaille{/b}.', 'Règlement de la région, article 12. L\'article 13 interdit de chanter faux. Je ne l\'applique pas, je chante faux.']);
return talk(npc, ['Le Badge Rocaille ! La Route 2 est ouverte, direction {b}Port-Brume{/b}.', 'Mais méfie-toi : des « ouvriers » en uniforme violet y font des travaux bizarres. Ils parlent avec un drôle d\'accent et disent « Pflicht » toutes les trois phrases.']);
}
async function talkMamie(npc) { await chat(npc, ['Quand j\'étais jeune, on n\'avait pas de Poké Balls. On transportait nos Pokémon dans des paniers à pique-nique.', 'Mon Ronflex ne rentrait pas dans le panier. Alors c\'est lui qui me portait.']); }
async function talkLeo(npc) { await chat(npc, ['Tu savais que si tu cours avec {b}Maj{/b}, tu vas plus vite ?', 'Moi je cours tout le temps. Même quand je dors. Enfin, je crois.'], 'wave'); }
async function talkMarcel(npc) { await chat(npc, ['Je pêche dans la fontaine depuis 20 ans. Je n\'ai jamais rien attrapé.', 'Mais un jour… un jour, un Magicarpe viendra. Je le sens.']); }

async function talkRevendeur(npc) {
  const first = !F()['vu_' + npc.id]; F()['vu_' + npc.id] = true;
  await talk(npc, first ? ['Bonjour bonjour ! Je suis ' + npc.name + ', revendeur de Pokémon. Nous, les revendeurs, on est tous cousins : Gaston, Gaspard, Gustave…', 'Tu as des Pokémon en trop dans ton PC ? Je te les rachète cash ! Les rares, les shiny et les Alpha valent une fortune.', 'Ceux de ton équipe, je n\'y touche pas, promis. Je suis un revendeur honnête. C\'est écrit sur ma casquette.'] : ['Alors, on fait affaire ?'], 'talk');
  X.openShop({ role: 'mons', name: npc.name, title: 'Revendeur de Pokémon', icon: '💰', line: 'Je rachète tous tes Pokémon (sauf ton équipe) !' });
}
async function talkVendeuse(npc) { await talk(npc, ['Bienvenue à la Boutique de Port-Brume ! Depuis que la Team Pflicht est là, on vend surtout des Antidotes. Et des boules Quies.']); X.openShop({ role: 'balls', only: 'balls', name: 'Mireille', title: 'Vendeuse de Port-Brume', icon: '🛒', line: 'Les Super Balls, c\'est super. D\'où le nom.' }); }
const SOIN_TXT = {
  soin1: ['Bonjour ! Ici, c’est le rayon {b}soins{/b} : Potions, Antidotes, Rappels…', 'Les Poké Balls, c’est chez mon collègue, à côté. Moi je répare, lui il enferme.'],
  soin2: ['Bienvenue au rayon soins de Port-Brume ! Avec la Team Pflicht dans le coin, les Antidotes partent comme des petits pains.', 'Pour les Balls, voyez Mireille, juste à côté.'],
  soin3: ['Rayon soins du Mont-Éclair ! Mes Anti-Para sont très demandés, allez savoir pourquoi.', 'Les Balls, c’est Hector, à ma gauche.'],
};
async function talkSoins(npc) {
  await talk(npc, SOIN_TXT[npc.id] || ['Bienvenue au rayon soins !']);
  X.openShop({ role: 'balls', only: 'heal', name: npc.name, title: npc.title + ' · rayon soins', icon: '🧪', line: 'Un Pokémon en forme est un Pokémon qui gagne.' });
}
async function talkLoup(npc) {
  const f = F(), who = `${npc.title} ${npc.name}`;
  if (f.badge2 && !f.bateau) {
    await talk(npc, ['Tu as battu Toji ? Alors tu es prêt pour la mer, moussaillon !', 'Au bout du ponton, trois bateaux attendent un capitaine depuis des années. Choisis celui qui te plaît : il est à toi. Prends-en soin, ils ont tous le mal de mer.']);
    const st = await pickBoat(npc, true);
    X.setBoatStyle && X.setBoatStyle(st);
    f.bateau = true; X.giveBoat && X.giveBoat(); X.saveGame();
    await talk(npc, ['Derrière moi, c’est le {b}chantier naval{/b} : tu peux changer ses couleurs, son illustration, ses décorations… et même changer de bateau, si tu me le demandes.', 'Et pour naviguer : choisis une île, et suis le {b}courant lumineux{/b} sur l’eau. Il te porte, et il contourne les rochers tout seul.']);
  }
  if (f.bateau) {
    const i = await ask(who, 'Alors, on hisse les voiles ?', [{ html: '🔨 <b>Chantier naval</b> <small>personnaliser mon bateau</small>' }, { html: '⚓ <b>Changer de bateau</b> <small>goélette, jonque, voilier de course…</small>' }, { html: '🧭 <b>Choisir une île</b> <small>et embarquer tout de suite</small>' }, { html: '⛵ <b>Monter à bord</b>' }, 'Rien, merci']);
    closeDialog();
    if (i === 0) X.openShipyard && X.openShipyard();
    else if (i === 1) {
      const st = await pickBoat(npc, false); if (!st) return;
      if (st !== (X.boatStyle && X.boatStyle())) { X.setBoatStyle && X.setBoatStyle(st); await talk(npc, ['Et voilà, il est amarré au bout du ponton. Tes couleurs et tes décorations ont suivi !']); }
      const j = await ask(who, 'On passe au chantier pour le personnaliser ?', ['Oui, au chantier !', 'Non, il est très bien comme ça']); closeDialog();
      if (j === 0) X.openShipyard && X.openShipyard();
    }
    else if (i === 2) X.openCap && X.openCap(true);
    else if (i === 3) X.board && X.board();
    return;
  }
  if (!F().badge2) return talk(npc, ['Le Phasenfeld… Pff. De mon temps, les Pokémon n\'obéissaient à personne. Même pas à leur dresseur. C\'était le bon temps.', 'Un jour, quand tu auras un bateau, je te raconterai les îles du large. Il paraît qu\'il y a des Pokémon qu\'on ne voit nulle part ailleurs.']);
  return talk(npc, ['Tu as battu Toji ? Alors tu es prêt pour la mer, moussaillon.', 'Le chantier naval ouvrira bientôt. Reviens à la {b}prochaine mise à jour{/b} et on hisse les voiles !']);
}
/** choix du bateau chez le vieux Loup (les trois bateaux du ponton ; le galion reste possible ensuite) */
const BOATS = [
  ['goelette', '⛵', 'Goélette en bois', 'deux mâts, coque de bois, figure de proue'],
  ['jonque', '🏮', 'Jonque des lanternes', 'toit de soie, lanternes et bannières'],
  ['kaiman', '🛥️', 'Voilier de course', 'coque fine, voiles rayées, élégant'],
  ['classique', '🏴‍☠️', 'Galion Pokémon', 'le grand navire à voiles illustrées'],
];
async function pickBoat(npc, first) {
  const list = first ? BOATS.slice(0, 3) : BOATS;
  for (const [id] of list) X.preloadBoat && X.preloadBoat(id);
  const opts = list.map(([id, emo, name, desc]) => ({ html: `<img class="boat-pick" src="assets/bateaux/apercu-${id}.jpg" alt=""> <b>${emo} ${name}</b> <small>${desc}</small>` }));
  if (!first) opts.push('Je garde le mien');
  let i = -1; while (i < 0 || i >= list.length) { i = await ask(`${npc.title} ${npc.name}`, first ? 'Lequel veux-tu ?' : 'Lequel te ferait plaisir ?', opts); if (!first) break; }
  closeDialog();
  return i >= 0 && i < list.length ? list[i][0] : null;
}
async function talkGarde3(npc) {
  if (!F().badge2) return talk(npc, ['Halte ! La Route 3 mène à la {b}grotte du Mont-Éclair{/b}. C\'est plein de Pokémon sauvages… et de courants d\'air.', 'Reviens quand tu auras le {b}Badge Torrent{/b} de Toji. Règlement de la côte.']);
  return talk(npc, ['Le Badge Torrent ! La Route 3 est à toi. La grotte a deux niveaux : la sortie est tout au bout du niveau supérieur.', 'On a vu des types en violet entrer dans la grotte avec des pioches. Ça ne sent pas bon.']);
}
async function talkGuide3(npc) {
  if (F().badge3) return talk(npc, ['Le Badge Voltage ! Tu as le courant, futur champion !']);
  return talk(npc, ['Yo ! K6 utilise des Pokémon {b}Électrik{/b}. Ils sont rapides et ils frappent fort.', 'Les Pokémon {b}Sol{/b} sont immunisés contre l\'électricité. Un Racaillou ou un Taupiqueur de la grotte, ce serait parfait !']);
}
async function pflichtD(n) { F().pflichtD = true; await talk(n, ['Peu importe ! Mon collègue Fritz garde le dépôt de cristaux, au niveau supérieur. Lui, il est VRAIMENT organisé.'], 'no'); }
async function pflichtE(n) {
  F().pflichtE = true;
  await talk(n, ['Le Direktor veut brancher le Phasenfeld 2.0 sur l\'électricité du Mont-Éclair… mais la championne K6 l\'a chassé à coups de Tonnerre.', 'Alors le plan C, c\'est… notre base secrète sur une île au large ! … Ach, nein. J\'ai dit « secrète ». Ce n\'est plus secret. Mist.'], 'no');
}
async function talkGuide2(npc) {
  if (F().badge2) return talk(npc, ['Le Badge Torrent ! Tu fais des vagues, futur champion !']);
  return talk(npc, ['Yo, futur champion ! Toji utilise des Pokémon {b}Eau{/b}.', 'Les attaques {b}Plante{/b} et {b}Électrik{/b} sont super efficaces. Les attaques Feu… euh, prends un parapluie.']);
}
/* --- l'histoire de la Team Pflicht --- */
async function pflichtA(n) {
  const f = F(); f.pflichtA = true; syncWorld();
  X.toast('🚧 La barrière de la Team Pflicht est levée !', 3000);
}
async function pflichtB(n) {
  const f = F(); f.pflichtB = true;
  await talk(n, ['Peu importe ! Le {b}Kommandant Klaus{/b} active le Phasenfeld à {b}Port-Brume{/b} à 15 h 00 précises. Pas 15 h 01. PRÉCISES.', '… Pourquoi je t\'ai dit ça ? Ach, Mist ! Je dois remplir un formulaire d\'auto-dénonciation…'], 'no');
  n.char.play('run'); await walkTo(n, 84, -560, 12); n.char.group.visible = false; f.helgaPartie = true;
}
async function pflichtC(n) {
  const f = F(), p = P();
  await talk(n, ['Le Generator… il… il surchauffe ! Ce n\'était pas dans la notice !'], 'no');
  // le Phasenfeld-Generator explose (dans un nuage violet très réglementaire)
  const m = ADV.machine, c = m.position.clone(); c.y += 5; p.tyaw = Math.atan2(m.position.x - p.tpos.x, m.position.z - p.tpos.z); p.camYaw = p.tyaw + Math.PI + 0.5; p.camPitch = 0.32; p.camDist = 22; Sound.sfx && Sound.sfx('pop', 1);
  for (let i = 0; i < 6; i++) { setTimeout(() => { sparkle(c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 8, Math.random() * 5, (Math.random() - 0.5) * 6)), 2.5, i % 2 ? '#b6ff3a' : '#8b2fd0', 28, 7); Sound.sfx && Sound.sfx('drop', 0.8); }, i * 180); }
  await wait(1100); f.pflichtC = true; syncWorld();
  // le Direktor apparaît
  const d = ADV.byId.direktor, gp = d.char.group.position, mx = m.position.x - p.tpos.x, mz = m.position.z - p.tpos.z, ml = Math.hypot(mx, mz) || 1; gp.set(p.tpos.x + mx / ml * 6 + mz / ml * 2.5, 0, p.tpos.z + mz / ml * 6 - mx / ml * 2.5); gp.y = REGION.heightFn(gp.x, gp.z); d.char.lookAt(p.tpos.x, p.tpos.z); sparkle(gp.clone().add(new THREE.Vector3(0, 2, 0)), 2, '#8b2fd0', 30, 5); d.char.group.visible = true; d.char.emote('💢'); face(d);
  await talk(d, ['Klaus. Quelle déception. Was für eine Katastrophe.', 'Je suis le {b}Direktor Gustav von Pflicht{/b}, chef suprême de la Team Pflicht.', pname() + '… tu as cassé mon Generator. Heureusement, il était sous garantie.', 'Retiens bien ceci : la Team Pflicht n\'abandonne JAMAIS. Nous avons un plan B. Et un plan C. Et un formulaire pour chaque plan.', 'Auf Wiedersehen ! Le Phasenfeld reviendra… à l\'heure prévue !']);
  sparkle(d.char.group.position.clone().add(new THREE.Vector3(0, 2, 0)), 2, '#8b2fd0', 30, 5); d.char.group.visible = false;
  face(n); await talk(n, ['Attendez-moi, Herr Direktor ! J\'ai oublié mon casque !'], 'run');
  const dt = ADV.byId.dieter;
  await Promise.all([walkTo(n, 62, -640, 13), dt && dt.char.group.visible ? walkTo(dt, 56, -642, 13) : null]); n.char.group.visible = false; f.klausParti = true;
  if (dt) dt.char.group.visible = false;
  X.toast('⚡ Le Phasenfeld-Generator est détruit ! L\'Arène de Port-Brume est libre.', 4000); p.money += 0;
}
/** Remet le monde dans l'état de l'histoire (barrière, machine, personnages partis) */
function syncWorld() {
  const f = F() || {};
  if (!f.pflichtA && P() && P().adv && P().adv.defeated.includes('bodo')) f.pflichtA = true;
  syncPuzzles(f);
  gareSync(f); neigeSync(f); sableSync(f); qgSync(f); ligueSync(f);
  if (ADV.barrier) ADV.barrier.visible = !f.pflichtA;
  if (ADV.barrierCols && f.pflichtA) for (const c of ADV.barrierCols) { const i = REGION.colliders.indexOf(c); if (i >= 0) REGION.colliders.splice(i, 1); }
  if (ADV.machine) { ADV.machine.visible = !f.pflichtC; const i = REGION.colliders.indexOf(ADV.machineCol); if (f.pflichtC && i >= 0) REGION.colliders.splice(i, 1); }
  for (const [id, flag] of [['helga', 'helgaPartie'], ['klaus', 'klausParti'], ['dieter', 'klausParti']]) if (ADV.byId && ADV.byId[id] && f[flag]) ADV.byId[id].char.group.visible = false;
}

/* ---------- création d'un Pokémon pour le joueur ---------- */
function makeMon(dex, level) {
  const p = P(), sp = DEX[dex];
  return ensureBattleData({ uid: p.uid++, dex, name: sp.name, types: sp.types, rarity: 'r', shiny: false, alpha: false, legend: false, sizeClass: 'normal', level, ball: 'pokeball', island: 'Bourg-Pépère', date: Date.now() });
}

/* =====================================================================
   4) MISE EN PLACE, MISE À JOUR, INTERACTIONS
   ===================================================================== */
/* ---------- barrières en bois le long de toutes les routes et des villes ----------
   On suit le bord du domaine praticable (wdist = 1,5) : chaque poteau est posé un peu à l'intérieur,
   avec deux planches orientées le long du bord. La mer, la rivière, le ponton, les entrées de grottes
   et les bâtiments restent dégagés. (Le bord, lui, est assuré par REGION.blocked ; les planches sont en plus solides : cercles de collision le long de chaque barrière.) */
function buildFences(group) {
  const S = 3, E = 0.6, IN = 0.9, posts = [], rails = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  const out = (lx, lz) => wdist(lx, lz) > 1.5;
  const caves = [[-192, -638], [-232, -395], [-238, -395]];
  const nearBox = (x, z) => { for (const b of REGION.boxes) if (x > b.x0 - 1.2 && x < b.x1 + 1.2 && z > b.z0 - 1.2 && z < b.z1 + 1.2) return true; return false; };
  const seen = new Set();
  for (let lx = -450; lx <= 272; lx += S) for (let lz = -905; lz <= 305; lz += S) {
    if (out(lx, lz)) continue;
    if (!(out(lx + S, lz) || out(lx - S, lz) || out(lx, lz + S) || out(lx, lz - S))) continue;
    // on glisse le point sur la ligne « un peu à l'intérieur du bord »
    let x = lx, z = lz, gx = 0, gz = 0;
    for (let k = 0; k < 4; k++) {
      gx = (wdist(x + E, z) - wdist(x - E, z)) / (2 * E); gz = (wdist(x, z + E) - wdist(x, z - E)) / (2 * E);
      const gl = Math.hypot(gx, gz) || 1; gx /= gl; gz /= gl;
      const d = wdist(x, z) - (1.5 - IN); x -= gx * d; z -= gz * d;
    }
    const key = Math.round(x / 2) + ',' + Math.round(z / 2); if (seen.has(key)) continue; seen.add(key);
    if (Math.abs(wdist(x, z) - (1.5 - IN)) > 1) continue;                       // coin bizarre : on laisse
    if (heightLocal(x, z) < 1.0 || inSea(x, z)) continue;                         // plage et mer : dégagées
    if (rectD(x, z, RECTS.ponton) < 5 || rectD(x, z, RECTS.plage) < 2) continue;
    if (Math.abs(z - RIVER_Z) < 10 && z < -380) continue;                         // berges de la rivière et pont
    if (caves.some(([cx, cz]) => Math.hypot(x - cx, z - cz) < 13) || rectD(x, z, RECTS.grotteE) < 8) continue;
    if (rectD(x, z, RECTS.teleA) < 4 || rectD(x, z, RECTS.teleB) < 4) continue;   // gares du téléphérique
    if (fenceSkip(x, z) || neigeFenceSkip(x, z) || ligueFenceSkip(x, z)) continue;   // gares de la ligne Express, ruisseau de Lacsérène, piste de l'aérodrome
    const wx = RX + x, wz = RZ + z;
    if (nearBox(wx, wz)) continue;
    const y = REGION.heightFn(wx, wz);
    const ang = Math.atan2(gx, gz);                                               // la planche suit le bord (perpendiculaire à la pente de wdist)
    q.setFromAxisAngle(up, ang);
    posts.push(m4.compose(new THREE.Vector3(wx, y + 0.6, wz), q, one).clone());
    rails.push(m4.compose(new THREE.Vector3(wx, y + 0.95, wz), q, one).clone());
    { const ux = Math.cos(ang), uz = -Math.sin(ang); for (const o of [-1.5, -0.5, 0.5, 1.5]) REGION.colliders.push({ x: wx + ux * o, z: wz + uz * o, r: 0.35, fence: true }); }   // solide : on ne passe plus à travers (cercles serrés le long des planches, un poteau tous les 3 m)
  }
  if (!posts.length) return 0;
  const wood = mat('#8a5a32', { roughness: 0.9 }), wood2 = mat('#a8743f', { roughness: 0.85 });
  const postG = new THREE.BoxGeometry(0.26, 1.35, 0.26);
  const railG = (() => { const a = new THREE.BoxGeometry(4.3, 0.16, 0.08); a.translate(0, 0, 0); const b = a.clone(); b.translate(0, -0.45, 0); const g = mergeBox([a, b]); return g; })();
  const im1 = new THREE.InstancedMesh(postG, wood, posts.length), im2 = new THREE.InstancedMesh(railG, wood2, rails.length);
  posts.forEach((m, i) => im1.setMatrixAt(i, m)); rails.forEach((m, i) => im2.setMatrixAt(i, m));
  for (const im of [im1, im2]) { im.castShadow = true; im.receiveShadow = true; im.computeBoundingSphere(); im.name = 'barrieres'; group.add(im); }
  return posts.length;
}
/** point praticable le plus proche (recherche en spirale), ou null */
function nearestWalkable(isl, x, z) {
  for (let r = 1; r <= 80; r += 1) { const n = Math.max(8, Math.round(r * 2)); for (let i = 0; i < n; i++) { const a = i / n * TAU, nx = x + Math.cos(a) * r, nz = z + Math.sin(a) * r; if (isl.walkable(nx, nz) && !(isl.blocked && isl.blocked(nx, nz))) return [nx, nz]; } }
  return null;
}
/** fusionne des BoxGeometry (mêmes attributs) en une seule géométrie */
function mergeBox(list) {
  const pos = [], nor = [], uv = [], idx = []; let off = 0;
  for (const g of list) { const gi = g.index ? g.index.array : null, p = g.attributes.position; pos.push(...p.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); if (gi) for (const i of gi) idx.push(i + off); off += p.count; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
export async function buildRegion(ctx) {
  X = ctx; ADV.signs = []; ADV.homes = {}; ADV.doors = []; ADV.doorOf = {}; ADV.doorAnims = []; ADV.flames = []; ADV.doorT = 0; ADV.lamps = [];
  const group = new THREE.Group(); scene.add(group); REGION.group = group;
  ADV.spin = ADV.spin || []; ADV.gymFx = [];
  /* Construction découpée en étapes : entre deux étapes on rend la main au navigateur (la page ne se fige pas,
     la vidéo continue, le texte de chargement avance). ADV.loadT garde la durée de chaque étape (ms). */
  ADV.loadT = {}; let lastT = performance.now();
  const T = async (label, next) => { const now = performance.now(); ADV.loadT[label] = Math.round(now - lastT); (ADV.loadAt = ADV.loadAt || {})[label] = Math.round(now); if (next && X.progress) X.progress(next); await new Promise(r => setTimeout(r, 0)); lastT = performance.now(); };
  await loadSignFont(); await loadCentreModel(); await loadLaboModel(); await loadGazon(); await loadMontagnes();
  preloadArenaDeco();   // modèles 3D du décor des arènes (poly.pizza) : chargés pendant le reste de la construction
  await Promise.all([buildInteriors(), loadMedieval(), loadVie()]);
  await T('modeles', 'Les grottes…');
  await buildCave(mon);
  await T('grottes', 'Les champions et les énigmes…');
  buildChampions(ROOMS);
  buildPuzzles({ say, toast: (...a) => X.toast(...a), flags: () => F(), save: () => X.saveGame(), signs: ADV.signs,
    jingle: () => { if (Sound.jingle) Sound.jingle('lot'); if (X.confetti) X.confetti(); }, sfx: (n, v) => Sound.sfx && Sound.sfx(n, v), hit: () => Sound.hit && Sound.hit(1) }, ROOMS);
  { const g1 = ROOMS.grotte1; if (g1 && g1.group) {
    const at = (lx, lz) => g1.group.worldToLocal(g1.toWorld(lx, lz).clone());
    // le grand cristal que la Team Pflicht essaie d'extraire (modèle 3D, grotte.js caveProp)
    { const p = at(9, -16); caveProp(g1.group, 'g11', p.x, p.z, { h: 7, glow: true, y: p.y }); }
    for (const [dx, dz, k] of [[1.8, 0.8, 0.6], [-1.6, 1.2, 0.5], [0.6, -1.5, 0.45]]) { const p = at(9 + dx, -16 + dz); caveProp(g1.group, 'o12', p.x, p.z, { h: 6 * k, glow: true, ry: dx, y: p.y }); }
    const dr = new THREE.Group(); dr.position.copy(at(17, -13.5)); dr.rotation.y = -0.8; g1.group.add(dr);
    const pm = new THREE.MeshStandardMaterial({ color: '#6b2fa0', roughness: 0.5 }), st = new THREE.MeshStandardMaterial({ color: '#9aa3ad', metalness: 0.6, roughness: 0.3 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 3), pm); body.position.y = 0.8; dr.add(body);
    const bit = new THREE.Mesh(new THREE.ConeGeometry(0.6, 2.2, 10).rotateX(Math.PI / 2), st); bit.position.set(0, 1.0, 2.5); dr.add(bit);
    const note = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1.2).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#f4f1ea' })); note.position.set(-2, 0.05, 1.5); note.rotation.y = 0.4; dr.add(note);
    g1.colliders = g1.colliders || []; } }
  await T('arenes', 'Le terrain…');
  definePatches(); garePatches(); neigePatches(); sablePatches(); planetePatches(); liguePatches();
  buildTerrain(group);
  await T('terrain', 'Les villes…');
  // Bourg-Pépère
  lab(group, 38, 198);
  // Galetville
  pokeCenter(group, -40, -150, 'centre', 'Galetville'); shop(group, 40, -150, 'boutique');
  castleGym(group, 0, -250, 'arene', '#d8302a', ['ARÈNE DE GALETVILLE', 'Champion : Max · Roche'], ['#4a3f35', '#ffd84a', '#ffb040', '#ff6a10'], 'roche');
  // Port-Brume
  pokeCenter(group, 22, -675, 'centre2', 'Port-Brume'); shop(group, 106, -675, 'boutique2');
  castleGym(group, 62, -778, 'arene2', '#2a75bb', ['ARÈNE DE PORT-BRUME', 'Champion : Toji · Eau'], ['#1d4f7a', '#bfe9ff', '#9ff0ff', '#2a9bff'], 'eau');
  // Mont-Éclair (de l'autre côté de la grotte)
  pokeCenter(group, -300, -340, 'centre3', 'Mont-Éclair', Math.PI); shop(group, -346, -340, 'boutique3', Math.PI);
  castleGym(group, -310, -455, 'arene3', '#e0b020', ['ARÈNE DU MONT-ÉCLAIR', 'Championne : K6 · Électrik'], ['#2a2a38', '#ffd84a', '#fff7a0', '#ffd000'], 'elec');
  for (const [lx, lz, ry, o] of [[-372, -385, Math.PI / 2, { w: 3, d: 2, floors: 2, roof: '#e0b020', seed: 61 }], [-372, -428, Math.PI / 2, { w: 3, d: 2, floors: 3, roof: '#c0392b', seed: 62, overhang: true }], [-258, -440, -Math.PI / 2, { w: 2, d: 2, floors: 2, roof: '#5c6b78', seed: 63 }]]) styledHouse(group, lx, lz, ry, o);
  for (const [lx, lz] of [[-290, -372], [-330, -372], [-290, -420], [-330, -420]]) { const o = kprop(group, 'lantern', lx, lz, 0, 3.6, 0.6); ADV.lamps.push(L(lx, lz)); if (inStyled(lx, lz)) { const V = villageGroups(group), n = cozyLamp(); n.position.copy(o.position); V.oldG.add(o); V.neoG.add(n); } }
  kprop(group, 'stall-red', -300, -398, Math.PI, 4.2, 2.4); kprop(group, 'fountain-round', -322, -398, 0, 4.6, 0); kprop(group, 'fountain-center', -322, -398, 0, 4.6, 0); REGION.colliders.push({ x: RX - 322, z: RZ - 398, r: 4.8 });
  buildMijot(group);
  buildGare(group);   // gare de Castelmijot, Friche de Rouillac, Lacsérène et la 5e Arène
  buildNeige(group);
  buildSable(group);
  buildLigue(group);   // la porte aux huit badges, la Route Victoire, la caverne, le Palais de la Ligue
  buildQG(group);   // le pas de tir animé, le QG souterrain de la Team Flichte et le puits de la foreuse   // la Route 7, les Sables d'Or, la base spatiale et le Temple des Mirages
  buildFossiles(group);   // les stands du Maître des fossiles   // l'aérodrome, le Grand Nord, la Route 6, Cimegivre et l'Arène de Drake
  caveMouth(group, -192, -638, Math.PI / 2, 'grotte1'); caveMouth(group, -232, -395, -Math.PI / 2, 'grotte2');
  await T('batiments', 'Les maisons et la rivière…');
  houses(group); townProps(group); river(group); chantier(group); phasenfeld(group, 62, -728); harbour(group); buildLife();
  await T('maisons', 'Le décor…');
  // étals des revendeurs de Pokémon
  kprop(group, 'stall-green', 16, 210, 0, 4.2, 2.4); kprop(group, 'stall-red', 24, -162, 0, 4.2, 2.4); kprop(group, 'stall-red', 28, -700, 0, 4.2, 2.4);
  for (const [lx, lz, ry] of [[16, 210, 0], [24, -162, 0], [28, -700, 0], [-300, -398, Math.PI]]) { const sg = fancySign(['Revendeur', 'Je rachète vos Pokémon !'], 'marche', 4.6); sg.position.set(RX + lx, heightLocal(lx, lz) + 6.6, RZ + lz); sg.rotation.y = ry; group.add(sg); }
  decorateWorld(group);
  await bourgSol(group); townSols(group); couvreSol(group);   // Bourg-Pépère : dalles de pierre et pas japonais vers chaque maison
  await T('decor', 'Les panneaux et les habitants…');
  signpost(group, 10, 158, ['Bourg-Pépère', 'Même les Roucool font la grasse mat\'']);
  signpost(group, -12, -100, ['Galetville', 'La ville au cœur de pierre (et tendre)']);
  signpost(group, 62, -246, ['Route 2', 'Vers Port-Brume']);
  signpost(group, -10, 150, ['Route 1', 'Attention : hautes herbes !']);
  signpost(group, 50, -626, ['Port-Brume', 'Ses mouettes, ses vagues… et sa paperasse']);
  signpost(group, 74, -456, ['Pont de la Brume', 'Charge maximale : 3 Ronflex']);
  signpost(group, -40, -690, ['Route 3', 'Grotte du Mont-Éclair']);
  routeEdges(group);
  signpost(group, -176, -652, ['Grotte du Mont-Éclair', 'Prévoyez une lampe… et du courage']);
  signpost(group, -256, -380, ['Mont-Éclair', 'Ici, même les cailloux ont du courant']);
  buildTeleport(group);
  townLife(group);
  await T('habitants', 'Les arbres et les fleurs…');
  buildNature(group); hillCover(group);
  await T('nature', 'Les villages…');
  { const V = villageGroups(group); ADV.loadQ = []; let t0 = performance.now();
    for (let i = 0; i < V.queue.length; i++) {
      const a = performance.now(); V.queue[i](); const b = performance.now(); ADV.loadQ.push([i, Math.round(b - a)]);
      if (b - t0 > 40) { await new Promise(r => setTimeout(r, 0)); t0 = performance.now(); }
    }
    V.queue.length = 0; const c = performance.now(); buildCozyTrees(V.neoG); ADV.loadQ.push(['arbres', Math.round(performance.now() - c)]); setVillageStyle(V.style); }
  { const t0 = performance.now(); ADV.fences = buildFences(group); ADV.fencesMs = Math.round(performance.now() - t0); }
  doorLabels(group);
  EXTRA_LANDS.push(REGION);
  await T('villages', 'Les personnages…');
  await preloadChars([...new Set([...Object.values(C).map(c => c.model), ...VILLAGERS.map(v => v.look.model), ...CROWD_MODELS, ...WALKERS.map(w => w.look.model)])]);
  await T('persos', 'Dernières finitions…');
  await decorateArenas({ ADV, REGION, RX, RZ });   // bâtiments, rochers, cristaux, voitures… autour des 8 arènes
  REGION.group.updateMatrixWorld(true);
  freezeStyle(REGION.group); for (const r of Object.values(ROOMS)) if (r && r.group) freezeStyle(r.group);
  await T('fusion');
  mergePixHouses(group);
  await T('fusion2');
  buildFarCull(); G.mirrorHide = [REGION.group];
  await T('fin');
  ADV.ready = true;
}
/** Place les personnages de l'histoire (après le chargement d'une partie) */
/* ---------- placement propre des personnages ---------- */
const SEATS = new Map();
/** hanches du personnage dans son propre repère (null si le squelette n'est pas encore en pose assise) */
function hipLocal(cg) {
  cg.updateMatrixWorld(true); let hip = null; cg.traverse(o => { if (!hip && o.isBone && /hips|pelvis/i.test(o.name)) hip = o; });
  if (!hip) return null; const v = hip.getWorldPosition(new THREE.Vector3()).applyMatrix4(cg.matrixWorld.clone().invert());
  return v.y > 0.5 && v.y < 1.25 && v.z < -0.3 ? v : null;   // en pose assise, les hanches sont nettement en arrière
}
const SEAT_COLS = new Map();
function addSeat(d, char, hl = null) {
  const cg = char.group;
  if (SEATS.has(d.id)) { const o = SEATS.get(d.id); o.parent && o.parent.remove(o); }
  // le siège se place sous les hanches de la pose assise (les jambes pendent devant, sans le traverser) :
  // d'abord avec les mesures de l'animation « assis », puis ajusté sur le vrai squelette une fois la pose prise
  if (!hl) { hl = new THREE.Vector3(0.05, 0.92, -0.73); setTimeout(() => { if (!cg.parent || char.base !== 'sit') return; const m = hipLocal(cg); if (m && m.distanceTo(hl) > 0.04) addSeat(d, char, m); }, 1500); }
  const top = Math.max(0.4, hl.y - 0.17), pos = cg.localToWorld(new THREE.Vector3(hl.x, 0, hl.z));
  const room = d.room ? ROOMS[d.room] : null, parent = room ? room.group : REGION.group, g = new THREE.Group();
  if (d.seat === 'rocher') { const r = new THREE.Mesh(new THREE.DodecahedronGeometry(0.62, 0), mat('#9a8f80', { roughness: 0.9 })); r.scale.set(1.15, top / 0.62 * 0.5, 1.05); r.position.y = top * 0.5; r.castShadow = true; g.add(r); }
  else g.add(benchModel(top));   // un vrai banc (le modèle 3D du jeu), à la hauteur des hanches
  const local = parent.worldToLocal(pos.clone()); g.position.copy(local); g.position.y -= 0.02; g.rotation.y = cg.rotation.y; parent.add(g); SEATS.set(d.id, g);
  // le siège est solide (le PNJ l'est déjà au milieu ; un banc dépasse de chaque côté)
  const isl = room || REGION, old = SEAT_COLS.get(d.id); if (old) for (const c of old) { const i = isl.colliders.indexOf(c); if (i >= 0) isl.colliders.splice(i, 1); }
  const ax = Math.cos(cg.rotation.y), az = -Math.sin(cg.rotation.y), cols = d.seat === 'rocher' ? [{ x: pos.x, z: pos.z, r: 0.6 }] : [-0.7, 0.7].map(o => ({ x: pos.x + ax * o, z: pos.z + az * o, r: 0.42 }));
  isl.colliders.push(...cols); SEAT_COLS.set(d.id, cols);
}
/** assis sur un banc (ou une chaise) du décor : on mesure la hauteur de l'assise sous ses hanches et il s'y pose
    (le banc peut finir de se charger après lui : on réessaie quelques fois) */
function fitSeat(d, char, tries = 6) {
  setTimeout(() => {
    const g = char.group; if (!g.parent || char.base !== 'sit') return;
    g.updateMatrixWorld(true); let hip = null; g.traverse(o => { if (!hip && o.isBone && /hips|pelvis/i.test(o.name)) hip = o; });
    if (!hip) return;
    const hp = hip.getWorldPosition(new THREE.Vector3()), root = d.room && ROOMS[d.room] ? ROOMS[d.room].group : REGION.group, box = new THREE.Box3(), cands = [];
    root.traverse(o => {
      if (!o.isMesh || o.isSkinnedMesh || !o.visible || !o.geometry) return;
      for (let p = o; p; p = p.parent) if (p === g) return;
      if (o.isInstancedMesh) { if (!o.boundingBox) o.computeBoundingBox(); box.copy(o.boundingBox); } else { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.copy(o.geometry.boundingBox); }
      box.applyMatrix4(o.matrixWorld);
      if (hp.x > box.min.x && hp.x < box.max.x && hp.z > box.min.z && hp.z < box.max.z && box.max.y > g.position.y + 0.25) cands.push(o);
    });
    const hit = new THREE.Raycaster(new THREE.Vector3(hp.x, hp.y + 0.05, hp.z), new THREE.Vector3(0, -1, 0), 0, 1.5).intersectObjects(cands, false).find(h => h.point.y - g.position.y > 0.25);
    if (hit) char.reseat(hit.point.y - g.position.y); else if (tries > 1) fitSeat(d, char, tries - 1);
  }, 1500);
}
/** un objet (pilier, palmier, rocher…) occupe la place : on décale le personnage vers l'endroit libre le plus proche */
function freeAt(isl, x, z, rr = 0.55) {
  if (isl.walkable && !isl.walkable(x, z)) return false;
  for (const c of isl.colliders || []) if (c.r < 2.3 && (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + rr) ** 2) return false;   // les comptoirs (grands cercles) ne comptent pas
  for (const b of isl.boxes || []) if (x > b.x0 - rr && x < b.x1 + rr && z > b.z0 - rr && z < b.z1 + rr) return false;
  return true;
}
function nudgeFree(pos, isl) {
  if (!isl || freeAt(isl, pos.x, pos.z)) return;
  for (let r = 0.6; r <= 9; r += 0.6) for (let k = 0; k < 16; k++) {
    const a = k / 16 * TAU, x = pos.x + Math.cos(a) * r, z = pos.z + Math.sin(a) * r;
    if (freeAt(isl, x, z)) { pos.x = x; pos.z = z; pos.y = isl.interior ? isl.y : REGION.heightFn(x, z); return; }
  }
}
/** pousse un point hors des obstacles (cercles et boîtes) ; renvoie true s'il a été poussé */
function pushOut(pos, isl, rr = 0.55) {
  let moved = false;
  for (const c of isl.colliders || []) { const dx = pos.x - c.x, dz = pos.z - c.z, d2 = dx * dx + dz * dz, m = c.r + rr; if (d2 < m * m) { const d = Math.sqrt(d2) || 0.001; pos.x = c.x + dx / d * m; pos.z = c.z + dz / d * m; moved = true; } }
  for (const b of isl.boxes || []) { const x = pos.x, z = pos.z; if (x > b.x0 - rr && x < b.x1 + rr && z > b.z0 - rr && z < b.z1 + rr) { const l = x - (b.x0 - rr), r2 = b.x1 + rr - x, t = z - (b.z0 - rr), bt = b.z1 + rr - z, mn = Math.min(l, r2, t, bt); if (mn === l) pos.x = b.x0 - rr; else if (mn === r2) pos.x = b.x1 + rr; else if (mn === t) pos.z = b.z0 - rr; else pos.z = b.z1 + rr; moved = true; } }
  return moved;
}
export async function spawnNPCs() {
  for (const n of ADV.npcs) n.char.dispose();
  for (const c of ADV.crowd || []) c.dispose();
  ADV.npcs = []; ADV.byId = {}; ADV.crowd = [];
  const f = F();
  for (const d of NPC_DEFS) {
    const char = await makeChar({ ...d.look, nom: (d.title ? d.title + ' ' : '') + (d.name || '') });
    const rov = d.room && ROOMS[d.room] && ROOMS[d.room].npcAt && ROOMS[d.room].npcAt[d.id.replace(/\d+$/, '')];   // une pièce modélisée place elle-même ses PNJ (derrière le comptoir)
    let [lx, lz, ry] = rov || d.at; if (d.beach !== undefined) lz = sandZ(d.bx ?? lx, d.beach) + (d.beachDz || 0);
    char.group.position.copy(d.room ? ROOMS[d.room].toWorld(lx, lz) : L(lx, lz)); char.group.rotation.y = ry;
    if (d.dy) char.group.position.y += d.dy; if (d.sitStyle) char.sitStyle = d.sitStyle; if (d.pose) char.setBase(d.pose);
    if (d.seat) addSeat(d, char);
    else if (d.pose === 'sit') { const k = d.sitShift ?? 0.68; char.group.position.x += Math.sin(ry) * k; char.group.position.z += Math.cos(ry) * k; fitSeat(d, char); }   // assis sur un banc : les hanches (0,73 m derrière les pieds) tombent sur l'assise
    else if (!d.pose && !rov) nudgeFree(char.group.position, d.room ? ROOMS[d.room] : REGION);
    const npc = { ...d, char, home: char.group.position.clone(), ry };
    if (d.when && !d.when(f)) char.group.visible = false;
    ADV.npcs.push(npc); ADV.byId[d.id] = npc;
  }
  // villageois en promenade
  for (const w of WALKERS) {
    const char = await makeChar({ ...w.look, nom: (w.title ? w.title + ' ' : '') + (w.name || '') }); const [lx, lz] = w.path[0]; char.group.position.copy(L(lx, lz));
    const npc = { ...w, char, ry: 0, wander: 1, pause: Math.random() * 2, talk: n => talk(n, n.lines) };
    ADV.npcs.push(npc); ADV.byId[w.id] = npc;
  }
  await qgSceneChars(makeChar, C);   // Toji pour les scènes de la foreuse
  // public des Arènes, sur les gradins
  const R = rnd(5);
  for (const ar of [ROOMS.arene, ROOMS.arene2, ROOMS.arene5]) if (ar && ar.stands) for (const [sx, h] of ar.stands) for (let i = 0; i < (ar.crowdN || 4); i++) {
    const model = CROWD_MODELS[Math.floor(R() * CROWD_MODELS.length)], col = CROWD_COLS[Math.floor(R() * CROWD_COLS.length)];
    const colors = { White: col, LightBrown: col, Purple: col, Shirt: col, Dress: col, Orange: col, Worker_Vest: col, LightGreen: col };
    const char = await makeChar({ model, colors, scale: 0.9 + R() * 0.12 });
    char.group.position.copy(ar.toWorld(sx, -13 + i * 4.2 + R() * 1.2)); char.group.position.y += h; char.group.rotation.y = sx < 0 ? Math.PI / 2 : -Math.PI / 2;
    char.room = ar; ADV.crowd.push(char);
  }
  buildConvos(ADV.npcs);   // habitants qui discutent entre eux (pnj-vie.js)
  syncWorld();
}
export function zoneAt(x, z) {
  const lx = x - RX, lz = z - RZ;
  if (lx > PLANET_X) return planetZone(lx, lz);
  if (lx < LIGUE_X) return ligueZone(lx, lz);
  const gz = gareZone(lx, lz) || neigeZone(lx, lz); if (gz) return gz;
  if (lx < -300 && lz > -40 && lz < 60) return 'Castelmijot';
  if (lx < -300 && lz > -200 && lz <= -40) return 'Route 4';
  if (lz > 160) return 'Bourg-Pépère';
  if (lz > -104) return 'Route 1';
  if (lx < -230 && lz > -480 && lz < -296) return 'Mont-Éclair';
  if (lx < -32 && lz < -600) return 'Route 3';
  if (lz < -625) return 'Port-Brume';
  if (lz < -236 && lx > 40) return 'Route 2';
  return 'Galetville';
}
let bumpT = 0, popT = 0;
/* gazon 3D (gazon.js) : seulement sur l'herbe, pas sous les bâtiments */
let gazonOn = false, gazonLoading = false, GAZON_REGION = null;
/** gazon 3D : pas sur les dalles ni les chemins ; il se raréfie en approchant du gravier */
const gazonOk = (lx, lz) => { const gk = groundKind(RX + lx, RZ + lz, REGION); if (gk !== 'herbe' && !(gk === 'pierre' && (lx < LIGUE_X ? ligueLawn(lx, lz) : hillGrass(lx, lz)))) return false;   // Route Victoire : le gazon monte aussi sur les collines herbeuses
  const gw = gravelW(lx, lz); if (gw > 0.2) { const r = Math.abs(Math.sin(lx * 12.9898 + lz * 78.233) * 43758.5453) % 1; if (r < (gw - 0.2) / 0.55) return false; }
  const x = RX + lx, z = RZ + lz; for (const b of REGION.boxes) if (x > b.x0 - 0.6 && x < b.x1 + 0.6 && z > b.z0 - 0.6 && z < b.z1 + 0.6) return false; return true; };
export function updateAdventure(dt, p) {
  if (ADV.active && p) {
    { const b6 = !!(F() && F().badge6); for (const n of ADV.npcs) if (n.ctv && !n.camHid) n.char.group.visible = b6; }   // le vendeur de CT apparaît avec le 6e badge
    { const s = ADV.byId && ADV.byId.seraphine; if (s) s.char.group.visible = !!(F() && F().ligue); }   // Séraphine arrive dès que la Ligue est vaincue
    const area = p.island && p.island.interior ? p.island : null;
    for (const n of ADV.npcs) { const g = n.char.group.position; setCharActive(n.char, (n.room ? ROOMS[n.room] : null) === area && (area || (g.x - p.tpos.x) ** 2 + (g.z - p.tpos.z) ** 2 < (n.villager ? 140 * 140 : 230 * 230))); }
    for (const c of ADV.crowd || []) setCharActive(c, c.room === area);
    if (!GAZON_REGION) GAZON_REGION = { RX, RZ, h: heightLocal, ok: gazonOk };
    if (!gazonOn) { gazonOn = true; initGazon(scene, GAZON_REGION); }
    { const isl = !area && p.island && p.island !== REGION && p.island.gazonCtx ? p.island : null;   // sur une île verte : le gazon la suit, son herbe procédurale est masquée
      GAZON_ISL.isl = isl && p.mode !== 'boat' ? isl : null;
      updateGazon(p.tpos.x, p.tpos.z, !CABLE.ride && (isl ? p.mode !== 'boat' : !area && p.island === REGION && p.mode !== 'boat' && VILLAGE.style !== 'ancien'), isl ? isl.gazonCtx : GAZON_REGION); }   // en téléphérique : pas de gazon (il suivrait la cabine en l'air)
    cullChunks(p); cullZones(camera.position, !area); cullFar(); montagnesUpdate(); hillCoverUpdate(!area && p.island === REGION && VILLAGE.style !== 'ancien'); G.fogD = area ? 0 : (p.mode === 'boat' || (p.island && p.island !== REGION)) ? 0.00034 : 0.0021;   // brume de distance : les lointains se fondent dans le ciel
    if (ADV.fogD != null) G.fogD = ADV.fogD;   // vol au-dessus des nuages : on voit loin
  } else if (p && !ADV.active) {   // mode libre (îles) : gazon 3D sur les îles vertes
    const isl = p.island && p.island.gazonCtx ? p.island : null;
    if (isl && !gazonOn && !gazonLoading) { gazonLoading = true; loadGazon().then(() => { initGazon(scene, isl.gazonCtx); gazonOn = true; }); }
    GAZON_ISL.isl = gazonOn && isl && p.mode !== 'boat' ? isl : null;
    if (gazonOn) updateGazon(p.tpos.x, p.tpos.z, !!GAZON_ISL.isl, isl ? isl.gazonCtx : undefined);
  } else if (ADV.ready) { GAZON_ISL.isl = null; updateGazon(0, 0, false); cullChunks({}); cullZones(camera.position, true); cullFar(); }   // écran titre, création du perso : on ne dessine pas non plus le décor lointain
  updateChars(dt);
  if (!ADV.active || !p) return;
  for (const s of ADV.spin || []) s.rotation.y += dt * 0.8;
  for (const f of ADV.flames) f.scale.set(1 + Math.sin(G.time * 9 + f.position.z) * 0.12, 1 + Math.sin(G.time * 13 + f.position.x) * 0.18, 1);
  animateRooms(G.time); updateLife(dt, p); updateObjective(dt, p); updatePuzzles(dt, p); updateChampions(dt, p); updateMint(dt, p); updateIntroStage(dt); updateMons(dt, camera.position, p.island === REGION); gareUpdate(dt, p); neigeUpdate(dt, p); sableUpdate(dt, p); fossilesUpdate(dt, p); qgUpdate(dt, p); ligueUpdate(dt, p);
  for (const r of ADV.rotors || []) r.rotation.z += dt * 1.3;
  for (const o of ADV.portals || []) { if (o.beam) { const k = 0.75 + Math.sin(G.time * 2.2) * 0.25; o.beam.material.opacity = 0.2 * k; o.core.material.opacity = 0.45 * k; o.beam.rotation.y += dt * 0.4; continue; } if (o.top) { o.top.rotation.y += dt * 1.2; o.top.position.y = 17.6 + Math.sin(G.time * 1.6 + o.k) * 0.4; o.halo.position.y = o.top.position.y; o.halo.material.opacity = 0.7 + Math.sin(G.time * 3 + o.k) * 0.2; continue; } o.rune.rotation.y += dt * 0.6; o.col.material.opacity = 0.1 + Math.sin(G.time * 2 + o.ph) * 0.05; o.crystals.forEach((c, i) => { const a = G.time * 0.9 + i * TAU / 3; c.position.set(Math.cos(a) * 2.2, 1.6 + Math.sin(G.time * 2 + i) * 0.35, Math.sin(a) * 2.2); c.rotation.y += dt * 2; }); }
  if (ADV.teleOrb) ADV.teleOrb.scale.setScalar(1 + Math.sin(G.time * 4) * 0.15);
  for (const b of ADV.blades || []) b.rotation.z += dt * 0.6;
  for (const f of ADV.gymFx || []) f(G.time);
  if (ADV.doorHalos) { const k = 0.38 + 0.22 * Math.sin(G.time * 2.4); for (const m of ADV.doorHalos) m.opacity = k; }
  for (const da of ADV.doorAnims || []) {
    const near = p.island === REGION && (p.tpos.x - da.x) ** 2 + (p.tpos.z - da.z) ** 2 < 42;
    const k0 = da.k; da.k += ((near ? 1 : 0) - da.k) * Math.min(1, dt * 6);
    if (Math.abs(da.k - k0) > 1e-4) { for (const l of da.leaves) l.piv.rotation.y = -l.sx * da.k * 1.45; if (k0 < 0.05 && da.k >= 0.05 && Sound.sfx) Sound.sfx('door', 0.25); }
  }
  if (ADV.orb && ADV.machine.visible) { const k = 1 + Math.sin(G.time * 5) * 0.12; ADV.orb.scale.setScalar(k); ADV.orb.rotation.y += dt; }
  // le public de l'Arène s'enflamme de temps en temps
  if (p.island && p.island.stands) for (const c of ADV.crowd) if (c.room === p.island && Math.random() < dt * 0.25) c.play(Math.random() < 0.7 ? 'cheer' : 'wave');
  // le joueur : marche / course / repos selon sa vitesse
  const tr = p.trainer;
  if (tr.setBase && !CABLE.ride && !ADV.ride) {
    const sp = ADV.lastPos ? Math.hypot(p.tpos.x - ADV.lastPos.x, p.tpos.z - ADV.lastPos.z) / Math.max(dt, 1e-4) : 0;
    ADV.lastPos = (ADV.lastPos || new THREE.Vector3()).copy(p.tpos);
    tr.setBase(sp > 11 ? 'run' : sp > 1.2 ? 'walk' : 'idle');
  }
  // PNJ qui marchent
  for (const n of ADV.npcs) {
    if (n.walk) {
      const g = n.char.group, dx = n.walk.x - g.position.x, dz = n.walk.z - g.position.z, d = Math.hypot(dx, dz);
      const near = n.wander && (Math.hypot(p.tpos.x - g.position.x, p.tpos.z - g.position.z) < 5 || (ADV.lock && ADV.talking === n));
      if (near) { n.char.setBase('idle'); n.char.lookAt(p.tpos.x, p.tpos.z); }
      else if (d < 0.4) { const r = n.walk.res; n.walk = null; n.char.setBase('idle'); r(); }
      else {
        if (n.wander) n.char.setBase(n.walk.speed > 8 ? 'run' : 'walk'); const st = Math.min(d, n.walk.speed * dt);
        const ox = g.position.x, oz = g.position.z; g.position.x += dx / d * st; g.position.z += dz / d * st;
        if (n.wander) {   // contourne les obstacles en glissant le long, comme le joueur
          const isl = n.room ? ROOMS[n.room] : REGION; if (isl && pushOut(g.position, isl)) { const prog = Math.hypot(n.walk.x - g.position.x, n.walk.z - g.position.z); n.stuckT = (n.stuckT || 0) + (prog > d - st * 0.2 ? dt : 0); if (n.stuckT > 1.5) { n.stuckT = 0; const r = n.walk.res; n.walk = null; n.char.setBase('idle'); r(); } }
        }
        g.position.y = groundOf(n, g.position.x, g.position.z); g.rotation.y = Math.atan2(g.position.x - ox || dx, g.position.z - oz || dz);
        if (n.wander) { n.stepT = (n.stepT || 0) + dt; const gap = n.walk && n.walk.speed > 8 ? 0.3 : 0.46; if (n.stepT > gap) { n.stepT = 0; const dd = Math.hypot(p.tpos.x - g.position.x, p.tpos.z - g.position.z); if (dd < 15 && g.visible) Sound.step(groundKind(g.position.x, g.position.z, n.room ? ROOMS[n.room] : REGION), 0.55 * (1 - dd / 15)); } }
      }
    } else if (n.wander) {
      // promeneur : s'arrête quand le joueur est tout près, sinon continue son tour
      const g = n.char.group, d = Math.hypot(p.tpos.x - g.position.x, p.tpos.z - g.position.z);
      if (d < 5 || ADV.lock) { if (d < 5) n.char.lookAt(p.tpos.x, p.tpos.z); }
      else if ((n.pause -= dt) <= 0) { n.k = ((n.k ?? 0) + 1) % n.path.length; const [lx, lz] = n.path[n.k]; n.pause = 1e9; walkTo(n, lx, lz, n.speed).then(() => { n.pause = 1 + Math.random() * 3; }); }
    } else if (!ADV.lock && !n.trainer && !n.pose) {
      // regarde le joueur quand il passe à côté
      const g = n.char.group, d = Math.hypot(p.tpos.x - g.position.x, p.tpos.z - g.position.z);
      const target = d < 4.5 ? Math.atan2(p.tpos.x - g.position.x, p.tpos.z - g.position.z) : n.ry;   // plus loin, seule la tête suit le joueur (pnj-vie.js)
      let a = target - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); g.rotation.y += a * Math.min(1, dt * 4);
    }
  }
  updateVie(dt, p);   // regards, bulles, salutations, conversations entre habitants (pnj-vie.js)
  // le joueur ne traverse pas les personnages
  if (!ADV.lock && !document.body.classList.contains('in-battle')) for (const n of ADV.npcs) {
    const g = n.char.group; if (!g.visible || !n.char.active) continue; const dx = p.tpos.x - g.position.x, dz = p.tpos.z - g.position.z, d2 = dx * dx + dz * dz, m = n.pose ? 0.95 : 0.8;
    if (d2 < m * m && Math.abs(p.tpos.y - g.position.y) < 2) { const d = Math.sqrt(d2) || 0.001, nx = g.position.x + dx / d * m, nz = g.position.z + dz / d * m; const isl = p.island; if (!isl || !isl.blocked || !isl.blocked(nx, nz)) { p.tpos.x = nx; p.tpos.z = nz; } }   // jamais poussé hors de la carte
  }
  // filet de sécurité : un verrou resté actif sans dialogue ni combat se libère tout seul
  if (ADV.lock && !DLG.open && !document.body.classList.contains('in-battle') && !(document.getElementById('advFade') || {}).classList?.contains('on')) { if ((ADV.lockT = (ADV.lockT || 0) + dt) > 8) { ADV.lock = false; ADV.lockT = 0; } } else ADV.lockT = 0;
  // filet de sécurité : dernier endroit praticable connu
  if (!document.body.classList.contains('in-battle') && !ADV.lock && p.island && p.island.walkable) {
    if (p.island.walkable(p.tpos.x, p.tpos.z)) { ADV.safe = (ADV.safe || new THREE.Vector3()).copy(p.tpos); ADV.safeIsl = p.island; ADV.stuckT = 0; }
    else if ((ADV.stuckT = (ADV.stuckT || 0) + dt) > 0.35) {
      if (ADV.safe && ADV.safeIsl === p.island) p.tpos.copy(ADV.safe);
      else { const s = nearestWalkable(p.island, p.tpos.x, p.tpos.z); if (s) { p.tpos.x = s[0]; p.tpos.z = s[1]; p.tpos.y = p.island.heightFn ? p.island.heightFn(s[0], s[1]) : p.tpos.y; } }   // pas de point sûr connu ici : on cherche le sol praticable le plus proche
      p.tvy = 0; ADV.stuckT = 0;
    }
  }
  // en combat : les passants trop près de la caméra s'effacent (ils ne bouchent plus la vue)
  const inB = document.body.classList.contains('in-battle');
  for (const n of ADV.npcs) {
    const g = n.char.group;
    if (inB) { if (g.visible && n.char !== ADV.fightChar && camera.position.distanceTo(g.position) < 9) { g.visible = false; n.camHid = true; } }
    else if (n.camHid) { g.visible = true; n.camHid = false; }
  }
  // Pokémon sauvages dans les hautes herbes
  popT -= dt; if (popT <= 0) { popT = 2; populatePatches(REGION, p); if (p.island && p.island !== REGION && p.island.patches && p.island.patches.length) populatePatches(p.island, p); }
  if (p.island && p.island.cave && ROOMS._lamp) { ROOMS._lamp.position.set(p.tpos.x, p.tpos.y + 9, p.tpos.z + 2); ROOMS._lamp.intensity = 55; ROOMS._lamp.distance = 42; }
  // portes : on entre / on sort en marchant
  ADV.doorT -= dt;
  if (!ADV.lock && ADV.doorT <= 0 && !X.blocked() && p.mode !== 'boat') {
    const isl = p.island;
    if (isl && isl.interior) {
      if (!isl.noFrontExit && p.tpos.z - isl.z > isl.d / 2 + 0.1) goOut(p);
      for (const L of isl.links || []) if ((p.tpos.x - L.x) ** 2 + (p.tpos.z - L.z) ** 2 < L.r * L.r) { if (L.out) goOut(p, L.out); else if (L.dest) goRoom(p, L.dest); break; }
    }
    else for (const d of ADV.doors) if ((p.tpos.x - d.x) ** 2 + (p.tpos.z - d.z) ** 2 < 4.4) { goIn(p, d.room); break; }
  }
  // zone (bannière + musique)
  const z = ADV.rideZone ? ADV.rideZone : CABLE.ride ? 'Téléphérique du Mont-Éclair' : p.mode === 'boat' ? 'En mer' : p.island && (p.island.interior || p.island !== REGION) ? p.island.name : zoneAt(p.tpos.x, p.tpos.z);   // en mer / sur une île de l'archipel
  if (z !== ADV.zone) {
    if (/^Lumibrise/.test(z || '') && !/^Lumibrise/.test(ADV.zone || '') && !ADV.teleHint) { ADV.teleHint = true; setTimeout(() => X.toast('🌀 Une Tour de Téléportation est juste à côté de la fusée (la colonne de lumière violette) : Alakazam te ramène sur Terre en un clin d’œil !', 5200), 2500); }
    ADV.zone = z; showBanner(z);
    const f = F(); if (f && TOWNS.some(t => t.id === z)) { f.villes = f.villes || []; if (!f.villes.includes(z)) { f.villes.push(z); if (z !== 'Bourg-Pépère') X.toast(`✨ ${z} est maintenant une destination du Téléporteur !`, 3200); } }
  }
  // dresseurs qui repèrent le joueur
  if (!ADV.lock && !X.blocked() && p.island === REGION || (p.island && p.island.interior && !ADV.lock && !X.blocked())) {
    for (const n of ADV.npcs) {
      if (!n.trainer || P().adv.defeated.includes(n.id) || !n.char.group.visible) continue;
      if (n.leader) continue;
      if (p.island && p.island.puzzle && !p.island.puzzle.done && p.tpos.z - p.island.z > p.island.puzzle.gateZ) continue;   // derrière la porte de l'énigme : on ne se voit pas
      const g = n.char.group, dx = p.tpos.x - g.position.x, dz = p.tpos.z - g.position.z, d = Math.hypot(dx, dz);
      if (d > 13) continue;
      let a = Math.atan2(dx, dz) - g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a));
      if (Math.abs(a) < 0.5 && F().starter) { trainerSpotted(n); break; }
    }
    // obstacles qui parlent (Margot, le garde, les travaux)
    bumpT -= dt;
    if (ADV.bump && bumpT <= 0) {
      const who = ADV.bump; ADV.bump = null; bumpT = 3;
      if (who === 'travaux') X.toast('🚧 La Route 2 est en travaux… Reviens à la prochaine mise à jour !', 3500);
      else if (ADV.byId[who]) runNPC(ADV.byId[who]);
    }
  }
  ADV.bump = null;
}
function showBanner(z) {
  const b = $('advZone'); if (!b) return; b.textContent = z; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show');
}
async function trainerSpotted(n) {
  ADV.lock = true; const p = P();
  n.char.emote('!'); Sound.jingle ? Sound.sfx('pop', 0.6) : 0; await wait(700);
  const g = n.char.group, dx = p.tpos.x - g.position.x, dz = p.tpos.z - g.position.z, d = Math.hypot(dx, dz);
  const mate = n.duo && ADV.byId[n.duo] && ADV.byId[n.duo].char.group.visible ? ADV.byId[n.duo] : null, k = (d - 3.2) / d;
  await Promise.all([walkW(n, g.position.x + dx * k, g.position.z + dz * k, 7), mate ? walkW(mate, mate.char.group.position.x + dx * k, mate.char.group.position.z + dz * k, 7) : null]);
  await runTrainer(n);
}
async function runTrainer(n) {
  const p = P(); ADV.lock = true; face(n);
  try {
    if (teamOf(p).every(m => m.hp <= 0)) { await talk(n, ['Tes Pokémon sont K.O. ! Va d\'abord les soigner, voyons.']); return; }
    if (n.leader && n.room && ROOMS[n.room]) {   // comme dans les jeux : on se retrouve au milieu du terrain, face au Champion
      await fade(true); const rm = ROOMS[n.room]; p.tpos.copy(rm.toWorld(0, 6)); p.tvy = 0; p.tyaw = Math.PI; face(n); p.camYaw = 0.35; p.camPitch = 0.3; p.camDist = 12; X.snapCam && X.snapCam(); await fade(false);
    } else if (n.room && ROOMS[n.room] && /^arene/.test(n.room) && n.home) {   // dresseurs d'Arène : on se bat sur le terrain, face à eux (jamais à l'entrée)
      await fade(true); const rm = ROOMS[n.room], g = n.char.group;
      n.walk = null; g.position.copy(n.home); g.rotation.y = n.ry;
      const sx = Math.abs(n.home.x - rm.x) > 3 ? -Math.sign(n.home.x - rm.x) : 0, ux = sx || Math.sin(n.ry), uz = sx ? 0 : Math.cos(n.ry);   // on se place en travers du terrain, face au dresseur
      let px = n.home.x + ux * 12, pz = n.home.z + uz * 12;
      if (rm.walkable && !rm.walkable(px, pz)) { const q = nearestWalkable(rm, px, pz); if (q) { px = q[0]; pz = q[1]; } }
      p.tpos.x = px; p.tpos.z = pz; p.tvy = 0; p.tyaw = Math.atan2(n.home.x - px, n.home.z - pz); face(n);
      p.camYaw = p.tyaw + Math.PI + 0.35; p.camPitch = 0.3; p.camDist = 12; X.snapCam && X.snapCam(); await fade(false);
    }
    if (n.trainer.scene) await duoScene(n, n.trainer.scene); else if (typeof n.trainer.intro === 'function') await n.trainer.intro(n); else await talk(n, n.trainer.intro);
    closeDialog();
    ADV.fightChar = n.char;
    const won = await startTrainerBattle({ stay: !!n.leader, still: !!n.still, leader: !!n.leader, tier: n.trainer.tier, aceLine: n.trainer.aceLine, aura: n.trainer.aura, onLine: l => { if (/OWEN/.test(l)) owenJump(); },
      name: n.trainer.battleName || n.name, title: n.trainer.battleTitle ?? n.title, npc: n.char, npc2: n.duo && ADV.byId[n.duo] && ADV.byId[n.duo].char.group.visible ? ADV.byId[n.duo].char : null, team: n.trainer.team, prize: n.trainer.prize, lose: n.trainer.lose, win: n.trainer.win });
    if (won) {
      p.adv.defeated.push(n.id);
      if (n.leader) await leaderWon(n);
      if (n.duo) p.adv.defeated.push(n.duo);
      if (n.trainer.loseScene) await duoScene(n, n.trainer.loseScene);
      if (n.onWin) { await n.onWin(n); }
      if (n.trainer.leave) {   // les sbires détalent
        closeDialog(); const pair = [n, ADV.byId[n.duo]].filter(Boolean);
        await Promise.race([Promise.all(pair.map(m => { const g = m.char.group.position, dx = g.x - p.tpos.x, dz = g.z - p.tpos.z, d = Math.hypot(dx, dz) || 1; return walkW(m, g.x + dx / d * 14, g.z + dz / d * 14, 11); })), wait(2200)]);
        for (const m of pair) { m.char.group.visible = false; m.walk = null; }
      }
    }
    X.saveGame();
  } finally { closeDialog(); ADV.lock = false; }
}
async function leaderWon(n) {
  const p = P(), f = F(), b = n.badge; face(n);
  f[b.flag] = true; if (!p.adv.badges.includes(b.id)) p.adv.badges.push(b.id); Sound.jingle && Sound.jingle('lot'); X.confetti && X.confetti();
  await badgeAward(b.id);   // le badge apparaît en grand
  await say(null, `🏅 ${pname()} reçoit le {b}${b.name}{/b} de ${n.name.replace(/ «.*$/, '')} !`);
  { const cap = levelCap(p); await say(null, cap < 100 ? `📈 Le plafond de niveau passe à {b}Nv. ${cap}{/b} : tes Pokémon peuvent de nouveau progresser !` : '📈 Plus aucun plafond de niveau : tes Pokémon peuvent monter jusqu\'au niveau 100 !'); }
  const lines = b.lines || (b.id === 'galet' ? ['Avec ce badge, l\'Agent Bastien te laissera passer vers la Route 2, au nord-est de la ville.', 'Et prends ça aussi : 3 {b}Super Balls{/b}. Elles attrapent mieux que les Poké Balls. Presque aussi bien que moi au ping-pong.']
    : b.id === 'ressac' ? ['Et voici 5 {b}Super Balls{/b} pour la route. Elles flottent, en plus. Pratique.', 'La Team Pflicht a été vue à l\'ouest, vers la {b}grotte du Mont-Éclair{/b}, sur la Route 3. Le garde-côte te laissera passer maintenant.']
    : ['Et 5 {b}Super Balls{/b} pour toi. Chargées à bloc.', 'La Team Pflicht prépare quelque chose sur une île au large. Il te faudra un {b}bateau{/b}… À suivre !']);
  await talk(n, lines, 'wave');
  for (const [k, v] of Object.entries(b.reward || {})) p.balls[k] = (p.balls[k] || 0) + v;
  X.toast(`🏅 ${b.name} obtenu ! (${p.adv.badges.length}/8)`, 4000); X.updateHUD(true);
  if (b.after) await b.after(n);
}
/** Lance le dialogue d'un PNJ */
async function runNPC(n) {
  if (ADV.lock) return;
  if (n.trainer) { if (P().adv.defeated.includes(n.id)) { ADV.lock = true; face(n); try { if (typeof n.trainer.after === 'function') await n.trainer.after(n); else await talk(n, n.trainer.after || (n.leader ? ['Tu as le ' + n.badge.name + ' ! Je suis fier de toi. Et un peu vexé. Surtout vexé.'] : ['Bien joué !'])); } finally { closeDialog(); ADV.lock = false; } return; } return runTrainer(n); }
  ADV.lock = true; ADV.talking = n; face(n); if (n.char) n.char.talking = true;
  try { await n.talk(n); } finally { closeDialog(); ADV.lock = false; ADV.talking = null; if (n.char) n.char.talking = false; X.updateHUD(true); }
}
/** Prompt « Appuyer sur E » */
export function advPrompt(p) {
  ADV.near = null;
  let best = null, bd = 1;
  // portée normale 4,6 m ; derrière un comptoir (vendeurs, infirmières) on peut parler de plus loin
  for (const n of ADV.npcs) { if (!n.char.group.visible) continue; const g = n.char.group.position, r = n.reach || (/^(vendeur|joelle|soin|capa|rachat)/.test(n.id) ? 7.5 : 4.6), d = ((g.x - p.tpos.x) ** 2 + (g.z - p.tpos.z) ** 2) / (r * r); if (d < bd) { bd = d; best = n; } }
  if (best) { ADV.near = { npc: best }; return `<kbd>E</kbd> Parler à <b>${best.title ? best.title + ' ' : ''}${best.name}</b>`; }
  for (const s of ADV.signs) if ((s.x - p.tpos.x) ** 2 + (s.z - p.tpos.z) ** 2 < (s.r ? s.r * s.r : 10)) { ADV.near = { sign: s }; return s.prompt ? `<kbd>E</kbd> ${s.prompt}` : s.mon ? `<kbd>E</kbd> Regarder <b>${s.mon}</b>` : '<kbd>E</kbd> Lire le panneau'; }
  return null;
}
export function advInteract() {
  if (!ADV.near || ADV.lock) return false;
  if (ADV.near.npc) { runNPC(ADV.near.npc); return true; }
  if (ADV.near.sign) { const sg = ADV.near.sign; (async () => { ADV.lock = true; try { if (sg.act) await sg.act(); else for (const l of sg.lines) await say(null, l); } finally { closeDialog(); ADV.lock = false; } })(); return true; }
  return false;
}

/* ---------- intérieurs : entrer, sortir ---------- */
function fade(on) {
  let f = $('advFade'); if (!f) { f = el('div'); f.id = 'advFade'; document.body.appendChild(f); }
  f.classList.toggle('on', on); return wait(on ? 280 : 120);
}
function setRoom(p, room) { p.island = room || REGION; showRooms(room || null); roomLight(room || null); G.cave = !!(room && room.dark); ADV.lastPos = null; }
async function goIn(p, id) {
  const room = ROOMS[id]; if (!room) return;
  ADV.lock = true; ADV.doorT = 1.2; Sound.sfx && Sound.sfx('door', 0.5);
  try {
    await fade(true);
    setRoom(p, room); p.tpos.set(room.entry.x, room.y, room.entry.z); p.tvy = 0;
    p.tyaw = room.spawnYaw ?? Math.PI; p.camYaw = 0; p.camPitch = room.camPitch || 0.55; p.camDist = room.camDist || 13; X.snapCam && X.snapCam();
    await fade(false);
  } finally { ADV.lock = false; }
}
async function goRoom(p, dest) {
  const room = ROOMS[dest.room]; if (!room) return;
  ADV.lock = true; ADV.doorT = 1.4; Sound.sfx && Sound.sfx('drop', 0.5);
  try {
    await fade(true);
    setRoom(p, room); p.tpos.copy(room.toWorld(dest.lx, dest.lz)); p.tvy = 0; p.tyaw = dest.yaw ?? Math.PI;
    p.camYaw = 0; p.camPitch = room.camPitch || 0.55; p.camDist = room.camDist || 13; X.snapCam && X.snapCam();
    await fade(false);
  } finally { ADV.lock = false; }
}
async function goOut(p, doorId) {
  const room = p.island, door = ADV.doorOf[doorId || room.id]; if (!door) return;
  ADV.lock = true; ADV.doorT = 1.2; Sound.sfx && Sound.sfx('door', 0.5);
  try {
    await fade(true);
    setRoom(p, null); p.tpos.copy(L(door.out.lx, door.out.lz)); p.tvy = 0;
    p.tyaw = door.ry; p.camYaw = door.ry; p.camPitch = 0.3; p.camDist = 10; X.snapCam && X.snapCam();
    await fade(false);
  } finally { ADV.lock = false; }
}
/** Nouvelle partie : on se réveille dans sa chambre */
export function placeStart(p) { setRoom(p, ROOMS.maison_joueur); p.tpos.copy(ROOMS.maison_joueur.toWorld(-7.5, -2.5)); p.tyaw = 0.9; p.camYaw = 0; p.camPitch = 0.55; p.camDist = 13; }
/** Chargement : remet le joueur dans la pièce où il était */
export function restoreRoom(p, id) { setRoom(p, id && ROOMS[id] ? ROOMS[id] : null); if (p.island.interior) { p.camYaw = 0; p.camPitch = p.island.camPitch || 0.55; p.camDist = p.island.camDist || 13; }
  // une ancienne sauvegarde peut tomber dans un endroit devenu inaccessible (la carte a changé) : on replace le joueur devant son Centre
  if (!p.island.interior && REGION.blocked(p.tpos.x, p.tpos.z)) { const id = (HEALS[p.adv.heal] || HEALS.maison)[0], d = ADV.doorOf[id] || ADV.doorOf.maison_joueur; if (d) { p.tpos.copy(L(d.out.lx, d.out.lz)); p.tyaw = d.ry; p.camYaw = d.ry; } }
  ADV.bump = null;
}
export function leaveRooms() { showRooms(null); roomLight(null); }

/* ---------- création du dresseur : devant sa maison ---------- */
export function startPosition() { const h = ADV.homes.joueur || { lx: -34, lz: 246, d: 12 }; return L(h.lx, h.lz + h.d / 2 + 3.5); }
/* =====================================================================
   INTRODUCTION : le Prof. Fougère te présente le monde des Pokémon,
   sur une estrade lumineuse, avec un Évoli… comme dans les vrais jeux
   ===================================================================== */
let STAGE = null;
function introStage() {
  if (STAGE) { STAGE.g.visible = true; return STAGE; }
  const O = new THREE.Vector3(2500, 300, -3400), g = new THREE.Group(); g.position.copy(O); scene.add(g);
  // fond en dégradé lumineux (ciel du matin) + halo derrière le professeur
  const sky = canvasTex(64, 512, (c, W, H) => { const gr = c.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#3d8ff0'); gr.addColorStop(0.3, '#8fcaff'); gr.addColorStop(0.47, '#e8f6ff'); gr.addColorStop(0.55, '#fff3d6'); gr.addColorStop(0.7, '#ffd99a'); gr.addColorStop(1, '#ff9f55'); c.fillStyle = gr; c.fillRect(0, 0, W, H); });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(48, 32, 18), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, toneMapped: false })); dome.userData.noToon = true; g.add(dome);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, opacity: 0.85, depthWrite: false, fog: false })); halo.scale.set(26, 26, 1); halo.position.set(0, 4, -12); halo.userData.noToon = true; g.add(halo);
  // estrade blanche, liseré doré, grande Poké Ball au sol
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(6.5, 7, 0.6, 64), new THREE.MeshStandardMaterial({ color: '#f6f3ea', roughness: 0.45 })); disc.position.y = -0.3; disc.receiveShadow = true; g.add(disc);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(6.55, 0.14, 8, 64).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#e8b830', metalness: 0.7, roughness: 0.3 })); rim.position.y = 0.01; g.add(rim);
  const ballTex = canvasTex(512, 512, (c, W, H) => { const r = W / 2 - 10; c.translate(W / 2, H / 2); c.fillStyle = 'rgba(227,53,13,.22)'; c.beginPath(); c.arc(0, 0, r, Math.PI, 0); c.fill(); c.strokeStyle = 'rgba(40,40,60,.25)'; c.lineWidth = 16; c.beginPath(); c.arc(0, 0, r, 0, Math.PI * 2); c.stroke(); c.beginPath(); c.moveTo(-r, 0); c.lineTo(r, 0); c.stroke(); c.beginPath(); c.arc(0, 0, 60, 0, Math.PI * 2); c.stroke(); });
  const deco = new THREE.Mesh(new THREE.CircleGeometry(5.6, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: ballTex, transparent: true, depthWrite: false })); deco.position.y = 0.02; deco.userData.noToon = true; g.add(deco);
  // petites lumières qui flottent (bokeh)
  const n = 70, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = Math.random() * TAU, r = 8 + Math.random() * 26; pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.random() * 14 - 2; pos[i * 3 + 2] = Math.sin(a) * r - 6; }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const bokeh = new THREE.Points(pg, new THREE.PointsMaterial({ map: glowTex, color: '#fff4c8', size: 1.4, transparent: true, opacity: 0.8, depthWrite: false, fog: false })); bokeh.userData.noToon = true; g.add(bokeh);
  STAGE = { g, O, bokeh }; return STAGE;
}
const SP = (x, y, z) => STAGE.O.clone().add(new THREE.Vector3(x, y, z));
function cineShot(px, py, pz, lx, ly, lz, snap) { ADV.cine = { pos: SP(px, py, pz), look: SP(lx, ly, lz), snap: !!snap }; }
/** la Poké Ball lancée par le professeur, puis l'apparition du Pokémon */
async function introSendOut(from, to, dex) {
  const ball = new THREE.Group(), r = 0.22;
  ball.add(new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, TAU, 0, Math.PI / 2), mat('#e3350d', { roughness: 0.3 })), new THREE.Mesh(new THREE.SphereGeometry(r, 16, 8, 0, TAU, Math.PI / 2, Math.PI / 2), mat('#ffffff', { roughness: 0.3 })));
  scene.add(ball); Sound.throw && Sound.throw();
  const t0 = performance.now(), dur = 650;
  await new Promise(res => { const step = () => { const k = Math.min(1, (performance.now() - t0) / dur); ball.position.lerpVectors(from, to, k); ball.position.y += Math.sin(k * Math.PI) * 2.4; ball.rotation.x += 0.4; if (k < 1) requestAnimationFrame(step); else res(); }; step(); });
  scene.remove(ball);
  const fl = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: '#ffffff', transparent: true, depthWrite: false, fog: false })); fl.position.copy(to).add(new THREE.Vector3(0, 0.9, 0)); fl.userData.noToon = true; scene.add(fl);
  sparkle(to.clone().add(new THREE.Vector3(0, 1, 0)), 2, '#fff4a0', 30, 5); Sound.cry && Sound.cry(false);
  const sp = new THREE.Sprite(inkSprite(new THREE.SpriteMaterial({ map: monTexture(dex, false), transparent: true, alphaTest: 0.08 }))); sp.userData.noToon = true; sp.renderOrder = 3; scene.add(sp);
  const sh = new THREE.Mesh(new THREE.CircleGeometry(0.8, 24).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000', transparent: true, opacity: 0.22, depthWrite: false })); sh.position.copy(to).add(new THREE.Vector3(0, 0.03, 0)); scene.add(sh);
  const size = 1.9, t1 = performance.now();
  const mon = { sp, sh, base: to.clone(), size, hop: 0, alive: true };
  const anim = () => { if (!mon.alive) return; const t = (performance.now() - t1) / 1000, k = Math.min(1, t / 0.35), fk = Math.max(0, 1 - t / 0.5);
    fl.scale.setScalar(6 * fk + 0.01); fl.material.opacity = fk;
    mon.hop = Math.max(0, mon.hop - 0.016); const hop = Math.sin(Math.min(1, mon.hop / 0.5) * Math.PI) * 0.6, breathe = 1 + Math.sin(t * 2.4) * 0.025;
    sp.scale.set(size * k * (2 - breathe), size * k * breathe, 1); sp.position.copy(mon.base).add(new THREE.Vector3(0, size * k * 0.5 + hop, 0)); requestAnimationFrame(anim); };
  anim(); mon.dispose = () => { mon.alive = false; scene.remove(sp, sh, fl); };
  return mon;
}
export async function introScene() {
  ADV.lock = true; document.body.classList.add('cine');
  const p = P(), box = $('advIntro');
  let prof = null, mon = null, keep = null;
  try {
    await fade(true);
    const st = introStage();
    prof = await makeChar(C.prof); prof.group.position.copy(SP(-1.7, 0, 0)); prof.group.rotation.y = 0.25;
    keep = { pos: p.tpos.clone(), yaw: p.tyaw };
    if (p.trainer) p.trainer.group.visible = false;
    p.tpos.copy(SP(1.9, 0, 0.6)); p.tvy = 0; p.tyaw = -0.3;
    cineShot(-0.9, 2.3, 6.2, -1.5, 1.75, 0, true);
    await wait(350); await fade(false);
    const T = l => say('Prof. Fougère', l);
    prof.play('wave'); await T('Bonjour bonjour ! Bienvenue dans le monde merveilleux de {b}PokeWiwi{/b} !');
    prof.play('talk'); await T('Je m\'appelle {b}Hector Fougère{/b}… mais tout le monde m\'appelle le {b}Prof. Fougère{/b}. Même ma mère.');
    cineShot(0.4, 2.2, 7.6, 0.2, 1.4, 0);
    prof.play('talk'); await T('Ce monde est peuplé de créatures fantastiques appelées… les {b}Pokémon{/b} !');
    prof.play('throw'); await wait(300);
    mon = await introSendOut(SP(-1.2, 1.6, 0.3), SP(1.6, 0, 1.1), 133);
    await wait(700); mon.hop = 0.5;
    await T('Voici {b}Évoli{/b}, mon fidèle assistant. Il range mes dossiers. Enfin, il dort dessus.');
    prof.play('talk'); await T('Pour certains, les Pokémon sont des animaux de compagnie. Pour d\'autres, de redoutables partenaires de combat.');
    mon.hop = 0.5; await T('Pour moi… ce sont surtout des colocataires qui ne font jamais la vaisselle. Hein, Évoli ?');
    await T('Moi, j\'étudie les Pokémon. C\'est mon métier, ma passion… et ma meilleure excuse pour ne jamais ranger mon labo.');
    // Évoli s'en va, le joueur apparaît
    mon.dispose(); mon = null; sparkle(SP(1.6, 1, 1.1), 2, '#fff4a0', 24, 4);
    if (p.trainer) { p.trainer.group.visible = true; p.trainer.group.position.copy(p.tpos); }
    sparkle(SP(1.9, 1.2, 0.6), 2, '#ffd84a', 40, 6);
    cineShot(0.2, 2.4, 7.8, 0.1, 1.6, 0);
    prof.play('wave'); await T(`Et toi, tu dois être {b}${pname()}{/b} ! Ravi de te rencontrer !`);
    prof.play('talk'); await T('Ton aventure commence aujourd\'hui, à {b}Bourg-Pépère{/b}. Un monde de rêves et d\'aventures avec les Pokémon t\'attend !');
    await T('Mais avant tout… va vite parler à ta maman. Elle t\'attend au salon !');
    await fade(true);
  } finally {
    closeDialog();
    if (mon) mon.dispose();
    if (prof) prof.dispose();
    if (STAGE) STAGE.g.visible = false;
    ADV.cine = null; document.body.classList.remove('cine'); if (box) box.classList.add('hidden');
    if (keep) { p.tpos.copy(keep.pos); p.tyaw = keep.yaw; } placeStart(p); if (p.trainer) p.trainer.group.visible = true;
    X.snapCam && X.snapCam(); await wait(150); await fade(false);
    ADV.lock = false;
  }
}
/* les petites lumières de l'estrade bougent doucement */
export function updateIntroStage(dt) { if (STAGE && STAGE.g.visible) { STAGE.bokeh.rotation.y += dt * 0.05; STAGE.bokeh.position.y = Math.sin(G.time * 0.6) * 0.4; } }

/* =====================================================================
   OBJECTIF EN COURS : texte, conseil, flèche de direction et faisceau lumineux
   ===================================================================== */
function objectiveNow(p) {
  const f = F(), isl = p.island, room = isl && isl.interior ? isl : null;
  const npc = id => ADV.byId && ADV.byId[id] && ADV.byId[id].char.group.visible ? ADV.byId[id].char.group.position : null;
  const door = id => ADV.doorOf[id] ? new THREE.Vector3(ADV.doorOf[id].x, 0, ADV.doorOf[id].z) : null;
  // cible dans une pièce : le PNJ si on y est, sinon la porte d'entrée
  const inRoom = (id, who) => room && room.id === id ? npc(who) : door(id);
  if (room && room.puzzle && !room.puzzle.done) return { t: room.puzzle.title, s: room.puzzle.hint, at: room.puzzle.focus(), room: room.id, badge: true };
  if (!f.intro) return { t: 'Parle à Maman', s: 'Elle t\'attend dans le salon, à la maison', at: inRoom('maison_joueur', 'maman'), room: 'maison_joueur' };
  if (!f.starter) return { t: 'Va au Laboratoire du Prof. Fougère', s: 'Le grand bâtiment blanc au toit rouge, au nord de Bourg-Pépère', at: inRoom('labo', 'prof'), room: 'labo' };
  if (!f.badge1) return { t: 'Bats Max, Champion de Galetville', s: 'Type Roche : les attaques Eau et Plante sont très efficaces', at: inRoom('arene', 'pierrot'), room: 'arene', badge: true };
  if (!f.pflichtA) return { t: 'Route 2 : arrête la Team Pflicht', s: 'L\'Agent Bastien te laisse passer au nord-est de Galetville', at: npc('bodo') };
  if (!f.pflichtB) return { t: 'Pont de la Brume : affronte la Kommandantin Helga', s: 'Elle bloque le pont au-dessus de la rivière', at: npc('helga') };
  if (!f.pflichtC) return { t: 'Port-Brume : stoppe le Kommandant Klaus', s: 'Il garde le Phasenfeld-Generator devant l\'Arène', at: npc('klaus') };
  if (!f.badge2) return { t: 'Bats Toji, Champion de Port-Brume', s: 'Type Eau : les attaques Plante et Électrik sont très efficaces', at: inRoom('arene2', 'maelle'), room: 'arene2', badge: true };
  if (!f.badge3) {
    if (room && room.id === 'grotte1') { const L = room.links.find(l => l.dest && l.dest.room === 'grotte2') || room.links.find(l => l.to === 'grotte2'); return { t: 'Grotte, niveau 1 : trouve l\'escalier', s: 'Il monte au niveau 2, au fond à gauche de la grande salle', at: L && new THREE.Vector3(L.x, 0, L.z), room: 'grotte1' }; }
    if (room && room.id === 'grotte2') { const L = room.links.find(l => l.out); return { t: 'Grotte, niveau 2 : rejoins la sortie lumineuse', s: 'Elle mène au Mont-Éclair', at: L && new THREE.Vector3(L.x, 0, L.z), room: 'grotte2' }; }
    const lx = p.tpos.x - RX, lz = p.tpos.z - RZ, inEclair = lx < -230 && lz > -480 && lz < -310;
    if (!inEclair && !(room && room.id === 'arene3')) return { t: 'Route 3 : traverse la grotte du Mont-Éclair', s: 'L\'entrée est au bout de la Route 3, à l\'ouest de Port-Brume', at: door('grotte1') };
    return { t: 'Bats K6, Championne du Mont-Éclair', s: 'Type Électrik : les attaques Sol sont très efficaces', at: inRoom('arene3', 'elio'), room: 'arene3', badge: true };
  }
  if (!f.badge4) {
    const lx = p.tpos.x - RX, lz = p.tpos.z - RZ, plateau = lx < -300 && lz > -200 && lz < 60;
    if (room && room.id === 'arene4') return { t: 'Bats Merguez, Champion de Castelmijot', s: 'Type Feu / Normal : l\'Eau, la Roche et le Sol sont très efficaces', at: inRoom('arene4', 'merguez'), room: 'arene4', badge: true };
    if (!plateau && !(room && room.id === 'centre4')) return { t: 'Prends le téléphérique du Mont-Éclair', s: 'La gare est au nord de la ville : direction la Route 4', at: (() => { const q = stLocal(ST.A, ST.aA, 2.0, 5.3); return new THREE.Vector3(RX + q[0], 0, RZ + q[1]); })() };
    if (lz < -40) return { t: 'Route 4 : rejoins Castelmijot', s: 'Gare aux très gros Pokémon dans les hautes herbes !', at: L(-356, -40) };
    return { t: 'Bats Merguez, Champion de Castelmijot', s: 'Son Arène-boucherie est au milieu du village', at: inRoom('arene4', 'merguez'), room: 'arene4', badge: true };
  }
  { const go = ligueObjective(p, f, room, { npc, door, inRoom }) || gareObjective(p, f, room, { npc, door, inRoom }) || neigeObjective(p, f, room, { npc, door, inRoom }) || sableObjective(p, f, room, { npc, door, inRoom }) || qgObjective(p, f, room, { npc, door, inRoom }); if (go) return go; }
  if (!f.bateau) return { t: 'Trouve un bateau pour prendre la mer', s: 'Yves, le vieux loup de mer, est au bout du ponton de Port-Brume', at: npc('loup') };
  const n = X.archi ? X.archi() : null;
  if (n && n.next) return { t: `Explore l'archipel : ${n.seen} / ${n.total} îles`, s: `Prochaine île : ${n.next.name} · parle à Yves ou appuie sur T en mer`, at: new THREE.Vector3(n.next.x, 0, n.next.z) };
  return { t: 'Tu as exploré tout l’archipel !', s: 'Les Pokémon rares t’attendent sur les îles', at: npc('loup') };
}
let objEl = null, objT = 0, obj = null, beam = null;
const _v = new THREE.Vector3();
function objUi() {
  if (objEl) return objEl;
  objEl = document.createElement('div'); objEl.id = 'advObj';
  objEl.innerHTML = '<div class="ob-head"><span class="ob-ic">🎯</span>OBJECTIF</div><div class="ob-t"></div><div class="ob-s"></div><div class="ob-nav"><span class="ob-arrow">➤</span><span class="ob-d"></span></div>';
  document.body.appendChild(objEl); return objEl;
}
function beamMesh() {
  if (beam) return beam;
  const g = new THREE.Group();
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.4, 70, 16, 1, true), new THREE.MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false }));
  col.position.y = 35; g.add(col);
  const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.4, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffe36a', transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }));
  ring.position.y = 0.15; g.add(ring); g.userData.ring = ring;
  for (const o of [col, ring]) o.userData.noToon = true;
  scene.add(g); return (beam = g);
}
export function updateObjective(dt, p) {
  const ui = objUi(), b = beamMesh();
  if ((objT -= dt) <= 0) { objT = 0.4; obj = objectiveNow(p); if (obj) { ui.querySelector('.ob-t').textContent = obj.t; ui.querySelector('.ob-s').textContent = obj.s; ui.classList.toggle('badge', !!obj.badge); } }
  const show = !!obj && ADV.active && !document.body.classList.contains('in-battle');
  // GPS retiré (panneau en haut à droite et faisceau jaune) : il encombrait l'écran. Repasser GPS à true pour le remettre.
  const GPS = false;
  ui.classList.toggle('on', GPS && show);
  if (!GPS || !show) { b.visible = false; return; }
  // la cible est dehors mais on est à l'intérieur (autre pièce) : on indique la sortie
  let at = obj.at; const isl = p.island, room = isl && isl.interior ? isl : null;
  let exitHint = false;
  if (room && !(obj.room && room.id === obj.room)) {
    if (room.cave) { const L = (room.links || []).find(l => l.out); at = L ? new THREE.Vector3(L.x, 0, L.z) : null; }
    else at = room.toWorld(0, (room.d || 20) / 2);
    exitHint = true;
  }
  if (!at) { ui.querySelector('.ob-nav').style.visibility = 'hidden'; b.visible = false; return; }
  ui.querySelector('.ob-nav').style.visibility = '';
  const dx = at.x - p.tpos.x, dz = at.z - p.tpos.z, d = Math.hypot(dx, dz);
  _v.set(at.x, p.tpos.y, at.z).applyMatrix4(camera.matrixWorldInverse);
  ui.querySelector('.ob-arrow').style.transform = `rotate(${Math.atan2(_v.x, -_v.z) - Math.PI / 2}rad)`;
  ui.querySelector('.ob-d').textContent = exitHint ? 'Sortie' : d < 6 ? 'Ici !' : Math.round(d / 2) + ' m';
  b.visible = !exitHint && d > 9;
  if (b.visible) { const y = isl && isl.heightFn ? isl.heightFn(at.x, at.z) : p.tpos.y; b.position.set(at.x, y, at.z); const k = 1 + Math.sin(G.time * 3) * 0.12; b.userData.ring.scale.setScalar(k); }
}
