// The realistic look. Twelve techniques in one place, and a wipe line that shows the flat toy version on its left side.
// 1 procedural noise, 2 bumps, 3 roughness, 4 ambient occlusion (look.js), 5 soft shadows, 6 light through leaves and cloth,
// 7 mirror water, 8 caustics, 9 rim light, 10 haze, 11 glow, 12 film tone mapping (look.js)
import * as T from './three.module.min.js';

export const SUN = new T.Vector3(-.24, .215, .95).normalize();
// smooth random values in a small 3D picture: one read instead of eight sums for every pixel
const noiseTex = (() => { const n = 64, d = new Uint8Array(n * n * n); let s = 1234567; for (let i = 0; i < d.length; i++) { s = Math.imul(s, 1664525) + 1013904223 | 0; d[i] = s >>> 24; } const t = new T.Data3DTexture(d, n, n, n); t.format = T.RedFormat; t.minFilter = t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t; })();
export const RU = { tN3: { value: noiseTex }, uW: { value: 0 }, uRes: { value: new T.Vector2(1, 1) }, uT: { value: 0 }, uN: { value: 0 }, uCar: { value: new T.Vector3() }, uDir: { value: new T.Vector3(0, 0, 1) } };   // uN: night 0 to 1; uCar, uDir: headlights   // uW: place of the wipe line, 0 = all real, 1 = all toy
// a white dot as the picture of plain surfaces: then they share one shader with the ones that have a picture
const WHITE = new T.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); WHITE.colorSpace = T.SRGBColorSpace; WHITE.needsUpdate = true;
/** every surface has a rich material and a small twin of it */
const pair = (rich, twin) => { rich.userData.twin = twin; twin.userData.rich = rich; return rich; };
const f3 = v => `vec3(${v.x.toFixed(4)},${v.y.toFixed(4)},${v.z.toFixed(4)})`;

