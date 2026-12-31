/* ghost crabs */
import * as E from '../engine/index.js';
import {TAU} from '../engine/math.js';
import {rand,clamp,lerp} from '../engine/util.js';
import {SFX} from '../engine/audio.js';
import {HALF} from './config.js';
import {G,crabs,turtles} from './state.js';
import {groundY} from './terrain.js';
import {scene} from './view.js';
import {M4x,ORIGIN,ONE,LOW,TS,TL,PLANE,build,share,speck,decal} from './models.js';
import {vulnerable,hurt,throwTurtle} from './turtles.js';

export const crabMat=M4x({kind:6,cast:true,rough:.62,sss:.15,fill:.3}), crabEye=M4x({rough:.05,fill:.3,cast:true});
const sgnPow=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p);
const CRAB=(()=>{
  const shellG=E.surfP(30,16,(u,v)=>{
    const a=u*TAU,t=v*Math.PI,w=sgnPow(Math.sin(t),.8),cy=sgnPow(Math.cos(t),.85);
    const x=sgnPow(Math.cos(a),.72)*w*.62,z=sgnPow(Math.sin(a),.72)*w*.44;
    let y=cy*(cy>0?.27:.17);
    if(cy>0)y+=.013*Math.sin(x*23)*Math.sin(z*19)+.028*Math.exp(-Math.pow(Math.abs(x)-.2,2)/.007-z*z/.035)-.018*Math.exp(-x*x/.0016);
    return[x*(1-.12*Math.max(0,-z)/.44),y+.6,z];
  },(u,v,p)=>[p[0],(p[1]-.6)*3,p[2]]);
  const parts=[[shellG,ORIGIN,ONE,speck(0xb0723c,0x7e4a26,.22)],[TS,[0,.5,.06],[.5,.16,.36],0xcfae7c]];
  for(const s of[-1,1])parts.push([E.tube([[s*.03,.62,.44],[s*.075,.54,.47],[s*.085,.45,.43]],[.048,.042,.02],7),ORIGIN,ONE,0xa26a3c]);
  for(const s of[-1,1])parts.push([E.tube([[s*.19,.76,.3],[s*.212,.93,.33],[s*.226,1.02,.34]],[.056,.042,.038],7),ORIGIN,ONE,0xb07844]);
  const eyes=build([-1,1].map(s=>[TL,[s*.228,1.1,.345],[.064,.102,.064],0x24180d]));
  const half=side=>{
    const S=side>0?1.3:.98;
    return{
      leg:share(build([
        [E.tube([[0,0,0],[side*.2,.19,0],[side*.39,.3,0]],[.072,.084,.05],7),ORIGIN,ONE,0xc48a55],
        [E.tube([[side*.39,.3,0],[side*.62,.11,0],[side*.73,-.12,0]],[.05,.055,.033],7),ORIGIN,ONE,0xcb9662],
        [E.tube([[side*.73,-.12,0],[side*.81,-.34,0],[side*.8,-.53,0]],[.032,.018,.002],6),ORIGIN,ONE,0x8a5a33],
        [LOW,[side*.39,.3,0],[.057,.057,.057],0xa46c3f]])),
      arm:share(build([[E.tube([[0,0,0],[side*.24,.07,.16],[side*.4,.18,.42]],[.09,.108,.074],9),ORIGIN,ONE,speck(0xb47843,0x925a2e,.15)]])),
      hand:share(build([[E.tube([[0,0,-.13*S],[0,.005*S,-.02*S],[0,0,.14*S],[0,-.035*S,.29*S],[0,-.07*S,.4*S]],[.07*S,.17*S,.19*S,.14*S,.085*S],11),ORIGIN,[.62,1,1],speck(0xb89364,0xa67e4f,.07)],
        [E.tube([[0,-.08*S,.34*S],[0,-.12*S,.52*S],[0,-.085*S,.68*S],[0,-.02*S,.75*S]],[.078*S,.048*S,.024*S,.002],8),ORIGIN,[.7,1,1],0xc7ab7c]])),
      jaw:share(build([[E.tube([[0,0,0],[0,.055*S,.2*S],[0,.02*S,.39*S],[0,-.075*S,.49*S]],[.072*S,.052*S,.028*S,.002],8),ORIGIN,[.7,1,1],0xc7ab7c]])),
      S
    };
  };
  return{body:share(build(parts)),eyes:share(eyes),sides:{'-1':half(-1),'1':half(1)}};
})();
export function makeCrab(){
  const g=new E.Node(),legs=[],claws=[];
  g.add(new E.Mesh(CRAB.body,crabMat),new E.Mesh(CRAB.eyes,crabEye));
  const ao=decal(PLANE,0,{shape:4,multiply:true,opacity:.68},g);ao.position.y=.025;ao.rotation.x=-Math.PI/2-.045;ao.scale.set(2.1,1.6,1);
  for(const side of[-1,1])for(let i=0;i<4;i++){
    const leg=new E.Node();leg.position.set(side*.48,.52,.18-i*.19);leg.rotation.y=side*(i-1.2)*.25;
    leg.add(new E.Mesh(CRAB.sides[side].leg,crabMat));g.add(leg);legs.push(leg);
  }
  for(const side of[-1,1]){
    const P=CRAB.sides[side],arm=new E.Node();arm.position.set(side*.5,.58,.3);
    arm.add(new E.Mesh(P.arm,crabMat));
    const hand=new E.Node();hand.position.set(side*.4,.18,.42);hand.rotation.y=-side*1.15;
    hand.add(new E.Mesh(P.hand,crabMat));
    const jaw=new E.Node();jaw.position.set(0,.085*P.S,.27*P.S);
    jaw.add(new E.Mesh(P.jaw,crabMat));
    hand.add(jaw);arm.add(hand);g.add(arm);claws.push({arm,jaw,side});
  }
  g.scale.set(1.15,1.15,1.15);scene.add(g);
  return{g,legs,claws};
}
export function syncCrabs(a){
  for(let i=0;i<crabs.length;i++){const c=crabs[i],x=lerp(c.px,c.x,a);c.g.position.set(x,groundY(x,c.z),c.z);}
}
export function updateCrabs(dt){
  for(const c of crabs){
    c.cool=Math.max(0,c.cool-dt);
    const busy=c.victim!==null;
    if(!busy){c.x+=c.dir*c.speed*dt;if(Math.abs(c.x)>HALF){c.x=clamp(c.x,-HALF,HALF);c.dir*=-1;}}
    const y=groundY(c.x,c.z);let near=false;
    if(!busy&&c.cool<=0)for(const t of turtles){
      if(t.state!=='walk')continue;
      const dx=t.x-c.x,dz=t.z-(c.z+.55),d=dx*dx+dz*dz;
      if(d<5)near=true;
      if(d<1.1&&vulnerable(t)){
        SFX.snap();
        if(t.isPlayer&&t.tuck){c.cool=1.6;t.inv=.8;throwTurtle(t,c.dir*.8,1.6,.5);}
        else{c.victim=t;c.hold=.45;t.state='held';t.tuck=false;t.dashT=0;hurt(t,15);}
        break;
      }
    }
    if(c.victim){
      const t=c.victim;c.hold-=dt;
      const u=1-clamp(c.hold/.45,0,1);
      t.x=c.x+.75;t.z=c.z+.8;t.lift=.3+u*1.2;t.y=groundY(t.x,t.z)+t.lift;t.spin+=dt*4;
      if(c.hold<=0){throwTurtle(t,(Math.random()<.5?-1:1)*rand(3,5),rand(4,6),rand(.5,3.5));c.victim=null;c.cool=2.2;}
    }
    c.g.position.set(c.x,y,c.z);
    c.legs.forEach((l,i)=>l.rotation.z=busy?0:Math.sin(G.clock*14+i*1.7)*.16);
    c.claws.forEach(k=>{
      const raise=c.victim&&k.side>0?-.9*(1-c.hold/.45)-.2:near?-.35:Math.sin(G.clock*3+k.side)*.08;
      k.arm.rotation.x=raise*.6;k.arm.rotation.z=-raise*k.side*.8;k.jaw.rotation.x=c.victim?0:near?-.7:-.3;
    });
  }
}
