#!/usr/bin/env python3
"""Hourglass rethink: gravity layout, regions, size by text, focus hierarchy,
click to centre, drag to turn, 2D/3D toggle, outline, dim background."""
import sys, re
P = '/home/user/ideas-plans/index.html'
A = '/home/user/ideas-plans/hourglass-assets.js'
s = open(P).read()
a = open(A).read()

def rep(src, old, new, count=1):
    n = src.count(old)
    if n != count:
        sys.exit('expected %d of %r, found %d' % (count, old[:90], n))
    return src.replace(old, new)

# ---------------- assets: backdrop dimmer for the sky and stars ----------------
a = rep(a, "const common = uniforms({clockTime:0, budget:1, noiseMap:null, skyMap:null, keyPos:new V(), detail:1});",
        "const common = uniforms({clockTime:0, budget:1, noiseMap:null, skyMap:null, keyPos:new V(), detail:1, backdrop:1});")
a = rep(a, "      gl_FragColor=vec4(pow(max(c+grain*.016,vec3(0.)),vec3(2.2)),1.);\n    `,{side:T.BackSide,depthWrite:false}),110000));",
        "      gl_FragColor=vec4(pow(max(c+grain*.016,vec3(0.)),vec3(2.2))*backdrop,1.);\n    `,{side:T.BackSide,depthWrite:false}),110000));")
a = rep(a, "uniform float clockTime,detail,budget;\nuniform vec4 state;", "uniform float clockTime,detail,budget,backdrop;\nuniform vec4 state;")
a = rep(a, "  const m=new T.ShaderMaterial({...glow,uniforms:uniforms({speed:0,dpr:1}),",
        "  const m=new T.ShaderMaterial({...glow,uniforms:{...uniforms({speed:0,dpr:1}),backdrop:common.backdrop},")
a = rep(a, "    fragmentShader:`varying vec3 tint;\n    varying float power,span;\n    void main(){",
        "    fragmentShader:`varying vec3 tint;\n    varying float power,span;\n    uniform float backdrop;\n    void main(){")
a = rep(a, "      gl_FragColor=vec4(tint*power*f,1.);", "      gl_FragColor=vec4(tint*power*f*backdrop,1.);")
a = rep(a, "    setExposure(v){renderer.toneMappingExposure=v;},", "    setExposure(v){renderer.toneMappingExposure=v;},\n    setBackdrop(v){common.backdrop.value=Math.max(0,v);},")

