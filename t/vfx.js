// Draws core.js with three.js (tested with 0.170). All flat pictures of one sheet are ONE draw call, with paint and light in the same call.
//   const vfx = makeVfx({ scene, camera, renderer });   each frame: vfx.step(dt)
//   vfx.play('boom', enemy.position, { tint: 'ice', size: 1.5 });
// Where things sit and which way they face is in core.js, PLACE. Give floor(x, z): ground layers then follow slopes and stay down when somebody jumps.
import * as T from './three.module.min.js';
import { Fx, addAnims, ramp, RAMPS, EFFECTS, PLACE, TRAIL } from './core.js';
import { SHEET, IMAGE } from './sheet.js';
export { ramp, RAMPS, EFFECTS, PLACE, SHEET };

const END = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';
// DRAPE = pictures that lie on the ground: a small grid, bent over 8 heights (g0, g1) round its middle
const VERT = `attribute vec4 iP,iR,iU,iF,iB,c0,c1,c2;uniform vec2 grid;varying vec4 a,b;varying vec3 d0,d1,d2;varying vec4 k;
#ifdef DRAPE
attribute vec4 g0,g1;vec3 w3(float x){return vec3(x*(x-1.)*.5,1.-x*x,x*(x+1.)*.5);}
#endif
void main(){vec2 q=mix(iB.xy,iB.zw,position.xy),e=vec2(q.x*2.-1.,1.-q.y*2.);vec3 P=iP.xyz+iR.xyz*e.x+iU.xyz*e.y;
#ifdef DRAPE
vec3 X=w3(e.x),Y=w3(e.y);P.y+=dot(X,g0.xyz)*Y.x+(X.x*g0.w+X.z*g1.x)*Y.y+dot(X,g1.yzw)*Y.z;
#endif
vec4 v=viewMatrix*vec4(P,1.);gl_Position=projectionMatrix*v;
vec4 n=projectionMatrix*(v+vec4(0.,0.,iU.w,0.));gl_Position.z=n.z/n.w*gl_Position.w;
a.xy=(vec2(mod(iF.x,grid.x),floor(iF.x/grid.x))+q)/grid;b.xy=(vec2(mod(iF.y,grid.x),floor(iF.y/grid.x))+q)/grid;a.zw=iF.zw;b.zw=vec2(iP.w,iR.w);d0=c0.rgb;d1=c1.rgb;d2=c2.rgb;k=vec4(c0.w,c1.w,c2.w,0.);}`;
// a.z = mix of the two frames, a.w = add, b.z = alpha, b.w = eaten edge, k.x = crisp (edge distance picture)
const FRAG = `uniform sampler2D map;varying vec4 a,b;varying vec3 d0,d1,d2;varying vec4 k;
void main(){vec4 s=texture2D(map,a.xy),t=texture2D(map,b.xy);float A=mix(s.a,t.a,a.z),V=mix(s.r*s.a,t.r*t.a,a.z)/max(A,.004),e=b.w*.5,w=max(fwidth(A)*.8,.004);
float o=k.x>.5?smoothstep(.5+e-w,.5+e+w,A):A*smoothstep(e*1.6-.05,e*1.6+.15,A+.1);if(o*b.z<.004)discard;
float x=clamp(V,0.,1.)*2.;if(k.x>.5){float i=floor(min(x,1.999)),f=x-i,g=max(fwidth(x)*.8,.02);x=i+smoothstep(.5-g,.5+g,f);}
vec3 c=x<1.?mix(d0,d1,x):mix(d1,d2,x-1.);o*=b.z;gl_FragColor=vec4(c,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*o,o*(1.-a.w));}`;
const PRE = { transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.OneFactor, blendDstAlpha: T.OneMinusSrcAlphaFactor };   // premultiplied: alpha 0 = light, alpha 1 = paint
const STRIDE = 32, DR = 40;

