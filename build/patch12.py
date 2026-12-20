import re,sys
P='/home/user/ideas-plans/index.html'
s=open(P).read()
def rep(old,new,count=1):
    global s
    n=s.count(old)
    if n!=count:
        print('MISMATCH',n,repr(old[:90]));sys.exit(1)
    s=s.replace(old,new)

# --- CSS: left panel sits above the visor's left instruments in first person; chase hides the dot cursor
rep('#hint{position:fixed;',
    'body.fpv #left{top:70px;max-height:var(--fpv-left-h,40vh);width:min(330px,calc(100vw - 32px))}\n#hint{position:fixed;')

# --- visor + cursor ship LOD
rep("G.SS.add(G.ship);",
    "G.SS.add(G.ship);if(SPACE&&window.HG&&HG.createVisor){try{G.visor=HG.createVisor();G.visor.setReticle(true)}catch(e){console.warn('Visor failed',e);G.visor=null}}")
rep("if(hs){hs.setThrust(Math.min(1,sp/500));hs.update(dt)}",
    "if(hs){hs.setThrust(Math.min(1,sp/500));hs.update(dt,G.SC,innerHeight)}")

# --- resize: room for the left panel above the visor ladder
rep("const size=()=>{const w=innerWidth,hh=innerHeight;",
    "const size=()=>{const w=innerWidth,hh=innerHeight;{const vs=Math.min(.88,w/1240,hh/970),base=hh-Math.max(34,hh*.071);document.body.style.setProperty('--fpv-left-h',Math.max(150,base-594*vs-92)+'px')}")

# --- loop: chase mode, glance yaw, visor update
rep("  else if(mode=='journey'&&J)journeyTick(dt);\n  else freeTick(dt);\n  C.rotation.set(clamp(CAM.pitch,-1.5,1.5),CAM.yaw,0);",
    "  else if(mode=='journey'&&J)journeyTick(dt);\n  else if(mode=='chase')chaseTick(dt);\n  else freeTick(dt);\n  if(mode!='chase')C.rotation.set(clamp(CAM.pitch,-1.5,1.5),CAM.yaw+(mode=='journey'&&J?J.glance||0:0),0);\n  if(mode=='chase')chaseCam(dt);")
rep("if(G.space)G.space.update(dt,C);shipFrame(dt);",
    "if(G.space)G.space.update(dt,C);shipFrame(dt);if(G.visor){visorFrame(dt);G.visor.update(dt)}")

# --- clearScene: release fork highlights before roads go
rep("function clearScene(){",
    "function clearScene(){if(G.visor)try{G.visor.setForks([]);G.visor.setTarget(null)}catch(e){}")

# --- enter / exit journey: power the visor
rep("J={node:id,road:null,s:0,v:0,hist:[],pick:null,lock:null,face,blend:true,hintK:''};",
    "J={node:id,road:null,s:0,v:0,hist:[],pick:null,lock:null,face,blend:true,hintK:'',glance:0,held:null};VZ.t=1;VZ.key='';if(G.visor){G.visor.show(true);G.visor.setHold(0);G.visor.setGlance(0)}")
rep("function exitJourney(pull){if(mode!='journey')return;mode='free';",
    "function exitJourney(pull){if(mode!='journey')return;if(G.visor){G.visor.show(false);G.visor.setForks([]);G.visor.setTarget(null);G.visor.setHold(0);G.visor.setGlance(0)}mode='free';")

# --- journeyTick: hold to turn round, glance
rep("function journeyTick(dt){\n const C=G.C,fwd=keys.has('f'),back=keys.has('b');",
    "function journeyTick(dt){\n const C=G.C,fwd=keys.has('f'),back=keys.has('b');\n if(J.held&&!J.held.done){const f=Math.min(1,(performance.now()-J.held.t0)/HOLD_MS);if(G.visor)G.visor.setHold(f);if(f>=1){J.held.done=true;turnAround();if(!J)return}}\n {const gw=J.held&&!J.held.fork&&!J.held.done&&performance.now()-J.held.t0>90?(J.held.k=='l'?GLANCE:-GLANCE):0;J.glance+=(gw-J.glance)*Math.min(1,dt*7);if(Math.abs(J.glance)<.001)J.glance=0;if(G.visor)G.visor.setGlance(J.glance)}")

