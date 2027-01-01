/* stage setup and the per-step simulation */
import {rand,lerp} from '../engine/util.js';
import {SFX} from '../engine/audio.js';
import {HALF,NPC} from './config.js';
import {G,L,crabs,eagles,player,tod,todSel,setLength,setTurtles,setCrabs,setEagles,setTod,distance,snapshot} from './state.js';
import {scene} from './view.js';
import {resetCamera} from './camera.js';
import {groundY} from './terrain.js';
import {buildLevel} from './level.js';
import {newTurtle,updateTurtles} from './turtles.js';
import {makeCrab,updateCrabs} from './crabs.js';
import {makeEagle,updateEagles} from './eagles.js';
import {resetBlasts,updateBlasts} from './sand-blasts.js';
import {clearFx} from './particles.js';
import {clearInput} from './input.js';
import {applyPendingQuality} from './quality.js';
import {show,showStageClear,showGameOver} from '../ui/menus.js';

export function initStage(stage,hp){
  applyPendingQuality();
  G.stage=stage;setLength(Math.min(40+(stage-1)*10,90));
  Object.assign(G,{t:0,safe:0,lost:0,shake:0,endT:0,eagleT:4,blastT:3,mode:'play'});
  buildLevel();
  const pack=[];for(let i=0;i<=NPC;i++){const t=newTurtle(i);t.y=groundY(t.x,t.z);pack.push(t);}
  setTurtles(pack);player.hp=hp;
  const free=o=>o.traverse(m=>{if(m.geometry&&m.geometry.dispose&&!m.geometry.shared)m.geometry.dispose();});
  crabs.forEach(c=>{scene.remove(c.g);free(c.g);});eagles.forEach(e=>{scene.remove(e.g,e.shade,e.mark);[e.g,e.shade,e.mark].forEach(free);});
  const nc=Math.min(3+stage,10),pinchers=[];
  for(let i=0;i<nc;i++){const c=makeCrab();Object.assign(c,{x:rand(-HALF,HALF),z:lerp(-6,-L+6,(i+.5)/nc),dir:i%2?1:-1,speed:rand(1.2,1.8)+stage*.25,cool:0,hold:0,victim:null});c.g.position.set(c.x,groundY(c.x,c.z),c.z);pinchers.push(c);}
  setCrabs(pinchers);
  const flock=[];
  for(let i=0;i<Math.min(3+stage,7);i++){const e=makeEagle();Object.assign(e,{a:i*1.9,r:rand(5,11),alt:rand(5.5,8),state:'circle',t:0,x:0,y:7,z:-12,tx:0,tz:0,target:null,victim:null});flock.push(e);}
  setEagles(flock);
  resetBlasts();clearFx();
  if(todSel<0)setTod((stage-1)%4);
  resetCamera();snapshot();
  clearInput();show(null);
}
export function update(dt){
  snapshot();
  G.clock+=dt;
  if(G.mode==='title'){updateEagles(dt);return;}
  if(G.mode==='paused'||G.mode==='clear'||G.mode==='over')return;
  G.t+=dt;
  if(todSel<0)setTod((tod+dt/45)%4);
  updateTurtles(dt);updateCrabs(dt);updateEagles(dt);updateBlasts(dt);
  if(G.mode==='play'&&player.state==='dead'){G.mode='dying';G.endT=1.2;SFX.lose();}
  if(G.mode==='clearing'){G.endT-=dt;if(G.endT<=0){
    G.mode='clear';
    showStageClear(`Stage ${G.stage}: ${G.safe} of ${NPC+1} hatchlings reached the surf, ${G.lost} were lost, ${NPC+1-G.safe-G.lost} still crawling. Health restores by 35.`);
  }}
  if(G.mode==='dying'){G.endT-=dt;if(G.endT<=0){
    G.mode='over';showGameOver(`Stage ${G.stage}. You got within ${distance()}m of the ocean. ${G.safe} hatchlings made it.`);
  }}
}
