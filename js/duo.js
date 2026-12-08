/* =====================================================================
   COMBATS DUO — comme dans les jeux Pokémon (règles de combat VGC)
   - l'équipe du joueur se bat telle quelle : vrais niveaux, vrais PV, Exp. gagnée, nouvelles capacités, évolutions
   - pas de présentation des équipes : les deux premiers Pokémon en forme ouvrent, l'équipe adverse reste cachée
   - l'objet tenu d'un Pokémon n'apparaît qu'au moment où il agit (Orbe Vie, Restes, Baie…)
   - le joueur commande SES DEUX Pokémon (emplacements 0 et 2) contre deux dresseurs (1 et 3)
   - Abri, Bluff, Vent Arrière, Distorsion, Par Ici, Coup d'Main, Garde Large, attaques de zone…
   startDuoBattle({ foes: [trA, trB], arena: {x, y, z, yaw}, pick, music, title }) → Promise<boolean>
   ===================================================================== */
import { THREE, scene, G, monTexture, shadowTex } from './core.js';
import { inkSprite, liftSprite } from './style.js';
import { Battle, DEX, MOVES, TYPE_INFO, STATUS_NAME, maxHp, ensureBattleData, monHeight, typeEff, talentName, HELD, addExp, expYield, evolutionFor } from './combat.js';
import { askLearn, evolveFlow, HEAL, canHeal, applyHeal } from './combat-ui.js';
import { ITEMS } from './config.js';
import { levelCap } from './regles.js';
import { buildTrainerMon, benchOf } from './strategie.js';
import { SPREAD, SPREAD_ALL } from './combat.js';
import { sparkle } from './wild.js';
import { shake, hitStop } from './feel.js';

export const VGC_LEVEL = 50;
let X = null, D = null;   // X : contexte (ADV, Sound, cur) ; D : combat Duo en cours
export function initDuo(ctx) { X = ctx; }
export const isDuo = () => !!D;

const $ = id => document.getElementById(id);
const wait = ms => new Promise(r => setTimeout(r, D && D.fast ? Math.min(ms, 90) : ms));
const UP = s => s ? s[0].toUpperCase() + s.slice(1) : s;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const tcol = t => (TYPE_INFO[t] || TYPE_INFO.Normal)[0];
const spriteId = m => (m.form && m.form.sprite) || m.dex;

/* ---------- petites animations (mises à jour par updateDuo) ---------- */
const tweens = [];
const tween = (ms, fn) => new Promise(res => { if (D && D.fast) ms = Math.min(ms, 120); tweens.push({ t: 0, dur: ms / 1000, fn, res }); });
export function updateDuo(dt) {
  for (let i = tweens.length - 1; i >= 0; i--) { const tw = tweens[i]; tw.t += dt; const k = Math.min(1, tw.t / tw.dur); tw.fn(k); if (k >= 1) { tweens.splice(i, 1); tw.res(); } }
  if (!D) return;
  for (const sp of D.spr) if (sp) syncSprite(sp, dt);
  // caméra : plan large, avec une légère respiration et un recentrage sur l'action
  const c = D.cam, t = G.time;
  const eye = D.eye0.clone().add(new THREE.Vector3(Math.sin(t * 0.25) * 0.5, Math.sin(t * 0.33) * 0.2, 0));
  if (c.focus) { eye.lerp(c.focus.clone().add(D.back.clone().multiplyScalar(-9)).add(new THREE.Vector3(0, 4.2, 0)), 0.35); }
  X.ADV.cine.pos.copy(eye);
  X.ADV.cine.look.copy(c.focus ? D.look0.clone().lerp(c.focus, 0.5) : D.look0);
}

