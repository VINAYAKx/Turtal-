/* chase camera: frame-rate independent damping plus a 60 Hz screen shake */
import * as E from '../engine/index.js';
import {rand,lerp} from '../engine/util.js';
import {camera} from './view.js';
import {G,player} from './state.js';
import {groundY} from './terrain.js';

const look=new E.V3(),eye=new E.V3();
let sx=0,sy=0;
export function resetCamera(){eye.set(0,groundY(0,0)+2.7,4.5);camera.position.set(eye.x,eye.y,eye.z);sx=sy=0;}
/* one simulation step of shake: random kicks that ring down */
export function stepShake(dt){
  const d=Math.exp(-6*dt);sx*=d;sy*=d;
  if(G.shake>0){sx+=rand(-1,1)*G.shake*.5;sy+=rand(-1,1)*G.shake*.5;G.shake=Math.max(0,G.shake-dt*1.2);}
}
export function updateCamera(dt,a){
  const k=1-Math.exp(-6*dt),px=lerp(player.px,player.x,a),pz=lerp(player.pz,player.z,a),gy=groundY(px,pz);
  eye.x=lerp(eye.x,px*.9,k);eye.y=lerp(eye.y,gy+2.6,k);eye.z=lerp(eye.z,pz+4.3,k);
  camera.position.set(eye.x+sx,eye.y+sy,eye.z);
  look.set(camera.position.x*.98,camera.position.y-1.9,camera.position.z-10);camera.lookAt(look);
}
