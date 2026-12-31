/* title, pause, stage clear and game over cards */
import {$} from '../engine/util.js';
import {muted,setMute} from '../engine/audio.js';
import {G} from '../game/state.js';
import {clearInput} from '../game/input.js';
import {applyPendingQuality} from '../game/quality.js';

export function show(id){
  ['title','pause','clear','over'].forEach(k=>$(k).classList.toggle('on',k===id));
  const inGame=G.mode!=='title';
  $('hud').style.display=inGame?'block':'none';$('btns').style.display=inGame?'flex':'none';
}
export function togglePause(){
  if(G.mode==='play'){G.mode='paused';clearInput();applyPendingQuality();show('pause');}
  else if(G.mode==='paused'){G.mode='play';show(null);}
}
export function toTitle(){G.mode='title';clearInput();show('title');}
export function showStageClear(text){$('cText').textContent=text;show('clear');}
export function showGameOver(text){$('gText').textContent=text;show('over');}
export function toggleMute(){setMute(!muted);$('bMute').textContent=muted?'\u{1F507}':'\u{1F50A}';}

export function initMenus({start,restart,next,chooseTod,toggleTouch,pickQuality}){
  $('tod').addEventListener('click',e=>{
    const b=e.target.closest('button');if(!b)return;
    chooseTod(Number(b.dataset.t));
    $('tod').querySelectorAll('button').forEach(x=>x.classList.toggle('sel',x===b));
  });
  const on=(id,fn)=>$(id).addEventListener('click',()=>{$(id).blur();fn();});
  on('bStart',start);
  on('bResume',togglePause);on('bPause',togglePause);
  on('bRestart',restart);on('bAgain',restart);on('bMenu',toTitle);on('bMenu2',toTitle);
  on('bNext',next);
  on('bMute',toggleMute);on('bTouch',toggleTouch);
  for(const b of document.querySelectorAll('[data-q]'))b.addEventListener('click',()=>{b.blur();pickQuality(b.dataset.q);});
}
