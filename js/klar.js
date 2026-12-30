/* Der klare Stil: feine Oberflächen, weiches Licht, dichte Modelle. Ersetzt Shader, Texturen und Bausteine des Pixel-Stils. */
'use strict';
const KLAR = (() => {
  const COMMON = GLSL_COMMON + `
float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
float stp(float e,float x){float w=fwidth(x)+fwidth(e)+1e-5;return clamp((x-e)/w+.5,0.,1.);}
`;
  const main = `#version 300 es
precision highp float; precision highp sampler2DShadow;
in vec3 vW,vN,vR,vRN; in vec4 vC; in float vM;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
uniform vec3 uCam,uMoon,uFocus,uAL,uAH,uSun,uFog,uInl; uniform float uGrow,uLava,uWater,uCalm,uThm; uniform vec4 uAsh; uniform float uTime,uDis,uHero,uGhost,uRed,uStatic; uniform vec4 uTint;
uniform mat4 uLVP; uniform vec4 uPL[8]; uniform vec3 uPC[8]; uniform vec4 uFaceBox; uniform float uFaceI;
uniform sampler2DShadow uSh; uniform sampler2D uAtlas,uTrunk,uFloorL,uFloorD,uStone,uNo,uFloorN,uStoneN,uGrd,uGrdN;
${COMMON}
float shadow(vec3 N,float g){
 vec4 q=uLVP*vec4(vW+N*.05,1.);vec3 s=q.xyz*.5+.5;
 if(s.x<.01||s.y<.01||s.x>.99||s.y>.99||s.z>1.)return 1.;
 float a=g*6.2832,r=0.;for(int i=0;i<7;i++){float f=sqrt((float(i)+.5)/7.)*2.1/2048.;vec2 o=vec2(cos(a),sin(a))*f;r+=texture(uSh,vec3(s.xy+o,s.z-.0011));a+=2.39996;}
 r/=7.;vec2 e=smoothstep(vec2(.5),vec2(.43),abs(s.xy-.5));return mix(1.,r,e.x*e.y);
}
vec3 bump(vec3 N,float h,float k){vec3 dx=dFdx(vW),dy=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(dy,N),r2=cross(N,dx);float d=dot(dx,r1);return normalize(abs(d)*N-k*sign(d)*(hx*r1+hy*r2)+N*1e-9);}
vec3 nmap(vec3 N,vec2 q,vec2 t){vec3 a=dFdx(vW),b=dFdy(vW);vec2 c=dFdx(q),d=dFdy(q);vec3 p2=cross(b,N),p1=cross(N,a);vec3 T=p2*c.x+p1*d.x,B=p2*c.y+p1*d.y;float m=inversesqrt(max(dot(T,T),dot(B,B))+1e-12);return normalize(N+T*m*t.x+B*m*t.y);}
vec4 no3(vec3 p,vec3 n){vec3 a=max(abs(n)-.25,0.);a*=a;a/=a.x+a.y+a.z+1e-5;return texture(uNo,p.zy)*a.x+texture(uNo,p.xz)*a.y+texture(uNo,p.xy)*a.z;}
float band(float r,float c,float h,float w){return 1.-smoothstep(h-w,h+w,abs(r-c));}
void main(){
 float g=ign();
 vec3 V=uCam-vW;float dist=length(V);V/=dist;
 vec3 N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 N0=N;
 vec3 al=vC.rgb;float ao=vC.a,em=0.,ro=.72,sp=.18,nol=0.,sss=0.,fz=0.;vec3 trn=vec3(0.);
 float ash=0.;if(uAsh.y>0.){float q=(vW.y-uAsh.x)/uAsh.y+(noise(vR.xy*30.+vR.z*21.)-.5)*1.7;if(q>0.)discard;ash=smoothstep(-1.9,-.25,q);al=mix(al,vec3(.17,.13,.16)*(.7+.6*noise(vR.xz*70.+vR.y*50.)),ash);if(q>-.16){al=mix(vec3(1.,.42,.3),vec3(1.,.8,.5),smoothstep(-.12,0.,q));em=1.;}}
 if(uDis>0.){float h=noise(vR.xy*34.+vR.z*27.)*.7+noise(vR.zy*80.)*.3;h=clamp((h-.18)*1.55,0.,1.);if(h<uDis)discard;if(h<uDis+.1){al=mix(vec3(1.,.55,.4),vec3(.9,.08,.16),(h-uDis)*10.);em=1.;}}
 if(uGhost>0.&&g<uGhost)discard; bool ho=uTint.a>1.5; if(ho&&fract(vW.y*7.-uTime*.7)<.2)discard;
 if(uStatic>.5&&abs(vM-3.)>.5){
  vec3 d=uFocus-uCam;float t=clamp(dot(vW-uCam,d)/dot(d,d),0.,.86);float r=length(vW-uCam-d*t);
  float hi=smoothstep(.9,2.4,vW.y-uFocus.y)*step(3.6,uCam.y-uFocus.y),R=mix(1.7,2.6+7.5*(1.-t),hi);if(t<.86&&r<R&&g>r-R+1.)discard;
  if(dist<4.2&&g>(dist-2.2)*.5)discard;
 }
 if(uGrow>0.&&vR.z>uGrow)discard;
 int m=int(floor(vM+.5));
 vec4 nz=no3(vR*1.7,vRN);
 bool skin=uHero>.5&&(m<=1)&&al.r>.6&&al.b>al.g*.6&&al.g<al.r*.86&&al.b<.62,hair=uHero>.5&&m==0&&al.b<al.g*.6&&al.r>.3;
 if(uHero>.5&&m==0&&vR.y>.99&&vR.y<1.062&&abs(vR.x)<.19){m=1;skin=false;hair=false;}
 if(uHero>.5&&m==1){
  float y=vR.y;
  if(y<1.062&&y>.672){
   vec2 q=abs(vRN.x)>.72?vec2(vR.z*sign(vRN.x),y):vec2(vR.x*sign(vRN.z+.001),y);
   if(y>1.005){al=texture(uAtlas,vec2(fract(q.x*2.6+.5)*.5,(33.+(1.062-y)/.057*8.)/64.)).rgb;N=bump(N,sin(q.x*900.)*.5,.0006);}
   else {al=texture(uTrunk,vec2(q.x,-q.y)/.36).rgb;ao=mix(ao,1.,.35);float w=texture(uNo,vec2(q.x*2.2,q.y*.9)).r;N=bump(N,w+.25*texture(uNo,q*5.).r,.028);al*=.8+.36*w;al*=.97+.03*sin(q.x*1600.)*sin(q.y*1600.);al*=1.-.42*smoothstep(.703,.692,y);float s=smoothstep(.0035,.001,abs(y-.712));al*=1.-.3*s*step(.4,fract(q.x*70.));}
   ro=.82;sp=.1;skin=false;
  }
 }
 if(skin){
  ao=mix(ao,1.,.30);
  vec4 f=no3(vR*6.5,vRN),h=no3(vR*21.,vRN);
  N=bump(N,h.b*.5+f.r*.6,.0030);
  al=mix(al,al*vec3(1.06,.80,.76),smoothstep(.45,.75,nz.r)*.4);al*=.94+.12*f.r;
  al*=mix(vec3(.50,.27,.25),vec3(1.),smoothstep(.2,.95,ao));al*=vec3(.90,.84,.82);sss=1.;ro=.44;sp=.30;
 }
 if(hair){float a=atan(vR.x,vR.z+.02),s=texture(uNo,vec2(a*1.1+vR.x*3.,vR.y*.10+vR.z*.12)).r*.5+texture(uNo,vec2(a*3.1+vR.x*7.,vR.y*.16+vR.z*.2)).r*.5;s=smoothstep(.25,.75,s);N=bump(N,s,.0032);al*=.50+.80*s;ro=.42;sp=.26;al*=mix(vec3(.5,.36,.3),vec3(1.),smoothstep(.3,.95,ao));}
 if(m==-1&&vRN.z>.1&&uFaceI>=0.){
  vec2 f=(vR.xy-uFaceBox.xy)/uFaceBox.zw*.5+.5;
  if(f.x>0.&&f.x<1.&&f.y>0.&&f.y<1.){vec4 t=texture(uAtlas,vec2((f.x+uFaceI)*.25,(1.-f.y)*.5));t*=smoothstep(.1,.3,vRN.z);
   al=al*(1.-t.a)+t.rgb;if(uHero<.5){em=.95*smoothstep(.72,.92,t.g)*smoothstep(.8,.95,t.r);}}
 }
 if(uFaceI>.5)al*=1.35;
 if(uStatic<.5&&uHero<.5&&m==0){ // Kleidung und Haut der Gegner
  float w=no3(vR*vec3(2.6,1.5,2.6),vRN).r,f=no3(vR*9.,vRN).b;N=bump(N,w+f*.07,.026);al*=.80+.32*w+.12*f;ro=.88;sp=.06;
 }
 if(m==-1&&uHero<.5){vec4 f=no3(vR*5.,vRN);al*=.88+.22*f.r;N=bump(N,f.r+f.b*.3,.006);sss=.6;ro=.5;sp=.25;}
 if(m==3){ // Boden
  vec2 P=vW.xz;vec4 L=texture(uFloorL,P/104.+.5);vec3 Lc=L.rgb;float in1=0.;
  float st=smoothstep(.42,.86,L.a+(texture(uNo,P*.31).r-.5)*.22)*(1.-uLava);
  if(uThm<.5&&dot(P,P)<43.){ // Mandala im Haupthof, gestochen scharf
   float r=length(P),w=max(fwidth(r),.006),an=atan(P.x,P.y);vec3 dk=vec3(.21,.18,.25);
   Lc=mix(Lc,Lc*vec3(.80,.76,.9),1.-smoothstep(5.4-w,5.4+w,r));
   float q=fract(an/6.283185*6.)-.5,k=(abs(q)-pow(max(sin(clamp(r/4.9,0.,1.)*3.14159),0.),.8)*.27)*r*1.047,wk=max(fwidth(k),.006);if(wk>.2)wk=.02;
   float pt=(1.-smoothstep(-wk,wk,k))*step(r,4.9);Lc=mix(Lc,uInl*(.60+.12*sin(r*9.)),pt);in1=pt;
   float ln=band(k,-.03,.032,wk)*step(r,4.86);float md=(1.-smoothstep(.02,.02+wk,abs(q)*r*1.047))*pt;
   float vn=pt*(1.-smoothstep(.012,.012+wk,abs(fract((abs(q)*r*1.047+r*.55)*2.4)-.5)*.42-.0))*smoothstep(.0,-.12,k);
   Lc=mix(Lc,uInl*.42,vn*.65);
   float gd=max(max(ln,md),max(band(r,5.9,.05,w),band(r,5.55,.03,w)));Lc=mix(Lc,dk,max(band(r,5.72,.13,w),band(r,6.2,.07,w)));
   float tk=band(r,5.72,.07,w)*(1.-smoothstep(.12,.16,abs(fract(an/6.283185*36.)-.5)));Lc=mix(Lc,uInl*1.1,tk);
   Lc=mix(Lc,vec3(.62,.40,.24),gd);in1=max(in1,gd);Lc=mix(Lc,vec3(.13,.08,.13),1.-smoothstep(.55-w,.55+w,r));Lc=mix(Lc,vec3(.62,.40,.24),band(r,.55,.03,w));
  }
  if(uThm>3.5&&abs(P.x)<2.2&&P.y>-44.&&P.y<37.&&vW.y<1.6){ // Teppich im Tempel
   float x=abs(P.x),w=max(fwidth(P.x),.005);float t=1.-smoothstep(1.9-w,1.9+w,x);vec2 c=vec2(P.x,P.y/1.6),i=floor(vec2(P.x>0.?1.:0.,c.y)),f=vec2(x/1.55,fract(c.y));
   vec3 k=mix(uInl*.62,uInl,mod(i.x+i.y,2.));vec2 u=vec2((x-.775)/.775,(f.y-.5)*2.);float rr=length(u),a=atan(u.x,u.y),fl=.34+.36*abs(cos(a*3.));float wr=max(fwidth(rr),.01);
   k=mix(k,k*1.55+vec3(.05,.05,.08),1.-smoothstep(fl-wr,fl+wr,rr));k=mix(k,vec3(.66,.55,.26),band(rr,fl,.02,wr));k=mix(k,vec3(.66,.55,.26),1.-smoothstep(.09,.09+wr,rr));
   k=mix(k,vec3(.56,.46,.2)*(.8+.4*step(.5,fract(P.y*2.5))),smoothstep(1.55-w,1.55+w,x));Lc=mix(Lc,k,t*.92);in1=t;}
  vec4 D=texture(uFloorD,P/8.);vec3 Dn=texture(uFloorN,P/8.).xyz*2.-1.;
  vec4 G=texture(uGrd,P/6.),G2=texture(uGrd,P.yx/9.7+.37);G=mix(G,G2,smoothstep(.4,.6,texture(uNo,P*.09).r));vec3 Gn=texture(uGrdN,P/6.).xyz*2.-1.;
  float hs=D.a,hg=G.a;st=smoothstep(.35,.65,st+(hs-hg)*.35*(1.-abs(st*2.-1.)));
  vec3 as=D.rgb*Lc*2.,ag=G.rgb*L.rgb*2.1;al=mix(ag,as,st);if(uThm>1.5&&uThm<2.5)al*=1.25;
  vec2 nn=mix(Gn.xy*1.15,Dn.xy*1.25,st);float big=texture(uNo,P*.05).r;al*=.82+.36*big;
  N=normalize(N+vec3(nn.x,0.,nn.y));ao=mix(.55+.45*hg,.42+.58*smoothstep(.1,.6,hs),st);
  ro=mix(.88,.5+.3*(1.-hs),st);sp=mix(.08,.34,st);if(in1>.02){ro=mix(ro,.34,in1);sp=mix(sp,.55,in1);}
  float wet=smoothstep(.56,.72,texture(uNo,P*.11+.3).r)*smoothstep(.75,.35,hs)*st*(uThm<.5||uThm>3.5?1.:0.);ro=mix(ro,.12,wet);sp=mix(sp,.8,wet);al*=1.-.4*wet;N=normalize(mix(N,N0,wet*.8));
  if(uThm>.5&&uThm<1.5){float gl=step(.985,texture(uNo,P*2.7).b)*pow(max(dot(N,normalize(uMoon+V)),0.),6.)*(1.-st);al+=gl*.7;sss=.35*(1.-st);}
  if(uWater>.5&&vW.y<-.25){ // Wasser
   vec2 f1=vec2(uTime*.035,uTime*.021);float a=texture(uNo,P*.09+f1).r,b=texture(uNo,P*.17-f1*1.3).r,c=texture(uNo,P*.41+f1.yx*2.).r;float h=a*.5+b*.33+c*.17;
   N=bump(vec3(0.,1.,0.),h,.55);float fr=pow(1.-max(dot(N,V),0.),4.);al=mix(L.rgb*.5+vec3(0.,.03,.04),vec3(.16,.42,.42),smoothstep(.42,.72,h)*.55);al+=vec3(.30,.55,.52)*fr*.6;float ca=pow(1.-abs(a-b)*3.2,10.);al+=vec3(.12,.34,.30)*clamp(ca,0.,1.)*.5;ro=.1;sp=1.;ao=1.;st=0.;}
  if(uLava>.5){float lv=smoothstep(.38,.60,L.a);if(lv>.001){ // Lava mit Kruste
    vec2 q=P*.06,w1=vec2(texture(uNo,q+uTime*.006).r,texture(uNo,q.yx-uTime*.005).r)-.5;float a=texture(uNo,P*.075+w1*.22+vec2(uTime*.008,0.)).g,b=texture(uNo,P*.21+w1*.3-vec2(0.,uTime*.012)).r;
    float edge=1.-smoothstep(.0,.35,vW.y+1.7);float h=clamp(a*.95+(b-.5)*.9+.02*sin(uTime*1.3+P.x*.3),0.,1.);h=mix(h*.55+.42,h,edge);
    vec3 lc=mix(vec3(.05,.022,.026),vec3(.62,.09,.03),smoothstep(.3,.52,h));lc=mix(lc,vec3(1.,.40,.07),smoothstep(.5,.72,h));lc=mix(lc,vec3(1.,.86,.42),smoothstep(.74,.95,h));
    al=mix(al,lc,lv);em=lv*smoothstep(.34,.56,h)*.95;N=normalize(mix(N,bump(N0,-h,.25),lv));ro=mix(ro,.45,lv);}}
  nol=1.;
 }
 if(m==4){ // Stein
  vec3 a=abs(vRN);vec2 q=a.y>.7?vR.xz:(a.x>a.z?vR.zy:vR.xy);vec4 t=texture(uStone,q/2.2);vec3 n=texture(uStoneN,q/2.2).xyz*2.-1.;
  al*=t.rgb*1.95;N=nmap(N,q,n.xy*1.2);ao*=.5+.5*smoothstep(.15,.6,t.a);float mo=smoothstep(.50,.86,nz.r+N0.y*.12+(nz.b-.5)*.34)*smoothstep(-.1,.8,N0.y)*.8;vec3 mc=uThm>.5&&uThm<1.5?vec3(.80,.85,.95):uThm>2.5&&uThm<3.5?vec3(.16,.13,.15):vec3(.17,.23,.14);al=mix(al,mc*(.6+.7*nz.b),mo*.72);ro=mix(.62,.9,mo);sp=mix(.26,.06,mo);
 }
 if(m==9){ // Holz
  vec3 a=abs(vRN);float u=a.x>a.z?vR.z:vR.x;vec2 q=vec2(u*1.9,vR.y*.24);float w=texture(uNo,q+vR.z*.13).g*.6+texture(uNo,q*vec2(3.1,2.2)).r*.4;al*=.45+1.05*w;N=bump(N,w,.05);ro=.78;sp=.14;}
 if(m==5&&dot(al,vec3(.3,.59,.11))>.13){ // Metall und Lack
  float f=no3(vR*vec3(3.,14.,3.),vRN).b,w=no3(vR*2.3,vRN).r;al*=.70+.42*w+.16*f;N=bump(N,f*.4+w,.006);ro=.24+.2*(1.-w);sp=1.1;}
 else if(m==5){ // schwarzer Chenille-Draht mit Glitzer
  float r=fract(vR.z*62.),f=texture(uNo,vR.xz*vec2(9.,5.)).b;al*=.42+.95*smoothstep(0.,.5,r)*smoothstep(1.,.5,r)*(.6+.8*f);N=bump(N,abs(r-.5)+f*.5,-.0032);
  vec3 q=vR*120.,c=floor(q);float tw=hash(c);if(tw>.955){float d=length(fract(q)-.5);float s=pow(.5+.5*sin(uTime*2.+tw*900.+dot(V,vec3(9.,5.,7.))*6.),6.)*smoothstep(.45,.05,d);al+=vec3(.9,.95,1.1)*s;em=.5*s;}
  sp=.5;ro=.42;fz=1.;
 }
 if(m==6){ // bordeauxroter Chenille-Draht: Flausch
  vec4 f=no3(vR*13.,vRN);al*=.62+.62*f.b+.2*nz.r;N=bump(N,f.b,.012);sp=.2;ro=.7;fz=1.;
 }
 if(m==7){em=1.;al=mix(al,vec3(dot(al,vec3(.3,.5,.2))),.10);al*=.62+.44*pow(max(dot(N,V),0.),1.2);}
 if(m==8||m==11){al*=.72+.5*nz.r;ro=.55;sp=.16;trn=al*vec3(1.05,1.,.7);if(m==8)N=normalize(mix(N,vec3(0.,1.,0.),.35));}
 if(m==10){ // Obsidian
  N=normalize(cross(dFdx(vW),dFdy(vW)));if(dot(N,V)<0.)N=-N;N=bump(N,no3(vR*.9,vRN).r,.10);ro=.13;sp=1.;al*=.55+.5*nz.r;float cr=smoothstep(.72,.84,no3(vR*.55,vRN).g)*smoothstep(3.2,.0,vR.y);al=mix(al,vec3(1.,.36,.08),cr);em=cr*.85;}
 if(uStatic>.5&&m==0){float f=no3(vR*3.,vRN).r;al*=.76+.42*f;N=bump(N,f,.03);if(al.r>.7&&al.b>.75){sss=.3;al*=1.02;}}
 float sh=shadow(N0,g),nl=dot(N,uMoon),l;
 l=clamp(nl,0.,1.);if(sss>0.)l=mix(l,clamp((nl+.32)/1.32,0.,1.),sss);if(m==8||m==11)l=.25+.55*clamp(nl*.6+.4,0.,1.);
 vec3 ls=vec3(l*sh);if(sss>0.5&&uHero>.5)ls+=vec3(.16,.03,.015)*smoothstep(-.35,.1,nl)*smoothstep(.5,.0,nl)*sh;
 vec3 amb=mix(uAL,uAH,N.y*.5+.5);
 vec3 mc=mix(uSun,vec3(1.25,.5,.5),uRed);amb=mix(amb,amb*vec3(1.25,.75,.8),uRed);
 vec3 li=amb*ao+mc*ls*(.55+.45*ao)*1.12;
 if(m==8||m==11)li+=mc*.4*pow(max(dot(-V,uMoon),0.),2.)*sh;
 float a2=ro*ro;a2*=a2;float nv=max(dot(N,V),.02);vec3 H=normalize(uMoon+V);float nh=max(dot(N,H),0.),dn=nh*nh*(a2-1.)+1.;float ggx=a2/(3.14159*dn*dn);float fr=.04+.96*pow(1.-max(dot(V,H),0.),5.);
 vec3 spc=mc*min(ggx,14.)*sp*.22*(.35+fr*2.)*clamp(nl*3.,0.,1.)*sh;
 for(int i=0;i<8;i++){float R=uPL[i].w;if(R<=0.)continue;vec3 d=uPL[i].xyz-vW;float q=length(d);d/=q;
  float a=clamp(1.-q/R,0.,1.);a*=a;float k=a*(.25+.75*max(dot(N,d),0.));li+=uPC[i]*k;vec3 h=normalize(d+V);spc+=uPC[i]*a*pow(max(dot(N,h),0.),mix(90.,12.,ro))*sp*(1.3-ro);}
 vec3 c=al*li+spc;
 float re=pow(1.-nv,3.);vec3 env=mix(amb,mc*.7,clamp(reflect(-V,N).y,0.,1.)*.5);c+=env*re*sp*(1.1-ro)*.9*ao;
 if(m!=3&&m!=8&&m!=11){float rim=re*(.35+.65*max(N.y,0.));c+=(al*.55+.10)*rim*vec3(.75,.72,1.)*(fz>.5?1.7:.8)*(.4+.6*ao);}
 c=mix(c,al*(em>.9?1.12:1.),clamp(em,0.,1.));
 if(ho){float L=dot(vC.rgb,vec3(.4,.45,.15)),r=pow(1.-max(dot(N,V),0.),1.7),w=smoothstep(.42,.5,abs(fract(vW.y*.4-uTime*.3)-.5));c=uTint.rgb*(.1+.95*L+1.3*r+w*.8)*(.9+.1*sin(uTime*21.))+vec3(.35)*r*L;em=1.;}else c=mix(c,uTint.rgb,uTint.a);
 vec3 fc=mix(uFog,vec3(.26,.05,.08),uRed);
 float fg=1.-exp(-max(dist-9.,0.)*.0155);fg+=.22*smoothstep(1.2,0.,vW.y)*smoothstep(18.,44.,dist);
 float fig=uStatic>.5?0.:1.;
 if(uCalm>.5){
  if(fig<.5){float q=dot(c,vec3(.3,.55,.15));c=mix(c,vec3(q),.27*(1.-em*.7));c=mix(c,c*vec3(.80,.79,.86),.42*(1.-em));fg=1.-exp(-max(dist-8.,0.)*.030);}
  else{c*=1.10;c+=vec3(1.,.86,.72)*pow(1.-nv,2.8)*.24;fg*=.45;c=mix(c,1.-exp(-c*1.35),smoothstep(.55,1.1,max(c.r,max(c.g,c.b)))*(1.-em));}
  c=mix(c,fc*1.25+vec3(.02,.015,.035),clamp(fg,0.,.93)*(1.-em*.5));}
 else c=mix(c,fc,clamp(fg,0.,.93)*(1.-em*.6));
 oC=vec4(c,1.);oN=vec4(N0*.5+.5,em>.5?1.:(nol>.5?.25:(uCalm>.5&&fig>.5?.6:.5)));
}`;
  const sky = `#version 300 es
precision highp float; in vec2 vU; layout(location=0) out vec4 oC; layout(location=1) out vec4 oN;
uniform vec3 uR,uU,uF; uniform vec2 uT; uniform float uTime,uRed; uniform vec3 uMoon,uSA,uSB,uSE,uHalo,uMC,uCl,uRa,uRb,uFog; uniform sampler2D uNo;
${COMMON}
float ridge(float a,float s){return noise(vec2(a*s,3.))*.6+noise(vec2(a*s*2.7,9.))*.28+noise(vec2(a*s*8.,5.))*.12;}
float fb(vec2 p){return texture(uNo,p).r*.62+texture(uNo,p*2.7+.31).r*.38;}
void main(){
 vec2 p=vU*2.-1.;vec3 d=normalize(uF+uR*p.x*uT.x+uU*p.y*uT.y);
 float az=atan(d.x,d.z),h=d.y;
 vec3 a=mix(uSA,vec3(.42,.06,.09),uRed),b=mix(uSB,vec3(.2,.03,.07),uRed),e=uSE;
 vec3 c=mix(a,b,smoothstep(0.,.26,h));c=mix(c,e,smoothstep(.22,.75,h));
 vec2 q0=vec2(az*62.,d.y*66.),sc=floor(q0);float st=hash2(sc);if(st>.93&&d.y>.1){vec2 o=vec2(hash2(sc+7.),hash2(sc+13.))*.6+.2;float r=length(fract(q0)-o),s=(st-.93)*14.;c+=vec3(.8,.76,.92)*smoothstep(.09+.09*s,0.,r)*(.35+.65*s)*(.65+.35*sin(uTime*1.7+st*4000.))*smoothstep(.1,.3,d.y);}
 vec3 M=normalize(vec3(uMoon.x,.27,uMoon.z));float md=acos(clamp(dot(d,M),-1.,1.));
 vec3 hl=mix(uHalo,vec3(.6,.05,.05),uRed);c+=hl*exp(-md*4.2)*.9+hl*exp(-md*13.)*.6;
 float R=.195,w=fwidth(md)*1.2,disc=1.-smoothstep(R-w,R+w*.3,md);
 if(disc>0.){vec3 mx=normalize(cross(vec3(0,1,0),M)),my=cross(M,mx);vec2 q=vec2(dot(d,mx),dot(d,my))/R;float z=sqrt(max(0.,1.-dot(q,q)));vec2 s=q/(.55+.45*z);
  float sea=smoothstep(.45,.63,fb(s*.17+.21)),fn=texture(uNo,s*.55).r,cr=texture(uNo,s*.28+.6).a;float t=(.60+.42*pow(z,.55))-sea*.24+(fn-.5)*.26;t-=smoothstep(.16,.05,cr)*.16;t+=smoothstep(.17,.21,cr)*smoothstep(.27,.21,cr)*.13;t*=.74;
  c=mix(c,mix(uMC,vec3(.93,.16,.15),uRed)*t,disc);}
 vec2 cp=vec2(az*.55+uTime*.0016,d.y*2.1);float cl=fb(cp+vec2(fb(cp*1.7+uTime*.001)*.16,0.));
 cl=smoothstep(.47,.74,cl)*smoothstep(.02,.12,d.y)*smoothstep(.62,.2,d.y);float ld=fb(cp+vec2(.012,.03));
 c=mix(c,mix(uCl,vec3(.3,.05,.09),uRed)*(.75+.9*clamp(.62-ld,0.,.5)*2.)+hl*exp(-md*3.2)*.45,cl*.8);
 float px=fwidth(d.y)*1.2;
 float r1=ridge(az+4.,3.)*.2+texture(uNo,vec2(az*.9,.2)).r*.018,r2=ridge(az+9.,5.)*.13-.01+texture(uNo,vec2(az*3.1,.7)).b*.012;
 vec3 ra=mix(uRa,vec3(.27,.045,.08),uRed),rb=mix(uRb,vec3(.2,.035,.07),uRed),fc=mix(uFog,vec3(.26,.05,.08),uRed);
 c=mix(c,mix(mix(ra,fc,.45),ra,smoothstep(0.,.16,d.y))*(.9+.2*texture(uNo,vec2(az*1.3,d.y*3.)).r),1.-smoothstep(r1-px,r1+px,d.y));
 c=mix(c,mix(mix(rb,fc,.5),rb,smoothstep(0.,.1,d.y))*(.9+.2*texture(uNo,vec2(az*2.3,d.y*5.)).r),1.-smoothstep(r2-px,r2+px,d.y));
 c=mix(c,fc,smoothstep(.05,.0,d.y));
 oC=vec4(c,1.);oN=vec4(.5,.5,.5,disc>.5?.72:0.);
}`;
  const part = `#version 300 es
precision highp float; in vec4 vC; in vec2 vU; in float vK; layout(location=0) out vec4 oC;
${COMMON}
void main(){float r=length(vU),a=min(abs(vC.a),1.),w=fwidth(r)*1.6+.01,cv;vec3 c=vC.rgb;
 if(vK<.5){cv=1.-smoothstep(1.-w,1.,r);if(vC.a>0.)c*=.72+.34*(vU.y*.5+.5)+.22*(1.-r*r);else c=mix(c,vec3(1.),.45*smoothstep(.75,.0,r));}
 else if(vK<1.5||vK>2.5){float e=.9-.55*max(vU.y,0.);cv=1.-smoothstep(e-w,e,r);c*=.66+.38*(vU.y*.5+.5)+.24*smoothstep(.16,.0,abs(vU.x))+.18*smoothstep(.1,.9,abs(vU.x));}
 else {float n=noise((vU+3.)*2.6+vC.xy*90.)*.62+noise((vU+3.)*6.3+vC.yz*70.)*.38;cv=smoothstep(1.,.25,r+(n-.5)*1.05);c*=.82+.4*n;}
 a*=cv;if(a<.004)discard;oC=vec4(c,a);}`;
  // Effektflächen: gleiche Formeln, aber mit weichen Kanten und echter Durchsicht
  const fx = FS_FX.replace(GLSL_COMMON, COMMON).replace(/(^|[^a-z])step\(/g, '$1stp(')
    .replace('if(r>len||d>w)discard;', 'float cu=(1.-smoothstep(w*.55,w+.004,d))*(1.-smoothstep(len*.82,len,r));if(cu<.004)discard;')
    .replace('c=mix(c,vec3(1.,.75,.55),stp(d,w*.4));a=1.;}', 'c=mix(c,vec3(1.,.82,.6),smoothstep(w*.5,w*.12,d));a=cu;}')
    .replace('if(q>.8)c=mix(c,vec3(1.,.8,.78),.75);}', 'c=mix(c,vec3(1.,.86,.82),.75*smoothstep(.72,.86,q));a=smoothstep(.0,.42,q)*smoothstep(0.,.035,k)*.95;}')
    .replace('a*=uCol.a;if(a<by*.98+.01)discard;oC=vec4(c,1.);}', 'a=clamp(a*uCol.a,0.,1.);if(a<.004)discard;oC=vec4(c,a);}');
  const Q = '#version 300 es\nprecision highp float; in vec2 vU; out vec4 o;\n';
  const bright = Q + `uniform sampler2D uA,uN; uniform vec2 uD;
void main(){vec3 s=vec3(0);for(int y=0;y<2;y++)for(int x=0;x<2;x++){vec2 u=vU+(vec2(x,y)*2.-1.)*uD;vec3 c=texture(uA,u).rgb;float e=texture(uN,u).a;s+=c*(e>.69?(e>.9?1.:.10):smoothstep(.78,1.1,max(c.r,max(c.g,c.b)))*.6);}o=vec4(s*.25,1.);}`;
  const blur = Q + `uniform sampler2D uA; uniform vec2 uD;
void main(){float w[5]=float[5](.227,.194,.121,.054,.016);vec3 s=texture(uA,vU).rgb*w[0];for(int i=1;i<5;i++)s+=(texture(uA,vU+uD*float(i)).rgb+texture(uA,vU-uD*float(i)).rgb)*w[i];o=vec4(s,1.);}`;
  const LIN = 'uniform highp sampler2D uZ;float lin(float z){z=z*2.-1.;return 68./(170.2-z*169.8);}\n';
  const ao = Q + LIN + `uniform vec2 uS;uniform float uP;
float ign(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}
void main(){float d=lin(texture(uZ,vU).r);if(d>60.){o=vec4(1.);return;}float g=ign()*6.2832,s=0.;
 for(int i=0;i<8;i++){float R=i<4?.16:.5,f=R*(.35+.65*fract(float(i)*.37+.2))*uP/d;f=clamp(f,1.5/uS.y,.2);vec2 u=vec2(cos(g),sin(g))*f*vec2(uS.y/uS.x,1.);g+=2.39996;
  float a=lin(texture(uZ,vU+u).r),b=lin(texture(uZ,vU-u).r);float k=(d-.5*(a+b))/R;float w=smoothstep(R*4.,R*1.2,abs(d-a))*smoothstep(R*4.,R*1.2,abs(d-b));s+=clamp(k*1.7-.04,0.,1.)*w;}
 o=vec4(vec3(clamp(1.-s/8.*1.75,0.,1.)),1.);}`;
  const post = Q + LIN + `uniform sampler2D uA,uN,uB,uB2,uO; uniform vec2 uS; uniform float uHurt,uFlash,uGray,uCalm;
void main(){
 vec2 px=1./uS;vec3 c=texture(uA,vU).rgb;vec4 n=texture(uN,vU);float d=lin(texture(uZ,vU).r);
 float occ=texture(uO,vU).r;c*=mix(vec3(1.),mix(vec3(.24,.16,.24),vec3(1.),occ),n.a>.9?0.:1.);
 float ol=0.;for(int i=0;i<4;i++){vec2 o=vec2(i==0?1.:i==1?-1.:0.,i==2?1.:i==3?-1.:0.)*px*1.4;float e=lin(texture(uZ,vU+o).r);float ma=texture(uN,vU+o).a;if(ma>.55&&ma<.65)ol=max(ol,smoothstep(.22+e*.03,.5+e*.06,d-e)*smoothstep(24.,7.,e));}
 c=mix(c,c*.35+vec3(.012,.006,.016),ol*.6);
 vec3 b=texture(uB,vU).rgb,b2=texture(uB2,vU).rgb;c+=b*.42+b2*.62;
 c=c*(1.+c*.12)/(1.+c*c*.10);float mx=max(c.r,max(c.g,c.b));if(mx>.92){float k=.92+.08*(1.-exp(-(mx-.92)*4.));c=mix(c*k/mx,vec3(k),clamp((mx-1.)*.42,0.,.55));}
 c=mix(c,c*c*(3.-2.*c),.24);
 float g=dot(c,vec3(.3,.55,.15));c=mix(vec3(g),c,1.10);c=mix(c,vec3(g)*vec3(1.,.8,.85),uGray);
 vec2 q=vU*2.-1.;float v=dot(q,q);c*=1.-.26*smoothstep(.45,1.95,v);
 c=mix(c,vec3(.5,.0,.05),uHurt*smoothstep(.35,1.7,v));c=mix(c,vec3(1.,.85,.8),uFlash);
 c=clamp(c,0.,1.);o=vec4(c,dot(c,vec3(.3,.59,.11)));}`;
  const fxaa = Q + `uniform sampler2D uA;uniform vec2 uS;
void main(){vec2 p=1./uS;vec4 m=texture(uA,vU);float a=texture(uA,vU+vec2(-1,-1)*p).a,b=texture(uA,vU+vec2(1,-1)*p).a,c=texture(uA,vU+vec2(-1,1)*p).a,d=texture(uA,vU+vec2(1,1)*p).a;
 float lo=min(m.a,min(min(a,b),min(c,d))),hi=max(m.a,max(max(a,b),max(c,d)));vec3 r;
 if(hi-lo<max(.035,hi*.11)){vec3 s=(texture(uA,vU+vec2(1,0)*p).rgb+texture(uA,vU-vec2(1,0)*p).rgb+texture(uA,vU+vec2(0,1)*p).rgb+texture(uA,vU-vec2(0,1)*p).rgb)*.25;r=m.rgb+(m.rgb-s)*.32;}
 else{vec2 D=vec2(-((a+b)-(c+d)),(a+c)-(b+d));float q=max((a+b+c+d)*.03125,.0078);D=clamp(D/(min(abs(D.x),abs(D.y))+q),-8.,8.)*p;
  vec3 A=.5*(texture(uA,vU+D*(1./3.-.5)).rgb+texture(uA,vU+D*(2./3.-.5)).rgb),B=A*.5+.25*(texture(uA,vU-D*.5).rgb+texture(uA,vU+D*.5).rgb);float l=dot(B,vec3(.3,.59,.11));r=l<lo||l>hi?A:B;}
 float g=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));o=vec4(r+(g-.5)/255.,1.);}`;
  const stat = VS_STATIC.replace('vW=w;vN=n;', 'if(aM>10.5&&aM<11.5){float k=.035*min(p.y*.3,1.);w.x+=sin(uTime*1.6+iA.x+aP.x*2.1+aP.y)*k;w.y+=sin(uTime*2.1+aP.z*3.)*k*.7;w.z+=cos(uTime*1.4+iA.z+aP.z*1.7)*k;}vW=w;vN=n;');
  return { main, sky, part, fx, bright, blur, ao, post, fxaa, stat };
})();
