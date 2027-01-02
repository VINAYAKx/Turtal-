/* WebGL2 renderer: shadow map, PBR scene, sea, particles, post */
import {M4,mul,compose,lookAt} from './math.js';
import {Instanced} from './scene.js';
import {noiseTexels,sandTexels,waterTexels} from './textures.js';
import {DEPTH_VS,DEPTH_FS,MAIN_VS,MAIN_FS} from './shaders/material.js';
import {SKY_VS,SKY_FS} from './shaders/sky.js';
import {SEA_VS,SEA_FS} from './shaders/sea.js';
import {FX_VS,FX_FS} from './shaders/fx.js';
import {POST_VS,BRIGHT_FS,BLUR_FS,RAYS_FS,COMP_FS} from './shaders/post.js';

/* mobile-safe presets; no multisampling anywhere, half-float targets on high only */
export const PRESETS={
  low:{shadow:512,taps:4,bloom:0,rays:0,mist:0,maxDpr:1,pixels:1.2e6,hdr:false,sea:[64,56]},
  medium:{shadow:1024,taps:8,bloom:1,rays:0,mist:0,maxDpr:1.25,pixels:1.8e6,hdr:false,sea:[64,56]},
  high:{shadow:1536,taps:9,bloom:2,rays:16,mist:2,maxDpr:1.5,pixels:2.3e6,hdr:true,sea:[96,84]}
};
const FXMAX=1200,IDENT=new M4().e,UNITS={uShadow:0,uNoise:1,uSand:2,uWater:3,uTex:4,uScene:4,uB1:5,uB2:6,uRays:7};
export class Renderer{
  constructor(canvas){
    const gl=canvas.getContext('webgl2',{antialias:false,alpha:false,depth:false,stencil:false,powerPreference:'high-performance'});
    if(!gl)throw new Error('WebGL 2 is not available in this browser.');
    Object.assign(this,{gl,canvas,ratio:1,q:PRESETS.high,lost:false,holders:new Set(),opaque:[],ao:[],decals:[],nO:0,nA:0,nD:0,nfx:0,T:null,shadow:null,hdr:false,canHdr:false,onLost:null,onRestored:null,onError:null});
    this.fx=new Float32Array(FXMAX*10);this.sorted=new Float32Array(FXMAX*10);this.keys=new Uint8Array(FXMAX);this.bins=new Int32Array(256);this.s1=new Float32Array(1);this.s3=new Float32Array(3);this.s4=new Float32Array(4);
    for(const k of['vp','lv','lp','lvp'])this[k]=new Float32Array(16);
    for(const k of['right','up','fwd','v3','lightView','rayCol'])this[k]=new Float32Array(3);
    this.poisson=new Float32Array(32);
    [0,9,4,13,2,11,6,15,1,8,5,12,3,10,7,14].forEach((k,i)=>{const r=Math.sqrt((k+.5)/16),a=k*2.39996323;this.poisson[i*2]=r*Math.cos(a);this.poisson[i*2+1]=r*Math.sin(a)});
    this.texels=[noiseTexels(),sandTexels(),waterTexels()];
    canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.lost=true;if(this.onLost)this.onLost()});
    canvas.addEventListener('webglcontextrestored',()=>{
      try{this.init()}catch(e){if(this.onError)this.onError(e);return}
      this.lost=false;if(this.onRestored)this.onRestored();
    });
    this.init();
  }
  init(){
    const gl=this.gl;
    for(const h of this.holders){h.gpu=null;h.kill=null}this.holders.clear();this.T=null;this.shadow=null;
    this.canHdr=this.probeHdr();this.hdr=this.canHdr&&this.q.hdr;
    this.aniso=gl.getExtension('EXT_texture_filter_anisotropic');
    this.main=this.prog(MAIN_VS,MAIN_FS);this.depth=this.prog(DEPTH_VS,DEPTH_FS);this.sky=this.prog(SKY_VS,SKY_FS);this.sea=this.prog(SEA_VS,SEA_FS);
    this.part=this.prog(FX_VS,FX_FS);this.bright=this.prog(POST_VS,BRIGHT_FS);this.blur=this.prog(POST_VS,BLUR_FS);this.rays=this.prog(POST_VS,RAYS_FS);this.comp=this.prog(POST_VS,COMP_FS);
    gl.vertexAttrib4f(3,1,0,0,0);gl.vertexAttrib4f(4,0,1,0,0);gl.vertexAttrib4f(5,0,0,1,0);gl.vertexAttrib4f(6,0,0,0,1);gl.vertexAttrib3f(7,1,1,1);
    this.texels.forEach((d,i)=>this.texture(d,i+1,256));
    this.black=this.texture(new Uint8Array([0,0,0,255]),8,1);
    this.emptyVao=gl.createVertexArray();this.inval=[gl.DEPTH_ATTACHMENT];
    this.fxVao=gl.createVertexArray();gl.bindVertexArray(this.fxVao);this.fxBuf=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.fxBuf);
    gl.bufferData(gl.ARRAY_BUFFER,this.sorted.byteLength,gl.STREAM_DRAW);
    for(const[l,n,o]of[[0,4,0],[1,4,16],[2,2,32]]){gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,n,gl.FLOAT,false,40,o);gl.vertexAttribDivisor(l,1)}
    gl.bindVertexArray(null);
    this.makeShadow();
  }
  /* half-float targets only after the extension passes a live framebuffer completeness check */
  probeHdr(){
    const gl=this.gl;
    if(import.meta.env)if(import.meta.env.DEV&&window.__FORCE_LDR)return false; /* env is absent when run unbuilt */
    if(!gl.getExtension('EXT_color_buffer_float'))return false;
    const t=gl.createTexture(),f=gl.createFramebuffer();this.bind(4,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,4,4,0,gl.RGBA,gl.HALF_FLOAT,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    const ok=gl.checkFramebufferStatus(gl.FRAMEBUFFER)===gl.FRAMEBUFFER_COMPLETE;
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.deleteFramebuffer(f);gl.deleteTexture(t);
    return ok;
  }
  prog(vs,fs){
    const gl=this.gl,p=gl.createProgram(),sh=[];
    for(const[type,src]of[[gl.VERTEX_SHADER,vs],[gl.FRAGMENT_SHADER,fs]]){const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);gl.attachShader(p,s);sh.push(s)}
    gl.linkProgram(p);
    if(!gl.getProgramParameter(p,gl.LINK_STATUS)&&!gl.isContextLost())throw new Error('Shader: '+sh.map(s=>gl.getShaderInfoLog(s)).join(' ')+gl.getProgramInfoLog(p));
    sh.forEach(s=>gl.deleteShader(s));
    const u={},n=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);
    for(let i=0;i<n;i++){const a=gl.getActiveUniform(p,i);u[a.name.replace('[0]','')]=gl.getUniformLocation(p,a.name)}
    gl.useProgram(p);for(const k in UNITS)if(u[k])gl.uniform1i(u[k],UNITS[k]);
    return{p,u};
  }
  bind(unit,tex){const gl=this.gl;gl.activeTexture(gl.TEXTURE0+unit);gl.bindTexture(gl.TEXTURE_2D,tex)}
  texture(data,unit,size){
    const gl=this.gl,t=gl.createTexture();this.bind(unit,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,data);gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    if(this.aniso&&size>1)gl.texParameterf(gl.TEXTURE_2D,this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,4);
    return t;
  }
  params(filter){const gl=this.gl;for(const[k,v]of[[gl.TEXTURE_MIN_FILTER,filter],[gl.TEXTURE_MAG_FILTER,filter],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v)}
  colorTarget(w,h){
    const gl=this.gl,t=gl.createTexture();this.bind(4,t);
    gl.texImage2D(gl.TEXTURE_2D,0,this.hdr?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,this.hdr?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);this.params(gl.LINEAR);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
    return{t,f,w,h};
  }
  targets(w,h){
    const gl=this.gl,q=this.q;
    if(this.T&&this.T.w===w&&this.T.h===h&&this.T.q===q)return this.T;
    this.freeTargets();
    const T={w,h,q,bloom:[],rays:null,scene:this.colorTarget(w,h),depth:gl.createRenderbuffer()};
    gl.bindRenderbuffer(gl.RENDERBUFFER,T.depth);gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT24,w,h);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,T.depth);
    this.T=T;
    if(this.hdr&&!gl.isContextLost()&&gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){this.hdr=this.canHdr=false;this.freeTargets();return this.targets(w,h)}
    for(let i=0;i<q.bloom;i++){const bw=Math.max(1,w>>(i+1)),bh=Math.max(1,h>>(i+1));T.bloom.push([this.colorTarget(bw,bh),this.colorTarget(bw,bh)])}
    if(q.rays)T.rays=this.colorTarget(Math.max(1,w>>2),Math.max(1,h>>2));
    return T;
  }
  freeTargets(){
    const gl=this.gl,T=this.T;if(!T)return;
    const del=c=>{gl.deleteTexture(c.t);gl.deleteFramebuffer(c.f)};
    del(T.scene);gl.deleteRenderbuffer(T.depth);T.bloom.forEach(p=>p.forEach(del));if(T.rays)del(T.rays);
    this.T=null;
  }
  makeShadow(){
    const gl=this.gl,size=Math.min(this.q.shadow,gl.getParameter(gl.MAX_TEXTURE_SIZE)||2048);
    if(this.shadow&&this.shadow.size===size)return;
    if(this.shadow){gl.deleteTexture(this.shadow.t);gl.deleteFramebuffer(this.shadow.f)}
    const t=gl.createTexture();this.bind(0,t);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);this.params(gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_COMPARE_FUNC,gl.LEQUAL);
    const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,t,0);
    this.shadow={t,f,size};
  }
  setQuality(name){this.q=PRESETS[name]||PRESETS.medium;this.hdr=this.canHdr&&this.q.hdr;if(!this.lost)this.makeShadow()}
  setSize(w,h){
    const r=Math.max(.3,Math.min(this.ratio,Math.sqrt(this.q.pixels/(w*h))));
    const c=this.canvas,W=Math.max(1,Math.round(w*r)),H=Math.max(1,Math.round(h*r));
    if(c.width!==W||c.height!==H){c.width=W;c.height=H;} /* assigning a size wipes the canvas */
    c.style.width=w+'px';c.style.height=h+'px';
  }
  vao(mesh){
    const gl=this.gl,inst=mesh instanceof Instanced,g=mesh.geometry,holder=inst?mesh:g;
    if(holder.gpu)return holder.gpu;
    const vao=gl.createVertexArray(),bufs=[];gl.bindVertexArray(vao);
    const buf=(data,usage)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,data,usage||gl.STATIC_DRAW);bufs.push(b);return b};
    const at=(loc,size,stride,off,div)=>{gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,size,gl.FLOAT,false,stride,off);if(div)gl.vertexAttribDivisor(loc,div)};
    buf(g.pos);at(0,3,0,0);buf(g.nor);at(1,3,0,0);buf(g.col||new Float32Array(g.count*3).fill(1));at(2,3,0,0);
    let mb=null,cb=null;
    if(inst){mb=buf(mesh.mats,gl.DYNAMIC_DRAW);for(let i=0;i<4;i++)at(3+i,4,64,i*16,1);cb=buf(mesh.cols,gl.DYNAMIC_DRAW);at(7,3,0,0,1);mesh.colsDirty=false}
    gl.bindVertexArray(null);
    holder.gpu={vao,mb,cb};this.holders.add(holder);
    holder.kill=()=>{gl.deleteVertexArray(vao);bufs.forEach(b=>gl.deleteBuffer(b));holder.gpu=null;holder.kill=null;this.holders.delete(holder)};
    return holder.gpu;
  }
  collect(node,parent){
    if(!node.visible)return;
    compose(node.matrix.e,node.position,node.rotation,node.scale);mul(node.world,parent,node.matrix.e);
    if(node.geometry){const t=node.material;
      if(!t.transparent)this.opaque[this.nO++]=node;else if(t.multiply)this.ao[this.nA++]=node;else this.decals[this.nD++]=node;}
    const k=node.children;for(let i=0;i<k.length;i++)this.collect(k[i],node.world);
  }
  draw(m,u){
    const gl=this.gl,h=this.vao(m);gl.bindVertexArray(h.vao);gl.uniformMatrix4fv(u.uModel,false,m.world);
    if(m instanceof Instanced){
      if(m.dirty){gl.bindBuffer(gl.ARRAY_BUFFER,h.mb);gl.bufferSubData(gl.ARRAY_BUFFER,0,m.mats);m.dirty=false}
      if(m.colsDirty){gl.bindBuffer(gl.ARRAY_BUFFER,h.cb);gl.bufferSubData(gl.ARRAY_BUFFER,0,m.cols);m.colsDirty=false}
      gl.drawArraysInstanced(gl.TRIANGLES,0,m.geometry.count,m.count);
    }else gl.drawArrays(gl.TRIANGLES,0,m.geometry.count);
  }
  lit(m){
    const gl=this.gl,u=this.main.u,t=m.material,a=this.s1,c=this.s3,q=this.s4,col=t.color;
    gl.uniform1i(u.uKind,t.kind);gl.uniform1i(u.uShape,t.shape);
    a[0]=t.opacity;gl.uniform1fv(u.uOpacity,a);c[0]=col.r;c[1]=col.g;c[2]=col.b;gl.uniform3fv(u.uColor,c);
    if(t.kind===4){q[0]=t.emit;q[1]=t.additive?1:0;q[2]=q[3]=0}else{q[0]=t.rough;q[1]=t.metal;q[2]=t.sss;q[3]=t.fill}
    gl.uniform4fv(u.uMat,q);
    if(t.twoSided||t.kind===4)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);
    this.draw(m,u);
  }
  common(u,cam,env){
    const gl=this.gl,p=cam.position;
    gl.uniform3f(u.uCam,p.x,p.y,p.z);gl.uniform3fv(u.uSunDir,env.lightDir);gl.uniform3fv(u.uSunCol,env.sunCol);
    gl.uniform3fv(u.uSkyAmb,env.skyAmb);gl.uniform3fv(u.uGndAmb,env.gndAmb);gl.uniform3fv(u.uZen,env.zen);gl.uniform3fv(u.uHor,env.hor);gl.uniform3fv(u.uGlow,env.glow);
    gl.uniform3fv(u.uSunPos,env.sunPos);gl.uniform3fv(u.uMoonPos,env.moonPos);gl.uniform3fv(u.uMoonGlow,env.moonGlow);
    gl.uniform3fv(u.uCloudLit,env.cloudLit);gl.uniform3fv(u.uCloudDark,env.cloudDark);
    gl.uniform1f(u.uTime,env.time);gl.uniform1f(u.uShore,env.shore);gl.uniform1f(u.uEnc,this.hdr?0:1);gl.uniform1f(u.uCover,env.cover);gl.uniform1f(u.uStars,env.stars);
    gl.uniform4f(u.uFog,env.haze,env.hfog,env.mist,this.q.mist);
  }
  sortFx(c){
    const n=this.nfx,f=this.fx,s=this.sorted,bins=this.bins,keys=this.keys;bins.fill(0);
    for(let i=0;i<n;i++){const o=i*10,dx=f[o]-c.x,dy=f[o+1]-c.y,dz=f[o+2]-c.z,k=255-Math.min(255,Math.sqrt(dx*dx+dy*dy+dz*dz)*6|0);keys[i]=k;bins[k]++}
    let acc=0;for(let k=0;k<256;k++){const v=bins[k];bins[k]=acc;acc+=v}
    for(let i=0;i<n;i++){const at=bins[keys[i]]++*10,o=i*10;for(let j=0;j<10;j++)s[at+j]=f[o+j]}
  }
  render(scene,cam,env){
    const gl=this.gl;
    if(this.lost||gl.isContextLost()){this.nfx=0;return}
    this.nO=this.nA=this.nD=0;this.collect(scene,IDENT);
    const W=this.canvas.width,H=this.canvas.height,T=this.targets(W,H),q=this.q,enc=this.hdr?0:1;
    const vp=mul(this.vp,cam.proj,cam.view),v=cam.view,R=this.right,U=this.up,F=this.fwd;
    R[0]=v[0];R[1]=v[4];R[2]=v[8];U[0]=v[1];U[1]=v[5];U[2]=v[9];F[0]=-v[2];F[1]=-v[6];F[2]=-v[10];
    /* ---- shadow map: follows the player, snapped to texels ---- */
    const l=env.lightDir,c=env.center,S=26,Sh=Math.min(S,Math.max(10,S*l[1]+7*Math.sqrt(Math.max(0,1-l[1]*l[1])))),size=this.shadow.size;
    lookAt(this.lv,c.x+l[0]*70,c.y+l[1]*70,c.z+l[2]*70,c.x,c.y,c.z);
    const tx=2*S/size,ty=2*Sh/size;this.lv[12]=Math.round(this.lv[12]/tx)*tx;this.lv[13]=Math.round(this.lv[13]/ty)*ty;
    const lp=this.lp;lp.fill(0);lp[0]=1/S;lp[5]=1/Sh;lp[10]=-2/139;lp[14]=-141/139;lp[15]=1;
    mul(this.lvp,lp,this.lv);
    this.bind(0,null);
    gl.bindFramebuffer(gl.FRAMEBUFFER,this.shadow.f);gl.viewport(0,0,size,size);
    gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);gl.depthMask(true);gl.disable(gl.BLEND);gl.disable(gl.CULL_FACE);
    gl.clear(gl.DEPTH_BUFFER_BIT);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1.5,2);
    const d=this.depth.u;gl.useProgram(this.depth.p);gl.uniformMatrix4fv(d.uVP,false,this.lvp);gl.uniform1f(d.uTime,env.time);
    for(let i=0;i<this.nO;i++){const m=this.opaque[i];if(m.material.cast){gl.uniform1i(d.uKind,m.material.kind);this.draw(m,d)}}
    gl.disable(gl.POLYGON_OFFSET_FILL);
    /* ---- opaque PBR ---- */
    gl.bindFramebuffer(gl.FRAMEBUFFER,T.scene.f);gl.viewport(0,0,W,H);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    this.bind(0,this.shadow.t);
    let u=this.main.u;gl.useProgram(this.main.p);this.common(u,cam,env);
    gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniformMatrix4fv(u.uLightVP,false,this.lvp);
    gl.uniform4f(u.uShadowP,.03+2*S/size,.06/(2*S),q.taps,1);gl.uniform2fv(u.uPD,this.poisson);
    gl.uniform3fv(u.uFill,env.fill);
    gl.cullFace(gl.BACK);
    for(let i=0;i<this.nO;i++)this.lit(this.opaque[i]);
    /* ---- sky fills what is left ---- */
    gl.disable(gl.CULL_FACE);gl.depthFunc(gl.LEQUAL);gl.depthMask(false);
    u=this.sky.u;gl.useProgram(this.sky.p);this.common(u,cam,env);
    const tn=Math.tan(cam.fov*Math.PI/360),v3=this.v3;
    gl.uniform3fv(u.uFwd,F);
    v3[0]=R[0]*tn*cam.aspect;v3[1]=R[1]*tn*cam.aspect;v3[2]=R[2]*tn*cam.aspect;gl.uniform3fv(u.uRight,v3);
    v3[0]=U[0]*tn;v3[1]=U[1]*tn;v3[2]=U[2]*tn;gl.uniform3fv(u.uUp,v3);
    gl.uniform3fv(u.uDisc,env.disc);
    gl.bindVertexArray(this.emptyVao);gl.drawArrays(gl.TRIANGLES,0,3);
    /* ---- contact occlusion, sea, decals ---- */
    gl.enable(gl.BLEND);gl.blendFuncSeparate(gl.DST_COLOR,gl.ZERO,gl.ZERO,gl.ONE);
    gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(-2,-4);
    gl.useProgram(this.main.p);
    for(let i=0;i<this.nA;i++)this.lit(this.ao[i]);
    gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.CULL_FACE);
    gl.blendFuncSeparate(gl.ONE,gl.ONE_MINUS_SRC_ALPHA,gl.ZERO,gl.ONE_MINUS_SRC_ALPHA);
    if(env.sea){
      gl.depthMask(true);u=this.sea.u;gl.useProgram(this.sea.p);this.common(u,cam,env);
      gl.uniform3fv(u.uSunDir,env.glintPos);gl.uniform3fv(u.uSunCol,env.glintCol);
      gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform3fv(u.uShallow,env.shallow);gl.uniform3fv(u.uDeep,env.deep);
      gl.bindVertexArray(this.vao(env.sea).vao);gl.drawArrays(gl.TRIANGLES,0,env.sea.geometry.count);
    }
    gl.depthMask(false);gl.enable(gl.POLYGON_OFFSET_FILL);gl.useProgram(this.main.p);
    for(let i=0;i<this.nD;i++)this.lit(this.decals[i]);
    gl.disable(gl.POLYGON_OFFSET_FILL);gl.disable(gl.CULL_FACE);
    /* ---- particles, back to front in one draw ---- */
    const n=this.nfx;
    if(n){
      this.sortFx(cam.position);
      u=this.part.u;gl.useProgram(this.part.p);this.common(u,cam,env);
      gl.uniformMatrix4fv(u.uVP,false,vp);gl.uniform3fv(u.uRight,R);gl.uniform3fv(u.uUp,U);
      const lv=this.lightView;lv[0]=l[0]*R[0]+l[1]*R[1]+l[2]*R[2];lv[1]=l[0]*U[0]+l[1]*U[1]+l[2]*U[2];lv[2]=-(l[0]*F[0]+l[1]*F[1]+l[2]*F[2]);
      gl.uniform3fv(u.uLightView,lv);
      gl.bindVertexArray(this.fxVao);gl.bindBuffer(gl.ARRAY_BUFFER,this.fxBuf);gl.bufferSubData(gl.ARRAY_BUFFER,0,this.sorted,0,n*10);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP,0,4,n);this.nfx=0;
    }
    /* ---- post: scene depth is finished with ---- */
    gl.disable(gl.BLEND);gl.disable(gl.DEPTH_TEST);gl.depthMask(true);
    gl.invalidateFramebuffer(gl.FRAMEBUFFER,this.inval);
    this.post(T,env,cam,tn,enc);
  }
  quad(target,w,h){const gl=this.gl;gl.bindFramebuffer(gl.FRAMEBUFFER,target);gl.viewport(0,0,w,h);gl.drawArrays(gl.TRIANGLES,0,3)}
  post(T,env,cam,tn,enc){
    const gl=this.gl,q=this.q,R=this.right,U=this.up,F=this.fwd;
    gl.bindVertexArray(this.emptyVao);
    for(let i=0;i<T.bloom.length;i++){
      const a=T.bloom[i][0],b=T.bloom[i][1];
      if(i===0){
        const u=this.bright.u;gl.useProgram(this.bright.p);this.bind(4,T.scene.t);
        gl.uniform2f(u.uTexel,.5/a.w,.5/a.h);gl.uniform1f(u.uExp,env.exposure);gl.uniform1f(u.uEnc,enc);this.quad(a.f,a.w,a.h);
      }
      const u=this.blur.u;gl.useProgram(this.blur.p);
      this.bind(4,i?T.bloom[i-1][0].t:a.t);gl.uniform2f(u.uDir,1/a.w,0);this.quad(b.f,b.w,b.h);
      this.bind(4,b.t);gl.uniform2f(u.uDir,0,1/a.h);this.quad(a.f,a.w,a.h);
    }
    let rays=0;
    if(T.rays){
      const s=env.sunPos,sz=s[0]*F[0]+s[1]*F[1]+s[2]*F[2];
      if(sz>.2&&env.rayK>.001){
        const sx=(s[0]*R[0]+s[1]*R[1]+s[2]*R[2])/sz/(tn*cam.aspect)*.5+.5,sy=(s[0]*U[0]+s[1]*U[1]+s[2]*U[2])/sz/tn*.5+.5;
        if(sx>-.3&&sx<1.3&&sy>-.3&&sy<1.4){
          rays=env.rayK*Math.min(1,(sz-.2)*2);
          const u=this.rays.u;gl.useProgram(this.rays.p);this.bind(4,T.scene.t);
          gl.uniform2f(u.uSun,sx,sy);gl.uniform1f(u.uEnc,enc);gl.uniform1i(u.uN,q.rays);this.quad(T.rays.f,T.rays.w,T.rays.h);
        }
      }
    }
    const u=this.comp.u,B=T.bloom;gl.useProgram(this.comp.p);
    this.bind(4,T.scene.t);this.bind(5,B.length?B[0][0].t:this.black);this.bind(6,B.length>1?B[1][0].t:this.black);
    this.bind(7,rays>0?T.rays.t:this.black);
    gl.uniform1f(u.uExp,env.exposure);gl.uniform1f(u.uEnc,enc);gl.uniform1f(u.uBloom,B.length);
    const rc=this.rayCol;rc[0]=env.glow[0]*rays;rc[1]=env.glow[1]*rays;rc[2]=env.glow[2]*rays;gl.uniform3fv(u.uRayCol,rc);
    this.quad(null,this.canvas.width,this.canvas.height);
    gl.bindVertexArray(null);
  }
}
