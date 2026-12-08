/* =====================================================================
   LA LIGUE POKÉMON — les équipes (données pures, sans dépendance)
   Tous les combats de la Ligue sont des combats Duo (format VGC).
   Conseil des 4 : niveaux 82 à 85 · Maître WiWi : niveau 88
   IV parfaits, EV 252 / 252 / 4, aucun objet en double dans une équipe.
   ===================================================================== */
const T = (dex, level, item, moves, extra = {}) => ({ dex, level, item, moves, ...extra });

/* ---------- la Route Victoire : les vétérans en embuscade (deux dresseurs, un camp chacun) ---------- */
export const VETERANS = [
  { id: 'vetA', flag: 'vetA', at: [-28, 200], yaw: 3.237, prize: 6200, title: 'EMBUSCADE · Tempête de sable',
    a: { id: 'vetA1', name: 'Hector', title: 'Vétéran', look: 'vet1', team: [T(248, 71, 'roche_lisse', ['rock-slide', 'crunch', 'stealth-rock', 'protect'], { ability: 'sand-stream' }), T(530, 70, 'ceinture_force', ['earthquake', 'iron-head', 'rock-slide', 'protect'], { ability: 'sand-rush' }), T(445, 71, 'orbe_vie', ['earthquake', 'dragon-claw', 'rock-slide', 'protect'])] },
    b: { id: 'vetA2', name: 'Maud', title: 'Vétérane', look: 'vet2', team: [T(227, 70, 'restes', ['brave-bird', 'stealth-rock', 'whirlwind', 'roost']), T(472, 70, 'orbe_toxik', ['earthquake', 'facade', 'u-turn', 'protect'], { ability: 'poison-heal' }), T(376, 71, 'sitrus', ['meteor-mash', 'zen-headbutt', 'bullet-punch', 'protect'])] },
    intro: [['Hector', 'HALTE ! Vingt ans qu\'on garde la Route Victoire. Personne ne la traverse sans manger du sable.'], ['Maud', 'Piège de Roc d\'abord, tempête ensuite. À deux contre toi : ici, c\'est la règle.']],
    lose: [['Hector', 'Le sable est retombé… et nous avec. Passe, petit.'], ['Maud', 'Tu as tenu sous la tempête. Le Conseil des 4 va t\'adorer. Ou te dévorer.']] },
  { id: 'vetB', flag: 'vetB', at: [29, 46], yaw: 3.478, prize: 6600, title: 'EMBUSCADE · Déluge',
    a: { id: 'vetB1', name: 'Ugo', title: 'Vétéran', look: 'vet3', team: [T(279, 72, 'roche_humide', ['hurricane', 'scald', 'tailwind', 'protect'], { ability: 'drizzle' }), T(230, 72, 'orbe_vie', ['hydro-pump', 'draco-meteor', 'ice-beam', 'protect'], { ability: 'swift-swim' }), T(130, 72, 'sitrus', ['waterfall', 'crunch', 'dragon-dance', 'protect'])] },
    b: { id: 'vetB2', name: 'Line', title: 'Vétérane', look: 'vet4', team: [T(272, 72, 'veste_combat', ['fake-out', 'surf', 'giga-drain', 'ice-beam'], { ability: 'swift-swim' }), T(205, 72, 'casque_brut', ['gyro-ball', 'stealth-rock', 'toxic-spikes', 'protect']), T(145, 73, 'lunettes_sages', ['thunder', 'hurricane', 'heat-wave', 'protect'])] },
    intro: [['Ugo', 'Tu entends ? C\'est la pluie qui arrive. Elle arrive toujours quand on sort des fourrés.'], ['Line', 'Sous l\'averse, nos Pokémon vont deux fois plus vite. Bonne chance pour les suivre !']],
    lose: [['Ugo', 'Trempé jusqu\'aux os… et battu. Bien joué.'], ['Line', 'La caverne est juste après les prés. Prépare tes Potions : là-dedans, personne ne viendra te chercher.']] },
  { id: 'vetC', flag: 'vetC', at: [-3.3, -44], yaw: 3.017, prize: 7000, title: 'EMBUSCADE · Blizzard',
    a: { id: 'vetC1', name: 'Brice', title: 'Vétéran', look: 'vet5', team: [T(460, 73, 'roche_glace', ['blizzard', 'wood-hammer', 'ice-shard', 'protect'], { ability: 'snow-warning' }), T(473, 73, 'ceinture_force', ['earthquake', 'icicle-crash', 'stealth-rock', 'ice-shard']), T(612, 74, 'orbe_vie', ['dragon-claw', 'earthquake', 'dragon-dance', 'protect'])] },
    b: { id: 'vetC2', name: 'Olga', title: 'Vétérane', look: 'vet6', team: [T(471, 73, 'lunettes_sages', ['blizzard', 'shadow-ball', 'hyper-voice', 'protect']), T(373, 74, 'sitrus', ['dragon-claw', 'earthquake', 'fire-fang', 'protect'], { ability: 'intimidate' }), T(887, 74, 'des_pipes', ['dragon-darts', 'phantom-force', 'u-turn', 'protect'])] },
    intro: [['Brice', 'Dernier barrage avant la caverne. Et le dernier barrage, c\'est toujours le plus froid.'], ['Olga', 'Blizzard ne rate jamais sous la neige. Tes Pokémon ont des moufles ?']],
    lose: [['Brice', 'La glace a fondu. Va, la Caverne de la Victoire t\'attend.'], ['Olga', 'Trois embuscades, trois victoires… Le Maître avait raison de te faire venir.']] },
];

