// Everything heard is made here. A score that changes with the sphere, and the sounds of things.
// One idea runs through all of it: four notes, A D F E. They arrive incomplete, tighten, blur, break, and come back.
import { O } from './story.js';
let ctx, master, dry, wet, noise, sc = null, drops;
const hz = m => 440 * 2 ** ((m - 69) / 12);

/* ---------- instruments, rendered once into short recordings ---------- */
function record(c, m, kind) {
  const sr = c.sampleRate, len = sr * (kind === 'box' ? 3 : 6) | 0, b = c.createBuffer(1, len, sr), d = b.getChannelData(0), f = hz(m), parts = kind === 'box' ? [[1, 1, 1.5], [2.76, .35, .5], [5.4, .22, .22], [8.9, .08, .1]] : Array.from({ length: 9 }, (_, i) => { const n = i + 1; return [n * Math.sqrt(1 + .00035 * n * n), .9 / n ** 1.55 * (n === 7 ? .3 : 1), 3.1 / (1 + (n - 1) * .62) * (60 / m)]; });
  for (const [n, a, t] of parts) for (const det of kind === 'box' ? [1] : [.99955, 1.00055]) { const w = 2 * Math.PI * f * n * det / sr; if (w > 2.6) continue; const k = 2 * Math.cos(w), dec = Math.exp(-1 / (sr * t)); let y1 = Math.sin(-w), y2 = Math.sin(-2 * w), env = a * (kind === 'box' ? 1 : .5); for (let i = 0; i < len; i++) { const y = k * y1 - y2; y2 = y1; y1 = y; d[i] += y * env; env *= dec; } }
  const at = sr * (kind === 'box' ? .001 : .006); for (let i = 0; i < at; i++) d[i] *= i / at; if (kind !== 'box') { let lp = 0; for (let i = 0; i < sr * .05; i++) { lp += ((Math.random() * 2 - 1) - lp) * .12; d[i] += lp * .35 * Math.exp(-i / (sr * .011)); } } const end = sr * .4 | 0; for (let i = 0; i < end; i++) d[len - 1 - i] *= i / end;
  let p = 0; for (let i = 0; i < len; i++) p = Math.max(p, Math.abs(d[i])); for (let i = 0; i < len; i++) d[i] /= p; return b;
}
const REG = [38, 50, 62, 74, 86];

/* ---------- the score ---------- */
/*  chords (four voices per bar), pad level, pad brightness, eighth-note length */
const PART = [
  { ch: [[38, 57, 62, 69], [38, 57, 65, 72]], pad: .5, cut: 620, e: .58 },
  { ch: [[38, 57, 64, 69], [41, 57, 60, 69]], pad: .42, cut: 520, e: .58 },
  { ch: [[38, 56, 62, 65], [39, 55, 63, 68]], pad: .55, cut: 900, e: .17 },
  { ch: [[46, 53, 62, 69], [41, 57, 60, 67], [43, 58, 62, 65], [45, 57, 61, 64]], pad: .38, cut: 760, e: .36 },
  { ch: [[26, 38, 39, 50]], pad: .8, cut: 300, e: .3 },
  { ch: [[38, 50, 57, 62]], pad: .12, cut: 380, e: .8 },
  { ch: [[46, 53, 62, 65], [41, 57, 60, 65], [36, 55, 64, 67], [38, 57, 62, 65]], pad: .62, cut: 900, e: .5 },
  { ch: [[41, 57, 65, 72], [36, 55, 64, 72], [38, 57, 65, 69], [46, 58, 65, 74]], pad: .8, cut: 1500, e: .3 },
  { ch: [[38, 57, 65, 69], [46, 58, 62, 65], [41, 57, 60, 69], [36, 55, 64, 67]], pad: .7, cut: 1000, e: .5 },
  { ch: [[46, 57, 62, 69], [41, 57, 64, 69], [43, 58, 62, 67], [45, 55, 62, 64]], pad: .66, cut: 880, e: .46 },   // love
  { ch: [[50, 57, 64, 76]], pad: .2, cut: 700, e: .9 },                                                          // numbness
  { ch: [[38, 53, 57, 60], [38, 53, 56, 60], [34, 53, 58, 62], [33, 52, 55, 61]], pad: .3, cut: 520, e: .5 },    // shame
  { ch: [[45, 57, 64, 69], [41, 57, 60, 69], [38, 57, 65, 69], [43, 58, 62, 69]], pad: .34, cut: 640, e: .54 }]; // hope
