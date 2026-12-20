// The two messengers are posed on a shared hazel branch as on plate 19.
// Small woodland birds use the elbows of actual trees as landing points.
import {nestKit} from './nests.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const tau=Math.PI*2
const {sin,cos}=Math
function parts(material,high,cache=[]){
  let k=0
  const shapes=[]
  function paint(g,tone){
    const c=new T.Color(tone),n=g.attributes.position.count
    const rgb=new Float32Array(n*3)
    for(let i=0;i<n;i++)c.toArray(rgb,i*3)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    shapes.push(g)
    return g
  }
  function egg(tone,x,y,z,rx,ry,rz,tilt=0,turn=0,bank=0){
    if(cache[k])return
    const big=Math.max(rx,ry,rz)>.23
    const g=new T.SphereGeometry(1,big?18:10,big?12:7)
    g.scale(rx,ry,rz).rotateZ(tilt).rotateY(turn).rotateX(bank)
    paint(g.translate(x,y,z),tone)
  }
  function rod(tone,a,b,r,s){
    if(cache[k])return
    const start=V(...a),end=V(...b)
    const unit=end.clone().sub(start).normalize()
    const q=new T.Quaternion().setFromUnitVectors(V(0,1),unit)
    const p=start.clone().lerp(end,.5)
    const g=new T.CylinderGeometry(s,r,start.distanceTo(end),high?9:5)
    paint(g.applyQuaternion(q).translate(...p),tone)
  }
  function finish(parent,x=0,y=0,z=0){
    const geometry=cache[k]??=mergeGeometries(shapes)
    k++
    for(const g of shapes)g.dispose()
    shapes.length=0
    const model=new T.Mesh(geometry,material)
    model.position.set(x,y,z)
    model.userData.passable=true
    parent.add(model)
    return model
  }
  return {egg,rod,finish}
}

// Species palettes describe cap, mantle, breast, flight feathers, wing
// bars and bill. Length is measured in atlas units from bill to tail.
const plumage={
  crow:      ['Ворона',2.23,0x20242b,0x777879,0x858179,0x273441,0x1b2028,0x25232a],
  magpie:    ['Сорока',2.36,0x192329,0x142b37,0xe8e6dc,0x124766,0xf2eee0,0x23232a],
  chaffinch: ['Зяблик',.693,0x758091,0x965437,0xc57652,0x363630,0xf7ebd7,0x687079],
  goldfinch: ['Щегол',.616,0x241d19,0xaa815a,0xd7b892,0x292624,0xf2cf18,0xded2ba],
  thrush:    ['Певчий дрозд',.91,0x775836,0x715331,0xf0dbaf,0x654828,0x8a6c47,0x53412a],
  blackbird: ['Чёрный дрозд',1.06,0x232323,0x2e2927,0x282629,0x252327,0x393332,0xf49c15],
  robin:     ['Зарянка',.645,0x786949,0x72663d,0xe1cbaa,0x655138,0x83694d,0x383333],
  remiz:     ['Ремез',.594,0xc4c1b8,0xa45c36,0xe4ceaa,0x804025,0xf6dbba,0x2c2723]
}

