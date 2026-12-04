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
for (const [k, v] of Object.entries(ADD)) if (!DEX[k]) DEX[k] = v;
for (const [k, v] of Object.entries(TAL)) if (!DEX_TALENTS[k]) DEX_TALENTS[k] = v;
