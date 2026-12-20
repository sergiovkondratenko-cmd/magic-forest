// Production geometry and animation, sampled at 100 Hz independently of WebGL.
import assert from 'node:assert/strict'
import {Group,Matrix4,PerspectiveCamera,Scene,Vector3} from 'three'
import {hedgehog} from './src/real/hedgehog.js'
import {den} from './src/real/den.js'
import {site} from './src/real/site.js'
import {visit,appleSpot,visitLength,profileView} from './src/real/visit.js'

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

// Check the projected silhouette from the same camera used by #profile.
// The reference is about 2:3 tall/wide with the quills reaching past the nose.
guest.reset(30,true)
const [x,y,z,a,b,c,fov]=profileView
camera.position.set(x,y,z)
camera.lookAt(a,b,c)
camera.fov=fov;camera.aspect=1.5;camera.near=.012
camera.updateProjectionMatrix()
camera.updateMatrixWorld()
const spines=[]
actor.traverse(part=>{if(part.name==='Banded keratin spines')spines.push(part)})
assert.equal(spines.length,2)
const p=new Vector3()
for(const time of [30,31,32,33,34,35]){
 const pose=guest.update(time,camera)
 assert(guest.watching&&!pose.stand&&!pose.eat&&pose.forage>.75)
 const paws=[...hog.hindPaws,...hog.forePaws]
 assert(paws.every(foot=>Math.abs(soleHeight(foot))<.001))
 actor.updateMatrixWorld()
 let left=1,right=-1,apex=-1
 for(const mesh of spines){
  const attr=mesh.geometry.attributes.position
  for(let i=8;i<attr.count;i+=9){
   p.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld)
   assert(p.y>ground(p.x,p.z))
   p.project(camera)
   left=Math.min(left,p.x);right=Math.max(right,p.x);apex=Math.max(apex,p.y)
  }
 }
 const nose=position(hog.nose).project(camera)
 const eye=eyes.map(part=>position(part).project(camera)).sort((a,b)=>a.x-b.x)[0]
 const bottom=Math.min(...paws.map(foot=>position(foot).project(camera).y))
 const ratio=(apex-bottom)/((right-left)*camera.aspect)
 assert(left>-.9&&right<.9&&apex<.9&&bottom>-.9,'Entire animal in frame')
 assert(ratio>.60&&ratio<.73,'Domed back in profile')
 assert(right>nose.x+.04,'Overhanging forehead spines')
 assert(eye.y>nose.y+.14&&eye.x<nose.x&&nose.x-eye.x<.21*(right-left),'Compact muzzle')
}
const sniff=position(hog.nose)
guest.begin(35)
guest.update(35,camera)
assert(!guest.watching&&guest.running)
assert(position(hog.nose).distanceTo(sniff)<1e-6,'No jump from the sniffing pose')
guest.update(40.1,camera)
assert(position(hog.leftPaw).distanceTo(bank.grip())<.001)
assert.equal(guest.update(48,camera).stand,1)
assert(!guest.watching&&!guest.running&&bank.grip().equals(latch))

// Local millimetres. The old shared ear mask left 1 mm stubs on the
// shoulders when upright. Each shaft has two four-vertex rings and a tip.
const back=spines.find(mesh=>mesh.parent.parent.getObjectByName('Undercoat'))
const cap=spines.find(mesh=>mesh!==back)
assert(back&&cap)
const root=new Vector3()
let bridge=0
for(const mesh of spines){
 const attr=mesh.geometry.attributes.position
 for(let i=0;i<attr.count;i+=9){
  root.fromBufferAttribute(attr,i).lerp(p.fromBufferAttribute(attr,i+2),.5)
  const length=p.fromBufferAttribute(attr,i+8).distanceTo(root)
  assert(length>(mesh===back?8:3),'Truncated quill')
  if(mesh===back&&Math.abs(root.x)<22&&root.y>68&&root.z>74)bridge++
 }
 // Allow for hysteresis when the camera approaches from farther away.
 const level=mesh.parent.levels[1]
 assert(level.distance*(1-level.hysteresis)>1.6,'Density switch inside the door shot')
}
assert(bridge>60,'Uncovered shoulder strip under the nape')
const toEar=new Matrix4()
function checkCoat(t){
 const pose=guest.update(t,camera)
 actor.updateMatrixWorld()
 for(const mesh of spines){
  const attr=mesh.geometry.attributes.position
  for(const ear of ears){
   // Check the inside of each moving pinna, including the bent shafts.
   toEar.copy(ear.matrixWorld).invert().multiply(mesh.matrixWorld)
   for(let i=0;i<attr.count;i++){
    p.fromBufferAttribute(attr,i).applyMatrix4(toEar)
    if(p.z< -4||p.z>6||p.y<3)continue
    const r2=(p.x/11.7)**2+((p.y-8)/15.8)**2
    assert(r2>.64||p.z< -4+6*r2,'Quill inside ear at '+t)
   }
  }
  if(mesh===cap&&pose.eat===1)for(let i=8;i<attr.count;i+=9){
   p.fromBufferAttribute(attr,i).applyMatrix4(mesh.matrixWorld)
   assert(p.y>actor.position.y+.02,'Nape protrudes beneath the belly at '+t)
  }
 }
}
guest.reset(0)
for(let i=0;i<=60;i++)checkCoat(i/4)
guest.reset(16,true)
checkCoat(16)
guest.begin(16)
for(let i=0;i<=61;i++)checkCoat(16+i/5)
console.log('Nape, ears, profile, portrait, door, latch, apple, paw contact, repeat and 1,221 frames checked')