# ---------------- layout: gravity between neurons, spheres as regions ----------------
i0 = s.index('function layout(iters=500){')
i1 = s.index('/*PURE-END*/')
NEW_LAYOUT = r'''/* size follows how much is written: a Note by its own words, a neuron by its words and its Notes', a sphere by everything inside */
function wordsIn(t){t=String(t||'').replace(/[#>*_`\[\]()-]/g,' ').trim();return t?t.split(/\s+/).length:0}
function wordsOf(it){if(!it)return 0;if(it.kind=='note')return wordsIn(it.body);
 if(it.kind=='neuron'){let w=wordsIn(it.body);for(const t of notesAll()){const a=resolve(t.fm.from),b=resolve(t.fm.to);if((a&&a.id==it.id)||(b&&b.id==it.id))w+=wordsIn(t.body)}return w}
 if(it.kind=='sphere'){let w=wordsIn(it.body);for(const n of neuronsIn(it.id))w+=wordsOf(n);return w}return 0}
const sizeK=w=>clamp(.7+.4*Math.sqrt(Math.max(0,w)/40),.7,3.4);
/* 2D or 3D: the same layout, flat or with depth */
const VIEW={flat:false};try{VIEW.flat=localStorage.getItem('hourglass-view')=='2d'}catch(e){}
const ABS=new Map(),Y3=new Map(),SHAPE=new Map();
function layout(iters=520){
 const S=spheres(),N=neurons(),H=highways();
 const anc=id=>'A:'+id;
 const nodeOf=it=>!it?null:it.kind=='sphere'?anc(it.id):it.id;
 const ids=[],kind=new Map(),home=new Map();
 for(const sp of S){ids.push(anc(sp.id));kind.set(anc(sp.id),'a')}
 for(const n of N){ids.push(n.id);kind.set(n.id,'n');const h0=sphereOfNeuron(n);home.set(n.id,h0?anc(h0.id):null)}
 const edges=[];for(const y of H){const a=nodeOf(y.a),b=nodeOf(y.b);if(!a||!b||a==b||!kind.has(a)||!kind.has(b))continue;edges.push({a,b,w:y.status=='kept'?1+.6*Math.sqrt(y.count):.35})}
 const sig=(VIEW.flat?'2d|':'3d|')+ids.join()+'|'+N.map(n=>n.id+'@'+(n.fm.sphere||'')).join()+'|'+edges.map(e=>e.a+'-'+e.b+':'+e.w.toFixed(2)).sort().join();
 const fresh=ids.some(id=>!ABS.has(id));
 if(sig!=layout.sig||fresh){layout.sig=sig;
  /* seed: spheres on a wide ring, neurons near their sphere */
  const O=S.filter(x=>x.id!=SUN);
  O.forEach((sp,k)=>{const id=anc(sp.id);if(ABS.has(id))return;const t=(k+.5)/Math.max(1,O.length),ang=t*Math.PI*2+hash(sp.id)%7*.1,r=2600;ABS.set(id,{x:r*Math.cos(ang),y:VIEW.flat?0:((hash(sp.id+'y')%1000)/1000-.5)*900,z:r*Math.sin(ang)})});
  if(items.has(SUN))ABS.set(anc(SUN),{x:0,y:0,z:0});
  for(const n of N){if(ABS.has(n.id))continue;const hp=ABS.get(home.get(n.id))||{x:0,y:0,z:0},r=rng(hash(n.id));ABS.set(n.id,{x:hp.x+(r()*2-1)*420,y:VIEW.flat?0:hp.y+(r()*2-1)*300,z:hp.z+(r()*2-1)*420})}
  for(const id of [...ABS.keys()])if(!kind.has(id))ABS.delete(id);
  if(VIEW.flat){for(const id of ids){const p=ABS.get(id);if(Math.abs(p.y)>1)Y3.set(id,p.y);p.y=0}}
  else{for(const id of ids){const p=ABS.get(id);if(Math.abs(p.y)<1){const r=rng(hash(id+'~y'));p.y=Y3.has(id)?Y3.get(id):(r()*2-1)*(kind.get(id)=='a'?700:260)}}}
  /* forces: every neuron pushes the others away, links pull (harder with more Notes), each neuron is held near its sphere, spheres keep apart, and a light pull toward the Hourglass at the centre */
  const K=420,KA=1500,n=ids.length,X=ids.map(id=>ABS.get(id)),D=ids.map(()=>({x:0,y:0,z:0}));const ix=new Map(ids.map((id,i)=>[id,i]));
  const E=edges.map(e=>({i:ix.get(e.a),j:ix.get(e.b),w:e.w})),Hm=ids.map(id=>home.has(id)&&home.get(id)?ix.get(home.get(id)):-1);
  const sunI=ix.has(anc(SUN))?ix.get(anc(SUN)):-1;
  const its=fresh?iters:Math.min(iters,220);let T0=fresh?420:140;
  for(let it=0;it<its;it++){const temp=T0*(1-it/its)+6;
   for(const d of D){d.x=d.y=d.z=0}
   for(let i=0;i<n;i++){const ai=kind.get(ids[i])=='a';for(let j=i+1;j<n;j++){const aj=kind.get(ids[j])=='a';const p=X[i],q=X[j];let dx=p.x-q.x,dy=p.y-q.y,dz=p.z-q.z,d2=dx*dx+dy*dy+dz*dz;if(d2<1){dx=1;dy=0;dz=0;d2=1}
     const same=(Hm[i]>=0&&Hm[i]===Hm[j])||Hm[i]===j||Hm[j]===i;const kk=ai&&aj?KA:(ai||aj)&&!same?K*1.6:K;const f=kk*kk/d2;dx*=f;dy*=f;dz*=f;D[i].x+=dx;D[i].y+=dy;D[i].z+=dz;D[j].x-=dx;D[j].y-=dy;D[j].z-=dz}}
   for(const e of E){const p=X[e.i],q=X[e.j];const dx=p.x-q.x,dy=p.y-q.y,dz=p.z-q.z,d=Math.hypot(dx,dy,dz)||1;const f=d/K*e.w*.9;D[e.i].x-=dx*f;D[e.i].y-=dy*f;D[e.i].z-=dz*f;D[e.j].x+=dx*f;D[e.j].y+=dy*f;D[e.j].z+=dz*f}
   for(let i=0;i<n;i++){const h0=Hm[i];if(h0<0)continue;const p=X[i],q=X[h0];const dx=p.x-q.x,dy=p.y-q.y,dz=p.z-q.z,d=Math.hypot(dx,dy,dz)||1;const f=d*d/K*.55/d;D[i].x-=dx*f;D[i].y-=dy*f;D[i].z-=dz*f;D[h0].x+=dx*f*.35;D[h0].y+=dy*f*.35;D[h0].z+=dz*f*.35}
   for(let i=0;i<n;i++){const p=X[i];const g=kind.get(ids[i])=='a'?.05:.012;D[i].x-=p.x*g;D[i].y-=p.y*g*(VIEW.flat?0:1.6);D[i].z-=p.z*g}
   for(let i=0;i<n;i++){if(i===sunI)continue;const d=D[i],l=Math.hypot(d.x,d.y,d.z);if(l<1e-6)continue;const m=Math.min(l,temp)/l;X[i].x+=d.x*m;X[i].y+=VIEW.flat?0:d.y*m;X[i].z+=d.z*m}
   if(sunI>=0)Object.assign(X[sunI],{x:0,y:0,z:0});
  }
 }
 /* a sphere is drawn around wherever its neurons settle */
 P.clear();L.clear();SHAPE.clear();
 for(const sp of S){const own=neuronsIn(sp.id).filter(x=>ABS.has(x.id)),ap=ABS.get(anc(sp.id))||{x:0,y:0,z:0};let c={x:ap.x,y:ap.y,z:ap.z};
  if(own.length){c={x:0,y:0,z:0};for(const x of own){const q=ABS.get(x.id);c.x+=q.x;c.y+=q.y;c.z+=q.z}c.x/=own.length;c.y/=own.length;c.z/=own.length;if(sp.id==SUN)c={x:0,y:0,z:0}}
  let far=0;for(const x of own){const q=ABS.get(x.id);far=Math.max(far,Math.hypot(q.x-c.x,q.y-c.y,q.z-c.z)+NEURON*4*sizeK(wordsOf(x)))}
  const sun=sp.id==SUN,ratio=sun?1:RATIO[stageOf(sp)],cr=Math.max(own.length?far+150:0,(sun?190:95)*sizeK(wordsOf(sp))+(own.length?120:0));
  const C=sun?cr:cr*Math.min(1.9,Math.max(1,.85/ratio));SHAPE.set(sp.id,{cr,C,ratio,inner:Math.min(cr*.72,C*ratio*.86),empty:!own.length});
  P.set(sp.id,c);for(const x of own){const q=ABS.get(x.id);L.set(x.id,{x:q.x-c.x,y:q.y-c.y,z:q.z-c.z})}}
 return SHAPE;
}
'''
s = s[:i0] + NEW_LAYOUT + s[i1:]

# shapeInfo now reads the layout's result
s = rep(s, "function shapeInfo(s){const nn=Math.max(1,neuronsIn(s.id).length);if(s.id==SUN){const C=900+240*Math.sqrt(nn);return{cr:C,C,ratio:1,inner:C*.7}}const cr=600+340*Math.sqrt(nn);const ratio=RATIO[stageOf(s)];const C=cr*Math.min(1.9,Math.max(1,.85/ratio));return{cr,C,ratio,inner:Math.min(cr*.72,C*ratio*.86)}}",
        "function shapeInfo(s){const v=SHAPE.get(s.id);if(v)return v;const ratio=s.id==SUN?1:RATIO[stageOf(s)];return{cr:200,C:200,ratio,inner:120,empty:true}}")
# no more orbits: spheres sit where gravity puts them
s = rep(s, "function orbitPos(id,t){const p=P.get(id);if(!p)return{x:0,y:0,z:0};const o=orbitOf(id);if(!o)return{x:p.x,y:p.y,z:p.z};",
        "function orbitPos(id,t){const p=P.get(id);if(!p)return{x:0,y:0,z:0};return{x:p.x,y:p.y,z:p.z};const o=orbitOf(id);if(!o)return{x:p.x,y:p.y,z:p.z};")
s = rep(s, "function bindMovers(){const mv=", "function bindMovers(){G.mv=null;return;const mv=")

