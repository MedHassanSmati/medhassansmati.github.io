// The picture finish of a game: light + fog + sky + grade in one named look, one final pass, four quality levels.
// Works with any three.js scene (0.170) and with the toy kit stage:  const look = stageLook(S, { look: 'toybox', quality: 'high' })
import * as T from './three.module.min.js';

// ---------- looks. Colours are strings, the rest numbers, so any two looks can be blended.
// light: sun colour, sp power, az/el direction in degrees (az 0 = from behind the camera), amb + ground = soft light, env = reflections, rim/rimP = light from behind
// air:   top/low sky, fog, near/far.   grade: ex exposure, tint, con contrast, sat, sh/shK shadow colour, hi/hiK highlight colour, lift = milky blacks
// extra: bl glow, th where glow starts, blur toy camera, vig corners, grain, rays/rayC/rx/ry light shafts from a point on the screen
//        ink/inkC outline, hatch pen lines, duo/duoA/duoB two-colour ramp, steps colour steps, px big pixels, wob slow wobble
const BASE = { top: '#2f9bf5', low: '#c6ebff', fog: '#c9e9fb', near: 26, far: 90, sun: '#fff1d6', sp: 2.4, az: -48, el: 55, amb: .85, ground: '#8a7a9a', env: .34, rim: '#ffffff', rimP: .5,
  ex: 1, tint: '#ffffff', con: .25, sat: 1.1, sh: '#1d2a78', shK: .1, hi: '#ffffff', hiK: 0, lift: 0, bl: .3, th: 1.1, blur: 1, vig: .14, grain: 0, rays: 0, rayC: '#ffffff', rx: .5, ry: 1.1,
  ink: 0, inkC: '#1d1440', hatch: 0, duo: 0, duoA: '#000000', duoB: '#ffffff', steps: 0, px: 1, wob: 0 };
export const LOOKS = {
  toybox: { name: 'Toy box', say: 'Clean noon light, honest colours, small-camera blur' },
  candy: { name: 'Candy', say: 'Pink air, soft shadows, everything a little brighter', top: '#ff8fd0', low: '#ffe9f4', fog: '#ffd9ec', near: 18, far: 70, sun: '#fff0e6', sp: 2.1, el: 62, amb: 1.25, ground: '#ff9fd8', rim: '#ffd0f0', rimP: .9, ex: 1.05, con: .12, sat: 1.2, sh: '#b0329a', shK: .2, hi: '#fff2c8', hiK: .12, lift: .04, bl: .5, th: .95, blur: 1.2, vig: .1 },
  storybook: { name: 'Storybook', say: 'Late sun, long shadows, warm paper', top: '#7fb6c9', low: '#ffd9a0', fog: '#f0c890', near: 16, far: 70, sun: '#ffb86a', sp: 3.7, az: -66, el: 26, amb: .58, ground: '#8a6a7a', rim: '#ffd89a', rimP: 1.1, ex: 1.03, tint: '#fff6e6', con: .26, sat: 1.02, sh: '#5a2a6a', shK: .24, hi: '#ffe2a6', hiK: .16, lift: .03, bl: .4, th: .95, vig: .26, grain: .022, rays: .3, rayC: '#ffd08a', rx: .05, ry: 1.05, duo: .16, duoA: '#4a2a4a', duoB: '#fff0cf' },
  moonlight: { name: 'Moonlight', say: 'Blue night you can still read, the hero keeps a bright edge', top: '#0b1550', low: '#3f63b8', fog: '#2c4a96', near: 14, far: 60, sun: '#c6d8ff', sp: 1.5, az: 40, el: 48, amb: .85, ground: '#3a2f80', env: .25, rim: '#bfe0ff', rimP: 3.4, ex: .74, tint: '#e6edff', con: .28, sat: .98, sh: '#1a1a70', shK: .3, hi: '#e6f0ff', hiK: .12, lift: .03, bl: .75, th: .85, vig: .38, rays: .2, rayC: '#9fc4ff', rx: .8, ry: 1.1 },
  neon: { name: 'Neon', say: 'Dark violet room, the glowing parts do the lighting', top: '#0d0530', low: '#6a1f96', fog: '#3a1270', near: 12, far: 55, sun: '#ffa8e2', sp: 1.15, az: -65, el: 38, amb: .42, ground: '#1f6aff', env: .2, rim: '#2ff0ff', rimP: 4.6, ex: .74, con: .34, sat: 1.25, sh: '#2a0a8a', shK: .35, hi: '#ffd6ff', hiK: .1, lift: .02, bl: 1.1, th: .75, vig: .4 },
  desert: { name: 'Desert noon', say: 'Hard white sun, short shadows, bleached air', top: '#1f86d0', low: '#a6dcf4', fog: '#ffe2ae', near: 11, far: 48, sun: '#fff0cc', sp: 3.5, az: -30, el: 74, amb: .7, ground: '#d88a4a', rim: '#fff0d0', rimP: .4, ex: 1.04, tint: '#fff6e8', con: .36, sat: .98, sh: '#8a3a1a', shK: .22, hi: '#fff0c0', hiK: .1, lift: .01, bl: .45, th: 1.05, blur: .6, vig: .1, wob: .25 },
  underwater: { name: 'Underwater', say: 'Teal fog close by, light shafts, a slow sway', top: '#2a9ae0', low: '#2fb4c8', fog: '#1f94b4', near: 6, far: 34, sun: '#dcfff4', sp: 2.1, az: -10, el: 78, amb: 1.05, ground: '#0f5a9a', rim: '#a8fff0', rimP: 1.4, ex: 1.02, tint: '#dcf8ff', con: .3, sat: 1.12, sh: '#063a7a', shK: .3, hi: '#d8fff0', hiK: .12, lift: .02, bl: .55, th: .9, vig: .34, rays: .5, rayC: '#c8fff0', rx: .38, ry: 1.12, wob: 1 },
  spooky: { name: 'Spooky', say: 'Green fog and violet shadows. A dare, not a nightmare', top: '#1c1440', low: '#6a58b8', fog: '#58a07c', near: 6.5, far: 30, sun: '#c8ffb0', sp: 1.7, az: 62, el: 34, amb: .8, ground: '#5a3a9a', env: .25, rim: '#d8a8ff', rimP: 2.6, ex: 1, con: .32, sat: .92, sh: '#3a1a7a', shK: .34, hi: '#eaffc0', hiK: .14, lift: .04, bl: .6, th: .85, vig: .42, grain: .02, rays: .22, rayC: '#b8ffb0', rx: .85, ry: 1.05 },
  handheld: { name: 'Old handheld', say: 'Big pixels, four greens, and an outline so the hero survives', top: '#6f9a5a', low: '#d8eaa0', fog: '#c8dc90', near: 16, far: 60, sun: '#ffffff', sp: 2.7, el: 50, amb: .7, ground: '#606060', rimP: .8, ex: .95, con: .7, sat: 0, shK: 0, bl: 0, blur: 0, vig: .08, duo: 1, duoA: '#12351f', duoB: '#d9ec9c', steps: 4, px: 3, ink: .9, inkC: '#12351f' },
  ink: { name: 'Ink', say: 'Pen outline and hatching on paper', top: '#f2e6cc', low: '#fff8e8', fog: '#fbf0d8', near: 16, far: 55, sun: '#fff6e0', sp: 2.7, az: -55, el: 42, amb: 1, ground: '#b0a0a0', rimP: 0, ex: 1.08, con: .18, sat: .55, sh: '#2a2050', shK: .2, hi: '#fff6e0', hiK: .25, lift: .04, bl: 0, blur: 0, vig: .12, grain: .03, ink: 1, inkC: '#221a3a', hatch: .8, duo: .34, duoA: '#2a2048', duoB: '#fff6e2' },
};
/** The same scene with an engine's default light and no finish: the honest "before". */
export const PLAIN = { ...BASE, name: 'Plain', top: '#87a5c0', low: '#a9bccb', fog: '#a9bccb', sun: '#ffffff', sp: 2, amb: 1, ground: '#808080', rimP: 0, con: 0, sat: 1, shK: 0, bl: 0, blur: 0, vig: 0 };
/** Quality levels. scale = share of the screen's pixels per side. */
export const LEVELS = {
  high: { msaa: 4, bloom: [2, 4, 8, 16], ao: 0, rays: 1, blur: 8, punch: 1, bright: 1 },
  mid: { msaa: 4, bloom: [4, 8, 16], ao: 0, rays: 0, blur: 5, punch: 1, bright: 1 },
  soft: { msaa: 2, bloom: [4, 8], ao: 0, rays: 0, blur: 0, punch: 0, bright: 1 },
  half: { msaa: 2, bloom: null, ao: 0, rays: 0, blur: 0, punch: 0, bright: 0 },
  tiny: { msaa: 0, bloom: null, ao: 0, rays: 0, blur: 0, punch: 0, bright: 0 },
  phone: { msaa: 4, bloom: null, ao: 0, rays: 0, blur: 0, punch: 0, bright: 0 },      // one extra pass, one read per pixel
  off: { direct: 1 },                                                                // no extra pass: light, sky, fog and tone map stay
};