export const NOISE = `
#define SUNDIR ${f3(SUN)}
uniform float uW,uT,uN;uniform vec2 uRes;uniform highp sampler3D tN3;
float isReal(){return uW<=0.?1.:step(uW*uRes.x,gl_FragCoord.x);}
float h31(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float n3(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return textureLod(tN3,(i+f+.5)*.015625,0.).r;}
float fbm(vec3 p){return n3(p)*.56+n3(p*2.1+3.7)*.29+n3(p*4.3+9.2)*.15;}
vec3 lin(vec3 c){return pow(c,vec3(2.2));}
// sunset sky, linear light
vec3 skyReal(vec3 d,float clouds){float y=max(d.y,0.),s=max(dot(d,SUNDIR),0.),side=.5+.5*dot(normalize(d.xz+1e-4),normalize(SUNDIR.xz));
  vec3 hor=mix(vec3(.80,.52,.62),vec3(1.,.68,.42),pow(side,5.)),mid=mix(vec3(.54,.42,.70),vec3(.90,.50,.55),side*side),top=vec3(.30,.30,.60);hor=mix(hor,vec3(.24,.27,.46)+.10*pow(side,4.),uN);mid=mix(mid,vec3(.15,.17,.36),uN);top=mix(top,vec3(.07,.08,.23),uN);
  vec3 c=mix(hor,mid,smoothstep(0.,.26,y));c=mix(c,top,smoothstep(.2,.85,y));
  if(clouds>0.&&y>.01){vec2 q=d.xz/(y+.16);float n=fbm(vec3(q.x*.9+q.y*.35,uT*.012,q.y*.42))*.7+fbm(vec3(q*2.6,3.+uT*.02))*.3;float k=smoothstep(.47,.72,n)*smoothstep(.01,.14,y);c=mix(c,mix(vec3(.80,.52,.66),mix(vec3(1.,.83,.66),vec3(.42,.46,.66),uN),pow(s,2.)*.8+.2*side)*mix(vec3(1.),vec3(.42,.45,.62),uN),k*.8);}
  c=lin(c);c+=mix(vec3(1.,.56,.24),vec3(.10,.13,.22),uN)*(pow(s,10.)*.45+pow(s,90.)*1.3);bool ok=c.x>=0.&&c.x<9.&&c.y>=0.&&c.y<9.&&c.z>=0.&&c.z<9.;return ok?c:lin(mix(hor,mid,.7));}
vec3 hazeCol(vec3 d){return skyReal(normalize(vec3(d.x,.03,d.z)),0.);}
`;
export const skyMat = () => pair(skyOf(1), skyOf(0));
const skyOf = full => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: RU,
  vertexShader: 'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: NOISE + `varying vec3 p;void main(){vec3 d=normalize(p),c;float h=max(d.y,0.);
    if(isReal()<.5){c=lin(mix(vec3(.80,.93,.98),vec3(.42,.72,.93),pow(min(h*2.2,1.),.7)));c=mix(c,lin(vec3(1.,.9,.45)),step(.9965,dot(d,SUNDIR)));}
    else{c=skyReal(d,${full ? '1.' : '0.'});float s=dot(d,SUNDIR);c+=mix(vec3(1.,.82,.55)*9.,vec3(1.,1.02,1.1)*2.2*(.75+.25*n3(d*70.)),uN)*smoothstep(mix(.9986,.9991,uN),mix(.9992,.9993,uN),s);if(uN>.01){vec3 g=floor(d*430.);float st=step(.9976,h31(g))*smoothstep(.03,.25,d.y);c+=st*uN*(.5+.5*sin(uT*2.+g.x))*vec3(.8,.85,1.);}}
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }` });

/** Which surface a colour of the builder stands for */
const KIND = { 1: '#545b6e', 2: '#f6dfa6 #efd394 #fff3d6 #dcb478 #e9d6ae', 3: '#8fb04a #87a944 #9cb655 #7fa23d #9dbd58 #8fb64f', 4: '#fdfaf2 #ffffff #fff #f2efe6 #eef1f5', 5: '#b98a54 #a97a47 #8a5f38 #c98a45 #a56c31 #a5673a #c17a45 #7a4a22 #b9854c #e0a65a #d9a878 #cc9762 #7f8a63 #8d9870',
  6: '#3f8f4e #4fa257 #2f7a4d #5a9b4c #6cab55 #76a035 #b4d06a #6f9a37 #d9306f #e85a93', 7: '#ffd98a #8fe3ff #ffe48a #9ff0c0', 8: '#d8c7a4 #c4b08a #8b93a3' };
const kinds = new Map(), key = c => [c.r, c.g, c.b].map(v => Math.round(v * 2000)).join(); for (const k in KIND) for (const h of KIND[k].split(' ')) kinds.set(key(new T.Color(h)), +k);
const tmp = new T.Color(); export const kindOf = (r, g, b) => kinds.get(key(tmp.setRGB(r, g, b, T.LinearSRGBColorSpace))) || 0;

/** Turns a MeshStandardMaterial into the shared material. local = the pattern sticks to the moving object */
export function real(m, { local = false, lite = false, kind = null, baked = false, sway = false, blades = null, cards = false } = {}) {
  m.userData.real = 1; const uKd = { value: kind ?? 0 };   // the surface number is a value, not text in the shader: one shader serves many surfaces
  const vertex = s => { Object.assign(s.uniforms, RU, blades || {}, { uKd });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${kind == null ? 'attribute float kind;' : 'uniform float uKd;'}varying float vKd;${baked ? 'attribute float ao;varying float vAo;' : ''}varying vec3 vWp,vNp;${sway || blades ? 'uniform float uT;' : ''}${blades ? 'attribute vec3 aO;uniform sampler2D tGr;uniform vec2 uGc;uniform float uGs;uniform vec3 uCarG;varying float vGr;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        ${sway ? `{float sh=max(position.y-.4,0.),ph=instanceMatrix[3].x*.3+instanceMatrix[3].z*.21;${cards ? 'transformed.xz+=vec2(sin(uT*2.6+position.x*3.+position.y*2.),cos(uT*2.2+position.z*3.+position.y))*.028*min(1.,position.y);' : ''}transformed.xz+=vec2(sin(uT*1.15+ph)+.4*sin(uT*2.9+ph*2.+position.x*2.),cos(uT*.95+ph)*.6+.3*sin(uT*3.3+position.z*2.5))*sh*sh*.0065;}` : ''}
        ${blades ? `{vec2 rel=(fract(aO.xy-uGc/uGs+.5)-.5)*uGs,gp=uGc+rel;vec4 gm=texture2D(tGr,(gp-vec2(-130.,-72.))/vec2(260.,480.));float k=step(.55,gm.g)*smoothstep(.5,.40,max(abs(rel.x),abs(rel.y))/uGs)*(.34+.34*aO.z+.24*sin(gp.x*.21+sin(gp.y*.17)*2.)*sin(gp.y*.11+1.)),an=aO.z*44.;vec2 cp=gp-uCarG.xy;float cd=length(cp);k*=mix(.25,1.,smoothstep(1.,2.4,cd));vec3 b=position;b.xz=mat2(cos(an),-sin(an),sin(an),cos(an))*b.xz;vGr=b.y;float wi=sin(uT*1.7+gp.x*.22+gp.y*.13)*.6+sin(uT*3.1+gp.x*.5-gp.y*.3)*.25+.3;b.xz*=(.6+.8*k)*step(.01,k);b.xz+=vec2(.8,.45)*wi*b.y*b.y*.34*k+normalize(cp+1e-3)*b.y*.5*k*smoothstep(3.4,1.2,cd);b.y*=k;transformed=vec3(gp.x+b.x,gm.r+b.y-.03,gp.y+b.z);}` : ''}
        vec4 wq=vec4(transformed,1.);vNp=position;
        #ifdef USE_INSTANCING
        wq=instanceMatrix*wq;vNp+=instanceMatrix[3].xyz;
        #endif
        vWp=(modelMatrix*wq).xyz;${local ? '' : 'vNp=vWp;'}${baked ? 'vAo=ao;' : ''}vKd=${kind == null ? 'kind' : 'uKd'};`); };
  m.onBeforeCompile = s => { vertex(s);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vKd;varying vec3 vWp,vNp;${baked ? 'varying float vAo;' : ''}${blades ? 'varying float vGr;' : ''}uniform vec3 uCar,uDir;${NOISE}
      float gR,gH,gRough,gSss,gGlow,gMet,gMir;vec3 gFlat;
      vec3 bump(vec3 sp,vec3 n,float h,float fd){vec3 sx=dFdx(sp),sy=dFdy(sp),r1=cross(sy,n),r2=cross(n,sx);float det=dot(sx,r1)*fd;vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);return normalize(abs(det)*n-g);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${sway ? 'if(length(vViewPosition)<8.&&n3(vec3(gl_FragCoord.xy*.9,1.))>length(vViewPosition)/8.-.12)discard;' : ''}
      gR=isReal();gFlat=diffuseColor.rgb;gH=0.;gRough=.62;gSss=0.;gGlow=0.;gMet=0.;gMir=0.;
      vec3 fn_=normalize(cross(dFdx(vWp),dFdy(vWp)));
      if(gR>.5){float k=floor(vKd+.5);vec3 q=vNp,a=diffuseColor.rgb;float dist=length(vViewPosition),near=smoothstep(90.,12.,dist);
        a=mix(a,vec3(dot(a,vec3(.3,.6,.1))),.12);
        if(k==1.){float big=fbm(q*.16),fine=n3(q*11.),m=n3(q*vec3(1.6,1.,.5));a=vec3(.115,.098,.092)*(.72+.45*big+.38*(fine-.5)*near+.2*m);
          float cr=smoothstep(.010,.0,abs(fbm(q*.5+4.)-.5))*near*smoothstep(.42,.56,n3(q*.19+30.));a*=1.-.35*cr;float wet=smoothstep(.54,.66,big);gRough=mix(.93,.30,wet*.85)-.06*fine;a*=1.-.3*wet;a=mix(a,vec3(.42,.27,.17),smoothstep(.58,.75,fbm(q*.42+20.))*.55);gH=(fine*.012-cr*.007)*near;}
        else if(k==2.){float d=fbm(q*.33),rp=sin(q.z*3.4+q.x*.9+d*9.)*.5+.5,g=n3(q*16.);a*=mix(vec3(.62,.52,.46),vec3(1.02,.92,.82),d)*(.86+.2*rp*near+.22*(g-.5)*near);gRough=.95;gH=(rp*.035+g*.02)*near;}
        else if(k==3.){float p=fbm(q*.07),m=fbm(q*.5+8.),g=n3(vec3(q.x*9.,0.,q.z*9.)),g2=n3(vec3(q.x*31.,2.,q.z*23.));a=mix(vec3(.095,.165,.03),vec3(.27,.27,.08),smoothstep(.44,.80,p*.6+m*.4));a*=.55+.55*m+(g-.5)*.55*near+(g2-.5)*.5*near;a=mix(a,vec3(.30,.20,.11),smoothstep(.66,.74,m)*.45);gRough=.97;gSss=.10;gH=(g*.09+g2*.035)*near;}
        else if(k==4.){float st=fbm(vec3(q.x*1.3,q.y*.35,q.z*1.3)),g=n3(q*7.);a*=.70+.30*smoothstep(.25,.62,st)+(g-.5)*.10*near;a=mix(a,vec3(.42,.27,.18),smoothstep(1.7,0.,vWp.y+st*.9)*.55);gRough=.88;gH=(g*.018+st*.05)*near;}
        else if(k==5.){float gr=n3(q*${cards ? 'vec3(15.,1.5,15.)' : 'vec3(2.4,19.,2.4)'}),b=fbm(q*1.1);a*=.50+.42*b+.36*gr;gRough=.80;gH=gr*.022*near;}
        else if(k==6.){float b=fbm(q*1.4),g=n3(q*8.);a*=${cards ? '.72+.50*b' : '.48+.62*b+.3*(g-.5)'};gRough=.74;gSss=${cards ? '.24;a=max(mix(vec3(dot(a,vec3(.3,.6,.1))),a,1.28),0.)*.80' : '.62'};gH=g*.03*near;}
        else if(k==7.){gGlow=1.;}
        else if(k==9.){float b=fbm(q*3.),g=n3(q*26.);a=mix(vec3(.030,.028,.028),vec3(.30,.20,.13),smoothstep(.42,.75,b)*.55)*(.8+.4*g);gRough=.93;gH=g*.006*near;}
        ${blades ? `else if(k==18.){float p=fbm(vec3(q.x,0.,q.z)*.07),m=fbm(vec3(q.x,0.,q.z)*.5+8.);a=mix(vec3(.10,.20,.03),vec3(.27,.30,.07),smoothstep(.44,.80,p*.6+m*.4));a*=(.62+.50*m)*mix(.66,1.45,vGr);a=mix(a,a*vec3(1.35,1.12,.62),smoothstep(.55,.8,n3(vec3(q.x*2.3,1.,q.z*2.3)))*.6);gRough=.85;gSss=.42*vGr;}` : ''}
        else if(k==10.){float b=fbm(q*2.2),g=n3(q*vec3(3.,30.,3.));a*=.75+.4*b;float ru=smoothstep(.56,.74,fbm(q*1.3+11.));a=mix(a,vec3(.20,.085,.04),ru*.55);gRough=mix(.34+.16*g,.9,ru);gMet=.72*(1.-ru);gH=ru*.01*near;}
        else if(k==11.){float g=n3(q*2.);a=vec3(.018,.026,.036);gRough=.07+.05*g;gMir=1.;}
        else if(k==12.){vec3 wn=fn_;vec2 tg=normalize(vec2(-wn.z,wn.x)+1e-4);vec2 uv=abs(wn.y)>.7?q.xz:vec2(dot(q.xz,tg),q.y);uv/=vec2(.46,.17);float rw=floor(uv.y);uv.x+=.5*mod(rw,2.);vec2 id=floor(uv),f=fract(uv);float w=min(min(f.x,1.-f.x)*.46,min(f.y,1.-f.y)*.17),mo=smoothstep(.007,.016,w),v=h31(vec3(id,3.)),g=n3(q*24.);a*=.62+.62*v+.2*(g-.5);a=mix(vec3(.36,.31,.27),a,mix(.72,mo,near));a*=.72+.45*fbm(q*.6);gRough=.92;gH=(mo*.012+g*.006)*near;}
        else if(k==13.){float b=fbm(q*.8),g=n3(q*13.),st=fbm(vec3(q.x*2.1,q.y*.3,q.z*2.1));a*=.62+.5*b+.18*(g-.5);a*=1.-.35*smoothstep(.5,.75,st);gRough=.92;gH=(g*.012+b*.02)*near;}
        else if(k==14.){float b=fbm(q*1.6),g=n3(q*17.),v=n3(floor(q*vec3(1.7,3.8,1.7))*1.7);a*=.45+.55*b+.42*v+.2*(g-.5);a=mix(a,vec3(.16,.17,.08),smoothstep(.60,.76,fbm(q*.9+5.))*.4);gRough=.93;gH=(g*.014+b*.02)*near;}
        else if(k==15.){float b=fbm(q*1.2),ve=smoothstep(.045,.0,abs(fbm(q*1.5+b)-.5));a*=.82+.3*b;a=mix(a,a*.55+vec3(.10),ve*.5);gRough=.16+.10*b;gMir=.35;}
        else if(k==16.){float b=fbm(q*4.),g=n3(q*13.);a*=.50+.85*b;a=mix(a,a*vec3(.55,.30,.35),smoothstep(.55,.72,n3(q*6.)));gRough=.34+.3*g;gSss=.30;gH=(b*.05+g*.012)*near;}
        else if(k==17.){float g=n3(q*vec3(40.,40.,40.)),b=fbm(q*1.3);a*=.62+.5*b+.3*(g-.5);gRough=.85;gH=g*.004*near;}
        else if(k==19.){float b=fbm(q*1.3);a*=.86+.16*b;gRough=.40+.08*b;gMir=.22;}   // car paint: clean, with a little sky in it
        else if(k==8.){float b=fbm(q*.9),g=n3(q*6.);a*=.42+.75*b+.2*(g-.5);gRough=.9;gH=(b*.12+g*.03)*near;}
        else{float b=fbm(q*1.7),g=n3(q*22.),sc=smoothstep(.70,.78,n3(q*vec3(3.,26.,3.)));a*=.80+.26*b;a=mix(a,a*.6+vec3(.10,.07,.05),smoothstep(.52,.70,b)*.42);a=mix(a,vec3(.5),sc*.10*near);gRough=mix(.34,.78,smoothstep(.36,.64,b))+.1*(g-.5);gH=g*.004*near;}
        diffuseColor.rgb=a;}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nif(gR>.5)roughnessFactor=clamp(gRough+(roughness-.62)*.9,.06,1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nif(gR>.5)metalnessFactor=max(metalnessFactor,gMet);')
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${cards ? 'if(vKd>5.5&&vKd<6.5&&vMapUv.x<.76)normal=normalize(vNormal);' : ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${lite ? '' : 'if(gR>.5&&gH!=0.)normal=bump(-vViewPosition,normal,gH,faceDirection);'}`)
      .replace('#include <opaque_fragment>', `
      vec3 vd=normalize(vWp-cameraPosition);
      if(gR>.5){vec3 sv=normalize((viewMatrix*vec4(SUNDIR,0.)).xyz),ev=normalize(vViewPosition);
        outgoingLight+=diffuseColor.rgb*.62*max(normalize((vec4(normal,0.)*viewMatrix).xyz).y,0.);
        float back=pow(max(dot(vd,SUNDIR),0.),3.),wrap=smoothstep(-.5,.6,dot(normal,sv)),rim=pow(1.-max(dot(normal,ev),0.),3.6);
        outgoingLight+=diffuseColor.rgb*vec3(1.,.74,.40)*gSss*(back*3.2+.35)*mix(1.,.10,uN);                                       // light through leaves and cloth
        outgoingLight+=vec3(1.,.62,.36)*mix(vec3(1.),vec3(.16,.24,.45),uN)*${cards ? '.35*' : ''}rim*wrap*(.16+back*.85)*(gRough<.9?1.:.35);                                    // the sun drawn round every edge
        outgoingLight*=mix(.70,1.,smoothstep(-.1,1.1,vWp.y+((vKd>.5&&vKd<3.5)||vKd>17.5?2.:0.)));                                   // darker where things meet the ground
        ${baked ? (baked === 'soft' ? 'outgoingLight+=diffuseColor.rgb*mix(vec3(.50,.40,.42),vec3(.05,.065,.13),uN)*(1.-gMet)*(.65+.35*normalize((vec4(normal,0.)*viewMatrix).xyz).y);outgoingLight*=mix(.42,1.2,vAo*vAo);' : 'outgoingLight*=mix(.34,1.22,vAo*vAo);') : ''}
        if(uN>.01){vec3 hv=vWp-uCar;float hd=length(hv);vec3 hn=hv/max(hd,.001);float cn=smoothstep(.82,.985,dot(hn,uDir))*smoothstep(46.,4.,hd)*smoothstep(0.,2.5,hd);vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz);outgoingLight+=diffuseColor.rgb*vec3(1.,.86,.62)*cn*uN*6.5*(.35+.65*max(dot(wn,-hn),0.));}
        if(gMir>0.){vec3 wn=normalize((vec4(normal,0.)*viewMatrix).xyz),rd=reflect(vd,wn);float fr=.10+.90*pow(1.-max(dot(-vd,wn),0.),4.);vec3 sk=rd.y>0.?skyReal(rd,1.):mix(hazeCol(rd),vec3(.05,.035,.03),smoothstep(0.,-.25,rd.y));outgoingLight+=min(sk,vec3(2.5))*fr*gMir;}
        outgoingLight+=gFlat*gGlow*mix(1.,.35+1.1*n3(floor(vWp*.55)*3.7),step(6.5,vKd)*step(vKd,7.5))*2.6;
        float dist=length(vWp-cameraPosition),dens=1.-exp(-max(dist-14.,0.)*.0021*exp(-max(vWp.y,0.)*.03)-dist*dist*.0000038);
        outgoingLight=mix(outgoingLight,hazeCol(vd),clamp(dens,0.,.86));outgoingLight=min(outgoingLight,vec3(14.));if(!(outgoingLight.x>=0.&&outgoingLight.x<60.&&outgoingLight.y>=0.&&outgoingLight.y<60.&&outgoingLight.z>=0.&&outgoingLight.z<60.))outgoingLight=gFlat*vec3(.75,.55,.50);
      }else{outgoingLight=gFlat*(.80+.20*smoothstep(-.4,.7,dot(normal,normalize((viewMatrix*vec4(.35,.85,-.3,0.)).xyz))));}
      #include <opaque_fragment>`)
      .replace('#include <fog_fragment>', '');
  };
  // the small twin: plain colours and simple light. It opens the island, and weak computers keep it
  const q = new T.MeshLambertMaterial({ map: m.map || WHITE, side: T.DoubleSide, forceSinglePass: true, alphaTest: m.alphaTest, alphaToCoverage: m.alphaToCoverage, transparent: m.transparent, opacity: m.opacity, depthWrite: m.depthWrite, vertexColors: m.vertexColors }); q.color = m.color; pair(m, q); q.customProgramCacheKey = () => `twin${baked}${kind == null ? 'a' : 'u'}${+sway}${+!!blades}${+cards}`;
  q.onBeforeCompile = s => { vertex(s); s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying float vKd;varying vec3 vWp,vNp;${baked ? 'varying float vAo;' : ''}${blades ? 'varying float vGr;' : ''}uniform vec3 uCar,uDir;${NOISE}\nfloat gSss,gGlow,gMir;vec3 gFlat;`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      ${sway ? 'if(length(vViewPosition)<8.&&n3(vec3(gl_FragCoord.xy*.9,1.))>length(vViewPosition)/8.-.12)discard;' : ''}
      gFlat=diffuseColor.rgb;gSss=gGlow=gMir=0.;{float k=floor(vKd+.5);vec3 a=gFlat;
      ${blades ? 'a=mix(vec3(.12,.18,.035),vec3(.24,.26,.07),n3(vNp*vec3(.12,0.,.12)))*mix(.95,1.7,vGr);gSss=.42*vGr;' : `if(k==1.)a=vec3(.125,.108,.10);else if(k==3.){a=mix(vec3(.12,.18,.035),vec3(.24,.26,.07),n3(vNp*vec3(.12,0.,.12)))*.8;gSss=.1;}else if(k==6.){a*=.78;gSss=.3;}else if(k==7.)gGlow=1.;else if(k==11.){a=vec3(.018,.026,.036);gMir=.8;}else if(k==9.)a=vec3(.05);else if(k==19.){a*=.9;gMir=.35;}else a*=.86;`}
      diffuseColor.rgb=a;}`)
      .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>\n${cards ? 'if(vKd>5.5&&vKd<6.5&&vMapUv.x<.76)normal=normalize(vNormal);' : ''}`)
      .replace('#include <opaque_fragment>', `
      vec3 vd=normalize(vWp-cameraPosition),wn=normalize((vec4(normal,0.)*viewMatrix).xyz);
      if(isReal()>.5){float back=pow(max(dot(vd,SUNDIR),0.),3.),ndv=1.-max(dot(-vd,wn),0.);vec3 hz=hazeCol(vd);
        outgoingLight+=diffuseColor.rgb*(.62*max(wn.y,0.)+mix(vec3(.50,.40,.42),vec3(.05,.065,.13),uN)*(.65+.35*wn.y)${baked === 'soft' ? '*1.35' : ''}+vec3(1.,.74,.40)*gSss*(back*3.2+.35)*mix(1.,.10,uN));
        ${baked ? 'outgoingLight*=mix(.42,1.2,vAo*vAo);' : ''}
        if(uN>.01){vec3 hv=vWp-uCar;float hd=length(hv);vec3 hn=hv/max(hd,.001);outgoingLight+=diffuseColor.rgb*vec3(1.,.86,.62)*smoothstep(.82,.985,dot(hn,uDir))*smoothstep(46.,4.,hd)*smoothstep(0.,2.5,hd)*uN*6.5*(.35+.65*max(dot(wn,-hn),0.));}
        outgoingLight+=hz*gMir*(.08+.92*ndv*ndv*ndv*ndv)+gFlat*gGlow*2.6;float dist=length(vWp-cameraPosition),dens=1.-exp(-max(dist-14.,0.)*.0021*exp(-max(vWp.y,0.)*.03)-dist*dist*.0000038);outgoingLight=mix(outgoingLight,hz,clamp(dens,0.,.86));
      }else outgoingLight=gFlat*(.80+.20*smoothstep(-.4,.7,dot(wn,vec3(.35,.85,-.3))));
      #include <opaque_fragment>`).replace('#include <fog_fragment>', ''); };
  m.customProgramCacheKey = () => `real${+local}${+lite}${baked}${kind == null ? 'a' : 'u'}${+sway}${+!!blades}${+cards}`; return m;
}

