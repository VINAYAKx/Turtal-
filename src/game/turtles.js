/* hatchlings: model, behaviour and render sync */
import * as E from '../engine/index.js';
import {TAU} from '../engine/math.js';
import {rand,clamp,lerp} from '../engine/util.js';
import {SFX} from '../engine/audio.js';
import {HALF,NPC} from './config.js';
import {G,L,turtles,player} from './state.js';
import {groundY} from './terrain.js';
import {scene} from './view.js';
import {M4x,tmpC,ORIGIN,ONE,TS,TL,PLANE,build,share,paint,decal,profile} from './models.js';
import {puff} from './particles.js';
import {readInput} from './input.js';

/* teardrop carapace with keel, side ridges and a serrated rear margin */
function carapace(u,v){
  const th=u*TAU,ex=Math.sin(th),ez=-Math.cos(th),rear=Math.max(0,ez),rim=clamp((v-.8)/.2,0,1);
  const k=Math.sin(v*Math.PI/2)*(1+.03*rear*rim*Math.abs(Math.sin(th*11)));
  const x=.34*ex*(1-.1*rear)*(1-.2*rear*rear*rear*rear)*k, z=(ez>0?.47:.40)*ez*k;
  let y=.13+.2*Math.pow(Math.max(0,Math.cos(v*Math.PI/2)),.75);
  y+=(.017*Math.exp(-x*x/.0009)+.007*Math.exp(-Math.pow((Math.abs(x)-.17)/.035,2)))*(1-v*v)-.012*rim*rim;
  return[x,y,z];
}
const DOME=E.surfP(44,14,carapace,(u,v,a)=>[a[0],a[1]-.04,a[2]]);
const SKIRT=E.surfP(44,2,(u,v)=>{const p=carapace(u,1),k=1-.11*v;return[p[0]*k,p[1]-.03*v,p[2]*k];},(u,v,a)=>[a[0],-.25,a[2]]);
const HEAD_R=[.004,.078,.108,.112,.097,.074,.047,.025,.004];
const headY=z=>{const v=clamp((.075-z)/.285,0,1);return .022-.045*v*v;};
const HEADG=E.surfP(20,14,(u,v)=>{const a=u*TAU,r=profile(HEAD_R,v),z=.075-.285*v;return[Math.sin(a)*r*1.03,headY(z)+Math.cos(a)*r*.82,z];},
  (u,v)=>[Math.sin(u*TAU),Math.cos(u*TAU),v<.08?1:v>.92?-1:0]);
const eyeRing=s=>{const p=[],r=[];for(let i=0;i<=12;i++){const a=i/12*TAU;p.push([s*.093,.044+Math.sin(a)*.033,-.083+Math.cos(a)*.036]);r.push(.0085);}return E.tube(p,r,5);};
/* curved paddle: starts at the shoulder, sweeps back and thins toward the tip */
function paddle(side,len,wid,sweep){
  const cz=t=>sweep*t*t-.022*Math.sin(t*Math.PI), cy=t=>-.05*t*t;
  const wd=t=>wid*(.72+.66*Math.sin(Math.min(1,t*1.15)*Math.PI*.8))*Math.sqrt(Math.max(0,1-Math.pow(t,5)))*(1-.22*t);
  const g=E.surfP(12,12,(u,v)=>{const a=u*TAU,th=.03*(1-.65*v)*Math.sqrt(Math.max(0,1-Math.pow(v,8)));
      return[side*v*len,cy(v)+Math.sin(a)*th,cz(v)+Math.cos(a)*wd(v)];},
    (u,v)=>[side*(v>.95?1:v<.04?-1:0),Math.sin(u*TAU),Math.cos(u*TAU)*.2]);
  return paint(g,(x,y,z)=>{const t=Math.min(1,Math.abs(x)/len);return z-cz(t)>wd(t)*.66?0xa8956e:y>cy(t)?0x342b21:0xae9a70;});
}
const skin=(x,y,z)=>y>-.02?0x3a3125:0xae9a70;
const PART_GEO=[
  build([[DOME,ORIGIN,ONE,0xff00ff],[TS,[0,.112,.015],[.3,.062,.39],0xd2bd8c],[SKIRT,ORIGIN,ONE,0xab966c],
         [E.tube([[0,.11,.4],[0,.1,.49],[0,.088,.565]],[.038,.022,.003],7),ORIGIN,ONE,0x66553c]]),
  build([[E.tube([[0,-.045,.15],[0,-.028,.07],[0,0,-.01]],[.082,.078,.086],10),ORIGIN,ONE,skin],
         [HEADG,ORIGIN,ONE,(x,y,z)=>z<-.175?0x45361f:y>headY(z)-.016?0x383023:0xb09b72],
         [eyeRing(-1),ORIGIN,ONE,0x8d7a55],[eyeRing(1),ORIGIN,ONE,0x8d7a55]]),
  build([[paddle(-1,.47,.083,.2),ORIGIN,ONE,null]]),
  build([[paddle(1,.47,.083,.2),ORIGIN,ONE,null]]),
  build([[paddle(-1,.25,.064,.04),ORIGIN,ONE,null,[0,.75,0]]]),
  build([[paddle(1,.25,.064,.04),ORIGIN,ONE,null,[0,-.75,0]]]),
  build([[TL,[-.082,.044,-.083],[.031,.031,.033],0x150f0a],[TL,[.082,.044,-.083],[.031,.031,.033],0x150f0a]])
];
const PART_POS=[[0,0,0],[0,.2,-.45],[-.22,.11,-.22],[.22,.11,-.22],[-.2,.09,.3],[.2,.09,.3]];
const shellMat=M4x({kind:1,cast:true,rough:.6,fill:.6});
const headMat=M4x({kind:2,cast:true,rough:.66,sss:.35,fill:.6});
const finMat=M4x({kind:2,cast:true,rough:.68,sss:.8,fill:.6});
const eyeMat=M4x({rough:.05,fill:.3});
const aoMat=M4x({kind:4,shape:4,transparent:true,multiply:true,opacity:.62});
let turtleMeshes,turtleAO,ring,glow,marker;
export function initTurtles(){
turtleMeshes=PART_GEO.map((g,j)=>{
  const m=new E.Instanced(g,[shellMat,headMat,finMat,finMat,finMat,finMat,eyeMat][j],NPC+1);
  for(let i=0;i<=NPC;i++){const v=i?rand(.78,1.02):1.14;m.setColorAt(i,tmpC.setRGB(v,v*(i?rand(.94,1.04):1),v));}
  scene.add(m);return m;
});
ring=decal(share(E.ring(.68,.78,48)),0x55ff8a,{opacity:.9,emit:1.5});
glow=decal(PLANE,0x33ff77,{opacity:.26,shape:1,additive:true,emit:1.2});glow.scale.set(2.4,2.4,1);
marker=decal(E.cyl(.18,0,.3,4),0x7af0a0,{opacity:.95,emit:1.4});marker.rotation.x=0; /* "you are here" */
turtleAO=new E.Instanced(PLANE,aoMat,NPC+1);scene.add(turtleAO);
}

