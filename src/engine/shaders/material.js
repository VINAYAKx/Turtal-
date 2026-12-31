/* shadow depth pass and the main PBR material shader */
import {HEAD,COMMON,BRDF,SHADOW,LEAF,ATTR} from './common.js';

export const DEPTH_VS=HEAD+ATTR+'out vec3 vC;void main(){vC=aCol;gl_Position=uVP*place(uModel*mat4(m0,m1,m2,m3));}';
export const DEPTH_FS=HEAD+'uniform int uKind;in vec3 vC;'+LEAF+'void main(){if(uKind==9&&leafAlpha(vC)<.5)discard;}';
export const MAIN_VS=HEAD+ATTR+`out vec3 vN,vW,vO,vC,vT;
void main(){mat4 M=uModel*mat4(m0,m1,m2,m3);vec4 w=place(M);vW=w.xyz;vO=aPos;vC=aCol;vT=iCol;vN=mat3(M)*aNor;gl_Position=uVP*w;}`;

/* ---------- main PBR material shader ---------- */
export const MAIN_FS=HEAD+`in vec3 vN,vW,vO,vC,vT;out vec4 o;
uniform int uKind,uShape;uniform float uOpacity;uniform vec3 uColor,uFill;uniform vec4 uMat,uPL[2];
uniform sampler2D uSand;
`+COMMON+BRDF+SHADOW+LEAF+`
const vec2 SC[13]=vec2[](vec2(0,-.29),vec2(0,-.145),vec2(0,.005),vec2(0,.155),vec2(0,.295),
  vec2(-.17,-.22),vec2(.17,-.22),vec2(-.205,-.07),vec2(.205,-.07),vec2(-.2,.085),vec2(.2,.085),vec2(-.15,.23),vec2(.15,.23));
float wingSil(vec2 p){
  float body=1.-smoothstep(.8,1.1,length(p/vec2(.09,.36)));
  float ax=abs(p.x),mid=.06-ax*.1+sin(ax*7.)*.02,hw=.17*(1.-ax*1.5)+.025;
  float wing=(1.-smoothstep(hw-.03,hw+.02,abs(p.y-mid)))*step(ax,.49);
  wing*=1.-step(.36,ax)*step(.55,fract(p.y*14.));
  return max(body,wing);
}
/* screen-space derivative bump mapping */
vec3 bump(vec3 n,float h,float k){
  vec3 px=dFdx(vW),py=dFdy(vW);float hx=dFdx(h),hy=dFdy(h);
  vec3 r1=cross(py,n),r2=cross(n,px);float det=dot(px,r1);
  vec3 g=sign(det)*(hx*r1+hy*r2);
  return normalize(n*(abs(det)+1e-9)-g*k);
}
void main(){
  if(uKind==4){
    float a=uOpacity,r=length(vO.xy),nn=nz(vO.xy*1.7).r;
    if(uShape==1)a*=pow(max(0.,1.-r*2.),1.4);
    else if(uShape==2)a*=wingSil(vO.xy);
    else if(uShape==3)a*=1.-smoothstep(.15,.5,r+(nn-.5)*.32);
    else if(uShape==4)a*=1.-smoothstep(.1,.5,r);
    if(a<.004)discard;
    if(uShape==4){vec3 f=vec3(1.-a);o=vec4(uEnc>.5?sqrt(f):f,1.);return;}
    vec3 dc=atmos(pow(uColor,vec3(2.2))*uMat.x,vW);
    o=enc(dc*a,uMat.y>.5?0.:a);return;
  }
  float dist=length(uCam-vW);
  vec3 V=(uCam-vW)/max(dist,1e-4);
  vec3 gn=vN/max(length(vN),1e-6);if(!gl_FrontFacing)gn=-gn;
  vec3 n=gn,alb=vC*uColor*vT; /* sRGB until the end of this block */
  float rough=uMat.x,metal=uMat.y,sss=uMat.z,ao=1.,bh=0.,bk=0.,wet=0.,spark=0.,foam=0.;
  if(uKind==1){
    /* turtle carapace: scutes, seams, growth rings, keel, wear, sand grit */
    vec4 g0=nz(vO.xz*6.3+.21),g1=nz(vO.xz*1.7),g2=nz(vec2(vO.x*9.+vO.z*2.,vO.z*1.3));
    if(vC.r>.9&&vC.g<.1&&vC.b>.9){
      vec2 q=vO.xz;float r=length(q/vec2(.34,q.y>0.?.47:.40));
      float d1=9.,d2=9.;int k=0;
      for(int i=0;i<13;i++){float d=length((q-SC[i])*vec2(1.,1.12));if(d<d1){d2=d1;d1=d;k=i;}else if(d<d2)d2=d;}
      vec2 cv=q-SC[k];float seam=d2-d1;
      if(r>.8){
        float a=atan(q.x,-q.y+1e-5)*3.8197186,f=fract(a);
        seam=min(min(f,1.-f)*.075,(r-.8)*.3);
        cv=vec2((f-.5)*.08,(r-.9)*.3);d1=length(cv);k=20+int(mod(floor(a),24.));
      }
      seam=min(seam,abs(r-.8)*.3);
      vec3 c=mix(vec3(.125,.108,.09),vec3(.205,.17,.125),hash21(vec2(float(k),3.)));
      c=mix(c,vec3(.30,.24,.16),(1.-smoothstep(0.,.1,d1))*.45);
      float rings=sin(d1*300.+g1.r*6.);
      c*=1.+.12*rings*smoothstep(.012,.05,d1);
      c*=.78+.44*textureLod(uNoise,vec2(atan(cv.y,cv.x+1e-5)*.45+float(k)*.17,d1*.8),1.).r;
      float sm=1.-smoothstep(.003,.015,seam);
      c+=vec3(.085,.068,.042)*smoothstep(.013,.02,seam)*(1.-smoothstep(.02,.034,seam));
      c=mix(c,vec3(.075,.055,.038),sm);
      float keel=exp(-q.x*q.x/.0007)*(1.-smoothstep(.6,.85,r));
      c+=vec3(.11,.09,.055)*keel*g2.g;
      c+=vec3(.10,.085,.06)*(1.-smoothstep(0.,.07,g2.a))*.5;
      c=mix(c,vec3(.50,.43,.31),smoothstep(.935,.99,r));
      float grit=(1.-smoothstep(.1,.17,g0.b))*smoothstep(.55,.7,g1.g);
      c=mix(c,vec3(.62,.52,.37),grit*.55);
      alb=c*vT;rough=mix(rough+.3*sm,.9,grit);ao*=1.-.45*sm;
      bh=rings*.0004+smoothstep(0.,.022,seam)*.006+keel*.0025+grit*.001;bk=1.;
    }else{alb*=.86+.28*g0.r;bh=g0.b*.003;bk=1.;}
  }else if(uKind==2){
    /* reptile skin: polygonal scales with pale borders */
    vec4 w=nz((vO.xz+vO.y*vec2(.71,.53))*1.9);
    float border=1.-smoothstep(.02,.17,w.a);
    alb=dot(vC,vec3(.333))<.42?mix(alb,alb*1.9+.07,border*.75):alb*(1.-.28*border);
    alb*=.86+.28*w.r;
    bh=-border*.0022+w.b*.0018;bk=1.;
  }else if(uKind==3){
    /* quartz sand */
    vec2 p=vW.xz;float dune=vC.r,nr=1.-smoothstep(7.,26.,dist);
    vec4 big=nz(p*.021),mid=nz(p*.097+.31),ga=texture(uSand,p*.55),gb=texture(uSand,p*1.9+.23),pe=nz(p*.61+.17);
    vec3 col=mix(vec3(.63,.515,.375),vec3(.72,.605,.45),big.r);
    col=mix(col,vec3(.55,.43,.30),smoothstep(.45,.85,mid.g)*.65);
    col*=1.+(ga.b-.5)*.30+(gb.b-.5)*.24;
    col*=1.+(gb.a-.5)*.3*nr;
    float peb=(1.-smoothstep(.13,.2,pe.b))*smoothstep(.5,.62,nz(p*.137+.5).r);
    col=mix(col,nz(p*.83+.4).g>.5?vec3(.80,.76,.68):vec3(.29,.24,.20),peb*.85);
    /* wet shoreline follows the last few run-ups of the surf */
    float w1=(big.g-.5)*1.1+(mid.r-.5)*.6,z=p.y+w1;
    float e0=surfEdge(p.x,uTime),e1=surfEdge(p.x,uTime-.7),e2=surfEdge(p.x,uTime-1.5),e3=surfEdge(p.x,uTime-2.4);
    wet=1.-smoothstep(-.1,.25,z-e0);
    wet=max(wet,.92*(1.-smoothstep(-.1,.3,z-e1)));
    wet=max(wet,.8*(1.-smoothstep(-.1,.35,z-e2)));
    wet=max(wet,.68*(1.-smoothstep(-.1,.4,z-e3)));
    wet=max(wet,.6*(1.-smoothstep(uShore+3.2,uShore+6.4,vW.z+w1*2.)));
    float dry=1.-wet;
    float band=max((1.-smoothstep(0.,.55,abs(z-e1)))*.65,(1.-smoothstep(0.,.5,abs(z-e2)))*.4);
    foam=band*(1.-smoothstep(.02,.13,nz(p*.33+vec2(0.,uTime*.008)).a));
    /* dual-scale wind ripples + grain micro-normal */
    float warp=(big.r-.5)*11.+(mid.g-.5)*3.5;
    vec2 a1=vec2(.22,.975),a2=vec2(-.42,.907);
    float p1=dot(p,a1)*10.5+warp,p2=dot(p,a2)*31.+warp*2.3;
    float m1=smoothstep(.3,.7,mid.r)*dry*(1.-.4*dune),m2=dry*nr*smoothstep(.35,.7,big.g+.1);
    vec2 sl=a1*(cos(p1)+.45*cos(2.*p1))*.13*m1+a2*cos(p2)*.085*m2;
    sl+=((ga.rg-.5)*.55+(gb.rg-.5)*.8*nr)*(1.-.75*wet);
    /* flipper tracks */
    vec2 fp=vec2(p.x+sin(p.y*.5)*.8,p.y),lane=vec2(floor(fp.x/2.6),floor(fp.y*3.));
    float trk=0.;
    if(hash21(vec2(lane.x,3.))>.45){
      float side=mod(lane.y,2.)*2.-1.;
      vec2 tc=vec2(mod(fp.x,2.6)-1.3-side*.2,fract(fp.y*3.)/3.-.166);
      trk=1.-smoothstep(.45,1.1,length(tc/vec2(.11,.07)));
    }
    trk*=dry;
    col*=1.-.17*trk;
    col*=mix(vec3(1.),vec3(.52,.48,.46),wet);
    col=mix(col,vec3(.95,.96,.97),foam);
    alb=col*uColor*vT;
    rough=mix(mix(.93,.34,smoothstep(.15,.65,wet)),.1,smoothstep(.65,1.,wet));
    rough=mix(rough,.7,foam);
    n=normalize(gn+vec3(-sl.x,0.,-sl.y));
    ao*=1.-.2*trk-.08*(1.-smoothstep(.2,.5,ga.b));
    bh=-trk*.022+(nz(p*.31+.6).g-.5)*.05*dry+peb*.012;bk=1.;
    vec2 cell=floor(p*55.);
    vec3 fn=normalize(vec3((hash21(cell)-.5)*1.2,.7,(hash21(cell+37.1)-.5)*1.2));
    spark=step(.91,hash21(cell+11.7))*pow(clamp(dot(reflect(-V,fn),uSunDir),0.,1.),240.)*dry*(1.-smoothstep(5.,15.,dist))*(1.-foam);
  }else if(uKind==5){
    /* feathers */
    if(uShape==1&&!gl_FrontFacing&&vO.z<.16+sin(abs(vO.x)*11.)*.045&&abs(vO.x)<1.75)alb=vec3(.92,.90,.86);
    float edge=abs(fract(abs(vO.x)*7.5+vO.z*2.2)-.5),sp=nz(vO.xz*2.3+vO.y).r;
    alb*=(dot(alb,vec3(.333))>.6?.93+.09*smoothstep(.08,.45,edge):.82+.3*smoothstep(.08,.45,edge))*(.85+.3*sp);
    bh=edge*.006+sp*.002;bk=1.;
  }else if(uKind==6){
    /* speckled, micro-bumped wet chitin */
    vec2 q=vO.xz+vO.y*vec2(.61,.37);
    vec4 a=nz(q*1.3),b=nz(q*4.1+.37),d=nz(q*7.7+.5);
    alb*=.84+.32*a.r;
    alb=mix(alb,alb*vec3(.66,.54,.46),(1.-smoothstep(.2,.36,b.b))*smoothstep(.42,.68,a.g)*.75);
    alb+=vec3(.08,.062,.037)*(1.-smoothstep(.08,.22,d.b));
    rough=mix(rough,.14,smoothstep(.56,.76,a.g));
    bh=(1.-smoothstep(.1,.6,b.b))*.0045+(1.-smoothstep(.1,.5,d.b))*.0018;bk=1.;
  }else if(uKind==7){
    /* sun-bleached cracked driftwood */
    float warp=nz(vec2(vO.x*.35,vO.z*1.5)).r;
    float g=nz(vec2(vO.x*.2,(vO.y+vO.z)*4.5+warp*1.2)).g;
    float crack=1.-smoothstep(.01,.05,abs(nz(vec2(vO.x*.45,(vO.z-vO.y)*2.7+warp)).r-.5));
    vec3 c=mix(vec3(.40,.33,.25),vec3(.70,.64,.54),smoothstep(.3,.72,g));
    c=mix(c,vec3(.17,.13,.09),crack*.85);
    alb=c*(.45+.8*vC)*vT;rough=.88;ao*=1.-.4*crack;
    bh=g*.009-crack*.01;bk=1.;
  }else if(uKind==8){
    /* stratified volcanic rock with tide line, algae and barnacles */
    vec2 q=vO.xz+vO.y*vec2(.57,.73);
    vec4 a=nz(q*.7),b=nz(q*2.6),d=nz(q*4.7+.2);
    float strata=sin(vO.y*30.+a.r*9.)*.5+.5;
    vec3 col=mix(vec3(.19,.17,.16),vec3(.40,.35,.30),strata*.55+a.g*.45);
    col*=.75+.5*b.g;
    float pit=1.-smoothstep(.1,.26,d.b);col*=1.-.4*pit;
    float tide=(1.-smoothstep(.2,1.1,vW.y+(a.g-.5)*.5))*(1.-smoothstep(uShore+6.,uShore+14.,vW.z));
    float moss=smoothstep(.3,.75,gn.y)*smoothstep(.5,.66,b.r+tide*.22);
    col=mix(col,mix(vec3(.15,.22,.07),vec3(.34,.40,.12),d.r),moss*(.35+.65*tide));
    col*=mix(1.,.55,tide);
    col=mix(col,vec3(.72,.70,.63),(1.-smoothstep(.12,.2,d.b))*tide*smoothstep(.5,.65,a.r));
    alb=col*vT;rough=mix(.86,.24,tide);ao*=1.-.35*pit;
    bh=strata*.022+b.b*.03-pit*.012;bk=1.;
  }else if(uKind==9){
    /* alpha-tested foliage cards */
    if(leafAlpha(vC)<.5)discard;
    float t=floor(vC.r),u=fract(vC.r),v=vC.g;
    if(t<.5){alb=mix(vec3(.15,.29,.08),vec3(.42,.50,.15),clamp(v*.7+abs(u-.5)*.5,0.,1.));if(abs(u-.5)<.022)alb=vec3(.56,.50,.26);}
    else if(t<1.5)alb=mix(vec3(.28,.33,.13),vec3(.74,.67,.38),v);
    else if(t<2.5)alb=v>.66?vec3(.80,.64,.36):mix(vec3(.42,.43,.19),vec3(.70,.59,.33),v);
    else alb=mix(vec3(.20,.18,.05),vec3(.46,.35,.09),textureLod(uNoise,vec2(u,v*3.),1.).r);
    alb*=vT*(.8+.4*textureLod(uNoise,vW.xz*.11,2.).g);
  }else if(uKind==10){
    /* ringed fibrous palm trunk */
    float r=fract(vO.y*4.6+nz(vec2((vO.x+vO.z)*.8,vO.y*.2)).r*1.2);
    vec3 c=mix(vec3(.38,.29,.20),vec3(.58,.47,.32),r);
    c*=.65+.7*nz(vec2((vO.x+vO.z)*5.,vO.y*.35)).g;
    alb=c*vT;ao*=.6+.4*smoothstep(0.,.22,r);
    bh=r*.022;bk=1.;
  }else if(uKind==11){
    /* ribbed shells */
    float rib=abs(fract(atan(vO.z,vO.x+1e-5)*3.5014)-.5),band=sin(length(vO.xz)*260.);
    alb*=(.84+.32*rib)*(1.+.07*band)*(.9+.2*nz(vO.xz*6.).r);
    bh=rib*.007+band*.0007;bk=1.;
  }else{
    vec4 w=nz(vO.xz*2.7+vO.y*1.9);
    alb*=.9+.2*w.r;
    if(rough>.12){bh=w.b*.004;bk=1.;}
  }
  /* ---- lighting (linear) ---- */
  n=bump(n,bh,bk);
  alb=pow(max(alb,vec3(0.)),vec3(2.2));
  vec3 L=uSunDir,H=(L+V)/max(length(L+V),1e-4);
  float nl=clamp(dot(n,L),-1.,1.),nv=clamp(dot(n,V),.002,1.),cl=max(nl,0.);
  float sh=shadow(vW,gn),wrap=.35*sss,dl=clamp((nl+wrap)/(1.+wrap),0.,1.);
  float nh=clamp(dot(n,H),0.,1.),vh=clamp(dot(V,H),0.,1.),al=max(rough*rough,.012);
  vec3 f0=mix(vec3(.04),alb,metal),F=f0+(1.-f0)*pow(1.-vh,5.);
  vec3 spec=F*min(D_ggx(nh,al)*V_smith(nv,cl,al),60.)*cl;
  vec3 dif=alb*(1.-metal);
  float face=smoothstep(-.06,.12,dot(gn,L));
  vec3 c=(dif*dl*(1.-F)+spec*face)*uSunCol*sh*mix(1.,ao,.5);
  c+=dif*mix(uGndAmb,uSkyAmb,n.y*.5+.5)*ao;
  vec3 R=reflect(-V,n);
  vec3 envc=mix(uGndAmb,skyGrad(normalize(vec3(R.x,max(R.y,.02),R.z))),smoothstep(-.3,.2,R.y));
  c+=envc*envBRDF(f0,rough,nv)*ao*ao;
  float back=pow(clamp(dot(-L,V),0.,1.),3.);
  if(sss>0.)c+=sqrt(alb)*vec3(1.,.62,.36)*uSunCol*sss*back*(.12+.55*pow(1.-nv,2.))*(.45+.55*sh);
  if(uMat.w>0.){
    c+=dif*uFill*uMat.w*(.35+.65*nv);
    c+=uSunCol*pow(1.-nv,3.)*clamp(dot(-L,V),0.,1.)*.12*uMat.w*sh;
  }
  for(int i=0;i<2;i++){
    vec3 l=uPL[i].xyz-vW;float d2=dot(l,l);vec3 ld=l/sqrt(d2+1e-4);
    float k=max(dot(n,ld)*.75+.25,0.);
    c+=(dif+f0*min(D_ggx(max(dot(n,normalize(ld+V)),0.),al),30.)*.25)*vec3(1.,.42,.1)*uPL[i].w*k*2.5/(1.+d2*.22);
  }
  if(uKind==3){
    /* water film on wet sand: sky, cloud and sun reflections */
    vec3 nw=normalize(mix(n,vec3(0.,1.,0.),.65));
    float nvw=clamp(dot(nw,V),.002,1.),film=smoothstep(.55,1.,wet)*(1.-foam);
    vec3 Rw=reflect(-V,nw);Rw=normalize(vec3(Rw.x,abs(Rw.y)+.01,Rw.z));
    vec4 cd=clouds(Rw);
    c=mix(c,mix(skyGrad(Rw),cd.rgb,cd.a),(.025+.975*pow(1.-nvw,5.))*film*.95);
    c+=uSunCol*min(D_ggx(clamp(dot(nw,H),0.,1.),.045),40.)*.05*film*sh;
    c+=uSunCol*spark*9.*sh;
  }
  o=enc(atmos(c,vW),0.);
}`;