const SHORE = `float S(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}
float hwf(float q){return 50.+9.*(1.-S(30.,90.,q))+72.*S(50.,112.,q)*(1.-S(282.,350.,q))+3.*sin(q*.05)+2.*sin(q*.11);}
float shoreD(vec2 p){float q=clamp(p.y,-6.,352.);if(p.y!=q)return length(vec2(p.x,p.y-q))-hwf(q);float s=hwf(q+.5)-hwf(q-.5);return(abs(p.x)-hwf(q))/sqrt(1.+s*s);}
float caust(vec2 p){float t=uT*.55;vec2 w=vec2(n3(vec3(p*.9,t)),n3(vec3(p*.9+7.,t)))*1.3;float a=1.-abs(2.*n3(vec3(p*1.5+w,t*1.1))-1.),b=1.-abs(2.*n3(vec3(p*2.3-w+3.,t*1.4+5.))-1.);return pow(a,7.)*.75+pow(b,8.)*.6;}
`;
export const seaMat = () => pair(seaOf(1), seaOf(0));
const seaOf = full => new T.ShaderMaterial({ uniforms: RU, vertexShader: 'varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;gl_Position=projectionMatrix*viewMatrix*q;}',
  fragmentShader: NOISE + SHORE + `varying vec3 w;void main(){vec2 p=w.xz;float t=uT,d=shoreD(p),r=distance(w,cameraPosition),a=p.y*.05+p.x*.02;vec3 c;
    float f=d-2.5-1.2*sin(t*.9)-.7*sin(p.y*.4+p.x*.4+t),g=d-9.-1.5*sin(t*.7+1.)-sin(p.y*.3-p.x*.3-t);
    if(isReal()<.5){c=mix(vec3(.36,.80,.86),vec3(.20,.62,.86),smoothstep(0.,48.,d));c=mix(c,vec3(1.),.85*(1.-smoothstep(0.,1.,abs(f)-.35)));c=mix(c,vec3(.78,.92,.97),smoothstep(170.,560.,r));c=lin(c);}
    ${full ? `else{vec3 v=normalize(w-cameraPosition);float fade=smoothstep(260.,20.,r);vec2 e=vec2(.35,0.);
      #define H(q) (fbm(vec3((q)*.23,t*.35))*1.0+n3(vec3((q)*.9,t*.8))*.22)
      float h=H(p),hx=H(p+e.xy),hy=H(p+e.yx);vec3 n=normalize(vec3((h-hx)*1.25*(.25+fade),1.,(h-hy)*1.25*(.25+fade)));
      vec3 rd=reflect(v,n);rd.y=abs(rd.y);float fr=.03+.97*pow(1.-max(dot(-v,n),0.),5.);
      vec3 deep=mix(vec3(.055,.17,.19),vec3(.018,.055,.10),smoothstep(0.,34.,d));float sh=1.-smoothstep(-1.,13.,d);deep=mix(deep,vec3(.34,.24,.17),sh*.8);deep+=vec3(1.,.78,.5)*caust(p*.55)*sh*.5*fade;
      deep*=mix(1.,.22,uN);c=mix(deep,skyReal(rd,0.),clamp(fr*1.05,0.,1.));float gl=pow(max(dot(rd,SUNDIR),0.),220.);c+=mix(vec3(1.,.70,.38)*7.,vec3(.5,.6,.9)*1.6,uN)*gl;vec3 pre=c;
      float fo=fbm(vec3(p*1.4,t*.4));c=mix(c,vec3(.92,.72,.66),.9*(1.-smoothstep(0.,1.1,abs(f)-.35))*smoothstep(.36,.56,fo));c=mix(c,vec3(.85,.66,.62),.5*(1.-smoothstep(0.,.9,abs(g)-.1))*smoothstep(.45,.6,fo));c=mix(c,mix(pre,c,.18),uN);
      c=mix(c,hazeCol(v),clamp(1.-exp(-r*.0032),0.,.9));}` : `else{vec3 v=normalize(w-cameraPosition);float h=n3(vec3(p*.30,t*.45)),h2=n3(vec3(p*.30+vec2(.8,.5),t*.45));vec3 n=normalize(vec3((h-h2)*.55,1.,(h2-h)*.4)),rd=reflect(v,n);float fr=.05+.95*pow(1.-max(dot(-v,n),0.),4.),sh=1.-smoothstep(-1.,13.,d);c=mix(mix(vec3(.03,.09,.13),vec3(.34,.24,.17),sh*.8)*mix(1.,.22,uN),hazeCol(rd),clamp(fr,0.,1.));c+=mix(vec3(1.,.70,.38)*5.,vec3(.5,.6,.9),uN)*pow(max(dot(rd,SUNDIR),0.),160.);c=mix(c,vec3(.92,.72,.66)*mix(1.,.2,uN),.8*(1.-smoothstep(0.,1.1,abs(f)-.35)));c=mix(c,hazeCol(v),clamp(1.-exp(-r*.0032),0.,.9));}`}
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }` });

