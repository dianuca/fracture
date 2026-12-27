import * as THREE from 'three';
import * as K from './core.js';
import { S, O, T, save, load, reset } from './story.js';
import * as A from './audio.js';
import { damp } from './geo.js';
import build from './stage.js';
const $ = id => document.getElementById(id), { FX, U } = K, touch = matchMedia('(pointer:coarse)').matches, clamp = THREE.MathUtils.clamp;
let W, s = 0, goal = 0, stop = -1, paused = false, ready = false, last = 0, holding = false, holdT = null, ptr = [0, 0], drag = [0, 0], down = null, idle = 0, ended = null, way = 0, rest = 0, alive = 0, rolled = 0, begun = 0, came = 0, vel = 0, beat = 1 / 60, hk = '';

/* Letters settle left to right */
const MARKS = 'aeinorstuvc/\\|–';
function set(el, text, ms = 800) { cancelAnimationFrame(el.r); if (O.motion || !text) { el.textContent = text; return; } el.setAttribute('aria-label', text); const t0 = performance.now(), f = n => { const k = (n - t0) / ms, on = Math.floor(k * (text.length + 5)) - 5; el.textContent = [...text].map((c, i) => c === ' ' || i <= on ? c : i <= on + 5 ? MARKS[(i * 5 + (n / 50 | 0)) % MARKS.length] : '\u2007').join(''); if (k < 1) el.r = requestAnimationFrame(f); else el.textContent = text; }; f(t0); }
function arrive(k) {
  stop = k; document.body.classList.toggle('title', k === 0); const on = k > 0 && k < 12; $('copy').classList.toggle('off', !on); if (on) { set($('name'), T.names[k - 1]); set($('line'), T.lines[k], 1100); set($('act'), T.acts[k], 1100); }
  $('intro').classList.toggle('off', k > 0); [...$('rail').children].forEach((b, i) => b.setAttribute('aria-current', i === k)); 
  if (k === 12) finish(); else { $('end').classList.remove('on'); $('end').inert = true; ended = null; }
}
function finish() { const kind = W.kind() || 'near'; if (ended === kind) return; ended = kind; $('end').inert = false; $('end').classList.add('on'); set($('e3'), T.acts[12]); set($('e1'), T.ends[kind][0], 1400); setTimeout(() => set($('e2'), T.ends[kind][1], 1400), 1300); }
const go = k => { way = 0; goal = rest = clamp(k, 0, 12); idle = 0; wake(); }, wake = () => { A.start(); if (!paused) A.level(); };

