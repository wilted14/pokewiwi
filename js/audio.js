/* =====================================================================
   SONS SYNTHÉTISÉS (Web Audio API) — aucun fichier audio
   ===================================================================== */
export const Sound = {
  ctx: null, master: null, muted: false,
  init() {
    try {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ctx = this.ctx = new AC();
      this.master = ctx.createGain(); this.master.gain.value = this.muted ? 0 : 0.7; this.master.connect(ctx.destination);
      const len = ctx.sampleRate * 3, brown = ctx.createBuffer(1, len, ctx.sampleRate), white = ctx.createBuffer(1, len, ctx.sampleRate);
      const bd = brown.getChannelData(0), wd = white.getChannelData(0); let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; wd[i] = w; last = (last + 0.02 * w) / 1.02; bd[i] = last * 3.2; }
      this.white = white;
      const os = ctx.createBufferSource(); os.buffer = brown; os.loop = true;
      const olp = ctx.createBiquadFilter(); olp.type = 'lowpass'; olp.frequency.value = 520;
      const swell = ctx.createGain(); swell.gain.value = 0.55;
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.13; const lg = ctx.createGain(); lg.gain.value = 0.4; lfo.connect(lg); lg.connect(swell.gain);
      this.oceanG = ctx.createGain(); this.oceanG.gain.value = 0;
      os.connect(olp); olp.connect(swell); swell.connect(this.oceanG); this.oceanG.connect(this.master); os.start(); lfo.start();
      const ws = ctx.createBufferSource(); ws.buffer = white; ws.loop = true;
      const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 0.6;
      const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.07; const lg2 = ctx.createGain(); lg2.gain.value = 300; lfo2.connect(lg2); lg2.connect(bp.frequency);
      this.windG = ctx.createGain(); this.windG.gain.value = 0;
      ws.connect(bp); bp.connect(this.windG); this.windG.connect(this.master); ws.start(); lfo2.start();
    } catch (e) { console.warn('Audio indisponible', e); this.ctx = null; }
  },
  amb(o, w) { if (!this.ctx) return; const t = this.ctx.currentTime; this.oceanG.gain.setTargetAtTime(o, t, 0.6); this.windG.gain.setTargetAtTime(w, t, 0.6); },
  noise(freq, q, dur, vol, delay = 0) {
    const ctx = this.ctx; if (!ctx) return; const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = this.white;
    const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t, Math.random() * 2, dur + 0.05);
  },
  tone(freq, t, dur, type = 'square', vol = 0.1, freqEnd) {
    const ctx = this.ctx; if (!ctx) return;
    const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(freq, t); if (freqEnd) o.frequency.exponentialRampToValueAtTime(freqEnd, t + dur);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.setValueAtTime(vol, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  step(surface, vol = 1) { const f = { glace: 1700, tropical: 750, volcan: 420, mystique: 560, sombre: 480, jungle: 620, prairie: 650, rocher: 520, fer: 900 }[surface] || 600; this.noise(f * (0.85 + Math.random() * 0.3), 1.2, 0.09, 0.2 * vol); },
  melody(notes, type = 'square', vol = 0.07, t0 = 0) { if (!this.ctx) return; const t = this.now() + 0.05 + t0; notes.forEach(([f, s, d]) => this.tone(f, t + s, d, type, vol)); },
  victory() {
    this.melody([[392, 0, .1], [523.25, .1, .1], [659.25, .2, .1], [783.99, .3, .18], [659.25, .5, .1], [783.99, .6, .1], [1046.5, .7, .42], [1174.66, 1.18, .12], [1318.51, 1.3, .7]]);
    this.melody([[130.81, 0, .3], [196, .3, .38], [261.63, .7, .45], [196, 1.18, .12], [130.81, 1.3, .7]], 'triangle', 0.13);
  },
  gotcha() { this.melody([[523.25, 0, .12], [659.25, .12, .12], [783.99, .24, .12], [1046.5, .36, .5]], 'square', 0.07); this.melody([[261.63, 0, .36], [392, .36, .5]], 'triangle', 0.12); },
  lot() {
    this.melody([[523.25, 0, .15], [523.25, .15, .15], [523.25, .3, .15], [698.46, .45, .5], [880, .95, .15], [783.99, 1.1, .15], [880, 1.25, .15], [1046.5, 1.4, .9]], 'square', 0.08);
    this.melody([[174.61, 0, .45], [220, .45, .5], [261.63, .95, .45], [349.23, 1.4, .9]], 'triangle', 0.14);
    for (let i = 0; i < 14; i++) this.tone(1800 + Math.random() * 2400, this.now() + 1.4 + i * 0.05, 0.2, 'sine', 0.03);
  },
  shiny() { if (!this.ctx) return; for (let i = 0; i < 9; i++) this.tone(1800 + Math.random() * 1800, this.now() + i * 0.05, 0.25, 'sine', 0.05); },
  throw() { if (!this.ctx) return; this.noise(1400, 0.8, 0.35, 0.18); this.tone(500, this.now(), 0.3, 'sine', 0.04, 1100); },
  shake() { if (!this.ctx) return; this.noise(2600, 4, 0.06, 0.25); this.tone(220, this.now(), 0.08, 'square', 0.03); },
  absorb() { if (!this.ctx) return; this.tone(300, this.now(), 0.35, 'sawtooth', 0.04, 1500); },
  breakFree() { if (!this.ctx) return; this.noise(800, 1, 0.3, 0.35); this.tone(700, this.now(), 0.2, 'square', 0.05, 200); },
  cry(legend) { if (!this.ctx) return; const t = this.now(); this.tone(legend ? 140 : 420, t, legend ? 0.9 : 0.35, 'sawtooth', 0.05, legend ? 90 : 640); this.tone(legend ? 210 : 560, t + 0.05, legend ? 0.8 : 0.3, 'square', 0.03, legend ? 120 : 380); },
  blip() { if (!this.ctx) return; const t = this.now(); this.tone(880, t, 0.06, 'square', 0.04); this.tone(1320, t + 0.05, 0.06, 'square', 0.03); },
  jump() { if (!this.ctx) return; this.tone(300, this.now(), 0.14, 'square', 0.04, 720); },
  bump() { if (!this.ctx) return; this.noise(160, 0.8, 0.35, 0.5); this.tone(80, this.now(), 0.25, 'triangle', 0.2, 45); },
  splash() { if (!this.ctx) return; this.noise(900, 0.5, 0.55, 0.3); this.tone(240, this.now(), 0.3, 'triangle', 0.08, 120); },
  /* ---- combat ---- */
  hit(eff = 1) { if (!this.ctx) return; const t = this.now(); this.noise(eff > 1 ? 500 : 900, 0.7, eff > 1 ? 0.32 : 0.2, eff > 1 ? 0.55 : eff < 1 ? 0.22 : 0.4); this.tone(eff > 1 ? 120 : 180, t, 0.18, 'triangle', 0.18, 60); },
  attack(type) { if (!this.ctx) return; const t = this.now(), f = { Feu: 300, Eau: 520, 'Électrik': 1400, Plante: 700, Glace: 1800, Psy: 900, Spectre: 260, Dragon: 200 }[type] || 600; this.noise(f * 2, 0.6, 0.3, 0.16); this.tone(f, t, 0.25, 'sawtooth', 0.035, f * 1.8); },
  statUp() { this.melody([[523, 0, .07], [659, .07, .07], [784, .14, .07], [1046, .21, .12]], 'square', 0.04); },
  statDown() { this.melody([[784, 0, .07], [659, .07, .07], [523, .14, .07], [392, .21, .12]], 'square', 0.04); },
  faint() { if (!this.ctx) return; this.tone(500, this.now(), 0.7, 'sawtooth', 0.05, 90); },
  heal() { this.melody([[660, 0, .1], [880, .1, .1], [1100, .2, .18]], 'sine', 0.06); },
  levelUp() { this.melody([[784, 0, .1], [988, .1, .1], [1175, .2, .1], [1568, .3, .3]], 'square', 0.06); },
  evolve() { this.melody([[392, 0, .15], [494, .15, .15], [587, .3, .15], [784, .45, .15], [988, .6, .15], [1175, .75, .5]], 'square', 0.05); this.melody([[196, 0, .6], [294, .6, .6]], 'triangle', 0.1); },
  setMuted(m) { this.muted = m; if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.7, this.ctx.currentTime, 0.05); },
};
document.addEventListener('pointerdown', () => Sound.init());
document.addEventListener('keydown', () => Sound.init());