const NUM = Object.keys(BASE).filter(k => typeof BASE[k] === 'number'), COL = Object.keys(BASE).filter(k => typeof BASE[k] === 'string');
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = k => k * k * (3 - 2 * k);
/** a look with every value filled in and colours ready to blend: name, or an object of changes on top of toybox */
export function full(look) { const o = { ...BASE, ...(typeof look === 'string' ? LOOKS[look] || miss(look) : look) }, r = {}; for (const k of NUM) r[k] = o[k]; for (const k of COL) r[k] = new T.Color(o[k]); return r; }
const miss = n => { throw Error(`no look "${n}". There are: ${Object.keys(LOOKS).join(', ')}`); };
export function blend(out, a, b, k) { for (const n of NUM) out[n] = a[n] + (b[n] - a[n]) * k; for (const n of COL) out[n].copy(a[n]).lerp(b[n], k); return out; }
const copyOf = p => blend(full({}), p, p, 0);

// ---------- shaders
const VS = 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
export const TONE = `vec3 toneToy(vec3 c){float x=min(c.r,min(c.g,c.b)),o=x<.08?x-6.25*x*x:.04;c-=o;float p=max(c.r,max(c.g,c.b));if(p<.76)return c;float d=.24,n=1.-d*d/(p+d-.76);c*=n/p;return mix(c,vec3(n),1.-1./(.15*(p-n)+1.));}`;   // Khronos PBR Neutral
const LIN = 'uniform sampler2D tD;uniform vec2 nf;float lin(vec2 p){float d=texture2D(tD,p).r;return nf.x*nf.y/(nf.y-d*(nf.y-nf.x));}';
const FINAL = `varying vec2 u;uniform sampler2D tC,tB,tA,tR;uniform vec2 px,res;uniform float uW;uniform vec3 tint,sh,hi,inkC,duoA,duoB,rayC,fc,powC;
uniform float ex,con,sat,shK,hiK,lift,bl,blur,vig,grain,rays,ink,hatch,duo,steps,cell,wob,t,punch,flash,hurt,pow1,focus,split;
#if defined(EDGE)||defined(AO)||defined(RAYS)
${LIN}
#endif
${TONE}
float bayer(vec2 p){p=mod(floor(p),4.);vec2 a=mod(p,2.),b=floor(p*.5);float q=a.x==a.y?(a.x<.5?0.:1.):(a.x>.5?2.:3.),r=b.x==b.y?(b.x<.5?0.:1.):(b.x>.5?2.:3.);return(q*4.+r+.5)/16.;}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
bool bad(vec3 c){return !(c.x>=0.&&c.x<60.&&c.y>=0.&&c.y<60.&&c.z>=0.&&c.z<60.);}
vec3 S3(vec2 q){vec3 c=texture2D(tC,q).rgb;if(bad(c))c=texture2D(tC,q+px*3.).rgb;if(bad(c))c=texture2D(tC,q-px*3.).rgb;return bad(c)?vec3(.5):c;}   // a broken pixel takes the colour beside it
void main(){vec2 q=u,fr=gl_FragCoord.xy;
  if(cell>1.01){vec2 g=res/cell;q=(floor(q*g)+.5)/g;}
  q+=wob*vec2(sin(q.y*19.+t*1.3),cos(q.x*15.+t*1.1))*.0016;
  vec3 c=S3(q);
  #if BLUR>0
  float k=blur*(smoothstep(.70,1.,u.y)*2.6+smoothstep(.12,0.,u.y)*1.8);
  #ifdef AO
  k*=smoothstep(.12,.5,abs(lin(q)-focus)/focus);           // never blur what stands next to the hero
  #endif
  if(k>.06){for(int i=0;i<BLUR;i++){float a=float(i)*2.4,r=sqrt((float(i)+.7)/float(BLUR))*k;c+=min(S3(q+vec2(cos(a),sin(a))*r*px*BSPR),vec3(4.));}c/=float(BLUR+1);}
  #endif
  #ifdef PUNCH
  if(punch>.004){vec2 d=u-.5;vec3 s=vec3(0.);for(int i=1;i<7;i++)s+=S3(q-d*float(i)*.02*punch);c=mix(c,s/6.,smoothstep(.01,.16,dot(d,d)));}
  #endif
  #ifdef AO
  vec2 h=px*1.5;float a=.25*(texture2D(tA,q+h).r+texture2D(tA,q-h).r+texture2D(tA,q+vec2(h.x,-h.y)).r+texture2D(tA,q+vec2(-h.x,h.y)).r);c*=mix(sh*.5+.12,vec3(1.),a);
  #endif
  #ifdef BLOOM
  c+=texture2D(tB,q).rgb*bl;
  #endif
  #ifdef RAYS
  c+=rayC*texture2D(tR,q).r*rays*smoothstep(.7,2.2,lin(q)/focus);        // shafts stay behind the hero
  #endif
  float RW=uW<=0.?1.:step(uW,u.x);vec3 cT=clamp(c,0.,1.),cF=max(c*tint*ex,0.)*.86;cF=clamp((cF*(2.51*cF+.03))/(cF*(2.43*cF+.59)+.14),0.,1.);c=mix(cT,mix(cF,toneToy(max(c*tint*ex,0.)),.35),RW);c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));   // from here on: screen values, like a photo tool
  float l=dot(c,vec3(.2126,.7152,.0722)),s2=l*l*(3.-2.*l);c+=(s2-l)*con;l=dot(c,vec3(.2126,.7152,.0722));
  c=mix(vec3(l),c,sat*(1.-hurt*.5)+pow1*.12);
  c=mix(c,sh+l*.6,shK*(1.-smoothstep(0.,.55,l)));c=mix(c,hi*(.25+.75*l),hiK*smoothstep(.45,1.,l));
  vec2 d=u-.5;float r=dot(d,d);c*=mix(vec3(1.),sh*.5+.35,vig*smoothstep(.12,.62,r*1.15)*1.5);
  if(steps>1.5)c=mix(c,floor(c*(steps-1.)+.5+(bayer(fr/max(cell,1.))-.5)*.55)/(steps-1.),clamp(steps-1.5,0.,1.));
  if(duo>.004)c=mix(c,mix(duoA,duoB,dot(c,vec3(.2126,.7152,.0722))),duo);
  c=c*(1.-lift)+lift;
  #ifdef EDGE
  if(ink>.004||hatch>.004){float w=max(max(1.,res.y/760.),cell);vec2 e=w/res;float z=lin(q),g=0.;g=max(abs(lin(q+vec2(e.x,0.))+lin(q-vec2(e.x,0.))-2.*z),abs(lin(q+vec2(0.,e.y))+lin(q-vec2(0.,e.y))-2.*z));
  float sky=step(nf.y*.6,z);float hl=smoothstep(.62,.3,l)*hatch*(1.-sky);float s=res.y/844.;float a1=abs(fract((fr.x+fr.y)/(6.*s))-.5)*2.,a3=abs(fract((fr.x-fr.y)/(6.*s))-.5)*2.;
  float pen=hl*max(smoothstep(.55,.8,a1),smoothstep(.55,.8,a3)*step(l,.3));c=mix(c,inkC,pen*.55);
  c=mix(c,inkC,ink*smoothstep(.006,.02,g/min(z,nf.y*.2)));}
  #endif
  c=mix(c,vec3(.62,.13,.2),clamp(hurt*smoothstep(.13,.6,r),0.,.62));c=mix(c,powC,pow1*smoothstep(.15,.55,r)*.7);
  c=mix(c,fc,clamp(flash,0.,1.));
  float n=ign(fr+floor(t*12.)*7.)-.5;c+=n*grain*2.;c+=(ign(fr+3.7)-.5)/255.;                                          // the last term hides colour bands in the sky
  if(uW>0.&&uW<1.){vec3 raw=cT*12.92;raw=mix(raw,1.055*pow(max(cT,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,cT));c=mix(raw,c,RW);c=mix(c,vec3(1.),smoothstep(2.4,.8,abs(u.x-uW)*res.x*(res.y>0.?1.:1.)));}else if(uW>=1.){c=mix(cT*12.92,1.055*pow(max(cT,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,cT));}
  gl_FragColor=vec4(c,1.);}`;
