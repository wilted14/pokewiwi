/* =====================================================================
   RÉGLAGES DU JEU — tu peux modifier tout ce fichier librement.
   ===================================================================== */

export const CFG = {
  shinyChance: 0.008,        // ≈ 1 chance sur 125 qu'un Pokémon sauvage soit shiny
  alphaChance: 0.012,        // ≈ 1 chance sur 80 qu'il soit Alpha (plus gros, plus fort, bien plus cher)
  lotChance: 0.04,          // chance de gagner un lot en capturant un Pokémon normal
  lotChanceShiny: 0.20,     // … un Pokémon shiny
  lotChanceLegend: 0.30,    // … un Pokémon légendaire
  wildPerIsland: 16,        // Pokémon sauvages présents sur chaque île
  itemsPerIsland: 14,       // objets à ramasser sur chaque île
  dayMinutes: 30,           // durée d'une journée complète (en minutes réelles) — les îles se réinitialisent à chaque lever du soleil
};

/* ---------- ÉCONOMIE ---------- */
export const ECO = {
  startMoney: 3000,
  startBalls: { pokeball: 30, superball: 30, hyperball: 30 },
  ferryPrice: 300,                                   // voyage rapide vers une île déjà visitée
  giftValue: 5000,                                   // prix de revente d'un cadeau unique
  baseValue: { c: 150, u: 400, r: 1200, legend: 15000 },   // prix de base d'un Pokémon selon sa rareté
  shinyMult: 8, alphaMult: 3,
  // tailles : [id, nom, échelle, probabilité, multiplicateur de prix]
  sizes: [['mini', 'Mini', 0.92, 15, 0.8], ['normal', 'Normal', 1, 60, 1], ['grand', 'Grand', 1.08, 18, 1.4], ['geant', 'Géant', 1.16, 7, 2.2]],
  // rangs de dresseur (l'expérience vient des captures, des objets ramassés et des ventes)
  ranks: [
    { name: 'Mousse', xp: 0 }, { name: 'Matelot', xp: 400 }, { name: 'Navigateur', xp: 1500 },
    { name: 'Capitaine', xp: 4000 }, { name: 'Amiral', xp: 9000 }, { name: 'Légende des mers', xp: 20000 },
  ],
};
/* Prix et rang nécessaire pour acheter chaque ball à la boutique du port */
const SHOP = {
  pokeball: [200, 1], superball: [600, 1], hyperball: [1200, 1], honorball: [300, 1],
  filetball: [1000, 2], scubaball: [1000, 2], rapideball: [1000, 2], chronoball: [1000, 2], niveauball: [1000, 2], safariball: [1000, 2], soinball: [800, 2],
  luxeball: [1500, 3], luneball: [1500, 3], bisball: [1500, 3], massball: [1500, 3], loveball: [1500, 3], memoireball: [2000, 3],
  ultraball: [5000, 4], masterball: [50000, 5],
};