/* ---------- sprites dans le monde ---------- */
const frameK = tex => { const b = tex && tex.userData.box; return b ? 1 / Math.max(0.2, b.bottom - b.top) : 1.25; };
const feetOf = tex => { const b = tex && tex.userData.box; return b ? b.bottom : 0.96; };
function flipped(id, shiny) {
  const base = monTexture(id, shiny), t = new THREE.Texture(); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = -1; t.offset.x = 1; t.userData = base.userData;
  const set = () => { t.image = base.image; t.needsUpdate = true; t.userData = base.userData; };
  if (base.userData.loaded) set(); else base.addEventListener('loaded', set);
  return t;
}
function heightOf(m) { let h = DEX[m.dex] && DEX[m.dex].h ? monHeight(m.dex) : 2.4; if (m.form) h *= 1.15; return Math.max(1.5, Math.min(m.form ? 6.2 : 4.8, h)); }
function makeSprite(slot, m) {
  const mine = !(slot & 1), base = monTexture(spriteId(m), !!m.shiny), tex = mine ? flipped(spriteId(m), !!m.shiny) : base;
  const sprite = new THREE.Sprite(liftSprite(inkSprite(new THREE.SpriteMaterial({ map: tex, transparent: true, alphaTest: 0.08 }))));
  sprite.center.set(0.5, 0); sprite.renderOrder = 4; scene.add(sprite);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); scene.add(shadow);
  return { slot, m, base, tex, sprite, shadow, h: heightOf(m), pos: D.slots[slot].clone(), off: new THREE.Vector3(), k: 0, flash: 0, op: 1, ph: Math.random() * 6, semi: 0, semiKind: null, fx: 0 };
}
/* teinte et particules selon l'altération de statut */
const ST_TINT = { BRN: [1.25, 0.78, 0.62], PSN: [1.05, 0.78, 1.2], TOX: [0.95, 0.66, 1.15], PAR: [1.2, 1.15, 0.6], FRZ: [0.7, 0.95, 1.35], SLP: [0.85, 0.85, 0.95] };
const ST_FX = { BRN: ['#ff7a2a', 0.55], PSN: ['#b35ad8', 0.9], TOX: ['#8a3ad8', 0.7], PAR: ['#ffe23a', 0.8], FRZ: ['#bfe9ff', 1.1], SLP: ['#dfe6ff', 1.4] };
function semiTarget(sp) {
  const B = D && D.B; if (!B) return null; const s = B.sides[sp.slot]; if (!s || B.act(sp.slot) !== sp.m) return null;
  return (s.vol && s.vol.semi) || null;
}
function syncSprite(sp, dt = 0.016) {
  // Tunnel : il s'enfonce dans le sol · Vol / Rebond : il s'envole hors de vue · Plongée : sous l'eau · Hantise : il disparaît
  const want = semiTarget(sp); if (want) sp.semiKind = want;
  const was = sp.semi; sp.semi += ((want ? 1 : 0) - sp.semi) * Math.min(1, dt * 5);
  if (want && was < 0.05 && sp.semi >= 0.05) { const c = sp.pos.clone().add(new THREE.Vector3(0, 0.3, 0)); sparkle(c, sp.h * 0.5, want === 'water' ? '#6ab8ff' : want === 'air' ? '#ffffff' : want === 'vanish' ? '#7a5ad8' : '#b08850', 30, 5); if (want === 'ground') shake(0.15); }
  const k = sp.semi, kind = sp.semiKind;
  const sink = kind === 'ground' || kind === 'water' ? k * sp.h * 1.15 : 0, rise = kind === 'air' ? k * k * 26 : 0, fade = kind === 'vanish' ? 1 - k : kind === 'air' ? 1 - Math.max(0, k - 0.6) * 2.5 : 1;
  const br = 1 + Math.sin(G.time * 2.6 + sp.ph) * 0.03, s = sp.h * frameK(sp.base) * sp.k;
  sp.sprite.scale.set(s / Math.sqrt(br), s * br, 1);
  sp.sprite.position.set(sp.pos.x + sp.off.x, sp.pos.y + sp.off.y - s * br * (1 - feetOf(sp.base)) - sink + rise, sp.pos.z + sp.off.z);
  // altération de statut : teinte + petites particules (flammèches de brûlure, bulles de poison, étincelles, givre, zZz)
  const st = sp.m.status && sp.m.status !== 'KO' && sp.m.hp > 0 ? sp.m.status : null, tint = st && ST_TINT[st], fl = 1 + sp.flash * 1.3;
  const pulse = st === 'PAR' ? (Math.sin(G.time * 23) > 0.6 ? 1.25 : 1) : 1 + Math.sin(G.time * 4 + sp.ph) * 0.06;
  if (tint) sp.sprite.material.color.setRGB(tint[0] * fl * pulse, tint[1] * fl * pulse, tint[2] * fl * pulse); else sp.sprite.material.color.setScalar(fl);
  sp.sprite.material.opacity = sp.op * Math.max(0, fade);
  if (st && ST_FX[st] && sp.k > 0.9 && k < 0.2) { sp.fx -= dt; if (sp.fx <= 0) { sp.fx = ST_FX[st][1] * (0.6 + Math.random() * 0.6); const c = sp.sprite.position.clone().add(new THREE.Vector3((Math.random() - 0.5) * sp.h * 0.5, sp.h * (st === 'SLP' ? 0.95 : 0.25 + Math.random() * 0.5), (Math.random() - 0.5) * 0.4)); sparkle(c, st === 'BRN' ? 0.35 : 0.22, ST_FX[st][0], st === 'BRN' ? 7 : 4, st === 'BRN' ? 2.2 : 1.2); } }
  sp.shadow.position.set(sp.pos.x + sp.off.x, sp.pos.y + 0.06, sp.pos.z + sp.off.z); sp.shadow.scale.setScalar(Math.max(0.01, sp.h * 0.6 * sp.k * (1 - Math.min(1, sink / sp.h) * 0.4)));
  sp.shadow.material.opacity = kind === 'vanish' ? 1 - k : 1;
}
function dropSprite(slot) { const sp = D.spr[slot]; if (!sp) return; scene.remove(sp.sprite, sp.shadow); if (sp.tex !== sp.base) sp.tex.dispose(); sp.sprite.material.dispose(); sp.shadow.geometry.dispose(); sp.shadow.material.dispose(); D.spr[slot] = null; }
const center = slot => { const sp = D.spr[slot]; return (sp ? sp.pos : D.slots[slot]).clone().add(new THREE.Vector3(0, (sp ? sp.h : 2) * 0.5, 0)); };
async function animIn(slot, m) {
  dropSprite(slot); const sp = D.spr[slot] = makeSprite(slot, m);
  X.Sound.throw && X.Sound.throw(); sparkle(center(slot), 0.9, '#ffffff', 16, 4);
  await tween(360, k => { sp.k = 1 - Math.pow(1 - k, 3); });
  X.Sound.cry && X.Sound.cry(!!m.form);
  if (m.form) { sparkle(center(slot), 2.4, m.form.types[0] === 'Eau' ? '#5aa8ff' : m.form.types[0] === 'Sol' ? '#ff6a3a' : '#7dffb0', 40, 7); shake(0.45); await wait(350); }
}
async function animOut(slot) { const sp = D.spr[slot]; if (!sp) return; sparkle(center(slot), 0.6, '#ff5a5a', 12, 3); await tween(280, k => { sp.k = 1 - k; }); dropSprite(slot); }
async function animLunge(slot, type) {
  const sp = D.spr[slot]; if (!sp) return;
  const tgt = D.lastTarget[slot], to = tgt != null ? D.slots[tgt] : D.slots[slot ^ 1], v = to.clone().sub(sp.pos).setY(0).multiplyScalar(0.45);
  await tween(110, k => sp.off.copy(v).multiplyScalar(-0.1 * k));
  await tween(150, k => { sp.off.copy(v).multiplyScalar(-0.1 + 1.1 * k); sp.off.y = Math.sin(k * Math.PI) * 0.8; if (k > 0.4) sparkle(sp.sprite.position.clone(), 0.3, tcol(type), 1, 1); });
  await tween(240, k => { sp.off.copy(v).multiplyScalar(1 - k); }); sp.off.set(0, 0, 0);
}
async function animHit(slot, type, eff) {
  const sp = D.spr[slot]; if (!sp) return;
  sparkle(center(slot), sp.h * 0.35, tcol(type || 'Normal'), eff > 1 ? 34 : 20, eff > 1 ? 7 : 5);
  if (eff > 1) { shake(0.35); hitStop(0.07); } else shake(0.12);
  X.Sound.hit && X.Sound.hit(eff || 1);
  await tween(380, k => { sp.flash = Math.max(0, Math.sin(k * 28)) * 0.9; sp.off.x = Math.sin(k * 40) * 0.16 * (1 - k); }); sp.flash = 0; sp.off.x = 0;
}
async function animFaint(slot) {
  const sp = D.spr[slot]; if (!sp) return; X.Sound.faint && X.Sound.faint();
  await tween(150, k => { sp.off.y = Math.sin(k * Math.PI) * 0.5; }); sparkle(center(slot), 0.9, '#d9c9a8', 18, 3);
  await tween(520, k => { sp.k = 1 - k; sp.op = 1 - k; }); dropSprite(slot);
}

