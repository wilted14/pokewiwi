/* =====================================================================
   DÉCOR DES ARÈNES ET DES VILLES avec les modèles poly.pizza (js/polyprops.js)
   Chaque arène est décrite dans son propre repère : a = vers la droite quand on
   regarde la porte, b = vers l'avant (côté porte), en mètres depuis le centre du
   bâtiment. La porte (ADV.doorOf) donne le centre et l'orientation.
   ===================================================================== */
import * as THREE from 'three';
import { loadPolys, poly } from './polyprops.js';

// [modèle, a, b, { h | w | s, ry (en plus de l'orientation de l'arène), r (rayon d'obstacle), y }]
const DECO = {
  // 1. Rocaille (Roche) : deux tours de pierre, la forteresse en fond, rochers et pics
  arene: [
    ['r18', -24, -8, { h: 14, r: 4.2 }], ['r18', 24, -8, { h: 14, r: 4.2, ry: Math.PI }],
    ['r11', 0, -62, { w: 52, r: 0 }],
    ['r39', -33, 10, { h: 6.5, r: 3, ry: 0.6 }], ['r39', 34, 14, { h: 5.5, r: 2.6, ry: 2.2 }],
    ['r37', -21, 28, { h: 2.6, r: 2.6, ry: 1.1 }], ['r37', 22, 30, { h: 2.1, r: 2.2, ry: 4 }], ['r37', -30, -18, { h: 3, r: 2.8 }],
    ['r35', -46, -30, { h: 14, r: 5, ry: 0.4 }], ['r35', 44, -34, { h: 11, r: 4.5, ry: 2.8 }],
    ['o1', -16, 24, { h: 0.6, ry: 1 }], ['o2', 15, 25, { h: 0.9 }], ['o1', 27, 6, { h: 0.7, ry: 3 }], ['o2', -26, 2, { h: 1 }],
    ['o12', -36, -8, { h: 3.2, r: 1.6, ry: 0.4 }],
    ['o6', 0, 30, { w: 3, ry: 0.2 }], ['o6', 1, 34, { w: 2.6, ry: 1.4 }], ['o10', -24, -14, { w: 3 }], ['o10', 26, 12, { w: 2.6, ry: 1 }],
    // la place de Galetville : voitures garées
    ['v3', -14, 50, { w: 4.4, ry: Math.PI / 2, r: 2 }], ['v6', 14, 50, { w: 4.6, ry: -Math.PI / 2, r: 2 }],
  ],
  // 2. Torrent (Eau) : un phare, deux fontaines, une cascade, un bateau sur la plage, quelques immeubles et voitures
  arene2: [
    ['e7', 60, -56, { h: 24, r: 4 }],
    ['e22', -11, 20, { w: 6.4, r: 3.4 }], ['e22', 11, 20, { w: 6.4, r: 3.4 }],
    ['e27', -55, -32, { w: 20, r: 8 }],
    ['e34', -30, -64, { w: 12, ry: 0.5, r: 4 }],
    ['b14', -42, -25, { h: 11, r: 5 }], ['b24', -15, -46, { h: 13, r: 5, ry: Math.PI / 2 }],
    ['b10', 15, 70, { w: 14, r: 6 }], ['b16', -46, 10, { w: 6, ry: Math.PI / 2, r: 2.5 }],
    ['v24', -30, 45, { w: 11, ry: Math.PI / 2, r: 3 }], ['v17', 30, 48, { w: 4.4, ry: -Math.PI / 2, r: 2 }], ['v43', -12, 82, { w: 5, ry: Math.PI / 2, r: 2.2 }],
  ],
  // 3. Voltage (Électrik) : centrale électrique, pylônes, éoliennes, générateur, camions
  arene3: [
    ['l1', 36, -6, { w: 20, r: 8.5, y: -0.9 }],
    ['l16', -50, -30, { h: 20, r: 2 }], ['l16', 55, -32, { h: 20, r: 2 }],
    ['l8', -30, -28, { h: 9, r: 1.4 }], ['l8', -22, -34, { h: 8, r: 1.4, ry: 0.3 }],
    ['l6', -40, -6, { w: 4.2, r: 2.2, ry: Math.PI / 2 }],
    ['v26', -22, 42, { w: 6, ry: Math.PI / 2, r: 2.6 }], ['v28', 24, 56, { w: 5.2, ry: -Math.PI / 2, r: 2.3 }],
  ],
  // 4. Cassoulet (Feu) : la forge, son enclume, des brasiers, arbres de lave et un volcan à l'horizon
  arene4: [
    ['f9', 33, -12, { w: 12, r: 5.5, ry: -Math.PI / 2 }], ['f10', 26, -1, { h: 1.1, r: 0.8 }],
    ['f22', -24, 22, { h: 2.4, r: 1.4 }], ['f22', 24, 27, { h: 2.2, r: 1.4, ry: 1 }],
    ['f25', -26, -26, { h: 5, r: 1 }], ['f25', 20, -30, { h: 6, r: 1, ry: 2 }], ['f25', 46, -26, { h: 4.5, r: 1, ry: 4 }],
    ['f3', -40, -160, { w: 110 }],
  ],
  // 5. Harmonie (Combat, dojo) : pagode, torii, lanternes de pierre, bambous, bonsaïs, fleurs, champignons, fougères
  arene5: [
    ['c1', 36, -20, { h: 26, r: 6 }],
    ['c12', -6, 60, { w: 8, r: 0 }],
    ['c15', -11, 50, { h: 3.2, r: 0.7 }], ['c15', 1, 50, { h: 3.2, r: 0.7 }],
    ['c14', -10, 30, { h: 2.6, r: 1 }], ['c14', 10, 30, { h: 2.4, r: 1, ry: 2 }],
    ...[[-26, 2], [-28, -4], [-25, -9], [26, 4], [28, -2], [25, 9]].map(([a, b], i) => ['c4', a, b, { h: 5 + (i % 3), r: 0.5, ry: i }]),
    ['o29', -18, 36, { w: 3, ry: 0.3 }], ['o29', 18, 38, { w: 3, ry: 2 }],
    ['o42', -30, 20, { h: 0.9 }], ['o42', -31, 22, { h: 0.6, ry: 2 }], ['o42', 31, 18, { h: 0.8, ry: 1 }],
    ['o47', -34, 12, { w: 3.4, ry: 1 }], ['o47', 34, 26, { w: 3, ry: 3 }],
  ],
  // 6. Givredragon (Glace) : cristaux, blocs de glace, icebergs, igloos, sapins et rochers enneigés, pics de glace
  arene6: [
    ['g11', -32, -8, { h: 11, r: 3.5 }], ['g11', 32, -8, { h: 10, r: 3.3, ry: 1.5 }],
    ['g9', -30, 22, { h: 4.2, r: 3.5 }], ['g9', 30, 24, { h: 3.6, r: 3.2, ry: 2 }],
    ['g13', -48, 40, { h: 4, r: 2.5 }], ['g13', 50, 38, { h: 4.6, r: 2.8, ry: 1 }],
    ['g3', -56, 10, { w: 8, r: 3.6, ry: Math.PI / 2 }], ['g3', 56, -24, { w: 7, r: 3.2, ry: -Math.PI / 2 }],
    ...[[-42, -22], [-50, -12], [-60, -30], [44, -30], [52, -8], [62, -18], [-38, 52], [40, 56]].map(([a, b], i) => ['g30', a, b, { h: 8 + (i % 3) * 1.5, r: 0.8, ry: i }]),
    ['g28', -24, 30, { h: 1.2 }], ['g28', 25, 34, { h: 1.5, ry: 2 }], ['g28', -40, 8, { h: 1.8, ry: 1 }],
    ['g12', -18, 27, { h: 2.6, flip: true }], ['g12', 18, 28, { h: 2.2, flip: true, ry: 1 }],
    ['o12', 40, 12, { h: 3.4, r: 1.6 }],
  ],
  // 7. Mirage (Désert) : statues d'Anubis gardiennes, pyramides à l'horizon, colonnes, palmiers, cactus
  arene7: [
    ['d13', -11, 21, { h: 7.5, r: 2 }], ['d13', 11, 21, { h: 7.5, r: 2 }],
    ['d2', -55, -78, { w: 46 }], ['d2', 30, -112, { w: 70 }], ['d2', -12, -175, { w: 56 }],
    ...[30, 42, 54].flatMap(b => [['d19', -10, b, { h: 6, r: 0.8 }], ['d19', 10, b, { h: 6, r: 0.8 }]]),
    ['d22', -26, -22, { h: 7, r: 0.6 }], ['d22', 26, -22, { h: 7.5, r: 0.6, ry: 2 }], ['d22', -40, -6, { h: 6.5, r: 0.6, ry: 4 }], ['d22', 42, -4, { h: 7, r: 0.6, ry: 1 }],
    ['o57', -20, 28, { h: 2.2, r: 0.5 }], ['o57', 21, 32, { h: 1.8, r: 0.5, ry: 2 }], ['o57', -46, 20, { h: 2.6, r: 0.5 }],
  ],
  // 8. Spatial (Lumibrise, Plante / Acier) : dômes, modules, serre, antenne, plantes et minéraux
  arene8: [
    ['p11', -55, -30, { w: 12, r: 6 }], ['p12', 55, -30, { w: 12, r: 6 }],
    ['p1', 0, -46, { w: 11, r: 5.5 }], ['p34', 22, -46, { h: 8, r: 1.4, ry: 0.6 }],
    ['p7', -4.6, 19.6, { h: 1.2, r: 0.5 }], ['p7', 4.6, 19.6, { h: 1.2, r: 0.5 }],
    ['o23', -14, 24, { h: 1.1 }], ['o23', 14, 24, { h: 1.1, ry: 2 }],
    ['o18', -30, 0, { h: 1.2, r: 0.8 }], ['o18', 31, 2, { h: 1.4, r: 0.9, ry: 2 }], ['o18', -22, 38, { h: 1, ry: 1 }],
  ],
};
export const DECO_MODELS = [...new Set(Object.values(DECO).flat().map(e => e[0]))];
let pre = null;
/** lance le chargement des modèles tôt (pendant le reste de la construction) */
export function preloadArenaDeco() { return pre || (pre = loadPolys(DECO_MODELS)); }

