/* time of day: colour presets, sun and moon paths, the shared environment */
import {clamp,lerp} from '../engine/util.js';
import {tod} from './state.js';

const lin=(h,k=1)=>[Math.pow((h>>16&255)/255,2.2)*k,Math.pow((h>>8&255)/255,2.2)*k,Math.pow((h&255)/255,2.2)*k];
export const PH=[
 {n:'MORNING',zen:lin(0x4f86c8),hor:lin(0xf2c6ac),glow:lin(0xffb68a),sunCol:lin(0xffc592,3.2),skyAmb:lin(0x9fb4dc,.85),gndAmb:lin(0xb48e6c,.55),
  cloudLit:lin(0xfff0e6),cloudDark:lin(0x9a8fa6),shallow:lin(0x2fa89c),deep:lin(0x0e3f66),fill:lin(0xffe0c8,.5),disc:lin(0xffd0a0,16),moonGlow:lin(0),
  cover:.5,exposure:.9,haze:.002,hfog:.008,mist:.035,stars:0,rayK:.22,sa:-.36,se:.17,ma:-.75,me:-.2},
 {n:'AFTERNOON',zen:lin(0x1c6fd0),hor:lin(0xaed7f2),glow:lin(0xfff2d8,.5),sunCol:lin(0xfff1de,2.3),skyAmb:lin(0xa8caf5,.9),gndAmb:lin(0xb49a72,.55),
  cloudLit:lin(0xffffff),cloudDark:lin(0x9fb2c8),shallow:lin(0x18b8b0),deep:lin(0x07418a),fill:lin(0xdfe8ff,.3),disc:lin(0xfff6e0,22),moonGlow:lin(0),
  cover:.55,exposure:.8,haze:.0018,hfog:.005,mist:.025,stars:0,rayK:.15,sa:.2,se:.55,ma:-.6,me:-.2},
 {n:'EVENING',zen:lin(0x3c3a72),hor:lin(0xe8854c),glow:lin(0xff7a30,1.15),sunCol:lin(0xffa65c,3.7),skyAmb:lin(0x8f7fb8,.8),gndAmb:lin(0x9a6650,.5),
  cloudLit:lin(0xff9f72),cloudDark:lin(0x44315a),shallow:lin(0x2e7c84),deep:lin(0x152a55),fill:lin(0xffc8a0,.65),disc:lin(0xffb060,16),moonGlow:lin(0x8090c0,.12),
  cover:.5,exposure:.9,haze:.002,hfog:.008,mist:.032,stars:.12,rayK:.28,sa:.34,se:.075,ma:-.4,me:.215},
 {n:'NIGHT',zen:lin(0x060c24),hor:lin(0x203660),glow:lin(0x5a78b8,.35),sunCol:lin(0x8fabf0,1.35),skyAmb:lin(0x5570b8,.5),gndAmb:lin(0x2c3050,.4),
  cloudLit:lin(0x3a4a76),cloudDark:lin(0x0c1230),shallow:lin(0x14506e),deep:lin(0x04122e),fill:lin(0x8fa8e8,.4),disc:lin(0),moonGlow:lin(0x6a80c0,.3),
  cover:.56,exposure:1.55,haze:.0022,hfog:.009,mist:.03,stars:1,rayK:0,sa:.3,se:-.3,ma:-.22,me:.19}
];
const VECS=['zen','hor','glow','sunCol','skyAmb','gndAmb','cloudLit','cloudDark','shallow','deep','fill','disc','moonGlow'];
const NUMS=['cover','haze','hfog','mist','stars','rayK'];
export const env={time:0,shore:-40,exposure:1,center:{x:0,y:0,z:0},points:new Float32Array(8),sea:null,
  sunPos:new Float32Array(3),moonPos:new Float32Array(3),glintPos:new Float32Array(3),glintCol:new Float32Array(3),lightDir:new Float32Array([0,1,0])};
for(const k of VECS)env[k]=new Float32Array(3);for(const k of NUMS)env[k]=0;
const sunL=new Float32Array(3),moonL=new Float32Array(3);
function skyDir(o,az,el){o[0]=Math.sin(az)*Math.cos(el);o[1]=Math.sin(el);o[2]=-Math.cos(az)*Math.cos(el);return o;}
export function applySky(dt){
  const i=Math.floor(tod)%4,a=PH[i],b=PH[(i+1)%4],f=tod-Math.floor(tod),t=f*f*(3-2*f);
  for(let k=0;k<VECS.length;k++){const n=VECS[k],o=env[n],x=a[n],y=b[n];o[0]=lerp(x[0],y[0],t);o[1]=lerp(x[1],y[1],t);o[2]=lerp(x[2],y[2],t);}
  for(let k=0;k<NUMS.length;k++){const n=NUMS[k];env[n]=lerp(a[n],b[n],t);}
  env.exposure+=(lerp(a.exposure,b.exposure,t)-env.exposure)*Math.min(1,dt*1.5);
  const sa=lerp(a.sa,b.sa,t),se=lerp(a.se,b.se,t),ma=lerp(a.ma,b.ma,t),me=lerp(a.me,b.me,t),night=clamp((.02-se)/.1,0,1),moon=night>.5;
  skyDir(env.sunPos,sa,se);skyDir(env.moonPos,ma,me);
  /* key light follows the visible sun or moon, never flatter than .16 rad */
  skyDir(sunL,sa,Math.max(se,.16));skyDir(moonL,ma,Math.max(me,.16));
  const x=lerp(sunL[0],moonL[0],night),y=lerp(sunL[1],moonL[1],night),z=lerp(sunL[2],moonL[2],night),m=Math.sqrt(x*x+y*y+z*z)||1;
  env.lightDir[0]=x/m;env.lightDir[1]=y/m;env.lightDir[2]=z/m;
  skyDir(env.glintPos,moon?ma:sa,Math.max(moon?me:se,.05));
  for(let k=0;k<3;k++)env.glintCol[k]=env.sunCol[k]*(moon?1.2:1);
}
