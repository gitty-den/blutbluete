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
uniform vec4 uB[48]; uniform float uOff;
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
uniform mat4 uModel; uniform float uTime,uOff;
${VS_OUT}
void main(){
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
uniform vec3 uCam,uMoon,uFocus,uAL,uAH,uSun,uFog; uniform float uGrow,uLava,uWater,uCalm; uniform vec4 uAsh; uniform float uTime,uDis,uHero,uGhost,uRed,uStatic; uniform vec4 uTint;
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
 int m=int(floor(vM+.5));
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
 if(uFaceI>.5)al*=1.35;
 if(m==3){ // Boden
  vec4 L=texture(uFloorL,vW.xz/104.+.5);vec3 D=texture(uFloorD,vW.xz/8.).rgb;
  al=mix(D*L.rgb*2.,L.rgb,L.a<.6?1.:0.);
  if(L.a<.6){
   if(uWater>.5&&vW.y<-.25){vec2 w=floor(vW.xz*9.)/9.;float n=noise(w*.9+vec2(uTime*.35,uTime*.2))*.6+noise(w*2.6-vec2(uTime*.5,0.))*.4;al=mix(L.rgb*.75,vec3(.32,.78,.74),smoothstep(.62,.7,n+by*.04));if(n>.74)al=vec3(.72,.98,.92);spec=.3;}
   else al*=.8+.4*hash2(floor(vW.xz*14.));}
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
 float sh=shadow(N);
 float l=max(dot(N,uMoon),0.)*sh;
 if(m==8)l=(.35+.65*l)*sh;
 l=floor(l*4.+.5+(by-.5)*.9)/4.;
 vec3 amb=mix(uAL,uAH,N.y*.5+.5);
 vec3 mc=mix(uSun,vec3(1.25,.5,.5),uRed);
 amb=mix(amb,amb*vec3(1.25,.75,.8),uRed);
 vec3 li=amb*ao+mc*l*(.6+.4*ao);
 vec3 H=normalize(uMoon+V);float sp=pow(max(dot(N,H),0.),22.)*spec*sh;
 for(int i=0;i<8;i++){float R=uPL[i].w;if(R<=0.)continue;vec3 d=uPL[i].xyz-vW;float q=length(d);
  float a=clamp(1.-q/R,0.,1.);a*=a;float k=a*(.35+.65*max(dot(N,d/q),0.));k=floor(k*7.+by*.9)/7.;li+=uPC[i]*k;}
 vec3 c=al*li+sp;
 if(m!=3&&m!=8){float rim=pow(1.-max(dot(N,V),0.),3.)*(.35+.65*max(N.y,0.));c+=(al*.5+.12)*rim*vec3(.75,.72,1.)*(m==5?1.5:.75);}
 c=mix(c,al,clamp(em,0.,1.));
 if(ho){float L=dot(vC.rgb,vec3(.4,.45,.15)),r=pow(1.-max(dot(N,V),0.),1.7),w=smoothstep(.42,.5,abs(fract(vW.y*.4-uTime*.3)-.5));c=uTint.rgb*(.1+.95*L+1.3*r+w*.8)*(.9+.1*sin(uTime*21.))+vec3(.35)*r*L;em=1.;}else c=mix(c,uTint.rgb,uTint.a);
 vec3 fc=mix(uFog,vec3(.26,.05,.08),uRed);
 float fg=1.-exp(-max(dist-9.,0.)*.0155);fg+=.22*smoothstep(1.2,0.,vW.y)*smoothstep(18.,44.,dist);
 float fig=uStatic>.5?0.:1.;
 if(uCalm>.5){ // ruhige Welt, klare Figuren
  if(fig<.5){float g=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(g),.36*(1.-em*.7));c=mix(c,c*vec3(.74,.72,.85),.72*(1.-em));c=mix(vec3(.10,.07,.12),c,.84);fg=1.-exp(-max(dist-7.,0.)*.04);}
  else{c*=1.16;c+=vec3(1.,.86,.72)*pow(1.-max(dot(N,V),0.),2.2)*.4;fg*=.45;}
  c=mix(c,fc*1.25+vec3(.02,.015,.035),clamp(fg,0.,.93)*(1.-em*.5));}
 else c=mix(c,fc,clamp(fg,0.,.93)*(1.-em*.6));
 oC=vec4(c,1.);oN=vec4(N*.5+.5,em>.5?1.:(nol>.5?.25:(uCalm>.5&&fig>.5?.6:.5)));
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
 float az=atan(d.x,d.z),h=d.y+by*.035;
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
 oC=vec4(c,1.);oN=vec4(.5,.5,.5,md<R?.8:0.);
}`;
/* Partikel: Billboards */
const VS_PART = `#version 300 es
layout(location=0) in vec2 aP; layout(location=6) in vec4 iA; layout(location=7) in vec4 iB; layout(location=5) in vec4 iC;
uniform mat4 uVP; uniform vec3 uR,uU; out vec4 vC; out vec2 vU; out float vK;
${GLSL_H}
void main(){float c=cos(iC.x),s=sin(iC.x);vec2 q=vec2(c*aP.x-s*aP.y,s*aP.x+c*aP.y);q.x*=iC.y;
 vec3 w=iC.z>1.5?iA.xyz+vec3(q.x,0.,q.y)*iA.w:iA.xyz+(uR*q.x+uU*q.y)*iA.w;
 w.y+=hgt(iC.z>1.5?w.xz:iA.xz);vC=iB;vU=aP;vK=iC.z;gl_Position=uVP*vec4(w,1.);}`;
const FS_PART = `#version 300 es
precision highp float; in vec4 vC; in vec2 vU; in float vK; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
${GLSL_COMMON}
void main(){float r=length(vU);
 if(vK<.5){if(r>1.)discard;}
 else if(vK<1.5||vK>2.5){if(r>1.-.55*abs(vU.y)*step(0.,vU.y)-.1)discard;}
 else {float n=hash2(floor((vU+3.)*5.+vC.xy*90.));if(r>.55+.45*n)discard;}
 float a=abs(vC.a);if(bayer()>a)discard;
 float em=vC.a<0.?1.:.25;vec3 c=vC.rgb*((vK>.5&&vK<1.5)||vK>2.5?.8+.35*vU.y:1.);
 oC=vec4(c,1.);oN=vec4(.5,1.,.5,em);}`;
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
   s+=c*(e>.7?(e>.9?1.:.35):smoothstep(.82,1.1,max(c.r,max(c.g,c.b)))*.6);}o=vec4(s/9.,1.);return;}
 float w[5]=float[5](.227,.194,.121,.054,.016);s=texture(uA,vU).rgb*w[0];
 for(int i=1;i<5;i++)s+=(texture(uA,vU+uD*float(i)).rgb+texture(uA,vU-uD*float(i)).rgb)*w[i];o=vec4(s,1.);}`;
