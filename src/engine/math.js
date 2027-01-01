/* vectors, matrices and colours */
export const TAU=Math.PI*2;
/* ---------- math ---------- */
export class V3{
  constructor(x=0,y=0,z=0){this.x=x;this.y=y;this.z=z}
  set(x,y,z){this.x=x;this.y=y;this.z=z;return this}
  project(c){const v=c.view,p=c.proj,x=this.x,y=this.y,z=this.z,
    a=v[0]*x+v[4]*y+v[8]*z+v[12],b=v[1]*x+v[5]*y+v[9]*z+v[13],d=v[2]*x+v[6]*y+v[10]*z+v[14],
    w=p[3]*a+p[7]*b+p[11]*d+p[15];
    return this.set((p[0]*a+p[4]*b+p[8]*d+p[12])/w,(p[1]*a+p[5]*b+p[9]*d+p[13])/w,(p[2]*a+p[6]*b+p[10]*d+p[14])/w)}
}
const TMP=new Float32Array(16); /* scratch: matrix maths never allocates */
export function mul(o,a,b){
  for(let i=0;i<4;i++){const a0=a[i],a1=a[4+i],a2=a[8+i],a3=a[12+i];
    for(let j=0;j<16;j+=4)TMP[j+i]=a0*b[j]+a1*b[j+1]+a2*b[j+2]+a3*b[j+3];}
  o.set(TMP);return o;
}
export function compose(m,p,r,s){
  const a=Math.cos(r.x),b=Math.sin(r.x),c=Math.cos(r.y),d=Math.sin(r.y),e=Math.cos(r.z),f=Math.sin(r.z),ae=a*e,af=a*f,be=b*e,bf=b*f;
  m[0]=c*e*s.x;m[1]=(af+be*d)*s.x;m[2]=(bf-ae*d)*s.x;m[3]=0;
  m[4]=-c*f*s.y;m[5]=(ae-bf*d)*s.y;m[6]=(be+af*d)*s.y;m[7]=0;
  m[8]=d*s.z;m[9]=-b*c*s.z;m[10]=a*c*s.z;m[11]=0;
  m[12]=p.x;m[13]=p.y;m[14]=p.z;m[15]=1;return m;
}
export function lookAt(o,ex,ey,ez,tx,ty,tz){
  let zx=ex-tx,zy=ey-ty,zz=ez-tz,l=Math.sqrt(zx*zx+zy*zy+zz*zz)||1;zx/=l;zy/=l;zz/=l;
  let xx=zz,xz=-zx;l=Math.sqrt(xx*xx+xz*xz)||1;xx/=l;xz/=l;
  const yx=zy*xz,yy=zz*xx-zx*xz,yz=-zy*xx;
  o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0;o[4]=0;o[5]=yy;o[6]=zy;o[7]=0;o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;
  o[12]=-(xx*ex+xz*ez);o[13]=-(yx*ex+yy*ey+yz*ez);o[14]=-(zx*ex+zy*ey+zz*ez);o[15]=1;return o;
}
export class M4{constructor(){this.e=new Float32Array(16);this.e[0]=this.e[5]=this.e[10]=this.e[15]=1}multiplyMatrices(a,b){mul(this.e,a.e,b.e);return this}}
export class Color{constructor(h=0xffffff){this.r=this.g=this.b=1;this.setHex(h)}setHex(h){this.r=(h>>16&255)/255;this.g=(h>>8&255)/255;this.b=(h&255)/255;return this}
  setRGB(r,g,b){this.r=r;this.g=g;this.b=b;return this}copy(c){return this.setRGB(c.r,c.g,c.b)}
  lerp(c,t){return this.setRGB(this.r+(c.r-this.r)*t,this.g+(c.g-this.g)*t,this.b+(c.b-this.b)*t)}mul(k){return this.setRGB(this.r*k,this.g*k,this.b*k)}}
