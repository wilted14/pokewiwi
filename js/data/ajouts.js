/* =====================================================================
   POKÉMON AJOUTÉS À LA MAIN (absents du Pokédex généré)
   Meloetta, Sylveroy (légendaires retenus par la Team Flichte),
   Pamo → Pamoss → Pohmarmotte (le partenaire du Maître Kinku, 5e Arène).
   Les attaques citées existent toutes dans MOVES.
   ===================================================================== */
import { DEX } from './pokedex.js';
import { DEX_TALENTS } from './talents.js';

const ADD = {
  648: { name: 'Meloetta', types: ['Normal', 'Psy'], stats: { pv: 100, atk: 77, def: 77, spa: 128, spd: 128, spe: 90 }, exp: 270, h: 0.6, kg: 6.5, growth: 'lent', catch: 3, gender: -1, legend: true,
    learn: [[1, 'round'], [1, 'quick-attack'], [6, 'confusion'], [11, 'sing'], [16, 'echoed-voice'], [21, 'psybeam'], [26, 'u-turn'], [31, 'calm-mind'], [36, 'psychic'], [43, 'hyper-voice'], [50, 'close-combat'], [57, 'perish-song']] },
  898: { name: 'Sylveroy', types: ['Psy', 'Plante'], stats: { pv: 100, atk: 80, def: 80, spa: 80, spd: 100, spe: 80 }, exp: 250, h: 1.1, kg: 7.7, growth: 'lent', catch: 3, gender: -1, legend: true,
    learn: [[1, 'pound'], [1, 'mega-drain'], [1, 'confusion'], [8, 'growth'], [16, 'life-dew'], [24, 'giga-drain'], [32, 'psyshock'], [40, 'leech-seed'], [48, 'energy-ball'], [56, 'psychic'], [64, 'future-sight'], [72, 'solar-beam']] },
  921: { name: 'Pamo', types: ['Électrik'], stats: { pv: 45, atk: 50, def: 20, spa: 40, spd: 25, spe: 60 }, exp: 48, h: 0.3, kg: 2.5, growth: 'moyen', catch: 190, gender: 4,
    learn: [[1, 'thunder-shock'], [1, 'tackle'], [3, 'growl'], [6, 'nuzzle'], [9, 'quick-attack'], [12, 'charge'], [15, 'spark'], [19, 'arm-thrust'], [23, 'agility'], [28, 'thunder-wave'], [32, 'wild-charge']], evo: [{ to: 922, level: 18 }] },
  922: { name: 'Pamoss', types: ['Électrik', 'Combat'], stats: { pv: 60, atk: 75, def: 40, spa: 50, spd: 40, spe: 85 }, exp: 123, h: 0.4, kg: 6.5, growth: 'moyen', catch: 80, gender: 4,
    learn: [[1, 'thunder-shock'], [1, 'tackle'], [1, 'growl'], [6, 'nuzzle'], [9, 'quick-attack'], [12, 'charge'], [15, 'spark'], [18, 'arm-thrust'], [22, 'mach-punch'], [26, 'agility'], [30, 'brick-break'], [34, 'thunder-punch'], [38, 'wild-charge']], evo: [{ to: 923, level: 34 }], from: 921 },
  923: { name: 'Pohmarmotte', types: ['Électrik', 'Combat'], stats: { pv: 70, atk: 115, def: 70, spa: 70, spd: 60, spe: 105 }, exp: 245, h: 0.9, kg: 41, growth: 'moyen', catch: 45, gender: 4,
    learn: [[0, 'thunder-punch'], [1, 'thunder-shock'], [1, 'tackle'], [1, 'nuzzle'], [1, 'quick-attack'], [1, 'spark'], [18, 'arm-thrust'], [22, 'mach-punch'], [26, 'agility'], [30, 'brick-break'], [36, 'drain-punch'], [40, 'bulk-up'], [44, 'wild-charge'], [48, 'volt-switch'], [54, 'close-combat']], from: 922 },
};
const TAL = {
  648: { n: ['serene-grace'] },
  898: { n: ['unnerve'] },
  921: { n: ['static', 'natural-cure'], h: 'iron-fist' },
  922: { n: ['volt-absorb', 'natural-cure'], h: 'iron-fist' },
  923: { n: ['volt-absorb', 'natural-cure'], h: 'iron-fist' },
};
/* starters des générations 6 et 8 (choix du starter par génération) */
const S68 = (name, types, st, exp, h, kg, learn, extra = {}) => ({ name, types, stats: { pv: st[0], atk: st[1], def: st[2], spa: st[3], spd: st[4], spe: st[5] }, exp, h, kg, growth: 'parabolique', catch: 45, gender: 1, learn, ...extra });
Object.assign(ADD, {
  650: S68('Marisson', ['Plante'], [56, 61, 65, 48, 45, 38], 63, 0.4, 9, [[1, 'tackle'], [1, 'growl'], [5, 'vine-whip'], [8, 'rollout'], [11, 'bite'], [15, 'leech-seed'], [18, 'pin-missile'], [27, 'take-down'], [32, 'seed-bomb'], [35, 'mud-shot'], [39, 'bulk-up'], [42, 'body-slam'], [45, 'pain-split'], [48, 'wood-hammer']], { evo: [{ to: 651, level: 16 }] }),
  651: S68('Boguérisse', ['Plante'], [61, 78, 95, 56, 58, 57], 142, 0.7, 29, [[1, 'tackle'], [1, 'growl'], [1, 'vine-whip'], [8, 'rollout'], [11, 'bite'], [15, 'leech-seed'], [19, 'pin-missile'], [29, 'take-down'], [35, 'seed-bomb'], [39, 'mud-shot'], [44, 'bulk-up'], [48, 'body-slam'], [52, 'pain-split'], [56, 'wood-hammer']], { evo: [{ to: 652, level: 36 }], from: 650 }),
  652: S68('Blindépique', ['Plante', 'Combat'], [88, 107, 122, 74, 75, 64], 265, 1.6, 90, [[0, 'spiky-shield'], [1, 'hammer-arm'], [1, 'tackle'], [1, 'growl'], [1, 'vine-whip'], [8, 'rollout'], [11, 'bite'], [15, 'leech-seed'], [19, 'pin-missile'], [29, 'take-down'], [35, 'seed-bomb'], [41, 'mud-shot'], [44, 'bulk-up'], [48, 'body-slam'], [52, 'close-combat'], [56, 'wood-hammer'], [60, 'giga-impact']], { from: 651 }),
  653: S68('Feunnec', ['Feu'], [40, 45, 40, 62, 60, 60], 61, 0.4, 9.4, [[1, 'scratch'], [1, 'tail-whip'], [5, 'ember'], [11, 'howl'], [14, 'flame-charge'], [17, 'psybeam'], [20, 'fire-spin'], [25, 'light-screen'], [27, 'psyshock'], [31, 'flamethrower'], [35, 'will-o-wisp'], [38, 'psychic'], [41, 'sunny-day'], [46, 'fire-blast']], { evo: [{ to: 654, level: 16 }] }),
  654: S68('Roussil', ['Feu'], [59, 59, 58, 90, 70, 73], 143, 1.0, 14.5, [[1, 'scratch'], [1, 'tail-whip'], [1, 'ember'], [11, 'howl'], [14, 'flame-charge'], [18, 'psybeam'], [22, 'fire-spin'], [28, 'light-screen'], [31, 'psyshock'], [36, 'flamethrower'], [41, 'will-o-wisp'], [45, 'psychic'], [49, 'sunny-day'], [55, 'fire-blast']], { evo: [{ to: 655, level: 36 }], from: 653 }),
  655: S68('Goupelin', ['Feu', 'Psy'], [75, 69, 72, 114, 100, 104], 267, 1.5, 39, [[0, 'mystical-fire'], [1, 'scratch'], [1, 'tail-whip'], [1, 'ember'], [11, 'howl'], [14, 'flame-charge'], [18, 'psybeam'], [22, 'fire-spin'], [28, 'light-screen'], [31, 'psyshock'], [38, 'flamethrower'], [45, 'will-o-wisp'], [51, 'psychic'], [57, 'sunny-day'], [61, 'fire-blast']], { from: 654 }),
  656: S68('Grenousse', ['Eau'], [41, 56, 40, 62, 44, 71], 63, 0.3, 7, [[1, 'pound'], [1, 'growl'], [5, 'water-gun'], [8, 'quick-attack'], [10, 'lick'], [14, 'water-pulse'], [18, 'smokescreen'], [21, 'round'], [25, 'fling'], [29, 'smack-down'], [35, 'substitute'], [39, 'bounce'], [43, 'double-team'], [48, 'hydro-pump']], { evo: [{ to: 657, level: 16 }] }),
  657: S68('Croâporal', ['Eau'], [54, 63, 52, 83, 56, 97], 142, 0.6, 10.9, [[1, 'pound'], [1, 'growl'], [1, 'water-gun'], [8, 'quick-attack'], [10, 'lick'], [14, 'water-pulse'], [20, 'smokescreen'], [23, 'round'], [28, 'fling'], [33, 'smack-down'], [40, 'substitute'], [45, 'bounce'], [50, 'double-team'], [56, 'hydro-pump']], { evo: [{ to: 658, level: 36 }], from: 656 }),
  658: S68('Amphinobi', ['Eau', 'Ténèbres'], [72, 95, 67, 103, 71, 122], 239, 1.5, 40, [[0, 'night-slash'], [1, 'pound'], [1, 'growl'], [1, 'water-gun'], [1, 'quick-attack'], [10, 'lick'], [14, 'water-pulse'], [20, 'smokescreen'], [23, 'shadow-sneak'], [28, 'extrasensory'], [33, 'smack-down'], [40, 'substitute'], [45, 'haze'], [50, 'dark-pulse'], [56, 'hydro-pump']], { from: 657 }),
  810: S68('Ouistempo', ['Plante'], [50, 65, 50, 40, 40, 65], 62, 0.3, 5, [[1, 'scratch'], [1, 'growl'], [3, 'vine-whip'], [6, 'taunt'], [8, 'razor-leaf'], [12, 'screech'], [17, 'knock-off'], [20, 'slam'], [24, 'uproar'], [28, 'wood-hammer'], [32, 'endeavor']], { evo: [{ to: 811, level: 16 }] }),
  811: S68('Badabouin', ['Plante'], [70, 85, 70, 55, 60, 80], 147, 0.7, 14, [[0, 'double-hit'], [1, 'scratch'], [1, 'growl'], [1, 'vine-whip'], [1, 'taunt'], [8, 'razor-leaf'], [12, 'screech'], [19, 'knock-off'], [24, 'slam'], [30, 'uproar'], [36, 'wood-hammer'], [42, 'endeavor']], { evo: [{ to: 812, level: 35 }], from: 810 }),
  812: S68('Gorythmic', ['Plante'], [100, 125, 90, 60, 70, 85], 265, 2.1, 90, [[0, 'drain-punch'], [1, 'scratch'], [1, 'growl'], [1, 'vine-whip'], [1, 'taunt'], [1, 'double-hit'], [8, 'razor-leaf'], [12, 'screech'], [19, 'knock-off'], [24, 'slam'], [30, 'uproar'], [38, 'wood-hammer'], [46, 'endeavor'], [52, 'giga-impact']], { from: 811 }),
  813: S68('Flambino', ['Feu'], [50, 71, 40, 40, 40, 69], 62, 0.3, 4.5, [[1, 'tackle'], [1, 'growl'], [6, 'ember'], [8, 'quick-attack'], [12, 'double-kick'], [17, 'flame-charge'], [20, 'agility'], [24, 'headbutt'], [28, 'counter'], [32, 'bounce'], [36, 'double-edge']], { evo: [{ to: 814, level: 16 }] }),
  814: S68('Lapyro', ['Feu'], [65, 86, 60, 55, 60, 94], 147, 0.6, 9, [[1, 'tackle'], [1, 'growl'], [1, 'ember'], [1, 'quick-attack'], [12, 'double-kick'], [19, 'flame-charge'], [24, 'agility'], [30, 'headbutt'], [36, 'counter'], [42, 'bounce'], [48, 'double-edge']], { evo: [{ to: 815, level: 35 }], from: 813 }),
  815: S68('Pyrobut', ['Feu'], [80, 116, 75, 65, 75, 119], 265, 1.4, 33, [[0, 'feint'], [1, 'tackle'], [1, 'growl'], [1, 'ember'], [1, 'quick-attack'], [12, 'double-kick'], [19, 'flame-charge'], [24, 'agility'], [30, 'headbutt'], [40, 'counter'], [46, 'bounce'], [52, 'double-edge'], [58, 'flare-blitz']], { from: 814 }),
  816: S68('Larméléon', ['Eau'], [50, 40, 40, 70, 40, 70], 62, 0.3, 4, [[1, 'pound'], [1, 'growl'], [6, 'water-gun'], [8, 'bind'], [12, 'water-pulse'], [17, 'tearful-look'], [20, 'sucker-punch'], [24, 'u-turn'], [28, 'liquidation'], [32, 'soak'], [36, 'rain-dance']], { evo: [{ to: 817, level: 16 }] }),
  817: S68('Arrozard', ['Eau'], [65, 60, 55, 95, 55, 90], 147, 0.7, 11.5, [[1, 'pound'], [1, 'growl'], [1, 'water-gun'], [1, 'bind'], [12, 'water-pulse'], [19, 'tearful-look'], [24, 'sucker-punch'], [30, 'u-turn'], [36, 'liquidation'], [42, 'soak'], [48, 'rain-dance']], { evo: [{ to: 818, level: 35 }], from: 816 }),
  818: S68('Lézargus', ['Eau'], [70, 85, 65, 125, 65, 120], 265, 1.9, 45.2, [[0, 'acrobatics'], [1, 'pound'], [1, 'growl'], [1, 'water-gun'], [1, 'bind'], [12, 'water-pulse'], [19, 'tearful-look'], [24, 'sucker-punch'], [30, 'u-turn'], [38, 'liquidation'], [44, 'soak'], [50, 'ice-beam'], [56, 'hydro-pump']], { from: 817 }),
});
for (const [ids, tal] of [[[650, 651, 652], { n: ['overgrow'], h: 'bulletproof' }], [[653, 654, 655], { n: ['blaze'] }], [[656, 657, 658], { n: ['torrent'], h: 'protean' }], [[810, 811, 812], { n: ['overgrow'] }], [[813, 814, 815], { n: ['blaze'] }], [[816, 817, 818], { n: ['torrent'], h: 'sniper' }]]) for (const id of ids) TAL[id] = tal;
for (const [k, v] of Object.entries(ADD)) if (!DEX[k]) DEX[k] = v;
for (const [k, v] of Object.entries(TAL)) if (!DEX_TALENTS[k]) DEX_TALENTS[k] = v;
