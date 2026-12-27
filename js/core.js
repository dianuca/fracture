// Renderer, portals and mirrors (render to texture), visitor movement under any gravity.
import * as THREE from 'three';
import { ease } from './geo.js';
import { O } from './story.js';

export const U = { time: { value: 0 } };            // shared clock for every shader
export const FX = { bend: 0, fade: 1, fadeCol: new THREE.Color('#f4f3f0'), vig: .25, bloom: .5, pulse: 0, heat: 0, focus: 8, blur: 1, ao: 1, fov: 30 };
let R, main, bloomA, bloomB, bloomC, bloomD, aoT, rayT, dofA, dofB, post, blur, aoM, rayM, W = 1, H = 1, scale = 1;
export const cam = new THREE.PerspectiveCamera(30, 1, .3, 260);

/* ---------- materials ---------- */
/* Smooth noise kept in a 32-cube texture. The graphics card blends it for free. */
const NT = (() => { const n = 32 ** 3, d = new Uint16Array(n); let q = 12345; for (let i = 0; i < n; i++) { q = Math.imul(q ^ q >>> 15, 1 | q); q ^= q + Math.imul(q ^ q >>> 7, 61 | q); d[i] = THREE.DataUtils.toHalfFloat(((q ^ q >>> 14) >>> 0) / 4294967296); q = (q + 0x6D2B79F5) | 0; } const t = new THREE.Data3DTexture(d, 32, 32, 32); t.format = THREE.RedFormat; t.type = THREE.HalfFloatType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
export const uN = { value: NT };
export const NOISE = `uniform highp sampler3D uNz;
float h1(vec3 p){p=fract(p*.3183+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float ns(vec3 x){vec3 i=floor(x),f=x-i;f=f*f*(3.-2.*f);return texture(uNz,(i+f+.5)/32.).r;}`;
let pid = 0;
/* Adds displacement or surface code to a built-in material and keeps its lighting and fog. */
export function patch(m, { head = '', vert = '', fhead = '', frag = '', uni = {}, bump = null, local = false, late = '', post: fin = '' }) {
  const key = 'p' + pid++;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uTime: U.time, uNz: uN }, uni);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform float uTime;varying vec3 vW,vO;\n${NOISE}\n${head}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n{${vert}\nvec4 q_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq_=instanceMatrix*q_;\n#endif\nvW=(modelMatrix*q_).xyz;vO=${local ? 'position' : 'vW'};}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nuniform float uTime;varying vec3 vW,vO;\n${NOISE}\nfloat hgt(vec3 p){return ns(p)*.6+ns(p*2.7+3.)*.28+ns(p*7.3+9.)*.12;}\n${fhead}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${frag}`);
    if (bump) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat hg_=hgt(vO*${bump[0].toFixed(3)});roughnessFactor=clamp(roughnessFactor*(.62+.8*hg_),.04,1.);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n{float e_=.07;vec3 b_=vO*${bump[0].toFixed(3)};vec3 g_=(vec3(hgt(b_+vec3(e_,0.,0.)),hgt(b_+vec3(0.,e_,0.)),hgt(b_+vec3(0.,0.,e_)))-hg_)/e_;g_=(viewMatrix*vec4(g_,0.)).xyz;float fd_=exp(-length(vViewPosition)*.06);normal=normalize(normal-${bump[1].toFixed(3)}*fd_*(g_-dot(g_,normal)*normal));}`);
    if (fin) s.fragmentShader = s.fragmentShader.replace('#include <transmission_fragment>', `#include <transmission_fragment>\n${fin}`);
    if (late) s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${late}`);
  };
  m.customProgramCacheKey = () => key; return m;
}
export const PX = { value: 600 };
/* The floor reflects. The scene is drawn once more from below, and the floor material reads it back. */
export const MIR = { uRef: { value: null }, uRes: { value: new THREE.Vector2(1, 1) } };
const mc = new THREE.PerspectiveCamera(), FLIP = new THREE.Matrix4().makeScale(-1, 1, 1), UPSIDE = new THREE.Matrix4().makeScale(1, -1, 1); mc.matrixAutoUpdate = mc.matrixWorldAutoUpdate = false; let mir = null, fresh = false; const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
function mirror(world) {
  mir ||= new THREE.WebGLRenderTarget(Math.max(2, W * .5 | 0), Math.max(2, H * .5 | 0), { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  mc.matrixWorld.copy(UPSIDE).multiply(cam.matrixWorld).multiply(FLIP); mc.matrixWorldInverse.copy(mc.matrixWorld).invert(); const e = mc.projectionMatrix.copy(cam.projectionMatrix).elements, p = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0).applyMatrix4(mc.matrixWorldInverse), k = new THREE.Vector4(p.normal.x, p.normal.y, p.normal.z, p.constant), q = new THREE.Vector4((Math.sign(k.x) + e[8]) / e[0], (Math.sign(k.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); k.multiplyScalar(2 / k.dot(q)); e[2] = k.x; e[6] = k.y; e[10] = k.z + 1 - .001; e[14] = k.w; mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
  const was = world.unseen.map(o => o.visible); world.unseen.forEach(o => o.visible = false); MIR.uRef.value = blank; draw(world, mc, mir); fresh = true; world.unseen.forEach((o, i) => o.visible = was[i]); MIR.uRef.value = mir.texture; MIR.uRes.value.set(W, H);
}
export function draw(world, c, target) { PX.value = target.height; R.shadowMap.needsUpdate = !fresh; fresh = false; R.setRenderTarget(target); R.render(world.scene, c); }

/* ---------- output ---------- */
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), qs = new THREE.Scene(), qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; qs.add(quad);
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export function init(el) {
  R = new THREE.WebGLRenderer({ canvas: el, antialias: false, powerPreference: 'high-performance' });
  R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false;
  blur = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, d: { value: new THREE.Vector2() }, k: { value: 0 } }, vertexShader: VS,
    fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 d;uniform float k;void main(){vec3 c=vec3(0.);float w=0.;for(float i=-6.;i<=6.;i++){float g=exp(-i*i/14.);vec3 s=min(texture2D(t,u+d*i).rgb,vec3(6.));if(k>.5)s*=smoothstep(.75,1.5,max(s.r,max(s.g,s.b)));c+=s*g;w+=g;}gl_FragColor=vec4(c/w,1.);}` });
  aoM = new THREE.ShaderMaterial({ depthTest: false, uniforms: { d: { value: null }, pr: { value: new THREE.Vector4() }, rad: { value: .7 } }, vertexShader: VS,
    fragmentShader: `varying vec2 u;uniform sampler2D d;uniform vec4 pr;uniform float rad;float vz(vec2 q){float z=texture2D(d,q).x;return pr.z*pr.w/((pr.w-pr.z)*z-pr.w);}vec3 ps(vec2 q){float z=vz(q);return vec3((q*2.-1.)*-z/pr.xy,z);}
    void main(){vec3 p=ps(u),n=normalize(cross(dFdx(p),dFdy(p)));float o=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));if(p.z<-45.){gl_FragColor=vec4(1.);return;}
    for(float i=0.;i<14.;i++){float a=(i+j)*2.39996,r=sqrt((i+.5)/14.);vec2 q=u+vec2(cos(a),sin(a))*r*rad*pr.xy*.5/max(-p.z,.4);vec3 v=ps(clamp(q,0.,1.))-p;float l=length(v)+1e-4;o+=max(0.,(dot(n,v)-.0035*-p.z)/l-.14-.012*-p.z)*smoothstep(rad*2.2,rad*.4,l);}
    float ao=1.-min(1.,o/14.*2.1);gl_FragColor=vec4(mix(ao,1.,smoothstep(22.,45.,-p.z)));}` });
  rayM = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: { value: null }, s: { value: new THREE.Vector2() } }, vertexShader: VS, fragmentShader: `varying vec2 u;uniform sampler2D t;uniform vec2 s;void main(){vec2 d=(s-u)/26.;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));vec2 q=u+d*j;vec3 c=vec3(0.);float w=1.;for(int i=0;i<24;i++){if(q.x>0.&&q.x<1.&&q.y>0.&&q.y<1.)c+=texture2D(t,q).rgb*w;w*=.955;q+=d;}gl_FragColor=vec4(c/24.,1.);}` });
  const U1 = v => ({ value: v });
  post = new THREE.ShaderMaterial({ depthTest: false, uniforms: { t: U1(null), dof: U1(null), dep: U1(null), nf: U1(new THREE.Vector4()),  b: U1(null), b2: U1(null), ao: U1(null), as: U1(1), ry: U1(null), px: U1(new THREE.Vector2()), time: U.time, bend: U1(0), vig: U1(.3), bl: U1(.5), rs: U1(0), fade: U1(1), fc: U1(new THREE.Color()), pu: U1(0), asp: U1(1), heat: U1(0) }, vertexShader: VS,
    fragmentShader: `varying vec2 u;uniform sampler2D t,dof,dep,b,b2,ao,ry;uniform vec4 nf;uniform vec2 px;uniform float as,time,bend,vig,bl,rs,fade,asp,pu,heat;uniform vec3 fc;
    void main(){vec2 p=u-.5;float r=dot(p,p);vec2 q=u+p*r*bend*.35+vec2(sin(u.y*9.+time*.9),sin(u.x*7.-time*.7))*bend*.006;
    float R=length(p*vec2(asp,1.)),wv=(1.-pu)*1.5-R;q+=normalize(p+1e-4)*pu*(exp(-wv*wv*30.)*.04-r*.1);
    q=clamp(q,.001,.999);vec3 c=texture2D(t,q).rgb;if(bend+pu>.02){vec2 o=p*(r*bend*.03+r*pu*.03+exp(-wv*wv*30.)*pu*.014);c.r=texture2D(t,q+o).r;c.b=texture2D(t,q-o).b;}
    vec3 s=c;vec2 e1=px*.6;s=(texture2D(t,q+vec2(e1.x,0.)).rgb+texture2D(t,q-vec2(e1.x,0.)).rgb+texture2D(t,q+vec2(0.,e1.y)).rgb+texture2D(t,q-vec2(0.,e1.y)).rgb)*.25;c=max(c+clamp(c-s,-.12,.12)*.45,0.);float zz=texture2D(dep,q).x;zz=nf.x*nf.y/(nf.y-(nf.y-nf.x)*zz);float coc=clamp(abs(zz-nf.z)/nf.z*1.5-.32,0.,1.)*nf.w;c=mix(c,texture2D(dof,q).rgb,coc);
    float a=0.;for(float i=-1.;i<=1.;i+=2.)for(float j=-1.;j<=1.;j+=2.)a+=texture2D(ao,q+vec2(i,j)*px*1.7).r;a=mix(1.,a/4.,as);c*=mix(vec3(a*a*.7+.3*a),vec3(1.),smoothstep(1.,2.2,max(c.r,max(c.g,c.b))));
    c+=texture2D(b,q).rgb*bl+texture2D(b2,q).rgb*bl*.7+texture2D(ry,q).rgb*rs;
    c=mix(c,c*vec3(1.25,.72,.6)+vec3(.12,.0,.0),heat*smoothstep(.02,.5,r));c*=1.-vig*smoothstep(.08,.62,r);float L=dot(c,vec3(.2126,.7152,.0722));c=max(mix(vec3(L),c,1.08),0.);
    vec3 h=.6+.4*(1.-exp(-(c-.6)/.4));c=mix(c,h,step(.6,c));c=mix(c,c*c*(3.-2.*c),.16);c=mix(c,fc,fade);
    c=mix(c*12.92,1.055*pow(max(c,0.),vec3(1./2.4))-.055,step(.0031308,c));c+=(fract(sin(dot(gl_FragCoord.xy+fract(time)*61.,vec2(12.9898,78.233)))*43758.5)-.5)*.014;gl_FragColor=vec4(c,1.);}` });
  resize(); addEventListener('resize', resize); return R;
}
let room = 3.4e6;                                                        // how many pixels this machine can afford
export function resize() {
  const w = Math.max(2, innerWidth), h = Math.max(2, innerHeight), pr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(room / (w * h))) * scale;
  R.setPixelRatio(pr); R.setSize(w, h, false); W = Math.max(2, w * pr | 0); H = Math.max(2, h * pr | 0);
  cam.viewport = new THREE.Vector4(0, 0, W * .6 | 0, H * .6 | 0); cam.aspect = w / h; cam.updateProjectionMatrix();
  post && (post.uniforms.asp.value = w / h); 
  mir?.dispose(); mir = null; main?.dispose(); bloomA?.dispose(); bloomB?.dispose();
  main?.depthTexture?.dispose(); [bloomC, bloomD, aoT, rayT, dofA, dofB].forEach(t => t?.dispose()); main = rtMain(true);
  const o = { type: THREE.HalfFloatType, depthBuffer: false }; bloomA = new THREE.WebGLRenderTarget(W >> 2 || 1, H >> 2 || 1, o); bloomB = bloomA.clone(); bloomC = new THREE.WebGLRenderTarget(W >> 4 || 1, H >> 4 || 1, o); bloomD = bloomC.clone(); aoT = new THREE.WebGLRenderTarget(W >> 1 || 1, H >> 1 || 1, o); rayT = new THREE.WebGLRenderTarget(W >> 2 || 1, H >> 2 || 1, o); dofA = new THREE.WebGLRenderTarget(W >> 1 || 1, H >> 1 || 1, o); dofB = dofA.clone();
}
function rtMain(depth) { const t = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, samples: 4 }); if (depth) { t.depthTexture = new THREE.DepthTexture(W, H); t.depthTexture.type = THREE.UnsignedIntType; } return t; }
/* Times a few of the heaviest moments before anything is shown, then settles on one picture size and keeps it. */
export function measure(world, moments) {
  const g = R.getContext(), px = new Uint8Array(4), sync = () => g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); let worst = 0; for (const f of moments) { f(); render(world); sync(); const t = performance.now(); render(world); render(world); render(world); sync(); worst = Math.max(worst, (performance.now() - t) / 3); }
  const now = W * H; room = Math.max(matchMedia('(pointer:coarse)').matches ? 6.5e5 : 9e5, Math.min(5.2e6, now * 11.5 / Math.max(1, worst))); resize(); render(world); return [Math.round(worst * 10) / 10, W, H];
}
/* A last resort, for a machine that slows down later on. */
let slow = 0, seen = 0, drops = 0; export function adapt(ms) { if (ms > 250) return; seen++; slow += ms > 27 ? 1 : 0; if (seen < 200) return; if (slow > 110 && drops < 2) { drops++; scale *= .84; resize(); } seen = slow = 0; }
/* Everything is shown to the graphics card once, before the first frame, so nothing has to be prepared mid-scroll. */
export async function warm(world) {
  const all = []; world.scene.traverse(o => { all.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; if (o.isInstancedMesh && !o.count) o.count = 1; });
  cam.updateMatrixWorld(); const wait = R.compileAsync(world.scene, cam).catch(() => {}); await Promise.race([wait, new Promise(r => setTimeout(r, 12000))]);
  const f = FX.fade; FX.fade = 1; const sh = world.shine; world.shine = 1; render(world); render(world); world.shine = sh; FX.fade = f; for (const [o, v, c] of all) { o.visible = v; o.frustumCulled = c; }
}
const pass = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(qs, qc); };
export function render(world) {
  cam.updateMatrixWorld(); if (world.shine > .01) mirror(world); else MIR.uRef.value ||= blank; draw(world, cam, main);
  const b = blur.uniforms, k = 1.4, two = (src, A, B, cut) => { b.t.value = src; b.d.value.set(k / A.width, 0); b.k.value = cut; pass(blur, A); b.t.value = A.texture; b.d.value.set(0, k / A.height); b.k.value = 0; pass(blur, B); };
  two(main.texture, bloomA, bloomB, 1); two(bloomB.texture, bloomC, bloomD, 0); if (FX.blur > .02) two(main.texture, dofA, dofB, 0);
  const e = cam.projectionMatrix.elements; aoM.uniforms.d.value = main.depthTexture; aoM.uniforms.pr.value.set(e[0], e[5], cam.near, cam.far); pass(aoM, aoT); let rs = 0;
  if (world.sun) { const v = world.sun.clone().multiplyScalar(world.sunNear ? 1 : 150); if (!world.sunNear) v.add(cam.position); v.applyMatrix4(cam.matrixWorldInverse); if (v.z < 0) { v.applyMatrix4(cam.projectionMatrix); const o = Math.max(Math.abs(v.x), Math.abs(v.y)); rs = (world.rays ?? 1) * Math.max(0, 1 - Math.max(0, o - .8) / .9); rayM.uniforms.t.value = bloomB.texture; rayM.uniforms.s.value.set(v.x * .5 + .5, v.y * .5 + .5); if (rs) pass(rayM, rayT); } }
  const u = post.uniforms; u.t.value = main.texture; u.b.value = bloomB.texture; u.b2.value = bloomD.texture; u.ao.value = aoT.texture; u.ry.value = rayT.texture; u.rs.value = rs; u.as.value = FX.ao; u.px.value.set(1 / W, 1 / H); u.dof.value = dofB.texture; u.dep.value = main.depthTexture; u.nf.value.set(cam.near, cam.far, FX.focus, FX.blur); u.heat.value = FX.heat; u.bend.value = O.distort ? 0 : FX.bend; u.vig.value = FX.vig; u.bl.value = FX.bloom; u.fade.value = ease(FX.fade); u.fc.value.copy(FX.fadeCol); u.pu.value = O.distort || O.motion ? 0 : FX.pulse; pass(post, null);
}
/* Fine matter in the air. It wraps around the eye, so there is always some. */
export function motes(world, n, { color, color2 = color, size = .03, box: b = 16, rise = .1, drift = .3, glow = 1, alpha = .7 }) {
  const g = new THREE.BufferGeometry(), a = new Float32Array(n * 3).map(Math.random), s = new Float32Array(n).map(Math.random); g.setAttribute('position', new THREE.BufferAttribute(a, 3)); g.setAttribute('s', new THREE.BufferAttribute(s, 1));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.time, uPX: PX, b: { value: b }, z: { value: size }, r: { value: rise }, d: { value: drift }, c1: { value: new THREE.Color(color).multiplyScalar(glow) }, c2: { value: new THREE.Color(color2).multiplyScalar(glow) }, al: { value: alpha } },
    vertexShader: `attribute float s;uniform float uTime,uPX,b,z,r,d,al;uniform vec3 c1,c2;varying vec3 c;varying float a;void main(){vec3 p=position*b;p.y+=uTime*r*(.4+s);p+=vec3(sin(uTime*.31+s*40.+position.y*9.),sin(uTime*.23+s*70.)*.5,cos(uTime*.27+s*50.+position.x*9.))*d*3.;
    p=mod(p-cameraPosition,b)-b*.5+cameraPosition;vec4 q=viewMatrix*vec4(p,1.);float l=-q.z;a=al*smoothstep(b*.5,b*.3,length(q.xyz))*smoothstep(.15,.9,l)*(.35+.65*abs(sin(uTime*.7+s*60.)));c=mix(c1,c2,step(.6,fract(s*7.)));gl_Position=projectionMatrix*q;gl_PointSize=min(z*(.4+s)*uPX/max(l,.1)*1.5,uPX*.05);}`,
    fragmentShader: 'varying vec3 c;varying float a;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;gl_FragColor=vec4(c,a*smoothstep(.5,.1,d));}' })); m.frustumCulled = false; world.scene.add(m); return m;
}
/* Soft light from everywhere: a small room of glowing panels, folded into the materials. */
export function studio(world, top, side, floor, lamps = [], power = .6) {
  const e = new THREE.Scene(), c = [top, side, floor].map(x => new THREE.Color(x)), s = new THREE.Mesh(new THREE.SphereGeometry(20, 24, 16), new THREE.ShaderMaterial({ side: THREE.BackSide, uniforms: { a: { value: c[0] }, b: { value: c[1] }, c: { value: c[2] } }, vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform vec3 a,b,c;void main(){gl_FragColor=vec4(v.y>0.?mix(b,a,smoothstep(0.,.7,v.y)):mix(b,c,smoothstep(0.,.5,-v.y)),1.);}' })); e.add(s);
  for (const [x, y, z, w, h, col, k] of lamps) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(col).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); }
  world.scene.environment = environment(e); world.scene.environmentIntensity = power;
}
export const environment = scene => { const g = new THREE.PMREMGenerator(R), t = g.fromScene(scene, .03).texture; g.dispose(); return t; };
export const info = () => R.info;

