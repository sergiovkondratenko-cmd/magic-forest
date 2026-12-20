import * as T from 'three'
import {hedgehog} from './real/hedgehog.js'
import {den} from './real/den.js'
import {visit,appleSpot,profileView} from './real/visit.js'
import {grassPhoto,slatePhoto} from './photos.js'

// The doorstep, apple, paws and handle share the study's metre coordinate
// system. Only its parent is transformed to the common atlas.
export function forestGuest(c,x,y,ds){
 const frame=new T.Group(),k=ds/c.metresPerUnit
 const floor=(a,b)=>c.bedAt?.(a,b)??c.base(a,b),h=floor(x,y)
 frame.position.set(x,h,-y);frame.scale.setScalar(k)
 frame.name='Землянка Ежа / порог'
 c.group.add(frame)
 const ground=(u,v)=>(floor(x+k*u,y-k*v)-h)/k
 const bank=den(frame,{ground,materials:{grass:grassPhoto,stone:slatePhoto}})
 const solid=['Срез земли','Дубовая дверь и свод','Дубовые доски','Дикий камень','Дёрн']
 const fine=[]
 frame.traverse(o=>{
  if(!o.isMesh)return
  if(!solid.includes(o.name))o.userData.passable=true
  if(o.userData.passable||o.name==='Дикий камень')fine.push(o)
 })
 const bounce=new T.PointLight(0xffdeb7,.52*k*k,2.65*k)
 bounce.position.set(.01,.58,1.19)
 frame.add(bounce)
 const actor=new T.Group()
 actor.name='Ёж'
 actor.position.set(appleSpot.x,ground(appleSpot.x,appleSpot.z),appleSpot.z)
 actor.rotation.y=appleSpot.yaw
 frame.add(actor)
 const hog=hedgehog(actor)
 frame.attach(hog.apple)
 hog.apple.position.y=ground(hog.apple.position.x,hog.apple.position.z)
 for(const root of [actor,hog.apple])root.traverse(o=>{
  o.userData.passable=true
  if(o.isLOD)for(const level of o.levels)level.distance*=k
 })
 // A soft foot contact also works below the resolution of the sun atlas.
 const rgba=new Uint8Array(32*32*4)
 for(let j=0;j<32;j++)for(let i=0;i<32;i++){
  const r=((i-15.5)**2+(j-15.5)**2)/240
  rgba[4*(j*32+i)+3]=Math.max(0,1-r)**2*169
 }
 const tex=new T.DataTexture(rgba,32,32)
 tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 const shadow=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map:tex,transparent:true,depthWrite:false}))
 shadow.userData.passable=true
 frame.add(shadow)
 const play=visit(actor,hog,{...bank,grip:()=>frame.localToWorld(bank.grip())},ground,(pos,yaw,stand)=>{
  shadow.position.copy(pos);shadow.position.y+=.002
  shadow.rotation.y=yaw;shadow.scale.set(.28,1,.44-.17*stand)
 })
 function pose(u,v,w,tx,ty,tz){
  return [x+u*k,y-w*k,x+tx*k,y-tz*k,Math.atan2(ty-v,Math.hypot(tx-u,tz-w)),h+v*k]
 }
 let t=0,previous
 function update(camera,time){
  const d=camera.position.distanceTo(frame.position)/k
  actor.visible=shadow.visible=hog.apple.visible=d<18
  for(const part of fine)part.visible=d<43
  if(previous!==undefined&&actor.visible)t+=T.MathUtils.clamp(time-previous,0,.15)
  previous=time
  if(d<43)bank.update(t)
  if(actor.visible)play.update(t,camera)
 }
 return {view:pose(.122,.32,1.326,.16,.185,.21),profile:pose(...profileView),play,update,
  contactError:()=>hog.leftPaw.getWorldPosition(new T.Vector3()).distanceTo(frame.localToWorld(bank.grip()))/k,
  action(stage){play.reset(t,stage===0);if(stage===1)play.begin(t)}}
}