const WHICH = [0, 1, 2, 3, 9, 11, 4, 5, 10, 12, 6, 7, 8];
function build(c, out, send) {
  const z = {}, piano = REG.map(m => record(c, m, 'piano')), box = [74, 86].map(m => record(c, m, 'box')), bus = c.createGain(), pads = c.createGain(), lp = c.createBiquadFilter(), str = c.createGain(), slp = c.createBiquadFilter(), low = c.createGain(), shp = c.createWaveShaper(), llp = c.createBiquadFilter();
  bus.gain.value = 1.4; bus.connect(out); const bw = c.createGain(); bw.gain.value = .55; bus.connect(bw).connect(send); lp.type = slp.type = llp.type = 'lowpass'; lp.Q.value = .4; lp.frequency.value = 500; pads.gain.value = 0; pads.connect(lp).connect(bus); str.gain.value = 0; slp.frequency.value = 1700; str.connect(slp).connect(bus);
  const curve = new Float32Array(257); for (let i = 0; i < 257; i++) curve[i] = Math.tanh((i - 128) / 128 * 3.2); shp.curve = curve; low.gain.value = 0; llp.frequency.value = 180; low.connect(shp).connect(llp).connect(bus);
  const osc = (type, f, det, g, to) => { const o = c.createOscillator(), v = c.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det; v.gain.value = g; o.connect(v).connect(to); o.start(); return o; };
  const V4 = [0, 1, 2, 3].map(i => [osc('sawtooth', 110, -6 - i, .045, pads), osc('sawtooth', 110, 7 + i, .045, pads), osc('sine', 110, 0, .1, pads)]), S3 = [0, 1, 2].map(i => [osc('sawtooth', 220, -4, .035, str), osc('sawtooth', 220, 5, .035, str)]); const lfo = c.createOscillator(), ld = c.createGain(); lfo.frequency.value = 4.7; ld.gain.value = 5; lfo.connect(ld); S3.flat().forEach(o => ld.connect(o.detune)); lfo.start(); const D = [osc('sawtooth', 36.7, 0, .5, low), osc('sawtooth', 38.9, 0, .32, low), osc('sine', 36.7, 0, .5, low)];
  const hit = (bufs, regs, m, v, t, { pan = 0, det = 0, dark = 1, long = 1 } = {}) => { if (v < .01) return; let k = 0; regs.forEach((x, i) => { if (Math.abs(x - m) < Math.abs(regs[k] - m)) k = i; }); const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(), p = c.createStereoPanner(); s.buffer = bufs[k]; s.playbackRate.value = 2 ** ((m - regs[k]) / 12); s.detune.value = det; f.type = 'lowpass'; f.frequency.value = (500 + v * 5200) * dark; g.gain.setValueAtTime(v * v * .9 + v * .1, t); if (long < 1) g.gain.setTargetAtTime(0, t + .05, .09 * long); p.pan.value = pan; s.connect(f).connect(g).connect(p).connect(bus); s.start(t); };
  const P = (m, v, t, o) => hit(piano, REG, m, v, t, o), B = (m, v, t, o) => hit(box, [74, 86], m, v, t, o);
  const thump = (t, v, f = 52) => { const o = c.createOscillator(), g = c.createGain(); o.frequency.setValueAtTime(f * 1.9, t); o.frequency.exponentialRampToValueAtTime(f * .7, t + .13); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .006); g.gain.exponentialRampToValueAtTime(.0008, t + .42); o.connect(g).connect(bus); o.start(t); o.stop(t + .45); };
  let next = 0, n = 0, bar = 0, was = -1, mute = 0, seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647, joined = new Set();
  z.join = k => { joined.add(k); const t = c.currentTime + .03; [[69, 74, 77, 76][k % 4], [62, 65, 69, 72][k % 4]].forEach((m, i) => (k === 1 ? B : P)(m + (k === 1 ? 12 : 0), .4, t + i * .16, { pan: (k - 2) * .3 })); };
  z.broke = () => { const t = c.currentTime; mute = t + 4.2; thump(t, .6, 58); thump(t + .02, .5, 38); [pads, str, low].forEach(g => { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .12); }); };
  z.reset = () => { joined.clear(); };
  z.run = (s, w, now) => {
    const at = Math.max(0, Math.min(12, Math.round(s))), k = WHICH[at], q = PART[k], a = Math.max(0, 1 - Math.max(0, Math.abs(s - at) - .28) * 3), set = (g, v, tc = 1.1) => g.setTargetAtTime(v, now, tc), quiet = now < mute;
    if (k !== was) { if (k !== 8) joined.clear(); was = k; n = 0; bar = 0; next = Math.max(next, now + (k === 5 ? 1.6 : .35)); }
    if (!quiet) { const tense = k === 2 ? 1 - w.ease : 0; set(pads.gain, q.pad * (.35 + .65 * a) * (k === 1 ? .8 + w.near * .6 : 1) * (k === 5 ? 1 + w.lift * 3.5 : 1) * .5); set(lp.frequency, q.cut * (1 + tense * .9 + (k === 4 ? w.press * 5 : 0) + (k === 6 ? w.mend * .9 : 0) + (k === 12 ? w.hope * 1.2 : 0)), .7);
      set(str.gain, (k === 1 ? w.near * .5 : k === 4 ? w.press * .9 : k === 5 ? w.lift * .45 : k === 6 ? .35 + w.mend * .5 : k === 7 ? .75 : k === 8 ? .3 + joined.size * .1 : k === 9 ? .25 + w.close * .7 : k === 10 ? w.thaw * .4 : k === 11 ? .5 * (1 - w.cover * .75) : k === 12 ? .08 + w.hope * .8 : 0) * .62 * a, k === 4 ? .25 : 1.4); set(low.gain, k === 4 ? (.045 + w.press * .12) * a : 0, k === 4 ? .3 : .6); set(llp.frequency, k === 4 ? 420 + w.press * 1300 : 300, .3); D.forEach((o, i) => set(o.detune, k === 4 ? w.press * [80, 260, 40][i] : 0, .3)); }
    while (next < now + .22) {
      const t = Math.max(next, now + .01), step = n % 16, e = q.e * (k === 2 ? 1 + w.ease * 1.5 : k === 4 ? 1 - w.press * .42 : 1), h = (rnd() - .5) * .02, vv = .85 + rnd() * .3, spare = quiet && k !== 5;
      const beats = k === 3 ? 6 : k === 2 ? 16 : 8; if (n % beats === 0) { const c4 = q.ch[bar++ % q.ch.length]; c4.forEach((m, i) => V4[i].forEach(o => o.frequency.setTargetAtTime(hz(m + (k === 2 && w.ease > .6 && m === 56 ? 1 : 0)), t, k === 4 ? .1 : .55))); const up = k === 4 ? [50, 51, 57] : [c4[1] + 12, c4[2] + 12, c4[3]]; S3.forEach((o, i) => o.forEach(x => x.frequency.setTargetAtTime(hz(up[i] + (k === 4 ? w.press * 12 : 0)), t, k === 4 ? .3 : .5))); }
      if (!spare && a > .05) {
        const o = { dark: 1 }, ch = q.ch[(bar - 1 + q.ch.length) % q.ch.length];
        if (k === 0) { const m = { 0: 69, 4: 74, 8: 77, 12: 76 }[step]; if (m && Math.floor(n / 16) % 2 === 0) P(m, .34 * vv * a, t + h, o); if (step === 0) P(38, .3 * a, t, { dark: .6 }); }
        else if (k === 1) { const m = { 0: 69, 3: 74, 6: 77 }[step]; if (m) P(m, .32 * vv * a, t + h, o); if (step === 10 && w.near > .35) P(76, .4, t, o); if (step === 13 && w.near > .7) P(74, .36, t, o); }
        else if (k === 2) { const line = w.ease > .55 ? [62, 65, 69, 74, 69, 65, 62, 57] : [62, 65, 62, 68, 62, 65, 63, 65], x = line[n % 8]; P(x + (n % 32 > 23 && w.ease < .5 ? 12 : 0), (.24 + (n % 3 === 0 ? .12 : 0)) * vv * a * (1 - w.ease * .25), t, { long: 1.2 + w.ease * 8, pan: Math.sin(n * 1.3) * .5, dark: .8 }); if (n % 4 === 0 && w.ease < .7) thump(t, .10 * a, 60); }
        else if (k === 3) { const tune = [81, 0, 86, 0, 89, 88, 0, 0, 86, 0, 84, 0, 81, 0, 79, 0, 81, 0, 0, 0, 77, 0, 76, 0], x = tune[n % 24], w2 = Math.sin(t * .8) * 16 + (rnd() - .5) * 14; if (x) B(x, .3 * vv * a, t + h * 1.5, { det: w2, pan: .15 }); if (n % 6 === 0) B(ch[1] + 12, .16 * a, t, { det: w2, pan: -.2 }); if (n % 24 === 0) P(ch[0], .2 * a, t, { dark: .5 }); }
        else if (k === 4) { if (n % 4 === 0) thump(t, (.2 + w.press * .16) * a); if (n % 4 === 1) thump(t, (.12 + w.press * .12) * a, 46); if (n % 16 === 8) P(38 + (n % 32 ? 1 : 0), .3 * a, t, { dark: .5 }); }
        else if (k === 5) { const m = { 0: 57, 3: 62, 7: 65, 12: 64 }[step]; if (m && (Math.floor(n / 16) % 2 === 0 || w.lift > .25)) P(m, .36 * vv * a, t + h * 2, { dark: .7 }); if (step === 9 && w.lift > .4) P(69, .3 * w.lift, t, o); }
        else if (k === 6) { const m = { 0: 69, 2: 74, 4: 77, 6: 76, 8: 74, 11: 72, 14: 69 }[step]; if (m) P(m, .36 * vv * a, t + h, o); if (n % 8 === 0) P(ch[0], .34 * a, t, { dark: .7 }); if (n % 8 === 4) P(ch[1], .2 * a, t, { dark: .7 }); }
        else if (k === 7) { const arp = [ch[1], ch[2], ch[3], ch[2] + 12, ch[3] + 12, ch[2] + 12, ch[3], ch[2]]; P(arp[n % 8], (.2 + (n % 8 === 0 ? .1 : 0)) * vv * a, t + h, { pan: Math.sin(n * .7) * .4 }); if (n % 8 === 0) P(ch[0], .4 * a, t, { dark: .8 }); const m = { 0: 81, 8: 86, 16: 89, 24: 88 }[n % 32]; if (m) { P(m, .46 * a, t, o); B(m, .12 * a, t, {}); } }
        else if (k === 9) { const one = { 0: 69, 3: 74, 6: 77 }[n % 24], two = { 8: 81, 11: 77, 14: 76, 18: w.close > .4 ? 74 : 0 }[n % 24]; if (one) P(one, .36 * vv * a, t + h, { pan: -.45 }); if (two) P(two, .33 * vv * a, t + h, { pan: .45 }); if (n % 8 === 0) P(ch[0], .3 * a, t, { dark: .7 }); if (n % 4 === 2) P(ch[1 + (n >> 2) % 3], .17 * a, t + h, { dark: .8 }); if (n % 8 === 0) thump(t, .07 * a, 56); if (n % 8 === 1 + (w.close > .6 ? 0 : 1)) thump(t, .06 * a, 50); }
        else if (k === 10) { if (w.thaw > .35) { const m = { 0: 69, 2: 74, 5: 77, 8: 76 }[step]; if (m) P(m, .34 * w.thaw * a, t + h, o); } else if (step === 0) B(88, .13 * a, t, { dark: .5 }); }
        else if (k === 11) { const m = (w.cover > .5 ? { 0: 69, 4: 74, 8: 77, 12: 76 } : { 0: 69, 1: 68, 6: 65, 7: 64 })[step]; if (m) P(m, (.2 + w.cover * .12) * vv * a, t + h, { dark: .8, pan: w.cover > .5 ? 0 : .1 }); if (n % 16 === 8) P(ch[0], .22 * a, t, { dark: .5 }); if (n % 4 === 0 && w.cover < .5) thump(t, .05 * a, 62); }
        else if (k === 12) { if (step === 0 || step === 8) { B(81, .2 * a, t, { pan: .35 }); } const m = { 2: 69, 5: 74, 8: 77, 11: 76, 14: w.hope > .7 ? 81 : 0 }[step]; if (m && w.hope > .18) P(m, .4 * Math.min(1, w.hope + .2) * vv * a, t + h, o); if (step === 0) P(ch[0], (.14 + w.hope * .2) * a, t, { dark: .6 }); }
        else { const m = { 0: 69, 4: 74, 8: 77, 12: 76 }[step]; if (m) P(m, .36 * vv * a, t + h, o); if (n % 8 === 0) P(ch[0], .32 * a, t, { dark: .7 }); if (joined.has(0) && n % 2) P(ch[2] + 12, .14, t, { long: 1, pan: -.6 }); if (joined.has(1) && step % 4 === 2) B(ch[3] + 12, .17, t, { pan: .5 }); if (joined.has(2) && n % 8 === 0) thump(t, .22, 48); if (joined.has(3) && step === 6) P(81, .24, t, { pan: .3 }); if (joined.has(5) && step === 10) P(74, .26, t, { pan: .6 }); if (joined.has(4) && step === 14) P(57, .28, t, { pan: -.3, dark: .7 }); }
      }
      n++; next = Math.max(next, now) + e;
    }
  };
  return z;
}