/* ---------- styles ---------- */
function css() {
  if ($('duoCss')) return;
  const st = document.createElement('style'); st.id = 'duoCss';
  st.textContent = `
#duo{position:fixed;inset:0;z-index:40;pointer-events:none;font-family:'Barlow Condensed','Fredoka',system-ui,sans-serif;color:#fff;letter-spacing:.3px}
#duo>*{pointer-events:auto}
#duo .dz-top,#duo .dz-bot{position:absolute;left:0;right:0;display:flex;justify-content:center;padding:0 20px;gap:clamp(18px,7vw,150px);pointer-events:none}
#duo .dz-top{top:clamp(16px,4vh,40px)}#duo .dz-bot{bottom:122px;right:min(460px,46vw)}#duo .dz-bot .dz-p{width:auto;flex:0 1 390px;min-width:0}
.dz-p{pointer-events:auto;width:min(390px,44vw);background:rgba(12,16,28,.78);backdrop-filter:blur(8px);border:1px solid rgba(255,255,255,.13);border-radius:16px;padding:11px 16px 12px;box-shadow:0 8px 22px rgba(0,0,0,.4);position:relative;transition:transform .2s,box-shadow .2s,opacity .3s}
.dz-p::before{content:'';position:absolute;left:12px;right:12px;top:0;height:2px;border-radius:2px;background:linear-gradient(90deg,var(--a,#ff6a5a),transparent)}
.dz-p.mine{--a:#5ab4ff}.dz-p.cur{box-shadow:0 0 0 2px #ffd84a,0 8px 22px rgba(0,0,0,.45);transform:translateY(-3px)}
.dz-p.ko{opacity:.35}.dz-p.empty{opacity:0}
.dz-p .tr{font-size:13px;color:#9fb0c3;text-transform:uppercase;letter-spacing:1.4px;font-weight:700}
.dz-p .nm{display:flex;align-items:baseline;gap:6px;font-size:25px;font-weight:700}.dz-p .nm i{margin-left:auto;font-style:normal;font-size:16px;color:#b9c6d2}
.dz-hp{display:flex;align-items:center;gap:8px;margin-top:6px}.dz-hp b{font-size:12px;color:#9fe8b8;width:22px}
.dz-bar{flex:1;height:13px;background:rgba(255,255,255,.1);border-radius:9px;overflow:hidden;position:relative}.dz-bar>div{position:absolute;left:0;top:0;bottom:0;border-radius:9px}
.dz-bar>.gh{background:linear-gradient(90deg,#ff3b3b,#ff8a6a)}.dz-bar>.f{background:linear-gradient(90deg,#3ee08a,#9cf5bf);transition:background .3s}
.dz-bar>.f.mid{background:linear-gradient(90deg,#f2b829,#ffe07a)}.dz-bar>.f.low{background:linear-gradient(90deg,#ff4f4f,#ff9a8a)}
.dz-hpn{font-size:17px;font-weight:700;min-width:78px;text-align:right;color:#dfe7ef}
.dz-tags{display:flex;flex-wrap:wrap;gap:5px;margin-top:5px;min-height:4px}.dz-tags span{font-size:13px;font-weight:700;padding:1px 6px;border-radius:6px;background:rgba(255,255,255,.12)}
.dz-tags .up{background:rgba(90,220,140,.28)}.dz-tags .dn{background:rgba(255,90,90,.3)}.dz-tags .st{background:#a33ea1}
.dz-tags .st.BRN{background:#e0582a}.dz-tags .st.PSN,.dz-tags .st.TOX{background:#8e3ec4}.dz-tags .st.PAR{background:#c9a400;color:#222}.dz-tags .st.FRZ{background:#3fa6d8}.dz-tags .st.SLP{background:#6b7486}
.dz-tags .it{background:rgba(255,216,74,.2);border:1px solid rgba(255,216,74,.45)}.dz-tags .semi{background:#5a4630}
.dz-balls{float:right;display:flex;gap:3px;margin-top:2px}.dz-balls i{width:12px;height:12px;border-radius:50%;background:linear-gradient(#ff4a4a 45%,#222 45% 55%,#fff 55%);box-shadow:0 0 0 1px rgba(0,0,0,.5)}.dz-balls i.ko{filter:grayscale(1) brightness(.5)}
.dz-field{position:absolute;top:calc(clamp(16px,4vh,40px) + 128px);left:50%;transform:translateX(-50%);display:flex;gap:6px;pointer-events:none}.dz-field span{background:rgba(12,16,28,.75);border:1px solid rgba(255,255,255,.15);border-radius:9px;padding:3px 9px;font-size:13px;font-weight:700}
.dz-log{position:absolute;left:18px;right:min(460px,46vw);bottom:18px;min-height:64px;background:rgba(10,14,24,.85);border:1px solid rgba(255,255,255,.14);border-radius:14px;padding:12px 16px;font-size:20px;font-weight:600;line-height:1.3}
.dz-cmd{position:absolute;right:18px;bottom:18px;width:min(430px,44vw);background:rgba(10,14,24,.9);border:1px solid rgba(255,255,255,.14);border-radius:16px;padding:10px;display:flex;flex-direction:column;gap:7px}
.dz-cmd.hidden,.dz-pick.hidden,#duo.hidden{display:none}
.dz-q{font-size:15px;color:#ffd84a;font-weight:700;padding:0 4px}
.dz-q.dz-why{color:#ff8a7a}
.dz-mv{display:grid;grid-template-columns:1fr 1fr;gap:7px}
.dz-b{all:unset;cursor:pointer;border-radius:11px;padding:7px 10px;background:var(--c,#3a4656);box-shadow:inset 0 -3px 0 rgba(0,0,0,.25);font-weight:700;font-size:17px;position:relative;transition:transform .1s,filter .15s}
.dz-b:hover{transform:translateY(-2px);filter:brightness(1.15)}.dz-b.off{opacity:.35;pointer-events:none}
.dz-b small{display:block;font-size:12px;font-weight:600;opacity:.88}.dz-b em{position:absolute;right:8px;top:6px;font-style:normal;font-size:11px;background:rgba(0,0,0,.35);border-radius:6px;padding:0 5px}
.dz-row{display:flex;gap:7px}.dz-row .dz-b{flex:1;text-align:center;font-size:15px}
.dz-b.alt{background:#2a3342}.dz-b.go{background:linear-gradient(135deg,#ff9a3a,#ff5a5a)}
.dz-pick{position:fixed;inset:0;z-index:41;background:radial-gradient(ellipse at center,rgba(20,26,44,.94),rgba(6,8,14,.97));display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;font-family:'Barlow Condensed','Fredoka',sans-serif;color:#fff}
.dz-pick h2{margin:0;font-size:34px;letter-spacing:2px}.dz-pick p{margin:0;color:#b9c6d2;font-size:17px}
.dz-teams{display:flex;gap:30px;align-items:flex-start;flex-wrap:wrap;justify-content:center}
.dz-col h3{margin:0 0 6px;font-size:16px;letter-spacing:1.5px;text-transform:uppercase;color:#9fb0c3}
.dz-grid{display:grid;grid-template-columns:repeat(3,120px);gap:8px}.dz-grid.foe{grid-template-columns:repeat(3,104px)}
.dz-card{all:unset;cursor:pointer;background:rgba(255,255,255,.06);border:2px solid rgba(255,255,255,.1);border-radius:12px;padding:6px;text-align:center;position:relative;transition:transform .12s,border-color .12s}
.dz-card:hover{transform:translateY(-3px)}.dz-card.on{border-color:#ffd84a;background:rgba(255,216,74,.12)}.dz-card.foe{cursor:default}
.dz-card img{width:76px;height:76px;object-fit:contain;display:block;margin:0 auto}.dz-card b{display:block;font-size:15px}.dz-card small{display:block;font-size:11px;color:#b9c6d2}
.dz-card .n{position:absolute;left:6px;top:4px;width:22px;height:22px;border-radius:50%;background:#ffd84a;color:#222;font-weight:800;display:grid;place-items:center;font-size:13px}
.dz-tt{display:flex;gap:3px;justify-content:center;margin-top:2px}.dz-tt i{font-style:normal;font-size:10px;font-weight:700;border-radius:5px;padding:0 4px}
.dz-vs{font-size:44px;font-weight:800;color:#ffd84a;align-self:center;text-shadow:0 0 18px rgba(255,216,74,.5)}
.dz-go{all:unset;cursor:pointer;padding:10px 34px;border-radius:12px;font-size:22px;font-weight:800;letter-spacing:1px;background:linear-gradient(135deg,#ff9a3a,#ff5a5a);box-shadow:0 6px 18px rgba(255,90,90,.4)}.dz-go.off{opacity:.35;pointer-events:none}
.dz-banner{position:fixed;left:0;right:0;top:40%;text-align:center;font-size:56px;font-weight:800;letter-spacing:4px;z-index:42;pointer-events:none;text-shadow:0 4px 30px rgba(0,0,0,.8);animation:dzB 1.8s ease forwards;font-family:'Barlow Condensed',sans-serif;color:#fff}
@keyframes dzB{0%{opacity:0;transform:scale(1.4)}15%{opacity:1;transform:scale(1)}80%{opacity:1}100%{opacity:0}}`;
  document.head.appendChild(st);
}

