/* =====================================================================
   POKÉMON AJOUTÉS À LA MAIN (absents du Pokédex généré)
   Meloetta, Sylveroy (légendaires retenus par la Team Flichte),
   Pamo → Pamoss → Pohmarmotte (le partenaire du Maître Kinku, 5e Arène).
   Les attaques citées existent toutes dans MOVES.
   ===================================================================== */
import { DEX, MOVES } from './pokedex.js';
import { DEX_TALENTS, TALENTS } from './talents.js';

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
/* quête du WiWiDex : assez d'espèces des générations 6 et 9 pour en attraper 20 de chacune */
const SP = (name, types, st, exp, h, kg, growth, cat, gender, learn, extra = {}) => ({ name, types, stats: { pv: st[0], atk: st[1], def: st[2], spa: st[3], spd: st[4], spe: st[5] }, exp, h, kg, growth, catch: cat, gender, learn, ...extra });
Object.assign(ADD, {
  // Passerouge → Braisillon → Flambusard
  661: SP('Passerouge', ['Normal', 'Vol'], [45, 50, 43, 40, 38, 62], 56, 0.3, 1.7, 'parabolique', 255, 4, [[1, 'tackle'], [1, 'growl'], [5, 'quick-attack'], [8, 'peck'], [11, 'agility'], [15, 'flail'], [18, 'roost'], [22, 'acrobatics'], [26, 'tailwind'], [29, 'steel-wing'], [34, 'brave-bird']], { evo: [{ to: 662, level: 17 }] }),
  662: SP('Braisillon', ['Feu', 'Vol'], [62, 73, 55, 56, 52, 84], 134, 0.7, 16, 'parabolique', 120, 4, [[0, 'ember'], [1, 'tackle'], [1, 'growl'], [1, 'quick-attack'], [8, 'peck'], [11, 'agility'], [15, 'flail'], [19, 'roost'], [21, 'flame-charge'], [25, 'acrobatics'], [30, 'tailwind'], [34, 'steel-wing'], [40, 'brave-bird']], { evo: [{ to: 663, level: 35 }], from: 661 }),
  663: SP('Flambusard', ['Feu', 'Vol'], [78, 81, 71, 74, 69, 126], 175, 1.2, 24.5, 'parabolique', 45, 4, [[1, 'ember'], [1, 'tackle'], [1, 'quick-attack'], [1, 'peck'], [11, 'agility'], [19, 'roost'], [21, 'flame-charge'], [25, 'acrobatics'], [32, 'tailwind'], [38, 'steel-wing'], [44, 'brave-bird'], [50, 'flare-blitz']], { from: 662 }),
  // Hélionceau → Némélios
  667: SP('Hélionceau', ['Feu', 'Normal'], [62, 50, 58, 73, 54, 72], 74, 0.6, 13.5, 'parabolique', 220, 7, [[1, 'tackle'], [1, 'leer'], [5, 'ember'], [8, 'work-up'], [11, 'headbutt'], [15, 'noble-roar'], [20, 'take-down'], [23, 'fire-fang'], [28, 'crunch'], [33, 'hyper-voice'], [36, 'incinerate'], [39, 'flamethrower'], [43, 'overheat']], { evo: [{ to: 668, level: 35 }] }),
  668: SP('Némélios', ['Feu', 'Normal'], [86, 68, 72, 109, 66, 106], 177, 1.5, 81.5, 'parabolique', 65, 7, [[1, 'tackle'], [1, 'leer'], [1, 'ember'], [1, 'work-up'], [11, 'headbutt'], [15, 'noble-roar'], [20, 'take-down'], [23, 'fire-fang'], [28, 'crunch'], [33, 'hyper-voice'], [38, 'incinerate'], [42, 'flamethrower'], [48, 'echoed-voice'], [51, 'overheat']], { from: 667 }),
  // Flabébé → Floette → Florges
  669: SP('Flabébé', ['Fée'], [44, 38, 39, 61, 79, 42], 61, 0.1, 0.1, 'moyen', 225, 8, [[1, 'tackle'], [1, 'vine-whip'], [6, 'fairy-wind'], [10, 'draining-kiss'], [15, 'razor-leaf'], [20, 'wish'], [22, 'magical-leaf'], [25, 'grassy-terrain'], [28, 'petal-blizzard'], [33, 'misty-terrain'], [37, 'moonblast'], [41, 'petal-dance'], [45, 'solar-beam']], { evo: [{ to: 670, level: 19 }] }),
  670: SP('Floette', ['Fée'], [54, 45, 47, 75, 98, 52], 130, 0.2, 0.9, 'moyen', 120, 8, [[1, 'tackle'], [1, 'vine-whip'], [1, 'fairy-wind'], [10, 'draining-kiss'], [15, 'razor-leaf'], [20, 'wish'], [25, 'magical-leaf'], [27, 'grassy-terrain'], [33, 'petal-blizzard'], [38, 'misty-terrain'], [43, 'moonblast'], [46, 'petal-dance'], [51, 'solar-beam']], { evo: [{ to: 671, item: 'p_eclat' }], from: 669 }),
  671: SP('Florges', ['Fée'], [78, 65, 68, 112, 154, 75], 248, 1.1, 10, 'moyen', 45, 8, [[1, 'disarming-voice'], [1, 'draining-kiss'], [1, 'wish'], [1, 'magical-leaf'], [1, 'flower-shield'], [1, 'grassy-terrain'], [1, 'petal-blizzard'], [1, 'misty-terrain'], [1, 'moonblast'], [1, 'petal-dance'], [1, 'aromatherapy'], [1, 'solar-beam'], [1, 'dazzling-gleam'], [1, 'calm-mind']], { from: 670 }),
  // Mucuscule → Colimucus → Muplodocus
  704: SP('Mucuscule', ['Dragon'], [45, 50, 35, 55, 75, 40], 60, 0.3, 2.8, 'lent', 45, 4, [[1, 'tackle'], [1, 'absorb'], [5, 'water-gun'], [10, 'dragon-breath'], [15, 'protect'], [20, 'flail'], [25, 'water-pulse'], [30, 'rain-dance'], [35, 'dragon-pulse'], [41, 'curse'], [45, 'body-slam'], [50, 'muddy-water']], { evo: [{ to: 705, level: 40 }] }),
  705: SP('Colimucus', ['Dragon'], [68, 75, 53, 83, 113, 60], 158, 0.8, 17.5, 'lent', 45, 4, [[1, 'tackle'], [1, 'absorb'], [1, 'water-gun'], [1, 'dragon-breath'], [15, 'protect'], [20, 'flail'], [25, 'water-pulse'], [30, 'rain-dance'], [35, 'dragon-pulse'], [43, 'curse'], [49, 'body-slam'], [56, 'muddy-water']], { evo: [{ to: 706, level: 50 }], from: 704 }),
  706: SP('Muplodocus', ['Dragon'], [90, 100, 70, 110, 150, 80], 270, 2.0, 150.5, 'lent', 45, 4, [[0, 'aqua-tail'], [1, 'tackle'], [1, 'absorb'], [1, 'water-gun'], [1, 'dragon-breath'], [15, 'protect'], [20, 'flail'], [25, 'water-pulse'], [30, 'rain-dance'], [35, 'dragon-pulse'], [43, 'curse'], [49, 'body-slam'], [58, 'muddy-water'], [67, 'power-whip'], [72, 'outrage']], { from: 705 }),
  // Gourmelet → Fragroin
  915: SP('Gourmelet', ['Normal'], [54, 45, 40, 35, 45, 35], 51, 0.5, 10.2, 'moyen', 255, 4, [[1, 'tackle'], [1, 'tail-whip'], [3, 'disarming-voice'], [5, 'echoed-voice'], [8, 'mud-shot'], [11, 'covet'], [15, 'dig'], [17, 'headbutt'], [21, 'yawn'], [24, 'take-down'], [27, 'work-up'], [30, 'double-edge']], { evo: [{ to: 916, level: 18 }] }),
  916: SP('Fragroin', ['Normal'], [110, 100, 75, 59, 80, 65], 171, 1.0, 120, 'moyen', 100, 4, [[0, 'body-slam'], [1, 'tackle'], [1, 'tail-whip'], [1, 'disarming-voice'], [1, 'echoed-voice'], [8, 'mud-shot'], [11, 'covet'], [15, 'dig'], [17, 'headbutt'], [23, 'yawn'], [28, 'take-down'], [32, 'work-up'], [38, 'double-edge'], [45, 'body-press']], { from: 915 }),
  // Pâtachiot → Briochien
  926: SP('Pâtachiot', ['Fée'], [37, 55, 70, 30, 55, 65], 62, 0.3, 10.9, 'parabolique', 190, 4, [[1, 'tackle'], [1, 'sand-attack'], [3, 'lick'], [6, 'tail-whip'], [8, 'covet'], [11, 'bite'], [15, 'baby-doll-eyes'], [18, 'play-rough'], [22, 'work-up'], [26, 'charm'], [33, 'crunch'], [36, 'roar'], [40, 'double-edge']], { evo: [{ to: 927, level: 26 }] }),
  927: SP('Briochien', ['Fée'], [57, 80, 115, 50, 80, 95], 167, 0.5, 14.9, 'parabolique', 90, 4, [[1, 'tackle'], [1, 'sand-attack'], [1, 'lick'], [1, 'tail-whip'], [8, 'covet'], [11, 'bite'], [15, 'baby-doll-eyes'], [18, 'play-rough'], [22, 'work-up'], [29, 'charm'], [35, 'crunch'], [40, 'roar'], [45, 'body-press'], [50, 'double-edge']], { from: 926 }),
  // Olivini → Olivado → Arboliva
  928: SP('Olivini', ['Plante', 'Normal'], [41, 35, 45, 58, 51, 30], 52, 0.3, 6.5, 'parabolique', 255, 4, [[1, 'tackle'], [1, 'sweet-scent'], [5, 'absorb'], [7, 'growth'], [10, 'razor-leaf'], [13, 'helping-hand'], [16, 'flail'], [20, 'mega-drain'], [23, 'grassy-terrain'], [27, 'seed-bomb'], [30, 'energy-ball'], [34, 'leech-seed']], { evo: [{ to: 929, level: 25 }] }),
  929: SP('Olivado', ['Plante', 'Normal'], [52, 53, 60, 78, 78, 33], 124, 0.6, 11.9, 'parabolique', 120, 4, [[1, 'tackle'], [1, 'sweet-scent'], [1, 'absorb'], [1, 'growth'], [10, 'razor-leaf'], [13, 'helping-hand'], [16, 'flail'], [20, 'mega-drain'], [23, 'grassy-terrain'], [29, 'seed-bomb'], [34, 'energy-ball'], [37, 'leech-seed']], { evo: [{ to: 930, level: 35 }], from: 928 }),
  930: SP('Arboliva', ['Plante', 'Normal'], [78, 69, 90, 125, 109, 39], 255, 1.4, 48.2, 'parabolique', 45, 4, [[0, 'hyper-voice'], [1, 'tackle'], [1, 'sweet-scent'], [1, 'absorb'], [1, 'growth'], [10, 'razor-leaf'], [13, 'helping-hand'], [16, 'flail'], [20, 'mega-drain'], [23, 'grassy-terrain'], [29, 'seed-bomb'], [34, 'energy-ball'], [39, 'leech-seed'], [46, 'petal-blizzard'], [52, 'earth-power'], [58, 'solar-beam']], { from: 929 }),
});
Object.assign(TAL, {
  661: { n: ['big-pecks'] }, 662: { n: ['flame-body'] }, 663: { n: ['flame-body'], h: 'gale-wings' },
  667: { n: ['rivalry', 'unnerve'], h: 'moxie' }, 668: { n: ['rivalry', 'unnerve'], h: 'moxie' },
  669: { n: ['flower-gift'] }, 670: { n: ['flower-gift'] }, 671: { n: ['flower-gift'] },
  704: { n: ['sap-sipper', 'hydration'] }, 705: { n: ['sap-sipper', 'hydration'] }, 706: { n: ['sap-sipper', 'hydration'] },
  915: { n: ['gluttony', 'thick-fat'] }, 916: { n: ['gluttony', 'thick-fat'] },
  926: { n: ['own-tempo'], h: 'klutz' }, 927: { n: ['own-tempo'], h: 'klutz' },
  928: { n: ['early-bird'], h: 'harvest' }, 929: { n: ['early-bird'], h: 'harvest' }, 930: { n: ['early-bird'], h: 'harvest' },
});
for (const [ids, tal] of [[[650, 651, 652], { n: ['overgrow'], h: 'bulletproof' }], [[653, 654, 655], { n: ['blaze'] }], [[656, 657, 658], { n: ['torrent'], h: 'protean' }], [[810, 811, 812], { n: ['overgrow'] }], [[813, 814, 815], { n: ['blaze'] }], [[816, 817, 818], { n: ['torrent'], h: 'sniper' }]]) for (const id of ids) TAL[id] = tal;
/* Axoloto de Paldea : la forme régionale d'Axoloto (Poison / Sol), la seule qui évolue en Terraiste.
   Clé 10253 = son numéro chez PokeAPI (images) ; num = 194 pour l'affichage ; gen = 9 : il compte pour Paldea dans le WiWiDex. */
