/* the frame: simulate, sync the scene, render */
import {setSurf} from '../engine/audio.js';
import {G,player} from './state.js';
import {renderer,scene,camera} from './view.js';
import {env,applySky} from './time-of-day.js';
import {groundY} from './terrain.js';
import {update} from './world.js';
import {updateCamera} from './camera.js';
import {syncTurtles} from './turtles.js';
import {syncEagles} from './eagles.js';
import {flashes} from './sand-blasts.js';
import {updateFx,drawFx} from './particles.js';
import {adapt} from './quality.js';
import {updateHud} from '../ui/hud.js';

let last=performance.now(),halted=false;
export const halt=v=>{halted=v;};
export function frame(dt){
  update(dt);
  if(G.mode==='title')G.t+=dt;
  updateCamera(dt);
  applySky(dt);
  if(G.mode==='title'||G.mode==='clear'||G.mode==='over')updateFx(dt);
  syncTurtles();syncEagles();
  setSurf(G.clock);
  if(G.mode!=='title')updateHud(dt);
  env.time=G.clock;
  env.center.x=player.x;env.center.y=groundY(player.x,player.z);env.center.z=player.z-7;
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
