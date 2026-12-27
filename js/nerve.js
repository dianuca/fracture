// The one body all six rooms share: nerve cells, and the signals that run along them.
import * as THREE from 'three';
import { V, rng, mergeGeometries } from './geo.js';
import { patch, U, NOISE } from './core.js';
/* A tapering tube through points. aD: how far from the cell body. aR: radius, so it can grow from nothing. */
function tube(pts, r0, r1, d0, d1, sides = 7) {
  const n = pts.length, P = [], N = [], D = [], RR = [], ix = []; let u = null;
  for (let i = 0; i < n; i++) {
    const t = pts[Math.min(n - 1, i + 1)].clone().sub(pts[Math.max(0, i - 1)]).normalize(); if (!u) u = V(t.y, t.z, -t.x); u.addScaledVector(t, -u.dot(t)).normalize(); const w = V().crossVectors(t, u), k = i / (n - 1), r = r0 + (r1 - r0) * k;
    for (let s = 0; s <= sides; s++) { const a = s / sides * Math.PI * 2, q = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a)); P.push(pts[i].x + q.x * r, pts[i].y + q.y * r, pts[i].z + q.z * r); N.push(q.x, q.y, q.z); D.push(d0 + (d1 - d0) * k); RR.push(r); }
    if (i) for (let s = 0; s < sides; s++) { const a = (i - 1) * (sides + 1) + s, b = a + sides + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return pack(P, N, D, RR, ix);
}
function pack(P, N, D, RR, ix) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1)); g.setAttribute('aR', new THREE.Float32BufferAttribute(RR, 1)); g.setIndex(ix); return g; }
function blob(c, r, d, seed, det = 3) { const g = new THREE.SphereGeometry(r, 8 * det, 6 * det), p = g.attributes.position, n = p.count, R = []; for (let i = 0; i < n; i++) { const v = V().fromBufferAttribute(p, i), q = v.clone().normalize(), k = 1 + .22 * Math.sin(q.x * 4 + seed) * Math.sin(q.y * 5 + seed * 2) + .1 * Math.sin(q.z * 9 + seed); v.multiplyScalar(k).add(c); p.setXYZ(i, v.x, v.y, v.z); R.push(r); } g.computeVertexNormals(); g.deleteAttribute('uv'); g.setAttribute('aD', new THREE.Float32BufferAttribute(new Float32Array(n).fill(d), 1)); g.setAttribute('aR', new THREE.Float32BufferAttribute(R, 1)); return g; }
/* arms spread in all directions; with `up`, one trunk rises and branches like a tree. */
export function neuron({ seed = 1, arms = 7, len = 2.2, depth = 3, soma = .3, up = false, wild = .55, thin = .3, spread = .8 } = {}) {
  const r = rng(seed), parts = [], tips = [], total = len * (1 + .74 + .55 + .4 + .3) * .82;
  const grow = (p, dir, l, rad, k, d) => {
    const pts = [p.clone()], q = p.clone(), v = dir.clone(); for (let i = 0; i < 8; i++) { v.add(V(r() - .5, r() - .5 + (up ? .06 : 0), r() - .5).multiplyScalar(wild * .55)).normalize(); q.addScaledVector(v, l / 8); pts.push(q.clone()); }
    const e = d + l / total; parts.push(tube(pts, rad, rad * .52, d, e, k > 1 ? 8 : 5));
    if (k <= 1) { tips.push([q.clone(), v.clone(), e]); parts.push(blob(q, rad * 1.5, e, k, 1)); } if (!k) return;
    const n = 2 + (r() < .35 ? 1 : 0), o = r() * 6; for (let i = 0; i < n; i++) { const a = o + i / n * 6.283, s = V(Math.cos(a), Math.sin(a), Math.sin(a * 2 + o) * .6).cross(v).normalize(); grow(q, v.clone().addScaledVector(s, spread * (.6 + r() * .6)).normalize(), l * (.66 + r() * .2), rad * .58, k - 1, e); }
  };
  if (up) grow(V(0, -.1, 0), V(0, 1, 0), len, soma, depth, 0);
  else { parts.push(blob(V(), soma, 0, seed, 4)); for (let i = 0; i < arms; i++) { const y = 1 - (i + .5) / arms * 2, a = i * 2.4 + r(), h = Math.sqrt(1 - y * y), d = V(Math.cos(a) * h, y, Math.sin(a) * h); grow(d.clone().multiplyScalar(soma * .7), d, len * (.7 + r() * .6), soma * thin, depth, 0); } }
  return { geo: mergeGeometries(parts), tips };
}
/* Wet, translucent tissue: light gathers at the rim, signals run outward. */
export function nerveMat({ color = '#c9b8b0', rim = '#ffd9c2', pulse = '#ffb46b', speed = .35, fire = 1, grow = 1, birth = false, rough = .38 } = {}) {
  const uni = { uK: { value: grow }, uFire: { value: fire }, uSp: { value: 0 }, uRim: { value: new THREE.Color(rim) }, uPu: { value: new THREE.Color(pulse) } };
  const m = patch(new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 }), { uni, bump: [6, .05], local: true, head: `attribute float aD,aR;${birth ? 'attribute float aB;' : ''}uniform float uK;varying float vD,vP;`,
    vert: `vD=aD;float g_=${birth ? 'clamp((uTime-aB)/7.,0.,1.)' : 'uK'};
#ifdef USE_INSTANCING
vP=fract(dot(instanceMatrix[3].xyz,vec3(.37,.61,.83)));
#else
vP=0.;
#endif
transformed-=normal*aR*(1.-smoothstep(aD-.02,aD+.1,g_*1.12));transformed+=normal*aR*.18*sin(aD*22.-uTime*1.7+vP*6.);`,
    fhead: 'varying float vD,vP;uniform float uFire,uSp;uniform vec3 uRim,uPu;', late: 'float fr_=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.4);float ph_=fract(vD*1.15-uSp+vP);float pl_=smoothstep(0.,.05,ph_)*smoothstep(.2,.05,ph_);totalEmissiveRadiance+=uRim*fr_*.42+uPu*pl_*uFire*(1.1+fr_*2.);' });
  m.run = (dt, s) => { uni.uSp.value += dt * (s ?? speed); }; m.uni = uni; return m;
}
export function colony(world, geo, mat, list) { const im = new THREE.InstancedMesh(geo, mat, list.length), M = new THREE.Matrix4(); im.frustumCulled = false; list.forEach(([p, s, q], i) => { M.compose(p, q || new THREE.Quaternion(), V(s, s, s)); im.setMatrixAt(i, M); }); world.scene.add(im); return im; }
