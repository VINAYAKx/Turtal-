/* ocean: Gerstner swell and breakers, water shading, foam */
import {HEAD,COMMON,BRDF} from './common.js';

const WAVES=`
void gerstner(vec2 p,vec2 D,float len,float A,inout vec3 disp,inout vec3 g){
  float k=6.2831853/len,f=k*dot(D,p)-sqrt(9.8*k)*.72*uTime,c=cos(f),s=sin(f);
  disp+=vec3(D.x*A*.8*c,A*s,D.y*A*.8*c);g+=vec3(D.x*k*A*c,D.y*k*A*c,.8*k*A*s);
}
float seaWaves(vec2 p,out vec3 disp,out vec3 n){
  float d=uShore-p.y,crest=0.;disp=vec3(0.);
  if(d<0.){disp.y=-d*.045+.075;n=normalize(vec3(0.,1.,-.045));return 0.;}
  /* swell fades out where the grid turns too coarse to carry it */
  float open_=smoothstep(0.,7.,d)*(1.-smoothstep(30.,44.,abs(p.x)));vec3 g=vec3(0.);
  float longW=open_*(1.-smoothstep(18.,34.,d)),midW=open_*(1.-smoothstep(16.,28.,d)),shortW=open_*(1.-smoothstep(12.,22.,d));
  gerstner(p,vec2(.158,.987),11.5,.15*longW,disp,g);
  gerstner(p,vec2(-.382,.924),6.4,.08*midW,disp,g);
  gerstner(p,vec2(.622,.783),3.6,.042*shortW,disp,g);
  gerstner(p,vec2(-.0995,.995),2.05,.02*shortW,disp,g);
  disp.y+=.075;
  for(int j=0;j<3;j++){
    float u=fract(uTime*.11+float(j)/3.),zc=uShore-19.+u*18.,swell=sin(u*3.14159);
    float hb=swell*(.72+.28*sin(p.x*.23+float(j)*2.1));
    float sh=p.y>zc?1.6:.9,q=(p.y-zc)*sh,ex=exp(-q*q),w=hb*ex;
    disp.y+=w*.95;crest=max(crest,w);
    g.y+=.95*w*(-2.*q*sh);g.x+=.95*ex*swell*.28*.23*cos(p.x*.23+float(j)*2.1);
  }
  n=normalize(vec3(-g.x,1.-g.z,-g.y));
  return crest;
}
`;
export const SEA_VS=HEAD+'layout(location=0) in vec3 aPos;uniform mat4 uVP;uniform float uTime,uShore;out vec3 vW,vN0;out vec2 vP;out float vCrest,vH;'+WAVES+
  'void main(){vec3 disp,n;vec2 p=aPos.xz;vCrest=seaWaves(p,disp,n);vN0=n;vH=disp.y;vW=vec3(p.x+disp.x,disp.y,p.y+disp.z);vP=p;gl_Position=uVP*vec4(vW,1.);}';
