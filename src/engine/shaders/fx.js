/* particle sprites */
import {HEAD,COMMON} from './common.js';

export const FX_VS=HEAD+`layout(location=0) in vec4 aPS;layout(location=1) in vec4 aCol;layout(location=2) in vec2 aKS;
uniform mat4 uVP;uniform vec3 uRight,uUp;out vec2 vU;out vec4 vC;out vec3 vW;flat out int vK;flat out float vSeed;
void main(){
  vec2 q=vec2(float(gl_VertexID&1),float((gl_VertexID>>1)&1))*2.-1.;
  vU=q;vC=aCol;vK=int(aKS.x+.5);vSeed=aKS.y;
  vW=aPS.xyz+(uRight*q.x+uUp*q.y)*aPS.w;gl_Position=uVP*vec4(vW,1.);
}`;
export const FX_FS=HEAD+`in vec2 vU;in vec4 vC;in vec3 vW;flat in int vK;flat in float vSeed;out vec4 o;
uniform vec3 uLightView;
`+COMMON+`
void main(){
  float r=length(vU),a=vC.a;vec3 col=pow(vC.rgb,vec3(2.2)),lit;
  vec2 nuv=vU*.19+vec2(vSeed*.137,vSeed*.071);
  vec4 n1=texture(uNoise,nuv),n2=texture(uNoise,nuv*2.7+.31);
  if(vK==0){a*=pow(max(0.,1.-r),1.6);if(a<.004)discard;o=enc(col*a*1.7,0.);return;}
  if(vK==3){
    float k=r+(n1.r-.5)*.8+(n2.g-.5)*.5;a*=1.-smoothstep(.35,.95,k);
    if(a<.01)discard;
    o=enc(mix(col,vec3(1.,.55,.14),1.-smoothstep(0.,.45,k))*(.9+3.4*(1.-smoothstep(0.,.75,k)))*a,a*.55);return;
  }
  if(vK==1){
    a*=1.-smoothstep(.42,1.,r+(n1.r-.5)*.95+(n2.g-.5)*.5);
    a*=smoothstep(-.12,.22,vW.y-max((vW.z-uShore)*.045,0.));
    vec3 nn=normalize(vec3(vU+(vec2(n1.g,n2.r)-.5)*1.5,sqrt(max(1.-r*r,.06))));
    float l=clamp(dot(nn,uLightView)*.6+.42,0.,1.),mu=clamp(dot(normalize(vW-uCam),uSunPos),0.,1.);
    lit=(col*(uSkyAmb*1.15+uGndAmb*.6+uSunCol*(.2+l*.6))+col*uSunCol*pow(mu,6.)*(1.-a*.6)*1.3)*(.82+.36*n2.b);
  }else{
    float an=vSeed*2.399,cs=cos(an),sn=sin(an);vec2 p=mat2(cs,-sn,sn,cs)*vU;p.y*=1.7;
    a*=1.-smoothstep(.55,.9,length(p)+(n1.r-.5)*1.1+(n2.g-.5)*.5);
    lit=col*(uSkyAmb+uSunCol*(vU.y>0.?.72:.34));
  }
  if(a<.01)discard;
  o=enc(atmos(lit,vW)*a,a);
}`;
