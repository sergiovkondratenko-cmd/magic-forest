// Production geometry and animation, sampled at 100 Hz independently of WebGL.
import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Scene,Vector3} from 'three'
import {hedgehog} from './src/real/hedgehog.js'
import {den} from './src/real/den.js'
import {site} from './src/real/site.js'
import {visit,appleSpot,visitLength} from './src/real/visit.js'

const {ground}=site(),scene=new Scene(),bank=den(scene,{ground})
const actor=new Group(),camera=new PerspectiveCamera()
scene.add(actor)
actor.position.set(appleSpot.x,ground(appleSpot.x,appleSpot.z),appleSpot.z)
actor.rotation.y=appleSpot.yaw
const hog=hedgehog(actor)
scene.attach(hog.apple)
const guest=visit(actor,hog,bank,ground,()=>{})
const position=o=>o.getWorldPosition(new Vector3())
const apple=position(hog.apple),latch=bank.grip()
const soleHeight=foot=>{
 const {x,y,z}=position(foot)
 return y-Math.max(ground(x,z),bank.step(x,z))
}
const {width,height,threshold,top}=bank.doorGeometry
assert.equal(width,.4)
assert.equal(height,.48)
assert(Math.abs(top-threshold-height)<.001)
assert(Math.abs(latch.y-.205)<.001)
guest.update(0,camera)
const standing=position(hog.crown).y-actor.position.y
assert(standing>.325&&standing<.345&&standing<height)
// Compare the profile, independent of the viewer's projection. A raised
// head still has a sloping bridge, with both eyes well above the nose.
const eyes=[],ears=[]
actor.traverse(part=>{
 if(part.name==='Dark cornea')eyes.push(part)
 if(part.name==='Pinna')ears.push(part)
})
assert.equal(eyes.length,2)
assert.equal(ears.length,2)
for(const time of [0,1.5,2.32,3.8,4.08,5.2]){
 guest.update(time,camera)
 const nose=position(hog.nose)
 for(const eye of eyes){
  const centre=position(eye),drop=centre.y-nose.y
  const ahead=Math.hypot(centre.x-nose.x,centre.z-nose.z)
  assert(drop>.012&&drop<.035&&ahead>.045&&ahead<.07,'Muzzle profile at '+time)
 }
 assert(ears.every(ear=>position(ear).y>nose.y+.029))
}
guest.reset(0)
let pressed=0,pushed=0,open=0
guest.begin(0)
for(let j=0;j<=Math.round(visitLength*100);j++){
 const t=j/100,pose=guest.update(t,camera)
 const h=[...hog.hindPaws,...hog.forePaws].map(soleHeight)
 assert(Math.abs(Math.min(...h))<.001,'Foot contact at '+t)
 assert(position(hog.apple).distanceTo(apple)<1e-6)
 assert(position(hog.nose).z>.008)
 if(pose.reach===1){
  assert(position(hog.leftPaw).distanceTo(bank.grip())<.001,'Paw contact at '+t)
  assert(hog.hindPaws.every(p=>Math.abs(soleHeight(p))<.001))
  if(pose.press===1&&bank.grip().y<latch.y-.014)pressed++
  if(pose.open>0&&bank.grip().z<latch.z-.005)pushed++
 }
 if(pose.open===1&&bank.grip().z<-.3)open++
}
assert(pressed>30&&pushed>10&&open>240)
assert(!guest.running&&bank.grip().equals(latch))
// Restart from the feeding pose, then interrupt for a close-up.
assert.equal(guest.update(21,camera).stand,0)
guest.begin(21)
assert.equal(guest.update(21,camera).stand,0)
assert.equal(guest.update(29,camera).open,1)
guest.reset(29)
assert.equal(guest.update(29,camera).stand,1)
assert(!guest.running&&bank.grip().equals(latch))
console.log('Door, latch, apple, paw contact, repeat, portrait and 1,221 frames checked')