/* =====================================================================
   VRAIS SONS & MUSIQUES (fichiers libres de droits, licence CC0)
   - musiques : « JRPG Music Pack » de Juhani Junkala, « Battle Theme A » et
     « JRPG Piano » (OpenGameArt), « Happy Ukulele Island » de Tarush Singhal
   - bruitages & jingles : Kenney (www.kenney.nl)
   - musiques « Chiptune Adventures » : Juhani Junkala (CC0, opengameart.org)
   - bruits de pas : « Impact Sounds » de Kenney (CC0, www.kenney.nl)
   Si un fichier manque, le son synthétisé d'origine est joué à la place.
   ===================================================================== */
const SFX = {
  step: ['footstep00', 'footstep01', 'footstep02', 'footstep03', 'footstep04'], click: ['select_001', 'select_002'], confirm: ['confirmation_001', 'confirmation_002'],
  back: ['back_001'], open: ['open_001'], close: ['close_001'], error: ['error_002'], coins: ['handleCoins', 'handleCoins2'], cloth: ['cloth1', 'cloth2'],
  book: ['bookOpen', 'bookFlip1'], door: ['doorOpen_1'], latch: ['metalLatch'], drop: ['drop_002', 'dropLeather'], glass: ['glass_002'], pluck: ['pluck_001'], pop: ['maximize_003'], toggle: ['toggle_002'], belt: ['beltHandle1'],
};
/* bruits de pas : échantillon filtré + couche de texture (froissement d'herbe, crissement du sable…)
   Si des fichiers dédiés sont présents (assets/audio/pas/pas.json), ils sont utilisés en priorité. */
const STEP = {
  herbe:    { r: 0.9,  lp: 2400, g: 0.26, tex: [[4200, 0.6, 0.12, 0.05], [2600, 0.8, 0.07, 0.03]] },
  hautes:   { r: 0.88, lp: 2000, g: 0.18, tex: [[3600, 0.45, 0.26, 0.09], [5200, 0.5, 0.2, 0.05, 0.04]] },
  terre:    { r: 0.82, lp: 1700, g: 0.36, tex: [[1300, 1.1, 0.07, 0.06], [2900, 1.4, 0.05, 0.03, 0.02]] },
  sable:    { r: 0.74, lp: 1100, g: 0.2,  tex: [[2200, 0.5, 0.18, 0.07], [3800, 0.6, 0.12, 0.035, 0.03]] },
  neige:    { r: 0.7,  lp: 1500, g: 0.2,  tex: [[1600, 0.6, 0.16, 0.08]] },
  pave:     { r: 1.08, lp: 7000, g: 0.36, tex: [[5200, 2.5, 0.03, 0.025]] },
  pierre:   { r: 0.96, lp: 5200, g: 0.38, tex: [[3400, 2, 0.04, 0.025]] },
  carreaux: { r: 1.18, lp: 8000, g: 0.3,  tex: [[6400, 3, 0.025, 0.02]] },
  bois:     { r: 0.78, lp: 3200, g: 0.4,  thump: 120, tex: [[900, 2.2, 0.06, 0.03]] },
  grotte:   { r: 0.9,  lp: 3600, g: 0.38, echo: 0.42, tex: [[2600, 2, 0.04, 0.03]] },
};
/* réglage des vrais enregistrements de pas (Kenney « Impact Sounds », CC0) selon la surface :
   vitesse de lecture, filtre (presque ouvert : son net, pas étouffé), volume et part de texture ajoutée (froissement des hautes herbes…) */
