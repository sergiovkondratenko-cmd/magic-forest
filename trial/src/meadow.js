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
// Two cupped membranes meet along the wing root. Radius and distance
// along the scalloped margin give a continuous field for the radial veins.
function half(){
 const p=[],uv=[],indices=[]
 const {cos,sin,PI}=Math
 function fan(root,path,hind){
  const curve=new T.CatmullRomCurve3(path.map(([x,z])=>new T.Vector3(x,0,z)))
  const edge=curve.getPoints(20)
  const offset=p.length/3
  for(let j=0;j<=4;j++)for(let i=0;i<edge.length;i++){
   const t=i/20,r=j/4
   const lip=r*(1+(hind?.046:.014)*cos(14*PI*t)*r*r)
   const x=root[0]+lip*(edge[i].x-root[0])
   const z=root[1]+lip*(edge[i].z-root[1])
   const y=(hind?-.004:.002)+.017*sin(PI*r)*sin(t*PI)-.19*x*x
   p.push(x,y,z)
   uv.push(t,r,hind?1:0)
   if(i&&j){
    const k=offset+j*edge.length+i
    indices.push(k-22,k-1,k)
    if(j>1)indices.push(k-22,k,k-21)
   }
  }
 }
 fan([.003,-.041],[[.014,-.078],[.078,-.124],[.166,-.161],[.21,-.156],
  [.219,-.113],[.193,-.061],[.157,-.014],[.074,.016],[.008,.011]],false)
 fan([.005,-.018],[[.036,-.025],[.122,-.042],[.171,-.009],[.173,.043],
  [.142,.097],[.097,.119],[.047,.108],[.014,.076],[.005,.037]],true)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('wingUV',new T.Float32BufferAttribute(uv,3))
 g.setIndex(indices)
 return g
}