# ---------------- build: no gateways or doorways; size by text ----------------
s = rep(s, " if(G.sph.has(SUN))for(const id of G.sph.keys())if(id!=SUN)bget(id,SUN);\n", "")
s = rep(s, "G.bundles.set(k,{key:k,a,b,kind:a==SUN||b==SUN?'gate':'door',lanes:[],links:[],kept:0})", "G.bundles.set(k,{key:k,a,b,kind:'door',lanes:[],links:[],kept:0})")
s = rep(s, "const need=(sunS?sunS.C:0)+1600;if(M.length()<need){if(M.lengthSq()<1)M.copy(perp);M.setLength(need)}", "")
s = rep(s, "  for(const end of['a','b']){const sid=end=='a'?b.a:b.b,", "  for(const end of(b.kind=='gate'?['a','b']:[])){const sid=end=='a'?b.a:b.b,")
# neurons: size by words
s = rep(s, "mesh.scale.setScalar(NEURON*(st==''?.65:st=='wisdom'?.8:1)*(mesh.userData.hg&&st!='wisdom'?1.5:1));g.add(mesh);",
        "const szk=sizeK(wordsOf(n));mesh.scale.setScalar(NEURON*(st==''?.65:st=='wisdom'?.8:1)*(mesh.userData.hg&&st!='wisdom'?1.5:1)*szk);g.add(mesh);")
s = rep(s, "const pk=new THREE.Mesh(gc('pkn',()=>new THREE.SphereGeometry(NEURON*2.4,10,8)),G.pickMat);pk.userData={id:n.id,type:'neuron'};g.add(pk);G.pick.push(pk);",
        "const pk=new THREE.Mesh(gc('pkn',()=>new THREE.SphereGeometry(NEURON*2.4,10,8)),G.pickMat);pk.scale.setScalar(Math.max(1,szk));pk.userData={id:n.id,type:'neuron'};g.add(pk);G.pick.push(pk);")
s = rep(s, "const lb=label(titleOf(n),false,'#f1e6cf');lb.position.set(0,-NEURON*1.5,0);",
        "const lb=label(titleOf(n),false,'#f1e6cf');lb.position.set(0,-NEURON*1.6*szk,0);")
s = rep(s, "const node={id:n.id,type:'neuron',g,mesh,hg:mesh.userData.hg?mesh:null,pos,sph:s?[s.id]:[],label:lb,lop:1};",
        "const node={id:n.id,type:'neuron',g,mesh,hg:mesh.userData.hg?mesh:null,pos,sph:s?[s.id]:[],label:lb,lop:1,size:wordsOf(n),dormant:n.fm.state=='dormant'};")
# Notes: size by words
s = rep(s, "const nt=HG.createNote({mix:mixOf(t),pages,dormant:t.fm.state=='dormant'});nt.scale.setScalar(5.5);nt.setAnchor(cp0.clone().sub(pos).divideScalar(5.5));",
        "const nk=5.5*sizeK(wordsOf(t))*.85;const nt=HG.createNote({mix:mixOf(t),pages,dormant:t.fm.state=='dormant'});nt.scale.setScalar(nk);nt.setAnchor(cp0.clone().sub(pos).divideScalar(nk));g.userData.nt=nt;")
s = rep(s, "const node={id:t.id,type:'note',g,mesh:pl,pos,sph:inside,label:lb,hw:hw.key,lop:1};",
        "const node={id:t.id,type:'note',g,mesh:pl,hg:g.userData.nt||null,pos,sph:inside,label:lb,hw:hw.key,lop:1,size:wordsOf(t),dormant:t.fm.state=='dormant'};")
# sphere record keeps its size and emptiness
s = rep(s, "G.sph.set(s.id,{id:s.id,sun,mix,dom,hgS,hgSun,shell,solid,wire,label:lb,halo,C:sh.C,ratio:sh.ratio,dormant,open:0,center,",
        "G.sph.set(s.id,{id:s.id,sun,empty:!!sh.empty,size:wordsOf(s),mix,dom,hgS,hgSun,shell,solid,wire,label:lb,halo,C:sh.C,ratio:sh.ratio,dormant,open:0,center,")
# after build: work out the focus sets again
s = rep(s, " delete root.add;bindMovers();linScene(root);", " delete root.add;bindMovers();linScene(root);relCompute();")