const DOWN = `varying vec2 u;uniform sampler2D tC;uniform vec2 px;uniform float th;vec3 b(vec2 p){vec3 c=texture2D(tC,p).rgb;return c.x>=0.&&c.x<60.&&c.y>=0.&&c.y<60.&&c.z>=0.&&c.z<60.?min(c,vec3(12.)):vec3(0.);}
void main(){vec3 c=(b(u+px)+b(u-px)+b(u+vec2(px.x,-px.y))+b(u+vec2(-px.x,px.y)))*.25;if(th>0.){float m=max(c.r,max(c.g,c.b)),k=clamp(m-th+.25,0.,.5);c*=max(k*k,m-th)/max(m,1e-4);}gl_FragColor=vec4(max(c,0.),1.);}`;
const UP = `varying vec2 u;uniform sampler2D tC,tB;uniform vec2 px;void main(){vec3 c=texture2D(tC,u+px).rgb+texture2D(tC,u-px).rgb+texture2D(tC,u+vec2(px.x,-px.y)).rgb+texture2D(tC,u+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(c*.25+texture2D(tB,u).rgb,1.);}`;
const AO = `varying vec2 u;${LIN}uniform vec2 px,pj;uniform float far1;vec3 P(vec2 p){p=(floor(p/px)+.5)*px;float z=lin(p);return vec3((p*2.-1.)*pj*z,-z);}
void main(){vec3 p=P(u);float o=0.;if(-p.z<far1){vec3 a=P(u+vec2(px.x,0.))-p,b=p-P(u-vec2(px.x,0.)),c=P(u+vec2(0.,px.y))-p,d=p-P(u-vec2(0.,px.y));
vec3 n=normalize(cross(abs(a.z)<abs(b.z)?a:b,abs(c.z)<abs(d.z)?c:d));float R=.45,s0=fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))*6.283;
for(int i=0;i<8;i++){float f=(float(i)+.6)/8.,g=float(i)*2.4+s0;vec2 q=u+vec2(cos(g),sin(g))*f*R/(-p.z)/pj*.5;vec3 v=P(q)-p;float l=dot(v,v);o+=max(0.,dot(v,n)/sqrt(l+1e-5)-.18)*smoothstep(R*R*2.,0.,l);}}
gl_FragColor=vec4(vec3(clamp(1.-o*.26,0.,1.)),1.);}`;
const RAYS = `varying vec2 u;uniform sampler2D tD;uniform vec2 at;void main(){vec2 d=(at-u)/12.;float s=0.,j=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));for(int i=0;i<12;i++){vec2 p=u+d*(float(i)+j)*.9;s+=(p.y>1.||p.x<0.||p.x>1.?.85:step(.9995,texture2D(tD,p).r))*(1.-float(i)/14.);}
float a=atan(u.x-at.x,at.y-u.y);float b=.55+.45*sin(a*17.)*sin(a*29.+1.7)*smoothstep(.12,.5,length(u-at));gl_FragColor=vec4(vec3(s/6.6*b*smoothstep(1.25,.1,length(u-at))),1.);}`;

