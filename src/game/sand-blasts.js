/* sand blasts: warning ring, explosion, knock-back */
import * as E from '../engine/index.js';
import {rand,clamp} from '../engine/util.js';
import {SFX} from '../engine/audio.js';
import {HALF} from './config.js';
import {G,L,turtles,player,tod} from './state.js';
import {groundY} from './terrain.js';
import {PH} from './time-of-day.js';
import {PLANE,share,decal} from './models.js';
import {puff,cloud,rgb} from './particles.js';
import {vulnerable,hurt,throwTurtle} from './turtles.js';

export const blasts=[];
const DISC=share(E.ring(0,1,40)),RIM=share(E.ring(.86,1,48));
export const flashes=[0,1].map(()=>({position:new E.V3(),intensity:0}));
let flashN=0;const BLAST_R=2.4, BLAST_WARN=.8;
export function initBlasts(){
for(let i=0;i<6;i++){
  const r=decal(RIM,0xffc020,{emit:2.2}),c=decal(DISC,0xff4a10,{opacity:.36,emit:1.3});
  const scorch=decal(PLANE,0x241408,{shape:3,opacity:0});
  r.visible=c.visible=scorch.visible=false;blasts.push({r,c,scorch,t:-1,x:0,z:0});
}
}
export function resetBlasts(){
  blasts.forEach(b=>{b.t=-1;b.r.visible=b.c.visible=b.scorch.visible=false;b.scorch.material.opacity=0;});
  flashes.forEach(f=>f.intensity=0);
}
function plume(x,y,z){
  for(let i=0;i<28;i++)cloud(x+rand(-.5,.5),y+rand(0,.5),z+rand(-.5,.5),{vx:rand(-2.6,2.6),vy:rand(1.5,10),vz:rand(-2.6,2.6),life:rand(.7,1.7),r0:rand(.16,.38),r1:rand(.4,1.05),c:rgb([0x87694a,0xaa8760,0xc8a678,0xe2c897][i%4]),kind:1,add:0});
  for(let i=0;i<12;i++)cloud(x+rand(-.4,.4),y+rand(0,.7),z+rand(-.4,.4),{vx:rand(-3,3),vy:rand(1,6),vz:rand(-3,3),life:rand(.2,.55),r0:rand(.25,.6),r1:rand(.6,1.2),c:rgb([0xff5a10,0xff9c1e,0xffe27a][i%3]),kind:1,add:0});
  cloud(x,y+.5,z,{vx:0,vy:0,vz:0,life:.35,r0:1.4,r1:4.5,c:rgb(0xffa040),kind:0,add:1});
  puff(x,y,z,0x5a4230,44,4.5,9,.07);
}
export function explode(b){
  const gy=groundY(b.x,b.z);
  SFX.boom();plume(b.x,gy+.3,b.z);
  if(b.scorch){b.scorch.visible=true;b.scorch.position.set(b.x,gy+.09,b.z);b.scorch.scale.set(BLAST_R*1.7,BLAST_R*1.7,1);b.scorch.material.opacity=.6;}
  puff(b.x,gy+.2,b.z,0xa8814f,40,5,8,.09);puff(b.x,gy+.3,b.z,0xff7a10,18,4,7,.07);puff(b.x,gy+.3,b.z,0xffd040,8,3,6,.055);
  const f=flashes[flashN=(flashN+1)%2];f.position.set(b.x,gy+1.3,b.z);f.intensity=PH[Math.round(tod)%4].n==='NIGHT'?7:3.5;
  G.shake=Math.max(G.shake,clamp(.45-Math.hypot(player.x-b.x,player.z-b.z)*.03,0,.4));
  for(const t of turtles){
    if(!vulnerable(t))continue;
    let dx=t.x-b.x,dz=t.z-b.z;const d=Math.hypot(dx,dz);
    if(d>BLAST_R)continue;
    if(d<.05){dx=0;dz=1;}else{dx/=d;dz/=d;}
    dz=Math.abs(dz);               /* never thrown seaward */
    const k=1-.6*d/BLAST_R,res=t.tuck?.2:1;
    hurt(t,24*k*(t.tuck?.35:1));
    throwTurtle(t,dx*7*k*res,(4+4*k)*res,dz*7*k*res);
  }
}
export function updateBlasts(dt){
  G.blastT-=dt;
  if(G.blastT<=0&&G.mode==='play'){
    G.blastT=rand(1.6,2.8)/(1+.15*(G.stage-1));
    const b=blasts.filter(q=>q.t<0).sort((p,q)=>p.scorch.material.opacity-q.scorch.material.opacity)[0];
    if(b){
      const near=Math.random()<.45;
      b.x=clamp(near?player.x+rand(-3,3):rand(-HALF,HALF),-HALF,HALF);
      b.z=clamp(near?player.z-rand(2,7):player.z-rand(-3,20),-L+4,-3);
      b.t=0;SFX.crackle();
    }
  }
  for(const b of blasts){
    const sm=b.scorch.material;sm.opacity=Math.max(0,sm.opacity-dt*.09);b.scorch.visible=sm.opacity>0;
    if(b.t<0)continue;
    b.t+=dt;const u=b.t/BLAST_WARN,gy=groundY(b.x,b.z);
    if(u>=1){explode(b);b.t=-1;b.r.visible=b.c.visible=false;continue;}
    b.r.visible=b.c.visible=true;
    b.r.position.set(b.x,gy+.11,b.z);b.r.scale.set(BLAST_R,BLAST_R,1);b.r.material.opacity=.55+.45*Math.sin(b.t*30);
    b.c.position.set(b.x,gy+.1,b.z);b.c.scale.set(BLAST_R*u,BLAST_R*u,1);
    if(Math.random()<.6)puff(b.x+rand(-1,1),gy+.1,b.z+rand(-1,1),0xffc040,1,.3,2,.06);
  }
  flashes.forEach(f=>f.intensity*=Math.pow(.01,dt));
}
