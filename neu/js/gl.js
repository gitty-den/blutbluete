/* Blutblüte – kleine WebGL2-Engine: Matrizen, Shader, Geometrie-Baukasten, Pixel-Pipeline */
'use strict';
const TAU = Math.PI * 2;
const clamp = (x, a, b) => x < a ? a : x > b ? b : x;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.random() * a.length | 0];
const angDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
function seeded(s) { return () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const hex = h => [(h >> 16 & 255) / 255, (h >> 8 & 255) / 255, (h & 255) / 255];

/* ---------- Matrizen (spaltenweise) ---------- */
const M4 = {
  id: () => new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]),
  mul(a, b, o = new Float32Array(16)) {
    for (let c = 0; c < 4; c++) {
      const x = b[c * 4], y = b[c * 4 + 1], z = b[c * 4 + 2], w = b[c * 4 + 3];
      for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * x + a[4 + r] * y + a[8 + r] * z + a[12 + r] * w;
    }
    return o;
  },
  // Verschiebung * Ry * Rx * Rz * Skalierung
  trs(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx, o = new Float32Array(16)) {
    const a = Math.cos(rx), b = Math.sin(rx), c = Math.cos(ry), d = Math.sin(ry), e = Math.cos(rz), f = Math.sin(rz);
    o[0] = (c * e + d * b * f) * sx; o[1] = a * f * sx; o[2] = (-d * e + c * b * f) * sx; o[3] = 0;
    o[4] = (-c * f + d * b * e) * sy; o[5] = a * e * sy; o[6] = (d * f + c * b * e) * sy; o[7] = 0;
    o[8] = d * a * sz; o[9] = -b * sz; o[10] = c * a * sz; o[11] = 0;
    o[12] = x; o[13] = y; o[14] = z; o[15] = 1;
    return o;
  },
  persp(f, as, n, fa) { const t = 1 / Math.tan(f / 2); return new Float32Array([t / as, 0, 0, 0, 0, t, 0, 0, 0, 0, (fa + n) / (n - fa), -1, 0, 0, 2 * fa * n / (n - fa), 0]); },
  ortho(s, n, f) { return new Float32Array([1 / s, 0, 0, 0, 0, 1 / s, 0, 0, 0, 0, -2 / (f - n), 0, 0, 0, -(f + n) / (f - n), 1]); },
  look(e, t, u = [0, 1, 0]) {
    let z = [e[0] - t[0], e[1] - t[1], e[2] - t[2]]; let l = Math.hypot(...z); z = z.map(v => v / l);
    let x = [u[1] * z[2] - u[2] * z[1], u[2] * z[0] - u[0] * z[2], u[0] * z[1] - u[1] * z[0]]; l = Math.hypot(...x); x = x.map(v => v / l);
    const y = [z[1] * x[2] - z[2] * x[1], z[2] * x[0] - z[0] * x[2], z[0] * x[1] - z[1] * x[0]];
    return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0,
      -(x[0] * e[0] + x[1] * e[1] + x[2] * e[2]), -(y[0] * e[0] + y[1] * e[1] + y[2] * e[2]), -(z[0] * e[0] + z[1] * e[1] + z[2] * e[2]), 1]);
  },
  // Inverse einer starren Matrix (nur Drehung + Verschiebung)
  invRigid(m) {
    const o = new Float32Array(16);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[j * 4 + i] = m[i * 4 + j];
    for (let i = 0; i < 3; i++) o[12 + i] = -(o[i] * m[12] + o[4 + i] * m[13] + o[8 + i] * m[14]);
    o[15] = 1; return o;
  },
  pt(m, x, y, z) { return [m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]]; }
};