# ---------------- focus and visual hierarchy ----------------
FOCUS_CODE = r'''
/* ---------- focus: what you clicked is full, its links are half, the rest fades ---------- */
let FOCUS=null;const FILTER={areas:new Set(),stage:null};
const filterOn=()=>FILTER.areas.size>0||FILTER.stage!=null;
function passes(it){if(!it)return false;if(it.id==SUN)return!filterOn();
 if(FILTER.stage!=null&&stageOf(it)!=FILTER.stage)return false;
 if(FILTER.areas.size){const m=it.kind=='sphere'?areaMix(it):mixOf(it);if(!AREAS.some(k=>FILTER.areas.has(k)&&m[k]>0))return false}return true}
const REL={lv:new Map(),road:new Map(),bundle:new Map()};
function relCompute(){REL.lv.clear();REL.road.clear();REL.bundle.clear();if(!G)return;
 const lv=REL.lv,set=(id,v)=>{if(!id)return;const o=lv.has(id)?lv.get(id):9;if(v<o)lv.set(id,v)};
 const H=[...G.hw.values()];
 if(FOCUS){let f=FOCUS;
  if(f.startsWith('h:')){const r=G.hw.get(f.slice(2));if(r){REL.road.set(r.key,0);set(r.h.a.id,0);set(r.h.b.id,0);r.notes.forEach(t=>set(t,0));for(const x of[r.h.a,r.h.b]){const hs=homeSphere(x);if(hs)set(hs.id,1)}if(r.bundle)REL.bundle.set(r.bundle,0)}}
  else{const it=items.get(f);if(it){
   if(it.kind=='note'){set(it.id,0);const a=resolve(it.fm.from),b=resolve(it.fm.to);for(const x of[a,b])if(x){set(x.id,0);const hs=homeSphere(x);if(hs)set(hs.id,1)}for(const r of H)if(r.notes.includes(it.id)){REL.road.set(r.key,0);if(r.bundle)REL.bundle.set(r.bundle,0)}}
   else{const core=it.kind=='sphere'?[it.id,...neuronsIn(it.id).map(x=>x.id)]:[it.id];core.forEach(x=>set(x,0));if(it.kind=='neuron'){const hs=homeSphere(it);if(hs)set(hs.id,1)}
    const cs=new Set(core);for(const r of H){const ia=cs.has(r.h.a.id),ib=cs.has(r.h.b.id);if(!ia&&!ib)continue;REL.road.set(r.key,ia&&ib?0:0);r.notes.forEach(t=>set(t,1));for(const x of[r.h.a,r.h.b]){if(!cs.has(x.id)){set(x.id,1);const hs=homeSphere(x);if(hs)set(hs.id,1)}}if(r.bundle)REL.bundle.set(r.bundle,0)}}}}}
 if(filterOn()){for(const it of items.values()){if(!['sphere','neuron','note'].includes(it.kind))continue;if(!passes(it))lv.set(it.id,2);else if(!FOCUS)lv.set(it.id,0)}}
 if(!$('outline').hidden)renderOutline()}
/* how strongly each thing fades: 0 is full, 1 is grey */
function lvOf(id){if(!FOCUS&&!filterOn())return-1;return REL.lv.has(id)?REL.lv.get(id):2}
const FADE=[0,.5,.9];
function setW(o,w,dormant){if(!o)return;w=Math.max(w,dormant?1:0);if(o._w!=null&&Math.abs(o._w-w)<.01)return;o._w=w;try{(o.setDim||o.setDormant).call(o,w)}catch(e){}}
function setFocus(id){FOCUS=id||null;relCompute()}
function focusItem(id,open){const it=items.get(id);if(!it||!G)return;if(mode=='journey')exitJourney(false);if(mode=='chase')exitChase();setFocus(id);pinned='n:'+id;setLeft(pinned,true);centreOn(id)}
/* move the camera so the item sits in the middle, keeping the current angle */
function centreOn(id){if(!G)return;const it=items.get(id);let p,dist;
 if(id&&id.startsWith&&id.startsWith('h:')){const r=G.hw.get(id.slice(2));if(!r||!r.curve)return;p=r.curve.getPoint(.5);dist=Math.max(500,r.len*.9)}
 else{if(!it)return;p=posOf(id);if(it.kind=='sphere'){const s=G.sph.get(id);dist=s?s.C*2.6:900}else if(it.kind=='note')dist=260;else dist=380+90*sizeK(wordsOf(it))}
 CAM.target=p.clone();
 if(VIEW.flat){const tp=V(p.x,Math.max(320,dist*1.4),p.z+Math.max(320,dist*1.4)*.06);tween(tp,p,800);return}
 let dir=G.C.position.clone().sub(p);if(dir.lengthSq()<1)dir.set(0,.35,1);dir.normalize();if(Math.abs(dir.y)>.85){dir.y=Math.sign(dir.y)*.85;dir.normalize()}
 tween(p.clone().addScaledVector(dir,dist),p,850)}
/* drag to turn around what you are looking at */
function orbitBy(dx,dy,pivot){if(!G||mode!='free')return;CAM.tw=null;const C=G.C;const off=C.position.clone().sub(pivot);const r=off.length()||1;
 let th=Math.atan2(off.x,off.z),ph=Math.acos(clamp(off.y/r,-1,1));th-=dx*.0055;ph=clamp(ph-dy*.0055,.12,Math.PI-.12);
 C.position.set(pivot.x+r*Math.sin(ph)*Math.sin(th),pivot.y+r*Math.cos(ph),pivot.z+r*Math.sin(ph)*Math.cos(th));const t=ypOf(pivot.clone().sub(C.position));CAM.yaw=t.yaw;CAM.pitch=t.pitch}
function pivotNow(){if(!G)return V(0,0,0);if(FOCUS){const p=FOCUS.startsWith('h:')?(G.hw.get(FOCUS.slice(2))?.curve?.getPoint(.5)):posOf(FOCUS);if(p&&p.distanceTo(G.C.position)<40000)return p}
 const fw=G.C.getWorldDirection(V(0,0,0));return G.C.position.clone().addScaledVector(fw,clamp(nearDist(G.C.position)*2.2,300,7000))}
/* 2D: scroll zooms toward the point under the cursor */
function flatZoom(amt){const C=G.C,dir=cursorDir();let gp;if(Math.abs(dir.y)>1e-3){const t=-C.position.y/dir.y;if(t>0)gp=C.position.clone().addScaledVector(dir,t)}if(!gp)gp=V(C.position.x,0,C.position.z);
 const k=clamp(amt*.0016,-.4,.4);const np=C.position.clone().lerp(gp,k);if(np.y<140||np.y>90000)return;C.position.copy(np)}
function viewTop(instant){if(!G)return;const S=[...G.sph.values()];let c=V(0,0,0),rad=600;if(S.length){S.forEach(s=>c.add(s.center));c.divideScalar(S.length);c.y=0;rad=Math.max(600,...S.map(s=>V(s.center.x,0,s.center.z).distanceTo(c)+s.C))}
 const hgt=rad/Math.tan(G.C.fov*Math.PI/360)*1.15;const tp=V(c.x,hgt,c.z+hgt*.06);if(instant){G.C.position.copy(tp);const t=ypOf(c.clone().sub(tp));CAM.yaw=t.yaw;CAM.pitch=t.pitch}else tween(tp,c,900)}
function setView(flat){if(!!flat==VIEW.flat||!G)return;if(mode=='journey')exitJourney(false);if(mode=='chase')exitChase();VIEW.flat=!!flat;try{localStorage.setItem('hourglass-view',flat?'2d':'3d')}catch(e){}
 document.body.classList.toggle('flat',VIEW.flat);viewButtons();build();if(VIEW.flat)viewTop();else wholeMind()}
function viewButtons(){$('bV2').classList.toggle('on',VIEW.flat);$('bV3').classList.toggle('on',!VIEW.flat);$('bV2').setAttribute('aria-pressed',String(VIEW.flat));$('bV3').setAttribute('aria-pressed',String(!VIEW.flat))}
/* each frame: fade by focus, show neurons only when you are near their sphere, label only what matters */
function hierarchy(dt){if(!G||mode=='ride')return;const cp=G.C.position;const anyF=!!FOCUS||filterOn();
 const near=new Map();for(const s of G.sph.values()){const d=cp.distanceTo(s.center)/Math.max(1,s.C);s.near=1-ss(4.5,9,d);near.set(s.id,s.near);
  const l=lvOf(s.id);if(s.hgS)setW(s.hgS,Math.max(s.empty?.6:0,l<0?0:FADE[Math.min(2,l)]),s.dormant);
  let lo=s.empty?.55:1;if(hoverKey=='n:'+s.id)lo=0;if(anyF&&l>=2)lo*=.3;if(s.near>.9&&!s.sun&&!(FOCUS==s.id))lo*=.65;s.label.material.opacity=Math.min(s.label.material.opacity,lo)}
 /* top three neurons by size in each open sphere keep a label when nothing is focused */
 const top=new Set();const per=new Map();for(const n of G.nodes.values()){if(n.type!='neuron')continue;const sid=n.sph[0]||'';if(!per.has(sid))per.set(sid,[]);per.get(sid).push(n)}for(const arr of per.values()){arr.sort((a,b)=>b.size-a.size);arr.slice(0,3).forEach(x=>top.add(x.id))}
 for(const n of G.nodes.values()){const l=lvOf(n.id);const sn=n.sph.length?Math.min(...n.sph.map(x=>near.get(x)??1)):1;
  const inFocus=anyF&&l<=1&&l>=0;const jr=mode=='journey'&&J;let vis=jr?1:Math.max(sn,inFocus?1:0);if(n.type=='note'){const d=cp.distanceTo(n.pos);vis=jr?1:Math.max(Math.min(vis,1-ss(1400,2600,d)),inFocus?1:0)}
  n.g.visible=vis>.02;n.vis=vis;if(!n.g.visible){n.label.material.opacity=0;continue}
  setW(n.hg,l<0?(n.type=='note'?.25:0):FADE[Math.min(2,l)],n.dormant);
  const hov=hoverKey=='n:'+n.id;let lo;
  if(jr)lo=n.label.material.opacity;
  else if(hov)lo=0;
  else if(anyF)lo=l==0?1:l==1?.85:0;
  else if(n.type=='note')lo=1-ss(260,520,cp.distanceTo(n.pos));
  else lo=top.has(n.id)?1:1-ss(500,900,cp.distanceTo(n.pos));
  n.label.material.opacity=Math.min(lo,1)*Math.min(1,vis*1.5)}
 /* roads stay faint until something is focused; roads inside a far sphere hide */
 for(const r of G.hw.values()){if(!r.hg)continue;const rl=REL.road.has(r.key)?0:anyF?2:-1;const ins=r.sph.length?Math.min(...r.sph.map(x=>near.get(x)??1)):1;
  const jr=mode=='journey'&&J;const show=jr||rl==0||(rl<0&&ins>.05)||(rl==2&&ins>.05);r.hg.visible=show;
  setW(r.hg,jr?0:rl==0?0:rl<0?.55:.94,false)}
 for(const b of G.bundles.values()){if(!b.hg)continue;const bl=REL.bundle.has(b.key)?0:anyF?2:-1;setW(b.hg,bl==0?0:bl<0?.45:.9,false)}}
'''
s = rep(s, "\n/* ---------- picking, hover, click ---------- */", FOCUS_CODE + "\n/* ---------- picking, hover, click ---------- */")
# run the hierarchy after the regular visuals each frame
s = rep(s, "  frameVisuals(now,dt);\n", "  frameVisuals(now,dt);hierarchy(dt);\n")
# spheres count as near (neurons pickable) on the same scale as the hierarchy
s = rep(s, "  s.open=1-ss(1.7,3.6,d);s.label.material.opacity=(s.dormant?.6:1)*ss(.9,1.3,d)}",
        "  s.open=1-ss(4.5,9,d);s.label.material.opacity=(s.dormant?.6:1)*ss(.9,1.3,d)}")

