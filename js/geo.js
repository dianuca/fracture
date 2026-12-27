// Procedural geometry and textures: convex fracture, chair, picture atlases.
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export { mergeGeometries };
/* A smooth ball whose corners are shared, so the graphics card handles each one once. */
export const orb = (r, d) => { const g = new THREE.IcosahedronGeometry(r, d); g.deleteAttribute('uv'); g.deleteAttribute('normal'); const m = mergeVertices(g, r * 1e-4), p = m.attributes.position, n = new Float32Array(p.count * 3), v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).normalize().toArray(n, i * 3); m.setAttribute('normal', new THREE.BufferAttribute(n, 3)); return m; };
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
export const ease = x => (x = Math.min(1, Math.max(0, x)), x * x * (3 - 2 * x));
export const damp = (a, b, k, dt) => b + (a - b) * Math.exp(-k * dt);

/* A convex solid is a list of faces {v:[Vector3], cap}. */
export function prism(n, r, h, rot = 0) {
  const ring = y => Array.from({ length: n }, (_, i) => { const a = rot + i / n * Math.PI * 2; return V(Math.cos(a) * r, y, Math.sin(a) * r); });
  const b = ring(-h / 2), t = ring(h / 2), f = [{ v: t }, { v: [...b].reverse() }];
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; f.push({ v: [b[i], b[j], t[j], t[i]] }); }
  return f;
}
export function box(w, h, d) {
  const g = new THREE.BoxGeometry(w, h, d).toNonIndexed().attributes.position, f = [];
  for (let i = 0; i < 36; i += 6) { const p = k => V().fromBufferAttribute(g, i + k); f.push({ v: [p(0), p(1), p(4), p(2)] }); }
  return f;
}
export const move = (faces, x, y, z) => faces.map(f => ({ ...f, v: f.v.map(p => p.clone().add(V(x, y, z))) }));
function clip(faces, n, d) {
  const out = [], cap = [], E = 1e-5;
  for (const f of faces) {
    const nv = [];
    f.v.forEach((a, i) => {
      const b = f.v[(i + 1) % f.v.length], da = n.dot(a) - d, db = n.dot(b) - d;
      if (da <= E) nv.push(a);
      if (Math.abs(da) <= E) cap.push(a);
      if ((da < -E && db > E) || (da > E && db < -E)) { const p = a.clone().lerp(b, da / (da - db)); nv.push(p); cap.push(p); }
    });
    if (nv.length > 2) out.push({ v: nv, cap: f.cap });
  }
  const pts = cap.filter((p, i) => !cap.slice(0, i).some(q => q.distanceToSquared(p) < 1e-8));
  if (pts.length > 2) {
    const c = pts.reduce((s, p) => s.add(p), V()).divideScalar(pts.length);
    const u = pts[0].clone().sub(c).normalize(), w = n.clone().cross(u);
    const ang = p => { const q = p.clone().sub(c); return Math.atan2(q.dot(w), q.dot(u)); };
    out.push({ v: pts.sort((a, b) => ang(a) - ang(b)), cap: true });
  }
  return out;
}
/* Voronoi fracture of a convex solid. Seeds gather around `hit` when given. */
export function fracture(faces, count, rand, hit, uvBox) {
  const bb = new THREE.Box3(); faces.forEach(f => f.v.forEach(p => bb.expandByPoint(p)));
  const size = bb.getSize(V()), seeds = [];
  for (let i = 0; i < count; i++) {
    const p = V(rand(), rand(), rand()).multiply(size).add(bb.min);
    if (hit && i % 2) p.lerp(hit, .55);
    seeds.push(p);
  }
  return seeds.map((s, i) => {
    let c = faces;
    seeds.forEach((o, j) => { if (i !== j && c.length) { const n = o.clone().sub(s).normalize(); c = clip(c, n, n.dot(s.clone().lerp(o, .5))); } });
    return c.length > 3 ? solid(c, uvBox) : null;
  }).filter(Boolean);
}
/* Faces to a flat-shaded geometry centred on its centroid. Group 1 holds the broken inner faces. */
export function solid(faces, uvBox) {
  const c = V(); let k = 0; faces.forEach(f => f.v.forEach(p => { c.add(p); k++; })); c.divideScalar(k);
  const pos = [], nor = [], uv = [], g = new THREE.BufferGeometry(); let start = 0;
  for (const cap of [false, true]) {
    for (const f of faces) if (!!f.cap === cap) {
      const n = V(); for (let i = 1; i < f.v.length - 1; i++) n.add(f.v[i].clone().sub(f.v[0]).cross(f.v[i + 1].clone().sub(f.v[0]))); n.normalize();
      for (let i = 1; i < f.v.length - 1; i++) for (const p of [f.v[0], f.v[i], f.v[i + 1]]) {
        pos.push(p.x - c.x, p.y - c.y, p.z - c.z); nor.push(n.x, n.y, n.z);
        uv.push(uvBox ? p.x / uvBox[0] + .5 : p.x + p.z, uvBox ? p.y / uvBox[1] + .5 : p.y);
      }
    }
    const end = pos.length / 3; g.addGroup(start, end - start, cap ? 1 : 0); start = end;
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return { geo: g, center: c };
}