/** The river across the road: a real mirror. ford = [z, half width, height of the water] */
export function makeRiver(scene, R, ford, size = 512) { let skip = 0;
  const [Z, HWD, Y] = ford, rt = new T.WebGLRenderTarget(size, size, { type: T.HalfFloatType }), mir = new T.PerspectiveCamera(), tm = new T.Matrix4();
  const U = { ...RU, tM: { value: rt.texture }, tMat: { value: tm }, has: { value: 0 }, uCar: { value: new T.Vector4() } };
  const g = new T.PlaneGeometry(150, HWD * 2 + 5, 1, 1); g.rotateX(-Math.PI / 2);
  const m = new T.Mesh(g, (of => pair(of(1), of(0)))(full => new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: 'uniform mat4 tMat;varying vec4 mv;varying vec3 w;void main(){vec4 q=modelMatrix*vec4(position,1.);w=q.xyz;mv=tMat*q;gl_Position=projectionMatrix*viewMatrix*q;}',
    fragmentShader: NOISE + SHORE + `uniform sampler2D tM;uniform float has;uniform vec4 uCar;varying vec4 mv;varying vec3 w;void main(){vec2 p=w.xz;float t=uT,bank=${HWD.toFixed(1)}+1.1*sin(p.x*.17)+.6*sin(p.x*.41+2.)-abs(p.y-${Z.toFixed(1)});if(bank<0.||shoreD(p)>3.)discard;float al=smoothstep(0.,.5,bank);vec3 c;
      if(isReal()<.5){c=lin(vec3(.36,.78,.95));al*=.95;}
      ${full ? `else{vec3 v=normalize(w-cameraPosition);float r=distance(w,cameraPosition);vec2 e=vec2(.12,0.),q=p*vec2(.8,1.5)+vec2(t*.9,0.);
        #define HH(k) (n3(vec3(k,t*.5))*.6+n3(vec3((k)*2.7,t*.9))*.4)
        float h=HH(q),cd=distance(p,uCar.xy),rp=sin(cd*4.2-t*13.)*exp(-cd*.42)*uCar.z;vec2 dn=vec2(HH(q+e.xy)-h,HH(q+e.yx)-h)*.9+normalize(p-uCar.xy+1e-4)*rp*.22;vec3 n=normalize(vec3(-dn.x,1.,-dn.y));
        float fr=.06+.94*pow(1.-max(dot(-v,n),0.),3.2);vec3 rd=reflect(v,n);rd.y=abs(rd.y);vec3 refl=skyReal(rd,1.);
        if(has>.5){vec2 uv=mv.xy/mv.w+dn*.09;refl=texture2D(tM,clamp(uv,.002,.998)).rgb;}
        float dp=smoothstep(0.,2.6,bank);vec3 bed=mix(vec3(.36,.24,.16),vec3(.12,.11,.10),dp);bed+=vec3(1.,.80,.52)*caust(p*.95)*.75*smoothstep(38.,6.,r);bed*=mix(1.,.16,uN);
        c=mix(bed,refl,clamp(fr,0.,.96));c+=mix(vec3(1.,.72,.42)*6.,vec3(.5,.6,.9)*1.5,uN)*pow(max(dot(rd,SUNDIR),0.),260.);al*=mix(.55,.97,clamp(fr*1.3,0.,1.));
        c=mix(c,vec3(.95,.75,.68)*mix(1.,.2,uN),(1.-smoothstep(.05,.42,bank))*.5*step(.45,n3(vec3(p*3.,t))));c=mix(c,hazeCol(v),clamp(1.-exp(-r*.004),0.,.8));}` : `else{vec3 v=normalize(w-cameraPosition);vec2 q=p*vec2(.8,1.5)+vec2(t*.9,0.);float h=n3(vec3(q,t*.5)),h2=n3(vec3(q+.4,t*.5));vec3 n=normalize(vec3((h-h2)*.5,1.,(h2-h)*.5)),rd=reflect(v,n);rd.y=abs(rd.y);float fr=.06+.94*pow(1.-max(dot(-v,n),0.),3.2);c=mix(mix(vec3(.36,.24,.16),vec3(.12,.11,.10),smoothstep(0.,2.6,bank))*mix(1.,.2,uN),skyReal(rd,0.),clamp(fr,0.,.96));al*=mix(.55,.97,clamp(fr*1.3,0.,1.));}`}
      gl_FragColor=vec4(c,al);
      #include <colorspace_fragment>
    }` })));
  m.position.set(0, Y, Z); m.renderOrder = 2; scene.add(m); const look = new T.Vector3(), eye = new T.Vector3(), rot = new T.Matrix4();
  return { mesh: m, U, /** draw the world upside down into the mirror */ mirror(cam, on, hide) {
    U.has.value = on ? 1 : 0; if (!on) { skip = 0; return; } if (skip++ % 2) return; cam.updateMatrixWorld(); eye.setFromMatrixPosition(cam.matrixWorld); rot.extractRotation(cam.matrixWorld); look.set(0, 0, -1).applyMatrix4(rot).add(eye); look.y = 2 * Y - look.y; eye.y = 2 * Y - eye.y; mir.position.copy(eye); mir.up.set(0, 1, 0).applyMatrix4(rot); mir.up.y *= -1; mir.up.negate(); mir.lookAt(look); mir.near = cam.near; mir.far = 110; mir.updateMatrixWorld(); mir.projectionMatrix.copy(cam.projectionMatrix); mir.projectionMatrixInverse.copy(cam.projectionMatrixInverse);
    tm.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mir.projectionMatrix).multiply(mir.matrixWorldInverse.copy(mir.matrixWorld).invert());
    const w = RU.uW.value, sh = R.shadowMap.autoUpdate; RU.uW.value = 0; R.shadowMap.autoUpdate = false; m.visible = false; hide.forEach(o => { o.visible = false; }); R.setRenderTarget(rt); R.clear(); R.render(scene, mir); R.setRenderTarget(null); hide.forEach(o => { o.visible = true; }); m.visible = true; R.shadowMap.autoUpdate = sh; RU.uW.value = w; } };
}

/** the round toy clouds exist only on the toy side, the real sky has its own */
export const cloudMat = () => new T.ShaderMaterial({ uniforms: RU, fog: false, vertexShader: 'varying vec3 n;void main(){n=normal;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
  fragmentShader: NOISE + 'varying vec3 n;void main(){if(isReal()>.5)discard;gl_FragColor=vec4(lin(mix(vec3(.84,.92,.98),vec3(1.),smoothstep(-.3,.5,n.y))),1.);\n#include <colorspace_fragment>\n}' });
