// Run with "npm test". No DOM or GPU needed. Exercise the production meshes,
// height sampler, collision queries, vegetation LOD and live setting changes.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { Scene, PerspectiveCamera, Vector3, Raycaster, Matrix4, Box3, Color } from 'three'
import { makeWorld, defaults, groups } from './src/world.js'
import {site as realSite} from './src/real/site.js'
import {sill,ringAt} from './src/squirrel-tree.js'
import {sunlight} from './src/daylight.js'
import { createWalker } from './src/movement.js'
import { sites, names, layers, W, H, X0, Y0, within, shore, distance } from './src/geo.js'

// In the study the door is the origin and the path follows the atlas.
const patch=realSite()
assert.equal(patch.ground(-.53,1.15),0)
for(const [x,y] of layers.road[5].geometry.coordinates)
 assert(patch.path((x-sites[2][0])*.24,(sites[2][1]-y)*.24)<-.36)
for(let z=-41;z<46;z++)for(let x=-42;x<42;x++)assert(Number.isFinite(patch.ground(x,z)))
// Local clock, opposite hemispheres, the same instant at different longitudes.
assert(sunlight(new Date(2026,5,21,12)).alt>45)
assert(sunlight(new Date(2026,5,21,0)).alt< -45)
for(const [latitude,longitude,sign] of [[50,30,1],[0,-150,-1],[89,120,1],[-89,120,-1]]){
 const sun=sunlight(new Date('2026-06-21T10:00:00Z'),{latitude,longitude})
 assert(Number.isFinite(sun.az)&&sign*sun.alt>20)
}
// Verified against atlas/local.json from forest-review-v2.zip.
const atlas = readFileSync(new URL('./src/atlas.json',import.meta.url))
assert.equal(createHash('sha256').update(atlas).digest('hex'),
  'c0d8ac897a665db00afc0a5ec0e271acdcd67cb28f49d326817c8d8b40655521')
const ids = Array.from({length:36},(_,i)=>i+1)
assert.deepEqual(Object.keys(sites).map(Number),ids)
for(const {properties:{layer,link,name},geometry} of JSON.parse(atlas).features){
  if(layer!=='site')continue
  assert.equal(names[link],link==='8'?'Бобровья дамба':name)
  if(![7,8,14,15,19,20,24,25,26].includes(+link))assert.deepEqual(sites[link],geometry.coordinates,'shifted marker '+link)
}
assert.equal(Object.values(layers).flat().length,788)
assert.equal(layers.vegetation.length,511)
assert.equal(layers.bed.length,189)
assert.equal(layers.roof.length,12)
assert.equal(layers.road.length,14)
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
assert(inner.radius===180 && inner.apex_z===198)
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
  return len
}
checkBends(spur.geometry.coordinates,'hedgehog')
assert(checkBends(gorge,'gorge')>2*329,'gorge should be substantially longer than in 3D-02')
assert(distance(...sites[30],gorge)<.01,'gorge marker misses path')
const branch=layers.road[13],highway=layers.road[9],gate=layers.fence[0].geometry.coordinates
assert(branch.properties.symbol_width<highway.properties.symbol_width)
assert(distance(...branch.geometry.coordinates[0],highway.geometry.coordinates)<.01,'detached village road')
assert(distance((gate[0][0]+gate.at(-1)[0])/2,(gate[0][1]+gate.at(-1)[1])/2,branch.geometry.coordinates)<.1,
  'village road misses open gates')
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
for(const id of [3,7,8,14,15])assert(shore(...sites[id])<0,'must be in water '+id)
assert(shore(...sites[7])>-4,'lodge too far offshore')
for(const id of [14,15]){
  assert(within(...sites[id],'reeds'),'outside reed beds '+id)
  assert(shore(...sites[id])<-18,'too close to the shore '+id)
}

const settings=defaults(), scene=new Scene()
const soundings=[['Long Lake',408.91,1109.47,20.2505675],['Blue Lake',306,642,5.6],
  ['Pond',1423,902,5.6],['Stream',872,832,5.6]]
