/* =====================================================================
   OBJETS À RAMASSER SUR LES ÎLES
   La couleur de la ball au sol indique la rareté de l'objet :
   rouge (commun) · bleue (peu commun) · noire et jaune (rare) · violette (très rare)
   ===================================================================== */
import { THREE, scene, G, TAU, glowTex, sparkTex } from './core.js';
import { islandHeight } from './world.js';
import { CFG, LOOT, ITEMS } from './config.js';
import { makeBall, tierOf } from './balls3d.js';

export const pickups = [];
let generation = 0;   // change à chaque nouveau jour (annule les réapparitions en attente)
const glowMats = {}, sparkMats = {};
const glowMat = c => glowMats[c] || (glowMats[c] = new THREE.SpriteMaterial({ map: glowTex, color: c, transparent: true, opacity: 0.65, depthWrite: false, blending: THREE.AdditiveBlending }));
const sparkMat = c => sparkMats[c] || (sparkMats[c] = new THREE.SpriteMaterial({ map: sparkTex, color: c, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending }));

function pickLoot(biome) {
  const t = LOOT[biome] || LOOT.prairie, tot = t.reduce((s, x) => s + x[1], 0); let r = Math.random() * tot;
  for (const [id, w] of t) { r -= w; if (r <= 0) return id; } return t[0][0];
}
function spot(isl) {
  for (let k = 0; k < 60; k++) {
    const a = Math.random() * TAU, rr = Math.sqrt(Math.random()) * isl.lim, x = isl.x + Math.cos(a) * rr, z = isl.z + Math.sin(a) * rr, h = islandHeight(isl, x, z);
    if (h < 1.2 || h > 45) continue;
    if (isl.colliders.some(c => (c.x - x) ** 2 + (c.z - z) ** 2 < (c.r + 1) ** 2)) continue;
    if (pickups.some(p => p.isl === isl && (p.x - x) ** 2 + (p.z - z) ** 2 < 64)) continue;
    return { x, z, h };
  }
  return null;
}
function make(isl) {
  const s = spot(isl); if (!s) return;
  const id = pickLoot(isl.biome), tier = tierOf(ITEMS[id].price), big = tier.id === 'master' ? 1.25 : tier.id === 'hyper' ? 1.1 : 1;
  const g = new THREE.Group(); g.position.set(s.x, s.h + 0.36 * big, s.z); scene.add(g);
  const ball = makeBall(tier.id, 0.36 * big); g.add(ball);
  const glow = new THREE.Sprite(glowMat(tier.glow)); glow.scale.setScalar(2.2 * big * (tier.id === 'master' ? 1.6 : 1)); g.add(glow);
  const spk = new THREE.Sprite(sparkMat(tier.glow)); spk.scale.setScalar(0.8); g.add(spk);
  pickups.push({ isl, id, tier, x: s.x, z: s.z, g, ball, spk, phase: Math.random() * 10 });
}
/** Remplit une île d'objets (appelé quand on s'en approche) */
export function stockIsland(isl) { const have = pickups.filter(p => p.isl === isl).length; for (let i = have; i < CFG.itemsPerIsland; i++) make(isl); }
/** Nouveau jour : tous les objets disparaissent et seront replacés à l'arrivée sur chaque île */
export function resetPickups() { generation++; for (const p of pickups) scene.remove(p.g); pickups.length = 0; }
export function updatePickups(dt, camPos) {
  for (const p of pickups) {
    const far = (p.x - camPos.x) ** 2 + (p.z - camPos.z) ** 2 > 500 * 500; p.g.visible = !far; if (far) continue;
    const t = G.time + p.phase;
    p.ball.rotation.y += dt * 1.2; p.ball.position.y = Math.sin(t * 2) * 0.08;
    const k = (t * 0.7) % 1; p.spk.position.set(Math.cos(t * 3) * 0.4, 0.2 + k * 0.6, Math.sin(t * 3) * 0.4); p.spk.material.rotation = t * 2;
  }
}
export function nearestPickup(pos, maxD = 2.6) {
  let best = null, bd = maxD * maxD;
  for (const p of pickups) { const d = (p.x - pos.x) ** 2 + (p.z - pos.z) ** 2; if (d < bd) { bd = d; best = p; } }
  return best;
}
/** Ramasse un objet : un autre apparaîtra ailleurs sur l'île une minute plus tard */
export function takePickup(p) {
  scene.remove(p.g); pickups.splice(pickups.indexOf(p), 1);
  const gen = generation; setTimeout(() => { if (gen === generation) make(p.isl); }, 60000);
  return { id: p.id, tier: p.tier, ...ITEMS[p.id] };
}
