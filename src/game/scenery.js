/* rocks, shells, driftwood, dune grass and palm trees */
import * as E from '../engine/index.js';
import {TAU} from '../engine/math.js';
import {rand,lerp} from '../engine/util.js';
import {HALF} from './config.js';
import {L} from './state.js';
import {groundY} from './terrain.js';
import {M4x,tmpO,tmpC,ORIGIN,ONE,LOW,PLANE,build} from './models.js';

const propMat=M4x({cast:true,rough:.75}), stoneMat=M4x({rough:.6}), glassMat=M4x({rough:.06}),
  shellsMat=M4x({kind:11,rough:.34,sss:.4}), starMat=M4x({kind:6,rough:.6}), kelpMat=M4x({kind:9,rough:.3,sss:.7,twoSided:true}),
  woodMat=M4x({kind:7,cast:true,rough:.88}), grassMat=M4x({kind:9,rough:.65,sss:.9,twoSided:true,cast:true}),
  frondMat=M4x({kind:9,rough:.48,sss:.8,twoSided:true,cast:true}), trunkMat=M4x({kind:10,cast:true,rough:.92}),
  cocoMat=M4x({cast:true,rough:.55}), rockMat=M4x({kind:8,cast:true,rough:.85}), propAO=M4x({kind:4,shape:4,transparent:true,multiply:true,opacity:.55});

/* prop geometry is built once and instanced per stage */
function blob(seed,amp,flat,nu=12,nv=8){
  return E.surfP(nu,nv,(u,v)=>{
    const a=u*TAU,t=v*Math.PI,x=-Math.cos(a)*Math.sin(t),y=Math.cos(t),z=Math.sin(a)*Math.sin(t);
    const r=1+amp*(Math.sin(2.3*x+seed)*Math.sin(2.9*y+seed*1.7)+.55*Math.sin(5.3*z+seed*2.3)*Math.sin(4.7*x+y*3.1)+.3*Math.sin(9.1*y+z*7.7+seed));
    return[x*r,Math.max(y*r,flat),z*r];
  },(u,v,p)=>p);
}
/* alpha card: vertex colour = (type + u, v, wind flex) */
function card(o,nu,nv,type,P,flex){
  const vert=(i,j)=>{
    const u=i/nu,v=j/nv,a=P(u,v),b=P(Math.min(u+.01,1),v),c=P(Math.max(u-.01,0),v),d=P(u,Math.min(v+.01,1)),e=P(u,Math.max(v-.01,0));
    const ux=b[0]-c[0],uy=b[1]-c[1],uz=b[2]-c[2],vx=d[0]-e[0],vy=d[1]-e[1],vz=d[2]-e[2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,k=(ny<0?-1:1)/(Math.hypot(nx,ny,nz)||1);
    return[a[0],a[1],a[2],nx*k,ny*k,nz*k,type+.001+u*.998,v,flex?flex(u,v):0];
  };
  const put=q=>{o.p.push(q[0],q[1],q[2]);o.n.push(q[3],q[4],q[5]);o.c.push(q[6],q[7],q[8]);};
  const tri=(a,b,c)=>{
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];
    const s=(uy*vz-uz*vy)*a[3]+(uz*vx-ux*vz)*a[4]+(ux*vy-uy*vx)*a[5];
    put(a);put(s<0?c:b);put(s<0?b:c);
  };
  for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const A=vert(i,j),B=vert(i+1,j),C=vert(i,j+1),D=vert(i+1,j+1);tri(A,B,C);tri(B,D,C);}
}
const cards=fill=>{const o={p:[],n:[],c:[]};fill(o);return E.geom(o.p,o.n,o.c);};
const stoneGeo=[0x8f8a84,0x6a5b52,0x3f9a78,0x4c8cbc].map((c,i)=>build([[blob(i*2+1,i<2?.22:.12,-.5),ORIGIN,[.17,.095,.14],c]]));
const shellGeo=build([[E.surfP(26,5,(u,v)=>{const a=u*TAU,t=v*Math.PI/2,r=Math.sin(t)*(1+.08*Math.abs(Math.sin(a*11))*v);return[Math.cos(a)*r*.17,Math.cos(t)*.07*(1+.25*Math.cos(a)),Math.sin(a)*r*.15];},
  (u,v,p)=>[p[0],.6,p[2]]),ORIGIN,ONE,(x,y,z)=>Math.floor((Math.atan2(z,x)+4)*3.5)%2?0xf5e9d6:0xdfae96]]);