// Compare actual surface areas in square metres with the second build,
// accounting for both the new plan geometry and the change of world scale.
function area(f,unit=settings.unit){
  const ring=f.geometry.coordinates[0]
  return Math.abs(ring.slice(1).reduce((s,[x,y],i)=>s+y*ring[i][0]-x*ring[i][1],0))*.5*unit**2
}
assert.equal(settings.unit,.24)
const oldPlanArea={3:12074,9:97067,11:22361,17:103095,29:73209,31:152877}
for(const f of [...layers.water,...layers.rock]){
  const id=f.properties.link
  assert(area(f)>oldPlanArea[id]*.16**2*1.9,'area failed to grow at '+id)
}
assert(area(layers.clearing[0])<61999*.16**2*.8,'cutting should be more compact')
assert(area(layers.reeds[0])>2156*.16**2*4,'reed bed failed to extend')
for(const id of [24,25,26])assert(within(...sites[id],'clearing'),'outside cutting '+id)
assert(!within(...sites[27],'clearing'),'mole on the clearing')
assert(Math.hypot(sites[25][0]-hx,sites[25][1]-hy)-hill.radius>110,'stump too close to hill')
const cutting=layers.vegetation.filter(f=>+f.properties.link===24)
for(const [kind,prior] of [['old_stump',77],['young_tree',118]]){
  const group=cutting.filter(f=>f.properties.kind===kind)
  assert(group.length>prior*1.4,'too few '+kind)
  assert(group.every(f=>within(...f.geometry.coordinates,'clearing')),'displaced '+kind)
}
// Check the two formerly clipped water bodies in the playable frame.
// Width is the longest north-south chord, not a bounding-box diagonal.
assert(X0<0 && Y0<0 && W>1536 && H>1224)
for(const [id,oldLength,oldWidth] of [[17,147.5,61],[9,89.8,66.65]]){
  const ring=layers.water.find(f=>+f.properties.link===id).geometry.coordinates[0]
  const xs=ring.map(p=>p[0])
  const from=Math.max(X0,Math.min(...xs)),to=Math.min(W,Math.max(...xs))
  assert((to-from)*settings.unit>oldLength,'water not extended '+id)
  let width=0
  for(let x=from;x<to;x++){
    const ys=[]
    for(let j=1;j<ring.length;j++){
      const [a,b]=ring[j-1],[u,v]=ring[j]
      if((a>x)!==(u>x))ys.push(b+(x-a)*(v-b)/(u-a))
    }
    ys.sort((a,b)=>a-b)
    for(let j=1;j<ys.length;j+=2)width=Math.max(width,ys[j]-ys[j-1])
  }
  assert(width*settings.unit>oldWidth,'water not widened '+id)
}
const course=layers.water.find(f=>+f.properties.link===11).properties.centerline
assert(checkBends(course,'stream')*settings.unit>160 && course.every(p=>shore(...p)<0))
let sandSamples=0
for(let x=110;x<620;x+=2)for(let y=460;y<790;y+=2){
  if(within(x,y,'sand') && shore(x,y)>=0)sandSamples++
}
assert(sandSamples*(2*settings.unit)**2>1000,'dry beach failed to widen from 953 m²')
const world=makeWorld(scene,settings,false)
const { walk, systems }=world
let routeSamples=0

