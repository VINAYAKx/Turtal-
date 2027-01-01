/* scene graph: nodes, materials, meshes, instancing, camera */
import {V3,M4,Color,compose,lookAt} from './math.js';

export class Node{
  constructor(){this.position=new V3();this.rotation=new V3();this.scale=new V3(1,1,1);this.children=[];this.visible=true;this.matrix=new M4();this.world=new Float32Array(16)}
  add(...o){for(const c of o)this.children.push(c)}remove(...o){this.children=this.children.filter(c=>!o.includes(c))}
  traverse(f){f(this);for(const c of this.children)c.traverse(f)}
  updateMatrix(){compose(this.matrix.e,this.position,this.rotation,this.scale)}
}
export class Material{
  constructor(o={}){
    this.kind=0;this.shape=0;this.opacity=1;this.rough=.8;this.metal=0;this.sss=0;this.fill=0;this.emit=1;
    this.cast=false;this.transparent=false;this.additive=false;this.multiply=false;this.twoSided=false;
    Object.assign(this,o);this.color=new Color(o.color===undefined?0xffffff:o.color);
  }
  dispose(){}
}
export class Mesh extends Node{constructor(geometry,material){super();this.geometry=geometry;this.material=material}}
export class Instanced extends Mesh{
  constructor(g,m,n){super(g,m);this.count=n;this.mats=new Float32Array(n*16);this.cols=new Float32Array(n*3).fill(1);this.dirty=true;this.colsDirty=false;this.gpu=null;this.kill=null}
  setMatrixAt(i,m){this.mats.set(m.e,i*16);this.dirty=true}
  setColorAt(i,c){const o=i*3;this.cols[o]=c.r;this.cols[o+1]=c.g;this.cols[o+2]=c.b;this.colsDirty=true}
}
export class Camera{
  constructor(){this.position=new V3();this.view=new Float32Array(16);this.proj=new Float32Array(16);this.target=new V3(0,0,-1);this.fov=55;this.aspect=1}
  lookAt(v){this.target.set(v.x,v.y,v.z);lookAt(this.view,this.position.x,this.position.y,this.position.z,v.x,v.y,v.z)}
  update(){const t=1/Math.tan(this.fov*Math.PI/360),n=.2,f=900,p=this.proj;p.fill(0);p[0]=t/this.aspect;p[5]=t;p[10]=-(f+n)/(f-n);p[11]=-1;p[14]=-2*f*n/(f-n)}
}
