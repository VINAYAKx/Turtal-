/* procedural geometry: non-indexed position, normal and colour arrays */
import {TAU} from './math.js';

export function geom(p,n,c){return{pos:new Float32Array(p),nor:new Float32Array(n),col:c?new Float32Array(c):null,count:p.length/3,shared:false,gpu:null,kill:null,dispose(){if(this.kill)this.kill()}}}
/* push one triangle, wound so that its face agrees with the vertex normals */
function tri(p,n,a,b,c){
  const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
  const s=(uy*vz-uz*vy)*(a[3]+b[3]+c[3])+(uz*vx-ux*vz)*(a[4]+b[4]+c[4])+(ux*vy-uy*vx)*(a[5]+b[5]+c[5]);
  if(s<0){const t=b;b=c;c=t}
  p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);n.push(a[3],a[4],a[5],b[3],b[4],b[5],c[3],c[4],c[5]);
}
/* parametric surface; f(u,v) -> [x,y,z,nx,ny,nz] */
export function surf(nu,nv,f,p=[],n=[]){
  const g=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)g.push(f(i/nu,j/nv));
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+nu+1;tri(p,n,g[a],g[b],g[a+1]);tri(p,n,g[b],g[b+1],g[a+1])}
  return geom(p,n);
}
/* surface from positions only: normals by finite differences, oriented by out(u,v,pos) */
export function surfP(nu,nv,P,out,p=[],n=[]){
  const e=1e-3;
  return surf(nu,nv,(u,v)=>{
    const a=P(u,v),b=P(Math.max(u-e,0),v),c=P(Math.min(u+e,1),v),d=P(u,Math.max(v-e,0)),f=P(u,Math.min(v+e,1));
    const ux=c[0]-b[0],uy=c[1]-b[1],uz=c[2]-b[2],vx=f[0]-d[0],vy=f[1]-d[1],vz=f[2]-d[2],o=out(u,v,a);
    let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,l=Math.sqrt(nx*nx+ny*ny+nz*nz);
    if(l<1e-12){nx=o[0];ny=o[1];nz=o[2];l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1}
    else if(nx*o[0]+ny*o[1]+nz*o[2]<0){nx=-nx;ny=-ny;nz=-nz}
    return[a[0],a[1],a[2],nx/l,ny/l,nz/l];
  },p,n);
}
/* tapered tube along a polyline; rad[i] is the radius at pts[i] */
export function tube(pts,rad,seg=7,p=[],n=[]){
  let ux=0,uy=1,uz=0;const rings=[];
  for(let i=0;i<pts.length;i++){
    const a=pts[Math.max(0,i-1)],b=pts[Math.min(pts.length-1,i+1)],c=pts[i],r=rad[i];
    let tx=b[0]-a[0],ty=b[1]-a[1],tz=b[2]-a[2],l=Math.hypot(tx,ty,tz)||1;tx/=l;ty/=l;tz/=l;
    if(Math.abs(tx*ux+ty*uy+tz*uz)>.95){ux=1;uy=0;uz=0;if(Math.abs(tx)>.95){ux=0;uz=1}}
    let sx=ty*uz-tz*uy,sy=tz*ux-tx*uz,sz=tx*uy-ty*ux;l=Math.hypot(sx,sy,sz)||1;sx/=l;sy/=l;sz/=l;
    ux=sy*tz-sz*ty;uy=sz*tx-sx*tz;uz=sx*ty-sy*tx;
    const ring=[];
    for(let k=0;k<=seg;k++){const g=k/seg*TAU,co=Math.cos(g),si=Math.sin(g),nx=sx*co+ux*si,ny=sy*co+uy*si,nz=sz*co+uz*si;
      ring.push([c[0]+nx*r,c[1]+ny*r,c[2]+nz*r,nx,ny,nz]);}
    rings.push(ring);
  }
  for(let i=0;i+1<rings.length;i++)for(let k=0;k<seg;k++){const a=rings[i],b=rings[i+1];tri(p,n,a[k],b[k],a[k+1]);tri(p,n,b[k],b[k+1],a[k+1])}
  return geom(p,n);
}
export const sphere=(nu=18,nv=12,t0=0,tl=Math.PI)=>surf(nu,nv,(u,v)=>{const a=u*TAU,t=t0+v*tl,x=-Math.cos(a)*Math.sin(t),y=Math.cos(t),z=Math.sin(a)*Math.sin(t);return[x,y,z,x,y,z]});
export function cyl(rt,rb,h,seg=10){
  const p=[],n=[],k=(rb-rt)/h,l=Math.hypot(1,k);
  surf(seg,1,(u,v)=>{const a=u*TAU,r=rt+(rb-rt)*v,s=Math.sin(a),c=Math.cos(a);return[r*s,h*(.5-v),r*c,s/l,k/l,c/l]},p,n);
  for(const[r,y,d]of[[rt,h/2,1],[rb,-h/2,-1]])if(r>0)surf(seg,1,(u,v)=>{const a=u*TAU;return[r*v*Math.sin(a),y,r*v*Math.cos(a),0,d,0]},p,n);
  return geom(p,n);
}
export const ring=(r0,r1,seg=40)=>surf(seg,1,(u,v)=>{const a=u*TAU,r=v?r1:r0;return[r*Math.cos(a),r*Math.sin(a),0,0,0,1]});
export const plane=()=>surf(1,1,(u,v)=>[u-.5,v-.5,0,0,0,1]);
/* ear-clipped flat polygon in the XZ plane, normal up */
export function polygon(pts){
  const area=pts.reduce((s,a,i)=>{const b=pts[(i+1)%pts.length];return s+a[0]*b[1]-b[0]*a[1]},0),v=area<0?pts.slice().reverse():pts.slice(),p=[],n=[];
  const cr=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  let guard=200;
  while(v.length>2&&guard--){
    for(let i=0;i<v.length;i++){
      const a=v[(i+v.length-1)%v.length],b=v[i],c=v[(i+1)%v.length];
      if(cr(a,b,c)<=0)continue;
      if(v.some(q=>q!==a&&q!==b&&q!==c&&cr(a,b,q)>=0&&cr(b,c,q)>=0&&cr(c,a,q)>=0))continue;
      for(const q of[a,c,b]){p.push(q[0],0,q[1]);n.push(0,1,0)}
      v.splice(i,1);break;
    }
  }
  return geom(p,n);
}