# --- hints mention the new A / D
rep("b=pk?'Next road: '+pkName+' · move the cursor or A / D to pick another · scroll out to leave'",
    "b=pk?'Next road: '+pkName+' · the cursor or A / D picks another · hold A / D to turn round · scroll out to leave'")
rep("else if(pk){a='W or scroll to glide to '+pkName;b='Pick the road with the cursor or A / D'+(J.road||J.hist.length?' · S backs up':'')+' · scroll out to leave'}",
    "else if(pk){a='W or scroll to glide to '+pkName;b='Pick the road with the cursor or A / D'+(J.road||J.hist.length?' · S backs up':'')+' · hold A / D to turn round · scroll out to leave'}")
rep("else{a=J.road&&nn&&nn.kind=='sphere'?'W or scroll to glide into '+titleOf(nn):'End of this road';b=(J.road||J.hist.length?'S backs up · ':'')+'scroll out to leave'}",
    "else{a=J.road&&nn&&nn.kind=='sphere'?'W or scroll to glide into '+titleOf(nn):'End of this road';b=(J.road||J.hist.length?'S backs up · ':'')+'tap A / D to glance, hold to turn round · scroll out to leave'}")

# --- new code: turn round, forks test, visor data, chase view
NEW=r'''
/* ---------- first person: glance and turn round ---------- */
const HOLD_MS=1000,GLANCE=.7;
function atFork(){if(!J)return false;const cs=candRoads();if(cs.length<2)return false;if(!J.road)return true;const r=G.hw.get(J.road.key);return!!r&&r.len-J.s<Math.min(r.len*.5,600)}
function turnAround(){if(!J)return;const r=J.road?G.hw.get(J.road.key):null;
 if(r){const to=rEnd(r,J.road.dir);J.road={key:J.road.key,dir:-J.road.dir};J.s=Math.max(0,r.len-J.s);if(to&&to.kind=='neuron')J.node=to.id;J.hist=[]}
 else{const fw=G.C.getWorldDirection(V(0,0,0));fw.y*=.4;J.face.copy(fw.lengthSq()>.001?fw.normalize().negate():J.face.clone().negate())}
 J.v=0;J.pick=null;J.lock=null;J.blend=true;J.hintK='';journeyHint(true);where()}

/* ---------- the visor: what it shows in first person ---------- */
const VZ={t:1,bank:0,pyaw:0,key:'',last:{}};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
function dmy(d){const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})/);return m?m[3]+' '+MON[+m[2]-1]:''}
function vzSet(k,v,fn){const j=JSON.stringify(v);if(VZ.last[k]===j)return;VZ.last[k]=j;try{fn(v)}catch(e){console.warn('Visor',k,e)}}
function visorFrame(dt){const vz=G.visor;if(!vz||mode!='journey'||!J||reading.full)return;
 const C=G.C,W=innerWidth,H=innerHeight;const r=J.road?G.hw.get(J.road.key):null;const cur=items.get(J.node),nn=nextNode();
 const yr=angD(CAM.yaw,VZ.pyaw)/Math.max(dt,.001);VZ.pyaw=CAM.yaw;VZ.bank+=(clamp(-yr*.22,-.3,.3)-VZ.bank)*Math.min(1,dt*4);vz.setBank(VZ.bank);
 /* forks: a marker on each road out of the junction ahead, the picked one lit */
 const cs=candRoads();const near=cs.length>=2&&(!r||r.len-J.s<Math.min(r.len*.6,900));
 if(near&&J.pick){const marks=cs.map(c=>{const rr=G.hw.get(c.key),e=rEnd(rr,c.dir),p=candPoint(c).project(C);const a=domOf(e);const m={x:Math.round((p.x+1)/2*W),y:Math.round((1-p.y)/2*H),label:titleOf(e),visible:p.z<1&&Math.abs(p.x)<1.25&&Math.abs(p.y)<1.25};if(a)m.area=a;if(rr.hg&&rr.hg.setHighlight)m.road=rr.hg;return m});vz.setForks(marks,cs.findIndex(c=>c.key==J.pick.key))}
 else vz.setForks([]);
 /* lock on to the neuron the road arrives at */
 let tgt=null;if(r&&nn&&nn.kind=='neuron'){const np=G.nodes.get(nn.id);if(np){const v=np.pos.clone().project(C),d=np.pos.distanceTo(C.position);if(v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<1.05&&d<2400){const rad=clamp(NEURON*2.6/(d*Math.tan(C.fov*Math.PI/360))*(H/2),20,150);tgt={x:Math.round((v.x+1)/2*W),y:Math.round((1-v.y)/2*H),radius:Math.round(rad),label:titleOf(nn),distance:Math.max(0,Math.round((r.len-J.s)/5)*5)}}}}
 vz.setTarget(tgt);
 VZ.t+=dt;if(VZ.t<.3)return;VZ.t=0;
 /* the rest changes slowly */
 const shownId=leftKey&&leftKey.startsWith('n:')?leftKey.slice(2):J.node;let it=items.get(shownId);if(!it||it.kind=='sphere')it=cur;if(!it)return;
 const home=cur&&homeSphere(cur);const loc=[];if(home)loc.push(titleOf(home));if(cur)loc.push(titleOf(cur));if(r&&nn&&nn.id!=(cur&&cur.id))loc.push(titleOf(nn));
 vzSet('loc',loc,v=>vz.setLocation(v));
 const st=stageOf(it)||'unplaced';
 vzSet('neuron',{name:titleOf(it),stage:st,mix:mixOf(it)},v=>vz.setNeuron(v));
 const dates={};if(it.fm.created)dates.unplaced=dmy(it.fm.created);for(const j of journeyOf(it))dates[j.stage]=dmy(j.date);
 vzSet('ladder',{current:st,dates},v=>vz.setLadder(v));
 /* activity: how often you touched this topic, and its Notes, over the last 30 days */
 const days=Array(30).fill(0),t0=new Date();t0.setHours(0,0,0,0);
 const count=d=>{const m=String(d||'').match(/^(\d{4})-(\d{2})-(\d{2})/);if(!m)return;const k=Math.round((t0-new Date(+m[1],+m[2]-1,+m[3]))/864e5);if(k>=0&&k<30)days[29-k]++};
 const touchOf=x=>{(Array.isArray(x.fm.touched)?x.fm.touched:[]).forEach(count);count(x.fm.created);for(const j of journeyOf(x))count(j.date)};
 touchOf(it);if(it.kind!='note')for(const n of notesAll())if(resolve(n.fm.from)?.id==it.id||resolve(n.fm.to)?.id==it.id)touchOf(n);
 vzSet('act',days,v=>vz.setActivity(v));
 /* radar: the whole mind from above, north up, your heading as the wedge */
 const cp=C.position;let R=600;for(const s2 of G.sph.values())R=Math.max(R,Math.hypot(s2.center.x-cp.x,s2.center.z-cp.z)+s2.C*.3);R*=1.05;
 const q=v=>Math.round(v*1000)/1000;const pts=[];
 for(const s2 of G.sph.values()){const it2=items.get(s2.id);const a=it2&&s2.id!=SUN?domArea(it2):'';const p={x:q((s2.center.x-cp.x)/R),y:q((s2.center.z-cp.z)/R),kind:'sphere',id:s2.id,name:titleOf(it2)};if(a)p.area=a;else p.color=s2.id==SUN?'#ffa142':undefined;if(!p.color)delete p.color;pts.push(p)}
 const ns=[...G.nodes.values()].filter(n=>n.type=='neuron').map(n=>({n,d:n.pos.distanceTo(cp)})).sort((a,b)=>a.d-b.d).slice(0,140);
 for(const {n} of ns){const it2=items.get(n.id);const a=it2?areasOf(it2)[0]:'';const p={x:q((n.pos.x-cp.x)/R),y:q((n.pos.z-cp.z)/R),id:n.id};if(a)p.area=a;pts.push(p)}
 vzSet('radar',{points:pts,heading:q(-(CAM.yaw+(J.glance||0))),sphere:home?home.id:undefined},v=>vz.setRadar(v))}

/* ---------- chase view: W on the map flies the ship, the camera close behind ---------- */
const CH={ship:null,cam:null,aim:null,pos:null,fwd:null,v:0,side:0,bank:0,trans:0,go:null};const CHS=4.4;const CHM=new THREE.Matrix4();
function chaseOK(){return!!(G&&G.space&&window.HG&&HG.createShip&&HG.createChaseCamera&&HG.createChaseReticle)}
function placeChase(){const f=CH.fwd;let rt=V(0,0,0).crossVectors(f,UP);if(rt.lengthSq()<1e-6)rt.set(1,0,0);rt.normalize();const up=V(0,0,0).crossVectors(rt,f).normalize();CHM.makeBasis(rt,f,up);CH.ship.quaternion.setFromRotationMatrix(CHM);CH.ship.position.copy(CH.pos)}
function enterChase(){if(!chaseOK()||mode!='free'||CAM.tw||reading.full)return false;hideIntro();
 try{if(!CH.ship){CH.ship=HG.createShip();CH.ship.userData.hg=1;CH.ship.scale.setScalar(CHS);G.S.add(CH.ship);CH.cam=HG.createChaseCamera(CH.ship,G.C,{lag:.14,fov:60,fovGain:5,distance:4.5,height:1.56});CH.aim=HG.createChaseReticle()}}catch(e){console.warn('Chase view failed',e);return false}
 const f=G.C.getWorldDirection(V(0,0,0));CH.fwd=f.clone().normalize();CH.pos=G.C.position.clone().addScaledVector(CH.fwd,CHS*4.6).add(V(0,-CHS*1.4,0));CH.v=0;CH.side=0;CH.bank=0;CH.trans=0;CH.go=null;
 CH.ship.visible=true;CH.ship.setTransition(0);CH.ship.setBank(0);placeChase();CH.cam.setEnabled(true);
 mode='chase';document.body.classList.add('chase');CAM.vel.set(0,0,0);setHover(null);$('tip').hidden=true;where();
 hint('W flies toward the reticle · S slows down · A / D slide','Scroll in near a neuron for first person · scroll out or Esc to leave');return true}
function leaveChase(){if(mode!='chase')return;mode='free';document.body.classList.remove('chase');if(CH.ship){CH.ship.visible=false;CH.ship.setTransition(0)}if(CH.cam)CH.cam.setEnabled(false);if(CH.aim)CH.aim.hide();
 G.C.fov=60;G.C.updateProjectionMatrix();const t=ypOf(G.C.getWorldDirection(V(0,0,0)));CAM.yaw=t.yaw;CAM.pitch=t.pitch;CAM.vel.set(0,0,0);$('hint').hidden=true}
function exitChase(){if(mode!='chase')return;CH.go=null;leaveChase();where();if(!pinned)setLeft(defaultLeft())}
function chaseTick(dt){const s=CH;if(!s.ship){mode='free';return}
 const fw=keys.has('f'),bk=keys.has('b'),L=keys.has('l'),Rk=keys.has('r');
 /* the reticle sets the heading: aim through the cursor, lifted by the camera's small downward tilt */
 const cr=V(1,0,0).applyQuaternion(G.C.quaternion);const want=cursorDir().applyAxisAngle(cr,.075).normalize();
 const right=V(0,0,0).crossVectors(s.fwd,UP);if(right.lengthSq()<1e-6)right.set(1,0,0);right.normalize();
 const lat=clamp(want.dot(right),-1,1);
 if(!s.go){s.fwd.lerp(want,1-Math.exp(-dt*(fw?1.5:.8))).normalize();if(Math.abs(s.fwd.y)>.97){s.fwd.y=Math.sign(s.fwd.y)*.97;s.fwd.normalize()}}
 const cruise=clamp(nearDist(s.pos)*1.3,90,1800);
 if(fw&&!s.go)s.v+=(cruise-s.v)*Math.min(1,dt*1.5);else if(bk)s.v*=Math.exp(-dt*3.2);else s.v*=Math.exp(-dt*(s.go?2:.55));if(s.v<2&&!fw)s.v=0;
 const sideT=s.go?0:(Rk?1:0)-(L?1:0);s.side+=(sideT*cruise*.45-s.side)*Math.min(1,dt*3);
 s.pos.addScaledVector(s.fwd,s.v*dt).addScaledVector(right,s.side*dt);
 const bankT=clamp(lat*1.5,-.7,.7)*(fw?1:.55)+sideT*.35;s.bank+=(bankT-s.bank)*Math.min(1,dt*5);
 placeChase();const sh=s.ship;sh.setBank(s.bank);sh.setThrust(fw&&!s.go?.85:Math.min(.5,s.v/cruise*.5));sh.setBrake(bk?1:0);sh.setBoost(0);sh.setTurn(clamp(lat*2+sideT*.6,-1,1));
 if(s.go){s.trans=Math.min(1,s.trans+dt/.9);sh.setTransition(s.trans)}
 s.aim.setPosition(mouse.x,mouse.y);s.aim.show(mouse.over&&!s.go&&!reading.full)}
function chaseCam(dt){const s=CH;if(!s.ship||mode!='chase')return;s.cam.update(dt);s.ship.update(dt,G.C,innerHeight);
 if(s.go&&s.trans>=1){const id=s.go.id;s.go=null;leaveChase();enterJourney(id)}}
function chaseScroll(amt){const s=CH;if(s.go)return;if(amt<0){exitChase();return}
 let tn=mouse.over?aimFind():null;if(tn&&tn.pos.distanceTo(s.pos)>2600)tn=null;
 if(!tn){let bd=ENTERD*2.6;for(const n of G.nodes.values()){if(n.type!='neuron'||!openFor(n))continue;const v=n.pos.clone().sub(s.pos),d=v.length();if(d<bd&&v.dot(s.fwd)/Math.max(d,1)>.3){bd=d;tn=n}}}
 if(tn){s.go={id:tn.id};s.trans=0;$('hint').hidden=true;return}
 const cruise=clamp(nearDist(s.pos)*1.3,90,1800);s.v=Math.min(cruise*1.4,s.v+amt*2.2)}
'''
rep("/* ---------- rides through doorways and gateways ---------- */",
    NEW+"\n/* ---------- rides through doorways and gateways ---------- */")