const OWN = {
  herbe:    { r: 1.0,  lp: 20000, g: 0.6,  tex: 0 },
  hautes:   { r: 0.96, lp: 16000, g: 0.5,  tex: 0.8 },
  terre:    { r: 0.88, lp: 9000,  g: 0.65, tex: 0.3 },
  sable:    { r: 1.18, lp: 9000,  g: 0.45, tex: 0.4 },
  neige:    { r: 1.0,  lp: 20000, g: 0.55, tex: 0 },
  pave:     { r: 1.0,  lp: 20000, g: 0.45, tex: 0 },
  pierre:   { r: 0.94, lp: 20000, g: 0.5,  tex: 0 },
  carreaux: { r: 1.08, lp: 20000, g: 0.4,  tex: 0 },
  grotte:   { r: 0.92, lp: 20000, g: 0.5,  tex: 0 },
  bois:     { r: 1.0,  lp: 20000, g: 0.5,  tex: 0 },
};
const JINGLES = { gotcha: 'jingles_STEEL02', victory: 'jingles_PIZZA02', levelUp: 'jingles_PIZZA10', evolve: 'jingles_STEEL15', item: 'jingles_PIZZA15', fail: 'jingles_PIZZA05', lose: 'jingles_STEEL01', coin: 'jingles_PIZZA13', lot: 'jingles_STEEL12' };
export const MUSIC = {
  // une musique par lieu (CC0, opengameart.org) : voir la liste des auteurs plus bas, section « AMBIANCES »
  bourg: 'bourg.ogg', galetville: 'galetville.ogg', route3: 'route3.ogg', route4: 'route4.ogg', castelmijot: 'castelmijot.ogg', gare: 'gare.ogg',
  friche: 'friche.ogg', entrepot: 'entrepot.ogg', prairie: 'prairie.ogg', sanctuaire: 'sanctuaire.ogg', grotte: 'grotte.ogg', dojo: 'dojo.ogg', maison: 'maison.ogg',
  menu: 'menu.ogg', port: 'port.ogg', mer: 'mer.mp3', ile: 'ile.ogg', tropical: 'ile_tropicale.ogg', nuit: 'nuit.ogg', piano: 'piano.mp3', combat: 'combat.mp3',
  // « Chiptune Adventures » de Juhani Junkala (CC0, opengameart.org)
  aventure1: 'aventure1.ogg', aventure2: 'aventure2.ogg', champion: 'champion.ogg', montagne: 'montagne.ogg', legende: 'legende.ogg' };   // « Epic Boss Battle » (Juhani Junkala, CC0) : combat contre un légendaire