/* ---------- le Labyrinthe des Cavernes : trois dresseurs d'élite aux points de passage (un dresseur, quatre Pokémon) ---------- */
export const ELITES = [
  { id: 'eliteA', flag: 'eliteA', name: 'Ysolde', title: 'Topdresseuse', look: 'elite1', prize: 8000, title2: 'CAVERNE DE LA VICTOIRE · Topdresseuse Ysolde',
    team: [T(437, 75, 'lumargile', ['trick-room', 'reflect', 'light-screen', 'gyro-ball']), T(464, 75, 'vulne_assurance', ['rock-slide', 'high-horsepower', 'ice-punch', 'protect']), T(68, 75, 'orbe_flamme', ['drain-punch', 'mach-punch', 'knock-off', 'protect'], { ability: 'guts' }), T(323, 76, 'lunettes_choix', ['heat-wave', 'earth-power', 'overheat', 'flash-cannon'])],
    intro: ['Tu as poussé ton premier rocher ? Parfait. Maintenant, pousse-moi, si tu peux.', 'Distorsion : pendant cinq tours, les plus lents frappent en premier. Et les miens sont TRÈS lents.'],
    lose: ['Le temps s\'est remis à l\'endroit… Passe. Le courant, plus loin, ne se traverse qu\'avec un pont de rochers.'] },
  { id: 'eliteB', flag: 'eliteB', name: 'Gaspard', title: 'Topdresseur', look: 'elite2', prize: 8400, title2: 'CAVERNE DE LA VICTOIRE · Topdresseur Gaspard',
    team: [T(658, 76, 'ceinture_force', ['hydro-pump', 'dark-pulse', 'ice-beam', 'protect'], { ability: 'protean' }), T(448, 76, 'herbe_blanche', ['close-combat', 'meteor-mash', 'bullet-punch', 'protect']), T(468, 76, 'restes', ['dazzling-gleam', 'air-slash', 'follow-me', 'protect']), T(59, 77, 'orbe_vie', ['flare-blitz', 'extreme-speed', 'close-combat', 'protect'], { ability: 'intimidate' })],
    intro: ['Halte. Derrière moi, le gouffre. Devant moi, toi. Devine lequel des deux m\'inquiète le moins.', 'Mon Togekiss attire tous tes coups pendant que les autres frappent. Tu vas voir ce que c\'est, une équipe.'],
    lose: ['…D\'accord. C\'est toi qui m\'inquiètes le plus, maintenant.', 'Pour franchir le gouffre, fais tomber les rochers dans les trous. Ils feront un pont.'] },
  { id: 'eliteC', flag: 'eliteC', name: 'Aliénor', title: 'Topdresseuse', look: 'elite3', prize: 9000, title2: 'CAVERNE DE LA VICTOIRE · Topdresseuse Aliénor',
    team: [T(815, 77, 'orbe_vie', ['flare-blitz', 'high-jump-kick', 'sucker-punch', 'protect']), T(812, 77, 'veste_combat', ['wood-hammer', 'fake-out', 'high-horsepower', 'u-turn']), T(818, 77, 'lunettes_sages', ['hydro-pump', 'ice-beam', 'dark-pulse', 'protect']), T(445, 78, 'sitrus', ['earthquake', 'dragon-claw', 'rock-slide', 'swords-dance'], { ace: true })],
    intro: ['La lumière, là-bas, c\'est la sortie. Et moi, je suis la porte.', 'Personne n\'atteint le Col de l\'Émerveillement sans m\'avoir battue. Montre-moi ce que huit badges ont fait de toi !'],
    lose: ['Magnifique… Tu sens ce courant d\'air ? Ce sont les nuages. Tu vas marcher au-dessus d\'eux.', 'Le Palais est au bout du pont. Ne regarde pas en bas.'] },
];