/* ---------- Shader ---------- */
const GLSL_COMMON = `
float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float hash2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash2(i),hash2(i+vec2(1,0)),f.x),mix(hash2(i+vec2(0,1)),hash2(i+vec2(1,1)),f.x),f.y);}
const float BA[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
float bayer(){ivec2 p=ivec2(gl_FragCoord.xy)&3;return (BA[p.y*4+p.x]+.5)/16.;}
`;
const GLSL_H = `uniform highp sampler2D uHt;
float hgt(vec2 p){p=clamp(p+64.,vec2(0.),vec2(127.99));ivec2 i=ivec2(p);vec2 f=p-vec2(i);
 return mix(mix(texelFetch(uHt,i,0).r,texelFetch(uHt,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uHt,i+ivec2(0,1),0).r,texelFetch(uHt,i+ivec2(1,1),0).r,f.x),f.y);}
`;
const VS_OUT = `
out vec3 vW,vN,vR,vRN; out vec4 vC; out float vM;
uniform mat4 uVP;
`;
const VS_SKIN = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in float aM;
layout(location=4) in vec4 aBI; layout(location=5) in vec4 aBW;
uniform vec4 uB[66]; uniform float uOff;
${VS_OUT}
void main(){
 vec4 r0=vec4(0),r1=vec4(0),r2=vec4(0);
 for(int i=0;i<4;i++){int b=int(aBI[i]+.5)*3;float w=aBW[i];r0+=uB[b]*w;r1+=uB[b+1]*w;r2+=uB[b+2]*w;}
 vec4 p=vec4(aP,1.);vec3 w=vec3(dot(r0,p),dot(r1,p),dot(r2,p));
 w.y+=uOff;
 vN=vec3(dot(r0.xyz,aN),dot(r1.xyz,aN),dot(r2.xyz,aN));
 vW=w;vR=aP;vRN=aN;vC=aC;vM=aM;gl_Position=uVP*vec4(w,1.);
}`;
const VS_STATIC = `#version 300 es
layout(location=0) in vec3 aP; layout(location=1) in vec3 aN; layout(location=2) in vec4 aC; layout(location=3) in float aM;
layout(location=6) in vec4 iA; layout(location=7) in vec4 iB;
uniform mat4 uModel; uniform float uTime,uOff; uniform vec3 uCR; uniform vec4 uPush[8];
${VS_OUT}
void main(){
 if(abs(aM-20.)<.5){vec3 w=iA.xyz;float k=aN.y,b=sin(uTime*1.3+iA.x*1.3+iA.z*.7)*.05+sin(uTime*2.6+iA.x*2.9)*.02;for(int i=0;i<8;i++){vec2 d=w.xz-uPush[i].xz;float q=length(d),r=uPush[i].w;if(r>0.&&q<r)b+=(dot(d,uCR.xz)>=0.?1.:-1.)*(1.-q/r)*.36;}b=clamp(b,-.4,.4);float s=iB.x,f=fract(iA.x*7.3)>.5?1.:-1.;w+=uCR*((aP.x-aN.x*.5)*f*.0217*s+b*k*k*s);w.y+=aP.y*.0217*s*(1.-abs(b)*k*.4);vW=w;vN=vec3(0.,1.,0.);vR=aP;vRN=aN;vC=aC;vM=aM;gl_Position=uVP*vec4(w,1.);return;}
 vec3 p=(uModel*vec4(aP,1.)).xyz*iB.xyz; vec3 n=mat3(uModel)*aN;
 float c=cos(iA.w),s=sin(iA.w);
 p=vec3(c*p.x+s*p.z,p.y,-s*p.x+c*p.z); n=vec3(c*n.x+s*n.z,n.y,-s*n.x+c*n.z);
 vec3 w=p+iA.xyz;w.y+=uOff;
 if(aM>7.5&&aM<8.5){float k=p.y*p.y*.16;w.x+=sin(uTime*1.3+iA.x*.6+iA.z*.4)*k;w.z+=cos(uTime*1.1+iA.x*.3)*k*.7;}
 vW=w;vN=n;vR=aP;vRN=aN;vC=aC;vM=aM;gl_Position=uVP*vec4(w,1.);
}`;
const FS_DEPTH = `#version 300 es
precision highp float; in vec3 vR; uniform float uDis;
${GLSL_COMMON}
void main(){if(uDis>0.&&hash(floor(vR*45.))<uDis)discard;}`;

const FS_MAIN = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vR,vRN; in vec4 vC; in float vM;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
uniform vec3 uKey;uniform float uId,uHot,uDim;uniform sampler2D uSpr;uniform vec3 uCam,uMoon,uFocus,uAL,uAH,uSun,uFog; uniform float uGrow,uLava,uWater,uCalm; uniform vec4 uAsh; uniform float uTime,uDis,uHero,uGhost,uRed,uStatic; uniform vec4 uTint;
uniform mat4 uLVP; uniform vec4 uPL[8]; uniform vec3 uPC[8]; uniform vec4 uFaceBox; uniform float uFaceI;
uniform sampler2DShadow uSh; uniform sampler2D uAtlas,uTrunk,uFloorL,uFloorD,uStone;
${GLSL_COMMON}
float shadow(vec3 N){
 vec4 q=uLVP*vec4(vW+N*.045,1.);vec3 s=q.xyz*.5+.5;
 if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;
 return texture(uSh,vec3(s.xy,s.z-.0012));
}
void main(){
 float by=bayer();
 vec3 V=uCam-vW;float dist=length(V);V/=dist;
 vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;
 vec3 al=vC.rgb;float ao=vC.a,em=0.,spec=0.,nol=0.;
 float ash=0.;if(uAsh.y>0.){float q=(vW.y-uAsh.x)/uAsh.y+(hash(floor(vR*38.))-.5)*1.7;if(q>0.)discard;ash=smoothstep(-1.9,-.25,q);al=mix(al,vec3(.17,.13,.16)*(.7+.6*hash(floor(vR*60.))),ash);if(q>-.22){al=vec3(1.,.42,.3);em=1.;}}
 if(uDis>0.){float h=hash(floor(vR*45.));if(h<uDis)discard;if(h<uDis+.13){al=vec3(.95,.12,.2);em=1.;}}
 if(uGhost>0.&&by<uGhost)discard; bool ho=uTint.a>1.5; if(ho&&(by<.22||fract(vW.y*7.-uTime*.7)<.24))discard;
 if(uStatic>.5&&abs(vM-3.)>.5){ // Sichtlinie Kamera -> Held freihalten
  vec3 d=uFocus-uCam;float t=clamp(dot(vW-uCam,d)/dot(d,d),0.,.86);float r=length(vW-uCam-d*t);
  float hi=smoothstep(.9,2.4,vW.y-uFocus.y)*step(3.6,uCam.y-uFocus.y),R=mix(1.7,2.6+7.5*(1.-t),hi);if(t<.86&&r<R&&by>r-R+1.)discard;
  if(dist<4.2&&by>(dist-2.2)*.5)discard;
 }
 if(uGrow>0.&&vR.z>uGrow)discard;
 int m=vM<-.5?-1:int(mod(floor(vM+.5),100.));float pt=floor((vM+.5)/100.);vec3 rb=vR/1.28;
 if(m==20){vec4 t=texelFetch(uSpr,ivec2(vC.xy*255.+.5)+ivec2(vR.xy*vec2(1.,-1.)),0);if(t.a<.5)discard;al=t.rgb;if(vC.z>.01)al*=vC.z*2.;ao=1.;nol=.6;}
 if(uHero>.5&&m==1){ // Unterhose
  float y=vR.y;
  if(y<1.062&&y>.672){
   vec2 q=abs(vRN.x)>.72?vec2(vR.z*sign(vRN.x),y):vec2(vR.x*sign(vRN.z+.001),y);
   if(y>1.005){al=texture(uAtlas,vec2(fract(q.x*2.6+.5)*.5,(33.+(1.062-y)/.057*8.)/64.)).rgb;}
   else {al=texture(uTrunk,vec2(q.x,-q.y)/.36).rgb;ao=mix(ao,1.,.35);if(y<.70)al*=.66;}
   spec=.08;
  } else spec=.16;
 } else if(uHero>.5&&m==0)spec=.16;
 if(uHero>.5&&m!=-1)al*=mix(vec3(.62,.42,.42),vec3(1.),smoothstep(.35,.92,ao));
 if(m==-1&&vRN.z>.22&&uFaceI>=0.){ // Gesicht
  vec2 f=(vR.xy-uFaceBox.xy)/uFaceBox.zw*.5+.5;
  if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){vec4 t=texture(uAtlas,vec2((f.x+uFaceI)*.25,(1.-f.y)*.5));
   if(t.a>.5){al=t.rgb;if(uHero<.5&&t.r>.9&&t.g>.75){em=.9;}}}
 }
 if(m==3){ // Boden
  vec4 L=texture(uFloorL,vW.xz/104.+.5);vec3 D=texture(uFloorD,vW.xz/8.).rgb;
  al=L.rgb*(L.a>.9?D.b*2.:1.);
  if(L.a<.6){
   if(uWater>.5&&vW.y<-.25){vec2 w=floor(vW.xz*9.)/9.;float n=noise(w*.9+vec2(uTime*.35,uTime*.2))*.6+noise(w*2.6-vec2(uTime*.5,0.))*.4;al=mix(L.rgb*.75,vec3(.32,.78,.74),smoothstep(.62,.7,n+by*.04));if(n>.74)al=vec3(.72,.98,.92);spec=.3;}
   else {float g=noise(vW.xz*.42+20.)*.55+noise(vW.xz*.95)*.28+noise(vW.xz*2.1)*.17;float k=floor((g-.5)*5.4+1.9+(by-.5)*.75);al*=.62+.20*clamp(k,0.,4.);al*=.55+D.r*.9;}}
  if(uLava>.5&&L.a>.6&&L.a<.82){al=L.rgb*(.85+.25*sin(uTime*1.7+vW.x+vW.z));em=.92;}
  spec=L.a>.6?.05:0.;nol=1.;
 }
 if(m==4||m==9){ // Stein / Holz
  vec3 a=abs(vRN);vec2 q=a.y>.7?vW.xz:(a.x>a.z?vW.zy:vW.xy);
  if(m==4)al*=texture(uStone,q/2.6).rgb*1.9;
  else al*=.75+.5*step(.45,hash2(vec2(floor((vR.x+vR.z)*22.),floor(vR.y*3.))));
 }
 if(m==5){ // schwarzer Chenille-Draht mit Glitzer
  float r=fract(vR.z*62.);al*=.62+.9*smoothstep(0.,.5,r)*smoothstep(1.,.5,r);
  vec3 g=floor(vR*150.);float tw=hash(g);
  if(tw>.986){float s=.5+.5*sin(uTime*2.+tw*900.);al+=vec3(.7,.75,.85)*s;em=.35*s;}
  spec=.22;
 }
 if(m==6){ // bordeauxroter Chenille-Draht
  float r=hash(floor(vR*190.));al*=.78+.5*r;spec=.25;
 }
 if(m==7)em=1.;
 if(m==21){vec2 q=vec2(atan(rb.x,rb.z+.0001)*.34,-rb.y*1.32);al=texture(uTrunk,q).rgb;}
 if(m==22&&rb.z>.04){vec2 f=vec2((rb.x+.26)/.52,(rb.y+.005)/.48);if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){vec4 t=texelFetch(uAtlas,ivec2(vec2((f.x+max(uFaceI,0.)*(32./26.))*26.,(1.-f.y)*24.)),0);if(t.a>.5)al=t.rgb;}}
 if(m==23){float x=abs(rb.x);if(rb.z>.05){if(rb.y<.20&&x<.0085)al*=vec3(.80,.66,.66);if(x<.085&&(abs(rb.y-.075)<.0085||abs(rb.y-.135)<.0085))al*=vec3(.84,.72,.70);if(x<.13&&abs(rb.y-.205-x*x*3.)<.0085)al*=vec3(.74,.60,.62);if(abs(x-.1)<.011&&abs(rb.y-.262)<.010)al*=vec3(.82,.58,.56);}else if(rb.z<-.05&&x<.0085&&rb.y<.3)al*=vec3(.8,.66,.66);}
 float sh=shadow(N),fig=uStatic>.5?0.:1.;
 float l=dot(N,uKey);if(fig<.5)l=m==3?.62:l;if(m==20)l=.6;l-=(1.-ao)*.42;l=min(l,mix(fig>.5?.16:-.06,1.,sh));if(m==25)l+=(hash(floor(vec3(vW.xy*10.+vW.z*5.,3.)))-.5)*.26;if(m==24)l+=(hash(floor(rb*22.))-.5)*.7;if(fig<.5&&m!=3)l+=(hash(floor(vR*11.+vW*.5))-.5)*.20;
 vec3 sun=mix(uSun,vec3(1.25,.5,.5),uRed),aH=mix(uAH,uAH*vec3(1.25,.75,.8),uRed),aL=mix(uAL,uAL*vec3(1.25,.75,.8),uRed);
 vec3 hell=aH+sun*.60,mitte=aH*.98+sun*.30,dunkel=mix(aL,aH,.55)*vec3(.94,.86,1.02);
 vec3 li=l>.40?hell:l>.10?mitte:dunkel;if(l<-.42)li*=.82;if(fig>.5)li=li*1.10+.05;if(m==3){float q=sh<.5?1.:0.;li=mix(mitte*.86,dunkel*.74,q);}
 if(fig<.5&&m!=3)li*=uDim;
 vec3 lp=vec3(0.);for(int i=0;i<8;i++){float R=uPL[i].w;if(R<=0.)continue;vec3 d=uPL[i].xyz-vW;float q=length(d),a=clamp(1.-q/R,0.,1.);a*=a;float k=a*(m==3||m==20?.9:.30+.75*clamp(dot(N,d/q)*.8+.2,0.,1.));lp+=uPC[i]*floor(k*6.+by*.9)/6.;}
 vec3 c=al*(li+min(lp,vec3(1.5,1.3,1.2))*(fig>.5?.72:1.05));
 if(m!=3&&m!=8&&m!=20){float f=1.-max(dot(N,V),0.),k=clamp(dot(N,uMoon)*1.3+.35,0.,1.)*f;if(k>.46)c+=mix(sun,vec3(.55,.62,1.),.55)*(al*.6+.4)*(k>.62?.34:.17);if(spec>.2&&l>.72)c+=.16;}
 c=mix(c,al,clamp(em,0.,1.));
 if(ho){float L=dot(vC.rgb,vec3(.4,.45,.15)),r=pow(1.-max(dot(N,V),0.),1.7),w=smoothstep(.42,.5,abs(fract(vW.y*.4-uTime*.3)-.5));c=uTint.rgb*(.1+.95*L+1.3*r+w*.8)*(.9+.1*sin(uTime*21.))+vec3(.35)*r*L;em=1.;}else c=mix(c,uTint.rgb,uTint.a);
 vec3 fc=mix(uFog,vec3(.26,.05,.08),uRed);
 float fg=1.-exp(-max(dist-10.,0.)*.021);fg+=.22*smoothstep(1.2,0.,vW.y)*smoothstep(18.,44.,dist);
 c=mix(c,fc,clamp(fg*(fig>.5?.5:1.),0.,.93)*(1.-em*.6));
 oC=vec4(c,1.);oN=vec4(N.xy*.5+.5,uId,em>.5?(uHot>.5?.81:1.):fig>.5?(uHot>.5?.70:.56)+mod(pt,8.)*.0118:nol>.5?.25:.42);
}`;

