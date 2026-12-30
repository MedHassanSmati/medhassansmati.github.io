// The island: scene, props, car physics, autopilot and camera. Three.js r170.
import * as THREE from './three.module.min.js';
import { Look } from './look.js?v=1798592093';
import { makeVfx } from './vfx.js?v=1798592093';
import { createAudio } from './audio.js?v=4';
import pack from './pack.js';
import CAR from './car.js?v=1798592093';
import MODELS, { PALETTE } from './models.js';
import PLANTS, { PLANTPAL } from './plants.js';
import { real, kindOf, cloudMat, skyMat, seaMat, makeRiver, RU, SUN as SD } from './real.js?v=1798592093';
(() => {
  performance.mark('begin');
  const T = THREE, V = (x, y, z) => new T.Vector3(x, y, z), PI = Math.PI;
  const { sin, cos, abs, min, max, hypot, atan2, exp, random } = Math;
  const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const canvas = document.getElementById('c');
  let R;
  try { R = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); } catch (e) { return UI.noWorld(); }
  const phone = matchMedia('(pointer:coarse)').matches;
  R.debug.checkShaderErrors = false;   // asking for errors makes the browser wait for every shader
  // Picture quality: 0 best to 5 lightest. A short test of the graphics chip picks the first one, pace() below corrects it while driving, and the result is kept for the next visit.
  const STEPS = [
    { look: 'high', px: 1.8e6, grass: .85, see: 85, trees: 24, sh: 2 }, { look: 'mid', px: 1.4e6, grass: .6, see: 72, trees: 18, sh: 2 }, { look: 'soft', px: 1.15e6, grass: .4, see: 60, trees: 12, sh: 2 },
    { look: 'half', px: .85e6, grass: .25, see: 48, trees: 6, sh: 2 }, { look: 'half', px: .6e6, grass: .12, see: 38, trees: 0, sh: 3, lite: 1 }, { look: 'tiny', px: .4e6, grass: 0, see: 30, trees: 0, sh: 0, lite: 1 }];
  const kept = (() => { try { return JSON.parse(localStorage.getItem('smati-q')) || {}; } catch (e) { return {}; } })(), keep_ = q => { try { localStorage.setItem('smati-q', JSON.stringify({ q, v: 6, t: Date.now() })); } catch (e) {} };
  function probe() { const gl = R.getContext(), info = gl.getExtension('WEBGL_debug_renderer_info'), name = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : ''; if (/swiftshader|llvmpipe|software|basic render/i.test(name)) return 5;
    const s = new T.Scene(), c = new T.Camera(), t = new T.WebGLRenderTarget(512, 512), px = new Uint8Array(4), m = new T.ShaderMaterial({ depthTest: false, uniforms: { a: { value: 0 } }, vertexShader: 'void main(){gl_Position=vec4(position.xy*2.,0.,1.);}', fragmentShader: 'uniform float a;void main(){vec2 p=gl_FragCoord.xy*.01+a;float s=0.;for(int i=0;i<40;i++){p=fract(p*1.37+p.yx*.61+.13);s+=p.x*p.y;}gl_FragColor=vec4(fract(s));}' }), q = new T.Mesh(new T.PlaneGeometry(1, 1), m); q.frustumCulled = false; s.add(q); R.setRenderTarget(t);
    let best = 1e9; for (let i = 0; i < 7; i++) { m.uniforms.a.value = i; const n = performance.now(); for (let k = 0; k < 8; k++) R.render(s, c); R.readRenderTargetPixels(t, 0, 0, 1, 1, px); const ms = performance.now() - n; if (i || ms > 150) best = Math.min(best, ms); if (ms > 150 && i) break; }
    R.setRenderTarget(null); t.dispose(); m.dispose(); q.geometry.dispose(); probe.ms = best; return best < 3.2 ? 0 : best < 7 ? 1 : best < 16 ? 2 : best < 40 ? 3 : 4; }
  const asked = new URLSearchParams(location.search).get('q'); let qi = asked ? +asked : kept.v === 6 && Date.now() - kept.t < 6e8 ? kept.q : probe(); if (!asked && phone) qi = max(qi, 2); qi = min(5, max(0, qi | 0)); let full = false;   // the island opens with the small materials, upgrade() builds the rich ones in the background
  const ratio = () => min(devicePixelRatio, phone ? 1.6 : 2, Math.sqrt(STEPS[qi].px / (innerWidth * innerHeight))); R.setPixelRatio(ratio());
  // the browser can take the graphics chip away (sleep, too little memory): start again with a lighter picture, once
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); try { if (sessionStorage.getItem('smati-lost')) return UI.noWorld(); sessionStorage.setItem('smati-lost', 1); } catch (e) { return UI.noWorld(); } keep_(min(5, qi + 2)); location.reload(); });
  R.shadowMap.enabled = true; R.shadowMap.type = T.PCFShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(50, 1, .5, 900);
  scene.fog = new T.Fog(0xf0b9a6, 90, 460);

  // seeded random, so the island is always the same
  let seed = 7; const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (b - a) * (seed / 2147483647); };

  // ---------- light and sky ----------
  const hemi = new T.HemisphereLight(0xc89ad6, 0x7a4430, .55); scene.add(hemi);
  const HEM = [hemi.color.clone(), hemi.groundColor.clone()], skyLight = k => { hemi.intensity = 1; hemi.color.copy(HEM[0]).multiplyScalar(k); hemi.color.r += 1; hemi.color.g += 1; hemi.color.b += 1; hemi.groundColor.copy(HEM[1]).multiplyScalar(k); hemi.groundColor.r += .246; hemi.groundColor.g += .246; hemi.groundColor.b += .246; }; skyLight(.55);
  const sun = new T.DirectionalLight(0xffa65f, 9.4); sun.castShadow = true;
  sun.shadow.mapSize.set(...(qi > 1 ? [1024, 1024] : [2048, 2048])); if (qi === 5) sun.castShadow = false;
  Object.assign(sun.shadow.camera, { left: -50, right: 50, top: 27, bottom: -20, near: 5, far: 260 });
  sun.shadow.bias = -.0008; sun.shadow.normalBias = .07; sun.shadow.radius = 3.2; scene.add(sun, sun.target);
  const SUN = SD.clone().multiplyScalar(130);
  const sky = new T.Mesh(new T.SphereGeometry(700, 32, 20), skyMat()); scene.add(sky);

  scene.environmentIntensity = .36;
  // reflections of the sky, for the rich materials only. Its shaders are built beside the page first
  async function reflections() { const es = new T.Scene(), pm = new T.PMREMGenerator(R), m = skyMat(); es.add(new T.Mesh(new T.SphereGeometry(50, 32, 20), m)); const gr = new T.Mesh(new T.CircleGeometry(49, 24), new T.MeshBasicMaterial({ color: 0x6b4632 })); gr.rotation.x = -PI / 2; gr.position.y = -3; es.add(gr);
    try { pm._setSize(256); const rt = pm._allocateTargets(), b = new T.Mesh(new T.PlaneGeometry(1, 1), pm._blurMaterial), bs = new T.Scene(); bs.add(b); rt.dispose(); R.setRenderTarget(look_.M); const a = [R.compileAsync(bs, cam), R.compileAsync(es, cam)]; R.setRenderTarget(null); await Promise.all(a); } catch (e) { R.setRenderTarget(null); }
    const w = RU.uW.value; RU.uW.value = 0; scene.environment = pm.fromScene(es, .02).texture; pm.dispose(); RU.uW.value = w; }

  // ---------- static builder: everything that never moves becomes one mesh ----------
  const P = [], N = [], C = [], col = new T.Color(), M0 = new T.Matrix4(), v3 = V(0, 0, 0), n3 = new T.Matrix3();
  function put(geo, color, m, up) {
    const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, n = g.attributes.normal; n3.getNormalMatrix(m); col.set(color);
    for (let i = 0; i < p.count; i++) { v3.fromBufferAttribute(p, i).applyMatrix4(m); P.push(v3.x, v3.y, v3.z); v3.fromBufferAttribute(n, i).applyMatrix3(n3).normalize(); if (up) v3.set(0, 1, 0); N.push(v3.x, v3.y, v3.z); C.push(col.r, col.g, col.b); }
  }
  const mat = (x, y, z, ry = 0, rx = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ')), V(sx, sy, sz));
  // a pen draws in the local space of matrix B
  const pen = B => ({
    box: (w, h, d, c, x, y, z, ry, rx, rz) => put(new T.BoxGeometry(w, h, d), c, B.clone().multiply(mat(x, y, z, ry, rx, rz))),
    cyl: (r1, r2, h, c, x, y, z, s = 12, rx = 0, rz = 0) => put(new T.CylinderGeometry(r1, r2, h, s), c, B.clone().multiply(mat(x, y, z, 0, rx, rz))),
    ball: (r, c, x, y, z, sy = 1, d = 12) => put(new T.SphereGeometry(r, d, max(6, d - 4)), c, B.clone().multiply(mat(x, y, z, 0, 0, 0, 1, sy, 1))),
    dome: (r, c, x, y, z) => put(new T.SphereGeometry(r, 16, 8, 0, PI * 2, 0, PI / 2), c, B.clone().multiply(mat(x, y, z))),
    lathe: (pts, c, x, y, z, k = 1) => put(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), 14), c, B.clone().multiply(mat(x, y, z, 0, 0, 0, k)))
  });
  // Buildings and objects from Blender (props.py). Things that stand still are drawn as instances, grouped per 60 m of road
  const MATS = {}, GEO = {}, PUT = new Map(), LM = new T.LoadingManager(), leafT = new T.TextureLoader(LM).load('leaves.webp'); leafT.colorSpace = T.SRGBColorSpace; leafT.anisotropy = 4; const leafy = new Promise(r => { LM.onLoad = r; LM.onError = r; });
  const thin = n => n in PLANTS;   // plants: leaves are cards with pictures, and they move in the wind
  const FARS = new Set(Object.keys(PLANTS).filter(n => n + '_far' in PLANTS)), LOW = /lavender|tallgrass|daisies|poppies/;
  const modelMat = (local, leaf) => MATS[local + '' + leaf] ||= leaf ? real(new T.MeshStandardMaterial({ vertexColors: true, map: leafT, alphaTest: .42, alphaToCoverage: true, roughness: .62, side: T.DoubleSide }), { local, lite: phone, baked: 'soft', sway: true, cards: true }) : real(new T.MeshStandardMaterial({ vertexColors: true, roughness: .62, side: T.DoubleSide }), { local, lite: phone, baked: 'soft' });
  const leafShade = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, map: leafT, alphaTest: .42, side: T.DoubleSide });
  function geoOf(n) { if (GEO[n]) return GEO[n]; const L = n in PLANTS, d = L ? PLANTS[n] : MODELS[n], PL = L ? PLANTPAL : PALETTE, ST_ = L ? 15 : 11, raw = b => Uint8Array.from(atob(b), c => c.charCodeAt(0)), b = raw(d.v), dv = new DataView(b.buffer), c = b.length / ST_, p = new Float32Array(c * 3), q = new Int8Array(c * 3), a = new Uint8Array(c), k = new Float32Array(c), cl = new Float32Array(c * 3), uv = L ? new Uint16Array(c * 2) : null, pc = PL.map(q => new T.Color(q[0]));
    for (let i = 0; i < c; i++) { const o = i * ST_; for (let j = 0; j < 3; j++) { p[i * 3 + j] = dv.getInt16(o + j * 2, true) * d.s; q[i * 3 + j] = dv.getInt8(o + 6 + j); } a[i] = b[o + 9]; const e = b[o + 10]; k[i] = PL[e][1]; pc[e].toArray(cl, i * 3); if (L) { uv[i * 2] = dv.getUint16(o + 11, true); uv[i * 2 + 1] = dv.getUint16(o + 13, true); } }
    const g = new T.BufferGeometry(), ix = raw(d.i).buffer; g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('normal', new T.BufferAttribute(q, 3, true)); g.setAttribute('ao', new T.BufferAttribute(a, 1, true)); g.setAttribute('kind', new T.BufferAttribute(k, 1)); g.setAttribute('color', new T.BufferAttribute(cl, 3)); if (L) g.setAttribute('uv', new T.BufferAttribute(uv, 2, true)); g.setIndex(new T.BufferAttribute(d.w ? new Uint32Array(ix) : new Uint16Array(ix), 1)); d.v = d.i = null; return GEO[n] = g; }
  const CELL = 70, RECS = [], inst = (n, m) => { const k = n + '|' + Math.floor(m.elements[12] / CELL) + '|' + Math.floor(m.elements[14] / CELL); PUT.has(k) || PUT.set(k, []); const l = PUT.get(k); RECS.push({ n, m, k, i: l.length }); l.push(m); };
  const mov = (n, k = 1) => { const m = new T.Mesh(geoOf(n), modelMat(true, thin(n))); m.scale.setScalar(k); m.castShadow = m.receiveShadow = true; return m; };
  const LOD = []; let lodX = 1e9, lodZ = 1e9;
  // far trees are drawn from a lighter model, and only things near the car throw a shadow
  // small things are not drawn when they would be only a few pixels high
  function lod(x, z) { if (hypot(x - lodX, z - lodZ) < 4) return; lodX = x; lodZ = z; const Q = STEPS[qi]; for (const o of LOD) { const d = hypot(max(abs(x - o.x) - CELL / 2, 0), max(abs(z - o.z) - CELL / 2, 0)), show = d < (o.low ? Q.see : o.size * Q.see), far = o.far && d > Q.trees; o.near.visible = show && !far; if (o.far) o.far.visible = show && far; o.near.castShadow = d < (qi > 1 ? 18 : 32) && !o.low; }
    for (const o of BITS) { const e = o.m.matrixWorld.elements; o.m.visible = hypot(x - e[12], z - e[14]) < o.r * Q.see; } }
  const BITS = [], CELLS = new Map();
  function flush() { for (const [k, l] of PUT) { const n = k.split('|')[0], m = new T.InstancedMesh(geoOf(n), modelMat(false, thin(n)), l.length); l.forEach((q, i) => m.setMatrixAt(i, q)); m.castShadow = m.receiveShadow = true; if (thin(n)) m.customDepthMaterial = leafShade; m.computeBoundingSphere(); m.boundingSphere.radius += 14; m.name = k; scene.add(m); const o = { near: m, x: (+k.split('|')[1] + .5) * CELL, z: (+k.split('|')[2] + .5) * CELL }; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); o.size = m.geometry.boundingSphere.radius * Math.max(...l.map(q => hypot(q.elements[0], q.elements[1], q.elements[2]))); CELLS.set(k, o); LOD.push(o);
      if (LOW.test(n)) o.low = 1; if (FARS.has(n)) { const f = o.far = new T.InstancedMesh(geoOf(n + '_far'), modelMat(false, true), l.length); l.forEach((q, i) => f.setMatrixAt(i, q)); f.castShadow = f.receiveShadow = false; f.computeBoundingSphere(); f.boundingSphere.radius += 14; f.visible = false; scene.add(f); } } }
  const W = pen(M0), hits = [], hit = (x, z, r) => hits.push([x, z, r]);

  // ---------- island ----------
  // The road leaves the plaza, crosses the river and splits in three: mobile games (left), skills and CV (middle), PC games (right).
  // All three meet again before the lighthouse. +x is on the left of a driver who comes from the plaza.
  const ss = (a, b, x) => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const Z0 = 31.6, ZJ = 96, ZK = 300, Z1 = 372, ZS = -6, ZE = 352;                 // road start, crossroads, roads meet, road end, land start and end
  const HW = z => 50 + 9 * (1 - ss(30, 90, z)) + 72 * ss(50, 112, z) * (1 - ss(282, 350, z)) + 3 * sin(z * .05) + 2 * sin(z * .11);   // half width of the island, the same in real.js
  const ST = z => { const d = HW(z + .5) - HW(z - .5); return Math.sqrt(1 + d * d); };
  const land = (x, z) => { const q = min(ZE, max(ZS, z)); return z === q ? (abs(x) - HW(q)) / ST(q) : hypot(x, z - q) - HW(q); };   // under 0 = on the island, 0 = waterline
  const side_ = [[0, ZJ], [34, 101], [60, 120], [72, 160], [72, 225], [60, 272], [34, 294], [0, ZK]];
  const NODE = { A: [0, Z0], J: [0, ZJ], K: [0, ZK], F: [0, Z1] };
  const EDGE = Object.fromEntries(Object.entries({ A: ['A', 'J', [[0, Z0], [0, 64], [0, ZJ]]], L: ['J', 'K', side_], R: ['J', 'K', side_.map(p => [-p[0], p[1]])], M: ['J', 'K', [[0, ZJ], [0, 114], [5, 145], [-5, 198], [5, 250], [0, 282], [0, ZK]]], E: ['K', 'F', [[0, ZK], [0, 336], [0, Z1]]] }).map(([id, [a, b, pts]]) => {
    const c = new T.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1])), false, 'centripetal'); c.arcLengthDivisions = 600; const L = c.getLength(), n = Math.round(L / 2), p = c.getSpacedPoints(n).map(q => [q.x, q.z]);
    return [id, { id, a, b, L, p, st: L / n, t: p.map((q, i) => { const u = p[max(0, i - 1)], v = p[min(n, i + 1)], l = hypot(v[0] - u[0], v[1] - u[1]); return [(v[0] - u[0]) / l, (v[1] - u[1]) / l]; }) }]; }));
  const EDGES = Object.values(EDGE);
  function nearest(x, z, only) { let b = null, d = 1e9; for (const e of only ? [only] : EDGES) for (let i = 0; i < e.p.length; i++) { const q = (e.p[i][0] - x) ** 2 + (e.p[i][1] - z) ** 2; if (q < d) { d = q; b = [e, i]; } } return { e: b[0], i: b[1], d: Math.sqrt(d), p: b[0].p[b[1]], t: b[0].t[b[1]] }; }
  const roadD = (x, z) => { const q = nearest(x, z), dx = x - q.p[0], dz = z - q.p[1], al = abs(dx * q.t[0] + dz * q.t[1]); return al > 1.6 ? q.d : abs(dx * q.t[1] - dz * q.t[0]); };
  const hub = (x, z) => min(hypot(x, z - ZJ), hypot(x, z - ZK), hypot(x, z - Z1));   // distance to the round places

  // where the screens stand: road, metres along it, side
  const PLACE = { rogue: ['R', 84, -1], autonomica: ['R', 132, -1], gambit: ['R', 180, -1], trenches: ['R', 228, -1], bananaclip: ['R', 206, 1], saniboy: ['L', 84, 1], liquid: ['L', 132, 1], balance: ['L', 180, 1], fuel: ['L', 228, 1], garage: ['M', 40, 1], skills: ['M', 82, -1], ai: ['M', 122, 1], cv: ['M', 160, -1] };
  for (const s of STOPS) { const q = PLACE[s.id], K = q ? 25 * PI / 180 : 0, D = q ? 22 : 19;
    if (!q) { Object.assign(s, { x: 0, z: Z1 + D, n: [0, -1], p: [0, Z1], e: EDGE.E, i: EDGE.E.p.length - 1 }); } else { const e = EDGE[q[0]], i = Math.round(q[1] / e.st), t = e.t[i], nl = [t[1], -t[0]], k = q[2]; s.n = [-k * nl[0] * cos(K) - t[0] * sin(K), -k * nl[1] * cos(K) - t[1] * sin(K)]; s.x = e.p[i][0] + k * nl[0] * D; s.z = e.p[i][1] + k * nl[1] * D;
      let best = 99; for (let u = 4; u < 40; u += .5) { const r = nearest(s.x + s.n[0] * u, s.z + s.n[1] * u, e); if (r.d < best) { best = r.d; s.p = r.p; s.e = e; s.i = r.i; } } }
    s.ry = atan2(s.n[0], s.n[1]); s.back = hypot(s.x - s.p[0], s.z - s.p[1]) + (s.id === 'garage' ? 13.5 : 15.5); }

  // small hills, kept away from the roads, the screens, the plaza and the beach
  const HX = -130, HZ = -72, HC = 3, HNX = 88, HNZ = 168, HG = new Float32Array(HNX * HNZ);
  for (let j = 0; j < HNZ; j++) for (let i = 0; i < HNX; i++) { const x = HX + i * HC, z = HZ + j * HC, l = -land(x, z); if (l < 14 || z < 60) continue;
    let k = ss(14, 34, l) * ss(62, 86, z) * ss(8, 25, roadD(x, z)) * ss(13, 30, hub(x, z)); for (const s of STOPS) k *= ss(23, 38, hypot(x - s.x - s.n[0] * 14, z - s.z - s.n[1] * 14)); if (k <= 0) continue;
    HG[j * HNX + i] = k * max(0, 2.9 + 1.8 * sin(x * .071 + z * .043 + 1) + 1.6 * sin(-x * .052 + z * .083 + 2.2) + .9 * sin(x * .13 + z * .11)); }
  const hgt = (x, z) => { const a = max(0, min(HNX - 1.001, (x - HX) / HC)), b = max(0, min(HNZ - 1.001, (z - HZ) / HC)), i = a | 0, j = b | 0, u = a - i, v = b - j, q = j * HNX + i; return (HG[q] * (1 - u) + HG[q + 1] * u) * (1 - v) + (HG[q + HNX] * (1 - u) + HG[q + HNX + 1] * u) * v; };

  { const n1 = 130, outline = off => { const p = []; for (let i = 0; i <= n1; i++) { const z = ZS + (ZE - ZS) * i / n1; p.push([HW(z) + off * ST(z), z]); } for (let i = 1; i < 26; i++) { const a = i / 26 * PI, r = HW(ZE) + off; p.push([cos(a) * r, ZE + sin(a) * r]); } for (let i = n1; i >= 0; i--) { const z = ZS + (ZE - ZS) * i / n1; p.push([-HW(z) - off * ST(z), z]); } for (let i = 1; i < 26; i++) { const a = PI + i / 26 * PI, r = HW(ZS) + off; p.push([cos(a) * r, ZS + sin(a) * r]); } return p; };
    const tri = (a, b, c, k) => { col.set(k); const up = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) > 0; for (const q of up ? [a, b, c] : [a, c, b]) { P.push(q[0], q[1], q[2]); if (q[3]) N.push(...q[3]); else N.push(0, 1, 0); C.push(col.r, col.g, col.b); } };
    const bands = [[-14, 0], [-10, 0], [-9, -.15], [0, -.7], [9, -3.5]], cols = ['#9cb655', '#f6dfa6', '#f6dfa6', '#efd394'], rows = bands.map(b => outline(b[0]).map(p => [p[0], b[1], p[1]])), n = rows[0].length;
    for (let j = 0; j < 4; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; tri(rows[j][i], rows[j + 1][i], rows[j + 1][k], cols[j]); tri(rows[j][i], rows[j + 1][k], rows[j][k], cols[j]); }
    const I = rows[0], g = '#8fb04a', MX = 64, vert = (i, m) => { const r = I[i], x = r[0] * (1 - 2 * m / MX), z = r[2], h = hgt(x, z), nx = hgt(x - 1.5, z) - hgt(x + 1.5, z), nz = hgt(x, z - 1.5) - hgt(x, z + 1.5), l = hypot(nx, 3, nz); return [x, h, z, [nx / l, 3 / l, nz / l]]; };
    let A_ = Array.from({ length: MX + 1 }, (_, m) => vert(0, m)); for (let i = 1; i <= n1; i++) { const B_ = Array.from({ length: MX + 1 }, (_, m) => vert(i, m)); for (let m = 0; m < MX; m++) { tri(A_[m], B_[m], B_[m + 1], g); tri(A_[m], B_[m + 1], A_[m + 1], g); } A_ = B_; }
    for (const [z, from] of [[ZE, n1], [ZS, 2 * n1 + 26]]) { const c = [0, 0, z]; for (let i = 0; i < 26; i++) tri(c, I[(from + i) % n], I[(from + i + 1) % n], g); } }
  function ribbon(pts, w0, w1, y, c) { col.set(c);
    for (let i = 0; i < pts.length - 1; i++) { const n = k => { const a = pts[max(0, k - 1)], b = pts[min(pts.length - 1, k + 1)], l = hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; };
      const n1 = n(i), n2 = n(i + 1), A = pts[i], B = pts[i + 1], q = [[A[0] + n1[0] * w0, A[1] + n1[1] * w0], [A[0] + n1[0] * w1, A[1] + n1[1] * w1], [B[0] + n2[0] * w1, B[1] + n2[1] * w1], [B[0] + n2[0] * w0, B[1] + n2[1] * w0]];
      for (const k of [0, 1, 2, 0, 2, 3]) { P.push(q[k][0], y, q[k][1]); N.push(0, 1, 0); C.push(col.r, col.g, col.b); } } }
  { for (let x = -66; x < 66; x += 3) { const e = q => 6.8 + 1.1 * sin(q * .17) + .6 * sin(q * .41 + 2), f = (x, s) => [x, .03, 44 + s * e(x)]; col.set('#dcb478'); if (land(x, 44) < -2 || land(x + 3, 44) < -2) for (const q of [f(x, -1), f(x, 1), f(x + 3, 1), f(x, -1), f(x + 3, 1), f(x + 3, -1)]) { P.push(...q); N.push(0, 1, 0); C.push(col.r, col.g, col.b); } }
    for (const e of EDGES) { ribbon(e.p, -5, 5, .06, '#fff3d6'); ribbon(e.p, -4.4, 4.4, .1, '#545b6e'); for (let i = 2; i < e.p.length - 3; i += 4) if (hub(...e.p[i]) > 14) ribbon([e.p[i], e.p[i + 1], e.p[i + 2]], -.13, .13, .14, '#ffe9b8'); }
    put(new T.CircleGeometry(17, 40), '#fff3d6', mat(0, .045, 16, 0, -PI / 2)); put(new T.CircleGeometry(16, 40), '#dcb478', mat(0, .07, 16, 0, -PI / 2));
    // round places: crossroads, where the roads meet, and the end
    for (const [z, r] of [[ZJ, 11], [ZK, 11], [Z1, 12]]) { put(new T.CircleGeometry(r, 40), '#fff3d6', mat(0, .055, z, 0, -PI / 2)); put(new T.CircleGeometry(r - .6, 40), '#545b6e', mat(0, .098, z, 0, -PI / 2)); } }

  // ---------- plants and houses ----------
  const grow = (n, x, z, k, r) => { inst(n, mat(x, hgt(x, z) - .05, z, rnd(0, 6.28), 0, 0, k * rnd(.96, 1.04), k * rnd(.92, 1.1), k)); if (r) hit(x, z, r * k); };
  function palm(x, z, k = 1) { grow(rnd() > .5 ? 'palmA' : 'palmB', x, z, k, .5); }
  function cypress(x, z, k = 1) { grow('cypress', x, z, k, .7); }
  function pine(x, z, k = 1) { grow(rnd() > .5 ? 'pineA' : 'pineB', x, z, k, .5); }
  function olive(x, z, k = 1) { grow('olive', x, z, k, .75); }
  function bush(x, z, k = 1) { const q = rnd(); grow(q < .38 ? 'bushA' : q < .7 ? 'bushC' : 'bushB', x, z, k * .95); }
  function dry(x, z, k = 1) { grow(rnd() > .45 ? 'agave' : 'pear', x, z, k * rnd(.8, 1.15), .7); }
  const patch = (n, x, z, c, r, k = 1) => { for (let i = 0; i < c; i++) { const a = rnd(0, 6.28), q = r * Math.sqrt(rnd()); grow(n, x + cos(a) * q, z + sin(a) * q, k * rnd(.8, 1.2)); } };
  function house(n, x, z, ry, k = 1) { inst(n, mat(x, 0, z, ry, 0, 0, k)); hit(x, z, { houseA: 5.2, houseB: 5.8, houseC: 4.6, houseD: 5 }[n] * k); }
  house('houseA', -13, -16, .3); house('houseB', -2, -24, 0); house('houseC', 9, -15, -.25); house('houseD', 20, -24, -.5); house('houseD', -25, -25, .6); house('houseA', 5, -38, .1); house('houseB', -14, -39, .2, .9);
  for (const [x, z, r] of [[-15.6, 9, .9], [15.6, 9, -.9 + PI], [-15.6, 24, 2.3], [15.6, 24, -2.3]]) { inst('street', mat(x, 0, z, atan2(-x, 16 - z))); hit(x, z, .35); }
  for (const x of [-11.5, 11.5]) { inst('bench', mat(x, 0, 4.6, atan2(-x, 11.4), 0, 0, 1.15)); hit(x, 4.6, 1); }
  for (const p of [[-20, 3, 1.1], [21, 2, 1.2], [-17, 27, 1], [18, 28, 1.05], [-7, -9, .9], [16, -9, 1]]) palm(...p);
  // flowers climb and stand by the village houses
  for (const [x, z, k] of [[-17.6, -12.2, 1.3], [-8.4, -13.4, 1.1], [3.4, -20.2, 1.4], [-7.2, -20.4, 1.2], [5.2, -11.8, 1.1], [13.4, -12, 1.2], [15.4, -21.8, 1.3], [24.6, -20, 1.2], [-21, -22.4, 1.2]]) grow('bushA', x, z, k); olive(-22, 14, 1.15); olive(22.5, 15.5, 1.1);

  // ---------- football corner ----------
  put(new T.PlaneGeometry(22, 15), '#8fb64f', mat(35, .05, 5, 0, -PI / 2));
  for (const [w, d, x, z] of [[22, .2, 35, -2.5], [22, .2, 35, 12.5], [.2, 15, 24, 5], [.2, 15, 46, 5], [.2, 8, 41, 5]]) W.box(w, .02, d, '#fff', x, .07, z);
  for (const z of [1.5, 8.5]) { W.cyl(.13, .13, 3, '#fff', 45, 1.5, z); hit(45, z, .3); W.cyl(.08, .08, 3.4, '#e8eef4', 46.2, 1.4, z, 6, 0, -.55); }
  W.cyl(.13, .13, 7.2, '#fff', 45, 3, 5, 8, PI / 2);

  // ---------- jump ramp ----------
  const ramp = { x: -34, z: 14, h: PI * .82, L: 11, w: 6.5, H: 2.7 };
  { const B = pen(mat(ramp.x, 0, ramp.z, ramp.h)), a = Math.atan(ramp.H / ramp.L), l = hypot(ramp.H, ramp.L);
    B.box(ramp.w, .3, l, '#e9573f', 0, ramp.H / 2 - .12, ramp.L / 2, 0, -a);
    for (let i = 0; i < 3; i++) { const t = (i + .8) / 3.6; for (const s of [-1, 1]) B.box(1.9, .06, .5, '#fff', s * .75, ramp.H * t + .1, ramp.L * t, s * .6, -a); }
    B.box(ramp.w - .4, ramp.H - .3, .3, '#b43a27', 0, (ramp.H - .3) / 2, ramp.L - .3); }
  const ground = (x, z) => { const dx = x - ramp.x, dz = z - ramp.z, l = dx * sin(ramp.h) + dz * cos(ramp.h), w = dx * cos(ramp.h) - dz * sin(ramp.h); return l > 0 && l < ramp.L && abs(w) < ramp.w / 2 ? l / ramp.L * ramp.H : hgt(x, z); };

  // ---------- stops ----------
  performance.mark('land');
  const load = new T.LoadingManager(), tex = new T.TextureLoader(load), spin = [];
  let ready = 0;
  UI.load(.82, 'Building the island'); load.onProgress = (u, n, t) => UI.load(.82 + .08 * n / t);
  const lam = (c, o, k = 0) => real(new T.MeshStandardMaterial({ color: c, roughness: .62, ...o }), { local: true, lite: phone, kind: k });
  function sign(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; const go = () => { const g = c.getContext('2d'); if (RTL) g.direction = 'rtl'; draw(g, w, h); t.needsUpdate = true; }; go(); if (document.fonts) document.fonts.load('60px Lalezar', RTL ? 'aعب' : 'a').then(go).catch(() => {}); return t; }
  const fit = (g, s, w, size) => { do { g.font = `${size}px Lalezar, sans-serif`; size -= 4; } while (g.measureText(s).width > w && size > 10); };
  const mesh = (g, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; return o; };

  // ---------- props per game ----------  A(name, x, z, turn, size, height) puts a Blender model at the stop
  function hanger(G, x, things) { // a plank on two ropes that swings under a wooden frame
    const g = new T.Group(), r = mov('ropes'), p = new T.Group(); g.position.set(x, 8.55, .3); g.add(r); p.position.y = -6.8; p.add(mov('plank')); things(p); g.add(p); G.add(g); spin.push(t => { g.rotation.z = sin(t * 1.1) * .05; p.rotation.z = sin(t * 1.1 + .6) * .07; }); }
  const turned = (pts, m) => { const o = new T.Mesh(new T.LatheGeometry(pts.map(q => new T.Vector2(q[0], q[1])), 28), m); o.castShadow = true; return o; };
  const PROPS = {
    rogue(A, G, block) { for (const [n, x, z, r, f] of [['towerA', -13, -3, .06, 3.4], ['towerB', -19.4, -1, .14, 3.4], ['towerC', 13, -3, -.06, 3.4], ['towerD', 19.4, -1, -.14, 3.4], ['towerE', -14.4, 4.2, .1, 2.5]]) { A(n, x, z, r); block(x, z, f); }
      for (const s of [-1, 1]) { A('street', s * 9.2, 5, -s * .8); block(s * 9.2, 5, .35); } A('ammo', 14.2, 3.6, -.3, .9); block(14.2, 3.6, 1); },
    autonomica(A, G, block) { A('cabin', -13, -2, .12); block(-13, -2, 4.3); A('crate', -8.7, 4, .2, 1.6); A('crate', -10.6, 4.4, -.1, 1.45); A('crate', -9.6, 4.2, .4, 1.25, 1.6); A('barrel', -12.4, 4.4, 0, 1.35); block(-9.7, 4.2, 1.9); block(-12.4, 4.4, .8);
      A('conveyor', 12.5, 4); A('crate', 10.8, 4, .1, 1.05, 1.29); A('crate', 13.6, 4, .35, .95, 1.29); block(10.5, 4, 1.3); block(13, 4, 1.3); block(15.4, 4, 1.2); A('barrel', 17.4, 3.2, 0, 1.3); block(17.4, 3.2, .8);
      A('turbine', 14, -3); block(14, -3, 1.1); const g = mov('rotor'); g.position.set(14, 9.17, -2.38); G.add(g); spin.push(t => { g.rotation.z = -t * 1.1; }); },
    bananaclip(A, G, block) { // a rack of pool balls and a big round bomb
      const ball = (n, c, x, y, z, r) => { const t = sign(512, 256, (g, W, H) => { g.fillStyle = c; g.fillRect(0, 0, W, H); g.fillStyle = '#fff'; g.beginPath(); g.arc(W / 4, H / 2, 46, 0, 7); g.fill(); g.fillStyle = '#12151c'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '66px Lalezar, sans-serif'; g.fillText(n, W / 4, H / 2 + 5); }), m = mesh(new T.SphereGeometry(r, 32, 20), lam('#ffffff', { map: t, roughness: .18 }), x, y, z); m.castShadow = true; G.add(m); };
      const R = 1.25, C = ['#f2b51d', '#2559e0', '#d8321f', '#6b3fa8', '#e8702a', '#14161c'], N = [1, 2, 3, 4, 5, 8]; [[-R * 2, 0], [0, 0], [R * 2, 0], [-R, 1], [R, 1], [0, 2]].forEach(([x, q], i) => ball(N[i], C[i], -13 + x, .06 + R + q * R * 1.732, 1.4, R)); for (const s of [-1, 0, 1]) block(-13 + s * R * 2, 1.4, R);
      const b = new T.Group(), dark = lam('#1b1e27', { roughness: .3 }); b.position.set(13, 2.2, .8); b.rotation.z = -.35; const add = (g, m, x, y, z) => { const o = mesh(g, m, x, y, z); o.castShadow = true; b.add(o); return o; }; add(new T.SphereGeometry(2.15, 36, 24), dark, 0, 0, 0); add(new T.CylinderGeometry(.62, .62, .6, 24), lam('#4a5060', { roughness: .4 }), 0, 2.2, 0); add(new T.TubeGeometry(new T.CatmullRomCurve3([[0, 2.4, 0], [.1, 3.1, 0], [.6, 3.5, 0], [1.2, 3.4, 0]].map(p => new T.Vector3(...p))), 20, .12, 8), lam('#c9a26a'), 0, 0, 0);
      const sp = add(new T.SphereGeometry(.26, 14, 10), new T.MeshBasicMaterial({ color: new T.Color(3, 1.7, .5), toneMapped: false }), 1.24, 3.4, 0); sp.castShadow = false; spin.push(t => sp.scale.setScalar(1 + sin(t * 17) * .22 + sin(t * 29) * .15)); G.add(b); block(13, .8, 2.2); A('crate', 9.4, 4.4, .3, 1.1); block(9.4, 4.4, .9); A('crate', 17.4, 3.4, -.2, 1.2); block(17.4, 3.4, 1); },
    trenches(A, G, block) { A('ruinL', -13, -1, .1); A('ruinR', 13, -1, -.1); for (const x of [-13, 13]) for (const q of [-2.4, 0, 2.4]) block(x + q, -1, 1.3);
      A('ammo', -10.6, 4, .2, 1.25); A('ammo', -13, 4.4, -.25, 1.1); A('ammo', -10.7, 4, .5, .9, 1.25); A('sandbags', -15.6, 3.2, .3, 1.25); block(-12, 4, 2.1); block(-15.6, 3.2, 1.7); A('sandbags', 16, 3.6, -.3, 1.25); block(16, 3.6, 1.7); A('barrel', 18, 1.6, 0, 1.4); block(18, 1.6, .8);
      A('target', 10, 4.2, -.1); A('target', 12.8, 4.4, .1, .9); block(10, 4.2, .6); block(12.8, 4.4, .6); },
    gambit(A, G, block) { for (const s of [-1, 1]) A('chessfloor', s * 13, 0);
      for (const [n, x, z, k] of [['rook_b', -14, -3, 1.05], ['queen_b', -12, -1, 1.12], ['pawn_r', -16, 1, .98], ['pawn_r', -12, 3, .98], ['queen_r', 14, -3, 1.12], ['pawn_r', 12, -1, .98], ['rook_b', 16, 1, 1.05], ['pawn_b', 12, 3, .98], ['pawn_b', -10, 1, .98], ['rook_r', 10, -3, 1.05]]) A(n, x, z, 0, k, .5); block(-13, 0, 4.9); block(13, 0, 4.9); },
    saniboy(A, G, block) { const vir = (n, x, y, z, r, o) => { const g = mov(n, r); g.position.set(x, y, z); G.add(g); spin.push(t => { g.position.y = y + sin(t * 1.5 + o) * .5; g.rotation.y = sin(t * .8 + o) * .35; g.rotation.z = sin(t + o) * .12; }); };
      vir('virusO', -12.8, 5, 1, 2.3, 0); vir('virusG', 13.4, 6, -1, 2, 2); vir('virusR', -17.4, 3, 4, 1.15, 4); A('spray', 11.8, 4.6, -.25); block(11.8, 4.6, 1.6); },
    liquid(A, G, block) { for (const x of [-13, 13]) { A('gallows', x, .3); for (const s of [-1, 1]) block(x + s * 4, .3, .6); }
      const glass = lam('#dff2ff', { transparent: true, opacity: .26, roughness: .04, depthWrite: false, side: T.DoubleSide }), cork = lam('#a5673a', {}, 5);
      const jar = (p, x, w, h, c, f) => { const r = w / 2, g = new T.Group(), out = [[0, .02], [r * .9, .02], [r, .12], [r, h * .74], [r * .82, h * .86], [r * .5, h * .93], [r * .5, h * 1.06], [r * .58, h * 1.08]], y = h * .72 * f + .06; g.position.set(x, .16, 0); const gl = turned(out, glass); gl.castShadow = false; gl.renderOrder = 3; g.add(turned([[0, .06], [r * .84, .06], [r * .92, .15], [r * .92, y], [0, y]], lam(c, { roughness: .12 })), gl, turned([[0, h * .98], [r * .46, h * .98], [r * .52, h * 1.2], [0, h * 1.2]], cork)); p.add(g); };
      hanger(G, -13, p => { jar(p, -2, 1.8, 2.4, '#d8321f', .85); jar(p, .1, 1.7, 1.7, '#2559e0', .75); jar(p, 2.1, 1.6, 2.9, '#e8268f', .6); }); hanger(G, 13, p => { jar(p, -2, 1.8, 1.8, '#2fb35a', .8); jar(p, .1, 1.75, 2.8, '#ffb514', .65); jar(p, 2.1, 1.5, 1.7, '#23b9c9', .85); }); },
    balance(A, G, block) { A('gallows', -13, .3); for (const s of [-1, 1]) block(-13 + s * 4, .3, .6);
      hanger(G, -13, p => { for (const [n, x, k] of [['sofa', -1.7, 1], ['fridge', .75, 1], ['dresser', 2.5, 1]]) { const m = mov(n, k); m.position.set(x, .16, 0); p.add(m); } });
      A('truck', 13, -.6, -.12); block(13, -2.4, 2.4); block(13, 0, 2.4); block(13, 2.6, 2.2); A('crate', 9.6, 4.6, .3, 1.2); A('crate', 9.5, 4.6, .1, 1, 1.2); block(9.6, 4.6, 1); A('sofa', 17.4, 3.4, -.5); block(17.4, 3.4, 1.4); },
    fuel(A, G, block) { ['sofa', 'yellow', 'red', 'green'].forEach((c, i) => { const x = [-16.5, -12, 12, 16.5][i]; A('pump_' + c, x, 2, 0, 1.12); block(x, 2, 1.7); }); for (const s of [-1, 1]) { A('canopy', s * 14.2, -.2); for (const q of [-3.6, 3.6]) block(s * 14.2 + q, -1.2, .5); } A('cone', -9.2, 5.4); A('cone', 9.2, 5.4); A('tyre', 19.4, 4.6); A('tyre', 19.4, 4.6, .3, 1, .58); block(19.4, 4.6, 1); },
    garage(A, G, block, lift) { // open workshop with a car on the lift, tyres, drums and cones on the right
      A('workshop', -14, 0); for (const s of [-1, 1]) for (const z of [-3, 3]) block(-14 + s * 4.4, z, .4); block(-14, -3, 3.6); block(-14, .4, 2.6); lift(-14, 1.42, .1);
      for (const [x, z, n] of [[10.5, 1, 4], [12.5, .2, 3], [11.7, 2.7, 2]]) { for (let i = 0; i < n; i++) A('tyre', x + sin(i * 5) * .05, z, i * 1.3, 1, i * .585); block(x, z, 1); }
      [['drum_blue', 15, -1], ['drum_yellow', 16.7, -.2], ['drum_red', 15.7, 1.1]].forEach(([n, x, z]) => { A(n, x, z, x); block(x, z, .8); }); for (let i = 0; i < 4; i++) A('cone', 9.4 + i * 2.4, 5.4, i); },
    skills(A, G, block, _, pic) { A('server', -10.6, -1, .12); A('server', -12.8, -1.2, .05); A('server', -15, -1.2, -.02); block(-12.8, -1.1, 3.1); A('gamepad', -13, 4.4, .25, 1.05, 1.75); block(-13, 4.4, 2.2); A('bigphone', 11.4, -.6, -.14, 1.15); block(11.4, -.6, 1.7); A('clip', 15.6, .6, -.3, 1.05); block(15.6, .6, 1.6); A('hatchC', 12.2, 5, 1.2); block(12.2, 5, 1.9); A('cone', 9.4, 5.6); A('cone', 15.2, 5.4, 1); },
    ai(A, G, block) { const r = mov('robot', 1.5); r.position.set(-12.6, 0, .6); r.rotation.y = .3; G.add(r); block(-12.6, .6, 2); spin.push(t => { r.position.y = abs(sin(t * 1.6)) * .22; r.rotation.y = .3 + sin(t * .7) * .3; }); A('server', -16.8, -1.4, .15); block(-16.8, -1.4, 1.3); A('crate', -9.4, 4.6, .3, 1.1); block(-9.4, 4.6, .9);
      A('desk', 12.6, .6, -.2, 1.35); block(12.4, .9, 2.4); block(12, 2.4, 1.3); const q = mov('robot', .8); q.position.set(16.8, 0, 2.6); q.rotation.y = -.5; G.add(q); block(16.8, 2.6, 1.1); spin.push(t => { q.position.y = abs(sin(t * 2.1 + 1)) * .16; }); },
    cv(A, G, block) { A('desk', -13, .8, .22, 1.35); block(-13.6, 1.2, 2.4); block(-11.9, 2.4, 1.3); A('cabinet', -17.2, -.8, .1, 1.3); A('cabinet', -15.4, -1.2, .05, 1.3); block(-16.3, -1, 1.7); A('clip', 11.6, .4, -.18, 1.25); block(11.6, .4, 1.9); A('cabinet', 15.4, .2, -.2, 1.3); block(15.4, .2, 1.1); A('crate', 9.4, 4.8, .3, 1.1); block(9.4, 4.8, .9); A('bench', 15, 4.6, -.25, 1.3); block(15, 4.6, 1.3); },
    contact(A, G, block) { A('lighthouse', 14, -2); block(14, -2, 3.3); A('mailbox', -11, 4, .1); block(-11, 4, 1); A('pier', -14, -16); A('barrel', -13, -10.4, 0, 1.1, .4); A('crate', -15, -11, .3, 1, .4); A('bench', -15.4, 3.4, .3, 1.3); block(-15.4, 3.4, 1.2);
      const b = mov('boat', 1.25); b.position.set(-9.2, -.55, -26); G.add(b); spin.push(t => { b.position.y = -.55 + sin(t * 1.3) * .14; b.rotation.z = sin(t) * .07; }); }
  };

  // the garage screen shows the setup and the last ten seconds of speed
  const BC = document.createElement('canvas'), BG = BC.getContext('2d'), trace = new Array(100).fill(0); BC.width = 1024; BC.height = 640; let BT;
  function board() { BT = new T.CanvasTexture(BC); BT.colorSpace = T.SRGBColorSpace; BT.anisotropy = 4; paintBoard(); if (document.fonts) document.fonts.load('60px Lalezar', RTL ? 'aعب' : 'a').then(paintBoard).catch(() => {}); return BT; }
  function paintBoard() { const g = BG; g.direction = RTL ? 'rtl' : 'ltr'; g.fillStyle = '#07305f'; g.fillRect(0, 0, 1024, 640); g.textBaseline = 'middle';
    TUNE.forEach(([k, n], i) => { const y = 78 + i * 82, v = UI.setup[k]; g.font = '56px Lalezar, sans-serif'; g.fillStyle = '#fff'; const bx = RTL ? 154 : 400; lead(g, n, 50, y + 4); g.fillStyle = '#ffffff2e'; g.fillRect(bx, y - 20, 470, 40); g.fillStyle = '#ff5a3c'; g.fillRect(RTL ? bx + 470 * (1 - v) : bx, y - 20, 470 * v, 40); g.fillStyle = '#ffe9b8'; g.textAlign = RTL ? 'left' : 'right'; g.fillText(Math.round(v * 100), RTL ? 44 : 980, y + 4); });
    g.fillStyle = '#ffffff1c'; g.fillRect(50, 420, 930, 180); g.beginPath(); trace.forEach((v, i) => g.lineTo(50 + i * 930 / 99, 594 - min(1, v / 42) * 165)); g.strokeStyle = '#ffe9b8'; g.lineWidth = 8; g.lineJoin = 'round'; g.stroke(); g.font = '40px Lalezar, sans-serif'; g.fillStyle = '#ffffffc0'; lead(g, tr_('Speed'), 70, 450); if (BT) BT.needsUpdate = true; }

  // ---------- build the stops ----------
  const lead = (g, t, x, y, W = 1024) => { g.textAlign = RTL ? 'right' : 'left'; g.fillText(t, RTL ? W - x : x, y); }; // text that starts at the reading side
  const same_ = (g, l, w) => { let z = 46; do { g.font = `${z -= 2}px Lalezar, sans-serif`; } while (z > 20 && l.some(q => g.measureText(q[1]).width > w)); return g.font; };
  const lifts = [], lamps = [];
  STOPS.forEach((s, i) => {
    const { x, z, ry } = s;
    const at = mat(x, 0, z, ry), A = (n, lx, lz, r = 0, k = 1, y = 0) => inst(n, at.clone().multiply(mat(lx, y, lz, r, 0, 0, k))), G = new T.Group(); G.position.set(x, 0, z); G.rotation.y = ry; scene.add(G); s.G = G; s.at = at;
    const w = s.w = (lx, lz) => [x + lx * cos(ry) + lz * sin(ry), z - lx * sin(ry) + lz * cos(ry)], block = (lx, lz, q) => { hit(...w(lx, lz), q); hits[hits.length - 1].b = 1; };
    // screen: a steel billboard from Blender
    A('board', 0, 0);
    for (let q = -7; q <= 7; q += 2.8) block(q, -.6, 1.5);
    let t; if (s.img) { t = tex.load(s.img); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; }
    else if (s.id === 'garage') t = board();
    else if (s.id === 'skills') t = sign(1024, 640, (g, W, H) => { g.fillStyle = '#07305f'; g.fillRect(0, 0, W, H); g.textAlign = 'left'; g.textBaseline = 'middle'; SKILLS.slice(0, 5).forEach(([k, v], i) => { const y = 74 + i * 122; g.fillStyle = '#ffe9b8'; g.font = '56px Lalezar, sans-serif'; lead(g, k, 48, y); g.fillStyle = '#fff'; g.font = same_(g, SKILLS.slice(0, 5), W - 96); lead(g, v, 48, y + 50); }); });
    else if (s.id === 'ai') t = sign(1024, 640, (g, W, H) => { g.fillStyle = '#d8321f'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffe9b8'; g.fillRect(0, 0, W, 124); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#0b2340'; g.font = '80px Lalezar, sans-serif'; lead(g, tr_('How I work with AI'), 48, 70); AI.forEach(([k, v], i) => { const y = 180 + i * 122; g.fillStyle = '#ffe9b8'; g.font = '56px Lalezar, sans-serif'; lead(g, k, 48, y); g.fillStyle = '#fff'; g.font = same_(g, AI, W - 96); lead(g, v, 48, y + 50); }); });
    else if (s.id === 'cv') t = sign(1024, 640, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#d8321f'; g.fillRect(0, 0, W, 128); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = '76px Lalezar, sans-serif'; lead(g, tr_('Senior Unity developer'), 48, 70); JOBS.forEach(([y_, r], i) => { const y = 176 + i * 70; g.fillStyle = '#0a4c9c'; g.font = '46px Lalezar, sans-serif'; lead(g, y_, 48, y); g.fillStyle = '#0b2340'; g.font = same_(g, JOBS.map(j => [0, j[1]]), W - 390); lead(g, r, 330, y); }); });
    else t = sign(1024, 640, (g, W, H) => { g.fillStyle = '#d8321f'; g.fillRect(0, 0, W, H); g.fillStyle = '#ffe9b8'; g.fillRect(0, H * .72, W, H * .28); g.fillStyle = '#fff'; g.textAlign = 'center'; fit(g, 'Fuel Jam', W * .8, 260); g.fillText('Fuel Jam', W / 2, H * .5); g.fillStyle = '#0b2340'; g.font = '70px Lalezar, sans-serif'; g.fillText(tr_('In development'), W / 2, H * .9); });
    if (s.id === 'contact') { t.repeat.set(1, .6475); t.offset.set(0, .3); }
    G.add(mesh(new T.PlaneGeometry(13.5, 8.44), new T.MeshBasicMaterial({ map: t, toneMapped: false }), 0, 7, .17));
    // the video sits just in front of the picture and fades in while the car is parked
    if (s.video) { s.film = mesh(new T.PlaneGeometry(13.5, 8.44), new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false, transparent: true, opacity: 0, depthWrite: false }), 0, 7, .2); s.film.castShadow = false; s.film.visible = false; G.add(s.film); }
    const nm = { contact: tr_('Let’s talk'), ai: tr_('AI workflow'), cv: tr_('Work history and CV') }[s.id] || s.name;
    G.add(mesh(new T.PlaneGeometry(13.5, 1.7), new T.MeshBasicMaterial({ toneMapped: false, map: sign(1024, 129, (g, W, H) => { g.fillStyle = '#fdfaf2'; g.fillRect(0, 0, W, H); g.fillStyle = '#0a4c9c'; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, nm, W * .9, 120); g.fillText(nm, W / 2, H * .56); }) }), 0, 1.6, .02));
    // parking spot on the road
    put(new T.RingGeometry(3.1, 3.6, 40), '#ffd91a', mat(s.p[0], .16, s.p[1], 0, -PI / 2));
    // a paved place under the screen and a path to the road
    { const F = pen(mat(x, 0, z, ry)), d = hypot(x - s.p[0], z - s.p[1]); if (s.id !== 'contact') { F.box(35, .05, 9, '#e9d6ae', 0, .02, 4.2); F.box(4.6, .05, d - 13, '#e9d6ae', 0, .02, 8.7 + (d - 13) / 2); } }
    PROPS[s.id](A, G, block, (lx, y, lz) => lifts.push([G, lx, y, lz]));
  });

  // plants close to every screen, so no stop looks empty
  for (const s of STOPS) if (s.id !== 'contact') for (const [lx, lz, f, k] of [[-24, -5, pine, 1.05], [24, -5, pine, 1], [-21.5, 3.4, bush, 1.15], [21.5, 3.4, bush, 1.15], [-9.1, -4.8, cypress, 1.05], [9.1, -4.8, cypress, 1.15], [-26, 1.5, olive, 1], [26, 1.5, olive, 1], [-5.5, -5, bush, 1.4], [5.5, -5, bush, 1.4], [-18, -6.8, bush, 1.5], [18, -6.8, bush, 1.5], [0, -8, palm, 1.15], [-13.5, -8.5, cypress, 1.1], [13.5, -8.5, olive, 1.1]]) { const [x, z] = s.w(lx + rnd(-.6, .6), lz + rnd(-.6, .6)); if (land(x, z) > -11 || hits.some(h => hypot(x - h[0], z - h[1]) < h[2] + .7 * k)) continue; f(x, z, k * rnd(.9, 1.1)); }

  // ---------- road signs ----------
  const plate = (o, t, w, h, x, y, z) => { const p = mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, toneMapped: false }), x, y, z); p.castShadow = false; o.add(p); };
  const BR = { L: [tr_('Mobile games'), '#d8321f', '#fff'], M: [tr_('Skills, AI, CV'), '#0a4c9c', '#fff'], R: [tr_('Steam and PC'), '#ffc414', '#0b2340'], E: [tr_('Contact'), '#0a4c9c', '#fff'] };
  const arrow = (g, x, y, r, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); for (const [u, v] of [[0, -1], [.85, -.1], [.32, -.1], [.32, 1], [-.32, 1], [-.32, -.1], [-.85, -.1]]) g.lineTo(u * r, v * r); g.fill(); g.restore(); };
  { const G = new T.Group(); G.position.set(0, 0, 74); G.rotation.y = PI; scene.add(G); inst('gantry', mat(0, 0, 74, PI)); for (const s of [-1, 1]) hit(s * 8.6, 74, 1);
    [['L', -1, 'Saniboy, Liquid Balance'], ['M', 0, tr_('And the garage')], ['R', 1, 'Driving Rogue, Autonomica']].forEach(([id, k, sub]) => plate(G, sign(620, 320, (g, W, H) => { const [n, bg, fg] = BR[id]; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textBaseline = 'middle'; arrow(g, k > 0 ? W - 80 : 80, H * .5, 62, k * PI / 2); g.textAlign = 'center'; const cx = k > 0 ? (W - 150) / 2 : (W + 150) / 2; fit(g, n, W - 190, 96); g.fillText(n, cx, H * .42); fit(g, sub, W - 190, 44); g.fillText(sub, cx, H * .74); }), 4.84, 2.5, k * 5.3, 6.9, .54)); }
  for (const [id, fromStart] of [['L', 1], ['R', 1], ['M', 1], ['L', 0], ['R', 0], ['M', 0], ['E', 1]]) { const e = EDGE[id], i = fromStart ? Math.round(23 / e.st) : e.p.length - 1 - Math.round(23 / e.st), d = fromStart ? 1 : -1, t = [e.t[i][0] * d, e.t[i][1] * d], x = e.p[i][0] - t[1] * 7.6, z = e.p[i][1] + t[0] * 7.6, ry = atan2(-t[0], -t[1]) - .22, G = new T.Group(); G.position.set(x, 0, z); G.rotation.y = ry; scene.add(G); inst('signpost', mat(x, 0, z, ry)); hit(x, z, 1.2);
    plate(G, sign(620, 256, (g, W, H) => { const [n, bg, fg] = BR[id]; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; fit(g, n, W * .88, 130); g.fillText(n, W / 2, H * .55); }), 3.86, 1.56, 0, 3.05, .2); }

  // ---------- scatter ----------
  const spot = () => { const z = rnd(ZS - 42, ZE + 36), h = HW(min(ZE, max(ZS, z))); return [rnd(-h, h), z]; };
  const inView = (x, z) => STOPS.some(s => { const dx = x - s.x, dz = z - s.z, l = dx * s.n[0] + dz * s.n[1], q = abs(dx * s.n[1] - dz * s.n[0]); return l > -4 && l < 46 && q < 23; });
  // street lamps along the roads
  for (const e of EDGES) for (let i = Math.round(10 / e.st), k = 0; i < e.p.length - 4; i += Math.round(9 / e.st)) for (const d of k % 2 ? [1, -1] : [-1, 1]) { const t = e.t[i], x = e.p[i][0] + d * t[1] * 6.1, z = e.p[i][1] - d * t[0] * 6.1; if (abs(z - 44) < 9 || inView(x, z) || hub(x, z) < 12 || hits.some(h => hypot(x - h[0], z - h[1]) < h[2] + 1) || lamps.some(q => hypot(q[0] - x, q[1] - z) < 17)) continue; const a = atan2(-d * t[1], d * t[0]); inst('street', mat(x, 0, z, a)); hit(x, z, .3); lamps.push([x, z, a]); k++; break; }
  const free = (x, z, m) => { if (abs(z - 44) < 9 + m) return false; if (land(x, z) > -12) return false; if (abs(x) < 7 && z > 10 && z < 34) return false; if (hypot(x, z - 16) < 19 + m) return false; if (x > 20 && x < 50 && z > -6 && z < 16) return false; if (hypot(x - ramp.x, z - ramp.z) < 24) return false; if (hub(x, z) < 15) return false; for (const s of STOPS) { const dx = x - s.x, dz = z - s.z, l = dx * s.n[0] + dz * s.n[1]; if (hypot(dx, dz) < 20 || (l > 0 && l < 60 && abs(dx * s.n[1] - dz * s.n[0]) < 13 + l * .13)) return false; } for (const h of hits) if (hypot(x - h[0], z - h[1]) < h[2] + 2.2 + m) return false; return roadD(x, z) >= 7.5 + m; };
  for (let i = 0, k = 0; i < 6500 && k < 330; i++) { const [x, z] = spot(); if (!free(x, z, .6)) continue; k++; const t = rnd(), coast = land(x, z) > -27, h = hgt(x, z);
    if (coast) t < .42 ? palm(x, z, rnd(.85, 1.25)) : t < .72 ? dry(x, z, 1.1) : t < .86 ? pine(x, z, rnd(.8, 1.05)) : bush(x, z, rnd(.9, 1.4));
    else if (h > 1.6) t < .40 ? pine(x, z, rnd(.85, 1.25)) : t < .62 ? cypress(x, z, rnd(.8, 1.35)) : t < .84 ? olive(x, z, rnd(.85, 1.2)) : bush(x, z, rnd(.9, 1.6));
    else t < .27 ? olive(x, z, rnd(.85, 1.25)) : t < .44 ? cypress(x, z, rnd(.8, 1.4)) : t < .58 ? pine(x, z, rnd(.85, 1.15)) : t < .68 ? palm(x, z, rnd(.8, 1.15)) : t < .74 ? dry(x, z) : bush(x, z, rnd(.9, 1.6)); }
  for (let i = 0; i < 46; i++) { const [x, z] = spot(); if (!free(x, z, .8)) continue; const k = rnd(.5, 1.3); inst('rock' + i % 3, mat(x, hgt(x, z) - .25, z, rnd(0, 6), 0, 0, k)); hit(x, z, k); }
  const open_ = (x, z) => abs(z - 44) > 8 && land(x, z) < -16 && hypot(x, z - 16) > 18.5 && hub(x, z) > 13 && !(x > 23 && x < 47 && z > -4 && z < 14) && roadD(x, z) > 6.4 && !STOPS.some(s => { const dx = x - s.x, dz = z - s.z, l = dx * s.n[0] + dz * s.n[1], q = abs(dx * s.n[1] - dz * s.n[0]); return (l > -4 && l < 10 && q < 19) || (l > 0 && l < 26 && q < 3); });
  // wild flowers and tall grass grow in patches, lavender follows the road, reeds stand in the river
  const some = (n, x, z, c, r, k) => { for (let i = 0; i < c; i++) { const a = rnd(0, 6.28), q = r * Math.sqrt(rnd()), u = x + cos(a) * q, v = z + sin(a) * q; if (open_(u, v)) grow(n, u, v, k * rnd(.8, 1.2)); } };
  for (let i = 0; i < 130; i++) { const [x, z] = spot(), t = i % 13; some(t < 5 ? 'tallgrass' : t < 9 ? 'daisies' : 'poppies', x, z, phone ? 6 : 12, rnd(2, 5), t < 5 ? 1 : 1.05); }
  for (const e of EDGES) for (let i = 8, k = 0; i < e.p.length - 8; i += 11, k++) { const d = k % 2 ? 1 : -1; for (let q = 0; q < 6; q++) { const p = e.p[min(e.p.length - 1, i + (q >> 1))], t = e.t[i], u = p[0] + d * t[1] * (7 + q % 2 * .8) + rnd(-.3, .3), v = p[1] - d * t[0] * (7 + q % 2 * .8) + rnd(-.3, .3); if (open_(u, v)) grow('lavender', u, v, rnd(.85, 1.15)); } }
  for (let x = -60; x < 60; x += rnd(1.1, 3.4)) for (const s of [-1, 1]) if (abs(x) > 8 && land(x, 44) < -4 && rnd() < .72) { const z = 44 + s * (5 + 1.1 * sin(x * .17) * .9 + rnd(-.4, .9)); inst('reeds', mat(x, -.05, z, rnd(0, 6), 0, 0, rnd(.75, 1.2))); }
  for (let i = 0; i < 60; i++) { const k = rnd(.6, 1.9), z = rnd(ZS, ZE), x = (i % 2 ? 1 : -1) * (HW(z) + rnd(-3, 5)); inst('rock' + i % 3, mat(x, -.75, z, rnd(0, 6), 0, 0, k * 1.35, k * rnd(1.2, 2), k * 1.35)); }
  flush();
  { // cut into pieces of 60 m along the road, so only what is on screen is drawn
    const M = real(new T.MeshStandardMaterial({ vertexColors: true, roughness: .62 }), { lite: phone }), box = new Map(); for (let i = 0; i < P.length; i += 9) { const k = Math.floor((P[i + 2] + P[i + 5] + P[i + 8]) / 210) * 100 + Math.floor((P[i] + P[i + 3] + P[i + 6]) / 240); let b = box.get(k); if (!b) box.set(k, b = [[], [], []]); for (let q = i; q < i + 9; q++) { b[0].push(P[q]); b[1].push(N[q]); b[2].push(C[q]); } }
    for (const b of box.values()) { const g = new T.BufferGeometry(); ['position', 'normal', 'color'].forEach((n, i) => g.setAttribute(n, new T.Float32BufferAttribute(b[i], 3))); const kd = new Float32Array(b[2].length / 3); for (let i = 0; i < kd.length; i++) kd[i] = kindOf(b[2][i * 3], b[2][i * 3 + 1], b[2][i * 3 + 2]); g.setAttribute('kind', new T.BufferAttribute(kd, 1)); const m = new T.Mesh(g, M); m.castShadow = m.receiveShadow = true; scene.add(m); } }

  // ---------- sea and clouds ----------
  const far_ = [];   // clouds follow the car, or it would reach them
  { const g = new T.PlaneGeometry(1400, 1400); g.rotateX(-PI / 2); const s = new T.Mesh(g, seaMat()); s.position.set(0, -.75, 190); scene.add(s); }
  let clouds;   // round clouds of the toy picture
  { const g = new T.InstancedMesh(new T.SphereGeometry(1, 12, 9), cloudMat(), 60); for (let i = 0; i < 12; i++) { const a = i / 12 * PI * 2 + rnd(-.2, .2), r = rnd(210, 330), y = rnd(48, 105); for (let k = 0; k < 5; k++) { const q = rnd(7, 14); g.setMatrixAt(i * 5 + k, mat(cos(a) * r + (k - 2) * 10 * -sin(a), y + (k % 2) * 3, sin(a) * r + (k - 2) * 10 * cos(a), 0, 0, 0, q, q * .6, q)); } } scene.add(g); far_.push(g); clouds = g; }

  // ---------- river ----------
  const FORD = [44, 5.4, .2], river = makeRiver(scene, R, FORD, 512);

  // ---------- name blocks you can crash into ----------
  const FONT = { S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'], M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'], A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'], T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'], I: ['111', '010', '010', '010', '010', '010', '111'] };
  const cubes = [], K = .9; { let x = 0; const word = 'SMATI', total = [...word].reduce((n, c) => n + FONT[c][0].length + 1, -1); for (const c of word) { FONT[c].forEach((row, r) => [...row].forEach((b, i) => { if (b === '1') cubes.push({ hx: (x + i - total / 2 + .5) * K, hy: (6 - r + .5) * K, hz: 9 }); })); x += FONT[c][0].length + 1; } }
  const blocks = new T.InstancedMesh(new T.BoxGeometry(K * .97, K * .97, K * .97), lam('#fff'), cubes.length); blocks.castShadow = blocks.receiveShadow = true; blocks.frustumCulled = false; scene.add(blocks);
  cubes.forEach((c, i) => { Object.assign(c, { x: c.hx, y: c.hy, z: c.hz, vx: 0, vy: 0, vz: 0, r: new T.Euler(), w: [0, 0, 0], live: 0, t: 0 }); blocks.setColorAt(i, col.set('#d8321f')); blocks.setMatrixAt(i, mat(c.x, c.y, c.z)); });

  // ---------- ball ----------
  const ball = mesh(new T.SphereGeometry(.85, 20, 14), real(new T.MeshStandardMaterial({ roughness: .5, map: (() => { const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 128); g.fillStyle = '#1b2438'; for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) { g.beginPath(); for (let k = 0; k < 5; k++) g.lineTo(x * 43 + (y % 2 ? 21 : 0) + cos(k * 1.257) * 11, y * 34 + 14 + sin(k * 1.257) * 10); g.fill(); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; })() }), { local: true, lite: true, kind: 0 }), 34, .85, 5); scene.add(ball);
  const bv = V(0, 0, 0); let goalAt = -9;

  // ---------- moving grass ----------
  // blades stand in a square that travels with the camera; a map tells them the height of the ground and where nothing grows
  const GW = 260, GH = 480, G0 = [-130, -72]; let grass;
  { const px = new Uint16Array(GW * GH * 4), hf = T.DataUtils.toHalfFloat, m = new Float32Array(GW * GH), at = (x, z) => (Math.floor(z - G0[1])) * GW + Math.floor(x - G0[0]);
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const x = G0[0] + i + .5, z = G0[1] + j + .5; m[j * GW + i] = land(x, z) < -14.5 && abs(z - 44) > 8.6 && hypot(x, z - 16) > 17.6 && hub(x, z) > 12.6 && !(x > 23.4 && x < 46.6 && z > -3 && z < 13) ? 1 : 0; }
    const stamp = (x, z, r) => { for (let b = -Math.ceil(r); b <= r + 1; b++) for (let a = -Math.ceil(r); a <= r + 1; a++) if (hypot(a, b) <= r) { const k = at(x + a, z + b); if (k >= 0 && k < m.length) m[k] = 0; } };
    for (const e of EDGES) for (const p of e.p) stamp(p[0], p[1], 5.6); for (const h of hits) if (h[2] > .55) stamp(h[0], h[1], h[2] * .85); stamp(ramp.x + sin(ramp.h) * 5.5, ramp.z + cos(ramp.h) * 5.5, 6);
    for (const s of STOPS) if (s.id !== 'contact') { const d = hypot(s.x - s.p[0], s.z - s.p[1]); for (let a = -17.5; a <= 17.5; a += .6) for (let b = -.4; b <= 8.8; b += .6) { const [x, z] = s.w(a, b); m[at(x, z)] = 0; } for (let b = 8; b < d; b += .6) for (let a = -2.3; a <= 2.3; a += .6) { const [x, z] = s.w(a, b); m[at(x, z)] = 0; } }
    for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i, x = G0[0] + i + .5, z = G0[1] + j + .5; px[k * 4] = hf(hgt(x, z)); px[k * 4 + 1] = hf(m[k]); px[k * 4 + 3] = hf(1); }
    const tx = new T.DataTexture(px, GW, GH, T.RGBAFormat, T.HalfFloatType); tx.minFilter = tx.magFilter = T.LinearFilter; tx.needsUpdate = true;
    const g = new T.InstancedBufferGeometry(), v = [], ix = []; for (let k = 0; k < (qi > 1 ? 4 : 5); k++) { const a = k * 2.4 + .3, c = cos(a), s = sin(a), ox = cos(a * 1.7) * .16, oz = sin(a * 1.7) * .16, lx = cos(a * 3.1) * .16, lz = sin(a * 3.1) * .16; const H = .72 + .28 * sin(k * 2.7), A0 = [ox - c * .034, 0, oz - s * .034], B0 = [ox + c * .034, 0, oz + s * .034], A1 = [ox + lx * .38 - c * .026, H * .56, oz + lz * .38 - s * .026], B1 = [ox + lx * .38 + c * .026, H * .56, oz + lz * .38 + s * .026], E = [ox + lx * 1.25, H, oz + lz * 1.25]; ix.push(...[0, 1, 3, 0, 3, 2, 2, 3, 4].map(i => i + v.length / 3)); v.push(...A0, ...B0, ...A1, ...B1, ...E); } g.setIndex(ix);
    g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); const NG = 32000, o = new Float32Array(NG * 3); for (let i = 0; i < o.length; i++) o[i] = random(); g.setAttribute('aO', new T.InstancedBufferAttribute(o, 3)); g.instanceCount = NG;
    const U = { tGr: { value: tx }, uGc: { value: new T.Vector2() }, uGs: { value: phone ? 50 : 92 }, uCarG: { value: new T.Vector3() } };
    grass = new T.Mesh(g, real(new T.MeshStandardMaterial({ color: '#86a845', roughness: .7, side: T.DoubleSide }), { lite: true, kind: 18, blades: U })); grass.frustumCulled = false; grass.receiveShadow = true; grass.U = U; grass.all = NG; scene.add(grass); }

  // ---------- life: gulls, sailing boats, traffic ----------
  const gulls = (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([0, 0, .5, 0, 0, -.35, 1.05, 0, -.1, 1.05, 0, -.1, 0, 0, -.35, 1.9, 0, -.45, 0, 0, .5, -1.05, 0, -.1, 0, 0, -.35, -1.05, 0, -.1, -1.9, 0, -.45, 0, 0, -.35, .13, -.05, .2, 0, 0, .75, -.13, -.05, .2, .13, -.05, .2, -.13, -.05, .2, 0, .02, -.75], 3)); g.computeVertexNormals();
    const M = new T.MeshBasicMaterial({ color: 0xffe9dc, side: T.DoubleSide, fog: false }); M.onBeforeCompile = s => { s.uniforms.uT = RU.uT; s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nfloat ph=float(gl_InstanceID)*1.7,fl=sin(uT*(6.+mod(ph,2.))+ph)*smoothstep(-.4,.5,sin(uT*.6+ph));transformed.y+=abs(position.x)*(fl*.42+.12);`); };
    const m = new T.InstancedMesh(g, M, 18); m.frustumCulled = false; scene.add(m); return m; })();
  const flock = V(0, 0, 30), boats = Array.from({ length: 5 }, (_, i) => { const m = mov('boat', 1.7); scene.add(m); return { m, a: i * 1.256 + .4, r: 1 + (i % 3) * .1 }; });
  const LOOP = (() => { const ok = p => min(hypot(p[0], p[1] - ZJ), hypot(p[0], p[1] - ZK)) > 10, p = EDGE.L.p.filter((q, i) => i % 3 === 0 && ok(q)).concat(EDGE.R.p.filter((q, i) => i % 3 === 0 && ok(q)).reverse()), c = new T.CatmullRomCurve3(p.map(q => V(q[0], 0, q[1])), true, 'centripetal'); c.arcLengthDivisions = 900; return { c, L: c.getLength() }; })();
  const traffic = Array.from({ length: phone ? 4 : 7 }, (_, i) => { const m = mov(['hatchA', 'hatchB', 'hatchC'][i % 3]); scene.add(m); return { m, d: i * LOOP.L / (phone ? 4 : 7) * .98 + 30, dir: i % 2 ? 1 : -1, v: 11, off: 2.2, x: 0, z: -999, h: 0 }; });
  // a car that was hit: it slides, spins and tumbles, stays a while, then drives on
  function shove(c, vx, vz, sp, side = 0) { const f = c.free ||= { y: .1, rx: 0, rz: 0, vx: 0, vy: 0, vz: 0, wx: 0, wy: 0, wz: 0 }; f.t = 0; f.vx = vx; f.vz = vz; f.vy = max(f.vy, min(9, sp * .2)); f.wy = side * sp * .16 + rnd(-1, 1); f.wx = sp > 17 ? rnd(-1, 1) * sp * .12 : 0; f.wz = sp > 13 ? (rnd() < .5 ? -1 : 1) * sp * rnd(.08, .24) : 0; }
  function wreck(c, dt) { const f = c.free; f.t += dt; f.vy -= 24 * dt; f.y += f.vy * dt; c.x += f.vx * dt; c.z += f.vz * dt; c.h += f.wy * dt; f.rx += f.wx * dt; f.rz += f.wz * dt; const up = abs(cos(f.rx) * cos(f.rz)), g = hgt(c.x, c.z) + .1 + (cos(f.rz) * cos(f.rx) < 0 ? 1.5 : 0) + (1 - up) * .9;
    if (f.y <= g) { f.y = g; f.vy = f.vy < -4 ? -f.vy * .28 : 0; const q = exp(-dt * 1.9); f.vx *= q; f.vz *= q; const w = exp(-dt * 3.2); f.wy *= w; f.wx *= w; f.wz *= w; for (const k of ['rx', 'rz']) f[k] += (Math.round(f[k] / PI) * PI - f[k]) * min(1, dt * 5); }
    const sp = hypot(f.vx, f.vz); if (sp > 3) { for (const h of near_(c.x, c.z)) { const ex = c.x - h[0], ez = c.z - h[1], q = hypot(ex, ez), m = h[2] + 1.1; if (q > m || q < .001 || h[3]?.st) continue; if (h[3] && sp > 5) { smash(h[3], f.vx, f.vz, sp); f.vx *= .8; f.vz *= .8; } else { c.x = h[0] + ex / q * m; c.z = h[1] + ez / q * m; const vn = (f.vx * ex + f.vz * ez) / q; if (vn < 0) { f.vx -= 1.5 * vn * ex / q; f.vz -= 1.5 * vn * ez / q; } } }
      for (const o of traffic) if (o !== c && sp > 5) { const ex = o.x - c.x, ez = o.z - c.z, q = hypot(ex, ez); if (q < 2.6 && q > .01) { shove(o, ex / q * sp * .7, ez / q * sp * .7, sp * .7, rnd(-1, 1)); f.vx *= .5; f.vz *= .5; snd('thud', .7); } } }
    if (land(c.x, c.z) > -2) { f.vx *= .8; f.vz *= .8; }
    c.m.position.set(c.x, f.y, c.z); c.m.rotation.set(f.rx, c.h, f.rz, 'YXZ'); const far = hypot(S.x - c.x, S.z - c.z); if (f.t > 6 && far > 70 || f.t > 26 && far > 16) { c.free = null; c.v = 0; c.m.rotation.set(0, c.h, 0); } }
  function life(dt, t) {
    flock.x += (S.x - flock.x) * min(1, dt * .25); flock.z += (S.z + 18 - flock.z) * min(1, dt * .25); for (let i = 0; i < 18; i++) { const a = t * (.16 + (i % 4) * .035) * (i % 2 ? 1 : -1) + i * 2.4, r = 16 + (i * 7) % 34, y = 15 + (i * 5) % 14 + sin(t * .5 + i) * 1.6; gulls.setMatrixAt(i, mat(flock.x + cos(a) * r, y, flock.z + sin(a) * r, i % 2 ? -a : PI - a, 0, i % 2 ? -.3 : .3, .9)); } gulls.instanceMatrix.needsUpdate = true; gulls.visible = night < .5;
    for (const b of boats) { b.a += dt * .012; const c = cos(b.a), s = sin(b.a); b.m.position.set(c * 172 * b.r, -.62 + sin(t * 1.1 + b.a * 9) * .16, 172 + s * 262 * b.r); b.m.rotation.set(sin(t * .8 + b.a) * .04, atan2(-s * 172, c * 262), sin(t * .9 + b.a * 5) * .07); }
    for (const c of traffic) { if (c.free) { wreck(c, dt); continue; } const dx = S.x - c.x, dz = S.z - c.z, fx = sin(c.h), fz = cos(c.h), ah = dx * fx + dz * fz, la = abs(dx * fz - dz * fx), near_ = hypot(dx, dz); let v = 12, off = 2.2; if (near_ < 30) { off = 3.45; v = 8; } if (ah > 0 && ah < 8 && la < 2.05) v = 0;
      for (const o of traffic) if (o !== c && !o.free && o.dir === c.dir) { const g = ((o.d - c.d) * c.dir + LOOP.L * 2) % LOOP.L; if (g < 9) v = min(v, o.v * .8); }
      c.v += (v - c.v) * min(1, dt * (v < c.v ? 5 : 1.2)); c.off += (off - c.off) * min(1, dt * 1.6); c.d = (c.d + c.v * c.dir * dt + LOOP.L) % LOOP.L; const p = LOOP.c.getPointAt(c.d / LOOP.L), g = LOOP.c.getTangentAt(c.d / LOOP.L), tx = g.x * c.dir, tz = g.z * c.dir; c.x = p.x - tz * c.off; c.z = p.z + tx * c.off; c.h = atan2(tx, tz); c.m.position.set(c.x, .1, c.z); c.m.rotation.y = c.h; }
  }

  // ---------- night ----------
  let night = 0, nightTo = 0; const dayC = new T.Color(0xffa65f), moonC = new T.Color(0x8fa8ff);
  const pools = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(.35, '#8a8a8a'); g.addColorStop(1, '#000'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); const q = new T.PlaneGeometry(1, 1); q.rotateX(-PI / 2); const m = new T.InstancedMesh(q, new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), color: 0xffa94d, transparent: true, opacity: 0, blending: T.AdditiveBlending, depthWrite: false, fog: false }), lamps.length + STOPS.length); lamps.forEach(([x, z, a], i) => m.setMatrixAt(i, mat(x + sin(a) * 1.6, .19, z + cos(a) * 1.6, 0, 0, 0, 13))); STOPS.forEach((s, i) => { const [x, z] = s.w(0, 5); m.setMatrixAt(lamps.length + i, mat(x, .2, z, s.ry, 0, 0, 26, 1, 17)); }); m.visible = false; m.renderOrder = 1; scene.add(m); return m; })();
  function nightStep(dt) { if (night === nightTo && nightStep.done) return; nightStep.done = night === nightTo; night += Math.sign(nightTo - night) * min(abs(nightTo - night), dt * .8); const n = night * night * (3 - 2 * night); RU.uN.value = n; sun.color.copy(dayC).lerp(moonC, n); sun.intensity = 9.4 + (1.5 - 9.4) * n; skyLight(.55 + (.2 - .55) * n); scene.environmentIntensity = .36 + (.06 - .36) * n; pools.material.opacity = n * .62; pools.visible = n > .02; }
  UI.night = on => { nightTo = (on === undefined ? !nightTo : on) ? 1 : 0; if (nightTo && toy) UI.look(false); const b = document.getElementById('nightB'); b.setAttribute('aria-pressed', !!nightTo); b.querySelector('span').textContent = tr_(nightTo ? 'Day' : 'Night'); b.setAttribute('aria-label', tr_(nightTo ? 'Day' : 'Night')); };
  document.getElementById('nightB').onclick = e => { UI.night(); e.currentTarget.blur(); };

  // ---------- hidden golden gamepads, one behind each game ----------
  const GAMES = STOPS.filter(s => ['R', 'L'].includes(PLACE[s.id]?.[0])), store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} } };
  const got = new Set((store.get('smati-pads') || '').split(',').filter(k => GAMES.some(s => s.id === k)));
  const pads = GAMES.map((s, i) => { let best = null; for (const [lx, lz] of [[-3.5, -9], [4, -10], [0, -12], [-13, -9.5], [13, -9.5], [-7, -12], [8, -12.5]].slice(i % 5).concat([[0, -9], [-20, -10], [20, -10], [-12, -11], [12, -11]])) { const [x, z] = s.w(lx, lz); if (land(x, z) < -7 && !hits.some(h => hypot(x - h[0], z - h[1]) < h[2] + 1.9)) { best = [x, z]; break; } } const [x, z] = best || s.w(27, 4), m = mov('token', .5); m.position.set(x, hgt(x, z) + 1.7, z); scene.add(m); m.visible = !got.has(s.id); return { s, m, x, z, y: hgt(x, z) + 1.7 }; });
  const chip = () => { document.getElementById('foundN').textContent = `${got.size}/${pads.length}`; };

  // ---------- everything small enough can break ----------
  // Trees, lamps and towers fall over, lighter things fly away. They are moved inside their own instanced mesh, so nothing new has to be drawn. They come back when the car is far away.
  const TALL = /^(palm|pine|cypress|olive|street|tower|agave|pear)/, LOOSE = /^(crate|barrel|ammo|cone|tyre|drum_|bench|sofa|pawn_|rook_|queen_|cabinet|server|target|sandbags|sand|clip|mailbox|desk|hatchC|pump_|bush|conveyor|spray|gamepad|rock)/, FLAT = /^(chessfloor|pier|bush|lavender|tallgrass|daisies|poppies|reeds)/, LEAFY = /^(palm|pine|cypress|olive|bush)/, live = new Set(), GR = new Map(), GRC = 8, gk = (a, b) => a * 1000 + b;
  { const own = [], V0 = V(0, 0, 0), V1 = V(0, 0, 0), stay = []; for (const c of RECS) { const e = c.m.elements, x = e[12], y = e[13], z = e[14], k = hypot(e[0], e[1], e[2]); if (!TALL.test(c.n) && !LOOSE.test(c.n)) { if (!FLAT.test(c.n)) stay.push([x, z]); continue; } if (c.n.startsWith('rock') && (k > 1.02 || y < -.6 || land(x, z) > -10) || land(x, z) > 0) { stay.push([x, z]); continue; }
      const g = geoOf(c.n); if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, half = max(-b.min.x, b.max.x, -b.min.z, b.max.z) * k, tall = b.max.y * hypot(e[4], e[5], e[6]), T_ = { c, x, y, z, k, w: min(half, 2.2), h: max(.15, tall / 2), tall: TALL.test(c.n), leafy: LEAFY.test(c.n), st: 0 }, old = hits.find(h => !h.b && !h[3] && hypot(h[0] - x, h[1] - z) < .25);
      if (c.n === 'street') { const l = lamps.findIndex(q => hypot(q[0] - x, q[1] - z) < .1); if (l >= 0) T_.lamp = l; } if (old) old[3] = T_; else own.push([x, z, T_.tall ? min(half, /^tower/.test(c.n) ? 3 : .5) : half * (T_.leafy ? .45 : .8), T_]); }
    // the old round walls stay only where something solid stands
    for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (h.b && own.some(o => hypot(o[0] - h[0], o[1] - h[1]) < h[2] + .3) && !stay.some(q => hypot(q[0] - h[0], q[1] - h[1]) < h[2] + .8)) hits.splice(i, 1); } hits.push(...own);
    for (const h of hits) { const m = h[2] + 1.5; for (let a = Math.floor((h[0] - m) / GRC); a <= Math.floor((h[0] + m) / GRC); a++) for (let b = Math.floor((h[1] - m) / GRC); b <= Math.floor((h[1] + m) / GRC); b++) { const k = gk(a, b); GR.has(k) || GR.set(k, []); GR.get(k).push(h); } } }
  const NONE = [], near_ = (x, z) => GR.get(gk(Math.floor(x / GRC), Math.floor(z / GRC))) || NONE;
  const m1 = new T.Matrix4(), m2 = new T.Matrix4(), qa = new T.Quaternion(), qb_ = new T.Quaternion(), va = V(0, 0, 0), up_ = V(0, 0, 0);
  function show_(o, m) { const c = CELLS.get(o.c.k); for (const q of [c.near, c.far]) if (q) { q.setMatrixAt(o.c.i, m); q.instanceMatrix.needsUpdate = true; } }
  function smash(o, vx, vz, sp) { if (o.st) return; o.st = 1; o.t = 0; o.sleep = 0; live.add(o); const l = hypot(vx, vz) || 1, g = hgt(o.x, o.z);
    if (o.tall) { o.ax = vz / l; o.az = -vx / l; o.a = 0; o.wa = .5 + sp * .055; o.sx = vx * .12; o.sz = vz * .12; o.px = o.pz = 0; if (o.lamp >= 0) { pools.setMatrixAt(o.lamp, m1.makeScale(0, 0, 0)); pools.instanceMatrix.needsUpdate = true; } }
    else { const w = o.w > 1.3 ? .55 : 1; o.q = new T.Quaternion(); o.p = V(o.x, o.y + o.h, o.z); o.v = V(vx * rnd(.7, 1.15) * w + rnd(-2, 2), (2 + sp * .2) * w + rnd(0, 1.5), vz * rnd(.7, 1.15) * w + rnd(-2, 2)); o.r = V(rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)).multiplyScalar(w); }
    if (o.leafy) { const f = vfx.play('leaves', { x: o.x, y: g - (o.h > 2 ? 0 : 2.6), z: o.z }, { size: min(1, .35 + o.h * .14) }); setTimeout(() => f?.stop?.(), 420); } for (let i = 0; i < 4; i++) puff(o.x, g + .4, o.z, 1.2); snd(o.leafy && o.h < 1.5 ? 'land' : 'wood', min(1, .35 + sp / 24)); }
  function debris(dt) { for (const o of live) { o.t += dt; const g = hgt(o.x, o.z);
      if (o.tall) { if (o.a < 1.5 && !o.sleep) { o.wa += (1.1 + 5.5 * sin(o.a)) * dt; o.a += o.wa * dt; const q = exp(-dt * 2); o.sx *= q; o.sz *= q; o.px += o.sx * dt; o.pz += o.sz * dt; if (o.a >= 1.5) { if (o.wa > .7) { for (let i = 1; i < 5; i++) puff(o.x + o.az * -i * o.h * .45, g + .4, o.z + o.ax * i * o.h * .45, 1.4); if (o.wa > 1.5) snd('thud', .5); o.a = 1.499; o.wa *= -.2; } else { o.a = 1.5; o.sleep = 1; } }
          qa.setFromAxisAngle(va.set(o.ax, 0, o.az), o.a); m1.makeRotationFromQuaternion(qa).setPosition(o.x + o.px, o.y + .12 * sin(o.a), o.z + o.pz); m2.copy(o.c.m).setPosition(0, 0, 0); show_(o, m1.multiply(m2)); } }
      else { const hitCar = o.t > .5 && abs(S.v) > 4 && hypot(o.p.x - S.x, o.p.z - S.z) < o.w * .7 + 1.4 && o.p.y - S.y < 2.4; if (hitCar) { const sp = abs(S.v); o.sleep = 0; o.t = 0; o.v.set(sin(S.h) * S.v * rnd(.8, 1.2) + rnd(-2, 2), 2 + sp * .18, cos(S.h) * S.v * rnd(.8, 1.2) + rnd(-2, 2)); o.r.set(rnd(-7, 7), rnd(-5, 5), rnd(-7, 7)); snd('wood', min(1, .25 + sp / 30)); }
        if (!o.sleep) { o.v.y -= 26 * dt; o.p.addScaledVector(o.v, dt); const w = o.r.length(); if (w > .01) o.q.premultiply(qa.setFromAxisAngle(va.copy(o.r).divideScalar(w), w * dt)); up_.set(0, 1, 0).applyQuaternion(qb_.copy(o.q).invert()); const fl = hgt(o.p.x, o.p.z) + abs(up_.x) * o.w + abs(up_.y) * o.h + abs(up_.z) * o.w;
          if (o.p.y < fl) { o.p.y = fl; o.v.y = o.v.y < -3 ? -o.v.y * .3 : 0; const q = exp(-dt * 4); o.v.x *= q; o.v.z *= q; o.r.multiplyScalar(exp(-dt * 7)); const ax = abs(up_.x) > abs(up_.y) && abs(up_.x) > abs(up_.z) ? 'x' : abs(up_.y) > abs(up_.z) ? 'y' : 'z', sg = Math.sign(up_[ax]) || 1; va.set(0, 0, 0); va[ax] = sg; va.applyQuaternion(o.q); qa.setFromUnitVectors(va, up_.set(0, 1, 0)); qb_.identity().slerp(qa, min(1, dt * 7)); o.q.premultiply(qb_); if (o.t > 1.2 && o.v.lengthSq() < .05 && w < .1) o.sleep = 1; }
          m1.makeRotationFromQuaternion(o.q).setPosition(o.p); m2.copy(o.c.m).setPosition(0, -o.h, 0); show_(o, m1.multiply(m2)); } }
      if (o.t > 12 && hypot(S.x - o.x, S.z - o.z) > 75 && (o.tall || hypot(S.x - o.p.x, S.z - o.p.z) > 60)) { o.st = 0; live.delete(o); show_(o, o.c.m); if (o.lamp >= 0) { pools.setMatrixAt(o.lamp, pool0[o.lamp]); pools.instanceMatrix.needsUpdate = true; } } } }
  const pool0 = lamps.map((_, i) => { const m = new T.Matrix4(); pools.getMatrixAt(i, m); return m; });
  // what the car touches. auto = the car drives itself on its line: it breaks what is in the way and never stops
  function bump(dt, gas, auto) { if (S.y - hgt(S.x, S.z) > 3) return; const sp = abs(S.v), vx = sin(S.h) * S.v, vz = cos(S.h) * S.v, fast = sp > 5.5;
    for (const h of near_(S.x, S.z)) { const o = h[3]; if (o && o.st) continue; const dx = S.x - h[0], dz = S.z - h[1], d = hypot(dx, dz), m = h[2] + 1.25; if (d >= m || d < .001) continue; if (o && o.y - S.y > 3) continue;
      if (o && (fast || auto || o.leafy && o.h < 1.5)) { smash(o, vx, vz, max(4, sp)); if (!auto) S.v *= o.leafy && o.h < 1.5 ? .97 : o.tall ? .88 : o.w > 1.2 ? .82 : .92; continue; } if (auto) continue;
      S.x = h[0] + dx / d * m; S.z = h[1] + dz / d * m; if (gas) S.h += (cos(S.h) * dx - sin(S.h) * dz >= 0 ? 1 : -1) * dt * 1.6; const into = -(sin(S.h) * dx + cos(S.h) * dz) / d * Math.sign(S.v || 1); if (into > .35) { if (sp > 6) { for (let i = 0; i < 6; i++) puff(S.x - dx / d, .6, S.z - dz / d, 1.2); snd('thud', min(1, sp / 18)); } S.v *= -.28 * into; } }
    for (const c of traffic) { const dx = c.x - S.x, dz = c.z - S.z, d = hypot(dx, dz); if (d > 2.75 || d < .001 || (c.free && c.free.y - S.y > 2)) continue; const nx = dx / d, nz = dz / d, into = vx * nx + vz * nz; if (into > 2.5) { const k = min(1, into / 10); shove(c, vx * .75 + nx * into * .55, vz * .75 + nz * into * .55, sp, Math.sign(cos(S.h) * dx - sin(S.h) * dz) || 1); c.x = S.x + nx * 2.8; c.z = S.z + nz * 2.8; if (!auto) S.v *= 1 - .3 * k; snd('thud', min(1, .4 + sp / 20)); vfx.play('dust', { x: S.x + nx * 1.5, y: hgt(S.x, S.z) + .2, z: S.z + nz * 1.5 }, { size: 1 }); B3.p[1] -= k * 1.2; } else if (!auto) { S.x = c.x - nx * 2.75; S.z = c.z - nz * 2.75; } } }

  // ---------- the car ----------
  const car = new T.Group(), hull = new T.Group(); car.add(hull); hull.name = 'hull'; scene.add(car); const wheels = [], flames = []; let flag;
  { // the car comes from Blender (car.py): one geometry per material, with baked shade
    const raw = (b, A) => new A(Uint8Array.from(atob(b), c => c.charCodeAt(0)).buffer), M = {
      paint: ['#d8321f', .27, .12, 19], cream: ['#fff0d0', .5, 0, 0], glass: ['#1d2c42', .06, .2, 11], dark: ['#262a35', .62, 0, 0], rubber: ['#23252c', .9, 0, 9], chrome: ['#e6ebf2', .14, 1, 0], steel: ['#8f95a3', .34, .85, 0], lamp: ['#fff1c4', .3, 0, 7], tail: ['#e81206', .3, 0, 7], gold: ['#ffc414', .32, .55, 0], teal: ['#1f8f86', .8, 0, 0], trim: ['#ffffff', .55, 0, 0, 'car_trim'], inside: ['#ffffff', .85, 0, 17, 'car_in'], lights: ['#ffffff', .12, .1, 0, 'car_trim'] }, mats = {}, pic = n => { const t = tex.load(`img/${n}.webp`); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }, pics = {}; M.paint[4] = 'car_body';
    const part = src => { const g = new T.Group(); for (const [n, d] of Object.entries(src)) { const geo = new T.BufferGeometry(), q = raw(d.p, Int16Array), pos = new Float32Array(q.length); q.forEach((v, i) => { pos[i] = v / 8000; }); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(raw(d.q, Int8Array), 3, true)); geo.setAttribute('ao', new T.BufferAttribute(raw(d.a, Uint8Array), 1, true)); if (d.t) geo.setAttribute('uv', new T.BufferAttribute(raw(d.t, Uint16Array), 2, true)); geo.setIndex(new T.BufferAttribute(raw(d.i, Uint16Array), 1));
      const [c, ro, me, k, p] = M[n]; const m = new T.Mesh(geo, mats[n] ||= real(new T.MeshStandardMaterial({ color: c, roughness: ro, metalness: me, side: p ? T.DoubleSide : T.FrontSide, ...(p ? { map: pics[p] ||= pic(p) } : {}), ...(n === 'glass' ? { transparent: true, opacity: .62, depthWrite: false } : {}) }), { local: true, lite: phone, kind: k, baked: true })); m.castShadow = n !== 'inside' && n !== 'glass'; m.receiveShadow = n !== 'glass'; if (n === 'glass') m.renderOrder = 4; g.add(m); } return g; };
    for (const [G, x, y, z] of lifts) { const c = new T.Group(), p = part(CAR.hull); c.add(p); for (const a of [-1, 1]) for (const b of [1.48, -1.508]) { const m = part(CAR.wheel); m.position.set(a * .92, .46, b); if (a < 0) m.rotation.y = PI; c.add(m); } c.position.set(x, y, z); G.add(c); }
    hull.add(part(CAR.hull)); const chrome = lam('#dfe5ee', { roughness: .2, metalness: .9 });
    for (const x of [-.92, .92]) for (const z of [1.48, -1.508]) { const p = new T.Group(), w = new T.Group(), m = part(CAR.wheel); p.position.set(x, .52, z); if (x < 0) m.rotation.y = PI; w.add(m); p.add(w); car.add(p); wheels.push({ p, w, front: z > 0 }); }
    // flames at the exhausts, and a flag that the sun shines through
    for (const s of [-1, 1]) for (const [r, l, c, k] of [[.12, 1.5, 0xff6a1c, 3.2], [.07, 1, 0xfff0b0, 7]]) { const f = new T.Mesh(new T.ConeGeometry(r, l, 10, 1, true), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false, fog: false })); f.geometry.translate(0, l / 2, 0); f.rotation.x = -PI / 2; f.position.set(s * .58, .45, -2.45); f.visible = false; hull.add(f); flames.push(f); }
    const pole = mesh(new T.CylinderGeometry(.018, .026, 1.9, 6), chrome, .60, 3.02, -1.3); hull.add(pole); const g = new T.PlaneGeometry(1.35, .74, 14, 4); g.translate(.675, 0, 0); const c = document.createElement('canvas'); c.width = 256; c.height = 136; const x = c.getContext('2d'); x.fillStyle = '#ffbe1a'; x.fillRect(0, 0, 256, 136); x.fillStyle = '#d8321f'; x.fillRect(0, 0, 256, 12); x.fillRect(0, 124, 256, 12); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '900 104px Arial Black, sans-serif'; x.fillText('H', 128, 72); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace;
    flag = new T.Mesh(g, real(new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .8 }), { local: true, lite: phone, kind: 6 })); flag.position.set(.60, 3.57, -1.32); flag.rotation.y = PI / 2; flag.castShadow = true; flag.base = g.attributes.position.array.slice(); hull.add(flag); }
  // soft shadow right under the car, so it stands on the road at every quality level
  const under = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 128; const g = c.getContext('2d'); const im = g.createImageData(64, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 64; x++) { const a = max(0, 1 - max(0, abs(x - 31.5) - 12) / 19), b = max(0, 1 - max(0, abs(y - 63.5) - 34) / 29); im.data[(y * 64 + x) * 4 + 3] = 255 * a * a * b * b; } g.putImageData(im, 0, 0); const m = new T.Mesh(new T.PlaneGeometry(3, 6), new T.MeshBasicMaterial({ map: new T.CanvasTexture(c), transparent: true, depthWrite: false, opacity: .62, fog: false })); m.rotation.x = -PI / 2; m.position.y = .055; m.renderOrder = 1; car.add(m); return m; })();
  const S = { x: 0, y: 0, z: 25, h: .1, v: 0, vy: 0, s: 0, slip: 0, air: false, pitch: 0, roll: 0 };

  const B3 = { r: [0, 0], p: [0, 0], y: [0, 0] };   // roll, pitch, height of the body: value and speed
  let paintMat = null; hull.traverse(o => { if (o.material?.color?.getHexString?.() === 'd8321f') paintMat ||= o.material; });
  const PAINT = { grey: ['#5d6573', .12, .45], red: ['#d8321f', .1, .5] };
  UI.paint = n => { if (!PAINT[n]) n = 'grey'; store.set('smati-paint', n); const [c, me, ro] = PAINT[n]; paintMat.color.set(c); paintMat.metalness = me; paintMat.roughness = ro; document.querySelectorAll('[data-paint]').forEach(b => b.setAttribute('aria-pressed', b.dataset.paint === n)); }; UI.paint(store.get('smati-paint'));
  const goldCar = () => { if (got.size === pads.length && paintMat) { paintMat.color.set('#ffb81c'); paintMat.metalness = .75; paintMat.roughness = .2; } }; goldCar(); chip();
  UI.kick = k => { B3.y[1] -= k === 'susp' ? 2.6 : .9; if (k === 'steer') S.s = .8; };
  // dust puffs
  const DN = 44, dust = new T.InstancedMesh(new T.SphereGeometry(1, 8, 6), new T.MeshLambertMaterial({ color: 0xf0c9a2, transparent: true, opacity: .5, depthWrite: false }), DN), dd = Array.from({ length: DN }, () => ({ t: 9 })); dust.frustumCulled = false; scene.add(dust); let di = 0;
  const puff = (x, y, z, k = 1) => { dd[di = (di + 1) % DN] = { x: x + rnd(-.3, .3), y, z: z + rnd(-.3, .3), t: 0, k }; };

  // ---------- picture finish, effects, sound (from the MajdiLab kit) ----------
  const LOOKNOW = { sp: 0, amb: 0, ex: .92, con: .34, sat: 1.16, sh: '#4a2458', shK: .2, hi: '#ffe2b4', hiK: .1, bl: .36, th: 1.15, blur: .12, vig: .2, rays: .3, rayC: '#ffc890' };
  performance.mark('objects');
  const look_ = new Look(R, scene, cam, { look: LOOKNOW, quality: qi === 5 ? 'tiny' : 'half', gradeOnly: true }); look_.focus = car.position;
  look_.U.uW = RU.uW;
  const sunP = V(0, 0, 0);
  let nf = 0; R.shadowMap.autoUpdate = false;
  const draw = () => { const sh = STEPS[qi].sh; R.shadowMap.needsUpdate = sh > 0 && nf++ % sh === 0; lod(cam.position.x, cam.position.z); R.getDrawingBufferSize(RU.uRes.value); const real_ = RU.uW.value < 1; clouds.visible = RU.uW.value > 0; sunP.copy(SD).multiplyScalar(400).add(cam.position).project(cam); const ahead = sunP.z < 1 && abs(sunP.x) < 1.6 && real_; look_.cur.rx = sunP.x * .5 + .5; look_.cur.ry = sunP.y * .5 + .5; look_.cur.rays = ahead ? .30 * (1 - night) : 0; look_.focus = car.position;
    { const f = grass.U.uGs.value * .36, a = atan2(cl.x - cp.x, cl.z - cp.z); grass.U.uGc.value.set(cam.position.x + sin(a) * f, cam.position.z + cos(a) * f); grass.U.uCarG.value.set(S.x, S.z, S.y); grass.visible = STEPS[qi].grass > 0; grass.geometry.instanceCount = Math.ceil(grass.all * STEPS[qi].grass); grass.U.uGs.value = 50 + 42 * STEPS[qi].grass; }
    river.U.uCar.value.set(S.x, S.z, abs(S.z - FORD[0]) < 9 ? min(1, abs(S.v) / 8) : 0, 0); river.mirror(cam, real_ && full && qi < 1 && abs(cam.position.z - FORD[0]) < 40, [dust]); look_.draw(); };
  // Measures the time between frames. Slow: lighter picture, two or three steps at once when it is very slow. The change is made before a frame is drawn, never after it, or the page behind shows for a moment.
  let qn = 0, qt = 0, qb = 0, next = -1, busy = false;
  function pace(ms) { if (busy || ms > 1500) { qn = qt = 0; return; } qt += ms; qn++; const a = qt / qn; if (qn < (a > 60 ? 6 : a > 34 ? 16 : 50)) return; qn = qt = 0; if (a > 21 && qi < 5) { if (a < 34 && ++qb < 2) return; qb = 0; next = min(5, qi + (a > 90 ? 3 : a > 45 ? 2 : 1)); } else { qb = 0; if (!asked) keep_(qi); } }
  const dress = rich => scene.traverse(o => { const u = o.material?.userData, m = u && (rich ? u.rich : u.twin); if (m) o.material = m; });
  function setQ(q) { qi = q; next = -1; const Q = STEPS[q]; dress(full && !Q.lite); R.setPixelRatio(ratio()); size = ''; look_.quality(full || q === 5 ? Q.look : 'half'); resize(); lodX = 1e9; if (q > 1 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } } if (!asked) keep_(q); }
  const vfx = makeVfx({ later: true, light: false, scene, camera: cam, renderer: R, floor: (x, z) => ground(x, z), cheap: phone, gain: 1.2, unit: 1.6 });
  const A = createAudio({ pack, store: 'smati-sound', light: phone }); A.near = 14; A.far = 90; A.listen(cam); window.__A = A; A.play('motor', { vol: 0 }); A.play('sea', { vol: 0 });   // decoded now, they start with the first touch
  // ---------- music: calm tune from recorded instruments, loaded after the island is ready ----------
  let musicOn = true; try { musicOn = localStorage.getItem('smati-music') !== 'off'; } catch (e) {} const musicB = document.getElementById('musicB'), MV = .85; let songOK = null;
  const music = () => { musicB.setAttribute('aria-pressed', musicOn); musicB.setAttribute('aria-label', tr_(musicOn ? 'Turn music off' : 'Turn music on')); if (mode !== 'drive') return; if (!musicOn) { A.music(null); return; } (songOK ||= import('./music.js?v=4').then(m => A.add(m.default))).then(() => { if (musicOn) { A.volume('music', MV); A.music('sunset'); } }).catch(() => {}); };
  musicB.onclick = () => { musicOn = !musicOn; try { localStorage.setItem('smati-music', musicOn ? 'on' : 'off'); } catch (e) {} music(); musicB.blur(); };
  let mood_ = -1; const moodStep = () => { const m = race ? 1 : UI.shown >= 0 ? .5 : night > .5 ? .62 : abs(S.v) > 9 ? 1 : .8; if (m !== mood_) { mood_ = m; A.intensity(m); } };
  const snd = (n, vol = 1, at) => { if (mode === 'drive') A.play(n, { vol, at }); }; let retry = 0, engine = null, sea = null, sndT = 0;
  const muteB = document.getElementById('mute'), paint = () => { muteB.setAttribute('aria-pressed', A.muted); muteB.setAttribute('aria-label', tr_(A.muted ? 'Turn sound on' : 'Turn sound off')); muteB.querySelector('.on').style.display = A.muted ? 'none' : ''; muteB.querySelector('.off').style.display = A.muted ? '' : 'none'; };
  muteB.onclick = () => { A.mute(); paint(); }; paint();
  document.addEventListener('click', e => { if (mode === 'drive' && e.target.closest('button') && e.target.closest('button') !== muteB) A.play('tap', { vol: .6 }); });
  function hum(dt) { if ((sndT += dt) < .06) return; sndT = 0; moodStep(); if (!engine) engine = A.handles('motor')[0]; if (!sea) sea = A.handles('sea')[0]; const quiet = mode !== 'drive' || listOpen(), sp = abs(S.v);
    if (A.ctx?.state === 'running' && !engine && (retry += 1) % 20 === 0) { A.play('motor', { vol: 0 }); A.play('sea', { vol: 0 }); }
    if (engine) { engine.vol(quiet ? 0 : .16 + min(1, sp / 26) * .34); engine.src.playbackRate.setTargetAtTime(.75 + sp / 26 * .95 + (S.air ? .25 : 0), A.ctx.currentTime, .08); }
    if (sea) { const d = -land(S.x, S.z); sea.vol(quiet ? 0 : .18 + .6 * max(0, 1 - d / 60)); } A.listen(cam); }

  // ---------- input ----------
  const key = {}, KM = { ArrowUp: 'f', KeyW: 'f', ArrowDown: 'b', KeyS: 'b', ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r', Space: 'x' };
  let mode = 'intro', route = null, pad = null, padV = [0, 0], idle = 0;
  const listOpen = () => !document.getElementById('list').hidden || !document.getElementById('map').hidden;
  addEventListener('keydown', e => { const k = KM[e.code]; if (!k || listOpen()) return; if (mode !== 'drive') return; if (e.target.closest && e.target.closest('button,a') && k === 'x') return; e.preventDefault(); key[k] = 1; route = null; UI.tourEnd(); });
  addEventListener('keyup', e => { const k = KM[e.code]; if (k) key[k] = 0; }); addEventListener('blur', () => { for (const k in key) key[k] = 0; });
  const st = document.getElementById('stick'), knob = st.firstElementChild;
  canvas.addEventListener('pointerdown', e => { if (mode !== 'drive') return; pad = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { canvas.setPointerCapture(e.pointerId); } catch (_) {} st.hidden = false; st.style.left = e.clientX + 'px'; st.style.top = e.clientY + 'px'; knob.style.transform = ''; route = null; UI.tourEnd(); });
  canvas.addEventListener('pointermove', e => { if (!pad || e.pointerId !== pad.id) return; let x = (e.clientX - pad.x) / 50, y = (e.clientY - pad.y) / 50; const l = max(1, hypot(x, y)); x /= l; y /= l; padV = [x, y]; knob.style.transform = `translate(${x * 34}px,${y * 34}px)`; });
  const up = () => { pad = null; padV = [0, 0]; st.hidden = true; }; canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);

  // ---------- autopilot: follows a smooth line on the road ----------
  const norm = a => atan2(sin(a), cos(a));
  // shortest way over the roads from where the car is to a stop: a list of points
  function way(s) {
    const pts = [[S.x, S.z]]; let q = nearest(S.x, S.z);
    if (S.z < Z0) { if (S.z < 12) { const e = S.x < 0 ? -1 : 1; if (abs(S.x) < 24) pts.push([e * 24, S.z]); pts.push([e * 21, 20]); } pts.push([0, Z0 + 1.5]); q = { e: EDGE.A, i: 1, d: 0 }; }
    const part = (e, a, b) => { const o = []; if (a <= b) for (let i = a; i <= b; i++) o.push(e.p[i]); else for (let i = a; i >= b; i--) o.push(e.p[i]); return o; }, len = o => o.length * 2; let best = null; const keep = o => { if (!best || len(o) < len(best)) best = o; };
    if (q.e === s.e) keep(part(q.e, q.i, s.i));
    const go = (n, acc, used) => { if (len(acc) > 900) return; for (const e of EDGES) { if (used.includes(e.id) || (e.a !== n && e.b !== n)) continue; const f = e.a === n, last = e.p.length - 1; if (e === s.e) keep(acc.concat(part(e, f ? 0 : last, s.i))); else go(f ? e.b : e.a, acc.concat(part(e, f ? 0 : last, f ? last : 0)), used.concat(e.id)); } };
    go(q.e.a, part(q.e, q.i, 0), [q.e.id]); go(q.e.b, part(q.e, q.i, q.e.p.length - 1), [q.e.id]);
    // corners at the crossroads become curves
    const skip = q.d > 3 ? q.d + 3 : 5, mid = best.filter((p, i) => i * 2 > skip && i < best.length - 2 && i % 2 === 0 && min(hypot(p[0], p[1] - ZJ), hypot(p[0], p[1] - ZK)) > 9.5); return pts.concat(mid, [s.p]);
  }
  const runOf = pts => { const c = new T.CatmullRomCurve3(pts.map(p => V(p[0], 0, p[1])), false, 'centripetal'); c.arcLengthDivisions = 600; return { c, L: c.getLength() }; };
  function plan(i, w = way(STOPS[i])) { const { c, L } = runOf(w); if (L < 2.5) return; c.updateArcLengths(); route = { c, L, d: 0, v: max(0, S.v), i }; }
  // ---------- the tour ----------
  let tour = null; const REST = 5;
  const leg = () => { const i = STOPS.findIndex(s => s.id === TOUR[tour.n]); UI.pinned = false; UI.tune(false); UI.card(-1); go(i, 1e4); tour.wait = REST; tour.name = STOPS[i].name; el('tourT').textContent = tr_('{0} of {1}: {2}', tour.n + 1, TOUR.length, STOPS[i].name); };
  UI.tour = () => { if (mode !== 'drive') begin(); UI.raceEnd(); tour = { n: 0 }; document.body.classList.add('tour'); el('tour').hidden = false; UI.hint(''); leg(); };
  UI.tourEnd = done => { if (!tour) return; tour = null; document.body.classList.remove('tour'); el('tour').hidden = true; if (done === true) UI.hint(tr_('That was the tour. The car is yours now.'), 5000); };
  function tourStep(dt) { if (!tour || route) return; tour.wait -= dt; el('tourP').style.transform = `scaleX(${max(0, min(1, 1 - tour.wait / REST))})`; if (tour.wait > 0) return; if (++tour.n >= TOUR.length) UI.tourEnd(true); else { el('tourP').style.transform = 'scaleX(0)'; leg(); } }
  UI.drive = i => { if (mode !== 'drive') return; UI.tourEnd(); UI.raceEnd(); UI.card(-1); go(i); UI.hint(''); };
  // far away: jump to 60 m before the stop and drive the rest
  // when a house or a screen stands between the car and the road, start from the road
  const blocked = w => { for (let i = 1; i < min(4, w.length); i++) { const [ax, az] = w[i - 1], [bx, bz] = w[i], n = Math.ceil(hypot(bx - ax, bz - az)); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / max(1, n), z = az + (bz - az) * k / max(1, n); if (near_(x, z).some(h => !h[3] && hypot(x - h[0], z - h[1]) < h[2] + .9)) return true; } } return false; };
  function go(i, far = 190) { if (!warping && blocked(way(STOPS[i]))) { const q = nearest(S.x, S.z), p = S.z < Z0 ? [0, 26] : q.p, t = S.z < Z0 ? [0, 1] : q.t; route = null; warp(p[0], p[1], atan2(t[0], t[1])); setTimeout(() => plan(i), 330); return; }
    const w = way(STOPS[i]), { c, L } = runOf(w); if (L <= far) return plan(i, w); const u = 1 - 60 / L, p = c.getPointAt(u), t = c.getTangentAt(u); route = null; warp(p.x, p.z, atan2(t.x, t.z)); setTimeout(() => plan(i), 330); }
  UI.home = () => { UI.tourEnd(); UI.raceEnd(); route = null; UI.card(-1); warp(0, 26, .0); };
  const fade = document.getElementById('fade'); let warping = false;
  function warp(x, z, h) { if (warping) return; warping = true; fade.style.opacity = 1; setTimeout(() => { Object.assign(S, { x, z, h, v: 0, vy: 0, y: 0, s: 0, slip: 0 }); snap = true; fade.style.opacity = 0; warping = false; }, 280); }

  // ---------- timed rally: PC road, mobile road, middle road, lighthouse ----------
  const el0 = i => document.getElementById(i), at_ = (e, u) => { const i = Math.round(u * (EDGE[e].p.length - 1)); return EDGE[e].p[i]; };
  const GATES = [...[.16, .36, .56, .76].map(u => at_('R', u)), [0, ZK], ...[.8, .6, .4, .18].map(u => at_('L', u)), [0, ZJ], ...[.3, .55, .8].map(u => at_('M', u)), [0, ZK], [0, Z1 - 3]];
  let race = null, best = +store.get('smati-rally') || 0; const MED = [[48, 'Gold'], [56, 'Silver'], [70, 'Bronze']];
  const gate = new T.Group(); { const m = new T.MeshBasicMaterial({ color: new T.Color(0xffb01c).multiplyScalar(1.6), toneMapped: false, fog: false }), r = new T.Mesh(new T.TorusGeometry(5.4, .22, 8, 40, PI), m); gate.add(r); for (const s of [-1, 1]) { const c = new T.Mesh(new T.CylinderGeometry(.22, .34, 1, 10), m); c.position.set(s * 5.4, .2, 0); gate.add(c); } gate.visible = false; scene.add(gate); }
  const guide = new T.Mesh(new T.ConeGeometry(.42, 1.3, 4), gate.children[0].material); guide.geometry.rotateX(PI / 2); guide.visible = false; scene.add(guide);
  const setGate = () => { const g = GATES[race.n], nx = GATES[race.n + 1] || [0, Z1 + 40], pv = race.n ? GATES[race.n - 1] : [0, 60]; gate.position.set(g[0], 0, g[1]); gate.rotation.y = min(hypot(g[0], g[1] - ZJ), hypot(g[0], g[1] - ZK)) < 2 ? atan2(g[0] - pv[0], g[1] - pv[1]) : (q => atan2(q.t[0], q.t[1]))(nearest(g[0], g[1])); gate.visible = guide.visible = true; };
  const raceUI = (big, small, end) => { el0('raceT').textContent = big; el0('raceN').textContent = small; el0('raceA').hidden = !end; el0('raceX').textContent = tr_(end ? 'Close' : 'Stop'); };
  UI.race = () => { if (mode !== 'drive') begin(); UI.tourEnd(); UI.pinned = false; UI.tune(false); UI.card(-1); route = null; race = { n: 0, t: 0, wait: 3.6 }; document.body.classList.add('race'); el0('race').hidden = false; UI.hint(''); raceUI(tr_('Get ready'), tr_('Follow the yellow gates to the lighthouse')); warp(0, 60, 0); setGate(); };
  UI.raceEnd = () => { race = null; gate.visible = guide.visible = false; document.body.classList.remove('race'); el0('race').hidden = true; };
  el0('raceB').onclick = e => { UI.race(); e.currentTarget.blur(); }; el0('raceX').onclick = () => UI.raceEnd(); el0('raceA').onclick = e => { UI.race(); e.currentTarget.blur(); };
  function raceStep(dt) { if (!race || race.done) return; if (race.wait > 0) { const a = Math.ceil(race.wait - .6); race.wait -= dt; if (!warping) { S.v = 0; S.h = 0; } const b = Math.ceil(race.wait - .6); if (b !== a) { if (b > 0) { raceUI(String(b), tr_('Follow the yellow gates to the lighthouse')); snd('tap', .8); } else { race.wait = 0; snd('open', 1); } } return; }
    race.t += dt; const g = GATES[race.n]; if (hypot(S.x - g[0], S.z - g[1]) < 7.5) { race.n++; snd('open', .9); vfx.play('confetti', { x: g[0], y: 1, z: g[1] }, { size: .9 }); if (race.n >= GATES.length) { race.done = true; gate.visible = guide.visible = false; const t = race.t, md = MED.find(m => t <= m[0]), nb = !best || t < best; if (nb) { best = t; store.set('smati-rally', t.toFixed(2)); } A.sting('win'); vfx.play('confetti', { x: S.x, y: 1, z: S.z }, { size: 3 }); raceUI(tr_('{0} s', t.toFixed(1)) + (md ? (RTL ? '، ' : ', ') + tr_(md[1].toLowerCase()) : ''), nb ? tr_('New best time') : tr_('Best {0} s. ', best.toFixed(1)) + (md && md[1] === 'Gold' ? tr_('Gold again') : tr_('Gold is {0} s', MED[0][0])), true); return; } setGate(); }
    raceUI(race.t.toFixed(1), tr_('Gate {0} of {1}', race.n + 1, GATES.length) + (best ? tr_('. Best {0}', best.toFixed(1)) : '')); }
  function padsStep(t) { for (const p of pads) { if (!p.m.visible) continue; p.m.rotation.y = t * 1.6; p.m.position.y = p.y + sin(t * 2.2 + p.x) * .18; if (hypot(S.x - p.x, S.z - p.z) < 3 && mode === 'drive' && !warping) { p.m.visible = false; got.add(p.s.id); store.set('smati-pads', [...got].join()); chip(); vfx.play('confetti', { x: p.x, y: p.y, z: p.z }, { size: 1.6 }); A.sting('win'); const all = got.size === pads.length; UI.hint(all ? tr_('All golden gamepads found. Your car is gold now!') : tr_('Golden gamepad {0} of {1}. One is hidden behind every game.', got.size, pads.length), all ? 7000 : 4500); goldCar(); } } }

  // ---------- map ----------
  UI.mapInit?.({ roads: EDGES.map(e => [e.id, e.p]), shore: (() => { const p = []; for (let z = ZS; z <= ZE; z += 6) p.push([HW(z), z]); for (let i = 1; i < 16; i++) p.push([cos(i / 16 * PI) * HW(ZE), ZE + sin(i / 16 * PI) * HW(ZE)]); for (let z = ZE; z >= ZS; z -= 6) p.push([-HW(z), z]); for (let i = 1; i < 16; i++) p.push([cos(PI + i / 16 * PI) * HW(ZS), ZS + sin(PI + i / 16 * PI) * HW(ZS)]); return p; })(), river: 44, place: PLACE, car: () => [S.x, S.z, S.h], got });

  // ---------- simulation ----------
  const near = () => { let b = -1, d = 11; STOPS.forEach((s, i) => { const q = hypot(S.x - s.p[0], S.z - s.p[1]); if (q < d) { d = q; b = i; } }); return b; };
  function step(dt, t) {
    const h0 = S.h, v0 = S.v;
    let gas = (key.f ? 1 : 0) - (key.b ? 1 : 0), steer = (key.l ? 1 : 0) - (key.r ? 1 : 0), brake = key.x;
    if (pad) { gas = abs(padV[1]) > .15 ? -padV[1] * 1.15 : (abs(padV[0]) > .3 ? .5 : 0); steer = -padV[0]; gas = max(-1, min(1, gas)); }
    if (route) { const r = route, left = r.L - r.d; r.v += (min(27 + 9 * ss(120, 220, r.L), Math.sqrt(max(0, 2 * 13 * left)) + .4) - r.v) * min(1, dt * 2.2 * (left < 40 ? 4 : 1)); { const a = r.c.getTangentAt(min(.999, r.d / r.L)), b = r.c.getTangentAt(min(.999, (r.d + 9) / r.L)), turn = abs(norm(atan2(a.x, a.z) - atan2(b.x, b.z))); if (turn > .35) r.v = max(10, r.v - 26 * dt); } r.d = min(r.L, r.d + r.v * dt); const u = r.d / r.L, p = r.c.getPointAt(u), g = r.c.getTangentAt(min(.999, u)), h = atan2(g.x, g.z), dh = norm(h - S.h), m = min(1, dt * 7); S.s += (max(-1, min(1, dh * 3)) - S.s) * min(1, dt * 8); S.h += dh * m; S.v = r.v; S.x = p.x; S.z = p.z; S.slip = 0; bump(dt, 0, true); if (left < .3) { S.v = 0; route = null; } }
    else {
      const Q = UI.setup, gf = 2 ** ((.5 - Q.grip) * 3), pw = .6 + .8 * Q.engine, top = 29 * (.7 + .6 * Q.engine); if (!S.air) { if (gas > 0) S.v += gas * 23 * pw * dt * (1 - max(0, S.v) / top); else if (gas < 0) S.v += gas * (S.v > 0 ? 42 : 16) * dt * (S.v > 0 ? 1 : 1 - min(1, -S.v / 11)); S.v *= exp(-dt * (gas ? .15 : .9)); if (brake) S.v *= exp(-dt * 2.6); if (!gas && abs(S.v) < .25) S.v = 0; const onRoad = roadD(S.x, S.z) < 5.5 || hub(S.x, S.z) < 11; if (!onRoad && S.v > 21) S.v -= 14 * dt; }
      S.s += (steer - S.s) * min(1, dt * 7); const turn = S.s * S.v / (4.2 + abs(S.v) * .28) * (brake ? 1.5 : 1.05) * (.6 + .8 * Q.steer); if (!S.air) S.h += turn * dt; S.slip += ((S.s * S.v * min(.62, (brake ? .5 : .16) * gf)) - S.slip) * min(1, dt * 5 * (.45 + 1.1 * Q.grip)); S.v -= abs(S.slip) * .35 * dt * Math.sign(S.v);
      const nx = S.x + (sin(S.h) * S.v - cos(S.h) * S.slip) * dt, nz = S.z + (cos(S.h) * S.v + sin(S.h) * S.slip) * dt; if (ground(nx, nz) - S.y > .8) S.v *= -.35; else { S.x = nx; S.z = nz; }
      if (race && race.wait > 0) S.v = 0;
      bump(dt, gas, false);
      if (land(S.x, S.z) > 3 && !warping) { for (let i = 0; i < 14; i++) puff(S.x, -.3, S.z, 2.4); const nr = nearest(S.x, S.z), p = S.z < Z0 ? [0, 26] : nr.p, t_ = S.z < Z0 ? [0, 1] : nr.t; UI.hint(tr_('Splash! Back on the road.'), 2500); snd('splash'); vfx.play('splash', { x: S.x, y: -.6, z: S.z }, { size: 2.6 }); warp(p[0], p[1], atan2(t_[0], t_[1])); }
    }
    S.gas = gas;
    // height
    const g = ground(S.x, S.z), beach = land(S.x, S.z) + 9, floor = g - max(0, beach) * .1; const was = S.y;
    S.vy -= 30 * dt; S.y += S.vy * dt; if (S.y <= floor) { if (S.air && S.vy < -7) for (let i = 0; i < 8; i++) puff(S.x, .3, S.z, 1.5); if (S.air && S.vy < -5) snd('land', min(1, -S.vy / 12)); if (S.air) S.bounce = min(.25, -S.vy * .018); S.y = floor; S.vy = max(0, min(9, (floor - was) / dt)) * (g > 0 ? 1 : 0); S.air = false; } else S.air = S.y > floor + .12;
    const f = ground(S.x + sin(S.h) * 1.3, S.z + cos(S.h) * 1.3), bk = ground(S.x - sin(S.h) * 1.3, S.z - cos(S.h) * 1.3); const pt = S.air ? max(-.3, min(.35, -S.vy * .03)) : (g > 0 ? -Math.atan((f - bk) / 2.6) : 0); S.pitch += (pt - S.pitch) * min(1, dt * 9); { const a = ground(S.x + cos(S.h), S.z - sin(S.h)), b = ground(S.x - cos(S.h), S.z + sin(S.h)); S.roll += ((S.air || abs(a - b) > 1.4 ? 0 : Math.atan((a - b) / 2)) - S.roll) * min(1, dt * 9); }
    if (!S.air && abs(S.v) > 9 && (abs(S.slip) > 3.2 || (gas > .5 && S.v < 13)) && random() < .6) for (const q of [-1, 1]) puff(S.x - sin(S.h) * 1.6 + cos(S.h) * q * .9, .2, S.z - cos(S.h) * 1.6 - sin(S.h) * q * .9, .8);
    // the body hangs on springs: soft setups lean, dive and bounce, stiff ones stay flat
    { const q = UI.setup.susp, k = 26 + 230 * q * q + 60 * q, c = 2 * Math.sqrt(k) * (.22 + .4 * q), give = 1.9 - 1.6 * q, yaw = norm(S.h - h0) / dt, lat = yaw * S.v, acc = max(-45, min(45, (S.v - v0) / dt)); S.lat = (S.lat || 0) + (lat - (S.lat || 0)) * min(1, dt * 8);
      const lim = (x, m) => max(-m, min(m, x)); B3.r[1] += ((lim(lat * .0042 * give, .24) - B3.r[0]) * k - B3.r[1] * c) * dt; B3.r[0] += B3.r[1] * dt; B3.p[1] += ((lim(-acc * .0042 * give, .16) - B3.p[0]) * k - B3.p[1] * c) * dt; B3.p[0] += B3.p[1] * dt; B3.y[1] += (-B3.y[0] * k - B3.y[1] * c) * dt; B3.y[0] = lim(B3.y[0] + B3.y[1] * dt, .3); }
    debris(dt); tourStep(dt); raceStep(dt);
    if (abs(S.z - FORD[0]) < 5.6 && !S.air && abs(S.v) > 4) { S.wet = (S.wet || 0) + dt; if (random() < .8) for (const q of [-1, 1]) puff(S.x + cos(S.h) * q * 1.1 - sin(S.h) * .9, .35, S.z - sin(S.h) * q * 1.1 - cos(S.h) * .9, 1.1 + abs(S.v) * .04); if (!S.inR) { S.inR = 1; snd('splash', min(1, abs(S.v) / 18)); vfx.play('splash', { x: S.x + sin(S.h) * 1.5, y: .2, z: S.z + cos(S.h) * 1.5 }, { size: 1.3 }); } if (abs(S.v) > 19) S.v *= exp(-dt * .5); } else if (abs(S.z - FORD[0]) > 7) S.inR = 0;
    // blocks
    const vx = sin(S.h) * S.v, vz = cos(S.h) * S.v, sp = abs(S.v);
    for (const c of cubes) {
      if (sp > 1.5 && c.y < S.y + 2.6) { const dx = c.x - S.x, dz = c.z - S.z, l = dx * sin(S.h) + dz * cos(S.h), w = dx * cos(S.h) - dz * sin(S.h); if (abs(l) < 2.7 && abs(w) < 1.6) { if (!c.live) for (const o of cubes) if (!o.live && abs(o.hx - c.hx) < .1 && o.hy > c.hy) Object.assign(o, { live: 1, t: 0, vx: rnd(-1, 1), vz: vz * .15, vy: 0, w: [rnd(-2, 2), rnd(-2, 2), rnd(-2, 2)] }); Object.assign(c, { live: 1, t: 0, vx: vx * rnd(.7, 1.2) + rnd(-3, 3) + cos(S.h) * w * 3, vz: vz * rnd(.7, 1.2) + rnd(-3, 3), vy: rnd(2, 5) + sp * .22, w: [rnd(-9, 9), rnd(-9, 9), rnd(-9, 9)] }); S.v *= .985; snd('wood', min(1, .3 + sp / 24)); } }
      if (!c.live) continue; c.t += dt;
      if (c.live === 1) { c.vy -= 26 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.z += c.vz * dt; c.r.x += c.w[0] * dt; c.r.y += c.w[1] * dt; c.r.z += c.w[2] * dt; if (c.y < K / 2) { c.y = K / 2; c.vy = c.vy < -3 ? -c.vy * .35 : 0; const q = exp(-dt * 6); c.vx *= q; c.vz *= q; const z = exp(-dt * 9); c.w = c.w.map(v => v * z); for (const k of ['x', 'z']) { const sn = Math.round(c.r[k] / (PI / 2)) * PI / 2; c.r[k] += (sn - c.r[k]) * min(1, dt * 8); } } if (c.t > 7 && hypot(S.x, S.z - 9) > 24) c.live = 2; }
      else { const m = min(1, dt * 4); c.x += (c.hx - c.x) * m; c.y += (c.hy - c.y) * m; c.z += (c.hz - c.z) * m; for (const k of ['x', 'y', 'z']) c.r[k] += (0 - norm(c.r[k])) * m - (c.r[k] - norm(c.r[k])); if (hypot(c.x - c.hx, c.y - c.hy, c.z - c.hz) < .02) { c.x = c.hx; c.y = c.hy; c.z = c.hz; c.r.set(0, 0, 0); c.live = 0; } }
    }
    // ball
    { const b = ball.position, dx = b.x - S.x, dz = b.z - S.z, d = hypot(dx, dz); if (d < 2.3 && b.y < 2.6 && d > .01) { if (sp > 2) snd('kick', min(1, .35 + sp / 22)); const k = max(4, sp * 1.25); bv.x = dx / d * k * .7 + vx * .6; bv.z = dz / d * k * .7 + vz * .6; bv.y = 2 + sp * .2; b.x = S.x + dx / d * 2.3; b.z = S.z + dz / d * 2.3; }
      bv.y -= 24 * dt; b.addScaledVector(bv, dt); if (b.y < .85) { b.y = .85; bv.y = bv.y < -2 ? -bv.y * .55 : 0; bv.x *= exp(-dt * .7); bv.z *= exp(-dt * .7); } ball.rotation.x += bv.z * dt; ball.rotation.z -= bv.x * dt; for (const [x, z, r, o] of near_(b.x, b.z)) { if (o && o.st) continue; const ex = b.x - x, ez = b.z - z, q = hypot(ex, ez), m = r + .85; if (q < m && b.y < 6 && q > .001) { b.x = x + ex / q * m; b.z = z + ez / q * m; const vn = (bv.x * ex + bv.z * ez) / q; if (vn < 0) { bv.x -= 1.6 * vn * ex / q; bv.z -= 1.6 * vn * ez / q; } } }
      if (b.x > 45.4 && b.x < 47.5 && b.z > 1.6 && b.z < 8.4 && b.y < 3 && t - goalAt > 3) { goalAt = t; UI.hint(tr_('Goal!'), 2500); if (mode === 'drive') A.sting('win'); vfx.play('confetti', { x: 43, y: 0, z: 5 }, { size: 2.6 }); for (let i = 0; i < 14; i++) puff(b.x, 1 + rnd(0, 2), b.z + rnd(-3, 3), 1.6); setTimeout(() => { b.set(34, 5, 5); bv.set(0, 0, 0); }, 1200); }
      if (land(b.x, b.z) > 2) { b.set(34, 6, 5); bv.set(0, 0, 0); } }
    if (mode === 'drive' && !warping) { const n = near(); const was_ = UI.shown; UI.card(n >= 0 && !race && (!route || route.L - route.d < 9) && sp < 14 ? n : -1); if (UI.shown >= 0 && was_ < 0) snd('open', .7); }
  }

  // ---------- drawing the state ----------
  const q4 = new T.Quaternion(), one = V(1, 1, 1), mm = new T.Matrix4(); let wheelA = 0, liveT = 0;
  const el = i => document.getElementById(i), LV = el('lv'), LG = el('lg'), LS = el('ls');
  function gauges(dt) { if ((liveT += dt) < .1) return; liveT = 0; trace.shift(); trace.push(abs(S.v)); const g = STOPS.find(s => s.id === 'garage'); if (hypot(S.x - g.x, S.z - g.z) < 75) paintBoard(); if (!el('tune').classList.contains('on')) return; LV.textContent = Math.round(abs(S.v) * 4.2); LG.textContent = abs((S.lat || 0) / 55).toFixed(1); LS.textContent = Math.round(abs(atan2(S.slip, max(3, abs(S.v)))) * 57) + '°'; }
  function pose(dt, t) {
    if (S.bounce) { B3.y[1] -= S.bounce * 16; S.bounce = 0; }
    car.position.set(S.x, S.y + .1, S.z); car.rotation.set(S.pitch, S.h, S.roll, 'YXZ'); hull.rotation.z = B3.r[0]; hull.rotation.x = B3.p[0]; hull.position.y = B3.y[0] + (S.v ? sin(t * 31) * .008 : 0); wheelA += S.v * dt / .52; under.material.opacity = S.air ? .15 : .8; for (const w of wheels) { w.w.rotation.x = wheelA; if (w.front) w.p.rotation.y = S.s * .48; }
    { const p = flag.geometry.attributes.position, b = flag.base, w = min(1, .35 + abs(S.v) / 22); for (let i = 0; i < p.count; i++) { const x = b[i * 3], k = x / 1.5; p.setZ(i, sin(x * 4.2 - t * (6 + abs(S.v) * .5)) * .2 * k * w + sin(x * 9 - t * 15) * .04 * k); p.setY(i, b[i * 3 + 1] - (1 - w) * k * k * .7 + sin(x * 3 - t * 7) * .05 * k); } p.needsUpdate = true; }
    { const on = max(0, min(1, (S.v - 17) / 9)) * (S.gas > .4 || route ? 1 : 0); S.fl = (S.fl || 0) + (on - (S.fl || 0)) * min(1, dt * 7); flames.forEach((f, i) => { f.visible = S.fl > .03 && RU.uW.value < 1; f.scale.set(1, S.fl * (.8 + .35 * sin(t * 47 + i * 2) + .15 * sin(t * 83 + i)), 1); }); }
    cubes.forEach((c, i) => { q4.setFromEuler(c.r); blocks.setMatrixAt(i, mm.compose(v3.set(c.x, c.y + .06, c.z), q4, one)); }); blocks.instanceMatrix.needsUpdate = true;
    dd.forEach((p, i) => { p.t += dt; const u = p.t / .7, k = u < 1 ? (.18 + .5 * u) * (1 - u * u) * p.k : 0; dust.setMatrixAt(i, mm.makeScale(k, k, k).setPosition(p.x || 0, (p.y || 0) + u * .9, p.z || 0)); }); dust.instanceMatrix.needsUpdate = true;
    if (!calm) for (const f of spin) f(t); RU.uT.value = calm ? 0 : t; life(calm ? 0 : dt, calm ? 0 : t); padsStep(t); nightStep(dt);
    if (race && !race.done) { const g = GATES[race.n], a = atan2(g[0] - S.x, g[1] - S.z); guide.position.set(S.x + sin(a) * .6, S.y + 5.1 + sin(t * 6) * .1, S.z + cos(a) * .6); guide.rotation.y = a; }
    RU.uCar.value.set(S.x + sin(S.h) * 1.9, S.y + .8, S.z + cos(S.h) * 1.9); RU.uDir.value.set(sin(S.h), -.09, cos(S.h));
    for (const g of far_) { g.position.z = S.z * .85; g.position.x = S.x * .85; } sky.position.set(S.x, 0, S.z); sun.target.position.set(S.x, 0, S.z); sun.position.set(S.x, 0, S.z).add(SUN); if (mode === 'intro') { sun.target.position.set(0, 0, 8); sun.position.set(0, 0, 8).add(SUN); }
  }

  // ---------- screens: video when parked, picture when not ----------
  function films(dt) {
    const want = listOpen() || document.hidden ? -1 : UI.shown;
    STOPS.forEach((s, i) => { if (!s.film) return; const m = s.film.material, on = i === want;
      if (!s.vid && (on || (route && route.i === i) || i === near())) { const v = s.vid = document.createElement('video'); v.muted = v.loop = v.playsInline = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.src = s.video; s.vt = new T.VideoTexture(v); s.vt.colorSpace = T.SRGBColorSpace; }
      if (!s.vid) return; if (on && s.vid.paused && !s.busy) { s.busy = 1; if (m.opacity < .02) try { s.vid.currentTime = 0; } catch (e) {} s.vid.play().catch(() => {}).then(() => { s.busy = 0; }); }
      const ok = on && !s.vid.paused && s.vid.readyState >= 2; if (ok && !m.map) { m.map = s.vt; m.color.set(0xffffff); m.needsUpdate = true; }
      m.opacity = max(0, min(1, m.opacity + (ok ? 1 : -1) * dt * 3)); s.film.visible = m.opacity > 0; if (!on && m.opacity === 0 && !s.vid.paused && !s.busy) s.vid.pause(); }); }

  // ---------- camera ----------
  const cp = V(0, 0, 0), cl = V(0, 0, 0), wp = V(0, 0, 0), wl = V(0, 0, 0), off = [0, 0]; let snap = true, look = 0, turnK = 0;
  function camera(dt, t) {
    const w = innerWidth, h = innerHeight, small = w <= 720; let ox = 0, oy = 0;
    if (mode === 'intro') { const a = calm ? 0 : sin(t * .22) * .22; const D = min(56, max(27, 31 * h / w / (2 * Math.tan((w < h ? 31 : 25) * PI / 180)))); wp.set(3 + sin(a) * 16, 4.8, 12 + D); wl.set(0, small ? 3.4 : 5.6, 12); if (small) oy = -.1 * h; }
    else { const n = UI.shown, s = STOPS[n], still = s && abs(S.v) < 5; if (el('tune').classList.contains('on')) { if (small) oy = -.22 * h; else ox = -min(356, .38 * w + 16) / 2; } look += ((still ? 1 : 0) - look) * min(1, dt * 2.6);
      const D = small ? 11.5 : 9.6; wp.set(S.x - sin(S.h) * D, S.y * .6 + 4.1, S.z - cos(S.h) * D); wl.set(S.x + sin(S.h) * 5, S.y * .6 + 2.5, S.z + cos(S.h) * 5);
      if (s) { camera.s = s; } if (camera.s && look > .01) { const c = camera.s, k = look * look * (3 - 2 * look), f = c.back + (small ? 1 : 0); wp.lerp(v3.set(c.x + c.n[0] * f, small ? 8.6 : 10, c.z + c.n[1] * f), k); wl.lerp(v3.set(c.x + c.n[0] * (small ? 4 : 8), small ? 5 : 3.1, c.z + c.n[1] * (small ? 4 : 8)), k); if (small) oy = -.2 * h * k; else ox = -min(406, .38 * w + 16) / 2 * k; } }
    const k = snap ? 1 : 1 - exp(-dt * (mode === 'intro' ? 2 : turnK)); turnK = min(5.5, turnK + dt * 3); cp.lerp(wp, k); cl.lerp(wl, snap ? 1 : min(1, k * 1.5)); snap = false;
    off[0] += (ox - off[0]) * min(1, dt * 4 + (mode === 'intro' ? 1 : 0)); off[1] += (oy - off[1]) * min(1, dt * 4 + (mode === 'intro' ? 1 : 0));
    cp.y = max(cp.y, ground(cp.x, cp.z) + 1.6); cam.position.copy(cp); cam.lookAt(cl); cam.fov = (w < h ? 62 : 50) + max(0, S.v - 12) * .35 * (calm ? 0 : 1); cam.setViewOffset(w, h, -off[0], -off[1], w, h);
  }
  let size = ''; function resize() { const k = innerWidth + 'x' + innerHeight; if (k === size) return; size = k; R.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); look_.size(innerWidth, innerHeight, R.getPixelRatio()); }

  // ---------- toy and real: a line wipes over the screen ----------
  let wipeTo = 0, toy = false; RU.uW.value = calm ? 0 : .56;
  const introW = () => mode === 'intro' && !calm;
  function wipeStep(dt) { const w = RU.uW; if (introW() && !toy) { const small = innerWidth <= 720, L = 0, c = L + (1 - L) * .5, q = time < 3 ? .5 : time < 5 ? .5 * (1 - (time - 3) / 2) ** 2 : 0; w.value = q > 0 ? L + (1 - L) * q : 0; if (q <= 0) w.value = 0; return; } const d = wipeTo - w.value; w.value = abs(d) < .004 ? wipeTo : w.value + Math.sign(d) * min(abs(d), dt * .75); }
  UI.look = on => { toy = on === undefined ? !toy : on; if (toy && nightTo) UI.night(false); wipeTo = toy ? 1 : 0; const b = document.getElementById('lookB'); b.querySelector('span').textContent = tr_(toy ? 'Real look' : 'Toy look'); b.setAttribute('aria-label', tr_(toy ? 'Real look' : 'Toy look')); b.setAttribute('aria-pressed', toy); };
  document.getElementById('lookB').onclick = e => { UI.look(); e.currentTarget.blur(); };

  let last = 0, time = 0;
  function frame(dt) { time += dt; resize(); const n = max(1, Math.ceil(dt / .017)); for (let i = 0; i < n; i++) step(dt / n, time); pose(dt, time); camera(dt, time); cam.updateMatrixWorld(); films(dt); gauges(dt); hum(dt); vfx.step(dt); look_.step(dt); if (!calm && RU.uW.value <= 0) look_.state.punch = max(look_.state.punch, .32 * max(0, min(1, (abs(S.v) - 13) / 16)) * (1 - look)); wipeStep(dt); }
  function loop(ms) { requestAnimationFrame(loop); const raw = ms - last, dt = min(.05, raw / 1000 || .016); last = ms; if (!shown || listOpen() || document.hidden || window.__hold) return; if (next >= 0) setQ(next); frame(dt); draw(); if (time > 1) pace(raw); }

  // ---------- start ----------
  const btn = document.getElementById('start');
  function begin() { mode = 'drive'; music(); turnK = calm ? 9 : .6; if (calm) snap = true; document.body.classList.add('drive'); btn.blur(); UI.hint(tr_(phone ? 'Drag to drive, or open the map and the car goes there itself.' : 'Arrow keys or WASD to drive. Press M for the map and the car goes there itself.'), 9000); }
  music(); btn.onclick = begin;
  // the loading screen goes away only after the island has really been drawn, so nobody sees an empty page
  let shown = false, later = []; const nap = ms => new Promise(r => setTimeout(r, ms));
  // waits for the shaders without blocking the page, and moves the loading bar
  async function built(limit, tell) { const t = performance.now(); for (;;) { const l = R.info.programs, k = l.filter(p => p.isReady()).length; tell?.(k / l.length, performance.now() - t); if (k === l.length) return true; if (performance.now() - t > limit) return false; await nap(60); } }
  const par = !!R.getContext().getExtension('KHR_parallel_shader_compile');   // the browser can build shaders beside the page
  // one shader after the other, so driving stays smooth meanwhile
  async function upgrade(quick) { const ok = () => !STEPS[qi].lite; performance.mark('u0'); { R.setRenderTarget(look_.M); R.compile(scene, cam); R.setRenderTarget(null); await built(60000); } if (!ok()) return;
    await reflections(); const seen = new Set(), todo = []; scene.traverse(o => { const m = o.material?.userData?.rich, k = m && m.uuid + !!o.isInstancedMesh + o.receiveShadow; if (m && !seen.has(k)) { seen.add(k); todo.push([o, m]); } });
    if (quick) { dress(true); R.setRenderTarget(look_.M); R.compile(scene, cam); R.setRenderTarget(null); dress(false); const t = performance.now(); if (!await built(120000)) return; if (performance.now() - t > 600) quick = false; }
    else for (const [o, m] of todo) { const q = o.material; o.material = m; R.setRenderTarget(look_.M); R.compile(scene, cam); R.setRenderTarget(null); o.material = q; if (!await built(120000) || !ok()) return; await nap(200); }
    performance.mark('u2'); await look_.prepare(STEPS[qi].look, quick ? 0 : 3000); if (!ok()) return; performance.mark('u3');
    // draw each one once where nobody sees it, so the first real frame does not stutter
    const tiny = look_.tiny(STEPS[qi].look), c1 = cam.clone(); c1.layers.set(5); sun.layers.enable(5); hemi.layers.enable(5);
    for (const [o, m] of todo) { const q = o.material, v = o.visible, f = o.frustumCulled, tm = R.toneMapping; o.material = m; o.visible = true; o.frustumCulled = false; o.layers.enable(5); R.toneMapping = T.NoToneMapping; R.shadowMap.needsUpdate = false; R.setRenderTarget(tiny); R.render(scene, c1); R.setRenderTarget(null); R.toneMapping = tm; o.layers.disable(5); o.visible = v; o.frustumCulled = f; o.material = q; if (!quick) await nap(50); }
    tiny.dispose();
    if (!ok()) return; performance.mark('rich'); full = true; setQ(qi); }
  const on = () => { if (ready++) return; performance.mark('built'); UI.load(.90, 'Almost ready'); let n = 0;
    for (const s of STOPS) s.G.traverse(m => { if (m.isMesh && m !== s.film) { m.geometry.computeBoundingSphere(); m.updateWorldMatrix(true, false); const e = m.matrixWorld.elements, r = m.geometry.boundingSphere.radius * hypot(e[0], e[1], e[2]); if (r < 4) BITS.push({ m, r }); } });
    const warm = done => { if (n++ < 4) { frame(.016); draw(); setTimeout(() => requestAnimationFrame(() => warm(done)), 30); return; } time = 0; shown = true; performance.mark('shown'); btn.disabled = el('tourB').disabled = false; UI.load(1); done?.(); };
    // all shaders are built at the same time in the background, so the page keeps moving
    // effects that nobody sees yet are left for later
    later = scene.children.filter(o => o === clouds || o.name === 'vfx' || o === gate); later.forEach(o => scene.remove(o)); dress(false); R.setRenderTarget(look_.M); R.compile(scene, cam); R.setRenderTarget(null); later.forEach(o => scene.add(o)); const t0 = performance.now(); built(60000, (k, ms) => UI.load(.90 + .08 * k, ms > 5000 ? 'First visit takes longer' : 'Almost ready')).then(async () => { performance.mark('shaders'); const go_ = q => { busy = true; return upgrade(q).catch(e => console.warn(e)).finally(() => { busy = false; }); }, fast = par && performance.now() - t0 < 700;   // fast = the browser has saved the shaders from the last visit
      if (fast) await Promise.race([go_(true), nap(2500)]); warm(() => { if (!fast && (par || performance.now() - t0 < 2500)) nap(2500).then(() => go_(false)); }); }); };
  performance.mark('code');
  load.onLoad = () => leafy.then(on); load.onError = () => {}; setTimeout(on, 25000);
  window.__world = { RU, river, sun, S, frame, render: draw, vfx, look: look_, R, scene, cam, pace, q: () => qi, setQ, upgrade: () => upgrade(), probe, LOD, live, near_, smash, bump, shove, el0, begin, STOPS, GATES, pads, traffic, grass, hgt, way, race: () => race, hits, info: () => R.info.render, key };
  requestAnimationFrame(loop);
})();