export function newTurtle(i){
  return{i,isPlayer:!i,x:i?rand(-HALF+1,HALF-1):0,z:i?rand(-L*.3,4):0,y:0,vx:0,vy:0,vz:0,yaw:0,lift:0,spin:0,
    state:!i?'walk':(Math.random()<.45?'wait':'walk'),wait:rand(.5,9),speed:rand(1.15,2.1),phase:rand(0,TAU),
    scale:i?rand(.68,.85):1.1,inv:i?0:2,stun:0,hp:100,stamina:100,dashT:0,tuck:false,moving:false};
}
export const vulnerable=t=>t.state==='walk'&&t.inv<=0;
export function hurt(t,dmg){if(t.isPlayer)t.hp=Math.max(0,t.hp-dmg);}
export function throwTurtle(t,vx,vy,vz){t.state='tumble';t.vx=vx;t.vy=vy;t.vz=vz;t.lift=Math.max(t.lift,.05);t.dashT=0;t.tuck=false;}
export function kill(t){if(t.state==='dead')return;t.state='dead';G.lost++;}
function land(t){
  t.lift=0;t.vx=t.vy=t.vz=0;t.spin=0;
  if(t.isPlayer?t.hp<=0:Math.random()<.12){puff(t.x,groundY(t.x,t.z)+.2,t.z,0xe0c58c,12,2,3,.09);kill(t);return;}
  t.state='walk';t.stun=.25;t.inv=1.6;puff(t.x,groundY(t.x,t.z)+.1,t.z,0xe0c58c,6,1.5,2,.07);
}

