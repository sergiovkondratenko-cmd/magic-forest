// The two messengers are posed on a shared hazel branch as on plate 19.
// Small woodland birds use the elbows of actual trees as landing points.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const tau=Math.PI*2
const {sin,cos}=Math
function parts(material,high){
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
    const g=new T.SphereGeometry(1,high?15:8,high?10:5)
    g.scale(rx,ry,rz).rotateZ(tilt).rotateY(turn).rotateX(bank)
    paint(g.translate(x,y,z),tone)
  }
  function rod(tone,a,b,r,s){
    const start=V(...a),end=V(...b)
    const unit=end.clone().sub(start).normalize()
    const q=new T.Quaternion().setFromUnitVectors(V(0,1),unit)
    const p=start.clone().lerp(end,.5)
    const g=new T.CylinderGeometry(s,r,start.distanceTo(end),high?9:5)
    paint(g.applyQuaternion(q).translate(...p),tone)
  }
  function finish(parent,x=0,y=0,z=0){
    const geometry=mergeGeometries(shapes)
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

function bird(species,material){
  const magpie=species==='magpie',story=magpie||species==='crow'
  const {egg,rod,finish}=parts(material,story)
  const group=new T.Group()
  const ink=story?'#131c21':'#34301e'
  const coat=story?(magpie?'#112c35':'#222d34'):species==='tit'?'#6f8345':'#754732'
  const belly=story?(magpie?'#f7f5df':'#1c2328'):species==='tit'?'#f5c846':'#bd7252'
  const wing=story?(magpie?'#193f58':'#22323b'):species==='tit'?'#44618d':'#895837'
  const span=magpie?1.83:1.39
  const feet='#322e25'
  // Tarsus, toes, and rear claw wrap around the top of a cylindrical twig.
  for(const side of [-1,1]){
    const d=.123*side
    rod(feet,[.08,.44,d],[-.1,.21,d],.051,.032)
    rod(feet,[-.1,.21,d],[0,.01,d],.035,.026)
    if(story){
      for(const j of [-1,0,1]){
        rod(feet,[0,.02,d],[.12,.0,d+.05*j],.025,.018)
        rod(feet,[.12,.0,d+.05*j],[.18,-.077,d+.081*j],.02,.008)
      }
      rod(feet,[0,.02,d],[-.146,-.038,d],.025,.014)
    }
  }
  const legs=finish(group)
  const body=new T.Group()
  body.position.set(0,.52,0);group.add(body)
  egg(coat,-.06,.096,0,.61,.349,.337,.43)
  egg(belly,.076,.026,0,.481,.327,.314,.37)
  egg(ink,.279,.28,0,.31,.34,.273,.18)
  for(let i=-2;i<=2;i++){
    const r=span-Math.abs(i)*.048
    egg(i%2?ink:wing,-r*.59,-.2,i*.065,r*.45,.043,.084,.29,.04*i)
  }
  // Layered coverts over flight feathers, with white scapular patches
  // and blue-green primaries on the magpie's black back.
  for(const s of [-1,1]){
    egg(wing,-.166,.107,s*.256,.515,.213,.092,.45)
    if(story)for(let j=0;j<8;j++){
      egg(j%2===0?ink:wing,-.419-j*.029,.012-j*.02,s*(.319-j*.016),
        .292,.054,.038,.57-j*.061,.015*j*s)
    }
    if(magpie||!story)egg('#ece8d5',.017,.241,s*.291,.232,.116,.059,.37)
  }
  finish(body)
  const neck=new T.Group()
  neck.position.set(.378,.466,0)
  body.add(neck)
  egg(ink,0,0,0,.284,.278,.267)
  egg(coat,-.085,.046,0,.225,.226,.231)
  if(story){
    for(let j=0;j<9;j++){
      const a=j*2.4
      egg(j%2?coat:ink,.167*cos(a),-.168,.175*sin(a),.065,.184,.061,-.16)
    }
  }
  for(const s of [-1,1]){
    if(!story)egg('#fff3d8',.032,-.063,.215*s,.157,.112,.04,.1)
    egg('#dac484',.131,.053,.219*s,.066,.071,.032)
    egg('#08080a',.15,.055,.238*s,.058,.064,.03)
    egg('#fff9e2',.168,.072,.26*s,.017,.021,.014)
  }
  // Two tapered halves meet at a hinge just below the eye.
  rod('#47432f',[.172,-.013,0],[.424,.000,0],.089,.064)
  rod('#3d3c32',[.409,.002,0],[.613,-.052,0],.066,.008)
  finish(neck)
  rod('#25252a',[0,-.018,0],[.199,-.012,0],.063,.048)
  rod('#2b292a',[.183,-.012,0],[.377,.027,0],.053,.006)
  if(story)egg('#964743',.161,.018,0,.163,.028,.033)
  const jaw=finish(neck,.216,-.08,0)
  const wings=[]
  if(!story)for(const side of [-1,1]){
    egg(wing,0,0,side*.46,.32,.079,.57,0,-.06*side)
    for(let j=0;j<5;j++){
      egg(j===0?'#e7e1bd':wing,.079-.095*j,.018,side*(1.08-.046*j),.081,.041,.612,0,-.038*j*side)
    }
    wings.push(finish(body,.044,.22,.19*side))
  }
  function animate(t,talk,flap,look){
    body.rotation.z=-.48*flap+.022*sin(4.57*t)+talk*.041
    neck.rotation.z=.09*cos(4.28*t)+.115*talk
    neck.rotation.y=.195*sin(2.04*t)+look
    jaw.rotation.z=-.63*talk
    legs.visible=flap<.4
    for(let i=0;i<wings.length;i++){
      const wing=wings[i]
      wing.visible=flap>.025
      if(!wing.visible)continue
      const side=i===0?-1:1
      wing.scale.z=.2+.8*flap
      wing.rotation.set(side*(.19+flap*.84*sin(t*37.1)),side*(flap-1)*1.23,0,'YXZ')
    }
  }
  return {group,animate}
}

export function buildBirds(c,perches){
  const material=new T.MeshLambertMaterial({vertexColors:true})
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
  const crow=bird('crow',material),magpie=bird('magpie',material)
  root.add(crow.group,magpie.group)
  crow.group.position.set(2.86,7.833,0)
  magpie.group.position.set(5.72,7.795,0)
  crow.group.rotation.y=-.084
  magpie.group.rotation.y=-Math.PI+.092
  crow.group.scale.setScalar(1.17)
  magpie.group.scale.setScalar(1.04)
  const birdView=[ax+4.29,ay-4.56,ax+4.29,ay,.17,h+7.71]
  const routes=[]
  const rng=c.rng(3667)
  // The camera can find singing birds even by the shore. Each has a
  // different, bounded route between two real branch forks.
  for(const id of [1,3,4,7,9,10,11,12,13,14,16,17,18,20,21,22,24,25,27,28,30,32,33,34,36]){
    const [x,y]=c.sites[id]
    const points=perches.filter(p=>Math.hypot(p.x-x,p.z+y)<145)
    if(points.length<2)continue
    points.sort((a,b)=>(a.x-x)**2+(a.z+y)**2-(b.x-x)**2-(b.z+y)**2)
    const a=points[0]
    const b=points.find(p=>p.distanceTo(a)>56&&p.distanceTo(a)<125&&Math.abs(p.y-a.y)<25)
    if(!b)continue
    const gap=a.distanceTo(b),height=Math.max(a.y,b.y)
    const across=V(a.z-b.z,0,b.x-a.x).normalize()
    const path=sign=>new T.CatmullRomCurve3([a,
      a.clone().lerp(b,.22).addScaledVector(across,sign*11).setY(height+19),
      a.clone().lerp(b,.54).addScaledVector(across,sign*26).setY(height+45+rng()*22),
      a.clone().lerp(b,.84).addScaledVector(across,sign*12).setY(height+14),
      b])
    const actor=bird(id%2?'tit':'chaffinch',material)
    c.group.add(actor.group)
    actor.group.scale.setScalar(.439)
    const travel=(gap+96)/35
    routes.push({...actor,a,b,out:path(1),back:path(-1),offset:rng()*16,travel,pause:1.81+rng()*4})
  }
  const d=V()
  function update(camera,t){
    root.visible=root.position.distanceToSquared(camera.position)<185**2
    if(root.visible){
      const phrase=(t%5.8)/5.8
      const part=phrase*2%1
      const talking=part<.84?Math.max(0,sin(4.6*part*tau)):0
      crow.animate(t,phrase<.5?talking:0,0,-.086)
      magpie.animate(t+.65,phrase<.5?0:talking,0,.12)
    }
    for(const route of routes){
      const {a,b,out,back,group,animate,offset,travel,pause}=route
      group.visible=camera.position.distanceToSquared(a)<380**2
      if(!group.visible)continue
      const cycle=travel+pause,s=(t+offset)%(2*cycle),flip=s>=cycle
      const progress=Math.min(1,(s%cycle)/travel)
      const path=flip?back:out,t0=flip?1-progress:progress
      const air=Math.min(1,8*Math.min(progress,1-progress))
      path.getPoint(t0,group.position)
      path.getTangent(t0,d)
      if(flip)d.negate()
      const parked=1-air
      const turning=progress===1?Math.min(1,((s%cycle)-travel)/pause):0
      group.rotation.set(.33*air*sin(t0*tau),Math.atan2(-d.z,d.x)+Math.PI*turning,Math.asin(d.y)*.55*air,'YZX')
      animate(t+offset,parked*Math.max(0,sin(17*t))*.47,air,.37*parked*cos(t+offset))
    }
  }
  return {birdView,update,routes}
}
