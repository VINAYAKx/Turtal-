/* in-game HUD */
import * as E from '../engine/index.js';
import {$,clamp} from '../engine/util.js';
import {NPC} from '../game/config.js';
import {G,L,player,tod,distance} from '../game/state.js';
import {camera} from '../game/view.js';
import {PH} from '../game/time-of-day.js';

const proj=new E.V3();
let hudT=0;
export function updateHud(dt){
  proj.set(player.x,player.y+.7,player.z).project(camera);
  const you=$('you'),vis=player.state!=='dead'&&player.state!=='safe'&&proj.z<1;
  you.style.display=vis?'block':'none';
  you.style.transform=`translate(${(proj.x+1)/2*window.innerWidth}px,${(1-proj.y)/2*window.innerHeight}px) translate(-50%,-100%)`;
  hudT-=dt;if(hudT>0)return;hudT=.08;
  const d=distance(),p=clamp(-player.z/(L-1.3),0,1);
  $('hp').style.width=$('yhp').style.width=player.hp+'%';$('st').style.width=player.stamina+'%';
  $('oDist').textContent=d+'m';$('yd').textContent=d+'m to Ocean';$('dist').textContent=d+'m';
  $('oStage').textContent=G.stage;$('oSafe').textContent=G.safe+' / '+(NPC+1);
  $('fill').style.width=$('pin').style.left=(p*100)+'%';
  const ph=Math.round(tod)%4;$('phase').textContent=PH[ph].n;
  const pos=(tod+.5)%4,ang=(-90+pos*45)*Math.PI/180;
  $('needle').setAttribute('x2',60+38*Math.sin(ang));$('needle').setAttribute('y2',60-38*Math.cos(ang));
  $('orb').setAttribute('cx',60+22*Math.sin(ang));$('orb').setAttribute('cy',60-22*Math.cos(ang));$('orb').setAttribute('fill',ph===3?'#dfe6ff':'#ffd34d');
  const threat=p+(G.stage-1)*.15,lv=threat<.33?0:threat<.7?1:2,al=$('alert');
  al.textContent='PREDATOR ALERT: '+['LOW','HIGH','CRITICAL'][lv];al.style.color=['#9ff0b0','#ffc65c','#ff6b5c'][lv];
}