# ---------------- click: centre on it; click again to open ----------------
s = rep(s, """function click(e){const d=pickAt(e.clientX,e.clientY);hideIntro();
 if(!d||d.type=='sphere'){if(pinned){unpin()}return}
 if(d.type=='highway'){pinned='h:'+d.key;setLeft(pinned,true);return}""",
"""function click(e){const d=pickAt(e.clientX,e.clientY);hideIntro();
 if(!d){if(FOCUS)setFocus(null);if(pinned){unpin()}return}
 if(d.type=='sphere'||d.type=='neuron'||d.type=='note'){if(FOCUS==d.id){if(d.type=='note'){openPip(d.id);return}$('pip').hidden=true;reading.id=d.id;reading.edit=false;expand();return}focusItem(d.id);return}
 if(d.type=='highway'){setFocus('h:'+d.key);centreOn('h:'+d.key);pinned='h:'+d.key;setLeft(pinned,true);return}""")
s = rep(s, "function unpin(){if(!pinned)return;pinned=null;", "function unpin(){if(!pinned)return;pinned=null;if(FOCUS)setFocus(null);")
# fly there from panels: centre on it (first person stays one scroll away)
s = rep(s, " if(it.kind=='neuron'){const r=resolve(id);if(r&&r.kind=='sphere')return flyToItem(r.id);enterJourney(id);return}",
        " if(it.kind=='neuron'){const r=resolve(id);if(r&&r.kind=='sphere')return flyToItem(r.id);focusItem(id);return}")
s = rep(s, " if(it.kind=='sphere'){exitJourney();const s=G.sph.get(id);if(!s)return;",
        " if(it.kind=='sphere'){exitJourney();focusItem(id);return;const s=G.sph.get(id);if(!s)return;")

# ---------------- input: drag to turn, right or Shift drag to pan, 2D pans ----------------
s = rep(s, "  const look=e.button==1||e.button==2||(e.button==0&&(e.altKey||e.pointerType=='touch'));\n  drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,look,pan:look&&e.shiftKey,btn:e.button,moved:0};",
        "  const look=e.button==1||e.button==2||(e.button==0&&(e.altKey||e.pointerType=='touch'||e.shiftKey));\n  drag={x:e.clientX,y:e.clientY,sx:e.clientX,sy:e.clientY,look,pan:look&&(e.shiftKey||e.button==2),orbit:e.button==0&&!e.altKey&&!e.shiftKey&&e.pointerType!='touch',pivot:null,btn:e.button,moved:0};")
s = rep(s, "   if(drag.look&&drag.moved>2){if(drag.pan||e.shiftKey)panBy(dx,dy);else lookBy(dx,dy)}return}",
        "   if(drag.moved>2&&mode=='free'&&(VIEW.flat&&(drag.orbit||drag.look))){panBy(dx,dy);return}\n   if(drag.orbit&&drag.moved>3&&mode=='free'){if(!drag.pivot)drag.pivot=pivotNow();orbitBy(dx,dy,drag.pivot);return}\n   if(drag.look&&drag.moved>2){if(drag.pan||e.shiftKey)panBy(dx,dy);else lookBy(dx,dy)}return}")
# pan in 2D moves across the plane
s = rep(s, "function panBy(dx,dy){if(!G||mode=='ride'||mode=='chase')return;hideIntro();if(mode=='journey')exitJourney(false);CAM.tw=null;const C=G.C,q=C.quaternion,k=nearDist(C.position)*.0024;",
        "function panBy(dx,dy){if(!G||mode=='ride'||mode=='chase')return;hideIntro();if(mode=='journey')exitJourney(false);CAM.tw=null;const C=G.C,q=C.quaternion,k=VIEW.flat?C.position.y*.0011*(60/C.fov):nearDist(C.position)*.0024;if(VIEW.flat){C.position.x-=dx*k;C.position.z-=dy*k;return}")