const VS_QUAD = `#version 300 es
layout(location=0) in vec2 aP; out vec2 vU; void main(){vU=aP*.5+.5;gl_Position=vec4(aP,.99999,1.);}`;
const FS_SKY = `#version 300 es
precision highp float; in vec2 vU; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
uniform vec3 uR,uU,uF; uniform vec2 uT; uniform float uTime,uRed; uniform vec3 uMoon,uSA,uSB,uSE,uHalo,uMC,uCl,uRa,uRb,uFog;
${GLSL_COMMON}
float ridge(float a,float s){return noise(vec2(a*s,3.))*.6+noise(vec2(a*s*2.7,9.))*.28+noise(vec2(a*s*8.,5.))*.12;}
void main(){
 vec2 p=vU*2.-1.;vec3 d=normalize(uF+uR*p.x*uT.x+uU*p.y*uT.y);float by=bayer()-.5;
 float az=atan(d.x,d.z),h=floor((d.y+by*.03)*26.)/26.;
 vec3 a=mix(uSA,vec3(.42,.06,.09),uRed),b=mix(uSB,vec3(.2,.03,.07),uRed),e=uSE;
 vec3 c=mix(a,b,smoothstep(0.,.26,h));c=mix(c,e,smoothstep(.22,.75,h));
 vec2 sc=floor(vec2(az*190.,d.y*200.));float st=hash2(sc);
 if(st>.9955&&d.y>.12)c+=vec3(.6,.55,.7)*(.4+.6*sin(uTime*1.5+st*4000.));
 vec3 M=normalize(vec3(uMoon.x,.27,uMoon.z));float md=acos(clamp(dot(d,M),-1.,1.));
 c+=mix(uHalo,vec3(.6,.05,.05),uRed)*exp(-md*4.2)*(.9+by*.5);
 float R=.195;
 if(md<R){vec3 mx=normalize(cross(vec3(0,1,0),M)),my=cross(M,mx);vec2 q=vec2(dot(d,mx),dot(d,my))/R;vec2 q0=q;q=floor(q*24.+.5)/24.;
  float z=sqrt(max(0.,1.-dot(q0,q0)));float n=noise(q*3.1+7.)*.6+noise(q*7.+2.)*.4;
  float t=floor((.62+.38*z-smoothstep(.48,.72,n)*.27+by*.12)*7.)/7.;
  c=mix(uMC,vec3(.93,.16,.15),uRed)*t;}
 float cl=noise(vec2(az*3.+uTime*.012,d.y*17.))*.6+noise(vec2(az*8.-uTime*.02,d.y*34.))*.4;
 cl=smoothstep(.52,.75,cl+by*.12)*smoothstep(.02,.1,d.y)*smoothstep(.5,.2,d.y);
 c=mix(c,mix(uCl,vec3(.3,.05,.09),uRed),cl*.75);
 if(d.y<ridge(az+4.,3.)*.2+.0)c=mix(uRa,vec3(.27,.045,.08),uRed);
 if(d.y<ridge(az+9.,5.)*.13-.01)c=mix(uRb,vec3(.2,.035,.07),uRed);
 if(d.y<.012)c=mix(uFog,vec3(.26,.05,.08),uRed);
 oC=vec4(c,1.);oN=vec4(.5,.5,0.,md<R?.9:0.);
}`;
/* Partikel: Billboards */
const VS_PART = `#version 300 es
layout(location=0) in vec2 aP; layout(location=6) in vec4 iA; layout(location=7) in vec4 iB; layout(location=5) in vec4 iC;
uniform mat4 uVP; uniform vec3 uR,uU; out vec4 vC; out vec2 vU; out float vK;
${GLSL_H}
void main(){float c=cos(iC.x),s=sin(iC.x);vec2 q=vec2(c*aP.x-s*aP.y,s*aP.x+c*aP.y);q.x*=iC.y;
 vec3 w=iC.z>1.5?iA.xyz+vec3(q.x,0.,q.y)*iA.w:iA.xyz+(uR*q.x+uU*q.y)*iA.w;
 w.y+=hgt(iC.z>1.5?w.xz:iA.xz);vC=iB;vU=aP;vK=iC.z;gl_Position=uVP*vec4(w,1.);if(gl_Position.w<3.2)gl_Position=vec4(9.);}`;
