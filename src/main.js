/* Tortuga Run: Surf or Die */
import {$} from './engine/util.js';
import {initAudio,getAudio} from './engine/audio.js';
import {G,L,turtles,player,crabs,eagles,chooseTod} from './game/state.js';
import {renderer,camera,initView} from './game/view.js';
import {quality,initQuality,resize,setQuality,pickQuality,setAdaptive} from './game/quality.js';
import {env,applySky} from './game/time-of-day.js';
import {groundY} from './game/terrain.js';
import {initTurtles} from './game/turtles.js';
import {resolveDive} from './game/eagles.js';
import {initBlasts,blasts,explode} from './game/sand-blasts.js';
import {keys,initInput,toggleTouch} from './game/input.js';
import {initStage,update} from './game/world.js';
import {frame,halt,startLoop} from './game/loop.js';
import {show,togglePause,toggleMute,initMenus} from './ui/menus.js';
import {initLayout} from './ui/layout.js';

function boot(){
  initView();initQuality();initLayout(resize);
  initTurtles();initBlasts();   /* this order is also the draw order of the ground decals */

  const start=()=>{window.focus();initAudio();initStage(1,100);};
  const restart=()=>{window.focus();initAudio();initStage(G.stage,100);};
  const next=()=>initStage(G.stage+1,Math.min(100,player.hp+35));
  initMenus({start,restart,next,chooseTod,toggleTouch,pickQuality});
  initInput({togglePause,toggleMute,restart});

  renderer.onLost=()=>{if(G.mode==='play')togglePause();$('lost').classList.add('on');};
  renderer.onRestored=()=>{$('lost').classList.remove('on');resize();};
  renderer.onError=e=>{$('lost').classList.remove('on');window.showError(e.message);};

  initStage(1,100);G.mode='title';show('title');
  startLoop();

  /* test hooks: stripped from production builds. The outer check lets the source run unbuilt (GitHub Pages) */
  if(import.meta.env)if(import.meta.env.DEV)window.__T={G,keys,frame,update,initStage,explode,resolveDive,groundY,camera,blasts,renderer,env,setQuality,
    setAdaptive,halt,setTime:t=>{chooseTod(t);applySky(10);},
    get audio(){return getAudio();},get quality(){return quality;},
    get turtles(){return turtles;},get player(){return player;},get crabs(){return crabs;},get eagles(){return eagles;},get L(){return L;}};
}

try{boot();$('hint').remove();}catch(e){window.showError(e.message);}