const starGeo=build([0,1,2,3,4].map(i=>{const a=i/5*TAU,c=Math.cos(a),s=Math.sin(a);
  return[E.tube([[0,.03,0],[c*.12,.032,s*.12],[c*.25,.014,s*.25],[c*.31,.008,s*.31]],[.072,.042,.018,.003],7),ORIGIN,[1,.6,1],0xc96c3c];}));
const weedGeo=cards(o=>{for(let k=0;k<7;k++){const a=rand(0,TAU),len=rand(.3,.65),bend=rand(-.6,.6),ph=rand(0,6);
  card(o,1,7,3,(u,v)=>{const r=v*len,g=a+bend*v,w=(u-.5)*.11*(1-.5*v);return[Math.cos(g)*r-Math.sin(g)*w,.012+.016*Math.abs(Math.sin(v*8+ph))+k*.002,Math.sin(g)*r+Math.cos(g)*w];});}});
const woodGeo=build([
  [E.tube([[-.85,0,0],[-.45,.03,.04],[0,0,0],[.4,.02,-.05],[.82,-.01,0]],[.072,.112,.098,.094,.058],10),ORIGIN,ONE,0x9c8a74],
  [E.tube([[.2,.02,-.03],[.36,.12,.14],[.46,.2,.26]],[.052,.03,.008],6),ORIGIN,ONE,0x8b775f],
  [E.tube([[-.35,.03,.02],[-.46,.1,-.14],[-.5,.13,-.3]],[.044,.026,.006],6),ORIGIN,ONE,0x8b775f],
  [LOW,[-.85,0,0],[.03,.074,.074],0xcbb496],[LOW,[.82,-.01,0],[.028,.06,.06],0xcbb496]]);
const tuftGeo=cards(o=>{for(let k=0;k<15;k++){const a=rand(0,TAU),r=rand(0,.22),bx=Math.cos(a)*r,bz=Math.sin(a)*r,g=a+rand(-.6,.6),dx=Math.cos(g),dz=Math.sin(g),h=rand(.42,.95),lean=rand(.12,.55),w=rand(.042,.068);
  card(o,1,4,1,(u,v)=>{const s=(u-.5)*w;return[bx+dx*lean*v*v-dz*s,h*v*(1-.55*v*v*lean),bz+dz*lean*v*v+dx*s];},(u,v)=>v*v*.55);}});
const oatGeo=cards(o=>{for(let k=0;k<6;k++){const bx=rand(-.18,.18),bz=rand(-.18,.18),g=rand(0,TAU),dx=Math.cos(g),dz=Math.sin(g),h=rand(.95,1.5),lean=rand(.12,.45);
  card(o,1,8,2,(u,v)=>{const s=(u-.5)*.13;return[bx+dx*lean*v*v-dz*s,h*v-lean*.4*v*v*v,bz+dz*lean*v*v+dx*s];},(u,v)=>v*v*.7);}});
const trunkGeo=(()=>{const pts=[],rad=[];for(let i=0;i<=22;i++){const t=i/22;pts.push([t*t*1.12,t*4.5,0]);rad.push((.21-.085*t)*(1+(i%2?.1:0))*(1+.55*Math.pow(1-t,8)));}
  return build([[E.tube(pts,rad,9),ORIGIN,ONE,0x9a7a52]]);})();
const frondGeo=cards(o=>{
  const frond=(a,len,rise,droop)=>{const c=Math.cos(a),s=Math.sin(a);
    card(o,4,9,0,(u,v)=>{const r=v*len,w=(u-.5)*1.1,y=4.5+rise*Math.sin(v*Math.PI*.62)-droop*v*v-Math.abs(u-.5)*.55*Math.sin(v*Math.PI);
      return[1.12+c*r-s*w,y,s*r+c*w];},(u,v)=>.34+v*v*.85+Math.abs(u-.5)*.25);};
  for(let i=0;i<9;i++)frond(i/9*TAU+rand(-.2,.2),rand(2.3,2.9),rand(.7,1.15),rand(1.1,1.7));
  for(let i=0;i<5;i++)frond(i/5*TAU+.4,rand(1.8,2.3),.3,rand(1.6,2.2));
});
const cocoGeo=build([0,1,2,3].map(i=>[LOW,[1.12+Math.cos(i*1.7)*.17,4.3-(i%2)*.08,Math.sin(i*1.7)*.17],[.13,.16,.13],i%2?0x5f5a24:0x7a5226]));
const rockGeo=[build([[blob(3,.3,-.35,20,13),ORIGIN,[1,.66,.85],0x6e655c]]),build([[blob(8,.34,-.35,20,13),ORIGIN,[.75,1.05,.7],0x625a52]])];