const synth = { blip: Sound.blip, step: Sound.step, gotcha: Sound.gotcha, victory: Sound.victory, levelUp: Sound.levelUp, evolve: Sound.evolve, breakFree: Sound.breakFree, lot: Sound.lot, heal: Sound.heal, init: Sound.init };
Object.assign(Sound, {
  buf: {}, musicVol: 0.42, music: { key: null, cur: null },
  init() {
    synth.init.call(this);
    if (!this.ctx || this.sfxLoaded) return; this.sfxLoaded = true;
    this.sfxBus = this.ctx.createGain(); this.sfxBus.gain.value = 0.9; this.sfxBus.connect(this.master);
    this.duckBus = this.ctx.createGain(); this.duckBus.gain.value = 1; this.duckBus.connect(this.master);   // baisse temporaire (jingles, dialogues)
    this.musicBus = this.ctx.createGain(); this.musicBus.gain.value = this.musicVol; this.musicBus.connect(this.duckBus);   // volume choisi par le joueur
    if (this.oceanG) this.oceanG.gain.value = 0;
    const load = (name, path) => fetch(path).then(r => r.ok ? r.arrayBuffer() : Promise.reject(r.status)).then(a => this.ctx.decodeAudioData(a)).then(b => { this.buf[name] = b; }).catch(() => {});
    for (const list of Object.values(SFX)) for (const n of list) load(n, `assets/audio/sfx/${n}.ogg`);
    for (const n of Object.values(JINGLES)) load(n, `assets/audio/jingles/${n}.ogg`);
    fetch('assets/audio/pas/pas.json').then(r => r.ok ? r.json() : null).then(m => { if (!m) return; this.pas = m; const seen = new Set(); for (const l of Object.values(m)) if (Array.isArray(l)) for (const n of l) if (!seen.has(n) && seen.add(n)) load(n, `assets/audio/pas/${n}.ogg`); }).catch(() => {});
    if (this.wantMusic) { const k = this.wantMusic; this.wantMusic = null; this.setMusic(k); }
  },
  /** Joue un échantillon (avec une légère variation de hauteur pour éviter la répétition) */
  play(name, vol = 0.6, vary = 0.06, rate = 1) {
    const ctx = this.ctx, b = this.buf[name]; if (!ctx || !b) return false;
    const s = ctx.createBufferSource(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * vary);
    const g = ctx.createGain(); g.gain.value = vol; s.connect(g); g.connect(this.sfxBus || this.master); s.start(); return true;
  },
  sfx(kind, vol = 0.6, vary = 0.06, rate = 1) { const l = SFX[kind]; return l ? this.play(l[Math.floor(Math.random() * l.length)], vol, vary, rate) : false; },
  jingle(kind, vol = 0.75) { const ok = this.play(JINGLES[kind], vol, 0); if (ok) this.duck(2.2); return ok; },
  /** baisse la musique le temps d'un jingle */
  duck(sec) { if (!this.duckBus) return; const t = this.ctx.currentTime, g = this.duckBus.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(0.25, t, 0.08); g.setTargetAtTime(this.talkDuck ? 0.55 : 1, t + sec, 0.6); },
  /** pendant un dialogue, la musique passe en retrait (environ −5 dB), puis revient doucement */
  dialogDuck(on) {
    if (this.talkDuck === on) return; this.talkDuck = on; if (!this.duckBus) return;
    const t = this.ctx.currentTime, g = this.duckBus.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(on ? 0.55 : 1, t, on ? 0.12 : 0.45);
  },
  blip() { if (!this.sfx('click', 0.45, 0.04)) synth.blip.call(this); },
  step(surface, vol = 1) {
    const ctx = this.ctx; if (!ctx || this.muted) return;
    if (!STEP[surface]) surface = { glace: 'neige', tropical: 'sable', volcan: 'pierre', mystique: 'herbe', sombre: 'pierre', jungle: 'hautes', prairie: 'herbe', rocher: 'pierre', fer: 'carreaux' }[surface] || 'herbe';
    const P = STEP[surface];
    const out = P.echo ? this.caveBus() : (this.sfxBus || this.master);
    // échantillon dédié à la surface s'il existe, sinon un pas générique « coloré » par un filtre
    let own = this.pas && this.pas[surface], name = own && own.length ? own[Math.floor(Math.random() * own.length)] : null;
    if (name && own.length > 1 && name === this.lastStep) name = own[(own.indexOf(name) + 1 + Math.floor(Math.random() * (own.length - 1))) % own.length];
    this.lastStep = name;
    if (name && !this.buf[name]) own = null;   // pas encore chargé : pas générique en attendant
    if (!own) name = SFX.step[Math.floor(Math.random() * SFX.step.length)];
    const O = own && (OWN[surface] || OWN.herbe), b = this.buf[name];
    if (b) {
      const src = ctx.createBufferSource(); src.buffer = b; src.playbackRate.value = (own ? O.r : P.r) * (0.94 + Math.random() * 0.12);
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = own ? O.lp : P.lp; lp.Q.value = 0.5;
      const g = ctx.createGain(); g.gain.value = (own ? O.g : P.g) * vol * (0.88 + Math.random() * 0.24);
      src.connect(lp); lp.connect(g); g.connect(out); src.start();
    } else synth.step.call(this, surface, vol);
    const tk = own ? O.tex : 1; if (tk > 0) for (const [f, q, dur, v, dl] of P.tex || []) this.noiseTo(out, f * (0.9 + Math.random() * 0.2), q, dur * (0.85 + Math.random() * 0.3), v * vol * tk, dl || 0);
    if (P.thump && !own) { const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(P.thump, t); o.frequency.exponentialRampToValueAtTime(P.thump * 0.55, t + 0.09); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.14 * vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12); o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.15); }
  },
  /** bruit filtré envoyé vers une sortie donnée */
  noiseTo(out, freq, q, dur, vol, delay = 0) {
    const ctx = this.ctx; if (!ctx || !this.white) return; const t = ctx.currentTime + delay;
    const s = ctx.createBufferSource(); s.buffer = this.white; const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(out); s.start(t, Math.random() * 2, dur + 0.05);
  },
  /** sortie avec écho de grotte (son direct + réverbération courte qui se répète) */
  caveBus() {
    if (this._cave) return this._cave; const ctx = this.ctx, dry = this.sfxBus || this.master;
    const inp = ctx.createGain(); inp.connect(dry);
    const d = ctx.createDelay(1); d.delayTime.value = 0.19; const fb = ctx.createGain(); fb.gain.value = 0.38; const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600;
    const wet = ctx.createGain(); wet.gain.value = 0.42; inp.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(wet); wet.connect(dry);
    return (this._cave = inp);
  },
  gotcha() { if (!this.jingle('gotcha')) synth.gotcha.call(this); },
  victory() { if (!this.jingle('victory')) synth.victory.call(this); },
  levelUp() { if (!this.jingle('levelUp', 0.6)) synth.levelUp.call(this); },
  evolve() { if (!this.jingle('evolve')) synth.evolve.call(this); },
  breakFree() { synth.breakFree.call(this); this.sfx('latch', 0.5); },
  lot() { if (!this.jingle('lot')) synth.lot.call(this); },
  heal() { if (!this.sfx('glass', 0.5, 0.02)) synth.heal.call(this); else this.jingle('item', 0.4); },
  coins() { this.sfx('coins', 0.7); },
  item() { if (!this.jingle('item', 0.55)) synth.blip.call(this); },
  ui(kind) { this.sfx(kind, 0.45); },
  /** Change de musique avec un fondu enchaîné (clé de MUSIC) */
  setMusic(key) {
    if (!this.ctx) { this.wantMusic = key; return; }
    if (this.music.key === key) return;
    const BATTLE = new Set(['combat', 'champion', 'legende']), toBattle = BATTLE.has(key), fromBattle = BATTLE.has(this.music.key);
    this.music.key = key;
    const t = this.ctx.currentTime, old = this.music.cur, fast = toBattle || fromBattle;
    if (old) {
      old.g.gain.cancelScheduledValues(t); old.g.gain.setValueAtTime(old.g.gain.value, t); old.g.gain.setTargetAtTime(0, t, toBattle ? 0.12 : 0.6);
      if (toBattle && !BATTLE.has(old.key)) {   // on met la musique du lieu de côté : elle reprendra où elle en était
        if (this.music.stash && this.music.stash !== old) this.dropTrack(this.music.stash);
        this.music.stash = old; clearTimeout(old.stop); old.stop = setTimeout(() => old.el.pause(), 900);
      } else { clearTimeout(old.stop); old.stop = setTimeout(() => this.dropTrack(old), 3000); }
    }
    if (!key || !MUSIC[key]) { this.music.cur = null; return; }
    let cur = null;
    const st = this.music.stash;
    if (st && st.key === key) { cur = st; this.music.stash = null; clearTimeout(cur.stop); }   // retour après le combat : on reprend
    else {
      const el = new Audio(`assets/audio/music/${MUSIC[key]}`); el.loop = true; el.crossOrigin = 'anonymous';
      const src = this.ctx.createMediaElementSource(el), g = this.ctx.createGain(); g.gain.value = 0.0001; src.connect(g); g.connect(this.musicBus);
      cur = { key, el, src, g };
    }
    if (fromBattle && this.music.stash && this.music.stash !== cur) { this.dropTrack(this.music.stash); this.music.stash = null; }
    cur.g.gain.cancelScheduledValues(t); cur.g.gain.setValueAtTime(Math.max(0.0001, cur.g.gain.value), t);
    cur.g.gain.setTargetAtTime(key === 'mer' || key === 'piano' ? 1.35 : 1, t + (toBattle ? 0.05 : 0.2), toBattle ? 0.15 : fast ? 0.5 : 0.8);   // en mer, la musique passe devant le bruit des vagues
    cur.el.play().catch(() => {});
    this.music.cur = cur;
  },
  dropTrack(tr) { clearTimeout(tr.stop); try { tr.el.pause(); tr.src.disconnect(); } catch { } },
  /** le son est-il réellement audible ? (les navigateurs le bloquent jusqu'au premier clic ou à la première touche) */
  unlocked() { const c = this.music.cur; return !!this.ctx && this.ctx.state === 'running' && (!c || !c.el.paused); },
  /** à appeler sur un geste du joueur : réveille le son et relance la musique bloquée par le navigateur */
  unlock() { this.init(); const c = this.music.cur; if (c && c.el.paused) c.el.play().catch(() => {}); },
});
// premier clic / première touche : la musique bloquée au démarrage repart
for (const ev of ['pointerdown', 'keydown', 'touchstart']) document.addEventListener(ev, () => Sound.unlock(), { capture: true });

/* =====================================================================
   VRAIS BRUITAGES DE COMBAT ET DU MONDE (packs CC0 d'opengameart.org :
   « RPG Sound Pack » d'artisticdude et « 100 CC0 SFX » de rubberduck).
   Chaque son garde l'ancien son synthétisé en secours si le fichier manque.
   ===================================================================== */