function updatePlayer(t,dt){
  const inp=readInput();
  let {ix,iz}=inp;
  const m=Math.hypot(ix,iz);if(m>1){ix/=m;iz/=m;}
  const wantTuck=inp.tuck;
  t.tuck=wantTuck&&t.state==='walk'&&t.stamina>0;
  if(t.tuck){t.stamina=Math.max(0,t.stamina-22*dt);t.dashT=0;}
  else if(!wantTuck)t.stamina=Math.min(100,t.stamina+18*dt);
  if(inp.dash&&t.state==='walk'&&!t.tuck&&t.stamina>=30&&t.dashT<=0){t.stamina-=30;t.dashT=.35;SFX.dash();}
  t.moving=false;
  if(t.state!=='walk'||t.tuck||t.stun>0)return;
  let sp=3.3*Math.min(1,m);
  if(t.dashT>0){t.dashT-=dt;sp=8.5;if(m<.1){ix=-Math.sin(t.yaw);iz=-Math.cos(t.yaw);}puff(t.x,t.y+.05,t.z,0xe6cd96,1,.8,1.4,.06);}
  const im=Math.hypot(ix,iz);if(im<.05)return;
  t.x+=ix/im*sp*dt;t.z+=iz/im*sp*dt;t.moving=true;turn(t,Math.atan2(-ix,-iz),dt*12);
  G.stepT-=dt;if(G.stepT<0){G.stepT=.16;SFX.scurry();}
}
function turn(t,to,k){const d=Math.atan2(Math.sin(to-t.yaw),Math.cos(to-t.yaw));t.yaw+=d*Math.min(1,k);}
export function updateTurtles(dt){
  for(const t of turtles){
    if(t.state==='dead'||t.state==='safe')continue;
    t.inv=Math.max(0,t.inv-dt);t.stun=Math.max(0,t.stun-dt);
    if(t.state==='wait'){t.wait-=dt;if(t.wait<=0){t.state='walk';puff(t.x,groundY(t.x,t.z)+.1,t.z,0xd9bd82,5,1,2,.08);}continue;}
    if(t.isPlayer)updatePlayer(t,dt);
    else if(t.state==='walk'&&t.stun<=0){
      const wob=Math.sin(G.t*1.3+t.phase*3)*.5;
      t.x+=wob*dt*.8;t.z-=t.speed*dt;t.moving=true;turn(t,Math.atan2(-wob*.8,t.speed),dt*5);
    }
    if(t.state==='tumble'){
      t.vy-=14*dt;t.x+=t.vx*dt;t.z+=t.vz*dt;t.lift+=t.vy*dt;t.spin+=dt*11;
      if(t.lift<=0&&t.vy<0)land(t);
    }
    if(t.state==='walk'||t.state==='tumble'){
      t.x=clamp(t.x,-HALF,HALF);t.z=clamp(t.z,-L,6);
      t.y=groundY(t.x,t.z)+t.lift;
      if(t.state==='walk'&&t.z<=-L+1.3){
        t.state='safe';G.safe++;puff(t.x,.15,t.z,0xffffff,t.isPlayer?60:6,t.isPlayer?3:1.2,t.isPlayer?5:2.5,t.isPlayer?.12:.07);
        if(t.isPlayer){G.mode='clearing';G.endT=1.6;SFX.splash();SFX.win();}
      }
    }
  }
}

/* ---------- render sync ---------- */
const base=new E.Node(),part=new E.Node(),turtleBlob=new E.Node(),M=new E.M4();
export function syncTurtles(a,time){
  /* the swarm idles on the title screen: drawing only, so START RUN has nothing to undo */
  const idle=G.mode==='title',amp=idle?.45:1;
  for(const t of turtles){
    const shown=t.state!=='dead'&&t.state!=='safe'&&t.state!=='wait';
    if(!shown){if(t.culled)continue;t.culled=true;}else t.culled=false; /* hidden ones are written once */
    const air=t.state!=='walk', go=!air&&(idle||t.moving);
    const gait=air?time*18:go?time*(idle?4:t.dashT>0?22:12)+t.phase:t.phase;
    const s=shown?t.scale:0,x=lerp(t.px,t.x,a),y=lerp(t.py,t.y,a),z=lerp(t.pz,t.z,a),spin=lerp(t.pspin,t.spin,a);
    base.position.set(x,y+(go?Math.abs(Math.sin(gait))*.05*amp:0)-(t.tuck?.06:0),z);
    base.rotation.set(t.state==='tumble'?spin:0,t.yaw,t.state==='tumble'?spin*.6:go?Math.sin(gait)*.07*amp:0);
    base.scale.set(s,s,s);base.updateMatrix();
    for(let j=0;j<7;j++){
      const q=PART_POS[j===6?1:j];part.position.set(q[0],q[1],q[2]);part.rotation.set(0,0,0);let k=1;
      if((j===1||j===6)&&t.tuck){part.position.z+=.17;part.position.y-=.05;k=.75;}
      else if((j===1||j===6)&&idle)part.rotation.y=Math.sin(time*1.1+t.phase*2)*.22; /* looking around */
      if(j>1&&j<6){const side=j%2?1:-1,ph=gait+(j===3||j===4?Math.PI:0);part.rotation.set(0,side*Math.sin(ph)*(j<4?.55:.35)*amp,side*Math.max(0,Math.cos(ph))*.35*amp);if(t.tuck)k=.45;}
      part.scale.set(k,k,k);part.updateMatrix();M.multiplyMatrices(base.matrix,part.matrix);turtleMeshes[j].setMatrixAt(t.i,M);
    }
    const ao=s/(1+t.lift);
    turtleBlob.position.set(x,groundY(x,z)+.015,z);turtleBlob.rotation.set(-Math.PI/2-.045,0,t.yaw);
    turtleBlob.scale.set(.95*ao,1.15*ao,1);turtleBlob.updateMatrix();turtleAO.setMatrixAt(t.i,turtleBlob.matrix);
  }
  const vis=player.state!=='dead'&&player.state!=='safe',x=lerp(player.px,player.x,a),z=lerp(player.pz,player.z,a),gy=groundY(x,z);
  ring.visible=glow.visible=marker.visible=vis;ring.position.set(x,gy+.09,z);glow.position.set(x,gy+.07,z);
  marker.position.set(x,lerp(player.py,player.y,a)+1.05+Math.sin(time*4)*.05,z);marker.rotation.y=time*2;
  const pu=1+Math.sin(time*5)*.07;ring.scale.set(pu,pu,1);
  ring.material.opacity=player.inv>0?.45+.5*Math.abs(Math.sin(time*16)):.95;
}
