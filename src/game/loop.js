/* the frame: fixed-rate simulation, interpolated scene sync, render */
import {setSurf} from '../engine/audio.js';
import {lerp} from '../engine/util.js';
import {G,player} from './state.js';
import {renderer,scene,camera} from './view.js';
import {env,applySky} from './time-of-day.js';
import {groundY} from './terrain.js';
import {update} from './world.js';
import {stepShake,updateCamera} from './camera.js';
import {syncTurtles} from './turtles.js';
import {syncCrabs} from './crabs.js';
import {syncEagles} from './eagles.js';
import {flashes} from './sand-blasts.js';
import {updateFx,drawFx} from './particles.js';
import {adapt} from './quality.js';
import {updateHud} from '../ui/hud.js';

export const FIXED_DT=1/60;
const MAX_STEPS=3;
let last=performance.now(),acc=0,halted=false;
export const halt=v=>{halted=v;};
/* one rendered frame covering dt seconds, at any refresh rate */
export function frame(dt){
  const running=G.mode!=='paused';
  acc+=dt;
  for(let i=0;i<MAX_STEPS&&acc>=FIXED_DT-1e-6;i++){update(FIXED_DT);if(running)stepShake(FIXED_DT);acc-=FIXED_DT;}
  acc=acc<0?0:acc%FIXED_DT;               /* after a stall the backlog is dropped, not replayed */
  const a=acc/FIXED_DT,time=G.clock-(1-a)*FIXED_DT;
  if(G.mode==='title')G.t+=dt;
  updateCamera(dt,a);
  applySky(dt);
  if(running)updateFx(dt);                /* cosmetic, so it follows the display rate */
  syncTurtles(a,time);syncCrabs(a);syncEagles(a);
  setSurf(G.clock);
  if(G.mode!=='title')updateHud(dt);
  env.time=time;
  const px=lerp(player.px,player.x,a),pz=lerp(player.pz,player.z,a);
  env.center.x=px;env.center.y=groundY(px,pz);env.center.z=pz-7;
  for(let i=0;i<flashes.length;i++){const f=flashes[i],p=env.points;p[i*4]=f.position.x;p[i*4+1]=f.position.y;p[i*4+2]=f.position.z;p[i*4+3]=f.intensity*.55;}
  drawFx();
  renderer.render(scene,camera,env);
}
function loop(now){
  const raw=Math.max(0,(now-last)/1000);last=now;
  if(!halted&&!renderer.lost){frame(Math.min(raw,.05));adapt(raw);}
  requestAnimationFrame(loop);
}
export function startLoop(){requestAnimationFrame(loop);}
