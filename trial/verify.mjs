// Run with "npm test". No DOM or GPU needed. Exercise the production meshes,
// height sampler, collision queries, vegetation LOD and live setting changes.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Scene, PerspectiveCamera, Vector3, Raycaster, Matrix4, Box3 } from 'three'
import { makeWorld, defaults, groups } from './src/world.js'
import { createWalker } from './src/movement.js'
import { sites, names, layers, W, H, within, shore, distance } from './src/geo.js'

// Verified against atlas/local.json from forest-review-v2.zip.
const atlas = readFileSync(new URL('./src/atlas.json',import.meta.url))
assert.equal(createHash('sha256').update(atlas).digest('hex'),
  'c0d8ac897a665db00afc0a5ec0e271acdcd67cb28f49d326817c8d8b40655521')
const ids = Array.from({length:36},(_,i)=>i+1)
assert.deepEqual(Object.keys(sites).map(Number),ids)
for(const {properties:{layer,link,name},geometry} of JSON.parse(atlas).features){
  if(layer!=='site')continue
  assert.equal(names[link],name)
  if(![7,15,19,20,24].includes(+link))assert.deepEqual(sites[link],geometry.coordinates,'shifted marker '+link)
}
assert.equal(Object.values(layers).flat().length,620)
assert.equal(layers.vegetation.length,344)
assert.equal(layers.bed.length,189)
assert.equal(layers.roof.length,12)
assert.equal(layers.road.length,13)
assert.equal(layers.rock.length,2)
assert.deepEqual(sites[19],sites[20])
assert.deepEqual(sites[22],sites[23])
assert.deepEqual(sites[16],[14,593])
assert.deepEqual(sites[35],[878,90])
const [hx,hy]=sites[20], hill=layers.hill[0].properties
const [ex,ey]=layers.entry[0].geometry.coordinates
const inner=layers.cavity[0].properties
assert.equal(hx,ex)
assert.equal(hy-hill.radius,ey)
assert(hill.radius>108*1.5 && hill.height>152 && hill.height/hill.radius<152/108)
assert(inner.radius>hill.radius*.95 && inner.apex_z>hill.height*.95)
assert(inner.radius<hill.radius && inner.apex_z<hill.height)
assert(shore(hx,hy)>hill.radius,'hill crosses water')
for(const road of layers.road){
  assert(distance(hx,hy,road.geometry.coordinates)>hill.radius+road.properties.symbol_width/2,'road crosses hill')
}
const spur=layers.road[5],gorge=layers.gorge[0].geometry.coordinates
assert(spur.properties.symbol_width<=6)
assert.deepEqual(spur.geometry.coordinates.at(-1),sites[2])
function checkBends(path,label){
  const [x,y]=path[0],[a,b]=path.at(-1)
  let len=0
  for(let i=1;i<path.length;i++)len+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1])
  assert(len>1.02*Math.hypot(x-a,y-b),'path too straight at '+label)
}
checkBends(spur.geometry.coordinates,'hedgehog')
checkBends(gorge,'gorge')
const lake=layers.water.find(f=>+f.properties.link===3).geometry.coordinates[0]
const turn=lake.reduce((best,p,i)=>p[0]>lake[best][0]?i:best,0)
checkBends(lake.slice(0,turn+1),'north shore')
checkBends(lake.slice(turn),'south shore')
for(const line of [...layers.road,...layers.fence]){
  for(const p of lake)assert(distance(...p,line.geometry.coordinates)>line.properties.symbol_width/2,'lake crosses road or fence')
}
for(const p of gorge){
  assert(!within(...p,'rock'))
  for(const cliff of layers.rock)assert(distance(...p,cliff.geometry.coordinates[0])>layers.gorge[0].properties.symbol_width/2)
}
for(const id of [3,7,15])assert(shore(...sites[id])<0,'must be in water '+id)
assert(shore(...sites[7])>-4,'lodge too far offshore')
assert(within(...sites[15],'reeds'),'nest outside reed beds')

const settings=defaults(), scene=new Scene()
const world=makeWorld(scene,settings,false)
const { walk, systems }=world
let routeSamples=0

