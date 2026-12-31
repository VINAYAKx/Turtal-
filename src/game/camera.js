/* chase camera */
import * as E from '../engine/index.js';
import {rand,lerp} from '../engine/util.js';
import {camera} from './view.js';
import {G,player} from './state.js';
import {groundY} from './terrain.js';

const look=new E.V3();
export function updateCamera(dt){
  const k=Math.min(1,dt*6),px=player.x,pz=player.z,gy=groundY(px,pz);
  camera.position.x=lerp(camera.position.x,px*.9,k);
  camera.position.y=lerp(camera.position.y,gy+2.6,k);
  camera.position.z=lerp(camera.position.z,pz+4.3,k);
  if(G.shake>0){camera.position.x+=rand(-1,1)*G.shake*.5;camera.position.y+=rand(-1,1)*G.shake*.5;G.shake=Math.max(0,G.shake-dt*1.2);}
  look.set(camera.position.x*.98,camera.position.y-1.9,camera.position.z-10);camera.lookAt(look);
}
