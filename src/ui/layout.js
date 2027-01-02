/* fit the interface to the screen, and fit it again whenever the screen changes */
import {clamp} from '../engine/util.js';

/* sizes come from the short side, so a phone keeps its sizes when it is turned */
function fit(){
  const w=window.innerWidth||1,h=window.innerHeight||1,s=Math.min(w,h),m=clamp(Math.round(s*.02),10,24),st=document.documentElement.style;
  st.setProperty('--m',m+'px');
  st.setProperty('--u',Math.min(clamp(s/720,.72,1.2),(w-3*m)/500).toFixed(3)); /* the two top panels are 500px wide */
  st.setProperty('--c',clamp(.9+(s-390)*.00063,.82,1.2).toFixed(3));
}
export function initLayout(onChange){
  const apply=()=>{fit();onChange();};
  let later=0;
  /* iOS can still report the old size right after a rotation, so measure a second time */
  const changed=()=>{apply();clearTimeout(later);later=setTimeout(apply,350);};
  window.addEventListener('resize',changed);window.addEventListener('orientationchange',changed);
  if(window.visualViewport)window.visualViewport.addEventListener('resize',changed);
  /* a pinch-zoomed page would push the controls off screen (Safari ignores user-scalable=no) */
  for(const type of['gesturestart','gesturechange'])document.addEventListener(type,e=>e.preventDefault(),{passive:false});
  apply();
}