function scales(){
 const mat=new T.MeshBasicMaterial({side:T.DoubleSide})
 mat.onBeforeCompile=s=>{
  const header='varying vec3 vMembrane; varying float vFlash;\n'
  s.vertexShader=header+'attribute vec3 wingUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   vMembrane=wingUV;
   vec3 axis=normalize(instanceMatrix[1].xyz);
   vec3 glance=normalize(cameraPosition-instanceMatrix[3].xyz);
   vFlash=min(1.,abs(dot(axis,glance)));
  `)
  s.fragmentShader=header+s.fragmentShader.replace('#include <color_fragment>',`
   #include <color_fragment>
   float t=vMembrane.x,r=vMembrane.y,hind=vMembrane.z;
   float arc=t*7.+.19*sin(4.*r+7.*t);
   float softness=clamp(fwidth(arc),.006,.47);
   float crossVein=abs(fract(arc+.5)-.5);
   float vein=1.-smoothstep(.012,.041+softness*.41,crossVein);
   float band=r+.031*cos(arc*6.283);
   float border=smoothstep(.755,.878,band)+1.-smoothstep(.02,.19,r);
   vec3 ink=vec3(.023,.014,.019);
   vec3 hue=diffuseColor.rgb*(.48+.72*r+.19*vFlash);
   hue+=vec3(.017,.051,.104)*pow(1.-vFlash,2.);
   vec3 membrane=mix(hue,ink,clamp(border+.74*vein,0.,1.));
   float spots=length(vec2((fract(arc)-.5)*.39,(r-.885)*2.));
   membrane=mix(membrane,vec3(.99,.897,.63),1.-smoothstep(.043,.081,spots));
   vec2 eye=(vMembrane.xy-vec2(.416+.093*hind,.674))*vec2(2.7,1.);
   float d=length(eye);
   membrane=mix(membrane,ink,1.-smoothstep(.115,.144,d));
   membrane=mix(membrane,vec3(.68,.865,.942),1.-smoothstep(.042,.069,d));
   membrane=mix(membrane,ink,1.-smoothstep(.021,.032,d));
   diffuseColor.rgb=mix(diffuseColor.rgb*.73,membrane,1.-smoothstep(.36,1.89,fwidth(arc)));
  `)
 }
 return mat
}

// Thorax, clubbed antennae, legs and eyes stay on the body axis while the
// wings fold in opposite directions. Only the nearby insects need these.
function butterflyBody(){
 const p=[],colors=[],indices=[]
 const ball=new T.SphereGeometry(1,7,5),stick=new T.CylinderGeometry(.56,1,1,4,1,true)
 const up=new T.Vector3(0,1,0),v=new T.Vector3(),m=new T.Matrix4()
 const russet=0x553923,black=0x211915
 function part(shape,tint){
  const c=new T.Color(tint),offset=p.length/3
  for(let i=0;i<shape.attributes.position.count;i++){
   v.fromBufferAttribute(shape.attributes.position,i).applyMatrix4(m)
   p.push(...v)
   const k=.89+v.y*7
   colors.push(c.r*k,c.g*k,c.b*k)
  }
  for(const i of shape.index.array)indices.push(offset+i)
 }
 function bead(x,y,z,w,h,d,tint){
  m.makeScale(w,h,d).setPosition(x,y,z)
  part(ball,tint)
 }
 function rod(a,b,r){
  const start=new T.Vector3(...a),delta=new T.Vector3(...b).sub(start),l=delta.length()
  const mid=start.addScaledVector(delta,.5)
  m.makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(up,delta.normalize()))
  m.scale(new T.Vector3(r,l,r)).setPosition(mid)
  part(stick,black)
 }
 bead(0,0,.056,.013,.012,.068,russet)
 bead(0,.005,-.018,.021,.021,.047,black)
 bead(0,.009,-.064,.019,.016,.017,russet)
 for(const s of [-1,1]){
  bead(s*.013,.012,-.073,.009,.01,.009,black)
  rod([s*.009,.017,-.066],[s*.033,.049,-.113],.0027)
  rod([s*.033,.049,-.113],[s*.049,.056,-.16],.0019)
  bead(s*.049,.056,-.16,.0038,.0038,.008,russet)
  for(let j=-1;j<=1;j++){
   const knee=[s*.03,-.007,.023*j-.018]
   rod([s*.009,0,.016*j-.014],knee,.0027)
   rod(knee,[s*.044,-.033,.042*j-.023],.0021)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setIndex(indices)
 return g
}
export function meadowLife(scene,world){
 const wings=new T.InstancedMesh(half(),scales(),168)
 const thorax=new T.InstancedMesh(butterflyBody(),new T.MeshBasicMaterial({vertexColors:true}),84)
 const dots=new T.InstancedMesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
  blending:T.AdditiveBlending,transparent:true,depthWrite:false,
  vertexShader:`varying vec2 p;void main(){p=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 p; void main(){float d=length(p);gl_FragColor=vec4(1.,1.,.36,1.-smoothstep(.026,.084,d)+.45*pow(max(0.,1.-2.*d),3.));}`
 }),84)
 for(const mesh of [wings,thorax,dots]){
  mesh.frustumCulled=false;mesh.visible=false;scene.add(mesh)
 }
 const group=new T.Object3D(),wing=new T.Object3D()
 group.add(wing)
 const paint=['#ff952f','#61d9ff','#ffedab','#fa7353','#c098ff'].map(s=>new T.Color(s))
 const {sin,cos,PI}=Math
 return (camera,t,inside)=>{
  wings.visible=thorax.visible=dots.visible=false
  thorax.count=0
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
    const turn=Math.atan2(.147*arc,-sin(u*.71))
    group.rotation.set(swing*.27,Math.atan2(a.x-b.x,a.z-b.z)+turn,.39*sin(3*u)*hop,'YXZ')
    group.updateMatrix()
    if(group.position.distanceToSquared(pos)<32*32)thorax.setMatrixAt(thorax.count++,group.matrix)
    for(const sign of [-1,1]){
     wing.rotation.z=sign*(.39+.83*sin(u*34)*hop+(.58+.26*cos(u*3.4))*(1-hop))
     wing.scale.x=sign
     group.updateMatrixWorld(true)
     body.setColorAt(body.count,paint[i%paint.length])
     body.setMatrixAt(body.count++,wing.matrixWorld)
    }
   }
  }
  body.visible=body.count>0
  thorax.visible=thorax.count>0
  if(thorax.visible)thorax.instanceMatrix.needsUpdate=true
  body.instanceMatrix.needsUpdate=true
  if(body.instanceColor)body.instanceColor.needsUpdate=true
 }
}