# --- scroll in chase
rep(" if(mode=='journey'&&J){journeyScroll(amt);return}\n if(CAM.tw&&!CAM.tw.soft)return;",
    " if(mode=='journey'&&J){journeyScroll(amt);return}\n if(mode=='chase'){chaseScroll(amt);return}\n if(CAM.tw&&!CAM.tw.soft)return;")

# --- pan / look leave chase alone
rep("function panBy(dx,dy){if(!G||mode=='ride')return;",
    "function panBy(dx,dy){if(!G||mode=='ride'||mode=='chase')return;")

# --- where
rep("else if(mode=='journey'&&J)t='First person · '+titleOf(items.get(J.node));",
    "else if(mode=='journey'&&J)t='First person · '+titleOf(items.get(J.node));else if(mode=='chase')t='Chase view';")

# --- hud: in first person the visor marks forks and the arriving neuron
rep("if(hoverKey)add(hoverKey,'hover');if(mode=='journey'&&J&&J.pick){const r=G.hw.get(J.pick.key);if(r){const e=rEnd(r,J.pick.dir);if(e.kind=='neuron')add('n:'+e.id,'cand')}}",
    "if(hoverKey)add(hoverKey,'hover');if(mode=='journey'&&J&&J.pick&&!G.visor){const r=G.hw.get(J.pick.key);if(r){const e=rEnd(r,J.pick.dir);if(e.kind=='neuron')add('n:'+e.id,'cand')}}const nxj=mode=='journey'&&J&&G.visor?nextNode():null;")