// Sample centerlines about every 8 cm at the default scale.
function traverse(points,label){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*2))
    for(let j=0;j<=n;j++){
      const a=x+dx*j/n,b=y+dy*j/n
      if(a<0||a>W||b<0||b>H)continue // Roads continue outside the frame.
      const height=walk(a,b)
      assert(Number.isFinite(height),label+' blocked at '+a+', '+b)
      routeSamples++
    }
  }
}
function verifyTrails(){
  layers.road.forEach((f,index)=>{
    const path=f.geometry.coordinates.slice()
    // The author placed a solid tree on one bend and the house at the end
    // of a spur. Test a walk around the tree, and stop outside the door.
    if(index===3)path.splice(2,0,[78,219],[58,229],[53,252])
    if(index===5){
      const i=path.findIndex(([,y])=>y>1033)
      const [x,y]=path[i-1],[a,b]=path[i]
      path.splice(i,path.length,[x+(a-x)*(1033-y)/(b-y),1033])
    }
    traverse(path,'road '+index)
  })
  const [x,y,a,b]=world.ctx.views[5]
  traverse([[x,y],[a,b],[871,970]],'gate')
  traverse(gorge,'gorge')
  traverse([[14,551],[14,638]],'ford')
  traverse([systems.land.api.hillSpawn.slice(0,2),[hx,hy]],'hill passage')
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,r=.88*inner.radius
    traverse([[hx,hy],[hx+r*Math.sin(a),hy+r*Math.cos(a)]],'empty hill interior')
  }
  traverse([[760,90],[878,90],[900,90]],'cave opening and interior')
  assert(walk(878,90)-walk(760,90)>15,'entrance not elevated')
  for(let x=760;x<878;x++)assert(Math.abs(walk(x,90)-walk(x+1,90))<1.5,'cliff along cave approach at '+x)
  for (const [id,[x,y,,,,altitude]] of Object.entries(world.ctx.views)){
    if(!altitude)assert(Number.isFinite(walk(x,y)),'blocked house view '+id)
  }
  for (const id of ids){
    assert(names[id])
    const [a,b,z]=world.nearest(...sites[id])
    assert.equal(z,walk(a,b),'invalid landing for '+id)
    assert(Number.isFinite(z))
  }
  for (const id of [1,2,3,7,8,9,11,15,17,23,25,26,27,29,31,32,33]){
    assert.equal(walk(...sites[id]),null,'expected obstruction at '+id)
  }
  for (const [x,y] of [[-1,50],[500,H+1],[hx,hy+inner.radius],[hx+inner.radius,hy],[1010,90]]){
    assert.equal(walk(x,y),null,'outside bounds or inside wall at '+x+', '+y)
  }
  for (const f of layers.structure){
    const id=f.properties.link
    assert(systems.bridges.group.getObjectByName('structure-'+id))
    if(['10','12','14'].includes(id)){
      const [x,y]=sites[id]
      const deck=systems.bridges.api.walk(x,y)
      assert(deck>0 && deck===walk(x,y),'missing deck '+id)
    }
  }
  assert(within(...sites[16],'water') && within(...sites[16],'ford'))
  assert.equal(systems.bridges.api.walk(...sites[16]),undefined)
  for (const f of layers.bed){
    const actual=world.ctx.base(...f.geometry.coordinates)*settings.unit
    assert(Math.abs(actual-f.properties.z_m)<.001,'ford depth not in metres')
  }
  assert(walk(...sites[16])<0 && walk(...sites[16])*settings.unit>=-.16)
  assert.equal(walk(45,593),null,'deep water beside ford')
}
function verifyGeometry(){
  // Check actual triangles in addition to analytical collision functions.
  const terrain=systems.land.group.children.filter(o=>o.isMesh&&!o.material.transparent)
  assert(terrain.length>0)
  const ray=(x,y,z,a,b,h=z)=>{
    const origin=new Vector3(x,z,-y),end=new Vector3(a,h,-b)
    return new Raycaster(origin,end.clone().sub(origin).normalize(),.001,origin.distanceTo(end))
      .intersectObjects(terrain).length
  }
  const eyes=walk(hx,hy)+1.10/settings.unit
  const base=world.ctx.base(hx,hy),height=hill.height*settings.relief
  assert.equal(ray(hx,hy,eyes,hx,hy,base+height+10),0,'roof blocks daylight')
  const crack=systems.land.api.crack
  const split=crack.filter(p=>p.z>.2*height&&p.z<.85*height)
  assert(split.length>3)
  const xs=split.map(p=>p.x)
  assert(Math.max(...xs)-Math.min(...xs)>2,'fissure too straight')
  for(const {x,z,left,right} of split){
    assert(left<x && x<right && right-left<crack[0].right-crack[0].left,'narrow entry')
    assert.equal(ray(x,hy,base+z,x,ey-5),0,'closed fissure at height '+z)
  }
  assert.equal(ray(ex,ey-16,eyes,hx,hy),0,'obstacle at head height in hill entry')
  assert.equal(ray(850,90,walk(850,90)+1.10/settings.unit,900,90),0,'obstacle at head height in cave entry')
  assert(ray(hx,hy,eyes,hx+hill.radius+5,hy)>=2,'missing inner and outer walls')
  assert(ray(hx,hy,eyes,hx,hy+hill.radius+5)>=2,'missing uphill wall')
  const radius=hill.radius/2
  for(const dx of [-radius,radius]){
    assert(Math.abs(world.ctx.surface(hx+dx,hy)-base-height*.5)<.001)
  }
  for(const f of layers.vegetation){
    if(f.properties.link!=='20')continue
    assert(Math.abs(world.ctx.surface(...f.geometry.coordinates)-base-f.properties.z*settings.relief)<.001)
  }
  for(const mesh of Object.values(systems).flatMap(s=>s.group.children)){
    assert(mesh.geometry.attributes.position.array.every(Number.isFinite),'invalid vertices '+mesh.name)
    if(mesh.isInstancedMesh)assert(mesh.instanceMatrix.array.every(Number.isFinite),'invalid transforms '+mesh.name)
  }
  const cam=new PerspectiveCamera(60,1.5,.1,3500)
  cam.position.set(ex,45,-ey+40)
  cam.lookAt(hx,60,-hy)
  systems.plants.api.update(cam)
  assert(systems.plants.group.children.some(m=>m.count>0 && m.visible),'empty forest')
}
function verifyBanks(){
  assert(lake.every(([x,y])=>Math.abs(world.ctx.base(x,y))<.001),'uneven water line')
  assert(world.ctx.base(...sites[4])>10 && world.ctx.base(675,1210)>10,'missing elevated village or northern ridge')
  // Read actual LOD instance matrices in a view covering the whole reed bed.
  const cam=new PerspectiveCamera(90,2,.1,600)
  cam.position.set(210,140,-730)
  cam.lookAt(210,0,-730)
  systems.plants.api.update(cam)
  const [nx,ny]=sites[15],m=new Matrix4()
  let total=0,left=0,right=0
  for(const mesh of systems.plants.group.children){
    if(!mesh.name.startsWith('reeds '))continue
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      const x=m.elements[12],y=-m.elements[14],z=m.elements[13]
      assert(shore(x,y)<0 && z<0 && Math.abs(z-world.ctx.base(x,y))<.001,'reeds must root on the lake bed')
      if(Math.hypot(x-nx,y-ny)<12)x<nx?left++:right++
      total++
    }
  }
  assert(total>80 && left>0 && right>0,'nest needs reeds on both sides')
  // Follow the centre of the lodge tunnel from underwater to its dry chamber.
  // The check includes the pond bed and the actual rendered sticks and shell.
  const [x,y]=sites[7],s=world.ctx.scale(7)
  const diver=createWalker(world),p=diver.state
  diver.dive()
  assert(p.flight && p.selected===7 && p.z<0 && p.z>world.ctx.base(p.x,p.y),'invalid submerged camera')
  diver.step(.1,0,0,-1,false)
  assert(p.z<0 && p.z>world.ctx.base(p.x,p.y),'camera clips pond bed')
  diver.mode(false)
  assert(!p.flight && Number.isFinite(walk(p.x,p.y)),'no safe landing after dive')
  const path=[[21,-3.35],[14,-2.9],[8,-.4],[4,1.3],[0,3.2]].map(([r,h])=>
    new Vector3(x+r*s*Math.sin(.2994),h*(h<0?Math.min(1.18,s):s),-y+r*s*Math.cos(.2994)))
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i]
    const ray=new Raycaster(a,b.clone().sub(a).normalize(),.001,a.distanceTo(b))
    assert.equal(ray.intersectObjects(systems.homes.group.children).length,0,'blocked lodge tunnel section '+i)
    for(let k=0;k<=12;k++){
      const p=a.clone().lerp(b,k/12)
      assert(world.ctx.base(p.x,-p.z)<p.y,'lodge passage below ground')
    }
  }
}
function verifyTree(){
  // Compare the squirrel tree crown above its roots to the tallest generated
  // ordinary tree, independent of the altitude at which each tree grows.
  const cam=new PerspectiveCamera(90,1,.1,3500)
  cam.position.set(W/2,1200,-H/2)
  cam.lookAt(W/2,0,-H/2)
  systems.plants.api.update(cam)
  const m=new Matrix4()
  let tallest=0
  for(const mesh of systems.plants.group.children){
    if(!/^(fir|oak|lime|apple|pear) /.test(mesh.name))continue
    mesh.geometry.computeBoundingBox()
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      tallest=Math.max(tallest,mesh.geometry.boundingBox.max.y*m.elements[5])
    }
  }
  const [x,y]=sites[23],bounds=new Box3()
  let height=0
  for(const mesh of systems.homes.group.children){
    if(!mesh.isInstancedMesh)continue
    mesh.geometry.computeBoundingBox()
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      if(Math.hypot(m.elements[12]-x,m.elements[14]+y)>70)continue
      bounds.copy(mesh.geometry.boundingBox).applyMatrix4(m)
      height=Math.max(height,bounds.max.y-world.ctx.base(x,y))
    }
  }
  const factor=height/(tallest*world.ctx.scale(23))
  assert(factor>=2.99 && factor<3.25,'height ratio '+factor)
}
function check(name){
  const start=routeSamples
  verifyTrails()
  verifyGeometry()
  verifyBanks()
  verifyTree()
  console.log(name+' passed ('+(routeSamples-start)+' walking samples)')
}
check('Atlas 02 / default')
const before=scene.children.length
const intact=systems.land.group
const occupancy=systems.plants.shadows.length
settings.density=.5
world.rebuild('plants')
assert.equal(systems.land.group,intact,'density change replaced terrain')
assert(systems.plants.shadows.length<occupancy)
const bridges=systems.bridges.group
settings.sizes[23]=1.2
world.rebuild('homes')
assert.equal(systems.bridges.group,bridges,'house scale change replaced bridges')
assert.equal(systems.land.group,intact)
for(const [unit,relief,density,scale] of [[.12,.65,1.5,1.25],[.23,1.5,.4,.75]]){
  Object.assign(settings,{unit,relief,density,sizes:Object.fromEntries(Object.values(groups).flat().map(i=>[i,scale]))})
  world.rebuild()
  assert.equal(scene.children.length,before,'old scene groups leaked')
  check('Scale '+[unit,relief,density,scale].join('/'))
}
console.log('Passed 36 locations, 189 depth samples, hollow hill, elevated cave, road and barrier collisions, LOD and settings')
console.log('Verified giant tree height, lake relief, winding trails, flooded reeds, nest, submerged camera and lodge passage')

