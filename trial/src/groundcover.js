// A small moving window of plants in surveyed coordinates. Tile seeds are
// absolute, so walking back to a patch restores each stem and fallen leaf.
import * as T from 'three'
import {leafMaterial,sedge,fern,bramble,sorrel,litter,twig,stone} from './real/understory.js'

// Local footprint of the moving hedgehog, its apple and the stone step.
// Return the gap beyond that rectangle in atlas units.
export function doorstepGap(c,x,y){
  const [east,north]=c.sites[2],scale=c.scale(2)/c.metresPerUnit
  return Math.max(Math.abs(x-east-.19*scale)-.46*scale,Math.abs(north-y-.41*scale)-.45*scale)
}

export function groundcover(c,compact){
  const clock={value:0},leaves=leafMaterial(clock)
  const gravel=new T.MeshLambertMaterial({vertexColors:true})
  const metric=1/c.unit
  const seed=n=>{
    const next=c.rng(n)
    return (a=0,b=1)=>a+next()*(b-a)
  }
  const r=seed(58172)
  const species=[]
  function plant(name,geometry,limits,caps,mat=leaves){
    const meshes=limits.map((_,level)=>{
      const mesh=new T.InstancedMesh(geometry(r,level),mat,caps[level])
      mesh.name=name
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.setColorAt(0,new T.Color())
      mesh.instanceColor.setUsage(T.DynamicDrawUsage)
      mesh.count=0;mesh.visible=false;mesh.frustumCulled=false
      mesh.userData.foliage=true
      mesh.receiveShadow=true
      c.group.add(mesh)
      return mesh
    })
    const def={meshes,limits:limits.map(d=>(d*(compact?.74:1))**2)}
    species.push(def)
    return def
  }
  const grass=plant('Осока',sedge,[10,22,42],[440,1800,4200])
  const fronds=plant('Щитовник',fern,[10,32],[30,150])
  const shoots=plant('Ежевика',bramble,[9,31],[19,120])
  const herbs=plant('Кислица',(r,i)=>sorrel(r,i,true),[7,19],[60,300])
  const mulch=plant('Дубовый опад',litter,[8,21],[125,600])
  const wood=plant('Веточки',twig,[16],[120])
  const stones=plant('Галька',stone,[14],[95],gravel)
  const {axis_x:hx,axis_y:hy,radius}=c.layers.hill[0].properties
  const shaft=c.layers.skylight[0].properties.radius
  const side=8,reach=compact?32:43
  const transform=new T.Object3D(),slope=new T.Quaternion(),normal=new T.Vector3(),up=new T.Vector3(0,1,0)
  // Cull by the bounds of each feature before doing detailed road/rock
  // tests. Vegetation recedes along verges and gives way to grit on paths.
  const features=[]
  for(const kind of ['road','gorge','structure','rock','sand','village']){
    for(const f of c.layers[kind]){
      const road=kind==='road'||kind==='gorge'
      const path=road?f.geometry.coordinates:f.geometry.coordinates[0]
      const xs=path.map(p=>p[0]),ys=path.map(p=>p[1])
      const edge=road?f.properties.symbol_width*.5+1:0
      features.push({path,kind,road,edge,x0:Math.min(...xs)-edge,x1:Math.max(...xs)+edge,
        y0:Math.min(...ys)-edge,y1:Math.max(...ys)+edge})
    }
  }
  const ground=(x,y)=>c.bedAt?.(x,y)??c.base(x,y)
  function tile(i,j){
    const data=[],left=i*side,bottom=j*side
    const rand=seed(853797+Math.imul(750013,i)+Math.imul(207703,j))
    const local=features.filter(f=>left+side>=f.x0&&left<f.x1&&bottom+side>=f.y0&&bottom<f.y1)
    const n=Math.round((compact?98:128)*Math.min(1.15,.5+.5*c.density))
    let high=-Infinity,low=Infinity
    for(let k=0;k<n;k++){
      const x=left+rand()*side,y=bottom+rand()*side
      if(x<c.X0||x>c.W||y<c.Y0||y>c.H)continue
      const d=Math.hypot(x-hx,y-hy),hill=d<radius
      if(hill&&(d<shaft+2||Math.abs(x-hx)<11&&y<hy))continue
      let verge=1,blocked=false
      for(const f of local){
        if(f.road)verge=Math.min(verge,Math.max(0,(c.distance(x,y,f.path)-f.edge+2)*.5))
        else if(c.inside(x,y,f.path)){
          if(f.kind==='sand')verge=0
          else blocked=true
        }
      }
      if(blocked)continue
      const surface=hill?c.surface:ground
      const h=surface(x,y)
      if(h<.09)continue
      const patch=.54+.18*Math.sin(.37*x+.25*y)+.15*Math.cos(.53*y-.21*x)+.13*Math.sin(1.3*y+.84*x)
      if(rand()>.31+patch)continue
      const sparse=hill&&d<radius*.56||Math.hypot(x-c.sites[13][0],y-c.sites[13][1])<18
      const f=rand()
      let type=grass
      if(verge===0){
        if(f>.056)continue
        type=f<.044?stones:wood
      }else if(f<.14)type=mulch
      else if(f<.17)type=wood
      else if(f<.19)type=stones
      else if(f<.24)type=herbs
      else if(!sparse&&verge>.6&&f<.295&&c.clear(x,y,1.2))type=f<.275?fronds:shoots
      const dry=type===wood||type===mulch||type===stones
      const k0=dry?rand(.36,1.22):rand(.56,1.46)*(.67+.59*patch)*(.19+.81*verge)*(sparse?.38:1)
      const gap=doorstepGap(c,x,y)
      const trim=T.MathUtils.smoothstep(gap,.19,dry?.95:2.2)
      transform.position.set(x,h,-y)
      transform.scale.setScalar(k0*metric*trim)
      transform.rotation.set(0,rand(0,Math.PI*2),0)
      if(dry||hill){
        normal.set(h-surface(x+.12,y),.12,surface(x,y+.12)-h).normalize()
        transform.quaternion.premultiply(slope.setFromUnitVectors(up,normal))
      }
      transform.updateMatrix()
      const light=rand(.64,1.18)
      if(trim===0)continue
      high=Math.max(high,h);low=Math.min(low,h)
      data.push({type,m:transform.matrix.clone(),tint:light,radius:(type===fronds||type===shoots?3:1.3)*k0*metric*.24})
    }
    if(!data.length)return {data}
    const bounds=new T.Sphere(new T.Vector3(left+side*.5,(high+low)*.5,-bottom-side*.5),Math.hypot(side*.71,(high-low)*.5)+5)
    return {data,bounds}
  }
  const eye=new T.Vector3(0,1e5,0),q=new T.Quaternion(),frustum=new T.Frustum(),pv=new T.Matrix4()
  const sphere=new T.Sphere(),tint=new T.Color()
  let cache=new Map(),aspect,fov
  function update(camera,time){
    clock.value=time
    const p=camera.position
    if(eye.distanceToSquared(p)<.07&&q.angleTo(camera.quaternion)<.018&&camera.aspect===aspect&&camera.fov===fov)return
    eye.copy(p);q.copy(camera.quaternion)
    aspect=camera.aspect;fov=camera.fov
    for(const {meshes} of species)for(const mesh of meshes){mesh.visible=false;mesh.count=0}
    if(camera.isOrthographicCamera||p.y<0||p.y>reach+c.surface(p.x,-p.z)+14)return
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const next=new Map()
    for(let i=Math.floor((p.x-reach)/side);i<=Math.floor((p.x+reach)/side);i++){
      for(let j=Math.floor((-p.z-reach)/side);j<=Math.floor((-p.z+reach)/side);j++){
        if((p.x-(i+.5)*side)**2+(p.z+(j+.5)*side)**2>(reach+side*.71)**2)continue
        const key=i+1024*j
        const cell=cache.get(key)??tile(i,j)
        next.set(key,cell)
        if(!cell.bounds||!frustum.intersectsSphere(cell.bounds))continue
        for(const {type,m,tint:light,radius} of cell.data){
          sphere.center.setFromMatrixPosition(m)
          const d=eye.distanceToSquared(sphere.center)
          let level=0
          while(level<type.limits.length&&d>type.limits[level])level++
          const mesh=type.meshes[level]
          if(!mesh||mesh.count>=mesh.instanceMatrix.count)continue
          sphere.radius=radius+.034*Math.sqrt(d)
          if(!frustum.intersectsSphere(sphere))continue
          mesh.setMatrixAt(mesh.count,m)
          mesh.setColorAt(mesh.count++,tint.setScalar(light))
        }
      }
    }
    cache=next
    for(const {meshes} of species)for(const mesh of meshes){
      if(!mesh.count)continue
      mesh.visible=true
      for(const attr of [mesh.instanceMatrix,mesh.instanceColor]){
        attr.clearUpdateRanges()
        attr.addUpdateRange(0,mesh.count*attr.itemSize)
        attr.needsUpdate=true
      }
    }
  }
  return update
}
