/* Web Audio: surf bed and synthesised effects */
import {rand} from './util.js';

let ac=null,master,noiseBuf,surfGain;
export let muted=false;
export function initAudio(){
  if(ac){if(ac.state==='suspended')ac.resume();return;}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;
  ac=new C();master=ac.createGain();master.gain.value=muted?0:.6;master.connect(ac.destination);
  noiseBuf=ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate);const d=noiseBuf.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;
  const src=ac.createBufferSource(),f=ac.createBiquadFilter();src.buffer=noiseBuf;src.loop=true;f.type='lowpass';f.frequency.value=520;
  surfGain=ac.createGain();surfGain.gain.value=.1;src.connect(f);f.connect(surfGain);surfGain.connect(master);src.start();
}
function envelope(node,vol,dur,delay){const g=ac.createGain(),t=ac.currentTime+delay;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(vol,t+.012);g.gain.exponentialRampToValueAtTime(.0001,t+dur);node.connect(g);g.connect(master);node.start(t);node.stop(t+dur+.05);}
function noise(type,freq,vol,dur,delay=0){if(!ac)return;const s=ac.createBufferSource(),f=ac.createBiquadFilter();s.buffer=noiseBuf;f.type=type;f.frequency.value=freq;s.connect(f);const g=ac.createGain(),t=ac.currentTime+delay;g.gain.setValueAtTime(vol,t);g.gain.exponentialRampToValueAtTime(.0001,t+dur);f.connect(g);g.connect(master);s.start(t,rand(0,1));s.stop(t+dur);}
function tone(type,f0,f1,vol,dur,delay=0){if(!ac)return;const o=ac.createOscillator(),t=ac.currentTime+delay;o.type=type;o.frequency.setValueAtTime(f0,t);o.frequency.exponentialRampToValueAtTime(f1,t+dur);envelope(o,vol,dur,delay);}
export const SFX={
  screech(){tone('sawtooth',2600,1500,.09,.35);tone('square',2900,1700,.04,.3,.05);tone('sawtooth',2300,1300,.06,.4,.3);},
  snap(){noise('highpass',2500,.5,.05);noise('highpass',3200,.4,.05,.08);tone('square',300,90,.12,.1);},
  boom(){tone('sine',140,35,.9,.5);noise('lowpass',900,.8,.6);},
  crackle(){for(let i=0;i<6;i++)noise('highpass',4000,.14,.03,i*.12);},
  splash(){noise('lowpass',2400,.7,.9);noise('highpass',3000,.25,.7,.1);},
  win(){[523,659,784,1047].forEach((f,i)=>tone('triangle',f,f,.25,.35,i*.14));},
  scurry(){noise('bandpass',1700,.09,.05);},
  dash(){noise('bandpass',900,.4,.22);},
  lose(){tone('triangle',420,110,.3,.9);}
};
export function setMute(m){muted=m;if(master)master.gain.value=m?0:.6;}
/* the surf bed swells with the waves */
export function setSurf(clock){if(surfGain)surfGain.gain.value=.07+.07*(1+Math.sin(clock*1.35))/2;}
export function suspendAudio(){if(ac&&ac.state==='running')ac.suspend().catch(()=>{});}
export function resumeAudio(){if(ac&&ac.state==='suspended')ac.resume().catch(()=>{});}
export const getAudio=()=>ac;