// Sample centerlines every 12 cm or less at the default scale.
function traverse(points,label){
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y
    const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)*2))
    for(let j=0;j<=n;j++){
      const a=x+dx*j/n,b=y+dy*j/n
      if(a<X0||a>W||b<Y0||b>H)continue // Roads continue outside the frame.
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
    // Above the bridge approaches both verges must be level across each
    // bypass bend. Only the separate spur climbs towards the village.
    if([4,6,7,8,9,10].includes(index)){
      for(let j=1;j<path.length;j++){
        const [x,y]=path[j-1],dx=path[j][0]-x,dy=path[j][1]-y,len=Math.hypot(dx,dy)
        if(!len)continue
        const edge=f.properties.symbol_width/(2*len)
        for(let k=0;k<=12;k++)for(const side of [-1,0,1]){
          const a=x+dx*k/12-side*dy*edge,b=y+dy*k/12+side*dx*edge
          if(b>=865)assert(Math.abs(world.ctx.base(a,b)-2.5)<1e-6,'sloped bypass at '+[a,b])
        }
      }
    }
  })
  const [x,y,a,b]=world.ctx.views[5]
  traverse([[x,y],[a,b],[871,970]],'gate')
  traverse(gorge,'gorge')
  traverse([[14,551],[14,638]],'ford')
  traverse([systems.land.api.hillSpawn.slice(0,2),[hx,hy]],'hill passage')
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,r=.88*inner.radius
    traverse([[hx,hy],[hx+r*Math.sin(a),hy+r*Math.cos(a)]],'between young trees in the hill')
  }
  const {climb,caveSpawn,access}=systems.land.api
  assert(Math.hypot(caveSpawn[0]-sites[36][0],caveSpawn[1]-sites[36][1])>500,'ascent too near the barrier')
  assert.equal(access.length,2)
  for(const [i,path] of access.entries()){
    assert.deepEqual(path[0],gorge.at(-1))
    const [x,y]=sites[32+i]
    assert(Math.hypot(x-path.at(-1)[0],y-path.at(-1)[1])<45,'path misses dwelling '+(32+i))
  }
  for(const path of access)traverse(path,'gorge exit to house')
  traverse([caveSpawn.slice(0,2),...climb,sites[35],[900,90]],'climb, cave entrance and interior')
  assert(checkBends(climb,'climb')>300,'cave approach too direct')
  const [x0,y0]=climb[0],[cx,cy]=sites[35]
  assert(walk(cx,cy)-walk(x0,y0)>120*settings.relief,'entrance too low')
  assert(Array.from({length:99},(_,i)=>(i+1)/100)
    .some(t=>walk(x0+t*(cx-x0),y0+t*(cy-y0))===null),'direct shortcut to the cave')
  for(const f of layers.rock){
    const heights=f.properties.peaks.map(([x,y])=>world.ctx.surface(x,y))
    assert(Math.max(...heights)>hill.height*settings.relief*3,'cliff summit too low')
  }
  for (const [id,[x,y,,,,altitude]] of Object.entries(world.ctx.views)){
    if(!altitude)assert(Number.isFinite(walk(x,y)),'blocked house view '+id)
  }
  for (const id of ids){
    assert(names[id])
    const [a,b,z]=world.nearest(...sites[id])
    assert.equal(z,walk(a,b),'invalid landing for '+id)
    assert(Number.isFinite(z))
  }
  assert(walk(...sites[7])>0,'lodge chamber must be dry and accessible')
  for (const id of [1,2,8,15,23,25,26,27,29,31,32,33]){
    assert.equal(walk(...sites[id]),null,'expected obstruction at '+id)
  }
  for (const [x,y] of [[X0-1,50],[500,H+1],[hx,hy+inner.radius],[hx+inner.radius,hy],[1010,90]]){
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
  assert(walk(45,593)*settings.unit<-1.1,'deep water beside ford')
  for(const id of [3,9,11,17]){
    const z=walk(...sites[id])
    assert(z<0 && z===world.ctx.base(...sites[id]),'inaccessible water bed '+id)
  }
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
  const climb=systems.land.api.climb,eye=1.10/settings.unit
  for(let i=1;i<climb.length;i++){
    const [x,y,z]=climb[i-1],[a,b,h]=climb[i]
    assert.equal(ray(x,y,z+eye,a,b,h+eye),0,'blocked climb segment '+i)
  }
  assert.equal(ray(...sites[35],walk(...sites[35])+eye,900,90),0,'obstacle at head height in cave entry')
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
    if(!mesh.isMesh)continue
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
  assert(world.ctx.base(...sites[4])>45 && world.ctx.base(675,1210)>10,'missing elevated village or northern ridge')
  for(const [name,x,y,depth] of soundings){
    const actual=-world.ctx.base(x,y)*settings.unit
    assert(Math.abs(actual-depth)<.02,name+' depth '+actual+' m')
  }
  // Read actual LOD instance matrices in a view covering the whole reed bed.
  const cam=new PerspectiveCamera(90,2,.1,600)
  cam.position.set(210,140,-730)
  cam.lookAt(210,0,-730)
  systems.plants.api.update(cam)
  const m=new Matrix4(),cover={14:new Set(),15:new Set()}
  const raftSectors=new Uint16Array(36)
  let total=0,offshore=0
  for(const mesh of systems.plants.group.children){
    if(!mesh.name.startsWith('reeds '))continue
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      const x=m.elements[12],y=-m.elements[14],z=m.elements[13]
      assert(shore(x,y)<0 && z<0 && Math.abs(z-world.ctx.base(x,y))<.001,'reeds must root on the lake bed')
      if(shore(x,y)<-20)offshore++
      for(const id of [14,15]){
        const [sx,sy]=sites[id]
        if(id===14&&Math.hypot(x-sx,y-sy)<26){
          const angle=Math.atan2(y-sy,x-sx)+Math.PI
          raftSectors[Math.floor(angle*18/Math.PI)%36]++
        }
        if(Math.hypot(x-sx,y-sy)<(id===14?26:16))cover[id].add((x<sx?1:0)+(y<sy?2:0))
      }
      total++
    }
  }
  assert(raftSectors.every(n=>n>2),'gap in the 360-degree reed screen around the raft')
  assert(total>550 && offshore>120,'reed cover too sparse or shallow')
  for(const id of [14,15])assert.equal(cover[id].size,4,'reeds must surround '+id)
  const [a,b,c,d]=layers.structure.find(f=>f.properties.link==='8').geometry.coordinates[0]
  const from=a.map((v,k)=>(v+b[k])/2),to=c.map((v,k)=>(v+d[k])/2)
  assert(shore(...from)>0 && shore(...to)>0,'dam does not reach both banks')
  const dam=systems.bridges.group.getObjectByName('structure-8')
  for(let i=1;i<100;i++){
    const [x,y]=from.map((v,k)=>v+(to[k]-v)*i/100)
    assert(!world.ctx.clear(x,y),'gap in dam collision cross-section at '+i)
    if(i%10===0&&shore(x,y)<-2){
      for(const level of [0,.5,.85]){
        const z=world.ctx.base(x,y)*level
        const ray=new Raycaster(new Vector3(x-25,z,-y),new Vector3(1,0,0),0,50)
        assert(ray.intersectObject(dam).length,'gap in dam at '+[x,y,z])
      }
    }
  }
  // Follow the centre of the lodge tunnel from underwater to its dry chamber.
  // The check includes the pond bed and the actual rendered sticks and shell.
  const {lodge}=world.ctx.views
  const diver=createWalker(world),p=diver.state
  diver.dive()
  assert(p.flight && p.selected===7 && p.z<0 && p.z>world.ctx.base(p.x,p.y),'invalid submerged camera')
  diver.step(.1,0,0,-1,false)
  assert(p.z<0 && p.z>world.ctx.base(p.x,p.y),'camera clips pond bed')
  diver.mode(false)
  assert(!p.flight && Number.isFinite(walk(p.x,p.y)),'no safe landing after dive')
  diver.dive()
  assert(diver.mode(false) && p.swim)
  // The submerged entrance leads through a wet ramp to a dry chamber.
  p.pitch=0
  for(let i=0;i<150 && p.swim;i++)diver.step(.1,1,0,0,false)
  for(let i=0;i<40&&!(lodge.walk(p.x,p.y)>0);i++)diver.step(.1,1,0,0,false)
  assert(!p.swim && lodge.walk(p.x,p.y)>0 && p.z<lodge.ceiling(p.x,p.y),'lodge ramp inaccessible')
  assert(world.blocked(p,{...p,z:p.z+40},.08/settings.unit),'missing solid lodge roof')
  const path=lodge.route.map(([x,y,z])=>new Vector3(x,z,-y))
  assert(path.length>9 && path[0].y<0 && path.at(-1).y>0,'missing submerged entrance or nesting ledge')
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
  const [x,y]=sites[23],bounds=new Box3(),color=new Color()
  let height=0,threshold=0,stumpRadius=0
  for(const mesh of systems.homes.group.children){
    if(!mesh.isInstancedMesh)continue
    mesh.geometry.computeBoundingBox()
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      const [u,v,z]=[m.elements[12],-m.elements[14],m.elements[13]]
      if(Math.hypot(u-sites[25][0],v-sites[25][1])<.1 && mesh.geometry.type==='CylinderGeometry'){
        mesh.getColorAt(i,color)
        if(color.getHex()===0x77442a)stumpRadius=Math.max(stumpRadius,m.elements[0])
      }
      if(Math.hypot(u-x,v-y)>70)continue
      if(mesh.geometry.type==='BoxGeometry'){
        mesh.getColorAt(i,color)
        if(color.getHex()===0x95745a)threshold=z-world.ctx.base(x,y)
      }
      bounds.copy(mesh.geometry.boundingBox).applyMatrix4(m)
      height=Math.max(height,bounds.max.y-world.ctx.base(x,y))
    }
  }
  const factor=height/(tallest*world.ctx.scale(23))
  assert(factor>=2.99 && factor<3.25,'height ratio '+factor)
  assert(threshold/world.ctx.scale(23)>46,'squirrel doorway too low')
  assert(stumpRadius/world.ctx.scale(25)>5.8,'stump radius too small')
}
function verifyPlants(){
  const {botany,summitPines,outerTrees,lowerTrees}=systems.plants.api
  assert(outerTrees>500 && lowerTrees>30,'missing outer forest or southern woodland')
  assert(summitPines>180 && botany.capSaffron>5000,'pine or milkcap density too low')
  assert(botany.sapling+botany.coppice>190 && botany.snag>0 && botany.stump>90)
  const around=(x,y,r)=>systems.plants.shadows.filter(([u,v,,,tree])=>tree&&Math.hypot(u-x,v-y)<r).length
  assert(around(...sites[27],22)>=4,'mole should be among trees')
  assert(around(ex,ey,16)>=3,'unconcealed hill entry')
  assert(!botany.capRed && botany.capBolete+botany.capChanterelle>=220)
  assert(botany.capSaffron>1700 && botany.needles>=botany.capSaffron)
  const cam=new PerspectiveCamera(90,1,.01,1000),m=new Matrix4()
  // A steep slope hides the upper belt from a camera over the lower one.
  // Inspect both heights in each quadrant, counting caps near the target
  // rather than those visible at the edge of the camera frustum.
  const patches=[sites[13]]
  for(const dx of [-1,1])for(const dy of [-1,1]){
    for(const offset of [21,65])patches.push([hx+dx*offset,hy+dy*offset])
  }
  for(const point of patches){
    const [x,y]=point,upper=point!==sites[13]
    cam.position.set(x,world.ctx.surface(x,y)+19,-y)
    cam.lookAt(x,0,-y)
    systems.plants.api.update(cam)
    let caps=0
    for(const mesh of systems.plants.group.children){
      if(!mesh.name.startsWith('cap'))continue
      mesh.geometry.computeBoundingBox()
      const {min,max}=mesh.geometry.boundingBox
      for(let i=0;i<mesh.count;i++){
        mesh.getMatrixAt(i,m)
        const [u,v,z]=[m.elements[12],-m.elements[14],m.elements[13]]
        assert.equal(mesh.name.startsWith('capSaffron'),upper,'wrong mushroom species')
        const width=(max.x-min.x)*Math.hypot(m.elements[0],m.elements[2])*settings.unit
        assert(width>.025&&width<.24,'unrealistic cap size '+width+' m')
        assert(Math.abs(z-world.ctx.surface(u,v))<.01,'mushroom off the ground')
        if(upper){
          const r=Math.hypot(hx-u,hy-v)
          assert(r>layers.skylight[0].properties.radius && r<hill.radius*.57)
        }
        if(Math.hypot(x-u,y-v)<14)caps++
      }
    }
    assert(caps>20,'mushroom patch missing at '+[x,y]+', found '+caps)
  }
  // Inspect actual flower positions in every 8-unit interior cell.
  const [mx,my]=sites[21]
  cam.position.set(mx,130,-my)
  cam.lookAt(mx,0,-my)
  systems.plants.api.update(cam)
  const flowers=['blue','poppy','sun','cream']
  assert(flowers.every(name=>botany[name]>400))
  const cells=new Set()
  let count=0
  for(const mesh of systems.plants.group.children){
    if(!flowers.includes(mesh.name.split(' ')[0]))continue
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,m)
      const x=m.elements[12],y=-m.elements[14]
      cells.add(Math.floor(x/8)+256*Math.floor(y/8));count++
    }
  }
  assert(count>=4400,'sparse meadow')
  const outline=layers.meadow[0].geometry.coordinates[0]
  for(let x=4;x<W;x+=8)for(let y=4;y<H;y+=8){
    if(Math.hypot(x-mx,y-my)>120)continue
    if(within(x,y,'meadow') && distance(x,y,outline)>6)
      assert(cells.has(Math.floor(x/8)+256*Math.floor(y/8)),'empty meadow cell at '+[x,y])
  }
}
function check(name){
  const start=routeSamples
  verifyTrails()
  verifyGeometry()
  verifyBanks()
  verifyTree()
  verifyPlants()
  verifyMotion()
  verifyThreshold()
  verifyInteriors()
  verifySeventhWalk()
  console.log(name+' passed ('+(routeSamples-start)+' walking samples)')
}
check('3D 09 / default')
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
for(const [unit,relief,density,scale] of [[.16,.65,1.5,1.25],[.32,1.5,.4,.75]]){
  Object.assign(settings,{unit,relief,density,sizes:Object.fromEntries(Object.values(groups).flat().map(i=>[i,scale]))})
  world.rebuild()
  assert.equal(scene.children.length,before,'old scene groups leaked')
  check('Scale '+[unit,relief,density,scale].join('/'))
}
// The live territory slider changes units without reloading the world.
// Re-check the submerged dam profile after doubling depth in model units.
const houses=systems.homes.group
settings.unit=.16
world.rebuild('unit')
assert.equal(scene.children.length,before)
assert.notEqual(systems.homes.group,houses,'lodge headroom must adapt to territory change')
verifyBanks()
console.log('Passed 36 locations, 189 depth samples, hollow hill, elevated cave, road and barrier collisions, LOD and settings')
console.log('Verified giant tree height, lake relief, winding trails, flooded reeds, nest, submerged camera and lodge passage')

