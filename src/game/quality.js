/* graphics presets: resolution, effects and the automatic step down */
import * as E from '../engine/index.js';
import {isTouch,clamp} from '../engine/util.js';
import {renderer,camera} from './view.js';
import {G} from './state.js';
import {env} from './time-of-day.js';
import {buildSea} from './terrain.js';

export let quality=isTouch?'medium':'high';
let userQ=false,pixelRatio=1,acc=0,n=0,adaptive=true,pending=null;

export function resize(){
  const w=window.innerWidth||1,h=window.innerHeight||1;
  renderer.ratio=pixelRatio;renderer.setSize(w,h);camera.aspect=w/h;
  /* squarer screens (iPad) get a taller view, so the beach is not cropped at the sides */
  const tall=w<h;camera.fov=clamp(2*Math.atan((tall?.36:.8)/camera.aspect)*180/Math.PI,tall?74:52,tall?80:74);camera.update();
}
export function setQuality(name){
  if(!E.PRESETS[name])return;
  quality=name;pending=null;pixelRatio=Math.min(window.devicePixelRatio||1,E.PRESETS[name].maxDpr);
  const grid=renderer.q.sea;
  renderer.setQuality(name);resize();
  if(env.sea&&grid!==renderer.q.sea)buildSea();
  document.querySelectorAll('[data-q]').forEach(b=>b.classList.toggle('sel',b.dataset.q===name));
}
export function initQuality(){
  try{const s=localStorage.getItem('tortuga_gfx');if(E.PRESETS[s]){quality=s;userQ=true;}}catch(e){}
  setQuality(quality);
}
export function pickQuality(name){
  userQ=true;try{localStorage.setItem('tortuga_gfx',name);}catch(e){}
  setQuality(name);
}
export const setAdaptive=v=>{adaptive=v;};
/* Nothing is resized or reallocated during play (that flashes black): below ~26 fps a
   lower preset is only queued, so 30 fps Low Power Mode devices are left alone. */
export function adapt(raw){
  if(!adaptive||userQ||G.mode!=='play'||raw>.25)return;
  acc+=raw;if(++n<90)return;
  if(acc/n>.038&&quality!=='low')pending=quality==='high'?'medium':'low';
  acc=n=0;
}
/* called between stages and when the pause card opens */
export function applyPendingQuality(){if(pending)setQuality(pending);}
