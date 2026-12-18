// Hourglass · three.js r128, classic script. One active space per renderer.
// Dispose an asset to detach it. Shared GPU resources live until space.dispose().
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
const common = uniforms({clockTime:0, noiseMap:null, skyMap:null, keyPos:new V(), detail:1});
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
uniform float clockTime,detail;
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
  let first=true;
  return {
    setExposure(v){renderer.toneMappingExposure=v;},
    update(dt,camera){
      common.clockTime.value+=dt;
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
const dodeca=()=>shared('dodeca',()=>new T.DodecahedronGeometry(1));
HG.createSphere=function({stage='musing',radius,dormant=false}){
  if(stage!=='musing')throw Error('Phase 2 includes the musing stage');
  const g=group('Sphere:'+stage),s=new T.Vector4(0,0,0,+dormant);
  const body=bind(add(g,dodeca(),shader('crystal',`
    void main(){
      vec3 eye=normalize(cameraPosition-w),light=normalize(keyPos-w);
      vec3 normal=normalize(cross(dFdx(w),dFdy(w)));
      float incidence=max(0.,dot(normal,eye));
      float fres=pow(1.-incidence,3.);
      vec3 ray=refract(-eye,normal,.68);
      vec3 back=reflect(ray,normalize(p+ray*1.55));
      vec3 refl=textureCube(skyMap,reflect(-eye,normal)).rgb;
      vec3 through=textureCube(skyMap,back).rgb;
      float sun=max(0.,dot(light,normal));
      float cloud=fb(4.*p+ray*2.);
      float internal=pow(max(0.,dot(light,back)),8.);
      float f=.055+sun*.55+.14*cloud+fres*.53+internal*.5;
      vec3 c=vec3(.26,.42,.65)*f*f+refl*refl*(.25+fres)+through*through*.58;
      c+=vec3(.86,.76,.57)*pow(max(dot(reflect(-eye,normal),light),0.),30.);
      c=mix(c,vec3(dot(c,vec3(.2,.7,.1)))*.43,state.w);
      float haze=1.-exp(-max(0.,length(cameraPosition-w)-6000.)*.000015);
      gl_FragColor=vec4(mix(c*(1.+state.x*.5),vec3(.021,.032,.05),haze),1.-state.y*.9);
    `,{...blend,extensions:{derivatives:true}}),radius),s);
  const transparent=body.material;
  const solid=shared('solid',()=>{
    const mat=new T.ShaderMaterial({vertexShader:transparent.vertexShader,fragmentShader:transparent.fragmentShader,extensions:transparent.extensions});
    mat.uniforms=transparent.uniforms;
    mat.transparent=false;mat.depthWrite=true;
    mat.polygonOffset=true;mat.polygonOffsetFactor=1;mat.polygonOffsetUnits=1;
    return mat;
  });
  body.material=solid;
  const edges=visual(bind(add(g,shared('edges',()=>new T.EdgesGeometry(dodeca())),
    shader('edge',`
    void main(){
      float k=max(0.,dot(normalize(w-keyPos),-normalize(p)));
      gl_FragColor=vec4(vec3(.42,.63,.91),(.29+.45*state.y+.27*state.x+.22*k)*(1.-.57*state.w));
    `,{...blend,side:T.DoubleSide}),radius,T.LineSegments),s));
  edges.renderOrder=4;
  g.setHover=v=>s.x=sat(v);
  g.setNear=v=>{s.y=sat(v);body.material=s.y>0?transparent:solid;};
  g.setInside=v=>{body.visible=!v;s.z=+v;};
  g.setDormant=v=>s.w=+v;
  g.setTitle=text=>{
    if(g.label)g.remove(g.label);
    g.label=HG.createLabel(text);
    g.label.position.y=radius*1.12;g.add(g.label);
  };
  g.setTitle('Musing');
  return g;
};
// Group coplanar triangles into pentagons, sort their corners and raise one tip each.
function stellate(){
  const faces=new Map(),pos=dodeca().attributes.position;
  const read=i=>new V().fromBufferAttribute(pos,i);
  for(let i=0;i<pos.count;i+=3){
    const tri=[read(i),read(i+1),read(i+2)],normal=T.Triangle.getNormal(...tri,new V());
    const key=normal.toArray().map(x=>Math.round(x*100)).join();
    if(!faces.has(key))faces.set(key,{normal,corners:[]});
    const list=faces.get(key).corners;
    for(const v of tri)if(!list.some(a=>a.distanceTo(v)<.001))list.push(v);
  }
  const a=[],tip=[];
  for(const {normal,corners} of faces.values()){
    const center=corners.reduce((v,q)=>v.add(q),new V()).multiplyScalar(1/corners.length);
    const x=corners[0].clone().sub(center).normalize(),y=new V().crossVectors(normal,x);
    const angle=v=>Math.atan2(v.dot(y),v.dot(x));
    corners.sort((u,v)=>angle(u)-angle(v));
    for(let j=0;j<corners.length;j++){
      for(const q of [corners[j],corners[(j+1)%corners.length]])
        a.push(...q.clone().divideScalar(center.length()+.7).toArray());
      a.push(...normal.toArray());tip.push(0,0,1);
    }
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(a,3));
  geo.setAttribute('tip',new T.Float32BufferAttribute(tip,1));geo.computeVertexNormals();
  return geo;
}
HG.createNeuron=function({stage='musing'}={}){
  if(stage!=='musing')throw Error('Phase 2 includes the musing stage');
  const g=group('Neuron:'+stage),s=new T.Vector4();
  const star=bind(add(g,shared('star',stellate),shader('starMetal',`
    varying float height;
    void main(){
      vec3 l=normalize(keyPos-w),e=normalize(cameraPosition-w),r=reflect(-e,N);
      vec3 env=textureCube(skyMap,r).rgb;
      float f=.075+.65*max(dot(l,N),0.)+pow(height,4.)*(1.8+state.x)
        +pow(max(dot(r,l),0.),24.)+state.x*.23;
      gl_FragColor=vec4(vec3(1.,.58,.15)*f+env*env,1.);
    `,{},'attribute float tip; varying float height;'+vertex.replace('p=position;','height=tip;p=position;'))),s);
  const active=pulse(g,s,1.13);active.visible=false;
  halo(g,1.8,s);
  g.setActive=v=>active.visible=!!v;
  g.setHover=v=>s.x=sat(v);
  g.update=dt=>star.rotation.y+=.18*dt;
  return g;
};
HG.createNote=function(){
  const g=group('Note'),s=new T.Vector4();
  const planet=bind(add(g,shared('planet',()=>new T.SphereGeometry(1,36,24)),shader('bands',`
    uniform mat4 modelMatrix;
    void main(){
      vec3 l=normalize(keyPos-w),v=normalize(cameraPosition-w);
      float h=p.y+.035*fb(p*6.);
      float bands=.36+.46*n(vec3(h*22.,0.,0.))+.23*n(vec3(h*145.,2.,0.));
      float rim=pow(max(0.,1.-dot(v,normalize(N))),3.);

      vec3 axis=normalize(modelMatrix[1].xyz);
      float t=-p.y/(dot(axis,l)+.00001);
      float r=length(normalize(N)+l*t);
      float shadow=step(0.,t)*smoothstep(1.43,1.47,r)*(1.-smoothstep(1.8,1.84,r));
      float lum=.105+max(dot(normalize(N),l),0.)*(1.-.48*shadow)+state.x*.33;
      vec3 c=vec3(1.,.61,.22)*bands*lum+rim*vec3(.32,.21,.09);
      gl_FragColor=vec4(c,1.);
    `)),s);
  const rings=bind(add(g,shared('annulus',()=>new T.RingGeometry(8/5.5,10/5.5,112)),
    shader('ice',`
    uniform mat4 modelMatrix;
    void main(){
      float r=length(p);
      vec3 l=normalize(keyPos-w),q=w-(modelMatrix[3].xyz);
      float shadow=smoothstep(.93,1.,length(cross(l,q))/length(modelMatrix[0].xyz));
      float f=.36+.52*n(vec3(r*112.,0.,0.));
      f*=smoothstep(.009,.018,abs(r-1.68));
      gl_FragColor=vec4(vec3(1.,.63,.26)*(.26+.58*max(shadow,step(0.,dot(q,l)))+state.x*.23),f);
    `,{...blend,side:T.DoubleSide})),s);
  rings.rotation.x=-Math.PI/2;
  const down=new V(0,-1,0);
  const tetherGeo=shared('threadGeo',()=>new T.BufferGeometry().setFromPoints([new V(),down]));
  g.tether=visual(add(g,tetherGeo,shared('thread',()=>new T.LineBasicMaterial({...blend,color:gold,opacity:.43})),1,T.Line));
  g.tether.scale.y=2.7;
  g.setAnchor=local=>{
    g.tether.scale.y=local.length();
    g.tether.quaternion.setFromUnitVectors(down,local.clone().normalize());
  };
  g.setHover=v=>s.x=sat(v);
  g.update=dt=>planet.rotation.y+=dt*.09;
  return g;
};
})(window.THREE);
