/* white-bellied sea eagles */
import * as E from '../engine/index.js';
import {TAU} from '../engine/math.js';
import {rand,clamp,lerp} from '../engine/util.js';
import {SFX} from '../engine/audio.js';
import {G,L,turtles,eagles,player} from './state.js';
import {groundY} from './terrain.js';
import {scene} from './view.js';
import {M4x,ORIGIN,ONE,TS,TL,PLANE,build,share,paint,decal,profile} from './models.js';
import {puff} from './particles.js';
import {vulnerable,hurt,throwTurtle,kill} from './turtles.js';
import {crabEye} from './crabs.js';

const featherMat=M4x({kind:5,cast:true,rough:.62,twoSided:true,fill:.45}), wingMat=M4x({kind:5,shape:1,cast:true,rough:.58,twoSided:true,fill:.45}), beakMat=M4x({rough:.28,cast:true,fill:.4});
const EAGLE=(()=>{
  const trunk=E.surfP(20,13,(u,v)=>{const a=u*TAU,r=profile([.1,.23,.33,.35,.3,.21,.09],v);return[Math.sin(a)*r*.98,Math.cos(a)*r*.92+.02*Math.sin(v*3.14),-.56+1.28*v];},
    (u,v,p)=>[p[0],p[1],v<.05?-1:v>.95?1:0]);
  const body=[[trunk,ORIGIN,ONE,(x,y,z)=>y>.05+.05*Math.sin(z*17+x*23)&&z>-.32?0x54463a:0xefebe0],
    [E.tube([[0,.04,-.38],[0,.13,-.52],[0,.2,-.64]],[.22,.18,.15],11),ORIGIN,ONE,0xf1ede3],[TS,[0,.21,-.7],[.165,.16,.21],0xf3f0e6],
    [E.polygon([[-.13,.55],[.13,.55],[.2,.74],[-.2,.74]]),[0,.02,0],ONE,0x40362e],
    [E.polygon([[-.2,.74],[.2,.74],[.37,1.04],[.3,1.21],[.16,1.3],[0,1.34],[-.16,1.3],[-.3,1.21],[-.37,1.04]]),[0,.02,0],ONE,0xf2efe6]];
  for(const s of[-1,1])body.push([TL,[s*.135,.29,-.765],[.06,.022,.085],0xc4beb0],[TS,[s*.15,-.22,.08],[.1,.15,.13],0xe9e4d8]);
  const beak=build([[TL,[0,.205,-.865],[.074,.068,.076],0xbda96a],
    [E.tube([[0,.215,-.87],[0,.212,-.975],[0,.168,-1.04],[0,.092,-1.042]],[.072,.055,.034,.004],9),ORIGIN,ONE,(x,y,z)=>z<-1.01||y<.14?0x2b2a2c:0x8f9298],
    [E.tube([[0,.148,-.85],[0,.13,-.945],[0,.124,-.998]],[.046,.026,.006],7),ORIGIN,ONE,0x6f7176]]);
  const eyes=build([-1,1].map(s=>[TL,[s*.138,.245,-.775],[.043,.043,.043],0x2a1804]));
  const lead=s=>-.3-.2*Math.sin(Math.min(1,s*1.6)*Math.PI*.5)+.34*Math.max(0,s-.55);
  const trail=s=>.5+.05*Math.sin(s*7)-.2*s*s+.04*Math.abs(Math.sin(s*34));
  const zc=(lead(1)+trail(1))/2;
  const wing=side=>{
    const g=E.surfP(26,6,(u,v)=>{const a=lead(u);return[side*u*2.1,.085*Math.sin(v*Math.PI)*(1-.6*u)+.15*u*u-.01*v,a+(trail(u)-a)*v];},()=>[0,1,0]);
    return share(build([[paint(g,(x,y,z)=>{const s=Math.min(1,Math.abs(x)/2.1),c=(z-lead(s))/(trail(s)-lead(s));return c>.56?0x322821:c<.12?0x715b42:0x513f2e;}),ORIGIN,ONE,null]]));
  };
  /* seven fingered primaries, hinged at the wing tip */
  const tips=side=>share(build([0,1,2,3,4,5,6].map(k=>{
    const f=k/6,off=lerp(lead(1),trail(1),f)-zc,phi=-.22+f*1.02,len=.8-.34*Math.abs(f-.25);
    return[E.surfP(5,2,(u,v)=>{const w=(v-.5)*.12*(1-.75*u*u);return[side*(Math.cos(phi)*len*u-.08-Math.sin(phi)*w),.07*u*u+k*.004,off+Math.sin(phi)*len*u+Math.cos(phi)*w];},()=>[0,1,0]),ORIGIN,ONE,0x261e18];
  })));
  const feet=[];
  for(const s of[-1,1]){
    feet.push([E.tube([[s*.14,0,0],[s*.17,-.2,0],[s*.17,-.36,-.02]],[.075,.048,.042],7),ORIGIN,ONE,0xd9ae3e],
      [E.tube([[s*.17,-.36,-.02],[s*.17,-.43,.09],[s*.17,-.49,.1]],[.032,.018,.002],6),ORIGIN,ONE,0x2a1f14]);
    for(const t of[-1,0,1])feet.push([E.tube([[s*.17,-.36,-.02],[s*.17+t*.09,-.42,-.12],[s*.17+t*.13,-.445,-.2]],[.036,.028,.022],6),ORIGIN,ONE,0xd9ae3e],
      [E.tube([[s*.17+t*.13,-.445,-.2],[s*.17+t*.15,-.47,-.255],[s*.17+t*.15,-.525,-.25]],[.021,.013,.001],5),ORIGIN,ONE,0x1b140e]);
  }
  return{body:share(build(body)),beak:share(beak),eyes:share(eyes),wings:[wing(-1),wing(1)],tips:[tips(-1),tips(1)],feet:share(build(feet)),zc};
})();
const MARK=share(E.ring(.84,1,40));
export function makeEagle(){
  const g=new E.Node(),tips=[];
  g.add(new E.Mesh(EAGLE.body,featherMat),new E.Mesh(EAGLE.beak,beakMat),new E.Mesh(EAGLE.eyes,crabEye));
  const wings=EAGLE.wings.map((geo,i)=>{
    const side=i?1:-1,w=new E.Mesh(geo,wingMat);w.position.set(side*.2,.1,-.05);
    const t=new E.Mesh(EAGLE.tips[i],featherMat);t.position.set(side*2.05,.15,EAGLE.zc);w.add(t);tips.push(t);g.add(w);return w;
  });
  const feet=new E.Node(),legs=new E.Node();feet.position.set(0,-.22,.05);legs.add(new E.Mesh(EAGLE.feet,beakMat));feet.add(legs);
  g.add(feet);scene.add(g);
  const shade=decal(PLANE,0x0c0603,{shape:2,opacity:.6}),mark=decal(MARK,0xff3020,{emit:2.4});
  shade.visible=mark.visible=false;
  g.scale.set(1.15,1.15,1.15);
  return{g,wings,feet,legs,tips,shade,mark};
}
/* visual follow-through only: bend the primaries with the stroke and tuck the legs in flight */
export function syncEagles(a){
  for(let i=0;i<eagles.length;i++){
    const e=eagles[i];
    e.g.position.set(lerp(e.px,e.x,a),lerp(e.py,e.y,a),lerp(e.pz,e.z,a));
    e.tips[0].rotation.z=e.wings[0].rotation.z*.55;e.tips[1].rotation.z=e.wings[1].rotation.z*.55;
    e.legs.rotation.x=e.feet.rotation.x>1?-2.7:.9;
  }
}
function startAttack(p){
  const e=eagles.find(q=>q.state==='circle');if(!e)return;
  let target=null;
  const pBusy=eagles.some(q=>q.target===player&&q.state!=='circle');
  if(vulnerable(player)&&!player.tuck&&!pBusy&&Math.random()<.3+.3*p)target=player;
  else{const c=turtles.filter(t=>!t.isPlayer&&vulnerable(t)&&t.z>-L+4&&Math.abs(t.z-player.z)<20);if(c.length)target=c[Math.floor(Math.random()*c.length)];}
  if(!target)return;
  Object.assign(e,{state:'lock',t:0,target,tx:target.x,tz:target.z});SFX.screech();
}
const LOCK=1.1, DIVE=.35, CATCH_R=.95;
export function updateEagles(dt){
  const p=clamp(-player.z/L,0,1);
  G.eagleT-=dt;
  if(G.eagleT<=0&&G.mode==='play'){startAttack(p);G.eagleT=rand(1.8,2.8)/((1+.2*(G.stage-1))*(1+p));}
  for(const e of eagles){
    e.t+=dt;let flap=Math.sin(G.clock*5+e.a)*.4,dive=false;
    const ox=clamp(player.x*.5,-6,6)+Math.cos(e.a)*e.r, oz=player.z-13+Math.sin(e.a)*e.r*.6, oy=groundY(ox,oz)+e.alt;
    if(e.state==='circle'){
      e.a+=dt*.55;const k=Math.min(1,dt*1.5);e.x=lerp(e.x,ox,k);e.y=lerp(e.y,oy,k);e.z=lerp(e.z,oz,k);
      e.g.rotation.set(-.12,Math.atan2(Math.sin(e.a),-Math.cos(e.a)*.6),-.3);
      flap=Math.sin(G.clock*3+e.a*4)*.22;
    }else if(e.state==='lock'){
      const t=e.target;
      if((t.isPlayer&&t.tuck)||t.state!=='walk'){e.state='circle';e.target=null;e.shade.visible=e.mark.visible=false;continue;}
      if(e.t<LOCK*.55){e.tx=t.x;e.tz=t.z;}
      const u=clamp(e.t/LOCK,0,1),gy=groundY(e.tx,e.tz);
      e.shade.visible=e.mark.visible=true;
      e.shade.position.set(e.tx,gy+.06,e.tz);e.shade.scale.set(1+u*3.2,1+u*3.2,1);e.shade.material.opacity=.25+u*.4;
      e.mark.position.set(e.tx,gy+.08,e.tz);e.mark.scale.set(CATCH_R,CATCH_R,1);e.mark.material.opacity=.5+.5*Math.sin(e.t*22);
      const k=Math.min(1,dt*3.5);e.x=lerp(e.x,e.tx,k);e.y=lerp(e.y,gy+5,k);e.z=lerp(e.z,e.tz-3,k);
      e.g.rotation.set(-.32,Math.PI,0);
      if(e.t>=LOCK){e.state='dive';e.t=0;e.sx=e.x;e.sy=e.y;e.sz=e.z;}
    }else if(e.state==='dive'){
      dive=true;flap=.55;
      const u=clamp(e.t/DIVE,0,1),gy=groundY(e.tx,e.tz);
      e.x=lerp(e.sx,e.tx,u);e.y=lerp(e.sy,gy+.8,u*u);e.z=lerp(e.sz,e.tz,u);e.g.rotation.set(-.32+u*.15,Math.PI,0);
      if(u>=1)resolveDive(e);
    }else{
      dive=!!e.victim;flap=Math.sin(G.clock*9)*.6;
      e.y+=dt*4.5;e.z-=dt*3;e.x+=dt*(e.tx>0?2:-2);e.g.rotation.set(.3,0,0);
      const v=e.victim;
      if(v){v.x=e.x;v.z=e.z;v.y=e.y-.95;
        if(v.isPlayer&&v.hp>0&&e.t>.55){e.victim=null;v.lift=Math.max(0,v.y-groundY(v.x,v.z));throwTurtle(v,0,0,1.5);v.lift=Math.max(v.lift,.05);}
      }
      if(e.t>2){if(e.victim){kill(e.victim);e.victim=null;}e.state='circle';e.target=null;}
    }
    e.g.position.set(e.x,e.y,e.z);
    e.wings[0].rotation.z=-flap;e.wings[1].rotation.z=flap;
    e.feet.rotation.x=dive?-.35:1.35;
  }
}
export function resolveDive(e){
  e.shade.visible=e.mark.visible=false;
  let best=null,bd=CATCH_R*CATCH_R;
  for(const t of turtles){
    if(!vulnerable(t)||(t.isPlayer&&t.tuck))continue;
    const d=(t.x-e.tx)**2+(t.z-e.tz)**2;
    if(d<bd){bd=d;best=t;}
  }
  e.state='rise';e.t=0;
  puff(e.tx,groundY(e.tx,e.tz)+.1,e.tz,0xe0c58c,16,3,3,.09);
  if(best){e.victim=best;best.state='carried';best.tuck=false;best.dashT=0;best.lift=0;hurt(best,40);SFX.snap();if(best.isPlayer)G.shake=.3;}
}