const FS_PART = `#version 300 es
precision highp float; in vec4 vC; in vec2 vU; in float vK; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
${GLSL_COMMON}
void main(){float r=length(vU);
 if(vK<.5){if(r>1.)discard;}
 else if(vK<1.5||vK>2.5){float q=abs(vU.x)*1.1+abs(vU.y);if(q>1.)discard;if(q>.72){oC=vec4(vC.rgb*vec3(.34,.24,.34),1.);oN=vec4(.5,1.,0.,.3);return;}}
 else {float n=hash2(floor((vU+3.)*5.+vC.xy*90.));if(r>.55+.45*n)discard;}
 float a=abs(vC.a);if(bayer()>a)discard;
 float em=vC.a<0.?1.:.25;vec3 c=vC.rgb*((vK>.5&&vK<1.5)||vK>2.5?.8+.35*vU.y:1.);
 oC=vec4(c,1.);oN=vec4(.5,1.,0.,em>.9?1.:.3);}`;
/* Effektflächen: Klingenspur (0), Ring (1), Sektor (2), Leuchten (3), Sichel (4), Wirbel (5) */
const VS_FX = `#version 300 es
layout(location=0) in vec3 aP; layout(location=2) in vec4 aC; uniform mat4 uVP,uModel; uniform float uOff,uGnd; out vec4 vC; out vec3 vP;
${GLSL_H}
void main(){vC=aC;vP=aP;vec4 w=uModel*vec4(aP,1.);w.y+=uGnd>.5?hgt(w.xz):uOff;gl_Position=uVP*w;}`;
const FS_FX = `#version 300 es
precision highp float; in vec4 vC; in vec3 vP; layout(location=0) out vec4 oC; uniform vec4 uCol,uPar; uniform float uMode,uTime;
${GLSL_COMMON}
void main(){vec2 vU2=vP.xy*.5+.5;float a=1.;vec3 c=uCol.rgb;vec2 p=vP.xy;float r=length(p),an=atan(p.x,p.y),by=bayer();
 if(uMode<.5){float e=vC.x;a=vC.a*smoothstep(0.,.35,e);c=mix(uCol.rgb*.15,uCol.rgb,smoothstep(.15,.75,e));c=mix(c,mix(uCol.rgb,vec3(1.),.66),smoothstep(.86,.97,e)*vC.a);a*=1.2;}
 else if(uMode<1.5){float w=uPar.x;a=smoothstep(1.-w,1.-w*.3,r)*step(r,1.);a*=.6+.6*noise(vec2(an*9.,r*9.-uTime*3.));}
 else if(uMode<2.5){if(abs(an)>uPar.x||r>1.)discard;float ed=max(step(.95,r),step(uPar.x-.05/max(r,.1),abs(an)));a=max(ed*.95,step(r,uPar.y)*.5+.14);}
 else if(uMode<3.5){a=pow(max(0.,1.-r),2.);}
 else if(uMode<4.5){float o=length(p-vec2(0.,-.42)),k=1.-r;if(k<0.||o<.82)discard;a=1.;float q=(o-.82)/max(.001,(o-.82)+k);c=mix(c*.28,c,smoothstep(.0,.55,q));if(q>.8)c=mix(c,vec3(1.,.8,.78),.75);}
 else if(uMode<5.5){float s=sin(an*3.+r*7.-uTime*16.);a=step(.25,s)*smoothstep(.25,.6,r)*step(r,1.)*smoothstep(1.,.9,r);c=mix(c*.5,c,r);}
 else if(uMode<6.5){ // Bannkreis mit Lilienmandala
  float t=an+uPar.y,q=abs(cos(t*3.)),k=abs(cos(an*6.-uPar.y*2.));a=0.;
  a+=step(abs(r-.95),.028)+step(abs(r-.87),.012)+step(abs(r-.5),.012);
  a+=step(abs(r-(.12+.7*pow(q,.7))),.026)+step(abs(r-(.5+.35*k)),.014)*.8;
  a+=step(.985,abs(cos(an*12.+uPar.y)))*step(.87,r)*step(r,.95);
  a+=.16*step(r,.12+.7*pow(q,.7));c=mix(c,vec3(1.,.85,.8),step(.5,a)*.35);a=min(a,1.);}
 else if(uMode<7.5){ // Trefferstern
  float x=abs(p.x),y=abs(p.y),u=uPar.x;float w=(1.-u)*.17;float s1=step(y,w*(1.-x))*step(u*.75,x+.25);float d=length(p);
  float s2=step(sqrt(x)+sqrt(y),.95-u*.8);a=max(s1,s2);c=mix(c,vec3(1.,.95,.88),step(y,w*.45*(1.-x))+s2);}
 else if(uMode<8.5){ // Lichtsäule
  float x=abs(p.x),y=vU2.y;float n=noise(vec2(p.x*5.,y*9.-uTime*9.));a=smoothstep(1.,.1,x+n*.35)*(1.-y*y);c=mix(c,vec3(1.,.9,.85),smoothstep(.42,.12,x));a*=1.25;}
 else if(uMode<9.5){ // riesige Lilie
  float t=an+uPar.y,q=pow(abs(cos(t*3.)),.55),q2=pow(abs(sin(t*3.)),.55);float e=q*.98-r,e2=q2*.74-r;if(max(e,e2)<0.)discard;
  float vein=step(abs(sin(t*3.))*r,.022);bool top=e2>0.;float ed=top?e2:e;c=mix(c*.45,c,smoothstep(.0,.8,r));if(top)c=c*1.15+vec3(.1,.03,.04);if(ed<.035)c=vec3(1.,.8,.76);if(vein>.5&&!top)c=mix(c,vec3(1.,.6,.6),.6);if(r<.09)c=vec3(1.,.9,.6);a=1.;}
 else if(uMode>11.5&&uPar.x>.5){float x=abs(p.x);a=max(step(.92,x)*.95,step(p.y*.5+.5,uPar.y)*.5+.16);}
 else if(uMode>11.5){float x=abs(p.x);a=smoothstep(1.,.35,x)*1.1;c=mix(c,vec3(1.,.9,.86),step(x,.3));}
 else if(uMode>10.5){ // Barriere aus aufsteigenden Blütenblättern
  float y=vC.x;vec2 q=vec2(vC.y*46.,y*7.-uTime*.9);vec2 k=floor(q),f2=fract(q)-.5;float h=hash2(k);float pt=step(length(f2*vec2(1.,1.5)),.34)*step(.72,h);a=pow(1.-y,2.2)*.42+pt*(1.-y)*.95+step(y,.035);c=mix(c,vec3(1.,.8,.82),pt*.6+step(y,.03)*.6);}
 else { // glühende Risse
  float s=floor((an/6.2832+.5)*9.),f=fract((an/6.2832+.5)*9.)-.5;float j=(noise(vec2(r*9.,s*7.))-.5)*.55;float len=.55+.45*hash2(vec2(s,3.));
  float d=abs(f-j*r)*r;float w=.05*(1.-r/len);if(r>len||d>w)discard;c=mix(c,vec3(1.,.75,.55),step(d,w*.4));a=1.;}
 a*=uCol.a;if(a<by*.98+.01)discard;oC=vec4(c,1.);}`;
