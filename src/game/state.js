/* mutable state shared by the game systems; only this module reassigns it */
export const G={mode:'title',stage:1,t:0,clock:0,safe:0,lost:0,shake:0,endT:0,eagleT:4,blastT:3,stepT:0};
export let L=40;                        /* beach length of the current stage */
export let turtles=[], crabs=[], eagles=[], player=null;
export let todSel=-1, tod=0;            /* time of day: 0 morning .. 3 night; todSel -1 cycles */
export const setLength=v=>{L=v;};
export const setTurtles=list=>{turtles=list;player=list[0];};
export const setCrabs=list=>{crabs=list;};
export const setEagles=list=>{eagles=list;};
export const setTod=v=>{tod=v;};
export const chooseTod=v=>{todSel=v;tod=v<0?0:v;};
/* where everything stood before the current simulation step, for interpolated rendering */
export function snapshot(){
  for(let i=0;i<turtles.length;i++){const t=turtles[i];t.px=t.x;t.py=t.y;t.pz=t.z;t.pspin=t.spin;}
  for(let i=0;i<crabs.length;i++)crabs[i].px=crabs[i].x;
  for(let i=0;i<eagles.length;i++){const e=eagles[i];e.px=e.x;e.py=e.y;e.pz=e.z;}
}
/* metres left between the player and the surf */
export const distance=()=>Math.max(0,Math.ceil(player.z+L-1.3));