/* ---------- interface ---------- */
function buildUI() {
  let root = $('duo'); if (root) root.remove();
  root = document.createElement('div'); root.id = 'duo';
  root.innerHTML = `<div class="dz-top"><div class="dz-p" id="dzP1"></div><div class="dz-p" id="dzP3"></div></div>
    <div class="dz-field" id="dzField"></div>
    <div class="dz-bot"><div class="dz-p mine" id="dzP0"></div><div class="dz-p mine" id="dzP2"></div></div>
    <div class="dz-log" id="dzLog"></div><div class="dz-cmd hidden" id="dzCmd"></div>`;
  document.body.appendChild(root);
  root.addEventListener('click', e => { if (D && D.busy && !e.target.closest('.dz-cmd')) D.fast = true; });
}
const hpCls = r => r > 0.5 ? '' : r > 0.2 ? 'mid' : 'low';
const STG = { atk: 'Att', def: 'Déf', spa: 'A.Spé', spd: 'D.Spé', spe: 'Vit', acc: 'Préc', eva: 'Esq' };
function panel(slot) {
  const B = D.B, box = $('dzP' + slot), s = B.sides[slot], sh = D.show[slot];
  if (!sh) { box.className = 'dz-p empty' + (slot & 1 ? '' : ' mine'); box.innerHTML = ''; return; }
  const m = sh.m, mh = maxHp(m), r = Math.max(0, sh.hp) / mh, v = s.vol;
  box.className = 'dz-p' + (slot & 1 ? '' : ' mine') + (sh.hp <= 0 ? ' ko' : '') + (D.curSlot === slot ? ' cur' : '');
  const tags = [];
  if (m.status && m.status !== 'KO') tags.push(`<span class="st ${m.status}">${STATUS_NAME[m.status]}</span>`);
  if (v && v.st) for (const k in STG) if (v.st[k]) tags.push(`<span class="${v.st[k] > 0 ? 'up' : 'dn'}">${STG[k]} ${v.st[k] > 0 ? '+' : ''}${v.st[k]}</span>`);
  if (m.form) tags.push(`<span style="background:${tcol(m.form.types[0])}">${m.form.name.split('-')[0]}</span>`);
  const own = !(slot & 1);
  // l'objet tenu : le tien est toujours visible ; celui de l'adversaire seulement une fois dévoilé
  const used = B.used && B.used.get(m), it = m.item && HELD[m.item] && (own || (B.revealed && B.revealed.has(m))) ? HELD[m.item][0] : null;
  if (it) tags.push(`<span class="it" title="${esc(HELD[m.item][1])}">🎒 ${esc(it)}${used ? ' ✖' : ''}</span>`);
  if (B.sides[slot].vol && B.sides[slot].vol.semi && B.act(slot) === m) tags.push(`<span class="semi">${{ ground: '⛏️ sous terre', air: '🕊️ dans les airs', water: '🌊 sous l\'eau', vanish: '👻 disparu' }[B.sides[slot].vol.semi] || ''}</span>`);
  // les Poké Balls restantes du dresseur (on ne voit pas QUI reste, seulement combien)
  const balls = slot & 1 ? s.mons.map(x => `<i class="${x.hp > 0 ? '' : 'ko'}"></i>`).join('') : '';
  box.innerHTML = `<div class="tr">${esc(slot & 1 ? s.name : (slot === 0 ? 'Gauche' : 'Droite'))}${balls ? `<span class="dz-balls">${balls}</span>` : ''}</div><div class="nm">${esc(m.name)}<i>N.${m.level}</i></div>
    <div class="dz-hp"><b>PV</b><div class="dz-bar"><div class="gh" style="width:${(Math.max(r, Math.max(0, sh.gh ?? sh.hp) / mh) * 100).toFixed(1)}%"></div><div class="f ${hpCls(r)}" style="width:${(r * 100).toFixed(1)}%"></div></div><span class="dz-hpn">${own ? `${Math.max(0, Math.round(sh.hp))}/${mh}` : Math.ceil(r * 100) + ' %'}</span></div>
    <div class="dz-tags">${tags.join('')}</div>`;
}
function panels() { for (const k of [0, 1, 2, 3]) panel(k); field(); }
/** met à jour seulement la barre et le nombre (sans tout redessiner) */
function hpOnly(slot) {
  const sh = D && D.show[slot], box = $('dzP' + slot); if (!sh || !box) return;
  const mh = maxHp(sh.m), r = Math.max(0, sh.hp) / mh, g = Math.max(r, Math.max(0, sh.gh ?? sh.hp) / mh);
  const f = box.querySelector('.dz-bar>.f'), gh = box.querySelector('.dz-bar>.gh'), n = box.querySelector('.dz-hpn'); if (!f) return panel(slot);
  f.style.width = (r * 100).toFixed(2) + '%'; f.className = 'f ' + hpCls(r); gh.style.width = (g * 100).toFixed(2) + '%';
  n.textContent = slot & 1 ? Math.ceil(r * 100) + ' %' : `${Math.max(0, Math.round(sh.hp))}/${mh}`;
}
/** les PV descendent (ou remontent) petit à petit, comme dans les jeux ; la traînée rouge rattrape la barre */
async function drainHp(slot, to) {
  const sh = D && D.show[slot]; if (!sh) return;
  const from = sh.hp, mh = maxHp(sh.m); to = Math.max(0, to);
  if (from === to) { sh.gh = null; panel(slot); return; }
  panel(slot);
  const dur = Math.min(1600, 500 + 1200 * Math.abs(to - from) / mh), down = to < from;
  await tween(dur, k => { if (!D || D.show[slot] !== sh) return; const e = 1 - (1 - k) * (1 - k); sh.hp = from + (to - from) * e; sh.gh = down ? from + (to - from) * k * k * k : null; hpOnly(slot); });
  sh.hp = to; sh.gh = null; if (D && D.show[slot] === sh) panel(slot);
}
function field() {
  const B = D.B, f = B.field, out = [];
  const W = { sun: '☀️ Soleil', rain: '🌧️ Pluie', sand: '🌪️ Sable', hail: '🌨️ Grêle', snow: '❄️ Neige' }, T = { electric: '⚡ Champ Électrifié', grassy: '🌿 Champ Herbu', misty: '🌫️ Champ Brumeux', psychic: '🔮 Champ Psychique' };
  if (f.weather) out.push(`${W[f.weather]} ${f.wT}`); if (f.terrain) out.push(`${T[f.terrain]} ${f.tT}`); if (f.room) out.push(`🌀 Distorsion ${f.room}`);
  if (B.sides[0].cond.tailwind) out.push(`🍃 Vent Arrière (toi) ${B.sides[0].cond.tailwind}`); if (B.sides[1].cond.tailwind) out.push(`🍃 Vent Arrière (eux) ${B.sides[1].cond.tailwind}`);
  for (const [t, who] of [[0, 'toi'], [1, 'eux']]) { const c = B.sides[t].cond; if (c.reflect) out.push(`🛡️ Protection (${who})`); if (c.lightScreen) out.push(`✨ Mur Lumière (${who})`); if (c.veil) out.push(`💠 Voile Aurore (${who})`); }
  $('dzField').innerHTML = out.map(x => `<span>${x}</span>`).join('');
}
async function log(text, hold = 620) {
  if (!text || !D) return;
  const el = $('dzLog');
  if (D.fast) { el.textContent = text; await wait(90); return; }
  for (let i = 1; i <= text.length; i += 2) { el.textContent = text.slice(0, i + 1); await new Promise(r => setTimeout(r, 14)); if (!D) return; if (D.fast) { el.textContent = text; break; } }
  await wait(hold);
}
function banner(text, color = '#fff') { const b = document.createElement('div'); b.className = 'dz-banner'; b.style.color = color; b.textContent = text; document.body.appendChild(b); setTimeout(() => b.remove(), 1900); }