const SFX2 = {
  hit: ['hit_01.ogg', 'hit_02.ogg', 'hit_03.ogg', 'hit_04.ogg'], hitBig: ['slam_01.ogg', 'slam_03.ogg', 'slam_05.ogg'],
  swing: ['swing.wav', 'swing2.wav', 'swing3.wav'], magic: ['magic1.wav', 'spell.wav'], water: ['splash_01.ogg', 'splash_02.ogg', 'bubble.wav', 'bubble2.wav'],
  weird: ['weird_01.ogg', 'weird_02.ogg', 'weird_03.ogg'], coin: ['coin.wav', 'coin2.wav', 'coin3.wav'], potion: ['bottle.wav', 'bubble.wav'],
  bell: ['bell_01.ogg', 'bell_02.ogg'], plop: ['plop_01.ogg', 'plop_02.ogg'], click: ['switch_01.ogg', 'switch_02.ogg'], door: ['door_open.ogg', 'door_01.ogg', 'door.wav'],
  paper: ['paper_01.ogg', 'paper_02.ogg', 'paper_03.ogg'], gong: ['gong_01.ogg'], metal: ['metal_03.ogg'],
};
const synth2 = { hit: Sound.hit, attack: Sound.attack, throw: Sound.throw, faint: Sound.faint, splash: Sound.splash, bump: Sound.bump, heal: Sound.heal, shiny: Sound.shiny, coins: Sound.coins };
const PHYS = new Set(['Normal', 'Combat', 'Roche', 'Sol', 'Acier', 'Insecte', 'Vol', 'Ténèbres']);
const baseInit = Sound.init, baseSfx = Sound.sfx;
Object.assign(Sound, {
  init() {
    baseInit.call(this);
    if (!this.ctx || this.sfx2Loaded) return; this.sfx2Loaded = true;
    for (const list of Object.values(SFX2)) for (const f of list) fetch('assets/audio/sfx2/' + f).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => this.ctx.decodeAudioData(a)).then(b => { this.buf['x:' + f] = b; }).catch(() => {});
  },
  /** joue un bruitage du nouveau lot (renvoie false s'il n'est pas chargé) */
  sfx2(kind, vol = 0.6, vary = 0.06, rate = 1) { const l = SFX2[kind]; if (!l) return false; const ok = l.filter(f => this.buf['x:' + f]); if (!ok.length) return false; return this.play('x:' + ok[Math.floor(Math.random() * ok.length)], vol, vary, rate); },
  hit(eff = 1) { const big = eff > 1; if (!this.sfx2(big ? 'hitBig' : 'hit', big ? 0.85 : eff < 1 ? 0.4 : 0.65, 0.08, eff < 1 ? 1.15 : 1)) synth2.hit.call(this, eff); },
  attack(type) {
    const k = type === 'Eau' ? 'water' : ['Psy', 'Spectre', 'Fée', 'Poison'].includes(type) ? 'weird' : PHYS.has(type) ? 'swing' : 'magic';
    if (!this.sfx2(k, 0.6, 0.08)) synth2.attack.call(this, type); else if (k === 'magic') synth2.attack.call(this, type);   // la « couleur » du type reste, en plus du vrai son
  },
  throw() { if (!this.sfx2('swing', 0.55, 0.1, 1.2)) synth2.throw.call(this); },
  faint() { if (!this.sfx2('hitBig', 0.6, 0.02, 0.7)) synth2.faint.call(this); else synth2.faint.call(this); },
  splash() { if (!this.sfx2('water', 0.55)) synth2.splash.call(this); },
  bump() { if (!this.sfx2('hitBig', 0.45, 0.05, 0.8)) synth2.bump.call(this); },
  coins() { if (!this.sfx2('coin', 0.65)) synth2.coins.call(this); },
  heal() { if (this.sfx2('potion', 0.55)) { this.sfx2('bell', 0.35, 0.02); } else synth2.heal.call(this); },
  shiny() { this.sfx2('bell', 0.5, 0.02, 1.25); synth2.shiny.call(this); },
  /** les anciens bruitages qui ont un meilleur équivalent */
  sfx(kind, vol = 0.6, vary = 0.06, rate = 1) {
    const alt = { door: 'door', book: 'paper', latch: 'click', pluck: 'plop' }[kind];
    if (alt && this.sfx2(alt, vol, vary, rate)) return true;
    return baseSfx.call(this, kind, vol, vary, rate);
  },
});

/* =====================================================================
   COMBAT QUI CLAQUE ET AMBIANCES DE LIEUX — packs CC0 d'opengameart.org :
   « 150 Combat Sound Effects » (Kenney, lentikula, Kronbits, CoMiGo), « 80 CC0 RPG SFX » et
   « 75 CC0 breaking/falling/hit SFX » (rubberduck), « 100 CC0 SFX #2 », « Ice spells », « Freeze spell »,
   « Swishes sound pack », « Park ambiences », « Ambient bird sounds » (isaiah658), « Solo seagull sound effects »,
   « Crowd shouting ambience », « Loopable dungeon ambience », « Cicada sounds », « Rain long thunder »,
   « Sea and river wave sounds », « Beach ocean waves », « Factory ambiance ».
   Musiques des lieux (CC0) : Happy Town (Guy G. Gamerson), Castle Town (Will Carpenter), Harmony in the Mists
   (Tsorthan Grove), Cool Adventure (mintodog), Danse de village, The Rainbow Train et Kohle und Stahl (Spring Spring),
   Bleak Terminal (ruskerdax), Fields of Cabbage, Hot Springs Town (kistol), Crystal Cave (pro sensory),
   Tyhosi Asian (tozan), Lovely Town (fluffclipse).
   Un coup = plusieurs couches jouées ensemble : le choc (poing), la matière du type (feu, glace…),
   une explosion si c'est super efficace, et un « boum » grave synthétisé qu'on sent dans le ventre,
   le tout passé dans un compresseur pour que ça tape fort sans saturer.
   ===================================================================== */
