/* helpers for building and placing the procedural models */
import * as E from '../engine/index.js';
import {scene} from './view.js';

export const M4x=o=>new E.Material(o);
export const tmpO=new E.Node(), tmpC=new E.Color();
export const ORIGIN=[0,0,0], ONE=[1,1,1];
/* parts: [geometry, position, scale, colour (number, function of x,y,z, or null to keep), rotation] */
export function build(parts){
  const pos=[],nor=[],col=[];
  for(const [g,p,s,c,r] of parts){
    tmpO.position.set(p[0],p[1],p[2]);tmpO.scale.set(s[0],s[1],s[2]);tmpO.rotation.set(r?r[0]:0,r?r[1]:0,r?r[2]:0);tmpO.updateMatrix();
    const m=tmpO.matrix.e;
    for(let i=0;i<g.pos.length;i+=3){
      const x=g.pos[i],y=g.pos[i+1],z=g.pos[i+2];
      const px=m[0]*x+m[4]*y+m[8]*z+m[12],py=m[1]*x+m[5]*y+m[9]*z+m[13],pz=m[2]*x+m[6]*y+m[10]*z+m[14];
      const nx=g.nor[i]/(s[0]*s[0]),ny=g.nor[i+1]/(s[1]*s[1]),nz=g.nor[i+2]/(s[2]*s[2]);
      const ax=m[0]*nx+m[4]*ny+m[8]*nz,ay=m[1]*nx+m[5]*ny+m[9]*nz,az=m[2]*nx+m[6]*ny+m[10]*nz,l=Math.hypot(ax,ay,az)||1;
      pos.push(px,py,pz);nor.push(ax/l,ay/l,az/l);
      if(c===null){col.push(g.col[i],g.col[i+1],g.col[i+2]);continue;}
      tmpC.setHex(typeof c==='function'?c(px,py,pz):c);col.push(tmpC.r,tmpC.g,tmpC.b);
    }
  }
  return E.geom(pos,nor,col);
}
export const share=g=>(g.shared=true,g);
export function paint(g,fn){
  const c=new Float32Array(g.count*3);
  for(let i=0;i<g.count;i++){tmpC.setHex(fn(g.pos[i*3],g.pos[i*3+1],g.pos[i*3+2]));c[i*3]=tmpC.r;c[i*3+1]=tmpC.g;c[i*3+2]=tmpC.b;}
  g.col=c;return g;
}
export const LOW=E.sphere(10,7), TL=LOW, TS=E.sphere(18,12);
export const speck=(a,b,n)=>(x,y,z)=>{const h=Math.sin(x*91.7+y*47.3+z*63.1)*43758.5;return h-Math.floor(h)<n?b:a;};
export const profile=(t,v)=>{const k=v*(t.length-1),i=Math.min(t.length-2,k|0);return t[i]+(t[i+1]-t[i])*(k-i);};
export const PLANE=share(E.plane());
export function decal(geo,color,o,parent){const m=new E.Mesh(geo,M4x(Object.assign({kind:4,color,transparent:true},o)));m.rotation.x=-Math.PI/2;(parent||scene).add(m);return m;}
