// Hourglass · three.js r128, classic script. One active space per renderer.
// Call space.update(dt,camera) and each animated asset's update(dt,camera)
// once per frame (seconds). Dispose an asset to detach it. Reuse the same
// space across scene rebuilds. Only dispose space at renderer teardown.
//
// Sphere: pass a stable id (string/number) in the factory options. Use
// setAreaMix({interests:6, financial:3, mental:1}) with weights or counts.
// Neuron / Note: pass {mix:{financial:.5,mental:.3,social:.2}} or call
// setAreaMix(weights). The largest share colours the body. Equal weights
// use HG.areas order. Empty mixes revert to sand (steel for a Sphere).
// Note: scale the root by 5.5. setAnchor takes a Note-local road point.
// setPages shows up to six sheets. The host owns the actual page count.
// Expressway: createHighway for each entry in .laneCurves separately.
// Curves are sampled on construction. After editing a curve, call its
// updateArcLengths() before rebuilding. Ship is suitable for an XY overlay.
(function (T) {
'use strict';
const HG = window.HG = {}, V = T.Vector3, gold = 0xe2b764, blue = 0x8fa6bd;
const cache = new Map(), labels = new Map();
function shared(key, build) {
  if (!cache.has(key)) cache.set(key, build());
  return cache.get(key);
}
function random(seed) {
  return () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
const sat = n => Math.max(0,Math.min(1,+n));
const uniforms = obj => Object.fromEntries(Object.entries(obj).map(([k,value])=>[k,{value}]));
let frameHeight=0;
const common = uniforms({clockTime:0, budget:1, noiseMap:null, skyMap:null, keyPos:new V(), detail:1, backdrop:1});
function group(name, scale=1) {
  const g = new T.Group();
  g.name=name;
  g.scale.setScalar(scale);
  g.dispose=()=>{ if(g.parent) g.parent.remove(g); };
  return g;
}
function add(g,geometry,material,scale=1,Kind=T.Mesh) {
  const m=new Kind(geometry,material);
  m.scale.setScalar(scale);
  m.name=g.name;
  g.add(m);
  return m;
}
function visual(m) { m.raycast=()=>{}; return m; }
const ball=()=>shared('ball',()=>new T.SphereGeometry(1,64,40));
const quad=()=>shared('quad',()=>new T.PlaneGeometry(2,2));
const noise=`
uniform sampler2D noiseMap;
float n(vec3 p){
 vec3 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
 vec2 uv=i.xy+vec2(37.,17.)*i.z+f.xy;
 vec2 ab=texture2D(noiseMap,(uv+.5)/256.).rg;
 return mix(ab.x,ab.y,f.z);
}
float fb(vec3 p){
 float a=.5,s=0.;
 for(int i=0;i<6;i++){s+=a*n(p);p=p.yzx*2.07+13.7;a*=.51;}
 return s;
}
`;
const output=`
#include <tonemapping_fragment>
#include <encodings_fragment>
`;
const vertex=`
varying vec3 p,w,N;
void main(){
 p=position;
 w=(modelMatrix*vec4(position,1.)).xyz;
 N=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`;
const header=`
varying vec3 p,w,N;
uniform vec3 keyPos;
uniform samplerCube skyMap;
uniform float clockTime,detail,budget,backdrop;
uniform vec4 state;
`;
function shader(id,body,options={},vs=vertex) {
  return shared(id,()=>new T.ShaderMaterial({
    uniforms:{...common,...uniforms({state:new T.Vector4()})},
    vertexShader:vs,fragmentShader:header+noise+body+output+'}',...options
  }));
}
// Per-draw state lets moving, independently raycastable objects share programs.
function bind(m,s) {
  m.onBeforeRender=()=>{
    m.material.uniforms.state.value=s;
    m.material.uniformsNeedUpdate=true;
  };
  return m;
}
const blend={transparent:true,depthWrite:false}, glow={...blend,blending:T.AdditiveBlending};
function makeNoise(){
  const a=new Uint8Array(256*256*4),r=random(417);
  for(let i=0;i<a.length;i+=4) a[i]=r()*256;
  for(let y=0;y<256;y++)for(let x=0;x<256;x++)
    a[(y*256+x)*4+1]=a[(((y+17)&255)*256+((x+37)&255))*4];
  const t=new T.DataTexture(a,256,256,T.RGBAFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.minFilter=t.magFilter=T.LinearFilter;
  t.needsUpdate=true;
  return t;
}
function bake(renderer,size){
  const target=new T.WebGLCubeRenderTarget(size,{minFilter:T.LinearFilter,generateMipmaps:false});
  const sky=new T.Scene(), cam=new T.CubeCamera(.1,5,target);
  const mat=shader('galaxy',`
  float cloud(vec3 q){
    return fb(q+1.8*vec3(fb(q*.64),fb(q*.76+9.),fb(q*.7-14.)));
  }
  void main(){
    vec3 d=normalize(p);
    float h=dot(d,normalize(vec3(-.45,1.,.04)));
    vec3 q=d*4.3+vec3(2.,9.,4.);
    float f=cloud(q), dust=cloud(q*2.7+4.);
    float lat=h+.13*(f-.5);
    float band=exp(-abs(lat)*7.);
    float arm=exp(-abs(lat+.06*(dust-.5))*24.);
    float knots=fb(q*13.)-.48;
    float filament=cloud(q*6.)-.48;
    float ext=exp(-max(0.,dust+knots*.27+filament*.34-.42)*12.*(.4+band));
    float stars=pow(max(.02,f+.53*knots+.32*filament),3.)*(.27*band+.55*arm);
    vec3 c=vec3(.003,.004,.007)+vec3(.06,.097,.15)*band*f*f;
    c+=mix(vec3(.58,.72,1.),vec3(1.,.78,.54),smoothstep(.38,.71,dust))*stars*ext;
    c+=mix(vec3(.08,.27,.34),vec3(.49,.16,.12),smoothstep(.4,.68,fb(q*.76)))
      *pow(max(0.,f+filament*.3-.28),2.)*band*ext;
    for(int i=0;i<7;i++){
      float a=float(i)*2.4;
      vec3 axis=normalize(vec3(sin(a),.48*cos(a*3.1),cos(a)));
      vec3 delta=d-axis;
      float r=length(delta+axis.yzx*dot(axis.yzx,delta)*2.8);
      c+=vec3(.19,.185,.18)*(exp(-r*150.)+exp(-r*610.));
    }
    gl_FragColor=vec4(c,1.);
  `,{side:T.BackSide,toneMapped:false});
  // Bake in display encoding for precision in the darkest parts of an 8-bit cube.
  target.texture.encoding=T.sRGBEncoding;
  add(sky,ball(),mat);
  cam.update(renderer,sky);
  const gen=new T.PMREMGenerator(renderer), env=gen.fromCubemap(target.texture);
  gen.dispose();
  return {target,env};
}
function stars(g,count,dust) {
  const r=random(dust?51:83), points=new T.BufferGeometry(), pos=[], attrs=[];
  for(let i=0;i<count;i++){
    const z=2*r()-1,a=r()*Math.PI*2,k=Math.sqrt(1-z*z);
    const v=new V(Math.cos(a)*k,z,Math.sin(a)*k);
    if(!dust && i%3===0){
      v.y=v.x*.45-v.z*.04+(r()+r()-1)*.23;
      v.normalize();
    }
    pos.push(...v.multiplyScalar(dust?160*r():80000).toArray());
    attrs.push(Math.min(12,.12*Math.pow(.001+r(),-.68)),r()+r()-1,i%17===0?1:0);
  }
  points.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  points.setAttribute('stars',new T.Float32BufferAttribute(attrs,3));
  const m=new T.ShaderMaterial({...glow,uniforms:{...uniforms({speed:0,dpr:1}),backdrop:common.backdrop},
    defines:dust?{MOTES:1}:{},
    vertexShader:`
    attribute vec3 stars;
    uniform float speed,dpr;
    varying vec3 tint;
    varying float power,span;
    void main(){
      vec3 v=position;
      power=stars.x;
      #ifdef MOTES
        v=mod(v-cameraPosition+80.,160.)-80.;
        power=.38*speed*(1.-smoothstep(35.,80.,length(v)));
        span=2.;
      #else
        v-=cameraPosition*.12*stars.z;
        span=power>4.?15.:clamp(1.5+power,1.7,5.);
      #endif
      tint=mix(vec3(1.,.92,.77),stars.y<0.?vec3(1.,.38,.14):vec3(.43,.64,1.),abs(stars.y));
      gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*v,1.);
      gl_PointSize=span*dpr;
    }`,
    fragmentShader:`varying vec3 tint;
    varying float power,span;
    uniform float backdrop;
    void main(){
      vec2 d=abs(gl_PointCoord-.5)*span;
      float r=length(d);
      float f=exp(-r*r*2.7);
      if(span>10.) f+=.045*exp(-r*.43)*(1.+2.*exp(-min(d.x,d.y)*4.));
      gl_FragColor=vec4(tint*power*f*backdrop,1.);
      ${output}
    }`});
  const layer=visual(add(g,points,m,1,T.Points));
  layer.frustumCulled=false;
  layer.renderOrder=-10;
  return layer;
}
// One active Space per renderer. A no-argument visor is composited after
// the main scene, before the host renders any separate UI or cursor layers.
let automaticVisor;
HG.createSpace=function(renderer,scene,{quality='medium'}={}){
  const level=Math.max(0,['low','medium','high'].indexOf(quality));
  common.detail.value=level;
  common.clockTime.value=0;
  common.noiseMap.value=shared('lut',makeNoise);
  renderer.outputEncoding=T.sRGBEncoding;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.physicallyCorrectLights=true;
  const {target,env}=bake(renderer,[512,1024,2048][level]);
  common.skyMap.value=target.texture;
  const previousAfter=scene.onAfterRender;
  function afterWorld(r,world,camera){
    previousAfter?.call(this,r,world,camera);
    if(automaticVisor&&r===renderer&&!r.getRenderTarget())automaticVisor(r,camera);
  }
  scene.onAfterRender=afterWorld;
  const old=scene.environment;
  scene.environment=env.texture;
  const root=group('Space');
  scene.add(root);
  const sky=visual(add(root,ball(),shader('sky',`
    void main(){
      vec3 c=textureCube(skyMap,normalize(p)).rgb;
      vec2 uv=gl_FragCoord.xy;
      float grain=fract(52.982*fract(dot(uv,vec2(.06711,.00584))))-.5;
      gl_FragColor=vec4(pow(max(c+grain*.016,vec3(0.)),vec3(2.2))*backdrop,1.);
    `,{side:T.BackSide,depthWrite:false}),110000));
  sky.renderOrder=-100;
  const field=stars(root,[9000,26000,55000][level],false);
  const motes=stars(root,[120,400,800][level],true);
  const last=new V();
  let first=true,slow=0,fast=0,limited=false;
  common.budget.value=1;
  return {
    setExposure(v){renderer.toneMappingExposure=v;},
    setBackdrop(v){common.backdrop.value=Math.max(0,v);},
    update(dt,camera){
      frameHeight=renderer.domElement.height;
      common.clockTime.value+=dt;
      // Hysteresis avoids alternating shaders during brief upload stalls.
      // Only Step A material detail responds. Never resize or rebake the sky.
      if(dt>0){
        slow=dt>.019?slow+1:0;
        fast=dt<.0175?fast+1:0;
        if(slow>=8)limited=true;
        if(fast>=90)limited=false;
      }
      common.budget.value=dt>0&&limited?0:1;
      camera.getWorldPosition(sky.position);
      const u=motes.material.uniforms;
      u.dpr.value=field.material.uniforms.dpr.value=renderer.getPixelRatio();
      const speed=first?0:sat(last.distanceTo(sky.position)/Math.max(.001,dt*45));
      if(dt===0)u.speed.value=0;
      u.speed.value+=(speed-u.speed.value)*(1-Math.exp(-dt*5));
      last.copy(sky.position);first=false;
    },
    dispose(){
      if(scene.onAfterRender===afterWorld)scene.onAfterRender=previousAfter;
      root.dispose();
      for(const m of [motes,field]){m.geometry.dispose();m.material.dispose();}
      scene.environment=old;
      target.dispose();env.dispose();
      for(const item of cache.values())item.dispose();
      cache.clear();
      for(const item of routes.values())item.geo.dispose();routes.clear();
      for(const item of labels.values())item.dispose();
      labels.clear();
    }
  };
};
const billboard=`
varying vec3 p,w,N;
void main(){
 p=position;
 vec4 center=modelViewMatrix*vec4(0.,0.,0.,1.);
 float r=length(modelMatrix[0].xyz);
 center.xy+=position.xy*r;
 gl_Position=projectionMatrix*center;
}`;
function halo(g,size,state){
  return visual(bind(add(g,quad(),shader('halo',`
    void main(){
      float a=pow(max(0.,1.-length(p)),3.);
      gl_FragColor=vec4(vec3(1.,.63,.23),a*(.38+.48*state.x));
    `,glow,billboard),size),state));
}
// Preserve a circular distant limb even off axis. Project the local sphere
// about its own centre and then offset it in screen space. Fade back to true
// perspective during close approaches, where the camera can enter the shell.
const sunVS=vertex.replace('gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);',`
 vec3 center=modelViewMatrix[3].xyz;
 vec3 eye=(viewMatrix*vec4(w,1.)).xyz;
 float size=length(modelMatrix[0].xyz);
 if(!isOrthographic&&center.z < -size){
   float farSun=smoothstep(1.2,3.,-center.z/size);
   eye.xy+=farSun*center.xy*((eye.z-center.z)/center.z);
   w-=vec3(farSun*center.xy,0.)*mat3(viewMatrix);
 }
 gl_Position=projectionMatrix*vec4(eye,1.);`);
HG.createSun=function({radius}){
  const g=group('Sun',radius), s=new T.Vector4();
  const surface=bind(add(g,ball(),shader('sun',`
    void main(){
      vec3 q=normalize(p);
      float limb=abs(dot(q,normalize(cameraPosition-w)));
      float t=clockTime*.045;
      float a=fb(q*4.+t);
      vec3 u=q*22.+a*3.+vec3(t,-t,t*.5);
      float b=fb(u),c=n(u*4.+b*3.);
      float grain=1.-abs(2.*c-1.);
      if(detail>.5) grain+=.54*(fb(u*14.+c)-.5);
      float f=.32+.83*b+grain*.42+.46*(a-.5);
      float flux=f*(.32+.84*pow(limb,.68))*(1.+state.x*.4);
      vec3 col=vec3(1.65,.69,.14)*flux*flux;
      col+=vec3(.33,.075,.006)*smoothstep(.67,.8,b);
      gl_FragColor=vec4(col,1.-smoothstep(.02,.94,state.y));
    `,{...blend,depthWrite:true},sunVS)),s);
  const corona=visual(bind(add(g,quad(),shader('corona',`
    void main(){
      vec2 d=p.xy*3.;
      float r=length(d),a=atan(d.y,d.x);
      vec3 q=vec3(cos(a),sin(a),clockTime*.018);
      float x=max(0.,r-1.);
      float plume=fb(q*5.+x*1.6);
      float rays=fb(q*43.+plume*4.+x*4.);
      float f=.62*exp(-x*13.)+.32*exp(-x*3.2)+.056*exp(-x*1.7);
      f*=.41+plume*plume+rays*rays*1.45;
      f+=.48*exp(-x*38.)*rays;
      gl_FragColor=vec4(vec3(1.,.6,.19),f*smoothstep(.96,1.,r)*(1.-smoothstep(2.1,3.,r))*(1.-state.y)*(1.+state.x*.3));
    `,glow,billboard.replace('center.xy+=','r/=sqrt(max(.05,1.-r*r/(9.*mix(dot(center.xyz,center.xyz),center.z*center.z,smoothstep(1.2,3.,-3.*center.z/r)))));center.xy+=')),3),s));
  const grid=visual(bind(add(g,ball(),shader('inner',`
    void main(){
      vec2 v=vec2(atan(p.x,p.z),asin(clamp(p.y,-1.,1.)))*5.093;
      vec2 l=abs(fract(v+.5)-.5)/max(fwidth(v),vec2(.0001));
      float f=1.-smoothstep(.1,1.,min(l.x,l.y));
      gl_FragColor=vec4(vec3(.98,.58,.21),state.y*(.048+.13*f));
    `,{...glow,side:T.BackSide,extensions:{derivatives:true}})),s));
  const flare=visual(bind(add(g,quad(),shader('flare',`
    void main(){
      float v=length(p.xy);
      gl_FragColor=vec4(vec3(1.,.66,.28),state.z*(.028*exp(-v*v*7.)+.013*exp(-abs(v-.65)*36.)));
    `,glow,billboard.replace('center.xy+=','center.xy*=-.48;center.xy+=')),.55),s));
  const light=new T.PointLight(gold,2.1,0,0);
  g.add(light);
  g.setHover=v=>s.x=sat(v);
  g.setInside=v=>{
    s.y=sat(v);surface.visible=s.y<.94;corona.visible=s.y<.95;
    surface.renderOrder=2;grid.visible=s.y>0;
  };
  const screen=new V();
  g.update=(dt,camera)=>{
    g.getWorldPosition(common.keyPos.value);
    if(camera){
      screen.copy(common.keyPos.value).project(camera);
      s.z=screen.z<1&&screen.z>-1?(1-s.y)*sat((1-Math.max(Math.abs(screen.x),Math.abs(screen.y)))*5):0;
      flare.visible=s.z>0;
    }
  };
  g.setInside(0);
  return g;
};
function metal(){
  return shared('brass',()=>new T.MeshStandardMaterial({
    color:new T.Color(gold).convertSRGBToLinear(),metalness:.72,roughness:.26,
    emissive:0x291907,emissiveIntensity:.52,envMapIntensity:2
  }));
}
function ring(g,r,t,y,mat){
  const m=add(g,shared('ring'+[r,t],()=>new T.TorusGeometry(r,t,8,72)),mat);
  m.rotation.x=Math.PI/2;m.position.y=y;return m;
}
function lathe(id,profile){
  return shared(id,()=>new T.LatheGeometry(profile.map(a=>new T.Vector2(...a)),72));
}
function pulse(g,s,r){
  return visual(bind(ring(g,r,.003,0,shader('pulse',`
    void main(){
      gl_FragColor=vec4(vec3(1.,.64,.22),.35+.12*sin(clockTime*2.)+.51*state.x);
    `,glow)),s));
}
HG.createHourglassCore=function({height}){
  const g=group('HourglassCore'), body=group(g.name,height/2),s=new T.Vector4();
  g.add(body);
  const brass=metal(),glass=shared('glass',()=>new T.MeshPhysicalMaterial({
    color:0xfff6de,roughness:.065,transmission:.89,transparent:true,opacity:.42,
    side:T.DoubleSide,depthWrite:false,envMapIntensity:3,clearcoat:1
  }));
  const profile=[[.023,0],[.031,.08],[.11,.23],[.28,.42],[.365,.565],[.375,.65],[.35,.74],[.29,.81],[.21,.87],[0,.88]];
  const glints=shader('glints',`
    void main(){
      vec3 v=normalize(cameraPosition-w),nn=normalize(N);
      float fres=pow(1.-abs(dot(v,nn)),2.);
      vec3 r=reflect(-v,nn);
      float strip=pow(max(0.,dot(normalize(r.xz),normalize(vec2(-.91,-.42)))),80.);
      float pin=pow(max(0.,dot(r,normalize(vec3(.74,.54,.28)))),36.);
      vec3 c=vec3(.59,.76,1.)*(.14+fres)+vec3(1.,.77,.46)*(strip+pin);
      gl_FragColor=vec4(c,.035+.55*fres+.32*strip+.57*pin);
    `,glow);
  const chamber=lathe('chamber',profile.concat(profile.slice().reverse().map(([x,y])=>[Math.max(.001,x-.014),y*.986])));
  const sand=shader('sand',`
    void main(){
      float f=(n(p*230.)*.54+.66)*(.88+.29*N.z+.19*N.y);
      gl_FragColor=vec4(vec3(1.,.51,.095)*f*(.8+state.x+.35*N.x),1.);
    `);
  for(const sign of [-1,1]){
    const bulb=add(body,chamber,glass);
    bulb.rotation.z=sign<0?Math.PI:0;
    bulb.renderOrder=1;
    const reflection=visual(add(body,lathe('outerGlass',profile),glints));
    reflection.rotation.z=bulb.rotation.z;
    reflection.renderOrder=2;
    const disc=add(body,lathe('cap',[[0,.88],[.46,.88],[.5,.91],[.5,.96],[.46,1],[0,1]]),brass);
    disc.rotation.z=bulb.rotation.z;
    for(const y of [.915,.954])ring(body,.5,.009,y*sign,brass);
    ring(body,.216,.024,.868*sign,brass);
  }
  for(let i=0;i<3;i++){
    const post=add(body,shared('post',()=>new T.CylinderGeometry(.022,.022,1.8,16)),brass);
    post.position.set(.454*Math.sin(i*2.094),0,.454*Math.cos(i*2.094));
    for(const y of [-.82,.82]){
      const collar=add(body,shared('collar',()=>new T.CylinderGeometry(.036,.036,.12,16)),brass);
      collar.position.copy(post.position);collar.position.y=y;
    }
  }
  bind(add(body,lathe('topSand',[[.009,0],[.016,.08],[.093,.23],[.26,.42],[.344,.56],[.16,.55],[0,.52]]),sand),s);
  bind(add(body,lathe('pile',[[0,-.865],[.19,-.85],[.31,-.75],[.35,-.65],[0,-.44]]),sand),s);
  const grains=shared('grains',()=>{
    const a=[],r=random(11);
    for(let i=0;i<210;i++)a.push((r()-.5)*.018,r(),(r()-.5)*.018);
    return new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(a,3));
  });
  bind(add(body,grains,shader('stream',`void main(){gl_FragColor=vec4(1.,.63,.21,.85);`,glow,`
    uniform vec4 state;
    void main(){
      float f=fract(position.y+state.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position.x,-.46*f*f,position.z,1.);
      gl_PointSize=1.6;
    }`),1,T.Points),s);
  pulse(body,s,.71).rotation.x+=.24;halo(body,1.45,s);
  g.pickMesh=add(body,shared('pick',()=>new T.CylinderGeometry(.5,.5,2,12)),
    shared('invisible',()=>new T.MeshBasicMaterial({visible:false})));
  g.setHover=v=>{s.x=sat(v);body.scale.setScalar(height*.5*(1+.2*s.x));};
  g.update=dt=>{body.rotation.y+=dt*(.14+.62*s.x);s.y+=dt*(1.2+2*s.x);};
  g.getPhase=()=>[body.rotation.y,s.y];
  g.setPhase=([yaw,flow])=>{body.rotation.y=yaw;s.y=flow;};
  return g;
};
HG.createLabel=function(text,{size=16,color='#8fa6bd'}={}){
  const key=JSON.stringify([text,size,color]);
  if(!labels.has(key)){
    const c=document.createElement('canvas'),ctx=c.getContext('2d');
    const font='500 '+size*4+'px "Space Grotesk",system-ui,sans-serif';
    ctx.font=font;c.width=Math.ceil(ctx.measureText(text).width)+52;c.height=size*7+24;
    ctx.font=font;ctx.fillStyle=color;ctx.shadowColor='#0a0c10';ctx.shadowBlur=12;
    ctx.textBaseline='middle';
    for(let i=0;i<2;i++)ctx.fillText(text,26,c.height/2);
    const map=new T.CanvasTexture(c);map.encoding=T.sRGBEncoding;
    labels.set(key,map);
  }
  const map=labels.get(key),m=new T.Sprite(shared('text'+key,()=>new T.SpriteMaterial({
    map,depthWrite:false,sizeAttenuation:false,toneMapped:false
  })));
  m.name='Label:'+text;
  m.onBeforeRender=(renderer,scene,camera)=>{
    const k=1/(2*(renderer.domElement.clientHeight||renderer.domElement.height)*camera.projectionMatrix.elements[5]);
    m.scale.set(map.image.width*k,map.image.height*k,1);
    m.updateMatrixWorld(true);
  };
  m.frustumCulled=false;
  return m;
};

HG.areas=Object.freeze({financial:'#3ccf8e',physical:'#ff6b5e',mental:'#a283ff',
  family:'#ff7eb3',social:'#4fc3f7',interests:'#ffa142'});
HG.stages=Object.freeze(['unplaced','curiosity','knowledge','musing','idea','project','content','wisdom']);
const areas=Object.keys(HG.areas);
const linear=c=>new T.Color(c).convertSRGBToLinear();
const colors=areas.map(a=>linear(HG.areas[a])),steel=linear(blue),sand=linear(gold);
const tint=(a,fallback)=>colors[areas.indexOf(String(a).toLowerCase())]||fallback;
function style(g,dormant=false){
  const data={state:new T.Vector4(),first:sand,second:sand};
  g.setHover=v=>data.state.x=sat(v);
  g.setDormant=v=>data.state.w=sat(v);
  g.setDormant(dormant);
  return data;
}
// Keep the Sphere's geographic order fixed. For accents, sort the palette
// by share so backing cards can display the runners-up before repeating.
function areaStyle(g,mix,dormant,world=false){
  const data=style(g,dormant);
  const weights=new Float64Array(6),order=[0,1,2,3,4,5];
  Object.assign(data,{palette:colors.slice(),cuts:new Float32Array(6),dominant:0,areaCount:0});
  g.setAreaMix=(input={})=>{
    let largest=0;
    for(let i=0;i<6;i++){
      const w=Number(input?.[areas[i]]);
      weights[i]=Number.isFinite(w)&&w>0?w:0;
      if(weights[i]>weights[largest])largest=i;
    }
    if(!world)order.sort((a,b)=>weights[b]-weights[a]||a-b);
    const peak=weights[largest];
    data.dominant=largest;
    data.first=peak?colors[largest]:world?steel:sand;
    data.areaCount=0;
    let sum=0;
    for(let j=0;j<6;j++){
      const k=order[j];
      data.palette[j]=colors[k];
      if(weights[k]){sum+=weights[k]/peak;data.areaCount++;}
      data.cuts[j]=sum;
    }
    if(sum)for(let j=0;j<6;j++)data.cuts[j]/=sum;
    data.second=data.areaCount>1?data.palette[1]:data.first;
  };
  g.setAreaMix(mix);
  return data;
}
const accents=`
uniform vec3 palette[6];
uniform float cuts[6],areaCount;
vec3 share(float q){
  vec3 c=first;
  for(int i=5;i>=0;i--)if(q<cuts[i])c=palette[i];
  return c;
}
`;
const pigments=`
uniform vec3 first,second;
vec3 fadeArea(vec3 c){
  return mix(c,vec3(.022+.29*dot(c,vec3(.21,.72,.07))),state.w);
}
vec3 mineral(vec3 c,vec3 norm,float emission){
  vec3 v=normalize(cameraPosition-w),l=normalize(keyPos-w);
  float light=max(dot(norm,l),0.);
  float rim=pow(1.-abs(dot(norm,v)),3.);
  float grain=n(p*107.)-.5;
  float shine=pow(max(0.,dot(norm,normalize(l+v))),13.);
  vec3 col=c*(.22+.77*light+.1*grain+.22*rim+emission+state.x*.35);
  return fadeArea(col+vec3(.065*shine+.017*rim));
}
`;
// Uniform values belong to objects, programs and materials to the library.
function paint(m,data){
  m.onBeforeRender=(renderer,scene,camera)=>{
    if(data.viewport!==undefined)data.viewport=renderer.domElement.height*camera.projectionMatrix.elements[5]*.5;
    // A Sphere may switch between opaque, approach and interior programs.
    const u=m.material.uniforms;
    for(const k in data){
      if(!u[k])u[k]={value:data[k]};
      else u[k].value=data[k];
    }
    m.material.uniformsNeedUpdate=true;
  };
  return m;
}
function stageIndex(stage){
  const i=HG.stages.indexOf(stage);
  if(i<0)throw Error('Unknown stage '+stage);
  return i;
}
function solid(i){
  return shared('solid'+i,()=>{
    if(i===7)return new T.SphereGeometry(1,40,24);
    if(i===1){
      const b=new T.BoxGeometry(1,1,1).toNonIndexed(),r=2/Math.sqrt(3);
      return addBevels(b.scale(r,r,r));
    }
    // r128 divides edges into detail + 1 intervals.
    const Kind=[T.TetrahedronGeometry,null,T.OctahedronGeometry,T.DodecahedronGeometry][i]||T.IcosahedronGeometry;
    const geo=new Kind(1,i===5?3:i===6?7:0);
    geo.computeVertexNormals();
    return i<5?addBevels(geo):geo;
  });
}
// Latitude-dependent rotations preserve spherical area. A stable id sets the
// axes and phases. Only the cumulative thresholds depend on the area counts.
function seedFor(id){
  let h=2166136261;
  for(const ch of String(id))h=Math.imul(h^ch.charCodeAt(0),16777619);
  const r=random(h);r();
  return new V(r()*6.28,r()*6.28,r()*6.28);
}
const terrain=pigments+`
uniform vec3 seed,palette[6];
uniform float cuts[6],viewport,dominant;
varying float pixels,worldRadius;
vec2 turn(vec2 v,float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c)*v;}
int areaID;
vec3 region(){
  areaID=int(dominant);
  if(cuts[5]==0.||pixels<28.)return first;
  vec3 d=normalize(p);
  d.xy=turn(d.xy,seed.x);
  d.yz=turn(d.yz,seed.y+.68*sin(d.x*4.+seed.z));
  d.xz=turn(d.xz,seed.z+.46*sin(d.y*6.+seed.x));
  d.xy=turn(d.xy,.21*sin(d.z*12.+seed.y));
  d.yz=turn(d.yz,.095*sin(d.x*21.+seed.z));
  d.xy=turn(d.xy,.038*sin(d.z*45.+seed.y));
  // Compress minor regions at a distance without ever averaging pigments.
  float q=abs(d.y);
  float coverage=smoothstep(28.,56.,pixels);
  vec3 c=first;
  for(int i=5;i>=0;i--)if(q<mix(step(dominant,float(i)),cuts[i],coverage)){areaID=i;c=palette[i];}
  return c;
}
`;
const terrainVS='varying float pixels,worldRadius;uniform float viewport;'+vertex.replace('p=position;',`
  worldRadius=length(modelMatrix[0].xyz);
  pixels=viewport*worldRadius/max(1.,length(cameraPosition-modelMatrix[3].xyz));
  p=position;`);
// Local-space stone fields return height, albedo, roughness and vein light.
// Each mineral has its own large-scale structure, also used inside and at
// reduced detail. The id shifts the sample domain, never the palette.
const stones=`
uniform float maturity;
float ridge(vec3 q){return 1.-abs(2.*n(q)-1.);}
vec4 malachite(vec3 q,bool fine){
  // Nested rings follow rounded growth fronts.
  float core=n(q*1.14);
  float drift=n(q*2.7+core);
  float phase=core*39.+drift*6.5;
  if(fine)phase+=.87*n(q*12.);
  float bands=sin(phase)+.43*sin(phase*2.26)+.24*sin(phase*4.32);
  float silk=smoothstep(.84,1.49,bands);
  return vec4(.006*bands+.014*core,.94+.25*bands,.37,.17*silk);
}
vec4 jasper(vec3 q,bool fine){
  // Angular fragments broken by a lighter mineral cement.
  vec3 v=q*2.7;
  v+=.38*vec3(n(v),n(v+7.),n(v-5.));
  vec3 cell=floor(v),f=fract(v);
  float a=4.,b=4.,tone=0.;
  for(int i=0;i<8;i++){
    vec3 k=mod(floor(float(i)/vec3(1.,2.,4.)),2.);
    float rnd=n(cell+k);
    vec3 point=k+.38*(fract(vec3(1.,17.,47.)*rnd)-.5);
    float d=dot(point-f,point-f);
    if(d<a){b=a;a=d;tone=rnd;}else b=min(b,d);
  }
  float seam=1.-smoothstep(.003,.052,b-a);
  float chips=fine?ridge(v*5.+tone):.5;
  return vec4(.021*tone-.009*seam+.006*chips,.57+.65*tone+.22*chips,.58,.25*seam);
}
vec4 amethyst(vec3 q,bool fine){
  // Intersecting cleavage planes with flat glinting facets.
  q+=.31*vec3(n(q*1.27),n(q.yzx+2.),n(q.zxy-3.));
  vec3 a=abs(fract(q*1.88)-.5);
  vec3 b=abs(fract(q.yzx*2.16+vec3(.31,.12,.34))-.5);
  float u=max(a.z,max(a.x*.866+.5*a.y,a.y));
  float v=max(b.y,max(b.z*.866+.5*b.x,b.x));
  float plane=min(u,.12+v);
  float edge=1.-smoothstep(.0,.016,abs(u-v-.12));
  float tip=1.-smoothstep(.08,.35,plane);
  float zoning=fine?.09*cos(54.*plane)+.14*(n(q*7.)-.5):0.;
  return vec4(-.091*plane,.76+.49*tip+zoning+.08*step(u,v),.29,.16*edge+.08*tip);
}
vec4 roseQuartz(vec3 q,bool fine){
  // Diffuse milky inclusions and fine, branching stress fractures.
  float cloud=n(q*.88)+.37*n(q*2.3);
  float mist=n(q*2.8+cloud);
  float fault=n(q*1.65+mist*.42);
  float thread=abs(fault-.51);
  if(fine)thread=min(thread,abs(n(q*5.+fault)-.52)*2.8);
  float seam=1.-smoothstep(.002,.022,thread);
  return vec4(.018*cloud+.006*mist-.001*seam,.67+.36*cloud+.16*mist,.36,
    .23*smoothstep(.66,1.23,cloud)+.19*seam);
}
vec4 calcite(vec3 q,bool fine){
  // Displaced bundles of parallel fibres and oblique cleavage faults.
  float fault=n(q*1.26);
  float slope=dot(q,vec3(.74,1.64,-.37))+.17*n(q*3.);
  float layer=slope+.078*floor(fault*6.)+.018*n(q*14.);
  float fibre=sin(layer*24.);
  float sheen=fine?sin(layer*63.+2.*fault):0.;
  float plane=abs(fract(layer*1.85)-.5);
  return vec4(.042*plane+.003*fibre,.78+.17*fibre+.11*sheen+.32*fault,.32,
    .26*(1.-smoothstep(.0,.06,plane)));
}
vec4 sandstone(vec3 q,bool fine){
  // Broad eroded shelves, winding gullies and narrow sediment beds.
  float low=n(q),fold=n(q*2.37+low);
  q+=.53*vec3(fold,low,n(q.zxy*1.6));
  float r=ridge(q*2.1);
  float h=r*r*(.45+.55*low);
  h+=.46*ridge(q*5.3)*(h+.19)+.18*ridge(q*12.2);
  float bed=q.y*4.+q.x*1.2+h;
  float grit=fine?n(q*39.):.5;
  return vec4(.045*h+.002*sin(7.*bed),.61+.61*h+.26*grit+.08*sin(14.*bed),.76,0.);
}
vec4 stoneAt(vec3 q,bool fine){
  if(areaID==0)return malachite(q,fine);
  if(areaID==1)return jasper(q.yzx+2.,fine);
  if(areaID==2){
    q.xy=turn(q.xy,.57);
    q.yz=turn(q.yz,.74);
    return amethyst(q,fine);
  }
  if(areaID==3)return roseQuartz(q.zxy,fine);
  if(areaID==4)return calcite(q,fine);
  return sandstone(q,fine);
}
`;
// Face-local distances are smooth across triangulation diagonals. Only
// structural edges of the original polyhedra should catch bevel light.
function addBevels(geo){
  const pos=geo.attributes.position,normal=geo.attributes.normal;
  const distances=new Float32Array(pos.count*3).fill(1);
  const pairs=new Map(),point=i=>new V().fromBufferAttribute(pos,i);
  for(let start=0;start<pos.count;start+=3){
    for(let j=0;j<3;j++){
      const a=point(start+(j+1)%3),b=point(start+(j+2)%3);
      const key=[a.toArray().join(),b.toArray().join()].sort().join('/');
      const other=pairs.get(key);
      if(!other){pairs.set(key,{start,j});continue;}
      const n=new V().fromBufferAttribute(normal,start);
      if(n.dot(new V().fromBufferAttribute(normal,other.start))>.9999)continue;
      const dir=b.clone().sub(a).normalize();
      for(const edge of [other,{start,j}]){
        for(let k=0;k<3;k++){
          const i=edge.start+k;
          distances[i*3+edge.j]=k===edge.j?point(i).sub(a).cross(dir).length():0;
        }
      }
    }
  }
  geo.setAttribute('borders',new T.BufferAttribute(distances,3));
  return geo;
}
const rockVS='attribute vec3 borders;varying vec3 edgeDistance;'+
  terrainVS.replace('p=position;','edgeDistance=borders;p=position;');
const rock=stones+`
varying vec3 edgeDistance;
vec3 relief(vec3 normal,float h){
  vec3 x=dFdx(w),y=dFdy(w);
  vec3 tx=cross(y,normal),ty=cross(normal,x);
  float det=dot(x,tx);
  vec3 gradient=(tx*dFdx(h)+ty*dFdy(h))*sign(det)/max(abs(det),.000001);
  return normalize(normal-gradient);
}
vec3 geology(vec3 base){
  vec3 norm=normalize(N),l=normalize(keyPos-w),v=normalize(cameraPosition-w);
  float light=dot(norm,l);
  if(pixels<38.)return fadeArea(base*(.55+.47*max(light,0.)+.24*state.x));
  vec3 q=p*3.2+seed;
  vec4 stone=stoneAt(q,pixels>98.&&budget>.5);
  float grain=n(q*39.)-.5;
  float seam=min(edgeDistance.x,min(edgeDistance.y,edgeDistance.z));
  float bevel=maturity<5.?1.-smoothstep(0.,.022,seam):0.;
  float depth=mix(1.08,.37,smoothstep(4.,7.,maturity));
  vec3 b=relief(norm,(stone.x*depth-.008*bevel)*worldRadius);
  float diffuse=max(dot(b,l),0.);
  float illumination=.23+.19*dot(b,norm)+.68*diffuse+.19*dot(b,normalize(vec3(-.7,.8,.45)));
  illumination+=.14*max(light,0.);
  float nh=max(0.,dot(b,normalize(v+l))),nv=abs(dot(b,v));
  float a2=pow(stone.z,4.);
  float spec=a2/max(.0002,pow(nh*nh*(a2-1.)+1.,2.));
  float fres=pow(max(0.,1.-nv),4.);
  float albedo=clamp(stone.y+.21*grain*stone.z,.44,1.4);
  vec3 c=base*(albedo*illumination+.24*state.x);
  c+=vec3(1.,.92,.77)*min(.28,.013*spec*diffuse);
  c+=sqrt(base)*(.085*bevel+.07*fres)+vec3(stone.w)*(.52+.32*diffuse);
  // At thumbnail scale soften contrast before the fine structure aliases.
  vec3 broad=base*(.55+.47*max(light,0.)+.24*state.x);
  return fadeArea(mix(broad,c,smoothstep(38.,88.,pixels)));
}
`;
const walls=stones+`
void main(){
  vec3 base=region();
  vec4 stone=stoneAt(p*3.2+seed,false);
  float d=length(w-cameraPosition)/worldRadius;
  float opacity=.093+.062*smoothstep(.02,.42,d);
  vec3 c=base*(.19+.68*stone.y)+vec3(stone.w);
  gl_FragColor=vec4(fadeArea(c),opacity);
`;
// Select small programs before render-list construction. The full shader
// retains its own thresholds for hosts that don't update static Spheres.
const centerWorld=new V(),eyeWorld=new V(),radiusAxis=new V();
function projected(g,camera){
  if(!camera||!frameHeight)return Infinity;
  g.updateWorldMatrix(true,false);
  centerWorld.setFromMatrixPosition(g.matrixWorld);
  eyeWorld.setFromMatrixPosition(camera.matrixWorld);
  const depth=camera.isOrthographicCamera?1:Math.max(.01,centerWorld.distanceTo(eyeWorld));
  return radiusAxis.setFromMatrixColumn(g.matrixWorld,0).length()*frameHeight*
    camera.projectionMatrix.elements[5]*.5/depth;
}
HG.createSphere=function({stage='musing',radius=1,id=stage,dormant=false,mix,title}={}){
  const i=stageIndex(stage),g=group('Sphere:'+stage),geo=solid(i);
  const data=areaStyle(g,mix,dormant,true);
  Object.assign(data,{seed:seedFor(id),viewport:0});
  data.maturity=i;
  function surface(near){
    return shader('mineral'+near,terrain+rock+`
      void main(){
        vec3 base=region();
        gl_FragColor=vec4(geology(base),1.-.93*state.y);
    `,{toneMapped:false,extensions:{derivatives:true},polygonOffset:true,
       polygonOffsetFactor:1,polygonOffsetUnits:1,...(near?blend:{})},rockVS);
  }
  const opaque=surface(false),clear=surface(true);
  const inside=shader('walls',terrain+walls,{...blend,side:T.BackSide,toneMapped:false},terrainVS);
  const body=paint(add(g,geo,opaque,radius),data);
  const distant=shader('smallWorld',terrain+`
    void main(){
      float k=max(0.,dot(normalize(N),normalize(keyPos-w)));
      gl_FragColor=vec4(fadeArea(region()*(.55+.47*k+.24*state.x)),1.);
  `,{toneMapped:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1},terrainVS);
  // Over budget, retain each stone's distinctive field but skip micro-grain,
  // bevels and specular highlights.
  const reduced=shader('lightRelief',terrain+stones+`
    void main(){
      vec3 base=region();
      vec4 stone=stoneAt(p*3.2+seed,false);
      vec3 normal=normalize(N);
      vec3 tangent=normalize(dFdx(w)),bitangent=normalize(dFdy(w));
      vec3 b=normalize(normal-(dFdx(stone.x)*tangent+dFdy(stone.x)*bitangent)*pixels*.48);
      float key=max(0.,dot(b,normalize(keyPos-w)));
      vec3 c=base*(stone.y*(.52+.59*key)+.24*state.x)+vec3(stone.w*.5);
      gl_FragColor=vec4(fadeArea(c),1.);
  `,{toneMapped:false,extensions:{derivatives:true},polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1},terrainVS);
  let exterior=opaque;
  g.update=(dt,camera)=>{
    const limited=common.budget.value===0||common.detail.value===0;
    const pixels=projected(g,camera)*radius;
    exterior=pixels<(limited?70:38)?distant:limited?reduced:opaque;
    refresh();
  };
  const outline=shared('wire'+i,()=>i===7?new T.WireframeGeometry(new T.SphereGeometry(1,20,12)):new T.EdgesGeometry(geo));
  const lines=visual(paint(add(g,outline,shader('seams',terrain+`
    void main(){
      float k=max(0.,dot(normalize(keyPos-w),normalize(N)));
      vec3 c=fadeArea(region()*(1.+.45*k)+vec3(.18+.13*k));
      gl_FragColor=vec4(c,max(state.z,.48+.45*state.y+.25*state.x));
    `,blend,terrainVS.replace('normal);','normalize(position));')),radius,T.LineSegments),data));
  lines.renderOrder=4;
  function refresh(){
    body.material=data.state.z?inside:data.state.y?clear:exterior;
    lines.visible=i<7||!!data.state.z||data.state.y>.05;
  }
  g.setNear=v=>{data.state.y=sat(v);refresh();};
  g.setInside=v=>{data.state.z=+v;refresh();};
  g.setTitle=text=>{
    if(g.label)g.remove(g.label);
    g.label=HG.createLabel(text);g.label.position.y=radius*1.12;g.add(g.label);
  };
  g.setTitle(title||stage[0].toUpperCase()+stage.slice(1));refresh();
  return g;
};
// Walk adjacent r128 icosahedron faces, then recursively visit the four
// subtriangles from corner A to B. Consecutive cells share a vertex, so
// every contiguous weight interval forms one connected patch. This order
// lives on the shared geometry and doesn't change when the mix changes.
function patchRanks(faces,depth){
  const key=v=>v.toArray().map(x=>Math.round(x*10000)).join();
  const indices=new Map();
  faces.forEach(({corners},i)=>indices.set(key(corners[0].clone().add(corners[1]).add(corners[2])),i));
  const rank=[];
  let cursor=0;
  function visit(a,b,c,level){
    if(!level){
      const center=a.clone().normalize().add(b.clone().normalize()).add(c.clone().normalize());
      const i=indices.get(key(center));
      if(i===undefined||rank[i]!==undefined)throw Error('Invalid subdivision');
      rank[i]=cursor++;
      return;
    }
    const ab=a.clone().lerp(b,.5),bc=b.clone().lerp(c,.5),ca=c.clone().lerp(a,.5);
    visit(a,ca,ab,level-1);
    visit(ca,bc,c,level-1);
    visit(bc,ab,ca,level-1);
    visit(ab,b,bc,level-1);
  }
  const pos=solid(4).attributes.position;
  const tiles=[0,1,2,3,4,7,16,6,15,5,19,9,18,8,17,12,11,10,14,13]
    .map(i=>[0,1,2].map(j=>new V().fromBufferAttribute(pos,3*i+j)));
  let start=tiles[0][0];
  tiles.forEach((tile,i)=>{
    const rest=tile.filter(v=>!v.equals(start));
    const end=rest.find(v=>tiles[i+1]?.some(w=>w.equals(v)))||rest[0];
    visit(start,end,rest.find(v=>v!==end),depth);
    start=end;
  });
  return rank;
}
// Group coplanar triangles into pentagons, sort their corners and raise one tip each.
function stellate(iStage){
  const faces=new Map(),pos=solid(iStage).attributes.position;
  const read=i=>new V().fromBufferAttribute(pos,i);
  for(let i=0;i<pos.count;i+=3){
    const tri=[read(i),read(i+1),read(i+2)],normal=T.Triangle.getNormal(...tri,new V());
    const key=normal.toArray().map(x=>Math.round(x*10000)).join();
    if(!faces.has(key))faces.set(key,{normal,corners:[]});
    const list=faces.get(key).corners;
    for(const v of tri)if(!list.some(a=>a.distanceTo(v)<.001))list.push(v);
  }
  const a=[],tip=[],slots=[];
  const rank=iStage>=5?patchRanks([...faces.values()],iStage-3):
    Array.from(faces.keys(),(_,i)=>i).sort((a,b)=>(a*.61803398875)%1-(b*.61803398875)%1);
  // A subdivided icosahedron's triangles have slightly different inradii.
  // One common scale keeps adjacent spike bases welded along their edges.
  let baseRadius=0;
  for(const face of faces.values()){
    face.center=face.corners.reduce((v,q)=>v.add(q),new V()).divideScalar(face.corners.length);
    baseRadius+=face.center.length();
  }
  const tipRadius=baseRadius/faces.size+[0,.95,.85,.7,.62,.4,.24][iStage];
  let face=0;
  for(const {normal,corners,center} of faces.values()){
    const slot=rank[face++];
    const x=corners[0].clone().sub(center).normalize(),y=new V().crossVectors(normal,x);
    const angle=v=>Math.atan2(v.dot(y),v.dot(x));
    corners.sort((u,v)=>angle(u)-angle(v));
    for(let j=0;j<corners.length;j++){
      for(const q of [corners[j],corners[(j+1)%corners.length]])
        a.push(...q.clone().divideScalar(tipRadius).toArray());
      a.push(...normal.toArray());tip.push(0,0,1);slots.push(slot,slot,slot);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
  geo.userData.spikeCount=faces.size;
  geo.setAttribute('slot',new T.Float32BufferAttribute(slots,1));
  geo.setAttribute('tip',new T.Float32BufferAttribute(tip,1));geo.computeVertexNormals();
  const bary=new Float32Array(a.length);
  for(let i=0;i<bary.length;i+=9)bary[i]=bary[i+4]=bary[i+8]=1;
  geo.setAttribute('corner',new T.BufferAttribute(bary,3));
  return geo;
}
// Facets use a low-cost colour and light calculation for small stars.
// Only the inspection tier samples the sky or evaluates internal fractures.
const spikeVS='attribute float slot;varying float sector;';
const spikeColors=pigments+accents+`
varying float sector;
uniform float spikeCount;
vec3 capColor(float h){
  if(areaCount<2.)return first;
  if(spikeCount>100.)return share((sector+.5)/spikeCount);
  // Triangle width tapers linearly, so squared distance from the apex
  // partitions its area. Even a fraction of one spike can carry a colour.
  float t=clamp((1.-h)/.52,0.,.99999);
  float fraction=spikeCount<0.?t:t*t;
  return share((sector+fraction)/abs(spikeCount));
}
`;
const crystal=spikeColors+`
varying float height,pixels;
varying vec3 bary;
uniform mat4 modelMatrix;
// A refracted ray meets a second, faceted layer within the star. The
// closest exit plane changes with the eye, creating parallax without a
// transmission pass or a screen-space capture.
vec3 innerFacet(vec3 origin,vec3 ray,out float distanceToExit){
  vec3 hit=vec3(0.);
  distanceToExit=100.;
  for(int i=0;i<4;i++){
    vec3 face=vec3(0.,i<2?.85065:-.85065,(i==0||i==2)?.52573:-.52573);
    for(int j=0;j<3;j++){
      float t=(.81-dot(origin,face))/max(.00001,dot(ray,face));
      if(t<distanceToExit){hit=face;distanceToExit=t;}
      face=face.yzx;
    }
  }
  return hit;
}
void main(){
  vec3 normal=normalize(N),v=normalize(cameraPosition-w),l=normalize(keyPos-w);
  float sun=max(0.,dot(normal,l)),nv=abs(dot(normal,v));
  float rim=pow(1.-nv,3.);
  vec3 c=mix(first,capColor(height),spikeCount>100.?smoothstep(.09,.42,height):smoothstep(.48,.55,height));
  float light=.4+.62*sun+.24*height+.26*height*height+.26*state.x;
  vec3 col=c*light;
  if(pixels>38.&&detail>.5){
    float edge=min(min(bary.x,bary.y),bary.z);
    float bevel=1.-smoothstep(0.,max(.012,1.1*fwidth(edge)),edge);
    col+=sqrt(c)*(.24*bevel+.23*rim);
    if(pixels>86.&&budget>.5){
      vec3 r=reflect(-v,normal);
      vec3 env=textureCube(skyMap,r).rgb;
      vec3 ray=normalize(refract(-v,normal,.59)*mat3(modelMatrix));
      float depth;
      vec3 back=innerFacet(p*.71,ray,depth);
      vec3 q=p*.71+ray*depth;
      vec3 bounce=normalize(mat3(modelMatrix)*reflect(ray,back));
      vec3 behind=textureCube(skyMap,bounce).rgb;
      vec3 secondRay=reflect(ray,back);
      float path;
      vec3 cut=innerFacet(q*.98,secondRay,path);
      vec3 exitRay=normalize(mat3(modelMatrix)*reflect(secondRay,cut));
      float innerLight=max(dot(exitRay,l),0.);
      float grain=fb(q*9.);
      float crack=abs(n(q*3.+.42*grain)-.51);
      float inclusion=1.-smoothstep(.0,.016,crack);
      float tip=spikeCount>100.?smoothstep(.09,.42,height):smoothstep(.44,.57,height+.2*(grain-.5)+.06*inclusion);
      vec3 pigment=mix(first,capColor(height),tip);
      float glint=pow(max(0.,dot(r,l)),22.);
      float refraction=.21+.65*max(0.,dot(bounce,l))+.18*grain+.22*abs(dot(back,ray))+.54*innerLight;
      float cavity=.56+.44*smoothstep(.0,.29,height);
      float caustic=pow(max(0.,dot(bounce,l)),12.);
      vec3 body=pigment*light*cavity*refraction;
      col=body+(env*env+behind*behind)*(.38+rim)
          +sqrt(pigment)*(.18*rim+.14*inclusion+.32*bevel+.48*caustic+.51*pow(innerLight,5.))
          +vec3(.55*glint+.22*bevel*sun+.16*pow(height,4.));
    }
  }
  gl_FragColor=vec4(fadeArea(col),1.);
`;
function gem(g,shape,data){
  data.viewport=0;
  const vs=spikeVS+'attribute vec3 corner;attribute float tip;varying vec3 bary;varying float height;'+
    terrainVS.replace('p=position;', 'sector=slot;height=tip;bary=corner;p=position;');
  return paint(add(g,shape,shader('gem',crystal,
    {toneMapped:false,extensions:{derivatives:true}},vs)),data);
}
// Use distance from the eye ray to the centre in units of the sphere's
// radius. This follows the apparent limb even off-axis or when banked.
const wisdomRing=pigments+accents+`
uniform mat4 modelMatrix;
void main(){
  vec3 center=modelMatrix[3].xyz;
  vec3 axis=normalize(center-cameraPosition);
  vec3 ray=normalize(w-cameraPosition);
  bool ortho=isOrthographic;
  vec3 cameraZ=vec3(viewMatrix[0].z,viewMatrix[1].z,viewMatrix[2].z);
  if(ortho)axis=-cameraZ;
  vec3 offset=ortho?w-center:ray*dot(center-cameraPosition,ray)-(center-cameraPosition);
  float radius=length(modelMatrix[0].xyz)/1.38;
  float r=length(ortho?offset-axis*dot(axis,offset):offset)/radius;
  if(r<.997)discard;
  vec3 up=vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y);
  vec3 right=normalize(cross(axis,up));
  float a=atan(dot(offset,cross(right,axis)),dot(offset,right));
  float q=fract(.5+a/6.2831853);
  float band=exp(-pow(abs(r-1.065)*22.,2.));
  float haze=exp(-max(0.,r-1.)*9.)*(1.-smoothstep(1.23,1.36,r));
  vec3 hue=share(q);
  hue=mix(hue,vec3(.35),state.w);
  gl_FragColor=vec4(hue,(.68*band+.36*haze)*(1.-.48*state.w));
`;
const pearl=pigments+`
void main(){
  vec3 v=normalize(cameraPosition-w),normal=normalize(N);
  vec3 l=normalize(keyPos-w);
  float rim=pow(1.-abs(dot(v,normal)),2.);
  float diffuse=max(0.,dot(normal,l));
  vec3 c=first*(.54+.52*diffuse+.3*state.x);
  if(detail>.5&&budget>.5){
    vec3 reflection=reflect(-v,normal);
    vec3 env=textureCube(skyMap,reflection).rgb;
    float cloud=fb(p*3.7+vec3(0.,.03*clockTime,0.));
    c+=first*(cloud-.45)*.43+env*env*(.25+rim)+vec3(.5*pow(max(0.,dot(reflection,l)),36.));
  }
  gl_FragColor=vec4(fadeArea(c+sqrt(first)*(.14+.4*rim)),1.);
`;
HG.createNeuron=function({stage='musing',mix,dormant}={}){
  const i=stageIndex(stage),g=group('Neuron:'+stage),data=areaStyle(g,mix,dormant);
  const orb=i===7,wire=i===0;
  const geo=orb?solid(7):shared('spikes'+(i||1),()=>stellate(i||1));
  data.spikeCount=wire?-6:geo.userData.spikeCount||1;
  const shape=wire?shared('wireStar',()=>{
    const edges=new T.EdgesGeometry(geo),pos=edges.attributes.position;
    const slots=new Float32Array(pos.count);
    for(let j=0;j<pos.count;j+=2){
      const a=new V().fromBufferAttribute(pos,j),b=new V().fromBufferAttribute(pos,j+1);
      const tip=a.lengthSq()>b.lengthSq()?a:b;
      const axis=tip.x||tip.y||tip.z;
      slots[j]=slots[j+1]=(tip.x?0:tip.y?2:4)+(axis<0?1:0);
    }
    edges.setAttribute('slot',new T.BufferAttribute(slots,1));
    return edges;
  }):geo;
  const vs='sector=slot;height=tip;';
  let star;
  if(wire){
    const wireVS=spikeVS+'varying float height;'+vertex.replace('p=position;',
      'sector=slot;height=smoothstep(.55,1.,length(position));p=position;');
    star=paint(add(g,shape,shader('filament',spikeColors+`
      varying float height;
      void main(){
        vec3 c=mix(first,capColor(height),smoothstep(.44,.57,height));
        gl_FragColor=vec4(fadeArea(c*(1.+.42*height+state.x)),1.);
    `,{toneMapped:false},wireVS),1,T.LineSegments),data);
  }else if(orb){
    star=paint(add(g,shape,shader('pearl',pearl,{toneMapped:false})),data);
    visual(paint(add(g,shape,shader('wisdomHalo',wisdomRing,{...glow,toneMapped:false}),1.38),data));
  }else star=gem(g,shape,data);
  const active=pulse(g,data.state,1.14);active.rotation.x+=.92;active.visible=false;
  g.setActive=v=>active.visible=!!v;
  const close=star.material;
  const small=wire||orb?close:shader('smallGem',spikeColors+`
    varying float height;
    void main(){
      vec3 c=mix(first,capColor(height),spikeCount>100.?smoothstep(.09,.42,height):smoothstep(.48,.55,height));
      float sun=max(0.,dot(normalize(N),normalize(keyPos-w)));
      float light=.4+.62*sun+.24*height+.26*height*height+.26*state.x;
      gl_FragColor=vec4(fadeArea(c*light),1.);
  `,{toneMapped:false},spikeVS+'varying float height;attribute float tip;'+vertex.replace('p=position;',vs+'p=position;'));
  g.update=(dt,camera)=>{
    star.rotation.y+=dt*.18;
    if(!wire&&!orb)star.material=projected(g,camera)<38?small:close;
  };
  return g;
};

// Merge small rigid pieces once. The part attribute selects a finish in one draw.
function assembly(build,uv=null){
  const xyz=[],norm=[],part=[];
  build((geo,id,x=0,y=0,z=0,rot=0)=>{
    geo.rotateZ(rot);geo.translate(x,y,z);
    const a=geo.attributes;
    for(let i=0;i<(geo.index||a.position).count;i++){
      const j=geo.index?geo.index.getX(i):i;
      for(const [dst,src] of [[xyz,a.position],[norm,a.normal]])dst.push(src.getX(j),src.getY(j),src.getZ(j));
      if(uv)uv.push(a.uv.getX(j),a.uv.getY(j));
      // Reserve the fractional part of the finish for bevel wear.
      part.push(a.edgeWear?id+.25*a.edgeWear.getX(j):id);
    }
    geo.dispose();
  });
  const geo=new T.BufferGeometry();
  if(uv)geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  for(const [name,array,size] of [['position',xyz,3],['normal',norm,3],['part',part,1]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
  return geo;
}
const partVS='attribute float part; varying float finish;'+vertex.replace('p=position;','finish=part;p=position;');
function stationery(count){
  return shared('pages'+count,()=>assembly(piece=>{
    for(let j=count-1;j>=0;j--){
      const path=new T.Shape();
      path.moveTo(-.5,-.74);path.lineTo(.5,-.74);path.quadraticCurveTo(.64,-.74,.64,-.6);
      path.lineTo(.64,.6);path.quadraticCurveTo(.64,.74,.5,.74);
      path.lineTo(-.5,.74);path.quadraticCurveTo(-.64,.74,-.64,.6);
      path.lineTo(-.64,-.6);path.quadraticCurveTo(-.64,-.74,-.5,-.74);
      piece(new T.ExtrudeGeometry(path,{depth:.055,curveSegments:2,bevelEnabled:false}),j?j+3:0,.052*j,-.061*j,-.1*j,-.047*j);
    }
    for(let j=0;j<4;j++){
      const width=[.5,.92,.85,.64][j];
      piece(new T.BoxGeometry(width,j?.048:.089,.015),2,-.46+width/2,.35-j*.22,.06);
    }
    piece(new T.TorusGeometry(.174,.042,6,22).rotateY(.83),3,-.32,.75,.025);
  }));
}
function stack(n){return stationery(Math.min(6,Math.max(1,Math.floor(n)||1)));}
HG.createNote=function({mix,pages=1,dormant}={}){
  const g=group('Note'),data=areaStyle(g,mix,dormant);
  const card=paint(add(g,stack(pages),shader('paper',pigments+accents+`
    varying float finish;
    void main(){
      vec3 c=finish<.5?first:finish<2.5?first*.058:second+.28;
      if(finish>3.5){
        c=first*.64;
        for(int i=1;i<6;i++)if(abs(finish-3.-float(i))<.5&&float(i)<areaCount)c=palette[i]*.64;
      }
      // The front strip records precise weights independently of page count.
      if(areaCount>1.&&finish<.5&&p.y<-.49&&p.y>-.61&&abs(p.x)<.53){
        c=share(p.x/1.06+.5)*1.38;
        if(abs(p.y+.55)>.049)c=first*.12;
      }
      vec3 normal=normalize(N);
      float light=.65+.33*max(0.,dot(normal,normalize(keyPos-w)))+.14*normal.y;
      light+=.14*p.y-.08*p.x;
      if(finish>2.5&&finish<3.5)light+=pow(abs(normal.z),8.);
      gl_FragColor=vec4(fadeArea(c*(light+.38*state.x)),1.);
  `,{toneMapped:false},partVS)),data);
  // At thumbnail size, preserve the silhouette, text and secondary colour
  // without rasterizing hundreds of invisible side and back triangles.
  function thumbnail(n){return shared(n>1?'tinyStack':'tinyCard',()=>assembly(piece=>{
    piece(new T.PlaneGeometry(1.32,1.5),0);
    piece(new T.PlaneGeometry(.98,.12),2,-.04,.21,.02);
    piece(new T.PlaneGeometry(.73,.1),2,-.16,-.11,.02);
    piece(new T.PlaneGeometry(.24,.35),3,-.33,.71,.03);
    if(n>1)piece(new T.PlaneGeometry(1.3,1.5),4,.14,-.13,-.07);
  }));}
  let full=card.geometry,tiny=thumbnail(pages);
  g.setPages=n=>{
    const compact=card.geometry===tiny;
    full=stack(n);tiny=thumbnail(n);
    card.geometry=compact?tiny:full;
  };

  const down=new V(0,-1,0);
  g.tether=visual(add(g,shared('threadGeo',()=>new T.BufferGeometry().setFromPoints([new V(),down])),
    shared('thread',()=>new T.LineBasicMaterial({...blend,color:blue,opacity:.6})),1,T.Line));
  g.setAnchor=local=>{
    g.tether.position.copy(local).setLength(Math.min(.71,local.length()));
    g.tether.scale.y=Math.max(0,local.length()-.71);
    g.tether.quaternion.setFromUnitVectors(down,local.clone().normalize());
  };
  g.setAnchor(new V(0,-2.7,0));
  g.update=(dt,camera)=>{
    if(!camera)return;
    card.geometry=projected(g,camera)<9?tiny:full;
    if(g.parent)g.parent.getWorldQuaternion(card.quaternion).invert();
    else card.quaternion.identity();
    card.quaternion.multiply(camera.getWorldQuaternion(tempQ));
    card.quaternion.premultiply(tempQ.copy(g.quaternion).invert());
    card.rotateY(-.29);card.rotateX(.14);card.rotateZ(.075);
  };
  return g;
};
const tempQ=new T.Quaternion();

// Curve buffers are private to a route. Cache recent routes across scene
// rebuilds, but never evict a buffer while a live object is using it.
const routes=new Map();
function route(g,key,curve,build){
  const samples=curve.getSpacedPoints(32);
  const id=key+':'+samples.map(v=>v.toArray().join()).join('/');
  let item=routes.get(id);
  if(!item){
    item={geo:build(samples),refs:0};routes.set(id,item);
  }
  item.refs++;
  const detach=g.dispose;
  let released=false;
  g.dispose=()=>{
    if(!released){released=true;item.refs--;}
    detach();
    if(routes.size>512)for(const [k,v] of routes){
      if(!v.refs){v.geo.dispose();routes.delete(k);}
      if(routes.size<=512)break;
    }
  };
  return item.geo;
}
function roadState(g,dim){
  const data=style(g);
  g.setArea=(a,b)=>{
    data.first=tint(a,sand);data.second=tint(b,data.first);
  };
  g.setDim=g.setDormant=v=>data.state.w=sat(v);
  g.setDim(dim||0);
  g.setHighlight=g.setHover;
  g.update=dt=>data.state.y=(data.state.y+dt)%1000;
  return data;
}
// Expand only subpixel paths in the vertex shader. The original tubes remain
// available for picking. Use linear area pigments with no ACES hue shift.
const runwayVS=`
uniform vec4 state;
uniform float viewport;
varying vec2 road;
varying float pixels;
`+vertex.replace('gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);',`
 road=uv;
 vec4 eye=viewMatrix*vec4(w,1.);
 float scale=length(mat3(modelMatrix)*normal);
 float density=viewport*scale/(isOrthographic?1.:max(.5,-eye.z));
 pixels=density*state.z;
 float radius=max(state.z,.94/max(density,.00001))*(1.+state.x*.19);
 eye.xyz+=mat3(viewMatrix*modelMatrix)*normal*(radius-state.z);
 gl_Position=projectionMatrix*eye;`);
// Sample the cross section in screen-facing space while preserving the
// original tube positions for picking and the distant profile.
const currentVS='uniform vec2 taper;attribute vec3 axis;varying float closeUp;'+runwayVS.replace(
  'gl_Position=projectionMatrix*eye;',`

  vec3 tangent=mat3(modelViewMatrix)*axis;
  vec3 center=(modelViewMatrix*vec4(position-normal*state.z,1.)).xyz;
  vec3 gaze=isOrthographic?vec3(0.,0.,-1.):normalize(center);
  float along=abs(dot(normalize(tangent),gaze));
  closeUp=smoothstep(2.,9.,pixels)*smoothstep(.04,.3,along);
  vec3 side=cross(tangent,vec3(0.,1.,0.));
  side/=max(.0001,length(side));
  float offset=cos(6.283185*uv.y);
  float depth=sin(6.283185*uv.y);
  vec3 up=cross(side,normalize(tangent));
  float reach=1.+closeUp*(.9+6.2*smoothstep(6.,70.,pixels));
  eye.xyz=mix(eye.xyz,center+scale*radius*(side*offset*reach+.06*up*depth),closeUp);
  // Divide the incoming cross-section between the two branches. The
  // signed entry length assigns each stream its own half of the Y.
  float joinWidth=.21;
  float openStart=taper.x==0.?1.:smoothstep(0.,abs(taper.x),uv.x);
  float startWidth=mix(joinWidth*.5,1.,openStart);
  float endWidth=taper.y>0.?mix(joinWidth,1.,smoothstep(0.,taper.y,1.-uv.x)):1.;
  eye.xyz=mix(center,eye.xyz,mix(1.,startWidth*endWidth,closeUp));
  eye.xyz+=side*sign(taper.x)*joinWidth*.5*reach*radius*scale*(1.-openStart)*closeUp;
  road.y=mix(uv.y,offset,closeUp);
  gl_Position=projectionMatrix*eye;`);
const currents=`
  varying float closeUp;
  float hash(float p){return fract(sin(p*17.37)*4375.87);}
  vec3 trails(float x,float z,float count,float seed,float speed){
    float f=x*count+seed;
    float id=floor(f);
    float a=hash(id),b=hash(id+31.);
    float dx=abs(fract(f)-.18-.64*b);
    float phase=fract(z*.054+seed+a*7.-state.y*speed*(.51+.88*b));
    float end=phase-.88;
    float tail=exp(-abs(end)*(end>0.?210.:3.+10.*a));
    float head=exp(-abs(end)*138.);
    vec3 hot=mix(vec3(.14,.45,1.),vec3(1.,.22,.028),smoothstep(.24,.46,a));
    float strand=exp(-dx*dx*1200.);
    float blur=exp(-dx*dx*33.);
    float mist=exp(-dx*dx*13.-abs(end)*38.);
    return (hot*(1.38*strand+.25*blur)*tail+head*(vec3(1.,.86,.69)*strand+hot*blur*1.52)*2.2+mist*hot*.52)*(.4+b);
  }`;
function runway(g,curve,data,radius,kind){
  const beam=kind==='beam',rail=kind==='rail';
  const pathData=Object.assign(Object.create(data),{viewport:0,span:curve.getLength()});
  if(!beam&&!rail)pathData.taper=g.userData.taper=new T.Vector2();
  // Rails share the conduit state. Its z component stores the rail radius.
  data.state.z=radius;
  const geo=route(g,kind+radius,curve,()=>{
    if(beam||rail)return new T.TubeGeometry(curve,48,radius,6,false);
    const tube=new T.TubeGeometry(curve,Math.max(64,Math.min(1400,Math.ceil(curve.getLength()/10))),radius,8,false),axis=[];
    for(const t of tube.tangents)for(let k=0;k<=8;k++)axis.push(t.x,t.y,t.z);
    tube.setAttribute('axis',new T.Float32BufferAttribute(axis,3));
    return tube;
  });
  const mat=shader(kind+'Runway',pigments+(beam||rail?'':currents)+`
    varying vec2 road;
    varying float pixels;
    uniform float span;
    void main(){
      float u=road.x;
      float face=abs(dot(normalize(N),isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-w)));
      float fine=smoothstep(1.,5.,pixels);
      float endZone=smoothstep(.03,.17,min(u,1.-u));
      vec3 gold=vec3(.76,.474,.127);
      vec3 blue=vec3(.275,.381,.51);
      vec3 c=${rail?'blue':beam?'gold':'mix(u<.5?first:second,gold,endZone)'};
      float repeats=max(3.,span/${beam?'64.':rail?'52.':'27.'});
      float phase=u*repeats-state.y*${beam?'.29':'.83'};
      float packet=abs(fract(phase)-.5);
      float mask=1.;
      ${beam?`
      // Average the gaps once a dash projects to less than a pixel.
      float resolved=smoothstep(.5,3.,64.*pixels/state.z);
      mask=mix(.54,1.-smoothstep(.235,.285,packet),resolved);
      if(mask<.01)discard;`:''}
      float pulse=mix(.11,1.-smoothstep(.06,.16,packet),smoothstep(2.,7.,pixels*span/(state.z*repeats)));
      float stripe=mix(.42,pow(face,18.),fine);
      float trim=1.-smoothstep(.025,.085,abs(face-.49));
      float level=mix(1.19,.22+.54*face+.62*stripe+.64*trim,fine);
      float boost=(.58*state.x+1.35*pulse)*endZone;
      c*=level+.23*state.x+boost*(.45+.55*stripe);
      c+=sqrt(c)*(.07+.19*pulse)*endZone*(.32+stripe);
      ${rail||beam?'':`
      if(closeUp>.0){
        float z=u*span/state.z;
        float x=road.y;
        float drift=x+.002*sin(.25*z+state.y*.8+4.*x);
        float edge=abs(drift);
        float light=exp(-10.*abs(edge-.57));
        float lace=pow(.5+.5*cos(drift*231.+2.*sin(.71*z+4.*x)-state.y*2.),6.);
        float cloud=n(vec3(drift*14.,z*.57-state.y*2.,.4));
        float haze=.19+.81*cloud;
        vec3 tint=mix(u<.5?first:second,gold,endZone);
        vec3 stream=vec3(.045,.17,.73)*(.24+.9*light)*haze;
        stream+=mix(vec3(.26,.51,1.),tint,.32+.28*sign(drift))*light*(.64+.93*lace)*haze;
        stream+=vec3(.7,.84,1.)*exp(-94.*abs(edge-.57))*.53;
        stream+=trails(x,z,16.,2.4,.52)+trails(x,z,9.,36.1,.71);
        if(pixels>14.){
          vec2 dust=vec2(x*74.,(z-state.y*4.)*3.);
          vec2 pixel=fract(dust)-.5;
          float spark=hash(dot(floor(dust),vec2(1.,19.)));
          stream+=trails(x,z,33.,12.3,.45)*.68;
          stream+=vec3(1.,.72,.43)*step(.83,spark)*exp(-dot(pixel,pixel)*32.)*spark;
        }
        stream*=1.-smoothstep(.8,1.,abs(x));
        stream=mix(tint*dot(stream,vec3(.38,.68,.32)),stream,endZone);
        c=mix(c,stream*(1.+state.x*1.6)+state.x*vec3(1.,.53,.12)*(.12+.48*light)*(1.-smoothstep(.77,1.,abs(x))),closeUp);
        mask=mix(1.,clamp(max(max(c.r,c.g),c.b)*3.,.0,1.),closeUp);
        c/=max(.09,mask);
      }`}
      gl_FragColor=vec4(fadeArea(c),mask*${beam?'.82':'1.'}*(1.-.44*state.w));
  `,{toneMapped:false,...(rail?{}:blend)},beam||rail?runwayVS:currentVS);
  paint(add(g,geo,mat),pathData);
}
// One indexed surface. The last trunk row divides the full [-1,1] interval
// into N equal bands. Each arm reuses its two boundary vertices verbatim.
// flow.xy remains in trunk coordinates for the entire trip, including dust.
const forkVS=`
attribute vec3 center,axis;
attribute vec4 flow;
uniform vec3 junction,forward,across;
uniform float viewport,branches;
uniform vec4 state;
varying vec4 river;
varying float pixels;
vec2 screenSide(vec3 p,vec3 tangent){
  vec2 d=tangent.xy;
  if(!isOrthographic)d-=p.xy*tangent.z/min(-.0001,p.z);
  return vec2(d.y,-d.x)/max(.00001,length(d));
}
void main(){
  vec3 p=(modelViewMatrix*vec4(center,1.)).xyz;
  vec3 j=(modelViewMatrix*vec4(junction,1.)).xyz;
  mat3 basis=mat3(modelViewMatrix);
  vec2 entry=screenSide(j,basis*forward);
  vec2 side=screenSide(p,basis*axis);
  vec3 lateral=basis*across;
  vec2 projected=lateral.xy;
  if(!isOrthographic)projected-=j.xy*lateral.z/min(-.0001,j.z);
  float signX=dot(projected,entry)<0.?-1.:1.;
  if(length(entry)<.5)entry=length(projected)>.0001?normalize(projected):vec2(1.,0.);
  if(length(side)<.5)side=entry;
  float unit=state.z*length(modelViewMatrix[0].xyz);
  float depth=isOrthographic?1.:max(.001,-p.z);
  pixels=viewport*unit/depth;
  // Widen the upstream foreground only. Never let resolution or approach
  // distance inflate the branch roots relative to their bend radius.
  float nearFlow=smoothstep(.033,.122,unit/depth)*smoothstep(0.,16.*state.z,-flow.y);
  float halfWidth=max(unit*(1.15+5.25*nearFlow),branches*1.3*depth/viewport);
  // Keep each slice on its own side of the tip while its normal turns.
  // Rotate over several ribbon widths to avoid an inside-out inner edge.
  vec2 offset=side*flow.x;
  if(flow.y>0.){
    float turn=smoothstep(0.,10.*state.z/branches,flow.y);
    vec2 normal=mix(entry,side,turn);
    normal/=max(.001,length(normal));
    float merge=smoothstep(0.,.95,flow.w);
    offset=normal*(flow.x-flow.z)+entry*flow.z*(1.-merge);
  }
  p.xy+=signX*offset*halfWidth;
  river=flow;
  gl_Position=projectionMatrix*vec4(p,1.);
}`;

function forkGeometry(trunk,arms,radius){
  const count=arms.length,steps=80;
  const junction=trunk.getPointAt(1),forward=trunk.getTangentAt(1);
  // Sort by departure across the incoming tangent, retaining the caller's
  // indices for selection and colours. Vertical forks work in local space.
  const exits=arms.map(curve=>curve.getPointAt(.18).sub(junction).projectOnPlane(forward));
  const across=new V();
  for(const a of exits)for(const b of exits){
    const d=a.clone().sub(b);
    if(d.lengthSq()>across.lengthSq())across.copy(d);
  }
  const right=forward.clone().cross(new V(0,1,0));
  if(right.lengthSq()<1e-8)right.crossVectors(forward,new V(0,0,1));
  if(across.lengthSq()<1e-8)across.copy(right);
  if(across.dot(right)<0)across.negate();
  across.normalize();
  const order=arms.map((_,i)=>i).sort((a,b)=>exits[a].dot(across)-exits[b].dot(across));
  const xyz=[],centers=[],axes=[],flow=[],indices=[];
  const coord=k=>2*k/count-1;
  function vertexAt(p,tangent,side,x,distance,mid,progress){
    const id=xyz.length/3;
    // Physical ribbon for raycasting. Screen-space widening is visual only.
    const pick=p.clone().addScaledVector(side,radius*(x-mid*progress));
    xyz.push(pick.x,pick.y,pick.z);centers.push(p.x,p.y,p.z);
    axes.push(tangent.x,tangent.y,tangent.z);
    flow.push(x,distance,mid,progress);
    return id;
  }
  function bridge(a,b){
    for(let i=1;i<b.length;i++)indices.push(a[i-1],a[i],b[i-1],a[i],b[i],b[i-1]);
  }
  const length=trunk.getLength();
  let seam;
  for(let row=0;row<=steps;row++){
    const t=row/steps,p=trunk.getPointAt(t),axis=trunk.getTangentAt(t);
    const side=across.clone().projectOnPlane(axis).normalize();
    const next=Array.from({length:count+1},(_,k)=>vertexAt(p,axis,side,coord(k),(t-1)*length,0,0));
    if(seam)bridge(seam,next);
    seam=next;
  }
  order.forEach((index,k)=>{
    const curve=arms[index],span=curve.getLength(),mid=(coord(k)+coord(k+1))*.5;
    let last=[seam[k],seam[k+1]];
    for(let row=1;row<=steps;row++){
      const t=row/steps,p=curve.getPointAt(t),axis=curve.getTangentAt(t);
      const side=across.clone().projectOnPlane(axis).normalize();
      const next=[k,k+1].map(i=>vertexAt(p,axis,side,coord(i),t*span,mid,t));
      bridge(last,next);last=next;
    }
  });
  const geo=new T.BufferGeometry();
  for(const [name,array,size] of [['position',xyz,3],['center',centers,3],['axis',axes,3],['flow',flow,4]])
    geo.setAttribute(name,new T.Float32BufferAttribute(array,size));
  geo.setIndex(indices);
  geo.userData={junction,forward,across,order,length};
  return geo;
}

// Curves run toward the junction, then away from it. Areas and selected use
// input order. A selected value of -1 leaves all arms equally illuminated.
HG.createFork=function(trunkCurve,branchCurves,{radius=1.4,areas=[],selected=-1,dim=false}={}){
  const count=branchCurves.length;
  if(count<2||count>4)throw new RangeError('A fork needs two to four outgoing curves');
  const g=group('Fork');
  const key='fork/'+radius+'/'+branchCurves.map(curve=>curve.getSpacedPoints(32)
    .map(p=>p.toArray().join()).join('/')).join('|');
  const geo=route(g,key,trunkCurve,()=>forkGeometry(trunkCurve,branchCurves,radius));
  const {junction,forward,across,order,length}=geo.userData;
  const state=new T.Vector4(0,0,radius,0);
  const data={state,junction,forward,across,viewport:0,branches:count,trunkLength:length,
    hues:Array.from({length:4},(_,k)=>tint(areas[order[k]],sand))};
  const mat=shader('forkRiver',currents+`
    uniform float branches,trunkLength;
    uniform vec3 hues[4];
    varying vec4 river;
    varying float pixels;
    void main(){
      float x=river.x,z=(trunkLength+river.y)/state.z;
      float band=clamp(.5*(x+1.)*branches,0.,branches-.00001);
      float index=floor(band);
      float local=fract(band)*2.-1.;
      float split=smoothstep(0.,4.*state.z,river.y);
      float choose=state.x<0.?0.:1.-step(.5,abs(index-state.x));
      float dim=max(state.w,state.x<0.?0.:.66*split*(1.-choose));
      float focus=choose*split;
      vec3 area=index<.5?hues[0]:index<1.5?hues[1]:index<2.5?hues[2]:hues[3];
      vec3 tint=mix(vec3(.76,.474,.127),area,smoothstep(.76,.98,river.w));
      float edge=mix(abs(x),abs(local),split);
      float coverage=1.-smoothstep(.81,1.,edge);
      vec3 stream=tint;
      if(pixels>1.){
        float drift=x+.002*sin(.25*z+state.y*.8+4.*x);
        float light=mix(exp(-10.*abs(abs(drift)-.57)),exp(-6.*abs(local)),split);
        float lace=pow(.5+.5*cos(drift*231.+2.*sin(.71*z+4.*x)-state.y*2.),6.);
        float haze=.19+.81*n(vec3(drift*14.,z*.57-state.y*2.,.4));
        stream=vec3(.045,.17,.73)*(.24+.9*light)*haze;
        stream+=mix(vec3(.26,.51,1.),tint,.32+.28*sign(drift))*light*(.64+.93*lace)*haze;
        stream+=vec3(.7,.84,1.)*pow(light,9.4)*.53;
        stream+=trails(x,z,16.,2.4,.52)+trails(x,z,9.,36.1,.71);
        if(pixels>14.){
          vec2 dust=vec2(x*74.,(z-state.y*4.)*3.);
          vec2 d=fract(dust)-.5;
          float spark=hash(dot(floor(dust),vec2(1.,19.)));
          stream+=trails(x,z,33.,12.3,.45)*.68;
          stream+=vec3(1.,.72,.43)*step(.83,spark)*exp(-dot(d,d)*32.)*spark;
        }
        stream=mix(stream,tint*dot(stream,vec3(.38,.68,.32)),smoothstep(.78,.99,river.w));
      }
      stream=stream*(1.+focus*1.6)+focus*vec3(1.,.53,.12)*(.12+.48*exp(-6.*abs(local)));
      float mask=coverage*clamp(max(max(stream.r,stream.g),stream.b)*3.,.0,1.);
      vec3 col=stream*coverage/max(.09,mask);
      col=mix(col,vec3(.022+.29*dot(col,vec3(.21,.72,.07))),dim);
      gl_FragColor=vec4(col,mask*(1.-.44*dim));
  `,{...blend,side:T.DoubleSide,toneMapped:false},forkVS);
  paint(add(g,geo,mat),data);
  g.setSelected=i=>state.x=order.indexOf(i);
  g.setDim=v=>state.w=sat(v);
  g.update=dt=>state.y=(state.y+dt)%1000;
  g.setSelected(selected);g.setDim(dim);
  return g;
};

HG.createHighway=function(curve,{radius=1.4,kept=true}={}){
  if(!kept)return HG.createSuggestedHighway(curve);
  const g=group('Highway:kept');
  runway(g,curve,roadState(g),radius,'road');
  return g;
};
HG.createSuggestedHighway=curve=>{
  const g=group('Highway:suggested'),data=roadState(g);
  const length=curve.getLength(),count=Math.max(8,Math.min(2000,Math.ceil(length/5)));
  data.viewport=0;data.spacing=length/count;
  const geo=route(g,'dots',curve,()=>{
    const points=new T.BufferGeometry().setFromPoints(curve.getSpacedPoints(count));
    points.setAttribute('ordinal',new T.Float32BufferAttribute(Array.from({length:count+1},(_,i)=>i),1));
    return points;
  });
  // Retain a nested subset of the dots as their projected spacing shrinks.
  const pointVS='attribute float ordinal;uniform float viewport,spacing;uniform vec4 state;'+
    vertex.replace('p=position;',`
      float depth=-(modelViewMatrix*vec4(position,1.)).z;
      float gap=spacing*length(modelMatrix[0].xyz)*viewport/(isOrthographic?1.:max(.5,depth));
      float stride=exp2(max(0.,ceil(log2(6./max(.001,gap)))));
      if(mod(ordinal,stride)>.5){gl_Position=vec4(2.,2.,2.,1.);return;}
      gl_PointSize=3.+state.x;p=position;`);
  paint(add(g,geo,shader('suggest',pigments+`
    void main(){
      float r=length(gl_PointCoord-.5);
      vec3 c=vec3(.34,.53,.78)*(1.+state.x+.65*exp(-18.*r*r));
      gl_FragColor=vec4(fadeArea(c),(1.-smoothstep(.29,.5,r))*(1.-.5*state.w));
  `,{...blend,toneMapped:false},pointVS),1,T.Points),data);
  return g;
};
HG.createGatewayBeam=curve=>{
  const g=group('GatewayBeam');
  runway(g,curve,roadState(g),.76,'beam');
  return g;
};

HG.createExpressway=function(curve,{lanes=1,halfWidth=8*lanes+10,dim=false}={}){
  const g=group('Expressway'),data=roadState(g,dim);
  const frames=curve.computeFrenetFrames(48,false),points=curve.getSpacedPoints(48);
  // Offset in the transported cross-section, with +Y up at a horizontal entrance.
  const t=frames.tangents[0],lateral=new V().crossVectors(t,new V(0,1,0));
  if(lateral.lengthSq()<.001)lateral.copy(frames.normals[0]);
  lateral.normalize();
  const a=lateral.dot(frames.normals[0]),b=lateral.dot(frames.binormals[0]);
  function offset(x){
    return new T.CatmullRomCurve3(points.map((p,i)=>p.clone()
      .addScaledVector(frames.normals[i],x*a).addScaledVector(frames.binormals[i],x*b)));
  }
  g.laneCurves=Array.from({length:lanes},(_,j)=>offset((j-(lanes-1)/2)*16));
  const shell=route(g,'shell'+halfWidth,curve,()=>new T.TubeGeometry(curve,48,halfWidth,20,false));
  paint(add(g,shell,shader('conduit',pigments+`
    void main(){
      float rim=pow(1.-abs(dot(normalize(N),normalize(cameraPosition-w))),2.);
      gl_FragColor=vec4(fadeArea(vec3(.26,.43,.68)),(.048+.23*rim+.05*state.x)*(1.-.61*state.w));
  `,{...blend,side:T.DoubleSide})),data);
  for(const sign of [-1,1]){
    runway(g,offset(sign*halfWidth),data,.82,'rail');
  }
  return g;
};
function caption(g,text,y){
  if(text){g.label=HG.createLabel(text,{size:15});g.label.position.y=y;g.add(g.label);}
}
// Sunlit brushed metal with a broad sky reflection and a tight polished edge.
// Finish IDs are baked into shared meshes, including the cursor assembly.
const alloy=pigments+`
vec3 metal(vec3 base,float polish){
  vec3 normal=normalize(N);
  vec3 eye=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-w);
  vec3 light=normalize(keyPos-w+vec3(.0001));
  float diffuse=max(0.,dot(normal,light));
  float edge=pow(clamp(1.-abs(dot(eye,normal)),0.,1.),3.);
  float highlight=pow(max(0.,dot(normal,normalize(eye+light))),mix(14.,85.,polish));
  vec3 reflection=textureCube(skyMap,reflect(-eye,normal)).rgb;
  float brush=budget>.0?n(p*vec3(65.,380.,85.))-.5:0.;
  return base*(.29+.83*diffuse+.46*edge+.08*brush+.34*state.x)
       +(.3+.7*polish)*(.15*edge+1.3*highlight+reflection*.34);
}
`;
// Frames and discs lie in XY. Aim local +Z down the connection.
HG.createDoorway=function({width,height,label,dim=false,primary}){
  const g=group('Doorway'),data=roadState(g,dim);
  data.first=tint(primary,steel);
  const bar=shared('airlock',()=>{
    const section=new T.Shape();
    section.moveTo(-.4,-.7);section.lineTo(.4,-.7);
    section.lineTo(.4,.7);section.lineTo(-.4,.7);section.closePath();
    return new T.ExtrudeGeometry(section,{depth:.88,bevelSize:.10,bevelThickness:.06,bevelSegments:2})
      .translate(0,0,-.44).rotateX(Math.PI/2);
  });
  const thickness=Math.min(width,height)*.054;
  const mat=shader('frame',alloy+`
    void main(){
      float x=abs(p.x),y=abs(p.y);
      float socket=smoothstep(.29,.30,y)*(1.-smoothstep(.426,.43,y));
      vec3 c=metal(vec3(.27,.39,.55)*(.8-.55*socket),.71);
      if(x<.23)c*=.32;
      if(x<.135)c=first*(1.1+.55*state.x);
      if(x<.067&&socket>.5)c*=.23;
      if(x>.29&&x<.35)c+=vec3(.34,.58,.91);
      if(socket>.5&&fract(y*66.)<.31)c*=.24;
      if(y>.448&&y<.465)c=vec3(1.,.65,.19);
      gl_FragColor=vec4(fadeArea(c),1.-.48*state.w);
  `,{...blend,toneMapped:false});
  for(let i=0;i<4;i++){
    const vertical=i<2,sign=i%2?1:-1;
    const m=paint(add(g,bar,mat),data);
    m.position.set(vertical?sign*width/2:0,vertical?0:sign*height/2,0);
    m.scale.set(thickness,vertical?height-thickness:width+thickness,thickness);
    if(!vertical)m.rotation.z=Math.PI/2;
  }
  caption(g,label?'→ '+label:'',height*.7);
  return g;
};
HG.createGateway=function({radius=66,label,toSun=false}={}){
  const g=group('Gateway'),data=roadState(g);
  data.state.z=toSun?1:-1;data.viewport=0;
  paint(add(g,shared('portal',()=>new T.TorusGeometry(1,.079,16,96)),shader('portalGold',alloy+`
    void main(){
      float phase=fract(atan(p.y,p.x)*3.81972+.5);
      float joint=abs(phase-.5);
      float band=abs(length(p.xy)-1.);
      vec3 c=metal(vec3(.81,.48,.14),.86);
      if(joint<.065)c*=.24;
      if(band<.024)c*=.29;
      if(band<.009&&joint>.09)c=vec3(1.75,.91,.27);
      if(joint<.032&&band>.03)c=vec3(.5,.81,1.18);
      c+=vec3(.95,.45,.09)*smoothstep(.05,.08,1.-length(p.xy));
      gl_FragColor=vec4(fadeArea(c),1.);
  `),radius),data);
  paint(add(g,shared('mouth',()=>new T.CircleGeometry(1,96)),shader('vortex',pigments+`
    uniform float viewport;varying float radiusWorld;
    void main(){
      float r=length(p.xy);
      float a=atan(p.y,p.x)*state.z+log(r+.06)*3.4+state.y*.72;
      vec3 q=vec3(cos(a),sin(a),r*4.+state.y*.28);
      float f=n(q*3.);
      if(budget>.0&&viewport*radiusWorld>55.*(isOrthographic?1.:length(cameraPosition-w)))
        f=fb(q*3.);
      vec3 env=textureCube(skyMap,normalize(vec3(q.xy,1.-r))).rgb;
      float filament=pow(max(0.,.5+.5*sin(a*6.+f*9.)),6.);
      vec3 c=env*env+vec3(.12,.3,.61)*f*f*(.7+filament*2.);
      c+=vec3(1.,.54,.14)*(pow(f,5.)*3.+pow(r,18.)*2.+filament*f*.22);
      c*=smoothstep(.11,.46,r);
      c+=vec3(.29,.48,.74)*exp(-70.*abs(r-.18));
      gl_FragColor=vec4(fadeArea(c),1.);
  `,{side:T.DoubleSide},'varying float radiusWorld;'+vertex.replace('p=position;',
    'radiusWorld=length(modelMatrix[0].xyz);p=position;')),radius),data);
  const tick=g.update;g.update=dt=>tick(dt*(1-.8*data.state.w));
  caption(g,label,radius*1.32);
  return g;
};
// Local +Y is the nose, +Z is dorsal. All stations are [y, half-width,
// half-height, centre height]. Join chamfered frames with flat armour faces.
function spacecraft(level){
  return shared('ship:'+level,()=>assembly(piece=>{
    const close=level===2,mid=level>0,segments=[7,12,24][level];
    const bone=0,steel=1,iron=2,brass=3,glass=4,trim=5,lamp=6,hot=7;
    function shell(id,x,stations){
      const vertices=[],indices=[];
      // Fillet the corners of each armour section with a quadratic arc.
      // Extra stations at the ends roll the shoulders into the end plates.
      if(mid&&id===bone){
        const steps=close?4:2,cols=8*(steps+1),wear=[];
        const rows=[];
        const blend=(a,b,t)=>a.map((v,i)=>v+((b[i]||0)-v)*t);
        for(let i=0;i<stations.length;i++){
          const a=[...stations[i],0,0].slice(0,5);
          if(i===0||i===stations.length-1){
            const b=stations[i?i-1:1],r=Math.min(.021,a[2]*.22,Math.abs(a[0]-b[0])*.15);
            const end=[];
            for(let k=0;k<=steps;k++){
              const t=k*Math.PI/(2*steps);
              const v=blend(a,b,(1-Math.cos(t))*r/Math.abs(a[0]-b[0]));
              v[1]-=r*(1-Math.sin(t));v[2]-=r*(1-Math.sin(t));
              end.push([v,Math.sin(2*t)]);
            }
            rows.push(...(i?end.reverse():end));
          }else{
            const prev=stations[i-1],next=stations[i+1];
            rows.push([blend(a,prev,.14),0],[a,0],[blend(a,next,.14),0]);
          }
        }
        for(const [[y,w,h,z,dx],lip] of rows){
          const section=[[-.63,1],[.63,1],[1,.48],[1,-.52],[.58,-1],[-.58,-1],[-1,-.52],[-1,.48]]
            .map(([u,v])=>new V(u*w,0,v*h));
          for(let j=0;j<8;j++){
            const corner=section[j];
            const side=k=>corner.clone().lerp(section[k],Math.min(.36,.039/corner.distanceTo(section[k])));
            const a=side((j+7)%8),b=side((j+1)%8);
            for(let k=0;k<=steps;k++){
              const t=k/steps;
              const pt=a.clone().lerp(corner,t).lerp(corner.clone().lerp(b,t),t);
              vertices.push(x+dx+pt.x,y,z+pt.z);
              wear.push(Math.max(lip,4*t*(1-t)));
            }
          }
        }
        for(let r=1;r<rows.length;r++)for(let j=0;j<cols;j++){
          const a=r*cols+j,b=r*cols+(j+1)%cols;
          indices.push(a-cols,b-cols,b,a-cols,b,a);
        }
        const last=(rows.length-1)*cols;
        for(let j=1;j<cols-1;j++)indices.push(0,j+1,j,last,last+j,last+j+1);
        const geo=new T.BufferGeometry();
        geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
        geo.setAttribute('edgeWear',new T.Float32BufferAttribute(wear,1));
        geo.setIndex(indices);geo.computeVertexNormals();piece(geo,id);
        return;
      }
      for(const [y,w,h,z=0,dx=0] of stations){
        const i=vertices.length/3;
        for(const [a,b] of [[-.63,1],[.63,1],[1,.48],[1,-.52],[.58,-1],[-.58,-1],[-1,-.52],[-1,.48]])
          vertices.push(x+dx+w*a,y,z+h*b);
        if(i)for(let j=0;j<8;j++){
          const a=i+j,b=i+(j+1)%8;
          indices.push(a-8,b-8,b,a-8,b,a);
        }
      }
      const k=vertices.length/3-8;
      for(let i=1;i<7;i++)indices.push(0,i+1,i,k,k+i,k+i+1);
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
      geo.setIndex(indices);
      const flat=geo.toNonIndexed();flat.computeVertexNormals();piece(flat,id);geo.dispose();
    }
    const box=(id,x,y,z,w,l,h,angle=0)=>piece(new T.BoxGeometry(w,l,h),id,x,y,z,angle);
    const tube=(id,x,y,z,r,l,r2=r,n=segments)=>piece(new T.CylinderGeometry(r2,r,l,n),id,x,y,z);
    const rim=(id,x,y,z,r,t)=>piece(new T.TorusGeometry(r,t,5,segments).rotateX(Math.PI/2),id,x,y,z);
    shell(iron,0,[[-.99,.25,.2],[-.78,.39,.286],[-.03,.4,.245],[.86,.23,.13],[1.13,.12,.055]]);
    shell(bone,0,[[-.73,.285,.082,.222],[-.45,.315,.093,.24],[.5,.28,.115,.14],[1.11,.145,.067,.018],[1.15,.12,.04]]);
    shell(steel,0,[[-.82,.21,.06,-.255],[.08,.29,.082,-.192],[1.08,.11,.055,-.047]]);
    shell(glass,0,[[-.17,.202,.075,.277],[.08,.213,.12,.29],[.49,.178,.095,.246],[.87,.108,.036,.131]]);
    if(mid){
      shell(steel,0,[[-.32,.195,.05,.291],[-.15,.222,.077,.289],[.065,.221,.122,.289]]);
      shell(trim,0,[[.29,.203,.115,.265],[.309,.201,.114,.263]]);
      shell(trim,0,[[.765,.14,.053,.167],[.793,.132,.05,.159]]);
      tube(steel,0,-.932,0,.223,.185);
      tube(iron,0,-1.032,0,.183,.029);
      tube(steel,0,-1.051,0,.14,.017,.14,8);
      tube(steel,0,-1.064,0,.076,.015,.076,8);
      rim(trim,0,-1.042,0,.198,.013);
      if(close){
        rim(iron,0,-1.065,0,.115,.009);
        for(let i=0;i<8;i++){
          const a=i*Math.PI/4;
          piece(new T.BoxGeometry(.038,.013,.045).rotateY(a),trim,
            .128*Math.sin(a),-1.069,.128*Math.cos(a));
        }
      }
      box(lamp,0,-1.077,0,.08,.01,.009);
      for(let i=0;i<9;i++)box(trim,0,-.68+i*.038,.311+i*.003,.29,.018,.022);
      for(let i=0;i<7;i++)box(iron,0,-.74+i*.062,-.312+i*.004,.21,.036,.02);
    }
    if(close){
      // Aft docking collar, gasket, cable guides and two service rails.
      for(let j=0;j<32;j++){
        const a=j*Math.PI/16;
        piece(new T.BoxGeometry(.013,.024,.019).rotateY(a),j%4?iron:brass,
          .187*Math.sin(a),-1.057,.187*Math.cos(a));
      }
      tube(iron,0,-1.079,0,.056,.013,.056,12);
      box(lamp,0,-1.087,0,.061,.005,.008);
      for(const sign of [-1,1]){
        box(steel,.25*sign,-.994,.035,.067,.04,.19);
        for(let j=0;j<6;j++)box(iron,.25*sign,-1.016,-.023+j*.024,.06,.015,.01);
        tube(brass,.474*sign,-.9,.025,.038,.017);
        tube(iron,.474*sign,-.914,.025,.031,.016);
        for(let j=0;j<4;j++){
          box(trim,sign*(.062+.034*j),-.974,.21,.016,.07,.015);
          box(steel,sign*(.07+.037*j),-.979,-.21,.024,.07,.023);
        }
      }
    }
    for(const s of [-1,1]){
      // Swept struts, wing tips and outboard drive housings.
      shell(steel,0,[[-.85,.235,.053,-.09,.51*s],[-.61,.4,.09,-.06,.63*s],
        [-.45,.42,.08,-.05,.65*s],[.51,.16,.035,0,.31*s],[.68,.07,.022,0,.25*s]]);
      shell(bone,.628*s,[[-.862,.156,.23,.013],[-.51,.178,.26,.04],[.11,.15,.18,.06,-.04*s],[.55,.069,.067,.024,-.139*s]]);
      shell(steel,.73*s,[[-.92,.135,.095,-.177],[-.42,.17,.13,-.133],[.1,.06,.04,-.04,-.133*s]]);
      tube(lamp,s*1.01,-.546,-.04,.022,.194);
      if(mid){
        shell(bone,.35*s,[[-.902,.055,.124,.055],[-.552,.107,.18,.07],[.15,.066,.124,.093],[.835,.041,.054,.057,-.14*s]]);
        shell(steel,.34*s,[[-.83,.012,.115,.22],[-.642,.018,.137,.21],[-.25,.012,.048,.196]]);
        box(brass,.628*s,-.44,.3,.118,.046,.012);
        box(trim,.627*s,-.51,.3,.198,.046,.013);
        tube(iron,.48*s,-.46,.028,.064,.89);
        tube(trim,.48*s,-.67,.028,.067,.09);
        tube(brass,.48*s,-.86,.028,.057,.052);
        tube(iron,.51*s,.46,.032,.071,.23,.055);
        tube(8,.51*s,.576,.032,.045,.013);
        box(steel,s*.237,-.913,-.16,.1,.207,.138);
        box(lamp,s*.238,-1.021,-.17,.062,.012,.014);
      }
      if(close){
        // Exposed return lines, vent banks and panel fasteners.
        for(let j=0;j<3;j++){
          tube(j===1?brass:steel,s*(.424+j*.036),-.72,.123-j*.02,.014,.41);
          tube(trim,s*(.424+j*.036),-.91,.123-j*.02,.018,.043);
          box(steel,s*.237,-1.026,-.138-j*.028,.08,.019,.009);
        }
        box(iron,s*.794,-.494,.062,.029,.45,.109);
        for(let j=0;j<11;j++)box(trim,s*.812,-.694+.04*j,.062,.015,.012,.09);
        for(let j=0;j<7;j++){
          box(steel,s*(.751-.045*j),-.201+.093*j,.058,.026,.062,.013);
          tube(iron,s*.217,.12+j*.062,.208-j*.012,.012,.048,.012,6);
        }
        for(let j=0;j<12;j++){
          const a=j*Math.PI/6;
          tube(trim,.165*Math.sin(a),-1.055,.165*Math.cos(a),.009,.024,.009,6);
          box(steel,s*.345,-.52+.042*j,.25-.006*j,.097,.021,.02);
        }
        for(let j=0;j<5;j++){
          tube(j===0?brass:trim,s*(.268+.026*j),-.813,.189,.01,.285,.01,7);
          box(iron,s*.622,-.385+j*.043,.289-.005*j,.132,.022,.013);
          box(iron,s*.322,-.954,-.046+j*.033,.056,.095,.014);
        }
        box(iron,s*.24,-.647,.299,.052,.22,.038);
        box(lamp,s*.24,-.665,.32,.016,.095,.008);
        for(let j=0;j<3;j++)box(brass,s*.32,-.158+.032*j,.215-.003*j,.061,.012,.01);
      }
      for(let j=-1;j<=1;j++){
        const x=s*(.691-.087*j),z=.244*j-.016,y=-1.126+.035*j;
        if(!mid){
          tube(iron,x,y+.166,z,.141,.308,.133);
          tube(hot,x,y,z,.092,.036,.096);
          continue;
        }
        // The bell is open all the way to the recessed emitter. No end
        // faces on the outer sleeves can cut across the combustion chamber.
        const lathe=(id,profile)=>piece(new T.LatheGeometry(
          profile.map(([r,d])=>new T.Vector2(r,d)),close?32:12),id,x,y,z);
        lathe(11+j,close?[
          [.069,.091],[.071,.079],[.075,.075],[.076,.064],[.073,.061],
          [.076,.058],[.084,.053],[.086,.048],[.083,.044],[.085,.042],
          [.094,.029],[.097,.025],[.095,.02],[.097,.017],[.102,.003],
          [.103,-.008],[.108,-.014],[.12,-.016],[.129,-.009],[.136,.004],
          [.139,.061],[.147,.067],[.148,.15],[.133,.32]
        ]:[[.069,.091],[.085,.045],[.103,-.009],[.12,-.016],[.14,.007],[.14,.32]]);
        lathe(15+j,[[0,.093],[.045,.089],[.071,.085]]);
        rim(trim,x,y-.008,z,.121,.006);
        if(close){
          rim(brass,x,y+.06,z,.141,.004);
          rim(trim,x,y+.149,z,.147,.006);
          rim(trim,x,y+.082,z,.147,.006);
          for(let k=0;k<16;k++){
            const a=k*Math.PI/8;
            piece(new T.BoxGeometry(.02,.068,.012).rotateY(a),k%4?steel:trim,
              x+.139*Math.sin(a),y+.039,z+.139*Math.cos(a));
          }
        }
      }
    }
  }));
}
const hullShader=alloy+`
  varying float finish;
  uniform vec4 drive;
  void main(){
    float id=floor(finish+.5);
    vec3 norm=normalize(N);
    vec3 v=isOrthographic?vec3(viewMatrix[0][2],viewMatrix[1][2],viewMatrix[2][2]):normalize(cameraPosition-w);
    vec3 l=normalize(keyPos-w+vec3(.0001));
    float sun=max(0.,dot(norm,l));
    float edge=pow(1.-clamp(dot(norm,v),0.,1.),3.);
    vec3 base=finish<.5?vec3(.96,.854,.657):finish<1.5?vec3(.105,.182,.27):
      finish<2.5?vec3(.031,.04,.056):finish<3.5?vec3(.73,.38,.09):
      finish<4.5?vec3(.009,.05,.095):vec3(.33,.38,.42);
    float brush=n(p*vec3(740.,29.,640.));
    float grain=n(p*vec3(210.,306.,240.));
    float variation=n(p*27.);
    float x=abs(p.x);
    float ridge=clamp((finish-id)*4.,0.,1.);
    float nick=smoothstep(.46,.76,grain*.63+variation*.37)*ridge;
    float scratch=smoothstep(.79,.93,brush)*smoothstep(.4,.7,variation);
    // Narrow machined grooves, with a dark bed and a catching lip.
    float groove=fract(p.y*3.7+x*.51)-.5;
    float seam=abs(groove);
    float panel=id<1.5?mix(.13,1.,smoothstep(.004,.028,seam))*(.93+.11*variation):1.;
    float lip=id<1.5?smoothstep(.006,.012,groove)*(1.-smoothstep(.012,.018,groove)):0.;
    if(id==0.)base=mix(base,vec3(.26,.29,.32),nick*.85);
    vec3 R=reflect(-v,norm);
    float highlight=max(0.,dot(R,l));
    float spec=pow(highlight,id==0.?82.:46.+brush*90.);
    vec3 env=textureCube(skyMap,R).rgb;
    float ceramic=1.-step(.5,id);
    float metalness=1.-ceramic*.73;
    float brushed=1.+metalness*(brush-.5)*.38;
    float roughness=.92+.13*grain+scratch*.46;
    vec3 sunlight=vec3(1.,.865,.67);
    vec3 c=base*panel*brushed*(vec3(.079,.102,.14)+1.04*sun*sunlight+.022*grain+.13*state.x);
    float sheen=pow(max(0.,dot(R,l)),9.)*.24;
    c+=roughness*(.19+metalness*.55+edge*.46)*(env*.58+edge*.13+
       sunlight*(spec*3.3+sheen+lip*sun*.42));
    c+=vec3(.76,.84,1.)*(ridge*.11+metalness*.052)*pow(max(R.z,0.),6.);
    c+=sunlight*(.19*ridge+.25*nick+.11*scratch)*sun;
    // Dark contact shadows at the shoulder joints and recessed aft equipment.
    float valley=smoothstep(.29,.48,x)*(1.-smoothstep(.49,.61,x));
    float occlusion=1.-.83*valley*(1.-smoothstep(.07,.29,p.z));
    if(p.y<-.6)occlusion*=.42+.58*smoothstep(-.98,-.6,p.y);
    if(id==4.){
      c=vec3(.002,.01,.023)+env*.76+vec3(.28,.58,.81)*
         (.33*edge+.38*drive.w+pow(max(0.,R.z),14.)*.24+spec);
      float streak=(p.y-.15-(drive.z-.4)*2.7)+.7*p.x;
      c+=vec3(1.,.86,.56)*exp(-streak*streak*96.)*drive.w;
    }else{
      c*=occlusion;
      if(id==0.&&p.y<-.8)c*=.33;
      if(id==0.&&x>.49&&p.z<.1)c*=.16;
      if(id<=1.&&p.y>-.76){
        float line=abs(fract((p.y+x*.26)*5.)-.5);
        float strip=abs(x-.583+.105*p.y);
        if(strip<.024&&p.z>.12)c*=vec3(.21,.25,.32);
        if(strip<.007&&p.z>.12)c+=vec3(.36,.16,.02);
        if(line<.02&&p.z>.08)c*=.33;
      }
    }
    float thrust=max(.0,state.z-drive.x*sign(p.x)*.29);
    float pulse=.985+.015*sin(12.*state.y+14.*p.z+3.*p.x);
    if(p.y<-.78&&abs(p.x)>.46)c+=vec3(1.,.36,.052)*(.003+.018*thrust)*smoothstep(.78,1.19,-p.y);
    if(id==6.)c=vec3(.69,1.3,1.7);
    if(id==8.)c=vec3(1.,.47,.15)*(.09+drive.y*3.);
    if(id==7.)c=vec3(1.,.32,.042)*(1.1+thrust*2.);
    if(id>=10.){
      // Local cylindrical coordinates keep the rings centred on each bell.
      float row=id-(id<14.?11.:15.);
      vec2 bore=vec2(x-.691+.087*row,p.z+.016-.244*row);
      float r=length(bore),d=p.y+1.126-.035*row;
      float angle=atan(bore.y,bore.x+.000001);
      float burn=(.58+thrust*1.42)*pulse;
      if(id<14.){
        float temper=smoothstep(.004,.096,d);
        vec3 oxide=mix(vec3(.155,.071,.038),vec3(.046,.062,.099),temper);
        float ribs=.5+.5*cos(angle*32.);
        c=oxide*(.28+sun+.3*brush)+vec3(1.,.84,.6)*(spec+.19*edge);
        if(r<.108){
          float ring=exp(-450.*abs(d-.024))+exp(-390.*abs(d-.049))+exp(-490.*abs(d-.072));
          float heat=.012+.24*pow(clamp(d/.09,0.,1.),2.);
          c=c*.31+vec3(1.,.255,.038)*burn*(heat*(.63+.37*ribs)+ring*.37);
        }
      }else{
        float f=r/.071;
        float fire=n(vec3(bore*72.,state.y*3.+row));
        float flame=exp(-5.6*f*f)*(.75+.53*fire);
        c=(vec3(1.,.205,.016)*(.36+.47*fire)+vec3(4.6,2.97,1.14)*flame)*burn;
        c*=1.-.64*smoothstep(.84,1.,f);
      }
    }
    gl_FragColor=vec4(fadeArea(c),1.);
`;
// One light mesh. The shader stretches the plume along the nozzle axis,
// rotating its width toward the eye so there is no crossing pair of sheets.
function shipLight(){
  return shared('jetSheets',()=>assembly(piece=>{
    for(const s of [-1,1]){
      for(let i=-1;i<=1;i++){
        const x=s*(.691-.087*i),y=-1.151+.035*i,z=.244*i-.016;
        piece(new T.PlaneGeometry(.76,.76).rotateX(Math.PI/2),0,x,y,z);
        piece(new T.PlaneGeometry(.3,1),1,x,y,z);
      }
      piece(new T.PlaneGeometry(.25,.25).rotateX(Math.PI/2),2,s*.51,.586,.032);
      piece(new T.PlaneGeometry(.125,1),3,s*.51,.586,.032);
      piece(new T.PlaneGeometry(.08,1),5,s*1.03,-.54,-.04);
    }
  },[]));
}
const jetVS=`
  attribute float part;
  varying vec2 q;
  varying float intensity,plume,facing,seed;
  uniform vec4 state,drive;
  void main(){
    q=uv*2.-1.;
    plume=mod(part,2.);
    float s=sign(position.x);
    seed=position.z*27.+s*5.;
    intensity=part>3.5?max(0.,-s*drive.x):
      part>1.5?drive.y:max(0.,state.z-drive.x*s*.29);
    vec3 pos=position;
    facing=1.;
    if(plume>.5){
      float radius=part==1. ? .15 : part==3. ? .0625 : .04;
      vec3 source=pos-vec3(q.x*radius,.5*q.y,0.);
      vec3 dir=part>3.5?vec3(s,0.,0.):vec3(0.,part==1.?-1.:1.,0.);
      vec3 axis=normalize(normalMatrix*dir);
      vec3 eye=isOrthographic?vec3(0.,0.,1.):normalize(-(modelViewMatrix*vec4(source,1.)).xyz);
      vec3 side=cross(axis,eye);
      facing=smoothstep(.035,.3,length(side));
      vec3 across=normalize((vec4(side,0.)*modelViewMatrix).xyz+vec3(.000001));
      float extent=part==1.?(.055+.48*intensity+.44*intensity*intensity):
        (part==3.?.56:.3)*intensity;
      pos=source+across*q.x*radius*1.42+dir*.5*(1.-q.y)*extent;
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
  }`;
const jetFS=`
  varying vec2 q;
  varying float intensity,plume,facing,seed;
  void main(){
    float r=dot(q,q);
    float a=exp(-6.5*r)*(.042+.27*intensity)+exp(-28.*r)*.13*intensity;
    vec3 color=vec3(1.45,.51,.12)+vec3(.1,.24,.28)*intensity;
    if(plume>.5){
      float t=.5-.5*q.y;
      float flow=t*7.-state.y*12.;
      float wave=n(vec3(q.x*3.,flow,seed))-.5;
      // Keep the hot spot near the throat. Let the gold envelope carry the tail.
      float width=(.86+.12*sin(5.*t)-.58*t)*(1.+.09*wave);
      float x=(q.x+wave*.09*t)/width;
      float core=exp(-10.*x*x-37.*t*t);
      float flame=exp(-3.1*x*x)*(1.+wave*.32);
      float fade=(1.-smoothstep(.08,1.,t))*smoothstep(0.,.045,t);
      a=(.77*flame+.49*core)*exp(-.95*t)*intensity*facing*fade;
      vec3 gold=mix(vec3(.82,.139,.009),vec3(1.5,.49,.055),flame);
      color=mix(gold,vec3(3.2,2.48,1.51),core);
      // Flecks carried by the boost plume, evaluated only on its sheets.
      if(intensity>1.){
        vec2 stream=vec2(x*7.,flow*1.35);
        float spark=step(.87,n(vec3(floor(stream),seed)));
        vec2 cell=(fract(stream)-.5)*vec2(11.,3.);
        a+=spark*exp(-dot(cell,cell))*(intensity-1.)*facing*fade*flame;
      }
    }
    gl_FragColor=vec4(color,a*(1.-state.w*.7));
`;
HG.createShip=function(){
  const g=group('Ship'),body=group('Ship:hull'),data=style(g);
  g.add(body);
  data.drive=new T.Vector4();
  const hull=paint(add(body,spacecraft(2),shader('hull',hullShader,{},partVS)),data);
  const jets=visual(paint(add(body,shipLight(),shader('jet',jetFS,{...glow,side:T.DoubleSide},jetVS)),data));
  jets.frustumCulled=false;
  let thrust=0,boost=0,brake=0,turn=0,transition=0,lod='auto';
  // Hide only the visual body during first person. The root is still
  // available for the host to move and for the chase camera to follow.
  const levels=['cursor','medium','close'],pos=new V(),scale=new V();
  function detail(i){
    if(g.currentLOD===levels[i])return;
    hull.geometry=spacecraft(i);g.currentLOD=levels[i];
  }
  detail(2);
  g.setLOD=value=>{
    if(value!=='auto'&&!levels.includes(value))throw new RangeError('Unknown ship LOD');
    lod=value;if(value!=='auto')detail(levels.indexOf(value));
  };
  let bank=0,roll=0,started=false,pitch=0,velocity=0;
  g.setBank=r=>{bank=r;if(!started)body.rotation.y=roll=r;};
  g.setThrust=v=>thrust=sat(v);
  g.setBoost=v=>boost=sat(v);
  g.setBrake=v=>brake=sat(v);
  g.setTurn=v=>turn=Math.min(1,Math.max(-1,v));
  g.setTransition=t=>{
    transition=sat(t);body.visible=transition<1;
    data.drive.z=transition;data.drive.w=Math.pow(Math.sin(transition*Math.PI),5);
  };
  g.getTransition=()=>transition;
  g.getDrive=()=>(thrust+.65*boost)*(1-brake)+.36*Math.sin(transition*Math.PI);
  g.update=(dt,camera,height=frameHeight/(window.devicePixelRatio||1))=>{
    data.state.y+=dt;
    const time=data.state.y,target=g.getDrive();
    const damp=(from,to,rate)=>!started||dt===0?to:to+(from-to)*Math.exp(-dt*rate);
    data.state.z=damp(data.state.z,target,target>data.state.z?18:12);
    data.drive.x=damp(data.drive.x,turn,15);
    data.drive.y=damp(data.drive.y,brake,19);
    roll=damp(roll,bank,10);
    // Analytic underdamped spring for a small nose dip and recovery.
    // Motion belongs to the hull alone, preserving host steering and picking.
    const rest=.024*target-.063*brake;
    const error=pitch-rest,w=10,d=7,s=Math.sin(dt*w),c=Math.cos(dt*w),a=Math.exp(-dt*d);
    pitch=rest+a*(error*c+(velocity+d*error)*s/w);
    velocity=a*(velocity*c-(d*velocity+(w*w+d*d)*error)*s/w);
    const motion=g.currentLOD==='cursor'?0:1-transition;
    const idle=motion*(1-sat(target*3+brake+Math.abs(turn)));
    body.position.z=.008*idle*Math.sin(time*1.34);
    body.rotation.set(motion*(pitch+.0016*boost*Math.sin(time*52))+.005*idle*Math.sin(time),
      roll+.008*idle*Math.sin(time*.85),-.031*motion*data.drive.x);
    started=true;
    if(camera&&height&&lod==='auto'){
      g.getWorldPosition(pos);g.getWorldScale(scale);
      camera.updateWorldMatrix(true,false);pos.applyMatrix4(camera.matrixWorldInverse);
      const px=1.15*scale.y*height*camera.projectionMatrix.elements[5]/
        (camera.isOrthographic?1:Math.max(.001,-pos.z));
      detail(px<72?0:px<225?1:2);
    }
  };
  return g;
};
// The host supplies world flight and the transition clock. Follow orientation
// with damping, keeping the pivot on the moving ship even at high speed.
HG.createChaseCamera=function(ship,camera,{lag=.14,fov=camera.fov,fovGain=5,distance=4.5,height=1.56}={}){
  const point=new V(),offset=new V(),scale=new V();
  const aim=new T.Quaternion(),follow=new T.Quaternion(),parent=new T.Quaternion();
  const pitch=new T.Quaternion(),axis=new V(1,0,0);
  let enabled=true,snap=true,zoom=fov;
  const api={lag,fov,fovGain,distance,height,
    setEnabled(on){enabled=!!on;if(!enabled)snap=true;},
    update(dt){
      if(!enabled)return;
      ship.updateWorldMatrix(true,false);
      ship.matrixWorld.decompose(point,aim,scale);
      const t=ship.getTransition(),k=t*t*(3-2*t);
      const damping=snap||api.lag<=0?1:1-Math.exp(-Math.max(0,dt)/api.lag);
      follow.slerp(aim,k===1?1:1-Math.pow(1-damping,1/(1-k)));snap=false;
      zoom+=(api.fov+api.fovGain*ship.getDrive()-zoom)*damping;
      offset.set(0,-api.distance+(api.distance+1.16)*k,api.height+(.52-api.height)*k);
      offset.multiply(scale).applyQuaternion(follow);
      camera.position.copy(point).add(offset);
      camera.quaternion.copy(follow).multiply(pitch.setFromAxisAngle(axis,Math.PI/2-.075*(1-k)));
      if(camera.parent){
        camera.parent.updateWorldMatrix(true,false);
        camera.parent.worldToLocal(camera.position);
        camera.quaternion.premultiply(camera.parent.getWorldQuaternion(parent).invert());
      }
      const target=zoom+(api.fov-zoom)*k;
      if(camera.fov!==target){camera.fov=target;camera.updateProjectionMatrix();}
      camera.updateMatrixWorld();
    }
  };
  return api;
};
HG.createChaseReticle=function(container=document.body){
  const node=document.createElement('div');
  const position=container.style.position;
  const relative=container!==document.body&&getComputedStyle(container).position==='static';
  if(relative)container.style.position='relative';
  node.style.cssText='position:'+(container===document.body?'fixed':'absolute')+
    ';left:0;top:0;pointer-events:none;z-index:3;width:114px;height:78px;filter:drop-shadow(0 0 3px #112430)';
  node.setAttribute('aria-hidden','true');
  node.innerHTML=`<svg width="114" height="78" viewBox="-57 -39 114 78" fill="none" stroke="#c0ebfa" stroke-width=".8">
    <circle r="2" fill="#ffe1a3" stroke="none"/><circle r="7" opacity=".68"/>
    <circle r="29" stroke-dasharray="1 4.062" opacity=".78"/>
    ${[0,90,180,270].map(a=>`<g transform="rotate(${a})">
      <path d="M11 0H23M27 0H34M24 5A24.5 24.5 0 0 1 5 24" />
      <path stroke="#ffda8b" stroke-width="1.6" d="M17 6A18 18 0 0 1 6 17"/></g>`).join('')}
    <path d="M-55 -5H-43L-38 0L-43 5H-50M55 -5H43L38 0L43 5H50"/></svg>`;
  container.append(node);node.hidden=true;
  return {setPosition(x,y){node.style.transform='translate('+(x-57)+'px,'+(y-39)+'px)';},
    show(on=true){node.hidden=!on;},hide(){node.hidden=true;},dispose(){node.remove();if(relative)container.style.position=position;}};
};
// First-person display. Positions and target radii use container-local CSS px.
// Radar x/y are offsets in a unit disc (+y down), heading is clockwise radians
// from up. sphere accepts a point, a point index, or a matching id/name.
// Stages accept names or zero-based indices. Date strings are shown verbatim.
HG.createHUD=function(container){
  const host=document.createElement('div');
  const staticParent=getComputedStyle(container).position==='static'&&container!==document.body;
  const oldPosition=container.style.position;
  if(staticParent)container.style.position='relative';
  host.style.cssText='position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2;opacity:0;transition:opacity .32s;contain:layout paint style';
  if(container===document.body)host.style.position='fixed';
  host.setAttribute('aria-hidden','true');
  const root=host.attachShadow({mode:'open'});
  const ticks=(r,count,length)=>Array.from({length:count},(_,i)=>
    `<path transform="rotate(${360*i/count})" d="M0 -${r}v${i%5?length:length*2.5}"/>`).join('');
  const hex='M-10 0 -5 -8.66H5L10 0 5 8.66H-5Z';
  const sand='#e2b764',steel='#8fa6bd';
  const stageOf=v=>typeof v==='number'?v:HG.stages.indexOf(String(v).toLowerCase());
  const cap=s=>s[0].toUpperCase()+s.slice(1);
  const color=a=>HG.areas[String(a).toLowerCase()]||steel;
  // Distinct silhouettes, with progressively shallower stellations.
  function glyph(i){
    if(i===7)return '<circle r="18"/><ellipse rx="8" ry="18"/><ellipse rx="18" ry="7"/>';
    const count=[6,6,8,10,12,16,22][i],depth=[8,8,10,12,13,15,17][i];
    const point=(j,r)=>[Math.sin(j*Math.PI/count)*r,-Math.cos(j*Math.PI/count)*r].map(n=>n.toFixed(2)).join(' ');
    let outline='',faces='';
    for(let j=0;j<count*2;j++){
      outline+=(j?'L':'M')+point(j,j%2?depth:21);
      if(!(j%2))faces+='M'+point(j-1,depth)+'L'+point(j+1,depth)+'M0 0L'+point(j,21);
    }
    return `<path d="${outline}Z" fill="${i?'#e2b76432':'none'}"/><path d="${faces}" opacity=".8" stroke-width=".8"/>`;
  }
  root.innerHTML=`<style>
  :host{--gold:#e2b764;--blue:#8fa6bd;--dark:#090e16;--edge:clamp(16px,3.5vw,65px);
    color:#dae7f4;font:13px Inter,system-ui,sans-serif;text-shadow:0 1px 4px #000;user-select:none}
  *{box-sizing:border-box} [hidden]{display:none!important}
  svg{display:block;fill:none;stroke:currentColor;stroke-width:1;stroke-linejoin:round}
  .fixed{position:absolute} .full{width:100%;height:100%;inset:0}
  .caps{font:600 10px "Space Grotesk",system-ui,sans-serif;text-transform:uppercase;letter-spacing:2.1px;color:#a6bdd4}
  .glass{background:linear-gradient(115deg,#09121ee8,#0c1420a6);clip-path:polygon(0 13px,13px 0,calc(100% - 13px) 0,100% 13px,100% calc(100% - 13px),calc(100% - 13px) 100%,13px 100%,0 calc(100% - 13px))}
  #location{top:3.7%;left:50%;transform:translateX(-50%);display:flex;align-items:center;max-width:75%;padding:10px 25px;gap:16px;border-block:1px solid #8fa6bd73;color:#bcd0e4;font-size:14px}
  #location span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  #location span:last-child{font:600 16px "Space Grotesk",system-ui,sans-serif;color:#f9d996}
  #location i{width:6px;height:6px;border:solid var(--gold);border-width:1px 1px 0 0;transform:rotate(45deg);flex:none}
  #left,#right{bottom:5.6%;transform:scale(var(--scale));color:var(--blue)}
  #left{left:var(--edge);width:254px;transform-origin:bottom left}
  #right{right:var(--edge);width:208px;transform-origin:bottom right}
  #ladder{width:218px;padding:14px 12px 13px 16px;margin-bottom:11px;background:linear-gradient(90deg,#060d16de,#08111db0,transparent)}
  .row{display:grid;align-items:center;height:32px;grid-template-columns:31px 1fr auto;font-size:12px;position:relative;color:#91a7bf}
  .row svg{width:23px;height:24px;overflow:visible}
  .row:not(:last-child):after{content:'';height:10px;border-left:1px solid currentColor;position:absolute;left:11px;bottom:-5px;opacity:.52}
  .reached{color:#c9d9e9}.reached svg,.now,.now time{color:var(--gold)}
  .now{font-weight:600;background:linear-gradient(90deg,#e2b76420,transparent)}
  time{font:11px Inter,system-ui,sans-serif;color:#aec0d4}
  #neuron,#activity{border-block:1px solid #8fa6bd6b}
  #neuron{display:flex;align-items:center;gap:12px;padding:12px 15px}
  #mix{width:82px;flex:none;color:var(--gold)}
  #neuron div{min-width:0}
  strong{display:block;color:#f0f5fb;font:500 20px "Space Grotesk",system-ui,sans-serif;margin:4px 0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
  #stage{font-size:12px;color:#f1cd85}
  #activity{padding:13px 16px 10px;margin-bottom:19px}
  #activity div{display:flex;justify-content:space-between;align-items:center}
  #activity span{color:var(--gold);font-size:11px}
  #radar{width:100%;background:radial-gradient(circle,#0a131ed4 49%,#0a131ea8 68%,transparent 69%);border-radius:50%}
  #reticle,#target,#forks>div{position:absolute;left:0;top:0;color:#ffe0a1;filter:drop-shadow(0 1px 2px #000)}
  #reticle{left:50%;top:50%;transform:translate(-50%,-50%)}
  #target svg{position:absolute;transform:translate(-50%,-50%);overflow:visible}
  #target path,#target circle{vector-effect:non-scaling-stroke}
  #target span,.marker span{position:absolute;white-space:nowrap;left:0;transform:translateX(-50%);padding:5px 12px;
    background:#070e19c9;max-width:40vw;overflow:hidden;text-overflow:ellipsis;font:500 14px "Space Grotesk",system-ui,sans-serif}
  #target span{border-top:1px solid var(--gold);color:#ffe0a1;letter-spacing:1px}
  .marker svg{position:absolute;left:-20px;bottom:0}
  .marker span{bottom:44px;color:#e0eaf5;border-bottom:2px solid var(--area)}
  .marker.selected span{color:#ffdf9e;background:#171612ed}
  .marker.selected svg path:first-child{stroke-width:2;fill:#211c12;stroke:#ffda85}
  .marker.selected span:before{content:'◆';font-size:9px;color:#ffda85;margin-right:6px}
  .marker:not(.selected){color:#a1bbd6!important}
  :host(.compact) #location{gap:8px;padding:7px 14px;max-width:94%;font-size:12px}
  :host(.compact) #location span:last-child{font-size:14px}
  :host(.compact) .marker span,:host(.compact) #target span{font-size:12px;padding:4px 7px}
  :host(.compact) #ladder{padding:6px 9px;background:linear-gradient(90deg,#060d16df,#08111dcc 95%,transparent)}
  :host(.compact) .row{height:25px}
  :host(.compact) .row:not(:last-child):after{height:4px;bottom:-2px}
  :host(.compact) .row,:host(.compact) #stage{font-size:14px}
  :host(.compact) time,:host(.compact) .caps,:host(.compact) #activity span{font-size:13px}
  :host(.compact) #activity{margin-bottom:10px}
  @media(prefers-reduced-motion:reduce){:host{transition:none!important}}
  </style>
  <svg class="fixed full" style="color:#8fa6bd"><path id="rim" opacity=".54"/><path id="accents" stroke="#e2b764"/></svg>
  <div id="location" class="fixed glass" hidden></div>
  <div id="left" class="fixed">
    <div id="ladder" hidden>${HG.stages.map((s,i)=>`<div class="row"><svg viewBox="-12 -12 24 24"><path d="${hex}" fill="#0c1622"/><g transform="scale(.29)" stroke-width="2.6">${glyph(i)}</g></svg>${cap(s)}<time></time></div>`).reverse().join('')}</div>
    <div id="neuron" class="glass" hidden><svg id="mix" viewBox="-44 -44 88 88">
      <circle r="32" stroke="#8fa6bd55"/><g stroke="#8fa6bd99">${ticks(43,60,1.5)}</g>
      <g transform="rotate(-90)" stroke-width="4">${areas.map(a=>`<circle r="37" pathLength="100" stroke="${color(a)}"/>`).join('')}</g>
      <g id="symbol"/></svg><div><div class="caps">Neuron</div><strong></strong><div id="stage"></div></div></div>
  </div>
  <div id="right" class="fixed">
    <div id="activity" class="glass" hidden><div><b class="caps">Activity</b><span>30 days</span></div>
      <svg viewBox="0 0 176 52"><path stroke="#8fa6bd44" d="M1 17h174M1 33h174M1 49h174" stroke-dasharray="2 3"/>
      <path id="wave" stroke="#e2b764" stroke-width="1.6"/><path id="bars" stroke="#e2b76455" stroke-width="3"/></svg></div>
    <svg id="radar" viewBox="-106 -106 212 212" hidden>
      <circle r="104" stroke-opacity=".5"/><g opacity=".72">${ticks(101,80,3)}</g>
      <circle r="90"/><g stroke-opacity=".37"><circle r="60"/><circle r="30"/><path d="M0 -90v180M-90 0H90"/></g>
      <g id="heading" stroke="#e2b764"><path d="M0 0L-29 -85A90 90 0 0 1 29 -85Z" fill="#e2b76421" stroke-opacity=".42"/><path d="M-4 -101L0 -94 4 -101Z" fill="#e2b764"/></g>
      <g id="points" stroke="none"/><circle id="here" r="9" stroke="#f8ce7d" stroke-width="1.5"/>
      <path id="pointer" d="M-4 4L0 -5 4 4 0 2Z" stroke="#f8ce7d" fill="#f8ce7d"/>
    </svg>
  </div>
  <div id="target" hidden><svg viewBox="-100 -100 200 200">
    <circle r="86" stroke="#98b7d5" opacity=".65"/><circle r="94" stroke-dasharray="2 5.38" opacity=".8"/>
    <circle r="100" stroke-dasharray="56 101.08" transform="rotate(29)" stroke-width="2"/>
    ${[0,90,180,270].map(a=>`<path transform="rotate(${a})" d="M-3 -102L0 -97 3 -102Z" fill="#e2b764"/>`).join('')}
    </svg><span></span></div>
  <div id="forks"></div>
  <svg id="reticle" width="54" height="54" viewBox="-27 -27 54 54" hidden>
    <circle r="14" stroke-dasharray="13 9" transform="rotate(19)"/><path d="M-25 0h16M25 0H9M0 -25v16M0 25V9"/>
    <circle r="1.8" fill="#ffdf9e"/></svg>`;
  container.append(host);
  const el=id=>root.getElementById(id);
  const attr=(node,key,v)=>{if(node.getAttribute(key)!==String(v))node.setAttribute(key,v);};
  const visible=(node,on)=>{if(node.hasAttribute('hidden')===!!on)node.toggleAttribute('hidden',!on);};
  const write=(node,v)=>{v=String(v??'');if(node.textContent!==v)node.textContent=v;};
  function resize(){
    const w=host.clientWidth,h=host.clientHeight,small=w<680||h<540;
    host.classList.toggle('compact',small);
    host.style.setProperty('--scale',Math.max(0,Math.min(1.18,w/1040+0.36,h/(small?455:630),(w-40)/480)));
    let rim='',gold='';
    for(const x of [1,-1])for(const y of [1,-1]){
      const xy=(a,b)=>[x>0?a:w-a,y>0?b:h-b].join(' ');
      rim+='M'+xy(w*.34,14)+'L'+xy(94,14)+'Q'+xy(16,14)+' '+xy(16,92)+'L'+xy(16,h*.39);
      gold+='M'+xy(96,14)+'h'+x*47+'M'+xy(16,h*.39)+'l'+x*5+' '+y*8;
      for(let j=0;j<7;j++)rim+='M'+xy(16,h/2-j*9)+'h'+x*(j%3?5:10);
    }
    attr(el('rim'),'d',rim);attr(el('accents'),'d',gold);
  }
  const observer=new ResizeObserver(resize);observer.observe(host);resize();
  const move=(node,x,y)=>{
    if(node.px===x&&node.py===y)return;
    node.px=x;node.py=y;node.style.transform=`translate(${x}px,${y}px)`;
  };
  const rows=Array.from(el('ladder').children).reverse(),bands=el('mix').querySelectorAll('[pathLength]');
  const forks=[],target=el('target'),ring=target.firstElementChild,caption=target.lastElementChild;
  const dots=[];
  const paths=areas.concat('_').map(a=>{
    const path=document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('fill',color(a));el('points').append(path);return path;
  });
  let previousStage=-1;
  return {
    show(on){host.style.opacity=on?'1':'0';attr(host,'aria-hidden',!on);},
    setLocation(parts){
      const bar=el('location');
      visible(bar,parts.length);
      if(bar.childElementCount!==Math.max(0,parts.length*2-1)){
        bar.replaceChildren();
        parts.forEach((_,i)=>{if(i)bar.append(document.createElement('i'));bar.append(document.createElement('span'));});
      }
      parts.forEach((s,i)=>write(bar.children[2*i],s));
    },
    setReticle(on){visible(el('reticle'),on);},
    setForks(list){
      list.forEach(({x,y,label,area,active},i)=>{
        if(!forks[i]){
          const node=document.createElement('div');
          node.className='marker';
          node.innerHTML=`<svg width="40" height="40" viewBox="-20 -20 40 40"><path d="${hex}" transform="scale(1.85)" fill="#080f1be6"/>
            <path d="M-8 -6L0 1 8 -6M-8 1L0 8 8 1" stroke-width="2" stroke="var(--area)"/></svg><span></span>`;
          el('forks').append(node);forks.push(node);
        }
        const node=forks[i];visible(node,true);move(node,x,y);
        node.classList.toggle('selected',!!active);
        if(node.area!==area||!('area' in node)){
          node.style.setProperty('--area',color(area));node.area=area;
        }
        write(node.lastElementChild,label);
      });
      for(let i=list.length;i<forks.length;i++)visible(forks[i],false);
    },
    setTarget(obj){
      visible(target,obj);if(!obj)return;
      const {x,y,radius,label}=obj,r=Math.max(22,(radius+6)/.86);
      move(target,x,y);
      if(target.radius!==r){
        ring.style.width=ring.style.height=2*r+'px';caption.style.top=r+12+'px';target.radius=r;
      }
      visible(caption,label);write(caption,label);
    },
    setNeuron({title,stage,mix={}}){
      const i=stageOf(stage);
      visible(el('neuron'),true);write(root.querySelector('strong'),title);
      if(previousStage!==i){
        write(el('stage'),cap(HG.stages[i]));el('symbol').innerHTML=glyph(i);previousStage=i;
      }
      const weights=areas.map(a=>Math.max(0,+mix[a]||0)),total=weights.reduce((a,b)=>a+b,0);
      let offset=0;
      bands.forEach((node,j)=>{
        const share=total?weights[j]*100/total:0;
        visible(node,share);attr(node,'stroke-dasharray',share+' 100');attr(node,'stroke-dashoffset',-offset);offset+=share;
      });
    },
    setLadder({current,dates=[]}){
      const index=stageOf(current);visible(el('ladder'),true);
      rows.forEach((row,i)=>{
        const name='row'+(i<=index?' reached':'')+(i===index?' now':'');
        if(row.className!==name)row.className=name;
        write(row.lastElementChild,i<=index?(dates[i]??dates[HG.stages[i]]):'');
      });
    },
    setRadar({points,heading=0,sphere}){
      visible(el('radar'),true);
      const direction='rotate('+heading*180/Math.PI+')';
      attr(el('heading'),'transform',direction);attr(el('pointer'),'transform',direction);
      const here=el('here');
      let current=typeof sphere==='object'?sphere:typeof sphere==='number'?points[sphere]:null;
      // Heading changes often. Only rebuild the seven batched SVG paths
      // when a displayed point changes, even for in-place data edits.
      let dirty=dots.length!==points.length;
      dots.length=points.length;
      for(let i=0;i<points.length;i++){
        const p=points[i];
        if(sphere!=null&&(sphere===p.id||sphere===p.name))current=p;
        const dot=dots[i]||(dots[i]={});
        const x=Math.round(85*p.x),y=Math.round(85*p.y),inside=p.x*p.x+p.y*p.y<=1;
        if(dot.x===x&&dot.y===y&&dot.area===p.area&&dot.kind===p.kind&&dot.inside===inside)continue;
        dirty=true;
        Object.assign(dot,{x,y,area:p.area,kind:p.kind,inside});
        const index=areas.indexOf(String(p.area).toLowerCase());
        dot.bucket=index<0?areas.length:index;
        const r=p.kind==='sphere'?4:p.kind==='note'?1.35:2.35;
        dot.path=inside?`M${x-r} ${y}a${r} ${r} 0 1 0 ${r*2} 0a${r} ${r} 0 1 0 ${-2*r} 0`:'';
      }
      if(dirty){
        const d=paths.map(()=>'');
        for(const dot of dots)d[dot.bucket]+=dot.path;
        paths.forEach((node,i)=>attr(node,'d',d[i]));
      }
      visible(here,current);if(current){attr(here,'cx',85*current.x);attr(here,'cy',85*current.y);}
    },
    setActivity(counts){
      const max=Math.max(1,...counts);let line='',bars='';
      for(let i=0;i<30;i++){
        const x=1+6*i,y=49-42*Math.max(0,counts[i]||0)/max;
        line+=(i?'L':'M')+x+' '+y;bars+='M'+x+' 49V'+y;
      }
      attr(el('wave'),'d',line);attr(el('bars'),'d',bars);visible(el('activity'),true);
    },
    dispose(){observer.disconnect();host.remove();if(staticParent)container.style.position=oldPosition;}
  };
};

// createVisor() + update(dt) uses the active Space. For manual compositing,
// pass a camera and call render(renderer,elapsedSeconds) after the world.
// Boolean power fades. Numeric power directly sets the transition fraction.
HG.createVisor=function(camera){
  const ice='#b9f5ff',cyan='#68d8f4',steel='#7ba8c3',gold='#ffd381',white='#e6fcff';
  const rad=Math.PI/180,tau=2*Math.PI,mono='ui-monospace,"SFMono-Regular",Consolas,monospace';
  const cap=s=>s.charAt(0).toUpperCase()+s.slice(1);
  const stage=v=>typeof v==='number'?v:HG.stages.indexOf(String(v).toLowerCase());
  const pad=n=>String(n).padStart(2,'0');
  const areaColors=new Set(Object.values(HG.areas));
  const pigment=a=>HG.areas[String(a).toLowerCase()]||cyan;
  const data={location:[],forks:[],reticle:false,neuron:{title:'',stage:0,mix:{}},
    ladder:{current:0,dates:[]},activity:[],radar:{points:[]},target:null};
  let power=0,bank=0,time=0,c;
  function stroke(color,width,alpha){
    c.strokeStyle=color;c.lineWidth=width;c.globalAlpha=alpha;c.stroke();c.globalAlpha=1;
  }
  function fill(color,alpha){
    c.fillStyle=color;c.globalAlpha=alpha;c.fill();c.globalAlpha=1;
  }
  function line(points,col=cyan,width=.7,alpha=.7,shade){
    c.beginPath();for(let i=0;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    if(shade){c.closePath();fill(shade,1);}
    if(width)stroke(col,width,alpha);
  }
  function arc(x,y,r,start=0,end=360,col=cyan,width=.7,alpha=.7){
    c.beginPath();c.arc(x,y,r,start*rad,end*rad);stroke(col,width,alpha);
  }
  function dot(x,y,r,col=ice,a=1){
    c.beginPath();c.arc(x,y,r,0,tau);fill(col,a);
  }
  function rect(x,y,w,h,col=ice,alpha=1){
    c.globalAlpha=alpha;c.fillStyle=col;c.fillRect(x,y,w,h);c.globalAlpha=1;
  }
  function text(s,x,y,size=8,col=steel,align='left',family=mono,weight=400,max=1000){
    c.font=weight+' '+size+'px '+family;c.textBaseline='middle';c.textAlign=align;c.fillStyle=col;
    c.fillText(String(s),x,y,max);
  }
  const title=(s,x,y,size=17,col=white,align='left',max=230)=>
    text(s,x,y,size,col,align,'"Space Grotesk",system-ui,sans-serif',500,max);
  const detail=(s,x,y,size=11,col=ice,align='left')=>text(s,x,y,size,col,align,'Inter,system-ui,sans-serif');
  function gradient(x,y,u,v,...colors){
    const g=c.createLinearGradient(x,y,u,v);colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));return g;
  }
  function halo(x,y,r,col,alpha=.2){
    const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,col+'00');
    dot(x,y,r,g,alpha);
  }
  function cross(x,y,r,col=ice,a=.75){
    line([x-r,y,x+r,y],col,.6,a);line([x,y-r,x,y+r],col,.6,a);
  }
  function hex(x,y,r,col=cyan,a=.7,bg){
    const pts=[];for(let j=0;j<=6;j++)pts.push(x+r*Math.cos(j*tau/6),y+r*Math.sin(j*tau/6));
    line(pts,col,.7,a,bg);
  }
  function cells(x,y,n=4,col=cyan){
    for(let i=0;i<n;i++)for(let k=0;k<(i%2?2:3);k++)
      hex(x+i*6.9,y+k*8+(i%2?4:0),4,col,.36,(i+k)%3?'#10314566':'#72e0ff38');
  }
  function grid(x,y,w,h,step=7){
    for(let j=0;j<h;j+=step)for(let i=0;i<w;i+=step)rect(x+i,y+j,.85,.85,cyan,.3);
  }
  function code(x,y,value,n=36){
    for(let i=0;i<n;i++)rect(x+i*2.3,y,(i+value)%4?.7:1.65,3+(value*7+i*23)%8,cyan,.28+.16*(i%4));
  }
  function ticks(x,y,r,n,l=3,start=-90,sweep=360,col=cyan,major=5){
    c.save();c.translate(x,y);c.rotate(start*rad);
    for(let j=0;j<n;j++){
      const big=j%major===0;
      line([r,0,r-(big?l*2.2:l),0],col,big?.95:.5,big?.95:.6);c.rotate(rad*sweep/n);
    }
    c.restore();
  }
  function sweep(x,y,r,deg,width=38){
    const g=c.createConicGradient((deg-width)*rad,x,y);
    g.addColorStop(0,'#67e4ff00');g.addColorStop(width/360,'#67e4ff51');g.addColorStop(width/360+.001,'#67e4ff00');
    dot(x,y,r,g);line([x,y,x+r*Math.cos(deg*rad),y+r*Math.sin(deg*rad)],ice,.6,.7);
  }
  function instrument(w,h){
    const x=w/2,y=h/2;
    const tint=gradient(0,-y,0,y,'#21556d48','#06111e91','#0a1e307d','#1c547042');
    c.beginPath();c.moveTo(-x+20,-y+9);c.quadraticCurveTo(0,-y-9,x-16,-y+9);
    c.lineTo(x,-y+25);c.quadraticCurveTo(x-7,0,x,y-26);c.lineTo(x-20,y-9);
    c.quadraticCurveTo(0,y+9,-x+16,y-9);c.lineTo(-x,y-25);c.quadraticCurveTo(-x-7,0,-x,-y+29);c.closePath();
    fill(tint,1);stroke(cyan,.65,.62);
    for(const sign of [-1,1]){
      line([sign*(x-62),-y+2,sign*(x-19),-y+6,sign*(x+3),-y+27,sign*(x+3),-y+47],ice,1,.84);
      line([sign*(x-50),y-3,sign*(x-18),y-6,sign*(x+3),y-25],cyan,.8,.86);
      for(let j=0;j<7;j++)line([sign*(x-25-j*4),y-13,sign*(x-29-j*4),y-9],cyan,.9,.7);
    }
    line([-x+12,-y+34,x-12,-y+34],cyan,.55,.39);
    rect(-x+16,-y+35,w-32,1,gradient(-x,0,x,0,'#7adfff00','#90eaff66','#7adfff00'));
    const t=(time*.15)%1;
    rect(-x+12,-y+36+t*(h-58),w-24,1,cyan,.14);
  }
  // Project the same stellated facets used by the scene for the stage emblem.
  function emblem(i,x,y,r){
    c.save();c.translate(x,y);
    if(i===7){
      halo(0,0,r*1.4,gold,.7);arc(0,0,r,0,360,gold,1);arc(0,0,r-2,110,270,white);
    }else{
      const k=i||1,pos=shared('spikes'+k,()=>stellate(k)).attributes.position;
      const rot=new T.Euler(.4,.47,.2),tris=[];
      for(let j=0;j<pos.count;j+=3){
        const a=[0,1,2].map(q=>new V().fromBufferAttribute(pos,j+q).applyEuler(rot));
        const normal=T.Triangle.getNormal(...a,new V());
        if(normal.z>0)tris.push({p:a.flatMap(v=>[v.x*r,-v.y*r]),z:a.reduce((s,v)=>s+v.z,0),k:normal.y*.28-normal.x*.24});
      }
      for(const f of tris.sort((a,b)=>a.z-b.z)){
        const b=Math.round(146+f.k*240);
        line(f.p,gold,i>=5?.26:.65,.83,i?'rgb('+b+','+Math.round(b*.77)+','+Math.round(b*.44)+')':'#081827');
      }
    }
    c.restore();
  }
  function location(){
    const parts=data.location,n=parts.length;
    c.save();c.translate(0,6);
    const band=gradient(0,-30,0,30,'#12354b75','#071624a0','#204b5d65');
    c.beginPath();c.moveTo(-268,-14);c.quadraticCurveTo(0,-56,268,-14);
    c.lineTo(238,29);c.quadraticCurveTo(0,1,-238,29);c.closePath();fill(band,1);stroke(ice,.7,.65);
    for(const side of [-1,1]){
      c.save();c.scale(side,1);
      line([188,-31,274,-18,306,10,338,16],cyan,.7,.8);
      line([160,25,236,33,276,-9,315,-2],ice,.6,.62);
      line([244,30,283,-8],gold,1.8,.94);
      for(let i=0;i<12;i++)line([276+i*4,1+i*.63,271+i*4,7+i*.63],ice,.6,.6);
      cells(272,20);c.restore();
    }
    arc(0,1520,1561,-99.5,-80.5,cyan,.6,.65);
    ticks(0,1520,1572,110,3,-99.5,19,ice);
    line([-5,-52,0,-44,5,-52],gold,1,1,gold);
    const step=442/Math.max(1,n);
    parts.forEach((s,j)=>{
      const x=step*(j-(n-1)*.5),y=x*x/3550,accent=j===n-1;
      c.save();c.translate(x,y);c.rotate(x/1790);
      title(s,0,-5,accent?19:16,accent?gold:white,'center',step-23);
      if(j<n-1)line([step/2-5,-12,step/2+1,-6,step/2-5,0],gold,1.2,1);
      text(pad(j+1),0,9,7,accent?gold:steel,'center');c.restore();
    });
    text('P A T H   /   '+pad(n),0,31,8,ice,'center');c.restore();
  }
  function neuron(){
    const {title:name,stage:s,mix={}}=data.neuron,i=stage(s);
    const order=areas.filter(a=>mix[a]>0).sort((a,b)=>mix[b]-mix[a]),sum=order.reduce((v,k)=>v+mix[k],0);
    instrument(352,221);
    text('N E U R O N   /   '+pad(i+1),-156,-89,9,ice);
    code(76,-95,i+1);grid(-154,-65,148,140);
    const x=-80,y=10;
    halo(x,y,84,cyan,.16);
    ticks(x,y,77,120,2.3);arc(x,y,70,0,360,ice,.55,.65);
    arc(x,y,51,0,360,cyan,.6,.62);arc(x,y,48,time*7,time*7+95,ice,1,.9);
    arc(x,y,48,180+time*7,294+time*7,gold,1,.78);emblem(i,x,y,41);
    title(name,12,-53,21,white,'left',140);text(cap(HG.stages[i]).toUpperCase(),13,-33,9,gold);
    let start=-90;
    order.forEach((a,j)=>{
      const fraction=mix[a]/sum,delta=fraction*360,col=pigment(a),row=-11+16*j;
      arc(x,y,61,start,start+delta-Math.min(2,delta*.1),col,7,1);
      arc(x,y,55,start,start+delta-.1,col,1,.9);start+=delta;
      rect(12,row-3,4,7,col);detail(cap(a),22,row,10.5,white);
      text(Math.round(fraction*100)+'%',154,row,10,col,'right');
      rect(90,row,32,.65,steel,.54);rect(90,row-1,32*fraction,2,col);
    });
    line([-3,-65,-3,76],ice,.5,.38);cells(-16,82,3);
  }
  function ladder(){
    const {current,dates=[]}=data.ladder,level=stage(current);
    instrument(253,344);
    text('L I F E   C Y C L E',-106,-151,9,ice);
    text(pad(level+1)+' / 08',106,-151,10,gold,'right');
    grid(-107,-123,41,267,6);
    for(let j=0;j<8;j++){
      const cy=124-j*35,x=-92+cy*cy*.0009,s=HG.stages[j],now=j===level,on=j<=level;
      const col=now?gold:on?ice:steel;
      if(j<7)line([x,cy-10,-92+(cy-35)**2*.0009,cy-25],j<level?gold:steel,1,.78);
      if(now){
        rect(-110,cy-15,221,30,gradient(-111,0,111,0,'#ffd17208','#ffbd4939','#ffbd4912'));
        line([-107,cy-16,96,cy-16,109,cy-6,109,cy+6,96,cy+16,-107,cy+16],gold,.7,.85);
        halo(x,cy,23,gold,.42);
      }
      hex(x,cy,10,col,.95,on?'#19384a':'#0c1a24');hex(x,cy,7.5,col,.42);
      if(on)dot(x,cy,now?4:2.2,now?gold:cyan);
      text(pad(j+1),x+17,cy,8,col);detail(cap(s),x+36,cy,12.5,col);
      text(on?dates[j]??dates[s]??'':'···',99,cy,9,col,'right');
      for(let k=0;k<5;k++)rect(-119,cy-10+k*5,k===2?6:3,.7,col,.74);
    }
    for(let j=0;j<8;j++)rect(-82+j*20,151,17,2,j<=level?gold:steel,j<=level?.95:.35);
  }
  function radar(){
    const {points,heading=0,sphere}=data.radar;
    const here=typeof sphere==='object'?sphere:typeof sphere==='number'?points[sphere]:points.find(p=>p.id===sphere||p.name===sphere);
    const h=heading/rad-90;
    dot(0,0,127,'#061624',.48);halo(0,0,127,cyan,.14);
    for(const r of [26,51,76,101,108,122,128])arc(0,0,r,0,360,cyan,r===101?1:.55,r===101?.86:.48);
    ticks(0,0,119,180,3,-90,360,ice);ticks(0,0,104,72,1.5,-90,360,cyan,3);
    for(let i=0;i<12;i++){
      const a=(i*30-90)*rad;
      line([0,0,101*Math.cos(a),101*Math.sin(a)],cyan,.5,i%3?.25:.55);
      text(String(i*30).padStart(3,'0'),137*Math.cos(a),137*Math.sin(a),7.5,ice,'center');
      arc(0,0,125,i*30+1,i*30+26,i%3?steel:ice,i%3?1:2.4,.94);
    }
    c.beginPath();c.moveTo(0,0);c.arc(0,0,101,(h-18)*rad,(h+18)*rad);c.closePath();
    fill('#ffce7c',.12);stroke(gold,.65,.7);
    sweep(0,0,100,time*26-159,65);
    c.save();c.rotate(heading);
    line([-4,-132,0,-123,4,-132],gold,.85,1,gold);
    line([0,-8,-4,4,0,2,4,4],gold,.8,1,gold);c.restore();
    for(const p of points){
      if(p.x*p.x+p.y*p.y>1)continue;
      const x=p.x*96,y=p.y*96,col=areaColors.has(p.color)?p.color:pigment(p.area),r=p.kind==='sphere'?3.4:p.kind==='note'?1:1.8;
      halo(x,y,r*3.8,col,.32);dot(x,y,r,col);
      if(r>3)arc(x,y,5.6,0,360,col,.64,.9);
    }
    if(here){
      const x=here.x*96,y=here.y*96;
      arc(x,y,9,0,360,gold,1,1);arc(x,y,12,time*40,time*40+121,gold,1.6,.94);
      for(let k=0;k<4;k++)arc(x,y,14,90*k-7,90*k+7,ice,1.8,.9);
    }
    text('M I N D   /   '+points.length,-153,-150,8.5,ice);
    text(String((Math.round(h+90)%360+360)%360).padStart(3,'0')+'°',151,-150,12,gold,'right');
    cells(-151,130,5);code(79,139,points.length,31);
    for(const s of [-1,1])line([s*160,-131,s*115,-131,s*80,-106],cyan,.6,.66);
  }
  function activity(){
    const a=data.activity,max=Math.max(1,...a),sum=a.reduce((s,n)=>s+n,0);
    instrument(328,172);
    text('A C T I V I T Y',-144,-65,9,ice);text('30 DAYS',144,-65,9,ice,'right');
    title(sum, -144,-28,24,white);text('TOTAL',-91,-27,8,steel);
    text((sum/30).toFixed(1)+' / DAY',144,-28,10,gold,'right');
    const pts=a.map((n,i)=>[-137+i*274/29,48-n*55/max]);
    for(let i=0;i<4;i++){
      const y=48-i*55/3;line([-137,y,137,y],cyan,.5,.3);cross(-137,y,2);cross(137,y,2);
    }
    for(const [x,y] of pts)rect(x-1.6,y,3.2,48-y,cyan,.14);
    line([-137,48,...pts.flat(),137,48],cyan,0,1,gradient(0,-6,0,48,'#5ad9ff4d','#5ad9ff00'));
    line(pts.flat(),cyan,4,.1);line(pts.flat(),ice,1.1,1);
    pts.forEach(([x,y],i)=>{
      const peak=a[i]===max;
      dot(x,y,peak?2.1:1,peak?gold:white);rect(x,52,.65,i%5?3:6,cyan,.76);
      if(peak){halo(x,y,11,gold,.58);arc(x,y,5,0,360,gold,.8,1);text(max,x,y-12,8,gold,'center');}
    });
    for(let i=0;i<6;i++)text('D'+pad(i*5+1),pts[i*5][0],65,7,steel,'center');
    const x=-137+(time*.17%1)*274;
    rect(x-35,-6,35,54,gradient(x-35,0,x,0,'#65e7ff00','#65e7ff35'));rect(x,-7,.6,55,ice,.8);
  }
  function target(){
    if(!data.target)return;
    const {radius,label,distance}=data.target,r=radius+10;
    arc(0,0,r,0,360,cyan,.6,.85);ticks(0,0,r+11,120,2.4,0,360,ice);
    for(let i=0;i<4;i++){
      const a=i*90;
      arc(0,0,r+16,a-30+time*4,a+28+time*4,ice,.75,.83);
      arc(0,0,r+22,a-19-time*3,a+19-time*3,gold,1.8,1);
      arc(0,0,r+26,a-18-time*3,a+2-time*3,gold,.65,1);
      c.save();c.rotate(i*Math.PI/2);
      line([r+25,0,r+33,-3,r+33,3],gold,.8,1,gold);
      line([r+40,0,r+59,0],cyan,.75,.95);cross(r+59,0,2.8);c.restore();
    }
    line([r*.81,-r*.81,r+10,-r-8,r+104,-r-8],ice,.75,.95);
    dot(r*.81,-r*.81,2,gold);title(label,r+16,-r-22,16,white,'left',105);
    text(Number.isFinite(distance)?'LOCK   /   '+Math.round(distance)+' u':'LOCK',r+16,-r+3,8.5,gold);
  }
  function reticle(){
    if(!data.reticle)return;
    if(hold>0||cue>0){
      arc(0,0,31,-90,-90+360*(cue>0?1:hold),gold,1.8,1);
      if(cue>0)text('TURN  180°',0,51,10,gold,'center');
    }
    for(let i=0;i<4;i++){
      c.save();c.rotate(i*Math.PI/2);
      line([9,0,26,0],ice,.9,1);line([32,0,43,0],cyan,.5,.67);
      arc(0,0,20,10,66,gold,1.2,1);arc(0,0,25,24,69,cyan,.5,.8);
      ticks(0,0,36,9,1.9,-20,40,ice,4);
      line([49,-4,46,0,49,4],ice,.75,.91);c.restore();
    }
    dot(0,0,1.5,white);halo(0,0,7,cyan,.46);
    arc(0,0,5,0,360,ice,.5,.9);
    for(const s of [-1,1]){
      line([s*56,0,s*86,0,s*98,-12,s*124,-12],cyan,.6,.76);
      for(let j=0;j<6;j++)rect(s*(60+j*4),3,.7,j%3?3:6,cyan,.85);
    }
  }
  function forks(mid=0){
    const chosen=data.forks.some(p=>p.active);
    data.forks.forEach(({x,y,label,active,area},i)=>{
      const dim=chosen&&!active;
      const col=active?'#ffe3a2':dim?'#678294':ice,dat=pigment(area);
      c.save();c.translate(x,y);
      halo(0,-23,active?51:37,col,active?.48:.09);
      if(active){
        arc(0,-18,21,135,405,gold,1.7,1);
        c.shadowColor='#ffb331';c.shadowBlur=5;
      }
      for(let j=0;j<3;j++){
        const b=-j*6-7;
        line([-10,b-6,0,b,10,b-6],col,active?2:1,.95-.19*j);
      }
      arc(0,-18,19,137,403,col,.8,.95);ticks(0,-18,23,20,2,146,248,col);
      const dir=x<mid?1:-1;
      line([dir*15,-33,dir*40,-63,dir*162,-63],col,.8,1);
      c.translate(dir*99,-87);
      line([-66,-14,-54,-26,55,-26,66,-15,66,13,56,23,-56,23,-66,13],
        col,active?1.5:.7,active?1:.65,active?'#533409df':'#04131ed0');
      c.shadowBlur=0;
      rect(-54,20,108,2,dat,dim?.38:1);title(label,0,-8,active?17:15,active?'#fff4d1':dim?'#8ca1b1':white,'center',117);
      text(pad(i+1)+'  /  '+(active?'SELECTED':'ROUTE'),0,9,8.5,col,'center');
      dot(dir*56,9,2.5,dat,dim?.4:1);c.restore();
    });
  }
  // Copy only while the glass is powered. Use display-space samples so
  // the centre is not tone-mapped again or softened by a postprocess blur.
  let lens;
  const sun=new V(),size=new T.Vector2(),zero=new T.Vector2();
  function glass(renderer){
    if(!power)return;
    renderer.getDrawingBufferSize(size);
    if(!lens){
      const scene=new T.Scene(),tex=new T.DataTexture(null,1,1,renderer.getContext().getContextAttributes().alpha?T.RGBAFormat:T.RGBFormat);
      tex.minFilter=tex.magFilter=T.LinearFilter;tex.generateMipmaps=false;
      const mat=new T.ShaderMaterial({depthTest:false,depthWrite:false,toneMapped:false,
        uniforms:uniforms({world:tex,sun,amount:power,bank,aspect:1,shine:0}),
        vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
        fragmentShader:`varying vec2 st;
        uniform sampler2D world;
        uniform vec3 sun;
        uniform float amount,bank,aspect,shine;
        float hash(vec2 p){return fract(sin(dot(p,vec2(41.31,61.87)))*14375.835);}
        void main(){
          vec2 q=st*2.-1.;
          vec2 p=q+vec2(bank*.018,0.);
          float edge=dot(p,p)*.5;
          // A broad falloff follows the lens, without a closed border.
          float rim=length(p*vec2(.82,.89));
          vec2 uv=st; // sample the world at its original pixel coordinates
          vec3 scene=texture2D(world,uv).rgb;
          vec2 d=(q-sun.xy)*vec2(aspect,1.);
          float light=shine*exp(-dot(d,d)*1.6);
          vec3 ice=vec3(.36,.84,1.);
          float outer=smoothstep(.5,1.18,rim);
          vec3 col=scene*(1.-.37*outer)+ice*(.017*edge+.04*outer);
          col+=vec3(1.,.74,.35)*outer*light*.13;
          vec2 cell=q*vec2(aspect,1.)*83.;
          float seed=hash(floor(cell));
          vec2 dust=fract(cell)-.5;
          col+=vec3(1.,.87,.65)*light*step(.955,seed)*exp(-dot(dust,dust)*mix(40.,210.,seed))*.51;
          col+=texture2D(world,vec2(1.-uv.x,uv.y)*.91).rgb*outer*.056;

          // Signed distances in viewport-height units. The canopy is a single
          // silhouette with reflected sky and incident light on its inner lip.
          float y=1.-st.y;
          float x=abs(q.x);
          float top=.013+.014*x*x-y;
          float lip=.019+.052*pow(x,3.)+.009*exp(-14.*x*x)-st.y;
          float side=.5*(1.-x)*aspect;
          float arch=.157*min(aspect,1.8)-y*(.79-.44*y);
          float pillar=(.009+.008*y)-abs(side-arch);
          float frame=max(max(top,lip),pillar);
          float road=exp(-5.*x*x)*smoothstep(.52,.99,y);
          vec3 rimLight=vec3(.15,.27,.37)+vec3(1.,.66,.29)*light+vec3(.51,.34,.16)*road;
          vec3 dark=vec3(.009,.015,.025)+rimLight*.025;
          col=mix(col,dark,smoothstep(-.0007,.0007,frame));
          col+=rimLight*(.67*exp(-abs(frame)*1120.)+.08*exp(-abs(frame)*112.));
          gl_FragColor=vec4(mix(scene,col,amount),1.);
        }`});
      const pane=new T.Mesh(quad(),mat);pane.frustumCulled=false;scene.add(pane);
      lens={scene,mat,tex};
    }
    const {tex,mat,scene}=lens;
    if(tex.image.width!==size.x||tex.image.height!==size.y){
      tex.dispose();tex.image.width=size.x;tex.image.height=size.y;tex.needsUpdate=true;
    }
    sun.copy(common.keyPos.value).project(camera);
    mat.uniforms.shine.value=sun.z>=-1&&sun.z<=1?1:0;
    mat.uniforms.amount.value=power;mat.uniforms.bank.value=bank;mat.uniforms.aspect.value=size.x/size.y;
    renderer.copyFramebufferToTexture(zero,tex);
    const clear=renderer.autoClear;renderer.autoClear=false;
    try{renderer.render(scene,camera);}finally{renderer.autoClear=clear;}
  }
  const parts={location,ladder,neuron,activity,radar,target,reticle,forks};
  const prev=new T.Quaternion(),turn=new T.Quaternion();
  let tilt=0,drift=0,glance=0,hold=0,cue=0;
  // Study surface. Local origin is the instrument centre. One CSS pixel per
  // unit unless deliberately magnifying a detail for review.
  function drawPart(name,canvas,seconds,zoom=1){
    const w=canvas.width,h=canvas.height,scale=zoom*devicePixelRatio;
    c=canvas.getContext('2d');c.clearRect(0,0,w,h);
    if(!power)return;
    time=seconds;
    camera.getWorldQuaternion(turn);
    drift=.8*drift+.2*Math.min(1,prev.angleTo(turn)*9);prev.copy(turn);
    tilt+=.16*(bank+.62*glance-tilt);
    c.save();c.translate(w/2,h/2);
    c.scale(scale,scale);
    if(!['target','forks','reticle'].includes(name)){
      c.translate(tilt*7,drift*3);c.rotate(-tilt*.034);
    }
    parts[name]();c.restore();
    // Bloom only the emissive drawing. No full-world bloom pass.
    c.save();c.globalCompositeOperation='lighter';
    c.filter='blur('+Math.min(12,2.5*scale)+'px)';c.globalAlpha=.32;c.drawImage(canvas,0,0);c.restore();
    if(power<1){
      c.save();c.globalCompositeOperation='destination-in';
      rect(0,0,w,h,white,power*(.86+.13*Math.sin(power*63)));c.restore();

    }
  }
  // Call render(renderer, seconds) immediately after the world render.
  // Screen coordinates match the renderer canvas in CSS pixels. Instruments
  // have separate backing stores so turning never repaints static panels.
  const layers=new Map(),dirty=new Set(),supplied=new Set();
  let root,goal=0,previousTime,animated=false;
  function show(on=true){goal=on?1:0;animated=true;}
  function setPower(v){
    if(typeof v==='boolean'){show(v);return;}
    power=goal=sat(v);animated=false;
    if(root&&!power)root.hidden=true;
  }
  function set(key,v){data[key]=v;dirty.add(key);supplied.add(key);}
  // Compare snapshots rather than object identity. Hosts commonly mutate
  // the same projected screen points in place while gliding.
  // An explicit zero-based index overrides legacy per-marker active flags.
  // A supplied road is optional and always belongs to the caller.
  const branchRoads=new Set();
  function resetBranches(){
    for(const road of branchRoads){road.setHighlight(0);road.setDim(0);}
    branchRoads.clear();
  }
  function setForks(list,selectedIndex){
    const active=i=>selectedIndex===undefined?!!list[i].active:i===selectedIndex;
    const chosen=list.some((p,i)=>active(i));
    for(const road of branchRoads){
      if(!list.some(p=>p.road===road)){
        road.setHighlight(0);road.setDim(0);branchRoads.delete(road);
      }
    }
    list.forEach((p,i)=>{
      if(!p.road)return;
      branchRoads.add(p.road);
      p.road.setHighlight(active(i)?1:0);
      p.road.setDim(chosen&&!active(i) ? .66 : 0);
    });
    // Keep original indices when one branch moves behind the camera.
    const old=data.forks;
    const visible=list.map((p,i)=>({x:p.x,y:p.y,area:p.area,active:active(i),label:p.label,visible:p.visible!==false})).filter(p=>p.visible);
    if(visible.length===old.length&&visible.every((p,i)=>{
      const a=old[i];
      return p.x===a.x&&p.y===a.y&&p.area===a.area&&p.active===a.active&&p.label===a.label;
    }))return;
    set('forks',visible);
  }
  function setTarget(v){
    const t=data.target;
    if(!t&&!v)return;
    if(t&&v&&t.radius===v.radius&&t.distance===v.distance&&v.label===t.label&&v.x===t.x&&v.y===t.y)return;
    set('target',v?{...v}:null);
  }
  let elapsed=0;
  function update(dt){
    elapsed+=Math.max(0,dt);
    if(cue>0){cue=Math.max(0,cue-dt);dirty.add('reticle');}
    if(animated)power+=Math.sign(goal-power)*Math.min(Math.abs(goal-power),Math.max(0,dt)/.42);
  }
  function composite(renderer,view){
    camera=view;
    render(renderer,elapsed,true);
  }
  if(!camera)automaticVisor=composite;
  function render(renderer,seconds=performance.now()/1000,automatic=false){
    if(!automatic){
      update(previousTime===undefined?0:seconds-previousTime);
      previousTime=seconds;
    }
    if(!power){if(root&&!root.hidden)root.hidden=true;return;}
    glass(renderer);
    if(!root){
      root=document.createElement('div');
      root.style.cssText='position:fixed;overflow:hidden;pointer-events:none;z-index:2;contain:strict';
      root.setAttribute('aria-hidden','true');document.body.append(root);
    }
    root.hidden=false;
    const box=renderer.domElement.getBoundingClientRect(),w=box.width,h=box.height;
    if(!w||!h)return;
    const alpha=power===1?1:power*(.87+.12*Math.sin(power*61));
    Object.assign(root.style,{width:w+'px',height:h+'px',left:box.left+'px',top:box.top+'px',opacity:alpha});
    camera.getWorldQuaternion(turn);
    drift=.84*drift+.16*Math.min(1,prev.angleTo(turn)*10);prev.copy(turn);
    tilt+=.16*(bank+.62*glance-tilt);
    const s=Math.min(.88,w/1240,h/970),margin=Math.min(w*.036,52);
    const base=h-Math.max(34,h*.071);
    const ratio=window.devicePixelRatio||1;
    time=seconds;
    function panel(name,x,y,width,height,zoom,side,hz,enabled=true){
      let layer=layers.get(name);
      if(!enabled){if(layer)layer.node.hidden=true;return;}
      if(!layer){
        const node=document.createElement('canvas');
        node.style.cssText='position:absolute;left:0;top:0;pointer-events:none';
        root.append(node);layer={node,last:-Infinity};layers.set(name,layer);
      }
      const {node}=layer;
      node.hidden=false;
      const nx=Math.ceil(width*zoom*ratio),ny=Math.ceil(height*zoom*ratio);
      const resized=node.width!==nx||node.height!==ny;
      if(resized){
        node.width=nx;node.height=ny;
        node.style.width=nx/ratio+'px';node.style.height=ny/ratio+'px';
      }
      const anchored=name==='target'||name==='forks'||name==='reticle';
      if(!anchored){x+=tilt*10;y+=drift*4+side*tilt*4;}
      const roll=anchored?0:side*1.7-tilt*2.3;
      node.style.transform='translate('+x+'px,'+y+'px) translate(-50%,-50%) perspective(940px) rotateY('+(-side*14)+'deg) rotateZ('+roll+'deg)';
      if(!resized&&!dirty.has(name)&&time>=layer.last&&(!hz||time-layer.last<1/hz))return;
      layer.last=time;
      c=node.getContext('2d');c.clearRect(0,0,nx,ny);
      c.save();c.translate(nx/2,ny/2);c.scale(zoom*ratio,zoom*ratio);
      if(name==='forks')c.translate(-x,-y);
      parts[name](w/2);c.restore();
      if(name!=='forks'){
        c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.24;
        c.filter='blur('+2*ratio+'px)';c.drawImage(node,0,0);c.restore();
      }
    }
    panel('location',w/2,h*.085,710,134,s*.88,0,0,data.location.length>0);
    panel('ladder',margin+132*s,base-412*s,275,364,s,-1,12,supplied.has('ladder'));
    panel('neuron',margin+179*s,base-115*s,380,242,s,-1,12,!!data.neuron.title);
    panel('radar',w-margin-161*s,base-165*s,346,340,s,1,24,!!data.radar.points.length);
    panel('activity',w-margin-164*s,base-434*s,353,196,s,1,16,!!data.activity.length);
    panel('reticle',w/2,h/2,264,116,Math.min(.75,s),0,0,data.reticle);
    const t=data.target;
    const r=t?Math.ceil(t.radius/32)*32:0;
    panel('target',t?.x,t?.y,2*r+280,2*r+160,1,0,24,!!t);
    let left=w,right=0,top=h,bottom=0;
    for(const m of data.forks){
      left=Math.min(left,m.x-176);right=Math.max(right,m.x+176);
      top=Math.min(top,m.y-122);bottom=Math.max(bottom,m.y+32);
    }
    panel('forks',(left+right)/2,(top+bottom)/2,right-left,bottom-top,1,0,0,data.forks.length>0);
    dirty.clear();
  }
  return {
    setLocation:v=>set('location',v),setReticle:v=>set('reticle',v),setForks,
    setTarget,lock:setTarget,
    setNeuron:v=>set('neuron',{title:v.name??v.title,stage:v.stage,mix:v.mix??v.areaMix}),
    setLadder:v=>set('ladder',{current:v.current??v.stage,dates:v.dates}),
    setRadar:v=>set('radar',v),setActivity:v=>set('activity',v),
    setGlance:r=>glance=r,
    setHold(v){
      v=sat(v);
      if(v===1&&hold<1)cue=.52;
      if(hold!==v)dirty.add('reticle');
      hold=v;
    },
    show,hide:()=>show(false),setBank:r=>bank=r,setPower,update,render,drawPart,glass,
    dispose(){
      if(automaticVisor===composite)automaticVisor=null;
      resetBranches();root?.remove();root=null;layers.clear();c=null;
      if(lens){lens.tex.dispose();lens.mat.dispose();lens=null;}
    }
  };
};
})(window.THREE);
