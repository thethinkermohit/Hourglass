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
const common = uniforms({clockTime:0, budget:1, noiseMap:null, skyMap:null, keyPos:new V(), detail:1});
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
uniform float clockTime,detail,budget;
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
  const m=new T.ShaderMaterial({...glow,uniforms:uniforms({speed:0,dpr:1}),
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
    void main(){
      vec2 d=abs(gl_PointCoord-.5)*span;
      float r=length(d);
      float f=exp(-r*r*2.7);
      if(span>10.) f+=.045*exp(-r*.43)*(1.+2.*exp(-min(d.x,d.y)*4.));
      gl_FragColor=vec4(tint*power*f,1.);
      ${output}
    }`});
  const layer=visual(add(g,points,m,1,T.Points));
  layer.frustumCulled=false;
  layer.renderOrder=-10;
  return layer;
}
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
  const old=scene.environment;
  scene.environment=env.texture;
  const root=group('Space');
  scene.add(root);
  const sky=visual(add(root,ball(),shader('sky',`
    void main(){
      vec3 c=textureCube(skyMap,normalize(p)).rgb;
      vec2 uv=gl_FragCoord.xy;
      float grain=fract(52.982*fract(dot(uv,vec2(.06711,.00584))))-.5;
      gl_FragColor=vec4(pow(max(c+grain*.016,vec3(0.)),vec3(2.2)),1.);
    `,{side:T.BackSide,depthWrite:false}),110000));
  sky.renderOrder=-100;
  const field=stars(root,[9000,26000,55000][level],false);
  const motes=stars(root,[120,400,800][level],true);
  const last=new V();
  let first=true,slow=0,fast=0,limited=false;
  common.budget.value=1;
  return {
    setExposure(v){renderer.toneMappingExposure=v;},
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
    `,{...blend,depthWrite:true})),s);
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
    `,glow,billboard.replace('center.xy+=','r/=sqrt(max(.05,1.-r*r/(9.*dot(center.xyz,center.xyz))));center.xy+=')),3),s));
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
      return b.scale(r,r,r);
    }
    // r128 divides edges into detail + 1 intervals.
    const Kind=[T.TetrahedronGeometry,null,T.OctahedronGeometry,T.DodecahedronGeometry][i]||T.IcosahedronGeometry;
    const geo=new Kind(1,i===5?3:i===6?7:0);
    geo.computeVertexNormals();
    return geo;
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
// Musing prototype. Height is evaluated in local units so the relief stays
// attached to a rotating face. Screen derivatives supply its tangent gradient.
const rock=`
vec3 relief(vec3 normal,float h){
  vec3 x=dFdx(w),y=dFdy(w);
  vec3 tx=cross(y,normal),ty=cross(normal,x);
  float det=dot(x,tx);
  vec3 gradient=(tx*dFdx(h)+ty*dFdy(h))*sign(det)/max(abs(det),.000001);
  return normalize(normal-gradient);
}
// Distance to the second support plane of a unit regular dodecahedron.
// This bevels pentagon borders only, never the triangles inside a face.
float seam(){
  vec3 a=abs(p)*.8506508,b=abs(p.yzx)*.5257311;
  vec3 f=a+b;
  float secondPlane=max(min(f.x,f.y),min(f.z,max(f.x,f.y)));
  vec3 opposite=abs(a-b);
  return max(0.,.7946545-max(secondPlane,max(opposite.x,max(opposite.y,opposite.z))));
}
float ridge(vec3 q){return 1.-abs(2.*n(q)-1.);}
vec3 geology(vec3 base){
  vec3 norm=normalize(N),l=normalize(keyPos-w),v=normalize(cameraPosition-w);
  float light=dot(norm,l);
  if(pixels<38.+32.*(1.-budget)||detail<.5)
    return fadeArea(base*(.55+.47*max(light,0.)+.24*state.x));
  vec3 q=p*3.2+seed;
  float low=n(q),fold=n(q*2.37+low);
  q+=.53*vec3(fold,low,n(q.zxy*1.6));
  float r=ridge(q*2.1);
  float m=r*r*(.45+.55*low);
  float h=m+.46*ridge(q*5.3)*(m+.19)+.18*ridge(q*12.2);
  float strata=h;
  float grain=budget>.5?n(q*37.):.5;
  h+=grain*.09;
  if(pixels>115.&&budget>.5){
    // Keep the highest octave out of screen-space normal derivatives.
    // Sub-pixel grit changes reflectance rather than the surface slope.
    strata+=.23*ridge(q.zxy*73.)+.15*n(q*141.);
    if(detail>1.5)h+=.012*n(q*311.);
  }
  // Vary reflectance and topography, keeping the area pigment intact.
  float bedding=dot(p,vec3(1.6,4.2,2.4))+low*.73+fold*.48+h*.34;
  float band=sin(25.*bedding);
  float fracture=abs(fold+.12*h-.57);
  float vein=1.-smoothstep(.001,.012,fracture);
  float pattern=.0, rough=.62;
  if(areaID==0){ // malachite: concentric banding
    pattern=.13*sin(66.*low+13.*h)+.08*sin(143.*low+17.*h);rough=.42;
  }else if(areaID==1){ // jasper: mottled breccia
    pattern=.24*smoothstep(.43,.56,fold+h*.09)-.13+.22*vein;
  }else if(areaID==2){ // amethyst: cleavage planes
    pattern=.085*floor(5.*fold)-.17+.13*step(.87,r);rough=.34;
  }else if(areaID==3){ // rose quartz: pale cloudy inclusions
    pattern=.32*low-.14+.19*vein;rough=.4;
  }else if(areaID==4){ // calcite: broken striations
    pattern=.11*band+.18*step(.79,band)+.18*vein;rough=.44;
  }else{ // sandstone: tilted sediment beds
    pattern=.051*band+.046*sin(69.*bedding)+.17*fold-.085;
  }
  float bevel=1.-smoothstep(0.,.024,seam());
  float height=.041*h+.0015*pattern-.009*bevel-.0015*vein;
  vec3 b=relief(norm,height*worldRadius);
  float diffuse=max(dot(b,l),0.);
  float occlusion=.61+.39*smoothstep(.05,.72,h);
  float illumination=.23+.20*dot(b,norm)+.73*diffuse+.18*dot(b,normalize(vec3(-.7,.8,.45)));
  illumination+=.14*max(light,0.);
  vec3 halfV=normalize(v+l);
  float nh=max(0.,dot(b,halfV)),nv=max(0.,dot(b,v));
  float a2=pow(rough,4.);
  float spec=a2/max(.0002,pow(nh*nh*(a2-1.)+1.,2.));
  float fres=pow(1.-nv,4.);
  float albedo=clamp(.97+pattern+.59*(strata-.54)+.26*(grain-.5),.54,1.36);
  vec3 c=base*(albedo*illumination*occlusion+.24*state.x);
  c+=vec3(1.,.92,.77)*min(.27,.013*spec*diffuse);
  c+=sqrt(base)*(.082*vein+.085*bevel+.067*fres);
  return fadeArea(c);
}
`;
const walls=`
void main(){
  vec3 q=p*6.+seed;
  float stone=n(q)+.46*n(q*3.6)+.22*n(q*12.);
  float contour=1.-smoothstep(.0,.15,abs(fract(stone*3.)-.5));
  float d=length(w-cameraPosition)/worldRadius;
  float opacity=.093+.062*smoothstep(.02,.42,d);
  vec3 c=region()*(.34+.66*stone+.24*contour);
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
  const prototype=i===3;
  function surface(near){
    const finish=prototype?'geology(base)':'mineral(base,normalize(N),.04)';
    return shader('mineral'+prototype+near,terrain+(prototype?rock:'')+`
      void main(){
        vec3 base=region();
        gl_FragColor=vec4(${finish},1.-.93*state.y);
    `,{toneMapped:false,extensions:{derivatives:prototype},polygonOffset:true,
       polygonOffsetFactor:1,polygonOffsetUnits:1,...(near?blend:{})},terrainVS);
  }
  const opaque=surface(false),clear=surface(true);
  const inside=shader('walls',terrain+walls,{...blend,side:T.BackSide,toneMapped:false},terrainVS);
  const body=paint(add(g,geo,opaque,radius),data);
  const distant=prototype?shader('smallWorld',terrain+`
    void main(){
      float k=max(0.,dot(normalize(N),normalize(keyPos-w)));
      gl_FragColor=vec4(fadeArea(region()*(.55+.47*k+.24*state.x)),1.);
  `,{toneMapped:false,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1},terrainVS):opaque;
  // Over budget: keep relief and the exact ID-based boundaries but skip
  // micro-grain, extra octaves, plane distances and the specular lobe.
  const reduced=prototype?shader('lightRelief',terrain+`
    void main(){
      vec3 q=p*5.+seed;
      float shape=n(q);
      float stone=1.-abs(n(q*3.+shape)*2.-1.);
      float ridges=n(q*8.+stone);
      vec3 normal=normalize(N);
      vec3 delta=vec3(dFdx(stone),dFdy(stone),0.);
      vec3 tangent=normalize(dFdx(w)),bitangent=normalize(dFdy(w));
      vec3 b=normalize(normal-(delta.x*tangent+delta.y*bitangent)*pixels*.018);
      float key=max(0.,dot(b,normalize(keyPos-w)));
      float albedo=.69+.26*stone+.25*ridges;
      vec3 c=region()*(albedo*(.52+.59*key)+.24*state.x);
      gl_FragColor=vec4(fadeArea(c),1.);
  `,{toneMapped:false,extensions:{derivatives:true},polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1},terrainVS):opaque;
  let exterior=opaque;
  if(prototype)g.update=(dt,camera)=>{
    const limited=common.budget.value===0;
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
  // Each spike owns an equal interval of the mix. Distribute consecutive
  // intervals across the solid rather than clustering one colour on a side.
  const a=[],tip=[],slots=[];
  const rank=Array.from(faces.keys(),(_,i)=>i);
  rank.sort((a,b)=>(a*.61803398875)%1-(b*.61803398875)%1);
  let face=0;
  for(const {normal,corners} of faces.values()){
    const slot=rank[face++];
    const center=corners.reduce((v,q)=>v.add(q),new V()).multiplyScalar(1/corners.length);
    const x=corners[0].clone().sub(center).normalize(),y=new V().crossVectors(normal,x);
    const angle=v=>Math.atan2(v.dot(y),v.dot(x));
    corners.sort((u,v)=>angle(u)-angle(v));
    for(let j=0;j<corners.length;j++){
      for(const q of [corners[j],corners[(j+1)%corners.length]])
        a.push(...q.clone().divideScalar(center.length()+[0,.95,.85,.7,.62,.4,.24][iStage]).toArray());
      a.push(...normal.toArray());tip.push(0,0,1);slots.push(slot,slot,slot);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
  geo.userData.spikeCount=faces.size;
  geo.setAttribute('slot',new T.Float32BufferAttribute(slots,1));
  geo.setAttribute('tip',new T.Float32BufferAttribute(tip,1));geo.computeVertexNormals();
  if(iStage===3){
    const bary=new Float32Array(a.length);
    for(let i=0;i<bary.length;i+=9)bary[i]=bary[i+4]=bary[i+8]=1;
    geo.setAttribute('corner',new T.BufferAttribute(bary,3));
  }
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
  vec3 c=mix(first,capColor(height),smoothstep(.48,.55,height));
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
      float tip=smoothstep(.44,.57,height+.2*(grain-.5)+.06*inclusion);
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
  return paint(add(g,shape,shader('musingGem',crystal,
    {toneMapped:false,extensions:{derivatives:true}},vs)),data);
}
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
  const vs=(orb?'sector=0.;':'sector=slot;')+(wire?'height=smoothstep(.55,1.,length(position));':orb?'height=0.;':'height=tip;');
  const star=i===3?gem(g,shape,data):paint(add(g,shape,shader('neuron'+(wire?'wire':orb?'orb':'star'),spikeColors+`
    varying float height;
    void main(){
      vec3 c=mix(first,capColor(height),smoothstep(.44,.57,height));
      gl_FragColor=vec4(${wire?'fadeArea(c*(1.2+state.x))':'mineral(c,normalize(N),.13+.78*height*height)'},1.);
  `,{toneMapped:false},spikeVS+'varying float height;attribute float tip;'+vertex.replace('p=position;',vs+'p=position;')),
  1,wire?T.LineSegments:T.Mesh),data);
  if(orb)visual(paint(add(g,quad(),shader('wisdomHalo',pigments+accents+`
    void main(){
      float r=length(p);
      gl_FragColor=vec4(fadeArea(share(fract(atan(p.y,p.x)/6.2831853+.5))),.76*exp(-max(0.,r-.55)*8.)*(1.-smoothstep(.84,1.,r)));
  `,glow,billboard),1.8),data));
  const active=pulse(g,data.state,1.14);active.rotation.x+=.92;active.visible=false;
  g.setActive=v=>active.visible=!!v;
  const close=star.material;
  const small=i===3?shader('smallGem',spikeColors+`
    varying float height;
    void main(){
      vec3 c=mix(first,capColor(height),smoothstep(.48,.55,height));
      float sun=max(0.,dot(normalize(N),normalize(keyPos-w)));
      float light=.4+.62*sun+.24*height+.26*height*height+.26*state.x;
      gl_FragColor=vec4(fadeArea(c*light),1.);
  `,{toneMapped:false},spikeVS+'varying float height;attribute float tip;'+vertex.replace('p=position;',vs+'p=position;')):close;
  g.update=(dt,camera)=>{
    star.rotation.y+=dt*.18;
    if(i===3)star.material=projected(g,camera)<38?small:close;
  };
  return g;
};

// Merge small rigid pieces once. The part attribute selects a finish in one draw.
function assembly(build){
  const xyz=[],norm=[],part=[];
  build((geo,id,x=0,y=0,z=0,rot=0)=>{
    geo.rotateZ(rot);geo.translate(x,y,z);
    const a=geo.attributes;
    for(let i=0;i<(geo.index||a.position).count;i++){
      const j=geo.index?geo.index.getX(i):i;
      for(const [dst,src] of [[xyz,a.position],[norm,a.normal]])dst.push(src.getX(j),src.getY(j),src.getZ(j));
      part.push(id);
    }
    geo.dispose();
  });
  const geo=new T.BufferGeometry();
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
const tubeVS='varying vec2 road;'+vertex.replace('p=position;',`
  road=uv;
  vec3 point=position+normal*state.x*state.z*.19;
  p=position;`).replace('vec4(position,','vec4(point,');
HG.createHighway=function(curve,{radius=1.4,kept=true}={}){
  if(!kept)return HG.createSuggestedHighway(curve);
  const g=group('Highway:kept'),data=roadState(g);
  data.state.z=radius;data.distance=curve.getLength();
  const geo=route(g,'tube'+radius,curve,()=>new T.TubeGeometry(curve,32,radius,7,false));
  const mat=shader('road',pigments+`
    varying vec2 road;uniform float distance;
    void main(){
      float dash=1.-smoothstep(.065,.15,abs(fract(road.x*max(3.,distance/27.)-state.y*.83)-.5));
      float edge=abs(dot(normalize(N),normalize(cameraPosition-w)));
      vec3 c=mix(vec3(.77,.43,.105),first,1.-smoothstep(.0,.14,road.x));
      c=mix(c,second,smoothstep(.86,1.,road.x));
      gl_FragColor=vec4(fadeArea(c*(.28+.75*edge+dash*2.3+state.x)),1.);
  `,{},'uniform vec4 state;'+tubeVS);
  paint(add(g,geo,mat),data);
  return g;
};
function dotted(curve,beam){
  const g=group(beam?'GatewayBeam':'Highway:suggested'),data=roadState(g);
  const geo=route(g,beam?'beam':'dots',curve,()=>{
    const count=Math.max(8,Math.min(2000,Math.ceil(curve.getLength()/(beam?30:5))));
    const geometry=new T.BufferGeometry().setFromPoints(curve.getSpacedPoints(count));
    if(beam)geometry.setAttribute('along',new T.Float32BufferAttribute(Array.from({length:count+1},(_,i)=>i),1));
    return geometry;
  });
  const mat=beam?shader('beam',pigments+`
    varying float t;
    void main(){
      gl_FragColor=vec4(fadeArea(vec3(1.,.6,.18)),.72*step(.46,fract(t*.5-state.y*.29)));
  `,blend,'attribute float along;varying float t;'+vertex.replace('p=position;','t=along;p=position;')):
    shader('suggest',pigments+`
      void main(){
        gl_FragColor=vec4(fadeArea(vec3(.29,.44,.63)),1.-smoothstep(.32,.5,length(gl_PointCoord-.5)));
    `,blend,'uniform vec4 state;'+vertex.replace('p=position;','gl_PointSize=3.+state.x;p=position;'));
  paint(add(g,geo,mat,1,beam?T.Line:T.Points),data);
  return g;
}
HG.createSuggestedHighway=curve=>dotted(curve,false);
HG.createGatewayBeam=curve=>dotted(curve,true);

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
      gl_FragColor=vec4(fadeArea(vec3(.26,.43,.68)),(.12+.32*rim+.1*state.x)*(1.-.61*state.w));
  `,{...blend,side:T.DoubleSide})),data);
  for(const sign of [-1,1]){
    const path=offset(sign*halfWidth);
    const rail=route(g,'rail',path,()=>new T.TubeGeometry(path,48,.82,5));
    paint(add(g,rail,shader('rail',pigments+`
      void main(){
        gl_FragColor=vec4(fadeArea(vec3(.43,.7,1.)*(1.+state.x)),1.-.6*state.w);
    `,blend)),data);
  }
  return g;
};
function caption(g,text,y){
  if(text){g.label=HG.createLabel(text,{size:15});g.label.position.y=y;g.add(g.label);}
}
// Frames and discs lie in XY. Aim local +Z down the connection.
HG.createDoorway=function({width,height,label,dim=false,primary}){
  const g=group('Doorway'),data=roadState(g,dim);
  data.first=tint(primary,steel);
  const bar=shared('bar',()=>new T.BoxGeometry());
  const thickness=Math.min(width,height)*.054;
  for(let i=0;i<4;i++){
    const vertical=i<2,sign=i%2?1:-1;
    const m=paint(add(g,bar,shader('frame',pigments+`
      void main(){
        vec3 c=abs(p.x)<.12||abs(p.y)<.12?first:vec3(.2,.31,.49);
        gl_FragColor=vec4(mineral(c,normalize(N),.32),1.-.48*state.w);
    `,blend)),data);
    m.position.set(vertical?sign*width/2:0,vertical?0:sign*height/2,0);
    m.scale.set(vertical?thickness:width+thickness,vertical?height:thickness,thickness*1.6);
  }
  caption(g,label?'→ '+label:'',height*.7);
  return g;
};
HG.createGateway=function({radius=66,label,toSun=false}={}){
  const g=group('Gateway'),data=roadState(g);
  data.state.z=toSun?1:-1;
  paint(add(g,shared('portal',()=>new T.TorusGeometry(1,.079,12,80)),shader('portalGold',pigments+`
    void main(){
      vec3 c=vec3(1.,.56,.13)*(.6+pow(abs(N.z),9.)+.35*N.y);
      gl_FragColor=vec4(fadeArea(c),1.);
  `),radius),data);
  paint(add(g,shared('mouth',()=>new T.CircleGeometry(1,80)),shader('vortex',pigments+`
    void main(){
      float r=length(p.xy);
      float a=atan(p.y,p.x)*state.z+log(r+.06)*3.4+state.y*.72;
      vec3 q=vec3(cos(a),sin(a),r*4.+state.y*.28);
      float f=fb(q*3.);
      vec3 env=textureCube(skyMap,normalize(vec3(q.xy,1.-r))).rgb;
      vec3 c=env*env+vec3(.13,.27,.49)*pow(f,2.)+vec3(1.,.53,.13)*(pow(f,5.)*6.+pow(r,12.));
      gl_FragColor=vec4(fadeArea(c*smoothstep(.12,.44,r)),1.);
  `,{side:T.DoubleSide}),radius),data);
  const tick=g.update;g.update=dt=>tick(dt*(1-.8*data.state.w));
  caption(g,label,radius*1.32);
  return g;
};
// Local nose +Y and dorsal side +Z for a camera-facing cursor overlay.
HG.createShip=function(){
  const g=group('Ship'),data=style(g);
  const geo=shared('craft',()=>assembly(piece=>{
    piece(new T.CylinderGeometry(.045,.24,2.3,8),0);
    piece(new T.ConeGeometry(.13,.64,8),2,0,.24,.124);
    for(const sign of [-1,1]){
      const wing=new T.Shape();
      wing.moveTo(0,.55);wing.lineTo(sign*.91,-.89);wing.lineTo(0,-.67);wing.closePath();
      piece(new T.ExtrudeGeometry(wing,{depth:.09,bevelEnabled:false}),1);
    }
    piece(new T.BoxGeometry(.075,.57,.36),1,0,-.77,.25);
  }));
  paint(add(g,geo,shader('hull',`
    varying float finish;
    void main(){
      vec3 c=finish<.5?vec3(1.,.86,.59):finish<1.5?vec3(.27,.43,.67):vec3(.03,.06,.11);
      gl_FragColor=vec4(c*(.7+.42*N.z+.33*N.x),1.);
  `,{side:T.DoubleSide},partVS)),data);
  const exhaust=visual(paint(add(g,quad(),shader('exhaust',`
    void main(){
      float f=max(0.,1.-length(p.xy));
      gl_FragColor=vec4(vec3(1.,.61,.16),f*(.6+state.x));
  `,glow)),data));
  g.setBank=r=>g.rotation.y=r;
  g.setThrust=v=>{data.state.x=sat(v);exhaust.scale.set(.36,.35+data.state.x*.82,1);exhaust.position.y=-1.2-.3*data.state.x;};
  g.setThrust(0);g.update=dt=>{data.state.y+=dt;exhaust.scale.x=.36+.015*Math.sin(data.state.y*23);};
  return g;
};
})(window.THREE);