/* ---------- OBJETS À RAMASSER SUR LES ÎLES ---------- */
export const ITEMS = {
  oran: { name: 'Baie Oran', emoji: '🫐', price: 30, desc: 'Une baie bleue qui soigne un peu.' },
  ceriz: { name: 'Baie Ceriz', emoji: '🍒', price: 30, desc: 'Une baie rouge qui soigne la paralysie.' },
  pecha: { name: 'Baie Pêcha', emoji: '🍑', price: 30, desc: 'Une baie douce qui soigne le poison.' },
  framby: { name: 'Baie Framby', emoji: '🍓', price: 40, desc: 'Une baie appréciée des Pokémon sauvages.' },
  sitrus: { name: 'Baie Sitrus', emoji: '🍋', price: 80, held: true, desc: 'Une baie rare et très nourrissante. Tenue : à la moitié des PV, rend 1/4 des PV max (1 fois).' },
  miel: { name: 'Miel', emoji: '🍯', price: 150, desc: 'Un miel sucré qui attire les Pokémon.' },
  plume: { name: 'Belle Plume', emoji: '🪶', price: 300, desc: 'Une plume aux reflets magnifiques.' },
  tesson_r: { name: 'Tesson Rouge', emoji: '🔺', price: 200, desc: 'Un éclat de poterie ancienne, rouge.' },
  tesson_b: { name: 'Tesson Bleu', emoji: '🔷', price: 200, desc: 'Un éclat de poterie ancienne, bleu.' },
  coeur: { name: 'Écaille Cœur', emoji: '💗', price: 500, desc: "Une écaille en forme de cœur, très prisée des collectionneurs." },
  perle: { name: 'Perle', emoji: '⚪', price: 700, desc: 'Une jolie perle nacrée.' },
  grosse_perle: { name: 'Grosse Perle', emoji: '🫧', price: 2500, desc: 'Une perle énorme et parfaitement ronde.' },
  eau_myst: { name: 'Eau Mystique', emoji: '💦', price: 600, desc: 'Une goutte qui renforce les attaques Eau.' },
  charbon: { name: 'Charbon', emoji: '⚫', price: 600, desc: 'Un charbon brûlant venu du volcan.' },
  glace_et: { name: 'Glace Éternelle', emoji: '🧊', price: 600, desc: 'Un bloc de glace qui ne fond jamais.' },
  peau_metal: { name: 'Peau Métal', emoji: '⚙️', price: 800, desc: 'Une pellicule de métal très résistante.' },
  os_rare: { name: 'Os Rare', emoji: '🦴', price: 2500, desc: 'Un os ancien recherché par les musées.' },
  poussiere: { name: 'Poussière Étoile', emoji: '✨', price: 1000, desc: "Une poussière scintillante tombée d'une étoile." },
  morceau: { name: "Morceau d'Étoile", emoji: '🌟', price: 4000, desc: "Un éclat d'étoile filante très précieux." },
  tresor: { name: 'Trésor doré', emoji: '🏺', price: 2500, desc: "Le coffre d'une île déjà explorée s'est rempli à nouveau : un joli trésor à revendre." },
  potion: { name: 'Potion', emoji: '🧪', price: 150, desc: 'Restaure 20 PV à un Pokémon.' },
  super_potion: { name: 'Super Potion', emoji: '💜', price: 350, desc: 'Restaure 60 PV à un Pokémon.' },
  hyper_potion: { name: 'Hyper Potion', emoji: '💗', price: 600, desc: 'Restaure 120 PV à un Pokémon.' },
  total_soin: { name: 'Total Soin', emoji: '💊', price: 300, desc: 'Soigne toutes les altérations de statut (brûlure, poison, paralysie…).' },
  rappel: { name: 'Rappel', emoji: '💛', price: 750, desc: "Ranime un Pokémon K.O. avec la moitié de ses PV." },
  potion_max: { name: 'Potion Max', emoji: '💖', price: 1250, desc: "Restaure tous les PV d'un Pokémon." },
  guerison: { name: 'Guérison', emoji: '🌟', price: 1500, desc: "Restaure tous les PV d'un Pokémon et soigne ses altérations de statut." },
  huile: { name: 'Huile', emoji: '🫗', price: 600, desc: "Restaure 10 PP d'une capacité d'un Pokémon." },
  huile_max: { name: 'Huile Max', emoji: '🛢️', price: 1000, desc: "Restaure tous les PP d'une capacité d'un Pokémon." },
  pp_plus: { name: 'PP Plus', emoji: '🔺', price: 4900, desc: "Augmente les PP max d'une capacité (+20 % des PP de base, 3 fois au maximum par capacité)." },
  pepite: { name: 'Pépite', emoji: '🟡', price: 3000, desc: "Une pépite d'or pur." },
  grosse_pepite: { name: 'Grosse Pépite', emoji: '🥇', price: 10000, desc: "Une énorme pépite d'or. Une fortune !" },
  p_feu: { name: 'Pierre Feu', emoji: '🔥', price: 1500, desc: "Une pierre d'évolution brûlante." },
  p_eau: { name: 'Pierre Eau', emoji: '💧', price: 1500, desc: "Une pierre d'évolution bleu océan." },
  p_plante: { name: 'Pierre Plante', emoji: '🍃', price: 1500, desc: "Une pierre d'évolution feuillue." },
  p_foudre: { name: 'Pierre Foudre', emoji: '⚡', price: 1500, desc: "Une pierre d'évolution crépitante." },
  p_glace: { name: 'Pierre Glace', emoji: '❄️', price: 1500, desc: "Une pierre d'évolution glacée." },
  p_lune: { name: 'Pierre Lune', emoji: '🌙', price: 2000, desc: "Une pierre d'évolution tombée de la lune." },
  p_nuit: { name: 'Pierre Nuit', emoji: '🌑', price: 2000, desc: "Une pierre d'évolution aussi noire que la nuit." },
  p_eclat: { name: 'Pierre Éclat', emoji: '💎', price: 2000, desc: "Une pierre d'évolution étincelante." },
  nautile: { name: 'Fossile Nautile', emoji: '🐚', price: 3500, desc: "Le fossile d'un Pokémon préhistorique marin." },
  dome: { name: 'Fossile Dôme', emoji: '🪨', price: 3500, desc: "Un fossile en forme de carapace." },
  ambre: { name: 'Vieil Ambre', emoji: '🟠', price: 5000, desc: "De l'ambre contenant un ADN très ancien." },
  racine: { name: 'Fossile Racine', emoji: '🌿', price: 3500, desc: "Le fossile d'une racine préhistorique accrochée à un rocher." },
  griffe: { name: 'Fossile Griffe', emoji: '🦴', price: 3500, desc: "Le fossile d'une griffe d'un Pokémon marin très ancien." },
  crane: { name: 'Fossile Crâne', emoji: '💀', price: 4000, desc: "Le fossile d'un crâne extrêmement dur." },
  armure: { name: 'Fossile Armure', emoji: '🛡️', price: 4000, desc: "Le fossile d'une plaque d'armure préhistorique." },
  /* objets tenus (mode stratégique) : prix = prix de revente */
  prine: { name: 'Baie Prine', emoji: '🍐', price: 150, held: true, desc: "Tenue : soigne n'importe quel problème de statut ou la confusion (1 fois). Peut aussi être donnée hors combat." },
  restes: { name: 'Restes', emoji: '🍖', price: 2000, held: true, desc: 'Tenu : rend 1/16 des PV max à chaque fin de tour.' },
  boue_noire: { name: 'Boue Noire', emoji: '🟤', price: 1500, held: true, desc: 'Tenue : soigne 1/16 des PV par tour un Pokémon Poison ; blesse les autres (1/8).' },
  orbe_vie: { name: 'Orbe Vie', emoji: '🔮', price: 3000, held: true, desc: 'Tenu : attaques +30 %, mais coûte 1/10 des PV à chaque attaque qui touche.' },
  bandeau_choix: { name: 'Bandeau Choix', emoji: '🎀', price: 3000, held: true, desc: 'Tenu : Attaque ×1,5, mais le Pokémon reste bloqué sur la première capacité choisie.' },
  lunettes_choix: { name: 'Lunettes Choix', emoji: '🥽', price: 3000, held: true, desc: 'Tenues : Attaque Spé. ×1,5, mais le Pokémon reste bloqué sur la première capacité choisie.' },
  mouchoir_choix: { name: 'Mouchoir Choix', emoji: '🧣', price: 3000, held: true, desc: 'Tenu : Vitesse ×1,5, mais le Pokémon reste bloqué sur la première capacité choisie.' },
  ceinture_force: { name: 'Ceinture Force', emoji: '🥋', price: 1800, held: true, desc: 'Tenue : à PV max, survit à un coup qui devrait le mettre K.O. (1 fois).' },
  veste_combat: { name: 'Veste de Combat', emoji: '🦺', price: 2500, held: true, desc: 'Tenue : Défense Spé. ×1,5, mais interdit les capacités de statut.' },
  casque_brut: { name: 'Casque Brut', emoji: '⛑️', price: 2200, held: true, desc: 'Tenu : le Pokémon qui le frappe au contact perd 1/6 de ses PV.' },
  grosseracine: { name: 'Grosseracine', emoji: '🌱', price: 1200, held: true, desc: 'Tenue : les capacités qui drainent les PV soignent 30 % de plus.' },
  herbe_blanche: { name: 'Herbe Blanche', emoji: '🌿', price: 1000, held: true, desc: 'Tenue : annule une baisse de statistiques (1 fois).' },
  herbe_pouvoir: { name: 'Herbe Pouvoir', emoji: '☘️', price: 1200, held: true, desc: 'Tenue : lance tout de suite une attaque en deux tours (1 fois).' },
  orbe_flamme: { name: 'Orbe Flamme', emoji: '🔴', price: 1500, held: true, desc: 'Tenu : brûle son porteur à la fin du tour (idéal avec Cran).' },
  orbe_toxik: { name: 'Orbe Toxik', emoji: '🟣', price: 1500, held: true, desc: 'Tenu : empoisonne gravement son porteur à la fin du tour (idéal avec Soin Poison).' },
  /* objets tenus « méta » (stratégie avancée) */
  lentilscope: { name: 'Lentilscope', emoji: '🔍', price: 1500, held: true, desc: 'Tenu : augmente le taux de coups critiques de son porteur.' },
  bandeau_muscle: { name: 'Bandeau Muscle', emoji: '💪', price: 1200, held: true, desc: 'Tenu : la puissance des attaques physiques augmente de 10 %.' },
  lunettes_sages: { name: 'Lunettes Sages', emoji: '👓', price: 1200, held: true, desc: 'Tenues : la puissance des attaques spéciales augmente de 10 %.' },
  ceinture_pro: { name: 'Ceinture Pro', emoji: '🎗️', price: 2000, held: true, desc: 'Tenue : les attaques super efficaces font 20 % de dégâts en plus.' },
  evoluroc: { name: 'Évoluroc', emoji: '💠', price: 2500, held: true, desc: 'Tenu : Défense et Défense Spé. ×1,5, seulement si le Pokémon peut encore évoluer.' },
  grelot_coque: { name: 'Grelot Coque', emoji: '🔔', price: 2000, held: true, desc: 'Tenu : le porteur récupère 1/8 des dégâts qu’il inflige.' },
  ballon: { name: 'Ballon', emoji: '🎈', price: 1500, held: true, desc: 'Tenu : le porteur flotte et ne craint plus les attaques Sol… jusqu’à ce qu’une attaque fasse éclater le Ballon.' },
  herbe_mental: { name: 'Herbe Mental', emoji: '🍀', price: 1200, held: true, desc: 'Tenue : libère le porteur de la Provoc, de l’Encore ou de l’attirance (1 fois).' },
  grosses_bottes: { name: 'Grosses Bottes', emoji: '🥾', price: 2500, held: true, desc: 'Tenues : le porteur ne subit plus les Picots, Pics Toxik, Piège de Roc ni Toile Gluante.' },
  vulne_assurance: { name: 'Vulné-Assurance', emoji: '📜', price: 2500, held: true, desc: 'Tenue : si une attaque super efficace touche le porteur, son Attaque et son Attaque Spé. montent de 2 niveaux (1 fois).' },
  des_pipes: { name: 'Dés Pipés', emoji: '🎲', price: 2000, held: true, desc: 'Tenus : les attaques qui frappent de 2 à 5 fois frappent toujours 4 ou 5 fois.' },
  cape_furtive: { name: 'Cape Furtive', emoji: '🧥', price: 2200, held: true, desc: 'Tenue : protège le porteur des effets secondaires des attaques (brûlure, peur, baisse de stats…).' },
  lumargile: { name: 'Lumargile', emoji: '🟫', price: 2000, held: true, desc: 'Tenue : Protection, Mur Lumière et Voile Aurore lancés par le porteur durent 8 tours au lieu de 5.' },
  roche_chaude: { name: 'Roche Chaude', emoji: '☀️', price: 1500, held: true, desc: 'Tenue : le soleil déclenché par le porteur dure 8 tours au lieu de 5.' },
  roche_humide: { name: 'Roche Humide', emoji: '🌧️', price: 1500, held: true, desc: 'Tenue : la pluie déclenchée par le porteur dure 8 tours au lieu de 5.' },
  roche_lisse: { name: 'Roche Lisse', emoji: '🏜️', price: 1500, held: true, desc: 'Tenue : la tempête de sable déclenchée par le porteur dure 8 tours au lieu de 5.' },
  roche_glace: { name: 'Roche Glace', emoji: '🧊', price: 1500, held: true, desc: 'Tenue : la grêle ou la neige déclenchée par le porteur dure 8 tours au lieu de 5.' },
  /* CT de pièges (réutilisables) */
  ct_rocks: { name: 'CT Piège de Roc', emoji: '💿', price: 4000, ct: 'stealth-rock', desc: "Apprend Piège de Roc : des pierres blessent chaque Pokémon adverse qui entre au combat. Réutilisable." },
  ct_spikes: { name: 'CT Picots', emoji: '💿', price: 3500, ct: 'spikes', desc: 'Apprend Picots : blessent les Pokémon adverses au sol qui entrent au combat (jusqu’à 3 couches). Réutilisable.' },
  ct_tspikes: { name: 'CT Pics Toxik', emoji: '💿', price: 3500, ct: 'toxic-spikes', desc: 'Apprend Pics Toxik : empoisonnent les Pokémon adverses au sol qui entrent au combat. Réutilisable.' },
  ct_web: { name: 'CT Toile Gluante', emoji: '💿', price: 4000, ct: 'sticky-web', desc: 'Apprend Toile Gluante : baisse la Vitesse des Pokémon adverses au sol qui entrent au combat. Réutilisable.' },
};
/* ---------- BOUTIQUE STRATÉGIQUE : prix d'achat, badges nécessaires ---------- */
export const STRAT_SHOP = [
  { id: 'sitrus', price: 400, badges: 0 }, { id: 'prine', price: 350, badges: 0 },
  { id: 'restes', price: 4000, badges: 1 }, { id: 'grosseracine', price: 2400, badges: 1 }, { id: 'herbe_blanche', price: 2000, badges: 1 },
  { id: 'boue_noire', price: 3000, badges: 2 }, { id: 'ceinture_force', price: 3600, badges: 2 }, { id: 'casque_brut', price: 4400, badges: 2 }, { id: 'herbe_pouvoir', price: 2400, badges: 2 },
  { id: 'ct_rocks', price: 8000, badges: 2 }, { id: 'ct_spikes', price: 7000, badges: 2 }, { id: 'ct_tspikes', price: 7000, badges: 2 },
  { id: 'orbe_vie', price: 6000, badges: 3 }, { id: 'bandeau_choix', price: 6000, badges: 3 }, { id: 'lunettes_choix', price: 6000, badges: 3 }, { id: 'mouchoir_choix', price: 6000, badges: 3 },
  { id: 'veste_combat', price: 5000, badges: 3 }, { id: 'orbe_flamme', price: 3000, badges: 3 }, { id: 'orbe_toxik', price: 3000, badges: 3 }, { id: 'ct_web', price: 8000, badges: 3 },
  // objets « méta »
  { id: 'lentilscope', price: 3000, badges: 1 }, { id: 'bandeau_muscle', price: 2500, badges: 1 }, { id: 'lunettes_sages', price: 2500, badges: 1 }, { id: 'ceinture_pro', price: 4000, badges: 2 }, { id: 'evoluroc', price: 5000, badges: 2 }, { id: 'grelot_coque', price: 4000, badges: 2 }, { id: 'ballon', price: 3000, badges: 2 }, { id: 'herbe_mental', price: 2400, badges: 2 }, { id: 'grosses_bottes', price: 5000, badges: 3 }, { id: 'vulne_assurance', price: 5000, badges: 3 }, { id: 'des_pipes', price: 4000, badges: 3 }, { id: 'cape_furtive', price: 4500, badges: 3 }, { id: 'lumargile', price: 4000, badges: 3 }, { id: 'roche_chaude', price: 3000, badges: 3 }, { id: 'roche_humide', price: 3000, badges: 3 }, { id: 'roche_lisse', price: 3000, badges: 3 }, { id: 'roche_glace', price: 3000, badges: 3 },
];
/* Objets que l'on trouve selon le type d'île : [objet, poids] */
export const LOOT = {
  glace: [['glace_et', 6], ['p_glace', 3], ['framby', 8], ['perle', 4], ['poussiere', 2], ['morceau', 0.6]],
  volcan: [['charbon', 7], ['p_feu', 4], ['tesson_r', 7], ['pepite', 2], ['ambre', 0.8], ['crane', 0.5], ['grosse_pepite', 0.3]],
  tropical: [['oran', 8], ['pecha', 8], ['sitrus', 4], ['perle', 4], ['grosse_perle', 1.2], ['coeur', 3], ['eau_myst', 3], ['p_eau', 2], ['racine', 0.8]],
  mystique: [['ceriz', 7], ['p_lune', 3], ['poussiere', 4], ['morceau', 1.2], ['p_eclat', 2], ['coeur', 3]],
  sombre: [['p_nuit', 4], ['os_rare', 2], ['tesson_b', 7], ['morceau', 1], ['ceriz', 6], ['crane', 0.8]],
  rocher: [['tesson_b', 7], ['perle', 4], ['nautile', 1], ['dome', 1], ['griffe', 0.9], ['racine', 0.6], ['pepite', 1.5], ['eau_myst', 3]],
  jungle: [['miel', 7], ['oran', 6], ['sitrus', 4], ['p_plante', 4], ['plume', 4], ['grosse_pepite', 0.4]],
  fer: [['peau_metal', 6], ['tesson_r', 6], ['pepite', 3], ['os_rare', 1.5], ['armure', 0.9], ['grosse_pepite', 0.6]],
  prairie: [['oran', 7], ['miel', 5], ['plume', 5], ['p_foudre', 3], ['pepite', 1.5], ['framby', 6]],
};