console.log('All 36 views, alternate angles, flight direction, walking, swimming and climbing verified')
console.log('Verified 25 halls, all 40 tunnels, rabbit home, dry lodge, level bypass, cliff routes and flight collisions')

// Use the actual controller for every drive, including the transitions across
// the lake shore and under water without a separate vertical input.
function verifyThreshold(){
  const guest=world.ctx.views.visitor,player=createWalker(world),p=player.state
  const camera=new PerspectiveCamera(45,1,.055,8000)
  const centre=systems.homes.group.getObjectByName('Землянка Ежа / порог')
  assert.equal(centre.position.x,sites[2][0])
  assert.equal(-centre.position.z,sites[2][1])
  const preview=()=>camera.position.set(p.x,p.z,-p.y)
  player.visit(2)
  assert.equal(player.detailLabel(),'К Ежу')
  player.detail();preview();guest.update(camera,0)
  assert(guest.play.watching&&guest.play.pose.stand===0)
  assert.equal(player.detailLabel(),'Открыть дверь')
  player.detail();preview()
  let presses=0
  for(let j=1;j<=250;j++){
    guest.update(camera,j/20)
    const {reach,press}=guest.play.pose
    if(reach===1&&press===1){
      assert(guest.contactError()<.001,'grip missed by '+guest.contactError()+' metres')
      presses++
    }
    if(j===162)assert.equal(guest.play.pose.open,1)
  }
  assert(presses>5&&!guest.play.running)
  assert.equal(guest.play.pose.open,0)
  camera.position.set(750,150,-820)
  guest.update(camera,13)
  assert(!centre.getObjectByName('Ёж').visible)
}