function foeSide(tr) {
  const t = { ...tr, tier: tr.tier ?? 2 }; t._items = null;
  const mons = tr.team.map((x, k) => { const m = buildTrainerMon({ ...x, level: x.level || VGC_LEVEL }, t, k); m.hp = maxHp(m); return m; });
  return { name: tr.title ? `${tr.title} ${tr.name}` : tr.name, short: tr.name, tier: t.tier, mons, active: 0 };
}

/* ---------- choix du joueur pour un emplacement ---------- */
function moveTarget(M, id) {
  if (M.cat === 'sta') { const foeSta = M.ail && !M.self || (M.stats && !M.self) || ['taunt', 'encore', 'disable', 'torment', 'leech-seed', 'yawn', 'spore', 'trick', 'switcheroo', 'perish-song'].includes(id); return foeSta ? 'foe' : 'self'; }
  return SPREAD_ALL.has(id) ? 'all' : SPREAD.has(id) ? 'foes' : 'foe';
}
function effTag(B, i, t, M, id) { if (M.cat === 'sta') return ''; const e = B.eff(i, t, B.moveType(i, { ...M, id })); return e === 0 ? '✖' : e >= 2 ? `×${e}` : e < 1 ? `×${e}` : ''; }
function askSlot(slot, other) {
  return new Promise(res => {
    const B = D.B, cmd = $('dzCmd'), m = B.act(slot);
    D.curSlot = slot; panels();
    const lk = B.lockedIdx(slot); if (lk != null) { res({ type: 'move', idx: lk, target: B.foes(slot).find(k => B.act(k).hp > 0) }); return; }
    const foesUp = B.foes(slot).filter(k => B.act(k).hp > 0);
    const main = () => {
      cmd.classList.remove('hidden');
      const mv = B.movesOf(slot).map((x, k) => {
        const M = MOVES[x.id] || { name: x.id, type: 'Normal', cat: 'sta' }, why = B.cantUse(slot, k), tg = moveTarget(M, x.id);
        const eff = foesUp.map(t => effTag(B, slot, t, M, x.id)).filter(Boolean).join(' ');
        const zone = tg === 'all' ? ' · 🌐 tous' : tg === 'foes' ? ' · 🎯🎯 les 2' : '';
        return `<button class="dz-b ${why ? 'off' : ''}" data-k="${k}" style="--c:${tcol(M.type)}" title="${esc(why || M.desc || '')}">${esc(M.name)}${eff ? `<em>${eff}</em>` : ''}<small>${M.cat === 'phy' ? 'Physique' : M.cat === 'spe' ? 'Spéciale' : 'Statut'}${M.pow > 1 ? ' · ' + M.pow : ''}${M.prio ? ` · prio ${M.prio > 0 ? '+' : ''}${M.prio}` : ''}${zone} · PP ${x.pp}</small></button>`;
      }).join('') + (B.movesOf(slot).every((x, k) => x.pp <= 0 || B.cantUse(slot, k)) ? `<button class="dz-b" data-lutte="1" style="--c:#7a7a7a">Lutte<small>Plus aucune capacité utilisable</small></button>` : '');
      cmd.innerHTML = `<div class="dz-q">Que doit faire ${esc(m.name)} ?</div><div class="dz-mv">${mv}</div>
        <div class="dz-row"><button class="dz-b alt" data-a="sw">🔁 Pokémon</button><button class="dz-b alt" data-a="bag">🎒 Sac</button>${slot === 2 && other ? '<button class="dz-b alt" data-a="back">↩ Retour</button>' : ''}</div>`;
      cmd.querySelectorAll('[data-k]').forEach(b => b.onclick = () => {
        // capacité impossible : on dit pourquoi au lieu de gâcher le tour
        const why = B.cantUse(slot, +b.dataset.k);
        if (why) { const q = cmd.querySelector('.dz-q'); q.textContent = '🚫 ' + why; q.classList.add('dz-why'); clearTimeout(q._t); q._t = setTimeout(() => { q.textContent = `Que doit faire ${m.name} ?`; q.classList.remove('dz-why'); }, 3200); X.Sound.sfx && X.Sound.sfx('latch', 0.4); return; }
        X.Sound.blip && X.Sound.blip(); pickMove(+b.dataset.k);
      });
      { const lu = cmd.querySelector('[data-lutte]'); if (lu) lu.onclick = () => { X.Sound.blip && X.Sound.blip(); done({ type: 'move', idx: -1, target: foesUp[0] }); }; }
      const sw = cmd.querySelector('[data-a=sw]'); sw.onclick = () => { X.Sound.blip && X.Sound.blip(); switchMenu(); };
      cmd.querySelector('[data-a=bag]').onclick = () => { X.Sound.blip && X.Sound.blip(); bagMenu(); };
      const bk = cmd.querySelector('[data-a=back]'); if (bk) bk.onclick = () => { cmd.classList.add('hidden'); res({ back: true }); };
    };
    const pickMove = k => {
      const id = B.movesOf(slot)[k].id, M = MOVES[id] || {}, tg = moveTarget(M, id);
      if (tg !== 'foe' || foesUp.length < 2) return done({ type: 'move', idx: k, target: foesUp[0] });
      cmd.innerHTML = `<div class="dz-q">${esc(M.name)} : quelle cible ?</div><div class="dz-row">${foesUp.map(t => { const e = effTag(B, slot, t, M, id); return `<button class="dz-b" data-t="${t}" style="--c:#3b4a63">${esc(B.act(t).name)}${e ? `<em>${e}</em>` : ''}<small>${esc(B.sides[t].short || B.sides[t].name)}</small></button>`; }).join('')}</div><div class="dz-row"><button class="dz-b alt" data-a="back">↩ Retour</button></div>`;
      cmd.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { X.Sound.blip && X.Sound.blip(); done({ type: 'move', idx: k, target: +b.dataset.t }); });
      cmd.querySelector('[data-a=back]').onclick = main;
    };
    const switchMenu = () => {
      const bench = benchOf(B, slot).filter(k => !(other && other.type === 'switch' && other.idx === k));
      const trapped = B.trapped(slot);
      cmd.innerHTML = `<div class="dz-q">${trapped ? `${esc(m.name)} ne peut pas être rappelé !` : 'Quel Pokémon envoyer ?'}</div><div class="dz-mv">${bench.map(k => { const x = B.sides[slot].mons[k]; return `<button class="dz-b ${trapped ? 'off' : ''}" data-s="${k}" style="--c:${tcol(x.types[0])}">${esc(x.name)}<small>PV ${x.hp}/${maxHp(x)} · ${x.types.join('/')}</small></button>`; }).join('') || '<div class="dz-q" style="color:#b9c6d2">Personne sur le banc.</div>'}</div><div class="dz-row"><button class="dz-b alt" data-a="back">↩ Retour</button></div>`;
      cmd.querySelectorAll('[data-s]').forEach(b => b.onclick = () => done({ type: 'switch', idx: +b.dataset.s }));
      cmd.querySelector('[data-a=back]').onclick = main;
    };
    // le Sac : potions, soins de statut, Rappels (l'objet est utilisé au début du tour, à la place de l'action)
    const bagMenu = () => {
      const p = X.cur(), team = B.sides[slot].mons, items = p.items || {};
      const left = id => (items[id] || 0) - (other && other.type === 'item' && other.id === id ? 1 : 0);
      const ids = Object.keys(HEAL).filter(id => !HEAL[id].pp && !HEAL[id].ppup && left(id) > 0);
      const btn = id => { const ok = team.some(x => canHeal(x, id)); return `<button class="dz-b ${ok ? '' : 'off'}" data-i="${id}" style="--c:#2f5a4a">${esc((ITEMS[id] || { name: id }).name)}<small>× ${left(id)}${ok ? '' : ' · inutile pour l’instant'}</small></button>`; };
      cmd.innerHTML = `<div class="dz-q">🎒 Sac : quel objet ?</div><div class="dz-mv">${ids.map(btn).join('') || '<div class="dz-q" style="color:#b9c6d2">Aucun objet de soin dans ton sac.</div>'}</div><div class="dz-row"><button class="dz-b alt" data-a="back">↩ Retour</button></div>`;
      cmd.querySelectorAll('[data-i]').forEach(b => b.onclick = () => { X.Sound.blip && X.Sound.blip(); targetMenu(b.dataset.i); });
      cmd.querySelector('[data-a=back]').onclick = main;
    };
    const targetMenu = id => {
      const team = B.sides[slot].mons, nm = (ITEMS[id] || { name: id }).name;
      cmd.innerHTML = `<div class="dz-q">${esc(nm)} : sur quel Pokémon ?</div><div class="dz-mv">${team.map((x, k) => { const ok = canHeal(x, id) && !(other && other.type === 'item' && other.mon === k); return `<button class="dz-b ${ok ? '' : 'off'}" data-m="${k}" style="--c:${tcol(x.types[0])}">${esc(x.name)}<small>PV ${Math.max(0, x.hp)}/${maxHp(x)}${x.status && x.status !== 'KO' ? ' · ' + (STATUS_NAME[x.status] || x.status) : ''}${x.hp <= 0 ? ' · K.O.' : ''}</small></button>`; }).join('')}</div><div class="dz-row"><button class="dz-b alt" data-a="back">↩ Retour</button></div>`;
      cmd.querySelectorAll('[data-m]').forEach(b => b.onclick = () => done({ type: 'item', id, mon: +b.dataset.m }));
      cmd.querySelector('[data-a=back]').onclick = bagMenu;
    };
    const done = a => { cmd.classList.add('hidden'); res(a); };
    main();
  });
}
/** remplacement forcé après un K.O. */
function askReplace(slot, pivot) {
  return new Promise(res => {
    const B = D.B, cmd = $('dzCmd'), bench = benchOf(B, slot).filter(k => !(D.pendingRep && D.pendingRep === k));
    if (!bench.length) return res(-1);
    D.curSlot = slot; panels(); cmd.classList.remove('hidden');
    cmd.innerHTML = `<div class="dz-q">${pivot ? `${esc(B.act(slot).name)} revient : qui le remplace ?` : `Qui remplace ${slot === 0 ? 'à gauche' : 'à droite'} ?`}</div><div class="dz-mv">${bench.map(k => { const x = B.sides[slot].mons[k]; return `<button class="dz-b" data-s="${k}" style="--c:${tcol(x.types[0])}">${esc(x.name)}<small>PV ${x.hp}/${maxHp(x)} · ${x.types.join('/')}</small></button>`; }).join('')}</div>`;
    cmd.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { cmd.classList.add('hidden'); res(+b.dataset.s); });
  });
}