/* ---------- LOTS SPÉCIAUX ----------
   stock : nombre d'exemplaires à gagner (partagé entre tous les joueurs de cet ordinateur,
           mémorisé même si on ferme le jeu). Mets Infinity pour illimité.
   weight : probabilité relative entre les lots.                                          */
export const LOTS = [
  { id: 'nitro', name: 'Discord Nitro', sub: "Abonnement Discord Nitro", img: 'assets/lots/nitro.png', color: '#7b5cff', color2: '#d36bff', stock: 1, weight: 30 },
  { id: 'nso', name: 'Nintendo Switch Online', sub: "3 mois d'abonnement", img: 'assets/lots/nso.png', color: '#e3262a', color2: '#ff7a4a', stock: 1, weight: 30 },
  { id: 'battlepass', name: 'Battle Pass au choix', sub: 'Dans le jeu de ton choix', img: 'assets/lots/battlepass.png', color: '#f0a01e', color2: '#ffd44d', stock: 1, weight: 25 },
  { id: 'ocarina', name: 'Ocarina of Time', sub: 'Jeu vidéo — The Legend of Zelda', img: 'assets/lots/ocarina.png', color: '#16a58c', color2: '#4fe6cf', stock: 1, weight: 15 },
];

/* ---------- BALLS (tes illustrations) ----------
   mult(ctx) renvoie le multiplicateur de capture. ctx = { mon, isl, turn, night, owned }   */