s = rep(s, "function lookBy(dx,dy){if(mode!='free')return;", "function lookBy(dx,dy){if(mode!='free'||VIEW.flat)return;")
# scroll in 2D zooms; no first person in 2D
s = rep(s, " if(CAM.tw&&!CAM.tw.soft)return;CAM.tw=null;\n if(amt>0&&mouse.over){const pk=pickAt(mouse.x,mouse.y);",
        " if(CAM.tw&&!CAM.tw.soft)return;CAM.tw=null;\n if(VIEW.flat){flatZoom(amt);return}\n if(amt>0&&mouse.over){const pk=pickAt(mouse.x,mouse.y);")
s = rep(s, " if(mode=='free'&&k=='f'&&!e.repeat&&chaseOK()){if(!enterChase())return}", " if(VIEW.flat&&mode=='free')return;\n if(mode=='free'&&k=='f'&&!e.repeat&&chaseOK()){if(!enterChase())return}")
# whole mind button respects 2D
s = rep(s, "$('bWhole').onclick=()=>{closeAll();wholeMind()};", "$('bWhole').onclick=()=>{closeAll();setFocus(null);pinned=null;setLeft(null);if(VIEW.flat)viewTop();else wholeMind()};")
s = rep(s, "   if(first&&!s.metadata.fromCache){first=false;setTimeout(()=>{evolve();if(!restoreCam())wholeMind(true)},250)}",
        "   if(first&&!s.metadata.fromCache){first=false;setTimeout(()=>{evolve();if(!restoreCam()){if(VIEW.flat)viewTop(true);else wholeMind(true)}},250)}")
s = rep(s, "renderAll();setTimeout(()=>{evolve();if(!restoreCam())wholeMind(true)},200)}", "renderAll();setTimeout(()=>{evolve();if(!restoreCam()){if(VIEW.flat)viewTop(true);else wholeMind(true)}},200)}")
# connected row: spheres joined by an expressway; clicking centres on them
s = rep(s, "function rowList(sid){if(!G||!sid)return[];if(sid==SUN)return spheres().filter(s=>s.id!=SUN&&G.portals.has(SUN+'>'+s.id)).map(s=>s.id);\n const out=[];if(G.portals.has(sid+'>'+SUN))out.push(SUN);for(const b of G.bundles.values())",
        "function rowList(sid){if(!G||!sid)return[];\n const out=[];for(const b of G.bundles.values())")
s = rep(s, "el.append(h('span',{class:'rk'},sid==SUN?'Gateways':'Connected'),...list.map(id=>{const it=items.get(id);return h('button',{title:(id==SUN||sid==SUN?'Through the gateway to ':'Expressway to ')+titleOf(it),on:{click:()=>rideTo(sid,id)}}",
        "el.append(h('span',{class:'rk'},'Connected'),...list.map(id=>{const it=items.get(id);return h('button',{title:'Go to '+titleOf(it),on:{click:()=>focusItem(id)}}")

# ---------------- HUD: hover card only, no cards for everything nearby ----------------
s = rep(s, " if(mode=='free'){const ps=[];for(const po of G.portals.values())", " if(false){const ps=[];for(const po of G.portals.values())")
s = rep(s, " near.sort((a,b)=>a.d-b.d);for(const x of near.slice(0,3))add('n:'+x.n.id,'near');return out.slice(0,5)}",
        " near.sort((a,b)=>a.d-b.d);if(mode!='free')for(const x of near.slice(0,3))add('n:'+x.n.id,'near');return out.slice(0,5)}")
s = rep(s, "return{k:'Neuron · '+st,t:titleOf(it),d:(s?titleOf(s)+' · ':'')+hw+(hw==1?' highway':' highways'),e:kind=='cand'?'Next road · W or scroll':kind=='hover'&&mode=='free'?'Scroll into it for first person · click to open':''}}",
        "return{k:'Neuron · '+st,t:titleOf(it),d:(s?titleOf(s)+' · ':'')+hw+(hw==1?' highway':' highways')+' · '+wordsOf(it)+(wordsOf(it)==1?' word':' words'),e:kind=='cand'?'Next road · W or scroll':kind=='hover'&&mode=='free'?(FOCUS==id?'Click to open':'Click to centre'+(VIEW.flat?'':' · scroll into it for first person')):''}}")
s = rep(s, "if(it.kind=='sphere'){const n=neuronsIn(id).length,hw=highways().filter(x=>x.status=='kept'&&(homeSphere(x.a)?.id==id||homeSphere(x.b)?.id==id)).length;return{cool:true,k:'Sphere · '+st+' · '+(it.fm.state=='dormant'?'Dormant':'Active'),t:titleOf(it),d:n+(n==1?' neuron':' neurons')+' · '+hw+(hw==1?' highway':' highways')}}",
        "if(it.kind=='sphere'){const n=neuronsIn(id).length,w=wordsOf(it);return{cool:true,k:'Sphere · '+st+' · '+(it.fm.state=='dormant'?'Dormant':'Active'),t:titleOf(it),d:n+(n==1?' neuron':' neurons')+' · '+w+(w==1?' word':' words'),e:kind=='hover'&&mode=='free'?(FOCUS==id?'Click to open':'Click to centre'):''}}")
s = rep(s, "if(id==SUN){const n=neuronsIn(id).length,g=[...G.portals.keys()].filter(k=>k.startsWith(SUN+'>')).length;return{k:'Sun · where wisdom lives',t:'Hourglass',d:n+(n==1?' wisdom neuron':' wisdom neurons')+' · '+g+(g==1?' gateway':' gateways')}}",
        "if(id==SUN){const n=neuronsIn(id).length;return{k:'Hourglass · the centre',t:'Hourglass',d:n+(n==1?' wisdom neuron':' wisdom neurons')}}")
# sphere hover in free mode gets a card too
s = rep(s, " const add=(key,kind)=>{if(key&&(key.startsWith('n:')||key.startsWith('p:'))&&!out.find(o=>o.key==key))out.push({key,kind})};",
        " const add=(key,kind)=>{if(key&&(key.startsWith('n:')||key.startsWith('p:'))&&!out.find(o=>o.key==key))out.push({key,kind})};if(mode=='free'&&hoverKey&&hoverKey.startsWith('n:')){add(hoverKey,'hover');return out}")

