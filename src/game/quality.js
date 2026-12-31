/* graphics presets: resolution, effects and the automatic step down */
import * as E from '../engine/index.js';
import {renderer,camera} from './view.js';

export let quality='high';
let userQ=false,pixelRatio=1,acc=0,n=0,adaptive=true;

export function resize(){
  const w=window.innerWidth||1,h=window.innerHeight||1;
  renderer.ratio=pixelRatio;renderer.setSize(w,h);camera.aspect=w/h;camera.fov=w<h?74:52;camera.update();
}
export function setQuality(name){
  if(!E.PRESETS[name])return;
  quality=name;pixelRatio=Math.min(window.devicePixelRatio||1,E.PRESETS[name].cap);
  renderer.setQuality(name);resize();
  document.querySelectorAll('[data-q]').forEach(b=>b.classList.toggle('sel',b.dataset.q===name));
}
export function initQuality(){
  try{const s=localStorage.getItem('tortuga_gfx');if(E.PRESETS[s]){quality=s;userQ=true;}}catch(e){}
  window.addEventListener('resize',resize);setQuality(quality);
}
export function pickQuality(name){
  userQ=true;try{localStorage.setItem('tortuga_gfx',name);}catch(e){}
  setQuality(name);
}
export const setAdaptive=v=>{adaptive=v;};
/* a device that cannot hold ~45 fps loses resolution first, then effects */
export function adapt(raw){
  if(!adaptive||raw>.25)return;
  acc+=raw;n++;
  if(n<90)return;
  if(acc/n>.022){
    if(pixelRatio>1){pixelRatio=Math.max(1,pixelRatio-.25);resize();}
    else if(!userQ&&quality!=='low')setQuality('low');
    else if(pixelRatio>.6){pixelRatio=Math.max(.6,pixelRatio-.15);resize();}
  }
  acc=0;n=0;
}