export const BALLS = [
  { id: 'pokeball', name: 'Poké Ball', color: '#ff5a4f', desc: 'La ball classique.', mult: () => 1 },
  { id: 'superball', name: 'Super Ball', color: '#4f8dff', desc: 'Un peu plus efficace (×1,5).', mult: () => 1.5 },
  { id: 'hyperball', name: 'Hyper Ball', color: '#ffd23f', desc: 'Très efficace (×2).', mult: () => 2 },
  { id: 'ultraball', name: 'Ultra Ball', color: '#57d0ff', desc: 'Faite pour les légendaires (×5), faible sur les autres.', mult: c => c.mon.legend ? 5 : 0.3 },
  { id: 'masterball', name: 'Master Ball', color: '#a35cff', desc: 'Capture à coup sûr, même un légendaire !', mult: () => 999 },
  { id: 'safariball', name: 'Safari Ball', color: '#7cbf4a', desc: 'Idéale dans la jungle et les prairies (×2,5).', mult: c => ['jungle', 'prairie'].includes(c.isl.biome) ? 2.5 : 1.2 },
  { id: 'scubaball', name: 'Scuba Ball', color: '#3cb4ff', desc: 'Pour les Pokémon Eau (×3,5).', mult: c => c.mon.types.includes('Eau') ? 3.5 : 1 },
  { id: 'filetball', name: 'Filet Ball', color: '#2fd0d0', desc: 'Pour les Pokémon Eau et Insecte (×3).', mult: c => (c.mon.types.includes('Eau') || c.mon.types.includes('Insecte')) ? 3 : 1 },
  { id: 'rapideball', name: 'Rapide Ball', color: '#ffd23f', desc: 'Très forte au premier lancer (×5).', mult: c => c.turn === 1 ? 5 : 1 },
  { id: 'chronoball', name: 'Chrono Ball', color: '#e8443a', desc: 'De plus en plus forte à chaque lancer.', mult: c => Math.min(4, 1 + 0.5 * (c.turn - 1)) },
  { id: 'honorball', name: 'Honor Ball', color: '#bfe6ff', desc: 'Élégante, efficacité normale.', mult: () => 1 },
  { id: 'loveball', name: 'Love Ball', color: '#ff8fc8', desc: 'Pour les Pokémon Fée (×3).', mult: c => c.mon.types.includes('Fée') ? 3 : 1 },
  { id: 'massball', name: 'Masse Ball', color: '#5b82ff', desc: 'Pour les Pokémon très lourds (×3).', mult: c => c.mon.heavy ? 3 : 0.8 },
  { id: 'luxeball', name: 'Luxe Ball', color: '#ffc93c', desc: 'Luxueuse (×1,2).', mult: () => 1.2 },
  { id: 'memoireball', name: 'Mémoire Ball', color: '#ff5a4a', desc: 'Pour les grands moments (×1,5).', mult: () => 1.5 },
  { id: 'soinball', name: 'Soin Ball', color: '#c9a6ff', desc: 'Douce et apaisante (×1,2).', mult: () => 1.2 },
  { id: 'niveauball', name: 'Niveau Ball', color: '#f2c230', desc: 'Forte sur les Pokémon de bas niveau.', mult: c => c.mon.level < 20 ? 4 : c.mon.level < 30 ? 2 : 1 },
  { id: 'luneball', name: 'Lune Ball', color: '#2fb6d8', desc: 'Puissante la nuit et sur les îles lunaires (×4).', mult: c => (c.night || ['lune', 'nouvellune'].includes(c.isl.id)) ? 4 : 1 },
  { id: 'bisball', name: 'Bis Ball', color: '#e0443a', desc: 'Pour une espèce déjà capturée (×3,5).', mult: c => c.owned ? 3.5 : 1 },
].map(b => ({ ...b, img: `assets/balls/${b.id}.png`, price: SHOP[b.id][0], rank: SHOP[b.id][1] }));