const FS_BLUR = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uA,uN; uniform vec2 uD; uniform float uFirst;
void main(){vec3 s=vec3(0);
 if(uFirst>.5){for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 u=vU+vec2(x,y)*uD;vec3 c=texture(uA,u).rgb;float e=texture(uN,u).a;
   s+=c*(e>.79?(e>.85?1.:.85*smoothstep(.55,1.,max(c.r,max(c.g,c.b)))):smoothstep(.82,1.1,max(c.r,max(c.g,c.b)))*.6);}o=vec4(s/9.,1.);return;}
 float w[5]=float[5](.227,.194,.121,.054,.016);s=texture(uA,vU).rgb*w[0];
 for(int i=1;i<5;i++)s+=(texture(uA,vU+uD*float(i)).rgb+texture(uA,vU-uD*float(i)).rgb)*w[i];o=vec4(s,1.);}`;
const FS_POST = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uA,uN,uB; uniform highp sampler2D uZ; uniform vec2 uS; uniform float uHurt,uFlash,uGray,uDes,uDark,uImp; uniform vec3 uImpA,uImpB;
${GLSL_COMMON}
float lin(ivec2 p){float z=texelFetch(uZ,clamp(p,ivec2(0),ivec2(uS)-1),0).r*2.-1.;return 2.*.2*170./(170.2-z*169.8);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(uA,p,0).rgb;vec4 n=texelFetch(uN,p,0);float d=lin(p),ln=0.,hot=n.a>.68&&n.a<.83?1.:0.;vec3 lc=c;
 ivec2 O[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1));
 for(int i=0;i<4;i++){ivec2 q=clamp(p+O[i],ivec2(0),ivec2(uS)-1);float e=lin(q);vec4 m=texelFetch(uN,q,0);bool fm=m.a>.55&&m.a<.79;
  if(abs(m.b-n.b)>.002&&d>e-.01&&m.b>.001){ln=1.;vec3 k=texelFetch(uA,q,0).rgb;lc=k*vec3(.20,.12,.22)+vec3(.028,.014,.04);if(m.a>.68&&m.a<.83)hot=1.;}
  else if(d-e>(fm&&n.b==m.b?.055:.22+e*.045)&&ln<.9){float w=n.b==m.b&&fm?.8:smoothstep(38.,8.,e);if(w>ln){ln=w;vec3 k=texelFetch(uA,q,0).rgb;lc=mix(c,k*vec3(.24,.15,.27)+vec3(.02,.01,.03),w);}}
  else if(fm&&n.b==m.b&&n.b>.001&&abs(m.a-n.a)>.006&&d>e-.004&&ln<.6){ln=.6;lc=c*vec3(.50,.38,.56);}
  else if(ln<.4&&abs(d-e)<.06&&n.a>.4&&n.a<.8&&abs(m.a-n.a)<.05){vec2 a=n.xy*2.-1.,b=m.xy*2.-1.;float k=dot(vec3(a,sqrt(max(0.,1.-dot(a,a)))),vec3(b,sqrt(max(0.,1.-dot(b,b)))));if(k<.60&&n.y<m.y-.05){float w=smoothstep(22.,5.,d)*.55;if(w>ln){ln=w;lc=mix(c,c*vec3(.46,.36,.54),w*1.6);}}}
 }
 bool line=ln>0.;if(line)c=lc;
 c+=texture(uB,vU).rgb*.62;
 float g=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(g)*vec3(1.,.8,.85),uGray);
 c=mix(c,vec3(g)*vec3(.94,.94,1.06),uDes*(hot>.5?.2:.92));c*=1.-uDark*(hot>.5?.1:1.);
 vec2 q=vU*2.-1.;float v=dot(q,q);c*=1.-.40*smoothstep(.45,1.9,v);
 if(uImp>.5){float s=hot>.5?(ln>.55?0.:step(.26,g)):0.;c=hot>.5?mix(uImpB*.35,uImpA,s):uImpB*(.72+.5*g);}
 c=mix(c,vec3(.5,.0,.05),uHurt*smoothstep(.35,1.7,v+bayer()*.25));
 c=mix(c,vec3(1.,.85,.8),uFlash);
 c=floor(c*40.+bayer()*.5+.25)/40.;
 o=vec4(c,1.);}`;
/* Neue Effekte: klare Formen mit Umriss */
const VS_FXN = `#version 300 es
precision highp float;layout(location=0)in vec3 aP;layout(location=1)in vec4 aC;layout(location=2)in vec4 aI;uniform mat4 uVP;uniform vec3 uCam;out vec4 vC;flat out vec4 vI;
void main(){vC=aC;vI=aI;gl_Position=uVP*vec4(aP,1.);if(aI.w>0.){vec4 q=uVP*vec4(aP+normalize(uCam-aP)*aI.w*30.,1.);gl_Position.z=q.z/q.w*gl_Position.w;}}`;
const FS_FXN = `#version 300 es
precision highp float;in vec4 vC;flat in vec4 vI;layout(location=0)out vec4 oC;layout(location=1)out vec4 oN;
${GLSL_COMMON}
void main(){if(vC.a<bayer())discard;oC=vec4(vC.rgb,1.);oN=vec4(.5,.5,vI.x,vI.x<.001?.3:vI.z>.3?.81:.66);}`;