// ---------- the pipeline
const quad = () => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); g.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2)); return g; };
const target = (w, h, o = {}) => { const small = !o.half, r = new T.WebGLRenderTarget(w, h, { type: o.type || T.HalfFloatType, format: small && !o.type ? T.RGBFormat : T.RGBAFormat, depthBuffer: !!o.depth, samples: o.samples || 0 }); if (small && !o.type) r.texture.internalFormat = 'R11F_G11F_B10F'; r.texture.generateMipmaps = false; return r; };   // 4 bytes a pixel, still brighter than white

/** The finish. new Look(renderer, scene, camera, { look, quality, sun, hemi, sky, calm }). Missing lights and sky are made for you and removed by dispose(). */
export class Look {
  constructor(R, scene, cam, o = {}) {
    Object.assign(this, { R, scene, cam, t: 0, cur: full(o.look || 'toybox'), state: { hurt: 0, hurtTo: 0, pow: 0, powTo: 0, powC: new T.Color('#ffd23c'), flash: 0, fc: new T.Color('#fff'), punch: 0 }, id: typeof o.look === 'string' ? o.look : o.look ? 'custom' : 'toybox', split: 0, focus: null, flashes: [], made: [], quads: 0, mats: {} });
    this.calm = o.calm ?? (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion:reduce)').matches); const S = scene, mk = x => { if (!o.gradeOnly) { S.add(x); this.made.push(x); } return x; };   // with gradeOnly the lights belong to the game: nothing is added
    this.was = { fog: S.fog, bg: S.background, envI: S.environmentIntensity, tm: R.toneMapping, te: R.toneMappingExposure, ac: R.autoClear };
    this.hemi = o.hemi || mk(new T.HemisphereLight('#fff', '#888', 1)); this.sun = o.sun || mk(new T.DirectionalLight('#fff', 2)); if (!o.sun) { mk(this.sun.target); const s = this.sun; s.castShadow = true; s.shadow.mapSize.set(1024, 1024); s.shadow.bias = -.0004; s.shadow.normalBias = .03; Object.assign(s.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 60 }); }
    this.rim = new T.DirectionalLight('#fff', 0); if (!o.gradeOnly) { mk(this.rim); mk(this.rim.target); } this.fogWas = S.fog && { c: S.fog.color, n: S.fog.near, f: S.fog.far }; if (!S.fog) S.fog = new T.Fog('#fff', 26, 90); if (!o.gradeOnly) S.fog.color = new T.Color();
    this.skyU = o.skyU || null; if (!o.sky && !o.skyU) { this.skyU = { top: { value: new T.Color() }, low: { value: new T.Color() } }; const m = this.dome = mk(new T.Mesh(new T.SphereGeometry(cam.far * .8, 24, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: this.skyU, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;uniform vec3 top,low;void main(){float y=normalize(d).y;gl_FragColor=vec4(mix(low,top,smoothstep(-.02,.55,y)),1.);}' }))); m.renderOrder = -1; m.frustumCulled = false; S.background = null; }
    this.sky = o.sky || this.dome; const sm = this.sky?.material; if (sm?.isShaderMaterial && !sm.fragmentShader.includes('colorspace_fragment')) { this.skyFS = sm.fragmentShader; sm.fragmentShader = sm.fragmentShader.replace(/\}\s*$/, '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}'); sm.needsUpdate = true; }   // so the sky is right when it is drawn straight to the screen
    this.q = new T.Mesh(quad(), null); this.q.frustumCulled = false; this.qs = new T.Scene(); this.qs.add(this.q); this.qc = new T.Camera();
    const U = this.U = {}; for (const k of ['tC', 'tB', 'tA', 'tR', 'tD']) U[k] = { value: null }; U.uW = { value: 0 }; for (const k of ['px', 'res', 'nf', 'at', 'pj']) U[k] = { value: new T.Vector2() }; for (const k of ['tint', 'sh', 'hi', 'inkC', 'duoA', 'duoB', 'rayC', 'fc', 'powC']) U[k] = { value: new T.Color() }; for (const k of 'ex con sat shK hiK lift bl blur vig grain rays ink hatch duo steps wob punch flash hurt focus split th far1 t'.split(' ')) U[k] = { value: 0 }; U.cell = { value: 1 }; U.pow1 = { value: 0 };
    this.gradeOnly = !!o.gradeOnly; this.level = 'high'; const v = R.getSize(new T.Vector2()); this.size(v.x, v.y, R.getPixelRatio()); this.quality(o.quality || 'high'); this.apply(this.cur);
  }
  // ----- choosing a look
  /** jump to a look at once */
  set(look) { this.cur = full(look); this.id = typeof look === 'string' ? look : 'custom'; this.go = null; return this; }
  /** melt into a look over some seconds. Can be called again half way. */
  to(look, secs = 1.2) { this.go = { a: copyOf(this.cur), b: full(look), k: 0, s: Math.max(.01, secs) }; this.id = typeof look === 'string' ? look : 'custom'; return this; }
  /** hold a mix of two looks: a day to night clock, or how close the player is to a cave */
  mix(a, b, k) { this.go = null; blend(this.cur, full(a), full(b), soft(clamp(k))); this.id = 'mix'; return this; }
  // ----- game states
  /** low health, 0 to 1. Eases in, greys the picture, darkens the edge red, breathes slowly */
  hurt(k) { this.state.hurtTo = clamp(k); return this; }
  /** power-up, 0 to 1, with its colour at the edge */
  power(k, color) { this.state.powTo = clamp(k); if (color) this.state.powC.set(color); return this; }
  /** hit flash. At most one every half second (safe for photosensitive players). Returns false when it was held back */
  flash(k = .35, color = '#ffffff') { if (this.t - (this.flashes.at(-1) ?? -9) < .5) return false; this.flashes = [this.t]; this.state.flash = Math.min(k, this.calm ? .09 : .5); this.state.fc.set(color); return true; }
  /** short zoom blur, high and mid only */
  punch(k = .6) { if (!this.calm) this.state.punch = k; return this; }
  // ----- quality and size
  quality(name) { const L = LEVELS[name]; if (!L) throw Error('quality is high, mid, phone or off'); this.level = name; this.L = L; this.build(); return this; }
  size(w, h, ratio = 1) { this.w = Math.max(1, Math.round(w * ratio)); this.h = Math.max(1, Math.round(h * ratio)); this.cssW = w; this.cssH = h; this.ratio = ratio; if (this.L) this.build(); return this; }
  build() {
    this.free(); const { w, h, L } = this; if (L.direct) return; this.edge = null; this.need();
    const at = k => [Math.max(1, Math.ceil(w / k)), Math.max(1, Math.ceil(h / k))]; if (L.bloom) this.B = L.bloom.map(k => target(...at(k))); if (L.bloom) this.C = L.bloom.slice(0, -1).map(k => target(...at(k)));
    if (L.ao) this.A = target(...at(2), { type: T.UnsignedByteType }); if (L.rays) this.Y = target(...at(4), { type: T.UnsignedByteType });
  }
  // the scene picture is only given a readable depth when something needs it: storing depth costs memory traffic on a phone
  need() { const L = this.L, edge = this.cur.ink > .004 || this.cur.hatch > .004, depth = !!(edge || L.ao || L.rays); if (this.M && this.edge === edge) return; if (!this.M || depth !== this.depth) { this.M?.depthTexture?.dispose(); this.M?.dispose(); this.M = target(this.w, this.h, { depth: 1, samples: L.msaa }); if (depth) this.M.depthTexture = new T.DepthTexture(this.w, this.h, T.UnsignedIntType); this.depth = depth; } this.edge = edge; }
  free() { for (const r of [this.M, this.A, this.Y, ...(this.B || []), ...(this.C || [])]) { r?.depthTexture?.dispose(); r?.dispose(); } this.M = this.A = this.Y = this.B = this.C = null; }
  mat(key, fs, defs = {}) { return this.mats[key] ||= new T.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, defines: defs, uniforms: this.U, depthTest: false, depthWrite: false, toneMapped: false, blending: T.NoBlending }); }
  final() { const L = this.L, d = { BLUR: this.cur.blur > .02 ? L.blur : 0, BSPR: L.blur > 5 ? '1.7' : '1.4' }; if (L.bloom && this.cur.bl > .004) d.BLOOM = 1; if (L.ao) d.AO = 1; if (L.rays && this.cur.rays > .004) d.RAYS = 1; if (L.punch && this.state.punch > .004) d.PUNCH = 1; if (this.edge) d.EDGE = 1; return this.mat('F' + JSON.stringify(d), FINAL, d); }
  /** build the shaders of a level in the background. The picture keeps running with the level it has */
  async prepare(name, wait = 3000) { const was = this.L, cur = this.cur.rays, sp = this.state.punch, L = LEVELS[name], jobs = [], list = [], add = (m, to) => { list.push([m, to]); this.q.material = m; this.R.setRenderTarget(to); jobs.push(this.R.compileAsync(this.qs, this.qc)); }; this.L = L;
    for (const r of [0, .3]) for (const p of [0, 1]) { this.cur.rays = r; this.state.punch = p; add(this.final(), null); } if (L.bloom) { add(this.mat('D', DOWN), this.M); add(this.mat('U', UP), this.M); } if (L.rays) add(this.mat('R', RAYS), this.M);
    this.L = was; this.cur.rays = cur; this.state.punch = sp; this.R.setRenderTarget(null); await Promise.all(jobs); await new Promise(r => setTimeout(r, wait));   // some browsers say ready a little too early
    // the first drawing with a shader is slow too: draw one hidden pixel with each, one per frame
    const R = this.R, small = target(8, 8), ac = R.autoClear; for (const [m, to] of list) { await new Promise(r => requestAnimationFrame(r)); this.U.tC.value ||= small.texture; this.q.material = m; R.autoClear = false; if (to) R.setRenderTarget(small); else { R.setRenderTarget(null); R.setScissorTest(true); R.setScissor(0, 0, 1, 1); } R.render(this.qs, this.qc); R.setScissorTest(false); R.setRenderTarget(null); R.autoClear = ac; } small.dispose(); }
  /** a tiny target like the one the scene is drawn into at a level */
  tiny(name) { return target(8, 8, { depth: 1, samples: LEVELS[name].msaa }); }
  /** build every shader now, behind a loading screen, so no look or hit stutters later */
  warm() { const was = this.cur.rays, sp = this.state.punch; for (const r of [0, .3]) for (const p of [0, 1]) { this.cur.rays = r; this.state.punch = p; if (this.L.direct) continue; this.need(); this.q.material = this.final(); this.R.compile(this.qs, this.qc); } this.cur.rays = was; this.state.punch = sp; if (!this.L.direct) this.need(); return this; }
  // ----- each frame
  step(dt) {
    this.t += dt; const g = this.go, s = this.state; if (g) { g.k = Math.min(1, g.k + dt / g.s); blend(this.cur, g.a, g.b, soft(g.k)); if (g.k >= 1) this.go = null; }
    const e = 1 - Math.exp(-dt * 5); s.hurt += (s.hurtTo - s.hurt) * e; s.pow += (s.powTo - s.pow) * e; s.flash = Math.max(0, s.flash - dt * 1.8); s.punch = Math.max(0, s.punch - dt * 3.4 * (.25 + s.punch));
  }
  /** put light, fog and sky values into the scene */
  apply(p) {
    if (this.gradeOnly) { this.rim.intensity = 0; this.onApply?.(p); return; }   // light, fog and sky belong to somebody else (a place from game-worlds)
    const { scene: S, sun, hemi, rim, skyU } = this, r = Math.PI / 180, at = this.focus || sun.target.position, dir = (az, el, v) => v.set(Math.sin(az * r) * Math.cos(el * r), Math.sin(el * r), Math.cos(az * r) * Math.cos(el * r)); if (this.focus) sun.target.position.copy(this.focus);
    sun.color.copy(p.sun); sun.intensity = p.sp; dir(p.az, p.el, sun.position).multiplyScalar(22).add(at); hemi.color.copy(p.low).lerp(WHITE, .5); hemi.groundColor.copy(p.ground); hemi.intensity = p.amb; rim.color.copy(p.rim); rim.intensity = p.rimP; dir(p.az > 0 ? -118 : 118, 28, rim.position).multiplyScalar(20).add(at); rim.target.position.copy(at);
    S.environmentIntensity = p.env; if (S.fog?.isFog) { S.fog.color.copy(p.fog); S.fog.near = p.near; S.fog.far = p.far; } if (skyU) { skyU.top.value.copy(p.top); skyU.low.value.copy(p.low); if (skyU.sun) skyU.sun.value.copy(p.sun); } if (this.dome) this.dome.position.copy(this.cam.position); this.onApply?.(p);
  }
  pass(mat, to) { this.q.material = mat; this.R.setRenderTarget(to); this.R.render(this.qs, this.qc); this.quads++; }
  raw(p) { const R = this.R; R.setRenderTarget(null); R.toneMapping = T.NeutralToneMapping; R.toneMappingExposure = p.ex; R.render(this.scene, this.cam); }
  draw() {
    const { R, L, U, cur: p, state: s, cam } = this, W = this.cssW, H = this.cssH; this.quads = 0; R.autoClear = true; const sp = clamp(this.split);
    if (sp > 0) { this.apply(PLAINF); const tm = R.toneMapping; R.setRenderTarget(null); R.setScissorTest(true); R.setScissor(0, 0, W * sp, H); R.toneMapping = T.NoToneMapping; R.render(this.scene, cam); R.toneMapping = tm; if (sp >= 1) { R.setScissorTest(false); this.badge(0); return; } }
    this.apply(p); if (L.direct) { if (sp > 0) R.setScissor(W * sp, 0, W, H); this.raw(p); R.setScissorTest(false); this.badge(1); return; } this.badge(0); this.need();
    const tm = R.toneMapping; R.toneMapping = T.NoToneMapping; R.setScissorTest(false); R.setRenderTarget(this.M); R.render(this.scene, cam); const M = this.M; R.autoClear = false;
    U.tD.value = M.depthTexture; U.nf.value.set(cam.near, cam.far); const th = Math.tan((cam.fov || 50) * Math.PI / 360) / (cam.zoom || 1); U.pj.value.set(th * cam.aspect, th);
    if (L.bloom && p.bl > .004) { let src = M; const B = this.B, C = this.C; B.forEach((b, i) => { U.tC.value = src.texture; const k = i ? 1 : L.bloom[0] / 2; U.px.value.set(k / src.width * .75, k / src.height * .75); U.th.value = i ? 0 : p.th; this.pass(this.mat('D', DOWN), b); src = b; }); for (let i = B.length - 2; i >= 0; i--) { U.tC.value = src.texture; U.tB.value = B[i].texture; U.px.value.set(.75 / src.width, .75 / src.height); this.pass(this.mat('U', UP), C[i]); src = C[i]; } this.glow = src; }
    U.px.value.set(1 / this.w, 1 / this.h); if (L.ao) { U.far1.value = p.far * .8; this.pass(this.mat('A', AO), this.A); } if (L.rays && p.rays > .004) { U.at.value.set(p.rx, p.ry); this.pass(this.mat('R', RAYS), this.Y); }
    for (const k of ['ex', 'con', 'sat', 'shK', 'hiK', 'lift', 'blur', 'vig', 'rays', 'ink', 'hatch', 'duo', 'steps']) U[k].value = p[k]; U.bl.value = p.bl / (L.bloom ? L.bloom.length * .6 : 1); for (const k of ['sh', 'hi', 'inkC', 'duoA', 'duoB']) U[k].value.copy(p[k]).convertLinearToSRGB(); U.tint.value.copy(p.tint); U.rayC.value.copy(p.rayC); U.fc.value.copy(s.fc).convertLinearToSRGB(); U.powC.value.copy(s.powC).convertLinearToSRGB();
    U.cell.value = p.px > 1.01 ? p.px * this.ratio : 1; U.res.value.set(this.w, this.h); U.grain.value = p.grain; U.wob.value = this.calm ? 0 : p.wob; U.t.value = this.calm ? 0 : this.t; U.punch.value = s.punch; U.flash.value = s.flash; U.hurt.value = s.hurt * (this.calm ? 1 : 1 + .12 * Math.sin(this.t * 5)); U.pow1.value = s.pow; U.focus.value = this.focus ? cam.position.distanceTo(this.focus) : 8;
    U.tC.value = M.texture; U.tB.value = this.glow?.texture || null; U.tA.value = this.A?.texture || null; U.tR.value = this.Y?.texture || null; if (sp > 0) { R.setScissorTest(true); R.setScissor(W * sp, 0, W, H); } this.pass(this.final(), null); R.setScissorTest(false); R.autoClear = this.was.ac; R.toneMapping = tm;
  }
  // with no final pass the low health and power-up edges are drawn by the page, so they never go missing
  badge(on) { const s = this.state, k = on ? Math.max(s.hurt, s.pow) : 0; if (!this.el) { if (k < .02 || !this.R.domElement.parentNode) return; this.el = document.createElement('div'); this.el.style.cssText = 'position:absolute;inset:0;pointer-events:none'; this.R.domElement.after(this.el); } this.el.style.opacity = k < .02 ? 0 : k * .8; if (k >= .02) this.el.style.background = `radial-gradient(ellipse at center,transparent 45%,${s.hurt >= s.pow ? '#9e2133' : '#' + s.powC.getHexString()} 115%)`; }
  /** what this level asks of the graphics chip: extra passes, pixels written, texture reads and memory traffic per frame, for the current look */
  cost() {
    const { w, h, L, cur: p } = this, rows = [], add = (name, W, H, reads, out = 4) => rows.push({ name, w: W, h: H, reads, mpx: W * H / 1e6, mb: W * H * (reads * 4 + out) / 1e6 }), at = k => [Math.ceil(w / k), Math.ceil(h / k)]; if (L.direct) return { passes: 0, reads: 0, mpx: 0, mb: 0, rows };
    if (L.bloom && p.bl > .004) { L.bloom.forEach(k => add('glow down 1/' + k, ...at(k), 4)); [...L.bloom].reverse().slice(1).forEach(k => add('glow up 1/' + k, ...at(k), 5)); } if (L.ao) add('contact shadow 1/2', ...at(2), 13); if (L.rays && p.rays > .004) add('light shafts 1/4', ...at(4), 12);
    const soft = p.blur > .02 && L.blur ? L.blur * .36 : 0; add('final', w, h, 1 + soft + (L.ao ? 5 : 0) + (L.bloom && p.bl > .004 ? 1 : 0) + (L.rays && p.rays > .004 ? 1 : 0) + (p.ink > .004 || p.hatch > .004 ? 5 : 0)); const sum = k => rows.reduce((a, r) => a + r[k], 0); return { passes: rows.length, reads: +(rows.reduce((a, r) => a + r.reads * r.w * r.h, 0) / (w * h)).toFixed(1), mpx: +sum('mpx').toFixed(2), mb: +sum('mb').toFixed(1), rows };
  }
  dispose() {
    this.free(); for (const m of Object.values(this.mats)) m.dispose(); this.q.geometry.dispose(); this.el?.remove(); for (const x of this.made) { x.removeFromParent(); x.dispose?.(); x.geometry?.dispose(); x.material?.dispose(); } const S = this.scene, w = this.was; if (this.skyFS && !this.dome) { this.sky.material.fragmentShader = this.skyFS; this.sky.material.needsUpdate = true; }
    if (!this.gradeOnly) S.fog = w.fog; if (this.fogWas && !this.gradeOnly) { S.fog.color = this.fogWas.c; S.fog.near = this.fogWas.n; S.fog.far = this.fogWas.f; } S.background = w.bg; if (!this.gradeOnly) S.environmentIntensity = w.envI; this.R.toneMapping = w.tm; this.R.toneMappingExposure = w.te; this.R.autoClear = w.ac; this.R.setScissorTest(false); this.R.setRenderTarget(null);
  }
}
const WHITE = new T.Color('#fff'), PLAINF = full(PLAIN);