/* ---------- Illustrations pour les voiles ---------- */
export const MEDAILLONS = [
  ['pikachu', 'Pikachu'], ['sagesse_entre_ciel_et_mer_lugia', 'Lugia'], ['sagesse_entre_ciel_et_mer_ho_oh', 'Ho-Oh'], ['mewtwo', 'Mewtwo'],
  ['source_secrete_suicune', 'Suicune'], ['gardiens_astraux_lunala', 'Lunala'], ['dracaufeu_chromatique', 'Dracaufeu shiny'], ['embrasement_ecarlate_mega_dracaufeu_y', 'Méga-Dracaufeu Y'],
  ['aura_palpitante_mega_lucario', 'Méga-Lucario'], ['mega_ascension_mega_leviator', 'Méga-Léviator'], ['mega_altaria', 'Méga-Altaria'], ['parade_onirique_mega_gardevoir', 'Méga-Gardevoir'],
  ['la_clairiere_d_evoli_evoli', 'Évoli'], ['victini', 'Victini'], ['meloetta', 'Meloetta'], ['typhlosion', 'Typhlosion'],
  ['meganium', 'Méganium'], ['aligatueur', 'Aligatueur'], ['gallame', 'Gallame'], ['charmilly', 'Charmilly'],
  ['toudoudou', 'Toudoudou'], ['morpeko', 'Morpeko'], ['voltoutou', 'Voltoutou'], ['nigosier', 'Nigosier'],
  ['gobou', 'Gobou'], ['larmeleon', 'Larméléon'], ['poussacha', 'Poussacha'], ['merveilles_de_paldea_chochodile', 'Chochodile'],
  ['cynthia', 'Cynthia'], ['serena', 'Serena'], ['lilie', 'Lilie'], ['gladio', 'Gladio'], ['pepper', 'Pepper'], ['mashynn', 'Mashynn'],
].map(([id, name]) => ({ id, name, img: `assets/medaillons/${id}.png` }));

export const FRESQUES = [
  'pika', 'leviator', 'lochlass', 'rayquaza', 'lunala', 'mew', 'ho-oh', 'latias', 'suicune', 'darkrai', 'creselia', 'dialga', 'arceus', 'dracaufeu',
  'lucario', 'gardevoir-nymphali', 'mentali', 'arcanin', 'carchacrok', 'drattack', 'tyranocif', 'kabutops', 'relicanth', 'jirashi', 'mimiki',
  'meganium', 'typhlosion-hisui', 'cisayox', 'amphinobi', 'akwakwak', 'cotovol', 'draco', 'gobou', 'lagron', 'lanssorien', 'miaouss', 'ramoloss',
  'toutenkafer', 'zarbi', 'cree',
].map(id => ({ id, name: id.replace(/-/g, ' ').replace(/^./, c => c.toUpperCase()), img: `assets/fresques/${id}.jpg` }));

/* ---------- Pokémon : [n° Pokédex, nom, types, taille s/m/l, rareté c/u/r, lourd] ---------- */
const P = (dex, name, types, size = 's', rarity = 'c', heavy = false) => ({ dex, name, types: types.split('/'), size, rarity, heavy });
const L = (dex, name, types, heavy = false) => ({ dex, name, types: types.split('/'), size: 'L', rarity: 'legend', legend: true, heavy });

/* ---------- ÎLES ----------
   shape : beach (hauteur plage), hill (relief), peaks [x,z,hauteur,largeur], crater, lagoon, cluster (îlots), plateau, cliff */