// ---------- the hole of a portal: a round window with real depth. The look goes INTO it by the angle you see it from, so it is never a sticker
const HOLE_V = 'varying vec2 p;varying vec3 e;uniform vec3 eye;void main(){p=position.xy;e=eye-position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const HOLE_F = `varying vec2 p;varying vec3 e;uniform vec3 c0,c1,c2;uniform float t,lock,k,deep;
void main(){float R=length(p);if(R>1.)discard;vec3 v=normalize(e);vec2 o=-v.xy/max(v.z,.2)*deep;float A=dot(o,o),B=dot(p,o),s=(-B+sqrt(max(B*B-A*(R*R-1.),0.)))/max(A,1e-4);
vec3 col=c0*.10;float f0=exp(-s*.95);if(s<4.){vec2 w=p+o*s;float an=atan(w.y,w.x),b=smoothstep(-.12,.12,sin(an*4.+s*4.6-t*1.7));col=mix(c0*.10,mix(c0*.9,c1*.75,b),f0);}
for(int i=3;i>=0;i--){float d=.1+.42*float(i);if(d<s){vec2 q=p+o*d;float r=length(q)*(1.+.16*float(i)),an=atan(q.y,q.x),f=sin(an*3.+4.2*log(r+.10)+float(i)*1.9+t*(1.5+.35*float(i)))+.28*sin(an*5.-t*1.1+r*9.);float m=smoothstep(.36,.48,f)*smoothstep(.06,.2,r)*smoothstep(1.,.93,length(q)),h=smoothstep(.95,1.05,f);float g=1.-.23*float(i);col=mix(col,mix(c0*.6+c1*.4,mix(c1,c2,h*.9*g*g),g),m*(.95-.12*float(i)));}}
vec2 q=p+o*min(1.3,s);float hr=length(q);col+=c1*.55*smoothstep(.62,.0,hr)+c2*.35*smoothstep(.2,.0,hr);
col*=.82;float rim=smoothstep(.86,.90,R+.012*sin(atan(p.y,p.x)*7.+t*2.6));col=mix(col,c2,rim*.92);
vec2 G=abs(fract(p*3.5)-.5);float bars=smoothstep(.40,.45,max(G.x,G.y));vec3 dull=mix(vec3(dot(col,vec3(.3,.6,.1))),col,.35)*.62;col=mix(col,mix(dull,c2*.55,bars*.7*smoothstep(.6,1.,lock)),lock);
gl_FragColor=vec4(col,1.);${END}gl_FragColor*=k;}`;
/** the round window and its raised rim, radius 1, looking along +z. Used by the 'portal' effect, and free for your own gate: { group, U, look(camera) }. U: c0 c1 c2 colours, t clock, lock 0 to 1, k alpha, deep. Call look(camera) before drawing */
export function makeHole(gain = 1) {
  const U = { c0: { value: new T.Color() }, c1: { value: new T.Color() }, c2: { value: new T.Color() }, eye: { value: new T.Vector3(0, 0, 5) }, t: { value: 0 }, lock: { value: 0 }, k: { value: 1 }, deep: { value: 1 } }, group = new T.Group(), inv = new T.Matrix4();
  const g = new T.CircleGeometry(1, 56), r = new T.TorusGeometry(1, .055, 8, 56), m = new T.ShaderMaterial({ ...PRE, side: T.DoubleSide, uniforms: U, vertexShader: HOLE_V, fragmentShader: HOLE_F, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), m2 = new T.ShaderMaterial({ ...PRE, side: T.FrontSide, uniforms: U, vertexShader: 'varying vec3 n,v;void main(){vec4 q=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);v=-q.xyz;gl_Position=projectionMatrix*q;}', fragmentShader: `varying vec3 n,v;uniform vec3 c0,c1,c2;uniform float k,lock;void main(){float f=dot(normalize(n),normalize(v)),u=normalize(n).y;vec3 c=mix(c1,c2,smoothstep(.05,.2,u+f*.35-.25));c=mix(c,mix(vec3(dot(c,vec3(.33))),c,.4)*.7,lock);gl_FragColor=vec4(c,1.);${END}gl_FragColor*=k;}` });
  const disc = new T.Mesh(g, m), rim = new T.Mesh(r, m2); disc.renderOrder = 4.02; rim.renderOrder = 4.03; disc.frustumCulled = rim.frustumCulled = false; group.add(disc, rim);
  return { group, disc, rim, U, tint(rp) { const L = rp.lin; U.c0.value.setRGB(L[0], L[1], L[2]); U.c1.value.setRGB(L[3], L[4], L[5]); U.c2.value.setRGB(L[6] * gain, L[7] * gain, L[8] * gain); }, look(cam) { group.updateWorldMatrix(true, false); U.eye.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv.copy(group.matrixWorld).invert()); }, dispose() { g.dispose(); r.dispose(); m.dispose(); m2.dispose(); } };
}

/** o: scene, camera, renderer (only to prepare shaders), cheap, calm, floor(x,z), hooks {shake, stop, flash, sound}, light (default: on unless cheap), unit, gain (how far above white the hot colour goes, for bloom; 1 without bloom), effects, caps */
export function makeVfx(o) {
  const scene = o.scene, cam = o.camera, fx = new Fx({ ...o, calm: o.calm ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches) }), cap = fx.cap, gain = o.gain ?? 1, root = new T.Group(); root.name = 'vfx'; scene.add(root); const sheets = [], trash = [];
  const keep = x => (trash.push(x), x);

  // ---- flat pictures
  const quad = [0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0], grid = [], gix = [], GN = 8; for (let j = 0; j <= GN; j++) for (let i = 0; i <= GN; i++) { grid.push(i / GN, j / GN, 0); if (i < GN && j < GN) { const a = j * (GN + 1) + i, b = a + GN + 1; gix.push(a, b, a + 1, a + 1, b, b + 1); } } const NF = Math.min(cap.cards, 90);
  function sheet(tex, meta, only) {
    const id = sheets.length, S = {}; tex.flipY = false; tex.generateMipmaps = false; tex.minFilter = tex.magFilter = T.LinearFilter; tex.colorSpace = T.NoColorSpace; tex.premultiplyAlpha = false; tex.needsUpdate = !!tex.image; keep(tex);
    for (const [key, flat, N, W] of [['up', 0, cap.cards, STRIDE], ['lie', 1, NF, DR]]) {
      const g = keep(new T.InstancedBufferGeometry()), buf = new T.InstancedInterleavedBuffer(new Float32Array(N * W), W).setUsage(T.DynamicDrawUsage); g.setAttribute('position', new T.Float32BufferAttribute(flat ? grid : quad, 3)); g.setIndex(flat ? gix : [0, 2, 1, 0, 3, 2]);
      ['iP', 'iR', 'iU', 'iF', 'iB', 'c0', 'c1', 'c2', ...(flat ? ['g0', 'g1'] : [])].forEach((n, i) => g.setAttribute(n, new T.InterleavedBufferAttribute(buf, 4, i * 4))); g.instanceCount = 0;
      const mat = keep(new T.ShaderMaterial({ ...PRE, defines: flat ? { DRAPE: 1 } : {}, uniforms: { map: { value: tex }, grid: { value: new T.Vector2(meta.cols, meta.rows) } }, vertexShader: VERT, fragmentShader: FRAG })), m = new T.Mesh(g, mat); m.frustumCulled = false; m.renderOrder = (flat ? 3.8 : 4.1) + id * .01; m.visible = false; root.add(m); S[key] = { m, g, buf, n: 0, N, W };
    } sheets.push(S); addAnims(fx, meta, id, only); return id;
  }
  const tex0 = new T.Texture(); sheet(tex0, SHEET); let done; fx.ready = new Promise(r => { done = r; });
  if (typeof Image !== 'undefined') { const im = new Image(); im.onload = () => { tex0.image = im; tex0.needsUpdate = true; done(fx); }; im.src = IMAGE; } else done(fx);
  /** put painted sheets in: vfx.addSheet(texture, json, ['boom']) replaces only the pictures you name */
  fx.addSheet = (tex, meta, only) => sheet(tex, meta, only);

  // ---- solid bits
  const chunk = keep(new T.IcosahedronGeometry(.62, 0)); { const p = chunk.attributes.position; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * 1.25, p.getY(i) * .8, p.getZ(i)); chunk.computeVertexNormals(); }
  const coin = keep(new T.LatheGeometry([[0, -.045], [.34, -.045], [.38, -.09], [.47, -.09], [.5, -.05], [.5, .05], [.47, .09], [.38, .09], [.34, .045], [0, .045]].map(p => new T.Vector2(...p)), 22)), paper = keep(new T.PlaneGeometry(1, .62)); coin.rotateX(Math.PI / 2);
  const bits = {}; for (const [n, g, m] of [['chunk', chunk, { roughness: .8, flatShading: true }], ['coin', coin, { roughness: .3, metalness: .3, emissive: '#ffa800', emissiveIntensity: .42, side: T.DoubleSide, flatShading: true }], ['paper', paper, { roughness: .9, side: T.DoubleSide, emissive: '#ffffff', emissiveIntensity: .06 }]]) { const q = new T.InstancedMesh(g, keep(new T.MeshStandardMaterial(m)), cap.bits); q.setColorAt(0, new T.Color('#fff')); q.instanceMatrix.setUsage(T.DynamicDrawUsage); q.frustumCulled = false; q.count = 0; q.visible = false; root.add(q); bits[n] = q; }

  // ---- shells: a bubble, or a column of light with rising streaks
  const sph = keep(new T.SphereGeometry(1, 32, 20)), tub = keep(new T.CylinderGeometry(1, 1, 1, 32, 1, true)); tub.translate(0, .5, 0);
  const smat = tube => keep(new T.ShaderMaterial({ ...PRE, uniforms: { c: { value: new T.Color() }, h: { value: new T.Color() }, k: { value: 0 }, t: { value: 0 }, hit: { value: 0 }, sl: { value: new T.Vector2() } }, vertexShader: 'varying vec3 n,v,p;varying vec2 u;uniform vec2 sl;void main(){u=uv;p=position;vec4 w=modelMatrix*vec4(position,1.);w.y+=dot(sl,w.xz-modelMatrix[3].xz);vec4 q=viewMatrix*w;n=normalize(normalMatrix*normal);v=-q.xyz;gl_Position=projectionMatrix*q;}',
    fragmentShader: 'varying vec3 n,v,p;varying vec2 u;uniform vec3 c,h;uniform float k,t,hit;void main(){float o;vec3 q;' + (tube ? 'float a=floor(u.x*26.),r=fract(sin(a*91.7)*437.5),y=fract(u.y*.8-t*(.7+r)+r*7.),s=smoothstep(0.,.7,y)*smoothstep(1.,.92,y)*smoothstep(.5,.15,abs(fract(u.x*26.)-.5))*step(.35,r);o=((1.-u.y)*(1.-u.y)*.34+s*.55*(1.-u.y))*k;q=mix(c,h,s*.8);'
      : 'float f=abs(dot(normalize(n),normalize(v))),r=pow(1.-f,2.6),b=smoothstep(.93,1.,sin(p.y*7.-t*3.));o=(r*.95+b*.10+.07+hit*(.35+.4*smoothstep(.12,0.,abs(f-hit))))*k;q=mix(c,h,clamp(r*.75+hit*.5,0.,1.));') + `gl_FragColor=vec4(q,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*o,o*${tube ? '.6' : '.25'});}` }));
  const shells = []; for (let i = 0; i < cap.shells; i++) { const d = new T.Mesh(sph, smat(false)), t = new T.Mesh(tub, smat(true)); for (const m of [d, t]) { m.visible = false; m.renderOrder = 4.5; m.frustumCulled = false; root.add(m); } d.material.side = T.FrontSide; const H = makeHole(gain); H.group.visible = false; root.add(H.group); trash.push(H); shells.push({ dome: d, tube: t, hole: H }); }

  // ---- trails, all in one mesh
  const tn = cap.trails * TRAIL, tg = keep(new T.BufferGeometry()), tP = new Float32Array(tn * 6), tC = new Float32Array(tn * 8), ti = []; for (let i = 0; i < cap.trails; i++) for (let j = 0; j < TRAIL - 1; j++) { const a = (i * TRAIL + j) * 2; ti.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  tg.setAttribute('position', new T.BufferAttribute(tP, 3).setUsage(T.DynamicDrawUsage)); tg.setAttribute('col', new T.BufferAttribute(tC, 4).setUsage(T.DynamicDrawUsage)); tg.setIndex(ti);
  const tm = new T.Mesh(tg, keep(new T.ShaderMaterial({ ...PRE, vertexShader: 'attribute vec4 col;varying vec4 c;void main(){c=col;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: `varying vec4 c;void main(){float o=smoothstep(0.,.08,c.a);if(o<.01)discard;gl_FragColor=vec4(c.rgb,1.);${END}gl_FragColor=vec4(gl_FragColor.rgb*o,o*.6);}` }))); tm.frustumCulled = false; tm.visible = false; tm.renderOrder = 3.9; root.add(tm);

  // ---- one real light, made once: adding lights later would rebuild every material
  const lamp = (o.light ?? !fx.cheap) ? new T.PointLight('#fff', 0, 9 * fx.unit, 1.6) : null; if (lamp) root.add(lamp);

  const view = { r: new T.Vector3(), u: new T.Vector3(), p: new T.Vector3() }, back = new T.Vector3(), mx = new T.Matrix4(), qt = new T.Quaternion(), ax = new T.Vector3(), sc = new T.Vector3(), ps = new T.Vector3(), col = new T.Color(); view.p.near = 1; let area = 0, foc = 1, asp = 1;
  const put = q => {
    const S = sheets[q.an.sheet][q.flat ? 'lie' : 'up']; if (S.n >= S.N) return; const A = S.buf.array, i = S.n++ * S.W, c = q.r.lin, C = q.an.cell, b = q.an.box, gl = 1 + (q.glow - 1) * (gain - 1) * 2, W = q.lay === 0 ? .12 + Math.min(.4, .12 * Math.max(0, Math.hypot(q.rx, q.rz) - 1)) : (q.lay === 1 ? .35 : .9) * fx.unit * q.big; if (q.flat) for (let j = 0; j < 8; j++) A[i + 32 + j] = q.flat[j];
    A[i] = q.x; A[i + 1] = q.y; A[i + 2] = q.z; A[i + 3] = q.al; A[i + 4] = q.rx; A[i + 5] = q.ry; A[i + 6] = q.rz; A[i + 7] = q.er; A[i + 8] = q.ux; A[i + 9] = q.uy; A[i + 10] = q.uz; A[i + 11] = W; A[i + 12] = q.an.from + q.f; A[i + 13] = q.an.from + q.g; A[i + 14] = q.m; A[i + 15] = q.add;
    A[i + 16] = b[0] / C; A[i + 17] = b[1] / C; A[i + 18] = b[2] / C; A[i + 19] = b[3] / C; A[i + 20] = c[0]; A[i + 21] = c[1]; A[i + 22] = c[2]; A[i + 23] = q.an.crisp; A[i + 24] = c[3] * (1 + (gl - 1) * .35); A[i + 25] = c[4] * (1 + (gl - 1) * .35); A[i + 26] = c[5] * (1 + (gl - 1) * .35); A[i + 27] = 0; A[i + 28] = c[6] * gl; A[i + 29] = c[7] * gl; A[i + 30] = c[8] * gl; A[i + 31] = 0;
    const dx = q.x - view.p.x, dy = q.y - view.p.y, dz = q.z - view.p.z, d2 = Math.max(.3, dx * dx + dy * dy + dz * dz), crx = q.ry * q.uz - q.rz * q.uy, cry = q.rz * q.ux - q.rx * q.uz, crz = q.rx * q.uy - q.ry * q.ux;
    area += Math.min(1.2, Math.abs(crx * dx + cry * dy + crz * dz) / Math.sqrt(d2) * (b[2] - b[0]) * (b[3] - b[1]) / C / C * foc / d2);     // share of the screen this picture covers
  };
  fx.draw = () => {
    cam.updateMatrixWorld(); cam.matrixWorld.extractBasis(view.r, view.u, back); view.p.setFromMatrixPosition(cam.matrixWorld); const P = cam.projectionMatrix.elements; foc = P[0] * P[5]; area = 0; for (const s of sheets) s.up.n = s.lie.n = 0; fx.each(view, put); fx.fill = area;
    for (const u of sheets) for (const s of [u.lie, u.up]) { s.g.instanceCount = s.n; s.m.visible = s.n > 0; if (s.n) { s.buf.clearUpdateRanges(); s.buf.addUpdateRange(0, s.n * s.W); s.buf.needsUpdate = true; } }
    for (const n in bits) bits[n].count = 0; for (const p of fx.bits) if (p.on) { const m = bits[p.kind], k = p.home ? 1 : Math.min(1, (p.d - p.t) * 5); if (p.kind === 'coin') qt.setFromAxisAngle(ax.set(0, 1, 0), p.an * .8); else qt.setFromAxisAngle(ax.set(p.ax, p.ay, p.az), p.an); mx.compose(ps.set(p.x, p.y, p.z), qt, sc.setScalar(p.s * k * (p.kind === 'coin' ? Math.min(1, p.t * 9) : 1))); m.setMatrixAt(m.count, mx); const L = p.r.lin; m.setColorAt(m.count++, col.setRGB(L[3], L[4], L[5])); }
    for (const n in bits) { const m = bits[n]; m.visible = m.count > 0; if (m.count) { m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true; } }
    for (let i = 0; i < shells.length; i++) {
      const s = fx.shells[i], M = shells[i], a = s.on ? s.L.a : ''; M.dome.visible = a === 'dome'; M.tube.visible = a === 'tube'; M.hole.group.visible = a === 'hole'; if (!s.on) continue; const L = s.r.lin, h = s.h, r = s.s / 2; fx.slope(h);
      if (a === 'hole') {
        const G = M.hole.group, stand = h.form === 'stand', f = fx.floor(h.x, h.z), y = h.base || f < -50 ? h.y : f, full = s.L.s[1] * h.size / 2; M.hole.tint(s.r); M.hole.U.t.value = s.t * (fx.calm ? .35 : 1); M.hole.U.lock.value = h.lock || 0; M.hole.U.k.value = s.k;
        if (stand) { const front = fx.turn(h, view.p); G.position.set(h.x, y + full * 1.27, h.z); G.rotation.set(0, h.yaw, 0, 'YXZ'); G.scale.set(r, r * 1.25, r); M.hole.U.deep.value = front ? 1 : .25; if (!front) M.hole.U.lock.value = Math.max(.5, h.lock || 0); const e = Math.min(1, Math.max(0, (view.p.y - y - full) / (Math.hypot(view.p.x - h.x, view.p.z - h.z) + .01) - 1.1) / 1.6) * .95, u = full * 1.27; if (e) { G.rotation.set(-e, h.yaw, 0, 'YXZ'); G.position.set(h.x - Math.sin(h.yaw) * Math.sin(e) * u, y + Math.cos(e) * u, h.z - Math.cos(h.yaw) * Math.sin(e) * u); } }
        else { let up = 0; if (!h.base) for (let j = 0; j < 8; j++) { const c = Math.cos(j * .785) * full, d = Math.sin(j * .785) * full, q = fx.floor(h.x + c, h.z + d) - y - h.sx * c - h.sz * d; if (q > up && q < full * .4) up = q; } G.position.set(h.x, y + up + .05 * h.size, h.z); G.quaternion.setFromUnitVectors(ax.set(0, 0, 1), ps.set(-h.sx, 1, -h.sz).normalize()); G.scale.setScalar(r); M.hole.U.deep.value = 1; }      // lifted over the highest point of the ground under it
        M.hole.look(cam); continue;
      }
      const m = a === 'dome' ? M.dome : M.tube, U = m.material.uniforms, low = s.L.low ? 1 - Math.min(1, Math.max(0, (view.p.y - h.y) / (Math.hypot(view.p.x - h.x, view.p.z - h.z) + .01) - .12) / .2) : 1; let y = h.y; if (a === 'tube') { fx._ground(h, h.x, h.z); y = fx.gy; U.sl.value.set(h.sx, h.sz); }
      m.position.set(h.x, y, h.z); m.scale.set(r, s.L.tall ? s.L.tall * h.size : r, r); U.c.value.setRGB(L[3], L[4], L[5]); U.h.value.setRGB(L[6] * gain, L[7] * gain, L[8] * gain); U.k.value = s.k * (s.L.al ?? 1) * low * (a === 'tube' ? fx.ga : 1); U.t.value = s.t; U.hit.value = s.hit; if (low <= 0) m.visible = false;
    }
    let any = false; for (let i = 0; i < fx.trails.length; i++) {
      const t = fx.trails[i], live = t.on && t.n > 1; if (live) any = true; for (let j = 0; j < TRAIL; j++) {
        const e = (i * TRAIL + j) * 2, a = Math.min(j, Math.max(0, t.n - 1)) * 4, P = t.p; let X = P[a], Y = P[a + 1], Z = P[a + 2], bx = 0, by = 0, bz = 0; const k = live && j < t.n ? P[a + 3] : 0;
        if (k > 0) { const u = Math.min(j + 1, t.n - 1) * 4, v = Math.max(0, j - 1) * 4, tx = P[v] - P[u], ty = P[v + 1] - P[u + 1], tz = P[v + 2] - P[u + 2], cx = view.p.x - X, cy = view.p.y - Y, cz = view.p.z - Z; bx = ty * cz - tz * cy; by = tz * cx - tx * cz; bz = tx * cy - ty * cx; const l = Math.hypot(bx, by, bz) || 1, w = t.w * .5 * k / l; bx *= w; by *= w; bz *= w; }
        tP[e * 3] = X + bx; tP[e * 3 + 1] = Y + by; tP[e * 3 + 2] = Z + bz; tP[e * 3 + 3] = X - bx; tP[e * 3 + 4] = Y - by; tP[e * 3 + 5] = Z - bz; const L = (t.r || RAMP0).lin, q = k * k, z = e * 4; for (let s = 0; s < 8; s += 4) { tC[z + s] = L[3] + (L[6] * gain - L[3]) * q; tC[z + s + 1] = L[4] + (L[7] * gain - L[4]) * q; tC[z + s + 2] = L[5] + (L[8] * gain - L[5]) * q; tC[z + s + 3] = k; }
      }
    } tm.visible = any; if (any) tg.attributes.position.needsUpdate = tg.attributes.col.needsUpdate = true;
    if (lamp) { const l = fx.light; lamp.intensity = l.k * fx.unit; if (l.k) { lamp.position.set(l.x, l.y, l.z); lamp.color.setRGB(l.r.lin[3], l.r.lin[4], l.r.lin[5]); } }
  };
  const step = fx.step.bind(fx); fx.step = dt => { step(dt); fx.draw(); };
  fx.root = root; fx.calls = () => { let n = 0; root.traverseVisible(m => { if (m.isMesh && m.visible) n++; }); return n; };
  fx.dispose = () => { fx.clear(); root.removeFromParent(); for (const m of Object.values(bits)) m.dispose(); for (const x of trash) x.dispose?.(); trash.length = 0; };
  if (o.renderer) { const vis = []; root.traverse(m => { if (m !== root) { vis.push([m, m.visible]); m.visible = true; } }); fx.ready.then(() => { o.renderer.initTexture?.(tex0); }); if (!o.later) o.renderer.compile(scene, cam); for (const [m, v] of vis) m.visible = v; }      // build the shaders now, not at the first explosion
  fx.draw(); return fx;
}
const RAMP0 = ramp('fire');

/** the toy kit stage: hooks, floor, camera and sounds are connected for you. vfx.off() removes everything */
export function kitVfx(S, K, o = {}) {
  const s = K.sfx, snd = { hit: s.hit, land: s.step, boom: s.boom, swing: s.swing, shot: s.blip, magic: () => s.tone(520, 1040, .3, 'triangle', .16), charge: () => s.tone(200, 620, .35, 'triangle', .12), zap: () => { s.noise?.(2400, .22, .22, .8, 300); s.tone(900, 90, .22, 'sawtooth', .10); }, heal: () => [523, 659, 784].forEach((f, i) => s.tone(f, f, .22, 'sine', .14, i * .09)), splash: () => s.noise?.(900, .35, .2, .7, 300), pickup: s.coin, coins: s.coin, coin: s.coin, win: s.win, pop: s.blip, warn: () => s.tone(330, 330, .16, 'triangle', .14) };
  const v = makeVfx({ scene: S.scene, camera: S.cam, renderer: S.R, floor: (x, z) => S.floor(x, z), calm: S.calm, gain: 1.45, ...o, hooks: { shake: k => { S.shake = Math.max(S.shake, k); }, stop: t => { S.stop = Math.max(S.stop, t); }, flash: k => S.flash(k), sound: n => snd[n]?.(), ...o.hooks } });
  let on = true; S.on(dt => { if (on) v.step(dt); }); v.off = () => { if (on) { on = false; v.dispose(); } }; return v;
}