/** Put the finish on a toy kit stage. Drives S.mood, the lights, the sky and takes the place of S.post. dispose() gives everything back. */
export function stageLook(S, o = {}) {
  let sky = null; S.scene.traverse(m => { if (m.isMesh && m.material?.uniforms?.top && m.material.uniforms.low) sky = m; }); const post = S.post, was = { render: post.render, size: post.size, flash: S.flash, punch: S.punch, sunP: S.sun.position.clone(), g: S.hemi.groundColor.clone(), mood: Object.fromEntries(Object.entries(S.mood).map(([k, v]) => [k, v.isColor ? v.clone() : v])) };
  const L = new Look(S.R, S.scene, S.cam, { sun: S.sun, hemi: S.hemi, sky, skyU: sky?.material.uniforms, calm: S.calm, ...o }); let last = S.t;
  L.onApply = p => { const m = S.mood; if (L.gradeOnly) { m.sat = p.sat; m.bl = p.bl; return; } m.top.copy(p.top); m.low.copy(p.low); m.fog.copy(p.fog); m.sun.copy(p.sun); m.sp = p.sp; m.amb = p.amb; m.sat = p.sat; m.bl = p.bl; };
  post.render = dt => { const n = S.view.target?.pos || (S.view.target ?? S.focus); L.focus = n; L.step(Math.max(dt, S.t - last)); last = S.t; L.draw(); };   // S.t: also right when a test steps many frames and draws once
  post.size = (w, h, r) => { was.size.call(post, w, h, r); L.size(w, h, r); }; S.flash = (k, c) => L.flash(k, c); S.punch = k => L.punch(k); L.size(S.W, S.H, S.R.getPixelRatio());
  const end = L.dispose.bind(L); L.dispose = () => { end(); post.render = was.render; post.size = was.size; S.flash = was.flash; S.punch = was.punch; if (!L.gradeOnly) S.sun.position.copy(was.sunP); S.hemi.groundColor.copy(was.g); if (!L.gradeOnly) for (const [k, v] of Object.entries(was.mood)) if (v?.isColor) S.mood[k].copy(v); else S.mood[k] = v; }; return L;
}