/* Scrolling is the only way forward */
addEventListener('wheel', e => {
  if (paused || !ready) return; wake(); const n = performance.now(), raw = e.deltaY * (e.deltaMode === 1 ? 34 : e.deltaMode === 2 ? 600 : 1), click = Math.abs(raw) >= 90 && n - rolled > 60; if (n - rolled > 160) begun = n; rolled = n; if (!raw) return; way = Math.sign(raw); idle = 0;
  if (begun < came && n - came < 600 && !click) return;                             // the tail of a push that has already arrived
  goal = clamp(goal + (click ? way * .42 : clamp(raw, -70, 70) / 620), Math.max(0, rest - 1), Math.min(12, rest + 1));
}, { passive: true });
addEventListener('keydown', e => { if (paused || !ready || e.target.closest?.('dialog')) return; const d = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[e.code]; if (d) { e.preventDefault(); go(Math.round(goal) + d); } else if (e.code === 'Space' && document.activeElement?.tagName !== 'BUTTON') { e.preventDefault(); if (!e.repeat) { wake(); holding = true; } } else if (e.code === 'Escape') { e.preventDefault(); open(true); } else if (e.code === 'KeyM') { O.sound = !O.sound; A.level(true); save(); } });
addEventListener('keyup', e => { if (e.code === 'Space') holding = false; }); addEventListener('blur', () => holding = false);
const ndc = e => [e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2], c = $('c');
addEventListener('pointermove', e => { const n = ndc(e); if (down && down.id === e.pointerId) { const dx = e.clientX - down.x, dy = e.clientY - down.y; down.x = e.clientX; down.y = e.clientY; down.far += Math.abs(dx) + Math.abs(dy); if (down.touch && !holding && !down.side) { if (Math.abs(e.clientX - down.x0) > 14 && Math.abs(e.clientX - down.x0) > Math.abs(e.clientY - down.y0) * 1.3) down.side = true; else if (Math.abs(e.clientY - down.y0) > 10) { clearTimeout(holdT); down.scroll = true; } } if (down.scroll) { way = -Math.sign(dy) || way; goal = clamp(goal - dy / innerHeight * 1.5, Math.max(0, down.rest - 1), Math.min(12, down.rest + 1)); idle = 0; return; } if (down.far > 26) drag = [drag[0] + dx / innerWidth, drag[1] + dy / innerHeight]; } ptr = n; $('cur').style.translate = `${e.clientX}px ${e.clientY}px`; });
c.addEventListener('pointerdown', e => { if (!ready) return; wake(); try { c.setPointerCapture(e.pointerId); } catch {} ptr = ndc(e); $('cur').style.translate = `${e.clientX}px ${e.clientY}px`; down = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, far: 0, rest, touch: e.pointerType === 'touch' }; clearTimeout(holdT); if (down.touch) holdT = setTimeout(() => { if (down && !down.scroll) holding = true; }, 230); else holding = true; });
const lift = e => { if (!down || down.id !== e.pointerId) return; clearTimeout(holdT); down = null; holding = false; wake(); }; c.addEventListener('pointerup', lift); c.addEventListener('pointercancel', lift); c.addEventListener('contextmenu', e => e.preventDefault());
c.addEventListener('webglcontextlost', e => { e.preventDefault(); paused = true; A.hush(); }); c.addEventListener('webglcontextrestored', () => location.reload());      // phones may take the graphics card back in the background

/* The way out, always one key away */
function open(out) { paused = true; holding = false; A.hush(); $('panel').classList.toggle('out', out); $('o-motion').checked = O.motion; $('o-distort').checked = O.distort; $('o-sound').checked = O.sound; $('o-vol').value = O.volume * 100; $('panel').showModal(); }
$('panel').addEventListener('close', () => { paused = false; last = 0; save(); A.start(); A.level(); }); const shut = () => $('panel').open && $('panel').close();
$('b-leave').onclick = () => open(true); $('b-set').onclick = () => open(false); $('b-back').onclick = shut; $('b-start').onclick = () => go(1); $('b-top').onclick = $('b-again').onclick = () => { shut(); reset(); W.reset(); A.silence(); go(0); };
$('o-motion').onchange = e => O.motion = e.target.checked; $('o-distort').onchange = e => O.distort = e.target.checked; $('o-sound').onchange = e => O.sound = e.target.checked; $('o-vol').oninput = e => O.volume = e.target.value / 100;
document.addEventListener('visibilitychange', () => { if (document.hidden) { A.hush(); holding = false; } else if (!paused && ready) A.level(); });

