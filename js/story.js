// Words, settings, and the few things a visitor can do that change how it ends.
const hand = matchMedia('(pointer:coarse)').matches ? 'Drag' : 'Move';
export const T = {
  names: ['Isolation', 'Anxiety', 'Memory', 'Love', 'Shame', 'Anger', 'Grief', 'Numbness', 'Hope', 'Acceptance', 'Rebirth'],
  lines: ['', 'It moves closer. Everyone else moves away.', 'The harder it pulls, the tighter it gets.', 'Still in there somewhere, behind the glass.', 'For a while, there were two.', 'Every face turns. It makes itself smaller.', 'It takes the shape of whatever comes near.', 'What is left when the noise stops.', 'Nothing hurts. Nothing moves.', 'So small you could miss it.', 'Not as it was. Holding all the same.', 'It grows from where it broke.'],
  acts: ['', hand + ' to lead it. Hold to wait for them.', 'Hold until it loosens.', 'Wipe the glass. Shake it.', 'Hold to bring them close.', 'Hold to look away.', 'Hold to let the pressure build.', 'Hold to lift it out, piece by piece.', 'Hold to let time back in.', 'Hold, and it comes closer.', 'Hold to bring it together. Drag to turn it.', hand + ' through the blossom.', matchMedia('(pointer:coarse)').matches ? 'Touch one to look inside.' : 'Look inside the others.'],
  others: ['Everyone here', 'is carrying something.'],
  ends: {
    near: ['They came back', 'when you stopped reaching.'],
    open: ['It passed through you', 'and kept going.'],
    scar: ['You can still see', 'every place it broke.'] },
  nogl: 'This piece needs WebGL 2, and this browser could not start it. Try a current browser with hardware acceleration on.'
};
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches, KEY = 'fracture-2';
export const O = { motion: calm, distort: calm, sound: true, volume: .7 };
export const S = { waited: 0, eased: 0, wiped: 0, burst: false, mended: 0, lifted: 0, loved: 0, thawed: 0, spared: 0, hoped: 0, seen: 0 };
export const reset = () => Object.assign(S, { waited: 0, eased: 0, wiped: 0, burst: false, mended: 0, lifted: 0, loved: 0, thawed: 0, spared: 0, hoped: 0, seen: 0 });
export const save = () => { try { localStorage.setItem(KEY, JSON.stringify(O)); } catch {} };
export const load = () => { try { Object.assign(O, JSON.parse(localStorage.getItem(KEY)) || {}); } catch {} };
/* Weighs what was done to the sphere. It says nothing about the visitor. */
export function ending() { const w = { near: S.waited + S.mended * .3 + S.lifted * .3 + S.loved * .5 + S.spared * .5, open: S.eased * .9 + S.wiped * .3 + S.thawed * .6 + S.hoped * .4, scar: (S.burst ? 1.1 : 0) + (S.mended < .3 ? .5 : 0) }; return Object.keys(w).sort((a, b) => w[b] - w[a])[0]; }