// Only the two named storytellers get a slight change of scale.
export const storyBirdScale=Object.freeze({crow:1.06,magpie:1.04})
function bird(species,material,cache){
  const magpie=species==='magpie',story=magpie||species==='crow'
  const [name,length,cap,coat,belly,wing,bar,bill]=plumage[species]
  const {egg,rod,finish}=parts(material,story,cache[species]??=[])
  const group=new T.Group()
  group.name=name
  const span=magpie?1.97:species==='robin'?1.02:1.33
  const scale=(storyBirdScale[species]??1)*length/(span+(story?1:.82))
  group.scale.setScalar(scale)
  const feet=story?0x28272a:0x725038
  for(const side of [-1,1]){
    const d=.117*side
    rod(feet,[.08,.44,d],[-.098,.218,d],.038,.025)
    rod(feet,[-.1,.213,d],[0,.016,d],.026,.018)
    for(const j of [-1,0,1]){
      rod(feet,[0,.02,d],[.12,0,d+.05*j],.017,.011)
      rod(feet,[.12,0,d+.05*j],[.159,-.062,d+.068*j],.011,.003)
    }
    rod(feet,[0,.02,d],[-.124,-.044,d],.016,.007)
  }
  const legs=finish(group)
  const body=new T.Group()
  body.position.set(0,.52,0);group.add(body)
  egg(coat,-.06,.096,0,.628,.346,.334,.43)
  egg(belly,.076,.013,0,.5,.304,.319,.37)
  const bib=species==='robin'?0xd46722:story?cap:belly
  egg(bib,.276,.193,0,.309,.287,.283,.18)
  if(species==='thrush')for(let j=0;j<34;j++){
    const a=(j%7-3)*.332,t=.21+Math.floor(j/7)*.17
    egg(0x512f18,.159+.357*cos(a)*t,.29-.53*t,.294*sin(a),.022,.046,.017,-.42)
  }
  finish(body)
  // Long graduated rectrices fan for braking. The magpie's tail has a
  // much longer central pair with blue-green shafts.
  for(let j=-3;j<=3;j++){
    const r=span-.26-Math.abs(j)*(magpie?.107:.039)
    egg(j%2?wing:magpie?0x175558:coat,-r*.49,0,j*.042,r*.54,.027,.072,.056,.029*j)
  }
  const tail=finish(body,-.285,-.074,0)
  for(const s of [-1,1]){
    egg(wing,-.166,.107,s*.255,.54,.22,.116,.45)
    for(let j=0;j<9;j++){
      const x=-.285-j*.051
      egg(j%2===0?wing:cap,x,.097-j*.022,s*(.323-j*.014),
        .269,.054,.038,.65-j*.047,.019*j*s)
    }
    egg(bar,magpie?.018:-.246,.152,s*.355,magpie?.231:.074,.128,.047,.46)
    if(species==='chaffinch')egg(0xe4dfc7,-.41,.066,s*.304,.037,.112,.045,.41)
    for(let i=0;i<6;i++){
      egg(i%2?coat:wing,-.018-i*.032,.103+i*.035,s*(.338-i*.009),.145,.042,.021,.38)
    }
  }
  const folded=finish(body)
  const neck=new T.Group()
  neck.position.set(.363,.414,0)
  body.add(neck)
  egg(cap,0,.015,0,.297,.268,.275)
  egg(cap,-.068,.071,0,.242,.232,.239)
  if(story){
    for(let j=0;j<13;j++){
      const a=j*2.4
      egg(j%2?cap:0x242830,.155*cos(a),-.161,.176*sin(a),.069,.154,.065,-.21)
    }
  }else{
    egg(bib,.127,-.108,0,.185,.153,.222,.05)
    if(species==='goldfinch')egg(0xbf3422,.203,.021,0,.119,.203,.197)
  }
  for(const s of [-1,1]){
    if(species==='goldfinch'||species==='remiz')egg(0xf5e8ce,.016,-.062,.202*s,.175,.116,.06,.16)
    if(species==='chaffinch'||species==='robin')egg(bib,.113,-.075,.172*s,.165,.145,.084)
    if(species==='remiz')egg(0x1e1816,.102,.019,.197*s,.184,.067,.078,-.08,.33*s)
    egg(species==='blackbird'?0xe9a42f:0x896e4b,.127,.055,.232*s,.055,.058,.024)
    egg(0x09090b,.137,.059,.245*s,.046,.048,.027)
    egg(0xfff8e3,.153,.076,.269*s,.009,.01,.006)
  }
  const reach=story?.637:.491
  rod(bill,[.179,-.013,0],[reach*.693,0,0],.082,.047)
  rod(bill,[reach*.67,0,0],[reach,-.038,0],.05,.005)
  finish(neck)
  rod(bill,[0,-.013,0],[reach*.40-.05,-.011,0],.054,.038)
  rod(bill,[reach*.4-.05,-.011,0],[reach-.23,.027,0],.042,.003)
  egg(0x8a3531,.11,.017,0,.102,.016,.027)
  const jaw=finish(neck,.216,-.075,0)
  const wings=[]
  if(!story)for(const side of [-1,1]){
    egg(wing,0,0,side*.396,.317,.078,.51,0,-.06*side)
    for(let j=0;j<9;j++){
      egg(j%2?wing:cap,.142-.074*j,.018,side*(1.019-.053*j),.073,.029,.651,0,-.056*j*side)
    }
    egg(bar,-.052,.052,.717*side,.318,.021,.064,0,.13*side)
    wings.push(finish(body,.044,.218,.19*side))
  }
  function animate(t,talk,flap,look,dip=0){
    body.rotation.z=-.48*flap+.018*sin(4.57*t)+talk*.041-.765*dip
    neck.rotation.z=.081*cos(4.28*t)+.094*talk-.49*dip
    neck.rotation.y=.156*sin(2.04*t)+look
    jaw.rotation.z=-.53*talk
    tail.rotation.z=.21+.091*sin(t*2.78)-.13*flap+.17*dip
    legs.visible=flap<.5
    folded.visible=flap<.29
    for(let i=0;i<wings.length;i++){
      const wing=wings[i]
      wing.visible=flap>.06
      if(!wing.visible)continue
      const side=i===0?-1:1,phase=t*(length<.78?57.1:46.3)
      wing.scale.z=.18+.82*flap*(.94+.06*cos(phase))
      wing.rotation.set(-side*(.11+flap*1.07*sin(phase)),side*((flap-1)*1.24-.17*cos(phase)),.175*cos(phase),'YXZ')
    }
  }
  return {group,animate,neck,reach,scale}
}