export const ISLANDS = [
  {
    id: 'ecume', name: 'Îles Écume', onName: 'sur les Îles Écume', mapName: 'Écume', region: 'Kanto', biome: 'glace', mapColor: '#d6f1ff',
    x: 0, z: -950, R: 125, seed: 1.37, levels: [24, 40],
    shape: { hill: 12, peaks: [[15, -25, 50, 24], [-42, 22, 34, 17]] },
    spawns: [P(86, 'Otaria', 'Eau'), P(87, 'Lamantine', 'Eau/Glace', 'l', 'u', true), P(124, 'Lippoutou', 'Glace/Psy', 'm', 'u'), P(220, 'Marcacrin', 'Glace/Sol'), P(225, 'Cadoizo', 'Glace/Vol'), P(361, 'Stalgamin', 'Glace'), P(459, 'Blizzi', 'Plante/Glace', 'm'), P(131, 'Lokhlass', 'Eau/Glace', 'l', 'r', true)],
    legend: { ...L(144, 'Artikodin', 'Glace/Vol'), at: [-42, 22] },
    gift: { id: 'plume_glacee', at: [15, -25], emoji: '🪶', det: 'la ', name: "Plume Glacée d'Artikodin", desc: "Une plume translucide qui ne fond jamais. On raconte qu'elle fait tomber la neige en plein été." },
  },
  {
    id: 'cramois', name: "Cramois'Île", onName: "sur Cramois'Île", mapName: "Cramois'Île", region: 'Kanto', biome: 'volcan', mapColor: '#ff5a36',
    x: 760, z: -600, R: 115, seed: 4.13, levels: [30, 45],
    shape: { hill: 4, cone: 60, crater: { r0: 13, r1: 22, floor: 36, fill: 'lava' } },
    spawns: [P(58, 'Caninos', 'Feu', 'm'), P(77, 'Ponyta', 'Feu', 'm'), P(126, 'Magmar', 'Feu', 'm', 'u'), P(218, 'Limagma', 'Feu'), P(322, 'Chamallot', 'Feu/Sol', 'm'), P(324, 'Chartor', 'Feu', 'm', 'u', true), P(4, 'Salamèche', 'Feu', 's', 'r'), P(240, 'Magby', 'Feu', 's', 'u'), P(653, 'Feunnec', 'Feu', 's', 'r'), P(667, 'Hélionceau', 'Feu/Normal', 's', 'u')],
    legend: { ...L(146, 'Sulfura', 'Feu/Vol'), at: [0, 30] },
    gift: { id: 'plume_arc', at: [0, -30], emoji: '🌈', det: 'la ', name: 'Plume Arc-en-Ciel', desc: "Elle brille des sept couleurs du ciel et réchauffe le cœur de celui qui la trouve." },
  },
  {
    id: 'orange', name: 'Archipel Orange', onName: "dans l'Archipel Orange", mapName: 'Orange', region: 'Archipel Orange', biome: 'tropical', mapColor: '#ffbf5a',
    x: 0, z: 950, R: 115, seed: 2.71, levels: [10, 25],
    shape: { hill: 4, lagoon: { r: 34, depth: -0.8 }, islets: [[0.55, 1.24, 15], [2.4, 1.26, 11]], sandbar: true },
    spawns: [P(1, 'Bulbizarre', 'Plante/Poison', 's', 'r'), P(7, 'Carapuce', 'Eau', 's', 'r'), P(43, 'Mystherbe', 'Plante/Poison'), P(102, 'Noeunoeuf', 'Plante/Psy'), P(183, 'Marill', 'Eau/Fée'), P(133, 'Évoli', 'Normal', 's', 'r'), P(116, 'Hypotrempe', 'Eau'), P(120, 'Stari', 'Eau'), P(912, 'Coiffeton', 'Eau', 's', 'r'), P(928, 'Olivini', 'Plante/Normal')],
    legend: { ...L(490, 'Manaphy', 'Eau'), at: 'islet0' },
    gift: { id: 'oeuf_manaphy', at: [0, 0], emoji: '🥚', det: "l'", name: 'Œuf de Manaphy', desc: "Un œuf bleu translucide, tiède au toucher, posé au cœur du lagon. Il bat au rythme des marées." },
  },
  {
    id: 'lune', name: 'Île Pleine Lune', onName: "sur l'Île Pleine Lune", mapName: 'Pleine Lune', region: 'Sinnoh', biome: 'mystique', mapColor: '#b57bff',
    x: -950, z: 0, R: 130, seed: 5.93, levels: [25, 40],
    shape: { hill: 12, plateau: { r: 12, h: 24 }, center: 14 },
    spawns: [P(35, 'Mélofée', 'Fée'), P(173, 'Mélo', 'Fée'), P(280, 'Tarsal', 'Psy/Fée'), P(200, 'Feuforêve', 'Spectre', 'm', 'u'), P(337, 'Séléroc', 'Roche/Psy', 'm', 'u'), P(433, 'Korillon', 'Psy'), P(175, 'Togepi', 'Fée', 's', 'r'), P(282, 'Gardevoir', 'Psy/Fée', 'l', 'r'), P(669, 'Flabébé', 'Fée'), P(926, 'Pâtachiot', 'Fée', 's', 'u')],
    legend: { ...L(488, 'Cresselia', 'Psy'), at: [0, 0] },
    gift: { id: 'aile_lunaire', at: [42, -36], emoji: '🌙', det: "l'", name: 'Aile Lunaire de Cresselia', desc: "Une plume en croissant qui chasse les cauchemars de ceux qui dorment à bord." },
  },
  {
    id: 'tourbillon', name: 'Îles Tourbillon', onName: 'sur les Îles Tourbillon', mapName: 'Tourbillon', region: 'Johto', biome: 'rocher', mapColor: '#7fb2c9',
    x: 950, z: 150, R: 135, seed: 3.31, levels: [28, 45],
    shape: { hill: 9, cliff: true, cluster: [[-52, -42, 46], [58, -30, 40], [10, 58, 48], [-64, 58, 28]] },
    whirlpools: [[4, -12], [-18, 22], [44, 26]],
    spawns: [P(72, 'Tentacool', 'Eau/Poison', 'm'), P(98, 'Krabby', 'Eau'), P(118, 'Poissirène', 'Eau'), P(129, 'Magicarpe', 'Eau'), P(130, 'Léviator', 'Eau/Vol', 'l', 'r', true), P(222, 'Corayon', 'Eau/Roche', 's', 'u'), P(170, 'Loupio', 'Eau/Électrik'), P(41, 'Nosferapti', 'Poison/Vol')],
    legend: { ...L(249, 'Lugia', 'Psy/Vol'), at: [-52, -42] },
    gift: { id: 'argentaile', at: [10, 58], emoji: '🪽', det: "l'", name: "Argent'Aile", desc: "Une plume argentée tombée des ailes de Lugia. Elle apaise les tempêtes." },
  },
  {
    id: 'sud', name: 'Île du Sud', onName: "sur l'Île du Sud", mapName: 'Île du Sud', region: 'Hoenn', biome: 'tropical', mapColor: '#ffd27a',
    x: 640, z: 700, R: 70, seed: 6.61, levels: [20, 35],
    shape: { hill: 6, center: 8 },
    spawns: [P(311, 'Posipi', 'Électrik'), P(312, 'Négapi', 'Électrik'), P(333, 'Tylton', 'Normal/Vol'), P(351, 'Morphéo', 'Normal', 's', 'u'), P(278, 'Goélise', 'Eau/Vol'), P(357, 'Tropius', 'Plante/Vol', 'l', 'u', true), P(656, 'Grenousse', 'Eau', 's', 'r')],
    legend: { ...L(380, 'Latias', 'Dragon/Psy'), alt: L(381, 'Latios', 'Dragon/Psy'), at: [0, 10] },
    gift: { id: 'rosee_ame', at: [20, -14], emoji: '💧', det: 'la ', name: 'Rosée Âme', desc: "Une perle d'eau qui contient l'âme bienveillante d'un gardien des mers." },
  },
  {
    id: 'liberte', name: 'Île Liberté', onName: "sur l'Île Liberté", mapName: 'Liberté', region: 'Unys', biome: 'prairie', mapColor: '#9be38a',
    x: -640, z: 700, R: 85, seed: 7.21, levels: [12, 28],
    shape: { hill: 7 },
    spawns: [P(504, 'Ratentif', 'Normal'), P(519, 'Poichigeon', 'Normal/Vol'), P(506, 'Ponchiot', 'Normal'), P(495, 'Vipélierre', 'Plante', 's', 'r'), P(498, 'Gruikui', 'Feu', 's', 'r'), P(501, 'Moustillon', 'Eau', 's', 'r'), P(570, 'Zorua', 'Ténèbres', 's', 'u'), P(543, 'Venipatte', 'Insecte/Poison'), P(661, 'Passerouge', 'Normal/Vol'), P(906, 'Poussacha', 'Plante', 's', 'r'), P(915, 'Gourmelet', 'Normal')],
    legend: { ...L(494, 'Victini', 'Psy/Feu'), at: [0, -24] },
    gift: { id: 'passe_liberte', at: [26, 22], emoji: '🎫', det: 'le ', name: 'Passe Liberté', desc: "Un billet ancien qui ouvrait jadis les portes du phare de l'île." },
  },
  {
    id: 'melemele', name: 'Île de Mele-Mele', onName: "sur l'Île de Mele-Mele", mapName: 'Mele-Mele', region: 'Alola', biome: 'tropical', mapColor: '#ffb347',
    x: -700, z: -700, R: 170, seed: 8.47, levels: [15, 32],
    shape: { hill: 10, peaks: [[30, -40, 58, 36]] },
    spawns: [P(731, 'Picassaut', 'Normal/Vol'), P(734, 'Manglouton', 'Normal'), P(722, 'Brindibou', 'Plante/Vol', 's', 'r'), P(725, 'Flamiaou', 'Feu', 's', 'r'), P(728, 'Otaquin', 'Eau', 's', 'r'), P(744, 'Rocabot', 'Roche', 's', 'u'), P(742, 'Bombydou', 'Insecte/Fée'), P(739, 'Crabagarre', 'Combat'), P(25, 'Pikachu', 'Électrik', 's', 'u')],
    legend: { ...L(785, 'Tokorico', 'Électrik/Fée'), at: [-55, 45] },
    gift: { id: 'cristal_z', at: [30, -40], emoji: '⚡', det: 'le ', name: 'Cristal Z de Tokorico', desc: "Un cristal crépitant d'électricité, offert par le gardien de l'île." },
  },
  {
    id: 'nouvellune', name: 'Île Nouvellune', onName: "sur l'Île Nouvellune", mapName: 'Nouvellune', region: 'Sinnoh', biome: 'sombre', mapColor: '#5b4a7a',
    x: -1800, z: -350, R: 110, seed: 9.17, levels: [35, 50],
    shape: { hill: 10, bowl: { r: 26, depth: 6 } },
    spawns: [P(92, 'Fantominus', 'Spectre/Poison', 'm'), P(198, 'Cornèbre', 'Ténèbres/Vol'), P(197, 'Noctali', 'Ténèbres', 'm', 'r'), P(302, 'Ténéfix', 'Ténèbres/Spectre', 's', 'u'), P(355, 'Skelénox', 'Spectre'), P(359, 'Absol', 'Ténèbres', 'm', 'r'), P(425, 'Baudrey', 'Spectre/Vol', 'm'), P(94, 'Ectoplasma', 'Spectre/Poison', 'l', 'r')],
    legend: { ...L(491, 'Darkrai', 'Ténèbres'), at: [0, 0] },
    gift: { id: 'lune_noire', at: [34, 30], emoji: '🌑', det: 'la ', name: 'Lune Noire', desc: "Un éclat d'ombre qui murmure des rêves étranges. À ne pas garder sous l'oreiller !" },
  },
  {
    id: 'shamouti', name: 'Île de Shamouti', onName: "sur l'Île de Shamouti", mapName: 'Shamouti', region: 'Archipel Orange', biome: 'tropical', mapColor: '#ffe066',
    x: 300, z: 1850, R: 125, seed: 10.3, levels: [30, 48],
    shape: { hill: 8, plateau: { r: 11, h: 22 }, center: 16, islets: [[0.6, 1.3, 14], [2.7, 1.3, 14], [4.7, 1.3, 14]] },
    spawns: [P(54, 'Psykokwak', 'Eau'), P(172, 'Pichu', 'Électrik'), P(179, 'Wattouat', 'Électrik'), P(81, 'Magnéti', 'Électrik/Acier'), P(147, 'Minidraco', 'Dragon', 'm', 'r'), P(148, 'Draco', 'Dragon', 'l', 'r'), P(21, 'Piafabec', 'Normal/Vol'), P(909, 'Chochodile', 'Feu', 's', 'r')],
    legend: { ...L(145, 'Électhor', 'Électrik/Vol'), at: [0, -46] },
    gift: { id: 'tresor_shamouti', at: [0, 0], emoji: '🔴', det: 'le ', name: 'Trésor de Shamouti', desc: "L'une des trois sphères sacrées qui gardent l'équilibre entre le feu, la glace et la foudre." },
  },
  {
    id: 'lointaine', name: 'Île Lointaine', onName: "sur l'Île Lointaine", mapName: 'Lointaine', region: 'Hoenn', biome: 'jungle', mapColor: '#3fae5a',
    x: 1750, z: 1150, R: 130, seed: 11.9, levels: [25, 40],
    shape: { hill: 14 },
    spawns: [P(285, 'Balignon', 'Plante'), P(191, 'Tournegrin', 'Plante'), P(190, 'Capumain', 'Normal'), P(123, 'Insécateur', 'Insecte/Vol', 'm', 'u'), P(127, 'Scarabrute', 'Insecte', 'm', 'u'), P(214, 'Scarhino', 'Insecte/Combat', 'm', 'u'), P(287, 'Parecool', 'Normal'), P(650, 'Marisson', 'Plante', 's', 'r'), P(704, 'Mucuscule', 'Dragon', 's', 'u')],
    legend: { ...L(151, 'Mew', 'Psy'), at: [22, -22] },
    gift: { id: 'vieille_carte', at: [-38, 32], emoji: '🗺️', det: 'la ', name: 'Vieille Carte Mystique', desc: "Une carte jaunie qui mène à une île que personne n'a jamais revue." },
  },
  {
    id: 'algatia', name: 'Algatia', onName: 'à Algatia', mapName: 'Algatia', region: 'Hoenn', biome: 'rocher', mapColor: '#6fa8dc',
    x: 1800, z: -750, R: 140, seed: 12.7, levels: [35, 50],
    shape: { hill: 5, ring: { r0: 48, r1: 82, h: 42, floor: -1.1 } },
    spawns: [P(349, 'Barpau', 'Eau', 's', 'u'), P(350, 'Milobellus', 'Eau', 'l', 'r'), P(370, 'Lovdisc', 'Eau'), P(339, 'Barloche', 'Eau/Sol'), P(226, 'Démanta', 'Eau/Vol', 'l', 'u'), P(366, 'Coquiperl', 'Eau'), P(318, 'Carvanha', 'Eau/Ténèbres')],
    legend: { ...L(382, 'Kyogre', 'Eau', true), at: [0, 0] },
    gift: { id: 'orbe_bleu', at: [0, -64], emoji: '🔵', det: "l'", name: 'Orbe Bleu', desc: "Une sphère d'un bleu profond, liée aux pluies diluviennes et aux océans." },
  },
  {
    id: 'fer', name: 'Île de Fer', onName: "sur l'Île de Fer", mapName: 'Fer', region: 'Sinnoh', biome: 'fer', mapColor: '#9aa5b1',
    x: -600, z: -1800, R: 100, seed: 13.3, levels: [30, 45],
    shape: { hill: 18, cliff: true },
    spawns: [P(447, 'Riolu', 'Combat', 's', 'u'), P(448, 'Lucario', 'Combat/Acier', 'm', 'r'), P(74, 'Racaillou', 'Roche/Sol'), P(95, 'Onix', 'Roche/Sol', 'l', 'c', true), P(208, 'Steelix', 'Acier/Sol', 'l', 'r', true), P(304, 'Galekid', 'Acier/Roche'), P(436, 'Archéomire', 'Acier/Psy'), P(66, 'Machoc', 'Combat')],
    legend: { ...L(379, 'Registeel', 'Acier', true), at: [-26, 26] },
    gift: { id: 'lucarite', at: [22, -22], emoji: '🔮', det: 'la ', name: 'Pierre Méga Lucarite', desc: "Une gemme bleue et noire qui vibre au rythme de l'aura de Lucario." },
  },
  {
    id: 'isolarmure', name: 'Isolarmure', onName: 'sur Isolarmure', mapName: 'Isolarmure', region: 'Galar', biome: 'prairie', mapColor: '#7bd389',
    x: -1500, z: 1200, R: 165, seed: 14.9, levels: [20, 40],
    shape: { hill: 11, plateau: { r: 18, h: 9 }, center: 6 },
    spawns: [P(52, 'Miaouss', 'Normal'), P(79, 'Ramoloss', 'Eau/Psy', 'm'), P(80, 'Flagadoss', 'Eau/Psy', 'l', 'u', true), P(845, 'Nigosier', 'Vol/Eau', 'm', 'u'), P(403, 'Lixy', 'Électrik'), P(821, 'Minisange', 'Vol'), P(819, 'Rongourmand', 'Normal'), P(810, 'Ouistempo', 'Plante', 's', 'r'), P(813, 'Flambino', 'Feu', 's', 'r'), P(816, 'Larméléon', 'Eau', 's', 'r')],
    legend: { ...L(891, 'Wushours', 'Combat'), at: [0, 14] },
    gift: { id: 'rouleau', at: [52, 42], emoji: '📜', det: 'le ', name: "Rouleau de l'Eau", desc: "Un parchemin du dojo qui enseigne la voie fluide et calme du combat." },
  },
];

