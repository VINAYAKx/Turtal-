/* keyboard, joystick and touch buttons */
import {$} from '../engine/util.js';
import {suspendAudio,resumeAudio} from '../engine/audio.js';
import {G} from './state.js';

export const keys={};
let dashReq=false,joyX=0,joyY=0,touchTuck=false,touchOn=false,joyId=null;
const grip={x:0,y:0,size:120}; /* centre and drawn size of the stick for the current touch */
const move={ix:0,iz:0,tuck:false,dash:false};
export function clearInput(){for(const k in keys)delete keys[k];dashReq=false;touchTuck=false;releaseStick();}
function releaseStick(){joyId=null;joyX=joyY=0;$('knob').style.transform=$('joy').style.transform='';}
/* movement for one simulation step; a dash press is consumed once */
export function readInput(){
  move.ix=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+joyX;
  move.iz=(keys.KeyS||keys.ArrowDown?1:0)-(keys.KeyW||keys.ArrowUp?1:0)+joyY;
  move.tuck=!!(keys.ShiftLeft||keys.ShiftRight||touchTuck);
  move.dash=dashReq;dashReq=false;
  return move;
}
function setTouch(v){touchOn=v;$('touch').style.display=v?'block':'none';}
export const toggleTouch=()=>setTouch(!touchOn);
/* A touch on the ring steers from its centre. A touch that misses it steers from where the thumb
   landed, and the ring follows: only up and right of home, so it is never pushed off the screen. */
function joyStart(e){
  $('joy').style.transform='';
  const r=$('joy').getBoundingClientRect(),h=r.width/2,x=r.left+h,y=r.top+h,missed=Math.hypot(e.clientX-x,e.clientY-y)>h;
  grip.x=missed?e.clientX:x;grip.y=missed?e.clientY:y;grip.size=r.width;
  if(missed)$('joy').style.transform=`translate(${Math.max(0,e.clientX-x)}px,${Math.min(0,e.clientY-y)}px)`;
  joyMove(e);
}
function joyMove(e){
  const full=grip.size*.375,travel=grip.size*.317;let x=(e.clientX-grip.x)/full,y=(e.clientY-grip.y)/full;
  const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}joyX=x;joyY=y;$('knob').style.transform=`translate(${x*travel}px,${y*travel}px)`;
}
export function initInput({togglePause,toggleMute,restart}){
window.addEventListener('keydown',e=>{
  if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();
  keys[e.code]=true;if(e.repeat)return;
  if(e.code==='Space')dashReq=true;
  if(e.code==='KeyP'||e.code==='Escape')togglePause();
  if(e.code==='KeyM')toggleMute();
  if(e.code==='Enter'&&G.mode==='over')restart();
});
window.addEventListener('keyup',e=>keys[e.code]=false);
window.addEventListener('blur',()=>{clearInput();if(G.mode==='play')togglePause();});
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){if(G.mode==='play')togglePause();suspendAudio();}
  else resumeAudio();
});
if(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches)setTouch(true);
window.addEventListener('touchstart',()=>{if(!touchOn)setTouch(true);},{once:true,passive:true});
$('stick').addEventListener('pointerdown',e=>{joyId=e.pointerId;$('stick').setPointerCapture(joyId);joyStart(e);});
$('stick').addEventListener('pointermove',e=>{if(e.pointerId===joyId)joyMove(e);});
for(const ev of['pointerup','pointercancel','lostpointercapture'])$('stick').addEventListener(ev,e=>{if(e.pointerId===joyId)releaseStick();});
$('bDash').addEventListener('pointerdown',()=>dashReq=true);
$('bTuck').addEventListener('pointerdown',e=>{touchTuck=true;$('bTuck').setPointerCapture(e.pointerId);});
for(const ev of['pointerup','pointercancel','lostpointercapture'])$('bTuck').addEventListener(ev,()=>touchTuck=false);
}