ADD[10253] = SP('Axoloto de Paldea', ['Poison', 'Sol'], [55, 45, 45, 25, 25, 15], 42, 0.4, 11, 'moyen', 255, 4,
  [[1, 'tail-whip'], [1, 'mud-shot'], [4, 'poison-tail'], [8, 'toxic-spikes'], [12, 'slam'], [16, 'yawn'], [21, 'poison-jab'], [24, 'sludge-wave'], [28, 'amnesia'], [32, 'toxic'], [40, 'earthquake']],
  { evo: [{ to: 980, level: 20 }], num: 194, gen: 9 });
TAL[10253] = { n: ['poison-point', 'water-absorb'], h: 'unaware' };

/* =====================================================================
   LA LIGUE POKÉMON (ligue.js) : les Pokémon du Conseil des 4 et du Maître WiWi,
   les Pokémon rares de la Route Victoire, leurs talents et leurs capacités.
   Clés > 10000 = numéro de la forme chez PokeAPI (images) ; num = numéro affiché.
   ===================================================================== */
Object.assign(ADD, {
  530: SP('Minotaupe', ['Sol', 'Acier'], [110, 135, 60, 50, 65, 88], 178, 0.7, 40.4, 'moyen', 60, 4, [[1, 'scratch'], [1, 'mud-slap'], [1, 'rapid-spin'], [8, 'fury-swipes'], [12, 'metal-claw'], [16, 'hone-claws'], [20, 'dig'], [24, 'rock-slide'], [28, 'crush-claw'], [34, 'swords-dance'], [38, 'iron-head'], [42, 'sandstorm'], [49, 'earthquake'], [58, 'drill-run']]),
  612: SP('Tranchodon', ['Dragon'], [76, 147, 90, 60, 70, 97], 243, 1.8, 105.5, 'lent', 45, 4, [[1, 'scratch'], [1, 'leer'], [1, 'bite'], [9, 'false-swipe'], [12, 'dragon-claw'], [15, 'slash'], [18, 'crunch'], [21, 'dragon-dance'], [27, 'dual-chop'], [33, 'scary-face'], [41, 'dragon-pulse'], [53, 'swords-dance'], [60, 'outrage'], [67, 'guillotine'], [74, 'giga-impact']]),
  748: SP('Prédastérie', ['Poison', 'Eau'], [50, 63, 152, 53, 142, 35], 173, 0.7, 14.5, 'moyen', 75, 4, [[0, 'baneful-bunker'], [1, 'poison-sting'], [1, 'peck'], [1, 'wide-guard'], [5, 'toxic-spikes'], [10, 'bite'], [15, 'venoshock'], [20, 'recover'], [25, 'pin-missile'], [30, 'toxic'], [35, 'liquidation'], [44, 'acid-armor'], [51, 'poison-jab']]),
  887: SP('Lanssorien', ['Dragon', 'Spectre'], [88, 120, 75, 100, 75, 142], 300, 3, 50, 'lent', 45, 4, [[0, 'dragon-darts'], [1, 'astonish'], [1, 'quick-attack'], [1, 'bite'], [6, 'lock-on'], [12, 'assurance'], [18, 'hex'], [24, 'agility'], [30, 'double-hit'], [36, 'u-turn'], [42, 'dragon-dance'], [48, 'phantom-force'], [54, 'take-down'], [63, 'dragon-rush'], [70, 'double-edge'], [78, 'last-resort']]),
  902: SP('Paragruel', ['Eau', 'Spectre'], [120, 112, 65, 80, 75, 78], 265, 3, 110, 'moyen', 45, 4, [[0, 'shadow-ball'], [1, 'tackle'], [1, 'water-gun'], [1, 'tail-whip'], [5, 'bite'], [9, 'flail'], [14, 'aqua-jet'], [18, 'soak'], [24, 'crunch'], [30, 'take-down'], [36, 'scary-face'], [42, 'liquidation'], [48, 'double-edge'], [55, 'wave-crash'], [62, 'head-smash']]),
  977: SP('Oyacata', ['Eau'], [150, 100, 115, 65, 65, 35], 265, 12, 220, 'lent', 25, 4, [[1, 'supersonic'], [1, 'water-gun'], [5, 'tackle'], [10, 'flail'], [15, 'dive'], [20, 'noble-roar'], [25, 'soak'], [30, 'rest'], [30, 'sleep-talk'], [35, 'body-press'], [40, 'aqua-tail'], [45, 'rain-dance'], [50, 'order-up'], [55, 'heavy-slam'], [60, 'double-edge'], [65, 'wave-crash'], [70, 'fissure']]),
  987: SP('Flotte-Mèche', ['Spectre', 'Fée'], [55, 55, 55, 135, 135, 135], 285, 1.4, 4, 'lent', 3, -1, [[1, 'astonish'], [1, 'spite'], [7, 'confuse-ray'], [14, 'mean-look'], [21, 'psybeam'], [28, 'wish'], [35, 'psyshock'], [42, 'dazzling-gleam'], [49, 'mystical-fire'], [56, 'shadow-ball'], [63, 'power-gem'], [70, 'moonblast'], [77, 'pain-split'], [84, 'perish-song']], { legend: true }),
  1000: SP('Gromago', ['Acier', 'Spectre'], [87, 60, 95, 133, 91, 84], 275, 1.2, 30, 'moyen', 45, -1, [[0, 'make-it-rain'], [1, 'astonish'], [1, 'tackle'], [7, 'night-shade'], [11, 'confuse-ray'], [17, 'substitute'], [23, 'metal-sound'], [29, 'shadow-ball'], [35, 'thunderbolt'], [41, 'nasty-plot'], [47, 'recover'], [56, 'power-gem'], [63, 'memento']]),
  1003: SP('Dinglu', ['Ténèbres', 'Sol'], [155, 110, 125, 55, 80, 45], 285, 2.7, 699.7, 'lent', 6, -1, [[1, 'sand-tomb'], [1, 'spite'], [5, 'mean-look'], [10, 'stomp'], [15, 'bulldoze'], [20, 'payback'], [25, 'sandstorm'], [30, 'stomping-tantrum'], [35, 'rock-slide'], [40, 'taunt'], [45, 'ruination'], [50, 'throat-chop'], [55, 'earthquake'], [60, 'memento'], [65, 'whirlwind'], [70, 'heavy-slam'], [75, 'fissure']], { legend: true }),
  1005: SP('Rugit-Lune', ['Dragon', 'Ténèbres'], [105, 139, 71, 55, 101, 119], 295, 2, 380, 'lent', 10, -1, [[1, 'bite'], [1, 'dragon-breath'], [1, 'leer'], [7, 'incinerate'], [14, 'scary-face'], [21, 'roost'], [28, 'dragon-claw'], [35, 'zen-headbutt'], [42, 'flamethrower'], [49, 'night-slash'], [56, 'dragon-dance'], [63, 'dragon-rush'], [70, 'fly'], [77, 'throat-chop'], [84, 'double-edge']], { legend: true }),
  1007: SP('Koraidon', ['Combat', 'Dragon'], [100, 135, 115, 85, 100, 135], 335, 2.5, 303, 'lent', 3, -1, [[1, 'dragon-breath'], [1, 'sunny-day'], [7, 'rock-smash'], [14, 'ancient-power'], [21, 'drain-punch'], [28, 'brick-break'], [35, 'agility'], [42, 'dragon-claw'], [49, 'flamethrower'], [56, 'collision-course'], [63, 'screech'], [70, 'counter'], [77, 'outrage'], [84, 'close-combat'], [91, 'flare-blitz'], [98, 'giga-impact']], { legend: true }),
  1008: SP('Miraidon', ['Électrik', 'Dragon'], [100, 85, 100, 135, 115, 135], 335, 3.5, 240, 'lent', 3, -1, [[1, 'thunder-shock'], [1, 'dragon-breath'], [1, 'electric-terrain'], [7, 'shock-wave'], [14, 'charge'], [21, 'thunderbolt'], [28, 'discharge'], [35, 'agility'], [42, 'dragon-pulse'], [56, 'electro-drift'], [63, 'metal-sound'], [70, 'mirror-coat'], [77, 'outrage'], [84, 'thunder'], [91, 'overheat'], [98, 'hyper-beam']], { legend: true }),
  10019: SP('Boréas Totémique', ['Vol'], [79, 100, 80, 110, 90, 121], 290, 1.4, 63, 'lent', 3, 0, [[1, 'gust'], [1, 'astonish'], [5, 'leer'], [10, 'swagger'], [15, 'bite'], [20, 'air-cutter'], [25, 'agility'], [30, 'tailwind'], [35, 'air-slash'], [40, 'crunch'], [45, 'extrasensory'], [50, 'uproar'], [55, 'hammer-arm'], [60, 'rain-dance'], [65, 'hurricane'], [70, 'thrash'], [75, 'bleakwind-storm']], { legend: true, num: 641, gen: 5 }),
  10193: SP('Sylveroy Cavalier du Froid', ['Psy', 'Glace'], [100, 165, 150, 85, 130, 50], 340, 2.4, 809.1, 'lent', 3, -1, [[0, 'glacial-lance'], [1, 'tackle'], [1, 'tail-whip'], [1, 'confusion'], [8, 'growth'], [16, 'life-dew'], [24, 'giga-drain'], [32, 'psyshock'], [40, 'helping-hand'], [48, 'energy-ball'], [56, 'psychic'], [64, 'leech-seed'], [72, 'swords-dance'], [80, 'iron-defense'], [88, 'double-edge']], { legend: true, num: 898, gen: 8 }),
});
Object.assign(TAL, {
  530: { n: ['sand-rush', 'sand-force'], h: 'mold-breaker' }, 612: { n: ['rivalry', 'mold-breaker'], h: 'unnerve' }, 748: { n: ['limber'], h: 'regenerator' },
  887: { n: ['clear-body', 'infiltrator'], h: 'cursed-body' }, 902: { n: ['swift-swim', 'adaptability'], h: 'mold-breaker' }, 977: { n: ['unaware', 'oblivious'], h: 'water-veil' },
  987: { n: ['protosynthesis'] }, 1000: { n: ['good-as-gold'] }, 1003: { n: ['vessel-of-ruin'] }, 1005: { n: ['protosynthesis'] }, 1007: { n: ['orichalcum-pulse'] }, 1008: { n: ['hadron-engine'] },
  10019: { n: ['regenerator'] }, 10193: { n: ['as-one-glastrier'] },
});
/* talents de la 9e génération (absents de la liste générée) : leurs effets sont dans combat.js */
for (const [k, v] of Object.entries({
  'protosynthesis': { name: 'Paléosynthèse', desc: 'Au soleil ou avec une Énergie Booster, la meilleure stat du Pokémon augmente.' },
  'quark-drive': { name: 'Charge Quantique', desc: 'Sur un champ électrifié ou avec une Énergie Booster, la meilleure stat du Pokémon augmente.' },
  'good-as-gold': { name: 'Corps en Or', desc: 'Un corps en or pur et inaltérable : les capacités de statut des autres Pokémon ne l’affectent pas.' },
  'vessel-of-ruin': { name: 'Urne du Fléau', desc: 'Le pouvoir de l’urne maudite baisse l’Attaque Spéciale de tous les autres Pokémon.' },
  'hadron-engine': { name: 'Moteur à Hadrons', desc: 'Crée un champ électrifié en arrivant ; sur ce champ, son Attaque Spéciale augmente.' },
  'orichalcum-pulse': { name: 'Pouls Orichalque', desc: 'Fait briller le soleil en arrivant ; au soleil, son Attaque augmente.' },
  'as-one-glastrier': { name: 'Osmose Équine', desc: 'Rend l’adversaire nerveux, et monte l’Attaque à chaque Pokémon mis K.O.' },
  'gale-wings': { name: 'Ailes Bourrasque', desc: 'Les capacités de type Vol sont prioritaires quand les PV sont au maximum.' },
})) if (!TALENTS[k]) TALENTS[k] = v;
/* capacités absentes de la liste générée (leurs règles spéciales sont dans combat.js) */
const MV = (name, type, cat, pow, acc, pp, extra = {}) => ({ name, type, cat, pow, acc, pp, prio: 0, desc: '', ...extra });
for (const [k, v] of Object.entries({
  'scald': MV('Ébullition', 'Eau', 'spe', 80, 100, 15, { ail: 'BRN', ailP: 30, desc: 'Un jet d’eau bouillante. Peut brûler la cible.' }),
  'draco-meteor': MV('Draco-Météore', 'Dragon', 'spe', 130, 90, 5, { stats: [['spa', -2]], statP: 100, self: false, desc: 'Des comètes s’abattent sur la cible. Baisse fortement l’Attaque Spéciale du lanceur.' }),
  'parting-shot': MV('Dernier Mot', 'Ténèbres', 'sta', 0, 100, 20, { stats: [['atk', -1], ['spa', -1]], statP: 100, self: false, desc: 'Baisse l’Attaque et l’Attaque Spéciale de la cible, puis le lanceur revient.' }),
  'make-it-rain': MV('Ruée d’Or', 'Acier', 'spe', 120, 100, 5, { stats: [['spa', -1]], statP: 100, self: false, desc: 'Une pluie de pièces d’or sur tous les adversaires. Baisse l’Attaque Spéciale du lanceur.' }),
  'order-up': MV('Plat du Jour', 'Dragon', 'phy', 80, 100, 10, { desc: 'Une attaque servie avec élégance.' }),
  'baneful-bunker': MV('Blockhaus', 'Poison', 'sta', 0, 0, 10, { prio: 4, desc: 'Le lanceur se protège ; qui le touche est empoisonné.' }),
  'ruination': MV('Cataclysme', 'Ténèbres', 'spe', 1, 90, 10, { fixed: 'half', desc: 'Un désastre qui retire la moitié des PV restants de la cible.' }),
  'bleakwind-storm': MV('Typhon Hivernal', 'Vol', 'spe', 80, 80, 10, { stats: [['spe', -1]], statP: 30, self: false, desc: 'Un vent glacial frappe tous les adversaires. Peut baisser leur Vitesse.' }),
  'scale-shot': MV('Rafale Écailles', 'Dragon', 'phy', 25, 90, 20, { hits: [2, 5], desc: 'Tire 2 à 5 écailles. Monte la Vitesse du lanceur mais baisse sa Défense.' }),
  'electro-drift': MV('Turbo Volt', 'Électrik', 'spe', 100, 100, 5, { desc: 'Le lanceur fonce à une vitesse foudroyante.' }),
  'collision-course': MV('Nitro-Collision', 'Combat', 'phy', 100, 100, 5, { desc: 'Le lanceur s’écrase sur la cible dans une explosion préhistorique.' }),
  'glacial-lance': MV('Lance de Glace', 'Glace', 'phy', 120, 100, 5, { desc: 'Une lance de glace tourbillonnante frappe tous les adversaires.' }),
  'torch-song': MV('Chant Flamboyant', 'Feu', 'spe', 80, 100, 10, { stats: [['spa', 1]], statP: 100, self: true, desc: 'Un chant de flammes. Monte l’Attaque Spéciale du lanceur.' }),
  'wave-crash': MV('Aquatacle', 'Eau', 'phy', 120, 100, 10, { drain: -33, desc: 'Le lanceur se jette sur la cible dans une vague. Il se blesse aussi.' }),
  'dragon-darts': MV('Draco-Flèches', 'Dragon', 'phy', 50, 100, 10, { hits: [2, 2], desc: 'Deux Fantyrm sont lancés sur l’adversaire.' }),
})) if (!MOVES[k]) MOVES[k] = v;
for (const [k, v] of Object.entries(ADD)) if (!DEX[k]) DEX[k] = v;
// l'Axoloto « normal » (Eau / Sol) évolue seulement en Maraiste ; Terraiste vient de l'Axoloto de Paldea
if (DEX[194] && DEX[194].evo) DEX[194].evo = DEX[194].evo.filter(e => e.to !== 980);
if (DEX[980]) DEX[980].from = 10253;
for (const [k, v] of Object.entries(TAL)) if (!DEX_TALENTS[k]) DEX_TALENTS[k] = v;