/* ---------- le Conseil des 4 ---------- */
export const CONSEIL = [
  { id: 'andoni', flag: 'c4a', name: 'Andoni', title: 'Conseil des 4', floor: 1, theme: 'feu', prize: 18000, music: 'champion', banner: 'CONSEIL DES 4 · ANDONI, le Brasier',
    team: [
      T(324, 82, 'roche_chaude', ['heat-wave', 'earth-power', 'stealth-rock', 'protect'], { ability: 'drought' }),
      T(3, 82, 'orbe_vie', ['sludge-bomb', 'giga-drain', 'sleep-powder', 'protect'], { ability: 'chlorophyll' }),
      T(911, 83, 'restes', ['torch-song', 'shadow-ball', 'slack-off', 'will-o-wisp'], { ability: 'unaware' }),
      T(1005, 84, 'energie_booster', ['dragon-claw', 'crunch', 'earthquake', 'protect'], { ability: 'protosynthesis' }),
      T(727, 83, 'sitrus', ['fake-out', 'flare-blitz', 'knock-off', 'parting-shot'], { ability: 'intimidate' }),
      T(1000, 85, 'lunettes_choix', ['make-it-rain', 'shadow-ball', 'thunderbolt', 'dazzling-gleam'], { ability: 'good-as-gold', ace: true }),
    ],
    intro: ['Bienvenue au premier étage, {nom}. Ici, il n\'y a ni rocher à pousser, ni cachette. Il n\'y a que le soleil.', 'Je suis Andoni, premier du Conseil des 4. Mon Chartor allume le ciel, et tout ce qui est sous ce ciel brûle deux fois plus fort.', 'Huit badges, dis-tu ? Voyons s\'ils fondent !'],
    lose: ['Le soleil se couche… Voilà longtemps que personne n\'avait éteint mes flammes.', 'Monte. L\'étage suivant est beaucoup plus humide.'],
    win: 'Les braises ne s\'éteignent jamais vraiment. Reviens quand tu auras trouvé de l\'ombre.',
    after: 'Le soleil a parlé. Lisa t\'attend au-dessus : pense à tes Pokémon Plante et Électrik.' },
  { id: 'lisa', flag: 'c4b', name: 'Lisa', title: 'Conseil des 4', floor: 2, theme: 'eau', prize: 19000, music: 'champion', banner: 'CONSEIL DES 4 · LISA, la Marée',
    team: [
      T(279, 82, 'roche_humide', ['hurricane', 'scald', 'tailwind', 'protect'], { ability: 'drizzle' }),
      T(272, 82, 'veste_combat', ['fake-out', 'surf', 'giga-drain', 'ice-beam'], { ability: 'swift-swim' }),
      T(902, 84, 'bandeau_choix', ['wave-crash', 'aqua-jet', 'liquidation', 'superpower'], { ability: 'adaptability' }),
      T(977, 83, 'restes', ['wave-crash', 'order-up', 'earthquake', 'protect'], { ability: 'unaware' }),
      T(230, 83, 'orbe_vie', ['hydro-pump', 'draco-meteor', 'ice-beam', 'protect'], { ability: 'swift-swim' }),
      T(748, 85, 'boue_noire', ['baneful-bunker', 'scald', 'sludge-bomb', 'recover'], { ability: 'regenerator', ace: true }),
    ],
    intro: ['Chut… Écoute. Tu entends la pluie sur la verrière ? Elle ne s\'arrête jamais, à mon étage.', 'Je suis Lisa. Sous l\'averse, mes Pokémon nagent dans l\'air : ils frapperont avant que tu aies fini ta phrase.', 'Andoni t\'a réchauffé ? Très bien. Je vais te refroidir.'],
    lose: ['La marée se retire… Elle revient toujours, tu sais. Mais pas aujourd\'hui.', 'Le troisième étage est… étrange. Le temps n\'y coule pas dans le bon sens.'],
    win: 'On ne nage pas contre la marée. Reviens avec la bonne brasse.',
    after: 'La pluie s\'est calmée. Au-dessus, celui qu\'on appelle « Suicune » retourne le temps : là-haut, les lents frappent les premiers.' },
  { id: 'suicune', flag: 'c4c', name: '« Suicune »', title: 'Conseil des 4', floor: 3, theme: 'sable', prize: 20000, music: 'champion', banner: 'CONSEIL DES 4 · « SUICUNE », le Sablier',
    team: [
      T(450, 82, 'prine', ['earthquake', 'rock-slide', 'slack-off', 'protect'], { ability: 'sand-stream' }),
      T(530, 83, 'ceinture_force', ['high-horsepower', 'iron-head', 'rock-slide', 'protect'], { ability: 'sand-rush' }),
      T(245, 84, 'restes', ['calm-mind', 'scald', 'ice-beam', 'protect'], { ability: 'pressure', shiny: true }),
      T(488, 83, 'herbe_mental', ['trick-room', 'psychic', 'ice-beam', 'moonlight'], { ability: 'levitate' }),
      T(1003, 84, 'veste_combat', ['ruination', 'earthquake', 'heavy-slam', 'rock-slide'], { ability: 'vessel-of-ruin' }),
      T(901, 85, 'orbe_flamme', ['facade', 'high-horsepower', 'close-combat', 'protect'], { ability: 'guts', ace: true }),
    ],
    intro: ['…', 'On m\'appelle « Suicune ». Mon vrai nom, je l\'ai perdu dans le sable il y a longtemps. Lui, en revanche, ne m\'a jamais quitté.', 'Tempête de sable, puis Distorsion. D\'abord tu ne verras plus rien. Ensuite, tu ne comprendras plus rien. Commençons.'],
    lose: ['Le sablier s\'est retourné… contre moi. Voilà qui est nouveau.', 'Mon Suicune t\'a regardé comme il regarde le vent du nord. C\'est un compliment. Monte.'],
    win: 'Le sable finit toujours par tout recouvrir. Reviens quand tu sauras marcher dessus.',
    after: 'Le sable est retombé. Axel t\'attend au dernier étage du Conseil : là-haut, c\'est le vent qui commande.' },
  { id: 'axel', flag: 'c4d', name: 'Axel', title: 'Conseil des 4', floor: 4, theme: 'ciel', prize: 22000, music: 'champion', banner: 'CONSEIL DES 4 · AXEL, l\'Ouragan',
    team: [
      T(663, 82, 'ceinture_force', ['tailwind', 'brave-bird', 'flare-blitz', 'protect'], { ability: 'gale-wings' }),
      T(823, 83, 'restes', ['brave-bird', 'body-press', 'bulk-up', 'roost'], { ability: 'pressure' }),
      T(10019, 83, 'lunettes_choix', ['bleakwind-storm', 'hurricane', 'heat-wave', 'u-turn'], { ability: 'regenerator' }),
      T(149, 85, 'des_pipes', ['scale-shot', 'extreme-speed', 'fire-punch', 'dragon-dance'], { ability: 'multiscale', ace: true }),
      T(94, 84, 'orbe_vie', ['shadow-ball', 'sludge-bomb', 'hypnosis', 'protect']),
      T(145, 84, 'sitrus', ['thunderbolt', 'heat-wave', 'tailwind', 'roost'], { ability: 'static' }),
    ],
    intro: ['Te voilà enfin ! Du haut de mon étage, je t\'ai vu traverser le pont. Tu marches bien. Voyons si tu voles.', 'Je suis Axel, dernier rempart du Conseil des 4. Vent Arrière : mes Pokémon iront deux fois plus vite que les tiens. Et mon Ectoplasma… lui, tu ne le verras même pas venir.', 'Derrière moi, il n\'y a plus que le Maître. Accroche-toi !'],
    lose: ['Le vent est tombé d\'un coup… Tu l\'as coupé net. Incroyable.', 'Va. La dernière porte est ouverte. Celui qui t\'attend derrière a tout créé, ici. Même moi.'],
    win: 'On ne dompte pas un ouragan du premier coup. Reprends ton souffle, et reviens.',
    after: 'Le Conseil des 4 est tombé. Il ne reste que le sommet : le Maître WiWi t\'attend sous la verrière.' },
];