/* ---------- Dresseurs (tes planches assets/dresseurs) ----------
   crop = [x, y, largeur, hauteur] du personnage sur la planche (pour la vignette) */
export const TRAINERS = [
  { id: 'pokeball', name: 'Dresseur Pokéball', style: 'Ta planche n°1', sheet: 'assets/dresseurs/dresseur.png', crop: [218, 205, 601, 1221] },
  { id: 'street', name: 'Street', style: 'Urban Tech', sheet: 'assets/dresseurs/dresseurs2.png', crop: [171, 171, 293, 669] },
  { id: 'athletic', name: 'Athletic', style: 'Sport', sheet: 'assets/dresseurs/dresseurs2.png', crop: [1031, 164, 287, 676] },
  { id: 'explorer', name: 'Explorer', style: 'Aventurier', sheet: 'assets/dresseurs/dresseurs2.png', crop: [1897, 164, 287, 676] },
  { id: 'urban', name: 'Urban', style: 'Street Pop', sheet: 'assets/dresseurs/dresseurs2.png', crop: [546, 833, 307, 669] },
  { id: 'scout', name: 'Scout', style: 'Nature', sheet: 'assets/dresseurs/dresseurs2.png', crop: [1399, 833, 328, 669] },
  { id: 'cyber', name: 'Cyber', style: 'Tech', sheet: 'assets/dresseurs/dresseurs2.png', crop: [2293, 833, 294, 669] },
];
/* ---------- Personnalisation des dresseurs (couleurs proposées) ---------- */
export const LOOK_PARTS = [
  ['skin', 'Peau', ['#f8dcc4', '#f3caa6', '#e6b48a', '#c98e64', '#9a6646', '#6b4430']],
  ['hair', 'Cheveux', ['#171b26', '#3e2718', '#6b4030', '#a8482a', '#c98f3e', '#f0d27a', '#d6d9de', '#f08ab5', '#8b5cc8', '#3a7bd5', '#1d8c86', '#2fb8ff']],
  ['eyes', 'Yeux', ['#5b3a26', '#2f7fd0', '#3f8f4a', '#8b5cc8', '#c0507a', '#d4a017', '#1d1d22']],
  ['top', 'Veste', ['#2e4466', '#e8742c', '#e3350d', '#f2d22e', '#4caf3a', '#2f8f86', '#3d7fd0', '#8b5cc8', '#ef86b4', '#1d1d22', '#eef2f8', '#5f7040']],
  ['accent', 'Détails', ['#e8742c', '#e3350d', '#f2d22e', '#4caf3a', '#1f8f8a', '#2fb8ff', '#8b5cc8', '#ef86b4', '#1d1d22', '#ffffff', '#c9a24a']],
  ['legs', 'Pantalon', ['#25272d', '#2a3142', '#3d5a8a', '#b7a07a', '#7f7b4f', '#1f2024', '#5a3d28', '#eef2f8', '#8b5cc8']],
  ['shoes', 'Chaussures', ['#2d3f63', '#f2d22e', '#f4f2f6', '#1c1f28', '#6b4a2e', '#e3350d', '#4caf3a', '#ef86b4']],
  ['hat', 'Couvre-chef', ['#2b3d5e', '#e3350d', '#ef86b4', '#4caf3a', '#d6c49a', '#f2f4f8', '#1b2029', '#c63a2c', '#f2d22e']],
];


