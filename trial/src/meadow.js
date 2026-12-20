import * as T from 'three'
import {rng} from './geo.js'

// Attach landings to actual flower centres. A different seed keeps animal
// routes independent of tree density and of the atlas planting generator.
export function meadowPaths(batches){
 const flowers=[]
 for(const type of ['poppy','cream','blue','sun']){
  for(const {m} of batches.get(type)||[])flowers.push(new T.Vector3(.26,2.01,0).applyMatrix4(m))
 }
 const random=rng(21439),paths=[]
 const pick=()=>flowers[Math.floor(random()*flowers.length)]
 if(flowers.length<2)return paths
 for(let i=0;i<84;i++){
  const a=i<8?flowers.reduce((closest,f)=>{
   const d=v=>(v.x-232-i%4*2)**2+(v.z+393+Math.floor(i/4)*5)**2
   return d(f)<d(closest)?f:closest
  }):pick()
  let b
  for(let j=0;j<180;j++){
   b=pick()
   if(a.distanceTo(b)>5&&a.distanceTo(b)<14)break
  }
  if(a.distanceTo(b)>18||a===b)continue
  paths.push({a,b,phase:random()*23,rate:.71+random()*.44,scale:.82+random()*.4})
 }
 return paths
}
function half(){
 const v=[],c=[]
 const triangle=(a,b,d,tone)=>{
  v.push(...a,...b,...d)
  for(let i=0;i<3;i++)c.push(...tone)
 }
 const ink=[.021,.012,.012],cream=[1,1,1]
 function patch(x,z,r,s,y,color){
  for(let j=0;j<10;j++){
   const p=t=>[x+r*Math.cos(t*.6283),y,z+s*Math.sin(t*.6283)]
   triangle([x,y,z],p(j),p(j+1),color)
  }
 }
 const front=[[0,-.027],[.11,-.141],[.215,-.162],[.209,-.082],[.17,-.015],[.06,.018],[0,0]]
 const rear=[[0,-.02],[.14,-.012],[.174,.057],[.115,.122],[.045,.097],[0,.05]]
 for(const polygon of [front,rear]){
  const end=polygon===front?-.052:.045
  for(let j=0;j<polygon.length;j++){
   const [x,z]=polygon[j],[u,w]=polygon[(j+1)%polygon.length]
   triangle([.077,0,end],[x,0,z],[u,0,w],ink)
   triangle([.042,.002,end],[x*.8,.002,z*.76],[u*.8,.002,w*.76],j%2?[.8,.66,.46]:cream)
   triangle([.042,-.002,end],[x*.8,-.002,z*.76],[u*.8,-.002,w*.76],[.78,.57,.56])
  }
 }
 for(const h of [-.003,.003]){
  patch(.118,-.067,.031,.025,h,ink)
  patch(.118,-.067,.015,.014,1.35*h,cream)
  for(let i=0;i<3;i++)patch(.176-i*.012,-.123+i*.039,.007,.009,h,cream)
  patch(.091,.048,.017,.02,h,ink)
 }
 patch(.002,.004,.014,.11,.006,ink)
 triangle([0,.005,-.06],[.009,.005,-.06],[.048,.029,-.15],ink)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(v,3))
 g.setAttribute('color',new T.Float32BufferAttribute(c,3))
 return g
}
export function meadowLife(scene,world){
 const wings=new T.InstancedMesh(half(),new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true}),168)
 const dots=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  blending:T.AdditiveBlending,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p; void main(){float d=length(p);gl_FragColor=vec4(1.,1.,.36,1.-smoothstep(.026,.084,d)+.45*pow(max(0.,1.-2.*d),3.));}`
 }),84)
 for(const mesh of [wings,dots]){
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
 }
 const group=new T.Object3D(),wing=new T.Object3D()
 group.add(wing)
 const paint=['#ff952f','#61d9ff','#ffedab','#fa7353','#c098ff'].map(s=>new T.Color(s))
 const {sin,cos,PI}=Math
 return (camera,t,inside)=>{
  wings.visible=dots.visible=false
  const pos=camera.position
  if(inside||pos.y<0||Math.hypot(pos.x-231,pos.z+410,pos.y)>198)return
  const light=scene.userData.outdoor.light.value
  const body=light>.31?wings:dots
  body.count=0
  for(const [i,{a,b,phase,rate,scale}] of world.systems.plants.api.paths.entries()){
   if(a.distanceToSquared(pos)>9500)continue
   const u=t*rate+phase,arc=cos(u*.71),f=T.MathUtils.smoothstep(arc,-.89,.89)
   const hop=sin(f*PI),swing=sin(u*3.7)*hop
   group.position.lerpVectors(a,b,f)
   group.position.x+=swing*1.26
   group.position.z+=cos(u*2.84)*hop
   group.position.y+=hop*(2.66+.47*sin(u*4.01))+.028
   if(body===dots){
    group.position.y+=.9+.57*sin(u*1.21)
    group.quaternion.copy(camera.quaternion)
    group.scale.setScalar(.94+1.73*(.5+.5*sin(u*2.4))**3)
    group.updateMatrix();body.setMatrixAt(body.count++,group.matrix)
   }else{
    group.scale.setScalar(scale)
    group.rotation.set(swing*.27,Math.atan2(a.x-b.x,a.z-b.z)+(sin(u*.71)>0?PI:0),.39*sin(3*u)*hop,'YXZ')
    for(const sign of [-1,1]){
     wing.rotation.z=sign*(.45+.56*sin(u*33)*hop+.30*cos(u*3.4)*(1-hop))
     wing.scale.x=sign
     group.updateMatrixWorld(true)
     body.setColorAt(body.count,paint[i%paint.length])
     body.setMatrixAt(body.count++,wing.matrixWorld)
    }
   }
  }
  body.visible=body.count>0
  body.instanceMatrix.needsUpdate=true
  if(body.instanceColor)body.instanceColor.needsUpdate=true
 }
}
