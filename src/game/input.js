/* keyboard, joystick and touch buttons */
import {$} from '../engine/util.js';
import {suspendAudio,resumeAudio} from '../engine/audio.js';
import {G} from './state.js';

export const keys={};
let dashReq=false,joyX=0,joyY=0,touchTuck=false,touchOn=false,joyId=null;
const move={ix:0,iz:0,tuck:false,dash:false};
export function clearInput(){for(const k in keys)delete keys[k];dashReq=false;joyX=joyY=0;joyId=null;touchTuck=false;$('knob').style.transform='';}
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
function joyMove(e){
  const r=$('joy').getBoundingClientRect();let x=(e.clientX-r.left-r.width/2)/45,y=(e.clientY-r.top-r.height/2)/45;
  const m=Math.hypot(x,y);if(m>1){x/=m;y/=m;}joyX=x;joyY=y;$('knob').style.transform=`translate(${x*38}px,${y*38}px)`;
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
$('joy').addEventListener('pointerdown',e=>{joyId=e.pointerId;$('joy').setPointerCapture(joyId);joyMove(e);});
$('joy').addEventListener('pointermove',e=>{if(e.pointerId===joyId)joyMove(e);});
for(const ev of['pointerup','pointercancel','lostpointercapture'])$('joy').addEventListener(ev,()=>{joyId=null;joyX=joyY=0;$('knob').style.transform='';});
$('bDash').addEventListener('pointerdown',()=>dashReq=true);
$('bTuck').addEventListener('pointerdown',e=>{touchTuck=true;$('bTuck').setPointerCapture(e.pointerId);});
for(const ev of['pointerup','pointercancel','lostpointercapture'])$('bTuck').addEventListener(ev,()=>touchTuck=false);
}