/* ---------- le Maître de la Ligue ---------- */
export const MAITRE = { id: 'wiwi', flag: 'ligue', name: 'WiWi', title: 'Maître', floor: 5, prize: 50000, music: 'legende', banner: 'MAÎTRE DE LA LIGUE · WIWI, le Créateur',
  team: [
    T(1008, 88, 'energie_booster', ['electro-drift', 'draco-meteor', 'volt-switch', 'protect'], { ability: 'hadron-engine' }),
    T(1007, 88, 'orbe_vie', ['collision-course', 'flare-blitz', 'dragon-claw', 'protect'], { ability: 'orichalcum-pulse' }),
    T(10193, 88, 'sitrus', ['glacial-lance', 'high-horsepower', 'trick-room', 'protect'], { ability: 'as-one-glastrier' }),
    T(384, 88, 'ceinture_force', ['dragon-ascent', 'extreme-speed', 'earthquake', 'dragon-dance'], { ability: 'air-lock', ace: true }),
    T(987, 88, 'lunettes_choix', ['shadow-ball', 'moonblast', 'dazzling-gleam', 'mystical-fire'], { ability: 'protosynthesis' }),
    T(1000, 88, 'restes', ['make-it-rain', 'shadow-ball', 'nasty-plot', 'protect'], { ability: 'good-as-gold' }),
  ],
  intro: ['Bienvenue au sommet. C\'est moi qui ai tracé chaque route, modélisé chaque arène, imaginé chaque dresseur et chaque épreuve que tu as surmontés.',
    'Tu as voyagé du train déraillé jusqu\'à l\'espace, battu la Team Flichte, et libéré les légendaires. Mais pour devenir le véritable Maître de Pokémon WiWi, tu dois me vaincre, moi, le créateur de ce monde.',
    'Mon équipe n\'a aucune faille. Montre-moi de quoi ton histoire est faite !'],
  lose: ['… … …', 'Aucune faille, disais-je. Tu en as trouvé une que je n\'avais pas écrite : toi.', 'J\'ai créé ce monde. Mais c\'est toi qui l\'as rendu vivant. Entre, {nom}. Le Panthéon t\'attend.'],
  win: 'Mon monde ne se laisse pas finir si facilement. Soigne ton équipe, et reviens me montrer la suite de ton histoire.' };

/* toutes les équipes, pour la vérification automatique des données */
export const ALL_TEAMS = [...VETERANS.flatMap(v => [v.a.team, v.b.team]), ...ELITES.map(e => e.team), ...CONSEIL.map(c => c.team), MAITRE.team];