/* ---------- lecture des événements d'un tour ---------- */
async function play(ev, before) {
  const B = D.B;
  for (const e of ev) {
    if (!D) return;
    const s = e.side;
    switch (e.t) {
      case 'use': {
        D.cam.focus = center(s);
        await log(e.text, 260);
        if (e.cat !== 'sta') await animLunge(s, e.type); else { sparkle(center(s), 0.8, tcol(e.type), 14, 3); await wait(200); }
        break;
      }
      case 'dmg': {
        if (e.amount > 0) await animHit(s, D.lastType, e.eff);
        await drainHp(s, e.hp);
        if (e.eff > 1) await log("C'est super efficace !", 300); else if (e.eff > 0 && e.eff < 1) await log("Ce n'est pas très efficace…", 300);
        if (e.text) await log(e.text, 380);
        break;
      }
      case 'heal': { sparkle(center(s), 0.7, '#7dffb0', 14, 2); await drainHp(s, e.hp); if (e.text) await log(e.text, 380); break; }
      case 'faint': { const sh = D.show[s], fm = sh && sh.m; await drainHp(s, 0); await log(e.text, 200); await animFaint(s); D.show[s] = null; panel(s); if (s & 1 && fm) await awardExp(fm); break; }
      case 'recall': await log(e.text, 200); await animOut(s); D.show[s] = null; panel(s); break;
      case 'send': { const m = B.sides[s].mons[e.idx]; D.show[s] = { m, hp: before.get(m) ?? m.hp }; if (!(s & 1)) D.parts.add(m); panel(s); await log(e.text, 200); await animIn(s, m); break; }
      case 'stat': panel(s); if (e.text) { sparkle(center(s), 0.6, e.n > 0 ? '#7dc8ff' : '#ff7d7d', 10, 2); await log(e.text, 360); } break;
      case 'status': panel(s); if (e.text) await log(e.text, 380); break;
      case 'item': panel(s); if (s & 1) { const sp = D.spr[s]; if (sp) sparkle(center(s), 0.6, '#ffd84a', 12, 2); } if (e.text) await log(e.text, 420); break;
      default: if (e.text) { if (/utilise/.test(e.text) && e.t === 'msg') {} await log(e.text, 400); } field();
    }
    if (e.t === 'use') D.lastType = e.type;
  }
  D.cam.focus = null; panels();
}