const FS_POST = `#version 300 es
precision highp float; in vec2 vU; out vec4 o; uniform sampler2D uA,uN,uB; uniform highp sampler2D uZ; uniform vec2 uS; uniform float uHurt,uFlash,uGray,uCalm;
${GLSL_COMMON}
float lin(ivec2 p){float z=texelFetch(uZ,clamp(p,ivec2(0),ivec2(uS)-1),0).r*2.-1.;return 2.*.2*170./(170.2-z*169.8);}
void main(){
 ivec2 p=ivec2(gl_FragCoord.xy);vec3 c=texelFetch(uA,p,0).rgb;vec4 n=texelFetch(uN,p,0);float d=lin(p);
 float ol=0.,hi=0.;
 ivec2 O[4]=ivec2[4](ivec2(1,0),ivec2(-1,0),ivec2(0,1),ivec2(0,-1));
 for(int i=0;i<4;i++){float e=lin(p+O[i]);vec4 m=texelFetch(uN,clamp(p+O[i],ivec2(0),ivec2(uS)-1),0);
  float th=.22+e*.045;
  if(d-e>th)ol=max(ol,uCalm>.5?((m.a>.55&&m.a<.65)?1.:.45*smoothstep(20.,7.,e)):smoothstep(34.,10.,e));
  else if(abs(d-e)<.07&&n.a>.4&&n.a<.7){float k=dot(n.xyz*2.-1.,m.xyz*2.-1.);if(k<.62&&n.y>m.y+.06)hi=max(hi,smoothstep(20.,6.,d));}
 }
 c=c*(1.+hi*.38)+hi*.02;
 c=mix(c,c*.16+vec3(.018,.008,.022),ol*.92);
 c+=texture(uB,vU).rgb*.95;
 float g=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(g)*vec3(1.,.8,.85),uGray);
 vec2 q=vU*2.-1.;float v=dot(q,q);c*=1.-.24*smoothstep(.5,1.9,v);
 c=mix(c,vec3(.5,.0,.05),uHurt*smoothstep(.35,1.7,v+bayer()*.25));
 c=mix(c,vec3(1.,.85,.8),uFlash);
 float L=uCalm>.5?42.:30.;c=floor(c*L+(uCalm>.5?mix(.5,bayer(),.35):bayer()))/L;
 o=vec4(c,1.);}`;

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
    if (HD && Math.min(w, h, d) > .008) return this.bevel(w, h, d, tx, tz);
    const x = w / 2, y = h / 2, z = d / 2, X = x * tx, Z = z * tz;
    const F = [[[-x, -y, z], [x, -y, z], [X, y, Z], [-X, y, Z], [0, 0, 1]], [[x, -y, -z], [-x, -y, -z], [-X, y, -Z], [X, y, -Z], [0, 0, -1]],
      [[x, -y, z], [x, -y, -z], [X, y, -Z], [X, y, Z], [1, 0, 0]], [[-x, -y, -z], [-x, -y, z], [-X, y, Z], [-X, y, -Z], [-1, 0, 0]],
      [[-X, y, Z], [X, y, Z], [X, y, -Z], [-X, y, -Z], [0, 1, 0]], [[-x, -y, -z], [x, -y, -z], [x, -y, z], [-x, -y, z], [0, -1, 0]]];
    for (const f of F) { const k = []; for (let i = 0; i < 4; i++) k.push(this.v(...f[i], ...f[4], this.ao)); this.quad(...k); }
    return this;
  }
  bevel(w, h, d, tx, tz) { // Quader mit gebrochenen Kanten: jede Ecke wird zu drei Punkten
    const b = Math.min(.03, Math.min(w, h, d) * .16), P = [], S = [-1, 1], A = this.ao; const pt = (sx, sy, sz, k) => { const ux = sy > 0 ? tx : 1, uz = sy > 0 ? tz : 1, X = w / 2 * ux, Y = h / 2, Z = d / 2 * uz; return [sx * (X - (k === 0 ? 0 : b)), sy * (Y - (k === 1 ? 0 : b)), sz * (Z - (k === 2 ? 0 : b))]; };
    const f = (q, n) => { const p = q.map(v => pt(...v)), u = [0, 1, 2].map(i => p[1][i] - p[0][i]), v = [0, 1, 2].map(i => p[2][i] - p[0][i]), c = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], fl = c[0] * n[0] + c[1] * n[1] + c[2] * n[2] < 0; if (fl) p.reverse(); const k = p.map(e => this.v(...e, ...n, A)); k.length === 4 ? this.quad(...k) : this.i.push(...k); };
    for (const s of S) { f([[s, -1, -1, 0], [s, 1, -1, 0], [s, 1, 1, 0], [s, -1, 1, 0]], [s, 0, 0]); f([[-1, s, -1, 1], [1, s, -1, 1], [1, s, 1, 1], [-1, s, 1, 1]], [0, s, 0]); f([[-1, -1, s, 2], [1, -1, s, 2], [1, 1, s, 2], [-1, 1, s, 2]], [0, 0, s]);
      for (const t of S) { f([[s, t, -1, 0], [s, t, 1, 0], [s, t, 1, 1], [s, t, -1, 1]], [s, t, 0]); f([[s, -1, t, 0], [s, 1, t, 0], [s, 1, t, 2], [s, -1, t, 2]], [s, 0, t]); f([[-1, s, t, 1], [1, s, t, 1], [1, s, t, 2], [-1, s, t, 2]], [0, s, t]); for (const q of S) f([[s, t, q, 0], [s, t, q, 1], [s, t, q, 2]], [s, t, q]); } } return this;
  }
  // Zylinder/Kegel entlang y, Fuß bei 0
  cyl(r0, r1, h, seg = 8, caps = true) {
    if (HD) { seg = seg < 7 ? 14 : Math.min(40, seg * 3); if (caps && Math.min(r0, r1) > .03 && h > .02) { // abgerundete Kanten
      const b = Math.min(.03, h * .2, Math.min(r0, r1) * .18), s = (r0 - r1) / h, L = [[r0 - b, 0, 0, -1], [r0 - b, 0, .6, -.8], [r0, b, 1, s], [r1, h - b, 1, s], [r1 - b, h, .6, .8], [r1 - b, h, 0, 1]], K = L.map(([r, y, n, m]) => { const row = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, c = Math.cos(a), e = Math.sin(a); row.push(this.v(c * r, y, e * r, c * n, m, e * n, this.ao)); } return row; });
      for (const j of [1, 2, 3]) for (let i = 0; i < seg; i++) this.quad(K[j][i], K[j + 1][i], K[j + 1][i + 1], K[j][i + 1]); for (const [j, y, m] of [[0, 0, -1], [5, h, 1]]) { const c = this.v(0, y, 0, 0, m, 0, this.ao); for (let i = 0; i < seg; i++) this.i.push(c, K[j][i], K[j][i + 1]); } return this; } }
    const k = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, c = Math.cos(a), s = Math.sin(a); k.push([this.v(c * r0, 0, s * r0, c, (r0 - r1) / h, s, this.ao), this.v(c * r1, h, s * r1, c, (r0 - r1) / h, s, this.ao)]); }
    for (let i = 0; i < seg; i++) this.quad(k[i][0], k[i][1], k[i + 1][1], k[i + 1][0]);
    if (caps) for (const [y, r, n] of [[0, r0, -1], [h, r1, 1]]) if (r > .002) { const c = this.v(0, y, 0, 0, n, 0, this.ao), e = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU; e.push(this.v(Math.cos(a) * r, y, Math.sin(a) * r, 0, n, 0, this.ao)); } for (let i = 0; i < seg; i++) this.i.push(c, e[i], e[i + 1]); }
    return this;
  }
  ball(rx, ry = rx, rz = rx, seg = 8, rings = 6, wob = 0, R = Math.random) {
    if (HD) { // gleiche Zufallsfolge wie das grobe Netz, dazwischen weich verteilt
      const W = []; for (let j = 0; j <= rings; j++) { const row = []; for (let i = 0; i <= seg; i++) row.push(i % seg && j && j < rings ? (R() - .5) * wob : 0); row[0] = row[seg] = (row[1] + row[seg - 1]) / 2; W.push(row); } const M = seg <= 6 ? 2 : 2.5, S = Math.round(seg * M), Q = Math.round(rings * M), k = []; const w = (a, b) => { const x = a * seg, y = b * rings, i = Math.min(seg - 1, x | 0), j = Math.min(rings - 1, y | 0); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return 1 + lerp(lerp(W[j][i], W[j][i + 1], u), lerp(W[j + 1][i], W[j + 1][i + 1], u), v); };
      for (let j = 0; j <= Q; j++) { const t = j / Q * Math.PI, row = []; for (let i = 0; i <= S; i++) { const a = i / S * TAU, x = Math.sin(t) * Math.cos(a), y = Math.cos(t), z = Math.sin(t) * Math.sin(a), q = wob ? w(i / S, j / Q) : 1; row.push(this.v(x * rx * q, y * ry * q, z * rz * q, x, y, z, this.ao)); } k.push(row); } for (let j = 0; j < Q; j++) for (let i = 0; i < S; i++) this.quad(k[j][i], k[j][i + 1], k[j + 1][i + 1], k[j + 1][i]); return this; }
    const k = [];
    for (let j = 0; j <= rings; j++) { const t = j / rings * Math.PI, row = []; for (let i = 0; i <= seg; i++) { const a = i / seg * TAU, x = Math.sin(t) * Math.cos(a), y = Math.cos(t), z = Math.sin(t) * Math.sin(a), w = 1 + (i % seg && j && j < rings ? (R() - .5) * wob : 0); row.push(this.v(x * rx * w, y * ry * w, z * rz * w, x / rx * rx, y, z, this.ao)); } k.push(row); }
    for (let j = 0; j < rings; j++) for (let i = 0; i < seg; i++) this.quad(k[j][i], k[j][i + 1], k[j + 1][i + 1], k[j + 1][i]);
    return this;
  }
  // Schlauch entlang einer Punktliste
  tube(pts, r, seg = 6, taper = null) {
    if (HD && seg > 3) { seg = seg <= 3 ? 5 : seg <= 5 ? 8 : 14; const n = pts.length; if (n > 2 && n < 40) { const o = [], S = n < 6 ? 3 : 2; for (let i = 0; i < n - 1; i++) { const a = pts[Math.max(0, i - 1)], b = pts[i], c = pts[i + 1], d = pts[Math.min(n - 1, i + 2)]; for (let k = 0; k < S; k++) { const t = k / S; o.push([0, 1, 2].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t))); } } o.push(pts[n - 1]); pts = o; } }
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
    this.P = HD ? { skin: this.prog(VS_SKIN, KLAR.main), stat: this.prog(KLAR.stat, KLAR.main), skinD: this.prog(VS_SKIN, FS_DEPTH), statD: this.prog(KLAR.stat, FS_DEPTH), sky: this.prog(VS_QUAD, KLAR.sky), part: this.prog(VS_PART, KLAR.part), fx: this.prog(VS_FX, KLAR.fx), bright: this.prog(VS_QUAD, KLAR.bright), blur: this.prog(VS_QUAD, KLAR.blur), ao: this.prog(VS_QUAD, KLAR.ao), post: this.prog(VS_QUAD, KLAR.post), fxaa: this.prog(VS_QUAD, KLAR.fxaa) } : { skin: this.prog(VS_SKIN, FS_MAIN), stat: this.prog(VS_STATIC, FS_MAIN), skinD: this.prog(VS_SKIN, FS_DEPTH), statD: this.prog(VS_STATIC, FS_DEPTH), sky: this.prog(VS_QUAD, FS_SKY), part: this.prog(VS_PART, FS_PART), fx: this.prog(VS_FX, FS_FX), blur: this.prog(VS_QUAD, FS_BLUR), post: this.prog(VS_QUAD, FS_POST) };
    const q = this.quadBuf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, q); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.quadVAO = gl.createVertexArray(); gl.bindVertexArray(this.quadVAO); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.one = this.instBuf(new Float32Array([0, 0, 0, 0, 1, 1, 1, 0])); this.lights = []; this.red = 0;
    this.aniso = HD && gl.getExtension('EXT_texture_filter_anisotropic'); this.shSize = HD ? 2048 : 1024; this.shFB = gl.createFramebuffer(); this.shTex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, this.shTex);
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
  instBuf(data, dyn) { const gl = this.gl, b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, dyn || HD ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); const n = data.length / 8; return { b, n, src: HD && !dyn && n > 4 ? data : null, N: n, k: '' }; }
  cull(S) { // zeichnet nur, was im Blick ist oder nahe genug steht, um Schatten zu werfen
    const gl = this.gl, c = S.cam, F = [S.target[0] - c[0], S.target[1] - c[1], S.target[2] - c[2]], l = Math.hypot(...F) || 1, f = S.focus, ht = Math.tan(S.fov / 2) * Math.hypot(1, this.w / this.h), T = this._T || (this._T = new Float32Array(8 * 4096)); F[0] /= l; F[1] /= l; F[2] /= l; for (const m of S.statics) { const I = m.inst, D = I.src; if (!D) continue; let n = 0; for (let o = 0; o < D.length && n < 4096; o += 8) { const x = D[o] - c[0], y = D[o + 1] - c[1], z = D[o + 2] - c[2], w = x * F[0] + y * F[1] + z * F[2], r = m.noShadow ? 1.5 : 7 * D[o + 4], q = Math.sqrt(Math.max(0, x * x + y * y + z * z - w * w)), nx = D[o] - f[0], nz = D[o + 2] - f[2]; if (!(w > -r && q < Math.max(0, w) * ht + r * 1.5 && w < (m.noShadow ? 62 : 120)) && (m.noShadow || nx * nx + nz * nz > 620)) continue; for (let k = 0; k < 8; k++) T[n * 8 + k] = D[o + k]; n++; } I.n = n; if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, I.b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, T.subarray(0, n * 8)); } }
  }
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
    if (Array.isArray(cv)) return cv.map(q => this.tex(q, rep, mip));
    const gl = this.gl, t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); if (HD) { const im = cv instanceof ImageData; gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, !im); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); if (this.aniso) gl.texParameterf(gl.TEXTURE_2D, this.aniso.TEXTURE_MAX_ANISOTROPY_EXT, 4); const w = rep ? gl.REPEAT : gl.CLAMP_TO_EDGE; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, w); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, w); return t; }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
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
    if (HD) { const F = (w1, h1, fl = gl.LINEAR) => { const t = T(gl.RGBA8, w1, h1, fl), fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); const o = { t, fb, w: w1, h: h1 }; this.tt.push(t); this.bl.push(o); return o; }; for (const t of [c, n]) { gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); }
      const D = q => [Math.max(1, Math.ceil(w / q)), Math.max(1, Math.ceil(h / q))]; this.hd = { a: [F(...D(4)), F(...D(4))], b: [F(...D(14)), F(...D(14))], o: [F(...D(2)), F(...D(2))], c: F(w, h) }; }
  }
  /* scene: {cam,target,fov,time,moon,focus,statics:[mesh],models:[{mesh,m}],skins:[{mesh,B,...}],parts:n,fx:[...],trail} */
  render(S) {
    const gl = this.gl, P = this.P; this.time = S.time;
    const as = this.w / this.h, V = M4.look(S.cam, S.target, [Math.sin(S.roll || 0), Math.cos(S.roll || 0), 0]), Pm = M4.persp(S.fov, as, .2, 170), VP = this.VP = M4.mul(Pm, V);
    const R = [V[0], V[4], V[8]], U = [V[1], V[5], V[9]], F = [-V[2], -V[6], -V[10]];
    const md = S.moon, f = S.focus, sz = S.shR || 15, tx = 2 * sz / this.shSize;
    let LV = M4.look([f[0] + md[0] * 40, f[1] + md[1] * 40, f[2] + md[2] * 40], f), LP = M4.ortho(sz, 1, 90); LV[12] = Math.round(LV[12] / tx) * tx; LV[13] = Math.round(LV[13] / tx) * tx;
    const LVP = M4.mul(LP, LV), I = this._I || (this._I = M4.id());
    gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND); gl.depthMask(true); gl.depthFunc(gl.LEQUAL);
    if (HD) this.cull(S);
    const geo = (sp, tp, depth) => {
      let u = tp.u; gl.useProgram(tp.p); if (depth) gl.uniformMatrix4fv(u.uVP, false, LVP); else common(u, 1);
      gl.uniform1f(u.uTime, S.time); gl.uniformMatrix4fv(u.uModel, false, I); gl.uniform1f(u.uDis, 0); gl.uniform1f(u.uOff, 0);
      for (const m of S.statics) { if (depth && m.noShadow || !m.inst.n) continue; gl.bindVertexArray(m.vao); gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_INT, 0, m.inst.n); }
      if (!depth) gl.uniform1f(u.uStatic, 0);
      for (const o of S.models) { if (depth && (o.grow || o.holo)) continue; gl.uniform1f(u.uOff, o.y === undefined ? this.gy(o.m[12], o.m[14]) : o.y); gl.uniformMatrix4fv(u.uModel, false, o.m); if (!depth) gl.uniform4fv(u.uTint, o.tint || Z4); gl.uniform1f(u.uDis, o.dis || 0); if (!depth) { gl.uniform1f(u.uGrow, o.grow || 0); gl.uniform4fv(u.uAsh, o.ash || Z4); } gl.bindVertexArray(o.mesh.vao); gl.drawElementsInstanced(gl.TRIANGLES, o.mesh.n, gl.UNSIGNED_INT, 0, 1); }
      u = sp.u; gl.useProgram(sp.p); if (depth) gl.uniformMatrix4fv(u.uVP, false, LVP); else common(u, 0);
      for (const o of S.skins) {
        gl.uniform4fv(u.uB, o.B); gl.uniform1f(u.uOff, o.y || 0); gl.uniform1f(u.uDis, o.dis || 0);
        if (!depth) { gl.uniform1f(u.uHero, o.hero ? 1 : 0); gl.uniform4fv(u.uTint, o.tint || Z4); gl.uniform1f(u.uGhost, o.ghost || 0); gl.uniform4fv(u.uAsh, o.ash || Z4); gl.uniform1f(u.uFaceI, o.face); gl.uniform4fv(u.uFaceBox, o.fbox); }
        gl.bindVertexArray(o.mesh.vao); gl.drawElements(gl.TRIANGLES, o.mesh.n, gl.UNSIGNED_INT, 0);
      }
    };
    const Z4 = [0, 0, 0, 0];
    const bind = (n, t) => { gl.activeTexture(gl.TEXTURE0 + n); gl.bindTexture(gl.TEXTURE_2D, t); };
    const LP4 = new Float32Array(32), LC = new Float32Array(24); this.lights.slice(0, 8).forEach((l, i) => { LP4.set([l.x, l.y, l.z, l.r], i * 4); LC.set(l.c, i * 3); });
    const common = (u, st) => {
      gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform3fv(u.uCam, S.cam); gl.uniform3fv(u.uMoon, md); gl.uniform1f(u.uTime, S.time); gl.uniform1f(u.uRed, this.red); gl.uniform1f(u.uStatic, st); gl.uniform1f(u.uCalm, 1); gl.uniform3f(u.uFocus, f[0], f[1] + 1, f[2]);
      gl.uniformMatrix4fv(u.uLVP, false, LVP); gl.uniform4fv(u.uPL, LP4); gl.uniform3fv(u.uPC, LC); gl.uniform1f(u.uGhost, 0); gl.uniform1f(u.uGrow, 0); gl.uniform4fv(u.uAsh, Z4); { const t = this.th; gl.uniform3fv(u.uAL, t.aL); gl.uniform3fv(u.uAH, t.aH); gl.uniform3fv(u.uSun, t.sun); gl.uniform3fv(u.uFog, t.fog); gl.uniform1f(u.uLava, t.lava ? 1 : 0); gl.uniform1f(u.uWater, t.water ? 1 : 0); if (HD) { gl.uniform1f(u.uThm, THEMES.indexOf(t)); gl.uniform3fv(u.uInl, t.inlay); ['uNo', 'uFloorN', 'uStoneN', 'uGrd', 'uGrdN'].forEach((n, i) => gl.uniform1i(u[n], 7 + i)); } } gl.uniform4fv(u.uTint, Z4); gl.uniform1f(u.uHero, 0); gl.uniform1f(u.uFaceI, -1);
      ['uSh', 'uAtlas', 'uTrunk', 'uFloorL', 'uFloorD', 'uStone'].forEach((n, i) => gl.uniform1i(u[n], i));
    };
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, null);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFB); gl.viewport(0, 0, this.shSize, this.shSize); gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 2);
    geo(P.skinD, P.statD, true); gl.disable(gl.POLYGON_OFFSET_FILL);

    bind(0, this.shTex); const X = this.texs; bind(1, X.atlas); bind(2, X.trunk); bind(3, X.floorL); if (HD) { bind(4, X.floorD[0]); bind(5, X.stone[0]); bind(7, X.no); bind(8, X.floorD[1]); bind(9, X.stone[1]); bind(10, X.grd[0]); bind(11, X.grd[1]); } else { bind(4, X.floorD); bind(5, X.stone); } bind(6, X.ht);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb); gl.viewport(0, 0, this.w, this.h); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.clear(gl.DEPTH_BUFFER_BIT | gl.COLOR_BUFFER_BIT);
    geo(P.skin, P.stat, false);
    let u = P.sky.u; gl.useProgram(P.sky.p); if (HD) gl.uniform1i(u.uNo, 7); gl.depthMask(false); const th = Math.tan(S.fov / 2);
    gl.uniform3fv(u.uR, R); gl.uniform3fv(u.uU, U); gl.uniform3fv(u.uF, F); gl.uniform2f(u.uT, th * as, th); gl.uniform1f(u.uTime, S.time); gl.uniform1f(u.uRed, this.red); gl.uniform3fv(u.uMoon, md); { const t = this.th; for (const [k, v] of [['uSA', t.sA], ['uSB', t.sB], ['uSE', t.sE], ['uHalo', t.halo], ['uMC', t.moon], ['uCl', t.cl], ['uRa', t.rA], ['uRb', t.rB], ['uFog', t.fog]]) gl.uniform3fv(u[k], v); }
    gl.bindVertexArray(this.quadVAO); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.depthMask(true); if (HD) { gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE); }
    if (S.parts) { u = P.part.u; gl.useProgram(P.part.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1i(u.uHt, 6); gl.uniform3fv(u.uR, R); gl.uniform3fv(u.uU, U); gl.bindVertexArray(this.partVAO); gl.bindBuffer(gl.ARRAY_BUFFER, this.partBuf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.partData.subarray(0, S.parts * 12)); gl.depthMask(false); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, S.parts); }
    // Effekte (gedithert, ohne Mischung – bleibt sauberes Pixelbild)
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); gl.depthMask(false); u = P.fx.u; gl.useProgram(P.fx.p); gl.uniformMatrix4fv(u.uVP, false, VP); gl.uniform1f(u.uTime, S.time); gl.uniform1i(u.uHt, 6);
    for (const e of S.fx) { gl.uniformMatrix4fv(u.uModel, false, e.m); gl.uniform4fv(u.uCol, e.c); gl.uniform4fv(u.uPar, e.p || Z4); gl.uniform1f(u.uMode, e.mode); const flat = Math.abs(e.m[5]) < .01 && e.mode !== 5 && e.mode !== 4 && e.mode !== 8; gl.uniform1f(u.uGnd, flat ? 1 : 0); gl.uniform1f(u.uOff, flat ? 0 : this.gy(e.m[12], e.m[14])); if (e.cyl) { gl.uniform1f(u.uGnd, 1); gl.bindVertexArray(this.fxCyl.vao); gl.drawArrays(gl.TRIANGLES, 0, this.fxCyl.n); } else if (flat) { gl.bindVertexArray(this.fxGrid.vao); gl.drawArrays(gl.TRIANGLES, 0, this.fxGrid.n); } else { gl.bindVertexArray(this.fxQuad.vao); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); } }
    if (S.trail && S.trail.n > 3) { gl.bindVertexArray(this.trail.vao); gl.bindBuffer(gl.ARRAY_BUFFER, this.trail.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, S.trail.d.subarray(0, S.trail.n * 7)); gl.uniformMatrix4fv(u.uModel, false, I); gl.uniform1f(u.uGnd, 0); gl.uniform1f(u.uOff, S.focus[1]); { const q = this.trailC || [.78, .05, .16]; gl.uniform4f(u.uCol, q[0], q[1], q[2], 1); } gl.uniform1f(u.uMode, 0); gl.drawArrays(gl.TRIANGLE_STRIP, 0, S.trail.n); }
    if (HD) { gl.disable(gl.BLEND); this.finish(S, bind); return; }
    // Nachbearbeitung
    gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.quadVAO); u = P.blur.u; gl.useProgram(P.blur.p); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uN, 1); gl.viewport(0, 0, this.bw, this.bh);
    const pass = (dst, a, x, y, first) => { gl.bindFramebuffer(gl.FRAMEBUFFER, dst.fb); bind(0, a); gl.uniform2f(u.uD, x, y); gl.uniform1f(u.uFirst, first); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    bind(1, this.nT); pass(this.bl[0], this.cT, 1 / this.w, 1 / this.h, 1); bind(1, null); pass(this.bl[1], this.bl[0].t, 1 / this.bw, 0, 0); pass(this.bl[0], this.bl[1].t, 0, 1 / this.bh, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); u = P.post.u; gl.useProgram(P.post.p); bind(0, this.cT); bind(1, this.nT); bind(2, this.zT); bind(3, this.bl[0].t);
    gl.uniform1i(u.uA, 0); gl.uniform1i(u.uN, 1); gl.uniform1i(u.uZ, 2); gl.uniform1i(u.uB, 3); gl.uniform2f(u.uS, this.w, this.h); gl.uniform1f(u.uHurt, S.hurt || 0); gl.uniform1f(u.uFlash, S.flash || 0); gl.uniform1f(u.uGray, S.gray || 0); gl.uniform1f(u.uCalm, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    bind(2, null); bind(0, null); gl.bindVertexArray(null);
  }
  finish(S, bind) { // klarer Stil: Tiefenschatten, zwei Glühstufen, Farbabstimmung, Kantenglättung
    const gl = this.gl, P = this.P, H = this.hd; gl.disable(gl.DEPTH_TEST); gl.bindVertexArray(this.quadVAO); let u; const use = p => { gl.useProgram(p.p); u = p.u; }, go = d => { gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.fb : null); gl.viewport(0, 0, d ? d.w : this.w, d ? d.h : this.h); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); };
    use(P.ao); bind(0, this.zT); gl.uniform1i(u.uZ, 0); gl.uniform2f(u.uS, H.o[0].w, H.o[0].h); gl.uniform1f(u.uP, .5 / Math.tan(S.fov / 2)); go(H.o[0]);
    use(P.bright); bind(0, this.cT); bind(1, this.nT); gl.uniform1i(u.uA, 0); gl.uniform1i(u.uN, 1); gl.uniform2f(u.uD, 1 / this.w, 1 / this.h); go(H.a[0]); bind(1, null);
    use(P.blur); gl.uniform1i(u.uA, 0); const B = (s, d, x, y) => { bind(0, s.t); gl.uniform2f(u.uD, x, y); go(d); }; { const [p, q] = H.o; B(p, q, .75 / p.w, 0); B(q, p, 0, .75 / p.h); } { const [p, q] = H.a; B(p, q, 1 / p.w, 0); B(q, p, 0, 1 / p.h); const [r, t] = H.b; B(p, r, 1 / p.w, 0); B(r, t, 1.2 / r.w, 0); B(t, r, 0, 1.2 / r.h); }
    use(P.post); [this.cT, this.nT, this.zT, H.a[0].t, H.b[0].t, H.o[0].t].forEach((t, i) => bind(i, t)); ['uA', 'uN', 'uZ', 'uB', 'uB2', 'uO'].forEach((n, i) => gl.uniform1i(u[n], i)); gl.uniform2f(u.uS, this.w, this.h); gl.uniform1f(u.uHurt, S.hurt || 0); gl.uniform1f(u.uFlash, S.flash || 0); gl.uniform1f(u.uGray, S.gray || 0); gl.uniform1f(u.uCalm, 1); go(H.c); for (let i = 1; i < 6; i++) bind(i, null);
    use(P.fxaa); bind(0, H.c.t); gl.uniform1i(u.uA, 0); gl.uniform2f(u.uS, this.w, this.h); go(null); bind(0, null); gl.bindVertexArray(null);
  }
  project(x, y, z) { y += this.gy(x, z); const m = this.VP, w = m[3] * x + m[7] * y + m[11] * z + m[15]; if (w < .2) return null; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w * .5 + .5) * this.w, (.5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / w * .5) * this.h, w]; }
}
