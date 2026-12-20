// Static swept-camera collision. Building an independent index keeps render
// geometry (especially the per-frame forest instance buffers) immutable.
import {Vector3,Box3,BufferGeometry,BufferAttribute,Matrix4,Line3,Ray} from 'three'
import {MeshBVH} from 'three-mesh-bvh'

function makeIndex(positions){
 if(!positions.length)return null
 const geometry=new BufferGeometry()
 geometry.setAttribute('position',new BufferAttribute(positions,3))
 return new MeshBVH(geometry,{maxLeafTris:12})
}
function solids(group){
 group.updateMatrixWorld(true)
 const parts=[]
 let n=0
 group.traverse(mesh=>{
  if(!mesh.isMesh||mesh.userData.foliage||mesh.userData.passable||
    mesh.material.transparent&&!mesh.material.depthWrite)return
  const g=mesh.userData.collisionGeometry??mesh.geometry,indices=g.index?.array,pos=g.attributes.position
  const count=mesh.isInstancedMesh?mesh.count:1
  n+=(indices?.length??pos.count)*count
  parts.push({mesh,indices,pos,count})
 })
 const array=new Float32Array(n*3),matrix=new Matrix4(),vertex=new Vector3()
 let offset=0
 for(const {mesh,indices,pos,count} of parts){
  for(let i=0;i<count;i++){
   if(mesh.isInstancedMesh){
    mesh.getMatrixAt(i,matrix)
    matrix.premultiply(mesh.matrixWorld)
   }else matrix.copy(mesh.matrixWorld)
   for(let j=0,end=indices?.length??pos.count;j<end;j++){
    vertex.fromBufferAttribute(pos,indices?indices[j]:j).applyMatrix4(matrix)
    vertex.toArray(array,offset)
    offset+=3
   }
  }
 }
 return makeIndex(array)
}
// Permanent cylinders for the woody parts, independent of visibility and LOD.
// The crowns, flexible twigs, tall grass and leaves can brush past the camera.
function trunks(rows){
 const sides=8,array=new Float32Array(rows.length*sides*12*3)
 let i=0
 const put=(x,y,h)=>{array[i++]=x;array[i++]=h;array[i++]=-y}
 for(const [x,y,z,h,r] of rows){
  let u=x+r,v=y
  for(let j=1;j<=sides;j++){
   const a=j*Math.PI*2/sides,s=x+r*Math.cos(a),t=y+r*Math.sin(a)
   put(u,v,z);put(s,t,z);put(u,v,h)
   put(u,v,h);put(s,t,h);put(s,t,z)
   put(x,y,h);put(u,v,h);put(s,t,h)
   put(x,y,z);put(u,v,z);put(s,t,z)
   u=s;v=t
  }
 }
 return makeIndex(array)
}
export function indexSystem(name,system){
 if(['ground','aquatic'].includes(name))return // ground heights are queried against the terrain triangles
 system.collision=name==='plants'?trunks(system.api.trunks??[]):solids(system.group)
}
export function makeSweep(systems){
 const segment=new Line3(),ray=new Ray(),extent=new Box3()
 const hit=new Vector3(),normal=new Vector3(),near=new Vector3(),onLine=new Vector3()
 let r,length
 const visitor={
  intersectsBounds:box=>extent.intersectsBox(box),
  intersectsTriangle:triangle=>{
   // Explicit face intersection is essential for thin walls crossed in a
   // single long step. The distance test also covers edges and vertices.
   if(ray.intersectTriangle(triangle.a,triangle.b,triangle.c,false,hit)&&
     hit.distanceToSquared(ray.origin)<=length*length)return true
   if(triangle.closestPointToSegment(segment,near,onLine)>=r)return false
   // Starting in contact must allow moving away or along the surface.
   triangle.closestPointToPoint(segment.start,hit)
   normal.subVectors(segment.start,hit)
   return normal.lengthSq()>r*r+1e-8||normal.dot(ray.direction)<-1e-7
  }
 }
 return function blocked(a,b,radius,under=false,rabbit=false,mole=false,cabin=false){
  segment.start.set(a.x,a.z,-a.y)
  segment.end.set(b.x,b.z,-b.y)
  ray.origin.copy(segment.start)
  segment.delta(ray.direction)
  length=ray.direction.length()
  if(length<1e-9)return false
  ray.direction.multiplyScalar(1/length)
  r=radius
  extent.makeEmpty().expandByPoint(segment.start).expandByPoint(segment.end).expandByScalar(r)
  for(const key in systems){
   if(!!rabbit!==(key==='rabbit')||!!mole!==(key==='mole')||!!cabin!==(key==='cabin'))continue
   if(under&&key!=='underground'&&(key!=='land'||extent.min.x>910||extent.max.y<0))continue
   if(!under&&key==='underground'&&extent.max.x<900)continue
   if(!under&&key==='underground'&&extent.min.x>910)continue
   if(systems[key].collision?.shapecast(visitor))return true
  }
  return false
 }
}
