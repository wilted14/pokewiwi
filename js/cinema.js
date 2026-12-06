/* =====================================================================
   CINÉMA DES LÉGENDAIRES : flou + fondu au noir, puis la vidéo d'apparition
   (Suicune / Meloetta / Sylveroy au Sanctuaire Givrelune, les Regi des ruines…)
   ===================================================================== */
import { renderer } from './core.js';
import { Sound } from './audio.js';
const wait = ms => new Promise(r => setTimeout(r, ms));

/** petit flou + fondu au noir, puis la vidéo (si src) ; renvoie la fonction qui ré-ouvre l'image */
export async function legCinema(src) {
  const cv = renderer.domElement, ov = document.createElement('div');
  ov.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#000;opacity:0;transition:opacity .85s ease;display:flex;align-items:center;justify-content:center';
  document.body.appendChild(ov);
  cv.style.transition = 'filter .8s ease'; cv.style.filter = 'blur(9px) brightness(1.3) saturate(1.2)';
  Sound.cry && Sound.cry(true);
  await wait(40); ov.style.opacity = '1'; await wait(900);
  const mb = Sound.musicBus, ctx = Sound.ctx;
  if (src) {
    if (mb && ctx) mb.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.15);   // la vidéo a sa propre bande-son
    const v = document.createElement('video'); v.src = src; v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'width:100%;height:100%;object-fit:contain;opacity:0;transition:opacity .6s ease';
    const skip = document.createElement('div'); skip.textContent = 'Passer ▶  (Espace)';
    skip.style.cssText = 'position:absolute;right:24px;bottom:20px;color:#fff;font:600 15px system-ui,sans-serif;opacity:.75;cursor:pointer;padding:6px 12px;border:1px solid #fff8;border-radius:8px;background:#0007';
    ov.append(v, skip);
    await new Promise(res => {
      let done = false;
      const key = e => { if (['Space', 'Enter', 'Escape', 'KeyE'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); end(); } };
      const end = () => { if (done) return; done = true; window.removeEventListener('keydown', key, true); res(); };
      v.addEventListener('ended', end); v.addEventListener('error', end); skip.addEventListener('click', end); window.addEventListener('keydown', key, true);
      setTimeout(end, 15000);
      v.play().then(() => { v.style.opacity = '1'; }).catch(() => { v.muted = true; v.play().then(() => { v.style.opacity = '1'; }).catch(end); });
    });
    v.style.opacity = '0'; skip.remove(); await wait(550); v.pause(); v.removeAttribute('src'); v.load(); v.remove();
    if (mb && ctx) mb.gain.setTargetAtTime(Sound.musicVol, ctx.currentTime, 0.4);
  } else { Sound.sfx2 && Sound.sfx2('hitBig', 0.4); await wait(250); }
  return () => { cv.style.filter = ''; ov.style.opacity = '0'; setTimeout(() => { ov.remove(); cv.style.transition = ''; }, 950); };
}