function verifyMotion(){
  const player=createWalker(world),p=player.state
  const unit=settings.unit
  for(const id of ids){
    player.visit(id)
    assert.equal(p.selected,id)
    assert([p.x,p.y,p.z,p.yaw,p.pitch].every(Number.isFinite),'bad view '+id)
    if(!p.flight&&!p.swim)assert(Math.abs((p.z-world.walk(p.x,p.y))*unit-1.1)<1e-6)
  }
  for(const id of [2,3,5,6,7,8,14,19,20,22,24,30,35]){
    player.visit(id)
    const initial={...p}
    assert(player.angleLabel())
    player.otherView()
    assert.equal(p.selected,id)
    assert(p.other && Number.isFinite(p.z))
    if(id===3)assert(!p.flight&&p.swim)
    if(id===7)assert(p.z<0)
    if([2,22,35].includes(id))assert(!p.flight && Number.isFinite(world.walk(p.x,p.y)))
    player.otherView()
    assert.deepEqual(p,initial)
  }
  for(const [id,goal] of [[16,641],[20,hy],[10,sites[10][1]+30],[12,sites[12][1]+30]]){
    player.visit(id)
    for(let i=0;i<450&&p.y<=goal;i++){
      player.step(.1,1,0,0,false)
      assert(!p.swim,'walking route requires swimming at '+id)
    }
    assert(p.y>goal,'cannot walk to '+id)
    assert.equal(p.z,world.walk(p.x,p.y)+player.eye())
  }
  // No teleport to the cave. Turn at the ledges and walk through the portal.
  player.visit(35)
  assert(!p.flight && p.z<player.eye()+10,'portal should not be the default viewpoint')
  for(const [x,y] of [...systems.land.api.climb,[900,90]]){
    const dx=x-p.x,dy=y-p.y,seconds=Math.hypot(dx,dy)*unit/1.85
    p.yaw=Math.atan2(dx,dy)
    const n=Math.ceil(seconds/.09)
    for(let i=0;i<n;i++)player.step(seconds/n,1,0,0,false)
    assert(Math.hypot(x-p.x,y-p.y)<.01,'climb blocked at '+[x,y])
  }
  player.top(390/844,79)
  assert(p.flight&&p.pitch===-Math.PI/2)
  assert(!player.mode(false)&&p.flight,'landing through hill shell')
  player.mode(true)
  assert(p.flight)

  Object.assign(p,{x:306,y:630,z:13,yaw:.73,pitch:-.94})
  const expected=new Vector3(Math.sin(p.yaw)*Math.cos(p.pitch),Math.cos(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch))
  player.step(.08,1,0,0,false)
  const direction=new Vector3(p.x-306,p.y-630,p.z-13).normalize()
  assert(direction.distanceTo(expected)<1e-6,'flight does not follow camera')
  for(let i=0;i<14;i++)player.step(.08,1,0,0,false)
  assert(p.z<0 && p.z>world.ctx.base(p.x,p.y),'flight failed to dive or went under bed')
  p.pitch=1.05
  for(let i=0;i<20;i++)player.step(.08,1,0,0,false)
  assert(p.z>0,'unable to fly back out of water')

  // In all four water bodies descend vertically, switch modes underwater,
  // and try to keep descending. Both camera modes must stop above the bed.
  for(const [name,x,y,depth] of soundings){
    Object.assign(p,{x,y,z:8,yaw:0,pitch:-Math.PI/2})
    for(let i=0;i<100;i++)player.step(.1,1,0,0,false)
    assert(p.flight && p.z*unit < -depth+.5 && p.z>world.ctx.base(x,y),name+' flight depth')
    player.mode(false)
    for(let i=0;i<5;i++)player.step(.1,1,0,0,false)
    assert(p.swim && !p.flight && Math.abs(p.z*unit+depth-1.10)<.02,name+' submerged landing')
    const z=p.z
    player.mode(true)
    assert(p.flight && p.z===z,name+' switching to flight should not force resurfacing')
  }
  Object.assign(p,{x:300,y:503,z:8,yaw:0,pitch:0})
  player.mode(false)
  assert(!p.swim && p.z>0)
  for(let i=0;i<200&&p.y<580;i++)player.step(.10,1,0,0,false)
  assert(p.swim&&!p.flight && Math.abs(p.z*unit-.18)<.001,'swimming must start at the surface')
  p.pitch=-1.18
  for(let i=0;i<50;i++){
    player.step(.10,1,0,0,false)
    assert(p.z>world.walk(p.x,p.y),'swimmer under the lake bed')
  }
  assert(p.z*unit<-3&&!p.flight,'swimmer cannot dive')
  p.pitch=1.18
  for(let i=0;i<50;i++)player.step(.10,1,0,0,false)
  assert(p.swim&&p.z>0,'swimmer cannot resurface')
  p.pitch=0;p.yaw=Math.PI
  for(let i=0;i<300&&p.y>505;i++)player.step(.10,1,0,0,false)
  assert(p.y<=505&&!p.swim&&!p.flight,'unable to walk out of water')
  assert.equal(p.z,world.walk(p.x,p.y)+player.eye())
}