/* ---------- Exp. : comme dans un vrai jeu (ceux qui ont combattu + Multi Exp pour les autres) ---------- */
async function awardExp(foe) {
  const B = D.B, team = D.team, cap = levelCap(D.p), gain = Math.round(expYield(foe, true));
  let othersSaid = false; const capped = [];
  const order = team.map((_, k) => k).sort((a, b) => (D.parts.has(team[b]) ? 1 : 0) - (D.parts.has(team[a]) ? 1 : 0));
  for (const k of order) {
    const m = team[k]; if (!D || m.hp <= 0 || m.level >= 100) continue;
    const part = D.parts.has(m);
    if (part) { const b = (DEX[foe.dex] || {}).stats; if (b) { const top = ['pv', 'atk', 'def', 'spa', 'spd', 'spe'].reduce((a, c) => b[c] > b[a] ? c : a, 'pv'); m.evs = m.evs || {}; const tot = Object.values(m.evs).reduce((x, y) => x + y, 0), add = Math.min(4, 510 - tot, 252 - (m.evs[top] || 0)); if (add > 0) m.evs[top] = (m.evs[top] || 0) + add; } }
    if (m.level >= cap) { if (!D.capSaid.has(m)) { D.capSaid.add(m); capped.push(m.name); } continue; }
    const amt = part ? gain : Math.max(1, Math.floor(gain / 2));
    if (part) await log(`${m.name} gagne ${amt} points d'Exp. !`, 320);
    else if (!othersSaid) { othersSaid = true; await log("Les autres Pokémon de l'équipe gagnent aussi de l'Exp. grâce au Multi Exp !", 320); }
    const before = maxHp(m), ups = addExp(m, amt, cap);
    for (const u of ups) {
      X.Sound.levelUp && X.Sound.levelUp(); if (!D.leveled.includes(m)) D.leveled.push(m);
      const sl = [0, 2].find(q => B.act(q) === m); if (sl != null) { const sh = D.show[sl]; if (sh) sh.hp = m.hp; panel(sl); sparkle(center(sl), 0.8, '#ffe680', 18, 4); }
      await log(`${m.name} monte au niveau ${u.level} !`, 520);
      for (const id of u.moves) { D.busy = false; await askLearn(m, id); D.busy = true; }
    }
    void before;
  }
  if (capped.length && D) await log(capped.length === 1 ? `${capped[0]} est au niveau plafond (N. ${cap}) : plus d'Exp. avant le prochain badge.` : `${capped.join(', ')} sont au niveau plafond (N. ${cap}) : plus d'Exp. avant le prochain badge.`, 700);
}

