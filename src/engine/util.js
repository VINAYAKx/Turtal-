/* small helpers shared by the engine, game and UI layers */
export const $=id=>document.getElementById(id);
export const isTouch=!!(window.matchMedia&&window.matchMedia('(pointer:coarse)').matches);
export const rand=(a,b)=>a+Math.random()*(b-a), clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