function follow(player,points,label){
  const p=player.state
  for(const [x,y] of points){
    const dx=x-p.x,dy=y-p.y,seconds=Math.hypot(dx,dy)*settings.unit/1.85
    const steps=Math.ceil(seconds/.09)
    p.yaw=Math.atan2(dx,dy)
    for(let i=0;i<steps;i++)player.step(seconds/steps,1,0,0,false)
    assert(Math.hypot(p.x-x,p.y-y)<.01,label+' blocked at '+[x,y])
  }
}

function verifyInteriors(){
  const player=createWalker(world),p=player.state
  const {caves,views:{rabbit}}=world.ctx
  for(const id of [25,26]){
    player.visit(id)
    player.shelter()
    assert(p.rabbit && !p.swim && rabbit.contains(p.x,p.y,p.z))
    assert(p.z<world.ctx.base(...sites[25]),'rabbit room above ground')
    assert(rabbit.kits>=4,'missing rabbits')
    follow(player,rabbit.route,'rabbit room')
    player.shelter()
    assert(!p.rabbit && !p.under && Number.isFinite(walk(p.x,p.y)))
  }
  for(const path of systems.land.api.access){
    const [x,y]=path[0]
    Object.assign(p,{x,y,z:walk(x,y)+player.eye(),flight:false,swim:false})
    follow(player,path,'gorge to dwelling')
  }
  player.visit(35)
  player.otherView()
  follow(player,[[900,90],...caves.routes[0]],'portal entrance')
  assert(p.under && !p.swim)
  follow(player,[...caves.routes[0].slice().reverse(),[890,90]],'portal exit')
  assert(!p.under)
  // Every hall must be reachable from the upper portal along actual walkable,
  // collision-free tunnels, independently of the menu's fast travel.
  const key=([x,y])=>x+','+y
  const reached=new Set([key(caves.entry)])
  const paths=caves.routes.map(path=>[key(path[0]),key(path.at(-1))])
  for(let i=0;i<paths.length;i++){
    for(const [a,b] of paths)if(reached.has(a)||reached.has(b)){reached.add(a);reached.add(b)}
  }
  assert(caves.rooms.length>=25 && paths.length>=40)
  for(const {x,y,name} of caves.rooms){
    assert(reached.has(key([x,y])),'isolated hall '+name)
    assert(player.room(name) && p.under && !p.swim && caves.contains(p.x,p.y,p.z),'invalid view '+name)
  }
  for(const [i,path] of caves.routes.entries()){
    const [x,y]=path[0]
    Object.assign(p,{x,y,z:caves.walk(x,y)+player.eye(),under:true,flight:false})
    follow(player,path,'tunnel '+i)
    assert(p.under && !p.swim && caves.contains(p.x,p.y,p.z),'lost underground context')
  }
  // Approach each solid at maximum flight speed. The camera must stop
  // before the deck or trunk and be able to reverse out of contact.
  player.overview()
  const [x,y]=sites[10],deck=walk(x,y)
  Object.assign(p,{x,y,z:deck+70,pitch:-Math.PI/2})
  for(let i=0;i<20;i++)player.step(.1,1,0,0,true)
  assert(p.z>=deck-.1 && p.z<deck+3,'flight through bridge')
  player.step(.1,-1,0,0,false)
  assert(p.z>deck+3,'stuck to bridge')
  const [tx,ty]=sites[23],z=world.ctx.base(tx,ty)+9
  assert(world.blocked({x:tx-18,y:ty,z},{x:tx+18,y:ty,z},.08/settings.unit),'flight through trunk')
}