# ---------------- top bar: 2D/3D toggle and Outline ----------------
s = rep(s, ' <button id="bWhole">Whole mind</button>',
        ' <span class="seg" role="group" aria-label="View"><button id="bV2" aria-pressed="false">2D</button><button id="bV3" aria-pressed="true">3D</button></span>\n <button id="bOutline" aria-expanded="false" aria-controls="outline">Outline</button>\n <button id="bWhole">Whole mind</button>')
s = rep(s, '<div id="legend" class="legend glass" hidden aria-label="Legend"></div>',
        '<div id="legend" class="legend glass" hidden aria-label="Legend"></div>\n<aside id="outline" class="glass" hidden aria-label="Outline"></aside>')
CSS = r'''.seg{display:inline-flex;gap:0}
.seg button{border-radius:0}.seg button:first-child{border-radius:10px 0 0 10px}.seg button:last-child{border-radius:0 10px 10px 0;margin-left:-1px}
.seg button.on,#bOutline.on{background:rgba(226,183,100,.18);border-color:rgba(226,183,100,.55);color:#f3d79a}
#outline{position:fixed;top:66px;right:16px;width:min(320px,calc(100vw - 32px));max-height:calc(100vh - 86px - var(--row-h,0px));overflow:auto;padding:12px 12px 14px;z-index:4;display:flex;flex-direction:column;gap:10px}
#outline .oh{display:flex;justify-content:space-between;align-items:center}
#outline .oh h3{font-size:17px}
#outline .ofl{display:flex;flex-wrap:wrap;gap:6px;align-items:center}
#outline .adot{width:22px;height:22px;border-radius:50%;padding:0;border:2px solid transparent;opacity:.45;cursor:pointer}
#outline .adot.on{opacity:1;border-color:#fff}
#outline select{font:inherit;font-size:13px;background:rgba(10,12,16,.6);color:inherit;border:1px solid rgba(143,166,189,.35);border-radius:8px;padding:3px 6px}
#outline details{border-top:1px solid rgba(143,166,189,.14);padding-top:4px}
#outline summary{list-style:none;cursor:pointer}
#outline summary::-webkit-details-marker{display:none}
#outline .orow{display:flex;align-items:center;gap:8px;width:100%;background:none;border:0;color:inherit;text-align:left;padding:5px 6px;border-radius:8px;font:inherit;font-size:14px;cursor:pointer}
#outline .orow:hover{background:rgba(143,166,189,.12)}
#outline .orow.on{background:rgba(226,183,100,.16);color:#f3d79a}
#outline .orow .nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#outline .orow small{color:var(--mute);font-size:12px}
#outline .orow i{width:8px;height:8px;border-radius:50%;flex:none}
#outline .l1{padding-left:18px}#outline .l2{padding-left:36px;font-size:13px}
#outline .empty{color:var(--mute);font-size:13px;padding:4px 6px}
body.outline .legend{right:348px}
'''
s = rep(s, ".legend{position:fixed;", CSS + ".legend{position:fixed;")

OUTLINE_JS = r'''
/* ---------- outline: spheres, their neurons, and each neuron's Notes ---------- */
const OPEN=new Set();
function renderOutline(){const el=$('outline');if(el.hidden)return;const keep=el.scrollTop;el.textContent='';
 el.append(h('div',{class:'oh'},h('h3',{},'Outline'),h('button',{class:'ghost','aria-label':'Close outline',on:{click:()=>toggleOutline(false)}},'✕')));
 const fl=h('div',{class:'ofl'});for(const k of AREAS)fl.append(h('button',{class:'adot'+(FILTER.areas.has(k)?' on':''),style:'background:'+AREA[k].hex,title:AREA[k].name,'aria-label':'Show only '+AREA[k].name,'aria-pressed':String(FILTER.areas.has(k)),on:{click:()=>{FILTER.areas.has(k)?FILTER.areas.delete(k):FILTER.areas.add(k);relCompute();renderOutline()}}}));
 const sel=h('select',{'aria-label':'Stage filter',on:{change:e=>{FILTER.stage=e.target.value=='*'?null:e.target.value;relCompute();renderOutline()}}},h('option',{value:'*'},'All stages'),['',...STAGES].map(x=>h('option',{value:x,selected:FILTER.stage===x},STAGE_NAME[x])));fl.append(sel);
 if(filterOn())fl.append(h('button',{class:'ghost',on:{click:()=>{FILTER.areas.clear();FILTER.stage=null;relCompute();renderOutline()}}},'Clear'));el.append(fl);
 const focusSphere=FOCUS&&!FOCUS.startsWith('h:')?(()=>{const it=items.get(FOCUS);if(!it)return null;if(it.kind=='sphere')return it.id;if(it.kind=='neuron')return(sphereOfNeuron(it)||{}).id;const a=resolve(it.fm.from);return a?(homeSphere(a)||{}).id:null})():null;
 if(focusSphere)OPEN.add(focusSphere);
 const dot=it=>{const a=it.id==SUN?'':it.kind=='sphere'?domArea(it):areasOf(it)[0];return h('i',{style:'background:'+(a?AREA[a].hex:it.id==SUN?'#e2b764':'#8fa6bd')})};
 const row=(it,cls,extra)=>h('button',{class:'orow '+cls+(FOCUS==it.id?' on':''),on:{click:ev=>{ev.preventDefault();ev.stopPropagation();focusItem(it.id)}}},h('span',{glyph:kindGlyph(it,18)}),dot(it),h('span',{class:'nm'},titleOf(it)),h('small',{},wordsOf(it)+' w'),extra||null);
 const SS=spheres().slice().sort((a,b)=>(a.id==SUN?-1:b.id==SUN?1:0)||wordsOf(b)-wordsOf(a)||titleOf(a).localeCompare(titleOf(b)));let shown=0;
 for(const sp of SS){const ns=neuronsIn(sp.id).filter(passes).sort((a,b)=>wordsOf(b)-wordsOf(a)||titleOf(a).localeCompare(titleOf(b)));if(!passes(sp)&&!ns.length)continue;shown++;
  const d=h('details',{open:OPEN.has(sp.id)});d.addEventListener('toggle',()=>{d.open?OPEN.add(sp.id):OPEN.delete(sp.id)});
  const sm=h('summary',{},row(sp,'l0'));d.append(sm);
  if(!ns.length)d.append(h('div',{class:'empty l1'},sp.id==SUN?'No wisdom here yet.':'Nothing written here yet.'));
  for(const n of ns){d.append(row(n,'l1'));for(const t of notesAll().filter(t=>{const a=resolve(t.fm.from);return a&&a.id==n.id&&passes(t)}).sort((a,b)=>wordsOf(b)-wordsOf(a)))d.append(row(t,'l2'))}
  el.append(d)}
 if(!shown)el.append(h('p',{class:'empty'},'Nothing matches these filters.'));el.scrollTop=keep;
 const on=el.querySelector('.orow.on');if(on&&renderOutline.scroll){renderOutline.scroll=false;on.scrollIntoView({block:'nearest'})}}
function toggleOutline(v){const el=$('outline');el.hidden=v==null?!el.hidden:!v;$('bOutline').classList.toggle('on',!el.hidden);$('bOutline').setAttribute('aria-expanded',String(!el.hidden));document.body.classList.toggle('outline',!el.hidden);
 if(!el.hidden){$('legend').hidden=true;$('bLegend').setAttribute('aria-expanded','false');renderOutline.scroll=true;renderOutline()}}
$('bOutline').onclick=()=>toggleOutline();
$('bV2').onclick=()=>setView(true);$('bV3').onclick=()=>setView(false);
window.__hgFocus=()=>({focus:FOCUS,flat:VIEW.flat,filter:[...FILTER.areas],stage:FILTER.stage,visible:G?[...G.nodes.values()].filter(n=>n.g.visible).map(n=>n.id):[],labels:G?[...G.nodes.values()].filter(n=>n.g.visible&&n.label.material.opacity>.5).map(n=>n.id):[],spheres:G?[...G.sph.values()].map(s=>({id:s.id,c:s.center.toArray().map(Math.round),C:Math.round(s.C),empty:s.empty})):[]});
window.__hgApi={focusItem,setView,setFocus,toggleOutline,centreOn};
'''
s = rep(s, "$('bNewSphere').onclick=()=>{pinned='new';setLeft('new',true)};", "$('bNewSphere').onclick=()=>{pinned='new';setLeft('new',true)};" + OUTLINE_JS)
# legend closes the outline
s = rep(s, "$('bLegend').onclick=()=>{const l=$('legend');l.hidden=!l.hidden;", "$('bLegend').onclick=()=>{const l=$('legend');l.hidden=!l.hidden;if(!l.hidden)toggleOutline(false);")
# outline refreshes with the map
s = rep(s, " if(!$('pip').hidden&&reading.id&&!reading.full)openPip(reading.id);\n", " if(!$('pip').hidden&&reading.id&&!reading.full)openPip(reading.id);\n renderOutline();\n")
# Esc clears focus before going to the whole mind
s = rep(s, "if(mode=='chase'){exitChase();return}wholeMind();return}", "if(mode=='chase'){exitChase();return}if(!$('outline').hidden){toggleOutline(false);return}if(FOCUS){setFocus(null);return}if(VIEW.flat)viewTop();else wholeMind();return}")