let target=null; /* the level node being filled */
/* instanced props; occ=[w,d] adds a soft contact-occlusion decal under each one */
const aoNode=new E.Node();
function scatter(geo,n,fn,mat,occ){
  const m=new E.Instanced(geo,mat||propMat,n),ao=occ?new E.Instanced(PLANE,propAO,n):null;
  for(let i=0;i<n;i++){
    fn(tmpO,i);tmpO.updateMatrix();m.setMatrixAt(i,tmpO.matrix);
    if(ao){const p=tmpO.position,s=tmpO.scale.x;aoNode.position.set(p.x,groundY(p.x,p.z)+.02,p.z);aoNode.rotation.set(-Math.PI/2-.045,0,tmpO.rotation.y);aoNode.scale.set(s*occ[0],s*occ[1],1);aoNode.updateMatrix();ao.setMatrixAt(i,aoNode.matrix);}
  }
  target.add(m);if(ao)target.add(ao);return m;
}
const tint=(m,lo,hi)=>{for(let i=0;i<m.count;i++){const v=rand(lo,hi);m.setColorAt(i,tmpC.setRGB(v,v,v));}return m;};
function onSand(o,lift,s,xr){const x=rand(-(xr||HALF+6),xr||HALF+6),z=rand(-L+3,9);o.position.set(x,groundY(x,z)+lift,z);o.rotation.set(0,rand(0,TAU),0);o.scale.set(s,s,s);}
function onDune(o,zMin,inner){const x=(Math.random()<.5?-1:1)*(HALF+inner+Math.pow(Math.random(),1.5)*14),z=rand(-L+zMin,16);o.position.set(x,groundY(x,z)-.04,z);o.rotation.set(0,rand(0,TAU),0);const s=rand(.8,1.45);o.scale.set(s,s,s);}
function onShore(o,i){
  const side=i%2?1:-1,low=i<10,x=side*(HALF+2+Math.pow(Math.random(),1.6)*(low?5:11)),z=low?-L+rand(-.5,6.5):rand(-L+7,12),s=low?rand(.55,1.3):rand(.25,.95);
  o.position.set(x,groundY(x,z)+s*.04,z);o.rotation.set(rand(-.15,.15),rand(0,TAU),rand(-.15,.15));o.scale.set(s,s,s);
}
export function addScenery(level){
  target=level;
  tint(scatter(stoneGeo[0],80,o=>onSand(o,.02,rand(.3,1.15)),stoneMat,[.46,.4]),.75,1.1);
  tint(scatter(stoneGeo[1],70,o=>onSand(o,.012,rand(.18,.65)),stoneMat),.75,1.15);
  scatter(stoneGeo[2],18,o=>onSand(o,.016,rand(.35,.65),9),glassMat);
  scatter(stoneGeo[3],12,o=>onSand(o,.016,rand(.3,.6),9),glassMat);
  scatter(shellGeo,60,o=>onSand(o,.004,rand(.4,1.05)),shellsMat,[.42,.38]);
  scatter(starGeo,8,o=>onSand(o,.004,rand(.7,1.1),10),starMat,[.66,.66]);
  scatter(weedGeo,34,o=>onSand(o,.004,rand(.6,1.2)),kelpMat);
  scatter(woodGeo,16,o=>onSand(o,.07,rand(.55,1.25)),woodMat,[2,.5]);
  tint(scatter(tuftGeo,170,o=>onDune(o,9,2.2),grassMat),.75,1.15);
  tint(scatter(oatGeo,80,o=>onDune(o,11,3),grassMat),.8,1.1);
  const palms=[];
  for(let i=0;i<16;i++){const side=i%2?1:-1,x=side*(HALF+7+rand(0,9)),z=lerp(-L+8,8,(i>>1)/7)+rand(-2,2);palms.push([x,groundY(x,z)-.2,z,side>0?Math.PI+rand(-.6,.6):rand(-.6,.6),rand(.8,1.25)]);}
  const palm=(o,i)=>{const p=palms[i];o.position.set(p[0],p[1],p[2]);o.rotation.set(0,p[3],0);o.scale.set(p[4],p[4],p[4]);};
  scatter(trunkGeo,16,palm,trunkMat);scatter(frondGeo,16,palm,frondMat);scatter(cocoGeo,16,palm,cocoMat);
  tint(scatter(rockGeo[0],26,onShore,rockMat,[2.3,2.1]),.8,1.15);
  tint(scatter(rockGeo[1],18,onShore,rockMat,[1.8,1.8]),.8,1.15);
}