// Short forked twigs, a caterpillar or reed down are held crosswise.
// Transfer at the bill tip avoids popping into view during flight.
function provisions(actor,kind,material,cache){
  const {rod,egg,finish}=parts(material,false,cache[kind]??=[])
  if(kind==='food'){
    for(let j=-4;j<=4;j++)egg(j===4?0x473b1e:j%2?0x89a129:0xb7bd38,0,-.01-.004*j*j,.039*j,.035,.04,.034)
  }else{
    for(let j=0;j<(kind==='down'?7:2);j++){
      const a=.034*j
      rod(kind==='down'?0xc5ac75:0x77532c,[0,-.02,0],[.19*sin(j),-.08-a,.37+a],.018,.004)
      rod(kind==='down'?0xe2c488:0x795536,[0,-.02,0],[.12*cos(j),.037-a,-.38],.018,.005)
    }
  }
  const item=finish(actor.neck,actor.reach-.026,-.052,0)
  item.visible=false
  return item
}

function young(material,cache){
  const {rod,egg,finish}=parts(material,false,cache.nestling??=[])
  const group=new T.Group()
  egg(0x766149,0,-.061,0,.061,.091,.062)
  egg(0x8c795f,0,.01,0,.061,.066,.065)
  for(let i=0;i<17;i++){
    const a=2.4*i,t=.053+.021*sin(i)
    const x=.041*cos(a),z=.044*sin(a)
    rod(i%2?0x87795f:0xb8a588,[x,.036,z],[x-.016,t,z*1.3],.011,.001)
  }
  for(const s of [-1,1]){
    egg(0x120f0c,.021,.028,.056*s,.009,.009,.008)
    egg(0xf8d594,.024,.032,.063*s,.0018,.0018,.0018)
    egg(0xac5222,.045,.026,.023*s,.022,.024,.008)
    rod(0xe6a448,[.024,.023,0],[.093,.044+.035*s,0],.028,.006)
  }
  finish(group)
  return group
}
export function buildBirds(c,perches,reeds=[]){
  const cache={},material=feathers(c.rng(582))
  const {egg,rod,finish}=parts(material,true)
  const [ax,ay]=[465.733,275.3295],h=c.base(ax,ay)
  const root=new T.Group()
  root.position.set(ax,h,-ay)
  root.name='Ворона и Сорока'
  c.group.add(root)
  function stick(points){
    for(let i=1;i<points.length;i++){
      const [x,y,z,r]=points[i-1],[u,v,w,s]=points[i]
      rod(i%2?'#57402c':'#483424',[x,y,z],[u,v,w],r,s)
    }
  }
  // A side shoot grows from the same stool as a registered sapling.
  stick([[0,-.2,0,.235],[.276,3.48,0,.205],[.42,6.7,.01,.178],
    [2.34,7.68,0,.168],[3.35,7.68,0,.146],[4.31,7.96,.03,.132],
    [5.22,7.68,0,.13],[6.25,7.68,0,.102],[7.07,7.46,.1,.066],[7.83,7.63,.21,.023]])
  for(let j=0;j<3;j++){
    const s=j===1?1:-1,x=j===1?6.25:.42,y=j===1?7.68:6.7
    const z=j===2?-2.4:.26
    stick([[x,y,0,.098],[x+.54*s,y+.18,z*.56,.076],[x+1.2*s,y+.26,z,.017]])
    for(let k=0;k<9;k++){
      egg(k%2?'#517323':'#76982e',x+s*(.47+.11*k),y+.24+.16*sin(k*2.4),z*(.38+k*.077),.33,.079,.129,.62*sin(k*2.4),k*2.4)
    }
  }
  finish(root)
  const crow=bird('crow',material,cache),magpie=bird('magpie',material,cache)
  root.add(crow.group,magpie.group)
  crow.group.position.set(2.86,7.833,0)
  magpie.group.position.set(5.72,7.795,0)
  crow.group.rotation.y=-.084
  magpie.group.rotation.y=-Math.PI+.092
  const birdView=[ax+4.29,ay-4.56,ax+4.29,ay,.17,h+7.71]
  const routes=[],nests=[]
  const rng=c.rng(3667),makeNest=nestKit(c.rng(6147))
  const up=V(0,1,0)
  function colony(kind,species,anchor,yaw,source,first){
    const actor=bird(species,material,cache)
    const nest=makeNest(kind)
    nest.position.copy(anchor);nest.rotation.y=yaw
    nests.push(nest)
    c.group.add(nest,actor.group)
    const local=(x,y,z)=>V(x,y,z).applyAxisAngle(up,yaw).add(anchor)
    const marsh=kind==='reed'
    const a=marsh?local(-.234,-.111,.415):local(-.278,.319,.011)
    const b=source
    const load=marsh?'down':kind==='eggs'?'twig':'food'
    const item=provisions(actor,load,material,cache)
    const chicks=[]
    if(load==='food')for(let j=0;j<3;j++){
      const chick=young(material,cache)
      chick.position.set(j===1?-.076:.073,.33,j===1?0:j===0?.089:-.085)
      nest.add(chick);chicks.push(chick)
    }
    // Two different arcs over the understory. Slow down as the feet
    // approach a perch, then pivot and lower the head to take or unload.
    const gap=a.distanceTo(b),height=Math.max(a.y,b.y)
    const across=V(a.z-b.z,0,b.x-a.x).normalize()
    const path=sign=>new T.CatmullRomCurve3([a,
      local(-1.88,.93,1.3),
      a.clone().lerp(b,.24).addScaledVector(across,sign*gap*.11).setY(height+gap*.16),
      a.clone().lerp(b,.57).addScaledVector(across,sign*gap*.24).setY(height+gap*(marsh?.21:.38)),
      a.clone().lerp(b,.88).addScaledVector(across,sign*gap*.11).setY(height+gap*.12),
      b])
    const out=path(1),back=path(-1)
    out.arcLengthDivisions=back.arcLengthDivisions=56
    const travel=Math.max(1.6,(out.getLength()+back.getLength())*.5*c.unit/8.3)
    const pause=first?4.8:3.6+4.9*rng()
    const offset=first?.51:rng()*(2*travel+pause+2)
    const face=(path,at,sign)=>{const v=path.getTangent(at);return Math.atan2(-sign*v.z,sign*v.x)}
    const turn=[face(back,0,-1),yaw+(marsh?.51:0),face(out,0,1),
      face(out,1,1),Math.atan2(a.z-b.z,b.x-a.x),face(back,1,-1)]
    // Material first lies on the second perch. Anchor it under the bill
    // in the fully lowered pose, then exchange it for the carried mesh.
    const find=new T.Group(),loose=item.clone()
    find.position.copy(b);find.rotation.y=turn[4]
    find.scale.setScalar(actor.scale)
    const {rod,finish}=parts(material,false,cache.spur??=[])
    rod(0x62532f,[0,-.03,0],[.61,.018,0],.043,.021)
    rod(0x785331,[.585,.014,0],[.86,.031,.035],.023,.002)
    finish(find)
    loose.position.set(.647,.093,0)
    find.add(loose);c.group.add(find)
    const forage=2.45,cycle=pause+forage+2*travel
    routes.push({...actor,species,kind,a,b,out,back,offset,travel,pause,forage,cycle,
      item,load,find,loose,chicks,nest,turn})
    const camera=marsh?local(.236,.19,1.66):local(.063,.964,1.36)
    const target=marsh?local(-.104,.069,0):local(-.084,.347,0)
    const pitch=Math.atan2(target.y-camera.y,Math.hypot(camera.x-target.x,camera.z-target.z))
    return [camera.x,-camera.z,target.x,-target.z,pitch,camera.y]
  }

  let forestNestView,reedNestView
  // Choose separate branches even for adjacent atlas markers. The low
  // fork always exists in both the near and middle tree representations.
  const species=['chaffinch','thrush','robin','blackbird','goldfinch']
  for(const id of [24,1,3,4,7,9,10,11,12,13,14,16,17,18,20,21,22,25,27,28,30,32,33,34,36]){
    const [x,y]=c.sites[id]
    const near=perches.filter(p=>Math.hypot(p.x-x,p.z+y)<172)
    near.sort((a,b)=>(a.x-x)**2+(a.z+y)**2-(b.x-x)**2-(b.z+y)**2)
    const elbow=near.find(p=>p.y>c.base(p.x,-p.z)+6&&p.distanceTo(p.trunk)>7&&
      nests.every(n=>n.position.distanceToSquared(p)>24**2))
    if(!elbow)continue
    const b=near.find(p=>p.distanceToSquared(elbow)>51**2&&p.distanceToSquared(elbow)<97**2&&Math.abs(p.y-elbow.y)<19&&!routes.some(r=>r.b===p))
    if(!b)continue
    const inward=elbow.trunk.clone().sub(elbow).setY(0).normalize()
    const yaw=Math.atan2(inward.x,inward.z)+.416
    const anchor=elbow.clone().addScaledVector(inward,.26)
    const view=colony(routes.length%3===1?'eggs':'young',species[routes.length%species.length],
      anchor,yaw,b,!forestNestView)
    forestNestView??=view
  }

  // Find gaps in existing emergent vegetation, never inside the duck's
  // pocket or near the hidden raft. The second perch is the seed head of
  // a real, nearby cattail, using the same transform as the reed geometry.
  const tips=reeds.map(({m})=>V(.36,9.47,-.79).applyMatrix4(m))
  for(const [x,y] of [[137,676],[179,695],[230,703],[297,731],[308,760]]){
    const around=tips.filter(p=>Math.hypot(p.x-x,p.z+y)<20)
    let best=0,anchor
    for(let i=0;i<185;i++){
      const p=V(x+rng()*21-10.5,3.6+1.7*rng(),-y+rng()*21-10.5)
      if(!c.within(p.x,-p.z,'reeds')||c.base(p.x,-p.z)>-.28||
        Math.hypot(p.x-c.sites[15][0],p.z+c.sites[15][1])<14||
        Math.hypot(p.x-c.sites[14][0],p.z+c.sites[14][1])<23)continue
      let gap=5
      for(const q of around)gap=Math.min(gap,Math.hypot(q.x-p.x,q.z-p.z-.53))
      if(gap<best)continue
      best=gap;anchor=p
    }
    if(!anchor)continue
    const b=tips.find(p=>p.distanceToSquared(anchor)>33**2&&p.distanceToSquared(anchor)<55**2&&!routes.some(r=>r.b===p))
    if(!b)continue
    const view=colony('reed','remiz',anchor,reedNestView?rng()*tau:0,b,!reedNestView)
    reedNestView??=view
  }

  const d=V()
  function update(camera,t=0){
    root.visible=root.position.distanceToSquared(camera.position)<185**2
    if(root.visible){
      const phrase=(t%5.8)/5.8,part=phrase*2%1
      const talking=part<.84?Math.max(0,sin(4.6*part*tau)):0
      const speaking=phrase<.5
      const tilt=.19*sin(Math.PI*part)**2
      crow.animate(t,speaking?talking:0,0,-.086,speaking?.048*talking:.014*tilt)
      magpie.animate(t+.65,speaking?0:talking,0,.12,speaking?.018*tilt:.041*talking)
      crow.neck.rotation.x=speaking?0:-tilt
      magpie.neck.rotation.x=speaking?tilt:0
    }
    for(const route of routes){
      const {a,b,out,back,group,animate,offset,travel,pause,turn,item,nest,chicks,find,loose,cycle,forage}=route
      nest.visible=camera.position.distanceToSquared(a)<44**2
      find.visible=camera.position.distanceToSquared(b)<31**2
      group.visible=camera.position.distanceToSquared(a)<230**2||camera.position.distanceToSquared(b)<160**2
      if(!group.visible)continue
      const s=(t+offset)%cycle
      const home=s<pause,away=s>=pause+travel&&s<pause+travel+forage
      item.visible=s<.98||s>pause+travel+1.31
      loose.visible=s<=pause+travel+1.31
      if(home||away){
        group.position.copy(home?a:b)
        const u=home?s:s-pause-travel,len=home?pause:forage,k=home?0:3
        const yaw=u<.37?turning(turn[k],turn[k+1],u/.37):
          turning(turn[k+1],turn[k+2],1-(len-u)/.54)
        const dip=pulse(u,home?.98:1.31,.39)*(home?.694:1)
        group.rotation.set(0,yaw,0,'YZX')
        animate(t+offset,item.visible?.13:.24*Math.max(0,sin(14*t)),0,.3*cos((t+offset)*2)*(1-dip),dip)
      }else{
        const returning=s>pause+travel+forage
        const path=returning?back:out
        const u=(s-pause-(returning?travel+forage:0))/travel
        const v=u-.081*sin(tau*u),w=returning?1-v:v
        const air=Math.min(1,13*Math.min(u,1-u))
        path.getPointAt(w,group.position)
        path.getTangentAt(w,d)
        if(returning)d.negate()
        group.rotation.set(.33*air*sin(w*tau),Math.atan2(-d.z,d.x),Math.asin(d.y)*.72*air,'YZX')
        animate(t+offset,item.visible?.13:0,air,0)
      }
      if(nest.visible)for(let i=0;i<chicks.length;i++){
        const chick=chicks[i],lift=pulse(s,1.03+.095*(i-1),.86)
        chick.position.y=.335+.013*sin(t*6+i)+lift*.048
        chick.rotation.set(0,Math.PI+.55*sin(2*t+i*2.5),.16+.19*lift+.096*cos(7*t+i))
      }
    }
  }
  return {birdView,forestNestView,reedNestView,update,routes,nests}
}

function pulse(t,centre,width){
  return .5+.5*cos(Math.PI*Math.min(1,Math.abs(t-centre)/width))
}
function turning(a,b,v){
  const u=Math.min(1,Math.max(v,0))
  return a+Math.atan2(sin(b-a),cos(b-a))*u*u*(3-2*u)
}

function feathers(rng){
  const n=128,bytes=new Uint8Array(n*n*4)
  for(let j=0;j<n;j++){
    const barbs=.82+.18*rng()
    for(let i=0;i<n;i++){
      const k=4*(i+n*j)
      const luminance=Math.round(255*barbs*(.81+.19*rng()))
      bytes.set([luminance,luminance,luminance,255],k)
    }
  }
  const map=new T.DataTexture(bytes,n,n)
  map.generateMipmaps=true
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter
  map.needsUpdate=true
  return new T.MeshStandardMaterial({map,vertexColors:true,roughness:.86})
}