export const SEA_FS=HEAD+`in vec3 vW,vN0;in vec2 vP;in float vCrest,vH;out vec4 o;
uniform vec3 uShallow,uDeep;uniform sampler2D uWater;
`+COMMON+BRDF+`
void main(){
  float edge=surfEdge(vW.x,uTime)-vW.z;
  if(edge<0.)discard;
  vec3 n0=normalize(vN0);
  float d=uShore-vW.z,dist=length(uCam-vW);vec3 V=(uCam-vW)/max(dist,1e-4);
  vec2 ra=texture(uWater,vP*.13+uTime*vec2(.012,.038)).rg-.5,rb=texture(uWater,vP*.37+uTime*vec2(-.045,.061)).rg-.5;
  vec2 sl=(ra*.6+rb*.42)*(.4+.6*smoothstep(-2.,3.,d))/(1.+dist*.01);
  vec3 n=normalize(n0+vec3(-sl.x,0.,-sl.y));
  float nv=dot(n,V);
  if(nv<.03){n=normalize(n+V*(.03-nv));nv=dot(n,V);}
  nv=clamp(nv,.002,1.);
  /* dielectric Fresnel reflection of sky and clouds */
  vec3 R=reflect(-V,n);R=normalize(vec3(R.x,abs(R.y)+.012,R.z));
  vec4 cd=clouds(R);vec3 refl=mix(skyGrad(R),cd.rgb,cd.a);
  float F=(.02+.98*pow(1.-nv,5.))*mix(.45,1.,smoothstep(4.,45.,d)); /* keeps the shallows turquoise */
  /* Beer-Lambert body colour over a caustic-lit seabed */
  float depth=max(d,0.)*.12+.03+.06*smoothstep(-2.,0.,d);
  vec3 irr=uSunCol*max(uSunDir.y,.12)*.7+uSkyAmb*.9;
  vec2 sp=vP+n.xz*min(depth,1.)*.7;
  vec3 bed=pow(vec3(.78,.66,.46),vec3(2.2))*(.8+.4*textureLod(uNoise,sp*.11,1.).r);
  float c1=textureLod(uNoise,sp*.17+uTime*vec2(.019,.012),0.).a,c2=textureLod(uNoise,sp*.21-uTime*vec2(.015,.022)+.43,0.).a;
  bed*=irr+uSunCol*pow(1.-smoothstep(0.,.45,min(c1,c2)),3.)*exp(-depth*1.1)*.9;
  vec3 T=exp(-vec3(.9,.22,.14)*depth*1.9);
  vec3 body=bed*T+mix(uShallow,uDeep,1.-exp(-depth*.6))*(irr*.6+.03)*(1.-T);
  float back=pow(clamp(dot(-uSunDir,V),0.,1.),3.);
  body+=vec3(.012,.34,.23)*uSunCol*vCrest*(.07+.55*back)*clamp(vH*1.6,0.,1.);
  /* sun or moon glitter */
  vec3 H=(uSunDir+V)/max(length(uSunDir+V),1e-4);
  float rough=mix(.1,.3,smoothstep(12.,160.,dist)),a=rough*rough,nl=clamp(dot(n,uSunDir),0.,1.);
  /* capped at 24, with a soft knee and a fade toward the horizon so it never merges into a white disc */
  float dv=D_ggx(clamp(dot(n,H),0.,1.),a)*V_smith(nv,max(nl,.001),a);
  float spec=min(dv/(1.+dv/24.),24.)*(.02+.98*pow(1.-clamp(dot(V,H),0.,1.),5.))*nl*(1.-.7*smoothstep(30.,130.,dist));
  float op=clamp(.1+.9*smoothstep(-2.2,2.6,d),0.,1.);
  vec3 C=mix(body,refl,F)*op+refl*F*(1.-op)+uSunCol*spec*clamp(op+.4,0.,1.);
  float A=op+(1.-op)*F;
  /* cellular foam lace */
  float nf=textureLod(uNoise,vP*.16+vec2(uTime*.004,uTime*.05),0.).r;
  float l1=texture(uNoise,vP*.2+vec2(uTime*.006,uTime*.022)).a,l2=texture(uNoise,vP*.57-vec2(uTime*.011,-uTime*.018)).a;
  float lace=max(1.-smoothstep(.02,.22,l1),(1.-smoothstep(.02,.18,l2))*.8);
  float front=1.-smoothstep(.04,.7,edge+(nf-.5)*.9);
  float trail=(1.-smoothstep(.4,3.6,edge+(nf-.5)*1.6))*lace;
  float brk=smoothstep(.4,.68,vCrest+(nf-.5)*.6);
  float wash=lace*smoothstep(.08,.42,vCrest+(nf-.5)*.35)*.55;
  float far=lace*(1.-smoothstep(1.,6.,abs(d-8.)))*smoothstep(.5,.78,nf)*.3;
  float foam=clamp(max(max(front*(.55+.45*lace),trail*.85),max(brk*(.7+.3*lace),max(wash,far))),0.,1.);
  C=mix(C,(uSkyAmb*1.15+uSunCol*(.15*max(uSunDir.y,0.)))*.78,foam);A=max(A,foam*.96);
  o=enc(atmos(C/max(A,.05),vW)*A,A);
}`;
