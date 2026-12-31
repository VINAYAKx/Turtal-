/* procedural tileable textures */
import {TAU} from './math.js';

function rng(s){return()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function valueNoise(out,N,per,amp,R){
  const lat=new Float32Array(per*per);for(let i=0;i<lat.length;i++)lat[i]=R();
  for(let y=0;y<N;y++){
    const fy=y*per/N,y0=fy|0,ty=fy-y0,wy=ty*ty*(3-2*ty),r0=y0*per,r1=((y0+1)%per)*per;
    for(let x=0;x<N;x++){
      const fx=x*per/N,x0=fx|0,tx=fx-x0,wx=tx*tx*(3-2*tx),x1=(x0+1)%per;
      const a=lat[r0+x0]+(lat[r0+x1]-lat[r0+x0])*wx,b=lat[r1+x0]+(lat[r1+x1]-lat[r1+x0])*wx;
      out[y*N+x]+=(a+(b-a)*wy)*amp;
    }
  }
}
function fbm(N,base,oct,R){
  const o=new Float32Array(N*N);let a=1,lo=1e9,hi=-1e9;
  for(let i=0;i<oct;i++,a*=.55)valueNoise(o,N,base<<i,a,R);
  for(let i=0;i<o.length;i++){if(o[i]<lo)lo=o[i];if(o[i]>hi)hi=o[i]}
  for(let i=0;i<o.length;i++)o[i]=(o[i]-lo)/(hi-lo||1);
  return o;
}
/* r,g: fbm   b: cell distance F1   a: cell edge F2-F1 */
export function noiseTexels(){
  const N=256,C=16,R=rng(7),d=new Uint8Array(N*N*4),f=fbm(N,4,5,R),g=fbm(N,6,4,R);
  const px=new Float32Array(C*C),py=new Float32Array(C*C);for(let i=0;i<C*C;i++){px[i]=R();py[i]=R()}
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const fx=x*C/N,fy=y*C/N,cx=fx|0,cy=fy|0;let a=9,b=9;
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++){
      const k=((cy+j+C)%C)*C+(cx+i+C)%C,dx=cx+i+px[k]-fx,dy=cy+j+py[k]-fy,r=Math.sqrt(dx*dx+dy*dy);
      if(r<a){b=a;a=r}else if(r<b)b=r;
    }
    const o=(y*N+x)*4;d[o]=f[y*N+x]*255;d[o+1]=g[y*N+x]*255;d[o+2]=Math.min(1,a)*255;d[o+3]=Math.min(1,b-a)*255;
  }
  return d;
}
/* r,g: grain slope   b: grain height   a: white noise */
export function sandTexels(){
  const N=256,R=rng(19),d=new Uint8Array(N*N*4),h=fbm(N,32,3,R),cl=v=>v<0?0:v>255?255:v;
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const o=(y*N+x)*4;
    d[o]=cl(128+(h[y*N+(x+1)%N]-h[y*N+(x+N-1)%N])*330);
    d[o+1]=cl(128+(h[((y+1)%N)*N+x]-h[((y+N-1)%N)*N+x])*330);
    d[o+2]=h[y*N+x]*255;d[o+3]=R()*255;
  }
  return d;
}
/* r,g: water surface slope from a sum of periodic waves */
export function waterTexels(){
  const N=256,R=rng(31),W=[];
  while(W.length<26){const kx=Math.round((R()-.5)*22),ky=Math.round((R()-.5)*22),m=Math.hypot(kx,ky);if(m>=2&&m<=12)W.push([kx,ky,Math.pow(m,-1.7),R()*TAU])}
  const s=new Float32Array(N*N*2);let e=0;
  for(const[kx,ky,a,ph]of W)for(let y=0;y<N;y++)for(let x=0;x<N;x++){
    const c=Math.cos(TAU*(kx*x+ky*y)/N+ph)*a,o=(y*N+x)*2;s[o]+=c*kx;s[o+1]+=c*ky;
  }
  for(let i=0;i<s.length;i++)e+=s[i]*s[i];
  const k=48/(Math.sqrt(e/s.length)||1),d=new Uint8Array(N*N*4);
  for(let i=0;i<N*N;i++){d[i*4]=Math.max(0,Math.min(255,128+s[i*2]*k));d[i*4+1]=Math.max(0,Math.min(255,128+s[i*2+1]*k));d[i*4+2]=128;d[i*4+3]=255}
  return d;
}