function verifySeventhWalk(){
 const player=createWalker(world),p=player.state
 const {ctx}=world,{mole,caves,views,waterlife}=ctx
 const {village,villageDoors,rabbit}=views
 const {paths}=world.systems.plants.api
 assert(paths.length>=75&&paths.length<=84)
 for(const {a,b} of paths)assert(a.distanceTo(b)>0 && a.distanceTo(b)<=18)
 const {caveView,caveSpawn}=world.systems.land.api
 player.visit(35)
 for(const [stop,other] of [[caveSpawn,false],[caveView,true],[caveSpawn,false]]){
  assert(Math.hypot(p.x-stop[0],p.y-stop[1])<.01)
  assert(p.selected===35&&p.other===other&&!p.under&&!p.flight)
  player.otherView()
 }
 assert.equal(villageDoors.length,layers.roof.filter(f=>+f.properties.link===4).length)
 assert.equal(village.residents.length,Math.ceil(1.7*villageDoors.length))
 assert.equal(village.facilities.length,9)
 const at=(x,y)=>({x,y,z:village.floor+village.wallHeight*.89})
 for(let i=1;i<gate.length;i++){
  const [x,y]=gate[i-1],u=gate[i][0]-x,v=gate[i][1]-y,k=2/Math.hypot(u,v)
  for(let j=0;j<=200;j++){
   const a=x+u*j/200,b=y+v*j/200
   assert(Math.abs(ctx.base(a,b)-village.floor)<.001,'palisade slips downhill')
   assert(world.blocked(at(a-k*v,b+k*u),at(a+k*v,b-k*u),.001),'hole in palisade')
  }
 }
 let lofts=0,rooms=0
 const inspectPlan=()=>{
  const house=ctx.cabin
  assert(house.rooms.length>1)
  if(p.cabin.site===22){
   assert.equal(house.floors,3)
   const s=ctx.scale(23),[tx,ty]=sites[23]
   for(const [i,room] of house.rooms.entries()){
    assert.equal(room.level,i+1)
    assert.equal(room.outline.length,96)
    for(const [x,y,z] of room.outline){
     const [dx,dz,r]=ringAt(sill+room.y/(ctx.unit*s))
     assert(Math.hypot((x-tx)/s-dx,(ty-y)/s-dz)<r,'hollow exceeds trunk')
    }
   }
  }
  const section=house.section
  if([4,32,33].includes(p.cabin.site)){
   const {x,y,half,z,scale,vertical,h,rise,thickness,pitch,front}=section
   const base=ctx.base(x,y)
   assert((house.view[1]-y)*front<0)
   for(const r of house.rooms)for(const [u,v] of r.outline)
    assert(Math.abs(x-u)<=half*scale&&Math.abs(y-v)<=z*scale,'room outside facade')
   if(house.floors===2)for(let k=-20;k<=20;k++){
    const u=x+k*.92*half*scale/20,v=y+scale*z*.32
    const roof=base+(h+rise-thickness*.5*Math.hypot(1,pitch)-Math.abs(u-x)*pitch/scale)*vertical
    assert(!house.contains(u,v,roof)&&house.contains(u,v,roof-.53*vertical),'mansard roof')
   }
  }
  rooms+=house.rooms.length
  if(house.floors>=2)lofts++
  for(const [i,r] of house.rooms.entries()){
   assert.equal(house.locate(p.x,p.y,p.z),i,house.name+' room '+r.label)
   assert(house.contains(p.x,p.y,p.z))
   assert(Math.abs(world.support(p.x,p.y,p)+player.eye()-p.z)<1e-4)
   player.otherView()
  }
  if(house.closeup){
   player.detail()
   assert(p.flight&&house.contains(p.x,p.y,p.z))
   assert(player.mode(false),'cannot land near animal')
   player.detail()
   assert(!p.flight&&p.focus===0)
  }
  const start={...p}
  for(const path of house.routes){
   follow(player,[...path,...path.slice().reverse()],house.name)
   assert(Math.abs(p.z-start.z)<.01)
   Object.assign(p,start)
  }
 }
 const inspect=()=>{
  inspectPlan()
  const {x,y,z}=p
  assert(p.cabin&&ctx.cabin.contains(x,y,z))
  assert.equal(z,world.support(x,y,p)+player.eye())
  assert(!p.swim)
  player.step(.1,1,0,0,false)
  assert((p.y-y)*(p.cabin?.site===4?p.cabin.door.front:1)>0,'blocked cabin entry '+ctx.cabin.name)
  player.mode(true)
  for(let i=0;i<14;i++)player.step(.1,0,0,1,true)
  assert(ctx.cabin.contains(p.x,p.y,p.z),'passed through ceiling')
  player.shelter()
  assert(!p.cabin&&Number.isFinite(world.support(p.x,p.y,p)))
 }
 for(const id of [2,22,32,33]){
  player.visit(id);player.shelter()
  assert.equal(p.cabin?.site,id);inspect()
 }
 for(const [index,door] of villageDoors.entries()){
  player.cottage(index);assert.equal(ctx.cabin.name,door.name)
  inspect();assert.equal(player.extraLabel(),'Войти · '+door.name)
 }
 for(const door of caves.doors){
  assert(Number.isFinite(caves.walk(door.x,door.y)))
  Object.assign(p,{under:true,x:door.x,y:door.y,z:door.z+player.eye()})
  player.shelter()
  assert.equal(p.cabin?.door.id,door.id,'wrong underground house')
  if(door.id===1)inspect()
  else {inspectPlan();player.shelter()}
  assert(p.under&&Math.hypot(p.x-door.x,p.y-door.y)<.01)
 }
 assert(rooms>140&&lofts>10)
 assert(caves.rooms.every(r=>r.activities?.length>=2))
 assert(new Set(caves.rooms.flatMap(r=>r.activities)).size>=8)
 assert.equal(mole.rooms.length,9)
 assert.equal(mole.routes.length,11)
 assert(ctx.hatches.heaps.length>10)
 const center=([x,y])=>mole.rooms.find(o=>Math.hypot(o.x-x,o.y-y)<.001)
 const pantry=mole.rooms.find(o=>o.type==='pantry')
 assert(mole.routes.some(r=>center(r[0])===pantry&&center(r.at(-1)).exit===33))
 for(const room of mole.rooms){
  assert(player.enterMole(room.name))
  assert(p.mole&&!p.swim&&mole.contains(p.x,p.y,p.z))
  if(room.exit){
   player.shelter()
   assert(!p.mole&&p.selected===room.exit)
   assert.equal(mole.exitAt(p.x,p.y,false),room.exit)
   player.shelter()
   assert(p.mole&&mole.exitAt(p.x,p.y,true)===room.exit)
  }
 }
 for(const [i,path] of mole.routes.entries()){
  const [x,y,z]=path[0]
  Object.assign(p,{x,y,z:z+player.eye(),flight:false})
  follow(player,path,'mole route '+i)
  assert(!p.swim&&p.mole)
 }
 player.visit(26);player.shelter()
 assert.equal(rabbit.residents,6)
 follow(player,rabbit.motherRoute,'upper rabbit room')
 player.detail()
 assert(p.rabbit&&p.focus===1&&p.z>rabbit.levels[0])
 player.detail()
 for(const level of [1,0]){
  player.otherView()
  assert(p.rabbit&&Math.abs(p.z-player.eye()-rabbit.levels[level])<.001)
 }
 for(const id of [9,11,17,25]){
  player.visit(id);player.otherView()
  assert(p.flight&&Number.isFinite(p.z)&&p.z>ctx.base(p.x,p.y))
  if(id!==25)assert(p.z<0)
 }
 player.visit(3)
 for(const stage of [1,2]){
  player.shelter()
  assert(p.fish===stage&&p.flight&&p.z*settings.unit< -16&&p.z>ctx.base(p.x,p.y))
 }
 for(const t of [0,1.32,15.6,163]){
  player.observe(t,.46)
  assert(p.z<0&&p.z>ctx.base(p.x,p.y)&&p.tracking==='pike')
 }
 player.step(.04,0,1,0,false);assert(!p.tracking)
 const birds=systems.plants.api
 assert.equal(views.lodge.animals.length,5)
 assert(birds.birdNests.length>15&&birds.birdRoutes.some(r=>r.kind==='reed'))
 assert(new Set(birds.birdRoutes.map(o=>o.species)).size>=6)
 const birdCam=new PerspectiveCamera()
 for(const r of birds.birdRoutes){
  birdCam.position.copy(r.a)
  birds.update(birdCam,r.cycle-r.offset+.51)
  assert(r.item.visible&&r.group.position.equals(r.a))
  birds.update(birdCam,r.cycle-r.offset+1.51)
  assert(!r.item.visible)
 }
 for(const kind of ['hanging','rosettes','sedges','shrubs','saplings','wallRosettes'])
  assert(systems.land.api.groveStats[kind]>0,kind)
 for(const id of [3,7,9,11,15,17,20,24]){
  player.visit(id)
  assert(player.detailLabel())
  player.detail()
  assert(Number.isFinite(p.z)&&p.z>ctx.base(p.x,p.y),'bad close view '+id)
  if([3,9,11,17].includes(id)){
   assert(p.z<0)
   player.detail();assert(p.z>0)
  }
 }
 console.log('Checked '+rooms+' rooms, '+lofts+' upper floors, '+birds.birdNests.length+' nests')
 for(const species of ['strider','divingBeetle','damselfly','crayfish' ,'snail','mussel','pondweed','roach','perch','tench','bleak','rudd'])
  assert(waterlife.counts[species]>0,'absent '+species)
 for(const species of ['pike','catfish']){
  assert.equal(waterlife.counts[species],1)
  assert(waterlife.shoals.some(o=>o.water===3&&o.list.some(f=>f.kind===species)))
 }
 assert(waterlife.chest[2]*settings.unit< -14)
 assert(systems.plants.api.birdRoutes.length>6)
 const {rootStats,fernCount}=systems.land.api
 assert(rootStats.axes>100&&rootStats.forks>200&&fernCount>100)
 player.visit(20);player.shelter()
 assert(p.camp&&Number.isFinite(walk(p.x,p.y)))
 const [a,b,u,v]=systems.land.api.campView
 follow(player,[[a,b],[u,v]],'camp')
 console.log('Checked 1,809 palisade sections, '+caves.doors.length+' underground homes, 10 village homes, wildlife, camp and 11 mole passages')
}