/** pose le décor de toutes les arènes (à appeler une fois les portes connues, avant freezeStyle) */
export async function decorateArenas({ ADV, REGION, RX, RZ }) {
  await preloadArenaDeco();
  const root = new THREE.Group(); root.name = 'arenes-deco'; root.userData.farSplit = true; REGION.group.add(root);   // farSplit : chaque modèle est masqué au loin séparément (aventure.js buildFarCull)
  for (const [room, list] of Object.entries(DECO)) {
    const d = ADV.doorOf && ADV.doorOf[room]; if (!d) continue;
    const fx = Math.sin(d.ry), fz = Math.cos(d.ry), rx = Math.cos(d.ry), rz = -Math.sin(d.ry);
    const g = new THREE.Group(); g.name = 'deco:' + room; g.userData.farSplit = true; root.add(g);
    for (const [name, a, b, o = {}] of list) {
      const x = RX + d.lx + rx * a + fx * b, z = RZ + d.lz + rz * a + fz * b;
      const m = poly(name, { ...o, ry: d.ry + (o.ry || 0) });
      const y = REGION.heightFn(x, z) + (o.y || 0) - 0.05;
      if (o.flip) { m.rotation.x = Math.PI; m.position.set(x, y + (o.h || 1), z); }
      else m.position.set(x, y, z);
      m.updateMatrix(); m.matrixAutoUpdate = false; g.add(m);
      if (o.r) REGION.colliders.push({ x, z, r: o.r });
    }
  }
  root.updateMatrixWorld(true);
  return root;
}