// Walk using the very same substeps and height computation as the controller.
Object.assign(settings,defaults())
world.rebuild()
const player=createWalker(world),p=player.state
for(const id of ids){
 player.visit(id)
 assert.equal(p.selected,id)
 assert([p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite),'bad view '+id)
 if(!p.flight)assert(Math.abs((p.z-world.walk(p.x,p.y))*settings.unit-1.1)<1e-6)
}
for(const [id,n,axis,goal] of [[16,77,'y',641],[20,196,'y',hy],[35,47,'x',904]]){
 player.visit(id)
 for(let i=0;i<n;i++)player.step(.1,1,0,0,false)
 assert(p[axis]>goal,'cannot walk to '+id)
 assert.equal(p.z,world.walk(p.x,p.y)+player.eye())
}
for(const id of [10,12]){
 player.visit(id)
 for(let i=0;i<155;i++)player.step(.1,1,0,0,false)
 assert(p.y>sites[id][1]+30,'bridge path obstructed '+id)
}
player.top(390/844,79)
assert(p.flight&&p.pitch===-Math.PI/2)
player.mode(false)
assert(Number.isFinite(world.walk(p.x,p.y)))
player.mode(true)
assert(p.flight)
console.log('All 36 inspection views, eye height, ford, hill, cave, bridges and landing verified')

for(const id of [2,7,20,30,35]){
 player.visit(id)
 const initial={...p}
 assert(player.angleLabel())
 player.otherView()
 assert.equal(p.selected,id)
 assert(p.other && Number.isFinite(p.z))
 if(id===7)assert(p.z<0)
 if(id===2)assert(!p.flight && Number.isFinite(world.walk(p.x,p.y)))
 player.otherView()
 assert.deepEqual(p,initial)
}
console.log('All five secondary viewpoints and return paths passed')
