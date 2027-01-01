/* beach height field, sand mesh and sea grid */
import * as E from '../engine/index.js';
import {clamp,lerp} from '../engine/util.js';
import {HALF} from './config.js';
import {L} from './state.js';
import {env} from './time-of-day.js';
import {M4x} from './models.js';
import {renderer} from './view.js';

const sandMat=M4x({kind:3,rough:.92}), seaMat=M4x({});
export function groundY(x,z){
  const d=z+L, inland=clamp(d/6,0,1);
  let y=clamp(d*.045,-3,20)+.07*Math.sin(x*1.7+z*.6)*Math.sin(z*1.3-x*.4)*inland;
  const side=Math.abs(x)-HALF-1.5;
  if(side>0)y+=Math.min(side*.32,2.4+Math.sin(z*.23+x)*.9+Math.sin(z*.61)*.35)*inland;
  if(z>7)y+=(z-7)*.16;
  return y;
}
function terrainMesh(x0,x1,z0,z1,nx,nz){
  return E.surf(nx,nz,(u,v)=>{
    const x=lerp(x0,x1,u),z=lerp(z0,z1,v),y=groundY(x,z),e=.2;
    const gx=(groundY(x+e,z)-y)/e,gz=(groundY(x,z+e)-y)/e,l=Math.hypot(gx,1,gz);
    return[x,y,z,-gx/l,1/l,-gz/l];
  });
}
export function buildSand(){
  const sand=terrainMesh(-60,60,-L-8,45,120,Math.round(L+53));
  const cols=new Float32Array(sand.count*3);
  for(let i=0;i<sand.count;i++){const dune=clamp((Math.abs(sand.pos[i*3])-HALF-2)/6,0,1);cols[i*3]=cols[i*3+1]=cols[i*3+2]=dune;}
  sand.col=cols;return new E.Mesh(sand,sandMat);
}
export function buildSea(){
  /* waves are computed per vertex, so rows and columns are packed where the water is seen up close */
  if(env.sea)env.sea.geometry.dispose();
  const[nx,nz]=renderer.q.sea;
  env.sea=new E.Mesh(E.surf(nx,nz,(u,v)=>{
    const s=u*2-1,a=Math.abs(s),g=Math.max(0,a-.8)/.2,f=Math.max(0,v-.8)/.2;
    const x=Math.sign(s)*(a<.8?a/.8*36:36+g*9+g**4*415),out=v<.8?v/.8*26:26+f*6.5+f**4*393.5;
    return[x,0,-L+5-out,0,1,0];
  }),seaMat);
  env.shore=-L;
}
export const surfEdge=(x,t)=>-L+1.9+1.6*Math.sin(t*1.35)+.35*Math.sin(x*.45+t*.9)+.15*Math.sin(x*1.6-t*2);