const N = (k, n, from = 1) => Array.from({ length: n }, (_, i) => k + (i + from));
const SFX3 = {
  punchM: N('punchM', 5, 0), punchH: N('punchH', 5, 0), blast: N('blast', 3), crunch: N('crunch', 3), boom: N('boom', 2),
  feu: N('feu', 5), eau: N('eau', 5), glace: N('glace', 5), elec: N('elec', 5), plante: N('plante', 5), sol: N('sol', 5), vol: N('vol', 5), soin: N('soin', 5),
  ombre: N('ombre', 3), psy: N('psy', 3), charge: N('charge', 3), zap: N('zap', 4), poison: N('poison', 3), acier: N('acier0', 4), roc: N('roc', 3),
  swish: ['swish1', 'swish3', 'swish5', 'swish7', 'swish9', 'swish11'], flamme: N('flamme', 3), givre: N('givre', 3), ko: ['ko1'], roar: N('roar', 2),
  tonnerre: ['tonnerre1'], mouette: N('mouette', 3), vague: ['vague1'],
};
/** pour chaque type : le son du lancer (go) et la matière de l'impact (hit) */
const TYPE3 = {
  Feu: { go: 'flamme', hit: 'feu' }, Eau: { go: null, hit: 'eau' }, Glace: { go: 'givre', hit: 'glace' }, 'Électrik': { go: 'zap', hit: 'elec' },
  Plante: { go: 'swish', hit: 'plante' }, Sol: { go: 'roc', hit: 'sol' }, Roche: { go: 'roc', hit: 'sol' }, Vol: { go: 'swish', hit: 'vol' },
  Psy: { go: 'charge', hit: 'psy' }, Spectre: { go: 'charge', hit: 'ombre' }, 'Ténèbres': { go: 'charge', hit: 'ombre' }, Dragon: { go: 'roar', hit: 'ombre' },
  Poison: { go: 'poison', hit: 'poison' }, Acier: { go: 'swish', hit: 'acier' }, 'Fée': { go: 'charge', hit: 'soin' },
  Combat: { go: 'swish', hit: null }, Normal: { go: 'swish', hit: null }, Insecte: { go: 'swish', hit: 'plante' },
};
/* ambiances : une ou plusieurs nappes en boucle par lieu (+ des bruits ponctuels : mouettes, tonnerre…) */
const AMB_SETS = {
  bourg: [['oiseaux2', 0.55]], route1: [['oiseaux', 0.75], ['vent', 0.15]], route2: [['oiseaux', 0.55], ['riviere', 0.3]],
  route3: [['vent', 0.7]], route4: [['oiseaux2', 0.45], ['vent', 0.35]], galetville: [['foule', 0.22], ['vent', 0.18]],
  port: [['mer', 0.7]], monteclair: [['vent', 0.45], ['machine', 0.08]], castelmijot: [['foule', 0.2], ['oiseaux2', 0.3]],
  gare: [['foule', 0.16], ['machine', 0.14]], friche: [['usine', 0.6], ['vent', 0.2]], entrepot: [['usine', 0.5], ['machine', 0.18]],
  lac: [['riviere', 0.4], ['oiseaux2', 0.35]], prairie: [['oiseaux', 0.65], ['vent', 0.22]], sanctuaire: [['cigales', 0.4], ['riviere', 0.3]],
  aeroport: [['machine', 0.16], ['vent', 0.3], ['foule', 0.1]], blizzard: [['vent', 1.25]], desert: [['vent', 0.6]], sablor: [['foule', 0.18], ['vent', 0.25]], cimegivre: [['vent', 0.55], ['foule', 0.12]], vol: [['machine', 0.26], ['vent', 0.4]],
  grotte: [['grotte', 0.85]], mer: [['mer', 0.55]], nuit: [['cigales', 0.13], ['vent', 0.22]], ile: [['mer', 0.35], ['oiseaux2', 0.3]],
};
const AMB_SPOTS = { port: ['mouette', 5, 13, 0.55], mer: ['mouette', 9, 20, 0.4], ile: ['mouette', 10, 22, 0.35], monteclair: ['tonnerre', 18, 38, 0.4] };
const synth3 = { hit: Sound.hit, attack: Sound.attack, faint: Sound.faint }, init3 = Sound.init;
Object.assign(Sound, {
  init() {
    init3.call(this);
    if (!this.ctx || this.sfx3Loaded || !this.sfxBus) return; this.sfx3Loaded = true;
    const ctx = this.ctx, comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 6; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.16;
    this.punchBus = ctx.createGain(); this.punchBus.connect(comp); comp.connect(this.sfxBus);
    this.ambBus = ctx.createGain(); this.ambBus.connect(this.sfxBus);
    this.applyLevels();
    this.lieu = { key: null, layers: [], buf: {}, spotT: 0 };
    // les bruitages sont petits (2 Mo) : on les charge un peu après le démarrage, sans gêner le reste
    setTimeout(() => { for (const list of Object.values(SFX3)) for (const n of list) fetch(`assets/audio/sfx3/${n}.ogg`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => ctx.decodeAudioData(a)).then(b => { this.buf['3:' + n] = b; }).catch(() => {}); }, 1200);
  },
  /** réglages du joueur (Options), de 0 à 1,5 : sons, ambiances, coups de combat */
  lvl: { sfx: 1, amb: 1, punch: 1 },
  applyLevels() {
    if (this.sfxBus) this.sfxBus.gain.value = 0.9 * this.lvl.sfx;
    if (this.ambBus) this.ambBus.gain.value = 0.55 * this.lvl.amb;
    if (this.punchBus) this.punchBus.gain.value = 1.3 * this.lvl.punch;
  },
  /** un son du lot 3 dans le bus « punch » ; delay en secondes, pan de -1 à 1 */
  p3(kind, vol = 0.8, rate = 1, delay = 0, pan = 0, bus) {
    const ctx = this.ctx, l = SFX3[kind]; if (!ctx || !l || !this.punchBus) return false;
    const ok = l.filter(n => this.buf['3:' + n]); if (!ok.length) return false;
    const s = ctx.createBufferSource(); s.buffer = this.buf['3:' + ok[Math.floor(Math.random() * ok.length)]]; s.playbackRate.value = rate * (0.95 + Math.random() * 0.1);
    const g = ctx.createGain(); g.gain.value = vol; s.connect(g);
    if (pan && ctx.createStereoPanner) { const p = ctx.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(bus || this.punchBus); } else g.connect(bus || this.punchBus);
    s.start(ctx.currentTime + delay); return true;
  },
  /** « boum » grave : une sinusoïde qui plonge, on la sent plus qu'on ne l'entend */
  thump(vol = 0.6, f0 = 120, f1 = 38, dur = 0.28, delay = 0) {
    const ctx = this.ctx; if (!ctx || !this.punchBus) return; const t = ctx.currentTime + delay, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05);
    o.connect(g); g.connect(this.punchBus); o.start(t); o.stop(t + dur + 0.1);
  },
  /** le coup qui touche : eff = efficacité, type = type de l'attaque, crit = coup critique */
  hit(eff = 1, type, crit) {
    if (!this.punchBus || !this.buf['3:punchM0']) return synth3.hit.call(this, eff);
    const big = eff > 1 || crit, weak = eff < 1, T = TYPE3[type] || {};
    if (weak) { this.p3('punchM', 0.5, 1.15); if (T.hit) this.p3(T.hit, 0.35, 1.1); this.thump(0.25, 140, 70, 0.15); return; }
    this.p3(big ? 'punchH' : 'punchM', big ? 1 : 0.85, big ? 0.92 : 1);
    if (T.hit) this.p3(T.hit, big ? 0.9 : 0.7, 1, 0.01);
    this.thump(big ? 0.95 : 0.6, big ? 110 : 130, big ? 32 : 45, big ? 0.38 : 0.24);
    if (eff > 1) { this.p3(Math.random() < 0.5 ? 'blast' : 'crunch', 0.75, 1, 0.03); this.duck && this.duck(0.45); }
    if (crit) { this.p3('boom', 0.6, 1.1, 0.02); this.p3('punchH', 0.7, 0.8, 0.07); }
  },
  /** le lancer de l'attaque */
  attack(type) {
    const T = TYPE3[type];
    if (!this.punchBus || !T || !this.buf['3:swish1']) return synth3.attack.call(this, type);
    if (type === 'Eau') { if (!this.sfx2 || !this.sfx2('water', 0.6, 0.08)) this.p3('eau', 0.5, 1.2); }
    if (T.go) this.p3(T.go, T.go === 'swish' ? 0.75 : 0.7, T.go === 'swish' ? 0.9 : 1);
    if (T.go !== 'swish' && T.go) this.p3('swish', 0.35, 1.1, 0.02);
    if (T.go === 'swish' && T.hit) this.p3(T.hit, 0.3, 1.25, 0.05);   // un soupçon de la matière du type dès le lancer
  },
  faint() { if (!this.punchBus || !this.p3('boom', 0.7, 0.8)) return synth3.faint.call(this); this.p3('ko', 0.55, 0.9, 0.05); this.thump(0.8, 90, 28, 0.6, 0.02); },
  /** ambiance du lieu (null = silence) ; night 0..1 baisse les oiseaux et fait chanter les cigales */
  setAmbience(key, night = 0) {
    if (!this.ctx || !this.lieu) return; const A = this.lieu, t = this.ctx.currentTime;
    const want = key && AMB_SETS[key] ? (night > 0.6 && !/grotte|entrepot|friche|gare|port|mer|blizzard|cimegivre|vol/.test(key) ? 'nuit' : key) : null;
    if (A.key === want) return; A.key = want;
    for (const L of A.layers) { L.g.gain.cancelScheduledValues(t); L.g.gain.setValueAtTime(L.g.gain.value, t); L.g.gain.setTargetAtTime(0, t, 0.7); setTimeout(() => { try { L.s.stop(); } catch { } }, 4000); }
    A.layers = []; if (!want) return;
    for (const [name, vol] of AMB_SETS[want]) this.ambBuf(name).then(b => {
      if (!b || A.key !== want) return; const s = this.ctx.createBufferSource(), g = this.ctx.createGain(), t2 = this.ctx.currentTime;
      s.buffer = b; s.loop = true; g.gain.value = 0.0001; s.connect(g); g.connect(this.ambBus); s.start(t2, Math.random() * b.duration);
      g.gain.setTargetAtTime(vol, t2, 0.9); A.layers.push({ s, g });
    });
    A.spotT = 3 + Math.random() * 5;
  },
  ambBuf(name) {
    const A = this.lieu; if (A.buf[name]) return A.buf[name];
    return (A.buf[name] = fetch(`assets/audio/amb/${name}.ogg`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => this.ctx.decodeAudioData(a)).catch(() => null));
  },
  /** bruits ponctuels de l'ambiance (mouettes au port, tonnerre lointain au Mont-Éclair…) : à appeler à chaque image */
  ambTick(dt) {
    const A = this.lieu; if (!A || !A.key) return; const sp = AMB_SPOTS[A.key]; if (!sp) return;
    A.spotT -= dt; if (A.spotT > 0) return; A.spotT = sp[1] + Math.random() * (sp[2] - sp[1]);
    this.p3(sp[0], sp[3] * (0.6 + Math.random() * 0.4), 0.9 + Math.random() * 0.2, 0, Math.random() * 1.6 - 0.8, this.ambBus);
  },
});