rep("if(mode=='journey'&&J&&!J.road&&n.id==J.node)continue;",
    "if(mode=='journey'&&J&&!J.road&&n.id==J.node)continue;if(nxj&&n.id==nxj.id)continue;")

# --- pointer: no dot cursor in chase
rep("const showC=mouse.over&&!reading.full;ch.style.display=showC?'':'none';",
    "const showC=mouse.over&&!reading.full&&mode!='chase';ch.style.display=showC?'':'none';")

# --- keys
rep(" if(mode=='ride')return;if(mode=='journey'&&J&&(k=='l'||k=='r')){if(!e.repeat)cycleRoad(k=='l'?-1:1);return}\n keys.add(k)});",
    " if(mode=='ride')return;if(mode=='journey'&&J&&(k=='l'||k=='r')){if(!e.repeat&&!J.held)J.held={k,t0:performance.now(),done:false,fork:atFork()};return}\n if(mode=='free'&&k=='f'&&!e.repeat&&chaseOK()){if(!enterChase())return}\n keys.add(k)});")
rep("addEventListener('keyup',e=>{const k=KEYMAP[e.key.toLowerCase()];if(k)keys.delete(k)});",
    "addEventListener('keyup',e=>{const k=KEYMAP[e.key.toLowerCase()];if(!k)return;keys.delete(k);\n if(mode=='journey'&&J&&J.held&&J.held.k==k){const hd=J.held;J.held=null;if(!hd.done&&hd.fork)cycleRoad(k=='l'?-1:1);if(G.visor)G.visor.setHold(0)}});")