# ---------------- boot: view state, dim background ----------------
s = rep(s, " const ok=init3D();if(!ok){$('nogl').hidden=false;$('legend').hidden=true;$('bLegend').hidden=true}",
        " const ok=init3D();if(!ok){$('nogl').hidden=false;$('legend').hidden=true;$('bLegend').hidden=true}document.body.classList.toggle('flat',VIEW.flat);if(ok)viewButtons();")
s = rep(s, "SPACE=HG.createSpace(R,S,{quality:matchMedia('(pointer:coarse)').matches?'low':'medium'});SPACE.setExposure(1);",
        "SPACE=HG.createSpace(R,S,{quality:matchMedia('(pointer:coarse)').matches?'low':'medium'});SPACE.setExposure(1);if(SPACE.setBackdrop)SPACE.setBackdrop(.58);")

# stage description and intro text
s = rep(s, 'aria-label="3D map of your mind. Scroll to fly toward the cursor, press the wheel and drag to look around, hold Shift to pan. The Hourglass sun sits at the centre."',
        'aria-label="Map of your mind. Click anything to centre on it and click again to open it. Drag to turn, right-drag or Shift-drag to pan, scroll to zoom. Switch between 2D and 3D at the top."')


open(P, 'w').write(s)
open(A, 'w').write(a)
print('ok', len(s), len(a))

# ---------------- intro and legend text ----------------
s = open(P).read()
i0 = s.index(' <h2>Fly through your mind</h2>'); i1 = s.index(' <button class="pri" id="introOk">Got it</button>')
s = s[:i0] + ''' <h2>Find your way around your mind</h2>
 <ul>
  <li><b>Click</b> anything to centre on it. What it links to stays bright and the rest fades. <b>Click it again</b> to open it.</li>
  <li><b>Drag</b> to turn around it, <b>right-drag</b> or <b>Shift-drag</b> to slide, <b>scroll</b> to zoom. Neurons appear as you get close to their sphere.</li>
  <li>Neurons pull toward the neurons they link to, harder when more Notes sit on the road. Things you think about together sit close. Size shows how much you have written.</li>
  <li><b>2D / 3D</b> at the top switches between a flat map and depth. <b>Outline</b> lists everything and filters by life area or stage.</li>
  <li>Click the <b>hourglass</b> at the centre to add a new thought.</li>
  <li>In 3D, scroll into a neuron for <b>first person</b>, or press <b>W</b> for the chase view. <b>Esc</b> steps back.</li>
 </ul>
''' + s[i1:]
s = rep(s, "row(glyph('wisdom','sun',26),'Hourglass','The sun at the centre. Wisdom lives here. Click the hourglass at its heart to add a thought.')",
        "row(glyph('wisdom','sun',26),'Hourglass','The centre, with a light pull on everything. Wisdom gathers here. Click the hourglass to add a thought.')")
s = re.sub(r",row\(glyph\('','doorway',26\),'Doorway','[^']*'\),row\(glyph\('','gateway',26\),'Gateway','[^']*'\)", "", s)
s = rep(s, "row(glyph('','expressway',26),'Expressway','The one road between two spheres, a lane per link.')",
        "row(glyph('','expressway',26),'Expressway','The one road between two spheres, a lane per link.'),row('<svg width=\"26\" height=\"26\" viewBox=\"0 0 28 28\"><circle cx=\"14\" cy=\"14\" r=\"5\" fill=\"#8fa6bd\"/><circle cx=\"14\" cy=\"14\" r=\"11\" fill=\"none\" stroke=\"#8fa6bd\" stroke-opacity=\".4\"/></svg>','Size','Bigger means more written: a Note by its words, a neuron with its Notes, a sphere with everything inside.')")
open(P, 'w').write(s)
print('text ok')