/* ---------- le combat ---------- */
export async function startDuoBattle(o) {
  const p = X.cur(), ADV = X.ADV;
  css();
  const team = (o.team || X.team(p)).filter(Boolean);
  team.forEach(m => ensureBattleData(m));
  const fit = team.map((m, k) => k).filter(k => team[k].hp > 0);
  if (fit.length < 2) { X.say && await X.say('', 'Il te faut au moins deux Pokémon en forme pour un combat Duo ! Va d\'abord soigner ton équipe.'); return null; }
  // un seul dresseur (Conseil des 4, Maître) : ses six Pokémon sont partagés entre ses deux emplacements
  const foesRaw = o.foes.length === 1 ? (() => { const s = foeSide(o.foes[0]); return [s, { ...s, active: 1 }]; })() : o.foes.map(foeSide);
  const prevMusic = ADV.music; ADV.music = o.music || 'combat';
  ADV.lock = true; document.body.classList.add('in-battle', 'duo-battle');
  // comme dans les jeux : l'équipe telle quelle, les deux premiers Pokémon en forme ouvrent le combat
  const mons = team;
  const me = { name: p.cfg ? p.cfg.pseudo : 'Toi', mons, active: fit[0] }, me2 = { name: me.name, mons, active: fit[1] };
  const B = new Battle(me, foesRaw[0], { duo: [me2, foesRaw[1]] });
  B.sides[1].tier = foesRaw[0].tier; B.sides[3].tier = foesRaw[1].tier;
  // l'arène
  const yaw = o.arena.yaw || 0, fwd = new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), right = new THREE.Vector3(fwd.z, 0, -fwd.x), C = new THREE.Vector3(o.arena.x, o.arena.y, o.arena.z);
  const at = (f, r) => C.clone().addScaledVector(fwd, f).addScaledVector(right, r);
  D = { B, p, o, team, parts: new Set([mons[fit[0]], mons[fit[1]]]), leveled: [], capSaid: new Set(), fast: false, busy: true, spr: [null, null, null, null], show: [null, null, null, null], lastTarget: {}, curSlot: null, cam: { focus: null },
    // les deux camps bien écartés (les grands Pokémon comme Primo-Groudon et Primo-Kyogre ne se chevauchent plus)
    slots: [at(-4.6, 3.4), at(5.0, 4.6), at(-4.6, -3.4), at(5.6, -4.6)], back: fwd.clone() };
  D.eye0 = at(-14.5, 1.2).add(new THREE.Vector3(0, 6.2, 0)); D.look0 = at(2.5, 0).add(new THREE.Vector3(0, 1.6, 0));
  ADV.cine = { snap: true, pos: D.eye0.clone(), look: D.look0.clone() };
  if (o.placeTrainer) o.placeTrainer(at(-9.5, 0), yaw);
  buildUI(); panels();
  const keyStop = e => { if (!D) return; if (['Space', 'Enter'].includes(e.code) && D.busy) D.fast = true; e.stopImmediatePropagation(); if (!['F5', 'F11', 'F12'].includes(e.key)) e.preventDefault(); };
  window.addEventListener('keydown', keyStop, true);
  let won = false, leveled = [];
  try {
    banner(o.title || 'COMBAT DUO', '#ffd84a'); await wait(900);
    // entrée : les dresseurs adverses, puis les deux Pokémon du joueur
    for (const s of [1, 3]) { D.show[s] = { m: B.act(s), hp: B.act(s).hp }; await log(`${B.sides[s].name} envoie ${B.act(s).name} !`, 150); await animIn(s, B.act(s)); panel(s); }
    for (const s of [0, 2]) { if (B.act(s).hp <= 0) continue; D.show[s] = { m: B.act(s), hp: B.act(s).hp }; await log(`En avant, ${B.act(s).name} !`, 150); await animIn(s, B.act(s)); panel(s); }
    // talents d'entrée (Sécheresse, Crachin, Intimidation…)
    { const before = snap(B), ev = []; B.entry(ev); await play(ev, before); }
    while (!B.over) {
      // choix du joueur (gauche puis droite, avec retour possible)
      D.busy = false; D.fast = false;
      const acts = [null, null, null, null];
      for (let s = 0; s <= 2; s += 2) {
        if (B.act(s).hp <= 0) { acts[s] = { type: 'pass' }; continue; }
        const a = await askSlot(s, s === 2 && B.act(0).hp > 0 ? acts[0] : null); if (!D) return false;
        if (a.back) { s = -2; continue; }
        acts[s] = a; if (a.type === 'move') D.lastTarget[s] = a.target;
      }
      D.curSlot = null; D.busy = true; $('dzCmd').classList.add('hidden'); panels();
      for (const s of [0, 2]) {
        const a = acts[s]; if (!a || a.type !== 'item') continue;
        acts[s] = { type: 'pass' };
        const p = X.cur(), m = B.sides[s].mons[a.mon];
        if (!m || !(p.items[a.id] > 0) || !canHeal(m, a.id)) continue;
        const koSlot = m.hp <= 0 ? [0, 2].find(q => B.act(q) === m) : undefined;   // K.O. resté sur sa place
        p.items[a.id]--; if (!p.items[a.id]) delete p.items[a.id];
        await log(`${B.sides[s].name} utilise ${(ITEMS[a.id] || { name: a.id }).name} !`, 250);
        const txt = applyHeal(m, a.id); X.Sound.heal && X.Sound.heal();
        if (koSlot != null && m.hp > 0) {   // ranimé : il revient sur le terrain
          B.reviveActive(koSlot); D.show[koSlot] = { m, hp: 0 }; D.parts.add(m); panel(koSlot);
          await animIn(koSlot, m); if (!D) return false;
        }
        const sl = [0, 2].find(q => D.show[q] && D.show[q].m === m);
        if (sl != null) { sparkle(center(sl), 0.8, '#7dffb0', 16, 3); await drainHp(sl, m.hp); }
        await log(txt, 450); if (!D) return false;
      }
      // l'IA : 1 puis 3 (le second sait ce que le premier a choisi)
      for (const s of [1, 3]) { acts[s] = B.act(s).hp > 0 ? B.duoChoice(s) : { type: 'pass' }; if (acts[s].type === 'move') D.lastTarget[s] = acts[s].target; }
      const before = snap(B), ev = B.resolve(acts);
      await play(ev, before); if (!D) return false;
      if (B.over) break;
      // Demi-Tour, Change-Éclair, Eau Revoir, Relais… : le joueur choisit qui entre
      if (B.pendingSw && B.pendingSw.length) { const list = B.pendingSw; B.pendingSw = null; D.pendingRep = null;
        for (const ps of list) { const s = ps.side; if (B.act(s).hp <= 0 || !benchOf(B, s).length) continue; D.busy = false; const k = await askReplace(s, true); D.busy = true; if (k >= 0) { const ev2 = [], b2 = snap(B); B.switchIn(s, k, ev2, ps.keep); await play(ev2, b2); if (!D) return false; } } }
      // remplacements après K.O.
      D.pendingRep = null;
      for (const s of [0, 2]) if (B.act(s).hp <= 0 && benchOf(B, s).length) { D.busy = false; const k = await askReplace(s); D.busy = true; if (k >= 0) { const ev2 = [], b2 = snap(B); B.replace(s, k, ev2); D.pendingRep = k; await play(ev2, b2); } }
      for (const s of [1, 3]) if (B.act(s).hp <= 0) { const k = B.aiReplace(s); if (k >= 0) { const ev2 = [], b2 = snap(B); B.replace(s, k, ev2); await play(ev2, b2); } }
      { const ev3 = [], b3 = snap(B); B.entry(ev3); if (ev3.length) await play(ev3, b3); }
      panels();
    }
    won = B.winner === 0;
    if (won) { X.Sound.jingle && X.Sound.jingle('victory'); banner('VICTOIRE !', '#7dffb0'); await log(`Tu as battu ${o.foes.map(f => f.name).join(' et ')} !`, 1400); }
    else { X.Sound.jingle && X.Sound.jingle('lose'); banner('DÉFAITE…', '#ff8a8a'); await log(`${me.name} n'a plus de Pokémon en forme !`, 1800); }
  } finally {
    window.removeEventListener('keydown', keyStop, true);
    for (const s of [0, 1, 2, 3]) if (D) dropSprite(s);
    const r = $('duo'); if (r) r.remove();
    leveled = D ? D.leveled : [];
    for (const m of team) if (m.hp < 0) m.hp = 0;
    D = null; ADV.cine = null; ADV.lock = false; ADV.music = prevMusic;
    document.body.classList.remove('in-battle', 'duo-battle'); X.snapCam && X.snapCam();
  }
  // évolutions après le combat (comme dans les jeux)
  if (won) for (const m of leveled) { try { const e = evolutionFor(m, { hour: G.hour }); if (e && m.evoCancel !== m.level) await evolveFlow(m, e); } catch (err) { console.warn(err); } }
  return won;
}
function snap(B) { const m = new Map(); for (const s of B.sides) for (const x of s.mons) m.set(x, x.hp); return m; }