/* ---------- Geometrie-Baukasten ---------- */
class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; this.i = []; this.bi = null; this.bw = null; this.T = M4.id(); this.mat = 0; this.col = [1, 1, 1]; this.ao = 1; }
  at(...a) { this.T = M4.trs(...a); return this; }
  set(col, mat = 0) { this.col = typeof col === 'number' ? hex(col) : col; this.mat = mat; return this; }
  v(x, y, z, nx, ny, nz, ao = 1, col = this.col) {
    const T = this.T, q = M4.pt(T, x, y, z);
    const sx = T[0] * T[0] + T[1] * T[1] + T[2] * T[2], sy = T[4] * T[4] + T[5] * T[5] + T[6] * T[6], sz = T[8] * T[8] + T[9] * T[9] + T[10] * T[10];
    nx /= sx; ny /= sy; nz /= sz;
    const a = T[0] * nx + T[4] * ny + T[8] * nz, b = T[1] * nx + T[5] * ny + T[9] * nz, c = T[2] * nx + T[6] * ny + T[10] * nz, l = Math.hypot(a, b, c) || 1;
    this.p.push(...q); this.n.push(a / l, b / l, c / l); this.c.push(...col, ao); this.m.push(this.mat);
    return this.p.length / 3 - 1;
  }
  quad(a, b, c, d) { this.i.push(a, b, c, a, c, d); }
  // Quader mit Ursprung in der Mitte; tx/tz verjüngen die Oberseite
  box(w, h, d, tx = 1, tz = tx) {
    const x = w / 2, y = h / 2, z = d / 2, X = x * tx, Z = z * tz;
    const F = [[[-x, -y, z], [x, -y, z], [X, y, Z], [-X, y, Z], [0, 0, 1]], [[x, -y, -z], [-x, -y, -z], [-X, y, -Z], [X, y, -Z], [0, 0, -1]],
      [[x, -y, z], [x, -y, -z], [X, y, -Z], [X, y, Z], [1, 0, 0]], [[-x, -y, -z], [-x, -y, z], [-X, y, Z], [-X, y, -Z], [-1, 0, 0]],
      [[-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z], [0, 1, 0]], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0]]];
    for (const f of F) { const k = []; for (let i = 0; i < 4; i++) k.push(this.v(...f[i], ...f[4], this.ao)); this.quad(...k); }
    return this;
  }
  // Zylinder/Kegel entlang y, Fuß bei 0
  cyl(r0, r1, h, seg = 8, caps = true) {
    const k = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a); k.push([this.v(c * r0, 0, s * r0, c, (r0 - r1) / h, s, this.ao), this.v(c * r1, h, s * r1, c, (r0 - r1) / h, s, this.ao)]); }
    for (let i = 0; i < seg; i++) this.quad(k[i][0], k[i][1], k[i + 1][1], k[i + 1][0]);
    if (caps) for (const [y, r, n] of [[0, r0, -1], [h, r1, 1]]) if (r > .002) { const c = this.v(0, y, 0, 0, n, 0, this.ao), e = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; e.push(this.v(Math.cos(a) * r, y, Math.sin(a) * r, 0, n, 0, this.ao)); } for (let i = 0; i < seg; i++) this.i.push(c, e[i], e[i + 1]); }
    return this;
  }
  ball(rx, ry = rx, rz = rx, seg = 8, rings = 6, wob = 0, R = Math.random) {
    const k = [];
    for (let j = 0; j <= rings; j++) { const t = j / rings * Math.PI, row = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(t) * Math.cos(a), y = Math.cos(t), z = Math.sin(t) * Math.sin(a), w = 1 + (i % seg && j && j < rings ? (R() - .5) * wob : 0); row.push(this.v(x * rx * w, y * ry * w, z * rz * w, x / rx * rx, y, z, this.ao)); } k.push(row); }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) this.quad(k[j][i], k[j][i + 1], k[j + 1][i + 1], k[j + 1][i]);
    return this;
  }
  // Schlauch entlang einer Punktliste
  tube(pts, r, seg = 6, taper = null) {
    let u = [0, 1, 0]; const rows = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)]; let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; let l = Math.hypot(...d) || 1; d = d.map(v => v / l);
      if (i === 0 && Math.abs(d[1]) > .8) u = [1, 0, 0];
      let s = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]]; l = Math.hypot(...s) || 1; s = s.map(v => v / l);
      u = [s[1] * d[2] - s[2] * d[1], s[2] * d[0] - s[0] * d[2], s[0] * d[1] - s[1] * d[0]];
      const R = taper ? taper(i / (pts.length - 1)) * r : r, row = [];
      for (let k = 0; k <= seg; k++) { const w = k / seg * TAU, c = Math.cos(w), e = Math.sin(w), n = [s[0] * c + u[0] * e, s[1] * c + u[1] * e, s[2] * c + u[2] * e]; row.push(this.v(pts[i][0] + n[0] * R, pts[i][1] + n[1] * R, pts[i][2] + n[2] * R, ...n, this.ao)); }
      rows.push(row);
    }
    for (let i = 0; i < rows.length - 1; i++) for (let k = 0; k < seg; k++) this.quad(rows[i][k], rows[i + 1][k], rows[i + 1][k + 1], rows[i][k + 1]);
    return this;
  }
  append(g, bone) {
    const o = this.p.length / 3; for (const k of ['p', 'n', 'c', 'm']) for (const x of g[k]) this[k].push(x);
    for (const x of g.i) this.i.push(x + o);
    if (this.bi) { const n = g.p.length / 3; if (g.bi) { for (const x of g.bi) this.bi.push(x); for (const x of g.bw) this.bw.push(x); } else for (let i = 0; i < n; i++) { this.bi.push(bone, 0, 0, 0); this.bw.push(1, 0, 0, 0); } }
    return this;
  }
}