const Z = new THREE.Vector3(0, 1.1, 0), F = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0); let ink = '';
export function step(dt, show = true) {
  U.time.value += dt * (O.motion ? .3 : 1) * (W.flow ?? 1); idle += dt; const base = Math.round(goal), lean = goal - base, near = clamp(!holding && base === rest && Math.abs(lean) > .05 && Math.sign(lean) === way ? base + way : base, 0, 12);
  if (rest !== base && Math.abs(s - base) < .13 && Math.abs(lean) < .06) { rest = base; came = performance.now(); }
  if (idle > .1) goal += (near - goal) * (1 - Math.exp(-Math.min(2.6, (idle - .1) * 9) * dt));                                                    // a soft pull toward the next scene
  { const w = 2 / (O.motion ? .3 : .52), x = w * dt, q = 1 / (1 + x + .48 * x * x + .235 * x * x * x), d = s - goal, tv = (vel + w * d) * dt; vel = (vel - w * tv) * q; s = goal + (d + tv) * q; }      // a damped spring: speed never jumps
  if (Math.abs(s - goal) < .0003 && Math.abs(vel) < .002) { s = goal; vel = 0; } const k = Math.round(s); if (k !== stop && Math.abs(s - k) < .36) arrive(k); else if (Math.abs(s - stop) > .42 && stop > 0 && stop < 12) $('copy').classList.add('off');
  W.update(dt, s, ptr, holding, drag); drag = [drag[0] * Math.exp(-7 * dt), drag[1] * Math.exp(-7 * dt)]; FX.fade = Math.max(0, FX.fade - dt * .55);
  if (W.ink !== ink) { const d = document.documentElement.style; d.setProperty('--ink', ink = W.ink); d.setProperty('--halo', parseInt(ink.slice(1, 3), 16) > 128 ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.85)'); } { const h = W.hold.toFixed(2); if (h !== hk) $('cur').style.setProperty('--k', hk = h); const on = holding || W.hold > .02; if (on !== $('cur').lit) $('cur').classList.toggle('on', $('cur').lit = on); }
  A.score(s, W);
  A.rain(paused ? 0 : W.rain || 0); if (show) K.render(W);
}
/* Even steps, even when the clock of the browser is not */
function frame(n) { requestAnimationFrame(frame); if (paused || document.hidden || window.__still) { last = 0; return; } const ms = last ? n - last : 16; last = n; beat += (Math.min(.05, ms / 1000) - beat) * .22; step(beat); if ((alive += ms) > 3000) K.adapt(ms); }

(async () => {
  load(); if (touch) $('b-start').firstChild.textContent = 'Swipe up'; $('rail').replaceChildren(...['Fracture', ...T.names, 'The others'].map((n, i) => { const b = document.createElement('button'), l = document.createElement('span'); l.textContent = n; b.append(l, document.createElement('i')); b.onclick = () => go(i); return b; }));
  const wait = () => new Promise(r => setTimeout(r, 0)), bar = k => $('load').style.setProperty('--k', k); bar(.1);
  try { K.init(c); } catch (e) { console.error(e); $('note').textContent = T.nogl; $('load').hidden = true; $('b-start').hidden = $('bar').hidden = true; document.body.classList.add('ready'); return; }
  try { await Promise.race([document.fonts.load('600 100px "Host Grotesk"', 'Fracture'), new Promise(r => setTimeout(r, 2500))]); } catch {}
  bar(.25); await wait(); W = build(); bar(.55); await wait();
  W.boom = () => { A.broke(); FX.pulse = O.distort || O.motion ? 0 : .8; A.grit(Z, 700, 1.6, .9, .5); A.grit(Z, 90, 4, 1, .7); A.tone(Z, 38, 5, .6); if (S.burst) setTimeout(() => { way = 1; goal = Math.max(goal, 6.44); idle = -2.6; }, 200); }; W.onmend = () => [294, 440, 587, 880].forEach((f, i) => setTimeout(() => A.tone(Z, f, 6, .14, 'triangle'), i * 220)); W.onsink = i => { if (i % 3 === 0) A.grit(Z, 420, .7, .16, .6); }; W.onsee = (n, k) => { A.join(k); if (n === 1) { set($('e1'), T.others[0], 1200); setTimeout(() => set($('e2'), T.others[1], 1200), 900); } }; W.onwipe = () => A.grit(Z, 2600, .16, .035, 2);
  for (const [i, q] of [1, 1.7, 3, 4, 5, 6, 6.7, 7, 8, 9, 10, 11.2, 12, 0].entries()) { W.update(.016, q, [0, 0], false, [0, 0]); if (i % 3 === 0) { bar(.55 + i * .013); await wait(); } }
  await K.warm(W); bar(.9); await wait(); window.__size = K.measure(W, [4, 3, 12, 1, 5].map(q => () => W.update(.016, q, [0, 0], false, [0, 0]))); bar(.97); await wait();                         // every material and shape, prepared before the first frame
  W.reset(); reset(); FX.fadeCol.set('#b9b7b2'); U.time.value = 0; ready = true; document.body.classList.add('ready'); arrive(0); requestAnimationFrame(frame);
})();
window.fracture = { S, O, K, FX, step, go: k => { s = goal = rest = k; vel = 0; idle = 9; way = 0; }, set hold(v) { holding = v; }, set ptr(v) { ptr = v; }, set drag(v) { drag = v; }, get s() { return s; }, get W() { return W; } };