/* =====================================================================
   MUSIQUE D'ÉVOLUTION — une petite mélodie calme, différente pour chaque
   Pokémon : boîte à musique + nappe douce + basse, dans une réverbération.
   Tout est tiré du numéro du Pokédex : gamme (selon le type), tonalité,
   tempo, suite d'accords et motif de la mélodie.
   ===================================================================== */
const EVO_MODES = { major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], mixo: [0, 2, 4, 5, 7, 9, 10], dorian: [0, 2, 3, 5, 7, 9, 10], aeolian: [0, 2, 3, 5, 7, 8, 10] };
const EVO_TYPE_MODE = { Eau: 'lydian', Glace: 'lydian', 'Fée': 'lydian', Vol: 'lydian', Feu: 'mixo', Combat: 'mixo', Sol: 'mixo', Roche: 'mixo', Psy: 'dorian', Dragon: 'dorian', Acier: 'dorian', Poison: 'aeolian', Spectre: 'aeolian', 'Ténèbres': 'aeolian' };
const EVO_PROGS = [[0, 5, 3, 4], [0, 3, 5, 4], [5, 3, 0, 4], [0, 2, 3, 3], [0, 4, 5, 3], [3, 4, 0, 0], [0, 3, 0, 4], [5, 4, 3, 4]];
const EVO_RHY = [[2, 2, 2, 2], [3, 1, 2, 2], [2, 1, 1, 4], [4, 2, 2], [1, 1, 2, 4], [2, 2, 4], [3, 1, 4], [4, 4]];
function evoRng(seed) { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hz = n => 440 * Math.pow(2, (n - 69) / 12);
Object.assign(Sound, {
  /** réverbération : bruit qui s'éteint doucement (calculée une seule fois) */
  evoIR() {
    if (this._evoIR) return this._evoIR; const ctx = this.ctx, len = Math.floor(ctx.sampleRate * 3.4), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    return (this._evoIR = b);
  },
  /** lance la mélodie d'évolution de l'espèce `dex` ; renvoie { setIntensity, finale, sad, stop } */
  evoSong(dex, type = 'Normal') {
    const ctx = this.ctx; if (!ctx) return null;
    const R = evoRng(dex * 7919 + 17), mode = EVO_MODES[EVO_TYPE_MODE[type] || 'major'];
    const root = 50 + Math.floor(R() * 9), bpm = 66 + Math.floor(R() * 16), beat = 60 / bpm, barLen = beat * 4, e8 = beat / 2;
    const prog = EVO_PROGS[Math.floor(R() * EVO_PROGS.length)];
    const deg = (d, oct = 0) => root + mode[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct);
    // la mélodie : 4 mesures ; chaque mesure commence sur une note de l'accord, puis avance par petits pas
    const mel = []; let d = 4 + Math.floor(R() * 3);
    for (let b = 0; b < 4; b++) {
      const rh = EVO_RHY[Math.floor(R() * EVO_RHY.length)], ch = prog[b]; let s = 0; const notes = [];
      rh.forEach((len, i) => {
        if (i === 0) { let best = 99; for (const c of [ch, ch + 2, ch + 4]) { const cc = c + 7 * Math.round((d - c) / 7); if (Math.abs(cc - d) < Math.abs(best - d)) best = cc; } d = best; }
        else d += [-2, -1, -1, 1, 1, 2, 0][Math.floor(R() * 7)];
        d = Math.max(2, Math.min(11, d)); notes.push([s, len, d]); s += len;
      });
      mel.push(notes);
    }
    // sorties : un peu de son direct, beaucoup de réverbération
    const out = ctx.createGain(); out.gain.value = 0.0001; out.connect(this.master);
    const lvl = Math.min(1.5, (this.musicVol ?? 0.42) / 0.42); out.gain.setTargetAtTime(0.95 * lvl, ctx.currentTime, 0.5);
    const conv = ctx.createConvolver(); conv.buffer = this.evoIR(); const wet = ctx.createGain(); wet.gain.value = 0.6; conv.connect(wet); wet.connect(out);
    const dry = ctx.createGain(); dry.gain.value = 0.75; dry.connect(out);
    const send = n => { n.connect(dry); n.connect(conv); };
    const bell = (f, t, dur, vol) => {
      for (const [m, v] of [[1, 1], [2, 0.22], [3.01, 0.07]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f * m;
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol * v, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur / m);
        o.connect(g); send(g); o.start(t); o.stop(t + dur / m + 0.05);
      }
    };
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.3; send(lp);
    const pad = (fs, t, dur, vol) => {
      for (const f of fs) for (const det of [-5, 5]) {
        const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.value = f; o.detune.value = det;
        g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + Math.min(0.9, dur * 0.3)); g.gain.setValueAtTime(vol, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.6);
        o.connect(g); g.connect(lp); o.start(t); o.stop(t + dur + 0.7);
      }
    };
    const bass = (f, t, dur, vol) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.06); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(g); g.connect(dry); o.start(t); o.stop(t + dur + 0.05); };
    // la musique du lieu passe en retrait
    const duckT = ctx.currentTime; if (this.duckBus) { const g = this.duckBus.gain; g.cancelScheduledValues(duckT); g.setValueAtTime(g.value, duckT); g.setTargetAtTime(0.08, duckT, 0.3); }
    let next = ctx.currentTime + 0.3, bar = 0, alive = true, inten = 0;
    const sched = () => {
      if (!alive) return;
      while (next < ctx.currentTime + 0.9) {
        const b = bar % 4, ch = prog[b], cyc = Math.floor(bar / 4);
        pad([deg(ch), deg(ch + 2), deg(ch + 4)].map(hz), next, barLen, 0.022);
        bass(hz(deg(ch, -1)), next, barLen * 0.95, 0.075);
        for (const [s, len, dd] of mel[b]) bell(hz(deg(dd, 1)), next + s * e8, Math.max(1.2, len * e8 * 1.6), 0.085);
        // contre-chant en arpège, de plus en plus présent quand l'évolution s'emballe
        if (cyc % 2 === 1 || inten > 0.25) { const n = inten > 0.6 ? 16 : 8, dt = barLen / n; for (let i = 0; i < n; i++) bell(hz(deg(ch + [0, 2, 4, 7][i % 4], 2)), next + i * dt, 0.9, 0.018 + inten * 0.02); }
        next += barLen; bar++;
      }
    };
    sched(); const iv = setInterval(sched, 90);
    const H = {
      setIntensity(x) { inten = x; },
      /** l'évolution réussit : arpège qui monte, accord final, scintillement */
      finale: () => {
        if (!alive) return; const t = ctx.currentTime + 0.05, tonic = [0, 2, 4, 7, 9, 11, 14];
        tonic.forEach((dd, i) => bell(hz(deg(dd, 1)), t + i * 0.075, 2.6, 0.07));
        pad([deg(0), deg(2), deg(4), deg(0, 1)].map(hz), t, 3.2, 0.03); bass(hz(deg(0, -1)), t, 3.5, 0.1);
        const s = ctx.createBufferSource(); s.buffer = this.white; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 6000; const g = ctx.createGain();
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.05, t + 0.05); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4); s.connect(hp); hp.connect(g); send(g); s.start(t, 0, 2.5);
        next = t + 3.2; bar = 0; inten = 0;   // puis la mélodie reprend, tranquillement, depuis le début
      },
      /** l'évolution est annulée : trois notes qui redescendent */
      sad: () => { if (!alive) return; const t = ctx.currentTime + 0.05; [4, 2, 0].forEach((dd, i) => bell(hz(deg(dd, 1)), t + i * 0.32, 1.8, 0.07)); next = t + 2; inten = 0; },
      stop: (fade = 1.4) => {
        if (!alive) return; alive = false; clearInterval(iv); const t = ctx.currentTime;
        out.gain.cancelScheduledValues(t); out.gain.setValueAtTime(out.gain.value, t); out.gain.setTargetAtTime(0.0001, t, fade / 3);
        if (this.duckBus) { const g = this.duckBus.gain; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.setTargetAtTime(this.talkDuck ? 0.55 : 1, t + fade * 0.4, 0.6); }
        setTimeout(() => { try { out.disconnect(); } catch { } }, fade * 1000 + 3000);
      },
    };
    return H;
  },
});
