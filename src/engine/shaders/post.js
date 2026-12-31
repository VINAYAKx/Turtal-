/* bright pass, blur, sun rays and tone-mapped composite */
import {HEAD} from './common.js';

/* linear values stay finite and bounded between passes */
const SAFE='vec3 safe(vec3 c){if(any(isnan(c)))c=vec3(0.);return min(max(c,vec3(0.0)),vec3(12.0));}\n';

export const POST_VS=HEAD+'out vec2 vUV;void main(){vUV=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2));gl_Position=vec4(vUV*2.-1.,0.,1.);}';
export const BRIGHT_FS=HEAD+SAFE+`uniform sampler2D uTex;uniform vec2 uTexel;uniform float uExp,uEnc;in vec2 vUV;out vec4 o;
void main(){
  vec3 s=vec3(0.);float w=0.;
  for(int i=0;i<4;i++){
    vec3 c=textureLod(uTex,vUV+(vec2(float(i&1),float(i>>1))*2.-1.)*uTexel,0.).rgb;if(uEnc>.5)c=c*c*4.;
    c=safe(c);
    float k=1./(1.+dot(c,vec3(.2126,.7152,.0722))*uExp);s+=c*k;w+=k;
  }
  vec3 c=safe(s/w*uExp);
  float l=max(c.r,max(c.g,c.b)),soft=clamp(l-.6,0.,.9);
  c*=max(soft*soft/1.8,l-1.05)/max(l,1e-4);
  c=safe(c);
  o=vec4(uEnc>.5?sqrt(c*.25):c,1.);
}`;
export const BLUR_FS=HEAD+SAFE+`uniform sampler2D uTex;uniform vec2 uDir;in vec2 vUV;out vec4 o;
void main(){
  vec3 c=textureLod(uTex,vUV,0.).rgb*.227027;
  c+=(textureLod(uTex,vUV+uDir*1.384615,0.).rgb+textureLod(uTex,vUV-uDir*1.384615,0.).rgb)*.316216;
  c+=(textureLod(uTex,vUV+uDir*3.230769,0.).rgb+textureLod(uTex,vUV-uDir*3.230769,0.).rgb)*.070270;
  o=vec4(safe(c),1.);
}`;
export const RAYS_FS=HEAD+SAFE+`uniform sampler2D uTex;uniform vec2 uSun;uniform float uEnc;uniform int uN;in vec2 vUV;out vec4 o;
void main(){
  vec2 st=(uSun-vUV)*.92/float(uN),uv=vUV+st*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  vec3 acc=vec3(0.);float w=1.,fall=pow(.3,1./float(uN));
  for(int i=0;i<48;i++){
    if(i>=uN)break;
    vec4 s=textureLod(uTex,uv,0.);vec3 c=safe(uEnc>.5?s.rgb*s.rgb*4.:s.rgb);
    acc+=min(c,vec3(3.))*s.a*smoothstep(.55,1.6,dot(c,vec3(.2126,.7152,.0722)))*w;w*=fall;uv+=st;
  }
  acc=safe(acc/float(uN));
  o=vec4(uEnc>.5?sqrt(acc*.25):acc,1.);
}`;
export const COMP_FS=HEAD+SAFE+`uniform sampler2D uScene,uB1,uB2,uRays;uniform float uExp,uEnc,uBloom;uniform vec3 uRayCol;in vec2 vUV;out vec4 o;
vec3 un(vec3 c){return safe(uEnc>.5?c*c*4.:c);}
void main(){
  vec3 c=un(textureLod(uScene,vUV,0.).rgb)*uExp;
  if(uBloom>1.5)c+=un(textureLod(uB1,vUV,0.).rgb)*.11+un(textureLod(uB2,vUV,0.).rgb)*.13;
  else if(uBloom>.5)c+=un(textureLod(uB1,vUV,0.).rgb)*.2;
  c+=un(textureLod(uRays,vUV,0.).rgb)*uRayCol;
  c=safe(c);
  c=clamp((c*(2.51*c+.03))/(c*(2.43*c+.59)+.14),0.,1.);
  c*=1.-.38*smoothstep(.36,.82,length((vUV-.5)*vec2(1.,.86)));
  c=pow(c,vec3(1./2.2));
  c+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
  o=vec4(c,1.);
}`;
