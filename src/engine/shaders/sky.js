/* sky, clouds, stars, sun and moon */
import {HEAD,COMMON} from './common.js';

export const SKY_VS=HEAD+'out vec2 vP;void main(){vP=vec2(float((gl_VertexID<<1)&2),float(gl_VertexID&2))*2.-1.;gl_Position=vec4(vP,1.,1.);}';
export const SKY_FS=HEAD+`in vec2 vP;out vec4 o;uniform vec3 uFwd,uRight,uUp,uDisc;
`+COMMON+`
void main(){
  vec3 d=normalize(uFwd+uRight*vP.x+uUp*vP.y);
  vec3 c=skyGrad(d);float mask=1.,az=atan(d.x,-d.z+1e-6);
  if(uStars>.01){
    vec2 s=vec2(az*150.,d.y*170.),cell=floor(s);float h=hash21(cell),up=smoothstep(.02,.15,d.y);
    vec2 jit=vec2(hash21(cell+1.3),hash21(cell+7.7))-.5;
    float star=step(.972,h)*(1.-smoothstep(.04,.24,length(fract(s)-.5-jit*.45)));
    c+=uStars*up*star*(.7+.3*sin(uTime*2.5+h*900.))*(h-.972)*70.*vec3(.82,.87,1.);
    float bx=dot(d,vec3(.55,.62,.56))*4.2,band=exp(-bx*bx); /* pow() of a negative base is undefined */
    c+=uStars*up*band*textureLod(uNoise,s*vec2(.0042,.007),1.).r*vec3(.07,.09,.16);
  }
  c+=uDisc*smoothstep(.99972,.99984,dot(d,uSunPos))*smoothstep(-.02,.01,uSunPos.y);
  vec3 mr=normalize(cross(uMoonPos,vec3(0,1,0))),mt=cross(mr,uMoonPos);
  vec2 m=vec2(dot(d,mr),dot(d,mt))/.034;float md=length(m);
  vec3 mc=vec3(.86,.89,.96)*(.78+.22*sqrt(max(1.-md*md,0.)));
  mc*=1.-.42*smoothstep(.45,.72,textureLod(uNoise,m*.19+.3,0.).r);
  mc*=.82+.25*smoothstep(.05,.4,textureLod(uNoise,m*.43+.7,0.).b);
  c=mix(c,mc*(.45+1.9*uStars),smoothstep(-.05,.05,uMoonPos.y)*step(0.,dot(d,uMoonPos))*(1.-smoothstep(.93,1.,md)));
  vec4 cl=clouds(d);c=mix(c,cl.rgb,cl.a*.93);mask*=1.-cl.a*.85;
  /* distant headlands */
  float hill=smoothstep(.18,.6,-az)*(.022+.03*textureLod(uNoise,vec2(az*.9,.3),0.).r)+smoothstep(.55,.85,az)*(.01+.022*textureLod(uNoise,vec2(az*1.1,.7),0.).g);
  float land=step(d.y,hill-.004)*step(-.004,d.y);
  c=mix(c,mix(vec3(.02,.045,.035)*(.3+uSkyAmb),skyGrad(vec3(d.x,.02,d.z)),.5),land);
  o=enc(c,mask*(1.-land));
}`;
