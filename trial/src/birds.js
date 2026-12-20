// The two messengers are posed on a shared hazel branch as on plate 19.
// Small woodland birds use the elbows of actual trees as landing points.
import {plumageMaterial,perchedBird,nestling} from './plumage.js'
import {nestKit,hazel} from './nests.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const tau=Math.PI*2
const {sin,cos}=Math
function parts(material,cache){
  let k=0
  const shapes=[]
  function paint(g,tone){
    const c=new T.Color(tone),n=g.attributes.position.count
    const rgb=new Float32Array(n*3)
    for(let i=0;i<n;i++)c.toArray(rgb,i*3)
    g.setAttribute('color',new T.BufferAttribute(rgb,3))
    g.attributes.uv.array.fill(0)
    shapes.push(g)
    return g
  }
  function egg(tone,x,y,z,rx,ry,rz,tilt=0,turn=0,bank=0){
    if(cache[k])return
    const g=new T.SphereGeometry(1,10,7)
    g.scale(rx,ry,rz).rotateZ(tilt).rotateY(turn).rotateX(bank)
    paint(g.translate(x,y,z),tone)
  }
  function rod(tone,a,b,r,s){
    if(cache[k])return
    const start=V(...a),end=V(...b)
    const unit=end.clone().sub(start).normalize()
    const q=new T.Quaternion().setFromUnitVectors(V(0,1),unit)
    const p=start.clone().lerp(end,.5)
    const g=new T.CylinderGeometry(s,r,start.distanceTo(end),6)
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
// Short forked twigs, a caterpillar or reed down are held crosswise.
// Transfer at the bill tip avoids popping into view during flight.
function provisions(actor,kind,material,cache){
  const {rod,egg,finish}=parts(material,cache[kind]??=[])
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

export function buildBirds(c,perches,reeds=[]){
  const cache={},material=plumageMaterial(c.rng(582))
  const glass=new T.MeshStandardMaterial({vertexColors:true,roughness:.21})
  function bird(species){
    const span=species==='magpie'?1.97:species==='robin'?1.02:1.33
    const scale=(storyBirdScale[species]??1)*plumage[species][1]/(span+(storyBirdScale[species]?1:.82))
    return perchedBird(species,plumage[species],scale,span,material,cache[species]??=[],glass,c.rng(291+species.length))
  }
  const [ax,ay]=[465.733,275.3295],h=c.base(ax,ay)
  const root=new T.Group()
  root.position.set(ax,h,-ay)
  root.name='Ворона и Сорока'
  c.group.add(root)
  hazel(root,c.rng(986))
  const crow=bird('crow'),magpie=bird('magpie')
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
    const actor=bird(species)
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
      const chick=nestling(material,cache.nestling??=[],c.rng(6445))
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
    const {rod,finish}=parts(material,cache.spur??=[])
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