/** Draw the planes picture for look_check.py: hero red, things to play with green, the world blue, sky black. Take a screenshot right after. */
export function planes(R, scene, cam, { hero = [], play = [] }) {
  const mk = c => new T.MeshBasicMaterial({ color: c, fog: false, toneMapped: false }), M = { h: mk('#ff0000'), p: mk('#00ff00'), w: mk('#0000ff'), s: new T.MeshBasicMaterial({ color: '#000', fog: false, side: T.BackSide, depthWrite: false }) }, H = new Set(), P = new Set(), back = []; for (const o of hero) o.traverse(x => H.add(x)); for (const o of play) o.traverse(x => P.add(x));
  scene.traverse(o => { if (o.isMesh) { back.push([o, o.material]); o.material = o.material?.side === T.BackSide && !o.material.depthWrite ? M.s : H.has(o) ? M.h : P.has(o) ? M.p : M.w; } else if (o.isSprite || o.isPoints || o.isLine) { back.push([o, null, o.visible]); o.visible = false; } });
  const tm = R.toneMapping, bg = scene.background; R.toneMapping = T.NoToneMapping; scene.background = new T.Color('#000'); R.setRenderTarget(null); R.setScissorTest(false); R.render(scene, cam); R.toneMapping = tm; scene.background = bg; for (const [o, m, v] of back) { if (m) o.material = m; else o.visible = v; } for (const m of Object.values(M)) m.dispose();
}