/* ---------- Renderer ---------- */
class Renderer {
  constructor(canvas) {
    this.cv = canvas;
    const gl = this.gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('WebGL2 fehlt');
    this.P = { skin: this.prog(VS_SKIN, FS_MAIN), stat: this.prog(VS_STATIC, FS_MAIN), skinD: this.prog(VS_SKIN, FS_DEPTH), statD: this.prog(VS_STATIC, FS_DEPTH), sky: this.prog(VS_QUAD, FS_SKY), part: this.prog(VS_PART, FS_PART), fx: this.prog(VS_FX, FS_FX), blur: this.prog(VS_QUAD, FS_BLUR), post: this.prog(VS_QUAD, FS_POST), fxn: this.prog(VS_FXN, FS_FXN) };
    { this.fd = new ArrayBuffer(48000 * 20); this.ff = new Float32Array(this.fd); this.fu = new Uint8Array(this.fd); this.fn = this.f0 = 0; this.nb = gl.createBuffer(); this.nv = gl.createVertexArray(); gl.bindVertexArray(this.nv); gl.bindBuffer(gl.ARRAY_BUFFER, this.nb); gl.bufferData(gl.ARRAY_BUFFER, this.fd.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 20, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.UNSIGNED_BYTE, true, 20, 12); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.UNSIGNED_BYTE, true, 20, 16); this.push = new Float32Array(32); }
    const q = this.quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.quadVAO = gl.createVertexArray(); gl.bindVertexArray(this.quadVAO); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.one = this.instBuf(new Float32Array([0, 0, 0, 0, 1, 1, 1, 0])); this.lights = []; this.red = 0;
    this.shSize = 1024; this.shFB = gl.createFramebuffer(); this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
    gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, this.shSize, this.shSize);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, this.shTex, 0); gl.drawBuffers([gl.NONE]); gl.readBuffer(gl.NONE);
    // Partikelpuffer
    this.partMax = 1400; this.partData = new Float32Array(this.partMax * 12); this.partBuf = gl.createBuffer(); this.partVAO = gl.createVertexArray();
    gl.bindVertexArray(this.partVAO); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferData(gl.ARRAY_BUFFER, this.partData.byteLength, gl.DYNAMIC_DRAW);
    [[6, 0], [7, 16], [5, 32]].forEach(([l, o]) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 48, o); gl.vertexAttribDivisor(l, 1); });
    // Effektflächen
    this.fxQuad = this.fxMesh(new Float32Array([-1, -1, 0, 1, 1, 1, 1, 1, -1, 0, 1, 1, 1, 1, -1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1, 1, 1, 1]));
    { const N = 14, d = []; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) for (const [a, b] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) d.push((i + a) / N * 2 - 1, (j + b) / N * 2 - 1, 0, 1, 1, 1, 1); this.fxGrid = this.fxMesh(new Float32Array(d)); this.fxGrid.n = N * N * 6; const e = []; for (let i = 0; i < 48; i++) for (const [a, y] of [[0, 0], [1, 0], [0, 1], [0, 1], [1, 0], [1, 1]]) { const w = (i + a) / 48 * TAU; e.push(Math.cos(w), y, Math.sin(w), y, (i + a) / 48, 0, 1); } this.fxCyl = this.fxMesh(new Float32Array(e)); this.fxCyl.n = 288; } this.gy = () => 0;
    this.trail = this.fxMesh(new Float32Array(7 * 2 * 170), true);
  }
  /* Effektflächen sammeln; Höhe zählt ab Boden */
  v(p, c, a, id, kind = .5, q = 0, bias = 0) { if (this.fn >= 47990) return; const o = this.fn * 5, b = this.fn * 20 + 12; this.ff[o] = p[0]; this.ff[o + 1] = p[1] + this.gy(p[0], p[2]); this.ff[o + 2] = p[2]; this.fu[b] = Math.min(255, c[0] * 255); this.fu[b + 1] = Math.min(255, c[1] * 255); this.fu[b + 2] = Math.min(255, c[2] * 255); this.fu[b + 3] = a * 255; this.fu[b + 4] = id; this.fu[b + 5] = q; this.fu[b + 6] = kind * 255; this.fu[b + 7] = bias * 255; this.fn++; }
  tri(a, b, c, col, al, id, kind, q, bias) { this.v(a, col, al, id, kind, q, bias); this.v(b, col, al, id, kind, q, bias); this.v(c, col, al, id, kind, q, bias); }
  quad(a, b, c, d, ...r) { this.tri(a, b, c, ...r); this.tri(a, c, d, ...r); }
  prog(vs, fs) {
    const gl = this.gl, p = gl.createProgram();
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const h = gl.createShader(t); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(h) + s.slice(0, 80)); gl.attachShader(p, h); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n.replace('[0]', '')] = gl.getUniformLocation(p, n); }
    return { p, u };
  }
  fxMesh(data, dyn) {
    const gl = this.gl, vao = gl.createVertexArray(), buf = gl.createBuffer(); gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 28, 0); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 28, 12); return { vao, buf };
  }
  instBuf(data, dyn) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dyn ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); return { b, n: data.length / 8 }; }
  mesh(g, inst) {
    const gl = this.gl, vao = gl.createVertexArray(), bufs = []; gl.bindVertexArray(vao);
    const f = (loc, arr, n, T = Float32Array, ty = gl.FLOAT, norm = false) => { const b = gl.createBuffer(); bufs.push(b); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new T(arr), gl.STATIC_DRAW); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, n, ty, norm, 0, 0); };
    f(0, g.p, 3); f(1, g.n, 3); f(2, g.c, 4); f(3, g.m, 1);
    if (g.bi) { f(4, g.bi, 4, Uint8Array, gl.UNSIGNED_BYTE); f(5, g.bw, 4); }
    const I = inst || this.one;
    if (!g.bi) { gl.bindBuffer(gl.ARRAY_BUFFER, I.b); for (const l of [6, 7]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, (l - 6) * 16); gl.vertexAttribDivisor(l, 1); } }
    const ib = gl.createBuffer(); bufs.push(ib); if (I !== this.one) bufs.push(I.b); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(g.i), gl.STATIC_DRAW); gl.bindVertexArray(null);
    return { vao, n: g.i.length, inst: I, bufs };
  }
  free(m) { this.gl.deleteVertexArray(m.vao); m.bufs.forEach(b => this.gl.deleteBuffer(b)); }
  tex(cv, rep, mip) {
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mip ? gl.NEAREST_MIPMAP_LINEAR : gl.NEAREST);
    const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); if (mip) gl.generateMipmap(gl.TEXTURE_2D); return t;
  }
  heightTex(d, n) { const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, n, n, 0, gl.RED, gl.FLOAT, d); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; }
  resize(w, h) {
    if (this.w === w && this.h === h) return; const gl = this.gl; this.w = this.cv.width = w; this.h = this.cv.height = h;
    if (this.fb) { gl.deleteFramebuffer(this.fb); this.tt.forEach(t => gl.deleteTexture(t)); this.bl.forEach(b => gl.deleteFramebuffer(b.fb)); }
    const T = (f, w, h, fl) => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, f, w, h); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, fl); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); return t; };
    const c = this.cT = T(gl.RGBA8, w, h, gl.NEAREST), n = this.nT = T(gl.RGBA8, w, h, gl.NEAREST), z = this.zT = T(gl.DEPTH_COMPONENT24, w, h, gl.NEAREST);
    this.fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, c, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, gl.TEXTURE_2D, n, 0); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, z, 0);
    this.bw = Math.max(1, w >> 1); this.bh = Math.max(1, h >> 1);
    this.bl = [0, 1].map(() => { const t = T(gl.RGBA8, this.bw, this.bh, gl.LINEAR), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, fb }; });
    this.tt = [c, n, z, this.bl[0].t, this.bl[1].t];
  }
  /* scene: {cam,target,fov,time,moon,focus,statics:[mesh],models:[{mesh,m}],skins:[{mesh,B,...}],parts:n,fx:[...],trail} */
  render(S) {
    const gl = this.gl, P = this.P; this.time = S.time;
    const as = this.w / this.h, V = M4.look(S.cam, S.target, [Math.sin(S.roll || 0), Math.cos(S.roll || 0), 0]), Pm = M4.persp(S.fov, as, .2, 170), VP = this.VP = M4.mul(Pm, V);
    const R = [V[0], V[4], V[8]], U = [V[1], V[5], V[9]], F = [-V[2], -V[6], -V[10]];
    const md = S.moon, f = S.focus, sz = S.shR || 15, tx = 2 * sz / this.shSize;
    let LV = M4.look([f[0] + md[0] * 40, f[1] + md[1] * 40, f[2] + md[2] * 40], f), LP = M4.ortho(sz, 1, 90); LV[12] = Math.round(LV[12] / tx) * tx; LV[13] = Math.round(LV[13] / tx) * tx;
    const key = (() => { const a = [md[0] * .9 - R[0] * .35 - F[0] * .55, md[1] * .9 + .35, md[2] * .9 - R[2] * .35 - F[2] * .55], l = Math.hypot(...a); return a.map(v => v / l); })(), LVP = M4.mul(LP, LV), I = this._I || (this._I = M4.id());
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    const geo = (sp, tp, depth) => {
      let u = tp.u; gl.useProgram(tp.p); if (depth) gl.uniformMatrix4fv(u.uVP, false, LVP); else common(u, 1);
      gl.uniform1f(u.uTime, S.time); gl.uniformMatrix4fv(u.uModel, false, I); gl.uniform1f(u.uDis, 0); gl.uniform1f(u.uOff, 0);
      if (!depth) { gl.uniform1f(u.uId, 0); gl.uniform1f(u.uHot, 0); gl.uniform1f(u.uDim, S.dim === undefined ? .74 : S.dim); } gl.uniform3fv(u.uCR, depth ? [LV[0], 0, LV[8]] : R); gl.uniform4fv(u.uPush, this.push);
      for (const m of S.statics) { if (depth && m.noShadow || !m.inst.n) continue; gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, m.inst.n); }
      if (!depth) gl.uniform1f(u.uStatic, 0);
      let mi = 0; for (const o of S.models) { mi++; if (depth && (o.grow || o.holo)) continue; if (!depth) { gl.uniform1f(u.uId, (o.id || 100 + mi % 60) / 255); gl.uniform1f(u.uHot, o.hot ? 1 : 0); } gl.uniform1f(u.uOff, o.y === undefined ? this.gy(o.m[12], o.m[14]) : o.y); gl.uniformMatrix4fv(u.uModel, false, o.m); if (!depth) gl.uniform4fv(u.uTint, o.tint || Z4); gl.uniform1f(u.uDis, o.dis || 0); if (!depth) { gl.uniform1f(u.uGhost, o.ghost || 0); gl.uniform1f(u.uGrow, o.grow || 0); gl.uniform4fv(u.uAsh, o.ash || Z4); } gl.bindVertexArray(o.mesh.vao); gl.drawElementsInstanced(gl.TRIANGLES, o.mesh.n, gl.UNSIGNED_INT, 0, 1); }
      u = sp.u; gl.useProgram(sp.p); if (depth) gl.uniformMatrix4fv(u.uVP, false, LVP); else common(u, 0);
      let si = 0; for (const o of S.skins) {
        si++; if (!depth) { gl.uniform1f(u.uId, (o.id || (o.hero ? 1 : 2 + si % 90)) / 255); gl.uniform1f(u.uHot, o.hero || o.hot ? 1 : 0); }
        gl.uniform4fv(u.uB, o.B); gl.uniform1f(u.uOff, o.y || 0); gl.uniform1f(u.uDis, o.dis || 0);
        if (!depth) { gl.uniform1f(u.uHero, o.hero ? 1 : 0); gl.uniform4fv(u.uTint, o.tint || Z4); gl.uniform1f(u.uGhost, o.ghost || 0); gl.uniform4fv(u.uAsh, o.ash || Z4); gl.uniform1f(u.uFaceI, o.face); gl.uniform4fv(u.uFaceBox, o.fbox); }
        gl.bindVertexArray(o.mesh.vao); gl.drawElements(gl.TRIANGLES, o.mesh.n, gl.UNSIGNED_INT, 0);
      }
    };
    const Z4 = [0, 0, 0, 0];
    const bind = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
    const LP4 = new Float32Array(32), LC = new Float32Array(24); this.lights.slice(0, 8).forEach((l, i) => { LP4.set([l.x, l.y, l.z, l.r], i * 4); LC.set(l.c, i * 3); });
    const common = (u, st) => {
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uCam, S.cam); gl.uniform3fv(u.uMoon, md); gl.uniform3fv(u.uKey, key); gl.uniform1i(u.uSpr, 7); gl.uniform1f(u.uTime, S.time); gl.uniform1f(u.uRed, this.red); gl.uniform1f(u.uStatic, st); gl.uniform1f(u.uCalm, 1); gl.uniform3f(u.uFocus, f[0], f[1] + 1, f[2]);
      gl.uniformMatrix4fv(u.uLVP, false, LVP); gl.uniform4fv(u.uPL, LP4); gl.uniform3fv(u.uPC, LC); gl.uniform1f(u.uGhost, 0); gl.uniform1f(u.uGrow, 0); gl.uniform4fv(u.uAsh, Z4); { const t = this.th; gl.uniform3fv(u.uAL, t.aL); gl.uniform3fv(u.uAH, t.aH); gl.uniform3fv(u.uSun, t.sun); gl.uniform3fv(u.uFog, t.fog); gl.uniform1f(u.uLava, t.lava ? 1 : 0); gl.uniform1f(u.uWater, t.water ? 1 : 0); } gl.uniform4fv(u.uTint, Z4); gl.uniform1f(u.uHero, 0); gl.uniform1f(u.uFaceI, -1);
      ['uSh', 'uAtlas', 'uTrunk', 'uFloorL', 'uFloorD', 'uStone'].forEach((n, i) => gl.uniform1i(u[n], i));
    };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB); gl.viewport(0, 0, this.shSize, this.shSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    geo(P.skinD, P.statD, true); gl.disable(gl.POLYGON_OFFSET_FILL);

    bind(0, this.shTex); const X = this.texs; bind(1, X.atlas); bind(2, X.trunk); bind(3, X.floorL); bind(4, X.floorD); bind(5, X.stone); bind(6, X.ht); bind(7, X.spr);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.w, this.h); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    geo(P.skin, P.stat, false);
    let u = P.sky.u; gl.useProgram(P.sky.p); gl.depthMask(false); const th = Math.tan(S.fov / 2);
    gl.uniform3fv(u.uR, R); gl.uniform3fv(u.uU, U); gl.uniform3fv(u.uF, F); gl.uniform2f(u.uT, th * as, th); gl.uniform1f(u.uTime, S.time); gl.uniform1f(u.uRed, this.red); gl.uniform3fv(u.uMoon, md); { const t = this.th; for (const [k, v] of [['uSA', t.sA], ['uSB', t.sB], ['uSE', t.sE], ['uHalo', t.halo], ['uMC', t.moon], ['uCl', t.cl], ['uRa', t.rA], ['uRb', t.rB], ['uFog', t.fog]]) gl.uniform3fv(u[k], v); }
    gl.bindVertexArray(this.quadVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true);
    if (S.parts) { u = P.part.u; gl.useProgram(P.part.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1i(u.uHt, 6); gl.uniform3fv(u.uR, R); gl.uniform3fv(u.uU, U); gl.bindVertexArray(this.partVAO); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.partData.subarray(0, S.parts * 12)); gl.depthMask(false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.parts); }
    // Effekte (gedithert, ohne Mischung – bleibt sauberes Pixelbild)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); gl.depthMask(false); u = P.fx.u; gl.useProgram(P.fx.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uTime, S.time); gl.uniform1i(u.uHt, 6);
    for (const e of S.fx) { gl.uniformMatrix4fv(u.uModel, false, e.m); gl.uniform4fv(u.uCol, e.c); gl.uniform4fv(u.uPar, e.p || Z4); gl.uniform1f(u.uMode, e.mode); const flat = Math.abs(e.m[5]) < .01 && e.mode !== 5 && e.mode !== 4 && e.mode !== 8; gl.uniform1f(u.uGnd, flat ? 1 : 0); gl.uniform1f(u.uOff, flat ? 0 : this.gy(e.m[12], e.m[14])); if (e.cyl) { gl.uniform1f(u.uGnd, 1); gl.bindVertexArray(this.fxCyl.vao); gl.drawArrays(gl.TRIANGLES, 0, this.fxCyl.n); } else if (flat) { gl.bindVertexArray(this.fxGrid.vao); gl.drawArrays(gl.TRIANGLES, 0, this.fxGrid.n); } else { gl.bindVertexArray(this.fxQuad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    if (S.trail && S.trail.n > 3) { gl.bindVertexArray(this.trail.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.trail.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.trail.d.subarray(0, S.trail.n * 7)); gl.uniformMatrix4fv(u.uModel, false, I); gl.uniform1f(u.uGnd, 0); gl.uniform1f(u.uOff, S.focus[1]); { const q = this.trailC || [.78, .05, .16]; gl.uniform4f(u.uCol, q[0], q[1], q[2], 1); } gl.uniform1f(u.uMode, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, S.trail.n); }
    if (this.fn) { gl.bindBuffer(gl.ARRAY_BUFFER, this.nb); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.fu.subarray(0, this.fn * 20)); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); u = P.fxn.u; gl.useProgram(P.fxn.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uCam, S.cam); gl.bindVertexArray(this.nv); if (this.f0) gl.drawArrays(gl.TRIANGLES, 0, this.f0); gl.depthMask(true); if (this.fn > this.f0) gl.drawArrays(gl.TRIANGLES, this.f0, this.fn - this.f0); this.fn = this.f0 = 0; }
    gl.depthMask(true);
    // Nachbearbeitung
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.quadVAO); u = P.blur.u; gl.useProgram(P.blur.p); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uN, 1); gl.viewport(0, 0, this.bw, this.bh);
    const pass = (dst, a, x, y, first) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); bind(0, a); gl.uniform2f(u.uD, x, y); gl.uniform1f(u.uFirst, first); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    bind(1, this.nT); pass(this.bl[0], this.cT, 1 / this.w, 1 / this.h, 1); bind(1, null); pass(this.bl[1], this.bl[0].t, 1 / this.bw, 0, 0); pass(this.bl[0], this.bl[1].t, 0, 1 / this.bh, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); u = P.post.u; gl.useProgram(P.post.p); bind(0, this.cT); bind(1, this.nT); bind(2, this.zT); bind(3, this.bl[0].t);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uN, 1); gl.uniform1i(u.uZ, 2); gl.uniform1i(u.uB, 3); gl.uniform2f(u.uS, this.w, this.h); gl.uniform1f(u.uHurt, S.hurt || 0); gl.uniform1f(u.uFlash, S.flash || 0); gl.uniform1f(u.uGray, S.gray || 0); gl.uniform1f(u.uDes, S.des || 0); gl.uniform1f(u.uDark, S.dark || 0); gl.uniform1f(u.uImp, S.imp || 0); gl.uniform3fv(u.uImpA, S.impA || [1, 1, 1]); gl.uniform3fv(u.uImpB, S.impB || [.1, .05, .15]);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    bind(2, null); bind(0, null); gl.bindVertexArray(null);
  }
  project(x, y, z) { y += this.gy(x, z); const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < .2) return null; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.w, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.h, w]; }
}
