/* GLSL ES 3.00 chunks shared by several programs */
export const HEAD='#version 300 es\nprecision highp float;precision highp int;precision highp sampler2D;precision highp sampler2DShadow;\n';
export const COMMON=`
uniform vec3 uCam,uSunDir,uSunCol,uSkyAmb,uGndAmb,uZen,uHor,uGlow,uSunPos,uMoonPos,uMoonGlow,uCloudLit,uCloudDark;
uniform float uTime,uShore,uEnc,uCover,uStars;
uniform vec4 uFog; /* haze, height fog, surf mist, mist steps */
uniform sampler2D uNoise;
float hash21(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 nz(vec2 p){return texture(uNoise,p);}
float surfEdge(float x,float t){return uShore+1.9+1.6*sin(t*1.35)+.35*sin(x*.45+t*.9)+.15*sin(x*1.6-t*2.);}
/* nothing non-finite or unbounded reaches a render target, so bloom cannot smear it */
vec3 safe(vec3 c){if(any(isnan(c)))c=vec3(0.);return min(max(c,vec3(0.0)),vec3(12.0));}
vec4 enc(vec3 c,float a){c=safe(c);return uEnc>.5?vec4(sqrt(c*.25),a):vec4(c,a);}
vec3 skyGrad(vec3 d){
  float y=clamp(d.y,0.,1.);
  vec3 c=mix(uHor,uZen,pow(y,.5));
  float mu=clamp(dot(d,uSunPos),0.,1.);
  c+=uGlow*(pow(mu,6.)*.22+pow(mu,48.)*.45)*(1.-.6*y);
  c+=uMoonGlow*pow(clamp(dot(d,uMoonPos),0.,1.),70.);
  return c;
}
vec4 clouds(vec3 d){
  float y=max(d.y,0.);
  vec2 p=d.xz/(y+.14)*.11+vec2(uTime*.0016,uTime*.0006),s=p+uSunPos.xz*.012;
  float f=nz(p*vec2(1.,1.7)).r*.6+nz(p*vec2(3.1,4.3)+.37).g*.28+nz(p*9.7+.11).r*.12;
  float f2=nz(s*vec2(1.,1.7)).r*.6+nz(s*vec2(3.1,4.3)+.37).g*.28+nz(s*9.7+.11).r*.12;
  float a=smoothstep(uCover,uCover+.2,f)*smoothstep(.004,.1,d.y);
  float lit=clamp(.55+(f-f2)*5.,0.,1.),mu=clamp(dot(d,uSunPos),0.,1.);
  vec3 c=mix(uCloudDark,uCloudLit,lit)+uGlow*pow(mu,9.)*(1.-a*.75)*.7;
  float ci=smoothstep(.55,.9,nz(p*vec2(.7,5.5)+.7).g)*.3*smoothstep(.04,.3,d.y);
  c=mix(c,uCloudLit,ci*(1.-a));
  return vec4(c,max(a,ci));
}
/* aerial haze, analytic height fog and low sea spray over the surf line */
vec3 atmos(vec3 c,vec3 wp){
  vec3 dv=wp-uCam;float dist=length(dv);vec3 d=dv/max(dist,1e-4);
  float k=.35,y0=max(uCam.y,0.),y1=max(wp.y,0.),dy=y1-y0,e0=exp(-k*y0);
  float hd=abs(dy)>.02?(e0-exp(-k*y1))/(k*dy):e0;
  float od=max(dist-7.,0.)*(uFog.x+uFog.y*hd);
  float mu=clamp(dot(d,uSunPos),0.,1.);
  vec3 fc=skyGrad(normalize(vec3(d.x,max(d.y,0.)*.25+.02,d.z)))+uGlow*pow(mu,10.)*.18;
  c=mix(c,fc,1.-exp(-od));
  float sz=uShore+.5,t0=0.,t1=dist;
  if(abs(d.z)>.001){float a=(sz-9.-uCam.z)/d.z,b=(sz+8.-uCam.z)/d.z;t0=max(min(a,b),0.);t1=min(max(a,b),dist);}
  else if(abs(uCam.z-sz)>9.)t1=0.;
  if(uFog.z>0.&&t1>t0){
    float m=0.;int n=int(uFog.w);
    if(n>0){
      float st=(t1-t0)/float(n);
      for(int i=0;i<8;i++){
        if(i>=n)break;
        vec3 q=uCam+d*(t0+st*(float(i)+.5));float z=(q.z-sz)/5.;
        m+=exp(-max(q.y,0.)*1.5-z*z)*(.4+1.2*textureLod(uNoise,q.xz*.045+vec2(uTime*.016,uTime*.006),1.).r)*st;
      }
    }else{vec3 q=uCam+d*(t0+t1)*.5;float z=(q.z-sz)/5.;m=exp(-max(q.y,0.)*1.5-z*z)*(t1-t0);}
    c=mix(c,uSkyAmb*.8+uSunCol*.1+uGlow*pow(mu,5.)*.35,1.-exp(-m*uFog.z));
  }
  return c;
}
`;
export const BRDF=`
float D_ggx(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/max(d*d,1e-7);}
float V_smith(float nv,float nl,float a){float a2=a*a;return .5/max(nl*sqrt(nv*nv*(1.-a2)+a2)+nv*sqrt(nl*nl*(1.-a2)+a2),1e-5);}
vec3 envBRDF(vec3 f0,float r,float nv){
  vec4 t=r*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
  float a=min(t.x*t.x,exp2(-9.28*nv))*t.x+t.y;vec2 ab=vec2(-1.04,1.04)*a+t.zw;
  return f0*ab.x+ab.y;
}
`;
/* rotated Poisson disc PCF with normal offset */
export const SHADOW=`
uniform sampler2DShadow uShadow;uniform mat4 uLightVP;uniform vec4 uShadowP;uniform vec2 uPD[16];
float shadow(vec3 wp,vec3 gn){
  if(uShadowP.w<.5)return 1.;
  vec4 h=uLightVP*vec4(wp+gn*uShadowP.x,1.);vec3 p=h.xyz*.5+.5;
  float edge=min(min(p.x,1.-p.x),min(p.y,1.-p.y));
  if(edge<=0.||p.z>=1.)return 1.;
  float ang=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))),cs=cos(ang),sn=sin(ang);
  mat2 R=mat2(cs,sn,-sn,cs);
  float s=0.;int n=int(uShadowP.z);
  for(int i=0;i<16;i++){if(i>=n)break;s+=textureLod(uShadow,vec3(p.xy+R*uPD[i]*uShadowP.y,p.z-.0004),0.);}
  return mix(1.,s/float(n),smoothstep(0.,.07,edge));
}
`;
/* alpha cut-outs: vertex colour = (type + u, v, wind flex) */
export const LEAF=`
float leafAlpha(vec3 c){
  float t=floor(c.r),u=fract(c.r),v=c.g,x=abs(u-.5);
  if(t<.5){
    if(x<.022)return 1.;
    float env=.5*pow(max(sin(clamp(v*.94+.03,0.,1.)*3.14159),0.),.6),ph=v*30.-x*13.;
    float h=fract(sin(floor(ph)*91.7+(u<.5?1.3:4.7))*437.5);
    return step(fract(ph),.72-x*.7)*step(x,env*(.78+.22*h));
  }
  if(t<1.5)return step(x,max(.5*(1.-v*v),.03));
  if(t<2.5){
    if(v<.66)return step(x,.07);
    vec2 g=vec2(u*3.,v*17.);g.x+=mod(floor(g.y),2.)*.5;
    return max(step(x,.06),step(length(fract(g)-.5),.47)*step(x,.5*sin(clamp((v-.66)*2.9,0.,1.)*3.14159)+.08));
  }
  return step(x,.34+.13*sin(v*23.+c.b*40.));
}
`;
export const ATTR=`
layout(location=0) in vec3 aPos;layout(location=1) in vec3 aNor;layout(location=2) in vec3 aCol;
layout(location=3) in vec4 m0;layout(location=4) in vec4 m1;layout(location=5) in vec4 m2;layout(location=6) in vec4 m3;layout(location=7) in vec3 iCol;
uniform mat4 uModel,uVP;uniform int uKind;uniform float uTime;
vec4 place(mat4 M){
  vec4 w=M*vec4(aPos,1.);
  if(uKind==9||uKind==10){
    float h=clamp(aPos.y/4.6,0.,1.),f=uKind==9?aCol.b:h*h*.35;
    float a=sin(uTime*1.7+w.x*.31+w.z*.27)*.65+sin(uTime*3.3+w.x*1.1-w.z*.7)*.35;
    w.x+=a*f*.17;w.y-=abs(a)*f*.035;w.z+=sin(uTime*1.25+w.z*.45)*f*.08;
  }
  return w;
}
`;