/* ---------- the room it plays in ---------- */
function room(c, out) { const len = c.sampleRate * 3.8 | 0, ir = c.createBuffer(2, len, c.sampleRate); for (let k = 0; k < 2; k++) { const d = ir.getChannelData(k); let lp = 0; for (let i = 0; i < len; i++) { const x = i / len; lp += ((Math.random() * 2 - 1) - lp) * (.75 - x * .6); d[i] = lp * (1 - x) ** 2.6 * Math.min(1, i / 900); } } const v = c.createConvolver(); v.buffer = ir; v.connect(out); const g = c.createGain(); g.connect(v); return g; }
export const _test = { build, room };
export function start() {
  if (ctx) { if (ctx.state !== 'running') ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; try { ctx = new AC({ latencyHint: 'playback' }); } catch { return; }
  master = ctx.createGain(); master.gain.value = 0; const lim = ctx.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 14; lim.attack.value = .006; lim.release.value = .3; master.connect(lim).connect(ctx.destination); wet = room(ctx, master); dry = ctx.createGain(); dry.connect(master); const w = ctx.createGain(); w.gain.value = .4; dry.connect(w).connect(wet);
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate); const n = noise.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1; level(); setTimeout(() => { sc = build(ctx, master, wet); }, 60);
}
export const level = quick => { if (ctx) master.gain.setTargetAtTime(O.sound ? O.volume : 0, ctx.currentTime, quick ? .02 : .4); }, hush = () => { if (ctx) master.gain.setTargetAtTime(0, ctx.currentTime, .04); };
export const score = (s, w) => { if (sc && ctx.state === 'running') sc.run(s, w, ctx.currentTime); }, join = k => sc?.join(k), broke = () => sc?.broke(), silence = () => sc?.reset();
export function rain(v) { if (!ctx) return; if (!drops) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), l = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = 'highpass'; f.frequency.value = 900; l.type = 'lowpass'; l.frequency.value = 5200; g.gain.value = 0; s.connect(f).connect(l).connect(g).connect(master); s.start(); drops = g; } drops.gain.setTargetAtTime(v * .05, ctx.currentTime, .6); }
const live = () => ctx && ctx.state === 'running';
export function tone(p, f, dur = 2, vol = .15, type = 'sine') { if (!live()) return; const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur); o.connect(g).connect(dry); o.start(); o.stop(t + dur + .1); }
export function grit(p, f = 400, dur = .8, vol = .5, q = .8) { if (!live()) return; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; s.buffer = noise; s.loop = true; b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f, t); b.frequency.exponentialRampToValueAtTime(Math.max(30, f * .3), t + dur); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur); s.connect(b).connect(g).connect(dry); s.start(t, Math.random()); s.stop(t + dur); }
