/* pooled sand, foam and dust particles */
import {rand} from '../engine/util.js';
import {G} from './state.js';
import {groundY,surfEdge} from './terrain.js';
import {renderer,camera} from './view.js';

const PN=900, parts=[], smoke=[];let pNext=0,sNext=0,foamT=0;
for(let i=0;i<PN;i++)parts.push({life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,s:0,c:null});
for(let i=0;i<110;i++)smoke.push({life:0});
const RGB={};export const rgb=h=>RGB[h]||(RGB[h]=[(h>>16&255)/255,(h>>8&255)/255,(h&255)/255]);
export function puff(x,y,z,color,n,speed,up,size){
  for(let i=0;i<n;i++){
    const p=parts[pNext];pNext=(pNext+1)%PN;
    p.x=x;p.y=y;p.z=z;p.vx=rand(-speed,speed);p.vy=rand(up*.3,up);p.vz=rand(-speed,speed);p.life=rand(.4,1);p.s=size*rand(.5,1.5);p.c=rgb(color);
  }
}
export function cloud(x,y,z,o){const p=smoke[sNext];sNext=(sNext+1)%smoke.length;Object.assign(p,{x,y,z},o);p.max=p.life;}
export function updateFx(dt){
  foamT-=dt;
  if(foamT<0){foamT=.04;const x=camera.position.x+rand(-14,14),z=surfEdge(x,G.clock);puff(x,.12,z,0xffffff,2,.8,1.8,.05);}
  for(const p of parts){
    if(p.life<=0)continue;
    p.life-=dt;p.vy-=9*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    const g=Math.max(groundY(p.x,p.z),0);if(p.y<g){p.y=g;p.vx*=.6;p.vz*=.6;p.vy=0;}
  }
  for(const p of smoke){
    if(p.life<=0)continue;
    p.life-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const d=Math.pow(.12,dt);p.vx*=d;p.vy*=d;p.vz*=d;
  }
}
/* writes straight into the renderer's particle buffer: x y z size r g b a kind seed; kind 1 dust, 2 grain */
export function drawFx(){
  const f=renderer.fx,max=f.length/10;let n=renderer.nfx;
  for(let i=0;i<PN&&n<max;i++){
    const p=parts[i];if(p.life<=0)continue;
    const c=p.c,o=n++*10;
    f[o]=p.x;f[o+1]=p.y;f[o+2]=p.z;f[o+3]=p.s*Math.min(1,p.life*3);f[o+4]=c[0];f[o+5]=c[1];f[o+6]=c[2];f[o+7]=1;
    f[o+8]=2;f[o+9]=i%97;
  }
  for(let i=0;i<smoke.length&&n<max;i++){
    const p=smoke[i];if(p.life<=0)continue;
    const u=1-p.life/p.max,c=p.c,o=n++*10;
    f[o]=p.x;f[o+1]=p.y;f[o+2]=p.z;f[o+3]=p.r0+(p.r1-p.r0)*Math.sqrt(u);f[o+4]=c[0];f[o+5]=c[1];f[o+6]=c[2];
    f[o+7]=Math.min(1,(1-u)*1.8)*.82;f[o+8]=p.kind;f[o+9]=(i+7)%97;
  }
  renderer.nfx=n;
}
export function clearFx(){parts.forEach(p=>p.life=0);smoke.forEach(p=>p.life=0);}