rep("if(mode=='journey'){exitJourney(true);return}wholeMind();return}",
    "if(mode=='journey'){exitJourney(true);return}if(mode=='chase'){exitChase();return}wholeMind();return}")
rep("addEventListener('blur',()=>keys.clear());",
    "addEventListener('blur',()=>{keys.clear();if(J&&J.held){J.held=null;if(G&&G.visor)G.visor.setHold(0)}});")

# --- intro text
rep("<li>Scroll into a neuron for <b>first person</b>: you glide along its roads. <b>Scroll</b> or <b>W</b> glides on, <b>S</b> backs up, and the cursor or <b>A / D</b> picks the road at a fork. <b>Scroll out</b> to leave.</li>",
    "<li>Press <b>W</b> on the map for the <b>chase view</b>: the camera drops in behind the ship and W flies it toward the reticle. <b>S</b> slows down, <b>A / D</b> slide, scroll out or <b>Esc</b> to leave.</li>\n  <li>Scroll into a neuron for <b>first person</b>, through the ship's windscreen: you glide along its roads. <b>Scroll</b> or <b>W</b> glides on, <b>S</b> backs up, and the cursor or <b>A / D</b> picks the road at a fork. Tap <b>A / D</b> elsewhere to glance sideways, hold to turn round. <b>Scroll out</b> to leave.</li>")

open(P,'w').write(s)
print('patched')