/* ---------- Figures de proue disponibles ---------- */
export const FIGUREHEADS = [
  ['pikachu', '⚡', 'Pikachu'], ['magicarpe', '🐟', 'Magicarpe'], ['dracaufeu', '🔥', 'Dracaufeu'], ['lokhlass', '🦕', 'Lokhlass'], ['leviator', '🐉', 'Léviator'],
  ['lugia', '🤍', 'Lugia'], ['evoli', '🦊', 'Évoli'], ['mew', '🩷', 'Mew'], ['ectoplasma', '👻', 'Ectoplasma'], ['carapuce', '🐢', 'Carapuce'],
];

export const ACCESSORIES = [
  ['cannons', '💦', 'Canons à eau'], ['buoys', '🛟', 'Bouées Pokéball'], ['lights', '💡', 'Guirlande lumineuse'], ['bunting', '🎏', 'Fanions'],
  ['barrels', '🛢️', 'Tonneaux & caisses'], ['wheel', '☸️', 'Barre à roue'], ['plants', '🌴', 'Plantes tropicales'], ['statue', '🟡', 'Pokéball dorée'],
  ['wings', '🪽', 'Ailes de Lugia'], ['spyglass', '🔭', 'Longue-vue'],
  ['lanterns', '🏮', 'Lanternes de soie'], ['tires', '🛞', 'Pare-chocs'], ['oar', '🚣', 'Godille'],
];

export const HULL_PATTERNS = [['uni', 'Uni'], ['bandes', 'Bandes'], ['vagues', 'Vagues'], ['flammes', 'Flammes'], ['eclairs', 'Éclairs'], ['etoiles', 'Étoiles'], ['pokeball', 'Pokéballs'], ['ecailles', 'Écailles']];
export const HULL_FINISHES = [['laque', '✨ Laqué'], ['bois', '🪵 Bois verni'], ['metal', '⚙️ Métal'], ['nacre', '🫧 Nacré']];
